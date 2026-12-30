#!/bin/sh
# Baut dist/Baruch.app und das Paket zum Weitergeben. Braucht: Xcode-Werkzeuge, brew install whisper-cpp.
set -eu
cd "$(dirname "$0")/.."
BAU="$(mktemp -d)"
APP="$BAU/Baruch.app"
R="$APP/Contents/Resources"
mkdir -p "$APP/Contents/MacOS" "$R/app" "$R/werkzeug" "$R/whisper" dist

cp mac/Info.plist "$APP/Contents/"
sed 's/@MODELL_SHA@/1fc70f774d38eb169993ac391eea357ef47c88757ef72ee5943879b7e8e2bc69/' mac/App.swift > "$BAU/App.swift"
swiftc -O "$BAU/App.swift" -o "$APP/Contents/MacOS/Baruch"
swiftc -O app/ocr.swift -o "$R/werkzeug/ocr"
swiftc -O app/pdf.swift -o "$R/werkzeug/pdf"

# App-Symbol aus der Vorlage in allen Größen
swiftc -O mac/icon.swift -o "$BAU/icon"
"$BAU/icon" mac/icon-vorlage.webp "$BAU/icon.png"
mkdir "$BAU/Baruch.iconset"
for g in 16 32 128 256 512; do
  sips -z $g $g "$BAU/icon.png" --out "$BAU/Baruch.iconset/icon_${g}x${g}.png" >/dev/null
  sips -z $((g*2)) $((g*2)) "$BAU/icon.png" --out "$BAU/Baruch.iconset/icon_${g}x${g}@2x.png" >/dev/null
done
iconutil -c icns "$BAU/Baruch.iconset" -o "$R/Baruch.icns"

# Programmdateien einzeln benennen, damit nie eigene Folien mit ins Paket geraten
(cd app && cp -R server.py index.html app.js publikum.html folie.js folie.css erkennung.js klang.js schriften.css schriften bibel "$R/app/")

# Spracherkennung samt Bibliotheken einpacken und auf "liegt daneben" umstellen
W="$R/whisper"
GGML="$(brew --prefix ggml)"
cp -L "$(brew --prefix whisper-cpp)/bin/whisper-server" "$W/"
cp -L "$GGML"/libexec/*.so "$W/"
suche() { # Pfad einer Bibliothek zu ihrem Namen
  for d in "$(brew --prefix whisper-cpp)/lib" "$GGML/lib" "$(brew --prefix libomp 2>/dev/null)/lib"; do
    [ -f "$d/$1" ] && { echo "$d/$1"; return; }
  done
  echo "Bibliothek nicht gefunden: $1" >&2; return 1
}
neu=1
while [ "$neu" = 1 ]; do
  neu=0
  for f in "$W"/*; do
    for dep in $(otool -L "$f" | tail -n +2 | awk '{print $1}' | grep -E '^(@rpath|/opt/|/usr/local/)' || true); do
      n="$(basename "$dep")"
      if [ ! -f "$W/$n" ]; then cp -L "$(suche "$n")" "$W/$n"; neu=1; fi
    done
  done
done
chmod u+w "$W"/*
for f in "$W"/*; do
  for dep in $(otool -L "$f" | tail -n +2 | awk '{print $1}' | grep -E '^(@rpath|/opt/|/usr/local/)' || true); do
    install_name_tool -change "$dep" "@loader_path/$(basename "$dep")" "$f" 2>/dev/null
  done
  codesign --force -s - "$f" 2>/dev/null
done
cp LIZENZEN.md "$R/"
codesign --force --deep -s - "$APP"

rm -rf dist/Baruch.app dist/Baruch.zip
ditto "$APP" dist/Baruch.app
ditto -c -k --keepParent dist/Baruch.app dist/Baruch.zip
cp mac/LIESMICH.txt "$BAU/"
mkdir "$BAU/Baruch-Paket" && cp -R "$APP" "$BAU/LIESMICH.txt" "$BAU/Baruch-Paket/"
rm -f dist/Baruch.zip && ditto -c -k --keepParent "$BAU/Baruch-Paket" dist/Baruch.zip
rm -rf "$BAU"
echo "Fertig: dist/Baruch.app und dist/Baruch.zip"
