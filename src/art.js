// Characters, weapons and pickups, all drawn as vectors in a rickshaw-painting style: flat bright paint, heavy ink line.
export const INK = '#2a1030';
export const TAU = Math.PI * 2;
const FONT = '"Baloo Da 2", sans-serif', wide = new Map();
/** One line of bold text. Safari ignores textAlign for Bangla, so the start is worked out here and the text is always drawn from the left. */
export function words(c, s, x, y, size, fill, edge, align = 'center', max = 1e4, rim = .24) {
  s = String(s); let w = wide.get(s); if (w === undefined) { if (wide.size > 600) wide.clear(); c.font = `800 100px ${FONT}`; c.textAlign = 'left'; wide.set(s, w = c.measureText(s).width / 100); }
  w = Math.min(max, w * size); c.font = `800 ${size}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; x -= align === 'center' ? w / 2 : align === 'right' ? w : 0;
  if (edge) { c.lineJoin = 'round'; c.lineWidth = size * rim; c.strokeStyle = edge; c.strokeText(s, x, y, max); } c.fillStyle = fill; c.fillText(s, x, y, max);
}

export function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
export function poly(c, ...p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
export function disc(c, x, y, r, ry = r, rot = 0) { c.beginPath(); c.ellipse(x, y, r, ry, rot, 0, TAU); }
export function ink(c, fill, lw = 2.4, line = INK) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = line; c.stroke(); } }
export function line(c, col, lw, ...p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.lineWidth = lw; c.strokeStyle = col; c.stroke(); }
/** Limb: ink line with a skin line on top. */
function limb(c, col, w, ...p) { line(c, INK, w + 4, ...p); line(c, col, w, ...p); }

export const CHARS = [
  { bn: 'মামা', skin: '#b87945', hair: '#24141f', top: '#fff4dc', low: ['#2563c4', '#f7ead0', '#f0442b'], gam: ['#e2263c', '#fff4dc'], size: 1, tag: '#f0442b' },
  { bn: 'দাদু', skin: '#c48a58', hair: '#f4efe6', top: '#f2dfb4', low: ['#16834a', '#f3e3b8', '#0b4f35'], gam: ['#ff9d1c', '#7a1f4d'], size: 1, tag: '#1f9d55' },
  { bn: 'নানি', skin: '#c99263', hair: '#f4efe6', top: '#c4173f', low: ['#fff6e6', '#fff6e6', '#d3183f'], gam: ['#fff6e6', '#d3183f'], size: .96, tag: '#d61f69' },
  { bn: 'আপা', skin: '#c08552', hair: '#1d1220', top: '#ff8a1f', low: ['#ff8a1f', '#ffc247', '#c22a6b'], gam: ['#0fa39a', '#ffe38a'], size: .98, tag: '#ff8a1f' },
  { bn: 'ভাইয়া', skin: '#a96b3c', hair: '#1a1018', top: '#ffc61a', low: ['#7a2fa3', '#d9a8f0', '#ffc61a'], gam: ['#19a05a', '#fff4dc'], size: 1.02, tag: '#7a2fa3' },
  { bn: 'পিচ্চি', skin: '#bd8250', hair: '#1f1420', top: '#0c8f52', low: ['#f0442b', '#ffd23f', '#8f1238'], gam: ['#e2263c', '#fff4dc'], size: .88, tag: '#0fa39a' },
];

function gamchha(c, g, w) { // checks across the current clip
  c.fillStyle = g[0]; c.fillRect(-60, -60, 120, 120);
  c.strokeStyle = g[1]; c.lineWidth = w; c.globalAlpha = .85; c.beginPath();
  for (let i = -60; i <= 60; i += w * 3.2) { c.moveTo(i, -60); c.lineTo(i, 60); c.moveTo(-60, i); c.lineTo(60, i); }
  c.stroke(); c.globalAlpha = 1;
}
// The check pattern replaces the current path, so the outline goes down first at double width and the cloth covers its inner half.
function clothed(c, g, w, lw = 2.2) { c.save(); c.lineWidth = lw * 2; c.strokeStyle = INK; c.stroke(); c.clip(); gamchha(c, g, w); c.restore(); }

function lungi(c, ch, i, swing, blow) {
  const [a, b, d] = ch.low, l = -10 - blow * 2 - Math.max(0, swing) * 4, r = 10 - blow * 2 + Math.max(0, -swing) * 4, bot = i === 4 ? 14 : i === 5 ? 19 : 21;
  c.beginPath(); c.moveTo(-9, 1); c.lineTo(9, 1); c.quadraticCurveTo(11, 10, r + 1, bot); c.quadraticCurveTo(blow * -3, bot + 3, l - 1, bot); c.quadraticCurveTo(-11, 10, -9, 1); c.closePath();
  c.save(); c.lineWidth = 4.8; c.strokeStyle = INK; c.stroke(); c.clip();
  c.fillStyle = a; c.fillRect(-26, -4, 52, 34);
  if (i === 2) { c.fillStyle = d; c.fillRect(-26, bot - 4, 52, 5); }
  else {
    c.strokeStyle = b; c.lineWidth = 1.6; c.globalAlpha = .75; c.beginPath();
    for (let x = -24; x < 26; x += 6) { c.moveTo(x, 0); c.lineTo(x + (x - blow * 6) * .18, bot + 3); }
    for (let y = 6; y < 24; y += 6) { c.moveTo(-26, y); c.lineTo(26, y); }
    c.stroke(); c.globalAlpha = 1; c.fillStyle = d; c.fillRect(-26, bot - 2.5, 52, 4);
  }
  c.restore();
}

function head(c, ch, i, t, hurt, dead) {
  const S = ch.skin;
  if (i === 3) { // braid
    c.beginPath(); c.moveTo(-9, -22); c.quadraticCurveTo(-21, -14, -17 + Math.sin(t * 4) * 1.5, 1); c.lineWidth = 8.5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#4a2a48'; c.stroke();
    disc(c, -17 + Math.sin(t * 4) * 1.5, 2, 3.6); ink(c, '#ff3f7f', 1.8);
  }
  if (i === 2) { disc(c, -13, -26, 6.5); ink(c, ch.hair); }
  disc(c, 0, -20, 13.2, 12.6); ink(c, S);
  if (i !== 1) { disc(c, -6.5, -17.5, 2.6, 3.4); ink(c, S, 1.8); }
  // hair and headgear
  if (i === 0) { c.beginPath(); c.moveTo(-13, -17); c.quadraticCurveTo(-15, -35, 1, -34); c.quadraticCurveTo(14, -34, 12, -24); c.quadraticCurveTo(2, -29, -7, -23); c.quadraticCurveTo(-8, -18, -13, -17); c.closePath(); ink(c, ch.hair, 2); }
  if (i === 1) { // the monkey cap
    c.beginPath(); c.moveTo(-14, -8); c.quadraticCurveTo(-18, -36, 0, -36); c.quadraticCurveTo(16, -36, 14, -25); c.quadraticCurveTo(4, -30, -1, -22); c.quadraticCurveTo(-4, -14, 2, -7); c.closePath(); ink(c, '#8f1f3c');
    line(c, '#ffb52e', 2.6, -14.5, -21, -8, -29, 1, -32.5, 12, -30); disc(c, -2, -37, 4.4); ink(c, '#ffb52e', 2);
    c.beginPath(); c.moveTo(-1, -13); c.quadraticCurveTo(5, -9, 13, -15); c.quadraticCurveTo(14, -3, 5, -2); c.quadraticCurveTo(-2, -4, -1, -13); c.closePath(); ink(c, ch.hair, 2);
  }
  if (i === 2) { c.beginPath(); c.moveTo(-13, -15); c.quadraticCurveTo(-16, -34, 0, -34); c.quadraticCurveTo(13, -34, 12.5, -24); c.quadraticCurveTo(2, -31, -6, -21); c.quadraticCurveTo(-8, -16, -13, -15); c.closePath(); ink(c, ch.hair, 2); }
  if (i === 3) { c.beginPath(); c.moveTo(-13, -13); c.quadraticCurveTo(-17, -35, 1, -34); c.quadraticCurveTo(15, -33, 12.6, -20); c.quadraticCurveTo(8, -28, 1, -29); c.quadraticCurveTo(-5, -26, -7, -16); c.closePath(); ink(c, ch.hair, 2); }
  if (i === 4) {
    poly(c, -13, -22, -15, -33, -9, -31, -8, -39, -2, -33, 2, -40, 6, -33, 12, -36, 12, -25); ink(c, ch.hair, 2);
    c.beginPath(); c.moveTo(-13.4, -22); c.quadraticCurveTo(0, -29, 13, -25); c.lineTo(12.6, -29.5); c.quadraticCurveTo(0, -34, -13, -27); c.closePath(); clothed(c, ch.gam, 1.3, 2);
    c.beginPath(); c.moveTo(-13, -26); c.lineTo(-23, -29 + Math.sin(t * 9) * 2); c.lineTo(-20, -22 + Math.sin(t * 9 + 1) * 2); c.closePath(); ink(c, ch.gam[0], 2);
  }
  if (i === 5) { // cap worn backwards
    c.beginPath(); c.moveTo(-13.5, -21); c.quadraticCurveTo(-13, -35, 0, -35); c.quadraticCurveTo(13, -35, 13, -23); c.quadraticCurveTo(0, -27, -13.5, -21); c.closePath(); ink(c, '#f0442b', 2.2);
    c.beginPath(); c.moveTo(-12, -23); c.quadraticCurveTo(-22, -23, -23, -17); c.quadraticCurveTo(-16, -17, -11, -19); c.closePath(); ink(c, '#ffd23f', 2);
  }
  // face
  if (dead) { for (const x of [3, 9.5]) { line(c, INK, 2, x - 2, -22, x + 2, -18); line(c, INK, 2, x + 2, -22, x - 2, -18); } disc(c, 6, -12, 2.6); ink(c, '#7a1f3a', 1.5); return; }
  const blink = (t * .7 + i * .37) % 3 < .1;
  if (i === 4) { rr(c, -1, -24, 8, 6.4, 2.4); ink(c, '#1a1018', 1); rr(c, 8, -24, 6.4, 6.4, 2.4); ink(c, '#1a1018', 1); line(c, '#1a1018', 2, -10, -21.5, 9, -22); line(c, '#6fe3ff', 1.4, 1, -20, 4, -22.6); }
  else if (blink || hurt) { line(c, INK, 2, 1, -20, 5, hurt ? -21.5 : -20); line(c, INK, 2, 8, hurt ? -21.5 : -20, 12, -20); }
  else for (const x of [3.8, 10]) { disc(c, x, -20.4, 2.9, 3.7); ink(c, '#fff', 1.1); disc(c, x + .9, -20, 1.6, 2); ink(c, INK, 0); }
  if (i === 1 || i === 2) { for (const x of [3, 10]) { disc(c, x, -20.4, 4.4); c.lineWidth = 1.7; c.strokeStyle = '#3a2430'; c.stroke(); } }
  if (i === 0) { c.beginPath(); c.moveTo(6.5, -15.5); c.quadraticCurveTo(1, -16.5, -1.5, -11.6); c.quadraticCurveTo(3, -12, 6.5, -12.7); c.quadraticCurveTo(10, -12, 14, -11.6); c.quadraticCurveTo(12, -16.5, 6.5, -15.5); c.closePath(); ink(c, ch.hair, 1); }
  else if (i !== 1) { c.beginPath(); c.arc(6.5, hurt ? -10.5 : -14.5, 3.4, hurt ? Math.PI + .4 : .3, hurt ? -.4 : Math.PI - .3); c.lineWidth = 1.9; c.strokeStyle = i === 2 ? '#b3132f' : INK; c.stroke(); }
  if (i === 2 || i === 3) { disc(c, 6.8, -28, 1.7); ink(c, '#e0143c', 0); }
}

/** s: aim, vx, vy, ground, jet, t, gun, hurt, dead, walk. Origin is the body centre; feet sit at +26. */
export function drawChar(c, i, s) {
  const ch = CHARS[i % CHARS.length], f = Math.cos(s.aim) < 0 ? -1 : 1, a = f > 0 ? s.aim : Math.PI - s.aim, vx = s.vx * f / 285, k = ch.size;
  i %= CHARS.length;
  c.save(); c.lineCap = c.lineJoin = 'round';
  c.translate(0, 26 * (1 - k)); c.scale(f * k, k);
  const moving = s.ground && Math.abs(vx) > .12, swing = moving ? Math.sin(s.walk) * Math.min(1, Math.abs(vx) * 1.3) : 0;
  c.translate(0, moving ? -Math.abs(Math.cos(s.walk)) * 1.6 : Math.sin(s.t * 3 + i) * .4);
  c.rotate(s.ground ? vx * .07 : vx * .2);
  // pressure cooker jetpack
  if (s.jet) {
    const L = 13 + Math.random() * 9;
    poly(c, -19.5, 12, -11, 12, -15 - vx * 5, 12 + L); ink(c, '#ff7a1a', 0); poly(c, -17.5, 12, -13, 12, -15 - vx * 3, 12 + L * .6); ink(c, '#ffe680', 0);
  }
  rr(c, -19, 8, 8, 5, 1.5); ink(c, '#6b7787', 2);
  rr(c, -22.5, -11, 14, 20, 4); ink(c, '#cfd8e0'); c.fillStyle = '#fff'; c.fillRect(-20, -7, 2.6, 12);
  rr(c, -23.5, -13, 16, 5, 2.4); ink(c, '#aab5c0', 2); rr(c, -17.5, -17.5, 4, 5, 1.2); ink(c, '#f0442b', 1.8);
  // back arm, legs
  const legA = s.ground ? swing * 8 : 5 + vx * -5, legB = s.ground ? -swing * 8 : -5 + vx * -5, ly = s.ground ? 25 : 23;
  limb(c, ch.skin, 5, -4, 12, -4 + legB * .5, 18, -4 + legB, ly - Math.max(0, -swing) * 3);
  limb(c, ch.skin, 5, 4, 12, 4 + legA * .5, 18, 4 + legA, ly - Math.max(0, swing) * 3);
  for (const [x, y] of [[-4 + legB, ly - Math.max(0, -swing) * 3], [4 + legA, ly - Math.max(0, swing) * 3]]) { rr(c, x - 4, y - 1.4, 10, 4, 2); ink(c, i === 4 ? '#fff' : '#7a4a22', 1.8); }
  lungi(c, ch, i, swing, clampv(vx));
  // body
  rr(c, -9.5, -10, 19, 14, 5); ink(c, ch.top);
  if (i === 0) { c.beginPath(); c.arc(3, -10, 5.5, .15, Math.PI - .15); ink(c, ch.skin, 1.7); }
  if (i === 1) { line(c, INK, 1.4, 4, -9, 4, 0); disc(c, 4, -3, 1); ink(c, INK, 0); }
  if (i === 5) { disc(c, 2, -3, 4.2); ink(c, '#f0442b', 0); }
  // gamchha, orna or anchal
  const wind = Math.sin(s.t * 7 + i) * 2 - s.vx * f / 22, fall = Math.min(8, Math.max(-14, -s.vy / 30));
  if (i === 5) { c.beginPath(); c.moveTo(-6, -10); c.quadraticCurveTo(-18 + wind * .4, -4, -25 + wind, 12 + fall); c.lineTo(-12 + wind * .8, 16 + fall); c.quadraticCurveTo(-8, 2, 1, -8); c.closePath(); clothed(c, ch.gam, 1.8); }
  else if (i !== 4) {
    c.beginPath(); c.moveTo(-8, -11); c.lineTo(-2, -11.5); c.quadraticCurveTo(-3 + wind * .3, 0, -7 + wind, 13 + fall); c.lineTo(-15 + wind, 11 + fall); c.quadraticCurveTo(-9, -2, -8, -11); c.closePath(); clothed(c, ch.gam, i === 2 ? .5 : 1.5);
    poly(c, -8, -11, 0, -11.5, 8, 2, 2.5, 4); clothed(c, ch.gam, i === 2 ? .5 : 1.5, 1.9);
  }
  head(c, ch, i, s.t, s.hurt, s.dead);
  // weapon and hands
  if (!s.dead) {
    c.save(); c.translate(3, -3); c.rotate(a);
    limb(c, ch.skin, 4.6, -2, 2, 7, 5, 15, 1.5);
    c.translate(9 - (s.kick || 0) * 6, 0); drawGun(c, s.gun, s.t);
    disc(c, 7, 2, 3.7); ink(c, ch.skin, 2);
    c.restore();
  } else { limb(c, ch.skin, 4.6, 6, -5, 16, -12); limb(c, ch.skin, 4.6, -6, -5, -15, -13); }
  c.restore();
}
const clampv = v => Math.max(-1.2, Math.min(1.2, v));

/** What the guns are called. */
/** Sides of a team match: 1 red, 2 blue. */
export const TEAM = [null, { bn: 'লাল দল', col: '#e8402c', glow: '#ff5a48', pale: '#ffd9d2' }, { bn: 'নীল দল', col: '#2f7fe6', glow: '#4aa0ff', pale: '#d6e8ff' }];
/** Which clothes: in a team match everybody wears the colour of their side, otherwise their own character's. */
export const dress = p => p.team === 1 ? 0 : p.team === 2 ? 5 : p.char;
export const BOMBBN = { grenade: 'গ্রেনেড', smoke: 'ধোঁয়া', gas: 'গ্যাস' };
export const GUNBN = { pistol: 'পিস্তল', uzi: 'উজি', magnum: 'ম্যাগনাম', smg: 'এসএমজি', ak: 'একে রাইফেল', m4: 'এম৪ রাইফেল', shotgun: 'শটগান', mini: 'মিনিগান', flame: 'আগুনের বন্দুক', laser: 'লেজার', sniper: 'স্নাইপার', rocket: 'রকেট লঞ্চার' };
/** Simple shapes for the guns and pickups. The game normally shows the baked pictures (real.js); these only appear if those cannot load. */
const SHAPE = { pistol: [[8, -4, 17, 4], [9, -1, 4, 8]], smg: [[3, -4, 20, 5], [23, -3, 6, 3], [9, 1, 4, 7], [16, 1, 3, 10], [-6, -4, 9, 2]], ak: [[4, -3, 28, 5], [32, -2, 9, 2], [-11, -1, 15, 5], [16, 2, 5, 9], [9, 2, 3, 6]], shotgun: [[4, -4, 36, 3], [16, -1, 11, 4], [-12, -2, 16, 5], [8, 1, 3, 6]], sniper: [[-12, -2, 32, 5], [20, -3, 30, 2], [6, -9, 16, 3], [8, 3, 3, 6]], rocket: [[-6, -8, 42, 7], [36, -7, 9, 5], [10, -1, 4, 7], [19, -1, 3, 6]] };
export function drawGun(c, k) { for (const [x, y, w, h] of SHAPE[k] || SHAPE.pistol) { rr(c, x, y, w, h, 1.4); ink(c, '#4a505a', 1.6); } }
export function drawBoma(c, t, k) { if (k === 'smoke' || k === 'gas') { rr(c, -6, -8, 12, 19, 2); ink(c, k === 'gas' ? '#7fae2a' : '#8d969e', 2.2); c.fillStyle = k === 'gas' ? '#ffd23f' : '#fff'; c.fillRect(-5, -1, 10, 5); } else disc(c, 0, 2, 7, 8); if (k !== 'smoke' && k !== 'gas') ink(c, '#5d6b2c', 2.2); rr(c, -3, -9, 6, 4, 1); ink(c, '#8a929c', 1.6); if ((t * 12 | 0) % 2) { disc(c, 0, -13, 3); ink(c, '#ffb52e', 0); } }
export function drawCha(c) {
  poly(c, -8, -8, 8, -8, 5.6, 9, -5.6, 9); ink(c, 'rgba(255,255,255,.55)', 2.4); poly(c, -7, -4, 7, -4, 5, 7.8, -5, 7.8); ink(c, '#c26a24', 0);
}
export function drawItem(c, k) { if (k === 'cha') drawCha(c); else if (BOMBBN[k]) drawBoma(c, 0, k); else { c.save(); c.translate(-13, 0); drawGun(c, k); c.restore(); } }
export function drawProj(c, k, vx, vy, t) { if (k === 'rocket') { c.rotate(Math.atan2(vy, vx)); rr(c, -12, -3, 22, 6, 3); ink(c, '#5d6b2c', 1.8); } else { c.rotate(t * 9); drawBoma(c, t, k); } }
