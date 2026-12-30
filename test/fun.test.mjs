// The funny voices: the files, how they are dealt, and who hears a tap in a room. No browser needed.
import { readFileSync, readdirSync } from 'node:fs';
import { TUNES, LONG, MOMENTS, REST, Deck, goodTune } from '../src/fun.js';
import { Host, Client } from '../src/session.js';
import { VER } from '../src/config.js';
globalThis.document = { addEventListener() {}, removeEventListener() {} };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  FAIL', m); } };
const wav = f => { const b = readFileSync(new URL('../src/fun/' + f, import.meta.url)); let p = 12, rate = 0, per = 0; while (p + 8 <= b.length) { const k = b.toString('latin1', p, p + 4), n = b.readUInt32LE(p + 4); if (k === 'fmt ') { rate = b.readUInt32LE(p + 12); per = b.readUInt32LE(p + 16); } if (k === 'data') return { rate, ms: n / per * 1000 }; p += 8 + n + (n & 1); } };
const files = readdirSync(new URL('../src/fun', import.meta.url)).filter(f => f.endsWith('.wav')).map(f => f.slice(0, -4)).sort();
ok(files.join() === TUNES.map(t => t[0]).sort().join(), 'files and list differ'); for (const [k, , ms] of TUNES) { const w = wav(k + '.wav'); ok(w.rate === 24000 && Math.abs(w.ms - ms) < 12, `${k}: ${w.ms}`); } ok(Object.values(MOMENTS).flat().every(k => LONG[k]), 'a moment uses an unknown clip');
{ const d = new Deck(); let same = 0, was = '', seen = new Set(); for (let i = 0; i < 500; i++) { const k = d.pick('out', i * 9000); if (k === was) same++; was = k; seen.add(k); } ok(!same && seen.size === MOMENTS.out.length, 'dealt badly'); }
{ const d = new Deck(); d.pick('out', 0); ok(d.pick('kill', 500) === '', 'a laugh over my own end'); ok(d.pick('kill', 4000), 'no laugh after it'); ok(!d.pick('kill', 4000 + REST - 1) && d.pick('kill', 4000 + REST + 1), 'laughs too close together'); ok(d.pick('out', 4000 + REST + 50), 'my own end must always come'); }
{
  const room = open => { const heard = [], h = new Host({ name: 'ক', char: 0 }, false, new Proxy({ tune: (k, id) => heard.push(id + ':' + k) }, { get: (t, n) => t[n] || (() => {}) }), open), L = ['র', 'ম'].map(name => { const l = { sent: [], send(m) { this.sent.push(m); }, close() {}, kind: 'p2p', last: 1e15 }; h.attach(l); l.onData({ t: 'join', v: VER, name, char: 1 }); l.sent.length = 0; return l; }); return { h, L, heard, tunes: l => l.sent.filter(m => m.t === 'tune').map(m => m.id + ':' + m.k).join() }; };
  let r = room(false); r.h.tune('laugh'); ok(r.heard.join() === 'h:laugh' && r.L.every(l => r.tunes(l) === 'h:laugh'), 'a tap of the host'); r.L[0].onData({ t: 'tune', k: 'dog1' }); ok(r.heard[1] === 'p1:dog1' && r.tunes(r.L[1]) === 'h:laugh,p1:dog1' && r.tunes(r.L[0]) === 'h:laugh', 'a tap of a guest goes to the others');
  for (const k of ['nope', '__proto__', 'toString', null, 5, {}]) r.L[1].onData({ t: 'tune', k }); ok(r.heard.length === 2 && !goodTune('toString'), 'nonsense goes nowhere'); for (let i = 0; i < 300; i++) r.L[1].onData({ t: 'tune', k: 'dog2' }); ok(r.heard.length < 6, 'flooding: ' + r.heard.length);
  r.h.start(); const n = r.heard.length; r.h.tunes = null; r.h.tune('laugh'); r.L[0].onData({ t: 'tune', k: 'dog1' }); ok(r.heard.length === n, 'the list is silent during a match'); clearInterval(r.h.beat);
  r = room(true); r.h.tune('laugh'); r.L[0].onData({ t: 'tune', k: 'dog1' }); ok(r.heard.join() === 'h:laugh' && r.L.every(l => !r.tunes(l)), 'strangers must not hear taps'); clearInterval(r.h.beat);
  const got = [], l = { sent: [], send(m) { this.sent.push(m); }, close() {}, last: 1e15 }, c = new Client(l, { name: 'র', char: 1 }, new Proxy({ tune: (k, id) => got.push(id + ':' + k) }, { get: (t, n) => t[n] || (() => {}) })); l.onData({ t: 'you', id: 'p1', v: VER }); l.onData({ t: 'lobby', phase: 'lobby', people: [], roster: [['h', 'ক', 0], ['p1', 'র', 1]] }); c.tune('dog1'); l.onData({ t: 'tune', id: 'h', k: 'laugh' }); l.onData({ t: 'tune', id: 'x', k: 'laugh' }); ok(got.join() === 'p1:dog1,h:laugh' && l.sent.at(-1).k === 'dog1', 'a guest: ' + got); clearInterval(c.beat);
}
console.log(bad ? bad + ' problems' : 'funny voices ok'); process.exit(bad ? 1 : 0);
