"""Rail pack -> public/models/props/rail.glb: bogie wagons (13 m: covered, covered with its doors open, gondola, flat, tank), diesel shunter, track panel, buffer stop.
    blender -b --factory-startup --python tools/blender/props_rail.py -- [preview] [name…|all]
Long axis = x, floor 1.0 m, rail head 0.28 m, gauge as in src/maps/outskirts-b.js railYard() (its colliders)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('rail', size=2048)
F, B, U = (0, 0, 1), (0, 0, -1), (0, 1, 0)
R180 = (0, PI, 0)
STEEL = dict(tint=True, rough=0.62, rvar=0.2, wear=0.7, wearc=(0.20, 0.105, 0.062), wearm=0.1, wearr=0.85, edge=0.008, grime=0.7, aod=0.16, rust=0.40, rustsc=2.0, streak=0.55, streakc=(0.09, 0.048, 0.030), ground=0.45, groundh=1.6, noisec=0.18, dent=0.006)


def mats():
    return dict(under=mat('rl_under', None, base=(0.034, 0.030, 0.027), rough=0.88, grime=0.6, rust=0.55, rustsc=3.5, ground=0.5, groundh=0.7), wheel=mat('rl_wheel', None, base=(0.085, 0.055, 0.040), rough=0.8, metal=0.3, rust=0.75, rustsc=6, grime=0.5, wear=0.6, wearc=(0.40, 0.39, 0.37), wearr=0.3),
                roof=mat('rl_roof', None, base=(0.115, 0.105, 0.095), rough=0.8, rust=0.6, rustsc=1.8, grime=0.7, noisec=0.25), wood=mat('rl_wood', 'weathered_planks', 1.2, base=(0.17, 0.125, 0.080), rough=0.92, grime=0.8), glass=mat('rl_glass', None, base=(0.018, 0.022, 0.024), rough=0.07, grime=0.35), blk=mat('rl_blk', None, base=(0.02, 0.02, 0.02), rough=0.7, grime=0.6))


def wagons():
    P = K.prop('wagons', tile=1408, lods=(0.34, 0.08), seed=91); M = mats(); P.dens.update(under=0.55, bogie=0.7, roof=0.5, gin=0.4, floor=0.45, tank=0.85)
    L, h2 = 13.0, 6.5
    # bogie: two wheelsets, pressed side frames, springs, brake gear
    P.cur = 'bogie'
    for x in (-0.9, 0.9):
        P.cyl((x, 0.72, -0.98), (x, 0.72, 0.98), 0.075, M['wheel'], seg=12)
        for s in (1, -1): P.lathe([(0.10, -0.09), (0.12, -0.075), (0.36, -0.045), (0.40, -0.07), (0.470, -0.07), (0.472, -0.045), (0.445, -0.030), (0.440, 0.060), (0.40, 0.062), (0.36, 0.030), (0.12, 0.055), (0.10, 0.07)], (x, 0.72, s * 0.72), 'z', M['wheel'], seg=32, sharp=40, cap=False) if s > 0 else P.lathe([(0.10, 0.09), (0.12, 0.075), (0.36, 0.045), (0.40, 0.07), (0.470, 0.07), (0.472, 0.045), (0.445, 0.030), (0.440, -0.060), (0.40, -0.062), (0.36, -0.030), (0.12, -0.055), (0.10, -0.07)], (x, 0.72, s * 0.72), 'z', M['wheel'], seg=32, sharp=40, cap=False)
    for s in (1, -1):
        P.prism([(-1.35, 0.62), (-1.28, 0.55), (-0.55, 0.52), (-0.40, 0.36), (0.40, 0.36), (0.55, 0.52), (1.28, 0.55), (1.35, 0.62), (1.35, 0.84), (1.15, 0.90), (0.55, 0.88), (0.40, 0.80), (-0.40, 0.80), (-0.55, 0.88), (-1.15, 0.90), (-1.35, 0.84)], 'z', s * 0.96 - 0.05, s * 0.96 + 0.05, M['under'], bev=0.015)
        for x in (-0.9, 0.9): P.box(x - 0.14, 0.60, s * 1.0, x + 0.14, 0.86, s * 1.13, M['under'], bev=0.03, seg=3); P.lathe([(0.10, 0), (0.10, 0.03), (0, 0.04)], (x, 0.72, s * 1.13), 'z', M['wheel'], seg=14) if s > 0 else P.lathe([(0.10, 0), (0.10, -0.03), (0, -0.04)], (x, 0.72, s * 1.13), 'z', M['wheel'], seg=14)
        for x in (-0.16, 0.16): P.tube([(x + 0.085 * math.cos(a), 0.42 + 0.33 * a / (10 * PI), s * 1.0 + 0.085 * math.sin(a)) for a in [i * PI / 5 for i in range(51)]], 0.018, M['wheel'], seg=5)
    P.box(-0.35, 0.50, -0.95, 0.35, 0.78, 0.95, M['under'], bev=0.02); P.box(-1.3, 0.62, -0.2, -0.4, 0.70, 0.2, M['under'], bev=0.01); P.box(0.4, 0.62, -0.2, 1.3, 0.70, 0.2, M['under'], bev=0.01)
    # underframe with buffers beams, couplers, brake cylinder, steps
    P.cur = 'under'; [P.box(-h2 + 0.1, 0.72, s * 0.32 - 0.05, h2 - 0.1, 0.99, s * 0.32 + 0.05, M['under'], bev=0.01) for s in (1, -1)]; [P.box(-h2 + 0.05, 0.80, s * 1.36 - 0.05, h2 - 0.05, 1.0, s * 1.36 + 0.05, M['under'], bev=0.01) for s in (1, -1)]; [P.box(x - 0.05, 0.80, -1.35, x + 0.05, 0.98, 1.35, M['under'], bev=0.008) for x in (-5.2, -2.6, -1.3, 0, 1.3, 2.6, 5.2)]
    for s in (1, -1):
        P.box(s * (h2 - 0.02) - 0.06, 0.70, -1.40, s * (h2 - 0.02) + 0.06, 1.02, 1.40, M['under'], bev=0.012); P.box(s * h2, 0.76, -0.12, s * (h2 + 0.26), 0.94, 0.12, M['wheel'], bev=0.03); P.prism([(s * (h2 + 0.22), -0.16), (s * (h2 + 0.46), -0.17), (s * (h2 + 0.50), -0.06), (s * (h2 + 0.40), 0.02), (s * (h2 + 0.44), 0.14), (s * (h2 + 0.26), 0.18)], 'y', 0.72, 0.98, M['wheel'], bev=0.02)
        P.tube([(s * (h2 + 0.02), 0.72, 0.62), (s * (h2 + 0.18), 0.60, 0.60), (s * (h2 + 0.26), 0.42, 0.56)], 0.028, M['blk'], seg=6, bend=0.1); [P.tube([(s * (h2 - 0.25), 0.80, q * 1.40), (s * (h2 - 0.25), 0.42, q * 1.44), (s * (h2 - 0.62), 0.42, q * 1.44), (s * (h2 - 0.62), 0.80, q * 1.40)], 0.016, M['under'], seg=5, bend=0.03) for q in (1, -1)]
    P.cyl((-0.9, 0.68, 0.62), (0.3, 0.68, 0.62), 0.20, M['under'], seg=16, bev=0.02); P.cyl((0.9, 0.66, -0.6), (1.7, 0.66, -0.6), 0.16, M['under'], seg=14, bev=0.02); P.tube([(-2.4, 0.62, 0.5), (2.4, 0.62, 0.5)], 0.02, M['under'], seg=5); P.lathe([(0.15, 0), (0.17, 0.01), (0.17, 0.03), (0.15, 0.04)], (2.2, 0.72, 1.42), 'z', M['wheel'], seg=18, cap=False); [P.tube([(2.2 - 0.15 * math.cos(a), 0.72 - 0.15 * math.sin(a), 1.44), (2.2 + 0.15 * math.cos(a), 0.72 + 0.15 * math.sin(a), 1.44)], 0.010, M['wheel'], seg=5) for a in (0, 1.05, 2.1)]
    P.cur = 'floor'; P.box(-h2 + 0.03, 0.985, -1.44, h2 - 0.03, 1.018, 1.44, M['wood'], bev=0, grain='z')
    # covered wagon: one side in three parts (ribbed wall left / right of the door, the door itself), ends, arched roof
    bx = mat('rl_box', None, base=(0.70, 0.70, 0.70), **STEEL); bs = mat('rl_boxs', None, base=(0.70, 0.70, 0.70), **STEEL)
    def wall(part, x0, x1, m):
        P.cur = part; n = max(1, round((x1 - x0) / 0.85)); P.box(x0, 1.0, 1.445, x1, 3.80, 1.465, m, bev=0); P.box(x0, 1.0, 1.46, x1, 1.14, 1.50, m, bev=0.008); P.box(x0, 3.66, 1.46, x1, 3.82, 1.505, m, bev=0.008)
        for i in range(n + 1): x = lerp(x0 + 0.05, x1 - 0.05, i / n); P.prism([(x - 0.05, 1.462), (x - 0.032, 1.500), (x + 0.032, 1.500), (x + 0.05, 1.462)], 'y', 1.12, 3.68, m, bev=0.004, seg=1)
        for i in range(n):
            x = lerp(x0 + 0.05, x1 - 0.05, (i + 0.5) / n); [P.box(x - 0.30, y, 1.462, x + 0.30, y + 0.05, 1.474, m, bev=0.004, seg=1) for y in (1.55, 2.05, 2.55, 3.05)]
    wall('wl', -h2, -1.35, bs); wall('wr', 1.35, h2, bx)
    P.cur = 'door'; P.box(-1.40, 1.08, 1.505, 1.40, 3.72, 1.535, bx, bev=0.006); [P.box(x - 0.04, 1.10, 1.53, x + 0.04, 3.70, 1.556, bx, bev=0.006) for x in (-1.34, -0.68, 0, 0.68, 1.34)]; [P.box(-1.36, y, 1.53, 1.36, y + 0.07, 1.552, bx, bev=0.006) for y in (1.10, 2.0, 2.9, 3.62)]; P.box(-1.32, 2.05, 1.55, -1.20, 2.45, 1.585, M['wheel'], bev=0.01); P.tube([(-1.1, 1.9, 1.555), (-1.1, 1.9, 1.60), (-1.1, 2.3, 1.60), (-1.1, 2.3, 1.555)], 0.014, M['wheel'], seg=6, bend=0.03); [P.lathe([(0.05, 0), (0.05, 0.03), (0, 0.03)], (x, 3.76, 1.52), 'z', M['wheel'], seg=12) for x in (-1.1, 1.1)]
    P.cur = 'rail'; P.box(-1.5, 3.78, 1.505, 4.0, 3.84, 1.56, M['wheel'], bev=0.005); P.box(-1.5, 1.02, 1.505, 4.0, 1.07, 1.555, M['wheel'], bev=0.005)
    P.cur = 'end'; P.box(h2 - 0.04, 1.0, -1.47, h2 - 0.01, 3.84, 1.47, bx, bev=0); [P.prism([(z - 0.06, h2 - 0.02), (z - 0.04, h2 + 0.05), (z + 0.04, h2 + 0.05), (z + 0.06, h2 - 0.02)], 'y', 1.02, 3.80, bx, bev=0.004) if False else P.box(h2 - 0.02, 1.02, z - 0.045, h2 + 0.045, 3.82, z + 0.045, bx, bev=0.01) for z in (-1.42, -0.72, 0.0, 0.72, 1.42)]; [P.box(h2 - 0.02, y, -1.46, h2 + 0.02, y + 0.07, 1.46, bx, bev=0.008) for y in (1.02, 1.95, 2.9, 3.74)]; [P.tube([(h2 + 0.02, 1.25 + i * 0.36, 1.02), (h2 + 0.09, 1.25 + i * 0.36, 1.02), (h2 + 0.09, 1.25 + i * 0.36, 1.34), (h2 + 0.02, 1.25 + i * 0.36, 1.34)], 0.011, M['wheel'], seg=5, bend=0.02) for i in range(7)]
    P.cur = 'roof'; rp = [(1.60 * math.sin(RAD(a)), 3.70 + 0.32 * math.cos(RAD(a * 1.02))) for a in range(-78, 79, 12)]; P.grid(lambda u, v: (lerp(-h2 - 0.06, h2 + 0.06, v), rp[round(u * (len(rp) - 1))][1], rp[round(u * (len(rp) - 1))][0]), len(rp) - 1, 1, M['roof'], sharp=60, face=U, thick=0.02); [P.tube([(x, y + 0.012, z) for z, y in rp], 0.022, M['roof'], seg=5) for x in [-h2 + i * 1.3 for i in range(11)]]; P.box(-h2, 4.02, -0.22, h2, 4.05, 0.22, M['roof'], bev=0.005)
    P.cur = 'gin'; P.box(-h2 + 0.05, 1.0, -1.44, h2 - 0.05, 3.72, -1.43, M['wood'], bev=0, grain='x')                                     # inside lining (seen through open doors)
    # gondola side / end
    gn = mat('rl_gon', None, base=(0.70, 0.70, 0.70), **STEEL); P.cur = 'gside'; P.box(-h2, 1.0, 1.43, h2, 2.36, 1.455, gn, bev=0); P.box(-h2, 2.27, 1.42, h2, 2.38, 1.52, gn, bev=0.012); P.box(-h2, 1.0, 1.45, h2, 1.10, 1.50, gn, bev=0.008)
    for i in range(9): x = lerp(-h2 + 0.08, h2 - 0.08, i / 8); P.prism([(x - 0.07, 1.45), (x - 0.045, 1.53), (x + 0.045, 1.53), (x + 0.07, 1.45)], 'y', 1.02, 2.30, gn, bev=0.005, seg=1)
    for i in range(8): x = lerp(-h2 + 0.08, h2 - 0.08, (i + 0.5) / 8); P.box(x - 0.62, 1.60, 1.452, x + 0.62, 1.66, 1.468, gn, bev=0.004, seg=1); [P.lathe([(0.035, 0), (0.035, 0.03), (0, 0.03)], (x + q, 1.15, 1.47), 'z', M['wheel'], seg=8) for q in (-0.5, 0.5)]
    P.cur = 'gend'; P.box(h2 - 0.04, 1.0, -1.45, h2 - 0.01, 2.36, 1.45, gn, bev=0); [P.box(h2 - 0.02, 1.02, z - 0.05, h2 + 0.05, 2.34, z + 0.05, gn, bev=0.01) for z in (-1.38, -0.5, 0.5, 1.38)]; P.box(h2 - 0.05, 2.27, -1.48, h2 + 0.05, 2.38, 1.48, gn, bev=0.012)
    P.cur = 'gsoil'; P.grid(lambda u, v: (lerp(-h2 + 0.1, h2 - 0.1, u), 1.15 + 0.62 * max(0, math.sin(PI * u * 2.0 + 0.4)) * math.sin(PI * v) ** 0.8 + 0.09 * mnoise.noise(Vector((u * 13, v * 4, 2))), lerp(1.40, -1.40, v)), 40, 10, mat('rl_ballast', 'rusty_metal_03', 1.1, base=(0.12, 0.085, 0.060), rough=0.98, nstr=1.5, bump=0.05, bumpsc=9), sharp=80, face=U)
    # flat: low sills with stanchions
    P.cur = 'fside'; ft = mat('rl_flat', None, base=(0.16, 0.12, 0.10), **{**STEEL, 'tint': False}); P.box(-h2, 0.80, 1.38, h2, 1.02, 1.44, ft, bev=0.008); [(P.box(x - 0.06, 0.86, 1.43, x + 0.06, 1.90, 1.50, M['under'], bev=0.01), P.box(x - 0.09, 0.80, 1.43, x + 0.09, 1.0, 1.53, M['under'], bev=0.01)) for x in (-5.8, -2.9, 0, 2.9, 5.8)]
    # tank wagon barrel
    tk = mat('rl_tank', None, base=(0.70, 0.70, 0.69), **STEEL)
    P.cur = 'tank'; r = 1.34; P.lathe([(0, -6.02), (0.5, -6.0), (0.95, -5.90), (1.22, -5.72), (r, -5.48), (r, 5.48), (1.22, 5.72), (0.95, 5.90), (0.5, 6.0), (0, 6.02)], (0, 2.40, 0), 'x', tk, seg=40, sharp=40); [P.lathe([(r - 0.005, x - 0.05), (r + 0.018, x - 0.04), (r + 0.018, x + 0.04), (r - 0.005, x + 0.05)], (0, 2.40, 0), 'x', tk, seg=40, cap=False) for x in (-3.6, 0, 3.6)]; P.lathe([(0.42, 0), (0.42, 0.30), (0.48, 0.30), (0.48, 0.36), (0.20, 0.44), (0, 0.44)], (0, 3.70, 0), 'y', tk, seg=24)
    P.cur = 'tgear'; [P.box(-2.6, 3.70, s * 0.46 - 0.18, 2.6, 3.74, s * 0.46 + 0.18, M['roof'], bev=0.004) for s in (1, -1)]; [P.tube([(-2.6, 3.72, s * 0.66), (-2.6, 4.45, s * 0.66), (2.6, 4.45, s * 0.66), (2.6, 3.72, s * 0.66)], 0.018, M['wheel'], seg=6, bend=0.1) for s in (1, -1)]
    for s in (1, -1): [P.tube([(x, 0.95, s * 1.42), (x, 2.6, s * 1.46), (x, 3.74, s * 0.72)], 0.018, M['wheel'], seg=6, bend=0.4) for x in (-0.22, 0.22)]; [P.tube([(-0.22, y, s * (1.42 + 0.02 * i)), (0.22, y, s * (1.42 + 0.02 * i))], 0.012, M['wheel'], seg=5) for i, y in enumerate((1.25, 1.6, 1.95, 2.3))]
    for x in (-3.6, 3.6): P.prism([(-1.40, 1.0), (1.40, 1.0), (1.30, 2.0), (1.12, 1.72), (0.7, 1.32), (0, 1.10), (-0.7, 1.32), (-1.12, 1.72), (-1.30, 2.0)], 'x', x - 0.14, x + 0.14, M['under'], bev=0.01)
    # ---- wagons put together
    def base(o, fl=True):
        P.use(o, 'under'); [P.use(o, 'bogie', loc=(x, 0, 0)) for x in (-3.9, 3.9)]
        if fl: P.use(o, 'floor')
    def ends(o, e): P.use(o, e); P.use(o, e, rot=R180)
    o = 'wagon_box'; base(o, False); ends(o, 'end'); P.use(o, 'roof'); [P.use(o, q, rot=r) for q in ('wl', 'wr', 'door', 'rail') for r in ((0, 0, 0), R180)]
    o = 'wagon_open'; base(o); ends(o, 'end'); P.use(o, 'roof'); [P.use(o, q, rot=r) for q in ('wl', 'wr', 'rail') for r in ((0, 0, 0), R180)]; P.use(o, 'door', loc=(2.75, 0, 0)); P.use(o, 'door', loc=(-2.75, 0, 0), rot=R180)
    for r, z in (((0, 0, 0), 0), (R180, 0)): P.use(o, 'gin', loc=(0, 0, 0), rot=r) if False else None
    for x0, x1 in ((-h2, -1.35), (1.35, h2)):                                                                     # lining only beside the door openings
        k = (x1 - x0) / (2 * h2 - 0.1); c = (x0 + x1) / 2; P.use(o, 'gin', loc=(c, 0, 0), scale=(k, 1, 1)); P.use(o, 'gin', loc=(c, 0, 0), rot=R180, scale=(k, 1, 1))
    P.use(o, 'roof', loc=(0, 2 * 3.72, 0), scale=(1, -1, 1)) if False else None
    o = 'wagon_gondola'; base(o); ends(o, 'gend'); P.use(o, 'gside'); P.use(o, 'gside', rot=R180); P.use(o, 'gsoil'); P.use(o, 'gside', loc=(0, 0, -2.86), scale=(1, 1, 1)); P.use(o, 'gside', loc=(0, 0, 2.86), rot=R180)
    o = 'wagon_flat'; base(o); P.use(o, 'fside'); P.use(o, 'fside', rot=R180)
    o = 'wagon_tank'; base(o, False); P.use(o, 'tank'); P.use(o, 'tgear')


def loco():
    P = K.prop('loco', tile=640, lods=(0.36, 0.08), seed=93); M = mats(); P.dens.update(under=0.5, bogie=0.6)
    dec = [dict(img=decal('loco_no'), at=(3.6, 1.95, 1.42), n=F, w=0.86, h=0.307, a=1, worn=0.05, rough=0.4), dict(img=decal('loco_no'), at=(3.6, 1.95, -1.42), n=B, w=0.86, h=0.307, a=1, worn=0.05, rough=0.4)]
    pt = mat('lc_paint', None, base=(0.72, 0.72, 0.72), decals=dec, **{**STEEL, 'rust': 0.24, 'rough': 0.42}); cr = mat('lc_band', None, base=(0.52, 0.47, 0.34), rough=0.5, rust=0.25, rustsc=3, grime=0.6, streak=0.4, wear=0.4, wearc=(0.18, 0.10, 0.06), wearm=0); M2 = M
    P.cur = 'body'; P.prism([(-1.05, 1.0), (1.05, 1.0), (1.05, 3.02), (0.86, 3.24), (0.4, 3.32), (-0.4, 3.32), (-0.86, 3.24), (-1.05, 3.02)], 'x', -6.0, 2.2, pt, bev=0.03, seg=3); P.prism([(-1.05, 1.0), (1.05, 1.0), (1.05, 2.42), (0.86, 2.64), (0.4, 2.72), (-0.4, 2.72), (-0.86, 2.64), (-1.05, 2.42)], 'x', 5.0, 6.55, pt, bev=0.03, seg=3)
    c = P.box(2.2, 1.0, -1.42, 5.0, 3.86, 1.42, pt, bev=0.03, seg=2); P.cut(c, *[P.box(x0, 2.72, s * 1.38, x1, 3.62, s * 1.6, M['glass'], bev=0, part='') for s in (1, -1) for x0, x1 in ((2.42, 3.45), (3.75, 4.78))], *[P.box(4.97, 2.90, z0, 5.3, 3.64, z1, M['glass'], bev=0, part='') for z0, z1 in ((-1.26, -0.12), (0.12, 1.26))], *[P.box(1.9, 3.40, z0, 2.23, 3.68, z1, M['glass'], bev=0, part='') for z0, z1 in ((-1.26, -0.12), (0.12, 1.26))])
    P.grid(lambda u, v: (lerp(2.05, 5.15, v), 3.86 + 0.22 * (1 - (2 * u - 1) ** 2), lerp(-1.52, 1.52, u)), 10, 1, M['roof'], thick=0.05, face=U, sharp=60)
    for s in (1, -1):
        P.box(-6.02, 1.30, s * 1.05, 2.2, 1.52, s * 1.058, cr, bev=0); P.box(5.0, 1.30, s * 1.05, 6.57, 1.52, s * 1.058, cr, bev=0); P.box(2.2, 1.30, s * 1.42, 5.0, 1.52, s * 1.428, cr, bev=0)
        [P.box(x, 1.62, s * 1.05, x + 1.05, 2.90, s * 1.072, pt, bev=0.008) for x in (-5.9, -4.75, -3.6, -2.45, -1.3, -0.15, 1.0)]; [[P.box(x + 0.10, 1.80 + k * 0.075, s * 1.07, x + 0.95, 1.84 + k * 0.075, s * 1.082, M['blk'], bev=0) for k in range(11)] for x in (-5.9, -4.75, -1.3)]
        P.tube([(-6.6, 1.0, s * 1.38), (-6.6, 1.95, s * 1.38), (2.1, 1.95, s * 1.38), (2.1, 1.0, s * 1.38)], 0.018, mat('lc_rail', None, base=(0.55, 0.50, 0.36), rough=0.5, grime=0.5, rust=0.3, rustsc=8), seg=6, bend=0.05); [P.tube([(x, 1.0, s * 1.38), (x, 1.95, s * 1.38)], 0.014, mat('lc_rail', None), seg=5) for x in (-5.0, -3.5, -2.0, -0.5, 1.0)]; P.tube([(5.1, 1.0, s * 1.38), (5.1, 1.95, s * 1.38), (6.7, 1.95, s * 1.38), (6.7, 1.0, s * 1.38)], 0.018, mat('lc_rail', None), seg=6, bend=0.05)
        P.box(2.55, 1.06, s * 1.42, 3.2, 2.62, s * 1.435, pt, bev=0.01); P.tube([(2.45, 1.3, s * 1.47), (2.45, 2.6, s * 1.47)], 0.014, mat('lc_rail', None), seg=5)
        [P.box(x, 0.30 + k * 0.28, s * 1.20, x + 0.42, 0.33 + k * 0.28, s * 1.46, M['under'], bev=0.004) for x in (-6.75, 6.30, 2.6) for k in range(3)]
    for x, s in ((-6.02, -1), (6.57, 1)): [(P.lathe([(0.13, 0), (0.13, 0.08 * s), (0.10, 0.09 * s), (0, 0.06 * s)], (x, 2.35 if s > 0 else 2.75, z), 'x', M['glass'], seg=18)) for z in (-0.62, 0.62)]; P.box(x - 0.01, 1.0, -1.05, x + 0.01, 1.30, 1.05, cr, bev=0)
    P.lathe([(0.20, 0), (0.20, 0.34), (0.24, 0.36), (0.24, 0.42), (0.17, 0.42), (0.17, 0.2)], (-2.5, 3.30, 0), 'y', M['blk'], seg=20); P.box(-5.5, 3.30, -0.62, -3.5, 3.42, 0.62, M['roof'], bev=0.01); [P.box(-5.4 + i * 0.16, 3.42, -0.55, -5.32 + i * 0.16, 3.44, 0.55, M['blk'], bev=0) for i in range(12)]; P.box(-6.75, 0.94, -1.42, 6.75, 1.02, 1.42, M['under'], bev=0.01); P.tube([(4.6, 4.05, -0.3), (4.9, 4.12, -0.3)], 0.035, mat('lc_horn', None, base=(0.5, 0.42, 0.2), metal=0.9, rough=0.35), seg=8)
    P.cur = 'under'; [P.box(-6.6, 0.55, s * 0.40 - 0.08, 6.6, 0.96, s * 0.40 + 0.08, M['under'], bev=0.01) for s in (1, -1)]; P.cyl((-1.1, 0.62, 0.95), (1.1, 0.62, 0.95), 0.30, M['under'], seg=18, bev=0.03); P.box(-1.1, 0.35, -1.25, 1.1, 0.90, -0.65, M['under'], bev=0.05, seg=3)
    for s in (1, -1): P.box(s * 6.75 - 0.06, 0.62, -1.42, s * 6.75 + 0.06, 1.0, 1.42, mat('lc_beam', None, base=(0.34, 0.05, 0.03), rough=0.6, rust=0.35, rustsc=4, grime=0.6), bev=0.012); P.box(s * 6.8, 0.74, -0.12, s * 7.06, 0.94, 0.12, M['wheel'], bev=0.03); P.prism([(s * 7.02, -0.16), (s * 7.24, -0.17), (s * 7.28, -0.06), (s * 7.18, 0.02), (s * 7.22, 0.14), (s * 7.04, 0.18)], 'y', 0.70, 0.98, M['wheel'], bev=0.02); P.box(s * 6.5 - 0.02, 0.16, -1.1, s * 6.5 + 0.02, 0.62, 1.1, M['under'], bev=0.01)
    P.cur = 'bogie'
    for x in (-0.95, 0.95): P.cyl((x, 0.72, -0.98), (x, 0.72, 0.98), 0.08, M['wheel'], seg=12); [P.lathe([(0.10, -0.09 * s), (0.36, -0.05 * s), (0.40, -0.07 * s), (0.470, -0.07 * s), (0.472, -0.045 * s), (0.440, 0.060 * s), (0.40, 0.062 * s), (0.36, 0.03 * s), (0.10, 0.07 * s)], (x, 0.72, s * 0.72), 'z', M['wheel'], seg=30, sharp=40, cap=False) for s in (1, -1)]
    for s in (1, -1): P.box(-1.5, 0.52, s * 0.98 - 0.06, 1.5, 0.80, s * 0.98 + 0.06, M['under'], bev=0.03, seg=3); [P.box(x - 0.16, 0.54, s * 1.02, x + 0.16, 0.90, s * 1.16, M['under'], bev=0.03, seg=3) for x in (-0.95, 0.95)]; [P.tube([(x + 0.07 * math.cos(a), 0.78 + 0.20 * a / (8 * PI), s * 1.02 + 0.07 * math.sin(a)) for a in [i * PI / 5 for i in range(41)]], 0.016, M['wheel'], seg=5) for x in (-0.5, 0.5)]
    P.use('loco', 'body'); P.use('loco', 'under'); [P.use('loco', 'bogie', loc=(x, 0, 0)) for x in (-4.4, 4.4)]


def track():
    """5.1 m of plain track (six sleepers at 0.85 m), tiles along x; and a buffer stop."""
    P = K.prop('track', tile=512, lods=(0.45, 0.14), seed=95); M = mats(); R = P.R; wd = [mat(f'tr_w{i}', t, 1.3, base=c, keep=0.85, rough=0.95, nstr=1.3, grime=0.7, aod=0.1, noisec=0.3) for i, (t, c) in enumerate((('weathered_planks', (0.115, 0.088, 0.064)), ('old_planks_02', (0.090, 0.068, 0.050))))]
    ru = mat('tr_rail', 'rusty_metal_04', 0.6, base=(0.125, 0.070, 0.042), rough=0.9, nstr=1.0, grime=0.4, metal=0.1); hd = mat('tr_head', None, base=(0.24, 0.20, 0.17), metal=0.7, rough=0.45, rust=0.45, rustsc=4, grime=0.3); P.cur = 'sl'
    for i in range(6): x = -2.55 + 0.425 + i * 0.85; j = R.uniform(-0.02, 0.02); P.box(x - 0.115, 0.02, -1.25 + j, x + 0.115, 0.142 + R.uniform(-0.004, 0.002), 1.25 + j, wd[i % 2], bev=0.010, seg=1, grain='z', rot=(0, R.uniform(-0.012, 0.012), 0)); [P.box(x - 0.10, 0.140, s * 0.72 - 0.13, x + 0.10, 0.152, s * 0.72 + 0.13, ru, bev=0.002, seg=1) for s in (1, -1)]; [P.cyl((x + a, 0.145, s * 0.72 + b), (x + a, 0.178, s * 0.72 + b), 0.013, ru, seg=6) for s in (1, -1) for a, b in ((-0.06, 0.09), (0.06, -0.09))]
    for s in (1, -1): P.prism([(s * 0.72 + z, y) for z, y in ((-0.062, 0.150), (0.062, 0.150), (0.060, 0.160), (0.010, 0.172), (0.008, 0.238), (0.032, 0.250), (0.032, 0.270), (-0.032, 0.270), (-0.032, 0.250), (-0.008, 0.238), (-0.010, 0.172), (-0.060, 0.160))], 'x', -2.55, 2.55, ru, bev=0); P.box(-2.55, 0.2695, s * 0.72 - 0.030, 2.55, 0.279, s * 0.72 + 0.030, hd, bev=0.003, seg=1)
    P.cur = 'joint'; [P.box(-0.28, 0.176, s * 0.72 + q * 0.010, 0.28, 0.234, s * 0.72 + q * 0.024, ru, bev=0.003) for s in (1, -1) for q in (1, -1)]; [P.cyl((x, 0.205, s * 0.72 - 0.034), (x, 0.205, s * 0.72 + 0.034), 0.012, ru, seg=6) for s in (1, -1) for x in (-0.21, -0.07, 0.07, 0.21)]
    P.use('track', 'sl'); P.use('track', 'joint', loc=(2.55, 0, 0))
    # buffer stop: bent rails, timber beam with the red disc (faces +x)
    bm = mat('bf_beam', 'weathered_planks', 1.0, base=(0.30, 0.05, 0.03), rough=0.8, keep=0.7, wear=0.6, wearc=(0.22, 0.17, 0.12), wearm=0, grime=0.6, decals=[dict(img=decal('hazard'), at=(0.45, 1.08, 0), n=(1, 0, 0), w=2.2, h=0.30, a=0.9, worn=0.45)]); P.cur = 'buf'
    for s in (1, -1): P.tube([(-1.5, 0.16, s * 0.72), (-0.4, 0.40, s * 0.72), (0.18, 1.12, s * 0.72)], 0.055, ru, seg=6, bend=0.3); P.tube([(0.95, 0.20, s * 0.72), (0.26, 1.05, s * 0.72)], 0.050, ru, seg=6); P.box(0.05, 0.10, s * 0.72 - 0.08, 0.30, 1.22, s * 0.72 + 0.08, ru, bev=0.01); P.lathe([(0.17, 0), (0.17, 0.05), (0.08, 0.07), (0.08, 0.0)], (0.45, 1.06, s * 0.88), 'x', M['wheel'], seg=16)
    P.box(0.20, 0.90, -1.28, 0.45, 1.26, 1.28, bm, bev=0.012, grain='z'); P.lathe([(0.24, 0), (0.24, 0.02), (0, 0.02)], (0.30, 1.62, 0), 'x', mat('bf_disc', None, base=(0.5, 0.04, 0.03), rough=0.5, grime=0.5, decals=[dict(img=decal('tail_mark'), at=(0.32, 1.62, 0), n=(1, 0, 0), w=0.48, h=0.48, a=1, worn=0.2)]), seg=24); P.box(0.28, 1.24, -0.03, 0.33, 1.5, 0.03, ru, bev=0.004); P.use('bufferstop', 'buf')


K.run({'wagons': wagons, 'loco': loco, 'track': track}, ARGS)
