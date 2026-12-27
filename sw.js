const V = 'ivy-2', SUBORY = ['./', 'index.html', 'styl.css', 'app.js', 'partia.js', 'postup.js', 'piesne.js', 'midi.js', 'prepis.js', 'ton.js', 'gitara.js', 'manifest.webmanifest', 'ikony/180.png', 'ikony/192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SUBORY.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('ivy-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Najprv sieť, bez internetu uložená kópia. Ukladá sa aj písmo.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith(fetch(e.request, u.origin === location.origin ? { cache: 'no-cache' } : {}).then(r => { if (r.ok || r.type === 'opaque') { const k = r.clone(); e.waitUntil(caches.open(V).then(c => c.put(e.request, k))); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: u.origin === location.origin })) || Response.error()));
});
