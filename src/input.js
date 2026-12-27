// Touch sticks, mouse and keyboard, all turned into one input: move, aim, fire, bomb.
const R = 58, keys = new Set();
/** How strongly the sticks react. reach: how far a thumb travels for full speed, walk: share of the running speed, aim: how quickly the gun follows. */
const FEEL = [{ bn: 'ধীর', reach: 80, walk: .8, aim: .6 }, { bn: 'মাঝারি', reach: 68, walk: 1, aim: 1 }, { bn: 'দ্রুত', reach: 56, walk: 1, aim: 1.8 }];
const kept = () => { try { return FEEL[localStorage.getItem('gb.feel')] || FEEL[1]; } catch { return FEEL[1]; } };
export let feel = kept();
export function nextFeel() { const i = (FEEL.indexOf(feel) + 1) % FEEL.length; feel = FEEL[i]; try { localStorage.setItem('gb.feel', i); } catch { /* private window */ } return feel; }
export class Input {
  constructor(cv, toStage) {
    this.toStage = toStage; this.left = this.right = null; this.aim = 0; this.bombs = this.swaps = this.loads = 0; this.scope = false; this.mouse = null; this.touch = matchMedia('(pointer: coarse)').matches; this.buttons = []; this.on = false;
    const o = { passive: false };
    cv.addEventListener('pointerdown', e => this.down(e), o); window.addEventListener('pointermove', e => this.move(e), o);
    for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, e => this.up(e), o);
    for (const n of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart']) cv.addEventListener(n, e => e.preventDefault(), o);
    window.addEventListener('keydown', e => { if (!this.on || e.target.tagName === 'INPUT') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat && (e.code === 'KeyE' || e.code === 'KeyG' || e.code === 'Space')) this.bombs++; if (!e.repeat) { if (e.code === 'KeyR') this.loads++; if (e.code === 'KeyQ') this.swaps++; if (e.code === 'KeyF' || e.code === 'ShiftLeft') this.scope = !this.scope; } keys.add(e.code); });
    window.addEventListener('keyup', e => keys.delete(e.code)); window.addEventListener('blur', () => this.reset());
  }
  /** New match: the host counts presses from zero again. */
  fresh() { this.reset(); this.bombs = this.swaps = this.loads = 0; this.scope = false; }
  reset() { keys.clear(); this.left = this.right = null; if (this.mouse) this.mouse.fire = false; }
  down(e) {
    if (!this.on) return; e.preventDefault();
    const [x, y, W] = this.toStage(e.clientX, e.clientY);
    for (const b of this.buttons) if (Math.hypot(x - b.x, y - b.y) < b.r + 8) { b.tap(); return; }
    if (e.pointerType === 'mouse') { this.touch = false; this.mouse = { x, y, fire: e.button === 0 }; if (e.button === 2) { this.scope = !this.scope; this.mouse.fire = false; } return; }
    this.touch = true; const s = { id: e.pointerId, ox: x, oy: y, x, y };
    if (x < W * .45) this.left = s; else if (!this.right) this.right = s;
  }
  move(e) {
    if (!this.on) return; const [x, y] = this.toStage(e.clientX, e.clientY);
    if (e.pointerType === 'mouse') { this.mouse = { x, y, fire: this.mouse?.fire || false }; return; }
    for (const s of [this.left, this.right]) if (s && s.id === e.pointerId) { s.x = x; s.y = y; const d = Math.hypot(x - s.ox, y - s.oy); if (d > R * 1.5) { const k = (d - R * 1.5) / d; s.ox += (x - s.ox) * k; s.oy += (y - s.oy) * k; } }
  }
  up(e) { if (e.pointerType === 'mouse') { if (this.mouse) this.mouse.fire = false; return; } if (this.left?.id === e.pointerId) this.left = null; if (this.right?.id === e.pointerId) this.right = null; }
  /** me = where my character is on the stage, for mouse aiming. */
  read(me) {
    let mx = 0, my = 0, fire = false;
    const k = (...n) => n.some(c => keys.has(c));
    if (k('KeyA', 'ArrowLeft')) mx--; if (k('KeyD', 'ArrowRight')) mx++; if (k('KeyW', 'ArrowUp')) my--; if (k('KeyS', 'ArrowDown')) my++;
    const v = s => { const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy), m = Math.min(1, d / feel.reach); return d < 9 ? [0, 0, 0] : [dx / d * m, dy / d * m, m]; };
    if (this.left) { const [a, b, m] = v(this.left); if (m) { mx = Math.sign(a) * Math.min(1, Math.abs(a) * 1.15) ** 1.3; my = b < 0 && b > -.4 ? 0 : b; } } // a small push walks slowly, and a sideways thumb does not jump
    if (this.right) { const [a, b, m] = v(this.right); if (m > .2) { let d = Math.atan2(b, a) - this.aim; d = Math.atan2(Math.sin(d), Math.cos(d)); this.aim += d * Math.min(.5, (.05 + .17 * Math.min(1, (m - .2) / .6)) * feel.aim); this.aim = Math.atan2(Math.sin(this.aim), Math.cos(this.aim)); fire = m > .6 && Math.abs(d) < .7; this.hold = 18; } } // thumbs tremble most near the middle, so the aim follows slowly there; shots wait until the gun has come round
    else if (this.touch) { if (this.hold > 0) this.hold--; else if (Math.abs(mx) > .25) { const flat = Math.cos(this.aim) * mx < 0; if (flat || !this.keep) this.aim = mx < 0 ? Math.PI : 0; this.keep = true; } }
    else if (this.mouse && me) { this.aim = Math.atan2(this.mouse.y - me.y, this.mouse.x - me.x); fire = this.mouse.fire; }
    mx *= feel.walk;
    return { mx: Math.round(mx * 100) / 100, my: Math.round(my * 100) / 100, aim: Math.round(this.aim * 1000) / 1000, fire, bomb: this.bombs, assist: this.touch, scope: this.scope, act: (this.swaps & 15) | (this.loads & 15) << 4 };
  }
}
export const STICK = R;
