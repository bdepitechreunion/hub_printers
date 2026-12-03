"""Notifications push (Web Push) vers la PWA, déclenchées par le bridge.

Le bridge est le seul à voir l'état réel des imprimantes en continu : c'est lui
qui détecte les transitions et prévient la personne dont le créneau est en cours.

Événements :
- impression lancée, bientôt finie (≤ 10 min), terminée, en pause, arrêtée ;
- problème (erreur, bourrage…) : la personne concernée et l'admin ;
- rappel 10 min avant le début d'un créneau réservé.

La première observation d'une imprimante sert de référence (pas de notification
au démarrage du bridge). L'envoi se fait dans un pool de threads pour ne jamais
ralentir la lecture des imprimantes.
"""

from __future__ import annotations

import json
import logging
import threading
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from config import ADMIN_LOGIN, PrinterConfig
from supabase_api import SupabaseAPI

try:
    from pywebpush import WebPushException, webpush
    HAS_WEBPUSH = True
except ImportError:  # dépendance optionnelle : sans elle, pas de notifications
    HAS_WEBPUSH = False

log = logging.getLogger("bridge.notify")

ALMOST_DONE_MIN = 10        # « bientôt fini » sous ce nombre de minutes restantes
FINISHED_MIN_PROGRESS = 99  # en dessous, un retour à l'arrêt est une annulation
REMINDER_WINDOW_MIN = (8, 11)  # rappel envoyé quand le créneau commence dans 8 à 11 min
PUSH_TTL_SEC = 3600


@dataclass
class _PrinterMemory:
    state: str
    progress: int | None = None
    current_file: str | None = None
    almost_sent_for: str | None = None


def _clean_file(name: str | None) -> str:
    if not name:
        return "Ton impression"
    for suffix in (".gcode.3mf", ".3mf", ".gcode"):
        if name.lower().endswith(suffix):
            return name[: -len(suffix)]
    return name


def _local_hhmm(dt: datetime) -> str:
    return dt.astimezone().strftime("%H:%M")


class Notifier:
    def __init__(self, api: SupabaseAPI, vapid_private_key: str, vapid_subject: str, *, dry_run: bool = False):
        self.api = api
        self.enabled = HAS_WEBPUSH and bool(vapid_private_key) and bool(vapid_subject)
        self._key = vapid_private_key
        self._subject = vapid_subject
        self._dry_run = dry_run
        self._lock = threading.Lock()
        self._memory: dict[str, _PrinterMemory] = {}
        self._reminded: set[str] = set()
        self._pool = ThreadPoolExecutor(max_workers=2, thread_name_prefix="push")

    def describe(self) -> str:
        if not HAS_WEBPUSH:
            return "Notifications push désactivées : pywebpush non installé (pip install -r bridge/requirements.txt)"
        if not self._key or not self._subject:
            return "Notifications push désactivées : VAPID_PRIVATE_KEY / VAPID_SUBJECT manquants dans .env"
        return "Notifications push activées"

    def shutdown(self) -> None:
        self._pool.shutdown(wait=True, cancel_futures=False)

    # ── Transitions d'état d'une imprimante ───────────────────────────────

    def observe(self, printer: PrinterConfig, data: dict, raw_state: str = "") -> None:
        """Appelé à chaque relevé ; envoie une notification si l'état a changé."""
        state = data.get("state")
        if state not in ("idle", "printing", "paused", "error"):
            return  # connexion en cours / hors ligne : pas un événement d'impression
        with self._lock:
            prev = self._memory.get(printer.id)
            mem = _PrinterMemory(
                state=state,
                progress=data.get("progress") if data.get("progress") is not None else (prev.progress if prev else None),
                current_file=data.get("current_file") or (prev.current_file if prev else None),
                almost_sent_for=prev.almost_sent_for if prev else None,
            )
            self._memory[printer.id] = mem
            if prev is None:
                return  # première observation : référence, pas de notification
            event = self._event(prev, mem, data, raw_state)
            if event == "almost":
                mem.almost_sent_for = mem.current_file or "?"
            if state not in ("printing", "paused"):
                mem.almost_sent_for = None
        if event:
            self._submit(self._send_print_event, printer, event, prev, mem, data)

    @staticmethod
    def _event(prev: _PrinterMemory, mem: _PrinterMemory, data: dict, raw_state: str) -> str | None:
        was_active = prev.state in ("printing", "paused")
        if mem.state == "printing" and not was_active:
            return "started"
        if mem.state == "paused" and prev.state == "printing":
            return "paused"
        if mem.state == "error" and prev.state != "error":
            return "failed"
        if mem.state == "idle" and was_active:
            finished = raw_state.startswith("FINISH") or (prev.progress or 0) >= FINISHED_MIN_PROGRESS
            return "finished" if finished else "cancelled"
        remaining = data.get("remaining_min")
        if (mem.state == "printing" and remaining is not None and 0 < remaining <= ALMOST_DONE_MIN
                and mem.almost_sent_for != (mem.current_file or "?")):
            return "almost"
        return None

    def _send_print_event(self, printer: PrinterConfig, event: str, prev: _PrinterMemory,
                          mem: _PrinterMemory, data: dict) -> None:
        owner = self.api.reservation_owner(printer.id)
        file = _clean_file(mem.current_file or prev.current_file)
        name = printer.name
        remaining = data.get("remaining_min")

        if event == "started":
            eta = f" · fin vers {_local_hhmm(datetime.now(UTC) + timedelta(minutes=remaining))}" if remaining else ""
            title, body = f"Impression lancée sur {name}", f"{file}{eta}"
        elif event == "almost":
            title, body = f"Bientôt fini sur {name}", f"Plus que {remaining} min pour {file}. Pense à venir récupérer ta pièce."
        elif event == "finished":
            title, body = "Impression terminée", f"{file} est prête sur {name}. Tu peux venir la récupérer."
        elif event == "paused":
            title, body = f"Impression en pause sur {name}", f"{file} est en pause."
        elif event == "cancelled":
            title, body = f"Impression arrêtée sur {name}", f"{file} s'est arrêtée avant la fin."
        else:  # failed
            code = data.get("error_code")
            title = f"Problème sur {name}"
            body = f"{file} s'est arrêtée{f' (code {code})' if code else ''}. Passe voir l'imprimante."

        recipients = {owner} if owner else set()
        if event == "failed":
            recipients.add(ADMIN_LOGIN)  # l'admin est prévenu de tout problème
        if not recipients:
            log.info("🔕 %s : %s (personne à prévenir, impression non affectée)", name, event)
            return
        payload = {"title": title, "body": body, "tag": f"print-{printer.id}", "url": "/"}
        sent = self._send_to(recipients, payload)
        log.info("🔔 %s : %s → %d appareil(s)", name, event, sent)

    # ── Rappels avant un créneau ──────────────────────────────────────────

    def check_reminders(self, printers_by_id: dict[str, PrinterConfig]) -> None:
        """Rappel aux personnes dont le créneau commence dans ~10 min (appelé à chaque cycle)."""
        if not self.enabled:
            return
        now = datetime.now(UTC)
        lo, hi = REMINDER_WINDOW_MIN
        for r in self.api.reservations_starting(now + timedelta(minutes=lo), now + timedelta(minutes=hi)):
            rid = r.get("id")
            if not rid or rid in self._reminded:
                continue
            self._reminded.add(rid)
            printer = printers_by_id.get(r.get("printer_id"))
            start = datetime.fromisoformat(r["start_at"])
            payload = {
                "title": "Ton créneau commence dans 10 min",
                "body": f"{printer.name if printer else r.get('printer_id')} · {_local_hhmm(start)} · {r.get('project') or 'Impression'}",
                "tag": f"reminder-{rid}",
                "url": "/",
            }
            self._submit(self._send_reminder, r.get("login"), payload)

    def _send_reminder(self, login: str, payload: dict) -> None:
        sent = self._send_to({login}, payload)
        log.info("⏰ rappel %s → %d appareil(s)", payload["body"], sent)

    # ── Envoi ─────────────────────────────────────────────────────────────

    def _submit(self, fn, *args) -> None:
        if not self.enabled:
            return
        self._pool.submit(self._safe, fn, *args)

    @staticmethod
    def _safe(fn, *args) -> None:
        try:
            fn(*args)
        except Exception:
            log.exception("notification push : erreur inattendue")

    def _send_to(self, logins: set[str], payload: dict) -> int:
        subs = self.api.push_subscriptions(sorted(login.lower() for login in logins if login))
        data = json.dumps(payload, ensure_ascii=False)
        sent = 0
        for sub in subs:
            if self._dry_run:
                log.debug("[dry-run] push %s → %s", payload["title"], sub["endpoint"][:60])
                sent += 1
                continue
            info = {"endpoint": sub["endpoint"], "keys": {"p256dh": sub["p256dh"], "auth": sub["auth"]}}
            try:
                webpush(
                    subscription_info=info,
                    data=data,
                    vapid_private_key=self._key,
                    vapid_claims={"sub": self._subject},  # copie neuve : webpush la complète
                    ttl=PUSH_TTL_SEC,
                    timeout=10,
                )
                sent += 1
            except WebPushException as e:
                status = getattr(e.response, "status_code", None)
                if status in (404, 410):  # abonnement expiré ou retiré par le navigateur
                    self.api.delete_push_subscription(sub["endpoint"])
                else:
                    log.warning("push refusé (%s) : %s", status, str(e)[:200])
            except Exception as e:
                log.warning("push impossible : %s", e)
        return sent
