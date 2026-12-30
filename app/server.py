# Baruch: liefert die Seiten aus, hört mit Whisper zu und bereitet Folien auf.
# Alles bleibt auf diesem Rechner (nur 127.0.0.1). Läuft auf dem Mac und unter Windows (siehe ../windows).
import threading, time
import atexit, glob, http.server, json, os, re, shutil, signal, subprocess, sys, time, urllib.parse, urllib.request, uuid, zipfile
import xml.etree.ElementTree as ET

os.chdir(os.path.dirname(os.path.abspath(__file__)))
PORT, WPORT = 8766, 8767
# Für den späteren Umbau zur Mac-App: alles, was sich dann ändert, steht hier.
# Das Programm (dieser Ordner) wird nur gelesen, geschrieben wird allein nach DATEN.
MODEL = os.environ.get('PREDIGT_MODELL') or os.path.expanduser('~/.cache/whisper-cpp/ggml-large-v3-turbo.bin')
WHISPER = os.environ.get('PREDIGT_WHISPER') or shutil.which('whisper-server') or '/opt/homebrew/bin/whisper-server'
DATEN = os.path.abspath(os.environ.get('PREDIGT_DATEN') or '.')
FOLIEN = os.path.join(DATEN, 'folien')
AKTUELL = os.path.join(FOLIEN, 'aktuell.json')
HOSTS = (f'localhost:{PORT}', f'127.0.0.1:{PORT}')
PROMPT = 'Predigt über die Bibel: Johannes, Römer, Psalm, Korinther, Mose, Jesaja, Hebräer, Matthäus, Kolosser, Offenbarung. Kapitel und Vers.'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
P = '{http://schemas.openxmlformats.org/presentationml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
CODES = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SOL ISA JER LAM EZE DAN HOS JOE AMO OBA JON MIC NAH HAB ZEP HAG ZEC MAL MAT MAR LUK JOH ACT ROM 1CO 2CO GAL EPH PHI COL 1TH 2TH 1TI 2TI TIT PHM HEB JAM 1PE 2PE 1JO 2JO 3JO JUD REV'.split()

POWERSHELL = ['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File']

AUSGABEN = {'elb': 'deuelbbk', 'lut': 'deu1912'}

def bibel(wahl='elb'):
    """Liest bibel/*vpl.zip (Zeilen wie 'JHN 3:16 Also hat ...'), falls vorhanden."""
    out = []
    for z in glob.glob(f"bibel/{AUSGABEN.get(wahl, 'deuelbbk')}_vpl.zip"):
        with zipfile.ZipFile(z) as f:
            name = next((n for n in f.namelist() if n.endswith('vpl.txt')), None)
            if not name:
                continue
            for line in f.read(name).decode('utf-8-sig').splitlines():
                m = re.match(r'(\w{3}) (\d+):(\d+) (.*)', line)
                if m and m[1] in CODES:
                    out.append([CODES.index(m[1]), int(m[2]), int(m[3]), m[4].replace('¶', '').strip()])
        break
    return out

def pptx_texte(path):
    """Text je sichtbarer Folie in der richtigen Reihenfolge."""
    with zipfile.ZipFile(path) as z:
        rels = {r.get('Id'): r.get('Target') for r in ET.fromstring(z.read('ppt/_rels/presentation.xml.rels'))}
        texte = []
        for s in ET.fromstring(z.read('ppt/presentation.xml')).iter(P + 'sldId'):
            x = ET.fromstring(z.read('ppt/' + rels[s.get(R + 'id')].lstrip('/').removeprefix('ppt/')))
            if x.get('show') != '0':
                texte.append(' '.join(''.join(t.text or '' for t in p.iter(A + 't')) for p in x.iter(A + 'p')).strip())
    return texte

# Keynote ist abgeschottet: die Datei muss über "open" kommen, sonst darf es sie nicht lesen.
KEYNOTE = '''on run {eingabe, ziel, dateiname}
  do shell script "open -g -a Keynote " & quoted form of eingabe
  tell application "Keynote"
    repeat 120 times
      if exists (first document whose name starts with dateiname) then exit repeat
      delay 0.5
    end repeat
    set d to first document whose name starts with dateiname
    export d to (POSIX file ziel) as slide images with properties {image format:JPEG, compression factor:0.85}
    close d saving no
  end tell
end run'''

def importieren(name, daten):
    ext = os.path.splitext(name)[1].lower()
    ordner = os.path.join(FOLIEN, uuid.uuid4().hex[:8])
    os.makedirs(ordner)
    stamm = 'folien-' + os.path.basename(ordner)
    quelle = os.path.join(ordner, stamm + ext)
    open(quelle, 'wb').write(daten)
    if ext in ('.jpg', '.jpeg', '.png'):
        bilder, texte = [quelle], [os.path.splitext(name)[0]]
    elif ext == '.pdf':
        r = subprocess.run(werkzeug('PDF') + [quelle, ordner], capture_output=True, text=True, encoding='utf-8', timeout=240, check=True)
        texte = json.loads(r.stdout)
        bilder = sorted(glob.glob(ordner + '/seite*.jpg'))
    elif ext in ('.pptx', '.key'):
        ziel = os.path.join(ordner, 'bilder')
        if os.name == 'nt':
            if ext == '.key':
                raise ValueError('Keynote gibt es nur am Mac. Bitte als PowerPoint oder PDF speichern.')
            befehl = POWERSHELL + ['pptx.ps1', quelle, ziel]
        else:
            befehl = ['osascript', '-e', KEYNOTE, quelle, ziel, stamm]
        subprocess.run(befehl, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=240, check=True)
        bilder = sorted(glob.glob(ziel + '/*.jp*g'))
        texte = pptx_texte(quelle) if ext == '.pptx' else []
    else:
        raise ValueError('Bitte PowerPoint, Keynote, PDF oder Bilder wählen.')
    gelesen = lies_bilder(bilder)
    return [{'bild': os.path.relpath(b, DATEN).replace(os.sep, '/'), 'text': ' '.join(x for x in (texte[i] if i < len(texte) else '', gelesen[i]) if x)}
            for i, b in enumerate(bilder)]

def werkzeug(name):
    # In der Mac-App liegen die Swift-Werkzeuge fertig übersetzt bei (PREDIGT_OCR, PREDIGT_PDF)
    fertig = os.environ.get('PREDIGT_' + name)
    if fertig:
        return [fertig]
    if os.name == 'nt':
        return POWERSHELL + ['ocr.ps1'] if name == 'OCR' else [sys.executable, 'pdf_win.py']
    return ['swift', name.lower() + '.swift']

def lies_bilder(bilder):
    """Text, der im Folienbild steht (Apple Vision). Klappt das nicht, werden die Folien ohne Text geladen."""
    try:
        r = subprocess.run(werkzeug('OCR') + bilder, capture_output=True, timeout=300, check=True)
        return json.loads(r.stdout)
    except Exception as e:
        print('Texterkennung ging nicht:', e)
        return [''] * len(bilder)

def whisper(wav):
    grenze = uuid.uuid4().hex
    felder = {'language': 'de', 'response_format': 'json', 'prompt': PROMPT, 'temperature': '0'}
    body = b''.join(f'--{grenze}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in felder.items())
    body += f'--{grenze}\r\nContent-Disposition: form-data; name="file"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\n'.encode()
    body += wav + f'\r\n--{grenze}--\r\n'.encode()
    req = urllib.request.Request(f'http://127.0.0.1:{WPORT}/inference', body, {'Content-Type': 'multipart/form-data; boundary=' + grenze})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)

class H(http.server.SimpleHTTPRequestHandler):
    # Windows nimmt Dateitypen sonst aus der Registry, die manchmal falsch ist
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2'}
    def log_message(self, *a):
        pass

    def translate_path(self, path):
        # Folienbilder liegen bei den Daten, alles andere beim Programm
        if path.startswith('/folien/'):
            alt = os.getcwd()
            teil = os.path.relpath(super().translate_path(path), alt)
            return os.path.join(DATEN, teil)
        return super().translate_path(path)

    def end_headers(self):
        # Chrome soll nach Änderungen nie alte Programmteile aus dem Zwischenspeicher nehmen
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def antwort(self, obj, status=200):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.headers.get('Host') not in HOSTS:
            return self.send_error(403)
        if self.path.startswith('/bibel.json'):
            return self.antwort(bibel(self.path.partition('?')[2] or 'elb'))
        if self.path == '/folien.json':
            return self.antwort(json.load(open(AKTUELL)) if os.path.exists(AKTUELL) else [])
        super().do_GET()

    def do_POST(self):
        size = int(self.headers.get('Content-Length', 0))
        if self.headers.get('Host') not in HOSTS or self.headers.get('Origin') not in ['http://' + h for h in HOSTS] or size > 300_000_000:
            return self.send_error(403)
        daten = self.rfile.read(size)
        url = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(url.query)
        try:
            if url.path == '/hoeren':
                return self.antwort(whisper(daten))
            if url.path == '/folien':
                neu = importieren(os.path.basename(q['name'][0]), daten)
                alt = json.load(open(AKTUELL)) if q.get('dazu') and os.path.exists(AKTUELL) else []
                json.dump(alt + neu, open(AKTUELL, 'w'), ensure_ascii=False)
                return self.antwort(alt + neu)
        except subprocess.CalledProcessError as e:
            return self.antwort({'fehler': (e.stderr or str(e))[-300:]}, 500)
        except Exception as e:
            return self.antwort({'fehler': str(e)}, 500)
        if url.path in ('/wort', '/weg'):
            alt = json.load(open(AKTUELL)) if os.path.exists(AKTUELL) else []
            d = json.loads(daten)
            if url.path == '/wort':
                w = {k: str(d.get(k, '')).strip() for k in ('um', 'orig', 'sinn', 'text')}
                alt.append({'wort': w, 'text': ' '.join(w.values())})
            elif 0 <= d['nr'] < len(alt) and 'wort' in alt[d['nr']]:
                del alt[d['nr']]
            json.dump(alt, open(AKTUELL, 'w'), ensure_ascii=False)
            return self.antwort(alt)
        self.send_error(404)

if __name__ == '__main__':
    os.makedirs(FOLIEN, exist_ok=True)
    kerne = os.environ.get('PREDIGT_THREADS')
    w = subprocess.Popen([WHISPER, '-m', MODEL, '--host', '127.0.0.1', '--port', str(WPORT), '-l', 'de'] + (['-t', kerne] if kerne else []),
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    atexit.register(w.terminate)
    for s in ('SIGTERM', 'SIGHUP'):  # SIGHUP gibt es unter Windows nicht
        if hasattr(signal, s):
            signal.signal(getattr(signal, s), lambda *a: sys.exit(0))
    # Von der Mac-App gestartet: mit ihr beenden, auch wenn sie abstürzt oder hart beendet wird
    if os.environ.get('PREDIGT_ELTERN'):
        def wache(eltern=os.getppid()):
            while os.getppid() == eltern:
                time.sleep(2)
            os.kill(os.getpid(), signal.SIGTERM)
        threading.Thread(target=wache, daemon=True).start()
    print('Baruch läuft: http://localhost:8766/  (Fenster offen lassen, zum Beenden schließen)')
    http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
