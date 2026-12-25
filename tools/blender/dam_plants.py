"""灰沢ダム: undergrowth and ground litter of a Japanese cedar plantation, modelled leaf by leaf and rendered to atlas cells (Blender 5.x):
    Blender -b --factory-startup --python tools/blender/dam_plants.py -- OUTDIR [px] [cell,cell…]
Cells (4 x 4, see dam_atlas.py): fern frond pairs, dwarf bamboo (kumazasa), grass, susuki, aucuba, small-leaved shrub, ivy, kudzu,
and seen from above: cedar litter, broad-leaf litter, moss."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dam_sugi as S
from mathutils import Vector, noise
V = Vector; Y, Z = V((0, 1, 0)), V((0, 0, 1))
mix = lambda a, b, t: tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
mul = lambda c, k: tuple(v * k for v in c)


def leaf(M, p, d, up, l, w, col, edge=None, rib=None, prof=None, fold=0.25, bend=0.35, n=6, serr=0.0, twist=0.0, R=random):
    """a folded, bending blade: p base, d direction, up = upper side; prof(t) = half width factor; edge / rib colours"""
    prof = prof or (lambda t: math.sin(math.pi * min(1, t * 0.94 + 0.06)) ** 0.75)
    d = d.normalized(); side = d.cross(up).normalized(); up = side.cross(d).normalized(); b = len(M.v); q = p.copy(); dd = d.copy(); e = edge or col; rb = rib or col
    for i in range(n + 1):
        t = i / n; hw = w * 0.5 * prof(t) * (1 + (serr if i % 2 else -serr)); s2 = (side * math.cos(twist * t) + up * math.sin(twist * t)); u2 = s2.cross(dd).normalized() * -1
        k = 0.86 + 0.14 * t
        M.v += [q - s2 * hw + u2 * hw * fold, q - s2 * hw * 0.55 + u2 * hw * fold * 0.45, q, q + s2 * hw * 0.55 + u2 * hw * fold * 0.45, q + s2 * hw + u2 * hw * fold]
        M.c += [mul(e, k), mul(col, k), mul(rb, k), mul(col, k), mul(e, k)]
        dd = (dd - up * bend / n).normalized(); q = q + dd * (l / n)
    for i in range(n):
        a = b + i * 5
        for j in range(4): M.f.append((a + j, a + j + 1, a + j + 6, a + j + 5))


# ---------------------------------------------------------------- ferns
def frond(M, R, x0, L, col, wide=0.21, curl=0.0):
    """bipinnate frond standing in the picture plane, tip up"""
    pts = S.curve(V((x0, 0, 0)), V((R.uniform(-0.05, 0.05), 1, 0)), L, V((R.uniform(-0.12, 0.12), 0, 0.12)), 16, 0.004, R); S_ = mix(col, (0.12, 0.09, 0.03), 0.55); M.stem(pts, 0.0042, 0.001, S_)
    n = 22
    for i in range(n):
        t = 0.13 + 0.86 * (i / (n - 1)) ** 1.02; k = min(15, int(t * 16)); q = pts[k].lerp(pts[k + 1], t * 16 - k); ax = (pts[k + 1] - pts[k]).normalized()
        lp = wide * (0.62 + 0.38 * math.sin(math.pi * min(1, t * 1.5 + 0.12))) * (1 - max(0, t - 0.3) / 0.7) ** 0.86 * R.uniform(0.93, 1.07) + 0.012
        for s in (-1, 1):
            side = V((s, 0, 0)); d = (side * 1.0 + ax * (0.22 + 0.55 * t) + Z * R.uniform(-0.12, 0.16)).normalized(); c = mul(mix(col, mix(col, (0.16, 0.2, 0.04), 0.8), max(0, 0.35 - t) * R.uniform(0.2, 1.6)), R.uniform(0.85, 1.12))
            sub = S.curve(q + ax * (0.004 * s), d, lp, ax * 1.6 - Z * 0.8, 7, 0.01, R); M.stem(sub, 0.0014, 0.0005, S_)
            m = max(3, int(lp / 0.0105))
            for j in range(m):
                u = (j + 0.6) / m; a = min(6, int(u * 7)); q2 = sub[a].lerp(sub[a + 1], u * 7 - a); d2 = (sub[a + 1] - sub[a]).normalized(); nrm = d2.cross(ax).normalized()
                for s2 in (-1, 1):
                    pd = (ax * s2 * 1.0 + d2 * (0.35 + 0.5 * u)).normalized(); l2 = (0.026 * (1 - u) ** 0.65 + 0.004) * (0.55 + 0.45 * lp / wide) * R.uniform(0.9, 1.1)
                    leaf(M, q2, pd, Z, l2, l2 * 0.52, mul(c, R.uniform(0.92, 1.08)), prof=lambda t: (1 - t ** 2.6) * 0.95 + 0.05, fold=0.18, bend=0.25, n=3, serr=0.12)
            # tip of the pinna
            leaf(M, sub[-1], d, Z, 0.012, 0.005, c, n=2)
    return pts


def fern(R, dry=False):
    M = S.Mesh(); G = (0.055, 0.125, 0.026); B = (0.17, 0.085, 0.032)
    frond(M, R, -0.25, 0.97, B if dry else G, 0.2); frond(M, R, 0.25, 0.93, mul(B, 0.8) if dry else (0.075, 0.13, 0.024), 0.215)
    return M, 1.0


# ---------------------------------------------------------------- dwarf bamboo
def sasa(R, n=13, H=(0.45, 0.86), size=1.0, spread=0.16):
    M = S.Mesh(); DK = (0.036, 0.085, 0.024); CR = (0.42, 0.37, 0.22)
    for i in range(n):
        x = R.uniform(-spread, spread); h = R.uniform(*H); lean = x * 1.6 + R.uniform(-0.28, 0.28); z = R.uniform(-0.18, 0.2)
        pts = S.curve(V((x, 0, z)), V((lean, 1, R.uniform(-0.15, 0.25))), h * 0.86, V((lean * 0.7, -0.1, 0.1)), 9, 0.012, R); M.stem(pts, 0.0034, 0.0018, (0.13, 0.14, 0.05))
        k = R.randint(5, 8); az = R.random() * 6.28; old = R.random()
        for j in range(k):
            t = 0.5 + 0.5 * (j + 0.4) / k; a = min(8, int(t * 9)); q = pts[a].lerp(pts[min(9, a + 1)], t * 9 - a); ax = (pts[min(9, a + 1)] - pts[a]).normalized(); az += 2.4
            d = (V((math.cos(az), 0, math.sin(az) * 0.8 + 0.15)) * R.uniform(0.75, 1.1) + ax * R.uniform(0.25, 0.75)).normalized(); l = R.uniform(0.16, 0.25); w = l * R.uniform(0.17, 0.22)
            c = mul(mix(DK, (0.07, 0.13, 0.03), R.random()), R.uniform(0.8, 1.15)); e = mix(c, CR, 0.75 * (old > 0.35) * R.uniform(0.5, 1))
            leaf(M, q, d, (Y * 0.6 + Z * 0.7), l, w, c, edge=e, rib=mix(c, (0.2, 0.24, 0.09), 0.5), prof=lambda t: min(1, t * 5 + 0.15) * (1 - t ** 3.2) + 0.01, fold=0.22, bend=R.uniform(0.35, 1.0), n=7)
    return M, size


# ---------------------------------------------------------------- grasses
def grass(R, n, L, size, cols, spread=0.1, w=0.0052, arch=1.2, plumes=0):
    M = S.Mesh()
    for i in range(n):
        x = R.gauss(0, spread); z = R.gauss(0, spread * 0.8); l = R.uniform(*L); out = V((x * 3 / max(spread * 10, 0.4) + R.uniform(-0.35, 0.35), 0, z * 2 + R.uniform(-0.3, 0.45))); c = mul(R.choice(cols), R.uniform(0.75, 1.2))
        d = (Y + out * R.uniform(0.3, 0.8)).normalized(); up = (out * -1 + Y * 0.2 + V((0, 0, 0.001))).normalized()
        q = V((x, 0, z)); pts = S.curve(q, d, l, (out * 0.7 - Y * arch * R.uniform(0.2, 1.2)) / max(l, 0.3), 9, 0.012, R); b = len(M.v)
        for k, p in enumerate(pts):
            t = k / 9; ax = (pts[min(9, k + 1)] - pts[max(0, k - 1)]).normalized(); sd = ax.cross(V((0.35 * math.sin(i), 0.1, 1))).normalized(); hw = w * 0.5 * (1 - t ** 2.2) * (0.6 + min(1, t * 4) * 0.4) + 0.0004; cc = mul(mix(mul(c, 0.55), c, min(1, t * 2.5)), 1 + 0.25 * t)
            M.v += [p - sd * hw, p + Z * hw * 0.35, p + sd * hw]; M.c += [cc, mul(cc, 1.12), cc]
        for k in range(9):
            a = b + k * 3; M.f += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    for i in range(plumes):
        x = R.gauss(0, spread * 0.7); l = R.uniform(0.86, 0.98) * size; lean = R.uniform(-0.3, 0.3); pts = S.curve(V((x, 0, R.uniform(-0.1, 0.1))), V((lean, 1, 0)), l * 0.84, V((lean * 0.25, 0, 0.05)), 10, 0.006, R); M.stem(pts, 0.003, 0.0014, (0.25, 0.2, 0.1))
        for j in range(16):      # the plume: long silky racemes nodding to one side
            q = pts[8].lerp(pts[10], j / 16); s = 1 if lean > 0 else -1; d = V((s * R.uniform(0.1, 0.9), 1, R.uniform(-0.4, 0.4))); r = S.curve(q, d, R.uniform(0.16, 0.26), V((s * 1.6, -1.4, 0)), 6, 0.03, R); M.stem(r, 0.0011, 0.0005, (0.36, 0.3, 0.2))
            for k in range(46): u = k / 46 * 5.99; a = int(u); p = r[a].lerp(r[a + 1], u - a); dv = V((R.uniform(-1, 1), R.uniform(-0.4, 1), R.uniform(-1, 1))).normalized(); M.needle(p, dv, dv.cross(V((0.3, 0.4, 0.86))).normalized(), 0.012, 0.0007, mul((0.5, 0.43, 0.33), R.uniform(0.7, 1.1)))
    return M, size


# ---------------------------------------------------------------- shrubs, climbers
def twigs(M, R, p, d, L, depth, tips, r=0.006, col=(0.09, 0.075, 0.04), spread=0.9, up=0.5):
    pts = S.curve(p, d, L, Y * up, 6, 0.05, R); M.stem(pts, r, r * 0.55, col)
    if depth == 0: tips.append((pts[-1], (pts[-1] - pts[-2]).normalized(), pts)); return
    for i in range(R.randint(2, 3)):
        k = R.randint(3, 6); a = R.random() * 6.28; twigs(M, R, pts[k], (d.normalized() + V((math.cos(a), R.uniform(0, 0.4), math.sin(a))) * spread), L * R.uniform(0.55, 0.8), depth - 1, tips, r * 0.6, col, spread, up)


def aoki(R):      # Aucuba japonica: whorls of large glossy toothed leaves, red berries
    M = S.Mesh(); tips = []; G = (0.038, 0.105, 0.026)
    for i in range(14): twigs(M, R, V((R.uniform(-0.1, 0.1), 0, R.uniform(-0.1, 0.1))), V((R.uniform(-0.95, 0.95), 1, R.uniform(-0.4, 0.7))), R.uniform(0.34, 0.5), 1, tips, 0.007, (0.06, 0.1, 0.035), 0.75, 0.9)
    for q, d, pts in tips:
        az = R.random() * 6.28; n = R.randint(6, 9); c0 = mul(mix(G, (0.075, 0.14, 0.03), R.random() * 0.8), R.uniform(0.85, 1.15))
        for j in range(n):
            az += 2.4; h = j / n; dd = (V((math.cos(az), 0, math.sin(az))) + d * (0.15 + 0.9 * h)).normalized(); l = R.uniform(0.12, 0.17) * (1 - 0.25 * h)
            leaf(M, q - d * 0.06 * (1 - h), dd, (Y + Z * 0.3 + d), l, l * 0.42, mul(c0, R.uniform(0.9, 1.1) * (0.9 + 0.35 * h)), rib=mix(c0, (0.16, 0.22, 0.08), 0.6), fold=0.2, bend=R.uniform(0.2, 0.8), n=8, serr=0.07)
        if R.random() < 0.3:
            for k in range(7):
                p = q + V((R.uniform(-1, 1), R.uniform(-0.6, 0.6), R.uniform(0, 1))) * 0.025; a = R.random() * 6.28
                for m in range(10): dv = V((math.sin(m) * math.cos(m * 2.4 + a), math.cos(m), math.sin(m) * math.sin(m * 2.4 + a))).normalized(); M.needle(p, dv, dv.cross(V((0.3, 0.4, 0.86))).normalized(), 0.007, 0.0035, (0.32, 0.018, 0.012))
    return M, 1.2


def shrub(R, G=(0.05, 0.095, 0.026), ls=0.045, size=1.2):      # Eurya / camellia-like: small evergreen leaves in flat rows
    M = S.Mesh(); tips = []
    for i in range(8): twigs(M, R, V((R.uniform(-0.06, 0.06), 0, R.uniform(-0.06, 0.06))), V((R.uniform(-1.0, 1.0), 1, R.uniform(-0.6, 0.8))), R.uniform(0.36, 0.5), 2, tips, 0.007, (0.1, 0.08, 0.05), 0.85, 0.5)
    for q, d, pts in tips:
        c0 = mul(mix(G, (0.1, 0.13, 0.03), R.random() * 0.7), R.uniform(0.75, 1.2)); sd = d.cross(Z).normalized()
        for j in range(16):
            t = j / 16 * 5.99; a = int(t); p = pts[a].lerp(pts[a + 1], t - a); s = 1 if j % 2 else -1; dd = (sd * s + d * R.uniform(0.4, 1) + Z * R.uniform(-0.2, 0.6)).normalized(); l = ls * R.uniform(0.75, 1.2)
            leaf(M, p, dd, (Z + Y * 0.8), l, l * 0.44, mul(c0, R.uniform(0.85, 1.15)), rib=mix(c0, (0.15, 0.2, 0.07), 0.45), fold=0.25, bend=0.3, n=4)
    return M, size


def ivy(R):      # climbing / hanging mass for retaining walls: fills the lower cell, ragged fingers above
    M = S.Mesh()
    for i in range(26):
        x = R.uniform(-0.5, 0.5); L = R.uniform(0.35, 1.0) * (1.0 - abs(x) * 0.7); pts = S.curve(V((x, 0, 0)), V((R.uniform(-0.3, 0.3), 1, 0)), L, V((R.uniform(-0.6, 0.6), 0.2, 0)), 14, 0.05, R); M.stem(pts, 0.003, 0.0012, (0.1, 0.075, 0.045))
        n = int(L * 62)
        for j in range(n):
            t = (j + R.random()) / n * 13.99; a = int(t); p = pts[a].lerp(pts[a + 1], t - a); an = R.random() * 6.28; dd = V((math.cos(an), math.sin(an) * 0.8 - 0.35, R.uniform(0.15, 0.5))).normalized(); st = p + dd * R.uniform(0.02, 0.05); l = R.uniform(0.035, 0.062); c = mul(mix((0.032, 0.075, 0.024), (0.07, 0.115, 0.032), R.random()), R.uniform(0.8, 1.2))
            leaf(M, st, dd, (Z + Y * 0.35), l, l * 0.98, c, rib=mix(c, (0.2, 0.24, 0.12), 0.6), prof=lambda t: (0.75 if t < 0.08 else 1.0 if t < 0.3 else (1 - t) * 0.95 + (0.18 if 0.45 < t < 0.6 else 0)), fold=0.12, bend=0.35, n=6)
    return M, 1.0


def kudzu(R):      # kudzu: heaped trifoliate leaves spilling over a slope
    M = S.Mesh()
    for i in range(210):
        x = R.gauss(0, 0.3); top = 0.92 * (1 - min(1, abs(x) / 0.78) ** 2.2) + 0.05
        if top < 0.08 or abs(x) > 0.74: continue
        y = R.random() ** 0.8 * top; z = (1 - y / 1.0) * 0.25 + R.uniform(-0.1, 0.12); p = V((x, y, z)); s = R.uniform(0.75, 1.15); c = mul(mix((0.052, 0.115, 0.024), (0.12, 0.17, 0.035), R.random() ** 1.6), R.uniform(0.8, 1.15) * (0.7 + 0.35 * y)); an = R.uniform(-1.2, 1.2) + (0 if R.random() < 0.8 else 3)
        d0 = V((math.sin(an), math.cos(an) * 0.45 - 0.35, 0.35)); up = (Z * 1.1 + Y * 0.75).normalized(); sd = d0.cross(up).normalized()
        for k, dv in enumerate((d0, d0 * 0.45 + sd, d0 * 0.45 - sd)): leaf(M, p + (d0.normalized() * 0.045 if k == 0 else V((0, 0, 0))), dv, up, 0.15 * s, 0.135 * s, mul(c, R.uniform(0.92, 1.08)), rib=mix(c, (0.2, 0.26, 0.09), 0.5), prof=lambda t: math.sin(math.pi * min(1, t * 0.82 + 0.18)) ** 0.6 * (1 if t < 0.85 else 0.6), fold=0.16, bend=0.55, n=6)
    for i in range(26): S_ = S.curve(V((R.uniform(-0.6, 0.6), R.uniform(0, 0.6), 0.1)), V((R.uniform(-1, 1), 0.4, 0.2)), 0.5, V((0, -1.2, 0)), 8, 0.08, R); M.stem(S_, 0.0025, 0.0015, (0.1, 0.09, 0.04))
    return M, 1.6


def weeds(R):      # what grows in a gravel yard: a few rosettes, thin stalks, grass
    M, _ = grass(R, 90, (0.12, 0.42), 0.6, [(0.075, 0.115, 0.035), (0.11, 0.13, 0.04), (0.2, 0.17, 0.08)], 0.11, 0.0036, 1.0)
    for i in range(7):
        x = R.uniform(-0.17, 0.17); h = R.uniform(0.2, 0.5); pts = S.curve(V((x, 0, R.uniform(-0.05, 0.1))), V((R.uniform(-0.3, 0.3), 1, 0.1)), h, Y * 0.2, 9, 0.03, R); M.stem(pts, 0.0026, 0.0012, (0.1, 0.11, 0.04)); az = 0
        for j in range(18):
            t = (j + 0.5) / 18 * 8.99; a = int(t); p = pts[a].lerp(pts[a + 1], t - a); az += 2.4; l = 0.06 * (1 - 0.6 * j / 18) * R.uniform(0.7, 1.2); c = mul((0.07, 0.115, 0.034), R.uniform(0.8, 1.25)); leaf(M, p, V((math.cos(az), 0.35, math.sin(az) + 0.2)), Y + Z * 0.5, l, l * 0.34, c, rib=mul(c, 1.3), bend=0.6, n=4, serr=0.1)
        if i < 3:
            for k in range(26): dv = V((R.uniform(-1, 1), R.uniform(-0.2, 1), R.uniform(-1, 1))).normalized(); p = pts[-1] + dv * R.uniform(0.0, 0.022); M.needle(p, dv, dv.cross(V((0.3, 0.4, 0.86))).normalized(), 0.008, 0.0022, (0.42, 0.4, 0.34) if i else (0.4, 0.3, 0.08))
    return M, 0.68


# ---------------------------------------------------------------- mats seen from above (alpha fades towards the rim)
def inside(R, r, rim=0.72):
    """random point of a ragged disc; None = thinned out near the rim"""
    a = R.random() * 6.2832; d = math.sqrt(R.random()); lim = 0.78 + 0.22 * noise.noise(V((math.cos(a) * 1.7, math.sin(a) * 1.7, r * 9)))
    if d > lim or (d > rim * lim and R.random() < (d / lim - rim) / (1 - rim)): return None
    return V((math.cos(a) * d * r, math.sin(a) * d * r, 0))


def litter(R, sprays, cones, green=0):      # what lies under cedars: shed brown sprays, needles, twigs, cones
    M = S.Mesh()
    for i in range(sprays):
        p = inside(R, 0.6);
        if p is None: continue
        a = R.random() * 6.28; k = R.uniform(0.55, 1.15); col = mul(R.choice([(0.17, 0.078, 0.032), (0.13, 0.06, 0.027), (0.21, 0.11, 0.05), (0.1, 0.055, 0.03)]), k) if i >= green else (0.075, 0.1, 0.03)
        S.spray(M, R, p + Z * (0.004 + i * 0.0005), V((math.cos(a), math.sin(a), 0)), Z, R.uniform(0.16, 0.34), dens=760, col=col, tip=(1.15, 1.1, 1.05), bare=R.uniform(0, 0.45), needle=0.0115, w0=0.0012, sp1=0.03, sp2=0.024)
    for i in range(1500):
        p = inside(R, 0.6)
        if p is None: continue
        a = R.random() * 6.28; d = V((math.cos(a), math.sin(a), 0)); M.needle(p, d, d.cross(Z), R.uniform(0.008, 0.016), 0.0011, mul((0.16, 0.08, 0.035), R.uniform(0.5, 1.3)))
    for i in range(16):
        p = inside(R, 0.55)
        if p is None: continue
        a = R.random() * 6.28; M.stem(S.curve(p + Z * 0.006, V((math.cos(a), math.sin(a), 0)), R.uniform(0.1, 0.4), V((R.uniform(-1, 1), R.uniform(-1, 1), 0)), 7, 0.03, R), 0.0035, 0.0015, mul((0.12, 0.085, 0.055), R.uniform(0.6, 1.2)))
    for i in range(cones):
        p = inside(R, 0.5)
        if p is None: continue
        p = p + Z * 0.012; c = mul((0.13, 0.075, 0.04), R.uniform(0.7, 1.2))
        for m in range(70): t = (m + 0.5) / 70; ph = math.acos(1 - 2 * t); th = m * S.GOLD; dv = V((math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), math.cos(ph))); M.needle(p + dv * 0.006, dv, dv.cross(V((0.3, 0.4, 0.86))).normalized(), 0.0075, 0.0024, mul(c, R.uniform(0.7, 1.3)))
    return M, 1.24


def leaves(R, n=150):      # fallen leaves of the few broad-leaved trees
    M = S.Mesh(); C = [(0.2, 0.105, 0.045), (0.15, 0.075, 0.035), (0.26, 0.16, 0.06), (0.11, 0.06, 0.035), (0.24, 0.09, 0.035), (0.3, 0.22, 0.09)]
    for i in range(n):
        p = inside(R, 0.6)
        if p is None: continue
        a = R.random() * 6.28; l = R.uniform(0.05, 0.1); c = mul(R.choice(C), R.uniform(0.6, 1.15)); tilt = V((R.uniform(-0.5, 0.5), R.uniform(-0.5, 0.5), 1))
        leaf(M, p + Z * (0.004 + i * 0.0003), V((math.cos(a), math.sin(a), R.uniform(-0.1, 0.25))), tilt, l, l * R.uniform(0.42, 0.62), c, rib=mul(c, 1.35), fold=R.uniform(-0.3, 0.5), bend=R.uniform(-0.7, 0.9), n=7, serr=0.04)
    return M, 1.24


def moss(R):      # cushions of short shoots
    M = S.Mesh(); cush = [(inside(R, 0.42, 1.0) or V((R.uniform(-0.25, 0.25), R.uniform(-0.25, 0.25), 0)), R.uniform(0.07, 0.17)) for _ in range(30)]
    for i in range(52000):
        p, r = cush[i % len(cush)]; a = R.random() * 6.28; d = math.sqrt(R.random()); q = p + V((math.cos(a), math.sin(a), 0)) * r * d
        k = noise.noise(q * 9) * 0.5 + 0.5; h = r * 0.35 * math.sqrt(max(0, 1 - d * d)); q = q + Z * h
        dv = (V((math.cos(a) * d, math.sin(a) * d, 0.9)) + V((R.uniform(-1, 1), R.uniform(-1, 1), 0)) * 0.55).normalized(); c = mul(mix((0.05, 0.085, 0.014), (0.135, 0.16, 0.028), k * 0.7 + R.random() * 0.4), R.uniform(0.7, 1.2))
        M.needle(q, dv, dv.cross(V((0.3, 0.4, 0.86))).normalized(), R.uniform(0.011, 0.02), 0.0036, c)
    return M, 1.1


GR = [(0.075, 0.125, 0.032), (0.1, 0.14, 0.036), (0.065, 0.1, 0.03)]; ST = [(0.26, 0.2, 0.1), (0.2, 0.15, 0.075), (0.3, 0.25, 0.14)]
CELLS = {
    'fern': (lambda R: fern(R), 0), 'fernd': (lambda R: fern(R, True), 0), 'sasa': (lambda R: sasa(R, 17, (0.5, 0.95), 1.25, 0.17), 0), 'sasa2': (lambda R: sasa(R, 26, (0.3, 0.72), 1.3, 0.24), 0),
    'grass': (lambda R: grass(R, 210, (0.16, 0.56), 0.74, GR * 3 + ST[:1], 0.085), 0), 'grassd': (lambda R: grass(R, 210, (0.14, 0.52), 0.72, GR + ST * 2, 0.085), 0), 'susuki': (lambda R: grass(R, 200, (0.7, 1.75), 2.0, GR * 2 + ST, 0.09, 0.011, 1.5, 7), 0), 'weeds': (lambda R: weeds(R), 0),
    'aoki': (lambda R: aoki(R), 0), 'shrub': (lambda R: shrub(R), 0), 'ivy': (lambda R: ivy(R), 0), 'kudzu': (lambda R: kudzu(R), 0),
    'litter': (lambda R: litter(R, 34, 5), 1), 'litter2': (lambda R: litter(R, 13, 9, 1), 1), 'leaves': (lambda R: leaves(R), 1), 'moss': (lambda R: moss(R), 1),
}
if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; PX = int(argv[1]) if len(argv) > 1 else 512; os.makedirs(OUT, exist_ok=True)
    for name in (argv[2].split(',') if len(argv) > 2 else CELLS):
        f, top = CELLS[name]; M, size = f(random.Random(sum(map(ord, name)) * 7)); S.render(M, size, name, OUT, PX, 0.05 if top else 0.07, 48, bool(top))
