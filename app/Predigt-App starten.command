#!/bin/sh
# Startet Baruch in Google Chrome. Dieses Fenster offen lassen.
cd "$(dirname "$0")" || exit 1
if curl -s -m 2 -o /dev/null http://localhost:8766/; then
  echo "Baruch läuft schon. Chrome wird geöffnet, dieses Fenster kann zu."
  open -a "Google Chrome" "http://localhost:8766/"
  exit 0
fi
(sleep 2; open -a "Google Chrome" "http://localhost:8766/") &
exec python3 server.py
