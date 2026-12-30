// Draws one frame: sky, distance, level, players, effects and the on-screen controls.
import { INK, TAU, CHARS, GUNBN, TEAM, dress, rr, poly, disc, ink, line, words } from './art.js';
import * as real from './real.js';
import { play, jetSound, fun } from './audio.js';
import { S, PARTS, place, corner } from './settings.js';
import { SAYS, STAY } from './says.js';
import { WEAPONS, GUN_Y, bulletsOf, reach, zoomOf, offerAt, canPair, lineUp, mates, bombOf, swell, BOMBS, KINDS, WINS, OUTS, DOWN, HH, stands, bodyOf, helperOf } from './sim.js';

const FONT = '"Baloo Da 2", sans-serif', VIEW = 470;
export const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
/** Colour of a player's marks: the side in a team match, otherwise the character's own. */
const mark = p => p.team ? TEAM[p.team].col : CHARS[p.char % CHARS.length].tag;
/** Standing in smoke: nobody else sees them, except people of the own side and whoever is right beside them. */
const inSmoke = (view, p) => view.clouds?.find(c => c.k === 'smoke' && Math.hypot(p.x - c.x, p.y - 8 - c.y) < BOMBS.smoke.cloud.r * swell('smoke', c.left) * .85);
const KITES = ['#e01e62', '#1f9d55', '#ffd23f', '#f0442b'];

/** Moves v[0] towards `to` like a soft spring: starts gently and stops gently. v[1] is its speed, T roughly the time it takes. */
function ease(v, to, T, dt) { const w = 2 / T, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = v[0] - to, q = (v[1] + w * d) * dt; v[1] = (v[1] - w * q) * e; v[0] = to + (d + q) * e; return v[0]; }

export const HAIR = ['#ffffff', '#ffe14d', '#5dff7a', '#53e0ff', '#ff6b5e'];
export class Renderer {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d', { alpha: false }); this.cam = { x: 1400, y: 700 }; this.mid = { x: 1400, y: 700 }; this.vh = VIEW; this.flash = new Map(); this.shots = []; this.bits = []; this.dolls = []; this.pops = []; this.feed = []; this.look = new Map(); this.leadX = [0, 0]; this.leadY = [0, 0]; this.view = [VIEW, 0]; this.walk = new Map(); this.puffs = new Map(); this.low = new Set(); this.said = new Map(); this.nope = 0; this.kick = new Map(); this.beams = []; this.ouch = new Map(); this.t = 0; this.shake = 0; this.q = S.q || 2; this.slow = 0; this.safe = { l: 0, r: 0, t: 0, b: 0 }; this.edit = null; this.resize(); }

  /** The stage is always landscape. In portrait the canvas is turned, so rotation lock on the phone does not matter. */
  resize() {
    const w = innerWidth, h = innerHeight, turned = h > w && this.playing; this.turned = turned; this.W = turned ? h : w; this.H = turned ? w : h; this.dpr = Math.min(devicePixelRatio || 1, this.q);
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr); Object.assign(this.cv.style, { width: this.W + 'px', height: this.H + 'px', transformOrigin: '0 0', transform: turned ? `translateX(${w}px) rotate(90deg)` : 'none' });
    const p = document.getElementById('safe'); if (p) { const s = getComputedStyle(p), g = n => parseFloat(s[n]) || 0; const [t, r, b, l] = [g('paddingTop'), g('paddingRight'), g('paddingBottom'), g('paddingLeft')]; this.safe = turned ? { l: t, t: r, r: b, b: l } : { l, r, t, b }; }
    this.zoom = this.H / this.vh; this.u = Math.max(.8, Math.min(1.5, this.H / 400));
  }
  /** After the sharpness in the settings has changed. */
  sharpen() { this.q = S.q || 2; this.slow = 0; this.resize(); }
  /** Photo head of a player, or null. main.js points this at the current game. */
  headOf() { return null; }
  toStage(x, y) { return this.turned ? [y, innerWidth - x, this.W, this.H] : [x, y, this.W, this.H]; }
  toScreen(x, y) { return { x: (x - this.cam.x) * this.zoom, y: (y - this.cam.y) * this.zoom }; }
  reset() { this.shots = []; this.beams = []; this.bits = []; this.dolls = []; this.pops = []; this.feed = []; this.look.clear(); this.low.clear(); this.said.clear(); this.puffs = new Map(); this.spy = null; this.out = 0; this.snap = true; }

  bit(o) { if (this.bits.length < 260) this.bits.push({ life: .5, max: o.life || .5, g: 0, r: 4, vx: 0, vy: 0, rot: 0, vr: 0, ...o }); }
  burst(x, y, n, speed, make) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = speed * (.3 + Math.random() * .7); this.bit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ...make(i) }); } }

  events(list, view) {
    const me = view.players.find(p => p.id === view.me), ear = me && !view.demo ? me : null, by = id => view.players.find(p => p.id === id);
    const vol = (x, y) => view.demo ? 0 : ear ? Math.max(0, 1 - Math.hypot(x - ear.x, y - ear.y) / 1100) : .5;
    for (const e of list) {
      const [n, a, b] = e;
      if (n === 'shot') {
        const [, , , x, y, an, seed] = e, r = an / 1000, big = ['shotgun', 'sniper', 'rocket', 'laser', 'magnum'].includes(b), hand = seed >> 6 === 3 ? a + '/2' : a, back = Math.cos(r) < 0 ? 1 : -1; play(b, vol(x, y) * (a === view.me ? 1 : .55)); this.kick.set(hand, big ? 1.6 : b === 'flame' ? .25 : 1); this.flash.set(hand, 1); if (a === view.me && !view.demo) { if (big) this.shake = Math.min(3, this.shake + 2.2); }
        if (b !== 'flame' && b !== 'laser') this.burst(x, y, big ? 6 : 2, 60, () => ({ vx: Math.cos(r) * 90 + Math.random() * 50 - 25, vy: Math.sin(r) * 90 + Math.random() * 50 - 25, life: big ? .5 : .28, r: big ? 9 : 5, g: -40, col: '#d9d4cc', puff: 1 }));
        if (b !== 'rocket') for (const [t, v, far] of bulletsOf(b, r, seed)) { const end = reach(view.map, x, y, t, far); if (b === 'laser') { this.beams.push({ x, y, a: t, end, t: 0 }); if (end < far) this.spark(x + Math.cos(t) * end, y + Math.sin(t) * end, b); } else this.shots.push({ k: b, who: a, team: by(a)?.team || 0, x, y, a: t, v, d: 0, end, far, wall: end < far }); }
        if (!['rocket', 'flame', 'laser'].includes(b)) this.bit({ x: x - Math.cos(r) * 24, y: y - Math.sin(r) * 24 - 3, vx: back * (70 + Math.random() * 60), vy: -150 - Math.random() * 90, life: .55, r: b === 'shotgun' ? 2.6 : 1.7, g: 900, vr: 22, col: b === 'shotgun' ? '#c23a2a' : '#e3b04b', stick: 1 });
      }
      else if (n === 'toss') { const p = by(a); if (p) play('toss', vol(p.x, p.y)); }
      else if (n === 'load') { const p = by(a); if (p) play('load', vol(p.x, p.y) * (a === view.me ? 1 : .35)); }
      else if (n === 'boom') {
        const [, , x, y] = e; play('boom', vol(x, y)); this.shake = Math.min(8, this.shake + 8 * vol(x, y)); this.pops.push({ x, y, t: 0, R: a === 'rocket' ? 105 : 120 });
        this.burst(x, y, 14, 120, i => ({ life: .8 + Math.random() * .7, r: 24 + Math.random() * 16, g: -90, col: i % 3 ? '#6d655e' : '#3c3836', puff: 1 }));
        this.burst(x, y, 22, 560, i => ({ life: .7, r: i % 3 ? 1.8 : 3.4, g: 900, vr: 14, col: ['#ffd27a', '#ff9a3c', '#7a6a58'][i % 3], stick: i % 2 }));
      }
      else if (n === 'hit') { const [, , , d, x, y, head] = e, mine = !view.demo && (b === view.me || a === view.me), hy = head ? y - 26 : y - 6; this.ouch.set(a, .16); play(head && b === view.me ? 'head' : 'hit', vol(x, y) * (b === view.me || a === view.me ? 1 : .4)); this.burst(x, hy, 4, 150, () => ({ life: .22, r: 1.6, col: '#fff2d0' })); this.bit({ x, y: hy, life: .3, r: 9, col: '#e9e0d2', puff: 1 }); if (mine) { const last = S.nums && this.pops.find(q => q.who === a && q.t < .45); if (last) { last.sum += d; last.text = bn(last.sum); last.t = Math.min(last.t, .12); last.big ||= head; if (head && a !== view.me) last.col = '#ffb01f'; } else if (S.nums) this.pops.push({ who: a, sum: d, x: x + Math.random() * 16 - 8, y: y - 46, t: 0, text: bn(d), big: head, col: a === view.me ? '#ff6b5e' : head ? '#ffb01f' : '#ffe14d' }); if (b === view.me && a !== b) this.mark = head ? 1.6 : 1; } if (a === view.me) this.shake = Math.min(3, this.shake + 1); }
      else if (n === 'ko') {
        const [, , , k, x, y, vx, vy, head] = e, p = by(a), q = by(b); const was = this.low.delete(a); if (!p) continue; play('ko', vol(x, y)); if (b === view.me && a !== b && !was) { play('win', .7); fun('kill'); } // the praise came when they fell
        if (a === view.me && !was && !view.demo) fun('out');
        this.dolls.push({ i: dress(p), id: a, x, y, vx: vx * .6, vy: Math.min(vy, 0) * .5 - 420, rot: 0, vr: (vx < 0 ? -1 : 1) * 9, t: 0 }); this.burst(x, y, 8, 110, () => ({ life: .7, r: 16, g: -50, col: '#e6ddcf', puff: 1 }));
        if (!view.demo) { this.feed.unshift({ a: q && q !== p ? q : null, b: p, k, head, t: 0 }); if (b === view.me && a !== b && !was) this.cheer(head); this.feed.length = Math.min(4, this.feed.length); if (a === view.me) this.killer = q && q !== p ? q.name : ''; }
      }
      else if (n === 'down') {
        const [, , , , x, y, head] = e, p = by(a), q = by(b); this.low.add(a); if (!p) continue; play('down', vol(x, y)); this.burst(x, y + 16, 7, 90, () => ({ life: .6, r: 13, g: -40, col: '#e6ddcf', puff: 1 }));
        if (a === view.me) { this.killer = q && q !== p ? q.name : ''; this.praise = null; if (!view.demo) fun('out'); } else if (b === view.me) { play('win', .7); fun('kill'); this.cheer(head, 'কাত'); } else if (me && mates(p, me)) this.praise = { s: `${p.name} পড়ে গেছে, তুলুন!`, t: 2.2 };
      }
      else if (n === 'up') { const p = by(a); this.low.delete(a); if (!p) continue; play('up', Math.max(vol(p.x, p.y), a === view.me || b === view.me ? 1 : 0)); this.burst(p.x, p.y, 12, 150, () => ({ life: .5, r: 4, col: '#c9ffb0', star: 1 })); if (a === view.me) this.praise = { s: 'আবার উঠেছেন!', t: 1.6 }; else if (b === view.me) this.praise = { s: 'বন্ধুকে তুলেছেন!', t: 1.6 }; }
      else if (n === 'get') { const [, , , x, y] = e; if (a === view.me && !view.demo) play('get'); this.burst(x, y, 8, 140, () => ({ life: .4, r: 4, col: '#fff3a6', star: 1 })); }
      else if (n === 'say') {
        const p = by(a), q = SAYS[b], own = a === view.me; if (!p || !q || view.demo || (!own && !S.says)) continue; this.said.set(a, { n: b, t: 0 }); play(q.call && !own ? 'call' : 'say', own ? .6 : 1);
        if (p.dead || (!own && me && !mates(p, me) && inSmoke(view, p))) { this.feed.unshift({ b: p, say: b, t: 0 }); this.feed.length = Math.min(4, this.feed.length); } // nowhere to be seen: only a line in the list
      }
      else if (n === 'cloud') play('cloud', vol(b, e[3]));
      else if (n === 'round') { if (!view.demo) play(a && me?.team === a ? 'win' : 'round'); }
      else if (n === 'spawn') { this.low.delete(a); this.burst(b, e[3], 10, 170, () => ({ life: .45, r: 9, col: '#fff', puff: 1 })); }
    }
  }

  /** Sparks and dust where a bullet meets a wall. */
  spark(x, y, k) { this.burst(x, y, k === 'shotgun' ? 1 : 3, 190, () => ({ life: .22, r: 1.3, g: 500, col: '#ffdf9a' })); this.bit({ x, y, vy: -18, life: .4, r: 7, col: '#cdbb9d', puff: 1 }); }
  /** Laser beams are there at once and fade. */
  laser(dt) { const c = this.c; this.beams = this.beams.filter(b => { c.save(); c.translate(b.x, b.y); c.rotate(b.a); real.beam(c, b.end, b.t / .2); c.restore(); return (b.t += dt) < .2; }); }
  /** Bullets move on every drawn frame, not only when the rules or the network tick, so they leave the gun in one smooth stream. */
  bullets(view, dt, see) {
    const c = this.c, on = view.players.filter(p => !p.dead).map(p => { const b = bodyOf(p); return { id: p.id, team: p.team, x0: b.x - 2, x1: b.x + b.w + 2, y0: b.y - 2, y1: b.y + b.h + 1 }; }); this.shots = this.shots.filter(s => {
      if (s.done) return false; const from = s.d, X = Math.cos(s.a), Y = Math.sin(s.a); s.d = Math.min(s.end, s.d + s.v * dt);
      for (let d = from; d <= s.d + 13; d += 13) { const q = Math.min(d, s.d), x = s.x + X * q, y = s.y + Y * q; if (on.some(p => p.id !== s.who && !mates(p, s) && x > p.x0 && x < p.x1 && y > p.y0 && y < p.y1)) { s.d = q; s.done = true; break; } }
      const x = s.x + X * s.d, y = s.y + Y * s.d, len = Math.min(s.d, Math.max(s.k === 'sniper' ? 130 : s.k === 'shotgun' ? 34 : 54, (s.d - from) * 1.15));
      if (!s.done && s.d >= s.end) { s.done = true; if (s.wall && s.k !== 'flame' && see(x, y)) this.spark(x, y, s.k); }
      if (s.k === 'flame') { if (see(x, y, 60)) for (let k = 0; k < 4; k++) { const d = s.d - k * 8, q = d / s.far; if (d > 0) real.fire(c, s.x + X * d, s.y + Y * d + Math.sin(d * .2 + s.a * 40) * 3 * q, q, 8 + 27 * q); } return true; } // puffs close enough together to look like one flame
      if (len > 1 && see(x, y, 140)) { c.save(); c.translate(x, y); c.rotate(s.a); c.globalAlpha = s.wall ? 1 : Math.min(1, (s.end - s.d) / 90 + .05); real.bullet(c, s.k, len); c.restore(); } return true;
    });
  }

  /** How a player is shown: turns take a moment, small steps are climbed smoothly, and a bump in the ground is not a jump. */
  pose(p, dt) {
    const s = Math.cos(p.aim); let l = this.look.get(p.id); if (!l) this.look.set(p.id, l = { dir: s < 0 ? -1 : 1, turn: s < 0 ? -1 : 1, y: p.y, up: 0, air: 0 });
    if (s * l.dir < -.12) l.dir = -l.dir; l.turn += Math.max(-dt * 13, Math.min(dt * 13, l.dir - l.turn)); // -.12: aiming straight up must not flip back and forth
    const hop = p.y - l.y; if (Math.abs(hop) > 5 + Math.abs(p.vy) * dt * 1.6 && Math.abs(hop) < 60) l.up -= hop; l.y = p.y; l.up *= Math.exp(-dt * 15); l.air = p.ground ? 0 : l.air + dt;
    return { ...p, y: p.y + l.up, turn: l.turn, dir: l.dir, ground: p.ground || (!p.jet && l.air < .09) };
  }

  frame(view, dt, input) {
    const { c, W, H } = this, map = view.map, A = real.world(map.id), pic = !!A, me = view.players.find(p => p.id === view.me); this.t += dt;
    this.slow = this.slow * .97 + (dt > .037 ? 1 : 0) * .03; if (!S.q && !S.fps && this.slow > .55 && this.q > 1.1 && this.t > 4) { this.q = Math.max(1, this.q - .35); this.slow = 0; this.resize(); }
    // camera
    const far = input?.scope && me && stands(me) && !view.demo ? zoomOf(me) : 1, snap = this.snap, f = snap ? 1 : 1 - Math.exp(-dt * 13); this.snap = false;
    const tall = Math.min(map.h, VIEW / S.zoom * far); if (snap) this.view = [tall, 0]; this.vh = ease(this.view, tall, .4, dt); const Z = this.zoom = H / this.vh, VH = this.vh, VW = W / Z;
    let tx = map.w / 2, ty = map.h / 2;
    if (view.demo) { tx = map.w / 2 + Math.sin(this.t * .09) * (map.w / 2 - VW / 2); ty = map.h * .5 + VH / 2 - 260 + Math.sin(this.t * .13) * 160; }
    else if (me) { const q = this.watched(view, me, dt) || me; tx = q.x; ty = q.y - 20; }
    // the camera stays with the player; looking ahead is added on top and glides over when the player turns round
    const M = this.eye ||= { x: tx, y: ty }, gap = Math.hypot(tx - M.x, ty - M.y), look = me && stands(me) && !view.demo ? far * far : 0, lx = look && Math.cos(me.aim) * 45 * look, ly = look && Math.sin(me.aim) * 28 * look;
    if (snap) { this.leadX = [lx, 0]; this.leadY = [ly, 0]; } else if (gap > 260 && !view.demo) { this.leadX = [this.leadX[0] + M.x - tx, 0]; this.leadY = [this.leadY[0] + M.y - ty, 0]; } // back after a knock-out: glide there
    if (snap || gap > 260) { M.x = tx; M.y = ty; } else { M.x += (tx - M.x) * f; M.y += (ty - M.y) * f; }
    const far1 = Math.hypot(this.leadX[0] - lx, this.leadY[0] - ly), T = .9 - .4 * Math.min(1, Math.max(0, far1 - 100) / 200); // turning round is slow, coming back after a knock-out is not
    const mid = this.mid; mid.x = M.x + ease(this.leadX, lx, T, dt); mid.y = M.y + ease(this.leadY, ly, T, dt); this.shake *= S.shake ? Math.exp(-dt * 8) : 0;
    mid.x = VW > map.w ? map.w / 2 : Math.max(VW / 2, Math.min(map.w - VW / 2, mid.x)); mid.y = Math.max(VH / 2 - 90, Math.min(map.h - VH / 2, mid.y)); this.cam.x = mid.x - VW / 2; this.cam.y = mid.y - VH / 2;
    const cx = this.cam.x + (Math.sin(this.t * 61) + Math.sin(this.t * 43)) * .25 * this.shake, cy = this.cam.y + (Math.sin(this.t * 53 + 1) + Math.sin(this.t * 37)) * .25 * this.shake, D = this.dpr;
    // sky
    const drop = map.h - VH - cy; c.setTransform(D, 0, 0, D, 0, 0); c.imageSmoothingQuality = 'medium'; c.fillStyle = '#e9cfa2'; c.fillRect(0, 0, W, H); c.setTransform(D * Z, 0, 0, D * Z, 0, 0); c.lineJoin = c.lineCap = 'round';
    if (pic) { real.drawSky(c, A, VW, VH); real.drawFar(c, A, cx, drop, VW, VH); this.kites(cx, drop); c.save(); c.translate(-cx, -cy); real.waterBack(c, A, map); c.restore(); real.drawLevel(c, A, map, cx, cy, VW, VH); }
    else { c.save(); c.translate(-cx, -cy); for (const s of map.solids) { c.fillStyle = s.one ? '#a5794a' : '#7d6a52'; c.fillRect(s.x, s.y, s.w, s.h); } c.restore(); } // plain blocks until the pictures have loaded
    c.translate(-cx, -cy); if (pic) { real.waterEdge(c, A, map, this.t); real.waterfall(c, map.id, this.t); } const see = (x, y, m = 90) => x > cx - m && x < cx + VW + m && y > cy - m && y < cy + VH + m;

    for (const it of view.items) if (it.k && see(it.x, it.y)) { const y = it.y + Math.sin(this.t * 2.6 + it.n) * 4 - 4; disc(c, it.x, y, 25); c.fillStyle = 'rgba(255,243,196,.4)'; c.fill(); c.setLineDash([9, 7]); c.lineDashOffset = -this.t * 16; c.lineWidth = 3; c.strokeStyle = '#fff3d6'; c.stroke(); c.setLineDash([]); c.save(); c.translate(it.x, y); real.item(c, it.k, this.t); c.restore(); }
    let mine = false; const tags = [];
    for (const q of view.players) {
      if (q.dead) { this.look.delete(q.id); continue; } const p = this.pose(q, dt), wk = (this.walk.get(p.id) || 0) + Math.abs(p.vx) * dt / 15; this.walk.set(p.id, wk); const kick = Math.max(0, (this.kick.get(p.id) || 0) - dt * 9), ou = Math.max(0, (this.ouch.get(p.id) || 0) - dt); const fl = Math.max(0, (this.flash.get(p.id) || 0) - dt * 14); this.kick.set(p.id, kick); this.ouch.set(p.id, ou); this.flash.set(p.id, fl); const L = p.id + '/2', kick2 = Math.max(0, (this.kick.get(L) || 0) - dt * 9), fl2 = Math.max(0, (this.flash.get(L) || 0) - dt * 14); if (p.off) { this.kick.set(L, kick2); this.flash.set(L, fl2); }
      if (p.id === view.me) mine = p.jet; if (p.jet && Math.random() < .6) this.bit({ x: p.x - Math.cos(p.aim) * 12, y: p.y + 20, vx: Math.random() * 40 - 20, vy: 90 + Math.random() * 60, life: .5, r: 9, col: '#cfcac4', puff: 1 }); if (!see(p.x, p.y)) continue;
      const fog = view.clouds?.length && inSmoke(view, p); if (fog && me && !me.dead && p.id !== view.me && !mates(p, me) && Math.hypot(p.x - me.x, p.y - me.y) > 75) continue;
      if (p.team) { c.globalAlpha = .5; real.soft(c, TEAM[p.team].glow, p.x, p.y - 6, 50); c.globalAlpha = 1; }
      if (p.shield) { disc(c, p.x, p.y - 10, 46); c.fillStyle = `rgba(255,243,166,${.16 + .1 * Math.sin(this.t * 14)})`; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke(); }
      if (p.down) { this.lying(p, wk, ou > 0); if (fog) tags.push(p); else this.tag(p, p.id === view.me, me && mates(p, me)); continue; }
      c.save(); c.translate(p.x, p.y); real.drawPerson(c, dress(p), { aim: p.aim, turn: p.turn, dir: p.dir, vx: p.vx, vy: p.vy, ground: p.ground, jet: p.jet, t: this.t, gun: p.gun, off: p.off, kick2, flash2: fl2, hurt: ou > 0, walk: wk, kick, flash: fl, head: this.headOf(p.id) }); c.restore(); if (fog) tags.push(p); else this.tag(p, p.id === view.me);
    }
    if (!view.demo) jetSound(mine);
    this.bullets(view, dt, see); this.laser(dt);
    // the gun on the ground I stand at: its name, and on a computer the keys
    const deal = this.deal = me && stands(me) && !view.demo && !(view.count > 0) ? offerAt(view.items, me) : null; if (deal) { const keys = input.touch ? '' : [deal.take && 'R: নিন', deal.both && 'T: দুই হাতে'].filter(Boolean).join('   '); this.text(GUNBN[deal.k], me.x, me.y + 42, 15, '#fff', INK); if (keys) this.text(keys, me.x, me.y + 60, 13, '#ffe14d', INK); }
    for (const q of view.projs) if (see(q.x, q.y)) { if (q.k === 'rocket') this.bit({ x: q.x - q.vx * .02, y: q.y - q.vy * .02, vx: Math.random() * 20 - 10, vy: Math.random() * 20 - 14, life: .7, r: 11, col: '#bdb6ae', puff: 1 }); c.save(); c.translate(q.x, q.y); real.proj(c, q.k, q.vx, q.vy, this.t, q.id); c.restore(); }
    // knocked-out players tumble off the screen
    this.dolls = this.dolls.filter(d => { d.t += dt; d.vy += 1300 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt; if (d.t > 1.9) return false; c.save(); c.translate(d.x, d.y); c.rotate(d.rot); c.globalAlpha = Math.min(1, (1.9 - d.t) * 3); real.drawPerson(c, d.i, { aim: d.vx < 0 ? Math.PI : 0, vx: 0, vy: d.vy, t: this.t, dead: true, walk: 0, head: this.headOf(d.id) }); c.restore(); return true; });
    this.bits = this.bits.filter(b => {
      b.life -= dt; if (b.life <= 0) return false; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; const q = b.life / b.max; if (!see(b.x, b.y, 20)) return true;
      if (b.puff) { c.globalAlpha = q * .85; real.soft(c, b.col, b.x, b.y, b.r * (2 - q) * 1.25); c.globalAlpha = 1; }
      else if (b.star) { const r = b.r * (.4 + q); poly(c, b.x, b.y - r * 1.5, b.x + r * .4, b.y - r * .4, b.x + r * 1.5, b.y, b.x + r * .4, b.y + r * .4, b.x, b.y + r * 1.5, b.x - r * .4, b.y + r * .4, b.x - r * 1.5, b.y, b.x - r * .4, b.y - r * .4); c.fillStyle = b.col; c.fill(); }
      else { c.save(); c.translate(b.x, b.y); c.rotate(b.rot); c.fillStyle = b.col; if (b.stick) c.fillRect(-b.r * 1.6, -1.8, b.r * 3.2, 3.6); else { disc(c, 0, 0, b.r); c.fill(); } c.restore(); } return true;
    });
    if (view.clouds?.length) this.haze(view, me, see, dt); for (const p of tags) if (!me || p.id === view.me || mates(p, me)) this.tag(p, p.id === view.me, me && mates(p, me));
    if (pic) real.waterFront(c, map, this.t); else for (const w of map.water) { c.beginPath(); c.moveTo(w.x, w.y + w.h); for (let x = w.x; x <= w.x + w.w; x += 20) c.lineTo(x, w.y + Math.sin(x * .05 + this.t * 2.4) * 3); c.lineTo(w.x + w.w, w.y + w.h); c.closePath(); c.fillStyle = 'rgba(38,140,178,.62)'; c.fill(); c.beginPath(); for (let x = w.x; x <= w.x + w.w; x += 20) c.lineTo(x, w.y + Math.sin(x * .05 + this.t * 2.4) * 3); c.lineWidth = 3.4; c.strokeStyle = '#e4fbff'; c.stroke(); for (const [a, b] of [[90, 30], [240, 52], [420, 26], [540, 58]]) line(c, 'rgba(228,251,255,.5)', 3, w.x + a + Math.sin(this.t + a) * 8, w.y + b, w.x + a + 40 + Math.sin(this.t + a) * 8, w.y + b); }
    this.pops = this.pops.filter(p => {
      p.t += dt; if (p.text) { if (p.t > .8) return false; c.globalAlpha = Math.min(1, (.8 - p.t) * 4); this.text(p.text, p.x, p.y - p.t * 55, p.big ? 25 : 18, p.col, INK); c.globalAlpha = 1; return true; } if (p.t > .42) return false; real.blast(c, p.x, p.y, p.t / .42, p.R); return true;
    });
    if (pic) { c.translate(cx, cy); real.wind(c, map, this.t, cx, cy, VW, VH); c.translate(-cx, -cy); }
    if (!view.demo) { this.hud(view, me, input, dt); if (!this.edit) this.talk(view, me, input, dt); }
  }

  /** Smoke and gas lie over the people in them. Whoever stands inside sees a little more than those outside. */
  haze(view, me, see) {
    for (const q of view.clouds) {
      const R = BOMBS[q.k].cloud.r; if (!see(q.x, q.y, R + 60)) continue; let puffs = this.puffs.get(q.id); if (!puffs) { if (this.puffs.size > 40) this.puffs.clear(); this.puffs.set(q.id, puffs = real.puffsOf(view.map, q.x, q.y, R, q.id % 97)); }
      const k = swell(q.k, q.left), near = me && !me.dead && Math.hypot(me.x - q.x, me.y - q.y) < R * k; real.haze(this.c, q.k, q.x, q.y, puffs, k, Math.min(1, q.left / 1.4) * (q.k === 'gas' ? .5 : near ? .42 : 1), this.t);
    }
  }
  /** Out for the rest of the round: the camera goes along with somebody who is still in, first of all from the own side. */
  watched(view, me, dt) {
    if (view.rule !== 'round' || !me.dead) { this.spy = null; this.out = 0; return null; } if ((this.out += dt) < 1.4) return null;
    const q = view.players.find(p => p.id === this.spy && !p.dead && (mates(p, me) || !view.players.some(o => !o.dead && mates(o, me)))) || view.players.find(p => !p.dead && mates(p, me)) || view.players.find(p => !p.dead); this.spy = q?.id ?? null; return q;
  }
  /** Paper kites far away in the sky. */
  kites(cx, drop) { const c = this.c; KITES.forEach((k, i) => { const x = ((i * 610 + this.t * 9 - cx * .35) % 2400 + 2400) % 2400 - 200, y = 70 + (i * 97) % 210 + Math.sin(this.t * .9 + i * 2) * 22 + drop * .16; c.save(); c.translate(x, y); c.beginPath(); c.moveTo(0, 18); c.quadraticCurveTo(-40, 120, -150, 260); c.lineWidth = 1.2; c.strokeStyle = 'rgba(42,16,48,.35)'; c.stroke(); c.rotate(Math.sin(this.t * 1.6 + i) * .25 + .3); poly(c, 0, -20, 17, 0, 0, 20, -17, 0); ink(c, k, 0); poly(c, 0, -20, 17, 0, 0, 0); ink(c, 'rgba(255,255,255,.35)', 0); poly(c, 0, 20, -6, 31, 6, 31); ink(c, '#fff3d6', 0); c.restore(); }); }

  text(s, x, y, size, fill, edge, align, max) { words(this.c, s, x, y, size, fill, edge, align, max); }
  /** Somebody waiting for help: on the back with the head a little up, and slowly pushing themselves along. */
  lying(p, wk, hurt) {
    const c = this.c, d = p.dir; c.save(); c.translate(p.x + d * 4, p.y + HH - 9); c.rotate(-d * (1.36 + Math.sin(this.t * 2.2 + p.x) * .02 + Math.sin(wk * 2.4) * .07)); c.translate(0, 9);
    real.drawPerson(c, dress(p), { aim: d < 0 ? Math.PI : 0, vx: 0, vy: 100, ground: true, t: this.t, dead: true, walk: 0, hurt, head: this.headOf(p.id) }); c.restore();
  }
  /** The sign that a mate needs help: two arrows up. The ring is the time that is left, or how far somebody has already helped. */
  lift(x, y, p, r = 11) {
    const c = this.c, up = p.up > .01, q = up ? p.up : p.down / DOWN, k = r * (up ? 1 : 1 + .1 * Math.sin(this.t * 9)); disc(c, x, y, k); c.fillStyle = up ? '#1f9d55' : '#e0442b'; c.fill(); c.lineWidth = r * .3; c.strokeStyle = 'rgba(42,16,48,.75)'; c.stroke();
    c.beginPath(); c.arc(x, y, k, -TAU / 4, -TAU / 4 + TAU * Math.min(1, q)); c.strokeStyle = up ? '#a8ff7a' : '#ffd23f'; c.stroke(); for (const o of [-.3, .2]) { c.beginPath(); c.moveTo(x - r * .42, y + r * (o + .32)); c.lineTo(x, y + r * (o - .1)); c.lineTo(x + r * .42, y + r * (o + .32)); c.lineWidth = r * .22; c.strokeStyle = '#fff'; c.stroke(); }
  }
  tag(p, me, mate) { const c = this.c, y = p.y - (p.down ? 20 : 66); if (p.down && mate && !me) this.lift(p.x, y - 36, p); if (S.names && p.team) { c.font = `800 14px ${FONT}`; const w = Math.min(112, c.measureText(p.name).width) + 14; rr(c, p.x - w / 2, y - 19, w, 18, 5); c.fillStyle = TEAM[p.team].col; c.fill(); if (me) { c.lineWidth = 2; c.strokeStyle = '#ffe14d'; c.stroke(); } this.text(p.name, p.x, y - 9, 14, me ? '#fff3a6' : '#fff', null, 'center', 112); } else if (S.names) this.text(p.name, p.x, y - 9, 16, me ? '#ffe14d' : '#fff', INK, 'center', 130); rr(c, p.x - 23, y + 1, 46, 7, 3.5); ink(c, INK, 0); if (p.hp > 0) { rr(c, p.x - 21.5, y + 2.5, 43 * Math.max(.09, p.hp / 100), 4, 2); ink(c, p.hp > 55 ? '#58d364' : p.hp > 25 ? '#ffc61a' : '#ff4a3d', 0); } else if (p.down) { rr(c, p.x - 21.5, y + 2.5, 43 * Math.max(.09, p.up > .01 ? p.up : p.down / DOWN), 4, 2); ink(c, p.up > .01 ? '#a8ff7a' : '#ff8a2a', 0); } }
  plate(x, y, w, h, fill = 'rgba(42,16,48,.72)', edge = '#ffd23f') { const c = this.c; rr(c, x, y, w, h, 9); c.fillStyle = fill; c.fill(); if (edge) { c.lineWidth = 2; c.strokeStyle = edge; c.stroke(); } }

  /** Short praise after a knock-out: head shots and quick runs. */
  cheer(head, word = 'আউট') { const near = this.t - (this.lastKo ?? -9) < 6; this.run = near ? this.run + 1 : 1; this.lastKo = this.t; const s = this.run > 1 ? [`দুইজন ${word}!`, `তিনজন ${word}!`, 'থামানো যাচ্ছে না!'][Math.min(3, this.run - 1) - 1] : head ? 'হেডশট!' : ''; if (s) this.praise = { s, t: 1.6 }; }
  /** Where the player is aiming on screen: the mouse, or a point ahead of the gun. */
  mouseAt(input, me) { if (!me) return null; if (input.mouse && !input.touch) return input.mouse; const p = this.toScreen(me.x + Math.cos(me.aim) * 190, me.y + GUN_Y + Math.sin(me.aim) * 190); return p; }

  /** Size of the screen in HUD units, its safe edges and pixels per unit. */
  get room() { const u = this.u; return { u, W: this.W / u, H: this.H / u, s: { l: this.safe.l / u + 10, r: this.safe.r / u + 10, t: this.safe.t / u + 8, b: this.safe.b / u + 10 } }; }

  hud(view, me, input, dt) {
    const c = this.c, D = this.dpr, { u, W, H, s } = this.room, edit = this.edit, touch = input.touch || !!edit; c.setTransform(D * u, 0, 0, D * u, 0, 0); input.buttons = [];
    if (edit) this.paper(W, H, edit);
    // arrows toward enemies outside the view
    if (me && !me.dead && !edit) for (const p of view.players) { if (p === me || p.dead || (!mates(p, me) && inSmoke(view, p))) continue; const q = this.toScreen(p.x, p.y), x = q.x / u, y = q.y / u; if (x > 0 && x < W && y > 0 && y < H) continue; const a = Math.atan2(y - H / 2, x - W / 2), k = Math.min((W / 2 - 26 - s.l) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 22) / Math.abs(Math.sin(a) || 1e-6)); c.save(); c.translate(W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k); c.globalAlpha = .85; if (p.down && mates(p, me)) { c.globalAlpha = 1; this.lift(0, 0, p, 13); this.text(p.name, 0, y > H / 2 ? -23 : 24, 12, '#fff', INK, 'center', 80); } else if (mates(p, me)) { disc(c, 0, 0, 6); ink(c, mark(p), 2.4, '#fff'); } else { c.rotate(a); poly(c, 11, 0, -7, -8, -3, 0, -7, 8); ink(c, mark(p), 2.4, '#fff3d6'); } c.restore(); c.globalAlpha = 1; }
    /** Draws one part of the screen around 0,0 at the place and size the player chose. see(a) sets how clear the next strokes are. */
    const part = (id, draw, tap, key) => {
      const p = place(id, W, H, s, u); if (p.off) return; const o = edit ? Math.max(.25, p.o) : p.o, see = a => { c.globalAlpha = a * o; };
      if (tap || key) input.buttons.push({ x: p.x * u, y: p.y * u, r: Math.min(p.w, p.h) / 2 * p.k * u, tap, key }); c.save(); c.translate(p.x, p.y); c.scale(p.k, p.k); see(1); draw(see, p); c.restore(); c.globalAlpha = 1; if (edit) this.outline(id, p, edit.id === id, W, H);
    };
    while (input.turns > 0) { input.turns--; if (me && !me.dead) { const all = KINDS.filter(k => me[BOMBS[k].key] > 0), i = all.indexOf(bombOf(me, input.kind)); if (all.length) input.kind = all[(i + 1) % all.length]; } }
    const held = me ? bombOf(me, input.kind) : 'grenade', have = me ? me[BOMBS[held].key] || 0 : 0;
    if (me) {
      part('hp', see => {
        this.plate(-88, -28, 176, 56); c.save(); rr(c, -83, -23, 46, 46, 8); c.fillStyle = '#ffe0a8'; c.fill(); c.clip(); c.translate(-83, -23); if (!stands(me)) see(.45); real.drawPortrait(c, dress(me), 46, this.headOf(me.id)); c.restore();
        const v = me.down ? me.down / DOWN : me.hp / 100; rr(c, -30, -18, 110, 14, 7); c.fillStyle = 'rgba(255,255,255,.2)'; c.fill(); if (v > .02) { rr(c, -30, -18, Math.max(14, 110 * v), 14, 7); c.fillStyle = me.down ? '#ff8a2a' : me.hp > 55 ? '#58d364' : me.hp > 25 ? '#ffc61a' : '#ff4a3d'; c.fill(); }
        if (me.off) for (const [k, x, y] of [[me.off, -4, 9], [me.gun, -14, 16]]) { c.save(); c.translate(x, y); real.gun(c, k, 26); c.restore(); } else { c.save(); c.translate(-10, 13); real.gun(c, me.gun, 38); c.restore(); } this.text('∞', 21, 13, 19, '#ffe14d', null); c.save(); c.translate(54, 13); c.scale(.68, .68); real.boma(c, 0, held); c.restore(); this.text(bn(have), 72, 14, 15, '#fff', null);
      });
      part('map', () => this.radar(view, me));
    }
    const sec = Math.max(0, Math.ceil(view.left / 60)), hot = sec <= 10; part('time', () => { this.plate(-44, -15, 88, 30, hot ? '#c4173f' : undefined); this.text(bn(Math.floor(sec / 60)) + ':' + bn(String(sec % 60).padStart(2, '0')), 0, 2, 21, '#fff'); if (view.rule) this.sides(view, me); });
    if (hot && sec !== this.lastSec && sec > 0) play('beep'); this.lastSec = sec;
    const round = () => { disc(c, 0, 0, 15); c.fillStyle = 'rgba(42,16,48,.72)'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#ffd23f'; c.stroke(); };
    part('exit', () => { round(); line(c, '#fff', 2.6, -5, -5, 5, 5); line(c, '#fff', 2.6, 5, -5, -5, 5); }, () => view.leave?.());
    part('gear', () => { round(); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); c.lineTo(Math.cos(a) * 8.6, Math.sin(a) * 8.6); } c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); disc(c, 0, 0, 4.6); c.lineWidth = 2.6; c.stroke(); }, () => view.setup?.());
    { const n = input.buttons.length; part('say', see => { see(input.menu > 0 ? 1 : .85); disc(c, 0, 0, 19); c.fillStyle = 'rgba(42,16,48,.72)'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = this.nope > 0 ? '#ff5a4a' : '#ffd23f'; c.stroke(); this.balloon(0, -1.5, 22, 15, 5, 0, 13); c.fillStyle = '#fff'; c.fill(); for (const x of [-5.5, 0, 5.5]) { disc(c, x, -1.5, 1.7); c.fillStyle = INK; c.fill(); } }, () => {}); if (input.buttons.length > n) input.buttons.at(-1).menu = true; }
    const top = [...view.players].sort((a, b) => b.score - a.score || a.falls - b.falls), show = top.slice(0, 4); if (me && !show.includes(me)) show[3] = me;
    part('score', () => show.forEach((p, i) => { const y = -39 + i * 20; rr(c, -59, y, 118, 18, 5); c.fillStyle = p === me ? 'rgba(255,210,63,.92)' : 'rgba(42,16,48,.6)'; c.fill(); disc(c, -49, y + 9, 4.5); ink(c, mark(p), 1.4, '#fff3d6'); this.text(p.name, -40, y + 10, 12.5, p === me ? INK : '#fff', null, 'left', 70); this.text(bn(p.score), 52, y + 10, 13.5, p === me ? INK : '#ffe14d', null, 'right'); }));
    this.feed = this.feed.filter(f => (f.t += dt) < 4.5); const news = edit ? view.players.slice(0, 2).map((b, i) => ({ a: view.players[i + 1] || null, b, k: i ? 'ak' : 'shotgun', t: 0 })) : this.feed;
    part('feed', see => news.forEach((f, i) => { const y = -31 + i * 21, x = 85; see(Math.min(1, (4.5 - f.t) * 2)); c.font = `800 12px ${FONT}`; if (f.say !== undefined) { const s = SAYS[f.say].s, ws = c.measureText(s).width, wn = Math.min(62, c.measureText(f.b.name).width); rr(c, x - wn - ws - 22, y - 9, wn + ws + 22, 19, 5); c.fillStyle = 'rgba(42,16,48,.6)'; c.fill(); this.text(f.b.name, x - ws - 14, y + 1, 12, f.b.team ? TEAM[f.b.team].pale : '#fff', null, 'right', 62); this.text(s, x - 8, y + 1, 12, '#ffe14d', null, 'right'); return; } const wb = Math.min(62, c.measureText(f.b.name).width), wa = f.a ? Math.min(62, c.measureText(f.a.name).width) : 0; rr(c, x - wb - wa - 58, y - 9, wb + wa + 58, 19, 5); c.fillStyle = 'rgba(42,16,48,.6)'; c.fill(); if (f.a) this.text(f.a.name, x - wb - 50, y + 1, 12, f.a.id === view.me ? '#ffe14d' : f.a.team ? TEAM[f.a.team].pale : '#fff', null, 'right', 62); this.text(f.b.name, x - 8, y + 1, 12, f.b.id === view.me ? '#ff8f85' : f.b.team ? TEAM[f.b.team].pale : '#fff', null, 'right', 62); c.save(); c.translate(x - wb - 28, y + 1); if (BOMBS[f.k]) { c.scale(.7, .7); real.boma(c, 0, f.k); } else real.gun(c, f.k, 30); c.restore(); if (f.head) { disc(c, x - wb - 28, y - 7, 3.4); c.fillStyle = '#ffb01f'; c.fill(); } }));
    if (view.count > 0) { const n = Math.ceil(view.count); this.text(bn(n), W / 2, H * .42, 90 + 50 * (view.count % 1), '#ffd23f', INK); if (n !== this.lastN) play('beep'); this.lastN = n; }
    else if (this.lastN) { this.lastN = 0; this.goT = .9; play('go'); } if (this.goT > 0) { this.goT -= dt; this.text('শুরু!', W / 2, H * .42, 84, '#ffd23f', INK); }
    const away = me?.dead && view.rule === 'round' && !(view.rest > 0); if (me?.dead && !(view.rest > 0) && !(away && this.spy)) { this.text(this.killer ? `${this.killer} আপনাকে আউট করেছে!` : 'নিজেই নিজেকে আউট!', W / 2, H * .36, 25, '#fff', INK, 'center', W * .8); this.text(view.rule === 'round' ? 'পরের রাউন্ডে ফিরবেন' : 'ফিরছেন ' + bn(Math.max(1, Math.ceil(me.dead))), W / 2, H * .36 + 32, 20, '#ffd23f', INK); }
    if (away && this.spy) { const q = view.players.find(p => p.id === this.spy); this.text(`পরের রাউন্ডে ফিরবেন। দেখছেন: ${q?.name || ''}`, W / 2, H * .22, 18, '#fff', INK, 'center', W * .7); }
    if (view.rest > 0 && !edit) { const t = view.last, end = Math.max(...view.wins) >= WINS; this.text(t ? `রাউন্ড জিতেছে ${TEAM[t].bn}!` : 'এই রাউন্ডে কেউ জেতেনি!', W / 2, H * .36, 32, t ? TEAM[t].pale : '#fff', INK, 'center', W * .8); this.text(`${bn(view.wins[1])} - ${bn(view.wins[2])}`, W / 2, H * .36 + 40, 34, '#ffd23f', INK); this.text(end ? 'খেলা শেষ!' : 'পরের রাউন্ড ' + bn(Math.max(1, Math.ceil(view.rest))), W / 2, H * .36 + 72, 18, '#fff', INK); }
    if (me && !me.dead && !edit && view.rule && !(view.rest > 0)) this.aid(view, me, W, H, touch);
    if (this.mark > 0) { const q = 9 + (this.mark > 1 ? 4 : 0), m = this.mouseAt(input, me); this.mark -= dt * 6; if (m) { c.globalAlpha = Math.min(1, this.mark * 2); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line(c, this.mark > 1 ? '#ffb01f' : '#fff', 2.6, m.x / u + a * 4, m.y / u + b * 4, m.x / u + a * q, m.y / u + b * q); c.globalAlpha = 1; } }
    if (this.praise?.t > 0) { this.praise.t -= dt; const q = Math.min(1, this.praise.t * 3); c.globalAlpha = q; this.text(this.praise.s, W / 2, H * .24 - Math.max(0, 1.6 - this.praise.t) * 8, 27, '#ffd23f', INK, 'center', W * .7); c.globalAlpha = 1; }
    if (view.note) this.text(view.note, W / 2, H * .2, 18, '#fff', INK, 'center', W * .8);
    // aim: a crosshair (in another colour when a shot would reach somebody), and dark edges with a finer cross while looking through the scope
    const zoomed = input.scope && me && stands(me) && zoomOf(me) > 1, m = me && stands(me) && !edit && !(view.count > 0) ? this.mouseAt(input, me) : null;
    if (m) { const x = m.x / u, y = m.y / u, n = S.hairk, lock = lineUp(view.map, view.players, me, me.gun, me.aim, view.clouds) !== null, g = zoomed ? 5 : 8 * n, L = zoomed ? 22 : 7 * n; c.globalAlpha = .85; for (const [w, col] of [[3.4 * n, 'rgba(20,10,20,.55)'], [1.5 * n, lock || (zoomed && !S.hair) ? S.hair === 4 ? '#ffe14d' : '#ff5a4a' : HAIR[S.hair]]]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(c, col, w, x + a * g, y + b * g, x + a * (g + L), y + b * (g + L)); if (zoomed) { disc(c, x, y, 1.7); c.fillStyle = '#ff5a4a'; c.fill(); disc(c, x, y, 27); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke(); } c.globalAlpha = 1; }
    if (zoomed) { const g = c.createRadialGradient(W / 2, H / 2, H * .5, W / 2, H / 2, W * .62); g.addColorStop(0, 'rgba(10,6,12,0)'); g.addColorStop(1, 'rgba(10,6,12,.5)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    // controls
    if (!touch) return; const mid = id => { const p = place(id, W, H, s, u); return { x: p.x * u, y: p.y * u, r: p.w / 2 * p.k * u, o: p.o }; }; input.homes = { left: mid('move'), right: mid('fire') };
    // the small buttons fade while the player stands behind them
    const spot = me && this.toScreen(me.x, me.y), veil = id => { const p = place(id, W, H, s, u); return spot && !edit && Math.hypot(spot.x / u - p.x, spot.y / u - p.y) < 60 + p.w * p.k / 2 ? .45 : 1; };
    if (me) {
      const small = (id, on, tap, draw) => part(id, (see, p) => { see((on || edit ? .92 : .38) * veil(id)); disc(c, 0, 0, p.w / 2); c.fillStyle = 'rgba(42,16,48,.72)'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#fff3d6'; c.stroke(); draw(); }, tap);
      small('scope', zoomOf(me) > 1 && !me.down, () => { input.scope = !input.scope; }, () => { const q = input.scope ? '#ffd23f' : '#fff'; disc(c, 0, 0, 9); c.lineWidth = 2; c.strokeStyle = q; c.stroke(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(c, q, 2, a * 4, b * 4, a * 13, b * 13); });
      small('swap', !!me.alt && !me.down, () => { input.swaps++; }, () => { if (!me.altoff) return real.gun(c, me.alt || 'pistol', 32); for (const [k, x, y] of [[me.altoff, 4, -6], [me.alt, -4, 6]]) { c.save(); c.translate(x, y); real.gun(c, k, 25); c.restore(); } });
      // only there while there is something to take, or while two small guns can be held together or apart
      const deal = edit ? { k: 'ak', take: true, both: true } : this.deal, pair = !stands(me) || view.count > 0 ? 0 : canPair(me), offer = (id, r, col, tap, draw, label) => part(id, see => { see(.96 * veil(id)); disc(c, 0, 0, r); c.fillStyle = 'rgba(42,16,48,.86)'; c.fill(); c.lineWidth = 3.4; c.strokeStyle = col; c.stroke(); c.save(); c.translate(0, -5); draw(); c.restore(); this.text(label, 0, r - 11.5, r * .42, col, null, 'center', r * 1.45); }, tap);
      if (me.down && !edit && view.rule !== 'round' && !helperOf(view.map, view.players, me)) offer('take', 26, '#fff3d6', () => { input.takes++; }, () => { line(c, '#fff', 4, -7, -7, 7, 7); line(c, '#fff', 4, 7, -7, -7, 7); }, 'ছাড়ুন');
      if (deal?.take) offer('take', 26, '#ffd23f', () => { input.takes++; }, () => real.gun(c, deal.k, 40), 'নিন');
      if (deal?.both || pair) { const k = deal?.both ? edit ? 'uzi' : deal.k : me.off || me.alt, down = !deal?.both && pair < 0; offer('both', 24, down ? '#fff3d6' : '#5dff7a', () => { input.boths++; }, () => { if (down) return real.gun(c, me.gun, 30); for (const [g, x, y] of [[k, 4, -5], [edit ? 'pistol' : me.gun, -4, 4]]) { c.save(); c.translate(x, y); real.gun(c, g, 26); c.restore(); } }, down ? 'এক হাতে' : 'দুই হাতে'); }
    }
    part('bomb', see => { see((have && !me?.down ? .95 : .4) * veil('bomb')); disc(c, 0, 0, 25); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff3d6'; c.stroke(); c.translate(0, 1); c.scale(1.25, 1.25); real.boma(c, 0, held); c.scale(.8, .8); disc(c, 15, 15, 8.5); c.fillStyle = INK; c.fill(); this.text(bn(have), 15, 16, 12.5, '#fff', null); }, () => input.bombs++);
    if (me) { const all = KINDS.filter(k => me[BOMBS[k].key] > 0), next = all[(all.indexOf(held) + 1) % (all.length || 1)] || 'smoke', on = all.length > 1 || !!edit; part('kind', see => { see((on ? .92 : .3) * veil('kind')); disc(c, 0, 0, 18); c.fillStyle = 'rgba(42,16,48,.72)'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#ffd23f'; c.stroke(); c.save(); c.scale(.72, .72); real.boma(c, 0, edit ? 'smoke' : next); c.restore(); }, () => { input.turns++; }); }
    /** A button that works for as long as it is held. */
    const press = (id, col, r, draw, lit = !!input.held[id]) => part(id, see => { see((lit ? 1 : .88) * veil(id)); disc(c, 0, 0, r); c.fillStyle = col; c.fill(); if (lit) { c.fillStyle = 'rgba(255,255,255,.3)'; c.fill(); } c.lineWidth = 3; c.strokeStyle = lit ? '#ffd23f' : '#fff3d6'; c.stroke(); draw(); }, null, id);
    press('fly', '#17a398', 29.5, () => { for (const y of [-7, 4]) { c.beginPath(); c.moveTo(-10, y + 5); c.lineTo(0, y - 5); c.lineTo(10, y + 5); c.lineWidth = 4.6; c.strokeStyle = '#fff3d6'; c.stroke(); } poly(c, -5, 14, 0, 22, 5, 14); c.fillStyle = '#ffd23f'; c.fill(); }, S.tapfly ? input.engine : !!input.held.fly);
    const shell = k => () => { c.save(); c.scale(k, k); c.rotate(Math.PI / 4); for (const x of [-8, 0, 8]) { c.beginPath(); c.moveTo(x - 3, 11); c.lineTo(x - 3, -5); c.quadraticCurveTo(x - 3, -11, x, -14); c.quadraticCurveTo(x + 3, -11, x + 3, -5); c.lineTo(x + 3, 11); c.closePath(); c.fillStyle = '#fff3d6'; c.fill(); c.fillStyle = '#ffd23f'; c.fillRect(x - 3, 3, 6, 8); } c.restore(); };
    press('shoot', '#e01e62', 37.5, shell(1.35)); press('shoot2', '#e01e62', 27.5, shell(1));
    const knob = (c1, x, y, k) => { disc(c, x, y, 24 * k); c.fillStyle = c1; c.fill(); c.strokeStyle = '#fff3d6'; c.lineWidth = 3; c.stroke(); };
    const stick = (id, st, icon) => {
      const h = input.homes[icon ? 'right' : 'left'], x = (st ? st.ox : h.x) / u, y = (st ? st.oy : h.y) / u, r = h.r / u, k = r * u / 58, draw = see => {
        see(st ? .85 : .5); disc(c, x, y, r); c.fillStyle = 'rgba(42,16,48,.35)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff3d6'; c.stroke(); let dx = 0, dy = 0; if (st) { dx = st.x / u - x; dy = st.y / u - y; const d = Math.hypot(dx, dy); if (d > r) { dx *= r / d; dy *= r / d; } }
        knob(icon ? '#e01e62' : '#17a398', x + dx, y + dy, k); c.translate(x + dx, y + dy); c.scale(k, k); if (icon && me) real.gun(c, me.gun, 38); else for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); poly(c, 17, 0, 10, -5, 10, 5); c.fillStyle = '#fff3d6'; c.fill(); }
      };
      part(id, (see, p) => { c.scale(1 / p.k, 1 / p.k); c.translate(-p.x, -p.y); draw(see); });
    };
    stick('move', edit ? null : input.left, 0); stick('fire', edit ? null : input.right, 1);
  }

  /** Outline of a speech balloon around x, y. Its tip points down to `tip` below the middle, tx beside it. */
  balloon(x, y, w, h, r, tx, tip) { const c = this.c, l = x - w / 2, t = y - h / 2, b = t + h, m = Math.max(l + r + 6, Math.min(l + w - r - 6, x + tx)); c.beginPath(); c.moveTo(l + r, t); c.arcTo(l + w, t, l + w, b, r); c.arcTo(l + w, b, l, b, r); c.lineTo(m + 5, b); c.lineTo(x + tx, y + tip); c.lineTo(m - 5, b); c.arcTo(l, b, l, t, r); c.arcTo(l, t, l + w, t, r); c.closePath(); }
  /** The height closest to y where something of w by h at x does not lie on a button. */
  gap(x, y, w, h, W, H, s, u) {
    const all = Object.keys(PARTS).filter(id => !['feed', 'take', 'both'].includes(id)).map(id => place(id, W, H, s, u)).filter(p => !p.off); let best = y, low = Infinity;
    for (let Y = s.t + h / 2; Y <= H - s.b - h / 2; Y += 6) { let bad = Math.abs(Y - y) / H; for (const p of all) { const a = (w + p.w * p.k) / 2 - Math.abs(x - p.x), b = (h + p.h * p.k) / 2 - Math.abs(Y - p.y); if (a > 0 && b > 0) bad += .3 + a * b / (w * h) * 3; } if (bad < low) { low = bad; best = Y; } } return best;
  }
  /** What people say: a balloon over the head, or at the edge of the screen with the name when they are out of sight. On top of it the open list. */
  talk(view, me, input, dt) {
    const c = this.c, D = this.dpr, { u, W, H, s } = this.room; c.setTransform(D * u, 0, 0, D * u, 0, 0); this.nope = Math.max(0, this.nope - dt);
    for (const [id, q] of this.said) {
      const p = view.players.find(p => p.id === id); if ((q.t += dt) > STAY || !p) { this.said.delete(id); continue; } if (p.dead || (me && p !== me && !mates(p, me) && inSmoke(view, p))) continue;
      const { s: word, word: isWord } = SAYS[q.n], size = isWord ? 17 : 27, col = p.team ? TEAM[p.team].col : INK; c.font = `800 ${size}px ${FONT}`; const w = c.measureText(word).width + 18, h = isWord ? 29 : 37, pop = q.t < .1 ? .4 + q.t * 7.5 : 1 + .15 * Math.max(0, 1 - (q.t - .1) * 8), at = this.toScreen(p.x, p.y + (this.look.get(id)?.up || 0) - (!p.down ? 92 : p === me ? 46 : 78)), x = at.x / u, y = at.y / u, foot = y + 92 * this.zoom / u;
      c.globalAlpha = Math.min(1, (STAY - q.t) * 4); c.save();
      if (x > -20 && x < W + 20 && foot > -10 && y < H + 10) { const X = Math.max(s.l + w / 2, Math.min(W - s.r - w / 2, x)), Y = Math.max(s.t + h / 2, y - 7 - h / 2); c.translate(x, y); c.scale(pop, pop); c.translate(-x, -y); this.balloon(X, Y, w, h, 10, Math.max(-w / 2, Math.min(w / 2, x - X)), h / 2 + 8); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = col; c.stroke(); this.text(word, X, Y + 1.5, size, INK, null); }
      else {
        const a = Math.atan2(foot - H / 2, x - W / 2), C = Math.cos(a), Z = Math.sin(a), k = Math.min((W / 2 - 16 - Math.max(s.l, s.r) - w / 2) / Math.abs(C || 1e-6), (H / 2 - 30 - h / 2) / Math.abs(Z || 1e-6)), reach = Math.min((w / 2 + 11) / Math.abs(C || 1e-6), (h / 2 + (Z < 0 ? 11 : 27)) / Math.abs(Z || 1e-6)), X = W / 2 + C * k, to = input.touch ? this.gap(X, H / 2 + Z * k, w + 26, h + 24, W, H, s, u) : H / 2 + Z * k; q.y = q.y === undefined ? to : q.y + (to - q.y) * Math.min(1, dt * 8); c.translate(X, q.y); c.scale(pop, pop);
        rr(c, -w / 2, -h / 2, w, h, 10); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = col; c.stroke(); this.text(word, 0, 1.5, size, INK, null); this.text(p.name, 0, h / 2 + 10, 12.5, '#fff', INK, 'center', 90); c.translate(C * reach, Z * reach); c.rotate(a); poly(c, 7, 0, -5, -7, -5, 7); ink(c, mark(p), 2, '#fff');
      }
      c.restore(); c.globalAlpha = 1;
    }
    if (!(input.menu > 0)) return; if (input.slide === null) input.menu -= dt;
    // the list opens beside its button, towards the middle of the screen
    const o = place('say', W, H, s, u), r = o.off ? 0 : o.w * o.k / 2, wide = 290, high = 96, side = o.x < W / 2 ? 1 : -1, put = (v, m, a, b) => Math.max(a + m / 2, Math.min(b - m / 2, v)); let x = put(o.x + side * (r + 8 + wide / 2), wide, s.l, W - s.r), y = put(o.y, high, s.t, H - s.b); if (Math.abs(x - o.x) < wide / 2 + r) y = put(o.y + (o.y < H / 2 ? 1 : -1) * (r + 8 + high / 2), high, s.t, H - s.b);
    const add = (x, y, w, h, z, tap) => input.buttons.push({ x: x * u, y: y * u, w: w * u, h: h * u, z, tap }); this.plate(x - wide / 2, y - high / 2, wide, high, 'rgba(42,16,48,.88)'); add(x, y, wide, high, 1, () => {});
    const words = SAYS.map((q, n) => ({ ...q, n })), row = (list, y, h, fill) => { const w = (wide - 12 - (list.length - 1) * 5) / list.length; list.forEach((q, i) => { const X = x - wide / 2 + 6 + w / 2 + i * (w + 5); rr(c, X - w / 2, y - h / 2, w, h, 8); c.fillStyle = fill; c.fill(); this.text(q.s, X, y + 1.5, q.word ? 16 : 25, INK, null, 'center', w - 8); if (!input.touch) this.text(bn(q.n + 1), X - w / 2 + 7, y - h / 2 + 8, 10, '#7a5a80', null); add(X, y, w, h, 2, () => input.say(q.n)); }); };
    row(words.filter(q => q.word), y - 23, 38, '#ffd23f'); row(words.filter(q => !q.word), y + 21, 42, '#fff3d6');
  }

  /** Editor: the scene goes dark behind a fine grid, with a line where the moved part is level with another one. */
  paper(W, H, edit) {
    const c = this.c; c.fillStyle = 'rgba(24,9,29,.62)'; c.fillRect(0, 0, W, H); c.lineWidth = 1; c.beginPath(); for (let x = W / 2 % 25; x < W; x += 25) { c.moveTo(x, 0); c.lineTo(x, H); } for (let y = H / 2 % 25; y < H; y += 25) { c.moveTo(0, y); c.lineTo(W, y); } c.strokeStyle = 'rgba(255,243,214,.09)'; c.stroke();
    line(c, 'rgba(255,243,214,.22)', 1, W / 2, 0, W / 2, H); line(c, 'rgba(255,243,214,.22)', 1, 0, H / 2, W, H / 2); if (edit.gx != null) line(c, '#5dff7a', 1.4, edit.gx, 0, edit.gx, H); if (edit.gy != null) line(c, '#5dff7a', 1.4, 0, edit.gy, W, edit.gy);
  }
  /** Editor: the outline of a part; the chosen one has a corner to pull. */
  outline(id, p, on, W, H) {
    const c = this.c, w = p.w * p.k + 6, h = p.h * p.k + 6; if (PARTS[id].round && !on) disc(c, p.x, p.y, w / 2); else rr(c, p.x - w / 2, p.y - h / 2, w, h, 7); if (on) { c.fillStyle = 'rgba(255,210,63,.14)'; c.fill(); } c.lineWidth = on ? 2.4 : 1.2; c.strokeStyle = on ? '#ffd23f' : 'rgba(255,255,255,.5)'; c.stroke(); if (!on) return;
    const [x, y] = corner(p, W, H), a = (x > p.x) === (y > p.y) ? Math.PI / 4 : -Math.PI / 4; disc(c, x, y, 10); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); c.save(); c.translate(x, y); c.rotate(a); line(c, INK, 2, -5, 0, 5, 0); line(c, INK, 2, -2.5, -2.5, -5, 0, -2.5, 2.5); line(c, INK, 2, 2.5, -2.5, 5, 0, 2.5, 2.5); c.restore();
  }

  /** What somebody on the ground can expect, and what whoever helps them is doing. */
  aid(view, me, W, H, touch) {
    const c = this.c, y = H * .2, bar = (v, col) => { rr(c, W / 2 - 80, y + 38, 160, 9, 4.5); ink(c, 'rgba(42,16,48,.75)', 0); rr(c, W / 2 - 78, y + 40, Math.max(5, 156 * Math.min(1, v)), 5, 2.5); ink(c, col, 0); };
    if (!me.down) { const o = view.players.find(o => o.down && helperOf(view.map, view.players, o)?.id === me.id); if (!o) return; this.praise = null; this.text(`তুলছেন: ${o.name}`, W / 2, y, 24, '#fff', INK, 'center', W * .7); this.text('পাশেই থাকুন', W / 2, y + 24, 15, '#c9ffb0', INK); return bar(o.up, '#a8ff7a'); }
    const h = helperOf(view.map, view.players, me); this.text(h ? `${h.name} আপনাকে তুলছে` : 'আপনি পড়ে গেছেন!', W / 2, y, 25, '#fff', INK, 'center', W * .7); this.text(h ? 'আরেকটু!' : 'বন্ধু পাশে এসে দাঁড়ালে আবার উঠবেন', W / 2, y + 24, 15, h ? '#c9ffb0' : '#ffd23f', INK, 'center', W * .8); bar(h ? me.up : me.down / DOWN, h ? '#a8ff7a' : '#ff8a2a');
    if (!h && !touch && view.rule !== 'round') this.text('R: ছাড়ুন', W / 2, y + 60, 13, '#fff', INK);
  }
  /** Points of the two sides beside the clock, the own side with a yellow edge, and who is still in during a round. */
  sides(view, me) {
    const c = this.c; for (const t of [1, 2]) { const s = t === 1 ? -1 : 1, x = s * 68; rr(c, x - 21, -15, 42, 30, 9); c.fillStyle = TEAM[t].col; c.fill(); c.lineWidth = 2.4; c.strokeStyle = me?.team === t ? '#ffe14d' : 'rgba(255,255,255,.55)'; c.stroke(); this.text(bn(view.wins[t]), x, 2, 21, '#fff'); if (view.rule === 'round') view.players.filter(p => p.team === t).forEach((p, i) => { disc(c, s * (52 + i * 11), 22, 3.6); ink(c, p.dead ? 'rgba(42,16,48,.6)' : p.down ? '#ff8a2a' : TEAM[t].glow, 1.4, '#fff'); }); }
    if (view.rule === 'first') this.text(`আগে ${bn(OUTS)} আউট`, 0, 25, 12, '#fff', INK);
  }
  /** The whole map in small, with everybody on it. */
  radar(view, me) {
    const c = this.c, map = view.map, w = 126, h = 62, k = Math.min((w - 8) / map.w, (h - 8) / map.h), x0 = -map.w * k / 2, y0 = -map.h * k / 2; this.plate(-w / 2, -h / 2, w, h, 'rgba(42,16,48,.62)', 'rgba(255,210,63,.8)');
    if (this.mini?.id !== map.id) { const q = document.createElement('canvas'), z = 3; q.id = map.id; q.width = Math.ceil(map.w * k * z); q.height = Math.ceil(map.h * k * z); const g = q.getContext('2d'); g.scale(k * z, k * z); for (const s of map.solids) { g.fillStyle = s.one ? '#d9b27a' : '#b9a58c'; g.fillRect(s.x, s.y, s.w, Math.max(s.h, 30)); } g.fillStyle = 'rgba(80,190,230,.8)'; for (const s of map.water) g.fillRect(s.x, s.y, s.w, s.h); this.mini = q; }
    c.drawImage(this.mini, x0, y0, map.w * k, map.h * k); const dot = (p, r) => { disc(c, x0 + p.x * k, y0 + Math.max(0, p.y) * k, r); ink(c, p === me ? '#ffe14d' : mark(p), 1.2, p === me ? '#fff' : INK); };
    for (const q of view.clouds || []) { disc(c, x0 + q.x * k, y0 + Math.max(0, q.y) * k, BOMBS[q.k].cloud.r * k); c.fillStyle = q.k === 'gas' ? 'rgba(170,220,60,.6)' : 'rgba(235,235,235,.6)'; c.fill(); } for (const p of view.players) if (p !== me && !p.dead && (mates(p, me) || !inSmoke(view, p))) { if (mates(p, me) && (p.down || SAYS[this.said.get(p.id)?.n]?.call)) { disc(c, x0 + p.x * k, y0 + Math.max(0, p.y) * k, 4.5 + 1.5 * Math.sin(this.t * 9)); c.lineWidth = 1.6; c.strokeStyle = '#ff8a2a'; c.stroke(); } dot(p, 2.7); } if (!me.dead) dot(me, 3.4);
  }
}
