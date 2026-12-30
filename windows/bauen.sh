#!/bin/sh
# Baut dist/Baruch-Windows.zip (ohne eigene Folien).
set -eu
cd "$(dirname "$0")/.."
BAU="$(mktemp -d)"; Z="$BAU/Baruch"
mkdir -p "$Z/app" dist
(cd app && cp -R server.py index.html app.js publikum.html folie.js folie.css erkennung.js klang.js schriften.css schriften bibel "$Z/app/")
cp windows/pdf_win.py windows/pptx.ps1 windows/ocr.ps1 "$Z/app/"
cp windows/start.ps1 windows/einrichten.ps1 "windows/Baruch starten.bat" windows/LIESMICH.txt "windows/PROMPT fuer Claude.txt" "$Z/"
cp LIZENZEN.md "$Z/"
# Symbol für die Verknüpfung (ICO mit eingebettetem PNG)
swiftc -O mac/icon.swift -o "$BAU/icon" && "$BAU/icon" mac/icon-vorlage.webp "$BAU/icon.png"
sips -z 256 256 "$BAU/icon.png" --out "$BAU/256.png" >/dev/null
python3 -c 'import struct,sys; p=open(sys.argv[1],"rb").read(); open(sys.argv[2],"wb").write(struct.pack("<HHHBBBBHHII",0,1,1,0,0,0,0,1,32,len(p),22)+p)' "$BAU/256.png" "$Z/baruch.ico"
rm -f dist/Baruch-Windows.zip
(cd "$BAU" && zip -qr - Baruch -x '*.DS_Store') > dist/Baruch-Windows.zip
rm -rf "$BAU"
echo "Fertig: dist/Baruch-Windows.zip"
