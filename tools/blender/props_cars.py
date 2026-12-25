"""Cars pack -> public/models/props/cars.glb: sedan, one-box van, kei truck, pickup, their burnt-out wrecks. Generic late-80s / 90s Japanese shapes, no real make.
    blender -b --factory-startup --python tools/blender/props_cars.py -- [preview] [name…|all]      (see Pack.run; blueprints.py first)
Footprints: World.vehicle (src/world.js), K.veh (outskirts-kit), K.car (facility, metro-props), KINDS.wreck (cover.js). Front = +z."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
import carbody; importlib.reload(carbody)
from carbody import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('cars', size=2048)
PAINT = dict(base=(0.72, 0.72, 0.72), tint=True, rough=0.27, rvar=0.10, metal=0.0, wear=0.42, wearc=(0.17, 0.095, 0.06), wearm=0.1, wearr=0.8, edge=0.006, grime=0.42, aod=0.10, rust=0.18, rustsc=3.0, streak=0.16, ground=0.55, groundh=0.42, noisec=0.07)


def common():
    return dict(well=mat('car_well', None, base=(0.012, 0.012, 0.012), rough=0.95, grime=0.6), under=mat('car_under', None, base=(0.022, 0.020, 0.018), rough=0.95, grime=0.5, rust=0.3, rustsc=5), plast=mat('car_plast', None, base=(0.022, 0.022, 0.023), rough=0.62, grime=0.6, wear=0.3, wearc=(0.07, 0.07, 0.07), wearm=0),
                glass=mat('car_glass', None, base=(0.30, 0.31, 0.32), rough=0.08, metal=0.9, grime=0.3), chrome=mat('car_chrome', None, base=(0.55, 0.55, 0.55), rough=0.2, metal=1.0, grime=0.4))


def mirrors(P, M, paint, x, y, z, s=1.0, black=True):
    m = M['plast'] if black else paint; P.box(x - 0.02, y - 0.03, z - 0.035, x + 0.06 * s, y + 0.015, z + 0.035, m, bev=0.008); P.box(x + 0.03 * s, y - 0.055 * s, z - 0.045, x + 0.20 * s, y + 0.075 * s, z + 0.045, m, bev=0.028, seg=3); P.box(x + 0.045 * s, y - 0.040 * s, z - 0.0475, x + 0.185 * s, y + 0.060 * s, z - 0.044, M['glass'], bev=0.004)


def wipers(P, M, pts):
    for a, b in pts: P.tube([a, b], 0.006, M['plast'], seg=5); P.tube([tuple(lerp(p, q, 0.35) + d for p, q, d in zip(a, b, (0, 0.012, 0.010))), tuple(lerp(p, q, 1.02) + d for p, q, d in zip(a, b, (0, 0.006, 0.008)))], 0.004, M['plast'], seg=4)


def arches(L, P, body, wheels, r, well, hw):
    """Cut the wheel houses (closed body) and put a rolled lip round them."""
    cs = []
    for z in wheels:
        for sx in (1, -1): cs.append(P.lathe([(0, 0), (r, 0), (r, 0.5), (0, 0.5)], (sx * hw - (0.27 if sx > 0 else 0.23), r * 0.86, z), 'x', well, seg=28, part=''))
    P.cut(body, *cs)


# ------------------------------------------------------------------ sedan 4.40 x 1.72 x 1.43 (axles +1.36 / -1.24)
SEDAN = Loft(-2.20, 2.20, Y=[(-2.20, 0.86), (-2.05, 0.915), (-1.62, 0.955), (-1.50, 0.985), (-1.05, 1.345), (-0.85, 1.400), (-0.30, 1.432), (0.20, 1.410), (0.40, 1.370), (0.98, 0.985), (1.10, 0.945), (1.60, 0.885), (2.02, 0.790), (2.14, 0.735), (2.20, 0.68)],
             belt=[(-2.20, 0.845), (-1.90, 0.900), (-1.50, 0.925), (0.0, 0.915), (1.10, 0.895), (1.70, 0.820), (2.20, 0.665)], hw=[(-2.2, 0.835), (-1.0, 0.86), (1.0, 0.86), (2.2, 0.825)], sill=0.215, ymid=0.56, bulge=0.40, tumble=0.46,
             cw=[(-1.7, 0), (-1.45, -0.12), (-1.05, -0.12), (-0.6, 0), (0.2, 0), (0.45, 0.20), (1.0, 0.20), (1.25, 0)], crown=0.030, rail=0.030, cap0=0.34, cap1=0.40, n0=3.6, n1=3.0, tail=[(0.2, -0.05), (0.30, 0.035), (0.56, 0.040), (0.62, 0.0), (0.84, -0.01), (0.95, -0.05)], nose=[(0.2, -0.06), (0.28, 0.030), (0.52, 0.045), (0.58, 0.0), (0.72, -0.015), (0.80, -0.10)], stations=(-1.2, 0.7))


def sedan():
    P = K.prop('sedan', tile=768, lods=(0.40, 0.10), seed=51); M = common(); P.dens.update(wheel=1.2, under=0.4, plate=1.0)
    dec = blue('sedan', 'side', (0.9, 0.8, 0), X, 4.6, 1.6, depth=0.6, ncos=0.55, mir=True) + blue('sedan', 'front', (0, 0.8, 2.2), Z, 2.0, 1.6, depth=0.6, ncos=0.72) + blue('sedan', 'rear', (0, 0.8, -2.2), NZ, 2.0, 1.6, depth=0.6, ncos=0.72) + blue('sedan', 'top', (0, 1.4, 0), Yv, 2.0, 4.6, up=Z, depth=0.75, ncos=0.45)
    pt = mat('sd_paint', None, decals=dec, **PAINT); P.cur = 'half'
    b = SEDAN.mesh(P, pt); arches(SEDAN, P, b, (1.36, -1.24), 0.345, M['well'], 0.86); halve(b)
    mirrors(P, M, pt, 0.742, 0.965, 0.83); P.box(0.0, 0.205, -1.85, 0.62, 0.24, 1.75, M['under'], bev=0); P.box(0.0, 0.16, -2.0, 0.12, 0.215, 1.2, M['under'], bev=0.01)
    P.cur = 'wheel'; wheel(P, 0.302, 0.185)
    P.cur = 'extra'; wipers(P, M, [((-0.10, 1.000, 0.985), (0.42, 1.075, 0.86)), ((-0.62, 0.985, 0.93), (-0.08, 1.085, 0.865))]); P.tube([(0.45, 0.24, -2.0), (0.45, 0.235, -2.22)], 0.022, M['chrome'], seg=8); P.tube([(-0.62, 0.96, -1.75), (-0.62, 1.55, -1.95)], 0.0035, M['plast'], seg=4)
    for out in ('car',):
        P.use(out, 'half'); P.use(out, 'half', scale=(-1, 1, 1)); P.use(out, 'extra')
        for z in (1.36, -1.24): P.use(out, 'wheel', loc=(0.755, 0.300, z)); P.use(out, 'wheel', loc=(-0.755, 0.300, z), rot=(0, PI, 0))


# ------------------------------------------------------------------ one-box van 5.2 x 1.98 x 2.23 (axles +1.72 / -1.45)
VAN = Loft(-2.60, 2.60, Y=[(-2.60, 2.02), (-2.50, 2.130), (-2.30, 2.185), (-1.0, 2.225), (1.30, 2.205), (1.72, 2.150), (1.86, 2.060), (2.30, 1.220), (2.40, 1.120), (2.54, 1.020), (2.60, 0.95)],
           belt=[(-2.60, 1.185), (1.80, 1.185), (2.30, 1.120), (2.60, 0.93)], hw=[(-2.6, 0.975), (1.5, 0.985), (2.6, 0.955)], sill=0.33, ymid=0.80, bulge=0.13, tumble=0.13, cw=[(-2.6, 0), (1.4, 0), (1.85, 0.13), (2.32, 0.13), (2.5, 0)], crown=0.035, rail=0.055, cap0=0.22, cap1=0.36, n0=4.2, n1=3.0,
           tail=[(0.3, -0.02), (0.42, 0.055), (0.66, 0.055), (0.70, 0.0), (1.3, 0.0), (2.1, -0.10)], nose=[(0.3, -0.03), (0.42, 0.045), (0.70, 0.050), (0.74, 0.0), (1.0, -0.02), (1.15, -0.10)], stations=(1.55, 2.1))


def van():
    P = K.prop('van', tile=768, lods=(0.40, 0.10), seed=53); M = common(); P.dens.update(wheel=1.2)
    dec = blue('van', 'side', (1.0, 1.2, 0), X, 5.4, 2.4, depth=0.6, ncos=0.55, mir=True) + blue('van', 'front', (0, 1.2, 2.6), Z, 2.3, 2.4, depth=1.0, ncos=0.55) + blue('van', 'rear', (0, 1.2, -2.6), NZ, 2.3, 2.4, depth=0.6, ncos=0.6) + [d for d in blue('van', 'top', (0, 2.2, 0), Yv, 2.3, 5.4, up=Z, depth=0.4, ncos=0.8) if '_glass' not in d['img']]
    pt = mat('vn_paint', None, decals=dec, **PAINT); P.cur = 'half'
    b = VAN.mesh(P, pt); arches(VAN, P, b, (1.72, -1.45), 0.375, M['well'], 0.98); halve(b)
    mirrors(P, M, pt, 0.93, 1.42, 1.98, 1.15); P.box(0.0, 0.30, -2.2, 0.72, 0.34, 2.0, M['under'], bev=0); P.tube([(0.90, 2.17, -2.2), (0.90, 2.17, 1.4)], 0.010, M['plast'], seg=5)
    P.cur = 'wheel'; wheel(P, 0.330, 0.195); P.cur = 'extra'; wipers(P, M, [((-0.05, 1.235, 2.345), (0.62, 1.40, 2.24)), ((-0.72, 1.225, 2.31), (-0.06, 1.42, 2.245))])
    P.use('van', 'half'); P.use('van', 'half', scale=(-1, 1, 1)); P.use('van', 'extra')
    for z in (1.72, -1.45): P.use('van', 'wheel', loc=(0.865, 0.330, z)); P.use('van', 'wheel', loc=(-0.865, 0.330, z), rot=(0, PI, 0))


# ------------------------------------------------------------------ kei truck 3.40 x 1.475 x 1.77 (axles +1.05 / -0.95), drop-side bed
KEI = Loft(0.32, 1.70, Y=[(0.32, 1.70), (0.42, 1.745), (0.80, 1.765), (1.02, 1.735), (1.13, 1.660), (1.46, 1.060), (1.56, 0.960), (1.66, 0.900), (1.70, 0.86)], belt=[(0.32, 1.055), (1.30, 1.055), (1.50, 0.960), (1.70, 0.84)], hw=[(0.32, 0.71), (1.2, 0.71), (1.70, 0.69)], sill=0.34, ymid=0.70, bulge=0.12, tumble=0.14,
           cw=[(0.3, 0), (0.9, 0), (1.12, 0.09), (1.46, 0.09), (1.6, 0)], crown=0.025, rail=0.045, cap0=0.08, cap1=0.24, n0=6, n1=3.0, nose=[(0.3, -0.02), (0.40, 0.030), (0.60, 0.035), (0.63, 0.0), (0.9, -0.03)], stations=(0.95, 1.3))


def kei():
    P = K.prop('kei', tile=576, lods=(0.40, 0.10), seed=55); M = common(); P.dens.update(wheel=1.1)
    dec = blue('kei', 'side', (0.72, 0.95, 0), X, 3.6, 1.9, depth=0.5, ncos=0.55, mir=True) + blue('kei', 'front', (0, 0.95, 1.70), Z, 1.8, 1.9, depth=0.9, ncos=0.55) + blue('kei', 'rear', (0, 0.95, 0.32), NZ, 1.8, 1.9, depth=0.3, ncos=0.7)
    pt = mat('ke_paint', None, decals=dec, **PAINT); bed = mat('ke_bed', None, base=(0.62, 0.62, 0.62), tint=True, rough=0.45, wear=1.0, wearc=(0.30, 0.29, 0.28), wearr=0.5, edge=0.005, grime=0.8, aod=0.15, rust=0.34, rustsc=4, streak=0.3, ground=0.45, groundh=0.6, dent=0.004)
    P.cur = 'half'; b = KEI.mesh(P, pt); cs = [P.lathe([(0, 0), (0.315, 0), (0.315, 0.5), (0, 0.5)], (sx * 0.71 - (0.27 if sx > 0 else 0.23), 0.27, 1.05), 'x', M['well'], seg=24, part='') for sx in (1, -1)]; P.cut(b, *cs); halve(b)
    mirrors(P, M, pt, 0.66, 1.28, 1.24, 1.0)
    # bed: floor, folded gates with pressed ribs and latches, head board guard
    P.box(0, 0.640, -1.70, 0.700, 0.668, 0.29, bed, bev=0.003); P.box(0.02, 0.50, -1.62, 0.36, 0.62, 0.30, M['under'], bev=0.01); P.box(0, 0.40, -1.5, 0.30, 0.50, 1.0, M['under'], bev=0.01)
    P.box(0.692, 0.660, -1.69, 0.728, 0.945, 0.285, bed, bev=0.006); [P.box(0.727, 0.695, z0, 0.737, 0.905, z0 + 0.42, bed, bev=0.005) for z0 in (-1.62, -1.12, -0.62, -0.12)]; P.box(0.688, 0.930, -1.70, 0.734, 0.952, 0.29, bed, bev=0.006)
    P.box(0, 0.660, -1.715, 0.695, 0.945, -1.685, bed, bev=0.006); [P.box(x0, 0.70, -1.724, x0 + 0.30, 0.90, -1.714, bed, bev=0.005) for x0 in (0.03, 0.37)]; [P.box(0.722, 0.90, z - 0.03, 0.746, 0.965, z + 0.03, M['chrome'], bev=0.004) for z in (-1.60, 0.20)]
    P.tube([(0, 1.62, 0.27), (0.62, 1.62, 0.27), (0.66, 1.55, 0.27), (0.66, 0.66, 0.27)], 0.018, bed, seg=8, bend=0.06); [P.tube([(0, y, 0.27), (0.66, y, 0.27)], 0.012, bed, seg=6) for y in (1.10, 1.35)]
    P.box(0.42, 0.54, -1.71, 0.66, 0.63, -1.68, M['plast'], bev=0.006); P.box(0.44, 0.555, -1.716, 0.54, 0.618, -1.708, mat('ke_red', None, base=(0.22, 0.012, 0.010), rough=0.15), bev=0.003); P.box(0.55, 0.555, -1.716, 0.64, 0.618, -1.708, mat('ke_amb', None, base=(0.45, 0.13, 0.012), rough=0.15), bev=0.003)
    P.cur = 'wheel'; wheel(P, 0.268, 0.150); P.cur = 'extra'; wipers(P, M, [((-0.04, 1.075, 1.475), (0.44, 1.20, 1.385)), ((-0.52, 1.07, 1.455), (-0.05, 1.21, 1.385))])
    P.use('keitruck', 'half'); P.use('keitruck', 'half', scale=(-1, 1, 1)); P.use('keitruck', 'extra')
    for z in (1.05, -0.95): P.use('keitruck', 'wheel', loc=(0.625, 0.268, z)); P.use('keitruck', 'wheel', loc=(-0.625, 0.268, z), rot=(0, PI, 0))


# ------------------------------------------------------------------ 4x4 pickup 5.2 x 1.86 x 1.72 (axles +1.62 / -1.58)
PICK = Loft(0.02, 2.60, Y=[(0.02, 1.640), (0.10, 1.690), (0.40, 1.715), (0.72, 1.695), (0.86, 1.630), (1.30, 1.170), (1.42, 1.120), (2.00, 1.080), (2.42, 1.020), (2.54, 0.960), (2.60, 0.89)], belt=[(0.02, 1.050), (1.30, 1.050), (2.0, 1.000), (2.60, 0.87)], hw=[(0.02, 0.885), (1.4, 0.895), (2.60, 0.865)], sill=0.42, ymid=0.78, bulge=0.20, tumble=0.36,
            cw=[(0, 0), (0.6, 0), (0.86, 0.16), (1.30, 0.16), (1.55, 0)], crown=0.028, rail=0.032, cap0=0.05, cap1=0.34, n0=8, n1=3.4, nose=[(0.4, -0.04), (0.48, 0.050), (0.72, 0.055), (0.76, 0.0), (1.0, -0.02), (1.1, -0.06)], stations=(0.6, 1.1))


def pickup():
    P = K.prop('pickup', tile=704, lods=(0.40, 0.10), seed=57); M = common(); P.dens.update(wheel=1.1)
    dec = blue('pickup', 'side', (0.9, 0.95, 0), X, 5.4, 1.9, depth=0.6, ncos=0.55, mir=True) + blue('pickup', 'front', (0, 0.95, 2.60), Z, 2.2, 1.9, depth=0.6, ncos=0.72) + [dict(d, depth=2.6, ncos=0.30) for d in blue('pickup', 'front', (0, 0.95, 2.60), Z, 2.2, 1.9) if '_glass' in d['img'] or '_trim' in d['img']][:0] + blue('pickup', 'rear', (0, 0.95, 0.02), NZ, 2.2, 1.9, depth=0.3, ncos=0.7)
    ws = [dict(img=os.path.join(BP, 'pickup_front_glass.png'), at=(0, 0.95, 2.60), n=Z, w=2.2, h=1.9, a=1, depth=2.6, ncos=0.45, worn=0, rough=0.05, relief=-0.004, shield=1.0)]
    pt = mat('pk_paint', None, decals=dec + ws, **PAINT); bed = mat('pk_bed', None, base=(0.70, 0.70, 0.70), tint=True, rough=0.32, wear=0.7, wearc=(0.22, 0.14, 0.09), wearm=0.1, wearr=0.8, edge=0.006, grime=0.7, aod=0.15, rust=0.26, rustsc=3, streak=0.2, ground=0.5, groundh=0.6)
    P.cur = 'half'; b = PICK.mesh(P, pt); cs = [P.lathe([(0, 0), (0.44, 0), (0.44, 0.5), (0, 0.5)], (sx * 0.89 - (0.27 if sx > 0 else 0.23), 0.40, 1.62), 'x', M['well'], seg=26, part='') for sx in (1, -1)]; P.cut(b, *cs); halve(b); mirrors(P, M, pt, 0.84, 1.18, 1.12, 1.15)
    side = P.prism([(-2.58, 0.50), (-2.09, 0.50)] + arc(-1.58, 0.44, 0.44, 172, 8, 14) + [(-1.07, 0.50), (0.00, 0.50), (0.00, 1.10), (-2.58, 1.10)], 'x', 0.815, 0.895, bed, bev=0.018, seg=3)
    P.box(0.795, 1.075, -2.585, 0.910, 1.115, 0.0, bed, bev=0.012, seg=3); P.box(0, 0.62, -2.56, 0.82, 0.66, 0.0, bed, bev=0.003); P.box(0, 0.62, -0.05, 0.84, 1.10, -0.005, bed, bev=0.006); P.box(0.52, 0.65, -2.0, 0.82, 0.86, -1.16, bed, bev=0.03, seg=3)
    P.box(0, 0.62, -2.600, 0.800, 1.095, -2.545, bed, bev=0.012, seg=3); P.box(0, 0.92, -2.606, 0.09, 0.985, -2.598, M['plast'], bev=0.004); [P.box(0.823, y0, -2.604, 0.888, y1, -2.578, mat(f'pk_l{i}', None, base=c, rough=0.12), bev=0.006) for i, (y0, y1, c) in enumerate(((0.68, 0.80, (0.45, 0.45, 0.43)), (0.81, 0.90, (0.42, 0.12, 0.012)), (0.91, 1.04, (0.20, 0.010, 0.010))))]
    P.box(0, 0.46, -2.72, 0.86, 0.60, -2.60, M['plast'], bev=0.02, seg=3); P.box(0, 0.42, -2.4, 0.36, 0.56, 2.2, M['under'], bev=0.01); P.cyl((0, 0.38, 1.62), (0.75, 0.38, 1.62), 0.055, M['under'], seg=8); P.cyl((0, 0.38, -1.58), (0.75, 0.38, -1.58), 0.055, M['under'], seg=8); P.lathe([(0, -0.14), (0.10, -0.10), (0.14, 0), (0.10, 0.10), (0, 0.14)], (0.0, 0.38, -1.58), 'x', M['under'], seg=10)
    P.box(0.02, 1.62, 0.02, 0.05, 1.66, 0.05, M['plast'], bev=0) if False else None; P.tube([(0, 1.62, -0.10), (0.66, 1.62, -0.10), (0.72, 1.55, -0.10), (0.76, 1.10, -0.10)], 0.024, M['plast'], seg=8, bend=0.10)
    P.cur = 'wheel'; wheel(P, 0.385, 0.245); P.cur = 'extra'; wipers(P, M, [((-0.05, 1.170, 1.335), (0.52, 1.275, 1.20)), ((-0.66, 1.165, 1.27), (-0.06, 1.295, 1.205))])
    P.use('pickup', 'half'); P.use('pickup', 'half', scale=(-1, 1, 1)); P.use('pickup', 'extra')
    for z in (1.62, -1.58): P.use('pickup', 'wheel', loc=(0.775, 0.385, z)); P.use('pickup', 'wheel', loc=(-0.775, 0.385, z), rot=(0, PI, 0))


# ------------------------------------------------------------------ burnt-out shells: open windows, seat frames, no tyres, buckled panels
def car_wreck():
    P = K.prop('car_wreck', tile=704, lods=(0.42, 0.10), seed=59); skin, inn, wire = burnt(); P.dens.update(inside=0.55, rim=0.8, hood=0.9); P.cur = 'shell'
    b = shell(SEDAN, P, skin, inn, [[(-1.40, 0.95), (-0.76, 0.95), (-0.76, 1.35), (-0.95, 1.35), (-1.16, 1.24)], [(-0.70, 0.95), (0.08, 0.95), (0.08, 1.365), (-0.70, 1.36)], [(0.17, 0.95), (1.02, 0.95), (0.96, 1.02), (0.54, 1.31), (0.44, 1.36), (0.17, 1.365)]],
              [P.prism([(0.50, 1.22), (0.44, 1.60), (1.3, 1.60), (1.3, 0.975), (1.00, 0.975)] if False else [(0.52, 1.36), (0.60, 1.62), (1.30, 1.40), (1.04, 0.985)], 'x', -0.60, 0.60, inn, bev=0, part=''), P.prism([(-1.12, 1.33), (-1.30, 1.55), (-1.75, 1.20), (-1.47, 0.995)], 'x', -0.55, 0.55, inn, bev=0, part=''),
               P.box(-0.70, 0.60, 1.18, 0.70, 1.2, 2.00, inn, bev=0, part=''), *[P.box(sx * 0.46, 0.60, 2.0, sx * 0.79, 0.725, 2.4, inn, bev=0, part='') for sx in (1, -1)], P.box(-0.42, 0.61, 2.0, 0.42, 0.71, 2.4, inn, bev=0, part=''), *[P.box(sx * 0.46, 0.67, -2.4, sx * 0.79, 0.835, -2.05, inn, bev=0, part='') for sx in (1, -1)]], 0.345, 0.86, (1.36, -1.24))
    P.cur = 'inside'; P.grid(lambda u, v: (lerp(-0.80, 0.80, u), 0.225 + 0.05 * math.exp(-((u - 0.5) * 9) ** 2) + 0.012 * mnoise.noise(Vector((u * 6, v * 9, 1))), lerp(-1.95, 1.05, v)), 10, 18, inn, thick=0.01, face=(0, 1, 0))
    for x in (-0.36, 0.36): seat(P, wire, x, 0.24, 0.05); seat(P, wire, x, 0.26, -0.72, 0.60, 0.55)
    P.prism([(0.98, 0.55), (1.08, 0.55), (1.12, 0.93), (0.78, 0.90), (0.74, 0.80), (0.92, 0.74)], 'x', -0.76, 0.76, inn, bev=0.012); wheel_col(P, wire, -0.36, 0.86, 0.62)
    # engine bay: block, radiator, strut towers, battery tray
    P.box(-0.34, 0.36, 1.30, 0.20, 0.74, 1.78, inn, bev=0.025, seg=2); P.box(-0.30, 0.74, 1.36, 0.16, 0.80, 1.70, wire, bev=0.02); [P.tube([(-0.24 + i * 0.13, 0.70, 1.76), (-0.24 + i * 0.13, 0.62, 1.88), (-0.10 + i * 0.04, 0.50, 1.90)], 0.018, wire, seg=6, bend=0.05) for i in range(4)]; P.box(-0.42, 0.34, 1.96, 0.42, 0.70, 2.01, wire, bev=0.005); [P.lathe([(0.10, 0), (0.09, 0.16), (0.05, 0.18), (0, 0.18)], (sx * 0.58, 0.62, 1.38), 'y', inn, seg=12) for sx in (1, -1)]; P.box(0.34, 0.56, 1.60, 0.54, 0.74, 1.88, inn, bev=0.01); P.box(-0.72, 0.24, 1.15, 0.72, 0.36, 2.05, inn, bev=0.02)
    P.cur = 'hood'; P.grid(lambda u, v: (lerp(-0.70, 0.70, u) * (1 - 0.05 * v), 0.030 * (1 - (2 * u - 1) ** 2) - 0.10 * v * v + 0.030 * math.sin(PI * v) * math.sin(3 * PI * u), v * 0.98), 12, 12, skin, thick=0.012, face=(0, 1, 0), sharp=60); P.box(-0.55, -0.055, 0.12, 0.55, -0.030, 0.16, skin, bev=0.004)
    P.cur = 'door'; P.prism([(0.125, 0.25), (1.03, 0.25), (1.12, 0.60), (1.08, 0.91), (0.125, 0.91)], 'x', -0.03, 0.0, skin, bev=0.008); P.box(-0.05, 0.40, 0.25, -0.03, 0.78, 0.95, inn, bev=0.01); P.tube([(-0.015, 0.90, 0.14), (-0.13, 1.36, 0.16), (-0.14, 1.36, 0.46), (-0.02, 0.92, 1.04)], 0.011, skin, seg=6, bend=0.03)
    P.cur = 'rim'; wheel(P, 0.302, 0.185, 'rim', burnt=True)
    for out, hood, seed in (('car_wreck', True, 3.1), ('car_wreck_b', False, 8.7)):
        for s in ('shell', 'inside'): P.use(out, s)
        if hood: P.use(out, 'hood', loc=(0.02, 0.935, 1.12), rot=(-0.62, 0.02, 0.03))
        else: P.use(out, 'hood', loc=(-0.02, 0.945, 1.10), rot=(0.10, 0.01, -0.02))
        for i, (x, z) in enumerate(((0.755, 1.36), (-0.755, 1.36), (0.755, -1.24), (-0.755, -1.24))):
            if (hood and i == 1) or (not hood and i == 2): continue
            P.use(out, 'rim', loc=(x, 0.20 + (0.02 if i % 2 else 0), z), rot=(0.4 * i, 0.10 * (i % 2) if x > 0 else PI - 0.12 * (i % 2), 0.06 if x > 0 else -0.05))
        if not hood: P.use(out, 'door', loc=(1.17, 0.02, 0.50), rot=(0, 0.95, 0.0)) if False else P.use(out, 'door', loc=(-0.98, -0.18, 0.32), rot=(0, 0.0, 1.30))
        P.deform = getattr(P, 'deform', {})
        def df(p, sd=seed, dr=0.10):                                     # sits on its rims, roof sagging, panels buckled
            n = mnoise.noise(Vector((p.x * 2.1 + sd, p.y * 2.4, p.z * 1.7))); m = mnoise.noise(Vector((p.x * 6 + sd, p.y * 7, p.z * 5))); k = min(1, max(0, (p.y - 0.25) / 0.4)); q = p.copy(); q.x += (n * 0.035 + m * 0.010) * k; q.y += (m * 0.012 + n * 0.018) * k; q.z += n * 0.03 * k
            if p.y > 1.2: q.y -= 0.055 * max(0, 1 - ((p.z + 0.3) / 0.9) ** 2) * max(0, 1 - (p.x / 0.6) ** 2)
            q.y = max(0.0, q.y - dr); return q
        P.deform[out] = df


def van_wreck():
    P = K.prop('van_wreck', tile=640, lods=(0.42, 0.10), seed=61); skin, inn, wire = burnt(); P.dens.update(inside=0.5, rim=0.8); P.cur = 'shell'
    sq = lambda a, b, c, d: [(a, c), (b, c), (b, d), (a, d)]
    shell(VAN, P, skin, inn, [[(1.38, 1.27), (2.10, 1.27), (1.82, 1.86), (1.70, 1.92), (1.38, 1.92)], sq(0.14, 1.14, 1.31, 1.87), sq(-1.00, -0.10, 1.31, 1.87), [(-2.28, 1.31), (-1.14, 1.31), (-1.14, 1.87), (-2.20, 1.87)]],
          [P.prism([(1.88, 1.90), (2.10, 2.10), (2.70, 1.40), (2.28, 1.23)], 'x', -0.72, 0.72, inn, bev=0, part=''), P.box(-0.72, 1.34, -2.8, 0.72, 1.88, -2.35, inn, bev=0, part=''), *[P.box(sx * 0.60, 0.80, 2.3, sx * 0.90, 0.96, 2.8, inn, bev=0, part='') for sx in (1, -1)], P.box(-0.54, 0.81, 2.35, 0.54, 0.955, 2.8, inn, bev=0, part=''), P.box(0.9, 0.44, 0.04, 1.2, 1.955, 1.22, inn, bev=0, part='')], 0.375, 0.98, (1.72, -1.45))
    P.cur = 'inside'; P.grid(lambda u, v: (lerp(-0.92, 0.92, u), 0.42 + 0.014 * mnoise.noise(Vector((u * 6, v * 12, 4))), lerp(-2.45, 1.30, v)), 10, 20, inn, thick=0.012, face=(0, 1, 0)); P.box(-0.90, 0.36, 1.25, 0.90, 0.74, 1.45, inn, bev=0.03)
    for x in (-0.45, 0.45): seat(P, wire, x, 0.72, 1.36, 0.48, 0.62, 0.18)
    for x in (-0.42, 0.35): seat(P, wire, x, 0.42, 0.15 if x < 0 else -0.35, 0.80, 0.56, 0.3)
    P.prism([(2.22, 0.70), (2.34, 0.70), (2.34, 1.14), (1.98, 1.12), (1.94, 1.02), (2.12, 0.96)], 'x', -0.86, 0.86, inn, bev=0.012); wheel_col(P, wire, -0.45, 1.16, 1.86); [P.tube([(-0.92, 2.08, z), (0, 2.15, z), (0.92, 2.08, z)], 0.014, inn, seg=5) for z in (-1.8, -1.0, -0.2, 0.6)]
    P.cur = 'rim'; wheel(P, 0.330, 0.195, 'rim', burnt=True)
    P.use('van_wreck', 'shell'); P.use('van_wreck', 'inside')
    for i, (x, z) in enumerate(((0.86, 1.72), (-0.86, 1.72), (-0.86, -1.45))): P.use('van_wreck', 'rim', loc=(x, 0.215, z), rot=(0.4 * i, 0 if x > 0 else PI, 0.05))
    def df(p):
        n = mnoise.noise(Vector((p.x * 1.7 + 4, p.y * 1.9, p.z * 1.3))); m = mnoise.noise(Vector((p.x * 5 + 4, p.y * 6, p.z * 4.4))); k = min(1, max(0, (p.y - 0.4) / 0.4)); q = p.copy(); q.x += (n * 0.040 + m * 0.010) * k; q.y += (m * 0.014 + n * 0.022) * k; q.z += n * 0.03 * k
        if p.y > 1.9: q.y -= 0.075 * max(0, 1 - ((p.z + 0.4) / 1.6) ** 2) * max(0, 1 - (p.x / 0.9) ** 2)
        q.y = max(0.0, q.y - 0.115); return q
    P.deform = {'van_wreck': df}


def pickup_wreck():
    P = K.prop('pickup_wreck', tile=576, lods=(0.42, 0.10), seed=63); skin, inn, wire = burnt(); P.dens.update(inside=0.5, rim=0.8); P.cur = 'shell'
    shell(PICK, P, skin, inn, [[(0.17, 1.15), (1.17, 1.15), (0.84, 1.565), (0.72, 1.625), (0.17, 1.635)]],
          [P.prism([(0.80, 1.60), (1.00, 1.80), (1.65, 1.32), (1.21, 1.185)], 'x', -0.66, 0.66, inn, bev=0, part=''), P.box(-0.62, 1.17, -0.3, 0.62, 1.57, 0.12, inn, bev=0, part=''), *[P.box(sx * 0.56, 0.72, 2.3, sx * 0.83, 0.88, 2.8, inn, bev=0, part='') for sx in (1, -1)], P.box(-0.50, 0.73, 2.35, 0.50, 0.87, 2.8, inn, bev=0, part=''), P.box(-0.62, 0.80, 1.52, 0.62, 1.4, 2.42, inn, bev=0, part='')], 0.42, 0.89, (1.62,))
    for s in (1, -1):                                                     # bed sides, inner wheel boxes
        P.prism([(-2.58, 0.50), (-2.02, 0.50)] + arc(-1.58, 0.44, 0.42, 172, 8, 12) + [(-1.12, 0.50), (0.00, 0.50), (0.00, 1.10), (-2.58, 1.10)], 'x', *sorted((s * 0.845, s * 0.890)), skin, bev=0.012, seg=2); P.box(*sorted((s * 0.80, s * 0.905))[:1], 1.075, -2.585, sorted((s * 0.80, s * 0.905))[1], 1.112, 0.0, skin, bev=0.010); P.box(min(s * 0.52, s * 0.84), 0.62, -2.0, max(s * 0.52, s * 0.84), 0.86, -1.16, inn, bev=0.03)
    P.grid(lambda u, v: (lerp(-0.84, 0.84, u), 0.635 + 0.010 * abs(math.sin(u * PI * 9)) + 0.010 * mnoise.noise(Vector((u * 5, v * 8, 2))), lerp(-2.56, 0.0, v)), 18, 14, inn, thick=0.008, face=(0, 1, 0)); P.box(-0.84, 0.62, -0.05, 0.84, 1.10, -0.02, skin, bev=0.006)
    P.xform([P.box(-0.80, 0.62, -2.600, 0.80, 1.095, -2.560, skin, bev=0.010)], rot=(1.72, 0, 0.03), pivot=(0, 0.64, -2.58))                      # tailgate hanging open
    P.cur = 'inside'; P.box(-0.80, 0.42, 0.06, 0.80, 0.46, 1.30, inn, bev=0.01); P.box(-0.78, 0.44, 1.26, 0.78, 0.95, 1.30, inn, bev=0.02); [P.box(sx * 0.36 - 0.05, 0.40, -2.5, sx * 0.36 + 0.05, 0.54, 2.35, inn, bev=0.01) for sx in (1, -1)]; [P.box(-0.36, 0.42, z - 0.04, 0.36, 0.52, z + 0.04, inn, bev=0.01) for z in (-2.2, -0.9, 0.3)]
    for x in (-0.42, 0.42): seat(P, wire, x, 0.46, 0.45, 0.54, 0.60, 0.16)
    P.prism([(1.10, 0.80), (1.26, 0.80), (1.27, 1.14), (1.00, 1.12), (0.96, 1.02), (1.08, 0.96)], 'x', -0.78, 0.78, inn, bev=0.012); wheel_col(P, wire, -0.42, 1.10, 0.84)
    P.box(-0.32, 0.52, 1.62, 0.24, 0.92, 2.16, inn, bev=0.03, seg=2); P.box(-0.26, 0.92, 1.70, 0.18, 0.985, 2.06, wire, bev=0.02); P.box(-0.50, 0.46, 2.34, 0.50, 0.90, 2.39, wire, bev=0.005); [P.lathe([(0.11, 0), (0.09, 0.14), (0.05, 0.16), (0, 0.16)], (sx * 0.62, 0.80, 1.66), 'y', inn, seg=12) for sx in (1, -1)]; [P.cyl((-0.72, 0.38, z), (0.72, 0.38, z), 0.05, inn, seg=8) for z in (1.62, -1.58)]; P.lathe([(0, -0.14), (0.10, -0.10), (0.14, 0), (0.10, 0.10), (0, 0.14)], (0.0, 0.38, -1.58), 'x', inn, seg=10)
    P.cur = 'hood'; P.grid(lambda u, v: (lerp(-0.68, 0.68, u) * (1 - 0.05 * v), 0.030 * (1 - (2 * u - 1) ** 2) - 0.08 * v * v + 0.030 * math.sin(PI * v) * math.sin(3 * PI * u), v * 0.98), 12, 12, skin, thick=0.012, face=(0, 1, 0), sharp=60)
    P.cur = 'rim'; wheel(P, 0.335, 0.215, 'rim', burnt=True)
    P.use('pickup_wreck', 'shell'); P.use('pickup_wreck', 'inside'); P.use('pickup_wreck', 'hood', loc=(-0.02, 1.13, 1.44), rot=(0.03, 0.03, 0.035))
    for i, (x, z) in enumerate(((0.80, 1.62), (-0.80, 1.62), (0.80, -1.58), (-0.80, -1.58))):
        if i != 2: P.use('pickup_wreck', 'rim', loc=(x, 0.225, z), rot=(0.5 * i, 0.10 * (i % 2) if x > 0 else PI - 0.10, 0.05))
    def df(p):
        n = mnoise.noise(Vector((p.x * 1.9 + 7, p.y * 2.1, p.z * 1.5))); m = mnoise.noise(Vector((p.x * 5.4 + 7, p.y * 6, p.z * 4.6))); k = min(1, max(0, (p.y - 0.3) / 0.4)); q = p.copy(); q.x += (n * 0.036 + m * 0.010) * k; q.y += (m * 0.012 + n * 0.018) * k; q.z += n * 0.03 * k
        if p.y > 1.45: q.y -= 0.060 * max(0, 1 - ((p.z - 0.45) / 0.6) ** 2) * max(0, 1 - (p.x / 0.7) ** 2)
        q.y = max(0.0, q.y - 0.105 - 0.03 * max(0, -p.x) * (1 if p.z < 0 else 0)); return q
    P.deform = {'pickup_wreck': df}


SET = {'sedan': sedan, 'van': van, 'kei': kei, 'pickup': pickup, 'car_wreck': car_wreck, 'van_wreck': van_wreck, 'pickup_wreck': pickup_wreck}
K.run(SET, ARGS)
