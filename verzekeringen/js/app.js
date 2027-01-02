// Verzekeringen: proef met verzonnen gegevens (mock.js). Wat je invult, wordt nergens bewaard.
import { kaart, tegels } from '../../js/ui.js';
import { MENSEN, VERZEKERINGEN, AFSCHRIJVINGEN } from './mock.js';

const $view = document.getElementById('m-verzekeringen');
const SMAL = matchMedia('(max-width: 1099px)');
const MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'], KEER = { maand: 12, kwartaal: 4, jaar: 1 };
const state = { wie: '', open: 'auto', vult: false, eigen: {}, af: AFSCHRIJVINGEN.map((a) => ({ ...a })) };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), eur = (v) => `€ ${nf.format(v)}`;
const perJaar = (v) => (v.premie == null || v.stop ? null : v.premie * KEER[v.per]);
const naam = (v) => `${v.naam}${['Schuldsaldo', 'Hospitalisatie'].includes(v.naam) ? ` ${v.wie}` : ''}`;
function verval(v) {
  if (!v.verval || v.stop) return null;
  const [m, d] = v.verval.split('-').map(Number), n = new Date(), nu = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  let x = new Date(nu.getFullYear(), m - 1, d); if (x < nu) x = new Date(nu.getFullYear() + 1, m - 1, d);
  const over = Math.round((x - nu) / 864e5);
  return { over, tekst: `${d} ${MND[m - 1]}`, wanneer: over ? `over ${over} ${over === 1 ? 'dag' : 'dagen'}` : 'vandaag' };
}

function detail(v) {
  const n = verval(v), rij = (a, b) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`, af = state.af.filter((a) => a.v === v.id);
  const waarschuwing = v.let ? `<p class="let-op-tekst">${esc(v.let)}</p>` : '';
  if (state.vult) return `${waarschuwing}<form class="vz-vul"><label>Maatschappij<input name="bij" value="${esc(v.bij)}" autocomplete="off"></label><label>Premie in euro<input name="premie" inputmode="decimal" value="${v.premie == null ? '' : String(v.premie).replace('.', ',')}" autocomplete="off"></label>
    <label>Betaald per<select name="per">${Object.keys(KEER).map((k) => `<option${k === v.per ? ' selected' : ''}>${k}</option>`).join('')}</select></label><label>Vervaldag<input name="verval" placeholder="dd/mm" value="${v.verval ? v.verval.split('-').reverse().join('/') : ''}" autocomplete="off"></label>
    <p class="let-op-tekst" role="alert"></p><div class="vz-knoppen"><button class="knop primair" type="submit">Bewaren</button><button class="knop" type="button" data-vz="weg">Annuleren</button></div></form>`;
  return `${waarschuwing}<table class="lijst">${rij('Maatschappij', v.bij ?? 'onbekend')}${rij('Voor', v.wie === 'samen' ? MENSEN.join(' en ') : v.wie)}${v.stop ? rij('Status', 'opgezegd') : rij('Premie', v.premie == null ? 'onbekend' : `${eur(v.premie)} per ${v.per}`) + rij('Vervaldag', n ? `${n.tekst}, ${n.wanneer}` : 'onbekend')}${v.weten.map((x) => rij(...x)).join('')}</table>
    ${v.dekt.length ? `<h3>Wat is gedekt</h3><ul>${v.dekt.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${v.tel.length ? `<h3>Bellen</h3>${v.tel.map(([a, t]) => `<p class="vz-regel"><span>${esc(a)}</span><b>${esc(t)}</b></p>`).join('')}` : ''}
    ${af.length ? `<h3>Laatste afschrijvingen</h3>${af.map((a) => `<p class="vz-regel"><span>${a.dag}${a.hand ? ` <button type="button" data-los="${a.i}">losmaken</button>` : ''}</span><b>${eur(a.bedrag)}</b></p>`).join('')}` : ''}
    ${v.stop ? '' : `<div class="vz-knoppen"><button class="knop" type="button" data-vz="vul">${v.premie == null ? 'Aanvullen' : 'Aanpassen'}</button></div>`}`;
}

export function toon() {
  const l = VERZEKERINGEN.map((v) => ({ ...v, ...state.eigen[v.id] })).filter((v) => !state.wie || [state.wie, 'samen'].includes(v.wie));
  if (!l.some((v) => v.id === state.open)) state.open = l[0].id;
  const act = l.filter((v) => !v.stop), bekend = act.filter((v) => perJaar(v) != null).sort((a, b) => perJaar(b) - perJaar(a)), zonder = act.filter((v) => perJaar(v) == null);
  const som = bekend.reduce((s, v) => s + perJaar(v), 0), eerst = act.filter(verval).sort((a, b) => verval(a).over - verval(b).over)[0], gekozen = l.find((v) => v.id === state.open);
  const rij = (v) => `<button type="button" data-open="${v.id}" data-tint style="--tint:${v.kleur}" class="${v.id === state.open ? 'aan' : ''}" aria-pressed="${v.id === state.open}"><i style="background:${v.kleur}"></i><span><b>${esc(v.naam)}</b><small>${v.bij ? esc(v.bij) : 'maatschappij onbekend'} · ${v.wie}${v.let ? ' · <u>nakijken</u>' : ''}</small></span><em class="${perJaar(v) == null ? 'geen' : ''}">${v.stop ? 'opgezegd' : perJaar(v) == null ? 'aanvullen' : eur(perJaar(v))}</em></button>${SMAL.matches && v.id === state.open ? `<div class="vz-hier">${detail(v)}</div>` : ''}`;
  const lijst = [...new Set(l.map((v) => v.groep))].map((g) => `<h3>${g}</h3><div class="vz-rijen">${l.filter((v) => v.groep === g).map(rij).join('')}</div>`).join('');
  const let_ = l.filter((v) => v.let), mx = bekend.length ? perJaar(bekend[0]) : 1;
  const kosten = bekend.map((v) => `<div class="vz-balk"><span>${esc(naam(v))}</span><b>${eur(perJaar(v))}</b><p><i style="width:${(perJaar(v) / mx * 100).toFixed(1)}%;background:${v.kleur}"></i></p></div>`).join('') + (zonder.length ? `<p class="sub">Nog zonder premie: ${zonder.map((v) => esc(naam(v))).join(', ')}.</p>` : '');
  const af = state.af.filter((a) => !a.v || l.some((v) => v.id === a.v)), los = af.filter((a) => !a.v).length;
  const afRij = (a) => {
    const v = l.find((x) => x.id === a.v);
    return v ? `<button type="button" data-open="${v.id}" data-tint style="--tint:${v.kleur}"><i style="background:${v.kleur}"></i><span><b>${esc(naam(v))}</b><small>${a.dag} · ${esc(a.tekst)} · ${a.hoe}</small></span><em>${eur(a.bedrag)}</em></button>`
      : `<div class="vz-los"><i></i><span><b>Niet herkend</b><small>${a.dag} · ${esc(a.tekst)}</small></span><em>${eur(a.bedrag)}</em><select data-koppel="${a.i}" aria-label="Kies de verzekering voor ${eur(a.bedrag)} van ${a.dag}"><option value="">Kies de verzekering</option>${act.map((x) => `<option value="${x.id}">${esc(naam(x))}</option>`).join('')}</select></div>`;
  };
  $view.innerHTML = `<div class="kop"><h1>Verzekeringen</h1><p class="sub">Proef met verzonnen gegevens. Wat je invult, wordt nog niet bewaard.</p></div>
    <div class="jaren" role="group" aria-label="Voor wie">${['', ...MENSEN].map((k) => `<button type="button" data-wie="${k}" class="${k === state.wie ? 'aan' : ''}" aria-pressed="${k === state.wie}">${k || 'Allemaal'}</button>`).join('')}</div>
    ${tegels([{ label: 'Per jaar', waarde: eur(som), detail: zonder.length ? `van ${bekend.length} van de ${act.length} verzekeringen, ${zonder.length} ${zonder.length === 1 ? 'premie ontbreekt' : 'premies ontbreken'}` : 'alle premies ingevuld' },
      { label: 'Gemiddeld per maand', waarde: eur(som / 12), detail: state.wie ? `${state.wie} en wat jullie samen hebben` : 'voor jullie samen' },
      { label: 'Eerste vervaldag', waarde: eerst ? verval(eerst).tekst : 'onbekend', detail: eerst ? `${esc(naam(eerst))}, ${verval(eerst).wanneer}` : 'nog geen vervaldag ingevuld' }])}
    <div class="raster vz-raster">${kaart('Alle verzekeringen', lijst, { sub: 'premie per jaar' })}${SMAL.matches ? '' : kaart(naam(gekozen), detail(gekozen), { sub: gekozen.groep, extra: 'vz-detail' })}
      ${kaart('Na te kijken', let_.map((v) => `<button type="button" class="vz-punt" data-open="${v.id}" data-tint style="--tint:${v.kleur}"><b>${esc(naam(v))}</b><span>${esc(v.let)}</span></button>`).join(''), { sub: String(let_.length) })}
      ${kaart('Waar het geld naartoe gaat', kosten, { sub: 'per jaar' })}${kaart('Afschrijvingen', `<div class="vz-rijen">${af.map(afRij).join('')}</div>`, { sub: los ? `${los} niet herkend` : 'alles herkend', extra: 'vz-af' })}</div>`;
}
export function gebruiker() { Object.assign(state, { wie: '', open: 'auto', vult: false, eigen: {}, af: AFSCHRIJVINGEN.map((a) => ({ ...a })) }); }

const kies = (id) => { state.open = id; state.vult = false; toon(); };
$view.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const { wie, open, los, vz } = b.dataset;
  if (wie != null) { state.wie = wie; state.vult = false; toon(); $view.querySelector(`[data-wie="${wie}"]`).focus({ preventScroll: true }); }
  else if (open) {
    const ver = SMAL.matches && !b.nextElementSibling?.matches('.vz-hier') && !b.closest('.vz-rijen [data-open].aan') && (b.matches('.vz-punt') || b.closest('.vz-af'));
    kies(open); const r = $view.querySelector(`.vz-rijen [data-open="${open}"]`); r.focus({ preventScroll: true }); if (ver || (SMAL.matches && r.getBoundingClientRect().top < 60)) r.scrollIntoView({ block: 'center' });
  } else if (los != null) { Object.assign(state.af[los], { v: null, hoe: '', hand: false }); toon(); }
  else if (vz) { state.vult = vz === 'vul'; toon(); if (state.vult) $view.querySelector('[name="premie"]').focus(); }
});
$view.addEventListener('change', (e) => {
  const k = e.target.dataset.koppel; if (k == null || !e.target.value) return;
  Object.assign(state.af[k], { v: e.target.value, hoe: 'zelf gekozen', hand: true }); kies(e.target.value);
});
$view.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target.elements, p = f.premie.value.replace(/[€\s]/g, ''), g = p === '' ? null : Number(p.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')), d = f.verval.value.trim(), m = d.match(/^(\d{1,2})[/.-](\d{1,2})$/);
  const fout = (t) => { e.target.querySelector('[role="alert"]').textContent = t; };
  if (g != null && !(g >= 0 && g < 100000)) return fout('Vul een bedrag in, bijvoorbeeld 412,50.');
  if (d && !(m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= new Date(2024, +m[2], 0).getDate())) return fout('Vul de vervaldag in als dag/maand, bijvoorbeeld 16/01.');
  state.eigen[state.open] = { bij: f.bij.value.trim() || null, premie: g, per: f.per.value, verval: m ? `${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null };
  kies(state.open);
});
SMAL.addEventListener('change', () => { if (!$view.hidden) toon(); });
