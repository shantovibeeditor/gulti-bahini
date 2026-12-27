// Playing with strangers: join the fullest open room, or open one and keep calling until people come.
import { openBoard, pickRooms } from './open.js';
import { hostRoom, joinRoom } from './net.js';
import { Host, Client } from './session.js';

const ALONE = 12000; // how long an empty room waits before it starts with bots (people can still walk in later)

export class Online {
  /** `use(game, code)` gets every game that starts, `fail()` is called when there is no internet. */
  constructor({ who, ui, use, fail, lane = '', net }) { Object.assign(this, { who, ui, use, fail, net }); this.run = 0; this.bad = new Set(); this.ready = openBoard(lane).then(b => { if (this.dead) b.close(); else this.board = b; }); this.ready.catch(() => {}); }
  count() { return this.board?.count() || 0; }
  async find() {
    const my = ++this.run, ok = () => my === this.run && !this.dead; this.leaveRoom();
    try {
      await this.ready; if (!ok()) return; const rooms = await this.board.look(3500, this.bad); if (!ok()) return;
      for (const r of rooms.slice(0, 3)) { const l = await this.join(r); if (!ok()) { l?.close(); return; } if (l) { this.enter(l, r.c); return; } }
      const h = new Host(this.who(), false, this.ui, true); let room; try { room = await hostRoom(l => h.attach(l)); } catch (e) { h.close(); throw e; }
      h.room = room; if (!ok()) { h.close(); return; } this.room = room; h.until = performance.now() + (h.people.length > 1 ? 6000 : ALONE); this.use(h, room.code); h.sync(); this.tend(h, room);
    } catch { if (ok()) this.fail(); }
  }
  async join(r) { try { return await joinRoom(r.c, { force: this.net || (r.direct ? undefined : 'relay'), limit: 10000 }); } catch { this.bad.add(r.c); return null; } }
  enter(link, code) { this.code = code; this.use(new Client(link, this.who(), this.ui), code); }
  /** The host's clock: calls the room out, starts matches, and walks over to other people when nobody came here. */
  tend(h, room) {
    let n = 0, moving = false; const beat = async () => {
      if (document.hidden || moving) return; if (n++ % 3 === 0) this.board.call({ c: room.code, n: h.people.length, p: room.direct ? 1 : 0 }); if (h.phase === 'play') return;
      const other = h.people.length === 1 && pickRooms(this.board.rooms(), { avoid: this.bad, mine: room.code })[0];
      if (other) { moving = true; const my = this.run, l = await this.join(other); moving = false; if (my !== this.run || this.dead || h.people.length > 1) { l?.close(); return; } if (l) { this.run++; this.leaveRoom(); h.close(); this.enter(l, other.c); return; } }
      if (performance.now() >= h.until) h.start();
    }; this.timer = setInterval(beat, 1000); beat();
  }
  leaveRoom() { clearInterval(this.timer); if (this.room) this.board?.call({ c: this.room.code, n: 0 }); this.room = null; }
  stop() { this.dead = true; this.run++; this.leaveRoom(); this.board?.close(); }
}
