// Settings screen, and the editor that moves and resizes every part of the match screen.
import { S, PARTS, RANGE, save, reset, place, move, change } from './settings.js';
import { setSound, play } from './audio.js';
import { bn } from './render.js';

const percent = v => bn(Math.round(v * 100)) + '%';
/** A value with a minus and a plus; holding a button keeps going. */
function stepper(el, label, range, get, set) {
  const [min, max, by] = range, fill = el('i'), text = el('span'), paint = () => { const v = get(); text.textContent = percent(v); fill.style.width = (v - min) / (max - min) * 100 + '%'; };
  const go = way => { const v = Math.min(max, Math.max(min, Math.round((get() + way * by) / by) * by)); if (Math.abs(v - get()) < 1e-6) return; set(Math.round(v * 100) / 100); paint(); play('tick'); };
  const key = (way, sign, name) => { let t = 0; const stop = () => clearTimeout(t), more = () => { go(way); t = setTimeout(more, 110); }; return el('button', { type: 'button', 'aria-label': `${label} ${name}`, onpointerdown: () => { go(way); clearTimeout(t); t = setTimeout(more, 420); }, onpointerup: stop, onpointerleave: stop, onpointercancel: stop, onclick: e => { if (!e.detail) go(way); } }, sign); };
  const n = el('div.step', { role: 'group', 'aria-label': label }, key(-1, '−', 'কমান'), el('div', {}, fill, text), key(1, '+', 'বাড়ান')); paint(); return el('div.opt', {}, el('div.lbl', {}, label), n);
}

/** h: { el, btn, seg } from main.js, `again` shows this screen anew, `arrange` opens the editor, `close` goes back. */
export function setupCard({ el, btn, seg, again, arrange, close }) {
  const dial = (label, k, after) => stepper(el, label, RANGE[k], () => S[k], v => { S[k] = v; save(); after?.(); });
  const pick = (label, k, opts) => { const n = seg(label, opts, S[k], true, v => { S[k] = v; save(); n.replaceWith(pick(label, k, opts)); }); return n; }, yes = [[true, 'হ্যাঁ'], [false, 'না']];
  return el('div.screen', {}, el('div.board.wide', { role: 'dialog', 'aria-label': 'সেটিং' }, el('h2', {}, 'সেটিং'), el('div.set', {},
    el('div', {}, btn('বোতাম সাজান', '.sun', arrange), el('p.tiny', {}, 'সব বোতাম সরান, ছোট বড় করুন।'), dial('খেলার ম্যাপ কত বড় দেখাবে', 'zoom'), dial('বন্দুক ঘোরার গতি', 'aim')),
    el('div', {}, dial('শব্দ', 'vol', setSound), pick('স্টিক কোথায় থাকবে', 'free', [[true, 'আঙুলের নিচে'], [false, 'এক জায়গায়']]), el('div.two', {}, pick('গুলি লক্ষ্য ধরবে', 'help', yes), pick('স্ক্রিন কাঁপবে', 'shake', yes)))),
    el('div.row', {}, btn('সব আগের মতো', '.plain', () => { reset(); setSound(); again(); }), btn('ঠিক আছে', '', close))));
}

/** The editor: tap a part, drag it, and set its size in the panel. Returns { panel, stop }. */
export function arranger({ el, btn, cv, R, done }) {
  const before = JSON.stringify(S.parts), ids = Object.keys(PARTS), name = el('b'), dials = el('div.two'), hide = btn('', '.plain', () => { change(sel, { off: !S.parts[sel]?.off }); show(); });
  let sel = 'bomb', grab = null; const edit = R.edit = { id: sel };
  const at = e => { const [x, y] = R.toStage(e.clientX, e.clientY), { u } = R.room; return [x / u, y / u]; }, spot = id => { const { W, H, s, u } = R.room; return place(id, W, H, s, u); };
  const show = () => {
    edit.id = sel; name.textContent = PARTS[sel].bn; const c = () => S.parts[sel] || {}; hide.hidden = !PARTS[sel].hide; hide.textContent = c().off ? 'দেখান' : 'লুকান';
    dials.replaceChildren(stepper(el, 'সাইজ', RANGE.k, () => c().k ?? 1, k => change(sel, { k })), stepper(el, 'কতটা স্পষ্ট', RANGE.o, () => c().o ?? 1, o => change(sel, { o })));
    panel.classList.toggle('low', spot(sel).y < R.room.H * .5); // the panel keeps out of the way of the part being changed
  };
  const next = way => { sel = ids[(ids.indexOf(sel) + way + ids.length) % ids.length]; play('tap'); show(); };
  const panel = el('div.fit', { role: 'dialog', 'aria-label': 'বোতাম সাজান' }, el('div.pick', {}, btn('‹', '.plain', () => next(-1), { ariaLabel: 'আগেরটা' }), name, btn('›', '.plain', () => next(1), { ariaLabel: 'পরেরটা' })), dials,
    el('div.row', {}, hide, btn('বাতিল', '.plain', () => { S.parts = JSON.parse(before); done(); }), btn('আগের মতো', '.plain', () => { S.parts = {}; show(); }), btn('সেভ', '', () => { save(); done(); })));
  const down = e => {
    e.preventDefault(); const [x, y] = at(e), over = ids.map(id => [id, spot(id)]).filter(([, p]) => Math.abs(x - p.x) < Math.max(22, p.w * p.k / 2) && Math.abs(y - p.y) < Math.max(22, p.h * p.k / 2)); if (!over.length) return;
    const hit = over.find(([id]) => id === sel) || over.sort((a, b) => a[1].w * a[1].h * a[1].k ** 2 - b[1].w * b[1].h * b[1].k ** 2)[0]; sel = hit[0]; grab = { id: e.pointerId, dx: x - hit[1].x, dy: y - hit[1].y }; show();
  };
  const drag = e => { if (grab?.id !== e.pointerId) return; panel.classList.add('away'); const [x, y] = at(e), { W, H, s } = R.room; move(sel, x - grab.dx, y - grab.dy, W, H, s); const p = spot(sel); move(sel, p.x, p.y, W, H, s); };
  const up = e => { if (grab?.id !== e.pointerId) return; grab = null; panel.classList.remove('away'); show(); };
  cv.addEventListener('pointerdown', down); addEventListener('pointermove', drag); addEventListener('pointerup', up); addEventListener('pointercancel', up); show();
  return { panel, stop() { R.edit = null; cv.removeEventListener('pointerdown', down); removeEventListener('pointermove', drag); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); save(); } };
}
