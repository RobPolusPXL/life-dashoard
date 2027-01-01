// De schil: login, menu en het wisselen tussen de onderdelen. Elk onderdeel tekent zijn eigen schermen.
// Een onderdeel exporteert: gebruiker(u), toon(), samenvatting().
import { init, login, DEMO } from './kern.js';
import { verbergTip } from './tip.js';
import * as overzicht from './overzicht.js';
import * as gegevens from './gegevens.js';
import * as verbruik from '../verbruik/js/app.js';
import * as loon from '../loon/js/app.js';
import * as sparen from '../sparen/js/app.js';

const ONDERDELEN = {
  '': { mod: overzicht, el: 'm-overzicht', titel: 'Overzicht', sub: [] },
  verbruik: { mod: verbruik, el: 'm-verbruik', titel: 'Verbruik', sub: [['', 'Thuis'], ['stroom', 'Stroom'], ['gas', 'Gas'], ['water', 'Water'], ['kosten', 'Kosten']] },
  loon: { mod: loon, el: 'm-loon', titel: 'Loon', sub: [['', 'Per maand'], ['jaren', 'Jaren'], ['werk', 'Werk']] },
  sparen: { mod: sparen, el: 'm-sparen', titel: 'Sparen', sub: [] },
  gegevens: { mod: gegevens, el: 'm-gegevens', titel: 'Gegevens', sub: [['#/gegevens', 'Inladen'], ['#/verbruik/import', 'Verbruik'], ['#/loon/gegevens', 'Loon'], ['#/sparen/gegevens', 'Sparen']] },
};
const $nav = document.querySelector('nav'), $sub = document.getElementById('subnav'), $login = document.getElementById('login');
let user = null, gestart = false, fout = null;

const deel = () => { const [, a = '', b = ''] = location.hash.replace(/^#/, '').split('/'); return ONDERDELEN[a] ? [a, b] : ['', '']; };

function menu(a, b) {
  // Schermen zonder eigen menupunt (een fiche, een jaar) horen bij het eerste punt.
  // De gegevens van elk onderdeel staan samen onder Gegevens.
  if (ONDERDELEN.gegevens.sub.some(([s]) => s === location.hash)) a = 'gegevens';
  const sub = ONDERDELEN[a].sub, eigen = a === 'gegevens', actiefSub = eigen ? (sub.some(([s]) => s === location.hash) ? location.hash : '#/gegevens') : sub.some(([s]) => s === b) ? b : '';
  const links = sub.map(([s, naam]) => `<a href="${eigen ? s : `#/${a}${s ? `/${s}` : ''}`}"${s === actiefSub ? ' class="actief" aria-current="page"' : ''}>${naam}</a>`).join('');
  document.querySelectorAll('nav [data-deel]').forEach((g) => {
    const aan = g.dataset.deel === a;
    g.querySelector('a').classList.toggle('actief', aan);
    g.querySelector('.sub-menu').innerHTML = aan ? links : '';
  });
  $sub.innerHTML = links; $sub.hidden = !links;
  $sub.querySelector('.actief')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function teken() {
  $nav.hidden = !user; $login.hidden = !!user;
  const [a, b] = deel();
  for (const [k, o] of Object.entries(ONDERDELEN)) document.getElementById(o.el).hidden = !user || k !== a;
  if (!user) {
    $sub.hidden = true;
    $login.innerHTML = !gestart && !fout ? '<p class="laden">Laden…</p>' : `<img src="icons/icon.svg" alt="" width="88" height="88">
      <h1>Mijn dashboard</h1><p>Verbruik, loon en sparen in één overzicht.</p>
      <button type="button" class="aanmelden">Aanmelden met Google</button>${fout ? '<p class="fout"></p>' : ''}`;
    if (fout) $login.querySelector('.fout').textContent = fout;
    return;
  }
  document.title = a ? `${ONDERDELEN[a].titel} · Mijn dashboard` : 'Mijn dashboard';
  menu(a, b);
  ONDERDELEN[a].mod.toon();
}

$login.addEventListener('click', async (e) => {
  if (!e.target.closest('.aanmelden')) return;
  try { fout = null; await login(); } catch (err) { fout = 'Aanmelden mislukt: ' + err.message; teken(); }
});
window.addEventListener('hashchange', () => { verbergTip(); teken(); scrollTo(0, 0); });
document.addEventListener('gegevens', () => { if (user && deel()[0] === '') overzicht.toon(); });

init((u) => {
  user = u; gestart = true;
  for (const m of [verbruik, loon, sparen, gegevens]) m.gebruiker(u);
  teken();
}).catch((err) => { fout = err.message; teken(); });
teken();

// Proefindeling voor 34 inch: alleen met ?proef in het adres. Zonder verandert er niets.
if (new URLSearchParams(location.search).has('proef')) import('../proef/scherm.js').then((m) => m.schikIn([document.getElementById('m-verbruik')]));

if ('serviceWorker' in navigator && !DEMO) {
  // Nieuwe versie geïnstalleerd: één keer herladen zodat je meteen de nieuwste app ziet.
  const had = !!navigator.serviceWorker.controller;
  let herladen = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !herladen) { herladen = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});
}
