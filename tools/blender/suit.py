"""Space-suit glove and sleeve of the first-person arm (宇宙基地). numpy only, no Blender needed:
    python3 tools/blender/suit.py [geo] [glove] [sleeve]        then   python3 tools/blender/suit_enc.py   (PNG → WebP, Pillow)
Same skeleton, same UV charts and the same palm as hand.py, so every grip of the game fits unchanged: only the back of the hand,
the fingers' backs and the wrist grow. Writes public/models/arms/suit.glb and _build/arm/suit_*.png.
  glove   padded white fabric, bellows over the joints, grey silicone caps and pads, a webbing strap, pleats that open into the wrist ring
  sleeve  pressurised soft goods: a taut tube with soft rolls behind the ring, deep convolutes at the elbow, seams, a mint band
The hard parts (wrist ring, latches, buckle, checklist) are built at run time in src/suit-arm.js."""
import os, sys, math, time, types, zlib, struct
import numpy as np


class _M:                                    # what hand.py needs of mathutils
    def __init__(s, r): s.r = np.array(r)

    def to_quaternion(s):
        m = s.r; q = np.zeros(4); t = np.trace(m)
        if t > 0:
            k = (t + 1) ** .5 * 2; q[:] = .25 * k, (m[2, 1] - m[1, 2]) / k, (m[0, 2] - m[2, 0]) / k, (m[1, 0] - m[0, 1]) / k
        else:
            i = int(np.argmax(np.diag(m))); j, l = (i + 1) % 3, (i + 2) % 3; k = (1 + m[i, i] - m[j, j] - m[l, l]) ** .5 * 2
            q[0] = (m[l, j] - m[j, l]) / k; q[1 + i] = .25 * k; q[1 + j] = (m[j, i] + m[i, j]) / k; q[1 + l] = (m[l, i] + m[i, l]) / k
        q /= np.linalg.norm(q); return types.SimpleNamespace(w=q[0], x=q[1], y=q[2], z=q[3], normalize=lambda: None)


for _n in ('bpy', 'openvdb', 'mathutils'):
    if _n not in sys.modules:
        try:
            __import__(_n)
        except ImportError:
            sys.modules[_n] = types.ModuleType(_n)
if not hasattr(sys.modules['mathutils'], 'Matrix'):
    sys.modules['mathutils'].Matrix = _M
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hand
from hand import (F, V, nrm, FR, NAMES, MCP, WRIST, FORE, DORSAL, BUILD, OUT, BONES, ELBOW, log, fbm, noise3, scan, stitch, smoothstep, srgb,
                  to_tangent, raster, dilate, smooth_normals, project, digits, pattern, strap_coords, bare_sdf, split_uv, top4)

SIDE = nrm(np.cross(FORE, DORSAL)); UP = nrm(np.cross(SIDE, FORE))
RING_T, RING_R = 0.0545, 0.0405              # wrist ring: distance from the wrist, inner radius (src/suit-arm.js uses the same)
WHITE, WHITE2 = np.array((0.400, 0.404, 0.396), F), np.array((0.445, 0.449, 0.441), F)
BAR = np.array((0.215, 0.222, 0.228), F)      # the bar across the palm that keeps the pressurised glove from ballooning
RUBBER, STRAP_C, MINT = np.array((0.205, 0.222, 0.232), F), np.array((0.300, 0.312, 0.318), F), np.array((0.135, 0.500, 0.420), F)
DUST, THREAD = np.array((0.155, 0.150, 0.143), F), np.array((0.420, 0.425, 0.420), F)


def png(name, a):
    a = (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8); h, w = a.shape[:2]; raw = np.concatenate([np.zeros((h, 1), np.uint8), a.reshape(h, -1)], 1).tobytes()
    def ch(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    with open(os.path.join(BUILD, name + '.png'), 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 6)) + ch(b'IEND', b''))
    log('image', name, w, h)


def area_normals(P, T, spare):
    n = np.zeros((len(P), 3)); f = np.cross((P[T[:, 1]] - P[T[:, 0]]).astype(np.float64), P[T[:, 2]] - P[T[:, 0]])
    for k in range(3):
        np.add.at(n, T[:, k], f)
    l = np.linalg.norm(n, axis=1, keepdims=True); n = np.where(l > 1e-7, n / np.maximum(l, 1e-12), spare); n = np.where((n * spare).sum(1, keepdims=True) < 0.2, spare, n)
    return n.astype(F)


# ================================================================== glove
TOT = np.array([sum(FR[n][k][4] for k in range(3)) for n in list(NAMES) + ['thumb']], F)
J1 = np.array([FR[n][0][4] for n in list(NAMES) + ['thumb']], F); J2 = np.array([FR[n][0][4] + FR[n][1][4] for n in list(NAMES) + ['thumb']], F)
_my = np.array([MCP[n][1] for n in ('pinky', 'ring', 'middle', 'index')]); _mz = np.array([MCP[n][2] for n in ('pinky', 'ring', 'middle', 'index')])


def palm_lines(P):
    """distance to the nearest flexion line of the palm: the silicone is left open there"""
    y, z = P[:, 1], P[:, 2]
    w = 0.0006 * np.sin(y * 260)
    a = np.abs(z + 0.0725 - 0.16 * (y + 0.01) - 5.5 * (y + 0.006) ** 2 + w); b = np.abs(z + 0.0545 + 0.24 * (y - 0.02) + w)
    c = np.abs(np.hypot(y - 0.0400, (z + 0.0200) * 0.92) - 0.0385 + w); d = np.abs(y + 0.006 + 0.10 * (z + 0.03)) + np.maximum(0, -(z + 0.050)) * 9
    return np.minimum(np.minimum(a, b), np.minimum(c, d))


def suit_fields(P):
    C = pattern(P, digits(P)); o = C['own']; dg = o < 5; q = np.minimum(o, 4); u = C['u']
    a1, a2 = np.abs(u - J1[q]) - 0.0024, np.abs(u - J2[q]) - 0.0021
    cap = u - (TOT[q] - np.where(o == 4, 0.0200, 0.0182))      # silicone over the whole last joint
    f = np.minimum(np.minimum(C['lea'] - 0.0026, a1), a2); f = np.maximum(f, np.minimum(cap, a2))
    h = np.minimum(np.minimum(C['lea'] - 0.0060, palm_lines(P) - 0.0017), -C['t'] - 0.0070)
    C['pad'] = np.where(dg, f, h); C['cap'] = np.where(dg, cap, -0.05)
    C['strap'] = np.where(o == 5, np.minimum(0.0085 - np.abs(-P[:, 2] - 0.0500 - 0.10 * P[:, 1]), -C['lea'] - 0.0040), -0.02)
    C['bar'] = np.where(o == 5, np.minimum(0.0043 - np.abs(-P[:, 2] - 0.0600 + 0.06 * P[:, 1]), C['lea'] - 0.0030), -0.02)
    C['mcp'] = np.where(o == 5, -P[:, 2] + np.interp(P[:, 1], _my, _mz), -0.05)              # > 0 beyond the row of knuckles
    return C


def pleats(P, C):
    """0..1 profile of the bellows: over the finger joints, across the knuckles, round the wrist"""
    o = C['own']; dg = o < 5; q = np.minimum(o, 4); u, phi, t = C['u'], np.abs(C['phi']), C['t']
    back = smoothstep(1.75, 1.20, phi) * dg; r = np.zeros(len(P), F)
    for J, w in ((J1, 0.0105), (J2, 0.0078)):
        a = u - J[q]; r = np.maximum(r, back * (0.5 + 0.5 * np.cos(2 * math.pi * a / 0.0052)) ** 0.8 * np.exp(-(a / w) ** 4))
    a = C['mcp'] + 0.0045; r = np.maximum(r, (o == 5) * smoothstep(-0.001, -0.007, C['lea']) * (0.5 + 0.5 * np.cos(2 * math.pi * a / 0.0056)) ** 0.8 * np.exp(-(a / 0.0095) ** 4))
    return np.maximum(r, (o == 5) * (0.5 + 0.5 * np.cos(2 * math.pi * (t - 0.004) / 0.0112)) ** 0.8 * smoothstep(-0.014, -0.004, t) * smoothstep(0.044, 0.036, t))


def suit_height(P, C):
    """relief (m) finer than the mesh"""
    pad = C['pad']; on = smoothstep(-0.0002, 0.0009, pad); u, v = C['u'], C['v']; cap = C['cap'] > -0.0005
    # silicone: moulded pads with small raised pips, the finger ends with fine cross ribs
    gx, gy = u / 0.00235, v / 0.00235; gx2 = gx + 0.5 * (np.floor(gy) % 2); pip = smoothstep(0.42, 0.22, np.hypot(gx2 % 1 - 0.5, gy % 1 - 0.5))
    rib = 0.5 + 0.5 * np.cos(2 * math.pi * u / 0.0025); inside = smoothstep(0.0012, 0.0022, pad)
    pal = np.abs(C['phi']) > 1.5
    rub = 0.00062 * on + inside * np.where(cap & (C['own'] < 5), 0.00012 * rib * pal, 0.00016 * pip)
    # fabric: a coarse basket weave with a heavier thread every few millimetres, pulled into small wrinkles
    a, b = u, v; wv = 0.000070 * (np.sin(2 * math.pi * a / 0.0024) * np.sin(2 * math.pi * b / 0.0024)); ga = np.abs((a / 0.0056) % 1 - 0.5) * 0.0056; gb = np.abs((b / 0.0056) % 1 - 0.5) * 0.0056
    wv = wv + 0.000055 * np.exp(-(np.minimum(0.0028 - ga, 0.0028 - gb) / 0.00032) ** 2) + 0.000016 * np.clip(scan('Fabric066', 'disp', a, b, 0.1075), -2.5, 2.5)
    wr = 1 - np.abs(2 * fbm(P * np.array([1, 1, 0.6], F), 1 / 0.0085, 3, 61) - 1); wv = wv + 0.00042 * (wr - 0.7) * smoothstep(0.5, 0.0, on)
    h = wv * (1 - on) + rub
    h = h + 0.00115 * pleats(P, C) * (0.75 + 0.5 * noise3(P, 1 / 0.011, 91)) * (1 - on)
    # seams between back and palm pieces: a groove with stitches on both sides
    s = np.where(C['cap'] > -0.003, 0.02, C['seam']); h = h - 0.00040 * np.exp(-(s / 0.00055) ** 2) * (1 - on) + stitch(np.abs(s - 0.0018), C['st'], 0.0030, 0.00042) * 0.00024 * (1 - on)
    # strap across the back of the hand
    k = smoothstep(0.0, 0.0007, C['strap']); y = P[:, 1]; web = 0.00012 * np.abs(np.sin(math.pi * C['strap'] / 0.0026)) + 0.00005 * np.sin(2 * math.pi * y / 0.0024)
    h = h * (1 - k) + k * (0.0011 + web + stitch(np.abs(C['strap'] - 0.0022), y, 0.0030, 0.00042) * 0.00024)
    b = smoothstep(0.0, 0.0008, C['bar'])      # palm bar: a flat strip with rolled edges and a rivet at every end
    return h * (1 - b) + b * (0.0017 + 0.0004 * smoothstep(0.0016, 0.0004, C['bar']) + 0.0006 * smoothstep(0.0024, 0.0016, np.hypot(np.abs(P[:, 1] - 0.004) - 0.026, P[:, 2] + 0.0600 - 0.06 * P[:, 1])))


def suit_paint(P, C, h, ao):
    pad = C['pad']; on = smoothstep(-0.0001, 0.0005, pad)[:, None]; big = fbm(P, 1 / 0.026, 4, 3); mid = fbm(P, 1 / 0.0065, 4, 17); fine = fbm(P, 1 / 0.0010, 3, 29); o = C['own']
    fab = WHITE[None] * (0.88 + 0.20 * big + 0.10 * (fine - 0.5))[:, None] * (0.55 + 0.45 * scan('Fabric066', 'lum', C['u'], C['v'], 0.1075))[:, None]
    rub = RUBBER[None] * (0.86 + 0.22 * mid + 0.16 * (fine - 0.5))[:, None]
    col = fab * (1 - on) + rub * on; ro = 0.93 * (1 - on[:, 0]) + (0.60 + 0.12 * mid) * on[:, 0]
    k = smoothstep(-0.0001, 0.0004, C['strap'])[:, None]; col = col * (1 - k) + STRAP_C[None] * (0.82 + 0.3 * fine)[:, None] * k
    s = np.where(C['cap'] > -0.003, 0.02, C['seam']); st = stitch(np.abs(s - 0.0018), C['st'], 0.0030, 0.00040) * (1 - on[:, 0]) * (1 - k[:, 0]) + stitch(np.abs(C['strap'] - 0.0022), P[:, 1], 0.0030, 0.00040) * k[:, 0]
    st = np.clip(st, 0, 1)[:, None] * 0.85; col = col * (1 - st) + THREAD[None] * st
    b = smoothstep(-0.0001, 0.0004, C['bar'])[:, None]; col = col * (1 - b) + BAR[None] * (0.80 + 0.35 * mid)[:, None] * b; ro = ro * (1 - b[:, 0]) + 0.46 * b[:, 0]
    fl = pleats(P, C) * (pad < 0); col = col * (1 - 0.34 * np.clip(1 - fl, 0, 1) * smoothstep(0.02, 0.20, fl))[:, None]      # the bottoms of the folds
    # moon dust: ground into the finger ends and the palm, sitting in every fold, thin over the rest
    tip = (o < 5) * smoothstep(-0.030, 0.006, C['u'] - TOT[np.minimum(o, 4)]); pl = pleats(P, C) * (pad < 0)
    d = 0.15 + 0.46 * tip + 0.30 * smoothstep(-0.004, 0.010, C['lea']) + 0.55 * np.clip(1 - ao, 0, 1) + 0.05 * (1 - pl) * (pl > 0.02); d = np.clip(d * (0.45 + 1.15 * smoothstep(0.30, 0.75, 0.6 * big + 0.5 * mid)), 0, 0.80)[:, None]
    d = np.where(on > 0.5, d * 0.62, d)
    col = col * (1 - d) + DUST[None] * d; ro = ro * (1 - 0.6 * d[:, 0]) + 0.97 * 0.6 * d[:, 0]
    rubd = smoothstep(0.45, 0.70, mid) * smoothstep(0.00045, 0.00075, h) * on[:, 0]; col = col * (1 - 0.35 * rubd[:, None]) + np.array((0.33, 0.35, 0.36), F)[None] * (0.35 * rubd)[:, None]     # pips rubbed pale
    return col, np.clip(ro, 0.3, 1)


def glove_mesh():
    d = np.load(os.path.join(BUILD, 'low.npz')); P0, T = d['V'], d['T']; uv = np.load(os.path.join(BUILD, 'uv.npz'))['uv']
    bare = lambda Q: bare_sdf(Q)[0]
    P1 = P0.copy()
    for _ in range(3):
        P1, _n = project(P1, 3, bare)                                                     # knuckle guards and straps of the work glove melt away
    P1, n0 = project(P1, 2, bare); W = hand.smooth_weights(hand.weights(P0), T, 3); P2 = hand.slim_fingers(P1, W); N = area_normals(P2, T, n0)
    C = suit_fields(P1); o = C['own']; dg = o < 5; q = np.minimum(o, 4); c = np.cos(C['phi'])
    wf = smoothstep(-0.55, 0.45, c) * (1 - 0.55 * smoothstep(TOT[q] - 0.012, TOT[q] + 0.003, C['u'])); wh = smoothstep(0.004, -0.012, C['lea'])
    pl = pleats(P1, C); capped = smoothstep(-0.0010, 0.0010, C['cap'])
    h = np.where(dg, wf * (0.0029 + 0.0011 * pl + 0.0006 * capped), wh * (0.0036 + 0.0012 * pl))
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); deg = np.maximum(np.bincount(e[:, 0], minlength=len(P1)), 1)
    for _ in range(2):
        s = np.zeros(len(P1)); np.add.at(s, e[:, 0], h[e[:, 1]]); h = 0.5 * h + 0.5 * s / deg
    P3 = P2.astype(np.float64) + N * h[:, None]
    # the wrist opens into the round ring: a pleated bell, over the back of the hand first
    r = P3 - WRIST; t = r @ FORE; ax = np.outer(t, FORE); r = r - ax; R = np.linalg.norm(r, axis=1); k = smoothstep(-0.012, 0.030, t); k = k * k * (3 - 2 * k) * 0.5 + k * 0.5
    R2 = RING_R - 0.0012 + 0.0016 * pl * smoothstep(0.046, 0.034, t); P3 = WRIST + ax + r / np.maximum(R, 1e-6)[:, None] * (R + (np.maximum(R2, R * 0.96) - R) * k)[:, None]
    P3 = P3.astype(F); return P1, P3, T, uv, W, area_normals(P3, T, N)


def glove_tex(S=1024):
    t0 = time.time(); P1, P, T, uv, W, N = glove_mesh(); y, x, tri, b = raster(uv, S); log('texels', len(y), f'{time.time() - t0:.0f}s')
    alb = np.zeros((S, S, 3), F); nor = np.zeros((S, S, 3), F); nor[..., 2] = 1; orm = np.ones((S, S, 3), F); orm[..., 2] = 0; cov = np.zeros((S, S), bool); CH = 260000; bare = lambda Q: bare_sdf(Q)[0]
    for i in range(0, len(y), CH):
        s = slice(i, i + CH); tr = tri[s]; bb = b[s]; q = np.einsum('ij,ijk->ik', bb, P1[T[tr]]).astype(F); n0 = np.einsum('ij,ijk->ik', bb, N[T[tr]]); n0 = (n0 / np.linalg.norm(n0, axis=1, keepdims=True)).astype(F)
        q, n = project(q, 3, bare); C = suit_fields(q); h = suit_height(q, C); ao = np.ones(len(q), F)
        for e, k in ((0.0016, 0.30), (0.0040, 0.34), (0.0085, 0.22)):
            ao -= k * np.clip((e - bare(q + n * e)) / e, 0, 1)
        a = np.cross(n0, np.where(np.abs(n0[:, :1]) > 0.8, V(0, 1, 0)[None], V(1, 0, 0)[None])); a /= np.linalg.norm(a, axis=1, keepdims=True); bt = np.cross(n0, a); eps = 0.00016; g = np.zeros_like(n0)
        for axv in (a, bt):
            hp = [suit_height(p, suit_fields(p)) for p in ((q + axv * (eps * sg)).astype(F) for sg in (1, -1))]; g += axv * ((hp[0] - hp[1]) / (2 * eps))[:, None]
        nn = n0 - np.clip(g, -1.3, 1.3); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        pl = pleats(q, C); ao = np.clip(ao, 0, 1) * (1 - 0.42 * np.exp(-(np.where(C['cap'] > -0.003, 0.02, C['seam']) / 0.0008) ** 2) * (C['pad'] < 0)) * (1 - 0.30 * np.exp(-((C['pad'] + 0.0004) / 0.0009) ** 2)) * (1 - 0.30 * np.exp(-((C['strap'] + 0.0006) / 0.0010) ** 2))
        near = (np.exp(-((C['u'] - J1[np.minimum(C['own'], 4)]) / 0.010) ** 4) + np.exp(-((C['u'] - J2[np.minimum(C['own'], 4)]) / 0.0075) ** 4)) * (C['own'] < 5) * (np.abs(C['phi']) < 1.6) + (C['own'] == 5) * (np.exp(-((C['mcp'] + 0.0045) / 0.009) ** 4) * (C['lea'] < -0.003) + (C['t'] > -0.012))
        ao = ao * (1 - 0.20 * np.clip(near, 0, 1) * (1 - pl) ** 2 * (C['pad'] < 0))
        col, ro = suit_paint(q, C, h, ao); yy, xx = y[s], x[s]; alb[yy, xx] = col * (0.50 + 0.50 * ao)[:, None]; nor[yy, xx] = to_tangent(nn.astype(F), n0, P, T, uv, tr); orm[yy, xx] = np.stack([ao, ro, np.zeros_like(ao)], 1); cov[yy, xx] = True
        log(f'glove {min(i + CH, len(y)) / len(y) * 100:.0f}%  {time.time() - t0:.0f}s')
    alb = dilate(alb, cov.copy()); nor = dilate(nor, cov.copy()); orm = dilate(orm, cov.copy()); alb[alb.sum(-1) == 0] = 0.30
    png('suit_glove_color', srgb(alb)); png('suit_glove_normal', nor / np.maximum(np.linalg.norm(nor, axis=-1, keepdims=True), 1e-6) * 0.5 + 0.5); png('suit_glove_orm', orm.reshape(S // 2, 2, S // 2, 2, 3).mean((1, 3)))


# ================================================================== sleeve
T0, T1 = 0.0600, 0.5600; BAND = (0.1700, 0.1940)
CIRC = 0.32


def base_r(t):
    return np.interp(t, [T0, 0.066, 0.078, 0.110, 0.180, 0.285, 0.400, 0.570], [0.0405, 0.0428, 0.0462, 0.0505, 0.0555, 0.0595, 0.0640, 0.0680])


def rolls(u, t):
    """soft goods under pressure: 0..1 height of the rolls"""
    a = 2 * math.pi * u; w = 0.20 * np.sin(a + 0.7) + 0.10 * np.sin(2 * a + 2.0 + 9 * t); f = lambda p, k: np.abs(np.sin(math.pi * p)) ** k
    m1 = smoothstep(0.064, 0.070, t) * smoothstep(0.106, 0.098, t); m2 = smoothstep(0.205, 0.235, t) * smoothstep(0.375, 0.340, t)
    return m1, f((t - 0.066) / 0.0135 + 0.35 * w, 0.62), m2, f((t - 0.012) / 0.0245 + 0.5 * w, 0.58)


def sleeve_pt(u, t):
    a = 2 * math.pi * u; m1, r1, m2, r2 = rolls(u, t); q = np.stack([np.cos(a) * 0.05, np.sin(a) * 0.05, t], -1).astype(F)
    lo = fbm(q, 1 / 0.060, 2, 71) - 0.5; free = smoothstep(0.070, 0.120, t)
    s = np.minimum(np.abs(((u - 0.25 + 0.5) % 1) - 0.5), np.abs(((u - 0.75 + 0.5) % 1) - 0.5)) * CIRC            # two long seams hold the tube in: it bulges between them
    r = base_r(t) + 0.0030 * m1 * (r1 - 0.45) + 0.0070 * m2 * (r2 - 0.5) + 0.0050 * lo * free - 0.0016 * np.exp(-(s / 0.010) ** 2) * free
    # crumples: long soft creases running round on a slant, only where the cloth is slack
    cr = 1 - np.abs(2 * fbm(q * np.array([1.0, 1.0, 2.2], F), 1 / 0.036, 2, 83) - 1); r = r + 0.0026 * (cr - 0.72) * free * (1 - 0.6 * m2)
    b = smoothstep(BAND[0] - 0.0004, BAND[0] + 0.0006, t) * smoothstep(BAND[1] + 0.0004, BAND[1] - 0.0006, t); r = r + 0.0010 * b
    r = r + 0.0012 * smoothstep(0.0665, 0.0650, t)                                                              # bound hem that is clamped under the ring
    return WRIST + np.multiply.outer(t, FORE) + (np.cos(a) * r)[..., None] * UP + (np.sin(a) * r)[..., None] * SIDE


def sleeve_mesh():
    nu = 48; tr = np.concatenate([[T0, 0.0640, 0.0668], np.linspace(0.070, 0.106, 15), np.linspace(0.113, 0.163, 8), [BAND[0] - 0.0006, BAND[0] + 0.0008, sum(BAND) / 2, BAND[1] - 0.0008, BAND[1] + 0.0006], np.linspace(0.200, 0.375, 44), np.linspace(0.392, T1, 10)])
    uu = np.linspace(0, 1, nu + 1); U, TT = np.meshgrid(uu, tr); P = sleeve_pt(U.ravel(), TT.ravel()); n = nu + 1; T = []
    for j in range(len(tr) - 1):
        for i in range(nu):
            a, b, c, e = j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i; T += [(a, b, c), (a, c, e)]
    T = np.array(T); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); ctr = (P[T[:, 0]] + P[T[:, 1]] + P[T[:, 2]]) / 3 - WRIST; ctr = ctr - np.outer(ctr @ FORE, FORE)
    if np.einsum('ij,ij->i', fn, ctr).mean() < 0:
        T = T[:, ::-1]; fn = -fn
    N = np.zeros_like(P)
    for k in range(3):
        np.add.at(N, T[:, k], fn)
    N = N.reshape(-1, n, 3); s = N[:, 0] + N[:, -1]; N[:, 0] = s; N[:, -1] = s; N = N.reshape(-1, 3); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    gs, gi = [T0, 0.24, T1], [0.0, 0.60, 1.0]; uv = np.stack([U.ravel(), np.interp(TT.ravel(), gs, gi)], 1).astype(F)
    J = np.zeros((len(P), 4), np.uint8); W = np.zeros((len(P), 4), np.uint8); J[:, 0] = BONES.index('forearm'); wu = np.round(255 * smoothstep(ELBOW - 0.060, ELBOW + 0.060, TT.ravel())).astype(int)
    J[:, 1] = np.where(wu > 0, BONES.index('upper'), 0); W[:, 1] = wu; W[:, 0] = 255 - wu
    return P.astype(F), N.astype(F), uv, J, W, T.astype(np.int32), tr, (gs, gi)


def sleeve_tex(S=1024):
    t0 = time.time(); P, N, uv, J, W, T, tr, (gs, gi) = sleeve_mesh(); nu = 48; uvtri = uv[T]; y, x = np.meshgrid(np.arange(S), np.arange(S), indexing='ij'); u = ((x.ravel() + 0.5) / S).astype(np.float64); t = np.interp((y.ravel() + 0.5) / S, gi, gs)
    alb = np.zeros((S * S, 3), F); nor = np.zeros((S * S, 3), F); orm = np.ones((S * S, 3), F)
    def fine(A, L):
        h = 0.000060 * (np.sin(2 * math.pi * A / 0.00150) * np.sin(2 * math.pi * L / 0.00150)) + 0.000030 * np.clip(scan('Fabric066', 'disp', A, L, 0.1075), -2.5, 2.5); ga = np.abs((A / 0.0064) % 1 - 0.5) * 0.0064; gl = np.abs((L / 0.0064) % 1 - 0.5) * 0.0064
        h = h + 0.000080 * np.exp(-(np.minimum(0.0032 - ga, 0.0032 - gl) / 0.00040) ** 2); U = A / CIRC
        for c in (0.25, 0.75):
            s = np.abs(((U - c + 0.5) % 1) - 0.5) * CIRC; h = h - 0.00045 * np.exp(-(s / 0.0008) ** 2) + stitch(np.abs(s - 0.0030), L, 0.0036, 0.0005) * 0.00030 + 0.00040 * np.sin(2 * math.pi * L / 0.013 + 2 * np.sin(L * 70)) * np.exp(-((s - 0.009) / 0.005) ** 2)
        for r0 in (BAND[0] + 0.0028, BAND[1] - 0.0028):
            e = np.abs(L - r0); h = h + stitch(e, A, 0.0036, 0.0005) * 0.00030 - 0.00014 * np.exp(-(e / 0.0010) ** 2)
        return h
    for i in range(0, S * S, 262144):
        s = slice(i, i + 262144); a, L = u[s], t[s]; eu, et = 0.6 / S, 0.00035; p = sleeve_pt(a, L); du = sleeve_pt(a + eu, L) - sleeve_pt(a - eu, L); dv = sleeve_pt(a, L + et) - sleeve_pt(a, L - et)
        n = np.cross(du, dv); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); out = p - WRIST; out = out - np.outer(out @ FORE, FORE); n = np.where(np.einsum('ij,ij->i', n, out)[:, None] < 0, -n, n)
        ci = np.minimum((a * nu).astype(int), nu - 1); rj = np.clip(np.searchsorted(tr, L, 'right') - 1, 0, len(tr) - 2); fx = a * nu - ci; vi, v0, v1 = np.interp(L, gs, gi), np.interp(tr[rj], gs, gi), np.interp(tr[rj + 1], gs, gi); fy = np.clip((vi - v0) / (v1 - v0), 0, 1); up = fx < fy; trr = rj * nu * 2 + ci * 2 + up; m = nu + 1
        A, B, Cc, E = rj * m + ci, rj * m + ci + 1, (rj + 1) * m + ci + 1, (rj + 1) * m + ci
        n0 = np.where(up[:, None], N[A] * (1 - fy)[:, None] + N[Cc] * fx[:, None] + N[E] * (fy - fx)[:, None], N[A] * (1 - fx)[:, None] + N[B] * (fx - fy)[:, None] + N[Cc] * fy[:, None]); n0 /= np.linalg.norm(n0, axis=1, keepdims=True)
        arc = a * CIRC; hf = fine(arc, L); e = 0.00022; gu = (fine(arc + e, L) - fine(arc - e, L)) / (2 * e); gv = (fine(arc, L + e) - fine(arc, L - e)) / (2 * e)
        tu = du / np.maximum(np.linalg.norm(du, axis=1, keepdims=True), 1e-9); tv = dv / np.maximum(np.linalg.norm(dv, axis=1, keepdims=True), 1e-9); nn = n - tu * np.clip(gu, -1, 1)[:, None] - tv * np.clip(gv, -1, 1)[:, None]; nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        nt = to_tangent(nn.astype(F), n0.astype(F), P, T, uvtri, trr)
        r = np.linalg.norm(out, axis=1); rb = 0
        for db in (-0.020, -0.010, 0.010, 0.020):
            q = sleeve_pt(a, np.clip(L + db, T0, T1)) - WRIST; rb = rb + np.linalg.norm(q - np.outer(q @ FORE, FORE), axis=1) / 4
        cav = rb - r; ao = 1 - 0.72 * smoothstep(0.0002, 0.0042, cav); ao = ao * (1 - 0.45 * np.exp(-((L - 0.0610) / 0.0040) ** 2)); ridge = smoothstep(0.0004, 0.0030, -cav)
        for c in (0.25, 0.75):
            sd = np.abs(((a - c + 0.5) % 1) - 0.5) * CIRC; ao = ao * (1 - 0.35 * np.exp(-(sd / 0.0012) ** 2))
        band = (L > BAND[0]) & (L < BAND[1]); eb = np.minimum(np.abs(L - BAND[0]), np.abs(L - BAND[1])); ao = ao * (1 - 0.35 * np.exp(-(eb / 0.0011) ** 2) * ~band)
        pf = p.astype(F); big = fbm(pf, 1 / 0.050, 4, 41); mid = fbm(pf, 1 / 0.011, 4, 43); fn = fbm(pf, 1 / 0.0017, 2, 47); lum = 0.55 + 0.45 * scan('Fabric066', 'lum', arc, L, 0.1075)
        col = np.where(band[:, None], MINT[None], WHITE2[None]) * ((0.86 + 0.20 * big + 0.08 * (fn - 0.5)) * lum)[:, None]
        st = np.maximum.reduce([stitch(np.abs(np.abs(((a - c + 0.5) % 1) - 0.5) * CIRC - 0.0030), L, 0.0036, 0.00046) * ~band for c in (0.25, 0.75)] + [stitch(np.abs(L - r0), arc, 0.0036, 0.00046) for r0 in (BAND[0] + 0.0028, BAND[1] - 0.0028)])[:, None] * 0.8
        col = col * (1 - st) + THREAD[None] * st
        d = 0.06 + 0.42 * (1 - ao) + 0.24 * smoothstep(0.16, 0.06, L) * smoothstep(0.35, 0.70, mid * 0.5 + big * 0.6) + 0.30 * smoothstep(0.52, 0.80, big * 0.7 + mid * 0.4); d = np.clip(d * (1 - 0.35 * ridge), 0, 0.65)[:, None]
        col = col * (1 - d) + DUST[None] * d; hem = L < 0.0650; col = np.where(hem[:, None], np.array((0.055, 0.058, 0.062), F)[None], col)
        alb[s] = col * (0.52 + 0.48 * ao)[:, None]; nor[s] = nt; orm[s] = np.stack([ao, np.clip(0.93 - 0.05 * ridge + 0.04 * (fn - 0.5), 0.5, 1), np.zeros_like(ao)], 1)
    log(f'sleeve {time.time() - t0:.0f}s'); png('suit_sleeve_color', srgb(alb).reshape(S, S, 3)); png('suit_sleeve_normal', nor.reshape(S, S, 3) * 0.5 + 0.5); png('suit_sleeve_orm', orm.reshape(S // 2, 2, S // 2, 2, 3).mean((1, 3)))


def geo():
    P1, P, T, uv, W, N = glove_mesh(); P2, N2, uv2, W2, T2 = split_uv(P, N, W, T, uv); J, w = top4(W2); sP, sN, sU, sJ, sW, sT, *_ = sleeve_mesh()
    hand.write_glb(os.path.join(OUT, 'suit.glb'), [dict(name='glove', material='glove', P=P2, N=N2, uv=uv2, J=J, W=w, T=T2), dict(name='sleeve', material='sleeve', P=sP, N=sN, uv=sU, J=sJ, W=sW, T=sT)], hand.SK)
    b = P[(np.abs(P[:, 1]) < 0.004) & (np.abs(P[:, 2] + 0.050) < 0.004)]; log('back of the hand under the buckle x =', round(float(b[:, 0].max()), 4)); log('sleeve', len(sP), 'verts', len(sT), 'tris', 'glove', len(P2), len(T2))


if __name__ == '__main__':
    todo = [a for a in sys.argv[1:] if a in ('geo', 'glove', 'sleeve')] or ['geo', 'glove', 'sleeve']; S = int(os.environ.get('GZ_TEX', 1024))
    if 'geo' in todo: geo()
    if 'glove' in todo: glove_tex(S)
    if 'sleeve' in todo: sleeve_tex(S)
