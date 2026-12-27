// Menus and the main loop.
import './style.css';
import { Renderer, bn } from './render.js';
import { Input } from './input.js';
import { Demo, Host, Client } from './session.js';
import { hostRoom, joinRoom } from './net.js';
import { CHARS } from './art.js';
import { drawPortrait, item, peopleReady, headOf, ASSETS } from './real.js';
import { photoCard, MODEL } from './photo.js';
import { unlock, play, dhol, jetSound, sound, setSound } from './audio.js';
import { PUBLIC_URL } from './config.js';
import { GUN_Y } from './sim.js';

const $ui = document.getElementById('ui'), cv = document.getElementById('stage'), R = new Renderer(cv), input = new Input(cv, (x, y) => R.toStage(x, y));
const params = new URLSearchParams(location.search), toLatin = s => String(s).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
const me = { name: localStorage.getItem('gb.name') || '', char: Math.min(5, +(localStorage.getItem('gb.char') ?? Math.floor(Math.random() * 6)) || 0), face: localStorage.getItem('gb.face') || '' };
const who = () => ({ name: me.name.trim() || CHARS[me.char].bn, char: me.char, face: me.face });
let game = new Demo(me.face), playing = false, asking = false, lastCode = '', attempt = 0; R.headOf = id => headOf((loop.from || game).faces.get(id));

/** el('div.cls', {props}, ...children) */
function el(tag, props = {}, ...kids) {
  const [t, ...cls] = tag.split('.'), n = document.createElement(t); if (cls.length) n.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k in n && k !== 'list') n[k] = v; else n.setAttribute(k, v);
  n.append(...kids.flat().filter(k => k != null && k !== false)); return n;
}
const btn = (label, cls, fn, more = {}) => el('button.btn' + cls, { type: 'button', onclick: () => { unlock(); play('tap'); fn(); }, ...more }, label);
/** Head-and-shoulders picture of a character, with the player's photo when there is one. */
function face(i, size = 64, photo) { const c = el('canvas', { width: size * 2, height: size * 2 }), x = c.getContext('2d'); c.setAttribute('aria-hidden', 'true'); peopleReady.then(async () => { for (let n = 0; photo && !headOf(photo) && n < 40; n++) await new Promise(r => setTimeout(r, 50)); drawPortrait(x, i, size * 2, headOf(photo)); }); return c; }
const ARMS = [['pistol', 'পিস্তল', 'গুলি শেষ হয় না'], ['smg', 'এসএমজি', 'কাছে খুব দ্রুত'], ['ak', 'একে রাইফেল', 'সব দূরত্বে ভালো'], ['shotgun', 'শটগান', 'কাছে ভয়ংকর'], ['sniper', 'স্নাইপার', 'স্কোপে নিখুঁত'], ['rocket', 'রকেট লঞ্চার', 'বড় বিস্ফোরণ'], ['grenade', 'গ্রেনেড', 'হলুদ বোতামে'], ['cha', 'গরম চা', 'শক্তি ফেরায়']];
function icon(k) { const c = el('canvas', { width: 104, height: 72 }), x = c.getContext('2d'); x.translate(52, k === 'cha' ? 40 : 36); const q = k === 'cha' ? 1.7 : k === 'grenade' ? 1.9 : k === 'pistol' ? 2.7 : 1.6; x.scale(q, q); peopleReady.then(() => item(x, k, 1)); c.setAttribute('aria-hidden', 'true'); return c; }
const guide = () => el('ul.arms', {}, ARMS.map(([k, n, d]) => el('li', {}, icon(k), el('span', {}, el('b', {}, n), d))));
let turnedUI = false;
function show(...nodes) { $ui.replaceChildren(...nodes); layout(); }

function layout() {
  R.playing = playing; R.resize(); const w = innerWidth, h = innerHeight, t = turnedUI && h > w, W = t ? h : w, H = t ? w : h, s = getComputedStyle(document.getElementById('safe')), g = n => parseFloat(s[n]) || 0;
  Object.assign($ui.style, { width: W + 'px', height: H + 'px', transformOrigin: '0 0', transform: t ? `translateX(${w}px) rotate(90deg)` : 'none' }); $ui.className = (W > H ? 'land' : 'port') + (H < 430 ? ' short' : '');
  const [a, b, c, d] = [g('paddingTop'), g('paddingRight'), g('paddingBottom'), g('paddingLeft')], v = t ? { st: b, sr: c, sb: d, sl: a } : { st: a, sr: b, sb: c, sl: d }; for (const k in v) $ui.style.setProperty('--' + k, v[k] + 'px');
}
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250));

// ---------- screens ----------
function home(note) {
  playing = asking = turnedUI = false; input.on = false; if (!(game instanceof Demo)) { game.close(); game = new Demo(me.face); R.reset(); } jetSound(false); dhol(true); wake(false);
  const invite = (params.get('r') || '').replace(/\D/g, '').slice(0, 5);
  const name = el('input', { id: 'nm', maxLength: 12, value: me.name, placeholder: CHARS[me.char].bn, autocomplete: 'off', spellcheck: false, oninput: e => { me.name = e.target.value; localStorage.setItem('gb.name', me.name); } });
  const cast = el('div.cast', { role: 'group', 'aria-label': 'চরিত্র' }, CHARS.map((c, i) => el('button', { type: 'button', 'aria-pressed': String(i === me.char), onclick: () => { unlock(); play('tap'); me.char = i; localStorage.setItem('gb.char', i); mug.replaceChild(face(i, 60, me.face), mug.firstChild); name.placeholder = c.bn; [...cast.children].forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); } }, face(i, 56, me.face), c.bn)));
  const mug = el('button.mug', { type: 'button', onclick: () => { unlock(); play('tap'); askPhoto(); } }, face(me.char, 60, me.face), el('span', {}, el('b', {}, me.face ? 'ছবি বদলান' : 'নিজের মুখ দিন'), me.face ? 'এই মুখেই খেলবেন' : 'ছবি দিলে চরিত্রে আপনার মুখ'));
  const snd = el('button', { type: 'button', onclick: () => { setSound(!sound.on); unlock(); snd.textContent = sound.on ? 'শব্দ চালু' : 'শব্দ বন্ধ'; } }, sound.on ? 'শব্দ চালু' : 'শব্দ বন্ধ');
  show(el('div.screen', {}, el('div.title', {}, el('h1', {}, 'ইকু', el('span', {}, 'বাহিনী')), el('p', {}, 'নিজের মুখে, সবাই মিলে লড়াই')),
    el('div.board', {}, el('div.who', {}, mug, el('div', {}, el('label', { htmlFor: 'nm' }, 'আপনার নাম'), name)), cast, el('div.stack', {}, invite.length === 5 ? btn(`রুম ${invite} এ ঢুকুন`, '', () => connect(invite)) : null,
      el('div.row.go', {}, btn('রুম খুলুন', invite.length === 5 ? '.teal' : '', openRoom), btn('কোড দিয়ে ঢুকুন', '.teal', () => askCode())), btn('একা খেলুন', '.sun', () => { game.close(); game = new Host(who(), true, ui); game.sync(); }), note ? el('p.err', { role: 'alert' }, note) : null)), el('div.bar', {}, installHint(), snd)));
}
const inApp = !!window.Capacitor?.isNativePlatform?.() || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || !!navigator.standalone, UA = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // newer iPads call themselves a Mac
/** On the web version: iPhone and iPad users get the Home Screen steps, Android users the app file. */
function installHint() {
  if (inApp) return null;
  if (isIOS) return el('button.get', { type: 'button', onclick: () => { play('tap'); installCard(); } }, 'iPhone-এ ইনস্টল');
  if (/Android/.test(UA) && PUBLIC_URL) return el('button.get', { type: 'button', onclick: () => { location.href = PUBLIC_URL + 'gulti-bahini.apk'; } }, 'Android অ্যাপ');
  return null;
}
/** Small copies of the signs people have to look for on an iPhone. */
function sign(kind) {
  const c = el('canvas', { width: 80, height: 80 }), x = c.getContext('2d'); c.setAttribute('aria-hidden', 'true'); x.scale(2, 2); x.lineWidth = 2.4; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = '#0a63d8';
  if (kind === 'dots') for (const i of [11, 20, 29]) { x.beginPath(); x.arc(i, 20, 2.8, 0, 7); x.fill(); }
  else if (kind === 'share') { x.beginPath(); x.moveTo(15, 16); x.lineTo(10, 16); x.lineTo(10, 33); x.lineTo(30, 33); x.lineTo(30, 16); x.lineTo(25, 16); x.moveTo(20, 25); x.lineTo(20, 6); x.moveTo(14.5, 11); x.lineTo(20, 5.5); x.lineTo(25.5, 11); x.stroke(); }
  else { x.beginPath(); x.moveTo(13, 8); x.lineTo(27, 8); x.quadraticCurveTo(32, 8, 32, 13); x.lineTo(32, 27); x.quadraticCurveTo(32, 32, 27, 32); x.lineTo(13, 32); x.quadraticCurveTo(8, 32, 8, 27); x.lineTo(8, 13); x.quadraticCurveTo(8, 8, 13, 8); x.moveTo(20, 14); x.lineTo(20, 26); x.moveTo(14, 20); x.lineTo(26, 20); x.stroke(); }
  return c;
}
function installCard() {
  // pages opened inside Messenger, Facebook and the like have no "Add to Home Screen"
  const trapped = /FBAN|FBAV|FB_IAB|Instagram|Messenger|TikTok|musical_ly|Snapchat|Line\//.test(UA) || !/Safari\//.test(UA), url = location.origin + location.pathname, step = (k, ...t) => el('li', {}, k ? sign(k) : null, el('span', {}, ...t));
  if (trapped) { const b = btn('লিংক কপি করুন', '', async () => { try { await navigator.clipboard.writeText(url); b.textContent = 'কপি হয়েছে'; } catch { prompt('লিংকটা কপি করুন', url); } }); return show(card('আগে Safari-তে খুলুন', el('p.msg', {}, 'এই পাতা এখন অন্য অ্যাপের ভেতরে খোলা, এখান থেকে ইনস্টল হয় না। লিংকটা কপি করে Safari-তে খুলুন।'), el('div.row', {}, btn('পেছনে', '.plain', () => home()), b))); }
  show(card('iPhone-এ ইনস্টল', el('ol.steps', {}, step('dots', 'নিচে ', el('b', {}, 'তিন ফোঁটা'), ' চাপুন (না থাকলে বাদ)।'), step('share', el('b', {}, 'Share'), ' চাপুন।'), step('add', 'নিচে নেমে ', el('b', {}, 'Add to Home Screen'), ', তারপর ', el('b', {}, 'Add'), '।')),
    el('p.msg', { style: 'font-size:14px;margin:6px 0 8px' }, 'এরপর আইকন থেকে খুলে সেখানেই নাম আর ছবি দিন।'), btn('ঠিক আছে', '', () => home())));
}
function card(title, ...body) { return el('div.screen', {}, el('div.board', { role: 'dialog', 'aria-label': title }, el('h2', {}, title), ...body)); }

function askPhoto() { show(photoCard({ el, btn, card, char: me.char, old: me.face, done: f => { if (f !== undefined) { me.face = f; f ? localStorage.setItem('gb.face', f) : localStorage.removeItem('gb.face'); game.close(); game = new Demo(f); loop.bg = null; R.reset(); } home(); } })); }
async function openRoom() {
  const my = ++attempt; show(card('রুম খোলা হচ্ছে', el('p.msg.dots', {}, 'একটু অপেক্ষা করুন'), btn('বাতিল', '.plain', () => { attempt++; home(); })));
  const h = new Host(who(), false, ui);
  try { const room = await hostRoom(l => h.attach(l)); if (my !== attempt) { h.close(); room.close(); return; } h.room = room; game.close(); game = h; h.sync(); }
  catch { h.close(); if (my === attempt) home('রুম খোলা গেল না। ইন্টারনেট আছে কি না দেখে আবার চেষ্টা করুন।'); }
}
function askCode(err) {
  const box = el('input.codein', { id: 'cd', inputMode: 'numeric', maxLength: 5, autocomplete: 'off', placeholder: '•••••', oninput: () => { box.value = toLatin(box.value).replace(/\D/g, ''); go.disabled = box.value.length !== 5; }, onkeydown: e => { if (e.key === 'Enter' && !go.disabled) go.click(); } });
  const go = btn('ঢুকুন', '', () => connect(box.value), { disabled: true });
  show(card('রুমের কোড দিন', el('label', { htmlFor: 'cd' }, 'যে রুম খুলেছে তার ফোনে ৫টি সংখ্যা আছে'), box, el('p.err', { role: 'alert' }, err || ''), el('div.row', {}, btn('পেছনে', '.plain', () => home()), go))); if (err && lastCode) { box.value = lastCode; go.disabled = false; } box.focus();
}
async function connect(code) {
  const my = ++attempt; lastCode = code; show(card('রুমে ঢুকছেন', el('p.msg.dots', {}, `রুম ${code} খোঁজা হচ্ছে`), btn('বাতিল', '.plain', () => { attempt++; home(); })));
  try { const l = await joinRoom(code, { force: params.get('net') || undefined }); if (my !== attempt) { l.close(); return; } game.close(); game = new Client(l, who(), ui); }
  catch (e) { if (my === attempt) askCode(e.message === 'offline' ? 'ইন্টারনেট পাওয়া যাচ্ছে না।' : 'এই কোডে কোনো রুম পাওয়া গেল না। কোডটা মিলিয়ে দেখুন।'); }
}
async function share(code) {
  const url = (PUBLIC_URL || location.origin + location.pathname) + '?r=' + code, text = `ইকু বাহিনী খেলতে আসো! রুম কোড: ${code}`;
  if (navigator.share) { try { await navigator.share({ title: 'ইকু বাহিনী', text, url }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  try { await navigator.clipboard.writeText(text + '\n' + url); return 'copied'; } catch { return false; }
}
function seg(label, opts, val, on, pick) { return el('div.opt', {}, el('div.lbl', {}, label), el('div.seg', { role: 'group', 'aria-label': label }, opts.map(([v, t]) => el('button', { type: 'button', disabled: !on, 'aria-pressed': String(v === val), onclick: () => { play('tap'); pick(v); } }, t)))); }

const ui = {
  lobby(L, g) {
    if (g !== game && !(g instanceof Client)) return; if (playing && g.phase === 'play') return; playing = turnedUI = asking = false; input.on = false; jetSound(false); dhol(false); const host = g instanceof Host, solo = host && g.solo, S = L.set, set = o => g.change(o);
    const people = L.people.map(([id, name, char]) => el('li' + (id === g.meId ? '.me' : ''), {}, face(char, 34, g.faces.get(id)), el('span', {}, name))); if (!solo && people.length < 8) people.push(el('li.empty', {}, 'আরও ' + bn(8 - people.length) + ' জন ঢুকতে পারবে'));
    const sh = !solo && host && btn('লিংক পাঠান', '.sun.small', async () => { const r = await share(g.room.code); if (r === 'copied') { sh.textContent = 'কপি হয়েছে'; setTimeout(() => sh.textContent = 'লিংক পাঠান', 1800); } });
    const left = solo ? el('div', {}, el('h2', {}, 'একা খেলুন'), el('p.msg', {}, input.touch ? 'বাঁ আঙুলে চলুন আর উড়ুন, ডান আঙুলে তাক করলেই গুলি।' : 'WASD চলা আর ওড়া, মাউসে গুলি, E গ্রেনেড, R রিলোড, Q বন্দুক বদল, F স্কোপ।'), guide())
      : el('div', {}, el('div.row', { style: 'align-items:center' }, el('div', {}, el('div.lbl', {}, 'রুম কোড'), el('p.code', {}, host ? g.room.code : lastCode)), sh ? el('div', { style: 'flex:none' }, sh) : null), el('ul.people', {}, people));
    const right = el('div', {}, seg('ম্যাপ', [['nodi', 'নদী-পাহাড়'], ['chhad', 'ঢাকার ছাদ'], ['gram', 'পুকুরপাড়']], S.map, host, v => set({ map: v })), el('div.two', {}, seg('সময়', [[2, '২ মি.'], [3, '৩ মি.'], [5, '৫ মি.']], S.min, host, v => set({ min: v })), seg('বটের জোর', [[0, 'সহজ'], [1, 'মাঝারি'], [2, 'কঠিন']], S.level, host, v => set({ level: v }))),
      seg('কম্পিউটার খেলোয়াড় (বট)', (solo ? [1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5]).map(n => [n, bn(n)]), S.bots, host, v => set({ bots: v })),
      el('div.row', { style: 'margin-top:9px' }, btn('বের হন', '.plain', () => home(), { style: 'flex:0 0 34%' }), host ? btn('খেলা শুরু', '', () => g.start(), { disabled: !solo && L.people.length + S.bots < 2 }) : el('p.msg', { style: 'margin:6px 0 0' }, 'হোস্ট শুরু করলেই খেলা শুরু হবে।')));
    show(el('div.screen', {}, el('div.board.wide', {}, el('div.lob', {}, left, right))));
  },
  play() { playing = turnedUI = true; asking = false; input.fresh(); input.on = true; dhol(false); R.reset(); R.lastN = 0; show(); wake(true); if (input.touch && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); },
  over(list, mine, g) {
    input.on = false; input.reset(); jetSound(false); turnedUI = true; const host = g instanceof Host, won = list[0]?.[0] === mine; if (won) play('win');
    show(el('div.screen', {}, el('div.board', {}, el('h2', {}, won ? 'আপনি চ্যাম্পিয়ন!' : `${list[0]?.[1]} চ্যাম্পিয়ন!`), el('ol.rank', {}, list.slice(0, 5).concat(list.slice(5).filter(r => r[0] === mine)).map(r => el('li' + (r[0] === mine ? '.me' : ''), {}, el('i', {}, bn(list.indexOf(r) + 1)), face(r[2], 40, g.faces.get(r[0])), el('span', {}, r[1]), el('b', {}, bn(r[3])), el('small', {}, bn(r[4]) + ' বার আউট')))),
      el('div.row', {}, btn('বের হন', '.plain', () => home()), host ? btn('আবার খেলুন', '', () => g.toLobby()) : el('p.msg', {}, 'হোস্ট আবার শুরু করবে।')))));
  },
  lost() { turnedUI = playing; input.on = false; jetSound(false); show(card('সংযোগ কেটে গেছে', el('p.msg', {}, 'নেট বা হোস্টের ফোন বন্ধ হয়ে থাকতে পারে।'), el('div.row', {}, btn('বের হন', '.plain', () => home()), btn('আবার ঢুকুন', '', () => { playing = turnedUI = false; const c = lastCode; game = new Demo(me.face); R.reset(); connect(c); })))); game = new Demo(me.face); R.reset(); },
  full() { home('রুমে ৮ জন হয়ে গেছে, আর জায়গা নেই।'); }, ended() { home('হোস্ট রুম বন্ধ করে দিয়েছে।'); },
};
function askLeave() { if (asking) return; asking = true; input.reset(); input.on = false; const back = () => { asking = false; input.on = true; show(); }; show(card('খেলা ছেড়ে যাবেন?', el('p.msg', {}, game instanceof Host && !game.solo ? 'আপনি হোস্ট, বের হলে সবার খেলা বন্ধ হয়ে যাবে।' : 'এই খেলার স্কোর থাকবে না।'), el('div.row', {}, btn('বের হন', '.plain', () => home()), btn('খেলতে থাকুন', '', back)))); }

// ---------- loop ----------
let lock = null; async function wake(on) { try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { /* not supported */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) wake(true); }); addEventListener('pointerdown', unlock); addEventListener('keydown', e => { if (e.key === 'Escape' && playing && !asking && game.phase === 'play') askLeave(); });
let prev = performance.now(), last = null;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, Math.max(0, (now - prev) / 1000)); prev = now;
  const live = game instanceof Demo || (playing && game.phase === 'play'), at = p => { return R.toScreen(p.x, p.y + GUN_Y); };
  if (live) { loop.from = game; last = game.frame(dt, input, (e, v) => R.events(e, v), at); if (last.fresh) R.reset(); last.leave = askLeave; } else if (!playing) { loop.from = loop.bg ||= new Demo(me.face); last = loop.bg.frame(dt, input, (e, v) => R.events(e, v), at); if (last.fresh) R.reset(); }
  if (last) R.frame(last, dt, input);
}
if (params.has('debug')) window.gb = { get game() { return game; }, R, input, get view() { return last; } };
Promise.race([Promise.all(['800 40px "Baloo Da 2"', '600 16px "Baloo Da 2"'].map(f => document.fonts.load(f, 'গুলতি abc 123'))), new Promise(r => setTimeout(r, 2500))]).then(() => { home(); requestAnimationFrame(loop); });
if ('serviceWorker' in navigator && import.meta.env.PROD && !window.Capacitor?.isNativePlatform?.()) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
  // opened from its icon: fetch everything once, so it also starts and plays alone without internet
  if (inApp) setTimeout(async () => { await navigator.serviceWorker.ready; const own = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && !u.endsWith('sw.js')); for (const u of new Set([location.pathname, ...own, ...ASSETS, MODEL])) try { await fetch(u); } catch { return; } }, 5000);
}
