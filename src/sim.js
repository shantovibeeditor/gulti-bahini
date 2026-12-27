// Game rules. Runs on the host's phone; clients reuse stepBody() to predict their own movement.
import { MAPS } from './maps.js';
import { think } from './bots.js';

export const HZ = 60, DT = 1 / HZ, HW = 15, HH = 26, MAX_PLAYERS = 8;
const RUN = 285, GRAV = 1350, JET = 2750, UP_MAX = 410, FALL_MAX = 780, HOP = 330, STEP_UP = 34, FUEL_SEC = 2.7;
const RESPAWN = 2.6, SHIELD = 2, BOMB_FUSE = 1.35;

export const WEAPONS = {
  gulti:  { rate: .34, dmg: 20, speed: 880, grav: 420, r: 6, spread: .012, ammo: -1, life: 1.6, knock: 130 },
  muri:   { rate: .085, dmg: 6, speed: 920, grav: 120, r: 4, spread: .075, ammo: 70, life: .85, knock: 40 },
  jilapi: { rate: .48, dmg: 28, speed: 660, grav: 0, r: 11, spread: 0, ammo: 14, life: 3, bounce: 5, knock: 160 },
  ilish:  { rate: .95, dmg: 40, speed: 430, grav: 0, accel: 620, r: 12, spread: 0, ammo: 5, life: 2.4, boom: { r: 120, dmg: 62 }, knock: 200 },
};
export const BOMB = { speed: 720, grav: 950, r: 10, boom: { r: 145, dmg: 80 } };
const DROPS = ['muri', 'jilapi', 'ilish', 'boma', 'cha', 'cha', 'muri', 'jilapi', 'ilish', 'boma'];

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hits = (x, y, hw, hh, s) => x + hw > s.x && x - hw < s.x + s.w && y + hh > s.y && y - hh < s.y + s.h;
export const blocked = (map, x, y, hw = HW, hh = HH) => map.solids.some(s => !s.one && hits(x, y, hw, hh, s));

/** Moves one player for one tick. Must stay free of outside state so host and client agree. */
export function stepBody(p, i, map) {
  const acc = (p.ground ? 2700 : 1650) * DT;
  p.vx += clamp(i.mx * RUN - p.vx, -acc, acc);
  const up = i.my < -.3;
  if (up && p.ground && !p.held) p.vy = -HOP;
  p.held = up;
  p.jet = up && p.fuel > 0 && !p.burnt;
  if (p.jet) {
    p.vy -= JET * clamp(-i.my * 1.25, .6, 1) * DT;
    p.fuel -= DT / FUEL_SEC;
    if (p.fuel <= 0) { p.fuel = 0; p.burnt = true; }
  } else {
    p.fuel = Math.min(1, p.fuel + DT / (p.ground ? 1.3 : 3.2));
    if (p.fuel > .22 || !up) p.burnt = p.burnt && p.fuel < .12;
  }
  p.vy = clamp(p.vy + GRAV * DT, -UP_MAX - Math.max(0, p.boost || 0), FALL_MAX);
  p.boost = Math.max(0, (p.boost || 0) - 900 * DT);
  let kx = 1, ky = 1;
  for (const w of map.water) if (hits(p.x, p.y + 8, HW, HH - 8, w)) { kx = .6; ky = p.vy > 0 ? .4 : .85; }

  let nx = clamp(p.x + p.vx * kx * DT, HW, map.w - HW);
  for (const s of map.solids) {
    if (s.one || !hits(nx, p.y, HW, HH, s)) continue;
    const lift = p.y + HH - s.y;
    if (p.ground && lift > 0 && lift <= STEP_UP && !blocked(map, nx, s.y - HH - .01)) { p.y = s.y - HH - .01; continue; }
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
      else if (p.vy < 0) ny = s.y + s.h + HH + .01;
      else continue;
      p.vy = 0;
    }
  }
  p.y = ny;
}

/** True when nothing solid sits between two points. */
export function sees(map, x1, y1, x2, y2) {
  for (const s of map.solids) {
    if (s.one) continue;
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

export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const idle = () => ({ mx: 0, my: 0, aim: 0, fire: false, bomb: 0, assist: false });
const R = Math.round;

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
      id, name, char, bot, remote, x: 0, y: 0, vx: 0, vy: 0, ground: false, held: false, jet: false, fuel: 1, burnt: false, boost: 0,
      hp: 100, gun: 'gulti', ammo: -1, bombs: 2, cd: 0, score: 0, falls: 0, dead: 0, shield: SHIELD, calm: 0,
      aim: 0, in: idle(), queue: [], ack: 0, starve: 0, bombSeen: 0,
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
    Object.assign(p, { x: at[0], y: at[1], px: at[0], py: at[1], vx: 0, vy: 0, hp: 100, fuel: 1, burnt: false, boost: 0, gun: 'gulti', ammo: -1, bombs: 2, dead: 0, shield: SHIELD, cd: .2, calm: 0 });
    this.events.push(['spawn', p.id, R(p.x), R(p.y)]);
  }

  /** Inputs from another phone: list of [seq, mx, my, aim, fire, bomb, assist], may arrive out of order. */
  pushInputs(id, list) {
    const p = this.players.get(id);
    if (!p || !Array.isArray(list)) return;
    for (const a of list) {
      if (!Array.isArray(a) || a.length < 7 || !a.every(Number.isFinite)) continue;
      if (a[0] <= p.ack || p.queue.some(q => q.seq === a[0])) continue;
      p.queue.push({ seq: a[0], mx: clamp(a[1] / 100, -1, 1), my: clamp(a[2] / 100, -1, 1), aim: a[3] / 1000, fire: !!a[4], bomb: a[5], assist: !!a[6] });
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
      p.bombSeen = p.in.bomb;
      return;
    }
    p.aim = p.in.aim;
    p.shield = Math.max(0, p.shield - DT);
    p.cd = Math.max(0, p.cd - DT);
    p.calm += DT;
    if (p.calm > 5 && p.hp < 100) p.hp = Math.min(100, p.hp + 7 * DT);
    if (p.in.fire && p.cd <= 0) this.shoot(p);
    if (p.in.bomb > p.bombSeen) { p.bombSeen = p.in.bomb; if (p.bombs > 0) this.toss(p); }
  }

  muzzle(p, a) {
    const x = p.x + Math.cos(a) * 30, y = p.y - 4 + Math.sin(a) * 30;
    return sees(this.map, p.x, p.y - 4, x, y) ? [x, y] : [p.x, p.y - 4];
  }

  shoot(p) {
    const w = WEAPONS[p.gun];
    let a = p.aim;
    if (p.in.assist) a = this.assist(p, w, a);
    a += (Math.random() - .5) * 2 * w.spread;
    const [x, y] = this.muzzle(p, a);
    this.projs.push({ id: this.nextId++, k: p.gun, by: p.id, x, y, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, life: w.life, b: w.bounce || 0 });
    this.events.push(['shot', p.id, p.gun, R(x), R(y), R(a * 100)]);
    p.cd = w.rate; p.shield = 0;
    if (p.ammo > 0 && --p.ammo === 0) { p.gun = 'gulti'; p.ammo = -1; p.cd = .35; }
  }

  /** Thumb aiming is rough, so pull the shot most of the way to an enemy that is nearly lined up. */
  assist(p, w, a) {
    let best = .2, to = a;
    for (const o of this.players.values()) {
      if (o === p || o.dead) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d > 760) continue;
      const t = d / w.speed, g = Math.atan2(o.y + o.vy * t * .6 - .5 * w.grav * t * t - p.y + 4, o.x + o.vx * t * .8 - p.x);
      const diff = Math.abs(angDiff(g, a));
      if (diff < best && sees(this.map, p.x, p.y, o.x, o.y)) { best = diff; to = g; }
    }
    return a + angDiff(to, a) * .75;
  }

  toss(p) {
    const a = p.aim, [x, y] = this.muzzle(p, a);
    p.bombs--; p.shield = 0;
    this.projs.push({ id: this.nextId++, k: 'boma', by: p.id, x, y, vx: Math.cos(a) * BOMB.speed + p.vx * .3, vy: Math.sin(a) * BOMB.speed - 120, life: BOMB_FUSE, b: 99 });
    this.events.push(['toss', p.id]);
  }

  stepProjs() {
    const keep = [];
    for (const q of this.projs) if (this.stepProj(q)) keep.push(q);
    this.projs = keep;
  }

  stepProj(q) {
    const w = q.k === 'boma' ? BOMB : WEAPONS[q.k];
    q.life -= DT;
    if (q.life <= 0) { this.pop(q, w); return false; }
    q.vy += w.grav * DT;
    if (w.accel) { const s = Math.hypot(q.vx, q.vy), n = Math.min(980, s + w.accel * DT) / s; q.vx *= n; q.vy *= n; }
    const steps = Math.ceil(Math.max(Math.abs(q.vx), Math.abs(q.vy)) * DT / 8) || 1, h = DT / steps;
    for (let i = 0; i < steps; i++) {
      for (const ax of ['x', 'y']) {
        const v = ax === 'x' ? 'vx' : 'vy';
        q[ax] += q[v] * h;
        const s = this.map.solids.find(s => !s.one && hits(q.x, q.y, w.r * .6, w.r * .6, s));
        if (!s) continue;
        if (q.b <= 0) { this.pop(q, w); return false; }
        q[ax] -= q[v] * h;
        q[v] *= q.k === 'boma' ? -.45 : -1;
        if (q.k === 'boma') { if (ax === 'y') q.vx *= .75; }
        else { q.b--; this.events.push(['tick', R(q.x), R(q.y)]); }
      }
      if (q.x < 0 || q.x > this.map.w || q.y < -500 || q.y > this.map.h) return false;
      for (const o of this.players.values()) {
        if (o.dead || (o.id === q.by && (q.k !== 'jilapi' || q.b === w.bounce))) continue;
        if (!hits(q.x, q.y, w.r, w.r, { x: o.x - HW, y: o.y - HH, w: HW * 2, h: HH * 2 })) continue;
        if (w.dmg) {
          const s = Math.hypot(q.vx, q.vy) || 1;
          this.hurt(o, w.dmg, q.by, q.k, q.vx / s * w.knock, q.vy / s * w.knock * .6);
        }
        this.pop(q, w, o);
        return false;
      }
    }
    return true;
  }

  pop(q, w, direct) {
    if (!w.boom) { this.events.push(['pop', q.k, R(q.x), R(q.y)]); return; }
    this.events.push(['boom', q.k, R(q.x), R(q.y)]);
    for (const o of this.players.values()) {
      if (o.dead) continue;
      const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy);
      if (d > w.boom.r + 14 || (d > 40 && !sees(this.map, q.x, q.y - 6, o.x, o.y))) continue;
      const f = 1 - .65 * clamp(d / w.boom.r, 0, 1), self = o.id === q.by ? .4 : 1;
      const push = 520 * f;
      this.hurt(o, w.boom.dmg * f * self * (o === direct ? .5 : 1), q.by, q.k, dx / (d || 1) * push, dy / (d || 1) * push - 180 * f);
    }
  }

  hurt(o, dmg, by, k, kx, ky) {
    if (o.shield > 0 || o.dead) return;
    o.vx += kx; o.vy += ky; o.boost = Math.max(o.boost, Math.abs(ky));
    o.hp -= dmg; o.calm = 0;
    this.events.push(['hit', o.id, by, R(dmg), R(o.x), R(o.y)]);
    if (o.hp > 0) return;
    o.hp = 0; o.dead = RESPAWN; o.falls++;
    const p = this.players.get(by);
    if (p && p !== o) p.score++;
    this.events.push(['ko', o.id, by, k, R(o.x), R(o.y), R(o.vx), R(o.vy)]);
  }

  stepItems() {
    for (const it of this.items) {
      if (!it.k) { it.wait -= DT; if (it.wait <= 0) it.k = this.roll(); continue; }
      for (const p of this.players.values()) {
        if (p.dead || Math.abs(p.x - it.x) > 34 || Math.abs(p.y - it.y) > 42) continue;
        if (it.k === 'cha') { if (p.hp >= 100) continue; p.hp = Math.min(100, p.hp + 60); }
        else if (it.k === 'boma') { if (p.bombs >= 5) continue; p.bombs = Math.min(5, p.bombs + 2); }
        else if (p.gun === it.k) p.ammo = Math.min(WEAPONS[it.k].ammo * 2, p.ammo + WEAPONS[it.k].ammo);
        else { p.gun = it.k; p.ammo = WEAPONS[it.k].ammo; p.cd = .15; }
        this.events.push(['get', p.id, it.k, it.x, it.y]);
        it.k = null; it.wait = 9 + Math.random() * 6;
        break;
      }
    }
  }

  /** Compact state for the other phones. Field order is mirrored in client.js. */
  snapshot(events) {
    return {
      t: 's', k: this.tick, l: this.left,
      p: [...this.players.values()].map(p => [p.id, R(p.x * 10), R(p.y * 10), R(p.vx), R(p.vy), R(p.aim * 100), R(p.hp), R(p.fuel * 1000), p.gun, p.ammo, p.bombs, p.score, p.falls,
        (p.ground ? 1 : 0) | (p.jet ? 2 : 0) | (p.burnt ? 4 : 0) | (p.held ? 8 : 0) | (p.shield > 0 ? 16 : 0), Math.ceil(p.dead * 10), p.ack, R(p.boost)]),
      q: this.projs.map(q => [q.id, q.k, R(q.x), R(q.y), R(q.vx), R(q.vy)]),
      i: this.items.map(i => i.k || 0),
      e: events,
    };
  }
}
