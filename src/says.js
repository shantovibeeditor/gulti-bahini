// What players can tell each other during a match with two taps: a few words and smileys, never free text, so it is safe with strangers too.
/** word: only the own side gets it in a team match, smileys go to everybody. call: computer players of the own side come to whoever says it. The place in this list is what travels, so only add at the end. */
export const SAYS = [{ s: 'বাঁচাও!', word: true, call: true }, { s: 'এদিকে আসো', word: true, call: true }, { s: 'শাবাশ', word: true }, { s: '😂' }, { s: '😎' }, { s: '😭' }, { s: '😡' }, { s: '👍' }, { s: '❤️' }];
export const HELPME = 0, OKAY = 7, HEART = 8;
/** Seconds a bubble stays. */
export const STAY = 2.8;
export const goodSay = n => Number.isInteger(n) && !!SAYS[n];

/** Keeps anybody from flooding the screen: `most` in a row, one more every `refill` ms, and never two within `gap` ms. */
export class Talk {
  constructor(most = 4, refill = 2500, gap = 700) { Object.assign(this, { most, refill, gap }); this.at = new Map(); }
  may(id, now) {
    const q = this.at.get(id) || { n: this.most, t: -Infinity }, n = Math.min(this.most, q.n + (now - q.t) / this.refill); if (now - q.t < this.gap || n < 1) return false;
    this.at.set(id, { n: n - 1, t: now }); return true;
  }
}
