// Words and smileys: how often, who hears them, and what computer players do about them. No browser needed.
import { SAYS, HELPME, OKAY, HEART, Talk, goodSay } from '../src/says.js';
import { Host } from '../src/session.js';
import { MAPS } from '../src/maps.js';
import { VER } from '../src/config.js';
globalThis.document = { addEventListener() {}, removeEventListener() {} };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  FAIL', m); } };
// The list: its order is what travels between phones of different versions, so it may only grow at the end.
ok(SAYS.map(q => q.s).join(' ').startsWith('বাঁচাও! এদিকে আসো শাবাশ 😂 😎 😭 😡 👍 ❤️') && SAYS.length === 9, 'the order of the list has changed'); ok(SAYS[HELPME].call && SAYS[OKAY].s === '👍' && SAYS[HEART].s === '❤️', 'names of single entries'); for (const v of [-1, 9, 1.5, '1', null, undefined, NaN, {}, [1]]) ok(!goodSay(v), 'not a word: ' + v);
{ const t = new Talk(); let n = 0; for (let ms = 0; ms < 1000; ms += 50) n += t.may('a', ms); ok(n === 2, `one second of tapping: ${n}`); n = 0; for (let ms = 1000; ms < 61000; ms += 50) n += t.may('a', ms); ok(n >= 24 && n <= 27, `one minute of tapping: ${n}`); ok(t.may('b', 61000), 'somebody else is not held back'); ok(t.may('a', 1e6) && t.may('a', 1e6 + 700) && !t.may('a', 1e6 + 1300), 'after a pause it works again, but never two at once'); }
/** A room with fake phones. */
function room(set, names) {
  const ui = new Proxy({}, { get: () => () => {} }), h = new Host({ name: 'শান্ত', char: 0 }, false, ui), phones = {}; h.change(set);
  for (const name of names) { const l = { sent: [], send(m) { this.sent.push(m); }, close() {}, kind: 'p2p', last: 1e15 }; h.attach(l); l.onData({ t: 'join', v: VER, name, char: 1 }); phones[name] = l; }
  const got = () => { const o = Object.fromEntries(names.map(n => [n, phones[n].sent.filter(m => m.t === 'say').map(m => h.people.find(p => p.id === m.id)?.name + m.v).join(',')])); o.host = h.heard.splice(0).map(e => h.people.find(p => p.id === e[1])?.name + e[2]).join(','); for (const l of Object.values(phones)) l.sent.length = 0; h.ears = new Talk(99, 1, 0); h.mouth = new Talk(99, 1, 0); return o; };
  return { h, phones, got };
}
{
  const { h, phones, got } = room({ mode: 'team', side: 'none' }, ['রকি', 'মিঠু', 'আপা']); // শান্ত+মিঠু red, রকি+আপা blue
  phones['রকি'].onData({ t: 'say', v: 1 }); ok(!h.say(1) && Object.values(got()).every(q => !q), 'nothing is said in the waiting room'); h.start(); got();
  h.say(0); let g = got(); ok(g['মিঠু'] === 'শান্ত0' && !g['রকি'] && !g['আপা'] && g.host === 'শান্ত0', 'a word from the host: ' + JSON.stringify(g));
  phones['রকি'].onData({ t: 'say', v: 1 }); g = got(); ok(g['আপা'] === 'রকি1' && !g['মিঠু'] && !g.host && !g['রকি'], 'a word from a guest stays on that side: ' + JSON.stringify(g));
  phones['মিঠু'].onData({ t: 'say', v: 4 }); g = got(); ok(g['আপা'] === 'মিঠু4' && g['রকি'] === 'মিঠু4' && g.host === 'মিঠু4' && !g['মিঠু'], 'a smiley goes to everybody, not back: ' + JSON.stringify(g));
  for (const v of [9, -1, 2.5, '3', null, {}, '<b>']) phones['মিঠু'].onData({ t: 'say', v }); ok(Object.values(got()).every(q => !q), 'nonsense goes nowhere'); h.ears = new Talk(6, 2000, 250); for (let i = 0; i < 500; i++) phones['মিঠু'].onData({ t: 'say', v: 3 }); g = got(); ok(g.host === 'মিঠু3', 'a changed phone cannot flood the others: ' + g.host.length); h.close();
}
{ const { h, phones, got } = room({ mode: 'all', bots: 1 }, ['রকি', 'মিঠু']); h.start(); got(); phones['রকি'].onData({ t: 'say', v: 0 }); const g = got(); ok(g['মিঠু'] === 'রকি0' && g.host === 'রকি0' && !h.soon.length && !h.sim.calls.size, 'without sides everybody hears words, and no bot comes: ' + JSON.stringify(g)); h.close(); }
// Computer players: the nearest one answers, all of the own side come, nobody else does.
const sum = { call: 0, not: 0 }; let near = 0, runs = 0;
for (const map of Object.keys(MAPS)) for (const call of [true, false]) for (let n = 0; n < 3; n++) {
  const { h } = room({ mode: 'team', side: '3', map }, []); h.people[0].team = 1; h.start(); const me = h.sim.players.get('h'), own = [...h.sim.players.values()].filter(p => p.team === 1 && p !== me), foes = [...h.sim.players.values()].filter(p => p.team === 2); for (const f of foes) f.dead = 1e6; // only the walk is measured
  for (let t = 0; t < 60 * 3; t++) h.sim.step(); const at = { x: me.x, y: me.y }, far = () => Math.min(...own.map(p => Math.hypot(p.x - at.x, p.y - at.y))); if (call) { ok(h.say(1), 'said'); ok(h.soon.length === 1 && h.soon[0].n === OKAY, 'one of them answers'); }
  let best = 1e9; for (let t = 0; t < 60 * 7.5; t++) { h.sim.step(); best = Math.min(best, far()); } sum[call ? 'call' : 'not'] += best; if (call) { runs++; if (best < 190) near++; } for (let t = 0; t < 60; t++) h.sim.step(); ok(!h.sim.over, 'the match goes on'); ok(!([...h.sim.calls.values()].some(t => t > h.sim.tick)), 'a call ends by itself'); h.close();
}
ok(near >= runs * .8, `came when called: ${near} of ${runs}`); console.log(`called: ${near} of ${runs} came, closest ${Math.round(sum.call / runs)} px on average, without a call ${Math.round(sum.not / runs)}`);
{ const { h } = room({ mode: 'team', side: '2' }, []); h.start(); const b = h.bots.find(b => b.team === h.teamOf('h')), foe = h.bots.find(b => b.team !== h.teamOf('h')); h.react(['down', b.id, foe.id]); ok(h.soon.length === 1 && h.soon[0].n === HELPME, 'a fallen bot calls its mate'); h.react(['up', b.id, 'h']); ok(h.soon.length === 2 && h.soon[1].n === HEART, 'and says thank you'); h.react(['down', foe.id, 'h']); h.react(['up', foe.id, b.id]); h.react(['down', 'h', foe.id]); h.react(['up', 'h', b.id]); ok(h.soon.length === 2, 'no chatter on the other side, and people speak for themselves'); h.soon.forEach(q => { q.at = 0; }); h.toLobby(); h.start(); ok(!h.soon.length && !h.sim.calls.size, 'a new match starts silent'); h.close(); }
console.log(bad ? `${bad} problem(s)` : 'signals ok'); process.exit(bad ? 1 : 0);
