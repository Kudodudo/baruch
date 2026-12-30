// "Klingt nach": findet Verse auch dann, wenn sie nur sinngemäß gesagt werden.
// Vergleicht Wortstämme und verwandte Wörter gegen beide Übersetzungen (kein Sprachmodell).
(function (root) {
  const STOPP = new Set(('aber aller also auch dann dass dem den denn der des die dies diese diesem diesen dieser doch dort durch eine einem einen einer eines euch euer eure eurem euren für ganz haben habt hatte heute hier ich ihm ihn ihnen ihr ihre ihrem ihren ihrer immer ist jetzt kann können mich mir mit nach nicht noch nun nur oder ohne schon sehr sein seine seinem seinen seiner seines sich sie sind sondern sprach sprachen über und uns unser unsere unserem unseren viel vom von vor war waren was weil wenn wer werden wie wieder wir wird wurde zum zur zwischen kommen kommt gehen geht machen macht sagt sagte sagen spricht heißt steht gibt will wollen soll sollt ihre aus bei damit dadurch dafür darum siehe mein meine meinem meinen meiner dein deine deinem deinen deiner euch man wird worden wurden hast hat habe einmal ganze ganzen etwas alte eigene eigenen').split(' '));
  // Wörter in einer Zeile gelten als gleichbedeutend
  const VERWANDT = `gott gottes herr herrn
jesus christus sohn
erhält erhalter erhalten trägt tragend tragen hält halten bestand besteht bestehen
schöpfer schöpfung schuf geschaffen erschaffen
universum weltall all alles allem allen
sorgen sorge sorget besorgt kümmert bekümmert
müde erschöpft mühselig beladen belasteten
ruhe ruhen erquicken
kraft stärke stärkt stärken mächtig mächtigen macht kräftig kräftigen kräftigt
schwach schwäche schwachheit schwachen
vergibt vergeben vergebung
sünde sünden schuld übertretungen
rettet gerettet rettung retten selig errettet erlöst erlösung
leistung werke werken verdienst
fürchte furcht fürchten angst
hilfe helfe helfen hilft beistehen
liebt liebe lieben geliebt lieb
hingegeben gegeben gab gibt dahingegeben
mangeln mangelt mangel fehlt fehlen
neu neuer neue neues
mensch kreatur geschöpf schöpfung
schaffen vermag kann
macht machen machet
vertraue vertrauen verlass verlassen traue glauben glaube glaubt
verstand einsicht klugheit
pläne plan gedanken
zukunft ausgang ende
hoffnung hoffen harren warten harrt
frieden friede
welt erde völker nationen
jünger jüngern schüler lehret lehrt
geduld langmut
genügt genug reicht
schärfer scharf
lebendig leben lebt
trennen scheiden
weg pfad
wahrheit wahr
besten guten gut
dienen mitwirken
wort worte rede`;

  function stamm(w) {
    w = w.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');
    if (w.length > 6 && w.startsWith('ge')) w = w.slice(2);
    for (let i = 0; i < 2; i++) w = w.replace(/(?<=.{4})(ungen|ung|heit|keit|lich|isch|end|ern|em|er|en|es|et|st|te|e|n|s|t)$/, '');
    return w.slice(0, 8);
  }
  const gruppe = new Map();
  VERWANDT.split('\n').forEach((z, i) => z.split(' ').forEach(w => gruppe.set(stamm(w), '#' + i)));
  const begriffe = t => new Set((t.toLowerCase().match(/[a-zäöüß]{3,}/g) || []).filter(w => !STOPP.has(w)).map(w => { const s = stamm(w); return gruppe.get(s) || s; }));

  // streng: nur fast wörtlich · viele: lieber ein Vorschlag zu viel
  const STUFEN = { streng: { gleich: 3, punkte: 17, hoechstens: 2 }, normal: { gleich: 3, punkte: 12.5, hoechstens: 3 }, viele: { gleich: 3, punkte: 9.5, hoechstens: 5 } };

  // Oft zitierte Verse werden bevorzugt: hier reichen weniger gemeinsame Wörter
  const BEKANNT = `1. Mose 1,1 1,27 12,2|2. Mose 14,14 20,3|4. Mose 6,24|5. Mose 6,5 31,6|Josua 1,9 24,15|1. Samuel 16,7|Nehemia 8,10|Psalm 1,1 19,2 23,1 23,4 27,1 34,9 37,4 37,5 46,2 51,12 90,12 91,1 91,11 103,2 119,105 121,1 139,14|Sprüche 3,5 3,6 16,9|Prediger 3,1|Jesaja 7,14 9,5 40,8 40,31 41,10 43,1 53,4 53,5 53,6 55,8|Jeremia 29,11 31,3|Klagelieder 3,22 3,23|Micha 6,8|Matthäus 4,4 5,9 5,14 5,16 5,44 6,21 6,33 6,34 7,7 11,28 22,37 22,39 28,19 28,20|Markus 10,45 11,24 16,15|Lukas 1,37 2,11 6,31 19,10|Johannes 1,1 1,12 1,14 3,3 3,16 3,36 6,35 8,12 8,32 10,10 10,11 10,27 11,25 13,34 13,35 14,1 14,6 14,27 15,5 15,13 16,33|Apostelgeschichte 1,8 2,42 4,12|Römer 1,16 3,23 5,1 5,8 6,23 8,1 8,28 8,31 8,38 10,9 12,1 12,2 12,12 15,13|1. Korinther 3,16 10,13 13,4 13,13 15,3 16,14|2. Korinther 5,7 5,17 5,21 9,7 12,9|Galater 2,20 5,1 5,22 6,2 6,9|Epheser 2,8 2,9 2,10 3,20 4,32 6,10|Philipper 1,6 2,5 3,13 4,4 4,6 4,7 4,13 4,19|Kolosser 1,16 1,17 3,2 3,17 3,23|1. Thessalonicher 5,16 5,18|2. Timotheus 1,7 3,16|Hebräer 1,3 4,12 4,16 10,24 11,1 11,6 12,1 12,2 13,5 13,8|Jakobus 1,2 1,5 1,22 4,7 4,8|1. Petrus 2,9 3,15 5,7|1. Johannes 1,9 3,1 4,8 4,19 5,4|Offenbarung 3,20 21,4 21,5`;

  function baue(bibeln, namen) {
    const bekannt = new Set();
    for (const teil of BEKANNT.split('|')) {
      const [, buch, stellen] = teil.match(/^(.*?) (\d+,\d.*)$/);
      if (!namen.includes(buch)) throw new Error('Unbekanntes Buch: ' + buch);
      for (const st of stellen.split(' ')) bekannt.add(namen.indexOf(buch) + ' ' + st.replace(',', ' '));
    }
    const verse = [], index = new Map(), df = new Map();
    for (const b of bibeln) for (const v of b) {
      const w = begriffe(v[3]);
      const nr = verse.push({ v, laenge: w.size }) - 1;
      for (const x of w) (index.get(x) || index.set(x, []).get(x)).push(nr);
    }
    const n = verse.length;
    function suche(text, stufe = 'normal') {
      const s = STUFEN[stufe] || STUFEN.normal, punkte = new Map();
      for (const w of begriffe(text)) {
        const liste = index.get(w);
        if (!liste || liste.length > n * 0.12) continue;
        const gewicht = Math.log(n / liste.length);
        for (const i of liste) { const p = punkte.get(i) || [0, 0]; punkte.set(i, [p[0] + gewicht, p[1] + 1]); }
      }
      const beste = new Map();
      for (const [i, [summe, gleich]] of punkte) {
        const { v, laenge } = verse[i];
        const key = v[0] + ' ' + v[1] + ' ' + v[2], gut = bekannt.has(key);
        if (gleich < Math.max(2, s.gleich - (gut ? 1 : 0))) continue;
        const wert = (gut ? 1.35 : 1) * summe / (1 + 0.025 * Math.max(0, laenge - 10)); // lange Verse treffen sonst zufällig
        if (wert >= s.punkte && !(beste.get(key)?.wert >= wert)) beste.set(key, { v, wert });
      }
      const liste = [...beste.values()].sort((a, b) => b.wert - a.wert);
      // weit abgeschlagene Treffer weglassen
      return liste.filter(t => t.wert >= liste[0].wert * 0.7).slice(0, s.hoechstens).map(t => t.v);
    }
    // Beim Mithören: der letzte Satz zählt normal; zusammen mit dem davor nur die strenge Stufe,
    // sonst sammeln zwei beliebige Sätze genug Wörter für einen Fehlalarm.
    suche.fortlaufend = (vorher, jetzt, stufe) => {
      const alle = [...suche(jetzt, stufe), ...suche(vorher + ' ' + jetzt, 'streng')];
      return [...new Map(alle.map(v => [v.slice(0, 3).join(' '), v])).values()].slice(0, STUFEN[stufe]?.hoechstens || 3);
    };
    return suche;
  }

  root.Klang = { baue };
  if (typeof module !== 'undefined') module.exports = root.Klang;
})(typeof window !== 'undefined' ? window : globalThis);
