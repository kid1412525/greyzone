"""Lootable containers of the space base (world.mapId 'space') -> public/models/props/loot_sp.glb. Same sizes, hinges and part names as props_loot.py;
src/loot.js picks "<type>_sp" on that map and falls back to the normal set.
    blender -b --factory-startup --python tools/blender/props_loot_space.py -- [preview] [name…|all]
No agency marks, all lettering invented (decals.py sp_*)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib, props_loot as PL; importlib.reload(proplib); importlib.reload(PL)   # PL: the cloth jacket
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('loot_sp', size=2048)
F, B, L, Rr, U = (0, 0, 1), (0, 0, -1), (-1, 0, 0), (1, 0, 0), (0, 1, 0)
PLA = dict(rough=0.42, rvar=0.12, wear=0.35, wearr=0.6, wearm=0, edge=0.004, grime=0.38, aod=0.08, ground=0.18, groundh=0.06, groundc=(0.20, 0.20, 0.21), grimec=(0.10, 0.10, 0.105), noisec=0.05, bump=0.0002, bumpsc=320)


def M():
    return dict(white=lambda n, **k: mat(n, None, base=(0.66, 0.67, 0.67), wearc=(0.42, 0.42, 0.42), **{**PLA, **k}), grey=mat('sp_grey', None, base=(0.052, 0.056, 0.062), wearc=(0.15, 0.15, 0.16), **PLA), blue=mat('sp_blue', None, base=(0.018, 0.075, 0.26), wearc=(0.2, 0.25, 0.35), **PLA), alu=mat('sp_alu', None, base=(0.46, 0.47, 0.48), metal=0.95, rough=0.32, grime=0.35, wear=0.3, wearc=(0.65, 0.65, 0.66)),
                foam=mat('sp_foam', None, base=(0.060, 0.064, 0.070), rough=0.97, bump=0.002, bumpsc=110, grime=0.3, aod=0.2), pouch=mat('sp_pouch', None, base=(0.44, 0.45, 0.46), metal=0.75, rough=0.34, bump=0.006, bumpsc=26, grime=0.3), orange=lambda n, **k: mat(n, None, base=(0.62, 0.17, 0.018), wearc=(0.34, 0.16, 0.08), **{**PLA, **k}))


def tub(P, w, h, d, lt, m, inner, t=0.014, bev=0.018, y0=0.0):
    """Open body and lid of a moulded case; returns the lid's bottom height."""
    top = h - lt; b = P.box(-w / 2 + 0.004, y0, -d / 2 + 0.004, w / 2 - 0.004, top, d / 2 - 0.004, m, bev=bev, seg=4); P.cut(b, P.box(-w / 2 + t, y0 + 0.03, -d / 2 + t, w / 2 - t, top + 0.1, d / 2 - t, inner, bev=0, part=''))
    P.cur = 'lid'; P.pivots['lid'] = (0, top, -d / 2); l = P.box(-w / 2 + 0.004, top, -d / 2 + 0.004, w / 2 - 0.004, h, d / 2 - 0.004, m, bev=min(bev, lt * 0.35), seg=4); P.cut(l, P.box(-w / 2 + t, top - 0.1, -d / 2 + t, w / 2 - t, h - max(0.010, lt * 0.3), d / 2 - t, inner, bev=0, part='')); P.cur = 'body'; return top


def corners(P, w, h, d, m, s=0.075, lid=0.0):
    """Bumper blocks on the eight corners (the upper ones move with the lid)."""
    for sx in (1, -1):
        for sz in (1, -1):
            for part, y0, y1 in (('body', -0.0, s), ('lid', h - max(lid * 0.98, 0.045), h + 0.002)): c = P.box(sx * (w / 2 + 0.003), y0, sz * (d / 2 + 0.003), sx * (w / 2 - s), y1, sz * (d / 2 - s), m, bev=0.014, seg=3, part=part); P.cut(c, P.box(sx * (w / 2 - 0.006), y0 + 0.008 if part == 'body' else y0 - 0.2, sz * (d / 2 - 0.006), sx * (w / 2 - s - 0.1), y1 + 0.2 if part == 'body' else y1 - 0.008, sz * (d / 2 - s - 0.1), m, bev=0, part=''))


def latches(P, xs, top, zf, m, a, w=0.062):
    for x in xs: P.box(x - w / 2, top - 0.055, zf - 0.004, x + w / 2, top + 0.028, zf + 0.012, m, bev=0.005, seg=3, part='lid'); P.box(x - w * 0.32, top - 0.042, zf + 0.010, x + w * 0.32, top + 0.004, zf + 0.019, a, bev=0.004, part='lid'); P.box(x - w * 0.4, top - 0.085, zf - 0.004, x + w * 0.4, top - 0.052, zf + 0.007, m, bev=0.003)


def crate():
    P = K.prop('crate_sp', tile=640, lods=(0.4, 0.12), seed=3); m = M(); w, h, d, lt = 0.90, 0.62, 0.62, 0.06; dec = [dict(img=decal('sp_crate'), at=(-0.06, 0.18, d / 2), n=F, w=0.50, h=0.083, a=1, worn=0.05), dict(img=decal('sp_tag'), at=(0.24, 0.40, d / 2), n=F, w=0.235, h=0.114, a=1, worn=0.03), dict(img=decal('sp_tag'), at=(0, h, 0.02), n=U, up=(0, 0, -1), w=0.31, h=0.15, a=1, worn=0.05), dict(img=decal('sp_crate'), at=(w / 2, 0.18, 0), n=Rr, w=0.42, h=0.07, a=1, worn=0.05)]; wh = m['white']('sp_cw', decals=dec)
    top = tub(P, w, h, d, lt, wh, m['foam'], 0.020, 0.022, 0.018)
    for sz in (1, -1): P.box(-w / 2 + 0.09, 0.285, sz * (d / 2 - 0.006), w / 2 - 0.09, 0.325, sz * (d / 2 + 0.001), m['blue'], bev=0.001) if sz < 0 else P.box(-w / 2 + 0.09, 0.285, d / 2 - 0.006, 0.10, 0.325, d / 2 + 0.001, m['blue'], bev=0.001); [P.box(x - 0.018, 0.09, sz * (d / 2 - 0.008), x + 0.018, 0.52, sz * (d / 2 + 0.003), wh, bev=0.005, seg=3) for x in (-0.34, 0.385)]
    for sx in (1, -1): P.box(sx * (w / 2 - 0.006), 0.285, -d / 2 + 0.09, sx * (w / 2 + 0.001), 0.325, d / 2 - 0.09, m['blue'], bev=0.001); P.box(sx * (w / 2 - 0.004), 0.385, -0.13, sx * (w / 2 + 0.010), 0.47, 0.13, m['grey'], bev=0.01, seg=3); P.tube([(sx * (w / 2 + 0.008), 0.455, -0.10), (sx * (w / 2 + 0.042), 0.445, -0.10), (sx * (w / 2 + 0.042), 0.445, 0.10), (sx * (w / 2 + 0.008), 0.455, 0.10)], 0.011, m['grey'], seg=8, bend=0.016)
    corners(P, w, h, d, m['grey'], 0.085, lt); latches(P, (-0.22, 0.22), top, d / 2, m['grey'], m['alu'], 0.075); R = P.R
    for i in range(3):
        for j in range(2): x = -0.29 + i * 0.29; z = -0.13 + j * 0.27; P.box(x - 0.125, 0.05, z - 0.115, x + 0.125, 0.40 + R.uniform(-0.03, 0.05), z + 0.115, m['pouch'] if (i + j) % 2 else m['white']('sp_in'), bev=0.03, seg=3); P.box(x - 0.06, 0.445 if (i + j) % 2 else 0.43, z - 0.03, x + 0.06, 0.452, z + 0.03, m['blue'], bev=0.002)


def toolbox():
    P = K.prop('toolbox_sp', tile=448, lods=(0.4, 0.12), seed=5); m = M(); w, h, d = 0.55, 0.30, 0.28; lt = h * 0.25; o = m['orange']('sp_or', decals=[dict(img=decal('sp_tool'), at=(0, 0.095, d / 2), n=F, w=0.28, h=0.075, a=1, worn=0.05)]); top = tub(P, w, h, d, lt, o, m['foam'], 0.014, 0.018, 0.006)
    for x in (-0.20, -0.10, 0.10, 0.20): P.box(x - 0.012, h - 0.008, -d / 2 + 0.03, x + 0.012, h + 0.004, d / 2 - 0.03, o, bev=0.004, part='lid'); [P.box(x - 0.012, 0.03, s * (d / 2 - 0.006), x + 0.012, top - 0.02, s * (d / 2 + 0.003), o, bev=0.004) for s in (1, -1) if abs(x) > 0.15 or s < 0]
    corners(P, w, h, d, m['grey'], 0.055, lt); latches(P, (-0.15, 0.15), top, d / 2, m['grey'], m['alu'], 0.05); P.tube([(-0.09, h - 0.01, 0), (-0.082, h + 0.030, 0), (0.082, h + 0.030, 0), (0.09, h - 0.01, 0)], 0.011, m['grey'], seg=8, bend=0.02, part='lid'); fy = top - 0.045; P.box(-w / 2 + 0.016, 0.03, -d / 2 + 0.016, w / 2 - 0.016, fy, d / 2 - 0.016, m['foam'], bev=0.003)
    for i, (x, l) in enumerate(((-0.17, 0.20), (-0.10, 0.18), (-0.03, 0.16))): P.box(x - 0.012, fy, -l / 2, x + 0.012, fy + 0.012, l / 2, m['alu'], bev=0.003); P.lathe([(0.012, 0), (0.021, 0), (0.021, 0.012), (0.012, 0.012)], (x, fy, l / 2), 'y', m['alu'], seg=12, cap=False)
    P.box(0.04, fy, -0.09, 0.11, fy + 0.04, 0.06, m['grey'], bev=0.012, seg=3); P.cyl((0.075, fy + 0.02, 0.05), (0.075, fy + 0.02, 0.115), 0.016, m['alu'], seg=12); P.box(0.15, fy, -0.10, 0.225, fy + 0.03, 0.10, m['orange']('sp_or2'), bev=0.008)


def medcase():
    P = K.prop('medcase_sp', tile=512, lods=(0.4, 0.12), seed=7); m = M(); w, h, d = 0.60, 0.38, 0.40; lt = h * 0.3; dec = [dict(img=decal('sp_med'), at=(-0.17, 0.135, d / 2), n=F, w=0.13, h=0.13, a=1, worn=0.02), dict(img=decal('sp_med'), at=(0, h, 0.0), n=U, up=(0, 0, -1), w=0.19, h=0.19, a=1, worn=0.02), dict(img=decal('sp_tag'), at=(0.13, 0.130, d / 2), n=F, w=0.19, h=0.092, a=1, worn=0.03)]; wh = m['white']('sp_mw', decals=dec); te = mat('sp_teal', None, base=(0.014, 0.21, 0.19), wearc=(0.3, 0.4, 0.4), **PLA)
    top = tub(P, w, h, d, lt, wh, m['foam'], 0.012, 0.022, 0.010); P.tube([(-w / 2 + 0.002, top - 0.010, -d / 2 + 0.002), (w / 2 - 0.002, top - 0.010, -d / 2 + 0.002), (w / 2 - 0.002, top - 0.010, d / 2 - 0.002), (-w / 2 + 0.002, top - 0.010, d / 2 - 0.002)], 0.009, te, seg=6, bend=0.022, closed=True); P.tube([(-w / 2 + 0.002, top + 0.009, -d / 2 + 0.002), (w / 2 - 0.002, top + 0.009, -d / 2 + 0.002), (w / 2 - 0.002, top + 0.009, d / 2 - 0.002), (-w / 2 + 0.002, top + 0.009, d / 2 - 0.002)], 0.008, te, seg=6, bend=0.022, closed=True, part='lid')
    corners(P, w, h, d, te, 0.06, 0.05); latches(P, (-0.19, 0.19), top, d / 2, m['grey'], m['alu'], 0.05); P.tube([(-0.07, top - 0.03, d / 2), (-0.065, top - 0.045, d / 2 + 0.034), (0.065, top - 0.045, d / 2 + 0.034), (0.07, top - 0.03, d / 2)], 0.009, m['grey'], seg=8, bend=0.014); y = top - 0.075; P.box(-w / 2 + 0.014, 0.03, -d / 2 + 0.014, w / 2 - 0.014, y, d / 2 - 0.014, m['foam'], bev=0.003)
    [P.lathe([(0, 0), (0.024, 0), (0.024, 0.060), (0.013, 0.068), (0.013, 0.082), (0, 0.082)], (-0.22 + i * 0.058, y, -0.12), 'y', m['white']('sp_in') if i % 2 else te, seg=14) for i in range(5)]; [P.box(x, y, z, x + 0.13, y + hh, z + 0.10, c, bev=0.006) for x, z, hh, c in ((-0.25, -0.03, 0.045, m['pouch']), (-0.10, -0.03, 0.035, m['white']('sp_in')), (0.05, -0.03, 0.05, te), (-0.25, 0.08, 0.03, m['white']('sp_in')), (-0.09, 0.08, 0.04, m['pouch']), (0.12, -0.16, 0.06, m['pouch']), (0.07, 0.08, 0.03, m['blue']))]


def weaponbox():
    P = K.prop('weaponbox_sp', tile=640, lods=(0.4, 0.12), seed=9); m = M(); w, h, d = 1.30, 0.32, 0.50; lt = h * 0.35; dk = mat('sp_wd', None, base=(0.060, 0.064, 0.070), wearc=(0.17, 0.17, 0.18), **{**PLA, 'rough': 0.55}); dk2 = mat('sp_wd2', None, base=(0.060, 0.064, 0.070), wearc=(0.17, 0.17, 0.18), **{**PLA, 'rough': 0.55, 'decals': [dict(img=decal('sp_arms'), at=(-0.02, 0.098, d / 2 + 0.002), n=F, w=0.235, h=0.095, a=1, worn=0.03), dict(img=decal('sp_arms'), at=(0, h + 0.002, 0), n=U, up=(0, 0, -1), w=0.30, h=0.121, a=1, worn=0.03)]}); top = tub(P, w, h, d, lt, dk2, m['foam'], 0.024, 0.030, 0.0)
    for i in range(8): x = -0.54 + i * 0.1543; [P.box(x - 0.022, 0.03, s * (d / 2 - 0.012), x + 0.022, top - 0.026, s * (d / 2 + 0.004), dk, bev=0.006, seg=3) for s in (1, -1) if s < 0 or abs(x) > 0.19]; [P.box(x - 0.022, h - 0.010, z0, x + 0.022, h + 0.004, z1, dk, bev=0.006, seg=3, part='lid') for z0, z1 in ((-0.21, -0.09), (0.09, 0.21)) if abs(x) > 0.18]
    corners(P, w, h, d, m['grey'], 0.08, 0.06); latches(P, (-0.47, -0.26, 0.26, 0.47), top, d / 2, m['grey'], m['alu'], 0.06); [P.tube([(s * (w / 2 + 0.002), 0.115, -0.08), (s * (w / 2 + 0.036), 0.098, -0.08), (s * (w / 2 + 0.036), 0.098, 0.08), (s * (w / 2 + 0.002), 0.115, 0.08)], 0.010, m['grey'], seg=8, bend=0.014) for s in (1, -1)]; fy = top - 0.030; fo = P.box(-w / 2 + 0.026, 0.03, -d / 2 + 0.026, w / 2 - 0.026, fy, d / 2 - 0.026, m['foam'], bev=0.003); P.cut(fo, *[P.box(-0.50, fy - 0.055, z - 0.034, 0.42, fy + 0.1, z + 0.034, m['foam'], bev=0, part='') for z in (-0.11, 0.09)], *[P.box(0.46, fy - 0.05, -0.17 + i * 0.115, 0.58, fy + 0.1, -0.09 + i * 0.115, m['foam'], bev=0, part='') for i in range(3)])
    for z in (-0.11, 0.09): P.box(-0.46, fy - 0.045, z - 0.020, -0.18, fy - 0.006, z + 0.022, m['white']('sp_in'), bev=0.010, seg=3); P.box(-0.17, fy - 0.045, z - 0.018, 0.08, fy - 0.004, z + 0.018, m['grey'], bev=0.005); P.box(0.08, fy - 0.040, z - 0.020, 0.26, fy - 0.006, z + 0.020, m['white']('sp_in'), bev=0.008, seg=3); P.cyl((0.26, fy - 0.02, z), (0.40, fy - 0.02, z), 0.010, m['alu'], seg=10)
    [P.box(0.475, fy - 0.04, -0.158 + i * 0.115, 0.565, fy - 0.004, -0.102 + i * 0.115, m['grey'], bev=0.006) for i in range(3)]; P.box(-w / 2 + 0.028, top + 0.012, -d / 2 + 0.028, w / 2 - 0.028, h - 0.034, d / 2 - 0.028, m['foam'], bev=0.002, part='lid')


def military():
    P = K.prop('military_sp', tile=640, lods=(0.4, 0.12), seed=11); m = M(); w, h, d, lt = 1.10, 0.55, 0.60, 0.08; dec = [dict(img=decal('sp_guard'), at=(-0.05, 0.20, d / 2), n=F, w=0.62, h=0.124, a=1, worn=0.1), dict(img=decal('sp_guard'), at=(0, h, 0.10), n=U, up=(0, 0, -1), w=0.62, h=0.124, a=1, worn=0.1)]; bg = mat('sp_bg', None, base=(0.115, 0.165, 0.215), wearc=(0.30, 0.33, 0.36), decals=dec, **PLA); ye = mat('sp_ye', None, base=(0.62, 0.40, 0.030), wearc=(0.4, 0.33, 0.2), **PLA); top = tub(P, w, h, d, lt, bg, m['foam'], 0.022, 0.024, 0.02)
    for s in (1, -1): P.box(-w / 2 + 0.10, 0.335, s * (d / 2 - 0.006), w / 2 - 0.10, 0.375, s * (d / 2 + 0.001), ye, bev=0.001); P.box(s * (w / 2 - 0.006), 0.335, -d / 2 + 0.10, s * (w / 2 + 0.001), 0.375, d / 2 - 0.10, ye, bev=0.001); [P.box(x - 0.024, 0.06, s * (d / 2 - 0.010), x + 0.024, 0.45, s * (d / 2 + 0.005), bg, bev=0.006, seg=3) for x in (-0.44, 0.44)]; P.box(s * (w / 2 - 0.004), 0.20, -0.15, s * (w / 2 + 0.010), 0.30, 0.15, m['grey'], bev=0.01, seg=3); P.tube([(s * (w / 2 + 0.008), 0.285, -0.11), (s * (w / 2 + 0.044), 0.275, -0.11), (s * (w / 2 + 0.044), 0.275, 0.11), (s * (w / 2 + 0.008), 0.285, 0.11)], 0.012, m['grey'], seg=8, bend=0.016)
    corners(P, w, h, d, m['grey'], 0.095, lt); latches(P, (-0.28, 0.28), top, d / 2, m['grey'], m['alu'], 0.08)
    for i in range(5): P.box(-0.50 + i * 0.105, 0.05, -0.24, -0.405 + i * 0.105, 0.40, 0.24, bg if i % 2 else m['grey'], bev=0.012, seg=3); P.box(-0.475 + i * 0.105, 0.40, -0.05, -0.43 + i * 0.105, 0.415, 0.05, ye, bev=0.004)
    P.lathe([(0, 0), (0.13, 0.0), (0.155, 0.06), (0.150, 0.14), (0.10, 0.20), (0, 0.22)], (0.24, 0.24, -0.08), 'y', m['white']('sp_in'), seg=24); P.box(0.10, 0.05, -0.24, 0.50, 0.24, 0.24, m['pouch'], bev=0.04, seg=3)


def safe():
    P = K.prop('safe_sp', tile=512, lods=(0.4, 0.12), seed=13); m = M(); w, h, d = 0.70, 0.80, 0.65; zf = d / 2; zb = zf - 0.065; lg = mat('sp_lg', None, base=(0.40, 0.41, 0.42), wearc=(0.55, 0.55, 0.56), **{**PLA, 'rough': 0.36}); lin = mat('sp_lin', None, base=(0.30, 0.31, 0.32), rough=0.6, grime=0.4, aod=0.2)
    b = P.box(-w / 2, 0.03, -d / 2, w / 2, h, zb - 0.004, lg, bev=0.020, seg=4); P.cut(b, P.box(-w / 2 + 0.06, 0.10, -d / 2 + 0.07, w / 2 - 0.06, h - 0.07, zb + 0.2, lin, bev=0, part='')); P.box(-w / 2 + 0.03, 0, -d / 2 + 0.03, w / 2 - 0.03, 0.035, zb - 0.03, m['grey'], bev=0.006); P.box(-w / 2 + 0.061, 0.42, -d / 2 + 0.071, w / 2 - 0.061, 0.432, zb - 0.03, lin, bev=0.002); [P.box(x, y, -0.12, x + 0.16, y + hh, 0.10, c, bev=0.006) for x, y, hh, c in ((-0.24, 0.432, 0.07, m['pouch']), (0.03, 0.432, 0.05, m['blue']), (-0.22, 0.10, 0.12, m['white']('sp_in')), (0.05, 0.10, 0.09, m['pouch']))]
    P.cur = 'door'; P.pivots['door'] = (-w / 2, 0, zf); P.box(-w / 2 + 0.002, 0.036, zb, w / 2 - 0.002, h - 0.003, zf, lg, bev=0.012, seg=4); P.box(-w / 2 + 0.064, 0.104, zb - 0.034, w / 2 - 0.064, h - 0.074, zb + 0.004, m['grey'], bev=0.008); [P.cyl((w / 2 - 0.09, y, zb - 0.02), (w / 2 - 0.045, y, zb - 0.02), 0.013, m['alu'], seg=12) for y in (0.22, 0.42, 0.62)]; P.box(-w / 2 + 0.05, 0.09, zf - 0.002, w / 2 - 0.05, h - 0.055, zf + 0.004, lg, bev=0.003)
    P.box(0.02, 0.42, zf + 0.002, 0.20, 0.66, zf + 0.016, mat('sp_kp', None, base=(0.02, 0.022, 0.025), rough=0.35, grime=0.3, decals=[dict(img=decal('sp_keys'), at=(0.11, 0.54, zf + 0.016), n=F, w=0.165, h=0.22, a=1, worn=0, rough=0.3)]), bev=0.006); P.lathe([(0.042, 0), (0.044, 0.008), (0.022, 0.014), (0.022, 0.040), (0, 0.042)], (0.11, 0.30, zf + 0.003), 'z', m['alu'], seg=24); P.box(0.095, 0.205, zf + 0.030, 0.125, 0.33, zf + 0.050, m['grey'], bev=0.008, seg=3); P.box(-0.26, 0.62, zf + 0.003, -0.06, 0.70, zf + 0.006, m['blue'], bev=0.002); [P.box(-w / 2 - 0.004, y - 0.045, zf - 0.03, -w / 2 + 0.020, y + 0.045, zf + 0.006, m['alu'], bev=0.005) for y in (0.18, h - 0.15)]


def computer():
    P = K.prop('computer_sp', tile=448, lods=(0.4, 0.12), seed=17); m = M(); w, h, d = 0.22, 0.48, 0.50; zf = d / 2; sx = w * 0.35; al = mat('sp_ua', None, base=(0.30, 0.31, 0.32), metal=0.6, rough=0.42, grime=0.4, wear=0.4, wearc=(0.6, 0.6, 0.6), aod=0.12); pn = mat('sp_up', None, base=(0.045, 0.050, 0.058), wearc=(0.2, 0.2, 0.2), decals=[dict(img=decal('sp_unit'), at=(0, 0.30, zf + 0.002), n=F, w=0.14, h=0.042, a=1, worn=0)], **PLA)
    b = P.box(-w / 2 + 0.001, 0.006, -d / 2, sx, h, zf - 0.02, al, bev=0.004); P.cut(b, P.box(-w / 2 + 0.010, 0.016, -d / 2 + 0.012, sx + 0.1, h - 0.010, zf - 0.03, al, bev=0, part='')); P.box(-w / 2 + 0.014, 0.05, -d / 2 + 0.02, -w / 2 + 0.018, h - 0.04, 0.19, mat('sp_pcb', None, base=(0.012, 0.06, 0.05), rough=0.5, grime=0.2, decals=[dict(img=decal('pcb'), at=(-w / 2 + 0.018, 0.24, -0.02), n=Rr, w=0.4, h=0.4, a=1, worn=0, depth=0.02)]), bev=0); [P.box(-w / 2 + 0.018, 0.07 + i * 0.075, -0.20, sx - 0.02, 0.078 + i * 0.075, 0.15, m['grey'], bev=0.001) for i in range(5)]; [P.box(-w / 2 + 0.03, 0.085 + i * 0.075, -0.16 + 0.05 * (i % 3), -w / 2 + 0.09, 0.10 + i * 0.075, -0.08 + 0.05 * (i % 3), m['alu'], bev=0.002) for i in range(5)]
    P.box(-w / 2, 0.0, zf - 0.02, w / 2, h, zf + 0.002, pn, bev=0.005, seg=2); [P.tube([(x, 0.06, zf), (x, 0.06, zf + 0.045), (x, h - 0.06, zf + 0.045), (x, h - 0.06, zf)], 0.009, m['alu'], seg=8, bend=0.02) for x in (-0.085, 0.085)]; [P.box(-0.055, 0.35 + i * 0.013, zf + 0.001, 0.055, 0.357 + i * 0.013, zf + 0.0035, m['grey'], bev=0.001) for i in range(6)]; [P.lathe([(0.013, 0), (0.013, 0.010), (0.009, 0.012), (0.009, 0.004), (0, 0.004)], (x, y, zf + 0.002), 'z', m['alu'], seg=14) for x in (-0.03, 0.03) for y in (0.10, 0.145, 0.19)]; P.box(-0.045, 0.232, zf + 0.001, 0.045, 0.252, zf + 0.004, m['blue'], bev=0.001)
    P.cur = 'side'; P.pivots['side'] = (w / 2, 0, 0); P.box(sx, 0.006, -d / 2 + 0.001, w / 2 - 0.001, h, zf - 0.021, al, bev=0.004); [P.box(w / 2 - 0.003, 0.10 + i * 0.022, -0.17, w / 2 + 0.0006, 0.110 + i * 0.022, 0.02, m['grey'], bev=0) for i in range(9)]


def filing():
    P = K.prop('filing_sp', tile=512, lods=(0.4, 0.12), seed=19); m = M(); w, h, d = 0.55, 1.30, 0.60; zf = d / 2; wm = m['white']('sp_fw', **{'rough': 0.36}); lin = mat('sp_fl', None, base=(0.26, 0.27, 0.28), rough=0.6, grime=0.5, aod=0.3); b = P.box(-w / 2, 0.0, -d / 2, w / 2, h, zf - 0.02, wm, bev=0.008, seg=3); P.cut(b, P.box(-w / 2 + 0.014, 0.075, -d / 2 + 0.012, w / 2 - 0.014, h - 0.035, zf + 0.1, lin, bev=0, part='')); P.box(-w / 2 - 0.001, h - 0.10, -d / 2 + 0.05, w / 2 + 0.001, h - 0.07, zf - 0.06, m['blue'], bev=0.001)
    for i in range(4):
        P.cur = f'd{i}'; y0 = 0.082 + i * 0.294; y1 = y0 + 0.285; P.pivots[P.cur] = (0, y0, 0); g = m['white'](f'sp_ff{i}', decals=[dict(img=decal(f'sp_file{i}'), at=(-0.10, y1 - 0.07, zf), n=F, w=0.15, h=0.06, a=1, worn=0.02)]); P.box(-w / 2 + 0.010, y0, zf - 0.020, w / 2 - 0.010, y1, zf - 0.001, g, bev=0.007, seg=3); P.box(-0.17, y0 + 0.075, zf - 0.002, 0.17, y0 + 0.135, zf + 0.003, m['grey'], bev=0.006); P.tube([(-0.14, y0 + 0.105, zf), (-0.135, y0 + 0.105, zf + 0.030), (0.135, y0 + 0.105, zf + 0.030), (0.14, y0 + 0.105, zf)], 0.010, m['blue'], seg=8, bend=0.014); P.box(0.17, y1 - 0.085, zf - 0.002, 0.225, y1 - 0.045, zf + 0.004, m['alu'], bev=0.003)
        [P.box(s * (w / 2 - 0.022), y0 + 0.03, -d / 2 + 0.05, s * (w / 2 - 0.026), y0 + 0.17, zf - 0.02, lin, bev=0) for s in (-1, 1)]; P.box(-w / 2 + 0.026, y0 + 0.028, -d / 2 + 0.05, w / 2 - 0.026, y0 + 0.032, zf - 0.020, lin, bev=0); z = -0.22; R = P.R
        while z < 0.22: P.box(-0.20 + R.uniform(-0.02, 0.02), y0 + 0.033, z, 0.19 + R.uniform(-0.03, 0.02), y0 + R.uniform(0.17, 0.22), z + 0.055, (m['pouch'], m['white']('sp_in'), m['blue'], m['white']('sp_in'))[R.randrange(4)], bev=0.008); z += 0.068


CREW = (dict(base=(0.026, 0.066, 0.165), keep=0.45, rough=0.84, nstr=0.7, noisec=0.14, grime=0.34, aod=0.05, bump=0.0012, bumpsc=42, over=dict(img=decal('jacketsp_c'), h=decal('jacketsp_h'), su=3.0, sv=0.8, d=0.0035)),
        dict(base=(0.52, 0.53, 0.52), keep=0.4, rough=0.8, nstr=0.5, grime=0.35, aod=0.05, over=dict(img=decal('jackettb_c'), h=decal('jackettb_h'), su=3.0, sv=0.8, d=0.004)))


def jacket():
    """Crew jacket thrown on the floor (the cloth of props_loot.jacket): blue with a grey yoke, orange cuffs and reflective tape;
    its lining is the cooling layer worn under a space suit, rows of thin water tubes, which shows once it has been searched."""
    PL.jacket(K, 'jacket_sp', *CREW)


if __name__ == '__main__': K.run({'crate_sp': crate, 'toolbox_sp': toolbox, 'medcase_sp': medcase, 'weaponbox_sp': weaponbox, 'military_sp': military, 'safe_sp': safe, 'computer_sp': computer, 'filing_sp': filing, 'jacket_sp': jacket}, ARGS)
