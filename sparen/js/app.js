// Sparen: de "spaarweg" van de spaarrekening, in dezelfde stijl als Verbruik en Loon.
import * as store from './store.js';
import { gewijzigd } from '../../js/kern.js';
import { leesCsv, voegSamen } from './lezen.js';
import { kaart, raster } from '../../js/ui.js';
import { legende, ticks } from '../../js/charts.js';

const K = { saldo: '#338ced', in: '#12a594', uit: '#e5575a', rente: '#9085e9' };
const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const nf = (d) => new Intl.NumberFormat('nl-BE', { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = (v, d = 2) => `${v < 0 ? '− ' : ''}€ ${nf(d).format(Math.abs(v))}`;
const plus = (v, d = 2) => (v > 0 ? '+ ' : '') + eur(v, d);
const lang = (s) => new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(s));
const maandKort = (ym) => `${MND[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const som = (l, f = () => true) => Math.round(l.filter(f).reduce((a, x) => a + x.bedrag, 0) * 100) / 100;
const isIn = (x) => x.soort === 'Automatisch sparen' || x.soort === 'Eigen storting';
const isUit = (x) => x.soort === 'Opname', isRente = (x) => x.soort === 'Rente';

const $view = document.getElementById('m-sparen');
const state = { user: null, lijst: null, fout: null, jaar: null, import: null, melding: null };

// De huidige spaarperiode: alles na de laatste keer dat de rekening leeg was.
function periode(lijst) {
  const i = lijst.findLastIndex((x) => x.saldo === 0);
  return i === lijst.length - 1 ? [] : lijst.slice(i + 1);
}
function maandenTussen(van, tot) {
  const uit = [];
  for (let j = +van.slice(0, 4), m = +van.slice(5, 7); ; m === 12 ? (j++, m = 1) : m++) {
    const ym = `${j}-${String(m).padStart(2, '0')}`;
    if (ym > tot) return uit;
    uit.push(ym);
  }
}
// Kolommen boven en onder nul: gestort en opgenomen.
function opEnNeer(kol, hoogte = 170) {
  const maxIn = Math.max(...kol.map((k) => k.in), 0), maxUit = Math.max(...kol.map((k) => -k.uit), 0);
  const t = ticks(Math.max(maxIn, maxUit)), stap = t[1];
  const boven = Math.max(stap, Math.ceil(maxIn / stap) * stap), onder = Math.ceil(maxUit / stap) * stap, bereik = boven + onder;
  const lijnen = []; for (let v = -onder; v <= boven + 1e-9; v += stap) lijnen.push(v);
  const pct = (v) => `${(v / bereik * 100).toFixed(2)}%`;
  return `<figure class="g">${legende([{ naam: 'Gestort', kleur: K.in }, { naam: 'Opgenomen', kleur: K.uit }])}
    <div class="g-vlak" style="height:${hoogte}px">${lijnen.map((v) => `<div class="g-lijn${v ? '' : ' nul'}" style="bottom:${pct(v + onder)}"><span>${eur(v, 0)}</span></div>`).join('')}
      <div class="g-kols">${kol.map((k) => `<div class="g-kol" tabindex="0" data-tip="${esc(`${k.kop}\nGestort: ${eur(k.in)}\nOpgenomen: ${eur(-k.uit)}${k.rente ? `\nRente: ${plus(k.rente)}` : ''}`)}">
        ${k.in ? `<i class="op" style="bottom:${pct(onder)};height:${pct(k.in)};background:${K.in}"></i>` : ''}${k.uit ? `<i class="neer" style="top:${pct(boven)};height:${pct(-k.uit)};background:${K.uit}"></i>` : ''}</div>`).join('')}</div></div>
    <div class="g-as">${kol.map((k) => `<span>${k.label}</span>`).join('')}</div></figure>`;
}

const ms = (d) => Date.parse(d);
// Vloeiende lijn door het echte saldo na elke dag met verrichtingen (monotone kromme: nooit boven of onder de echte waarden).
// Ligt er langer dan zes weken tussen, dan blijft ze vlak tot drie weken voor de volgende verrichting. punten: [[dag in ms, saldo]]
function vloeiend(punten, X, Y) {
  const DAG = 864e5, p = [];
  for (const [d, v] of punten) {
    const l = p.at(-1);
    if (l && d <= l[0]) { l[1] = v; continue; } // zelfde dag: het laatste saldo telt
    if (l && d - l[0] > 42 * DAG && v !== l[1]) p.push([d - 21 * DAG, l[1]]);
    p.push([d, v]);
  }
  const q = p.map(([d, v]) => [X(d), Y(v)]), n = q.length, h = [], s = [];
  for (let i = 0; i < n - 1; i++) { h.push(q[i + 1][0] - q[i][0]); s.push((q[i + 1][1] - q[i][1]) / h[i]); }
  const m = q.map((_, i) => (i === 0 ? s[0] ?? 0 : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / s[i - 1] + (h[i] + 2 * h[i - 1]) / s[i])));
  const f = (x) => x.toFixed(2);
  return q.map(([x, y], i) => (i ? `C${f(q[i - 1][0] + h[i - 1] / 3)},${f(q[i - 1][1] + m[i - 1] * h[i - 1] / 3)} ${f(x - h[i - 1] / 3)},${f(y - m[i] * h[i - 1] / 3)} ${f(x)},${f(y)}` : `M${f(x)},${f(y)}`)).join('');
}
// Rente is maar een paar euro: die bepaalt de vorm van de lijn niet, anders komt er een knik bij elke uitbetaling.
const vorm = (l) => l.filter((x, i) => !isRente(x) || i === l.length - 1);
// Verloop van het saldo. Rode punten zijn opnames.
function verloop(lijst, { van, tot, begin = null, eind = null, hoogte, as, label }) {
  const X = (d) => (ms(d) - ms(van)) / (ms(tot) - ms(van)) * 100;
  const t = ticks(Math.max(begin ?? 0, ...lijst.map((x) => x.saldo))), top = t.at(-1);
  const Y = (v) => v / top * 100;
  const pt = [...(begin == null ? [] : [[ms(van), begin]]), ...vorm(lijst).map((x) => [ms(x.datum), x.saldo]), ...(eind ? [[ms(eind), lijst.at(-1).saldo]] : [])];
  const pad = vloeiend(pt, (d) => (d - ms(van)) / (ms(tot) - ms(van)) * 1000, (v) => 100 - Y(v)), x0 = (pt[0][0] - ms(van)) / (ms(tot) - ms(van)) * 1000;
  const dagen = [...new Set(lijst.map((x) => x.datum))].map((d) => ({ d, r: lijst.filter((x) => x.datum === d) }));
  const mid = dagen.map((x, i) => (i ? (X(dagen[i - 1].d) + X(x.d)) / 2 : 0)).concat(100);
  const l = lijst.at(-1);
  return `<figure class="g" role="img" aria-label="${esc(label)}"><div class="g-vlak" style="height:${hoogte}px">
    ${t.map((v) => `<div class="g-lijn" style="bottom:${Y(v).toFixed(2)}%"><span>${eur(v, 0)}</span></div>`).join('')}
    <svg class="g-svg" viewBox="0 0 1000 100" preserveAspectRatio="none"><path d="${pad}V100H${x0.toFixed(1)}Z" fill="${K.saldo}" fill-opacity=".14"/>
      <path d="${pad}" fill="none" stroke="${K.saldo}" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
    ${lijst.filter(isUit).map((x) => `<i class="punt uit" style="left:${X(x.datum).toFixed(2)}%;bottom:${Y(x.saldo).toFixed(2)}%"></i>`).join('')}
    <i class="punt nu" style="left:${X(l.datum).toFixed(2)}%;bottom:${Y(l.saldo).toFixed(2)}%"></i>
    ${dagen.map(({ d, r }, i) => `<div class="vak" style="left:${mid[i].toFixed(2)}%;width:${(mid[i + 1] - mid[i]).toFixed(2)}%;--x:${((X(d) - mid[i]) / (mid[i + 1] - mid[i]) * 100).toFixed(1)}%" data-tip="${esc(`${lang(d)}\n${r.map((x) => `${x.soort}: ${plus(x.bedrag)}`).join('\n')}\nSaldo: ${eur(r.at(-1).saldo)}`)}"></div>`).join('')}
  </div><div class="g-as vrij">${as.map(([d, s]) => `<span style="left:${X(d).toFixed(2)}%">${s}</span>`).join('')}</div></figure>`;
}
// Klein verloop in een jaarvakje; alle vakjes hebben dezelfde schaal.
function vonk(j, top) {
  const van = ms(`${j.j}-01-01`), tot = ms(`${j.j}-12-31`);
  const pad = vloeiend([[van, j.begin], ...vorm(j.r).map((x) => [ms(x.datum), x.saldo]), [tot, j.eind]], (d) => (d - van) / (tot - van) * 200, (v) => 50 - v / top * 47);
  return `<svg viewBox="0 0 200 52" preserveAspectRatio="none" aria-hidden="true"><path d="${pad}V51H0Z" fill="${K.saldo}" fill-opacity=".18"/><path d="${pad}" fill="none" stroke="#7db8ff" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}

function spaarweg() {
  const lijst = state.lijst;
  if (!lijst.length) return `<section class="leeg"><h2>Nog geen spaargegevens</h2><p>Laad de verrichtingen van je spaarrekening in (CSV).</p><a class="knop primair" href="#/gegevens">Gegevens inladen</a></section>`;
  const nu = periode(lijst), l = lijst.at(-1), start = nu[0]?.datum;
  const sinds = start ? `sinds ${maandKort(start)}` : '';
  const gestort = som(nu, isIn), uit = -som(nu, isUit), rente = som(nu, isRente);
  const jaren = [...new Set(lijst.map((x) => x.datum.slice(0, 4)))];
  const J = jaren.map((j) => {
    const r = lijst.filter((x) => x.datum.startsWith(j));
    return { j, r, begin: lijst.findLast((x) => x.datum < `${j}-01-01`)?.saldo ?? 0, in: som(r, isIn), uit: som(r, isUit), rente: som(r, isRente), eind: r.at(-1).saldo };
  });
  const y = J.find((x) => x.j === state.jaar) ?? J.at(-1);
  const top = Math.max(...lijst.map((x) => x.saldo));
  const leeg = lijst.findLast((x) => x.saldo === 0), vast = nu.filter((x) => x.soort === 'Automatisch sparen');
  const elkeMaand = vast.length > 1 && vast.every((x) => x.bedrag === vast[0].bedrag) && new Set(vast.map((x) => x.datum.slice(0, 7))).size === maandenTussen(start.slice(0, 7), l.datum.slice(0, 7)).length;
  const maandVol = (d) => new Intl.DateTimeFormat('nl-BE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d));
  const alle = maandenTussen(lijst[0].datum.slice(0, 7), l.datum.slice(0, 7));
  const jaarMaanden = MND.map((_, i) => `${y.j}-${String(i + 1).padStart(2, '0')}`);
  const mijl = [5000, 10000, 15000, 20000, 25000, 30000, 40000, 50000, 75000, 100000].map((b) => ({ b, x: nu.find((r) => r.saldo >= b) })).filter((m) => m.x);
  const na = (d) => (+d.slice(0, 4) - +start.slice(0, 4)) * 12 + +d.slice(5, 7) - +start.slice(5, 7);
  const netto = new Map(alle.map((ym) => { const r = lijst.filter((x) => x.datum.startsWith(ym)); return [ym, r.length ? som(r) : null]; }));
  const mx = Math.max(...[...netto.values()].map((v) => Math.abs(v ?? 0)), 1);
  const cel = (j, i) => {
    const ym = `${j}-${String(i + 1).padStart(2, '0')}`;
    if (!netto.has(ym)) return '<span></span>';
    const v = netto.get(ym), q = Math.abs(v ?? 0);
    const t = v == null ? '·' : `${v < 0 ? '−' : v > 0 ? '+' : ''}${q >= 1000 ? `${nf(q % 1000 < 50 || q % 1000 > 950 ? 0 : 1).format(q / 1000)}k` : nf(0).format(q)}`;
    return `<span class="cel" data-tip="${esc(`${maandKort(ym)}\n${v == null ? 'Geen verrichtingen' : plus(v)}`)}"${v ? ` style="background:color-mix(in srgb, ${v < 0 ? K.uit : K.in} ${Math.round(22 + 58 * Math.sqrt(q / mx))}%, transparent)"` : ''}>${t}</span>`;
  };
  const w = (naam, links, breed, kleur, tekst) => `<div class="opb"><span>${naam}</span><i><u style="left:${links / gestort * 100}%;width:${breed / gestort * 100}%;background:${kleur}"></u></i><b>${tekst}</b></div>`;

  const stip = (k) => `<i style="background:${k}"></i>`;
  const kpi = (naam, k, waarde, uitleg) => `<div class="kaart kpi"><div class="tl">${stip(k)}${naam}</div><div class="tw">${waarde}</div><div class="td">${uitleg}</div></div>`;
  const vorig = J.at(-2);
  const jaarGrens = `${+y.j + 1}-01-01`, lopend = y === J.at(-1);

  return `<header class="kop"><h1>Onze spaarweg</h1>
      <p class="sub">${leeg ? `In ${maandVol(leeg.datum)} was de spaarrekening leeg. ` : ''}${elkeMaand ? `Sinds ${maandVol(start)} gaat er elke maand ${eur(vast[0].bedrag, 0)} naartoe.` : ''}</p></header>
    <div class="held">
      <section class="kaart" data-id="saldo"><div class="tl">${stip(K.saldo)}Saldo op ${lang(l.datum)}</div><div class="saldo">${eur(l.saldo)}</div>
        ${vorig ? `<div class="groei"><b>${plus(l.saldo - vorig.eind)}</b> sinds eind ${vorig.j}</div>` : ''}
        ${legende([{ naam: 'Saldo', kleur: K.saldo }, { naam: 'Opname', kleur: K.uit }])}
        ${verloop(lijst, { van: `${alle[0]}-01`, tot: `${+J.at(-1).j + 1}-01-01`, hoogte: 230, label: `Saldo van ${lang(lijst[0].datum)} tot ${lang(l.datum)}, nu ${eur(l.saldo)}`, as: jaren.filter((j) => `${j}-01` >= alle[0]).map((j) => [`${j}-01-01`, `jan ${j}`]) })}</section>
      <div class="held-zij">
        ${kpi('Gespaard', K.in, eur(gestort), `${nu.filter(isIn).length} stortingen ${sinds}`)}
        ${kpi('Opgenomen', K.uit, eur(uit), `${nu.filter(isUit).length} opnames ${sinds}`)}
        ${kpi('Rente ontvangen', K.rente, eur(rente), `netto ${sinds}`)}
      </div>
    </div>
    <h2 class="tussen">Per jaar</h2>
    <div class="jaarvakken" role="group" aria-label="Kies een jaar">${J.map((x) => `<button type="button" class="kaart" data-spaarjaar="${x.j}" aria-pressed="${x === y}">
      <span class="jr"><b>${x.j}</b><small class="${x.eind < x.begin ? 'min' : 'plus'}">${plus(x.eind - x.begin, 0)}</small></span>${vonk(x, top)}
      <span class="r">Ingelegd<b>${plus(x.in, 0)}</b></span><span class="r">Opgenomen<b>${eur(x.uit, 0)}</b></span><span class="r">Eindsaldo<b>${eur(x.eind, 0)}</b></span></button>`).join('')}</div>
    <section class="kaart"><div class="kaart-kop"><h2>Jaaroverzicht ${y.j}</h2></div>
      <div class="stappen5">${[['Beginsaldo', eur(y.begin), K.saldo], ['Ingelegd', plus(y.in), K.in], ['Opgenomen', eur(y.uit), K.uit], ['Rente netto', plus(y.rente), K.rente], ['Eindsaldo', eur(y.eind), K.saldo]].map(([n, v, k]) => `<div><span class="tl">${stip(k)}${n}</span><b>${v}</b></div>`).join('')}</div>
      <div class="twee"><div><h3>Saldo doorheen het jaar</h3>${verloop(y.r, { van: `${y.j}-01-01`, tot: jaarGrens, begin: y.begin, eind: lopend ? null : `${y.j}-12-31`, hoogte: 190, label: `Saldo in ${y.j}: van ${eur(y.begin)} naar ${eur(y.eind)}`, as: jaarMaanden.map((ym, i) => [`${ym}-15`, MND[i]]) })}</div>
        <div><h3>Gestort en opgenomen per maand</h3>${opEnNeer(jaarMaanden.map((ym, i) => { const r = y.r.filter((x) => x.datum.startsWith(ym)); return { label: MND[i], kop: maandKort(ym), in: som(r, isIn), uit: som(r, isUit), rente: som(r, isRente) }; }))}</div></div>
      <details><summary><span>Verrichtingen van ${y.j}</span><b>${y.r.length}</b></summary><div class="scroll"><table class="tabel"><thead><tr><th>Datum</th><th>Soort</th><th>Bedrag</th><th>Saldo</th></tr></thead>
        <tbody>${[...y.r].reverse().map((x) => `<tr><th>${x.datum.split('-').reverse().join('/')}</th><td>${esc(x.soort)}</td><td>${plus(x.bedrag)}</td><td>${eur(x.saldo)}</td></tr>`).join('')}</tbody></table></div></details></section>
    <h2 class="tussen">De hele weg</h2>
    ${raster(
      mijl.length ? kaart('Mijlpalen', `<ul class="mijl">${mijl.map((m) => `<li><b>${eur(m.b, 0)}</b><span>${lang(m.x.datum)}</span><span>na ${na(m.x.datum)} maanden</span></li>`).join('')}</ul>`, { breed: true, sub: `voor het eerst boven dit bedrag, ${sinds}` }) : '',
      gestort ? kaart('Hoe het saldo is opgebouwd', w('Gespaard', 0, gestort, K.in, eur(gestort)) + w('Opgenomen', gestort - uit, uit, K.uit, eur(-uit)) + w('Rente', gestort - uit, rente, K.rente, plus(rente)) + w('Saldo nu', 0, l.saldo, K.saldo, eur(l.saldo)), { sub: sinds }) : '',
      kaart('Jaren vergeleken', opEnNeer(J.map((x) => ({ label: x.j, kop: x.j, in: x.in, uit: x.uit, rente: x.rente })))),
      kaart('Elke maand', `<div class="heat"><span></span>${MND.map((m) => `<span>${m}</span>`).join('')}${jaren.length ? maandenTussen(`${jaren[0]}-01`, `${jaren.at(-1)}-12`).filter((ym) => ym.endsWith('-01')).map((ym) => { const j = ym.slice(0, 4); return `<span>${j}</span>${MND.map((_, i) => cel(j, i)).join('')}`; }).join('') : ''}</div>
        <p class="noot">Wat er netto bijkwam of afging, rente inbegrepen. Een punt is een maand zonder verrichtingen.</p>`, { breed: true }),
    )}`;
}

function gegevens() {
  const l = state.lijst;
  return `<header class="kop"><p class="sub">Sparen</p><h1>Gegevens Sparen</h1></header>
    ${raster(
      kaart('Opgeslagen', `<p class="uitleg">${l.length ? `${l.length} verrichtingen, ${lang(l[0].datum)} – ${lang(l.at(-1).datum)}.` : 'Nog niets opgeslagen.'}</p>
        ${l.length ? '<button type="button" class="knop" id="spaarwissen">Spaargegevens verwijderen</button>' : ''}
        ${state.melding ? `<p class="melding">${esc(state.melding)}</p>` : ''}`),
    )}`;
}

function render() {
  if (!/^#\/sparen(\/|$)/.test(location.hash)) return;
  if (!state.lijst) { $view.innerHTML = `<p class="laden">${state.fout ? esc(state.fout) : 'Laden…'}</p>`; return; }
  $view.innerHTML = location.hash === '#/sparen/gegevens' ? gegevens() : spaarweg();
}

$view.addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.spaarjaar) { const y = scrollY; state.jaar = t.dataset.spaarjaar; render(); scrollTo(0, y); }
  else if (t.id === 'spaarwissen') {
    if (!window.confirm('Al je spaargegevens in deze app worden definitief verwijderd. Doorgaan?')) return;
    try { await store.verwijder(state.user); state.lijst = []; state.melding = 'Verwijderd.'; gewijzigd(); }
    catch (err) { state.melding = 'Verwijderen mislukt: ' + err.message; }
    render();
  }
});
// ---------- Inladen (centrale pagina Gegevens) ----------
export const herkent = (tekst) => { const k = tekst.slice(0, 2000).split(/\r?\n/)[0]; return /datum/i.test(k) && /bedrag/i.test(k) && /saldo/i.test(k); };
export async function inlezen(bestanden) {
  // Meerdere bestanden na elkaar samenvoegen; wat er al staat, komt er niet dubbel in.
  let lijst = state.lijst, nieuw = 0;
  const uit = [];
  for (const f of bestanden) {
    try {
      const gelezen = leesCsv(await f.text()), r = voegSamen(lijst, gelezen);
      lijst = r.lijst; nieuw += r.nieuw;
      uit.push({ naam: f.name, soort: 'Sparen', ok: r.nieuw > 0, uitleg: `${r.nieuw} nieuwe van ${gelezen.length} ${gelezen.length === 1 ? 'verrichting' : 'verrichtingen'}`,
        let_op: r.breuken.length ? `Het saldo sluit niet aan op ${r.breuken.slice(0, 5).map(lang).join(', ')}. Er ontbreken verrichtingen.` : '' });
    } catch (err) { uit.push({ naam: f.name, fout: err.message }); }
  }
  state.import = nieuw ? { lijst, nieuw } : null;
  return uit;
}
export async function bewaarIngelezen() {
  if (!state.import) return null;
  const { lijst, nieuw } = state.import;
  await store.bewaar(state.user, lijst);
  state.lijst = lijst; state.import = null; gewijzigd();
  return `Sparen: ${nieuw} ${nieuw === 1 ? 'verrichting' : 'verrichtingen'} opgeslagen.`;
}

// ---------- Voor de schil ----------
export const toon = () => render();

export async function gebruiker(u) {
  Object.assign(state, { user: u, lijst: null, fout: null, import: null, melding: null, jaar: null });
  if (!u) return;
  try { state.lijst = await store.laad(u); } catch (err) { state.fout = 'Gegevens laden mislukt: ' + err.message; }
  render(); gewijzigd();
}

export function samenvatting() {
  if (!state.lijst) return { klaar: !!state.fout, fout: state.fout };
  if (!state.lijst.length) return { klaar: true, leeg: true };
  const l = state.lijst.at(-1);
  return { klaar: true, saldo: l.saldo, datum: lang(l.datum) };
}
