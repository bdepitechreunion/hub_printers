"""Un worker par imprimante : connexion, lecture périodique, reconnexion.

Cycle de vie :
- l'IP vient de la découverte SSDP (numéro de série), avec repli éventuel sur
  `PRINTER_<ID>_IP` ;
- si l'IP change, ou si la connexion ne donne rien pendant MAX_FAILURES cycles,
  on déconnecte et on reconnecte proprement ;
- l'état « offline » n'est poussé qu'une fois, à la transition ;
- on ne logue que les changements d'état, pas chaque cycle.
"""

from __future__ import annotations

import json
import logging
import socket
import threading
import time

import bambulabs_api as bl

import printer_reader as reader
from config import PrinterConfig, Settings
from discovery import PrinterDiscovery
from notifier import Notifier
from supabase_api import OFFLINE_TELEMETRY, SupabaseAPI

log = logging.getLogger("bridge.worker")

MAX_FAILURES = 5        # cycles ratés avant de passer offline / reconnecter
OFFLINE_REFRESH_SEC = 120  # renvoi de l'état offline tant que l'imprimante ne répond pas
NETWORK_REFRESH_SEC = 600  # renvoi IP / code d'accès / SN pour l'admin, même sans changement
STOP_GRACE_SEC = 20     # après un stop, on ignore l'état remonté pendant ce délai
CAMERA_MIN_INTERVAL = 5.0
CONNECT_GRACE_SEC = 15   # délai laissé au MQTT pour s'établir avant de compter un échec
MQTT_PORT = 8883
# Télémétrie inchangée renvoyée quand même : le site la juge périmée après 120 s
# (cf. web/src/lib/telemetry.js).
HEARTBEAT_SEC = 60
# Bougent d'1 °C en permanence : ignorés pour décider s'il faut écrire.
NOISY_FIELDS = {"nozzle_temp", "bed_temp", "chamber_temp"}

STATE_ICONS = {"printing": "🖨 ", "paused": "⏸ ", "error": "⚠️ ", "idle": "✅", "offline": "💤"}


def is_reachable(ip: str, port: int = MQTT_PORT, timeout: float = 3.0) -> bool:
    try:
        with socket.create_connection((ip, port), timeout=timeout):
            return True
    except OSError:
        return False


class PrinterWorker:
    def __init__(self, cfg: PrinterConfig, settings: Settings, api: SupabaseAPI, discovery: PrinterDiscovery,
                 notifier: Notifier | None = None):
        self.cfg = cfg
        self.notifier = notifier
        self.settings = settings
        self.api = api
        self.discovery = discovery

        self._lock = threading.RLock()       # protège self._printer (commandes depuis le thread principal)
        self._stop = threading.Event()
        self._wake = threading.Event()       # réveil anticipé (changement d'IP)
        self._thread: threading.Thread | None = None

        self._printer: bl.Printer | None = None
        self._ip: str | None = None
        self._connected_at = 0.0
        self._failures = 0
        self._failure_reason: str | None = None
        self._offline_pushed_at: float | None = None
        self._last_summary: tuple | None = None
        self._stop_grace_until = 0.0
        self._last_camera_upload = 0.0
        self._last_thumbnail_file: str | None = None
        self._network_pushed: tuple[str | None, float] | None = None  # (ip, monotonic)
        self._last_ams: tuple[list, int] | None = None  # (couleurs, index actif) connus
        self._pushed: tuple[dict, float] | None = None  # (télémétrie hors NOISY_FIELDS, monotonic)

    # ── Cycle de vie ──────────────────────────────────────────────────────

    def start(self) -> None:
        self._thread = threading.Thread(target=self._run, name=f"printer-{self.cfg.id}", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        self._wake.set()
        if self._thread:
            self._thread.join(timeout=5)
        self._disconnect()

    def notify_ip_change(self) -> None:
        """Appelé par la découverte : on traite tout de suite au lieu d'attendre le cycle."""
        self._wake.set()

    def _run(self) -> None:
        while not self._stop.is_set():
            started = time.monotonic()
            try:
                self.tick()
            except Exception:
                log.exception("%s : erreur inattendue", self.cfg.name)
                self._register_failure("erreur inattendue")
            remaining = self.settings.poll_seconds - (time.monotonic() - started)
            self._wake.wait(max(0.5, remaining))
            self._wake.clear()

    # ── Un cycle ──────────────────────────────────────────────────────────

    def tick(self) -> dict | None:
        """Un cycle de lecture. Renvoie la télémétrie poussée (ou None)."""
        ip = self.discovery.get_ip(self.cfg.serial) or self.cfg.fallback_ip
        self._sync_network(ip)
        if not ip:
            self._register_failure("pas vue sur le réseau")
            return None

        with self._lock:
            if self._printer and ip != self._ip:
                log.info("%s : IP changée %s → %s, reconnexion", self.cfg.name, self._ip, ip)
                self._disconnect()

            if not is_reachable(ip):
                self._register_failure(f"injoignable ({ip})")
                return None

            if not self._printer:
                self._connect(ip)
                return None  # laisser le temps au premier message MQTT

            data = reader.read_telemetry(self._printer)
            raw_state = reader.raw_gcode_state(self._printer)
            mqtt_connected = self._printer.mqtt_client_connected()

        if data["state"] == "connecting":
            if not mqtt_connected and time.monotonic() - self._connected_at < CONNECT_GRACE_SEC:
                return None  # connexion encore en cours
            reason = ("MQTT connecté, en attente de données" if mqtt_connected
                      else "MQTT refusé : code d'accès incorrect ?")
            self._register_failure(reason, reconnect=True)
            return None

        self._keep_active_filament(data)

        if time.monotonic() < self._stop_grace_until and data["state"] != "idle":
            data = {"state": "idle"}

        if data["state"] in reader.PRINTING_STATES:
            try:
                self._attach_media(data, ip)
            except Exception:
                # Caméra / miniature : jamais bloquant pour la télémétrie.
                log.exception("%s : caméra/miniature en erreur", self.cfg.name)
        else:
            self._last_thumbnail_file = None

        self._failures = 0
        self._failure_reason = None
        self._offline_pushed_at = None
        ok = self._push_if_changed(data)
        self._log_summary(data, ok)
        if self.notifier:
            self.notifier.observe(self.cfg, data, raw_state)
        return data

    def _push_if_changed(self, data: dict) -> bool:
        """N'écrit la télémétrie que si elle a changé (températures exclues), ou
        toutes les HEARTBEAT_SEC pour que le site ne la juge pas périmée.

        Chaque upsert coûte une requête, un événement realtime et un refetch de
        chaque onglet ouvert du site : réécrire un état identique à chaque cycle
        saturait les logs de Supabase."""
        key = {k: v for k, v in data.items() if k not in NOISY_FIELDS}
        now = time.monotonic()
        if self._pushed and self._pushed[0] == key and now - self._pushed[1] < HEARTBEAT_SEC:
            return True
        ok = self.api.upsert_telemetry(self.cfg.id, data)
        self._pushed = (key, now) if ok else None
        return ok

    def _keep_active_filament(self, data: dict) -> None:
        """Le MQTT omet parfois tray_now (≈ 1 message sur 4) : sans index actif, le
        site retombait sur la 1re couleur. On garde le dernier filament actif connu
        tant que les bobines chargées sont les mêmes."""
        raw = data.get("ams_colors")
        if not raw:
            return
        ams = json.loads(raw)
        colors = ams.get("colors") or []
        if ams.get("active") is not None:
            self._last_ams = (colors, ams["active"])
        elif self._last_ams and self._last_ams[0] == colors:
            ams["active"] = self._last_ams[1]
            data["ams_colors"] = json.dumps(ams)

    def _attach_media(self, data: dict, ip: str) -> None:
        if self.settings.camera_enabled:
            now = time.monotonic()
            if now - self._last_camera_upload >= CAMERA_MIN_INTERVAL:
                with self._lock:
                    jpeg = reader.get_camera_jpeg(self._printer) if self._printer else None
                if jpeg and self.api.upload(f"{self.cfg.id}/latest.jpg", jpeg, "image/jpeg"):
                    self._last_camera_upload = now
                    data["camera_version"] = int(time.time())

        current_file = data.get("current_file")
        if self.settings.thumbnails_enabled and current_file and current_file != self._last_thumbnail_file:
            # Une seule tentative par fichier : le .3mf entier est téléchargé.
            self._last_thumbnail_file = current_file
            with self._lock:
                plate = reader.current_plate(self._printer) if self._printer else None
            png = reader.get_thumbnail_ftps(ip, self.cfg.access_code, current_file, plate)
            if png and self.api.upload(f"{self.cfg.id}/thumbnail.png", png, "image/png"):
                data["thumbnail_version"] = int(time.time())

    def _sync_network(self, ip: str | None) -> None:
        """IP, code d'accès et SN pour le panneau admin : à chaque changement d'IP, sinon toutes les 10 min."""
        now = time.monotonic()
        last = self._network_pushed
        if last and last[0] == ip and now - last[1] < NETWORK_REFRESH_SEC:
            return
        # Marqué même en cas d'échec : pas de nouvel essai à chaque cycle (table absente, réseau…).
        self._network_pushed = (ip, now)
        self.api.upsert_network(self.cfg.id, self.cfg.serial, ip, self.cfg.access_code)

    # ── Connexion ─────────────────────────────────────────────────────────

    def _connect(self, ip: str) -> None:
        try:
            printer = bl.Printer(ip, self.cfg.access_code, self.cfg.serial)
            printer.mqtt_start()
            if self.settings.camera_enabled:
                printer.camera_start()
        except Exception as e:
            self._register_failure(f"connexion impossible ({e})")
            return
        self._printer, self._ip = printer, ip
        self._connected_at = time.monotonic()
        log.info("%s : connectée (%s)", self.cfg.name, ip)

    def _disconnect(self) -> None:
        with self._lock:
            if self._printer:
                try:
                    self._printer.disconnect()
                except Exception:
                    pass
            self._printer, self._ip = None, None

    def _register_failure(self, reason: str, *, reconnect: bool = False) -> None:
        self._failures += 1
        if reason != self._failure_reason:  # une ligne par nouvelle cause, pas par cycle
            self._failure_reason = reason
            log.info("%s : %s", self.cfg.name, reason)
        if self._failures < MAX_FAILURES:
            return
        if reconnect:
            self._disconnect()
            self._failures = 0
        # Renvoyé régulièrement (pas seulement une fois) pour corriger un état
        # périmé écrit par ailleurs et garder updated_at à jour.
        now = time.monotonic()
        first = self._offline_pushed_at is None
        if first or now - self._offline_pushed_at >= OFFLINE_REFRESH_SEC:
            self._offline_pushed_at = now
            self._pushed = None
            self.api.upsert_telemetry(self.cfg.id, OFFLINE_TELEMETRY)
            if first:
                self._log_summary({"state": "offline"}, True, reason=reason)

    # ── Commandes admin ───────────────────────────────────────────────────

    def command(self, action: str) -> bool:
        methods = {"stop": "stop_print", "pause": "pause_print", "resume": "resume_print"}
        if action not in methods:
            log.warning("%s : commande inconnue %r", self.cfg.name, action)
            return False
        with self._lock:
            if not self._printer:
                return False
            try:
                ok = bool(getattr(self._printer, methods[action])())
            except Exception as e:
                log.warning("%s : commande %s échouée (%s)", self.cfg.name, action, e)
                return False
        log.info("🎮 %s → %s : %s", self.cfg.name, action, "OK" if ok else "KO")
        if ok and action == "stop":
            self._stop_grace_until = time.monotonic() + STOP_GRACE_SEC
            self._pushed = None
            self.api.upsert_telemetry(self.cfg.id, {"state": "idle"})
        return ok

    # ── Logs ──────────────────────────────────────────────────────────────

    def _log_summary(self, data: dict, ok: bool, *, reason: str = "") -> None:
        state = data["state"]
        parts = [f"{STATE_ICONS.get(state, '❓')} {self.cfg.name} : {state}"]
        if state == "printing" and data.get("progress") is not None:
            parts.append(f"{data['progress']}%")
        if data.get("current_file"):
            parts.append(str(data["current_file"]))
        if data.get("error_code"):
            parts.append(f"❌ {data['error_code']}")
        if reason:
            parts.append(f"({reason})")
        if not ok:
            parts.append("[supabase ✗]")
        summary = " ".join(parts)
        # Progression exclue de la comparaison : un log par changement d'état / de fichier.
        key = (state, data.get("current_file"), data.get("error_code"), ok)
        if key != self._last_summary:
            self._last_summary = key
            log.info(summary)
