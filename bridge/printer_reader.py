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


def get_ams_data(p: bl.Printer) -> dict | None:
    """{"colors": [...], "active": index?} ; None si le hub AMS n'est pas encore remonté."""
    tray_colors: dict[int, str] = {}  # id global (ams*4 + slot) → couleur
    try:
        hub = p.ams_hub()
    except Exception:
        return None
    if not hub:
        return None
    try:
        for ams_id, ams_obj in sorted(getattr(hub, "ams_hub", {}).items()):
            trays = getattr(ams_obj, "filament_trays", {})
            items = trays.items() if isinstance(trays, dict) else enumerate(trays)
            for tray_id, tray in items:
                color = getattr(tray, "tray_color", None)
                if isinstance(color, str) and len(color) >= 6:
                    tray_colors[int(ams_id) * 4 + int(tray_id)] = f"#{color[:6].upper()}"
    except Exception:
        pass

    ordered = sorted(tray_colors)
    result: dict = {"colors": [tray_colors[i] for i in ordered]}
    if ordered:
        try:
            tray_now = _int(p.mqtt_client._data.get("print", {}).get("ams", {}).get("tray_now"))
            if tray_now in tray_colors:
                result["active"] = ordered.index(tray_now)
        except Exception:
            pass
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
        data["error_code"] = None  # efface un code résiduel tant que ça imprime

    # Températures : toujours lues (la buse refroidit après impression).
    for key, method in (("nozzle_temp", "get_nozzle_temperature"),
                        ("bed_temp", "get_bed_temperature"),
                        ("chamber_temp", "get_chamber_temperature")):
        value = _temp(p, method)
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


def _thumbnail_size(name: str) -> int:
    m = re.search(r"(\d+)x\d+", name)
    return int(m.group(1)) if m else 0


def get_thumbnail_ftps(ip: str, access_code: str, gcode_file: str) -> bytes | None:
    """Miniature PNG extraite du .3mf en cours (FTPS implicite, port 990)."""
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    buf = BytesIO()
    try:
        ftp = ftplib.FTP_TLS(context=ctx)
        ftp.connect(ip, 990, timeout=6)
        ftp.auth()
        ftp.login("bblp", access_code)
        ftp.prot_p()
        try:
            for path in (f"/cache/{gcode_file}", f"/timelapse/{gcode_file}"):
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
    except (ftplib.all_errors, OSError) as e:
        log.debug("miniature %s : %s", gcode_file, e)
        return None

    if not buf.tell():
        return None
    try:
        with zipfile.ZipFile(BytesIO(buf.getvalue())) as z:
            pngs = [n for n in z.namelist() if "thumbnail" in n.lower() and n.endswith(".png")]
            if pngs:
                return z.read(max(pngs, key=_thumbnail_size))
    except zipfile.BadZipFile:
        pass
    return None
