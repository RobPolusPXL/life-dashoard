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
  sport: { naam: 'Fietsen en sport', kleur: '#22d3ee', re: /futurum|bike|mantel|decathlon|cycl|velo\b|fiets|garmin|wahoo|chronorace|datasport|sport|a\.?s\.?adventure|bergfreunde/i },
  eten: { naam: 'Eten en drinken', kleur: '#84cc16', re: /colruyt|delhaize|\baldi\b|\blidl\b|carrefour|albert heijn|\bjumbo\b|\bspar\b|super ?m(arket|arkt|ercado)|konzum|mercator|restaurant|ristorante|trattoria|osteria|konoba|pizz|brasserie|bistro|caf[eé]|coffee|starbucks|bakker|bakery|frituur|takeaway|uber ?eats|deliveroo|mc ?donald|burger|\bkfc\b|quick\b|sushi|gelat|\bgrill\b|\bpub\b/i },
  auto: { naam: 'Auto en vervoer', kleur: '#e5e7eb', re: /\bq8\b|shell|texaco|lukoil|esso\b|total ?energies|\bomv\b|\bina\b|petrol|benzin|tankst|\beni\b|parking|parkeer|q-?park|indigo|easypark|4411|autostrad|vignet|asfinag|\bdars\b|telepass|car ?wash|nissan|\bnmbs\b|de lijn|\buber\b|\bbolt\b/i },
  reis: { naam: 'Reizen', kleur: '#338ced', re: /booking|airbnb|camping|hotel|hostel|expedia|agoda|ryanair|airlines|airways|\btui\b|transavia|wizz|easyjet|eurostar|flixbus|sncf|trainline|rentalcars|\bhertz\b|sixt|pagopa|getyourguide|tripadvisor|airport|duty free/i },
  uitstap: { naam: 'Uitstappen', kleur: '#f2d14c', re: /phantasialand|gardaland|cirque|efteling|plopsa|bobbejaan|walibi|ticket|kinepolis|cinema|mus[eé]|concert|theat|pretpark|\bzoo\b|pairi daiza|festival|eventbrite/i },
  kleding: { naam: 'Kleding', kleur: '#ec4899', re: /zalando|bestseller|\bh ?& ?m\b|\bzara\b|jack ?& ?jones|asos|about you|schoen|torfs|\bc ?& ?a\b|primark|uniqlo|levi/i },
  huis: { naam: 'Huis en tuin', kleur: '#00a888', re: /ikea|brico|\bgamma\b|\bhubo\b|\baction\b|\bhema\b|leen bakker|aveve|dreamland|jysk|kwantum|tuin/i },
  tech: { naam: 'Elektronica en apps', kleur: '#e76624', re: /coolblue|media ?markt|krefel|vanden borre|alternate|megekko|azerty|google|apple|microsoft|azure|github|jetbrains|steam|playstation|nintendo|xbox|namecheap|hetzner|digitalocean|combell|one\.com/i },
  gezond: { naam: 'Gezondheid', kleur: '#eb6263', re: /apothe|pharma|farma|tandarts|kruidvat|optiek|kine\b|ziekenhuis/i },
  online: { naam: 'Webwinkels', kleur: '#9887ef', re: /amazon|amzn|\bbol\b|bol\.com|aliexpress|\btemu\b|vinted|etsy|ebay|2dehands/i },
  andere: { naam: 'Andere', kleur: '#7A828F' },
};
const EIGEN_KLEUR = ['#5ec8a0', '#d28e05', '#6b9cf5', '#d46fd0', '#b5c95a'];
// Ook zelfgemaakte categorieën: die hebben als sleutel 'eigen:Naam'.
export function catVan(k) {
  if (CAT[k]) return CAT[k];
  const naam = k.replace(/^eigen:/, '');
  return { naam, kleur: EIGEN_KLEUR[[...naam].reduce((a, c) => a + c.charCodeAt(0), 0) % EIGEN_KLEUR.length] };
}
const ABO = [[/zwift/i, 'Zwift'], [/disney ?(plus|\+)/i, 'Disney Plus'], [/^join\b/i, 'JOIN'], [/eurosport/i, 'Eurosport'], [/netflix/i, 'Netflix'], [/spotify/i, 'Spotify'], [/streamz/i, 'Streamz'], [/\bhbo|^max\b/i, 'HBO Max'],
  [/strava/i, 'Strava'], [/google ?\*? ?one/i, 'Google One'], [/youtube/i, 'YouTube'], [/icloud/i, 'iCloud'], [/prime video|amazon prime/i, 'Amazon Prime'], [/claude|anthropic/i, 'Claude'], [/openai|chatgpt/i, 'ChatGPT'], [/microsoft 365/i, 'Microsoft 365'], [/trainingpeaks/i, 'TrainingPeaks'], [/komoot/i, 'Komoot'],
  [/torbox/i, 'TorBox'], [/real-?debrid/i, 'Real-Debrid'], [/nordvpn|nord ?security/i, 'NordVPN'], [/surfshark/i, 'Surfshark'], [/proton/i, 'Proton'], [/dropbox/i, 'Dropbox'], [/adobe/i, 'Adobe'], [/patreon/i, 'Patreon'], [/audible/i, 'Audible'], [/\bdazn\b/i, 'DAZN'], [/paramount/i, 'Paramount+'], [/discovery ?(plus|\+)/i, 'discovery+'], [/canva\b/i, 'Canva']];
const dag = (d) => Date.parse(`${d}T00:00:00Z`) / 864e5;
// Naam van de winkel zonder de wisselende bestelcode erachter. Bij een betaaldienst is het stuk na de * net de winkel.
export function winkel(n) {
  const [voor, ...na] = n.split('*'), dienst = /^(paypal|google|sumup|sq|ccv|zettle|klarna|stripe|mollie|pp)\s*$/i.test(voor.trim());
  const s = (dienst && na.length ? `${voor} ${na.join(' ')}` : voor).split(/\s+/).filter((w) => !/\d/.test(w) || /^[a-z]+\d?$|\.(com|be|nl|eu)/i.test(w)).join(' ');
  return (s || n).toLowerCase().replace(/[^a-zà-ÿ0-9]+/g, ' ').trim() || n.toLowerCase();
}
const ritme = (n) => (n >= 26 && n <= 35 ? 'maand' : n >= 84 && n <= 98 ? 'kwartaal' : n >= 175 && n <= 192 ? 'halfjaar' : n >= 350 && n <= 380 ? 'jaar' : null);
// Minstens drie betalingen, meestal met hetzelfde ritme ertussen, en bedragen die dicht bij elkaar liggen (wisselkoers, prijsstijging).
function komtTerug(l) {
  if (l.length < 3) return false;
  const b = l.map((x) => -x.b), r = l.slice(1).map((x, i) => ritme(dag(x.d) - dag(l[i].d))), tel = Object.values(Object.groupBy(r.filter(Boolean), (x) => x)).map((x) => x.length);
  return Math.max(...b) <= 1.6 * Math.min(...b) && Math.max(0, ...tel) >= 2 && Math.max(0, ...tel) >= 0.6 * r.length;
}

// koppel: eigen keuzes, { winkel: categorie }. Die gaan altijd voor op de automatische herkenning.
// Geeft { uitgaven: [{ d, n, b, netto, w, cat, abo }], abos: [...] }. Een terugbetaling gaat af van de aankoop bij dezelfde winkel.
export function verwerk(lijst, koppel = {}) {
  const u = lijst.map((x) => { const w = winkel(x.n); return { ...x, w, netto: x.b < 0 ? -x.b : 0, abo: koppel[w] && koppel[w] !== 'abo' ? null : ABO.find(([re]) => re.test(x.n))?.[1] ?? (koppel[w] === 'abo' ? w : null) }; });
  for (const t of u.filter((x) => x.b > 0)) {
    let rest = t.b;
    const eerder = u.filter((x) => x.b < 0 && x.netto > 0 && x.d <= t.d && x.w === t.w).sort((a, b) => (b.netto === t.b) - (a.netto === t.b) || (a.d < b.d ? 1 : -1));
    for (const x of eerder) { const af = Math.min(rest, x.netto); x.netto = Math.round((x.netto - af) * 100) / 100; rest = Math.round((rest - af) * 100) / 100; if (!rest) break; }
  }
  const vrij = u.filter((x) => x.b < 0 && !x.abo && !koppel[x.w]);
  for (const per of [Map.groupBy(vrij, (x) => x.w), Map.groupBy(vrij, (x) => `${x.w}|${x.b}`)]) for (const l of per.values()) if (komtTerug(l)) for (const x of l) x.abo = x.w;
  for (const x of u) x.cat = koppel[x.w] ?? (x.abo ? 'abo' : Object.keys(CAT).find((k) => CAT[k].re?.test(x.n)) ?? 'andere');

  const abos = [...Map.groupBy(u.filter((x) => x.abo && x.b < 0), (x) => x.abo)].map(([naam, l]) => {
    const laatste = l.at(-1), zelfde = l.filter((x) => x.b === laatste.b);
    // Het ritme volgt uit de tijd tussen twee gelijke betalingen; een nieuw bedrag vlak na een maandprijs kan ook het ritme van ervoor hebben.
    let r = zelfde.length > 1 ? ritme(dag(laatste.d) - dag(zelfde.at(-2).d)) : null;
    if (!r && l.length > 1 && Math.abs(laatste.b) < 1.5 * Math.abs(l.at(-2).b)) r = ritme(dag(laatste.d) - dag(l.at(-2).d));
    if (!r && naam === 'Disney Plus' && laatste.b < -50) r = 'jaar';
    return { naam: ABO.some(([, n]) => n === naam) ? naam : laatste.n, prijs: -laatste.b, ritme: r, laatste: laatste.d, betalingen: l };
  }).sort((a, b) => (a.laatste < b.laatste ? 1 : -1));
  return { uitgaven: u, abos };
}
