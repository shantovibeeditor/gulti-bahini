// After one visit, the built game must open and play solo with no internet.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true }), p = await b.newPage(); let err = 0; p.on('pageerror', e => { err++; console.log('page error', e.message); });
const click = t => p.evaluate(t => [...document.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(t)).click(), t);
await p.goto((process.env.URL || 'http://localhost:5191/') + '?debug=1'); await p.waitForSelector('.board'); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForSelector('.board'); await new Promise(r => setTimeout(r, 800));
await p.setOfflineMode(true); await p.reload(); await p.waitForSelector('.board', { timeout: 8000 }); await click('একা খেলুন'); await click('খেলা শুরু'); await p.waitForFunction(() => gb.game.sim?.tick > 60, { timeout: 12000 }); const font = await p.evaluate(() => document.fonts.check('800 20px "Baloo Da 2"', 'গ'));
console.log(!err && font ? 'offline ok' : 'offline problem', { err, font }); await b.close(); process.exit(err || !font ? 1 : 0);
