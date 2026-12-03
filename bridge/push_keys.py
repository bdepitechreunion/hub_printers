#!/usr/bin/env python3
"""Génère une paire de clés VAPID pour les notifications push.

    bridge/.venv/bin/python bridge/push_keys.py

- VAPID_PRIVATE_KEY → .env (bridge uniquement, ne jamais commiter) ;
- clé publique → PUSH_PUBLIC_KEY dans web/src/config.js.
Changer de paire invalide les abonnements existants (chacun réactive ses notifications).
"""

import base64

from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid02


def b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def main() -> None:
    vapid = Vapid02()
    vapid.generate_keys()
    private = b64url(vapid.private_key.private_numbers().private_value.to_bytes(32, "big"))
    public = b64url(vapid.public_key.public_bytes(
        serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint))
    print(f"VAPID_PRIVATE_KEY={private}")
    print(f"PUSH_PUBLIC_KEY (web/src/config.js) = {public}")


if __name__ == "__main__":
    main()
