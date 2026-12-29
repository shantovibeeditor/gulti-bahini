// Keeps a copy of the game so solo play opens without internet. Pages: newest first. Built files: they never change, so cache first.
// In the Android app (sw.js?app) a newer version fetched by src/update.js waits in its own box; without one the files inside the app are used.
const BOX = 'gulti-v1', NEW = 'gulti-app', APP = new URL(self.location).searchParams.has('app');
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
async function appPage(req) {
  const box = await caches.open(NEW), page = await box.match('/index.html'), own = () => fetch(req.url); if (!page) return own();
  try {
    const [mine, inApp, n] = await Promise.all([box.match('/version.json').then(r => r.json()), fetch('/version.json', { cache: 'no-store' }).then(r => r.json()), box.match('/tries').then(r => r ? r.text() : 0)]);
    if (inApp.build >= mine.build || +n > 3) { await caches.delete(NEW); return own(); } // the app itself is newer now, or this version did not start four times in a row
    await box.put('/tries', new Response(String(+n + 1)));
  } catch { await caches.delete(NEW); return own(); }
  return page;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.apk') || u.pathname.endsWith('/version.json')) return;
  if (APP) { if (e.request.mode === 'navigate') e.respondWith(appPage(e.request)); else if (u.pathname.startsWith('/assets/')) e.respondWith(caches.open(NEW).then(b => b.match(u.pathname)).then(r => r || fetch(e.request))); return; }
  const keep = r => { if (r.ok) { const c = r.clone(); caches.open(BOX).then(b => b.put(u.pathname, c)); } return r; };
  if (e.request.mode === 'navigate') e.respondWith(fetch(new Request(e.request, { cache: 'no-cache' })).then(keep).catch(() => caches.match(u.pathname)));
  else if (u.pathname.includes('/assets/')) e.respondWith(caches.match(u.pathname).then(r => r || fetch(e.request).then(keep)));
  else e.respondWith(fetch(e.request).then(keep).catch(() => caches.match(u.pathname)));
});
