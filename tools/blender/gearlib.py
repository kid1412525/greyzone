# GREYZONE gear toolkit for Blender 5.x (headless) — backpacks, armour, helmets, rigs.
#
# Frame: THREE.js space in metres, x = right, y = up, z = the side that is looked at. Body gear: origin at the hips (the torso of the
# characters), helmets: centre of the head. Packs are written with their outside towards +z and turned to the back on export.
#
#   soft()   sewn bags and pads: a rounded box cut like a pattern, filled and relaxed by a small cloth solver (its seams hold, the panels
#            bulge and gather), so that no bag is a box
#   strip()  webbing, zips, binding tape: lie on whatever they are sewn to; thread, bar tacks and teeth come from their own 'src' UV
#   board()  plates and hard parts: cut, bevelled and riveted flat, then wrapped round the body (wrap)
#   put()    the same buckle again: copies share their texels
#   -> Cycles bake: colour · R occlusion / G roughness / B metalness · tangent normals -> <id>.glb (2048 px) + <id>_lo.glb (two lighter copies, 512 px)
#
# No photographs are used: every surface is made of node maths here, every emblem is drawn by gear_decals.py. Nothing to credit.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import proplib as PL
from proplib import *
from mathutils.bvhtree import BVHTree
MATS = PL.MATS
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
WORK = os.environ.get('GZ_GEAR_WORK') or os.path.expanduser('~/.cache/greyzone-gear')
DEC = os.path.join(WORK, 'decals')
b2t = lambda v: Vector((v[0], v[2], -v[1]))
TAU = 2 * PI


# ================================================================== sewn materials
def _decals(N, decals, pos0, nor, c, r, mt, mid, fine):
    rel_h = None
    for D in decals:
        n = Vector(D['n']).normalized(); up = Vector(D.get('up', (0, 1, 0))).normalized(); right = up.cross(n).normalized(); up = n.cross(right)
        rel = N.vsub(pos0, tuple(t2b(D['at']))); nb = tuple(t2b(n))
        u = N.add(N.mul(N.dot(rel, tuple(t2b(right))), 1 / D['w']), 0.5); v = N.add(N.mul(N.dot(rel, tuple(t2b(up))), 1 / D['h']), 0.5)
        cv = N.new('ShaderNodeCombineXYZ'); N.link(u, cv.inputs[0]); N.link(v, cv.inputs[1]); t = N.tex(D['img'], cv.outputs[0], ext='CLIP')
        a = N.mul(N.mul(t.outputs['Alpha'], N.math('GREATER_THAN', N.dot(nor, nb), D.get('ncos', 0.4))), N.math('LESS_THAN', N.math('ABSOLUTE', N.dot(rel, nb)), D.get('depth', 0.08)))
        a = N.mul(a, N.ramp(N.add(mid, N.mul(fine, 0.35)), 0.34, 0.6, 1 - D.get('worn', 0.35), 1)); a = N.mul(a, D.get('a', 1.0))
        c = N.mix(a, c, t.outputs['Color']); r = N.add(N.mul(r, N.inv(a)), N.mul(a, D.get('rough', 0.8))); mt = N.add(N.mul(mt, N.inv(a)), N.mul(a, D.get('metal', 0.0)))
        if D.get('relief'): q = N.mul(a, D['relief']); rel_h = q if rel_h is None else N.add(rel_h, q)
    return c, r, mt, rel_h


def cloth(name, base, weave='cordura', p=0.0034, rough=0.86, wdark=0.42, bump=0.0005, noisec=0.22, fade=0.5, fadec=None, dirt=0.35, dirtc=(0.085, 0.070, 0.050), crease=0.0011, creasesc=26,
          stitch=(), stitchc=None, tack=0.0, camo=None, camosc=7.0, aod=0.05, decals=(), edge=0.005, low=None, metal=0.0, scuff=None):
    """Woven or sewn surface over the 'src' UV (metres; strips: u from the middle, v along). stitch = offsets in u of rows of thread ·
    tack = a bar tack every so many metres of v (MOLLE) · camo = [(linear rgb, threshold)…] over the base · low = (y0, y1, amount): mud from below."""
    if name in MATS: return MATS[name]['mat']
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = Nodes(nt)
    out = N.new('ShaderNodeOutputMaterial'); bsdf = N.new('ShaderNodeBsdfPrincipled'); N.link(bsdf.outputs[0], out.inputs['Surface'])
    geo = N.new('ShaderNodeNewGeometry'); nor = geo.outputs['Normal']; tco = N.new('ShaderNodeAttribute'); tco.attribute_name = 'opos'; pos = tco.outputs['Vector']
    uvn = N.new('ShaderNodeUVMap'); uvn.uv_map = 'src'; sx = N.new('ShaderNodeSeparateXYZ'); N.link(uvn.outputs[0], sx.inputs[0]); u, v = sx.outputs[0], sx.outputs[1]
    big = N.noise(pos, 5.0, 4); mid = N.noise(pos, 24.0, 5); fine = N.noise(pos, 190.0, 4, 0.62)
    wave = lambda x, q, ph=0.0: N.math('ABSOLUTE', N.math('SINE', N.add(N.mul(x, PI / q), ph)))
    frac = lambda x, q: N.math('FRACT', N.mul(x, 1 / q))
    if weave in ('cordura', 'canvas', 'ripstop'):
        chk = N.math('FLOORED_MODULO', N.add(N.math('FLOOR', N.mul(u, 1 / p)), N.math('FLOOR', N.mul(v, 1 / p))), 2.0)
        a, b = wave(u, p), wave(v, p); h = N.add(N.mul(a, chk), N.mul(b, N.inv(chk)))
        h = N.mul(h, N.ramp(fine, 0.25, 0.7, 0.55, 1.0))
        if weave == 'ripstop': g = N.maxv(N.ramp(frac(u, 0.0085), 0.10, 0.14, 1, 0), N.ramp(frac(v, 0.0085), 0.10, 0.14, 1, 0)); h = N.maxv(N.mul(h, 0.6), g)
    elif weave == 'webbing':
        h = N.add(N.mul(wave(u, 0.0031), 0.65), N.mul(wave(N.add(v, N.mul(N.math('ABSOLUTE', u), 0.6)), 0.0030), 0.35))
    elif weave == 'mesh':
        h = N.ramp(N.add(wave(N.add(u, N.mul(v, 0.55)), p), wave(N.sub(v, N.mul(u, 0.55)), p)), 0.95, 1.5, 1, 0)
    elif weave == 'leather':
        vo = N.new('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value = 330; N.link(pos, vo.inputs['Vector'])
        h = N.add(N.mul(N.ramp(vo.outputs['Distance'], 0.0, 0.22), 0.55), N.mul(N.ramp(N.noise(pos, 60, 6, 0.7), 0.35, 0.65), 0.45))
    elif weave == 'lace': h = N.mul(N.add(N.mul(wave(N.add(v, N.mul(u, 0.9)), 0.0021), 0.5), 0.5), N.ramp(N.noise(pos, 300, 3, 0.6), 0.2, 0.7, 0.75, 1.0))
    elif weave == 'pile': h = N.noise(pos, 420, 3, 0.8)
    elif weave == 'zip':
        ph = N.math('GREATER_THAN', u, 0.0); teeth = N.ramp(wave(N.add(v, N.mul(ph, p / 2)), p), 0.25, 0.6); inz = N.ramp(N.math('ABSOLUTE', u), 0.0030, 0.0036, 1, 0)
        tape = N.mul(wave(v, 0.0026), 0.35); h = N.add(N.mul(teeth, inz), N.mul(tape, N.inv(inz)))
    else: h = N.mul(fine, 0.5)
    c = base; cols = None
    if camo:
        for i, (q, th) in enumerate(camo):
            k = N.ramp(N.noise(N.vscale(pos, (1.0, 1.0, 1.9)) if i % 2 == 0 else N.vscale(pos, (1.25, 1.25, 1.3)), camosc * (1 + 0.37 * i), 3, 0.5, 0.35), th, th + 0.012); c = N.mix(k, c, q)
    val = N.add(N.mul(N.sub(big, 0.5), noisec * 1.6), N.add(N.mul(N.sub(mid, 0.5), noisec), 1.0)); val = N.mul(val, N.add(1 - wdark * 0.40, N.mul(h, wdark * 0.62)))
    g = N.new('ShaderNodeCombineColor'); [N.link(val, g.inputs[i]) for i in range(3)]; c = N.mix(1.0, c, g.outputs[0], 'MULTIPLY')
    r = N.add(rough, N.mul(N.sub(mid, 0.5), 0.16)); mt = metal
    bumps = [(h, bump)]
    if weave == 'zip': c = N.mix(N.mul(inz, 0.85), c, N.mix(teeth, (0.006, 0.006, 0.006), (0.030, 0.029, 0.027))); r = N.add(N.mul(r, N.inv(inz)), N.mul(inz, 0.58))
    if weave == 'leather': r = N.add(r, N.mul(h, -0.12))
    # thread
    sc = stitchc or tuple(min(1, q * 2.1 + 0.012) for q in base); st = None
    for off in stitch:
        k = N.mul(N.ramp(N.math('ABSOLUTE', N.sub(u, off)), 0.0006, 0.00115, 1, 0), N.ramp(N.math('ABSOLUTE', N.sub(frac(v, 0.0062), 0.5)), 0.30, 0.37, 1, 0)); st = k if st is None else N.maxv(st, k)
    if tack:
        d = N.mul(N.math('ABSOLUTE', N.sub(frac(N.add(v, tack / 2), tack), 0.5)), tack); k = N.mul(N.ramp(d, 0.0016, 0.0022, 1, 0), N.ramp(wave(u, 0.0016), 0.2, 0.6, 0.55, 1)); st = k if st is None else N.maxv(st, k); bumps.append((N.ramp(d, 0.0, 0.007, 0, 1), 0.0012))
    if st is not None: c = N.mix(N.mul(st, 0.9), c, sc); bumps.append((st, 0.0007))
    # worn where it is touched, dirty where it is not
    bev = N.new('ShaderNodeBevel'); bev.samples = 6; bev.inputs['Radius'].default_value = edge; dv = N.new('ShaderNodeVectorMath', operation='DOT_PRODUCT'); N.link(bev.outputs[0], dv.inputs[0]); N.link(nor, dv.inputs[1])
    pt = geo.outputs['Pointiness']; hi = N.maxv(N.mul(N.ramp(dv.outputs['Value'], 0.998, 0.93), N.ramp(pt, 0.5, 0.54)), N.ramp(pt, 0.505, 0.60)); hi = N.mul(hi, N.ramp(N.add(mid, N.mul(fine, 0.4)), 0.42, 0.85, 0.25, 1.0))
    if fade: fc = fadec or tuple(min(1, q * 1.9 + 0.018) for q in base); c = N.mix(N.mul(hi, fade, True), c, fc)
    if crease:                                                       # creases of heavy cloth: thin crooked ridges, rubbed pale where they stand up
        w1 = N.math('ABSOLUTE', N.sub(N.noise(N.vscale(pos, (1.0, 1.0, 0.62)), creasesc * 0.46, 2, 0.40, 0.9), 0.5)); w2 = N.math('ABSOLUTE', N.sub(N.noise(N.vscale(pos, (0.7, 1.1, 1.2)), creasesc * 1.05, 2, 0.35, 0.6), 0.5)); where = N.ramp(N.noise(pos, creasesc * 0.36, 2), 0.50, 0.68)
        rid = N.add(N.mul(N.ramp(w1, 0.0, 0.105, 1, 0), where), N.mul(N.ramp(w2, 0.0, 0.12, 1, 0), N.mul(N.ramp(mid, 0.45, 0.62), 0.22))); bumps.append((rid, crease * 1.35))
        sk = 0.45 if scuff is None else scuff; rub_ = N.mul(N.ramp(N.noise(pos, 11.0, 5, 0.70), 0.50, 0.68), N.ramp(N.noise(pos, 85.0, 5, 0.75), 0.47, 0.64)); edge_ = N.mul(N.ramp(rid, 0.55, 1.0), N.ramp(fine, 0.40, 0.66))
        c = N.mix(N.mul(N.add(N.mul(rub_, 0.75), N.mul(edge_, 0.8)), sk, True), c, fadec or tuple(min(1, q * 1.9 + 0.018) for q in base))
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = aod; cav = N.ramp(ao.outputs['AO'], 0.95, 0.35)
    dm = N.mul(N.add(N.mul(cav, 0.55), N.mul(N.ramp(N.add(big, N.mul(mid, 0.5)), 0.66, 1.0), 0.6)), dirt, True)
    if low: hz = N.new('ShaderNodeSeparateXYZ'); N.link(pos, hz.inputs[0]); dm = N.maxv(dm, N.mul(N.ramp(N.add(hz.outputs[2], N.mul(N.sub(mid, 0.5), 0.10)), low[1], low[0]), low[2]))
    c = N.mix(dm, c, N.mix(0.8, c, dirtc)); r = N.add(N.mul(r, N.inv(dm)), N.mul(dm, 0.93))
    c, r, mt, dh = _decals(N, decals, pos, nor, c, r, mt, mid, fine)
    if crease: bumps.append((N.noise(pos, creasesc, 3, 0.45, 0.6), crease))
    if dh is not None: bumps.append((dh, 1.0))
    ns = None
    for hs, dist in bumps:
        b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 1.0; b.inputs['Distance'].default_value = dist; N.link(hs, b.inputs['Height'])
        if ns is not None: N.link(ns, b.inputs['Normal'])
        ns = b.outputs[0]
    N.link(ns, bsdf.inputs['Normal']); r = N.math('MINIMUM', N.math('MAXIMUM', r, 0.05), 1.0)
    N._in(bsdf.inputs['Base Color'], c); N._in(bsdf.inputs['Roughness'], r); N._in(bsdf.inputs['Metallic'], mt)
    MATS[name] = dict(mat=m, out=out, bsdf=bsdf, emitn=N.new('ShaderNodeEmission'), col=c, rough=r, metal=mt, tint=0.0, emit=None, N=N)
    return m


# ================================================================== the cloth solver (numpy: same result every time, no scene stepping)
def relax(X, T, E, L0, P0, pin, press, it=160, inner=5, bend=0.25, comp=0.05, damp=0.82):
    X = X.copy(); V = np.zeros_like(X); n = len(X); a, b = E[:, 0], E[:, 1]
    val = np.maximum(1, np.bincount(a, minlength=n) + np.bincount(b, minlength=n))[:, None].astype(float)
    acc = lambda D: np.stack([np.bincount(b, D[:, k], n) - np.bincount(a, D[:, k], n) for k in range(3)], 1)
    for k in range(it):
        f = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]); N_ = np.zeros_like(X)
        for c in range(3):
            for ax in range(3): N_[:, ax] += np.bincount(T[:, c], f[:, ax], n)
        N_ /= np.maximum(np.linalg.norm(N_, axis=1, keepdims=True), 1e-12)
        V = V * damp + N_ * press * (1 - pin); Y = X + V
        for _ in range(inner):
            d = Y[b] - Y[a]; l = np.maximum(np.linalg.norm(d, axis=1), 1e-9); s = (l - L0) / l; s = np.where(s > 0, s, s * comp)
            Y -= acc(d * (s * 0.5)[:, None]) / val * 1.9
            lap = acc(Y[a] - Y[b]) if False else (np.stack([np.bincount(a, Y[b][:, q], n) + np.bincount(b, Y[a][:, q], n) for q in range(3)], 1) / val - Y)
            Y += lap * bend * 0.18 * (1 - pin); Y += (P0 - Y) * pin
        V = Y - X; X = Y
    return X


def smooth_path(P, ds):
    """Catmull-Rom through the points, then even steps of ~ds."""
    P = [Vector(p) for p in P]
    if len(P) > 2:
        Q = []
        for i in range(len(P) - 1):
            p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
            for k in range(10):
                t = k / 10; Q.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
        P = Q + [P[-1]]
    return even(P, ds)


def even(P, ds):
    P = [Vector(p) for p in P]; run = [0.0]
    for a, b in zip(P, P[1:]): run.append(run[-1] + (b - a).length)
    n = max(1, round(run[-1] / ds)); out = []; j = 0
    for i in range(n + 1):
        s = run[-1] * i / n
        while j < len(P) - 2 and run[j + 1] < s: j += 1
        k = run[j + 1] - run[j]; out.append(P[j].lerp(P[j + 1], (s - run[j]) / k if k > 1e-9 else 0))
    return out


class Gear(Prop):
    def __init__(self, name, seed=1, flip=False, yaw=0.0):
        super().__init__(name, 1.0, (), seed); self.twins_ = []; self.flip = flip; self.gain = 0.85; self.rng = np.random.default_rng(seed * 101 + sum(map(ord, name)))

    # ---- what things are sewn to
    def tree(self, *obs):
        """Surface of finished objects in three space -> near(p) = (point, normal); cast(p, dir)."""
        vs, fs = [], []
        for o in obs:
            k = len(vs); vs += [b2t(v.co) for v in o.data.vertices]; fs += [[i + k for i in p.vertices] for p in o.data.polygons]
        t = BVHTree.FromPolygons(vs, fs); return t

    def on(self, t, p, d=(0, 0, 1)):
        """Point of the surface seen from direction d at p: (place, normal)."""
        d = Vector(d).normalized(); h = t.ray_cast(Vector(p) + d * 0.6, -d)
        if h[0] is None: h = t.find_nearest(Vector(p))
        n = h[1]; return h[0], (n if n.dot(d) >= -0.2 else -n)

    # ---- bags
    def soft(self, c, size, material, r=0.03, res=0.0105, slack=0.045, press=0.0006, pin=0.9, it=140, shape=None, hold=('back',), mats=None, part=None, dens=1.0, bend=0.25, rot=None, rough=0.004, rxy=None, fold=0.0100, ff=10.0, puff=None):
        """Filled bag. shape(x, y, z in -1…1 of the box, Vector) -> Vector: tapers and curves, before filling. hold: faces that stay flat.
        mats(Vector, face) -> index into the material list."""
        slack *= 0.20; press *= 0.30                                     # (values of the first drafts: bags are filled, not blown up)
        w, h, d = size; n = [max(3, round(s / res)) for s in size]; idx = {}; P = []; G0 = []; F = []; side = []
        def vid(i, j, k):
            q = (i, j, k)
            if q not in idx: idx[q] = len(P); P.append([(i / n[0] - 0.5) * w, (j / n[1] - 0.5) * h, (k / n[2] - 0.5) * d]); G0.append((i, j, k))
            return idx[q]
        for ax in range(3):
            o1, o2 = (ax + 1) % 3, (ax + 2) % 3
            for s in (0, n[ax]):
                for a in range(n[o1]):
                    for b in range(n[o2]):
                        q = []
                        for da, db in ((0, 0), (1, 0), (1, 1), (0, 1)):
                            e = [0, 0, 0]; e[ax] = s; e[o1] = a + da; e[o2] = b + db; q.append(vid(*e))
                        F.append(q if s else q[::-1]); side.append(ax * 2 + (1 if s else 0))
        flat = np.array(P); half = np.array(size) / 2; rr = min(r, *(half * 0.98)); q = np.clip(flat, -(half - rr), half - rr); e = flat - q; L = np.linalg.norm(e, axis=1, keepdims=True); X = np.where(L > 1e-9, q + e / np.maximum(L, 1e-9) * rr, flat)
        near = np.sort((half - np.abs(flat)) / 1.0, axis=1)[:, 1]                    # how far from the closest seam of the pattern
        if rxy:                                                      # (top, bottom): large corners of the front as it is cut; squares are pressed into quarter discs
            for top, R0 in ((1, rxy[0]), (0, rxy[1])):
                if R0 <= 0: continue
                ax_, ay = half[0] - np.abs(X[:, 0]), (half[1] - X[:, 1]) if top else (half[1] + X[:, 1]); k = (ax_ < R0) & (ay < R0); a_, b_ = 1 - ax_[k] / R0, 1 - ay[k] / R0; f_ = np.maximum(a_, b_) / np.maximum(np.hypot(a_, b_), 1e-9)
                X[k, 0] = np.sign(X[k, 0]) * (half[0] - R0 + a_ * f_ * R0); X[k, 1] = (1 if top else -1) * (half[1] - R0 + b_ * f_ * R0)
        if shape: X = np.array([shape(f[0] / half[0], f[1] / half[1], f[2] / half[2], Vector(x))[:] for f, x in zip(flat, X)])
        F = np.array(F); side = np.array(side)
        T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]], F[:, [0, 2]], F[:, [1, 3]]]); E = np.unique(np.sort(E, 1), axis=0)
        L0 = np.linalg.norm(X[E[:, 0]] - X[E[:, 1]], axis=1)
        mp = (X[E[:, 0]] + X[E[:, 1]]) / 2; ph = self.rng.uniform(0, 9, 3); wob = np.sin(mp[:, 0] * 31 + ph[0]) * np.sin(mp[:, 1] * 27 + ph[1]) * np.sin(mp[:, 2] * 34 + ph[2])
        W = np.where(near < res * 0.8, pin, np.where(near < res * 1.8, pin * 0.12, 0.0))
        fid = {'left': 0, 'right': 1, 'bottom': 2, 'top': 3, 'back': 4, 'front': 5}
        for hname in hold: W[np.unique(F[side == fid[hname]])] = np.maximum(W[np.unique(F[side == fid[hname]])], 0.55)
        loose = 1 - np.maximum(W[E[:, 0]], W[E[:, 1]]); L0 = L0 * (1 + loose * (slack * (1 + 0.8 * wob)))
        X1 = relax(X + self.rng.normal(0, rough * 0.25, X.shape) * (1 - W)[:, None], T, E, L0, X, W[:, None], press, it, bend=bend) if it else X
        dv_ = X1 - X; far = float(np.linalg.norm(dv_, axis=1).max()); lim = puff if puff is not None else 0.0055 + 0.045 * min(size); X1 = X + dv_ * min(1.0, lim / max(far, 1e-9))    # filled, not blown up: the cut of the bag stays what it was drawn as
        if fold:                                                     # the folds of heavy cloth: soft ridges running from the corners, small puckers along the seams
            f3 = np.cross(X1[T[:, 1]] - X1[T[:, 0]], X1[T[:, 2]] - X1[T[:, 0]]); NV = np.stack([sum(np.bincount(T[:, c_], f3[:, k_], len(X1)) for c_ in range(3)) for k_ in range(3)], 1); NV /= np.maximum(np.linalg.norm(NV, axis=1, keepdims=True), 1e-12); o_ = Vector(self.rng.uniform(-9, 9, 3)); R1 = Euler((0.5, 0.3, 0.7)).to_matrix(); R2 = Euler((-0.4, 0.6, -0.8)).to_matrix(); D_ = np.zeros(len(X1))
            for i, q_ in enumerate(X1):
                v_ = Vector(q_); a_ = R1 @ v_; b_ = R2 @ v_; r1 = max(0.0, 1 - 2.6 * abs(mnoise.noise(Vector((a_.x * ff, a_.y * ff * 0.42, a_.z * ff)) + o_))); r2 = max(0.0, 1 - 2.6 * abs(mnoise.noise(Vector((b_.x * ff * 1.7, b_.y * ff * 0.6, b_.z * ff * 1.7)) - o_))); k_ = 0.35 + 0.65 * max(0.0, min(1.0, 0.5 + 1.6 * mnoise.noise(v_ * 7 + o_)))
                D_[i] = (r1 ** 1.6 * 0.62 + r2 ** 1.6 * 0.38) * k_ * min(1.0, near[i] / 0.014) * (0.22 + 1.05 * math.exp(-((near[i] - 0.022) / 0.034) ** 2)) + 0.07 * math.exp(-((near[i] - 0.010) / 0.009) ** 2) * math.sin((q_[0] + q_[1] + q_[2]) * 260 + 3 * mnoise.noise(v_ * 20))
            for hname in hold: D_[np.unique(F[side == fid[hname]])] *= 0.15
            X1 = X1 + NV * (D_ * fold)[:, None]
        M = Matrix.Translation(Vector(c)) @ (Euler(rot, 'XYZ').to_matrix().to_4x4() if rot else Matrix())
        bm = bmesh.new(); lay = bm.loops.layers.uv.new('src'); vs = [bm.verts.new(M @ Vector(p)) for p in X1]; ou, ov = self.R.random() * 3, self.R.random() * 3; half6 = [(1, 2), (1, 2), (2, 0), (2, 0), (0, 1), (0, 1)]
        for f, s in zip(F, side):
            fc = bm.faces.new([vs[i] for i in f]); fc.smooth = True; a, b = ((2, 1), (2, 1), (0, 2), (0, 2), (0, 1), (0, 1))[s]
            if mats: fc.material_index = mats(M @ Vector(flat[f].mean(0)), ('left', 'right', 'bottom', 'top', 'back', 'front')[s])
            for l, i in zip(fc.loops, f): l[lay].uv = (flat[i][a] + ou, flat[i][b] + ov)
            for ed in fc.edges: ed.tag = ed.tag
        sid = {}                                                     # atlas seams: the borders of the six cut pieces
        for fc, s in zip(bm.faces, side): sid[fc] = s
        for ed in bm.edges: ed.seam = len({sid[f] for f in ed.link_faces}) > 1
        me = bpy.data.meshes.new(self.name); bm.transform(C3); bm.normal_update(); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(ob)
        for q in (material if isinstance(material, (list, tuple)) else [material]): me.materials.append(q)
        ob['bev'] = 0.0; ob['sharp'] = 180; ob['seams'] = 1; ob['dens'] = dens; self.parts.setdefault(part or self.cur, []).append(ob); return ob

    # ---- webbing and tape
    def strip(self, pts, width, material, body=None, d=None, th=0.0018, ds=0.011, nrm=None, lift=0.0, bulge=None, part=None, dens=1.0, curve=True, closed=False, edge=0.0005, taut=0):
        """Band along pts. body = tree(): lies on it, looked for from direction d (or the closest point). nrm: fixed normal for free bands. bulge = (pitch, height): loops between bar tacks."""
        P = smooth_path(pts, ds) if curve else even(pts, ds); m = len(P); K = []; hw = width / 2
        if body:
            for p in P: q, n = self.on(body, p, d(p) if callable(d) else d) if d else (lambda h: (h[0], h[1]))(body.find_nearest(p)); K.append([q, n.normalized()])
            NN = [sum((K[j][1] for j in range(max(0, i - 2), min(m, i + 3))), Vector()).normalized() for i in range(m)]; Q = [k[0].copy() for k in K]
            for _ in range(taut):                                    # a strap under tension bridges the hollows
                for i in range(1, m - 1):
                    g_ = ((Q[i - 1] + Q[i + 1]) / 2 - Q[i]).dot(NN[i])
                    if g_ > 0: Q[i] = Q[i] + NN[i] * g_
            if taut: NN = [sum((NN[j] for j in range(max(0, i - 2), min(m, i + 3))), Vector()).normalized() for i in range(m)]
        else: Q = P; NN = [Vector(nrm(i / (m - 1)) if callable(nrm) else nrm).normalized() for i in range(m)]
        bm = bmesh.new(); lay = bm.loops.layers.uv.new('src'); rows = []; run = 0.0; R = []; ES = []
        for i in range(m):
            t = (Q[min(m - 1, i + 1)] - Q[max(0, i - 1)]).normalized(); n = (NN[i] - t * NN[i].dot(t)).normalized(); s = t.cross(n); run += (Q[i] - Q[i - 1]).length if i else 0
            e = [Q[i] - s * hw, Q[i], Q[i] + s * hw]
            if body and not taut:
                for k in range(3):
                    h = body.ray_cast(e[k] + n * 0.03, -n, 0.06)
                    if h[0] is not None: e[k] = h[0]
                hm = max((q - Q[i]).dot(n) for q in e); e = [q + n * (hm - (q - Q[i]).dot(n)) * 0.55 for q in e]      # stiffer than the cloth below
            ES.append((e, n, s, run))
        if body and not taut and m > 4:                              # sewn by machine: the edges run true over the small puckers of the cloth
            for _ in range(3):
                H_ = [[((ES[i - 1][0][k] + ES[i + 1][0][k]) / 2 - ES[i][0][k]).dot(ES[i][1]) * 0.5 for k in range(3)] for i in range(1, m - 1)]
                for i in range(1, m - 1): ES[i] = ([ES[i][0][k] + ES[i][1] * (H_[i - 1][k] + 0.00012) for k in range(3)], *ES[i][1:])
        for i, (e, n, s, run) in enumerate(ES):
            up = lift + (bulge[1] * abs(math.sin(PI * run / bulge[0])) ** 0.6 if bulge else 0); top = [q + n * (th + up) for q in e]; lo = [q + n * (up - 0.0004 if bulge or not body else -0.0008) for q in e]
            rows.append([bm.verts.new(q) for q in (lo[0], e[0] + n * (th * 0.55 + up) - s * edge, top[0] + s * edge, top[1] + n * th * 0.12, top[2] - s * edge, e[2] + n * (th * 0.55 + up) + s * edge, lo[2])]); R.append(run)
        U = [-hw - th, -hw - th / 2, -hw, 0, hw, hw + th / 2, hw + th]
        def face(a, b, c_, e_, uv):
            f = bm.faces.new((a, b, c_, e_)); f.smooth = True
            for l, q in zip(f.loops, uv): l[lay].uv = q
        for i in range(m - 1):
            A, B = rows[i], rows[i + 1]
            for k in range(6): face(A[k], A[k + 1], B[k + 1], B[k], ((U[k], R[i]), (U[k + 1], R[i]), (U[k + 1], R[i + 1]), (U[k], R[i + 1])))
            if not body or bulge: face(A[6], A[0], B[0], B[6], ((hw + th, R[i]), (hw + th + hw * 0.5, R[i]), (hw + th + hw * 0.5, R[i + 1]), (hw + th, R[i + 1])))     # the underside has its own (narrow) place in the atlas
        for A, r_ in ((rows[0], R[0]), (rows[-1], R[-1])):
            f = bm.faces.new(A if A is rows[-1] else A[::-1]);
            for l in f.loops: l[lay].uv = (U[A.index(l.vert)], r_)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(self.name); bm.transform(C3); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(material); mark_sharp(me, 62); ob['bev'] = 0.0; ob['sharp'] = 62; ob['strip'] = 1; ob['dens'] = dens
        self.parts.setdefault(part or self.cur, []).append(ob); ob['len'] = R[-1]; return ob

    def boxx(self, w, h, thread, z=0.0, r=0.00055):
        """Box stitch with its cross (xy, face +z)."""
        a, b = w / 2, h / 2; return [self.strip([(x0, y0, z), (x1, y1, z)], 0.0012, thread, nrm=(0, 0, 1), th=0.0007, ds=0.02, curve=False) for x0, y0, x1, y1 in ((-a, -b, a, -b), (a, -b, a, b), (a, b, -a, b), (-a, b, -a, -b), (-a, -b, a, b), (-a, b, a, -b))]

    def loft(self, rings, material, part=None, cap=True, sharp=60, seams=(), dens=1.0, close=False):
        """Skin over closed rings of equal point count (three space)."""
        bm = bmesh.new(); lay = bm.loops.layers.uv.new('src'); V = [[bm.verts.new(p) for p in r] for r in rings]; n = len(rings[0]); run = 0.0; ou = self.R.random() * 3; per = [0.0]; mid = rings[len(rings) // 2]
        for i in range(n): per.append(per[-1] + (Vector(mid[i]) - Vector(mid[(i + 1) % n])).length)
        m = len(V)
        for k in range(m if close else m - 1):
            A, B = V[k], V[(k + 1) % m]; L = sum((a.co - b.co).length for a, b in zip(A, B)) / n
            for i in range(n):
                j = (i + 1) % n; f = bm.faces.new((A[i], A[j], B[j], B[i])); f.smooth = True
                for l, q in zip(f.loops, ((per[i], run), (per[i + 1], run), (per[i + 1], run + L), (per[i], run + L))): l[lay].uv = (q[0] + ou, q[1])
            run += L
        if cap and not close:
            for R_ in (V[0], V[-1]):
                f = bm.faces.new(R_)
                for i, l in enumerate(f.loops): l[lay].uv = (l.vert.co.x + ou, l.vert.co.y)
        for k in seams:                                             # a cut along the length for the atlas
            for a in range(m - 1):
                e = bm.edges.get((V[a][k], V[a + 1][k])); e.seam = True
        if cap and seams:
            for R_ in (V[0], V[-1]):
                for i in range(n): bm.edges.get((R_[i], R_[(i + 1) % n])).seam = True
        ob = self._finish(bm, material, 0, 1, sharp, part); ob['dens'] = dens
        if seams: ob['seams'] = 1
        return ob

    def pad(self, pts, width, thick, material, nrm, ds=0.012, n=20, taper=None, part=None, puff=0.15, dens=1.0, m2=None):
        """Padded strap: flat rounded section swept along a smooth path. width / taper(t) -> factor; nrm(t) = outward normal."""
        P = smooth_path(pts, ds); m = len(P); rings = []
        for i, p in enumerate(P):
            t = i / (m - 1); tg = (P[min(m - 1, i + 1)] - P[max(0, i - 1)]).normalized(); q = Vector(nrm(t)) if callable(nrm) else Vector(nrm); q = (q - tg * q.dot(tg)).normalized(); s = tg.cross(q); k = (taper(t) if taper else 1.0); endk = min(1.0, 0.35 + 7 * min(t, 1 - t))
            ring = []
            for a in range(n):
                an = TAU * a / n; ca, sa = math.cos(an), math.sin(an); x = math.copysign(abs(ca) ** 0.55, ca) * width / 2 * k * min(1, 0.72 + 4 * min(t, 1 - t)); z = math.copysign(abs(sa) ** 0.75, sa) * thick / 2 * endk * (1 + puff * (1 - abs(ca) ** 3) - 0.35 * abs(ca) ** 4); ring.append(p + s * x + q * z)
            rings.append(ring)
        ob = self.loft(rings, material, part, seams=(0, n // 2), sharp=75, dens=dens)
        if m2:                                                       # the side that is worn against the body
            ob.data.materials.append(m2); C = [b2t(v.co) for v in ob.data.vertices]
            for f in ob.data.polygons:
                i = min(len(f.vertices) and f.vertices[0] // n, m - 1); t = i / (m - 1); tg = (P[min(m - 1, i + 1)] - P[max(0, i - 1)]).normalized(); q = Vector(nrm(t)) if callable(nrm) else Vector(nrm); q = (q - tg * q.dot(tg)).normalized()
                if (b2t(f.center) - P[i]).dot(q) < -thick * 0.12: f.material_index = 1
        return ob

    # ---- hard parts, cut flat
    def board(self, pts, th, material, bev=0.0015, seg=2, holes=(), z=0.0, step=0.014, part=None, dome=None, sharp=35, dens=1.0):
        """Plate lying in xy, its face towards +z: outline pts, thickness th from z. step = how finely it is cut so that it can be bent; dome(x, y) -> z offset."""
        ob = self.prism(pts, 'z', z, z + th, material, bev=bev, seg=seg, part=part, sharp=sharp)
        for h in holes: ob = self.cut(ob, self.prism(h, 'z', z - 0.01, z + th + 0.02, material, bev=0, part=''))
        bevel(ob)
        if step:
            bm = bmesh.new(); bm.from_mesh(ob.data); xs = [v.co.x for v in bm.verts]; ys = [v.co.z for v in bm.verts]
            for lo, hi, no in ((min(xs), max(xs), (1, 0, 0)), (min(ys), max(ys), (0, 0, 1))):
                k = int((hi - lo) / step)
                for c in sorted({round(lo + (hi - lo) * i / (k + 1), 7) for i in range(1, k + 1)} | ({0.0} if no[0] and lo < -1e-3 and hi > 1e-3 else set())): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(c, 0, 0) if no[0] else (0, 0, c), plane_no=no, dist=1e-6)
            if dome:
                for v in bm.verts: v.co.y -= dome(v.co.x, v.co.z)
            bm.to_mesh(ob.data); bm.free(); mark_sharp(ob.data, sharp)
        ob['dens'] = dens; return ob

    def wrap(self, obs, fn):
        """Move every point of finished objects: fn(Vector three) -> Vector three (bend a flat assembly round the body)."""
        for o in (obs if isinstance(obs, (list, tuple)) else [obs]):
            bevel(o); c = sum((b2t(v.co) for v in o.data.vertices), Vector()) / len(o.data.vertices); e = 0.002; q = fn(c); turned = (fn(c + Vector((e, 0, 0))) - q).cross(fn(c + Vector((0, e, 0))) - q).dot(fn(c + Vector((0, 0, e))) - q) < 0
            for v in o.data.vertices: v.co = t2b(fn(b2t(v.co)))
            if turned: o.data.flip_normals()                         # fn is a mirror image: keep the faces looking outwards
            o.data.update()
        return obs

    def drape(self, obs, t, d=(0, 0, 1), lift=0.0, up=(0, 1, 0), at=(0, 0, 0), sm=0.012):
        """Lay a flat assembly (xy, face +z) on the surface t as seen from d: x runs to the right, y along up, z stands off it."""
        d = Vector(d).normalized(); u = (Vector(up) - d * d.dot(Vector(up))).normalized(); r = u.cross(d); at = Vector(at); C_ = {}
        def hit(x, y):
            k = (round(x * 500), round(y * 500))
            if k not in C_:
                hs = [self.on(t, at + r * (x + a) + u * (y + b), d) for a, b in ((0, 0), (sm, 0), (-sm, 0), (0, sm), (0, -sm))]; zc = hs[0][0].dot(d); ok = [h for h in hs if abs(h[0].dot(d) - zc) < 0.05]; C_[k] = (sum((h[0].dot(d) for h in ok)) / len(ok), sum((h[1] for h in ok), Vector()).normalized())
            return C_[k]
        def f(v): h, n = hit(v.x, v.y); q = at + r * v.x + u * v.y; return q + d * (h - q.dot(d)) + n * (v.z + lift)
        return self.wrap(obs, f)

    def tufts(self, pts, material, L=0.016, w=0.0035, part=None, jit=0.35):
        """Hair: one three-sided blade per (place, normal, lie), all on the same few texels."""
        bm = bmesh.new(); lay = bm.loops.layers.uv.new('src'); R = self.R
        for p, n, lie in pts:
            p, n, lie = Vector(p), Vector(n).normalized(), Vector(lie); dr = (n * 0.45 + lie.normalized() + Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1))) * jit).normalized(); s = dr.cross(n).normalized(); l = L * R.uniform(0.6, 1.25); b = [bm.verts.new(p + s * w * 0.5 - n * 0.002), bm.verts.new(p - s * w * 0.5 - n * 0.002), bm.verts.new(p + n * w * 0.6)]; m_ = [bm.verts.new(q.co + dr * l * 0.55 + n * l * 0.06 - (q.co - p) * 0.35) for q in b]; tip = bm.verts.new(p + dr * l - n * l * 0.10)
            for i in range(3):
                j = (i + 1) % 3
                for vs, uv in (((b[i], b[j], m_[j], m_[i]), ((0, 0), (w, 0), (w, L / 2), (0, L / 2))), ((m_[i], m_[j], tip), ((0, L / 2), (w, L / 2), (w / 2, L)))):
                    f = bm.faces.new(vs); f.smooth = True
                    for lp, q in zip(f.loops, uv): lp[lay].uv = (q[0] + i * w, q[1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(self.name); bm.transform(C3); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(material); ob['bev'] = 0.0; ob['sharp'] = 180; ob['strip'] = 1; ob['shared'] = len(pts); self.parts.setdefault(part or self.cur, []).append(ob); return ob

    def horn(self, pts, r0, r1, material, n=14, ds=0.014, part=None, ridge=0.0, flat=1.0, sharp=70, dens=1.0):
        """Tapering horn, claw or cable along a smooth path; ridge: growth rings."""
        P = smooth_path(pts, ds); m = len(P); rings = []; up = None
        for i, p in enumerate(P):
            t = i / (m - 1); d = (P[min(m - 1, i + 1)] - P[max(0, i - 1)]).normalized(); up = d.orthogonal().normalized() if up is None else (up - d * up.dot(d)).normalized(); v = d.cross(up); r = lerp(r0, r1, t ** 1.25) * (1 + ridge * math.sin(i * 2.4) * (1 - t)); rings.append([p + (up * math.cos(TAU * k / n) + v * math.sin(TAU * k / n) * flat) * r for k in range(n)])
        return self.loft(rings, material, part, seams=(0,), sharp=sharp, dens=dens)

    def put(self, obs, M, part=None):
        """Another copy of finished objects under matrix M (three space); it shares their texels."""
        for o in (obs if isinstance(obs, (list, tuple)) else [obs]): self.twins_.append((o, M, part or self.cur))

    def mir(self, obs, part=None): self.put(obs, Matrix.Diagonal((-1, 1, 1, 1)), part)

    def move(self, obs, M):
        for o in (obs if isinstance(obs, (list, tuple)) else [obs]): bevel(o); o.data.transform(C3 @ M @ C3.inverted())
        return obs


def frame(p, n, up=(0, 1, 0)):
    """Matrix that stands a part made in xy (face +z) at p, looking along n."""
    n = Vector(n).normalized(); u = Vector(up); r = u.cross(n); r = r.normalized() if r.length > 1e-5 else Vector((1, 0, 0)); u = n.cross(r); M = Matrix((r, u, n)).transposed().to_4x4(); M.translation = Vector(p); return M


# ================================================================== finish: unwrap, bake, export
def uniq(G): return [o for L in G.parts.values() for o in L]


def unwrap(G, S, margin=3.0):
    obs = uniq(G); vl = bpy.context.view_layer
    for i, o in enumerate(obs):
        bevel(o); me = o.data
        at = me.attributes.get('opos') or me.attributes.new('opos', 'FLOAT_VECTOR', 'POINT'); b = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', b); at.data.foreach_set('vector', b)
        a = me.uv_layers.get('atlas') or me.uv_layers.new(name='atlas'); me.uv_layers.active = a; a.active_render = True
        for q in bpy.data.objects: q.select_set(False)
        o.select_set(True); vl.objects.active = o; L = np.empty(len(me.loops) * 2, np.float32)
        if o.get('strip'): me.uv_layers['src'].data.foreach_get('uv', L)
        else:
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
            if o.get('seams'): bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.0)
            else: bpy.ops.uv.smart_project(angle_limit=RAD(50), island_margin=0.0, area_weight=0.3, correct_aspect=True, scale_to_bounds=False)
            if o.get('seams'): bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
            bpy.ops.object.mode_set(mode='OBJECT'); me = o.data; me.uv_layers['atlas'].data.foreach_get('uv', L)
        uv = L.reshape(-1, 2); me.calc_loop_triangles(); k = len(me.loop_triangles); T = np.empty(k * 3, np.int32); me.loop_triangles.foreach_get('loops', T); T = T.reshape(-1, 3); V = np.empty(k * 3, np.int32); me.loop_triangles.foreach_get('vertices', V); V = V.reshape(-1, 3); co = b.reshape(-1, 3)
        a3 = np.linalg.norm(np.cross(co[V[:, 1]] - co[V[:, 0]], co[V[:, 2]] - co[V[:, 0]]), axis=1).sum(); d1, d2 = uv[T[:, 1]] - uv[T[:, 0]], uv[T[:, 2]] - uv[T[:, 0]]; a2 = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum()
        uv = (uv - uv.min(0)) / math.sqrt(o.get('shared', 1)) * math.sqrt(a3 / max(a2, 1e-12)) * 0.2 * o.get('dens', 1.0) * (1.0 if o.get('strip') else 1.0); uv[:, 0] += (i % 40) * 4.0; uv[:, 1] += (i // 40) * 4.0; me.uv_layers['atlas'].data.foreach_set('uv', uv.astype(np.float32).ravel())
    for q in bpy.data.objects: q.select_set(q in obs)
    vl.objects.active = obs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', merge_overlap=True, margin_method='FRACTION', margin=margin / S, shape_method='CONCAVE', scale=True); bpy.ops.object.mode_set(mode='OBJECT')


def twins(G):
    out = []
    for o, M, part in G.twins_:
        c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); c.data.transform(C3 @ M @ C3.inverted())
        if M.determinant() < 0: c.data.flip_normals()
        c['part'] = part; out.append(c)
    return out


def bake(G, tw, S, ao_samples=24, aod=0.18, aomul=0.35):
    sc = bpy.context.scene; B = S * 2; sc.render.engine = 'CYCLES'; use_gpu(sc); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = aod; sc.render.bake.margin = max(6, B // 170); sc.render.bake.use_clear = True
    tgt = bpy.data.images.new('bake', B, B, alpha=False, float_buffer=True); tgt.colorspace_settings.name = 'Non-Color'; obs = uniq(G); cp = []
    for o in obs:
        c = o.copy(); c.data = o.data.copy(); sc.collection.objects.link(c); cp.append(c)
        if o.get('shared'):                                          # blades on the same texels: only the first is baked, alone and in the open, or they blacken each other
            bm = bmesh.new(); bm.from_mesh(c.data); k = len(bm.faces) // o['shared']; bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=bm.faces[k:], context='FACES'); bmesh.ops.translate(bm, vec=(4, 0, 0), verts=bm.verts); bm.to_mesh(c.data); bm.free()
    used = {m.name for o in obs for m in o.data.materials}; info = {k: v for k, v in MATS.items() if v['mat'].name in used}; tn = {}
    for k, v in info.items(): t = v['mat'].node_tree.nodes.new('ShaderNodeTexImage'); t.image = tgt; v['mat'].node_tree.nodes.active = t; tn[k] = t
    for o in obs: o.hide_render = True
    J = join(cp)
    for o in bpy.data.objects: o.select_set(False)
    J.select_set(True); J.data.uv_layers.active = J.data.uv_layers['atlas']; bpy.context.view_layer.objects.active = J
    def px(): a = np.empty(B * B * 4, np.float32); tgt.pixels.foreach_get(a); a = a.reshape(S, 2, S, 2, 4)[..., :3].mean((1, 3)); return a
    def emit(key, dflt, samples):
        sc.cycles.samples = samples
        for v in info.values():
            N, em = v['N'], v['emitn']; sock = em.inputs['Color']; q = v.get(key)
            for l in list(sock.links): N.nt.links.remove(l)
            if q is None: q = dflt
            if isinstance(q, (int, float)): sock.default_value = (q, q, q, 1)
            elif isinstance(q, tuple): sock.default_value = (*q[:3], 1)
            else: N.link(q, sock)
            N.link(em.outputs[0], v['out'].inputs['Surface'])
        t = time.time(); bpy.ops.object.bake(type='EMIT'); print(f'  bake {key} {time.time() - t:.0f}s', flush=True); return px()
    col = emit('col', 0.5, 3); rough = emit('rough', 0.6, 2)[..., 0]; metal = emit('metal', 0.0, 2)[..., 0]; emi = emit('emit', 0.0, 4) if any(i['emit'] is not None for i in info.values()) else None
    for v in info.values(): v['dif'] = v['N'].new('ShaderNodeBsdfDiffuse'); v['N'].link(v['dif'].outputs[0], v['out'].inputs['Surface'])        # the shadow in the corners needs the shape only: a plain surface, or the noises of the cloth are worked out for every ray
    t = time.time(); sc.cycles.samples = ao_samples; bpy.ops.object.bake(type='AO'); ao = np.clip(px()[..., 0], 0, 1); print(f'  bake ao {time.time() - t:.0f}s', flush=True); t = time.time()
    for v in info.values(): v['N'].link(v['bsdf'].outputs[0], v['out'].inputs['Surface']); v['mat'].node_tree.nodes.remove(v.pop('dif'))
    sc.cycles.samples = 2; bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT'); print(f'  bake normal {time.time() - t:.0f}s', flush=True); nrm = px() * 2 - 1; nrm /= np.maximum(np.linalg.norm(nrm, axis=-1, keepdims=True), 1e-5)
    for k, v in info.items(): v['mat'].node_tree.nodes.remove(tn[k])
    bpy.data.objects.remove(J, do_unlink=True); bpy.data.images.remove(tgt)
    for o in obs: o.hide_render = False
    tos = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(np.clip(v, 0.0031308, 1), 1 / 2.4) - 0.055); alb = np.clip(col, 0, 1) * (1 - aomul + aomul * ao ** 1.3)[..., None] * (G.gain + (1 - G.gain) * np.clip(metal, 0, 1))[..., None]     # cloth is a shade deeper under the lamps of the game
    M = dict(color=tos(alb), normal=nrm * 0.5 + 0.5, orm=np.stack([ao, np.clip(rough, 0.05, 1), np.clip(metal, 0, 1)], -1))
    if emi is not None and emi.max() > 0.02: M['emit'] = tos(np.clip(emi, 0, 1))
    return M


def _mat(name, maps, S, tag):
    d = os.path.join(WORK, 'maps'); os.makedirs(d, exist_ok=True); ims = {}
    for k, a in maps.items():
        s = a.shape[0]; f = s // S; b = a if f == 1 else a.reshape(S, f, S, f, 3).mean((1, 3)); A = np.ones((S, S, 4), np.float32); A[..., :3] = b; im = bpy.data.images.new(f'{name}{tag}_{k}', S, S, alpha=False); cs = 'sRGB' if k in ('color', 'emit') else 'Non-Color'; im.colorspace_settings.name = cs; im.pixels.foreach_set(A.ravel())
        p = os.path.join(d, f'{name}{tag}_{k}.png'); im.filepath_raw = p; im.file_format = 'PNG'; im.save(); im.source = 'FILE'; im.filepath = p; im.reload(); im.colorspace_settings.name = cs; ims[k] = im
    m = bpy.data.materials.new(name + tag); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = Nodes(nt); out = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); N.link(b.outputs[0], out.inputs['Surface'])
    def T(k): n = N.new('ShaderNodeTexImage'); n.image = ims[k]; return n
    N.link(T('color').outputs[0], b.inputs['Base Color']); sp = N.new('ShaderNodeSeparateColor'); N.link(T('orm').outputs[0], sp.inputs[0]); N.link(sp.outputs[1], b.inputs['Roughness']); N.link(sp.outputs[2], b.inputs['Metallic'])
    nm = N.new('ShaderNodeNormalMap'); N.link(T('normal').outputs[0], nm.inputs['Color']); N.link(nm.outputs[0], b.inputs['Normal'])
    gn = bpy.data.node_groups.get('glTF Material Output') or bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')        # where the exporter looks for the occlusion
    if not gn.interface.items_tree: gn.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    g = nt.nodes.new('ShaderNodeGroup'); g.node_tree = gn; N.link(sp.outputs[0], g.inputs['Occlusion'])
    if 'emit' in ims: N.link(T('emit').outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
    return m


def export(G, tw, maps, S, most=88000, lo=(14000, 5000), out=None):
    """<id>.glb and <id>_lo.glb."""
    out = out or os.path.join(ROOT, 'art', 'gear'); os.makedirs(out, exist_ok=True); groups = {}
    for o in uniq(G): groups.setdefault(next(k for k, L in G.parts.items() if o in L), []).append(o)
    for o in tw: groups.setdefault(o['part'], []).append(o)
    full = []
    for part, L in groups.items():
        for o in L:
            n = len(o.data.polygons); o.data.polygons.foreach_set('material_index', np.zeros(n, np.int32)); o.data.materials.clear()
        o = join(L); o.name = o.data.name = G.name if part == 'body' else f'{G.name}.{part}'
        if 'src' in o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers['src'])
        for a in [a.name for a in o.data.attributes if a.name in ('opos',)]: o.data.attributes.remove(o.data.attributes[a])
        if G.flip: o.data.transform(Matrix.Rotation(PI, 4, 'Z'))
        full.append(o)
    n = sum(tris_of(o) for o in full)
    if n > most: [decimate(o, most / n) for o in full]; [o.data.validate() for o in full]; n = most
    def write(obs, path, q):
        for o in bpy.data.objects: o.select_set(o in obs)
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_draco_mesh_compression_enable=False, export_image_format='WEBP', export_image_quality=q,
                                  export_vertex_color='NONE', export_animations=False, export_extras=False, export_cameras=False, export_lights=False, export_tangents=False)
        print(f'[{G.name}] {os.path.basename(path)} {os.path.getsize(path) / 1048576:.2f} MB, tris {[tris_of(o) for o in obs]}', flush=True)
    m = _mat(G.name, maps, S, ''); [o.data.materials.append(m) for o in full]; write(full, os.path.join(out, G.name + '.glb'), 88); res = []
    m2 = _mat(G.name, maps, 512, '_lo')
    for k, ratio in enumerate(q / n for q in lo):
        for o in full:
            c = o.copy(); c.data = o.data.copy(); c['lod'] = o.name + (f'__{k}' if k else ''); bpy.context.scene.collection.objects.link(c); decimate(c, ratio); c.data.validate(); crisp(c.data, getattr(G, 'crisp', 48)); c.data.materials.clear(); c.data.materials.append(m2); res.append(c)
    for o in full: o.name = 'full_' + o.name; o.data.name = o.name
    for c in res: c.name = c.data.name = c['lod']
    write(res, os.path.join(out, G.name + '_lo.glb'), 84)


def crisp(me, ang=48):
    """Normals of a light copy from its own faces: those kept from the full model smear over the edges that are gone and plates look like cushions."""
    for a in [a.name for a in me.attributes if a.name == 'custom_normal']: me.attributes.remove(me.attributes[a])
    mark_sharp(me, ang)


VIEWS = ((0, 2), (90, 2), (180, 2), (35, 9))


def look(G, tw, views=VIEWS, size=620, samples=20, tag='', zoom=None):
    """Cycles pictures of the unbaked model on white, as in the drawings (front, side, back, three-quarter): <work>/look/<id>_<n>.png."""
    d = os.path.join(WORK, 'look'); os.makedirs(d, exist_ok=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; use_gpu(sc); sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = size; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.film_transparent = True
    w = bpy.data.worlds.new('look'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.9, 0.95, 1.0, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.34
    obs = uniq(G) + tw; vs = np.concatenate([np.array([v.co[:] for v in o.data.vertices][::5] or [o.data.vertices[0].co[:]]) for o in obs]); mn, mx = Vector(vs.min(0)), Vector(vs.max(0)); c = (mn + mx) / 2; r = (mx - mn).length / 2; hh = (mx - mn).z / 2
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; piv = bpy.data.objects.new('piv', None); sc.collection.objects.link(piv); piv.location = c; co.parent = piv; cam.ortho_scale = max(hh * 2, (mx - mn).x, (mx - mn).y) * 1.06 / (zoom[2] if zoom else 1)
    for (x, y, z), s, e, col in (((-1.5, -2.0, 2.6), 1.5, 92, (1, 0.96, 0.9)), ((2.4, -1.4, 1.0), 1.6, 24, (0.9, 0.95, 1)), ((1.8, 2.4, 1.6), 1.2, 64, (0.9, 0.95, 1)), ((-2.4, 1.8, 1.0), 1.0, 46, (1, 0.94, 0.86))):
        L = bpy.data.lights.new('a', 'AREA'); L.size = s * r * 2; L.energy = e * r * r * 4; L.color = col; lo = bpy.data.objects.new('a', L); sc.collection.objects.link(lo); lo.location = Vector((x, y, z)) * r * 1.6; lo.rotation_euler = (-lo.location).to_track_quat('-Z', 'Y').to_euler(); lo.parent = piv
    for k, (az, el) in enumerate(views):
        a, e = RAD(az), RAD(el); dr = Vector((0, -math.cos(e), math.sin(e))); co.location = dr * r * 5.3 + (Vector((zoom[0], 0, zoom[1])) * hh if zoom else Vector()); co.rotation_euler = (-dr).to_track_quat('-Z', 'Y').to_euler(); piv.rotation_euler = (0, 0, a); sc.render.filepath = os.path.join(d, f'{G.name}{tag}_{k}.png'); bpy.ops.render.render(write_still=True)


def main(fns):
    """Blender -b --factory-startup --python gear_x.py -- id… [look] [S=1024] [views=az,el;az,el] [size=620]"""
    argv = sys.argv[sys.argv.index('--') + 1:]; opt = dict(a.split('=', 1) for a in argv if '=' in a); S = int(opt.get('S', 2048)); res = float(opt.get('res', 1))
    for n in [a for a in argv if a in fns]:
        t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); PL._IMG.clear()
        try: G = fns[n]()
        except Exception: import traceback; traceback.print_exc(); continue
        print(f'[{n}] modelled {time.time() - t0:.0f}s, tris {sum(tris_of(o) for o in uniq(G))} + copies {sum(tris_of(o) for o, _, _ in G.twins_)}', flush=True)
        if 'look' in argv:
            for o in uniq(G): bevel(o); b = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', b); o.data.attributes.new('opos', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', b)
            look(G, twins(G), [tuple(map(float, v.split(','))) for v in opt['views'].split(';')] if 'views' in opt else VIEWS, int(opt.get('size', 620)), int(opt.get('spp', 20)), opt.get('tag', ''), tuple(map(float, opt['zoom'].split(','))) if 'zoom' in opt else None); print(f'[{n}] look {time.time() - t0:.0f}s', flush=True); continue
        unwrap(G, S); tw = twins(G); print(f'[{n}] unwrapped {time.time() - t0:.0f}s', flush=True); maps = bake(G, tw, S); export(G, tw, maps, S); print(f'[{n}] done {time.time() - t0:.0f}s', flush=True)
