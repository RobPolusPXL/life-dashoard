// Gegevens: één plaats om alle bestanden in te laden. De app herkent zelf waar elk bestand bij hoort.
import { kaart } from './ui.js';
import * as verbruik from '../verbruik/js/app.js';
import * as loon from '../loon/js/app.js';
import * as sparen from '../sparen/js/app.js';
import * as uitgaven from '../uitgaven/js/app.js';
import { isKredietkaart } from '../uitgaven/js/lezen.js';
import { leesItems } from '../loon/js/loonfiche.js';
import * as sport from '../sport/js/app.js';
import { herkent as isStrava, isVolledig } from '../sport/js/strava.js';
import * as strava from '../sport/js/koppeling.js';
import { isWater } from '../verbruik/js/water.js';

const $view = document.getElementById('m-gegevens');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const state = { lijst: [], bezig: '', melding: [], user: null, strava: null, koppel: '' };
const DELEN = [[verbruik, 'Verbruik'], [loon, 'Loon'], [sparen, 'Sparen'], [uitgaven, 'Uitgaven'], [sport, 'Sport']];

// Kijkt naar de inhoud, niet naar de naam: een PDF is van bpost of van de kredietkaart, een CSV herken je aan de kolommen.
async function hoortBij(f) {
  const begin = await f.slice(0, 4096).text();
  if (begin.startsWith('%PDF-')) return isKredietkaart(await leesItems(f).catch(() => [])) ? uitgaven : loon;
  if (begin.startsWith('PK\x03\x04') || isVolledig(begin) || isStrava(begin)) return sport;
  const kop = begin.replace(/^\uFEFF/, '').split(/\r?\n/)[0];
  if (isWater(begin) || (/Van \(datum\)/.test(kop) && /Register/.test(kop))) return verbruik;
  if (sparen.herkent(begin)) return sparen;
  return null;
}

async function lees(bestanden) {
  if (!bestanden.length || state.bezig) return;
  Object.assign(state, { lijst: [], melding: [], bezig: 'Bestanden lezen…' }); toon();
  const per = new Map(DELEN.map(([m]) => [m, []])), onbekend = [];
  for (const f of bestanden) { const m = await hoortBij(f).catch(() => null); if (m) per.get(m).push(f); else onbekend.push(f); }
  const uit = [];
  for (const [m, naam] of DELEN) {
    const fs = per.get(m), s = m.samenvatting();
    // Ook zonder bestanden oproepen, zodat een vorige keuze die niet opgeslagen is, vervalt.
    if (fs.length && (!s.klaar || s.fout)) uit.push(...fs.map((f) => ({ naam: f.name, fout: `De gegevens van ${naam} zijn nog niet geladen. Probeer het opnieuw.` })));
    else if (s.klaar && !s.fout) uit.push(...await m.inlezen(fs));
  }
  uit.push(...onbekend.map((f) => ({ naam: f.name, fout: 'Niet herkend. De app kent exports van Fluvius en je waterbedrijf, PDF\'s uit bpost4me, een CSV van je spaarrekening, het afschrift van je KBC-Kredietkaart en je archief van Strava.' })));
  Object.assign(state, { lijst: uit, bezig: '' }); toon();
}

async function bewaar() {
  state.bezig = 'Opslaan…'; state.melding = []; toon();
  let mislukt = false;
  for (const [m, naam] of DELEN) {
    try { const r = await m.bewaarIngelezen(); if (r) state.melding.push(r); }
    catch (err) { mislukt = true; state.melding.push(`${naam}: opslaan mislukt. ${err.message}`); }
  }
  if (!mislukt) state.lijst = [];
  state.bezig = ''; toon();
}

const rij = (x) => `<li${x.fout ? ' class="slecht"' : x.ok ? '' : ' class="ouder"'}><b>${esc(x.fout ? x.naam : x.soort)}</b><span>${esc(x.fout || x.uitleg)}</span>${x.fout ? '' : `<small>${esc(x.naam)}</small>`}${x.let_op ? `<small class="slecht">${esc(x.let_op)}</small>` : ''}</li>`;

export function toon() {
  if (!/^#\/gegevens(\/|$)/.test(location.hash)) return;
  const n = state.lijst.filter((x) => x.ok).length;
  $view.innerHTML = `<header class="kop"><h1>Gegevens</h1></header>
    ${kaart('Bestanden inladen', `<div class="neerzet">
        <p>Zet al je bestanden hier neer, door elkaar. De app herkent zelf wat het is.</p>
        <label class="knop primair">Bestanden kiezen<input id="alle-bestanden" type="file" accept=".csv,text/csv,.zip,application/zip,.json,application/json,application/pdf,.pdf,.jpg,.jpeg,image/jpeg" multiple hidden></label>
      </div>
      ${state.lijst.length ? `<ul class="import herkend">${state.lijst.map(rij).join('')}</ul>` : ''}
      ${n ? `<button type="button" class="knop primair" id="alles-opslaan"${state.bezig ? ' disabled' : ''}>${n} ${n === 1 ? 'bestand' : 'bestanden'} opslaan</button>` : ''}
      ${state.bezig ? `<p class="melding">${state.bezig}</p>` : ''}${state.melding.map((m) => `<p class="melding">${esc(m)}</p>`).join('')}`)}
    ${kaart('Strava koppelen', koppelKaart())}
    ${kaart('Waar haal je ze?', `<table class="lijst waar">
      <tr><th>Stroom</th><td>Mijn Fluvius → Verbruik → exporteer als CSV, <b>kwartiertotalen</b></td></tr>
      <tr><th>Gas</th><td>Mijn Fluvius → Verbruik → exporteer als CSV, <b>dagtotalen</b>, en <b>uurtotalen</b> voor de grafiek per uur</td></tr>
      <tr><th>Water</th><td>Klantenportaal van je waterbedrijf → Evolutie van je waterverbruik → CSV <b>per uur</b>, vanaf je laatste export (maximaal 6 maanden terug)</td></tr>
      <tr><th>Loon</th><td>Loonfiches, weddefiches en time statements (PDF) uit bpost4me, ook oude fiches met de extensie .JPG</td></tr>
      <tr><th>Sparen</th><td>CSV van je spaarrekening met de kolommen datum, bedrag en saldo</td></tr>
      <tr><th>Uitgaven</th><td>Afschrift van je KBC-Kredietkaart als PDF</td></tr>
      <tr><th>Sport</th><td>Komt elke nacht vanzelf van Garmin. Voor de namen uit Strava koppel je Strava hierboven, of je gebruikt je archief: strava.com → Instellingen → Mijn account → Download je account. Je krijgt een mail met een zip-bestand, zet dat hier</td></tr></table>
      <p class="noot">Alles wordt in je browser gelezen. Wat je opnieuw inlaadt, overschrijft de vorige versie en komt er niet dubbel in. Adressen, rekeningnummers, namen en je rijksregisternummer worden niet bewaard.</p>`)}`;
}

function koppelKaart() {
  const s = state.strava;
  if (!s) return '<p class="noot">Laden…</p>';
  const dag = (t) => new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(t);
  return `${s.code ? '<p class="uitleg">Toestemming gegeven. De namen verschijnen zodra de taak bij GitHub gelopen heeft.</p>' : s.gekoppeld ? `<p class="uitleg">Gekoppeld. ${s.aantal} van ${s.van} activiteiten hebben hun naam uit Strava, bijgewerkt op ${dag(s.gekoppeld)}.</p>` : '<p class="uitleg">Je activiteiten komen van Garmin. Met deze koppeling krijgen ze elke nacht hun naam uit Strava.</p>'}
    ${s.fout ? `<p class="slecht">${esc(s.fout)}</p>` : ''}
    <div class="koppel"><label>Client ID <input id="strava-id" inputmode="numeric" autocomplete="off" value="${esc(s.client ?? '')}"></label><button type="button" class="knop${s.gekoppeld || s.code ? '' : ' primair'}" id="strava-koppel">${s.gekoppeld || s.code ? 'Opnieuw koppelen' : 'Koppelen'}</button></div>
    ${state.koppel ? `<p class="melding">${esc(state.koppel)}</p>` : ''}`;
}

export async function gebruiker(u) {
  Object.assign(state, { lijst: [], bezig: '', melding: [], user: u, strava: null, koppel: '' });
  if (!u) return;
  try { const m = await strava.terug(u); state.koppel = m ?? ''; if (m) dispatchEvent(new HashChangeEvent('hashchange')); state.strava = await strava.lees(u); }
  catch (e) { state.strava = {}; state.koppel = `Strava: ${e.message}`; }
  toon();
}

$view.addEventListener('change', (e) => { if (e.target.id === 'alle-bestanden') lees([...e.target.files]); });
$view.addEventListener('click', (e) => { 
  if (e.target.closest('#alles-opslaan')) bewaar();
  if (!e.target.closest('#strava-koppel')) return;
  const id = document.getElementById('strava-id').value.trim();
  if (!/^\d+$/.test(id)) { state.koppel = 'Het Client ID is een getal. Plak hier nooit het Client Secret.'; toon(); return; }
  strava.start(state.user, id).catch((err) => { state.koppel = `Koppelen mislukt: ${err.message}`; toon(); });
});
const actief = () => !$view.hidden;
addEventListener('dragover', (e) => { if (!actief()) return; e.preventDefault(); $view.classList.add('sleep'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $view.classList.remove('sleep'); });
addEventListener('drop', (e) => { if (!actief()) return; e.preventDefault(); $view.classList.remove('sleep'); lees([...e.dataTransfer.files]); });
