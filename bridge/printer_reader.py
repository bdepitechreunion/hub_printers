"""Lecture de l'état d'une imprimante Bambu Lab (MQTT, caméra, FTPS).

Fonctions pures autour d'un `bambulabs_api.Printer` déjà connecté : aucune
gestion de connexion ni d'envoi vers Supabase ici.
"""

from __future__ import annotations

import ftplib
import json
import logging
import re
import ssl
import zipfile
from io import BytesIO

import bambulabs_api as bl

try:
    from PIL import Image  # noqa: F401  (présence vérifiée pour la caméra)
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

log = logging.getLogger("bridge.reader")

PRINTING_STATES = ("printing", "paused")

STATE_MAP = {
    "IDLE": "idle", "FINISH": "idle", "FINISHED": "idle", "SLICING": "idle",
    "PRINT": "printing", "PRINTING": "printing", "PREPARE": "printing", "RUNNING": "printing",
    "PAUSE": "paused", "PAUSED": "paused",
    "FAILED": "error", "ERROR": "error",
}

# Codes Bambu correspondant à une annulation propre par l'utilisateur.
CANCEL_CODES = {
    0,         # pas d'erreur
    50348044,  # 0x0300400C - stopped by user
}

CAMERA_MAX_WIDTH = 960
NO_CHAMBER_SENSOR_MAX = 5.0

# print.spd_lvl du MQTT Bambu
SPEED_LEVELS = {1: "Silencieux", 2: "Standard", 3: "Sport", 4: "Ludicrous"}


def _print_data(p: bl.Printer) -> dict:
    """Bloc « print » brut du dernier message MQTT ({} si indisponible)."""
    try:
        data = p.mqtt_client._data.get("print", {})
    except Exception:
        return {}
    return data if isinstance(data, dict) else {}


def raw_gcode_state(p: bl.Printer) -> str:
    """État brut du firmware (ex. 'FINISH', 'FAILED') : distingue une fin d'une annulation."""
    return str(_print_data(p).get("gcode_state") or "").upper()


def get_state(p: bl.Printer) -> str:
    """'idle' | 'printing' | 'paused' | 'error' | 'connecting' (MQTT pas prêt) | 'offline'."""
    if not p.mqtt_client_ready():
        return "connecting"
    try:
        raw = str(p.get_state())
    except Exception as e:
        return "connecting" if "Not Available" in str(e) else "offline"
    if "Not Available" in raw or raw in ("None", ""):
        return "connecting"
    normalized = raw.rsplit(".", maxsplit=1)[-1].upper()
    if normalized in STATE_MAP:
        return STATE_MAP[normalized]
    if any(t in normalized for t in ("PRINT", "RUN", "WORK", "EXEC", "PROCESS", "BUSY")):
        return "printing"
    if "PAUSE" in normalized:
        return "paused"
    if any(t in normalized for t in ("FAIL", "ERROR", "ALARM")):
        return "error"
    return "idle"


def _try(p: bl.Printer, *methods):
    """Essaie plusieurs méthodes, renvoie le premier résultat non vide."""
    for m in methods:
        try:
            v = getattr(p, m)()
        except Exception:
            continue
        if v is not None and str(v) not in ("", "None"):
            return v
    return None


def _int(value) -> int | None:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _temp(p: bl.Printer, method: str) -> float | None:
    try:
        f = float(_try(p, method))
    except (TypeError, ValueError):
        return None
    return round(f, 1) if f > 0 else None


EXTERNAL_SPOOL = 254  # tray_now quand la bobine externe est utilisée (255 = aucune)


def _tray_color(tray: dict) -> str | None:
    """'#RRGGBB' d'un emplacement, ou None s'il est vide."""
    color = tray.get("tray_color")
    if not isinstance(color, str) or len(color) < 6 or not tray.get("tray_type"):
        return None
    return f"#{color[:6].upper()}"


def get_ams_data(p: bl.Printer) -> dict | None:
    """{"colors": [...], "active": index?} ; None si l'état AMS n'est pas encore remonté.

    Lu dans le MQTT brut (print.ams / print.vt_tray) : l'objet ams_hub de
    bambulabs_api reste vide sur certains modèles (P1S).
    """
    data = _print_data(p)
    ams = data.get("ams")
    vt_tray = data.get("vt_tray")
    if not isinstance(ams, dict) and not isinstance(vt_tray, dict):
        return None

    slots: dict[int, str] = {}  # id global (ams*4 + slot) → couleur
    units = ams.get("ams", []) if isinstance(ams, dict) else []
    for unit in units if isinstance(units, list) else []:
        uid = _int(unit.get("id"))
        for tray in unit.get("tray", []) or []:
            tid, color = _int(tray.get("id")), _tray_color(tray)
            if uid is not None and tid is not None and color:
                slots[uid * 4 + tid] = color
    tray_now = _int(ams.get("tray_now")) if isinstance(ams, dict) else None
    # Bobine externe : affichée seulement quand c'est elle qui imprime.
    if tray_now == EXTERNAL_SPOOL and isinstance(vt_tray, dict) and (color := _tray_color(vt_tray)):
        slots[EXTERNAL_SPOOL] = color

    ordered = sorted(slots)
    result: dict = {"colors": [slots[i] for i in ordered]}
    if tray_now in slots:
        result["active"] = ordered.index(tray_now)
    return result


def read_telemetry(p: bl.Printer) -> dict:
    """Instantané normalisé pour qp_printer_telemetry (sans caméra ni miniature)."""
    state = get_state(p)
    data: dict = {"state": state}
    if state == "connecting":
        return data

    if state in PRINTING_STATES:
        pct = _int(_try(p, "get_percentage"))
        if pct is not None:
            data["progress"] = pct
        try:
            remaining = float(p.get_time())  # mc_remaining_time, déjà en minutes
            data["remaining_min"] = max(0, int(remaining)) if remaining > 0 else None
        except (TypeError, ValueError):
            pass
        except Exception:
            pass
        current_file = _try(p, "get_file_name", "gcode_file")
        if current_file:
            data["current_file"] = str(current_file)
        for key, method in (("layer_current", "current_layer_num"), ("layer_total", "total_layer_num")):
            value = _int(_try(p, method))
            if value is not None:
                data[key] = value
        speed = SPEED_LEVELS.get(_int(_print_data(p).get("spd_lvl")))
        if speed:
            data["speed_level"] = speed
        data["error_code"] = None  # efface un code résiduel tant que ça imprime

    # Températures : toujours lues (la buse refroidit après impression).
    for key, method in (("nozzle_temp", "get_nozzle_temperature"),
                        ("bed_temp", "get_bed_temperature"),
                        ("chamber_temp", "get_chamber_temperature")):
        value = _temp(p, method)
        # Les A1 n'ont pas de capteur de caisson et renvoient une valeur fictive (5 °C).
        if key == "chamber_temp" and value is not None and value <= NO_CHAMBER_SENSOR_MAX:
            value = None
        if value is not None:
            data[key] = value

    err = _int(_try(p, "print_error_code"))
    if err is not None:
        data["error_code"] = err or None
        is_cancel = err in CANCEL_CODES
        if state == "paused" and not is_cancel:
            data["state"] = "error"  # pause + vrai code = bourrage, fin de bobine…
        elif state == "error" and is_cancel:
            data["state"] = "idle"   # annulation propre : on nettoie l'impression
            for key in ("error_code", "progress", "remaining_min",
                        "current_file", "layer_current", "layer_total"):
                data[key] = None

    ams = get_ams_data(p)
    if ams is not None:  # None = MQTT pas prêt : on ne touche pas à la valeur en DB
        data["ams_colors"] = json.dumps(ams)
    return data


def get_camera_jpeg(p: bl.Printer) -> bytes | None:
    """Snapshot JPEG redimensionné, ou None. Relance le flux caméra s'il est mort."""
    if not HAS_PIL:
        return None
    try:
        if not p.camera_client_alive():
            p.camera_start()  # dispo au prochain cycle
            return None
        img = p.get_camera_image()
    except Exception:
        return None
    if img is None or not hasattr(img, "convert"):
        return None
    if img.width and img.width > CAMERA_MAX_WIDTH:
        img = img.resize((CAMERA_MAX_WIDTH, max(1, int(img.height * CAMERA_MAX_WIDTH / img.width))))
    buf = BytesIO()
    img.convert("RGB").save(buf, format="JPEG", quality=72, optimize=True)
    return buf.getvalue()


def current_plate(p: bl.Printer) -> int | None:
    """Numéro du plateau imprimé (« Metadata/plate_2.gcode » → 2), si connu."""
    m = re.search(r"plate_(\d+)\.gcode", str(_print_data(p).get("gcode_file", "")))
    return int(m.group(1)) if m else None


def _pick_thumbnail(names: list[str], plate: int | None) -> str | None:
    """Aperçu du plateau imprimé dans un .3mf Bambu Studio (Metadata/plate_N.png)."""
    wanted = [f"Metadata/plate_{plate}.png"] if plate else []
    wanted.append("Metadata/plate_1.png")
    for name in wanted:
        if name in names:
            return name
    others = [n for n in names if n.lower().endswith(".png") and ("plate_" in n or "thumbnail" in n.lower())
              and "small" not in n and "no_light" not in n]
    return sorted(others)[0] if others else None


class _ImplicitFTPS(ftplib.FTP_TLS):
    """FTPS implicite (TLS dès la connexion, port 990) comme l'attendent les Bambu.

    ftplib ne gère que le FTPS explicite (AUTH TLS) : sans ça la connexion reste
    bloquée jusqu'au timeout. Le canal de données doit réutiliser la session TLS.
    """

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._sock = None

    @property
    def sock(self):
        return self._sock

    @sock.setter
    def sock(self, value):
        if value is not None and not isinstance(value, ssl.SSLSocket):
            value = self.context.wrap_socket(value)
        self._sock = value

    def ntransfercmd(self, cmd, rest=None):
        conn, size = ftplib.FTP.ntransfercmd(self, cmd, rest)
        if self._prot_p:
            conn = self.context.wrap_socket(conn, session=self.sock.session)
        return conn, size


def get_thumbnail_ftps(ip: str, access_code: str, gcode_file: str, plate: int | None = None) -> bytes | None:
    """Miniature PNG extraite du .3mf en cours (FTPS implicite, port 990)."""
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    buf = BytesIO()
    try:
        ftp = _ImplicitFTPS(context=ctx, timeout=20)
        ftp.connect(ip, 990)
        ftp.login("bblp", access_code)
        ftp.prot_p()
        try:
            for path in (f"/{gcode_file}", f"/cache/{gcode_file}"):
                buf.seek(0)
                buf.truncate()
                try:
                    ftp.retrbinary(f"RETR {path}", buf.write)
                except ftplib.all_errors:
                    continue
                if buf.tell():
                    break
        finally:
            try:
                ftp.quit()
            except ftplib.all_errors:
                pass
    except (*ftplib.all_errors, OSError) as e:
        log.debug("miniature %s : %s", gcode_file, e)
        return None

    if not buf.tell():
        return None
    try:
        with zipfile.ZipFile(BytesIO(buf.getvalue())) as z:
            name = _pick_thumbnail(z.namelist(), plate)
            if name:
                return z.read(name)
    except zipfile.BadZipFile:
        pass
    return None
