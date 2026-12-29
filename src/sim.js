// Game rules. Runs on the host's phone; clients reuse stepBody() to predict their own movement.
import { MAPS } from './maps.js';
import { think } from './bots.js';

export const HZ = 60, DT = 1 / HZ, HW = 15, HH = 26, MAX_PLAYERS = 8;
export const RUN = 120, FLY = 150;
const GRAV = 700, UP_MAX = 190, FALL_MAX = 320, HOP = 190, STEP_UP = 34; // everything is slow on purpose, and flying never runs out
/** Flying goes where the thumb points: FLY sideways, UP_MAX up or down at full push, level when the thumb is level. LIFT: this far up takes off, less is walking. LIFT_AIR: any push up in the air starts the engine again,
 *  and so does a push to the side after falling faster than CATCH (a small step down is just walked). CUT: pointing this far down, or letting go, switches the engine off. */
const LIFT = -.3, LIFT_AIR = -.15, CUT = .5, CATCH = 240, THRUST = 1200, SOFT = 7;
/** How fast a push of the stick is meant to be, 0 to 1: small pushes are gentle. */
export const ease = v => Math.sign(v) * Math.min(1, Math.abs(v) * 1.15) ** 1.3;
/** Life of a full player. Phones are told the share that is left, 0 to 100, so this number can change without a new VER. */
export const HEALTH = 250;
export const lifeLeft = p => p.hp > 0 ? Math.max(1, Math.round(p.hp / HEALTH * 100)) : 0;
const RESPAWN = 2.6, SHIELD = 2, BOMB_FUSE = 1.35;

// Guns never run dry and never reload. rate: seconds between shots, range: how far a bullet gets, about what a phone shows (a scope shows more), zoom: how much more the scope shows, tip: hand to muzzle,
// one: small enough for one hand, so two can be held at once, keep: hits as hard at the end of its range, spin: seconds before it starts firing, pierce: goes through people
export const WEAPONS = {
  pistol:  { rate: .21, dmg: 15, speed: 1200, range: 360, r: 4, spread: .014, knock: 60, tip: 24, zoom: 1.2, one: true },
  uzi:     { rate: .07, dmg: 6.5, speed: 1200, range: 300, r: 4, spread: .06, knock: 28, tip: 27, zoom: 1, one: true },
  magnum:  { rate: .42, dmg: 34, speed: 1500, range: 410, r: 4.5, spread: .008, knock: 150, tip: 28, zoom: 1.2, one: true },
  smg:     { rate: .078, dmg: 7, speed: 1250, range: 350, r: 4, spread: .04, knock: 32, tip: 28, zoom: 1.2, one: true },
  ak:      { rate: .12, dmg: 13, speed: 1400, range: 440, r: 4, spread: .024, knock: 60, tip: 38, zoom: 1.3 },
  m4:      { rate: .095, dmg: 10, speed: 1600, range: 490, r: 4, spread: .015, knock: 44, tip: 38, zoom: 1.6 },
  shotgun: { rate: .95, dmg: 11, pellets: 8, speed: 1200, range: 215, r: 4, spread: .14, knock: 75, tip: 37, zoom: 1 },
  mini:    { rate: .055, dmg: 6.5, speed: 1350, range: 390, r: 4, spread: .05, knock: 24, tip: 40, zoom: 1, spin: .55 },
  flame:   { rate: .07, dmg: 8.5, speed: 430, range: 175, r: 9, spread: .13, knock: 8, tip: 40, zoom: 1 },
  laser:   { rate: .8, dmg: 62, speed: 6000, range: 540, r: 5, spread: 0, knock: 120, tip: 36, zoom: 1.5, keep: true, pierce: true },
  sniper:  { rate: 1.5, dmg: 84, speed: 2500, range: 900, r: 5, spread: .05, steady: 0, knock: 230, tip: 46, zoom: 2, keep: true },
  rocket:  { rate: 1.6, dmg: 40, speed: 430, range: 560, accel: 900, r: 9, spread: 0, life: .75, boom: { r: 125, dmg: 90 }, knock: 200, tip: 42, zoom: 1.35 },
};
for (const w of Object.values(WEAPONS)) w.life ??= w.range / w.speed;
/** Two guns at once: every bullet does this share of its damage and strays more, and there is no scope. */
const PAIR = .7, STRAY = 1.7;
/** A phone lies on its side and shows about half as much up and down, so guns reach less far that way too. */
const tilt = a => 1 - .35 * Math.sin(a) ** 2;
export const rangeOf = (gun, a = 0) => WEAPONS[gun].range * tilt(a);
/** Bullets lose strength over the last part of their way. q: how much of it is behind them, 0 to 1. */
const fade = q => 1 - .4 * Math.max(0, q - .6) / .4;
export const GUN_Y = -9; // shoulder height, where bullets leave the player
const HEAD_TOP = 42, NECK = 13, HEADSHOT = 1.5; // the head stands above the walking box, but bullets still hit it
export const BOMB = { speed: 720, grav: 950, r: 8, boom: { r: 145, dmg: 100 } };
const DROPS = ['uzi', 'uzi', 'magnum', 'magnum', 'smg', 'smg', 'ak', 'ak', 'm4', 'm4', 'shotgun', 'shotgun', 'flame', 'laser', 'mini', 'sniper', 'rocket', 'grenade', 'grenade', 'grenade', 'cha', 'cha', 'cha', 'cha'], DROPPED = 10; // DROPPED: seconds a gun somebody left behind stays there

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hits = (x, y, hw, hh, s) => x + hw > s.x && x - hw < s.x + s.w && y + hh > s.y && y - hh < s.y + s.h;
export const blocked = (map, x, y, hw = HW, hh = HH) => map.solids.some(s => !s.one && hits(x, y, hw, hh, s));

/** Moves one player for one tick. Must stay free of outside state so host and client agree. */
export function stepBody(p, i, map) {
  p.jet = p.ground ? i.my < LIFT : p.jet ? (i.mx !== 0 || i.my !== 0) && i.my < CUT : i.my < LIFT_AIR || (Math.abs(i.mx) > .3 && i.my < .35 && p.vy > CATCH);
  const acc = (p.ground ? 800 : 560) * DT; // about a seventh of a second to full speed: soft, but it still stops where you want
  p.vx += clamp(i.mx * (p.jet ? FLY : RUN) - p.vx, -acc, acc);
  if (p.jet) {
    if (p.ground) p.vy = -HOP;
    p.vy += clamp((ease(i.my) * UP_MAX - p.vy) * SOFT, -THRUST, THRUST) * DT; // the closer to the wanted speed, the gentler
  } else p.vy += GRAV * DT;
  p.vy = clamp(p.vy, -UP_MAX - Math.max(0, p.boost || 0), FALL_MAX);
  p.boost = Math.max(0, (p.boost || 0) - 900 * DT);
  let kx = 1, ky = 1;
  for (const w of map.water) if (hits(p.x, p.y + 8, HW, HH - 8, w)) { kx = .6; ky = p.vy > 0 ? .4 : .85; }

  let nx = clamp(p.x + p.vx * kx * DT, HW, map.w - HW);
  for (const s of map.solids) {
    if (s.one || !hits(nx, p.y, HW, HH, s)) continue;
    const lift = p.y + HH - s.y;
    if (lift > 0 && lift <= (p.ground ? STEP_UP : p.jet ? 12 : 0) && !blocked(map, nx, s.y - HH - .01)) { p.y = s.y - HH - .01; continue; }
    nx = p.vx > 0 ? s.x - HW - .01 : s.x + s.w + HW + .01;
    p.vx = 0;
  }
  p.x = clamp(nx, HW, map.w - HW);

  const feet = p.y + HH;
  let ny = p.y + p.vy * ky * DT;
  p.ground = false;
  if (ny < HH) { ny = HH; p.vy = Math.max(0, p.vy); }
  for (const s of map.solids) {
    if (s.one) {
      if (p.vy < 0 || i.my > .6 || feet > s.y + 1 || ny + HH < s.y || p.x + HW <= s.x || p.x - HW >= s.x + s.w) continue;
      ny = s.y - HH; p.vy = 0; p.ground = true;
    } else if (hits(p.x, ny, HW, HH, s)) {
      if (p.vy >= 0 && feet <= s.y + 6) { ny = s.y - HH - .01; p.ground = true; }
      else if (p.vy < 0) {
        ny = s.y + s.h + HH + .01;
        const left = p.x + HW - s.x, right = s.x + s.w - p.x + HW, side = left < right ? -1 : 1, over = Math.min(left, right); // only a shoulder caught the edge: slip past it instead of stopping
        if (over < 14) { const to = p.x + side * Math.min(over + .02, 2.5); if (to > HW && to < map.w - HW && !blocked(map, to, ny)) { p.x = to; continue; } }
      } else continue;
      p.vy = 0;
    }
  }
  p.y = ny;
}

const holds = (s, x, y) => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h;
/** True when nothing solid sits between two points. Thin floors count too, unless one of the points is inside (somebody climbing through). */
export function sees(map, x1, y1, x2, y2) {
  for (const s of map.solids) {
    if (s.one && (holds(s, x1, y1) || holds(s, x2, y2))) continue;
    let t0 = 0, t1 = 1;
    const dx = x2 - x1, dy = y2 - y1;
    let miss = false;
    for (const [o, d, lo, hi] of [[x1, dx, s.x, s.x + s.w], [y1, dy, s.y, s.y + s.h]]) {
      if (Math.abs(d) < 1e-6) { if (o <= lo || o >= hi) miss = true; continue; }
      const a = (lo - o) / d, b = (hi - o) / d;
      t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    }
    if (!miss && t0 < t1) return false;
  }
  return true;
}

/** How far a bullet gets from here before it meets something solid, at most `far`. */
export function reach(map, x, y, a, far) {
  const c = Math.cos(a), n = Math.sin(a);
  let best = far;
  for (const s of map.solids) {
    if (holds(s, x, y)) continue;
    let t0 = 0, t1 = best;
    for (const [o, d, lo, hi] of [[x, c, s.x, s.x + s.w], [y, n, s.y, s.y + s.h]]) {
      if (Math.abs(d) < 1e-9) { if (o <= lo || o >= hi) t1 = -1; continue; }
      const p = (lo - o) / d, q = (hi - o) / d;
      t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    }
    if (t0 < t1) best = t0;
  }
  return best;
}
const luck = n => { let h = Math.imul(n + 1, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
/** Direction, speed and reach of every bullet of one shot. The same seed gives the same bullets on every phone, so each phone can draw them itself.
 *  The two top bits of the seed say how the gun is held: 1 right gun of two, 2 through the scope, 3 left gun of two. */
export function bulletsOf(gun, a, seed) {
  const w = WEAPONS[gun], how = seed >> 6, loose = w.spread * (how === 2 ? w.steady ?? .45 : how ? STRAY : 1), n = (seed & 63) + (how === 3 ? 64 : 0), out = [];
  for (let i = 0; i < (w.pellets || 1); i++) { const b = a + (luck(n * 16 + i) - .5) * 2 * loose, v = w.speed * (w.pellets ? .88 + luck(n * 16 + i + 5000) * .24 : 1); out.push([b, v, v * w.life * tilt(b)]); }
  return out;
}

export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const idle = () => ({ mx: 0, my: 0, aim: 0, fire: false, bomb: 0, assist: false, scope: false, act: 0, take: 0, both: 0 });
const R = Math.round;
const one = k => !!WEAPONS[k]?.one;
/** What a player carries: `gun` in the hands with `off` in the left one (small guns only), and `alt` with `altoff` on the back. */
export function swapGuns(p) { if (!p.alt) return false; [p.gun, p.alt, p.off, p.altoff] = [p.alt, p.gun, p.altoff || null, p.off || null]; p.cd = Math.max(p.cd || 0, .28); return true; }
/** What the both-hands button does with the guns a player already carries: 1 takes the small gun from the back into the left hand, -1 puts it back, 0 nothing. */
export const canPair = p => p.off ? p.alt ? 0 : -1 : one(p.gun) && one(p.alt) && !p.altoff ? 1 : 0;
/** The gun on the ground a player stands at, and what can be done with it. take: instead of the one in the hands, both: into the left hand. Nothing here happens by itself. */
export function offerAt(items, p) {
  for (const it of items) {
    if (!WEAPONS[it.k] || !atItem(p, it)) continue;
    const take = !!p.alt && ![p.gun, p.off, p.alt].includes(it.k), both = one(it.k) && one(p.gun) && p.off !== it.k;
    if (take || both) return { it, k: it.k, take, both };
  }
  return null;
}
const atItem = (p, it) => Math.abs(p.x - it.x) <= 34 && Math.abs(p.y - it.y) <= 42;
/** One tick of the triggers: which hands fire now (false right, true left). The host uses it for everybody, a guest's phone for its own shots. */
export function pull(p, fire) {
  const w = WEAPONS[p.gun], out = []; p.hot = w.spin ? clamp((p.hot || 0) + (fire ? DT : -DT * 1.5), 0, w.spin) : 0;
  p.cd = Math.max(fire ? -DT : 0, p.cd - DT); if (fire && p.cd <= 0 && p.hot >= (w.spin || 0)) { p.cd += w.rate; out.push(false); } // += keeps the rhythm even when the rate is not a whole number of ticks
  if (p.off) { const v = WEAPONS[p.off]; p.cd2 = Math.max(fire ? -DT : v.rate / 2, (p.cd2 || 0) - DT); if (fire && p.cd2 <= 0) { p.cd2 += v.rate; out.push(true); } } // half a step behind the right one
  return out;
}

/** The left gun is held a little higher. */
function muzzle(map, p, a, tip = 26, left) {
  const up = left ? Math.cos(a) < 0 ? -5 : 5 : 0, x = p.x + Math.cos(a) * tip + Math.sin(a) * up, y = p.y + GUN_Y + Math.sin(a) * tip - Math.cos(a) * up;
  return sees(map, p.x, p.y + GUN_Y, x, y) ? [x, y] : [p.x, p.y + GUN_Y];
}
/** The enemy nearly lined up with angle `a` and within reach of the gun: the angle that hits, or null. */
export function lineUp(map, players, p, gun, a) {
  let best = .17, to = null; const w = WEAPONS[gun];
  for (const o of players) {
    if (o.id === p.id || o.dead) continue;
    const d = Math.hypot(o.x - p.x, o.y - p.y), t = d / w.speed, g = Math.atan2(o.y + o.vy * t * .7 - p.y - GUN_Y, o.x + o.vx * t * .95 - p.x);
    if (d > rangeOf(gun, g) + 30) continue;
    const diff = Math.abs(angDiff(g, a));
    if (diff < best && sees(map, p.x, p.y + GUN_Y, o.x, o.y)) { best = diff; to = g; }
  }
  return to;
}
/** Thumb aiming is rough, so pull the shot most of the way to an enemy that is nearly lined up. */
function assist(map, players, p, gun, a) { return angDiff(a + angDiff(lineUp(map, players, p, gun, a) ?? a, a) * .7, 0); }
/** How much more the player sees through the scope: nothing with a gun in each hand. */
export const zoomOf = p => p.off ? 1 : WEAPONS[p.gun].zoom;
/** Where a shot starts and where it goes: [x, y, angle, how the gun is held (see bulletsOf)]. */
export function aimShot(map, players, p, i, left) {
  const g = left ? p.off : p.gun, a = Math.round((i.assist ? assist(map, players, p, g, i.aim) : angDiff(i.aim, 0)) * 1000) / 1000;
  return [...muzzle(map, p, a, WEAPONS[g].tip, left), a, p.off ? left ? 3 : 1 : i.scope && zoomOf(p) > 1 ? 2 : 0];
}

export class Sim {
  constructor({ map = 'chhad', seconds = 180 } = {}) {
    this.map = MAPS[map];
    this.players = new Map(); this.projs = []; this.events = [];
    this.tick = 0; this.left = seconds * HZ; this.over = false; this.nextId = 1;
    this.items = this.map.items.map(([x, y], n) => ({ n, x, y, k: n % 2 ? null : this.roll(), wait: n % 2 ? 3 + n * .7 : 0 }));
  }

  roll() { return DROPS[Math.floor(Math.random() * DROPS.length)]; }

  addPlayer({ id, name, char, bot = false, remote = false }) {
    const p = {
      id, name, char, bot, remote, x: 0, y: 0, vx: 0, vy: 0, ground: false, jet: false, boost: 0,
      hp: HEALTH, gun: 'pistol', off: null, alt: null, altoff: null, bombs: 2, cd: 0, cd2: 0, hot: 0, score: 0, falls: 0, dead: 0, shield: SHIELD, calm: 0,
      aim: 0, in: idle(), queue: [], ack: 0, starve: 0, bombSeen: 0, actSeen: 0, takeSeen: 0, bothSeen: 0,
    };
    this.players.set(id, p);
    this.spawn(p);
    return p;
  }

  removePlayer(id) { this.players.delete(id); }

  spawn(p) {
    // Farthest-from-enemies wins, with some luck so it is not predictable.
    let best = -1, at = this.map.spawns[0];
    for (const s of this.map.spawns) {
      let near = 900;
      for (const o of this.players.values()) if (o !== p && !o.dead) near = Math.min(near, Math.hypot(o.x - s[0], o.y - s[1]));
      const v = near + Math.random() * 350;
      if (v > best) { best = v; at = s; }
    }
    Object.assign(p, { x: at[0], y: at[1], px: at[0], py: at[1], vx: 0, vy: 0, jet: false, hp: HEALTH, boost: 0, gun: 'pistol', off: null, alt: null, altoff: null, hot: 0, bombs: 2, dead: 0, shield: SHIELD, cd: .2, calm: 0 });
    this.events.push(['spawn', p.id, R(p.x), R(p.y)]);
  }

  /** Inputs from another phone: list of [seq, mx, my, aim, fire, bomb, assist, scope, act, take + 16 * both], may arrive out of order. */
  pushInputs(id, list) {
    const p = this.players.get(id);
    if (!p || !Array.isArray(list)) return;
    for (const a of list) {
      if (!Array.isArray(a) || a.length < 7 || !a.every(Number.isFinite)) continue;
      if (a[0] <= p.ack || p.queue.some(q => q.seq === a[0])) continue;
      p.queue.push({ seq: a[0], mx: clamp(a[1] / 100, -1, 1), my: clamp(a[2] / 100, -1, 1), aim: a[3] / 1000, fire: !!a[4], bomb: a[5], assist: !!a[6], scope: !!a[7], act: a[8] | 0, take: a[9] & 15, both: a[9] >> 4 & 15 });
    }
    p.queue.sort((a, b) => a.seq - b.seq);
    if (p.queue.length > 90) p.queue.splice(0, p.queue.length - 90);
  }

  step() {
    if (this.over) return;
    this.tick++;
    for (const p of this.players.values()) {
      p.px = p.x; p.py = p.y;
      if (p.remote) this.stepRemote(p);
      else {
        if (p.bot) p.in = think(p, this);
        if (!p.dead) stepBody(p, p.in, this.map);
      }
      this.act(p);
    }
    this.stepProjs();
    this.stepItems();
    if (--this.left <= 0) { this.over = true; this.events.push(['over']); }
  }

  stepRemote(p) {
    // One input per tick keeps host and client in agreement; run a second one to catch up after a lag spike.
    const n = p.queue.length > 30 ? 4 : p.queue.length > 14 ? 3 : p.queue.length > 6 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const q = p.queue.shift();
      if (q) { p.in = q; p.ack = q.seq; p.starve = 0; }
      else if (++p.starve < 40) return;
      else p.in = { ...p.in, mx: 0, my: 0, fire: false };
      if (!p.dead) stepBody(p, p.in, this.map);
    }
  }

  act(p) {
    if (p.dead) {
      p.dead -= DT;
      if (p.dead <= 0) this.spawn(p);
      p.bombSeen = p.in.bomb; p.actSeen = p.in.act; p.takeSeen = p.in.take; p.bothSeen = p.in.both;
      return;
    }
    p.aim = p.in.aim;
    p.shield = Math.max(0, p.shield - DT);
    p.calm += DT;
    if (p.calm > 5 && p.hp < HEALTH) p.hp = Math.min(HEALTH, p.hp + HEALTH * .07 * DT);
    if (p.in.act !== p.actSeen) { p.actSeen = p.in.act; this.swap(p); }
    if (p.in.take !== p.takeSeen) { p.takeSeen = p.in.take; this.take(p); }
    if (p.in.both !== p.bothSeen) { p.bothSeen = p.in.both; this.both(p); }
    for (const left of pull(p, p.in.fire)) this.shoot(p, left);
    if (p.in.bomb > p.bombSeen) { p.bombSeen = p.in.bomb; if (p.bombs > 0) this.toss(p); }
  }

  /** `act` counts the presses of the swap button. */
  swap(p) { if (swapGuns(p)) this.events.push(['load', p.id]); }

  /** The gun on the ground instead of the one in the hands, which stays there for a while. */
  take(p) {
    const o = offerAt(this.items, p); if (!o?.take) return;
    this.got(p, o.it); this.leave(o.it, p.gun); p.gun = o.k; p.off = null; p.hot = 0; p.cd = Math.max(p.cd, .2);
  }
  /** Another small gun for the left hand: from the ground, or else from the back. */
  both(p) {
    const o = offerAt(this.items, p), q = o?.both ? 0 : canPair(p);
    if (o?.both) { this.got(p, o.it); this.leave(o.it, p.off); p.off = o.k; }
    else if (q > 0) { p.off = p.alt; p.alt = null; } else if (q < 0) { p.alt = p.off; p.off = null; } else return;
    p.cd = Math.max(p.cd, .2); p.cd2 = .3; if (q) this.events.push(['load', p.id]);
  }
  got(p, it) { this.events.push(['get', p.id, it.k, it.x, it.y]); }
  leave(it, k) { it.k = k || null; it.left = k ? DROPPED : 0; it.wait = 9 + Math.random() * 6; }

  shoot(p, left = false) {
    const g = left ? p.off : p.gun, share = p.off ? PAIR : 1, [x, y, a, how] = aimShot(this.map, this.players.values(), p, p.in, left), seed = this.nextId & 63 | how << 6;
    for (const [b, v, far] of bulletsOf(g, a, seed)) this.launch({ id: this.nextId++, k: g, by: p.id, x, y, vx: Math.cos(b) * v, vy: Math.sin(b) * v, life: far / v, share });
    this.events.push(['shot', p.id, g, R(x), R(y), R(a * 1000), seed]); p.shield = 0;
  }

  /** A shot fired by somebody who is just climbing through a thin floor gets out of it first. */
  launch(q) { q.px = q.x; q.py = q.y; q.all = q.life; q.in = this.map.solids.find(s => s.one && holds(s, q.x, q.y)); this.projs.push(q); }

  toss(p) {
    const a = p.aim, [x, y] = muzzle(this.map, p, a);
    p.bombs--; p.shield = 0;
    this.launch({ id: this.nextId++, k: 'grenade', by: p.id, x, y, vx: Math.cos(a) * BOMB.speed + p.vx * .3, vy: Math.sin(a) * BOMB.speed - 120, life: BOMB_FUSE });
    this.events.push(['toss', p.id]);
  }

  stepProjs() {
    const keep = [];
    for (const q of this.projs) if (this.stepProj(q)) keep.push(q);
    this.projs = keep;
  }

  stepProj(q) {
    const w = q.k === 'grenade' ? BOMB : WEAPONS[q.k];
    if (q.life < 1e-6) { this.pop(q, w); return false; }
    const dt = Math.min(DT, q.life); q.life -= dt; q.px = q.x; q.py = q.y; // the last step is a short one, so the range is exact
    q.vy += (w.grav || 0) * DT;
    if (w.accel) { const s = Math.hypot(q.vx, q.vy), n = Math.min(980, s + w.accel * DT) / s; q.vx *= n; q.vy *= n; }
    const steps = Math.ceil(Math.max(Math.abs(q.vx), Math.abs(q.vy)) * dt / 8) || 1, h = dt / steps;
    for (let i = 0; i < steps; i++) {
      for (const ax of ['x', 'y']) {
        const v = ax === 'x' ? 'vx' : 'vy';
        q[ax] += q[v] * h;
        const s = this.map.solids.find(s => s !== q.in && hits(q.x, q.y, w.r * .6, w.r * .6, s));
        if (!s) continue;
        q[ax] -= q[v] * h; // back out of the wall, so a blast belongs to the side it was shot from
        if (q.k !== 'grenade') { this.pop(q, w); return false; }
        q[v] *= -.45;
        if (ax === 'y') q.vx *= .75;
      }
      if (q.in && !hits(q.x, q.y, w.r, w.r, q.in)) q.in = null;
      if (q.x < 0 || q.x > this.map.w || q.y < -500 || q.y > this.map.h) return false;
      for (const o of this.players.values()) {
        if (o.dead || o.id === q.by || q.past?.includes(o.id)) continue;
        if (!hits(q.x, q.y, w.r, w.r, { x: o.x - HW, y: o.y - HEAD_TOP, w: HW * 2, h: HEAD_TOP + HH })) continue;
        if (w.dmg) {
          const s = Math.hypot(q.vx, q.vy) || 1;
          const head = q.y < o.y - NECK && !w.boom;
          this.hurt(o, w.dmg * (q.share || 1) * (head ? HEADSHOT : 1) * (w.keep || w.boom ? 1 : fade(1 - q.life / q.all)), q.by, q.k, q.vx / s * w.knock, q.vy / s * w.knock * .6, head);
        }
        if (w.pierce) { (q.past ||= []).push(o.id); continue; }
        this.pop(q, w, o);
        return false;
      }
    }
    return true;
  }

  pop(q, w, direct) {
    if (!w.boom) return; // every phone draws bullets and their sparks itself, from the shot
    this.events.push(['boom', q.k, R(q.x), R(q.y)]);
    for (const o of this.players.values()) {
      if (o.dead) continue;
      const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy);
      if (d > w.boom.r + 14 || (o !== direct && !sees(this.map, q.x, q.y, o.x, o.y) && !sees(this.map, q.x, q.y, o.x, o.y - 28))) continue;
      const f = 1 - .65 * clamp(d / w.boom.r, 0, 1), self = o.id === q.by ? .4 : 1;
      const push = 520 * f;
      this.hurt(o, w.boom.dmg * f * self * (o === direct ? .5 : 1), q.by, q.k, dx / (d || 1) * push, dy / (d || 1) * push - 180 * f);
    }
  }

  hurt(o, dmg, by, k, kx, ky, head = false) {
    if (o.shield > 0 || o.dead) return;
    o.vx += kx; o.vy += ky; o.boost = Math.max(o.boost, Math.abs(ky));
    o.hp -= dmg; o.calm = 0;
    this.events.push(['hit', o.id, by, R(dmg), R(o.x), R(o.y), head ? 1 : 0]);
    if (o.hp > 0) return;
    o.hp = 0; o.dead = RESPAWN; o.falls++;
    const p = this.players.get(by);
    if (p && p !== o) p.score++;
    this.events.push(['ko', o.id, by, k, R(o.x), R(o.y), R(o.vx), R(o.vy), head ? 1 : 0]);
  }

  stepItems() {
    for (const it of this.items) {
      if (!it.k) { it.wait -= DT; if (it.wait <= 0) it.k = this.roll(); continue; }
      if (it.left > 0) { it.left -= DT; if (it.left <= 0) { this.leave(it, null); it.wait = 2; continue; } }
      for (const p of this.players.values()) {
        if (p.dead || !atItem(p, it)) continue;
        if (it.k === 'cha') { if (p.hp >= HEALTH) continue; p.hp = Math.min(HEALTH, p.hp + HEALTH * .6); }
        else if (it.k === 'grenade') { if (p.bombs >= 5) continue; p.bombs = Math.min(5, p.bombs + 2); }
        else {
          if (p.alt || p.gun === it.k || p.off === it.k) continue; // with two guns nothing changes by itself: see take() and both()
          if (p.off) p.alt = it.k; // both hands are full: onto the back
          else { p.alt = p.gun; p.gun = it.k; p.cd = .2; } // the gun you were holding stays with you, one tap away
        }
        this.got(p, it); this.leave(it, null);
        break;
      }
    }
  }

  /** Compact state for the other phones. Field order is mirrored in Client.snap and pack.js. */
  snapshot(events) {
    return {
      t: 's', k: this.tick, l: this.left,
      p: [...this.players.values()].map(p => [p.id, R(p.x * 10), R(p.y * 10), R(p.vx), R(p.vy), R(p.aim * 100), lifeLeft(p), p.gun, p.bombs, p.score, p.falls,
        (p.ground ? 1 : 0) | (p.jet ? 2 : 0) | (p.shield > 0 ? 16 : 0), Math.ceil(p.dead * 10), p.ack, R(p.boost), p.alt || 0, p.off || 0, p.altoff || 0]),
      q: this.projs.filter(q => q.k === 'rocket' || q.k === 'grenade').map(q => [q.id, q.k, R(q.x), R(q.y), R(q.vx), R(q.vy)]),
      i: this.items.map(i => i.k || 0),
      e: events,
    };
  }
}
