// All sounds of the match are synthesised; only the funny voices (src/fun) are recordings.
let ac, out, mix, funny, noise, music = null, now1 = null;
import { S } from './settings.js';
import { Deck, LONG, TUNES } from './fun.js';
const FILES = import.meta.glob('./fun/*.wav', { eager: true, query: '?url', import: 'default' }), clips = new Map(), raw = new Map(), deck = new Deck();
/** Addresses of the funny voices, for phones that keep the whole game. */
export const VOICES = Object.values(FILES);
const load = k => { if (!raw.has(k)) raw.set(k, fetch(FILES[`./fun/${k}.wav`]).then(r => { if (!r.ok) throw new Error(k); return r.arrayBuffer(); }).catch(e => { raw.delete(k); throw e; })); return raw.get(k); };
/** Fetches the funny voices quietly. The game never waits for them and goes on without them. */
export async function fetchFun() { for (const [k] of TUNES) await load(k).catch(() => {}); open(); }
const opening = new Set();
function open() { if (ac) for (const [k] of TUNES) if (!clips.has(k) && !opening.has(k)) { opening.add(k); load(k).then(b => new Promise((y, n) => ac.decodeAudioData(b.slice(0), y, n))).then(b => clips.set(k, b)).catch(() => {}).finally(() => opening.delete(k)); } }
export const sound = { on: S.vol > 0 };
/** After the loudness in the settings has changed. */
export function setSound() { sound.on = S.vol > 0; if (out) { out.gain.value = .55 * S.vol; funny.gain.value = .85 * S.vol * S.vfun; } }
export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); const comp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = .55 * S.vol; mix = ac.createGain(); out.connect(mix); mix.connect(comp); funny = ac.createGain(); funny.gain.value = .85 * S.vol * S.vfun; funny.connect(comp); comp.connect(ac.destination); open();
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
function tone(f0, f1, dur, vol, type = 'sine', at = 0) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
}
function hiss(freq, q, dur, vol, at = 0, type = 'bandpass', to = freq) {
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
/** Gun shot: a sharp crack, a falling body of noise and a low thump. */
function shotSound(v, bright, len, low) { hiss(bright * 1.6, .7, .018, .6 * v, 0, 'highpass'); hiss(bright, .5, len, .62 * v, 0, 'lowpass', 260); tone(low, 42, len * .7, .5 * v); }
const FX = {
  pistol: v => shotSound(v * .8, 2600, .13, 190),
  smg: v => shotSound(v * .55, 3200, .08, 240),
  ak: v => shotSound(v * .8, 2200, .15, 150),
  shotgun: v => { shotSound(v * 1.15, 1500, .32, 110); hiss(2600, 3, .04, .22 * v, .34); hiss(1900, 3, .05, .24 * v, .46); },
  uzi: v => shotSound(v * .5, 3600, .07, 270),
  magnum: v => { shotSound(v * 1.1, 2400, .26, 120); hiss(900, .7, .35, .14 * v, .05, 'lowpass', 200); },
  m4: v => shotSound(v * .72, 2900, .11, 180),
  mini: v => { shotSound(v * .5, 2500, .07, 170); hiss(5200, 6, .03, .08 * v, .02); },
  flame: v => { hiss(620, .6, .2, .34 * v, 0, 'lowpass', 220); hiss(1500, 1.2, .1, .1 * v, .02); },
  laser: v => { tone(2100, 260, .24, .26 * v, 'sawtooth'); tone(3200, 700, .12, .14 * v, 'square'); hiss(5200, 2, .1, .2 * v); tone(140, 60, .2, .25 * v); },
  sniper: v => { shotSound(v * 1.25, 3400, .42, 130); hiss(700, .7, .7, .16 * v, .06, 'lowpass', 160); },
  rocket: v => { hiss(420, .8, .7, .6 * v, 0, 'bandpass', 1500); tone(120, 60, .35, .4 * v); },
  load: v => { hiss(3000, 5, .03, .35 * v); hiss(1700, 4, .05, .35 * v, .16); tone(900, 600, .03, .08 * v, 'square', .17); },
  head: v => { tone(1500, 1450, .16, .24 * v, 'triangle'); hiss(3500, 2, .05, .25 * v); },
  toss: v => tone(260, 520, .12, .2 * v, 'triangle'),
  boom: v => { tone(170, 32, .5, .8 * v); hiss(900, .6, .55, .75 * v, 0, 'lowpass', 90); for (let i = 0; i < 5; i++) hiss(3800, 4, .03, .16 * v, .1 + Math.random() * .25); },
  cloud: v => { hiss(2600, .6, 1.1, .5 * v, 0, 'bandpass', 700); tone(300, 120, .12, .2 * v, 'triangle'); },
  hit: v => { tone(210, 110, .08, .35 * v, 'square'); hiss(1500, 1, .05, .3 * v); },
  tick: v => tone(1300, 900, .05, .1 * v, 'triangle'),
  ko: v => { tone(740, 120, .5, .3 * v, 'triangle'); tone(420, 70, .55, .2 * v, 'sawtooth', .04); },
  down: v => { tone(330, 90, .38, .3 * v, 'triangle'); hiss(500, .8, .16, .35 * v, .2, 'lowpass', 160); },
  say: v => { tone(560, 760, .07, .2 * v, 'triangle'); tone(760, 980, .08, .16 * v, 'triangle', .06); },
  call: v => { tone(700, 1050, .13, .26 * v, 'triangle'); tone(700, 1250, .2, .26 * v, 'triangle', .16); },
  up: v => [392, 523, 784].forEach((f, i) => tone(f, f * 1.02, .16, .22 * v, 'triangle', i * .07)),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .22, .24, 'triangle', i * .09)),
  get: () => { tone(620, 930, .09, .22, 'triangle'); tone(930, 1240, .12, .22, 'triangle', .07); },
  round: () => [392, 523, 659].forEach((f, i) => tone(f, f, .2, .22, 'triangle', i * .11)),
  beep: () => tone(660, 660, .12, .25, 'square'), go: () => tone(990, 990, .35, .28, 'square'), tap: () => tone(480, 320, .05, .16, 'triangle'),
};
const GUNS = new Set(['pistol', 'smg', 'ak', 'shotgun', 'sniper', 'rocket', 'uzi', 'magnum', 'm4', 'mini', 'flame', 'laser', 'load', 'toss', 'boom', 'cloud']);
export function play(name, vol = 1) { const k = GUNS.has(name) ? S.vgun : S.vfx; if (ac && sound.on && vol * k > .03 && FX[name]) { const all = out; if (k < 1) { out = ac.createGain(); out.gain.value = k; out.connect(all); } FX[name](vol); out = all; } }
/** Stops the funny voice softly. */
export function hushFun() { if (!now1) return; const { s, g } = now1, t = ac.currentTime; now1 = null; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(0, t + .06); s.stop(t + .07); mix.gain.cancelScheduledValues(t); mix.gain.setTargetAtTime(1, t, .08); }
/** Plays one funny voice at once, everything else turned down under it. A new one takes the place of the one before. False when it is not ready. */
export function tune(k) {
  const b = clips.get(k); if (!b || !ac || ac.state !== 'running' || !sound.on || !S.vfun) return false; hushFun(); const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime, end = t + b.duration;
  s.buffer = b; g.gain.setValueAtTime(1, t); g.gain.setValueAtTime(1, end - .08); g.gain.linearRampToValueAtTime(0, end); s.connect(g); g.connect(funny); s.start(t); mix.gain.cancelScheduledValues(t); mix.gain.setTargetAtTime(.4, t, .03); mix.gain.setTargetAtTime(1, end - .05, .15);
  const me = now1 = { s, g }; s.onended = () => { if (now1 === me) now1 = null; }; return true;
}
/** A funny voice for a moment of the match: 'out', 'kill' or 'win'. */
export function fun(what) { if (!sound.on || !S.vfun || !clips.size) return; const k = deck.pick(what, performance.now()); if (k) tune(k); }
let jet;
export function jetSound(on) {
  if (!ac) return;
  if (!jet) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); jet = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = .7; jet.gain.value = 0; s.connect(f); f.connect(jet); jet.connect(out); s.start(); }
  jet.gain.setTargetAtTime(on ? .13 * S.vjet : 0, ac.currentTime, .05);
}
// Dhol loop for the menu: low "dha", high "na".
const BEAT = 'D..nN.D.D.nnN.N.';
export function dhol(on) {
  if (!on) { clearInterval(music); music = null; return; } if (music) return;
  let i = 0, next = 0;
  music = setInterval(() => {
    if (!ac || ac.state !== 'running' || !sound.on || !S.vmus) { next = 0; return; } const m = S.vmus;
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .25) { const c = BEAT[i++ % 16], at = next - ac.currentTime; if (c === 'D') { tone(130, 62, .26, .22 * m, 'sine', at); hiss(300, 1, .05, .08 * m, at); } else if (c !== '.') { tone(c === 'N' ? 420 : 350, 300, .08, (c === 'N' ? .09 : .05) * m, 'triangle', at); hiss(2200, 2, .04, (c === 'N' ? .08 : .04) * m, at); } next += .125; }
  }, 90);
}
