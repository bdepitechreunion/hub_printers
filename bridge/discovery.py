"""Découverte des imprimantes Bambu Lab sur le réseau local, par numéro de série.

Les imprimantes Bambu annoncent leur présence en SSDP (UDP, ports 2021 / 1990),
environ toutes les quelques secondes, avec leur numéro de série (USN) et leur IP
actuelle (Location). On écoute ces annonces pour toujours connaître l'IP à jour,
même après un redémarrage qui change l'adresse DHCP.

Aucune dépendance : bibliothèque standard uniquement.

Utilisation dans le bridge :

    from discovery import PrinterDiscovery

    discovery = PrinterDiscovery(on_change=lambda serial, old, new: ...)
    discovery.start()
    ip = discovery.wait_for_ip("0300DA5C2900438", timeout=30)

En ligne de commande (diagnostic) :

    python3 bridge/discovery.py --timeout 30
"""

from __future__ import annotations

import argparse
import logging
import select
import socket
import struct
import threading
import time
from dataclasses import dataclass, field

log = logging.getLogger("bridge.discovery")

SSDP_MULTICAST = "239.255.255.250"
SSDP_PORTS = (2021, 1990)
BAMBU_ST = "urn:bambulab-com:device:3dprinter:1"

M_SEARCH = (
    "M-SEARCH * HTTP/1.1\r\n"
    f"HOST: {SSDP_MULTICAST}:1990\r\n"
    'MAN: "ssdp:discover"\r\n'
    "MX: 1\r\n"
    f"ST: {BAMBU_ST}\r\n"
    "\r\n"
).encode()


@dataclass
class DiscoveredPrinter:
    serial: str
    ip: str
    name: str = ""
    model: str = ""
    firmware: str = ""
    signal_dbm: int | None = None
    last_seen: float = field(default_factory=time.time)


def parse_ssdp(data: bytes) -> DiscoveredPrinter | None:
    """Parse une annonce SSDP Bambu. Retourne None si ce n'est pas une imprimante."""
    lines = data.decode("utf-8", errors="replace").split("\r\n")
    if not lines or not lines[0].startswith(("NOTIFY", "HTTP/1.1 200")):
        return None  # ignore notamment les M-SEARCH (les nôtres inclus)

    headers: dict[str, str] = {}
    for line in lines[1:]:
        key, sep, value = line.partition(":")
        if sep:
            headers[key.strip().lower()] = value.strip()

    kind = headers.get("nt") or headers.get("st") or ""
    serial, ip = headers.get("usn"), headers.get("location")
    if "bambulab" not in kind or not serial or not ip:
        return None

    signal = headers.get("devsignal.bambu.com")
    return DiscoveredPrinter(
        serial=serial,
        ip=ip,
        name=headers.get("devname.bambu.com", ""),
        model=headers.get("devmodel.bambu.com", ""),
        firmware=headers.get("devversion.bambu.com", ""),
        signal_dbm=int(signal) if signal and signal.lstrip("-").isdigit() else None,
    )


def _open_reply_socket() -> socket.socket:
    """Socket sur un port libre : envoie les M-SEARCH et reçoit les réponses
    unicast des imprimantes. Marche même quand 2021 / 1990 sont pris."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM, socket.IPPROTO_UDP)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    s.bind(("", 0))
    return s


def _open_listen_socket(port: int) -> socket.socket | None:
    """Écoute des annonces sur un port SSDP. None si le port est déjà pris
    (Bambu Studio ouvert sur le Mac, dans n'importe quelle session)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM, socket.IPPROTO_UDP)
    try:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        if hasattr(socket, "SO_REUSEPORT"):
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEPORT, 1)
        s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        s.bind(("", port))
    except OSError as e:
        s.close()
        log.debug("port SSDP %s indisponible : %s", port, e)
        return None
    try:
        mreq = struct.pack("4s4s", socket.inet_aton(SSDP_MULTICAST), socket.inet_aton("0.0.0.0"))
        s.setsockopt(socket.IPPROTO_IP, socket.IP_ADD_MEMBERSHIP, mreq)
    except OSError as e:  # pas bloquant : les annonces broadcast suffisent
        log.debug("multicast indisponible sur le port %s : %s", port, e)
    return s


class PrinterDiscovery:
    """Écoute en tâche de fond et tient à jour la table numéro de série → IP.

    `on_change(serial, old_ip, new_ip)` est appelé (depuis le thread d'écoute)
    à la première détection d'une imprimante (old_ip=None) et à chaque
    changement d'IP. C'est là qu'il faut déclencher la reconnexion MQTT/caméra.
    """

    def __init__(self, on_change=None, search_interval: float = 60.0):
        self._on_change = on_change
        self._search_interval = search_interval
        self._printers: dict[str, DiscoveredPrinter] = {}
        self._cond = threading.Condition()
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._socks: list[socket.socket] = []  # [socket de réponse, puis ports SSDP ouverts]
        self._listening: dict[int, socket.socket] = {}
        self._warned_ports: set[int] = set()

    # ── Cycle de vie ──────────────────────────────────────────────────────

    def start(self) -> PrinterDiscovery:
        if self._thread:
            return self
        self._socks = [_open_reply_socket()]
        self._open_missing_ports()
        self._thread = threading.Thread(target=self._run, name="printer-discovery", daemon=True)
        self._thread.start()
        self.search()
        return self

    def stop(self) -> None:
        self._stop.set()
        if self._thread:
            self._thread.join(timeout=2)
        for s in self._socks:
            s.close()
        self._thread, self._socks, self._listening = None, [], {}

    def __enter__(self):
        return self.start()

    def __exit__(self, *exc):
        self.stop()

    # ── API ───────────────────────────────────────────────────────────────

    def search(self) -> None:
        """Demande aux imprimantes de s'annoncer tout de suite (M-SEARCH)."""
        if not self._socks:
            return
        for target in ((SSDP_MULTICAST, 1990), ("255.255.255.255", 2021)):
            try:
                self._socks[0].sendto(M_SEARCH, target)
            except OSError as e:
                log.debug("M-SEARCH vers %s impossible : %s", target, e)

    def get_ip(self, serial: str) -> str | None:
        with self._cond:
            p = self._printers.get(serial)
            return p.ip if p else None

    def wait_for_ip(self, serial: str, timeout: float | None = None) -> str | None:
        """Bloque jusqu'à ce que l'imprimante soit vue (ou `timeout` secondes)."""
        deadline = None if timeout is None else time.monotonic() + timeout
        with self._cond:
            while serial not in self._printers:
                remaining = None if deadline is None else deadline - time.monotonic()
                if remaining is not None and remaining <= 0:
                    return None
                self._cond.wait(remaining)
            return self._printers[serial].ip

    def snapshot(self) -> dict[str, DiscoveredPrinter]:
        with self._cond:
            return dict(self._printers)

    # ── Interne ───────────────────────────────────────────────────────────

    def _run(self) -> None:
        last_search = time.monotonic()
        while not self._stop.is_set():
            ready, _, _ = select.select(self._socks, [], [], 1.0)
            for s in ready:
                try:
                    data, _addr = s.recvfrom(4096)
                except OSError:
                    continue
                printer = parse_ssdp(data)
                if printer:
                    self._record(printer)
            if time.monotonic() - last_search >= self._search_interval:
                self._open_missing_ports()
                self.search()
                last_search = time.monotonic()

    def _open_missing_ports(self) -> None:
        """(Ré)essaie d'écouter les ports SSDP pas encore ouverts. Un port pris
        n'est jamais bloquant : les réponses aux M-SEARCH arrivent quand même."""
        for port in SSDP_PORTS:
            if port in self._listening:
                continue
            s = _open_listen_socket(port)
            if s:
                self._listening[port] = s
                self._socks.append(s)
                log.info("Découverte : écoute du port SSDP %s", port)
            elif port not in self._warned_ports:
                self._warned_ports.add(port)
                log.warning("Découverte : port SSDP %s déjà pris (Bambu Studio ouvert ?), "
                            "on s'appuie sur les réponses aux recherches", port)

    def _record(self, printer: DiscoveredPrinter) -> None:
        with self._cond:
            previous = self._printers.get(printer.serial)
            self._printers[printer.serial] = printer
            self._cond.notify_all()
        old_ip = previous.ip if previous else None
        if old_ip != printer.ip:
            log.info("%s (%s) : %s → %s", printer.name or "?", printer.serial, old_ip, printer.ip)
            if self._on_change:
                try:
                    self._on_change(printer.serial, old_ip, printer.ip)
                except Exception:
                    log.exception("on_change a échoué pour %s", printer.serial)


def discover(timeout: float = 10.0) -> dict[str, DiscoveredPrinter]:
    """Découverte ponctuelle : écoute `timeout` secondes et renvoie ce qui a été vu."""
    with PrinterDiscovery() as d:
        time.sleep(timeout)
        return d.snapshot()


def main() -> None:
    parser = argparse.ArgumentParser(description="Liste les imprimantes Bambu Lab du réseau local.")
    parser.add_argument("--timeout", type=float, default=15.0, help="durée d'écoute en secondes")
    args = parser.parse_args()

    print(f"Écoute des annonces SSDP pendant {args.timeout:.0f}s…")
    found = discover(args.timeout)
    if not found:
        print("Aucune imprimante détectée (même réseau ? pare-feu UDP 2021/1990 ?).")
        return
    print(f"\n{'Nom':<12} {'Série':<17} {'IP':<15} {'Modèle':<7} {'Firmware':<12} Signal")
    for p in sorted(found.values(), key=lambda p: p.name.lower()):
        signal = f"{p.signal_dbm} dBm" if p.signal_dbm is not None else "—"
        print(f"{p.name:<12} {p.serial:<17} {p.ip:<15} {p.model:<7} {p.firmware:<12} {signal}")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    main()
