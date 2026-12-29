// One-tap update. The website lists its newest build in version.json; the browser just loads the page again, the Android app
// fetches the files it does not have yet and sw.js serves them from then on, so nobody has to install the APK again.
import { PUBLIC_URL } from './config.js';
/** Set by vite.config.js: seconds since 1970 when this copy was built, 0 while developing. */
export const BUILD = typeof __BUILD__ === 'undefined' ? 0 : __BUILD__;
const APP = 'gulti-app', BOX = 'gulti-v1', native = () => !!window.Capacitor?.isNativePlatform?.(), acted = () => new URLSearchParams(location.search).get('app'); // ?app=<address> lets the tests play the Android app in a desktop browser
const inside = () => native() || !!acted(), WEB = () => native() ? PUBLIC_URL : acted() || './';
let next = null;
/** The newest version when it is newer than this one, null when there is none. Throws without internet. */
export async function check() { const r = await fetch(WEB() + 'version.json?' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('version ' + r.status); const j = await r.json(); return next = BUILD && j.build > BUILD ? j : null; }
export const waiting = () => next;
async function fetchAll(list, put, step) {
  const all = list.reduce((a, f) => a + f[1], 0) || 1, todo = [...list]; let got = 0; step(0);
  await Promise.all([1, 2, 3, 4].map(async () => { for (let f; f = todo.shift();) { const r = await fetch(WEB() + f[0], { cache: 'no-cache' }), b = r.ok && await r.blob(); if (!b || b.size !== f[1]) { todo.length = 0; throw new Error('bad file ' + f[0]); } await put(f[0], b, r.headers.get('content-type')); step((got += f[1]) / all); } }));
}
/** Fetches the newest version and starts it. `step` hears how far it is, 0 to 1. Returns 'apk' when the app itself is too old for it. */
export async function update(step = () => {}, whole = false) {
  const j = next || await check(); if (!j) return 'new';
  if (inside()) {
    const own = await (await fetch('version.json', { cache: 'no-store' })).json(); if (j.apk > own.apk) return 'apk';
    const box = await caches.open(APP), name = r => new URL(r.url).pathname.slice(1), has = new Set([...own.files.map(f => f[0]), ...(await box.keys()).map(name)]), put = (n, b, type) => box.put('/' + n, new Response(b, { headers: { 'content-type': type || 'application/octet-stream' } }));
    await fetchAll(j.files.filter(f => !has.has(f[0])), put, step); const page = await (await fetch(WEB() + 'index.html?' + j.build, { cache: 'no-store' })).blob(); if (page.size !== j.page) throw new Error('page and list do not match');
    await put('tries', new Blob(['0']), 'text/plain'); await put('version.json', new Blob([JSON.stringify(j)]), 'application/json'); await put('index.html', page, 'text/html; charset=utf-8'); // the page comes last: until then the old version stays
    const keep = new Set([...j.files.map(f => f[0]), 'tries', 'version.json', 'index.html']); for (const r of await box.keys()) if (!keep.has(name(r))) await box.delete(r); navigator.storage?.persist?.().catch?.(() => {});
  } else {
    await fetch(location.pathname, { cache: 'reload' }); // the browser may hold the old page for ten minutes
    if (whole && 'caches' in window) { const box = await caches.open(BOX), has = new Set((await box.keys()).map(r => new URL(r.url).pathname)), at = n => new URL(n, location.href).pathname; await fetchAll(j.files.filter(f => !has.has(at(f[0]))), (n, b, type) => box.put(at(n), new Response(b, { headers: { 'content-type': type || 'application/octet-stream' } })), step); }
  }
  step(1); location.reload(); return 'ok';
}
/** Called once the first screen is up: this version works, and what older versions left behind can go. */
export async function started() {
  if (!BUILD || !('caches' in window)) return;
  if (inside()) { if (await caches.has(APP)) await (await caches.open(APP)).put('/tries', new Response('0')); return; }
  const j = await (await fetch('version.json', { cache: 'no-cache' })).json(); if (j.build !== BUILD) return; const dir = new URL('assets/', location.href).pathname, keep = new Set(j.files.map(f => new URL(f[0], location.href).pathname)), box = await caches.open(BOX);
  for (const r of await box.keys()) { const p = new URL(r.url).pathname; if (p.startsWith(dir) && !keep.has(p)) await box.delete(r); }
}
