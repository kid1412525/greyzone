"""サーバーラック (searchable server cabinet) -> public/models/props/server.glb: must not be taken for the four-drawer filing cabinet of the same footprint.
    blender -b --factory-startup --python tools/blender/props_server.py -- [preview] [all]
Black cabinet on castors, bar-mesh door (part 'door', hinged at the left edge) in front of units that are still running: green and amber lamps, a lit display,
drive bays, patch panel with coloured leads; cables leave through the roof. Front = +z, 0.58 x 1.62 x 0.64 m. All lettering-free."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh, importlib, proplib; importlib.reload(proplib)
from proplib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
K = Pack('server', size=1024)


def server():
    P = K.prop('server', tile=1000, lods=(0.4, 0.14), seed=31); R = P.R; w, h, d = 0.58, 1.62, 0.64; zf = d / 2; P.margin = 1.6; P.views = ((0.5, 0.22), (-0.55, 0.2), (2.6, 0.3))
    blk = mat('sv_blk', None, base=(0.022, 0.023, 0.025), rough=0.42, rvar=0.15, bump=0.0002, bumpsc=320, wear=0.45, wearc=(0.16, 0.16, 0.16), wearm=0.4, edge=0.003, grime=0.45, streak=0.12)
    ins = mat('sv_ins', None, base=(0.012, 0.012, 0.013), rough=0.75, grime=0.5); rub = mat('sv_rub', None, base=(0.02, 0.02, 0.02), rough=0.85, grime=0.5)
    alu = mat('sv_alu', None, base=(0.40, 0.41, 0.42), metal=0.9, rough=0.34, grime=0.35); gun = mat('sv_gun', None, base=(0.085, 0.090, 0.098), rough=0.40, wear=0.3, wearc=(0.25, 0.25, 0.25), grime=0.4)
    pale = mat('sv_pale', None, base=(0.34, 0.35, 0.36), rough=0.4, wear=0.25, grime=0.4); bay = mat('sv_bay', None, base=(0.045, 0.047, 0.052), rough=0.5, grime=0.4)
    glow = lambda n, c, e: mat('sv_g' + n, None, base=c, rough=0.3, grime=0.0, emit=e)
    lamps = [glow('g', (0.02, 0.35, 0.10), (0.04, 1.0, 0.28)), glow('g', (0, 0, 0), (0, 0, 0)), glow('b', (0.02, 0.15, 0.40), (0.05, 0.42, 1.0)), glow('a', (0.40, 0.20, 0.01), (1.0, 0.45, 0.03)), glow('g', (0, 0, 0), (0, 0, 0))]
    def flat(*a, **k):
        o = P.box(*a, **k); me = o.data; n = Vector((0, -1, 0)); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[q for q in bm.faces if q.normal.dot(n) < 0.9], context='FACES'); bm.to_mesh(me); bm.free(); return o
    def shell(*a, **k):                                                             # everything but the back, which nobody sees
        o = P.box(*a, **k); me = o.data; n = Vector((0, -1, 0)); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[q for q in bm.faces if q.normal.dot(n) < -0.9], context='FACES'); bm.to_mesh(me); bm.free(); return o
    # cabinet: hollow to the front, posts with rows of holes, castors, vents in the side panels, fan tray and cable brush in the roof
    b = P.box(-w / 2, 0.065, -zf, w / 2, h, zf - 0.034, blk, bev=0.006, seg=3); P.cut(b, P.box(-w / 2 + 0.022, 0.095, -0.10, w / 2 - 0.022, h - 0.035, zf + 0.1, ins, bev=0, part=''))
    for x in (-1, 1):
        for z in (-zf + 0.07, zf - 0.11): P.cyl((x * (w / 2 - 0.075) - 0.013, 0.030, z), (x * (w / 2 - 0.075) + 0.013, 0.030, z), 0.030, rub, seg=18); P.box(x * (w / 2 - 0.075) - 0.022, 0.050, z - 0.022, x * (w / 2 - 0.075) + 0.022, 0.066, z + 0.022, alu, bev=0.002)
        P.box(x * 0.252 - 0.012, 0.10, 0.215, x * 0.252 + 0.012, h - 0.04, 0.235, pale, bev=0.0015)
        for i in range(32): flat(x * 0.252 - 0.004, 0.125 + i * 0.045, 0.2349, x * 0.252 + 0.004, 0.133 + i * 0.045, 0.2356, ins, bev=0)
        for i in range(14): P.box(x * (w / 2 - 0.001) - 0.0016, 1.02 + i * 0.030, -0.20, x * (w / 2 - 0.001) + 0.0016, 1.034 + i * 0.030, 0.14, ins, bev=0)
        P.box(x * (w / 2 - 0.001) - 0.003, 0.50, -0.05, x * (w / 2 - 0.001) + 0.003, 0.53, 0.05, alu, bev=0.001)
    # the units (45 mm a unit)
    U = 0.0445; y = 0.118; xs = 0.238
    def lampat(x, yy, z, i=None, s=0.0045): s *= 1.3; flat(x - s, yy - s, z - 0.001, x + s, yy + s, z + 0.0018, lamps[R.randrange(5) if i is None else i], bev=0)
    def ears(y0, y1):
        for x in (-1, 1): P.tube([(x * 0.226, y0 + 0.010, 0.252), (x * 0.226, y0 + 0.010, 0.272), (x * 0.226, y1 - 0.010, 0.272), (x * 0.226, y1 - 0.010, 0.252)], 0.0036, alu, seg=6, bend=0.006)
    def disks(n):                                                                   # storage: two or three rows of drive sleds
        nonlocal y; y1 = y + n * U; P.box(-xs, y + 0.001, -0.08, xs, y1 - 0.002, 0.238, gun, bev=0.002); ears(y, y1); rows = max(1, n // 2); hh = (y1 - y - 0.014) / rows
        for r in range(rows):
            for i in range(12):
                x0 = -0.206 + i * 0.0343; y0 = y + 0.006 + r * hh; shell(x0, y0, 0.236, x0 + 0.031, y0 + hh - 0.004, 0.247, bay if (i * 7 + r * 5) % 9 else pale, bev=0.0015); flat(x0 + 0.004, y0 + 0.012, 0.246, x0 + 0.027, y0 + hh * 0.62, 0.2485, ins, bev=0); lampat(x0 + 0.009, y0 + hh - 0.013, 0.2475, 0 if R.random() < 0.8 else 3, 0.0032); lampat(x0 + 0.021, y0 + hh - 0.013, 0.2475, 2 if R.random() < 0.5 else 1, 0.0032)
        y = y1
    def pizza(n=1):                                                                 # flat server: vents, a few lamps, a power key
        nonlocal y; y1 = y + n * U; P.box(-xs, y + 0.001, -0.08, xs, y1 - 0.002, 0.240, bay, bev=0.002); ears(y, y1); c = (y + y1) / 2
        for i in range(16): flat(-0.200 + i * 0.0165, y + 0.009, 0.2395, -0.1895 + i * 0.0165, y1 - 0.010, 0.2412, ins, bev=0)
        for i in range(4): lampat(0.092 + i * 0.022, c + 0.006, 0.241, (0, 0, 2, 3)[i] if R.random() < 0.8 else 1, 0.005)
        P.lathe([(0.0075, 0), (0.0075, 0.003), (0, 0.003)], (0.196, c, 0.240), 'z', alu, seg=12); y = y1
    def patch():                                                                    # patch panel with leads that hang into the next unit
        nonlocal y; y1 = y + U; P.box(-xs, y + 0.001, 0.10, xs, y1 - 0.002, 0.236, blk, bev=0.0015); cols = [mat(f'sv_l{i}', None, base=c, rough=0.5, grime=0.3) for i, c in enumerate(((0.02, 0.10, 0.45), (0.50, 0.32, 0.02), (0.03, 0.26, 0.08), (0.42, 0.03, 0.02)))]
        for i in range(20): flat(-0.212 + i * 0.0218, y + 0.011, 0.2355, -0.199 + i * 0.0218, y1 - 0.013, 0.2375, ins, bev=0)
        for i in (0, 1, 3, 4, 6, 9, 10, 13, 15, 16, 18):
            x0 = -0.2055 + i * 0.0218; x1 = x0 + R.uniform(-0.05, 0.05); k = cols[(0, 0, 1, 0, 2, 0, 3, 1)[R.randrange(8)]]; dy = U * R.uniform(1.1, 2.0)
            shell(x0 - 0.005, y + 0.014, 0.237, x0 + 0.005, y1 - 0.016, 0.249, k, bev=0.001); P.tube([(x0, y + 0.021, 0.247), (x0, y + 0.018, 0.262), ((x0 + x1) / 2, y - dy * 0.5, 0.270), (x1, y - dy, 0.262), (x1, y - dy, 0.242)], 0.0026, k, seg=6, bend=0.018)
        y = y1
    def switch():                                                                   # network switch: two rows of sockets, a lamp over every one
        nonlocal y; y1 = y + U; P.box(-xs, y + 0.001, 0.0, xs, y1 - 0.002, 0.242, gun, bev=0.002)
        for i in range(18): flat(-0.205 + i * 0.0205, y + 0.007, 0.2415, -0.192 + i * 0.0205, y + 0.026, 0.2430, ins, bev=0); lampat(-0.1985 + i * 0.0205, y1 - 0.010, 0.2425, 0 if R.random() < 0.75 else 3, 0.0034)
        lampat(0.200, y + 0.020, 0.2425, 2, 0.006); y = y1
    def panel():                                                                    # control unit with a small lit display
        nonlocal y; y1 = y + 3 * U; P.box(-xs, y + 0.001, 0.0, xs, y1 - 0.002, 0.240, gun, bev=0.003); ears(y, y1); P.box(-0.170, y + 0.022, 0.239, 0.030, y1 - 0.022, 0.2445, blk, bev=0.002); flat(-0.160, y + 0.030, 0.2442, 0.020, y1 - 0.030, 0.2452, glow('s', (0.01, 0.06, 0.07), (0.015, 0.13, 0.16)), bev=0)
        for i, l in enumerate((0.11, 0.15, 0.07, 0.13, 0.09)): flat(-0.152, y1 - 0.041 - i * 0.0125, 0.2450, -0.152 + l, y1 - 0.036 - i * 0.0125, 0.2458, glow('t', (0.05, 0.4, 0.4), (0.10, 0.80, 0.85)), bev=0)
        for i in range(3):
            for j in range(3): shell(0.060 + i * 0.030, y + 0.028 + j * 0.026, 0.239, 0.082 + i * 0.030, y + 0.046 + j * 0.026, 0.2445, bay, bev=0.0015)
        for j in range(3): lampat(0.185, y + 0.037 + j * 0.026, 0.2405, (3, 0, 0)[j], 0.006)
        y = y1
    def blank(n=1):
        nonlocal y; P.box(-xs, y + 0.001, 0.18, xs, y + n * U - 0.002, 0.236, blk, bev=0.0015); y += n * U
    P_ = [lambda: disks(4), lambda: disks(4), lambda: blank(), pizza, pizza, pizza, lambda: disks(2), panel, blank, pizza, pizza, lambda: blank(2), switch, patch, lambda: disks(2), pizza, switch, patch]
    for f in P_:
        if y < h - 0.13: f()
    if y < h - 0.05: P.box(-xs, y + 0.001, 0.18, xs, h - 0.04, 0.236, blk, bev=0.0015)
    P.box(-0.16, h - 0.001, -0.16, 0.16, h + 0.012, 0.10, blk, bev=0.004); [P.box(-0.150 + i * 0.0215, h + 0.0115, -0.14, -0.139 + i * 0.0215, h + 0.0128, 0.08, ins, bev=0) for i in range(14)]
    # door: folded frame, upright bars, one stiffener, swing handle; lamps shine through
    P.cur = 'door'; P.pivots['door'] = (-w / 2, 0, zf - 0.032); z0, z1 = zf - 0.031, zf - 0.006
    for x0, x1 in ((-w / 2 + 0.002, -w / 2 + 0.044), (w / 2 - 0.044, w / 2 - 0.002)): P.box(x0, 0.075, z0, x1, h - 0.006, z1, blk, bev=0.005, seg=3)
    for y0, y1 in ((0.075, 0.125), (0.86, 0.885), (h - 0.052, h - 0.006)): P.box(-w / 2 + 0.03, y0, z0 + 0.001, w / 2 - 0.03, y1, z1 - 0.001, blk, bev=0.004)
    n = 21
    for i in range(n): x = -w / 2 + 0.044 + (w - 0.088) * (i + 0.5) / n; P.box(x - 0.0030, 0.115, z0 + 0.008, x + 0.0030, h - 0.045, z0 + 0.012, blk, bev=0)
    P.box(w / 2 - 0.036, 0.80, z1 - 0.002, w / 2 - 0.012, 0.99, z1 + 0.008, alu, bev=0.004, seg=3); P.box(w / 2 - 0.031, 0.82, z1 + 0.007, w / 2 - 0.017, 0.93, z1 + 0.020, blk, bev=0.004, seg=3); P.lathe([(0.0075, 0), (0.0075, 0.004), (0, 0.004)], (w / 2 - 0.024, 0.965, z1 + 0.008), 'z', alu, seg=14)
    for y0 in (0.22, 0.80, 1.40): P.cyl((-w / 2 + 0.003, y0, z0 + 0.004), (-w / 2 + 0.003, y0 + 0.05, z0 + 0.004), 0.006, alu, seg=10)


if __name__ == '__main__': K.run({'server': server}, ARGS)
