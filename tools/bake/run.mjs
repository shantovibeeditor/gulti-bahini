// Bakes the realistic art into src/real. Usage: node tools/bake/run.mjs <what...> [--quick] [--out dir]
import puppeteer from 'puppeteer-core'; import { createServer } from 'vite'; import { fileURLToPath } from 'url'; import { mkdirSync, writeFileSync } from 'fs';
const here = p => fileURLToPath(new URL(p, import.meta.url)), a = process.argv.slice(2), quick = a.includes('--quick'), oi = a.indexOf('--out'), out = oi >= 0 ? a[oi + 1] : here('../../src/real'), want = a.filter((x, i) => !x.startsWith('--') && (oi < 0 || i !== oi + 1)); mkdirSync(out, { recursive: true });
const srv = await createServer({ configFile: here('vite.config.js') }); await srv.listen();
let b, p; // a fresh browser for each job, so graphics memory never piles up
async function fresh() { if (b) await b.close(); b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 150000, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }); p = await b.newPage(); p.on('pageerror', e => console.log('PAGE ERROR', e.message)); p.on('console', m => ['error', 'warn'].includes(m.type()) && !m.text().includes('404') && console.log(m.type(), m.text().slice(0, 900))); await p.goto('http://localhost:5199/'); await p.waitForFunction('window.ready', { timeout: 60000 }); }
const save = (n, url) => { const m = /^data:image\/(\w+);base64,(.*)$/s.exec(url), f = `${out}/${n}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`; writeFileSync(f, Buffer.from(m[2], 'base64')); console.log(f, Math.round(m[2].length * .75 / 1024) + ' KB'); };
const jobs = {
  level: () => p.evaluate(async q => { const c = bake.bakeLevel('chhad', q ? .8 : 1.6, q ? .3 : 1), r = [], n = 2, w = c.width / n; for (let i = 0; i < n; i++) { const o = document.createElement('canvas'); o.width = w; o.height = c.height; o.getContext('2d').drawImage(c, -i * w, 0); r.push(['chhad-' + i, o.toDataURL('image/webp', .86)]); } return r; }, quick),
  valley: () => p.evaluate(async q => { const c = bake.bakeValley(q ? .7 : 1.6, q ? .3 : 1), r = [], n = 2, w = c.width / n; for (let i = 0; i < n; i++) { const o = document.createElement('canvas'); o.width = w; o.height = c.height; o.getContext('2d').drawImage(c, -i * w, 0); r.push(['nodi-' + i, o.toDataURL('image/webp', .86)]); } return r; }, quick),
  range: () => p.evaluate(q => [0, 1].map(i => ['nodi-far-' + i, bake.bakeRange(i, q ? .4 : 1).toDataURL('image/webp', .84)]), quick),
  far0: () => p.evaluate(q => [['far-0', bake.bakeFar(0, q ? .4 : 1).toDataURL('image/webp', .84)]], quick),
  far1: () => p.evaluate(q => [['far-1', bake.bakeFar(1, q ? .4 : 1).toDataURL('image/webp', .84)]], quick),
  sky: () => p.evaluate(() => [['sky', bake.bakeSky().toDataURL('image/webp', .9)]]),
  body: () => p.evaluate(() => bake.bakeBody()),
};
for (const w of want.length ? want : Object.keys(jobs)) { const t = Date.now(); await fresh(); for (const [n, u] of await jobs[w]()) save(n, u); console.log(w, ((Date.now() - t) / 1000).toFixed(1) + 's'); }
await b.close(); await srv.close();
