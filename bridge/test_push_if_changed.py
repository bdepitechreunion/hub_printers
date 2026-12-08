"""Test sans framework de PrinterWorker._push_if_changed.

    python bridge/test_push_if_changed.py

Vérifie qu'une télémétrie identique (à la température près) n'est écrite qu'une
fois, qu'un changement est écrit, et que le battement de cœur réécrit le même état.
"""

from __future__ import annotations

import os
import sys
import types

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

try:
    import bambulabs_api  # noqa: F401
except ImportError:  # pas besoin de la vraie lib pour ce test
    sys.modules["bambulabs_api"] = types.SimpleNamespace(Printer=object)

import worker  # noqa: E402


class FakeAPI:
    def __init__(self) -> None:
        self.calls: list[dict] = []

    def upsert_telemetry(self, printer_id: str, data: dict) -> bool:
        self.calls.append(data)
        return True


class FakeClock:
    def __init__(self) -> None:
        self.now = 1000.0

    def monotonic(self) -> float:
        return self.now


def make_worker() -> tuple[worker.PrinterWorker, FakeAPI]:
    api = FakeAPI()
    w = worker.PrinterWorker.__new__(worker.PrinterWorker)  # pas besoin de config ni de découverte
    w.cfg = types.SimpleNamespace(id="test")
    w.api = api
    w._pushed = None
    return w, api


def main() -> None:
    clock = FakeClock()
    worker.time = types.SimpleNamespace(monotonic=clock.monotonic, time=lambda: clock.now)
    w, api = make_worker()

    idle = {"state": "idle", "progress": None, "nozzle_temp": 25, "bed_temp": 24, "chamber_temp": 22}

    assert w._push_if_changed(dict(idle))
    clock.now += 12
    assert w._push_if_changed({**idle, "nozzle_temp": 26, "bed_temp": 23})
    assert len(api.calls) == 1, f"températures seules : 1 écriture attendue, {len(api.calls)}"

    clock.now += 12
    assert w._push_if_changed({**idle, "state": "printing", "progress": 3})
    assert len(api.calls) == 2, f"état différent : écriture attendue, {len(api.calls)}"

    clock.now += 61
    assert w._push_if_changed({**idle, "state": "printing", "progress": 3})
    assert len(api.calls) == 3, f"même état après 61 s : écriture attendue, {len(api.calls)}"

    print("OK : 3 écritures pour 4 cycles")


if __name__ == "__main__":
    main()
