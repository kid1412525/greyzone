"""Goods and debris pack -> public/models/props/goods.glb: shipping crates (plain / army), pallets, cable drums, rocks, collapsed brickwork, rubble, rubbish, cones.
    blender -b --factory-startup --python tools/blender/props_goods.py -- [preview] [name…|all]
Scans: PBRPX, Free poly, Nik Kottmann (BlenderKit, CC0) and Poly Haven (CC0)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('goods', size=2048)
F, B, L, Rr, U = (0, 0, 1), (0, 0, -1), (-1, 0, 0), (1, 0, 0), (0, 1, 0)


# ------------------------------------------------------------------ wooden goods: shipping crate (1.2 m cube), pallet 1.2 x 1.0, cable drum r 0.85
def wood():
    P = K.prop('wood', tile=640, lods=(0.4, 0.10), seed=37); R = P.R
    P.dens.update(panel=1.0, top=0.75, pal=1.1, flange=1.0, core=0.7, strap=0.8)
    dk = [dict(img=decal('crate_mark'), at=(0.0, 0.66, 0.6), n=F, w=0.70, h=0.35, a=0.85, worn=0.5, depth=0.1)]
    wd = [mat(f'yw{i}', t, 1.1, base=c, keep=0.75, rough=0.85, nstr=1.0, grime=0.55, aod=0.12, streak=0.30, ground=0.35, groundh=0.16, wear=0.4, wearc=(0.42, 0.33, 0.22), wearm=0, wearr=0.85, decals=dk) for i, (t, c) in enumerate((('wood_planks_grey', (0.285, 0.205, 0.125)), ('old_planks_02', (0.250, 0.180, 0.110)), ('rough_wood', (0.320, 0.230, 0.140))))]
    gry = [mat(f'yg{i}', t, 1.0, base=c, keep=0.8, rough=0.9, nstr=1.0, grime=0.6, aod=0.08, ground=0.4, groundh=0.1, noisec=0.2) for i, (t, c) in enumerate((('weathered_planks', (0.255, 0.225, 0.185)), ('rough_wood', (0.300, 0.235, 0.160)), ('wood_planks_grey', (0.220, 0.195, 0.160))))]
    st = mat('yw_st', None, base=(0.13, 0.125, 0.12), metal=0.7, rough=0.5, rust=0.5, rustsc=8, grime=0.5); nail = mat('yw_nail', None, base=(0.14, 0.11, 0.09), metal=0.5, rough=0.7, rust=0.5)
    # crate side (z = +0.6 face), used four times; lid
    P.cur = 'panel'; h = 0.6; n = 7; ph = 1.10 / n
    for i in range(n): j = R.uniform(-0.002, 0.002); P.box(-h + 0.02, 0.10 + i * ph + 0.002, h - 0.040, h - 0.02, 0.10 + (i + 1) * ph - 0.002, h - 0.022 + j, wd[(i * 2) % 3], bev=0.003, seg=1, grain='x')
    for x in (-h + 0.05, h - 0.05): P.box(x - 0.05, 0.08, h - 0.022, x + 0.05, 1.20, h, wd[1], bev=0.005, seg=1, grain='y')
    P.box(-h + 0.10, 1.10, h - 0.022, h - 0.10, 1.20, h, wd[2], bev=0.005, seg=1, grain='x'); P.box(-h + 0.10, 0.08, h - 0.022, h - 0.10, 0.18, h, wd[0], bev=0.005, seg=1, grain='x')
    for x in (-0.33, 0.33): P.box(x - 0.045, 0.18, h - 0.022, x + 0.045, 1.10, h - 0.001, wd[0], bev=0.004, seg=1, grain='y')
    for x in (-h + 0.05, -0.33, 0.33, h - 0.05):
        for i in range(n): P.cyl((x + R.uniform(-0.02, 0.02), 0.10 + (i + 0.5) * ph, h - 0.002), (x + R.uniform(-0.01, 0.01), 0.10 + (i + 0.5) * ph, h + 0.0015), 0.006, nail, seg=5)
    P.cur = 'top'
    for i in range(8): P.box(-h + 0.004, 1.175, -h + 0.006 + i * 0.1485 + 0.002, h - 0.004, 1.20 - 0.001 + R.uniform(-0.002, 0.001), -h + 0.006 + (i + 1) * 0.1485 - 0.002, wd[(i * 2 + 1) % 3], bev=0.004, seg=1, grain='x')
    P.box(-h + 0.03, 0.05, -h + 0.03, h - 0.03, 0.10, h - 0.03, wd[1], bev=0, grain='x')
    for z in (-0.45, 0, 0.45): P.box(-h, 0, z - 0.05, h, 0.10, z + 0.05, wd[2], bev=0.004, seg=1, grain='x')
    for r in range(4): P.use('shipcrate', 'panel', rot=(0, r * PI / 2, 0))
    P.use('shipcrate', 'top')
    # pallet
    P.cur = 'pal'
    for i in range(7): z = -0.5 + 0.05 + i * 0.15; P.box(-0.6, 0.128, z - 0.05, 0.6, 0.150, z + 0.05, gry[(i * 2) % 3], bev=0.002, seg=1, grain='x')
    for x in (-0.55, 0, 0.55):
        P.box(x - 0.05, 0.106, -0.5, x + 0.05, 0.128, 0.5, gry[1], bev=0.002, seg=1, grain='z')
        for z in (-0.44, 0, 0.44): P.box(x - 0.05, 0.022, z - 0.06, x + 0.05, 0.106, z + 0.06, gry[(i := (z > 0))], bev=0.002, seg=1, grain='z')
        P.box(x - 0.05, 0.0, -0.5, x + 0.05, 0.022, 0.5, gry[2], bev=0.002, seg=1, grain='z')
    P.use('pallet', 'pal')
    # cable drum: axis along z, r 0.85, 1.0 wide, standing on its rims
    c = 0.85; lab = [dict(img=decal('spool_label'), at=(0, c + 0.06, 0.5), n=F, w=0.92, h=0.92, a=0.85, worn=0.5, depth=0.2)]
    fw = [mat(f'yf{i}', t, 1.0, base=co, keep=0.75, rough=0.86, nstr=1.0, grime=0.6, aod=0.12, streak=0.15, wear=0.5, wearc=(0.40, 0.31, 0.20), wearm=0, wearr=0.85, decals=lab) for i, (t, co) in enumerate((('rough_wood', (0.27, 0.185, 0.105)), ('old_planks_02', (0.225, 0.155, 0.090))))]
    P.cur = 'flange'; nb = 9
    for i in range(nb):                                                          # planks clipped to a disc
        x0 = -c + i * 2 * c / nb; x1 = x0 + 2 * c / nb; pts = [(x0 + 0.002, -math.sqrt(max(0, c * c - (x0 + .002) ** 2)))]
        m = 5; pts = [(lerp(x0 + .002, x1 - .002, k / m), -math.sqrt(max(1e-4, c * c - lerp(x0 + .002, x1 - .002, k / m) ** 2))) for k in range(m + 1)] + [(lerp(x1 - .002, x0 + .002, k / m), math.sqrt(max(1e-4, c * c - lerp(x1 - .002, x0 + .002, k / m) ** 2))) for k in range(m + 1)]
        P.prism([(x, y + c) for x, y in pts], 'z', 0.455, 0.5, fw[i % 2], bev=0.003, seg=1, grain='y')
    P.lathe([(0.835, 0.0), (0.853, 0.0), (0.853, 0.040), (0.835, 0.040)], (0, c, 0.458), 'z', st, seg=36, cap=False)
    P.lathe([(0.0, 0.0), (0.14, 0.0), (0.14, 0.012), (0.045, 0.012), (0.045, 0.004), (0, 0.004)], (0, c, 0.5), 'z', st, seg=20)
    for i in range(8): a = i * PI / 4 + 0.2; P.lathe([(0.026, 0), (0.026, 0.010), (0.014, 0.014), (0, 0.014)], (0.42 * math.cos(a), c + 0.42 * math.sin(a), 0.5), 'z', st, seg=8)
    P.cur = 'core'; cab = mat('yw_cab', None, base=(0.017, 0.017, 0.018), rough=0.55, grime=0.75, aod=0.08, wear=0.2, wearc=(0.08, 0.08, 0.08), wearm=0)
    pr = []
    for i in range(15): z = -0.455 + i * 0.91 / 15; pr += [(0.62 + 0.012 * (i % 2), z + 0.004), (0.650 + 0.012 * (i % 2), z + 0.030), (0.62 + 0.012 * (i % 2), z + 0.057)]
    P.lathe(pr, (0, c, 0), 'z', cab, seg=30, cap=False, sharp=60); P.tube([(0.64, c + 0.05, 0.2), (0.60, c + 0.45, 0.24), (0.30, c + 0.68, 0.30)], 0.022, cab, seg=6, bend=0.2)
    for q in (0, PI): P.use('spool', 'flange', rot=(0, q, 0))
    P.use('spool', 'core')


# ------------------------------------------------------------------ army crate: the same box in olive paint
def woodmil():
    P = K.prop('woodmil', tile=512, lods=(0.4, 0.10), seed=38); R = P.R; h = 0.6; n = 6; ph = 1.10 / n; P.dens['top'] = 0.75
    ol = [mat(f'gm_o{i}', t, 1.0, base=c, keep=0.7, rough=0.74, nstr=1.0, wear=0.8, wearc=(0.26, 0.19, 0.11), wearm=0, wearr=0.85, edge=0.007, grime=0.6, aod=0.12, streak=0.28, ground=0.4, groundh=0.16, decals=[dict(img=decal('crate_mil'), at=(0.0, 0.68, 0.6), n=F, w=0.78, h=0.39, a=0.9, worn=0.45, depth=0.1)]) for i, (t, c) in enumerate((('old_planks_02', (0.080, 0.090, 0.050)), ('wood_planks_grey', (0.070, 0.080, 0.044)), ('rough_wood', (0.088, 0.098, 0.056))))]; st = mat('gm_s', None, base=(0.055, 0.060, 0.036), metal=0.2, rough=0.55, wear=0.9, wearc=(0.30, 0.29, 0.27), rust=0.4, rustsc=8, grime=0.5)
    P.cur = 'panel'
    for i in range(n): P.box(-h + 0.02, 0.10 + i * ph + 0.002, h - 0.040, h - 0.02, 0.10 + (i + 1) * ph - 0.002, h - 0.020 + R.uniform(-0.002, 0.002), ol[i % 3], bev=0.003, seg=1, grain='x')
    for x in (-h + 0.055, h - 0.055): P.box(x - 0.055, 0.08, h - 0.022, x + 0.055, 1.20, h, ol[1], bev=0.005, seg=1, grain='y')
    P.box(-h + 0.11, 1.09, h - 0.022, h - 0.11, 1.20, h, ol[2], bev=0.005, seg=1, grain='x'); P.box(-h + 0.11, 0.08, h - 0.022, h - 0.11, 0.18, h, ol[0], bev=0.005, seg=1, grain='x')
    for y in (0.30, 0.94): P.box(-h, y, h - 0.001, h, y + 0.045, h + 0.003, st, bev=0.001, seg=1); [P.cyl((x, y + 0.022, h + 0.002), (x, y + 0.022, h + 0.007), 0.008, st, seg=6) for x in (-0.54, -0.18, 0.18, 0.54)]
    P.cur = 'top'; [P.box(-h, 1.172, -h + i * 0.2 + 0.002, h, 1.20 + R.uniform(-0.002, 0.001), -h + (i + 1) * 0.2 - 0.002, ol[(i * 2) % 3], bev=0.004, seg=1, grain='x') for i in range(6)]; P.box(-h + 0.03, 0.05, -h + 0.03, h - 0.03, 0.10, h - 0.03, ol[1], bev=0); [P.box(-h, 0, z - 0.05, h, 0.10, z + 0.05, ol[2], bev=0.004, seg=1, grain='x') for z in (-0.45, 0, 0.45)]
    for r in range(4): P.use('shipcrate_mil', 'panel', rot=(0, r * PI / 2, 0))
    P.use('shipcrate_mil', 'top')


SET = {'wood': wood, 'woodmil': woodmil}


def scan(name, asset, tile, tris, fit=None, rot=(0, 0, 0), sink=0.0, lods=(0.35, 0.08), pick=None, val=1.0):
    """A photo-scanned object; fit = size of its longest horizontal side (m) or None; sink = part of its height below ground."""
    def fn():
        P = K.prop(name, tile=tile, lods=lods, seed=1); obs = P.model(asset, tris=tris, rot=rot, pick=pick, val=val); vs = [C3.inverted() @ v.co for o in obs for v in o.data.vertices]; mn = [min(v[i] for v in vs) for i in range(3)]; mx = [max(v[i] for v in vs) for i in range(3)]; s = 1 if fit is None else fit / max(mx[0] - mn[0], mx[2] - mn[2])
        P.xform(obs, loc=(-(mn[0] + mx[0]) / 2 * s, (-mn[1] - sink * (mx[1] - mn[1])) * s, -(mn[2] + mx[2]) / 2 * s), scale=(s, s, s)); print(name, 'natural', [round(b - a, 2) for a, b in zip(mn, mx)], 'scale', round(s, 3), flush=True)
    SET[name] = fn


scan('rock_a', 'boulder_01', 384, 1400, 2.0, sink=0.12); scan('rock_b', 'rock_07', 320, 1100, 2.0, sink=0.10); scan('rock_c', 'namaqualand_boulder_02', 352, 1300, 2.0, pick=None, sink=0.10)
scan('brick_a', 'c80a22cd', 320, 1300, None); scan('brick_b', '9bf2f4ad', 288, 1100, None); scan('chunk_a', '70d75ee7', 224, 600, 0.55, sink=0.15); scan('chunk_b', '35862070', 224, 700, 0.6, sink=0.15)
scan('rubbish', '40ccb097', 448, 3200, 2.4, val=0.56); scan('rubble', '853f291b', 448, 3000, None); scan('sticks', '419fd2ec', 320, 2400, None); scan('cone', 'eff36ce1', 160, 600, 0.38); scan('cone_b', '45a6963f', 192, 900, None); scan('dbox', '7ffe41a6', 224, 700, None); scan('soil', 'a9de5b7a', 288, 1000, 2.6); scan('axle', '291e97a2', 256, 1900, None)
def prop(fn): SET[fn.__name__] = fn; return fn


@prop
def tarpheap():
    """Goods under a blue sheet weighed down with blocks, 1.7 x 0.5 x 3.5 m."""
    P = K.prop('tarpheap', density=1, tile=448, lods=(0.4, 0.12), seed=24); b = mat('tp_b', 'rough_linen', 0.5, base=(0.030, 0.095, 0.235), keep=0.25, rough=0.42, nstr=0.35, grime=0.65, aod=0.10, ground=0.6, groundh=0.10, noisec=0.16, wear=0.35, wearc=(0.20, 0.27, 0.36), wearm=0); R = P.R; rp = mat('tp_r', None, base=(0.40, 0.36, 0.26), rough=0.9); cb = mat('tp_c', 'concrete_wall_006', 0.8, base=(0.30, 0.295, 0.28), keep=0.6, rough=0.95, grime=0.5)
    items = ((-0.18, -1.02, 0.42, 0.42, 0.42), (0.30, -0.80, 0.26, 0.30, 0.30), (0.10, 0.02, 0.50, 0.34, 0.33), (-0.16, 0.98, 0.44, 0.44, 0.47), (0.34, 1.12, 0.22, 0.36, 0.36)); ss = lambda t: t * t * (3 - 2 * t)
    def H(x, z):
        h = 0.0
        for cx, cz, hx, hz, hh in items: q = math.hypot(max(0, abs(x - cx) - hx), max(0, abs(z - cz) - hz)); h = max(h, hh * (1 - ss(min(1, q / 0.34))) if q > 0 else hh)
        n = mnoise.noise(Vector((x * 3.1, z * 2.7, 4))); f = mnoise.noise(Vector((x * 9 + z * 3, z * 7 - x * 4, 9))); return max(0.012, h * (1 + 0.05 * n) + 0.022 * f * min(1, h * 6 + 0.35) + 0.012)
    P.grid(lambda u, v: ((u - 0.5) * 1.74 + 0.03 * mnoise.noise(Vector((v * 7, u * 2, 1))), H((u - 0.5) * 1.74, (v - 0.5) * 3.56) * (0.25 if min(u, 1 - u, v, 1 - v) < 0.001 else 1), (v - 0.5) * 3.56 + 0.04 * mnoise.noise(Vector((u * 6, v * 2, 5)))), 26, 46, b, thick=0.0, sharp=60)
    for z in (-1.05, 0.02, 1.0): P.tube([((i / 12 - 0.5) * 1.72, H((i / 12 - 0.5) * 1.72, z) + 0.010, z + 0.03 * math.sin(i)) for i in range(13)], 0.007, rp, seg=5)
    for x, z, r in ((-0.80, -1.1, 0.1), (0.79, -0.95, 1.5), (-0.78, 0.1, 1.7), (0.80, 0.2, 0.2), (-0.79, 1.15, 0.0), (0.78, 1.2, 1.4), (0.05, 1.70, 0.1), (-0.1, -1.70, 1.62)): P.box(x - 0.095, 0.015, z - 0.195, x + 0.095, 0.115, z + 0.195, cb, bev=0.006, rot=(R.uniform(-0.05, 0.05), r, R.uniform(-0.05, 0.05)))


def stone_run(name, seed):
    """1.3 m of dry-stone field wall, 1.0 high, 0.56 deep, stones laid in rough courses."""
    P = K.prop(name, density=1, tile=416, lods=(0.4, 0.12), seed=seed); R = P.R; M = [mat(f'sw_{i}', 'concrete_wall_007', 0.9, base=c, keep=0.9, rough=0.95, nstr=1.2, grime=0.55, aod=0.10, ground=0.5, groundh=0.3, noisec=0.28, bump=0.004, bumpsc=14) for i, c in enumerate(((0.36, 0.34, 0.30), (0.45, 0.42, 0.35), (0.29, 0.29, 0.275)))]; P.box(-0.64, 0, -0.15, 0.64, 0.84, 0.15, mat('sw_d', None, base=(0.030, 0.028, 0.024), rough=1.0), bev=0); y = -0.03; k = 0
    for h in (0.235, 0.205, 0.195, 0.175, 0.165):
        for s_ in (1, -1):
            x = -0.66 + R.uniform(-0.10, 0.0)
            while x < 0.60:
                w = min(R.uniform(0.17, 0.40), 0.67 - x); hh = h * R.uniform(0.92, 1.14); dp = R.uniform(0.17, 0.25); z = s_ * (0.295 - 0.030 * k / 4 - dp / 2 + R.uniform(-0.022, 0.014))
                if w > 0.09: P.box(x + 0.006, y, z - dp / 2, x + w - 0.006, y + hh, z + dp / 2, R.choice(M), bev=0.036, seg=2, rot=(R.uniform(-0.07, 0.07), R.uniform(-0.10, 0.10), R.uniform(-0.06, 0.06)), taper=(R.uniform(0.78, 1.0), R.uniform(0.8, 1.0)), sharp=50)
                x += w
        y += h; k += 1
    x = -0.62
    while x < 0.56: w = R.uniform(0.22, 0.42); P.box(x, y - 0.03, -0.21 + R.uniform(-0.03, 0.03), min(0.65, x + w), y + R.uniform(0.07, 0.14), 0.21 + R.uniform(-0.03, 0.03), R.choice(M), bev=0.034, rot=(R.uniform(-0.06, 0.06), R.uniform(-0.12, 0.12), R.uniform(-0.07, 0.07)), sharp=50); x += w + 0.01
@prop
def stonewall_a(): stone_run('stonewall_a', 26)
@prop
def stonewall_b(): stone_run('stonewall_b', 27)


if __name__ == '__main__': K.run(SET, ARGS)
