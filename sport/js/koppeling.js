// Strava koppelen: toestemming vragen bij Strava en de eenmalige code bewaren. De nachtelijke taak doet de rest.
// users/{uid}/instellingen/strava = { client, code } en daarna door de taak: { client, gekoppeld, aantal, van, fout }
import { fb } from '../../js/kern.js';
const doc = (u) => fb.f.doc(fb.db, 'users', u.uid, 'instellingen', 'strava');
const SLEUTEL = 'strava-state';
let demo = {};
export async function lees(u) { if (u.demo) return demo; const s = await fb.f.getDoc(doc(u)); return s.exists() ? s.data() : {}; }
export async function start(u, client, { ga = (x) => location.assign(x) } = {}) {
  const nu = await lees(u), nieuw = { ...nu, client };
  if (u.demo) demo = nieuw; else await fb.f.setDoc(doc(u), nieuw);
  const state = crypto.randomUUID() + (new URLSearchParams(location.search).has('proef') ? '.proef' : '');
  localStorage.setItem(SLEUTEL, state);
  ga(`https://www.strava.com/oauth/authorize?${new URLSearchParams({ client_id: client, redirect_uri: location.origin + location.pathname, response_type: 'code', scope: 'read,activity:read_all', approval_prompt: 'force', state })}`);
}
// Terug van Strava: het adres bevat dan ?code=… Geeft een melding, of null als er niets te doen is.
export async function terug(u) {
  const q = new URLSearchParams(location.search), state = q.get('state');
  if (!state || (!q.has('code') && !q.has('error'))) return null;
  let eigen = null; try { eigen = localStorage.getItem(SLEUTEL); localStorage.removeItem(SLEUTEL); } catch { /* geen opslag */ }
  const rest = new URLSearchParams(); if (state.endsWith('.proef')) rest.set('proef', ''); if (q.has('demo')) rest.set('demo', '');
  history.replaceState(null, '', location.pathname + (rest.size ? `?${rest.toString().replaceAll('=', '')}` : '') + '#/gegevens');
  if (state !== eigen) return 'Strava: dit antwoord hoort niet bij jouw aanvraag. Klik opnieuw op Koppelen.';
  if (q.has('error')) return 'Strava: je hebt geen toestemming gegeven.';
  if (!/activity:read/.test(q.get('scope') ?? '')) return 'Strava: het vinkje om je activiteiten te bekijken stond uit. Klik opnieuw op Koppelen en laat alles aangevinkt.';
  const nieuw = { ...(await lees(u)), code: q.get('code'), fout: '' };
  if (u.demo) demo = nieuw; else await fb.f.setDoc(doc(u), nieuw);
  return 'Strava: je toestemming is bewaard.';
}
