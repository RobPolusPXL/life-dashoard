// Ultrabrede schermen (34 inch): elk scherm heeft een eigen indeling die het venster precies vult, zonder scrollen.
// De kolommen lopen tot onderaan, grafieken en tabellen krijgen de ruimte die over is, en alles wordt zo groot
// getekend als past. Kleinere schermen gebruiken gewoon de normale indeling.
const BREED = matchMedia('(min-width: 2200px) and (min-aspect-ratio: 19/10)');
const KOP = '.kop, .jaren, .chips, .kop-getal'; // bovenaan, naast elkaar
const OMHULSEL = '.raster, .indeling, .indeling .rij, .indeling .stapel, .held, .held-zij, .stapel';

// Kolommen: [breedte, kaart, kaart, [kaart, kaart naast elkaar], …]. '+' = krijgt de vrije ruimte.
// Een kaart wordt herkend aan data-id, een klasse of het begin van haar titel.
const INDELING = {
  '#/': [[1.5, '.tegels', '+Spaarsaldo'], [1.15, '.aandacht', '+Uitbetaald loon'], [1, 'Energie tegenover', '+Energiekosten'], [0.9, '+.ringen-vak', '.week-vak']],
  '#/verbruik': [[1.3, '.tegels', '+stroommaand', '+gasmaand'], [1, 'lekalarm', 'contractstatus', 'herinnering', 'kosten12', '+kostenmaand'], [0.9, '+ringen', 'week', 'prognose']],
  '#/verbruik/stroom': [[1.25, '+maand', '+piek'], [1.1, '+uur', '+dagprofiel'], [0.9, '+jaar', 'drukste'], [0.9, '+jaren', 'sluip', 'dagnacht']],
  '#/verbruik/gas': [[1.25, '+maand', '+temp'], [1.1, '+uur', '+dagprofiel'], [0.9, '+jaren', '+jaar']],
  '#/verbruik/water': [[1.2, '+maand', '+uur'], [1, '+dagprofiel', '+jaar', 'jaren'], [1, 'lek', 'persoon', '+wkost']],
  '#/verbruik/kosten': [[1.3, '+kmaand'], [1, '+kjaar', 'split'], [1, 'prognose', 'vastvar', '.los']],
  '#/loon': [[1.5, '.tegels', '+Uitbetaald'], [1, '4/5 tegenover', 'Waar gaat', 'Vergoedingen'], [1.35, '+Maaltijd'], [1.25, '+Per maand']],
  '#/loon/jaren': [[1.5, '.tegels', '+Uitbetaald', '+Netto loon'], [1.2, '+Van bruto', '+Overzicht'], [1, '+Gewerkte dagen', '+Maaltijd'], [1, '+Fietsvergoeding', '+Index']],
  '#/loon/werk': [[1.5, '.tegels', '+Kalender', ['+Dagen per', '+Uren per']], [1.25, '+Per maand', '+Afwezigheden per jaar'], [0.9, 'Verlof', '+Afwezigheden in', '+Gewerkt per']],
  '#/loon/werk/': [[1.8, '+Dag per dag'], [1, '.tegels', 'Totalen', 'Afwezigheid', '.acties']],
  '#/loon/fiche/': [[1.2, '+Van bruto'], [1, '.tegels', 'Totalen', 'Herberekeningen', 'Prestaties', 'Loongegevens', '.acties']],
  '#/sparen': [[1.5, '+.saldo-vak', ['.kpi1', '.kpi2', '.kpi3'], 'Elke maand'], [1.5, '.jaarblok', '+Jaaroverzicht'], [1, 'Hoe het saldo', '+Jaren vergeleken', 'Mijlpalen']],
};
const LOSSE = { max: 1.25, kolommen: 3 }; // schermen zonder eigen indeling (Gegevens)

function indelingVoor(hash) {
  const h = hash.replace(/^#\/?$/, '#/') || '#/';
  if (INDELING[h]) return INDELING[h];
  if (h.startsWith('#/loon/jaar/')) return INDELING['#/loon'];
  return INDELING[Object.keys(INDELING).find((k) => k.length > 2 && k.endsWith('/') && h.startsWith(k))];
}
const kaartenVan = (el) => [...el.children].flatMap((k) => (k.matches(OMHULSEL) ? kaartenVan(k) : [k]));
const titel = (k) => k.querySelector('h2')?.textContent.trim() ?? '';
const is = (k, s) => (s[0] === '.' ? k.matches(s) || (k.children.length && !k.matches('.kaart') && !!k.querySelector(`:scope > ${s}`)) : k.dataset.id === s || (!k.dataset.id && titel(k).startsWith(s)));

function bouw(kolommen, kaarten) {
  const over = new Set(kaarten);
  const neem = (s) => {
    const groei = s[0] === '+', sleutel = groei ? s.slice(1) : s;
    const k = [...over].find((x) => is(x, sleutel));
    if (!k) return null;
    over.delete(k); k.classList.toggle('vult', groei && !(k.dataset.id === 'temp' && !k.querySelector('svg')));
    return k;
  };
  const uit = [];
  for (const [w, ...vakken] of kolommen) {
    const kol = document.createElement('div');
    kol.className = 'kol'; kol.style.flexGrow = w;
    for (const v of vakken) {
      if (!Array.isArray(v)) { const k = neem(v); if (k) kol.append(k); continue; }
      const ks = v.map(neem).filter(Boolean);
      if (!ks.length) continue;
      const rij = document.createElement('div');
      rij.className = `naast${ks.some((k) => k.classList.contains('vult')) ? ' vult' : ''}`;
      rij.append(...ks); kol.append(rij);
    }
    if (kol.children.length) uit.push(kol);
  }
  for (const k of over) uit.reduce((a, b) => (b.children.length < a.children.length ? b : a)).append(k); // niets verliezen
  for (const kol of uit) if (!kol.querySelector(':scope > .vult')) kol.lastElementChild.classList.add('rek');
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
    t.setAttribute('transform', `translate(${x} ${y}) scale(${sx} ${sy}) translate(${-x} ${-y})`);
  }
}

function pasTe(vol, z, hoog) {
  vol.style.zoom = z; vol.style.height = `${hoog / z}px`;
  for (const k of vol.querySelectorAll('.kol')) if (k.scrollHeight > k.clientHeight + 1) return false;
  for (const k of vol.querySelectorAll('.kaart, .tegel, .scroll, .heat')) if (k.scrollWidth > k.clientWidth + 1) return false;
  return true;
}
function vul(vol) {
  if (!vol.isConnected || !vol.clientWidth) return;
  const hoog = innerHeight - (vol.parentElement.getBoundingClientRect().top + scrollY) - vol.previousElementSibling.getBoundingClientRect().height - 18 - 24;
  const los = vol.classList.contains('losse');
  let z = los ? LOSSE.max : 1.7;
  const min = 0.85;
  while (z > min && !pasTe(vol, z, hoog)) z = Math.round((z - 0.05) * 100) / 100;
  if (!pasTe(vol, z, hoog) || los) { vol.style.height = ''; vol.style.minHeight = los ? '' : `${hoog / z}px`; } // dan liever scrollen dan onleesbaar klein
  vol.dataset.zoom = z;
  for (const s of vol.querySelectorAll('svg.grafiek')) rekSvg(s, z);
}

function schik(el) {
  if (!BREED.matches || el.hidden || el.querySelector(':scope > .vol') || !el.querySelector('.kaart, .tegels')) return;
  const alles = kaartenVan(el).filter((k) => getComputedStyle(k).display !== 'none' && !k.matches('.tussen'));
  const kop = alles.filter((k) => k.matches(KOP)), kaarten = alles.filter((k) => !k.matches(KOP));
  if (!kaarten.length || el.querySelector('.leeg')) return;
  const boven = document.createElement('div'), vol = document.createElement('div');
  boven.className = 'bovenrij'; boven.append(...kop);
  const plan = indelingVoor(location.hash);
  vol.className = `vol${plan ? '' : ' losse'}`;
  if (plan) vol.append(...bouw(plan, kaarten));
  else {
    const n = Math.min(LOSSE.kolommen, kaarten.length);
    const ks = Array.from({ length: n }, () => Object.assign(document.createElement('div'), { className: 'kol' }));
    kaarten.forEach((k, i) => ks[i % n].append(k)); ks.forEach((k) => { k.style.flexGrow = 1; }); vol.append(...ks);
  }
  el.replaceChildren(boven, vol);
  vul(vol);
  // Een opengeklapte lijst mag het scherm langer maken.
  vol.addEventListener('toggle', () => { vol.style.minHeight = vol.style.height || vol.style.minHeight; vol.style.height = ''; }, true);
}

// Elk onderdeel tekent zijn scherm zelf; zodra dat gebeurt, worden de kaarten hier geschikt (vóór ze zichtbaar zijn).
export function schikIn(onderdelen) {
  for (const el of onderdelen) {
    new MutationObserver(() => schik(el)).observe(el, { childList: true, attributes: true, attributeFilter: ['hidden'] });
    schik(el);
  }
  const opnieuw = () => document.querySelectorAll('.module:not([hidden]) > .vol').forEach(vul);
  addEventListener('resize', opnieuw);
  document.fonts?.ready.then(opnieuw);
  BREED.addEventListener('change', () => dispatchEvent(new HashChangeEvent('hashchange'))); // opnieuw tekenen
}
