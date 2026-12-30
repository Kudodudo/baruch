// Findet gesprochene oder geschriebene Bibelstellen in deutschem Text.
(function (root) {
  // Name | Anzahl Kapitel | weitere Schreibweisen
  const B = `1. Mose|50|genesis;2. Mose|40|exodus;3. Mose|27|levitikus;4. Mose|36|numeri;5. Mose|34|deuteronomium;Josua|24;Richter|21;Ruth|4|rut;1. Samuel|31;2. Samuel|24;1. Könige|22;2. Könige|25;1. Chronik|29;2. Chronik|36;Esra|10;Nehemia|13;Esther|10|ester;Hiob|42|ijob;Psalm|150|psalmen;Sprüche|31|sprichwörter;Prediger|12|kohelet;Hohelied|8;Jesaja|66;Jeremia|52;Klagelieder|5;Hesekiel|48|ezechiel;Daniel|12;Hosea|14;Joel|4;Amos|9;Obadja|1;Jona|4;Micha|7;Nahum|3;Habakuk|3;Zefanja|3|zephanja;Haggai|2;Sacharja|14;Maleachi|3;Matthäus|28|matthias;Markus|16;Lukas|24;Johannes|21;Apostelgeschichte|28;Römer|16|römerbrief;1. Korinther|16|korintherbrief;2. Korinther|13|korintherbrief;Galater|6|galaterbrief;Epheser|6|epheserbrief;Philipper|4|philipperbrief;Kolosser|4|kolosserbrief;1. Thessalonicher|5|thessalonicherbrief;2. Thessalonicher|3|thessalonicherbrief;1. Timotheus|6|timotheusbrief;2. Timotheus|4|timotheusbrief;Titus|3|titusbrief;Philemon|1;Hebräer|13|hebräerbrief;Jakobus|5|jakobusbrief;1. Petrus|5|petrusbrief;2. Petrus|3|petrusbrief;1. Johannes|5|johannesbrief;2. Johannes|1|johannesbrief;3. Johannes|1|johannesbrief;Judas|1;Offenbarung|22`;

  const plain = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  const books = new Map(); // "1 mose" -> {name, chapters}
  for (const row of B.split(';')) {
    const [name, ch, ...alt] = row.split('|');
    const m = name.match(/^(\d)\. (.+)$/), nr = m ? m[1] + ' ' : '';
    for (const n of [m ? m[2] : name, ...alt]) books.set(nr + plain(n), { name, chapters: +ch });
  }

  const ONES = ['null', 'eins', 'zwei', 'drei', 'vier', 'fuenf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwoelf', 'dreizehn', 'vierzehn', 'fuenfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
  const TENS = ['zwanzig', 'dreissig', 'vierzig', 'fuenfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];
  const NUM = new Map(ONES.map((w, i) => [w, i]));
  TENS.forEach((t, i) => {
    NUM.set(t, (i + 2) * 10);
    for (let o = 1; o < 10; o++) NUM.set((o === 1 ? 'ein' : ONES[o]) + 'und' + t, (i + 2) * 10 + o);
  });
  for (const [w, v] of [...NUM]) if (v > 0 && v < 100) NUM.set('hundert' + w, 100 + v), NUM.set('einhundert' + w, 100 + v);
  NUM.set('hundert', 100); NUM.set('einhundert', 100);
  const ORD = [[/^erste[nrs]?$/, 1], [/^zweite[nrs]?$/, 2], [/^dritte[nrs]?$/, 3], [/^vierte[nrs]?$/, 4], [/^fuenfte[nrs]?$/, 5]];

  function tokens(text) {
    return plain(text)
      .replace(/(\d)\s*[,:]\s*(\d)/g, '$1 vers $2')
      .replace(/(\d)\s*[-–]\s*(\d)/g, '$1 bis $2')
      .split(/[^a-z0-9]+/).filter(Boolean)
      .map(w => NUM.has(w) ? String(NUM.get(w)) : w);
  }

  function distance(a, b) {
    let prev = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }

  // Buchname, auch leicht verhört ("Kolosse" -> Kolosser). Kurze Wörter nur exakt.
  function findBook(word, nr) {
    const key = (nr ? nr + ' ' : '') + word;
    if (books.has(key)) return books.get(key);
    if (word.length < 6) return null;
    for (const [k, v] of books) {
      const [kn, kw] = /^\d /.test(k) ? [k[0], k.slice(2)] : ['', k];
      if (kn === (nr || '') && kw.length >= 6 && distance(word, kw) <= 1) return v;
    }
    return null;
  }

  const SKIP = new Set(['kapitel', 'im', 'in', 'dem', 'der', 'die', 'den', 'und', 'dort', 'da', 'brief', 'evangelium', 'buch', 'an']);
  const VERSE = new Set(['vers', 'verse', 'versen']);

  function find(text) {
    const t = tokens(text), out = [];
    for (let i = 0; i < t.length; i++) {
      let nr = '', j = i;
      const ord = ORD.find(([re]) => re.test(t[j]));
      if (ord) nr = String(ord[1]), j++;
      else if (/^[1-5]$/.test(t[j])) nr = t[j], j++;
      let word = t[j];
      if (!word) continue;
      let book = findBook(word, nr);
      if (!book && nr) continue; // Zahl gehört nicht zum Buch: beim nächsten Wort neu
      if (!book) continue;
      j++;
      let chapter = null, verse = null, to = null;
      const skip = () => { while (SKIP.has(t[j])) j++; };
      skip();
      if (/^\d+$/.test(t[j] || '')) chapter = +t[j++];
      else if (ORD.some(([re]) => re.test(t[j] || '')) && t[j + 1] === 'kapitel') chapter = ORD.find(([re]) => re.test(t[j]))[1], j += 2;
      if (chapter === null) continue;
      // Spracherkennung schreibt "Johannes drei sechzehn" gern als 316
      if (chapter > book.chapters) {
        const s = String(chapter);
        const cut = [2, 1].find(n => n < s.length && +s.slice(0, n) <= book.chapters && +s.slice(n) > 0);
        if (!cut) continue;
        chapter = +s.slice(0, cut); verse = +s.slice(cut);
      }
      if (verse === null) {
        const before = j;
        skip();
        while (VERSE.has(t[j]) || t[j] === 'bis' || t[j] === 'als') j++; // Chrome hört "Vers" oft als "bis"/"als"
        if (/^\d+$/.test(t[j] || '') && +t[j] <= 176) verse = +t[j++];
        else j = before;
      }
      if (verse !== null && (t[j] === 'bis' || t[j] === 'und') && /^\d+$/.test(t[j + 1] || '') && +t[j + 1] > verse) to = +t[j + 1], j += 2;
      const ref = `${book.name} ${chapter}` + (verse ? `,${verse}` : '') + (to ? `–${to}` : '');
      out.push(ref);
      i = j - 1;
    }
    return out;
  }

  // Abkürzungen, wie sie auf Folien stehen ("Gal 4:4", "Rom 5:12", "Isa 46:9"). Nur vor "Zahl:Zahl".
  const KURZ = { gen: '1. Mose', ex: '2. Mose', lev: '3. Mose', num: '4. Mose', dtn: '5. Mose', deut: '5. Mose', jos: 'Josua', ri: 'Richter', ps: 'Psalm', spr: 'Sprüche', jes: 'Jesaja', isa: 'Jesaja', jer: 'Jeremia', klgl: 'Klagelieder', hes: 'Hesekiel', ez: 'Hesekiel', dan: 'Daniel', hos: 'Hosea', mi: 'Micha', sach: 'Sacharja', mal: 'Maleachi', mt: 'Matthäus', mk: 'Markus', lk: 'Lukas', joh: 'Johannes', apg: 'Apostelgeschichte', röm: 'Römer', rom: 'Römer', gal: 'Galater', eph: 'Epheser', phil: 'Philipper', kol: 'Kolosser', tit: 'Titus', phlm: 'Philemon', hebr: 'Hebräer', jak: 'Jakobus', offb: 'Offenbarung', apk: 'Offenbarung', kor: 'Korinther', thess: 'Thessalonicher', tim: 'Timotheus', petr: 'Petrus', sam: 'Samuel', kön: 'Könige', chr: 'Chronik' };
  const KURZ_RE = new RegExp(`(?<![A-Za-zÄÖÜäöüß])(${Object.keys(KURZ).join('|')})\\.?(?=\\s*\\d+\\s*[,:]\\s*\\d)`, 'gi');
  const folie = text => find(text.replace(KURZ_RE, (_, k) => KURZ[k.toLowerCase()] + ' '));

  root.Bibel = { find, folie, books };
  if (typeof module !== 'undefined') module.exports = root.Bibel;
})(typeof window !== 'undefined' ? window : globalThis);
