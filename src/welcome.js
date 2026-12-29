// The install page people see when they open the link, and the invite card.
import { qrCanvas } from './qr.js';

/** A small phone: a pill at the top for iPhone, a dot for Android. */
function phone(kind, light) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 72; c.height = 96; c.setAttribute('aria-hidden', 'true'); x.lineWidth = 7; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = light ? '#fff' : '#2a1030';
  const box = (l, t, w, h, r) => { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); };
  box(12, 6, 48, 84, 11); x.stroke(); if (kind === 'ios') { box(26, 16, 20, 6, 3); x.fill(); } else { x.beginPath(); x.arc(36, 19, 4, 0, 7); x.fill(); } x.beginPath(); x.moveTo(36, 38); x.lineTo(36, 64); x.moveTo(26, 55); x.lineTo(36, 65); x.lineTo(46, 55); x.stroke(); return c;
}

export function landing({ el, btn, isIOS, isAndroid, code, ios, android, playHere, join }) {
  const store = (kind, main, fn) => { const b = btn('', '.store' + (main ? '' : '.plain'), fn); b.append(phone(kind, main), el('span', {}, el('small', {}, kind === 'ios' ? 'iPhone ও iPad' : 'সব Android ফোন'), kind === 'ios' ? 'iPhone-এ ইনস্টল' : 'Android-এ ইনস্টল')); return b; };
  const both = [store('ios', !isAndroid && !code, ios), store('android', !isIOS && !code, android)]; if (isAndroid) both.reverse();
  const shot = (n, t) => el('figure', {}, el('img', { src: `./shot-${n}.webp`, alt: '', width: 844, height: 390, loading: 'lazy' }), el('figcaption', {}, t));
  return el('div.screen.land-page', {}, el('div.hero', {},
    el('div.title', {}, el('img.app', { src: './icon-192.png', alt: '', width: 84, height: 84 }), el('h1', {}, 'ইকু', el('span', {}, 'বাহিনী')), el('p', {}, 'নিজের মুখে, সবাই মিলে লড়াই')),
    code ? el('div.board.call', {}, el('h2', {}, 'আপনাকে খেলতে ডেকেছে!'), el('p.msg', {}, 'রুম কোড ', el('b', {}, code)), btn('এখনই রুমে ঢুকুন', '', () => join(code)), el('p.tiny', {}, 'ইনস্টল করলে অ্যাপে এই কোড দিয়ে ঢুকবেন।')) : null,
    el('div.stores', {}, both), code ? null : el('button.link', { type: 'button', onclick: playHere }, 'ইনস্টল ছাড়াই ব্রাউজারে খেলুন')),
  el('div.shots', {}, shot(1, 'বরফের দেশে রকেটের লড়াই'), shot(2, 'পিরামিডের ভেতরে দুই হাতে দুই বন্দুক'), shot(3, 'ছয়টা ম্যাপ, বারো রকম বন্দুক আর জেটপ্যাক')));
}

/** QR for people sitting next to you, WhatsApp and a link for everyone else. */
export function inviteCard({ el, btn, url, text, code, native, close }) {
  const all = text + '\n' + url, copy = btn('লিংক কপি করুন', '.plain', async () => { try { await navigator.clipboard.writeText(all); copy.textContent = 'কপি হয়েছে'; } catch { prompt('লিংকটা কপি করুন', url); } setTimeout(() => { copy.textContent = 'লিংক কপি করুন'; }, 1800); });
  const wa = btn('WhatsApp-এ পাঠান', '.teal', () => { const u = 'https://wa.me/?text=' + encodeURIComponent(all); native ? location.href = u : window.open(u, '_blank', 'noopener'); });
  const more = navigator.share ? btn('অন্য অ্যাপে পাঠান', '.sun', () => navigator.share({ title: 'ইকু বাহিনী', text, url }).catch(() => {})) : null;
  return el('div.screen.sheet', { onclick: e => { if (e.target === e.currentTarget) close(); } }, el('div.board', { role: 'dialog', 'aria-label': 'বন্ধুদের ডাকুন' }, el('button.x', { type: 'button', 'aria-label': 'বন্ধ করুন', onclick: close }, '×'), el('h2', {}, 'বন্ধুদের ডাকুন'),
    el('div.scan', {}, qrCanvas(url, 8), el('div', {}, code ? el('p.code', {}, code) : null, el('p.msg', {}, code ? 'ক্যামেরা দিয়ে স্ক্যান করলেই এই রুমে ঢুকবে, অথবা কোডটা বলুন।' : 'পাশে থাকলে ক্যামেরা দিয়ে স্ক্যান করতে বলুন।'))), el('div.stack', {}, wa, more, copy)));
}
