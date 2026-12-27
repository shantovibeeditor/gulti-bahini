// How many people have the game open right now. Every open game says "I am here" on one public topic of the relay every few seconds,
// with a random number that is new each time the game opens: no name, no face, nothing that says who it is.
import { mqttConnect } from './mqtt.js';
import { RELAY } from './config.js';

const TOPIC = 'gb1/here', BEAT = 15000, GONE = 40000, CROWD = 60, MOST = 5000, enc = new TextEncoder(), dec = new TextDecoder();

/** s: 0 in the menu, 1 playing, 2 looking for players, 9 leaving. h: just arrived, please answer. Anyone can write here, so only exact messages count. */
export function readBeat(bytes) {
  if (bytes.length > 60) return null; let d; try { d = JSON.parse(dec.decode(bytes)); } catch { return null; }
  return d && typeof d.i === 'string' && /^[a-z0-9]{8}$/.test(d.i) && [0, 1, 2, 9].includes(d.s) ? { i: d.i, s: d.s, h: d.h === 1 } : null;
}

export class Here {
  /** `state()` tells what this player is doing: 0, 1 or 2. */
  constructor(lane, state) {
    this.topic = TOPIC + (lane ? '/' + lane.replace(/\W/g, '') : ''); this.state = state; this.seen = new Map(); this.sent = 0; this.me = Array.from(crypto.getRandomValues(new Uint8Array(8)), n => (n % 36).toString(36)).join('');
    document.addEventListener('visibilitychange', () => document.hidden ? this.leave() : this.arrive()); addEventListener('pagehide', () => this.leave());
    setInterval(() => { if (this.link && (this.last !== this.state() || performance.now() - this.sent > BEAT)) this.say(this.state()); }, 1000); if (!document.hidden) this.arrive();
  }
  async arrive() {
    if (this.link || this.busy) return; this.busy = true;
    try { const l = await mqttConnect(RELAY, { topics: [this.topic], onMessage: (_, b) => this.hear(readBeat(b)), onClose: () => { this.link = null; this.later(); } }); if (document.hidden) l.close(); else { this.link = l; this.since = performance.now(); this.seen.clear(); this.say(this.state(), 1); } } catch { this.later(); }
    this.busy = false;
  }
  later() { clearTimeout(this.again); this.again = setTimeout(() => { if (!document.hidden) this.arrive(); }, 8000); }
  leave() { if (!this.link) return; this.say(9); this.link.close(); this.link = null; }
  say(s, h) { this.last = s; this.sent = performance.now(); this.link?.publish(this.topic, enc.encode(JSON.stringify({ i: this.me, s, h }))); }
  hear(d) {
    if (!d || d.i === this.me) return; if (d.s === 9) this.seen.delete(d.i); else if (this.seen.has(d.i) || this.seen.size < MOST) this.seen.set(d.i, { s: d.s, at: performance.now() });
    // answer a newcomer, so they see the number at once; in a crowd the regular beats are enough
    if (d.h && this.seen.size < CROWD && performance.now() - this.sent > 2000) setTimeout(() => this.link && this.say(this.state()), Math.random() * 900);
  }
  /** Everybody including this player, or null while it is not known. */
  tally() {
    const now = performance.now(); if (!this.link || now - this.since < 1500) return null; const n = [0, 0, 0]; n[this.state()]++;
    for (const [i, p] of this.seen) if (now - p.at > GONE) this.seen.delete(i); else n[p.s]++; return { all: n[0] + n[1] + n[2], play: n[1], seek: n[2] };
  }
}
