#!/bin/bash
# Lance le bridge avec le venv du dépôt. Utilisé par launchd (voir install.sh).
set -euo pipefail
BRIDGE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
exec "$BRIDGE_DIR/.venv/bin/python" "$BRIDGE_DIR/main.py" "$@"
