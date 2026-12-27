// All sounds are synthesised, so the game ships no audio files.
let ac, out, noise, music = null;
export const sound = { on: localStorage.getItem('gb.sound') !== '0' };
export function setSound(on) { sound.on = on; localStorage.setItem('gb.sound', on ? '1' : '0'); if (out) out.gain.value = on ? .55 : 0; }
export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); const comp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = sound.on ? .55 : 0; out.connect(comp); comp.connect(ac.destination);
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
const FX = {
  gulti: v => { tone(520, 160, .11, .3 * v, 'triangle'); hiss(2400, 1, .06, .22 * v); },
  muri: v => { tone(900 + Math.random() * 300, 380, .04, .14 * v, 'square'); hiss(4200, 2, .03, .2 * v); },
  jilapi: v => { tone(300, 760, .16, .22 * v, 'triangle'); hiss(3000, 3, .1, .12 * v); },
  ilish: v => { hiss(500, .8, .4, .5 * v, 0, 'bandpass', 1800); tone(180, 90, .3, .3 * v, 'sawtooth'); },
  toss: v => tone(260, 520, .12, .2 * v, 'triangle'),
  boom: v => { tone(170, 32, .5, .8 * v); hiss(900, .6, .55, .75 * v, 0, 'lowpass', 90); for (let i = 0; i < 5; i++) hiss(3800, 4, .03, .16 * v, .1 + Math.random() * .25); },
  hit: v => { tone(210, 110, .08, .35 * v, 'square'); hiss(1500, 1, .05, .3 * v); },
  tick: v => tone(1300, 900, .05, .1 * v, 'triangle'),
  ko: v => { tone(740, 120, .5, .3 * v, 'triangle'); tone(420, 70, .55, .2 * v, 'sawtooth', .04); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .22, .24, 'triangle', i * .09)),
  get: () => { tone(620, 930, .09, .22, 'triangle'); tone(930, 1240, .12, .22, 'triangle', .07); },
  beep: () => tone(660, 660, .12, .25, 'square'), go: () => tone(990, 990, .35, .28, 'square'), tap: () => tone(480, 320, .05, .16, 'triangle'),
};
export function play(name, vol = 1) { if (ac && sound.on && vol > .03 && FX[name]) FX[name](vol); }
let jet;
export function jetSound(on) {
  if (!ac) return;
  if (!jet) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); jet = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = .7; jet.gain.value = 0; s.connect(f); f.connect(jet); jet.connect(out); s.start(); }
  jet.gain.setTargetAtTime(on ? .13 : 0, ac.currentTime, .05);
}
// Dhol loop for the menu: low "dha", high "na".
const BEAT = 'D..nN.D.D.nnN.N.';
export function dhol(on) {
  if (!on) { clearInterval(music); music = null; return; } if (music) return;
  let i = 0, next = 0;
  music = setInterval(() => {
    if (!ac || ac.state !== 'running' || !sound.on) { next = 0; return; }
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .25) { const c = BEAT[i++ % 16], at = next - ac.currentTime; if (c === 'D') { tone(130, 62, .26, .22, 'sine', at); hiss(300, 1, .05, .08, at); } else if (c !== '.') { tone(c === 'N' ? 420 : 350, 300, .08, c === 'N' ? .09 : .05, 'triangle', at); hiss(2200, 2, .04, c === 'N' ? .08 : .04, at); } next += .125; }
  }, 90);
}
