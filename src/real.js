// The realistic look: pictures made by tools/bake, plus the player's own photo as the head.
// If a picture is missing or still loading, callers fall back to the drawn cartoon look.
import { TAU, disc, drawChar, drawGun, drawItem, drawProj, drawBoma } from './art.js';
import { goodFace } from './session.js';
import { RUN, reach } from './sim.js';
import { HEADW, HEADH, CHIN, FACEH, unpackHead } from './toon.js';

const FILES = import.meta.glob('./real/*.webp', { eager: true, query: '?url', import: 'default' });
/** Addresses of all pictures. */
export const ASSETS = Object.values(FILES), MAPSHEET = FILES['./real/maps.webp'];
const pics = {}, jobs = {};
async function decode(url) { const r = await fetch(url), b = await r.blob(); return globalThis.createImageBitmap ? createImageBitmap(b) : new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(b); }); }
function need(...names) { return Promise.all(names.map(n => jobs[n] ||= decode(FILES[`./real/${n}.webp`]).then(p => pics[n] = p).catch(() => { delete jobs[n]; }))); }
export const peopleReady = need('body', 'arms', 'heads', 'guns', 'props');
const people = () => pics.body && pics.arms && pics.heads && pics.guns && pics.props;

// ---------- maps ----------
const WORLD = {
  nodi: { level: ['nodi-0', 'nodi-1'], k: 1.6, sky: 'sky', far: [['nodi-far-0', 1800, 620, .08, 200], ['nodi-far-1', 2000, 760, .22, -40]], bed: ['#2b7186', '#123a48'] },
  gram: { level: ['gram-0', 'gram-1'], k: 1.6, sky: 'sky', far: [['nodi-far-1', 2000, 760, .16, -10]], bed: ['#2f7a63', '#113a33'] },
  barof: { level: ['barof-0', 'barof-1'], k: 1.6, sky: 'sky', far: [['barof-far', 2000, 760, .2, -40]], bed: ['#2f78a8', '#143a66'] },
  pyramid: { level: ['pyramid-0', 'pyramid-1'], k: 1.6, sky: 'sky', far: [['pyramid-far', 2000, 760, .18, -20]], bed: ['#2f8f9a', '#1a5560'], edge: '#167c7a' },
  ghati: { level: ['ghati-0', 'ghati-1'], k: 1.6, sky: 'sky', far: [['nodi-far-0', 1800, 620, .08, 220], ['nodi-far-1', 2000, 760, .2, -30]], bed: ['#2f6f5c', '#123a30'], edge: '#2c6547' },
  chhad: { level: ['chhad-0', 'chhad-1'], k: 1.6, sky: 'sky', far: [['far-0', 1500, 520, .12, 90], ['far-1', 1700, 620, .28, 0]] },
};
/** Pictures for a map, or null when it has none yet. Only one map's pictures stay in memory. */
let now = null;
export function world(id) {
  const w = WORLD[id]; if (!w) { now = null; return null; } if (now === w) return w; const names = [...w.level, w.sky, ...w.far.map(f => f[0])];
  for (const o of Object.keys(WORLD)) if (o !== id) for (const n of [...WORLD[o].level, ...WORLD[o].far.map(f => f[0])]) if (pics[n] && !names.includes(n)) { pics[n].close?.(); delete pics[n]; delete jobs[n]; }
  need(...names); return now = names.every(n => pics[n]) ? w : null; // null while loading, or going back to the last map would draw its closed pictures
}
export function drawSky(c, w, VW, VH) { const s = pics[w.sky], h = Math.max(VH, VW * s.height / s.width); c.drawImage(s, 0, 0, VW, h); }
export function drawFar(c, w, cx, drop, VW, VH) { for (const [n, pw, ph, f, up] of w.far) { const p = pics[n], y = VH - ph + drop * f - up; for (let x = -((cx * f % pw + pw) % pw); x < VW; x += pw) c.drawImage(p, x, y, pw, ph); } }
/** The visible part of the level, taken from its two halves. */
export function drawLevel(c, w, map, cx, cy, VW, VH) {
  const half = map.w / w.level.length, y0 = Math.max(0, cy), y1 = Math.min(map.h, cy + VH);
  w.level.forEach((n, i) => { const p = pics[n], k = p.width / half, x0 = Math.max(i * half, cx), x1 = Math.min((i + 1) * half, cx + VW); if (x1 > x0) c.drawImage(p, (x0 - i * half) * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k, x0 - cx, y0 - cy, x1 - x0 + .5, y1 - y0); });
}
/** River bed behind the players (world coordinates). */
export function waterBack(c, w, map) { if (w.bed) for (const q of map.water) { const g = c.createLinearGradient(0, q.y - 8, 0, q.y + q.h + 6); g.addColorStop(0, w.bed[0]); g.addColorStop(1, w.bed[1]); c.fillStyle = g; c.fillRect(q.x - 10, q.y - 8, q.w + 20, q.h + 14); } }
/** Closes the gap between the lake in the picture and the water in front of the players (world coordinates, behind them). */
export function waterEdge(c, w, map, t) { if (w.edge) for (const q of map.water) { c.fillStyle = w.edge; c.fillRect(q.x, q.y - 9, q.w, 15); c.fillStyle = 'rgba(255,255,255,.2)'; for (let x = q.x; x < q.x + q.w; x += 46) c.fillRect(x, q.y - 5 + Math.sin(x * .05 + t) * 1.5, Math.min(26, q.x + q.w - x), 1.1); } }
export function waterFront(c, map, t) {
  for (const q of map.water) {
    const g = c.createLinearGradient(0, q.y, 0, q.y + q.h); g.addColorStop(0, 'rgba(70,150,170,.5)'); g.addColorStop(.25, 'rgba(24,96,118,.62)'); g.addColorStop(1, 'rgba(8,44,60,.8)');
    const top = x => q.y + Math.sin(x * .021 + t * 1.5) * 1.8 + Math.sin(x * .057 - t * 2.3) * 1.1; c.beginPath(); c.moveTo(q.x, q.y + q.h); for (let x = q.x; x <= q.x + q.w; x += 14) c.lineTo(x, top(x)); c.lineTo(q.x + q.w, q.y + q.h); c.closePath(); c.fillStyle = g; c.fill();
    // moving glints: many near the surface, few and wide close to us
    c.fillStyle = 'rgba(255,244,214,.75)'; for (let i = 0; i < 46; i++) { const d = (i * .618) % 1, y = q.y + 3 + d * d * (q.h - 12), a = Math.sin(t * (1.1 + (i % 5) * .35) + i * 2.4); if (a < .1) continue; const x = q.x + 12 + ((i * 97.3 + t * (6 + d * 10)) % (q.w - 60)); c.globalAlpha = a * (.6 - d * .35); c.beginPath(); c.ellipse(x + 20, y, (8 + d * 22) * a, .7 + d * 1.2, 0, 0, TAU); c.fill(); } c.globalAlpha = 1;
  }
}
/** Falling water and mist over the baked waterfall. */
export function waterfall(c, id, t) {
  if (id !== 'nodi') return; const x0 = 1588, x1 = 1654, y0 = 790, y1 = 1204; c.save(); c.beginPath(); c.rect(x0 - 6, y0, x1 - x0 + 10, y1 - y0); c.clip(); c.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const x = x0 + ((i * 27.7) % (x1 - x0)), v = 340 + (i % 5) * 60, L = 40 + (i % 4) * 26, y = y0 - L + ((t * v + i * 131) % (y1 - y0 + L)), lean = -(y - y0) * .022; c.globalAlpha = .26 + (i % 3) * .12; c.strokeStyle = i % 4 ? '#fff' : '#9fd0dc'; c.lineWidth = 1.2 + (i % 3) * .9; c.beginPath(); c.moveTo(x + lean, y); c.lineTo(x + lean - L * .022, y + L); c.stroke(); }
  c.restore(); for (let i = 0; i < 7; i++) { const q = (t * .35 + i / 7) % 1, x = 1618 + Math.sin(i * 2.6 + t * .4) * 46, r = 16 + q * 34; c.globalAlpha = .3 * Math.sin(q * Math.PI); disc(c, x, 1226 - q * 40, r, r * .7); c.fillStyle = '#f4fafb'; c.fill(); } c.globalAlpha = 1;
}
/** What the wind carries, only in the open air (screen units of the view): snow, sand or a few leaves. */
export function wind(c, map, t, cx, cy, VW, VH) {
  const id = map.id, { w, h, s, v } = map.grid, open = (x, y) => { const a = (x + cx) / s | 0, b = (y + cy) / s | 0; return b < 0 || (a >= 0 && a < w && b < h && v[b * w + a] === 0); }; if (id === 'chhad') return;
  if (id === 'barof') { c.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { const d = .5 + (i * .618) % 1, x = ((i * 173.7 + t * 14 * d + Math.sin(t * .8 + i) * 16 - cx * d * .8) % (VW + 20) + VW + 20) % (VW + 20) - 10, y = ((i * 91.3 + t * 46 * d - cy * d * .8) % (VH + 20) + VH + 20) % (VH + 20) - 10; if (!open(x, y)) continue; c.globalAlpha = .35 + d * .36; c.beginPath(); c.arc(x, y, .9 + d * 1.2, 0, TAU); c.fill(); } c.globalAlpha = 1; return; }
  if (id === 'pyramid') { c.fillStyle = '#e9c48a'; for (let i = 0; i < 26; i++) { const d = .5 + (i * .618) % 1, x = ((i * 211.3 + t * 120 * d - cx * d) % (VW + 90) + VW + 90) % (VW + 90) - 45, y = ((i * 77.7 + Math.sin(t * .7 + i) * 18 - cy * d) % (VH + 20) + VH + 20) % (VH + 20) - 10; if (!open(x, y)) continue; c.globalAlpha = .16 + d * .1; c.beginPath(); c.ellipse(x, y, 16 * d, .9 * d, .05, 0, TAU); c.fill(); } c.globalAlpha = 1; return; }
  const C = id !== 'nodi' ? ['#8fae3a', '#b9b43e', '#6f9a34', '#d0b050'] : ['#d9861f', '#c4551c', '#a9b13a', '#e0b040']; for (let i = 0; i < 12; i++) { const s = 16 + (i % 4) * 8, x = ((i * 211 + t * s - cx * .9) % (VW + 80) + VW + 80) % (VW + 80) - 40, y = ((i * 137 + t * s * .7 - cy * .9) % (VH + 60) + VH + 60) % (VH + 60) - 30; if (!open(x, y)) continue; c.save(); c.translate(x + Math.sin(t * 1.3 + i) * 14, y); c.rotate(t * (.7 + i % 3 * .4) + i); c.scale(1, .35 + .6 * Math.abs(Math.sin(t * 1.9 + i))); c.fillStyle = C[i % 4]; c.globalAlpha = .85; c.beginPath(); c.moveTo(-4.4, 0); c.quadraticCurveTo(0, -3.6, 4.4, 0); c.quadraticCurveTo(0, 3.6, -4.4, 0); c.fill(); c.restore(); } c.globalAlpha = 1;
}

// ---------- the photo head ----------
export const HEAD = { w: 30, h: 34 }, FACE = { w: 150, h: 170 };
/** Outline of a head, w by h, centred on 0,0. */
export function headPath(c, w = HEAD.w, h = HEAD.h) { const x = w / 2, y = h / 2; c.beginPath(); c.moveTo(-x, -y * .22); c.bezierCurveTo(-x, -y * .8, -x * .6, -y, 0, -y); c.bezierCurveTo(x * .6, -y, x, -y * .8, x, -y * .22); c.bezierCurveTo(x, y * .38, x * .62, y, 0, y); c.bezierCurveTo(-x * .62, y, -x, y * .38, -x, -y * .22); c.closePath(); }
const heads = new Map();
/** Turns a small photo (data address) into a ready head picture. Returns null until it has loaded. */
export function headOf(f) {
  if (!f) return null; if (heads.has(f)) return heads.get(f); if (!goodFace(f)) return null; heads.set(f, null); if (heads.size > 24) heads.delete(heads.keys().next().value);
  const i = new Image(); i.onload = () => heads.set(f, makeHead(i)); i.src = f; return null;
}
function makeHead(img) {
  if (img.width === HEADW * 1.5) return Object.assign(unpackHead(img), { toon: true }); // made by toon.js; anything else is a plain cut-out photo
  const k = 6, cv = document.createElement('canvas'); cv.width = (HEAD.w + 4) * k; cv.height = (HEAD.h + 4) * k; const c = cv.getContext('2d'); c.scale(k, k); c.translate(HEAD.w / 2 + 2, HEAD.h / 2 + 2); c.imageSmoothingQuality = 'high';
  headPath(c, HEAD.w + 1.6, HEAD.h + 1.6); c.fillStyle = 'rgba(28,18,16,.72)'; c.fill(); c.save(); headPath(c); c.clip(); c.drawImage(img, -HEAD.w / 2, -HEAD.h / 2, HEAD.w, HEAD.h);
  // roundness: shade at the back and under the chin, warm sun from the upper left, so the flat photo sits in the scene
  let g = c.createRadialGradient(-1, -3, 8, 0, 0, 20); g.addColorStop(0, 'rgba(40,20,10,0)'); g.addColorStop(.7, 'rgba(40,20,10,.1)'); g.addColorStop(1, 'rgba(30,14,8,.6)'); c.fillStyle = g; c.fillRect(-20, -20, 40, 40);
  c.globalCompositeOperation = 'soft-light'; g = c.createLinearGradient(-14, -14, 12, 14); g.addColorStop(0, 'rgba(255,214,150,.55)'); g.addColorStop(1, 'rgba(60,40,70,.35)'); c.fillStyle = g; c.fillRect(-20, -20, 40, 40); c.restore(); return cv;
}

// ---------- people ----------
const FR = { w: 62, h: 58, x0: -31, y0: -30, k: 4 }, NECK = [[.9, -28], [-1.1, -27.8], [-1.1, -25.5], [-1.1, -23.5], [-1.1, -25.8], [-1.1, -27.8], [-1.1, -25.5], [-1.1, -23.5], [-1.1, -25.8], [-.3, -25.8], [.8, -25.8], [3.2, -25.2]], GUNS = ['pistol', 'smg', 'ak', 'shotgun', 'sniper', 'rocket', 'uzi', 'magnum', 'm4', 'mini', 'flame', 'laser'], TIP = { uzi: [30, -1.8], magnum: [31, -2.6], m4: [42, -1.3], mini: [45, -.6], flame: [45, -1.8], laser: [39, -1], pistol: [26, -2.6], smg: [31, -1.9], ak: [42, -1.3], shotgun: [41, -3], sniper: [51, -2.8], rocket: [47, -4.8] }, SPAN = { uzi: [4, 29], magnum: [6, 31], m4: [-13, 42], mini: [-6, 45], flame: [-10, 45], laser: [-10, 39], pistol: [8, 26], smg: [-7, 31], ak: [-12, 42], shotgun: [-13, 41], sniper: [-13, 51], rocket: [-7, 47] };
/** Where the second gun sits in the left hand, seen from the first one. */
const LEFT = [8, -4.5];
/** How big people are drawn: a little smaller than baked, standing on the same feet. */
const BIG = .9;
const gunPic = (c, g) => c.drawImage(pics.guns, Math.max(0, GUNS.indexOf(g)) * 330, 0, 330, 130, -14, -13, 66, 26);
/** Same call as drawChar. `s.head` is the photo head, without one the player wears a helmet. `s.turn` runs from 1 (right) to -1 (left), so a turn takes a moment. */
export function drawPerson(c, i, s) {
  if (!people()) return drawChar(c, i, s); i %= 6;
  const turn = s.turn ?? (Math.cos(s.aim) < 0 ? -1 : 1), f = turn < 0 ? -1 : 1, up = (s.dir ?? f) > 0 ? s.aim : Math.PI - s.aim, a = Math.atan2(Math.sin(up), Math.cos(up)), v = s.vx * f / RUN, run = s.ground && Math.abs(v) > .12, stride = ((s.walk * (v < 0 ? -1 : 1) / TAU * 8) % 8 + 8) % 8;
  const pose = s.dead ? 11 : !s.ground ? (s.vy < 40 ? 9 : 10) : run ? 1 + Math.floor(stride) : 0, [nx, ny] = NECK[pose];
  c.save(); c.translate(0, 26); c.scale(f * BIG * Math.max(.45, Math.sin(Math.abs(turn) * Math.PI / 2)), BIG); c.translate(0, -26); c.imageSmoothingQuality = 'medium'; c.rotate(s.ground ? 0 : v * .16); if (!run && s.ground) c.translate(0, Math.sin(s.t * 2.6 + i) * .25);
  if (s.jet) { for (const [w, col, h] of [[7.5, 'rgba(255,120,30,.55)', 24], [4.6, 'rgba(255,190,70,.9)', 16], [2.4, '#fff6d8', 10]]) { const L = h * (.75 + Math.random() * .5); c.beginPath(); c.moveTo(-15 - w / 2, 5); c.quadraticCurveTo(-15 - w * .7, 5 + L * .5, -15 - v * 5, 5 + L); c.quadraticCurveTo(-15 + w * .7, 5 + L * .5, -15 + w / 2, 5); c.closePath(); c.fillStyle = col; c.fill(); } }
  const sh = [nx - .6, ny + 15.5], arm = n => c.drawImage(pics.arms, n * 144, i * 112, 144, 112, -8, -18, 36, 28), tilt = Math.max(-.5, Math.min(.5, a * .45));
  const inArm = (fn, kick = s.kick) => { c.save(); c.translate(sh[0], sh[1]); c.rotate(s.dead ? 1.1 : a); c.translate(-(kick || 0) * 4, 0); fn(); c.restore(); }; // with one gun both arms take the kick, with two each its own
  inArm(() => { if (s.off && !s.dead) { c.save(); c.translate(LEFT[0], LEFT[1]); gunPic(c, s.off); if (s.flash2 > 0) flash(c, s.off, s.flash2); c.restore(); } arm(0); }, s.off ? s.kick2 : s.kick); c.drawImage(pics.body, pose * FR.w * FR.k, i * FR.h * FR.k, FR.w * FR.k, FR.h * FR.k, FR.x0, FR.y0, FR.w, FR.h);
  c.save(); c.translate(nx + .6, ny + (s.head?.toon ? 5.2 : s.head ? 6.6 : 9)); c.rotate(s.dead ? -.35 : tilt * .6 + (s.hurt ? -.18 : 0)); drawHead(c, i, s.head); if (s.hurt) { c.globalAlpha = .35; c.translate(0, -14); headPath(c); c.fillStyle = '#ff3b2a'; c.fill(); c.globalAlpha = 1; } c.restore();
  inArm(() => { if (!s.dead) { gunPic(c, s.gun); if (s.flash > 0) flash(c, s.gun, s.flash); } arm(1); }); c.restore();
}
/** Fire at the muzzle for a frame or two after each shot. */
function flash(c, g, q) { if (g === 'flame') return; const cool = g === 'laser', [x, y] = TIP[g] || TIP.pistol, r = (g === 'shotgun' || g === 'rocket' || g === 'magnum' ? 9 : g === 'pistol' || g === 'uzi' ? 5 : 6.5) * (.6 + q * .5); c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter'; const w = c.createRadialGradient(r * .4, 0, 0, r * .4, 0, r * 1.5); w.addColorStop(0, cool ? 'rgba(120,235,255,.8)' : 'rgba(255,206,120,.75)'); w.addColorStop(.35, cool ? 'rgba(40,170,255,.35)' : 'rgba(255,150,50,.32)'); w.addColorStop(1, cool ? 'rgba(20,120,255,0)' : 'rgba(255,110,20,0)'); c.fillStyle = w; c.fillRect(-r * 1.2, -r * 1.6, r * 3.4, r * 3.2); c.fillStyle = 'rgba(255,246,214,.95)'; c.beginPath(); c.moveTo(0, -1.4); for (const [a, k] of [[-.75, .8], [-.35, .5], [0, 2.1], [.35, .5], [.75, .8]]) { c.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k); c.lineTo(Math.cos(a + .18) * r * .42, Math.sin(a + .18) * r * .42); } c.lineTo(0, 1.4); c.closePath(); c.fill(); c.restore(); }
/** Head standing on 0,0 (the base of the neck). */
const TOONK = 25.5 / (FACEH / 2); // forehead to chin is this many units tall
function drawHead(c, i, head) { if (head?.toon) c.drawImage(head, -HEADW / 2 * TOONK - .4, 1.4 - CHIN / 2 * TOONK, HEADW * TOONK, HEADH * TOONK); else if (head) { const w = HEAD.w + 4, h = HEAD.h + 4; c.drawImage(head, -w / 2, -14 - h / 2, w, h); } else c.drawImage(pics.heads, i * 180, 0, 180, 170, -18.5, -30.5, 36, 34); }
/** Portrait for menus and the health panel: head and shoulders in a box of `size`, origin at its top left. */
export function drawPortrait(c, i, size, head) {
  if (!people()) { c.save(); c.scale(size / 34, size / 34); c.translate(17, 40); drawChar(c, i, { aim: 0, vx: 0, vy: 0, ground: true, t: 1.2, gun: 'pistol', walk: 0 }); c.restore(); return; }
  i %= 6; c.save(); c.beginPath(); c.rect(0, 0, size, size); c.clip(); const k = size / 44; c.scale(k, k); c.translate(21, 55); c.imageSmoothingQuality = 'high'; c.drawImage(pics.body, 0, i * FR.h * FR.k, FR.w * FR.k, FR.h * FR.k, FR.x0, FR.y0, FR.w, FR.h); c.translate(1.5, -19); drawHead(c, i, head); c.restore();
}

// ---------- weapons and pickups ----------
const prop = (c, n, s = 1) => { c.save(); c.scale(s, s); c.drawImage(pics.props, n * 176, 0, 176, 96, -22, -12, 44, 24); c.restore(); }, CAN = { grenade: 2, smoke: 3, gas: 4 }; // 0 rocket, 1 tea, then what can be thrown
/** A gun drawn as an icon: centred on 0,0 and `w` wide. */
export function gun(c, k, w) { const [a, b] = SPAN[k] || SPAN.pistol, q = Math.min(w / (b - a), w / 34); c.save(); c.scale(q, q); c.translate(-(a + b) / 2, k === 'rocket' ? 3 : 1); people() ? gunPic(c, k) : drawGun(c, k); c.restore(); }
export function boma(c, t = 0, k = 'grenade') { if (!people()) return drawBoma(c, t, k); prop(c, CAN[k] || 2, 1.05); if ((t * 12 | 0) % 2) { disc(c, 0, -13, 3.4); c.fillStyle = 'rgba(255,90,40,.95)'; c.fill(); } }
const iconWide = k => { const [a, b] = SPAN[k] || SPAN.pistol; return Math.min(58, 6 + (b - a) * 1.33); };
export function item(c, k, t) {
  if (!people()) return drawItem(c, k, t);
  if (k === 'cha') { prop(c, 1, 1.15); c.lineCap = 'round'; for (const x of [-3, 3]) { c.beginPath(); c.moveTo(x, -15); c.quadraticCurveTo(x + 4, -19, x + Math.sin(t * 4 + x) * 2, -25); c.lineWidth = 2.4; c.strokeStyle = 'rgba(255,255,255,.55)'; c.stroke(); } }
  else if (CAN[k]) prop(c, CAN[k], 1.3); else { c.save(); c.rotate(-.14); gun(c, k, iconWide(k)); c.restore(); }
}
export function proj(c, k, vx, vy, t, id) {
  if (CAN[k] || (k === 'rocket' && !people())) return people() ? (c.rotate(t * 9), boma(c, t, k)) : drawProj(c, k, vx, vy, t, id);
  if (k === 'rocket') { c.rotate(Math.atan2(vy, vx)); c.save(); c.globalCompositeOperation = 'lighter'; const L = 24 + Math.random() * 16, g = c.createLinearGradient(-12, 0, -12 - L, 0); g.addColorStop(0, 'rgba(255,240,190,.95)'); g.addColorStop(.4, 'rgba(255,150,40,.7)'); g.addColorStop(1, 'rgba(255,80,10,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-12, -3); c.lineTo(-12 - L, 0); c.lineTo(-12, 3); c.fill(); c.restore(); prop(c, 0, 1); return; }
}
/** Bullets: a bright head with a tail that fades out behind it, painted once and then only stretched. Drawn from 0,0 (the head) towards the left. */
const FAT = { pistol: 7, uzi: 5.2, magnum: 9, smg: 5.6, ak: 7.6, m4: 6.6, mini: 5.6, shotgun: 5.4, sniper: 9 }; let streak = null;
export function bullet(c, k, len) {
  if (!streak) {
    streak = document.createElement('canvas'); streak.width = 256; streak.height = 32; const q = streak.getContext('2d');
    for (const [h, col, from] of [[13, '255,120,20', 0], [7.5, '255,176,40', 60], [3.6, '255,250,214', 130]]) { const g = q.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(Math.max(.01, from / 256), `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${h > 10 ? .5 : 1})`); q.fillStyle = g; q.beginPath(); q.moveTo(0, 16); q.lineTo(244, 16 - h / 1.15); q.quadraticCurveTo(256, 16 - h / 1.3, 256, 16); q.quadraticCurveTo(256, 16 + h / 1.3, 244, 16 + h / 1.15); q.closePath(); q.fill(); }
  }
  const h = FAT[k] || 6; c.drawImage(streak, -len, -h / 2, len + 3, h);
}
// ---------- smoke and fire ----------
/** One puff of the flamethrower, q from 0 (at the muzzle) to 1. */
export function fire(c, x, y, q, r) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, (1 - q) * 1.6) * .55; soft(c, q < .22 ? '#ffe9a8' : q < .6 ? '#ff9a2e' : '#d0421a', x, y, r); c.restore(); if (q > .55) { c.globalAlpha = (1 - q) * .5; soft(c, '#4a4340', x, y - 5, r * .9); c.globalAlpha = 1; } }
/** A laser beam from 0,0 to the right, q from 0 (fresh) to 1 (gone). */
export function beam(c, len, q) { c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (const [w, col] of [[15, 'rgba(20,120,255,.28)'], [7, 'rgba(60,200,255,.6)'], [2.6, '#eaffff']]) { c.globalAlpha = 1 - q; c.lineWidth = w * (1 - q * .7); c.strokeStyle = col; c.beginPath(); c.moveTo(0, 0); c.lineTo(len, 0); c.stroke(); } c.restore(); }
/** The puffs a cloud is made of: around its middle, but never behind a wall or a floor. The same on every phone. */
export function puffsOf(map, x, y, R, id) {
  const out = []; for (let i = 0; i < 17; i++) { const a = i * 2.4 + id, far = R * .72 * Math.sqrt((i + .4) / 17), d = Math.min(far, Math.max(0, reach(map, x, y - 6, a, far + 26) - 26)); out.push([Math.cos(a) * d, Math.sin(a) * d - 6, R * (.58 + .1 * Math.sin(i * 5 + id)), i]); }
  return out;
}
const HAZE = { smoke: ['#cfcfcc', '#b4b6b8', '#e4e3df'], gas: ['#8fbf2f', '#6d9c22', '#c3d94a'] };
/** One cloud of smoke or gas. size: 0 to 1, clear: how much one can see through it. */
export function haze(c, k, x, y, puffs, size, a, t) {
  for (const [dx, dy, r, i] of puffs) { c.globalAlpha = a; soft(c, HAZE[k][i % 3], x + dx * size + Math.sin(t * .9 + i * 2) * 5, y + dy * size + Math.cos(t * .7 + i * 3) * 4, r * (.45 + .55 * size)); } c.globalAlpha = 1;
}
const softs = new Map();
/** Soft round puff in a colour, instead of a hard disc. */
export function soft(c, col, x, y, r) { let s = softs.get(col); if (!s) { s = document.createElement('canvas'); s.width = s.height = 64; const q = s.getContext('2d'), g = q.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, col); g.addColorStop(.45, col); g.addColorStop(1, 'transparent'); q.globalAlpha = .9; q.fillStyle = g; q.fillRect(0, 0, 64, 64); q.globalCompositeOperation = 'destination-in'; const m = q.createRadialGradient(32, 32, 0, 32, 32, 32); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(.4, 'rgba(0,0,0,.7)'); m.addColorStop(1, 'rgba(0,0,0,0)'); q.globalAlpha = 1; q.fillStyle = m; q.fillRect(0, 0, 64, 64); softs.set(col, s); } c.drawImage(s, x - r, y - r, r * 2, r * 2); }
/** Explosion, q from 0 to 1. */
export function blast(c, x, y, q, R) { c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter'; const r = R * (.45 + .75 * Math.sqrt(q)), a = 1 - q, g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(255,250,225,${a})`); g.addColorStop(.3, `rgba(255,205,100,${a * .95})`); g.addColorStop(.62, `rgba(255,110,25,${a * .7})`); g.addColorStop(1, 'rgba(190,40,5,0)'); c.fillStyle = g; c.beginPath(); for (let i = 0; i <= 28; i++) { const b = i / 28 * TAU, k = r * (.8 + .2 * Math.sin(b * 5 + x) * Math.cos(b * 3 + y)); c.lineTo(Math.cos(b) * k, Math.sin(b) * k); } c.fill(); c.restore(); c.globalAlpha = a * .5; disc(c, x, y, R * (.5 + 1.1 * Math.sqrt(q))); c.lineWidth = 5 * a + .5; c.strokeStyle = '#fff4dc'; c.stroke(); c.globalAlpha = 1; }
