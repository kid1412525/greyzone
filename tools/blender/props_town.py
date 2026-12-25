"""Old town and harbour: market stall, arcade cabinet, hotel bed, street furniture, graves, station seats, fishing boats, quay gear -> public/models/props/town.glb.
    blender -b --factory-startup --python tools/blender/props_town.py -- [preview] [name…|all]
Three space: y up, front +z, y = 0 on the floor. Sizes in the doc strings are the boxes the maps collide with."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('town', size=2048)
F, B, U = (0, 0, 1), (0, 0, -1), (0, 1, 0)
SET = {}


def prop(fn): SET[fn.__name__] = fn; return fn


def steel(n, c, **k): return mat('tw_' + n, None, base=c, **{**dict(rough=0.46, rvar=0.15, wear=0.5, wearc=(0.24, 0.21, 0.18), wearm=0.4, wearr=0.6, edge=0.004, grime=0.55, aod=0.10, streak=0.25, rust=0.25, rustsc=7, noisec=0.09), **k})
def galv(): return mat('tw_galv', None, base=(0.36, 0.37, 0.37), metal=0.75, rough=0.45, grime=0.5, rust=0.25, rustsc=9, streak=0.2)
def dark(): return mat('tw_dark', None, base=(0.030, 0.031, 0.033), rough=0.6, grime=0.5, wear=0.4, wearc=(0.10, 0.10, 0.10), wearm=0)
def wood(): return mat('tw_wood', 'weathered_planks', 1.0, base=(0.23, 0.185, 0.135), keep=0.75, rough=0.85, grime=0.55, ground=0.4, groundh=0.3)
def glass(): return mat('tw_glass', None, base=(0.035, 0.045, 0.045), rough=0.10, grime=0.55, streak=0.3, noisec=0.05)
def frp(n, c, **k): return mat('tw_' + n, None, base=c, **{**dict(rough=0.38, rvar=0.2, grime=0.65, streak=0.55, noisec=0.10, aod=0.2, rust=0.10, rustsc=5, wear=0.3, wearc=(0.30, 0.30, 0.27), wearm=0, edge=0.012, ground=0.7, groundc=(0.10, 0.105, 0.075), groundh=0.35), **k})
def stone(n, c, **k): return mat('tw_' + n, 'concrete_wall_006', 1.2, base=c, **{**dict(keep=0.7, rough=0.85, grime=0.6, streak=0.45, ground=0.6, groundc=(0.09, 0.11, 0.06), groundh=0.4, bump=0.0008, bumpsc=70, noisec=0.16), **k})


# ---------------------------------------------------------------- market, arcade, hotel
@prop
def stall():
    """Market stall: trestle counter with a planked front, sagging striped canvas on four poles (4.4 x 2.55 x 2.2; counter 4.0 x 0.95 x 1.6)."""
    P = K.prop('stall', tile=576, lods=(0.4, 0.12), seed=1); w = wood(); g = galv(); R = random.Random(4)
    for s in (-1, 1):
        for i in range(5): y = 0.10 + i * 0.165; P.box(-1.98, y, s * 0.78 - 0.011, 1.98, y + 0.155 + R.uniform(-0.004, 0.004), s * 0.78 + 0.011, w, bev=0.004, grain='x', rot=(R.uniform(-0.01, 0.01), 0, R.uniform(-0.003, 0.003)))
        for i in range(4): y = 0.10 + i * 0.205; P.box(s * 1.97 - 0.011, y, -0.76, s * 1.97 + 0.011, y + 0.195, 0.76, w, bev=0.004, grain='z')
    for x in (-1.9, -0.65, 0.65, 1.9):
        for z in (-0.72, 0.72): P.box(x - 0.04, 0, z - 0.04, x + 0.04, 0.91, z + 0.04, w, bev=0.004, grain='y')
    for i in range(8): z = -0.79 + i * 0.1985; P.box(-2.0, 0.912, z, 2.0, 0.945, z + 0.19, w, bev=0.005, grain='x')
    P.box(-2.0, 0.945, 0.775, 2.0, 0.99, 0.80, w, bev=0.004, grain='x')
    for x in (-2.1, 2.1):
        for z in (-1, 1): P.cyl((x, 0.0, z), (x, 2.36 if z > 0 else 2.50, z), 0.022, g, seg=10); P.box(x - 0.07, 0, z - 0.07, x + 0.07, 0.012, z + 0.07, g, bev=0.002)
        P.tube([(x, 2.36, 1), (x, 2.50, -1)], 0.018, g, seg=8)
    for z, y in ((1, 2.36), (-1, 2.50), (0, 2.43)): P.tube([(-2.1, y, z), (2.1, y, z)], 0.018, g, seg=8)
    c0, c1 = (mat('tw_cv' + n, 'rough_linen', 0.35, base=c, keep=0.6, rough=0.95, grime=0.75, streak=0.5, noisec=0.18, aod=0.1) for n, c in (('a', (0.44, 0.40, 0.31)), ('b', (0.085, 0.17, 0.115))))
    n = 11
    for k in range(n):
        a, b = -2.2 + 4.4 * k / n, -2.2 + 4.4 * (k + 1) / n
        def sheet(u, v, a=a, b=b):
            x = a + (b - a) * u; t = v * 1.24; z = 1.1 - 2.2 * max(0, v * 1.12 - 0.12) if v > 0.107 else 1.1 + 0.02 * (1 - v / 0.107)
            sag = 0.075 * (1 - (x / 2.2) ** 2) * math.sin(PI * (z + 1.1) / 2.2) if v > 0.107 else 0
            y = 2.385 + 0.07 * (1 - (z + 0.0)) - sag + 0.008 * math.sin(x * 7 + z * 4)
            if v <= 0.107: y -= (0.107 - v) / 0.107 * (0.20 + 0.03 * math.cos((x + 2.2) * PI * 2 / (4.4 / n * 1)))
            return (x, y, z)
        P.grid(sheet, 3, 14, c0 if k % 2 else c1, sharp=70, thick=0.004, face=U)


@prop
def producebox():
    """Shallow sales crate with what is left of the goods (0.60 x 0.22 x 0.45)."""
    P = K.prop('producebox', tile=224, lods=(0.35, 0.1), seed=2); w = mat('tw_ply', 'wood_planks_grey', 0.9, base=(0.33, 0.26, 0.17), keep=0.6, rough=0.85, grime=0.6); R = random.Random(8)
    for s in (-1, 1): [P.box(-0.30, 0.012 + i * 0.075, s * 0.215 - 0.005, 0.30, 0.075 + i * 0.075, s * 0.215 + 0.005, w, bev=0.002, grain='x') for i in range(2)]; [P.box(s * 0.292 - 0.006, 0.01, -0.21, s * 0.292 + 0.006, 0.17, 0.21, w, bev=0.002, grain='z')]
    [P.box(-0.29, 0.005, -0.205 + i * 0.105, 0.29, 0.012, -0.11 + i * 0.105, w, bev=0.001, grain='x') for i in range(4)]
    ms = [mat('tw_fr%d' % i, None, base=c, rough=0.8, noisec=0.25, grime=0.7, bump=0.004, bumpsc=22) for i, c in enumerate(((0.13, 0.075, 0.035), (0.20, 0.105, 0.030), (0.075, 0.070, 0.035)))]
    for i in range(26): r = R.uniform(0.028, 0.046); x, z = R.uniform(-0.24, 0.24), R.uniform(-0.16, 0.16); P.lathe([(0, -r * 0.7), (r * 0.7, -r * 0.55), (r, 0), (r * 0.75, r * 0.45), (r * 0.2, r * 0.52), (0, r * 0.38)], (x, 0.02 + r * 0.7 + R.uniform(0, 0.055), z), 'y', ms[i % 3], seg=9)


@prop
def arccab():
    """Upright arcade cabinet, dead (0.90 x 1.80 x 1.05, screen +z)."""
    P = K.prop('arccab', tile=384, lods=(0.4, 0.12), seed=3); s = steel('cab', (0.40, 0.40, 0.42), rough=0.4, rust=0.05, tint=True, dent=0.002); k = dark(); g = glass()
    prof = [(-0.45, 0), (0.42, 0), (0.42, 0.72), (0.58, 0.80), (0.58, 0.90), (0.20, 0.99), (0.06, 1.52), (0.34, 1.58), (0.34, 1.80), (-0.45, 1.80)]
    for x in (-0.45, 0.415): P.prism(prof, 'x', x, x + 0.035, s, bev=0.006)
    P.box(-0.42, 0.02, -0.44, 0.42, 1.78, 0.03, k, bev=0.004); P.box(-0.415, 0.04, 0.02, 0.415, 0.74, 0.40, s, bev=0.006); P.box(-0.12, 0.18, 0.395, 0.12, 0.52, 0.408, k, bev=0.004); [P.box(x - 0.012, 0.42, 0.405, x + 0.012, 0.47, 0.414, galv(), bev=0.002) for x in (-0.05, 0.05)]
    P.box(-0.415, 0.86, 0.17, 0.415, 0.895, 0.57, k, bev=0.006, rot=(0.22, 0, 0)); P.box(-0.415, 0.76, 0.40, 0.415, 0.86, 0.56, s, bev=0.01)
    P.xform([P.box(-0.415, -0.27, -0.015, 0.415, 0.27, 0.0, k, bev=0.004), P.box(-0.31, -0.215, -0.004, 0.31, 0.225, 0.006, g, bev=0.012, seg=3)], loc=(0, 1.26, 0.125), rot=(-0.25, 0, 0))
    P.box(-0.415, 1.60, 0.10, 0.415, 1.78, 0.325, mat('tw_marq', None, base=(0.34, 0.07, 0.055), rough=0.3, grime=0.6, noisec=0.3), bev=0.006)
    P.cyl((-0.20, 0.90, 0.40), (-0.20, 0.965, 0.39), 0.007, galv(), seg=8); P.lathe([(0, 0), (0.014, 0.004), (0.019, 0.02), (0.014, 0.034), (0, 0.038)], (-0.20, 0.958, 0.39), 'y', mat('tw_red', None, base=(0.36, 0.025, 0.02), rough=0.3, grime=0.35), seg=14)
    for i in range(6): P.cyl((0.02 + (i % 3) * 0.075, 0.888 + (0.012 if i > 2 else 0), 0.44 - (i // 3) * 0.075), (0.02 + (i % 3) * 0.075, 0.912 + (0.012 if i > 2 else 0), 0.435 - (i // 3) * 0.075), 0.015, mat('tw_bt%d' % (i % 3), None, base=((0.32, 0.27, 0.05), (0.05, 0.14, 0.30), (0.36, 0.36, 0.34))[i % 3], rough=0.35, grime=0.4), seg=12)


@prop
def bed():
    """Double bed with a pushed-back quilt, two pillows at -z (1.10 x 0.98 x 2.05)."""
    P = K.prop('bed', tile=384, lods=(0.4, 0.12), seed=4); w = mat('tw_bw', 'wood_planks_grey', 0.9, base=(0.135, 0.075, 0.042), keep=0.5, rough=0.45, grime=0.5); l = mat('tw_lin', 'rough_linen', 0.3, base=(0.47, 0.44, 0.37), keep=0.5, rough=0.95, grime=0.6, noisec=0.2); q = mat('tw_quilt', 'rough_linen', 0.2, base=(0.21, 0.085, 0.070), keep=0.6, rough=0.95, grime=0.6, noisec=0.2)
    P.box(-0.55, 0, -1.02, 0.55, 0.98, -0.97, w, bev=0.01, grain='x'); P.box(-0.53, 0.10, -0.98, 0.53, 0.28, 1.0, w, bev=0.008, grain='z'); [P.box(x - 0.035, 0, z - 0.035, x + 0.035, 0.12, z + 0.035, w, bev=0.004) for x in (-0.48, 0.48) for z in (-0.88, 0.92)]; P.box(-0.52, 0.27, -0.96, 0.52, 0.47, 0.99, l, bev=0.045, seg=4)
    for x, r in ((-0.255, 0.10), (0.245, -0.22)):
        def pil(u, v, x=x, r=r): a, b = u * 2 - 1, v * 2 - 1; h = 0.075 * (max(0, 1 - a ** 4) * max(0, 1 - b ** 4)) ** 0.5; px, pz = a * 0.225, b * 0.15; return (x + px * math.cos(r) + pz * math.sin(r), 0.475 + h * 1.7 + 0.006 * math.sin(a * 9 + b * 5), -0.76 - px * math.sin(r) + pz * math.cos(r))
        P.grid(pil, 12, 9, l, sharp=80, face=U)
    def qu(u, v):
        x = (u - 0.5) * 1.30; z = 0.02 + v * 1.03 + 0.16 * math.sin(u * 3.4); d = max(0, abs(x) - 0.52); e = max(0, z - 0.98)
        return (math.copysign(min(abs(x), 0.535 + 0.02 * math.sin(z * 9)), x), 0.485 + 0.018 * math.sin(x * 11 + z * 7) + 0.045 * math.exp(-((v - 0.05) / 0.07) ** 2) - d * 1.9 - e * 0.5, min(z, 1.015))
    P.grid(qu, 24, 18, q, sharp=75, thick=0.018, face=U)


# ---------------------------------------------------------------- street
@prop
def guardrail():
    """W-beam guard rail, 2.0 m module along x with its post in the middle (2.0 x 0.82 x 0.16)."""
    P = K.prop('guardrail', tile=256, lods=(0.4, 0.15), seed=5); w = steel('gr', (0.47, 0.47, 0.44), rust=0.42, streak=0.5, ground=0.5, groundh=0.3)
    pr = [(0.030, 0.82), (0.066, 0.80), (0.070, 0.765), (0.022, 0.715), (0.022, 0.655), (0.070, 0.605), (0.066, 0.57), (0.030, 0.55)]; P.prism(pr + [(z - 0.005, y) for z, y in reversed(pr)], 'x', -1.0, 1.0, w, bev=0.0015)
    P.cyl((0, -0.02, -0.03), (0, 0.80, -0.03), 0.057, w, seg=14); P.lathe([(0.057, 0), (0.05, 0.02), (0, 0.028)], (0, 0.80, -0.03), 'y', w, seg=14); P.box(-0.05, 0.64, -0.02, 0.05, 0.73, 0.03, w, bev=0.004); [P.lathe([(0.013, 0), (0.010, 0.010), (0, 0.012)], (x, 0.685, 0.024), 'z', galv(), seg=8) for x in (-0.94, 0, 0.94)]
    P.box(-0.05, 0.40, 0.022, 0.05, 0.50, 0.030, mat('tw_refl', None, base=(0.45, 0.20, 0.03), rough=0.25, grime=0.5), bev=0.01)


@prop
def phonebooth():
    """Telephone box, door side +z (1.04 x 2.36 x 1.04)."""
    P = K.prop('phonebooth', tile=512, lods=(0.4, 0.12), seed=6); g = steel('pb', (0.25, 0.30, 0.27), metal=0.5, rust=0.15); t = steel('pbt', (0.065, 0.16, 0.125)); gl = glass(); k = dark()
    P.box(-0.50, 0, -0.50, 0.50, 0.06, 0.50, stone('pbs', (0.33, 0.33, 0.31)), bev=0.008); P.box(-0.52, 2.18, -0.52, 0.52, 2.36, 0.52, t, bev=0.03, seg=3); P.box(-0.44, 2.14, -0.44, 0.44, 2.18, 0.44, mat('tw_dif', None, base=(0.44, 0.44, 0.38), rough=0.5, grime=0.7), bev=0.005)
    for x in (-1, 1):
        for z in (-1, 1): P.box(x * 0.47 - 0.03, 0.05, z * 0.47 - 0.03, x * 0.47 + 0.03, 2.19, z * 0.47 + 0.03, g, bev=0.008)
        [P.box(x * 0.47 - 0.018, y, -0.45, x * 0.47 + 0.018, y + 0.05, 0.45, g, bev=0.004) for y in (0.16, 0.98, 2.09)]
    for z in (-0.47, 0.47): [P.box(-0.45, y, z - 0.018, 0.45, y + 0.05, z + 0.018, g, bev=0.004) for y in (0.16, 0.98, 2.09)]
    P.box(0.30, 0.95, 0.485, 0.33, 1.25, 0.52, galv(), bev=0.006)
    P.box(-0.24, 0.92, -0.43, 0.24, 0.95, -0.10, galv(), bev=0.004); P.box(-0.15, 0.95, -0.42, 0.17, 1.42, -0.20, mat('tw_ph', None, base=(0.10, 0.30, 0.16), rough=0.35, grime=0.5, wear=0.4, wearc=(0.3, 0.3, 0.27), wearm=0), bev=0.018, seg=3); P.box(-0.02, 1.27, -0.202, 0.14, 1.36, -0.194, gl, bev=0.003); [P.box(0.0 + i * 0.045, 1.08 + j * 0.042, -0.202, 0.033 + i * 0.045, 1.11 + j * 0.042, -0.190, galv(), bev=0.003) for i in range(3) for j in range(4)]
    P.tube([(-0.20, 1.40, -0.26), (-0.225, 1.38, -0.22), (-0.225, 1.14, -0.22), (-0.20, 1.12, -0.26)], 0.021, k, seg=10, bend=0.03); P.tube([(-0.21, 1.12, -0.26), (-0.23, 0.80, -0.20), (-0.10, 0.72, -0.20), (-0.02, 0.97, -0.25)], 0.007, galv(), seg=6, bend=0.10)
    P.box(-0.20, 0.52, -0.42, 0.20, 0.555, -0.14, galv(), bev=0.003); P.box(-0.18, 0.555, -0.40, 0.17, 0.605, -0.17, mat('tw_book', None, base=(0.40, 0.33, 0.12), rough=0.9, grime=0.6, noisec=0.2), bev=0.006, rot=(0, 0.1, 0))


@prop
def mailbox():
    """Pillar box on a post (0.54 x 1.37 x 0.46)."""
    P = K.prop('mailbox', tile=256, lods=(0.4, 0.12), seed=7); r = steel('mb', (0.40, 0.045, 0.028), rust=0.2, streak=0.35); d = dark(); P.box(-0.09, 0, -0.09, 0.09, 0.70, 0.09, r, bev=0.012); P.box(-0.16, 0, -0.16, 0.16, 0.035, 0.16, d, bev=0.005); P.box(-0.25, 0.68, -0.21, 0.25, 1.32, 0.21, r, bev=0.03, seg=4); P.box(-0.27, 1.305, -0.23, 0.27, 1.37, 0.23, r, bev=0.022, seg=3)
    [P.box(x - 0.10, 1.175, 0.20, x + 0.10, 1.225, 0.216, d, bev=0.004) for x in (-0.12, 0.12)]; P.box(-0.235, 1.235, 0.205, 0.235, 1.25, 0.245, r, bev=0.004); P.box(-0.20, 0.74, 0.208, 0.20, 1.08, 0.218, r, bev=0.006); P.box(-0.10, 0.90, 0.217, 0.10, 1.04, 0.221, mat('tw_mbl', None, base=(0.52, 0.51, 0.46), rough=0.5, grime=0.6), bev=0.002); P.cyl((0.15, 0.86, 0.215), (0.15, 0.86, 0.226), 0.012, galv(), seg=10)


@prop
def grave():
    """Family grave: two plinths, polished post, vases and incense stand; front +z (0.92 x 1.55 x 0.90)."""
    P = K.prop('grave', tile=256, lods=(0.4, 0.12), seed=8); s = stone('gv', (0.235, 0.24, 0.235), keep=0.45, rough=0.6); t = stone('gvb', (0.31, 0.31, 0.29)); d = mat('tw_ins', None, base=(0.07, 0.072, 0.07), rough=0.9, grime=0.6); P.box(-0.45, 0, -0.35, 0.45, 0.17, 0.42, t, bev=0.012); P.box(-0.33, 0.17, -0.25, 0.33, 0.38, 0.25, s, bev=0.012); P.box(-0.25, 0.38, -0.20, 0.25, 0.56, 0.20, s, bev=0.010); P.box(-0.155, 0.56, -0.155, 0.155, 1.42, 0.155, s, bev=0.010); P.box(-0.155, 1.40, -0.155, 0.155, 1.50, 0.155, s, bev=0.05, seg=4, taper=(0.72, 0.72))
    R = random.Random(3); [P.box(-0.05 + R.uniform(-0.012, 0.0), 1.24 - i * 0.135 + j * 0.035, 0.1545, 0.05 + R.uniform(-0.03, 0.01), 1.252 - i * 0.135 + j * 0.035, 0.1565, d, bev=0) for i in range(4) for j in range(3)]; [P.box(x - 0.006, 0.74 + i * 0.135, 0.1545, x + 0.006, 0.84 + i * 0.135, 0.1565, d, bev=0) for i in range(4) for x in (-0.03, 0.028)]
    [P.lathe([(0, 0), (0.04, 0), (0.034, 0.06), (0.036, 0.15), (0.045, 0.17), (0.032, 0.17), (0.028, 0.1), (0, 0.09)], (x, 0.17, 0.33), 'y', s, seg=12) for x in (-0.24, 0.24)]; P.box(-0.10, 0.17, 0.26, 0.10, 0.29, 0.38, s, bev=0.008)
    st = mat('tw_stk', None, base=(0.13, 0.115, 0.05), rough=0.95, noisec=0.3); [P.tube([(x, 0.30, 0.33), (x + R.uniform(-0.05, 0.05), 0.42, 0.33 + R.uniform(-0.03, 0.03)), (x + R.uniform(-0.12, 0.12), 0.47 + R.uniform(-0.08, 0.04), 0.33 + R.uniform(-0.06, 0.08))], 0.004, st, seg=5) for x in (-0.24, 0.24) for _ in range(4)]


@prop
def signal():
    """Horizontal three-lamp traffic signal, faces +z, centre at the origin (1.25 x 0.42 x 0.40)."""
    P = K.prop('signal', tile=256, lods=(0.4, 0.12), seed=9); s = steel('sg', (0.30, 0.32, 0.31), rust=0.2, streak=0.4); P.box(-0.60, -0.19, -0.13, 0.60, 0.19, 0.03, s, bev=0.05, seg=4); P.box(-0.02, 0.17, -0.09, 0.02, 0.30, -0.03, galv(), bev=0.004)
    for x, c in ((-0.375, (0.03, 0.20, 0.16)), (0, (0.30, 0.19, 0.02)), (0.375, (0.26, 0.022, 0.018))):
        P.lathe([(0, 0.052), (0.08, 0.046), (0.145, 0.026), (0.155, 0.026)], (x, 0, 0), 'z', mat('tw_sl%.2f' % x, None, base=c, rough=0.2, grime=0.55, bump=0.003, bumpsc=40), seg=26, cap=False); P.lathe([(0.155, 0.02), (0.168, 0.02), (0.168, 0.045), (0.155, 0.045)], (x, 0, 0), 'z', dark(), seg=26, cap=False)
        P.grid(lambda u, v, x=x: (x + 0.165 * math.cos(PI * (1.12 - 1.24 * u)), 0.165 * math.sin(PI * (1.12 - 1.24 * u)), 0.03 + v * (0.235 - 0.10 * abs(2 * u - 1) ** 1.6)), 20, 2, s, sharp=80, thick=0.004)


@prop
def stnseat():
    """Two moulded station seats on a beam (1.12 x 0.88 x 0.52), back at -z."""
    P = K.prop('stnseat', tile=256, lods=(0.4, 0.12), seed=10); c = steel('sts', (0.44, 0.44, 0.42), rust=0.0, wear=0.4, wearc=(0.30, 0.29, 0.26), wearm=0, tint=True, dent=0.0); g = galv(); k = dark()
    sec = [(0.25, 0.425), (0.235, 0.45), (0.10, 0.430), (-0.06, 0.425), (-0.15, 0.450), (-0.19, 0.54), (-0.215, 0.70), (-0.235, 0.86)]
    for x in (-0.28, 0.28):
        def sh(u, v, x=x): i = min(int(v * 7), 6); f = v * 7 - i; z = sec[i][0] + (sec[i + 1][0] - sec[i][0]) * f; y = sec[i][1] + (sec[i + 1][1] - sec[i][1]) * f; a = u * 2 - 1; e = abs(a) ** 4; return (x + a * 0.245 * (1 - 0.10 * max(0, v * 7 - 5.5) / 1.5), y + 0.028 * e * (1 - v), z + 0.030 * e * v)
        P.grid(sh, 12, 21, c, sharp=75, thick=0.007, face=U)
    P.box(-0.56, 0.33, -0.09, 0.56, 0.385, -0.03, g, bev=0.004); [P.box(x - 0.02, 0.38, -0.16, x + 0.02, 0.43, 0.12, k, bev=0.004) for x in (-0.28, 0.28)]; P.box(-0.025, 0.02, -0.085, 0.025, 0.34, -0.035, g, bev=0.004); P.box(-0.05, 0, -0.24, 0.05, 0.02, 0.18, g, bev=0.004)


# ---------------------------------------------------------------- harbour
def hull(P, L, W, H, m, stripe, inner, seed):
    """Open FRP boat: bow +z, keel on y = 0. L x W x H. Returns the sheer height and half width at t (0 stern … 1 bow)."""
    def hw(t): return W / 2 * (0.90 + 0.10 * math.sin(min(1, t / 0.45) * PI / 2)) * (1 if t < 0.5 else (max(0.0, 1 - ((t - 0.5) / 0.5) ** 2.3)) ** 0.75)
    def sheer(t): return H * (0.80 + 0.03 * (1 - t) + 0.20 * max(0, t - 0.35) ** 1.6 / 0.65 ** 1.6)
    def keel(t): return 0.0 if t < 0.72 else H * 0.62 * ((t - 0.72) / 0.28) ** 2.2
    def zz(t, h): return -L / 2 + L * t - (1 - h) * 0.10 * L * max(0, t - 0.75) / 0.25 * 1.0
    def sec(t, a, off=0.0):                                           # a: 0 sheer … 1 keel
        w0, s, k = max(0.012, hw(t) - off), sheer(t), keel(t) + off; ch = 0.62
        if a < ch: f = a / ch; x = w0 * (1 - 0.20 * f ** 2); y = s + (k + 0.30 * (s - k) - s) * f
        else: f = (a - ch) / (1 - ch); x = w0 * 0.80 * (1 - f); y = k + 0.30 * (s - k) * (1 - f) ** 1.25
        return x, y
    def shell(u, v, off=0.0):
        a = abs(v * 2 - 1); sg = -1 if v < 0.5 else 1; t = u * (0.985 if off else 1); x, y = sec(t, 1 - a, off); return (sg * x, y, zz(t, (y - keel(t)) / max(0.05, sheer(t) - keel(t))) + (0.03 if off else 0))
    P.grid(shell, 40, 26, m, sharp=50, face=(0, -1, 0)); fl = 0.34 * H
    P.grid(lambda u, v: shell(u, v, 0.045), 36, 24, inner, sharp=50, face=U)
    P.grid(lambda u, v: ((v * 2 - 1) * sec(0, 0)[0] * (0.80 + 0.2 * u), keel(0) + (sheer(0) * 0.97) * u if u > 0.3 else 0.30 * sheer(0) * (u / 0.3) ** 0.8 * 1.0 + (0 if abs(v * 2 - 1) > 0.05 else 0), -L / 2 + 0.005), 6, 8, m, face=B, thick=0.03)
    for s in (-1, 1):
        pts = [(s * (hw(t) + 0.004), sheer(t) + 0.004, zz(t, 1)) for t in [i / 22 for i in range(22)] + [0.985]]; P.tube(pts, 0.030, stripe, seg=8); pts2 = [(s * (sec(t, 0.30)[0] + 0.004), sec(t, 0.30)[1], zz(t, 0.8)) for t in [i / 20 for i in range(20)]]; P.tube(pts2, 0.022, stripe, seg=6)
    P.grid(lambda u, v: ((v * 2 - 1) * max(0.0, sec(0.03 + 0.80 * u, 0.70, 0.05)[0]) * 0.98, fl + 0.02 * u, zz(0.03 + 0.80 * u, 0.4)), 14, 4, inner, face=U)
    return hw, sheer, zz, fl


def boat_parts(P, cabin):
    L, W, H = (7.0, 2.24, 1.10); m = frp('hull', (0.46, 0.46, 0.43)); bl = frp('stripe', (0.045, 0.105, 0.20), streak=0.2); inn = frp('inner', (0.27, 0.36, 0.36), grime=0.9, ground=0.9, groundh=0.6); w = wood(); k = dark(); g = galv(); hw, sheer, zz, fl = hull(P, L, W, H, m, bl, inn, 1)
    for t in (0.20, 0.42, 0.62): x = hw(t) - 0.05; z = zz(t, 1); P.box(-x, sheer(t) - 0.17, z - 0.14, x, sheer(t) - 0.12, z + 0.14, m if t != 0.42 else w, bev=0.012, grain='x')
    P.grid(lambda u, v: ((v * 2 - 1) * max(0.0, hw(0.80 + 0.185 * u) - 0.03), sheer(0.80 + 0.185 * u) - 0.02 + 0.03 * (1 - (v * 2 - 1) ** 2), zz(0.80 + 0.185 * u, 1)), 8, 6, m, face=U, thick=0.02)
    P.cyl((0, sheer(0.9), zz(0.90, 1)), (0, sheer(0.9) + 0.22, zz(0.90, 1)), 0.035, g, seg=12); P.cyl((-0.11, sheer(0.9) + 0.15, zz(0.90, 1)), (0.11, sheer(0.9) + 0.15, zz(0.90, 1)), 0.016, g, seg=8)
    P.box(-0.20, 0.62, -3.66, 0.20, 0.98, -3.46, k, bev=0.02); P.box(-0.16, 0.86, -3.86, 0.16, 1.30, -3.50, mat('tw_ob', None, base=(0.10, 0.11, 0.12), rough=0.35, grime=0.6, streak=0.4, wear=0.4, wearc=(0.35, 0.35, 0.34), wearm=0), bev=0.06, seg=4); P.box(-0.05, 0.12, -3.78, 0.05, 0.88, -3.58, k, bev=0.02)
    rp = mat('tw_rope', 'hessian_230', 0.08, base=(0.20, 0.18, 0.12), keep=0.6, rough=1.0, grime=0.5); P.tube([(0.30 * math.cos(a * 1.0) * (1 - i * 0.004), fl + 0.03 + 0.012 * (i // 12), 1.35 + 0.24 * math.sin(a)) for i, a in enumerate([j * PI / 6 for j in range(44)])], 0.014, rp, seg=6)
    if not cabin: return
    c = frp('cab', (0.49, 0.48, 0.44)); y0, y1 = fl, 2.42; z0, z1 = -1.75, -0.25
    for s in (-1, 1): P.box(s * 0.74 - 0.025, y0, z0, s * 0.74 + 0.025, 1.52, z1, c, bev=0.01); P.box(s * 0.74 - 0.025, 2.16, z0, s * 0.74 + 0.025, y1, z1, c, bev=0.008); [P.box(s * 0.74 - 0.025, 1.5, z - 0.05, s * 0.74 + 0.025, 2.18, z + 0.05, c, bev=0.006) for z in (z0 + 0.05, -1.0, z1 - 0.05)]; P.box(s * 0.74 - 0.006, 1.5, z0 + 0.05, s * 0.74 + 0.006, 2.18, z1 - 0.05, glass(), bev=0)
    P.box(-0.75, y0, z1 - 0.05, 0.75, 1.52, z1, c, bev=0.01); P.box(-0.75, 2.16, z1 - 0.05, 0.75, y1, z1, c, bev=0.008); [P.box(x - 0.04, 1.5, z1 - 0.05, x + 0.04, 2.18, z1, c, bev=0.006) for x in (-0.71, 0, 0.71)]; P.box(-0.7, 1.5, z1 - 0.03, 0.7, 2.18, z1 - 0.02, glass(), bev=0); P.box(-0.75, y0, z0, -0.32, y1, z0 + 0.04, c, bev=0.006); P.box(0.32, y0, z0, 0.75, y1, z0 + 0.04, c, bev=0.006); P.box(-0.33, 2.2, z0, 0.33, y1, z0 + 0.04, c, bev=0.006)
    P.box(-0.84, y1, z0 - 0.12, 0.84, y1 + 0.07, z1 + 0.14, c, bev=0.03, seg=3); P.box(-0.6, 1.10, z1 - 0.40, 0.6, 1.40, z1 - 0.05, c, bev=0.02); P.cyl((0, 2.45, -1.2), (0, 4.0, -1.2), 0.028, g, seg=10); P.tube([(-0.45, 3.35, -1.2), (0.45, 3.35, -1.2)], 0.014, g, seg=6); P.tube([(0, 3.95, -1.2), (0, 1.55, 2.9)], 0.006, k, seg=5); P.lathe([(0, 0), (0.05, 0), (0.05, 0.10), (0.03, 0.13), (0, 0.13)], (0, 4.0, -1.2), 'y', glass(), seg=12); [P.lathe([(0, 0), (0.10, 0.01), (0.11, 0.05), (0, 0.06)], (x, 3.35, -1.17), 'z', galv(), seg=14) for x in (-0.42, 0.42)]
    ty = mat('tw_tyre', None, base=(0.030, 0.030, 0.030), rough=0.9, grime=0.7, bump=0.004, bumpsc=26)
    for s in (-1, 1): [P.lathe([(0.17, -0.07), (0.27, -0.08), (0.30, 0), (0.27, 0.08), (0.17, 0.07), (0.17, -0.07)], (s * (hw(t) + 0.06), sheer(t) - 0.38, zz(t, 1)), 'x', ty, seg=18, cap=False) for t in (0.18, 0.46)]


@prop
def boat(): """Outboard fishing boat, bow +z (2.24 x 1.3 x 7.0)."""; boat_parts(K.prop('boat', density=1, tile=768, lods=(0.4, 0.12), seed=11), False)
@prop
def boat_cabin(): """The same with a wheelhouse and mast (2.24 x 4.1 x 7.0)."""; boat_parts(K.prop('boat_cabin', density=1, tile=896, lods=(0.4, 0.12), seed=12), True)


@prop
def fishbox():
    """Expanded-polystyrene fish box with a lid (0.90 x 0.26 x 0.55)."""
    P = K.prop('fishbox', tile=192, lods=(0.4,), seed=13); e = mat('tw_eps', None, base=(0.56, 0.57, 0.55), rough=0.85, noisec=0.09, grime=0.55, bump=0.0016, bumpsc=130, wear=0.3, wearc=(0.60, 0.60, 0.58), wearm=0, dent=0.004, ground=0.3, groundh=0.1); P.box(-0.44, 0, -0.265, 0.44, 0.205, 0.265, e, bev=0.018, seg=3, taper=(1.02, 1.03)); P.box(-0.45, 0.205, -0.275, 0.45, 0.26, 0.275, e, bev=0.014, seg=3); P.box(-0.40, 0.258, -0.225, 0.40, 0.266, 0.225, e, bev=0.004)
    P.box(-0.05, -0.001, -0.279, -0.005, 0.268, 0.279, mat('tw_tape', None, base=(0.32, 0.24, 0.12), rough=0.3, grime=0.5), bev=0)


@prop
def mooring():
    """Cast-iron mooring bollard, leaning head (0.62 x 0.62 x 0.62)."""
    P = K.prop('mooring', tile=192, lods=(0.4, 0.15), seed=14); i = mat('tw_iron', 'rusty_metal_04', 0.6, base=(0.085, 0.070, 0.060), keep=0.7, rough=0.75, metal=0.3, grime=0.5, wear=0.6, wearc=(0.20, 0.19, 0.18)); P.lathe([(0, 0), (0.30, 0), (0.30, 0.045), (0.24, 0.07), (0.165, 0.14), (0.15, 0.30), (0.165, 0.42), (0.27, 0.50), (0.285, 0.56), (0.24, 0.62), (0, 0.645)], (0, 0, 0), 'y', i, seg=28); [P.lathe([(0.028, 0), (0.026, 0.025), (0, 0.028)], (0.255 * math.cos(a), 0.045, 0.255 * math.sin(a)), 'y', i, seg=6) for a in (0.4, 1.97, 3.54, 5.11)]
    rp = mat('tw_rope', 'hessian_230', 0.08, base=(0.20, 0.18, 0.12), keep=0.6, rough=1.0, grime=0.5); P.tube([((0.19 + 0.012 * math.sin(a * 3)) * math.cos(a), 0.17 + a * 0.0105, (0.19 + 0.012 * math.cos(a * 2)) * math.sin(a)) for a in [j * PI / 8 for j in range(40)]], 0.021, rp, seg=7)


@prop
def netheap():
    """Heap of trawl net with floats and a rope (2.2 x 0.75 x 1.6)."""
    P = K.prop('netheap', tile=448, lods=(0.35, 0.1), seed=15); n = mat('tw_net', 'hessian_230', 0.22, base=(0.040, 0.105, 0.085), keep=0.9, rough=0.95, grime=0.6, noisec=0.35, bump=0.012, bumpsc=30); n2 = mat('tw_net2', 'hessian_230', 0.22, base=(0.13, 0.10, 0.055), keep=0.9, rough=0.95, grime=0.6, noisec=0.35, bump=0.012, bumpsc=30); R = random.Random(5)
    def heap(cx, cz, rx, rz, h, sd):
        def fn(u, v): a = u * 2 * PI; r = v; f = 1 + 0.13 * math.sin(a * 3 + sd) + 0.08 * math.sin(a * 7 + sd * 2); y = h * (1 - r ** 2.2) * (1 + 0.20 * math.sin(a * 2 + sd + r * 5) * r) + 0.035 * math.sin(a * 9 + r * 12) * r * (1 - r) * 4; return (cx + rx * r * f * math.cos(a), max(-0.01, y), cz + rz * r * f * math.sin(a))
        return fn
    P.grid(heap(-0.25, 0, 0.82, 0.70, 0.62, 1), 40, 14, n, sharp=80, face=U); P.grid(heap(0.62, 0.12, 0.50, 0.55, 0.40, 3), 32, 12, n2, sharp=80, face=U)
    fl = mat('tw_float', None, base=(0.42, 0.13, 0.03), rough=0.5, grime=0.6, wear=0.4, wearc=(0.42, 0.30, 0.20), wearm=0)
    for i in range(9): a = i * 0.75; r = 0.10; x, z = -0.25 + 0.66 * math.cos(a), 0.56 * math.sin(a); P.lathe([(0, -r), (r * 0.7, -r * 0.72), (r, 0), (r * 0.7, r * 0.72), (0, r)], (x, 0.21 + 0.03 * math.sin(i * 2.1), z), 'x', fl, seg=14)
    P.tube([(-0.95 + i * 0.09, 0.03 + 0.42 * math.sin(i / 21 * PI) + 0.02 * math.sin(i * 1.7), 0.36 + 0.08 * math.sin(i * 0.6)) for i in range(22)], 0.018, mat('tw_rope', 'hessian_230', 0.08, base=(0.20, 0.18, 0.12), keep=0.6, rough=1.0, grime=0.5), seg=6)


@prop
def buoy():
    """Orange mooring buoy lying on its side (0.70)."""
    P = K.prop('buoy', tile=160, lods=(0.4,), seed=16); o = mat('tw_buoy', None, base=(0.40, 0.115, 0.025), rough=0.45, grime=0.6, streak=0.4, wear=0.4, wearc=(0.42, 0.30, 0.22), wearm=0, dent=0.006); P.xform([P.lathe([(0, -0.34), (0.16, -0.31), (0.30, -0.16), (0.345, 0.02), (0.30, 0.20), (0.15, 0.33), (0.07, 0.37), (0.06, 0.45), (0, 0.45)], (0, 0, 0), 'y', o, seg=26), P.lathe([(0.035, -0.012), (0.055, 0), (0.035, 0.012), (0.03, 0), (0.035, -0.012)], (0, 0.47, 0), 'z', galv(), seg=14, cap=False)], rot=(1.25, 0, 0.3), loc=(0, 0.335, 0))


if __name__ == '__main__': K.run(SET, ARGS)
