// Startscherm: van elk onderdeel het belangrijkste cijfer, en de energiekosten naast het loon.
import { tegels, kaart, raster } from './ui.js';
import { kolommen, verdeelbalk, KLEUR } from './charts.js';
import * as verbruik from '../verbruik/js/app.js';
import * as loon from '../loon/js/app.js';
import * as sparen from '../sparen/js/app.js';

const $view = document.getElementById('m-overzicht');
const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const nf = (d) => new Intl.NumberFormat('nl-BE', { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = (v) => `€ ${nf(2).format(v)}`, eur0 = (v) => `€ ${nf(0).format(v)}`;
const maand = (ym) => `${MND[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
const ENERGIE = '#F5C542';

const tegel = (label, kleur, href, s, vul) => ({ label, kleur, href,
  ...(!s.klaar ? { waarde: '…', detail: 'laden' } : s.fout ? { waarde: '—', detail: 'laden mislukt' } : s.leeg ? { waarde: '—', detail: 'nog geen gegevens' } : vul()) });

export function toon() {
  const v = verbruik.samenvatting(), l = loon.samenvatting(), s = sparen.samenvatting();
  const nu = new Intl.DateTimeFormat('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const kosten = v.kosten || [];
  const som = (lijst, k) => lijst.reduce((a, x) => a + x[k], 0);
  // Alleen maanden waarvan zowel de energiekosten als het loon gekend zijn.
  const samen = kosten.filter((k) => l.perMaand?.[k.maand] > 0).map((k) => ({ maand: k.maand, energie: k.bedrag, loon: l.perMaand[k.maand] }));
  const lm = Object.keys(l.perMaand || {}).sort().slice(-12);
  const energie = som(samen, 'energie'), uit = som(samen, 'loon');

  $view.innerHTML = `<header class="kop"><p class="sub">${nu}</p><h1>Overzicht</h1></header>
    ${tegels([
      tegel('Spaarrekening', KLEUR.enkel, '#/sparen', s, () => ({ waarde: eur0(s.saldo), detail: `saldo op ${s.datum}` })),
      tegel('Uitbetaald loon', '#00a888', '#/loon', l, () => ({ waarde: eur0(l.perMaand[l.laatste]), detail: maand(l.laatste) })),
      tegel('Energiekosten', ENERGIE, '#/verbruik/kosten', v, () => (kosten.length ? { waarde: eur0(som(kosten, 'bedrag')), detail: `laatste ${kosten.length} maanden` } : { waarde: '—', detail: 'geen kosten berekend' })),
    ])}
    ${v.aandacht ? `<div class="m-verbruik aandacht">${v.aandacht}</div>` : ''}
    ${samen.length ? raster(
      kaart('Energie tegenover je loon', `<div class="groot">${nf(1).format(energie / uit * 100)}%<small>van je loon ging naar stroom en gas</small></div>
        ${verdeelbalk([{ naam: 'Stroom en gas', v: energie, kleur: ENERGIE }, { naam: 'Rest van je loon', v: uit - energie, kleur: KLEUR.eigen }], { fmt: eur0 })}
        <p class="noot">${samen.length} maanden waarvan beide gekend zijn (${maand(samen[0].maand)} – ${maand(samen.at(-1).maand)}). Loon = wat bpost uitbetaalde, zonder cheques en RVA.</p>`),
      kaart('Energiekosten per maand', kolommen(samen.map((x) => MND[+x.maand.slice(5) - 1]), [{ naam: 'Stroom en gas', kleur: ENERGIE, waarden: samen.map((x) => x.energie) }],
        { fmt: eur, asFmt: eur0, legendeTonen: false, tipKop: samen.map((x) => maand(x.maand)), tipExtra: samen.map((x) => `${nf(1).format(x.energie / x.loon * 100)}% van je loon (${eur(x.loon)})`) })),
    ) : ''}
    ${/* Alleen op brede schermen (zie css/breed.css): daar is naast de rest nog plaats. */''}
    ${s.verloop ? kaart('Spaarsaldo', s.verloop, { breed: true, href: '#/sparen', extra: 'alleen-breed' }) : ''}
    ${lm.length ? kaart('Uitbetaald loon per maand', kolommen(lm.map((m) => MND[+m.slice(5) - 1]), [{ naam: 'Uitbetaald', kleur: KLEUR.netto, waarden: lm.map((m) => l.perMaand[m]) }],
      { fmt: eur, asFmt: eur0, legendeTonen: false, tipKop: lm.map(maand) }), { extra: 'alleen-breed' }) : ''}
    ${v.ringen ? `<div class="m-verbruik alleen-breed ringen-vak">${v.ringen}</div>` : ''}${v.week ? `<div class="m-verbruik alleen-breed week-vak">${v.week}</div>` : ''}`;
}
