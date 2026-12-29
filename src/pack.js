// Squeezes a snapshot into a small byte string for the backup relay, which slows down when it gets too much data.
// unpack() returns the same shape Sim.snapshot() makes, slightly rounded.
const GUNS = ['pistol', 'smg', 'ak', 'shotgun', 'sniper', 'rocket', 'uzi', 'magnum', 'm4', 'mini', 'flame', 'laser', 'grenade', 'cha', 'smoke', 'gas']; // the guns come first, at most 15 of them: two share a byte
const KEEP = new Set(['shot', 'boom', 'ko', 'hit', 'get', 'spawn', 'toss', 'load', 'cloud', 'round', 'down', 'up']);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

class W {
  constructor() { this.b = []; }
  u8(v) { this.b.push(clamp(Math.round(v), 0, 255)); return this; }
  i8(v) { this.b.push(clamp(Math.round(v), -128, 127) & 255); return this; }
  u16(v) { v = clamp(Math.round(v), 0, 65535); this.b.push(v >> 8, v & 255); return this; }
  i16(v) { v = clamp(Math.round(v), -32768, 32767) & 65535; this.b.push(v >> 8, v & 255); return this; }
  u24(v) { this.b.push((v >> 16) & 255, (v >> 8) & 255, v & 255); return this; }
}
class Rd {
  constructor(b) { this.b = b; this.i = 0; }
  u8() { return this.b[this.i++]; } i8() { return this.u8() << 24 >> 24; } u16() { return this.u8() << 8 | this.u8(); } i16() { return this.u16() << 16 >> 16; } u24() { return this.u8() << 16 | this.u16(); }
}
const turn = a => { const t = a / 100 % (Math.PI * 2); return Math.round((t < 0 ? t + Math.PI * 2 : t) / (Math.PI * 2) * 256) & 255; }, unturn = v => { const a = v / 256 * Math.PI * 2; return Math.round((a > Math.PI ? a - Math.PI * 2 : a) * 100); };

/** Two guns, or nothing, in one byte. */
const two = (a, b) => (a ? GUNS.indexOf(a) + 1 : 0) | (b ? GUNS.indexOf(b) + 1 : 0) << 4, untwo = v => [v & 15 ? GUNS[(v & 15) - 1] : 0, v >> 4 ? GUNS[(v >> 4) - 1] : 0];

/** ids: roster order shared by both sides, so a player is one byte. */
export function pack(s, ids) {
  const w = new W(), at = id => { const i = ids.indexOf(id); return i < 0 ? 255 : i; }; w.u24(s.k).u16(s.l);
  w.u8(s.p.length); for (const p of s.p) { w.u8(at(p[0])).u16(p[1]).i16(p[2]).i16(p[3]).i16(p[4]).u8(turn(p[5])).u8(p[6]).u8(GUNS.indexOf(p[7]) | Math.min(p[8], 15) << 4).u8(p[9]).u8(p[10]).u8(p[11]).u8(p[12]).u24(p[13]).u8(p[14] / 4).u8(two(p[15], p[16])).u8(two(p[17], 0)).u8(p[18] | p[19] << 4); if (p[11] & 32) w.u8(p[20]).u8(p[21]); }
  const q = s.q.slice(0, 30); w.u8(q.length); for (const a of q) w.u16(a[0] & 65535).u8(GUNS.indexOf(a[1])).u16(a[2]).i16(a[3]).i8(a[4] / 20).i8(a[5] / 20);
  w.u8(s.i.length); for (const k of s.i) w.u8(k ? GUNS.indexOf(k) + 1 : 0);
  w.u8(s.c.length); for (const a of s.c) w.u16(a[0] & 65535).u8(GUNS.indexOf(a[1])).u16(a[2]).i16(a[3]).u8(a[4]);
  w.u8(s.w[0]).u8(s.w[1]).u8(s.w[2] << 6 | s.w[3]);
  const e = s.e.filter(x => KEEP.has(x[0])).slice(-40); w.u8(e.length);
  for (const x of e) {
    if (x[0] === 'shot') w.u8(0).u8(at(x[1])).u8(GUNS.indexOf(x[2])).u16(x[3]).i16(x[4]).i16(x[5]).u8(x[6]);
    else if (x[0] === 'boom') w.u8(1).u8(GUNS.indexOf(x[1])).u16(x[2]).i16(x[3]);
    else if (x[0] === 'ko') w.u8(2).u8(at(x[1])).u8(at(x[2])).u8(GUNS.indexOf(x[3]) | (x[8] ? 128 : 0)).u16(x[4]).i16(x[5]).i8(x[6] / 8).i8(x[7] / 8);
    else if (x[0] === 'hit') w.u8(3).u8(at(x[1])).u8(at(x[2])).u8(Math.min(127, x[3]) | (x[6] ? 128 : 0)).u16(x[4]).i16(x[5]);
    else if (x[0] === 'get') w.u8(4).u8(at(x[1])).u8(GUNS.indexOf(x[2])).u16(x[3]).i16(x[4]);
    else if (x[0] === 'spawn') w.u8(5).u8(at(x[1])).u16(x[2]).i16(x[3]);
    else if (x[0] === 'cloud') w.u8(8).u8(GUNS.indexOf(x[1])).u16(x[2]).i16(x[3]);
    else if (x[0] === 'round') w.u8(9).u8(x[1]);
    else if (x[0] === 'down') w.u8(10).u8(at(x[1])).u8(at(x[2])).u8(GUNS.indexOf(x[3]) | (x[6] ? 128 : 0)).u16(x[4]).i16(x[5]);
    else if (x[0] === 'up') w.u8(11).u8(at(x[1])).u8(at(x[2]));
    else w.u8(x[0] === 'load' ? 7 : 6).u8(at(x[1]));
  }
  return Uint8Array.from(w.b);
}
export function unpack(b, ids) {
  const r = new Rd(b), id = () => ids[r.u8()] ?? '?', s = { t: 's', k: r.u24(), l: r.u16(), p: [], q: [], i: [], c: [], w: [], e: [] };
  for (let n = r.u8(); n--;) { const p = [id(), r.u16(), r.i16(), r.i16(), r.i16(), unturn(r.u8()), r.u8()], g = r.u8(); p.push(GUNS[g & 15], g >> 4, r.u8(), r.u8(), r.u8(), r.u8(), r.u24(), r.u8() * 4); p.push(...untwo(r.u8()), untwo(r.u8())[0]); const b = r.u8(); p.push(b & 15, b >> 4); if (p[11] & 32) p.push(r.u8(), r.u8()); else p.push(0, 0); s.p.push(p); }
  for (let n = r.u8(); n--;) s.q.push([r.u16(), GUNS[r.u8()], r.u16(), r.i16(), r.i8() * 20, r.i8() * 20]);
  for (let n = r.u8(); n--;) s.i.push(GUNS[r.u8() - 1] || 0);
  for (let n = r.u8(); n--;) s.c.push([r.u16(), GUNS[r.u8()], r.u16(), r.i16(), r.u8()]);
  { const a = r.u8(), b = r.u8(), c = r.u8(); s.w = [a, b, c >> 6, c & 63]; }
  for (let n = r.u8(); n--;) switch (r.u8()) {
    case 0: s.e.push(['shot', id(), GUNS[r.u8()], r.u16(), r.i16(), r.i16(), r.u8()]); break;
    case 1: s.e.push(['boom', GUNS[r.u8()], r.u16(), r.i16()]); break;
    case 2: { const a = id(), b = id(), g = r.u8(); s.e.push(['ko', a, b, GUNS[g & 127], r.u16(), r.i16(), r.i8() * 8, r.i8() * 8, g >> 7]); break; }
    case 3: { const a = id(), b = id(), d = r.u8(); s.e.push(['hit', a, b, d & 127, r.u16(), r.i16(), d >> 7]); break; }
    case 4: s.e.push(['get', id(), GUNS[r.u8()], r.u16(), r.i16()]); break;
    case 5: s.e.push(['spawn', id(), r.u16(), r.i16()]); break;
    case 7: s.e.push(['load', id()]); break;
    case 8: s.e.push(['cloud', GUNS[r.u8()], r.u16(), r.i16()]); break;
    case 9: s.e.push(['round', r.u8()]); break;
    case 10: { const a = id(), b = id(), g = r.u8(); s.e.push(['down', a, b, GUNS[g & 127], r.u16(), r.i16(), g >> 7]); break; }
    case 11: s.e.push(['up', id(), id()]); break;
    default: s.e.push(['toss', id()]);
  }
  return s;
}

/** Inputs are consecutive ticks: one sequence number, then 8 bytes each. Moves are exact so prediction still matches. */
export function packInputs(list) { const w = new W().u24(list[0][0]); for (const a of list) w.i8(a[1]).i8(a[2]).i16(a[3]).u8(a[4] | a[6] << 1 | (a[7] || 0) << 2).u8(a[5] & 255).u8((a[8] || 0) & 255).u8((a[9] || 0) & 255); return Uint8Array.from(w.b); }
export function unpackInputs(b) { const r = new Rd(b), out = []; let q = r.u24(); while (r.i + 8 <= b.length) { const mx = r.i8(), my = r.i8(), aim = r.i16(), f = r.u8(); out.push([q++, mx, my, aim, f & 1, r.u8(), f >> 1 & 1, f >> 2 & 1, r.u8(), r.u8()]); } return out; }
