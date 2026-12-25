"""Yard pack -> public/models/props/yard.glb: ISO containers, baskets, sandbags, blocks, road barriers, oil drums (timber goods, rocks and rubble: props_goods.py).
    blender -b --factory-startup --python tools/blender/props_yard.py -- [preview] [name…|all]      (see Pack.run)
Footprints match the colliders in src/world.js (container), src/cover.js (KINDS) and src/maps/outskirts-kit.js."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('yard', size=2048)
F, B, L, Rr, U = (0, 0, 1), (0, 0, -1), (-1, 0, 0), (1, 0, 0), (0, 1, 0)


# ------------------------------------------------------------------ ISO 20' / 40' dry container (6058 / 12192 x 2438 x 2591), door end = +z
def cont():
    P = K.prop('cont', tile=1536, lods=(0.32, 0.07), seed=31); W, H, h2 = 1.219, 2.591, 3.029
    P.dens.update(roof=0.62, front=0.62, floor=0.45, base=0.5, frame=0.8)
    side = [dict(img=decal('cont_logo'), at=(W, 1.42, -1.45), n=Rr, w=1.62, h=0.872, a=0.92, worn=0.35, depth=0.08), dict(img=decal('cont_no'), at=(W, 2.30, -2.16), n=Rr, w=1.18, h=0.247, a=0.95, worn=0.25, depth=0.08), dict(img=decal('cont_type'), at=(W, 2.04, -2.42), n=Rr, w=0.44, h=0.132, a=0.95, worn=0.25, depth=0.08)]
    door = [dict(img=decal('cont_no'), at=(0.58, 2.20, h2), n=F, w=0.98, h=0.205, a=0.95, worn=0.2, depth=0.1), dict(img=decal('cont_type'), at=(0.27, 1.99, h2), n=F, w=0.34, h=0.102, a=0.95, worn=0.2, depth=0.1), dict(img=decal('cont_wt'), at=(0.72, 1.62, h2), n=F, w=0.60, h=0.548, a=0.95, worn=0.25, depth=0.1),
            dict(img=decal('cont_logo'), at=(-0.60, 2.03, h2), n=F, w=0.86, h=0.463, a=0.92, worn=0.25, depth=0.1), dict(img=decal('cont_csc'), at=(-0.40, 0.62, h2), n=F, w=0.22, h=0.156, a=1, worn=0.1, depth=0.1, rough=0.4, metal=0.6), dict(img=decal('cont_warn'), at=(0.30, 0.52, h2), n=F, w=0.17, h=0.17, a=1, worn=0.2, depth=0.1)]
    kw = dict(base=(0.74, 0.74, 0.74), tint=True, rough=0.50, rvar=0.22, metal=0.0, wear=0.62, wearc=(0.20, 0.105, 0.062), wearm=0.1, wearr=0.82, edge=0.007, grime=0.62, aod=0.16, rust=0.33, rustsc=2.3, streak=0.42, streakc=(0.10, 0.055, 0.032), ground=0.35, groundh=0.35, noisec=0.16, dent=0.006)
    pa, ps, pd = mat('ct_side', None, **kw), mat('ct_logo', None, decals=side, **kw), mat('ct_door', None, decals=door, **kw)
    pf = mat('ct_frame', None, **{**kw, 'rust': 0.42, 'wear': 0.8, 'dent': 0.0}); pr = mat('ct_roof', None, **{**kw, 'rust': 0.5, 'streak': 0.0, 'grime': 0.9, 'ground': 0.0})
    dark = mat('ct_dark', None, base=(0.035, 0.034, 0.032), rough=0.9, grime=0.5, rust=0.3, rustsc=3); gask = mat('ct_gask', None, base=(0.018, 0.018, 0.018), rough=0.85, grime=0.5); zinc = mat('ct_zinc', None, base=(0.34, 0.34, 0.33), metal=0.8, rough=0.5, wear=0.4, rust=0.32, rustsc=5, grime=0.6)
    ply = mat('ct_ply', 'plywood', 1.4, base=(0.20, 0.13, 0.075), rough=0.7, grime=0.9, aod=0.3, nstr=0.6)

    def corr(z0, z1, n, d, fo=0.26, sl=0.25):                             # trapezoid profile [(s, depth)]: half an outer flat at both ends
        p = (z1 - z0) / n; out = [(z0, 0.0)]
        for i in range(n):
            a = z0 + i * p; out += [(a + p * fo / 2, 0.0), (a + p * (fo / 2 + sl), d), (a + p * (1 - fo / 2 - sl), d), (a + p * (1 - fo / 2), 0.0)]
        return out + [(z1, 0.0)]

    def sheet(pts, f, material, part, face):
        P.cur = part; return P.grid(lambda u, v: f(*pts[round(u * (len(pts) - 1))], v), len(pts) - 1, 1, material, sharp=12, face=face)
    xo, yb, yt = W - 0.010, 0.155, 2.535
    for part, z0, z1, m in (('side_a', 0.0, h2 - 0.10, pa), ('side_b', -h2 + 0.10, 0.0, ps)):     # half a side each: plain / with the markings
        sheet(corr(z0, z1, 11, 0.036), lambda s, d, v: (xo - d, lerp(yb, yt, v), s), m, part, Rr)
        P.box(W - 0.060, 2.531, z0, W, H - 0.006, z1, pf, bev=0.004, seg=1, grain='z', part=part); P.box(W - 0.048, 0.022, z0, W - 0.002, 0.160, z1, pf, bev=0.004, seg=1, grain='z', part=part); P.box(W - 0.10, 0.018, z0, W - 0.002, 0.030, z1, pf, bev=0.002, seg=1, grain='z', part=part)
    P.cur = 'pocket'; P.box(W - 0.020, 0.028, -0.18, W + 0.0015, 0.143, 0.18, dark, bev=0); P.box(W - 0.010, 0.024, -0.205, W + 0.004, 0.150, -0.18, pf, bev=0.002); P.box(W - 0.010, 0.024, 0.18, W + 0.004, 0.150, 0.205, pf, bev=0.002)      # fork pocket
    sheet(corr(-h2, 0.0, 14, 0.020, 0.3, 0.17), lambda s, d, v: (lerp(-W + 0.05, W - 0.05, v), H - 0.010 - d, s), pr, 'roof', U)
    # front end wall between its posts (built facing -z)
    sheet(corr(-W + 0.09, W - 0.09, 9, 0.045, 0.44, 0.10), lambda s, d, v: (s, lerp(yb, 2.50, v), -h2 + 0.012 + d), pa, 'front', B)
    P.box(-W + 0.08, 2.49, -h2, W - 0.08, H - 0.006, -h2 + 0.07, pf, bev=0.005, part='front'); P.box(-W + 0.08, 0.02, -h2, W - 0.08, 0.165, -h2 + 0.06, pf, bev=0.005, part='front')
    # corner: post + two castings with their oval holes (+x, +z corner)
    P.cur = 'post'; P.box(W - 0.115, 0.10, h2 - 0.060, W - 0.004, H - 0.10, h2 - 0.004, pf, bev=0.008, grain='y'); P.box(W - 0.030, 0.10, h2 - 0.135, W - 0.004, H - 0.10, h2 - 0.05, pf, bev=0.006, grain='y')
    for y0, y1 in ((0.0, 0.118), (H - 0.118, H)):
        c = P.box(W - 0.162, y0, h2 - 0.178, W, y1, h2, pf, bev=0.006, seg=2); ym = (y0 + y1) / 2
        oval = lambda a, b, r: [(x, y) for x, y in rrect(a, b, r, 5)]
        P.cut(c, P.prism([(z + h2 - 0.100, y + ym) for z, y in oval(0.100, 0.060, 0.029)], 'x', W - 0.045, W + 0.05, dark, bev=0, part=''), P.prism([(x + W - 0.090, y + ym) for x, y in oval(0.085, 0.058, 0.028)], 'z', h2 - 0.045, h2 + 0.05, dark, bev=0, part=''),
              P.prism([(x + W - 0.090, z + h2 - 0.100) for x, z in oval(0.062, 0.122, 0.030)], 'y', y1 - 0.035 if y0 > 1 else y0 - 0.05, y1 + 0.05 if y0 > 1 else y0 + 0.035, dark, bev=0, part=''))
    # door end: header, sill, two leaves with lock rods
    P.cur = 'frame'; P.box(-W + 0.10, 2.462, h2 - 0.085, W - 0.10, H - 0.004, h2 - 0.006, pf, bev=0.006, grain='x'); P.box(-W + 0.10, 0.012, h2 - 0.085, W - 0.10, 0.128, h2 - 0.006, pf, bev=0.006, grain='x'); P.box(-W + 0.10, 0.128, h2 - 0.03, W - 0.10, 0.134, h2 + 0.012, pf, bev=0.002)
    for part, sx, x0, x1 in (('door_r', 1, 0.006, W - 0.105), ('door_l', -1, -W + 0.105, -0.006)):
        P.cur = part; zf = h2 - 0.018; y0, y1 = 0.142, 2.452
        P.box(x0, y0, zf - 0.052, x1, y1, zf - 0.046, pd, bev=0)                                                                    # back skin
        fr = P.box(x0 + 0.012, y0 + 0.012, zf - 0.046, x1 - 0.012, y1 - 0.012, zf, pd, bev=0.004)
        n = 3; cw = (x1 - x0 - 0.10) / n
        P.cut(fr, *[P.box(x0 + 0.05 + (i + 0.30) * cw - 0.055, y0 + 0.11, zf - 0.030, x0 + 0.05 + (i + 0.30) * cw + 0.055 + 0.03, y1 - 0.11, zf + 0.1, pd, bev=0, part='') for i in range(n)])
        for a in ((x0, y0, x0 + 0.014, y1), (x1 - 0.014, y0, x1, y1), (x0, y0, x1, y0 + 0.014), (x0, y1 - 0.014, x1, y1)): P.box(a[0], a[1], zf - 0.040, a[2], a[3], zf + 0.004, gask, bev=0.003, seg=1)
        for i, xr in enumerate((x0 + 0.21, x1 - 0.27) if sx > 0 else (x0 + 0.27, x1 - 0.21)):                                         # lock rods
            zr = zf + 0.032; P.cyl((xr, 0.075, zr), (xr, 2.520, zr), 0.0165, zinc, seg=10)
            for y in (0.33, 0.90, 1.55, 2.24): P.box(xr - 0.040, y - 0.030, zf, xr + 0.040, y + 0.030, zf + 0.010, zinc, bev=0.002, seg=1); P.lathe([(0.017, -0.026), (0.026, -0.026), (0.026, 0.026), (0.017, 0.026)], (xr, y, zr), 'y', zinc, seg=10, cap=False)
            for y in (0.070, 2.525): P.box(xr - 0.030, y - 0.030, zr - 0.030, xr + 0.030, y + 0.030, zr + 0.016, zinc, bev=0.005); P.box(xr - 0.055, y - 0.012, zr - 0.036, xr + 0.055, y + 0.012, zr - 0.006, zinc, bev=0.003)
            ys = 1.08 + 0.10 * i; d = -1 if i == 0 else 1; d = d if sx > 0 else d                                                                                                        # handle and its catch
            P.box(xr - 0.022, ys - 0.030, zr - 0.012, xr + 0.022, ys + 0.030, zr + 0.022, zinc, bev=0.004); P.tube([(xr, ys, zr + 0.018), (xr + 0.10 * (1 if xr < (x0 + x1) / 2 else -1), ys - 0.010, zr + 0.020), (xr + 0.40 * (1 if xr < (x0 + x1) / 2 else -1), ys - 0.012, zr + 0.012)], 0.0095, zinc, seg=8, bend=0.03)
            xc = xr + 0.33 * (1 if xr < (x0 + x1) / 2 else -1); P.box(xc - 0.045, ys - 0.055, zf, xc + 0.045, ys + 0.040, zf + 0.008, zinc, bev=0.002); P.box(xc - 0.018, ys - 0.040, zf + 0.004, xc + 0.018, ys + 0.020, zr + 0.030, zinc, bev=0.004)
        xh = x1 + 0.012 if sx > 0 else x0 - 0.012                                                                                     # hinges
        for y in (0.34, 0.95, 1.62, 2.25): P.box(xh - 0.085 * sx, y - 0.055, zf - 0.002, xh, y + 0.055, zf + 0.010, pf, bev=0.003); P.cyl((xh, y - 0.060, zf + 0.004), (xh, y + 0.060, zf + 0.004), 0.017, pf, seg=10, bev=0.002)
    # under-frame (dark) and inside plywood floor
    P.cur = 'base'; P.box(-W + 0.05, 0.030, -h2 + 0.05, W - 0.05, 0.036, 0.0, dark, bev=0)
    P.cur = 'floor'; P.box(-W + 0.05, 0.030, -h2 + 0.05, W - 0.05, 0.062, 0.0, ply, bev=0, grain='z')
    # ---- finished models
    R180 = (0, PI, 0)
    def closed(out, half, doors=True):
        n = round(half / h2); st = half / (n * h2)
        for r in ((0, 0, 0), R180):                                            # seen from +x: the marked half at the far right (-z end), plain halves before it
            k = h2 / (h2 - 0.10)
            for i in range(n): P.use(out, 'side_a', loc=_rot(r, (0, 0, half - (i + 1) * h2)), rot=r, scale=(1, 1, 1 if i == 0 else k))
            for i in range(n): P.use(out, 'side_b' if i == n - 1 else 'side_a', loc=_rot(r, (0, 0, -half + h2 if i == n - 1 else -(i + 1) * h2)), rot=r, scale=(1, 1, 1 if i == n - 1 else k))
            for z in (-1.04, 1.04): P.use(out, 'pocket', loc=_rot(r, (0, 0, z)), rot=r)
        for i in range(-n, n): P.use(out, 'roof', loc=(0, 0, (i + 1) * h2)); P.use(out, 'base', loc=(0, 0, (i + 1) * h2))
        P.use(out, 'front', loc=(0, 0, -(half - h2))); P.use(out, 'frame', loc=(0, 0, half - h2)); posts(out, half)
        if doors: P.use(out, 'door_r', loc=(0, 0, half - h2)); P.use(out, 'door_l', loc=(0, 0, half - h2))
    def posts(out, half):
        for sx in (1, -1):
            for sz in (1, -1): P.use(out, 'post', loc=(0, 0, sz * (half - h2)), scale=(sx, 1, sz))
    closed('container20', h2); closed('container40', 2 * h2)
    # open boxes: no doors in the frame, the right leaf swung flat to the side (it has a collider), the left one folded back along the wall; walls, floor and ceiling inside
    def opened(o, half):
        closed(o, half, doors=False); n = round(half / h2); hx = W - 0.093
        for i in range(-n, n):
            z = i * h2; k = h2 / (h2 - 0.10)
            for r in ((0, 0, 0), R180): P.use(o, 'side_a', loc=_rot(r, (-2 * W + 0.12, 0, z)) if r == R180 else (-2 * W + 0.12, 0, z), rot=r, scale=(1, 1, k if abs(z) + h2 < half - 0.1 or z < 0 else 1))
            P.use(o, 'floor', loc=(0, 0, (i + 1) * h2)); P.use(o, 'roof', loc=(0, 2 * H - 0.09, (i + 1) * h2), scale=(1, -1, 1))
        P.use(o, 'front', loc=(0, 0, -(half - h2) - 2 * h2 + 0.10), rot=R180)
        P.use(o, 'door_r', loc=(2 * hx, 0, half + h2 + 0.012), rot=R180); P.use(o, 'door_l', loc=(-hx - h2 + 0.018 - 0.145, 0, half - hx - 0.04), rot=(0, PI / 2, 0))
    opened('container20_open', h2); opened('container40_open', 2 * h2)


def _rot(r, p): return p if r[1] == 0 else (-p[0], p[1], -p[2])


# ------------------------------------------------------------------ earth-filled wire baskets (1.06 m cells, 1.37 high; tall = 1.06 + 1.06)
def hesco():
    P = K.prop('hesco', tile=512, lods=(0.30, 0.035), seed=33); s = 0.53
    P.dens.update(wall=1.0, top=0.9, wire=0.7)
    geo = mat('hs_geo', 'hessian_230', 0.5, base=(0.235, 0.190, 0.120), keep=0.6, rough=0.95, nstr=1.4, grime=0.55, streak=0.35, ground=0.6, groundh=0.35, bump=0.010, bumpsc=5, noisec=0.18); soil = mat('hs_soil', 'brown_mud_dry', 1.2, base=(0.150, 0.112, 0.070), rough=0.98, nstr=1.6, bump=0.02, bumpsc=14); wire = mat('hs_wire', None, base=(0.24, 0.24, 0.23), metal=0.7, rough=0.5, rust=0.45, rustsc=6, grime=0.4)
    def wall(h):
        def f(u, v):                                                        # cloth bulging between the wires
            bu = math.sin(PI * ((u * 7) % 1)) ** 0.7; bv = math.sin(PI * ((v * round(h / 0.151)) % 1)) ** 0.7
            big = 0.030 * math.sin(PI * u) * math.sin(PI * min(1, v * 1.02)) ** 0.6; n = 0.012 * mnoise.noise(Vector((u * 3.1, v * 4.3, h)))
            return (lerp(-s, s, u), v * h, s - 0.030 + 0.012 * bu * bv + big + n)
        return f
    for nm, h in (('wall', 1.37), ('wallt', 1.06)):
        P.cur = nm; P.grid(wall(h), 28, 36, geo, sharp=60, face=F)
        for i in range(8): x = -s + 0.012 + i * (2 * s - 0.024) / 7; P.tube([(x, 0.0, s + 0.008), (x, h * 0.5, s + 0.030 * math.sin(PI * i / 7) + 0.010), (x, h + 0.01, s + 0.006)], 0.0032, wire, seg=4)
        nh = round(h / 0.151)
        for j in range(nh + 1): y = 0.012 + j * (h - 0.012) / nh; P.tube([(-s, y, s + 0.012), (-s * 0.5, y, s + 0.028 * math.sin(PI * y / h) + 0.013), (s * 0.5, y, s + 0.028 * math.sin(PI * y / h) + 0.013), (s, y, s + 0.012)], 0.0032, wire, seg=4)
        P.tube([(s, 0, s), (s, h + 0.015, s)], 0.011, wire, seg=6)
    P.cur = 'top'; P.grid(lambda u, v: (lerp(-s, s, u), 1.30 + 0.055 * math.sin(PI * u) * math.sin(PI * v) + 0.030 * mnoise.noise(Vector((u * 4, v * 4, 3))) + 0.018 * mnoise.noise(Vector((u * 11, v * 11, 7))), lerp(s, -s, v)), 20, 20, soil, sharp=70, face=U)
    for i in range(16): r = P.R.uniform(0.012, 0.045); P.lathe([(0, 0), (r * 0.8, r * 0.25), (r, r * 0.7), (r * 0.5, r * 1.2), (0, r * 1.3)], (P.R.uniform(-0.42, 0.42), 1.31, P.R.uniform(-0.42, 0.42)), 'y', soil, seg=6, sharp=60)
    for r in range(4):
        P.use('hesco', 'wall', rot=(0, r * PI / 2, 0)); P.use('hesco_tall', 'wallt', rot=(0, r * PI / 2, 0)); P.use('hesco_tall', 'wallt', loc=(0, 1.06, 0), rot=(0, (r + 2) * PI / 2, 0), scale=(0.985, 1, 0.985))
    P.use('hesco', 'top'); P.use('hesco_tall', 'top', loc=(0, 2.12 - 1.37, 0), rot=(0, 1.57, 0))


# ------------------------------------------------------------------ sandbag wall, 1.2 m of it (0.92 deep, 1.14 high; runs along x, tiles end to end) + end piece
def sandbags():
    P = K.prop('sandbags', tile=512, lods=(0.28, 0.035), seed=35); jute = [mat(f'sb_j{i}', 'hessian_230', 0.22, base=c, keep=0.7, rough=0.96, nstr=1.5, grime=0.8, aod=0.12, ground=0.45, groundh=0.3, noisec=0.2, streak=0.12) for i, c in enumerate(((0.245, 0.195, 0.120), (0.205, 0.165, 0.105), (0.270, 0.220, 0.140)))]
    R = P.R
    def bag(part, m, k):                                                    # 0.60 x 0.33 x 0.17, flattened, seam at one end, sagging corners
        Lx, Lz, Ly = 0.315, 0.180, 0.095
        def f(u, v):
            a = u * 2 * PI; e = (v - 0.5) * PI; ca, sa, ce, se = math.cos(a), math.sin(a), math.cos(e), math.sin(e)
            pw = lambda q, n: math.copysign(abs(q) ** n, q); x = Lx * pw(ce, 0.55) * pw(ca, 0.50); z = Lz * pw(ce, 0.55) * pw(sa, 0.62); y = Ly * pw(se, 0.75)
            y *= 1 - 0.45 * abs(x / Lx) ** 5; y -= 0.020 * abs(x / Lx) ** 3
            p = Vector((x * 5 + k * 7, y * 9, z * 6)); w = 0.013 * mnoise.noise(p) + 0.006 * mnoise.noise(p * 3.1)
            return (x + w * ca, y + w, z + w * sa)
        P.cur = part; o = P.grid(f, 22, 12, m, sharp=80); P.tube([(-Lx * 0.985, 0.020, -Lz * 0.62), (-Lx * 1.03, 0.012, 0), (-Lx * 0.985, 0.020, Lz * 0.62)], 0.007, m, seg=5); return o
    for i in range(4): bag(f'bag{i}', jute[i % 3], i)
    def wall(out, L_, end=False):
        for c in range(7):
            y = 0.075 + c * 0.158; back = 0.30 - c * 0.012; n = 2; off = (0.30 if c % 2 else 0.0)
            for row in ((-1, 1) if c < 6 else (0,)):
                z = row * (back - 0.02)
                for i in range(n):
                    x = -L_ / 2 + 0.30 + i * 0.60 + off
                    if x > L_ / 2: x -= L_
                    if end and x > L_ / 2 - 0.34 + 0.3 * (c % 2): continue
                    P.use(out, f'bag{R.randrange(4)}', loc=(x + R.uniform(-0.012, 0.012), y + R.uniform(-0.006, 0.006), z + R.uniform(-0.015, 0.015)), rot=(R.uniform(-0.05, 0.05), R.choice((0, PI)) + R.uniform(-0.06, 0.06), R.uniform(-0.04, 0.04)), scale=(1.13, 1.30, 1.16))
            if c < 6 and c % 2 == 0:                                            # headers across the wall tie the two faces together
                for i in range(3): P.use(out, f'bag{R.randrange(4)}', loc=(-L_ / 2 + 0.2 + i * 0.4, y + 0.002, 0), rot=(0, PI / 2 + R.uniform(-0.05, 0.05), 0), scale=(1.0, 1.25, 1.16))
    wall('sandbags_a', 1.2); wall('sandbags_b', 1.2)
    for c in range(4): P.use('sandbags_heap', f'bag{c}', loc=(R.uniform(-0.3, 0.3), 0.08 + (c // 2) * 0.13, R.uniform(-0.2, 0.2)), rot=(R.uniform(-0.2, 0.2), R.uniform(0, 6), R.uniform(-0.25, 0.25)))


# ------------------------------------------------------------------ 200 L drum (r 0.29, 0.89 high): three looks from one bake + concrete block 1.6 x 0.8 x 0.8
def drum():
    P = K.prop('drum', tile=512, lods=(0.40, 0.14), seed=39)
    pt = mat('dr_paint', None, base=(0.70, 0.70, 0.70), tint=True, rough=0.42, rvar=0.2, wear=0.75, wearc=(0.18, 0.10, 0.06), wearm=0.2, wearr=0.8, edge=0.006, grime=0.6, aod=0.08, rust=0.36, rustsc=4.5, streak=0.4, streakc=(0.10, 0.05, 0.03), ground=0.45, groundh=0.16, dent=0.006, noisec=0.12, decals=[dict(img=decal('drum_label'), at=(0, 0.55, 0.29), n=F, w=0.21, h=0.252, a=0.95, worn=0.35, ncos=0.7, depth=0.12)])
    zn = mat('dr_zn', None, base=(0.30, 0.30, 0.29), metal=0.8, rough=0.5, rust=0.3, rustsc=10, grime=0.5); r = 0.288; h = 0.89
    prof = [(0.0, 0.020), (r - 0.022, 0.020), (r - 0.012, 0.016), (r - 0.010, 0.0), (r + 0.002, 0.0), (r + 0.004, 0.010), (r - 0.002, 0.020), (r - 0.004, 0.035)]
    for y in (0.30, 0.59): prof += [(r - 0.004, y - 0.028), (r + 0.002, y - 0.016), (r + 0.009, y), (r + 0.002, y + 0.016), (r - 0.004, y + 0.028)]
    prof += [(r - 0.004, h - 0.035), (r - 0.002, h - 0.020), (r + 0.004, h - 0.010), (r + 0.002, h), (r - 0.010, h), (r - 0.012, h - 0.016), (r - 0.022, h - 0.020), (0, h - 0.018)]
    P.lathe(prof, (0, 0, 0), 'y', pt, seg=28, sharp=50)
    for a, q in ((0.6, 0.030), (0.6 + PI, 0.018)): x, z = 0.195 * math.cos(a), 0.195 * math.sin(a); P.lathe([(q + 0.012, 0), (q + 0.010, 0.006), (q, 0.012), (q, 0.018), (q * 0.4, 0.018), (q * 0.4, 0.012), (0, 0.012)], (x, h - 0.020, z), 'y', zn, seg=14)


def block():
    P = K.prop('block', tile=448, lods=(0.4,), seed=41); P.dens['base'] = 0.4
    c = mat('bl_con', 'concrete_wall_008', 1.4, base=(0.33, 0.32, 0.30), keep=0.8, rough=0.92, nstr=1.2, grime=0.7, aod=0.2, streak=0.5, ground=0.5, groundh=0.25, bump=0.004, bumpsc=36, wear=0.5, wearc=(0.40, 0.39, 0.36), wearm=0, wearr=0.95, edge=0.012, decals=[dict(img=decal('block_no'), at=(0, 0.55, 0.4), n=F, w=0.9, h=0.154, a=0.8, worn=0.5), dict(img=decal('block_no'), at=(0, 0.55, -0.4), n=B, w=0.9, h=0.154, a=0.8, worn=0.5)])
    st = mat('bl_st', None, base=(0.18, 0.12, 0.08), metal=0.4, rough=0.8, rust=0.8, rustsc=9)
    b = P.box(-0.8, 0.0, -0.4, 0.8, 0.795, 0.4, c, bev=0.022, seg=2)
    P.cut(b, *[P.box(x - 0.12, 0.70, -0.065, x + 0.12, 1.0, 0.065, c, bev=0, part='') for x in (-0.35, 0.35)], *[P.prism([(z, y) for z, y in ((-0.12, -0.1), (0.12, -0.1), (0.08, 0.07), (-0.08, 0.07))], 'x', -1, 1, c, bev=0, part='')])
    for x in (-0.35, 0.35): P.tube([(x - 0.08, 0.66, 0), (x - 0.08, 0.83, 0), (x + 0.08, 0.83, 0), (x + 0.08, 0.66, 0)], 0.011, st, seg=6, bend=0.05)


# ------------------------------------------------------------------ road barriers: two CC0 concrete blocks (Poly Haven) end to end make the 3 m of the collider
def barrier():
    P = K.prop('barrier', tile=512, lods=(0.35, 0.08), seed=43); P.cur = 'a'; P.model('concrete_road_barrier_02', tris=3000, scale=(0.955, 0.965, 1.0))
    P.use('barrier', 'a', loc=(-0.75, 0, 0)); P.use('barrier', 'a', loc=(0.75, 0, 0), rot=(0, PI, 0))


def barrier_s():
    P = K.prop('barrier_s', tile=384, lods=(0.35, 0.08), seed=45); P.cur = 'a'; P.model('concrete_road_barrier', tris=2600, scale=(0.965, 1.28, 1.0))
    P.use('barrier_s', 'a', loc=(-0.75, 0, 0)); P.use('barrier_s', 'a', loc=(0.75, 0, 0), rot=(0, PI, 0))


SET = {'cont': cont, 'hesco': hesco, 'sandbags': sandbags, 'drum': drum, 'block': block, 'barrier': barrier, 'barrier_s': barrier_s}
K.run(SET, ARGS)
