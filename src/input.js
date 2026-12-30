// Touch sticks and buttons, mouse and keyboard, all turned into one input: move, aim, fire, bomb.
import { S, STICK, on } from './settings.js';
import { ease, throwOf } from './sim.js';
const MENU = 4, REACH = 80 / STICK, WALK = 64 / STICK, OFF = .55, keys = new Set(); // how far a thumb travels for full effect, in stick radii: aiming is finer, moving is at full speed when the knob touches the ring. OFF: no flying, without dropping through a thin floor
export class Input {
  constructor(cv, toStage) {
    this.toStage = toStage; this.left = this.right = null; this.aim = 0; this.bombs = this.swaps = this.takes = this.boths = this.turns = 0; this.kind = 'grenade'; this.scope = false; this.mouse = null; this.touch = matchMedia('(pointer: coarse)').matches; this.buttons = []; this.on = false; this.fingers = new Set(); this.homes = null; this.held = {}; this.engine = false; this.rise = this.landed = 0; this.menu = 0; this.slide = null; this.onSay = null; // menu: seconds the list of words and smileys stays open, slide: the finger that opened it
    const o = { passive: false };
    cv.addEventListener('pointerdown', e => this.down(e), o); window.addEventListener('pointermove', e => this.move(e), o);
    for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, e => this.up(e), o);
    for (const n of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart']) cv.addEventListener(n, e => e.preventDefault(), o);
    window.addEventListener('keydown', e => { if (!this.on || e.target.tagName === 'INPUT') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat && (e.code === 'KeyE' || e.code === 'KeyG' || e.code === 'Space')) this.bombs++; if (!e.repeat) { if (/^Digit[1-9]$/.test(e.code)) this.say(e.code.slice(5) - 1); if (e.code === 'KeyC') this.menu = this.menu > 0 ? 0 : MENU; if (e.code === 'KeyQ') this.swaps++; if (e.code === 'KeyX') this.turns++; if (e.code === 'KeyR') this.takes++; if (e.code === 'KeyT') this.boths++; if (e.code === 'KeyF' || e.code === 'ShiftLeft') this.scope = !this.scope; } keys.add(e.code); });
    window.addEventListener('keyup', e => keys.delete(e.code)); window.addEventListener('blur', () => this.reset());
  }
  /** New match: the host counts presses from zero again. */
  fresh() { this.reset(); this.bombs = this.swaps = this.takes = this.boths = this.turns = 0; this.kind = 'grenade'; this.scope = false; }
  say(n) { this.menu = 0; this.slide = null; this.onSay?.(n); }
  /** The button under a point. Where buttons touch, the nearer one counts; an open list lies over everything else. */
  find(x, y, z0 = 0) {
    const far = b => { if (!b.w) return Math.hypot(x - b.x, y - b.y) - b.r; const a = Math.abs(x - b.x) - b.w / 2, q = Math.abs(y - b.y) - b.h / 2; return a < 0 && q < 0 ? Math.max(a, q) : Math.hypot(Math.max(a, 0), Math.max(q, 0)); };
    for (let z = 2; z >= z0; z--) { let hit = null, best = z ? 4 : 8; for (const b of this.buttons) if ((b.z || 0) === z) { const d = far(b); if (d < best) { best = d; hit = b; } } if (hit) return hit; } return null;
  }
  reset() { keys.clear(); this.menu = 0; this.slide = null; this.left = this.right = null; this.held = {}; this.engine = false; this.rise = 0; if (this.mouse) this.mouse.fire = false; }
  down(e) {
    if (!this.on) return; e.preventDefault();
    const [x, y, W] = this.toStage(e.clientX, e.clientY);
    const hit = this.find(x, y);
    if (hit?.key) { this.held[hit.key] = { id: e.pointerId, ox: x, oy: y, x, y, r: hit.r }; if (hit.key === 'fly') { this.engine = !this.engine; this.rise = S.tapfly ? 16 : 6; this.landed = 0; } return; }
    if (hit?.menu) { this.menu = this.menu > 0 ? 0 : MENU; this.slide = this.menu ? e.pointerId : null; return; }
    if (hit) { hit.tap(); return; }
    if (e.pointerType === 'mouse') { this.touch = false; this.mouse = { x, y, fire: e.button === 0 }; if (e.button === 2) { this.scope = !this.scope; this.mouse.fire = false; } return; }
    this.touch = true; this.fingers.add(e.pointerId); const far = h => Math.hypot(x - h.x, y - h.y), h = this.homes, side = h ? far(h.left) <= far(h.right) ? 'left' : 'right' : x < W * .45 ? 'left' : 'right', home = h?.[side], old = this[side];
    if (old && this.fingers.has(old.id)) return; // a second finger or the palm on the same side must not take the stick away
    if (!S.float && home && far(home) > home.r * 2) return; const at = S.float || !home ? { x, y } : home; this[side] = { id: e.pointerId, ox: at.x, oy: at.y, x, y, r: home?.r || STICK }; // the ring stays where it is, only the knob goes with the thumb
  }
  move(e) {
    if (!this.on) return; const [x, y] = this.toStage(e.clientX, e.clientY);
    if (e.pointerType === 'mouse') { this.mouse = { x, y, fire: this.mouse?.fire || false }; return; }
    for (const s of [this.left, this.right]) if (s && s.id === e.pointerId) { s.x = x; s.y = y; }
    for (const s of [this.held.shoot, this.held.shoot2]) if (s && s.id === e.pointerId) { s.x = x; s.y = y; const d = Math.hypot(x - s.ox, y - s.oy), max = s.r * 1.5; if (d > max) { const k = (d - max) / d; s.ox += (x - s.ox) * k; s.oy += (y - s.oy) * k; } }
  }
  up(e) { if (this.slide === e.pointerId) { this.slide = null; if (e.type === 'pointerup') this.find(...this.toStage(e.clientX, e.clientY).slice(0, 2), 2)?.tap(); } this.fingers.delete(e.pointerId); // a finger that opened the list can also slide to a word and let go there
    for (const k in this.held) if (this.held[k].id === e.pointerId) delete this.held[k]; if (e.pointerType === 'mouse') { if (this.mouse) this.mouse.fire = false; return; } if (this.left?.id === e.pointerId) this.left = null; if (this.right?.id === e.pointerId) this.right = null; }
  /** Up and down with the fly button on the screen. a, b: the stick, right and down are positive. While the engine runs the stick says where to, without it the character climbs (held) or hovers (tapped). */
  climb(p, a, b) {
    const idle = S.stickfly ? b : Math.max(OFF, b), go = Math.hypot(a, b) > .12 ? Math.min(.46, b) || -.01 : 0;
    if (!S.tapfly) { if (!this.held.fly && this.rise <= 0) return idle; if (this.rise > 0) { this.rise--; return -1; } if (p?.ground && !p.jet) return b > .2 ? OFF : -1; return go || -1; }
    if (!this.engine) return idle; if (this.rise > 0) { this.rise--; return -1; }
    if (p?.ground && !p.jet) { if (++this.landed > 5) this.engine = false; return OFF; } this.landed = 0; // back on the ground: the engine is off again
    if (b > OFF) return b; const my = go || -.01; return p && !p.jet ? Math.min(my, -.5) : my; // all the way down drops
  }
  /** me = where my character is on the stage, for mouse aiming, with the character itself in me.p. */
  read(me) {
    let mx = 0, my = 0, fire = false;
    const k = (...n) => n.some(c => keys.has(c));
    if (k('KeyA', 'ArrowLeft')) mx--; if (k('KeyD', 'ArrowRight')) mx++; if (k('KeyW', 'ArrowUp')) my--; if (k('KeyS', 'ArrowDown')) my++;
    const v = (s, far = REACH) => { const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy), m = Math.min(1, d / (far * (s.r || STICK))); return d < 9 ? [0, 0, 0] : [dx / d * m, dy / d * m, m]; };
    if (this.left) { const L = this.left, [p, q] = v(L, WALK); L.a = L.a === undefined ? p : L.a + (p - L.a) * .4; L.b = L.b === undefined ? q : L.b + (q - L.b) * .3; const a = Math.abs(L.a) < .03 ? 0 : L.a, b = Math.abs(L.b) < .03 ? 0 : L.b; if (a || b) { // the trembling of a thumb is smoothed away, also when it crosses the middle
      mx = ease(a); my = b; } } // a small push walks slowly; the rules decide when a push up starts the engine
    else if (keys.size && my === 0) my = OFF; // keyboard: letting go of W ends the flight
    if (this.touch && on('fly') && !keys.size) my = this.climb(me?.p, mx, my);
    const { shoot, shoot2 } = this.held, aims = this.right || [shoot, shoot2].find(q => q && Math.hypot(q.x - q.ox, q.y - q.oy) > q.r * .5), dead = this.right ? S.dead : .3; // a finger that slides off a fire button aims with it
    if (aims) { const [a, b, m] = v(aims); if (m > dead) { let d = Math.atan2(b, a) - this.aim; d = Math.atan2(Math.sin(d), Math.cos(d)); this.aim += d * Math.min(.4, (.03 + .1 * Math.min(1, (m - dead) / .6)) * (me?.scoped ? S.aimz : S.aim)); this.aim = Math.atan2(Math.sin(this.aim), Math.cos(this.aim)); fire = !!this.right && (!on('shoot') || S.sshot) && (this.firing ? m > S.pull * .69 : m > S.pull && Math.abs(d) < .7); this.hold = 18; } } // thumbs tremble most near the middle, so the aim follows slowly there; shots wait until the gun has come round, and once they flow a small slip of the thumb does not stop them
    else if (this.touch) { if (this.hold > 0) this.hold--; else if (Math.abs(mx) > .25) { const flat = Math.cos(this.aim) * mx < 0; if (flat || !this.keep) this.aim = mx < 0 ? Math.PI : 0; this.keep = true; } }
    else if (this.mouse && me) { this.aim = Math.atan2(this.mouse.y - me.y, this.mouse.x - me.x); fire = this.mouse.fire; }
    this.firing = fire && !!this.right; if (shoot || shoot2) { fire = true; this.hold = 18; }
    return { mx: Math.round(mx * 100) / 100, my: Math.round(my * 100) / 100, aim: Math.round(this.aim * 1000) / 1000, fire, bomb: throwOf(this.bombs, this.kind), assist: this.touch && S.help, scope: this.scope, act: this.swaps & 255, take: this.takes & 15, both: this.boths & 15 };
  }
}
