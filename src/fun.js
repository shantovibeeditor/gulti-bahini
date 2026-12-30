// The funny voices (src/fun): the list to tap on, and which ones belong to which moment of a match. No sound in here, so it can be tested without a browser.
/** Every clip: the name of its file, what the button says, and how long it is in ms. The file name is what travels between phones, so never rename one. */
export const TUNES = [['boss1', 'আরে বস ১', 1380], ['boss2', 'আরে বস ২', 1755], ['boss3', 'আরে বস ৩', 1240], ['boss4', 'আরে বস ৪', 2100], ['relax1', 'রিল্যাক্স ১', 2050], ['relax2', 'রিল্যাক্স ২', 1955], ['laugh', 'হাসি', 2595], ['pour1', 'ঢেলে দেই ১', 2625], ['pour2', 'ঢেলে দেই ২', 1045], ['pour3', 'ঢেলে দেই ৩', 2290], ['pour4', 'ঢেলে দেই ৪', 1855], ['dog1', 'কুকুর ১', 1780], ['dog2', 'কুকুর ২', 2040], ['vote', 'নির্বাচন', 1465]];
export const LONG = Object.fromEntries(TUNES.map(([k, , ms]) => [k, ms]));
export const goodTune = k => typeof k === 'string' && Object.hasOwn(LONG, k);
/** out: I am out, kill: I got somebody, win: I or my side won. */
export const MOMENTS = { out: ['dog1', 'boss2', 'dog2', 'pour4', 'boss4', 'boss3'], kill: ['laugh', 'pour2', 'boss1', 'relax2', 'relax1'], win: ['pour1', 'pour3'] };
/** Getting somebody can happen again and again: at most one laugh in this many ms, and never over another voice. */
export const REST = 5000;

/** Deals the clips of every moment like cards: all of them once before one comes again, never the same one twice in a row. */
export class Deck {
  constructor(rnd = Math.random) { this.rnd = rnd; this.left = {}; this.last = {}; this.at = -Infinity; this.end = -Infinity; }
  /** The clip for a moment, or '' when it is better to stay quiet. */
  pick(what, now) {
    if (what === 'kill' && (now < this.end || now - this.at < REST)) return ''; let d = this.left[what];
    if (!d?.length) { d = this.left[what] = [...MOMENTS[what]]; for (let i = d.length - 1; i > 0; i--) { const k = Math.floor(this.rnd() * (i + 1)); [d[i], d[k]] = [d[k], d[i]]; } if (d.length > 1 && d[d.length - 1] === this.last[what]) d.unshift(d.pop()); }
    const k = this.last[what] = d.pop(); if (what === 'kill') this.at = now; this.end = now + LONG[k]; return k;
  }
}
