// One play session. Demo: bots behind the menu. Host: runs the rules for everyone. Client: predicts itself, smooths the rest.
import { VER } from './config.js';
import { Sim, lifeLeft, stepBody, swapGuns, aimShot, pull, WEAPONS, RULES, HZ, DT, MAX_PLAYERS } from './sim.js';
import { MAPS } from './maps.js';
import { pack, unpack, packInputs, unpackInputs } from './pack.js';
import { politeName } from './open.js';
import { CHARS } from './art.js';
import { goodTune } from './fun.js';
import { SAYS, HELPME, OKAY, HEART, Talk, goodSay } from './says.js';

/** A photo from another phone is only accepted as a small picture written out as text. */
export const goodFace = f => typeof f === 'string' && f.length < 14000 && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(f);

const BOTS = ['রকি', 'বুলেট', 'টাইগার', 'মিঠু', 'গুড্ডু', 'লাড্ডু', 'বাবলু', 'ঝন্টু'];
const cleanName = n => String(n ?? '').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e]/g, '').trim().slice(0, 12);
const cleanChar = n => Math.max(0, Math.min(5, n | 0));
/** In open rooms people do not know each other: rude names are replaced, and whoever hides their own face sees no strangers' faces. */
const openName = (n, char) => politeName(cleanName(n), CHARS[cleanChar(char)].bn);
const faceOf = (g, id) => id === g.meId ? g.own : g.open && g.shy ? '' : g.faces.get(id);
const OPEN_SIZE = 4, OPEN_MAPS = Object.keys(MAPS);
export const TEAM_SIZE = 4;
/** How many bots red and blue get when n = [people in red, people in blue]. side: see Host. */
export function botsFor(side, n) {
  const pair = /^([1-4])-([1-4])$/.exec(side), full = side === 'none' ? [0, 0] : pair ? n[0] >= n[1] ? [+pair[1], +pair[2]] : [+pair[2], +pair[1]] : side === 'even' ? [Math.max(...n), Math.max(...n)] : [+side || 0, +side || 0];
  return n.map((k, i) => Math.max(0, Math.min(TEAM_SIZE, full[i]) - k));
}

export class Demo {
  constructor(face) { this.faces = new Map([['d0', face]]); this.next(0); }
  next(i) { this.i = i; this.sim = new Sim({ map: OPEN_MAPS[i % OPEN_MAPS.length], seconds: 40 }); for (let k = 0; k < 6; k++) this.sim.addPlayer({ id: 'd' + k, name: BOTS[k], char: k, bot: true }); this.acc = 0; }
  frame(dt, input, onEvents) { this.acc = Math.min(this.acc + dt, .1); while (this.acc >= DT) { this.acc -= DT; this.sim.step(); } const v = simView(this.sim, null, this.acc / DT); v.demo = true; onEvents(this.sim.events.splice(0), v); if (this.sim.over) { this.next(this.i + 1); v.fresh = true; } return v; }
  faceOf(id) { return this.faces.get(id); }
  close() {}
}

function simView(sim, me, k) {
  return { map: sim.map, me, left: sim.left, rule: sim.rule, wins: sim.wins, last: sim.last, rest: sim.rest, count: 0, clouds: sim.clouds, projs: sim.projs.filter(q => !WEAPONS[q.k] || WEAPONS[q.k].boom).map(q => ({ ...q, x: q.px + (q.x - q.px) * k, y: q.py + (q.y - q.py) * k })), items: sim.items, players: [...sim.players.values()].map(p => ({ ...p, x: p.px + (p.x - p.px) * k, y: p.py + (p.y - p.py) * k, hp: lifeLeft(p), shield: p.shield > 0 })) };
}

export class Host {
  /** `open` rooms are for strangers: no settings, bots fill the empty places, and anyone in the room can start. */
  /** set.mode: 'all' (everyone alone) or 'team'. set.side says which bots join a team match: 'none', 'even' (the smaller side is filled up), a number (that many on each side), or 'a-b' when playing alone: my side and the other one. */
  constructor(me, solo, ui, open = false) {
    this.ui = ui; this.solo = solo; this.open = open; this.shy = me.shy; this.own = me.face; this.nb = 0; this.bots = []; this.meId = 'h'; this.links = new Map(); this.phase = 'lobby'; this.n = 0; this.hush();
    this.people = [{ id: 'h', name: open ? openName(me.name, me.char) : cleanName(me.name), char: me.char, team: 1 }]; this.faces = new Map(me.face && !(open && me.shy) ? [['h', me.face]] : []); this.set = { map: open ? OPEN_MAPS[Math.random() * OPEN_MAPS.length | 0] : 'nodi', min: 10, bots: solo ? 3 : open ? 0 : 2, mode: 'all', rule: 'time', side: solo ? '2-2' : 'even' };
    this.beat = setInterval(() => { const now = performance.now(); for (const [id, l] of this.links) { if (now - l.last > (open ? 12000 : 25000)) { l.close(); this.gone(id); } else if (this.phase !== 'play') l.send({ t: 'p' }); } }, 2000);
    this.vis = () => { if (document.hidden) this.all({ t: 'pause' }); else this.stamp = 0; }; document.addEventListener('visibilitychange', this.vis);
  }
  attach(link) {
    let id = null;
    link.onData = d => {
      if (d.t === 'join' && !id) {
        if (this.people.length >= MAX_PLAYERS) { link.send({ t: 'full' }); return; }
        id = 'p' + (++this.n); link.id = id; this.links.set(id, link); const p = { id, name: (this.open ? openName(d.name, d.char) : cleanName(d.name)) || 'অতিথি', char: cleanChar(d.char), team: this.smaller(), net: link.kind, old: d.v !== VER }; this.people.push(p); link.send({ t: 'you', id, v: VER, open: this.open ? 1 : undefined }); for (const [k, f] of this.faces) link.send({ t: 'face', id: k, f });
        if (this.phase === 'play') { if (this.teams) this.joinTeam(p); else { this.addToSim(p); this.trimBots(); this.fill(); } this.ui.arrived?.(p.name); } this.sync(); if (this.phase === 'play') link.send(this.startMsg());
      } else if (d.t === 'i' && id) this.sim?.pushInputs(id, d.a);
      else if (d.t === 'go' && id && this.open) this.go();
      else if (d.t === 'team' && id) this.move(id, d.v);
      else if (d.t === 'say' && id && goodSay(d.v)) this.tell(id, d.v);
      else if (d.t === 'tune' && id) this.tune(d.k, id);
      else if (d.t === 'face' && id && goodFace(d.f) && !this.faces.has(id) && (!this.open || d.o)) { // open rooms only take a face whose owner said yes to strangers
        this.faces.set(id, d.f); this.all({ t: 'face', id, f: d.f }); if (this.phase !== 'play') this.ui.lobby(this.lobby(), this); }
    };
    link.onRaw = b => id && this.sim?.pushInputs(id, unpackInputs(b));
    link.onClose = () => id && this.gone(id);
  }
  gone(id) { if (!this.links.delete(id)) return; this.people = this.people.filter(p => p.id !== id); this.faces.delete(id); this.sim?.removePlayer(id); if (this.phase === 'play') { this.fill(); if (this.teams) this.evenBots(); } this.sync(); }
  all(m) { for (const l of this.links.values()) l.send(m); }
  roster() { const T = this.teams; return [...this.people, ...(this.bots || [])].map(p => T ? [p.id, p.name, p.char, p.team] : [p.id, p.name, p.char]); }
  lobby() { return { t: 'lobby', phase: this.phase, people: this.people.map(p => [p.id, p.name, p.char, p.old ? 1 : 0, p.team]), roster: this.roster(), set: this.set, ...(this.open && { open: 1 }) }; }
  // ---------- words and smileys ----------
  hush() { this.heard = []; this.soon = []; this.mouth = new Talk(); this.ears = new Talk(6, 2000, 250); } // ears: a little more patient, because messages from other phones can arrive closer together than they were sent
  /** Somebody taps a funny voice while the room waits: everybody hears it. Rooms with strangers keep it on the own phone. Older versions ignore the message. */
  tune(k, id = 'h') { if (this.phase === 'play' || !goodTune(k) || !(this.tunes ||= new Talk(5, 900, 250)).may(id, performance.now())) return; if (!this.open) for (const [to, l] of this.links) if (to !== id) l.send({ t: 'tune', id, k }); if (id === 'h' || !this.open) this.ui.tune?.(k, id, this); }
  /** What I say myself. */
  say(n) { return this.phase === 'play' && goodSay(n) && this.mouth.may('h', performance.now()) && this.tell('h', n); }
  /** Passes on what somebody says: words to the own side only, smileys to everybody. Phones with an older version ignore the message. */
  tell(id, n) {
    if (this.phase !== 'play' || !this.sim.players.has(id) || !this.ears.may(id, performance.now())) return false; const S = SAYS[n], T = this.teams, hears = k => !T || !S.word || this.teamOf(k) === this.teamOf(id);
    for (const [k, l] of this.links) if (k !== id && hears(k)) l.send({ t: 'say', id, v: n }); if (hears('h')) this.heard.push(['say', id, n]);
    if (T && S.call) { this.sim.call(id); const me = this.sim.players.get(id), far = b => { const p = this.sim.players.get(b.id); return p && !p.dead && !p.down ? Math.hypot(p.x - me.x, p.y - me.y) : Infinity; }, near = this.bots.filter(b => b.id !== id && b.team === this.teamOf(id)).sort((a, b) => far(a) - far(b))[0]; if (near && far(near) < Infinity && !this.isBot(id)) this.later(near.id, OKAY); } return true;
  }
  isBot(id) { return this.bots.some(b => b.id === id); }
  /** Computer players take a moment before they say something. */
  later(id, n) { this.soon.push({ id, n, at: performance.now() + 450 + Math.random() * 550 }); }
  /** Computer players call people when they have fallen, and thank them for the help. */
  react([n, id, by]) { if (n === 'down' && this.isBot(id) && this.people.some(p => p.team === this.teamOf(id))) this.later(id, HELPME); else if (n === 'up' && this.isBot(id) && !this.isBot(by)) this.later(id, HEART); }

  /** Start button of an open room. */
  go() { if (this.phase !== 'play') this.start(); }
  sync() { this.all(this.lobby()); this.ui.lobby(this.lobby(), this); }
  change(o) { Object.assign(this.set, o); this.sync(); }

  // ---------- teams: 1 red, 2 blue ----------
  get teams() { return this.set.mode === 'team' && !this.open; }
  count1(t, list = this.people) { return list.filter(p => p.team === t).length; }
  smaller() { return this.count1(2) < this.count1(1) ? 2 : 1; }
  /** Somebody goes to the other side: by their own tap, or because the host moves them. */
  move(id, t) { const p = this.people.find(p => p.id === id); if (!p || (t !== 1 && t !== 2) || p.team === t || this.phase === 'play' || this.count1(t) >= TEAM_SIZE) return false; p.team = t; this.sync(); return true; }
  botsFor() { return botsFor(this.set.side, [this.count1(1), this.count1(2)]); }
  teamOf(id) { return this.teams ? [...this.people, ...(this.bots || [])].find(p => p.id === id)?.team : 0; }
  /** Both sides have somebody, so a match can start. */
  get ready() { if (!this.teams) return this.solo || this.people.length + this.set.bots >= 2; const b = this.botsFor(); return [1, 2].every((t, i) => this.count1(t) + b[i] > 0); }
  /** Keeps the bots right while people come and go in the middle of a match. */
  evenBots() {
    const want = this.botsFor(); for (const t of [1, 2]) {
      let own = this.bots.filter(b => b.team === t); while (own.length > want[t - 1]) { const b = own.pop(); this.bots.splice(this.bots.indexOf(b), 1); this.sim.removePlayer(b.id); }
      while (own.length < want[t - 1]) { const b = { ...this.newBot(), team: t }; own.push(b); this.bots.push(b); this.addToSim(b, true); }
    }
  }
  /** 2 on their feet, 1 lying on the ground, 0 out. */
  fit(b) { const p = this.sim.players.get(b.id); return !p || p.dead ? 0 : p.down ? 1 : 2; }
  /** A late guest takes the place of a bot on the smaller side, also in the middle of a round when that bot is still in it. */
  joinTeam(p) { const b = this.bots.filter(b => b.team === p.team).sort((a, b) => this.fit(b) - this.fit(a))[0], on = b && !this.sim.players.get(b.id)?.dead; if (b) { this.bots.splice(this.bots.indexOf(b), 1); this.sim.removePlayer(b.id); } this.addToSim(p, !on); this.evenBots(); }

  startMsg() { return { t: 'start', rule: this.teams ? this.set.rule : undefined, map: this.set.map, count: this.count > 0 ? this.count : 0, roster: this.roster() }; }
  addToSim(p, late = false) { this.sim.addPlayer({ id: p.id, name: p.name, char: p.char, team: p.team, bot: !!p.bot, remote: this.links.has(p.id), late }); }
  newBot() { const used = new Set([...this.people, ...this.bots].map(p => p.char)), names = BOTS.filter(n => ![...this.people, ...this.bots].some(b => b.name.endsWith(n))), pick = a => a[Math.random() * a.length | 0], free = [0, 1, 2, 3, 4, 5].filter(c => !used.has(c)); return { id: 'b' + this.nb++, name: 'বট ' + pick(names.length ? names : BOTS), char: pick(free.length ? free : [0, 1, 2, 3, 4, 5]), bot: true }; }
  /** Open rooms: bots make room when people come and return when they leave. */
  fill() { if (!this.open) return; while (this.sim.players.size > OPEN_SIZE && this.bots.length) this.sim.removePlayer(this.bots.pop().id); while (this.sim.players.size < OPEN_SIZE) { const b = this.newBot(); this.bots.push(b); this.addToSim(b); } }
  trimBots() { while (this.bots.length && this.sim.players.size > MAX_PLAYERS) this.sim.removePlayer(this.bots.pop().id); }
  start() {
    if (!this.open && !this.ready) return;
    if (this.open) { const m = OPEN_MAPS.filter(m => m !== this.sim?.map.id); this.set.map = m[Math.random() * m.length | 0]; }
    this.sim = new Sim({ map: this.set.map, seconds: this.teams ? 600 : this.set.min * 60, rule: this.teams ? this.set.rule : null });
    const taken = n => this.people.some(p => p.name.endsWith(n)), names = [...BOTS].sort(() => Math.random() - .5).sort((a, b) => taken(a) - taken(b)), used = new Set(this.people.map(p => p.char)), free = [0, 1, 2, 3, 4, 5].filter(c => !used.has(c)).concat([0, 1, 2, 3, 4, 5]);
    const T = this.teams && this.botsFor(), n = T ? T[0] + T[1] : Math.min(this.set.bots, MAX_PLAYERS - this.people.length); if (!this.open) this.nb = n; // later bots get new numbers
    this.bots = Array.from({ length: n }, (_, i) => ({ team: T ? i < T[0] ? 1 : 2 : 0, id: 'b' + i, name: names[i], char: free[i], bot: true }));
    for (const p of [...this.people, ...this.bots]) this.addToSim(p); this.fill(); this.sim.events.length = 0;
    this.phase = 'play'; this.hush(); this.count = 3; this.acc = 0; this.stamp = 0; for (const l of this.links.values()) l.ev = []; this.all(this.startMsg()); this.ui.play();
  }
  frame(dt, input, onEvents, at) {
    const now = performance.now(); if (this.stamp && now - this.stamp > 1000) dt = 0; this.stamp = now;
    if (this.count > 0) { this.count -= dt; const v = simView(this.sim, 'h', 1); v.count = Math.max(.001, this.count); if (this.heard.length) onEvents(this.heard.splice(0), v); return v; }
    if (this.soon.length) this.soon = this.soon.filter(q => q.at > now || (this.tell(q.id, q.n), false));
    this.acc = Math.min(this.acc + dt, .15); const fresh = this.heard.splice(0), ids = this.roster().map(r => r[0]);
    while (this.acc >= DT && !this.sim.over) {
      this.acc -= DT; const me = this.sim.players.get('h'); me.in = input.read(at(me)); this.sim.step(); const ev = this.sim.events.splice(0); fresh.push(...ev); if (this.teams) ev.forEach(e => this.react(e));
      for (const l of this.links.values()) { l.ev.push(...ev); if (this.sim.over || (this.sim.tick % (l.raw ? 7 : 3) === 0 && !l.busy())) { const s = this.sim.snapshot(l.ev); if (l.raw) l.raw(pack(s, ids)); else l.send(s); l.ev = []; } }
    }
    const v = simView(this.sim, 'h', this.acc / DT); onEvents(fresh, v); if (this.sim.over && this.phase === 'play') this.finish(); return v;
  }
  finish() { this.phase = 'over'; const list = [...this.sim.players.values()].sort((a, b) => b.score - a.score || a.falls - b.falls).map(p => [p.id, p.name, p.char, p.score, p.falls, p.team]), team = this.sim.rule ? { wins: this.sim.wins.slice(1), winner: this.sim.winner, rule: this.sim.rule } : undefined; this.all({ t: 'over', list, team }); this.ui.over(list, 'h', this, team); }
  toLobby() { this.phase = 'lobby'; this.sim = null; this.bots = []; this.sync(); }
  faceOf(id) { return faceOf(this, id); }
  close() { this.all({ t: 'bye' }); clearInterval(this.beat); document.removeEventListener('visibilitychange', this.vis); const L = [...this.links.values()], room = this.room; this.links.clear(); setTimeout(() => { for (const l of L) l.close(); room?.close(); }, 250); }
}

export class Client {
  constructor(link, me, ui) {
    this.ui = ui; this.link = link; this.roster = new Map(); this.faces = new Map(); this.phase = 'wait'; this.fresh(); link.onData = d => this.data(d); link.onRaw = b => this.phase === 'play' && this.snap(unpack(b, this.ids)); link.onClose = () => this.lost(); this.own = me.face; this.shy = me.shy; link.send({ t: 'join', name: cleanName(me.name), char: me.char, v: VER });
    this.beat = setInterval(() => { if (performance.now() - link.last > (this.open ? 9000 : this.paused ? 90000 : 25000)) this.lost(); else link.send({ t: 'p' }); }, 2000);
  }
  fresh() { this.snaps = []; this.queue = []; this.pend = []; this.out = []; this.seq = 0; this.self = this.was = null; this.ex = this.ey = 0; this.acc = 0; this.off = null; this.jit = 0; this.rt = null; this.count = 0; this.paused = false; this.act = this.acked = 0; this.hand = { cd: 0, cd2: 0, hot: 0 }; this.fired = []; this.swapped = []; this.heard = []; this.mouth = new Talk(); }
  /** Shown on this phone at once; the host passes it on. */
  say(n) { if (this.phase !== 'play' || !goodSay(n) || !this.mouth.may(this.meId, performance.now())) return false; this.link.send({ t: 'say', v: n }); this.heard.push(['say', this.meId, n]); return true; }
  tune(k) { if (this.phase === 'play' || !goodTune(k) || !(this.tunes ||= new Talk(5, 900, 250)).may('me', performance.now())) return; if (!this.open) this.link.send({ t: 'tune', k }); this.ui.tune?.(k, this.meId, this); }
  go() { this.link.send({ t: 'go' }); }
  teamOf(id) { return this.roster.get(id)?.team || 0; }
  move(id, t) { if (id === this.meId) this.link.send({ t: 'team', v: t }); }
  lost() { if (this.dead) return; this.close(); this.ui.lost(); }
  data(d) {
    if (d.t === 'you') { if (d.v !== VER) { this.close(); this.ui.old?.(!(d.v > VER)); return; } this.meId = d.id; this.open = !!d.open; if (this.own && !(this.open && this.shy)) this.link.send({ t: 'face', f: this.own, o: this.open ? 1 : undefined }); }
    else if (d.t === 'face') { if (typeof d.id === 'string' && goodFace(d.f) && (this.faces.has(d.id) || this.faces.size < 24)) { this.faces.set(d.id, d.f); if (this.last && this.phase !== 'play') this.ui.lobby(this.last, this); } } else if (d.t === 'full') { this.close(); this.ui.full(); } else if (d.t === 'bye') { this.close(); this.ui.ended(); } else if (d.t === 'pause') this.paused = true; else if (d.t === 'tune') { if (this.phase !== 'play' && goodTune(d.k) && d.id !== this.meId && this.roster.has(d.id)) this.ui.tune?.(d.k, d.id, this); } else if (d.t === 'say') { if (this.phase === 'play' && goodSay(d.v) && d.id !== this.meId && this.roster.has(d.id) && this.heard.length < 30) this.heard.push(['say', d.id, d.v]); }
    else if (d.t === 'lobby') { if (d.phase === 'play' && this.phase === 'play' && this.open) for (const p of d.people || []) if (!this.roster.has(p[0])) this.ui.arrived?.(openName(p[1], p[2])); this.names(d.roster); if (d.phase !== 'play') { this.last = d; this.phase = d.phase; this.snaps = []; this.ui.lobby(d, this); } }
    else if (d.t === 'start') { const s = this.seq; this.fresh(); this.seq = s; this.map = MAPS[d.map] || MAPS.nodi; this.rule = RULES.includes(d.rule) ? d.rule : null; this.names(d.roster); this.count = d.count; this.phase = 'play'; this.ui.play(); }
    else if (d.t === 'over') { this.phase = 'over'; if (this.open) for (const r of d.list) if (!String(r[0]).startsWith('b')) r[1] = openName(r[1], r[2]); this.ui.over(d.list, this.meId, this, d.team); } else if (d.t === 's' && this.phase === 'play') this.snap(d);
  }
  names(r) { if (r) this.ids = r.map(p => p[0]); for (const [id, name, char, team] of r || []) this.roster.set(id, { team: team === 1 || team === 2 ? team : 0, name: this.open && !String(id).startsWith('b') ? openName(name, char) : cleanName(name), char: cleanChar(char) }); }
  snap(s) {
    this.paused = false; this.count = 0; const now = performance.now() * .06, late = now - s.k; if (this.off === null || late < this.off) this.off = late; else this.off += (late - this.off) * .01; this.jit = Math.max(this.jit * .985, late - this.off);
    if (s.e?.length) this.queue.push({ k: s.k, e: s.e });
    const last = this.snaps[this.snaps.length - 1]; if (last && s.k <= last.k) return;
    const P = new Map(); for (const a of s.p) { const f = a[11]; P.set(a[0], { id: a[0], team: this.roster.get(a[0])?.team || 0, x: a[1] / 10, y: a[2] / 10, vx: a[3], vy: a[4], aim: a[5] / 100, hp: a[6], gun: a[7], alt: a[15] || null, off: a[16] || null, altoff: a[17] || null, bombs: a[8], smokes: a[18] || 0, gases: a[19] || 0, down: (a[20] || 0) / 10, up: (a[21] || 0) / 100, score: a[9], falls: a[10], ground: !!(f & 1), jet: !!(f & 2), shield: !!(f & 16), dead: a[12] / 10, ack: a[13], boost: a[14] }); }
    this.snaps.push({ k: s.k, l: s.l, p: P, q: new Map(s.q.map(q => [q[0], q])), i: s.i, w: s.w || [0, 0, 0, 0], c: (s.c || []).map(c => ({ id: c[0], k: c[1], x: c[2], y: c[3], left: c[4] / 10 })) }); if (this.snaps.length > 24) this.snaps.shift();
    const m = P.get(this.meId); if (!m) return; const old = this.self; this.pend = this.pend.filter(i => i.seq > m.ack || (this.acked = i.act, false)); const me = { ...m }; if (!me.dead) { let act = this.acked; for (const i of this.pend) { if (i.act !== act && !me.down) swapGuns(me); act = i.act; stepBody(me, i, this.map); } }
    if (old && !old.dead && !me.dead) { this.ex += old.x - me.x; this.ey += old.y - me.y; if (Math.hypot(this.ex, this.ey) > 130) this.ex = this.ey = 0; } else this.ex = this.ey = 0; if (old && this.was) { this.was.x += me.x - old.x; this.was.y += me.y - old.y; } this.self = me;
  }
  /** My own shots and gun swaps show at once; the host still decides what they hit. */
  trigger(i, due) {
    const p = this.self, h = this.hand, now = performance.now(); if (p.dead || p.down) { this.act = i.act; h.cd = .2; return; }
    if (i.act !== this.act) { this.act = i.act; if (swapGuns(p)) { h.cd = Math.max(h.cd, .28); this.swapped.push(now); due.push(['load', this.meId]); } }
    h.gun = p.gun; h.off = p.off; const last = this.snaps[this.snaps.length - 1];
    for (const left of pull(h, i.fire)) { const [x, y, a, how] = aimShot(this.map, last ? last.p.values() : [], { ...p, id: this.meId }, i, left, last?.c); this.fired.push(now); due.push(['shot', this.meId, left ? p.off : p.gun, x + this.ex, y + this.ey, a * 1000, this.seq & 63 | how << 6]); }
  }
  /** The host's word about something this phone has already shown. */
  shown(e) { const L = e[1] !== this.meId ? null : e[0] === 'shot' ? this.fired : e[0] === 'load' ? this.swapped : null; if (!L) return false; while (L.length && performance.now() - L[0] > 2000) L.shift(); return L.shift() !== undefined; }
  frame(dt, input, onEvents, at) {
    const due = this.heard.splice(0), base = { map: this.map, me: this.meId, left: 0, rule: this.rule, wins: [0, 0, 0], last: 0, rest: 0, clouds: [], count: 0, projs: [], items: [], players: [] }; if (this.count > 0) this.count = Math.max(.001, this.count - dt);
    if (!this.snaps.length) { base.count = this.count; base.left = 0; if (due.length) onEvents(due, base); return base; }
    // own movement, one input per tick
    this.acc = Math.min(this.acc + dt, .15); const every = this.link.raw ? 6 : 2;
    while (this.acc >= DT) { this.acc -= DT; if (!this.self) continue; const i = input.read(at(this.self)); i.seq = ++this.seq; this.was = { x: this.self.x, y: this.self.y }; if (!this.self.dead) stepBody(this.self, i, this.map); this.self.aim = i.aim; this.trigger(i, due); this.pend.push(i); if (this.pend.length > 120) this.pend.shift(); this.out.push([i.seq, Math.round(i.mx * 100), Math.round(i.my * 100), Math.round(i.aim * 1000), i.fire ? 1 : 0, i.bomb, i.assist ? 1 : 0, i.scope ? 1 : 0, i.act, i.take | i.both << 4]); if (this.out.length >= every) { this.link.raw ? this.link.raw(packInputs(this.out)) : this.link.send({ t: 'i', a: this.out }); this.out = []; } }
    const fade = Math.exp(-dt * 12); this.ex *= fade; this.ey *= fade;
    // everyone else: shown a little in the past, between two known states
    const S = this.snaps, lag = (this.link.raw ? 9 : 4) + Math.min(this.jit, 24), want = performance.now() * .06 - this.off - lag; if (this.rt === null || Math.abs(want - this.rt) > 40) this.rt = want; else this.rt += dt * HZ + (want - this.rt - dt * HZ) * .08;
    let b = S.find(s => s.k >= this.rt) || S[S.length - 1], a = S[Math.max(0, S.indexOf(b) - 1)]; const span = b.k - a.k, k = span ? Math.max(0, Math.min(1.6, (this.rt - a.k) / span)) : 1, mix = (x, y) => x + (y - x) * k;
    base.left = b.l; base.wins = [0, b.w[0], b.w[1]]; base.last = b.w[2]; base.rest = b.w[3] / 10; { const late = Math.max(0, (this.rt - b.k) / HZ); base.clouds = b.c.map(c => ({ ...c, left: Math.max(.01, c.left - late) })); }
    base.items = b.i.map((g, n) => ({ n, k: g || null, x: this.map.items[n][0], y: this.map.items[n][1] }));
    for (const [id, p] of b.p) { const w = this.roster.get(id) || { name: '', char: 0 }; if (id === this.meId && this.self) { const s = this.self, o = this.was || s, t = this.acc / DT; base.players.push({ ...p, ...w, x: o.x + (s.x - o.x) * t + this.ex, y: o.y + (s.y - o.y) * t + this.ey, vx: s.vx, vy: s.vy, aim: s.aim, ground: s.ground, jet: s.jet && !s.dead, dead: s.dead, down: s.down, up: s.up, hp: s.hp, gun: s.gun, alt: s.alt, off: s.off, altoff: s.altoff, bombs: s.bombs, smokes: s.smokes, gases: s.gases }); continue; } const o = a.p.get(id), jump = !o || Math.hypot(o.x - p.x, o.y - p.y) > 160 || o.dead; const turn = o ? Math.atan2(Math.sin(p.aim - o.aim), Math.cos(p.aim - o.aim)) : 0; base.players.push({ ...p, ...w, x: jump ? p.x : mix(o.x, p.x), y: jump ? p.y : mix(o.y, p.y), aim: o ? o.aim + turn * Math.min(1, k) : p.aim }); }
    const left = (b.k - this.rt) / HZ; for (const [id, q] of b.q) { const o = a.q.get(id); if (o && k <= 1) base.projs.push({ id, k: q[1], x: mix(o[2], q[2]), y: mix(o[3], q[3]), vx: q[4], vy: q[5] }); else if (left < .06) base.projs.push({ id, k: q[1], x: q[2] - q[4] * left, y: q[3] - q[5] * left, vx: q[4], vy: q[5] }); }
    this.queue = this.queue.filter(e => e.k <= this.rt ? (due.push(...e.e.filter(x => !this.shown(x))), false) : true); if (due.length) onEvents(due, base);
    if (this.paused) base.note = 'হোস্ট একটু বাইরে গেছেন, অপেক্ষা করুন'; else if (performance.now() - this.link.last > 1500) base.note = 'নেট স্লো, আবার চেষ্টা হচ্ছে'; return base;
  }
  faceOf(id) { return faceOf(this, id); }
  close() { if (this.dead) return; this.dead = true; clearInterval(this.beat); this.link.onClose = null; this.link.close(); }
}
