// PROEF, enkel actief met ?proef in het adres: Verbruik op een 34-inch scherm.
// Elk scherm is verdeeld in onderwerpen met een titel, van links (belangrijkst) naar rechts (details).
// Alles wat bij een onderwerp hoort, staat in dat vak. Het geheel past in het venster, zonder scrollen.
const BREED = matchMedia('(min-width: 1900px) and (min-aspect-ratio: 19/10)');
const KOP = '.kop, .chips, .kop-getal';
const OMHULSEL = '.indeling, .indeling .rij, .indeling .stapel';

// [breedte, titel, kaart, kaart, [kaart, kaart naast elkaar], …]. '+' = krijgt de vrije hoogte.
const JAAR = [1.5, 'Dit jaar en vroeger', '+maand', ['+jaren', '+jaar']];
const DAG = [1.15, 'Doorheen de dag', '+uur', '+dagprofiel'];
const INDELING = {
  '#/verbruik': [[1.15, 'Laatste dagen', '+.tegels', '+week'], [0.8, 'Dit jaar', '+ringen'], [1.15, 'Kosten', '+kosten12', '+prognose', '+contractstatus']],
  '#/verbruik/stroom': [JAAR, DAG, [1, 'Pieken en vaste verbruikers', '+piek', 'drukste', 'sluip', 'dagnacht']],
  '#/verbruik/gas': [JAAR, DAG, [0.95, 'Buiten', '+temp']],
  '#/verbruik/water': [[1, ...JAAR.slice(1)], [1.25, ...DAG.slice(1)], [1, 'Lek, personen en kosten', 'lek', 'persoon', '+wkost']],
  '#/verbruik/kosten': [[1.5, 'Gekozen periode', '+kmaand', 'split'], [1, 'Over de jaren', '+kjaar'], [1, 'Afrekening en contract', 'prognose', 'vastvar', '.los']],
};
const MELDING = ['lekalarm', 'herinnering', 'contractstatus']; // vragen ze aandacht, dan bovenaan

const indelingVoor = (hash) => INDELING[hash];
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
  for (const kol of uit) if (!kol.querySelector(':scope > .vult')) kol.lastElementChild.classList.add('rek');
  return uit;
}

// SVG-grafieken van Verbruik vullen hun vak; tekst en punten houden hun vorm.
function rekSvg(svg, z) {
  const { width, height } = svg.getBoundingClientRect(), [, , W, H] = svg.getAttribute('viewBox').split(' ').map(Number);
  if (!width || !height) return;
  const sx = z / (width / W), sy = z / (height / H);
  svg.setAttribute('preserveAspectRatio', 'none');
  // Stroom (sjabloon), kaart "Per jaar": afgeronde staven.
  if (location.hash === '#/verbruik/stroom' && svg.closest('[data-id="jaar"]')) {
    for (const r of svg.querySelectorAll('rect:not(.kolom)')) { r.setAttribute('rx', 6 * sx); r.setAttribute('ry', 6 * sy); }
  }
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
  let z = vol.classList.contains('thuis') ? 1.9 : 1.4;
  const min = 0.85;
  while (z > min && !pasTe(vol, z, hoog)) z = Math.round((z - 0.05) * 100) / 100;
  if (!pasTe(vol, z, hoog) || los) { vol.style.height = ''; vol.style.minHeight = los ? '' : `${hoog / z}px`; } // dan liever scrollen dan onleesbaar klein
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
  // Zonder gemeente (of tijdens het laden) is er geen temperatuurgrafiek: dan geen eigen vak.
  const temp = kaarten.find((k) => k.dataset.id === 'temp');
  vol.append(...bouw(temp && !temp.querySelector('svg') ? [JAAR, [...DAG, 'temp']] : plan, kaarten));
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
