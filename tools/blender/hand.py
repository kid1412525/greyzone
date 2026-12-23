"""First-person arm (gloved hand + sleeve), Blender 5.x headless:
    Blender -b --factory-startup --python tools/blender/hand.py -- [stage ...]
Stages (default: all): mesh uv tex sleeve glb
Writes public/models/arms/arm.glb (one skinned RIGHT arm; the game mirrors it for the left) and
public/models/arms/{glove,sleeve}_{color,normal,orm}.webp.

The shape is the signed distance function in hand_sdf.py, so nothing here is sculpted by hand:
  mesh    dual contouring of the SDF (OpenVDB) → decimated game mesh (~15 k triangles) → skin weights from the skeleton
  uv      charts: back + palm side of every digit, back of the hand, palm, cuff
  tex     every texel is projected back onto the SDF: exact normals (seams, blocks, folds), cavity / edge masks, and the
          materials (knit back, leather palm, moulded rubber guard, webbing strap) painted from the hand's own coordinates
  sleeve  jacket sleeve: a cloth tube pushed up the arm (cloth simulation), unwrapped along its length, bends at the elbow
  glb     hand-written GLB: 18 bones, quantised attributes, no embedded images
Intermediate results are cached in tools/blender/_build/arm (git-ignored).
"""
import sys, os, math, time, json, struct
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import importlib
import numpy as np
import bpy
import hand_sdf
importlib.reload(hand_sdf)
from hand_sdf import (F, V, nrm, rot_axis, FR, NAMES, MCP, CARP, WRIST, FORE, DORSAL, RADS, ELBOW_L, BLOCKS, STRAP_T, STRAP_W,
                      full_sdf, bare_sdf, finger_sdf, palm_sdf, strap_coords, smoothstep, box2)
import openvdb as vdb

OUT = os.environ.get('GZ_ARM_OUT') or os.path.join(HERE, '..', '..', 'public', 'models', 'arms')
BUILD = os.environ.get('GZ_ARM_BUILD') or os.path.join(HERE, '_build', 'arm')
os.makedirs(BUILD, exist_ok=True)
LO, HI = (-0.085, -0.075, -0.215), (0.045, 0.105, 0.066)
BONES = ['forearm', 'hand'] + [f'{d}{k}' for d in ('thumb', 'index', 'middle', 'ring', 'pinky') for k in (1, 2, 3)] + ['upper']
ELBOW = 0.285          # wrist → elbow (m); src/arm-rig.js LOWER


def log(*a):
    print('[arm]', *a, flush=True)


# ------------------------------------------------------------------ skeleton
def bones():
    """name -> (parent, origin, 3x3 rest axes as columns: x = side (flexion axis), y = dorsal, z = back along the bone)."""
    out = {}
    side = nrm(np.cross(FORE, DORSAL)); up = nrm(np.cross(side, FORE))
    out['forearm'] = ('hand', WRIST, np.stack([-side, up, FORE], 1))
    out['upper'] = ('forearm', (WRIST + FORE * ELBOW).astype(F), np.stack([-side, up, FORE], 1))
    out['hand'] = (None, WRIST, np.stack([V(0, 1, 0), V(1, 0, 0), V(0, 0, 1)], 1) * V(1, 1, 1))
    for d in ('thumb', 'index', 'middle', 'ring', 'pinky'):
        par = 'hand'
        for k, (o, dr, n, s, L) in enumerate(FR[d]):
            z = -dr; y = n; x = np.cross(y, z)
            out[f'{d}{k + 1}'] = (par, o, np.stack([x, y, z], 1))
            par = f'{d}{k + 1}'
    # right-handed frames only
    for n, (p, o, R) in out.items():
        if np.linalg.det(R) < 0:
            R = R.copy(); R[:, 0] *= -1; out[n] = (p, o, R)
    return out


SK = bones()


# ------------------------------------------------------------------ mesh
def mesh_sdf(fn, lo, hi, h, B=16):
    n = np.ceil((np.array(hi) - np.array(lo)) / h).astype(int) + 1
    n = ((n + B - 1) // B) * B; nb = n // B; lo = np.array(lo, F)
    ii = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing='ij'), -1).reshape(-1, 3)
    c = lo + (ii * B + (B - 1) / 2) * h
    dc = np.concatenate([fn(c[i:i + 200000].astype(F)) for i in range(0, len(c), 200000)])
    act = np.abs(dc) < math.sqrt(3) * B * h / 2 * 1.25 + 0.003
    full = np.empty(n, F); bg = 3 * h
    sg = np.where(dc < 0, -bg, bg).astype(F)
    off = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    for k in np.nonzero(~act)[0]:
        a, b, e = ii[k] * B; full[a:a + B, b:b + B, e:e + B] = sg[k]
    idx = np.nonzero(act)[0]
    for i in range(0, len(idx), 160):
        ks = idx[i:i + 160]
        P = (lo + (ii[ks][:, None, :] * B + off[None]) * h).reshape(-1, 3).astype(F)
        v = np.clip(fn(P), -bg, bg).reshape(-1, B, B, B)
        for k, vv in zip(ks, v):
            a, b, e = ii[k] * B; full[a:a + B, b:b + B, e:e + B] = vv
    g = vdb.FloatGrid(background=bg); g.copyFromArray(full); del full
    pts, quads = g.convertToQuads(isovalue=0.0)
    return (pts * h + lo).astype(F), quads.astype(np.int32)


def bl_mesh(name, P, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).tolist(), [], [list(map(int, f)) for f in faces]); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob


def ob_tris(ob):
    me = ob.data; me.calc_loop_triangles()
    v = np.empty(len(me.vertices) * 3, np.float64); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t)
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype(F), t.reshape(-1, 3)


def project(P, it=3, fn=None):
    """Newton steps onto the zero surface; returns points and unit normals."""
    fn = fn or full_sdf
    e = 0.00025
    K = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], F)
    for k in range(it):
        g = np.zeros_like(P)
        for q in K:
            g += q[None] * fn(P + q[None] * e)[:, None]
        n = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
        if k < it - 1:
            P = P - n * np.clip(fn(P), -0.0012, 0.0012)[:, None]
    return P, n


def stage_mesh(h=0.00075, tris=15500):
    t0 = time.time()
    P, Q = mesh_sdf(full_sdf, LO, HI, h)
    log('surface', len(P), 'verts', len(Q), 'quads', f'{time.time() - t0:.0f}s')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ob = bl_mesh('glove', P, Q[:, ::-1])
    # keep the joints, webs and blocks dense, thin out the cuff
    vg = ob.vertex_groups.new(name='keep')
    t, *_ = strap_coords(P)
    jd = np.full(len(P), 1.0)
    for d in FR:
        for k, (o, dr, n, s, L) in enumerate(FR[d]):
            jd = np.minimum(jd, np.linalg.norm(P - o, axis=1))
    w = 0.35 + 0.65 * np.clip(1 - (jd - 0.010) / 0.012, 0, 1); w = np.where(t > 0.006, 0.12, w)
    for lv in np.unique(np.round(w, 1)):
        ids = np.nonzero(np.round(w, 1) == lv)[0]; vg.add(ids.tolist(), float(lv), 'REPLACE')
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / (len(Q) * 2); m.vertex_group = 'keep'; m.vertex_group_factor = 0.6; m.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.data = me
    V0, T = ob_tris(ob)
    V0, _ = project(V0, 2)
    # drop the closed end inside the sleeve
    t, *_ = strap_coords(V0); keep = ~(t[T] > 0.0505).all(1); T = T[keep]
    use = np.unique(T); re = np.full(len(V0), -1); re[use] = np.arange(len(use)); V0 = V0[use]; T = re[T]
    # outward orientation
    a, b, c = V0[T[:, 0]], V0[T[:, 1]], V0[T[:, 2]]
    fn = np.cross(b - a, c - a); _, n = project(((a + b + c) / 3).astype(F), 1)
    if (np.einsum('ij,ij->i', fn, n) < 0).mean() > 0.5:
        T = T[:, ::-1]
    np.savez(os.path.join(BUILD, 'low.npz'), V=V0.astype(F), T=T.astype(np.int32))
    log('game mesh', len(V0), 'verts', len(T), 'tris', f'{time.time() - t0:.0f}s')


# ------------------------------------------------------------------ skin weights
def weights(P):
    """(N, 17) weights from the rest skeleton."""
    W = np.zeros((len(P), len(BONES)), F); ix = {n: i for i, n in enumerate(BONES)}
    D = {n: finger_sdf(P, n) for n in list(NAMES) + ['thumb']}
    A = np.stack([D[n] for n in NAMES], 1)
    m = np.exp(-(A - A.min(1, keepdims=True)) / 0.0016); m /= m.sum(1, keepdims=True)
    dp = palm_sdf(P)
    # the thumb owns what is nearer to it than to any finger
    mine = smoothstep(0.0125, 0.0010, D['thumb'] - np.minimum(dp, D['thumb'])) / (1 + np.exp(np.clip((D['thumb'] - A.min(1)) / 0.0016, -40, 40)))

    def chain(name, first):
        """weights of the 3 bones along one digit; first = weight of the digit as a whole."""
        fr = FR[name]; R = RADS[name]; o = [first]
        for k in (1, 2):
            p0, d1, n1, s, _ = fr[k]; d0, n0 = fr[k - 1][1], fr[k - 1][2]
            ax = nrm(d0 + d1); nn = nrm(n0 + n1); q = P - p0; u = q @ ax; h = (q @ nn) / R[k]
            hw = (0.0078 if k == 1 else 0.0068) * np.interp(h, [-1.0, 1.0], [0.62, 1.12]) * (R[k] / 0.0105)
            o.append(np.clip(smoothstep(-1, 1, u / hw), 0, 1))
        a = o[0] * (1 - o[1]); b = o[0] * o[1] * (1 - o[2]); c = o[0] * o[1] * o[2]
        return a, b, c
    tot = np.zeros(len(P), F)
    for i, n in enumerate(NAMES):
        o, d, nn, s, L = FR[n][0]
        ax = nrm(d + nrm(MCP[n] - CARP[n])); q = P - o; u = q @ ax; h = np.clip((q @ nn) / RADS[n][0], -1.4, 1.4)
        # back of the knuckle rolls over a wide arc; on the palm side the fold sits further out, at the finger root
        c0 = np.interp(h, [-1.0, 1.0], [0.0050, -0.0010]); hw = np.interp(h, [-1.0, 1.0], [0.0085, 0.0115])
        a = smoothstep(-1, 1, (u - c0) / hw)
        f = m[:, i] * a * (1 - mine)
        for k, w in enumerate(chain(n, f)):
            W[:, ix[f'{n}{k + 1}']] = w
        tot += f
    o, d, nn, s, L = FR['thumb'][0]
    u = (P - o) @ d
    near = smoothstep(0.0125, 0.0010, D['thumb'] - np.minimum(dp, D['thumb']))
    ft = smoothstep(-0.004, 0.030, u) * near * (1 - np.clip(tot, 0, 1))
    for k, w in enumerate(chain('thumb', ft)):
        W[:, ix[f'thumb{k + 1}']] = w
    tot = np.clip(tot + ft, 0, 1)
    t = (P - WRIST) @ FORE
    fo = smoothstep(-0.017, 0.010, t)
    W[:, ix['forearm']] = (1 - tot) * fo; W[:, ix['hand']] = (1 - tot) * (1 - fo)
    return W / W.sum(1, keepdims=True)


def smooth_weights(W, T, it=4):
    n = len(W); e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    deg = np.bincount(e[:, 0], minlength=n)[:, None].astype(F)
    for _ in range(it):
        s = np.zeros_like(W); np.add.at(s, e[:, 0], W[e[:, 1]]); W = 0.5 * W + 0.5 * s / np.maximum(deg, 1)
    return W / W.sum(1, keepdims=True)


def top4(W):
    J = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, J, 1); w = np.where(w < 0.012, 0, w); w /= w.sum(1, keepdims=True)
    q = np.floor(w * 255).astype(int); r = 255 - q.sum(1)
    q[np.arange(len(q)), 0] += r
    J = np.where(q > 0, J, 0)
    return J.astype(np.uint8), q.astype(np.uint8)


# ------------------------------------------------------------------ UV charts
def stage_uv():
    d = np.load(os.path.join(BUILD, 'low.npz')); P, T = d['V'], d['T']
    C = P[T].mean(1)
    names = list(NAMES) + ['thumb']
    D = np.stack([finger_sdf(C, n) for n in names], 1); own = D.argmin(1); dp = palm_sdf(C)
    t, *_ = strap_coords(C)
    ch = np.full(len(T), -1)
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    for i, n in enumerate(names):
        o, dr, nn, s, L = FR[n][0]
        u = (C - o) @ dr
        start = 0.0125 if n != 'thumb' else 0.034
        sel = (own == i) & (u > start) & (D[:, i] < 0.006)
        # height above the digit's own mid plane, in the frame of the nearest phalanx
        h = np.zeros(len(C))
        for k in range(3):
            o2, d2, n2, s2, L2 = FR[n][k]; uu = (C - o2) @ d2; hh = (C - o2) @ n2
            h = np.where((uu > 0) | (k == 0), hh, h)
        ch = np.where(sel & (h > -0.0022), 2 * i, ch); ch = np.where(sel & (h <= -0.0022), 2 * i + 1, ch)
    rest = ch < 0
    cuff = rest & (t > 0.0098)
    ch = np.where(cuff, 12, ch)
    # back / palm split of the hand along its edges
    xm = np.interp(C[:, 2], [-0.095, -0.06, -0.02, 0.02], [-0.0030, -0.0040, -0.0040, -0.002])
    thumbside = (C[:, 1] > 0.028) & (C[:, 2] > -0.070)
    back = (C[:, 0] > xm) | (thumbside & (fn[:, 0] + 0.55 * fn[:, 1] > 0.10))
    ch = np.where(rest & ~cuff & back, 10, ch); ch = np.where(rest & ~cuff & ~back, 11, ch)
    # tidy: majority vote over neighbours so chart borders are smooth
    for _ in range(3):
        E = {}
        e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); fi = np.tile(np.arange(len(T)), 3)
        key = e[:, 0].astype(np.int64) * len(P) + e[:, 1]; o = np.argsort(key); key, fi = key[o], fi[o]
        same = key[1:] == key[:-1]; a, b = fi[:-1][same], fi[1:][same]
        votes = np.zeros((len(T), 13)); np.add.at(votes, (a, ch[b]), 1); np.add.at(votes, (b, ch[a]), 1); votes[np.arange(len(T)), ch] += 1.1
        ch = votes.argmax(1)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ob = bl_mesh('g', P, T); me = ob.data
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bm.verts.ensure_lookup_table()
    tv, ang, *_ = strap_coords(P)
    for e in bm.edges:
        fs = [f.index for f in e.link_faces]
        e.seam = bool(len(fs) < 2 or ch[fs[0]] != ch[fs[1]])
        if not e.seam and ch[fs[0]] == 12:      # cut the cuff open on the palm side
            a, b = e.verts[0].index, e.verts[1].index
            if abs(ang[a]) > 2.2 and abs(ang[b]) > 2.2 and ang[a] * ang[b] < 0:
                pass
    # cuff: shortest edge path along the palm side
    import heapq
    cv = {v for f in bm.faces if ch[f.index] == 12 for v in [x.index for x in f.verts]}
    st = min(cv, key=lambda i: (tv[i] - 0.0098) ** 2 * 40 + (math.pi - abs(ang[i])) ** 2 * 1e-3); en = min(cv, key=lambda i: (tv[i] - 0.0505) ** 2 * 40 + (math.pi - abs(ang[i])) ** 2 * 1e-3)
    dist = {st: 0.0}; prev = {}; hq = [(0.0, st)]
    while hq:
        d0, u = heapq.heappop(hq)
        if u == en:
            break
        for e in bm.verts[u].link_edges:
            v = e.other_vert(bm.verts[u]).index
            if v not in cv:
                continue
            nd = d0 + e.calc_length() * (1 + 6 * (math.pi - abs(ang[v])) ** 2)
            if nd < dist.get(v, 1e9):
                dist[v] = nd; prev[v] = u; heapq.heappush(hq, (nd, v))
    u = en
    while u in prev:
        e = bm.edges.get((bm.verts[u], bm.verts[prev[u]])); e.seam = True; u = prev[u]
    bm.to_mesh(me); bm.free()
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', margin=0.0)
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(T) * 6, F); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2)
    # equal texel density per chart, a little less for what is rarely seen (palm sides, cuff)
    A3 = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) / 2
    e1, e2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; A2 = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / 2
    for c in range(13):
        s = ch == c
        if not s.any():
            continue
        k = math.sqrt(A3[s].sum() / max(A2[s].sum(), 1e-12)) * (0.84 if (c % 2 == 1 and c < 12) else 0.90 if c == 12 else 1.0)
        uv[s] = uv[s] * k
    uv = uv / 0.4
    me.uv_layers.active.data.foreach_set('uv', uv.ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin=0.0035, shape_method='CONCAVE', scale=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(T) * 6, F); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2)
    uv[..., 1] = 1 - uv[..., 1]                        # glTF convention: v runs down the image
    e1, e2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; A2 = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / 2
    log('uv coverage %.2f' % A2.sum(), 'texel @2048: %.3f mm' % (1000 * math.sqrt(A3.sum() / A2.sum()) / 2048), 'charts', len(np.unique(ch)))
    np.savez(os.path.join(BUILD, 'uv.npz'), uv=uv, ch=ch)


# ------------------------------------------------------------------ texel raster
def smooth_normals(P, T):
    n = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]

    def ang(u, v):
        return np.arccos(np.clip(np.einsum('ij,ij->i', u, v) / np.maximum(np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1), 1e-12), -1, 1))
    fu = f / np.maximum(np.linalg.norm(f, axis=1, keepdims=True), 1e-12)
    for k, (x, y, z) in enumerate(((a, b, c), (b, c, a), (c, a, b))):
        np.add.at(n, T[:, k], fu * ang(y - x, z - x)[:, None])
    return (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)).astype(F)


def raster(uv, S, pad=2.0):
    """UV triangles → texels: (y, x, tri, bary). Triangles are grown by `pad` px so chart borders are covered."""
    ys, xs, ts, bs = [], [], [], []
    cov = np.zeros((S, S), bool)
    order = np.arange(len(uv))
    for grow in (0.0, pad):
        for t in order:
            p = uv[t] * S - 0.5
            x0, y0 = np.floor(p.min(0) - grow).astype(int); x1, y1 = np.ceil(p.max(0) + grow).astype(int)
            x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, S - 1), min(y1, S - 1)
            if x1 < x0 or y1 < y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
            a, b, c = p; d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(d) < 1e-9:
                continue
            w1 = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / d
            w2 = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / d
            w0 = 1 - w1 - w2
            if grow == 0:
                m = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
            else:
                # distance outside in pixels: barycentric / gradient length
                l0 = np.linalg.norm(c - b) / abs(d); l1 = np.linalg.norm(c - a) / abs(d); l2 = np.linalg.norm(b - a) / abs(d)
                m = (w0 > -grow * l0) & (w1 > -grow * l1) & (w2 > -grow * l2)
            m &= ~cov[gy, gx]
            if not m.any():
                continue
            yy, xx = gy[m], gx[m]; cov[yy, xx] = True
            ys.append(yy); xs.append(xx); ts.append(np.full(len(yy), t)); bs.append(np.stack([w0[m], w1[m], w2[m]], 1))
    return np.concatenate(ys), np.concatenate(xs), np.concatenate(ts), np.concatenate(bs).astype(F)


def to_tangent(n_obj, N, P, T, uv, tri):
    """Object-space normal → the tangent space three.js builds from screen derivatives (getTangentFrame)."""
    a, b, c = P[T[tri, 0]], P[T[tri, 1]], P[T[tri, 2]]; e1, e2 = b - a, c - a
    d1 = uv[tri, 1] - uv[tri, 0]; d2 = uv[tri, 2] - uv[tri, 0]
    q1p = np.cross(e2, N); q0p = np.cross(N, e1)
    Tn = q1p * d1[:, :1] + q0p * d2[:, :1]; Bn = q1p * d1[:, 1:] + q0p * d2[:, 1:]
    s = 1 / np.sqrt(np.maximum(np.maximum((Tn * Tn).sum(1), (Bn * Bn).sum(1)), 1e-30))[:, None]
    Tn = Tn * s; Bn = Bn * s
    M = np.stack([Tn, Bn, N], 2).astype(np.float64)
    det = np.linalg.det(M); ok = np.abs(det) > 1e-4
    out = np.tile(np.array([0, 0, 1.0]), (len(N), 1))
    out[ok] = np.einsum('ijk,ik->ij', np.linalg.inv(M[ok]), n_obj[ok])
    out[:, 2] = np.maximum(out[:, 2], 0.08)
    return (out / np.linalg.norm(out, axis=1, keepdims=True)).astype(F)


# ------------------------------------------------------------------ painting helpers
def hash3(I, seed=0):
    I = I.astype(np.int64); h = (I[:, 0] * 73856093) ^ (I[:, 1] * 19349663) ^ (I[:, 2] * 83492791) ^ (seed * 2654435761 & 0x7fffffff)
    h = (h ^ (h >> 13)) * 1274126177 & 0x7fffffff; h = h ^ (h >> 16)
    return (h % 65536) / 65535.0


def noise3(P, f, seed=0):
    q = P * f; i = np.floor(q); u = q - i; u = u * u * (3 - 2 * u); i = i.astype(np.int64); r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (u[:, 0] if dx else 1 - u[:, 0]) * (u[:, 1] if dy else 1 - u[:, 1]) * (u[:, 2] if dz else 1 - u[:, 2])
                r = r + w * hash3(i + np.array([dx, dy, dz]), seed)
    return r.astype(F)


def fbm(P, f, oct=4, seed=0):
    r = 0; a = 0.5; s = 0
    for k in range(oct):
        r = r + a * noise3(P, f * 2 ** k, seed + k); s += a; a *= 0.55
    return r / s


def cells(P, f, seed=0):
    """Distance to the nearest jittered cell point (leather grain)."""
    q = P * f; i = np.floor(q).astype(np.int64); best = np.full(len(P), 9.0, F); second = best.copy()
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                c = i + np.array([dx, dy, dz])
                j = np.stack([hash3(c, seed), hash3(c, seed + 11), hash3(c, seed + 23)], 1)
                d = np.linalg.norm(c + j - q, axis=1).astype(F)
                second = np.where(d < best, best, np.minimum(second, d)); best = np.minimum(best, d)
    return best, second


# Photographed materials (CC0, ambientCG; see public/textures/CREDITS.txt): BUILD/scan_<id>.npz with lum (linear luminance / mean),
# disp (grain height, unit deviation, slow shading removed) and rough (/ mean), 1024 x 1024, tileable. Missing = procedural only.
_scans = {}


def scan(name, key, u, v, size):
    """Bilinear sample of a scan laid out at `size` metres per tile over surface coordinates u, v (m)."""
    if name not in _scans:
        f = os.path.join(BUILD, f'scan_{name}.npz'); _scans[name] = {k: a.astype(F) for k, a in np.load(f).items()} if os.path.exists(f) else None
        if _scans[name] is None:
            log('no scan', name)
    S = _scans[name]
    if S is None:
        return np.zeros(len(u), F) if key == 'disp' else np.ones(len(u), F)
    I = S[key]; n = I.shape[0]; x = (u / size) % 1 * n - 0.5; y = (v / size) % 1 * n - 0.5
    i = np.floor(x).astype(int); j = np.floor(y).astype(int); a = (x - i).astype(F); b = (y - j).astype(F)
    return (I[j % n, i % n] * (1 - a) + I[j % n, (i + 1) % n] * a) * (1 - b) + (I[(j + 1) % n, i % n] * (1 - a) + I[(j + 1) % n, (i + 1) % n] * a) * b


def scan_on(name, key, P, C, size, shift=0.03, swap=False):
    """The photograph laid on: digits by their own length / arc, the hand itself projected from three sides (no smears in the
    crook of the thumb or along the edges)."""
    u, v, o = C['u'] + shift * C['own'], C['v'], C['own']; r = scan(name, key, v, u, size) if swap else scan(name, key, u, v, size); h = o == 5; n = C.get('n')
    if n is None or not h.any():
        return r
    p, w = P[h], np.abs(n[h]) ** 5; w = w / w.sum(1, keepdims=True); k = 0
    for i, (a, b) in enumerate(((2, 1), (2, 0), (0, 1))):
        A, B = p[:, a] + 0.017 * i, p[:, b] + 0.041 * i; k = k + w[:, i] * (scan(name, key, B, A, size) if swap else scan(name, key, A, B, size))
    r = r.copy(); r[h] = k
    return r


def surf_coords(P, own_all):
    """Per point: which digit (0-4) or 5 = hand; u along, v = arc length around, phi = angle from the dorsal line, r."""
    names = list(NAMES) + ['thumb']
    n = len(P); u = np.zeros(n, F); v = np.zeros(n, F); phi = np.zeros(n, F); seg = np.zeros(n, np.int8); rr = np.full(n, 0.01, F)
    for i, nm in enumerate(names):
        s = own_all == i
        if not s.any():
            continue
        Q = P[s]; acc = 0.0; uu = np.zeros(len(Q), F); ph = np.zeros(len(Q), F); sg = np.zeros(len(Q), np.int8); r = np.zeros(len(Q), F)
        for k, (o, d, nn, sd, L) in enumerate(FR[nm]):
            q = Q - o; a = q @ d
            if k:
                ax = nrm(d + FR[nm][k - 1][1]); here = (q @ ax) > 0
            else:
                here = np.ones(len(Q), bool)
            h, w = q @ nn, q @ sd
            uu = np.where(here, acc + a, uu); ph = np.where(here, np.arctan2(w, h), ph); sg = np.where(here, k, sg); r = np.where(here, np.sqrt(h * h + w * w), r)
            acc += L
        u[s] = uu; phi[s] = ph; seg[s] = sg; rr[s] = r; v[s] = ph * np.maximum(r, 0.004)
    s = own_all == 5
    if s.any():
        Q = P[s]; u[s] = -Q[:, 2]; v[s] = Q[:, 1]; xm = np.interp(Q[:, 2], [-0.095, -0.06, -0.02, 0.02], [-0.0030, -0.0040, -0.0040, -0.002])
        phi[s] = np.where(Q[:, 0] > xm, 0.0, math.pi)
    return u, v, phi, seg, rr


SEAM_PHI = 1.78        # the back panel wraps ~102 deg round each side of a finger, then the leather starts


THUMB_CUT = 0.0135     # the thumb is its own piece of the pattern, sewn into the hand here (distance along the metacarpal)


def digits(P):
    return np.stack([finger_sdf(P, n) for n in list(NAMES) + ['thumb']], 1)


def pattern(P, D):
    """The glove's cutting pattern: signed distance to the leather / knit border (> 0 leather), stitch coordinate and
    surface coordinates. Only smooth fields (used again at shifted points for the relief gradient)."""
    names = list(NAMES) + ['thumb']; own = D.argmin(1)
    u0 = np.zeros(len(P), F)
    for i, n in enumerate(names):
        o, d, nn, s, L = FR[n][0]; u0 = np.where(own == i, (P - o) @ d, u0)
    dp = palm_sdf(P)
    start = np.where(own == 4, THUMB_CUT, 0.0135)
    digit = (u0 > start) & (D.min(1) < 0.0045) & ((own != 4) | (D[:, 4] < dp + 0.0030))
    own2 = np.where(digit, own, 5)
    u, v, phi, seg, rr = surf_coords(P, own2)
    dg = own2 < 5; th = own2 == 4
    sphi = np.where(th, 1.62, SEAM_PHI)
    sd = (np.abs(phi) - sphi) * np.maximum(rr, 0.004)
    tot = np.array([sum(FR[n][k][4] for k in range(3)) for n in names], F)
    capd = u - (tot[np.minimum(own2, 4)] - np.where(th, 0.0165, 0.0140))               # finger-tip cap
    # hand: the border runs along the outer edge; everything inside the palm (hollow included) is leather
    xm = np.interp(P[:, 2], [-0.100, -0.075, -0.045, -0.015, 0.01], [-0.0065, -0.0060, -0.0070, -0.0085, -0.0070])
    inner = smoothstep(0.034, 0.020, np.abs(P[:, 1] + 0.004)) * smoothstep(0.004, -0.010, P[:, 2] - 0.0)
    hd = xm + 0.0085 * inner - P[:, 0]
    sad = 0.0150 - np.linalg.norm((P - V(-0.0020, 0.0330, -0.0600)) * V(0.9, 1.0, 0.75), axis=1)      # saddle patch in the crook of the thumb
    hd = smax_(hd, sad, 0.004)
    lea = np.where(dg, np.maximum(sd, capd), hd)
    # seams: the pattern border, and the ring where the thumb piece is sewn in
    ring = np.where((own == 4) & (D[:, 4] < 0.006), np.abs(u0 - THUMB_CUT), 0.02)
    seam = np.minimum(np.abs(lea), ring)
    st = np.where(dg & (capd >= sd), v, np.where(dg, u, P[:, 1] * 0.7 - P[:, 2] * 0.9))
    o, d, nn, s, L = FR['thumb'][0]; q = P - o; thv = np.arctan2(q @ s, q @ nn) * 0.0150
    st = np.where(ring < np.abs(lea), thv, st)
    t, ang, x, y = strap_coords(P)
    return dict(u=u, v=v, phi=phi, own=own2, rr=rr, t=t, ang=ang, seg=seg, lea=lea, seam=seam, st=st, ring=ring)


def smax_(a, b, k):
    return hand_sdf.smax(a, b, k)


def material_fields(P, parts):
    """Zone of every texel. Zones: 0 knit back, 1 leather, 2 rubber guard, 3 webbing strap, 4 bound cuff, 5 rubber tab."""
    base = parts['base']; C = pattern(P, parts['dig'].T); t = C['t']
    top = np.minimum(parts['plate'], parts['guard']); hard = top < base - 0.00012
    zone = np.where(C['lea'] > 0, 1, 0)
    zone = np.where(hard, 2, zone)
    zone = np.where((t > 0.0080) & (zone != 2), 4, zone)
    zone = np.where((parts['strap'] < base - 0.0002) | (parts['strap2'] < base - 0.0002), 3, zone)
    zone = np.where(parts['tab'] < np.minimum(parts['strap2'], parts['strap']) - 0.0001, 5, zone)
    C['edge'] = np.where(hard, 0, np.clip(top - base, 0, 0.004)); C['seamok'] = ~hard & (t < 0.0070)
    return zone, C


def creases(P, C):
    """0..1 depth of the fold lines a worn glove has: across the inside of every finger joint, the gathered cloth over the
    knuckles, the flexion lines of the palm."""
    names = list(NAMES) + ['thumb']; o = C['own']; u, phi = C['u'], np.abs(C['phi']); c = np.zeros(len(P), F)
    L = np.array([[FR[n][k][4] for k in range(3)] for n in names], F); dg = o < 5; q = np.minimum(o, 4)
    inside = smoothstep(1.35, 2.0, phi) * dg; outside = smoothstep(1.55, 1.0, phi) * dg
    for k, (rows, wd) in enumerate((((-0.0034, 0.0004, 0.0040), 0.00055), ((-0.0014, 0.0022), 0.00050))):
        J = L[q, :k + 1].sum(1); a = u - J + 0.0007 * np.sin(phi * 2.6 + o * 1.9 + k)
        for i, r in enumerate(rows):
            c = np.maximum(c, inside * (1.0 if i == 1 else 0.62) * np.exp(-((a - r) / wd) ** 2))
        c = np.maximum(c, outside * 0.34 * (0.5 + 0.5 * np.cos(2 * math.pi * a / 0.0031)) ** 2 * np.exp(-(a / 0.0062) ** 2))
    hand = (o == 5) & (C['lea'] > 0); y, z = P[:, 1], P[:, 2]
    w = 0.0009 * np.sin(y * 260) + 0.0005 * np.sin(y * 610 + 1)
    lines = ((z + 0.0725 - 0.16 * (y + 0.01) - 5.5 * (y + 0.006) ** 2 + w, 1.0, 0.00075), (z + 0.0585 + 0.24 * (y - 0.02) + w, 0.72, 0.00070),
             (np.hypot(y - 0.0400, (z + 0.0200) * 0.92) - 0.0385 + w, 0.9, 0.00080), (np.hypot(y - 0.0400, (z + 0.0200) * 0.92) - 0.0322 - w, 0.62, 0.00066), (np.hypot(y - 0.0400, (z + 0.0200) * 0.92) - 0.0268 + 0.7 * w, 0.52, 0.00060), (np.hypot(y - 0.0400, (z + 0.0200) * 0.92) - 0.0216 - 0.6 * w, 0.40, 0.00056))
    for d, k, wd in lines:
        c = np.maximum(c, hand * k * np.exp(-(d / wd) ** 2) * smoothstep(0.036, 0.028, np.abs(y)))
    return c


def detail_height(P, zone, C):
    """Millimetre-scale relief (m) that is not in the SDF: weave, grain, stitches, seams."""
    h = np.zeros(len(P), F)
    u, v, seam, st = C['u'], C['v'], C['seam'], C['st']
    z0 = zone == 0
    if z0.any():
        # stretch cloth: an uneven basket weave (no regular ribs: at arm's length those are finer than a pixel and beat into rings)
        Q = P[z0]; ph = 2.6 * (fbm(Q, 1 / 0.0042, 2, 51) - 0.5); a, b = u[z0], v[z0]
        a, b = np.where(C['own'][z0] == 5, 0.94 * Q[:, 2] + 0.34 * Q[:, 1], a), np.where(C['own'][z0] == 5, 0.94 * Q[:, 1] - 0.34 * Q[:, 2], b)
        w = 0.000030 * np.sin(2 * math.pi * b / 0.00132 + ph) * np.sin(2 * math.pi * a / 0.00142 - ph)
        w += 0.000026 * (fbm(Q, 1 / 0.0019, 2, 52) - 0.5) * 2 + 0.000016 * np.clip(scan_on('Fabric063', 'disp', P, C, 0.105, swap=True)[z0], -2.5, 2.5)
        h[z0] = w
    z1 = zone == 1
    if z1.any():
        Q = P[z1]; f1, f2 = cells(Q, 1 / 0.00078, 5); g, g2 = cells(Q, 1 / 0.0021, 9)
        w = 0.000015 * np.clip((f2 - f1) * 2.2, 0, 1) + 0.000012 * np.clip((g2 - g) * 2.5, 0, 1)
        w += 0.000024 * np.clip(scan_on('Leather028', 'disp', P, C, 0.115)[z1], -2.5, 2.5)
        # perforated panels on the sides of the first two phalanges
        o = C['own'][z1]; s = (o < 4) & (C['lea'][z1] > 0.0022) & (C['lea'][z1] < 0.0095) & (C['seg'][z1] < 2)
        a, b = u[z1] / 0.0030, C['lea'][z1] / 0.0026; b2 = np.floor(b); a = a + 0.5 * (b2 % 2)
        dd = np.hypot((a % 1 - 0.5) * 0.0030, (b % 1 - 0.5) * 0.0026)
        w = np.where(s, w - 0.00022 * smoothstep(0.00062, 0.00042, dd), w)
        w = w + 0.00026 * dots(P, C)[z1]
        h[z1] = w
    z2 = (zone == 2) | (zone == 5)
    if z2.any():
        h[z2] = 0.000016 * fbm(P[z2], 1 / 0.0006, 2, 31)
    z3 = zone == 3
    if z3.any():
        t, a = C['t'][z3], C['ang'][z3] * 0.027
        rib = np.abs(np.sin(math.pi * t / 0.00155)); tw = np.sin(2 * math.pi * (a / 0.00115 + 0.5 * np.floor(t / 0.00155)))
        w = 0.00011 * rib * (0.75 + 0.25 * tw)
        e = np.abs(np.abs(t - STRAP_T) - (STRAP_W - 0.0022))
        w += stitch(e, a, 0.0027, 0.00037) * 0.00022 - 0.00014 * np.exp(-(e / 0.0008) ** 2)
        h[z3] = w
    z4 = zone == 4
    if z4.any():
        t, a = C['t'][z4], C['ang'][z4] * 0.028
        w = 0.00009 * (np.sin(2 * math.pi * a / 0.0021) * 0.5 + 0.5) * smoothstep(0.044, 0.042, t)          # ribbed elastic
        e = np.abs(t - 0.0452); w += stitch(e, a, 0.0027, 0.00037) * 0.00022 - 0.00012 * np.exp(-(e / 0.0008) ** 2)
        h[z4] = w
    f = zone < 2; h[f] -= 0.00042 * creases(P, C)[f]
    # panel seams: a sunk line where knit meets leather, a double row of stitches beside it
    ok = C['seamok'] & (zone < 2)
    if ok.any():
        s = seam[ok]; q = st[ok]
        w = -0.00034 * np.exp(-(s / 0.00042) ** 2) + 0.00010 * np.exp(-((s - 0.0011) / 0.0008) ** 2)
        lea = C['lea'][ok]
        r = C['ring'][ok]; w += stitch(np.minimum(np.abs(np.abs(lea) - 0.00155), np.abs(r - 0.00155)), q, 0.0027, 0.00036) * 0.00022
        h[ok] += w
    return h


def dots(P, C):
    """0..1 height of the silicone grip dots on the palm side: staggered, pin-heads by the seam, twice as wide toward the middle of the palm."""
    o = C['own']; on = (C['lea'] > 0.0034) & (C['ring'] > 0.0030) & ((o == 5) | ((o == 4) & (C['seg'] < 2)))
    a = np.where(o == 5, P[:, 2] * 0.94 + P[:, 1] * 0.34, C['u']) / 0.0034; b = np.where(o == 5, P[:, 1] * 0.94 - P[:, 2] * 0.34, C['v']) / 0.0030; i = np.floor(b); a = a + 0.5 * (i % 2)
    d = np.hypot((a % 1 - 0.5) * 0.0034, (b % 1 - 0.5) * 0.0030); r = 0.00042 + 0.00060 * smoothstep(0.004, 0.020, C['lea'])
    return np.where(on, smoothstep(r, r * 0.55, d), 0)


def stitch(e, q, period, wd=0.00036):
    """Thread bumps: e = distance across the row, q = arc length along it."""
    a = (q / period) % 1; ln = np.abs(a - 0.5) * period
    return np.exp(-(e / wd) ** 2) * smoothstep(period * 0.41, period * 0.30, ln)


PALETTE = {   # linear albedo
    'knit': (0.0370, 0.0452, 0.0490), 'knit2': (0.0660, 0.0790, 0.0845), 'leather': (0.0490, 0.0465, 0.0385), 'leather2': (0.0335, 0.0315, 0.0260), 'rubber': (0.0290, 0.0325, 0.0345),      # cool cloth against warm leather
    'strap': (0.0340, 0.0400, 0.0445), 'cuff': (0.0365, 0.0430, 0.0460), 'thread': (0.215, 0.185, 0.138), 'thread2': (0.200, 0.222, 0.230), 'dot': (0.0260, 0.0265, 0.0255), 'dust': (0.215, 0.180, 0.135), 'touch': (0.060, 0.062, 0.064),
}


def paint(P, N, zone, C, ao, conv, h):
    st = C['st']
    c = {k: np.array(v, F) for k, v in PALETTE.items()}
    n = len(P); col = np.zeros((n, 3), F); rough = np.full(n, 0.8, F); metal = np.zeros(n, F)
    big = fbm(P, 1 / 0.028, 4, 3); mid = fbm(P, 1 / 0.0065, 4, 17); fine = fbm(P, 1 / 0.0011, 3, 29)
    m = zone == 0
    k = np.clip(0.5 + h[m] / 0.000120, 0, 1)[:, None] * 0.85
    col[m] = c['knit'] * (1 - k) + c['knit2'] * k; col[m] *= ((0.80 + 0.45 * big[m]) * (0.52 + 0.48 * scan_on('Fabric063', 'lum', P, C, 0.105, swap=True)[m]))[:, None]; rough[m] = 0.92 - 0.06 * mid[m]
    m = zone == 1
    w = smoothstep(0.40, 0.75, mid[m] * 0.6 + big[m] * 0.55)[:, None]
    col[m] = c['leather'] * (1 - 0.55 * w) + c['leather2'] * 0.55 * w; col[m] *= ((0.92 + 0.16 * fine[m]) * scan_on('Leather028', 'lum', P, C, 0.115)[m] ** 0.60)[:, None]
    rough[m] = 0.74 - 0.16 * smoothstep(0.0, 0.8, conv[m]) + 0.10 * (fine[m] - 0.5)
    d = dots(P, C) * m; col = col * (1 - 0.86 * d[:, None]) + c['dot'] * (0.86 * d)[:, None]; rough = rough * (1 - d) + 0.50 * d
    ends = m & (C['own'] < 5) & (C['seg'] == 2); rough[ends] -= 0.13 * smoothstep(0.30, 0.75, mid[ends])      # finger ends polished by use
    # touch-screen patches: grey pads on thumb / index tips
    tip = (zone == 1) & ((C['own'] == 0) | (C['own'] == 4)) & (C['seg'] == 2) & (np.abs(C['phi']) > 1.9)
    col[tip] = c['touch'] * (0.8 + 0.4 * fine[tip])[:, None]; rough[tip] = 0.62
    m = (zone == 2) | (zone == 5)
    col[m] = c['rubber'] * (0.85 + 0.35 * fine[m])[:, None]; rough[m] = 0.56 + 0.14 * mid[m]
    wear = np.clip(conv, 0, 1) * smoothstep(0.35, 0.62, mid) * m
    col = col * (1 - 0.75 * wear[:, None]) + np.array((0.090, 0.092, 0.084), F) * (0.75 * wear)[:, None]; rough = rough - 0.10 * wear
    m = zone == 3
    col[m] = c['strap'] * (0.70 + 0.75 * np.clip(h[m] / 0.00011, 0, 1))[:, None]; rough[m] = 0.90
    m = zone == 4
    col[m] = c['cuff'] * (0.72 + 0.6 * np.clip(h[m] / 0.0001, 0, 1))[:, None]; rough[m] = 0.93
    # threads
    ok = C['seamok'] & (zone < 2)
    s = np.zeros(n, F); s[ok] = stitch(np.minimum(np.abs(np.abs(C['lea'][ok]) - 0.00155), np.abs(C['ring'][ok] - 0.00155)), st[ok], 0.0027, 0.00036)
    s3 = zone == 3; e = np.abs(np.abs(C['t'] - STRAP_T) - (STRAP_W - 0.0022)); s[s3] = stitch(e[s3], C['ang'][s3] * 0.027, 0.0027, 0.00037)
    s4 = zone == 4; s[s4] = stitch(np.abs(C['t'][s4] - 0.0452), C['ang'][s4] * 0.028, 0.0027, 0.00037)
    # the thread pulls the cloth in: a dark furrow under the row, so that every stitch stands out of it
    er = np.full(n, 9.0, F); er[ok] = np.minimum(np.abs(np.abs(C['lea'][ok]) - 0.00155), np.abs(C['ring'][ok] - 0.00155)); er[s3] = e[s3]; er[s4] = np.abs(C['t'][s4] - 0.0452)
    col = col * (1 - 0.55 * np.exp(-(er / 0.00085) ** 2))[:, None]
    s = np.clip(s * 1.25, 0, 1)[:, None]
    col = col * (1 - s) + np.where((zone == 1)[:, None], c['thread'], c['thread2']) * s * (0.8 + 0.4 * fine)[:, None]; rough = rough * (1 - s[:, 0]) + 0.75 * s[:, 0]
    # grime: pale dust in the grooves of the rubber and on the knuckles, dark sweat / oil on the leather pads
    groove = np.clip(1 - ao, 0, 1)
    dust = np.clip(groove * 1.3, 0, 1) * smoothstep(0.42, 0.72, big) * 0.30 + 0.07 * smoothstep(0.55, 0.85, big) * (zone != 1)
    dust = np.where((zone == 2) | (zone == 5), dust * 0.8, dust * 0.55)[:, None]
    col = col * (1 - dust) + c['dust'] * dust; rough = rough + 0.10 * dust[:, 0]
    oil = (zone == 1) * smoothstep(0.52, 0.78, fbm(P, 1 / 0.012, 3, 77)) * 0.45
    col = col * (1 - oil[:, None] * 0.55); rough = rough - 0.12 * oil
    cr = creases(P, C) * (zone < 2)          # dirt sits in the folds, the ridges beside them are rubbed pale
    col = col * (1 - 0.42 * cr[:, None]); rough = rough + 0.06 * cr
    edge = np.exp(-(C['edge'] / 0.0007) ** 2) * (zone < 2) * (C['edge'] > 0)
    col = col * (1 - 0.35 * edge[:, None])
    return col, np.clip(rough, 0.3, 1), metal


def srgb(c):
    c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-8), 1 / 2.4) - 0.055)


def save_img(name, arr, quality=86, S2=None, colorspace='Non-Color'):
    """arr (S, S, 3) 0..1, row 0 = top → webp."""
    S = arr.shape[0]
    if S2 and S2 < S:
        k = S // S2; arr = arr.reshape(S2, k, S2, k, 3).mean((1, 3)); S = S2
    im = bpy.data.images.new(name, S, S, alpha=False, float_buffer=False); im.colorspace_settings.name = 'Non-Color'
    px = np.ones((S, S, 4), F); px[..., :3] = arr[::-1]; im.pixels.foreach_set(px.ravel())
    sc = bpy.context.scene; st = sc.render.image_settings; st.file_format = 'WEBP'; st.quality = quality; st.color_mode = 'RGB'
    sc.view_settings.view_transform = 'Raw' if 'Raw' in [v.identifier for v in type(sc.view_settings).bl_rna.properties['view_transform'].enum_items] else 'Standard'
    path = os.path.join(OUT, name + '.webp'); os.makedirs(OUT, exist_ok=True)
    im.filepath_raw = path; im.file_format = 'WEBP'; im.save(filepath=path, quality=quality)
    log('image', name, S, f'{os.path.getsize(path) / 1024:.0f} KB')
    # lossless copy for look-dev
    im.filepath_raw = os.path.join(BUILD, name + '.png'); im.file_format = 'PNG'; im.save()


def dilate(img, cov, it=10):
    for _ in range(it):
        if cov.all():
            break
        acc = np.zeros_like(img); cnt = np.zeros(cov.shape, F)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            c = np.roll(cov, (dy, dx), (0, 1)); acc += np.roll(img, (dy, dx), (0, 1)) * c[..., None]; cnt += c
        new = ~cov & (cnt > 0); img[new] = acc[new] / cnt[new][:, None]; cov = cov | new
    return img


def stage_tex(S=2048):
    t0 = time.time()
    d = np.load(os.path.join(BUILD, 'low.npz')); P, T = d['V'], d['T']; uv = np.load(os.path.join(BUILD, 'uv.npz'))['uv']
    N = smooth_normals(P, T)
    y, x, tri, b = raster(uv, S)
    log('texels', len(y), f'{time.time() - t0:.0f}s')
    CH = 400000
    alb = np.zeros((S, S, 3), F); nor = np.zeros((S, S, 3), F); nor[..., 2] = 1; orm = np.ones((S, S, 3), F); orm[..., 2] = 0; cov = np.zeros((S, S), bool)
    for i in range(0, len(y), CH):
        s = slice(i, i + CH); tr = tri[s]; bb = b[s]
        p = np.einsum('ij,ijk->ik', bb, P[T[tr]]).astype(F); n0 = np.einsum('ij,ijk->ik', bb, N[T[tr]]); n0 = (n0 / np.linalg.norm(n0, axis=1, keepdims=True)).astype(F)
        q, n = project(p, 3)
        dd, parts = full_sdf(q, parts=True)
        zone, C = material_fields(q, parts); C['n'] = n
        # cavity (ambient occlusion from the SDF at rising distances) and convexity
        ao = np.ones(len(q), F)
        for e, k in ((0.0007, 0.42), (0.0016, 0.34), (0.0034, 0.24)):
            ao -= k * np.clip((e - full_sdf(q + n * e)) / e, 0, 1)
        e = 0.0008; conv = np.clip((full_sdf(q + n * e) + full_sdf(q - n * e)) / e * 1.6, 0, 1)
        h = detail_height(q, zone, C)
        # relief → normal: finite differences along two tangents, coordinates re-evaluated at the shifted points
        a = np.cross(n, np.where(np.abs(n[:, :1]) > 0.8, V(0, 1, 0)[None], V(1, 0, 0)[None])); a /= np.linalg.norm(a, axis=1, keepdims=True); bt = np.cross(n, a)
        eps = 0.00007; g = np.zeros_like(n)
        for ax in (a, bt):
            hp = []
            for sg in (1, -1):
                q2 = (q + ax * (eps * sg)).astype(F)
                C2 = pattern(q2, digits(q2)); C2['seamok'] = C['seamok']; C2['n'] = n
                hp.append(detail_height(q2, zone, C2))
            g += ax * ((hp[0] - hp[1]) / (2 * eps))[:, None]
        nn = n - np.clip(g, -1.2, 1.2); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        nt = to_tangent(nn, n0, P, T, uv, tr)
        col, ro, me = paint(q, n, zone, C, ao, conv, h)
        ao2 = np.clip(ao, 0, 1) ** 1.15
        # the hollow of the palm and the inside of the bent fingers hardly see the sky
        ao2 = ao2 * (1 - 0.42 * smoothstep(0.036, 0.012, np.linalg.norm((q - V(-0.022, -0.002, -0.050)) * V(0.8, 1.0, 0.8), axis=1)) * smoothstep(0.1, -0.5, n[:, 0])) * (1 - 0.24 * smoothstep(1.7, 2.5, np.abs(C['phi'])) * (C['own'] < 5) * (C['seg'] < 2))
        # seams / stitches also occlude a little
        ao2 = ao2 * (1 - 0.35 * np.exp(-(C['seam'] / 0.0005) ** 2) * (C['seamok'] & (zone < 2)))
        yy, xx = y[s], x[s]
        alb[yy, xx] = col * (0.55 + 0.45 * ao2)[:, None]; nor[yy, xx] = nt; orm[yy, xx] = np.stack([ao2, ro, me], 1); cov[yy, xx] = True
        log(f'tex {min(i + CH, len(y)) / len(y) * 100:.0f}%  {time.time() - t0:.0f}s')
    alb = dilate(alb, cov.copy()); nor = dilate(nor, cov.copy()); orm = dilate(orm, cov.copy())
    fill = ~cov
    alb[fill & (alb.sum(-1) == 0)] = 0.05
    save_img('glove_color', srgb(alb), 88); save_img('glove_normal', nor / np.maximum(np.linalg.norm(nor, axis=-1, keepdims=True), 1e-6) * 0.5 + 0.5, 90); save_img('glove_orm', np.clip(orm, 0, 1), 84, S // 2)


# ------------------------------------------------------------------ GLB writer
def write_glb(path, prims, skel):
    """prims: [{name, material, P, N, uv, J, W, T}] sharing one skeleton."""
    buf = bytearray(); views = []; acc = []

    def add(arr, target=None, comp=5126, typ='VEC3', norm=False, mm=False):
        while len(buf) % 4:
            buf.append(0)
        b = arr.tobytes(); v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b)}
        if target:
            v['target'] = target
        views.append(v); buf.extend(b)
        a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(arr), 'type': typ}
        if norm:
            a['normalized'] = True
        if mm:
            a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        acc.append(a); return len(acc) - 1
    names = BONES; idx = {n: i for i, n in enumerate(names)}
    nodes = []; ibm = []
    for n in names:
        par, o, R = skel[n]
        G = np.eye(4); G[:3, :3] = R; G[:3, 3] = o
        L = G if par is None else np.linalg.inv(world(skel, par)) @ G
        ibm.append(np.linalg.inv(G).T.astype(F))
        nodes.append({'name': n, 'translation': [round(float(v), 7) for v in L[:3, 3]], 'rotation': quat(L[:3, :3])})
    for n in names:
        kids = [idx[m] for m in names if skel[m][0] == n]
        if kids:
            nodes[idx[n]]['children'] = kids
    meshes = []; mats = []
    mesh_nodes = []
    for p in prims:
        at = {'POSITION': add(p['P'].astype(F), 34962, mm=True), 'NORMAL': add(np.concatenate([np.round(p['N'] * 127), np.zeros((len(p['N']), 1))], 1).astype(np.int8), 34962, 5120, 'VEC3', True),
              'TEXCOORD_0': add(np.round(np.clip(p['uv'], 0, 1) * 65535).astype(np.uint16), 34962, 5123, 'VEC2', True),
              'JOINTS_0': add(p['J'].astype(np.uint8), 34962, 5121, 'VEC4'), 'WEIGHTS_0': add(p['W'].astype(np.uint8), 34962, 5121, 'VEC4', True)}
        views[acc[at['NORMAL']]['bufferView']]['byteStride'] = 4
        ii = add(p['T'].astype(np.uint16 if len(p['P']) < 65536 else np.uint32).reshape(-1), 34963, 5123 if len(p['P']) < 65536 else 5125, 'SCALAR')
        mats.append({'name': p['material'], 'pbrMetallicRoughness': {'baseColorFactor': [0.3, 0.3, 0.3, 1], 'metallicFactor': 0, 'roughnessFactor': 0.85}})
        meshes.append({'name': p['name'], 'primitives': [{'attributes': at, 'indices': ii, 'material': len(mats) - 1}]})
        nodes.append({'name': p['name'], 'mesh': len(meshes) - 1, 'skin': 0}); mesh_nodes.append(len(nodes) - 1)
    nodes.append({'name': 'arm', 'children': [idx['hand']] + mesh_nodes})
    im = add(np.stack(ibm).reshape(-1, 16).astype(F), None, 5126, 'MAT4')
    js = {'asset': {'version': '2.0', 'generator': 'greyzone hand.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0,
          'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes, 'materials': mats, 'skins': [{'joints': list(range(len(names))), 'inverseBindMatrices': im, 'skeleton': idx['hand']}],
          'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': 0}]}
    while len(buf) % 4:
        buf.append(0)
    js['buffers'][0]['byteLength'] = len(buf)
    j = json.dumps(js, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(buf))); f.write(struct.pack('<II', len(j), 0x4E4F534A)); f.write(j)
        f.write(struct.pack('<II', len(buf), 0x004E4942)); f.write(bytes(buf))
    log('wrote', path, f'{os.path.getsize(path) / 1024:.0f} KB')


def world(skel, n):
    par, o, R = skel[n]; G = np.eye(4); G[:3, :3] = R; G[:3, 3] = o
    return G


def quat(R):
    from mathutils import Matrix
    q = Matrix(R.tolist()).to_quaternion(); q.normalize()
    return [round(float(v), 7) for v in (q.x, q.y, q.z, q.w)]


def split_uv(P, N, W, T, uv):
    """One vertex per (position, uv) pair."""
    key = np.concatenate([T.reshape(-1, 1).astype(np.int64), np.round(uv.reshape(-1, 2) * 65535).astype(np.int64)], 1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    vi = T.reshape(-1)[first]
    return P[vi], N[vi], uv.reshape(-1, 2)[first], W[vi], inv.reshape(-1, 3)


def slim_fingers(P, W):
    """Last touch on the game mesh (UVs and skeleton stay): finger ends flatter and a little wider instead of round, a waist
    between the joints, the little finger slighter. Cross-sections are scaled about the line of the bones."""
    Q = P.astype(np.float64).copy()
    for n in list(NAMES) + ['thumb']:
        th = n == 'thumb'; w = sum(W[:, BONES.index(f'{n}{k + 1}')] for k in range(1 if th else 0, 3)); s = w > 0.02
        q0 = P[s].astype(np.float64); out = q0.copy(); done = np.zeros(len(q0), bool)
        for k in (2, 1, 0):
            o, d, nn, sd, L = FR[n][k]; q = q0 - o; a = q @ d
            here = ~done & ((q @ nrm(d + FR[n][k - 1][1])) > 0 if k else np.ones(len(q0), bool)); done |= here
            x = np.clip(a / L, 0, 1.6); h, g = q @ nn, q @ sd
            if k == 2:
                f = smoothstep(0.10, 0.80, x); up = 1 - (0.17 if th else 0.23) * f; dn = 1 - 0.10 * f; wd = 1 + 0.045 * f; al = a
            else:
                f = np.sin(math.pi * np.clip(x, 0, 1)) ** 2; amt = 0.030 if (k == 0 or th) else 0.075; up = 1 - amt * 0.6 * f; dn = 1 - amt * 1.2 * f; wd = 1 - amt * f; al = a
            if n == 'pinky':
                t = 0.97 if k else 1 - 0.03 * smoothstep(0.1, 0.9, x); up, dn, wd = up * t, dn * t, wd * t
            r = o + np.outer(al, d) + np.outer(np.where(h > 0, h * up, h * dn), nn) + np.outer(g * wd, sd)
            out = np.where(here[:, None], r, out)
        Q[s] = q0 + (out - q0) * smoothstep(0.1, 0.9, w[s])[:, None]
    return Q.astype(P.dtype)


def glove_prim():
    d = np.load(os.path.join(BUILD, 'low.npz')); P, T = d['V'], d['T']; uv = np.load(os.path.join(BUILD, 'uv.npz'))['uv']
    W = smooth_weights(weights(P), T, 3); P = slim_fingers(P, W); N = smooth_normals(P, T)
    P2, N2, uv2, W2, T2 = split_uv(P, N, W, T, uv)
    J, w = top4(W2)
    return dict(name='glove', material='glove', P=P2, N=N2, uv=uv2, J=J, W=w, T=T2)


def stage_glb():
    pr = [glove_prim()]
    sl = os.path.join(BUILD, 'sleeve.npz')
    if os.path.exists(sl):
        s = np.load(sl); pr.append(dict(name='sleeve', material='sleeve', P=s['P'], N=s['N'], uv=s['uv'], J=s['J'], W=s['W'], T=s['T']))
    write_glb(os.path.join(OUT, 'arm.glb'), pr, SK)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    todo = argv or ['mesh', 'uv', 'tex', 'sleeve', 'glb']
    if 'mesh' in todo:
        stage_mesh()
    if 'uv' in todo:
        stage_uv()
    if 'tex' in todo:
        stage_tex(int(os.environ.get('GZ_TEX', 2048)))
    if 'sleeve' in todo:
        try:
            import sleeve; importlib.reload(sleeve); sleeve.build()
        except ImportError:
            log('no sleeve module yet')
    if 'glb' in todo:
        stage_glb()
