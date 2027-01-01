// Alle activiteiten: zoeken, filteren en sorteren over alle jaren heen.
import { kaart } from '../../js/ui.js';
import { esc, nf, duur, GROEP, groepVan } from './basis.js';

const MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const DAG = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
export const LEEG = { zoek: '', groep: '', jaar: '', maand: '', dag: '', van: '', tot: '', kmvan: '', kmtot: '', sorteer: 'd', op: false, blad: 0 };
const KOL = { d: ['Datum', (a) => a.d], n: ['Naam', (a) => (a.n ?? '').toLowerCase()], p: ['Plaats', (a) => (a.p ?? '').toLowerCase()], km: ['km', (a) => a.km ?? 0], t: ['Tijd', (a) => a.t ?? 0], h: ['Hoogte', (a) => a.h ?? 0], v: ['km/u', (a) => (a.km ? a.v ?? 0 : 0)], hr: ['bpm', (a) => a.hr ?? 0] };
const weekdag = (d) => (new Date(`${d.slice(0, 10)}T00:00:00Z`).getUTCDay() + 6) % 7;
const plat = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Alles waarop je kunt zoeken: naam, naam bij Garmin, plaats, sport en de datum voluit ("maandag 1 mei 2023", "1/5/2023")
const tekst = new WeakMap();
const zoekTekst = (a) => {
  const sleutel = `${a.n}`, b = tekst.get(a); if (b?.sleutel === sleutel) return b.t;
  const [j, m, d] = a.d.slice(0, 10).split('-').map(Number), t = plat([a.n, a.g, a.p, GROEP[groepVan(a)].naam, DAG[weekdag(a.d)], d, MND[m - 1], j, `${d}/${m}/${j}`, a.d.slice(0, 10)].join(' '));
  tekst.set(a, { sleutel, t }); return t;
};
const getal = (s) => { const v = parseFloat(String(s).replace(',', '.')); return Number.isFinite(v) ? v : null; };

export function gefilterd({ lijst, f }) {
  // Een los getal moet volledig kloppen: "1 mei" geeft niet ook 11 en 21 mei.
  // Een dag met zijn maand ("1 mei 2023") zoekt als één geheel in de datum.
  let vraag = plat(f.zoek), datum = null;
  vraag = vraag.replace(new RegExp(`(^|\\s)(\\d{1,2})\\s+(${MND.join('|')})(?:\\s+(\\d{4}))?(?=\\s|$)`), (_, s, d, m, j) => { datum = new RegExp(`(^|[^\\d])${+d} ${m} ${j ?? ''}`); return ' '; });
  const woorden = vraag.split(/\s+/).filter(Boolean).map((w) => (/^\d+$/.test(w) ? new RegExp(`(^|[^\\d])${w}([^\\d]|$)`) : w)), a0 = getal(f.kmvan), a1 = getal(f.kmtot);
  const uit = lijst.filter((a) => {
    const d = a.d.slice(0, 10);
    return (!f.groep || groepVan(a) === f.groep) && (!f.jaar || d.startsWith(f.jaar)) && (!f.maand || d.slice(5, 7) === f.maand) && (f.dag === '' || weekdag(d) === +f.dag)
      && (!f.van || d >= f.van) && (!f.tot || d <= f.tot) && (a0 == null || (a.km ?? 0) >= a0) && (a1 == null || (a.km ?? 0) <= a1)
      && (!datum || datum.test(zoekTekst(a))) && woorden.every((w) => (w instanceof RegExp ? w.test(zoekTekst(a)) : zoekTekst(a).includes(w)));
  });
  const w = KOL[f.sorteer][1], r = f.op ? 1 : -1;
  return uit.sort((a, b) => { const x = w(a), y = w(b); return x < y ? -r : x > y ? r : a.d < b.d ? 1 : -1; });
}

export function resultaat(state, perBlad) {
  const { f } = state, l = gefilterd(state), som = (k) => l.reduce((s, a) => s + (a[k] ?? 0), 0), bladen = Math.max(1, Math.ceil(l.length / perBlad)), blad = Math.min(f.blad, bladen - 1);
  const kort = (d) => `${+d.slice(8, 10)} ${d.slice(5, 7) === '03' ? 'mrt' : MND[+d.slice(5, 7) - 1].slice(0, 3)} ${d.slice(0, 4)}`;
  return `<p class="telling"><b>${nf(l.length)}</b> ${l.length === 1 ? 'activiteit' : 'activiteiten'}${l.length ? `<span>${nf(som('km'))} km</span><span>${duur(som('t'))}</span><span>${nf(som('h'))} hoogtemeters</span>` : ''}</p>
    ${l.length ? `<div class="scroll"><table class="tabel act alle"><thead><tr>${Object.entries(KOL).map(([k, [naam]]) => `<th aria-sort="${f.sorteer === k ? (f.op ? 'ascending' : 'descending') : 'none'}"><button type="button" data-sorteer="${k}" class="${f.sorteer === k ? 'aan' : ''}">${naam}${f.sorteer === k ? (f.op ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}</tr></thead>
      <tbody>${l.slice(blad * perBlad, (blad + 1) * perBlad).map((a) => `<tr data-href="#/sport/${a.id}"><th><i class="wkdag">${DAG[weekdag(a.d)].slice(0, 2)}</i>${kort(a.d)}</th><td><i class="stip" style="background:${GROEP[groepVan(a)].kleur}" title="${GROEP[groepVan(a)].naam}"></i><a href="#/sport/${a.id}">${esc(a.n ?? GROEP[groepVan(a)].naam)}</a></td><td>${esc(a.p ?? '')}</td><td>${a.km ? nf(a.km, 1) : ''}</td><td>${duur(a.t)}</td><td>${a.h ? `${nf(a.h)} m` : ''}</td><td>${a.km && a.v ? nf(a.v, 1) : ''}</td><td>${a.hr ?? ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="uitleg">Niets gevonden met deze filters.</p>'}
    ${bladen > 1 ? `<div class="bladeren"><button type="button" class="knop" data-fblad="${blad - 1}"${blad ? '' : ' disabled'}>Vorige</button><span>${blad + 1} van ${bladen}</span><button type="button" class="knop" data-fblad="${blad + 1}"${blad < bladen - 1 ? '' : ' disabled'}>Volgende</button></div>` : ''}`;
}

export function lijstScherm(state, perBlad) {
  const { f } = state, jaren = [...new Set(state.lijst.map((a) => a.d.slice(0, 4)))].sort().reverse(), groepen = Object.keys(GROEP).filter((g) => state.lijst.some((a) => groepVan(a) === g));
  const kies = (naam, label, opties) => `<label><span>${label}</span><select data-f="${naam}"><option value="">Alle</option>${opties.map(([w, t]) => `<option value="${w}"${f[naam] === String(w) ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const veld = (naam, label, soort, extra = '') => `<label><span>${label}</span><input data-f="${naam}" type="${soort}" value="${esc(f[naam])}" ${extra}></label>`;
  return `<header class="kop"><p class="sub">alle jaren samen</p><h1>Activiteiten</h1></header>
    ${kaart('Filteren', `<div class="velden${state.meer ? ' open-meer' : ''}">
      <label class="lang"><span>Zoeken</span><input data-f="zoek" type="search" value="${esc(f.zoek)}" placeholder="naam, plaats of datum, bv. 1 mei 2023" autocomplete="off"></label>
      ${veld('van', 'Van', 'date')}${veld('tot', 'Tot en met', 'date')}
      ${kies('jaar', 'Jaar', jaren.map((j) => [j, j]))}${kies('maand', 'Maand', MND.map((m, i) => [String(i + 1).padStart(2, '0'), m]))}
      ${kies('dag', 'Weekdag', DAG.map((d, i) => [i, d]))}${kies('groep', 'Sport', groepen.map((g) => [g, GROEP[g].naam]))}
      ${veld('kmvan', 'Minstens km', 'text', 'inputmode="decimal"')}${veld('kmtot', 'Hoogstens km', 'text', 'inputmode="decimal"')}
      <button type="button" class="knop meer" data-meer="1">${state.meer ? 'Minder filters' : 'Meer filters'}</button>
      <button type="button" class="knop" data-wis="1">Filters wissen</button></div>`, { breed: true, extra: 'filters' })}
    ${kaart('Resultaat', `<div class="resultaat">${resultaat(state, perBlad)}</div>`, { breed: true, sub: 'klik op een kolom om te sorteren', extra: 'res' })}`;
}
