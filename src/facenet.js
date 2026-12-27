// Finds a face in a photo and returns 478 points on it. Runs on the phone itself: no server, the photo goes nowhere.
// The weights are Google's MediaPipe face models (Apache 2.0), packed by tools/face/convert.py. Works on plain pixel arrays.

let model = null;
export function loadModel(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  for (const net of [head.det, head.mesh]) for (const o of net.ops) {
    if (o.w !== undefined) { // stored as bytes with one scale per output channel
      const q = new Int8Array(buf, base + o.w, o.n), ch = o.s[2], m = new Float32Array(buf, base + o.m, ch), w = o.w = new Float32Array(o.n), per = o.n / ch;
      if (o.k === 'CONV') for (let c = 0, i = 0; c < ch; c++) for (let j = 0; j < per; j++, i++) w[i] = q[i] * m[c]; else for (let i = 0; i < o.n; i++) w[i] = q[i] * m[i % ch];
      o.b = new Float32Array(buf, base + o.b, ch);
    }
    if (o.a !== undefined) o.a = new Float32Array(buf, base + o.a, o.s[2]);
  }
  model = { det: head.det, mesh: head.mesh, canon: new Float32Array(buf, base + head.canon, 468 * 3), tri: new Uint16Array(buf, base + head.tri, head.tris) };
  return model;
}

function run(net, input) {
  const T = new Map([[net.input, { d: input, s: [net.size, net.size, 3] }]]);
  for (const o of net.ops) {
    const A = T.get(o.i[0]), a = A.d, [H, W, C] = A.s, [h, w, c] = o.s.length === 3 ? o.s : [1, 1, 1];
    let d;
    if (o.k === 'CONV' || o.k === 'DWCONV' || o.k === 'MAXPOOL') {
      const [fh, fw] = o.f, st = o.st, py = o.same ? Math.max((h - 1) * st + fh - H, 0) >> 1 : 0, px = o.same ? Math.max((w - 1) * st + fw - W, 0) >> 1 : 0; d = new Float32Array(h * w * c);
      if (o.k === 'CONV' && fh === 1 && fw === 1 && st === 1) {
        const k = o.w, b = o.b;
        for (let i = 0, n = h * w; i < n; i++) { const p = i * C, q = i * c; for (let z = 0, e = 0; z < c; z++) { let v = b[z]; for (let y = 0; y < C; y++, e++) v += a[p + y] * k[e]; d[q + z] = v; } }
      } else if (o.k === 'CONV') {
        const k = o.w, b = o.b;
        for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++) { const Y = y * st - py, X = x * st - px, y0 = Math.max(0, -Y), y1 = Math.min(fh, H - Y), x0 = Math.max(0, -X), x1 = Math.min(fw, W - X), run = (x1 - x0) * C;
          for (let z = 0; z < c; z++, q++) { let v = b[z]; for (let j = y0; j < y1; j++) { let p = ((Y + j) * W + X + x0) * C, e = ((z * fh + j) * fw + x0) * C; for (let i = 0; i < run; i++) v += a[p++] * k[e++]; } d[q] = v; } }
      } else if (o.k === 'DWCONV') {
        const k = o.w, b = o.b;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (y * w + x) * c, Y = y * st - py, X = x * st - px; for (let z = 0; z < c; z++) d[q + z] = b[z];
          for (let j = Math.max(0, -Y), je = Math.min(fh, H - Y); j < je; j++) for (let i = Math.max(0, -X), ie = Math.min(fw, W - X); i < ie; i++) { const p = ((Y + j) * W + X + i) * C, e = (j * fw + i) * c; for (let z = 0; z < c; z++) d[q + z] += a[p + z] * k[e + z]; } }
      } else for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++) for (let z = 0; z < c; z++, q++) { let v = -Infinity; for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) { const Y = y * st - py + j, X = x * st - px + i; if (Y >= 0 && X >= 0 && Y < H && X < W) v = Math.max(v, a[(Y * W + X) * C + z]); } d[q] = v; }
    } else if (o.k === 'ADD') { const b = T.get(o.i[1]).d; d = new Float32Array(a.length); for (let i = 0; i < d.length; i++) d[i] = a[i] + b[i]; }
    else if (o.k === 'RELU') { d = new Float32Array(a.length); for (let i = 0; i < d.length; i++) d[i] = a[i] > 0 ? a[i] : 0; }
    else if (o.k === 'PRELU') { const k = o.a, n = k.length; d = new Float32Array(a.length); for (let i = 0; i < d.length; i += n) for (let z = 0; z < n; z++) { const v = a[i + z]; d[i + z] = v < 0 ? v * k[z] : v; } }
    else if (o.k === 'PAD') { d = new Float32Array(h * w * c); for (let i = 0; i < h * w; i++) for (let z = 0; z < C; z++) d[i * c + z] = a[i * C + z]; } // only ever adds empty channels
    else if (o.k === 'CONCAT') { const l = o.i.map(i => T.get(i).d); d = new Float32Array(l.reduce((n, x) => n + x.length, 0)); let n = 0; for (const x of l) { d.set(x, n); n += x.length; } }
    else if (o.k === 'LOGISTIC') d = a.map(v => 1 / (1 + Math.exp(-v)));
    else throw new Error('op ' + o.k);
    T.set(o.o, { d, s: o.s });
  }
  return net.out.map(i => T.get(i).d);
}

/** Square piece of the photo, turned by `a`, as model input. lo..hi is the value range the model wants. */
function crop(img, cx, cy, size, a, n, lo) {
  const { data, width: W, height: H } = img, out = new Float32Array(n * n * 3), c = Math.cos(a) * size / n, s = Math.sin(a) * size / n, step = Math.max(1, Math.round(size / n / 1.5));
  for (let y = 0, q = 0; y < n; y++) for (let x = 0; x < n; x++, q += 3) {
    const u = x + .5 - n / 2, v = y + .5 - n / 2, X = cx + u * c - v * s - .5, Y = cy + u * s + v * c - .5; let r = 0, g = 0, b = 0, t = 0;
    for (let j = 0; j < step; j++) for (let i = 0; i < step; i++) { const xx = X + (i - (step - 1) / 2) * 1.5, yy = Y + (j - (step - 1) / 2) * 1.5, x0 = Math.floor(xx), y0 = Math.floor(yy), fx = xx - x0, fy = yy - y0;
      for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const xi = x0 + dx, yi = y0 + dy; if (xi >= 0 && yi >= 0 && xi < W && yi < H) { const p = (yi * W + xi) * 4; r += data[p] * w; g += data[p + 1] * w; b += data[p + 2] * w; } t += w; } }
    const k = (1 - lo) / 255 / t; out[q] = r * k + lo; out[q + 1] = g * k + lo; out[q + 2] = b * k + lo;
  }
  return out;
}

const anchors = []; for (const [g, n] of [[16, 2], [8, 6]]) for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) for (let i = 0; i < n; i++) anchors.push([(x + .5) / g, (y + .5) / g]);
/** Best face box in a square piece of the photo: middle, size, tilt, score. */
function detect(img, cx, cy, size) {
  const [box, cls] = run(model.det, crop(img, cx, cy, size, 0, 128, -1)); let best = -1, v = -Infinity;
  for (let i = 0; i < 896; i++) { const s = cls[i] + Math.min(0, box[i * 16 + 2] - 12) * .1; if (s > v) { v = s; best = i; } }
  const o = best * 16, [ax, ay] = anchors[best], at = k => [cx - size / 2 + (box[o + k] / 128 + ax) * size, cy - size / 2 + (box[o + k + 1] / 128 + ay) * size], [x, y] = at(0), e1 = at(4), e2 = at(6);
  return { x, y, size: Math.max(box[o + 2], box[o + 3]) / 128 * size, a: Math.atan2(e2[1] - e1[1], e2[0] - e1[0]), score: 1 / (1 + Math.exp(-v)) };
}
function points(img, x, y, size, a) {
  const [p, ok] = run(model.mesh, crop(img, x, y, size, a, 256, 0)), k = size / 256, c = Math.cos(a), s = Math.sin(a), out = new Float32Array(478 * 3);
  for (let i = 0; i < 478; i++) { const u = (p[i * 3] - 128) * k, v = (p[i * 3 + 1] - 128) * k; out[i * 3] = x + u * c - v * s; out[i * 3 + 1] = y + u * s + v * c; out[i * 3 + 2] = p[i * 3 + 2] * k; }
  return { pts: out, score: ok[0] };
}
/** img: { data, width, height } of a photo no larger than about 1000 pixels. Returns { pts, score } or null when there is no clear face. */
export function findFace(img) {
  const { width: W, height: H } = img, big = Math.max(W, H), small = Math.min(W, H), tries = [[W / 2, H / 2, big], [W / 2, H / 2, big * 1.6]];
  for (const k of [.72, .5]) for (const [u, v] of [[.5, .36], [.5, .6], [.28, .4], [.72, .4]]) tries.push([W * u, H * v, small * k * 1.3]);
  let f = null; for (const t of tries) { const d = detect(img, ...t); if (!f || d.score > f.score) f = d; if (f.score > .8) break; }
  if (f.score < .35) return null;
  let r = points(img, f.x, f.y, f.size * 1.5, f.a);
  for (let n = 0; n < 2; n++) { // look again, centred on what was found
    const p = r.pts, a = Math.atan2(p[263 * 3 + 1] - p[33 * 3 + 1], p[263 * 3] - p[33 * 3]), c = Math.cos(a), s = Math.sin(a); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < 468; i++) { const u = p[i * 3] * c + p[i * 3 + 1] * s, v = p[i * 3 + 1] * c - p[i * 3] * s; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    const u = (x0 + x1) / 2, v = (y0 + y1) / 2; r = points(img, u * c - v * s, u * s + v * c, Math.max(x1 - x0, y1 - y0) * 1.5, a);
  }
  return r.score > .5 ? r : null;
}
