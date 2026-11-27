const CACHE = 'qec-v3';
const FILES = ['./', 'index.html', 'style.css?v=2', 'db.js?v=3', 'bot.js?v=3', 'ui.js?v=3', 'sql-wasm.js', 'sql-wasm.wasm', 'manifest.webmanifest',
  'logo-day.png', 'logo-night.png', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: false }).then(hit => hit || fetch(e.request).then(r => {
    if (r && r.ok && new URL(e.request.url).origin === location.origin) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => e.request.mode === 'navigate' ? caches.match('index.html') : undefined)));
});
