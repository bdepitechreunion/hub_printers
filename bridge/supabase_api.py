"""Accès Supabase (REST + Storage) avec la clé secrète (sb_secret_…, rôle service_role)."""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta

import requests

log = logging.getLogger("bridge.supabase")

CAMERA_BUCKET = "qp-cameras"

# Champs remis à une valeur neutre quand l'imprimante n'imprime pas, pour que
# le site n'affiche pas les restes de la dernière impression.
TELEMETRY_DEFAULTS = {
    "progress": 0, "remaining_min": 0, "layer_current": 0,
    "layer_total": 0, "error_code": 0, "current_file": "",
    "speed_level": "", "chamber_temp": None,
}
OFFLINE_TELEMETRY = {"state": "offline", **TELEMETRY_DEFAULTS}


class SupabaseAPI:
    def __init__(self, url: str, secret_key: str, *, dry_run: bool = False):
        self.url = url
        self.dry_run = dry_run
        self.session = requests.Session()
        self.session.headers.update({"apikey": secret_key})
        # Bearer seulement si la clé est un JWT (clé « legacy ») ; un sb_secret_ y serait rejeté.
        if secret_key.startswith("eyJ"):
            self.session.headers["Authorization"] = f"Bearer {secret_key}"

    # ── Santé ─────────────────────────────────────────────────────────────

    def check(self) -> tuple[bool, str]:
        try:
            r = self.session.get(f"{self.url}/rest/v1/qp_printer_telemetry?limit=1", timeout=5)
        except requests.RequestException as e:
            return False, f"Supabase injoignable : {e}"
        if r.status_code == 404:
            return False, "Table qp_printer_telemetry introuvable : exécute supabase/schema.sql"
        if r.status_code in (401, 403):
            return False, "Clé refusée : SUPABASE_SECRET_KEY doit être la clé secrète (sb_secret_…)"
        if not r.ok:
            return False, f"Supabase erreur {r.status_code} : {r.text[:200]}"
        return True, f"Supabase OK ({self.url})"

    # ── Télémétrie ────────────────────────────────────────────────────────

    def upsert_telemetry(self, printer_id: str, fields: dict) -> bool:
        payload = dict(fields)
        for key, default in TELEMETRY_DEFAULTS.items():
            if payload.get(key) is None:
                payload[key] = default
        payload["printer_id"] = printer_id
        payload["updated_at"] = datetime.now(UTC).isoformat()

        if self.dry_run:
            log.debug("[dry-run] upsert %s %s", printer_id, payload)
            return True
        try:
            r = self.session.post(
                f"{self.url}/rest/v1/qp_printer_telemetry",
                headers={"Content-Type": "application/json", "Prefer": "resolution=merge-duplicates"},
                json=payload,
                timeout=10,
            )
        except requests.RequestException as e:
            log.warning("upsert %s : %s", printer_id, e)
            return False
        if not r.ok:
            log.warning("upsert %s : %s %s", printer_id, r.status_code, r.text[:200])
        return r.ok

    # ── Accès réseau (admin uniquement côté site) ─────────────────────────

    def upsert_network(self, printer_id: str, serial: str, ip: str | None, access_code: str) -> bool:
        payload = {
            "printer_id": printer_id, "serial": serial, "ip": ip, "access_code": access_code,
            "updated_at": datetime.now(UTC).isoformat(),
        }
        if self.dry_run:
            log.debug("[dry-run] réseau %s ip=%s", printer_id, ip)
            return True
        try:
            r = self.session.post(
                f"{self.url}/rest/v1/qp_printer_network",
                headers={"Content-Type": "application/json", "Prefer": "resolution=merge-duplicates"},
                json=payload,
                timeout=10,
            )
        except requests.RequestException as e:
            log.warning("réseau %s : %s", printer_id, e)
            return False
        if not r.ok:
            log.warning("réseau %s : %s %s", printer_id, r.status_code, r.text[:200])
        return r.ok

    # ── Storage ───────────────────────────────────────────────────────────

    def upload(self, path: str, data: bytes, content_type: str) -> bool:
        if self.dry_run:
            log.debug("[dry-run] upload %s (%d octets)", path, len(data))
            return True
        try:
            r = self.session.post(
                f"{self.url}/storage/v1/object/{CAMERA_BUCKET}/{path}",
                headers={"Content-Type": content_type, "x-upsert": "true"},
                data=data,
                timeout=10,
            )
        except requests.RequestException as e:
            log.warning("upload %s : %s", path, e)
            return False
        if not r.ok:
            log.warning("upload %s : %s %s", path, r.status_code, r.text[:200])
        return r.ok

    # ── Commandes admin (stop / pause / resume) ───────────────────────────

    def pending_commands(self) -> list[dict]:
        if self.dry_run:
            return []
        try:
            r = self.session.get(
                f"{self.url}/rest/v1/qp_printer_commands?status=eq.pending&order=created_at.asc",
                timeout=5,
            )
            return r.json() if r.ok else []
        except (requests.RequestException, ValueError):
            return []

    def set_command_status(self, command_id: str, status: str) -> None:
        if self.dry_run:
            return
        try:
            self.session.patch(
                f"{self.url}/rest/v1/qp_printer_commands?id=eq.{command_id}",
                headers={"Content-Type": "application/json"},
                json={"status": status},
                timeout=5,
            )
        except requests.RequestException as e:
            log.warning("commande %s : statut non mis à jour (%s)", command_id, e)

    # ── Notifications push ────────────────────────────────────────────────

    def _get(self, table: str, params: dict) -> list[dict]:
        if self.dry_run and table != "qp_reservations":
            return []
        try:
            r = self.session.get(f"{self.url}/rest/v1/{table}", params=params, timeout=5)
            return r.json() if r.ok else []
        except (requests.RequestException, ValueError):
            return []

    def reservation_owner(self, printer_id: str) -> str | None:
        """Login de la réservation en cours sur l'imprimante (ou terminée il y a moins de 30 min)."""
        now = datetime.now(UTC)
        rows = self._get("qp_reservations", {
            "select": "login,start_at",
            "printer_id": f"eq.{printer_id}",
            "start_at": f"lte.{(now + timedelta(minutes=5)).isoformat()}",
            "end_at": f"gte.{(now - timedelta(minutes=30)).isoformat()}",
            "order": "start_at.desc",
            "limit": "1",
        })
        return rows[0]["login"] if rows else None

    def reservations_starting(self, start_from: datetime, start_to: datetime) -> list[dict]:
        return self._get("qp_reservations", {
            "select": "id,printer_id,login,project,start_at",
            "and": f"(start_at.gt.{start_from.isoformat()},start_at.lte.{start_to.isoformat()})",
        })

    def push_subscriptions(self, logins: list[str]) -> list[dict]:
        if not logins:
            return []
        quoted = ",".join(f'"{login}"' for login in logins)
        return self._get("qp_push_subscriptions", {
            "select": "endpoint,p256dh,auth,login",
            "login": f"in.({quoted})",
        })

    def delete_push_subscription(self, endpoint: str) -> None:
        if self.dry_run:
            return
        try:
            self.session.delete(f"{self.url}/rest/v1/qp_push_subscriptions",
                                params={"endpoint": f"eq.{endpoint}"}, timeout=5)
        except requests.RequestException as e:
            log.warning("abonnement push non supprimé : %s", e)
