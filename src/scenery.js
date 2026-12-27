// Paints the two maps once into big bitmaps (level art plus distance layers).
import { INK, TAU, rr, poly, disc, ink, line } from './art.js';
const FONT = '"Baloo Da 2", sans-serif';
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function text(c, s, x, y, size, fill, edge, max) { c.font = `800 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (edge) { c.lineWidth = size * .22; c.strokeStyle = edge; c.strokeText(s, x, y, max); } c.fillStyle = fill; c.fillText(s, x, y, max); }
function sign(c, x, y, w, h, s, bg, fg, edge) { rr(c, x, y, w, h, 5); ink(c, bg, 3); rr(c, x + 4, y + 4, w - 8, h - 8, 3); c.lineWidth = 1.6; c.strokeStyle = fg; c.stroke(); text(c, s, x + w / 2, y + h / 2 + 2, h * .52, fg, edge, w - 16); }
function box(c, x, y, w, h, fill, lw = 3) { c.beginPath(); c.rect(x, y, w, h); ink(c, fill, lw); }

function windowAt(c, x, y, w, h, lit) {
  box(c, x - 4, y - 4, w + 8, h + 8, '#fff1cf'); box(c, x, y, w, h, lit ? '#ffd25e' : '#27506b', 2);
  if (lit) { poly(c, x, y, x + w * .36, y, x + w * .2, y + h, x, y + h); ink(c, '#e2466a', 0); poly(c, x + w, y, x + w * .64, y, x + w * .8, y + h, x + w, y + h); ink(c, '#e2466a', 0); }
  for (let i = 1; i < 5; i++) line(c, INK, 1.8, x + w * i / 5, y, x + w * i / 5, y + h); line(c, INK, 1.8, x, y + h / 2, x + w, y + h / 2); box(c, x - 8, y + h + 4, w + 16, 6, '#f7c98b', 2);
}
function parapet(c, x, y, w, col) { box(c, x, y, w, 13, col); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 3, y + 2.5, w - 6, 3); }
function wall(c, s, base, trim, seed, sill) {
  const R = rng(seed);
  box(c, s.x, s.y, s.w, s.h, base, 4);
  c.save(); c.beginPath(); c.rect(s.x + 2, s.y, s.w - 4, s.h - 2); c.clip();
  c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(s.x, s.y, s.w * .5, s.h);
  c.fillStyle = 'rgba(42,16,48,.12)'; for (let i = 0; i < 9; i++) { const x = s.x + R() * s.w, h = 30 + R() * 90; c.fillRect(x, s.y + 12, 5 + R() * 12, h); }
  c.fillStyle = trim; for (let y = s.y + 150; y < s.y + s.h - 20; y += 150) c.fillRect(s.x, y, s.w, 8);
  c.fillStyle = 'rgba(42,16,48,.22)'; c.fillRect(s.x, s.y + s.h - 16, s.w, 16);
  c.restore();
  if (sill) for (let x = s.x + 44; x < s.x + s.w - 70; x += 104) for (let y = s.y + 46; y < s.y + s.h - 70; y += 150) if (R() < .9) windowAt(c, x, y, 52, 58, R() < .45);
  parapet(c, s.x - 5, s.y, s.w + 10, trim);
}
function tank(c, s) {
  for (const x of [s.x + 12, s.x + s.w - 18]) box(c, x, s.y + s.h - 2, 7, 92, '#8b7a86', 2.4);
  line(c, INK, 3, s.x + 14, s.y + s.h + 84, s.x + s.w - 14, s.y + s.h + 8);
  rr(c, s.x, s.y + 8, s.w, s.h - 8, 12); ink(c, '#2e3950', 3.4); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(s.x + 12, s.y + 16, 10, s.h - 24);
  for (const y of [.35, .65]) line(c, 'rgba(255,255,255,.22)', 3, s.x + 4, s.y + s.h * y, s.x + s.w - 4, s.y + s.h * y);
  rr(c, s.x + s.w / 2 - 30, s.y, 60, 12, 4); ink(c, '#1f2738', 3); text(c, 'পানি', s.x + s.w / 2 + 6, s.y + s.h * .54, 27, '#ffd23f');
}
function plankArt(c, s) {
  const { x, y, w, k } = s;
  if (k === 'bash' || k === 'shako' || k === 'machan') {
    for (let i = 0; i < 2; i++) { rr(c, x - 6, y + i * 6, w + 12, 7, 3.4); ink(c, i ? '#b57f2c' : '#e3b04b', 2.2); }
    for (let i = x + 18; i < x + w - 6; i += 34) line(c, '#8a5a1c', 2, i, y + 1, i, y + 6);
    for (const i of [x + 8, x + w - 8]) line(c, '#c2283a', 4, i, y - 2, i, y + 14);
  } else if (k === 'crane') {
    box(c, x, y, w, 11, '#ffb52e'); for (let i = x; i < x + w - 10; i += 26) line(c, INK, 2.4, i, y + 11, i + 13, y + 30, i + 26, y + 11); box(c, x, y + 29, w, 5, '#ffb52e', 2.4);
  } else if (k === 'grill') { box(c, x, y, w, 10, '#7d8a99'); for (let i = x + 10; i < x + w; i += 12) line(c, INK, 2, i, y, i, y + 10); }
  else if (k === 'rope') {
    line(c, INK, 5, x - 20, y - 28, x + w * .5, y - 12, x + w + 20, y - 28); line(c, '#d9a441', 2.4, x - 20, y - 28, x + w * .5, y - 12, x + w + 20, y - 28);
    for (let i = x; i < x + w; i += 20) { line(c, INK, 1.6, i + 9, y - 14, i + 9, y); rr(c, i, y, 17, 9, 2.5); ink(c, i / 20 % 2 < 1 ? '#c78a3a' : '#a86a28', 2.2); }
  } else if (k === 'balloon') {
    for (const [dx, col, s2] of [[36, '#f0442b', 'গ'], [w - 36, '#1f9ad6', 'ব']]) { line(c, INK, 2, x + dx, y - 100, x + dx - 24, y); line(c, INK, 2, x + dx, y - 100, x + dx + 24, y); disc(c, x + dx, y - 142, 40, 46); ink(c, col, 3.4); disc(c, x + dx - 14, y - 160, 9, 13, .5); ink(c, 'rgba(255,255,255,.5)', 0); text(c, s2, x + dx, y - 136, 34, '#fff3d6'); poly(c, x + dx - 6, y - 96, x + dx + 6, y - 96, x + dx, y - 104); ink(c, col, 2.4); }
    rr(c, x, y, w, 13, 5); ink(c, '#c78a3a', 3); for (let i = x + 14; i < x + w; i += 20) line(c, '#7d4a1a', 2, i, y + 2, i, y + 11);
  } else if (k === 'dal') {
    c.beginPath(); c.moveTo(x - 6, y + 4); c.quadraticCurveTo(x + w / 2, y - 3, x + w + 6, y + 3); c.lineTo(x + w - 6, y + 14); c.quadraticCurveTo(x + w / 2, y + 18, x + 6, y + 13); c.closePath(); ink(c, '#8a5230', 3);
    const R = rng(x + y); for (let i = x; i <= x + w; i += 22) { disc(c, i, y + 16 + R() * 9, 14, 9); ink(c, i / 22 % 2 < 1 ? '#2c9a4a' : '#49b84f', 2.2); }
  } else if (k === 'nouka') {
    c.beginPath(); c.moveTo(x - 34, y - 20); c.quadraticCurveTo(x + w / 2, y + 14, x + w + 34, y - 20); c.quadraticCurveTo(x + w - 10, y + 40, x + w / 2, y + 42); c.quadraticCurveTo(x + 10, y + 40, x - 34, y - 20); c.closePath(); ink(c, '#7a3b1c', 3.4);
    line(c, '#ffd23f', 3, x - 8, y + 4, x + w * .3, y + 20, x + w * .7, y + 20, x + w + 8, y + 4); box(c, x + 6, y, w - 12, 7, '#c78a3a', 2.4);
  }
}
function pot(c, x, y, kind) {
  if (kind) { for (const a of [-.9, -.4, 0, .4, .9]) { c.beginPath(); c.moveTo(x, y - 20); c.quadraticCurveTo(x + a * 16, y - 46, x + a * 34, y - 40); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#3cae57'; c.stroke(); } }
  else { disc(c, x, y - 34, 17); ink(c, '#2c9a4a'); for (const [a, b] of [[-7, -38], [6, -42], [2, -29], [10, -31]]) { disc(c, x + a, y + b, 4); ink(c, '#ff3f7f', 1.6); } }
  poly(c, x - 13, y - 22, x + 13, y - 22, x + 9, y, x - 9, y); ink(c, '#c4532b', 2.8);
}
function clothesline(c, x1, y1, x2, y2, things) {
  const at = t => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * 14];
  c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + 28, x2, y2); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke();
  things.forEach(([a, b, w, h], i) => {
    const [x, y] = at((i + .5) / things.length); c.save(); c.translate(x - w / 2, y + 1); c.rotate(i % 2 ? .03 : -.03);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.quadraticCurveTo(w + 4, h * .5, w - 1, h); c.quadraticCurveTo(w / 2, h + 5, 1, h - 1); c.quadraticCurveTo(-3, h * .5, 0, 0); c.closePath();
    c.save(); c.lineWidth = 4.8; c.strokeStyle = INK; c.stroke(); c.clip(); c.fillStyle = a; c.fillRect(-6, 0, w + 12, h + 8); c.strokeStyle = b; c.lineWidth = 2.4; c.globalAlpha = .8; c.beginPath(); for (let j = 0; j < w + 8; j += 9) { c.moveTo(j, 0); c.lineTo(j, h + 8); } for (let j = 6; j < h + 8; j += 9) { c.moveTo(-6, j); c.lineTo(w + 6, j); } c.stroke(); c.restore(); c.restore();
  });
}
function rickshaw(c, x, y) {
  c.save(); c.translate(x, y);
  for (const wx of [0, 92]) { disc(c, wx, -20, 20); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 1.4; for (let a = 0; a < TAU; a += .6) line(c, '#8b7a86', 1.4, wx, -20, wx + Math.cos(a) * 18, -20 + Math.sin(a) * 18); disc(c, wx, -20, 4); ink(c, '#ffd23f', 2); }
  line(c, INK, 6, 0, -20, 34, -24, 62, -54, 92, -20); line(c, INK, 6, 34, -24, 66, -30, 88, -58); line(c, '#e2263c', 2.4, 34, -24, 66, -30, 88, -58);
  rr(c, -26, -52, 58, 26, 6); ink(c, '#e01e62', 3); disc(c, -8, -39, 6); ink(c, '#ffd23f', 1.8); disc(c, 14, -39, 6); ink(c, '#17a398', 1.8);
  c.beginPath(); c.moveTo(-30, -50); c.quadraticCurveTo(-34, -104, 6, -106); c.quadraticCurveTo(34, -104, 38, -84); c.lineTo(24, -78); c.quadraticCurveTo(-6, -84, -8, -50); c.closePath(); ink(c, '#17a398', 3);
  for (const [a, b] of [[-22, -70], [-12, -88], [6, -96]]) { disc(c, a, b, 5); ink(c, '#ffd23f', 1.6); disc(c, a, b, 1.8); ink(c, '#e01e62', 0); }
  line(c, INK, 5, 82, -62, 98, -66); rr(c, 50, -60, 20, 6, 3); ink(c, '#2a1030', 0); c.restore();
}
function shutter(c, x, y, w, h, name, col) {
  box(c, x, y, w, h, '#8f9db0'); for (let i = y + 10; i < y + h; i += 11) line(c, '#5f6d82', 2, x + 2, i, x + w - 2, i); sign(c, x - 6, y - 30, w + 12, 32, name, col, '#fff3d6', INK);
}
function shade(c, x, y, w, h, top, bot) { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(x, y, w, h); }

function paintChhad(c, map) {
  const by = k => map.solids.filter(s => s.k === k);
  // open ground floors
  shade(c, 0, 1165, 540, 170, '#5a2f52', '#a0566a'); shade(c, 1360, 1165, 460, 170, '#5a2f52', '#a0566a'); shade(c, 1980, 1165, 820, 170, '#5a2f52', '#a0566a');
  shutter(c, 40, 1212, 120, 118, 'মায়ের দোয়া স্টোর', '#1f9d55'); shutter(c, 330, 1212, 130, 118, 'মামার টি স্টল', '#e01e62'); shutter(c, 1400, 1212, 150, 118, 'ঢাকা বিরিয়ানি', '#f0442b'); shutter(c, 1640, 1212, 130, 118, 'সেলুন', '#2563c4');
  shutter(c, 2020, 1212, 140, 118, 'রিকশা গ্যারেজ', '#7a2fa3'); shutter(c, 2520, 1212, 150, 118, 'মিষ্টি মুখ', '#e01e62');
  rickshaw(c, 2220, 1330); rickshaw(c, 560, 1330);
  for (const x of [0, 250, 516, 1360, 1580, 1796, 1980, 2316, 2470, 2776]) box(c, x, 1165, 24, 166, '#d8a27a');
  // building under construction: brick infill, pillars, rods
  shade(c, 712, 862, 476, 468, '#e8c39a', '#b98a78');
  c.fillStyle = '#c4532b'; c.fillRect(716, 1024, 150, 126); c.fillRect(1040, 874, 130, 126); c.fillRect(1020, 1174, 160, 156);
  c.strokeStyle = '#8f3318'; c.lineWidth = 2; c.beginPath();
  for (const [x, y, w, h] of [[716, 1024, 150, 126], [1040, 874, 130, 126], [1020, 1174, 160, 156]]) for (let j = 0, n = 0; j < h; j += 13, n++) { c.moveTo(x, y + j); c.lineTo(x + w, y + j); for (let i = n % 2 ? 14 : 0; i < w; i += 28) { c.moveTo(x + i, y + j); c.lineTo(x + i, Math.min(y + h, y + j + 13)); } } c.stroke();
  for (const x of [704, 880, 1016, 1176]) { box(c, x, 862, 20, 468, '#b9b2ad'); for (const d of [3, 9, 15]) line(c, '#a3502c', 2.6, x + d, 850, x + d + (d - 9) * .4, 812); }
  for (const s of by('slab')) { box(c, s.x, s.y, s.w, s.h, '#d3ccc4', 3.4); c.fillStyle = 'rgba(42,16,48,.18)'; c.fillRect(s.x + 2, s.y + s.h - 8, s.w - 4, 6); }
  sign(c, 724, 1196, 130, 44, 'কাজ চলছে', '#ffd23f', '#a3142f');
  // crane mast behind the roof
  for (let y = 565; y < 850; y += 32) { line(c, INK, 6, 948, y, 988, y + 32); line(c, '#ffb52e', 3, 948, y, 988, y + 32); line(c, INK, 6, 988, y, 948, y + 32); line(c, '#ffb52e', 3, 988, y, 948, y + 32); }
  for (const x of [944, 986]) box(c, x, 545, 7, 305, '#ffb52e', 2.4); box(c, 938, 470, 60, 62, '#f0442b'); box(c, 946, 480, 30, 26, '#9fe3f5', 2.4); line(c, INK, 3, 968, 470, 800, 528); line(c, INK, 3, 968, 470, 1160, 528);
  line(c, INK, 3, 1110, 560, 1110, 700); line(c, INK, 2.4, 1110, 660, 1050, 700); line(c, INK, 2.4, 1110, 660, 1180, 700);
  // open flat inside the tall building
  shade(c, 1364, 848, 452, 144, '#8fd0c0', '#5fae9f'); for (let x = 1376; x < 1810; x += 26) for (let y = 866; y < 980; y += 26) { disc(c, x + (y / 26 % 2 < 1 ? 0 : 13), y, 2.6); ink(c, '#e8f7e4', 0); }
  windowAt(c, 1400, 880, 64, 58, true); box(c, 1500, 884, 34, 46, '#fff6e6', 2.4); text(c, '১৬', 1517, 912, 20, '#d3183f'); box(c, 1500, 884, 34, 11, '#d3183f', 2.4);
  rr(c, 1690, 938, 104, 52, 10); ink(c, '#c22a6b'); rr(c, 1682, 956, 20, 34, 6); ink(c, '#e2466a'); rr(c, 1782, 956, 20, 34, 6); ink(c, '#e2466a'); box(c, 1560, 896, 74, 48, '#23192b'); box(c, 1566, 902, 62, 36, '#3cae57', 2); disc(c, 1597, 920, 9, 6); ink(c, '#e3c28a', 0); box(c, 1572, 944, 50, 46, '#8a5230');
  line(c, INK, 3, 1666, 850, 1666, 868); disc(c, 1666, 871, 42, 4); ink(c, '#fff1cf', 2);
  // stair shaft
  shade(c, 2342, 850, 126, 480, '#7a4a78', '#a0566a'); for (let i = 0; i < 9; i++) line(c, 'rgba(255,243,214,.35)', 5, 2350 + (i % 2 ? 0 : 90), 900 + i * 48, 2374 + (i % 2 ? 0 : 90), 900 + i * 48);
  text(c, '↑ ছাদ', 2405, 960, 26, 'rgba(255,243,214,.8)');
  // rooftop things that sit behind players
  clothesline(c, 214, 800, 372, 792, [['#2563c4', '#f7ead0', 38, 46], ['#e2263c', '#fff4dc', 26, 54], ['#16834a', '#f3e3b8', 38, 44]]);
  clothesline(c, 1505, 590, 1800, 585, [['#ff8a1f', '#ffc247', 40, 46], ['#e2263c', '#fff4dc', 26, 40], ['#7a2fa3', '#d9a8f0', 40, 46], ['#fff6e6', '#d3183f', 34, 44], ['#0fa39a', '#ffe38a', 26, 42]]);
  line(c, INK, 6, 1802, 640, 1802, 578);
  for (const x of [1560, 1744]) box(c, x, 442, 9, 198, '#8b7a86', 2.4); box(c, 1530, 432, 250, 100, '#fff3d6', 4); box(c, 1538, 446, 234, 78, '#e01e62', 2.4); text(c, 'গরম চা ৫ টাকা', 1655, 487, 38, '#ffd23f', INK, 222);
  disc(c, 2010, 812, 24, 24); ink(c, '#cfd8e0'); line(c, INK, 4, 2010, 836, 2010, 850); line(c, INK, 3, 2010, 812, 2032, 792); disc(c, 2034, 790, 4); ink(c, '#f0442b', 2);
  clothesline(c, 2080, 790, 2330, 780, [['#e2263c', '#fff4dc', 28, 48], ['#2563c4', '#f7ead0', 42, 52], ['#ffc61a', '#c22a6b', 40, 46], ['#16834a', '#f3e3b8', 42, 52]]); line(c, INK, 6, 2078, 850, 2078, 782); line(c, INK, 6, 2330, 850, 2330, 774);
  // solids
  wall(c, by('bldgA')[0], '#2fa7a0', '#ffd98a', 3, true); wall(c, by('bldgC')[0], '#f07f4f', '#fff1cf', 8, true); wall(c, by('bldgC2')[0], '#f07f4f', '#fff1cf', 9, true); wall(c, by('bldgD')[0], '#e0568a', '#ffe0a8', 12, true); wall(c, by('bldgD2')[0], '#4f7fd0', '#ffe0a8', 15, true);
  sign(c, 150, 1112, 200, 40, 'শান্তি নীড়', '#8f1238', '#ffd23f'); sign(c, 2520, 1112, 220, 40, 'স্বপ্ন ভিলা', '#1f4f8f', '#ffd23f');
  for (const s of by('tank')) tank(c, s);
  const st = by('stairs')[0]; wall(c, st, '#ffc65c', '#c4532b', 4); box(c, st.x + 14, st.y + 30, 40, 75, '#1f7a5a'); disc(c, st.x + 46, st.y + 68, 3); ink(c, '#ffd23f', 1.6); windowAt(c, st.x + 78, st.y + 36, 32, 30, true);
  const lo = by('loft')[0]; box(c, lo.x, lo.y, lo.w, lo.h, '#c78a3a'); parapet(c, lo.x - 5, lo.y, lo.w + 10, '#8f1238'); for (let i = 0; i < 3; i++) { rr(c, lo.x + 9 + i * 30, lo.y + 24, 23, 34, 11); ink(c, '#3b1d2c', 2.4); if (i !== 1) { disc(c, lo.x + 20 + i * 30, lo.y + 48, 8, 6); ink(c, '#dfe6f0', 2); disc(c, lo.x + 26 + i * 30, lo.y + 41, 4); ink(c, '#dfe6f0', 1.8); } }
  for (const s of by('crate')) { box(c, s.x, s.y, s.w, s.h, '#c78a3a'); line(c, INK, 2.4, s.x, s.y, s.x + s.w, s.y + s.h); line(c, INK, 2.4, s.x + s.w, s.y, s.x, s.y + s.h); box(c, s.x, s.y, s.w, 9, '#e3b04b', 2.4); }
  const ca = by('cart')[0]; rr(c, ca.x, ca.y, ca.w, 26, 4); ink(c, '#17a398', 3); text(c, 'ফুচকা', ca.x + ca.w / 2, ca.y + 15, 20, '#ffd23f'); for (const x of [18, ca.w - 18]) { disc(c, ca.x + x, ca.y + 35, 12); ink(c, '#fff1cf', 4); disc(c, ca.x + x, ca.y + 35, 3); ink(c, INK, 0); }
  for (const [x, y, k] of [[30, 880, 0], [530, 880, 1], [1040, 850, 1], [1385, 640, 0], [1980, 850, 1], [2320, 850, 0], [2490, 770, 1], [2780, 770, 0]]) if (x > 540 || x < 520) pot(c, x < 1000 ? Math.max(24, x) : x, y, k);
  box(c, -10, 1330, 2820, 90, '#6d5a76', 4); c.fillStyle = '#8b7694'; c.fillRect(0, 1333, 2800, 9); for (let x = 30; x < 2800; x += 120) { c.fillStyle = '#ffe9a8'; c.fillRect(x, 1366, 58, 7); }
  // power lines with crows
  for (const d of [0, 16, 30]) { c.beginPath(); c.moveTo(1820, 700 + d); c.quadraticCurveTo(1900, 745 + d, 1980, 860 + d * .3); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke(); }
}

function tree(c, x, y, h, w) { // banana plant
  rr(c, x - w / 2, y - h, w, h, 5); ink(c, '#a9c46c', 2.8); for (const a of [-1.15, -.6, 0, .55, 1.1]) { c.save(); c.translate(x, y - h + 4); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-18, -44, 0, -92); c.quadraticCurveTo(18, -44, 0, 0); c.closePath(); ink(c, Math.abs(a) > .8 ? '#2c9a4a' : '#5cc257', 2.8); line(c, '#d6f0a0', 2, 0, -4, 0, -80); c.restore(); }
}
function palm(c, x, y, base) {
  c.beginPath(); c.moveTo(x - 9, y); c.quadraticCurveTo(x - 4, (y + base) / 2, x - 14, base); c.lineTo(x + 14, base); c.quadraticCurveTo(x + 10, (y + base) / 2, x + 9, y); c.closePath(); ink(c, '#8a5f45', 3.2); for (let i = y + 24; i < base; i += 24) line(c, '#4f3126', 2.4, x - 9, i, x + 9, i + 3);
  for (const a of [-2.5, -2, -1.57, -1.1, -.65, -3, -.12]) { c.save(); c.translate(x, y + 8); c.rotate(a); poly(c, 8, 0, 40, -24, 72, -22, 64, -12, 86, -8, 68, -2, 86, 8, 62, 9, 70, 22, 40, 22); ink(c, a < -1.9 || a > -.8 ? '#1f8a4c' : '#3cae57', 2.8); line(c, '#0f5c38', 2, 8, 0, 66, 0); c.restore(); }
  for (const [a, b] of [[-14, 20], [2, 26], [15, 18]]) { disc(c, x + a, y + b, 9); ink(c, '#3a2233', 2.4); }
}
function tinHouse(c, x, w, top, floor, col, sg) {
  shade(c, x + 24, top + 50, w - 48, floor - top - 50, '#e8bf73', '#d29a4c'); c.save(); c.beginPath(); c.rect(x + 24, top + 50, w - 48, floor - top - 50); c.clip(); c.strokeStyle = 'rgba(138,90,28,.5)'; c.lineWidth = 3; c.beginPath(); for (let i = -300; i < w + 300; i += 18) { c.moveTo(x + i, top); c.lineTo(x + i + 260, top + 260); c.moveTo(x + i + 260, top); c.lineTo(x + i, top + 260); } c.stroke(); c.restore();
  for (const i of [x + 20, x + w / 2 - 6, x + w - 32]) box(c, i, top + 50, 12, floor - top - 50, '#a86a28'); box(c, x + w * .62, floor - 104, 56, 104, '#7a3b1c'); line(c, INK, 2.4, x + w * .62 + 28, floor - 104, x + w * .62 + 28, floor); windowAt(c, x + 60, floor - 92, 46, 40, true);
  if (sg) sign(c, x + w * .55, top + 74, 120, 32, sg, '#1f9d55', '#fff3d6');
}
function tinRoof(c, x, w, top, col) {
  poly(c, x + 44, top, x + w - 44, top, x + w + 8, top + 58, x - 8, top + 58); ink(c, col, 3.6); c.save(); poly(c, x + 44, top, x + w - 44, top, x + w + 8, top + 58, x - 8, top + 58); c.clip(); for (let i = 0; i <= 26; i++) { const a = x + 44 + (w - 88) * i / 26, b = x - 8 + (w + 16) * i / 26; line(c, i % 2 ? 'rgba(42,16,48,.28)' : 'rgba(255,255,255,.4)', 3, a, top, b, top + 58); } c.restore(); box(c, x + 40, top, w - 80, 8, '#ffe0a8', 2.6);
}
function cow(c, x, y) {
  c.save(); c.translate(x, y); for (const i of [-30, -20, 18, 28]) box(c, i, -26, 7, 26, '#fff3e0', 2.4); rr(c, -40, -62, 82, 42, 16); ink(c, '#fff3e0', 3); disc(c, -12, -48, 13, 9); ink(c, '#a3502c', 0); disc(c, 16, -38, 12, 8); ink(c, '#a3502c', 0); rr(c, 32, -80, 32, 28, 10); ink(c, '#fff3e0', 3); rr(c, 48, -68, 20, 16, 7); ink(c, '#f5b7a8', 2.4); disc(c, 50, -72, 2.4); ink(c, INK, 0); line(c, INK, 4, 38, -80, 34, -92); line(c, INK, 4, 54, -80, 58, -92); c.beginPath(); c.moveTo(-40, -54); c.quadraticCurveTo(-56, -40, -48, -22); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); for (const i of [30, 36, 42]) { disc(c, i, -52 + (i - 30) * .4, 4); ink(c, '#ffb52e', 1.6); } c.restore();
}

function paintGram(c, map) {
  const by = k => map.solids.filter(s => s.k === k);
  // banyan
  const g = (x, y, r, col) => { disc(c, x, y, r, r * .82); ink(c, col, 3.4); };
  for (const [x, y, r] of [[1480, 640, 90], [1840, 640, 96], [1560, 520, 110], [1760, 480, 118], [1660, 420, 110]]) g(x, y, r, '#1f8a4c'); for (const [x, y, r] of [[1600, 600, 90], [1740, 600, 92], [1670, 500, 84], [1830, 560, 54], [1510, 590, 54]]) { disc(c, x, y, r, r * .78); ink(c, '#33a653', 0); } for (const [x, y] of [[1580, 470], [1700, 400], [1820, 500], [1520, 640], [1660, 560], [1780, 640]]) { disc(c, x, y, 26, 14, -.4); ink(c, '#67c65b', 0); }
  c.beginPath(); c.moveTo(1590, 1180); c.quadraticCurveTo(1640, 1080, 1626, 900); c.quadraticCurveTo(1620, 740, 1560, 640); c.lineTo(1590, 620); c.quadraticCurveTo(1660, 700, 1672, 620); c.lineTo(1700, 620); c.quadraticCurveTo(1706, 720, 1770, 640); c.lineTo(1794, 660); c.quadraticCurveTo(1712, 780, 1716, 900); c.quadraticCurveTo(1708, 1080, 1760, 1180); c.closePath(); ink(c, '#8a5230', 4);
  for (const [a, b, d] of [[1650, 760, 1120], [1676, 800, 1150], [1696, 780, 1100]]) line(c, '#5f3420', 3.4, a, b, a + 4, d); for (const [a, b, d] of [[1540, 712, 960], [1660, 842, 960], [1815, 842, 1000], [1504, 982, 1090]]) { line(c, INK, 5, a, b, a + 3, d); line(c, '#a8764a', 2.4, a, b, a + 3, d); }
  palm(c, 775, 640, 1202); palm(c, 2635, 690, 1192); 
  for (const [x, h] of [[24, 96], [66, 70], [510, 80], [1840, 74], [2236, 86], [2760, 100], [2720, 72]]) tree(c, x, x < 620 ? 1122 : x < 2250 ? 1102 : 1192, h, 17);
  tinHouse(c, 130, 360, 850, 1122, 0, 'পাঠশালা'); tinHouse(c, 1890, 320, 830, 1102, 0, '');
  // watch tower, boat hood, bridge legs
  for (const m of by('machan')) if (m.x < 1000) continue; for (const [x1, x2, y1, y2] of [[552, 658, 770, 1202], [2540, 2660, 930, 1192]]) { for (const x of [x1, x2]) { line(c, INK, 11, x, y1, x, y2); line(c, '#d9a441', 6, x, y1, x, y2); } for (let y = y1 + 30; y < y2 - 60; y += 90) { line(c, INK, 6, x1, y, x2, y + 60); line(c, '#b57f2c', 3, x1, y, x2, y + 60); } }
  for (const [a, b] of [[890, 1240], [1000, 1345], [1130, 1345], [1280, 1345], [1400, 1345], [1510, 1240]]) for (const d of [-13, 13]) { line(c, INK, 9, a + d, b, a - d, 1108); line(c, '#d9a441', 5, a + d, b, a - d, 1108); }
  for (const x of [890, 972, 1054, 1130, 1280, 1358, 1436, 1510]) { line(c, INK, 7, x, 1080, x, 1124); line(c, '#e3b04b', 3.6, x, 1080, x, 1124); }
  line(c, INK, 7, 884, 1080, 1136, 1080); line(c, '#e3b04b', 3.6, 884, 1080, 1136, 1080); line(c, INK, 7, 1274, 1080, 1516, 1080); line(c, '#e3b04b', 3.6, 1274, 1080, 1516, 1080);
  c.beginPath(); c.moveTo(1152, 1228); c.quadraticCurveTo(1156, 1176, 1206, 1174); c.quadraticCurveTo(1256, 1176, 1260, 1228); c.closePath(); ink(c, '#c78a3a', 3); for (const x of [1176, 1206, 1236]) line(c, '#7d4a1a', 2.6, x, 1180, x, 1226);
  for (const [x, y] of [[1090, 880], [1260, 880]]) { line(c, INK, 4, x, y, x, 640); line(c, '#d9a441', 2, x, y, x, 640); } for (const x of [2270, 2430]) { line(c, INK, 8, x, 700, x, x < 2300 ? 1100 : 1190); line(c, '#d9a441', 4, x, 700, x, x < 2300 ? 1100 : 1190); }
  // ground
  for (const s of [...by('mati'), ...by('bed')]) {
    box(c, s.x - (s.x ? 0 : 10), s.y, s.w + (s.x ? 0 : 10), s.h + 20, s.k === 'bed' ? '#7a5238' : '#a8653a', 4); const R = rng(s.x + 7);
    for (let i = 0; i < s.w * s.h / 2600; i++) { disc(c, s.x + 14 + R() * (s.w - 28), s.y + 40 + R() * Math.max(4, s.h - 50), 4 + R() * 9, 3 + R() * 5); ink(c, R() < .5 ? '#c07f4c' : '#8a4d2a', 0); }
    if (s.k === 'bed') continue;
    c.beginPath(); c.moveTo(s.x - 3, s.y + 2); for (let x = s.x; x < s.x + s.w; x += 20) { c.quadraticCurveTo(x + 5, s.y + 34, x + 10, s.y + 18); c.quadraticCurveTo(x + 15, s.y + 34, x + 20, s.y + 18); } c.lineTo(s.x + s.w + 3, s.y); c.closePath(); ink(c, '#4fb84c', 3); c.fillStyle = '#9be05f'; c.fillRect(s.x + 2, s.y + 1, s.w - 4, 5);
    for (let x = s.x + 16; x < s.x + s.w - 8; x += 26 + R() * 60) { line(c, INK, 4.4, x - 4, s.y, x - 7, s.y - 9); line(c, INK, 4.4, x, s.y, x, s.y - 12); line(c, INK, 4.4, x + 4, s.y, x + 8, s.y - 8); line(c, '#6fce55', 2.2, x - 4, s.y, x - 7, s.y - 9); line(c, '#6fce55', 2.2, x, s.y, x, s.y - 12); line(c, '#6fce55', 2.2, x + 4, s.y, x + 8, s.y - 8); }
  }
  for (const x of [640, 668, 1512, 1540, 868]) for (const d of [-6, 2, 9]) { const y = x > 1000 ? 1182 : 1202; line(c, INK, 4, x + d, y, x + d * 2.4, y - 58); line(c, '#9ccf6a', 2, x + d, y, x + d * 2.4, y - 58); disc(c, x + d * 2.6, y - 66, 5, 15, d * .04); ink(c, '#fffdf2', 1.6); }
  tinRoof(c, 130, 360, 850, '#e2563f'); tinRoof(c, 1890, 320, 830, '#4fa3cf');
  const k = by('khor')[0]; c.beginPath(); c.moveTo(k.x - 4, k.y + k.h + 2); c.lineTo(k.x - 4, k.y + 6); c.quadraticCurveTo(k.x + 4, k.y - 4, k.x + 33, k.y - 8); c.quadraticCurveTo(k.x + 36, k.y - 58, k.x + 50, k.y - 60); c.lineTo(k.x + 112, k.y - 60); c.quadraticCurveTo(k.x + 126, k.y - 56, k.x + 128, k.y - 8); c.quadraticCurveTo(k.x + 156, k.y - 4, k.x + 164, k.y + 6); c.lineTo(k.x + 164, k.y + k.h + 2); c.closePath(); ink(c, '#f2c14b', 3.6); const R = rng(5); for (let i = 0; i < 70; i++) { const x = k.x + 8 + R() * 144, y = (x < k.x + 38 || x > k.x + 122 ? k.y + 8 : k.y - 48) + R() * 90; line(c, R() < .5 ? '#c78a2a' : '#ffe08a', 2.4, x, y, x + R() * 14 - 7, y + 12); }
  cow(c, 1560, 1180); // tubewell
  c.save(); c.translate(560, 1122); box(c, -7, -58, 14, 58, '#2f8f6a'); box(c, 6, -46, 20, 8, '#2f8f6a'); line(c, INK, 8, 0, -58, -26, -72, -32, -36); line(c, '#46b58a', 3.6, 0, -58, -26, -72, -32, -36); c.restore();
}

export function paintLevel(map, scale) {
  const cv = document.createElement('canvas'); cv.width = map.w * scale; cv.height = map.h * scale;
  const c = cv.getContext('2d'); c.scale(scale, scale); c.lineJoin = c.lineCap = 'round';
  if (map.id === 'chhad') paintChhad(c, map); else paintGram(c, map);
  for (const s of map.solids) if (s.one && s.k !== 'board' && s.k !== 'tal') plankArt(c, s);
  return cv;
}

/** Distance layers: tiles that repeat sideways. f = how fast they follow the camera, y = lift from the bottom edge. */
export function paintFar(map) {
  const mk = (w, h, f, y, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.lineJoin = c.lineCap = 'round'; fn(c, w, h); return { cv, f, y }; };
  if (map.id === 'chhad') {
    const city = (c, w, h, seed, body, win, lo, hi, step) => {
      const R = rng(seed); for (let x = 0; x < w;) { const bw = Math.min(w - x, step + R() * step), bh = lo + R() * (hi - lo), y = h - bh; c.fillStyle = body; c.fillRect(x, y, bw + 1, bh); if (R() < .5) { c.fillRect(x + bw * .2, y - 26, 26, 18); c.fillRect(x + bw * .2 + 4, y - 12, 3, 14); c.fillRect(x + bw * .2 + 19, y - 12, 3, 14); } if (R() < .3) c.fillRect(x + bw * .7, y - 54, 3, 56); c.fillStyle = win; for (let a = x + 10; a < x + bw - 14; a += 22) for (let b = y + 16; b < h; b += 28) if (R() < .5) c.fillRect(a, b, 10, 13); x += bw; }
    };
    return [
      mk(1500, 520, .12, 90, (c, w, h) => { city(c, w, h, 4, '#f3a27c', '#ffc99a', 90, 290, 60); }),
      mk(1700, 620, .28, 0, (c, w, h) => {
        city(c, w, h, 9, '#d97a86', '#ffc39a', 110, 330, 80); // mosque
        c.fillStyle = '#c05f7e'; c.fillRect(640, h - 270, 220, 270); c.beginPath(); c.arc(750, h - 280, 74, Math.PI, 0); c.fill(); c.beginPath(); c.moveTo(690, h - 320); c.quadraticCurveTo(745, h - 360, 750, h - 392); c.quadraticCurveTo(755, h - 360, 810, h - 320); c.fill(); for (const x of [612, 868]) { c.fillRect(x, h - 400, 22, 400); c.beginPath(); c.arc(x + 11, h - 400, 15, Math.PI, 0); c.fill(); c.fillRect(x + 9, h - 434, 4, 30); c.fillRect(x - 6, h - 340, 34, 8); }
      }),
    ];
  }
  return [
    mk(1600, 420, .1, 230, (c, w, h) => { for (let x = -40; x < w + 60; x += 46) { const r = 40 + 26 * Math.sin(x * .021) + 14 * Math.sin(x * .05); disc(c, x, h - 190 - r * .5, r, r); ink(c, '#8fd0b4', 0); } c.fillStyle = '#8fd0b4'; c.fillRect(0, h - 200, w, 200); }),
    mk(1800, 560, .24, 0, (c, w, h) => {
      c.fillStyle = '#a9dfe8'; c.fillRect(0, h - 330, w, 90); for (const [x, s] of [[260, 1], [980, .8], [1500, 1.1]]) { poly(c, x, h - 300, x + 60 * s, h - 300, x + 46 * s, h - 288, x + 14 * s, h - 288); ink(c, '#5b8f9c', 0); poly(c, x + 30 * s, h - 304, x + 30 * s, h - 370 * s, x + 62 * s, h - 312); ink(c, x === 980 ? '#fff3d6' : '#f2906e', 0); }
      for (let i = 0; i < 8; i++) { c.fillStyle = ['#c5e56f', '#a8d85e', '#e8dc6a', '#94cf5c'][i % 4]; c.beginPath(); c.moveTo(0, h - 244 + i * 32); for (let x = 0; x <= w; x += 60) c.lineTo(x, h - 244 + i * 32 + Math.sin(x / w * TAU * (2 + i % 3) + i) * 9); c.lineTo(w, h); c.lineTo(0, h); c.fill(); }
      for (const x of [120, 560, 760, 1240, 1660]) { c.fillStyle = '#5fae6a'; c.fillRect(x, h - 330, 7, 110); for (const a of [-2.6, -2, -1.57, -1.1, -.5]) { c.save(); c.translate(x + 3, h - 330); c.rotate(a); disc(c, 26, 0, 28, 7); c.fill(); c.restore(); } }
      for (const x of [420, 1080]) { poly(c, x, h - 262, x + 24, h - 292, x + 96, h - 292, x + 120, h - 262); ink(c, '#d9765a', 0); c.fillStyle = '#e8c98a'; c.fillRect(x + 10, h - 262, 100, 46); }
    }),
  ];
}
export const SKY = {
  chhad: { stops: ['#1c6fae', '#4fb7bd', '#ffd98a', '#ff9e6b'], sun: '#fff0a8', ray: 'rgba(255,236,150,.22)', kites: ['#e01e62', '#1f9d55', '#ffd23f', '#7a2fa3', '#f0442b'] },
  gram: { stops: ['#3fa9e0', '#8fdcec', '#e4f7dc', '#fdf0b0'], sun: '#fff6c4', ray: 'rgba(255,255,255,.2)', kites: ['#e01e62', '#f0442b', '#ffd23f'] },
};
