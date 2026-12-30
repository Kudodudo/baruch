// Baut eine Folie aus {bild} | {ref, verse} | {titel, ref} | {schwarz}
function folie(f) {
  const d = document.createElement('div');
  d.className = 'folie';
  const el = (p, tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; p.append(e); return e; };
  if (!f || f.schwarz) { d.style.background = '#000'; return d; }
  if (f.bild) { el(d, 'img', '').src = f.bild; return d; }
  if (f.wort) { wortfolie(d, f.wort, el); return d; }
  const i = el(d, 'div', '', 'in');
  if (f.titel) el(i, 'h3', f.titel);
  const p = f.verse ? el(i, 'p', f.verse) : null;
  // Stelle wie in der Vorlage mit Doppelpunkt: "Galater 4:4"
  if (f.ref) el(i, 'small', f.ref.replace(/(\d),(\d)/, '$1:$2'));
  if (p) {
    // Standardgröße 5.75. Wird es zu voll, wird nur die Schrift kleiner: Zeilenabstand (1.26 der Schriftgröße)
    // und Ränder bleiben, oben und unten mindestens je ein Sechstel der Folie.
    const passend = () => {
      if (!d.clientHeight) return;
      let gr = 5.75;
      const hoch = () => [...i.children].reduce((s, c) => s + c.offsetHeight + parseFloat(getComputedStyle(c).marginTop), 0);
      p.style.fontSize = gr + 'cqw';
      while (gr > 1.8 && hoch() > d.clientHeight * 0.68) { gr -= 0.15; p.style.fontSize = gr + 'cqw'; }
    };
    new ResizeObserver(passend).observe(d);
    document.fonts.ready.then(passend);
  }
  return d;
}

// {um: 'Plērōma', orig: 'πλήρωμα', sinn: 'Fülle', text: 'Erklärung, „Begriffe“ werden fett'}
function wortfolie(d, w, el) {
  const b = el(d, 'div', '', 'wort');
  const hebr = /[\u0590-\u05FF]/.test(w.orig);
  const oben = el(b, 'p', (hebr ? 'Hebräisch' : 'Griechisch') + ' für ', 'oben');
  el(oben, 'em', '„' + w.sinn + '“');
  const paar = el(b, 'div', '', 'paar');
  el(paar, 'span', w.um);
  el(paar, 'span', '', 'strich');
  const o = el(paar, 'span', w.orig, 'original');
  if (hebr) o.dir = 'rtl';
  const e = el(b, 'p', '', 'erkl');
  w.text.split(/([„"“][^„"“”]+[“”"])/).forEach((teil, i) => el(e, i % 2 ? 'b' : 'span', teil));
  // Lange Wörter und Erklärungen verkleinern, damit nichts über den Rand läuft
  const passend = () => {
    if (!d.clientWidth) return;
    let gr = 9;
    const breit = () => [...paar.children].reduce((s, c) => s + c.offsetWidth, 0);
    paar.style.fontSize = gr + 'cqw';
    while (gr > 4 && breit() > d.clientWidth * 0.8) { gr -= 0.2; paar.style.fontSize = gr + 'cqw'; }
    let k = 2.8;
    e.style.fontSize = k + 'cqw';
    while (k > 1.6 && e.offsetTop + e.offsetHeight > d.clientHeight * 0.92) { k -= 0.1; e.style.fontSize = k + 'cqw'; e.style.lineHeight = k * 1.36 + 'cqw'; }
  };
  new ResizeObserver(passend).observe(d);
  document.fonts.ready.then(passend);
}
