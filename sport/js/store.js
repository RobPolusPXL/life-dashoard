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
  return { lijst: Object.entries(docs).filter(([k]) => k.startsWith('jaar-')).flatMap(([, d]) => d.lijst).sort((a, b) => (a.d < b.d ? -1 : 1)), gewicht: docs.gewicht?.dagen ?? {}, status: docs.status ?? null };
}
export async function detail(user, id) {
  if (user.demo) return (await demoLaden()).sportdetail[id] ?? null;
  const s = await fb.f.getDoc(fb.f.doc(fb.db, 'users', user.uid, 'sportdetail', String(id)));
  return s.exists() ? s.data() : null;
}
