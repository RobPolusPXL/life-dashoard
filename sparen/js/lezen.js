// Leest verrichtingen van een spaarrekening uit een CSV. Kolommen worden op naam herkend:
// datum, bedrag en saldo zijn nodig; soort of omschrijving bepaalt het type verrichting.
// Rekeningnummers, namen en omschrijvingen worden niet bewaard.

function rijen(tekst) {
  const t = tekst.replace(/^\uFEFF/, '');
  const kop = t.slice(0, t.search(/\r?\n|$/));
  const sep = [';', '\t', ','].map((s) => [s, kop.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const uit = [[]]; let cel = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cel += '"'; i++; } else q = false; } else cel += c; }
    else if (c === '"') q = true;
    else if (c === sep) { uit.at(-1).push(cel); cel = ''; }
    else if (c === '\n') { uit.at(-1).push(cel); cel = ''; uit.push([]); }
    else if (c !== '\r') cel += c;
  }
  uit.at(-1).push(cel);
  return uit.filter((r) => r.some((x) => x.trim()));
}

export function getal(s) {
  let t = String(s).replace(/[^\d,.+-]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  return t && Number.isFinite(+t) ? Math.round(+t * 100) / 100 : null;
}
function datum(s) {
  let m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
}
const SOORTEN = ['Automatisch sparen', 'Eigen storting', 'Opname', 'Rente'];
function soortVan(tekst, bedrag) {
  const vast = SOORTEN.find((s) => s.toLowerCase() === tekst.trim().toLowerCase());
  if (vast) return vast;
  if (/rente|interest|getrouwheid/i.test(tekst)) return 'Rente';
  if (bedrag < 0) return 'Opname';
  return /automatisch|doorlopend|spaarplan/i.test(tekst) ? 'Automatisch sparen' : 'Eigen storting';
}

export function leesCsv(tekst) {
  const [kop, ...rest] = rijen(tekst);
  const k = (re) => (kop || []).findIndex((x) => re.test(x.trim()));
  const kd = k(/^datum/i), kb = k(/^bedrag/i), ks = k(/^saldo/i), ko = [k(/^soort/i), k(/^omschrijving/i)].find((i) => i >= 0);
  if (kd < 0 || kb < 0 || ks < 0) throw new Error('Kolommen datum, bedrag en saldo niet gevonden.');
  const lijst = rest.map((r, i) => {
    const x = { datum: datum(r[kd] ?? ''), bedrag: getal(r[kb] ?? ''), saldo: getal(r[ks] ?? '') };
    if (!x.datum || x.bedrag == null || x.saldo == null) throw new Error(`Regel ${i + 2} is niet leesbaar.`);
    return { ...x, soort: soortVan(ko == null ? '' : r[ko] ?? '', x.bedrag) };
  });
  if (!lijst.length) throw new Error('Geen verrichtingen gevonden.');
  if (lijst[0].datum > lijst.at(-1).datum) lijst.reverse(); // nieuwste eerst → oudste eerst
  return lijst;
}

const sleutel = (x) => `${x.datum}|${x.bedrag}|${x.saldo}`;
// Bestaande en nieuwe verrichtingen samenvoegen; wat er al staat, komt er niet dubbel in.
export function voegSamen(oud, nieuw) {
  const er = new Set(oud.map(sleutel));
  const extra = nieuw.filter((x) => !er.has(sleutel(x)));
  const lijst = [...oud, ...extra].sort((a, b) => a.datum.localeCompare(b.datum)); // stabiel: volgorde binnen een dag blijft
  return { lijst, nieuw: extra.length, breuken: breuken(lijst) };
}
// Datums waarop het saldo niet aansluit op de vorige verrichting: dan ontbreekt er iets.
export const breuken = (lijst) => lijst.filter((x, i) => i && Math.abs(lijst[i - 1].saldo + x.bedrag - x.saldo) > 0.005).map((x) => x.datum);
