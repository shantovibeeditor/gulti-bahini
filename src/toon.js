// Turns a photo into a game-style 3D head that still looks like the same person: finds 478 face points, pushes what is special about the
// face a little further, turns the head, paints the skin smooth, and lights it again like a 3D model. Pixel arrays only, no canvas, no server.
export const TW = 352, TH = 416; // working size; the game keeps half of it
export const CHIN = 352, FACEH = 214; // where the chin sits and how tall a face is, in working pixels
const CX = TW / 2, N = TW * TH;
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const EYES = [[33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]];
const LIDS = [[33, 246, 161, 160, 159, 158, 157, 173, 133], [263, 466, 388, 387, 386, 385, 384, 398, 362]], BROWS = [[70, 63, 105, 66, 107, 55, 65, 52, 53, 46], [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]];
const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146], MOUTH = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308];
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };

// ---------- small image tools ----------
/** Three box blurs, close to a gaussian. Works on one plane, any size. */
function blur(src, s, w = TW, h = TH) {
  const r = Math.max(1, Math.round(s * .95)); let a = Float32Array.from(src), b = new Float32Array(a.length); const k = 1 / (2 * r + 1);
  for (let n = 0; n < 3; n++) {
    for (let y = 0; y < h; y++) { const o = y * w; let v = a[o] * (r + 1); for (let i = 0; i < r; i++) v += a[o + Math.min(i, w - 1)]; for (let x = 0; x < w; x++) { v += a[o + Math.min(w - 1, x + r)] - (x ? a[o + Math.max(0, x - r - 1)] : a[o]); b[o + x] = v * k; } }
    for (let x = 0; x < w; x++) { let v = b[x] * (r + 1); for (let i = 0; i < r; i++) v += b[Math.min(i, h - 1) * w + x]; for (let y = 0; y < h; y++) { v += b[Math.min(h - 1, y + r) * w + x] - (y ? b[Math.max(0, y - r - 1) * w + x] : b[x]); a[y * w + x] = v * k; } }
  }
  return a;
}
/** Blur that only listens to pixels where m is set. */
function blurIn(src, m, s) { const p = new Float32Array(N); for (let i = 0; i < N; i++) p[i] = src[i] * m[i]; const a = blur(p, s), b = blur(m, s); for (let i = 0; i < N; i++) a[i] /= b[i] + 1e-4; return a; }
/** Filled polygon with soft edges. */
function poly(P, list, soft = 1.2) { const m = new Float32Array(N), q = list.map(i => [P[i * 3], P[i * 3 + 1]]); fill(m, q); return soft ? blur(m, soft) : m; }
function fill(m, q) { for (let y = 0; y < TH; y++) { const xs = []; for (let i = 0; i < q.length; i++) { const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % q.length]; if ((y0 <= y + .5) !== (y1 <= y + .5)) xs.push(x0 + (y + .5 - y0) / (y1 - y0) * (x1 - x0)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - .5)); x < Math.min(TW, xs[i + 1] - .5); x++) m[y * TW + x] = 1; } }
/** Soft line through points, thicker in the middle. */
function line(P, list, w0, w1) { const m = new Float32Array(N), q = list.map(i => [P[i * 3], P[i * 3 + 1]]); for (let i = 0; i + 1 < q.length; i++) { const [x0, y0] = q[i], [x1, y1] = q[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1; for (let j = 0; j <= n; j++) { const t = (i + j / n) / (q.length - 1), r = mix(w0, w1, Math.sin(t * Math.PI)), x = mix(x0, x1, j / n), y = mix(y0, y1, j / n); for (let v = Math.floor(y - r - 1); v <= y + r + 1; v++) for (let u = Math.floor(x - r - 1); u <= x + r + 1; u++) if (u >= 0 && v >= 0 && u < TW && v < TH) { const a = clamp(r + .7 - Math.hypot(u + .5 - x, v + .5 - y)); if (a > m[v * TW + u]) m[v * TW + u] = a; } } } return m; }

// ---------- 1. bring the face upright, always at the same place and size ----------
function upright(img, pts) {
  const X = i => pts[i * 3], Y = i => pts[i * 3 + 1], a = Math.atan2(Y(263) - Y(33), X(263) - X(33)), c = Math.cos(a), s = Math.sin(a), up = i => Y(i) * c - X(i) * s, ax = i => X(i) * c + Y(i) * s;
  const k = FACEH / (up(152) - up(10)), ox = (ax(152) + ax(10) + ax(234) + ax(454)) / 4, oy = up(152), P = new Float32Array(478 * 3), I = [0, 1, 2].map(() => new Float32Array(N)), IN = new Float32Array(N);
  for (let i = 0; i < 478; i++) { P[i * 3] = (ax(i) - ox) * k + CX; P[i * 3 + 1] = (up(i) - oy) * k + CHIN; P[i * 3 + 2] = -pts[i * 3 + 2] * k; }
  const { data: d, width: w, height: h } = img, n = Math.max(1, Math.round(1 / k));
  for (let y = 0, i = 0; y < TH; y++) for (let x = 0; x < TW; x++, i++) { let r = 0, g = 0, b = 0, t = 0; for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const p = (x + (u + .5) / n - CX) / k + ox, q = (y + (v + .5) / n - CHIN) / k + oy, xx = p * c - q * s - .5, yy = p * s + q * c - .5, x0 = Math.floor(xx), y0 = Math.floor(yy), fx = xx - x0, fy = yy - y0; const real = xx >= -.5 && yy >= -.5 && xx <= w - .5 && yy <= h - .5;
    for (let e = 0; e < 4; e++) { const xi = clamp(x0 + (e & 1), 0, w - 1), yi = clamp(y0 + (e >> 1), 0, h - 1), m = (e & 1 ? fx : 1 - fx) * (e >> 1 ? fy : 1 - fy), o = (yi * w + xi) * 4; r += d[o] * m; g += d[o + 1] * m; b += d[o + 2] * m; } t += real; }
    { const m = 1 / 255 / n / n; I[0][i] = r * m; I[1][i] = g * m; I[2][i] = b * m; IN[i] = t / n / n; } }
  return { P, I, IN };
}

// ---------- 2. cut the head out of the photo: face, ears, hair, cap or scarf ----------
function headMask({ P, I, IN }) {
  const q = 4, w = TW / q, h = TH / q, n = w * h, C = new Float32Array(n * 3), seen = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, t = 0; for (let v = 0; v < q; v++) for (let u = 0; u < q; u++) { const i = (y * q + v) * TW + x * q + u; if (IN[i] > .5) { r += I[0][i]; g += I[1][i]; b += I[2][i]; t++; } } const i = y * w + x; if (t) { r /= t; g /= t; b /= t; seen[i] = 1; } const Y = .3 * r + .59 * g + .11 * b; C[i * 3] = Y * .8; C[i * 3 + 1] = (r - Y) * 1.7; C[i * 3 + 2] = (b - Y) * 1.7; }
  const oval = new Float32Array(N); fill(oval, OVAL.map(i => [P[i * 3], P[i * 3 + 1]])); const face = (x, y) => oval[Math.min(TH - 1, y * q + 2) * TW + x * q + 2];
  const half = (P[454 * 3] - P[234 * 3]) / 2, mx = (P[454 * 3] + P[234 * 3]) / 2, brow = CHIN - FACEH, cy = CHIN - FACEH * .6;
  // how likely a spot belongs to a head, from its place alone
  const far = new Float32Array(n), prior = new Float32Array(n), seed = new Int8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, X = x * q + 2, Y = y * q + 2, dx = Math.abs(X - mx) / half, dy = Y < cy ? (cy - Y) / (FACEH * .6) : (Y - cy) / (FACEH * .6), e = Math.hypot(dx, dy); far[i] = e; prior[i] = clamp((1.28 - e) * 5, -3, 3); const top = Y < brow + 8 && Y > brow - 20 && dx < .55; if (face(x, y) || top) seed[i] = 1; else if (e > 1.95 || Y > CHIN + 56 || (!seen[i] && e > 1.12) || (Y > cy + 40 && e > 1.62)) seed[i] = -1; }
  const cluster = (pick, k) => { const list = []; for (let i = 0; i < n; i++) if (pick(i)) list.push(i); if (list.length < k) return []; let M = Array.from({ length: k }, (_, j) => { const i = list[Math.floor((j + .5) / k * list.length)]; return [C[i * 3], C[i * 3 + 1], C[i * 3 + 2], 0]; });
    for (let t = 0; t < 7; t++) { const S = M.map(() => [0, 0, 0, 0]); for (const i of list) { let b = 0, bd = 1e9; for (let j = 0; j < k; j++) { const m = M[j], d = (C[i * 3] - m[0]) ** 2 + (C[i * 3 + 1] - m[1]) ** 2 + (C[i * 3 + 2] - m[2]) ** 2; if (d < bd) { bd = d; b = j; } } const s = S[b]; s[0] += C[i * 3]; s[1] += C[i * 3 + 1]; s[2] += C[i * 3 + 2]; s[3]++; } M = S.map((s, j) => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3], s[3] / list.length] : M[j]); } return M.filter(m => m[3] > .01); };
  const near = (M, i) => { let v = 1e-5; for (const m of M) v += m[3] ** .5 * Math.exp(-((C[i * 3] - m[0]) ** 2 + (C[i * 3 + 1] - m[1]) ** 2 + (C[i * 3 + 2] - m[2]) ** 2) / .0072); return v; };
  let m = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = seed[i] > 0 ? 1 : seed[i] < 0 ? 0 : 1 / (1 + Math.exp(-prior[i]));
  const steps = []; for (const d of [1, 2, 4]) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) steps.push([a * d, b * d, 1 / d], [-a * d, -b * d, 1 / d]);
  let behind = []; for (let round = 0; round < 3; round++) {
    const back = cluster(i => seen[i] && (i / w | 0) * q < cy + 30 && (far[i] > 1.62 || (round && m[i] < .12)) && far[i] < 2.8, 8); if (!round) behind = back; const head = cluster(i => seen[i] && m[i] > (round ? .8 : .7) && !face(i % w, i / w | 0), 6), skin = cluster(i => seed[i] > 0, 5), F = [...head.map(a => [a[0], a[1], a[2], a[3] * .7]), ...skin.map(a => [a[0], a[1], a[2], a[3] * .4])], un = new Float32Array(n);
    for (let i = 0; i < n; i++) un[i] = prior[i] * .55 + 2.2 * smooth(1.08, .95, far[i]) + (back.length && F.length ? seen[i] * clamp(Math.log((near(F, i) + .02) / (near(back, i) + .004)) * .9, -3.4, 3) : 0);
    for (let t = 0; t < 14; t++) { const o = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (seed[i]) { o[i] = seed[i] > 0 ? 1 : 0; continue; } let v = un[i]; for (const [a, b, k] of steps) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X, d = (C[i * 3] - C[j * 3]) ** 2 + (C[i * 3 + 1] - C[j * 3 + 1]) ** 2 + (C[i * 3 + 2] - C[j * 3 + 2]) ** 2; v += k * 1.1 * Math.exp(-d / .0035) * (m[j] * 2 - 1); } o[i] = 1 / (1 + Math.exp(-v)); } m = o; }
  }
  // beside the cheeks: a scarf or long hair (same colour as at the temples) stays as one whole piece, ears stay, the rest is background or collar
  const skin = cluster(i => face(i % w, i / w | 0) && far[i] > .55, 5), dist = (i, T) => { let d = 9; for (const t of T) d = Math.min(d, (C[i * 3] - t[0]) ** 2 * .45 + (C[i * 3 + 1] - t[1]) ** 2 * 2 + (C[i * 3 + 2] - t[2]) ** 2 * 2); return d; }, ear = CHIN - FACEH * .34;
  const Y = i => (i / w | 0) * q + 2, sides = [-1, 1].map(s => {
    const dx = i => ((i % w) * q + 2 - mx) * s / half, T = cluster(i => dx(i) > .6 && dx(i) < 1.2 && m[i] > .5 && !face(i % w, i / w | 0) && Y(i) > brow - 12 && Y(i) < cy - 14 && far[i] < 1.3 && dist(i, behind) > .006, 4); const same = [0, 0], all = [1, 1]; // above and below the ears
    for (let i = 0; i < n; i++) if (dx(i) > 1.08 && dx(i) < 1.34 && Y(i) > brow + 24 && Y(i) < CHIN - FACEH * .12) { const l = Y(i) > ear - 10 ? 1 : 0; all[l]++; if (seen[i] && dist(i, T) < .02 && dist(i, behind) > .006) same[l]++; }
    return { dx, top: same[0] / all[0], part: Math.min(same[0] / all[0], same[1] / all[1]) };
  }), most = Math.max(...sides.map(s => s.part));
  for (const { dx, top, part } of sides) { const wrap = part > .5 || (most > .5 && top > .45); for (let i = 0; i < n; i++) if (dx(i) > 0 && Y(i) > cy - 14 && !face(i % w, i / w | 0)) { if (wrap) m[i] = dx(i) < 1.4 && Y(i) < CHIN + 8 ? 1 : 0; else if (Y(i) > ear + 6 || dist(i, skin) > .03) m[i] = 0; } }
  // keep the one piece that holds the face, close holes
  const lab = new Int8Array(n), flood = (from, ok, v) => { const l = from.filter(i => ok(i) && !lab[i]); l.forEach(i => { lab[i] = v; }); for (let k = 0; k < l.length; k++) { const i = l[k], x = i % w, y = i / w | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, j = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && !lab[j] && ok(j)) { lab[j] = v; l.push(j); } } } };
  flood([Math.floor((CHIN - FACEH * .5) / q) * w + Math.floor(CX / q)], i => m[i] > .5, 1); const rim = []; for (let x = 0; x < w; x++) rim.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) rim.push(y * w, y * w + w - 1); flood(rim, i => lab[i] !== 1, 2);
  const big = new Float32Array(N); for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { const u = clamp((x + .5) / q - .5, 0, w - 1.001), v = clamp((y + .5) / q - .5, 0, h - 1.001), a = u | 0, b = v | 0, fu = u - a, fv = v - b, g = i => lab[i] === 2 ? 0 : 1; big[y * TW + x] = mix(mix(g(b * w + a), g(b * w + a + 1), fu), mix(g((b + 1) * w + a), g((b + 1) * w + a + 1), fu), fv); }
  // rounded limits, so scarves, long hair and shoulders end in a clean shape; then a short neck
  const jaw = CHIN - FACEH * .3;
  const out = blur(big, 3); for (let y = 0, i = 0; y < TH; y++) for (let x = 0; x < TW; x++, i++) { let v = smooth(.38, .62, out[i]); const dx = Math.abs(x - mx) / half; if (y > jaw - 60) { const t = clamp((y - jaw + 60) / (CHIN + 14 - jaw + 60)), lim = 1.42 * (1 - t ** 3 * .94) ** .6; v *= smooth(lim, lim - .06, dx); } v = Math.max(v, oval[i]); if (y > CHIN - 40 && dx < .52 && y < CHIN + 50) v = Math.max(v, smooth(.52, .47, dx + Math.max(0, y - CHIN - 34) / 60)); out[i] = v; }
  return { M: blur(out, 1), oval };
}

// ---------- 3. the same face, a little more so, looking the way the body looks ----------
function mat(ax, ay) { const a = Math.cos(ay), b = Math.sin(ay), c = Math.cos(ax), d = Math.sin(ax); return [a, 0, b, d * b, c, -d * a, -c * b, d, c * a]; }
const rot = (R, x, y, z) => [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z];
function reshape(P, canon, power, yaw) {
  const K = 468, c = [0, 0, 0], p = [0, 0, 0]; for (let i = 0; i < K; i++) for (let j = 0; j < 3; j++) { c[j] += (j === 1 ? -1 : 1) * canon[i * 3 + j] / K; p[j] += P[i * 3 + j] / K; }
  // which way is the photo looking? small steps on two angles and size
  let ax = 0, ay = 0, k = FACEH / 17.6; const err = (ax, ay, k) => { const R = mat(ax, ay); let e = 0; for (let i = 0; i < K; i += 3) { const [x, y] = rot(R, (canon[i * 3] - c[0]) * k, (-canon[i * 3 + 1] - c[1]) * k, (canon[i * 3 + 2] - c[2]) * k); e += (x - P[i * 3] + p[0]) ** 2 + (y - P[i * 3 + 1] + p[1]) ** 2; } return e; };
  for (let s = .3; s > .004; s *= .6) for (let n = 0; n < 4; n++) { let b = [err(ax, ay, k), ax, ay, k]; for (const [u, v, g] of [[s, 0, 1], [-s, 0, 1], [0, s, 1], [0, -s, 1], [0, 0, 1 + s * .3], [0, 0, 1 - s * .3]]) { const e = err(ax + u, ay + v, k * g); if (e < b[0]) b = [e, ax + u, ay + v, k * g]; } [, ax, ay, k] = b; }
  const R = mat(ax, ay), T = [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]], F = new Float32Array(478 * 3), G = mat(-.03, yaw), Q = new Float32Array(478 * 3);
  for (let i = 0; i < 478; i++) { const f = rot(T, P[i * 3] - p[0], P[i * 3 + 1] - p[1], P[i * 3 + 2] - p[2]); if (i < K) { const m = [(canon[i * 3] - c[0]) * k, (-canon[i * 3 + 1] - c[1]) * k, (canon[i * 3 + 2] - c[2]) * k]; f[2] = mix(f[2], m[2], .5); for (let j = 0; j < 2; j++) f[j] += clamp((f[j] - m[j]) * power, -16, 16); } F.set(f, i * 3); }
  const mid = l => { let x = 0, y = 0; for (const i of l) { x += F[i * 3]; y += F[i * 3 + 1]; } return [x / l.length, y / l.length]; }, e = EYES.map(mid), ew = Math.abs(F[33 * 3] - F[133 * 3]), nose = [F[4 * 3], F[4 * 3 + 1]], lips = mid(LIPS), low = F[152 * 3 + 1];
  const swell = (o, [x, y], r, s) => { const g = 1 + s * Math.exp(-((F[o] - x) ** 2 + ((F[o + 1] - y) * 1.15) ** 2) / r / r); F[o] = x + (F[o] - x) * g; F[o + 1] = y + (F[o + 1] - y) * g; };
  for (let i = 0; i < 478; i++) { const o = i * 3; for (const q of e) swell(o, q, ew * .95, .24 * power / .3); swell(o, nose, ew * .9, .07); swell(o, lips, ew * 1.1, .06); const t = smooth(lips[1] - 30, low, F[o + 1]); F[o] *= 1 + .045 * t; F[o + 1] += 4 * t; }
  const pz = -FACEH * .22; for (let i = 0; i < 478; i++) { const [x, y, z] = rot(G, F[i * 3], F[i * 3 + 1], F[i * 3 + 2] - pz); Q[i * 3] = x + p[0]; Q[i * 3 + 1] = y + p[1]; Q[i * 3 + 2] = z; }
  // keep the chin where the game expects it
  const dx = CX + 6 - (Q[10 * 3] + Q[152 * 3]) / 2, dy = CHIN - Q[152 * 3 + 1]; for (let i = 0; i < 478; i++) { Q[i * 3] += dx; Q[i * 3 + 1] += dy; }
  // points around the head for hair and ears, further back than the face
  const from = [], to = [], mx = (P[10 * 3] + P[152 * 3]) / 2, my = CHIN - FACEH * .5; for (let i = 0; i < 478; i++) if (i % 2 || i > 467 || OVAL.includes(i)) { from.push(P[i * 3], P[i * 3 + 1]); to.push(Q[i * 3], Q[i * 3 + 1]); }
  const M = [T, G].reduce((a, b) => (x, y, z) => { const f = rot(T, x, y, z); f[2] -= pz; return rot(G, ...f); }); for (const g of [1.22, 1.5, 1.9]) for (const i of OVAL) { const x = mx + (P[i * 3] - mx) * g, y = my + (P[i * 3 + 1] - my) * g, z = -FACEH * (.12 + .3 * (g - 1)), f = M(x - p[0], y - p[1], z); from.push(x, y); to.push(f[0] + p[0] + dx, f[1] + p[1] + dy); }
  return { Q, from, to, yaw: ay };
}
/** For every new pixel, where it comes from in the old picture. */
function field(from, to) {
  const g = 8, w = TW / g + 1, h = TH / g + 1, X = new Float32Array(w * h), Y = new Float32Array(w * h), n = from.length / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0, b = 0, t = 1e-9; for (let i = 0; i < n; i++) { const d = (to[i * 2] - x * g) ** 2 + (to[i * 2 + 1] - y * g) ** 2, k = Math.exp(-d / 220) + .002 / (1 + d * d * 1e-5); a += k * (from[i * 2] - to[i * 2]); b += k * (from[i * 2 + 1] - to[i * 2 + 1]); t += k; } X[y * w + x] = a / t; Y[y * w + x] = b / t; }
  return (x, y) => { const u = x / g, v = y / g, a = u | 0, b = v | 0, fu = u - a, fv = v - b, i = b * w + a, l = A => mix(mix(A[i], A[i + 1], fu), mix(A[i + w], A[i + w + 1], fu), fv); return [x + l(X), y + l(Y)]; };
}

// ---------- 4. shape for the light: the face from its points, the rest puffed up like a balloon ----------
function normals(Q, tri, M) {
  const V = new Float32Array(468 * 3); for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3], ux = Q[b] - Q[a], uy = Q[b + 1] - Q[a + 1], uz = (Q[b + 2] - Q[a + 2]) * 1.15, vx = Q[c] - Q[a], vy = Q[c + 1] - Q[a + 1], vz = (Q[c + 2] - Q[a + 2]) * 1.15; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (z < 0) { x = -x; y = -y; z = -z; } for (const o of [a, b, c]) { V[o] += x; V[o + 1] += y; V[o + 2] += z; } }
  const nx = new Float32Array(N), ny = new Float32Array(N), on = new Float32Array(N);
  for (let i = 0; i < 468; i++) { const o = i * 3, l = Math.hypot(V[o], V[o + 1], V[o + 2]) || 1; V[o] /= l; V[o + 1] /= l; }
  for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3], x0 = Q[a], y0 = Q[a + 1], x1 = Q[b], y1 = Q[b + 1], x2 = Q[c], y2 = Q[c + 1], D = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(D) < 1e-6) continue; for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2))); y <= Math.min(TH - 1, Math.max(y0, y1, y2)); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2))); x <= Math.min(TW - 1, Math.max(x0, x1, x2)); x++) { const u = ((x + .5 - x0) * (y2 - y0) - (x2 - x0) * (y + .5 - y0)) / D, v = ((x1 - x0) * (y + .5 - y0) - (x + .5 - x0) * (y1 - y0)) / D; if (u >= -.01 && v >= -.01 && u + v <= 1.01) { const i = y * TW + x; nx[i] = V[a] * (1 - u - v) + V[b] * u + V[c] * v; ny[i] = V[a + 1] * (1 - u - v) + V[b + 1] * u + V[c + 1] * v; on[i] = 1; } } }
  const X = blurIn(nx, on, 2.6), Y = blurIn(ny, on, 2.6), soft = blur(on, 7), puff = new Float32Array(N); for (const s of [5, 11, 22, 40]) { const b = blur(M, s); for (let i = 0; i < N; i++) puff[i] += Math.max(0, b[i] * 2 - 1) * s * .75; }
  const B = blur(puff, 3); for (let y = 0, i = 0; y < TH; y++) for (let x = 0; x < TW; x++, i++) { const l = x ? B[i - 1] : B[i], r = x < TW - 1 ? B[i + 1] : B[i], u = y ? B[i - TW] : B[i], d = y < TH - 1 ? B[i + TW] : B[i], gx = (l - r) / 2, gy = (u - d) / 2, k = 1 / Math.hypot(gx, gy, 1), t = smooth(.5, .98, soft[i]); nx[i] = mix(gx * k, X[i], t); ny[i] = mix(gy * k, Y[i], t); }
  return { nx, ny };
}

// ---------- 5. paint ----------
/** Clean, painted surfaces with crisp edges: each pixel takes the calmest of eight neighbourhoods. */
function paint(C, r, need) {
  const [A0, A1, A2] = C, Y = new Float32Array(N); for (let i = 0; i < N; i++) Y[i] = .3 * A0[i] + .59 * A1[i] + .11 * A2[i];
  // eight slices around the pixel, all in flat lists: this runs millions of times
  const U = [], V = [], ends = []; for (let k = 0; k < 8; k++) { U.push(0); V.push(0); for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { if (x * x + y * y > r * r + 1 || (!x && !y)) continue; let a = Math.atan2(y, x) - k * Math.PI / 4; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) <= Math.PI / 8 + .12) { U.push(x); V.push(y); } } ends.push(U.length); }
  const n = U.length, u = Int32Array.from(U), v = Int32Array.from(V), step = u.map((x, i) => v[i] * TW + x), end = Int32Array.from(ends), O = C.map(p => Float32Array.from(p)), [O0, O1, O2] = O, at = new Int32Array(n);
  for (let y = 0, i = 0; y < TH; y++) for (let x = 0; x < TW; x++, i++) {
    if (!need[i]) continue; if (x >= r && y >= r && x < TW - r && y < TH - r) for (let t = 0; t < n; t++) at[t] = i + step[t]; else for (let t = 0; t < n; t++) at[t] = Math.max(0, Math.min(TH - 1, y + v[t])) * TW + Math.max(0, Math.min(TW - 1, x + u[t]));
    let R = 0, G = 0, B = 0, W = 0; for (let k = 0, t = 0; k < 8; k++) { const t0 = t, e = end[k]; let a = 0, g = 0, b = 0, m = 0, q = 0; for (; t < e; t++) { const o = at[t], c = Y[o]; a += A0[o]; g += A1[o]; b += A2[o]; m += c; q += c * c; } const c = 1 / (e - t0), d = Math.max(0, q * c - (m * c) * (m * c)), w = 1 / Math.pow(1e-5 + d, 2.2); R += a * c * w; G += g * c * w; B += b * c * w; W += w; }
    O0[i] = R / W; O1[i] = G / W; O2[i] = B / W;
  }
  return O;
}

/** photo pixels + points → { data: RGBA bytes TW x TH }. power: how far the face is pushed, yaw: how far the head is turned to the right. */
export function toon(img, pts, { canon, tri }, { power = .3, yaw = .27 } = {}) {
  let U = upright(img, pts); // a photo that looks left is mirrored first, so the hidden cheek is never needed
  if (reshape(U.P, canon, 0, 0).yaw < -.14) { const w = img.width, h = img.height, d = new Uint8ClampedArray(img.data.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0, o = (y * w + x) * 4, q = (y * w + w - 1 - x) * 4; c < 4; c++) d[o + c] = img.data[q + c]; img = { data: d, width: w, height: h }; U = upright(img, mirror(pts, w, canon)); }
  const { P, I } = U, { M: M0 } = headMask(U), { Q, from, to } = reshape(P, canon, power, yaw), go = field(from, to), C = [0, 1, 2].map(() => new Float32Array(N)), M = new Float32Array(N);
  for (let y = 0, i = 0; y < TH; y++) for (let x = 0; x < TW; x++, i++) { const [a, b] = go(x, y), u = clamp(a, 0, TW - 1.001), v = clamp(b, 0, TH - 1.001), x0 = u | 0, y0 = v | 0, fu = u - x0, fv = v - y0, o = y0 * TW + x0, l = A => mix(mix(A[o], A[o + 1], fu), mix(A[o + TW], A[o + TW + 1], fu), fv); for (let c = 0; c < 3; c++) C[c][i] = l(I[c]); M[i] = a < -1 || b < -1 || a > TW || b > TH ? 0 : l(M0); }
  const face = poly(Q, OVAL, 0), eyes = EYES.map(e => poly(Q, e, .8)), brows = BROWS.map(b => poly(Q, b, 1.6)), lips = poly(Q, LIPS, 1.2), feat = new Float32Array(N); for (let i = 0; i < N; i++) feat[i] = Math.max(eyes[0][i], eyes[1][i], brows[0][i] * .8, brows[1][i] * .8, lips[i] * .6); const keep = blur(feat, 4), skinIn = blur(face, 6);
  // the photo's own light comes off the skin, so every face gets the same light in the game
  const Y = new Float32Array(N), flat = new Float32Array(N); for (let i = 0; i < N; i++) { Y[i] = .3 * C[0][i] + .59 * C[1][i] + .11 * C[2][i]; flat[i] = face[i] * (1 - Math.min(1, keep[i] * 1.6)); } let avg = 0, cnt = 1e-4; for (let i = 0; i < N; i++) { avg += Y[i] * flat[i]; cnt += flat[i]; } avg /= cnt; const lowY = blurIn(Y, flat, 24), goal = mix(avg, .56, .28);
  for (let i = 0; i < N; i++) { const k = mix(1, clamp((avg / (lowY[i] + .02)) ** .72 * goal / avg, .55, 1.9), skinIn[i]); for (let c = 0; c < 3; c++) C[c][i] = clamp(C[c][i] * k, 0, 1.2); }
  const near = blur(M, 7), need = new Uint8Array(N); for (let i = 0; i < N; i++) need[i] = near[i] > .002 || face[i] ? 1 : 0; let S = paint(C, 4, need); S = paint(S, 5, need); const L = [0, 1, 2].map(c => blurIn(S[c], flat, 9));
  for (let i = 0; i < N; i++) { const f = clamp(keep[i] * 1.5), sk = skinIn[i] * (1 - f), y0 = .3 * S[0][i] + .59 * S[1][i] + .11 * S[2][i], yl = .3 * L[0][i] + .59 * L[1][i] + .11 * L[2][i], same = sk * smooth(.2, .06, Math.abs(y0 - yl)); for (let c = 0; c < 3; c++) { const soft = mix(S[c][i], mix(L[c][i] * (y0 + .05) / (yl + .05), L[c][i], .55), same * .75); S[c][i] = soft + (C[c][i] - soft) * mix(.1, .62, f); } }
  // eyes: clean whites, darker lashes, brows and mouth line
  const lash = LIDS.map(l => line(Q, l, 1, 2.7)), mouth = line(Q, MOUTH, .6, 1.5), iris = [468, 473].map(i => { let r = 0; for (let j = 1; j < 5; j++) r += Math.hypot(Q[(i + j) * 3] - Q[i * 3], Q[(i + j) * 3 + 1] - Q[i * 3 + 1]) / 4; return [Q[i * 3], Q[i * 3 + 1], r]; });
  for (let y = 0, i = 0; y < TH; y++) for (let x = 0; x < TW; x++, i++) {
    for (let e = 0; e < 2; e++) { const m = eyes[e][i]; if (m > .01) { const [ix, iy, r] = iris[e], d = Math.hypot(x - ix, y - iy) / r, white = m * smooth(.98, 1.2, d) * .6, ring = m * smooth(.62, .98, d) * smooth(1.18, .98, d) * .6, pupil = m * smooth(.5, .36, d) * .88, tint = m * smooth(1, .8, d) * smooth(.4, .55, d) * .35; for (let c = 0; c < 3; c++) { let v = S[c][i]; v = mix(v, [.9, .89, .87][c], white); v = mix(v, Math.min(1, v * 1.7 + .06), tint); v *= 1 - ring; v *= 1 - pupil; S[c][i] = v; } } }
    const dark = clamp(Math.max(lash[0][i], lash[1][i]) * .8 + mouth[i] * .45), br = Math.max(brows[0][i], brows[1][i]), yl = .3 * L[0][i] + .59 * L[1][i] + .11 * L[2][i], yy = .3 * S[0][i] + .59 * S[1][i] + .11 * S[2][i], hair = br * smooth(.96, .7, yy / (yl + .01)); for (let c = 0; c < 3; c++) S[c][i] = S[c][i] * (1 - dark * [.86, .92, .94][c]) * (1 - hair * .42);
  }
  // light: warm key from the upper left, cool edge light on the right, soft shine
  const { nx, ny } = normals(Q, tri, M), K = [-.5, -.52, .69], RIM = [.86, -.28, .42], HV = [-.27, -.29, .92], out = new Uint8ClampedArray(N * 4), edge = blur(M, 1.6), band = blur(M, 13), under = Q[152 * 3 + 1];
  for (let y = 0, i = 0; y < TH; y++) for (let x = 0; x < TW; x++, i++) {
    const a = nx[i], b = ny[i], z = Math.sqrt(Math.max(.02, 1 - a * a - b * b)), kd = Math.max(0, a * K[0] + b * K[1] + z * K[2]), side = Math.max(0, a * RIM[0] + b * RIM[1] + z * RIM[2]), rim = (1 - z) ** 1.3 * smooth(.3, .9, side) * smooth(.93, .66, band[i]), sp = Math.max(0, a * HV[0] + b * HV[1] + z * HV[2]) ** 26 * skinIn[i] * (1 - keep[i]) * .13, neck = face[i] ? 1 : mix(1, .56, smooth(under - 26, under + 6, y) * (1 - skinIn[i] * .6)), line = smooth(.96, .55, edge[i]) * .5;
    const w = [.56 + kd * .62, .58 + kd * .56, .63 + kd * .47], g = [.3, .36, .44]; let v = [0, 1, 2].map(c => (S[c][i] * w[c] + S[c][i] * rim * g[c] * 1.3 + rim * g[c] * .55 + sp) * neck); const l = .3 * v[0] + .59 * v[1] + .11 * v[2];
    for (let c = 0; c < 3; c++) { let q = l + (v[c] - l) * 1.2; q = mix(q, q * q * (3 - 2 * clamp(q)), .3); out[i * 4 + c] = 255 * clamp(q * (1 - line)); } out[i * 4 + 3] = 255 * smooth(.3, .7, M[i]);
  }
  for (const [ix, iy, r] of iris) for (let y = Math.floor(iy - r); y < iy + r; y++) for (let x = Math.floor(ix - r); x < ix + r; x++) { const o = (y * TW + x) * 4, k = clamp(1.4 - Math.hypot(x + .5 - ix + r * .32, y + .5 - iy + r * .36) / (r * .2)) * Math.max(eyes[0][y * TW + x], eyes[1][y * TW + x]); for (let c = 0; c < 3; c++) out[o + c] = mix(out[o + c], 250, k * .92); }
  return { data: out, width: TW, height: TH };
}
let pairs = null;
/** Points of the mirrored photo: left and right swap names too. */
function mirror(pts, w, canon) {
  if (!pairs) { pairs = new Uint16Array(478); for (let i = 0; i < 468; i++) { let b = 1e9; for (let j = 0; j < 468; j++) { const d = (canon[i * 3] + canon[j * 3]) ** 2 + (canon[i * 3 + 1] - canon[j * 3 + 1]) ** 2 + (canon[i * 3 + 2] - canon[j * 3 + 2]) ** 2; if (d < b) { b = d; pairs[i] = j; } } } for (let i = 0; i < 5; i++) { pairs[468 + i] = 473 + i; pairs[473 + i] = 468 + i; } }
  const o = new Float32Array(pts.length); for (let i = 0; i < 478; i++) { const j = pairs[i] * 3; o[i * 3] = w - pts[j]; o[i * 3 + 1] = pts[j + 1]; o[i * 3 + 2] = pts[j + 2]; } return o;
}

export const HEADW = 176, HEADH = 208;
/** Small picture to send to friends: the head in colour, and next to it its outline in grey at half size, because JPEG has no see-through. */
export function pack(t, ok) {
  // one canvas for the colour and one for the outline: Safari draws a canvas late, so reusing one would put the outline in both places
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, of = d => { const c = mk(TW, TH); c.getContext('2d').putImageData(d, 0, 0); return c; }, d = new ImageData(new Uint8ClampedArray(t.data), TW, TH), a = new ImageData(TW, TH);
  // colour runs on past the edge, which keeps the edge clean and the file small
  const w = new Float32Array(N), ch = [0, 1, 2].map(c => { const p = new Float32Array(N); for (let i = 0; i < N; i++) p[i] = t.data[i * 4 + c]; return p; }); for (let i = 0; i < N; i++) w[i] = t.data[i * 4 + 3] > 200 ? 1 : 0; const near = ch.map(p => blurIn(p, w, 5)), wide = ch.map(p => blurIn(p, w, 40));
  const reach = blur(w, 5); for (let i = 0; i < N; i++) { const al = t.data[i * 4 + 3]; for (let c = 0; c < 3; c++) { d.data[i * 4 + c] = w[i] ? t.data[i * 4 + c] : reach[i] > .02 ? near[c][i] : wide[c][i]; a.data[i * 4 + c] = al; } d.data[i * 4 + 3] = a.data[i * 4 + 3] = 255; }
  const out = mk(HEADW * 1.5, HEADH), x = out.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#000'; x.fillRect(0, 0, out.width, out.height); x.drawImage(of(d), 0, 0, HEADW, HEADH); x.drawImage(of(a), HEADW, 0, HEADW / 2, HEADH / 2);
  for (let q = .92; q > .2; q -= .06) { const u = out.toDataURL('image/jpeg', q); if (ok(u)) return u; } return '';
}
/** The other way round: a loaded picture from pack() → a canvas with a see-through background. */
export function unpackHead(img) {
  const c = document.createElement('canvas'), w = HEADW / 2, h = HEADH / 2; c.width = HEADW; c.height = HEADH; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, HEADW, 0, w, h, 0, 0, w, h); const m = x.getImageData(0, 0, w, h).data; x.drawImage(img, 0, 0, HEADW, HEADH, 0, 0, HEADW, HEADH); const d = x.getImageData(0, 0, HEADW, HEADH);
  // the outline is enlarged here and not by the canvas, because Safari would leave it blocky
  for (let y = 0, i = 3; y < HEADH; y++) { const v = clamp((y - .5) / 2, 0, h - 1), y0 = v | 0, y1 = Math.min(h - 1, y0 + 1), b = v - y0; for (let q = 0; q < HEADW; q++, i += 4) { const u = clamp((q - .5) / 2, 0, w - 1), x0 = u | 0, x1 = Math.min(w - 1, x0 + 1), a = u - x0, g = (X, Y) => m[(Y * w + X) * 4]; d.data[i] = clamp(((g(x0, y0) * (1 - a) + g(x1, y0) * a) * (1 - b) + (g(x0, y1) * (1 - a) + g(x1, y1) * a) * b - 40) / 170) * 255; } }
  x.putImageData(d, 0, 0); return c;
}
