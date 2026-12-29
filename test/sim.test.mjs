// Headless rule checks: plays full bot matches on every map and looks for broken states.
import { Sim, blocked, stepBody, idle, HH, HW, RUN, FLY, HEALTH, BOMB, WEAPONS, bulletsOf, reach, rangeOf, offerAt, canPair } from '../src/sim.js';
import { MAPS } from '../src/maps.js';
import { findPath } from '../src/bots.js';
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('  FAIL', m); } };

/** An open flat field for the rules that need a fixed place; standing height is 1174. */
const FIELD = { ...MAPS.nodi, solids: [{ k: 'mati', x: 0, y: 1200, w: 3200, h: 400, one: false }], water: [] };
const only = process.argv[2]; // one map, so the maps can run side by side
for (const [id, map] of Object.entries(MAPS)) {
  for (const [x, y] of map.spawns) ok(!blocked(map, x, y), `${id} spawn ${x},${y} is inside a wall`);
  for (const [x, y] of map.items) ok(!blocked(map, x, y, 12, 12), `${id} item ${x},${y} is inside a wall`);
  const [sx, sy] = map.spawns[0];
  for (const [x, y] of [...map.spawns, ...map.items]) ok(findPath(map, sx, sy, x, y).length || (x === sx && y === sy), `${id} no path to ${x},${y}`);
  // An item must be close enough to a floor to be grabbed while standing.
  for (const [x, y] of map.items) {
    const p = { x, y: y - 10, vx: 0, vy: 0 };
    for (let i = 0; i < 90; i++) stepBody(p, idle(), map);
    ok(Math.abs(p.y - y) <= 42, `${id} item ${x},${y} floats ${Math.round(p.y - y)}px off the floor`);
  }
}
const kos = {}; // three matches together: a single one can be quiet by chance
for (const map of Object.keys(MAPS).filter(m => !only || m === only)) for (const round of [1, 2, 3]) {
  const s = new Sim({ map, seconds: 120 });
  for (let i = 0; i < 6; i++) s.addPlayer({ id: 'b' + i, name: 'b' + i, char: i, bot: true });
  let stuck = 0, inWall = 0, nan = 0, worst = 0; const t0 = performance.now(), hist = {}, use = {};
  while (!s.over) {
    s.step();
    for (const e of s.events) if (e[0] === 'ko') use[e[3]] = (use[e[3]] || 0) + 1;
    s.events.length = 0;
    for (const p of s.players.values()) {
      if (![p.x, p.y, p.vx, p.vy, p.hp].every(Number.isFinite)) nan++;
      if (blocked(s.map, p.x, p.y, HW - 1, HH - 1)) inWall++;
      if (s.tick % 300 === 0) { const h = hist[p.id]; if (h && Math.hypot(h[0] - p.x, h[1] - p.y) < 10 && !p.dead) stuck++; hist[p.id] = [p.x, p.y]; }
    }
    worst = Math.max(worst, JSON.stringify(s.snapshot([])).length);
  }
  const ko = [...s.players.values()].reduce((a, p) => a + p.score, 0);
  console.log(`${map} match ${round}: ${ko} KOs in 2 min, stuck ${stuck}/144, wall ${inWall}, snapshot max ${worst}B, ${((performance.now() - t0) / 7200).toFixed(3)}ms/tick`, use);
  ok(!nan, 'NaN state'); ok(!inWall, 'player inside wall'); kos[map] = (kos[map] || 0) + ko; if (round === 3) ok(kos[map] > 14, `bots barely fight: ${kos[map]} in three matches`); ok(stuck < 15, 'bots get stuck');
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
// Flying never ends and stays slow. Guns: never run dry, picking up, swapping, headshots.
{
  const s = new Sim({ map: 'nodi', seconds: 900 }), p = s.addPlayer({ id: 'a', name: 'a', char: 0 }), o = s.addPlayer({ id: 'b', name: 'b', char: 1 }); s.map = FIELD;
  s.items.length = 0; Object.assign(p, { x: 500, y: 1174, shield: 0, cd: 0 }); Object.assign(o, { x: 620, y: 1174, shield: 0 });
  const run = (sec, i) => { p.in = { ...idle(), ...i }; for (let k = 0; k < sec * 60; k++) { s.step(); Object.assign(o, { x: 620, y: 1174, vx: 0, vy: 0, hp: 100, dead: 0 }); } return s.events.splice(0); };
  p.y = 1174; run(30, { my: -1 }); ok(p.jet && p.y < 200, `thirty seconds of flying without a pause (height ${Math.round(1174 - p.y)})`); Object.assign(p, { x: 500, y: 700, vy: 0 }); let top = 0, fall = 0; p.in = { ...idle(), mx: 1 }; for (let k = 0; k < 150; k++) { s.step(); top = Math.max(top, Math.abs(p.vx)); fall = Math.max(fall, p.vy); } ok(top <= FLY && fall <= 320, `slow: ${Math.round(top)} sideways, ${Math.round(fall)} down`);
  Object.assign(p, { x: 500, y: 1174, vx: 0, vy: 0, hp: 100, dead: 0, cd: 0 }); s.events.length = 0; let e; for (const [g, w] of Object.entries(WEAPONS)) { p.gun = g; p.cd = 0; Object.assign(p, { x: 500, y: 1174, vx: 0, vy: 0 }); s.projs.length = 0; e = run(20, { fire: true, aim: Math.PI }); const n = e.filter(x => x[0] === 'shot' && x[1] === 'a').length; ok(Math.abs(n - 20 / w.rate) < 20 / w.rate * .3 && !e.some(x => x[0] === 'load'), `${g} fires for 20 s without a pause (${n} shots)`); Object.assign(p, { hp: 100, dead: 0 }); }
  Object.assign(p, { gun: 'pistol', alt: null, x: 500, y: 1174, vx: 0, vy: 0, cd: 0 }); s.items.length = 0; s.items.push({ n: 0, x: p.x, y: p.y, k: 'smg', wait: 0 }); run(.1, {}); ok(p.gun === 'smg' && p.alt === 'pistol', 'picking up a gun keeps the one in your hands'); s.items[0].k = 'pistol'; run(.1, {}); ok(s.items[0].k === 'pistol', 'a gun you already have stays on the ground'); s.items.length = 0; s.events.length = 0;
  run(.1, { act: 1 }); ok(p.gun === 'pistol' && p.alt === 'smg', 'swap to pistol'); run(.1, { act: 2 }); ok(p.gun === 'smg', 'swap back'); run(.1, { act: 3 });
  Object.assign(p, { cd: 0, x: 500, y: 1174 }); e = run(.2, { fire: true, act: 3 }); ok(e.some(x => x[0] === 'hit' && !x[6]), 'level shot hits the body'); Object.assign(p, { cd: 0, y: 1174 }); s.projs.length = 0; e = run(.2, { fire: true, act: 3, aim: Math.atan2(-24, 120) }); ok(e.some(x => x[0] === 'hit' && x[6]), 'a high shot is a headshot');
}
// Flying with a trembling thumb: from low right over the top to low left the engine never stops, and lets go at once.
{
  const quiet = { addEventListener() {} }; globalThis.window = quiet; globalThis.matchMedia = () => ({ matches: true }); const { Input } = await import('../src/input.js'), inp = new Input(quiet, (x, y) => [x, y, 844, 390]); inp.on = inp.touch = true; let seed = 7, shake = 0, off = 0, jolt = 0, pv = 0, pa = 0; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const map = { ...MAPS.nodi, solids: [], water: [], h: 1e6 }, p = { x: 1600, y: 5e5, vx: 0, vy: 0, ground: false, jet: false, boost: 0 };
  for (let t = 0; t < 3600; t++) { shake = shake * .8 + (rnd() - .5) * 6; const a = (90 + 82 * Math.sin(t / 60 * 1.6) + shake) * Math.PI / 180; inp.left = { id: 1, ox: 100, oy: 250, x: 100 + Math.cos(a) * 74, y: 250 - Math.sin(a) * 74 }; stepBody(p, inp.read(null), map); p.x = 1600; const acc = (p.vy - pv) * 60; if (t > 60) { if (!p.jet) off++; jolt = Math.max(jolt, Math.abs(acc - pa)); } pa = acc; pv = p.vy; }
  ok(!off, `the engine stopped for ${off} ticks under a trembling thumb`); ok(jolt < 400, `flying is uneven: ${Math.round(jolt)}`); inp.left = null; stepBody(p, inp.read(null), map); ok(!p.jet, 'letting go ends the flight');
  // the fly button: a tap takes off, then it hovers; the stick climbs, sinks and drops; landing switches it off
  const set = await import('../src/settings.js'); { // every direction: the character goes where the thumb points, from the ground, in the air and after a fall
    const wide = { ...map, w: 1e6, solids: [{ x: -1e6, y: 6e5, w: 3e6, h: 100 }] }; for (const start of ['ground', 'air', 'fall']) for (let deg = -180; deg < 180; deg += 15) { const rad = deg * Math.PI / 180, side = Math.cos(rad), up = Math.sin(rad); if (start === 'ground' ? up < .3 : up < -.4) continue; const q = { x: 5e5, y: start === 'ground' ? 6e5 - 26.01 : 5e5, vx: 0, vy: start === 'fall' ? 250 : 0, ground: start === 'ground', jet: start === 'air', boost: 0 }; inp.fresh(); inp.left = { id: 1, ox: 0, oy: 0, x: side * 58, y: -up * 58, r: 58 }; for (let t = 0; t < 60; t++) stepBody(q, inp.read({ p: q }), wide); const x0 = q.x, y0 = q.y; for (let t = 0; t < 60; t++) stepBody(q, inp.read({ p: q }), wide); const dx = q.x - x0, dy = y0 - q.y, off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - rad), Math.cos(Math.atan2(dy, dx) - rad))) * 180 / Math.PI; ok(q.jet && off < 16 && Math.hypot(dx, dy) > 120, `thumb at ${deg} from ${start}: flew ${Math.round(dx)},${Math.round(dy)}`); } inp.left = null; }
  set.change('fly', { off: false }); set.S.stickfly = false; inp.fresh(); const f = { x: 1600, y: 5e5, vx: 0, vy: 0, ground: true, jet: false, boost: 0 }, me = { p: f }, run = (n, y) => { inp.left = y === null ? null : { id: 1, ox: 100, oy: 250, x: 100, y: 250 + y * 80 }; const from = f.y; for (let t = 0; t < n; t++) stepBody(f, inp.read(me), map); return from - f.y; }, tap = () => { inp.buttons = [{ x: 9, y: 9, r: 20, key: 'fly' }]; const e = { pointerId: 7, clientX: 9, clientY: 9, preventDefault() {} }; inp.down(e); inp.up(e); };
  f.jet = false; ok(!inp.read(me).my || inp.read(me).my > 0, 'no take-off before the button'); tap(); ok(run(60, null) > 30 && f.jet, 'a tap takes off'); ok(Math.abs(run(120, null)) < 45, 'then it hovers'); ok(run(60, -1) > 100, 'the stick climbs'); run(20, null); ok(run(60, .4) < 0 && f.jet, 'and sinks'); ok(run(40, 1) < -60, 'all the way down drops'); run(30, null); ok(f.jet, 'letting go catches the fall'); Object.assign(f, { ground: true, jet: false }); for (let t = 0; t < 8; t++) inp.read(me); ok(!inp.engine, 'landing switches it off'); f.ground = false; set.S.tapfly = false; const e = { pointerId: 8, clientX: 9, clientY: 9, preventDefault() {} }; inp.down(e); run(30, null); ok(f.jet, 'held it flies'); inp.up(e); run(3, null); ok(!f.jet, 'and lets go'); set.change('fly', { off: true }); set.S.tapfly = true; inp.fresh();
  const w = { x: 500, y: 1173.9, vx: 0, vy: 0, ground: true, jet: false, boost: 0 }; for (let t = 0; t < 120; t++) stepBody(w, { mx: 1, my: -.24 }, FIELD); ok(w.ground && !w.jet, 'a sideways thumb walks and does not take off');
}
// Nobody is hit through a floor, thick or thin, by bullets, rockets or grenades; climbing through a thin floor still works.
{
  for (const [id, m] of Object.entries(MAPS)) for (const f of m.solids) for (const k of f.h > 60 ? [] : ['ak', 'rocket', 'grenade']) {
    const s = new Sim({ map: id }), up = s.addPlayer({ id: 'u', name: 'u', char: 0 }), dn = s.addPlayer({ id: 'd', name: 'd', char: 1 }), x = f.x + f.w / 2, y0 = f.y - HH - .01, y1 = f.y + f.h + 75; s.items.length = 0; if (blocked(m, x, y0) || blocked(m, x, y1)) continue; let hit = 0;
    for (let t = 0; t < 100; t++) { Object.assign(up, { x, y: y0, vx: 0, vy: 0, shield: 0, dead: 0, hp: 100 }); Object.assign(dn, { x, y: y1, vx: 0, vy: 0, dead: 0, hp: 100, shield: 9, gun: k === 'grenade' ? 'pistol' : k, cd: t ? 1 : 0, in: { ...idle(), aim: -Math.PI / 2, fire: k !== 'grenade' && !t, bomb: k === 'grenade' ? 1 : 0 } }); s.step(); hit += s.events.splice(0).filter(e => e[0] === 'hit' && e[1] === 'u').length; }
    ok(!hit, `${id}: ${k} goes through the floor at ${f.x},${f.y}`);
  }
  const f = MAPS.nodi.solids.find(q => q.one), p = { x: f.x + f.w / 2, y: f.y + 90, vx: 0, vy: 0, ground: false, jet: false, boost: 0 }; for (let t = 0; t < 90; t++) stepBody(p, { mx: 0, my: -1 }, MAPS.nodi); ok(p.y < f.y - 60, 'flying up through a thin floor');
}
// A life lasts: no single hit ends it, steady fire takes about two seconds, and phones are told the share that is left.
{
  const s = new Sim({ map: 'nodi' }), o = s.addPlayer({ id: 'o', name: 'o', char: 0 }), share = () => s.snapshot([]).p[0][6]; s.addPlayer({ id: 'b', name: 'b', char: 1 }); const full = () => Object.assign(o, { hp: HEALTH, dead: 0, shield: 0 }); full(); ok(share() === 100, 'a full life is 100 percent');
  for (const [k, w] of Object.entries(WEAPONS)) { full(); let n = 0; while (!o.dead && n < 99) { s.hurt(o, w.dmg * (w.pellets || 1) + (w.boom ? w.boom.dmg * .5 : 0), 'b', k, 0, 0); n++; } ok(n > 2 && (n - 1) * w.rate > 1.8 && (n - 1) * w.rate < 4, `${k}: ${n} hits, ${((n - 1) * w.rate).toFixed(1)} s`); full(); s.hurt(o, w.dmg * (w.pellets || 1) * 1.5, 'b', k, 0, 0, true); ok(!o.dead, `${k}: one headshot is not the end`); }
  full(); s.hurt(o, BOMB.boom.dmg, 'b', 'grenade', 0, 0); ok(!o.dead && share() === Math.round((1 - BOMB.boom.dmg / HEALTH) * 100), 'the share after a grenade'); o.hp = .2; ok(share() === 1, 'a last bit of life never shows as none'); s.hurt(o, 1, 'b', 'ak', 0, 0); ok(share() === 0 && o.dead, 'and none is none');
}
// The ring of a stick stays where it is, only the knob goes with the thumb.
{
  const quiet = { addEventListener() {} }, { Input } = await import('../src/input.js'), { S } = await import('../src/settings.js'), i = new Input(quiet, (x, y) => [x, y, 844, 390]), e = (id, x, y) => ({ pointerId: id, clientX: x, clientY: y, preventDefault() {} }); i.on = true; i.homes = { left: { x: 80, y: 300, r: 58 }, right: { x: 760, y: 300, r: 58 } };
  for (const [side, id] of [['left', 1], ['right', 2]]) { const h = i.homes[side]; i.down(e(id, h.x + 20, h.y - 10)); for (const [x, y] of [[90, 0], [200, -150], [-60, 40]]) { i.move(e(id, h.x + x, h.y + y)); ok(i[side].ox === h.x && i[side].oy === h.y && i[side].x === h.x + x, `${side} ring stays, knob follows`); } i.up(e(id, h.x, h.y)); ok(!i[side], `${side} stick lets go`); }
  i.down(e(3, 400, 100)); ok(!i.left && !i.right, 'a touch far from both sticks moves neither'); i.up(e(3, 400, 100)); S.float = true; i.down(e(4, 150, 200)); i.move(e(4, 320, 200)); ok(i.left.ox === 150 && i.left.x === 320, 'a floating ring stays where the thumb landed'); i.up(e(4, 320, 200)); S.float = false;
}
// Range: a phone shows about 510 to each side and 235 up and down. Nobody without a scope or a rocket is hit from far outside that, and shots lose strength on the way.
{
  const open = { ...MAPS.nodi, solids: [], water: [], w: 9000, h: 9000 }, hitAt = (k, d, a) => { const s = new Sim({ map: 'nodi' }); s.map = open; s.items.length = 0; const p = s.addPlayer({ id: 'a', name: 'a', char: 0 }), o = s.addPlayer({ id: 'b', name: 'b', char: 1 }); Object.assign(p, { x: 4000, y: 4000, gun: k, cd: 0, hot: 9, in: { ...idle(), fire: true, aim: a } }); s.act(p); let sum = 0; for (let t = 0; t < 120; t++) { Object.assign(o, { x: 4000 + Math.cos(a) * d, y: 4000 + Math.sin(a) * d, vx: 0, vy: 0, dead: 0, hp: 1e4, shield: 0 }); s.stepProjs(); sum += s.events.splice(0).filter(e => e[0] === 'hit' && e[1] === 'b').reduce((n, e) => n + e[3], 0); } return sum; };
  const far = { sniper: 990, laser: 640, rocket: 790 }, list = []; for (const k of Object.keys(WEAPONS)) { let side = 0, up = 0; for (let d = 40; d < 1500; d += 10) { if (hitAt(k, d, 0)) side = d; if (hitAt(k, d, -Math.PI / 2)) up = d; } list.push(`${k} ${side}/${up}`); ok(side <= (far[k] || 550) && side > rangeOf(k) - 10 && up < side, `${k} reaches ${side} sideways and ${up} up`); } console.log('range sideways/up:', list.join(', '));
  ok(hitAt('ak', 60, 0) === 13 && hitAt('ak', 440, 0) < 10 && hitAt('ak', 440, 0) > 6, `a rifle hits less hard from afar (${hitAt('ak', 60, 0)} -> ${hitAt('ak', 440, 0)})`); ok(hitAt('sniper', 800, 0) >= 84, 'a sniper does not');
}
// Two guns: nothing changes by itself, the button takes the gun from the ground and leaves the old one there. Small guns fit one in each hand.
{
  const s = new Sim({ map: 'nodi' }), p = s.addPlayer({ id: 'a', name: 'a', char: 0 }), o = s.addPlayer({ id: 'b', name: 'b', char: 1 }); let press = { take: 0, both: 0, act: 0 }; s.map = FIELD; s.items.length = 1; const it = s.items[0], put = k => { Object.assign(it, { x: p.x, y: p.y, k, wait: 99, left: 0 }); }, have = (...g) => ['gun', 'off', 'alt', 'altoff'].every((n, i) => (p[n] || 0) === (g[i] || 0));
  const run = (sec, i = {}) => { p.in = { ...idle(), ...press, ...i }; for (let k = 0; k < sec * 60; k++) { Object.assign(p, { x: 500, y: 1174, vx: 0, vy: 0 }); Object.assign(o, { x: 640, y: 1174, vx: 0, vy: 0, hp: 9e3, dead: 0, shield: 0, bot: false }); s.step(); } return s.events.splice(0); }, tap = n => { press[n]++; run(.1); }; run(.1); const give = (...g) => { [p.gun, p.off, p.alt, p.altoff] = [g[0], g[1] || null, g[2] || null, g[3] || null]; };
  give('ak', 0, 'pistol'); put('sniper'); run(5); ok(have('ak', 0, 'pistol') && it.k === 'sniper', 'standing on a gun for five seconds changes nothing'); ok(offerAt(s.items, p)?.take && !offerAt(s.items, p).both, 'it is offered'); tap('take'); ok(have('sniper', 0, 'pistol') && it.k === 'ak', 'the button takes it and leaves the old one'); tap('take'); ok(have('ak', 0, 'pistol') && it.k === 'sniper', 'and back'); tap('take'); run(11); ok(it.k !== 'ak', 'a gun left behind is gone after a while');
  put(null); run(.2); tap('take'); ok(have('sniper', 0, 'pistol'), 'nothing on the ground, nothing happens'); it.x = p.x + 300; it.k = 'ak'; press.take++; run(.1); ok(have('sniper', 0, 'pistol'), 'too far away'); tap('act'); ok(have('pistol', 0, 'sniper'), 'swap');
  put('uzi'); ok(offerAt(s.items, p).both, 'a small gun fits the left hand'); tap('both'); ok(have('pistol', 'uzi', 'sniper') && !it.k, 'one in each hand and one on the back'); tap('act'); ok(have('sniper', 0, 'pistol', 'uzi'), 'both go on the back together'); tap('act'); put('ak'); run(1); ok(have('pistol', 'uzi', 'sniper'), 'still nothing by itself'); ok(offerAt(s.items, p).take && !offerAt(s.items, p).both, 'a big gun only instead of them'); put('magnum'); tap('both'); ok(have('pistol', 'magnum', 'sniper') && it.k === 'uzi', 'another one for the left hand');
  give('uzi', 0, 'pistol'); put(null); ok(canPair(p) === 1, 'the gun on the back can come to the left hand'); tap('both'); ok(have('uzi', 'pistol') && canPair(p) === -1, 'and does'); put('ak'); run(.2); ok(have('uzi', 'pistol', 'ak'), 'both hands full: a new gun goes on the back'); give('uzi', 'pistol'); put(null); tap('both'); ok(have('uzi', 0, 'pistol'), 'and one hand again'); give('ak', 0, 'pistol'); tap('both'); ok(have('ak', 0, 'pistol'), 'a rifle needs both hands');
  const rate = (...g) => { give(...g); Object.assign(p, { cd: 0, cd2: 0 }); run(.5); const e = run(5, { fire: true }), n = k => e.filter(x => x[0] === k && x[1] === (k === 'shot' ? 'a' : 'b')); return [n('shot'), n('hit').reduce((a, x) => a + x[3], 0)]; }, [a] = rate('uzi'), [b] = rate('uzi', 'pistol'); ok(b.filter(x => x[2] === 'uzi').length === a.length && b.filter(x => x[2] === 'pistol').length > 20 && b.every(x => (x[6] >> 6) === (x[2] === 'uzi' ? 1 : 3)) && a.every(x => x[6] < 64), `both guns fire (${a.length}, then ${b.length})`); ok(b.every(x => Math.abs(x[4] - 1165) < 9), 'from two hands'); const [m] = rate('mini'); ok(m[0] && m.length < 5 / WEAPONS.mini.rate && m.length > 60, `the minigun needs a moment (${m.length})`);
  put('ak'); give('pistol', 0, 'uzi'); Object.assign(p, { hp: 1, shield: 0 }); s.hurt(p, 9, 'b', 'ak', 0, 0); press.take++; press.both++; for (let t = 0; t < 200; t++) { p.in = { ...idle(), ...press }; s.step(); } ok(have('pistol'), 'after a knock-out: one pistol, and presses while out do not count');
}
// Every phone works out the same bullets from one shot message.
{ const a = JSON.stringify(bulletsOf('shotgun', 1, 5)); ok(a === JSON.stringify(bulletsOf('shotgun', 1, 5)) && a !== JSON.stringify(bulletsOf('shotgun', 1, 6)) && JSON.parse(a).length === 8, 'bullets from a seed'); const L = bulletsOf('uzi', 0, 5 + 64), G = bulletsOf('uzi', 0, 5 + 192); ok(L[0][0] !== G[0][0], 'two guns do not fire the same bullet'); ok(Math.abs(reach(FIELD, 450, 1100, Math.PI / 2, 900) - 100) < .01 && reach(FIELD, 450, 1100, -Math.PI / 2, 50) === 50, 'how far a bullet flies'); }
console.log(bad ? `${bad} problem(s)` : 'all rules ok'); process.exit(bad ? 1 : 0);
