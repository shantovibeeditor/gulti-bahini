// Headless rule checks: plays full bot matches on both maps and looks for broken states.
import { Sim, blocked, stepBody, idle, HH, HW } from '../src/sim.js';
import { MAPS } from '../src/maps.js';
import { findPath } from '../src/bots.js';
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('  FAIL', m); } };

const only = process.argv[2]; // one map, so the maps can run side by side
for (const [id, map] of Object.entries(MAPS)) {
  for (const [x, y] of map.spawns) ok(!blocked(map, x, y), `${id} spawn ${x},${y} is inside a wall`);
  for (const [x, y] of map.items) ok(!blocked(map, x, y, 12, 12), `${id} item ${x},${y} is inside a wall`);
  const [sx, sy] = map.spawns[0];
  for (const [x, y] of [...map.spawns, ...map.items]) ok(findPath(map, sx, sy, x, y).length || (x === sx && y === sy), `${id} no path to ${x},${y}`);
  // An item must be close enough to a floor to be grabbed while standing.
  for (const [x, y] of map.items) {
    const p = { x, y: y - 10, vx: 0, vy: 0, fuel: 1 };
    for (let i = 0; i < 90; i++) stepBody(p, idle(), map);
    ok(Math.abs(p.y - y) <= 42, `${id} item ${x},${y} floats ${Math.round(p.y - y)}px off the floor`);
  }
}
for (const map of Object.keys(MAPS).filter(m => !only || m === only)) for (const level of [0, 1, 2]) {
  const s = new Sim({ map, seconds: 120, level });
  for (let i = 0; i < 6; i++) s.addPlayer({ id: 'b' + i, name: 'b' + i, char: i, bot: true });
  let stuck = 0, inWall = 0, nan = 0, worst = 0; const t0 = performance.now(), hist = {}, use = {};
  while (!s.over) {
    s.step();
    for (const e of s.events) if (e[0] === 'ko') use[e[3]] = (use[e[3]] || 0) + 1;
    s.events.length = 0;
    for (const p of s.players.values()) {
      if (![p.x, p.y, p.vx, p.vy, p.hp, p.fuel].every(Number.isFinite)) nan++;
      if (blocked(s.map, p.x, p.y, HW - 1, HH - 1)) inWall++;
      if (s.tick % 300 === 0) { const h = hist[p.id]; if (h && Math.hypot(h[0] - p.x, h[1] - p.y) < 10 && !p.dead) stuck++; hist[p.id] = [p.x, p.y]; }
    }
    worst = Math.max(worst, JSON.stringify(s.snapshot([])).length);
  }
  const ko = [...s.players.values()].reduce((a, p) => a + p.score, 0);
  console.log(`${map} level ${level}: ${ko} KOs in 2 min, stuck ${stuck}/144, wall ${inWall}, snapshot max ${worst}B, ${((performance.now() - t0) / 7200).toFixed(3)}ms/tick`, use);
  ok(!nan, 'NaN state'); ok(!inWall, 'player inside wall'); ok(ko > 4, 'bots barely fight'); ok(stuck < 15, 'bots get stuck');
}
// Host and client must land on the same spot when given the same inputs.
{
  const s = new Sim({ map: 'chhad' }), p = s.addPlayer({ id: 'r', name: 'r', char: 0, remote: true });
  const c = { ...p }; let seq = 0;
  for (let i = 0; i < 900; i++) {
    const a = [++seq, Math.round(Math.sin(i / 40) * 100), i % 90 < 40 ? -100 : 0, 0, 0, 0, 0];
    stepBody(c, { mx: a[1] / 100, my: a[2] / 100 }, s.map);
    s.pushInputs('r', [a]); s.step();
  }
  ok(Math.hypot(c.x - p.x, c.y - p.y) < .001 && p.ack === seq, 'prediction drifts from host');
}
// Guns: magazine, reload, running dry, swapping, headshots.
{
  const s = new Sim({ map: 'nodi' }), p = s.addPlayer({ id: 'a', name: 'a', char: 0 }), o = s.addPlayer({ id: 'b', name: 'b', char: 1 });
  s.items.length = 0; Object.assign(p, { x: 500, y: 1174, shield: 0, cd: 0 }); Object.assign(o, { x: 620, y: 1174, shield: 0 });
  const run = (sec, i) => { p.in = { ...idle(), ...i }; for (let k = 0; k < sec * 60; k++) { s.step(); Object.assign(o, { x: 620, y: 1174, vx: 0, vy: 0, hp: 100, dead: 0 }); } return s.events.splice(0); };
  let e = run(4, { fire: true }); const shots = e.filter(x => x[0] === 'shot').length; ok(e.some(x => x[0] === 'load') && shots >= 13 && shots <= 18, `pistol fires in magazines (${shots} shots)`); ok(p.gun === 'pistol' && p.ammo === -1, 'pistol never runs dry');
  s.items.push({ n: 0, x: p.x, y: p.y, k: 'smg', wait: 0 }); run(.1, {}); ok(p.gun === 'smg' && p.mag === 32 && p.alt?.gun === 'pistol', 'picking up a gun keeps the pistol'); s.items.length = 0;
  run(.1, { act: 1 }); ok(p.gun === 'pistol' && p.alt.gun === 'smg', 'swap to pistol'); run(.1, { act: 2 }); ok(p.gun === 'smg', 'swap back');
  run(1, { fire: true, act: 2 }); const m = p.mag; run(1.8, { act: 2 | 1 << 4 }); ok(m < 32 && p.mag === 32 && p.ammo === 64 - (32 - m), `reload fills the magazine from the spare rounds (${m} -> ${p.mag}, ${p.ammo} spare)`);
  run(16, { fire: true, act: 2 | 1 << 4 }); ok(p.gun === 'pistol' && !p.alt, 'an empty gun is dropped for the pistol');
  Object.assign(p, { cd: 0, mag: 12, rl: 0 }); e = run(.2, { fire: true, act: 2 | 1 << 4 }); ok(e.some(x => x[0] === 'hit' && !x[6]), 'level shot hits the body'); Object.assign(p, { cd: 0, mag: 12, rl: 0, y: 1174 }); s.projs.length = 0; e = run(.2, { fire: true, act: 18, aim: Math.atan2(-24, 120) }); ok(e.some(x => x[0] === 'hit' && x[6]), 'a high shot is a headshot');
}
console.log(bad ? `${bad} problem(s)` : 'all rules ok'); process.exit(bad ? 1 : 0);
