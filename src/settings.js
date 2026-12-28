// What a player can change, kept on this phone only: the look and feel, and where every part of the screen sits.
export const STICK = 58; // radius of a thumb stick at 100%, in pixels
const KEY = 'gb.set', num = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d, box = globalThis.localStorage;

/** Parts of the screen during a match. `at`: middle of the part when nobody has moved it, `size`: its box at 100%, both in HUD units (s = safe edges, u = pixels per unit). `hide`: may be switched off. */
export const PARTS = {
  move: { bn: 'চলা আর ওড়া', size: u => [2 * STICK / u, 2 * STICK / u], at: (W, H, s) => [s.l + 74, H - s.b - 66] },
  fire: { bn: 'তাক আর গুলি', size: u => [2 * STICK / u, 2 * STICK / u], at: (W, H, s) => [W - s.r - 84, H - s.b - 66] },
  bomb: { bn: 'গ্রেনেড', size: () => [50, 50], at: (W, H, s) => [W - s.r - 34, H - s.b - 158] },
  swap: { bn: 'বন্দুক বদল', size: () => [44, 44], at: (W, H, s) => [W - s.r - 149, H - s.b - 137] },
  scope: { bn: 'স্কোপ', hide: true, size: () => [42, 42], at: (W, H, s) => [W - s.r - 93, H - s.b - 163] },
  hp: { bn: 'শক্তি আর বন্দুক', size: () => [176, 56], at: (W, H, s) => [s.l + 88, s.t + 28] },
  map: { bn: 'ছোট ম্যাপ', hide: true, size: () => [126, 62], at: (W, H, s) => [s.l + 63, s.t + 94] },
  time: { bn: 'সময়', hide: true, size: () => [88, 30], at: (W, H, s) => [W / 2, s.t + 15] },
  score: { bn: 'স্কোর', hide: true, size: () => [118, 78], at: (W, H, s) => [W - s.r - 97, s.t + 39] },
  feed: { bn: 'কে কাকে আউট করল', hide: true, size: () => [170, 82], at: (W, H, s) => [W - s.r - 85, s.t + 123] },
  gear: { bn: 'সেটিং বোতাম', size: () => [30, 30], at: (W, H, s) => [W - s.r - 15, s.t + 53] },
  exit: { bn: 'বের হওয়ার বোতাম', size: () => [30, 30], at: (W, H, s) => [W - s.r - 15, s.t + 15] },
};
/** zoom: how big the world looks, aim: how fast the gun turns, vol: loudness, free: sticks appear under the thumb, help: shots pull towards an enemy, shake: the screen shakes. */
const PLAIN = { zoom: 1, aim: 1, vol: 1, free: true, help: true, shake: true };
export const RANGE = { zoom: [.7, 1.5, .1], aim: [.4, 2.4, .2], vol: [0, 1, .1], k: [.5, 2, .1], o: [.2, 1, .1] };

/** Turns whatever was stored into settings that cannot break the screen. */
export function tidy(d) {
  const out = { parts: {} }; d = d && typeof d === 'object' ? d : {};
  for (const [k, v] of Object.entries(PLAIN)) out[k] = typeof v === 'boolean' ? typeof d[k] === 'boolean' ? d[k] : v : num(d[k], RANGE[k][0], RANGE[k][1], v);
  for (const id in PARTS) { const p = d.parts?.[id]; if (!p || typeof p !== 'object') continue; const q = { k: num(p.k, ...RANGE.k.slice(0, 2), 1), o: num(p.o, ...RANGE.o.slice(0, 2), 1), off: p.off === true && !!PARTS[id].hide }; if (Number.isFinite(p.x) && Number.isFinite(p.y)) { q.x = num(p.x, 0, 1); q.y = num(p.y, 0, 1); } out.parts[id] = q; }
  return out;
}
const read = () => { try { return JSON.parse(box?.getItem(KEY) || 'null'); } catch { return null; } };
export const S = tidy(read() ?? { vol: box?.getItem('gb.sound') === '0' ? 0 : 1 });
export const save = () => { try { box?.setItem(KEY, JSON.stringify(S)); } catch { /* storage full or blocked: the settings last until the game is closed */ } };
/** Everything back to how the game came; `only` keeps the rest. */
export function reset(only) { if (only === 'parts') S.parts = {}; else Object.assign(S, tidy(null)); save(); }

/** Where a part is on a screen of W x H units. Moved parts keep their place between the safe edges, so a layout also fits a phone of another shape. */
export function place(id, W, H, s, u) {
  const P = PARTS[id], c = S.parts[id] || {}, k = c.k ?? 1, [w, h] = P.size(u), [x0, y0] = P.at(W, H, s), x = c.x === undefined ? x0 : s.l + c.x * (W - s.l - s.r), y = c.y === undefined ? y0 : s.t + c.y * (H - s.t - s.b), hw = w * k / 2 + 2, hh = h * k / 2 + 2;
  return { x: Math.max(hw, Math.min(W - hw, x)), y: Math.max(hh, Math.min(H - hh, y)), w, h, k, o: c.o ?? 1, off: !!c.off };
}
/** Moves a part's middle to x, y. */
export function move(id, x, y, W, H, s) { const c = S.parts[id] ||= { k: 1, o: 1, off: false }; c.x = num((x - s.l) / (W - s.l - s.r), 0, 1, .5); c.y = num((y - s.t) / (H - s.t - s.b), 0, 1, .5); }
export function change(id, o) { Object.assign(S.parts[id] ||= { k: 1, o: 1, off: false }, o); }
