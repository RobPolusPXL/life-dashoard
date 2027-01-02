// Sport: overzicht van alle activiteiten, en één activiteit in detail.
import * as store from './store.js';
import { gewijzigd } from '../../js/kern.js';
import { kaart, raster, tegels } from '../../js/ui.js';
import { kolommen, balken, lijn } from '../../js/charts.js';
import { activiteit } from './activiteit.js';
import { records } from './records.js';
import { lijstScherm, resultaat, LEEG } from './lijst.js';
import { leesStrava, zoekNamen, isVolledig, leesVolledig, zonderDubbel, juisteDatum } from './strava.js';
import { esc, nf, duur, GROEP, groepVan, datum, herstel } from './basis.js';

const $view = document.getElementById('m-sport');
const state = { user: null, garmin: [], extra: [], extraRecords: {}, alle: [], weg: [], toonWeg: false, lijst: null, gewicht: {}, status: null, fout: null, jaar: null, groep: '', maat: 'km', blad: 0, details: new Map(), records: {}, strava: {}, namen: {}, hand: {}, uit: {}, melding: '', import: null, rec: { groep: '', jaar: '', maat: 'km' }, f: { ...LEEG }, terug: '#/sport' };
const perBladLijst = () => (matchMedia('(min-width:1900px) and (min-aspect-ratio:19/10)').matches && new URLSearchParams(location.search).has('proef') ? 24 : 25);
// Volgorde: wat je zelf aanpaste, dan Strava, dan Garmin (a.g)
const geefNamen = () => { for (const a of state.alle) { a.g ??= a.n ?? ''; a.n = state.hand[a.id] ?? state.strava[a.id] ?? state.namen[a.id] ?? (a.g || undefined); } };
// Verwijderde activiteiten blijven in Firebase staan, maar tellen nergens mee. Zo komen ze 's nachts niet terug en kun je ze terugzetten.
const zichtbaar = () => { const w = new Set(state.weg); state.lijst = state.alle.filter((a) => !w.has(a.id)); };
// Garmin en de activiteiten die alleen op Strava stonden, samen. Komt zo'n activiteit later toch via Garmin binnen, dan gaat die voor.
function samen() {
  state.alle = [...juisteDatum(state.garmin, state.extra), ...zonderDubbel(state.garmin, state.extra)].sort((a, b) => (a.d < b.d ? -1 : 1));
  state.records = { ...state.records, ...state.extraRecords }; geefNamen(); zichtbaar();
}
const bewaarKeuzes = () => store.bewaarKeuzes(state.user, state);
const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const MND_VOL = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const MAAT = {
  km: { naam: 'Afstand', van: (a) => a.km ?? 0, fmt: (v) => `${nf(v, v < 100 ? 1 : 0)} km`, as: (v) => `${nf(v)} km` },
  t: { naam: 'Tijd', van: (a) => (a.t ?? 0) / 3600, fmt: (v) => duur(v * 3600), as: (v) => `${nf(v)} u` },
  h: { naam: 'Hoogtemeters', van: (a) => a.h ?? 0, fmt: (v) => `${nf(v)} m`, as: (v) => `${nf(v)} m` },
};
const som = (l, f) => l.reduce((a, x) => a + f(x), 0);
const PER_BLAD = 10;

function overzicht() {
  const alle = state.lijst;
  if (!alle.length && !state.weg.length) return `<section class="leeg"><h2>Nog geen sportgegevens</h2><p>Zodra de taak bij GitHub gelopen heeft, staan je activiteiten van Garmin hier.</p></section>`;
  // Een toestel zonder ingestelde klok geeft een onmogelijk jaar; die tellen niet mee in de grafieken.
  const goed = alle.filter((a) => +a.d.slice(0, 4) >= 2000), zonder = alle.length - goed.length;
  const weg = state.alle.filter((a) => state.weg.includes(a.id)).reverse();
  const wegLijst = weg.length ? `<p class="noot">${weg.length} ${weg.length === 1 ? 'activiteit' : 'activiteiten'} verwijderd. <button type="button" class="link" data-toonweg="1">${state.toonWeg ? 'Verbergen' : 'Bekijken'}</button></p>${state.toonWeg ? `<div class="scroll"><table class="tabel act weg"><tbody>${weg.map((a) => `<tr><th>${datum(a.d, { day: 'numeric', month: 'short', year: 'numeric' })}</th><td>${esc(a.n ?? GROEP[groepVan(a)].naam)}</td><td>${a.km ? `${nf(a.km, 1)} km` : ''}</td><td><button type="button" class="mini" data-herstel="${a.id}">Terugzetten</button></td></tr>`).join('')}</tbody></table></div>` : ''}` : '';
  if (!goed.length) return `<header class="kop"><h1>Sport</h1></header>${kaart('Activiteiten', wegLijst)}`;
  const jaren = [...new Set(goed.map((a) => +a.d.slice(0, 4)))].sort();
  const jaar = jaren.includes(state.jaar) ? state.jaar : jaren.at(-1), M = MAAT[state.maat];
  const groepen = Object.keys(GROEP).filter((g) => goed.some((a) => groepVan(a) === g));
  const f = goed.filter((a) => !state.groep || groepVan(a) === state.groep), J = (j) => f.filter((a) => a.d.startsWith(String(j)));
  const y = J(jaar), lopend = jaar === new Date().getFullYear();
  // Zelfde periode: tot en met de dag van vandaag als het jaar nog loopt, anders het hele jaar.
  const tot = lopend ? new Intl.DateTimeFormat('sv-SE').format(new Date()).slice(5) : '12-31', tm = (l) => l.filter((a) => a.d.slice(5, 10) <= tot);
  const vorig = tm(J(jaar - 1)), verschil = (fn, fmt) => (vorig.length ? `${fmt(som(vorig, fn))} in ${jaar - 1}${lopend ? ', zelfde periode' : ''}` : '');
  const inBeeld = groepen.filter((g) => f.some((a) => groepVan(a) === g));
  const reeksen = (delen) => inBeeld.map((g) => ({ naam: GROEP[g].naam, kleur: GROEP[g].kleur, waarden: delen.map((l) => som(l.filter((a) => groepVan(a) === g), M.van) || null) })).filter((r) => r.waarden.some((v) => v));
  const maanden = MND.map((_, i) => y.filter((a) => +a.d.slice(5, 7) === i + 1)), perJaar = jaren.map(J);
  const aantal = (l) => `${l.length} ${l.length === 1 ? 'activiteit' : 'activiteiten'}`;
  const kort = (v) => (v ? (state.maat === 't' ? `${nf(v)}u` : v >= 10000 ? `${nf(v / 1000)}k` : nf(v)) : null);

  const lijst = [...y].reverse(), bladen = Math.max(1, Math.ceil(lijst.length / PER_BLAD)), blad = Math.min(state.blad, bladen - 1);
  const rijen = lijst.slice(blad * PER_BLAD, (blad + 1) * PER_BLAD);
  const perSport = groepen.map((g) => ({ g, l: goed.filter((a) => a.d.startsWith(String(jaar)) && groepVan(a) === g) })).filter((x) => x.l.length).sort((a, b) => som(b.l, MAAT.t.van) - som(a.l, MAAT.t.van));

  // Gewicht: gemiddelde per maand, vanaf de eerste weging
  const g = Object.entries(state.gewicht).sort(([a], [b]) => (a < b ? -1 : 1));
  let gew = '';
  if (g.length > 1) {
    const ym = []; for (let j = +g[0][0].slice(0, 4), m = +g[0][0].slice(5, 7), eind = g.at(-1)[0].slice(0, 7); ; m === 12 ? (j++, m = 1) : m++) { const s = `${j}-${String(m).padStart(2, '0')}`; if (s > eind) break; ym.push(s); }
    const punten = ym.map((s) => { const w = g.filter(([d]) => d.startsWith(s)).map(([, v]) => v), v = w.length ? som(w, (x) => x) / w.length : null; const naam = `${MND_VOL[+s.slice(5) - 1]} ${s.slice(0, 4)}`; return { v, label: naam, tip: v == null ? `${naam}: niet gewogen` : `${naam}: ${nf(v, 1)} kg` }; });
    // Maanden zonder weging overslaan, zodat de lijn doorloopt
    const gewogen = punten.map((p, i) => ({ ...p, ym: ym[i] })).filter((p) => p.v != null), stap = Math.max(1, Math.ceil(gewogen.length / 7));
    gew = `<div class="groot">${nf(g.at(-1)[1], 1)} kg<small>op ${datum(g.at(-1)[0])}</small></div>${gewogen.length > 1 ? lijn(gewogen, { fmt: (v) => `${nf(v, 1)} kg`, asFmt: (v) => nf(v, v % 1 ? 1 : 0), hoogte: 130, nul: false, asLabels: gewogen.map((p, i) => ({ i, label: `${MND[+p.ym.slice(5) - 1]} ${p.ym.slice(2, 4)}` })).filter((x) => x.i % stap === 0) }) : ''}`;
  }
  const knop = (attr, w, naam, aan) => `<button type="button" data-${attr}="${w}" class="${aan ? 'aan' : ''}" aria-pressed="${aan}">${naam}</button>`;

  return `<header class="kop"><p class="sub">${state.status?.bijgewerkt ? `bijgewerkt op ${datum(state.status.bijgewerkt)}` : ''}${state.status?.over ? ` · nog ${state.status.over} activiteiten in detail op te halen` : ''}</p><h1>Sport ${jaar}</h1></header>
    <div class="jaren" role="group" aria-label="Jaar">${jaren.map((j) => knop('jaar', j, j, j === jaar)).join('')}</div>
    <div class="jaren" role="group" aria-label="Sport">${knop('groep', '', 'Alles', !state.groep)}${groepen.map((k) => knop('groep', k, GROEP[k].naam, state.groep === k)).join('')}</div>
    <div class="jaren" role="group" aria-label="Wat">${Object.entries(MAAT).map(([k, m]) => knop('maat', k, m.naam, state.maat === k)).join('')}</div>
    ${tegels([
      { label: 'Afstand', waarde: MAAT.km.fmt(som(y, MAAT.km.van)), detail: verschil(MAAT.km.van, MAAT.km.fmt), kleur: '#338ced', hoofd: true },
      { label: 'Tijd', waarde: MAAT.t.fmt(som(y, MAAT.t.van)), detail: verschil(MAAT.t.van, MAAT.t.fmt) },
      { label: 'Hoogtemeters', waarde: MAAT.h.fmt(som(y, MAAT.h.van)), detail: verschil(MAAT.h.van, MAAT.h.fmt) },
      { label: 'Activiteiten', waarde: nf(y.length), detail: vorig.length ? `${nf(vorig.length)} in ${jaar - 1}${lopend ? ', zelfde periode' : ''}` : '' },
    ])}
    ${raster(
      kaart('Per maand', kolommen(MND, reeksen(maanden), { fmt: M.fmt, asFmt: M.as, tipKop: MND_VOL.map((m) => `${m} ${jaar}`), tipExtra: maanden.map(aantal), topLabel: maanden.map((l) => kort(som(l, M.van))) }), { breed: true, sub: M.naam.toLowerCase() }),
      kaart(`${jaar} tegen vorige jaren`, balken([...jaren].reverse().slice(0, 10).map((j) => ({ label: String(j), gedimd: j !== jaar, waarden: { v: som(tm(J(j)), M.van) } })), [{ k: 'v', naam: `${M.naam}${lopend ? ' tot en met vandaag' : ' hele jaar'}`, kleur: state.groep ? GROEP[state.groep].kleur : '#338ced' }], { fmt: M.fmt })),
      kaart('Per jaar', kolommen(jaren.map((j) => (innerWidth < 700 && jaren.length > 8 ? `'${String(j).slice(2)}` : String(j))), reeksen(perJaar), { fmt: M.fmt, asFmt: M.as, tipKop: jaren.map(String), tipExtra: perJaar.map(aantal), topLabel: jaren.length <= 12 ? perJaar.map((l) => kort(som(l, M.van))) : null }) + (zonder ? `<p class="noot">${zonder} ${zonder === 1 ? 'activiteit heeft' : 'activiteiten hebben'} geen juiste datum en ${zonder === 1 ? 'telt' : 'tellen'} hier niet mee.</p>` : ''), { sub: M.naam.toLowerCase() }),
      kaart(`Activiteiten in ${jaar}`, `<div class="scroll"><table class="tabel act"><thead><tr><th>Datum</th><th>Naam</th><th>km</th><th>Tijd</th><th>km/u</th><th>bpm</th></tr></thead><tbody>${rijen.map((a) => `<tr data-href="#/sport/${a.id}"><th>${+a.d.slice(8, 10)} ${MND[+a.d.slice(5, 7) - 1]}</th><td><i class="stip" style="background:${GROEP[groepVan(a)].kleur}"></i><a href="#/sport/${a.id}">${esc(a.n ?? GROEP[groepVan(a)].naam)}</a></td><td>${a.km ? nf(a.km, 1) : ''}</td><td>${duur(a.t)}</td><td>${a.km && a.v ? nf(a.v, 1) : ''}</td><td>${a.hr ?? ''}</td></tr>`).join('')}</tbody></table></div>
        ${bladen > 1 ? `<div class="bladeren"><button type="button" class="knop" data-blad="${blad - 1}"${blad ? '' : ' disabled'}>Nieuwer</button><span>${blad + 1} van ${bladen}</span><button type="button" class="knop" data-blad="${blad + 1}"${blad < bladen - 1 ? '' : ' disabled'}>Ouder</button></div>` : ''}${wegLijst}${state.melding ? `<p class="slecht">${esc(state.melding)}</p>` : ''}`, { breed: true, sub: `${aantal(y)} · <a href="#/sport/activiteiten">zoeken en filteren</a>` }),
      kaart('Per sport', `<table class="lijst">${perSport.map(({ g: k, l }) => `<tr><th><i class="stip" style="background:${GROEP[k].kleur}"></i>${GROEP[k].naam}<small>${aantal(l)}</small></th><td>${som(l, MAAT.km.van) ? `${MAAT.km.fmt(som(l, MAAT.km.van))} · ` : ''}${MAAT.t.fmt(som(l, MAAT.t.van))}</td></tr>`).join('')}</table>`, { sub: String(jaar) }),
      kaart('Gewicht', gew, { sub: 'gemiddelde per maand' }),
    )}`;
}

async function toonActiviteit(id) {
  const a = state.lijst.find((x) => String(x.id) === id);
  if (!a) { $view.innerHTML = '<p class="noot">Deze activiteit bestaat niet. <a href="#/sport">Terug</a></p>'; return; }
  if (!state.details.has(id)) {
    $view.innerHTML = '<p class="laden">Laden…</p>';
    try { state.details.set(id, await store.detail(state.user, id)); } catch (e) { $view.innerHTML = `<p class="laden">Laden mislukt: ${esc(e.message)}</p>`; return; }
    if (location.hash !== `#/sport/${id}`) return;
  }
  activiteit($view, a, state.details.get(id), state.terug);
}

function render() {
  const m = location.hash.match(/^#\/sport(?:\/(\d+|records|activiteiten))?$/);
  if (!m) return;
  if (!state.lijst) { $view.innerHTML = `<p class="laden">${state.fout ? esc(state.fout) : 'Laden…'}</p>`; return; }
  if (/^\d/.test(m[1] ?? '')) toonActiviteit(m[1]); else {
    state.terug = location.hash;
    $view.innerHTML = !m[1] || !state.lijst.length ? overzicht() : m[1] === 'records' ? records(state) : lijstScherm(state, perBladLijst());
    // Records: de gloed achter de pagina volgt de kleur van het gekozen record
    const kleur = m[1] === 'records' && $view.querySelector('.rec.top')?.style.getPropertyValue('--tint'); if (kleur) document.body.style.setProperty('--thema', kleur);
    // Smal scherm: het gekozen jaar en de gekozen sport in beeld schuiven
    $view.querySelectorAll('.jaren').forEach((r) => { const k = r.querySelector('.aan'); if (k) r.scrollLeft = k.offsetLeft - r.offsetLeft - (r.clientWidth - k.offsetWidth) / 2; });
  }
}
$view.addEventListener('click', (e) => {
  const t = e.target.closest('button'), rij = e.target.closest('[data-href]');
  if (rij && !e.target.closest('a, button')) { location.hash = rij.dataset.href; return; }
  if (t?.dataset.verwijder) { verwijder(+t.dataset.verwijder); return; }
  if (t?.dataset.herstel) { zetWeg(state.weg.filter((i) => i !== +t.dataset.herstel)); return; }
  if (t?.dataset.toonweg) { const y = scrollY; state.toonWeg = !state.toonWeg; render(); scrollTo(0, y); return; }
  if (t?.dataset.hernoem) { hernoem(t.dataset.hernoem); return; }
  if (!t || t.closest('.act-detail')) return;
  const y = scrollY, d = t.dataset;
  if (d.sorteer) { state.f = { ...state.f, sorteer: d.sorteer, op: state.f.sorteer === d.sorteer ? !state.f.op : ['n', 'p'].includes(d.sorteer), blad: 0 }; verversLijst(); return; }
  if (d.fblad) { state.f.blad = +d.fblad; verversLijst(); const r = $view.querySelector('.res').getBoundingClientRect(); if (r.top < 0) scrollTo(0, scrollY + r.top - 12); return; }
  if (d.meer) { state.meer = !state.meer; render(); scrollTo(0, y); return; }
  if (d.wis) { state.f = { ...LEEG, sorteer: state.f.sorteer, op: state.f.op }; render(); scrollTo(0, y); return; }
  if (d.weg || d.terug) { const k = state.top; telt(k, d.weg ? [...(state.uit[k] ?? []), +d.weg] : []); return; }
  if (d.rmaat || d.rgroep || d.rjaar != null) {
    if (d.rmaat) state.rec.maat = d.rmaat; if (d.rgroep) state.rec.groep = d.rgroep; if (d.rjaar != null) state.rec.jaar = d.rjaar;
    render(); scrollTo(0, y);
    const top = $view.querySelector('.top10'), r = top?.getBoundingClientRect(); // uit beeld: ernaartoe
    if (d.rmaat && r && (r.top > innerHeight - 160 || r.bottom < 80)) top.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (t.dataset.jaar) { state.jaar = +t.dataset.jaar; state.blad = 0; } else if (t.dataset.groep != null) { state.groep = t.dataset.groep; state.blad = 0; }
  else if (t.dataset.maat) state.maat = t.dataset.maat; else if (t.dataset.blad) state.blad = +t.dataset.blad; else return;
  render(); scrollTo(0, y);
});

// Alleen het resultaat opnieuw tekenen, zodat je in een veld kunt blijven typen.
function verversLijst() { const r = $view.querySelector('.resultaat'); if (r) r.innerHTML = resultaat(state, perBladLijst()); }
$view.addEventListener('input', (e) => {
  const n = e.target.dataset?.f; if (!n) return;
  state.f[n] = e.target.value; state.f.blad = 0; verversLijst();
});

async function telt(k, lijst) {
  const oud = state.uit, y = scrollY;
  state.uit = { ...state.uit, [k]: lijst }; state.melding = ''; render(); scrollTo(0, y);
  try { await bewaarKeuzes(); } catch (e) { state.uit = oud; state.melding = `Opslaan mislukt: ${e.message}`; render(); scrollTo(0, y); }
}
async function zetWeg(weg) {
  const oud = state.weg, y = scrollY;
  Object.assign(state, { weg, melding: '' }); zichtbaar(); render(); scrollTo(0, y); gewijzigd();
  try { await bewaarKeuzes(); } catch (e) { Object.assign(state, { weg: oud, melding: `Opslaan mislukt: ${e.message}` }); zichtbaar(); render(); }
}
function verwijder(id) {
  const a = state.alle.find((x) => x.id === id);
  if (!a || !window.confirm(`"${a.n ?? GROEP[groepVan(a)].naam}" van ${datum(a.d)} verwijderen uit het dashboard?\n\nZe telt dan nergens meer mee. Bij Garmin en Strava verandert er niets. Je kunt ze terugzetten onderaan de lijst op Sport.`)) return;
  Object.assign(state, { jaar: +a.d.slice(0, 4), blad: 0 }); location.hash = state.terug; zetWeg([...state.weg, id]);
}
async function hernoem(id) {
  const a = state.lijst.find((x) => String(x.id) === id), naam = window.prompt('Naam van deze activiteit (leeg = de oorspronkelijke naam):', a.n ?? '');
  if (naam === null) return;
  const oud = state.hand, hand = { ...oud }; if (naam.trim()) hand[id] = naam.trim().slice(0, 120); else delete hand[id];
  state.hand = hand; geefNamen(); render();
  try { await bewaarKeuzes(); } catch (e) { state.hand = oud; geefNamen(); render(); $view.querySelector('h1')?.insertAdjacentHTML('afterend', `<p class="slecht">Opslaan mislukt: ${esc(e.message)}</p>`); }
}

// ---------- Inladen: namen uit het archief van Strava (centrale pagina Gegevens) ----------
export async function inlezen(bestanden) {
  const uit = []; let namen = { ...state.namen }, anders = 0, volledig = null;
  for (const f of bestanden) {
    try {
      if (isVolledig(await f.slice(0, 200).text())) {
        const l = await leesVolledig(f), goed = new Set(zonderDubbel(state.garmin, l.map((x) => x.a)).map((a) => a.id)), had = new Set(state.extra.map((a) => a.id)), erbij = l.filter((x) => goed.has(x.a.id));
        volledig = erbij; const nieuw = erbij.filter((x) => !had.has(x.a.id)).length, dubbel = l.length - erbij.length;
        uit.push({ naam: f.name, soort: 'Activiteiten van Strava', ok: erbij.length > 0, uitleg: `${nf(nieuw)} nieuwe met alle details, ${nf(erbij.reduce((s, x) => s + (x.a.km ?? 0), 0))} km${dubbel ? `. ${dubbel} overgeslagen: die staan er al via Garmin of zijn twee keer opgenomen` : ''}` });
        continue;
      }
      const s = await leesStrava(f), r = zoekNamen(state.lijst, s); let n = 0;
      for (const a of state.lijst) { const nw = r.namen[a.id]; if (nw && nw !== (namen[a.id] ?? a.g)) { namen[a.id] = nw; n++; } }
      anders += n;
      uit.push({ naam: f.name, soort: 'Namen uit Strava', ok: n > 0, uitleg: `${nf(r.gevonden)} van ${nf(s.length)} activiteiten teruggevonden, ${nf(n)} met een andere naam` });
    } catch (err) { uit.push({ naam: f.name, fout: err.message }); }
  }
  state.import = anders || volledig?.length ? { namen, anders, volledig } : null;
  return uit;
}
export async function bewaarIngelezen() {
  if (!state.import) return '';
  const { namen, anders, volledig } = state.import, uit = [];
  if (volledig?.length) {
    const id = new Set(volledig.map((x) => x.a.id)), extra = [...state.extra.filter((a) => !id.has(a.id)), ...volledig.map((x) => x.a)], r = { ...state.extraRecords, ...Object.fromEntries(volledig.map((x) => [x.a.id, x.r])) };
    await store.bewaarExtra(state.user, extra, r, volledig);
    Object.assign(state, { extra, extraRecords: r }); for (const x of volledig) state.details.delete(String(x.a.id));
    uit.push(`${nf(volledig.length)} activiteiten van Strava toegevoegd`);
  }
  if (!anders) { state.import = null; samen(); gewijzigd(); return `Sport: ${uit[0]}.`; }
  await store.bewaarKeuzes(state.user, { namen, hand: state.hand, uit: state.uit, weg: state.weg });
  Object.assign(state, { namen, import: null }); samen(); gewijzigd();
  return `Sport: ${[...uit, `${nf(anders)} namen aangepast`].join(', ')}.`;
}

// ---------- Voor de schil ----------
export const toon = render;
export const samenvatting = () => ({ klaar: !!state.lijst || !!state.fout, fout: state.fout, leeg: !state.lijst?.length });
export async function gebruiker(u) {
  Object.assign(state, { user: u, garmin: [], extra: [], extraRecords: {}, alle: [], weg: [], toonWeg: false, lijst: null, gewicht: {}, status: null, fout: null, details: new Map(), records: {}, strava: {}, namen: {}, hand: {}, uit: {}, melding: '', import: null });
  if (!u) return;
  try { const [d, k] = await Promise.all([store.laad(u), store.laadKeuzes(u)]); if (state.user === u) { Object.assign(state, d, { garmin: d.lijst.map(herstel), weg: k.weg ?? [], namen: k.namen ?? {}, hand: k.hand ?? {}, uit: k.uit ?? {} }); samen(); } }
  catch (e) { state.fout = `Sport laden mislukt: ${e.message}`; }
  render(); gewijzigd();
}
