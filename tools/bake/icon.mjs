// Makes the app icons (iPhone, web, Android) from the game's own character. Needs `npm run dev` running. Usage: node tools/bake/icon.mjs
import puppeteer from 'puppeteer-core'; import { writeFileSync } from 'fs';
const root = new URL('../../', import.meta.url).pathname, b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true }), p = await b.newPage();
await p.goto('http://localhost:5190/'); await p.waitForSelector('.board');
const pics = await p.evaluate(async () => {
  const r = await import('/src/real.js'); await r.peopleReady;
  // k: how much of the square the character fills. Android cuts the picture to a circle or a rounded square, so it gets more room there.
  const draw = (size, k, round) => {
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d', { alpha: !!round }); x.imageSmoothingQuality = 'high'; if (round) { x.beginPath(); x.arc(size / 2, size / 2, size / 2, 0, 7); x.clip(); } x.scale(size / 100, size / 100);
    let g = x.createRadialGradient(50, 40, 5, 50, 50, 75); g.addColorStop(0, '#ffe07a'); g.addColorStop(.55, '#f7a531'); g.addColorStop(1, '#d9481f'); x.fillStyle = g; x.fillRect(0, 0, 100, 100);
    x.save(); x.translate(50, 44); x.fillStyle = 'rgba(255,244,200,.28)'; for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.beginPath(); x.moveTo(0, 0); x.lineTo(-13, -100); x.lineTo(13, -100); x.fill(); } x.restore();
    x.translate(50, 50); x.scale(k, k); x.translate(-50, -50); x.shadowColor = 'rgba(60,15,20,.45)'; x.shadowBlur = size * .03; x.shadowOffsetY = size * .015;
    x.translate(39, 75); x.scale(1.62, 1.62); r.drawPerson(x, 0, { aim: -.12, vx: 0, vy: 0, ground: true, walk: 0, t: 0, gun: 'ak' }); return c.toDataURL('image/png').split(',')[1];
  };
  const out = { 'public/icon-180.png': draw(180, 1), 'public/icon-192.png': draw(192, 1), 'public/icon-512.png': draw(512, 1), 'public/icon-mask.png': draw(512, .8) };
  for (const [d, s] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) { const f = `android/app/src/main/res/mipmap-${d}/ic_launcher`; out[f + '.png'] = draw(s, 1); out[f + '_round.png'] = draw(s, .86, true); out[f + '_foreground.png'] = draw(s * 2.25, .66); }
  return out;
});
for (const f in pics) writeFileSync(root + f, Buffer.from(pics[f], 'base64')); console.log(Object.keys(pics).length + ' icons'); await b.close();
