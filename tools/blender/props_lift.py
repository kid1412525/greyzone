"""フォークリフト (2.5 t counterbalance) -> public/models/props/lift.glb: takes the place of the one in trucks.glb (src/prop-models.js: the later pack wins).
    blender -b --factory-startup --python tools/blender/props_lift.py -- [preview] [all]      (decals.py first)
Eleven years by the sea: chalked ochre paint, rust from every edge, a cast weight with corners, solid tyres with lugs, a gas bottle, hoses. Tail -1.47, mast 0.94 … 1.08, forks to 2.12, 2.24 high. Front = +z."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('lift', size=1024)
B, L_, R_ = (0, 0, -1), (-1, 0, 0), (1, 0, 0)


def tyre(P, r, w, rub, rim, dark, hub, lugs):
    """Solid industrial tyre: square shoulders, deep lugs, a pressed rim with a deep dish. Axis x, outer face +x."""
    ri = r * 0.60; a = w / 2
    P.lathe([(ri - 0.004, -a * 0.86), (ri + 0.014, -a), (r * 0.90, -a), (r - 0.020, -a * 0.90), (r - 0.020, a * 0.90), (r * 0.90, a), (ri + 0.030, a), (ri + 0.022, a * 0.92), (ri - 0.004, a * 0.86)], (0, 0, 0), 'x', rub, seg=36, sharp=30, cap=False)
    for i in range(lugs):
        for s in (1, -1):
            b = P.box(s * 0.012, r - 0.030, -0.030, s * a * 0.985, r, 0.030, rub, bev=0.004, seg=1); P.xform(b, rot=(0, s * 0.42, 0), pivot=(s * a * 0.5, r, 0)); P.xform(b, rot=((i + (0.5 if s > 0 else 0)) * 2 * PI / lugs, 0, 0))
    P.lathe([(ri + 0.006, a * 0.84), (ri + 0.004, a * 0.94), (ri - 0.012, a * 0.94), (ri - 0.020, a * 0.55), (ri * 0.80, a * 0.30), (ri * 0.52, a * 0.34), (ri * 0.46, a * 0.62), (ri * 0.40, a * 0.66), (0, a * 0.66)], (0, 0, 0), 'x', rim, seg=32, sharp=28, cap=False)
    for i in range(6): t = i * PI / 3; P.cyl((a * 0.30, ri * 0.66 * math.cos(t), ri * 0.66 * math.sin(t)), (a * 0.30 + 0.022, ri * 0.66 * math.cos(t), ri * 0.66 * math.sin(t)), 0.014, hub, seg=6)
    P.cyl((-a * 0.86, 0, 0), (a * 0.2, 0, 0), ri * 0.92, dark, seg=20)


def forklift():
    P = K.prop('forklift', tile=1000, lods=(0.42, 0.12), seed=77); P.views = ((0.75, 0.30), (-2.4, 0.28), (2.2, 0.35), (1.57, 0.12)); P.margin = 1.5
    nm = dict(img=decal('fork_name'), w=0.50, h=0.131, a=0.9, worn=0.55)
    ye = mat('lf_y', None, base=(0.33, 0.185, 0.045), rough=0.70, rvar=0.2, noisec=0.32, wear=0.95, wearc=(0.115, 0.058, 0.034), wearm=0.0, wearr=0.9, edge=0.009, grime=0.85, aod=0.10, rust=0.60, rustsc=3.4, streak=0.65, streakc=(0.095, 0.042, 0.020), ground=0.65, groundh=0.62, groundc=(0.085, 0.070, 0.052), dent=0.004,
             decals=[dict(nm, at=(0.57, 0.90, -0.56), n=R_), dict(nm, at=(-0.57, 0.90, -0.56), n=L_)])
    cw = mat('lf_cw', None, base=(0.056, 0.058, 0.058), rough=0.80, noisec=0.25, wear=0.8, wearc=(0.120, 0.062, 0.036), wearm=0.0, wearr=0.9, edge=0.010, grime=0.7, rust=0.55, rustsc=3.0, streak=0.5, streakc=(0.12, 0.055, 0.028), bump=0.0016, bumpsc=95, ground=0.5, groundh=0.6, groundc=(0.085, 0.070, 0.052),
             decals=[dict(img=decal('hazard'), at=(0, 0.985, -1.45), n=B, w=0.92, h=0.105, a=0.85, worn=0.65, depth=0.2, ncos=0.7)])
    fr = mat('lf_fr', None, base=(0.040, 0.041, 0.042), rough=0.66, wear=0.8, wearc=(0.125, 0.065, 0.038), wearm=0.0, wearr=0.9, edge=0.006, grime=0.6, rust=0.56, rustsc=6, streak=0.4)
    st = mat('lf_st', None, base=(0.085, 0.080, 0.076), metal=0.45, rough=0.60, wear=0.7, wearc=(0.26, 0.25, 0.24), wearm=0.8, rust=0.66, rustsc=5, grime=0.8, streak=0.3); chrome = mat('lf_chr', None, base=(0.42, 0.42, 0.41), metal=0.9, rough=0.3, rust=0.3, rustsc=14, grime=0.5)
    seatm = mat('lf_seat', None, base=(0.026, 0.026, 0.027), rough=0.62, noisec=0.3, wear=0.7, wearc=(0.22, 0.17, 0.09), wearm=0, wearr=0.95, edge=0.012, grime=0.7); pl = mat('lf_pl', None, base=(0.022, 0.022, 0.023), rough=0.7, grime=0.7, wear=0.4, wearc=(0.07, 0.07, 0.07), wearm=0); dk = mat('lf_dk', None, base=(0.010, 0.010, 0.010), rough=0.92, grime=0.6)
    gas = mat('lf_gas', None, base=(0.20, 0.215, 0.20), rough=0.65, wear=0.8, wearc=(0.14, 0.07, 0.04), wearm=0, wearr=0.9, rust=0.60, rustsc=5, grime=0.8, streak=0.5); lens = mat('lf_lens', None, base=(0.26, 0.265, 0.25), rough=0.3, grime=0.8); amb = mat('lf_amb', None, base=(0.40, 0.12, 0.015), rough=0.35, grime=0.7); red = mat('lf_red', None, base=(0.22, 0.018, 0.014), rough=0.35, grime=0.7)
    rub = mat('lf_rub', None, base=(0.024, 0.024, 0.024), rough=0.92, noisec=0.3, wear=0.7, wearc=(0.075, 0.070, 0.062), wearm=0, wearr=0.97, edge=0.006, grime=0.9, bump=0.0006, bumpsc=120); rim = mat('lf_rim', None, base=(0.21, 0.20, 0.17), rough=0.75, wear=0.8, wearc=(0.14, 0.07, 0.035), wearm=0, wearr=0.9, rust=0.66, rustsc=7, grime=0.95, aod=0.06)
    F = (0.47, 0.34, 0.56, 0.34, 0.28); H = (0.46, 0.27, -0.96, 0.27, 0.23)      # x, y, z of the hub, radius, width: driven wheels in front, the small ones that steer behind
    arch = lambda sx, W, d: P.lathe([(0, -0.18), (W[3] + d, -0.18), (W[3] + d, 0.30), (0, 0.30)], (sx * (W[0] + 0.0), W[1], W[2]), 'x', dk, seg=36, part='', cap=True) if sx > 0 else P.lathe([(0, -0.30), (W[3] + d, -0.30), (W[3] + d, 0.18), (0, 0.18)], (sx * W[0], W[1], W[2]), 'x', dk, seg=36, part='', cap=True)
    # frame with the step up to the seat, the fenders over the driven wheels
    b = P.prism([(-1.00, 0.24), (0.88, 0.24), (0.90, 0.30), (0.90, 0.72), (0.84, 0.80), (0.20, 0.80), (0.15, 0.74), (0.15, 0.47), (-0.16, 0.47), (-0.16, 0.98), (-0.21, 1.03), (-1.00, 1.05)], 'x', -0.57, 0.57, ye, bev=0.010, seg=2)
    P.cut(b, arch(1, F, 0.045), arch(-1, F, 0.045), arch(1, H, 0.05), arch(-1, H, 0.05))
    P.box(-0.575, 0.468, -0.155, 0.575, 0.482, 0.145, st, bev=0.003); [P.box(-0.56, 0.482, -0.14 + i * 0.045, 0.56, 0.487, -0.125 + i * 0.045, st, bev=0.001, seg=1) for i in range(6)]
    # the weight: one casting, corners cut, grille and the pin for towing
    b = P.prism([(-1.00, 0.30), (-1.36, 0.30), (-1.45, 0.42), (-1.47, 0.62), (-1.47, 0.86), (-1.44, 1.07), (-1.40, 1.10), (-1.00, 1.10)], 'x', -0.585, 0.585, cw, bev=0.016, seg=2)
    cs = [P.box(sx * 0.50, 0.1, -1.72, sx * 0.80, 1.3, -1.42, cw, bev=0, rot=(0, sx * 0.72, 0), pivot=(sx * 0.585, 0.7, -1.33), part='') for sx in (1, -1)] + [P.box(-0.27, 0.70 + i * 0.047, -1.60, 0.27, 0.722 + i * 0.047, -1.40, dk, bev=0, part='') for i in range(4)] + [P.box(-0.075, 0.44, -1.60, 0.075, 0.60, -1.38, dk, bev=0, part='')]
    P.cut(b, arch(1, H, 0.05), arch(-1, H, 0.05), *cs); P.cyl((0, 0.40, -1.425), (0, 0.66, -1.425), 0.014, st, seg=10); P.lathe([(0.026, 0), (0.026, 0.010), (0, 0.012)], (0, 0.66, -1.425), 'y', st, seg=12)
    for sx in (1, -1): P.box(sx * 0.44, 0.88, -1.465, sx * 0.34, 0.935, -1.482, pl, bev=0.004); P.box(sx * 0.435, 0.887, -1.480, sx * 0.392, 0.928, -1.490, red, bev=0.003); P.box(sx * 0.388, 0.887, -1.480, sx * 0.345, 0.928, -1.490, amb, bev=0.003)
    # hood: lid with its gap, louvres in the sides, latch; the bottle strapped across the weight
    P.box(-0.50, 1.045, -0.98, 0.50, 1.085, -0.20, fr, bev=0.010, seg=2)
    for sx in (1, -1):
        for i in range(6): P.xform(P.box(sx * 0.565, 0.60 + i * 0.034, -0.62, sx * 0.580, 0.622 + i * 0.034, -0.34, fr, bev=0.002, seg=1), rot=(0, 0, sx * 0.35), pivot=(sx * 0.57, 0.61 + i * 0.034, 0))
        P.box(sx * 0.568, 0.94, -0.30, sx * 0.584, 0.985, -0.23, st, bev=0.004)
    P.lathe([(0, -0.40), (0.07, -0.395), (0.125, -0.36), (0.142, -0.31), (0.142, 0.27), (0.125, 0.325), (0.07, 0.36), (0.05, 0.365), (0.05, 0.40), (0, 0.40)], (0, 1.262, -1.23), 'x', gas, seg=24, sharp=40); P.cyl((0.36, 1.262, -1.23), (0.36, 1.33, -1.23), 0.012, st, seg=8); P.tube([(0.40, 1.262, -1.23), (0.47, 1.25, -1.20), (0.48, 1.12, -1.08), (0.44, 1.07, -0.98)], 0.010, pl, seg=6, bend=0.05)
    for x in (-0.20, 0.17): P.lathe([(0.1425, -0.020), (0.1475, -0.020), (0.1475, 0.020), (0.1425, 0.020)], (x, 1.262, -1.23), 'x', st, seg=24, cap=False); P.box(x - 0.03, 1.095, -1.36, x + 0.03, 1.145, -1.10, fr, bev=0.004)
    # seat, steering, levers, pedals
    P.box(-0.25, 1.085, -0.74, 0.25, 1.115, -0.26, fr, bev=0.004); P.box(-0.24, 1.11, -0.74, 0.24, 1.205, -0.25, seatm, bev=0.030, seg=3); [P.xform(P.box(x0, 1.19, -0.80, x1, 1.60, -0.70, seatm, bev=0.030, seg=3), rot=(-0.17, 0, 0), pivot=(0, 1.2, -0.75)) for x0, x1 in ((-0.23, 0.23),)]; [P.box(sx * 0.235, 1.19, -0.72, sx * 0.285, 1.27, -0.38, seatm, bev=0.014) for sx in (1, -1)]
    P.box(-0.555, 0.78, 0.62, 0.555, 1.08, 0.78, ye, bev=0.012); P.box(-0.50, 1.075, 0.60, 0.50, 1.105, 0.79, fr, bev=0.006); P.box(-0.20, 1.10, 0.62, 0.02, 1.17, 0.70, pl, bev=0.008); P.box(-0.185, 1.112, 0.614, 0.005, 1.158, 0.622, lens, bev=0.002)
    c0 = (-0.02, 1.30, 0.36); P.tube([(c0[0] + 0.165 * math.cos(a), c0[1] + 0.165 * math.sin(a) * 0.55, c0[2] - 0.165 * math.sin(a) * 0.83) for a in [i * PI / 10 for i in range(20)]], 0.012, pl, seg=6, closed=True); P.tube([c0, (-0.02, 1.02, 0.62)], 0.024, fr, seg=10); [P.tube([c0, (c0[0] + 0.16 * math.cos(a), c0[1] + 0.16 * math.sin(a) * 0.55, c0[2] - 0.16 * math.sin(a) * 0.83)], 0.009, pl, seg=5) for a in (0.5, 2.6, 4.7)]
    for x in (0.24, 0.30, 0.36): P.tube([(x, 1.09, 0.66), (x, 1.27, 0.57)], 0.006, chrome, seg=6); P.lathe([(0, -0.018), (0.014, -0.012), (0.016, 0.004), (0.010, 0.016), (0, 0.018)], (x, 1.28, 0.565), 'y', pl, seg=8)
    # overhead guard: square tube, bars across; lamps on brackets
    q = 0.030
    for sx in (1, -1):
        X = sx * 0.515
        for a, c in (((1.06, 0.72), (2.115, 0.34)), ((1.06, -1.04), (2.115, -0.94))): P.prism([(a[1] - q, a[0]), (a[1] + q, a[0]), (c[1] + q, c[0]), (c[1] - q, c[0])], 'x', X - q, X + q, fr, bev=0.006)
        P.box(X - q, 2.105, -0.99, X + q, 2.165, 0.39, fr, bev=0.008)
        P.box(X - 0.020, 1.10, -1.07, X + 0.020, 1.13, 0.0, fr, bev=0.004) if False else None
        P.box(sx * 0.545, 1.80, 0.405, sx * 0.40, 1.815, 0.47, fr, bev=0.003); P.lathe([(0.035, -0.05), (0.066, -0.035), (0.075, 0.018), (0.075, 0.030), (0.064, 0.032)], (sx * 0.455, 1.89, 0.475), 'z', fr, seg=18); P.lathe([(0.066, 0.022), (0.030, 0.032), (0, 0.034)], (sx * 0.455, 1.89, 0.475), 'z', lens, seg=18)
    for z in (-0.985, 0.33): P.box(-0.50, 2.110, z, 0.50, 2.160, z + 0.055, fr, bev=0.006)
    for i in range(8): P.box(-0.50, 2.118, -0.84 + i * 0.142, 0.50, 2.152, -0.822 + i * 0.142, fr, bev=0.003, seg=1)
    P.lathe([(0.058, 0), (0.058, 0.030), (0.050, 0.034), (0.048, 0.085), (0.030, 0.105), (0, 0.108)], (0.34, 2.16, -0.90), 'y', amb, seg=14)
    # mast: channels, cross heads, lift cylinders, chains, hoses; tilt cylinders; carriage with its rest; forks
    for sx in (1, -1):
        for x0, z0, z1, y1 in ((0.385, 0.945, 1.075, 2.20), (0.300, 0.965, 1.055, 2.12)):
            P.box(sx * (x0 + 0.062), 0.06, z0, sx * (x0 + 0.080), y1, z1, st, bev=0.003); [P.box(sx * x0, 0.06, z, sx * (x0 + 0.070), y1, z + 0.018, st, bev=0.003) for z in (z0, z1 - 0.018)]
        P.cyl((sx * 0.235, 0.14, 0.965), (sx * 0.235, 1.28, 0.965), 0.036, fr, seg=14); P.cyl((sx * 0.235, 1.28, 0.965), (sx * 0.235, 1.33, 0.965), 0.043, fr, seg=14); P.cyl((sx * 0.235, 1.33, 0.965), (sx * 0.235, 2.08, 0.965), 0.022, chrome, seg=12)
        P.cyl((sx * 0.11, 2.03, 0.985), (sx * 0.15, 2.03, 0.985), 0.045, st, seg=16); [P.box(sx * 0.13 - 0.013, 0.42 + i * 0.080, 1.022, sx * 0.13 + 0.013, 0.480 + i * 0.080, 1.034, st, bev=0.002, seg=1) for i in range(20)]
        P.cyl((sx * 0.46, 0.52, 0.72), (sx * 0.46, 0.80, 0.955), 0.030, fr, seg=12)
        P.tube([(sx * 0.06, 0.60, 1.03), (sx * 0.06, 1.90, 1.00), (sx * 0.055, 1.99, 0.96), (sx * 0.05, 1.90, 0.92), (sx * 0.05, 0.50, 0.90)], 0.010, pl, seg=6, bend=0.04)
    for y, h in ((0.10, 0.10), (1.18, 0.07), (2.09, 0.11)): P.box(-0.46, y, 0.925 if y < 2 else 0.95, 0.46, y + h, 0.950 if y < 2 else 1.07, st, bev=0.005)
    for y in (0.14, 0.50): P.box(-0.53, y, 1.085, 0.53, y + 0.11, 1.130, st, bev=0.006)
    for x in (-0.505, -0.25, 0.0, 0.25, 0.505): P.box(x - 0.016, 0.16, 1.090, x + 0.016, 1.20, 1.118, fr, bev=0.004)
    P.box(-0.52, 1.19, 1.088, 0.52, 1.235, 1.122, fr, bev=0.005)
    for x in (-0.33, 0.33): P.prism([(1.130, 0.045), (2.09, 0.055), (2.12, 0.062), (2.12, 0.068), (1.95, 0.086), (1.215, 0.100), (1.182, 0.130), (1.172, 0.66), (1.130, 0.66)], 'x', x - 0.062, x + 0.062, st, bev=0.004)
    P.cur = 'wa'; tyre(P, F[3], F[4], rub, rim, dk, st, 16); P.cur = 'wb'; tyre(P, H[3], H[4], rub, rim, dk, st, 14)
    P.use('forklift', 'body'); [P.use('forklift', 'wa', loc=(sx * F[0], F[1], F[2]), rot=(0.2, 0 if sx > 0 else PI, 0)) for sx in (1, -1)]; [P.use('forklift', 'wb', loc=(sx * H[0], H[1], H[2]), rot=(0.5, (0 if sx > 0 else PI) + 0.16, 0)) for sx in (1, -1)]


if __name__ == '__main__': K.run({'forklift': forklift}, ARGS)
