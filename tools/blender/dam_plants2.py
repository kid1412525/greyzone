"""灰沢ダム: a second set of undergrowth, so that no slope is covered with the same three plants (Blender 5.x):
    Blender -b --factory-startup --python tools/blender/dam_plants2.py -- OUTDIR [px] [cell,cell…]
Cells (rows 5 and 6 of the plants atlas): butterbur, houttuynia, mugwort, knotweed (green, and last year's dead canes),
a cedar seedling, field horsetail, broad sedge. Same helpers, light and camera as dam_plants.py."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dam_plants as P
from dam_plants import S, V, Y, Z, mix, mul, leaf, grass
TAU = 6.2832


def disc(M, R, c, nrm, back, r, col, vein, cup=0.16, notch=0.5):
    """round, long-stalked leaf: a fan with a notch at the stalk, radiating veins, a wavy toothed rim"""
    n = nrm.normalized(); u = (back - n * back.dot(n)).normalized(); w = n.cross(u); b = len(M.v); seg = 30; ph = R.random() * TAU
    M.v.append(c); M.c.append(mul(vein, 0.9))
    for k, f in enumerate((0.34, 0.7, 1.0)):
        for i in range(seg):
            a = (i / seg) * TAU; t = abs(((a + math.pi) % TAU) - math.pi)      # t = angle from the stalk side
            rr = r * f * (1 - (1 - notch) * max(0, 1 - t / 0.5)) * (1 + 0.05 * math.sin(a * 3 + ph) + (0.045 if i % 2 else -0.03) * (k == 2)); vn = (i % 5 == 0)
            M.v.append(c + (u * math.cos(a) + w * math.sin(a)) * rr + n * (cup * r * f * f + 0.07 * r * f * math.sin(a * 4 + ph * 2) - (0.03 * r if vn else 0)))
            M.c.append(mul(mix(col, vein, 0.55 if vn else 0.0), 0.86 + 0.2 * f * (0.7 + 0.3 * math.sin(a + ph))))
    for i in range(seg):
        j = (i + 1) % seg; M.f.append((b, b + 1 + i, b + 1 + j))
        for k in range(2): o = b + 1 + k * seg; M.f.append((o + i, o + seg + i, o + seg + j, o + j))


def fuki(R):
    M = S.Mesh(); C = [(0.066, 0.135, 0.034), (0.09, 0.16, 0.04), (0.05, 0.11, 0.03)]
    for i in range(25):
        x = R.gauss(0, 0.13); z = R.gauss(0, 0.1); h = R.uniform(0.14, 0.64) * (1 - abs(x) * 0.7); lean = x * 1.9 + R.uniform(-0.25, 0.25); r = R.uniform(0.06, 0.135) * (0.7 + 0.5 * h)
        pts = S.curve(V((x * 0.5, 0, z)), V((lean, 1, R.uniform(-0.1, 0.4))), h, V((lean * 0.5, 0.1, 0.1)), 9, 0.012, R); M.stem(pts, 0.0052, 0.0034, (0.12, 0.15, 0.06)); q = pts[-1]
        nn = V((lean * 0.35 + R.uniform(-0.25, 0.25), R.uniform(0.55, 1.0), R.uniform(0.45, 1.0))); back = V((-lean - R.uniform(-0.4, 0.4), 0.1, -0.5)); c = mul(R.choice(C), R.uniform(0.8, 1.15))
        if R.random() < 0.12: c = mix(c, (0.24, 0.17, 0.05), 0.6)
        disc(M, R, q, nn, back, r, c, mix(c, (0.2, 0.25, 0.1), 0.55), R.uniform(0.02, 0.28))
    G, _ = grass(R, 26, (0.12, 0.3), 0.6, [(0.09, 0.13, 0.036)], 0.12, 0.0042, 1.2); add(M, G); return M, 0.86


def add(M, G):
    b = len(M.v); M.v += G.v; M.c += G.c; M.f += [tuple(i + b for i in f) for f in G.f]


HEART = lambda t: 0.72 if t < 0.06 else 1.0 if t < 0.28 else max(0.02, (1 - t) * 1.28 * (1 - 0.12 * t))


def dokudami(R):
    M = S.Mesh()
    for i in range(46):
        x = R.gauss(0, 0.125); z = R.gauss(0, 0.1); h = R.uniform(0.08, 0.34) * (1 - 0.8 * abs(x)); pts = S.curve(V((x, 0, z)), V((x * 1.2 + R.uniform(-0.3, 0.3), 1, 0.15)), h, Y * 0.3, 7, 0.03, R); M.stem(pts, 0.0021, 0.0013, (0.17, 0.07, 0.05)); az = R.random() * TAU
        for j in range(5):
            t = 0.35 + 0.65 * j / 4; a = min(6, int(t * 7)); q = pts[a].lerp(pts[a + 1], min(1, t * 7 - a)); az += 2.4; d = V((math.cos(az), R.uniform(-0.1, 0.25), math.sin(az) * 0.7 + 0.25)); l = R.uniform(0.042, 0.068); c = mul(mix((0.04, 0.088, 0.03), (0.075, 0.13, 0.036), R.random()), R.uniform(0.8, 1.15))
            leaf(M, q + d.normalized() * 0.016, d, Y + Z * 0.7, l, l * 0.92, c, edge=mix(c, (0.14, 0.045, 0.04), R.random() * 0.6), rib=mix(c, (0.16, 0.2, 0.09), 0.4), prof=HEART, fold=0.16, bend=R.uniform(0.2, 0.9), n=6)
        if R.random() < 0.2:
            q = pts[-1] + Y * 0.012
            for k in range(4): a = k * 1.5708 + 0.4; d = V((math.cos(a), 0.12, math.sin(a) * 0.8 + 0.35)); leaf(M, q, d, Y + Z, 0.017, 0.011, (0.62, 0.62, 0.52), n=3, fold=0.1)
            for k in range(20): M.needle(q + Y * 0.0009 * k, V((R.uniform(-1, 1), 0.4, R.uniform(-1, 1))).normalized(), Y, 0.004, 0.0014, (0.4, 0.34, 0.08))
    return M, 0.7


def yomogi(R):
    M = S.Mesh()
    for i in range(12):
        x = R.gauss(0, 0.07); h = R.uniform(0.42, 0.98); lean = x * 2.6 + R.uniform(-0.2, 0.2); pts = S.curve(V((x, 0, R.gauss(0, 0.07))), V((lean, 1, R.uniform(-0.15, 0.25))), h, Y * 0.2, 13, 0.018, R); M.stem(pts, 0.0036, 0.0014, (0.12, 0.09, 0.055)); az = R.random() * TAU; n = int(h * 40)
        for j in range(n):
            t = 0.1 + 0.9 * j / n; a = min(12, int(t * 13)); q = pts[a].lerp(pts[a + 1], min(1, t * 13 - a)); az += 2.4; d = V((math.cos(az), 0.45 - 0.5 * (1 - t), math.sin(az) * 0.8 + 0.1)).normalized(); l = (0.1 * (1 - t) ** 0.6 + 0.024) * R.uniform(0.8, 1.15); c = mul(mix((0.07, 0.105, 0.05), (0.13, 0.15, 0.085), R.random() * (0.4 + t * 0.6)), R.uniform(0.8, 1.15))
            if t < 0.3: c = mix(c, (0.17, 0.12, 0.055), R.random() * 0.9)
            up = (Y + Z * 0.3 - d * 0.2).normalized(); sd = d.cross(up).normalized(); leaf(M, q, d, up, l, l * 0.2, c, n=4, bend=0.5)
            for k in range(3):      # the leaf is cut into narrow lobes
                p = q + d * l * (0.3 + 0.22 * k)
                for s in (-1, 1): leaf(M, p, d + sd * s * 1.0, up, l * (0.44 - 0.09 * k), l * 0.13, mul(c, R.uniform(0.9, 1.1)), n=3, bend=0.5)
    return M, 1.02


def itadori(R, dead=False):
    M = S.Mesh(); ST = (0.24, 0.11, 0.055) if dead else (0.17, 0.12, 0.06)
    for i in range(12 if dead else 9):
        x = R.gauss(0, 0.13); h = R.uniform(0.7, 1.52); lean = x * 1.1 + R.uniform(-0.28, 0.28) * (1.4 if dead else 1); s = 1 if lean > 0 else -1
        pts = S.curve(V((x, 0, R.gauss(0, 0.1))), V((lean, 1, R.uniform(-0.2, 0.25))), h, V((s * (0.15 if dead else 0.5), -0.05 if dead else -0.3, 0.1)), 15, 0.018, R); k = R.uniform(0.7, 1.25); M.stem(pts, 0.0082, 0.003, mul(ST, k))
        for j in range(7):      # the joints of the cane
            q = pts[1 + j * 2]; M.stem([q - Y * 0.006, q + Y * 0.006], 0.0105 - j * 0.0008, 0.0105 - j * 0.0008, mul(ST, k * 0.6))
        az = R.random() * TAU
        for j in range(9 if dead else 15):
            t = 0.28 + 0.72 * (j + 0.5) / (9 if dead else 15); a = min(14, int(t * 15)); q = pts[a].lerp(pts[a + 1], min(1, t * 15 - a)); az += 2.6; d = V((math.cos(az), R.uniform(0.0, 0.5), math.sin(az) * 0.75 + 0.2)).normalized()
            tw = S.curve(q, d, R.uniform(0.1, 0.3) * (1.15 - t * 0.6), V((0, -0.5 if not dead else 0.2, 0)), 6, 0.05, R); M.stem(tw, 0.0026, 0.0011, mul(ST, k * 0.9))
            if dead:
                if R.random() < 0.3: leaf(M, tw[-1], V((R.uniform(-1, 1), -1, 0.3)), Z, 0.07, 0.03, mul((0.2, 0.115, 0.055), R.uniform(0.6, 1.2)), fold=0.9, bend=2.4, n=6)
                if t > 0.7:
                    for m in range(14): p = tw[2].lerp(tw[-1], R.random()); M.needle(p, V((R.uniform(-1, 1), R.uniform(-1, 0.4), R.uniform(-1, 1))).normalized(), Y, 0.011, 0.0024, mul((0.26, 0.16, 0.08), R.uniform(0.6, 1.2)))
                continue
            for m in range(4):
                p = tw[min(6, 1 + m * 2)] if m < 3 else tw[-1]; sd = V((-d.z, 0, d.x)) * (1 if m % 2 else -1); dd = (d * 0.6 + sd * 0.75 - Y * 0.25 + Z * 0.15); l = R.uniform(0.075, 0.125) * (1.2 - 0.55 * t); c = mul(mix((0.06, 0.125, 0.03), (0.12, 0.17, 0.045), R.random() ** 1.4), R.uniform(0.8, 1.15))
                if R.random() < 0.08: c = mix(c, (0.3, 0.2, 0.05), 0.7)
                leaf(M, p, dd, Y + Z * 0.75, l, l * 0.74, c, rib=mix(c, (0.24, 0.2, 0.1), 0.6), prof=lambda t: (0.82 if t < 0.05 else 1.0 if t < 0.35 else max(0.015, (1 - (t - 0.35) / 0.65) ** 0.8)), fold=0.2, bend=R.uniform(0.3, 1.1), n=7)
    G, _ = grass(R, 60 if dead else 36, (0.14, 0.42), 0.8, [(0.24, 0.18, 0.09), (0.19, 0.14, 0.07)] if dead else [(0.08, 0.12, 0.035), (0.2, 0.16, 0.08)], 0.16, 0.0046, 1.3); add(M, G)
    return M, 1.95


def naegi(R):
    M = S.Mesh(); pts = S.curve(V((0, 0, 0)), V((0.03, 1, 0)), 1.02, V((0, 0, 0)), 16, 0.006, R); M.stem(pts, 0.011, 0.003, (0.12, 0.075, 0.045)); az = 0.3
    for i in range(40):
        t = 0.05 + 0.93 * i / 39; a = min(15, int(t * 16)); q = pts[a].lerp(pts[a + 1], min(1, t * 16 - a)); az += 2.4; l = (0.4 * (1 - t) ** 0.85 + 0.07) * R.uniform(0.85, 1.12)
        d = V((math.cos(az), 0.35 + 0.8 * t, math.sin(az))).normalized(); S.spray(M, R, q, d, Y, l, dens=820, col=mul((0.05, 0.095, 0.03), R.uniform(0.8, 1.2)) if t > 0.16 else (0.13, 0.085, 0.035), needle=0.012, w0=0.0013, sp1=0.036, sp2=0.026)
    S.spray(M, R, pts[-1], Y, Z, 0.13, dens=900, needle=0.011, w0=0.0013)
    return M, 1.2


def sugina(R):
    M = S.Mesh()
    for i in range(58):
        x = R.gauss(0, 0.095); h = R.uniform(0.12, 0.36) * (1 - 0.9 * abs(x)); pts = S.curve(V((x, 0, R.gauss(0, 0.08))), V((x * 0.9 + R.uniform(-0.12, 0.12), 1, R.uniform(-0.1, 0.15))), h, Y * 0.1, 11, 0.01, R); c = mul(mix((0.06, 0.13, 0.036), (0.12, 0.18, 0.05), R.random()), R.uniform(0.8, 1.2)); M.stem(pts, 0.0014, 0.0008, c)
        for j in range(1, 11):
            q = pts[j]; n = 9; l = 0.056 * (1 - (j / 12) ** 1.6) * R.uniform(0.85, 1.1); o = R.random() * TAU
            for k in range(n): a = o + k / n * TAU; d = V((math.cos(a), 0.75, math.sin(a))).normalized(); M.stem(S.curve(q, d, l, Y * 6, 3, 0.02, R), 0.00075, 0.0004, mul(c, R.uniform(0.85, 1.15)))
    return M, 0.46


def suge(R):
    M, s = grass(R, 150, (0.3, 0.72), 0.92, [(0.04, 0.085, 0.024), (0.055, 0.105, 0.028), (0.045, 0.09, 0.03), (0.16, 0.12, 0.06)], 0.06, 0.0125, 2.1); return M, 1.14


CELLS = {'fuki': fuki, 'dokudami': dokudami, 'yomogi': yomogi, 'itadori': itadori, 'itadorid': lambda R: itadori(R, True), 'naegi': naegi, 'sugina': sugina, 'suge': suge}
if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; PX = int(argv[1]) if len(argv) > 1 else 512; os.makedirs(OUT, exist_ok=True)
    for name in (argv[2].split(',') if len(argv) > 2 else CELLS):
        M, size = CELLS[name](random.Random(sum(map(ord, name)) * 7)); print(name, size, len(M.v), len(M.f)); S.render(M, size, name, OUT, PX, 0.07, 48, False)
