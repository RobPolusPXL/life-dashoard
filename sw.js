// App-bestanden cachen zodat de app snel opent en offline start. Data komt uit Firestore (eigen offline cache).
const VOOR = 'dashboard-', CACHE = `${VOOR}v35`;
const BESTANDEN = ['./', 'index.html', 'manifest.webmanifest', 'firebase-config.js', 'icons/icon.svg', 'fonts/vlaggen.woff2',
  ...['app', 'vlaggen', 'basis', 'verbruik', 'sparen', 'uitgaven', 'verzekeringen', 'sport', 'breed'].map((f) => `css/${f}.css`),
  ...['app', 'breed', 'kern', 'tip', 'overzicht', 'gegevens', 'ui', 'charts'].map((f) => `js/${f}.js`),
  ...['app', 'berekeningen', 'charts', 'fluvius', 'indexen', 'kosten', 'plaats', 'store', 'tarieven', 'water'].map((f) => `verbruik/js/${f}.js`),
  ...['app', 'loonfiche', 'store', 'timestatement', 'werk'].map((f) => `loon/js/${f}.js`),
  ...['app', 'lezen', 'store'].map((f) => `sparen/js/${f}.js`),
  ...['app', 'lezen', 'store'].map((f) => `uitgaven/js/${f}.js`),
  ...['app', 'mock'].map((f) => `verzekeringen/js/${f}.js`),
  ...['app', 'activiteit', 'basis', 'koppeling', 'lijst', 'records', 'store', 'strava'].map((f) => `sport/js/${f}.js`)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BESTANDEN.map((b) => new Request(b, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Alleen eigen oude caches wissen: de andere apps op robpoluspxl.github.io delen dezelfde opslag.
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(VOOR) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Eerst netwerk (altijd de nieuwste versie), cache als je offline bent.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    if (r.ok) { const kopie = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, kopie)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
