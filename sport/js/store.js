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
    // Namen uit de API van Strava mogen hoogstens zeven dagen oud zijn; de taak vernieuwt ze elke nacht.
    strava: docs.strava && Date.now() - docs.strava.t < 7 * 864e5 ? JSON.parse(docs.strava.j) : {} };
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
