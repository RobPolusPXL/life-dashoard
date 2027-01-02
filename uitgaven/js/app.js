// Uitgaven: abonnementen en uitgaven per categorie, uit de afschriften van de kredietkaart.
import * as store from './store.js';
import { leesAfschrift, voegSamen, verwerk, CAT, catVan } from './lezen.js';
import { leesItems } from '../../loon/js/loonfiche.js';
import { gewijzigd } from '../../js/kern.js';
import { kaart, raster, tegels } from '../../js/ui.js';
import { kolommen, KLEUR } from '../../js/charts.js';

const $view = document.getElementById('m-uitgaven');
const state = { user: null, lijst: null, fout: null, jaar: null, cat: '', blad: 0, import: null, koppel: {}, melding: '' };
const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const MND_VOL = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (d) => new Intl.NumberFormat('nl-BE', { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = (v) => `€ ${nf(2).format(v)}`, eur0 = (v) => `€ ${nf(0).format(v)}`;
const lang = (d) => `${+d.slice(8)} ${MND_VOL[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`, kort = (d) => `${+d.slice(8)} ${MND[+d.slice(5, 7) - 1]}`;
const som = (l, f = (x) => x.netto) => l.reduce((a, x) => a + f(x), 0);
const RITME = { maand: 'per maand', kwartaal: 'per kwartaal', halfjaar: 'per half jaar', jaar: 'per jaar' };
// Op 34 inch (proef) staat de lijst in een eigen kolom en is er plaats voor meer rijen.
const breed = matchMedia('(min-width:1900px) and (min-aspect-ratio:19/10)'), perBlad = () => (breed.matches && new URLSearchParams(location.search).has('proef') ? 22 : 10);

function scherm() {
  if (!state.lijst.length) return '<section class="leeg"><h2>Nog geen uitgaven</h2><p>Lees het afschrift van je KBC-Kredietkaart (PDF) in om je abonnementen en uitgaven te zien.</p><a class="knop primair" href="#/gegevens">Afschrift inlezen</a></section>';
  const PER_BLAD = perBlad();
  const { uitgaven, abos } = verwerk(state.lijst, state.koppel), jaren = [...new Set(uitgaven.map((x) => x.d.slice(0, 4)))].sort();
  const jaar = jaren.includes(state.jaar) ? state.jaar : jaren.at(-1), y = uitgaven.filter((x) => x.d.startsWith(jaar)), eind = uitgaven.at(-1).d;
  const totaal = som(y), abo = som(y.filter((x) => x.cat === 'abo'));
  const cats = [...new Set([...Object.keys(CAT).filter((k) => k !== 'andere'), ...Object.values(state.koppel), 'andere'])];
  const perCat = cats.map((k) => ({ k, v: som(y.filter((x) => x.cat === k)) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v), hoog = perCat[0]?.v || 1;
  const reeks = (delen) => [{ naam: 'Abonnementen', kleur: CAT.abo.kleur, waarden: delen.map((l) => som(l.filter((x) => x.cat === 'abo'))) }, { naam: 'Andere uitgaven', kleur: KLEUR.enkel, waarden: delen.map((l) => som(l.filter((x) => x.cat !== 'abo'))) }];
  const maanden = MND.map((_, i) => y.filter((x) => +x.d.slice(5, 7) === i + 1)), perJaar = jaren.map((j) => uitgaven.filter((x) => x.d.startsWith(j)));
  const top = (l) => { const v = som(l); return v >= 1 ? nf(0).format(v) : null; };
  const cat = perCat.some((c) => c.k === state.cat) ? state.cat : '', rij = y.filter((x) => !cat || x.cat === cat).reverse();
  const bladen = Math.max(1, Math.ceil(rij.length / PER_BLAD)), blad = Math.min(state.blad, bladen - 1);
  const aboJaar = abos.map((a) => ({ ...a, betaald: som(a.betalingen.filter((x) => x.d.startsWith(jaar))) })).filter((a) => a.betaald > 0);

  // Keuzelijst bij een winkel: geldt voor alle betalingen daar, ook die je later inlaadt
  const kies = (x, leeg = false) => `<select data-winkel="${esc(x.w)}" aria-label="Categorie van ${esc(x.n)}">${leeg ? '<option value="" selected disabled>Kies…</option>' : ''}${cats.map((k) => `<option value="${esc(k)}"${!leeg && k === x.cat ? ' selected' : ''}>${esc(catVan(k).naam)}</option>`).join('')}<option value="+">Nieuwe categorie…</option>${state.koppel[x.w] ? '<option value="-">Automatisch</option>' : ''}</select>`;
  const open = [...Map.groupBy(uitgaven.filter((x) => x.cat === 'andere' && !state.koppel[x.w]), (x) => x.w).values()].map((l) => ({ ...l.at(-1), v: som(l), aantal: l.filter((x) => x.b < 0).length })).sort((a, b) => b.v - a.v);

  return `<header class="kop"><p class="sub">kredietkaart · gegevens tot ${lang(eind)}</p><h1>Uitgaven ${jaar}</h1></header>
    <div class="jaren" role="group" aria-label="Jaar">${jaren.map((j) => `<button type="button" data-jaar="${j}" class="${j === jaar ? 'aan' : ''}" aria-pressed="${j === jaar}">${j}</button>`).join('')}</div>
    ${tegels([
      { label: 'Uitgegeven', waarde: eur0(totaal), detail: 'terugbetalingen afgetrokken', kleur: KLEUR.enkel, hoofd: true },
      { label: 'Abonnementen', waarde: eur0(abo), detail: `${aboJaar.length} verschillende`, kleur: CAT.abo.kleur },
      { label: 'Andere uitgaven', waarde: eur0(totaal - abo), detail: perCat.find((c) => c.k !== 'abo') ? `meest: ${catVan(perCat.find((c) => c.k !== 'abo').k).naam.toLowerCase()}` : '' },
    ])}
    ${raster(
      kaart('Per maand', kolommen(MND, reeks(maanden), { fmt: eur, asFmt: eur0, tipKop: MND_VOL.map((m) => `${m} ${jaar}`), topLabel: maanden.map(top) }), { breed: true }),
      kaart('Abonnementen', aboJaar.length ? `<div class="scroll"><table class="tabel abo"><thead><tr><th>Naam</th><th>Prijs</th><th>Laatst betaald</th><th>In ${jaar}</th></tr></thead><tbody>${aboJaar.map((a) => `<tr><th>${esc(a.naam)}<small class="smal">${kort(a.laatste)} ${a.laatste.slice(0, 4)}</small></th><td>${eur(a.prijs)}<small>${RITME[a.ritme] ?? (a.betalingen.length === 1 ? 'één keer betaald' : 'geen vast ritme')}</small></td><td>${kort(a.laatste)} ${a.laatste.slice(0, 4)}</td><td>${eur(a.betaald)}</td></tr>`).join('')}</tbody><tfoot><tr><th>Totaal</th><td></td><td></td><td>${eur(som(aboJaar, (a) => a.betaald))}</td></tr></tfoot></table></div><p class="noot">Prijs = het laatst betaalde bedrag.</p>` : '<p class="noot">Geen abonnementen in dit jaar.</p>', { sub: jaar }),
      open.length ? kaart('Nog in te delen', `<p class="noot">Kies één keer een categorie. Ze geldt voor alle betalingen bij die winkel, ook voor afschriften die je later inlaadt.</p>${state.melding ? `<p class="slecht">${esc(state.melding)}</p>` : ''}<div class="open">${open.map((x) => `<div><span>${esc(x.n)}<small>${x.aantal} ${x.aantal === 1 ? 'betaling' : 'betalingen'}</small></span><b>${eur0(x.v)}</b>${kies(x, true)}</div>`).join('')}</div>`, { sub: `${open.length} ${open.length === 1 ? 'winkel' : 'winkels'}, alle jaren`, extra: 'in-te-delen' }) : '',
      kaart('Per categorie', `<div class="cats">${perCat.map(({ k, v }) => `<button type="button" data-cat="${k}" data-tint style="--tint:${catVan(k).kleur}" class="${cat === k ? 'aan' : ''}" aria-pressed="${cat === k}"><span>${catVan(k).naam}</span><i><b style="width:${(v / hoog * 100).toFixed(1)}%;background:${catVan(k).kleur}"></b></i><em>${eur0(v)}</em><small>${Math.round(v / totaal * 100)}%</small></button>`).join('')}</div>`, { sub: 'klik om te filteren' }),
      jaren.length > 1 || PER_BLAD > 10 ? kaart('Per jaar', kolommen(jaren, reeks(perJaar), { fmt: eur, asFmt: eur0, topLabel: perJaar.map(top) })) : '',
      kaart(`Betalingen in ${jaar}`, `<div class="scroll"><table class="tabel bet"><thead><tr><th>Datum</th><th>Omschrijving</th><th>Categorie</th><th>Bedrag</th></tr></thead><tbody>${rij.slice(blad * PER_BLAD, (blad + 1) * PER_BLAD).map((x) => `<tr><th>${kort(x.d)}</th><td>${esc(x.n)}<small class="smal">${kies(x)}</small></td><td><i class="stip" style="background:${catVan(x.cat).kleur}"></i>${kies(x)}</td><td${x.b > 0 ? ' class="goed"' : ''}>${x.b > 0 ? '+ ' : ''}${eur(Math.abs(x.b))}</td></tr>`).join('')}</tbody></table></div>
        ${bladen > 1 ? `<div class="bladeren"><button type="button" class="knop" data-blad="${blad - 1}"${blad ? '' : ' disabled'}>Nieuwer</button><span>${blad + 1} van ${bladen}</span><button type="button" class="knop" data-blad="${blad + 1}"${blad < bladen - 1 ? '' : ' disabled'}>Ouder</button></div>` : ''}`, { breed: true, sub: cat ? catVan(cat).naam.toLowerCase() : `${rij.length} betalingen` }),
    )}`;
}
function render() {
  if (!/^#\/uitgaven(\/|$)/.test(location.hash)) return;
  $view.innerHTML = !state.lijst ? `<p class="laden">${state.fout ? esc(state.fout) : 'Laden…'}</p>` : scherm();
}
$view.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  const y = scrollY;
  if (t.dataset.jaar) Object.assign(state, { jaar: t.dataset.jaar, blad: 0 }); else if (t.dataset.cat) Object.assign(state, { cat: state.cat === t.dataset.cat ? '' : t.dataset.cat, blad: 0 });
  else if (t.dataset.blad) state.blad = +t.dataset.blad; else return;
  render(); scrollTo(0, y);
});

$view.addEventListener('change', async (e) => {
  const s = e.target.closest('[data-winkel]'); if (!s) return;
  const y = scrollY, w = s.dataset.winkel, koppel = { ...state.koppel }, oud = state.koppel;
  let k = s.value;
  if (k === '+') { const naam = (window.prompt('Naam van de nieuwe categorie:') ?? '').trim().slice(0, 30); if (!naam) { render(); return; } k = Object.keys(CAT).find((c) => CAT[c].naam.toLowerCase() === naam.toLowerCase()) ?? `eigen:${naam}`; }
  if (k === '-') delete koppel[w]; else koppel[w] = k;
  const lijstTop = $view.querySelector('.open')?.scrollTop ?? 0;
  const teken = () => { render(); scrollTo(0, y); const o = $view.querySelector('.open'); if (o) o.scrollTop = lijstTop; };
  Object.assign(state, { koppel, melding: '' }); teken();
  try { await store.bewaarKoppel(state.user, koppel); } catch (err) { Object.assign(state, { koppel: oud, melding: `Opslaan mislukt: ${err.message}` }); teken(); }
});

// ---------- Inladen (centrale pagina Gegevens) ----------
export async function inlezen(bestanden) {
  let lijst = state.lijst; const uit = [], jaren = new Set(); let nieuw = 0;
  for (const f of bestanden) {
    try {
      const { lijst: gelezen, afrekeningen } = leesAfschrift(await leesItems(f)), r = voegSamen(lijst, gelezen);
      lijst = r.lijst; nieuw += r.nieuw.length; r.nieuw.forEach((x) => jaren.add(x.d.slice(0, 4)));
      const d = gelezen.map((x) => x.d).sort();
      uit.push({ naam: f.name, soort: 'Kredietkaart', ok: r.nieuw.length > 0, uitleg: `${r.nieuw.length} nieuwe van ${gelezen.length} betalingen, ${lang(d[0])} tot ${lang(d.at(-1))}${afrekeningen ? `. ${afrekeningen} afrekeningen met je rekening niet meegeteld` : ''}` });
    } catch (err) { uit.push({ naam: f.name, fout: err.message }); }
  }
  state.import = nieuw ? { lijst, nieuw, jaren: [...jaren] } : null;
  return uit;
}
export async function bewaarIngelezen() {
  if (!state.import) return '';
  const { lijst, nieuw, jaren } = state.import;
  await store.bewaar(state.user, lijst, jaren);
  Object.assign(state, { lijst, import: null }); gewijzigd();
  return `Uitgaven: ${nieuw} betalingen opgeslagen.`;
}
// ---------- Voor de schil ----------
export const toon = render;
export const samenvatting = () => ({ klaar: !!state.lijst || !!state.fout, fout: state.fout, leeg: !state.lijst?.length });
export async function gebruiker(u) {
  Object.assign(state, { user: u, lijst: null, fout: null, import: null, koppel: {}, melding: '' });
  if (!u) return;
  try { const [ruw, koppel] = await Promise.all([store.laad(u), store.laadKoppel(u)]), l = ruw.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)); if (state.user === u) Object.assign(state, { lijst: l, koppel }); } catch (e) { state.fout = `Uitgaven laden mislukt: ${e.message}`; }
  render();
}
