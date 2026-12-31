// Alles offline. De versie wordt gezet door tools/versie.mjs, zodat alle bestanden altijd samen vernieuwen.
const VERSIE = '5e0221781d7d';
const BESTANDEN = ['./', 'index.html', 'stijl.css', 'app.js', 'thema.js', 'schud.js', 'premium.js', 'winkel.js', 'shop.js', 'slang.js', 'spel.js', 'teken2d.js', 'teken3d.js', 'shaders.js', 'premium-licht.png', 'premium-donker.png', 'kern.js', 'data.js', 'manifest.webmanifest', 'icoon-180.png', 'icoon-512.png'];
const NAAM = 'pijl-' + VERSIE;
addEventListener('install', e => e.waitUntil(caches.open(NAAM)
  .then(c => c.addAll(BESTANDEN.map(b => new Request(b, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n.startsWith('pijl-') && n !== NAAM).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAAM).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
