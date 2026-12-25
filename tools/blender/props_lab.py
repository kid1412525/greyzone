"""Fittings of a research station: laboratory, sick bay, guard room, plant rooms -> public/models/props/lab.glb.
    blender -b --factory-startup --python tools/blender/props_lab.py -- [preview] [name…|all]
Front = +z, everything stands on y = 0. The game stretches a model to the box of its collider (src/maps/facility-dress.js), so the sizes here are close to those boxes.
Lettering: decals.py lb_* (invented)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('lab', size=2048)
F, B, U, Rr = (0, 0, 1), (0, 0, -1), (0, 1, 0), (1, 0, 0)
SET = {}
def prop(fn): SET[fn.__name__] = fn; return fn
STEEL = dict(rough=0.46, rvar=0.15, wear=0.5, wearc=(0.24, 0.21, 0.18), wearm=0.4, wearr=0.6, edge=0.004, grime=0.6, aod=0.10, streak=0.18, rust=0.16, rustsc=7, noisec=0.09)
def steel(n, c, **o): return mat('lb_' + n, None, base=c, **{**STEEL, **o})
def white(): return steel('white', (0.47, 0.48, 0.45), rust=0.10)
def grey(): return steel('grey', (0.27, 0.29, 0.28))
def green(): return steel('green', (0.13, 0.17, 0.12), rust=0.24, streak=0.3)
def alu(): return mat('lb_alu', None, base=(0.40, 0.41, 0.41), metal=0.9, rough=0.36, grime=0.55)
def iron(): return steel('iron', (0.085, 0.085, 0.082), rust=0.45, rustsc=5, streak=0.3, rough=0.6)
def dark(): return mat('lb_dark', None, base=(0.030, 0.031, 0.033), rough=0.55, grime=0.5, wear=0.4, wearc=(0.10, 0.10, 0.10), wearm=0)
def top(): return mat('lb_top', None, base=(0.040, 0.043, 0.045), rough=0.32, rvar=0.25, grime=0.55, wear=0.4, wearc=(0.13, 0.13, 0.125), wearm=0, noisec=0.1)
def glass(): return mat('lb_glass', None, base=(0.18, 0.215, 0.205), rough=0.10, grime=0.35, streak=0.2)
def amber(): return mat('lb_amber', None, base=(0.13, 0.055, 0.018), rough=0.14, grime=0.4)
def lamp(c, n): return mat('lb_l' + n, None, base=c, rough=0.25, grime=0.4)
def cloth(n, c, **o): return mat('lb_c' + n, 'rough_linen', 0.4, base=c, rough=0.94, bump=0.012, bumpsc=8, **{'grime': 0.55, **o})
def rubber(): return mat('lb_rub', None, base=(0.028, 0.028, 0.028), rough=0.85, grime=0.6)
def deco(n, base, img, at, w, h, nrm=F, **o): return mat('lb_' + n, None, base=base, rough=0.45, grime=0.45, streak=0.12, decals=[dict(img=decal(img), at=at, n=nrm, w=w, h=h, a=1, worn=0.06, rough=0.4)], **o)
def flask(P, x, y, z, k, m, s=1.0):
    """k: 0 bottle, 1 conical flask, 2 beaker, 3 jar"""
    p = ([(0, 0), (0.036, 0), (0.038, 0.012), (0.038, 0.10), (0.014, 0.125), (0.014, 0.15), (0.019, 0.152), (0.019, 0.172), (0, 0.172)], [(0, 0), (0.052, 0), (0.050, 0.012), (0.014, 0.10), (0.014, 0.135), (0.018, 0.138), (0, 0.138)],
         [(0, 0), (0.036, 0), (0.037, 0.095), (0.034, 0.095), (0.033, 0.006), (0, 0.006)], [(0, 0), (0.045, 0), (0.046, 0.12), (0.048, 0.122), (0.048, 0.145), (0, 0.145)])[k]
    return P.lathe([(r * s, h * s) for r, h in p], (x, y, z), 'y', m, seg=12)


@prop
def labbench():
    """Bench unit: resin top with a lip, two drawers over two doors, one door ajar, service rail (1.50 x 0.90 x 0.70)."""
    P = K.prop('labbench', tile=416, lods=(0.4, 0.14), seed=1); w = white(); t = top(); a = alu(); k = dark()
    P.box(-0.75, 0.862, -0.35, 0.75, 0.90, 0.35, t, bev=0.006, seg=3); P.box(-0.735, 0.09, -0.33, 0.735, 0.862, 0.30, w, bev=0.003); P.box(-0.72, 0, -0.32, 0.72, 0.09, 0.25, k, bev=0)
    for i in range(3):
        x0 = -0.725 + i * 0.488; x1 = x0 + 0.474; o = 0.10 if i == 1 else 0.0
        P.box(x0, 0.69, 0.301, x1, 0.85, 0.322 + o, w, bev=0.004); P.tube([(x0 + 0.15, 0.785, 0.322 + o), (x0 + 0.15, 0.785, 0.347 + o), (x1 - 0.15, 0.785, 0.347 + o), (x1 - 0.15, 0.785, 0.322 + o)], 0.005, a, seg=6, bend=0.012)
        d = [P.box(x0, 0.105, 0.301, x1, 0.675, 0.321, w, bev=0.004), P.tube([(x1 - 0.05, 0.60, 0.321), (x1 - 0.05, 0.60, 0.345), (x1 - 0.05, 0.47, 0.345), (x1 - 0.05, 0.47, 0.321)], 0.005, a, seg=6, bend=0.012)]
        if i == 2: P.xform(d, rot=(0, -0.55, 0), pivot=(x0, 0, 0.311))
    P.cut(P.box(0.27, 0.12, 0.20, 0.70, 0.66, 0.302, k, bev=0))


@prop
def reagents():
    """Two-tier rack over an island bench, bottles from both sides, gas and power on the post (1.35 x 0.62 x 0.36)."""
    P = K.prop('reagents', tile=384, lods=(0.4, 0.14), seed=2); a = alu(); w = white(); g = glass(); am = amber(); R = P.R; pa = mat('lb_lab', None, base=(0.52, 0.50, 0.42), rough=0.85)
    for x in (-0.60, 0.60): P.box(x - 0.022, 0, -0.022, x + 0.022, 0.60, 0.022, a, bev=0.003); P.box(x - 0.03, 0.0, -0.09, x + 0.03, 0.02, 0.09, a, bev=0.003)
    for y in (0.20, 0.42): P.box(-0.665, y, -0.17, 0.665, y + 0.016, 0.17, w, bev=0.003); [P.tube([(-0.66, y + 0.055, z), (0.66, y + 0.055, z)], 0.004, a, seg=6) for z in (-0.168, 0.168)]
    P.box(-0.58, 0.05, -0.035, 0.58, 0.13, 0.035, w, bev=0.004); [P.box(x - 0.03, 0.066, 0.035, x + 0.03, 0.114, 0.040, dark(), bev=0.002) for x in (-0.42, -0.14, 0.14, 0.42)]
    for y in (0.216, 0.436):
        for z in (-0.095, 0.09):
            x = -0.60
            while x < 0.60:
                x += R.uniform(0.075, 0.13)
                if R.random() < 0.30 or x > 0.61: continue
                k = R.choice((0, 0, 0, 3, 2)); s = R.uniform(0.75, 1.12) if y < 0.4 else R.uniform(0.7, 1.0); flask(P, x, y, z + R.uniform(-0.02, 0.02), k, am if R.random() < 0.55 else g, s)
                if k in (0, 3): P.lathe([(0.0385 * s if k == 0 else 0.0467 * s, 0.03 * s), (0.0390 * s if k == 0 else 0.0472 * s, 0.03 * s), (0.0390 * s if k == 0 else 0.0472 * s, 0.085 * s), (0.0385 * s if k == 0 else 0.0467 * s, 0.085 * s)], (x, y, z), 'y', pa, seg=12, cap=False)


@prop
def labset_a():
    """Microscope, rack of test tubes, beakers, an open notebook (0.95 x 0.42 x 0.42)."""
    P = K.prop('labset_a', tile=320, lods=(0.4, 0.15), seed=3); w = white(); k = dark(); a = alu(); g = glass()
    P.box(-0.44, 0, -0.10, -0.26, 0.030, 0.12, w, bev=0.010, seg=3); P.prism([(-0.10, 0.02), (-0.045, 0.02), (-0.045, 0.22), (0.05, 0.30), (0.05, 0.345), (-0.07, 0.335), (-0.10, 0.27)], 'x', -0.375, -0.325, w, bev=0.006); P.box(-0.415, 0.125, -0.05, -0.285, 0.140, 0.085, k, bev=0.003)
    P.cyl((-0.35, 0.16, 0.035), (-0.35, 0.30, 0.035), 0.017, a, seg=12); P.tube([(-0.35, 0.335, 0.02), (-0.35, 0.41, -0.055)], 0.021, k, seg=12); P.lathe([(0, 0), (0.026, 0), (0.026, 0.015), (0, 0.015)], (-0.40, 0.075, -0.075), 'x', k, seg=14); P.cyl((-0.35, 0.03, 0.035), (-0.35, 0.065, 0.035), 0.022, a, seg=12)
    for y in (0.012, 0.075): P.box(-0.10, y, -0.13, 0.16, y + 0.008, -0.06, mat('lb_wd', 'plywood', 1.0, base=(0.28, 0.18, 0.09), keep=0.5, rough=0.6, grime=0.5), bev=0.001)
    [P.box(x - 0.006, 0, -0.13, x + 0.006, 0.085, -0.06, mat('lb_wd', 'plywood', 1.0), bev=0.001) for x in (-0.10, 0.16)]; [P.cyl((-0.075 + i * 0.037, 0.02, -0.095), (-0.075 + i * 0.037, 0.135 + 0.01 * (i % 2), -0.095), 0.0085, g if i % 3 else amber(), seg=8) for i in range(7) if i != 4]
    flask(P, 0.27, 0, -0.07, 1, g, 1.3); flask(P, 0.38, 0, 0.0, 2, g, 1.2); flask(P, 0.30, 0, 0.09, 2, g, 0.9); o = flask(P, 0.10, 0.04, 0.10, 2, g, 1.0); P.xform(o, rot=(0, 0.5, 1.571), pivot=(0.10, 0.038, 0.10))
    p = mat('lb_pap', None, base=(0.54, 0.52, 0.45), rough=0.9, grime=0.5); q = [P.box(-0.14, 0, 0.02, 0.0, 0.010, 0.20, p, bev=0.002), P.box(-0.285, 0, 0.02, -0.145, 0.008, 0.20, p, bev=0.002)] + [P.box(-0.125, 0.0101, 0.04 + i * 0.016, -0.06 + 0.04 * ((i * 5) % 3) / 2, 0.0104, 0.043 + i * 0.016, k, bev=0) for i in range(8)]; P.xform(q, rot=(0, 0.15, 0), pivot=(-0.14, 0, 0.1))


@prop
def labset_b():
    """Bench centrifuge with its lid up, a balance, wash bottle, petri dishes (0.95 x 0.40 x 0.42)."""
    P = K.prop('labset_b', tile=320, lods=(0.4, 0.15), seed=4); w = white(); k = dark(); a = alu(); g = glass()
    b = P.box(-0.46, 0, -0.18, -0.12, 0.21, 0.17, w, bev=0.022, seg=4); P.cut(b, P.cyl((-0.29, 0.10, -0.01), (-0.29, 0.4, -0.01), 0.125, k, seg=24, part='')); P.lathe([(0, 0.11), (0.115, 0.11), (0.09, 0.15), (0.03, 0.16), (0.012, 0.19), (0, 0.19)], (-0.29, 0, -0.01), 'y', a, seg=20)
    P.xform(P.box(-0.45, 0, 0, -0.13, 0.022, 0.31, w, bev=0.010, seg=3), rot=(-1.25, 0, 0), loc=(0, 0.215, -0.165)); P.box(-0.42, 0.04, 0.165, -0.24, 0.12, 0.176, k, bev=0.003); [P.cyl((-0.20 + i * 0.03, 0.08, 0.168), (-0.20 + i * 0.03, 0.08, 0.180), 0.010, a, seg=10) for i in range(2)]
    P.box(0.00, 0, -0.10, 0.20, 0.055, 0.14, w, bev=0.010, seg=3); P.lathe([(0, 0.055), (0.012, 0.055), (0.012, 0.068), (0.068, 0.068), (0.070, 0.074), (0, 0.074)], (0.10, 0, -0.01), 'y', a, seg=20); P.box(0.03, 0.012, 0.138, 0.12, 0.042, 0.143, lamp((0.10, 0.13, 0.09), 'lcd'), bev=0.001)
    P.lathe([(0, 0), (0.035, 0), (0.036, 0.11), (0.014, 0.13), (0.014, 0.15), (0, 0.15)], (0.30, 0, 0.04), 'y', mat('lb_pe', None, base=(0.42, 0.42, 0.38), rough=0.5), seg=14); P.tube([(0.30, 0.15, 0.04), (0.30, 0.185, 0.04), (0.35, 0.17, 0.05)], 0.004, mat('lb_red', None, base=(0.36, 0.05, 0.03), rough=0.5), seg=6, bend=0.015)
    [P.lathe([(0, 0), (0.045, 0), (0.046, 0.014), (0, 0.014)], (0.42 + 0.004 * (i % 2), 0.0145 * i, -0.06), 'y', g, seg=18) for i in range(5)]; P.lathe([(0, 0), (0.045, 0), (0.046, 0.014), (0, 0.014)], (0.36, 0, 0.14), 'y', g, seg=18)


@prop
def fumehood():
    """Fume cupboard: sash half open, lined chamber, service taps, base cupboards, duct collar (1.50 x 2.35 x 0.90)."""
    P = K.prop('fumehood', tile=544, lods=(0.4, 0.14), seed=5); w = white(); k = dark(); a = alu(); t = top(); s = mat('lb_liner', None, base=(0.33, 0.34, 0.31), rough=0.6, grime=0.85, streak=0.4)
    b = P.box(-0.75, 0.0, -0.45, 0.75, 0.86, 0.36, w, bev=0.004); P.box(-0.72, 0, 0.30, 0.72, 0.08, 0.362, k, bev=0); [P.box(-0.735 + i * 0.49, 0.10, 0.361, -0.255 + i * 0.49, 0.80, 0.380, w, bev=0.004) for i in range(3)]; [P.tube([(-0.32 + i * 0.49, 0.68, 0.380), (-0.32 + i * 0.49, 0.68, 0.404), (-0.32 + i * 0.49, 0.54, 0.404), (-0.32 + i * 0.49, 0.54, 0.380)], 0.005, a, seg=6, bend=0.012) for i in range(3)]
    P.box(-0.75, 0.86, -0.45, 0.75, 0.90, 0.45, t, bev=0.005); [P.box(x0, 0.90, -0.45, x1, 2.10, 0.42, w, bev=0.004) for x0, x1 in ((-0.75, -0.63), (0.63, 0.75))]; P.box(-0.75, 1.82, 0.02, 0.75, 2.10, 0.42, deco('hoodf', (0.47, 0.48, 0.45), 'lb_hood', (0, 1.96, 0.42), 0.42, 0.22), bev=0.004); P.box(-0.75, 2.08, -0.45, 0.75, 2.12, 0.42, w, bev=0.004)
    P.box(-0.64, 0.90, -0.45, 0.64, 2.09, -0.40, s, bev=0); P.box(-0.60, 1.10, -0.385, 0.60, 1.95, -0.37, s, bev=0.004); [P.box(x0, 0.90, -0.42, x1, 2.09, 0.38, s, bev=0) for x0, x1 in ((-0.632, -0.625), (0.625, 0.632))]
    P.box(-0.625, 1.30, 0.34, 0.625, 1.83, 0.348, glass(), bev=0.001); P.box(-0.63, 1.275, 0.325, 0.63, 1.312, 0.368, a, bev=0.004); [P.box(x - 0.008, 1.30, 0.333, x + 0.008, 1.84, 0.356, a, bev=0.002) for x in (-0.62, 0, 0.62)]
    for i, c in enumerate(((0.36, 0.05, 0.03), (0.42, 0.32, 0.05), (0.05, 0.12, 0.28))): P.cyl((0.69, 1.05 + i * 0.13, 0.42), (0.69, 1.05 + i * 0.13, 0.462), 0.010, a, seg=8); P.lathe([(0, 0), (0.024, 0), (0.026, 0.016), (0, 0.02)], (0.69, 1.05 + i * 0.13, 0.458), 'z', lamp(c, 'tap%d' % i), seg=12)
    P.box(-0.73, 1.02, 0.42, -0.65, 1.20, 0.432, k, bev=0.003); P.cyl((0, 2.10, -0.12), (0, 2.35, -0.12), 0.15, a, seg=24); P.lathe([(0.15, 0), (0.185, 0), (0.185, 0.02), (0.15, 0.02)], (0, 2.18, -0.12), 'y', a, seg=24)
    flask(P, -0.30, 0.90, -0.10, 1, glass(), 1.6); flask(P, -0.12, 0.90, -0.18, 0, amber(), 1.3); flask(P, 0.05, 0.90, -0.05, 0, amber(), 1.1); P.lathe([(0.0, 0), (0.09, 0), (0.09, 0.05), (0.06, 0.07), (0, 0.07)], (0.32, 0.90, -0.12), 'y', a, seg=20); flask(P, 0.32, 0.97, -0.12, 1, glass(), 1.4)


def _vend(n, seed, img, c, open_):
    P = K.prop(n, tile=480, lods=(0.4, 0.14), seed=seed); k = dark(); a = alu(); b = steel('v' + n, c, rust=0.2, streak=0.25)
    m = deco('f' + n, c, img, (0, 1.10, 0.36), 0.80, 1.60)
    P.box(-0.475, 0.06, -0.39, 0.475, 1.90, 0.30, b, bev=0.012, seg=3); P.box(-0.44, 0, -0.36, 0.44, 0.06, 0.28, k, bev=0); f = [P.box(-0.475, 0.07, 0.302, 0.475, 1.895, 0.36, m, bev=0.012, seg=3)]
    f += [P.box(-0.30, 0.17, 0.355, 0.12, 0.33, 0.366, k, bev=0.004), P.box(-0.285, 0.185, 0.362, 0.105, 0.30, 0.369, a, bev=0.002), P.box(0.22, 0.62, 0.355, 0.42, 0.98, 0.372, k, bev=0.006), P.box(0.25, 0.86, 0.370, 0.39, 0.93, 0.376, lamp((0.05, 0.06, 0.05), 'vd'), bev=0.001), P.cyl((0.36, 0.80, 0.37), (0.36, 0.80, 0.384), 0.016, a, seg=12), P.box(0.26, 0.77, 0.370, 0.31, 0.83, 0.376, a, bev=0.001)]
    if open_:
        P.xform(f, rot=(0, -0.22, 0), pivot=(-0.475, 0, 0.30)); P.box(-0.42, 0.10, 0.296, 0.44, 1.86, 0.301, k, bev=0)


@prop
def vending(): """Drinks machine, front dark (0.95 x 1.90 x 0.78)."""; _vend('vending', 6, 'lb_vend_a', (0.26, 0.035, 0.026), 0)
@prop
def vending_b(): """Drinks machine forced open (0.95 x 1.90 x 0.90)."""; _vend('vending_b', 7, 'lb_vend_b', (0.38, 0.39, 0.37), 1)


@prop
def hospbed():
    """Ward bed: bow ends, rails half down, mattress with a pushed-back blanket, pillow at -z (1.00 x 1.08 x 2.25)."""
    P = K.prop('hospbed', tile=480, lods=(0.4, 0.14), seed=8); w = white(); a = alu(); k = rubber(); m = cloth('mat', (0.33, 0.36, 0.33)); b = cloth('blk', (0.13, 0.20, 0.22)); s = cloth('sht', (0.46, 0.45, 0.40))
    for z, h in ((-1.08, 1.06), (1.08, 0.86)): P.tube([(-0.46, 0.09, z), (-0.46, h, z), (0.46, h, z), (0.46, 0.09, z)], 0.017, a, seg=10, bend=0.10); [P.tube([(-0.46, y, z), (0.46, y, z)], 0.012, a, seg=8) for y in (0.42, h - 0.24)]; P.box(-0.42, 0.46, z - 0.010, 0.42, h - 0.10, z + 0.010, w, bev=0.006)
    for x in (-0.46, 0.46): P.box(x - 0.018, 0.40, -1.07, x + 0.018, 0.45, 1.07, w, bev=0.004); [P.lathe([(0, -0.018), (0.055, -0.018), (0.055, 0.018), (0, 0.018)], (x, 0.055, z), 'x', k, seg=16) for z in (-1.08, 1.08)]
    P.box(-0.45, 0.43, -1.05, 0.45, 0.45, 1.05, w, bev=0.002); P.box(-0.44, 0.45, -1.04, 0.44, 0.575, 1.04, m, bev=0.030, seg=4); P.box(-0.445, 0.46, -0.98, 0.445, 0.582, 0.55, s, bev=0.030, seg=4); P.xform(P.box(-0.29, 0.575, -0.98, 0.27, 0.675, -0.62, s, bev=0.045, seg=4), rot=(0, 0.10, 0.02), pivot=(0, 0.6, -0.8))
    P.box(-0.46, 0.50, 0.05, 0.47, 0.615, 1.03, b, bev=0.040, seg=4); P.xform(P.box(-0.40, 0.58, -0.16, 0.30, 0.68, 0.20, b, bev=0.045, seg=4), rot=(0.05, 0.28, 0.04), pivot=(0, 0.6, 0)); P.xform(P.box(0.36, 0.22, 0.20, 0.49, 0.58, 0.80, b, bev=0.030, seg=3), rot=(0, 0.06, 0.05), pivot=(0.45, 0.5, 0.5))
    P.tube([(-0.495, 0.42, -0.72), (-0.495, 0.80, -0.72), (-0.495, 0.80, 0.10), (-0.495, 0.42, 0.10)], 0.011, a, seg=8, bend=0.05); [P.tube([(-0.495, 0.44, z), (-0.495, 0.79, z)], 0.007, a, seg=6) for z in (-0.48, -0.28, -0.10)]


@prop
def ivstand():
    """Drip stand with a flat bag and its line (0.48 x 1.88 x 0.48)."""
    P = K.prop('ivstand', tile=224, lods=(0.4, 0.15), seed=9); a = alu(); k = rubber(); P.cyl((0, 0.08, 0), (0, 1.80, 0), 0.011, a, seg=10); P.cyl((0, 0.08, 0), (0, 0.95, 0), 0.015, a, seg=10)
    for i in range(5): t = i * 2 * PI / 5; P.tube([(0, 0.10, 0), (0.22 * math.cos(t), 0.055, 0.22 * math.sin(t))], 0.011, a, seg=8); P.lathe([(0, -0.011), (0.024, -0.011), (0.024, 0.011), (0, 0.011)], (0.22 * math.cos(t), 0.024, 0.22 * math.sin(t)), 'x', k, seg=12)
    P.tube([(-0.13, 1.84, 0), (-0.13, 1.79, 0), (0.13, 1.79, 0), (0.13, 1.84, 0)], 0.006, a, seg=8, bend=0.02); g = mat('lb_bag', None, base=(0.40, 0.41, 0.36), rough=0.25, grime=0.4); P.box(0.075, 1.50, -0.012, 0.185, 1.74, 0.012, g, bev=0.010, seg=3); P.tube([(0.13, 1.50, 0), (0.13, 1.44, 0), (0.06, 1.10, 0.03), (0.05, 0.60, 0.05), (0.14, 0.10, 0.10), (0.16, 0.008, 0.16)], 0.0035, g, seg=6, bend=0.10)


@prop
def bunk():
    """Two-tier steel bunk, one mattress rolled, a blanket hanging off the upper bed (1.00 x 1.62 x 2.05)."""
    P = K.prop('bunk', tile=480, lods=(0.4, 0.14), seed=10); g = green(); m = cloth('btk', (0.30, 0.29, 0.24)); b = cloth('bbl', (0.125, 0.140, 0.105)); a = alu()
    for x in (-0.47, 0.47):
        for z in (-1.0, 1.0): P.box(x - 0.022, 0, z - 0.022, x + 0.022, 1.62, z + 0.022, g, bev=0.003)
        for y in (0.33, 1.20): P.box(x - 0.014, y, -1.0, x + 0.014, y + 0.07, 1.0, g, bev=0.003)
    for z in (-1.0, 1.0): [P.tube([(-0.47, y, z), (0.47, y, z)], 0.013, g, seg=8) for y in (0.36, 0.72, 1.24, 1.56)]
    for y in (0.36, 1.23): [P.box(-0.46, y, -0.92 + i * 0.205, 0.46, y + 0.008, -0.875 + i * 0.205, a, bev=0) for i in range(10)]
    P.box(-0.45, 0.375, -0.97, 0.45, 0.47, 0.97, m, bev=0.028, seg=4); P.box(-0.45, 1.24, -0.97, 0.45, 1.335, 0.97, m, bev=0.028, seg=4); P.xform(P.box(-0.27, 0.46, -0.95, 0.27, 0.55, -0.62, m, bev=0.04, seg=4), rot=(0, 0.12, 0), pivot=(0, 0, -0.8))
    P.box(-0.46, 0.43, -0.20, 0.46, 0.505, 0.96, b, bev=0.032, seg=4); P.box(-0.465, 1.30, -0.35, 0.47, 1.372, 0.70, b, bev=0.030, seg=4); P.xform(P.box(0.452, 0.92, -0.22, 0.492, 1.35, 0.42, b, bev=0.018, seg=3), rot=(0.06, 0, 0), pivot=(0.47, 1.3, 0.1))
    [P.tube([(-0.15 + 0.0, 0.36 + i * 0.29, 1.03), (0.22, 0.36 + i * 0.29, 1.03)], 0.010, g, seg=8) for i in range(5)]; [P.tube([(x, 0.05, 1.03), (x, 1.60, 1.03)], 0.012, g, seg=8) for x in (-0.15, 0.22)]


@prop
def rack42():
    """Closed computer cabinet with a mesh door, units and dead lamps behind it, cables on top (0.60 x 2.10 x 1.00)."""
    P = K.prop('rack42', tile=448, lods=(0.4, 0.14), seed=11); k = steel('rk', (0.045, 0.047, 0.050), rust=0.05, wearc=(0.16, 0.16, 0.16)); d = dark(); a = alu(); R = P.R; u = steel('ru', (0.13, 0.135, 0.14), rust=0.03)
    b = P.box(-0.30, 0.04, -0.50, 0.30, 2.08, 0.46, k, bev=0.005); P.cut(b, P.box(-0.255, 0.10, 0.20, 0.255, 2.02, 0.6, d, bev=0, part='')); P.box(-0.27, 0, -0.47, 0.27, 0.04, 0.43, d, bev=0); y = 0.12
    while y < 1.96:
        h = R.choice((0.044, 0.044, 0.088, 0.088, 0.176)); 
        if y + h > 2.0: break
        if R.random() < 0.80:
            P.box(-0.24, y + 0.002, 0.21, 0.24, y + h - 0.003, 0.385, u if R.random() < 0.6 else d, bev=0.002); n = 2 + int(h / 0.044) * 2
            [P.box(-0.22 + i * 0.030, y + 0.012, 0.385, -0.206 + i * 0.030, y + 0.018, 0.388, lamp(((0.03, 0.20, 0.06), (0.30, 0.16, 0.02), (0.05, 0.06, 0.06))[R.randrange(3)], 'rl%d' % R.randrange(3)), bev=0) for i in range(n)]; [P.box(-0.05 + i * 0.045, y + 0.010, 0.385, -0.014 + i * 0.045, y + h - 0.010, 0.389, d, bev=0.001) for i in range(6)]
        y += h
    m = mat('lb_mesh', None, base=(0.055, 0.057, 0.060), rough=0.5, grime=0.5); [P.box(x0, 0.06, 0.462, x1, 2.06, 0.490, k, bev=0.004) for x0, x1 in ((-0.297, -0.262), (0.262, 0.297))]; [P.box(-0.297, y0, 0.462, 0.297, y0 + 0.045, 0.490, k, bev=0.004) for y0 in (0.055, 1.02, 2.02)]
    [P.box(-0.262 + i * 0.0275, 0.09, 0.474, -0.2585 + i * 0.0275, 2.03, 0.478, m, bev=0) for i in range(20)]; P.box(0.235, 0.98, 0.488, 0.262, 1.14, 0.500, a, bev=0.003); [P.tube([(x, 2.07, -0.1), (x + 0.02, 2.10, 0.0), (x - 0.03, 2.085, 0.25)], 0.007, d, seg=6, bend=0.05) for x in (-0.12, -0.02, 0.09)]


@prop
def partition():
    """Office screen: cloth panel in an aluminium frame, notes pinned to it (1.20 x 1.42 x 0.06)."""
    P = K.prop('partition', tile=320, lods=(0.4, 0.15), seed=12); a = steel('pf', (0.20, 0.205, 0.20)); c = cloth('par', (0.165, 0.195, 0.215), streak=0.2); p = mat('lb_pap', None, base=(0.54, 0.52, 0.45), rough=0.9, grime=0.5); R = P.R
    P.box(-0.575, 0.12, -0.022, 0.575, 1.385, 0.022, c, bev=0.004); [P.box(x0, 0.03, -0.028, x1, 1.42, 0.028, a, bev=0.005) for x0, x1 in ((-0.60, -0.572), (0.572, 0.60))]; P.box(-0.60, 1.385, -0.028, 0.60, 1.42, 0.028, a, bev=0.005); P.box(-0.60, 0.05, -0.024, 0.60, 0.13, 0.024, a, bev=0.004); [P.box(x - 0.03, 0, -0.03, x + 0.03, 0.03, 0.03, dark(), bev=0.004) for x in (-0.56, 0.56)]
    for s in (1, -1):
        for i in range(5): x, y = R.uniform(-0.45, 0.45), R.uniform(0.80, 1.22); o = P.box(x - 0.075, y - 0.10, s * 0.0225, x + 0.075, y + 0.10, s * 0.0245, p, bev=0); P.xform(o, rot=(0, 0, R.uniform(-0.12, 0.12)), pivot=(x, y, 0))


@prop
def copier():
    """Floor copier: glass lid up a hand, paper trays, one pulled out (1.40 x 1.20 x 0.78)."""
    P = K.prop('copier', tile=448, lods=(0.4, 0.14), seed=13); w = steel('cp', (0.40, 0.395, 0.36), rust=0.02, streak=0.05); k = dark(); a = alu()
    P.box(-0.46, 0.05, -0.36, 0.46, 0.98, 0.33, w, bev=0.016, seg=3); P.box(-0.43, 0, -0.33, 0.43, 0.05, 0.30, k, bev=0); P.box(-0.48, 0.98, -0.37, 0.48, 1.06, 0.35, w, bev=0.014, seg=3); P.box(-0.34, 1.058, -0.28, 0.22, 1.064, 0.22, glass(), bev=0.001); P.xform(P.box(-0.37, 0, 0, 0.25, 0.06, 0.60, w, bev=0.012, seg=3), rot=(-0.17, 0, 0), loc=(0, 1.075, -0.32))
    P.xform(P.box(0.27, 0, -0.14, 0.47, 0.025, 0.14, k, bev=0.006), rot=(0.35, 0, 0), loc=(0, 1.085, 0.18)); [P.box(-0.44, 0.09 + i * 0.165, 0.331, 0.44, 0.24 + i * 0.165, 0.348 + (0.16 if i == 1 else 0), w, bev=0.005) for i in range(4)]; [P.box(-0.12, 0.185 + i * 0.165, 0.349 + (0.16 if i == 1 else 0), 0.12, 0.21 + i * 0.165, 0.353 + (0.16 if i == 1 else 0), k, bev=0.002) for i in range(4)]
    P.box(-0.70, 0.62, -0.22, -0.46, 0.645, 0.18, w, bev=0.006); P.xform(P.box(0.46, 0.52, -0.20, 0.72, 0.54, 0.16, w, bev=0.006), rot=(0, 0, 0.25), pivot=(0.46, 0.53, 0)); p = mat('lb_pap', None, base=(0.54, 0.52, 0.45), rough=0.9, grime=0.5); [P.xform(P.box(-0.69, 0.646 + i * 0.002, -0.14, -0.48, 0.648 + i * 0.002, 0.12, p, bev=0), rot=(0, 0.1 * i, 0), pivot=(-0.58, 0, 0)) for i in range(3)]


@prop
def genset():
    """Diesel generating set on a skid: engine with head covers and radiator (+x), alternator (-x), control box to the front, exhaust stack (4.00 x 3.25 x 2.00)."""
    P = K.prop('genset', tile=896, lods=(0.4, 0.13), seed=14); g = green(); i_ = iron(); k = dark(); a = alu(); y_ = steel('gy', (0.36, 0.24, 0.03), rust=0.25, streak=0.3)
    for z in (-0.62, 0.62): P.box(-2.0, 0, z - 0.09, 2.0, 0.26, z + 0.09, i_, bev=0.008); P.box(-2.0, 0.0, z - 0.12, 2.0, 0.03, z + 0.12, i_, bev=0.003); P.box(-2.0, 0.23, z - 0.12, 2.0, 0.26, z + 0.12, i_, bev=0.003)
    [P.box(x - 0.07, 0.04, -0.62, x + 0.07, 0.24, 0.62, i_, bev=0.006) for x in (-1.85, -0.7, 0.5, 1.85)]
    # engine block, sump, heads, covers
    P.box(-0.55, 0.30, -0.34, 1.15, 0.62, 0.34, g, bev=0.03, seg=3); P.box(-0.55, 0.60, -0.46, 1.15, 1.18, 0.46, g, bev=0.03, seg=3)
    for s in (-1, 1):
        for n in range(6): x = -0.40 + n * 0.275; o = P.box(x - 0.115, 1.16, s * 0.28 - 0.17, x + 0.115, 1.40, s * 0.28 + 0.17, g, bev=0.018, seg=3); P.xform(o, rot=(s * 0.35, 0, 0), pivot=(x, 1.16, s * 0.28)); P.cyl((x, 1.36, s * 0.38), (x, 1.43, s * 0.40), 0.016, a, seg=8); P.tube([(x, 1.10, s * 0.46), (x, 1.10, s * 0.60), (x + 0.1, 1.10, s * 0.66)], 0.034, i_, seg=8, bend=0.05); P.lathe([(0, 0), (0.09, 0), (0.09, 0.02), (0.03, 0.035), (0, 0.035)], (x, 0.84, s * 0.46), 'z', g if s > 0 else g, seg=14)
        P.cyl((-0.5, 1.10, s * 0.68), (1.05, 1.10, s * 0.68), 0.075, i_, seg=14); P.cyl((-0.45, 0.70, s * 0.52), (1.0, 0.70, s * 0.52), 0.035, a, seg=10)
    P.box(-0.45, 1.44, -0.12, 1.0, 1.62, 0.12, g, bev=0.03, seg=3); P.lathe([(0, -0.16), (0.20, -0.16), (0.24, -0.06), (0.24, 0.06), (0.14, 0.16), (0, 0.16)], (-0.48, 1.62, 0.0), 'x', a, seg=24); [P.lathe([(0, 0), (0.075, 0), (0.08, 0.20), (0, 0.21)], (0.15 + n * 0.19, 0.42, 0.42), 'y', y_, seg=16) for n in range(3)]
    # radiator with guard and fan housing
    b = P.box(1.32, 0.26, -0.80, 1.72, 2.05, 0.80, g, bev=0.015, seg=3); P.cut(b, P.box(1.60, 0.40, -0.70, 1.9, 1.92, 0.70, k, bev=0, part='')); P.box(1.60, 0.40, -0.70, 1.63, 1.92, 0.70, k, bev=0); [P.box(1.69, 0.44 + n * 0.075, -0.71, 1.705, 0.455 + n * 0.075, 0.71, i_, bev=0) for n in range(20)]; [P.box(1.685, 0.40, z - 0.012, 1.71, 1.92, z + 0.012, i_, bev=0.002) for z in (-0.35, 0, 0.35)]
    P.lathe([(0.0, 0), (0.60, 0), (0.64, 0.14), (0, 0.14)], (1.18, 1.05, 0), 'x', k, seg=28); P.tube([(1.10, 1.55, -0.2), (1.24, 1.75, -0.2), (1.40, 1.85, -0.2)], 0.05, rubber(), seg=10, bend=0.1); P.cyl((1.52, 2.05, 0.3), (1.52, 2.12, 0.3), 0.05, a, seg=12)
    # alternator
    P.lathe([(0, -1.88), (0.30, -1.88), (0.46, -1.80), (0.50, -1.70), (0.50, -0.80), (0.42, -0.62), (0, -0.62)], (0, 0.82, 0), 'x', g, seg=28); [P.lathe([(0.50, 0), (0.525, 0), (0.525, 0.03), (0.50, 0.03)], (-1.66 + n * 0.16, 0.82, 0), 'x', g, seg=28) for n in range(6)]; P.box(-1.75, 0.26, -0.40, -0.80, 0.45, 0.40, g, bev=0.01); [P.box(-1.892, 0.62 + n * 0.055, -0.20, -1.878, 0.642 + n * 0.055, 0.20, k, bev=0) for n in range(8)]
    # control box
    c = deco('gcb', (0.30, 0.31, 0.28), 'lb_gen', (-1.25, 1.62, 0.66), 0.62, 0.27); P.box(-1.72, 1.32, 0.28, -0.78, 2.05, 0.66, c, bev=0.008); [P.box(x - 0.03, 0.26, 0.50, x + 0.03, 1.33, 0.56, i_, bev=0.004) for x in (-1.6, -0.9)]
    for n in range(4): P.lathe([(0, 0), (0.058, 0), (0.058, 0.012), (0.05, 0.016), (0, 0.016)], (-1.58 + n * 0.22, 1.90, 0.66), 'z', mat('lb_dial', None, base=(0.50, 0.49, 0.43), rough=0.2, grime=0.4), seg=18); P.xform(P.box(-0.003, 0, 0, 0.003, 0.04, 0.002, k, bev=0), rot=(0, 0, 0.9 - n * 0.35), loc=(-1.58 + n * 0.22, 1.89, 0.677))
    [P.cyl((-1.60 + n * 0.11, 1.42, 0.66), (-1.60 + n * 0.11, 1.42, 0.678), 0.018, lamp(((0.30, 0.04, 0.03), (0.04, 0.18, 0.06), (0.32, 0.24, 0.05))[n % 3], 'gl%d' % (n % 3)), seg=12) for n in range(5)]; P.lathe([(0, 0), (0.035, 0), (0.045, 0.02), (0.045, 0.035), (0, 0.04)], (-0.90, 1.42, 0.66), 'z', lamp((0.42, 0.03, 0.02), 'estop'), seg=16)
    [P.tube([(-1.45 + n * 0.12, 1.34, 0.45), (-1.45 + n * 0.12, 1.15, 0.52), (-1.40 + n * 0.10, 0.95, 0.48)], 0.018, rubber(), seg=8, bend=0.08) for n in range(4)]
    # exhaust stack
    P.tube([(0.25, 1.10, -0.68), (0.25, 1.75, -0.68), (0.0, 2.05, -0.30), (0.0, 3.25, 0.0)], 0.085, i_, seg=14, bend=0.16); P.cyl((0.0, 2.30, -0.24), (0.0, 2.95, -0.075), 0.19, mat('lb_lag', 'rough_linen', 0.5, base=(0.27, 0.255, 0.22), rough=0.95, bump=0.01, grime=0.7, streak=0.3), seg=18)
    P.box(-0.35, 0.262, -0.95, 0.65, 0.268, -0.70, k, bev=0)


@prop
def boiler():
    """Fire-tube boiler lying on saddles: lagged shell with bands, bolted front with a burner (-x), gauges, manhole, valves on top (4.80 x 3.25 x 3.00)."""
    P = K.prop('boiler', tile=896, lods=(0.4, 0.13), seed=15); s = steel('bo', (0.26, 0.275, 0.26), rust=0.42, rustsc=4, streak=0.55, grime=0.7); i_ = iron(); a = alu(); r = steel('bor', (0.33, 0.05, 0.035), rust=0.25); k = dark(); y = 1.78; R_ = 1.34
    P.lathe([(0, -2.05), (R_ * 0.94, -2.05), (R_, -2.0), (R_, 2.15), (R_ * 0.9, 2.30), (R_ * 0.55, 2.38), (0, 2.40)], (0, y, 0), 'x', s, seg=44); [P.lathe([(R_, 0), (R_ + 0.014, 0), (R_ + 0.014, 0.06), (R_, 0.06)], (x, y, 0), 'x', i_, seg=44) for x in (-1.5, -0.55, 0.45, 1.45)]
    P.lathe([(0, 0), (R_ + 0.08, 0), (R_ + 0.08, 0.07), (0, 0.07)], (-2.13, y, 0), 'x', i_, seg=44); [P.lathe([(0, 0), (0.030, 0), (0.030, 0.03), (0, 0.035)], (-2.165, y + (R_ + 0.02) * math.sin(t), (R_ + 0.02) * math.cos(t)), 'x', a, seg=6) for t in [n * 2 * PI / 28 for n in range(28)]]
    # burner, fan, doors
    P.lathe([(0, -0.30), (0.26, -0.30), (0.32, -0.22), (0.32, 0), (0, 0)], (-2.12, y - 0.55, 0), 'x', r, seg=26); P.lathe([(0, -0.13), (0.28, -0.13), (0.28, 0.13), (0, 0.13)], (-2.26, y - 0.98, 0.18), 'z', r, seg=24); P.box(-2.40, y - 1.35, -0.15, -2.14, y - 0.95, 0.12, grey(), bev=0.01)
    for z in (-0.55, 0.55): P.lathe([(0, 0), (0.36, 0), (0.36, 0.045), (0, 0.05)], (-2.18, y + 0.50, z), 'x', s, seg=28); P.box(-2.23, y + 0.47, z - 0.40, -2.185, y + 0.53, z + 0.40, i_, bev=0.006); P.lathe([(0.055, -0.012), (0.075, 0), (0.055, 0.012)], (-2.26, y + 0.50, z + 0.30), 'x', a, seg=14)
    # saddles
    for x in (-1.45, 1.40):
        b = P.box(x - 0.16, 0, -1.15, x + 0.16, 1.15, 1.15, i_, bev=0.010); P.cut(b, P.cyl((x - 0.5, y, 0), (x + 0.5, y, 0), R_ + 0.002, k, seg=44, part='')); P.box(x - 0.26, 0, -1.25, x + 0.26, 0.06, 1.25, i_, bev=0.006)
    # top: manhole, steam valve with handwheel, safety valve, pipes
    P.lathe([(0, 0), (0.30, 0), (0.30, 0.10), (0.36, 0.10), (0.36, 0.15), (0, 0.17)], (0.95, y + R_ - 0.05, 0), 'y', s, seg=26); P.cyl((-0.1, y + R_ - 0.05, 0), (-0.1, y + R_ + 0.14, 0), 0.10, s, seg=18); P.lathe([(0.10, 0), (0.17, 0), (0.17, 0.035), (0.10, 0.035)], (-0.1, y + R_ + 0.05, 0), 'y', s, seg=20)
    P.cyl((-1.0, y + R_ - 0.05, 0.1), (-1.0, y + R_ + 0.10, 0.1), 0.055, a, seg=14); P.tube([(-1.0, y + R_ + 0.06, 0.1), (-1.0, y + R_ + 0.06, 0.55), (-1.0, y + 0.6, 1.42), (-1.0, 0.03, 1.46)], 0.032, i_, seg=10, bend=0.15)
    # water gauge and pressure dials on the front side
    P.box(-1.98, y + 0.05, 1.32, -1.86, y + 0.62, 1.38, i_, bev=0.004); P.cyl((-1.92, y + 0.08, 1.40), (-1.92, y + 0.58, 1.40), 0.016, glass(), seg=10); [P.lathe([(0, 0), (0.095, 0), (0.095, 0.03), (0.082, 0.036), (0, 0.036)], (-1.62 + n * 0.26, y + 0.40, 1.34), 'z', mat('lb_dial', None, base=(0.50, 0.49, 0.43), rough=0.2, grime=0.4), seg=22) for n in range(2)]; P.tube([(-1.62, y + 0.32, 1.34), (-1.62, y + 0.1, 1.38), (-1.62, y - 0.5, 1.30)], 0.010, a, seg=8, bend=0.05)
    P.cyl((-1.2, 0.35, 1.38), (2.2, 0.35, 1.38), 0.055, r, seg=14); [P.lathe([(0.055, -0.012), (0.10, -0.012), (0.10, 0.012), (0.055, 0.012)], (x, 0.35, 1.38), 'x', r, seg=18) for x in (-0.6, 0.6, 1.8)]; P.cyl((0.2, 0.35, 1.38), (0.2, 0.62, 1.38), 0.018, a, seg=8); P.lathe([(0.10, -0.012), (0.125, 0), (0.10, 0.012), (0.088, 0)], (0.2, 0.62, 1.38), 'y', r, seg=20); [P.tube([(0.2, 0.62, 1.38), (0.2 + 0.11 * math.cos(t), 0.62, 1.38 + 0.11 * math.sin(t))], 0.008, r, seg=6) for t in (0, 1.57, 3.14, 4.71)]


def _tank(n, seed, whole):
    P = K.prop(n, tile=480, lods=(0.4, 0.14), seed=seed); w = steel('tk', (0.17, 0.185, 0.185), rust=0.12); a = alu(); k = dark(); lb = deco('tkl', (0.17, 0.185, 0.185), 'lb_spec', (0, 0.20, 0.47), 0.40, 0.18)
    P.box(-0.48, 0, -0.48, 0.48, 0.36, 0.47, lb, bev=0.012, seg=3); P.lathe([(0.30, 0.36), (0.42, 0.36), (0.42, 0.42), (0.37, 0.44), (0.30, 0.44)], (0, 0, 0), 'y', a, seg=32); P.tube([(-0.40, 0.10, -0.40), (-0.40, 0.70 if whole else 0.62, -0.40)], 0.030, a, seg=10)
    if whole:
        P.cyl((0, 0.40, 0), (0, 2.0, 0), 0.355, mat('lb_fluid', None, base=(0.055, 0.17, 0.135), rough=0.08, rvar=0.05, grime=0.35, streak=0.35, noisec=0.3), seg=36); P.lathe([(0.30, 0), (0.42, 0), (0.42, 0.07), (0.38, 0.10), (0.38, 0.22), (0.28, 0.32), (0, 0.33)], (0, 1.98, 0), 'y', w, seg=32); P.lathe([(0.355, 0), (0.372, 0), (0.372, 0.03), (0.355, 0.03)], (0, 1.18, 0), 'y', a, seg=36)
        [P.cyl((0.40 * math.cos(t), 0.40, 0.40 * math.sin(t)), (0.40 * math.cos(t), 2.0, 0.40 * math.sin(t)), 0.012, a, seg=8) for t in (0.6, 2.54, 3.9, 5.5)]; P.tube([(-0.40, 0.70, -0.40), (-0.40, 2.12, -0.40), (-0.2, 2.22, -0.2)], 0.030, a, seg=10, bend=0.1); P.box(0.28, 0.80, 0.34, 0.46, 1.10, 0.44, w, bev=0.006); P.box(0.30, 0.96, 0.438, 0.44, 1.07, 0.444, lamp((0.03, 0.10, 0.07), 'tks'), bev=0.001)
    else:
        g = glass(); R = P.R
        for i in range(17):
            t = i / 17 * 2 * PI; h = 0.10 + 0.32 * R.random() ** 1.6; c, s_ = math.cos(t), math.sin(t); c2, s2 = math.cos(t + 0.37), math.sin(t + 0.37); q = 0.355
            P.tube([(q * c, 0.44, q * s_), (q * c, 0.44 + h, q * s_)], 0.004, g, seg=4); P.grid(lambda u, v, t=t, h=h: (q * math.cos(t + u * 0.37), 0.43 + v * h * (1 - 0.6 * abs(u - 0.4)), q * math.sin(t + u * 0.37)), 3, 2, g, thick=0.006)
        P.lathe([(0, 0.37), (0.33, 0.37), (0.33, 0.385), (0, 0.39)], (0, 0, 0), 'y', mat('lb_sludge', None, base=(0.030, 0.050, 0.036), rough=0.15, noisec=0.4), seg=28)


@prop
def spectank(): """Specimen tank, still full, the lamp under it dead (0.96 x 2.31 x 0.96)."""; _tank('spectank', 16, True)
@prop
def spectank_b(): """The same tank, smashed (0.96 x 0.85 x 0.96)."""; _tank('spectank_b', 17, False)


@prop
def gasbottle():
    """Tall gas cylinder with cap and valve, chained (0.26 x 1.50 x 0.26)."""
    P = K.prop('gasbottle', tile=256, lods=(0.4, 0.15), seed=18); s = steel('gb', (0.36, 0.36, 0.34), rust=0.3, streak=0.25, tint=True); a = alu(); P.lathe([(0, 0), (0.112, 0), (0.118, 0.02), (0.118, 1.20), (0.105, 1.28), (0.065, 1.345), (0.045, 1.37), (0.045, 1.39), (0, 1.39)], (0, 0, 0), 'y', s, seg=24); P.cyl((0, 1.385, 0), (0, 1.47, 0), 0.016, a, seg=10); P.lathe([(0, 0), (0.032, 0), (0.034, 0.018), (0, 0.02)], (0, 1.47, 0), 'y', mat('lb_dark', None), seg=14); P.cyl((0, 1.43, 0), (0, 1.43, 0.07), 0.013, a, seg=8)
    P.tube([(-0.128, 0.92, -0.05), (-0.09, 0.90, 0.09), (0, 0.885, 0.128), (0.09, 0.90, 0.09), (0.128, 0.92, -0.05)], 0.006, iron(), seg=6, bend=0.05)


@prop
def gatepost():
    """Entrance gate pedestal: steel case, card reader, glass wing folded in (0.28 x 1.04 x 1.42)."""
    P = K.prop('gatepost', tile=320, lods=(0.4, 0.14), seed=19); s = steel('gp', (0.33, 0.34, 0.335), metal=0.7, rough=0.4, rust=0.04); k = dark(); P.box(-0.12, 0.03, -0.70, 0.12, 0.98, 0.70, s, bev=0.030, seg=4); P.box(-0.105, 0, -0.68, 0.105, 0.03, 0.68, k, bev=0); P.box(-0.135, 0.98, -0.71, 0.135, 1.02, 0.71, k, bev=0.012, seg=3)
    [P.box(-0.07, 1.018, z - 0.09, 0.07, 1.030, z + 0.09, lamp((0.06, 0.07, 0.08), 'rd'), bev=0.003) for z in (-0.50, 0.50)]; P.box(-0.122, 0.20, -0.02, 0.122, 0.90, 0.02, k, bev=0); P.box(0.10, 0.24, -0.008, 0.145, 0.90, 0.008, glass(), bev=0.004); [P.box(-0.05, 0.86, z, 0.05, 0.92, z + (0.004 if z > 0 else -0.004), lamp((0.03, 0.16, 0.06), 'ga'), bev=0) for z in (-0.70, 0.70)]


@prop
def console():
    """Radio operator's position: sloping desk with keys, instrument panel, handset, headphones (1.20 x 1.48 x 0.75)."""
    P = K.prop('console', tile=448, lods=(0.4, 0.14), seed=20); g = steel('co', (0.155, 0.185, 0.155), rust=0.10); k = dark(); a = alu(); m = deco('cop', (0.10, 0.12, 0.11), 'lb_radio', (0, 1.17, -0.10), 1.08, 0.50)
    P.box(-0.60, 0.05, -0.375, 0.60, 0.72, 0.10, g, bev=0.008); P.box(-0.57, 0, -0.35, 0.57, 0.05, 0.05, k, bev=0); [P.box(x0, 0.0, 0.10, x1, 0.74, 0.34, g, bev=0.008) for x0, x1 in ((-0.60, -0.55), (0.55, 0.60))]; P.box(-0.60, 0.72, -0.375, 0.60, 0.76, 0.375, g, bev=0.010, seg=3); P.box(-0.60, 0.76, -0.375, 0.60, 1.48, -0.115, g, bev=0.012, seg=3); P.box(-0.565, 0.90, -0.12, 0.565, 1.44, -0.10, m, bev=0.003)
    [P.lathe([(0, 0), (0.017, 0), (0.014, 0.022), (0, 0.024)], (-0.50 + i * 0.090, 0.93, -0.10), 'z', k, seg=12) for i in range(12)]; P.xform(P.box(-0.45, 0, -0.10, 0.10, 0.022, 0.10, k, bev=0.006), rot=(0.10, 0, 0), loc=(0, 0.765, 0.14)); [P.box(-0.43 + i * 0.045, 0.782, 0.06 + j * 0.045, -0.395 + i * 0.045, 0.800 - j * 0.004, 0.095 + j * 0.045, a if (i + j) % 6 else lamp((0.30, 0.05, 0.03), 'ck'), bev=0.003) for i in range(12) for j in range(4)]
    P.tube([(0.26, 0.80, 0.10), (0.26, 0.82, 0.20), (0.26, 0.80, 0.30)], 0.016, k, seg=10, bend=0.03); [P.lathe([(0, 0), (0.030, 0), (0.026, 0.028), (0, 0.03)], (0.26, 0.768, z), 'y', k, seg=14) for z in (0.09, 0.31)]; P.tube([(0.26, 0.775, 0.32), (0.34, 0.768, 0.34), (0.42, 0.768, 0.22), (0.40, 0.80, 0.0), (0.38, 0.95, -0.10)], 0.005, k, seg=6, bend=0.06)
    P.tube([(0.44 + 0.075 * math.cos(t), 0.785 + 0.005 * math.sin(t * 2), 0.20 + 0.085 * math.sin(t)) for t in [n / 10 * PI for n in range(11)]], 0.007, k, seg=6); [P.lathe([(0, 0), (0.036, 0), (0.036, 0.024), (0, 0.028)], (0.44 + s * 0.075, 0.762, 0.20), 'y', k, seg=16) for s in (-1, 1)]


if __name__ == '__main__': K.run(SET, ARGS)
