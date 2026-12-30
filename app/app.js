const $ = s => document.querySelector(s);
const kanal = new BroadcastChannel('predigt');
const BEISPIEL = [
  { titel: 'Christus erhält alles', ref: 'Kolosser 1' },
  { titel: 'Drei Gedanken', ref: 'Schöpfer · Erhalter · Versöhner' },
  { titel: 'Nichts fällt aus seiner Hand', ref: 'Merksatz' }
];
const BUECHER = [...new Set([...Bibel.books.values()].map(b => b.name))];

let folien = [], live = { schwarz: true }, liveNr = -1, benutzt = new Set(), treffer = new Map();
const verlauf = []; // gezeigte Folien, zuletzt gezeigte zuerst
let verse = [], bibel = [], suche = null, gehoert = [];

// ---------- Zeigen ----------
function zeige(f, nr = -1) {
  live = f;
  if (nr >= 0) { liveNr = nr; benutzt.add(nr); verlauf.splice(0, verlauf.length, nr, ...verlauf.filter(i => i !== nr)); treffer.delete(nr); }
  $('#live').replaceChildren(folie(f));
  zeigePfeile();
  kanal.postMessage({ zeige: f });
  zeichne();
  const k = karten[nr];
  if (k) { k.classList.add('fliegt'); k.blur(); setTimeout(() => k.classList.remove('fliegt'), 850); }
}
kanal.onmessage = e => { if (e.data.hallo) kanal.postMessage({ zeige: live }); };

// ---------- Schwebende Folien ----------
let karten = [];
function baueKarten() {
  karten = folien.map((f, i) => {
    const k = document.createElement('button');
    k.className = 'karte';
    k.style.animationDelay = (-i * 1.3) + 's';
    k.append(folie(f));
    k.onclick = () => zeige(f, i);
    if (f.wort) {
      const x = document.createElement('span');
      x.className = 'weg'; x.textContent = '×'; x.title = 'Wortfolie entfernen';
      x.onclick = e => { e.stopPropagation(); entferne(i); };
      k.append(x);
    }
    return k;
  });
  $('#buehne').replaceChildren(...karten);
  zeichne();
}
function setze(k, x, y, w, o, z) { Object.assign(k.style, { left: x + '%', top: y + '%', width: w + '%', opacity: o, zIndex: z }); }
// Fluss von rechts nach links: rechts wartet die Schlange, oben in der Mitte steht die nächste Folie,
// darunter erscheinen passende Folien als Vorschlag (nach 10 Sekunden ungenutzt zurück an ihren Platz),
// Gezeigtes springt nach links oben und rutscht mit jeder neuen Folie weiter nach unten.
// Unten in der Mitte: was das Publikum sieht. Nichts verschwindet.
const SPALTE = 18, FRIST = 10000;
function zeichne() {
  if (!karten.length) return;
  const buehne = $('#buehne'), B = buehne.clientWidth, H = buehne.clientHeight;
  const hoch = w => w / 100 * B * 9 / 16 / H * 100; // Kartenhöhe in Prozent der Bühne
  let naechste = liveNr + 1;
  while (naechste < folien.length && benutzt.has(naechste)) naechste++;
  const passend = [...treffer].sort((a, b) => b[1].punkte - a[1].punkte).map(t => t[0]).filter(i => i < folien.length).slice(0, 3);
  const vorschlag = passend.filter(i => i !== naechste); // passt die nächste selbst, bleibt sie oben
  const oben = naechste < folien.length ? naechste : -1;
  const rechts = [], links = [];
  karten.forEach((k, i) => {
    k.classList.toggle('treffer', passend.includes(i));
    k.classList.toggle('naechste', i === naechste && !passend.includes(i));
    k.classList.toggle('benutzt', benutzt.has(i));
    k.classList.remove('klein', 'rechts', 'links');
    k.querySelector('.schild')?.remove();
    const schild = passend.includes(i) ? 'PASST' : i === naechste ? 'NÄCHSTE' : '';
    if (schild) k.insertAdjacentHTML('beforeend', `<span class="schild">${schild}</span>`);
    if (i !== oben && !vorschlag.includes(i)) (benutzt.has(i) || i < naechste ? links : rechts).push(i);
  });
  // Unten in der Mitte bleibt Platz für das Publikumsbild
  const frei = 100 - 100 * ($('#publikum').offsetHeight + 38) / H;
  // Oben: die nächste Folie
  const y0 = 100 * 24 / H;
  const breitOben = Math.min(40, (frei - y0) * .44 / hoch(1));
  if (oben >= 0) setze(karten[oben], 50 - breitOben / 2, y0, breitOben, 1, 40);
  // Darunter die Vorschläge, bei zwei oder drei leicht überlappend, der beste vorn
  if (vorschlag.length) {
    const ab = y0 + hoch(breitOben) + 100 * 24 / H, platzHoch = frei - ab - 1;
    const anzahl = vorschlag.length, breit = Math.min([44, 34, 25][anzahl - 1], platzHoch / hoch(1));
    const schritt = breit * .84, links0 = 50 - (breit + schritt * (anzahl - 1)) / 2;
    const reihe = anzahl === 3 ? [vorschlag[1], vorschlag[0], vorschlag[2]] : vorschlag;
    reihe.forEach((i, n) => setze(karten[i], links0 + n * schritt, ab + (platzHoch - hoch(breit)) / 2, breit, 1, 48 - vorschlag.indexOf(i)));
  }
  const h = hoch(SPALTE);
  // Gestapelt wird oben luftig (von der obersten Folie sind zwei Drittel zu sehen), nach unten immer dichter
  const stapel = anzahl => {
    const platz = 95 - h, luecken = anzahl - 1, erste = h * .68;
    if (luecken * erste <= platz) return n => n * Math.min(h + 1.5, platz / Math.max(1, luecken));
    let klein = 0, gross = 1; // Faktor, um den jede Lücke kleiner wird als die darüber
    for (let k = 0; k < 30; k++) {
      const q = (klein + gross) / 2;
      if (erste * (1 - q ** luecken) / (1 - q) > platz) gross = q; else klein = q;
    }
    return n => erste * (1 - klein ** n) / (1 - klein);
  };
  const lege = (i, x, y, seite, z) => {
    karten[i].classList.add('klein', seite);
    setze(karten[i], x, y, SPALTE, 1, z); // deckend, sonst scheinen die Folien darunter durch
  };
  // Rechts: die nächste wartet ganz oben, der Rest rückt von unten nach
  const rs = stapel(rechts.length);
  rechts.forEach((i, n) => lege(i, 100 - SPALTE - 1.2, 3 + rs(n), 'rechts', 5 + Math.min(n, 30)));
  // Links: zuletzt Gezeigtes oben, Übersprungenes ganz unten
  const platz = i => verlauf.includes(i) ? verlauf.indexOf(i) : folien.length + i;
  const ls = stapel(links.length);
  links.sort((a, b) => platz(a) - platz(b)).forEach((i, n) => lege(i, 1.2, 3 + ls(n), 'links', 5 + Math.min(n, 30)));
}
window.onresize = () => zeichne();

// ---------- Vergleich von Wörtern ----------
const STOPP = new Set('aber alle allen alles also auch dann dass dem den denn der des die dies diese dieser doch dort durch eine einem einen einer eines euch euer für ganz haben hatte heute hier ihnen ihre immer jetzt kann können mich mir nach nicht noch nur oder ohne schon sein seine seinem seinen seiner sich sie sind über uns unser viel vom von vor war waren weil wenn wer werden wie wieder wir wird wurde zum zur zwischen euren eurem sondern sprach sprachen kommen gehen machen'.split(' '));
const woerter = t => (t.toLowerCase().match(/[a-zäöüß]{4,}/g) || []).filter(w => !STOPP.has(w)).map(w => w.slice(0, 7));

function folienTreffer(neuText, stellen) {
  const zuletzt = new Set(woerter(gehoert.slice(-3).join(' ')));
  const df = new Map();
  const inhalt = folien.map(f => new Set(woerter([f.text, f.titel, f.ref, f.verse].filter(Boolean).join(' '))));
  inhalt.forEach(s => s.forEach(w => df.set(w, (df.get(w) || 0) + 1)));
  const jetzt = new Set(woerter(neuText));
  const glatt = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  folien.forEach((f, i) => {
    if (i === liveNr) return;
    const gemeinsam = [...inhalt[i]].filter(w => zuletzt.has(w));
    let punkte = gemeinsam.length >= 2 ? gemeinsam.reduce((s, w) => s + 1 / df.get(w), 0) : 0;
    // neu vorgeschlagen (oder verlängert) wird nur, was der letzte Abschnitt selbst hergibt
    let neu = gemeinsam.some(w => jetzt.has(w));
    const eigene = Bibel.folie([f.text, f.ref].filter(Boolean).join(' '));
    if (eigene.some(r => stellen.includes(r))) { punkte += 10; neu = true; }
    const wort = f.wort && [f.wort.um, f.wort.sinn];
    if (wort && wort.some(x => glatt(gehoert.slice(-2).join(' ')).includes(glatt(x)))) punkte += 8;
    if (wort && wort.some(x => glatt(neuText).includes(glatt(x)))) neu = true;
    if (punkte >= 1 && neu) treffer.set(i, { punkte, bis: Date.now() + FRIST });
  });
}
// Ungenutzte Vorschläge gehen nach der Frist zurück; solange die Maus darauf steht, bleiben sie
setInterval(() => {
  let weg = false;
  treffer.forEach((t, i) => {
    if (karten[i]?.matches(':hover')) t.bis = Math.max(t.bis, Date.now() + 3000);
    else if (Date.now() > t.bis) { treffer.delete(i); weg = true; }
  });
  if (weg) zeichne();
}, 500);

// ---------- Bibel ----------
function wortlaut(ref) {
  const m = ref.match(/^(.+) (\d+)(?:,(\d+)(?:–(\d+))?)?$/);
  if (!m || !bibel.length) return '';
  const buch = BUECHER.indexOf(m[1]), von = +(m[3] || 1), bis = +(m[4] || m[3] || 6);
  return bibel.filter(v => v[0] === buch && v[1] === +m[2] && v[2] >= von && v[2] <= bis).map(v => v[3]).join(' ');
}
async function ladeBibel() {
  let wahl = localStorage.getItem('bibel') || 'elb';
  const hole = async w => (await fetch('/bibel.json?' + w)).json();
  // Gesucht wird immer in beiden Übersetzungen, angezeigt die gewählte
  const beide = { elb: await hole('elb'), lut: await hole('lut') };
  // Fehlt eine Datei in bibel/ (die Elberfelder wird nicht mitgeliefert), verschwindet sie aus der Auswahl
  for (const o of [...$('#ausgabe').options]) if (!beide[o.value].length) o.remove();
  if (!beide[wahl].length) wahl = wahl === 'elb' ? 'lut' : 'elb';
  $('#ausgabe').value = wahl;
  bibel = beide[wahl];
  const andere = beide[wahl === 'elb' ? 'lut' : 'elb'];
  suche = bibel.length || andere.length ? Klang.baue([bibel, andere], BUECHER) : null;
  verse.forEach(v => v.verse = wortlaut(v.ref));
  zeichneVerse();
}
// Verse, deren Wortlaut oder Sinn zum Gesagten passt (ohne Stellenangabe), siehe klang.js
function klingtNach() {
  return suche.fortlaufend(gehoert.at(-2) || '', gehoert.at(-1) || '', $('#filter').value)
    .map(v => `${BUECHER[v[0]]} ${v[1]},${v[2]}`);
}
// ---------- Weiterlesen: den Vers davor oder danach zeigen ----------
// Stelle in der Bibel (Nummer im Text) direkt vor oder nach der gezeigten Vers-Folie
function nachbar(richtung) {
  // Stellen auf der gezeigten Folie: die eigene Vers-Folie, sonst was auf deinem Folienbild steht
  const stellen = live.verse ? [live.ref] : live.bild ? Bibel.folie(live.text || '') : [];
  const teile = stellen.map(r => r?.match(/^(.+) (\d+)(?:,(\d+)(?:–(\d+))?)?$/)).filter(m => m && (live.verse || m[3]));
  // Stehen Stellen aus verschiedenen Kapiteln darauf (Übersichtsfolie), ist unklar, wo es weitergeht
  if (!teile.length || teile.some(m => m[1] !== teile[0][1] || m[2] !== teile[0][2])) return null;
  const buch = BUECHER.indexOf(teile[0][1]), kapitel = +teile[0][2];
  const von = Math.min(...teile.map(m => +(m[3] || 1))), bis = Math.max(...teile.map(m => +(m[4] || m[3] || 6)));
  const drin = v => v[0] === buch && v[1] === kapitel && v[2] >= von && v[2] <= bis;
  const i = richtung > 0 ? bibel.findLastIndex(drin) : bibel.findIndex(drin);
  return i < 0 ? null : bibel[i + richtung] || null;
}
function zeigePfeile() {
  // immer sichtbar; blass, solange kein Vers aus der App auf Sendung ist
  $('#vers-zurueck').disabled = !nachbar(-1);
  $('#vers-weiter').disabled = !nachbar(1);
}
function weiterlesen(richtung) {
  const v = nachbar(richtung);
  if (v) zeige({ ref: `${BUECHER[v[0]]} ${v[1]},${v[2]}`, verse: v[3] });
}
function schlageVor(ref, art) {
  verse = [{ ref, art, verse: wortlaut(ref) }, ...verse.filter(v => v.ref !== ref)].slice(0, 8);
  zeichneVerse();
}
function zeichneVerse() {
  $('#verse').replaceChildren(...verse.map(v => {
    const b = document.createElement('button');
    b.className = 'vers';
    const kopf = document.createElement('b'), text = document.createElement('span'), art = document.createElement('em');
    kopf.textContent = v.ref;
    text.textContent = v.verse ? (v.verse.length > 160 ? v.verse.slice(0, 160) + ' … ' : v.verse + ' ') : '';
    art.textContent = v.art;
    b.append(kopf, text, art);
    b.onclick = () => zeige({ ref: v.ref, verse: v.verse, ausgabe: $('#ausgabe').selectedOptions[0].text });
    return b;
  }));
}

// ---------- Zuhören ----------
// Whisper erfindet bei Stille gern ganze Sätze oder plappert seinen Hinweistext nach
const ERFUNDEN = /^(kapitel und vers|predigt über die bibel.*|bis zum nächsten mal|(vielen dank|danke) (für.s|fürs) (zuschauen|zuhören)|vielen dank|tschüss)[.!? …]*$|^www\.|untertitel|amara\.org/i;
const ohneErfundenes = t => (t.match(/[^.!?]+[.!?…]*/g) || []).map(s => s.trim()).filter(s => !ERFUNDEN.test(s)).join(' ');
function verarbeite(text) {
  text = ohneErfundenes(text.replace(/\[.*?\]|\(.*?\)|\*[^*]*\*/g, '').replace(/\s+/g, ' ').trim());
  if (!text) return;
  gehoert.push(text);
  $('#gehoert').textContent = gehoert.slice(-4).join(' ');
  const stellen = Bibel.find(gehoert.slice(-2).join(' ')).filter(r => Bibel.find(text).includes(r) || !Bibel.find(gehoert.at(-2) || '').includes(r));
  stellen.forEach(r => schlageVor(r, 'genannt'));
  if (!stellen.length && suche) klingtNach().reverse().forEach(r => schlageVor(r, 'klingt nach'));
  folienTreffer(text, stellen);
  zeichne();
}

let ton = null, schlange = Promise.resolve();
function wav(stuecke) {
  const n = stuecke.reduce((s, a) => s + a.length, 0), buf = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o, s) => [...s].forEach((c, i) => buf.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); buf.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); buf.setUint32(16, 16, true);
  buf.setUint16(20, 1, true); buf.setUint16(22, 1, true); buf.setUint32(24, 16000, true); buf.setUint32(28, 32000, true);
  buf.setUint16(32, 2, true); buf.setUint16(34, 16, true); str(36, 'data'); buf.setUint32(40, n * 2, true);
  let o = 44;
  for (const a of stuecke) for (const v of a) { buf.setInt16(o, Math.max(-1, Math.min(1, v)) * 32767, true); o += 2; }
  return new Blob([buf.buffer], { type: 'audio/wav' });
}
function sende(stuecke) {
  const blob = wav(stuecke), los = performance.now();
  schlange = schlange.then(async () => {
    try {
      const r = await (await fetch('/hoeren', { method: 'POST', body: blob })).json();
      if (r.fehler) throw new Error(r.fehler);
      window.letzteDauer = performance.now() - los;
      verarbeite(r.text || '');
    } catch (e) { $('#gehoert').textContent = 'Whisper antwortet nicht. Läuft die App noch? (' + e.message + ')'; }
  });
}

async function mikrofone() {
  const alle = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.label);
  if (!alle.length) return;
  const pick = $('#mik'), gemerkt = pick.value || localStorage.getItem('mik');
  pick.replaceChildren(...alle.map(d => new Option(d.label, d.deviceId)));
  // iPhone und virtuelle Geräte nur, wenn ausdrücklich gewählt
  const gut = alle.find(d => d.deviceId === gemerkt) || alle.find(d => /macbook|built-in/i.test(d.label)) || alle.find(d => !/iphone|blackhole|teams|zoom/i.test(d.label)) || alle[0];
  pick.value = gut.deviceId;
}

async function start() {
  await mikrofone();
  const id = $('#mik').value;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: id ? { deviceId: { exact: id } } : true }); }
  catch (e) { $('#geraet').textContent = 'Mikrofon nicht freigegeben (' + e.name + ').'; return; }
  await mikrofone();
  // Beim allerersten Mal waren die Namen noch unbekannt: jetzt aufs richtige Gerät wechseln
  if ($('#mik').value && stream.getAudioTracks()[0].getSettings?.().deviceId !== $('#mik').value && !id) {
    stream.getTracks().forEach(t => t.stop());
    return start();
  }
  const ctx = new AudioContext({ sampleRate: 16000 }), proc = ctx.createScriptProcessor(2048, 1, 1);
  ctx.createMediaStreamSource(stream).connect(proc);
  proc.connect(ctx.destination);
  const name = stream.getAudioTracks()[0].label, seit = Date.now();
  let stueck = [], vorlauf = [], spricht = false, still = 0, laute = 0, grund = 0.004, jemals = false;
  proc.onaudioprocess = e => {
    const a = new Float32Array(e.inputBuffer.getChannelData(0));
    const laut = Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length), dauer = a.length / 16000;
    $('#pegel').value = Math.min(1, laut * 8);
    if (laut > 0.002) jemals = true;
    $('#geraet').textContent = !jemals && Date.now() - seit > 4000 ? 'Kein Ton von „' + name + '“. Anderes Mikrofon wählen.' : '';
    const stimme = laut > Math.max(0.008, grund * 3);
    if (!stimme) grund = grund * 0.95 + laut * 0.05;
    if (!spricht) {
      vorlauf.push(a); if (vorlauf.length > 3) vorlauf.shift();
      if (stimme) { spricht = true; stueck = [...vorlauf]; still = 0; laute = dauer; }
      return;
    }
    stueck.push(a);
    still = stimme ? 0 : still + dauer;
    if (stimme) laute += dauer;
    const lang = stueck.length * dauer;
    // Schnitt an der Sprechpause, spätestens nach 9 Sekunden
    if ((still > 0.6 && lang > 1.2) || lang > 9) { if (laute > 0.35) sende(stueck); spricht = false; vorlauf = []; stueck = []; }
  };
  ton = { stop() { proc.onaudioprocess = null; if (spricht) sende(stueck); stream.getTracks().forEach(t => t.stop()); ctx.close(); $('#pegel').value = 0; $('#geraet').textContent = ''; } };
  $('#hoeren').textContent = 'Stopp'; $('#hoeren').classList.add('an'); $('#griff').classList.add('an');
}
function stopp() { ton.stop(); ton = null; $('#hoeren').textContent = 'Mithören'; $('#hoeren').classList.remove('an'); $('#griff').classList.remove('an'); }

// ---------- Bedienung ----------
// Die obere Leiste ist eingezogen und kommt, wenn die Maus oben anstößt
const leiste = $('header');
const menue = auf => {
  leiste.classList.toggle('offen', auf);
  if (!auf && leiste.contains(document.activeElement)) document.activeElement.blur();
};
document.addEventListener('mousemove', e => {
  if (e.clientY < 16) menue(true);
  else if (e.clientY > leiste.offsetHeight + 30) menue(false);
});
$('#griff').onclick = () => menue(true);
leiste.addEventListener('change', e => e.target.blur()); // sonst blieben die Pfeiltasten in der Auswahl hängen
$('#filter').value = localStorage.getItem('filter') || 'normal';
$('#filter').onchange = () => localStorage.setItem('filter', $('#filter').value);
$('#ausgabe').onchange = () => { localStorage.setItem('bibel', $('#ausgabe').value); ladeBibel(); };
$('#wortknopf').onclick = () => { $('#wortform').reset(); $('#wortdialog').showModal(); };
$('#wortdialog').onclose = async () => {
  if ($('#wortdialog').returnValue !== 'ok') return;
  const w = Object.fromEntries(new FormData($('#wortform')));
  $('#wortdialog').returnValue = '';
  folien = await (await fetch('/wort', { method: 'POST', body: JSON.stringify(w) })).json();
  baueKarten();
};
async function entferne(i) {
  folien = await (await fetch('/weg', { method: 'POST', body: JSON.stringify({ nr: i }) })).json();
  benutzt.clear(); verlauf.length = 0; treffer.clear(); liveNr = -1; baueKarten();
}
$('#hoeren').onclick = () => ton ? stopp() : start();
$('#mik').onchange = async () => { localStorage.setItem('mik', $('#mik').value); if (ton) { stopp(); await start(); } };
$('#fenster').onclick = () => window.open('publikum.html', 'publikum', 'width=960,height=540');
$('#vers-zurueck').onclick = () => weiterlesen(-1);
$('#vers-weiter').onclick = () => weiterlesen(1);
$('#schwarz').onclick = () => zeige({ schwarz: true });
$('#neu').onclick = () => { benutzt.clear(); verlauf.length = 0; treffer.clear(); verse = []; gehoert = []; liveNr = -1; zeichneVerse(); zeige({ schwarz: true }); };
$('#datei').onchange = async e => {
  const dateien = [...e.target.files].sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
  let dazu = '';
  for (const d of dateien) {
    $('#gehoert').textContent = 'Lade ' + d.name + ' … (PowerPoint braucht einen Moment)';
    const r = await (await fetch('/folien?name=' + encodeURIComponent(d.name) + dazu, { method: 'POST', body: d })).json();
    if (r.fehler) { $('#gehoert').textContent = 'Konnte ' + d.name + ' nicht laden: ' + r.fehler; return; }
    folien = r; dazu = '&dazu=1';
  }
  $('#gehoert').textContent = folien.length + ' Folien geladen.';
  benutzt.clear(); verlauf.length = 0; treffer.clear(); liveNr = -1; baueKarten();
  e.target.value = '';
};
document.onkeydown = e => {
  if (e.target.matches('input,select')) return;
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); if (liveNr + 1 < folien.length) zeige(folien[liveNr + 1], liveNr + 1); }
  if (e.key === 'ArrowLeft' && liveNr > 0) zeige(folien[liveNr - 1], liveNr - 1);
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); weiterlesen(e.key === 'ArrowDown' ? 1 : -1); }
  if (e.key === 'b') zeige({ schwarz: true });
};

(async () => {
  const eigene = await (await fetch('/folien.json')).json();
  folien = eigene.length ? eigene : BEISPIEL;
  baueKarten();
  zeige({ schwarz: true });
  await mikrofone();
  await ladeBibel();
  if (!bibel.length) $('#gehoert').textContent = 'Noch ohne Bibeltext: Vorschläge zeigen nur die Stelle.';
})();
