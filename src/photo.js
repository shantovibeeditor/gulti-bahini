// Pick a photo and get a game head with the same face, all on the phone itself. Nothing leaves the phone here: the small head picture is
// only saved on this phone, and goes to friends when the player enters a room.
import { FACE, HEAD, headPath, headOf, drawPortrait, peopleReady } from './real.js';
import { goodFace } from './session.js';
import { findFace, loadModel } from './facenet.js';
import { toon, pack } from './toon.js';
import MODEL from './real/face.bin?url';
export { MODEL };

/** Reads a photo the right way up. Older iPhones do not know the first way, an <img> always turns the photo by itself. */
async function openPhoto(f) {
  try { return await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { /* next way */ }
  const i = new Image(), u = URL.createObjectURL(f); i.src = u; try { await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 60000); }
}
let net = null;
/** The face finder is 1.4 MB, so it is only fetched when someone opens this card. */
const model = () => net ||= fetch(MODEL).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(loadModel).catch(e => { net = null; throw e; });
/** Photo → head picture that friends can receive, plus where the face is. Null when no face is clear enough. */
async function gameHead(img) {
  const m = await model(), k = Math.min(1, 960 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), f = findFace(d); if (!f) return null; const p = f.pts, top = p[10 * 3 + 1], low = p[152 * 3 + 1];
  await new Promise(r => setTimeout(r, 30)); return { url: pack(toon(d, p, m), goodFace), x: (p[234 * 3] + p[454 * 3]) / 2 / k, y: (top + low) / 2 / k, h: Math.abs(low - top) * 1.16 / k };
}

export function photoCard({ el, btn, card, char, old, done }) {
  const cv = el('canvas', { width: 600, height: 678 }), side = el('canvas', { width: 240, height: 240 }), c = cv.getContext('2d'), W = 600, H = 678, K = 520 / FACE.h; // K: canvas pixels per saved pixel
  let img = null, made = null, plain = false, busy = false, s = { x: 0, y: 0, k: 1 }, min = 1, timer = 0; const err = el('p.err', { role: 'alert' });
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
    const f = file.files[0]; file.value = ''; if (!f || busy) return; err.textContent = ''; let pic; try { pic = await openPhoto(f); } catch { err.textContent = 'ছবিটা খোলা গেল না। অন্য একটা ছবি দিন।'; look(); return; }
    img = pic; made = null; plain = false; busy = true; min = Math.max(FACE.w * K / img.width, FACE.h * K / img.height); s = { x: 0, y: 0, k: min }; look(); await new Promise(r => setTimeout(r, 60)); let g = null, why = 'মুখ পাওয়া গেল না। সামনে তাকানো ছবি দিন, নয়তো আঙুলে টেনে মুখটা দাগে মেলান।';
    try { g = await gameHead(img); } catch (e) { console.error(e); why = '3D মুখ বানানো গেল না। আসল ছবিটাই দাগে মিলিয়ে নিন।'; }
    if (g?.url) { made = g.url; s.k = Math.max(min, Math.min(min * 8, FACE.h * K / g.h)); s.x = (img.width / 2 - g.x) * s.k; s.y = (img.height / 2 - g.y) * s.k; clamp(); } else { plain = true; err.textContent = why; } busy = false; zoom.value = Math.log(s.k / min) / Math.log(8) * 100; look();
  } });
  const zoom = el('input', { type: 'range', min: 0, max: 100, value: 0, 'aria-label': 'ছোট বড় করুন', oninput: () => { setZoom(min * 8 ** (zoom.value / 100)); } });
  const save = btn('এই মুখ রাখুন', '', () => done(plain ? cut() : made), { disabled: true }), msg = el('p.msg', { style: 'font-size:14px;margin:4px 0 8px' });
  const pick = [[false, '3D মুখ'], [true, 'আসল ছবি']].map(([v, t]) => el('button', { type: 'button', onclick: () => { plain = v; err.textContent = ''; look(); } }, t)), kind = el('div.seg', { role: 'group', 'aria-label': 'মুখের ধরন' }, pick);
  function look() { pick.forEach((b, i) => b.setAttribute('aria-pressed', String(!!i === plain))); kind.hidden = !made; zoom.hidden = !img || !plain; save.disabled = busy || !img; msg.textContent = busy ? 'আপনার মুখ বানানো হচ্ছে…' : plain ? 'আঙুলে টেনে মুখটা দাগের ভেতরে আনুন।' : 'ছবি ফোনেই থাকে, শুধু রুমের বন্ধুরা মুখটা দেখবে।'; err.hidden = !err.textContent; msg.hidden = !err.hidden; cv.style.cursor = plain ? 'grab' : 'default'; draw(); }
  const loaded = async f => { await peopleReady; for (let n = 0; f && !headOf(f) && n < 60; n++) await new Promise(r => setTimeout(r, 40)); return headOf(f); };
  const clamp = () => { const mx = Math.max(0, (img.width * s.k - FACE.w * K) / 2), my = Math.max(0, (img.height * s.k - FACE.h * K) / 2); s.x = Math.max(-mx, Math.min(mx, s.x)); s.y = Math.max(-my, Math.min(my, s.y)); };
  const setZoom = k => { if (!img) return; k = Math.max(min, Math.min(min * 8, k)); s.x *= k / s.k; s.y *= k / s.k; s.k = k; clamp(); draw(); };
  const place = (x, k) => x.drawImage(img, (s.x - img.width * s.k / 2) * k, (s.y - img.height * s.k / 2) * k, img.width * s.k * k, img.height * s.k * k);
  /** The saved picture: small enough to send to friends in one message. */
  function cut() { const o = document.createElement('canvas'); o.width = FACE.w; o.height = FACE.h; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#8a6a55'; x.fillRect(0, 0, FACE.w, FACE.h); x.translate(FACE.w / 2, FACE.h / 2); place(x, 1 / K); for (let q = .86; q > .2; q -= .1) { const u = o.toDataURL('image/jpeg', q); if (goodFace(u)) return u; } return ''; }
  /** Big picture: the finished head, or the photo with the outline to fit by hand. Small picture: the other one. */
  function draw() {
    clearTimeout(timer); const byHand = plain && img, x = side.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.imageSmoothingQuality = x.imageSmoothingQuality = 'high';
    if (byHand || busy) { c.translate(W / 2, H / 2); place(c, 1); if (busy) { c.fillStyle = 'rgba(42,16,48,.45)'; c.fillRect(-W, -H, 2 * W, 2 * H); return; } headPath(c, HEAD.w * FACE.h * K / HEAD.h, FACE.h * K); c.lineWidth = 7; c.strokeStyle = '#ffd23f'; c.stroke(); c.rect(W, -H, -2 * W, 2 * H); c.fillStyle = 'rgba(42,16,48,.55)'; c.fill('evenodd'); }
    timer = setTimeout(async () => {
      const f = byHand ? cut() : img ? made : old, h = await loaded(f), t = byHand ? x : c; if (byHand !== (plain && img)) return;
      t.setTransform(1, 0, 0, 1, 0, 0); if (byHand) x.clearRect(0, 0, 240, 240); else { c.clearRect(0, 0, W, H); c.translate((W - H) / 2, 0); } drawPortrait(t, char, byHand ? 240 : H, h);
      if (!byHand) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 240, 240); if (img) { x.translate(120, 120); place(x, 240 / (FACE.h * K * 1.3)); } else drawPortrait(x, char, 240, h); }
    }, byHand ? 120 : 0);
  }
  // one finger moves, two fingers zoom
  const pts = new Map(); let gap = 0; const at = e => { const b = cv.getBoundingClientRect(), turned = getComputedStyle(document.getElementById('ui')).transform !== 'none' && b.width > b.height; return turned ? [e.clientY, -e.clientX, W / b.height] : [e.clientX, e.clientY, W / b.width]; }, span = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 2) gap = span(); });
  cv.addEventListener('pointermove', e => { const o = pts.get(e.pointerId); if (!o || !img || !plain) return; const n = at(e); pts.set(e.pointerId, n); if (pts.size === 2) { const g = span(); setZoom(s.k * g / (gap || g)); gap = g; zoom.value = Math.log(s.k / min) / Math.log(8) * 100; } else { s.x += (n[0] - o[0]) * n[2]; s.y += (n[1] - o[1]) * n[2]; clamp(); draw(); } });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => pts.delete(e.pointerId));
  cv.addEventListener('wheel', e => { e.preventDefault(); if (plain) setZoom(s.k * (e.deltaY < 0 ? 1.08 : .926)); zoom.value = Math.log(s.k / min) / Math.log(8) * 100; }, { passive: false });
  look();
  return card('চরিত্রে নিজের মুখ', el('div.crop', {}, cv, el('div.side', {}, side, btn('ছবি বাছুন', '.teal.small', () => file.click()), kind, zoom), file), err, msg, el('div.row', {}, btn('পেছনে', '.plain', () => done()), old ? btn('মুছুন', '.plain', () => done('')) : null, save));
}
