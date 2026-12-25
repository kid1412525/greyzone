"""Furniture, workshop and building-services pack -> public/models/props/indoor.glb. Mostly CC0 models of Poly Haven brought to one scale and texel density,
the rest (workbench, lockers, cabinets, cots, HVAC, dumpster, pumps, loads …) built here in the same style.
    blender -b --factory-startup --python tools/blender/props_indoor.py -- [preview] [name…|all]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('indoor', size=2048)
F, B, L, Rr, U = (0, 0, 1), (0, 0, -1), (-1, 0, 0), (1, 0, 0), (0, 1, 0)
SET = {}


def prop(fn): SET[fn.__name__] = fn; return fn


def ph(name, asset, tile, tris, size=None, rot=(0, 0, 0), pick=None, lods=(0.35, 0.10), seed=1, above=0, **k):
    """A Poly Haven model as it is: size = the footprint it must fill (w, h, d), rot before fitting."""
    def fn():
        P = K.prop(name, tile=tile, lods=lods, seed=seed); obs = P.model(asset, pick=pick, tris=tris, rot=rot, **k)
        if above:                                                         # drop everything below this height (a base with foreign lettering)
            for o in obs:
                bm = bmesh.new(); bm.from_mesh(o.data); r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, above), plane_no=(0, 0, 1), clear_inner=True)
                rim = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]; bmesh.ops.contextual_create(bm, geom=rim) if len(rim) > 2 else None; bm.to_mesh(o.data); bm.free()
        vs = [C3.inverted() @ v.co for o in obs for v in o.data.vertices]; mn = [min(v[i] for v in vs) for i in range(3)]; mx = [max(v[i] for v in vs) for i in range(3)]; s = [1, 1, 1] if size is None else [(size[i] / (mx[i] - mn[i]) if size[i] else 1) for i in range(3)]
        P.xform(obs, loc=(-(mn[0] + mx[0]) / 2 * s[0], -mn[1] * s[1], -(mn[2] + mx[2]) / 2 * s[2]), scale=tuple(s)); print(name, 'natural', [round(b - a, 2) for a, b in zip(mn, mx)], 'scale', [round(v, 2) for v in s], flush=True)
    SET[name] = fn


STEEL = dict(rough=0.48, rvar=0.15, wear=0.6, wearc=(0.22, 0.19, 0.16), wearm=0.4, wearr=0.6, edge=0.004, grime=0.62, aod=0.12, streak=0.12, rust=0.16, rustsc=6, noisec=0.09, dent=0.002)
def wood(n, c=(0.26, 0.18, 0.105)): return mat(n, 'wood_planks_grey', 1.1, base=c, keep=0.7, rough=0.72, nstr=0.8, grime=0.6, aod=0.1, wear=0.5, wearc=(0.40, 0.31, 0.21), wearm=0, wearr=0.8)
def dark(n='in_dark'): return mat(n, None, base=(0.022, 0.022, 0.023), rough=0.62, grime=0.6, wear=0.4, wearc=(0.09, 0.09, 0.09), wearm=0)


# ---- office
ph('desk', 'metal_office_desk', 384, 2600, (1.6, 0.75, 0.8), rot=(0, 0, 0))
ph('chair', 'SchoolChair_01', 224, 1300, None)
ph('stool', 'metal_stool_01', 160, 900, None)
ph('laptop', 'classic_laptop', 192, 900, None)
ph('tv', 'Television_01', 192, 500, None)
ph('shelf', 'worn_metal_rack', 320, 900, (0.92, 1.9, 0.5))
ph('extinguisher', 'korean_fire_extinguisher_01', 128, 700, (0.20, 0.52, 0.24), above=0.135)


@prop
def locker():
    """Three-door steel locker 0.90 x 1.90 x 0.50 (front +z); runs of lockers are made of these."""
    P = K.prop('locker', tile=320, lods=(0.4, 0.12), seed=3); g = mat('lk_g', None, base=(0.62, 0.62, 0.62), tint=True, **STEEL); d = dark(); w, h, dp = 0.90, 1.90, 0.50
    b = P.box(-w / 2, 0.05, -dp / 2, w / 2, h, dp / 2 - 0.018, g, bev=0.006, seg=2); P.box(-w / 2 + 0.02, 0, -dp / 2 + 0.02, w / 2 - 0.02, 0.06, dp / 2 - 0.05, d, bev=0)
    for i in range(3):
        x0 = -w / 2 + 0.006 + i * 0.296; x1 = x0 + 0.292; P.box(x0, 0.075, dp / 2 - 0.020, x1, h - 0.02, dp / 2, g, bev=0.004)
        for k in range(5): P.box(x0 + 0.07, h - 0.16 - k * 0.022, dp / 2 - 0.004, x1 - 0.07, h - 0.151 - k * 0.022, dp / 2 + 0.0012, d, bev=0); P.box(x0 + 0.07, 0.17 + k * 0.022, dp / 2 - 0.004, x1 - 0.07, 0.179 + k * 0.022, dp / 2 + 0.0012, d, bev=0)
        P.box(x1 - 0.060, 0.90, dp / 2 - 0.004, x1 - 0.022, 1.06, dp / 2 + 0.004, d, bev=0.003); P.box(x1 - 0.050, 0.98, dp / 2, x1 - 0.032, 1.04, dp / 2 + 0.018, mat('lk_ch', None, base=(0.42, 0.42, 0.42), metal=1, rough=0.3, grime=0.5), bev=0.004); P.box(x0 + 0.09, h - 0.33, dp / 2, x1 - 0.09, h - 0.285, dp / 2 + 0.003, mat('lk_lab', None, base=(0.55, 0.53, 0.46), rough=0.8, grime=0.5), bev=0.001)
        [P.cyl((x0 + 0.004, y - 0.03, dp / 2 - 0.002), (x0 + 0.004, y + 0.03, dp / 2 - 0.002), 0.006, d, seg=6) for y in (0.35, 0.95, 1.6)]


@prop
def cabinet():
    """Low steel cupboard with sliding doors 0.90 x 1.20 x 0.45 and binders on top."""
    P = K.prop('cabinet', tile=256, lods=(0.4, 0.12), seed=5); P.cur = 'cup'; g = mat('cb_g', None, base=(0.62, 0.62, 0.61), tint=True, **STEEL); d = dark(); w, h, dp = 0.90, 1.05, 0.45
    P.box(-w / 2, 0.04, -dp / 2, w / 2, h, dp / 2 - 0.012, g, bev=0.005); P.box(-w / 2 + 0.02, 0, -dp / 2 + 0.02, w / 2 - 0.02, 0.05, dp / 2 - 0.04, d, bev=0); P.box(-w / 2 + 0.02, 0.09, dp / 2 - 0.016, 0.02, h - 0.03, dp / 2 - 0.004, g, bev=0.003); P.box(-0.02, 0.09, dp / 2 - 0.008, w / 2 - 0.02, h - 0.03, dp / 2 + 0.002, g, bev=0.003); [P.box(x - 0.012, 0.52, dp / 2 - 0.006, x + 0.012, 0.66, dp / 2 + 0.004, d, bev=0.003) for x in (-w / 2 + 0.06, w / 2 - 0.06)]
    x = -0.40; R = P.R; P.cur = 'bind'
    while x < 0.22: t = R.uniform(0.035, 0.07); hh = R.uniform(0.27, 0.31); c = R.randrange(4); P.box(x, h, -0.14, x + t, h + hh, 0.13, mat(f'cb_b{c}', None, base=((0.05, 0.10, 0.20), (0.16, 0.17, 0.16), (0.24, 0.05, 0.04), (0.05, 0.14, 0.09))[c], rough=0.6, grime=0.4, wear=0.3, wearc=(0.4, 0.38, 0.33), wearm=0), bev=0.003, rot=(0, 0, R.uniform(-0.02, 0.02))); P.box(x + t * 0.2, h + 0.10, 0.128, x + t * 0.8, h + 0.20, 0.132, mat('cb_lab', None, base=(0.6, 0.58, 0.5), rough=0.8), bev=0); x += t + 0.003
    P.use('counter', 'cup'); P.use('cabinet', 'cup'); P.use('cabinet', 'bind')


@prop
def sofa():
    """Lobby bench-sofa in cracked vinyl, 2.6 x 0.90 x 0.80 (back towards +z in the station hall … front = -z is handled by the caller)."""
    P = K.prop('sofa', tile=256, lods=(0.45, 0.14), seed=7); v = mat('sf_v', 'fabric_leather_02', 0.5, base=(0.050, 0.040, 0.034), rough=0.45, nstr=0.6, wear=0.5, wearc=(0.16, 0.12, 0.09), wearm=0, wearr=0.8, edge=0.012, grime=0.6, aod=0.08, dent=0.012); d = dark(); w = 2.6
    for i in range(4): x0 = -w / 2 + i * w / 4 + 0.006; P.box(x0, 0.22, -0.36, x0 + w / 4 - 0.012, 0.44, 0.20, v, bev=0.05, seg=4); P.box(x0, 0.40, 0.14, x0 + w / 4 - 0.012, 0.88, 0.34, v, bev=0.06, seg=4, rot=(0.12, 0, 0))
    P.box(-w / 2, 0.16, -0.34, w / 2, 0.24, 0.34, d, bev=0.01); [P.cyl((x, 0, z), (x, 0.18, z), 0.022, mat('sf_l', None, base=(0.3, 0.3, 0.3), metal=0.9, rough=0.4, grime=0.5), seg=8) for x in (-1.2, 0, 1.2) for z in (-0.28, 0.28)]


@prop
def longtable():
    """Folding meeting table 1.8 x 0.70 x 0.60 with mugs, papers and an ashtray."""
    P = K.prop('longtable', tile=256, lods=(0.4, 0.12), seed=9); t = mat('lt_t', 'wood_planks_grey', 1.6, base=(0.30, 0.22, 0.14), keep=0.35, rough=0.42, nstr=0.2, grime=0.55, wear=0.5, wearc=(0.16, 0.12, 0.08), wearm=0, edge=0.004); g = mat('lt_g', None, base=(0.32, 0.32, 0.32), metal=0.8, rough=0.4, rust=0.25, rustsc=9, grime=0.5); d = dark()
    P.box(-0.9, 0.672, -0.3, 0.9, 0.700, 0.3, t, bev=0.004, grain='x'); P.box(-0.9, 0.66, -0.3, 0.9, 0.674, 0.3, d, bev=0.002); [P.tube([(x, 0.665, -0.25), (x, 0.02, -0.26), (x, 0.02, 0.26), (x, 0.665, 0.25)], 0.0125, g, seg=8, bend=0.05) for x in (-0.76, 0.76)]; [P.tube([(x, 0.18, -0.255), (x, 0.18, 0.255)], 0.010, g, seg=6) for x in (-0.76, 0.76)]; P.tube([(-0.76, 0.50, 0), (0.76, 0.50, 0)], 0.010, g, seg=6)
    pp = mat('lt_p', None, base=(0.58, 0.56, 0.50), rough=0.9, noisec=0.12, grime=0.3); [P.box(x - 0.105, 0.70 + i * 0.0012, z - 0.148, x + 0.105, 0.7012 + i * 0.0012, z + 0.148, pp, bev=0, rot=(0, a, 0)) for i, (x, z, a) in enumerate(((-0.45, 0.02, 0.2), (-0.38, -0.04, -0.3), (0.30, 0.06, 1.2), (0.36, 0.02, 1.0)))]
    for x, z, c in ((-0.10, 0.12, (0.50, 0.49, 0.45)), (0.62, -0.10, (0.10, 0.16, 0.24))): m = mat(f'lt_m{c[0]}', None, base=c, rough=0.3, grime=0.4); P.lathe([(0, 0), (0.036, 0), (0.040, 0.01), (0.040, 0.088), (0.036, 0.088), (0.034, 0.02), (0, 0.016)], (x, 0.70, z), 'y', m, seg=16); P.tube([(x + 0.038, 0.77, z), (x + 0.066, 0.765, z), (x + 0.066, 0.725, z), (x + 0.038, 0.72, z)], 0.005, m, seg=5, bend=0.015)
    P.lathe([(0.055, 0), (0.060, 0.022), (0.054, 0.024), (0.046, 0.008), (0, 0.008)], (0.10, 0.70, -0.10), 'y', mat('lt_ash', None, base=(0.25, 0.25, 0.24), metal=0.7, rough=0.4, grime=0.9), seg=18)


@prop
def bench():
    """Waiting-room bench 1.8 x 0.45 (+ back) x 0.45, slatted; also under the station canopy."""
    P = K.prop('bench', tile=256, lods=(0.45, 0.14), seed=11); w = wood('bn_w', (0.23, 0.155, 0.090)); g = mat('bn_g', None, base=(0.040, 0.075, 0.058), **STEEL)
    for i in range(4): z = -0.20 + i * 0.105; P.box(-0.9, 0.425, z, 0.9, 0.450, z + 0.092, w, bev=0.006, grain='x')
    for x in (-0.72, 0.72): P.tube([(x, 0, -0.19), (x, 0.42, -0.17), (x, 0.42, 0.21), (x, 0, 0.23)], 0.020, g, seg=8, bend=0.05); P.box(x - 0.022, 0.395, -0.20, x + 0.022, 0.425, 0.22, g, bev=0.004)


# ---- workshop
@prop
def workbench():
    """2.0 x 0.90 x 0.75: thick timber top on an angle-iron frame, vice, drawers, shelf with boxes, tools on the top."""
    P = K.prop('workbench', tile=448, lods=(0.4, 0.12), seed=13); w = wood('wb_w', (0.215, 0.150, 0.088)); g = mat('wb_g', None, base=(0.060, 0.085, 0.070), **STEEL); st = mat('wb_st', None, base=(0.22, 0.22, 0.21), metal=0.9, rough=0.42, rust=0.25, rustsc=12, grime=0.6, wear=0.4); d = dark(); R = P.R
    for i in range(4): P.box(-1.0, 0.845, -0.375 + i * 0.1875, 1.0, 0.90, -0.1905 + i * 0.1875, w, bev=0.005, grain='x')
    for x in (-0.94, 0.94):
        for z in (-0.33, 0.33): P.box(x - 0.025, 0, z - 0.025, x + 0.025, 0.845, z + 0.025, g, bev=0.004)
        P.box(x - 0.02, 0.78, -0.33, x + 0.02, 0.845, 0.33, g, bev=0.003)
    P.box(-0.94, 0.78, 0.31, 0.94, 0.845, 0.35, g, bev=0.003); P.box(-0.94, 0.78, -0.35, 0.94, 0.845, -0.31, g, bev=0.003); P.box(-0.95, 0.22, -0.33, 0.95, 0.25, 0.33, w, bev=0.003, grain='x')
    P.box(0.42, 0.42, -0.30, 0.90, 0.80, 0.345, g, bev=0.006); [(P.box(0.435, 0.44 + i * 0.12, 0.34, 0.885, 0.55 + i * 0.12, 0.356, g, bev=0.004), P.box(0.59, 0.485 + i * 0.12, 0.354, 0.73, 0.505 + i * 0.12, 0.376, st, bev=0.004)) for i in range(3)]
    P.model('bench_vice_01', loc=(-0.72, 0.90, 0.20), rot=(0, 0, 0), tris=1500, centre=True); P.model('cardboard_box_01', loc=(-0.55, 0.25, 0.0), rot=(0, 1.6, 0), tris=260); P.model('oil_tin', loc=(-0.10, 0.25, 0.05), tris=220); P.model('can_rusted', loc=(0.08, 0.25, -0.06), tris=220); P.model('small_oil_can_01', loc=(0.12, 0.90, -0.22), rot=(0, 0.6, 0), tris=420); P.model('pipe_wrench', loc=(-0.28, 0.905, -0.12), rot=(PI / 2, 0.4, 0), tris=420); P.model('spray_paint_bottles', loc=(0.80, 0.90, -0.24), tris=420); P.model('can_rusted', loc=(0.60, 0.90, -0.26), tris=200)
    [P.box(x, 0.90, z, x + l, 0.906, z + 0.014, st, bev=0.002, rot=(0, a, 0)) for x, z, l, a in ((0.20, 0.10, 0.22, 0.3), (0.26, 0.16, 0.18, 0.25), (-0.12, 0.06, 0.26, -0.5))]; [P.lathe([(0.012, 0), (0.012, 0.02), (0, 0.02)], (R.uniform(-0.3, 0.7), 0.90, R.uniform(-0.2, 0.3)), 'y', st, seg=6) for _ in range(9)]


ph('toolcart', 'tool_cart', 256, 1900, (0.90, 0.96, 0.60)); ph('toolchest', 'metal_tool_chest', 224, 1700, None); ph('drillpress', 'drill_press_01', 224, 2200, (0.55, 1.35, 0.75)); ph('compressor', 'old_military_compressor', 288, 2600, None); ph('welder', 'portable_welding_cart', 256, 2200, None); ph('generator', 'portable_generator', 256, 2200, None)
ph('handtruck', 'hand_truck', 160, 1000, None); ph('ladder', 'wooden_ladder', 160, 900, (0.55, 1.85, 0.75)); ph('jerrycan', 'metal_jerrycan_green', 128, 500, None); ph('jerrycan_red', 'metal_jerrycan', 128, 500, None); ph('trashcan', 'metal_trash_can', 192, 900, None, pick=('=metal_trash_can', 'handle_left', 'handle_right', 'metal_trash_can_lid', '!rust')); ph('trashbag', 'trashbag', 160, 500, None)
ph('tyre', 'old_tyre', 256, 700, (0.74, 0.205, 0.74), rot=(PI / 2, 0, 0)); ph('rim', 'rusted_wheel_rim_01', 128, 500, None); ph('carton', 'cardboard_box_01', 256, 500, None); ph('pcrate', 'plastic_crate_02', 192, 900, None); ph('tote', 'industrial_pastic_container', 192, 800, None, sat=0.62, val=0.95, hue=0.43); ph('ammobox', 'ammo_box', 128, 500, None); ph('gascyl', 'propane_tank', 128, 600, None)


@prop
def loads():
    """What stands on pallets (1.10 x 0.75 x 0.90): cartons and water cases under stretch film, cement sacks, strapped boxes, a mixed heap."""
    P = K.prop('loads', tile=640, lods=(0.35, 0.10), seed=15); R = P.R; P.dens.update(box=0.8, sack=0.75, wa=1.0, wb=1.0)
    P.cur = 'box'; P.model('cardboard_box_01', tris=420); P.cur = 'sack'; P.model('cement_bag', tris=420, rot=(0, PI / 2, 0)); st = mat('ld_str', None, base=(0.03, 0.05, 0.10), rough=0.5, grime=0.4)
    U, F_, Rt = (0, 1, 0), (0, 0, 1), (1, 0, 0)
    for part, art, sd in (('wa', 'fl_a', 1.0), ('wb', 'fl_b', 7.0)):
        P.cur = part; fm = mat('ld_' + part, None, base=(0.30, 0.31, 0.31), rough=0.20, rvar=0.55, bump=0.004, bumpsc=14, grime=0.40, aod=0.10, noisec=0.06, decals=[dict(img=decal(art + q), at=at, n=n, w=w, h=h, a=1, worn=0, rough=0.20, depth=0.12, ncos=0.55, **({'up': (0, 0, -1)} if q == 't' else {})) for q, at, n, w, h in (('', (0, 0.375, 0.452), F_, 1.108, 0.752), ('', (0, 0.375, -0.452), (0, 0, -1), 1.108, 0.752), ('s', (0.552, 0.375, 0), Rt, 0.908, 0.752), ('s', (-0.552, 0.375, 0), (-1, 0, 0), 0.908, 0.752), ('t', (0, 0.748, 0), U, 1.10, 0.90))])
        def wrap(u, v, sd=sd):                                       # film pulled tight over the corners, hollow between the cartons
            a = u * 2 * PI; n = 16; c, s = math.cos(a), math.sin(a); k = (abs(c) ** n + abs(s) ** n) ** (-1 / n); w = 0.005 * mnoise.noise(Vector((u * 34, v * 5, sd))) + 0.006 * mnoise.noise(Vector((u * 9, v * 7, sd + 4))) - 0.007 * math.exp(-((v - 0.5) / 0.05) ** 2) - 0.004 * v; return ((0.548 + w) * c * k, 0.005 + v * 0.735, (0.448 + w) * s * k)
        P.grid(wrap, 72, 12, fm, sharp=80)
        P.grid(lambda u, v, sd=sd: ((u - 0.5) * 1.066, 0.741 + 0.010 * mnoise.noise(Vector((u * 7, v * 6, sd))) + (0.008 if 0.06 < u < 0.94 and 0.08 < v < 0.92 else 0), (0.5 - v) * 0.868), 14, 12, fm, face=U, sharp=80)
    P.cur = 'strap'; [P.tube([(x, 0.0, 0.463), (x, 0.762, 0.463), (x, 0.762, -0.463), (x, 0.0, -0.463)], 0.006, st, seg=4) for x in (-0.28, 0.28)]
    P.use('load_wrap', 'wa'); P.use('load_wrap_b', 'wb')
    for iy in range(2):
        for ix in range(2):
            for iz in range(2): P.use('load_boxes', 'box', loc=((ix - 0.5) * 0.545 + R.uniform(-0.012, 0.012), iy * 0.372, (iz - 0.5) * 0.45 + R.uniform(-0.01, 0.01)), rot=(0, PI / 2 + R.choice((0, PI)) + R.uniform(-0.03, 0.03), 0), scale=(1.12, 1.09, 1.02))
    P.use('load_boxes', 'strap', loc=(0, -0.012, 0), scale=(1, 1, 0.985))
    for x, y, z, r, k in ((-0.27, 0, 0.18, 1.60, (1.15, 1.12, 1.0)), (-0.28, 0, -0.24, 1.52, (0.98, 1.12, 1.0)), (0.30, 0, 0.02, 0.05, (1.25, 0.95, 1.55)), (-0.26, 0.385, 0.16, 1.75, (0.95, 0.85, 0.92)), (0.26, 0.325, 0.16, 1.45, (0.92, 1.10, 0.98)), (0.33, 0.325, -0.24, 1.60, (0.90, 0.70, 0.85)), (-0.20, 0.38, -0.23, 1.35, (0.82, 0.62, 0.86))): P.use('load_mix', 'box', loc=(x, y, z), rot=(0, r + R.choice((0, PI)), 0), scale=k)
    for c in range(4):
        for i in range(2):
            for j in range(2): rt = c % 2; P.use('load_sacks', 'sack', loc=(((i - 0.5) * 0.54 if not rt else (i - 0.5) * 0.52) + R.uniform(-0.015, 0.015), c * 0.176, (j - 0.5) * 0.44 + R.uniform(-0.015, 0.015)), rot=(0, R.choice((0, PI)) + R.uniform(-0.05, 0.05), 0), scale=(0.78, 1.05, 0.98))


# ---- building services
ph('aircon', 'exterior_aircon_unit', 256, 1500, (1.0, 0.70, 0.36), pick=('=exterior_aircon_unit',)); ph('ubox', 'utility_box_01', 224, 700, None); ph('ubox2', 'utility_box_02', 224, 800, (1.2, 1.9, 0.8)); ph('pbox', 'power_box_01', 160, 900, (0.46, 0.50, 0.18)); ph('walllamp', 'industrial_wall_lamp', 128, 700, None); ph('baylamp', 'hanging_industrial_lamp', 160, 900, None); ph('tubelamp', 'caged_hanging_light', 192, 1100, None); ph('camera', 'security_camera_02', 96, 600, None)


@prop
def roofunit():
    """Rooftop air handler, unit box 1 x 1 x 1 (stretched by the caller): panels, louvres, fan guard, feet."""
    P = K.prop('roofunit', tile=320, lods=(0.4, 0.12), seed=17); g = mat('ru_g', None, base=(0.36, 0.37, 0.36), **{**STEEL, 'streak': 0.45, 'rust': 0.26}); d = dark()
    P.box(-0.48, 0.07, -0.48, 0.48, 0.97, 0.48, g, bev=0.010); P.box(-0.5, 0.94, -0.5, 0.5, 1.0, 0.5, g, bev=0.008); [P.box(x - 0.05, 0, -0.5, x + 0.05, 0.08, 0.5, d, bev=0.004) for x in (-0.36, 0.36)]
    for s in (1, -1):
        P.box(-0.44, 0.16, s * 0.478, 0.10, 0.88, s * 0.488, d, bev=0.002); [P.box(-0.44, 0.19 + i * 0.062, s * 0.482, 0.10, 0.222 + i * 0.062, s * 0.500, g, bev=0.004, rot=(0.5 * s, 0, 0)) for i in range(11)]; P.box(0.14, 0.14, s * 0.478, 0.45, 0.90, s * 0.492, g, bev=0.005); P.box(0.38, 0.48, s * 0.49, 0.41, 0.58, s * 0.505, d, bev=0.003); P.box(s * 0.478, 0.14, -0.42, s * 0.490, 0.90, -0.02, g, bev=0.005); P.box(s * 0.478, 0.14, 0.02, s * 0.490, 0.90, 0.42, g, bev=0.005)
    P.lathe([(0.36, 0), (0.36, 0.05), (0.33, 0.06), (0.33, 0.01)], (0.0, 0.995, 0.0), 'y', g, seg=28, cap=False); P.lathe([(0, 0.0), (0.33, 0.0)], (0, 1.0, 0), 'y', d, seg=20, cap=False); [P.tube([(r * math.cos(a), 1.045, r * math.sin(a)) for a in [i * PI / 10 for i in range(20)]], 0.005, d, seg=4, closed=True) for r in (0.10, 0.18, 0.26, 0.33)]; [P.tube([(-0.35 * math.cos(a), 1.045, -0.35 * math.sin(a)), (0.35 * math.cos(a), 1.045, 0.35 * math.sin(a))], 0.006, d, seg=4) for a in (0, PI / 4, PI / 2, 3 * PI / 4)]; [P.box(-0.03, 1.01, -0.30, 0.03, 1.02, 0.30, g, bev=0.002, rot=(0, a, 0.3)) for a in (0, PI / 3, 2 * PI / 3)]


@prop
def ventcap():
    """Turbine ventilator r 0.36 on a 0.9 m stack (origin at the roof)."""
    P = K.prop('ventcap', tile=160, lods=(0.4, 0.12), seed=19); g = mat('vc_g', None, base=(0.40, 0.41, 0.41), metal=0.8, rough=0.42, rust=0.22, rustsc=7, streak=0.4, grime=0.5); P.lathe([(0.26, 0), (0.20, 0.10), (0.20, 0.88), (0.24, 0.90)], (0, 0, 0), 'y', g, seg=20, cap=False)
    for i in range(18): a = i * 2 * PI / 18; P.tube([(0.22 * math.cos(a), 0.90, 0.22 * math.sin(a)), (0.36 * math.cos(a + 0.25), 1.04, 0.36 * math.sin(a + 0.25)), (0.34 * math.cos(a + 0.5), 1.18, 0.34 * math.sin(a + 0.5)), (0.12 * math.cos(a + 0.7), 1.29, 0.12 * math.sin(a + 0.7))], 0.022, g, seg=4)
    P.lathe([(0.13, 1.27), (0.10, 1.32), (0, 1.34)], (0, 0, 0), 'y', g, seg=16, cap=False)


# ---- yard furniture of buildings
@prop
def dumpster():
    """Steel skip 1.9 x 1.32 x 1.2 with two plastic lids, fork pockets, castors."""
    P = K.prop('dumpster', tile=320, lods=(0.4, 0.12), seed=21); g = mat('ds_g', None, base=(0.62, 0.62, 0.62), tint=True, **{**STEEL, 'wear': 0.8, 'rust': 0.36, 'rustsc': 3, 'streak': 0.45, 'dent': 0.012}); d = dark(); w = 0.95
    b = P.prism([(-0.52, 0.16), (0.50, 0.16), (0.60, 1.12), (-0.58, 1.24)], 'x', -w + 0.03, w - 0.03, g, bev=0.012); [P.prism([(-0.55, 0.18), (0.53, 0.18), (0.62, 1.10), (-0.60, 1.22)], 'x', s * w - 0.03, s * w + 0.0, g, bev=0.010) for s in (1, -1)]; [P.box(x - 0.03, 0.22, 0.50, x + 0.03, 1.08, 0.64, g, bev=0.008, rot=(-0.10, 0, 0)) for x in (-0.62, -0.21, 0.21, 0.62)]; P.box(-w, 1.05, 0.58, w, 1.12, 0.66, g, bev=0.012)
    [P.box(s * (w + 0.005) - 0.045, 0.62, -0.30, s * (w + 0.005) + 0.045, 0.80, 0.30, g, bev=0.010) for s in (1, -1)]
    [P.prism([(-0.62, 1.255), (0.0, 1.225), (0.66, 1.135), (0.67, 1.155), (0.0, 1.270), (-0.62, 1.310)], 'x', x0, x1, d, bev=0.010) for x0, x1 in ((-w + 0.01, -0.012), (0.012, w - 0.01))]; P.tube([(-w, 1.27, -0.62), (w, 1.27, -0.62)], 0.022, g, seg=8); [P.box(x - 0.10, 1.17, 0.58, x + 0.10, 1.20, 0.69, d, bev=0.008) for x in (-0.48, 0.48)]
    for x in (-0.80, 0.80): [(P.lathe([(0, -0.03), (0.085, -0.03), (0.085, 0.03), (0, 0.03)], (x, 0.085, z), 'x', d, seg=16, bev=0.006), P.box(x - 0.05, 0.10, z - 0.05, x + 0.05, 0.17, z + 0.05, mat('ds_s', None, base=(0.2, 0.2, 0.2), metal=0.8, rough=0.5, rust=0.4, rustsc=9), bev=0.004)) for z in (-0.40, 0.40)]


@prop
def bollard():
    P = K.prop('bollard', tile=96, lods=(0.4,), seed=23); y = mat('bo_y', None, base=(0.55, 0.36, 0.030), rough=0.5, wear=0.9, wearc=(0.24, 0.15, 0.10), wearm=0.2, wearr=0.8, rust=0.3, rustsc=8, grime=0.6, streak=0.3, dent=0.006, ground=0.5, groundh=0.2); k = dark('bo_k')
    P.lathe([(0.108, 0), (0.108, 0.93), (0.095, 0.97), (0.055, 0.995), (0, 1.0)], (0, 0, 0), 'y', y, seg=18); [P.lathe([(0.1088, a), (0.1088, b)], (0, 0, 0), 'y', k, seg=18, cap=False) for a, b in ((0.42, 0.56), (0.70, 0.84))]; P.lathe([(0.20, 0), (0.20, 0.012), (0.12, 0.018)], (0, 0, 0), 'y', k, seg=12, cap=False)


@prop
def pump():
    """Fuel dispenser 0.70 x 1.60 x 0.50, both long faces alike (front = +/-x in the station)."""
    P = K.prop('pump', tile=256, lods=(0.4, 0.12), seed=25); wh = mat('pm_w', None, base=(0.58, 0.58, 0.55), **{**STEEL, 'streak': 0.35}); rd = mat('pm_r', None, base=(0.42, 0.030, 0.022), **STEEL); d = dark(); gl = mat('pm_g', None, base=(0.030, 0.036, 0.034), rough=0.12, grime=0.4); rub = mat('pm_h', None, base=(0.018, 0.018, 0.018), rough=0.6, grime=0.4)
    P.box(-0.25, 0, -0.35, 0.25, 1.05, 0.35, wh, bev=0.012); P.box(-0.26, 1.05, -0.36, 0.26, 1.45, 0.36, rd, bev=0.015); P.box(-0.25, 1.45, -0.35, 0.25, 1.60, 0.35, wh, bev=0.03, seg=3)
    for s in (1, -1):
        P.box(s * 0.26, 1.10, -0.28, s * 0.264, 1.40, 0.28, gl, bev=0.002); [P.box(s * 0.264, 1.30 - i * 0.075, -0.05, s * 0.268, 1.35 - i * 0.075, 0.24, mat('pm_l', None, base=(0.22, 0.24, 0.19), rough=0.3, grime=0.3), bev=0.001) for i in range(3)]; P.box(s * 0.25, 0.12, -0.30, s * 0.256, 0.96, 0.30, wh, bev=0.004); P.box(s * 0.254, 0.70, 0.12, s * 0.262, 0.94, 0.28, d, bev=0.003)
        P.box(s * 0.255, 0.86, -0.30, s * 0.315, 1.00, -0.20, d, bev=0.01); P.tube([(s * 0.31, 0.92, -0.25), (s * 0.36, 0.86, -0.25), (s * 0.37, 0.74, -0.24)], 0.014, mat('pm_n', None, base=(0.3, 0.3, 0.3), metal=0.9, rough=0.35), seg=6, bend=0.03); P.tube([(s * 0.30, 0.98, -0.25), (s * 0.40, 0.70, -0.22), (s * 0.38, 0.28, -0.05), (s * 0.34, 0.30, 0.16), (s * 0.27, 1.02, 0.31)], 0.013, rub, seg=6, bend=0.18)


@prop
def gondola():
    """Shop shelving 2.6 x 1.38 x 0.55, looted: a few tins left, the caller puts packets (dress: packages) on the shelves at 0.14 / 0.54 / 0.94 m."""
    P = K.prop('gondola', tile=352, lods=(0.35, 0.10), seed=27); g = mat('gd_g', None, base=(0.46, 0.455, 0.41), **STEEL); R = P.R; pb = mat('gd_p', None, base=(0.42, 0.42, 0.38), **{**STEEL, 'rust': 0.05}); rl = mat('gd_r', None, base=(0.36, 0.055, 0.045), rough=0.4, grime=0.5, wear=0.4, wearc=(0.4, 0.4, 0.36), wearm=0); P.box(-1.3, 0, -0.26, 1.3, 0.10, 0.26, g, bev=0.004)
    for x0, x1 in ((-1.28, -0.02), (0.02, 1.28)):
        P.box(x0, 0.10, -0.012, x1, 1.35, 0.012, pb, bev=0.002); [P.box(x0 + 0.01, y, s * 0.012, x1 - 0.01, y + 0.006, s * 0.014, dark(), bev=0) for y in (0.30, 0.46, 0.70, 0.86, 1.10, 1.24) for s in (1, -1)]
    for y in (0.12, 0.52, 0.92):
        for s in (1, -1):
            d = 0.27 if y < 0.2 else 0.24
            P.box(-1.285, y, s * 0.012, 1.285, y + 0.018, s * d, g, bev=0.003); P.box(-1.285, y - 0.014, s * (d - 0.001), 1.285, y + 0.030, s * (d + 0.006), rl, bev=0.002); [P.box(x - 0.045, y - 0.008, s * (d + 0.006), x + 0.045, y + 0.024, s * (d + 0.0075), mat('gd_t', None, base=(0.52, 0.50, 0.42), rough=0.7, grime=0.3), bev=0) for x in (-1.0, -0.62, -0.2, 0.24, 0.7, 1.05)]
            for x in (-1.27, 0, 1.27): P.prism([(s * 0.012, y - 0.10), (s * 0.012, y), (s * (d - 0.03), y), (s * (d - 0.05), y - 0.03)], 'x', x - 0.002, x + 0.002, g, bev=0)
    tins = [mat(f'gd_c{i}', None, base=c, rough=0.38, grime=0.4, wear=0.4, wearc=(0.42, 0.42, 0.40), wearm=0.8, streak=0.1) for i, c in enumerate(((0.36, 0.05, 0.04), (0.42, 0.40, 0.33), (0.05, 0.16, 0.10)))]
    for x, y, s, k, down in ((-1.10, 0.12, 1, 0, 0), (-0.98, 0.12, 1, 0, 0), (0.86, 0.52, 1, 1, 0), (0.95, 0.52, 1, 1, 1), (-0.40, 0.92, 1, 2, 0), (0.30, 0.52, -1, 0, 1), (-0.75, 0.52, -1, 1, 0), (1.02, 0.12, -1, 2, 0), (0.42, 0.92, -1, 1, 0)):
        o = [P.lathe([(0, 0.002), (0.032, 0), (0.034, 0.004), (0.034, 0.104), (0.032, 0.108), (0.030, 0.104), (0, 0.104)], (0, 0, 0), 'y', tins[k], seg=12, cap=False)]; P.xform(o, rot=(PI / 2, 0.6, 0) if down else (0, 0, 0)); P.xform(o, loc=(x, y + 0.018 + (0.034 if down else 0), s * 0.12))
    [P.box(x - 0.02, 0, -0.03, x + 0.02, 1.38, 0.03, g, bev=0.004) for x in (-1.29, 0, 1.29)]; [P.box(x - 0.006, 1.02, 0.030, x + 0.006, 1.30, 0.033, dark(), bev=0) for x in (-1.29, 0, 1.29)]


# ---- army
@prop
def cot():
    """Folding camp bed 0.80 x 0.42 x 1.90 with a rolled blanket and a pillow (head = -z)."""
    P = K.prop('cot', tile=256, lods=(0.4, 0.12), seed=29); cv = mat('ct_c', 'caban', 0.4, base=(0.080, 0.084, 0.050), keep=0.5, rough=0.95, nstr=0.8, grime=0.6, aod=0.1, bump=0.004, bumpsc=14); al = mat('ct_a', None, base=(0.26, 0.26, 0.25), metal=0.85, rough=0.45, grime=0.5, wear=0.4); bl = mat('ct_b', 'rough_linen', 0.3, base=(0.105, 0.100, 0.075), rough=0.97, nstr=1.2, grime=0.5, bump=0.012, bumpsc=9)
    P.grid(lambda u, v: (lerp(-0.37, 0.37, u), 0.395 - 0.045 * math.sin(PI * u) - 0.012 * math.sin(3 * PI * v) * math.sin(PI * u), lerp(-0.93, 0.93, v)), 12, 24, cv, thick=0.006, face=U, sharp=80); [P.tube([(s * 0.375, 0.40, -0.95), (s * 0.375, 0.40, 0.95)], 0.014, al, seg=8) for s in (1, -1)]; [P.tube([(s * 0.36, 0.0, z), (-s * 0.36, 0.385, z)], 0.011, al, seg=6) for z in (-0.88, 0, 0.88) for s in (1, -1)]
    P.box(-0.24, 0.375, -0.90, 0.24, 0.475, -0.60, bl, bev=0.04, seg=4); P.grid(lambda u, v: (lerp(-0.395, 0.395, u) * (1 + 0.02 * math.sin(v * 19)), 0.425 - 0.045 * math.sin(PI * u) + 0.030 * mnoise.noise(Vector((u * 4, v * 5, 3))) + 0.022 * abs(math.sin(v * 11 + u * 3)) - (0.06 * abs(2 * u - 1) ** 8), lerp(-0.30, 0.93, v)), 18, 24, bl, thick=0.018, face=U, sharp=80)


@prop
def latrine():
    """Portable toilet 1.2 x 2.35 x 1.2 (door +z)."""
    P = K.prop('latrine', tile=256, lods=(0.4, 0.12), seed=31); b = mat('la_b', None, base=(0.62, 0.62, 0.62), tint=True, rough=0.5, wear=0.4, wearc=(0.40, 0.44, 0.46), wearm=0, grime=0.7, aod=0.1, streak=0.45, ground=0.5, groundh=0.5, noisec=0.1); w = mat('la_w', None, base=(0.50, 0.51, 0.49), rough=0.45, grime=0.7, streak=0.4); d = dark(); P.box(-0.6, 0, -0.6, 0.6, 0.12, 0.6, d, bev=0.012); P.box(-0.57, 0.10, -0.57, 0.57, 2.16, 0.57, b, bev=0.02)
    P.prism([(-0.62, 2.14), (0.62, 2.14), (0.60, 2.24), (0.25, 2.34), (-0.25, 2.34), (-0.60, 2.24)], 'x', -0.62, 0.62, w, bev=0.03, seg=3); [P.prism([(z - 0.05, 0.572), (z - 0.03, 0.592), (z + 0.03, 0.592), (z + 0.05, 0.572)], 'y', 0.2, 2.05, b, bev=0.004) if False else None for z in (0,)]; [[P.box(s * 0.565, 0.2, z - 0.035, s * 0.590, 2.05, z + 0.035, b, bev=0.008) for z in (-0.35, -0.12, 0.12, 0.35)] for s in (1, -1)]
    P.box(-0.46, 0.16, 0.565, 0.46, 2.06, 0.592, b, bev=0.012); [P.box(-0.38, y0, 0.588, 0.38, y1, 0.600, b, bev=0.010) for y0, y1 in ((0.24, 0.95), (1.05, 1.62))]; [P.box(-0.34, 1.72 + i * 0.05, 0.588, 0.34, 1.74 + i * 0.05, 0.598, d, bev=0.002) for i in range(5)]; P.box(0.34, 1.0, 0.59, 0.43, 1.10, 0.63, d, bev=0.01); P.cyl((-0.42, 2.1, -0.45), (-0.42, 2.62, -0.45), 0.05, d, seg=10)


if __name__ == '__main__': K.run(SET, ARGS)
