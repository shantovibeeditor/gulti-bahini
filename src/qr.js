// Small QR code maker (text up to 106 bytes, medium error correction). Used so a friend in the same room can point a camera at the invite.
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 285; } const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
// per version: check bytes per block, blocks, data bytes per block, place of the small square
const SIZE = [null, [10, 1, 16, 0], [16, 1, 28, 18], [26, 1, 44, 22], [18, 2, 32, 26], [24, 2, 43, 30], [16, 4, 27, 34]];
function check(data, n) { let g = [1]; for (let i = 0; i < n; i++) { const h = Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= mul(c, EXP[i]); }); g = h; } const r = [...data, ...Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((c, j) => { r[i + j] ^= mul(c, f); }); } return r.slice(data.length); }
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((y >> 1) + (x / 3 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

/** Text → rows of true (dark) and false. */
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)], v = SIZE.findIndex((s, i) => i && s[1] * s[2] - 2 >= bytes.length); if (v < 1) throw new Error('too long');
  const [ec, blocks, per, spot] = SIZE[v], n = 17 + 4 * v, bits = [0, 1, 0, 0]; for (const b of [bytes.length, ...bytes]) for (let i = 7; i >= 0; i--) bits.push(b >> i & 1); while (bits.length % 8 || bits.length < 16) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; data.length < blocks * per; i++) data.push(i % 2 ? 17 : 236);
  const D = Array.from({ length: blocks }, (_, i) => data.slice(i * per, (i + 1) * per)), E = D.map(d => check(d, ec)), all = []; for (let i = 0; i < per; i++) for (const d of D) all.push(d[i]); for (let i = 0; i < ec; i++) for (const e of E) all.push(e[i]);
  const grid = Array.from({ length: n }, () => Array(n).fill(null)), set = (x, y, b) => { if (x >= 0 && y >= 0 && x < n && y < n) grid[y][x] = !!b; };
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  if (spot) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(spot + x, spot + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  for (let i = 8; i < n - 8; i++) { grid[6][i] ??= i % 2 === 0; grid[i][6] ??= i % 2 === 0; }
  const info = (G, m) => { let f = m; for (let i = 0; i < 10; i++) f = f << 1 ^ (f >> 9 & 1) * 1335; f = (m << 10 | f & 1023) ^ 21522; const b = i => !!(f >> i & 1); for (let i = 0; i < 6; i++) { G[i][8] = b(i); G[8][5 - i] = b(9 + i); } G[7][8] = b(6); G[8][8] = b(7); G[8][7] = b(8); for (let i = 0; i < 8; i++) G[8][n - 1 - i] = b(i); for (let i = 8; i < 15; i++) G[n - 15 + i][8] = b(i); G[n - 8][8] = true; };
  info(grid, 0); const free = grid.map(r => r.map(c => c === null)); let at = 0;
  for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let i = 0; i < n; i++) { const y = up ? n - 1 - i : i; for (const x of [c, c - 1]) if (free[y][x]) { grid[y][x] = at < all.length * 8 ? !!(all[at >> 3] >> (7 - at % 8) & 1) : false; at++; } } }
  // the pattern with the fewest long runs and solid patches is the easiest to scan
  let best = null, low = Infinity; for (let m = 0; m < 8; m++) { const G = grid.map((r, y) => r.map((b, x) => free[y][x] && MASK[m](x, y) === 0 ? !b : b)); info(G, m); let cost = 0, dark = 0; for (let a = 0; a < n; a++) for (const get of [i => G[a][i], i => G[i][a]]) { let run = 1; for (let i = 1; i < n; i++) { if (get(i) === get(i - 1)) { run++; if (run === 5) cost += 3; else if (run > 5) cost++; } else run = 1; } } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += G[y][x]; if (x && y && G[y][x] === G[y - 1][x] && G[y][x] === G[y][x - 1] && G[y][x] === G[y - 1][x - 1]) cost += 3; } cost += Math.abs(dark / n / n - .5) * 200; if (cost < low) { low = cost; best = G; } }
  return best;
}
/** Draws it on a canvas with the white border that cameras need. */
export function qrCanvas(text, k = 6) { const g = qr(text), n = g.length + 6, c = document.createElement('canvas'); c.width = c.height = n * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, n * k, n * k); x.fillStyle = '#2a1030'; g.forEach((r, y) => r.forEach((b, i) => b && x.fillRect((i + 3) * k, (y + 3) * k, k, k))); return c; }
