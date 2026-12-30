// The settings screen (pages on the side, sliders and switches) and the editor that moves and resizes every part of the match screen.
import { S, PARTS, RANGE, PLAIN, on, save, place, move, change, corner } from './settings.js';
import { setSound, play } from './audio.js';
import { bn, HAIR } from './render.js';

const percent = v => bn(Math.round(v * 100)) + '%', clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const svg = (cls, box, inner) => { const n = document.createElement('span'); n.className = cls; n.setAttribute('aria-hidden', 'true'); n.innerHTML = `<svg viewBox="${box}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`; return n; };

/** A bar to drag, with a minus and a plus for the last bit. `begin` runs once before a change starts. */
function slider(el, label, [min, max], get, set, begin) {
  const fill = el('i'), knob = el('b'), text = el('output'), rail = el('span.rail', {}, fill, knob), track = el('div.track', { role: 'slider', tabIndex: 0, 'aria-label': label, 'aria-valuemin': Math.round(min * 100), 'aria-valuemax': Math.round(max * 100) }, rail); let held = false, t = 0;
  const paint = () => { const v = get(), q = (v - min) / (max - min) * 100 + '%'; text.textContent = percent(v); fill.style.width = q; knob.style.left = q; track.setAttribute('aria-valuenow', Math.round(v * 100)); track.setAttribute('aria-valuetext', percent(v)); };
  const put = v => { v = Math.round(clamp(v, min, max) * 100) / 100; if (v !== get()) { set(v); paint(); } };
  const slide = e => { const r = rail.getBoundingClientRect(); put(min + (max - min) * (r.height > r.width ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width)); }; // a phone held upright shows a turned picture, then the bar runs down the glass
  track.addEventListener('pointerdown', e => { held = true; try { track.setPointerCapture(e.pointerId); } catch { /* a made-up pointer in a test */ } begin?.(); slide(e); }); track.addEventListener('pointermove', e => held && slide(e)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) track.addEventListener(n, () => { if (held) { held = false; play('tick'); } });
  track.addEventListener('keydown', e => { const d = { ArrowRight: .01, ArrowUp: .01, ArrowLeft: -.01, ArrowDown: -.01, PageUp: .1, PageDown: -.1 }[e.key]; if (d) { e.preventDefault(); begin?.(); put(get() + d); } });
  const nudge = (d, sign, name) => { const stop = () => clearTimeout(t), more = () => { put(get() + d); t = setTimeout(more, 90); }; return el('button.nudge', { type: 'button', 'aria-label': `${label} ${name}`, onpointerdown: () => { begin?.(); put(get() + d); play('tick'); clearTimeout(t); t = setTimeout(more, 400); }, onpointerup: stop, onpointerleave: stop, onpointercancel: stop, onclick: e => { if (!e.detail) { begin?.(); put(get() + d); } } }, sign); };
  paint(); return Object.assign(el('div.slide', {}, nudge(-.05, '−', 'কমান'), track, nudge(.05, '+', 'বাড়ান'), text), { paint });
}

const TABS = { ctl: ['কন্ট্রোল', '<path d="M8 8h8a5 5 0 0 1 4.8 6.4l-.6 2a2.4 2.4 0 0 1-4.2.8L15 16H9l-1 1.2a2.4 2.4 0 0 1-4.2-.8l-.6-2A5 5 0 0 1 8 8zM8 10.6v3M6.5 12.1h3M15.4 11h.1M17 13.2h.1"/>'], sens: ['সেনসিটিভিটি', '<circle cx="12" cy="12" r="6.5"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>'], disp: ['ডিসপ্লে', '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 20.5h6"/>'], snd: ['শব্দ', '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'] };
/** Little pictures of a phone for the three ways to play. */
const phone = b => svg('pic', '0 0 96 48', `<rect x="1.5" y="1.5" width="93" height="45" rx="7" stroke="currentColor" stroke-opacity=".55"/><circle cx="18" cy="32" r="9" fill="#17a398" stroke="none"/><path d="M18 27.5v9M13.5 32h9" stroke="#fff3d6" stroke-width="1.8"/>${b}`);
const PIC = { up: (x, y, r = 6.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd23f" stroke="none"/><path d="M${x - 3} ${y + 1.6}l3-3.4 3 3.4" stroke="#2a1030" stroke-width="2"/>`, aim: (x, y) => `<circle cx="${x}" cy="${y}" r="9" stroke="#fff3d6" stroke-opacity=".8" stroke-width="1.8"/><path d="M${x - 4} ${y}h8M${x} ${y - 4}v8" stroke="#fff3d6" stroke-width="1.6"/>`, gun: (x, y, r = 9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e01e62" stroke="none"/><path d="M${x - 2} ${y + 4}v-6l2-3 2 3v6z" fill="#fff3d6" stroke="none"/>` };
const STYLES = [['স্টিকে সব', 'বাঁ স্টিকে ওড়া, ডান স্টিকে তাক আর গুলি', {}, `<path d="M18 21v-6M15 17.5l3-3 3 3" stroke="#ffd23f"/>` + PIC.gun(78, 32)], ['ওড়ার বোতাম', 'ওড়ার আলাদা বোতাম, গুলি ডান স্টিকে', { fly: 1 }, PIC.gun(78, 32) + PIC.up(58, 36)], ['সব আলাদা', 'ওড়া, তাক আর গুলি তিনটাই আলাদা', { fly: 1, shoot: 1 }, PIC.gun(82, 29) + PIC.up(66, 38) + PIC.aim(47, 31)]];

/** Switches to one of the ways to play. Parts the player has moved stay there, unless they would now lie on top of each other. */
function use(q) {
  change('fly', { off: !q.fly }); change('shoot', { off: !q.shoot }); const ids = ['fire', 'fly', 'shoot'].filter(on), at = ids.map(id => place(id, 866, 400, { l: 10, r: 10, t: 8, b: 10 }, 1));
  if (at.some((a, i) => at.some((b, j) => j > i && Math.hypot(a.x - b.x, a.y - b.y) < (a.w * a.k + b.w * b.k) / 2 - 4))) for (const id of ids) { const c = S.lays[S.lay][id]; if (c) { delete c.x; delete c.y; } }
}

/** Full-screen settings. `page`: open page, turn(p): remembers it, arrange(): opens the editor, close(): back. */
export function setupScreen({ el, R, page, turn, arrange, close }) {
  const body = el('div.page', { role: 'tabpanel', tabIndex: -1 }), tabs = el('nav', { role: 'tablist', 'aria-label': 'সেটিং' }), tap = f => () => { play('tap'); f(); };
  const row = (label, ctl, hint) => el('div.rowx', {}, el('div.what', {}, label, hint ? el('small', {}, hint) : null), ctl);
  const dial = (label, k, hint, after) => row(label, slider(el, label, RANGE[k], () => S[k], v => { S[k] = v; save(); after?.(); }), hint);
  const flip = (label, get, set, hint) => { const b = el('button.sw', { type: 'button', role: 'switch', 'aria-label': label, 'aria-checked': String(get()), onclick: tap(() => { set(!get()); save(); b.setAttribute('aria-checked', String(get())); }) }, el('i')); return row(label, b, hint); }, bool = (label, k, hint) => flip(label, () => S[k], v => { S[k] = v; }, hint);
  const pick = (label, opts, get, set, hint) => { const n = el('div.chips', { role: 'group', 'aria-label': label }, opts.map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(get() === v), onclick: tap(() => { set(v); save(); draw(); }) }, t))); return row(label, n, hint); }, choose = (label, k, opts, hint, after) => pick(label, opts, () => S[k], v => { S[k] = v; after?.(); }, hint);
  const style = () => on('fly') ? on('shoot') ? 2 : 1 : on('shoot') ? -1 : 0, speed = () => { const v = [.6, 1, 1.6].find(q => S.aim === q && S.aimz === q); return v ?? 0; };
  const pages = {
    ctl: () => [
      el('div.hudgo', {}, el('button.big', { type: 'button', onclick: tap(arrange) }, 'বোতাম সাজান', el('small', {}, 'সব বোতাম সরান, ছোট-বড় করুন, নতুন যোগ করুন')), el('div', {}, el('div.what', {}, 'লেআউট'), el('div.chips', { role: 'group', 'aria-label': 'লেআউট' }, [0, 1, 2].map(i => el('button', { type: 'button', 'aria-pressed': String(S.lay === i), onclick: tap(() => { S.lay = i; save(); draw(); }) }, bn(i + 1)))))),
      el('div.styles', { role: 'group', 'aria-label': 'খেলার স্টাইল' }, STYLES.map(([t, d, q, pic], i) => el('button', { type: 'button', 'aria-pressed': String(style() === i), onclick: tap(() => { use(q); save(); draw(); }) }, phone(pic), el('b', {}, t), el('small', {}, d)))),
      on('fly') ? choose('ওড়ার বোতাম', 'tapfly', [[true, 'একবার চাপলে'], [false, 'চেপে রাখলে']], S.tapfly ? 'একবার চাপলে ওড়ে, আবার চাপলে নামে। স্টিক যেদিকে, ওড়া সেদিকে।' : 'যতক্ষণ চেপে রাখবেন ততক্ষণ ওড়ে।') : null, on('fly') ? bool('স্টিক দিয়েও ওড়া', 'stickfly') : null, on('shoot') ? bool('তাকের স্টিক টানলেও গুলি', 'sshot') : null,
      flip('বাঁ পাশে ফায়ার বোতাম', () => on('shoot2'), v => change('shoot2', { off: !v })), choose('স্টিক কোথায় থাকবে', 'float', [[false, 'এক জায়গায়'], [true, 'আঙুলের নিচে']], S.float ? 'যেখানে আঙুল রাখবেন সেখানে আসবে।' : 'শুধু ভেতরের গোলটা নড়বে।'), bool('গুলি নিজে লক্ষ্য ধরবে', 'help')],
    sens: () => [pick('সেনসিটিভিটি', [[.6, 'ধীর'], [1, 'মাঝারি'], [1.6, 'দ্রুত'], [0, 'নিজের মতো']], speed, v => { if (v) S.aim = S.aimz = v; }), ...[['বন্দুক ঘোরা', 'aim'], ['স্কোপে বন্দুক ঘোরা', 'aimz']].map(([t, k]) => dial(t, k, '', () => { const now = speed(); body.querySelectorAll('.chips button').forEach((b, i) => b.setAttribute('aria-pressed', String([.6, 1, 1.6, 0][i] === now))); })), dial('কতটা টানলে তাক শুরু', 'dead', 'কম হলে সামান্য ছোঁয়াতেই ঘোরে'), dial('কতটা টানলে গুলি শুরু', 'pull', 'তাকের স্টিক দিয়ে গুলি করলে')],
    disp: () => [choose('গ্রাফিক্স', 'q', [[0, 'অটো'], [1, 'সাধারণ'], [1.5, 'ভালো'], [2, 'সেরা']], 'ফোন গরম হলে সাধারণ দিন', () => R.sharpen()), choose('ফ্রেম', 'fps', [[30, '৩০'], [60, '৬০'], [0, 'সর্বোচ্চ']], '৩০ দিলে ব্যাটারি বাঁচে'), dial('খেলার দৃশ্য কত কাছে', 'zoom', 'কম হলে দূর পর্যন্ত দেখা যায়'),
      row('নিশানার রং', el('div.chips.dots5', { role: 'group', 'aria-label': 'নিশানার রং' }, HAIR.map((c, i) => el('button', { type: 'button', 'aria-label': ['সাদা', 'হলুদ', 'সবুজ', 'নীল', 'লাল'][i], 'aria-pressed': String(S.hair === i), onclick: tap(() => { S.hair = i; save(); draw(); }) }, el('i', { style: `background:${c}` }))))), dial('নিশানার সাইজ', 'hairk'), bool('মাথার ওপরে নাম', 'names'), bool('কত ক্ষতি হলো দেখাবে', 'nums'), bool('অন্যদের ইশারা আর ইমোজি', 'says'), bool('স্ক্রিন কাঁপবে', 'shake')],
    snd: () => [dial('পুরো শব্দ', 'vol', '', setSound), dial('বন্দুক আর বিস্ফোরণ', 'vgun'), dial('ওড়ার শব্দ', 'vjet'), dial('অন্য শব্দ', 'vfx'), dial('মজার শব্দ', 'vfun', 'আউট হলে বা কাউকে আউট করলে', setSound), dial('মেনুর ঢোল', 'vmus')],
  };
  function draw(top) { const y = top ? 0 : body.scrollTop; body.replaceChildren(...pages[page]().filter(Boolean)); body.scrollTop = y; for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.page === page)); }
  tabs.append(...Object.entries(TABS).map(([k, [t, d]]) => { const b = el('button', { type: 'button', role: 'tab', onclick: tap(() => { page = k; turn(k); draw(true); }) }, svg('ico', '0 0 24 24', d), el('span', {}, t)); b.dataset.page = k; return b; }));
  const plain = () => { Object.assign(S, PLAIN[page]); if (page === 'ctl') for (const id of ['fly', 'shoot', 'shoot2']) change(id, { off: true }); save(); setSound(); R.sharpen(); draw(); };
  draw(true); return el('div.setup', { role: 'dialog', 'aria-label': 'সেটিং' }, el('header', {}, el('h2', {}, 'সেটিং'), el('button.quiet', { type: 'button', onclick: tap(plain) }, 'এই পাতা আগের মতো'), el('button.shut', { type: 'button', 'aria-label': 'বন্ধ করুন', onclick: tap(close) }, svg('ico', '0 0 24 24', '<path d="M6 6l12 12M18 6L6 18"/>'))), tabs, body);
}

/** The editor. Tap a part and drag it; pull its corner, pinch, or use the sliders to resize it. Nothing is kept until it is saved. */
export function arranger({ el, cv, R, done }) {
  const all = () => JSON.stringify([S.lay, S.lays]), load = j => { [S.lay, S.lays] = JSON.parse(j); }, steps = [], edit = R.edit = { id: 'bomb', gx: null, gy: null }, hot = new Map(); let kept = all(), sel = on('fly') ? 'fly' : 'bomb', act = null, spotted = null, tray = false;
  const tap = f => () => { play('tap'); f(); }, spot = id => { const { W, H, s, u } = R.room; return place(id, W, H, s, u); }, at = e => { const [x, y] = R.toStage(e.clientX, e.clientY), { u } = R.room; return [x / u, y / u]; };
  const note = () => { const j = all(); if (steps.at(-1) !== j) { steps.push(j); if (steps.length > 40) steps.shift(); } };
  const b = (t, cls, f, more = {}) => el('button' + cls, { type: 'button', onclick: tap(f), ...more }, t);
  const name = el('b'), hide = b('লুকান', '.mini', () => { note(); change(sel, { off: true }); sel = 'move'; show(); }), size = slider(el, 'সাইজ', RANGE.k, () => S.lays[S.lay][sel]?.k ?? 1, k => change(sel, { k }), note), clear = slider(el, 'কতটা স্পষ্ট', RANGE.o, () => S.lays[S.lay][sel]?.o ?? 1, o => change(sel, { o }), note);
  const chips = el('div.chips', { role: 'group', 'aria-label': 'লেআউট' }, [0, 1, 2].map(i => b(bn(i + 1), '', () => { S.lay = i; if (!on(sel)) sel = 'move'; show(); }))), undo = b(svg('ico', '0 0 24 24', '<path d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9"/>'), '.mini.sq', () => { if (steps.length) load(steps.pop()); if (!on(sel)) sel = 'move'; show(); }, { ariaLabel: 'এক ধাপ পেছনে' }), more = b('+ বোতাম', '.mini.add', () => { tray = !tray; show(); });
  const keep = b('সেভ', '.main', () => { save(); kept = all(); keep.textContent = 'সেভ হয়েছে'; setTimeout(() => { keep.textContent = 'সেভ'; }, 1300); }), leave = () => done(); // what was not saved is dropped in stop()
  const work = el('div.work'), panel = el('div.fit', { role: 'dialog', 'aria-label': 'বোতাম সাজান' }, el('div.grab', { onpointerdown: e => { act = { kind: 'panel', id: e.pointerId, x: e.clientX, y: e.clientY, at: panel.style.translate.split(' ').map(parseFloat).concat(0, 0) }; } }, el('span')), work);
  const dials = el('div.dials', {}, el('div', {}, el('small', {}, 'সাইজ'), size), el('div', {}, el('small', {}, 'কতটা স্পষ্ট'), clear));
  const ask = () => work.replaceChildren(el('p', {}, 'বদলগুলো সেভ করা হয়নি।'), el('div.foot', {}, b('সেভ ছাড়া বের হন', '.mini', leave), b('থাকুন', '.mini', show), b('সেভ করে বের হন', '.main', () => { save(); kept = all(); done(); })));
  function show() {
    edit.id = sel; name.textContent = PARTS[sel].bn; hide.hidden = !PARTS[sel].hide; size.paint(); clear.paint(); [...chips.children].forEach((c, i) => c.setAttribute('aria-pressed', String(i === S.lay))); undo.disabled = !steps.length; more.setAttribute('aria-expanded', String(tray)); const gone = Object.keys(PARTS).filter(id => !on(id)); more.disabled = !gone.length; if (!gone.length) tray = false;
    work.replaceChildren(el('div.head', {}, el('small', {}, 'লেআউট'), chips, undo, more), ...(tray ? [el('div.tray', {}, gone.map(id => b('+ ' + PARTS[id].bn, '.mini', () => { note(); change(id, { off: false }); sel = id; tray = false; show(); })))] : [el('div.name', {}, name, hide), dials]),
      el('div.foot', {}, b('আগের মতো', '.mini', () => { note(); S.lays[S.lay] = {}; sel = 'bomb'; show(); }), b('বের হন', '.mini', () => all() === kept ? leave() : ask()), keep)); dodge();
  }
  /** The panel looks for the place where it covers the least, near the middle, and never lies on the chosen part. */
  function dodge() {
    if (spotted) return; const { u, W, H } = R.room, w = panel.offsetWidth / u / 2, h = panel.offsetHeight / u / 2, mid = H * .47, parts = Object.keys(PARTS).filter(on).map(id => { const p = spot(id), m = id === sel ? 18 : 3; return { x: p.x, y: p.y, w: p.w * p.k / 2 + m, h: p.h * p.k / 2 + m, cost: id === sel ? 50 : 1 }; }); let best = null;
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 8; j++) { const x = w + 4 + (W - 2 * w - 8) * i / 12, y = h + 4 + Math.max(0, H - 2 * h - 8) * j / 8; let bad = Math.hypot(x - W / 2, y - mid) * .002; for (const p of parts) { const a = Math.min(x + w, p.x + p.w) - Math.max(x - w, p.x - p.w), b = Math.min(y + h, p.y + p.h) - Math.max(y - h, p.y - p.h); if (a > 0 && b > 0) bad += p.cost * (.3 + a * b / (4 * p.w * p.h)); } if (!best || bad < best[0]) best = [bad, x, y]; }
    panel.style.translate = `${(best[1] - W / 2) * u}px ${(best[2] - mid) * u}px`;
  }
  const down = e => {
    e.preventDefault(); const [x, y] = at(e), { W, H } = R.room; hot.set(e.pointerId, [x, y]);
    if (hot.size === 2) { const [p, q] = [...hot.values()]; if (!act?.moved && act?.kind !== 'pinch') note(); act = { kind: 'pinch', d: Math.max(20, Math.hypot(p[0] - q[0], p[1] - q[1])), k: spot(sel).k, moved: true }; panel.classList.add('away'); return; } if (hot.size > 2) return;
    const now = on(sel) && spot(sel), c = now && corner(now, W, H); if (c && Math.hypot(x - c[0], y - c[1]) < 17) { act = { kind: 'size', id: e.pointerId, d: Math.max(8, Math.hypot(x - now.x, y - now.y)), k: now.k }; return; }
    const over = Object.keys(PARTS).filter(on).map(id => [id, spot(id)]).filter(([, p]) => Math.abs(x - p.x) < Math.max(20, p.w * p.k / 2 + 2) && Math.abs(y - p.y) < Math.max(20, p.h * p.k / 2 + 2)).sort((a, b) => a[1].w * a[1].h * a[1].k ** 2 - b[1].w * b[1].h * b[1].k ** 2).map(o => o[0]); if (!over.length) return;
    const same = over.includes(sel); if (!same) { sel = over[0]; tray = false; show(); } const p = spot(sel); act = { kind: 'move', id: e.pointerId, dx: x - p.x, dy: y - p.y, x, y, next: same && over.length > 1 ? over[(over.indexOf(sel) + 1) % over.length] : null };
  };
  const drag = e => {
    if (act?.kind === 'panel' && act.id === e.pointerId) { const t = R.turned, dx = e.clientX - act.x, dy = e.clientY - act.y; spotted = [act.at[0] + (t ? dy : dx), act.at[1] + (t ? -dx : dy)]; panel.style.translate = `${spotted[0]}px ${spotted[1]}px`; return; }
    if (!hot.has(e.pointerId) || !act) return; const [x, y] = at(e), { W, H, s } = R.room; hot.set(e.pointerId, [x, y]);
    if (act.kind === 'pinch') { const [p, q] = [...hot.values()]; if (q) change(sel, { k: Math.round(clamp(act.k * Math.hypot(p[0] - q[0], p[1] - q[1]) / act.d, ...RANGE.k) * 100) / 100 }); return; } if (act.id !== e.pointerId) return;
    if (!act.moved) { if (act.kind === 'move' && Math.hypot(x - act.x, y - act.y) < 3) return; note(); act.moved = true; panel.classList.add('away'); } // a tap is not a move
    if (act.kind === 'size') { const p = spot(sel); change(sel, { k: Math.round(clamp(act.k * Math.hypot(x - p.x, y - p.y) / act.d, ...RANGE.k) * 100) / 100 }); return; }
    let X = x - act.dx, Y = y - act.dy; edit.gx = edit.gy = null; for (const id of Object.keys(PARTS)) if (id !== sel && on(id)) { const q = spot(id); if (edit.gx === null && Math.abs(q.x - X) < 2.5) X = edit.gx = q.x; if (edit.gy === null && Math.abs(q.y - Y) < 2.5) Y = edit.gy = q.y; }
    move(sel, X, Y, W, H, s); const p = spot(sel); move(sel, p.x, p.y, W, H, s);
  };
  const up = e => { hot.delete(e.pointerId); if (!act || (act.kind !== 'pinch' && act.id !== e.pointerId)) return; if (act.kind === 'move' && !act.moved && act.next && e.type === 'pointerup') { sel = act.next; play('tap'); } const was = act.kind; act = null; edit.gx = edit.gy = null; panel.classList.remove('away'); if (was !== 'panel') show(); };
  cv.addEventListener('pointerdown', down); addEventListener('pointermove', drag); addEventListener('pointerup', up); addEventListener('pointercancel', up); show(); requestAnimationFrame(dodge);
  return { panel, stop() { if (R.edit === edit) R.edit = null; load(kept); cv.removeEventListener('pointerdown', down); removeEventListener('pointermove', drag); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); } };
}
