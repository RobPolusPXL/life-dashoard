// Brede schermen (vanaf 1800 px, bv. 34 inch): kaarten houden hun gewone grootte en komen met meer naast elkaar,
// zodat je zo weinig mogelijk moet scrollen. De kaarten worden van boven naar onder in kolommen gepast.
const BREED = matchMedia('(min-width: 1800px)');
const MIN = 515, RUIMTE = 20;
// Bovenaan het scherm, naast elkaar: titel en keuzeknoppen.
const KOP = '.kop, .jaren, .chips, .kop-getal';
// Omhulsels die op gewone schermen rijen maken; hier tellen alleen de kaarten erin.
const OMHULSEL = '.raster, .indeling, .indeling .rij, .indeling .stapel';

const waarnemer = new ResizeObserver((lijst) => { for (const r of new Set(lijst.map((e) => e.target.closest('.kolommen')))) if (r) plaats(r); });

function kaartenVan(el) {
  return [...el.children].flatMap((k) => (k.matches(OMHULSEL) ? kaartenVan(k) : [k]));
}
const dubbel = (k) => k.matches('.breed, .tegels, .held, .jaarblok, .jaaroverzicht, [data-id="vastvar"]');

function pas(items, n) {
  const hoogte = Array(n).fill(0), plek = new Map();
  for (const it of items) {
    let best = 0, top = Infinity;
    for (let c = 0; c + it.b <= n; c++) { const t = Math.max(...hoogte.slice(c, c + it.b)); if (t < top - 1) { top = t; best = c; } }
    plek.set(it, { c: best, top });
    for (let c = best; c < best + it.b; c++) hoogte[c] = top + it.h + RUIMTE;
  }
  return { plek, hoog: Math.max(...hoogte) - RUIMTE };
}

function plaats(rooster) {
  const breedte = rooster.clientWidth;
  if (!breedte) return;
  const n = Math.max(1, Math.floor((breedte + RUIMTE) / (MIN + RUIMTE)));
  const kol = (breedte - RUIMTE * (n - 1)) / n;
  const items = [...rooster.children].map((k) => ({ k, b: Math.min(n, dubbel(k) ? 2 : 1) }));
  for (const it of items) it.k.style.width = `${kol * it.b + RUIMTE * (it.b - 1)}px`;
  for (const it of items) it.h = it.k.offsetHeight;
  // Eerst de gewone volgorde; past die niet op het scherm, dan de schikking die het minst hoog is.
  let keuze = pas(items, n);
  const vrij = innerHeight - rooster.getBoundingClientRect().top - scrollY - 40;
  if (keuze.hoog > vrij) {
    const vast = items.slice(0, 2), rest = items.slice(2); // het belangrijkste blijft bovenaan
    for (const volgorde of [[...rest].sort((a, b) => b.h - a.h), [...rest].sort((a, b) => b.b - a.b || b.h - a.h), [...rest].sort((a, b) => b.h * b.b - a.h * a.b)]) {
      const p = pas([...vast, ...volgorde], n);
      if (p.hoog < keuze.hoog - 40) keuze = p;
    }
  }
  for (const [it, p] of keuze.plek) { it.k.style.left = `${p.c * (kol + RUIMTE)}px`; it.k.style.top = `${p.top}px`; }
  rooster.style.height = `${keuze.hoog}px`;
}

function schik(el) {
  if (!BREED.matches || el.hidden || el.querySelector(':scope > .kolommen') || !el.querySelector('.kaart, .tegels')) return;
  const alles = kaartenVan(el);
  const boven = document.createElement('div'), rooster = document.createElement('div');
  boven.className = 'bovenrij'; rooster.className = 'kolommen';
  boven.append(...alles.filter((k) => k.matches(KOP)));
  rooster.append(...alles.filter((k) => !k.matches(KOP) && !k.matches('.tussen') && getComputedStyle(k).display !== 'none'));
  el.replaceChildren(boven, rooster);
  plaats(rooster);
  waarnemer.disconnect();
  for (const k of rooster.children) waarnemer.observe(k);
}

// Elk onderdeel tekent zijn scherm zelf; zodra dat gebeurt, worden de kaarten hier geschikt (vóór ze zichtbaar zijn).
export function schikIn(onderdelen) {
  for (const el of onderdelen) {
    new MutationObserver(() => schik(el)).observe(el, { childList: true, attributes: true, attributeFilter: ['hidden'] });
    schik(el);
  }
  addEventListener('resize', () => document.querySelectorAll('.kolommen').forEach(plaats));
  BREED.addEventListener('change', () => dispatchEvent(new HashChangeEvent('hashchange'))); // opnieuw tekenen
}
