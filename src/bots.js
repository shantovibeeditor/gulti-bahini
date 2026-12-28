// Computer players: walk a coarse grid path to a goal, then aim and shoot.
import { blocked, sees, angDiff, clamp, WEAPONS, DT, HH, GUN_Y, lifeLeft } from './sim.js';

const C = 40;
const LEVELS = [
  { err: .26, duty: .35, range: 420, turn: 3.5, bomb: .1 },
  { err: .13, duty: .6, range: 560, turn: 6, bomb: .25 },
  { err: .05, duty: .92, range: 720, turn: 11, bomb: .5 },
];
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
function cellNear(g, x, y) {
  const cx = clamp(Math.floor(x / C), 0, g.w - 1), cy = clamp(Math.floor(y / C), 0, g.h - 1);
  for (let r = 0; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const a = cx + dx, b = cy + dy;
    if (a >= 0 && b >= 0 && a < g.w && b < g.h && !g.wall[b * g.w + a]) return b * g.w + a;
  }
  return cy * g.w + cx;
}
const MOVES = [[1, 0, 1], [-1, 0, 1], [0, 1, .8], [0, -1, 1.5], [1, 1, 1.3], [-1, 1, 1.3], [1, -1, 1.8], [-1, -1, 1.8]];

export function findPath(map, x1, y1, x2, y2) {
  const g = gridOf(map), from = cellNear(g, x1, y1), to = cellNear(g, x2, y2);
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

export function think(p, sim) {
  const m = p.mind ||= { t: 0, path: [], aim: 0, fire: false, burst: 0, wob: Math.random() * 9, bombs: 0, stuck: 0, lx: 0, ly: 0, side: 1 };
  const L = LEVELS[sim.level], out = { mx: 0, my: 0, aim: m.aim, fire: false, bomb: m.bombs, assist: false, scope: true, act: 0 };
  if (p.dead) { m.path = []; m.t = 0; return out; }

  let foe = null, fd = Infinity;
  for (const o of sim.players.values()) {
    if (o === p || o.dead) continue;
    const d = Math.hypot(o.x - p.x, o.y - p.y) * (o.id === m.last ? .75 : 1);
    if (d < fd) { fd = d; foe = o; }
  }
  m.last = foe?.id;
  const clear = foe && sees(sim.map, p.x, p.y + GUN_Y, foe.x, foe.y);

  m.t -= DT;
  if (m.t <= 0) {
    m.t = .45 + Math.random() * .35;
    let gx = foe?.x ?? sim.map.w / 2, gy = foe?.y ?? 300;
    const life = lifeLeft(p); let item = null, id = life < 45 ? 1100 : p.gun === 'pistol' ? 620 : 240;
    for (const it of sim.items) {
      if (!it.k || p.gun === it.k || p.alt === it.k || (it.k === 'cha' && life > 70) || (life < 45 && it.k !== 'cha')) continue;
      const d = Math.hypot(it.x - p.x, it.y - p.y);
      if (d < id) { id = d; item = it; }
    }
    if (item) { gx = item.x; gy = item.y; }
    else if (clear && fd < (p.gun === 'sniper' ? 520 : 340)) { // keep some distance and keep moving
      if (Math.random() < .35) m.side = -m.side;
      const gap = p.gun === 'shotgun' ? 130 : p.gun === 'sniper' ? 420 : 260;
      gx = clamp(foe.x + m.side * gap, 40, sim.map.w - 40); gy = clamp(foe.y - 60 - Math.random() * 120, 60, sim.map.h - 90);
    }
    if (Math.hypot(p.x - m.lx, p.y - m.ly) < 14) m.stuck++; else m.stuck = 0;
    m.lx = p.x; m.ly = p.y;
    if (m.stuck > 2) { gx = Math.random() * sim.map.w; gy = Math.random() * sim.map.h * .8; m.t = 1.2; m.stuck = 0; }
    m.path = findPath(sim.map, p.x, p.y, gx, gy).slice(1);
    if (item) m.path.push([item.x, item.y]); // the grid ends up to a cell away from it, too far to pick it up
  }

  while (m.path.length > 1 && Math.hypot(m.path[0][0] - p.x, m.path[0][1] - p.y) < 34) m.path.shift();
  const wp = m.path[0];
  if (wp) {
    const dx = wp[0] - p.x, dy = wp[1] - p.y;
    if (Math.abs(dx) > 7) out.mx = clamp(dx / 26, -1, 1);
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
    if (m.burst <= 0) { m.fire = Math.random() < L.duty; m.burst = .3 + Math.random() * .5; if (clear && m.fire && p.bombs && fd > 170 && fd < 430 && Math.random() < L.bomb * .5) m.bombs++; }
    out.aim = m.aim; out.bomb = m.bombs;
    out.fire = clear && m.fire && fd < Math.min(L.range * (p.gun === 'sniper' ? 1.5 : 1), w.speed * w.life * .95) && Math.abs(angDiff(want, m.aim)) < .3 && !(p.gun === 'rocket' && fd < 150);
  }
  return out;
}
