// node klang-test.js <elb.json> <lut.json> – misst die "klingt nach"-Suche
const fs = require('fs');
const Klang = require('../app/klang.js'), Bibel = require('../app/erkennung.js');
const [elb, lut] = process.argv.slice(2).map(p => JSON.parse(fs.readFileSync(p)));
const namen = [...new Set([...Bibel.books.values()].map(b => b.name))];
const s = require('./klang-saetze.json');
const suche = Klang.baue([elb, lut], namen);
for (const stufe of ['streng', 'normal', 'viele']) {
  const ref = v => `${namen[v[0]]} ${v[1]},${v[2]}`;
  const fehlt = [];
  let erster = 0, dabei = 0;
  for (const [satz, soll] of s.sinngemaess) {
    const r = suche(satz, stufe).map(ref);
    if (r[0] === soll) erster++;
    if (r.includes(soll)) dabei++; else fehlt.push(soll);
  }
  const selten = s.weniger_bekannt.filter(([satz, soll]) => suche(satz, stufe).map(ref).includes(soll)).length;
  const falsch = s.kein_vers.filter(t => suche(t, stufe).length).length;
  console.log(`${stufe}: gefunden ${dabei}/${s.sinngemaess.length} (ganz oben ${erster}), weniger bekannte ${selten}/${s.weniger_bekannt.length}, Fehlalarm bei ${falsch}/${s.kein_vers.length} Sätzen ohne Vers`);
  if (stufe === 'viele') console.log('fehlt:', fehlt.join(' | '));
}
