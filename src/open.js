// Finding strangers to play with. Everyone who hosts an open room calls out its code on one public board every few seconds.
// There is no server of our own: the board is a topic on the same public relay that rooms fall back to.
import { mqttConnect } from './mqtt.js';
import { RELAY, VER } from './config.js';

// The number goes up when old and new versions can no longer play together.
const BOARD = 'gb1/open/' + VER, FRESH = 10000, enc = new TextEncoder(), dec = new TextDecoder();

/** Anyone can write on the board, so only messages that look exactly right count. */
export function readCall(bytes) {
  if (bytes.length > 80) return null; let d; try { d = JSON.parse(dec.decode(bytes)); } catch { return null; }
  if (!d || typeof d.c !== 'string' || !/^[1-9]\d{4}$/.test(d.c) || !Number.isInteger(d.n) || d.n < 0 || d.n > 8) return null; return { c: d.c, n: d.n, direct: d.p !== 0 };
}
/** Which rooms to try, best first: the fullest one that still has a place. `mine` is the room of a host who is still alone. */
export function pickRooms(rooms, { avoid = new Set(), mine } = {}) {
  // two lonely hosts must not both walk over to each other: only the one with the higher code moves
  return rooms.filter(r => r.n > 0 && r.n < 8 && r.c !== mine && !avoid.has(r.c) && (!mine || r.n > 1 || r.c < mine)).sort((a, b) => b.n - a.n || (a.c < b.c ? -1 : 1));
}

export async function openBoard(lane = '') {
  const seen = new Map(), topic = BOARD + (lane ? '/' + lane.replace(/\W/g, '') : ''); let m = null, closed = false;
  const link = async () => { m = await mqttConnect(RELAY, { topics: [topic], onMessage: (_, b) => { const r = readCall(b); if (!r) return; if (!r.n) seen.delete(r.c); else if (seen.has(r.c) || seen.size < 300) seen.set(r.c, { ...r, at: performance.now() }); }, onClose: () => { m = null; again(); } }); if (closed) m.close(); };
  const again = () => { if (!closed) setTimeout(() => { if (!closed && !m) link().catch(again); }, 3000); };
  for (let i = 0; ; i++) try { await link(); break; } catch (e) { if (i) throw e; }
  const rooms = () => { const now = performance.now(); for (const [c, r] of seen) if (now - r.at > FRESH) seen.delete(c); return [...seen.values()]; };
  return {
    rooms, call: r => m?.publish(topic, enc.encode(JSON.stringify(r))),
    /** People who are playing in open rooms right now. */
    count: () => rooms().reduce((n, r) => n + r.n, 0),
    /** Listens until a room with people is found, at most `ms`. */
    async look(ms, avoid) { const t = performance.now(); for (;;) { const p = pickRooms(rooms(), { avoid }), gone = performance.now() - t; if (gone >= ms || (gone > 1200 && p[0]?.n > 1)) return p; await new Promise(r => setTimeout(r, 150)); } },
    close() { closed = true; m?.close(); m = null; },
  };
}

// The only words strangers can show each other are their names, so rude ones are replaced by the character's name. A short list, not a perfect one.
const RUDE = /f+u+c+k|^sh[i1]t$|bullsh[i1]t|b[i1]tch|n[i1]gg[ae]|^c+u+n+t|^d[i1]ck$|^p[o0]rno?$|p[o0]rnhub|^pussy|whore|^slut|^rap(e|ist)$|sex|a+ss?h[o0]le|^magi$|khanki|ch[o0]da|chud[ai]|b[o0]kach|madarch|bainch|^s?h?u[o0]r$|kutta|haramj|^বাল$|বালছাল|মাগি|মাগী|খানকি|চোদ|চুদ|বোকাচ|মাদারচ|বাইনচ|^শুয়োর|কুত্তা|হারামজ|^ধোন$|^গুদ$|ভোদা|সেক্স|^পর্ন$|পর্নো/i;
export function politeName(name, other) { const flat = String(name).normalize('NFC').replace(/[\s._\-*]+/g, ''); return !flat || RUDE.test(flat) || /https?:|www\.|\.com/i.test(name) || /[\d০-৯]{6,}/.test(flat) ? other : name; }
