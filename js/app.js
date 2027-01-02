// De schil: login, menu en het wisselen tussen de onderdelen. Elk onderdeel tekent zijn eigen schermen.
// Een onderdeel exporteert: gebruiker(u), toon(), samenvatting().
import { init, login, DEMO } from './kern.js';
import { verbergTip } from './tip.js';
import * as overzicht from './overzicht.js';
import * as gegevens from './gegevens.js';
import * as verbruik from '../verbruik/js/app.js';
import * as loon from '../loon/js/app.js';
import * as sparen from '../sparen/js/app.js';
import * as uitgaven from '../uitgaven/js/app.js';
import * as sport from '../sport/js/app.js';

const ONDERDELEN = {
  '': { mod: overzicht, el: 'm-overzicht', titel: 'Overzicht' },
  verbruik: { mod: verbruik, el: 'm-verbruik', titel: 'Verbruik' },
  loon: { mod: loon, el: 'm-loon', titel: 'Loon' },
  sparen: { mod: sparen, el: 'm-sparen', titel: 'Sparen' },
  uitgaven: { mod: uitgaven, el: 'm-uitgaven', titel: 'Uitgaven' },
  sport: { mod: sport, el: 'm-sport', titel: 'Sport' },
  gegevens: { mod: gegevens, el: 'm-gegevens', titel: 'Gegevens' },
};
// Dezelfde kleuren als in verbruik/js/app.js
const TINT = { stroom: '#F5C542', gas: '#FF8A4C', water: '#4FA3F7' };
// De gloed achter de pagina per categorie. Een pagina met een eigen kleur gaat voor; zonder kleur blijft het neutraal blauwgrijs.
const THEMA = { verbruik: '#F5C542', loon: '#1FB89A', sparen: '#1FB89A', uitgaven: '#1FB89A', sport: '#4A8DF0' };
const $nav = document.querySelector('nav'), $sub = document.getElementById('subnav'), $login = document.getElementById('login');
let user = null, gestart = false, fout = null;

const deel = () => { const [, a = '', b = ''] = location.hash.replace(/^#/, '').split('/'); return ONDERDELEN[a] ? [a, b] : ['', '']; };

// Het menu: groepen met hun pagina's. Op de computer staan ze altijd open, op gsm staat de groep die je bekijkt bovenaan.
const MENU = {
  overzicht: [],
  verbruik: [['#/verbruik', 'Thuis'], ['#/verbruik/stroom', 'Stroom'], ['#/verbruik/gas', 'Gas'], ['#/verbruik/water', 'Water'], ['#/verbruik/kosten', 'Kosten']],
  financien: [['#/loon', 'Loon', [['#/loon', 'Per maand'], ['#/loon/jaren', 'Jaren'], ['#/loon/werk', 'Werk']]], ['#/sparen', 'Sparen'], ['#/uitgaven', 'Uitgaven']],
  sport: [['#/sport', 'Overzicht'], ['#/sport/activiteiten', 'Activiteiten'], ['#/sport/records', 'Records']],
  // Gegevens heeft geen menu in de zijbalk: de tabbladen staan op de pagina zelf.
  gegevens: [['#/gegevens', 'Inladen'], ['#/verbruik/import', 'Verbruik'], ['#/loon/gegevens', 'Loon'], ['#/sparen/gegevens', 'Sparen']],
};
function menu(a, b) {
  const alle = Object.values(MENU).flat().flatMap(([h, , onder = []]) => [h, ...onder.map(([x]) => x)]);
  // Schermen zonder eigen menupunt (een fiche, een jaar) horen bij het eerste punt van hun onderdeel.
  const hier = alle.includes(`#/${a}/${b}`) ? `#/${a}/${b}` : `#/${a}`;
  const isHier = ([h, , onder]) => h === hier || !!onder?.some(([x]) => x === hier);
  const groep = Object.keys(MENU).find((g) => MENU[g].some(isHier)) ?? (MENU[a] ? a : 'overzicht');
  const link = (p) => `<a href="${p[0]}"${isHier(p) ? ` class="actief"${p[2] ? '' : ' aria-current="page"'}` : ''}>${p[1]}</a>`;
  document.querySelectorAll('nav [data-deel]').forEach((g) => {
    g.querySelector('a').classList.toggle('actief', g.dataset.deel === groep);
    if (g.dataset.deel !== 'gegevens') g.querySelector('.sub-menu').innerHTML = MENU[g.dataset.deel].map((p) => link(p) + (p[2] ? `<div class="sub-menu">${p[2].map(link).join('')}</div>` : '')).join('');
  });
  // Gsm: de groep bovenaan, en daaronder een tweede rij als het gekozen onderdeel eigen pagina's heeft.
  const onder = MENU[groep].find(isHier)?.[2];
  $sub.innerHTML = [MENU[groep], onder].filter((x) => x?.length).map((rij) => `<div>${rij.map(link).join('')}</div>`).join(''); $sub.hidden = !MENU[groep].length; $sub.classList.toggle('altijd', groep === 'gegevens');
  $sub.querySelectorAll('.actief').forEach((x) => x.scrollIntoView({ block: 'nearest', inline: 'center' }));
}

function teken() {
  $nav.hidden = !user; $login.hidden = !!user;
  const [a, b] = deel();
  for (const [k, o] of Object.entries(ONDERDELEN)) document.getElementById(o.el).hidden = !user || k !== a;
  if (!user) {
    $sub.hidden = true;
    $login.innerHTML = !gestart && !fout ? '<p class="laden">Laden…</p>' : `<img src="icons/icon.svg" alt="" width="88" height="88">
      <h1>Mijn dashboard</h1><p>Verbruik, financiën en sport in één overzicht.</p>
      <button type="button" class="aanmelden">Aanmelden met Google</button>${fout ? '<p class="fout"></p>' : ''}`;
    if (fout) $login.querySelector('.fout').textContent = fout;
    return;
  }
  document.title = a ? `${ONDERDELEN[a].titel} · Mijn dashboard` : 'Mijn dashboard';
  menu(a, b);
  // Pagina's met een eigen kleur: wat oplicht, krijgt daar een lichte tint van.
  const tint = a === 'verbruik' && TINT[b], el = document.getElementById(ONDERDELEN[a].el);
  const inMenu = a === 'gegevens' || MENU.gegevens.some(([h]) => h === `#/${a}/${b}`), thema = !inMenu && (tint || THEMA[a]);
  if (thema) document.body.style.setProperty('--thema', thema); else document.body.style.removeProperty('--thema');
  el.toggleAttribute('data-tint', !!tint); if (tint) el.style.setProperty('--tint', tint); else el.style.removeProperty('--tint');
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
  for (const m of [verbruik, loon, sparen, uitgaven, sport, gegevens]) m.gebruiker(u);
  teken();
}).catch((err) => { fout = err.message; teken(); });
teken();

// Proefindeling voor 34 inch: alleen met ?proef in het adres. Zonder verandert er niets.
if (new URLSearchParams(location.search).has('proef')) import('../proef/scherm.js').then((m) => m.schikIn([document.getElementById('m-verbruik'), document.getElementById('m-loon'), document.getElementById('m-sparen'), document.getElementById('m-uitgaven'), document.getElementById('m-sport')]));

if ('serviceWorker' in navigator && !DEMO) {
  // Nieuwe versie geïnstalleerd: één keer herladen zodat je meteen de nieuwste app ziet.
  const had = !!navigator.serviceWorker.controller;
  let herladen = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !herladen) { herladen = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});
}
