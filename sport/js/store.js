// Opslag van Sport. De nachtelijke taak (repo dashboard-taken) vult dit vanuit Garmin; het dashboard leest alleen.
// Firestore: users/{uid}/sport/jaar-YYYY = { lijst: [activiteiten] }, sport/gewicht = { dagen: { datum: kg } }, sport/status
//            users/{uid}/sportdetail/{id} = meetpunten, rondes en zones van één activiteit
import { fb } from '../../js/kern.js';

let demo = null;
const demoLaden = async () => (demo ||= await fetch('demo/sport.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { sport: {}, sportdetail: {} })));

export async function laad(user) {
  const docs = {};
  if (user.demo) Object.assign(docs, (await demoLaden()).sport);
  else (await fb.f.getDocs(fb.f.collection(fb.db, 'users', user.uid, 'sport'))).forEach((d) => { docs[d.id] = d.data(); });
  return { lijst: Object.entries(docs).filter(([k]) => k.startsWith('jaar-')).flatMap(([, d]) => d.lijst).sort((a, b) => (a.d < b.d ? -1 : 1)), gewicht: docs.gewicht?.dagen ?? {}, status: docs.status ?? null, records: JSON.parse(docs.records?.j ?? '{}'),
    // Activiteiten die alleen op Strava stonden, één keer ingelezen uit een bestand. Hun details staan gewoon bij sportdetail.
    extra: docs['strava-activiteiten']?.lijst ?? [], extraRecords: JSON.parse(docs['strava-activiteiten']?.r ?? '{}'),
    // Namen uit de API van Strava mogen hoogstens zeven dagen oud zijn; de taak vernieuwt ze elke nacht.
    strava: docs.strava && Date.now() - docs.strava.t < 7 * 864e5 ? JSON.parse(docs.strava.j) : {} };
}
// lijst: [{ a: activiteit, d: details, r: records }]. Eerst de details, dan pas de lijst: valt het stil, dan staat er niets half in.
export async function bewaarExtra(user, lijst, r, nieuw, voortgang = () => {}) {
  if (user.demo) { const d = await demoLaden(); for (const x of nieuw) d.sportdetail[x.a.id] = x.d; return; }
  const { db, f } = fb;
  for (let i = 0; i < nieuw.length; i += 10) {
    const b = f.writeBatch(db); for (const x of nieuw.slice(i, i + 10)) b.set(f.doc(db, 'users', user.uid, 'sportdetail', String(x.a.id)), x.d);
    await b.commit(); voortgang(Math.min(i + 10, nieuw.length));
  }
  await f.setDoc(f.doc(db, 'users', user.uid, 'sport', 'strava-activiteiten'), { lijst, r: JSON.stringify(r) });
}
// Eigen keuzes, los van wat de taak ophaalt: users/{uid}/instellingen/sport
// = { namen: uit Strava { id: naam }, hand: zelf aangepast { id: naam }, uit: telt niet mee { record: [id] }, weg: verwijderd uit het dashboard [id] }
const keuzes = (user) => fb.f.doc(fb.db, 'users', user.uid, 'instellingen', 'sport');
export async function laadKeuzes(user) { if (user.demo) return {}; const s = await fb.f.getDoc(keuzes(user)); return s.exists() ? s.data() : {}; }
export async function bewaarKeuzes(user, { namen, hand, uit, weg }) { if (!user.demo) await fb.f.setDoc(keuzes(user), { namen, hand, uit, weg }); }
export async function detail(user, id) {
  if (user.demo) return (await demoLaden()).sportdetail[id] ?? null;
  const s = await fb.f.getDoc(fb.f.doc(fb.db, 'users', user.uid, 'sportdetail', String(id)));
  return s.exists() ? s.data() : null;
}
