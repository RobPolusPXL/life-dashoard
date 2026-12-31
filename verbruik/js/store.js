// Opslag: Firebase (Auth + Firestore) of, met ?demo in de URL, een lokaal bestand voor testen.
// Firestore-structuur: users/{uid}/maanden/{YYYY-MM} = { dagen: { 'YYYY-MM-DD': {sd,sn,gm,gk,gbron} },
//                                                       uren: { 'YYYY-MM-DD': [24 × m³] }, suren: { 'YYYY-MM-DD': [24 × kWh] }, piek: kW }
// Instellingen: users/{uid}/instellingen/algemeen

import { fb, logout } from '../../js/kern.js';
export { logout };

// Alles inlezen en samenvoegen tot { dagen, uren, pieken }.
export async function laadAlles(user) {
  let docs;
  if (user.demo) {
    const r = await fetch('demo/verbruik.json', { cache: 'no-store' });
    docs = r.ok ? await r.json() : {};
  } else {
    const { db, f } = fb;
    const snap = await f.getDocs(f.collection(db, 'users', user.uid, 'maanden'));
    docs = {};
    snap.forEach((d) => { docs[d.id] = d.data(); });
  }
  const dagen = {}, uren = {}, suren = {}, wuren = {}, pieken = {};
  for (const [ym, m] of Object.entries(docs)) {
    Object.assign(dagen, m.dagen || {});
    Object.assign(uren, m.uren || {});
    Object.assign(suren, m.suren || {});
    Object.assign(wuren, m.wuren || {});
    if (m.piek != null) pieken[ym] = m.piek;
  }
  return { dagen, uren, suren, wuren, pieken };
}

// Geparste exports omzetten naar maanddocumenten.
// bestaand = huidige data (voor de voorrang van dag- boven uurwaarden bij gas, en de hoogste maandpiek).
export function bouwDocs(imports, bestaand) {
  const perMaand = {};
  const M = (ym) => (perMaand[ym] ||= { dagen: {}, uren: {}, suren: {}, wuren: {} });
  for (const imp of imports) {
    for (const [d, v] of Object.entries(imp.dagen)) {
      const doel = M(d.slice(0, 7)).dagen;
      if (imp.soort === 'stroom') {
        doel[d] = { ...(doel[d] || {}), sd: v.sd ?? 0, sn: v.sn ?? 0 };
      } else if (imp.soort === 'water') {
        // Dagexport gaat voor op de som van een uurexport.
        const dagBron = imp.resolutie === 'dag';
        const huidigeBron = doel[d]?.wbron ?? bestaand.dagen[d]?.wbron;
        if (dagBron || huidigeBron !== 'dag') doel[d] = { ...(doel[d] || {}), wl: v.wl, wbron: dagBron ? 'dag' : 'uur' };
      } else {
        const dagBron = imp.resolutie === 'dag';
        const huidigeBron = doel[d]?.gbron ?? bestaand.dagen[d]?.gbron;
        if (dagBron || huidigeBron !== 'dag') {
          doel[d] = { ...(doel[d] || {}), gbron: dagBron ? 'dag' : 'uur' };
          if (v.gm != null) doel[d].gm = v.gm;
          if (v.gk != null) doel[d].gk = v.gk;
        }
      }
    }
    for (const [d, a] of Object.entries(imp.uren)) M(d.slice(0, 7)).uren[d] = a;
    for (const [d, a] of Object.entries(imp.suren || {})) M(d.slice(0, 7)).suren[d] = a;
    for (const [d, a] of Object.entries(imp.wuren || {})) M(d.slice(0, 7)).wuren[d] = a;
    // Een export die midden in een maand begint, mag een hogere piek van die maand niet overschrijven.
    for (const [ym, p] of Object.entries(imp.pieken)) M(ym).piek = Math.max(p, M(ym).piek ?? 0, bestaand.pieken[ym] ?? 0);
  }
  // Afronden om de documenten klein te houden
  const r3 = (x) => Math.round(x * 1000) / 1000;
  for (const m of Object.values(perMaand)) {
    for (const v of Object.values(m.dagen)) for (const k of ['sd', 'sn', 'gm', 'gk', 'wl']) if (v[k] != null) v[k] = r3(v[k]);
    for (const k of ['uren', 'suren', 'wuren']) {
      for (const d of Object.keys(m[k])) m[k][d] = m[k][d].map(r3);
      if (!Object.keys(m[k]).length) delete m[k];
    }
    if (m.piek != null) m.piek = r3(m.piek);
  }
  return perMaand;
}

// Een of meer geparste exports opslaan in Firestore. Geeft het aantal bijgewerkte maanden terug.
export async function bewaar(user, imports, bestaand) {
  const perMaand = bouwDocs(imports, bestaand);
  if (user.demo) return Object.keys(perMaand).length;
  const { db, f } = fb;
  const maanden = Object.entries(perMaand);
  for (let i = 0; i < maanden.length; i += 5) {
    const batch = f.writeBatch(db);
    for (const [ym, data] of maanden.slice(i, i + 5)) {
      batch.set(f.doc(db, 'users', user.uid, 'maanden', ym), data, { merge: true });
    }
    await batch.commit();
  }
  return maanden.length;
}

// Alle gegevens van de gebruiker verwijderen: verbruik (alle maanden) en instellingen.
export async function verwijderAlles(user) {
  if (user.demo) { localStorage.removeItem('verbruik-instellingen'); return 0; }
  const { db, f } = fb;
  let n = 0;
  for (const naam of ['maanden', 'instellingen']) {
    const snap = await f.getDocs(f.collection(db, 'users', user.uid, naam));
    const docs = snap.docs.filter((d) => naam !== 'instellingen' || d.id === 'algemeen'); // 'instellingen' bevat ook documenten van Loon
    for (let i = 0; i < docs.length; i += 5) {
      const batch = f.writeBatch(db);
      for (const d of docs.slice(i, i + 5)) batch.delete(d.ref);
      await batch.commit();
    }
    n += docs.length;
  }
  return n;
}

// Instellingen (voorschot, afrekeningsmaand, vergelijkingsprijzen)
export async function laadInstellingen(user) {
  if (user.demo) {
    try { return JSON.parse(localStorage.getItem('verbruik-instellingen') || '{}'); } catch { return {}; }
  }
  const { db, f } = fb;
  const snap = await f.getDoc(f.doc(db, 'users', user.uid, 'instellingen', 'algemeen'));
  return snap.exists() ? snap.data() : {};
}

export async function bewaarInstellingen(user, data) {
  if (user.demo) { localStorage.setItem('verbruik-instellingen', JSON.stringify(data)); return; }
  const { db, f } = fb;
  await f.setDoc(f.doc(db, 'users', user.uid, 'instellingen', 'algemeen'), data);
}
