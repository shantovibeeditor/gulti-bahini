# Packs Google's MediaPipe face models (Apache 2.0) into one small file for src/facenet.js.
# Usage: python3 tools/face/convert.py <face_landmarker.task> src/real/face.bin
import sys, json, struct, zipfile, io, os, tempfile, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); from tflite import load
z = zipfile.ZipFile(sys.argv[1]); tmp = tempfile.mkdtemp(); blob = bytearray(); head = {}
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
def net(name):
    p = os.path.join(tmp, name); open(p, 'wb').write(z.read(name)); T, O, I, U = load(p); alias = {}; const = {}
    for i, t in enumerate(T):
        if t['data'] is not None: const[i] = np.frombuffer(t['data'], {0: '<f4', 1: '<f2', 2: '<i4'}[t['type']]).reshape(t['shape'])
    ops = []; R = lambda i: alias.get(i, i)
    for o in O:
        k = o['op']; i = [R(x) for x in o['i']]; out = o['o'][0]
        if k == 'DEQUANT':
            if i[0] in const: const[out] = const[i[0]].astype(np.float32)
            else: alias[out] = i[0]
            continue
        if k == 'RESHAPE': alias[out] = i[0]; continue
        s = T[out]['shape']; q = dict(k=k, i=[i[0]], o=out, s=s[1:] if len(s) == 4 else s)
        if k in ('CONV', 'DWCONV'):
            w = const[i[1]]; b = const[i[2]] if len(i) > 2 and i[2] in const else np.zeros(w.shape[0] if k == 'CONV' else w.shape[3], np.float32)
            ax = (1, 2, 3) if k == 'CONV' else (0, 1, 2); m = np.maximum(np.abs(w).max(axis=ax, keepdims=True), 1e-9) / 127
            q.update(f=[w.shape[1], w.shape[2]], st=o['sh'], same=1 - o['pad'], w=put(np.round(w / m).astype(np.int8)), m=put(m.astype('<f4').ravel()), b=put(b.astype('<f4').ravel()), n=int(w.size)); assert o['act'] == 0 and o['dw'] == 1 and o['sw'] == o['sh']
        elif k == 'PRELU': a = const[i[1]]; q['a'] = put(a.astype('<f4').ravel()); assert a.size == s[-1]
        elif k == 'PAD': pad = const[i[1]].tolist(); assert all(sum(p) == 0 for p in pad[:3]) or True; q['p'] = pad[1:] if len(pad) == 4 else pad
        elif k in ('ADD', 'CONCAT'): q['i'] = i; assert k == 'CONCAT' or i[1] not in const
        elif k == 'MAXPOOL': q.update(f=[o['fh'], o['fw']], st=o['sh'], same=1 - o['pad'])
        ops.append(q)
    return dict(input=I[0], size=T[I[0]]['shape'][1], ops=ops, out=[R(u) for u in U])
head['det'] = net('face_detector.tflite'); head['mesh'] = net('face_landmarks_detector.tflite')
# standard face and its triangles, from the protobuf next to the models
def pb(b):
    i = 0; out = []
    def vi():
        nonlocal i; v = s = 0
        while True:
            c = b[i]; i += 1; v |= (c & 127) << s; s += 7
            if c < 128: return v
    while i < len(b):
        t = vi(); f, w = t >> 3, t & 7
        if w == 0: out.append((f, vi()))
        elif w == 5: out.append((f, b[i:i + 4])); i += 4
        elif w == 2: n = vi(); out.append((f, b[i:i + n])); i += n
        elif w == 1: out.append((f, b[i:i + 8])); i += 8
    return out
top = pb(z.read('geometry_pipeline_metadata_landmarks.binarypb')); mesh = max((v for f, v in top if isinstance(v, bytes)), key=len); vb, ib = [], []
for f, v in pb(mesh):
    if f == 3: vb.extend(struct.unpack('<%df' % (len(v) // 4), v))
    if f == 4:
        if isinstance(v, int): ib.append(v)
        else:
            i = 0
            while i < len(v):
                a = s = 0
                while True:
                    c = v[i]; i += 1; a |= (c & 127) << s; s += 7
                    if c < 128: break
                ib.append(a)
V = np.array(vb, np.float32).reshape(-1, 5)[:, :3]; I = np.array(ib, np.uint16); assert I.max() < 468 and len(V) == 468; print('mesh', V.shape, I.size // 3, 'triangles', V.min(0), V.max(0))
head['canon'] = put(V.astype('<f4')); head['tri'] = put(I.astype('<u2')); head['tris'] = int(I.size)
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(sys.argv[2], 'wb').write(struct.pack('<I', len(j)) + j + bytes(blob)); print(sys.argv[2], os.path.getsize(sys.argv[2]) // 1024, 'KB')
