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

// Guns never run dry and never reload; rate: seconds between shots, zoom: how much more the scope shows, tip: hand to muzzle
export const WEAPONS = {
  pistol:  { rate: .21, dmg: 15, speed: 1200, grav: 0, r: 4, spread: .014, life: .78, knock: 60, tip: 24, zoom: 1.2 },
  smg:     { rate: .078, dmg: 7, speed: 1250, grav: 0, r: 4, spread: .045, life: .62, knock: 32, tip: 28, zoom: 1.2 },
  ak:      { rate: .12, dmg: 13, speed: 1400, grav: 0, r: 4, spread: .024, life: .81, knock: 60, tip: 38, zoom: 1.45 },
  shotgun: { rate: .95, dmg: 11, pellets: 8, speed: 1200, grav: 0, r: 4, spread: .12, life: .35, knock: 75, tip: 37, zoom: 1 },
  sniper:  { rate: 1.5, dmg: 84, speed: 2500, grav: 0, r: 5, spread: .05, steady: 0, life: .9, knock: 230, tip: 46, zoom: 2 },
  rocket:  { rate: 1.6, dmg: 40, speed: 430, grav: 0, accel: 900, r: 9, spread: 0, life: 2.4, boom: { r: 125, dmg: 90 }, knock: 200, tip: 42, zoom: 1.35 },
};
export const GUN_Y = -9; // shoulder height, where bullets leave the player
const HEAD_TOP = 42, NECK = 13, HEADSHOT = 1.5; // the head stands above the walking box, but bullets still hit it
export const BOMB = { speed: 720, grav: 950, r: 8, boom: { r: 145, dmg: 100 } };
const DROPS = ['smg', 'ak', 'shotgun', 'sniper', 'rocket', 'grenade', 'cha', 'cha', 'smg', 'ak', 'shotgun', 'grenade'];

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
/** Direction and speed of every bullet of one shot. The same seed gives the same bullets on every phone, so each phone can draw them itself. */
export function bulletsOf(gun, a, seed, calm) {
  const w = WEAPONS[gun], loose = w.spread * (calm && w.zoom > 1 ? w.steady ?? .45 : 1), n = seed & 127, out = [];
  for (let i = 0; i < (w.pellets || 1); i++) out.push([a + (luck(n * 16 + i) - .5) * 2 * loose, w.speed * (w.pellets ? .88 + luck(n * 16 + i + 5000) * .24 : 1)]);
  return out;
}

export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const idle = () => ({ mx: 0, my: 0, aim: 0, fire: false, bomb: 0, assist: false, scope: false, act: 0 });
const R = Math.round;
export function swapGuns(p) { if (!p.alt) return false; [p.gun, p.alt] = [p.alt, p.gun]; p.cd = Math.max(p.cd || 0, .28); return true; }

function muzzle(map, p, a, tip = 26) {
  const x = p.x + Math.cos(a) * tip, y = p.y + GUN_Y + Math.sin(a) * tip;
  return sees(map, p.x, p.y + GUN_Y, x, y) ? [x, y] : [p.x, p.y + GUN_Y];
}
/** Thumb aiming is rough, so pull the shot most of the way to an enemy that is nearly lined up. */
function assist(map, players, p, w, a) {
  let best = .17, to = a;
  for (const o of players) {
    if (o.id === p.id || o.dead) continue;
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d > Math.min(1100, w.speed * w.life)) continue;
    const t = d / w.speed, g = Math.atan2(o.y + o.vy * t * .7 - p.y - GUN_Y, o.x + o.vx * t * .95 - p.x);
    const diff = Math.abs(angDiff(g, a));
    if (diff < best && sees(map, p.x, p.y + GUN_Y, o.x, o.y)) { best = diff; to = g; }
  }
  return angDiff(a + angDiff(to, a) * .7, 0);
}
/** Where a shot starts and where it goes: [x, y, angle, through the scope]. */
export function aimShot(map, players, p, i) { const w = WEAPONS[p.gun], a = Math.round((i.assist ? assist(map, players, p, w, i.aim) : angDiff(i.aim, 0)) * 1000) / 1000; return [...muzzle(map, p, a, w.tip), a, !!i.scope && w.zoom > 1]; }

export class Sim {
  constructor({ map = 'chhad', seconds = 180, level = 1 } = {}) {
    this.map = MAPS[map]; this.level = level;
    this.players = new Map(); this.projs = []; this.events = [];
    this.tick = 0; this.left = seconds * HZ; this.over = false; this.nextId = 1;
    this.items = this.map.items.map(([x, y], n) => ({ n, x, y, k: n % 2 ? null : this.roll(), wait: n % 2 ? 3 + n * .7 : 0 }));
  }

  roll() { return DROPS[Math.floor(Math.random() * DROPS.length)]; }

  addPlayer({ id, name, char, bot = false, remote = false }) {
    const p = {
      id, name, char, bot, remote, x: 0, y: 0, vx: 0, vy: 0, ground: false, jet: false, boost: 0,
      hp: HEALTH, gun: 'pistol', alt: null, bombs: 2, cd: 0, score: 0, falls: 0, dead: 0, shield: SHIELD, calm: 0,
      aim: 0, in: idle(), queue: [], ack: 0, starve: 0, bombSeen: 0, actSeen: 0,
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
    Object.assign(p, { x: at[0], y: at[1], px: at[0], py: at[1], vx: 0, vy: 0, jet: false, hp: HEALTH, boost: 0, gun: 'pistol', alt: null, bombs: 2, dead: 0, shield: SHIELD, cd: .2, calm: 0 });
    this.events.push(['spawn', p.id, R(p.x), R(p.y)]);
  }

  /** Inputs from another phone: list of [seq, mx, my, aim, fire, bomb, assist, scope, act], may arrive out of order. */
  pushInputs(id, list) {
    const p = this.players.get(id);
    if (!p || !Array.isArray(list)) return;
    for (const a of list) {
      if (!Array.isArray(a) || a.length < 7 || !a.every(Number.isFinite)) continue;
      if (a[0] <= p.ack || p.queue.some(q => q.seq === a[0])) continue;
      p.queue.push({ seq: a[0], mx: clamp(a[1] / 100, -1, 1), my: clamp(a[2] / 100, -1, 1), aim: a[3] / 1000, fire: !!a[4], bomb: a[5], assist: !!a[6], scope: !!a[7], act: a[8] | 0 });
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
      p.bombSeen = p.in.bomb; p.actSeen = p.in.act;
      return;
    }
    p.aim = p.in.aim;
    p.shield = Math.max(0, p.shield - DT);
    p.cd = Math.max(p.in.fire ? -DT : 0, p.cd - DT);
    p.calm += DT;
    if (p.calm > 5 && p.hp < HEALTH) p.hp = Math.min(HEALTH, p.hp + HEALTH * .07 * DT);
    if (p.in.act !== p.actSeen) { p.actSeen = p.in.act; this.swap(p); }
    if (p.in.fire && p.cd <= 0) this.shoot(p);
    if (p.in.bomb > p.bombSeen) { p.bombSeen = p.in.bomb; if (p.bombs > 0) this.toss(p); }
  }

  /** `act` counts the presses of the swap button. */
  swap(p) { if (swapGuns(p)) this.events.push(['load', p.id]); }

  shoot(p) {
    const w = WEAPONS[p.gun], [x, y, a, calm] = aimShot(this.map, this.players.values(), p, p.in), seed = this.nextId & 127;
    for (const [b, v] of bulletsOf(p.gun, a, seed, calm)) this.launch({ id: this.nextId++, k: p.gun, by: p.id, x, y, vx: Math.cos(b) * v, vy: Math.sin(b) * v, life: w.life });
    this.events.push(['shot', p.id, p.gun, R(x), R(y), R(a * 1000), seed | (calm ? 128 : 0)]);
    p.cd += w.rate; p.shield = 0; // += keeps the rhythm even when the rate is not a whole number of ticks
  }

  /** A shot fired by somebody who is just climbing through a thin floor gets out of it first. */
  launch(q) { q.px = q.x; q.py = q.y; q.in = this.map.solids.find(s => s.one && holds(s, q.x, q.y)); this.projs.push(q); }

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
    q.life -= DT; q.px = q.x; q.py = q.y;
    if (q.life <= 0) { this.pop(q, w); return false; }
    q.vy += w.grav * DT;
    if (w.accel) { const s = Math.hypot(q.vx, q.vy), n = Math.min(980, s + w.accel * DT) / s; q.vx *= n; q.vy *= n; }
    const steps = Math.ceil(Math.max(Math.abs(q.vx), Math.abs(q.vy)) * DT / 8) || 1, h = DT / steps;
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
        if (o.dead || o.id === q.by) continue;
        if (!hits(q.x, q.y, w.r, w.r, { x: o.x - HW, y: o.y - HEAD_TOP, w: HW * 2, h: HEAD_TOP + HH })) continue;
        if (w.dmg) {
          const s = Math.hypot(q.vx, q.vy) || 1;
          const head = q.y < o.y - NECK && !w.boom;
          this.hurt(o, w.dmg * (head ? HEADSHOT : 1), q.by, q.k, q.vx / s * w.knock, q.vy / s * w.knock * .6, head);
        }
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
      for (const p of this.players.values()) {
        if (p.dead || Math.abs(p.x - it.x) > 34 || Math.abs(p.y - it.y) > 42) continue;
        if (it.k === 'cha') { if (p.hp >= HEALTH) continue; p.hp = Math.min(HEALTH, p.hp + HEALTH * .6); }
        else if (it.k === 'grenade') { if (p.bombs >= 5) continue; p.bombs = Math.min(5, p.bombs + 2); }
        else {
          if (p.gun === it.k || p.alt === it.k) continue;
          p.alt = p.gun; p.gun = it.k; p.cd = .2; // the gun you were holding stays with you, one tap away
        }
        this.events.push(['get', p.id, it.k, it.x, it.y]);
        it.k = null; it.wait = 9 + Math.random() * 6;
        break;
      }
    }
  }

  /** Compact state for the other phones. Field order is mirrored in Client.snap and pack.js. */
  snapshot(events) {
    return {
      t: 's', k: this.tick, l: this.left,
      p: [...this.players.values()].map(p => [p.id, R(p.x * 10), R(p.y * 10), R(p.vx), R(p.vy), R(p.aim * 100), lifeLeft(p), p.gun, p.bombs, p.score, p.falls,
        (p.ground ? 1 : 0) | (p.jet ? 2 : 0) | (p.shield > 0 ? 16 : 0), Math.ceil(p.dead * 10), p.ack, R(p.boost), p.alt || 0]),
      q: this.projs.filter(q => q.k === 'rocket' || q.k === 'grenade').map(q => [q.id, q.k, R(q.x), R(q.y), R(q.vx), R(q.vy)]),
      i: this.items.map(i => i.k || 0),
      e: events,
    };
  }
}
