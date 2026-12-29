// A packed snapshot must come back the same (within rounding) and stay small in a busy match.
import { Sim } from '../src/sim.js';
import { pack, unpack, packInputs, unpackInputs } from '../src/pack.js';
let bad = 0, sizes = [], json = 0; const ok = (c, m) => { if (!c && bad++ < 8) console.log('  FAIL', m); }, near = (a, b, t) => Math.abs(a - b) <= t;
const s = new Sim({ map: 'gram', seconds: 90 }), ids = []; for (let i = 0; i < 8; i++) { ids.push('p' + i); s.addPlayer({ id: 'p' + i, name: 'x', char: i % 6, bot: true }); } let ev = [];
{ const l = new Sim({ map: 'gram', seconds: 600 }); ok(unpack(pack(l.snapshot([]), []), []).l === 36000, 'a ten minute match fits'); }
while (!s.over) {
  s.step(); ev.push(...s.events.splice(0)); if (s.tick % 8) continue;
  const a = JSON.parse(JSON.stringify(s.snapshot(ev))), b = pack(a, ids), c = unpack(b, ids); ev = []; sizes.push(b.length); json += JSON.stringify(a).length;
  ok(a.k === c.k && a.l === c.l && a.p.length === c.p.length, 'header'); a.p.forEach((p, i) => { const q = c.p[i]; for (const [k, t] of [[1, 0], [2, 0], [3, 0], [4, 0], [6, 0], [8, 0], [9, 0], [10, 0], [11, 0], [12, 0], [13, 0], [14, 2]]) ok(near(p[k], q[k], t), `player field ${k}: ${p[k]} -> ${q[k]}`); ok(p[0] === q[0] && p[7] === q[7] && p[15] === q[15] && p[16] === q[16] && p[17] === q[17], 'player id/guns'); const d = (p[5] - q[5]) / 100; ok(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < .03, `aim ${p[5]} -> ${q[5]}`); });
  a.q.slice(0, 30).forEach((q, i) => ok(q[0] === c.q[i][0] && q[1] === c.q[i][1] && q[2] === c.q[i][2] && near(Math.max(-2540, Math.min(2540, q[4])), c.q[i][4], 10) && near(Math.max(-2540, Math.min(2540, q[5])), c.q[i][5], 10), 'shot ' + q + ' -> ' + c.q[i])); ok(JSON.stringify(a.i) === JSON.stringify(c.i), 'items'); const S = e => JSON.stringify(e.filter(x => x[0] === 'shot')); ok(S(a.e.filter(x => x[0] !== 'pop').slice(-40)) === S(c.e), 'shots');
}
const inp = [[70000, -100, 37, -3142, 1, 3, 1, 1, 33, 0], [70001, 100, -100, 3141, 0, 4, 1, 0, 34, 18], [70002, 0, 0, 0, 1, 4, 0, 1, 255, 255]]; ok(JSON.stringify(unpackInputs(packInputs(inp))) === JSON.stringify(inp), 'inputs');
sizes.sort((a, b) => a - b); console.log(`8 fighters: packed median ${sizes[sizes.length >> 1]}B, max ${sizes[sizes.length - 1]}B (as JSON ${Math.round(json / sizes.length)}B)`); console.log(bad ? bad + ' problem(s)' : 'packing ok'); process.exit(bad ? 1 : 0);
