// Spaarverrichtingen: users/{uid}/sparen/verrichtingen = { lijst: [{ datum, soort, bedrag, saldo }] }, oud naar nieuw.
import { fb } from '../../js/kern.js';

const ref = (user) => fb.f.doc(fb.db, 'users', user.uid, 'sparen', 'verrichtingen');

export async function laad(user) {
  if (user.demo) { const r = await fetch('demo/sparen.json', { cache: 'no-store' }); return r.ok ? r.json() : []; }
  const snap = await fb.f.getDoc(ref(user));
  return snap.exists() ? snap.data().lijst || [] : [];
}
export async function bewaar(user, lijst) { if (!user.demo) await fb.f.setDoc(ref(user), { lijst }); }
export async function verwijder(user) { if (!user.demo) await fb.f.deleteDoc(ref(user)); }
