"""Configuration du bridge : .env (racine du dépôt) + printers.json (racine du dépôt).

Les IP ne sont PAS configurées : elles sont découvertes en SSDP à partir du
numéro de série (voir discovery.py). `PRINTER_<ID>_IP` reste possible comme
secours si la découverte est bloquée sur le réseau.
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = REPO_ROOT / ".env"
PRINTERS_FILE = REPO_ROOT / "printers.json"

# Compte admin : identique à qp_is_admin() (supabase/schema.sql) et web/src/api/auth.js.
ADMIN_LOGIN = "aurelien.loyer@epitech.eu"


class ConfigError(Exception):
    pass


@dataclass(frozen=True)
class PrinterConfig:
    id: str
    name: str
    serial: str
    access_code: str
    fallback_ip: str | None = None


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    supabase_secret_key: str
    poll_seconds: float
    camera_enabled: bool
    thumbnails_enabled: bool
    log_file: Path | None
    printers: tuple[PrinterConfig, ...]
    vapid_private_key: str = ""
    vapid_subject: str = ""


def load_dotenv(path: Path = ENV_FILE) -> None:
    """Charge un fichier KEY=VALUE dans os.environ sans écraser l'existant."""
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key, value = key.strip().removeprefix("export ").strip(), value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
            value = value[1:-1]
        os.environ.setdefault(key, value)


def _env_bool(name: str, default: bool) -> bool:
    value = os.environ.get(name)
    if value is None or value == "":
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def _is_placeholder(value: str) -> bool:
    return not value or "xxxx" in value or value.startswith("<")


def load_settings(*, require_supabase: bool = True) -> Settings:
    load_dotenv()

    url = os.environ.get("SUPABASE_URL") or os.environ.get("VITE_SUPABASE_URL", "")
    key = os.environ.get("SUPABASE_SECRET_KEY", "")
    if require_supabase:
        missing = [n for n, v in (("SUPABASE_URL", url), ("SUPABASE_SECRET_KEY", key)) if _is_placeholder(v)]
        if missing:
            raise ConfigError(f"Variables manquantes dans {ENV_FILE} : {', '.join(missing)}")

    try:
        entries = json.loads(PRINTERS_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e:
        raise ConfigError(f"Impossible de lire {PRINTERS_FILE} : {e}") from e

    printers, missing_codes = [], []
    for entry in entries:
        env_prefix = f"PRINTER_{entry['id'].upper()}"
        code = os.environ.get(f"{env_prefix}_ACCESS_CODE", "")
        if _is_placeholder(code):
            missing_codes.append(f"{env_prefix}_ACCESS_CODE")
            continue
        printers.append(PrinterConfig(
            id=entry["id"],
            name=entry["name"],
            serial=entry["serial"],
            access_code=code,
            fallback_ip=os.environ.get(f"{env_prefix}_IP") or None,
        ))
    if missing_codes:
        raise ConfigError(f"Codes d'accès manquants dans {ENV_FILE} : {', '.join(missing_codes)}")

    log_file = os.environ.get("BRIDGE_LOG_FILE", "").strip()
    return Settings(
        supabase_url=url.rstrip("/"),
        supabase_secret_key=key,
        poll_seconds=float(os.environ.get("BRIDGE_POLL_SECONDS", "12")),
        camera_enabled=_env_bool("BRIDGE_CAMERA", True),
        thumbnails_enabled=_env_bool("BRIDGE_THUMBNAILS", True),
        log_file=(REPO_ROOT / log_file) if log_file and not os.path.isabs(log_file) else (Path(log_file) if log_file else None),
        printers=tuple(printers),
        vapid_private_key="" if _is_placeholder(os.environ.get("VAPID_PRIVATE_KEY", "")) else os.environ["VAPID_PRIVATE_KEY"].strip(),
        vapid_subject="" if _is_placeholder(os.environ.get("VAPID_SUBJECT", "")) else os.environ["VAPID_SUBJECT"].strip(),
    )
