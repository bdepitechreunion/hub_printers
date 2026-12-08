#!/usr/bin/env python3
"""Tek3D - bridge Bambu Lab → Supabase.

Lit l'état des imprimantes du hub (MQTT local), le pousse dans Supabase, et
exécute les commandes admin (stop / pause / resume) envoyées depuis le site.

    python bridge/main.py              # mode normal
    python bridge/main.py --dry-run    # lit les imprimantes, n'écrit rien dans Supabase
    python bridge/main.py --once       # un seul relevé puis sortie (diagnostic)
"""

from __future__ import annotations

import argparse
import logging
import logging.handlers
import signal
import sys
import threading
import time

from config import ConfigError, Settings, load_settings
from discovery import PrinterDiscovery
from notifier import Notifier
from supabase_api import SupabaseAPI
from worker import PrinterWorker

log = logging.getLogger("bridge")

DISCOVERY_WARMUP_SEC = 10   # attente max des premières annonces SSDP au démarrage
SUPABASE_RETRY_SEC = 30     # Supabase injoignable au démarrage : on réessaie au lieu de quitter
ONCE_MQTT_WAIT_SEC = 30     # --once : délai max pour recevoir l'état MQTT


def setup_logging(settings: Settings, verbose: bool) -> None:
    handlers: list[logging.Handler] = [logging.StreamHandler(sys.stdout)]
    if settings.log_file:
        settings.log_file.parent.mkdir(parents=True, exist_ok=True)
        handlers.append(logging.handlers.RotatingFileHandler(
            settings.log_file, maxBytes=5_000_000, backupCount=3, encoding="utf-8"))
    logging.basicConfig(
        level=logging.DEBUG if verbose else logging.INFO,
        format="%(asctime)s %(levelname)-7s %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        handlers=handlers,
    )
    # bambulabs_api logue chaque tentative ratée (caméra, MQTT pas prêt…) en boucle :
    # le worker résume déjà ces situations, on coupe le bruit.
    logging.getLogger("bambulabs_api").setLevel(logging.CRITICAL)
    logging.getLogger("urllib3").setLevel(logging.WARNING)


def execute_commands(api: SupabaseAPI, workers: dict[str, PrinterWorker]) -> None:
    for cmd in api.pending_commands():
        worker = workers.get(cmd.get("printer_id"))
        ok = worker.command(cmd.get("command", "")) if worker else False
        api.set_command_status(cmd["id"], "done" if ok else "error")


def wait_for_discovery(discovery: PrinterDiscovery, settings: Settings, timeout: float) -> None:
    deadline = time.monotonic() + timeout
    wanted = {p.serial for p in settings.printers}
    while time.monotonic() < deadline and not wanted <= set(discovery.snapshot()):
        time.sleep(0.5)
    seen = discovery.snapshot()
    for p in settings.printers:
        found = seen.get(p.serial)
        where = found.ip if found else (f"non vue, IP de secours {p.fallback_ip}" if p.fallback_ip else "non vue sur le réseau")
        log.info("  %-10s %s", p.name, where)


def run_once(workers: list[PrinterWorker]) -> int:
    """Connecte, attend un état MQTT complet, affiche et sort. Code 0 si tout répond."""
    results: dict[str, dict | None] = {}
    for w in workers:
        w.tick()  # connexion
    deadline = time.monotonic() + ONCE_MQTT_WAIT_SEC
    while time.monotonic() < deadline and len(results) < len(workers):
        for w in workers:
            if w.cfg.id not in results:
                data = w.tick()
                if data:
                    results[w.cfg.id] = data
        time.sleep(3)
    print()
    for w in workers:
        data = results.get(w.cfg.id)
        print(f"{w.cfg.name:<10} {data if data else 'aucune réponse'}")
        w.stop()
    return 0 if len(results) == len(workers) else 1


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Bridge Bambu Lab → Supabase (Tek3D).")
    parser.add_argument("--dry-run", action="store_true", help="n'écrit rien dans Supabase")
    parser.add_argument("--once", action="store_true", help="un seul relevé puis sortie")
    parser.add_argument("--only", metavar="ID", action="append", help="limiter à une imprimante (répétable)")
    parser.add_argument("--no-camera", action="store_true", help="désactive caméra et miniatures")
    parser.add_argument("-v", "--verbose", action="store_true")
    args = parser.parse_args(argv)

    try:
        settings = load_settings(require_supabase=not args.dry_run)
    except ConfigError as e:
        print(f"Configuration invalide : {e}", file=sys.stderr)
        return 2
    if args.no_camera:
        settings = Settings(**{**settings.__dict__, "camera_enabled": False, "thumbnails_enabled": False})
    if args.only:
        unknown = set(args.only) - {p.id for p in settings.printers}
        if unknown:
            print(f"Imprimante(s) inconnue(s) : {', '.join(sorted(unknown))}", file=sys.stderr)
            return 2
        settings = Settings(**{**settings.__dict__, "printers": tuple(p for p in settings.printers if p.id in args.only)})

    setup_logging(settings, args.verbose)
    log.info("Tek3D bridge%s - %d imprimante(s), relevé toutes les %ss",
             " [dry-run]" if args.dry_run else "", len(settings.printers), settings.poll_seconds)

    api = SupabaseAPI(settings.supabase_url, settings.supabase_secret_key, dry_run=args.dry_run)
    if not args.dry_run:
        # On ne quitte pas si Supabase est injoignable (VM qui redémarre, réseau…) :
        # le bridge doit tourner en continu. --once garde l'ancien comportement.
        while True:
            ok, message = api.check()
            log.info(message)
            if ok:
                break
            if args.once:
                return 1
            time.sleep(SUPABASE_RETRY_SEC)

    workers_by_serial: dict[str, PrinterWorker] = {}
    discovery = PrinterDiscovery(
        on_change=lambda serial, _old, _new: (w := workers_by_serial.get(serial)) and w.notify_ip_change())
    discovery.start()
    log.info("Découverte des imprimantes…")
    wait_for_discovery(discovery, settings, DISCOVERY_WARMUP_SEC)

    notifier = Notifier(api, settings.vapid_private_key, settings.vapid_subject, dry_run=args.dry_run)
    log.info(notifier.describe())

    workers = [PrinterWorker(p, settings, api, discovery, notifier) for p in settings.printers]
    workers_by_serial.update({w.cfg.serial: w for w in workers})

    if args.once:
        code = run_once(workers)
        discovery.stop()
        return code

    stop = threading.Event()
    signal.signal(signal.SIGTERM, lambda *_: stop.set())
    signal.signal(signal.SIGINT, lambda *_: stop.set())

    for w in workers:
        w.start()
    by_id = {w.cfg.id: w for w in workers}
    printers_by_id = {p.id: p for p in settings.printers}
    while not stop.wait(settings.poll_seconds):
        execute_commands(api, by_id)
        notifier.check_reminders(printers_by_id)

    log.info("Arrêt du bridge…")
    for w in workers:
        w.stop()
    notifier.shutdown()
    discovery.stop()
    return 0


if __name__ == "__main__":
    sys.exit(main())
