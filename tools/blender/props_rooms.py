"""The one big thing each room is remembered by, and what belongs next to it -> public/models/props/rooms.glb.
    blender -b --factory-startup --python tools/blender/props_rooms.py -- [preview] [name…|all]
Wall pieces: back at z = 0, front +z. Floor pieces stand on y = 0. Lettering: decals.py rm_* (invented)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('rooms', size=2048); K.keep = ('railpanel', 'timetable', 'noticeboard', 'hvsign')
F, B, U, Rr = (0, 0, 1), (0, 0, -1), (0, 1, 0), (1, 0, 0)
SET = {}
def prop(fn): SET[fn.__name__] = fn; return fn
STEEL = dict(rough=0.46, rvar=0.15, wear=0.5, wearc=(0.24, 0.21, 0.18), wearm=0.4, wearr=0.6, edge=0.004, grime=0.6, aod=0.10, streak=0.18, rust=0.16, rustsc=7, noisec=0.09)
def steel(n, c, **o): return mat('rm_' + n, None, base=c, **{**STEEL, **o})
def alu(): return mat('rm_alu', None, base=(0.38, 0.39, 0.39), metal=0.85, rough=0.38, grime=0.6)
def dark(): return mat('rm_dark', None, base=(0.030, 0.031, 0.033), rough=0.55, grime=0.5, wear=0.4, wearc=(0.10, 0.10, 0.10), wearm=0)
def grey(): return steel('grey', (0.30, 0.31, 0.29))
def cream(): return steel('cream', (0.44, 0.42, 0.35))
def lamp(c, n): return mat('rm_l' + n, None, base=c, rough=0.25, grime=0.4)
def walnut(): return mat('rm_wal', 'wood_table_001' if False else 'plywood', 1.0, base=(0.215, 0.105, 0.050), keep=0.6, rough=0.42, wear=0.45, wearc=(0.26, 0.15, 0.08), wearm=0, edge=0.004, grime=0.5)
def leather(): return mat('rm_lea', 'rough_linen', 0.5, base=(0.075, 0.048, 0.034), keep=0.35, rough=0.48, nstr=0.3, wear=0.7, wearc=(0.17, 0.11, 0.07), wearm=0, edge=0.02, grime=0.5, bump=0.004, bumpsc=9)


@prop
def register():
    """Till, drawer sprung open and empty (0.42 x 0.40 x 0.55)."""
    P = K.prop('register', tile=288, lods=(0.4, 0.15), seed=1); c = cream(); k = dark(); a = alu()
    P.box(-0.20, 0, -0.22, 0.20, 0.10, 0.20, k, bev=0.006); t = P.box(-0.185, 0.030, 0.02, 0.185, 0.090, 0.36, c, bev=0.004); P.cut(t, P.box(-0.170, 0.042, 0.04, 0.170, 0.2, 0.34, k, bev=0, part=''))
    for x in (-0.09, 0.0, 0.09): P.box(x - 0.003, 0.042, 0.04, x + 0.003, 0.080, 0.34, k, bev=0)
    P.box(-0.168, 0.042, 0.185, 0.168, 0.072, 0.190, k, bev=0); b = P.box(-0.19, 0.10, -0.21, 0.19, 0.30, 0.15, c, bev=0.012, seg=3); P.cut(b, P.xform(P.box(-0.3, 0, 0, 0.3, 0.4, 0.4, c, bev=0, part=''), rot=(-0.62, 0, 0), loc=(0, 0.155, 0.16)))
    ks = [P.box(-0.155 + i * 0.034, 0, -0.02 - j * 0.032, -0.129 + i * 0.034, 0.012, 0.004 - j * 0.032, c if (i + j) % 5 else mat('rm_kr', None, base=(0.45, 0.10, 0.05), rough=0.5, grime=0.5), bev=0.002) for i in range(6) for j in range(4) if (i, j) not in ((2, 1), (4, 3))]; P.xform(ks, rot=(0.95, 0, 0)); P.xform(ks, loc=(0, 0.185, 0.115))
    P.box(0.065, 0.18, 0.02, 0.165, 0.302, -0.10, k, bev=0.004); P.cyl((0.0, 0.29, -0.14), (0.0, 0.36, -0.14), 0.018, k, seg=10); d_ = P.box(-0.11, 0, -0.02, 0.11, 0.075, 0.02, k, bev=0.006); P.xform(d_, rot=(-0.2, 0.25, 0.12)); P.xform(d_, loc=(0, 0.355, -0.13)); P.tube([(0.115, 0.303, -0.03), (0.12, 0.36, 0.03), (0.13, 0.24, 0.17), (0.15, 0.012, 0.34)], 0.0010, mat('rm_pap', None, base=(0.55, 0.53, 0.47), rough=0.9), seg=4, bend=0.05)


@prop
def cigrack():
    """Shelves behind the till, mostly empty (0.90 x 1.10 x 0.20, wall)."""
    P = K.prop('cigrack', tile=352, lods=(0.4, 0.15), seed=2); c = cream(); m = mat('rm_smk', None, base=(0.13, 0.125, 0.115), rough=0.6, grime=0.5, decals=[dict(img=decal('rm_smoke'), at=(x, 0.53, 0.012), n=F, w=0.42, h=0.90, a=1, worn=0.05) for x in (-0.215, 0.215)])
    P.box(-0.45, 0, 0, 0.45, 1.10, 0.012, m, bev=0.002); [P.box(x - 0.010, 0, 0.012, x + 0.010, 1.10, 0.13, c, bev=0.002) for x in (-0.44, 0, 0.44)]; P.box(-0.45, 1.08, 0, 0.45, 1.20, 0.17, steel('hd', (0.30, 0.045, 0.03)), bev=0.004)
    for i in range(7): y = 0.075 + i * 0.148; P.box(-0.43, y - 0.004, 0.012, 0.43, y, 0.12, c, bev=0.001); P.box(-0.43, y - 0.004, 0.118, 0.43, y + 0.022, 0.121, alu(), bev=0)
    R = P.R
    for i in range(6):
        for j in range(12):
            if R.random() < 0.16: P.box(-0.41 + j * 0.068, 0.076 + i * 0.148, 0.03, -0.352 + j * 0.068, 0.162 + i * 0.148, 0.105, mat(f'rm_pk{(i + j) % 3}', None, base=((0.40, 0.05, 0.04), (0.50, 0.49, 0.45), (0.05, 0.12, 0.26))[(i + j) % 3], rough=0.5, grime=0.4), bev=0.001)


@prop
def bigdesk():
    """The director's desk, pedestals with drawers pulled (1.90 x 0.76 x 0.90, front = the visitor's side +z)."""
    P = K.prop('bigdesk', tile=448, lods=(0.4, 0.14), seed=3); w = walnut(); k = dark(); a = alu(); g = mat('rm_mat', None, base=(0.030, 0.060, 0.042), rough=0.6, grime=0.6)
    P.box(-0.95, 0.715, -0.45, 0.95, 0.765, 0.45, w, bev=0.010, seg=3, grain='x'); P.box(-0.90, 0.05, 0.36, 0.90, 0.715, 0.385, w, bev=0.003, grain='x'); [P.box(-0.86 + i * 0.58, 0.12, 0.385, -0.32 + i * 0.58, 0.65, 0.393, w, bev=0.005, grain='x') for i in range(3)]
    for s in (-1, 1): P.box(*sorted((s * 0.48, s * 0.90))[:1], 0.0, -0.40, sorted((s * 0.48, s * 0.90))[1], 0.715, 0.36, w, bev=0.004, grain='y')
    for s in (-1, 1):
        for i in range(3): o_ = 0.16 if (s, i) in ((1, 2), (-1, 1)) else 0.0; x0, x1 = sorted((s * 0.50, s * 0.88)); P.box(x0, 0.06 + i * 0.215, -0.418 - o_, x1, 0.262 + i * 0.215, -0.400 - o_, w, bev=0.003, grain='x'); P.box(s * 0.69 - 0.05, 0.16 + i * 0.215, -0.436 - o_, s * 0.69 + 0.05, 0.172 + i * 0.215, -0.418 - o_, a, bev=0.003); (o_ and P.box(x0 + 0.02, 0.07 + i * 0.215, -0.40 - o_, x1 - 0.02, 0.17 + i * 0.215, -0.39, k, bev=0))
    P.box(-0.36, 0.765, -0.36, 0.36, 0.768, 0.10, g, bev=0.001); P.box(-0.34, 0.768, 0.22, -0.02, 0.80, 0.30, w, bev=0.004); [P.tube([(-0.26 + i * 0.16, 0.80, 0.26), (-0.28 + i * 0.16, 0.93, 0.29)], 0.005, k, seg=6) for i in range(2)]


@prop
def bosschair():
    """Leather chair, one arm pad split (0.68 x 1.18 x 0.70)."""
    P = K.prop('bosschair', tile=320, lods=(0.4, 0.14), seed=4); l = leather(); k = dark(); a = alu()
    for i in range(5): t = i * 2 * PI / 5; P.tube([(0, 0.11, 0), (0.30 * math.cos(t), 0.065, 0.30 * math.sin(t))], 0.017, a, seg=8); P.lathe([(0, -0.012), (0.027, -0.012), (0.027, 0.012), (0, 0.012)], (0.30 * math.cos(t), 0.028, 0.30 * math.sin(t)), 'x', k, seg=12)
    P.cyl((0, 0.09, 0), (0, 0.42, 0), 0.028, a, seg=12); P.box(-0.28, 0.42, -0.26, 0.28, 0.54, 0.28, l, bev=0.045, seg=4); bk = [P.box(-0.27, 0.0, -0.06, 0.27, 0.27, 0.05, l, bev=0.045, seg=4), P.box(-0.265, 0.24, -0.055, 0.265, 0.50, 0.055, l, bev=0.045, seg=4), P.box(-0.23, 0.47, -0.05, 0.23, 0.66, 0.06, l, bev=0.045, seg=4)]; P.xform(bk, rot=(-0.17, 0, 0)); P.xform(bk, loc=(0, 0.52, -0.25))
    for s in (-1, 1): P.box(s * 0.31 - 0.033, 0.665, -0.18, s * 0.31 + 0.033, 0.715, 0.17, l, bev=0.018, seg=3); P.tube([(s * 0.24, 0.46, 0.08), (s * 0.31, 0.50, 0.08), (s * 0.31, 0.67, 0.08)], 0.013, a, seg=8, bend=0.04)


@prop
def lowtable():
    """Low glass table, the pane cracked, an ashtray (1.10 x 0.42 x 0.60)."""
    P = K.prop('lowtable', tile=224, lods=(0.4, 0.15), seed=5); w = walnut(); k = dark(); P.box(-0.55, 0.375, -0.30, 0.55, 0.42, 0.30, w, bev=0.006, grain='x'); P.box(-0.47, 0.4205, -0.23, 0.47, 0.424, 0.23, mat('rm_gl', None, base=(0.055, 0.070, 0.066), rough=0.10, grime=0.7), bev=0.001)
    [P.box(x - 0.03, 0, z - 0.03, x + 0.03, 0.375, z + 0.03, w, bev=0.004, grain='y') for x in (-0.49, 0.49) for z in (-0.24, 0.24)]; P.box(-0.48, 0.12, -0.24, 0.48, 0.135, 0.24, w, bev=0.003, grain='x'); P.lathe([(0, 0), (0.07, 0), (0.078, 0.035), (0.066, 0.035), (0.058, 0.010), (0, 0.010)], (0.14, 0.424, 0.02), 'y', alu(), seg=18)
    [P.cyl((0.14 + 0.02 * i, 0.437, 0.02 - 0.015 * i), (0.155 + 0.02 * i, 0.440, 0.05 - 0.02 * i), 0.004, mat('rm_pap', None, base=(0.55, 0.53, 0.47), rough=0.9), seg=6) for i in range(3)]


@prop
def frame():
    """Letter of thanks behind cracked glass, hanging askew (0.62 x 0.46)."""
    P = K.prop('frame', tile=224, lods=(0.4,), seed=6); w = walnut(); o = [P.box(-0.30, -0.44, 0.004, 0.30, -0.02, 0.012, mat('rm_fr', None, base=(0.45, 0.42, 0.35), rough=0.3, grime=0.5, decals=[dict(img=decal('rm_frame'), at=(0, -0.23, 0.012), n=F, w=0.58, h=0.41, a=1, worn=0.05, rough=0.25)]), bev=0)]
    for a, b, c, d in ((-0.31, -0.46, 0.31, -0.43), (-0.31, -0.03, 0.31, 0.0), (-0.31, -0.46, -0.28, 0.0), (0.28, -0.46, 0.31, 0.0)): o.append(P.box(a, b, 0, c, d, 0.026, w, bev=0.006))
    P.xform(o, rot=(0, 0, 0.09))


@prop
def railpanel():
    """Track diagram of the signal box with its lamps and switches (1.75 x 0.80 plus a desk part, wall)."""
    P = K.prop('railpanel', tile=512, lods=(0.4, 0.14), seed=7); g = steel('pn', (0.13, 0.17, 0.14)); m = mat('rm_rl', None, base=(0.14, 0.17, 0.15), rough=0.5, grime=0.45, decals=[dict(img=decal('rm_rail'), at=(0, 0.42, 0.10), n=F, w=1.70, h=0.777, a=1, worn=0.06, rough=0.45)])
    P.box(-0.875, 0, 0, 0.875, 0.84, 0.085, g, bev=0.006); P.box(-0.855, 0.02, 0.085, 0.855, 0.82, 0.100, m, bev=0.002); R = P.R
    for i, py in enumerate((170, 270, 370, 470)):
        for k in range(5): P.lathe([(0, 0), (0.011, 0), (0.011, 0.006), (0.006, 0.011), (0, 0.012)], ((330 + k * 180) / 1400 * 1.70 - 0.85, 0.42 + 0.3885 - py / 640 * 0.777, 0.100), 'z', lamp((0.32, 0.03, 0.02) if R.random() < 0.5 else (0.30, 0.27, 0.18), 'r' if R.random() < 0.5 else 'w'), seg=10)
    d_ = P.box(-0.875, -0.02, 0.0, 0.875, 0.03, 0.27, g, bev=0.005); P.xform(d_, rot=(0.35, 0, 0)); [(P.xform(q := [P.lathe([(0.014, 0), (0.014, 0.008), (0.006, 0.012), (0.006, 0.030), (0, 0.032)], (0, 0, 0), 'y', dark(), seg=10)], rot=(0.35, 0, 0)), P.xform(q, loc=(-0.78 + i * 0.12, -0.030 - 0.04 * (j - 1), 0.12 + 0.08 * j))) for i in range(14) for j in range(2) if R.random() < 0.85]


@prop
def wallphone():
    """Black railway telephone on a wooden back, its receiver hanging down (0.24 x 0.34)."""
    P = K.prop('wallphone', tile=192, lods=(0.4, 0.15), seed=8); k = dark(); w = walnut(); P.box(-0.12, 0, 0, 0.12, 0.34, 0.018, w, bev=0.004, grain='y'); P.box(-0.09, 0.05, 0.018, 0.09, 0.27, 0.11, k, bev=0.014, seg=3); P.lathe([(0, 0), (0.042, 0), (0.042, 0.010), (0.034, 0.016), (0, 0.016)], (0, 0.15, 0.108), 'z', alu(), seg=20); P.box(-0.05, 0.27, 0.05, 0.05, 0.285, 0.10, k, bev=0.005)
    P.tube([(-0.09, 0.09, 0.06), (-0.14, 0.02, 0.07), (-0.15, -0.30, 0.05), (-0.13, -0.42, 0.045)], 0.004, k, seg=6, bend=0.05); P.tube([(-0.13, -0.42, 0.045), (-0.13, -0.60, 0.045)], 0.014, k, seg=10); [P.lathe([(0, 0), (0.028, 0), (0.030, 0.012), (0.018, 0.030), (0, 0.030)], (-0.13, y, 0.030), 'z', k, seg=14) for y in (-0.42, -0.60)]


@prop
def logbooks():
    """Duty journals, one open on the desk, a pencil (0.60 x 0.05 x 0.35)."""
    P = K.prop('logbooks', tile=224, lods=(0.4,), seed=9); c = mat('rm_lg', None, base=(0.030, 0.052, 0.045), rough=0.7, wear=0.6, wearc=(0.22, 0.20, 0.15), wearm=0, grime=0.5, decals=[dict(img=decal('rm_log'), at=(-0.20, 0.034, 0.0), n=U, up=(0, 0, -1), w=0.19, h=0.265, a=1, worn=0.1)]); p = mat('rm_pg', None, base=(0.52, 0.49, 0.40), rough=0.92, noisec=0.08, grime=0.35)
    P.box(-0.297, 0, -0.135, -0.103, 0.034, 0.135, c, bev=0.002); o = [P.box(0.0, 0, -0.13, 0.19, 0.012, 0.13, p, bev=0.002), P.box(-0.19, 0, -0.13, 0.0, 0.016, 0.13, p, bev=0.002)] + [P.box(0.02, 0.0121, -0.10 + i * 0.018, 0.02 + 0.10 + 0.05 * ((i * 7) % 3) / 2, 0.0123, -0.097 + i * 0.018, dark(), bev=0) for i in range(8)]; P.xform(o, rot=(0, 0.18, 0)); P.xform(o, loc=(0.16, 0, 0.03)); P.cyl((0.06, 0.020, 0.16), (0.20, 0.018, 0.19), 0.004, mat('rm_pc', None, base=(0.45, 0.30, 0.04), rough=0.5), seg=6)


@prop
def floorac():
    """Computer-room cooler: grille, control panel, drip marks (0.90 x 1.85 x 0.30)."""
    P = K.prop('floorac', tile=352, lods=(0.4, 0.14), seed=10); c = steel('ac', (0.40, 0.39, 0.34), rust=0.22, streak=0.3); k = dark(); b = P.box(-0.45, 0.06, 0, 0.45, 1.85, 0.30, c, bev=0.008, seg=3); P.box(-0.42, 0, 0.02, 0.42, 0.06, 0.27, k, bev=0)
    P.cut(b, P.box(-0.38, 1.38, 0.24, 0.38, 1.74, 0.5, k, bev=0, part=''), P.box(-0.38, 0.18, 0.24, 0.38, 0.88, 0.5, k, bev=0, part='')); [P.xform(o := P.box(-0.38, -0.002, -0.022, 0.38, 0.002, 0.022, c, bev=0), rot=(0.7, 0, 0)) or P.xform(o, loc=(0, 1.41 + i * 0.04, 0.272)) for i in range(9)]; [P.box(-0.38, 0.20 + i * 0.045, 0.27, 0.38, 0.215 + i * 0.045, 0.290, c, bev=0.001) for i in range(15) if i != 9]
    P.box(0.10, 1.02, 0.298, 0.36, 1.22, 0.310, k, bev=0.004); [P.cyl((0.15 + i * 0.05, 1.07, 0.310), (0.15 + i * 0.05, 1.07, 0.318), 0.012, lamp((0.05, 0.22, 0.08), 'g') if i == 0 else alu(), seg=10) for i in range(4)]; P.tube([(-0.40, 0.10, 0.31), (-0.40, 0.012, 0.35), (-0.30, 0.012, 0.50)], 0.012, k, seg=8, bend=0.05)


@prop
def battrack():
    """Two-tier steel stand with lead batteries, two jars missing (1.20 x 1.05 x 0.40)."""
    P = K.prop('battrack', tile=352, lods=(0.4, 0.14), seed=11); g = steel('bt', (0.10, 0.12, 0.11)); k = dark(); c = mat('rm_jar', None, base=(0.35, 0.36, 0.33), rough=0.35, grime=0.65, streak=0.25)
    for x in (-0.58, 0, 0.58):
        for z in (-0.17, 0.17): P.box(x - 0.018, 0, z - 0.018, x + 0.018, 0.66, z + 0.018, g, bev=0.002)
    for y in (0.13, 0.62): [P.box(-0.60, y, z - 0.02, 0.60, y + 0.036, z + 0.02, g, bev=0.002) for z in (-0.17, -0.02, 0.17)]
    red = lamp((0.40, 0.03, 0.02), 'rr')
    for j, y in enumerate((0.166, 0.656)):
        for i in range(8):
            if (i, j) in ((5, 1), (2, 0)): continue
            x = -0.525 + i * 0.15; P.box(x - 0.065, y, -0.165, x + 0.065, y + 0.31, 0.165, c, bev=0.006); P.box(x - 0.065, y + 0.31, -0.165, x + 0.065, y + 0.335, 0.165, k, bev=0.005); P.cyl((x, y + 0.335, -0.09), (x, y + 0.365, -0.09), 0.014, alu(), seg=8); P.cyl((x, y + 0.335, 0.09), (x, y + 0.365, 0.09), 0.014, red, seg=8)
            if i < 7 and (i + 1, j) not in ((5, 1), (2, 0)): P.box(x - 0.012, y + 0.352, (0.09 if i % 2 else -0.09) - 0.012, x + 0.162, y + 0.358, (0.09 if i % 2 else -0.09) + 0.012, alu(), bev=0.001)


@prop
def powerpanel():
    """Free-standing switchboard: meters, breakers, warning plate (0.80 x 1.90 x 0.28)."""
    P = K.prop('powerpanel', tile=384, lods=(0.4, 0.14), seed=12); g = steel('pp', (0.27, 0.30, 0.27), decals=[dict(img=decal('rm_hv'), at=(-0.18, 0.42, 0.27), n=F, w=0.30, h=0.21, a=1, worn=0.12)]); k = dark(); P.box(-0.40, 0.05, 0, 0.40, 1.90, 0.262, g, bev=0.006); P.box(-0.38, 0, 0.02, 0.38, 0.05, 0.24, k, bev=0)
    [P.box(x0, 0.09, 0.262, x1, 1.86, 0.270, g, bev=0.003) for x0, x1 in ((-0.385, -0.004), (0.004, 0.385))]
    for i in range(4): x = -0.29 + i * 0.193; P.box(x - 0.06, 1.62, 0.268, x + 0.06, 1.74, 0.292, k, bev=0.004); P.box(x - 0.050, 1.63, 0.292, x + 0.050, 1.73, 0.2935, mat('rm_dl', None, base=(0.50, 0.49, 0.44), rough=0.15, grime=0.4), bev=0); P.tube([(x, 1.645, 0.295), (x - 0.03, 1.69, 0.295)], 0.0015, k, seg=4)
    for i in range(3): P.lathe([(0, 0), (0.016, 0), (0.016, 0.010), (0, 0.016)], (-0.29 + i * 0.09, 1.54, 0.270), 'z', lamp(((0.35, 0.03, 0.02), (0.30, 0.20, 0.03), (0.05, 0.22, 0.08))[i], 'rag'[i]), seg=12)
    [P.box(-0.33 + i * 0.13, 1.16 + j * 0.17, 0.270, -0.25 + i * 0.13, 1.29 + j * 0.17, 0.290, k, bev=0.004) for i in range(6) for j in range(2)]; [P.box(-0.302 + i * 0.13, 1.21 + j * 0.17 - 0.02 * ((i + j) % 3 == 0), 0.29, -0.278 + i * 0.13, 1.25 + j * 0.17 - 0.02 * ((i + j) % 3 == 0), 0.312, cream(), bev=0.002) for i in range(6) for j in range(2)]; P.box(0.03, 0.90, 0.27, 0.05, 1.02, 0.30, alu(), bev=0.004)


@prop
def timetable():
    P = K.prop('timetable', tile=416, lods=(0.4,), seed=13); a = alu(); P.box(-0.47, 0, 0, 0.47, 1.15, 0.020, mat('rm_tt', None, base=(0.4, 0.4, 0.36), rough=0.5, grime=0.4, decals=[dict(img=decal('rm_time'), at=(0, 0.575, 0.020), n=F, w=0.90, h=1.10, a=1, worn=0.05, rough=0.4)]), bev=0.002)
    [P.box(x0, y0, 0, x1, y1, 0.034, a, bev=0.004) for x0, y0, x1, y1 in ((-0.485, -0.015, 0.485, 0.015), (-0.485, 1.135, 0.485, 1.165), (-0.485, 0, -0.455, 1.15), (0.455, 0, 0.485, 1.15))]


@prop
def noticeboard():
    """Order of the garrison on two posts (1.15 x 2.05 x 0.12)."""
    P = K.prop('noticeboard', tile=448, lods=(0.4, 0.15), seed=14); w = mat('rm_nw', 'wood_planks_grey', 0.9, base=(0.17, 0.13, 0.09), keep=0.7, rough=0.9, grime=0.6, ground=0.5, groundh=0.3); [P.box(x - 0.04, 0, -0.04, x + 0.04, 2.05, 0.04, w, bev=0.005, grain='y') for x in (-0.50, 0.50)]
    P.box(-0.57, 0.66, 0.04, 0.57, 1.98, 0.058, w, bev=0.003, grain='x'); P.box(-0.525, 0.70, 0.058, 0.525, 1.94, 0.062, mat('rm_nt', None, base=(0.45, 0.44, 0.39), rough=0.6, grime=0.45, streak=0.25, decals=[dict(img=decal('rm_notice'), at=(0, 1.32, 0.062), n=F, w=1.04, h=1.23, a=1, worn=0.14, rough=0.55)]), bev=0.001); r = P.box(-0.62, 2.0, -0.09, 0.62, 2.025, 0.13, w, bev=0.004, grain='x'); P.xform(r, rot=(0.12, 0, 0), pivot=(0, 2.0, 0))


@prop
def hvsign():
    P = K.prop('hvsign', tile=192, lods=(0.4,), seed=15); P.box(-0.30, 0, 0, 0.30, 0.42, 0.004, mat('rm_hv_', None, base=(0.45, 0.44, 0.40), rough=0.45, grime=0.5, rust=0.3, rustsc=5, streak=0.3, decals=[dict(img=decal('rm_hv'), at=(0, 0.21, 0.004), n=F, w=0.59, h=0.41, a=1, worn=0.10, rough=0.45)]), bev=0.001)


@prop
def ropepost():
    """Queue post with a rope sagging to the next one 1.5 m on (+x)."""
    P = K.prop('ropepost', tile=160, lods=(0.4, 0.15), seed=16); g = steel('rp', (0.40, 0.31, 0.05)); P.lathe([(0, 0), (0.15, 0), (0.15, 0.018), (0.05, 0.035), (0.022, 0.05), (0.022, 0.92), (0.032, 0.93), (0.032, 0.96), (0, 0.975)], (0, 0, 0), 'y', g, seg=16); P.tube([(0.02, 0.90, 0), (0.35, 0.70, 0.01), (0.75, 0.62, 0.02), (1.15, 0.70, 0.01), (1.48, 0.90, 0)], 0.011, mat('rm_rope', 'hessian_230', 0.08, base=(0.34, 0.28, 0.17), rough=0.95, nstr=1.4, grime=0.6), seg=8, bend=0.3, n=8)


@prop
def razorwire():
    """2 m of concertina wire (0.75 m high, along x)."""
    P = K.prop('razorwire', tile=160, lods=(0.45, 0.2), seed=17); z = mat('rm_rz', None, base=(0.30, 0.30, 0.29), metal=0.8, rough=0.45, rust=0.55, rustsc=6, grime=0.5); R = P.R; N = 7; pts = []
    for i in range(N * 14 + 1): t = i / 14 * 2 * PI; r = 0.355 + 0.018 * math.sin(i * 0.7); pts.append((-1.0 + 2.0 * i / (N * 14) + 0.05 * math.sin(t * 0.5), 0.37 + r * math.sin(t), r * math.cos(t)))
    P.tube(pts, 0.0032, z, seg=4)
    for i in range(3, N * 14, 2): x, y, q = pts[i]; b = P.box(-0.020, -0.0008, -0.006, 0.020, 0.0008, 0.006, z, bev=0); P.xform(b, rot=(R.uniform(0, 3), R.uniform(0, 3), R.uniform(0, 3))); P.xform(b, loc=(x, y, q))


@prop
def cookset():
    """Field cooking: gas ring, soot-black pot, mess tins, ladle (0.80 x 0.35 x 0.60)."""
    P = K.prop('cookset', tile=288, lods=(0.4, 0.14), seed=18); k = dark(); a = mat('rm_pot', None, base=(0.34, 0.34, 0.33), metal=0.8, rough=0.45, grime=0.95, streak=0.4, wear=0.5, wearc=(0.5, 0.5, 0.5)); P.lathe([(0.10, 0.10), (0.15, 0.10), (0.15, 0.115), (0.10, 0.115)], (-0.15, 0, 0), 'y', k, seg=20, cap=False)
    [P.tube([(-0.15 + 0.16 * math.cos(t), 0, 0.16 * math.sin(t)), (-0.15 + 0.13 * math.cos(t), 0.125, 0.13 * math.sin(t))], 0.008, k, seg=6) for t in (0.4, 2.0, 3.6, 5.2)]; P.lathe([(0, 0.126), (0.145, 0.126), (0.155, 0.14), (0.155, 0.33), (0.162, 0.335), (0.150, 0.335), (0.147, 0.145), (0, 0.140)], (-0.15, 0, 0), 'y', a, seg=26); P.tube([(-0.05, 0.16, 0.05), (0.03, 0.40, 0.10)], 0.005, a, seg=6)
    for x, z, r, t in ((0.18, 0.10, 0.2, 0), (0.30, -0.10, 1.1, 0), (0.22, 0.24, 0.5, 1.4)): o = P.box(-0.08, 0, -0.055, 0.08, 0.055, 0.055, a, bev=0.018, seg=3); P.cut(o, P.box(-0.075, 0.006, -0.050, 0.075, 0.1, 0.050, k, bev=0.015, part='')); P.xform(o, rot=(t, r, 0)); P.xform(o, loc=(x, 0.0 if not t else 0.05, z))
    P.tube([(-0.02, 0.03, 0.0), (0.05, 0.012, -0.12), (0.20, 0.012, -0.26), (0.34, 0.012, -0.28)], 0.007, k, seg=6, bend=0.08)


@prop
def ammoempty():
    """Two ammunition cans thrown open, belt links and cases on the floor (0.80 x 0.25 x 0.60)."""
    P = K.prop('ammoempty', tile=288, lods=(0.4, 0.14), seed=19); g = steel('am', (0.075, 0.085, 0.045), rust=0.3); br = mat('rm_br', None, base=(0.42, 0.28, 0.09), metal=0.9, rough=0.35, grime=0.6); R = P.R
    for x, z, r, t in ((-0.20, -0.05, 0.3, 0), (0.12, 0.08, 1.3, 1.5)):
        o = [P.box(-0.14, 0, -0.075, 0.14, 0.18, 0.075, g, bev=0.006)]; P.cut(o[0], P.box(-0.134, 0.006, -0.069, 0.134, 0.3, 0.069, dark(), bev=0, part='')); l = P.box(-0.142, 0, -0.077, 0.142, 0.014, 0.077, g, bev=0.004); P.xform(l, rot=(0, 0, 1.9), loc=(-0.15, 0.18, 0)); o.append(l); P.xform(o, rot=(t, 0, 0)); P.xform(o, rot=(0, r, 0)); P.xform(o, loc=(x, 0.0 if not t else 0.075, z))
    for i in range(46): t, q = R.uniform(0, 6.28), abs(R.gauss(0, 0.17)); x, z, r = 0.05 + q * math.cos(t) * 1.4, 0.05 + q * math.sin(t), R.uniform(0, 6.28); P.cyl((x, 0.006, z), (x + 0.042 * math.cos(r), 0.006, z + 0.042 * math.sin(r)), 0.0055, br, seg=6)


@prop
def bedroll():
    """Made-up bed of cardboard, blankets and a rolled coat for a pillow (0.75 x 0.25 x 1.90, head -z)."""
    P = K.prop('bedroll', tile=352, lods=(0.4, 0.14), seed=20); c = mat('rm_cd', None, base=(0.30, 0.205, 0.115), rough=0.9, noisec=0.16, grime=0.6); b = mat('rm_bk', 'rough_linen', 0.4, base=(0.105, 0.115, 0.10), rough=0.95, bump=0.020, bumpsc=8, grime=0.6); b2 = mat('rm_bk2', 'rough_linen', 0.4, base=(0.20, 0.10, 0.075), rough=0.95, bump=0.018, bumpsc=9, grime=0.6)
    P.box(-0.40, 0, -0.95, 0.36, 0.010, 0.10, c, bev=0.002); o = P.box(-0.36, 0.010, -0.05, 0.40, 0.020, 0.95, c, bev=0.002); P.xform(o, rot=(0, 0.04, 0)); P.box(-0.33, 0.015, -0.90, 0.33, 0.075, 0.90, b, bev=0.030, seg=4)
    o = P.box(-0.36, 0.05, -0.15, 0.34, 0.125, 0.88, b2, bev=0.035, seg=4); P.xform(o, rot=(0, 0.10, 0)); o = P.box(-0.34, 0.09, -0.24, 0.20, 0.165, 0.12, b2, bev=0.035, seg=4); P.xform(o, rot=(0, 0.35, 0.05)); P.tube([(-0.24, 0.135, -0.74), (0.02, 0.15, -0.77), (0.25, 0.13, -0.72)], 0.075, b, seg=14, bend=0.06)


@prop
def pumpset():
    """Pipework for a pump room wall: two risers with flanges, valves, a header, brackets (2.4 x 2.2 x 0.30)."""
    P = K.prop('pumpset', tile=448, lods=(0.4, 0.14), seed=21); g = steel('pumpg', (0.10, 0.20, 0.24), rust=0.35, streak=0.35, wear=0.6); r = steel('pumpr', (0.40, 0.045, 0.03)); k = dark(); a = alu(); z = 0.18
    P.cyl((-1.2, 1.85, z), (1.2, 1.85, z), 0.085, g, seg=20)
    for x in (-0.65, 0.65):
        P.cyl((x, 0.0, z), (x, 1.80, z), 0.065, g, seg=18); [P.lathe([(0.065, -0.014), (0.112, -0.014), (0.112, 0.014), (0.065, 0.014)], (x, y, z), 'y', g, seg=20) for y in (0.12, 0.72, 1.10, 1.66)]; P.box(x - 0.075, 0.80, z - 0.075, x + 0.075, 1.02, z + 0.075, g, bev=0.025, seg=3); P.cyl((x, 0.91, z + 0.07), (x, 0.91, z + 0.17), 0.012, a, seg=8); P.tube([(x + 0.10 * math.cos(t * PI / 8), 0.91 + 0.10 * math.sin(t * PI / 8), z + 0.165) for t in range(16)], 0.009, r, seg=8, closed=True); [P.tube([(x, 0.91, z + 0.165), (x + 0.10 * math.cos(t), 0.91 + 0.10 * math.sin(t), z + 0.165)], 0.006, r, seg=6) for t in (0.3, 2.4, 4.5)]
        P.lathe([(0, 0), (0.05, 0), (0.05, 0.022), (0, 0.022)], (x + 0.0, 1.34, z + 0.085), 'z', a, seg=18); P.lathe([(0, 0), (0.042, 0), (0, 0.001)], (x, 1.34, z + 0.108), 'z', mat('rm_dl', None, base=(0.50, 0.49, 0.44), rough=0.15, grime=0.4), seg=18); P.cyl((x, 1.34, z), (x, 1.34, z + 0.085), 0.010, a, seg=8)
    for x in (-1.0, 0, 1.0): P.box(x - 0.025, 1.72, 0, x + 0.025, 1.98, 0.012, k, bev=0.002); P.box(x - 0.02, 1.745, 0, x + 0.02, 1.765, 0.24, k, bev=0.002)
    w_ = mat('rm_wh', None, base=(0.55, 0.55, 0.51), rough=0.5, grime=0.5); o = P.box(-0.16, 1.835, z + 0.0835, 0.10, 1.865, z + 0.0875, w_, bev=0); [P.xform(q := P.box(0, -0.012, 0, 0.09, 0.012, 0.004, w_, bev=0), rot=(0, 0, s * 2.45)) or P.xform(q, loc=(0.13, 1.85, z + 0.0835)) for s in (-1, 1)]


if __name__ == '__main__': K.run(SET, ARGS)
