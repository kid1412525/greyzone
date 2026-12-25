"""Trucks pack -> public/models/props/trucks.glb: box truck, tanker, semi-trailer (one cab / chassis kit), military cargo truck, 8x8 APC, forklift, route bus and its wreck.
    blender -b --factory-startup --python tools/blender/props_trucks.py -- [preview] [name…|all]    (blueprints.py and decals.py first)
Footprints: K.veh (outskirts-kit), World.vehicle (world.js), K.bus (metro-props). Front = +z."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
import carbody; importlib.reload(carbody)
from carbody import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('trucks', size=2048)
F, B, L_, R_ = (0, 0, 1), (0, 0, -1), (-1, 0, 0), (1, 0, 0)
PAINT = dict(base=(0.70, 0.70, 0.70), tint=True, rough=0.32, rvar=0.12, wear=0.5, wearc=(0.17, 0.095, 0.06), wearm=0.1, wearr=0.8, edge=0.008, grime=0.5, aod=0.14, rust=0.20, rustsc=2.4, streak=0.25, ground=0.55, groundh=0.9, noisec=0.08)


def mats():
    return dict(under=mat('tk_under', None, base=(0.024, 0.022, 0.020), rough=0.9, grime=0.6, rust=0.35, rustsc=4, ground=0.5, groundh=0.6), plast=mat('tk_plast', None, base=(0.022, 0.022, 0.023), rough=0.62, grime=0.6, wear=0.3, wearc=(0.07, 0.07, 0.07), wearm=0), glass=mat('tk_glass', None, base=(0.30, 0.31, 0.32), rough=0.08, metal=0.9, grime=0.3),
                alu=mat('tk_alu', None, base=(0.42, 0.425, 0.43), metal=0.75, rough=0.42, wear=0.4, wearc=(0.6, 0.6, 0.6), grime=0.65, streak=0.3, ground=0.4, groundh=0.8), red=mat('tk_red', None, base=(0.24, 0.012, 0.010), rough=0.14, grime=0.4), amb=mat('tk_amb', None, base=(0.46, 0.13, 0.012), rough=0.14, grime=0.4), clr=mat('tk_clr', None, base=(0.5, 0.5, 0.48), rough=0.14, grime=0.4),
                steel=mat('tk_steel', None, base=(0.10, 0.10, 0.10), metal=0.4, rough=0.55, rust=0.45, rustsc=5, grime=0.5, wear=0.5))


def lampbox(P, M, x, y, z, w=0.30, h=0.11, d=-1):
    """Three-colour rear light."""
    P.box(x - w / 2 - 0.01, y - h / 2 - 0.01, z, x + w / 2 + 0.01, y + h / 2 + 0.01, z + d * 0.03, M['plast'], bev=0.006)
    for i, k in enumerate(('red', 'amb', 'clr')): P.box(x - w / 2 + i * w / 3 + 0.004, y - h / 2, z + d * 0.02, x - w / 2 + (i + 1) * w / 3 - 0.004, y + h / 2, z + d * 0.05, M[k], bev=0.008)


CAB = Loft(0.0, 1.85, Y=[(0.0, 2.52), (0.10, 2.585), (0.60, 2.625), (1.05, 2.600), (1.18, 2.510), (1.56, 1.62), (1.66, 1.50), (1.80, 1.40), (1.85, 1.34)], belt=[(0.0, 1.62), (1.35, 1.62), (1.58, 1.50), (1.85, 1.32)], hw=[(0, 1.12), (1.3, 1.12), (1.85, 1.09)], sill=0.70, ymid=1.15, bulge=0.08, tumble=0.08, cw=[(0, 0), (1.0, 0), (1.2, 0.10), (1.56, 0.10), (1.75, 0)], crown=0.03, rail=0.06, cap0=0.07, cap1=0.22, n0=7, n1=3.2, nose=[(0.6, -0.02), (0.72, 0.04), (0.98, 0.045), (1.01, 0.0), (1.3, -0.02)], stations=(0.9, 1.4))


def truck():
    """Cab-over kit: 'boxtruck' (box -4.40 … 2.45), 'tanker' (tank -4.70 … 2.90), 'trailer' (12.4 m box on its legs)."""
    P = K.prop('truck', tile=1152, lods=(0.35, 0.08), seed=71); M = mats(); P.dens.update(tside=0.72, troof=0.35, tfront=0.6, tank=0.8, chas=0.4, tchas=0.35, bside=0.8, broof=0.4)
    dec = blue('cab', 'side', (1.13, 1.45, 1.0), X, 2.2, 2.9, depth=0.6, ncos=0.55, mir=True) + blue('cab', 'front', (0, 1.45, 1.85), Z, 2.6, 2.9, depth=1.2, ncos=0.55) + blue('cab', 'rear', (0, 1.45, 0.0), NZ, 2.6, 2.9, depth=0.3, ncos=0.7)
    pt = mat('tk_paint', None, decals=dec, **PAINT); P.cur = 'cab'
    b = CAB.mesh(P, pt); P.cut(b, *[P.lathe([(0, 0), (0.56, 0), (0.56, 0.6), (0, 0.6)], (sx * 1.12 - (0.34 if sx > 0 else 0.26), 0.46, 0.80), 'x', M['under'], seg=28, part='') for sx in (1, -1)]); halve(b)
    P.box(1.00, 0.40, 0.18, 1.10, 0.78, 0.30, M['plast'], bev=0.02); P.box(0, 0.34, 1.70, 1.08, 0.62, 1.90, M['plast'], bev=0.04, seg=3); P.box(0.70, 0.42, 1.88, 0.98, 0.52, 1.905, M['plast'], bev=0.01)
    P.tube([(1.10, 2.30, 1.18), (1.28, 2.36, 1.34), (1.30, 2.30, 1.38)], 0.012, M['plast'], seg=6); P.box(1.20, 1.82, 1.34, 1.38, 2.28, 1.42, M['plast'], bev=0.03, seg=3); P.box(1.215, 1.85, 1.336, 1.365, 2.25, 1.342, M['glass'], bev=0.01); P.tube([(1.10, 1.80, 1.22), (1.28, 1.84, 1.36)], 0.012, M['plast'], seg=6)
    P.cur = 'wip'; [P.tube([(x, 1.60, 1.60), (x + 0.62, 1.72, 1.555)], 0.008, M['plast'], seg=5) for x in (-0.80, -0.10)]
    P.cur = 'wheel'; wheel(P, 0.48, 0.27)
    # chassis pieces: rails, cross members, tank, battery box, mudguards (z centred, 1 m unit for the rails)
    P.cur = 'chas'; P.box(0.33, 0.66, -0.5, 0.43, 0.94, 0.5, M['under'], bev=0.01); P.box(-0.43, 0.66, -0.5, -0.33, 0.94, 0.5, M['under'], bev=0.01); P.box(-0.34, 0.70, -0.06, 0.34, 0.88, 0.06, M['under'], bev=0.01); P.cyl((0, 0.62, -0.5), (0, 0.62, 0.5), 0.05, M['under'], seg=8)
    P.cur = 'axle'; P.cyl((-1.0, 0.48, 0), (1.0, 0.48, 0), 0.07, M['under'], seg=8); P.lathe([(0, -0.19), (0.13, -0.15), (0.19, 0), (0.13, 0.15), (0, 0.19)], (0, 0.48, 0), 'x', M['under'], seg=12); [P.box(sx * 0.44, 0.50, -0.55, sx * 0.52, 0.58, 0.55, M['under'], bev=0.01) for sx in (1, -1)]
    P.cur = 'ftank'; P.box(-0.30, 0.42, -0.45, 0.30, 0.90, 0.45, M['alu'], bev=0.07, seg=3); [P.box(-0.315, 0.40, z - 0.03, 0.315, 0.92, z + 0.03, M['steel'], bev=0.004) for z in (-0.28, 0.28)]; P.lathe([(0.05, 0), (0.05, 0.03), (0, 0.03)], (0.20, 0.90, 0.2), 'y', M['plast'], seg=12)
    P.cur = 'rear'; P.box(-1.15, 0.44, -0.04, 1.15, 0.56, 0.04, M['steel'], bev=0.01); [P.box(sx * 0.6 - 0.04, 0.50, -0.04, sx * 0.6 + 0.04, 0.85, 0.04, M['under'], bev=0.005) for sx in (1, -1)]; [lampbox(P, M, sx * 0.90, 0.80, -0.02) for sx in (1, -1)]; P.box(-0.25, 0.70, -0.02, 0.25, 0.90, 0.0, M['plast'], bev=0.01); [P.box(sx * 1.02 - 0.22, 0.12, 0.40, sx * 1.02 + 0.22, 0.72, 0.415, M['plast'], bev=0.004) for sx in (1, -1)]
    # aluminium box body (box truck): one side with lettering, roof, front, rear doors
    ab = dict(base=(0.66, 0.665, 0.66), tint=True, rough=0.42, metal=0.05, wear=0.4, wearc=(0.42, 0.42, 0.42), wearm=0.6, wearr=0.5, edge=0.006, grime=0.62, aod=0.12, streak=0.50, streakc=(0.07, 0.06, 0.045), rust=0.14, rustsc=3, ground=0.4, groundh=1.7, noisec=0.09, dent=0.006)
    bs = mat('tk_bside', None, decals=[dict(img=decal('box_logo'), at=(1.25, 2.35, -0.9), n=R_, w=2.9, h=1.16, a=0.95, worn=0.3, depth=0.1)], **ab); bx = mat('tk_box', None, **ab)
    P.cur = 'bside'; z0, z1 = -4.38, 2.43; n = 34
    pts = [];
    for i in range(n): a = lerp(z0 + 0.06, z1 - 0.06, i / n); p = (z1 - z0 - 0.12) / n; pts += [(a, 0.0), (a + p * 0.55, 0.0), (a + p * 0.65, 0.007), (a + p * 0.90, 0.007)]
    P.grid(lambda u, v: (1.238 - pts[round(u * (len(pts) - 1))][1], lerp(1.10, 3.42, v), pts[round(u * (len(pts) - 1))][0]), len(pts) - 1, 1, bs, sharp=10, face=R_)
    for a in ((1.00, 1.12), (3.40, 3.50)): P.box(1.20, a[0], z0, 1.25, a[1], z1, M['alu'], bev=0.008)
    for z in (z0 + 0.035, z1 - 0.035): P.box(1.205, 1.0, z - 0.035, 1.25, 3.50, z + 0.035, M['alu'], bev=0.01)
    [P.box(1.236, 1.035, z - 0.05, 1.262, 1.075, z + 0.05, M['amb'], bev=0.008) for z in (-3.6, -1.9, -0.2, 1.5)]
    P.cur = 'broof'; P.box(-1.21, 3.47, z0 + 0.02, 1.21, 3.50, z1 - 0.02, bx, bev=0.006); P.box(-1.21, 1.00, z0, 1.21, 1.06, z1, M['under'], bev=0)
    P.cur = 'bfront'; P.box(-1.21, 1.02, z1 - 0.03, 1.21, 3.47, z1, bx, bev=0.01); [P.box(x - 0.02, 1.10, z1, x + 0.02, 3.40, z1 + 0.012, bx, bev=0.004) for x in (-0.8, -0.4, 0, 0.4, 0.8)]
    P.cur = 'bdoor'; dr = mat('tk_bdoor', None, decals=[dict(img=decal('load_max'), at=(0.62, 1.55, z0), n=B, w=0.55, h=0.157, a=0.95, worn=0.2)], **ab); P.box(-1.20, 1.0, z0, 1.20, 3.49, z0 + 0.03, M['alu'], bev=0.004); [P.box(x0, 1.12, z0 - 0.028, x1, 3.40, z0 + 0.004, dr, bev=0.008) for x0, x1 in ((-1.14, -0.008), (0.008, 1.14))]
    for x in (-0.86, -0.26, 0.26, 0.86): P.cyl((x, 1.06, z0 - 0.050), (x, 3.45, z0 - 0.050), 0.014, M['alu'], seg=8); [P.box(x - 0.035, y - 0.03, z0 - 0.066, x + 0.035, y + 0.03, z0 - 0.026, M['alu'], bev=0.004) for y in (1.09, 1.5, 2.9, 3.42)]
    [P.box(min(x, x + s * 0.30), 1.92, z0 - 0.075, max(x, x + s * 0.30), 1.95, z0 - 0.055, M['alu'], bev=0.006) for x, s in ((-0.26, -1), (0.26, 1))]; [P.box(sx * 1.13 - 0.04, y - 0.05, z0 - 0.04, sx * 1.13 + 0.06, y + 0.05, z0 - 0.02, M['alu'], bev=0.006) for sx in (1, -1) for y in (1.4, 2.25, 3.1)]
    # tank
    tn = [dict(img=decal('tank_name'), at=(1.2, 2.32, -0.7), n=R_, w=3.4, h=0.952, a=0.95, worn=0.25, depth=0.7, ncos=0.45), dict(img=decal('kiken'), at=(0, 2.30, -4.70), n=B, w=0.42, h=0.42, a=1, worn=0.1, depth=0.4)]; tm = mat('tk_tank', None, decals=tn + [dict(d, n=L_, at=(-1.2, 2.32, -0.9)) for d in tn[:1]], **{**ab, 'base': (0.72, 0.72, 0.70), 'rust': 0.26, 'dent': 0.0})
    P.cur = 'tank'; tb = P.lathe([(0, -4.72), (0.55, -4.70), (0.95, -4.62), (1.14, -4.47), (1.18, -4.36), (1.18, 2.52), (1.14, 2.64), (0.95, 2.80), (0.55, 2.88), (0, 2.90)], (0, 2.2, 0), 'z', tm, seg=44, sharp=40); P.xform(tb, scale=(1.0, 0.98, 1), pivot=(0, 2.2, 0)); [P.xform(P.lathe([(1.178, z - 0.03), (1.200, z - 0.02), (1.200, z + 0.02), (1.178, z + 0.03)], (0, 2.2, 0), 'z', tm, seg=44, cap=False), scale=(1, 0.98, 1), pivot=(0, 2.2, 0)) for z in (-4.2, -2.6, -0.9, 0.8, 2.4)]
    P.box(-0.34, 3.36, -3.9, 0.34, 3.40, 2.1, M['steel'], bev=0.004); [P.lathe([(0.26, 0), (0.26, 0.10), (0.29, 0.10), (0.29, 0.13), (0.08, 0.17), (0, 0.17)], (0, 3.36, z), 'y', M['alu'], seg=20) for z in (-2.9, -0.9, 1.1)]; [P.tube([(sx * 0.40, 3.33, -3.9), (sx * 0.40, 3.62, -3.9), (sx * 0.40, 3.62, 2.1), (sx * 0.40, 3.33, 2.1)], 0.016, M['alu'], seg=6, bend=0.08) for sx in (1, -1)]
    [P.tube([(sx * 0.18, 0.85, -4.74), (sx * 0.18, 2.9, -4.80), (sx * 0.18, 3.52, -4.45), (sx * 0.18, 3.56, -4.1)], 0.016, M['alu'], seg=6, bend=0.2) for sx in (1, -1)]; [P.tube([(-0.18, y, -4.765), (0.18, y, -4.765)], 0.012, M['alu'], seg=6) for y in [1.0 + i * 0.28 for i in range(7)]]
    [P.box(sx * 0.80, 0.98, z, sx * 1.14, 1.30, z + 1.4, tm, bev=0.03, seg=2) for sx in (1, -1) for z in (-2.0,)]; [P.box(sx * 0.55 - 0.08, 0.92, z - 0.10, sx * 0.55 + 0.08, 1.25, z + 0.10, M['under'], bev=0.01) for sx in (1, -1) for z in (-4.0, -2.6, -0.9, 0.8, 2.3)]; P.cyl((0.95, 0.88, -1.9), (0.95, 0.88, 1.2), 0.05, M['alu'], seg=10); P.box(0.70, 0.62, -0.1, 1.12, 0.96, 0.7, M['alu'], bev=0.02)
    # semi-trailer 12.4 x 2.56 x (1.25 … 4.0)
    ts = mat('tk_tside', None, decals=[dict(img=decal('trailer_logo'), at=(1.28, 2.75, -0.2), n=R_, w=6.6, h=2.05, a=0.95, worn=0.28, depth=0.12)], **ab); P.cur = 'tside'; z0, z1 = -6.2, 6.2; n = 20; pts = []
    for i in range(n): a = lerp(z0 + 0.08, z1 - 0.08, i / n); p = (z1 - z0 - 0.16) / n; pts += [(a, 0.0), (a + p * 0.90, 0.0), (a + p * 0.915, -0.012), (a + p * 0.985, -0.012)]
    P.grid(lambda u, v: (1.262 - pts[round(u * (len(pts) - 1))][1], lerp(1.36, 3.90, v), pts[round(u * (len(pts) - 1))][0]), len(pts) - 1, 1, ts, sharp=10, face=R_)
    for a in ((1.25, 1.38), (3.88, 4.0)): P.box(1.22, a[0], z0, 1.28, a[1], z1, M['alu'], bev=0.01)
    for z in (z0 + 0.045, z1 - 0.045): P.box(1.215, 1.25, z - 0.045, 1.28, 4.0, z + 0.045, M['alu'], bev=0.012)
    [P.box(1.272, 1.29, z - 0.05, 1.296, 1.335, z + 0.05, M['amb'], bev=0.008) for z in (-5.2, -3.1, -1.0, 1.1, 3.2, 5.3)]; [P.box(1.273, 1.265, z, 1.284, 1.355, z + 0.34, M['red'] if i % 2 else M['clr'], bev=0) for i, z in enumerate([-5.0 + k * 0.7 for k in range(15)])]
    P.cur = 'troof'; P.box(-1.23, 3.965, z0 + 0.02, 1.23, 3.995, z1 - 0.02, bx, bev=0.006); P.box(-1.23, 1.25, z0, 1.23, 1.30, z1, M['under'], bev=0)
    P.cur = 'tfront'; P.box(-1.23, 1.27, z1 - 0.03, 1.23, 3.97, z1, bx, bev=0.02); [P.box(x - 0.025, 1.35, z1, x + 0.025, 3.9, z1 + 0.014, bx, bev=0.004) for x in (-0.9, -0.45, 0, 0.45, 0.9)]; P.box(-0.5, 1.42, z1, 0.5, 1.60, z1 + 0.05, M['plast'], bev=0.01)
    P.cur = 'tdoor'; P.box(-1.235, 1.25, z0, 1.235, 3.99, z0 + 0.03, M['alu'], bev=0.004); [P.box(x0, 1.36, z0 - 0.034, x1, 3.90, z0 + 0.004, dr, bev=0.01) for x0, x1 in ((-1.18, -0.008), (0.008, 1.18))]
    for x in (-0.90, -0.28, 0.28, 0.90): P.cyl((x, 1.30, z0 - 0.058), (x, 3.95, z0 - 0.058), 0.017, M['alu'], seg=8); [P.box(x - 0.04, y - 0.035, z0 - 0.076, x + 0.04, y + 0.035, z0 - 0.03, M['alu'], bev=0.004) for y in (1.34, 1.9, 3.2, 3.92)]
    [P.box(min(x, x + s * 0.34), 2.02, z0 - 0.09, max(x, x + s * 0.34), 2.055, z0 - 0.065, M['alu'], bev=0.006) for x, s in ((-0.28, -1), (0.28, 1))]
    P.cur = 'tchas'; [P.box(sx * 0.42 - 0.06, 0.92, -5.9, sx * 0.42 + 0.06, 1.25, 5.6, M['under'], bev=0.01) for sx in (1, -1)]; [P.box(-1.2, 1.12, z - 0.04, 1.2, 1.25, z + 0.04, M['under'], bev=0.005) for z in (-5.6, -4.4, -3.1, -1.6, 0, 1.6, 3.2, 4.8, 5.8)]
    for sx in (1, -1): P.box(sx * 0.80 - 0.07, 0.42, 3.60, sx * 0.80 + 0.07, 1.22, 3.76, M['under'], bev=0.01); P.box(sx * 0.80 - 0.05, 0.04, 3.63, sx * 0.80 + 0.05, 0.6, 3.73, M['steel'], bev=0.006); P.box(sx * 0.80 - 0.14, 0.0, 3.52, sx * 0.80 + 0.14, 0.04, 3.84, M['steel'], bev=0.01); P.beam = None; P.tube([(sx * 0.80, 0.9, 3.62), (sx * 0.5, 1.18, 3.1)], 0.03, M['under'], seg=6); P.box(sx * 0.62, 0.80, -1.6, sx * 1.15, 0.86, 2.8, M['steel'], bev=0.01) if False else None; [P.box(sx * 1.17, y, -2.6, sx * 1.21, y + 0.09, 3.0, M['alu'], bev=0.01) for y in (0.60, 0.86)]; [P.box(sx * 1.14, 0.55, z - 0.03, sx * 1.18, 1.25, z + 0.03, M['steel'], bev=0.005) for z in (-2.3, -0.4, 1.4, 2.8)]
    P.cyl((0, 1.0, 5.0), (0, 0.86, 5.0), 0.045, M['steel'], seg=12); P.box(-0.5, 1.02, 4.4, 0.5, 1.10, 5.7, M['steel'], bev=0.01); P.box(-1.15, 0.46, -6.16, 1.15, 0.58, -6.08, M['steel'], bev=0.01); [P.box(sx * 0.6 - 0.04, 0.5, -6.14, sx * 0.6 + 0.04, 1.2, -6.06, M['under'], bev=0.005) for sx in (1, -1)]; [lampbox(P, M, sx * 0.92, 0.95, -6.12) for sx in (1, -1)]
    # ---- assembled
    def pair(o, z, dual): [P.use(o, 'wheel', loc=(sx * x, 0.48, z), rot=(0.7 * z, 0 if sx > 0 else PI, 0)) for sx in (1, -1) for x in ((1.03, 0.72) if dual else (0.99,))]; P.use(o, 'axle', loc=(0, 0, z))
    def cabx(o, z): P.use(o, 'cab', loc=(0, 0, z)); P.use(o, 'cab', loc=(0, 0, z), scale=(-1, 1, 1)); P.use(o, 'wip', loc=(0, 0, z))
    o = 'boxtruck'; cabx(o, 2.62); pair(o, 3.42, False); pair(o, -3.2, True); [P.use(o, 'chas', loc=(0, 0, z), scale=(1, 1, 1.02)) for z in (-3.9, -2.9, -1.9, -0.9, 0.1, 1.1, 2.1)]; P.use(o, 'bside'); P.use(o, 'bside', loc=(0, 0, -1.95), rot=(0, PI, 0)); [P.use(o, q) for q in ('broof', 'bfront', 'bdoor')]; P.use(o, 'ftank', loc=(0.85, 0, 0.2)); P.use(o, 'ftank', loc=(-0.85, 0, 0.9), scale=(1, 0.9, 0.7)); P.use(o, 'rear', loc=(0, 0, -4.34))
    o = 'tanker'; cabx(o, 3.20); pair(o, 3.98, False); pair(o, -2.6, True); pair(o, -3.8, True); [P.use(o, 'chas', loc=(0, 0, z), scale=(1, 1, 1.02)) for z in (-4.1, -3.1, -2.1, -1.1, -0.1, 0.9, 1.9, 2.9)]; P.use(o, 'tank'); P.use(o, 'ftank', loc=(-0.85, 0, 1.6)); P.use(o, 'rear', loc=(0, 0, -4.62))
    o = 'trailer'; P.use(o, 'tside'); P.use(o, 'tside', rot=(0, PI, 0)); [P.use(o, q) for q in ('troof', 'tfront', 'tdoor', 'tchas')]; pair(o, -5.0, True); pair(o, -3.7, True)


# ------------------------------------------------------------------ military cargo truck, tilt cover: z -4.5 … 4.5, 2.5 wide, 3.3 high
def miltruck():
    P = K.prop('miltruck', tile=640, lods=(0.38, 0.09), seed=73); M = mats(); P.dens.update(chas=0.5, wheel=0.8, tilt=0.9)
    od = dict(base=(0.072, 0.080, 0.045), rough=0.62, rvar=0.15, wear=0.55, wearc=(0.16, 0.165, 0.12), wearm=0, wearr=0.6, edge=0.008, grime=0.55, aod=0.15, rust=0.18, rustsc=3, streak=0.2, ground=0.6, groundh=1.0)
    dec = blue('milcab', 'side', (-1.2, 1.5, 3.1), NX, 3.2, 3.0, depth=0.2, ncos=0.7) + blue('milcab', 'sidel', (1.2, 1.5, 3.1), X, 3.2, 3.0, depth=0.2, ncos=0.7) + blue('milcab', 'front', (0, 1.5, 4.45), Z, 2.7, 3.0, depth=0.9, ncos=0.6)
    pt = mat('ml_cab', None, decals=dec, **od); ol = mat('ml_pan', None, **od); cv = mat('ml_tilt', 'caban', 0.5, base=(0.086, 0.090, 0.055), keep=0.5, rough=0.93, nstr=0.8, grime=0.7, aod=0.25, streak=0.45, streakc=(0.035, 0.034, 0.024), noisec=0.18, bump=0.006, bumpsc=7)
    P.cur = 'cab'; c = P.prism([(1.62, 0.96), (4.40, 0.96), (4.45, 1.02), (4.45, 1.60), (4.36, 1.72), (4.04, 1.82), (3.88, 2.70), (3.78, 2.80), (1.72, 2.84), (1.62, 2.78)], 'x', -1.19, 1.19, pt, bev=0.035, seg=3); P.cut(c, *[P.lathe([(0, 0), (0.63, 0), (0.63, 0.6), (0, 0.6)], (sx * 1.19 - (0.40 if sx > 0 else 0.20), 0.56, 3.02), 'x', M['under'], seg=28, part='') for sx in (1, -1)])
    P.box(-1.16, 0.62, 4.40, 1.16, 0.93, 4.56, ol, bev=0.03, seg=3); [P.tube([(sx * 0.7, 0.70, 4.55), (sx * 0.7, 0.70, 4.66), (sx * 0.7, 0.84, 4.66), (sx * 0.7, 0.84, 4.55)], 0.018, M['steel'], seg=6, bend=0.04) for sx in (1, -1)]
    for sx in (1, -1): P.box(sx * 0.82, 0.55, 1.75, sx * 1.16, 0.90, 2.30, ol, bev=0.02); P.tube([(sx * 1.19, 2.45, 3.80), (sx * 1.42, 2.48, 3.92), (sx * 1.44, 2.35, 3.93)], 0.012, M['plast'], seg=6); P.box(sx * 1.44 - 0.09, 1.98, 3.90, sx * 1.44 + 0.09, 2.36, 3.95, M['plast'], bev=0.02); P.tube([(sx * 0.12, 1.86, 4.04), (sx * 0.75, 1.93, 4.02)], 0.008, M['plast'], seg=5); P.box(sx * 0.98 - 0.13, 1.10, 4.45, sx * 0.98 + 0.13, 1.42, 4.50, M['steel'], bev=0.006) if False else None
    P.tube([(-1.05, 2.86, 3.5), (1.05, 2.86, 3.5)], 0.02, ol, seg=6); P.lathe([(0.07, 0), (0.07, 0.10), (0, 0.14)], (0.55, 2.84, 3.3), 'y', M['amb'], seg=12)
    # load bed: ribbed drop sides
    P.cur = 'bed'; wdf = mat('ml_floor', 'weathered_planks', 1.0, base=(0.16, 0.12, 0.075), rough=0.9, grime=0.8); P.box(-1.22, 1.06, -4.48, 1.22, 1.16, 1.50, M['under'], bev=0.01); P.box(-1.20, 1.16, -4.46, 1.20, 1.20, 1.48, wdf, bev=0)
    for sx in (1, -1): P.box(sx * 1.20, 1.10, -4.48, sx * 1.245, 1.86, 1.50, ol, bev=0.008); [P.box(sx * 1.24, 1.12, z - 0.035, sx * 1.265, 1.84, z + 0.035, ol, bev=0.006) for z in [-4.3 + i * 0.70 for i in range(9)]]; P.box(sx * 1.24, 1.80, -4.48, sx * 1.272, 1.87, 1.50, ol, bev=0.008)
    P.box(-1.22, 1.10, -4.52, 1.22, 1.86, -4.47, ol, bev=0.008); P.box(-1.22, 1.10, 1.46, 1.22, 2.6, 1.51, ol, bev=0.008); [lampbox(P, M, sx * 1.0, 0.98, -4.50) for sx in (1, -1)]; [P.box(x - 0.03, 1.14, -4.545, x + 0.03, 1.84, -4.515, ol, bev=0.005) for x in (-0.8, -0.27, 0.27, 0.8)]; P.lathe([(0.03, 0), (0.05, 0.05), (0.09, 0.07), (0.09, 0.12), (0.05, 0.14)], (0, 0.86, -4.50), 'z', M['steel'], seg=12) if False else None
    # tilt: canvas sagging between six bows, laced edge, open flap at the back
    P.cur = 'tilt'; nb = 5; zr = lambda v: lerp(-4.50, 1.50, v)
    def tent(u, v):
        t = (v * nb) % 1; sag = math.sin(PI * t) ** 0.8 if 0 < v < 1 else 0.0; a = lerp(-1, 1, u); s = abs(a); W, H0, H1 = 1.262, 1.74, 3.28
        if s > 0.52: q = (s - 0.52) / 0.48; x = W; y = lerp(2.86, H0, q); k = math.sin(PI * min(1, q * 1.02)); x -= sag * 0.055 * k + 0.02 * (1 - q) ** 6
        else: q = s / 0.52; th = q * PI / 2; x = (W - 0.02) * math.sin(th) ** 0.62; y = 2.86 + (H1 - 2.86) * math.cos(th) ** 0.55 - sag * 0.060 * (1 - q ** 3)
        n = 0.010 * mnoise.noise(Vector((a * 4, y * 3, v * 14))) + 0.018 * mnoise.noise(Vector((a * 1.5, y, v * 5))); return ((x + n) * (1 if a > 0 else -1), y + n * 0.6, zr(v))
    P.grid(tent, 40, 40, cv, sharp=80, thick=0.012, face=(0, 1, 0)); [P.tube([(sx * 1.268, 1.78, zr(i / 30)), (sx * 1.276, 1.70 if i % 2 else 1.64, zr((i + 0.5) / 30)), (sx * 1.268, 1.78, zr((i + 1) / 30))], 0.006, mat('ml_rope', None, base=(0.30, 0.26, 0.18), rough=0.95), seg=4) for sx in (1, -1) for i in range(30)]
    P.grid(lambda u, v: (lerp(-1.24, 1.24, u), lerp(1.80, 3.20 - 0.30 * abs(2 * u - 1) ** 4, v), -4.505 - 0.02 * math.sin(u * 17) * (1 - v) - 0.012 * mnoise.noise(Vector((u * 6, v * 4, 2)))), 24, 12, cv, sharp=80, thick=0.01, face=B)
    P.cur = 'chas'; [P.box(sx * 0.40 - 0.05, 0.70, -4.4, sx * 0.40 + 0.05, 1.02, 4.3, M['under'], bev=0.01) for sx in (1, -1)]; [P.box(-0.42, 0.76, z - 0.05, 0.42, 0.94, z + 0.05, M['under'], bev=0.01) for z in (-4.1, -2.8, -1.2, 0.4, 1.4)]; [(P.cyl((-0.95, 0.53, z), (0.95, 0.53, z), 0.075, M['under'], seg=8), P.lathe([(0, -0.2), (0.14, -0.15), (0.20, 0), (0.14, 0.15), (0, 0.2)], (0, 0.53, z), 'x', M['under'], seg=12)) for z in (3.02, -2.1, -3.4)]
    P.cyl((0.85, 0.72, -0.6), (0.85, 0.72, 0.7), 0.24, ol, seg=20, bev=0.02); P.box(-1.08, 0.52, -0.9, -0.62, 0.98, 0.1, ol, bev=0.02); [P.box(sx * 1.22 - 0.30, 0.14, -4.32, sx * 1.22 - 0.02 if sx > 0 else sx * 1.22 + 0.30, 0.95, -4.30, M['plast'], bev=0.004) for sx in (1, -1)]
    P.cur = 'wheel'; wheel(P, 0.53, 0.29)
    for s in ('cab', 'bed', 'tilt', 'chas'): P.use('miltruck', s)
    for z, d in ((3.02, 0), (-2.1, 1), (-3.4, 1)): [P.use('miltruck', 'wheel', loc=(sx * x, 0.53, z), rot=(0.8 * z, 0 if sx > 0 else PI, 0)) for sx in (1, -1) for x in ((1.05, 0.73) if d else (1.0,))]
    P.use('miltruck', 'wheel', loc=(-0.55, 1.05, 1.0), rot=(0, 0, 0)) if False else None


# ------------------------------------------------------------------ 8x8 armoured carrier, -3.4 … 3.4, 2.8 wide, hull 2.1 + weapon station 2.7
def apc():
    P = K.prop('apc', tile=640, lods=(0.40, 0.10), seed=75); M = mats(); P.dens.update(wheel=0.75)
    od = dict(base=(0.066, 0.074, 0.042), rough=0.66, rvar=0.15, wear=0.6, wearc=(0.15, 0.155, 0.115), wearm=0, wearr=0.65, edge=0.012, grime=0.6, aod=0.18, rust=0.14, rustsc=3, streak=0.3, ground=0.65, groundh=1.0, bump=0.0012, bumpsc=80)
    ol = mat('ap_hull', None, decals=[dict(img=decal('mil_no'), at=(1.3, 1.62, -1.9), n=(0.96, 0.28, 0), up=(-0.28, 0.96, 0), w=0.62, h=0.262, a=0.9, worn=0.4, depth=0.3, ncos=0.8), dict(img=decal('mil_no'), at=(-1.3, 1.62, -1.9), n=(-0.96, 0.28, 0), up=(0.28, 0.96, 0), w=0.62, h=0.262, a=0.9, worn=0.4, depth=0.3, ncos=0.8), dict(img=decal('mil_mark'), at=(0.75, 1.50, 3.0), n=(0, 0.75, 0.66), up=(0, 0.66, -0.75), w=0.34, h=0.34, a=0.85, worn=0.45, depth=0.4, ncos=0.8)], **od)
    gun = mat('ap_gun', None, base=(0.030, 0.031, 0.032), metal=0.5, rough=0.5, wear=0.6, grime=0.4); mesh_ = mat('ap_grille', None, base=(0.015, 0.016, 0.014), rough=0.9, grime=0.6)
    P.cur = 'body'; h = P.prism([(-0.98, 0.52), (0.98, 0.52), (1.32, 0.98), (1.385, 1.36), (1.16, 2.08), (1.08, 2.13), (-1.08, 2.13), (-1.16, 2.08), (-1.385, 1.36), (-1.32, 0.98)], 'z', -3.36, 3.46, ol, bev=0.018)
    P.cut(h, P.prism([(3.42, 1.02), (2.18, 2.16), (2.18, 3.0), (4.2, 3.0), (4.2, 1.02)], 'x', -2, 2, ol, bev=0, part=''), P.prism([(3.44, 1.04), (2.86, 0.40), (4.2, 0.2), (4.2, 1.04)], 'x', -2, 2, ol, bev=0, part=''), P.prism([(-3.40, 1.2), (-3.10, 0.40), (-4.2, 0.2), (-4.2, 1.2)], 'x', -2, 2, ol, bev=0, part=''))
    for z in (-2.4, -0.9, 0.6, 2.1): P.cut(h, *[P.lathe([(0, 0), (0.66, 0), (0.66, 0.7), (0, 0.7)], (sx * 1.4 - (0.50 if sx > 0 else 0.20), 0.60, z), 'x', M['under'], seg=24, part='') for sx in (1, -1)])
    for sx in (1, -1):
        for z in (-2.4, -0.9, 0.6, 2.1): P.lathe([(0.655, 0), (0.70, 0.0), (0.70, 0.035), (0.655, 0.035)], (sx * 1.375 - 0.017, 0.60, z), 'x', ol, seg=28, cap=False, phase=0.08, arcdeg=172)
        P.box(sx * 1.18, 1.52, -2.95, sx * 1.34, 1.86, -1.0, ol, bev=0.02) if sx > 0 else P.box(-1.34, 1.52, -0.8, -1.18, 1.84, 0.9, ol, bev=0.02); P.lathe([(0.11, 0), (0.11, 0.05), (0.09, 0.06), (0, 0.06)], (sx * 0.98, 1.40, 2.98), 'z', M['clr'], seg=16); P.tube([(sx * 0.82, 1.24, 3.02), (sx * 0.82, 1.58, 2.94), (sx * 1.14, 1.58, 2.94), (sx * 1.14, 1.24, 3.02)], 0.014, ol, seg=6, bend=0.05); P.tube([(sx * 0.6, 0.92, 3.36), (sx * 0.6, 0.92, 3.50), (sx * 0.6, 1.04, 3.50), (sx * 0.6, 1.04, 3.40)], 0.022, M['steel'], seg=6, bend=0.04); P.tube([(sx * 1.30, 1.42, -2.9), (sx * 1.40, 1.44, -2.9), (sx * 1.40, 1.44, 1.6), (sx * 1.30, 1.42, 1.6)], 0.012, ol, seg=5, bend=0.05)
        [P.cyl((sx * (0.98 + 0.05 * i), 2.10, 1.10 - 0.13 * i), (sx * (1.12 + 0.06 * i), 2.26, 1.24 - 0.13 * i), 0.035, gun, seg=8) for i in range(4)]; P.box(sx * 1.10 - 0.10, 0.80, -3.44, sx * 1.10 + 0.10, 1.16, -3.36, ol, bev=0.01); lampbox(P, M, sx * 1.02, 1.28, -3.37, 0.22, 0.08)
    P.box(-0.62, 0.72, -3.42, 0.62, 1.86, -3.36, ol, bev=0.015); [P.box(sx * 0.30 - 0.28, 0.80, -3.45, sx * 0.30 + 0.28, 1.80, -3.41, ol, bev=0.012) for sx in (1, -1)]; [P.lathe([(0.03, 0), (0.03, 0.04), (0, 0.04)], (0.52 * sx, y, -3.44), 'x', M['steel'], seg=8) for sx in (1, -1) for y in (0.95, 1.65)]
    # roof: hatches, vision blocks, grille, stowage, aerial
    for x, z, r in ((-0.55, 1.62, 0.29), (0.55, 1.62, 0.27), (-0.55, -1.9, 0.32), (0.55, -1.9, 0.32)): P.lathe([(r + 0.04, 0), (r + 0.04, 0.03), (r, 0.05), (r * 0.9, 0.075), (0, 0.085)], (x, 2.12, z), 'y', ol, seg=24); P.tube([(x - 0.08, 2.20, z + 0.05), (x - 0.08, 2.24, z + 0.05), (x + 0.08, 2.24, z + 0.05), (x + 0.08, 2.20, z + 0.05)], 0.008, gun, seg=5, bend=0.02)
    [P.box(-0.55 + i * 0.24 - 0.09, 2.12, 1.98, -0.55 + i * 0.24 + 0.09, 2.22, 2.08, M['glass'] if False else gun, bev=0.01) for i in range(-1, 2)]; [P.box(0.30, 2.13, -1.25 + i * 0.09, 0.98, 2.15, -1.20 + i * 0.09, mesh_, bev=0) for i in range(8)]; P.box(0.26, 2.12, -1.30, 1.02, 2.135, -0.50, ol, bev=0.005); P.box(-1.0, 2.12, -3.1, -0.2, 2.36, -2.5, mat('ap_roll', 'caban', 0.4, base=(0.09, 0.085, 0.05), rough=0.95, grime=0.6, bump=0.01, bumpsc=12), bev=0.09, seg=4); P.tube([(-1.0, 2.12, -3.2), (-1.0, 2.40, -3.2), (1.0, 2.40, -3.2), (1.0, 2.12, -3.2)], 0.014, ol, seg=6, bend=0.05); P.tube([(1.0, 2.1, -2.7), (1.0, 4.0, -3.0)], 0.007, gun, seg=5); P.box(0.85, 1.90, 1.25, 1.12, 2.0, 1.32, gun, bev=0.01)
    P.cyl((1.26, 1.55, -0.3), (1.26, 1.80, -0.9), 0.055, gun, seg=10)
    # weapon station
    P.lathe([(0.66, 0), (0.66, 0.06), (0.52, 0.08), (0.52, 0.13)], (0, 2.12, -0.10), 'y', ol, seg=32); t = P.prism([(-0.80, 2.24), (0.50, 2.24), (0.62, 2.34), (0.40, 2.66), (-0.52, 2.70), (-0.86, 2.50)], 'x', -0.46, 0.46, ol, bev=0.02); P.box(0.44, 2.28, -0.55, 0.68, 2.56, 0.10, ol, bev=0.02); P.box(-0.66, 2.30, -0.50, -0.44, 2.60, 0.18, ol, bev=0.02); P.box(-0.62, 2.40, 0.17, -0.48, 2.54, 0.20, M['glass'], bev=0.006)
    P.box(-0.10, 2.36, 0.35, 0.10, 2.56, 0.80, gun, bev=0.025); P.cyl((0, 2.45, 0.7), (0, 2.45, 2.55), 0.036, gun, seg=12); P.cyl((0, 2.45, 2.50), (0, 2.45, 2.86), 0.052, gun, seg=12, bev=0.004); P.cyl((0.12, 2.40, 0.6), (0.12, 2.40, 1.25), 0.016, gun, seg=8)
    P.cur = 'wheel'; wheel(P, 0.56, 0.36)
    P.use('apc', 'body'); [P.use('apc', 'wheel', loc=(sx * 1.20, 0.56, z), rot=(z, 0 if sx > 0 else PI, 0)) for sx in (1, -1) for z in (-2.4, -0.9, 0.6, 2.1)]


# ------------------------------------------------------------------ 2.5 t counterbalance forklift: tail -1.45, mast 0.95 … 1.07, forks to 2.1, 2.7 high
def forklift():
    P = K.prop('forklift', tile=448, lods=(0.40, 0.10), seed=77); M = mats()
    ye = mat('fk_y', None, base=(0.56, 0.29, 0.020), rough=0.42, rvar=0.15, wear=0.75, wearc=(0.16, 0.10, 0.06), wearm=0.2, wearr=0.75, edge=0.007, grime=0.7, aod=0.12, rust=0.22, rustsc=5, streak=0.1, ground=0.4, groundh=0.5, decals=[dict(img=decal('fork_name'), at=(0.6, 0.78, -0.35), n=R_, w=0.62, h=0.163, a=0.95, worn=0.3), dict(img=decal('fork_name'), at=(-0.6, 0.78, -0.35), n=L_, w=0.62, h=0.163, a=0.95, worn=0.3)])
    cw = mat('fk_cw', None, base=(0.035, 0.036, 0.038), rough=0.55, wear=0.6, wearc=(0.14, 0.12, 0.10), wearm=0.3, grime=0.6, rust=0.2, rustsc=5, decals=[dict(img=decal('hazard'), at=(0, 0.50, -1.45), n=B, w=1.05, h=0.16, a=0.95, worn=0.4, depth=0.3, ncos=0.7)]); st = mat('fk_st', None, base=(0.085, 0.085, 0.085), metal=0.6, rough=0.45, wear=0.9, wearc=(0.4, 0.4, 0.39), rust=0.35, rustsc=8, grime=0.6); seatm = mat('fk_seat', 'fabric_leather_02', 0.4, base=(0.022, 0.022, 0.023), rough=0.6, grime=0.5)
    P.prism([(-1.20, 0.28), (0.78, 0.28), (0.82, 0.34), (0.82, 0.62), (0.40, 0.66), (0.34, 0.50), (0.02, 0.50), (-0.04, 0.98), (-0.10, 1.06), (-1.16, 1.10), (-1.20, 1.04)], 'x', -0.56, 0.56, ye, bev=0.02, seg=3); P.prism([(-1.46, 0.34), (-1.18, 0.26), (-1.18, 1.06), (-1.32, 1.04), (-1.44, 0.86)], 'x', -0.55, 0.55, cw, bev=0.07, seg=5); P.box(-0.40, 1.06, -1.30, 0.40, 1.10, -0.2, cw, bev=0.015); [P.box(-0.3, 0.60 + i * 0.05, -1.475, 0.3, 0.625 + i * 0.05, -1.44, st, bev=0.004) for i in range(4)] if False else None
    P.box(-0.54, 0.48, 0.0, 0.54, 0.505, 0.40, st, bev=0.004); P.box(-0.55, 0.56, 0.55, 0.55, 1.08, 0.68, ye, bev=0.02, seg=2); P.box(-0.24, 1.10, -0.78, 0.24, 1.22, -0.26, seatm, bev=0.04, seg=4); P.xform(P.box(-0.23, 1.20, -0.84, 0.23, 1.66, -0.72, seatm, bev=0.04, seg=4), rot=(-0.16, 0, 0), pivot=(0, 1.2, -0.78))
    P.tube([(0.17 * math.cos(a), 1.30 + 0.17 * math.sin(a) * 0.55, 0.34 - 0.17 * math.sin(a) * 0.83) for a in [i * PI / 8 for i in range(16)]], 0.013, M['plast'], seg=6, closed=True); P.tube([(0, 1.30, 0.34), (0, 0.98, 0.60)], 0.022, M['plast'], seg=8); P.tube([(-0.16, 1.30, 0.34), (0.16, 1.30, 0.34)], 0.010, M['plast'], seg=5); [P.tube([(x, 1.06, 0.60), (x, 1.24, 0.52)], 0.007, st, seg=5) for x in (0.26, 0.32, 0.38)]
    # overhead guard
    for sx in (1, -1): P.tube([(sx * 0.52, 0.98, 0.62), (sx * 0.50, 2.12, 0.28), (sx * 0.50, 2.17, 0.18), (sx * 0.50, 2.17, -0.92), (sx * 0.50, 2.10, -1.0), (sx * 0.52, 1.06, -1.10)], 0.030, cw, seg=8, bend=0.10)
    [P.box(-0.50, 2.155, -0.86 + i * 0.13, 0.50, 2.185, -0.82 + i * 0.13, cw, bev=0.006) for i in range(9)]; P.lathe([(0.055, 0), (0.055, 0.09), (0, 0.12)], (0.30, 2.19, -0.8), 'y', M['amb'], seg=12); [(P.lathe([(0.030, -0.045), (0.062, -0.030), (0.072, 0.020), (0.072, 0.032), (0.060, 0.034)], (sx * 0.455, 1.90, 0.415), 'z', cw, seg=16), P.lathe([(0.061, 0.026), (0.030, 0.034), (0, 0.036)], (sx * 0.455, 1.90, 0.415), 'z', mat('fk_lens', None, base=(0.20, 0.205, 0.20), rough=0.18, grime=0.6), seg=16), P.box(sx * 0.455 - 0.014, 1.80, 0.36, sx * 0.455 + 0.014, 1.90, 0.40, cw, bev=0.003), P.box(min(sx * 0.44, sx * 0.53), 1.79, 0.355, max(sx * 0.44, sx * 0.53), 1.812, 0.415, cw, bev=0.003)) for sx in (1, -1)]
    # mast, chains, cylinders, carriage, forks
    for sx in (1, -1): P.box(sx * 0.38, 0.10, 0.94, sx * 0.50, 2.70, 1.07, st, bev=0.006); P.box(sx * 0.30, 0.12, 0.96, sx * 0.375, 2.62, 1.05, st, bev=0.005); P.cyl((sx * 0.24, 0.20, 0.93), (sx * 0.24, 1.90, 0.93), 0.034, cw, seg=10); P.cyl((sx * 0.24, 1.85, 0.93), (sx * 0.24, 2.50, 0.93), 0.020, mat('fk_chr', None, base=(0.5, 0.5, 0.5), metal=1, rough=0.2, grime=0.4), seg=10); P.box(sx * 0.11 - 0.015, 0.30, 1.00, sx * 0.11 + 0.015, 2.50, 1.02, st, bev=0); P.cyl((sx * 0.46, 0.46, 0.60), (sx * 0.46, 0.80, 0.94), 0.030, cw, seg=8)
    [P.box(-0.50, y, 0.93, 0.50, y + 0.09, 1.00, st, bev=0.008) for y in (0.12, 1.30, 2.58)]; [P.box(-0.52, y, 1.08, 0.52, y + 0.10, 1.13, st, bev=0.008) for y in (0.10, 0.48)]; [P.box(x - 0.018, 0.14, 1.09, x + 0.018, 1.18, 1.12, st, bev=0.004) for x in (-0.50, -0.25, 0, 0.25, 0.50)]; P.box(-0.52, 1.14, 1.08, 0.52, 1.19, 1.13, st, bev=0.006)
    [P.prism([(1.13, 0.08), (2.10, 0.085), (2.12, 0.095), (2.05, 0.112), (1.18, 0.135), (1.17, 0.60), (1.13, 0.60)], 'x', x - 0.065, x + 0.065, st, bev=0.004) for x in (-0.33, 0.33)]
    P.cur = 'wheel'; wheel(P, 0.31, 0.24)
    P.use('forklift', 'body'); [P.use('forklift', 'wheel', loc=(sx * 0.49, 0.31, 0.50), rot=(0, 0 if sx > 0 else PI, 0)) for sx in (1, -1)]; [P.use('forklift', 'wheel', loc=(sx * 0.49, 0.26, -0.86), rot=(0.5, 0 if sx > 0 else PI, 0), scale=(0.85, 0.84, 0.84)) for sx in (1, -1)]


# ------------------------------------------------------------------ route bus 11.0 x 2.5 x 3.0 (doors on its left side, +x)
BUS = Loft(-5.50, 5.50, Y=[(-5.50, 2.90), (-5.35, 2.965), (-4.0, 2.99), (4.6, 2.99), (5.2, 2.965), (5.42, 2.90), (5.50, 2.80)], belt=[(-5.50, 1.45), (5.50, 1.45)], hw=1.245, sill=0.34, ymid=1.0, bulge=0.012, tumble=0.018, cw=[(0, 0)], crown=0.045, rail=0.085, cap0=0.16, cap1=0.26, n0=3.6, n1=3.0, nose=[(0.3, 0.0), (1.2, 0.0), (2.4, -0.09), (2.9, -0.16)], tail=[(0.3, 0.0), (1.7, 0.0), (2.9, -0.05)])


def bus():
    P = K.prop('bus', tile=896, lods=(0.35, 0.08), seed=79); M = mats(); P.dens.update(wheel=0.8, roof=0.5)
    kw = dict(PAINT, tint=True, rust=0.22, streak=0.35)
    dec = blue('bus', 'side', (-1.25, 1.55, 0), NX, 11.2, 3.1, depth=0.25, ncos=0.7) + blue('bus', 'sidel', (1.25, 1.55, 0), X, 11.2, 3.1, depth=0.25, ncos=0.7) + blue('bus', 'front', (0, 1.55, 5.5), Z, 2.8, 3.1, depth=0.6, ncos=0.6) + blue('bus', 'rear', (0, 1.55, -5.5), NZ, 2.8, 3.1, depth=0.4, ncos=0.7)
    pt = mat('bs_paint', None, decals=dec, **kw); P.cur = 'body'; b = BUS.mesh(P, pt); P.cut(b, *[P.lathe([(0, 0), (0.60, 0), (0.60, 0.7), (0, 0.7)], (sx * 1.245 - (0.44 if sx > 0 else 0.26), 0.50, z), 'x', M['under'], seg=28, part='') for sx in (1, -1) for z in (3.3, -3.0)])
    P.box(-0.75, 2.96, -2.6, 0.75, 3.16, -0.4, pt, bev=0.06, seg=3); [P.box(-0.6, 3.158, -2.4 + i * 0.12, 0.6, 3.166, -2.34 + i * 0.12, M['plast'], bev=0) for i in range(15)]; P.box(-0.4, 2.97, 1.8, 0.4, 3.05, 2.6, pt, bev=0.03, seg=3)
    for sx, y in ((1, 2.30), (-1, 2.30)): P.tube([(sx * 1.16, 2.60, 5.36), (sx * 1.40, 2.58, 5.66), (sx * 1.42, 2.40, 5.70)], 0.014, M['plast'], seg=6, bend=0.06); P.box(sx * 1.42 - 0.10, 2.02, 5.66, sx * 1.42 + 0.10, 2.42, 5.74, M['plast'], bev=0.03, seg=3)
    [P.tube([(x, 1.24, 5.50), (x + 0.75, 1.46, 5.485)], 0.010, M['plast'], seg=5) for x in (-0.95, 0.05)]; P.box(-0.9, 0.36, -5.2, 0.9, 0.42, 5.2, M['under'], bev=0)
    P.cur = 'wheel'; wheel(P, 0.49, 0.28); P.use('bus', 'body')
    for z, d in ((3.3, 0), (-3.0, 1)): [P.use('bus', 'wheel', loc=(sx * x, 0.49, z), rot=(z, 0 if sx > 0 else PI, 0)) for sx in (1, -1) for x in ((1.06, 0.74) if d else (1.05,))]


def bus_wreck():
    P = K.prop('bus_wreck', tile=512, lods=(0.40, 0.09), seed=81); skin, inn, wire = burnt('bw_skin', (0.215, 0.128, 0.080), [dict(img=decal(f'busburn{i}'), at=(sx * 1.25, 1.55, 0), n=(sx, 0, 0), w=10.9, h=2.7, a=0.94, worn=0, rough=0.8, depth=0.25, ncos=0.35) for i, sx in enumerate((1, -1))]); P.dens.update(inside=0.5, rim=0.8); P.cur = 'shell'; sq = lambda a, b, c, d: [(a, c), (b, c), (b, d), (a, d)]
    shell(BUS, P, skin, inn, [sq(a, a + 0.98, 1.53, 2.37) for a in (-5.10, -4.02, -2.94, -1.86, -0.78, 0.30, 1.38, 2.46)] + [sq(3.57, 4.34, 1.42, 2.37)], [P.box(-1.08, 1.26, 5.1, 1.08, 2.34, 6.0, inn, bev=0, part=''), P.box(-0.92, 1.78, -6, 0.92, 2.34, -5.2, inn, bev=0, part=''), P.box(1.0, 0.46, 4.40, 1.6, 2.40, 5.36, inn, bev=0, part=''), P.box(1.0, 0.46, -0.78, 1.6, 2.40, 0.22, inn, bev=0, part='')], 0.60, 1.245, (3.3, -3.0))
    P.cur = 'inside'; P.grid(lambda u, v: (lerp(-1.18, 1.18, u), 0.50 + 0.02 * mnoise.noise(Vector((u * 5, v * 20, 2))), lerp(-5.2, 5.2, v)), 8, 30, inn, thick=0.02, face=(0, 1, 0))
    for i in range(8): [seat(P, wire, x, 0.55, -4.4 + i * 1.0, 0.80, 0.70, 0.12) for x in (-0.76, 0.76) if not (x > 0 and i in (4, 5))]
    [P.tube([(-1.18, 2.4, z), (-0.9, 2.86, z), (0.9, 2.86, z), (1.18, 2.4, z)], 0.02, inn, seg=5, bend=0.1) for z in (-4.0, -2.0, 0, 2.0, 4.0)]; wheel_col(P, wire, -0.62, 1.24, 4.75); P.box(-1.1, 0.5, 4.9, 0.3, 1.12, 5.3, inn, bev=0.03)
    P.cur = 'rim'; wheel(P, 0.49, 0.28, 'rim', burnt=True); P.use('bus_wreck', 'shell'); P.use('bus_wreck', 'inside'); [P.use('bus_wreck', 'rim', loc=(sx * 1.05, 0.33, z), rot=(z, 0 if sx > 0 else PI, 0.04 * sx)) for sx in (1, -1) for z in (3.3, -3.0)]
    def df(p):
        n = mnoise.noise(Vector((p.x * 1.4 + 4, p.y * 1.6, p.z * 0.9))); m = mnoise.noise(Vector((p.x * 4 + 4, p.y * 5, p.z * 3))); k = min(1, max(0, (p.y - 0.5) / 0.4)); q = p.copy(); q.x += (n * 0.05 + m * 0.012) * k; q.y += (m * 0.016 + n * 0.025) * k
        if p.y > 2.6: q.y -= 0.16 * max(0, 1 - ((p.z + 0.6) / 2.6) ** 2) * max(0, 1 - (p.x / 1.2) ** 2)
        q.y = max(0.0, q.y - 0.15); return q
    P.deform = {'bus_wreck': df}


if __name__ == '__main__': K.run({'truck': truck, 'miltruck': miltruck, 'apc': apc, 'forklift': forklift, 'bus': bus, 'bus_wreck': bus_wreck}, ARGS)
