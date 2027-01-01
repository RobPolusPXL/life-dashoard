// Leest de namen uit het archief van Strava (activities.csv, of het hele zip-bestand) en zoekt er de Garmin-activiteit bij.

function csv(tekst, maxRijen = Infinity) {
  const rijen = []; let rij = [], v = '', q = false;
  for (let i = 0; i < tekst.length; i++) {
    const c = tekst[i];
    if (q) { if (c === '"') { if (tekst[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += c; }
    else if (c === '"') q = true; else if (c === ',') { rij.push(v); v = ''; }
    else if (c === '\n') { rij.push(v.replace(/\r$/, '')); rijen.push(rij); rij = []; v = ''; if (rijen.length >= maxRijen) return rijen; } else v += c;
  }
  if (v || rij.length) { rij.push(v); rijen.push(rij); }
  return rijen;
}
const MND = { jan: 0, feb: 1, mar: 2, mrt: 2, maa: 2, apr: 3, may: 4, mei: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11 };
// "Dec 30, 2026, 5:38:01 AM" of "30 dec 2026 05:38:01", altijd in UTC
export function tijdstip(s) {
  const m = s.toLowerCase().match(/[a-z]{3,}/)?.[0].slice(0, 3), j = s.match(/\b(20\d\d|19\d\d)\b/)?.[1], u = s.match(/(\d{1,2}):(\d\d)(?::(\d\d))?\s*([ap])?/i);
  const d = s.replace(/\d{1,2}:\d\d.*/, '').match(/\b(\d{1,2})\b/)?.[1];
  if (!(m in MND) || !j || !u || !d) return NaN;
  return Date.UTC(+j, MND[m], +d, u[4] ? (+u[1] % 12) + (/p/i.test(u[4]) ? 12 : 0) : +u[1], +u[2], +(u[3] ?? 0));
}
// De kolomtitels staan in de taal van je account; de eerste kolommen staan altijd in dezelfde volgorde: id, datum, naam, soort.
export const herkent = (begin) => { const [kop, r] = csv(begin.replace(/^\uFEFF/, ''), 2); return kop?.length >= 12 && /a[ck]tivi/i.test(kop.slice(0, 4).join(' ')) && /^\d+$/.test(r?.[0] ?? '') && !Number.isNaN(tijdstip(r[1] ?? '')); };

async function uitZip(f) {
  // Alleen de inhoudsopgave achteraan en het ene bestand worden gelezen, zodat ook een groot archief snel gaat.
  const staart = new Uint8Array(await f.slice(Math.max(0, f.size - 66000)).arrayBuffer()), dv = new DataView(staart.buffer);
  let e = staart.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Dit zip-bestand is niet volledig.');
  const begin = dv.getUint32(e + 16, true), lang = dv.getUint32(e + 12, true);
  if (begin === 0xffffffff) throw new Error('Dit archief is te groot om in één keer te lezen. Pak het uit en zet activities.csv hier.');
  const c = new DataView(await f.slice(begin, begin + lang).arrayBuffer());
  for (let p = 0; p + 46 <= c.byteLength && c.getUint32(p, true) === 0x02014b50;) {
    const n = c.getUint16(p + 28, true), naam = new TextDecoder().decode(new Uint8Array(c.buffer, p + 46, n));
    if (/(^|\/)activities\.csv$/i.test(naam)) {
      const soort = c.getUint16(p + 10, true), groot = c.getUint32(p + 20, true), o = c.getUint32(p + 42, true), k = new DataView(await f.slice(o, o + 30).arrayBuffer());
      const data = f.slice(o + 30 + k.getUint16(26, true) + k.getUint16(28, true)).slice(0, groot);
      return new Response(soort === 8 ? data.stream().pipeThrough(new DecompressionStream('deflate-raw')) : data).text();
    }
    p += 46 + n + c.getUint16(p + 30, true) + c.getUint16(p + 32, true);
  }
  throw new Error('In dit zip-bestand zit geen activities.csv. Is dit je archief van Strava?');
}
export async function leesStrava(f) {
  const t = (await f.slice(0, 4).text()).startsWith('PK') ? await uitZip(f) : await f.text();
  const uit = csv(t.replace(/^\uFEFF/, '')).slice(1).map((r) => ({ t: tijdstip(r[1] ?? ''), n: (r[2] ?? '').trim(), km: parseFloat((r[6] ?? '').replace(',', '.')), duur: parseFloat(r[5]) })).filter((x) => x.n && !Number.isNaN(x.t));
  if (!uit.length) throw new Error('Geen activiteiten gevonden in dit bestand.');
  return uit;
}

// Het bestand met volledige activiteiten van Strava: { soort: 'strava-activiteiten', lijst: [{ a, d, r }] }
export const isVolledig = (begin) => /^\s*\{\s*"soort"\s*:\s*"strava-activiteiten"/.test(begin);
export async function leesVolledig(f) {
  const j = JSON.parse(await f.text());
  if (!j.lijst?.length || !j.lijst.every((x) => Number.isSafeInteger(x.a?.id) && x.a.d && x.d)) throw new Error('Dit bestand is niet volledig.');
  return j.lijst;
}
// Dezelfde activiteit met twee toestellen opgenomen, of bij Garmin in stukken: dan is minstens de helft van de tijd al gedekt. Garmin gaat voor.
export function zonderDubbel(garmin, extra) {
  const vak = (a) => { const s = Date.parse(`${a.d.replace(' ', 'T')}Z`) / 1000, t = a.t ?? 0; return [s, s + (a.e > t && a.e <= 86400 ? a.e : t), t]; };
  const bezet = garmin.map(vak), uit = [];
  for (const a of [...extra].sort((x, y) => (y.l ?? 0) - (x.l ?? 0) || (y.km ?? 0) - (x.km ?? 0))) {
    const [s, e, t] = vak(a);
    if (bezet.reduce((n, [s2, e2, t2]) => n + Math.min(t2, Math.max(0, Math.min(e, e2) - Math.max(s, s2))), 0) >= 0.5 * Math.max(t, 1)) continue;
    bezet.push([s, e, t]); uit.push(a);
  }
  return uit;
}
// Een opname van Garmin van voor 2000 heeft een foute klok. Staat dezelfde rit met de juiste datum op Strava, dan valt die van Garmin weg.
export const juisteDatum = (garmin, extra) => garmin.filter((g) => g.d >= '2000' || !extra.some((a) => a.km > 0 && Math.abs(a.km - g.km) < 0.05));

const brussel = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels', dateStyle: 'short', timeStyle: 'medium' });
// Garmin geeft de plaatselijke tijd, Strava UTC. Op reis is het verschil anders dan thuis: elk verschil in hele kwartieren kan,
// zolang de afstand klopt. Thuis (Belgische tijd) gaat voor.
export function zoekNamen(garmin, strava) {
  const g = garmin.map((a) => ({ a, t: Date.parse(`${a.d.replace(' ', 'T')}Z`) })).sort((x, y) => x.t - y.t), namen = {}, bezet = new Set();
  const eerste = (t) => { let l = 0, h = g.length; while (l < h) { const m = (l + h) >> 1; if (g[m].t < t) l = m + 1; else h = m; } return l; };
  // Eerst alle mogelijke paren, dan van best naar minst goed toewijzen: bij dubbele opnames wint de best passende.
  const paren = [];
  for (const s of strava) {
    const thuis = Date.parse(`${brussel.format(s.t).replace(' ', 'T')}Z`);
    for (let i = eerste(s.t - 12.1 * 36e5); i < g.length && g[i].t <= s.t + 14.1 * 36e5; i++) {
      const { a, t } = g[i], v = Math.abs(t - thuis), rest = Math.abs(t - s.t) % 9e5, dKm = Math.abs((a.km ?? 0) - (s.km || 0));
      const zelfdeKm = a.km > 0.1 && s.km > 0.1 && dKm <= Math.max(0.15, a.km * 0.03), zelfdeDuur = s.duur > 0 && [a.t, a.e].some((x) => x > 0 && Math.abs(x - s.duur) <= 0.1 * s.duur);
      // Zelfde start; anders een andere tijdzone met dezelfde afstand; anders twee opnames van hetzelfde moment (Zwift en je horloge)
      const punten = v <= 12e4 ? (zelfdeKm ? 4 : 3) : zelfdeKm && Math.min(rest, 9e5 - rest) <= 2e4 ? 2 : v <= 6e5 && zelfdeDuur ? 1 : 0;
      if (punten) paren.push({ punten, dKm, v, a, s });
    }
  }
  paren.sort((x, y) => y.punten - x.punten || x.dKm - y.dKm || x.v - y.v);
  const klaar = new Set(); let gevonden = 0;
  for (const { a, s } of paren) if (!bezet.has(a.id) && !klaar.has(s)) { bezet.add(a.id); klaar.add(s); gevonden++; namen[a.id] = s.n; }
  return { namen, gevonden };
}
