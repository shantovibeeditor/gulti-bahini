// What a player can change, kept on this phone only: the look and feel, and three layouts that say where every part of the screen sits.
export const STICK = 58; // radius of a thumb stick at 100%, in pixels
const KEY = 'gb.set', num = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d, box = globalThis.localStorage;

/** Parts of the screen during a match. `at`: middle of the part when nobody has moved it, `size`: its box at 100%, both in HUD units (s = safe edges, u = pixels per unit). `hide`: may be switched off, `off`: not there until the player adds it, `round`: a disc. */
export const PARTS = {
  move: { bn: 'চলার স্টিক', round: true, size: u => [2 * STICK / u, 2 * STICK / u], at: (W, H, s) => [s.l + 74, H - s.b - 66] },
  fire: { bn: 'তাক করার স্টিক', round: true, size: u => [2 * STICK / u, 2 * STICK / u], at: (W, H, s) => on('shoot') ? [W - s.r - 258, H - s.b - 66] : [W - s.r - 84, H - s.b - 66] },
  fly: { bn: 'ওড়ার বোতাম', round: true, hide: true, off: true, size: () => [62, 62], at: (W, H, s) => on('shoot') ? [W - s.r - 154, H - s.b - 42] : [W - s.r - 190, H - s.b - 50] },
  shoot: { bn: 'ফায়ার বোতাম', round: true, hide: true, off: true, size: () => [78, 78], at: (W, H, s) => [W - s.r - 68, H - s.b - 76] },
  shoot2: { bn: 'বাঁ ফায়ার বোতাম', round: true, hide: true, off: true, size: () => [58, 58], at: (W, H, s) => [s.l + 74, H - s.b - 168] },
  bomb: { bn: 'গ্রেনেড', round: true, size: () => [50, 50], at: (W, H, s) => [W - s.r - 34, H - s.b - 158] },
  kind: { bn: 'গ্রেনেড বদল', round: true, hide: true, size: () => [36, 36], at: (W, H, s) => [W - s.r - 72, H - s.b - 204] },
  swap: { bn: 'বন্দুক বদল', round: true, size: () => [44, 44], at: (W, H, s) => [W - s.r - 149, H - s.b - 137] },
  take: { bn: 'বন্দুক তোলা', round: true, size: () => [52, 52], at: (W, H, s) => [W - s.r - 207, H - s.b - 158] },
  both: { bn: 'দুই হাতে বন্দুক', round: true, size: () => [48, 48], at: (W, H, s) => [W - s.r - 152, H - s.b - 191] },
  scope: { bn: 'স্কোপ', round: true, hide: true, size: () => [42, 42], at: (W, H, s) => [W - s.r - 93, H - s.b - 163] },
  say: { bn: 'ইশারা', round: true, hide: true, size: () => [38, 38], at: (W, H, s) => [s.l + 21, s.t + 150] },
  hp: { bn: 'শক্তি আর বন্দুক', size: () => [176, 56], at: (W, H, s) => [s.l + 88, s.t + 28] },
  map: { bn: 'ছোট ম্যাপ', hide: true, size: () => [126, 62], at: (W, H, s) => [s.l + 63, s.t + 94] },
  time: { bn: 'সময়', hide: true, size: () => [88, 30], at: (W, H, s) => [W / 2, s.t + 15] },
  score: { bn: 'স্কোর', hide: true, size: () => [118, 78], at: (W, H, s) => [W - s.r - 97, s.t + 39] },
  feed: { bn: 'কে কাকে আউট করল', hide: true, size: () => [170, 82], at: (W, H, s) => [W - s.r - 85, s.t + 123] },
  gear: { bn: 'সেটিং বোতাম', round: true, size: () => [30, 30], at: (W, H, s) => [W - s.r - 15, s.t + 53] },
  exit: { bn: 'বের হওয়ার বোতাম', round: true, size: () => [30, 30], at: (W, H, s) => [W - s.r - 15, s.t + 15] },
};
export const RANGE = { zoom: [.7, 1.5], aim: [.3, 2.5], aimz: [.3, 2.5], dead: [.08, .4], pull: [.35, .9], vol: [0, 1], vgun: [0, 1], vjet: [0, 1], vfx: [0, 1], vmus: [0, 1], vfun: [0, 1], hairk: [.6, 2], k: [.5, 2], o: [.15, 1] };
const PICK = { q: [0, 1, 1.5, 2], fps: [0, 30, 60], hair: [0, 1, 2, 3, 4], lay: [0, 1, 2] };
/** Every setting as the game comes, by page of the settings screen. */
export const PLAIN = {
  ctl: { float: false, help: true, tapfly: true, stickfly: true, sshot: false }, // float: a stick appears where the thumb lands instead of in its own place, help: shots pull towards an enemy, tapfly: one tap on the fly button starts and stops the engine, stickfly / sshot: the sticks still fly / fire next to the buttons
  sens: { aim: 1, aimz: 1, dead: .2, pull: .58 }, // how fast the gun turns, the same through the scope, how far the stick goes before it aims and before it fires
  disp: { q: 0, fps: 0, zoom: 1, shake: true, names: true, nums: true, says: true, hair: 0, hairk: 1 }, // q: sharpness, 0 = as good as the phone can keep up with; fps: 0 = as many as the phone shows
  snd: { vol: 1, vgun: 1, vjet: 1, vfx: 1, vmus: 1, vfun: 1 },
};

/** Turns whatever was stored into settings that cannot break the screen. */
export function tidy(d) {
  const out = {}; d = d && typeof d === 'object' ? d : {};
  for (const [k, v] of Object.entries(Object.assign({ lay: 0 }, ...Object.values(PLAIN)))) out[k] = typeof v === 'boolean' ? typeof d[k] === 'boolean' ? d[k] : v : PICK[k] ? PICK[k].includes(d[k]) ? d[k] : v : num(d[k], ...RANGE[k], v);
  const many = Array.isArray(d.lays) ? d.lays : [d.parts]; // the first version of the settings knew only one layout
  out.lays = [0, 1, 2].map(i => { const lay = {}; for (const id in PARTS) { const p = many[i]?.[id]; if (!p || typeof p !== 'object') continue; const q = { k: num(p.k, ...RANGE.k, 1), o: num(p.o, ...RANGE.o, 1) }; if (PARTS[id].hide && typeof p.off === 'boolean') q.off = p.off; if (Number.isFinite(p.x) && Number.isFinite(p.y)) { q.x = num(p.x, 0, 1); q.y = num(p.y, 0, 1); } lay[id] = q; } return lay; });
  return out;
}
const read = () => { try { return JSON.parse(box?.getItem(KEY) || 'null'); } catch { return null; } };
export const S = tidy(read() ?? { vol: box?.getItem('gb.sound') === '0' ? 0 : 1 });
export const save = () => { try { box?.setItem(KEY, JSON.stringify(S)); } catch { /* storage full or blocked: the settings last until the game is closed */ } };

const lay = () => S.lays[S.lay];
/** Is this part on the screen in the layout in use? */
export const on = id => !(lay()[id]?.off ?? PARTS[id].off ?? false);
export const change = (id, o) => { Object.assign(lay()[id] ||= { k: 1, o: 1 }, o); };
/** Where a part is on a screen of W x H units. Moved parts keep their place between the safe edges, so a layout also fits a phone of another shape. */
export function place(id, W, H, s, u) {
  const P = PARTS[id], c = lay()[id] || {}, k = c.k ?? 1, [w, h] = P.size(u), [x0, y0] = P.at(W, H, s), x = c.x === undefined ? x0 : s.l + c.x * (W - s.l - s.r), y = c.y === undefined ? y0 : s.t + c.y * (H - s.t - s.b), hw = w * k / 2 + 2, hh = h * k / 2 + 2;
  return { x: Math.max(hw, Math.min(W - hw, x)), y: Math.max(hh, Math.min(H - hh, y)), w, h, k, o: c.o ?? 1, off: !on(id) };
}
/** Moves a part's middle to x, y. */
export const move = (id, x, y, W, H, s) => change(id, { x: num((x - s.l) / (W - s.l - s.r), 0, 1, .5), y: num((y - s.t) / (H - s.t - s.b), 0, 1, .5) });
/** The corner of a part that can be pulled to resize it: the one towards the middle of the screen, so it is always within reach. */
export const corner = (p, W, H) => [p.x + (p.x < W / 2 ? 1 : -1) * (p.w * p.k / 2 + 3), p.y + (p.y < H / 2 ? 1 : -1) * (p.h * p.k / 2 + 3)];
