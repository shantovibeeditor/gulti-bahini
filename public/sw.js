// Keeps a copy of the game so solo play opens without internet. Pages: newest first. Built files: they never change, so cache first.
const BOX = 'gulti-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.apk')) return;
  const keep = r => { if (r.ok) { const c = r.clone(); caches.open(BOX).then(b => b.put(u.pathname, c)); } return r; };
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).then(keep).catch(() => caches.match(u.pathname)));
  else if (u.pathname.includes('/assets/')) e.respondWith(caches.match(u.pathname).then(r => r || fetch(e.request).then(keep)));
  else e.respondWith(fetch(e.request).then(keep).catch(() => caches.match(u.pathname)));
});
