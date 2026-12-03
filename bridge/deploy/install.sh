#!/bin/bash
# Installe le bridge comme service launchd de l'utilisateur courant :
# démarrage à l'ouverture de session, redémarrage automatique s'il s'arrête.
#
#   bridge/deploy/install.sh            # installe / met à jour et démarre
#   bridge/deploy/install.sh uninstall  # arrête et retire le service
set -euo pipefail

LABEL="re.epitech.bde.hub-printers.bridge"
BRIDGE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_DIR="$(cd "$BRIDGE_DIR/.." && pwd)"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
DOMAIN="gui/$(id -u)"

if [[ "${1:-}" == "uninstall" ]]; then
  launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
  rm -f "$PLIST"
  echo "Service retiré."
  exit 0
fi

[[ -f "$REPO_DIR/.env" ]] || { echo "✗ $REPO_DIR/.env manquant (copier .env.example)"; exit 1; }

if [[ ! -x "$BRIDGE_DIR/.venv/bin/python" ]]; then
  # bambulabs_api est testé jusqu'à Python 3.13 : on préfère une version connue.
  PY=""
  for candidate in python3.13 python3.12 python3.11; do
    if command -v "$candidate" >/dev/null; then PY="$candidate"; break; fi
  done
  [[ -n "$PY" ]] || { echo "✗ Python 3.11 à 3.13 introuvable"; exit 1; }
  echo "→ Création du venv ($PY)…"
  "$PY" -m venv "$BRIDGE_DIR/.venv"
fi
"$BRIDGE_DIR/.venv/bin/pip" install -q -r "$BRIDGE_DIR/requirements.txt"

mkdir -p "$BRIDGE_DIR/logs" "$(dirname "$PLIST")"
sed -e "s#__LABEL__#$LABEL#g" -e "s#__BRIDGE_DIR__#$BRIDGE_DIR#g" -e "s#__REPO_DIR__#$REPO_DIR#g" \
  "$BRIDGE_DIR/deploy/bridge.plist.template" > "$PLIST"

launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
launchctl bootstrap "$DOMAIN" "$PLIST"
echo "✓ Service $LABEL démarré."
echo "  Logs : tail -f $BRIDGE_DIR/logs/bridge.log"
echo "  État : launchctl print $DOMAIN/$LABEL | grep state"
