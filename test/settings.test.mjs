// Settings and the button editor, with real touches. Usage: node test/settings.test.mjs [address] [screenshot dir]
import puppeteer from 'puppeteer-core';
import { tidy, PARTS } from '../src/settings.js';
const [U = 'http://localhost:5190/', dir] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
// stored nonsense must never break the screen
for (const junk of [null, 5, 'x', [], { zoom: 'a', aim: 1e9, vol: -4, free: 1, parts: 7 }, { parts: { move: { x: NaN, y: 'q', k: 99, o: 0, off: true }, map: { x: 9, y: -9, k: 0, off: true }, ghost: { x: 1 } } }]) { const t = tidy(junk); if (!(t.zoom >= .7 && t.zoom <= 1.5 && t.aim <= 2.4 && t.vol >= 0 && typeof t.free === 'boolean' && Object.keys(t.parts).every(k => PARTS[k] && t.parts[k].k >= .5 && t.parts[k].k <= 2 && t.parts[k].o >= .2) && !t.parts.move?.off)) ok(false, 'junk settings survive: ' + JSON.stringify(junk)); }
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio'] });
async function phone(w, h, tag) {
  const c = await b.createBrowserContext(), p = await c.newPage(); p.on('pageerror', e => ok(false, tag + ' page error: ' + e.message)); await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: true, hasTouch: true, isLandscape: w > h }); await p.goto(U + '?debug=1'); await p.waitForSelector('#nm'); await wait(900);
  const snap = n => dir && p.screenshot({ path: `${dir}/set-${tag}-${n}.png` }), press = t => p.evaluate(t => { const n = [...document.querySelectorAll('button')].filter(x => !x.hidden).find(x => x.textContent.trim().startsWith(t)); if (!n) throw new Error('no button ' + t); n.click(); }, t);
  /** Middle of a part on the glass, also when the picture is turned. */
  const where = id => p.evaluate(async id => { const s = gb.set, { W, H, s: e, u } = gb.R.room, q = s.place(id, W, H, e, u); return { x: gb.R.turned ? innerWidth - q.y * u : q.x * u, y: gb.R.turned ? q.x * u : q.y * u, k: q.k, off: q.off, r: q.w * q.k / 2 * u }; }, id);
  const drag = async (id, dx, dy) => { const a = await where(id), t = await p.touchscreen.touchStart(a.x, a.y); for (let i = 1; i <= 6; i++) { await t.move(a.x + dx * i / 6, a.y + dy * i / 6); await wait(16); } if (id === 'bomb') await snap('drag'); await t.end(); await wait(150); return [a, await where(id)]; };
  return { p, snap, press, where, drag, close: () => c.close() };
}
const inside = p => p.evaluate(() => { const r = [...document.querySelectorAll('.board, .fit')].map(n => n.getBoundingClientRect()); return r.every(r => r.left >= -1 && r.right <= innerWidth + 1); });
async function land(w, h) {
  const tag = w + 'x' + h, q = await phone(w, h, tag), { p } = q, t = m => `[${tag}] ${m}`; await q.press('সেটিং'); await wait(300); await q.snap('card'); ok(await inside(p), t('settings fit the width'));
  await p.evaluate(() => { document.querySelector('[aria-label="খেলার ম্যাপ কত বড় দেখাবে বাড়ান"]').click(); document.querySelector('[aria-label="বন্দুক ঘোরার গতি কমান"]').click(); }); ok(await p.evaluate(() => gb.set.S.zoom === 1.1 && gb.set.S.aim === .8), t('plus and minus change a value'));
  await q.press('বোতাম সাজান'); await wait(700); await q.snap('edit'); ok(await inside(p), t('editor panel fits'));
  const sign = w > h ? [-90, -40] : [40, -90], [a, z] = await q.drag('bomb', ...sign); ok(Math.hypot(z.x - a.x - sign[0], z.y - a.y - sign[1]) < 3, t('the grenade button follows the finger'));
  for (let i = 0; i < 4; i++) await p.evaluate(() => document.querySelector('[aria-label="সাইজ বাড়ান"]').click()); const big = await q.where('bomb'); ok(Math.abs(big.k - 1.4) < .01 && big.r > a.r * 1.35, t('and grows to 140%'));
  await q.drag('move', ...(w > h ? [30, -20] : [20, 30])); const choose = async id => { for (let i = 0; i < 12 && await p.evaluate(() => gb.R.edit.id) !== id; i++) await p.evaluate(() => document.querySelector('[aria-label="পরেরটা"]').click()); await wait(100); };
  await choose('time'); const [t0, far] = await q.drag('time', ...(w > h ? [60, -300] : [300, 60])); ok(Math.hypot(far.x - t0.x, far.y - t0.y) > 50 && (w > h ? far.y > 5 : far.x < w - 5), t('nothing can be pushed off the screen')); await wait(200); await q.snap('low');
  await choose('map'); await q.press('লুকান'); ok((await q.where('map')).off, t('the small map can be hidden')); await wait(200); await q.snap('done'); await q.press('সেভ'); await wait(200); await q.press('ঠিক আছে'); await wait(200);
  await p.reload(); await p.waitForSelector('#nm'); await wait(700); const kept = await q.where('bomb'); ok(Math.abs(kept.k - 1.4) < .01 && await p.evaluate(() => gb.set.S.zoom === 1.1), t('everything is still there after a restart'));
  // in a match: the moved button throws a grenade, the moved stick flies, the wheel opens the settings and the match goes on
  await q.press('একা'); await wait(200); await q.press('খেলা শুরু'); await p.waitForFunction(() => gb.game.count <= 0 && gb.view.players.length, { timeout: 20000 }); await wait(300); await p.evaluate(() => { const s = gb.game.sim; for (const id of [...s.players.keys()]) if (id !== 'h') s.players.delete(id); });
  const g = await q.where('bomb'); await p.touchscreen.tap(g.x, g.y); await wait(200); ok(await p.evaluate(() => gb.game.sim.players.get('h').bombs) === 1, t('the grenade button works at its new place'));
  const mv = await q.where('move'), T = await p.touchscreen.touchStart(mv.x, mv.y), up = w > h ? [0, -70] : [70, 0]; await T.move(mv.x + up[0], mv.y + up[1]); await wait(900); ok(await p.evaluate(() => gb.game.sim.players.get('h').jet), t('the stick flies at its new place')); await q.snap('play'); await T.end();
  const wheel = await q.where('gear'), before = await p.evaluate(() => gb.view.left); await p.touchscreen.tap(wheel.x, wheel.y); await wait(500); ok(await p.evaluate(() => !!document.querySelector('.set')), t('the wheel opens the settings in a match')); await q.press('বোতাম সাজান'); await wait(400); await q.snap('live'); await q.press('আগের মতো'); await q.press('সেভ'); await wait(100); await q.press('ঠিক আছে'); await wait(300);
  ok(await p.evaluate(b => gb.input.on && !gb.R.edit && gb.view.left < b && !document.querySelector('.board'), before), t('back in the running match')); const home = await q.where('bomb'); ok(home.k === 1 && !(await q.where('map')).off, t('buttons are back where they came from')); await q.close();
}
await Promise.all([land(844, 390), land(667, 330), land(390, 760)]); await Promise.race([b.close(), wait(3000)]); console.log(bad ? bad + ' problem(s)' : 'settings ok'); process.exit(bad ? 1 : 0);
