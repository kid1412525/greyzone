# Backpacks. Blender -b --factory-startup --python tools/blender/gear_packs.py -- bp_assault [look] [S=2048]
# Built after the four-view drawings of the user (front, side, back, three-quarter). Written with the outside towards +z; x right, y up from the hips
# (shoulders at 0.52); the wearer's back is the plane z = 0. Turned to -z on export.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gearlib import *
from gear_parts import *

dec = lambda n: os.path.join(DEC, n + '.png')
RAY = lambda z0: (lambda p: (p[0], 0.0, p[2] - z0))                     # a strap round the pack: each point is looked for from outside
ease = lambda t: t * t * (3 - 2 * t)


def molle(G, t, mat, x0, x1, y, d=(0, 0, 1), w=0.025, z=0.3, pitch=0.038, axis='x', x=0):
    """One row of webbing with its loops, sewn on t. axis 'x': across the front · 'z': across a side (x0, x1 are then z, `x` the side)."""
    k = max(1, round(abs(x1 - x0) / pitch)); p = abs(x1 - x0) / k; f = (lambda a: (a, y, z)) if axis == 'x' else (lambda a: (x, y, a))
    return G.strip([f(x0), f((x0 + x1) / 2), f(x1)], w, mat, t, d, bulge=(p, 0.0022), ds=p / 4, curve=False)


class Set:
    """Repeated parts: place(key, maker, matrix) builds the first and copies the rest."""
    def __init__(self, G): self.G, self.m = G, {}
    def __call__(self, key, make, M, mirror=False):
        if key not in self.m: o = make(); self.G.move(o, M); self.m[key] = (o, M)
        else: o, M0 = self.m[key]; self.G.put(o, M @ M0.inverted())
        if mirror: o, M0 = self.m[key]; self.G.put(o, Matrix.Diagonal((-1, 1, 1, 1)) @ M @ M0.inverted())


def lay(t, q, n, L, sx=0.0, d=(0, 0, 1)):
    """Frame for something of length L that hangs down from q over the surface t: leans with the cloth, clears its highest point."""
    n = (Vector((n.x, n.y * 0.25, n.z)) + Vector((d[0], 0, d[2])).normalized() * 0.8).normalized(); P = []
    for i in range(1, 6): h = t.ray_cast(q + Vector((0, -L * i / 5, 0)) + n * 0.12, -n, 0.24); P.append((i / 5, 0.0 if h[0] is None else (h[0] - q).dot(n)))
    sl = max(-0.6 * L, min(1.2 * L, P[-1][1])); up = Vector((0, L, 0)) - n * sl; up = up.normalized(); nn = (n - up * n.dot(up)).normalized(); lift = max(0.0, max(h - sl * k for k, h in P)) + 0.0012
    return frame(q + nn * lift, nn, up=up + Vector((1, 0, 0)).cross(Vector((0, 1, 0))) * 0 + (nn.cross(up)) * sx)


def arch(hw, y0, y1, r, z, low=None):
    """Course of a zip over the top of a panel: up one side, round the corners, down the other."""
    up = [(-hw, lerp(y0, y1 - r, i / 6), z) for i in range(7)]; c = [(-hw + r - r * math.cos(RAD(15 * i)), y1 - r + r * math.sin(RAD(15 * i)), z) for i in range(1, 7)]; top = [(lerp(-hw + r, hw - r, i / 5), y1, z) for i in range(1, 5)]
    L = up + c; return L + top + [(-x, y, z_) for x, y, z_ in reversed(L)]


# ------------------------------------------------------------------ 中型アサルトパック「猟犬」
def bp_assault():
    G = Gear('bp_assault', seed=5, flip=True); G.gain = 0.70; K = 0.00086; X = lambda p: (p - 318) * K; Y = lambda p: 0.035 + (592 - p) * K; Z = lambda p: (1002 - p) * K; put = Set(G)
    C0 = (0.155, 0.088, 0.036); BR = (0.040, 0.026, 0.0185); BL = (0.026, 0.065, 0.168); TH = (0.30, 0.19, 0.090)
    can = cloth('can', C0, 'cordura', p=0.0019, rough=0.84, bump=0.00035, wdark=0.42, fade=0.55, fadec=(0.27, 0.175, 0.090), dirt=0.34, dirtc=(0.065, 0.042, 0.024), crease=0.0024, creasesc=17, low=(0.03, 0.12, 0.30), noisec=0.26, decals=[dict(img=dec('patch_run'), at=(X(318), Y(171), 0.25), n=(0, 0, 1), w=0.058, h=0.0415, rough=0.7, relief=0.0018, worn=0.08, depth=0.3)])
    can2 = cloth('can2', tuple(q * 0.90 for q in C0), 'cordura', p=0.0019, rough=0.84, bump=0.00035, wdark=0.42, fade=0.55, fadec=(0.27, 0.175, 0.090), dirt=0.36, dirtc=(0.065, 0.042, 0.024), crease=0.0026, creasesc=21, low=(0.03, 0.12, 0.35), noisec=0.26)
    web = cloth('web', BL, 'webbing', fade=0.55, fadec=(0.110, 0.190, 0.360), crease=0, wdark=0.55, stitch=(-0.0135, 0.0135), stitchc=(0.110, 0.180, 0.330)); web2 = cloth('web2', BR, 'webbing', fade=0.55, fadec=(0.095, 0.065, 0.048), crease=0, wdark=0.55)
    seam = cloth('seam', tuple(q * 0.86 for q in C0), 'cordura', p=0.0019, fade=0.7, fadec=(0.27, 0.175, 0.090), crease=0, stitch=(-0.0032, 0.0032), stitchc=TH); pipe = cloth('pipe', tuple(q * 0.62 for q in C0), 'plain', fade=0.9, fadec=(0.25, 0.16, 0.085), crease=0); thr = cloth('thr', TH, 'plain', fade=0, crease=0, dirt=0.1)
    zipm = cloth('zipb', (0.056, 0.035, 0.023), 'zip', fade=0.2, crease=0, bump=0.0011, p=0.0040); mesh = cloth('mesh', (0.056, 0.039, 0.030), 'mesh', p=0.0066, bump=0.0017, wdark=1.25, fade=0.35, fadec=(0.13, 0.098, 0.080), scuff=0.0, crease=0.0006, dirt=0.25); cord = cloth('cord', (0.085, 0.055, 0.034), 'lace', fade=0.5, crease=0, bump=0.0006)
    blu = cloth('canb', BL, 'cordura', p=0.0019, rough=0.84, bump=0.00035, wdark=0.42, fade=0.55, fadec=(0.110, 0.190, 0.360), dirt=0.30, dirtc=(0.055, 0.045, 0.034), crease=0.0026, creasesc=21, low=(0.03, 0.12, 0.30), noisec=0.26)       # side pockets and webbing in blue: the colour of its tier
    pl = poly('plb', (0.105, 0.078, 0.060), rough=0.46, wearc=(0.24, 0.185, 0.145)); gm = gunmetal(base=(0.075, 0.066, 0.060))
    # ---- main compartment: back part (to z .125) and the sloping front panel sewn on with the zip
    def s0(x, y, z, p): return Vector((p.x * (1 - 0.05 * max(0, y) ** 2), p.y + (0.010 * (1 - x * x) if y > 0 else 0) * y, p.z * (1 - 0.16 * ease(max(0, (y + 0.1) / 1.1)))))
    back = G.soft((X(322), (Y(592) + Y(52)) / 2, 0.066), (0.276, Y(52) - Y(592), 0.132), can2, r=0.022, rxy=(0.082, 0.030), shape=s0, slack=0.075, press=0.0008, rough=0.009)
    def s1(x, y, z, p): return Vector((p.x * (1 - 0.05 * max(0, y) ** 2), p.y + (0.010 * (1 - x * x) if y > 0 else 0) * y, p.z - 0.040 * ease(max(0, (y - 0.05) / 0.95)) + (0.008 * (1 - x * x) if z > 0 else 0)))
    front = G.soft((X(322), (Y(588) + Y(64)) / 2, 0.131), (0.256, Y(64) - Y(588), 0.060), can, r=0.020, rxy=(0.078, 0.030), shape=s1, slack=0.085, press=0.0010, rough=0.010, dens=1.12)
    TB, TF, TM = G.tree(back), G.tree(front), G.tree(back, front)
    # ---- lower pocket, a full cushion
    low = G.soft((X(321), (Y(597) + Y(296)) / 2, 0.170), (0.232, Y(296) - Y(597), 0.082), can, r=0.026, rxy=(0.050, 0.034), slack=0.095, press=0.0012, rough=0.010, dens=1.15, shape=lambda x, y, z, p: Vector((p.x, p.y, p.z + (0.010 * (1 - x * x) * (1 - y * y) if z > 0 else 0) - 0.012 * max(0, y) ** 2)))
    TL = G.tree(low); ALL = G.tree(back, front, low)
    # ---- zips: round the back part, round the front panel, over the lower pocket — each between two rows of stitched edge
    G.strip([(X(322) + x, y, z) for x, y, z in arch(0.145, Y(330), Y(46), 0.082, 0.070)], 0.0140, zipm, TB, ds=0.010, curve=False, lift=0.0012); G.strip([(X(322) + x, y, z) for x, y, z in arch(0.140, Y(520), Y(50), 0.082, 0.112)], 0.0155, zipm, TM, ds=0.010, curve=False, lift=0.0022)
    for dz, hw in ((0.050, 0.147), (0.089, 0.146)): G.strip([(X(322) + x, y, z) for x, y, z in arch(hw, Y(330), Y(45), 0.082, dz)], 0.0085, seam, TB, ds=0.010, curve=False, lift=0.0004)
    ed = lambda hw, y0, y1, r, off: [(X(322) + x, y, 0.3) for x, y, _ in arch(hw - off, y0, y1 - off, max(0.01, r - off), 0)]
    G.strip(ed(0.1275, Y(540), Y(62), 0.078, 0.012), 0.0085, seam, TF, (0, 0, 1), ds=0.010, curve=False); G.strip([(X(321) + x, y, 0.186) for x, y, _ in arch(0.118, Y(505), Y(296), 0.052, 0)], 0.0155, zipm, TL, ds=0.009, curve=False, lift=0.0014)
    G.strip([(X(321) + x, y, 0.3) for x, y, _ in arch(0.1025, Y(560), Y(312), 0.040, 0)], 0.0085, seam, TL, (0, 0, 1), ds=0.009, curve=False)
    for s in (1, -1): G.strip([(X(318 + 78 * s), Y(98), 0.3), (X(318 + 138 * s), Y(215), 0.3)], 0.0085, seam, TF, (0, 0, 1), ds=0.010, curve=False)                                     # the slanting darts of the top panel
    G.strip([(X(244), Y(97), 0.3), (X(392), Y(97), 0.3)], 0.0085, seam, TF, (0, 0, 1), ds=0.010, curve=False)
    b0 = [(X(322) + x, y) for x, y in rrect(0.214, Y(300) - Y(578), 0.036, 6, 0, (Y(300) + Y(578)) / 2)]; G.strip([(x, y, 0.3) for x, y in b0 if y < Y(430)][::-1], 0.0085, seam, TL, (0, 0, 1), ds=0.010, curve=False) if 0 else None
    G.strip([(X(190), Y(566), 0.3), (X(250), Y(571), 0.3), (X(318), Y(572), 0.3), (X(390), Y(571), 0.3), (X(450), Y(566), 0.3)], 0.0085, seam, TL, (0, 0, 1), ds=0.010)
    # ---- side pockets, open at the top, hem with a band
    dkin = cloth('dkin', (0.020, 0.013, 0.007), 'cordura', p=0.0019, fade=0, crease=0)
    pk = G.soft((0.1380, (Y(594) + Y(330)) / 2, 0.066), (0.036, Y(330) - Y(594), 0.122), [blu, dkin], mats=lambda v, f: int(f == 'top'), res=0.0088, r=0.010, slack=0.11, press=0.0011, hold=(), rough=0.011, pin=0.75, shape=lambda x, y, z, p: Vector((p.x + 0.005 * (1 - z * z) * (0.4 + 0.6 * max(0, y)) - 0.010 * abs(z) ** 5 - 0.004 * max(0, -y) ** 2, p.y + 0.010 * max(0, y) * (-z) - (0.030 if y > 0.99 and abs(x) < 0.6 and abs(z) < 0.95 else 0), p.z))); G.mir(pk); TP = G.tree(pk)
    hem = G.strip([(0.2, Y(338) + 0.010 * q, 0.066 - 0.062 * q) for q in (-0.86, -0.5, 0, 0.5, 0.9)], 0.010, seam, TP, (1, 0, 0), ds=0.010); G.mir(hem)
    TS = G.tree(back, front, low, pk)
    # ---- two compression straps right round the front, buckle in the middle, slide at both corners
    for y, xs, tr in ((Y(252), (X(166), X(470)), TM), (Y(465), (X(166), X(472)), TS)):
        w = 0.030; zc = 0.24; hw = 0.20; side = [(hw, y + 0.016, 0.014), (hw, y + 0.012, 0.060), (hw, y + 0.004, 0.105), (0.150, y + 0.001, 0.160)] if tr is TM else [(hw, y + 0.010, 0.012), (hw, y + 0.008, 0.060), (hw, y + 0.004, 0.110), (0.160, y + 0.001, 0.180)]
        L = side + [(0.110, y, zc), (0.055, y, zc), (0.0, y, zc)]; path = [Vector(p) for p in L] + [Vector((-p[0], p[1], p[2])) for p in reversed(L[:-1])]
        st = G.strip(path, w, web, tr, RAY(0.06), ds=0.0105, taut=40, lift=0.0012, th=0.0022); ts = G.tree(st); q, n = G.on(ts, (X(322), y, 0), (0, 0, 1)); put('sr', lambda: [*map(lambda o: (G.move(o, Matrix.Diagonal((1.14, 1.10, 1.1, 1))), o)[1], sr(G, pl, 0.030))], frame(q + n * 0.0008, n))
        for s, xx in ((1, xs[1]), (-1, xs[0])):
            q, n = G.on(ts, (xx, y, 0), (0.35 * s, 0, 1)); put('tri', lambda: slide(G, pl, 0.031, 0.0042, 0.030, 0.0042), frame(q + n * 0.0006, n))
            q, n = G.on(ts, (0.3 * s, y + 0.004, 0.098), (s, 0, 0)); put('tri', None, frame(q + n * 0.0006, n))
        for a in (X(322) + 0.048, X(322) - 0.048): G.strip([(a + 0.014, y, 0.3), (a, y, 0.3), (a - 0.014, y, 0.3)], w + 0.0015, web, ts, (0, 0, 1), th=0.0016, ds=0.007)                      # doubled ends
    # ---- pulls: pairs on the two big zips, single ones at the sides
    def hang(t, p, d, tilt=0.0, k='pull'): q, n = G.on(t, p, d); put(k, lambda: cords(G, gm, cord, 0.058), lay(t, q, n, 0.058, tilt, d))
    for dx, tl in ((-0.0135, 0.10), (0.0135, -0.06)): hang(TM, (X(320) + dx, Y(50), 0.120), (0, 1.0, 0.55), tl); hang(TL, (X(322) + dx, Y(301), 0.2), (0, 0.4, 1), tl)
    for s in (1, -1): hang(TB, (0.2 * s, Y(152), 0.070), (s, 0, 0.05), 0.0); hang(TM, (0.2 * s, Y(470), 0.112), (s, 0, 0.3), 0.0)
    # ---- small loops, feet, side tabs
    for a, b, y in ((210, 250, 553), (395, 438, 558)): G.strip([(X(a), Y(y), 0.3), (X((a + b) / 2), Y(y), 0.3), (X(b), Y(y), 0.3)], 0.014, web2, TL, (0, 0, 1), th=0.003)
    for s in (1, -1):
        for y, z, w, h in ((Y(182), 0.032, 0.026, 0.030), (Y(322), 0.082, 0.036, 0.016), (Y(566), 0.09, 0.040, 0.010)): G.strip([(0.3 * s, y, z - w / 2), (0.3 * s, y, z), (0.3 * s, y, z + w / 2)], h, web2, TS if y < 0.15 else TB, (s, 0, 0), th=0.0030)
    # ---- grab handle: broad band folded over, its feet under the seam
    hy = Y(52) - 0.006; H = [(X(245), hy - 0.006, 0.024), (X(250), hy + 0.014, 0.022), (X(276), hy + 0.033, 0.020), (X(320), hy + 0.0385, 0.019), (X(364), hy + 0.033, 0.020), (X(390), hy + 0.014, 0.022), (X(395), hy - 0.006, 0.024)]
    c0 = Vector((X(320), hy - 0.02, 0.02)); G.strip(H, 0.027, web, nrm=lambda t: (-math.cos(PI * t) * 1.0, math.sin(PI * t) + 0.15, 0), th=0.0085, edge=0.0024)
    # ---- the back: two columns of spacer mesh beside an open channel, cut to a V below
    def column(pts, th=0.020): o = G.board(soften(pts, 0.014), th, mesh, bev=0.009, seg=4, step=0.013, dens=0.95, dome=lambda x, y: 0); return G.move(o, Matrix.Rotation(PI, 4, 'Y'))
    for P in ([(0.008, 0.052), (0.055, 0.052), (0.057, 0.470), (0.008, 0.482)], [(0.061, 0.056), (0.106, 0.078), (0.120, 0.232), (0.061, 0.192)], [(0.063, 0.205), (0.118, 0.244), (0.116, 0.40), (0.086, 0.465), (0.063, 0.470)]): o = column(P); G.mir(o)
    bp = G.board(soften([(-0.120, 0.050), (0.120, 0.050), (0.128, 0.40), (0.095, 0.482), (-0.095, 0.482), (-0.128, 0.40)], 0.02), 0.007, mesh, bev=0.003, step=0.02, dens=0.7); G.move(bp, Matrix.Rotation(PI, 4, 'Y'))
    # ---- shoulder straps
    top, x0 = Y(62), 0.084; pts = [(x0 - 0.006, top - 0.034, -0.002), (x0, top + 0.004, -0.018), (x0 + 0.006, top + 0.016, -0.058), (x0 + 0.014, top - 0.010, -0.100), (x0 + 0.022, top - 0.080, -0.126), (x0 + 0.030, top - 0.165, -0.128), (x0 + 0.042, top - 0.245, -0.114), (x0 + 0.052, top - 0.292, -0.098)]
    PP = smooth_path(pts, 0.010)
    def nr(t): i = min(len(PP) - 1, max(0, round(t * (len(PP) - 1)))); return (PP[min(len(PP) - 1, i + 1)] - PP[max(0, i - 1)]).normalized().cross(Vector((1, 0, 0))).normalized()
    sg = 1 if nr(0.5).z < 0 else -1; N_ = lambda t: nr(t) * sg
    pad = G.pad(pts, 0.054, 0.018, can2, N_, taper=lambda t: 1.0 - 0.10 * t, m2=mesh, dens=1.0, puff=0.10); G.mir(pad); tp = G.tree(pad); at = lambda t, o=0.0, dx=0.0: PP[round(t * (len(PP) - 1))] + N_(t) * o + Vector((dx, 0, 0))
    for dx in (-0.0225, 0.0225): e = G.strip([at(i / 30, 0.03, dx * (1 - 0.1 * i / 30)) for i in range(1, 30)], 0.0065, seam, tp, ds=0.011, curve=False); G.mir(e)
    wb = G.strip([at(i / 30, 0.03) for i in range(1, 31)], 0.030, web2, tp, ds=0.0105, curve=False, bulge=(0.036, 0.0018)); G.mir(wb)
    t1 = 0.50; q = at(t1, 0.0125); M = frame(q, N_(t1), up=(0, 1, 0)); cov = G.board(soften([(-0.0245, -0.015), (0.0245, -0.015), (0.0245, 0.015), (-0.0245, 0.015)], 0.003), 0.0030, can, bev=0.0012, step=0); G.move(cov, M); G.mir(cov)
    dr = dring(G, pl, 0.028, 0.0026); G.move(dr, frame(at(0.60, 0.0135), N_(0.6))); [G.mir(o) for o in dr]
    bx = G.boxx(0.020, 0.022, thr, 0.0); G.move(bx, frame(at(0.90, 0.0148), N_(0.9))); [G.mir(o) for o in bx]
    e0 = Vector(pts[-1]); lk = ladder(G, pl, 0.030); G.move(lk, frame(e0 + Vector((0.003, -0.016, 0.000)), (0.1, 0.25, -1), up=(-0.16, 1, 0.25))); [G.mir(o) for o in lk]
    lw = G.strip([e0 + Vector((0.000, 0.012, -0.003)), e0 + Vector((0.006, -0.046, 0.034)), (x0 + 0.062, 0.100, -0.026), (x0 + 0.060, 0.058, 0.004)], 0.030, web, nrm=(0.16, -0.62, -1), th=0.0026); G.mir(lw); lo2 = slide(G, pl, 0.031, 0.0032, 0.034, 0.0034); G.move(lo2, frame((x0 + 0.062, 0.104, -0.030), (0.16, -0.62, -1), up=(0.05, 1, -0.62)) @ Matrix.Rotation(PI / 2, 4, 'Z')); [G.mir(o) for o in lo2]
    tl = G.strip([e0 + Vector((0.003, -0.016, -0.007)), e0 + Vector((0.005, -0.040, -0.009)), e0 + Vector((0.006, -0.066, -0.004))], 0.029, web, nrm=(0.16, -0.1, -1), th=0.0024); G.mir(tl)
    lk2 = G.board(soften([(-0.022, -0.020), (0.022, -0.020), (0.019, 0.020), (-0.019, 0.020)], 0.003), 0.004, web2, bev=0.001, step=0); G.move(lk2, frame((x0 + 0.060, 0.064, -0.004), (0.16, -0.62, -1), up=(0.05, 1, -0.62))); G.mir(lk2)
    # ---- chest strap
    tz = 0.66; q = at(tz, 0.0150); zz = q.z - 0.002; yy = q.y; G.strip([(-q.x, yy, zz), (-0.05, yy - 0.001, zz - 0.003), (0, yy - 0.001, zz - 0.003), (0.05, yy - 0.001, zz - 0.003), (q.x, yy, zz)], 0.022, web, nrm=(0, 0, -1)); put('sr2', lambda: sr(G, pl, 0.022), frame((0, yy - 0.001, zz - 0.0035), (0, 0, -1)))
    for s in (1, -1): put('sl2', lambda: slide(G, pl, 0.022, 0.0022, 0.016, 0.003), frame((s * 0.048, yy - 0.001, zz - 0.003), (0, 0, -1))); put('sl2', None, frame((s * q.x, yy, zz - 0.002), (0, 0, -1)) @ Matrix.Rotation(PI / 2, 4, 'Z'))
    return G



# ------------------------------------------------------------------ 処刑人の背負子「鬼熊」 — waxed canvas on a steel tube frame, hood with the bronze bear, two side bags, roll below, hip belt
def bp_onikuma():
    G = Gear('bp_onikuma', seed=11, flip=True); G.gain = 0.80; K = 0.00125; X = lambda p: (p - 316) * K; Y = lambda p: -0.115 + (592 - p) * K; Z = lambda p: (975 - p) * K; put = Set(G); D = (0, 0, 1)
    C0 = (0.0605, 0.0550, 0.0330); WB = (0.058, 0.050, 0.030); TH = (0.245, 0.170, 0.072); F0 = (0.235, 0.195, 0.115)
    wax = lambda n, k=1.0, cs=15: cloth(n, tuple(q * k for q in C0), 'canvas', p=0.0021, rough=0.82, bump=0.0004, wdark=0.50, fade=0.62, fadec=F0, dirt=0.38, dirtc=(0.050, 0.036, 0.021), crease=0.0040, creasesc=cs, scuff=1.0, noisec=0.50, low=(-0.13, 0.06, 0.25)); can, can2, can3 = wax('wax'), wax('wax2', 0.86, 19), wax('wax3', 1.10, 23)
    red = cloth('waxr', (0.270, 0.0135, 0.0110), 'canvas', p=0.0021, rough=0.80, bump=0.0004, wdark=0.50, fade=0.55, fadec=(0.430, 0.085, 0.055), dirt=0.28, dirtc=(0.060, 0.026, 0.018), crease=0.0040, creasesc=15, scuff=0.30, noisec=0.34)       # hood, upper pocket and hip pouches in red: the colour of its tier
    web = cloth('webo', WB, 'webbing', fade=0.6, fadec=(0.14, 0.125, 0.08), crease=0, wdark=0.55, stitch=(-0.0108, 0.0108), stitchc=(0.12, 0.10, 0.055)); web2 = cloth('webo2', WB, 'webbing', fade=0.6, fadec=(0.14, 0.125, 0.08), crease=0, wdark=0.55); mol = cloth('molo', WB, 'webbing', fade=0.6, fadec=(0.14, 0.125, 0.08), crease=0, tack=0.030, stitchc=(0.150, 0.110, 0.050))
    seam = cloth('seamo', tuple(q * 0.95 for q in C0), 'canvas', p=0.0021, fade=0.8, fadec=F0, crease=0, stitch=(-0.0028, 0.0028), stitchc=TH); thr = cloth('thro', TH, 'plain', fade=0, crease=0, dirt=0.1); cord = cloth('cordo', (0.16, 0.115, 0.055), 'lace', fade=0.5, crease=0, bump=0.0006)
    zipm = cloth('zipo', (0.022, 0.022, 0.022), 'zip', fade=0.2, crease=0, bump=0.0011, p=0.0042); mesh = cloth('mesho', (0.040, 0.037, 0.033), 'mesh', p=0.0064, bump=0.0017, wdark=1.20, fade=0.35, fadec=(0.11, 0.105, 0.095), scuff=0.0, crease=0.0006, dirt=0.25)
    steel = gunmetal('frame', (0.088, 0.083, 0.080), rough=0.42, metal=0.9, wear=0.8, wearc=(0.36, 0.34, 0.325), patina=((0.040, 0.033, 0.029), 0.6), scratch=0.7); nick = gunmetal('nick', (0.150, 0.140, 0.127), rough=0.44, metal=1.0, wear=0.6, wearc=(0.40, 0.38, 0.35), patina=((0.07, 0.058, 0.046), 0.7)); br = hard('bronze', (0.105, 0.054, 0.027), rough=0.42, metal=0.92, wear=1.0, wearc=(0.66, 0.40, 0.19), wearr=0.24, edge=0.0042, patina=((0.034, 0.019, 0.011), 0.9), scratch=0.55, grain=0.0003, grainsc=420, aod=0.035, dirt=0.25); dk = hard('bronzed', (0.030, 0.018, 0.012), rough=0.5, metal=0.7, wear=0.4, wearc=(0.20, 0.11, 0.05)); too = brass('tooth', (0.50, 0.29, 0.125), wear=0.8)
    TR = lambda w=0.0265: (lambda: slide(G, nick, w, 0.0026, 0.026, 0.0034))
    def onto(t, p, d, up=(0, 1, 0), lift=0.0006): q, n = G.on(t, p, d); return frame(q + n * lift, n, up)
    R90 = Matrix.Rotation(PI / 2, 4, 'Z')
    def hang(t, p, d=D, tilt=0.0, k='pull', L=0.066): q, n = G.on(t, p, d); put(k, lambda: cords(G, nick, cord, L), lay(t, q, n, L, tilt, d))
    bx = lambda t, p, d=D, up=(0, 1, 0), lift=0.0022: put('boxx', lambda: G.boxx(0.019, 0.019, thr), onto(t, p, d, up, lift))
    # ---- main sack
    body = G.soft((0, (Y(570) + Y(105)) / 2, 0.112), (0.318, Y(105) - Y(570), 0.190), can2, r=0.040, res=0.0125, slack=0.10, press=0.0012, rough=0.011, pin=0.8, dens=0.85); T = G.tree(body)
    # ---- hood: domed, falling to the front, gathered at its sides, hem with a drawn edge
    def sh(x, y, z, p):
        f = max(0.0, (z + 0.35) / 1.35); q = p.y
        if y > -0.9: q -= (y + 0.9) / 1.9 * 0.082 * f ** 2.6
        q -= 0.022 * abs(x) ** 3 * (y > 0) ; return Vector((p.x * (1 + 0.03 * (y < 0) - 0.05 * max(0, y)), q + 0.010 * (1 - x * x) * max(0, y) - 0.012 * max(0, z) * (y < 0), p.z))
    hood = G.soft((X(318), (Y(8) + Y(150)) / 2, 0.0875), (0.345, Y(8) - Y(150), 0.272), red, r=0.050, res=0.0115, slack=0.11, press=0.0012, pin=0.55, hold=(), rough=0.012, shape=sh, dens=1.15); TH_ = G.tree(hood); TA = G.tree(body, hood)
    hem = [(0.172, Y(146), 0.02), (0.178, Y(146), 0.10), (0.168, Y(147), 0.17), (0.130, Y(150), 0.23), (0.06, Y(153), 0.24), (0, Y(154), 0.24)]; hem = hem + [(-x, y, z) for x, y, z in hem[-2::-1]]; G.strip(hem, 0.0125, seam, TH_, ds=0.011, th=0.0032)
    for s in (1, -1): G.strip([(0.3 * s, Y(128), 0.035), (0.3 * s, Y(118), 0.10), (0.3 * s, Y(98), 0.15), (0.3 * s, Y(72), 0.18)], 0.009, seam, TH_, (s, 0.1, 0.1), ds=0.011)
    # ---- the bear
    q, n = G.on(TH_, (X(318), Y(78), 0), D); n = Vector((0, max(0.06, min(0.26, n.y)), 1)).normalized(); B = bear(G, br, dk, too); [G.move(o, Matrix.Diagonal((1.27, 1.20, 0.87, 1))) for o in B]; G.wrap(B, lambda v: Vector((v.x, v.y, v.z - 2.3 * v.x * v.x - 1.2 * max(0, v.y) ** 2))); G.move(B, frame(q + n * 0.0025, n))
    # ---- upper pocket: hooded zip, two rows of MOLLE
    def box(c, size, m, rxy, r=0.020, **k): return G.soft(c, size, m, **{**dict(r=r, rxy=rxy, res=0.0105, slack=0.085, press=0.0010, rough=0.009), **k})
    a = box((X(320), (Y(186) + Y(340)) / 2, 0.235), (0.222, Y(186) - Y(340), 0.090), red, (0.042, 0.016)); ta = G.tree(a)
    G.strip([(X(240), Y(225), 0.4), (X(320), Y(224), 0.4), (X(402), Y(225), 0.4)], 0.022, cloth('zips', (0.022, 0.022, 0.022), 'zip', fade=0.2, crease=0, bump=0.0014, p=0.0046), ta, D, ds=0.010, lift=0.0008); G.strip([(X(238), Y(214), 0.4), (X(320), Y(212), 0.4), (X(404), Y(214), 0.4)], 0.0085, seam, ta, D, ds=0.010, lift=0.0016)
    G.strip([(X(320) + x, y, 0.4) for x, y, _ in arch(0.101, Y(325), Y(193), 0.036, 0)], 0.0085, seam, ta, D, ds=0.010, curve=False)
    for y in (Y(270), Y(306)): molle(G, ta, mol, X(244), X(398), y, w=0.024, pitch=0.030)
    for dx, tl in ((-60, 0.06), (-48, -0.10)): hang(ta, (X(320 + dx), Y(227), 0.3), D, tl)
    G.strip([(X(320), Y(163), 0.222), (X(320), Y(163), 0.236), (X(320), Y(177), 0.243), (X(320), Y(184), 0.262)], 0.026, web, nrm=lambda t: (0, 1 - t, 0.5 + t)); G.strip([(X(304), Y(180), 0.4), (X(320), Y(180), 0.4), (X(336), Y(180), 0.4)], 0.010, web2, TA, D, th=0.004)
    # ---- lower pocket: a deep one with an arched zip
    b = box((X(321), (Y(345) + Y(470)) / 2, 0.262), (0.276, Y(345) - Y(470), 0.130), can3, (0.048, 0.030), r=0.028, slack=0.10, press=0.0012); tb = G.tree(b); cz = [(X(321) + x, y, 0.292) for x, y, _ in arch(0.139, Y(450), Y(343), 0.050, 0)]
    G.strip([(X(321) + x, y, 0.4) for x, y, _ in arch(0.117, Y(440), Y(368), 0.032, 0)], 0.022, zipm, tb, D, ds=0.009, curve=False, lift=0.0012)
    for o in (0.0145, -0.0145): G.strip([(X(321) + x, y, 0.4) for x, y, _ in arch(0.117 + o, Y(442), Y(368) + o, 0.032 + o, 0)], 0.0075, seam, tb, D, ds=0.010, curve=False)
    for dx, tl in ((-10, 0.05), (4, -0.08)): hang(tb, (X(321 + dx), Y(372), 0.4), D, tl)
    # ---- roll below
    roll = G.soft((X(313), Y(526), 0.168), (0.470, 0.166, 0.232), can, r=0.078, res=0.0120, slack=0.10, press=0.0013, pin=0.5, hold=(), rough=0.012, dens=0.95); tr = G.tree(roll); ring = lambda x, n_=26, r=(0.10, 0.14): [(x, Y(526) + r[0] * math.cos(TAU * i / n_ + 2.4), 0.168 + r[1] * math.sin(TAU * i / n_ + 2.4)) for i in range(n_ + 1)]
    for s in (1, -1): G.strip(ring(X(313) + 0.196 * s), 0.012, seam, tr, ds=0.0115, curve=False, th=0.003)
    G.strip([(X(150), Y(497), 0.5), (X(313), Y(494), 0.5), (X(480), Y(497), 0.5)], 0.0085, seam, tr, D, ds=0.011)
    # ---- what hangs on the lower pocket carries the roll
    for px in (239, 401):
        L = [(X(px), Y(428), 0.5), (X(px), Y(455), 0.5), (X(px), Y(478), 0.5), (X(px), Y(520), 0.5), (X(px), Y(560), 0.5), (X(px), Y(586), 0.28)]; st = G.strip(L, 0.0285, web, G.tree(b, roll), D, ds=0.011, taut=12, lift=0.0012, th=0.0022); ts = G.tree(st); put('tr', TR(0.029), onto(ts, (X(px), Y(493), 0.5), D) @ R90)
        pt = G.board(soften([(-0.0150, -0.016), (0.0150, -0.016), (0.0150, 0.016), (-0.0150, 0.016)], 0.002), 0.0030, web2, bev=0.001, step=0) if 'pt' not in put.m else None; put('pt', lambda: pt, onto(ts, (X(px), Y(432), 0.5), D, lift=0.0008)); bx(ts, (X(px), Y(432), 0.5), lift=0.0042)
        G.strip([(X(px) - 0.018, Y(556), 0.5), (X(px), Y(556), 0.5), (X(px) + 0.018, Y(556), 0.5)], 0.011, web2, ts, D, th=0.0028)
    # ---- the two long straps of the hood: over the top, steel buckle, down beside the pockets
    for s in (1, -1):
        x = lambda p: X(317) + s * (p - 317) * K; up = [(x(408), Y(8) - 0.004, 0.0), (x(408), Y(8), 0.06), (x(409), Y(20), 0.14), (x(411), Y(70), 0.24), (x(412), Y(120), 0.3), (x(413), Y(150), 0.3)]; st = G.strip(up, 0.027, web, TA, lambda p: (0, 1, 0.001) if p[2] < 0.1 else (0, 0.5, 1), ds=0.011, taut=60, lift=0.0016, th=0.0022); ts = G.tree(st)
        for p_ in ((x(408), 0.9, 0.055),): put('tr', TR(0.029), onto(G.tree(st), p_, (0, 1, 0), up=(1, 0, 0)))
        bx(ts, (x(412), Y(122), 0.5)); q, n = G.on(TA, (x(413), Y(163), 0.3), D); put('sr', lambda: sr(G, nick, 0.027), frame(Vector((x(413), Y(159), q.z + 0.006)), (0, 0.12, 1)) @ R90)
        dn = [(x(413), Y(168), 0.5), (x(415), Y(215), 0.5), (x(422), Y(270), 0.5), (x(430), Y(330), 0.5), (x(436), Y(400), 0.5), (x(446), Y(470), 0.5)]; s2 = G.strip(dn, 0.027, web, T, D, ds=0.011, taut=25, lift=0.0030, th=0.0022); t2 = G.tree(s2); bx(t2, (x(422), Y(270), 0.5)); bx(t2, (x(446), Y(462), 0.5))
        for yy, xx in ((316, 428), (391, 436)): put('tr', TR(0.029), onto(t2, (x(xx), Y(yy), 0.5), D, up=(0.1 * s, 1, 0)) @ R90)
        G.strip([(x(434), Y(330), 0.212), (x(434), Y(360), 0.214), (x(437), Y(386), 0.210)], 0.027, web, nrm=(0, 0, 1)); st = G.strip([(x(431), Y(182), 0.5), (x(442), Y(192), 0.5), (x(452), Y(205), 0.5)], 0.020, web, T, D, ds=0.01, lift=0.004); put('trs', TR(0.020), onto(G.tree(st), (x(440), Y(190), 0.5), D, up=(0.8 * s, 1, 0)))
    # ---- side bags
    sb = G.soft((0.2235, (Y(163) + Y(462)) / 2, 0.122), (0.108, Y(163) - Y(462), 0.184), can, r=0.033, res=0.0118, slack=0.095, press=0.0012, hold=(), rough=0.011, pin=0.75, dens=1.0); G.mir(sb); tsb = G.tree(sb); SB = []
    SB.append(G.strip([(0.226, Y(446), 0.5), (0.226, Y(360), 0.5), (0.226, Y(250), 0.5), (0.226, Y(190), 0.5), (0.226, Y(160), 0.19), (0.226, Y(150), 0.13), (0.226, Y(150), 0.06)], 0.021, zipm, tsb, lambda p: (0, 0, 1) if p[2] > 0.3 else (0, 1, 0.15), ds=0.010, lift=0.0012)); G.mir(SB[-1])
    for o in (0.0150, -0.0150): e = G.strip([(0.226 + o, Y(446), 0.5), (0.226 + o, Y(300), 0.5), (0.226 + o, Y(190), 0.5), (0.226 + o, Y(160), 0.19), (0.226 + o, Y(150), 0.06)], 0.0075, seam, tsb, lambda p: (0, 0, 1) if p[2] > 0.3 else (0, 1, 0.15), ds=0.011); G.mir(e)
    e = G.strip([(0.5, Y(180), 0.045), (0.5, Y(178), 0.12), (0.5, Y(185), 0.185), (0.5, Y(220), 0.198), (0.5, Y(320), 0.198), (0.5, Y(430), 0.196), (0.5, Y(450), 0.17), (0.5, Y(453), 0.10), (0.5, Y(450), 0.05)], 0.0085, seam, tsb, (1, 0, 0), ds=0.011); G.mir(e)
    for y in (Y(265), Y(388)):
        e = G.strip([(0.165, y, 0.03), (0.30, y, 0.035), (0.32, y, 0.10), (0.31, y, 0.18), (0.27, y, 0.24), (0.22, y, 0.25), (0.165, y, 0.23)], 0.0265, web, tsb, lambda p: (p[0] - 0.19, 0, p[2] - 0.12), ds=0.011, taut=25, lift=0.0026, th=0.0022); G.mir(e); te = G.tree(e)
        for p_, d in (((0.5, y, 0.082), (1, 0, 0)), ((0.208, y, 0.5), D)): put('tr', TR(0.029), onto(te, p_, d), mirror=False); q, n = G.on(te, p_, d); put('tr', None, frame(Vector((-q.x, q.y, q.z)) + Vector((-n.x, n.y, n.z)) * 0.0006, (-n.x, n.y, n.z)))
    for s in (1, -1):
        q, n = G.on(tsb, (0.226, Y(318), 0.5), D); put('pull1', lambda: cords(G, nick, cord, 0.060), frame(Vector((s * q.x, q.y, q.z + 0.003)), (s * n.x, 0, n.z)))
    # ---- steel tube frame
    xs = X(470); zt = lambda y: curve([(-0.13, 0.034), (0.0, 0.030), (0.30, 0.016), (0.50, 0.006), (0.61, -0.022)], y); R_ = [(xs + 0.004, Y(585)), (xs + 0.004, Y(420)), (xs + 0.006, Y(190)), (xs - 0.004, Y(95)), (xs - 0.016, Y(20))]; pt = [Vector((x, y, zt(y) - 0.006)) for x, y in R_]; path = pt + [Vector((-p.x, p.y, p.z)) for p in reversed(pt)]; G.tube(path, 0.0105, steel, seg=14, bend=0.040, n=8)
    for y in (Y(435),): G.tube([(-xs + 0.01, y, zt(y) - 0.004), (xs - 0.01, y, zt(y) - 0.004)], 0.0075, steel, seg=10)
    f = G.tube([(xs + 0.004, Y(578), zt(-0.1) - 0.006), (xs + 0.004, Y(590), 0.045), (xs + 0.002, Y(590), 0.130)], 0.0092, steel, seg=12, bend=0.022); G.mir(f); G.tube([(-xs, Y(590), 0.130), (xs, Y(590), 0.130)], 0.0085, steel, seg=10)
    f = G.tube([(xs + 0.004, Y(500), zt(0.0) - 0.006), (xs - 0.004, Y(545), -0.010), (xs - 0.008, Y(584), 0.018)], 0.0075, steel, seg=10, bend=0.03); G.mir(f)
    cl = G.lathe([(0.0104, -0.013), (0.0135, -0.012), (0.0135, 0.012), (0.0104, 0.013)], (0, 0, 0), 'y', steel, seg=18, cap=False); ears = G.cbox(0.0165, 0, 0, 0.012, 0.020, 0.006, steel, bev=0.0012); sc = rivet(G, nick, 0.0035, 0.002); G.move(sc, Matrix.Translation((0.0178, 0, 0.003))); CL = [cl, ears] + sc; M0 = None
    for y in (Y(85), Y(180), Y(300), Y(435), Y(540)):
        xx = curve([(Y(585), xs + 0.004), (Y(190), xs + 0.006), (Y(95), xs - 0.004), (Y(20), xs - 0.016)], y); M = Matrix.Translation((xx, y, zt(y) - 0.006))
        if M0 is None: G.move(CL, M); M0 = M
        else: G.put(CL, M @ M0.inverted())
        G.put(CL, Matrix.Diagonal((-1, 1, 1, 1)) @ M @ M0.inverted())
        e = G.strip([(xx + 0.004, y, zt(y) - 0.021), (xx - 0.03, y, zt(y) - 0.008), (xx - 0.055, y, zt(y) + 0.006)], 0.026, web, nrm=(0.2, 0, -1)); G.mir(e)
    # ---- the side against the back: four cushions of spacer mesh, a webbed panel between them
    turn = Matrix.Rotation(PI, 4, 'Y'); back = lambda P, th, m, z=0.0, **k: G.move(G.board(soften(P, k.pop('r', 0.02)), th, m, **{**dict(bev=0.008, seg=4, step=0.013, z=z, dens=0.9), **k}), turn)
    back([(-0.135, 0.06), (0.135, 0.06), (0.135, 0.56), (-0.135, 0.56)], 0.008, can2, z=-0.006, step=0.02, dens=0.6, bev=0.003)
    for P in ([(0.024, 0.318), (0.095, 0.326), (0.132, 0.40), (0.128, 0.505), (0.092, 0.560), (0.026, 0.552)], [(0.020, 0.040), (0.126, 0.040), (0.158, 0.12), (0.152, 0.215), (0.112, 0.292), (0.064, 0.308), (0.020, 0.304)]): o = back(P, 0.032, mesh, r=0.030, bev=0.011, dens=1.0); G.mir(o)
    for x0, x1, y in ((-0.05, 0.05, 0.50), (-0.05, 0.05, 0.302), (-0.05, 0.05, 0.13)): G.strip([(x0, y, -0.006), (0, y, -0.0065), (x1, y, -0.006)], 0.026, web, nrm=(0, 0, -1))
    G.strip([(0, 0.54, -0.0035), (0, 0.3, -0.0038), (0, 0.09, -0.0035)], 0.060, web2, nrm=(0, 0, -1), ds=0.02)
    # ---- shoulder harness
    top, x0 = 0.535, 0.080; pts = [(x0 - 0.010, top - 0.040, -0.006), (x0, top + 0.000, -0.030), (x0 + 0.008, top + 0.010, -0.082), (x0 + 0.016, top - 0.022, -0.130), (x0 + 0.024, top - 0.095, -0.158), (x0 + 0.034, top - 0.180, -0.158), (x0 + 0.046, top - 0.255, -0.140), (x0 + 0.056, top - 0.300, -0.118)]
    at, tp = shoulder(G, put, pts, 0.058, 0.021, can3, mesh, seam, web2, can, lambda: dring(G, nick, 0.030, 0.0028), thr)
    e0 = Vector(pts[-1]); lk = slide(G, nick, 0.029, 0.0028, 0.030, 0.003); G.move(lk, frame(e0 + Vector((0.003, -0.018, 0)), (0.1, 0.25, -1), up=(-0.16, 1, 0.25)) @ R90); [G.mir(o) for o in lk]
    for L, w in (([e0 + Vector((0, 0.01, -0.006)), e0 + Vector((0.012, -0.050, 0.042)), (0.180, 0.135, -0.022), (xs + 0.000, 0.108, zt(0.108) - 0.0195), (xs + 0.004, 0.100, zt(0.10) - 0.0190)], 0.0275), ([e0 + Vector((0.003, -0.02, -0.008)), e0 + Vector((0.010, -0.07, -0.020)), e0 + Vector((0.012, -0.115, -0.018))], 0.0275)): e = G.strip(L, w, web, nrm=(0.2, -0.2, -1), th=0.0024); G.mir(e)
    def round_(y, w=0.0275, r=0.0125): c = Vector((xs + 0.004, y, zt(y) - 0.006)); e = G.strip([c + Vector((r * math.sin(TAU * i / 14), 0, -r * math.cos(TAU * i / 14))) for i in range(15)], w, web2, nrm=lambda t: (math.sin(TAU * t), 0, -math.cos(TAU * t)), th=0.0024); G.mir(e)
    round_(0.100); round_(0.045, 0.030)                               # straps and hip belt are looped round the tube of the frame
    tie = G.strip([(xs + 0.004, 0.045, zt(0.045) - 0.0195), (0.2000, 0.044, -0.020), (0.2040, 0.040, -0.052), (0.2055, 0.036, -0.082)], 0.030, web, nrm=lambda t: (0.5 + t, 0, -0.9 + 0.6 * t), th=0.0030); G.mir(tie); put('tt', TR(0.030), frame((0.2035, 0.0425, -0.036), (1, 0, -0.25)) @ R90, mirror=False); put('tt', None, Matrix.Diagonal((-1, 1, 1, 1)) @ frame((0.2035, 0.0425, -0.036), (1, 0, -0.25)) @ R90)
    q = at(0.14, 0.012); e = G.strip([q, q + Vector((0, 0.030, 0.015)), (0.095, 0.585, 0.0), (0.097, 0.596, 0.03)], 0.025, web, nrm=(0, 1, -0.9)); G.mir(e); ql = at(0.30, 0.016)
    e = G.strip([at(0.47, 0.018), at(0.50, 0.030), at(0.50, 0.034) + Vector((0.002, -0.05, 0)), at(0.50, 0.034) + Vector((0.004, -0.10, 0.004))], 0.022, web, nrm=(0, 0, -1)); G.mir(e)
    q = at(0.60, 0.018); zz, yy = q.z - 0.002, q.y; G.strip([(-q.x, yy, zz), (-0.05, yy, zz - 0.003), (0, yy, zz - 0.003), (0.05, yy, zz - 0.003), (q.x, yy, zz)], 0.024, web, nrm=(0, 0, -1)); put('sr3', lambda: sr(G, nick, 0.024), frame((0.01, yy, zz - 0.0035), (0, 0, -1)))
    for s in (1, -1): put('sl3', lambda: slide(G, nick, 0.024, 0.0022, 0.016, 0.003), frame((s * 0.050, yy, zz - 0.003), (0, 0, -1)))
    # ---- hip belt with its two pouches and the big buckle
    hp = [(0.150, 0.050, 0.000), (0.178, 0.042, -0.040), (0.190, 0.030, -0.105), (0.184, 0.018, -0.175), (0.150, 0.010, -0.232), (0.105, 0.006, -0.262)]; HP = smooth_path(hp, 0.01); cc = Vector((0.03, 0.03, -0.11))
    def hn(t): i = min(len(HP) - 1, max(0, round(t * (len(HP) - 1)))); d = (HP[min(len(HP) - 1, i + 1)] - HP[max(0, i - 1)]).normalized(); n = d.cross(Vector((0, 1, 0))); return n if n.dot(HP[i] - cc) > 0 else -n
    e = G.pad(hp, 0.190, 0.030, can3, hn, taper=lambda t: 1.05 - 0.45 * max(0, t - 0.5) * 2, m2=mesh, dens=0.85, puff=0.12); G.mir(e); th_ = G.tree(e)
    for o in (-0.072, 0.072): f = G.strip([HP[round(lerp(0.05, 0.93, i / 20) * (len(HP) - 1))] + hn(lerp(0.05, 0.93, i / 20)) * 0.03 + Vector((0, o * (1.05 - 0.45 * max(0, lerp(0.05, 0.93, i / 20) - 0.5) * 2), 0)) for i in range(21)], 0.009, seam, th_, ds=0.011, curve=False); G.mir(f)
    i = round(0.46 * (len(HP) - 1)); M = frame(HP[i] + hn(0.46) * 0.033, hn(0.46)); pc = G.soft((0, 0, 0), (0.172, 0.146, 0.060), red, r=0.018, rxy=(0.022, 0.022), res=0.0105, slack=0.09, press=0.0010, dens=1.0, shape=lambda x, y, z, p: Vector((p.x, p.y, p.z - 0.018 * x * x))); tpc = G.tree(pc); H = [pc, G.strip([(-0.072, 0.036, 0.3), (0, 0.037, 0.3), (0.072, 0.036, 0.3)], 0.021, zipm, tpc, D, ds=0.010, lift=0.001), G.strip([(-0.074, 0.049, 0.3), (0, 0.050, 0.3), (0.074, 0.049, 0.3)], 0.0075, seam, tpc, D, ds=0.010), G.strip([(x, y, 0.3) for x, y in rrect(0.152, 0.126, 0.018, 4)], 0.0075, seam, tpc, D, ds=0.010, curve=False)]; [G.move(o, M) for o in H]; [G.mir(o) for o in H]
    for dx in (-0.012, 0.002): q, n = G.on(tpc, (dx, 0.034, 0), D); A = M @ frame(q + n * 0.003, n, up=(0.05, 1, 0)); put('pull', None, A); put('pull', None, Matrix.Diagonal((-1, 1, 1, 1)) @ A)
    zb = -0.272; G.strip([(-0.13, 0.008, zb + 0.026), (-0.08, 0.006, zb + 0.006), (0, 0.006, zb), (0.08, 0.006, zb + 0.006), (0.13, 0.008, zb + 0.026)], 0.062, web2, nrm=(0, 0, -1), th=0.0034); put('srb', lambda: sr(G, nick, 0.060), frame((0, 0.006, zb - 0.003), (0, 0, -1)))
    for s in (1, -1):
        for dx in (0.078,): put('slb', lambda: slide(G, nick, 0.063, 0.0028, 0.012, 0.003), frame((s * dx, 0.006, zb - 0.001 + 0.0018), (s * 0.1, 0, -1)))
    return G


def shoulder(G, put, pts, width, thick, outer, mesh, seam, web, cover, ring, thr):
    """Padded strap along pts with webbing, hems, cover, ring and box stitch, and its mirror. -> at(t, out, dx): places on it, its surface."""
    PP = smooth_path(pts, 0.010)
    def raw(t): i = min(len(PP) - 1, max(0, round(t * (len(PP) - 1)))); return (PP[min(len(PP) - 1, i + 1)] - PP[max(0, i - 1)]).normalized().cross(Vector((1, 0, 0))).normalized()
    sg = 1 if raw(0.5).z < 0 else -1; N_ = lambda t: raw(t) * sg; at = lambda t, o=0.0, dx=0.0: PP[round(t * (len(PP) - 1))] + N_(t) * o + Vector((dx, 0, 0))
    pad = G.pad(pts, width, thick, outer, N_, taper=lambda t: 1.0 - 0.10 * t, m2=mesh, dens=1.0, puff=0.10); G.mir(pad); tp = G.tree(pad)
    for dx in (-width * 0.42, width * 0.42): e = G.strip([at(i / 30, 0.03, dx * (1 - 0.1 * i / 30)) for i in range(1, 30)], 0.0075, seam, tp, ds=0.011, curve=False); G.mir(e)
    wb = G.strip([at(i / 30, 0.03) for i in range(1, 31)], 0.029, web, tp, ds=0.0105, curve=False, bulge=(0.036, 0.0018)); G.mir(wb)
    for t, k in ((0.27, 1.25), (0.50, 1.5), (0.80, 1.25)): cov = G.board(soften([(-0.0165 * k, -0.013), (0.0165 * k, -0.013), (0.0165 * k, 0.013), (-0.0165 * k, 0.013)], 0.003), 0.0028, cover, bev=0.001, step=0); G.move(cov, frame(at(t, thick / 2 + 0.0035), N_(t))); G.mir(cov)
    dr = ring(); G.move(dr, frame(at(0.62, thick / 2 + 0.004), N_(0.62))); [G.mir(o) for o in dr]
    for t in (0.34, 0.90): put('boxx', lambda: G.boxx(0.019, 0.019, thr), frame(at(t, thick / 2 + 0.0062), N_(t)), mirror=False); A = frame(at(t, thick / 2 + 0.0062), N_(t)); put('boxx', None, Matrix.Diagonal((-1, 1, 1, 1)) @ A)
    return at, tp


if __name__ == '__main__': main({k: v for k, v in globals().items() if k.startswith('bp_')})
