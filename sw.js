// Runner service worker — bump VERSION after each update you push
const VERSION = 'r1k-v7';
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname.endsWith('tile.openstreetmap.org')) return; // map tiles: network only

  // Pages: network first so updates show up, cache as offline fallback
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        const cp = res.clone();
        caches.open(VERSION).then(c => c.put('./index.html', cp));
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Everything else (icons, Leaflet from cdnjs): cache first
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok && (u.origin === location.origin || u.hostname === 'cdnjs.cloudflare.com')) {
        const cp = res.clone();
        caches.open(VERSION).then(c => c.put(req, cp));
      }
      return res;
    }))
  );
});

// tap the run notification -> bring the app back to the front
self.addEventListener('notificationclick', e => {
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ('focus' in c) return c.focus();
    return clients.openWindow('./');
  }));
});
