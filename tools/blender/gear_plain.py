# The plain equipment. Blender -b --factory-startup --python tools/blender/gear_plain.py -- bp_tac [look] [S=2048]
# White, green and blue pieces: 15 of them. Own designs (no outside drawings). They must stay quieter than purple, gold and red: cloth, webbing and moulded plastic, printed labels, no crest in metal.
#   white  undyed canvas, bleached webbing, light plastic    肩掛け · 雀 · 薄衣 · 軽量帽 · キャップ · 腰ポーチ · 燕巣
#   green  moss green cloth and webbing                      戦術バッグ · 蓑虫 · ソフト · 胸リグ · 升
#   blue   navy or slate blue cloth, the first hard plates   番犬 · 盾 · 防弾帽
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gear_kit import *
import gear_parts
from gear_packs import molle, arch, RAY
from gear_packs2 import Pk, zipper, cordm, D, BK
from gear_plates import Body, sleeve, collar, arm, afr, radio
from gear_plates2 import arm_plates, curved_
from gear_rigs import Rg
from gear_helms import lens
full = gear_parts.plate
WEBW = (0.300, 0.285, 0.245); GWEB = (0.036, 0.052, 0.023)
def white(tag, c, web=WEBW, **k): return sewn(tag, c, web=web, **{**dict(pale=1.45, thread=(0.50, 0.47, 0.40), weave='canvas', p=0.0022, scuff=0.20, crease=0.0022, dirt=0.42, dirtc=(0.085, 0.068, 0.046)), **k})
def green(tag, c, **k): return sewn(tag, c, **{**dict(web=GWEB, pale=2.0, thread=(0.20, 0.25, 0.10), scuff=0.20, crease=0.0022), **k})
def blue(tag, c, **k): return sewn(tag, c, **{**dict(pale=2.0, scuff=0.16, crease=0.0020, dirt=0.24), **k})
def tag_(G, t, name, img, c, w, h, at, n=D, lift=0.0006, base=(0.05, 0.05, 0.045), th=0.0026, r=0.003, mat=None, **k):
    """Printed or woven label laid on a surface, its print with it."""
    q, nn = G.on(t, at, n); m = mat or cloth(name, base, 'canvas', p=0.0015, crease=0, fade=0.2, scuff=0.1, decals=[dict(img=dec(img), at=tuple(q), n=tuple(nn), w=w, h=h, rough=0.8, relief=0.0004, worn=0.08, depth=0.06, ncos=0.2, **k)]); o = G.board(rect(w * 1.03, h * 1.06, r, 3), th, m, bev=0.0007, step=0.0105); G.drape(o, t, tuple(nn), lift=lift, at=tuple(q)); return o


# ================================================================== packs
# ------------------------------------------------------------------ タクティカルパック (緑): one sack, one pocket, shock cord laced over the front
def bp_tac():
    C = (0.060, 0.080, 0.036); M = green('tc', C); pl = poly('pltc', (0.030, 0.034, 0.026)); P = Pk('bp_tac', 201, M, pl, cordm('cotc', (0.090, 0.130, 0.045)), gain=0.88); G, put = P.G, P.put
    o, T = P.bag((0, 0.250, 0.082), (0.276, 0.446, 0.160), M.cl, (0.070, 0.030), r=0.030, pin=0.8, shape=lambda x, y, z, p: Vector((p.x * (1 - 0.05 * max(0, y)), p.y, p.z - 0.020 * max(0, y) ** 2 * (z > 0))))
    for zz in (0.086,): G.strip([(x, y, z) for x, y, z in arch(0.145, 0.190, 0.478, 0.072, zz)], 0.0155, P.zip, T, ds=0.0100, curve=False, lift=0.0014)
    for zz in (0.072, 0.100): G.strip([(x, y, z) for x, y, z in arch(0.145, 0.190, 0.477, 0.072, zz)], 0.0080, M.bind, T, ds=0.0100, curve=False, lift=0.0002)
    for dx, tl in ((-0.012, 0.06), (0.010, -0.06)): P.hang(T, (dx, 0.50, 0.090), (0, 1, 0.55), tl)
    b, tb = P.bag((0, 0.122, 0.184), (0.220, 0.190, 0.072), M.cl2, (0.036, 0.026), r=0.024, dens=1.1); P.azip(tb, 0, 0.070, 0.196, 0.092, 0.030); P.hang(tb, (-0.008, 0.198, 0.5), D, 0.05)
    for y in (0.136, 0.096, 0.058): molle(G, tb, M.mol, -0.074, 0.074, y, w=0.0225, pitch=0.037)
    # loops and the cord laced through them
    K_ = []
    for s in (1, -1):
        G.strip([(s * 0.084, y, 0.5) for y in (0.400, 0.360, 0.310, 0.262, 0.236)], 0.0180, M.mol, T, D, ds=0.0080, curve=False, bulge=(0.032, 0.0030))
        K_.append([G.on(T, (s * 0.074, y, 0.5), D)[0] + Vector((0, 0, 0.0052)) for y in (0.252, 0.284, 0.316, 0.348, 0.380)])
    for a in (0, 1):
        L = []
        for i in range(5):
            p = K_[(i + a) % 2][i]; L.append(p)
            if i < 4: q = K_[(i + a + 1) % 2][i + 1]; m = (p + q) / 2; h = G.on(T, (m.x, m.y, 0.5), D)[0]; L.append(Vector((m.x, m.y, max(m.z, h.z + 0.0045 + 0.0035 * a))))
        G.tube(L, 0.0021, P.cord, seg=7)
    tl_ = G.on(T, (0, 0.386, 0.5), D)[0] + Vector((0, 0, 0.0050)); put('lock', lambda: [G.lathe([(0.0066, -0.010), (0.0080, -0.008), (0.0080, 0.008), (0.0066, 0.010)], (0, 0, 0), 'y', pl, seg=16)], T_(tl_)); G.tube([K_[0][4], tl_, K_[1][4]], 0.0021, P.cord, seg=7)
    tag_(G, T, 'tgtc', 'tape_tac2', C, 0.088, 0.0230, (0, 0.428, 0.5))
    # open side pockets with elastic hems, a strap above each
    sb = G.soft((0.1480, 0.128, 0.082), (0.036, 0.190, 0.118), M.cl2, r=0.013, res=0.0105, slack=0.10, press=0.0011, hold=(), rough=0.010, pin=0.75); G.mir(sb); ts = G.tree(sb); G.mir(P.sew(ts, [(0.4, 0.212, z) for z in (0.032, 0.058, 0.084, 0.110, 0.132)], M.web2, 0.0150, d=(1, 0, 0)))
    for s in (1, -1):
        st = G.strip([(0.34 * s, 0.316, 0.014), (0.34 * s, 0.312, 0.060), (0.34 * s, 0.306, 0.105), (0.155 * s, 0.302, 0.205), (0.100 * s, 0.300, 0.400)], 0.0235, M.web, T, RAY(0.07), ds=0.0105, taut=30, lift=0.0014, th=0.0024); put('trt', P.tri(0.0235), P.on(G.tree(st), (0.4 * s, 0.311, 0.072), (s, 0, 0)))
    P.handle(0.478, x=0.040, z=0.022, h=0.030); P.back(0.124, 0.034, 0.462); P.harness((0.122, 0.058, 0.004), cover=M.cl2, width=0.052, thick=0.016); return G


# ------------------------------------------------------------------ ロールトップパック「蓑虫」(緑): a long dry bag, its mouth rolled shut, clad in rows of cloth strips like the case of a bagworm
def bp_roll():
    C = (0.054, 0.074, 0.040); M = green('ro', C, weave='ripstop', p=0.0024, crease=0.0030, scuff=0.16); pl = poly('plro', (0.030, 0.034, 0.028)); P = Pk('bp_roll', 202, M, pl, cordm('coro', (0.10, 0.14, 0.05)), gain=0.90); G, put = P.G, P.put
    coat = cloth('coatro', (0.042, 0.060, 0.035), 'ripstop', p=0.0024, rough=0.50, bump=0.00025, wdark=0.28, fade=0.4, fadec=(0.13, 0.18, 0.09), crease=0.0034, creasesc=17, scuff=0.14, dirt=0.24)
    o, T = P.bag((0, 0.222, 0.090), (0.228, 0.520, 0.166), coat, (0.016, 0.060), r=0.062, slack=0.12, pin=0.70, res=0.0115, shape=lambda x, y, z, p: Vector((p.x, p.y, 0.000 + p.z * (1 - 0.42 * ease_((y - 0.62) / 0.38)) )))
    # the roll
    n = 46; turns = 2.45; rr = lambda i, e: 0.0062 + 0.0225 * i / n + e
    sp = [(rr(i, 0.0022) * math.sin(-TAU * turns * i / n + 2.7), rr(i, 0.0022) * math.cos(-TAU * turns * i / n + 2.7)) for i in range(n + 1)] + [(rr(i, -0.0022) * math.sin(-TAU * turns * i / n + 2.7), rr(i, -0.0022) * math.cos(-TAU * turns * i / n + 2.7)) for i in range(n, -1, -1)]
    ro = G.loft([[(x, 0.506 + a * (1 + 0.05 * math.sin(x * 60)), 0.088 + b * 1.20) for a, b in sp] for x in [lerp(-0.1240, 0.1240, k / 12) for k in range(13)]], coat, sharp=50, dens=0.9); TR = G.tree(o, ro)
    for s in (1, -1):                                                # straps over the roll
        st = G.strip([(s * 0.062, 0.415, 0.5), (s * 0.062, 0.450, 0.5), (s * 0.062, 0.485, 0.5), (s * 0.062, 0.520, 0.28), (s * 0.062, 0.560, 0.088), (s * 0.062, 0.520, -0.08)], 0.0210, M.web, TR, lambda p: D if p[2] > 0.4 else (0, p[1] - 0.49, p[2] - 0.088), ds=0.0095, taut=14, lift=0.0014, th=0.0024); put('srr', lambda: sr(G, pl, 0.0210), P.on(G.tree(st), (s * 0.062, 0.446, 0.5), lift=0.0010) @ R90)
    # strips of old cloth in rows, each row over the one below; three greens
    mm = [cloth(f'stro{i}', c, 'canvas', p=0.0026, crease=0.0018, scuff=0.25, fade=0.6, dirt=0.35) for i, c in enumerate(((0.060, 0.088, 0.034), (0.090, 0.105, 0.045), (0.040, 0.066, 0.028)))]; RN = random_(7)
    for j in range(5):
        y0 = 0.140 + 0.058 * j; G.strip([(0.3 * math.sin(a), y0 - 0.004, 0.07 + 0.3 * math.cos(a)) for a in [RAD(d) for d in range(-84, 85, 6)]], 0.0110, M.bind, T, lambda p: (p[0], 0, p[2] - 0.07), ds=0.0115, curve=False, lift=0.0060)
        for i in range(8):
            a = RAD(-76 + 21.7 * i + (j % 2) * 7 + RN.uniform(-2, 2)); L = 0.074 + RN.uniform(-0.010, 0.014); dv = RN.uniform(-0.05, 0.05); f = lambda t, a=a, dv=dv: (0.3 * math.sin(a + dv * t), y0 - L * t, 0.07 + 0.3 * math.cos(a + dv * t)); P_ = []
            for k in range(6): q, nn = G.on(T, f(k / 5), (math.sin(a), 0, math.cos(a))); P_.append(q + nn * (0.0035 + 0.0085 * (k / 5) ** 1.5 + 0.0012 * (i % 2)))
            G.strip(P_, 0.0270 + RN.uniform(-0.004, 0.004), mm[RN.randrange(3)], nrm=(math.sin(a), 0.1, math.cos(a)), th=0.0017, ds=0.014)
    P.round(T, 0.392, 0.115, 0.170, w=0.0210, side=True, drop=0.0, key='r') if 0 else None
    ts = P.round(T, 0.034, 0.108, 0.170, w=0.0230, side=True, drop=0.006, key='r'); tag_(G, T, 'tgro', 'tape_mino', C, 0.098, 0.0256, (0, 0.394, 0.5), base=(0.030, 0.050, 0.026))
    P.handle(0.448, x=0.030, z=0.010, h=0.024, w=0.022) if 0 else None; P.back(0.100, 0.006, 0.452); P.harness((0.096, 0.040, 0.004), cover=M.cl2, width=0.050, thick=0.016, x0=0.078); return G
def random_(s): import random; return random.Random(s)


def around(pts, ds=0.011):
    """Course of a band round the body (pack places: the wearer's middle is z = -0.125), with its outward normals."""
    PP = smooth_path(pts, ds); n = len(PP) - 1
    def N_(t): p = PP[min(n, max(0, round(t * n)))]; b = Vector((p.x, 0, (p.z + 0.125) * 1.5)).normalized(); k = ease_((p.y - 0.425) / 0.075); return (b * (1 - k) + Vector((0, 1, 0)) * k).normalized()
    return PP, N_


# ------------------------------------------------------------------ スリングバッグ (白): a canvas satchel on one strap
def bp_sling():
    C = (0.270, 0.240, 0.190); M = white('sl', C, web=(0.345, 0.325, 0.275)); pl = gunmetal('plsl', (0.130, 0.128, 0.120)); P = Pk('bp_sling', 203, M, pl, cordm('cosl', (0.30, 0.25, 0.17)), gain=0.92); G, put = P.G, P.put
    w, h, d = 0.276, 0.212, 0.086; o, T = P.bag((0, 0.205, 0.046), (w, h, d), M.cl, (0.010, 0.046), r=0.022, slack=0.11, pin=0.75)
    # flap: comes from behind, rounded below
    def ring(y, z, k, oy, oz): a = (w * 0.5 + 0.0016) * k; return [(-a, y, z), (-a * 0.96, y + oy, z + oz), (a * 0.96, y + oy, z + oz), (a, y, z), (a * 0.96, y - 0.0014 * (oz != 0), z - 0.0012), (-a * 0.96, y - 0.0014 * (oz != 0), z - 0.0012)]
    t = 0.311; fl = G.loft([ring(*q) for q in ((t - 0.020, 0.003, 1, 0.0035, 0), (t + 0.0030, 0.006, 1, 0.0045, 0), (t + 0.0034, d * 0.5, 1, 0.0045, 0.001), (t - 0.002, d * 0.86, 1, 0.0038, 0.0025), (t - 0.012, d + 0.004, 1, 0.0020, 0.0040), (t - 0.040, d + 0.0085, 1, 0.0004, 0.0042), (t - 0.082, d + 0.0100, 1, 0, 0.0042), (t - 0.104, d + 0.0098, 0.965, 0, 0.0042), (t - 0.119, d + 0.0090, 0.880, 0, 0.0042), (t - 0.127, d + 0.0084, 0.760, 0, 0.0040))], M.cl2, sharp=40); TF = G.tree(fl)
    e = [(-0.131, t - 0.020), (-0.131, t - 0.080), (-0.126, t - 0.102), (-0.113, t - 0.116), (-0.098, t - 0.1215)]; e += [(0, t - 0.1215)] + [(-x, y) for x, y in e[::-1]]; P.sew(TF, even2(e, 0.012), M.bind, 0.0078)
    tag_(G, TF, 'tgsl', 'tape_sling', C, 0.066, 0.0242, (-0.074, t - 0.062, 0.5), base=(0.30, 0.28, 0.23))
    for s in (0,):                                                   # one strap with a frame buckle holds it shut
        st = G.strip([(0.030, t - 0.060, d + 0.0150), (0.030, t - 0.100, d + 0.0155), (0.030, t - 0.135, d + 0.0130), (0.030, t - 0.168, d + 0.0060)], 0.0240, M.web2, nrm=D, th=0.0026); put('rb', lambda: roller(G, pl, pl, 0.030, 0.026, 0.0021), T_((0.030, t - 0.126, d + 0.0135))); o = G.board(rect(0.030, 0.026, 0.003), 0.0026, M.web2, bev=0.0008, step=0); G.move(o, T_((0.030, t - 0.066, d + 0.0172))); q = G.boxx(0.019, 0.016, M.thr); [G.move(u, T_((0.030, t - 0.066, d + 0.0199))) for u in q]
    P.sew(T, [(x, 0.126) for x in (-0.100, -0.05, 0, 0.05, 0.100)], M.bind, 0.0078); P.sew(T, [(-0.128, 0.170, 0.5), (-0.124, 0.140, 0.5), (-0.100, 0.118, 0.5)]) if 0 else None
    o = G.board(rrect(0.240, 0.176, 0.030, 5, 0, 0.202), 0.0060, M.mesh, bev=0.0024, step=0.02, dens=0.7); G.move(o, Matrix.Rotation(PI, 4, 'Y'))
    # the strap: from the upper corner over the left shoulder, across the chest, round the right flank to the lower corner
    pts = [(-0.100, 0.285, 0.008), (-0.112, 0.360, 0.004), (-0.119, 0.450, -0.018), (-0.122, 0.508, -0.066), (-0.121, 0.514, -0.116), (-0.113, 0.474, -0.178), (-0.086, 0.410, -0.226), (-0.040, 0.330, -0.252), (0.020, 0.248, -0.262), (0.086, 0.178, -0.242), (0.140, 0.136, -0.186), (0.160, 0.120, -0.118), (0.150, 0.118, -0.050), (0.120, 0.128, 0.006)]; PP, N_ = around(pts); n = len(PP) - 1
    G.strip(PP, 0.0380, M.web, nrm=N_, th=0.0030, curve=False, edge=0.0008); i0, i1 = round(0.17 * n), round(0.44 * n); Q = PP[i0:i1 + 1]; pd = G.pad([q + N_((i0 + k) / n) * 0.0010 for k, q in enumerate(Q)], 0.0600, 0.0120, M.cl2, lambda t: N_(lerp(i0, i1, t) / n), m2=M.mesh, puff=0.05); tp = G.tree(pd)
    for dx in (-0.0240, 0.0240): G.strip([q + N_((i0 + k) / n) * 0.03 + Vector((dx, 0, 0)) for k, q in enumerate(Q)][1:-1], 0.0062, M.bind, tp, ds=0.011, curve=False, th=0.0016)
    for t_, k in ((0.640, 1),): i = round(t_ * n); A = frame(PP[i] + N_(t_) * 0.0034, N_(t_), up=PP[i - 1] - PP[i + 1]); put('sld', lambda: slide(G, pl, 0.0390, 0.0026, 0.0300, 0.0036), A @ R90)
    for i, t_ in ((2, 0), (n - 2, 1)): A = frame(PP[i] + N_(t_) * 0.0034, N_(t_), up=PP[i + 1] - PP[i - 1]); put('ftb', lambda: [G.board(rect(0.040, 0.034, 0.003), 0.0030, M.web2, bev=0.0010, step=0)] + shift(G, G.boxx(0.026, 0.022, M.thr), (0, 0, 0.0031)), A)
    return G


# ------------------------------------------------------------------ ウエストスリング「雀」(白): a small bag on a belt
def bp_waist():
    C = (0.285, 0.262, 0.215); M = white('wa', C, web=(0.345, 0.328, 0.285)); pl = poly('plwa', (0.120, 0.112, 0.098), wearc=(0.25, 0.24, 0.21)); P = Pk('bp_waist', 204, M, pl, cordm('cowa', (0.33, 0.29, 0.22)), gain=0.92); G, put = P.G, P.put; cv = lambda x: -2.1 * x * x; dk = cloth('dkwa', (0.110, 0.094, 0.072), 'canvas', p=0.0022, crease=0.0016, fade=0.5, scuff=0.2)
    bend = lambda x, y, z, p: Vector((p.x, p.y * (1 - 0.16 * x * x), p.z * (1 - 0.18 * x * x) + cv(p.x)))
    o, T = P.bag((0, 0.088, 0.046), (0.316, 0.136, 0.084), M.cl, (0.044, 0.044), r=0.026, slack=0.11, pin=0.75, shape=bend); nz = lambda x: (x * 2.2, 0.0, 1)
    b, tb = P.bag((0, 0.072, 0.096), (0.206, 0.078, 0.034), M.cl2, (0.020, 0.024), r=0.016, pin=0.75, shape=lambda x, y, z, p: Vector((p.x, p.y, p.z + cv(p.x)))); P.sew(tb, [(lerp(-0.086, 0.086, i / 14), 0.0935) for i in range(15)], P.zip, 0.0145, lift=0.0010); P.sew(tb, [(lerp(-0.090, 0.090, i / 14), 0.1035) for i in range(15)], w=0.0070); P.hang(tb, (0.080, 0.0935, 0.5), D, 0.0, L=0.040)
    for o_ in (0.0118, -0.0118): P.sew(T, [(lerp(-0.128, 0.128, i / 18), 0.1300 + o_ - 0.10 * (lerp(-0.128, 0.128, i / 18)) ** 2 * 6) for i in range(19)], w=0.0070)
    P.sew(T, [(lerp(-0.128, 0.128, i / 18), 0.1300 - 0.60 * (lerp(-0.128, 0.128, i / 18)) ** 2) for i in range(19)], P.zip, 0.0160, lift=0.0012); [P.hang(T, (dx, 0.1300, 0.5), D, tl, L=0.040) for dx, tl in ((-0.104, 0.05),)]
    tag_(G, tb, 'tgwa', 'patch_suzume', C, 0.050, 0.0366, (-0.050, 0.0660, 0.5), base=(0.12, 0.105, 0.08), r=0.004)
    # wings of the belt, belt, buckle before
    pts = [(0.128, 0.090, 0.006), (0.160, 0.094, -0.034), (0.178, 0.097, -0.090), (0.170, 0.098, -0.160), (0.128, 0.098, -0.222), (0.062, 0.098, -0.256), (0, 0.098, -0.264)]; PP, N_ = around(pts); n = len(PP) - 1; G.mir(G.strip(PP, 0.0300, M.web, nrm=N_, th=0.0030, curve=False, edge=0.0008)); k = round(0.36 * n); wg = G.pad(PP[:k], 0.0960, 0.0130, M.cl2, lambda t: N_(t * k / n), taper=lambda t: 1.0 - 0.52 * t, m2=M.mesh, puff=0.08); G.mir(wg); tw = G.tree(wg); G.mir(G.strip([q + N_(i / n) * 0.03 for i, q in enumerate(PP[1:k - 1])], 0.0300, M.web2, tw, ds=0.0105, curve=False))
    put('srw', lambda: sr(G, pl, 0.0300), frame(PP[-1] + Vector((0, 0, -0.0034)), BK)); [put('slw', lambda: slide(G, pl, 0.0310, 0.0024, 0.0240, 0.0032), frame(MXv(PP[round(0.80 * n)], s) + MXv(N_(0.80), s) * 0.0032, MXv(N_(0.80), s))) for s in (1, -1)]
    G.strip([PP[round(0.88 * n)] + N_(0.88) * 0.0045, PP[round(0.88 * n)] + N_(0.88) * 0.010 + Vector((0.002, -0.026, 0)), PP[round(0.88 * n)] + N_(0.88) * 0.008 + Vector((0.006, -0.066, 0))], 0.0290, M.web, nrm=(0.35, 0, -1), th=0.0026)
    for s in (1, -1):                                                # lashing straps at both ends of the bag
        st = G.strip([(s * 0.122, y, 0.5) for y in (0.140, 0.115, 0.088, 0.060, 0.034)], 0.0200, M.web2, T, D, ds=0.0100, taut=12, lift=0.0014, th=0.0022); put('trw', P.tri(0.0200, 0.0026), P.on(G.tree(st), (s * 0.122, 0.070, 0.5), D) @ R90)
    o = G.board(rrect(0.230, 0.100, 0.030, 5, 0, 0.088), 0.0070, M.mesh, bev=0.0026, step=0.014, dens=0.7); G.wrap(o, lambda v: Vector((-v.x, v.y, -v.z + cv(v.x) + 0.001))); return G
MXv = lambda v, s: Vector((v.x * s, v.y, v.z))


# ================================================================== armour
# ------------------------------------------------------------------ 隠匿インナーベスト「薄衣」(白): thin bleached cotton, elastic at the sides
def ar_inner():
    C = (0.345, 0.335, 0.295); M = white('in', C, web=(0.310, 0.300, 0.262), p=0.0015, scuff=0.06, crease=0.0034, dirt=0.30); G = Gear('ar_inner', seed=211); G.gain = 0.92; B = Body(G, M, 0.0); put = B.put; el = cloth('elin', (0.270, 0.262, 0.232), 'webbing', fade=0.3, crease=0.0012, creasesc=30, dirt=0.3, stitch=(-0.019, 0.019), stitchc=(0.16, 0.155, 0.14)); ve = cloth('vein', (0.150, 0.145, 0.128), 'pile', bump=0.0006, rough=0.95, fade=0.3, crease=0, dirt=0.3); B.lining(cloth('liin', (0.20, 0.195, 0.175), 'canvas', p=0.0018, crease=0.001), y0=0.062)
    half = [(0, 0.050), (0.110, 0.050), (0.138, 0.076), (0.140, 0.240), (0.120, 0.300), (0.112, 0.350), (0.116, 0.402), (0.076, 0.406), (0.062, 0.350), (0.036, 0.318), (0, 0.308)]; hb = [(x, y) for x, y in half[:8]] + [(0.060, 0.378), (0.034, 0.366), (0, 0.362)]
    for back in (False, True):
        T = B.panel(hb if back else half, M.cl, 0.0085, 0.002, back, M.bind, bw=0.0105, bev=0.0032, dome=lambda x, y: 0.0016 * abs(math.sin(PI * x / 0.034)) ** 0.5 * ease_((0.120 - abs(x)) / 0.02) * ease_((y - 0.075) / 0.02))
        q = [B.pt(x, y, 0.05, back) for x, y in even2([(-0.100, 0.072), (0.100, 0.072)], 0.0115)]; G.strip(q, 0.0036, M.seam, T, ds=0.0115, curve=False, th=0.0008)
        for s in (1, -1):                                            # velcro fields where the bands close
            for y in (0.106, 0.190): o = G.board(rect(0.046, 0.0420, 0.005, 3), 0.0020, ve, bev=0.0006, step=0.011); shift(G, [o], (s * 0.106, y, 0)); G.drape(o, T, (s * 0.55, 0, -1 if back else 1) if 0 else (0, 0, -1 if back else 1), lift=0.0002) if 0 else G.wrap(o, B.sk(0.0114, back))
    for s in (1, -1):
        for y in (0.106, 0.190):
            H = B.S.half(y); G.strip([B.S.at(s * lerp(0.100, H - 0.100, i / 22), y, 0.0128 + 0.0005 * math.sin(i * 1.7) - 0.0040 * math.sin(PI * i / 22)) for i in range(23)], 0.0460, el, nrm=lambda t, s=s, y=y, H=H: B.S.nor(s * lerp(0.100, H - 0.100, t), y), th=0.0022, curve=False)
            for u in (0.108, H - 0.108): put('vt', lambda: [G.board(rect(0.034, 0.0470, 0.006, 3), 0.0028, M.web2, bev=0.0010, step=0)] + shift(G, G.boxx(0.020, 0.034, M.thr), (0, 0, 0.0029)), B.fr(s * u, y, 0.0142))
    B.strap(M.cl2, w=0.058, x=0.096, y0=0.376, y1=0.376, o0=0.0145, th=0.0060); B.on_strap('vs', lambda: [G.board(rect(0.050, 0.040, 0.006, 3), 0.0024, ve, bev=0.0008, step=0)], 0.10, turn=False); B.on_strap('vs', None, 0.90, turn=False);
    T = G.tree(*[o for o in uniq(G) if o.get('dens') == 0.95]) if 0 else None; lb = cloth('lbin', (0.40, 0.385, 0.34), 'canvas', p=0.0013, crease=0, fade=0.1, scuff=0.05, decals=[dict(img=dec('label_inner'), at=(0.0450, 0.1440, 0.13), n=FR, w=0.0560, h=0.0355, rough=0.8, worn=0.06, depth=0.05)]); o = G.board(rect(0.0580, 0.0375, 0.002, 2, 0.0450, 0.1440), 0.0014, lb, bev=0.0004, step=0.011); G.wrap(o, B.sk(0.0125)); return G


# ------------------------------------------------------------------ ソフトアーマーベスト (緑): a waistcoat of aramid, zip in front, laced at the sides
def ar_soft():
    C = (0.064, 0.086, 0.042); M = green('so', C, scuff=0.18); G = Gear('ar_soft', seed=212); G.gain = 0.88; B = Body(G, M, 0.002); put = B.put; pl = poly('plso', (0.030, 0.034, 0.026)); zp = zipper('zpso'); cd = cordm('coso', (0.120, 0.160, 0.065)); B.lining(y0=0.040)
    R0 = [(0.0055, 0.020), (0.112, 0.020), (0.138, 0.046), (0.144, 0.250), (0.130, 0.320), (0.122, 0.372), (0.122, 0.424), (0.074, 0.430), (0.054, 0.392), (0.030, 0.366), (0.0055, 0.352)]; ch = lambda x, y: 0.0026 * abs(math.sin(PI * y / 0.036)) ** 0.5 * ease_((0.128 - abs(x)) / 0.02)
    for s in (1, -1): TF = B.panel(None, M.cl, 0.0135, 0.003, False, M.bind, closed=R0 if s > 0 else mirx(R0), r=0.008, dome=ch); G.parts[G.cur]
    fr = G.tree(*[o for o in uniq(G) if len(o.data.polygons) > 400]); TB = B.panel([(0, 0.020), (0.112, 0.020), (0.138, 0.046), (0.144, 0.250), (0.130, 0.320), (0.122, 0.372), (0.122, 0.424), (0.074, 0.430), (0.056, 0.412), (0, 0.404)], M.cl, 0.0135, 0.003, True, M.bind, dome=ch)
    bk_ = G.board(rect(0.040, 0.322, 0.002, 2, 0, 0.184), 0.0060, M.cl2, bev=0.001, step=0.0125, dens=0.6); G.wrap(bk_, B.sk(0.0060)); G.strip([B.pt(0, y, 0.0178) for y in (0.026, 0.10, 0.19, 0.27, 0.338)], 0.0185, zp, nrm=FR, th=0.0024, ds=0.011); q = cords(G, pl, cd, 0.050); A = B.fr(0.0, 0.330, 0.0208); [G.move(o, A) for o in q]
    # side: mesh gusset laced with cord
    for s in (1, -1):
        H = B.S.half(0.14); o = G.board(rect(H - 0.240, 0.200, 0.01, 3, s * H / 2, 0.142), 0.0045, M.mesh, bev=0.001, step=0.0125, dens=0.7); G.wrap(o, B.sk(0.0020)); n = 7; ua, ub = 0.1290, H - 0.1290
        for a in (0, 1): L = [(s * (ua if (i + a) % 2 else ub), 0.060 + 0.028 * i) for i in range(n)]; G.tube([B.S.at(lerp(L[i][0], L[i + 1][0], k / 7), lerp(L[i][1], L[i + 1][1], k / 7), 0.0098 + 0.0012 * a + 0.0100 * abs(2 * k / 7 - 1) ** 5) for i in range(n - 1) for k in range(7)] + [B.S.at(*L[-1], 0.0198)], 0.0022, cd, seg=7)
        for i in range(n):
            for u in (ua, ub): put('eye', lambda: [G.lathe([(0.0030, 0.0005), (0.0062, 0.0006), (0.0066, 0.0016), (0.0050, 0.0028), (0.0030, 0.0022)], (0, 0, 0), 'z', pl, seg=14, cap=False)], B.fr(s * u, 0.060 + 0.028 * i, 0.0178))
    # two flat pockets with flaps, a breast pocket, the label
    def pocket(w, h, d=0.0200):
        o = G.soft((0, 0, d / 2), (w, h, d), M.cl2, r=0.0080, res=0.0090, rxy=(0.004, 0.012), slack=0.06, press=0.0007, fold=0.0024, dens=1.05); t = G.tree(o); q = [o]; P = [(-w * 0.5, h * 0.18), (w * 0.5, h * 0.18), (w * 0.5, h * 0.54), (-w * 0.5, h * 0.54)]; f = G.board(soften(both([(0, h * 0.10), (w * 0.38, h * 0.10), (w * 0.52, h * 0.20), (w * 0.52, h * 0.55), (0, h * 0.55)]), 0.004), 0.0042, M.cl, bev=0.0014, step=0.0105); G.drape(f, t, FR, lift=0.0008); tf = G.tree(f); q += [f, G.strip([(x, y, 0.2) for x, y in even2([(-w * 0.47, h * 0.48), (-w * 0.47, h * 0.215), (-w * 0.36, h * 0.145), (w * 0.36, h * 0.145), (w * 0.47, h * 0.215), (w * 0.47, h * 0.48)], 0.0105)], 0.0050, M.seam, tf, FR, ds=0.0105, curve=False, th=0.0010)]
        pt, n_ = G.on(tf, (0, h * 0.20, 0.2), FR); b = G.lathe([(0.0068, 0), (0.0068, 0.0016), (0.0054, 0.0028), (0.0030, 0.0022), (0, 0.0022)], (0, 0, 0), 'z', pl, seg=18, cap=False); G.move(b, frame(pt, n_)); return q + [b]
    for s in (1, -1): put('pk', lambda: pocket(0.098, 0.112), B.fr(s * 0.0700, 0.0960, 0.0170))
    put('pb', lambda: pocket(0.072, 0.072, 0.0160), B.fr(-0.0720, 0.2700, 0.0170)); tag_(G, fr, 'tgso', 'tape_soft', C, 0.080, 0.0210, (0.0740, 0.2900, 0.3), base=(0.03, 0.045, 0.02)); B.molle(TB, -0.095, 0.095, (0.250, 0.210), True); tg = G.board(rect(0.150, 0.046, 0.004, 3), 0.0022, M.pile, bev=0.0006, step=0.0125); G.drape(tg, TB, BK, lift=0.0002, at=(0, 0.320, 0))
    B.strap(M.cl2, w=0.050, x=0.0980, y0=0.392, y1=0.392, o0=0.0190, th=0.0044, pad=M.cl, pw=0.084, pt=0.0150); collar(G, M, M.cl, y0=0.484, y1=0.528, gap=0.056, back=0.010, rows=1, bind=M.bind, th=0.0100); return G


REFL = lambda n='refl': hard(n, (0.46, 0.48, 0.49), rough=0.34, metal=0.25, wear=0.2, wearc=(0.20, 0.21, 0.22), wearm=0, scratch=0.35, grain=0.0003, grainsc=1400, dirt=0.28, noisec=0.10)
# ------------------------------------------------------------------ 警備用防弾ベスト「番犬」(青): slate blue, a square hard panel, reflecting bands, badge and radio of a guard
def ar_patrol():
    C = (0.054, 0.084, 0.128); M = blue('pa', C, web=(0.022, 0.030, 0.044)); G = Gear('ar_patrol', seed=213); G.gain = 0.90; B = Body(G, M, 0.002); put = B.put; pl = poly('plpa', (0.022, 0.024, 0.028)); rub = rubber(); rf = REFL(); dk = cloth('dkpa', (0.018, 0.026, 0.040), 'canvas', p=0.0018, crease=0.0010, fade=0.4, scuff=0.12); B.lining(y0=0.045)
    half = [(0, 0.030), (0.116, 0.030), (0.146, 0.060), (0.150, 0.246), (0.134, 0.318), (0.120, 0.376), (0.120, 0.420), (0.072, 0.422), (0.058, 0.398), (0, 0.392)]; pan = lambda x, y: 0.0100 * ease_((0.112 - abs(x)) / 0.010) * ease_((y - 0.222) / 0.010) * ease_((0.372 - y) / 0.010)
    for back in (False, True):
        T = B.panel(half, M.cl, 0.0150, 0.004, back, M.bind, dome=pan); P = rrect(0.216, 0.146, 0.010, 4, 0, 0.297); G.strip([B.pt(x, y, 0.06, back) for x, y in P + [P[0]]], 0.0050, M.seam, T, ds=0.0115, curve=False, th=0.0010)
        for y, w in ((0.1900, 0.0300), (0.118, 0.0300)) if back else ((0.1900, 0.0300),): hw = 0.140; G.strip([B.pt(lerp(-hw, hw, i / 26), y, 0.06, back) for i in range(27)], w + 0.012, dk, T, None, ds=0.0112, curve=False, th=0.0012); T2 = G.tree(G.parts[G.cur][-1]); G.strip([B.pt(lerp(-hw, hw, i / 26), y, 0.06, back) for i in range(27)], w, rf, T2, None, ds=0.0112, curve=False, th=0.0010)
        if back: tag_(G, T, 'tgpa', 'tape_keibi', C, 0.190, 0.0412, (0, 0.300, -0.4), n=BK, base=(0.016, 0.024, 0.036))
    T = G.tree(*[o for o in uniq(G) if len(o.data.polygons) > 900]); q, n_ = G.on(T, (0.0560, 0.3060, 0.5), FR); bm_ = cloth('bdpa', (0.018, 0.026, 0.040), 'canvas', p=0.0013, crease=0, fade=0.3, decals=[dict(img=dec('badge_dog'), at=tuple(q), n=tuple(n_), w=0.0560, h=0.0635, rough=0.7, relief=0.0008, worn=0.06, depth=0.06)]); o = G.board(soften([(x * 0.0560 / 300, (170 - y) * 0.0635 / 340) for x, y in ((-137, 10), (137, 10), (137, 206), (0, 326), (-137, 206))], 0.002), 0.0032, bm_, bev=0.0009, step=0.0095); G.drape(o, T, FR, lift=0.0006, at=tuple(q))
    radio(G, M, B, -0.0820, 0.2900, pl, rub, o=0.0290)
    def pocket(w=0.100, h=0.082, d=0.0260):
        s_ = G.soft((0, 0, d / 2), (w, h, d), M.cl2, r=0.0090, res=0.0090, rxy=(0.004, 0.012), slack=0.06, press=0.0007, fold=0.0026, dens=1.05); t = G.tree(s_); f = G.board(soften(both([(0, h * 0.06), (w * 0.51, h * 0.10), (w * 0.52, h * 0.55), (0, h * 0.55)]), 0.004), 0.0044, M.cl, bev=0.0015, step=0.0105); G.drape(f, t, FR, lift=0.0008); tf = G.tree(f, s_); return [s_, f, G.strip([(x, y, 0.2) for x, y in even2([(-w * 0.47, h * 0.48), (-w * 0.47, h * 0.135), (w * 0.47, h * 0.135), (w * 0.47, h * 0.48)], 0.0105)], 0.0050, M.seam, tf, FR, ds=0.0105, curve=False, th=0.0010), G.strip([(0, h * 0.42, 0.2), (0, h * 0.18, 0.2), (0, -h * 0.02, 0.2), (0, -h * 0.20, 0.2)], 0.0200, M.web2, tf, FR, ds=0.0085, th=0.0024, taut=5)]
    for s in (1, -1): put('pk', pocket, B.fr(s * 0.0700, 0.0960, 0.0190))
    B.band(0.070, 0.215, M.cl2, off=0.006, th=0.0090, bind=M.bind, cut=(0.126, 0.126), rows=())
    for s in (1, -1):
        H = B.S.half(0.19); G.strip([B.S.at(s * lerp(0.140, H - 0.140, i / 14), 0.190, 0.0160) for i in range(15)], 0.0300, rf, nrm=lambda t, s=s, H=H: B.S.nor(s * lerp(0.140, H - 0.140, t), 0.19), th=0.0014, curve=False)
        for y in (0.100, 0.145): put('bk', lambda: buckle(G, pl, 0.0220), B.fr(s * 0.1480, y, 0.0195) @ R90); G.strip([B.S.at(s * (0.148 + d), y, 0.0175) for d in (-0.028, 0, 0.034)], 0.0220, M.web, nrm=B.S.nor(s * 0.148, y), th=0.0024)
    B.strap(M.web, w=0.040, pad=M.cl, pw=0.074, pt=0.0150, o0=0.0230, y0=0.386, y1=0.386); B.on_strap('ld', lambda: ladder(G, pl, 0.0380), 0.10, turn=False); B.on_strap('ld', None, 0.90, turn=False)
    B.on_strap('ep', lambda: [G.board(soften([(-0.024, -0.044), (0.024, -0.044), (0.024, 0.030), (0, 0.046), (-0.024, 0.030)], 0.004), 0.0034, M.cl2, bev=0.0012, step=0), G.lathe([(0.0055, 0.0034), (0.0055, 0.0052), (0.0036, 0.0064), (0, 0.0064)], (0, 0.030, 0), 'z', rf, seg=16, cap=False)] + shift(G, [G.board(rect(0.0480, 0.0080, 0.001, 1, 0, -0.020), 0.0012, rf, bev=0, step=0)], (0, 0, 0.0034)), 0.46, turn=False, lift=0.0006)
    # small camera on the left strap
    A = frame(B.Q[round(0.15 * (len(B.Q) - 1))] + B.nr(0.15) * (B.lif + 0.002), (0.05, 0.3, 1)); q = [G.board(rect(0.030, 0.044, 0.005, 4), 0.0150, pl, bev=0.0026, seg=3, step=0), G.lathe([(0.0080, 0.0150), (0.0080, 0.0172), (0.0062, 0.0180), (0.0055, 0.0168), (0, 0.0168)], (0, 0.010, 0), 'z', lens('lnpa'), seg=22, cap=False), G.board(rect(0.0160, 0.0050, 0.001, 2, 0, -0.012), 0.0012, rf, bev=0.0003, step=0, z=0.0150)]; [G.move(o, A) for o in q]; return G


# ------------------------------------------------------------------ 警察用防護ベスト「盾」(青): navy, a moulded shield over the breast, guards on the shoulders
def ar_police():
    C = (0.0165, 0.0290, 0.0640); M = blue('po', C, web=(0.0110, 0.0165, 0.0300), pale=3.0, thread=(0.10, 0.14, 0.23)); G = Gear('ar_police', seed=214); G.gain = 0.92; B = Body(G, M, 0.002); put = B.put; pl = poly('plpo', (0.020, 0.022, 0.027)); al = steel('alpo', (0.30, 0.31, 0.33), rough=0.42, scratch=0.6)
    sh = hard('shpo', (0.0200, 0.0400, 0.0950), rough=0.38, metal=0.05, wear=0.8, wearc=(0.17, 0.20, 0.26), wearm=0.0, wearr=0.5, edge=0.0032, scratch=0.9, dirt=0.24, noisec=0.18, grain=0.0002, grainsc=700, patina=((0.0120, 0.0230, 0.0560), 0.4), decals=[dict(img=dec('panel_kido'), at=(0, 0.3010, -0.16), n=(0, 0, -1), w=0.168, h=0.0532, rough=0.5, worn=0.10, depth=0.10), dict(img=dec('stencil_tate'), at=(0, 0.3120, 0.16), n=FR, w=0.086, h=0.0315, rough=0.5, worn=0.12, depth=0.10)]); B.lining(y0=0.035)
    half = [(0, 0.016), (0.118, 0.016), (0.152, 0.048), (0.158, 0.246), (0.144, 0.318), (0.124, 0.380), (0.122, 0.426), (0.070, 0.430), (0.058, 0.404), (0, 0.398)]
    for back in (False, True): T = B.panel(half, M.cl, 0.0150, 0.004, back, M.bind); B.molle(T, -0.098, 0.098, (0.048,) if not back else (0.048, 0.086, 0.124), back)
    # the shield: one piece, a keel down its middle, pointed below; behind a square plate
    S_ = curved_([(0, 0.0680), (0.030, 0.0820), (0.072, 0.1180), (0.102, 0.1680), (0.116, 0.2300), (0.118, 0.2900), (0.112, 0.3560), (0.070, 0.3740), (0, 0.3780)]); dm = lambda x, y: 0.0190 * max(0, 1 - (x / 0.122) ** 2) + 0.0050 * max(0, 1 - abs(x) / 0.016)
    ob = full(G, S_, sh, th=0.0090, z=0.0190, trim=sh, tw=0.0078, r=0.003, bev=0.0030, tin=0.0012, step=0.0110, dens=1.2, dome=dm, hi=0.0030); G.wrap(ob, B.sk())
    for x, y in ((0.098, 0.3420), (0.104, 0.2300), (0.066, 0.1260)):
        for s in (1, -1): put('hx', lambda: hexbolt(G, al, 0.0046, 0.0030), B.fr(s * x, y, 0.0278 + dm(x, y)))
    sl = lambda: [G.board(rect(0.0560, 0.0070, 0.0033, 3), 0.0016, M.cl2, bev=0.0004, step=0)]                    # a window of three slots, as in a riot shield
    for y in (0.1780, 0.1940, 0.2100): put('st', sl, frame(B.S.at(0, y, 0.0276 + dm(0.016, y) + 0.0022), B.S.nor(0, y)))
    ob = full(G, both([(0, 0.1560), (0.104, 0.1560), (0.116, 0.1700), (0.118, 0.3200), (0.100, 0.3700), (0, 0.3740)]), sh, th=0.0080, z=0.0190, trim=sh, tw=0.0070, r=0.006, bev=0.0026, tin=0.0012, step=0.0115, dens=1.15, dome=lambda x, y: 0.0090 * max(0, 1 - (x / 0.122) ** 2), hi=0.0026); G.wrap(ob, B.sk(0, True)); [put('hx', None, B.fr(s * x, y, 0.0268 + 0.0026, True)) for s in (1, -1) for x, y in ((0.103, 0.1740), (0.098, 0.3460))]
    G.strip([B.pt(-0.040, 0.392, 0.022, True), B.pt(-0.030, 0.410, 0.038, True), B.pt(0.030, 0.410, 0.038, True), B.pt(0.040, 0.392, 0.022, True)], 0.0240, M.web, nrm=(0, 0.35, -1), th=0.0044)
    B.band(0.056, 0.222, M.cl2, off=0.006, th=0.0100, bind=M.bind, cut=(0.128, 0.128), rows=(0.139,))
    for s in (1, -1):
        for y in (0.092, 0.186):
            for u in (0.1480, B.S.half(y) - 0.1480): G.strip([B.S.at(s * (u + d), y, 0.0190) for d in (-0.030, 0, 0.030)], 0.0250, M.web, nrm=B.S.nor(s * u, y), th=0.0026); put('bk', lambda: buckle(G, pl, 0.0250), B.fr(s * u, y, 0.0212) @ R90)
    B.strap(M.web, w=0.044, pad=M.cl, pw=0.072, pt=0.0160, o0=0.0230, y0=0.388, y1=0.388); B.on_strap('ld', lambda: ladder(G, pl, 0.0420), 0.10, turn=False); B.on_strap('ld', None, 0.90, turn=False)
    sleeve(G, M.cl, [(0, -0.178), (0.084, -0.176), (0.104, -0.09), (0.088, -0.004), (0, 0.0)], off=-0.006, bind=M.bind); arm_plates(G, ((0.006, 0.086, 0.082), (0.070, 0.148, 0.088)), sh, sh, 0.0058, th=0.0066, tilt=0.0120, rv=(('hx'), None), put=put, xs=(0.66,))
    g0 = B.panel(None, M.cl, 0.0110, 0.0100, False, M.bind, closed=both([(0, -0.090), (0.044, -0.086), (0.080, -0.052), (0.092, 0.026), (0, 0.028)]), r=0.012); B.molle(g0, -0.066, 0.066, (-0.010, -0.044)); return G


# ================================================================== helmets
# ------------------------------------------------------------------ 軽量防護ヘルメット (白): a shell of light plastic with air slots
def hm_bump():
    G = Gear('hm_bump', seed=221); G.gain = 0.92; put = Set(G); M = white('bu', (0.210, 0.205, 0.180), web=(0.205, 0.200, 0.176)); pl = poly('plbu', (0.060, 0.060, 0.056)); rub = rubber('rubu', (0.040, 0.040, 0.038)); dk = poly('dkbu', (0.016, 0.016, 0.016), rough=0.9)
    SL = [(a, t0, hw, hh) for a, t0, hw, hh in ((0.78, 0.52, 0.0105, 0.125), (1.30, 0.52, 0.0105, 0.125), (1.82, 0.52, 0.0105, 0.125), (2.34, 0.52, 0.0105, 0.125))]
    def bump(th, t):
        c = math.cos(max(0, min(1, t)) * PI / 2); v = max((ease_((hw - abs(abs(th) - a) * c * 0.128) / 0.0035 + 0.5) * ease_((hh - abs(t - t0)) / 0.035) for a, t0, hw, hh in SL), default=0); x = abs(math.sin(th)) * c; return -0.0030 * v + 0.0036 * ease_((0.20 - x) / 0.06) * ease_((t - 0.25) / 0.12) - 0.0020 * ease_((0.20 - t) / 0.03) * ease_((t - 0.06) / 0.03)
    sk = paint('skbu', (0.330, 0.325, 0.295), chip=(0.60, 0.59, 0.55), wear=0.45, rough=0.56, scratch=0.9, dirt=0.40, dirtc=(0.11, 0.09, 0.065), grain=0.0002, decals=[dict(img=dec('stencil_bump'), at=(0, 0.0540, -0.134), n=(0, 0.15, -1), w=0.066, h=0.022, rough=0.6, worn=0.30, depth=0.05)])
    sh = Shell(a=0.1160, b=0.1320, H=0.1270, edge=((0, 0.0460), (40, 0.0430), (72, 0.0380), (96, 0.0400), (122, 0.0240), (150, 0.0020), (180, -0.0040)), w=0.0085, bump=bump); sh.build(G, sk, M.mesh, nu=176, nv=40); sh.rim(G, rub, 0.0054); sh.pads(G, M.mesh)
    for a, t0, hw, hh in SL:
        for s in (1, -1): q = G.board(rect(hw * 1.45, hh * 1.25 * 0.204, hw * 0.7, 4), 0.0009, dk, bev=0, step=0.005, dens=0.7); nn = sh.nor(s * a, t0); G.drape(q, sh.T, tuple(nn), lift=0.0002, at=tuple(sh.at(s * a, t0)))
    for s in (1, -1):
        for dg, y in ((56, 0.0560), (118, 0.0400)): put('rv', lambda: rivet(G, pl, 0.0050, 0.0026, 16), sh.fr(s * dg, y, -0.0006))
        o = G.board(rect(0.060, 0.0150, 0.004, 3), 0.0044, pl, bev=0.0014, step=0.0100); G.drape(o, sh.T, (1 * s, 0.1, 0), lift=-0.0004, at=(0, 0.0560, -0.006))
    o = G.board(rect(0.054, 0.022, 0.005, 3), 0.0030, M.pile, bev=0.0008, step=0.006); G.drape(o, sh.T, (0, 0.5, 1), lift=0.0014, at=(0, 0.036, 0), sm=0.020); dial(G, pl, rub, sh, 0.0160) if 0 else None; chin(G, M, pl, yf=0.036, yb=0.026, x0=0.1060, w=0.0150); return G


# ------------------------------------------------------------------ 防弾ヘルメット (青): full shell down over the ears, in a slate blue cover; goggles pushed up on the brow
def hm_ball():
    G = Gear('hm_ball', seed=222); G.gain = 0.88; put = Set(G); C = (0.046, 0.068, 0.100); CAM = [((0.022, 0.033, 0.052), 0.52), ((0.088, 0.114, 0.148), 0.60), ((0.012, 0.016, 0.024), 0.655)]; M = blue('ba', C, web=(0.0175, 0.0235, 0.0340)); pl = poly('plba', (0.022, 0.024, 0.027)); rub = rubber(); gm = gunmetal()
    cov = cloth('covba', C, 'canvas', p=0.0024, bump=0.0003, rough=0.86, wdark=0.32, scuff=0.16, fade=0.5, fadec=(0.17, 0.22, 0.29), crease=0.0030, creasesc=17, camo=CAM, camosc=15.0, dirt=0.26, edge=0.003)
    sh = Shell(a=0.1220, b=0.1370, H=0.1330, edge=((0, 0.0420), (38, 0.0390), (58, 0.0200), (74, -0.0280), (94, -0.0420), (122, -0.0400), (150, -0.0460), (180, -0.0480)), w=0.0090, flare=lambda th: 0.20 + 0.75 * ease_((abs(th) - 1.5) / 1.2), bump=lambda th, t: 0.0011 * math.sin(7 * th + 3 * t) * math.sin(5 * t + 2 * th) * (t > -0.3)); sh.build(G, cov, M.mesh); sh.rim(G, rub, 0.0044); sh.pads(G, M.mesh); chin(G, M, pl, yf=-0.004, yb=-0.016, x0=0.1080, zf=0.022, zb=-0.040)
    # seams of the cover, its elastic band
    for x in (-0.050, 0.050): sh.arc(G, M.seam, 0.0070, x, 12, 172, th=0.0010)
    fold = lambda d: abs((d + 180) % 360 - 180); yb = lambda d: curve([(0, 0.0560), (60, 0.0480), (110, 0.0260), (180, 0.0160)], fold(d)); sh.line(G, M.web2, 0.0250, yb, 0, 361, th=0.0024, n=110)
    for d in range(-165, 180, 30):
        if abs(d) > 40: put('lp', lambda: [G.board(rect(0.0090, 0.0310, 0.002, 2), 0.0042, M.cl2, bev=0.0014, step=0)], sh.fr(d, yb(d), 0.0002))
    tag_(G, sh.T, 'lbba', 'label_ball', C, 0.0600, 0.0273, (0, 0.0800, -0.100), n=(0, 0.45, -1), base=(0.018, 0.026, 0.040), th=0.0020)
    for s in (1, -1): patch(G, sh, M.pile, 0.050, 0.036, (s, 0.45, 0), (0, 0.090, -0.008), r=0.006)
    # goggles
    d = Vector((0, 0.46, 1)).normalized(); yg = 0.0930; GG = curved_([(0, -0.0165), (0.012, -0.0205), (0.040, -0.0285), (0.066, -0.0240), (0.079, -0.0060), (0.078, 0.0130), (0.064, 0.0250), (0.030, 0.0285), (0, 0.0285)], 0.006); dm = lambda x, y: -3.3 * x * x
    V = Skin([(-0.1, 0.120), (0.1, 0.120)], [(-0.1, 0.140), (0.1, 0.140)], p=2.0); up_ = (Vector((0, 1, 0)) - d * d.y).normalized(); base = G.on(sh.T, (0, yg, 0.3), tuple(d))[0]; fn = lambda off: (lambda v: base + up_ * v.y + Vector((v.x, 0, 0)) + d * (v.z + off - 3.9 * v.x * v.x - 1.2 * v.y * v.y))
    fo = G.board(GG, 0.0150, cloth('foba', (0.016, 0.017, 0.019), 'pile', bump=0.0006, rough=0.95, crease=0), bev=0.0030, seg=3, step=0.0085, z=-0.0060); G.wrap(fo, fn(0)); gf = G.board(inset(GG, -0.0016), 0.0110, pl, bev=0.0030, seg=3, step=0.0085, z=0.0085, holes=[inset(GG, 0.0068)]); G.wrap(gf, fn(0)); le = G.board(inset(GG, 0.0058), 0.0030, lens('leba', (0.050, 0.030, 0.008), metal=0.5, rough=0.05, scratch=0.25, wearc=(0.22, 0.17, 0.10)), bev=0.0008, step=0.0085, z=0.0135, dens=1.2); G.wrap(le, fn(0)); le['sharp'] = 70; mark_sharp(le.data, 70)
    for s in (1, -1):
        for x in (0.022, 0.038, 0.054): q = G.cbox(s * x, 0.0262 - 0.0040 * (x > 0.05), 0.0150, 0.0095, 0.0034, 0.0060, rub, bev=0.0008); G.wrap(q, fn(0))
        e = fn(0)(Vector((s * 0.0790, 0.0030, 0.0120))); q = G.board(rect(0.0160, 0.0300, 0.004, 3), 0.0060, pl, bev=0.0016, step=0); G.move(q, frame(e, (s * 0.80, 0.25, 0.55)))
    ys = lambda d_: curve([(28, 0.0960), (60, 0.0840), (110, 0.0620), (180, 0.0480)], fold(d_)); sh.line(G, M.web, 0.0220, ys, 36, 324, th=0.0026, lift=0.0016, n=90); [put('sl', lambda: slide(G, pl, 0.0230, 0.0022, 0.0200, 0.0034), sh.fr(s * 84, ys(84), 0.0036)) for s in (1, -1)]
    return G


# ------------------------------------------------------------------ 防弾キャップ (白): a field cap with a shell sewn into it
def hm_cap():
    G = Gear('hm_cap', seed=223); G.gain = 0.92; put = Set(G); C = (0.205, 0.195, 0.165); M = white('ca', C, web=(0.185, 0.175, 0.148)); pl = poly('plca', (0.075, 0.072, 0.064)); gm = gunmetal('gmca', (0.16, 0.16, 0.155)); N6 = 6
    cl = cloth('crca', C, 'canvas', p=0.0027, bump=0.00035, rough=0.90, wdark=0.36, scuff=0.20, fade=0.6, fadec=(0.40, 0.385, 0.335), crease=0.0030, creasesc=19, dirt=0.42, dirtc=(0.085, 0.068, 0.046), edge=0.003)
    sh = Shell(a=0.1120, b=0.1300, H=0.1240, y0=0.030, edge=((0, 0.0360), (60, 0.0300), (110, 0.0140), (146, 0.0060), (160, 0.0120), (172, 0.0330), (180, 0.0370)), w=0.0050, p=0.74, bump=lambda th, t: 0.0022 * abs(math.sin(th * N6 / 2)) ** 0.7 * math.cos(max(0, min(1, t)) * PI / 2) + 0.0010 * math.sin(9 * th + 4 * t) * math.sin(6 * t) * (t > 0)); sh.build(G, cl, M.mesh, nu=132, nv=26)
    for k in range(N6): th = TAU * k / N6; q = [sh.at(th, lerp(max(0.02, sh.t(sh.ey(th) + 0.018)), 0.985, i / 14), 0.02) for i in range(15)]; G.strip(q, 0.0072, M.seam, sh.T, lambda p: sh.nor(math.atan2(p[0] / sh.a, (p[2] - sh.zc) / sh.b), sh.t(p[1])), ds=0.0105, curve=False, th=0.0010)
    for k in range(N6): A = frame(sh.at(TAU * (k + 0.5) / N6, 0.60, 0.0002), sh.nor(TAU * (k + 0.5) / N6, 0.60)); put('ey', lambda: [G.lathe([(0.0022, 0.0003), (0.0044, 0.0004), (0.0048, 0.0011), (0.0036, 0.0020), (0.0022, 0.0014)], (0, 0, 0), 'z', M.thr, seg=14, cap=False)], A)
    bt = G.lathe([(0.0090, -0.002), (0.0088, 0.0012), (0.0066, 0.0036), (0.0030, 0.0046), (0, 0.0048)], (0, 0, 0), 'y', M.cl2, seg=20, cap=False, sharp=80); G.move(bt, T_(sh.at(0, 0.999, 0.0)))
    # sweatband, arch and strap behind
    G.tube([sh.at(TAU * i / 120, sh.t(sh.ey(TAU * i / 120)) - 0.002, -0.0025) for i in range(120)], 0.0034, M.bind, seg=8, closed=True, sharp=80); sh.line(G, M.bind, 0.0160, lambda d: sh.ey(RAD(d)) + 0.0100, -150, 150, th=0.0014, n=80)
    P_ = [sh.raw(RAD(d), sh.t(0.0120)) + sh.nor(RAD(d), 0) * 0.0015 for d in range(150, 211, 5)]; G.strip(P_, 0.0190, M.web2, nrm=lambda t: sh.nor(RAD(150 + 60 * t), 0), th=0.0024, curve=False); put('sl', lambda: slide(G, gm, 0.0195, 0.0018, 0.0170, 0.0030), frame(sh.raw(RAD(170), sh.t(0.0120)) + sh.nor(RAD(170), 0) * 0.004, sh.nor(RAD(170), 0)))
    # the peak: stiff, curved, rows of stitches
    a_, b_ = sh.a + 0.002, sh.b + 0.002; zi = lambda x: b_ * math.sqrt(max(0, 1 - (x / a_) ** 2)) - 0.006; W = 0.0900; inn = [(x, zi(x)) for x in (lerp(-W, W, i / 18) for i in range(19))]; out_ = [(lerp(W, -W, i / 26), zi(W) + (0.0780 + zi(0) - zi(W)) * (1 - abs(lerp(-1, 1, i / 26)) ** 2.7) ** 0.62) for i in range(1, 26)]
    yc = lambda x, z: sh.ey(math.asin(max(-1, min(1, x / a_)))) + 0.0015 + (-3.6 * x * x - 0.006) * ease_((z - zi(x)) / 0.060) - 0.10 * max(0, z - zi(x)); pk = G.board(inn + out_, 0.0046, cl, bev=0.0018, seg=3, step=0.0095, dens=1.15); G.wrap(pk, lambda v: Vector((v.x, yc(v.x, v.y) + v.z, v.y))); tp = G.tree(pk)
    for k in range(5): f = 0.20 + 0.175 * k; L = [(lerp(-1, 1, i / 24) * W * (0.90 + 0.08 * f), 0) for i in range(25)]; L = [(x, lerp(zi(x) + 0.002, zi(W) + (0.0780 + zi(0) - zi(W)) * (1 - min(1, abs(x) / W) ** 2.7) ** 0.62 - 0.004, f)) for x, _ in L]; G.strip([(x, 0.2, z) for x, z in L], 0.0034, M.seam, tp, (0, 1, 0), ds=0.0105, curve=False, th=0.0007)
    tag_(G, sh.T, 'lbca', 'label_cap', C, 0.0580, 0.0251, (0, 0.0800, 0.105), n=(0, 0.35, 1), base=(0.070, 0.068, 0.060), th=0.0024); return G


# ================================================================== rigs
def pouchlid(R, w, h, d, drop, m=None, body=None, tail=True, hem=True):
    """Bag with a flap and its strap; back at z = 0."""
    G, M = R.G, R.M; s, t = R.sack(w, h, d, body or M.cl2, (0.005, 0.014)); L = R.lid(w, h, d, drop, m or M.cl); tl = G.tree(L, s); q = [s, L]
    if hem: q.append(R.hem(tl, [(-w * 0.44, h / 2 - 0.020), (-w * 0.44, h / 2 - drop + 0.0055), (w * 0.44, h / 2 - drop + 0.0055), (w * 0.44, h / 2 - 0.020)], closed=False))
    if tail: q += R.tongue(tl, 0, h / 2 - 0.022, max(-h * 0.44, h / 2 - drop - 0.040), 0.0190, h / 2 - drop - 0.004, 0.0175)
    return q


# ------------------------------------------------------------------ ベルトポーチ (白): three small bags on a belt
def flank(R, u0, y, w, off=0.0060):
    """The strap round the back reaches the panel in front."""
    for s in (1, -1): R.G.strip([R.S.at(s * lerp(u0, 0.246, i / 8), y, lerp(off + 0.0050, 0.0036, i / 8)) for i in range(9)], w, R.M.web, nrm=lambda q, s=s: R.S.nor(s * lerp(u0, 0.246, q), y), th=0.0026)
def rig_belt():
    C = (0.275, 0.248, 0.198); M = white('be', C, web=(0.345, 0.325, 0.275)); pl = poly('plbe', (0.100, 0.094, 0.082), wearc=(0.24, 0.23, 0.20)); R = Rg('rig_belt', 231, M, pl, cordm('cobe', (0.33, 0.28, 0.20)), gain=0.92); G, put, S = R.G, R.put, R.S; y = 0.104; H = S.half(y); gm = gunmetal('gmbe', (0.14, 0.138, 0.13))
    pad_ = G.pad([S.at(lerp(0.064, 2 * H - 0.064, i / 40), y, 0.0050) for i in range(41)], 0.0640, 0.0110, M.cl2, lambda t: S.nor(lerp(0.064, 2 * H - 0.064, t), y), m2=M.mesh, puff=0.05, ds=0.013); tp = G.tree(pad_); [G.strip([S.at(lerp(0.076, 2 * H - 0.076, i / 60), y + dy, 0.05) for i in range(61)], 0.0070, M.bind, tp, None, ds=0.0125, curve=False, th=0.0016) for dy in (-0.0250, 0.0250)]
    G.strip([S.at(2 * H * i / 76, y, 0.0125) for i in range(77)], 0.0380, M.web, nrm=lambda t: S.nor(2 * H * t, y), th=0.0030, curve=False, edge=0.0008); put('bb', lambda: sr(G, pl, 0.0380), R.fr(0, y, 0.0160)); [put('bs', lambda: slide(G, pl, 0.0390, 0.0026, 0.0260, 0.0036), R.fr(s * 0.0560, y, 0.0160)) for s in (1, -1)]
    for u in (-0.1060, -0.1780): put('sm', lambda: pouchlid(R, 0.0640, 0.0960, 0.0400, 0.0440), R.fr(u, y - 0.008, 0.0165))
    def wide(w=0.1280, h=0.0960, d=0.0440):
        q = R.zipbag(w, h, d, (-0.022,), m=M.cl2); return q
    put('wd', wide, R.fr(0.1420, y - 0.008, 0.0165))
    for u in (-0.1060, -0.1780, 0.1060, 0.1780): put('lp', lambda: [G.board(rect(0.0200, 0.0560, 0.003, 2), 0.0030, M.web2, bev=0.0010, step=0)], R.fr(u, y + 0.006, 0.0148))
    for s in (1, -1): A = R.fr(s * (H * 0.86), y - 0.012, 0.0155); put('dr', lambda: dring(G, gm, 0.024, 0.0019) + [G.board(rect(0.0200, 0.0260, 0.002, 2, 0, 0.010), 0.0034, M.web2, bev=0.0010, step=0)], A)
    return G


# ------------------------------------------------------------------ 軽量チェストハーネス「燕巣」(白): thin straps, three small nests in a row
def rig_harness():
    C = (0.270, 0.260, 0.215); M = white('ha', C, web=(0.215, 0.207, 0.172)); pl = poly('plha', (0.090, 0.088, 0.078), wearc=(0.24, 0.23, 0.21)); R = Rg('rig_harness', 232, M, pl, cordm('coha', (0.16, 0.155, 0.13)), gain=0.92); G, put, S = R.G, R.put, R.S
    T = R.panel([(0, 0.196), (0.186, 0.196), (0.196, 0.206), (0.196, 0.262), (0.176, 0.278), (0.118, 0.300), (0.090, 0.304), (0.060, 0.284), (0, 0.280)], M.cl, 0.0070)
    def nest(w=0.1080, h=0.0780, d=0.0380):
        s, t = R.sack(w, h, d, M.cl2, (0.006, 0.030)); L = R.lid(w, h, d, 0.0360, M.cl); tl = G.tree(L, s); q = [s, L, R.hem(tl, [(-w * 0.46, h / 2 - 0.016), (-w * 0.46, h / 2 - 0.0315), (w * 0.46, h / 2 - 0.0315), (w * 0.46, h / 2 - 0.016)], closed=False)]
        q += [G.tube([(x - 0.0060, h / 2 - 0.030, d + 0.0100), (x - 0.0045, h / 2 - 0.046, d + 0.0112), (x, h / 2 - 0.052, d + 0.0112), (x + 0.0045, h / 2 - 0.046, d + 0.0112), (x + 0.0060, h / 2 - 0.030, d + 0.0100)], 0.0017, R.cord, seg=7) for x in (-0.030, 0.030)] + [G.cyl((x - 0.0100, h / 2 - 0.0490, d + 0.0100), (x + 0.0100, h / 2 - 0.0490, d + 0.0100), 0.0034, pl, seg=10, bev=0.0008) for x in (-0.030, 0.030)]; return q      # toggles and loops of cord
    for u in (-0.1300, 0.0, 0.1300): put('nest', nest, R.fr(u, 0.2320, 0.0075, lean=0.12))
    R.straps(x=0.0900, y=0.288, o=0.0100, w=0.0300, th=0.0112, yb=0.318); R.behind(y0=0.262, y1=0.338, ys=0.218, w=0.0240, big=0.0240)
    # a narrow strap across the breast, the swallow on it
    f = lambda u, y: S.at(u, y, 0.0150); G.strip([(-0.100, 0.392, 0.1000), (-0.05, 0.386, 0.1120), (0, 0.384, 0.1160), (0.05, 0.386, 0.1120), (0.100, 0.392, 0.1000)], 0.0190, M.web, nrm=(0, 0.1, 1), th=0.0024); em = cloth('emha', (0.110, 0.108, 0.096), 'canvas', p=0.0013, crease=0, fade=0.2, decals=[dict(img=dec('patch_tsubame'), at=(0, 0.3850, 0.120), n=FR, w=0.0500, h=0.0358, rough=0.8, relief=0.0006, worn=0.06, depth=0.05)]); o = G.board(rect(0.0520, 0.0378, 0.004, 3), 0.0032, em, bev=0.0009, step=0.009); G.move(o, frame((0, 0.3850, 0.1175), (0, 0.06, 1))); [put('slh', lambda: slide(G, pl, 0.0195, 0.0018, 0.0160, 0.0026), frame((s * 0.0560, 0.3862, 0.1120), (s * 0.15, 0.1, 1))) for s in (1, -1)]; flank(R, 0.186, 0.218, 0.0240, 0.0040); return G


# ------------------------------------------------------------------ チェストリグ (緑): four pouches for magazines, as issued
def rig_chest():
    C = (0.064, 0.082, 0.036); M = green('ch', C); pl = poly('plch', (0.030, 0.034, 0.026)); R = Rg('rig_chest', 233, M, pl, cordm('coch', (0.10, 0.14, 0.05)), gain=0.88); G, put, S = R.G, R.put, R.S
    T = R.panel([(0, 0.118), (0.190, 0.118), (0.202, 0.132), (0.200, 0.268), (0.164, 0.290), (0.126, 0.330), (0.110, 0.346), (0, 0.346)]); R.bar(T, 0.3080, -0.108, 0.108)
    for u in (-0.1260, -0.0420, 0.0420, 0.1260): put('pouch', lambda: pouchlid(R, 0.0780, 0.1500, 0.0400, 0.0600), R.fr(u, 0.2020, 0.0095, lean=0.25))
    tag_(G, T, 'tgch', 'tape_chest', C, 0.082, 0.0215, (0, 0.3330, 0.5), base=(0.03, 0.045, 0.02)) if 0 else None; R.straps(y=0.328, o=0.0135, w=0.044); R.behind(y0=0.240, y1=0.362, ys=0.178)
    o = G.board(rect(0.0960, 0.0260, 0.003, 3), 0.0026, M.cl2, bev=0.0008, step=0.012); G.drape(o, T, D, lift=0.0030, at=(0, 0.3085, 0)); tag_(G, G.tree(o), 'tgch', 'tape_chest', C, 0.0840, 0.0220, (0, 0.3085, 0.5), base=(0.03, 0.045, 0.02)); flank(R, 0.192, 0.178, 0.0300); return G


# ------------------------------------------------------------------ スクエアパネルリグ「升」(緑): a square board; one big square bag, one tall, one flat
def rig_panel():
    C = (0.052, 0.070, 0.037); M = green('ma', C, web=(0.070, 0.088, 0.040)); pl = poly('plma', (0.030, 0.034, 0.028)); R = Rg('rig_panel', 234, M, pl, cordm('coma', (0.12, 0.16, 0.065)), gain=0.88); G, put, S = R.G, R.put, R.S; X0, Y0, E = 0.1480, 0.2050, 0.1480
    T = R.panel([(0, Y0 - E), (X0, Y0 - E), (X0, Y0 + E), (0, Y0 + E)], M.cl, 0.0110, r=0.004)
    fr_ = [(x, y) for x, y in even2([(-X0 + 0.0125, Y0 - E + 0.0125), (X0 - 0.0125, Y0 - E + 0.0125), (X0 - 0.0125, Y0 + E - 0.0125), (-X0 + 0.0125, Y0 + E - 0.0125), (-X0 + 0.0125, Y0 - E + 0.0125)], 0.0118)]
    for a, b in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): q = 0.0130; G.strip([S.at(lerp(a[0], b[0], i / 24) * (X0 - q * (a[0] == b[0])), Y0 + lerp(a[1], b[1], i / 24) * (E - q * (a[1] == b[1])), 0.06) for i in range(25)], 0.0250, M.web, T, None, ds=0.0118, curve=False, th=0.0026)      # a frame of broad webbing, its corners sewn across
    for sx in (1, -1):
        for sy in (1, -1): put('cn', lambda: [G.board(rect(0.0250, 0.0250, 0.002, 2), 0.0030, M.web2, bev=0.0009, step=0)] + shift(G, G.boxx(0.018, 0.018, M.thr), (0, 0, 0.0031)), R.fr(sx * (X0 - 0.0130), Y0 + sy * (E - 0.0130), 0.0134))
    put('big', lambda: R.zipbag(0.1560, 0.1500, 0.0500, (-0.046, -0.018)), R.fr(-0.0400, 0.2440, 0.0100, lean=0.2)); put('flat', lambda: pouchlid(R, 0.1560, 0.0740, 0.0400, 0.0360, tail=False) + R_snaps(R, 0.1560, 0.0740, 0.0400, 0.0360), R.fr(-0.0400, 0.1230, 0.0100, lean=0.2)); put('tall', lambda: pouchlid(R, 0.0760, 0.2320, 0.0440, 0.0640), R.fr(0.0860, 0.2030, 0.0100, lean=0.2))
    t = G.tree(*[o for o in uniq(G) if o.get('dens') == 1.05]); tag_(G, t, 'tgma', 'tape_masu', C, 0.066, 0.0240, (-0.0400, 0.2850, 0.5), base=(0.03, 0.045, 0.02))
    R.straps(x=0.1080, y=0.334, o=0.0160, w=0.046); R.behind(y0=0.226, y1=0.368, ys=0.160); [G.strip([S.at(s * lerp(X0 - 0.010, 0.246, i / 8), 0.160, 0.0070) for i in range(9)], 0.0300, M.web, nrm=lambda q, s=s: S.nor(s * lerp(X0 - 0.01, 0.246, q), 0.160), th=0.0026) for s in (1, -1)]; return G
def R_snaps(R, w, h, d, drop): return [o for x in (-w * 0.30, w * 0.30) for o in shift(R.G, [R.G.lathe([(0.0066, 0), (0.0066, 0.0016), (0.0052, 0.0028), (0.0030, 0.0022), (0, 0.0022)], (0, 0, 0), 'z', R.met, seg=18, cap=False)], (x, h / 2 - drop + 0.0125, d + 0.0084))]


if __name__ == '__main__': main({k: v for k, v in globals().items() if k[:3] in ('bp_', 'ar_', 'hm_', 'rig') and callable(v) and v.__module__ == '__main__'})
