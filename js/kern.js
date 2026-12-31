// Eén login en één database voor alle onderdelen (Verbruik, Loon, Sparen).
// Met ?demo in de URL draait alles op lokale testbestanden in demo/ (niet in git).
import { firebaseConfig } from '../firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';
export const DEMO = new URLSearchParams(location.search).has('demo');

export let fb = null; // { auth, db, a: authModule, f: firestoreModule }
let klaar = null;

export function init(onUser) { klaar = start(onUser); return klaar; }

async function start(onUser) {
  if (DEMO) { onUser({ uid: 'demo', displayName: 'Demo', demo: true }); return; }
  const [{ initializeApp }, a, f] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore.js`),
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = a.getAuth(app);
  const db = f.initializeFirestore(app, { localCache: f.persistentLocalCache() });
  fb = { auth, db, a, f };
  a.getRedirectResult(auth).catch(() => {});
  a.onAuthStateChanged(auth, onUser);
}

export async function login() {
  await klaar;
  if (!fb) throw new Error('Firebase is niet geladen. Herlaad de pagina.');
  const { auth, a } = fb;
  const provider = new a.GoogleAuthProvider();
  try { await a.signInWithPopup(auth, provider); }
  catch (e) {
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') await a.signInWithRedirect(auth, provider);
    else throw e;
  }
}

export async function logout() { if (fb) await fb.a.signOut(fb.auth); }

// Een onderdeel meldt dat zijn gegevens geladen of veranderd zijn (het overzicht luistert hiernaar).
export const gewijzigd = () => document.dispatchEvent(new Event('gegevens'));
