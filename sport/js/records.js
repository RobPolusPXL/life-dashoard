// Records: toplijsten per sport en jaar. Elke regel leidt naar de activiteit.
import { kaart, raster } from '../../js/ui.js';
import { esc, nf, duur, klok, datum, GROEP, groepVan } from './basis.js';

const MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const teVoet = (g) => g === 'loop' || g === 'wandel';
const MIN_KM = { fiets: 20, binnen: 15, loop: 5, wandel: 3, zwem: 0.4 }, MAX_GEM = { fiets: 55, binnen: 60, loop: 22, wandel: 9 }, MAX_TOP = { fiets: 110, binnen: 120, loop: 35, wandel: 15 };
const tempo = (v) => `${klok(3600 / v)}/km`;
// Boven de grenzen is het een meetfout: die tellen nooit mee. r = wat de taak uit de meetpunten berekende (records.mjs):
// een topsnelheid of hartslag die maar één tel voorkomt, of een gemiddeld vermogen boven je beste 20 minuten van die rit, klopt niet.
const MAAT = {
  km: { kleur: '#338ced', naam: 'Langste afstand', van: (a) => a.km, fmt: (v) => `${nf(v, 1)} km` },
  t: { kleur: '#f2d14c', naam: 'Langste duur', van: (a) => a.t, fmt: duur },
  h: { kleur: '#84cc16', naam: 'Meeste hoogtemeters', van: (a) => a.h, fmt: (v) => `${nf(v)} m` },
  v: { kleur: '#22d3ee', naam: 'Snelste gemiddelde', van: (a, g) => (a.km >= (MIN_KM[g] ?? 0) && a.v <= (MAX_GEM[g] ?? 99) ? a.v : null), fmt: (v, g) => (teVoet(g) ? tempo(v) : `${nf(v, 1)} km/u`), noot: (g) => (MIN_KM[g] ? `vanaf ${nf(MIN_KM[g], MIN_KM[g] % 1 ? 1 : 0)} km` : '') },
  vm: { kleur: '#FF8A4C', naam: 'Hoogste topsnelheid', van: (a, g, r) => (g !== 'binnen' && a.vm <= (MAX_TOP[g] ?? 150) && !(r?.v && a.vm > r.v * 1.3) ? a.vm : null), fmt: (v) => `${nf(v, 1)} km/u` },
  hr: { kleur: '#e5575a', naam: 'Hoogste gem. hartslag', van: (a) => (a.t >= 1200 ? a.hr : null), fmt: (v) => `${nf(v)} bpm`, noot: () => 'vanaf 20 minuten' },
  hm: { kleur: '#ec4899', naam: 'Hoogste hartslag', van: (a, g, r) => (a.hm <= 205 && !(r?.h && a.hm > r.h + 8) ? a.hm : null), fmt: (v) => `${nf(v)} bpm` },
  w: { kleur: '#a855f7', naam: 'Hoogste gem. vermogen', van: (a, g, r) => (a.t >= 1200 && (!r || a.w <= (r.w?.[1200] ?? 0) * 1.03) ? a.w : null), fmt: (v) => `${nf(v)} watt`, noot: () => 'vanaf 20 minuten' },
};
const DUUR = { 5: '5 seconden', 15: '15 seconden', 30: '30 seconden', 60: '1 minuut', 300: '5 minuten', 600: '10 minuten', 1200: '20 minuten', 3600: '1 uur' };
const AFSTAND = { loop: [1, 5, 10, 21.0975], wandel: [1, 5, 10, 20], fiets: [5, 10, 20, 40, 100], binnen: [5, 10, 20, 40, 100] };
const kmNaam = (d) => (d === 21.0975 ? 'halve marathon' : `${d} km`);
function maat(k, rec) {
  if (MAAT[k]) return MAAT[k];
  const d = k.slice(2);
  return k[0] === 'P' ? { kleur: '#a855f7', naam: `Beste vermogen over ${DUUR[d]}`, van: (a) => rec[a.id]?.w?.[d], fmt: (v) => `${nf(v)} watt` }
    : { kleur: '#22d3ee', naam: `Snelste ${kmNaam(+d)}`, van: (a) => rec[a.id]?.s?.[d], fmt: klok, laag: true };
}
const maandag = (d) => { const x = new Date(`${d.slice(0, 10)}T00:00:00Z`); x.setUTCDate(x.getUTCDate() - (x.getUTCDay() + 6) % 7); return x.toISOString().slice(0, 10); };
const plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const kort = (d, jaar = true) => `${+d.slice(8, 10)} ${(d.slice(5, 7) === '03' ? 'mrt' : MND[+d.slice(5, 7) - 1].slice(0, 3))}${jaar ? ` ${d.slice(0, 4)}` : ''}`;
function reeks(data, stap) {
  const l = [...new Set(data)].sort(); let best = { n: 0 }, van = l[0], n = 0;
  l.forEach((d, i) => { if (i && plus(l[i - 1], stap) === d) n++; else { n = 1; van = d; } if (n > best.n) best = { n, van, tot: d }; });
  return best;
}

export function records(state) {
  const goed = state.lijst.filter((a) => +a.d.slice(0, 4) >= 2000), R = state.rec, rec = state.records;
  const groepen = Object.keys(GROEP).filter((g) => goed.some((a) => groepVan(a) === g)), g = groepen.includes(R.groep) ? R.groep : groepen[0];
  const jaren = [...new Set(goed.map((a) => a.d.slice(0, 4)))].sort(), jaar = jaren.includes(R.jaar) ? R.jaar : '';
  const inJaar = goed.filter((a) => !jaar || a.d.startsWith(jaar)), l = inJaar.filter((a) => groepVan(a) === g);
  const top = (k, n = 10) => { const M = maat(k, rec), weg = new Set(state.uit[k] ?? []); return l.map((a) => ({ a, v: M.van(a, g, rec[a.id]) })).filter((x) => x.v > 0 && !weg.has(x.a.id)).sort((x, y) => (M.laag ? x.v - y.v : y.v - x.v) || (x.a.d < y.a.d ? -1 : 1)).slice(0, n); };
  const soorten = Object.keys(MAAT).filter((k) => top(k, 1).length), pow = g === 'fiets' || g === 'binnen' ? Object.keys(DUUR).filter((d) => top(`P:${d}`, 1).length) : [], afst = (AFSTAND[g] ?? []).filter((d) => top(`S:${d}`, 1).length);
  const mogelijk = [...soorten, ...pow.map((d) => `P:${d}`), ...afst.map((d) => `S:${d}`)], k = mogelijk.includes(R.maat) ? R.maat : mogelijk[0];
  state.top = k;
  const knop = (attr, w, naam, aan) => `<button type="button" data-${attr}="${esc(w)}" class="${aan ? 'aan' : ''}" aria-pressed="${aan}">${naam}</button>`;
  const M = k && maat(k, rec), rijen = k ? top(k) : [], weg = l.filter((a) => (state.uit[k] ?? []).includes(a.id)).length;
  // Balk onder de naam: lengte tegenover de beste van de lijst
  const balk = (deel, kleur) => `<i class="balk"><i style="width:${Math.max(2, deel * 100).toFixed(1)}%;background:${kleur}"></i></i>`;
  const naam = (a) => esc(a.n ?? GROEP[g].naam);
  const tabel = (ks, kop, label) => { const hoog = (s) => { const [x] = top(s, 1); return s[0] === 'P' ? x.v : +s.slice(2) / x.v; }, max = Math.max(...ks.map(hoog)); return `<div class="scroll"><table class="tabel rec" data-tint style="--tint:${maat(ks[0], rec).kleur}"><thead><tr><th>${kop}</th><th>Record</th><th>Activiteit</th><th></th></tr></thead><tbody>${ks.map((s) => { const [x] = top(s, 1), m = maat(s, rec); return `<tr data-href="#/sport/${x.a.id}"><th>${label(s.slice(2))}</th><td><b style="color:${m.kleur}">${m.fmt(x.v, g)}</b></td><td><a href="#/sport/${x.a.id}">${naam(x.a)}</a><small>${kort(x.a.d)}</small>${balk(hoog(s) / max, m.kleur)}</td><td><button type="button" class="mini${s === k ? ' aan' : ''}" data-rmaat="${s}">Top 10</button></td></tr>`; }).join('')}</tbody></table></div>`; };

  // Beste periodes
  const som = (sleutel, f) => { const m = new Map(); for (const a of l) { const s = sleutel(a.d); m.set(s, (m.get(s) ?? 0) + (f(a) || 0)); } return [...m].sort((a, b) => b[1] - a[1])[0]; };
  const per = [['Dag', (d) => d.slice(0, 10), (s) => kort(s)], ['Week', maandag, (s) => `${kort(s, false)} – ${kort(plus(s, 6))}`], ['Maand', (d) => d.slice(0, 7), (s) => `${MND[+s.slice(5) - 1]} ${s.slice(0, 4)}`], ...(jaar ? [] : [['Jaar', (d) => d.slice(0, 4), (s) => s]])];
  const wat = [['km', 'Afstand', (v) => `${nf(v, v < 100 ? 1 : 0)} km`], ['t', 'Tijd', duur], ['h', 'Hoogtemeters', (v) => `${nf(v)} m`]].filter(([f]) => l.some((a) => a[f]));
  const dagen = reeks(inJaar.map((a) => a.d.slice(0, 10)), 1), weken = reeks(inJaar.map((a) => maandag(a.d)), 7);

  return `<header class="kop"><p class="sub">${GROEP[g].naam.toLowerCase()} · ${nf(l.length)} activiteiten</p><h1>Records${jaar ? ` ${jaar}` : ''}</h1></header>
    <div class="jaren" role="group" aria-label="Jaar">${knop('rjaar', '', 'Alle jaren', !jaar)}${jaren.map((j) => knop('rjaar', j, j, j === jaar)).join('')}</div>
    <div class="jaren" role="group" aria-label="Sport">${groepen.map((x) => knop('rgroep', x, GROEP[x].naam, x === g)).join('')}</div>
    ${soorten.length ? `<div class="tegels rectegels">${soorten.map((s) => { const [x] = top(s, 1); return `<button type="button" class="tegel${s === k ? ' aan' : ''}" data-rmaat="${s}" aria-pressed="${s === k}" style="--k:${MAAT[s].kleur}"><div class="tl"><i style="background:${MAAT[s].kleur}"></i>${MAAT[s].naam}</div><div class="tw">${MAAT[s].fmt(x.v, g)}</div><div class="td">${kort(x.a.d)}</div></button>`; }).join('')}</div>` : '<p class="noot">Geen activiteiten in deze keuze.</p>'}
    ${k ? raster(
      kaart(`Top 10: ${M.naam[0].toLowerCase()}${M.naam.slice(1)}`, `<div class="scroll"><table class="tabel rec top" data-tint style="--tint:${M.kleur}"><thead><tr><th>Nr.</th><th>Record</th><th>Activiteit</th><th>Datum</th><th></th></tr></thead><tbody>${rijen.map(({ a, v }, i) => `<tr data-href="#/sport/${a.id}"><th><span class="plaats p${i + 1}">${i + 1}</span></th><td><b style="color:${M.kleur}">${M.fmt(v, g)}</b></td><td><a href="#/sport/${a.id}">${naam(a)}</a><small class="smal">${kort(a.d)}</small>${balk(M.laag ? rijen[0].v / v : v / rijen[0].v, M.kleur)}</td><td>${kort(a.d)}</td><td><button type="button" class="mini" data-weg="${a.id}" title="Telt niet mee, bijvoorbeeld door een meetfout" aria-label="Telt niet mee">×</button></td></tr>`).join('')}</tbody></table></div>
        <p class="noot">× = telt niet mee in deze lijst, bijvoorbeeld door een meetfout.${weg ? ` ${weg} weggelaten. <button type="button" class="link" data-terug="1">Terugzetten</button>` : ''}</p>${state.melding ? `<p class="slecht">${esc(state.melding)}</p>` : ''}`, { breed: true, sub: M.noot?.(g) ?? '', extra: 'top10' }),
      pow.length ? kaart('Beste vermogen', tabel(pow.map((d) => `P:${d}`), 'Duur', (d) => DUUR[d])) : '',
      afst.length ? kaart('Snelste afstanden', tabel(afst.map((d) => `S:${d}`), 'Afstand', (d) => kmNaam(+d))) : '',
      kaart('Beste periodes', `<div class="periodes">${wat.map(([f, n, fmt]) => `<div><h3><i class="stip" style="background:${MAAT[f].kleur}"></i>${n}</h3><table class="lijst">${per.map(([p, s, lab]) => { const [b, v] = som(s, (a) => a[f]); return `<tr><th>${p}<small>${lab(b)}</small></th><td style="color:${MAAT[f].kleur}">${fmt(v)}</td></tr>`; }).join('')}</table></div>`).join('')}</div>`, { breed: true }),
      kaart('Langste reeks', `<table class="lijst"><tr><th>Dagen na elkaar<small>${kort(dagen.van)} – ${kort(dagen.tot)}</small></th><td style="color:#FF8A4C">${dagen.n} dagen</td></tr><tr><th>Weken na elkaar<small>${kort(weken.van)} – ${kort(plus(weken.tot, 6))}</small></th><td style="color:#FF8A4C">${weken.n} weken</td></tr></table>`, { breed: true, sub: 'alle sporten samen', extra: 'reeks' }),
    ) : ''}`;
}
