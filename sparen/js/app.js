// Sparen: de "spaarweg" van de spaarrekening, in dezelfde stijl als Verbruik en Loon.
import * as store from './store.js';
import { gewijzigd } from '../../js/kern.js';
import { leesCsv, voegSamen } from './lezen.js';
import { tegels, kaart, raster } from '../../js/ui.js';
import { lijn, legende, ticks } from '../../js/charts.js';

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
const saldoEinde = (lijst, ym) => lijst.findLast((x) => x.datum.slice(0, 7) <= ym)?.saldo ?? 0;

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

function saldoLijn(lijst, maanden, hoogte, asLabels) {
  const eerste = lijst[0].datum.slice(0, 7), laatste = lijst.at(-1).datum.slice(0, 7);
  return lijn(maanden.map((ym) => {
    const v = ym < eerste || ym > laatste ? null : saldoEinde(lijst, ym);
    return { label: maandKort(ym), v, tip: v == null ? `${maandKort(ym)}: geen gegevens` : `${ym === laatste ? lang(lijst.at(-1).datum) : `Einde ${maandKort(ym)}`}\nSaldo: ${eur(v)}` };
  }), { fmt: eur, asFmt: (v) => eur(v, 0), hoogte, kleur: K.saldo, asLabels });
}

function spaarweg() {
  const lijst = state.lijst;
  if (!lijst.length) return `<section class="leeg"><h2>Nog geen spaargegevens</h2><p>Laad de verrichtingen van je spaarrekening in (CSV).</p><a class="knop primair" href="#/sparen/gegevens">Gegevens inladen</a></section>`;
  const nu = periode(lijst), l = lijst.at(-1), start = nu[0]?.datum;
  const sinds = start ? `sinds ${maandKort(start)}` : '';
  const gestort = som(nu, isIn), uit = -som(nu, isUit), rente = som(nu, isRente);
  const jaren = [...new Set(lijst.map((x) => x.datum.slice(0, 4)))];
  const J = jaren.map((j) => {
    const r = lijst.filter((x) => x.datum.startsWith(j));
    return { j, r, begin: lijst.findLast((x) => x.datum < `${j}-01-01`)?.saldo ?? 0, in: som(r, isIn), uit: som(r, isUit), rente: som(r, isRente), eind: r.at(-1).saldo };
  });
  const y = J.find((x) => x.j === state.jaar) ?? J.at(-1);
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

  return `<header class="kop"><p class="sub">saldo op ${lang(l.datum)}</p><h1>Onze spaarweg</h1></header>
    ${tegels([
      { label: 'Saldo', waarde: eur(l.saldo), kleur: K.saldo, hoofd: true, detail: `${plus(l.saldo - J.at(-1).begin)} in ${J.at(-1).j}` },
      { label: 'Gespaard', waarde: eur(gestort, 0), kleur: K.in, detail: `${nu.filter(isIn).length} stortingen ${sinds}` },
      { label: 'Opgenomen', waarde: eur(uit, 0), kleur: K.uit, detail: `${nu.filter(isUit).length} opnames ${sinds}` },
      { label: 'Rente ontvangen', waarde: eur(rente), kleur: K.rente, detail: `netto ${sinds}` },
    ])}
    ${raster(
      kaart('Saldo', saldoLijn(lijst, alle, 220, alle.map((ym, i) => ({ ym, i })).filter((x) => x.ym.endsWith('-01')).map((x) => ({ i: x.i, label: x.ym.slice(0, 4) }))), { breed: true, sub: 'einde van elke maand' }),
    )}
    <div class="jaren" role="group" aria-label="Jaar">${jaren.map((j) => `<button type="button" data-spaarjaar="${j}" class="${j === y.j ? 'aan' : ''}" aria-pressed="${j === y.j}">${j}</button>`).join('')}</div>
    ${raster(
      kaart(`Saldo in ${y.j}`, saldoLijn(lijst, jaarMaanden, 170, MND.map((m, i) => ({ i, label: m })).filter((_, i) => i % 2 === 0)) + `<table class="lijst">
        <tr><th>Beginsaldo</th><td>${eur(y.begin)}</td></tr><tr><th>Gestort</th><td>${plus(y.in)}</td></tr><tr><th>Opgenomen</th><td>${eur(y.uit)}</td></tr>
        <tr><th>Rente netto</th><td>${plus(y.rente)}</td></tr><tr class="totaal"><th>Eindsaldo</th><td>${eur(y.eind)}</td></tr></table>`),
      kaart(`Gestort en opgenomen in ${y.j}`, opEnNeer(jaarMaanden.map((ym, i) => { const r = y.r.filter((x) => x.datum.startsWith(ym)); return { label: MND[i], kop: maandKort(ym), in: som(r, isIn), uit: som(r, isUit), rente: som(r, isRente) }; })) +
        `<details><summary><span>Verrichtingen van ${y.j}</span><b>${y.r.length}</b></summary><div class="scroll"><table class="tabel"><thead><tr><th>Datum</th><th>Soort</th><th>Bedrag</th><th>Saldo</th></tr></thead>
        <tbody>${[...y.r].reverse().map((x) => `<tr><th>${x.datum.split('-').reverse().join('/')}</th><td>${esc(x.soort)}</td><td>${plus(x.bedrag)}</td><td>${eur(x.saldo)}</td></tr>`).join('')}</tbody></table></div></details>`),
      mijl.length ? kaart('Mijlpalen', `<ul class="mijl">${mijl.map((m) => `<li><b>${eur(m.b, 0)}</b><span>${lang(m.x.datum)}</span><span>na ${na(m.x.datum)} maanden</span></li>`).join('')}</ul>`, { breed: true, sub: `voor het eerst boven dit bedrag, ${sinds}` }) : '',
      gestort ? kaart('Hoe het saldo is opgebouwd', w('Gespaard', 0, gestort, K.in, eur(gestort)) + w('Opgenomen', gestort - uit, uit, K.uit, eur(-uit)) + w('Rente', gestort - uit, rente, K.rente, plus(rente)) + w('Saldo nu', 0, l.saldo, K.saldo, eur(l.saldo)), { sub: sinds }) : '',
      kaart('Jaren vergeleken', opEnNeer(J.map((x) => ({ label: x.j, kop: x.j, in: x.in, uit: x.uit, rente: x.rente })))),
      kaart('Elke maand', `<div class="heat"><span></span>${MND.map((m) => `<span>${m}</span>`).join('')}${jaren.length ? maandenTussen(`${jaren[0]}-01`, `${jaren.at(-1)}-12`).filter((ym) => ym.endsWith('-01')).map((ym) => { const j = ym.slice(0, 4); return `<span>${j}</span>${MND.map((_, i) => cel(j, i)).join('')}`; }).join('') : ''}</div>
        <p class="noot">Wat er netto bijkwam of afging, rente inbegrepen. Een punt is een maand zonder verrichtingen.</p>`, { breed: true }),
    )}`;
}

function gegevens() {
  const i = state.import, l = state.lijst;
  return `<header class="kop"><p class="sub">Sparen</p><h1>Gegevens</h1></header>
    ${raster(
      kaart('Verrichtingen inladen', `<p class="uitleg">Een CSV van je spaarrekening met de kolommen datum, bedrag en saldo. Wat er al staat, komt er niet dubbel in. Rekeningnummers, namen en omschrijvingen worden niet bewaard.</p>
        <label class="knop primair">CSV kiezen<input id="spaarbestand" type="file" accept=".csv,text/csv" hidden></label>
        ${i ? `<ul class="import"><li${i.fout ? ' class="slecht"' : ''}><span>${esc(i.naam)}</span>${i.fout ? `<small>${esc(i.fout)}</small>` : `<span>${i.nieuw} nieuwe van ${i.gelezen} verrichtingen</span>${i.breuken.length ? `<small class="slecht">Het saldo sluit niet aan op ${i.breuken.slice(0, 5).map(lang).join(', ')}. Er ontbreken verrichtingen.</small>` : ''}`}</li></ul>
          ${i.nieuw ? '<button type="button" class="knop primair" id="spaaropslaan">Opslaan</button>' : ''}` : ''}
        ${state.melding ? `<p class="melding">${esc(state.melding)}</p>` : ''}`),
      kaart('Opgeslagen', `<p class="uitleg">${l.length ? `${l.length} verrichtingen, ${lang(l[0].datum)} – ${lang(l.at(-1).datum)}.` : 'Nog niets opgeslagen.'}</p>
        ${l.length ? '<button type="button" class="knop" id="spaarwissen">Spaargegevens verwijderen</button>' : ''}`),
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
  else if (t.id === 'spaaropslaan') {
    t.disabled = true;
    try { await store.bewaar(state.user, state.import.lijst); state.lijst = state.import.lijst; state.melding = `${state.import.nieuw} verrichtingen opgeslagen.`; state.import = null; gewijzigd(); }
    catch (err) { state.melding = 'Opslaan mislukt: ' + err.message; }
    render();
  } else if (t.id === 'spaarwissen') {
    if (!window.confirm('Al je spaargegevens in deze app worden definitief verwijderd. Doorgaan?')) return;
    try { await store.verwijder(state.user); state.lijst = []; state.melding = 'Verwijderd.'; gewijzigd(); }
    catch (err) { state.melding = 'Verwijderen mislukt: ' + err.message; }
    render();
  }
});
$view.addEventListener('change', async (e) => {
  if (e.target.id !== 'spaarbestand' || !e.target.files[0]) return;
  const f = e.target.files[0];
  state.melding = null;
  try { const n = leesCsv(await f.text()); state.import = { naam: f.name, gelezen: n.length, ...voegSamen(state.lijst, n) }; }
  catch (err) { state.import = { naam: f.name, fout: err.message }; }
  render();
});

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
