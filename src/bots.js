// Computer players: walk a coarse grid path to a goal, then aim and shoot.
import { blocked, sees, angDiff, clamp, WEAPONS, DT, HW, HH, GUN_Y, lifeLeft, rangeOf, offerAt, mates, hazy, throwOf, BOMBS, stands, helperOf } from './sim.js';

const C = 40;
/** Every computer player is equally strong, always. err: how far the aim wanders, duty: share of the time the trigger is down, wait: seconds before it notices someone. */
const L = { err: .36, duty: .28, range: 380, turn: 2.8, bomb: .06, wait: .6 };
/** How much a computer player likes a gun. */
const RANK = { pistol: 0, uzi: 2, magnum: 2, smg: 3, shotgun: 3, flame: 3, ak: 4, m4: 4, sniper: 4, laser: 5, mini: 5, rocket: 5 };
const mine = (p, k) => p.gun === k || p.off === k || p.alt === k, wants = (p, k) => !mine(p, k) && (!p.alt || RANK[k] > RANK[p.gun]);
const grids = new Map();
function gridOf(map) {
  let g = grids.get(map.id);
  if (!g) {
    const w = Math.ceil(map.w / C), h = Math.ceil(map.h / C), wall = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) wall[i] = blocked(map, (i % w + .5) * C, (Math.floor(i / w) + .5) * C, 14, HH + 1) ? 1 : 0;
    grids.set(map.id, g = { w, h, wall });
  }
  return g;
}
/** The cell to start or end in: the own one, or beside a wall the closest one the body can really slide to. */
function cellNear(map, g, x, y) {
  const cx = clamp(Math.floor(x / C), 0, g.w - 1), cy = clamp(Math.floor(y / C), 0, g.h - 1); if (!g.wall[cy * g.w + cx]) return cy * g.w + cx;
  const near = []; for (let b = Math.max(0, cy - 3); b <= Math.min(g.h - 1, cy + 3); b++) for (let a = Math.max(0, cx - 3); a <= Math.min(g.w - 1, cx + 3); a++) if (!g.wall[b * g.w + a]) near.push([Math.hypot((a + .5) * C - x, (b + .5) * C - y), b * g.w + a, (a + .5) * C, (b + .5) * C]);
  near.sort((a, b) => a[0] - b[0]); const free = ([d, , a, b]) => { for (let q = 8; q < d; q += 8) if (blocked(map, x + (a - x) * q / d, y + (b - y) * q / d, HW - 3, HH - 3)) return false; return true; }; return (near.find(free) || near[0] || [0, cy * g.w + cx])[1];
}
const MOVES = [[1, 0, 1], [-1, 0, 1], [0, 1, .8], [0, -1, 1.5], [1, 1, 1.3], [-1, 1, 1.3], [1, -1, 1.8], [-1, -1, 1.8]];

export function findPath(map, x1, y1, x2, y2) {
  const g = gridOf(map), from = cellNear(map, g, x1, y1), to = cellNear(map, g, x2, y2);
  const cost = new Float32Array(g.w * g.h).fill(Infinity), prev = new Int32Array(g.w * g.h).fill(-1);
  const tx = to % g.w, ty = Math.floor(to / g.w), buckets = [];
  const push = (c, f) => { const k = Math.floor(f); (buckets[k] ||= []).push(c); };
  cost[from] = 0; push(from, 0);
  for (let k = 0; k < buckets.length; k++) while (buckets[k]?.length) {
    const c = buckets[k].pop();
    if (c === to) { const out = []; for (let n = c; n !== -1; n = prev[n]) out.push([(n % g.w + .5) * C, (Math.floor(n / g.w) + .5) * C]); return out.reverse(); }
    const cx = c % g.w, cy = Math.floor(c / g.w);
    for (const [dx, dy, w] of MOVES) {
      const a = cx + dx, b = cy + dy;
      if (a < 0 || b < 0 || a >= g.w || b >= g.h) continue;
      const n = b * g.w + a;
      if (g.wall[n] || (dx && dy && (g.wall[cy * g.w + a] || g.wall[b * g.w + cx]))) continue;
      const v = cost[c] + w;
      if (v < cost[n] - .001) { cost[n] = v; prev[n] = c; push(n, Math.max(k, v + Math.max(Math.abs(a - tx), Math.abs(b - ty)) * .8)); }
    }
  }
  return [];
}

/** Is this player's call for company still open? */
const called = (sim, o) => sim.calls.get(o.id) > sim.tick;
/** The mate who called last and is still in the match: computer players of the same side go there. */
function caller(p, sim) { let best = null, t = 0; for (const [id, until] of sim.calls) { const o = sim.players.get(id); if (o && o !== p && !o.dead && until > t && called(sim, o) && mates(o, p)) { t = until; best = o; } } return best; }

/** The mate on the ground this computer player should help: near enough to get there in time, and nobody else of the side is closer. */
function patient(p, sim) {
  let best = null, bd = Infinity; const all = [...sim.players.values()], far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const o of all) { if (!o.down || !mates(o, p)) continue; const d = far(o, p); if (d < Math.min(bd, called(sim, o) ? 1500 : 700) && !all.some(q => q !== p && q.bot && mates(q, p) && stands(q) && far(q, o) < d)) { const h = helperOf(sim.map, all, o); if (h && h !== p) continue; bd = d; best = o; } }
  return best;
}

export function think(p, sim) {
  const m = p.mind ||= { t: 0, path: [], aim: 0, fire: false, burst: 0, wob: Math.random() * 9, bombs: 0, kind: 'grenade', act: 0, take: 0, both: 0, stuck: 0, lx: 0, ly: 0, side: 1 };
  const out = { mx: 0, my: 0, aim: m.aim, fire: false, bomb: throwOf(m.bombs, m.kind), assist: false, scope: true, act: m.act, take: m.take, both: m.both };
  if (!stands(p)) { m.path = []; m.t = 0; return out; }

  let foe = null, fd = Infinity;
  for (const o of sim.players.values()) {
    if (o === p || !stands(o) || mates(o, p)) continue; // nobody shoots at people who lie on the ground
    const d = Math.hypot(o.x - p.x, o.y - p.y) * (o.id === m.last ? .75 : 1);
    if (d < fd) { fd = d; foe = o; }
  }
  m.last = foe?.id;
  const clear = foe && sees(sim.map, p.x, p.y + GUN_Y, foe.x, foe.y) && !hazy(sim.clouds, p.x, p.y + GUN_Y, foe.x, foe.y);
  const gas = sim.clouds.find(c => c.k === 'gas' && sim.gassed(p, c)); if (gas && !m.cough) m.t = 0; m.cough = !!gas; // out of there at once

  const pal = patient(p, sim), there = pal && helperOf(sim.map, [p], pal); if (!pal !== !m.pal) m.t = 0; m.pal = pal?.id;
  const boss = caller(p, sim); if (boss && boss.id !== m.boss) m.t = 0; m.boss = boss?.id;
  m.seen = clear ? Math.min(9, (m.seen || 0) + DT) : 0;

  m.t -= DT;
  if (m.t <= 0) {
    m.t = .45 + Math.random() * .35;
    let gx = foe?.x ?? sim.map.w / 2, gy = foe?.y ?? 300;
    const spot = offerAt(sim.items, p), reach = rangeOf(p.gun);
    if (spot?.take && wants(p, spot.k)) m.take = m.take + 1 & 15; 
    else if (p.alt && clear && (fd > reach && rangeOf(p.alt) > reach || fd < 150 && ['sniper', 'rocket'].includes(p.gun) && !['sniper', 'rocket'].includes(p.alt))) m.act = m.act + 1 & 255;
    const life = lifeLeft(p); let item = null, id = life < 45 ? 1100 : p.gun === 'pistol' ? 620 : 240;
    for (const it of sim.items) {
      if (!it.k || (WEAPONS[it.k] && !wants(p, it.k)) || (it.k === 'cha' && life > 70) || p[BOMBS[it.k]?.key] >= BOMBS[it.k]?.max || (life < 45 && it.k !== 'cha')) continue;
      const d = Math.hypot(it.x - p.x, it.y - p.y);
      if (d < id) { id = d; item = it; }
    }
    if (gas) { item = null; const s = p.x < gas.x ? -1 : 1, to = p.x + s * 260 > 40 && p.x + s * 260 < sim.map.w - 40 ? s : -s; gx = gas.x + to * 280; gy = p.y - 40; }
    else if (pal) { item = null; gx = pal.x; gy = pal.y; }
    else if (boss && Math.hypot(boss.x - p.x, boss.y - p.y) > 110) { item = null; gx = boss.x; gy = boss.y; }
    else if (item) { gx = item.x; gy = item.y; }
    else if (clear && fd < reach * .75) { // keep some distance and keep moving
      if (Math.random() < .35) m.side = -m.side;
      const gap = clamp(reach * .55, 90, 420);
      gx = clamp(foe.x + m.side * gap, 40, sim.map.w - 40); gy = clamp(foe.y - 60 - Math.random() * 120, 60, sim.map.h - 90);
    }
    if (!there && Math.hypot(p.x - m.lx, p.y - m.ly) < 14) m.stuck++; else m.stuck = 0;
    m.lx = p.x; m.ly = p.y;
    if (m.stuck > 2) { gx = Math.random() * sim.map.w; gy = Math.random() * sim.map.h * .8; m.t = 1.2; m.stuck = 0; }
    m.path = findPath(sim.map, p.x, p.y, gx, gy).slice(1);
    if (pal && !gas && m.t < 1) m.path.push([pal.x, pal.y]); // m.t: not while getting unstuck
    if (item) m.path.push([item.x, item.y]); // the grid ends up to a cell away from it, too far to pick it up
  }

  if (there && !gas && Math.abs(p.x - pal.x) < 40) m.path = []; // close enough: stay
  while (m.path.length > 1 && Math.hypot(m.path[0][0] - p.x, m.path[0][1] - p.y) < 34) m.path.shift();
  const wp = m.path[0];
  if (wp) {
    const dx = wp[0] - p.x, dy = wp[1] - p.y;
    if (Math.abs(dx) > (Math.abs(dy) > 14 ? 1.5 : 7)) out.mx = clamp(dx / 26, -1, 1); // straight under or over a hole before going through it, or a shoulder catches the edge
    const rise = dy < -14 || (dy < 12 && p.vy > 60 && !p.ground);
    if (rise) out.my = -1;
    else if (dy > 30 && Math.abs(dx) < 30) out.my = 1;
    else if (!p.ground) out.my = dy > 26 ? .55 : clamp(dy / 50 - .1, -1, 0); // let go to fall, otherwise glide along
  }

  if (foe) {
    const w = WEAPONS[p.gun], t = Math.min(1, fd / w.speed);
    m.wob += DT;
    const want = clear
      ? Math.atan2(foe.y + foe.vy * t * .4 - p.y - GUN_Y - 4, foe.x + foe.vx * t * .7 - p.x) + Math.sin(m.wob * 2.3) * L.err + Math.sin(m.wob * 5.1) * L.err * .5
      : (out.mx < 0 ? Math.PI : 0);
    m.aim += clamp(angDiff(want, m.aim), -L.turn * DT, L.turn * DT);
    m.burst -= DT;
    if (m.burst <= 0) { m.fire = Math.random() < L.duty; m.burst = .3 + Math.random() * .5; if (clear && m.fire && fd > 170 && fd < 430 && Math.random() < L.bomb * .5) { const k = lifeLeft(p) < 40 && p.smokes ? 'smoke' : p.gases && Math.random() < .4 ? 'gas' : 'grenade'; if (p[BOMBS[k].key]) { m.kind = k; m.bombs = m.bombs + 1 & 63; } } }
    out.aim = m.aim; out.bomb = throwOf(m.bombs, m.kind);
    out.fire = clear && m.seen > L.wait && m.fire && fd < Math.min(L.range * (p.gun === 'sniper' ? 1.5 : 1), rangeOf(p.gun, want) * .97) && Math.abs(angDiff(want, m.aim)) < .3 && !(p.gun === 'rocket' && fd < 150);
  }
  return out;
}
