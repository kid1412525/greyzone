"""Things only one trade has: transfer pump, fallen floor, unit cooler, strip curtain, frozen tuna, fish band saw, platform scale, key rack and reception desk set, yakitori grill,
sake shelf, book boxes, berth board, chart table set, protective suits -> public/models/props/trade.glb.
    blender -b --factory-startup --python tools/blender/props_trade.py -- [preview] [name…|all]
Three space: y up, front +z, y = 0 on the floor (hanging things: y = 0 at the top). Flat paint and computed dirt only, no photos."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('trade', size=2048)
F, B, U = (0, 0, 1), (0, 0, -1), (0, 1, 0)
SET = {}


def prop(fn): SET[fn.__name__] = fn; return fn


def steel(n, c, **k): return mat('td_' + n, None, base=c, **{**dict(rough=0.46, rvar=0.2, wear=0.55, wearc=(0.24, 0.21, 0.18), wearm=0.4, wearr=0.6, edge=0.005, grime=0.6, aod=0.12, streak=0.35, rust=0.3, rustsc=7, noisec=0.12), **k})
def galv(): return mat('td_galv', None, base=(0.36, 0.37, 0.37), metal=0.75, rough=0.42, rvar=0.25, grime=0.5, rust=0.2, rustsc=9, streak=0.25)
def inox(): return mat('td_inox', None, base=(0.42, 0.43, 0.43), metal=0.85, rough=0.30, rvar=0.25, grime=0.45, streak=0.3, noisec=0.07)
def dark(): return mat('td_dark', None, base=(0.030, 0.031, 0.033), rough=0.6, grime=0.5, wear=0.4, wearc=(0.10, 0.10, 0.10), wearm=0)
def rub(): return mat('td_rub', None, base=(0.022, 0.022, 0.023), rough=0.85, grime=0.6)
def wood(n='w', c=(0.20, 0.135, 0.080), **k): return mat('td_' + n, None, base=c, **{**dict(rough=0.75, rvar=0.2, grime=0.6, noisec=0.30, wear=0.4, wearc=(0.30, 0.23, 0.15), wearm=0, bump=0.0008, bumpsc=45, ground=0.3, groundh=0.2), **k})
def conc(): return mat('td_conc', None, base=(0.25, 0.245, 0.23), rough=0.92, noisec=0.28, grime=0.6, bump=0.004, bumpsc=26, wear=0.5, wearc=(0.40, 0.385, 0.35), wearm=0, edge=0.02)
def paper(n='pp', c=(0.44, 0.415, 0.34)): return mat('td_' + n, None, base=c, rough=0.95, grime=0.65, noisec=0.18)
def bolts(P, pts, ax, r=0.011, h=0.012): m = galv(); [P.lathe([(r, 0), (r, h * 0.7), (r * 0.7, h), (0, h)], p, ax, m, seg=6) for p in pts]


# ---------------------------------------------------------------- fuel farm
@prop
def oilpump():
    """Transfer pump on its base frame: finned motor (-x), coupling guard, volute with suction flange (+x, 0.52 high) and delivery flange (up, 1.02) (2.0 x 1.02 x 0.78)."""
    P = K.prop('oilpump', tile=640, lods=(0.45, 0.14), seed=1); bl = steel('motor', (0.055, 0.135, 0.165)); gr = steel('vol', (0.105, 0.155, 0.135), rust=0.45); fr = steel('base', (0.085, 0.092, 0.095), ground=0.6, rust=0.45); g = galv(); d = dark(); yl = steel('guard', (0.42, 0.26, 0.025), rust=0.2)
    for z in (-0.27, 0.27): P.prism([(z - 0.035, 0), (z + 0.035, 0), (z + 0.035, 0.018), (z + 0.007, 0.018), (z + 0.007, 0.112), (z + 0.035, 0.112), (z + 0.035, 0.13), (z - 0.035, 0.13), (z - 0.035, 0.112), (z - 0.007, 0.112), (z - 0.007, 0.018), (z - 0.035, 0.018)], 'x', -0.98, 0.80, fr, bev=0.003)
    for x in (-0.95, -0.40, 0.18, 0.77): P.box(x - 0.03, 0.02, -0.27, x + 0.03, 0.11, 0.27, fr, bev=0.004)
    P.box(-0.92, 0.13, -0.24, -0.08, 0.15, 0.24, fr, bev=0.004)
    # motor
    y = 0.42; P.cyl((-0.86, y, 0), (-0.16, y, 0), 0.195, bl, seg=36)
    for i in range(30):
        a = i / 30 * 2 * PI
        if abs(math.sin(a) - 1) < 0.10 or math.sin(a) < -0.86: continue
        P.xform([P.box(-0.82, 0.185, -0.0045, -0.22, 0.235, 0.0045, bl, bev=0.0015)], loc=(0, y, 0), rot=(a, 0, 0))
    P.lathe([(0, -0.03), (0.16, -0.03), (0.225, 0.0), (0.235, 0.05), (0.235, 0.10), (0.20, 0.10)], (-0.95, y, 0), 'x', bl, seg=36); [P.lathe([(r, 0), (r + 0.012, 0), (r + 0.012, 0.012), (r, 0.012)], (-0.99, y, 0), 'x', d, seg=28, cap=False) for r in (0.05, 0.09, 0.13)]
    P.lathe([(0.20, 0), (0.24, 0), (0.24, 0.035), (0.13, 0.075), (0.06, 0.085), (0, 0.085)], (-0.17, y, 0), 'x', bl, seg=36)
    for x in (-0.72, -0.30): [P.box(x - 0.05, 0.15, s * 0.17 - 0.05, x + 0.05, 0.27, s * 0.17 + 0.05, bl, bev=0.012) for s in (-1, 1)]; bolts(P, [(x, 0.15, s * 0.235) for s in (-1, 1)], 'y')
    P.box(-0.62, 0.60, -0.10, -0.36, 0.74, 0.10, bl, bev=0.012); P.box(-0.63, 0.74, -0.11, -0.35, 0.755, 0.11, bl, bev=0.004); P.tube([(-0.50, 0.66, 0.10), (-0.50, 0.66, 0.20), (-0.50, 0.40, 0.30), (-0.50, 0.03, 0.33)], 0.014, d, seg=8, bend=0.06)
    P.box(-0.60, 0.40, 0.232, -0.44, 0.50, 0.236, g, bev=0.001)
    # coupling under its perforated guard
    P.cyl((-0.10, y, 0), (0.22, y, 0), 0.03, g, seg=14); P.cyl((-0.02, y, 0), (0.10, y, 0), 0.075, d, seg=20)
    P.grid(lambda u, v: (-0.08 + 0.26 * u, y - 0.26 + (0.26 + 0.14) * min(1, v * 4) if v < 0.25 else (y - 0.26 + 0.40 * min(1, (1 - v) * 4) if v > 0.75 else y + 0.14 * math.sin(PI * (v - 0.25) * 2) * 1.0), 0.15 * math.cos(PI * min(1, max(0, (v - 0.25) * 2)))), 3, 24, yl, sharp=60, thick=0.004)
    # bearing bracket, volute, flanges
    P.lathe([(0.055, 0), (0.09, 0.0), (0.09, 0.10), (0.075, 0.14), (0.075, 0.20), (0.16, 0.24), (0.20, 0.25), (0.20, 0.28)], (0.20, y, 0), 'x', gr, seg=28); P.box(0.27, 0.13, -0.09, 0.33, y - 0.07, 0.09, gr, bev=0.01); P.lathe([(0.02, 0), (0.02, 0.05), (0.012, 0.06), (0, 0.06)], (0.30, y + 0.085, 0), 'y', g, seg=10)
    n = 40
    def vol(u, v): a = u * 2 * PI - PI / 2; R0 = 0.175 + 0.075 * u; r = 0.070 + 0.022 * u; b = v * 2 * PI; rr = R0 + r * math.cos(b); return (0.55 + r * 0.95 * math.sin(b), y + rr * math.sin(a), rr * math.cos(a))
    P.grid(vol, n, 14, gr, sharp=70); P.cyl((0.485, y, 0), (0.62, y, 0), 0.185, gr, seg=32); P.lathe([(0.21, 0), (0.21, 0.02), (0.13, 0.05), (0.105, 0.10), (0.105, 0.17), (0.175, 0.17), (0.175, 0.20), (0.085, 0.20), (0.085, 0.10), (0, 0.10)], (0.60, y, 0), 'x', gr, seg=32)
    bolts(P, [(0.80, y + 0.143 * math.sin(i * PI / 4 + 0.39), 0.143 * math.cos(i * PI / 4 + 0.39)) for i in range(8)], 'x'); bolts(P, [(0.622, y + 0.165 * math.sin(i * PI / 5), 0.165 * math.cos(i * PI / 5)) for i in range(10)], 'x', 0.009)
    P.lathe([(0.075, 0), (0.075, 0.26), (0.145, 0.26), (0.145, 0.285), (0.06, 0.285), (0.06, 0.1), (0, 0.1)], (0.55, 0.735, 0.17), 'y', gr, seg=28); P.tube([(0.55, y + 0.10, 0.20), (0.55, y + 0.22, 0.19), (0.55, 0.78, 0.17)], 0.085, gr, seg=20, bend=0.08); bolts(P, [(0.55 + 0.118 * math.cos(i * PI / 4 + 0.39), 1.0205, 0.17 + 0.118 * math.sin(i * PI / 4 + 0.39)) for i in range(8)], 'y')
    P.box(0.46, 0.13, -0.16, 0.66, 0.20, 0.16, gr, bev=0.01); bolts(P, [(x, 0.20, z) for x in (0.49, 0.63) for z in (-0.13, 0.13)], 'y')
    P.cyl((0.70, y + 0.10, 0), (0.70, y + 0.22, 0), 0.008, g, seg=8); P.lathe([(0, 0), (0.05, 0), (0.054, 0.008), (0.054, 0.022), (0.047, 0.026), (0, 0.022)], (0.70, y + 0.26, -0.013), 'z', inox(), seg=20)      # gauge


@prop
def gatevalve():
    """Flanged gate valve for a 0.18 m pipe along x, axis at the origin, hand wheel up (0.36 x 0.62 x 0.30)."""
    P = K.prop('gatevalve', tile=320, lods=(0.45, 0.15), seed=2); s = steel('gv', (0.115, 0.165, 0.145), rust=0.5); r = steel('hw', (0.33, 0.035, 0.022), rust=0.3); g = galv()
    for q in (-1, 1): P.lathe([(0.10, 0.10), (0.10, 0.145), (0.155, 0.145), (0.155, 0.175), (0.09, 0.175)] if q > 0 else [(0.09, -0.175), (0.155, -0.175), (0.155, -0.145), (0.10, -0.145), (0.10, -0.10)], (0, 0, 0), 'x', s, seg=28, cap=False); bolts(P, [(0.125 * q, 0.13 * math.sin(i * PI / 4 + 0.39), 0.13 * math.cos(i * PI / 4 + 0.39)) for i in range(8)], 'x', 0.011, 0.02)
    P.lathe([(0.09, -0.14), (0.115, -0.09), (0.125, 0), (0.115, 0.09), (0.09, 0.14)], (0, 0, 0), 'x', s, seg=28); P.box(-0.055, 0, -0.12, 0.055, 0.21, 0.12, s, bev=0.03, seg=4); P.box(-0.085, 0.19, -0.15, 0.085, 0.215, 0.15, s, bev=0.012); P.box(-0.085, 0.218, -0.15, 0.085, 0.245, 0.15, s, bev=0.012); bolts(P, [(x, 0.245, z) for x in (-0.06, 0.06) for z in (-0.12, 0, 0.12)], 'y')
    P.lathe([(0.055, 0), (0.045, 0.06), (0.03, 0.10), (0.03, 0.13)], (0, 0.24, 0), 'y', s, seg=18); P.cyl((0, 0.30, 0), (0, 0.50, 0), 0.012, g, seg=10)
    P.tube([(0.13 * math.cos(i * PI / 12), 0.455, 0.13 * math.sin(i * PI / 12)) for i in range(24)], 0.013, r, seg=8, closed=True); [P.tube([(0, 0.45, 0), (0.13 * math.cos(a), 0.455, 0.13 * math.sin(a))], 0.010, r, seg=6) for a in [i * 2 * PI / 5 for i in range(5)]]; P.lathe([(0, 0.02), (0.026, 0.02), (0.026, -0.02), (0, -0.02)], (0, 0.452, 0), 'y', r, seg=14)


# ---------------------------------------------------------------- what came through the ceiling
@prop
def slabfall():
    """A bay of the floor above, come down in two pieces: one leans on the rubble, one lies broken; bars, floor covering, ceiling tiles and joists (3.0 x 1.35 x 2.7)."""
    P = K.prop('slabfall', tile=768, density=1.0, lods=(0.5, 0.16), seed=3); c = conc(); ln = mat('td_lino', None, base=(0.115, 0.155, 0.135), rough=0.6, grime=0.75, noisec=0.2, wear=0.5, wearc=(0.22, 0.24, 0.21), wearm=0, edge=0.01); rb = mat('td_rebar', None, base=(0.13, 0.062, 0.030), rough=0.85, noisec=0.3, metal=0.2, bump=0.002, bumpsc=90); tl = mat('td_ctile', None, base=(0.40, 0.385, 0.33), rough=0.95, grime=0.75, noisec=0.16, streak=0.3, bump=0.0016, bumpsc=140); g = galv(); R = random.Random(12)
    def edge(n, x0, z0, x1, z1, amp): return [(x0 + (x1 - x0) * i / n + R.uniform(-amp, amp) * (0 < i < n), z0 + (z1 - z0) * i / n + R.uniform(-amp, amp) * (0 < i < n)) for i in range(n)]
    def piece(w, d, amp, sd):
        pts = edge(7, -w / 2, -d / 2, w / 2, -d / 2, amp) + edge(6, w / 2, -d / 2, w / 2, d / 2, amp) + edge(7, w / 2, d / 2, -w / 2, d / 2, amp) + edge(5, -w / 2, d / 2, -w / 2, -d / 2, amp)
        obs = [P.prism([(x, z) for x, z in pts], 'y', -0.19, 0, c, bev=0.012, seg=2), P.prism([(x * 0.90 + 0.02, z * 0.88) for x, z in pts], 'y', -0.002, 0.006, ln, bev=0.001)]
        for i in range(int(d / 0.21)):      # bars of the reinforcement, bent where the slab tore
            z = -d / 2 + 0.12 + i * 0.21; L = R.uniform(0.18, 0.62); obs.append(P.tube([(w / 2 - 0.25, -0.13, z), (w / 2 + L * 0.4, -0.13 + R.uniform(-0.04, 0.02), z + R.uniform(-0.03, 0.03)), (w / 2 + L * R.uniform(0.6, 0.95), -0.13 - L * R.uniform(-0.25, 0.75), z + R.uniform(-0.12, 0.12))], 0.0085, rb, seg=6, bend=0.05))
        for i in range(int(w / 0.24)): x = -w / 2 + 0.14 + i * 0.24; L = R.uniform(0.06, 0.36); obs.append(P.tube([(x, -0.10, d / 2 - 0.2), (x + R.uniform(-0.05, 0.05), -0.10 - L * 0.3, d / 2 + L)], 0.007, rb, seg=6))
        return obs
    P.xform(piece(1.95, 2.15, 0.10, 1), loc=(-0.42, 0.72, -0.10), rot=(0.10, 0.12, -0.50))
    P.xform(piece(1.15, 1.55, 0.12, 2), loc=(0.88, 0.40, 0.42), rot=(-0.20, -0.45, 0.16))
    P.xform(piece(0.75, 0.80, 0.09, 3), loc=(0.62, 0.62, -0.72), rot=(0.55, 0.8, 0.35))
    def lump(x, y, z, r):
        k = R.uniform(0, 9)
        P.grid(lambda u, v: (x + r * 1.15 * math.sin(PI * v) * math.cos(2 * PI * u) * (1 + 0.25 * mnoise.noise(Vector((math.cos(2 * PI * u) * 1.6 + k, v * 3, math.sin(2 * PI * u) * 1.6)))), y + r * 0.72 * math.cos(PI * v) * (1 + 0.2 * mnoise.noise(Vector((u * 5, v * 4 + k, k)))), z + r * math.sin(PI * v) * math.sin(2 * PI * u) * (1 + 0.25 * mnoise.noise(Vector((math.cos(2 * PI * u) * 1.6, k, math.sin(2 * PI * u) * 1.6 + v * 2))))), 9, 6, c, sharp=22)
    for i in range(46): a = R.uniform(0, 2 * PI); q = R.uniform(0.55, 1.08); r = R.choice((0.05, 0.07, 0.10, 0.14, 0.18, 0.23)); lump(math.cos(a) * 1.35 * q, r * 0.5 + (0.22 if q < 0.55 else 0), math.sin(a) * 1.22 * q, r)
    for x, y, z, a, b, e in ((-1.12, 0.03, 0.92, 0.05, 0.5, 0.0), (0.30, 0.10, 1.12, 0.22, -0.3, 0.08), (-0.55, 0.60, 0.55, 0.10, 0.2, -0.46), (1.20, 0.16, -0.62, -0.25, 1.1, 0.2)): P.xform([P.box(-0.29, 0, -0.29, R.uniform(0.12, 0.29), 0.014, 0.29, tl, bev=0.002)], loc=(x, y, z), rot=(a, b, e))      # ceiling tiles
    for p in ([(-1.35, 0.02, 0.35), (-0.55, 0.05, 1.05), (0.15, 0.30, 1.30)], [(1.38, 0.02, -0.25), (0.95, 0.42, -0.95), (0.55, 0.95, -1.15)], [(-1.25, 0.10, -0.85), (-0.35, 0.03, -1.28)]): P.tube(p, 0.016, g, seg=4, bend=0.1)       # bent runners of the ceiling


# ---------------------------------------------------------------- cold store
@prop
def evaporator():
    """Unit cooler under the ceiling: three fans, frosted fins, drain pan and pipe; hangs from y = 0, blows to +z (2.4 x 0.80 x 0.72)."""
    P = K.prop('evaporator', tile=512, lods=(0.4, 0.14), seed=4); w = steel('ev', (0.44, 0.455, 0.45), rust=0.12, streak=0.55); g = galv(); d = dark(); fr = mat('td_frost', None, base=(0.62, 0.68, 0.72), rough=0.75, noisec=0.12, grime=0.15, bump=0.010, bumpsc=30)
    P.box(-1.16, -0.70, -0.24, 1.16, -0.16, 0.22, w, bev=0.012); P.box(-1.20, -0.80, -0.30, 1.20, -0.71, 0.28, w, bev=0.02, taper=(1.0, 1.0)); [P.box(x - 0.02, -0.17, z - 0.02, x + 0.02, 0, z + 0.02, g, bev=0.003) for x in (-1.0, 1.0) for z in (-0.16, 0.14)]
    for x in (-0.76, 0, 0.76):
        P.lathe([(0.27, 0), (0.30, 0.0), (0.30, 0.02), (0.27, 0.07), (0.255, 0.07), (0.25, 0.0)], (x, -0.43, 0.22), 'z', w, seg=32, cap=False); P.cyl((x, -0.43, 0.215), (x, -0.43, 0.223), 0.25, d, seg=28); P.lathe([(0, 0.06), (0.05, 0.055), (0.06, 0.02), (0.06, 0)], (x, -0.43, 0.22), 'z', d, seg=16)
        for i in range(5): a = i * 2 * PI / 5 + x; P.grid(lambda u, v, a=a, x=x: (x + (0.05 + 0.18 * u) * math.cos(a + (v - 0.5) * 0.85), -0.43 + (0.05 + 0.18 * u) * math.sin(a + (v - 0.5) * 0.85), 0.235 + 0.035 * (v - 0.5)), 4, 4, g, thick=0.003)
        for r in (0.09, 0.15, 0.21, 0.27): P.tube([(x + r * math.cos(i * PI / 12), -0.43 + r * math.sin(i * PI / 12), 0.295) for i in range(24)], 0.0035, g, seg=5, closed=True)
        [P.tube([(x + 0.05 * math.cos(a), -0.43 + 0.05 * math.sin(a), 0.297), (x + 0.28 * math.cos(a), -0.43 + 0.28 * math.sin(a), 0.292)], 0.0035, g, seg=5) for a in [i * PI / 4 for i in range(8)]]
    for i in range(74): x = -1.13 + i * 0.031; P.box(x, -0.68, -0.285, x + 0.004, -0.19, -0.24, g, bev=0)
    P.grid(lambda u, v: (-1.12 + 2.24 * u, -0.69 + 0.20 * v * (0.5 + 0.5 * mnoise.noise(Vector((u * 9, 3, 1)))) + 0.05 * v, 0.226 + 0.022 * math.sin(PI * v)), 50, 6, fr, sharp=80); R = random.Random(4)
    for i in range(26): x = R.uniform(-1.15, 1.15); l = R.uniform(0.03, 0.17); P.lathe([(0.012, 0), (0.007, -l * 0.5), (0, -l)], (x, -0.795, 0.25), 'y', fr, seg=6)      # icicles
    P.tube([(1.0, -0.78, -0.1), (1.0, -0.90, -0.1), (1.0, -0.94, -0.30)], 0.02, g, seg=8, bend=0.05); P.tube([(-1.16, -0.35, -0.05), (-1.32, -0.35, -0.05), (-1.32, 0.02, -0.05)], 0.024, mat('td_lag', None, base=(0.045, 0.045, 0.047), rough=0.9, grime=0.4), seg=10, bend=0.06)


@prop
def stripcurtain():
    """PVC strip curtain for a 2.0 m opening, some strips torn away; hangs from y = 0 (2.0 x 2.25 x 0.10)."""
    P = K.prop('stripcurtain', tile=448, lods=(0.4, 0.15), seed=5); v_ = mat('td_pvc', None, base=(0.30, 0.345, 0.30), rough=0.22, rvar=0.35, grime=0.75, ground=0.8, groundh=0.7, groundc=(0.14, 0.13, 0.10), noisec=0.14, streak=0.3); g = galv(); R = random.Random(6)
    P.box(-1.0, -0.05, -0.03, 1.0, 0, 0.03, g, bev=0.004); bolts(P, [(-0.92 + i * 0.23, -0.025, 0.03) for i in range(9)], 'z', 0.008)
    for i in range(12):
        if i in (3, 8): continue
        x = -0.915 + i * 0.166; L = 2.2 if i != 6 else 1.15; k = R.uniform(-1, 1)
        P.grid(lambda u, v, x=x, L=L, k=k, i=i: (x + (u - 0.5) * 0.195 + 0.04 * k * v * v, -0.04 - L * v + (0.10 * u if L < 2 else 0) * v, (0.012 if i % 2 else -0.012) + 0.016 * math.cos((u - 0.5) * 2.4) + 0.05 * k * v * v + 0.012 * math.sin(v * 5 + i)), 5, 12, v_, sharp=80, thick=0.003)


@prop
def tuna():
    """Frozen tuna: black back, pale belly, rime, the head cut off (one dark red face, -x), the tail left on (+x); lies along x (1.30 x 0.42 x 0.40)."""
    P = K.prop('tuna', tile=384, lods=(0.4, 0.12), seed=7); ice = dict(wear=0.45, wearc=(0.50, 0.55, 0.58), wearm=0, edge=0.03, bump=0.003, bumpsc=40, grime=0.2)
    top = mat('td_tback', None, base=(0.020, 0.027, 0.036), rough=0.42, noisec=0.35, **ice); low = mat('td_tbelly', None, base=(0.30, 0.33, 0.345), rough=0.45, noisec=0.25, **ice); fin = mat('td_tfin', None, base=(0.030, 0.034, 0.038), rough=0.6, noisec=0.3, **ice); yel = mat('td_tyel', None, base=(0.34, 0.22, 0.03), rough=0.6, noisec=0.3, grime=0.3); m = mat('td_meat', None, base=(0.16, 0.022, 0.018), rough=0.6, noisec=0.4, grime=0.3)
    def rad(t): return curve([(0, 0.150), (0.16, 0.190), (0.38, 0.205), (0.64, 0.160), (0.86, 0.070), (1, 0.026)], t)
    def skin(a0, a1): return lambda u, v: (-0.62 + 1.12 * u, 0.205 + rad(u) * math.sin(a0 + (a1 - a0) * v), rad(u) * 0.86 * math.cos(a0 + (a1 - a0) * v))
    P.grid(skin(PI + 0.12, -0.12), 22, 14, top, sharp=80); P.grid(skin(-0.12, -PI + 0.12), 22, 12, low, sharp=80)
    P.xform([P.lathe([(0, -0.003), (0.140, -0.003), (0.150, 0.002)], (0, 0, 0), 'x', m, seg=24)], loc=(-0.62, 0.205, 0), scale=(1, 1, 0.86)); P.lathe([(0, -0.008), (0.022, -0.006), (0.026, 0)], (-0.622, 0.215, 0), 'x', mat('td_bone', None, base=(0.45, 0.40, 0.32), rough=0.7), seg=12)
    P.prism([(0.47, 0.205), (0.53, 0.235), (0.60, 0.330), (0.68, 0.400), (0.635, 0.300), (0.605, 0.205), (0.635, 0.110), (0.68, 0.010), (0.60, 0.080), (0.53, 0.175)], 'z', -0.007, 0.007, fin, bev=0.003)      # the crescent of the tail
    P.prism([(0.02, 0.385), (0.13, 0.360), (0.15, 0.415), (0.10, 0.400)], 'z', -0.006, 0.006, fin, bev=0.002)
    for i in range(6): x = 0.20 + i * 0.046; r = rad((x + 0.62) / 1.12); [P.prism([(x, 0.205 + q * (r - 0.006)), (x + 0.022, 0.205 + q * (r - 0.010)), (x + 0.030, 0.205 + q * (r + 0.018))], 'z', -0.004, 0.004, yel, bev=0.001) for q in (-1, 1)]
    for q in (-1, 1): P.grid(lambda u, v, q=q: (-0.40 + 0.30 * u, 0.215 - 0.035 * v * (1 - u) - 0.03 * u, q * (0.168 + 0.016 * math.sin(PI * min(1, u * 1.1)))), 8, 2, fin, sharp=80, thick=0.006)


@prop
def bandsaw():
    """Band saw for frozen fish: cast body, stainless table, blade guard (0.95 x 1.80 x 0.85)."""
    P = K.prop('bandsaw', tile=448, lods=(0.4, 0.14), seed=8); s = steel('bs', (0.36, 0.385, 0.375), rust=0.25, streak=0.5, ground=0.4); x = inox(); d = dark(); r = steel('bsr', (0.36, 0.03, 0.02))
    P.box(-0.42, 0, -0.28, 0.22, 0.72, 0.28, s, bev=0.03, seg=3); P.box(-0.42, 0.72, -0.10, -0.24, 1.40, 0.10, s, bev=0.03, seg=3); P.box(-0.42, 1.22, -0.13, 0.26, 1.80, 0.13, s, bev=0.10, seg=5); P.box(-0.46, 0.80, -0.40, 0.48, 0.835, 0.40, x, bev=0.006); P.box(-0.44, 0.76, -0.37, 0.46, 0.80, 0.37, x, bev=0.004); [P.box(q - 0.02, 0.0, z - 0.02, q + 0.02, 0.78, z + 0.02, x, bev=0.004) for q in (0.42,) for z in (-0.34, 0.34)]
    P.box(0.115, 0.835, -0.012, 0.130, 1.24, 0.008, x, bev=0); P.box(0.095, 1.04, -0.03, 0.155, 1.26, 0.03, x, bev=0.006); P.cyl((-0.08, 1.51, 0.13), (-0.08, 1.51, 0.15), 0.205, s, seg=32); P.lathe([(0, 0), (0.025, 0), (0.025, 0.03), (0, 0.04)], (-0.08, 1.51, 0.15), 'z', d, seg=14); P.box(-0.40, 0.30, 0.28, -0.04, 0.66, 0.292, s, bev=0.006); P.box(0.02, 0.45, 0.28, 0.14, 0.63, 0.32, d, bev=0.01); P.lathe([(0.022, 0), (0.024, 0.02), (0, 0.026)], (0.08, 0.50, 0.32), 'z', r, seg=16); P.lathe([(0.016, 0), (0.016, 0.012), (0, 0.014)], (0.08, 0.58, 0.32), 'z', mat('td_grn', None, base=(0.03, 0.20, 0.07), rough=0.4), seg=14)
    P.box(-0.30, 0.835, 0.28, 0.40, 0.90, 0.30, x, bev=0.004); P.box(-0.05, 0.84, 0.05, 0.08, 0.96, 0.25, mat('td_plank', None, base=(0.40, 0.38, 0.32), rough=0.8, grime=0.6), bev=0.012)


@prop
def platscale():
    """Platform scale with a dial on its column (0.55 x 1.12 x 0.80), column at -z."""
    P = K.prop('platscale', tile=320, lods=(0.4, 0.14), seed=9); s = steel('ps', (0.085, 0.165, 0.13), ground=0.4); x = inox(); d = dark(); w = mat('td_dial', None, base=(0.52, 0.51, 0.46), rough=0.4, grime=0.55, streak=0.3)
    P.box(-0.27, 0.03, -0.38, 0.27, 0.13, 0.38, s, bev=0.012); P.box(-0.265, 0.13, -0.24, 0.265, 0.15, 0.375, x, bev=0.004); [P.lathe([(0.0, -0.02), (0.035, -0.02), (0.035, 0.02), (0, 0.02)], (q * 0.21, 0.035, z), 'x', rub(), seg=14) for q in (-1, 1) for z in (-0.30, 0.30)]; P.box(-0.05, 0.13, -0.36, 0.05, 0.84, -0.27, s, bev=0.01)
    P.cyl((0, 0.96, -0.38), (0, 0.96, -0.25), 0.165, s, seg=32); P.cyl((0, 0.96, -0.25), (0, 0.96, -0.246), 0.145, w, seg=32); P.box(-0.004, 0.955, -0.245, 0.004, 1.08, -0.242, mat('td_mark', None, base=(0.36, 0.03, 0.02), rough=0.6), bev=0, rot=(0, 0, -0.5)); [P.xform([P.box(-0.003, 0.118, 0, 0.003, 0.14, 0.002, d, bev=0)], loc=(0, 0.96, -0.246), rot=(0, 0, i * PI / 10)) for i in range(20)]; P.lathe([(0.146, 0), (0.16, 0), (0.16, 0.012), (0.146, 0.012)], (0, 0.96, -0.25), 'z', x, seg=32, cap=False)
    P.tube([(-0.16, 0.74, -0.33), (-0.16, 0.80, -0.22), (0.16, 0.80, -0.22), (0.16, 0.74, -0.33)], 0.011, x, seg=8, bend=0.04)


# ---------------------------------------------------------------- hotel, tavern, books
@prop
def keyrack():
    """Reception pigeon holes: 5 x 4 compartments, keys on tagged hooks, a few letters left; back at -z, y = 0 at its foot (1.30 x 1.05 x 0.20)."""
    P = K.prop('keyrack', tile=512, lods=(0.45, 0.16), seed=10); w = wood('kr', (0.115, 0.058, 0.030), rough=0.5); b = mat('td_brass', None, base=(0.42, 0.28, 0.08), metal=0.8, rough=0.35, grime=0.55, rvar=0.2); t = mat('td_tag', None, base=(0.34, 0.045, 0.035), rough=0.4, grime=0.4); p = paper(); R = random.Random(3)
    P.box(-0.65, 0, -0.10, 0.65, 1.05, -0.085, w, bev=0.002); [P.box(x - 0.009, 0, -0.09, x + 0.009, 1.05, 0.10, w, bev=0.002) for x in [-0.641 + i * 0.2564 for i in range(6)]]; [P.box(-0.65, y - 0.009, -0.09, 0.65, y + 0.009, 0.10, w, bev=0.002) for y in [0.009 + i * 0.258 for i in range(5)]]; P.box(-0.69, 1.045, -0.11, 0.69, 1.09, 0.13, w, bev=0.008)
    for i in range(5):
        for j in range(4):
            x = -0.513 + i * 0.2564; y = 0.02 + j * 0.258; P.box(x - 0.032, y + 0.232, 0.098, x + 0.032, y + 0.246, 0.103, b, bev=0.001); P.tube([(x, y + 0.20, -0.08), (x, y + 0.20, -0.045), (x, y + 0.215, -0.04)], 0.004, b, seg=6)
            if R.random() < 0.62: P.lathe([(0.012, -0.0015), (0.017, -0.0015), (0.017, 0.0015), (0.012, 0.0015)], (x, y + 0.183, -0.047), 'z', b, seg=14, cap=False); P.box(x - 0.004, y + 0.125, -0.049, x + 0.004, y + 0.168, -0.046, b, bev=0); P.xform([P.box(-0.018, -0.095, -0.006, 0.018, 0, 0.006, t, bev=0.004)], loc=(x + 0.012, y + 0.165, -0.035), rot=(0, 0, R.uniform(-0.2, 0.2)))
            if R.random() < 0.35: P.xform([P.box(-0.085, 0, -0.06, 0.085, 0.004 + 0.012 * R.random(), 0.06, p, bev=0.001)], loc=(x + R.uniform(-0.02, 0.02), y - 0.002, 0.01), rot=(0, R.uniform(-0.3, 0.3), 0))


@prop
def frontset():
    """On the reception counter: bell, open register with a pen, key tray, sign holder (1.10 x 0.24 x 0.40)."""
    P = K.prop('frontset', tile=320, lods=(0.4,), seed=11); b = mat('td_brass', None, base=(0.42, 0.28, 0.08), metal=0.8, rough=0.35, grime=0.55, rvar=0.2); d = dark(); p = paper(); lk = mat('td_ink', None, base=(0.05, 0.055, 0.09), rough=0.8); w = wood('kr', (0.115, 0.058, 0.030), rough=0.5)
    P.lathe([(0, 0), (0.046, 0), (0.046, 0.010), (0.030, 0.016), (0.030, 0.020)], (-0.42, 0, 0.08), 'y', d, seg=24); P.lathe([(0.042, 0.020), (0.040, 0.034), (0.026, 0.050), (0.008, 0.056), (0.006, 0.066), (0, 0.067)], (-0.42, 0, 0.08), 'y', b, seg=24)
    for s in (-1, 1): P.grid(lambda u, v, s=s: (s * (0.002 + 0.20 * u), 0.012 + 0.018 * math.sin(PI * min(1, u * 1.15)) * (1 - u * 0.4), 0.14 - 0.28 * v), 10, 2, p, sharp=80, thick=0.006, face=U)
    P.box(-0.215, 0, -0.15, 0.215, 0.008, 0.15, mat('td_cover', None, base=(0.06, 0.05, 0.10), rough=0.7, grime=0.5), bev=0.003); [P.box(s * 0.10 - 0.08, 0.0345, -0.11 + i * 0.026, s * 0.10 + 0.075, 0.0350, -0.109 + i * 0.026, lk, bev=0) for s in (-1, 1) for i in range(9)]; P.tube([(0.10, 0.045, 0.06), (0.16, 0.052, -0.06)], 0.005, d, seg=8)
    P.box(0.30, 0, -0.10, 0.54, 0.012, 0.10, w, bev=0.003); [P.box(a, 0, c, a2, 0.035, c2, w, bev=0.003) for a, c, a2, c2 in ((0.30, -0.10, 0.54, -0.09), (0.30, 0.09, 0.54, 0.10), (0.30, -0.10, 0.31, 0.10), (0.53, -0.10, 0.54, 0.10))]; [P.lathe([(0.012, 0), (0.017, 0), (0.017, 0.003), (0.012, 0.003)], (0.40 + i * 0.05, 0.014, -0.02 + i * 0.03), 'y', b, seg=12, cap=False) for i in range(2)]
    P.xform([P.box(-0.10, 0, -0.004, 0.10, 0.15, 0.004, mat('td_plate', None, base=(0.48, 0.47, 0.42), rough=0.4, grime=0.5), bev=0.003)], loc=(-0.38, 0.0, -0.14), rot=(-0.25, 0, 0)); [P.box(-0.44 + i * 0.03, 0.085, -0.150, -0.422 + i * 0.03, 0.115, -0.146, lk, bev=0) for i in range(5)]


@prop
def yakidai():
    """Yakitori grill and what stood round it: charcoal trough, wire rack, skewer jar, sauce pot, fan (1.20 x 0.34 x 0.42)."""
    P = K.prop('yakidai', tile=384, lods=(0.4, 0.14), seed=12); s = steel('yk', (0.17, 0.165, 0.155), rust=0.6, grime=0.9, metal=0.5); d = dark(); a = mat('td_ashw', None, base=(0.26, 0.25, 0.235), rough=1, noisec=0.4, bump=0.008, bumpsc=40); g = galv(); cl = mat('td_clay', None, base=(0.115, 0.060, 0.035), rough=0.35, grime=0.4); st = mat('td_bamb', None, base=(0.36, 0.26, 0.13), rough=0.7, grime=0.5); R = random.Random(9)
    for z in (-0.13, 0.115): P.box(-0.45, 0.03, z, 0.35, 0.17, z + 0.015, s, bev=0.003)
    for x in (-0.45, 0.335): P.box(x, 0.03, -0.13, x + 0.015, 0.17, 0.13, s, bev=0.003)
    P.box(-0.45, 0.03, -0.13, 0.35, 0.045, 0.13, s, bev=0.002); [P.box(x - 0.015, 0, z - 0.015, x + 0.015, 0.03, z + 0.015, s, bev=0.002) for x in (-0.42, 0.32) for z in (-0.11, 0.11)]
    P.grid(lambda u, v: (-0.43 + 0.76 * u, 0.09 + 0.02 * mnoise.noise(Vector((u * 9, v * 4, 2))), 0.115 - 0.23 * v), 24, 9, a, sharp=80, face=U); [P.lathe([(0, -0.035), (0.017, -0.03), (0.019, 0.03), (0, 0.035)], (R.uniform(-0.38, 0.28), 0.105, R.uniform(-0.09, 0.09)), 'x' if i % 2 else 'z', d, seg=7) for i in range(14)]
    for z in (-0.07, 0.07): P.tube([(-0.46, 0.182, z), (0.36, 0.182, z)], 0.007, s, seg=6)
    for i in range(6): x = -0.36 + i * 0.075; P.tube([(x, 0.192, -0.11), (x + R.uniform(-0.02, 0.02), 0.192, 0.17)], 0.0022, st, seg=5); [P.box(x - 0.012, 0.182, -0.09 + j * 0.036, x + 0.012, 0.204, -0.062 + j * 0.036, d, bev=0.005) for j in range(4) if i != 4]
    P.lathe([(0, 0), (0.065, 0), (0.080, 0.05), (0.076, 0.12), (0.055, 0.15), (0.060, 0.165), (0.048, 0.165), (0.045, 0.14), (0, 0.13)], (0.47, 0, 0.05), 'y', cl, seg=24); P.tube([(0.47, 0.13, 0.05), (0.51, 0.25, 0.02)], 0.006, st, seg=6)
    P.lathe([(0, 0), (0.035, 0), (0.038, 0.10), (0.032, 0.10), (0.030, 0.01), (0, 0.01)], (0.42, 0, -0.12), 'y', cl, seg=18); [P.tube([(0.42 + R.uniform(-0.012, 0.012), 0.02, -0.12), (0.42 + R.uniform(-0.035, 0.035), 0.185 + R.uniform(0, 0.02), -0.12 + R.uniform(-0.035, 0.035))], 0.0018, st, seg=4) for _ in range(16)]
    P.xform([P.grid(lambda u, v: ((0.05 + 0.13 * v) * math.sin((u - 0.5) * 2.1), 0.02, -(0.05 + 0.13 * v) * math.cos((u - 0.5) * 2.1)), 12, 3, mat('td_fan', None, base=(0.38, 0.31, 0.20), rough=0.9, grime=0.6), thick=0.002, sharp=80), P.tube([(0, 0.02, 0.10), (0, 0.02, -0.10)], 0.007, st, seg=6)], loc=(-0.56, -0.012, 0.10), rot=(0, 0.6, 0))


@prop
def sakeshelf():
    """Two shelves of big sake bottles and kept bottles with name tags, back at -z (1.50 x 0.98 x 0.24)."""
    P = K.prop('sakeshelf', tile=512, lods=(0.4, 0.14), seed=13); w = wood('ss', (0.125, 0.070, 0.038), rough=0.6); gl = [mat('td_gb%d' % i, None, base=c, rough=0.16, rvar=0.2, grime=0.55, noisec=0.06) for i, c in enumerate(((0.030, 0.060, 0.030), (0.060, 0.032, 0.012), (0.075, 0.110, 0.115), (0.018, 0.022, 0.030)))]; lb = [mat('td_lb%d' % i, None, base=c, rough=0.85, grime=0.55, noisec=0.15) for i, c in enumerate(((0.47, 0.45, 0.38), (0.36, 0.06, 0.04), (0.40, 0.32, 0.12), (0.07, 0.12, 0.20)))]; k = mat('td_ink', None, base=(0.05, 0.055, 0.09), rough=0.8); R = random.Random(21)
    for y in (0.0, 0.52): P.box(-0.75, y, -0.12, 0.75, y + 0.028, 0.12, w, bev=0.004)
    [P.box(x - 0.012, 0, -0.12, x + 0.012, 0.98, 0.12, w, bev=0.004) for x in (-0.74, 0.74)]; P.box(-0.75, 0.0, -0.12, 0.75, 0.98, -0.108, w, bev=0.002)
    def bottle(x, y, z, r, h, i):
        m = gl[i % 4]; P.lathe([(0, 0), (r, 0.0), (r, h * 0.58), (r * 0.86, h * 0.66), (r * 0.34, h * 0.80), (r * 0.30, h * 0.95), (r * 0.36, h * 0.955), (r * 0.36, h), (0, h)], (x, y, z), 'y', m, seg=16); P.lathe([(r * 1.012, h * 0.14), (r * 1.012, h * 0.48)], (x, y, z), 'y', lb[(i * 7 + 1) % 4 if i % 3 else 0], seg=16, cap=False, arcdeg=360)
        [P.box(x - 0.007 * (h / 0.4), y + h * (0.19 + 0.085 * j), z + r * 1.0, x + 0.007 * (h / 0.4), y + h * (0.25 + 0.085 * j), z + r * 1.03, k, bev=0) for j in range(3)]
    x = -0.67; i = 0
    while x < 0.68:
        if R.random() < 0.86: bottle(x, 0.028, R.uniform(-0.015, 0.02), 0.051, 0.395, i)
        x += R.uniform(0.112, 0.128); i += 1
    x = -0.68
    while x < 0.69:
        if R.random() < 0.78: bottle(x, 0.548, R.uniform(-0.02, 0.04), 0.040, 0.29, i + 1); (R.random() < 0.6 and P.xform([P.box(-0.022, -0.05, -0.002, 0.022, 0, 0.002, lb[0], bev=0.001)], loc=(x + 0.01, 0.548 + 0.215, 0.055), rot=(0.05, 0, R.uniform(-0.25, 0.25))))
        x += R.uniform(0.092, 0.108); i += 1


@prop
def bookbox():
    """Wooden box of second-hand paperbacks, spines up, with a price card (0.62 x 0.27 x 0.44)."""
    P = K.prop('bookbox', tile=384, lods=(0.4, 0.14), seed=14); w = wood('bb', (0.225, 0.16, 0.095)); p = paper(); R = random.Random(31); cs = [mat('td_bk%d' % i, None, base=c, rough=0.75, grime=0.6, noisec=0.12) for i, c in enumerate(((0.36, 0.32, 0.22), (0.10, 0.17, 0.22), (0.30, 0.07, 0.05), (0.12, 0.18, 0.10), (0.42, 0.40, 0.35), (0.34, 0.22, 0.06), (0.07, 0.07, 0.09)))]; k = mat('td_ink', None, base=(0.05, 0.055, 0.09), rough=0.8)
    for s in (-1, 1): P.box(-0.31, 0, s * 0.213 - 0.007, 0.31, 0.15, s * 0.213 + 0.007, w, bev=0.003); P.box(s * 0.303 - 0.007, 0, -0.21, s * 0.303 + 0.007, 0.15, 0.21, w, bev=0.003)
    P.box(-0.30, 0, -0.21, 0.30, 0.012, 0.21, w, bev=0.002)
    for row in (-0.105, 0.105):
        x = -0.288; lean = 0
        while x < 0.27:
            t = R.uniform(0.010, 0.026); h = R.uniform(0.165, 0.215); c = cs[R.randrange(7)]; lean = 0.12 if R.random() < 0.07 else lean * 0.6
            P.xform([P.box(0.001, 0, -0.072, t - 0.001, h, 0.072, c, bev=0.0012), P.box(0.0022, 0.003, -0.074, t - 0.0022, h - 0.003, -0.066, p, bev=0), P.box(0.0025, h - 0.055, 0.0718, t - 0.0025, h - 0.02, 0.0728, k if R.random() < 0.6 else p, bev=0)], loc=(x, 0.013 + (0.02 if row < 0 else 0), row), rot=(0, 0, -lean)); x += t + (0.004 if R.random() < 0.9 else 0.02)
    P.xform([P.box(-0.075, 0, -0.0015, 0.075, 0.105, 0.0015, p, bev=0.001)] + [P.box(-0.05 + i * 0.027, 0.03, 0.0015, -0.032 + i * 0.027, 0.075, 0.0028, mat('td_mark', None, base=(0.36, 0.03, 0.02), rough=0.6), bev=0) for i in range(4)], loc=(0.10, 0.135, 0.224), rot=(-0.12, 0, 0.04))


# ---------------------------------------------------------------- harbour office
@prop
def berthboard():
    """Blackboard of the harbour master: berths, ships, times in chalk, magnets and a tide table; back at -z, y = 0 at its lower edge (1.90 x 1.12 x 0.06)."""
    P = K.prop('berthboard', tile=640, lods=(0.45, 0.16), seed=15); g = mat('td_bbg', None, base=(0.030, 0.070, 0.055), rough=0.75, noisec=0.25, grime=0.35); w = wood('kr', (0.115, 0.058, 0.030), rough=0.5); c = mat('td_chalk', None, base=(0.52, 0.53, 0.50), rough=1, noisec=0.3); y_ = mat('td_chalky', None, base=(0.50, 0.40, 0.12), rough=1, noisec=0.3); p = paper(); rd = mat('td_mark', None, base=(0.36, 0.03, 0.02), rough=0.6); R = random.Random(17)
    P.box(-0.93, 0.03, -0.028, 0.93, 1.09, -0.004, g, bev=0.002); [P.box(a, b, -0.03, a2, b2, 0.012, w, bev=0.004) for a, b, a2, b2 in ((-0.95, 0, 0.95, 0.032), (-0.95, 1.088, 0.95, 1.12), (-0.95, 0, -0.918, 1.12), (0.918, 0, 0.95, 1.12))]; P.box(-0.6, 0.005, 0.0, 0.6, 0.018, 0.055, w, bev=0.003); [P.cyl((q, 0.024, 0.03), (q + 0.05, 0.024, 0.034), 0.006, c, seg=8) for q in (-0.3, -0.1, 0.22)]; P.box(0.34, 0.018, 0.012, 0.46, 0.055, 0.048, w, bev=0.006)
    z0, z1 = -0.0045, -0.0028
    for i in range(7): P.box(-0.90, 0.115 + i * 0.128, z0, 0.42, 0.119 + i * 0.128, z1, c, bev=0)
    for x in (-0.90, -0.66, -0.16, 0.13, 0.42): P.box(x, 0.10, z0, x + 0.004, 1.01, z1, c, bev=0)
    def glyph(x, y, s, m):      # a handful of strokes: reads as handwriting from where one stands
        for _ in range(R.randrange(4, 7)):
            if R.random() < 0.55: a = x + R.uniform(0, 0.3) * s; b = y + R.uniform(0, 0.95) * s; P.box(a, b, z0, a + R.uniform(0.35, 0.7) * s, b + 0.0045, z1, m, bev=0, rot=(0, 0, R.uniform(-0.1, 0.15)))
            else: a = x + R.uniform(0.1, 0.9) * s; b = y + R.uniform(0, 0.35) * s; P.box(a, b, z0, a + 0.0045, b + R.uniform(0.35, 0.65) * s, z1, m, bev=0, rot=(0, 0, R.uniform(-0.3, 0.3)))
    for r in range(7):
        y = 0.135 + r * 0.128 if r < 6 else 0.90; m = y_ if r == 6 else c
        for x0, n in ((-0.87, 2), (-0.63, 5 if r % 3 else 4), (-0.13, 3), (0.16, 3)):
            if r < 6 and x0 > -0.2 and r in (1, 4): continue
            [glyph(x0 + i * 0.082, y, 0.066, m) for i in range(n)]
    P.xform([P.box(-0.20, -0.27, 0, 0.20, 0.27, 0.003, p, bev=0.001)] + [P.box(-0.17, -0.22 + i * 0.03, 0.003, 0.17, -0.2185 + i * 0.03, 0.0036, dark(), bev=0) for i in range(14)] + [P.box(-0.17, 0.215, 0.003, 0.05, 0.245, 0.0038, rd, bev=0)], loc=(0.67, 0.74, -0.003), rot=(0, 0, 0.02)); [P.lathe([(0.013, 0), (0.013, 0.008), (0, 0.009)], (0.67 + q, 0.98, 0.0), 'z', rd, seg=12) for q in (-0.15, 0.15)]
    P.grid(lambda u, v: (0.48 + 0.38 * u, 0.24 + 0.085 * math.sin(u * 2 * PI * 1.6) + 0.006 * (v - 0.5), z1), 40, 1, y_, thick=0.001); P.box(0.47, 0.135, z0, 0.87, 0.139, z1, c, bev=0); P.box(0.47, 0.135, z0, 0.474, 0.38, z1, c, bev=0)      # the curve of the tide


@prop
def chartset():
    """Sea chart spread over a table top with parallel rule, dividers, logbook and mug (1.30 x 0.12 x 0.80)."""
    P = K.prop('chartset', tile=512, lods=(0.4,), seed=16); p = mat('td_chart', None, base=(0.46, 0.45, 0.37), rough=0.9, grime=0.5, noisec=0.10); sea = mat('td_sea', None, base=(0.24, 0.34, 0.37), rough=0.9, grime=0.4, noisec=0.12); ld = mat('td_land', None, base=(0.42, 0.34, 0.17), rough=0.9, grime=0.4, noisec=0.12); k = mat('td_ink', None, base=(0.05, 0.055, 0.09), rough=0.8); mg = mat('td_mag', None, base=(0.28, 0.05, 0.12), rough=0.8); b = mat('td_brass', None, base=(0.42, 0.28, 0.08), metal=0.8, rough=0.35, grime=0.55, rvar=0.2); d = dark()
    P.grid(lambda u, v: ((u - 0.5) * 1.12, 0.004 + 0.045 * max(0, abs(u - 0.5) * 2 - 0.86) ** 1.3 * 6, 0.36 - 0.72 * v), 30, 3, p, sharp=80, thick=0.0015, face=U)
    P.box(-0.46, 0.0055, -0.31, 0.46, 0.0064, 0.31, sea, bev=0); P.prism([(-0.455, -0.305), (-0.10, -0.305), (-0.16, -0.20), (-0.30, -0.12), (-0.26, 0.02), (-0.36, 0.12), (-0.33, 0.305), (-0.455, 0.305)], 'y', 0.0062, 0.0070, ld, bev=0); P.prism([(0.20, -0.02), (0.30, -0.06), (0.33, 0.03), (0.24, 0.08)], 'y', 0.0062, 0.0070, ld, bev=0)
    [P.box(-0.46, 0.0064, -0.24 + i * 0.12, 0.46, 0.0068, -0.2385 + i * 0.12, k, bev=0) for i in range(5)]; [P.box(-0.36 + i * 0.16, 0.0064, -0.31, -0.3585 + i * 0.16, 0.0068, 0.31, k, bev=0) for i in range(6)]; [P.xform([P.box(-0.09, 0.0066, -0.0009, 0.09, 0.0074, 0.0009, mg, bev=0)], loc=(0.10, 0, 0.18), rot=(0, i * PI / 8, 0)) for i in range(8)]; P.tube([(-0.12, 0.0075, -0.14), (0.08, 0.0075, -0.05), (0.40, 0.0075, -0.20)], 0.0012, mg, seg=4)
    P.xform([P.box(-0.23, 0, -0.045, 0.23, 0.007, -0.012, d, bev=0.002), P.box(-0.20, 0, 0.012, 0.26, 0.007, 0.045, d, bev=0.002)] + [P.box(q - 0.006, 0.007, -0.032, q + 0.006, 0.010, 0.032, b, bev=0.001, rot=(0, 0.5, 0)) for q in (-0.13, 0.15)], loc=(0.10, 0.008, 0.02), rot=(0, 0.42, 0)); P.tube([(-0.05, 0.012, 0.24), (0.02, 0.018, 0.16), (0.10, 0.010, 0.235)], 0.0045, b, seg=6)
    P.xform([P.box(-0.105, 0, -0.15, 0.105, 0.028, 0.15, mat('td_cover', None, base=(0.06, 0.05, 0.10), rough=0.7, grime=0.5), bev=0.003), P.box(-0.100, 0.003, -0.146, 0.107, 0.025, 0.146, paper(), bev=0)], loc=(0.50, 0.004, 0.20), rot=(0, 0.25, 0)); P.lathe([(0, 0), (0.036, 0), (0.040, 0.085), (0.036, 0.085), (0.033, 0.01), (0, 0.01)], (0.52, 0.004, -0.24), 'y', mat('td_mug', None, base=(0.46, 0.46, 0.43), rough=0.25, grime=0.5), seg=20)


# ---------------------------------------------------------------- quarantine
@prop
def suitrack():
    """Clothes rail with three empty protective suits, pushed together edge-on as clothes hang on a rail: fabric fallen flat from the hanger, hoods hanging down the back, boots lying below (1.50 x 1.75 x 0.55)."""
    P = K.prop('suitrack', tile=640, lods=(0.45, 0.16), seed=17); g = galv(); d = dark(); sw = [mat('td_su%d' % i, None, base=c, rough=0.75, grime=0.65, noisec=0.12, streak=0.35, ground=0.5, groundh=0.7) for i, c in enumerate(((0.47, 0.48, 0.45), (0.42, 0.36, 0.09), (0.44, 0.45, 0.43)))]; bt = mat('td_boot', None, base=(0.035, 0.065, 0.045), rough=0.55, grime=0.7)
    for x in (-0.74, 0.74): P.tube([(x, 0.05, -0.24), (x, 0.05, 0.24)], 0.016, g, seg=8); P.tube([(x, 0.05, 0), (x, 1.75, 0)], 0.016, g, seg=8); [P.lathe([(0, -0.012), (0.03, -0.012), (0.03, 0.012), (0, 0.012)], (x, 0.03, z), 'x', rub(), seg=12) for z in (-0.22, 0.22)]
    P.tube([(-0.74, 1.72, 0), (0.74, 1.72, 0)], 0.016, g, seg=8); P.tube([(-0.74, 0.22, 0), (0.74, 0.22, 0)], 0.012, g, seg=8)
    def hanger(): return [P.tube([(0, 1.74, 0), (0, 1.655, 0), (-0.17, 1.575, 0), (0.17, 1.575, 0), (0, 1.655, 0)], 0.004, g, seg=5)]
    for i, (x, turn) in enumerate(((-0.42, 1.18), (-0.22, 1.34), (0.06, 0.98))):
        s = sw[i]; ph = i * 1.7; ob = hanger()
        def body(u, v, ph=ph):      # nothing inside: a point at the hook, steep falling shoulders, then a flat fold narrowing to the hem
            a = u * 2 * PI; w = curve([(0, 0.022), (0.08, 0.120), (0.17, 0.172), (0.40, 0.150), (0.70, 0.120), (1, 0.135)], v); dp = curve([(0, 0.012), (0.17, 0.022), (0.6, 0.034), (1, 0.030)], v)
            return (w * math.cos(a) + 0.022 * v * math.sin(ph), 1.65 - (1.17 + 0.05 * math.sin(a * 2 + ph)) * v, dp * math.sin(a) + 0.020 * v * math.sin(math.cos(a) * 7 + ph + v * 1.5))
        ob.append(P.grid(body, 36, 26, s, sharp=80))
        for q in (-1, 1): ob.append(P.grid(lambda u, v, q=q, ph=ph: (q * (0.150 - 0.030 * v + 0.012 * math.sin(v * 5 + ph)) + 0.040 * math.cos(u * 2 * PI), 1.52 - (0.66 + 0.05 * q) * v, 0.024 + 0.017 * math.sin(u * 2 * PI) + 0.012 * math.sin(v * 9 + ph + q)), 12, 14, s, sharp=80))
        ob.append(P.grid(lambda u, v, ph=ph: (0.085 * (1 - 0.35 * v) * math.cos(u * 2 * PI) + 0.01 * math.sin(v * 6), 1.61 - 0.24 * v, -0.035 + 0.018 * math.sin(u * 2 * PI) - 0.018 * math.sin(PI * v)), 16, 8, s, sharp=80))
        ob.append(P.box(-0.005, 0.80, 0.030, 0.005, 1.50, 0.038, d, bev=0.001)); P.xform(ob, loc=(x, 0, 0), rot=(0, turn, 0))
    P.xform(hanger(), loc=(0.42, 0, 0), rot=(0, 1.1, 0)); P.xform(hanger(), loc=(0.55, 0, 0), rot=(0, 1.45, 0))
    def boot(): return [P.lathe([(0, 0), (0.052, 0), (0.05, 0.08), (0.046, 0.27), (0.055, 0.30), (0.048, 0.30), (0.04, 0.10), (0, 0.10)], (0, 0, 0), 'y', bt, seg=16), P.box(-0.048, 0, -0.02, 0.048, 0.085, 0.17, bt, bev=0.03, seg=3)]
    P.xform(boot(), loc=(0.40, 0, 0.02), rot=(0, 0.3, 0)); P.xform(boot(), loc=(0.60, 0.052, -0.06), rot=(0, 0.5, 1.5))
    P.box(-0.74, 1.735, -0.16, 0.74, 1.75, 0.16, g, bev=0.003)


@prop
def blinds2():
    """Venetian blinds with 50 mm slats, few enough to stay readable across a room (window 1.2 m wide, back at z = 0). blind_c: down, 1.2 high; blind_d: one cord broken; blindup: drawn up, 0.20 high."""
    P = K.prop('blinds2', tile=320, lods=(0.7,), seed=52); s = mat('td_bl', None, base=(0.40, 0.39, 0.34), rough=0.45, grime=0.55, streak=0.15); c = mat('td_blc', None, base=(0.30, 0.28, 0.23), rough=0.9); R = P.R
    for part, out in (('c', 'blind_c'), ('d', 'blind_d')):
        P.cur = part; P.box(-0.60, 1.14, 0.002, 0.60, 1.20, 0.056, s, bev=0.003); n = 24 if part == 'c' else 21; end = lambda u: 0.02 if part == 'c' else 0.10 + 0.34 * u
        for i in range(n):
            k = (i + 0.6) / n; t = 0.80 + R.uniform(-0.05, 0.05)
            P.grid(lambda u, v: ((u - 0.5) * 1.17, 1.13 + (end(u) - 1.13) * k - (v - 0.5) * 0.050 * math.sin(t), 0.029 + (v - 0.5) * 0.050 * math.cos(t) + 0.003 * (1 - (2 * v - 1) ** 2)), 2, 2, s, thick=0.0012, sharp=60)
        for x in (-0.40, 0.40): P.box(x - 0.005, end(x / 1.17 + 0.5), 0.008, x + 0.005, 1.15, 0.054, c, bev=0)
        a = end(0.0); b = end(1.0); P.box(-0.59, (a + b) / 2 - 0.022, 0.014, 0.59, (a + b) / 2, 0.044, s, bev=0.003, rot=(0, 0, math.atan2(b - a, 1.17))); P.use(out, part)
    P.cur = 'u'; P.box(-0.60, 0.14, 0.002, 0.60, 0.20, 0.056, s, bev=0.003)
    for i in range(9): y = 0.030 + i * 0.012; o = R.uniform(-0.004, 0.004); P.box(-0.585 + o, y, 0.004 + o, 0.585 + o, y + 0.007, 0.054 + o, s, bev=0.001)
    P.box(-0.59, 0, 0.010, 0.59, 0.024, 0.048, s, bev=0.003); P.tube([(0.50, 0.15, 0.058), (0.505, 0.0, 0.062), (0.50, -0.30, 0.058)], 0.004, c, seg=5); P.use('blindup', 'u')


if __name__ == '__main__': K.run(SET, ARGS)
