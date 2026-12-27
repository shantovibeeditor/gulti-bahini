// Draws one frame: sky, distance, level, players, effects and the on-screen controls.
import { INK, TAU, CHARS, rr, poly, disc, ink, line, words } from './art.js';
import * as real from './real.js';
import { paintLevel, paintFar, SKY } from './scenery.js';
import { play, jetSound } from './audio.js';
import { STICK } from './input.js';
import { WEAPONS, GUN_Y } from './sim.js';

const FONT = '"Baloo Da 2", sans-serif', VIEW = 470;
export const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const cache = new Map(), PLAIN = new Map([['far', []]]);
function art(map) { const w = real.world(map.id); if (w) { cache.clear(); return w; } if (!SKY[map.id]) return PLAIN; if (cache.get('id') !== map.id) { cache.clear(); cache.set('id', map.id); cache.set('level', paintLevel(map, 1.25)); cache.set('far', paintFar(map)); } return cache; }

/** Moves v[0] towards `to` like a soft spring: starts gently and stops gently. v[1] is its speed, T roughly the time it takes. */
function ease(v, to, T, dt) { const w = 2 / T, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = v[0] - to, q = (v[1] + w * d) * dt; v[1] = (v[1] - w * q) * e; v[0] = to + (d + q) * e; return v[0]; }

export class Renderer {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d', { alpha: false }); this.cam = { x: 1400, y: 700 }; this.mid = { x: 1400, y: 700 }; this.vh = VIEW; this.flash = new Map(); this.bits = []; this.dolls = []; this.pops = []; this.feed = []; this.look = new Map(); this.leadX = [0, 0]; this.leadY = [0, 0]; this.view = [VIEW, 0]; this.walk = new Map(); this.kick = new Map(); this.ouch = new Map(); this.t = 0; this.shake = 0; this.q = 2; this.slow = 0; this.safe = { l: 0, r: 0, t: 0, b: 0 }; this.resize(); }

  /** The stage is always landscape. In portrait the canvas is turned, so rotation lock on the phone does not matter. */
  resize() {
    const w = innerWidth, h = innerHeight, turned = h > w && this.playing; this.turned = turned; this.W = turned ? h : w; this.H = turned ? w : h; this.dpr = Math.min(devicePixelRatio || 1, this.q);
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr); Object.assign(this.cv.style, { width: this.W + 'px', height: this.H + 'px', transformOrigin: '0 0', transform: turned ? `translateX(${w}px) rotate(90deg)` : 'none' });
    const p = document.getElementById('safe'); if (p) { const s = getComputedStyle(p), g = n => parseFloat(s[n]) || 0; const [t, r, b, l] = [g('paddingTop'), g('paddingRight'), g('paddingBottom'), g('paddingLeft')]; this.safe = turned ? { l: t, t: r, r: b, b: l } : { l, r, t, b }; }
    this.zoom = this.H / this.vh; this.u = Math.max(.8, Math.min(1.5, this.H / 400));
  }
  /** Photo head of a player, or null. main.js points this at the current game. */
  headOf() { return null; }
  toStage(x, y) { return this.turned ? [y, innerWidth - x, this.W, this.H] : [x, y, this.W, this.H]; }
  toScreen(x, y) { return { x: (x - this.cam.x) * this.zoom, y: (y - this.cam.y) * this.zoom }; }
  reset() { this.bits = []; this.dolls = []; this.pops = []; this.feed = []; this.look.clear(); this.snap = true; }

  bit(o) { if (this.bits.length < 260) this.bits.push({ life: .5, max: o.life || .5, g: 0, r: 4, vx: 0, vy: 0, rot: 0, vr: 0, ...o }); }
  burst(x, y, n, speed, make) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = speed * (.3 + Math.random() * .7); this.bit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ...make(i) }); } }

  events(list, view) {
    const me = view.players.find(p => p.id === view.me), ear = me && !view.demo ? me : null, by = id => view.players.find(p => p.id === id);
    const vol = (x, y) => view.demo ? 0 : ear ? Math.max(0, 1 - Math.hypot(x - ear.x, y - ear.y) / 1100) : .5;
    for (const e of list) {
      const [n, a, b] = e;
      if (n === 'shot') {
        const [, , , x, y, an] = e, r = an / 100, big = b === 'shotgun' || b === 'sniper' || b === 'rocket', back = Math.cos(r) < 0 ? 1 : -1; play(b, vol(x, y) * (a === view.me ? 1 : .55)); this.kick.set(a, big ? 1.6 : 1); this.flash.set(a, 1); if (a === view.me && !view.demo) { if (big) this.shake = Math.min(3, this.shake + 2.2); }
        this.burst(x, y, big ? 6 : 2, 60, () => ({ vx: Math.cos(r) * 90 + Math.random() * 50 - 25, vy: Math.sin(r) * 90 + Math.random() * 50 - 25, life: big ? .5 : .28, r: big ? 9 : 5, g: -40, col: '#d9d4cc', puff: 1 }));
        if (b !== 'rocket') this.bit({ x: x - Math.cos(r) * 24, y: y - Math.sin(r) * 24 - 3, vx: back * (70 + Math.random() * 60), vy: -150 - Math.random() * 90, life: .55, r: b === 'shotgun' ? 2.6 : 1.7, g: 900, vr: 22, col: b === 'shotgun' ? '#c23a2a' : '#e3b04b', stick: 1 });
      }
      else if (n === 'toss') { const p = by(a); if (p) play('toss', vol(p.x, p.y)); }
      else if (n === 'load') { const p = by(a); if (p) play('load', vol(p.x, p.y) * (a === view.me ? 1 : .35)); }
      else if (n === 'pop') { const [, , x, y] = e; this.burst(x, y, a === 'shotgun' ? 1 : 3, 190, () => ({ life: .22, r: 1.3, g: 500, col: '#ffdf9a' })); this.bit({ x, y, vy: -18, life: .4, r: 7, col: '#cdbb9d', puff: 1 }); }
      else if (n === 'boom') {
        const [, , x, y] = e; play('boom', vol(x, y)); this.shake = Math.min(8, this.shake + 8 * vol(x, y)); this.pops.push({ x, y, t: 0, R: a === 'rocket' ? 105 : 120 });
        this.burst(x, y, 14, 120, i => ({ life: .8 + Math.random() * .7, r: 24 + Math.random() * 16, g: -90, col: i % 3 ? '#6d655e' : '#3c3836', puff: 1 }));
        this.burst(x, y, 22, 560, i => ({ life: .7, r: i % 3 ? 1.8 : 3.4, g: 900, vr: 14, col: ['#ffd27a', '#ff9a3c', '#7a6a58'][i % 3], stick: i % 2 }));
      }
      else if (n === 'hit') { const [, , , d, x, y, head] = e, mine = !view.demo && (b === view.me || a === view.me), hy = head ? y - 26 : y - 6; this.ouch.set(a, .16); play(head && b === view.me ? 'head' : 'hit', vol(x, y) * (b === view.me || a === view.me ? 1 : .4)); this.burst(x, hy, 4, 150, () => ({ life: .22, r: 1.6, col: '#fff2d0' })); this.bit({ x, y: hy, life: .3, r: 9, col: '#e9e0d2', puff: 1 }); if (mine) { const last = this.pops.find(q => q.who === a && q.t < .45); if (last) { last.sum += d; last.text = bn(last.sum); last.t = Math.min(last.t, .12); last.big ||= head; if (head && a !== view.me) last.col = '#ffb01f'; } else this.pops.push({ who: a, sum: d, x: x + Math.random() * 16 - 8, y: y - 46, t: 0, text: bn(d), big: head, col: a === view.me ? '#ff6b5e' : head ? '#ffb01f' : '#ffe14d' }); if (b === view.me && a !== b) this.mark = head ? 1.6 : 1; } if (a === view.me) this.shake = Math.min(3, this.shake + 1); }
      else if (n === 'ko') {
        const [, , , k, x, y, vx, vy, head] = e, p = by(a), q = by(b); if (!p) continue; play('ko', vol(x, y)); if (b === view.me && a !== b) play('win', .7);
        this.dolls.push({ i: p.char, id: a, x, y, vx: vx * .6, vy: Math.min(vy, 0) * .5 - 420, rot: 0, vr: (vx < 0 ? -1 : 1) * 9, t: 0 }); this.burst(x, y, 8, 110, () => ({ life: .7, r: 16, g: -50, col: '#e6ddcf', puff: 1 }));
        if (!view.demo) { this.feed.unshift({ a: q && q !== p ? q : null, b: p, k, head, t: 0 }); if (b === view.me && a !== b) this.cheer(head); this.feed.length = Math.min(4, this.feed.length); if (a === view.me) this.killer = q && q !== p ? q.name : ''; }
      }
      else if (n === 'get') { const [, , , x, y] = e; if (a === view.me && !view.demo) play('get'); this.burst(x, y, 8, 140, () => ({ life: .4, r: 4, col: '#fff3a6', star: 1 })); }
      else if (n === 'spawn') this.burst(b, e[3], 10, 170, () => ({ life: .45, r: 9, col: '#fff', puff: 1 }));
    }
  }

  /** How a player is shown: turns take a moment, small steps are climbed smoothly, and a bump in the ground is not a jump. */
  pose(p, dt) {
    const s = Math.cos(p.aim); let l = this.look.get(p.id); if (!l) this.look.set(p.id, l = { dir: s < 0 ? -1 : 1, turn: s < 0 ? -1 : 1, y: p.y, up: 0, air: 0 });
    if (s * l.dir < -.12) l.dir = -l.dir; l.turn += Math.max(-dt * 13, Math.min(dt * 13, l.dir - l.turn)); // -.12: aiming straight up must not flip back and forth
    const hop = p.y - l.y; if (Math.abs(hop) > 5 + Math.abs(p.vy) * dt * 1.6 && Math.abs(hop) < 60) l.up -= hop; l.y = p.y; l.up *= Math.exp(-dt * 15); l.air = p.ground ? 0 : l.air + dt;
    return { ...p, y: p.y + l.up, turn: l.turn, dir: l.dir, ground: p.ground || (!p.jet && l.air < .09) };
  }

  frame(view, dt, input) {
    const { c, W, H } = this, map = view.map, A = art(map), pic = !(A instanceof Map), me = view.players.find(p => p.id === view.me); this.t += dt;
    this.slow = this.slow * .97 + (dt > .037 ? 1 : 0) * .03; if (this.slow > .55 && this.q > 1.1 && this.t > 4) { this.q = Math.max(1, this.q - .35); this.slow = 0; this.resize(); }
    // camera
    const far = input?.scope && me && !me.dead && !view.demo ? WEAPONS[me.gun].zoom : 1, snap = this.snap, f = snap ? 1 : 1 - Math.exp(-dt * 13); this.snap = false;
    const tall = Math.min(map.h, VIEW * far); if (snap) this.view = [tall, 0]; this.vh = ease(this.view, tall, .4, dt); const Z = this.zoom = H / this.vh, VH = this.vh, VW = W / Z;
    let tx = map.w / 2, ty = map.h / 2;
    if (view.demo) { tx = map.w / 2 + Math.sin(this.t * .09) * (map.w / 2 - VW / 2); ty = map.h * .5 + VH / 2 - 260 + Math.sin(this.t * .13) * 160; }
    else if (me) { tx = me.x; ty = me.y - 20; }
    // the camera stays with the player; looking ahead is added on top and glides over when the player turns round
    const M = this.eye ||= { x: tx, y: ty }, gap = Math.hypot(tx - M.x, ty - M.y), look = me && !me.dead && !view.demo ? far * far : 0, lx = look && Math.cos(me.aim) * 45 * look, ly = look && Math.sin(me.aim) * 28 * look;
    if (snap) { this.leadX = [lx, 0]; this.leadY = [ly, 0]; } else if (gap > 260 && !view.demo) { this.leadX = [this.leadX[0] + M.x - tx, 0]; this.leadY = [this.leadY[0] + M.y - ty, 0]; } // back after a knock-out: glide there
    if (snap || gap > 260) { M.x = tx; M.y = ty; } else { M.x += (tx - M.x) * f; M.y += (ty - M.y) * f; }
    const far1 = Math.hypot(this.leadX[0] - lx, this.leadY[0] - ly), T = .9 - .4 * Math.min(1, Math.max(0, far1 - 100) / 200); // turning round is slow, coming back after a knock-out is not
    const mid = this.mid; mid.x = M.x + ease(this.leadX, lx, T, dt); mid.y = M.y + ease(this.leadY, ly, T, dt); this.shake *= Math.exp(-dt * 8);
    mid.x = VW > map.w ? map.w / 2 : Math.max(VW / 2, Math.min(map.w - VW / 2, mid.x)); mid.y = Math.max(VH / 2 - 90, Math.min(map.h - VH / 2, mid.y)); this.cam.x = mid.x - VW / 2; this.cam.y = mid.y - VH / 2;
    const cx = this.cam.x + (Math.sin(this.t * 61) + Math.sin(this.t * 43)) * .25 * this.shake, cy = this.cam.y + (Math.sin(this.t * 53 + 1) + Math.sin(this.t * 37)) * .25 * this.shake, D = this.dpr;
    // sky
    const S = SKY[map.id] || SKY.gram, drop = map.h - VH - cy; c.setTransform(D, 0, 0, D, 0, 0); c.imageSmoothingQuality = 'medium';
    if (pic) { this.skyKey = ''; c.fillStyle = '#e9cfa2'; c.fillRect(0, 0, W, H); c.setTransform(D * Z, 0, 0, D * Z, 0, 0); c.lineJoin = c.lineCap = 'round'; real.drawSky(c, A, VW, VH); real.drawFar(c, A, cx, drop, VW, VH); this.kites(S, cx, drop, true); c.save(); c.translate(-cx, -cy); real.waterBack(c, A, map); c.restore(); real.drawLevel(c, A, map, cx, cy, VW, VH); }
    else {
    if (this.skyKey !== map.id + H) { this.skyKey = map.id + H; this.sky = c.createLinearGradient(0, 0, 0, H); S.stops.forEach((s, i) => this.sky.addColorStop([0, .38, .74, 1][i], s)); } c.fillStyle = this.sky; c.fillRect(0, 0, W, H);
    c.setTransform(D * Z, 0, 0, D * Z, 0, 0); c.lineJoin = c.lineCap = 'round'; const sx = VW * .68 - cx * .03, sy = 205 + drop * .06;
    c.save(); c.translate(sx, sy); c.rotate(this.t * .02); c.fillStyle = S.ray; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 1100, Math.sin(a) * 1100); c.lineTo(Math.cos(a + .19) * 1100, Math.sin(a + .19) * 1100); } c.fill(); c.restore(); disc(c, sx, sy, 62); ink(c, S.sun, 0);
    for (const L of A.get('far')) { const w = L.cv.width, y = VH - L.cv.height + drop * L.f - L.y; for (let x = -(((cx * L.f) % w) + w) % w; x < VW; x += w) c.drawImage(L.cv, x, y); }
    this.kites(S, cx, drop);
    // level (only the visible part)
    // a map that only exists as baked pictures: plain blocks until they have loaded
    if (A === PLAIN) { c.save(); c.translate(-cx, -cy); for (const s of map.solids) { c.fillStyle = '#7d6a52'; c.fillRect(s.x, s.y, s.w, s.h || 8); c.fillStyle = '#7f9a34'; c.fillRect(s.x, s.y, s.w, 6); } c.restore(); }
    else {
    const lv = A.get('level'), k = 1.25, x0 = Math.max(0, cx), y0 = Math.max(0, cy), x1 = Math.min(map.w, cx + VW), y1 = Math.min(map.h, cy + VH); c.drawImage(lv, x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k, x0 - cx, y0 - cy, x1 - x0, y1 - y0);
    } }
    c.translate(-cx, -cy); if (pic) real.waterfall(c, map.id, this.t); const see = (x, y, m = 90) => x > cx - m && x < cx + VW + m && y > cy - m && y < cy + VH + m;

    for (const it of view.items) if (it.k && see(it.x, it.y)) { const y = it.y + Math.sin(this.t * 2.6 + it.n) * 4 - 4; disc(c, it.x, y, 25); c.fillStyle = 'rgba(255,243,196,.4)'; c.fill(); c.setLineDash([9, 7]); c.lineDashOffset = -this.t * 16; c.lineWidth = 3; c.strokeStyle = '#fff3d6'; c.stroke(); c.setLineDash([]); c.save(); c.translate(it.x, y); real.item(c, it.k, this.t); c.restore(); }
    let mine = false;
    for (const q of view.players) {
      if (q.dead) { this.look.delete(q.id); continue; } const p = this.pose(q, dt), wk = (this.walk.get(p.id) || 0) + Math.abs(p.vx) * dt / 15; this.walk.set(p.id, wk); const kick = Math.max(0, (this.kick.get(p.id) || 0) - dt * 9), ou = Math.max(0, (this.ouch.get(p.id) || 0) - dt); const fl = Math.max(0, (this.flash.get(p.id) || 0) - dt * 14); this.kick.set(p.id, kick); this.ouch.set(p.id, ou); this.flash.set(p.id, fl);
      if (p.id === view.me) mine = p.jet; if (p.jet && Math.random() < .6) this.bit({ x: p.x - Math.cos(p.aim) * 12, y: p.y + 20, vx: Math.random() * 40 - 20, vy: 90 + Math.random() * 60, life: .5, r: 9, col: '#cfcac4', puff: 1 }); if (!see(p.x, p.y)) continue;
      if (p.shield) { disc(c, p.x, p.y - 10, 46); c.fillStyle = `rgba(255,243,166,${.16 + .1 * Math.sin(this.t * 14)})`; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke(); }
      c.save(); c.translate(p.x, p.y); real.drawPerson(c, p.char, { aim: p.aim, turn: p.turn, dir: p.dir, vx: p.vx, vy: p.vy, ground: p.ground, jet: p.jet, t: this.t, gun: p.gun, hurt: ou > 0, walk: wk, kick, flash: fl, load: p.rl > 0, head: this.headOf(p.id) }); c.restore(); this.tag(p, p.id === view.me);
    }
    if (!view.demo) jetSound(mine);
    for (const q of view.projs) if (see(q.x, q.y)) { if (q.k === 'rocket') this.bit({ x: q.x - q.vx * .02, y: q.y - q.vy * .02, vx: Math.random() * 20 - 10, vy: Math.random() * 20 - 14, life: .7, r: 11, col: '#bdb6ae', puff: 1 }); c.save(); c.translate(q.x, q.y); real.proj(c, q.k, q.vx, q.vy, this.t, q.id); c.restore(); }
    // knocked-out players tumble off the screen
    this.dolls = this.dolls.filter(d => { d.t += dt; d.vy += 1300 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt; if (d.t > 1.9) return false; c.save(); c.translate(d.x, d.y); c.rotate(d.rot); c.globalAlpha = Math.min(1, (1.9 - d.t) * 3); real.drawPerson(c, d.i, { aim: d.vx < 0 ? Math.PI : 0, vx: 0, vy: d.vy, t: this.t, dead: true, walk: 0, head: this.headOf(d.id) }); c.restore(); return true; });
    this.bits = this.bits.filter(b => {
      b.life -= dt; if (b.life <= 0) return false; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; const q = b.life / b.max; if (!see(b.x, b.y, 20)) return true;
      if (b.puff) { c.globalAlpha = q * .85; real.soft(c, b.col, b.x, b.y, b.r * (2 - q) * 1.25); c.globalAlpha = 1; }
      else if (b.star) { const r = b.r * (.4 + q); poly(c, b.x, b.y - r * 1.5, b.x + r * .4, b.y - r * .4, b.x + r * 1.5, b.y, b.x + r * .4, b.y + r * .4, b.x, b.y + r * 1.5, b.x - r * .4, b.y + r * .4, b.x - r * 1.5, b.y, b.x - r * .4, b.y - r * .4); c.fillStyle = b.col; c.fill(); }
      else { c.save(); c.translate(b.x, b.y); c.rotate(b.rot); c.fillStyle = b.col; if (b.stick) c.fillRect(-b.r * 1.6, -1.8, b.r * 3.2, 3.6); else { disc(c, 0, 0, b.r); c.fill(); } c.restore(); } return true;
    });
    if (pic) real.waterFront(c, map, this.t); else for (const w of map.water) { c.beginPath(); c.moveTo(w.x, w.y + w.h); for (let x = w.x; x <= w.x + w.w; x += 20) c.lineTo(x, w.y + Math.sin(x * .05 + this.t * 2.4) * 3); c.lineTo(w.x + w.w, w.y + w.h); c.closePath(); c.fillStyle = 'rgba(38,140,178,.62)'; c.fill(); c.beginPath(); for (let x = w.x; x <= w.x + w.w; x += 20) c.lineTo(x, w.y + Math.sin(x * .05 + this.t * 2.4) * 3); c.lineWidth = 3.4; c.strokeStyle = '#e4fbff'; c.stroke(); for (const [a, b] of [[90, 30], [240, 52], [420, 26], [540, 58]]) line(c, 'rgba(228,251,255,.5)', 3, w.x + a + Math.sin(this.t + a) * 8, w.y + b, w.x + a + 40 + Math.sin(this.t + a) * 8, w.y + b); }
    this.pops = this.pops.filter(p => {
      p.t += dt; if (p.text) { if (p.t > .8) return false; c.globalAlpha = Math.min(1, (.8 - p.t) * 4); this.text(p.text, p.x, p.y - p.t * 55, p.big ? 25 : 18, p.col, INK); c.globalAlpha = 1; return true; } if (p.t > .42) return false; real.blast(c, p.x, p.y, p.t / .42, p.R); return true;
    });
    if (pic) { c.translate(cx, cy); real.leaves(c, map.id, this.t, cx, cy, VW, VH); c.translate(-cx, -cy); }
    if (!view.demo) this.hud(view, me, input, dt);
  }

  /** Paper kites; plain paper without outlines in the realistic look. */
  kites(S, cx, drop, soft) { const c = this.c, lw = soft ? 0 : 1; S.kites.forEach((k, i) => { const x = ((i * 610 + this.t * 9 - cx * .35) % 2400 + 2400) % 2400 - 200, y = 70 + (i * 97) % 210 + Math.sin(this.t * .9 + i * 2) * 22 + drop * .16; c.save(); c.translate(x, y); c.beginPath(); c.moveTo(0, 18); c.quadraticCurveTo(-40, 120, -150, 260); c.lineWidth = 1.2; c.strokeStyle = 'rgba(42,16,48,.35)'; c.stroke(); c.rotate(Math.sin(this.t * 1.6 + i) * .25 + .3); poly(c, 0, -20, 17, 0, 0, 20, -17, 0); ink(c, k, 2.2 * lw); poly(c, 0, -20, 17, 0, 0, 0); ink(c, 'rgba(255,255,255,.35)', 0); poly(c, 0, 20, -6, 31, 6, 31); ink(c, '#fff3d6', 1.8 * lw); c.restore(); }); }

  text(s, x, y, size, fill, edge, align, max) { words(this.c, s, x, y, size, fill, edge, align, max); }
  tag(p, me) { const c = this.c, y = p.y - 66, col = CHARS[p.char % CHARS.length].tag; this.text(p.name, p.x, y - 9, 16, me ? '#ffe14d' : '#fff', INK, 'center', 130); rr(c, p.x - 23, y + 1, 46, 7, 3.5); ink(c, INK, 0); if (p.hp > 0) { rr(c, p.x - 21.5, y + 2.5, 43 * Math.max(.09, p.hp / 100), 4, 2); ink(c, p.hp > 55 ? '#58d364' : p.hp > 25 ? '#ffc61a' : '#ff4a3d', 0); } }
  plate(x, y, w, h, fill = 'rgba(42,16,48,.72)', edge = '#ffd23f') { const c = this.c; rr(c, x, y, w, h, 9); c.fillStyle = fill; c.fill(); if (edge) { c.lineWidth = 2; c.strokeStyle = edge; c.stroke(); } }

  /** Short praise after a knock-out: head shots and quick runs. */
  cheer(head) { const near = this.t - (this.lastKo ?? -9) < 6; this.run = near ? this.run + 1 : 1; this.lastKo = this.t; const s = this.run > 1 ? ['দুইজন আউট!', 'তিনজন আউট!', 'থামানো যাচ্ছে না!'][Math.min(3, this.run - 1) - 1] : head ? 'হেডশট!' : ''; if (s) this.praise = { s, t: 1.6 }; }
  /** Where the player is aiming on screen: the mouse, or a point ahead of the gun. */
  mouseAt(input, me) { if (!me) return null; if (input.mouse && !input.touch) return input.mouse; const p = this.toScreen(me.x + Math.cos(me.aim) * 190, me.y + GUN_Y + Math.sin(me.aim) * 190); return p; }

  hud(view, me, input, dt) {
    const c = this.c, D = this.dpr, u = this.u, W = this.W / u, H = this.H / u, s = { l: this.safe.l / u + 10, r: this.safe.r / u + 10, t: this.safe.t / u + 8, b: this.safe.b / u + 10 }; c.setTransform(D * u, 0, 0, D * u, 0, 0);
    // arrows toward enemies outside the view
    if (me && !me.dead) for (const p of view.players) { if (p === me || p.dead) continue; const q = this.toScreen(p.x, p.y), x = q.x / u, y = q.y / u; if (x > 0 && x < W && y > 0 && y < H) continue; const a = Math.atan2(y - H / 2, x - W / 2), k = Math.min((W / 2 - 26 - s.l) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 22) / Math.abs(Math.sin(a) || 1e-6)); c.save(); c.translate(W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k); c.rotate(a); c.globalAlpha = .85; poly(c, 11, 0, -7, -8, -3, 0, -7, 8); ink(c, CHARS[p.char % CHARS.length].tag, 2.4, '#fff3d6'); c.restore(); c.globalAlpha = 1; }
    if (me) {
      this.plate(s.l, s.t, 176, 56); c.save(); rr(c, s.l + 5, s.t + 5, 46, 46, 8); c.fillStyle = '#ffe0a8'; c.fill(); c.clip(); c.translate(s.l + 5, s.t + 5); if (me.dead) c.globalAlpha = .45; real.drawPortrait(c, me.char, 46, this.headOf(me.id)); c.restore();
      const bar = (y, v, col, h) => { rr(c, s.l + 58, y, 110, h, h / 2); c.fillStyle = 'rgba(255,255,255,.2)'; c.fill(); if (v > .02) { rr(c, s.l + 58, y, Math.max(h, 110 * v), h, h / 2); c.fillStyle = col; c.fill(); } };
      bar(s.t + 8, me.hp / 100, me.hp > 55 ? '#58d364' : me.hp > 25 ? '#ffc61a' : '#ff4a3d', 11); bar(s.t + 23, me.fuel, me.burnt ? '#ff4a3d' : '#5cd0f5', 8); this.text('গ্যাস', s.l + 63, s.t + 28, 8.5, me.fuel > .3 ? INK : '#fff', null, 'left');
      c.save(); c.translate(s.l + 76, s.t + 45); real.gun(c, me.gun, 34); c.restore(); const low = me.mag <= WEAPONS[me.gun].mag * .25; this.text(bn(me.mag), s.l + 111, s.t + 46, 15, low ? '#ff8f85' : '#ffe14d', null, 'right'); this.text('/' + (me.ammo < 0 ? '∞' : bn(me.ammo)), s.l + 113, s.t + 46.5, 11, '#e9dcc8', null, 'left'); c.save(); c.translate(s.l + 146, s.t + 45); c.scale(.62, .62); real.boma(c, 0); c.restore(); this.text(bn(me.bombs), s.l + 161, s.t + 46, 14, '#fff', null);
      const tell = me.rl > 0 ? 'রিলোড হচ্ছে' : ''; if (tell && !me.dead) { const q = this.toScreen(me.x, me.y), x = q.x / u, y = (q.y + 36 * this.zoom) / u, k = 1 - me.rl / WEAPONS[me.gun].load; rr(c, x - 27, y, 54, 6, 3); c.fillStyle = 'rgba(42,16,48,.7)'; c.fill(); rr(c, x - 26, y + 1, Math.max(4, 52 * k), 4, 2); c.fillStyle = '#ffd23f'; c.fill(); this.text(tell, x, y + 15, 11, '#fff', INK); }
    }
    const sec = Math.max(0, Math.ceil(view.left / 60)), hot = sec <= 10; this.plate(W / 2 - 44, s.t, 88, 30, hot ? '#c4173f' : undefined); this.text(bn(Math.floor(sec / 60)) + ':' + bn(String(sec % 60).padStart(2, '0')), W / 2, s.t + 17, 21, '#fff');
    if (hot && sec !== this.lastSec && sec > 0) play('beep'); this.lastSec = sec;
    // leave button and score list
    const bx = W - s.r - 15, by = s.t + 15; disc(c, bx, by, 15); c.fillStyle = 'rgba(42,16,48,.72)'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#ffd23f'; c.stroke(); line(c, '#fff', 2.6, bx - 5, by - 5, bx + 5, by + 5); line(c, '#fff', 2.6, bx + 5, by - 5, bx - 5, by + 5);
    const top = [...view.players].sort((a, b) => b.score - a.score || a.falls - b.falls), show = top.slice(0, 4); if (me && !show.includes(me)) show[3] = me; const rx = W - s.r - 38 - 118;
    show.forEach((p, i) => { const y = s.t + i * 20; rr(c, rx, y, 118, 18, 5); c.fillStyle = p === me ? 'rgba(255,210,63,.92)' : 'rgba(42,16,48,.6)'; c.fill(); disc(c, rx + 10, y + 9, 4.5); ink(c, CHARS[p.char % CHARS.length].tag, 1.4, '#fff3d6'); this.text(p.name, rx + 19, y + 10, 12.5, p === me ? INK : '#fff', null, 'left', 70); this.text(bn(p.score), rx + 111, y + 10, 13.5, p === me ? INK : '#ffe14d', null, 'right'); });
    this.feed = this.feed.filter(f => (f.t += dt) < 4.5); this.feed.forEach((f, i) => { const y = s.t + 92 + i * 21, x = W - s.r; c.globalAlpha = Math.min(1, (4.5 - f.t) * 2); c.font = `800 12px ${FONT}`; const wb = Math.min(70, c.measureText(f.b.name).width), wa = f.a ? Math.min(70, c.measureText(f.a.name).width) : 0; rr(c, x - wb - wa - 58, y - 9, wb + wa + 58, 19, 5); c.fillStyle = 'rgba(42,16,48,.6)'; c.fill(); if (f.a) this.text(f.a.name, x - wb - 50, y + 1, 12, f.a.id === view.me ? '#ffe14d' : '#fff', null, 'right', 70); this.text(f.b.name, x - 8, y + 1, 12, f.b.id === view.me ? '#ff8f85' : '#fff', null, 'right', 70); c.save(); c.translate(x - wb - 28, y + 1); if (f.k === 'grenade') { c.scale(.7, .7); real.boma(c, 0); } else real.gun(c, f.k, 30); c.restore(); if (f.head) { disc(c, x - wb - 28, y - 7, 3.4); c.fillStyle = '#ffb01f'; c.fill(); } c.globalAlpha = 1; });
    if (view.count > 0) { const n = Math.ceil(view.count); this.text(bn(n), W / 2, H * .42, 90 + 50 * (view.count % 1), '#ffd23f', INK); if (n !== this.lastN) play('beep'); this.lastN = n; }
    else if (this.lastN) { this.lastN = 0; this.goT = .9; play('go'); } if (this.goT > 0) { this.goT -= dt; this.text('শুরু!', W / 2, H * .42, 84, '#ffd23f', INK); }
    if (me?.dead) { this.text(this.killer ? `${this.killer} আপনাকে আউট করেছে!` : 'নিজেই নিজেকে আউট!', W / 2, H * .36, 25, '#fff', INK, 'center', W * .8); this.text('ফিরছেন ' + bn(Math.max(1, Math.ceil(me.dead))), W / 2, H * .36 + 32, 20, '#ffd23f', INK); }
    if (this.mark > 0) { const q = 9 + (this.mark > 1 ? 4 : 0), m = this.mouseAt(input, me); this.mark -= dt * 6; if (m) { c.globalAlpha = Math.min(1, this.mark * 2); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line(c, this.mark > 1 ? '#ffb01f' : '#fff', 2.6, m.x / u + a * 4, m.y / u + b * 4, m.x / u + a * q, m.y / u + b * q); c.globalAlpha = 1; } }
    if (this.praise?.t > 0) { this.praise.t -= dt; const q = Math.min(1, this.praise.t * 3); c.globalAlpha = q; this.text(this.praise.s, W / 2, H * .24 - (1.6 - this.praise.t) * 8, 27, '#ffd23f', INK); c.globalAlpha = 1; }
    if (view.note) this.text(view.note, W / 2, H * .2, 18, '#fff', INK, 'center', W * .8);
    // aim: a crosshair, and dark edges with a finer cross while looking through the scope
    const zoomed = input.scope && me && !me.dead && WEAPONS[me.gun].zoom > 1, m = me && !me.dead && !(view.count > 0) ? this.mouseAt(input, me) : null;
    if (m) { const x = m.x / u, y = m.y / u, g = zoomed ? 5 : 8, L = zoomed ? 22 : 7; c.globalAlpha = .85; for (const [w, col] of [[3.4, 'rgba(20,10,20,.55)'], [1.5, zoomed ? '#ff5a4a' : '#fff']]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(c, col, w, x + a * g, y + b * g, x + a * (g + L), y + b * (g + L)); if (zoomed) { disc(c, x, y, 1.7); c.fillStyle = '#ff5a4a'; c.fill(); disc(c, x, y, 27); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke(); } c.globalAlpha = 1; }
    if (zoomed) { const g = c.createRadialGradient(W / 2, H / 2, H * .5, W / 2, H / 2, W * .62); g.addColorStop(0, 'rgba(10,6,12,0)'); g.addColorStop(1, 'rgba(10,6,12,.5)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    // controls
    const bomb = { x: W - s.r - 34, y: H - s.b - 158, r: 25 }; input.buttons = [{ x: bx * u, y: by * u, r: 17 * u, tap: () => view.leave() }];
    if (input.touch) {
      input.buttons.push({ x: bomb.x * u, y: bomb.y * u, r: bomb.r * u, tap: () => input.bombs++ });
      const spot = me && this.toScreen(me.x, me.y), veil = spot && spot.x / u > W - s.r - 205 && spot.y / u > H - s.b - 215 ? .45 : 1, at = (dx, dy) => [W - s.r - dx, H - s.b - dy], small = (x, y, r, on, tap, draw) => { input.buttons.push({ x: x * u, y: y * u, r: (r - 2) * u, tap }); c.globalAlpha = (on ? .92 : .38) * veil; disc(c, x, y, r); c.fillStyle = 'rgba(42,16,48,.72)'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#fff3d6'; c.stroke(); c.save(); c.translate(x, y); draw(); c.restore(); c.globalAlpha = 1; };
      if (me) {
        small(...at(93, 163), 21, WEAPONS[me.gun].zoom > 1, () => { input.scope = !input.scope; }, () => { const q = input.scope ? '#ffd23f' : '#fff'; disc(c, 0, 0, 9); c.lineWidth = 2; c.strokeStyle = q; c.stroke(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(c, q, 2, a * 4, b * 4, a * 13, b * 13); });
        small(...at(149, 137), 22, !!me.alt, () => { input.swaps++; }, () => real.gun(c, me.alt?.gun || 'pistol', 32));
        small(...at(170, 81), 20, me.mag < WEAPONS[me.gun].mag, () => { input.loads++; }, () => { c.beginPath(); c.arc(0, 0, 9, -.4, 4.4); c.lineWidth = 2.6; c.strokeStyle = me.rl > 0 ? '#ffd23f' : '#fff'; c.stroke(); poly(c, -8, -9.5, 1, -9.8, -4, -3); c.fillStyle = c.strokeStyle; c.fill(); });
      }
      const stick = (st, hx, hy, icon) => { const on = !!st, x = on ? st.ox / u : hx, y = on ? st.oy / u : hy, r = STICK / u; c.globalAlpha = on ? .85 : .5; disc(c, x, y, r); c.fillStyle = 'rgba(42,16,48,.35)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff3d6'; c.stroke(); let dx = 0, dy = 0; if (on) { dx = st.x / u - x; dy = st.y / u - y; const d = Math.hypot(dx, dy); if (d > r) { dx *= r / d; dy *= r / d; } } disc(c, x + dx, y + dy, 24); c.fillStyle = icon ? '#e01e62' : '#17a398'; c.fill(); c.strokeStyle = '#fff3d6'; c.stroke(); if (icon && me) { c.save(); c.translate(x + dx, y + dy); real.gun(c, me.gun, 38); c.restore(); } else for (let i = 0; i < 4; i++) { c.save(); c.translate(x + dx, y + dy); c.rotate(i * Math.PI / 2); poly(c, 17, 0, 10, -5, 10, 5); c.fillStyle = '#fff3d6'; c.fill(); c.restore(); } c.globalAlpha = 1; };
      stick(input.left, s.l + 74, H - s.b - 66, 0); stick(input.right, W - s.r - 84, H - s.b - 66, 1); c.globalAlpha = me?.bombs ? .95 : .4; disc(c, bomb.x, bomb.y, bomb.r); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff3d6'; c.stroke(); c.save(); c.translate(bomb.x, bomb.y + 1); c.scale(1.25, 1.25); real.boma(c, 0); c.restore(); c.globalAlpha = 1;
    }
  }
}
