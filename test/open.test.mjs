// Finding strangers and the name filter, without a network.
import { readCall, pickRooms, politeName } from '../src/open.js';
import { readBeat } from '../src/here.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } }, call = o => readCall(new TextEncoder().encode(typeof o === 'string' ? o : JSON.stringify(o)));
ok(call({ c: '48213', n: 2, p: 1 })?.n === 2, 'good call'); for (const o of [{ c: '4821', n: 1 }, { c: 48213, n: 1 }, { c: '48213', n: 9 }, { c: '48213', n: -1 }, { c: '48213', n: 1.5 }, 'x', 'null', '[]', { c: '48213', n: 1, x: 'y'.repeat(90) }]) ok(call(o) === null, 'refused: ' + JSON.stringify(o).slice(0, 40));
const R = [{ c: '50000', n: 1 }, { c: '20000', n: 8 }, { c: '30000', n: 3 }, { c: '40000', n: 1 }], codes = o => pickRooms(R, o).map(r => r.c).join();
ok(codes() === '30000,40000,50000', 'fullest first, full rooms left out: ' + codes()); ok(codes({ avoid: new Set(['30000']) }) === '40000,50000', 'avoids'); ok(codes({ mine: '40000' }) === '30000', 'lonely host with the lower code waits: ' + codes({ mine: '40000' })); ok(codes({ mine: '50000' }) === '30000,40000', 'lonely host with the higher code moves');
ok(pickRooms([{ c: '50000', n: 1, play: true }], { mine: '40000' }).length === 1, 'a lonely host goes to somebody who plays with bots');
const beat = o => readBeat(new TextEncoder().encode(typeof o === 'string' ? o : JSON.stringify(o))); ok(beat({ i: 'ab12cd34', s: 1 })?.s === 1 && beat({ i: 'ab12cd34', s: 0, h: 1 }).h, 'good beat'); for (const o of [{ i: 'ab12cd3', s: 1 }, { i: 'AB12cd34', s: 1 }, { i: 'ab12cd34', s: 3 }, { i: 'ab12cd34' }, 'x', 'null', { i: 'ab12cd34', s: 1, x: 'y'.repeat(60) }]) ok(beat(o) === null, 'beat refused: ' + JSON.stringify(o).slice(0, 40));
for (const n of ['ইকবাল', 'কামাল', 'বালাম', 'অপর্ণা', 'অপর্না', 'সুপর্ণা', 'Aporna', 'Suporna', 'Pornima', 'Rakshit', 'Ashit', 'Magic', 'Mansur', 'Monsuor', 'Dickens', 'মাহমুদ', 'সাধন', 'গুদাম', 'Chobi', 'ইকু', 'রনি 99', 'Khan', 'Iqbal', 'Assad', 'Hasan', 'মামা']) ok(politeName(n, '?') === n, 'keeps ' + n);
for (const n of ['fuck you', 'F.u.c.k', 'বাল', 'মাগি', 'চুদি', 'শুয়োর', 'শুয়োর', 'sh1t', '01712345678', '০১৭১২৩৪৫৬৭৮', '0171 234 567', 'www.x.com', '', ' . ']) ok(politeName(n, '?') === '?', 'replaces ' + n);
console.log(bad ? bad + ' problem(s)' : 'open rooms ok'); process.exit(bad ? 1 : 0);
