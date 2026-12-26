"""The tavern of the old town (酒処 かすみ): back bar with bottles and sink, paper menus, blackboard, paper lanterns, what stands on the counter, a table with the chairs put up, greasy hood, beer crates
-> public/models/props/tavern.glb.
    blender -b --factory-startup --python tools/blender/props_tavern.py -- [preview] [name…|all]
Three space: y up, front +z, y = 0 on the floor (hanging things: y = 0 at the top). Wall pieces: back at z = 0. Lettering: decals.py tv_* (invented). Bottles, dishes and chairs are baked once and set out in rows."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('tavern', size=1536)
F, B, U = (0, 0, 1), (0, 0, -1), (0, 1, 0)
SET = {}


def prop(fn): SET[fn.__name__] = fn; return fn


def wood(n, c, **k): return mat('tv_' + n, None, base=c, **{**dict(rough=0.55, rvar=0.25, grime=0.75, noisec=0.32, wear=0.5, wearc=(0.30, 0.20, 0.11), wearm=0, edge=0.004, bump=0.0007, bumpsc=50, streak=0.25), **k})
def inox(**k): return mat('tv_inox' + str(len(k)), None, base=(0.40, 0.405, 0.40), **{**dict(metal=0.85, rough=0.30, rvar=0.3, grime=0.6, streak=0.45, noisec=0.09), **k})
def dark(): return mat('tv_dark', None, base=(0.028, 0.028, 0.029), rough=0.55, grime=0.5)
def glass(i): return mat('tv_g%d' % i, None, base=((0.022, 0.052, 0.024), (0.052, 0.026, 0.010), (0.085, 0.125, 0.130), (0.015, 0.018, 0.026))[i], rough=0.13, rvar=0.25, grime=0.5, noisec=0.05, aod=0.05)
def cream(n='cer', c=(0.46, 0.44, 0.38)): return mat('tv_' + n, None, base=c, rough=0.28, rvar=0.2, grime=0.55, noisec=0.08)


def bottle(P, r, h, i, x=0.0, z=0.0, lab=True):
    g = glass(i); P.lathe([(0, 0), (r * 0.96, 0.0), (r, 0.006), (r, h * 0.57), (r * 0.90, h * 0.64), (r * 0.42, h * 0.78), (r * 0.31, h * 0.84), (r * 0.30, h * 0.94), (r * 0.37, h * 0.945), (r * 0.37, h * 0.965)], (x, 0, z), 'y', g, seg=18, cap=False)
    P.lathe([(r * 0.40, h * 0.945), (r * 0.40, h), (0, h)], (x, 0, z), 'y', mat('tv_cap%d' % (i % 2), None, base=((0.42, 0.33, 0.12), (0.36, 0.04, 0.03))[i % 2], metal=0.5, rough=0.35, grime=0.4), seg=14, cap=False)
    if lab: m = mat('tv_l%d' % i, None, base=(0.42, 0.40, 0.34), rough=0.85, grime=0.5, noisec=0.1, decals=[dict(img=decal('tv_lb%d' % i), at=(x, h * 0.31, z + r), n=F, w=r * 1.75, h=h * 0.36, a=1, worn=0.04, ncos=0.1)]); P.lathe([(r * 1.012, h * 0.12), (r * 1.012, h * 0.50)], (x, 0, z), 'y', m, seg=18, cap=False)


def chair(P):
    """Plain bar chair of bent wood, 0.80 high."""
    w = wood('ch', (0.120, 0.058, 0.026)); red = mat('tv_seat', None, base=(0.17, 0.028, 0.022), rough=0.42, grime=0.6, wear=0.6, wearc=(0.20, 0.13, 0.08), wearm=0, noisec=0.15)
    P.box(-0.19, 0.42, -0.19, 0.19, 0.445, 0.19, w, bev=0.006); P.box(-0.175, 0.445, -0.175, 0.175, 0.485, 0.175, red, bev=0.016, seg=3)
    for x in (-0.165, 0.165):
        P.tube([(x, 0.0, 0.175), (x, 0.42, 0.165)], 0.015, w, seg=8); P.tube([(x, 0.0, -0.20), (x, 0.42, -0.170), (x * 0.97, 0.80, -0.215)], 0.015, w, seg=8, bend=0.05); P.tube([(x, 0.20, 0.17), (x, 0.20, -0.185)], 0.009, w, seg=6)
    P.box(-0.175, 0.69, -0.222, 0.175, 0.795, -0.198, w, bev=0.008); P.box(-0.165, 0.56, -0.206, 0.165, 0.60, -0.190, w, bev=0.005); P.tube([(-0.165, 0.24, 0.17), (0.165, 0.24, 0.17)], 0.009, w, seg=6)


# ---------------------------------------------------------------- behind the counter
@prop
def backbar():
    """Work top with a sunk basin, doors below, three boards of bottles, glasses and dishes above (2.60 x 2.02 x 0.50), back at -z. bottles_a: a loose handful for other shelves (0.70 x 0.40 x 0.12)."""
    P = K.prop('backbar', tile=960, lods=(0.4, 0.13), seed=1); R = random.Random(11); w = wood('bb', (0.105, 0.052, 0.024)); d = dark(); s = inox()
    P.cur = 'low'; P.box(-1.28, 0.08, -0.25, 1.28, 0.80, 0.20, w, bev=0.004); P.box(-1.26, 0, -0.24, 1.26, 0.08, 0.15, d, bev=0.002)
    for i in range(4):
        x = -1.26 + i * 0.63; P.box(x + 0.01, 0.10, 0.20, x + 0.62, 0.785, 0.218, w, bev=0.004); P.box(x + 0.06, 0.15, 0.216, x + 0.57, 0.735, 0.224, wood('bb2', (0.080, 0.040, 0.020)), bev=0.003); P.tube([(x + (0.55 if i % 2 == 0 else 0.08), 0.52, 0.224), (x + (0.55 if i % 2 == 0 else 0.08), 0.52, 0.245), (x + (0.55 if i % 2 == 0 else 0.08), 0.64, 0.245), (x + (0.55 if i % 2 == 0 else 0.08), 0.64, 0.224)], 0.005, s, seg=6)
    top = P.box(-1.30, 0.80, -0.25, 1.30, 0.84, 0.25, s, bev=0.006); P.cut(top, P.box(-1.02, 0.70, -0.17, -0.42, 0.95, 0.17, s, bev=0, part=''))
    P.box(-1.03, 0.80, -0.18, -1.015, 0.836, 0.18, s, bev=0.001); P.box(-0.425, 0.80, -0.18, -0.41, 0.836, 0.18, s, bev=0.001); P.box(-1.02, 0.801, -0.18, -0.42, 0.806, 0.18, d, bev=0)
    P.tube([(-0.72, 0.84, -0.21), (-0.72, 1.12, -0.21), (-0.72, 1.14, -0.05), (-0.72, 1.07, -0.03)], 0.011, s, seg=10, bend=0.05); [P.lathe([(0, 0), (0.022, 0), (0.026, 0.02), (0.010, 0.05), (0, 0.05)], (x, 0.84, -0.21), 'y', s, seg=12) for x in (-0.82, -0.62)]
    P.box(-1.30, 0.84, -0.25, 1.30, 0.98, -0.238, s, bev=0.002)
    P.box(-1.30, 0.98, -0.25, 1.30, 2.02, -0.232, wood('bb3', (0.070, 0.036, 0.018)), bev=0.002)
    for y in (1.24, 1.66): P.box(-1.28, y, -0.235, 1.28, y + 0.030, 0.0, w, bev=0.005)
    P.box(-1.30, 1.99, -0.25, 1.30, 2.02, 0.02, w, bev=0.006); [P.box(x - 0.014, 1.20, -0.235, x + 0.014, 2.0, 0.0, w, bev=0.004) for x in (-1.285, -0.43, 0.43, 1.285)]
    for x in (-0.86, 0.0, 0.86): P.box(x - 0.40, 1.225, -0.02, x + 0.40, 1.240, -0.008, w, bev=0.002)
    # towels, ladle rail, cutting board
    P.tube([(-0.32, 1.15, -0.20), (1.20, 1.15, -0.20)], 0.006, s, seg=6); tw = mat('tv_tow', None, base=(0.40, 0.385, 0.33), rough=0.95, grime=0.85, noisec=0.15)
    P.grid(lambda u, v: (-0.10 + 0.24 * u, 1.155 - 0.30 * v - 0.02 * math.sin(u * 4), -0.190 + 0.010 * math.sin(u * 13) * (0.3 + v)), 14, 8, tw, thick=0.004, sharp=80)
    for i, x in enumerate((0.42, 0.55, 0.68, 0.84)): P.tube([(x, 1.145, -0.190), (x, 0.93 + 0.02 * (i % 2), -0.185)], 0.004, s, seg=5); P.lathe([(0, 0), (0.030, 0.004), (0.042, 0.022), (0.039, 0.022), (0.028, 0.008), (0, 0.004)], (x, 0.905 + 0.02 * (i % 2), -0.180), 'y', s, seg=14)
    P.box(1.02, 0.845, -0.20, 1.20, 1.10, -0.180, wood('cb', (0.33, 0.24, 0.14)), bev=0.006, rot=(-0.10, 0, 0))
    for i in range(4):
        P.cur = 'b%d' % i; bottle(P, 0.052, 0.395, i)
    P.cur = 'sm'; bottle(P, 0.038, 0.285, 1, lab=False)
    P.cur = 'mug'; gl = mat('tv_mg', None, base=(0.19, 0.215, 0.215), rough=0.10, grime=0.55, noisec=0.05); P.lathe([(0, 0), (0.040, 0), (0.043, 0.13), (0.039, 0.13), (0.036, 0.012), (0, 0.012)], (0, 0, 0), 'y', gl, seg=16, cap=False); P.tube([(0.042, 0.105, 0), (0.078, 0.100, 0), (0.078, 0.035, 0), (0.041, 0.030, 0)], 0.007, gl, seg=6, bend=0.02)
    P.cur = 'tok'; c = cream(); P.lathe([(0, 0), (0.034, 0), (0.041, 0.03), (0.040, 0.085), (0.020, 0.12), (0.015, 0.135), (0.024, 0.155), (0.018, 0.153), (0.010, 0.13), (0, 0.13)], (0, 0, 0), 'y', c, seg=18, cap=False)
    P.cur = 'dish'; c2 = cream('blu', (0.14, 0.18, 0.25)); [P.lathe([(0, 0.004), (0.035, 0.0), (0.040, 0.006), (0.085, 0.024), (0.086, 0.028), (0.040, 0.011), (0, 0.010)], (R.uniform(-0.003, 0.003), 0.012 * i, R.uniform(-0.003, 0.003)), 'y', c if i % 3 else c2, seg=22, cap=False) for i in range(8)]
    P.cur = 'bowl'; [P.lathe([(0, 0.0), (0.028, 0.0), (0.030, 0.010), (0.058, 0.055), (0.060, 0.062), (0.056, 0.060), (0.027, 0.016), (0, 0.014)], (0, 0.020 * i, 0), 'y', cream('bwl', (0.050, 0.030, 0.022)) if i % 2 else c, seg=20, cap=False) for i in range(4)]
    P.use('backbar', 'low'); i = 0
    for y in (1.27, 1.69):                              # bottles shoulder to shoulder, a gap where one was taken
        x = -1.215
        while x < 1.23:
            if min(abs(x + 0.43), abs(x - 0.43)) < 0.07: x += 0.035; continue
            if y > 1.5 or x < 0.36:
                if R.random() < 0.93: P.use('backbar', 'b%d' % ((i // 3 + (1 if R.random() < 0.18 else 0)) % 4), loc=(x, y, -0.10 + R.uniform(-0.012, 0.012)), rot=(0, R.uniform(-0.5, 0.5), 0), scale=(0.80,) * 3 if y > 1.5 else (0.97,) * 3)
                x += R.uniform(0.112, 0.126) * (0.86 if y > 1.5 else 1)
            else: x += 0.12
            i += 1
    for k in range(7): P.use('backbar', 'mug', loc=(0.52 + k * 0.105, 1.27, -0.06), rot=(0, 0.9 + R.uniform(-0.4, 0.4), 0)); P.use('backbar', 'mug', loc=(0.55 + k * 0.105, 1.27, -0.165), rot=(0, 2.1, 0))
    for k, x in enumerate((-0.28, -0.10, 0.12, 0.33)): P.use('backbar', 'dish' if k % 2 == 0 else 'bowl', loc=(x, 0.84, 0.02 + 0.05 * (k % 3)))
    for k in range(5): P.use('backbar', 'tok', loc=(0.50 + k * 0.095, 0.84, -0.04 + 0.03 * (k % 2)), rot=(0, k, 0))
    P.use('backbar', 'sm', loc=(-1.20, 0.84, -0.12)); P.use('backbar', 'sm', loc=(-1.12, 0.84, -0.16)); P.use('backbar', 'sm', loc=(0.98, 0.84, 0.05))
    x = -0.30
    for k in range(6): P.use('bottles_a', ('b0', 'b0', 'sm', 'b3', 'b1', 'b2')[k], loc=(x, 0, R.uniform(-0.01, 0.01)), rot=(0, R.uniform(-0.6, 0.6), 0)); x += 0.120


@prop
def hood():
    """Extractor hood over the grill, black with fat; y = 0 at the ceiling (1.50 x 1.10 x 0.72), lower edge at -1.10."""
    P = K.prop('hood', tile=384, lods=(0.4, 0.14), seed=2); s = mat('tv_hood', None, base=(0.24, 0.235, 0.22), metal=0.7, rough=0.38, rvar=0.35, grime=1.0, grimec=(0.030, 0.018, 0.009), streak=1.0, streakc=(0.045, 0.024, 0.010), rust=0.25, rustsc=8, noisec=0.2, aod=0.25); d = dark()
    P.grid(lambda u, v: _hood(u, v), 32, 10, s, sharp=30, thick=0.006)
    for z in (-0.35, 0.35): P.box(-0.75, -1.10, z - 0.010, 0.75, -0.985, z + 0.010, s, bev=0.002)
    for x in (-0.74, 0.74): P.box(x - 0.010, -1.10, -0.35, x + 0.010, -0.985, 0.35, s, bev=0.002)
    P.box(-0.23, -0.62, -0.18, 0.23, 0.0, 0.18, s, bev=0.004); [P.box(-0.25, y, -0.20, 0.25, y + 0.03, 0.20, s, bev=0.003) for y in (-0.33, -0.03)]
    for i in range(3): x = -0.48 + i * 0.48; P.box(x - 0.22, -1.015, -0.30, x + 0.22, -1.000, 0.30, d, bev=0.002); [P.box(x - 0.21, -1.026, -0.29 + j * 0.052, x + 0.21, -1.012, -0.262 + j * 0.052, s, bev=0.002) for j in range(11)]
    [P.tube([(x, -1.0, z), (x, 0.0, z)], 0.006, d, seg=5) for x in (-0.70, 0.70) for z in (-0.30, 0.30)]


def _hood(u, v):
    a = (u * 4) % 4; k = int(min(3, a)); t = a - k; c = [(-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1)]; x = c[k][0] + (c[k + 1][0] - c[k][0]) * t; z = c[k][1] + (c[k + 1][1] - c[k][1]) * t
    return (x * (0.75 + (0.23 - 0.75) * v), -0.985 + 0.375 * v, z * (0.35 + (0.18 - 0.35) * v))


# ---------------------------------------------------------------- walls, ceiling
@prop
def tanzaku():
    """Eleven handwritten menu strips on a batten (2.02 x 0.48 x 0.02), y = 0 at the lower edge; the seventh hangs by one pin."""
    P = K.prop('tanzaku', tile=512, lods=(0.5,), seed=3); R = random.Random(4); w = wood('tz', (0.090, 0.046, 0.022)); P.box(-1.01, 0.44, 0, 1.01, 0.475, 0.016, w, bev=0.003)
    for i in range(11):
        x = -0.90 + i * 0.18; c = ((0.52, 0.47, 0.34), (0.50, 0.43, 0.29), (0.54, 0.50, 0.39))[R.randrange(3)]
        m = mat('tv_tz%d' % i, None, base=c, rough=0.95, grime=0.75, grimec=(0.17, 0.105, 0.045), noisec=0.12, aod=0.05, decals=[dict(img=decal('tv_menu'), at=(0, 0.21, 0.003), n=F, w=1.98, h=0.42, a=0.95, worn=0.02)])
        P.xform([P.grid(lambda u, v, x=x, i=i: (x - 0.075 + 0.15 * u, 0.43 * (1 - v), 0.003 + 0.016 * v * v * (0.4 + 0.6 * math.sin(i * 1.7) ** 2) + 0.003 * math.sin(u * 5 + i)), 5, 10, m, thick=0.0006, sharp=80)], rot=(0, 0, -0.30 if i == 6 else R.uniform(-0.012, 0.012)), pivot=(x - 0.06, 0.43, 0))
        P.lathe([(0, 0.004), (0.006, 0.003), (0.006, 0)], (x - (0.06 if i == 6 else 0), 0.425, 0.008), 'z', dark(), seg=8)


@prop
def osusume():
    """Blackboard with the dishes of the last evening (0.62 x 0.88 x 0.03), y = 0 at the lower edge."""
    P = K.prop('osusume', tile=320, lods=(0.5,), seed=4); w = wood('os', (0.150, 0.085, 0.042)); P.box(-0.28, 0.03, 0.002, 0.28, 0.85, 0.014, mat('tv_board', None, base=(0.018, 0.026, 0.021), rough=0.85, grime=0.35, noisec=0.35, aod=0.03, decals=[dict(img=decal('tv_osusume'), at=(0, 0.44, 0.014), n=F, w=0.55, h=0.79, a=0.92, worn=0.06, rough=0.95)]), bev=0)
    [P.box(*a, w, bev=0.004) for a in ((-0.31, 0, 0, 0.31, 0.035, 0.028), (-0.31, 0.845, 0, 0.31, 0.88, 0.028), (-0.31, 0.03, 0, -0.275, 0.85, 0.028), (0.275, 0.03, 0, 0.31, 0.85, 0.028))]


@prop
def chochin():
    """Paper lanterns on their cords, y = 0 at the hook, body from -0.62 to -0.16: 酒 / おでん (0.32 x 0.70 x 0.32). chochin_b: torn open."""
    P = K.prop('chochin', tile=448, lods=(0.4, 0.14), seed=5); d = dark()
    for part, img, w, h, c in (('a', 'tv_sake', 0.20, 0.28, (0.40, 0.030, 0.018)), ('b', 'tv_oden', 0.14, 0.30, (0.36, 0.034, 0.020))):
        P.cur = part; n = 13
        m = mat('tv_pap' + part, None, base=c, rough=0.75, grime=0.8, grimec=(0.075, 0.018, 0.010), noisec=0.22, streak=0.5, wear=0.35, wearc=(0.50, 0.30, 0.20), wearm=0, edge=0.003, decals=[dict(img=decal(img), at=(0, -0.39, s * 0.155), n=(0, 0, s), w=w, h=h, a=0.95, worn=0.05, ncos=0.15) for s in (1, -1)])
        def body(u, v, part=part):
            a = u * 2 * PI; e = 2 * v - 1; r = 0.155 * (1 - abs(e) ** 2.6 * 0.42) + 0.0045 * abs(math.sin(v * n * PI)); sag = 0.0
            if part == 'b': k = math.exp(-((a - 1.0) / 0.55) ** 2) * math.exp(-((v - 0.62) / 0.16) ** 2); r *= 1 - 0.55 * k; sag = 0.03 * k
            return (r * math.sin(a), -0.17 - 0.44 * v - sag, r * math.cos(a))
        P.grid(body, 30, n * 4, m, sharp=70)
        for y in (-0.165, -0.625): P.lathe([(0.070, -0.012), (0.094, -0.012), (0.094, 0.016), (0.080, 0.022), (0.070, 0.016)], (0, y, 0), 'y', d, seg=24, cap=False)
        P.tube([(-0.09, -0.155, 0), (-0.05, -0.09, 0), (0, -0.075, 0), (0.05, -0.09, 0), (0.09, -0.155, 0)], 0.003, d, seg=5); P.tube([(0, -0.075, 0), (0, 0, 0)], 0.0035, d, seg=5); P.lathe([(0, 0), (0.012, 0), (0.012, -0.006), (0, -0.010)], (0, 0, 0), 'y', d, seg=8)
        P.use('chochin' if part == 'a' else 'chochin_b', part)


# ---------------------------------------------------------------- counter and tables
@prop
def counterset():
    """What stands at every place: chopstick jar, soy and spice, ash tray, menu card, small dishes. counterset_a (0.55 x 0.24 x 0.24), counterset_b (0.46 x 0.24 x 0.26: an unfinished meal), dishes (0.36 x 0.12 x 0.20)."""
    P = K.prop('counterset', tile=448, lods=(0.4, 0.14), seed=6); R = random.Random(6); c = cream(); br = cream('brn', (0.060, 0.030, 0.018)); d = dark(); st = mat('tv_hashi', None, base=(0.42, 0.31, 0.17), rough=0.8, grime=0.4); red = mat('tv_red', None, base=(0.32, 0.035, 0.022), rough=0.35, grime=0.5)
    P.cur = 'jar'; P.lathe([(0, 0), (0.036, 0), (0.040, 0.008), (0.040, 0.115), (0.036, 0.118), (0.034, 0.02), (0, 0.02)], (0, 0, 0), 'y', br, seg=20, cap=False); [P.tube([(0.024 * math.cos(i * 2.4) * (i / 17) ** 0.5, 0.02, 0.024 * math.sin(i * 2.4) * (i / 17) ** 0.5), (0.034 * math.cos(i * 2.4 + 0.3) * (i / 17) ** 0.5, 0.205 + R.uniform(0, 0.018), 0.034 * math.sin(i * 2.4 + 0.3) * (i / 17) ** 0.5)], 0.0032, st, seg=5) for i in range(18)]
    P.cur = 'soy'; g = mat('tv_soy', None, base=(0.030, 0.012, 0.006), rough=0.10, grime=0.4); P.lathe([(0, 0), (0.026, 0), (0.030, 0.01), (0.028, 0.06), (0.018, 0.085), (0.018, 0.092)], (0, 0, 0), 'y', g, seg=16, cap=False); P.lathe([(0.022, 0.088), (0.022, 0.102), (0.008, 0.114), (0, 0.116)], (0, 0, 0), 'y', red, seg=14, cap=False); P.tube([(0.018, 0.098, 0), (0.036, 0.106, 0)], 0.004, red, seg=6)
    P.cur = 'shi'; P.lathe([(0, 0), (0.017, 0), (0.018, 0.06), (0.014, 0.066), (0.014, 0.080), (0, 0.082)], (0, 0, 0), 'y', red, seg=14)
    P.cur = 'ash'; P.lathe([(0, 0.0), (0.046, 0.0), (0.054, 0.024), (0.048, 0.026), (0.040, 0.008), (0, 0.008)], (0, 0, 0), 'y', mat('tv_ash', None, base=(0.10, 0.12, 0.125), rough=0.15, grime=0.7), seg=20, cap=False); [P.tube([(0.02 * math.cos(a), 0.011, 0.02 * math.sin(a)), (0.036 * math.cos(a + 0.5), 0.016, 0.036 * math.sin(a + 0.5))], 0.004, c, seg=6) for a in (0.4, 1.9, 3.3, 5.0)]
    P.cur = 'card'; m = mat('tv_card', None, base=(0.030, 0.028, 0.050), rough=0.4, grime=0.5); [P.box(-0.075, 0, -0.0012, 0.075, 0.20, 0.0012, m, bev=0, rot=(q * 0.17, 0, 0), pivot=(0, 0.20, 0)) for q in (-1, 1)]
    P.cur = 'plate'; P.lathe([(0, 0.004), (0.045, 0.0), (0.050, 0.006), (0.095, 0.020), (0.096, 0.024), (0.048, 0.011), (0, 0.010)], (0, 0, 0), 'y', c, seg=24, cap=False); [P.tube([(-0.05 + i * 0.012, 0.016, -0.05), (-0.02 + i * 0.016, 0.026, 0.09)], 0.0018, st, seg=4) for i in range(4)]
    P.cur = 'cup'; P.lathe([(0, 0), (0.030, 0), (0.036, 0.085), (0.033, 0.085), (0.028, 0.012), (0, 0.012)], (0, 0, 0), 'y', mat('tv_gl', None, base=(0.17, 0.20, 0.20), rough=0.08, grime=0.6), seg=18, cap=False)
    P.cur = 'tok'; P.lathe([(0, 0), (0.030, 0), (0.037, 0.028), (0.036, 0.080), (0.018, 0.112), (0.014, 0.126), (0.022, 0.145), (0.016, 0.143), (0.009, 0.12), (0, 0.12)], (0, 0, 0), 'y', c, seg=18, cap=False)
    P.cur = 'ocho'; P.lathe([(0, 0), (0.014, 0), (0.026, 0.036), (0.024, 0.036), (0.012, 0.006), (0, 0.006)], (0, 0, 0), 'y', c, seg=14, cap=False)
    P.cur = 'stk'; [P.lathe([(0, 0.004), (0.035, 0.0), (0.040, 0.006), (0.070, 0.020), (0.071, 0.024), (0.040, 0.011), (0, 0.010)], (R.uniform(-0.004, 0.004), 0.011 * i, R.uniform(-0.004, 0.004)), 'y', c if i % 2 else br, seg=20, cap=False) for i in range(6)]
    for s, x, z, a in (('jar', -0.22, -0.05, 0), ('soy', -0.13, -0.06, 0.6), ('shi', -0.075, -0.07, 0), ('ash', 0.02, -0.02, 0.8), ('card', 0.18, -0.03, 0.25)): P.use('counterset_a', s, loc=(x, 0, z), rot=(0, a, 0))
    for s, x, z, a in (('plate', -0.10, 0.02, 0.4), ('cup', 0.06, -0.06, 0), ('tok', 0.13, 0.0, 0), ('ocho', 0.17, 0.07, 0), ('ocho', 0.01, 0.09, 0), ('soy', -0.21, -0.08, 2.0)): P.use('counterset_b', s, loc=(x, 0, z), rot=(0, a, 0))
    for s, x, z, a in (('stk', -0.10, 0, 0), ('stk', 0.06, 0.02, 1), ('cup', 0.155, -0.02, 0)): P.use('dishes', s, loc=(x, 0, z), rot=(0, a, 0))


@prop
def tableup():
    """Closed for the night: a table with its four chairs upside down on it (1.20 x 1.22 x 0.80); barchair: one chair the right way up (0.40 x 0.80 x 0.42)."""
    P = K.prop('tableup', tile=512, lods=(0.4, 0.13), seed=7); w = wood('tb', (0.145, 0.075, 0.034), ground=0.4)
    P.cur = 'table'; P.box(-0.60, 0.69, -0.40, 0.60, 0.725, 0.40, w, bev=0.008); [P.box(-0.54, 0.62, z - 0.012, 0.54, 0.69, z + 0.012, w, bev=0.003) for z in (-0.33, 0.33)]; [P.box(x - 0.012, 0.62, -0.33, x + 0.012, 0.69, 0.33, w, bev=0.003) for x in (-0.54, 0.54)]; [P.box(x - 0.028, 0, z - 0.028, x + 0.028, 0.69, z + 0.028, w, bev=0.005) for x in (-0.53, 0.53) for z in (-0.32, 0.32)]
    P.cur = 'chair'; chair(P)
    P.use('barchair', 'chair'); P.use('tableup', 'table')      # seat down on the table top, back over the edge
    for x, z, a in ((-0.31, -0.175, PI), (0.29, -0.185, PI + 0.07), (-0.29, 0.185, 0.05), (0.31, 0.175, -0.04)): P.use('tableup', 'chair', loc=(x, 0.725 + 0.485, z), rot=(PI, a, 0))


@prop
def beercase():
    """Yellow crate with twenty bottles (0.46 x 0.31 x 0.36); beercase_e: empty."""
    P = K.prop('beercase', tile=384, lods=(0.4, 0.14), seed=8); y = mat('tv_case', None, base=(0.40, 0.235, 0.020), rough=0.5, rvar=0.2, grime=0.75, noisec=0.12, wear=0.5, wearc=(0.50, 0.36, 0.12), wearm=0, streak=0.3, decals=[dict(img=decal('tv_beer'), at=(0, 0.155, s * 0.18), n=(0, 0, s), w=0.36, h=0.103, a=0.95, worn=0.12) for s in (1, -1)])
    P.cur = 'case'; P.box(-0.225, 0, -0.175, 0.225, 0.012, 0.175, y, bev=0.002)
    for z in (-0.175, 0.175): P.box(-0.23, 0.0, z - 0.006, 0.23, 0.225, z + 0.006, y, bev=0.003); P.box(-0.235, 0.205, z - 0.011, 0.235, 0.235, z + 0.011, y, bev=0.004)
    for x in (-0.225, 0.225): P.box(x - 0.006, 0, -0.175, x + 0.006, 0.12, 0.175, y, bev=0.003); P.box(x - 0.006, 0.18, -0.175, x + 0.006, 0.225, 0.175, y, bev=0.003); P.box(x - 0.011, 0.205, -0.18, x + 0.011, 0.235, 0.18, y, bev=0.004); [P.box(x - 0.006, 0.12, q - 0.03, x + 0.006, 0.18, q + 0.03, y, bev=0.002) for q in (-0.145, 0.145)]
    [P.box(-0.225 + i * 0.09 - 0.002, 0.01, -0.17, -0.225 + i * 0.09 + 0.002, 0.15, 0.17, y, bev=0) for i in range(1, 5)]; [P.box(-0.22, 0.01, -0.175 + i * 0.0875 - 0.002, 0.22, 0.15, -0.175 + i * 0.0875 + 0.002, y, bev=0) for i in range(1, 4)]
    P.cur = 'bt'; bottle(P, 0.036, 0.29, 1, lab=False); R = random.Random(3)
    P.use('beercase', 'case'); P.use('beercase_e', 'case')
    for i in range(5):
        for j in range(4):
            if R.random() < 0.88: P.use('beercase', 'bt', loc=(-0.18 + i * 0.09, 0.012, -0.131 + j * 0.0875))


if __name__ == '__main__': K.run(SET, ARGS)
