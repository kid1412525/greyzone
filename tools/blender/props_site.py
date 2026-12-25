"""Street and camp furniture -> public/models/props/site.glb: concrete utility poles, flood-light mast, street lamp, army tent, tin roof of the watchtowers.
    blender -b --factory-startup --python tools/blender/props_site.py -- [preview] [name…|all]
Pole proportions after Japanese spun-concrete poles (taper 1/75, foot bolts from 1.8 m, striped guard); number plates and maker marks are invented."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('site', size=2048)
F, U = (0, 0, 1), (0, 1, 0)
SET = {}


def prop(fn): SET[fn.__name__] = fn; return fn


GALV = dict(metal=0.75, rough=0.46, rvar=0.2, grime=0.55, aod=0.1, streak=0.3, rust=0.22, rustsc=7, noisec=0.10, wear=0.3, wearc=(0.5, 0.5, 0.5))
def galv(): return mat('st_galv', None, base=(0.33, 0.34, 0.34), **GALV)
def dark(): return mat('st_dark', None, base=(0.024, 0.025, 0.026), rough=0.6, grime=0.6, wear=0.4, wearc=(0.10, 0.10, 0.10), wearm=0)
def china(): return mat('st_china', None, base=(0.52, 0.52, 0.49), rough=0.20, grime=0.75, aod=0.06, streak=0.4)


def ins(P, x, y, z, m, s=1.0):
    """Pin insulator, 0.2 m high, standing at (x, y, z)."""
    P.lathe([(0.012, 0), (0.012, 0.06), (0.030, 0.062), (0.060, 0.075), (0.062, 0.085), (0.036, 0.095), (0.034, 0.11), (0.052, 0.118), (0.054, 0.128), (0.030, 0.140), (0.028, 0.165), (0.036, 0.175), (0.030, 0.198), (0, 0.202)] if s == 1 else [(r * s, h * s) for r, h in ((0.012, 0), (0.030, 0.062), (0.060, 0.08), (0.034, 0.11), (0.052, 0.12), (0.030, 0.14), (0.034, 0.19), (0, 0.202))], (x, y, z), 'y', m, seg=12)


def pole_body(P, trans):
    c = mat('st_conc', 'concrete_wall_006', 1.6, base=(0.38, 0.375, 0.36), keep=0.6, rough=0.9, grime=0.55, streak=0.5, ground=0.55, groundh=0.7, bump=0.0006, bumpsc=60, noisec=0.12); g = galv(); d = dark(); w = china(); rr = lambda y: 0.158 - 0.052 * y / 7.9
    P.lathe([(rr(0), -0.3), (rr(0), 0), *[(rr(y), y) for y in (1.8, 3.6, 5.4, 7.0)], (rr(7.9), 7.9), (0.06, 7.94), (0, 7.95)], (0, 0, 0), 'y', c, seg=16)
    y_ = mat('st_guard', None, base=(0.50, 0.34, 0.030), rough=0.6, grime=0.7, ground=0.6, groundh=0.5, wear=0.5, wearc=(0.30, 0.25, 0.16), wearm=0, dent=0.004)                                      # striped guard sleeve
    for i in range(8): P.lathe([(rr(0.4 + i * 0.16) + 0.005, 0.40 + i * 0.16), (rr(0.56 + i * 0.16) + 0.005, 0.56 + i * 0.16)], (0, 0, 0), 'y', y_ if i % 2 else d, seg=16, cap=False)
    for i in range(13): y = 1.95 + i * 0.42; s = 1 if i % 2 else -1; P.cyl((0, y, s * (rr(y) - 0.02)), (0, y, s * (rr(y) + 0.13)), 0.0085, g, seg=6); P.cyl((0, y, s * (rr(y) + 0.125)), (0, y, s * (rr(y) + 0.135)), 0.015, g, seg=6)
    P.box(-0.065, 2.05, rr(2) - 0.004, 0.065, 2.36, rr(2) + 0.006, mat('st_plate', None, base=(0.56, 0.57, 0.55), rough=0.4, grime=0.5, streak=0.3, decals=[dict(img=decal('st_no'), at=(0, 2.205, rr(2) + 0.006), n=F, w=0.12, h=0.29, a=1, worn=0.06)]), bev=0.002)
    # crossarms (square tube), braces, straps
    for y, a in ((7.90, 1.10), (7.20, 0.78)): P.box(-a, y - 0.0375, rr(y) - 0.01, a, y + 0.0375, rr(y) + 0.065, g, bev=0.004); [P.tube([(s * a * 0.62, y - 0.035, rr(y) + 0.028), (s * 0.03, y - 0.52, rr(y - 0.5) + 0.012)], 0.013, g, seg=6) for s in (1, -1)]; [P.lathe([(rr(y + e) + 0.004, y + e - 0.02), (rr(y + e) + 0.009, y + e - 0.018), (rr(y + e) + 0.009, y + e + 0.018), (rr(y + e) + 0.004, y + e + 0.02)], (0, 0, 0), 'y', g, seg=16, cap=False) for e in ((-0.06, 0.02) if y > 7.5 else (-0.05, 0.05))]
    ins(P, -0.99, 7.945, rr(7.9) + 0.028, w); ins(P, 0.99, 7.945, rr(7.9) + 0.028, w); ins(P, 0, 7.945, 0, w)
    for x in (-0.62, 0.62): ins(P, x, 7.238, rr(7.2) + 0.028, w, 0.62)
    P.tube([(0.045, 7.9, -rr(7.9) - 0.01), (0.06, 6.0, -rr(6) - 0.012), (0.06, 2.6, -rr(2.6) - 0.012), (0.06, 0.0, -rr(0) - 0.012)], 0.016, d, seg=6); [P.lathe([(rr(y) + 0.003, y - 0.01), (rr(y) + 0.030, y), (rr(y) + 0.003, y + 0.01)], (0, 0, 0), 'y', g, seg=16, cap=False) for y in (1.6, 3.4, 5.1)]
    if not trans: return
    b = mat('st_tank', None, base=(0.40, 0.41, 0.40), rough=0.42, grime=0.6, streak=0.55, rust=0.28, rustsc=8, noisec=0.08, decals=[dict(img=decal('st_kva'), at=(0, 5.95, rr(6) + 0.62), n=F, w=0.22, h=0.13, a=1, worn=0.1)]); z = rr(6) + 0.34                                              # transformer on its bracket
    P.lathe([(0.0, 0), (0.255, 0.0), (0.265, 0.03), (0.265, 0.70), (0.285, 0.71), (0.285, 0.745), (0.26, 0.76), (0.05, 0.80), (0, 0.80)], (0, 5.58, z), 'y', b, seg=24); [P.box(-0.012, 5.66, z + 0.255, 0.012, 6.22, z + 0.325, b, bev=0.004, rot=(0, a, 0), pivot=(0, 5.9, z)) for a in (-1.15, -0.9, 0.9, 1.15, 1.4, -1.4)]
    for x in (-0.12, 0.12): ins(P, x, 6.36, z, w, 0.9); P.tube([(x, 6.54, z), (x * 1.8, 6.95, z - 0.12), (x * 5.0, 7.36, rr(7.2) + 0.03)], 0.008, d, seg=5, bend=0.12)
    for y in (5.70, 6.12): P.box(-0.24, y - 0.03, rr(6) - 0.03, 0.24, y + 0.03, rr(6) + 0.055, g, bev=0.004)
    P.box(-0.30, 5.50, rr(5.5) - 0.01, -0.26, 5.56, z + 0.24, g, bev=0.003); P.box(0.26, 5.50, rr(5.5) - 0.01, 0.30, 5.56, z + 0.24, g, bev=0.003); P.box(-0.30, 5.54, z - 0.20, 0.30, 5.58, z + 0.20, g, bev=0.003); P.tube([(0.20, 6.2, z + 0.20), (0.34, 6.1, z + 0.12), (0.30, 5.2, 0.10), (0.10, 4.6, rr(4.6))], 0.013, d, seg=6, bend=0.2)


@prop
def pole(): P = K.prop('pole', density=1, tile=512, lods=(0.4, 0.10), seed=3); pole_body(P, False)


@prop
def pole_t(): P = K.prop('pole_t', density=1, tile=576, lods=(0.4, 0.10), seed=4); pole_body(P, True)


def flood(P, x, y, z, tilt, g, d, lens):
    """Flood light looking to +z, turned down by `tilt`."""
    ob = [P.box(x - 0.21, y - 0.16, z - 0.09, x + 0.21, y + 0.16, z + 0.06, d, bev=0.02, seg=3), P.box(x - 0.235, y - 0.185, z + 0.055, x + 0.235, y + 0.185, z + 0.085, g, bev=0.008), P.box(x - 0.205, y - 0.155, z + 0.080, x + 0.205, y + 0.155, z + 0.0875, lens, bev=0.002)] + [P.box(x - 0.17 + i * 0.056, y - 0.14, z - 0.145, x - 0.160 + i * 0.056, y + 0.14, z - 0.085, d, bev=0.001) for i in range(7)] + [P.box(x + s * 0.24, y - 0.05, z - 0.03, x + s * 0.255, y + 0.05, z + 0.02, g, bev=0.002) for s in (1, -1)]
    P.xform(ob, rot=(tilt, 0, 0), pivot=(x, y, z)); [P.tube([(x + s * 0.248, y, z), (x + s * 0.248, y - 0.24, z), (x, y - 0.24, z)], 0.012, g, seg=6, bend=0.03) for s in (1, -1)]


@prop
def mast():
    """9 m octagonal steel mast; two flood lights on a crossarm along x, looking to +z."""
    P = K.prop('mast', tile=512, lods=(0.4, 0.10), seed=5); g = galv(); d = dark(); lens = mat('st_lens', None, base=(0.40, 0.42, 0.42), rough=0.12, metal=0.4, grime=0.55, bump=0.002, bumpsc=60); rr = lambda y: 0.110 - 0.050 * y / 9
    P.lathe([(rr(0), 0.36), (rr(3), 3), (rr(6), 6), (rr(9), 9.0), (0, 9.02)], (0, 0, 0), 'y', g, seg=8, sharp=20); P.box(-0.19, 0.35, -0.19, 0.19, 0.372, 0.19, g, bev=0.004); [P.cyl((x, 0.36, z), (x, 0.42, z), 0.014, d, seg=6) for x in (-0.15, 0.15) for z in (-0.15, 0.15)]; [P.box(-0.006 if a else -0.17, 0.37, -0.17 if a else -0.006, 0.006 if a else 0.17, 0.52, 0.17 if a else 0.006, g, bev=0.002, taper=None) for a in (0, 1)]
    P.box(-0.085, 1.15, rr(1) - 0.01, 0.085, 1.48, rr(1) + 0.10, mat('st_box', None, base=(0.36, 0.37, 0.35), rough=0.45, grime=0.6, streak=0.4, rust=0.25, rustsc=9), bev=0.006); P.tube([(0, 1.48, rr(1.5) + 0.03), (0, 8.8, rr(8.8) + 0.015)], 0.014, d, seg=6); P.tube([(0, 1.15, rr(1) + 0.05), (0, 0.36, rr(0) + 0.05)], 0.016, d, seg=6)
    for i in range(15): y = 2.4 + i * 0.42; P.cyl((-0.20, y, 0), (0.20, y, 0), 0.010, g, seg=6)
    P.box(-0.80, 9.04, -0.05, 0.80, 9.12, 0.03, g, bev=0.004); P.box(-0.09, 8.94, -0.06, 0.09, 9.05, 0.05, g, bev=0.004); [P.tube([(s * 0.55, 9.06, -0.01), (s * 0.05, 8.62, -0.01)], 0.014, g, seg=6) for s in (1, -1)]
    for x in (-0.52, 0.52): flood(P, x, 9.37, 0.03, 0.55, g, d, lens); P.tube([(x, 9.30, -0.12), (x * 0.8, 9.10, -0.14), (0.02, 9.05, -0.05)], 0.008, d, seg=5, bend=0.08)


@prop
def slamp():
    """Street lamp, 5.2 m; arm to +z, the lens (a mesh of src/weather.js) sits at (0, 4.94, 1.0)."""
    P = K.prop('slamp', tile=352, lods=(0.4, 0.10), seed=7); g = mat('st_gp', None, base=(0.115, 0.125, 0.120), rough=0.5, grime=0.55, streak=0.35, rust=0.30, rustsc=7, wear=0.3, wearc=(0.3, 0.3, 0.3), ground=0.4, groundh=0.3); al = mat('st_al', None, base=(0.30, 0.31, 0.31), rough=0.42, metal=0.5, grime=0.55, streak=0.3)
    P.lathe([(0.13, 0), (0.13, 0.03), (0.105, 0.06), (0.105, 0.85), (0.085, 0.90), (0.075, 2.6), (0.055, 4.75), (0.045, 4.85)], (0, 0, 0), 'y', g, seg=14); P.tube([(0, 4.6, 0), (0, 5.02, 0.04), (0, 5.10, 0.30), (0, 5.06, 0.78)], 0.036, g, seg=10, bend=0.22); P.box(-0.05, 0.32, 0.095, 0.05, 0.66, 0.112, g, bev=0.004); P.cyl((0, 0.60, 0.11), (0, 0.60, 0.118), 0.008, dark(), seg=8)
    def shell(u, v): a = PI * u; r = (0.5 - abs(v - 0.42) ** 2.2 * 1.5); return (0.165 * math.cos(a) * (0.55 + 0.9 * r), 4.965 + 0.125 * math.sin(a) ** 0.8 * (0.45 + 1.1 * r), 0.66 + 0.66 * v)
    P.grid(shell, 14, 12, al, sharp=60, thick=0.006, face=U); P.box(-0.15, 4.955, 0.70, 0.15, 4.972, 1.29, dark(), bev=0.004)
    P.lathe([(0.018, 0), (0.035, 0.0), (0.035, 0.05), (0.02, 0.07), (0, 0.07)], (0, 5.09, 1.0), 'y', dark(), seg=12)


CANVAS = dict(rough=0.93, nstr=0.8, grime=0.6, aod=0.35, noisec=0.12, streak=0.35, ground=0.5, groundh=0.45, bump=0.003, bumpsc=16)


@prop
def tent():
    """Ridge tent 7.0 (x) by 5.0 (z), walls 1.9 m, ridge 3.16 m, doorway 1.6 x 1.9 m in the +z wall."""
    P = K.prop('tent', tile=1024, lods=(0.4, 0.12), seed=9); W, D, h, H = 7.0, 5.0, 1.93, 3.16; c = mat('st_canvas', 'rough_linen', 0.35, base=(0.118, 0.128, 0.072), keep=0.6, **CANVAS); c2 = mat('st_canvas2', 'rough_linen', 0.35, base=(0.092, 0.100, 0.058), keep=0.6, **CANVAS); rope = mat('st_rope', 'hessian_230', 0.05, base=(0.36, 0.31, 0.21), rough=0.9, grime=0.5); wd = mat('st_pw', 'wood_planks_grey', 1.0, base=(0.25, 0.18, 0.11), keep=0.7, rough=0.75, grime=0.5); g = galv(); n = lambda *v: mnoise.noise(Vector(v))
    ov = 0.30; posts = [-3.5, -1.75, 0, 1.75, 3.5]
    sag = lambda x, t: -0.055 * math.sin(PI * min(1, abs(((x + 3.5) / 1.75) % 1.0))) * math.sin(PI * min(1, t)) ** 0.7 - 0.05 * math.sin(PI * min(1, t * 1.05)) if abs(x) < 3.5 else -0.04 * math.sin(PI * min(1, t))
    for s in (1, -1):                                                     # roof halves with a valance
        def roof(u, v, s=s):
            x = lerp(-W / 2 - ov, W / 2 + ov, u); t = min(1, v / 0.90); z = t * (D / 2 + 0.28); y = H + 0.05 - (H - h + 0.10) * t + sag(x, t) - 0.03 * math.sin(PI * u) * (1 - t) + 0.010 * n(x * 1.6, z * 1.3, s * 3)
            if v > 0.90: k = (v - 0.90) / 0.10; y -= 0.20 * k + 0.012 * math.sin(x * 11); z += 0.02 + 0.02 * n(x * 3, k, s)
            return (x, y, s * z)
        P.grid(roof, 56, 20, c, sharp=70, thick=0.008, face=(0, 1, 0.4 * s)); [P.tube([roof((x + W / 2 + ov) / (W + 2 * ov), v)[:1] + (roof((x + W / 2 + ov) / (W + 2 * ov), v)[1] + 0.006, roof((x + W / 2 + ov) / (W + 2 * ov), v)[2]) for v in (0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.90)], 0.010, c2, seg=5) for x in posts]
    P.tube([(-W / 2 - ov, H + 0.055, 0), (0, H + 0.025, 0), (W / 2 + ov, H + 0.055, 0)], 0.032, c2, seg=8)
    def wall(ax, fx, a0, a1, s, y1=lambda a: h, m=c, k=0):                # hanging wall: vertical folds, flared at the ground
        def f(u, v): a = lerp(a0, a1, u); y = lerp(0.0, y1(a), v); o = 0.020 * math.sin(a * 5.2 + 0.9 * math.sin(a * 2.3) + k) * (1 - v * 0.6) + 0.05 * (1 - v) ** 3 + 0.02 * n(a * 1.5, y * 2, k) - 0.03 * math.sin(PI * v); return (a, y, fx + s * o) if ax == 'x' else (fx + s * o, y, a)
        P.grid(f, max(4, int(abs(a1 - a0) * 9)), 9, m, sharp=70, thick=0.008, face=(0, 0, s) if ax == 'x' else (s, 0, 0))
    wall('x', -D / 2, -W / 2, W / 2, -1); wall('x', D / 2, -W / 2, -0.80, 1, k=2); wall('x', D / 2, 0.80, W / 2, 1, k=4); gb = lambda a: h + (H - h) * (1 - abs(a) / (D / 2)) - 0.02; wall('z', -W / 2, -D / 2, D / 2, -1, gb, k=1); wall('z', W / 2, -D / 2, D / 2, 1, gb, k=3)
    for s in (1, -1):                                                     # door flaps tied back, wall windows with rolled covers
        P.grid(lambda u, v, s=s: (s * (0.80 + 0.17 * u * (0.45 + 0.55 * abs(2 * v - 0.9)) + 0.02), lerp(0.06, 1.88, v), D / 2 + 0.05 + 0.055 * math.sin(PI * 2.5 * u) + 0.02), 10, 12, c2, sharp=70, thick=0.008, face=F); P.tube([(s * 0.80, 0.86, D / 2 + 0.03), (s * 0.90, 0.88, D / 2 + 0.13), (s * 1.00, 0.86, D / 2 + 0.03)], 0.010, rope, seg=5, bend=0.05)
        for x in (-2.35, 2.35): P.box(x - 0.42, 0.98, s * (D / 2 + 0.035), x + 0.42, 1.50, s * (D / 2 + 0.050), mat('st_mesh', None, base=(0.020, 0.022, 0.018), rough=0.9, grime=0.4), bev=0.002); P.tube([(x - 0.46, 1.56, s * (D / 2 + 0.055)), (x + 0.46, 1.56, s * (D / 2 + 0.055))], 0.038, c2, seg=8); [P.box(x + e, 0.94, s * (D / 2 + 0.040), x + e + 0.04, 1.62, s * (D / 2 + 0.056), c2, bev=0.003) for e in (-0.46, 0.42)]; P.box(x - 0.46, 0.93, s * (D / 2 + 0.040), x + 0.46, 0.98, s * (D / 2 + 0.056), c2, bev=0.003)
    [P.cyl((x, 0, 0), (x, H, 0), 0.032, wd, seg=8) for x in (-W / 2 + 0.12, W / 2 - 0.12)]; P.cyl((-W / 2, H - 0.02, 0), (W / 2, H - 0.02, 0), 0.030, wd, seg=8); [P.cyl((x, 0, s * (D / 2 - 0.05)), (x, h, s * (D / 2 - 0.05)), 0.024, wd, seg=8) for x in posts if abs(x) > 0.1 for s in (1, -1)]
    for s in (1, -1):                                                     # guy ropes and pegs
        for x in posts: e = 1 if abs(x) < 3.4 else 1.15; a = (x * e, h - 0.03, s * (D / 2 + 0.29)); b = (x * e * (1.0 if abs(x) < 3 else 1.12), 0.05, s * (D / 2 + 1.20)); P.tube([a, b], 0.0075, rope, seg=5); P.cyl((b[0], -0.05, b[2] + s * 0.05), (b[0], 0.16, b[2] - s * 0.02 + s * 0.05), 0.012, g, seg=6); q = tuple(lerp(i, j, 0.62) for i, j in zip(a, b)); P.box(q[0] - 0.018, q[1] - 0.05, q[2] - 0.006, q[0] + 0.018, q[1] + 0.05, q[2] + 0.006, wd, bev=0.003)
        P.tube([(s * (W / 2 + 0.28), H + 0.03, 0), (s * (W / 2 + 1.75), 0.05, 0)], 0.0075, rope, seg=5); P.cyl((s * (W / 2 + 1.76), -0.05, 0), (s * (W / 2 + 1.72), 0.16, 0), 0.012, g, seg=6)
    P.box(-1.1, 1.95, D / 2 + 0.335, -0.5, 2.03, D / 2 + 0.345, c2, bev=0.002)


@prop
def towerroof():
    """Shed roof of the watchtowers: 5.0 x 5.0 m, rafters below, corrugated sheet above; y = 0 is the top of the posts."""
    P = K.prop('towerroof', tile=512, lods=(0.4, 0.12), seed=11); wd = mat('st_tw', 'wood_planks_grey', 1.2, base=(0.20, 0.145, 0.090), keep=0.7, rough=0.8, grime=0.6, aod=0.1); s = mat('st_tin', None, base=(0.25, 0.26, 0.25), metal=0.5, rough=0.5, rust=0.55, rustsc=3.5, streak=0.4, grime=0.55, noisec=0.12, wear=0.3)
    ry = lambda z: 0.13 + 0.055 * (z + 2.5) / 5 * 4
    for z in (-1.8, 1.8): P.box(-2.35, 0, z - 0.05, 2.35, ry(z) - 0.10, z + 0.05, wd, bev=0.004)
    for i in range(6): x = -2.2 + i * 0.88; P.prism([(-2.45, ry(-2.45) - 0.11), (2.45, ry(2.45) - 0.11), (2.45, ry(2.45) - 0.01), (-2.45, ry(-2.45) - 0.01)], 'x', x - 0.028, x + 0.028, wd, bev=0.003)
    for i in range(5): z = -2.3 + i * 1.15; P.box(-2.45, ry(z) - 0.012, z - 0.03, 2.45, ry(z) + 0.012, z + 0.03, wd, bev=0.002)
    for k in range(6): x0 = -2.52 + k * 0.84; dz = P.R.uniform(-0.05, 0.05); dy = 0.006 * (k % 2); P.grid(lambda u, v, x0=x0, dz=dz, dy=dy, k=k: (x0 + 0.88 * u, ry(-2.52 + 5.04 * v) + 0.022 + dy + 0.010 * math.sin(u * 0.88 / 0.076 * 2 * PI) + (0.05 * max(0, v - 0.93) / 0.07 * abs(math.sin(k * 2.1 + u))), -2.52 + 5.04 * v + dz), 47, 4, s, sharp=60, thick=0.003, face=U)
    P.box(-2.5, ry(2.5) - 0.12, 2.47, 2.5, ry(2.5) + 0.0, 2.50, wd, bev=0.003); P.box(-2.5, ry(-2.5) - 0.12, -2.50, 2.5, ry(-2.5), -2.47, wd, bev=0.003)
    d = dark(); P.box(-0.20, -0.16, 1.60, 0.20, 0.0, 1.72, d, bev=0.01); P.lathe([(0.02, 0), (0.10, 0.03), (0.13, 0.10), (0.13, 0.12)], (0, -0.16, 1.66), 'y', d, seg=14, cap=False)



@prop
def fridge():
    """Reach-in drinks fridge of the shop, 2.2 x 1.9 x 0.8 m, power off, mostly emptied; the door glass is gone."""
    P = K.prop('fridge', tile=512, lods=(0.4, 0.12), seed=13); R = P.R; W, H, D = 2.2, 1.9, 0.8; zf = D / 2; wh = mat('fr_w', None, base=(0.50, 0.51, 0.50), rough=0.42, grime=0.65, aod=0.1, streak=0.4, rust=0.25, rustsc=8, wear=0.3, wearc=(0.3, 0.25, 0.2), wearm=0, ground=0.4, groundh=0.2); d = dark(); al = mat('fr_al', None, base=(0.36, 0.37, 0.37), metal=0.85, rough=0.38, grime=0.55); inn = mat('fr_in', None, base=(0.30, 0.31, 0.31), rough=0.55, grime=0.7, aod=0.35)
    b = P.box(-W / 2, 0.10, -zf, W / 2, H, zf - 0.05, wh, bev=0.012, seg=2); P.cut(b, P.box(-W / 2 + 0.045, 0.30, -zf + 0.06, W / 2 - 0.045, H - 0.26, zf + 0.1, inn, bev=0, part='')); P.box(-W / 2 + 0.02, 0, -zf + 0.04, W / 2 - 0.02, 0.11, zf - 0.10, d, bev=0.004); [P.box(-W / 2 + 0.10, 0.035 + i * 0.022, zf - 0.102, W / 2 - 0.10, 0.045 + i * 0.022, zf - 0.094, al, bev=0.001) for i in range(3)]
    P.box(-W / 2, H - 0.255, zf - 0.055, W / 2, H - 0.005, zf + 0.005, mat('fr_hd', None, base=(0.10, 0.22, 0.36), rough=0.35, grime=0.6, streak=0.3, decals=[dict(img=decal('st_drink'), at=(0, H - 0.13, zf + 0.005), n=F, w=1.7, h=0.19, a=1, worn=0.08)]), bev=0.006)
    ys = [0.33, 0.62, 0.91, 1.20, 1.47]
    for y in ys: P.box(-W / 2 + 0.05, y - 0.006, -zf + 0.07, W / 2 - 0.05, y, zf - 0.13, al, bev=0); P.box(-W / 2 + 0.05, y - 0.012, zf - 0.135, W / 2 - 0.05, y + 0.030, zf - 0.128, wh, bev=0.001)
    cols = [(0.35, 0.03, 0.03), (0.03, 0.14, 0.30), (0.05, 0.22, 0.08), (0.42, 0.30, 0.04), (0.45, 0.45, 0.43)]
    for y in ys:
        for i in range(4):
            c = R.randrange(5); x = R.uniform(-0.95, 0.8); m = mat(f'fr_c{c}', None, base=cols[c], rough=0.32, metal=0.4, grime=0.45); can = R.random() < 0.6
            for k in range(R.randrange(1, 4)):
                px, pz = x + k * 0.074, R.uniform(-0.15, 0.20)
                if can: P.lathe([(0.026, 0), (0.033, 0.006), (0.033, 0.112), (0.027, 0.120), (0, 0.120)], (px, y, pz), 'y', m, seg=12)
                else: P.lathe([(0.030, 0), (0.033, 0.01), (0.033, 0.135), (0.013, 0.185), (0.013, 0.205), (0, 0.206)], (px, y, pz), 'y', m, seg=12)
    for i, open_ in ((0, 0), (1, 0.55), (2, 0)):                           # door frames
        x0 = -W / 2 + 0.03 + i * 0.7133; w = 0.705; fr = [P.box(x0, 0.295, zf - 0.045, x0 + w, 0.355, zf, al, bev=0.004), P.box(x0, H - 0.32, zf - 0.045, x0 + w, H - 0.265, zf, al, bev=0.004), P.box(x0, 0.355, zf - 0.045, x0 + 0.05, H - 0.32, zf, al, bev=0.004), P.box(x0 + w - 0.05, 0.355, zf - 0.045, x0 + w, H - 0.32, zf, al, bev=0.004), P.box(x0 + w - 0.040, 0.80, zf, x0 + w - 0.015, 1.30, zf + 0.035, d, bev=0.006)]
        if open_: P.xform(fr, rot=(0, -open_, 0), pivot=(x0, 0, zf))



@prop
def transformer():
    """Oil-filled main transformer of a small substation, 2.1 x 3.2 x 2.4 m; y = 0 on its plinth, bushings along x."""
    P = K.prop('transformer', density=1, tile=608, lods=(0.4, 0.12), seed=22); g = mat('tf_g', None, base=(0.175, 0.215, 0.195), rough=0.44, grime=0.65, aod=0.12, streak=0.55, rust=0.34, rustsc=6, noisec=0.12, wear=0.4, wearc=(0.30, 0.20, 0.13), wearm=0, ground=0.35, groundh=0.35); d = dark(); w = china(); br = mat('tf_br', None, base=(0.085, 0.036, 0.020), rough=0.16, grime=0.5, streak=0.3); gv = galv()
    P.box(-1.0, 0.16, -0.60, 1.0, 1.98, 0.60, g, bev=0.014); [P.box(-1.08, 0.0, z - 0.06, 1.08, 0.16, z + 0.06, d, bev=0.004) for z in (-0.42, 0.42)]
    for s_ in (-1, 1): [P.box(x - 0.028, 0.22, s_ * 0.60, x + 0.028, 1.92, s_ * 0.645, g, bev=0.004) for x in (-0.94, 0.0, 0.94) if not (x == 0.0 and s_ == 1)]; [P.box(s_ * 1.0, 0.22, z - 0.028, s_ * 1.045, 1.92, z + 0.028, g, bev=0.004) for z in (-0.3, 0.3)]
    P.box(-1.06, 1.965, -0.66, 1.06, 2.005, 0.66, g, bev=0.004); P.box(-1.05, 2.010, -0.65, 1.05, 2.055, 0.65, g, bev=0.005)
    for i in range(11): x = -0.97 + i * 0.194; [P.cyl((x, 1.95, z), (x, 2.075, z), 0.013, gv, seg=6) for z in (-0.625, 0.625)]
    for z in (-0.35, 0, 0.35): [P.cyl((x, 1.95, z), (x, 2.075, z), 0.013, gv, seg=6) for x in (-1.03, 1.03)]
    for s_ in (-1, 1):                                                    # two banks of radiator plates on either side
        for c in (-0.58, 0.58):
            for y in (0.46, 1.76): P.cyl((c - 0.38, y, s_ * 0.76), (c + 0.38, y, s_ * 0.76), 0.042, g, seg=12); P.cyl((c, y, s_ * 0.59), (c, y, s_ * 0.76), 0.050, g, seg=12); P.cyl((c, y, s_ * 0.645), (c, y, s_ * 0.675), 0.085, g, seg=14)
            for i in range(8): x = c - 0.36 + i * 0.103; P.box(x - 0.010, 0.40, min(s_ * 0.70, s_ * 1.17), x + 0.010, 1.82, max(s_ * 0.70, s_ * 1.17), g, bev=0)
            for y in (0.55, 1.65): P.box(c - 0.38, y - 0.012, s_ * 1.135 - 0.006, c + 0.38, y + 0.012, s_ * 1.135 + 0.006, g, bev=0)
    P.lathe([(0, -0.80), (0.12, -0.79), (0.205, -0.75), (0.22, -0.72), (0.22, 0.72), (0.205, 0.75), (0.12, 0.79), (0, 0.80)], (0, 2.66, -0.38), 'x', g, seg=22); [P.box(x - 0.05, 2.05, -0.44, x + 0.05, 2.47, -0.32, g, bev=0.004) for x in (-0.52, 0.52)]
    P.lathe([(0.075, 0), (0.075, 0.03), (0.06, 0.034), (0, 0.034)], (0.79, 2.66, -0.38), 'x', d, seg=18); P.lathe([(0.058, 0), (0, 0.001)], (0.826, 2.66, -0.38), 'x', w, seg=18); P.tube([(0.30, 2.48, -0.34), (0.30, 2.30, -0.20), (0.30, 2.24, -0.04), (0.30, 2.05, 0.02)], 0.028, g, seg=8, bend=0.08); P.box(0.24, 2.20, -0.18, 0.36, 2.33, -0.02, g, bev=0.01)
    for x in (-0.7, 0.0, 0.7):                                            # high-voltage bushings, brown porcelain
        P.lathe([(0.15, 0), (0.15, 0.03), (0.10, 0.035), (0.10, 0.10), (0.07, 0.11)], (x, 2.05, 0.06), 'y', gv, seg=16); pr = [(0.062, 0.10)]
        for i in range(7): y = 0.15 + i * 0.115; pr += [(0.058, y), (0.108, y + 0.022), (0.110, y + 0.032), (0.060, y + 0.050)]
        P.lathe([*pr, (0.050, 0.96), (0.046, 1.0)], (x, 2.05, 0.06), 'y', br, seg=16, sharp=50); P.lathe([(0.048, 1.0), (0.048, 1.05), (0.022, 1.06), (0.018, 1.17), (0, 1.175)], (x, 2.05, 0.06), 'y', gv, seg=12)
    for i in range(4): ins(P, -0.42 + i * 0.28, 2.05, 0.44, br, 1.35)
    P.tube([(-0.42, 2.34, 0.44), (-0.44, 2.40, 0.50), (-0.86, 2.36, 0.56), (-1.02, 2.12, 0.55), (-1.05, 0.2, 0.52)], 0.020, d, seg=6, bend=0.08); P.tube([(0.42, 2.34, 0.44), (0.46, 2.40, 0.50), (0.88, 2.34, 0.54), (1.04, 2.10, 0.52), (1.06, 0.1, 0.50)], 0.020, d, seg=6, bend=0.08)
    P.box(-0.17, 0.62, 0.60, 0.17, 1.42, 0.86, mat('tf_c', None, base=(0.33, 0.345, 0.325), rough=0.42, grime=0.6, streak=0.45, rust=0.26, rustsc=8, wear=0.35, decals=[dict(img=decal('tf_name'), at=(0, 1.20, 0.86), n=F, w=0.24, h=0.16, a=1, worn=0.05, rough=0.35), dict(img=decal('tf_hv'), at=(0, 0.92, 0.86), n=F, w=0.19, h=0.19, a=1, worn=0.12)]), bev=0.006); P.box(-0.185, 1.42, 0.60, 0.185, 1.445, 0.89, gv, bev=0.003); P.box(0.115, 0.98, 0.86, 0.14, 1.08, 0.885, d, bev=0.004)
    P.cyl((-0.9, 0.26, 0.60), (-0.9, 0.26, 0.74), 0.035, g, seg=10); P.cyl((-0.9, 0.26, 0.70), (-0.9, 0.36, 0.70), 0.012, gv, seg=6); P.lathe([(0.045, 0), (0.052, 0.006), (0.045, 0.012)], (-0.9, 0.355, 0.70), 'y', mat('tf_r', None, base=(0.28, 0.03, 0.022), rough=0.5, grime=0.5), seg=14)
    P.box(-0.3, 0.9, -0.606, 0.3, 1.5, -0.602, mat('tf_s', None, base=(0.175, 0.215, 0.195), rough=0.44, grime=0.6, streak=0.5, decals=[dict(img=decal('tf_hv'), at=(0, 1.2, -0.606), n=(0, 0, -1), w=0.46, h=0.46, a=1, worn=0.10)]), bev=0); P.tube([(-0.99, 1.5, -0.2), (-1.06, 1.3, -0.2), (-1.06, 0.02, -0.2)], 0.012, mat('tf_cu', None, base=(0.20, 0.30, 0.24), rough=0.7), seg=5)
    for x in (-0.86, 0.86): [P.prism([(x - 0.05, 2.05), (x + 0.05, 2.05), (x + 0.03, 2.15), (x - 0.03, 2.15)], 'z', z - 0.012, z + 0.012, g, bev=0.002) for z in (-0.52, 0.52)]


@prop
def leverframe():
    """Signal lever frame, 3.4 x 0.5 m: twelve levers in an iron frame (0.77 high), a wooden desk at the right end; the signalman stands at +z."""
    P = K.prop('leverframe', density=1, tile=448, lods=(0.4, 0.12), seed=23); ir = mat('lf_i', None, base=(0.030, 0.050, 0.040), rough=0.42, grime=0.5, wear=0.55, wearc=(0.16, 0.16, 0.155), wearm=0.6, ground=0.3, groundh=0.2); st = mat('lf_s', None, base=(0.46, 0.46, 0.45), metal=0.95, rough=0.26, grime=0.35, rust=0.12); tp = mat('lf_t', 'metal_plate_02', 0.6, base=(0.16, 0.165, 0.16), metal=0.6, rough=0.45, grime=0.6, keep=0.7); d = dark(); wd = mat('lf_w', 'wood_planks_grey', 1.0, base=(0.22, 0.135, 0.070), keep=0.5, rough=0.5, nstr=0.4, grime=0.5, wear=0.3, wearc=(0.34, 0.24, 0.14), wearm=0); R = P.R
    P.box(-1.70, 0.0, -0.25, 0.62, 0.735, 0.25, ir, bev=0.008); P.box(-1.72, 0.735, -0.26, 0.64, 0.765, 0.265, tp, bev=0.004)
    for i in range(4): P.box(-1.66 + i * 0.568, 0.09, 0.25, -1.14 + i * 0.568, 0.66, 0.262, ir, bev=0.004); [P.cyl((-1.64 + i * 0.568 + a * 0.48, 0.11 + b * 0.53, 0.258), (-1.64 + i * 0.568 + a * 0.48, 0.11 + b * 0.53, 0.272), 0.012, st, seg=6) for a in (0, 1) for b in (0, 1)]
    col = [mat('lf_red', None, base=(0.30, 0.022, 0.018), rough=0.34, grime=0.4, wear=0.6, wearc=(0.34, 0.34, 0.33)), mat('lf_blu', None, base=(0.020, 0.065, 0.22), rough=0.34, grime=0.4, wear=0.6, wearc=(0.34, 0.34, 0.33)), mat('lf_blk', None, base=(0.024, 0.024, 0.026), rough=0.34, grime=0.4, wear=0.6, wearc=(0.34, 0.34, 0.33)), mat('lf_yel', None, base=(0.46, 0.30, 0.020), rough=0.34, grime=0.4, wear=0.6, wearc=(0.34, 0.34, 0.33))]
    for i in range(12):
        x = -1.58 + i * 0.187; a = 0.40 if i in (2, 5, 6, 9) else -0.15; c = col[(0, 0, 1, 1, 2, 0, 0, 1, 3, 1, 2, 0)[i]]; at = lambda r, o=0.0: (x, 0.52 + r * math.cos(a) - o * math.sin(a), r * math.sin(a) + o * math.cos(a))
        P.box(x - 0.034, 0.765, -0.20, x + 0.034, 0.790, 0.215, ir, bev=0.004); P.box(x - 0.010, 0.790, -0.19, x + 0.010, 0.7925, 0.205, d, bev=0)
        P.box(x - 0.008, 0.52 + 0.16, -0.022, x + 0.008, 0.52 + 0.86, 0.022, c, bev=0.003, rot=(a, 0, 0), pivot=(x, 0.52, 0)); P.cyl(at(0.85), at(1.09), 0.0135, st, seg=10, bev=0.004); P.tube([at(0.60, 0.026), at(0.80, 0.030), at(0.93, 0.040), at(1.06, 0.044)], 0.0055, st, seg=6, bend=0.03); P.cyl(at(0.34, 0.026), at(0.60, 0.026), 0.005, st, seg=5)
        P.box(x - 0.030, 0.52 + 0.56, 0.022, x + 0.030, 0.52 + 0.62, 0.026, mat(f'lf_n{i}', None, base=(0.55, 0.54, 0.48), rough=0.3, decals=[dict(img=decal(f'lv_{i + 1}'), at=(x, 0.52 + 0.59 * math.cos(a), 0.59 * math.sin(a) + 0.03), n=F, w=0.058, h=0.058, a=1, worn=0)]), bev=0, rot=(a, 0, 0), pivot=(x, 0.52, 0))
    P.box(0.66, 0.0, -0.24, 0.70, 0.765, 0.24, wd, bev=0.004); P.box(1.66, 0.0, -0.24, 1.70, 0.765, 0.24, wd, bev=0.004); P.box(0.70, 0.10, -0.24, 1.66, 0.765, 0.22, wd, bev=0.004); P.box(0.645, 0.765, -0.265, 1.72, 0.80, 0.275, wd, bev=0.006)
    for x in (0.72, 1.19): P.box(x, 0.54, 0.22, x + 0.45, 0.74, 0.236, wd, bev=0.004); P.lathe([(0.008, 0), (0.008, 0.012), (0.017, 0.018), (0.015, 0.028), (0, 0.030)], (x + 0.225, 0.64, 0.236), 'z', st, seg=10)
    P.box(0.72, 0.13, 0.22, 1.17, 0.52, 0.236, wd, bev=0.004); P.box(1.19, 0.13, 0.22, 1.64, 0.52, 0.236, wd, bev=0.004)


@prop
def firebox():
    """Outdoor hydrant cabinet, 0.90 x 1.30 x 0.46 m."""
    P = K.prop('firebox', density=1, tile=224, lods=(0.4, 0.12), seed=25); r = mat('fb_r', None, base=(0.30, 0.026, 0.020), rough=0.40, grime=0.55, streak=0.4, rust=0.28, rustsc=7, wear=0.5, wearc=(0.30, 0.16, 0.11), wearm=0, ground=0.4, decals=[dict(img=decal('dr_hyd'), at=(0, 0.98, 0.21), n=F, w=0.52, h=0.16, a=1, worn=0.1)]); d = dark(); w = mat('fb_w', None, base=(0.55, 0.54, 0.50), rough=0.45, grime=0.5, decals=[dict(img=decal('dr_hyd'), at=(0, 0.98, 0.228), n=F, w=0.54, h=0.165, a=1, worn=0.08)])
    [P.box(x - 0.025, 0, z - 0.025, x + 0.025, 0.24, z + 0.025, d, bev=0.003) for x in (-0.38, 0.38) for z in (-0.17, 0.17)]; P.box(-0.44, 0.22, -0.22, 0.44, 1.22, 0.21, r, bev=0.008); P.box(-0.47, 1.22, -0.25, 0.47, 1.26, 0.26, r, bev=0.006, rot=(0.04, 0, 0)); P.box(-0.425, 0.25, 0.21, -0.004, 1.20, 0.224, r, bev=0.004); P.box(0.004, 0.25, 0.21, 0.425, 1.20, 0.224, r, bev=0.004); P.box(-0.30, 0.89, 0.222, 0.30, 1.07, 0.228, w, bev=0.001); P.box(-0.055, 0.66, 0.224, -0.030, 0.78, 0.245, galv(), bev=0.004); [P.box(-0.36 + k * 0.42, 0.32 + i * 0.03, 0.222, -0.08 + k * 0.42, 0.334 + i * 0.03, 0.230, d, bev=0) for i in range(4) for k in (0, 1)]


@prop
def bicycle():
    """City bicycle with basket, carrier and chain case, 1.78 m long (z), front at +z, standing upright on y = 0."""
    P = K.prop('bicycle', density=1, tile=352, lods=(0.45, 0.14), seed=28); f = mat('bc_f', None, base=(0.40, 0.41, 0.40), tint=True, metal=0.25, rough=0.34, grime=0.5, rust=0.30, rustsc=9, wear=0.5, wearc=(0.28, 0.17, 0.11), wearm=0); c = mat('bc_c', None, base=(0.42, 0.42, 0.41), metal=0.9, rough=0.30, grime=0.5, rust=0.45, rustsc=12); t_ = mat('bc_t', None, base=(0.022, 0.022, 0.023), rough=0.85, grime=0.6, ground=0.4, groundh=0.7); k = dark(); s_ = mat('bc_s', None, base=(0.050, 0.034, 0.026), rough=0.55, grime=0.4, wear=0.4, wearc=(0.18, 0.13, 0.09), wearm=0); r = 0.325
    for z in (-0.56, 0.56):
        P.lathe([(r - 0.018, -0.016), (r, -0.013), (r + 0.007, 0), (r, 0.013), (r - 0.018, 0.016), (r - 0.022, 0), (r - 0.018, -0.016)], (0, r + 0.005, z), 'x', t_, seg=26, cap=False, sharp=70); P.lathe([(r - 0.036, -0.010), (r - 0.018, -0.014), (r - 0.018, 0.014), (r - 0.036, 0.010), (r - 0.036, -0.010)], (0, r + 0.005, z), 'x', c, seg=26, cap=False, sharp=50); P.cyl((-0.05, r + 0.005, z), (0.05, r + 0.005, z), 0.016, c, seg=8)
        for i in range(18): a = i * PI / 9 + (0.2 if i % 2 else 0); P.cyl((0.022 * (1 if i % 2 else -1), r + 0.005 + 0.016 * math.sin(a), z + 0.016 * math.cos(a)), (0, r + 0.005 + (r - 0.03) * math.sin(a), z + (r - 0.03) * math.cos(a)), 0.0019, c, seg=3)
        a0, da = (0.55, 150) if z > 0 else (0.35, 172); P.lathe([(r + 0.030, -0.026), (r + 0.040, 0), (r + 0.030, 0.026)], (0, r + 0.005, z), 'x', c, seg=12, cap=False, phase=(PI / 2 - RAD(da) / 2) + (0.15 if z > 0 else 0.35), arcdeg=da, sharp=70)
    bb = (0, 0.285, -0.10); hb, ht = (0, 0.62, 0.385), (0, 0.82, 0.325); P.tube([hb, (0, 0.46, 0.22), (0, 0.33, 0.02), bb], 0.017, f, seg=8, bend=0.12); P.tube([(0, 0.69, 0.362), (0, 0.53, 0.20), (0, 0.42, 0.02), (0, 0.40, -0.13)], 0.013, f, seg=8, bend=0.12); P.cyl(hb, ht, 0.021, f, seg=10); P.cyl(bb, (0, 0.67, -0.235), 0.016, f, seg=8); P.cyl((0, 0.66, -0.232), (0, 0.80, -0.283), 0.012, c, seg=8); P.cyl((-0.045, 0.285, -0.10), (0.045, 0.285, -0.10), 0.022, c, seg=10)
    for x in (-1, 1): P.tube([(x * 0.012, 0.64, -0.225), (x * 0.055, 0.50, -0.40), (x * 0.060, 0.33, -0.56)], 0.0085, f, seg=6); P.tube([(x * 0.02, 0.285, -0.12), (x * 0.055, 0.30, -0.34), (x * 0.060, 0.33, -0.56)], 0.0085, f, seg=6); P.tube([(x * 0.030, 0.60, 0.392), (x * 0.050, 0.52, 0.425), (x * 0.055, 0.40, 0.480), (x * 0.055, 0.33, 0.56)], 0.011, f, seg=6, bend=0.10)
    P.cyl(ht, (0, 1.00, 0.27), 0.012, c, seg=8); P.tube([(-0.29, 1.03, -0.02), (-0.285, 1.03, 0.10), (-0.22, 1.02, 0.24), (-0.06, 1.0, 0.275), (0.06, 1.0, 0.275), (0.22, 1.02, 0.24), (0.285, 1.03, 0.10), (0.29, 1.03, -0.02)], 0.011, c, seg=7, bend=0.06); [P.cyl((x * 0.29, 1.03, -0.035), (x * 0.286, 1.03, 0.085), 0.016, k, seg=8, bev=0.003) for x in (-1, 1)]; [P.tube([(x * 0.262, 1.018, 0.16), (x * 0.300, 1.000, 0.10), (x * 0.305, 0.995, -0.01)], 0.005, c, seg=5) for x in (-1, 1)]
    P.grid(lambda u, v: ((u - 0.5) * 2 * (0.024 + 0.080 * max(0, 1 - v * 1.7) ** 0.8 + 0.010), 0.845 - 0.060 * abs(2 * u - 1) ** 3 + 0.012 * math.cos(v * 5) - (0.02 if v > 0.97 else 0), -0.40 + v * 0.27), 8, 10, s_, thick=0.03, sharp=70)
    for y, e in ((0.70, 0.0), (0.76, 0.010), (0.82, 0.020), (0.88, 0.028), (0.95, 0.036)): w, z0, z1 = 0.130 + e, 0.430 - e * 0.2, 0.660 + e; P.tube([(-w, y, z0), (w, y, z0), (w, y, z1), (-w, y, z1)], 0.0032 if y < 0.94 else 0.006, c, seg=3 if y < 0.94 else 5, closed=True)
    for i in range(8): u = -1 + i * 2 / 7; P.cyl((u * 0.130, 0.70, 0.660), (u * 0.166, 0.95, 0.696), 0.0026, c, seg=3); P.cyl((u * 0.130, 0.70, 0.430), (u * 0.166, 0.95, 0.423), 0.0026, c, seg=3); P.cyl((u * 0.130, 0.70, 0.430), (u * 0.130, 0.70, 0.660), 0.0026, c, seg=3)
    for i in range(5): z = 0.46 + i * 0.045; [P.cyl((x * 0.130, 0.70, z), (x * 0.166, 0.95, z + (i - 2) * 0.012 + 0.01), 0.0026, c, seg=3) for x in (-1, 1)]
    P.tube([(-0.055, 0.70, -0.30), (-0.060, 0.70, -0.76), (0.060, 0.70, -0.76), (0.055, 0.70, -0.30)], 0.006, c, seg=5); [P.cyl((-0.058, 0.70, z), (0.058, 0.70, z), 0.0045, c, seg=4) for z in (-0.38, -0.47, -0.56, -0.65)]; [P.cyl((x * 0.058, 0.70, -0.62), (x * 0.065, 0.335, -0.56), 0.0045, c, seg=4) for x in (-1, 1)]
    P.box(0.050, 0.225, -0.60, 0.064, 0.345, 0.0, f, bev=0.006); P.cyl((0.05, 0.285, -0.10), (0.072, 0.285, -0.10), 0.075, f, seg=16, bev=0.003)
    for x, a in ((1, 0.7), (-1, 0.7 + PI)): e = (x * 0.095, 0.285 + 0.165 * math.sin(a), -0.10 + 0.165 * math.cos(a)); P.cyl((x * 0.085, 0.285, -0.10), e, 0.009, c, seg=6); P.box(min(e[0], e[0] + x * 0.09), e[1] - 0.010, e[2] - 0.035, max(e[0], e[0] + x * 0.09), e[1] + 0.012, e[2] + 0.035, k, bev=0.003)
    P.tube([(-0.075, 0.32, -0.55), (-0.13, 0.012, -0.66), (0.13, 0.012, -0.66), (0.075, 0.32, -0.55)], 0.0075, c, seg=5); P.lathe([(0.0, 0), (0.028, 0.004), (0.036, 0.03), (0.030, 0.06), (0, 0.065)], (0.07, 0.60, 0.42), 'z', c, seg=10)



@prop
def door():
    """Steel fire door 1.0 x 2.1 m, 52 mm thick: hinge edge at x = 0, foot at y = 0, both faces alike (closer on the -z side)."""
    P = K.prop('door', density=1, tile=416, lods=(0.4, 0.14), seed=29); f = mat('do_f', None, base=(0.42, 0.42, 0.41), tint=True, rough=0.42, rvar=0.2, grime=0.62, aod=0.08, streak=0.35, rust=0.30, rustsc=7, wear=0.55, wearc=(0.24, 0.235, 0.23), wearm=0.3, noisec=0.10, ground=0.45, groundh=0.30, dent=0.0015); s_ = mat('do_s', None, base=(0.44, 0.44, 0.43), metal=0.9, rough=0.32, grime=0.45, rust=0.12, wear=0.3); d = dark()
    P.box(0.0, 0.008, -0.021, 1.0, 2.10, 0.021, f, bev=0.003)
    for z in (1, -1):
        a, b = sorted((z * 0.021, z * 0.026))
        for x0, y0, x1, y1 in ((0.0, 0.008, 0.095, 2.10), (0.905, 0.008, 1.0, 2.10), (0.095, 1.995, 0.905, 2.10), (0.095, 0.95, 0.905, 1.075), (0.095, 0.008, 0.905, 0.27)): P.box(x0, y0, a, x1, y1, b, f, bev=0.002)
        P.box(0.03, 0.03, *sorted((z * 0.026, z * 0.0285))[:1], 0.97, 0.235, sorted((z * 0.026, z * 0.0285))[1], s_, bev=0.001); [P.cyl((x, y, z * 0.028), (x, y, z * 0.031), 0.006, d, seg=6) for x in (0.055, 0.5, 0.945) for y in (0.055, 0.21)]
        P.box(0.255, 0.355, *sorted((z * 0.020, z * 0.030))[:1], 0.745, 0.705, sorted((z * 0.020, z * 0.030))[1], f, bev=0.002); [P.box(0.285, 0.385 + i * 0.037, *sorted((z * 0.026, z * 0.036))[:1], 0.715, 0.400 + i * 0.037, sorted((z * 0.026, z * 0.036))[1], f, bev=0.001, rot=(z * 0.55, 0, 0)) for i in range(8)]
        P.box(0.916, 0.925, *sorted((z * 0.024, z * 0.031))[:1], 0.966, 1.165, sorted((z * 0.024, z * 0.031))[1], s_, bev=0.002); P.cyl((0.941, 1.00, z * 0.028), (0.941, 1.00, z * 0.066), 0.011, s_, seg=10); P.tube([(0.946, 1.00, z * 0.066), (0.90, 1.00, z * 0.068), (0.818, 0.996, z * 0.060)], 0.0095, s_, seg=8, bend=0.02); P.lathe([(0.017, 0), (0.017, z * 0.008), (0.013, z * 0.011), (0, z * 0.011)], (0.941, 1.115, z * 0.031), 'z', s_, seg=14); P.box(0.9395, 1.106, *sorted((z * 0.0418, z * 0.0424))[:1], 0.9425, 1.124, sorted((z * 0.0418, z * 0.0424))[1], d, bev=0)
    for y in (0.28, 1.05, 1.84): P.cyl((-0.004, y - 0.055, 0.0), (-0.004, y + 0.055, 0.0), 0.0125, s_, seg=10, bev=0.002); P.box(0.0, y - 0.05, 0.019, 0.035, y + 0.05, 0.0285, s_, bev=0.001)
    P.box(0.10, 1.985, -0.072, 0.36, 2.045, -0.026, s_, bev=0.005); P.tube([(0.30, 2.05, -0.050), (0.52, 2.055, -0.115), (0.16, 2.062, -0.075)], 0.006, s_, seg=5)


if __name__ == '__main__': K.run(SET, ARGS)
