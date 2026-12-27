// Checks that two browsers can reach each other through PeerJS: directly, and through each TURN relay alone.
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'fs';
const lib = readFileSync('node_modules/peerjs/dist/peerjs.min.js', 'utf8');
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const stun = { urls: 'stun:stun.l.google.com:19302' };
const turn = h => ({ urls: `turn:${h}.turn.peerjs.com:3478`, username: 'peerjs', credential: 'peerjsp' });
const cases = {
  direct: { iceServers: [stun] },
  'relay-eu': { iceServers: [turn('eu-0')], iceTransportPolicy: 'relay' },
  'relay-us': { iceServers: [turn('us-0')], iceTransportPolicy: 'relay' },
};
await Promise.all(Object.entries(cases).map(async ([name, config]) => {
  const page = await browser.newPage();
  await page.evaluate(lib);
  const r = await page.evaluate(async (config, name) => {
    const t0 = performance.now(), id = 'gb-probe-' + Math.random().toString(36).slice(2, 9);
    return await new Promise(res => {
      const done = o => res(JSON.stringify({ ...o, ms: Math.round(performance.now() - t0) }));
      setTimeout(() => done({ ok: false, why: 'timeout' }), 25000);
      const a = new Peer(id, { config }), b = new Peer({ config });
      a.on('error', e => done({ ok: false, why: 'a ' + e.type })); b.on('error', e => done({ ok: false, why: 'b ' + e.type }));
      a.on('connection', c => c.on('data', d => c.send(d)));
      let ao = false, bo = false;
      const go = () => { if (!ao || !bo) return;
        const c = b.connect(id, { serialization: 'json', reliable: false }); const rtts = [];
        c.on('open', () => { const p = () => c.send({ t: performance.now() }); p();
          c.on('data', d => { rtts.push(performance.now() - d.t); rtts.length < 15 ? setTimeout(p, 40) : done({ ok: true, rttMs: Math.round(rtts.sort((x, y) => x - y)[7]) }); }); }); };
      a.on('open', () => { ao = true; go(); }); b.on('open', () => { bo = true; go(); });
    });
  }, config, name);
  console.log(name, r);
}));
await browser.close();
