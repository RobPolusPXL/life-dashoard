// Uitgaven met de kredietkaart: users/{uid}/uitgaven/{jaar} = { lijst: [{ d: datum, n: omschrijving, b: bedrag }] }
// Meer wordt niet bewaard: geen kaartnummer, rekeningnummer of naam.
import { fb } from '../../js/kern.js';

export async function laad(user) {
  if (user.demo) { const r = await fetch('demo/uitgaven.json', { cache: 'no-store' }); return r.ok ? r.json() : []; }
  const uit = []; (await fb.f.getDocs(fb.f.collection(fb.db, 'users', user.uid, 'uitgaven'))).forEach((d) => uit.push(...(d.data().lijst || [])));
  return uit;
}
export async function bewaar(user, lijst, jaren) {
  if (user.demo) return;
  const batch = fb.f.writeBatch(fb.db);
  for (const j of jaren) batch.set(fb.f.doc(fb.db, 'users', user.uid, 'uitgaven', j), { lijst: lijst.filter((x) => x.d.startsWith(j)) });
  await batch.commit();
}
