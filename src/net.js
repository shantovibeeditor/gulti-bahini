// Room links between phones. First choice is a direct WebRTC link (PeerJS only introduces the two phones).
// If that cannot open, messages go through a public MQTT relay, encrypted with a key made from the room code.
import { Peer } from 'peerjs';
import { mqttConnect } from './mqtt.js';
import { RELAY, ICE } from './config.js';

const PRE = 'gulti-bahini-v1-', enc = new TextEncoder(), dec = new TextDecoder();
const OPT = { debug: 0, config: ICE };
const wait = ms => new Promise(r => setTimeout(r, ms));

async function secret(code) {
  if (!globalThis.crypto?.subtle) throw new Error('no crypto');
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(PRE), iterations: 150000 }, base, 384));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { key, topic: 'gb1/' + [...bits.slice(32)].map(b => b.toString(16).padStart(2, '0')).join('') };
}
/** Encrypted publish/subscribe on one MQTT connection, keeping message order. */
async function relay(code, own, onMsg, onClose) {
  const { key, topic } = await secret(code), seal = async plain => { const iv = crypto.getRandomValues(new Uint8Array(12)), d = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain)), all = new Uint8Array(12 + d.length); all.set(iv); all.set(d, 12); return all; }; let out = Promise.resolve(), inn = Promise.resolve();
  const m = await mqttConnect(RELAY, { topics: [topic + own], onClose, onMessage: (_, b) => { inn = inn.then(async () => { let d; try { d = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12))); } catch { return; /* not ours */ } d[0] === 1 ? onMsg({ c: dec.decode(d.subarray(1, 11)), raw: d.subarray(11) }) : onMsg(JSON.parse(dec.decode(d))); }); } });
  return {
    send(to, obj) { out = out.then(async () => m.publish(topic + to, await seal(enc.encode(JSON.stringify(obj))))).catch(() => {}); },
    /** Compact bytes: a 1 marker, the 10-letter phone id, then the payload. */
    raw(to, id, bytes) { out = out.then(async () => { const d = new Uint8Array(11 + bytes.length); d[0] = 1; d.set(enc.encode(id), 1); d.set(bytes, 11); m.publish(topic + to, await seal(d)); }).catch(() => {}); },
    busy: () => m.buffered > 2500,
    close: () => out.then(() => m.close()),
  };
}

class Link {
  constructor(kind, send, close) { this.kind = kind; this._send = send; this._close = close; this.last = performance.now(); this.open = true; this.ev = []; }
  send(o) { if (this.open) try { this._send(o); } catch { /* closing */ } }
  got(d) { this.last = performance.now(); if (d && typeof d === 'object') this.onData?.(d); }
  gotRaw(b) { this.last = performance.now(); try { this.onRaw?.(b); } catch { /* damaged */ } }
  /** True while earlier messages are still stuck on this phone, so sending more would only add delay. */
  busy() { return false; }
  drop() { if (!this.open) return; this.open = false; this.onClose?.(); }
  close() { this.open = false; try { this._close(); } catch { /* already gone */ } }
}
function wrap(conn) {
  const l = new Link('p2p', o => conn.send(o), () => conn.close()); l.busy = () => (conn.dataChannel?.bufferedAmount || 0) > 16000;
  conn.on('data', d => l.got(d)); conn.on('close', () => l.drop()); conn.on('error', () => l.drop());
  conn.on('iceStateChanged', s => { if (s === 'failed') l.drop(); }); return l;
}

/** Opens a room. onLink fires for every phone that connects. */
export async function hostRoom(onLink) {
  let code, peer, closed = false;
  const tryPeer = id => new Promise((res, rej) => { const p = new Peer(PRE + id, OPT), t = setTimeout(() => { p.destroy(); rej({ type: 'timeout' }); }, 9000); p.on('open', () => { clearTimeout(t); res(p); }); p.on('error', e => { clearTimeout(t); if (!p.open) { p.destroy(); rej(e); } }); });
  for (let i = 0; i < 4 && !peer; i++) { code = String(10000 + Math.floor(Math.random() * 90000)); try { peer = await tryPeer(code); } catch (e) { if (e.type !== 'unavailable-id') break; } }
  peer?.on('connection', c => c.on('open', () => !closed && onLink(wrap(c)))); peer?.on('disconnected', () => { if (!closed) setTimeout(() => { if (!closed && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 1500); });
  const phones = new Map(); let r = null;
  const openRelay = async () => {
    r = await relay(code, '/h', m => {
      if (typeof m.c !== 'string') return; let l = phones.get(m.c);
      if (m.hi) { if (l?.open) { l._send({ t: 'hi' }); return; } l = new Link('relay', o => r?.send('/c/' + m.c, o), () => phones.delete(m.c)); l.busy = () => !r || r.busy(); l.raw = b => r?.raw('/c/' + m.c, m.c, b); phones.set(m.c, l); onLink(l); l._send({ t: 'hi' }); return; }
      if (m.bye) { l?.drop(); phones.delete(m.c); return; } if (l) m.raw ? l.gotRaw(m.raw) : l.got(m.d);
    }, () => { r = null; if (!closed) setTimeout(() => !closed && openRelay().catch(() => {}), 3000); });
  };
  // The public relay can take several seconds to accept a connection, so keep trying in the background.
  const relayUp = (async () => { for (let i = 0; i < 6 && !closed && !r; i++) try { await openRelay(); } catch { await wait(1000 + i * 1500); } })();
  if (!peer) { await relayUp; if (!r) throw new Error('offline'); }
  const wake = () => { if (document.visibilityState === 'visible' && peer?.disconnected && !peer.destroyed) peer.reconnect(); }; document.addEventListener('visibilitychange', wake);
  return { code, direct: !!peer, close() { closed = true; document.removeEventListener('visibilitychange', wake); r?.close(); peer?.destroy(); } };
}

async function again(fn) { try { return await fn(); } catch { await wait(600); return fn(); } }

/** Joins a room by code. Resolves with a Link, or rejects with 'notfound' / 'offline'. */
export function joinRoom(code, { force, limit = 32000 } = {}) {
  let peer, done = false, missing = false, online = false;
  return new Promise((resolve, reject) => {
    const win = l => { if (done) { l.close(); return; } done = true; resolve(l); };
    const fail = w => { if (!done) { done = true; peer?.destroy(); reject(new Error(w)); } };
    let started = false;
    const viaRelay = async () => {
      if (started || done || force === 'p2p') return; started = true;
      try {
        const me = Math.random().toString(36).slice(2, 12).padEnd(10, '0'); let l;
        const r = await again(() => relay(code, '/c/' + me, m => { if (m.t === 'hi') { if (!l) { l = new Link('relay', o => r.send('/h', { c: me, d: o }), () => { r.send('/h', { c: me, bye: 1 }); r.close(); }); l.raw = b => r.raw('/h', me, b); win(l); if (l.open) peer?.destroy(); } } else if (m.raw) l?.gotRaw(m.raw); else l?.got(m); }, () => l?.drop()));
        online = true; for (let i = 0; i < 12 && !done; i++) { r.send('/h', { c: me, hi: 1 }); await wait(1600); } if (!l) r.close(); if (!done) fail('notfound');
      } catch { fail(missing || online ? 'notfound' : 'offline'); }
    };
    if (force !== 'relay') {
      peer = new Peer(OPT);
      peer.on('open', () => { online = true; const c = peer.connect(PRE + code, { serialization: 'json', reliable: false }); c.on('open', () => { const l = wrap(c), end = l._close; l._close = () => { end(); setTimeout(() => peer.destroy(), 300); }; win(l); }); });
      peer.on('error', e => { if (e.type === 'peer-unavailable') missing = true; if (done) return; viaRelay(); }); setTimeout(viaRelay, 3500);
    } else viaRelay();
    setTimeout(() => fail(missing ? 'notfound' : online ? 'notfound' : 'offline'), limit);
  });
}
