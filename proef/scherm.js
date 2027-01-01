// PROEF, enkel actief met ?proef in het adres: Verbruik op een 34-inch scherm.
// Elk scherm is verdeeld in onderwerpen met een titel, van links (belangrijkst) naar rechts (details).
// Alles wat bij een onderwerp hoort, staat in dat vak. Het geheel past in het venster, zonder scrollen.
const BREED = matchMedia('(min-width: 1900px) and (min-aspect-ratio: 19/10)');
const KOP = '.kop, .chips, .kop-getal';
const OMHULSEL = '.indeling, .indeling .rij, .indeling .stapel';

// Eén vast raster voor elk scherm: drie kolommen (A, B, C) en twee even hoge rijen (1, 2).
// Een grafiek vult haar vak; een kaart met '=' houdt haar eigen hoogte. [x, y] = naast elkaar.
const MEET = (c, c1, c2) => [['Dit jaar en vroeger', 'Doorheen de dag', c], { A1: ['maand'], A2: [['jaren', 'jaar']], B1: ['uur'], B2: ['dagprofiel'], C1: c1, C2: c2 }];
const INDELING = {
  '#/verbruik': [['Laatste dagen', 'Dit jaar', 'Kosten'], { A1: ['.tegels'], A2: ['week'], B: ['ringen', '=contractstatus'], C1: ['kosten12'], C2: ['prognose'] }],
  '#/verbruik/stroom': MEET('Pieken en vaste verbruikers', ['piek'], ['drukste', 'sluip', 'dagnacht']),
  '#/verbruik/gas': MEET('Buiten', ['temp'], []),
  '#/verbruik/water': MEET('Kosten', ['wkost'], ['=lek', '=persoon']),
  '#/verbruik/kosten': [['Gekozen periode', 'Over de jaren', 'Afrekening'], { A1: ['kmaand'], A2: ['=split'], B1: ['kjaar'], B2: ['=vastvar'], C1: ['=prognose', '=.los'] }],
};
const MELDING = ['lekalarm', 'herinnering', 'contractstatus']; // vragen ze aandacht, dan bovenaan

const indelingVoor = (hash) => INDELING[hash];
const kaartenVan = (el) => [...el.children].flatMap((k) => (k.matches(OMHULSEL) ? kaartenVan(k) : [k]));
const titel = (k) => k.querySelector('h2')?.textContent.trim() ?? '';
const is = (k, s) => (s[0] === '.' ? k.matches(s) || (k.children.length && !k.matches('.kaart') && !!k.querySelector(`:scope > ${s}`)) : k.dataset.id === s || (!k.dataset.id && titel(k).startsWith(s)));

function bouw([titels, vakken], kaarten) {
  const over = new Set(kaarten), uit = [];
  const neem = (s) => {
    const eigen = s[0] === '=', k = [...over].find((x) => is(x, eigen ? s.slice(1) : s));
    if (!k) return null;
    over.delete(k); k.classList.toggle('vult', !eigen);
    return k;
  };
  const maak = (klas) => Object.assign(document.createElement('div'), { className: klas });
  titels.forEach((naam, i) => {
    const h = document.createElement('p'); h.className = 'onderwerp'; h.textContent = naam; h.style.gridColumn = i + 1; uit.push(h);
  });
  // Water heeft nog geen vorige jaren: dan komen lek en personen op die plaats.
  if (vakken.A2 && !kaarten.some((k) => ['jaren', 'jaar'].includes(k.dataset.id)) && vakken.C2?.includes('=lek')) vakken = { ...vakken, A2: [['=lek', '=persoon']], C2: [] };
  for (const [plek, lijst] of Object.entries(vakken)) {
    const vak = maak('vak');
    vak.style.gridColumn = 'ABC'.indexOf(plek[0]) + 1;
    vak.style.gridRow = plek[1] ? Number(plek[1]) + 1 : '2 / span 2';
    for (const v of lijst) {
      const ks = [v].flat().map(neem).filter(Boolean);
      if (!ks.length) continue;
      if (!Array.isArray(v)) { vak.append(ks[0]); continue; }
      const rij = maak(`naast${ks.some((k) => k.classList.contains('vult')) ? ' vult' : ''}`);
      rij.append(...ks); vak.append(rij);
    }
    if (vak.children.length) uit.push(vak);
  }
  for (const k of over) uit.at(-1).append(k); // niets verliezen
  return uit;
}

// SVG-grafieken van Verbruik vullen hun vak; tekst en punten houden hun vorm.
function rekSvg(svg, z) {
  const { width, height } = svg.getBoundingClientRect(), [, , W, H] = svg.getAttribute('viewBox').split(' ').map(Number);
  if (!width || !height) return;
  const sx = z / (width / W), sy = z / (height / H);
  svg.setAttribute('preserveAspectRatio', 'none');
  for (const t of svg.querySelectorAll('text, circle')) {
    const x = t.getAttribute('x') ?? t.getAttribute('cx'), y = t.getAttribute('y') ?? t.getAttribute('cy');
    const m = t.tagName === 'circle' ? 0.7 : 1;
    t.setAttribute('transform', `translate(${x} ${y}) scale(${sx * m} ${sy * m}) translate(${-x} ${-y})`);
  }
  // Staven: overal dezelfde maximale dikte, gecentreerd in hun kolom.
  const getal = (r, n) => Number(r.getAttribute(n));
  const kols = [...svg.querySelectorAll('rect.kolom')], staven = [...svg.querySelectorAll('rect:not(.kolom)')];
  for (const k of kols) {
    const van = getal(k, 'x'), tot = van + getal(k, 'width'), mid = (van + tot) / 2;
    const hier = staven.filter((r) => { const c = getal(r, 'x') + getal(r, 'width') / 2; return c >= van && c <= tot; });
    if (!hier.length) continue;
    const dik = Math.max(...hier.map((r) => getal(r, 'width'))) / sx; // in schermpunten
    const f = Math.min(1, (hier.some((r) => r.hasAttribute('rx')) ? 12 : 30) / dik);
    for (const r of hier) {
      r.setAttribute('transform', `translate(${mid} 0) scale(${f} 1) translate(${-mid} 0)`);
      if (r.hasAttribute('rx')) { r.setAttribute('rx', 3 * sx / f); r.setAttribute('ry', 3 * sy); }
    }
  }
}

function pasTe(vol, z, hoog) {
  vol.style.zoom = z; vol.style.height = `${hoog / z}px`;
  for (const k of vol.querySelectorAll('.vak')) if (k.scrollHeight > k.clientHeight + 1) return false;
  for (const k of vol.querySelectorAll('.kaart, .tegel, .scroll, .heat')) if (k.scrollWidth > k.clientWidth + 1) return false;
  return true;
}
function vul(vol) {
  if (!vol.isConnected || !vol.clientWidth) return;
  const hoog = innerHeight - (vol.parentElement.getBoundingClientRect().top + scrollY) - vol.previousElementSibling.getBoundingClientRect().height - 18 - 24;
  // Lettergrootte hangt enkel af van het venster, dus elke pagina is gelijk; nooit groter dan in de gewone app.
  let z = Math.max(0.72, Math.min(1, Math.floor(innerHeight / 11.8) / 100));
  const thuis = vol.classList.contains('thuis');
  const h = () => (thuis ? Math.min(hoog, 640 * z) : hoog); // Thuis heeft weinig gegevens: niet uitrekken
  while (z > 0.72 && !pasTe(vol, z, h())) z = Math.round((z - 0.02) * 100) / 100;
  if (!pasTe(vol, z, h())) { vol.style.height = ''; vol.style.minHeight = `${h() / z}px`; } // dan liever scrollen
  vol.dataset.zoom = z;
  for (const s of vol.querySelectorAll('svg.grafiek')) rekSvg(s, z);
}

function schik(el) {
  if (!BREED.matches || el.hidden || !indelingVoor(location.hash) || el.querySelector(':scope > .vol') || !el.querySelector('.kaart, .tegels')) return;
  const alles = kaartenVan(el).filter((k) => getComputedStyle(k).display !== 'none' && !k.matches('.tussen'));
  const kop = alles.filter((k) => k.matches(KOP)), kaarten = alles.filter((k) => !k.matches(KOP));
  if (!kaarten.length || el.querySelector('.leeg')) return;
  const boven = document.createElement('div'), vol = document.createElement('div');
  boven.className = 'bovenrij'; boven.append(...kop);
  for (const k of [...kaarten]) if (MELDING.includes(k.dataset.id) && k.matches('.let-op')) { boven.append(k); kaarten.splice(kaarten.indexOf(k), 1); }
  const plan = indelingVoor(location.hash);
  vol.className = 'vol';
  vol.append(...bouw(plan, kaarten));
  vol.classList.toggle('thuis', location.hash === '#/verbruik');
  el.replaceChildren(boven, vol);
  vul(vol);
  // Een opengeklapte lijst mag het scherm langer maken.
  vol.addEventListener('toggle', () => { vol.style.minHeight = vol.style.height || vol.style.minHeight; vol.style.height = ''; }, true);
}

// Elk onderdeel tekent zijn scherm zelf; zodra dat gebeurt, worden de kaarten hier geschikt (vóór ze zichtbaar zijn).
export function schikIn(onderdelen) {
  document.documentElement.classList.add('proef');
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./scherm.css', import.meta.url).href, onload: () => dispatchEvent(new Event('resize')) }));
  for (const el of onderdelen) {
    new MutationObserver(() => schik(el)).observe(el, { childList: true, attributes: true, attributeFilter: ['hidden'] });
    schik(el);
  }
  const opnieuw = () => document.querySelectorAll('.module:not([hidden]) > .vol').forEach(vul);
  addEventListener('resize', opnieuw);
  document.fonts?.ready.then(opnieuw);
  BREED.addEventListener('change', () => dispatchEvent(new HashChangeEvent('hashchange'))); // opnieuw tekenen
}
