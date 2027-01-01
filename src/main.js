// Menus and the main loop.
import './style.css';
import { Renderer, bn } from './render.js';
import { Input } from './input.js';
import { Demo, Host, Client, botsFor, TEAM_SIZE } from './session.js';
import { hostRoom, joinRoom } from './net.js';
import { Online } from './online.js';
import { Here } from './here.js';
import { landing, inviteCard } from './welcome.js';
import { qrCanvas } from './qr.js';
import { CHARS, GUNBN, TEAM, BOMBBN, dress } from './art.js';
import { drawPortrait, item, peopleReady, headOf, ASSETS, MAPSHEET } from './real.js';
import { MAPBN } from './maps.js';
import { check, waiting, update, started } from './update.js';
import { photoCard, MODEL } from './photo.js';
import { unlock, play, dhol, jetSound, tune, fun, hushFun, fetchFun, VOICES } from './audio.js';
import { TUNES, LONG } from './fun.js';
import { setupScreen, arranger } from './setup.js';
import { S, place, on, corner } from './settings.js';
import { PUBLIC_URL, SHOWN } from './config.js';
import { GUN_Y, Sim, WEAPONS, OUTS, WINS, zoomOf, lifeLeft } from './sim.js';

const $ui = document.getElementById('ui'), cv = document.getElementById('stage'), R = new Renderer(cv), input = new Input(cv, (x, y) => R.toStage(x, y)); input.onSay = n => { if (playing && !asking && game.say && !game.say(n)) R.nope = .5; };
const params = new URLSearchParams(location.search), LANE = params.get('lane') || '', toLatin = s => String(s).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
const me = { name: localStorage.getItem('gb.name') || '', char: Math.min(5, +(localStorage.getItem('gb.char') ?? Math.floor(Math.random() * 6)) || 0), face: localStorage.getItem('gb.face') || '', open: localStorage.getItem('gb.open') === '1' };
const who = () => ({ name: me.name.trim() || CHARS[me.char].bn, char: me.char, face: me.face, shy: !me.open });
let game = new Demo(me.face), playing = false, asking = false, lastCode = '', attempt = 0, online = null, sheet = null, ranked = null; R.headOf = id => headOf((loop.from || game).faceOf(id));

/** el('div.cls', {props}, ...children) */
function el(tag, props = {}, ...kids) {
  const [t, ...cls] = tag.split('.'), n = document.createElement(t); if (cls.length) n.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k in n && k !== 'list') n[k] = v; else n.setAttribute(k, v);
  n.append(...kids.flat().filter(k => k != null && k !== false)); return n;
}
const btn = (label, cls, fn, more = {}) => el('button.btn' + cls, { type: 'button', onclick: () => { unlock(); play('tap'); fn(); }, ...more }, label);
/** Head-and-shoulders picture of a character, with the player's photo when there is one. */
function face(i, size = 64, photo) { const c = el('canvas', { width: size * 2, height: size * 2 }), x = c.getContext('2d'); c.setAttribute('aria-hidden', 'true'); peopleReady.then(async () => { for (let n = 0; photo && !headOf(photo) && n < 40; n++) await new Promise(r => setTimeout(r, 50)); drawPortrait(x, i, size * 2, headOf(photo)); }); return c; }
const ARMS = [['pistol', 'সবার শুরুর বন্দুক'], ['uzi', 'কাছে খুব দ্রুত'], ['magnum', 'ধীর, কিন্তু জোরে লাগে'], ['smg', 'মাঝারি দূরে দ্রুত'], ['ak', 'সব দূরত্বে ভালো'], ['m4', 'স্কোপে দূরেও ভালো'], ['shotgun', 'কাছে ভয়ংকর'], ['mini', 'একটু ঘুরে তারপর ঝড়'], ['flame', 'একদম কাছে আগুন'], ['laser', 'একসাথে অনেকের গায়ে লাগে'], ['sniper', 'সবচেয়ে দূরে যায়'], ['rocket', 'বড় বিস্ফোরণ'], ['grenade', 'হলুদ বোতামে', BOMBBN.grenade], ['smoke', 'ভেতরে লুকানো যায়', BOMBBN.smoke], ['gas', 'ভেতরে থাকলে শক্তি কমে', BOMBBN.gas], ['cha', 'শক্তি ফেরায়', 'গরম চা']].map(([k, d, n]) => [k, n || GUNBN[k], WEAPONS[k]?.one ? d + ', দুই হাতে নেওয়া যায়' : d]);
function icon(k) { const c = el('canvas', { width: 104, height: 72 }), x = c.getContext('2d'); x.translate(52, k === 'cha' ? 40 : 36); const q = k === 'cha' ? 1.7 : BOMBBN[k] ? 1.9 : k === 'pistol' ? 2.5 : k === 'uzi' || k === 'magnum' ? 2 : 1.6; x.scale(q, q); peopleReady.then(() => item(x, k, 1)); c.setAttribute('aria-hidden', 'true'); return c; }
const LIFT = 'দলের কেউ পড়ে গেলে পাশে গিয়ে দাঁড়ান, সে আবার উঠবে।';
const guide = () => el('ul.arms', {}, ARMS.map(([k, n, d]) => el('li', {}, icon(k), el('span', {}, el('b', {}, n), d))));
let turnedUI = false;
/** A sheet (the invite card) stays on top while the screen under it changes. */
let editor = null, still = null; // still: the quiet scene behind the editor when no match is running
let backTo = null, root = null; // backTo: what the phone's back button does on this screen, root: the first screen it ends at
function show(...nodes) { editor?.stop(); editor = null; ranked = null; backTo = null; hold(true); $ui.replaceChildren(...nodes, ...(sheet ? [sheet] : [])); paint(); layout(); }
function lay(node) { sheet?.remove(); sheet = node; if (node) { $ui.append(node); layout(); } }
/** How many people have the game open: a short line on the first screen, a longer one where people wait for others. */
let here = null; const count = () => { const t = here?.tally(); return !t ? ['', ''] : t.all < 2 ? [bn(1) + ' জন অ্যাকটিভ', 'এখন গেমে শুধু আপনিই আছেন।'] : [`${bn(t.all)} জন অ্যাকটিভ`, `আপনিসহ ${bn(t.all)} জন গেমে আছে` + (t.play ? `, ${bn(t.play)} জন খেলছে` : '') + (t.seek ? `, ${bn(t.seek)} জন খুঁজছে` : '') + '।']; };
const paint = () => { const [a, b] = count(); for (const n of $ui.querySelectorAll('.live')) { const t = n.classList.contains('now') ? b : a; n.hidden = !t; if (n.textContent !== t) n.textContent = t; } };
setInterval(paint, 500);

function layout() {
  R.playing = playing || !!still; R.resize(); const w = innerWidth, h = innerHeight, t = turnedUI && h > w, W = t ? h : w, H = t ? w : h, s = getComputedStyle(document.getElementById('safe')), g = n => parseFloat(s[n]) || 0;
  Object.assign($ui.style, { width: W + 'px', height: H + 'px', transformOrigin: '0 0', transform: t ? `translateX(${w}px) rotate(90deg)` : 'none' }); $ui.className = (W > H ? 'land' : 'port') + (H < 430 ? ' short' : '');
  const [a, b, c, d] = [g('paddingTop'), g('paddingRight'), g('paddingBottom'), g('paddingLeft')], v = t ? { st: b, sr: c, sb: d, sl: a } : { st: a, sr: b, sb: c, sl: d }; for (const k in v) $ui.style.setProperty('--' + k, v[k] + 'px');
}
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250));

// ---------- screens ----------
function home(note) {
  here ||= new Here(LANE || (params.has('debug') || import.meta.env.DEV ? 'test' : ''), () => playing && game.phase === 'play' ? 1 : online?.run ? 2 : 0); // tests never count as people
  still = null; playing = asking = turnedUI = false; input.on = false; sheet = null; online?.stop(); online = null; if (!(game instanceof Demo)) { game.close(); game = new Demo(me.face); R.reset(); } jetSound(false); dhol(true); wake(false);
  const invite = (params.get('r') || '').replace(/\D/g, '').slice(0, 5);
  const name = el('input', { id: 'nm', maxLength: 12, value: me.name, placeholder: CHARS[me.char].bn, autocomplete: 'off', spellcheck: false, oninput: e => { me.name = e.target.value; localStorage.setItem('gb.name', me.name); } });
  const cast = el('div.cast', { role: 'group', 'aria-label': 'চরিত্র' }, CHARS.map((c, i) => el('button', { type: 'button', 'aria-pressed': String(i === me.char), onclick: () => { unlock(); play('tap'); me.char = i; localStorage.setItem('gb.char', i); mug.replaceChild(face(i, 60, me.face), mug.firstChild); name.placeholder = c.bn; [...cast.children].forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); } }, face(i, 56, me.face), c.bn)));
  const mug = el('button.mug', { type: 'button', onclick: () => { unlock(); play('tap'); askPhoto(); } }, face(me.char, 60, me.face), el('span', {}, el('b', {}, me.face ? 'ছবি বদলান' : 'নিজের মুখ দিন'), me.face ? 'এই মুখেই খেলবেন' : 'ছবি দিলে চরিত্রে আপনার মুখ'));
  show(el('div.screen', {}, el('div.title', {}, el('h1', {}, 'ইকু', el('span', {}, 'বাহিনী')), el('p', {}, 'নিজের মুখে, সবাই মিলে লড়াই')),
    el('div.board', {}, el('div.who', {}, mug, el('div', {}, el('label', { htmlFor: 'nm' }, 'আপনার নাম'), name)), cast, el('div.stack', {}, invite.length === 5 ? btn(`রুম ${invite} এ ঢুকুন`, '', () => connect(invite)) : null, btn('অনলাইনে খেলুন', invite.length === 5 ? '.teal' : '', askOnline),
      el('div.row.go', {}, btn('রুম খুলুন', '.teal', openRoom), btn('কোড দিয়ে ঢুকুন', '.teal', () => askCode())), btn('একা খেলুন', '.sun', () => { game.close(); game = new Host(who(), true, ui); game.sync(); }), note ? el('p.err', { role: 'alert' }, note) : null)), el('div.bar', {}, inApp ? null : el('button.get', { type: 'button', onclick: () => { play('tap'); welcome(); } }, 'ইনস্টল'), el('button', { type: 'button', onclick: () => { play('tap'); invite2(); } }, 'বন্ধুদের ডাকুন'), el('button', { type: 'button', onclick: () => { unlock(); tunes(); } }, 'মজার শব্দ'), el('button', { type: 'button', onclick: () => { unlock(); play('tap'); setup(); } }, 'সেটিং')), hubLink(), el('div.top', {}, el('button.live', { type: 'button', hidden: true, onclick: () => { play('tap'); askOnline(); } }), el('button.ver', { type: 'button', onclick: () => { play('tap'); askUpdate(); } }))));
  root = home; hold(false); verPill(); look();
}
/** Back to the page with all games. It lives next to this game on the website, so the Android app does not show it. */
function hubLink() {
  if (window.Capacitor?.isNativePlatform?.()) return null; const a = el('a.hub', { href: '../game-hub/', onclick: e => { e.preventDefault(); location.replace(a.href); } }); // replace: otherwise Back in the hub would lead into the game again
  a.innerHTML = '<svg viewBox="0 0 48 40" aria-hidden="true"><rect x="3" y="9" width="17" height="24" rx="4" fill="#d4145a" transform="rotate(-12 11 21)"/><rect x="28" y="9" width="17" height="24" rx="4" fill="#12a5a0" transform="rotate(12 37 21)"/><rect x="12" y="4" width="24" height="32" rx="6" fill="#ffc832" stroke="#2a1030" stroke-width="2.5"/><path d="M20 13.5v13l10-6.5z" fill="#2a1030"/></svg>গেম হাব'; return a;
}
/** The version button on the first screen: quiet until there is something new. */
function verPill() { const b = $ui.querySelector('.ver'); if (!b) return; const n = waiting(); b.classList.toggle('new', !!n); b.textContent = n ? 'নতুন আপডেট এসেছে' : `ভার্সন ${bn(SHOWN)} · আপডেট`; }
/** The list of funny voices. In a room of friends everybody hears a tap, and the line under the list says who it was. */
function tunes() {
  const room = !(game instanceof Demo) && !game.solo && !game.open; dhol(false);
  lay(el('div.screen.sheet', {}, el('div.board.wide', { role: 'dialog', 'aria-label': 'মজার শব্দ' }, el('h2', {}, 'মজার শব্দ'), el('p.msg.heard', { role: 'status' }, room ? 'চাপলে রুমের সবাই শুনবে।' : 'চাপলেই শব্দ হবে।'),
    el('div.tunes', {}, TUNES.map(([k, t]) => { const b = el('button', { type: 'button', onclick: () => { unlock(); if (game instanceof Demo) hear(k); else game.tune(k); } }, t); b.dataset.k = k; return b; })), btn('বন্ধ করুন', '.plain', () => { hushFun(); lay(); if (game instanceof Demo && !playing) dhol(true); }))));
}
/** Plays one and shows it in the list. Right after the first touch the voices may still be opening, so it tries for a moment. */
function hear(k, name, tries = 15) {
  if (playing && game.phase === 'play') return; if (!tune(k)) { if (tries && S.vol && S.vfun) setTimeout(() => hear(k, name, tries - 1), 100); else if (!S.vol || !S.vfun) { const m = $ui.querySelector('.heard'); if (m) m.textContent = 'সেটিং থেকে শব্দ চালু করুন।'; } return; }
  $ui.querySelectorAll('.tunes .on').forEach(b => b.classList.remove('on')); const b = $ui.querySelector(`.tunes [data-k="${k}"]`), m = $ui.querySelector('.heard'); if (b) { void b.offsetWidth; b.style.setProperty('--ms', LONG[k] + 'ms'); b.classList.add('on'); } if (m && name) m.textContent = name + ' বাজাল';
}
let looked = 0, told = 0;
/** Looks for a newer version now and then, and says so once on the first screen. */
async function look() { if (Date.now() - looked < 60000) return; looked = Date.now(); let n; try { n = await check(); } catch { looked = 0; return; } verPill(); if (n && told !== n.build && !sheet && $ui.querySelector('.ver')) askUpdate(); }
addEventListener('visibilitychange', () => { if (!document.hidden && $ui.querySelector('.ver')) look(); });
async function askUpdate() {
  const msg = el('p.msg', { role: 'status' }, 'দেখা হচ্ছে…'), bar = el('div.load', { hidden: true }, el('i')), row = el('div.row', {}), close = btn('বন্ধ করুন', '.plain', () => lay()); row.append(close);
  lay(el('div.screen.sheet', {}, el('div.board', { role: 'dialog', 'aria-label': 'আপডেট' }, el('h2', {}, 'আপডেট'), msg, bar, row)));
  const say = (t, ...b) => { msg.textContent = t; row.replaceChildren(...b); bar.hidden = true; }; let n = waiting();
  try { n ||= await check(); } catch { return say('ইন্টারনেট পাওয়া যাচ্ছে না। নেট দেখে আবার চাপুন।', close, btn('আবার দেখুন', '', askUpdate)); } verPill(); looked = Date.now();
  if (!n) return say(`আপনার গেম একদম নতুন, ভার্সন ${bn(SHOWN)}।`, close); told = n.build;
  const go = async () => {
    say('নতুন ভার্সন নামছে, অ্যাপ বন্ধ করবেন না।'); bar.hidden = false;
    try { if (await update(k => { bar.firstChild.style.width = Math.round(k * 100) + '%'; }, inApp) === 'apk') say('এই ভার্সনের জন্য অ্যাপটা একবার নতুন করে নামাতে হবে। নাম আর ছবি থাকবে।', close, btn('অ্যাপ নামান', '', () => window.open(PUBLIC_URL + 'gulti-bahini.apk', '_blank'))); }
    catch (e) { console.warn('update', e); say('নামানো শেষ হয়নি। পুরনো ভার্সন ঠিকই আছে, আবার চেষ্টা করুন।', close, btn('আবার চেষ্টা', '', go)); }
  };
  say(n.shown === SHOWN ? 'গেমটা আরও ভালো হয়েছে। এক চাপেই নতুন হয়ে যাবে।' : `ভার্সন ${bn(n.shown)} এসেছে। এক চাপেই নতুন হয়ে যাবে।`, btn('পরে', '.plain', () => lay(), { style: 'flex:0 0 34%' }), btn('আপডেট করুন', '', go));
}
const inApp = !!window.Capacitor?.isNativePlatform?.() || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || !!navigator.standalone, UA = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // newer iPads call themselves a Mac
/** Small copies of the signs people have to look for on an iPhone. */
function sign(kind) {
  const c = el('canvas', { width: 80, height: 80 }), x = c.getContext('2d'); c.setAttribute('aria-hidden', 'true'); x.scale(2, 2); x.lineWidth = 2.4; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = '#0a63d8';
  if (kind === 'dots' || kind === 'more') for (const i of [11, 20, 29]) { x.beginPath(); kind === 'more' ? x.arc(20, i, 2.8, 0, 7) : x.arc(i, 20, 2.8, 0, 7); x.fill(); }
  else if (kind === 'share') { x.beginPath(); x.moveTo(15, 16); x.lineTo(10, 16); x.lineTo(10, 33); x.lineTo(30, 33); x.lineTo(30, 16); x.lineTo(25, 16); x.moveTo(20, 25); x.lineTo(20, 6); x.moveTo(14.5, 11); x.lineTo(20, 5.5); x.lineTo(25.5, 11); x.stroke(); }
  else { x.beginPath(); x.moveTo(13, 8); x.lineTo(27, 8); x.quadraticCurveTo(32, 8, 32, 13); x.lineTo(32, 27); x.quadraticCurveTo(32, 32, 27, 32); x.lineTo(13, 32); x.quadraticCurveTo(8, 32, 8, 27); x.lineTo(8, 13); x.quadraticCurveTo(8, 8, 13, 8); x.moveTo(20, 14); x.lineTo(20, 26); x.moveTo(14, 20); x.lineTo(26, 20); x.stroke(); }
  return c;
}
const TRAP = /CriOS|FxiOS|EdgiOS|OPT\/|GSA\/|FBAN|FBAV|FB_IAB|Instagram|Messenger|TikTok|musical_ly|Snapchat|Line\//.test(UA), pageUrl = () => PUBLIC_URL || location.origin + location.pathname;
/** Opened inside another app: nothing can be installed from there, so the link has to move to the real browser. */
function trapCard(name) { const url = pageUrl(), b = btn('লিংক কপি করুন', '', async () => { try { await navigator.clipboard.writeText(url); b.textContent = 'কপি হয়েছে'; } catch { prompt('লিংকটা কপি করুন', url); } }); show(card(`আগে ${name}-${name === 'Safari' ? 'তে' : 'এ'} খুলুন`, el('p.msg', {}, `এখান থেকে ইনস্টল হয় না। লিংক কপি করুন, ${name} খুলে ওপরের ঠিকানার ঘরে পেস্ট করুন, তারপর আবার ইনস্টল চাপুন।`), el('div.row', {}, btn('পেছনে', '.plain', welcome), b))); }
const step = (k, ...t) => el('li', {}, k ? sign(k) : null, el('span', {}, ...t));
function installCard() {
  // pages opened inside Messenger, Facebook and the like have no "Add to Home Screen"
  if (isIOS && (TRAP || !/Safari\//.test(UA))) return trapCard('Safari');
  if (!isIOS) return phoneCard('iPhone-এ ইনস্টল', 'iPhone-এর ক্যামেরা দিয়ে এই কোড স্ক্যান করুন, লিংকটা Safari-তে খুলবে।');
  show(card('iPhone-এ ইনস্টল', el('ol.steps', {}, step('dots', 'নিচে ', el('b', {}, 'তিন ফোঁটা'), ' চাপুন (না থাকলে বাদ)।'), step('share', el('b', {}, 'Share'), ' চাপুন।'), step('add', 'তালিকা ', el('b', {}, 'ওপরে টেনে'), ' নিচে নামুন, ', el('b', {}, 'Add to Home Screen'), ', তারপর ', el('b', {}, 'Add'), '।')),
    el('p.msg', { style: 'font-size:14px;margin:6px 0 8px' }, 'এরপর আইকন থেকে খুলে সেখানেই নাম আর ছবি দিন।'), el('div.row', {}, btn('অপশনটা নেই?', '.sun', missingCard), btn('ঠিক আছে', '', welcome))));
}
/** "Add to Home Screen" is hidden in some lists, and missing altogether when a chat app opened the link in its own small Safari (which looks just like the real one to us). */
function missingCard() {
  const url = pageUrl(), copy = btn('লিংক কপি', '', async () => { try { await navigator.clipboard.writeText(url); copy.textContent = 'কপি হয়েছে'; } catch { prompt('লিংকটা কপি করুন', url); } });
  show(card('অপশনটা না পেলে', el('ol.steps.num', {}, step('', 'WhatsApp বা অন্য অ্যাপ থেকে খুলেছেন? ', el('b', {}, 'লিংক কপি'), ' করে নিজে ', el('b', {}, 'Safari'), ' খুলে পেস্ট করুন।'), step('', 'Share-এর তালিকার একদম নিচে ', el('b', {}, 'Edit Actions'), ' চাপুন।'), step('', el('b', {}, 'Add to Home Screen'), '-এর পাশে ', el('b', {}, '+'), ' চাপুন, এবার তালিকায় আসবে।')), el('div.row', { style: 'margin-top:12px' }, btn('পেছনে', '.plain', installCard), copy)));
}
/** Chrome on Android can install the page in one tap; everyone else on Android gets the app file. */
let oneTap = null, tapReady = null, tapped = false; addEventListener('beforeinstallprompt', e => { e.preventDefault(); oneTap = e; tapReady?.(); }); addEventListener('appinstalled', () => { oneTap = null; if (!playing && !$ui.querySelector('#nm')) show(card('ইনস্টল হয়েছে', el('p.msg', {}, 'এখন ফোনের স্ক্রিনে ইকু বাহিনীর আইকন থেকে খেলুন।'), btn('ঠিক আছে', '', welcome))); });
async function installAndroid() {
  if (!/Android/.test(UA)) return phoneCard('Android-এ ইনস্টল', 'Android ফোনের ক্যামেরা দিয়ে এই কোড স্ক্যান করুন।');
  if (TRAP || /; wv\)/.test(UA)) return trapCard('Chrome');
  const box = chromeBox(), used = !oneTap && tapped; chromeCard(used); // the card waits under Chrome's window, so nobody is left with an empty screen
  if (await box) show(card('ইনস্টল হচ্ছে', el('p.msg', {}, 'কয়েক সেকেন্ড পর ফোনের স্ক্রিনে ইকু বাহিনীর আইকন আসবে, সেখান থেকে খুলুন।'), btn('ঠিক আছে', '', welcome)));
}
/** Chrome's own install window. It may only open right after a tap. True when the person said yes. */
async function chromeBox() { if (!oneTap) return false; const e = oneTap; oneTap = null; tapped = true; try { await e.prompt(); return (await e.userChoice).outcome === 'accepted'; } catch { return false; } }
/** Chrome only offers its window after about 30 seconds on the page, so the button counts down and the way through the menu is shown next to it. */
function chromeCard(used) {
  const can = 'onbeforeinstallprompt' in window, go = btn('', '', async () => { if (await chromeBox() || !node.isConnected) return; go.hidden = true; note.textContent = 'ওপরের ধাপ দিয়েও ইনস্টল হবে।'; }, { disabled: true }), note = el('p.tiny', {}), node = card('Android-এ ইনস্টল', go, el('p.msg.or', {}, can ? 'অপেক্ষা না করে এভাবেও হয়:' : 'এভাবে ইনস্টল করুন:'),
    el('ol.steps', {}, step('more', 'ব্রাউজারের ', el('b', {}, 'তিন ফোঁটা'), ' চাপুন।'), step('add', el('b', {}, 'Install app'), ' বা ', el('b', {}, 'Add to Home screen'), ', তারপর ', el('b', {}, 'Install'), '।')), note, el('div.row', {}, btn('পেছনে', '.plain', welcome), btn('APK ফাইল', '.plain', apkCard)));
  const late = () => { go.hidden = true; note.textContent = 'সরাসরি বোতামটা এই ফোনে এল না, ওপরের ধাপে করুন। আগে ইনস্টল করা থাকলে আইকন থেকে খুলুন।'; }, ready = () => { go.disabled = false; go.textContent = 'ইনস্টল করুন'; };
  show(node); if (!can) { go.hidden = true; return; } if (used && !oneTap) { go.hidden = true; tapReady = () => { go.hidden = false; ready(); }; return; } const end = Math.max(performance.now() + 4000, 32000);
  const tick = () => { if (!node.isConnected) { clearInterval(t); tapReady = null; return; } if (!go.disabled || go.hidden) return; const left = Math.ceil((end - performance.now()) / 1000); if (left < -8) late(); else go.textContent = left > 0 ? `ইনস্টল তৈরি হচ্ছে ${bn(left)}` : 'আর একটু…'; }, t = setInterval(tick, 250); tapReady = ready; oneTap ? ready() : tick();
}
function apkCard() {
  const url = pageUrl() + 'gulti-bahini.apk', get = el('a.btn', { href: url, download: '' }, 'ডাউনলোড');
  show(card('Android-এ ইনস্টল', el('ol.steps.num', {}, step('', el('b', {}, 'ডাউনলোড'), ' চাপুন, শেষ হলে ফাইলটা খুলুন।'), step('', 'ফোন অনুমতি চাইলে ', el('b', {}, 'Allow from this source'), ' চালু করুন।'), step('', el('b', {}, 'Install'), ' চাপুন।')), el('p.msg', { style: 'font-size:14px;margin:6px 0 8px' }, 'অ্যাপটা Play Store-এ নেই, তাই ফোন একবার জিজ্ঞেস করে।'), el('div.row', {}, btn('পেছনে', '.plain', () => installAndroid()), get)));
}
function phoneCard(title, msg) { show(card(title, el('div.scan', {}, qrCanvas(pageUrl(), 8), el('p.msg', {}, msg)), btn('ঠিক আছে', '', welcome))); }
/** First thing people see on the web: how to install. Inside the installed app the game opens directly. */
function welcome() { show(landing({ el, btn, isIOS, isAndroid: /Android/.test(UA), code: inviteCode(), ios: installCard, android: installAndroid, playHere: () => { localStorage.setItem('gb.web', '1'); home(); }, join: c => { localStorage.setItem('gb.web', '1'); connect(c); } })); root = welcome; hold(false); }
const inviteCode = () => { const c = (params.get('r') || '').replace(/\D/g, '').slice(0, 5); return c.length === 5 ? c : ''; };
/** Invite card: for a room when `code` is given, otherwise for the game itself. */
function invite2(code) { const url = pageUrl() + (code ? '?r=' + code : ''), text = code ? `ইকু বাহিনী খেলতে আসো! রুম কোড: ${code}` : 'ইকু বাহিনী: নিজের মুখে জেটপ্যাক লড়াই। এসো একসাথে খেলি!'; lay(inviteCard({ el, btn, url, text, code, native: !!window.Capacitor?.isNativePlatform?.(), close: () => lay(null) })); }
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
// ---------- online with strangers ----------
function askOnline() {
  online?.stop(); online = new Online({ who, ui: openUi, net: params.get('net') || undefined, lane: LANE, use: (g, code) => { lastCode = code; if (!(game instanceof Demo)) game.close(); game = g; }, fail: () => home('ইন্টারনেট পাওয়া যাচ্ছে না। নেট দেখে আবার চেষ্টা করুন।') });
  const pick = () => { const box = seg('অচেনারা আপনার মুখ দেখবে?', [[false, 'না, লুকান'], [true, 'হ্যাঁ, দেখান']], me.open, true, v => { me.open = v; localStorage.setItem('gb.open', v ? '1' : '0'); const n = pick(); box.replaceWith(n); }); box.append(el('p.tiny', {}, me.open ? 'আপনিও অন্যদের মুখ দেখবেন।' : 'সবাই একে অন্যের চরিত্র দেখবে, আসল মুখ না।')); return box; };
  show(card('অনলাইনে খেলুন', el('p.now.live', { hidden: true }), el('p.msg', {}, 'অনলাইনে থাকা অচেনা খেলোয়াড়দের সাথে খেলা। কেউ না থাকলে বটের সাথে খেলুন, কেউ এলে খেলার মাঝেই ঢুকবে।'), me.face ? pick() : null, el('p.tiny', {}, 'সবাই আপনার নাম দেখবে, তাই পুরো নাম লিখবেন না।'), el('div.row', {}, btn('পেছনে', '.plain', () => home()), btn('খেলোয়াড় খুঁজুন', '', hunt))));
}
function hunt() {
  if (!(game instanceof Demo)) { const g = game; game = new Demo(me.face); g.close(); R.reset(); } playing = asking = turnedUI = false; input.on = false; jetSound(false); wake(true);
  show(card('খেলোয়াড় খোঁজা হচ্ছে', el('div.seek', {}, face(me.char, 72, me.face), [1, 2, 3].map(i => el('span', { style: `animation-delay:${i * .25}s` }, '?'))), el('p.msg.dots', {}, 'কয়েক সেকেন্ড লাগবে'), btn('বাতিল', '.plain', () => home()))); online.find();
}
let crowd = 0;
/** Waiting room for strangers. Nothing starts by itself: whoever presses start, starts it for everybody. */
function openLobby(L, g) {
  const n = L.people.length, alone = n < 2, people = L.people.map(([id, name, char]) => el('li' + (id === g.meId ? '.me' : ''), {}, face(char, 34, g.faceOf(id)), el('span', {}, name))); for (let i = n; i < 4; i++) people.push(el('li.empty', {}, 'বট খেলবে'));
  if (n > crowd && !alone) play('go'); crowd = n;
  show(card(alone ? 'খেলোয়াড়ের অপেক্ষা' : `${bn(n)} জন তৈরি!`, el('p.now.live', { hidden: true }), el('p.msg', {}, alone ? 'কেউ এলে এখানে নাম দেখবেন। একা শুরু করলেও পরে কেউ এলে খেলার মাঝেই ঢুকবে।' : 'যেকোনো একজন শুরু চাপলেই সবার খেলা শুরু হবে।'), el('ul.people', {}, people),
    el('div.trio', {}, btn('বের হন', '.plain', () => home()), btn('বন্ধুকে ডাকুন', '.sun', () => invite2(g.room?.code || lastCode)), btn(alone ? 'বটের সাথে শুরু' : 'খেলা শুরু', '', () => g.go()))));
}
function seg(label, opts, val, on, pick) { return el('div.opt.pick', {}, el('div.lbl', {}, label), el('div.seg', { role: 'group', 'aria-label': label }, opts.map(([v, t]) => el('button', { type: 'button', disabled: !on, 'aria-pressed': String(v === val), onclick: () => { play('tap'); pick(v); } }, t)))); }

/** The two sides of a team match next to each other. Everybody picks their own side; the host can send a person to the other one by tapping the name. */
function sides(L, g, host, solo) {
  const by = t => L.people.filter(p => p[4] === t), bots = botsFor(L.set.side, [by(1).length, by(2).length]);
  return el('div.sides', {}, [1, 2].map(t => {
    const all = by(t), full = all.length >= TEAM_SIZE, mine = all.some(p => p[0] === g.meId), go = id => { unlock(); play('tap'); g.move(id, 3 - t); };
    return el('div.team.t' + t, { role: 'group', 'aria-label': TEAM[t].bn }, el('div.flag', {}, TEAM[t].bn, el('b', {}, bn(all.length + bots[t - 1]))),
      all.map(([id, name, , old]) => { const move = host && !solo && id !== g.meId, kids = [face(dress({ team: t }), 34, g.faceOf(id)), el('span', {}, name, old ? el('small', {}, 'গেম আপডেট দরকার') : null), move ? el('i', { 'aria-hidden': 'true' }, t === 1 ? '›' : '‹') : null]; return move ? el('button.who1', { type: 'button', title: `${TEAM[3 - t].bn}ে পাঠান`, disabled: by(3 - t).length >= TEAM_SIZE, onclick: () => go(id) }, kids) : el('div.who1' + (id === g.meId ? '.me' : ''), {}, kids); }),
      bots[t - 1] ? el('div.who1.bot', {}, `বট ${bn(bots[t - 1])} জন`) : null, mine ? null : el('button.join', { type: 'button', disabled: full, onclick: () => { unlock(); play('tap'); g.move(g.meId, t); } }, full ? 'দল ভরা' : 'এই দলে আসুন'));
  }));
}
/** The maps as small pictures. */
function maps(val, on, pick) { return el('div.opt', {}, el('div.lbl', {}, 'ম্যাপ'), el('div.maps', { role: 'group', 'aria-label': 'ম্যাপ' }, Object.entries(MAPBN).map(([v, t], i) => el('button', { type: 'button', disabled: !on, 'aria-pressed': String(v === val), style: `background-image:url(${MAPSHEET});background-position:${i % 3 * 50}% ${(i / 3 | 0) * 100}%`, onclick: () => { play('tap'); pick(v); } }, el('span', {}, t))))); }

const ui = {
  lobby(L, g) {
    if (g !== game && !(g instanceof Client)) return; if ((playing && g.phase === 'play') || (L.phase === 'over' && ranked === g)) return; if (L.open) { playing = turnedUI = asking = false; input.on = false; jetSound(false); dhol(false); return openLobby(L, g); } playing = turnedUI = asking = false; input.on = false; jetSound(false); dhol(false); const host = g instanceof Host, solo = host && g.solo, S = L.set, set = o => g.change(o), team = S.mode === 'team';
    const people = L.people.map(([id, name, char, old]) => el('li' + (id === g.meId ? '.me' : ''), {}, face(char, 34, g.faceOf(id)), el('span', {}, name, old ? el('small', {}, 'গেম আপডেট দরকার') : null))); if (!solo && people.length < 8) people.push(el('li.empty', {}, 'আরও ' + bn(8 - people.length) + ' জন ঢুকতে পারবে'));
    const code = host ? g.room?.code : lastCode, sh = !solo && btn('বন্ধুদের ডাকুন', '.sun.small', () => invite2(code));
    const left = solo ? el('div', {}, el('div.head2', {}, el('h2.side', {}, 'একা খেলুন'), btn('মজার শব্দ', '.plain.small', tunes)), el('p.msg', {}, input.touch ? 'বাঁ আঙুলে চলুন আর উড়ুন, ডান আঙুলে তাক করলেই গুলি। দুইটা বন্দুক থাকলে “নিন” চাপলে তবেই নতুনটা হাতে আসবে।' : 'WASD চলা আর ওড়া, মাউসে গুলি, E গ্রেনেড, Q বন্দুক বদল, R মাটির বন্দুক নেওয়া, T দুই হাতে দুইটা, X গ্রেনেড বদল, F স্কোপ, C ইশারা।', team ? ' ' + LIFT : ''), team ? sides(L, g, host, solo) : null, guide())
      : el('div', {}, el('div.row', { style: 'align-items:center' }, el('div', {}, el('div.lbl', {}, 'রুম কোড'), el('p.code', {}, code)), el('div.side2', {}, sh, btn('মজার শব্দ', '.plain.small', tunes))), team ? sides(L, g, host, solo) : el('ul.people', {}, people), team ? el('p.tiny', {}, (host && L.people.length > 1 ? 'কারও নামে চাপ দিলে সে অন্য দলে যাবে। ' : '') + LIFT) : null);
    const right = el('div', {}, solo ? el('h2.up', {}, 'একা খেলুন') : null, maps(S.map, host, v => set({ map: v })), seg('খেলা', [['all', 'সবাই আলাদা'], ['team', 'লাল বনাম নীল']], S.mode, host, v => set({ mode: v })),
      team ? seg('জেতার নিয়ম', [['time', '১০ মিনিট'], ['first', `${bn(OUTS)} আউট`], ['round', `${bn(WINS)} রাউন্ড`]], S.rule, host, v => set({ rule: v })) : seg('সময়', [[3, '৩ মিনিট'], [5, '৫ মিনিট'], [10, '১০ মিনিট']], S.min, host, v => set({ min: v })),
      team ? seg(solo ? 'কয়জন' : 'বট', solo ? ['1-1', '2-2', '2-3', '3-3', '4-4'].map(v => [v, v.split('-').map(bn).join('-')]) : [['none', 'নেই'], ['even', 'সমান'], ['2', '২-২'], ['3', '৩-৩'], ['4', '৪-৪']], S.side, host, v => set({ side: v })) : seg(solo ? 'কয়টা বট' : 'বট', (solo ? [1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5]).map(n => [n, bn(n)]), S.bots, host, v => set({ bots: v })),
      el('div.row', { style: 'margin-top:9px' }, btn('বের হন', '.plain', () => home(), { style: 'flex:0 0 34%' }), host ? btn(g.ready || !team ? 'খেলা শুরু' : 'দুই দলেই লোক লাগবে', '', () => g.start(), { disabled: !g.ready }) : el('p.msg', { style: 'margin:6px 0 0' }, 'হোস্ট শুরু করলেই খেলা শুরু হবে।')));
    show(el('div.screen', {}, el('div.board.wide', {}, el('div.lob' + (solo ? '.solo' : ''), {}, left, right))));
  },
  play(g = game) { hushFun(); sheet = null; playing = turnedUI = true; asking = false; input.fresh(); input.on = true; dhol(false); R.reset(); R.lastN = 0; show(); backTo = askLeave; wake(true); { const t = g.teamOf?.(g.meId); if (t) R.praise = { s: `আপনি ${TEAM[t].bn}ে`, t: 3 }; } if (input.touch && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); },
  over(list, mine, g, team) {
    if (team?.wins) return teamOver(list, mine, g, team);
    input.on = false; input.reset(); jetSound(false); turnedUI = true; const host = g instanceof Host, won = list[0]?.[0] === mine; hushFun(); if (won) { play('win'); setTimeout(() => ranked === g && fun('win'), 450); }
    show(el('div.screen', {}, el('div.board', {}, el('h2', {}, won ? 'আপনি চ্যাম্পিয়ন!' : `${list[0]?.[1]} চ্যাম্পিয়ন!`), el('ol.rank', {}, list.slice(0, 5).concat(list.slice(5).filter(r => r[0] === mine)).map(r => el('li' + (r[0] === mine ? '.me' : ''), {}, el('i', {}, bn(list.indexOf(r) + 1)), face(r[2], 40, g.faceOf(r[0])), el('span', {}, r[1]), el('b', {}, bn(r[3])), el('small', {}, bn(r[4]) + ' বার আউট')))),
      el('div.row', {}, btn('বের হন', '.plain', () => home()), g.open ? btn('আবার শুরু', '', () => g.go()) : host ? btn('আবার খেলুন', '', () => g.toLobby()) : el('p.msg', {}, 'হোস্ট আবার শুরু করবে।'))))); ranked = g;
  },
  lost() { turnedUI = playing; input.on = false; jetSound(false); show(card('সংযোগ কেটে গেছে', el('p.msg', {}, 'নেট বা হোস্টের ফোন বন্ধ হয়ে থাকতে পারে।'), el('div.row', {}, btn('বের হন', '.plain', () => home()), btn('আবার ঢুকুন', '', () => { playing = turnedUI = false; const c = lastCode; game = new Demo(me.face); R.reset(); connect(c); })))); game = new Demo(me.face); R.reset(); },
  full() { home('রুমে ৮ জন হয়ে গেছে, আর জায়গা নেই।'); }, ended() { home('হোস্ট রুম বন্ধ করে দিয়েছে।'); },
  old(theirs) { home(theirs ? 'রুম যে খুলেছে তার গেম পুরনো। তাকে আপডেট করতে বলুন।' : 'আপনার গেম পুরনো। আপডেট করে আবার ঢুকুন।'); },
  tune(k, id, g) { if (g === game) hear(k, id === g.meId ? '' : (g instanceof Host ? g.people.find(p => p.id === id)?.name : g.roster.get(id)?.name) || ''); },
  arrived(name) { if (playing) R.praise = { s: name + ' ঢুকেছে!', t: 2.2 }; },
};
const again = g => el('div.row', {}, btn('বের হন', '.plain', () => home()), g instanceof Host ? btn('আবার খেলুন', '', () => g.toLobby()) : el('p.msg', {}, 'হোস্ট আবার শুরু করবে।'));
/** The end of a team match: which side won, and what everybody in it did. */
function teamOver(list, mine, g, { wins, winner, rule }) {
  input.on = false; input.reset(); jetSound(false); turnedUI = true; const own = list.find(r => r[0] === mine)?.[5]; hushFun(); if (winner && winner === own) { play('win'); setTimeout(() => ranked === g && fun('win'), 450); }
  show(el('div.screen', {}, el('div.board.wide.ends', {}, el('h2', {}, !winner ? 'সমান সমান!' : winner === own ? 'আপনার দল জিতেছে!' : `${TEAM[winner].bn} জিতেছে!`), el('div.sides', {}, [1, 2].map(t => el('div.team.t' + t + (winner === t ? '.won' : ''), {}, el('div.flag', {}, TEAM[t].bn, el('b', {}, bn(wins[t - 1]) + (rule === 'round' ? ' রাউন্ড' : ''))),
    list.filter(r => r[5] === t).map(r => el('div.who1' + (r[0] === mine ? '.me' : ''), {}, face(dress({ team: t }), 34, g.faceOf(r[0])), el('span', {}, r[1]), el('b', {}, bn(r[3])), el('small', {}, bn(r[4]) + ' বার আউট')))))), again(g)))); ranked = g;
}
/** Online: when a room closes or the link drops, look for the next one at once. */
const openUi = { ...ui, lost: () => hunt(), full: () => hunt(), ended: () => hunt() };
function askLeave() { if (asking) return; asking = true; input.reset(); input.on = false; const back = () => { asking = false; input.on = true; show(); backTo = askLeave; }; show(card('খেলা ছেড়ে যাবেন?', el('p.msg', {}, game instanceof Host && !game.solo && !game.open ? 'আপনি হোস্ট, বের হলে সবার খেলা বন্ধ হয়ে যাবে।' : 'এই খেলার স্কোর থাকবে না।'), el('div.row', {}, btn('বের হন', '.plain', () => home()), btn('খেলতে থাকুন', '', back)))); backTo = back; }

// ---------- the phone's back button ----------
/** One step back. False on the first screen: there the phone may close the game. In the app Android calls this (MainActivity), in a browser the page history does. */
function goBack() {
  if (sheet) lay(); else if (backTo) backTo(); else if ($ui.querySelector('#nm, .land-page')) return false;
  else if (game instanceof Client || (game instanceof Host && !game.solo)) lay(el('div.screen.sheet', {}, el('div.board', { role: 'dialog', 'aria-label': 'রুম থেকে বের হবেন?' }, el('h2', {}, 'রুম থেকে বের হবেন?'), el('p.msg', {}, game instanceof Host && !game.open ? 'আপনি হোস্ট, বের হলে রুম বন্ধ হয়ে যাবে।' : 'পরে আবার ঢুকতে পারবেন।'), el('div.row', {}, btn('বের হন', '.plain', () => home()), btn('থাকুন', '', () => lay())))));
  else { attempt++; (root || home)(); }
  return true;
}
window.gbBack = goBack;
/** Browsers on Android: an extra step in the page history while there is something to lose, so the back button asks first and does not leave the page. Not on iPhones, where that would switch on the swipe from the edge. */
let held = !!history.state?.gb, letGo = 0; const hasBack = /Android/.test(UA) && !window.Capacitor?.isNativePlatform?.();
function hold(on) { if (!hasBack || on === held) return; held = on; if (on) history.pushState({ gb: 1 }, ''); else { letGo++; history.back(); } }
addEventListener('popstate', () => { if (!hasBack) return; if (letGo) { letGo--; if (held && !history.state?.gb) history.pushState({ gb: 1 }, ''); return; } if (history.state?.gb) return; held = false; if (goBack() && !held && !$ui.querySelector('#nm, .land-page')) hold(true); });

/** Settings: from the first screen, or from the wheel during a match (which goes on meanwhile). */
let page = 'ctl';
function setup() {
  const live = playing && game.phase === 'play'; if (live) { if (asking) return; asking = true; input.reset(); input.on = false; }
  const close = () => { if (!live) return home(); asking = false; input.on = true; show(); backTo = askLeave; };
  const open = () => { if (still) { still = null; turnedUI = false; R.reset(); } show(setupScreen({ el, R, page, turn: p => { page = p; }, arrange, close })); backTo = close; };
  const arrange = () => { if (!live) { still = practice(); turnedUI = true; R.reset(); } const e = arranger({ el, cv, R, done: open }); show(e.panel); editor = e; backTo = open; }; open();
}
/** A quiet scene to arrange the buttons on. */
function practice() {
  const s = new Sim({ map: 'nodi' }), at = [[1000, 813.9, 'ak', 'sniper'], [1125, 813.9, 'smg', null], [810, 813.9, 'pistol', null]]; at.forEach(([x, y, gun, alt], i) => Object.assign(s.addPlayer({ id: i ? 'b' + i : 'h', name: i ? ['', 'রকি', 'মিঠু'][i] : who().name, char: i ? (me.char + i) % 6 : me.char }), { x, y, gun, alt, shield: 0, ground: true, aim: i === 1 ? Math.PI : 0 }));
  return { faceOf: id => id === 'h' ? me.face : '', view: { map: s.map, me: 'h', left: 10800, count: 0, projs: [], items: s.items, players: [...s.players.values()].map(p => ({ ...p, hp: lifeLeft(p) })) } };
}

// ---------- loop ----------
let lock = null; async function wake(on) { try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { /* not supported */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) wake(true); }); addEventListener('pointerdown', unlock); addEventListener('keydown', e => { if (e.key === 'Escape' && playing && !asking && game.phase === 'play') askLeave(); });
let prev = performance.now(), last = null;
function loop(now) {
  requestAnimationFrame(loop); if (S.fps && now - prev < 1000 / S.fps - 4) return; const dt = Math.min(.1, Math.max(0, (now - prev) / 1000)); prev = now;
  const live = game instanceof Demo || (playing && game.phase === 'play'), at = p => ({ ...R.toScreen(p.x, p.y + GUN_Y), p, scoped: input.scope && zoomOf(p) > 1 });
  if (still) { loop.from = still; last = still.view; }
  else if (live) { loop.from = game; last = game.frame(dt, input, (e, v) => R.events(e, v), at); if (last.fresh) R.reset(); last.leave = askLeave; last.setup = setup; } else if (!playing) { loop.from = loop.bg ||= new Demo(me.face); last = loop.bg.frame(dt, input, (e, v) => R.events(e, v), at); if (last.fresh) R.reset(); }
  if (last) R.frame(last, dt, input);
}
if (params.has('debug')) window.gb = { set: { S, place, on, corner }, get game() { return game; }, get here() { return here; }, R, input, get view() { return last; } };
Promise.race([Promise.all(['800 40px "Baloo Da 2"', '600 16px "Baloo Da 2"'].map(f => document.fonts.load(f, 'গুলতি abc 123'))), new Promise(r => setTimeout(r, 2500))]).then(() => { inApp || params.has('debug') !== params.has('land') || (localStorage.getItem('gb.web') && !params.has('land')) ? home() : welcome(); requestAnimationFrame(loop); setTimeout(() => started().catch(() => {}), 1200); setTimeout(fetchFun, 1500); });
if ('serviceWorker' in navigator && import.meta.env.PROD && (window.Capacitor?.isNativePlatform?.() || params.has('app'))) navigator.serviceWorker.register('./sw.js?app').catch(e => console.warn('no updates inside the app', e));
else if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
  // opened from its icon: fetch everything once, so it also starts and plays alone without internet
  if (inApp) setTimeout(async () => { await navigator.serviceWorker.ready; const own = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && !u.endsWith('sw.js')); for (const u of new Set([location.pathname, ...own, ...ASSETS, ...VOICES, MODEL])) try { await fetch(u); } catch { return; } }, 5000);
}
