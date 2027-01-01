// Leest een afschrift van de KBC-Kredietkaart (PDF), deelt uitgaven in en herkent abonnementen.

export const isKredietkaart = (paginas) => /KBC-Kredietkaart/i.test((paginas[0] ?? []).map((i) => i.str).join(' '));

// Afrekeningen tussen kaart en rekening zijn geen uitgaven (en er staat een rekeningnummer in).
const AFREKENING = /^(overdracht naar bankrekening|terugbetaling via je kbc)/i;

export function leesAfschrift(paginas) {
  const lijst = []; let afrekeningen = 0;
  for (const items of paginas) {
    const regels = [];
    for (const i of items) { if (!i.str.trim()) continue; const r = regels.find((x) => Math.abs(x.y - i.y) < 3); if (r) r.i.push(i); else regels.push({ y: i.y, i: [i] }); }
    for (const r of regels) {
      const m = r.i.sort((a, b) => a.x - b.x).map((i) => i.str.trim()).join(' ').match(/^(\d\d)-(\d\d)-(\d{4})\s+(.+?)\s+([-+]?[\d.]+,\d\d)\s*EUR$/);
      if (!m) continue;
      if (AFREKENING.test(m[4])) { afrekeningen++; continue; }
      lijst.push({ d: `${m[3]}-${m[2]}-${m[1]}`, n: m[4].replace(/\s+/g, ' ').replace(/\d{9,}/g, '').trim(), b: +m[5].replace(/\./g, '').replace(',', '.') });
    }
  }
  if (!lijst.length) throw new Error('Geen uitgaven gevonden in dit afschrift.');
  return { lijst, afrekeningen };
}

// Samenvoegen zonder dubbels. Twee gelijke aankopen op één dag in hetzelfde afschrift blijven wel allebei staan.
export function voegSamen(oud, nieuw) {
  const sleutel = (x) => `${x.d}|${x.n}|${x.b}`, over = new Map();
  for (const x of oud) over.set(sleutel(x), (over.get(sleutel(x)) ?? 0) + 1);
  const erbij = nieuw.filter((x) => { const k = sleutel(x), n = over.get(k) ?? 0; if (n) { over.set(k, n - 1); return false; } return true; });
  return { lijst: [...oud, ...erbij].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)), nieuw: erbij };
}

export const CAT = {
  abo: { naam: 'Abonnementen', kleur: '#a855f7' },
  reis: { naam: 'Reizen', kleur: '#338ced', re: /booking|airbnb|camping|hotel|hostel|ryanair|brussels airlines|tui|eurostar|flixbus|nmbs|sncf|pagopa|\beni\b|shell|total ?energies|esso|autostrad|vignet|parking/i },
  sport: { naam: 'Fietsen en sport', kleur: '#22d3ee', re: /futurum|bike|mantel|decathlon|cycl|velo|fiets|garmin|wahoo|chronorace|datasport|strava|sport/i },
  uitstap: { naam: 'Uitstappen', kleur: '#f2d14c', re: /phantasialand|gardaland|cirque|efteling|plopsa|bobbejaan|walibi|ticket|kinepolis|museum|concert|theater|pretpark/i },
  kleding: { naam: 'Kleding', kleur: '#ec4899', re: /zalando|bestseller|h ?& ?m\b|zara|jack ?& ?jones|asos|about you|schoen|torfs/i },
  online: { naam: 'Webwinkels en apps', kleur: '#e76624', re: /amazon|amzn|bol\.com|coolblue|google|apple|paypal|aliexpress|steam|microsoft/i },
  andere: { naam: 'Andere', kleur: '#7A828F' },
};
const ABO = [[/zwift/i, 'Zwift'], [/disney ?(plus|\+)/i, 'Disney Plus'], [/^join\b/i, 'JOIN'], [/eurosport/i, 'Eurosport'], [/netflix/i, 'Netflix'], [/spotify/i, 'Spotify'], [/streamz/i, 'Streamz'], [/hbo|^max\b/i, 'HBO Max'],
  [/strava/i, 'Strava'], [/google one/i, 'Google One'], [/youtube/i, 'YouTube'], [/icloud/i, 'iCloud'], [/prime video|amazon prime/i, 'Amazon Prime'], [/claude|anthropic/i, 'Claude'], [/openai|chatgpt/i, 'ChatGPT'], [/microsoft 365/i, 'Microsoft 365'], [/trainingpeaks/i, 'TrainingPeaks'], [/komoot/i, 'Komoot']];
const dag = (d) => Date.parse(`${d}T00:00:00Z`) / 864e5;
export const winkel = (n) => n.toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const ritme = (n) => (n >= 26 && n <= 35 ? 'maand' : n >= 84 && n <= 98 ? 'kwartaal' : n >= 175 && n <= 192 ? 'halfjaar' : n >= 350 && n <= 380 ? 'jaar' : null);

// Geeft { uitgaven: [{ d, n, b, netto, cat, abo }], abos: [...] }. Een terugbetaling gaat af van de aankoop bij dezelfde winkel.
export function verwerk(lijst) {
  const u = lijst.map((x) => ({ ...x, netto: x.b < 0 ? -x.b : 0, abo: ABO.find(([re]) => re.test(x.n))?.[1] ?? null }));
  for (const t of u.filter((x) => x.b > 0)) {
    let rest = t.b;
    const eerder = u.filter((x) => x.b < 0 && x.netto > 0 && x.d <= t.d && winkel(x.n) === winkel(t.n)).sort((a, b) => (b.netto === t.b) - (a.netto === t.b) || (a.d < b.d ? 1 : -1));
    for (const x of eerder) { const af = Math.min(rest, x.netto); x.netto = Math.round((x.netto - af) * 100) / 100; rest = Math.round((rest - af) * 100) / 100; if (!rest) break; }
  }
  // Onbekende namen die drie keer na elkaar met een vast ritme en hetzelfde bedrag terugkomen, zijn ook een abonnement.
  const per = Map.groupBy(u.filter((x) => x.b < 0 && !x.abo), (x) => `${winkel(x.n)}|${x.b}`);
  for (const l of per.values()) if (l.length >= 3 && l.every((x, i) => !i || ritme(dag(x.d) - dag(l[i - 1].d)))) for (const x of l) x.abo = x.n;
  for (const x of u) x.cat = x.abo ? 'abo' : Object.keys(CAT).find((k) => CAT[k].re?.test(x.n)) ?? 'andere';

  const abos = [...Map.groupBy(u.filter((x) => x.abo && x.b < 0), (x) => x.abo)].map(([naam, l]) => {
    const laatste = l.at(-1), zelfde = l.filter((x) => x.b === laatste.b);
    // Het ritme volgt uit de tijd tussen twee gelijke betalingen; een nieuw bedrag vlak na een maandprijs kan ook het ritme van ervoor hebben.
    let r = zelfde.length > 1 ? ritme(dag(laatste.d) - dag(zelfde.at(-2).d)) : null;
    if (!r && l.length > 1 && Math.abs(laatste.b) < 1.5 * Math.abs(l.at(-2).b)) r = ritme(dag(laatste.d) - dag(l.at(-2).d));
    if (!r && naam === 'Disney Plus' && laatste.b < -50) r = 'jaar';
    return { naam, prijs: -laatste.b, ritme: r, laatste: laatste.d, betalingen: l };
  }).sort((a, b) => (a.laatste < b.laatste ? 1 : -1));
  return { uitgaven: u, abos };
}
