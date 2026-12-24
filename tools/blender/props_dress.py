"""What people left behind and what hangs on walls -> public/models/props/dress.glb.
    blender -b --factory-startup --python tools/blender/props_dress.py -- [preview] [name…|all]
Wall pieces: back at z = 0, front +z, y = 0 at their lower edge. Floor pieces stand on y = 0. Lettering: decals.py dr_* (invented)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('dress', size=2048)
K.keep = ('board', 'wboard', 'mapboard', 'poster_a', 'poster_b', 'poster_c', 'poster_d', 'poster_e', 'flyer', 'calendar', 'clock', 'exitsign', 'extsign', 'hydrant')   # lettering: full size in the atlas
F, B, U, Rr = (0, 0, 1), (0, 0, -1), (0, 1, 0), (1, 0, 0)
SET = {}


def prop(fn): SET[fn.__name__] = fn; return fn


STEEL = dict(rough=0.46, rvar=0.15, wear=0.5, wearc=(0.24, 0.21, 0.18), wearm=0.4, wearr=0.6, edge=0.004, grime=0.55, aod=0.10, streak=0.18, rust=0.14, rustsc=7, noisec=0.09)
def alu(): return mat('dr_alu', None, base=(0.40, 0.41, 0.41), metal=0.85, rough=0.36, grime=0.5)
def dark(): return mat('dr_dark', None, base=(0.030, 0.031, 0.033), rough=0.55, grime=0.5, wear=0.4, wearc=(0.10, 0.10, 0.10), wearm=0)
def white(): return mat('dr_white_', None, base=(0.52, 0.52, 0.49), **{**STEEL, 'rust': 0.10})
def paper(): return mat('dr_paper', None, base=(0.56, 0.54, 0.47), rough=0.92, noisec=0.10, grime=0.35)


def framed(name, w, h, dec, tile, seed, fr=0.022, tray=False):
    def fn():
        P = K.prop(name, tile=tile, lods=(0.4,), seed=seed); a = alu(); P.box(-w / 2, 0, 0, w / 2, h, 0.016, mat(name + '_f', None, base=(0.4, 0.4, 0.38), rough=0.7, grime=0.35, aod=0.05, decals=[dict(img=decal(dec), at=(0, h / 2, 0.016), n=F, w=w - 0.01, h=h - 0.01, a=1, worn=0, rough=0.35 if tray else 0.85)]), bev=0.001)
        for x in (-1, 1): P.box(*sorted((x * w / 2, x * (w / 2 - fr)))[:1], 0, 0, sorted((x * w / 2, x * (w / 2 - fr)))[1], h, 0.026, a, bev=0.004)
        P.box(-w / 2, 0, 0, w / 2, fr, 0.026, a, bev=0.004); P.box(-w / 2, h - fr, 0, w / 2, h, 0.026, a, bev=0.004)
        if tray: P.box(-w / 2 + 0.1, -0.012, 0.0, w / 2 - 0.1, 0.004, 0.075, a, bev=0.003); [P.cyl((x, 0.016, 0.045), (x + 0.12, 0.016, 0.05), 0.009, m, seg=8) for x, m in ((-0.3, dark()), (-0.1, mat('dr_redp', None, base=(0.4, 0.03, 0.03), rough=0.4)))]; P.box(0.22, 0.004, 0.02, 0.36, 0.036, 0.065, dark(), bev=0.006)
    SET[name] = fn


framed('board', 1.20, 0.90, 'dr_board', 384, 3, 0.028); framed('wboard', 1.50, 0.90, 'dr_white', 384, 4, 0.020, True); framed('mapboard', 1.30, 1.00, 'dr_map', 352, 5, 0.026)


def poster(name, dec, w, h, seed, tile=160):
    def fn():
        P = K.prop(name, tile=tile, lods=(), seed=seed); m = mat(name + '_m', None, base=(0.55, 0.54, 0.50), rough=0.6, grime=0.4, aod=0.03, noisec=0.07, bump=0.0015, bumpsc=7, decals=[dict(img=decal(dec), at=(0, h / 2, 0.004), n=F, w=w, h=h, a=1, worn=0.02, rough=0.55, depth=0.08, ncos=0.3)])
        P.grid(lambda u, v: ((u - 0.5) * w, v * h, 0.004 + 0.030 * max(0, (u - 0.72) / 0.28) ** 2 * max(0, (0.30 - v) / 0.30) ** 1.5 + 0.0015 * math.sin(u * 9 + v * 5)), 8, 8, m, face=F, sharp=80); [P.box(x * (w / 2 - 0.02) - 0.018, y - 0.012, 0.004, x * (w / 2 - 0.02) + 0.018, y + 0.012, 0.007, mat('dr_tape', None, base=(0.50, 0.46, 0.33), rough=0.35, grime=0.4), bev=0) for x in (-1, 1) for y in (h - 0.012, 0.014) if not (x == 1 and y < 0.1)]
    SET[name] = fn


poster('poster_a', 'dr_p0', 0.50, 0.72, 6); poster('poster_b', 'dr_p1', 0.50, 0.72, 7); poster('poster_c', 'dr_p2', 0.50, 0.72, 8); poster('poster_d', 'dr_p3', 0.50, 0.72, 9); poster('poster_e', 'dr_p4', 0.50, 0.72, 10); poster('flyer', 'dr_p5', 0.21, 0.30, 11, 96); poster('calendar', 'dr_cal', 0.30, 0.50, 12, 112)


@prop
def clock():
    P = K.prop('clock', tile=128, lods=(0.4,), seed=13); m = mat('ck_f', None, base=(0.5, 0.5, 0.48), rough=0.35, grime=0.3, decals=[dict(img=decal('dr_clock'), at=(0, 0.16, 0.030), n=F, w=0.29, h=0.29, a=1, worn=0)]); P.lathe([(0.16, 0), (0.165, 0.02), (0.160, 0.042), (0.146, 0.040), (0.146, 0.030)], (0, 0.16, 0), 'z', dark(), seg=28, cap=False); P.lathe([(0.147, 0.029), (0, 0.030)], (0, 0.16, 0), 'z', m, seg=28, cap=False)


@prop
def exitsign():
    P = K.prop('exitsign', tile=128, lods=(), seed=14); P.box(-0.21, 0, 0, 0.21, 0.215, 0.045, mat('ex_m', None, base=(0.5, 0.52, 0.5), rough=0.3, grime=0.35, decals=[dict(img=decal('dr_exit'), at=(0, 0.108, 0.045), n=F, w=0.40, h=0.20, a=1, worn=0, rough=0.25)]), bev=0.006)


@prop
def extsign():
    P = K.prop('extsign', tile=96, lods=(), seed=15); P.box(-0.05, 0, 0, 0.05, 0.30, 0.004, mat('es_m', None, base=(0.45, 0.03, 0.02), rough=0.45, grime=0.3, decals=[dict(img=decal('dr_ext'), at=(0, 0.15, 0.004), n=F, w=0.10, h=0.30, a=1, worn=0.02)]), bev=0.001)


@prop
def lightswitch():
    """Switch box with its conduit to the ceiling (1.9 m)."""
    P = K.prop('lightswitch', tile=112, lods=(0.5,), seed=16); w = white(); P.box(-0.04, 0, 0, 0.04, 0.12, 0.030, w, bev=0.006); [P.box(x - 0.011, 0.045, 0.030, x + 0.011, 0.078, 0.036, dark(), bev=0.002) for x in (-0.014, 0.014)]; g = alu(); P.tube([(0, 0.12, 0.016), (0, 1.90, 0.016)], 0.0105, g, seg=8); [P.box(-0.022, y, 0, 0.022, y + 0.018, 0.029, g, bev=0.002) for y in (0.22, 0.95, 1.7)]


@prop
def radiator():
    P = K.prop('radiator', tile=256, lods=(0.4, 0.12), seed=17); w = mat('ra_w', None, base=(0.46, 0.46, 0.41), **{**STEEL, 'rust': 0.22, 'wear': 0.6})
    for i in range(12): x = -0.52 + i * 0.0945; P.box(x - 0.037, 0.0, 0.035, x + 0.037, 0.60, 0.125, w, bev=0.026, seg=3)
    [P.tube([(-0.60, y, 0.08), (0.56, y, 0.08)], 0.018, w, seg=8) for y in (0.06, 0.54)]; P.tube([(-0.58, 0.06, 0.08), (-0.66, 0.06, 0.08), (-0.66, -0.14, 0.08)], 0.014, w, seg=8, bend=0.03); P.lathe([(0.02, 0), (0.026, 0.01), (0.026, 0.05), (0.016, 0.06), (0, 0.06)], (-0.66, 0.05, 0.08), 'y', dark(), seg=12); [P.box(x - 0.015, 0.38, 0, x + 0.015, 0.42, 0.05, w, bev=0.003) for x in (-0.40, 0.40)]


@prop
def hydrant():
    """Indoor fire-hose cabinet with its red lamp."""
    P = K.prop('hydrant', tile=288, lods=(0.4, 0.15), seed=18); w = white(); r = mat('hy_r', None, base=(0.45, 0.025, 0.018), rough=0.25, grime=0.4); W, H, D = 0.75, 1.20, 0.18; P.box(-W / 2, 0, 0, W / 2, H, D - 0.012, w, bev=0.006); P.box(-W / 2 + 0.012, 0.03, D - 0.012, W / 2 - 0.012, H - 0.30, D, mat('hy_d', None, base=(0.52, 0.52, 0.49), **{**STEEL, 'decals': [dict(img=decal('dr_hyd'), at=(0, 0.62, D), n=F, w=0.42, h=0.1275, a=1, worn=0.03)]}), bev=0.004)
    P.box(-W / 2 + 0.012, H - 0.285, D - 0.012, W / 2 - 0.012, H - 0.015, D, w, bev=0.004); P.lathe([(0.055, 0), (0.055, 0.012), (0.045, 0.040), (0.02, 0.060), (0, 0.063)], (-0.20, H - 0.15, D), 'z', r, seg=20); P.lathe([(0.075, 0), (0.075, 0.018), (0.055, 0.030), (0, 0.032)], (0.02, H - 0.15, D), 'z', r, seg=20); P.box(0.17, H - 0.20, D, 0.27, H - 0.10, D + 0.012, r, bev=0.004); P.lathe([(0.018, 0), (0.018, 0.006), (0, 0.007)], (0.22, H - 0.15, D + 0.012), 'z', dark(), seg=14); P.box(W / 2 - 0.09, 0.42, D, W / 2 - 0.055, 0.56, D + 0.014, alu(), bev=0.004)


@prop
def dboard():
    """Distribution board, door ajar, breakers inside, conduits up."""
    P = K.prop('dboard', tile=256, lods=(0.4, 0.15), seed=19); g = mat('db_g', None, base=(0.34, 0.35, 0.33), **STEEL); W, H, D = 0.55, 0.80, 0.15; b = P.box(-W / 2, 0, 0, W / 2, H, D, g, bev=0.005); P.cut(b, P.box(-W / 2 + 0.03, 0.03, 0.02, W / 2 - 0.03, H - 0.03, D + 0.1, g, bev=0, part='')); P.box(-W / 2 + 0.05, 0.05, 0.03, W / 2 - 0.05, H - 0.05, 0.065, white(), bev=0.003)
    for j in range(3): [P.box(-0.18 + i * 0.052, 0.14 + j * 0.20, 0.065, -0.135 + i * 0.052, 0.24 + j * 0.20, 0.092, dark(), bev=0.003) for i in range(7)]; [P.box(-0.168 + i * 0.052, 0.18 + j * 0.20, 0.092, -0.147 + i * 0.052, 0.205 + j * 0.20 + (0.012 if (i * 7 + j) % 5 else -0.02), 0.106, white(), bev=0.002) for i in range(7)]
    dr = [P.box(-W / 2 + 0.004, 0.004, D, W / 2 - 0.004, H - 0.004, D + 0.014, g, bev=0.004), P.box(W / 2 - 0.07, 0.36, D + 0.014, W / 2 - 0.045, 0.46, D + 0.026, dark(), bev=0.003)]; P.xform(dr, rot=(0, -1.75, 0), pivot=(-W / 2, 0, D)); [P.tube([(x, H - 0.01, 0.06), (x, H + 0.95, 0.06)], 0.014, alu(), seg=8) for x in (-0.14, -0.05, 0.10)]; [P.box(-0.18, H + y, 0, 0.14, H + y + 0.02, 0.078, alu(), bev=0.002) for y in (0.25, 0.80)]


@prop
def pipes():
    """2 m of two heating pipes on brackets, to run under a ceiling (tiles along x)."""
    P = K.prop('pipes', tile=256, lods=(0.4, 0.12), seed=20); a = mat('pp_a', None, base=(0.40, 0.39, 0.35), **{**STEEL, 'rust': 0.26, 'streak': 0.3}); la = mat('pp_l', 'rough_linen', 0.2, base=(0.44, 0.42, 0.36), keep=0.4, rough=0.9, grime=0.6, noisec=0.12); P.cyl((-1, 0.17, 0.11), (1, 0.17, 0.11), 0.060, la, seg=14); P.cyl((-1, 0.04, 0.09), (1, 0.04, 0.09), 0.026, a, seg=12); [P.lathe([(0.062, -0.012), (0.066, 0), (0.062, 0.012)], (x, 0.17, 0.11), 'x', alu(), seg=14, cap=False) for x in (-0.66, 0.0, 0.66)]
    P.lathe([(0.042, -0.03), (0.042, 0.03)], (0.45, 0.04, 0.09), 'x', a, seg=12); [P.box(x - 0.018, -0.02, 0, x + 0.018, 0.27, 0.012, dark(), bev=0.002) for x in (-0.8, 0.8)]; [P.box(x - 0.018, 0.085, 0.0, x + 0.018, 0.105, 0.19, dark(), bev=0.002) for x in (-0.8, 0.8)]


@prop
def cabletray():
    """2 m of ladder tray with cables (tiles along x)."""
    P = K.prop('cabletray', tile=256, lods=(0.4, 0.12), seed=21); g = mat('ct_g', None, base=(0.36, 0.37, 0.37), metal=0.8, rough=0.42, grime=0.5, rust=0.16, rustsc=8); R = P.R
    for z in (0.02, 0.30): P.box(-1, 0, z - 0.004, 1, 0.06, z + 0.004, g, bev=0.001)
    [P.box(-0.95 + i * 0.27, 0.006, 0.02, -0.92 + i * 0.27, 0.018, 0.30, g, bev=0.001) for i in range(8)]; cs = [dark(), mat('ct_b', None, base=(0.03, 0.07, 0.18), rough=0.5, grime=0.4), mat('ct_o', None, base=(0.32, 0.11, 0.02), rough=0.5, grime=0.4), mat('ct_w', None, base=(0.35, 0.35, 0.33), rough=0.5, grime=0.5)]
    for i in range(9): z = 0.05 + i * 0.026; P.tube([(-1, 0.030 + 0.008 * (i % 2), z), (-0.3, 0.032 + R.uniform(0, 0.02), z + R.uniform(-0.012, 0.012)), (0.35, 0.032 + R.uniform(0, 0.02), z + R.uniform(-0.012, 0.012)), (1, 0.030 + 0.008 * (i % 2), z)], R.choice((0.008, 0.011, 0.014)), cs[R.randrange(4)], seg=6, bend=0.2)
    [P.box(x - 0.015, -0.03, 0, x + 0.015, 0.0, 0.32, g, bev=0.002) for x in (-0.7, 0.7)]; [P.box(x - 0.015, -0.03, 0, x + 0.015, 0.12, 0.012, g, bev=0.002) for x in (-0.7, 0.7)]


@prop
def keybox():
    P = K.prop('keybox', tile=144, lods=(0.4,), seed=22); g = mat('kb_g', None, base=(0.16, 0.20, 0.18), **STEEL); W, H, D = 0.36, 0.44, 0.07; b = P.box(-W / 2, 0, 0, W / 2, H, D, g, bev=0.004); P.cut(b, P.box(-W / 2 + 0.012, 0.012, 0.008, W / 2 - 0.012, H - 0.012, D + 0.1, g, bev=0, part='')); d = P.box(-W / 2, 0, D, W / 2, H, D + 0.010, g, bev=0.003); P.xform([d], rot=(0, -2.0, 0), pivot=(-W / 2, 0, D))
    for j in range(4):
        P.box(-0.15, 0.10 + j * 0.09, 0.008, 0.15, 0.106 + j * 0.09, 0.014, alu(), bev=0)
        for i in range(6):
            if P.R.random() < 0.5: x = -0.125 + i * 0.05; P.box(x - 0.008, 0.055 + j * 0.09, 0.014, x + 0.008, 0.10 + j * 0.09, 0.018, alu(), bev=0.001); P.box(x - 0.012, 0.035 + j * 0.09, 0.018, x + 0.012, 0.062 + j * 0.09, 0.022, mat('kb_t', None, base=(0.40, 0.10, 0.03), rough=0.5), bev=0.001)


# ---- left behind
CLOTH = dict(rough=0.9, nstr=0.8, grime=0.55, aod=0.06, noisec=0.12, bump=0.003, bumpsc=18)


def case(P, x0, y0, z0, w, h, d, m, tr, flat=False):
    P.box(x0 - w / 2, y0, z0 - d / 2, x0 + w / 2, y0 + h, z0 + d / 2, m, bev=0.035, seg=4); [P.box(x0 - w / 2 - 0.002, y0 + h * k - 0.004, z0 - d / 2 - 0.002, x0 + w / 2 + 0.002, y0 + h * k + 0.004, z0 + d / 2 + 0.002, tr, bev=0.001) for k in (0.03, 0.97) if False]


@prop
def suitcase_a():
    """Hard-shell suitcase standing, handle out, 0.45 x 0.66 x 0.26."""
    P = K.prop('suitcase_a', tile=224, lods=(0.4, 0.15), seed=30); m = mat('su_a', None, base=(0.055, 0.085, 0.13), rough=0.38, wear=0.7, wearc=(0.20, 0.22, 0.25), wearm=0, edge=0.01, grime=0.5, ground=0.5, groundh=0.15); d = dark()
    P.box(-0.22, 0.055, -0.125, 0.22, 0.66, 0.125, m, bev=0.045, seg=4); [P.box(-0.17 + i * 0.068, 0.10, s * 0.120, -0.145 + i * 0.068, 0.61, s * 0.131, m, bev=0.005) for i in range(6) for s in (1, -1)]; P.box(-0.2215, 0.10, -0.006, 0.2215, 0.6615, 0.006, d, bev=0.001); [P.tube([(x, 0.64, -0.09), (x, 0.98, -0.09)], 0.008, alu(), seg=8) for x in (-0.09, 0.09)]; P.box(-0.105, 0.965, -0.105, 0.105, 0.995, -0.075, d, bev=0.01)
    [P.lathe([(0.026, -0.012), (0.028, 0), (0.026, 0.012)], (x, 0.028, z), 'x', d, seg=14) for x in (-0.17, 0.17) for z in (-0.09, 0.09)]; [P.box(x - 0.014, 0.03, z - 0.014, x + 0.014, 0.065, z + 0.014, d, bev=0.003) for x in (-0.17, 0.17) for z in (-0.09, 0.09)]; P.tube([(-0.06, 0.66, 0), (-0.05, 0.69, 0), (0.05, 0.69, 0), (0.06, 0.66, 0)], 0.009, d, seg=6, bend=0.015)


@prop
def suitcase_b():
    """Leather case fallen open, clothes and papers spilling out."""
    P = K.prop('suitcase_b', tile=288, lods=(0.4, 0.15), seed=31); m = mat('su_b', 'fabric_leather_02', 0.4, base=(0.13, 0.065, 0.032), keep=0.4, rough=0.55, nstr=0.6, wear=0.7, wearc=(0.30, 0.19, 0.11), wearm=0, edge=0.01, grime=0.6); li = mat('su_li', 'rough_linen', 0.2, base=(0.30, 0.26, 0.19), **CLOTH); cs = [mat(f'su_c{i}', 'rough_linen', 0.22, base=c, **CLOTH) for i, c in enumerate(((0.36, 0.36, 0.34), (0.05, 0.08, 0.15), (0.26, 0.07, 0.06), (0.16, 0.17, 0.13)))]; R = P.R
    b = P.box(-0.33, 0, -0.22, 0.33, 0.14, 0.22, m, bev=0.02, seg=3); P.cut(b, P.box(-0.315, 0.015, -0.205, 0.315, 0.3, 0.205, li, bev=0, part='')); l = [P.box(-0.33, 0.14, -0.22, 0.33, 0.20, 0.22, m, bev=0.02, seg=3)]; P.cut(l[0], P.box(-0.315, 0.05, -0.205, 0.315, 0.188, 0.205, li, bev=0, part='')); P.xform(l, rot=(-1.95, 0, 0), pivot=(0, 0.14, -0.22))
    def heap(cx, cz, sx, sz, h, k): return lambda u, v: (cx + (u - 0.5) * sx * (1 + 0.15 * mnoise.noise(Vector((v * 4, k, 0)))), max(0.012, h * (math.sin(PI * u) * math.sin(PI * v)) ** 0.6 + 0.045 * mnoise.noise(Vector((u * 5, v * 5, k))) + 0.02 * mnoise.noise(Vector((u * 13, v * 12, k)))), cz + (v - 0.5) * sz * (1 + 0.15 * mnoise.noise(Vector((u * 4, k, 3)))))
    P.grid(heap(-0.05, 0.02, 0.50, 0.36, 0.17, 1.1), 18, 14, cs[0], thick=0.006, face=U, sharp=80); P.grid(heap(0.14, 0.05, 0.34, 0.30, 0.19, 2.7), 16, 14, cs[1], thick=0.006, face=U, sharp=80); P.grid(heap(0.30, 0.36, 0.52, 0.36, 0.07, 4.2), 16, 14, cs[2], thick=0.006, face=U, sharp=80); P.grid(heap(-0.34, 0.40, 0.40, 0.34, 0.05, 6.4), 14, 12, cs[3], thick=0.006, face=U, sharp=80)
    for i in range(6): P.box(-0.105, 0, -0.148, 0.105, 0.0012, 0.148, paper(), bev=0, rot=(0, R.uniform(0, 6), 0), pivot=(0, 0, 0)) if False else P.xform([P.box(-0.105, 0.003, -0.148, 0.105, 0.0045, 0.148, paper(), bev=0)], loc=(R.uniform(-0.7, 0.7), 0.001 * i, R.uniform(0.35, 0.8)), rot=(0, R.uniform(0, 6), 0))


@prop
def duffel():
    P = K.prop('duffel', tile=208, lods=(0.4, 0.15), seed=32); c = mat('du_c', 'rough_linen', 0.2, base=(0.10, 0.11, 0.065), **CLOTH); s = mat('du_s', 'hessian_230', 0.06, base=(0.05, 0.05, 0.042), rough=0.85, grime=0.5)
    def f(u, v): a = u * 2 * PI; x = lerp(-0.34, 0.34, v); r = 0.155 * (1 - abs(2 * v - 1) ** 7 * 0.35) * (1 + 0.07 * mnoise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, x * 6)))); return (x, max(0.0, 0.135 + r * math.sin(a) * (0.86 if math.sin(a) > 0 else 1)), r * 1.12 * math.cos(a))
    P.grid(f, 24, 22, c, sharp=80); [P.lathe([(0.0, 0), (0.12, 0.0)], (x, 0.135, 0), 'x', c, seg=18, cap=False) for x in (-0.335, 0.335)]; [P.tube([(x, 0.02, 0.17), (x, 0.2, 0.165), (x * 0.9, 0.34, 0.06), (x * 0.5, 0.36, 0.03), (0, 0.33, 0.02)], 0.012, s, seg=6, bend=0.06) for x in (-0.15, 0.15)]; [P.lathe([(0.166, -0.018), (0.170, 0), (0.166, 0.018)], (x, 0.135, 0), 'x', s, seg=22, cap=False) for x in (-0.15, 0.15)]


@prop
def randoseru():
    """School satchel lying on its back."""
    P = K.prop('randoseru', tile=160, lods=(0.4, 0.15), seed=33); r = mat('rs_r', 'fabric_leather_02', 0.3, base=(0.33, 0.022, 0.020), keep=0.3, rough=0.32, nstr=0.4, wear=0.5, wearc=(0.30, 0.10, 0.08), wearm=0, edge=0.006, grime=0.6); g = alu(); P.box(-0.135, 0.0, -0.165, 0.135, 0.155, 0.165, r, bev=0.022, seg=3); P.grid(lambda u, v: (lerp(-0.138, 0.138, u) * (1 - 0.16 * max(0, v - 0.85) / 0.15), 0.158 + 0.020 * math.sin(PI * min(1, v * 0.5 + 0.02)) + 0.004, lerp(-0.178, 0.150, v)), 12, 14, r, thick=0.006, face=U, sharp=70); P.box(-0.018, 0.165, 0.10, 0.018, 0.186, 0.168, r, bev=0.004); P.lathe([(0.012, 0), (0.012, 0.006), (0, 0.007)], (0, 0.186, 0.135), 'y', g, seg=12)
    [P.tube([(s * 0.05, 0.01, -0.150), (s * 0.12, 0.012, -0.24), (s * 0.17, 0.012, -0.06), (s * 0.15, 0.012, 0.12), (s * 0.10, 0.02, 0.155)], 0.011, r, seg=6, bend=0.06) for s in (1, -1)]; P.tube([(0.137, 0.09, -0.05), (0.160, 0.05, -0.05), (0.165, 0.01, -0.04)], 0.004, mat('rs_y', None, base=(0.5, 0.36, 0.03), rough=0.5), seg=5); P.box(0.145, 0.0, -0.08, 0.215, 0.012, 0.0, mat('rs_y', None), bev=0.003)


@prop
def jerrycan():
    P = K.prop('jerrycan', tile=192, lods=(0.4, 0.15), seed=34); m = mat('jc_m', None, base=(0.095, 0.115, 0.060), **{**STEEL, 'wear': 0.8, 'rust': 0.28, 'dent': 0.004}); P.box(-0.17, 0, -0.082, 0.17, 0.44, 0.082, m, bev=0.030, seg=4)
    for s in (1, -1): [P.tube([(a * 0.12, 0.07, s * 0.080), (-a * 0.12, 0.36, s * 0.080)], 0.011, m, seg=6) for a in (1, -1)]
    [P.tube([(-0.12, 0.43, z), (-0.11, 0.475, z), (0.06, 0.475, z), (0.07, 0.43, z)], 0.010, m, seg=8, bend=0.02) for z in (-0.045, 0, 0.045)]; P.cyl((0.125, 0.42, 0), (0.15, 0.475, 0), 0.026, m, seg=12); P.cyl((0.147, 0.468, 0), (0.156, 0.488, 0), 0.032, dark(), seg=12)


@prop
def sawhorse():
    P = K.prop('sawhorse', tile=256, lods=(0.4, 0.15), seed=35); w = mat('sh_w', None, base=(0.50, 0.50, 0.46), rough=0.6, grime=0.6, wear=0.8, wearc=(0.22, 0.15, 0.09), wearm=0, edge=0.01, streak=0.2); r = mat('sh_r', None, base=(0.46, 0.055, 0.025), rough=0.55, grime=0.55, wear=0.8, wearc=(0.22, 0.15, 0.09), wearm=0, edge=0.01); wd = mat('sh_l', 'wood_planks_grey', 0.9, base=(0.24, 0.17, 0.10), keep=0.7, rough=0.8, grime=0.6)
    for y in (0.74, 0.46):
        for i in range(8): x = -0.70 + i * 0.175; P.prism([(x + 0.09, y), (x + 0.265, y), (x + 0.175, y + 0.17), (x, y + 0.17)], 'z', -0.012, 0.012, r if i % 2 else w, bev=0.001) if 0 < i < 7 else P.box(max(-0.70, x), y, -0.012, min(0.70, x + 0.175), y + 0.17, 0.012, r if i % 2 else w, bev=0.001)
    for x in (-0.58, 0.58):
        for s in (1, -1): P.xform([P.box(x - 0.035, 0, -0.018, x + 0.035, 0.96, 0.018, wd, bev=0.004)], rot=(-s * 0.27, 0, 0), pivot=(x, 0.96, 0), loc=(0, -0.03, 0))
        P.box(x - 0.03, 0.22, -0.18, x + 0.03, 0.27, 0.18, wd, bev=0.003)


@prop
def foldchair():
    P = K.prop('foldchair', tile=208, lods=(0.4, 0.15), seed=36); g = mat('fc_g', None, base=(0.20, 0.21, 0.21), **{**STEEL, 'metal': 0.4}); s = mat('fc_s', 'fabric_leather_02', 0.35, base=(0.045, 0.055, 0.085), keep=0.4, rough=0.45, nstr=0.5, wear=0.5, wearc=(0.20, 0.19, 0.16), wearm=0, edge=0.01, grime=0.5)
    for x in (-0.20, 0.20): P.tube([(x, 0.01, 0.24), (x, 0.42, 0.02), (x, 0.80, -0.19)], 0.0115, g, seg=8, bend=0.1); P.tube([(x * 0.88, 0.01, -0.24), (x * 0.88, 0.43, 0.14)], 0.0115, g, seg=8)
    [P.tube([(-0.2, y, z), (0.2, y, z)], 0.0095, g, seg=8) for y, z in ((0.10, 0.19), (0.80, -0.19), (0.10, -0.19))]; P.box(-0.195, 0.415, -0.17, 0.195, 0.450, 0.20, s, bev=0.015, seg=3); P.xform([P.box(-0.195, 0.60, -0.02, 0.195, 0.80, 0.012, s, bev=0.012, seg=3)], rot=(-0.50, 0, 0), pivot=(0, 0.70, 0), loc=(0, 0, -0.135)); [P.lathe([(0.014, 0), (0.016, 0.02), (0.012, 0.022)], (x, 0, z), 'y', dark(), seg=8) for x, z in ((-0.20, 0.245), (0.20, 0.245), (-0.176, -0.245), (0.176, -0.245))]


@prop
def fieldradio():
    P = K.prop('fieldradio', tile=208, lods=(0.4, 0.15), seed=37); g = mat('fr_g', None, base=(0.080, 0.092, 0.055), **{**STEEL, 'wear': 0.8}); d = dark(); P.box(-0.19, 0.0, -0.13, 0.19, 0.24, 0.12, g, bev=0.010, seg=3); P.box(-0.175, 0.015, 0.118, 0.175, 0.225, 0.128, d, bev=0.004)
    [P.lathe([(0.020, 0), (0.019, 0.018), (0.012, 0.020), (0, 0.020)], (x, y, 0.128), 'z', m, seg=16) for x, y, m in ((-0.13, 0.06, g), (-0.07, 0.06, alu()), (0.0, 0.06, g), (0.13, 0.18, alu()))]; [P.lathe([(0.030, 0), (0.030, 0.008), (0.026, 0.008), (0.026, 0.003), (0, 0.003)], (-0.12 + i * 0.075, 0.165, 0.128), 'z', alu(), seg=18) for i in range(2)]; P.box(0.03, 0.12, 0.128, 0.10, 0.20, 0.133, mat('fr_dl', None, base=(0.35, 0.33, 0.22), rough=0.3), bev=0.002); [P.box(0.04 + i * 0.02, 0.045, 0.128, 0.05 + i * 0.02, 0.075, 0.140, alu(), bev=0.001) for i in range(5)]
    P.tube([(0.165, 0.24, -0.10), (0.168, 0.95, -0.10)], 0.0045, d, seg=5); P.box(-0.30, 0.0, 0.02, -0.255, 0.035, 0.22, d, bev=0.012, seg=3); P.tube([(-0.19, 0.04, 0.09), (-0.24, 0.015, 0.16), (-0.26, 0.012, 0.05), (-0.275, 0.02, 0.03)], 0.004, d, seg=5, bend=0.03); [P.box(-0.05 + x, 0.24, -0.02, -0.04 + x, 0.262, 0.0, g, bev=0.001) for x in (0, 0.09)]; P.box(-0.05, 0.256, -0.02, 0.05, 0.264, 0.0, g, bev=0.003)


@prop
def files():
    """Binders and loose sheets that slid off a shelf."""
    P = K.prop('files', tile=256, lods=(0.4, 0.15), seed=38); R = P.R; cs = [mat(f'fi_{i}', None, base=c, rough=0.5, grime=0.45, wear=0.4, wearc=(0.4, 0.38, 0.33), wearm=0, edge=0.004) for i, c in enumerate(((0.06, 0.12, 0.22), (0.06, 0.16, 0.10), (0.30, 0.05, 0.035), (0.30, 0.30, 0.28)))]
    for i in range(16): P.xform([P.grid(lambda u, v, k=i: ((u - 0.5) * 0.21, 0.004 + 0.010 * abs(mnoise.noise(Vector((u * 2.4, v * 2.4, k)))), (v - 0.5) * 0.297), 4, 4, paper(), face=U, sharp=80)], loc=(R.gauss(0, 0.32), 0.0012 * i, R.gauss(0.05, 0.28)), rot=(0, R.uniform(0, 6), 0))
    for i in range(6):
        c = cs[R.randrange(4)]; t = R.uniform(0.035, 0.07); ob = [P.box(-0.14, 0, -0.155, 0.14, 0.004, 0.155, c, bev=0.001), P.box(-0.14, t - 0.004, -0.155, 0.14, t, 0.155, c, bev=0.001), P.box(-0.143, 0, -0.155, -0.138, t, 0.155, c, bev=0.001), P.box(-0.132, 0.005, -0.148, 0.10, t * 0.8, 0.148, paper(), bev=0.002)]
        P.xform(ob, loc=(R.gauss(0, 0.24), 0.02 + 0.045 * (i // 2), R.gauss(0, 0.18)), rot=(R.uniform(-0.12, 0.12), R.uniform(0, 6), R.uniform(-0.18, 0.18)))


@prop
def litter():
    """Cans, bottles, cups, crumpled paper."""
    P = K.prop('litter', tile=192, lods=(0.4, 0.15), seed=39); R = P.R; cs = [mat(f'lt_{i}', None, base=c, rough=0.35, metal=0.5, grime=0.6) for i, c in enumerate(((0.30, 0.03, 0.03), (0.04, 0.12, 0.26), (0.38, 0.38, 0.36), (0.30, 0.22, 0.04)))]; g = mat('lt_gl', None, base=(0.035, 0.060, 0.030), rough=0.12, grime=0.4)
    for i in range(7): c = P.lathe([(0.026, 0), (0.033, 0.006), (0.033, 0.112), (0.027, 0.12), (0, 0.12)], (0, 0, 0), 'y', cs[R.randrange(4)], seg=12); lie = R.random() < 0.7; P.xform([c], rot=(PI / 2 if lie else 0, 0, 0), loc=(0, 0.033 if lie else 0, 0)); P.xform([c], rot=(0, R.uniform(0, 6), 0), loc=(R.gauss(0, 0.26), 0, R.gauss(0, 0.24)))
    for i in range(3): c = P.lathe([(0.033, 0), (0.036, 0.01), (0.036, 0.14), (0.014, 0.20), (0.014, 0.25), (0, 0.25)], (0, 0, 0), 'y', g, seg=12); P.xform([c], rot=(PI / 2, 0, 0), loc=(0, 0.036, 0)); P.xform([c], rot=(0, R.uniform(0, 6), 0), loc=(R.gauss(0, 0.28), 0, R.gauss(0, 0.26)))
    for i in range(5): s = R.uniform(0.03, 0.055); x, z = R.gauss(0, 0.3), R.gauss(0, 0.28); P.grid(lambda u, v, s=s, x=x, z=z, k=i: (x + s * math.cos(u * 2 * PI) * math.sin(PI * v) * (1 + 0.5 * mnoise.noise(Vector((u * 6, v * 5, k)))), max(0, s * 0.8 + s * math.cos(PI * v) * (1 + 0.4 * mnoise.noise(Vector((u * 7, v * 6, k + 9))))), z + s * math.sin(u * 2 * PI) * math.sin(PI * v)), 9, 7, paper(), sharp=25)


@prop
def blankets():
    P = K.prop('blankets', tile=208, lods=(0.4, 0.15), seed=40); R = P.R; cs = [mat(f'bl_{i}', 'rough_linen', 0.2, base=c, **CLOTH) for i, c in enumerate(((0.20, 0.19, 0.17), (0.17, 0.15, 0.11), (0.12, 0.15, 0.17)))]
    for i in range(7): y = i * 0.062; x, z = R.uniform(-0.02, 0.02), R.uniform(-0.02, 0.02); c = cs[i % 3]; P.box(-0.27 + x, y, -0.20 + z, 0.27 + x, y + 0.030, 0.20 + z, c, bev=0.014, seg=3); P.box(-0.27 + x, y + 0.030, -0.20 + z, 0.27 + x, y + 0.061, 0.20 + z, c, bev=0.014, seg=3); P.box(-0.27 + x, y + 0.004, 0.185 + z, 0.27 + x, y + 0.058, 0.205 + z, c, bev=0.018, seg=3)
    P.box(-0.10, 0.20, 0.215, 0.10, 0.272, 0.219, mat('bl_t', None, base=(0.5, 0.49, 0.44), rough=0.8, decals=[dict(img=decal('dr_blanket'), at=(0, 0.236, 0.219), n=F, w=0.20, h=0.072, a=1, worn=0)]), bev=0)


@prop
def waterpack():
    """Two shrink-wrapped packs of six 2-litre bottles."""
    P = K.prop('waterpack', tile=240, lods=(0.4, 0.15), seed=41); w = mat('wp_w', None, base=(0.33, 0.40, 0.45), rough=0.10, rvar=0.1, grime=0.3, bump=0.003, bumpsc=30); b = mat('wp_b', None, base=(0.05, 0.16, 0.34), rough=0.3, grime=0.3, decals=[dict(img=decal('dr_water'), at=(x, 0.17, 0.1625), n=F, w=0.26, h=0.124, a=1, worn=0) for x in (-0.17, 0.17)]); cp = mat('wp_c', None, base=(0.45, 0.46, 0.46), rough=0.4)
    for k in (-0.17, 0.17):
        for i in range(3): [P.lathe([(0.046, 0), (0.050, 0.01), (0.050, 0.10), (0.047, 0.11), (0.050, 0.12), (0.050, 0.225), (0.020, 0.285), (0.014, 0.292), (0.014, 0.305)], (k - 0.103 + i * 0.103, 0, z), 'y', w, seg=14, cap=False) for z in (-0.052, 0.052)]; [P.lathe([(0.016, 0), (0.016, 0.018), (0, 0.019)], (k - 0.103 + i * 0.103, 0.300, z), 'y', cp, seg=12) for z in (-0.052, 0.052)]
        P.box(k - 0.157, 0.10, -0.106, k + 0.157, 0.24, 0.106, b, bev=0.03, seg=3) if False else P.grid(lambda u, v, k=k: (k + 0.158 * (abs(math.cos(u * 2 * PI)) ** 0.35) * (1 if math.cos(u * 2 * PI) > 0 else -1), lerp(0.105, 0.235, v), 0.108 * (abs(math.sin(u * 2 * PI)) ** 0.35) * (1 if math.sin(u * 2 * PI) > 0 else -1)), 28, 2, b, sharp=60)


@prop
def boxes_open():
    """Two relief cartons torn open, one on its side."""
    P = K.prop('boxes_open', tile=288, lods=(0.4, 0.15), seed=42); c = mat('bo_c', None, base=(0.235, 0.150, 0.080), rough=0.85, noisec=0.12, grime=0.45, wear=0.5, wearc=(0.34, 0.25, 0.16), wearm=0, edge=0.006, bump=0.0008, bumpsc=80); ins_ = mat('bo_i', None, base=(0.26, 0.175, 0.100), rough=0.9, grime=0.4, aod=0.3); t = mat('bo_t', None, base=(0.33, 0.25, 0.13), rough=0.3)
    def carton(w, h, d, tr, flaps):
        o = []; e = 0.005
        for a in ((-w / 2, 0, -d / 2, w / 2, e, d / 2), (-w / 2, 0, -d / 2, w / 2, h, -d / 2 + e), (-w / 2, 0, d / 2 - e, w / 2, h, d / 2), (-w / 2, 0, -d / 2, -w / 2 + e, h, d / 2), (w / 2 - e, 0, -d / 2, w / 2, h, d / 2)): o.append(P.box(*a, c, bev=0.001))
        for (x0, z0, x1, z1, px, pz, rx, rz) in ((-w / 2, -d / 2, w / 2, 0, 0, -d / 2, -flaps[0], 0), (-w / 2, 0, w / 2, d / 2, 0, d / 2, flaps[1], 0), (-w / 2, -d / 2, 0, d / 2, -w / 2, 0, 0, flaps[2]), (0, -d / 2, w / 2, d / 2, w / 2, 0, 0, -flaps[3])): f = P.box(x0, h - 0.004, z0, x1, h, z1, c, bev=0.001); P.xform([f], rot=(rx, 0, rz), pivot=(px, h, pz)); o.append(f)
        P.xform(o, **tr); return o
    carton(0.48, 0.34, 0.36, dict(loc=(-0.24, 0, 0)), (2.2, 2.6, 1.9, 2.4)); carton(0.44, 0.30, 0.34, dict(rot=(1.57, 0.5, 0), loc=(0.38, 0.17, 0.10)), (0.6, 2.7, 2.2, 2.3)); R = P.R
    for i in range(7):
        q, w, h = i % 4, (0.110, 0.125, 0.105, 0.120)[i % 4], (0.150, 0.180, 0.150, 0.170)[i % 4]; m = mat(f'bo_p{i}', None, base=((0.40, 0.26, 0.07), (0.03, 0.12, 0.16), (0.26, 0.05, 0.03), (0.44, 0.43, 0.38))[q], rough=0.42, grime=0.3, decals=[dict(img=decal(f'dr_pk{q}'), at=(0, h / 2, s_ * 0.022), n=n_, w=w, h=h, a=1, worn=0) for s_, n_ in ((1, F), (-1, B))])
        P.cur = f'pk{i}'; P.box(-w / 2, 0, -0.022, w / 2, h, 0.022, m, bev=0.003); up = i % 3 == 0
        P.use('boxes_open', f'pk{i}', loc=((R.uniform(-0.36, -0.12), 0.012 if up else 0.03, R.uniform(-0.10, 0.10)) if i < 4 else (R.uniform(0.40, 0.84), 0.0 if up else 0.022, R.uniform(0.34, 0.64))), rot=(0, R.uniform(0, 6), 0) if up else (PI / 2 * R.choice((1, -1)), R.uniform(0, 6), 0))
    P.use('boxes_open', 'body')


@prop
def packages():
    """A row of food packets for shop shelves (0.8 x 0.2 x 0.2)."""
    P = K.prop('packages', tile=256, lods=(0.4,), seed=43); R = P.R; x = -0.40
    while x < 0.33:
        i = R.randrange(4); w = (0.115, 0.13, 0.105, 0.12)[i]; h = (0.155, 0.19, 0.15, 0.17)[i]; n = R.randrange(1, 3); z = 0.06
        for k in range(n): m = mat(f'pk_{i}_{len(P.parts)}_{int(x * 1000)}_{k}', None, base=((0.40, 0.26, 0.07), (0.03, 0.12, 0.16), (0.26, 0.05, 0.03), (0.44, 0.43, 0.38))[i], rough=0.42, grime=0.3, decals=[dict(img=decal(f'dr_pk{i}'), at=(x + w / 2, h / 2, z), n=F, w=w, h=h, a=1, worn=0)]); P.box(x, 0, z - 0.05, x + w, h, z, m, bev=0.003); z -= 0.055
        x += w + R.choice((0.004, 0.006, 0.09))



# ---- what fills the walls of offices and workshops (0.30 m deep at most: nobody can stand in it)
from binders import spines                                         # the same table as the artwork of the binder strips


@prop
def shelves():
    """bookshelf_a (full), bookshelf_b (ransacked) 0.90 x 1.86 x 0.29, wallshelf 0.90 x 0.36 x 0.27: one frame, three strips of ring binders."""
    P = K.prop('shelves', tile=512, lods=(0.4, 0.12), seed=51); g = mat('bs_g', None, base=(0.235, 0.255, 0.245), **STEEL); w, h, dp = 0.45, 1.86, 0.29; R = P.R; ys = (0.05, 0.41, 0.77, 1.13, 1.49)
    P.cur = 'frame'
    for x in (-w, w - 0.018): P.box(x, 0, 0, x + 0.018, h, dp, g, bev=0.002)
    P.box(-w + 0.018, 0.03, 0, w - 0.018, h - 0.01, 0.006, g, bev=0); [P.box(-w + 0.018, y, 0.006, w - 0.018, y + 0.020, dp - 0.004, g, bev=0.003) for y in (*ys, h - 0.03)]
    for k in range(3):
        P.cur = f'row{k}'; m = mat(f'bs_b{k}', None, base=(0.030, 0.032, 0.036), rough=0.5, grime=0.35, decals=[dict(img=decal(f'dr_spn{k}'), at=(0, 0.165, 0.262), n=F, w=0.86, h=0.33, a=1, worn=0.02, rough=0.42)])
        [P.box(x - 0.43, 0, 0.022, x - 0.43 + bw, bh, 0.262, m, bev=0.0015, seg=1) for x, bw, bh, _, _ in spines(11 + 6 * k)]
    P.cur = 'boxf'; c = mat('bs_c', None, base=(0.27, 0.185, 0.105), rough=0.85, grime=0.4, noisec=0.12, bump=0.0006, bumpsc=90, decals=[dict(img=decal('dr_doc0'), at=(0, 0.15, 0.255), n=F, w=0.12, h=0.10, a=1, worn=0)]); P.box(-0.20, 0, 0.02, 0.20, 0.25, 0.255, c, bev=0.003); P.box(-0.206, 0.19, 0.014, 0.206, 0.256, 0.261, c, bev=0.003)
    P.cur = 'fallen'; f = mat('bs_f', None, base=(0.036, 0.055, 0.090), rough=0.5, grime=0.35, wear=0.3, wearc=(0.2, 0.2, 0.2), wearm=0); pp = paper()
    P.box(-0.30, 0, 0.03, 0.01, 0.062, 0.26, f, bev=0.002); P.box(-0.26, 0.063, 0.04, 0.05, 0.125, 0.27, mat('bs_f2', None, base=(0.12, 0.03, 0.028), rough=0.5, grime=0.35), bev=0.002, rot=(0, 0.12, 0)); P.box(0.10, 0, 0.02, 0.16, 0.31, 0.26, f, bev=0.002, rot=(0, 0, -0.42), pivot=(0.16, 0, 0.14)); P.box(0.22, 0, 0.05, 0.42, 0.035, 0.28, pp, bev=0.001, rot=(0, -0.1, 0)); P.box(0.23, 0.036, 0.04, 0.43, 0.05, 0.29, pp, bev=0.001, rot=(0, 0.14, 0))
    P.cur = 'plank'; P.box(-0.45, 0, 0, 0.45, 0.022, 0.270, mat('bs_w', 'wood_planks_grey', 1.0, base=(0.24, 0.16, 0.09), keep=0.4, rough=0.6, nstr=0.3, grime=0.5), bev=0.002); [P.tube([(x, -0.15, 0.008), (x, -0.006, 0.008), (x, -0.006, 0.22), (x, -0.15, 0.008)], 0.007, dark(), seg=5) for x in (-0.32, 0.32)]
    for n, rows in (('bookshelf_a', ((0, 'row1'), (1, 'row0'), (2, 'row2'), (3, 'row1'), (4, 'row0'))), ('bookshelf_b', ((0, 'row2'), (1, 'fallen'), (3, 'row1')))):
        P.use(n, 'frame'); [P.use(n, r, loc=(0, ys[i] + 0.020, 0)) for i, r in rows]
    P.use('bookshelf_a', 'boxf', loc=(-0.2, h - 0.01, 0)); P.use('bookshelf_b', 'boxf', loc=(0.16, ys[4] + 0.02, 0)); P.use('bookshelf_b', 'fallen', loc=(0, ys[2] + 0.02, 0)); P.use('wallshelf', 'plank', loc=(0, 0.15, 0)); P.use('wallshelf', 'row2', loc=(0, 0.172, 0))


@prop
def blinds():
    """Venetian blinds for a window of 1.2 x 1.2 m (stretched by the caller), back at z = 0: blind_a down, blind_b with a broken cord."""
    P = K.prop('blinds', tile=288, lods=(0.5,), seed=52); s = mat('bl_s', None, base=(0.43, 0.42, 0.365), rough=0.42, grime=0.55, streak=0.15); R = P.R
    for part, out in (('a', 'blind_a'), ('b', 'blind_b')):
        P.cur = part; P.box(-0.60, 1.15, 0.004, 0.60, 1.20, 0.044, s, bev=0.003); n = 40 if part == 'a' else 34; kink = {R.randrange(8, n - 4): R.uniform(-0.4, 0.4) for _ in range(5)}
        for i in range(n):
            if part == 'a': yl = yr = 1.135 - i * 0.0280
            else: yl, yr = 1.135 - i * 0.0290, 1.135 - i * 0.0222
            t = 0.62 + R.uniform(-0.07, 0.07) + (0.12 if part == 'b' else 0); kx = kink.get(i, None); dy = R.uniform(-0.03, -0.012) if kx is not None else 0
            P.grid(lambda u, v: ((u - 0.5) * 1.17, yl + (yr - yl) * u + (dy * max(0, 1 - abs((u - 0.5) - kx) / 0.16) if kx is not None else 0) - (v - 0.5) * 0.030 * math.sin(t), 0.026 + (v - 0.5) * 0.030 * math.cos(t) + 0.0025 * (1 - (2 * v - 1) ** 2)), 5 if kx is not None or part == 'b' else 1, 2 if i % 3 == 0 else 1, s, thick=0.0008, sharp=60)
        for x in (-0.38, 0.38): u = x / 1.17 + 0.5; e = 0.02 if part == 'a' else 1.135 - 33 * (0.0290 + (0.0222 - 0.0290) * u); P.box(x - 0.004, e, 0.010, x + 0.004, 1.15, 0.043, mat('bl_c', None, base=(0.36, 0.34, 0.28), rough=0.9), bev=0)
        P.box(-0.59, 0.0, 0.014, 0.59, 0.018, 0.038, s, bev=0.003) if part == 'a' else P.box(-0.59, 0, 0.014, 0.59, 0.018, 0.038, s, bev=0.003, rot=(0, 0, math.atan2(0.225, 1.17)), pivot=(0, 0, 0.026)) and P.xform(P.parts['b'][-1:], loc=(0, 0.255, 0)); P.tube([(0.50, 1.15, 0.046), (0.505, 0.55, 0.05), (0.50, 0.40, 0.047)], 0.003, mat('bl_c', None), seg=4); P.use(out, part)


@prop
def curtain():
    """Dusty curtains for a window 1.6 m wide, 1.5 m high (z 0…0.12): drawn back to either side, a few rings lost at the inner corner of the right one."""
    P = K.prop('curtain', tile=288, lods=(0.4,), seed=53); f = mat('cu_f', 'caban', 0.35, base=(0.265, 0.215, 0.135), keep=0.45, rough=0.95, nstr=0.7, grime=0.6, aod=0.14, ground=0.0, streak=0.2)
    P.cyl((-0.86, 1.50, 0.06), (0.86, 1.50, 0.06), 0.011, dark(), seg=8); [P.box(x - 0.012, 1.47, 0, x + 0.012, 1.52, 0.07, dark(), bev=0.002) for x in (-0.84, 0.84)]; [P.lathe([(0.014, -0.004), (0.018, 0), (0.014, 0.004), (0.011, 0)], (x, 1.50, 0.06), 'x', alu(), seg=8) for x in (-0.80, -0.75, -0.70, -0.65, -0.60, 0.80, 0.75, 0.70)]
    P.grid(lambda u, v: (-0.83 + u * (0.27 + 0.05 * (1 - v)), 0.02 * math.sin(u * 7) * (1 - v) + v * 1.49, 0.066 + (0.040 + 0.012 * (1 - v)) * math.sin(u * 2 * PI * 5.0 + 0.8 * v)), 34, 6, f, thick=0.002, sharp=80)
    sag = lambda u: 0.13 * max(0, (u - 0.52) / 0.48) ** 1.4
    P.grid(lambda u, v: (0.84 - u * (0.29 + 0.05 * (1 - v)), v * (1.49 - sag(u)) - 0.05 * sag(u) * (1 - v) + 0.015 * math.sin(u * 8) * (1 - v), 0.066 + (0.038 + 0.014 * (1 - v)) * math.sin(u * 2 * PI * 4.6 + 0.9 * v) + 0.012 * v * sag(u) * 6), 34, 8, f, thick=0.002, sharp=80)


@prop
def hooks():
    """Coat rail 1.2 m with hi-vis vests, hard hats and a clipboard; y = 0 at the hems, the rail at 0.80."""
    P = K.prop('hooks', tile=352, lods=(0.4, 0.14), seed=54); w = mat('hk_w', 'wood_planks_grey', 1.0, base=(0.23, 0.155, 0.090), keep=0.4, rough=0.55, nstr=0.3, grime=0.5); R = P.R; P.box(-0.62, 0.78, 0, 0.62, 0.87, 0.018, w, bev=0.004)
    for x in (-0.50, -0.25, 0.0, 0.25, 0.50): P.tube([(x, 0.85, 0.018), (x, 0.80, 0.030), (x, 0.80, 0.075), (x, 0.835, 0.085)], 0.0055, alu(), seg=6, bend=0.02)
    for x, c, nm in ((-0.44, (0.52, 0.115, 0.018), 'o'), (0.02, (0.36, 0.46, 0.028), 'y')):
        m = mat('hk_v' + nm, 'caban', 0.25, base=c, keep=0.3, rough=0.85, nstr=0.5, grime=0.5, aod=0.10, decals=[dict(img=decal('dr_vest'), at=(x, 0.40, 0.08), n=F, w=0.46, h=0.64, a=0.95, worn=0.05, rough=0.35, depth=0.3, ncos=0.2)])
        P.grid(lambda u, v: (x + (u - 0.5) * (0.40 + 0.05 * (1 - v)) + 0.01 * math.sin(v * 5), 0.02 * math.sin(u * 9) * (1 - v) + v * (0.80 - 0.17 * math.exp(-((u - 0.5) / 0.13) ** 2) - 0.05 * abs(u - 0.5) * 2), 0.012 + 0.085 * math.sin(PI * min(1, max(0, u))) ** 0.55 * (0.75 + 0.25 * (1 - v)) + 0.007 * math.sin(u * 26 + v * 5) * (1.15 - v)), 18, 9, m, face=F, sharp=80)
    for x, y, c, a in ((0.27, 0.70, (0.52, 0.51, 0.46), 0.15), (0.50, 0.70, (0.55, 0.36, 0.030), -0.2)):
        o = [P.lathe([(0, 0.140), (0.045, 0.136), (0.085, 0.118), (0.112, 0.080), (0.122, 0.030), (0.124, 0.0), (0.148, -0.006), (0.148, -0.012), (0.118, -0.008), (0.112, 0.03), (0, 0.11)], (0, 0, 0), 'y', mat(f'hk_h{x}', None, base=c, rough=0.32, wear=0.5, wearc=(0.30, 0.28, 0.24), wearm=0, grime=0.45, scratch=0) if False else mat(f'hk_h{x}', None, base=c, rough=0.32, wear=0.5, wearc=(0.30, 0.28, 0.24), wearm=0, grime=0.45), seg=22, cap=False), P.box(-0.012, 0.02, -0.13, 0.012, 0.145, 0.13, mat(f'hk_h{x}', None), bev=0.008)]
        P.xform(o, scale=(0.86, 1, 1.02)); P.xform(o, rot=(1.25, 0, a)); P.xform(o, loc=(x, y, 0.045))
    P.box(0.36, 0.16, 0.004, 0.60, 0.50, 0.012, mat('hk_cb', None, base=(0.20, 0.13, 0.07), rough=0.6, grime=0.4, decals=[dict(img=decal('dr_doc2'), at=(0.48, 0.32, 0.012), n=F, w=0.205, h=0.29, a=1, worn=0)]), bev=0.002, rot=(0, 0, 0.05)); P.box(0.44, 0.475, 0.012, 0.52, 0.505, 0.022, alu(), bev=0.003); P.tube([(0.48, 0.50, 0.010), (0.50, 0.80, 0.020)], 0.0015, dark(), seg=4)


def _sheets(P, L, y=0.0):
    for i, (x, z, a, k) in enumerate(L): q = P.box(-0.105, 0, -0.1485, 0.105, 0.0008, 0.1485, mat(f'ds_d{k}_{P.name}_{i}', None, base=(0.52, 0.51, 0.46), rough=0.9, grime=0.3, aod=0.02, decals=[dict(img=decal(f'dr_doc{k}'), at=(0, 0.0008, 0), n=U, up=(0, 0, -1), w=0.205, h=0.292, a=1, worn=0)]), bev=0); P.xform([q], rot=(0, a, 0), loc=(x, y + 0.001 + 0.0012 * i, z))


@prop
def deskset_a():
    """On a desk (y = 0 is its top, user side +z, 1.0 x 0.55 m): screen, keyboard, forms, mug, pens."""
    P = K.prop('deskset_a', tile=352, lods=(0.4, 0.14), seed=55); k = dark(); cs = mat('da_c', None, base=(0.10, 0.10, 0.098), rough=0.5, grime=0.5); sc = mat('da_s', None, base=(0.010, 0.011, 0.013), rough=0.16, rvar=0.25, grime=0.45, aod=0.03)
    P.lathe([(0.12, 0), (0.12, 0.010), (0.05, 0.016), (0, 0.016)], (0.02, 0, -0.12), 'y', cs, seg=20, cap=False); P.box(-0.01, 0.01, -0.135, 0.05, 0.16, -0.105, cs, bev=0.006); o = [P.box(-0.255, 0.10, -0.112, 0.255, 0.42, -0.080, cs, bev=0.006), P.box(-0.240, 0.118, -0.0805, 0.240, 0.406, -0.0785, sc, bev=0), P.box(-0.15, 0.15, -0.150, 0.15, 0.36, -0.110, cs, bev=0.016)]; P.xform(o, rot=(-0.06, 0.16, 0), pivot=(0.02, 0.1, -0.12), loc=(0.02, 0, 0))
    kb = [P.box(-0.22, 0.004, 0.05, 0.22, 0.022, 0.19, mat('da_k', None, base=(0.018, 0.019, 0.021), rough=0.5, grime=0.5, aod=0.03, decals=[dict(img=decal('dr_kb'), at=(0, 0.022, 0.12), n=U, up=(0, 0, -1), w=0.43, h=0.132, a=1, worn=0.03, rough=0.5)]), bev=0.004)]; P.xform(kb, rot=(0.03, -0.07, 0), pivot=(0, 0, 0.12))
    ms = [P.lathe([(0, 0.032), (0.018, 0.028), (0.029, 0.014), (0.030, 0)], (0, 0, 0), 'y', k, seg=14, cap=False)]; P.xform(ms, scale=(1, 1, 1.75)); P.xform(ms, rot=(0, 0.3, 0), loc=(0.31, 0, 0.13)); P.tube([(0.31, 0.012, 0.08), (0.28, 0.003, -0.02), (0.14, 0.003, -0.10)], 0.0022, k, seg=4, bend=0.05)
    _sheets(P, ((-0.36, 0.03, 0.12, 1), (-0.30, 0.10, -0.25, 0), (0.40, -0.08, -0.15, 2))); mg = mat('da_m', None, base=(0.40, 0.39, 0.34), rough=0.25, grime=0.4); P.lathe([(0, 0.004), (0.036, 0.004), (0.036, 0), (0.040, 0.002), (0.041, 0.09), (0.037, 0.09), (0.036, 0.03), (0, 0.03)], (0.43, 0.0, 0.10), 'y', mg, seg=18, cap=False); P.tube([(0.470, 0.072, 0.10), (0.500, 0.066, 0.10), (0.500, 0.030, 0.10), (0.468, 0.022, 0.10)], 0.0055, mg, seg=6, bend=0.02)
    P.lathe([(0.036, 0), (0.038, 0.10), (0.034, 0.10), (0.032, 0.01)], (-0.43, 0, -0.19), 'y', k, seg=16, cap=False)
    for i, c in enumerate(((0.05, 0.08, 0.30), (0.40, 0.03, 0.03), (0.02, 0.02, 0.02), (0.5, 0.36, 0.03))): a = i * 1.7; P.cyl((-0.43 + 0.012 * math.cos(a), 0.01, -0.19 + 0.012 * math.sin(a)), (-0.43 + 0.034 * math.cos(a), 0.155, -0.19 + 0.034 * math.sin(a)), 0.004, mat(f'da_p{i}', None, base=c, rough=0.4), seg=6)


@prop
def deskset_b():
    """On a desk: telephone off the hook, open binder, desk lamp, forms, ashtray."""
    P = K.prop('deskset_b', tile=352, lods=(0.4, 0.14), seed=56); lm = mat('db_l', None, base=(0.030, 0.085, 0.060), rough=0.35, wear=0.4, wearc=(0.25, 0.25, 0.24), wearm=0.4, grime=0.5); g = mat('db_t', None, base=(0.32, 0.31, 0.27), rough=0.4, grime=0.55); k = dark()
    P.prism([(-0.10, 0), (0.12, 0), (0.12, 0.030), (0.02, 0.055), (-0.10, 0.070)], 'x', -0.43, -0.23, g, bev=0.006); P.box(-0.33, 0.046, -0.02, -0.25, 0.058, 0.09, k, bev=0.002, rot=(0.20, 0, 0)); h = [P.box(-0.025, 0.018, -0.10, 0.025, 0.040, 0.10, g, bev=0.010), P.box(-0.028, 0, -0.115, 0.028, 0.034, -0.060, g, bev=0.010), P.box(-0.028, 0, 0.060, 0.028, 0.034, 0.115, g, bev=0.010)]; P.xform(h, rot=(0, 1.05, 0), loc=(-0.20, 0.0, 0.185))
    P.tube([(-0.42, 0.02, 0.02), (-0.47, 0.012, 0.10), (-0.40, 0.008, 0.20), (-0.31, 0.012, 0.21)], 0.0045, k, seg=5, bend=0.05); P.box(-0.17, 0, -0.17, 0.05, 0.010, 0.14, mat('db_b', None, base=(0.035, 0.055, 0.10), rough=0.5, grime=0.4), bev=0.002, rot=(0, 0.10, 0)); P.box(0.055, 0, -0.17, 0.275, 0.010, 0.14, mat('db_b', None), bev=0.002, rot=(0, 0.10, 0)); _sheets(P, ((-0.055, -0.005, 0.10, 2), (0.165, -0.03, 0.10, 1)), 0.011); P.lathe([(0, 0.026), (0.03, 0.026), (0.085, 0.016), (0.090, 0)], (0.38, 0, -0.14), 'y', lm, seg=22, cap=False)
    a, b, c = (0.38, 0.02, -0.14), (0.44, 0.24, -0.17), (0.24, 0.40, -0.06); [P.cyl(tuple(p + q for p, q in zip(u, (0, 0, k))), tuple(p + q for p, q in zip(v, (0, 0, k))), 0.0045, alu(), seg=6) for u, v in ((a, b), (b, c)) for k in (-0.008, 0.008)]; [P.cyl((x, y, z - 0.018), (x, y, z + 0.018), 0.011, k, seg=10) for x, y, z in (a, b, c)]
    sh = [P.lathe([(0.020, 0.09), (0.026, 0.085), (0.030, 0.05), (0.078, 0.0), (0.074, 0.0), (0.024, 0.05), (0.015, 0.08)], (0, 0, 0), 'y', lm, seg=22, cap=False), P.lathe([(0, 0.012), (0.018, 0.02), (0.024, 0.045), (0, 0.06)], (0, 0, 0), 'y', mat('db_w', None, base=(0.55, 0.54, 0.48), rough=0.3), seg=12, cap=False)]; P.xform(sh, rot=(0.25, 0, -0.35), loc=(0.215, 0.315, -0.04))
    P.lathe([(0, 0.006), (0.045, 0.006), (0.052, 0.022), (0.058, 0.022), (0.056, 0), (0, 0)], (0.30, 0, 0.17), 'y', mat('db_a', None, base=(0.20, 0.23, 0.22), rough=0.25, grime=0.5), seg=18, cap=False); [P.cyl((0.30 + 0.02 * math.cos(a), 0.010, 0.17 + 0.02 * math.sin(a)), (0.30 + 0.04 * math.cos(a + 0.5), 0.016, 0.17 + 0.04 * math.sin(a + 0.5)), 0.004, mat('db_c', None, base=(0.5, 0.45, 0.36), rough=0.9), seg=6) for a in (0.3, 2.0, 3.1, 4.6)]


@prop
def deskset_c():
    """On a desk beside a computer (0.55 x 0.45 m): keyboard, forms, mug."""
    P = K.prop('deskset_c', tile=256, lods=(0.4,), seed=57); kb = [P.box(-0.22, 0.004, 0.05, 0.22, 0.022, 0.19, mat('dc_k', None, base=(0.018, 0.019, 0.021), rough=0.5, grime=0.5, aod=0.03, decals=[dict(img=decal('dr_kb'), at=(0, 0.022, 0.12), n=U, up=(0, 0, -1), w=0.43, h=0.132, a=1, worn=0.03, rough=0.5)]), bev=0.004)]; P.xform(kb, rot=(0.03, 0.10, 0), pivot=(0, 0, 0.12))
    _sheets(P, ((-0.10, -0.12, 0.10, 0), (0.06, -0.10, -0.2, 1))); mg = mat('dc_m', None, base=(0.10, 0.17, 0.22), rough=0.25, grime=0.4); P.lathe([(0, 0.004), (0.036, 0.004), (0.036, 0), (0.040, 0.002), (0.041, 0.09), (0.037, 0.09), (0.036, 0.03), (0, 0.03)], (0.25, 0.0, -0.10), 'y', mg, seg=18, cap=False); P.tube([(0.288, 0.072, -0.10), (0.318, 0.066, -0.10), (0.318, 0.030, -0.10), (0.286, 0.022, -0.10)], 0.0055, mg, seg=6, bend=0.02)


@prop
def deadplant():
    """The office plant nobody watered: pot r 0.15, dry leaves up to 1.15 m, 0.3 m deep."""
    P = K.prop('deadplant', tile=288, lods=(0.45, 0.16), seed=58); R = P.R; pot = mat('dp_p', None, base=(0.34, 0.33, 0.29), rough=0.45, grime=0.6, streak=0.3); so = mat('dp_s', None, base=(0.050, 0.036, 0.024), rough=1.0, bump=0.01, bumpsc=30, noisec=0.3); lf = mat('dp_l', None, base=(0.200, 0.130, 0.055), rough=0.85, noisec=0.35, grime=0.2); st = mat('dp_t', None, base=(0.130, 0.090, 0.050), rough=0.95, noisec=0.3)
    P.lathe([(0, 0), (0.105, 0), (0.110, 0.02), (0.145, 0.27), (0.155, 0.27), (0.155, 0.30), (0.140, 0.30), (0.135, 0.25)], (0, 0, 0), 'y', pot, seg=24, cap=False); P.lathe([(0.138, 0.255), (0.07, 0.268), (0, 0.262)], (0, 0, 0), 'y', so, seg=18, cap=False)
    for s in range(3):
        a = s * 2.1 + 0.4; top = 0.62 + 0.20 * s; bx, bz = 0.05 * math.cos(a), 0.04 * math.sin(a); tx, tz = bx * 2.4, bz * 1.8; P.tube([(bx, 0.24, bz), (bx * 1.3, 0.24 + (top - 0.24) * 0.5, bz * 1.2), (tx, top, tz)], 0.012 - 0.002 * s, st, seg=6)
        for i in range(11):
            b = i * 2.4 + s; L = R.uniform(0.26, 0.44); y0 = top - 0.03 * (i // 3) ** 1.2; dr = R.uniform(0.7, 1.35); w = R.uniform(0.016, 0.026)
            def leaf(u, v, b=b, L=L, y0=y0, dr=dr, w=w, tx=tx, tz=tz):
                t = v; r = L * (t - 0.42 * t * t * dr); y = y0 + L * (0.55 * t - 1.35 * dr * t * t); q = (u - 0.5) * 2 * w * math.sin(PI * (0.08 + 0.90 * t)) ** 0.7; return (tx + r * math.cos(b) - q * math.sin(b), y + abs(u - 0.5) * 0.012, (tz + (r * math.sin(b) + q * math.cos(b)) * 0.72))
            P.grid(leaf, 2, 6, lf, thick=0.0012, sharp=80)
    for i in range(5): a = i * 1.3; P.grid(lambda u, v: (0.19 * math.cos(a) + (v - 0.5) * 0.26 * math.cos(a * 2), 0.004 + 0.006 * math.sin(v * 3), 0.12 + 0.06 * math.sin(a) + (v - 0.5) * 0.10 * math.sin(a * 2) + (u - 0.5) * 0.036 * math.sin(PI * (0.05 + 0.9 * v))), 1, 4, lf, thick=0.0012, sharp=80)


@prop
def brooms():
    """Broom, shovel and dustpan leaning against the wall (0.8 m wide)."""
    P = K.prop('brooms', tile=256, lods=(0.4, 0.14), seed=59); P.cur = 'a'; P.model('wooden_broom', tris=900); P.cur = 'b'; P.model('rusted_spade_01', tris=800); P.cur = 'c'; P.model('dustpan', tris=500)
    P.use('brooms', 'a', loc=(-0.24, 0, 0.16), rot=(-0.10, 0, 0.05)); P.use('brooms', 'b', loc=(0.10, 0, 0.13), rot=(-0.10, 0.2, -0.06)); P.use('brooms', 'c', loc=(0.40, 0, 0.13), rot=(-0.12, 0, 0))


def ph(name, asset, tile, tris, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, seed=60, lods=(0.4, 0.14), extra=None, **k):
    def fn():
        P = K.prop(name, tile=tile, lods=lods, seed=seed); P.model(asset, tris=tris, loc=loc, rot=rot, scale=(scale,) * 3, **k); extra and extra(P)
    SET[name] = fn


def chalk(P):
    """The notice chalked on the front panel (= the largest flat face that looks forward)."""
    C = C3.inverted(); L = []
    for o in P.parts['body']:
        for p in o.data.polygons:
            n = C.to_3x3() @ p.normal
            if n.z > 0.8 and n.y > 0.05 and p.area > 0.04: L.append((p.area, n, [C @ o.data.vertices[i].co for i in p.vertices]))
    a, n, pts = max(L, key=lambda q: q[0]); V = [v for _, m, q in L if (m - n).length < 0.05 and abs((q[0] - pts[0]).dot(n)) < 0.004 for v in q]; up = n.cross(Vector((1, 0, 0))) * -1
    up = up if up.y > 0 else -up; x0, x1 = min(v.x for v in V), max(v.x for v in V); h0, h1 = min(v.dot(up) for v in V), max(v.dot(up) for v in V); c = Vector(((x0 + x1) / 2, 0, 0)) + up * ((h0 + h1) / 2) + n * (V[0].dot(n) + 0.002)
    w, h = (x1 - x0) / 2 - 0.004, (h1 - h0) / 2 - 0.004; print('chalk panel', round(2 * w, 3), round(2 * h, 3), tuple(round(v, 3) for v in c), tuple(round(v, 3) for v in n))
    P.box(c.x - w, c.y - h, c.z - 0.001, c.x + w, c.y + h, c.z + 0.001, mat('ck_b', None, base=(0.021, 0.023, 0.022), rough=0.78, noisec=0.25, grime=0.3, aod=0.02, decals=[dict(img=decal('dr_chalk'), at=tuple(c), n=tuple(n), w=2 * w * 0.94, h=2 * h * 0.94, a=1, worn=0.1, rough=0.95)]), bev=0, rot=(-math.asin(n.y), 0, 0))


ph('hose', 'garden_hose_wall_mounted_01', 224, 1700, (0, 0, 0.125)); ph('ceilfan', 'ceiling_fan', 224, 1500); ph('wheelchair', 'wheelchair_01', 288, 2600); ph('boots', 'rubber_boots', 128, 2200, lods=(0.3,)); ph('chalkboard', 'standing_chalkboard_01', 320, 700, extra=chalk)


@prop
def crane():
    """Overhead travelling crane: crane_beam (box girder, 10 m along x, stretched by the caller; y = 0 is its top), crane_end (end truck along z), crane_hoist (trolley, wire rope hoist, hook, pendant control)."""
    P = K.prop('crane', tile=480, lods=(0.45, 0.14), seed=66); y = mat('cr_y', None, base=(0.50, 0.315, 0.025), rough=0.45, wear=0.6, wearc=(0.22, 0.17, 0.12), wearm=0.2, wearr=0.7, rust=0.22, rustsc=5, grime=0.6, streak=0.35, edge=0.005); st = mat('cr_s', None, base=(0.17, 0.17, 0.165), metal=0.7, rough=0.45, rust=0.2, rustsc=6, grime=0.6); k = dark(); P.dens.update(beam=0.45, hoist=1.3, end=0.9)
    P.cur = 'beam'; P.box(-5, -0.05, -0.14, 5, -0.03, 0.14, y, bev=0.002); P.box(-5, -0.60, -0.14, 5, -0.575, 0.14, y, bev=0.002); [P.box(-5, -0.58, z - 0.006, 5, -0.05, z + 0.006, y, bev=0) for z in (-0.095, 0.095)]; [P.box(x - 0.004, -0.575, s * 0.10, x + 0.004, -0.05, s * 0.135, y, bev=0) for x in [-4.6 + i * 1.15 for i in range(9)] for s in (1, -1)]
    P.cyl((-5, -0.10, 0.22), (5, -0.10, 0.22), 0.007, st, seg=6); [P.tube([(x, -0.11, 0.22), (x + 0.30, -0.42, 0.22), (x + 0.60, -0.11, 0.22)], 0.012, k, seg=5, bend=0.2) for x in [-4.9 + i * 0.6 for i in range(8)]]
    P.cur = 'end'; P.box(-0.13, -0.42, -1.15, 0.13, -0.10, 1.15, y, bev=0.006)
    for z in (-0.92, 0.92): P.lathe([(0, -0.06), (0.15, -0.06), (0.15, -0.045), (0.125, -0.040), (0.125, 0.040), (0.15, 0.045), (0.15, 0.06), (0, 0.06)], (0, -0.44, z), 'x', st, seg=24, cap=False); P.box(-0.16, -0.50, z - 0.05, 0.16, -0.36, z + 0.05, y, bev=0.005)
    for z in (-1.15, 1.15): P.cyl((0, -0.26, z), (0, -0.26, z + (0.10 if z > 0 else -0.10)), 0.05, k, seg=14)
    P.box(0.13, -0.40, -0.80, 0.42, -0.18, -0.55, k, bev=0.012); P.cyl((0.24, -0.29, -0.55), (0.24, -0.29, -0.28), 0.085, st, seg=16)
    P.cur = 'hoist'; hz = mat('cr_h', None, base=(0.50, 0.315, 0.025), rough=0.45, wear=0.5, wearc=(0.22, 0.17, 0.12), wearm=0.2, grime=0.55, rust=0.15, rustsc=8, decals=[dict(img=decal('hazard'), at=(0, -2.86, s * 0.075), n=(0, 0, s), w=0.26, h=0.07, a=1, worn=0.1) for s in (1, -1)])
    P.box(-0.42, -0.66, -0.20, 0.42, -0.60, 0.20, st, bev=0.005); [P.cyl((x, -0.63, s * 0.15), (x, -0.63, s * 0.21), 0.07, st, seg=16) for x in (-0.32, 0.32) for s in (1, -1)]; P.cyl((-0.36, -0.90, 0), (0.30, -0.90, 0), 0.165, y, seg=26); [P.cyl((x, -0.90, 0), (x + 0.03, -0.90, 0), 0.19, y, seg=26) for x in (-0.38, 0.28)]; P.cyl((0.31, -0.90, 0), (0.62, -0.90, 0), 0.135, k, seg=20); [P.lathe([(0.137, 0), (0.148, 0.004), (0.148, 0.010), (0.137, 0.014)], (0.36 + i * 0.035, -0.90, 0), 'x', k, seg=20, cap=False) for i in range(7)]
    P.box(-0.60, -1.05, -0.13, -0.38, -0.74, 0.13, mat('cr_b', None, base=(0.30, 0.31, 0.30), rough=0.5, grime=0.55, rust=0.1), bev=0.006); P.box(-0.05, -0.75, 0.14, 0.25, -0.66, 0.20, st, bev=0.004)
    [P.cyl((x, -1.02, z), (x * 0.55, -2.62, z * 0.6), 0.0065, st, seg=5) for x in (-0.09, 0.09) for z in (-0.05, 0.05)]; P.box(-0.13, -2.92, -0.075, 0.13, -2.60, 0.075, hz, bev=0.02); [P.lathe([(0, -0.012), (0.125, -0.012), (0.125, 0.012), (0, 0.012)], (0, -2.66, z), 'z', st, seg=22, cap=False) for z in (-0.095, 0.095)]
    P.tube([(0, -2.90, 0), (0, -3.02, 0), (0.065, -3.10, 0), (0.075, -3.20, 0), (0.0, -3.28, 0), (-0.085, -3.21, 0), (-0.085, -3.14, 0)], 0.024, st, seg=10, bend=0.05); P.box(-0.012, -3.10, -0.006, 0.05, -3.02, 0.006, st, bev=0.002)
    P.tube([(-0.5, -1.05, 0.05), (-0.52, -2.2, 0.06), (-0.50, -3.35, 0.05)], 0.009, k, seg=6, bend=0.3); P.box(-0.545, -3.72, 0.02, -0.455, -3.35, 0.09, mat('cr_p', None, base=(0.52, 0.33, 0.03), rough=0.5, grime=0.55), bev=0.012); [P.cyl((-0.50, -3.42 - i * 0.055, 0.088), (-0.50, -3.42 - i * 0.055, 0.100), 0.014, mat(f'cr_p{i > 0}', None, base=(0.42, 0.03, 0.03) if i == 0 else (0.03, 0.03, 0.03), rough=0.4), seg=10) for i in range(5)]
    P.use('crane_beam', 'beam'); P.use('crane_end', 'end'); P.use('crane_hoist', 'hoist')


@prop
def kitchen():
    """Tea corner: steel cupboard 0.92 x 0.86 x 0.30 with a microwave, a kettle and cups."""
    P = K.prop('kitchen', tile=320, lods=(0.4, 0.14), seed=61); g = mat('kt_g', None, base=(0.42, 0.42, 0.37), **STEEL); k = dark(); P.box(-0.46, 0.06, 0, 0.46, 0.84, 0.285, g, bev=0.004); P.box(-0.44, 0, 0.02, 0.44, 0.06, 0.26, k, bev=0); P.box(-0.475, 0.84, 0, 0.475, 0.866, 0.30, mat('kt_t', None, base=(0.40, 0.41, 0.41), metal=0.8, rough=0.35, grime=0.5), bev=0.004)
    for x0, x1 in ((-0.45, -0.004), (0.004, 0.45)): P.box(x0, 0.075, 0.285, x1, 0.825, 0.297, g, bev=0.003); P.box((x0 if x0 > 0 else x1 - 0.05) + 0.015, 0.60, 0.296, (x0 if x0 > 0 else x1 - 0.05) + 0.03, 0.72, 0.306, k, bev=0.003)
    P.model('vintage_microwave', tris=900, loc=(-0.20, 0.866, 0.155), scale=(0.88, 0.88, 0.80)); P.model('vintage_electric_kettle', tris=800, loc=(0.20, 0.866, 0.15), rot=(0, 0.7, 0), scale=(0.92,) * 3)
    for x, z, c in ((0.36, 0.09, (0.42, 0.41, 0.36)), (0.40, 0.19, (0.30, 0.10, 0.07))): P.lathe([(0, 0.004), (0.036, 0.004), (0.036, 0), (0.040, 0.002), (0.041, 0.09), (0.037, 0.09), (0.036, 0.03), (0, 0.03)], (x, 0.866, z), 'y', mat(f'kt_m{x}', None, base=c, rough=0.25, grime=0.4), seg=16, cap=False)


@prop
def cooler():
    """Water dispenser 0.30 x 1.30 x 0.30, the bottle nearly empty."""
    P = K.prop('cooler', tile=256, lods=(0.4, 0.14), seed=62); w = mat('cl_w', None, base=(0.50, 0.50, 0.46), rough=0.4, grime=0.55, streak=0.25, wear=0.2, wearc=(0.3, 0.3, 0.28), wearm=0); k = dark(); b = mat('cl_b', None, base=(0.16, 0.29, 0.37), rough=0.12, grime=0.35, noisec=0.05); P.box(-0.15, 0.02, 0, 0.15, 0.94, 0.28, w, bev=0.014); P.box(-0.13, 0, 0.02, 0.13, 0.03, 0.26, k, bev=0)
    P.box(-0.12, 0.58, 0.276, 0.12, 0.84, 0.284, k, bev=0.004); P.box(-0.11, 0.56, 0.270, 0.11, 0.580, 0.32, k, bev=0.004)
    for x, c in ((-0.05, (0.05, 0.14, 0.40)), (0.05, (0.42, 0.03, 0.03))): P.box(x - 0.014, 0.71, 0.28, x + 0.014, 0.76, 0.310, w, bev=0.004); P.box(x - 0.012, 0.76, 0.284, x + 0.012, 0.775, 0.314, mat(f'cl_{x}', None, base=c, rough=0.4), bev=0.003)
    P.lathe([(0.05, 0.94), (0.05, 0.965), (0.126, 1.00), (0.132, 1.02), (0.132, 1.09), (0.127, 1.10), (0.132, 1.11), (0.132, 1.19), (0.127, 1.20), (0.132, 1.21), (0.132, 1.27), (0.118, 1.30), (0.03, 1.30), (0, 1.295)], (0, 0, 0.145), 'y', b, seg=24, cap=False); P.lathe([(0.075, 0.935), (0.085, 0.955), (0.055, 0.965)], (0, 0, 0.145), 'y', w, seg=20, cap=False)
    P.cyl((-0.165, 0.52, 0.12), (-0.165, 0.80, 0.12), 0.036, mat('cl_cup', None, base=(0.46, 0.46, 0.43), rough=0.5, grime=0.3), seg=14)


@prop
def duct():
    """Sheet-metal air duct 2.0 m (x), 0.50 x 0.34, hung from rods; back at z = 0.04, y = 0 at its bottom."""
    P = K.prop('duct', tile=288, lods=(0.4, 0.12), seed=63); g = mat('dt_g', None, base=(0.40, 0.41, 0.41), metal=0.75, rough=0.42, rvar=0.22, grime=0.5, rust=0.14, rustsc=5, streak=0.3, noisec=0.12, dent=0.006); k = dark(); P.box(-1.0, 0, 0.04, 1.0, 0.34, 0.54, g, bev=0.004)
    for x in (-1.0, -0.018, 0.982): P.box(x, -0.022, 0.018, x + 0.018, 0.362, 0.562, g, bev=0.003)
    for x in (-0.5, 0.5):
        P.box(x - 0.02, -0.034, 0.0, x + 0.02, -0.008, 0.60, g, bev=0.003); [P.cyl((x, -0.02, z), (x, 0.75, z), 0.005, g, seg=6) for z in (0.012, 0.585)]
        [P.box(x - 0.45 + 0.02, 0.17 + s * 0.13 - 0.004, 0.540, x + 0.43, 0.17 + s * 0.13 + 0.004, 0.546, g, bev=0.001) for s in (-1, 1)]
    P.box(0.14, 0.05, 0.538, 0.86, 0.29, 0.552, g, bev=0.004); P.box(0.17, 0.075, 0.548, 0.83, 0.265, 0.554, k, bev=0); [P.box(0.17, 0.082 + i * 0.027, 0.550, 0.83, 0.090 + i * 0.027, 0.566, g, bev=0.001, rot=(0.5, 0, 0)) for i in range(7)]


@prop
def cartonflat():
    """A bundle of flattened cartons leaning against the wall (0.95 x 0.75 x 0.26)."""
    P = K.prop('cartonflat', tile=256, lods=(0.5,), seed=64); R = P.R; M = [mat(f'cf_{i}', None, base=b, rough=0.85, noisec=0.12, grime=0.45, wear=0.5, wearc=(0.36, 0.27, 0.17), wearm=0, edge=0.006, bump=0.0008, bumpsc=80, decals=[dict(img=decal('fl_a'), at=(0.1, 0.36, 0.05), n=F, w=0.7, h=0.5, a=0, worn=0)] if False else []) for i, b in enumerate(((0.235, 0.150, 0.080), (0.285, 0.190, 0.105), (0.200, 0.128, 0.068)))]
    for i in range(8): x, h, a = R.uniform(-0.04, 0.04), R.uniform(0.62, 0.80), -0.20 + R.uniform(-0.012, 0.012); w = R.uniform(0.40, 0.46); P.box(x - w, 0, 0, x + w, h, 0.007, M[i % 3], bev=0.001, rot=(a, 0, R.uniform(-0.02, 0.02)), pivot=(x, 0, 0)); P.xform(P.parts['body'][-1:], loc=(0, 0.002, 0.150 + i * 0.011))
    for x in (-0.22, 0.22): q = P.box(x - 0.006, 0, -0.085, x + 0.006, 0.70, 0.0115, mat('cf_s', None, base=(0.06, 0.09, 0.20), rough=0.45), bev=0, rot=(-0.20, 0, 0), pivot=(x, 0, 0)); P.xform([q], loc=(0, -0.002, 0.238))


# ------------------------------------------------------------------ low things for bare floors (nobody bumps into them), shallow things for bare walls
CARD = ((0.235, 0.150, 0.080), (0.285, 0.190, 0.105), (0.200, 0.128, 0.068))
def card(i): return mat(f'lo_c{i % 3}', None, base=CARD[i % 3], rough=0.85, noisec=0.12, grime=0.5, wear=0.5, wearc=(0.36, 0.27, 0.17), wearm=0, edge=0.006, bump=0.0008, bumpsc=80)
def nz(x, y, z=0.0): return mnoise.noise(Vector((x, y, z)))
def ss(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)


@prop
def futon():
    """Somebody slept here: flattened cartons, a thin mattress, a pillow, a blanket thrown back (1.2 x 0.26 x 2.1)."""
    P = K.prop('futon', tile=400, lods=(0.4, 0.14), seed=70); R = P.R; m = mat('fu_m', 'caban', 0.22, base=(0.40, 0.385, 0.34), keep=0.5, rough=0.92, nstr=0.6, grime=0.75, aod=0.10, noisec=0.18, bump=0.004, bumpsc=9); b = mat('fu_b', 'rough_linen', 0.16, base=(0.105, 0.125, 0.150), keep=0.6, rough=0.95, nstr=0.9, grime=0.45, aod=0.08, noisec=0.16); pl = mat('fu_p', 'rough_linen', 0.12, base=(0.44, 0.43, 0.40), keep=0.4, rough=0.9, nstr=0.6, grime=0.6, aod=0.08)
    for i, (x, z, a) in enumerate(((-0.08, -0.50, 0.05), (0.06, 0.52, -0.07), (0.20, 0.02, 0.12))): P.box(x - 0.56, 0.001 + i * 0.006, z - 0.52, x + 0.56, 0.006 + i * 0.006, z + 0.52, card(i), bev=0.001, rot=(0, a, 0))
    def slab(u, v):                                                      # mattress: a closed pillow-shaped slab, u around, v along
        a = u * 2 * PI; c, s = math.cos(a), math.sin(a); e = 0.24; x = 0.42 * math.copysign(abs(c) ** e, c); y = 0.052 * math.copysign(abs(s) ** 0.55, s); k = ss(min(v, 1 - v) / 0.035); return (x * (0.90 + 0.10 * k), 0.072 + y * (0.25 + 0.75 * k) + 0.010 * nz(x * 2.6, v * 5, 3), (v - 0.5) * 1.88)
    P.grid(slab, 40, 34, m, sharp=70)
    def pil(sg):
        def f(u, v):
            q = 2 * u - 1; w = 2 * v - 1; h = max(0.0, (1 - q ** 4) * (1 - w ** 4)) ** 0.55; return (q * 0.27 * (1 - 0.06 * w * w), 0.155 + sg * h * (0.060 if sg > 0 else 0.034) + 0.008 * nz(q * 3, w * 3, 8) * h, -0.74 + w * 0.17 * (1 - 0.07 * q * q))
        return f
    for sg in (1, -1): P.xform([P.grid(pil(sg), 16, 12, pl, face=(0, sg, 0), sharp=80)], rot=(0, 0.09, 0), pivot=(0, 0, -0.74))
    def H(x, z): return lerp(0.014, 0.134, ss((0.50 - abs(x)) / 0.10) * ss((1.02 - abs(z)) / 0.10))
    def bl(u, v):
        x = (u - 0.5) * 1.18 + 0.05 * nz(v * 3, 1.1) + 0.10; z = lerp(-0.30 + 0.26 * u, 1.04, v) + 0.05 * nz(u * 3, 5.2); f = abs(nz(x * 3.2 + z * 1.2, z * 2.2, 2)); r1 = max(0.0, 1 - f * 3.2) ** 2; r2 = max(0.0, 1 - abs(nz(x * 6 - z * 2, z * 4, 6)) * 3) ** 2; top = max(0.0, 1 - v / 0.13); return (x, H(x, z) + 0.012 + 0.058 * r1 + 0.020 * r2 + 0.075 * math.sin(min(1, top) * PI) * (0.6 + 0.4 * math.sin(u * 7)), z + 0.10 * ss(top))
    P.grid(bl, 40, 40, b, face=U, thick=0.007, sharp=80)
    P.box(-0.62, 0.014, -0.86, -0.50, 0.034, -0.69, mat('fu_bk', None, base=(0.20, 0.05, 0.04), rough=0.6, wear=0.5, wearc=(0.4, 0.38, 0.33), wearm=0), bev=0.002, rot=(0, 0.4, 0)); P.lathe([(0, 0), (0.034, 0), (0.037, 0.088), (0.034, 0.088), (0.032, 0.01), (0, 0.01)], (0.60, 0.014, -0.62), 'y', mat('fu_c', None, base=(0.42, 0.42, 0.40), rough=0.3, grime=0.5), seg=14)


@prop
def cables():
    """Extension leads and network cables trailing over the floor to a power strip (1.9 x 0.06 x 1.0)."""
    P = K.prop('cables', tile=224, lods=(0.4, 0.15), seed=71); R = P.R; bk, gy, bu, ye = dark(), mat('cb_g', None, base=(0.30, 0.31, 0.31), rough=0.5, grime=0.4), mat('cb_b', None, base=(0.03, 0.10, 0.28), rough=0.45, grime=0.4), mat('cb_y', None, base=(0.42, 0.30, 0.03), rough=0.45, grime=0.4)
    for i, (m, r) in enumerate(((bk, 0.0075), (bk, 0.006), (gy, 0.006), (bu, 0.0045), (bu, 0.0045), (ye, 0.0045), (gy, 0.0045), (bk, 0.0065))):
        o = (i - 3.5) * 0.013; P.tube([(-0.94 + 1.88 * t, r + 0.004 * (i % 3) + 0.010 * (i > 4), 0.20 * math.sin(2.6 * t * PI + 0.3) + o * (1 + 5 * abs(t - 0.45)) + 0.05 * nz(t * 4, i * 2.3)) for t in [k / 16 for k in range(17)]], r, m, seg=6, bend=0.04, n=3)
    for k in range(3): P.tube([(0.42 + (0.15 + 0.008 * k) * math.cos(a), 0.008 + 0.013 * k, -0.30 + (0.13 + 0.006 * k) * math.sin(a)) for a in [j / 18 * 2 * PI for j in range(18)]], 0.007, bk, seg=6, closed=True)
    P.box(-0.62, 0, 0.22, -0.22, 0.034, 0.275, mat('cb_s', None, base=(0.50, 0.50, 0.47), rough=0.4, grime=0.5), bev=0.006, rot=(0, 0.18, 0)); [P.box(-0.585 + j * 0.062, 0.0342, 0.236, -0.548 + j * 0.062, 0.0352, 0.262, bk, bev=0.0004, rot=(0, 0.18, 0), pivot=(-0.42, 0, 0.247)) for j in range(6)]; [P.box(-0.585 + j * 0.062, 0.034, 0.234, -0.545 + j * 0.062, 0.066, 0.266, bk, bev=0.005, rot=(0, 0.18, 0), pivot=(-0.42, 0, 0.247)) for j in (1, 3, 4)]


@prop
def planks():
    """Boards on two battens (2.4 x 0.20 x 0.55)."""
    P = K.prop('planks', tile=288, lods=(0.4, 0.2), seed=72); R = P.R; M = [mat(f'pl_{i}', t, 0.9, base=c, keep=0.9, rough=0.85, nstr=0.9, grime=0.45, aod=0.10, edge=0.004) for i, (t, c) in enumerate((('weathered_planks', (0.27, 0.215, 0.150)), ('rough_wood', (0.33, 0.255, 0.160)), ('weathered_planks', (0.21, 0.185, 0.150))))]
    for x in (-0.72, 0.70): P.box(x - 0.035, 0, -0.30, x + 0.035, 0.045, 0.30, M[2], bev=0.004, grain='z')
    for k, n in enumerate((4, 4, 3, 1)):
        for i in range(n): w = 0.128; z = (i - (n - 1) / 2) * (w + 0.008) + R.uniform(-0.012, 0.012); l = R.uniform(0.98, 1.2); o = R.uniform(-0.06, 0.06); y = 0.046 + k * 0.034; P.box(o - l, y, z - w / 2, o + l, y + 0.031, z + w / 2, M[(i + k) % 3], bev=0.003, grain='x', rot=(0, R.uniform(-0.03, 0.03) * (1 + 3 * (k == 3)), 0))


@prop
def pipestack():
    """Steel tubes strapped together (2.9 x 0.25 x 0.46)."""
    P = K.prop('pipestack', tile=256, lods=(0.4, 0.2), seed=73); R = P.R; M = [mat(f'ps_{i}', None, base=c, metal=0.7, rough=0.42, rust=r_, rustsc=5, grime=0.5, aod=0.10, noisec=0.12) for i, (c, r_) in enumerate((((0.21, 0.215, 0.215), 0.35), ((0.17, 0.16, 0.15), 0.65)))]; w = mat('ps_w', 'rough_wood', 0.9, base=(0.26, 0.20, 0.13), rough=0.85)
    for x in (-0.9, 0.9): P.box(x - 0.04, 0, -0.26, x + 0.04, 0.05, 0.26, w, bev=0.004, grain='z')
    r = 0.0303
    for k, n in enumerate((6, 5, 4)):
        for i in range(n): x = R.uniform(-0.05, 0.05); P.lathe([(r - 0.004, -1.42), (r, -1.42), (r, 1.42), (r - 0.004, 1.42), (r - 0.004, 1.34)], (x, 0.05 + r + k * r * 1.74, (i - (n - 1) / 2) * r * 2.04), 'x', M[(i * 3 + k) % 2], seg=12, cap=False, sharp=60)
    for x in (-0.55, 0.6): P.tube([(x, 0.05, -0.19), (x, 0.05, 0.19), (x, 0.055 + 2 * r, 0.188), (x, 0.052 + r * 5.5, 0.125), (x, 0.052 + r * 5.5, -0.125), (x, 0.055 + 2 * r, -0.188)], 0.004, mat('ps_s', None, base=(0.35, 0.05, 0.03), rough=0.5), seg=5, closed=True)


@prop
def toolspread():
    """A repair broken off: drip pan, open socket set, spanners and a hammer on a rag (1.25 x 0.16 x 0.9)."""
    P = K.prop('toolspread', tile=352, lods=(0.45, 0.16), seed=74); R = P.R; cr = mat('ts_c', None, base=(0.42, 0.42, 0.43), metal=0.9, rough=0.28, grime=0.55); rd = mat('ts_r', None, base=(0.34, 0.030, 0.020), rough=0.35, wear=0.6, wearc=(0.30, 0.29, 0.28), grime=0.55); wd = mat('ts_w', 'rough_wood', 0.5, base=(0.36, 0.22, 0.10), rough=0.6); st = mat('ts_s', None, base=(0.16, 0.17, 0.17), metal=0.7, rough=0.4, rust=0.3, grime=0.6)
    P.grid(lambda u, v: ((u - 0.5) * 0.74 + 0.03 * nz(v * 5, 1), 0.004 + 0.012 * max(0, nz(u * 6, v * 5, 3)), (v - 0.5) * 0.56 + 0.03 * nz(u * 5, 4) + 0.10), 14, 11, mat('ts_rag', 'rough_linen', 0.14, base=(0.20, 0.17, 0.13), rough=0.95, nstr=0.8, grime=0.9), face=U, sharp=80)
    P.lathe([(0, 0.004), (0.20, 0.004), (0.235, 0.085), (0.248, 0.087), (0.246, 0.093), (0.229, 0.091), (0.196, 0.014), (0, 0.014)], (-0.42, 0, -0.24), 'y', st, seg=30); P.cyl((-0.42, 0.014, -0.24), (-0.42, 0.034, -0.24), 0.207, mat('ts_oil', None, base=(0.008, 0.007, 0.006), rough=0.04, rvar=0.0, grime=0, noisec=0), seg=30)
    x0, z0 = 0.34, -0.26; P.box(x0 - 0.20, 0, z0 - 0.12, x0 + 0.20, 0.035, z0 + 0.12, rd, bev=0.004); P.box(x0 - 0.19, 0.030, z0 - 0.11, x0 + 0.19, 0.0355, z0 + 0.11, dark(), bev=0.001); P.box(x0 - 0.20, 0.034, z0 - 0.350, x0 + 0.20, 0.060, z0 - 0.120, rd, bev=0.004, rot=(0.12, 0, 0), pivot=(0, 0.034, z0 - 0.12))
    for j in range(3): [P.lathe([(0, 0), (0.006 + 0.0012 * i, 0), (0.006 + 0.0012 * i, 0.026), (0.004 + 0.0010 * i, 0.026), (0.004 + 0.0010 * i, 0.012), (0, 0.012)], (x0 - 0.165 + i * 0.037, 0.034, z0 - 0.075 + j * 0.052), 'y', cr, seg=10) for i in range(9) if (i * 7 + j * 3) % 8]
    for i, (x, z, a, l) in enumerate(((-0.12, 0.02, 0.2, 0.24), (-0.02, 0.06, 0.32, 0.20), (0.06, 0.04, 0.1, 0.17), (0.13, 0.07, 0.42, 0.14))):
        q = [P.box(-l / 2, 0.012, -0.009, l / 2, 0.018, 0.009, cr, bev=0.002), P.lathe([(0.010, 0.009), (0.019, 0.009), (0.019, 0.021), (0.010, 0.021), (0.010, 0.009)], (l / 2, 0, 0), 'y', cr, seg=14, cap=False), P.prism([(-0.02, -0.018), (0.012, -0.018), (0.012, 0.018), (-0.02, 0.018), (-0.02, 0.007), (-0.006, 0.007), (-0.006, -0.007), (-0.02, -0.007)], 'y', 0.010, 0.020, cr, bev=0.001)]; P.xform([q[2]], loc=(-l / 2, 0, 0)); P.xform(q, loc=(x, 0, z), rot=(0, a + PI / 2, 0))
    P.xform([P.cyl((-0.15, 0.022, 0), (0.15, 0.022, 0), 0.013, wd, seg=10, bev=0.003), P.box(0.13, 0.004, -0.055, 0.165, 0.040, 0.055, st, bev=0.005)], loc=(0.10, 0.002, 0.26), rot=(0, 0.5, 0))
    for x, z, a in ((-0.30, 0.14, 1.1), (-0.24, 0.22, 0.8)): P.xform([P.cyl((-0.05, 0.016, 0), (0.05, 0.016, 0), 0.014, rd, seg=8, bev=0.004), P.cyl((0.05, 0.016, 0), (0.17, 0.016, 0), 0.0032, cr, seg=6)], loc=(x, 0, z), rot=(0, a, 0))
    for i in range(12): x, z = R.uniform(-0.55, 0.55), R.uniform(-0.05, 0.42); P.cyl((x, 0, z), (x, 0.007, z), 0.009, st, seg=6)


@prop
def archive():
    """Archive boxes pulled from the shelves, one of them open (1.25 x 0.33 x 0.48)."""
    P = K.prop('archive', tile=304, lods=(0.4, 0.15), seed=75); R = P.R
    for i, (x, a, zo) in enumerate(((-0.42, 0.10, 0.02), (-0.03, -0.05, -0.03), (0.42, 0.28, 0.0))):
        lb = mat(f'ar_l{i}', None, base=CARD[i % 3], rough=0.85, noisec=0.12, grime=0.45, wear=0.5, wearc=(0.36, 0.27, 0.17), wearm=0, edge=0.006, decals=[dict(img=decal('dr_arch'), at=(x + 0.203 * math.sin(a), 0.125, zo + 0.203 * math.cos(a)), n=(math.sin(a), 0, math.cos(a)), w=0.16, h=0.107, a=1, worn=0.05, depth=0.03)]); q = [P.box(-0.162, 0, -0.197, -0.158, 0.255, 0.197, card(i), bev=0.001), P.box(0.158, 0, -0.197, 0.162, 0.255, 0.197, card(i), bev=0.001), P.box(-0.162, 0, 0.196, 0.162, 0.255, 0.201, lb, bev=0.001), P.box(-0.162, 0, -0.201, 0.162, 0.255, -0.196, card(i), bev=0.001), P.box(-0.16, 0, -0.197, 0.16, 0.005, 0.197, card(i), bev=0.001)]
        if i != 1: q += [P.box(-0.170, 0.225, -0.209, 0.170, 0.262, 0.209, card(i + 1), bev=0.003)]
        else:
            q += [P.box(-0.150, 0.008, -0.185 + j * 0.030, 0.150, R.uniform(0.19, 0.245), -0.176 + j * 0.030 + R.uniform(0, 0.008), mat(f'ar_f{j % 4}', None, base=((0.42, 0.33, 0.18), (0.20, 0.28, 0.33), (0.46, 0.44, 0.38), (0.36, 0.20, 0.16))[j % 4], rough=0.85, grime=0.4), bev=0.001, rot=(R.uniform(-0.10, 0.02), 0, 0)) for j in range(9)]
        P.xform(q, loc=(x, 0, zo), rot=(0, a, 0))
    P.xform([P.box(-0.170, 0, -0.209, 0.170, 0.037, 0.209, card(2), bev=0.003)], loc=(0.02, 0.0, 0.46), rot=(0, 1.35, 0))


@prop
def matroll():
    """Rolled-up carpet, tied twice (1.75 x 0.25 x 0.27)."""
    P = K.prop('matroll', tile=240, lods=(0.4, 0.15), seed=76); m = mat('mr_m', 'caban', 0.12, base=(0.125, 0.145, 0.165), keep=0.6, rough=0.95, nstr=1.0, grime=0.5, aod=0.08); u = mat('mr_u', 'hessian_230', 0.10, base=(0.27, 0.22, 0.14), rough=0.95, nstr=0.8)
    def sp(t0, t1, r0): return lambda a, v: ((v - 0.5) * 1.75 + 0.012 * math.sin(a * 20), 0.122 + (r0 - 0.0) * (0.35 + 0.65 * a) * math.sin(-(t0 + (t1 - t0) * a)), (r0) * (0.35 + 0.65 * a) * math.cos(-(t0 + (t1 - t0) * a)))
    P.grid(sp(0, 7 * PI, 0.118), 96, 6, m, thick=0.011, sharp=80)
    P.grid(lambda a, v: ((v - 0.5) * 1.75, 0.004 + 0.010 * a * a + 0.004 * math.sin(v * 9), 0.02 + 0.20 * a), 5, 6, u, face=U, thick=0.009, sharp=80)
    for x in (-0.5, 0.52): P.tube([(x + 0.01 * math.sin(3 * a), 0.124 + 0.131 * math.sin(a), 0.131 * math.cos(a)) for a in [k / 20 * 2 * PI for k in range(20)]], 0.0045, mat('mr_s', None, base=(0.45, 0.42, 0.33), rough=0.9), seg=5, closed=True)


def _ceilmats(): return mat('cd_c', None, base=(0.50, 0.485, 0.44), rough=0.95, noisec=0.20, grime=0.65, aod=0.08, bump=0.006, bumpsc=55), mat('cd_b', None, base=(0.36, 0.315, 0.225), rough=0.95, noisec=0.25, bump=0.004, bumpsc=30, grime=0.5), mat('cd_t', None, base=(0.50, 0.50, 0.48), rough=0.4, metal=0.2, rust=0.25, grime=0.4), mat('ch_i', None, base=(0.36, 0.325, 0.225), rough=1.0, noisec=0.35, bump=0.012, bumpsc=24, grime=0.6)


@prop
def ceildebris():
    """Suspended ceiling that came down (1.5 x 0.12 x 1.3), three heaps: broken panels and a tee bar; one whole panel on the crumbs of another; mostly plaster dust, wool and small pieces."""
    P = K.prop('ceildebris', tile=400, lods=(0.4, 0.15), seed=77); R = P.R; c, b, wm, ins = _ceilmats()
    def shard(n, r, cx, cz, y, tilt, m):
        a0 = R.uniform(0, 6); pts = [(math.cos(a0 + i / n * 2 * PI) * r * R.uniform(0.55, 1.15), math.sin(a0 + i / n * 2 * PI) * r * R.uniform(0.55, 1.15)) for i in range(n)]; o = P.prism(pts, 'y', 0, 0.014, m, bev=0.002); P.xform([o], loc=(cx, y, cz), rot=(R.uniform(-tilt, tilt), R.uniform(0, 6), R.uniform(-tilt, tilt)))
    def crumbs(n, sx, sz, s1=0.022):
        for i in range(n): x, z, s_ = R.gauss(0, sx), R.gauss(0, sz), R.uniform(0.008, s1); P.box(x - s_, 0, z - s_, x + s_, s_ * 1.2, z + s_, c, bev=0, rot=(R.uniform(-0.6, 0.6), R.uniform(0, 3), 0))
    def bar(a, x, z, l=0.60, y=0.030): P.xform([P.box(-l, 0.0, -0.012, l, 0.003, 0.012, wm, bev=0.0005), P.box(-l, 0.0, -0.0015, l, 0.032, 0.0015, wm, bev=0.0005)], loc=(x, y, z), rot=(0.05, a, 0.03))
    def wool(x, z, r, h, a): P.xform([P.grid(lambda u, v: ((u - 0.5) * 2 * r, h * (math.sin(PI * u) * math.sin(PI * v)) ** 0.6 * (0.8 + 0.35 * nz(u * 6 + a, v * 6)) - 0.004, (v - 0.5) * 1.3 * r), 9, 8, ins, thick=0.012, sharp=80)], loc=(x, 0.002, z), rot=(0, a, 0))
    P.cur = 'a'; P.xform([P.prism([(-0.29, -0.29), (0.29, -0.29), (0.29, 0.10), (0.12, 0.17), (0.05, 0.29), (-0.29, 0.29)], 'y', 0, 0.014, c, bev=0.002)], loc=(-0.24, 0.006, -0.10), rot=(0.05, 0.35, 0.03)); P.xform([P.prism([(-0.29, -0.29), (0.02, -0.29), (0.10, -0.05), (0.29, 0.04), (0.29, 0.29), (-0.29, 0.29)], 'y', 0, 0.014, b, bev=0.002)], loc=(0.32, 0.022, 0.18), rot=(-0.07, 1.25, 0.05))
    for i in range(15): shard(R.randint(4, 6), R.uniform(0.05, 0.16), R.gauss(0, 0.36), R.gauss(0, 0.32), 0.002 + 0.004 * (i % 4), 0.16, c if i % 4 else b)
    crumbs(26, 0.40, 0.36); bar(0.5, 0.05, -0.36); bar(-0.9, -0.36, 0.20)
    P.cur = 'b'; P.xform([P.box(-0.295, 0, -0.295, 0.295, 0.014, 0.295, c, bev=0.002)], loc=(0.06, 0.055, 0.02), rot=(0.13, 0.52, 0.05)); P.xform([P.prism([(-0.29, -0.29), (0.10, -0.29), (0.02, -0.02), (0.20, 0.12), (0.12, 0.29), (-0.29, 0.29)], 'y', 0, 0.014, c, bev=0.002)], loc=(-0.44, 0.010, 0.16), rot=(-0.03, 2.2, 0.04)); wool(0.26, -0.20, 0.24, 0.085, 0.8)
    for i in range(11): shard(R.randint(4, 6), R.uniform(0.04, 0.12), R.gauss(-0.1, 0.34), R.gauss(0.05, 0.30), 0.002 + 0.004 * (i % 3), 0.14, c if i % 3 else b)
    crumbs(34, 0.36, 0.34); bar(1.15, 0.38, 0.22, 0.60, 0.018)
    P.cur = 'c'; wool(-0.18, 0.10, 0.34, 0.11, 0.3); wool(0.30, -0.16, 0.20, 0.07, 1.9)
    for i in range(22): shard(R.randint(4, 6), R.uniform(0.03, 0.11), R.gauss(0, 0.40), R.gauss(0, 0.34), 0.002 + 0.004 * (i % 4), 0.2, c if i % 5 else b)
    crumbs(70, 0.34, 0.30, 0.016); bar(-0.35, -0.05, 0.34, 0.42, 0.012)
    P.use('ceildebris', 'a'); P.use('ceildebris_b', 'b'); P.use('ceildebris_c', 'c')


@prop
def ceilhang():
    """What still hangs from a suspended ceiling (y = 0 is the ceiling): a panel that swung down on its tee bar, held at the other edge by the hanger wire; a_b: glass wool sagging over the bars with a cable loop."""
    P = K.prop('ceilhang', tile=256, lods=(0.4, 0.2), seed=78); c, b, wm, ins = _ceilmats(); R = P.R
    P.cur = 'a'; a = 1.02; ca, sa = math.cos(a), math.sin(a)
    P.xform([P.prism([(-0.295, 0.004), (0.295, 0.004), (0.295, 0.47), (0.21, 0.52), (0.13, 0.585), (-0.295, 0.585)], 'y', -0.014, 0, c, bev=0.002)], rot=(a, 0, 0), loc=(0, -0.008, -0.29))   # hinged on the bar along z = -0.29
    P.box(-0.62, -0.012, -0.302, 0.62, -0.008, -0.278, wm, bev=0.0008); P.box(-0.62, -0.012, -0.2915, 0.62, 0.028, -0.2885, wm, bev=0.0005)
    P.xform([P.box(-0.50, 0, -0.012, 0.10, 0.004, 0.012, wm, bev=0.0008), P.box(-0.50, 0, -0.0015, 0.10, 0.034, 0.0015, wm, bev=0.0005)], rot=(0.1, 0.12, -0.42), loc=(-0.20, -0.030, 0.30))   # the bar in front of it, torn loose at one end
    for x, z, l in ((0.24, 0.40, 1), (-0.26, 0.52, 0)): y1, z1 = -0.008 - sa * z, -0.29 + ca * z; P.tube([(x, y1, z1), (x + 0.010, y1 * 0.45, z1 + 0.012), (x - 0.006, 0.10, z1 + (0.05 if l else 0.02))], 0.0022, wm, seg=5, bend=0.05)
    P.cur = 'b'; P.box(-0.62, -0.012, -0.012, 0.62, -0.008, 0.012, wm, bev=0.0008); P.box(-0.62, -0.012, -0.0015, 0.62, 0.028, 0.0015, wm, bev=0.0005)
    P.grid(lambda u, v: ((u - 0.5) * (0.46 - 0.10 * abs(v - 0.4)) + 0.05 * math.sin(v * 7), 0.03 - 0.30 * abs(v - 0.36) ** 1.15 * 1.9 * (0.86 + 0.25 * nz(u * 5, 2.0)) + 0.012 * nz(u * 9, v * 9), (v - 0.36) * 0.16 + (0.02 if v > 0.36 else -0.02)), 9, 14, ins, thick=0.045, sharp=80)
    for i, (x, d) in enumerate(((-0.40, 0.42), (-0.36, 0.30))): P.tube([(x, 0.03, -0.16), (x - 0.01, -d * 0.7, -0.10), (x + 0.10, -d, 0.02 + 0.03 * i), (x + 0.24, -d * 0.55, 0.14), (x + 0.30, 0.03, 0.20)], 0.006, dark(), seg=6, bend=0.10)
    P.use('ceilhang', 'a'); P.use('ceilhang_b', 'b')


@prop
def worklight():
    """Site lamp on a tripod: two halogen heads on a bar, their cord wound round the leg (0.9 x 1.72 x 0.9). They shine towards +z."""
    P = K.prop('worklight', tile=256, lods=(0.4, 0.14), seed=91); k = dark(); g = alu()
    ye = mat('wl_y', None, base=(0.46, 0.29, 0.030), rough=0.42, wear=0.65, wearc=(0.14, 0.125, 0.11), wearm=0.5, wearr=0.5, grime=0.6, rust=0.2, rustsc=7, aod=0.08); gl = mat('wl_g', None, base=(0.50, 0.47, 0.39), rough=0.14, grime=0.4, aod=0.03)
    for i in range(3): t = PI / 2 + i * 2 * PI / 3; cx, cz = math.cos(t), math.sin(t); P.tube([(0.02 * cx, 0.66, 0.02 * cz), (0.43 * cx, 0.014, 0.43 * cz)], 0.0125, ye, seg=8); P.tube([(0.018 * cx, 0.30, 0.018 * cz), (0.265 * cx, 0.275, 0.265 * cz)], 0.007, k, seg=6); P.lathe([(0.018, 0), (0.018, 0.03), (0.012, 0.034)], (0.43 * cx, 0, 0.43 * cz), 'y', k, seg=10)
    P.cyl((0, 0.27, 0), (0, 1.10, 0), 0.019, ye, seg=12); P.cyl((0, 1.08, 0), (0, 1.56, 0), 0.014, g, seg=12); P.lathe([(0.026, 0), (0.026, 0.05), (0.018, 0.056)], (0, 1.07, 0), 'y', k, seg=12); P.cyl((0.02, 1.095, 0), (0.062, 1.095, 0), 0.008, k, seg=8); P.lathe([(0.030, 0), (0.030, 0.05), (0.022, 0.056)], (0, 0.63, 0), 'y', k, seg=12)
    P.box(-0.34, 1.545, -0.013, 0.34, 1.571, 0.013, ye, bev=0.003)
    for sx, yaw, tilt in ((-1, -0.16, 0.30), (1, 0.22, 0.20)):
        o = [P.box(-0.120, -0.085, -0.045, 0.120, 0.085, 0.030, ye, bev=0.010, seg=2, taper=(1.0, 1.0)), P.box(-0.106, -0.071, 0.0305, 0.106, 0.071, 0.034, gl, bev=0.001)] + [P.box(-0.10 + i * 0.033, -0.07, -0.075, -0.094 + i * 0.033, 0.07, -0.043, ye, bev=0.001) for i in range(7)]
        o += [P.box(-0.124, y - 0.008, 0.028, 0.124, y + 0.008, 0.044, k, bev=0.002) for y in (-0.080, 0.080)] + [P.box(x - 0.008, -0.085, 0.028, x + 0.008, 0.085, 0.044, k, bev=0.002) for x in (-0.116, 0.116)] + [P.tube([(x, -0.080, 0.046), (x, 0, 0.060), (x, 0.080, 0.046)], 0.0022, g, seg=5) for x in (-0.06, -0.02, 0.02, 0.06)]
        P.xform(o, rot=(tilt, yaw, 0), loc=(sx * 0.215, 1.665, 0.03)); P.tube([(sx * 0.215 - 0.135, 1.665, 0.02), (sx * 0.215 - 0.135, 1.585, 0.0), (sx * 0.215 + 0.135, 1.585, 0.0), (sx * 0.215 + 0.135, 1.665, 0.02)], 0.006, k, seg=6, bend=0.03); P.tube([(sx * 0.215, 1.64, -0.05), (sx * 0.17, 1.54, -0.07), (sx * 0.05, 1.42, -0.045), (0.012, 1.25, -0.030)], 0.0055, k, seg=6, bend=0.06)
    for i in range(5): P.lathe([(0.030 + 0.003 * i, 0), (0.036 + 0.003 * i, 0.006), (0.030 + 0.003 * i, 0.012)], (0, 0.72 + i * 0.013, 0), 'y', k, seg=14)
    P.tube([(0.03, 0.72, -0.03), (0.05, 0.40, -0.10), (0.04, 0.05, -0.20), (0.10, 0.012, -0.34), (0.26, 0.010, -0.42)], 0.0065, k, seg=6, bend=0.12)


@prop
def tableset():
    """What was on the table when they left: newspaper, cups, instant noodles, a kettle, an ashtray (1.25 x 0.24 x 0.5)."""
    P = K.prop('tableset', tile=304, lods=(0.45, 0.16), seed=79); R = P.R; cw = mat('tb_c', None, base=(0.50, 0.49, 0.45), rough=0.25, grime=0.5, aod=0.04); fo = mat('tb_f', None, base=(0.48, 0.47, 0.43), rough=0.6, grime=0.35, decals=[dict(img=decal('dr_p5'), at=(0.44, 0.045, 0.156), n=F, w=0.07, h=0.06, a=1, worn=0)]); bn = mat('tb_b', None, base=(0.05, 0.028, 0.014), rough=0.2, grime=0.2)
    P.grid(lambda u, v: ((u - 0.5) * 0.42 - 0.18, 0.003 + 0.010 * math.exp(-((u - 0.5) / 0.06) ** 2) + 0.004 * nz(u * 4, v * 4), (v - 0.5) * 0.29 + 0.06), 12, 5, mat('tb_n', None, base=(0.45, 0.435, 0.39), rough=0.92, grime=0.3, decals=[dict(img=decal('dr_news'), at=(-0.18, 0.01, 0.06), n=U, up=(0, 0, -1), w=0.41, h=0.28, a=1, worn=0)]), face=U, sharp=80)
    for i, (x, z, fl) in enumerate(((-0.46, -0.10, 0), (0.10, 0.12, 0), (0.26, -0.14, 1), (-0.52, 0.13, 0))):
        q = [P.lathe([(0, 0.004), (0.026, 0.004), (0.030, 0), (0.038, 0.074), (0.035, 0.074), (0.029, 0.010), (0, 0.010)], (0, 0, 0), 'y', cw if i % 2 else mat('tb_g', None, base=(0.10, 0.17, 0.15), rough=0.25, grime=0.4), seg=18), P.tube([(0.036, 0.060, 0), (0.062, 0.056, 0), (0.060, 0.024, 0), (0.033, 0.018, 0)], 0.0045, cw if i % 2 else MATS['tb_g']['mat'], seg=6, bend=0.016)]
        if not fl: q.append(P.cyl((0, 0.010, 0), (0, 0.030 + 0.012 * (i % 3), 0), 0.031, bn, seg=16))
        P.xform(q, loc=(x, 0.034 if fl else 0, z), rot=((0, 1.2, PI / 2 - 0.12) if fl else (0, i * 1.9, 0)))
    for x, z in ((0.44, 0.10), (0.55, -0.04), (0.02, -0.16)): P.lathe([(0, 0.002), (0.034, 0.002), (0.046, 0.088), (0.049, 0.090), (0.045, 0.092), (0.034, 0.014), (0, 0.014)], (x, 0, z), 'y', fo, seg=20); P.cyl((x, 0.014, z), (x, 0.040, z), 0.039, bn, seg=16); P.xform([P.box(-0.10, 0, -0.003, 0.10, 0.004, 0.001, mat('tb_h', 'rough_wood', 0.4, base=(0.45, 0.33, 0.18), rough=0.8), bev=0.001), P.box(-0.10, 0, 0.004, 0.10, 0.004, 0.008, mat('tb_h', None), bev=0.001)], loc=(x + 0.01, 0.092, z), rot=(0, x * 7, 0.05))
    P.model('vintage_electric_kettle', tris=900, loc=(0.28, 0, 0.06), rot=(0, 2.4, 0), scale=(0.95,) * 3); P.lathe([(0, 0.003), (0.050, 0.003), (0.056, 0.022), (0.052, 0.022), (0.046, 0.009), (0, 0.009)], (-0.02, 0, -0.06), 'y', mat('tb_a', None, base=(0.30, 0.31, 0.31), metal=0.8, rough=0.35, grime=0.8), seg=20); [P.cyl((-0.02 + R.uniform(-0.03, 0.03), 0.012, -0.06 + R.uniform(-0.03, 0.03)), (-0.02 + R.uniform(-0.03, 0.03), 0.018, -0.06 + R.uniform(-0.03, 0.03)), 0.004, cw, seg=6) for _ in range(5)]


@prop
def papers():
    """Bundles of newspapers tied up with string, one burst open (0.95 x 0.30 x 0.6)."""
    P = K.prop('papers', tile=240, lods=(0.4, 0.15), seed=80); R = P.R; M = [mat(f'np_{i}', None, base=b, rough=0.95, noisec=0.16, grime=0.45, aod=0.10) for i, b in enumerate(((0.45, 0.435, 0.385), (0.40, 0.385, 0.33), (0.49, 0.475, 0.43)))]; tp = lambda x, z, a, h: mat(f'np_t{h}', None, base=(0.45, 0.435, 0.385), rough=0.95, grime=0.4, decals=[dict(img=decal('dr_news'), at=(x, h * 0.0172, z), n=U, up=(-math.sin(a), 0, -math.cos(a)), w=0.40, h=0.27, a=1, worn=0.03, depth=0.02)]); st = mat('np_s', None, base=(0.46, 0.43, 0.34), rough=0.9)
    for (x, z, a, n) in ((-0.24, -0.05, 0.12, 15), (0.24, 0.06, -0.22, 11)):
        q = [P.box(-0.205 + R.uniform(-0.006, 0.006), i * 0.0172, -0.140 + R.uniform(-0.006, 0.006), 0.205 + R.uniform(-0.006, 0.006), i * 0.0172 + 0.0166, 0.140 + R.uniform(-0.006, 0.006), tp(x, z, a, n) if i == n - 1 else M[i % 3], bev=0.004) for i in range(n)]; h = n * 0.0172; q += [P.tube([(-0.213, -0.001, 0), (0.213, -0.001, 0), (0.210, h + 0.003, 0), (-0.210, h + 0.003, 0)], 0.0028, st, seg=5, closed=True), P.tube([(0, -0.001, -0.148), (0, -0.001, 0.148), (0, h + 0.003, 0.145), (0, h + 0.003, -0.145)], 0.0028, st, seg=5, closed=True)]; P.xform(q, loc=(x, 0, z), rot=(0, a, 0))
    for i in range(5): P.xform([P.grid(lambda u, v, i=i: ((u - 0.5) * 0.40, 0.003 + 0.02 * abs(nz(u * 3, v * 2, i * 3)), (v - 0.5) * 0.27), 6, 4, M[i % 3], face=U, sharp=80)], loc=(R.uniform(-0.35, 0.42), 0.002 * i, R.uniform(0.16, 0.36)), rot=(0, R.uniform(0, 6), 0))


@prop
def srvrack():
    """Open 19-inch rack against a wall: switches, patch panels, servers (drawn: decal dr_rack), hanging cables (0.62 x 2.02 x 0.30, front +z)."""
    P = K.prop('srvrack', tile=512, lods=(0.45, 0.2), seed=81); R = P.R; fr = mat('sr_f', None, base=(0.105, 0.110, 0.115), rough=0.45, metal=0.15, wear=0.5, wearc=(0.30, 0.30, 0.30), grime=0.45)
    un = mat('sr_u', None, base=(0.24, 0.25, 0.255), rough=0.42, metal=0.1, grime=0.35, aod=0.02, decals=[dict(img=decal('dr_rack'), at=(0, 0.10 + 0.9485, 0.276), n=F, w=0.516, h=1.897, a=1, worn=0, rough=0.4, depth=0.05, ncos=0.4)]); cb = [mat(f'sr_c{i}', None, base=c, rough=0.5, grime=0.3) for i, c in enumerate(((0.05, 0.16, 0.45), (0.55, 0.40, 0.05), (0.42, 0.42, 0.41), (0.42, 0.06, 0.04)))]
    for x in (-0.30, 0.26): P.box(x, 0, 0.0, x + 0.04, 2.02, 0.04, fr, bev=0.003); P.box(x, 0, 0.24, x + 0.04, 2.02, 0.28, fr, bev=0.003)
    P.box(-0.30, 1.98, 0, 0.30, 2.02, 0.28, fr, bev=0.003); P.box(-0.31, 0, 0, 0.31, 0.07, 0.29, fr, bev=0.004); P.box(-0.30, 0.05, 0.0, 0.30, 2.0, 0.012, fr, bev=0.001)
    y = 0.10; U1 = 0.0445; ports = []
    for k, t in enumerate(['srv2', 'srv2', 'gap', 'srv1', 'srv1', 'srv1', 'gap', 'ups', 'gap', 'srv2', 'patch', 'sw', 'patch', 'sw', 'gap', 'srv1', 'gap3', 'patch', 'sw', 'gap', 'srv2', 'srv2', 'gap', 'srv1', 'srv1', 'gap', 'patch', 'sw', 'gap3', 'srv1']):
        h = U1 * {'srv2': 2, 'ups': 4, 'gap3': 3}.get(t, 1)
        if t[:3] == 'gap': P.box(-0.258, y, 0.06, 0.258, y + h, 0.10, fr, bev=0); y += h; continue
        P.box(-0.258, y + 0.001, 0.03, 0.258, y + h - 0.0015, 0.276, un, bev=0.0015)
        if t[:3] == 'srv': [P.box(x - 0.006, y + 0.008, 0.276, x + 0.006, y + h - 0.009, 0.292, fr, bev=0.002) for x in (-0.246, 0.246)]
        if t in ('patch', 'sw'): ports += [(-0.2197 + i * 0.01903, y + 0.027, 0.276) for i in range(24) if R.random() < 0.42]
        y += h
    for i, (x, py, z) in enumerate(ports):
        q = R.choice(ports); sag = 0.05 + 0.10 * R.random()
        if i % 3 == 0 or abs(q[1] - py) < 0.001 and abs(q[0] - x) < 0.03: P.tube([(x, py, z), (x, py - 0.012, z + 0.022), (x * 0.5 + math.copysign(0.13, x), py - 0.07 - sag, z + 0.018), (math.copysign(0.272, x), py - 0.25 - sag, z + 0.012)], 0.0034, cb[i % 4], seg=4, bend=0.03, n=2)
        else: P.tube([(x, py, z), (x, py - 0.012, z + 0.024), ((x + q[0]) / 2, min(py, q[1]) - sag, z + 0.032), (q[0], q[1] - 0.012, z + 0.024), (q[0], q[1], z)], 0.0034, cb[i % 4], seg=4, bend=0.03, n=2)


@prop
def stretcher():
    """Folding stretcher leaning on the wall (0.58 x 2.08 x 0.26)."""
    P = K.prop('stretcher', tile=240, lods=(0.4, 0.15), seed=82); c = mat('sc_c', 'rough_linen', 0.2, base=(0.13, 0.145, 0.085), keep=0.6, rough=0.92, nstr=0.8, grime=0.6, aod=0.08); w = mat('sc_w', 'rough_wood', 0.8, base=(0.34, 0.235, 0.125), rough=0.55, wear=0.4); s_ = mat('sc_s', None, base=(0.24, 0.25, 0.24), metal=0.7, rough=0.4, rust=0.25)
    ob = [P.grid(lambda u, v: ((u - 0.5) * 0.52, 0.14 + 1.80 * v, 0.050 - 0.055 * math.sin(u * PI) * (0.4 + 0.6 * math.sin(v * PI)) + 0.006 * nz(u * 4, v * 9)), 10, 16, c, face=F, thick=0.004, sharp=80)]
    for x in (-0.262, 0.262): ob += [P.cyl((x, 0, 0.05), (x, 2.08, 0.05), 0.019, w, seg=12, bev=0.004), P.cyl((x, 0.0, 0.05), (x, 0.10, 0.05), 0.0205, dark(), seg=12), P.cyl((x, 1.98, 0.05), (x, 2.08, 0.05), 0.0205, dark(), seg=12)] + [P.box(x - 0.015, y, 0.0, x + 0.015, y + 0.03, 0.05, s_, bev=0.003) for y in (0.34, 1.68)]
    for y in (0.355, 1.695): ob += [P.cyl((-0.262, y, 0.012), (0.262, y, 0.012), 0.008, s_, seg=8)]
    for x, y in ((-0.262, 0.72), (0.262, 1.10), (-0.262, 1.44)): ob += [P.box(x - 0.028, y, 0.026, x + 0.028, y + 0.05, 0.074, mat('sc_b', 'hessian_230', 0.06, base=(0.10, 0.10, 0.07), rough=0.9), bev=0.006)]
    P.xform(ob, loc=(0, 0.002, 0.170), rot=(-0.093, 0, 0))


@prop
def gunrack():
    """Rifle rack on the wall, emptied (1.30 x 1.15 x 0.26, lower edge at y = 0)."""
    P = K.prop('gunrack', tile=272, lods=(0.4, 0.15), seed=83); w = mat('gr_w', 'plywood', 1.0, base=(0.115, 0.130, 0.070), keep=0.6, rough=0.6, wear=0.8, wearc=(0.30, 0.22, 0.13), wearm=0, edge=0.006, grime=0.5); s_ = mat('gr_s', None, base=(0.20, 0.21, 0.20), metal=0.7, rough=0.4, rust=0.2, grime=0.5); fe = mat('gr_f', 'caban', 0.1, base=(0.10, 0.035, 0.03), rough=0.95)
    lab = mat('gr_l', 'plywood', 1.0, base=(0.115, 0.130, 0.070), keep=0.6, rough=0.6, grime=0.4, decals=[dict(img=decal('dr_gunno'), at=(0, 1.075, 0.016), n=F, w=1.18, h=0.125, a=1, worn=0.05)]); P.box(-0.65, 0.98, 0, 0.65, 1.15, 0.016, lab, bev=0.003); P.box(-0.65, 0, 0, 0.65, 0.98, 0.014, w, bev=0.003)
    P.box(-0.65, 0.02, 0.014, 0.65, 0.05, 0.26, w, bev=0.004); P.box(-0.65, 0.05, 0.225, 0.65, 0.115, 0.255, w, bev=0.004); [P.box(x - 0.012, 0.05, 0.014, x + 0.012, 0.115, 0.255, w, bev=0.003) for x in (-0.638, -0.32, 0, 0.32, 0.638)]
    for i in range(9): x = -0.60 + i * 0.15; P.box(x - 0.042, 0.70, 0.014, x + 0.042, 0.745, 0.150, w, bev=0.006); P.box(x - 0.044, 0.746, 0.040, x + 0.044, 0.750, 0.146, fe, bev=0.001)
    P.box(-0.65, 0.700, 0.014, 0.65, 0.745, 0.055, w, bev=0.004); P.tube([(-0.62, 0.78, 0.13), (-0.2, 0.74 - 0.16, 0.19), (0.25, 0.72 - 0.22, 0.19), (0.60, 0.30, 0.10), (0.62, 0.12, 0.06)], 0.006, s_, seg=6, bend=0.2, n=6); P.box(0.60, 0.07, 0.03, 0.645, 0.125, 0.055, mat('gr_b', None, base=(0.40, 0.29, 0.08), metal=0.9, rough=0.3), bev=0.005)


if __name__ == '__main__': K.run(SET, ARGS)
