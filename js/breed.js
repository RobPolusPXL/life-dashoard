// Indeling voor een 34-inch scherm. Op laptop en gsm verandert hier niets aan.
// Elk scherm is verdeeld in onderwerpen met een titel, van links (belangrijkst) naar rechts (details).
// Alles wat bij een onderwerp hoort, staat in dat vak. Het geheel past in het venster, zonder scrollen.
// Dezelfde grens staat in css/breed.css. Een laptop van 1920 breed valt er bewust buiten.
export const BREED = matchMedia('(min-width: 2200px) and (min-aspect-ratio: 19/10)');
const KOP = '.kop, .chips, .kop-getal, .jaren';
const OMHULSEL = '.held, .raster, .raster > .stapel, .indeling, .indeling .rij, .indeling .stapel';

// [breedte, titel, kaart, kaart, [kaart, kaart naast elkaar], …]. '+' = krijgt de vrije hoogte.
const JAAR = [1.5, 'Dit jaar en vroeger', '+maand', ['+jaren', '+jaar']];
const DAG = [1.15, 'Doorheen de dag', '+uur', '+dagprofiel'];
const INDELING = {
  '#/verbruik': [[1.15, 'Laatste dagen', '.tegels', '+week'], [0.8, 'Dit jaar', '+ringen'], [1.15, 'Kosten', '+kosten12', 'prognose', 'contractstatus']],
  '#/verbruik/stroom': [JAAR, DAG, [1, 'Pieken en vaste verbruikers', '+piek', 'drukste', 'sluip', 'dagnacht']],
  '#/verbruik/gas': [JAAR, DAG, [1, 'Buiten', '+temp']],
  '#/verbruik/water': [JAAR, DAG, [1, 'Lek, personen en kosten', 'lek', 'persoon', '+wkost']],
  '#/verbruik/kosten': [[1.5, 'Gekozen periode', '+kmaand', 'split'], [1, 'Over de jaren', '+kjaar'], [1, 'Afrekening en contract', 'prognose', 'vastvar', '.los']],
  '#/loon': [[1.5, 'Loon per maand', '.tegels', '+Uitbetaald', 'Per maand'], [1.15, 'Waar het naartoe gaat', 'Waar gaat', 'Vergoedingen', '4/5'], [1, 'Maaltijd- en ecocheques', '+Maaltijd']],
  '#/loon/jaren': [[1.5, 'Loon per jaar', '.tegels', '+Uitbetaald', 'Overzicht'], [1.15, 'Netto loon en index', '+Netto loon', '+Van bruto', '+Index'], [1, 'Dagen, cheques en fiets', '+Gewerkte', '+Maaltijd', '+Fiets']],
  '#/loon/werk': [[1.5, 'Het jaar', '.tegels', '+Kalender', 'Per maand'], [1.15, 'Dagen en uren', '+Dagen', '+Uren', 'Gewerkt per'], [1, 'Afwezig en verlof', 'Afwezigheden in', 'Verlof', '+Afwezigheden per']],
  '#/sparen': [[1.5, 'Het saldo', '.held-zij', '+saldo', 'Elke maand'], [1.15, 'Per jaar', '.jaarvakken', '+Jaaroverzicht'], [1, 'De hele weg', 'Mijlpalen', 'Hoe het saldo', '+Jaren vergeleken']],
  '#/uitgaven': [[1.5, 'Dit jaar', '.tegels', '+Per maand', '+Per categorie'], [1.15, 'Vaste kosten', 'Abonnementen', '+Nog in te delen', '+Per jaar'], [1, 'Alle betalingen', '+Betalingen in']],
  '#/verzekeringen': [[1.5, 'Alle verzekeringen', '.tegels', 'Alle verzekeringen'], [1.15, 'Gekozen verzekering', '.vz-detail', 'Na te kijken'], [1, 'Kosten en afschrijvingen', 'Waar het geld', '+Afschrijvingen']],
  '#/sport/activiteiten': [[0.62, 'Zoeken', 'Filteren'], [3, 'Gevonden', '+Resultaat']],
  '#/sport/records': [[1.5, 'Toplijst', '.tegels', '+Top 10'], [1.15, 'Vermogen en afstanden', '+Beste vermogen', '+Snelste'], [1, 'Periodes en reeksen', '+Beste periodes', 'Langste reeks']],
  '#/sport': [[1.5, 'Dit jaar', '.tegels', '+Per maand', 'Activiteiten in'], [1.15, 'Over de jaren', '+\\d{4} tegen', '+Per jaar'], [1, 'Sporten en gewicht', 'Per sport', '+Gewicht']],
};
const MELDING = ['lekalarm', 'herinnering', 'contractstatus']; // vragen ze aandacht, dan bovenaan

const indelingVoor = (hash) => INDELING[hash.startsWith('#/loon/jaar/') ? '#/loon' : hash];
const kaartenVan = (el) => [...el.children].flatMap((k) => (k.matches(OMHULSEL) ? kaartenVan(k) : [k]));
const titel = (k) => k.querySelector('h2')?.textContent.trim() ?? '';
const is = (k, s) => (s[0] === '.' ? k.matches(s) || (k.children.length && !k.matches('.kaart') && !!k.querySelector(`:scope > ${s}`)) : k.dataset.id === s || (!k.dataset.id && (s.includes('\\d') ? new RegExp(`^${s}`).test(titel(k)) : titel(k).startsWith(s))));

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
  for (const [w, naam, ...vakken] of kolommen) {
    const kol = document.createElement('div');
    kol.className = 'kol'; kol.style.flexGrow = w;
    const h = document.createElement('p'); h.className = 'onderwerp'; h.textContent = naam; kol.append(h);
    for (const v of vakken) {
      if (!Array.isArray(v)) { const k = neem(v); if (k) kol.append(k); continue; }
      const ks = v.map(neem).filter(Boolean);
      if (!ks.length) continue;
      const rij = document.createElement('div');
      rij.className = `naast${ks.some((k) => k.classList.contains('vult')) ? ' vult' : ''}`;
      rij.append(...ks); kol.append(rij);
    }
    if (kol.children.length > 1) uit.push(kol);
  }
  for (const k of over) uit.reduce((a, b) => (b.children.length < a.children.length ? b : a)).append(k); // niets verliezen
  for (const kol of uit) if (!kol.querySelector(':scope > .vult') && !(titel(kol.lastElementChild) === 'Vergoedingen' && kol.children.length < 4)) kol.lastElementChild.classList.add('rek');
  return uit;
}

// SVG-grafieken van Verbruik vullen hun vak; tekst en punten houden hun vorm.
function rekSvg(svg, z) {
  const { width, height } = svg.getBoundingClientRect(), [, , W, H] = svg.getAttribute('viewBox').split(' ').map(Number);
  if (!width || !height) return;
  const sx = z / (width / W), sy = z / (height / H);
  svg.setAttribute('preserveAspectRatio', 'none');
  // Afgeronde staven blijven ook in een uitgerekte grafiek netjes rond.
  for (const r of svg.querySelectorAll('rect.rond')) { r.setAttribute('rx', 6 * sx); r.setAttribute('ry', 6 * sy); }
  for (const t of svg.querySelectorAll('text, circle')) {
    const x = t.getAttribute('x') ?? t.getAttribute('cx'), y = t.getAttribute('y') ?? t.getAttribute('cy');
    t.setAttribute('transform', `translate(${x} ${y}) scale(${sx} ${sy}) translate(${-x} ${-y})`);
  }
}

// Zonder de verschijn-animatie mee te meten.
const bovenkant = (el) => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
function pasTe(vol, z, hoog) {
  vol.style.zoom = z; vol.style.height = `${hoog / z}px`;
  for (const k of vol.querySelectorAll('.kol')) if (k.scrollHeight > k.clientHeight + 1) return false;
  for (const k of vol.querySelectorAll('.kaart, .tegel, .scroll, .heat')) if (k.scrollWidth > k.clientWidth + 1) return false;
  return true;
}
const VOLGERS = ['#/verbruik/gas', '#/verbruik/water'];
// Stroom is het sjabloon: Gas en Water nemen vergroting en kaarthoogtes van Stroom over, zodat niets verspringt.
const GEDEELD = ['maand', 'jaren', 'jaar', 'uur', 'dagprofiel'];
const sleutel = () => `breed-stroom-${innerWidth}x${innerHeight}`;
function bewaarMaat(vol, z) {
  const maat = { z };
  for (const id of GEDEELD) { const k = vol.querySelector(`[data-id="${id}"]`); if (k) maat[id] = k.getBoundingClientRect().height / z; }
  const zinnen = vol.querySelector('[data-id="dagprofiel"] .conclusies');
  if (zinnen) maat.zinnen = zinnen.getBoundingClientRect().height / z;
  try { localStorage.setItem(sleutel(), JSON.stringify(maat)); } catch { /* dan de berekende maat */ }
}
function stroomMaat(hoog) {
  try { const m = JSON.parse(localStorage.getItem(sleutel())); if (m?.z && m.maand && m.uur) return m; } catch { /* geen opslag */ }
  // Stroom nog niet geopend op dit venster: bereken wat Stroom zou nemen.
  const z = Math.max(0.85, Math.min(1.4, Math.floor((innerHeight - 345) * 0.0316) / 20)), T = hoog / z - 33.2 - 16;
  return { z, maand: T / 2, jaren: T / 2, jaar: T / 2, uur: T / 2 + 26.2, dagprofiel: T / 2 - 26.2, zinnen: 132.7 };
}
function volgStroom(vol, hoog) {
  const m = stroomMaat(hoog);
  for (const id of GEDEELD) {
    const k = vol.querySelector(`[data-id="${id}"]`), vak = k?.parentElement.matches('.naast') ? k.parentElement : k;
    if (!vak || !m[id]) continue;
    vak.classList.add('vast'); vak.style.flexBasis = `${m[id]}px`;
  }
  const zinnen = vol.querySelector('[data-id="dagprofiel"] .conclusies');
  if (zinnen && m.zinnen) zinnen.style.minHeight = `${m.zinnen}px`; // grafiek erboven blijft even hoog
  return pasTe(vol, m.z, hoog) ? m.z : 0;
}
function vul(vol) {
  if (!vol.isConnected || !vol.clientWidth) return;
  const hoog = innerHeight - bovenkant(vol.parentElement) - vol.previousElementSibling.getBoundingClientRect().height - 18 - 24;
  const los = vol.classList.contains('losse');
  const volgt = VOLGERS.includes(location.hash) ? volgStroom(vol, hoog) : 0;
  if (!volgt) for (const k of vol.querySelectorAll('.vast')) { k.classList.remove('vast'); k.style.flexBasis = ''; }
  let z = volgt || (vol.classList.contains('thuis') || /^#\/(loon|sparen|uitgaven|verzekeringen|sport)/.test(location.hash) ? stroomMaat(hoog).z : 1.4);
  const min = 0.85;
  while (!volgt && z > min && !pasTe(vol, z, hoog)) z = Math.round((z - 0.05) * 100) / 100;
  if (!pasTe(vol, z, hoog) || los) { vol.style.height = ''; vol.style.minHeight = los ? '' : `${hoog / z}px`; } // dan liever scrollen dan onleesbaar klein
  vol.dataset.zoom = z;
  if (location.hash === '#/verbruik/stroom') bewaarMaat(vol, z);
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
  // Water: de vergelijking met vorige jaren heeft al haar vaste plaats, ook zolang er nog geen metingen voor zijn.
  if (location.hash === '#/verbruik/water') {
    const jaar = Math.max(...[...el.querySelectorAll('[data-actie="jaar-water"]')].map((c) => Number(c.dataset.waarde)));
    const leeg = (id, naam, zin) => {
      if (kaarten.some((k) => k.dataset.id === id)) return;
      const k = Object.assign(document.createElement('section'), { className: 'kaart' });
      k.dataset.id = id; k.innerHTML = `<div class="kaart-kop"><h2>${naam}</h2></div><p class="uitleg">${zin}</p>`;
      kaarten.push(k);
    };
    leeg('jaren', `${jaar} tegen vorige jaren`, 'Verschijnt zodra dezelfde periode ook in een vorig jaar gemeten is.');
    leeg('jaar', 'Per jaar', 'Verschijnt zodra er metingen zijn van twee jaren.');
  }
  // Gas: de zin over de buitentemperatuur hoort bij de kaart Buitentemperatuur.
  if (location.hash === '#/verbruik/gas') {
    const zin = [...el.querySelectorAll('[data-id="dagprofiel"] .conclusies li')].find((l) => l.textContent.startsWith('Buiten was'));
    const doel = el.querySelector('[data-id="temp"] .conclusies');
    if (zin && doel) doel.append(zin);
  }
  vol.className = 'vol';
  // Zonder gemeente (of tijdens het laden) is er geen temperatuurgrafiek: dan geen eigen vak.
  const temp = kaarten.find((k) => k.dataset.id === 'temp');
  vol.append(...bouw(temp && !temp.querySelector('svg') && location.hash !== '#/verbruik/gas' ? [JAAR, [...DAG, 'temp']] : plan, kaarten));
  vol.classList.toggle('thuis', location.hash === '#/verbruik');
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
