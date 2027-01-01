// Eén activiteit: kaart, verloop, zones, rondes en beste vermogen. Wat het toestel niet gemeten heeft, blijft weg.
import { kaart, terugKnop } from '../../js/ui.js';
import { esc, nf, klok, datum, GROEP, groepVan } from './basis.js';

const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
let leaflet = null;
const laadKaart = () => (leaflet ||= new Promise((ok, mis) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${LEAFLET}leaflet.min.css` }));
  document.head.append(Object.assign(document.createElement('script'), { src: `${LEAFLET}leaflet.min.js`, onload: () => ok(window.L), onerror: () => { leaflet = null; mis(new Error('kaart niet geladen')); } }));
}));
const SCHAAL = { t: 1, la: 1e5, lo: 1e5, km: 1000, v: 10, hr: 1, w: 1, c: 1, h: 10, g: 1 };
function uitpakken(p) {
  const uit = {};
  for (const [k, f] of Object.entries(SCHAAL)) { if (!p?.[k]) continue; let n = 0; uit[k] = p[k].split(',').map((x) => (x === '' ? null : (n += +x) / f)); }
  return uit;
}
const glad = (a, n) => a.map((_, i) => { const s = a.slice(Math.max(0, i - (n >> 1)), i + (n >> 1) + 1).filter((x) => x != null); return s.length ? s.reduce((x, y) => x + y, 0) / s.length : null; });
const OSM = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
// Traag naar snel; op de lichte kaarten sterke kleuren met een witte rand, op de donkere kaart lichte tinten.
const LICHT = ['#1d4ed8', '#6d28d9', '#a21caf', '#db2777', '#f43f5e'], DONKER = ['#2b5a8f', '#2f73bd', '#338ced', '#6bb2f7', '#b5dbff'];
const KAARTEN = {
  gewoon: { naam: 'Kaart', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', max: 19, bron: OSM, snel: LICHT },
  relief: { naam: 'Reliëf', url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', max: 17, bron: `${OSM}, <a href="https://opentopomap.org">OpenTopoMap</a>`, snel: LICHT },
  donker: { naam: 'Donker', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', max: 19, bron: OSM, snel: DONKER },
};
const gekozen = () => { try { const k = localStorage.getItem('sport-kaart'); if (KAARTEN[k]) return k; } catch { /* geen opslag */ } return 'gewoon'; };
const REEKS = [['v', 'Snelheid', 'km/u', '#338ced', 1, 3, 0], ['hr', 'Hartslag', 'bpm', '#e5575a', 0, 1], ['w', 'Vermogen', 'watt', '#a855f7', 0, 7, 0], ['c', 'Trapfrequentie', 'per min.', '#22d3ee', 0, 5, 0], ['h', 'Hoogte', 'm', '#84cc16', 0, 1], ['g', 'Temperatuur', '°C', '#FF8A4C', 0, 1]];

export function activiteit($view, a, d, terug = '#/sport') {
  const gr = groepVan(a), P = uitpakken(d?.p), n = P.t?.length ?? 0, loop = gr === 'loop' || gr === 'wandel';
  const stap = (i) => { const x = i ? P.t[i] - P.t[i - 1] : 0; return x > 60 ? 0 : x; };
  const KM = P.km?.findLast((x) => x != null) ?? 0, opKm = KM > 0.2, X = n ? (opKm ? P.km.map((x, i, l) => x ?? l[i - 1] ?? 0) : P.t) : [], XM = X.at(-1) || 1;
  const gps = P.la?.some((x) => x != null), cijfers = [
    a.km ? ['Afstand', nf(a.km, 2), 'km'] : null, ['Tijd', klok(a.t), ''], a.km && a.v ? (loop ? ['Tempo', klok(3600 / a.v), 'per km'] : ['Snelheid', nf(a.v, 1), 'km/u']) : null, a.h ? ['Hoogtemeters', nf(a.h), 'm'] : null,
    a.hr ? ['Hartslag', nf(a.hr), a.hm ? `max. ${a.hm}` : 'gem.'] : null, a.w ? ['Vermogen', nf(a.w), 'watt gem.'] : null, a.c ? [loop ? 'Pasfrequentie' : 'Trapfrequentie', nf(a.c), 'per min.'] : null, a.st ? ['Stappen', nf(a.st), ''] : null, a.k ? ['Calorieën', nf(a.k), 'kcal'] : null].filter(Boolean);
  const zones = (z, kleur) => {
    if (!z) return '';
    const r = z.tijd.slice(0, z.grens.length + 1).map((s, i) => ({ s: s ?? 0, l: i === 0 ? `tot ${z.grens[0]}` : z.grens[i] != null && z.grens[i] < 1000 ? `${z.grens[i - 1] + 1}–${z.grens[i]}` : `${z.grens[i - 1] + 1}+` })), m = Math.max(...r.map((x) => x.s), 1);
    return r.map((x, i) => `<div class="zone"><span>${x.l}</span><i style="width:${x.s / m * 100}%;background:${kleur};opacity:${.35 + .65 * i / Math.max(1, r.length - 1)}"></i><b>${klok(x.s)}</b></div>`).join('');
  };
  const R = d?.rondes?.length > 1 ? d.rondes : [], kol = [['km', 'km', (x) => nf(x, 2)], ['s', 'tijd', klok], ['v', loop ? 'per km' : 'km/u', (x) => (loop ? klok(3600 / x) : nf(x, 1))], ['hr', 'bpm', nf], ['w', 'watt', nf], ['c', 'tpm', nf]].filter(([k]) => R.some((r) => r[k]));
  const duurNaam = (s) => (s < 60 ? `${s} s` : s < 3600 ? `${s / 60} min` : '1 uur');
  const zh = zones(d?.zoneHr, '#e5575a'), zw = zones(d?.zoneW, '#a855f7');
  const links = [gps ? `<section class="kaart route"><div id="route"></div><div class="kaartkeuze" role="group" aria-label="Kaartweergave">${Object.entries(KAARTEN).map(([k, x]) => `<button type="button" data-kaart="${k}">${x.naam}</button>`).join('')}</div><div class="schaal">traag <i></i> snel</div></section>` : '', zh || zw ? `<div class="zones">${kaart('Hartslagzones', zh, { sub: 'tijd' })}${kaart('Vermogenszones', zw, { sub: 'tijd' })}</div>` : ''].join('');
  const midden = n ? '<section class="kaart verloop"><div class="kaart-kop"><h2>Verloop</h2><span class="waar"></span></div></section>' : '';
  const rechts = [R.length ? kaart('Rondes', `<div class="lijstje"><table class="tabel"><thead><tr><th>Nr.</th>${kol.map((k) => `<th>${k[1]}</th>`).join('')}</tr></thead><tbody>${R.map((r, i) => `<tr data-ronde="${i}"><th>${i + 1}</th>${kol.map(([k, , f]) => `<td>${r[k] ? f(r[k]) : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, { sub: 'klik om te tonen', extra: 'rondes' }) : '',
    d?.best ? kaart('Beste vermogen', `<div class="beste">${Object.entries(d.best).map(([s, w]) => `<div><span>${duurNaam(+s)}</span><b>${nf(w)}</b></div>`).join('')}</div>`, { sub: 'watt' }) : ''].join('');
  const kols = [links, midden, rechts].filter(Boolean);

  $view.innerHTML = `<div class="act-detail"><header class="kop rij">${terugKnop(terug)}<div><p class="sub">${GROEP[gr].naam} · ${datum(a.d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${a.d.slice(11, 16)}${a.p ? ` · ${esc(a.p)}` : ''}${a.bron === 'strava' ? ' · van Strava' : ''}</p><h1>${esc(a.n ?? GROEP[gr].naam)}<button type="button" class="potlood" data-hernoem="${a.id}" aria-label="Naam wijzigen" title="Naam wijzigen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4"/></svg></button><button type="button" class="potlood" data-verwijder="${a.id}" aria-label="Verwijderen uit het dashboard" title="Verwijderen uit het dashboard"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button></h1></div></header>
    <div class="cijfers">${cijfers.map(([l, w, e]) => `<div><span>${l}</span><b>${w}${e ? `<small>${e}</small>` : ''}</b></div>`).join('')}</div>
    ${!d ? '<p class="noot">De details van deze activiteit zijn nog niet opgehaald. Dat gebeurt in de komende nachten.</p>' : !n ? `<p class="noot">${a.bron === 'strava' ? 'Deze activiteit is met de hand ingegeven op Strava: er zijn geen meetpunten.' : 'Garmin heeft van deze activiteit geen meetpunten.'}</p>` : ''}
    <div class="drie k${kols.length}">${kols.map((k) => `<div class="kolom">${k}</div>`).join('')}</div></div>`;
  if (!n) return;

  // Verloop: grafieken met één gedeelde cursor
  const $v = $view.querySelector('.verloop'), $w = $v.querySelector('.waar'), G = [];
  const pauze = P.t.map((t, i) => (i && t - P.t[i - 1] > 300 ? { i, s: t - P.t[i - 1] } : null)).filter(Boolean);
  for (const [k, naam, eenheid, kleur, dec, zacht, van0] of REEKS) {
    if (!P[k]?.some((x) => x)) continue;
    const r = glad(P[k], zacht), g = r.filter((x) => x != null), hi = Math.max(...g), lo = van0 === 0 ? 0 : Math.min(...g), Y = (x) => 96 - (x - lo) / (hi - lo || 1) * 92;
    let s = 0, tt = 0; P[k].forEach((x, i) => { if (x != null) { s += x * stap(i); tt += stap(i); } });
    const gem = { v: a.v, hr: a.hr, w: a.w, c: loop ? a.c / 2 : a.c }[k] ?? (tt ? s / tt : g[0]), pad = r.map((x, i) => (x == null ? null : `${(X[i] / XM * 1000).toFixed(1)} ${Y(x).toFixed(1)}`)).filter(Boolean).join('L');
    const el = document.createElement('div'); el.className = 'grafiekje';
    el.innerHTML = `<label>${k === 'c' && loop ? 'Pasfrequentie' : naam}<b></b></label><svg viewBox="0 0 1000 100" preserveAspectRatio="none"><rect class="deel" height="100" width="0" fill="#FFD34D" opacity=".14"/>${pauze.map((q) => `<line x1="${X[q.i] / XM * 1000}" x2="${X[q.i] / XM * 1000}" y2="100" stroke="#5b6472" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>`).join('')}
      <path d="M0 100L${pad}L1000 100Z" fill="${kleur}" opacity=".13"/><path d="M${pad}" fill="none" stroke="${kleur}" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><line class="cursor" y2="100" stroke="#fff" vector-effect="non-scaling-stroke" visibility="hidden"/></svg>`;
    $v.append(el); G.push({ k, gem, dec, eenheid, maal: k === 'c' && loop ? 2 : 1, b: el.querySelector('b'), cursor: el.querySelector('.cursor'), deel: el.querySelector('.deel'), svg: el.querySelector('svg') });
  }
  if (G.length) $v.insertAdjacentHTML('beforeend', `<div class="as">${[0, .25, .5, .75, 1].map((f) => `<span>${opKm ? `${nf(f * KM, KM < 20 ? 1 : 0)} km` : klok(f * XM)}</span>`).join('')}</div>`); else $v.remove();
  let punt = null, deelLijn = null, map = null, L = null;
  const zet = (f) => G.forEach((g) => { const v = f(g); g.b.innerHTML = v == null ? '–' : `${nf(v * g.maal, g.dec)}<small>${g.eenheid}</small>`; });
  const rust = () => { zet((g) => g.gem); $w.textContent = `gemiddelden${pauze.length ? ` · stippellijn: pauze van ${pauze.map((q) => (q.s >= 3600 ? `${Math.floor(q.s / 3600)} u ${Math.round(q.s % 3600 / 60)} min` : `${Math.round(q.s / 60)} min`)).slice(0, 2).join(' en ')}` : ''}`; G.forEach((g) => g.cursor.setAttribute('visibility', 'hidden')); punt?.remove(); };
  rust();
  const beweeg = (e) => {
    const q = G[0].svg.getBoundingClientRect(), f = (e.clientX - q.left) / q.width; if (f < 0 || f > 1) return rust();
    let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (X[m] < f * XM) lo = m + 1; else hi = m; }
    zet((g) => P[g.k][lo]); G.forEach((g) => { g.cursor.setAttribute('x1', f * 1000); g.cursor.setAttribute('x2', f * 1000); g.cursor.setAttribute('visibility', 'visible'); });
    const [u, m] = a.d.slice(11, 16).split(':').map(Number), s = u * 3600 + m * 60 + P.t[lo];
    $w.textContent = `${opKm ? `${nf(X[lo], 1)} km · ` : ''}${String(Math.floor(s / 3600) % 24).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
    if (map && P.la[lo] != null) { punt ||= L.circleMarker([0, 0], { radius: 6, color: '#0E1116', weight: 2, fillColor: '#fff', fillOpacity: 1 }); punt.setLatLng([P.la[lo], P.lo[lo]]).addTo(map); }
  };
  if (G.length) { $v.addEventListener('pointermove', beweeg); $v.addEventListener('pointerleave', rust); }

  // Rondes: klik toont dat stuk op de kaart en in de grafieken
  let som = 0, tijd = 0; const grens = R.map((r) => { const b = opKm ? [som, som += r.km ?? 0] : [tijd, tijd += r.s ?? 0]; return b; });
  $view.querySelector('.rondes tbody')?.addEventListener('click', (e) => {
    const tr = e.target.closest('tr'), aan = !tr.classList.contains('aan'); for (const t of tr.parentNode.children) t.classList.remove('aan'); tr.classList.toggle('aan', aan);
    const [van, tot] = aan ? grens[tr.dataset.ronde] : [0, 0];
    G.forEach((g) => { g.deel.setAttribute('x', van / XM * 1000); g.deel.setAttribute('width', Math.max(0, (tot - van) / XM * 1000)); });
    deelLijn?.remove(); deelLijn = null;
    if (aan && map) deelLijn = L.polyline(X.map((x, i) => (x >= van && x <= tot && P.la[i] != null ? [P.la[i], P.lo[i]] : null)).filter(Boolean), { color: '#FFD34D', weight: 8, interactive: false }).addTo(map);
  });

  if (!gps) return;
  laadKaart().then((l) => {
    const el = document.getElementById('route'); if (!el) return;
    L = l; map = L.map(el, { preferCanvas: true, zoomSnap: .25, scrollWheelZoom: true });
    map.attributionControl.setPrefix('');
    const punten = P.la.map((x, i) => (x == null ? null : [x, P.lo[i]])), v = (P.v ?? []).filter((x) => x > 1).sort((x, y) => x - y), q = [.1, .35, .65, .9].map((f) => v[Math.floor(f * v.length)] ?? 0), kl = (i) => q.filter((x) => (P.v?.[i] ?? 0) > x).length;
    const g = punten.filter(Boolean);
    const pas = () => map.fitBounds(L.latLngBounds(g), { padding: [24, 24], animate: false });
    pas(); // eerst het beeld, dan de lijnen
    const route = L.layerGroup().addTo(map); let tegels = null;
    const teken = (soort) => {
    const K = KAARTEN[soort]; tegels?.remove(); route.clearLayers(); el.classList.toggle('donker', soort === 'donker');
    tegels = L.tileLayer(K.url, { maxZoom: 19, maxNativeZoom: K.max, attribution: K.bron }).addTo(map);
    $view.querySelectorAll('[data-kaart]').forEach((b) => { b.classList.toggle('aan', b.dataset.kaart === soort); b.setAttribute('aria-pressed', b.dataset.kaart === soort); });
    if (soort !== 'donker') { let rand = []; for (const x of [...punten, null]) { if (x) rand.push(x); else { if (rand.length > 1) L.polyline(rand, { color: '#fff', weight: 7.5, opacity: .95, interactive: false }).addTo(route); rand = []; } } }
    // Opeenvolgende punten met dezelfde snelheidsklasse vormen één lijnstuk
    for (let i = 1, stuk = []; i <= n; i++) {
      if (i < n && punten[i] && punten[i - 1]) { if (!stuk.length) stuk = [punten[i - 1]]; stuk.push(punten[i]); if (i + 1 < n && kl(i + 1) === kl(i) && punten[i + 1]) continue; }
      if (stuk.length > 1) L.polyline(stuk, { color: K.snel[kl(Math.min(i, n - 1))], weight: soort === 'donker' ? 3.5 : 4.5, interactive: false }).addTo(route); stuk = [];
    }
    deelLijn?.bringToFront();
    L.circleMarker(g[0], { radius: 6, color: '#0E1116', weight: 2, fillColor: '#5BD68A', fillOpacity: 1, interactive: false }).addTo(route);
    };
    teken(gekozen());
    $view.querySelector('.kaartkeuze').addEventListener('click', (e) => { const k = e.target.dataset.kaart; if (!k) return; try { localStorage.setItem('sport-kaart', k); } catch { /* enkel voor nu */ } teken(k); });
    new ResizeObserver(() => { if (document.body.contains(el)) { map.invalidateSize({ animate: false }); pas(); } }).observe(el);
  }).catch(() => { const el = document.getElementById('route'); if (el) el.innerHTML = '<p class="noot">De kaart kon niet geladen worden.</p>'; });
}
