# Backpacks, third group: the packs of the bosses (all red tier). Blender -b --factory-startup --python tools/blender/gear_packs3.py -- bp_yako [look] [S=2048]
# Own designs (no outside drawings). Each has a shape of its own that can be told by its outline, and one large face in red; the second colour is the metal of its trade:
#   鶚 three rifle tubes under a red shield · 朧 a faceted black hood with a red moon · 山鳴 three powder kegs on a carrying frame · 雷鳥 insulators beside a cream shell
#   夜光 a lighthouse lantern · 羅針 an eight-sided compass case · 天秤 two balls hung on a beam · 不知火 a knotted cloth of sashiko · 熊蜂 seven cells of a comb · 野分 a louvred weather hut · 鳶 an open parachute · 木霊 two listening horns · 幻灯 a reel of film on a red case · 大錨 an anchor on a netted cargo sack · 雪崩 the mouth of a snow blower with its screw, the chute above
# Frame as in gear_packs2.py: outside towards +z, x right, y up from the hips (shoulders at 0.52), the wearer's back is the plane z = 0.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gear_packs2 import *

RED = (0.290, 0.0120, 0.0105)
def red_cloth(name, c=RED, weave='canvas', **k): return cloth(name, c, weave, **{**dict(p=0.0022, bump=0.0005, wdark=0.5, scuff=0.16, fade=0.45, fadec=tuple(min(1, q * 1.7 + 0.02) for q in c), crease=0.0024, creasesc=18, dirt=0.24, dirtc=(0.07, 0.03, 0.02), noisec=0.24), **k})
def wood(name, c=(0.155, 0.078, 0.032), **k): return hard(name, c, **{**dict(rough=0.60, metal=0.0, wear=0.7, wearc=tuple(min(1, q * 2.1) for q in c), wearm=0.0, wearr=0.62, edge=0.0026, brushed=True, grain=0.0005, patina=(mul(c, 0.42), 0.55), scratch=0.55, noisec=0.42, dirt=0.3, rvar=0.12), **k})
def shade(name, c, **k): return hard(name, c, **{**dict(rough=0.55, wear=0.6, wearc=tuple(min(1, q * 2.2 + 0.03) for q in c), wearm=0.0, wearr=0.5, scratch=0.5, noisec=0.18, dirt=0.25), **k})
ngon = lambda n, r, ph=0.0: [(r * math.cos(TAU * i / n + ph), r * math.sin(TAU * i / n + ph)) for i in range(n)]
at = lambda x, y, z, n=D, up=(0, 1, 0): frame((x, y, z), n, up)
curved = lambda half, ds=0.011: both([(max(0.0, q.x), q.y) for q in smooth_path([(x, y, 0) for x, y in half], ds)])      # a field with a curved outline, a point below and above where it is drawn with one
def setdown(G, obs, A): [G.move(q, A) for q in obs]; return obs
def rope(G, pts, r, m, n=9, ds=0.009): return G.horn(pts, r, r, m, n=n, ds=ds)


# ------------------------------------------------------------------ 狙撃手用ロングパック「鶚」: three tubes for long guns, an osprey stooping on a red shield
def osprey(G, m, e, s=1.0):
    """Osprey falling on its prey: wings thrown up, head down between them, the fish in its claws."""
    out = []; R = lambda a, x, y: (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a))
    for q in (1, -1):
        for n, L0, L1, a0, a1, w, z in ((7, 0.088, 0.050, 84, 6, 0.0074, 0.0), (6, 0.060, 0.036, 78, 2, 0.0066, 0.0018), (4, 0.038, 0.026, 70, 8, 0.0064, 0.0036)):
            for i in range(n): t = i / (n - 1); a = RAD(lerp(a0, a1, t)); L = lerp(L0, L1, t); root = (lerp(0.018, 0.008, t), lerp(0.016, -0.002, t)); F_ = [(0, -w * 0.5), (L * 0.75, -w * 0.62), (L, 0), (L * 0.78, w * 0.58), (0, w * 0.5)]; out.append(G.board(outline([(root[0] + x, root[1] + y) for x, y in (R(a, *p) for p in F_)], s, q), 0.0024 * s, m, bev=0.0006, seg=1, step=0, z=(z + 0.0003 * (i % 2)) * s, sharp=30, dens=1.3))
        for dx in (-0.0042, 0.0, 0.0042): out.append(G.horn([(q * 0.0095 * s, -0.030 * s, 0.006 * s), (q * (0.0125 + dx) * s, -0.044 * s, 0.0085 * s), (q * (0.0115 + dx * 1.5) * s, -0.053 * s, 0.0070 * s)], 0.0018 * s, 0.0005 * s, m, n=7, ds=0.004))
        out.append(G.horn([(q * 0.0060 * s, -0.016 * s, 0.005 * s), (q * 0.0095 * s, -0.032 * s, 0.0068 * s)], 0.0046 * s, 0.0026 * s, m, n=9, ds=0.006))
    for i in range(5): a = RAD(90 + 11 * (i - 2)); out.append(G.board([(x, 0.014 + y) for x, y in (R(a, *p) for p in [(0, -0.0030), (0.026, -0.0042), (0.032, 0), (0.026, 0.0042), (0, 0.0030)])] if s == 1 else [(x * s, (0.014 + y) * s) for x, y in (R(a, *p) for p in [(0, -0.0030), (0.026, -0.0042), (0.032, 0), (0.026, 0.0042), (0, 0.0030)])], 0.0026 * s, m, bev=0.0006, seg=1, step=0, z=(0.0006 + 0.0005 * (i % 2)) * s, dens=1.3))
    b = G.lathe([(0, -0.024), (0.0070, -0.020), (0.0110, -0.006), (0.0112, 0.004), (0.0085, 0.014), (0.0050, 0.022), (0, 0.026)], (0, 0, 0), 'y', m, seg=16, cap=False, sharp=60); G.move(b, T_((0, 0, 0.0040 * s)) @ Matrix.Diagonal((s, s, s * 0.60, 1))); out.append(b)
    out.append(G.board(outline([(-0.0075, -0.0100), (-0.0080, -0.0200), (-0.0040, -0.0285), (0.0040, -0.0300), (0.0120, -0.0290), (0.0165, -0.0345), (0.0150, -0.0250), (0.0090, -0.0190), (0.0070, -0.0100)], s), 0.0088 * s, m, bev=0.0022, seg=3, step=0, z=0.0024 * s, dens=1.3)); out += shift(G, [G.lathe([(0.0015 * s, 0), (0, 0.0008)], (0, 0, 0), 'z', e, seg=10, cap=False)], (0.0040 * s, -0.0235 * s, 0.0112 * s))
    fish = [(-0.034, -0.050), (-0.020, -0.0425), (0.000, -0.0410), (0.018, -0.0455), (0.027, -0.0510), (0.040, -0.0430), (0.037, -0.0530), (0.041, -0.0625), (0.027, -0.0560), (0.012, -0.0620), (-0.012, -0.0630), (-0.028, -0.0570)]; out.append(G.board(outline(fish, s), 0.0050 * s, m, bev=0.0016, seg=2, step=0, sharp=28, dens=1.3)); return out


def bp_misago():
    C = (0.058, 0.062, 0.027); M = sewn('m', C, web=(0.030, 0.026, 0.018), crease=0.0028, scuff=0.28); ur = lacquer('urm', (0.265, 0.0090, 0.0105)); gd = gold('gdm'); rc = red_cloth('rcm'); dk = shade('dkm', (0.016, 0.015, 0.012))
    P = Pk('bp_misago', 81, M, gd, cordm('com', (0.36, 0.022, 0.022)), gain=0.88); G, put = P.G, P.put
    o, T = P.bag((0, 0.222, 0.072), (0.286, 0.610, 0.140), M.cl2, (0.030, 0.040), r=0.032, pin=0.8, res=0.0125)
    # the tubes: cloth, a red cap above with its strap, a moulded foot
    for x, h in ((-0.092, 0.498), (0.0, 0.535), (0.092, 0.498)):
        q = G.soft((x, (h - 0.075) / 2, 0.172), (0.088, h + 0.075, 0.088), M.cl, r=0.0435, res=0.0110, it=50, slack=0.06, hold=(), pin=0.6, fold=0.007); tq = G.tree(q)
        cap = G.lathe([(0.0480, -0.052), (0.0492, -0.048), (0.0492, 0.000), (0.0470, 0.014), (0.0370, 0.028), (0.0190, 0.036), (0, 0.038)], (0, 0, 0), 'y', ur, seg=32, cap=False, sharp=50); rg = G.tube([(0.0494 * math.cos(TAU * i / 32), -0.046, 0.0494 * math.sin(TAU * i / 32)) for i in range(32)], 0.0030, gd, seg=8, closed=True); kn = G.lathe([(0.0090, 0.036), (0.0080, 0.042), (0.0040, 0.046), (0, 0.047)], (0, 0, 0), 'y', gd, seg=16, cap=False); setdown(G, [cap, rg, kn], T_((x, h, 0.172)))
        ft = G.lathe([(0, -0.022), (0.030, -0.020), (0.0440, -0.008), (0.0475, 0.006), (0.0475, 0.030), (0.0455, 0.034)], (0, 0, 0), 'y', dk, seg=28, cap=False, sharp=50); G.move(ft, T_((x, -0.066, 0.172)))
        P.sew(tq, [(x, y) for y in (0.44, 0.35, 0.25, 0.15, 0.05, -0.02)], M.seam, 0.0060, th=0.0012)
    AL = G.tree(o, *[q for q in uniq(G) if q.data.materials[0] in (M.cl,)])
    for y in (0.408, -0.008):                                        # broad bands, drawn tight over the three of them
        B_ = [(0.1445, y, 0.012), (0.1465, y, 0.070), (0.1450, y, 0.150), (0.1385, y, 0.190), (0.1180, y, 0.2130), (0.0900, y, 0.2195), (0.0450, y, 0.2205), (0, y, 0.2208)]; B_ += [(-a, b, c) for a, b, c in B_[-2::-1]]; G.strip(B_, 0.034, rc, nrm=lambda t: (math.cos(PI * t), 0, 1.15 * math.sin(PI * t) ** 0.7 + 0.02), th=0.0032, ds=0.0105)
        for s in (1, -1): put('trm', P.tri(0.034), at(s * 0.1500, y, 0.100, (s, 0, 0)))
    # shield
    SH = curved([(0, 0.018), (0.050, 0.046), (0.094, 0.104), (0.124, 0.200), (0.128, 0.300), (0.112, 0.370), (0.060, 0.388), (0, 0.396)]); dm = lambda x, y: 0.026 * (1 - (x / 0.13) ** 2) + 0.010 * (1 - ((y - 0.21) / 0.2) ** 2)
    full(G, SH, ur, th=0.0070, z=0.2080, trim=gd, tw=0.0050, r=0.010, bev=0.0026, tin=0.0006, step=0.0115, dens=1.25, dome=dm)
    E = osprey(G, gd, dk, 1.62); G.wrap(E, lambda v: Vector((v.x, v.y, v.z + dm(v.x, v.y + 0.205)))); [G.move(q, T_((0, 0.2050, 0.2152))) for q in E]
    for s in (1, -1):
        for x, y in ((0.108, 0.345), (0.108, 0.205), (0.060, 0.074)): put('rv', lambda: rivet(G, gd, 0.0056, 0.0034), at(s * x, y, 0.2148 + dm(x, y), (0.35 * s * x / 0.1, 0, 1)))
        for y in (0.330, 0.160): G.strip([(s * 0.118, y, 0.206), (s * 0.138, y, 0.190), (s * 0.150, y, 0.150), (s * 0.147, y, 0.100)], 0.024, M.lea, nrm=(s, 0, 0.5), th=0.0036)
    P.handle(0.528, x=0.046, z=0.030); P.back(0.128, -0.050, 0.480); P.harness((0.132, 0.040, 0.004), cover=rc, width=0.058); P.hips(0.136)
    return G


# ------------------------------------------------------------------ 隠密行動パック「朧」: matt black facets, a red moon half behind bars of haze
def bp_oboro():
    C = (0.0120, 0.0115, 0.0135); M = sewn('o', C, web=(0.0100, 0.0095, 0.0110), pale=2.4, weave='plain', crease=0.0012, scuff=0.06, dirt=0.15); sk = cloth('sko', (0.0165, 0.0155, 0.0180), 'canvas', p=0.0013, rough=0.72, bump=0.00016, wdark=0.3, fade=0.6, fadec=(0.060, 0.057, 0.064), crease=0.0006, dirt=0.18, scuff=0.08); moon = hard('moo', (0.330, 0.0120, 0.0100), rough=0.44, wear=0.15, wearc=(0.42, 0.05, 0.03), wearm=0.0, patina=((0.165, 0.0070, 0.0070), 0.85), scratch=0.1, grain=0.0006, grainsc=90, noisec=0.34, dirt=0.1, edge=0.002); sv = steel('svo', (0.34, 0.33, 0.35), rough=0.30); blk = shade('blo', (0.0130, 0.0125, 0.0145), rough=0.48, wearc=(0.10, 0.095, 0.11)); rc = red_cloth('rco')
    P = Pk('bp_oboro', 82, M, blk, cordm('coo', (0.34, 0.016, 0.018)), gain=0.94); G, put = P.G, P.put; G.crisp = 20
    W = [(-0.080, 0.118), (-0.030, 0.150), (0.150, 0.170), (0.390, 0.166), (0.470, 0.138)]; Z = [(-0.080, 0.128), (-0.030, 0.178), (0.150, 0.210), (0.390, 0.190), (0.470, 0.150)]; w, z = (lambda y: curve(W, y)), (lambda y: curve(Z, y))
    sect = lambda y, a, d, z0=0.006: (lambda h: [(x, y - 0.0 * q, q) for x, q in h] + [(-x, y, q) for x, q in reversed(h)])([(a * 0.94, z0), (a, d * 0.46), (a * 0.80, d * 0.86), (a * 0.34, d)]); ring = lambda y: sect(y, dict(W)[y], dict(Z)[y])
    sh = G.loft([ring(y) for y, _ in W], sk, sharp=6, dens=1.0); T = G.tree(sh); ys = [q[0] for q in W]
    for y, y2 in zip(ys, ys[1:-1]):                                  # taped seams along the folds
        for k in (1, 2, 3): a, b = ring(y)[k], ring(y2)[k]; G.mir(G.strip([Vector(a).lerp(Vector(b), t / 6) for t in range(7)], 0.0075, blk, nrm=(a[0] * 2.2, 0.1, a[2] * 0.9), th=0.0016, ds=0.012, curve=False))
    # the hood in red, the great face of this pack beside the moon: pulled over the top, its front edge a point, black lining under it
    def hood(o_, y0, y1, y2, drop_): R_ = [sect(y0, w(0.390) + o_, z(0.390) + o_), sect(y1, 0.150 + o_, 0.172 + o_), sect(y2, 0.096 + o_, 0.118 + o_)]; R_[0] = [(x, y - drop_ * (1 - abs(x) / 0.19) * (1 if q > 0.15 else q / 0.15 * 0.6), q + 0.002) for x, y, q in R_[0]]; return R_
    G.loft(hood(0.0065, 0.392, 0.486, 0.546, 0.034), blk, sharp=6, dens=0.8); hd = G.loft(hood(0.0120, 0.404, 0.490, 0.552, 0.034), rc, sharp=6, dens=1.0); TH_ = G.tree(hd)
    for s in (1, -1): st = G.strip([(s * 0.120, y, 0.5) for y in (0.470, 0.440, 0.410)], 0.024, M.web, TH_, D, ds=0.011, lift=0.0008, th=0.0026)
    # a flat wedge of a pocket below, one fin at each side
    wp = [sect(-0.052, 0.112, 0.196, 0.120), sect(-0.030, 0.124, 0.216, 0.120), sect(0.070, 0.128, 0.232, 0.120), sect(0.112, 0.118, 0.214, 0.120)]; G.loft(wp, sk, sharp=6); TW = G.tree(uniq(G)[-1]); P.hzip(TW, -0.074, 0.074, 0.060, n=6); G.strip([(0.100 * q, -0.008, 0.5) for q in (-1, -0.5, 0, 0.5, 1)], 0.030, rc, TW, D, ds=0.012, lift=0.0008); P.hang(TW, (-0.066, 0.062, 0.5), D, 0.05)
    c = Vector((0, 0.2480, z(0.248) - 0.002)); R0 = 0.1260; A = at(c.x, c.y, c.z, (0, 0.02, 1))
    setdown(G, [G.lathe([(0, 0.0190), (R0 * 0.35, 0.0180), (R0 * 0.70, 0.0140), (R0 * 0.94, 0.0080), (R0, 0.0040), (R0, -0.030)], (0, 0, 0), 'z', moon, seg=72, cap=False, sharp=50), G.tube([(R0 * 1.012 * math.cos(TAU * i / 64), R0 * 1.012 * math.sin(TAU * i / 64), 0.0030) for i in range(64)], 0.0034, sv, seg=9, closed=True)], A)
    hz = lambda x, y, L, h, zz: G.move(full(G, rrect(L, h, h * 0.49, 7), blk, th=0.0058, z=zz, trim=sv, tw=0.0018, r=0.0006, bev=0.0018, tin=0.0004, step=0), A @ T_((x, y, 0))) 
    for x, y, L, h, zz in ((0.046, -0.016, 0.170, 0.0260, 0.0180), (-0.030, -0.0405, 0.190, 0.0260, 0.0200), (0.050, -0.0650, 0.150, 0.0260, 0.0180), (-0.040, 0.0560, 0.140, 0.0220, 0.0160), (-0.078, 0.0352, 0.090, 0.0220, 0.0175)): hz(x, y, L, h, zz)
    for s in (1, -1):                                                # two red slashes down each side, the closures of the flank pockets
        for y0, y1, k in ((0.350, 0.200, 0), (0.165, 0.020, 1)): G.strip([(s * 0.5, lerp(y0, y1, i / 8), lerp(0.090, 0.055, i / 8)) for i in range(9)], 0.0190, rc, T, (s, 0, 0), ds=0.011, curve=False, th=0.0026, lift=0.0010); G.strip([(s * 0.5, lerp(y0 - 0.006, y1 + 0.006, i / 8), lerp(0.090, 0.055, i / 8)) for i in range(9)], 0.0090, P.zip, T, (s, 0, 0), ds=0.011, curve=False, th=0.0020, lift=0.0032); P.hang(T, (s * 0.5, y0 - 0.012, 0.0885), (s, 0, 0))
    P.handle(0.530, x=0.040, z=0.030, h=0.036); P.back(0.136, -0.056, 0.470); P.harness((0.138, 0.040, 0.004), outer=sk, cover=rc, width=0.058)
    return G


# ------------------------------------------------------------------ 火薬庫背負子「山鳴」: three red powder kegs on a carrying frame
def keg(G, red, hoop, lid, L=0.300, r=0.078, n=14):
    """Keg lying along x: staves with their joints, four hoops, recessed heads."""
    R = lambda x: r * (1 - 0.14 * (abs(x) / (L / 2)) ** 2.0); K_ = [(k + d) / n for k in range(n) for d in (0.0, 0.07, 0.5, 0.93)]; rings = []
    for i in range(15): x = lerp(-L / 2, L / 2, i / 14); rings.append([(x, (R(x) - (0.0030 if (q * n) % 1 < 1e-6 else 0)) * math.cos(TAU * q), (R(x) - (0.0030 if (q * n) % 1 < 1e-6 else 0)) * math.sin(TAU * q)) for q in K_])
    o = [G.loft(rings, red, sharp=34, cap=False, seams=(0,), dens=1.1)]
    for x in (-0.44, -0.24, 0.24, 0.44): x *= L; o.append(G.lathe([(R(x - 0.007) + 0.0004, -0.0075), (R(x) + 0.0036, -0.0062), (R(x) + 0.0036, 0.0062), (R(x + 0.007) + 0.0004, 0.0075)], (x, 0, 0), 'x', hoop, seg=44, cap=False, sharp=40))
    for s in (1, -1): x = s * L / 2; o.append(G.lathe([(R(x), 0), (R(x) * 0.90, s * 0.0006), (R(x) * 0.88, -s * 0.009), (0, -s * 0.009)], (x, 0, 0), 'x', lid, seg=44, cap=False, sharp=40)); o.append(G.lathe([(0.011, -s * 0.010), (0.011, -s * 0.004), (0.007, -s * 0.002), (0, -s * 0.002)], (x, 0.022, 0), 'x', hoop, seg=14, cap=False))
    return o


def bp_yamanari():
    C = (0.150, 0.098, 0.048); M = sewn('y', C, web=(0.060, 0.036, 0.020), weave='canvas', pale=2.0, crease=0.0032, scuff=0.45, thread=(0.42, 0.29, 0.13)); br = gold('bry', rough=0.34); red = hard('kgy', (0.270, 0.0125, 0.0100), rough=0.46, wear=0.8, wearc=(0.150, 0.066, 0.030), wearm=0.0, wearr=0.6, edge=0.0024, patina=((0.130, 0.0085, 0.0075), 0.55), scratch=0.7, brushed=True, grain=0.0005, noisec=0.28, dirt=0.24); wd = wood('wdy'); rp = cloth('rpy', (0.42, 0.315, 0.175), 'lace', rough=0.85, bump=0.0011, fade=0.4, crease=0, dirt=0.35); lid = wood('ldy', (0.215, 0.118, 0.052)); fz = cloth('fzy', (0.030, 0.028, 0.026), 'lace', bump=0.0008, crease=0)
    P = Pk('bp_yamanari', 83, M, br, cordm('coy', (0.34, 0.20, 0.08)), gain=0.88); G, put = P.G, P.put; zc = 0.122
    for i, y in enumerate((0.032, 0.190, 0.348)): put('keg', lambda: keg(G, red, br, lid), T_((0, y, zc)) @ (Matrix.Rotation(0.5 * i, 4, 'X')))
    # the frame: two uprights, rungs, two arms below that carry the load
    for s in (1, -1):
        x = s * 0.176; G.tube([(x, -0.110, 0.022), (x, 0.20, 0.020), (x * 1.01, 0.470, 0.014), (x * 1.10, 0.590, 0.000)], 0.0125, wd, seg=12, bend=0.06); G.tube([(x, -0.060, 0.022), (x, -0.066, 0.100), (x, -0.058, 0.225), (x, -0.030, 0.240)], 0.0112, wd, seg=12, bend=0.03)
        for y in (-0.050, 0.110, 0.270, 0.430): [G.tube([(x + 0.0155 * math.cos(TAU * i / 14), y + 0.0062 * k, 0.019 + 0.0155 * math.sin(TAU * i / 14)) for i in range(14)], 0.0036, rp, seg=7, closed=True) for k in (-1, 0, 1)]
    for y in (-0.050, 0.110, 0.270, 0.430): G.tube([(-0.184, y, 0.022), (0.184, y, 0.022)], 0.0095, wd, seg=10)
    for z in (0.100, 0.205): G.tube([(-0.186, -0.062, z), (0.186, -0.062, z)], 0.0090, wd, seg=10)
    KT = G.tree(*[q for q in uniq(G) if q.data.materials[0] == red]); 
    # all kegs as one surface for the lashings
    vs = []; 
    def front(y, x): best = 0.0; r0 = 0.078 * (1 - 0.14 * (abs(x) / 0.15) ** 2); return max([zc + math.sqrt(max(0, r0 * r0 - (y - c) ** 2)) for c in (0.032, 0.190, 0.348)] + [zc + 0.030])
    for s in (1, -1):
        P0 = [(s * 0.100, y, front(y, 0.100) + 0.003) for y in [lerp(-0.052, 0.428, i / 40) for i in range(41)]]; P0 = [P0[0][:1] + (-0.060, 0.120)] + P0 + [(s * 0.100, 0.436, 0.110), (s * 0.100, 0.440, 0.040)]; G.strip(smooth2_(P0), 0.0300, M.lea, nrm=lambda t: (0, math.sin((t - 0.5) * 1.6), 1), th=0.0042, curve=False, ds=0.011); put('ro', lambda: roller(G, br, br, 0.038, 0.042, 0.0034), at(s * 0.100, 0.356, front(0.356, 0.1) + 0.0064))
    # the warning board on the middle keg
    sg = hard('sgy', (0.52, 0.48, 0.40), rough=0.6, wear=0.5, wearc=(0.16, 0.09, 0.05), wearm=0, scratch=0.5, dirt=0.3, decals=[dict(img=dec('sign_hi'), at=(0, 0.190, 0.215), n=D, w=0.128, h=0.128, rough=0.55, worn=0.18, depth=0.05)]); full(G, [(0, 0.120), (0.070, 0.190), (0, 0.260), (-0.070, 0.190)], sg, th=0.0050, z=0.2060, trim=br, tw=0.0034, r=0.004, bev=0.0012, tin=0.0004, step=0.02, dens=1.3); G.mir(G.cbox(0.060, 0.190, 0.200, 0.020, 0.016, 0.014, br, bev=0.002)); [put('hx', lambda: rivet(G, br, 0.0052, 0.0032), at(x, y, 0.2110)) for x, y in ((0.054, 0.190), (-0.054, 0.190), (0, 0.246), (0, 0.134))]
    # canvas roll over the top, tied with rope; a coil of fuse at each side
    rl = G.soft((0, 0.492, 0.090), (0.390, 0.112, 0.118), M.cl, r=0.055, res=0.0122, slack=0.10, press=0.0013, pin=0.5, hold=(), rough=0.012); tr = G.tree(rl); tg = cloth('tgy', (0.02, 0.016, 0.012), 'canvas', p=0.0018, crease=0, decals=[dict(img=dec('tape_happa'), at=(0, 0.486, 0.15), n=D, w=0.118, h=0.0337, rough=0.8, relief=0.0006, worn=0.08, depth=0.1)]); q = G.board(rect(0.122, 0.037, 0.003, 3), 0.0024, tg, bev=0.0007, step=0.010); G.drape(q, tr, D, lift=0.0004, at=(0, 0.486, 0))
    for s in (1, -1):
        for dx in (-0.0062, 0.0062): rope(G, [u + n * 0.0038 for u, n in (G.on(tr, (s * 0.110 + dx, 0.492, 0.090), (0, math.cos(TAU * i / 26), math.sin(TAU * i / 26))) for i in range(27))], 0.0052, rp)
        P.sew(tr, [(s * 0.165, 0.492 + 0.12 * math.cos(TAU * i / 22), 0.090 + 0.12 * math.sin(TAU * i / 22)) for i in range(23)], M.seam, 0.012, d=lambda p: (0, p[1] - 0.492, p[2] - 0.090))
        for k in range(4): G.tube([(s * (0.200 + 0.0035 * k), 0.300 + (0.056 - 0.0090 * k) * math.cos(TAU * i / 26), 0.085 + (0.046 - 0.0085 * k) * math.sin(TAU * i / 26)) for i in range(26)], 0.0050, red_cloth('fuy', (0.32, 0.018, 0.014), 'lace', crease=0) if k % 2 == 0 else fz, seg=8, closed=True)
        G.strip([(s * 0.186, 0.352, 0.040), (s * 0.206, 0.350, 0.066), (s * 0.220, 0.345, 0.085), (s * 0.206, 0.342, 0.104), (s * 0.170, 0.340, 0.116)], 0.022, M.lea, nrm=lambda t, s=s: (s * math.sin(PI * t) + s * 0.1, 0, -math.cos(PI * t)), th=0.0034)
    P.back(0.140, -0.040, 0.460, m=M.cl); P.harness((0.160, 0.050, 0.000), outer=M.cl, cover=M.lea, width=0.060, thick=0.020); P.hips(0.160, outer=M.cl)
    return G


def smooth2_(P, ds=0.011): return even([Vector(p) for p in P], ds)


# ------------------------------------------------------------------ 絶縁工具背嚢「雷鳥」: a cream porcelain shell, a red field with a gilt bolt, two columns of insulators
def bp_raicho():
    C = (0.120, 0.095, 0.060); M = sewn('t', C, web=(0.040, 0.030, 0.021), pale=2.2, crease=0.0020, scuff=0.2); cr = hard('crt', (0.500, 0.440, 0.320), rough=0.24, wear=0.5, wearc=(0.17, 0.115, 0.075), wearm=0.0, wearr=0.6, edge=0.0030, patina=((0.33, 0.27, 0.18), 0.5), scratch=0.35, grain=0.00012, noisec=0.12, dirt=0.25); gz = lacquer('gzt', (0.270, 0.0110, 0.0095), rough=0.16, wear=0.35, scratch=0.15, grain=0.0001); gd = gold('gdt', rough=0.24); gm = gunmetal('gmt')
    P = Pk('bp_raicho', 84, M, gd, cordm('cot', (0.36, 0.022, 0.020)), gain=0.93); G, put = P.G, P.put
    o, T = P.bag((0, 0.205, 0.048), (0.330, 0.430, 0.094), M.cl, (0.040, 0.034), r=0.026, pin=0.85, slack=0.05)
    wd = lambda y: curve([(-0.02, 0.138), (0.06, 0.158), (0.30, 0.160), (0.39, 0.144), (0.435, 0.108)], y); dz = lambda y: curve([(-0.02, 0.166), (0.06, 0.198), (0.24, 0.212), (0.36, 0.198), (0.435, 0.156)], y)
    sec = lambda x, y: dz(y) - 0.050 * max(0, abs(x) / wd(y) - 0.35) ** 1.8 / 0.65 ** 1.8
    sh, ts = P.shell((0, 0.208, 0.130), (0.32, 0.456, 0.130), cr, r=0.030, res=0.0125, shape=lambda x, y, z, p: Vector((p.x / 0.16 * wd(p.y), p.y, 0.072 + (sec(p.x / 0.16 * wd(p.y), p.y) - 0.072) * (p.z - 0.065) / 0.130)))
    on = lambda off=0.0: (lambda v: Vector((v.x, v.y, sec(v.x, max(-0.01, min(0.43, v.y))) + v.z + off)))
    G.strip([(s, 0.0, 0.5) for s in (0,)] * 2 + [(0, 0.01, 0.5)], 0.01, gd, ts, D) if 0 else None
    fld = curved([(0, 0.022), (0.060, 0.036), (0.116, 0.074), (0.124, 0.230), (0.112, 0.352), (0.070, 0.396), (0, 0.404)])
    for q in full(G, fld, gz, th=0.0056, z=0.0006, trim=gd, tw=0.0044, r=0.010, bev=0.0024, tin=0.0004, step=0.0115, dens=1.25): G.wrap(q, on())
    bolt = [(0.018, 0.376), (-0.046, 0.204), (-0.004, 0.210), (-0.030, 0.052), (0.048, 0.246), (0.008, 0.240), (0.054, 0.376)]
    b = G.board(bolt, 0.0090, gd, bev=0.0030, seg=2, z=0.0056, step=0.0125, sharp=28, dens=1.3); G.wrap(b, on())
    for s in (1, -1):                                                # wing feathers either side of the bolt: the thunder bird
        for i in range(6):
            x0, y0 = 0.034 - 0.001 * i, 0.262 - 0.021 * i; L = 0.082 - 0.0075 * i; a = RAD(50 - 11 * i); d = Vector((math.cos(a), math.sin(a))); n = Vector((-d.y, d.x)); k = Vector((x0, y0)); Q = [tuple(k - n * 0.0075), tuple(k + d * L * 0.7 - n * 0.0115), tuple(k + d * L), tuple(k + d * L * 0.72 + n * 0.0095), tuple(k + n * 0.0070)]; f = G.board(outline(Q, 1, s), 0.0032, gd, bev=0.0010, seg=1, z=0.0054 + 0.0007 * (i % 2), step=0.0125, sharp=28, dens=1.2); G.wrap(f, on())
    for s in (1, -1):
        for x, y in ((0.138, 0.345), (0.142, 0.215), (0.140, 0.085)): p = Vector((s * x, y, sec(x, y))); put('hx', lambda: hexbolt(G, gd, 0.0056, 0.0036), frame(p + Vector((0, 0, 0.0002)), (s * 0.55, 0, 1)))
    for y in (0.006, 0.412): L_ = [lerp(-0.94, 0.94, i / 20) * wd(y) for i in range(21)]; G.strip([(x, y, sec(x, y) + 0.0004) for x in L_], 0.0110, gd, nrm=lambda t: (1.3 * (t - 0.5), 0.3 if y > 0.2 else -0.3, 1), th=0.0030, curve=False, ds=0.012)
    # insulator columns
    def column():
        pr = [(0.0165, 0.0)]
        for k in range(7): y = 0.008 + 0.0480 * k; r = 0.0470 if k % 2 == 0 else 0.0400; pr += [(0.0170, y), (0.0200, y + 0.0030), (r - 0.004, y + 0.0060), (r, y + 0.0095), (r - 0.0015, y + 0.0125), (0.0250, y + 0.0230), (0.0175, y + 0.0300)]
        pr += [(0.0165, 0.346)]; return [G.lathe(pr, (0, 0, 0), 'y', gz, seg=32, cap=False, sharp=38, bev=0), G.lathe([(0, -0.030), (0.0230, -0.029), (0.0250, -0.024), (0.0250, -0.004), (0.0190, 0.004)], (0, 0, 0), 'y', gd, seg=24, cap=False), G.lathe([(0.0190, 0.342), (0.0240, 0.348), (0.0240, 0.364), (0.0130, 0.370), (0.0100, 0.382), (0.0190, 0.392), (0.0235, 0.408), (0.0180, 0.424), (0, 0.432)], (0, 0, 0), 'y', gd, seg=24, cap=False, sharp=60)]
    for s in (1, -1):
        put('col', column, T_((s * 0.206, 0.030, 0.098)))
        for y in (0.036, 0.392): G.cbox(s * 0.172, y, 0.098, 0.040, 0.020, 0.030, gm, bev=0.003)
        G.tube([(s * 0.206, 0.440, 0.098), (s * 0.190, 0.490, 0.100), (s * 0.110, 0.500, 0.106), (s * 0.060, 0.470, 0.110), (s * 0.050, 0.420, 0.120)], 0.0060, gz, seg=9, bend=0.03); G.cyl((s * 0.050, 0.410, 0.1215), (s * 0.052, 0.445, 0.1150), 0.0110, gd, seg=16, bev=0.0015)
    lb = cloth('lbt', (0.4, 0.35, 0.25), 'plain', crease=0, fade=0.2, decals=[dict(img=dec('label_denki'), at=(0.17, 0.140, 0.046), n=(1, 0, 0), w=0.060, h=0.040, rough=0.6, worn=0.15, depth=0.05)]); q = G.board(rect(0.064, 0.043, 0.003, 3), 0.0016, lb, bev=0.0005, step=0.011); u, n = G.on(T, (0, 0.140, 0.046), (1, 0, 0)); G.move(q, frame(Vector((u.x + 0.0016, 0.140, 0.046)), (1, 0, 0)))
    P.sew(T, [(x, y, z) for x, y, z in arch(0.30, 0.060, 0.50, 0.10, 0.030)], P.zip, 0.0160, d=lambda p: (p[0], max(0, p[1] - 0.36) * 3, 0), lift=0.0014) if 0 else None
    P.handle(0.424, x=0.044, z=0.028, h=0.040, m=M.lea); P.back(0.146, 0.000, 0.420); P.harness((0.146, 0.050, 0.004), cover=M.lea, width=0.060, thick=0.020)
    return G


# ------------------------------------------------------------------ 灯器背負箱「夜光」: the lantern of a lighthouse — red tower, brass gallery, a burning lens, a red dome
def bp_yako():
    C = (0.040, 0.030, 0.022); M = sewn('n', C, web=(0.030, 0.021, 0.014), pale=2.6, crease=0.0018, scuff=0.2); ur = lacquer('urn', (0.235, 0.0070, 0.0060), rough=0.50); br = gold('brn', (0.45, 0.275, 0.085), patina=((0.085, 0.062, 0.030), 0.7)); dk = shade('dkn', (0.020, 0.017, 0.014)); gl = hard('gln', (0.62, 0.25, 0.040), rough=0.16, metal=0.0, wear=0, scratch=0, grain=0, dirt=0.05, noisec=0.1, emit=(0.62, 0.170, 0.012)); gs = hard('gsn', (0.30, 0.140, 0.035), rough=0.07, wear=0, scratch=0.05, grain=0, dirt=0.15, emit=(0.20, 0.065, 0.008))
    P = Pk('bp_yako', 85, M, br, cordm('con', (0.36, 0.20, 0.06)), gain=0.92); G, put = P.G, P.put; zc = 0.118
    # tower: a red box that narrows upwards, brass at its edges, a door
    bx, tb = P.shell((0, 0.030, zc), (0.300, 0.200, 0.206), ur, r=0.012, shape=lambda x, y, z, p: Vector((p.x * (1 - 0.05 * y), p.y, zc + (p.z - zc) * (1 - 0.03 * y))))
    for s in (1, -1):
        for z in (1, -1): G.tube([(s * (0.1500 * (1 - 0.05 * t) - 0.003), 0.030 + 0.100 * t, zc + z * (0.103 * (1 - 0.03 * t) - 0.003)) for t in (-1, 0, 1)], 0.0068, br, seg=10)
    dr = full(G, [(-0.052, -0.050), (0.052, -0.050), (0.052, 0.060)] + [(0.052 * math.cos(a), 0.060 + 0.044 * math.sin(a)) for a in (PI * i / 10 for i in range(1, 10))] + [(-0.052, 0.060)], ur, th=0.0060, z=0.2215, trim=br, tw=0.0036, r=0.001, bev=0.0018, tin=0.0004, step=0); G.cyl((0.034, 0.020, 0.226), (0.034, 0.020, 0.238), 0.0062, br, seg=14, bev=0.001); [G.cbox(-0.050, y, 0.2270, 0.024, 0.010, 0.006, br, bev=0.0015) for y in (-0.024, 0.060)]
    for k in range(5): G.cbox(0, -0.030 + 0.016 * k, 0.2285, 0.060, 0.0052, 0.0050, br, bev=0.001)
    for s in (1, -1): put('rvs', lambda: rivet(G, br, 0.0052, 0.0032), at(s * 0.125, -0.050, 0.2235)); [put('rvs', None, at(s * 0.125 * (1 - 0.0005 * y), y, 0.2215)) for y in (0.0, 0.050, 0.100)]
    ov = lambda r, y, rz=None, n=8, ph=PI / 8: [Vector((r * math.cos(TAU * i / n + ph), y, zc + (rz or r * 0.70) * math.sin(TAU * i / n + ph))) for i in range(n)]
    def deck(y0, y1, r, m, rz=None, bev=0.003): o = G.loft([ov(r - bev, y0, (rz or r * 0.7) - bev), ov(r, y0 + bev, rz), ov(r, y1 - bev, rz), ov(r - bev, y1, (rz or r * 0.7) - bev)], m, sharp=30); return o
    deck(-0.090, -0.066, 0.176, dk, 0.120); deck(0.128, 0.146, 0.190, br, 0.122)
    # gallery rail
    for y, r in ((0.172, 0.0034), (0.196, 0.0042)): G.tube(ov(0.184, y, 0.118), r, br, seg=8, closed=True)
    for i, p in enumerate(ov(0.184, 0.0, 0.118)): G.cyl((p.x, 0.144, p.z), (p.x, 0.204, p.z), 0.0046, br, seg=10); q = ov(0.184, 0.0, 0.118)[(i + 1) % 8]; m_ = (p + q) / 2; G.cyl((m_.x, 0.144, m_.z), (m_.x, 0.196, m_.z), 0.0030, br, seg=8)
    # lantern room: glass between eight posts, the lens in front
    room = G.loft([ov(0.140, y, 0.090) for y in (0.144, 0.270, 0.396)], gs, sharp=20, cap=False, dens=0.8)
    for p in ov(0.143, 0.0, 0.092): G.cyl((p.x, 0.142, p.z), (p.x, 0.400, p.z), 0.0066, br, seg=10)
    for y in (0.150, 0.392): G.tube(ov(0.146, y, 0.095), 0.0062, br, seg=8, closed=True)
    R0 = 0.1120; A = at(0, 0.2720, zc + 0.088); pr = [(0, 0.030), (R0 * 0.14, 0.0290), (R0 * 0.26, 0.0240), (R0 * 0.30, 0.0190)]
    for k in range(5): a, b = R0 * (0.31 + 0.125 * k), R0 * (0.31 + 0.125 * (k + 1)) - 0.0012; pr += [(a, 0.0275 - 0.0030 * k), (lerp(a, b, 0.45), 0.0245 - 0.0032 * k), (b, 0.0165 - 0.0032 * k)]
    lens = [G.lathe(pr + [(R0 * 0.95, -0.004)], (0, 0, 0), 'z', gl, seg=60, cap=False, sharp=20), G.lathe([(R0 * 0.93, 0.0020), (R0 * 0.94, 0.0140), (R0 * 0.99, 0.0180), (R0 * 1.07, 0.0160), (R0 * 1.12, 0.0100), (R0 * 1.12, -0.012)], (0, 0, 0), 'z', br, seg=60, cap=False, sharp=40)]
    for k in range(12): a = TAU * (k + 0.5) / 12; q = hexbolt(G, br, 0.0044, 0.0030); G.move(q, frame((R0 * 1.03 * math.cos(a), R0 * 1.03 * math.sin(a), 0.0165), D)); lens += q
    for a in (PI / 2, PI * 7 / 6, PI * 11 / 6): lens.append(G.cyl((R0 * 0.30 * math.cos(a), R0 * 0.30 * math.sin(a), 0.0285), (R0 * 0.98 * math.cos(a), R0 * 0.98 * math.sin(a), 0.0150), 0.0026, br, seg=8))
    setdown(G, lens, A)
    # dome
    deck(0.396, 0.414, 0.176, br, 0.116); RR = [(0.166, 0.412), (0.158, 0.436), (0.132, 0.470), (0.090, 0.500), (0.046, 0.518), (0.034, 0.522)]; G.loft([ov(r, y, r * 0.66) for r, y in RR], ur, sharp=24)
    for i in range(8): G.tube([ov(r + 0.001, y + 0.001, r * 0.66 + 0.001)[i] for r, y in RR], 0.0040, br, seg=8)
    G.lathe([(0.040, 0.514), (0.040, 0.522), (0.026, 0.530), (0.022, 0.548), (0.030, 0.552), (0.030, 0.558), (0.014, 0.562), (0.019, 0.574), (0.0160, 0.588), (0.006, 0.595), (0.004, 0.612), (0, 0.614)], (0, 0, zc), 'y', br, seg=24, cap=False, sharp=45)
    for s in (1, -1): G.strip([(s * 0.100, -0.080, 0.018), (s * 0.100, 0.10, 0.016), (s * 0.100, 0.30, 0.014), (s * 0.100, 0.420, 0.014)], 0.034, M.lea, nrm=BK, th=0.006); G.tube([(s * 0.146, -0.060, 0.018), (s * 0.146, 0.200, 0.016), (s * 0.140, 0.440, 0.012)], 0.0080, br, seg=10)
    for y in (-0.060, 0.190, 0.438): G.tube([(-0.146, y, 0.017), (0.146, y, 0.017)], 0.0064, br, seg=10)
    G.move(G.soft((0, 0.205, 0.014), (0.270, 0.500, 0.026), M.cl, r=0.012, res=0.016, it=0, fold=0, hold=(), dens=0.6), Matrix()); P.back(0.134, -0.050, 0.450, m=M.cl); P.harness((0.142, 0.040, 0.002), outer=M.cl, cover=M.lea, width=0.060, thick=0.020); P.hips(0.144, outer=M.cl, pouch=False)
    return G


# ------------------------------------------------------------------ 磁気遮蔽コンテナ「羅針」: an eight-sided case in three layers, the whole front a compass
def bp_rashin():
    C = (0.022, 0.021, 0.021); M = sewn('c', C, web=(0.0165, 0.0155, 0.0150), pale=2.8, crease=0.0016, scuff=0.12); dcl = [dict(img=dec('tape_rashin'), at=(0, 0.018, 0.213), n=D, w=0.112, h=0.032, rough=0.5, worn=0.12, depth=0.03)]; ur = hard('urc', (0.250, 0.0105, 0.0100), rough=0.42, metal=0.1, wear=0.9, wearc=(0.34, 0.33, 0.33), wearm=0.9, wearr=0.3, edge=0.0030, patina=((0.150, 0.0080, 0.0080), 0.5), scratch=0.8, grain=0.0003, grainsc=520, noisec=0.18, dirt=0.2, decals=dcl); mu = steel('muc', (0.235, 0.230, 0.225), rough=0.34); gd = gold('gdc', rough=0.24); dk = hard('dkc', (0.0110, 0.0110, 0.0120), rough=0.30, wear=0.2, wearc=(0.1, 0.1, 0.1), wearm=0, scratch=0.2, dirt=0.12, decals=[dict(img=dec('dial_rashin'), at=(0, 0.248, 0.205), n=D, w=0.232, h=0.232, rough=0.45, worn=0.04, depth=0.04)]); wh = shade('whc', (0.62, 0.58, 0.48), rough=0.4, wearc=(0.4, 0.36, 0.3)); nd = lacquer('ndc', (0.36, 0.012, 0.011), rough=0.3); rub = rubber()
    P = Pk('bp_rashin', 86, M, gd, cordm('coc', (0.36, 0.022, 0.020)), gain=0.9); G, put = P.G, P.put; oc = lambda w, y0, y1, k: [(w, y0 + k), (w, y1 - k), (w - k, y1), (-w + k, y1), (-w, y1 - k), (-w, y0 + k), (-w + k, y0), (w - k, y0)][::1]
    for z0, z1, d, m in ((0.012, 0.070, 0.0, ur), (0.066, 0.084, 0.0120, mu), (0.080, 0.140, 0.0, ur), (0.136, 0.154, 0.0120, mu), (0.150, 0.208, 0.0, ur)): G.board(oc(0.188 - d, -0.038 + d, 0.452 - d, 0.072), z1 - z0, m, bev=0.0060 if m is ur else 0.002, seg=3, z=z0, step=0, dens=1.0)
    full(G, oc(0.172, -0.022, 0.436, 0.066), ur, th=0.0050, z=0.2070, trim=mu, tw=0.0050, r=0.003, bev=0.0016, tin=0.0006, step=0, dens=1.2)
    # the compass
    R0 = 0.1380; A = at(0, 0.2480, 0.2130); q = [G.lathe([(0, 0.0), (R0 * 0.88, 0.0)], (0, 0, 0), 'z', dk, seg=72, cap=False), G.lathe([(R0 * 0.855, -0.001), (R0 * 0.865, 0.0140), (R0 * 0.90, 0.0190), (R0 * 0.96, 0.0190), (R0 * 1.00, 0.0140), (R0 * 1.03, 0.0060), (R0 * 1.03, -0.003)], (0, 0, 0), 'z', gd, seg=72, cap=False, sharp=40)]
    for k in range(36): a = TAU * k / 36; q.append(G.cbox(R0 * 1.008 * math.cos(a), R0 * 1.008 * math.sin(a), 0.0085, 0.0050, 0.0042, 0.0130, gd, bev=0.0008, rot=(0, 0, a)))
    for k in range(8):                                               # the rose: every point half bright, half dark
        a = TAU * k / 8; L = (0.0660 if k % 2 == 0 else 0.0440); w = 0.0150 if k % 2 == 0 else 0.0110; z = 0.0026 if k % 2 == 0 else 0.0006
        for s, m in ((1, gd), (-1, wh)): f = G.board([(0, 0), (s * w, w * 1.15), (0, L)][::s], 0.0030, m, bev=0.0006, seg=1, step=0, z=z, sharp=25, dens=1.3); G.move(f, Matrix.Rotation(-a, 4, 'Z')); q.append(f)
    RN = Matrix.Rotation(RAD(-28), 4, 'Z'); n_ = [G.board([(0, 0.092), (-0.0090, 0.0), (0.0090, 0.0)], 0.0034, nd, bev=0.0008, step=0, z=0.0095, dens=1.3), G.board([(0, -0.092), (0.0090, 0.0), (-0.0090, 0.0)], 0.0034, mu, bev=0.0008, step=0, z=0.0095, dens=1.3), G.lathe([(0.0130, 0.0060), (0.0130, 0.0130), (0.0090, 0.0160), (0, 0.0168)], (0, 0, 0), 'z', gd, seg=24, cap=False)]; setdown(G, n_, RN); q += n_; setdown(G, q, A)
    # guards on the eight corners, clamps at the sides, feet
    for sx in (1, -1):
        for y, ky in ((0.452, 1), (-0.038, -1)):
            c = Vector((sx * 0.152, y - ky * 0.036, 0)); n = Vector((sx, ky, 0)).normalized()
            for z in (0.042, 0.178): g = [G.board(rect(0.070, 0.040, 0.006, 3), 0.0062, mu, bev=0.0018, step=0), *[w for dx in (-0.024, 0.024) for w in shift(G, hexbolt(G, gd, 0.0050, 0.0032), (dx, 0, 0.0060))]]; put('cg', lambda g=g: g, frame(c + n * 0.0004 + Vector((0, 0, z)), n, up=D)) if 'cg' not in put.m else [drop(G, o) for o in g] and put('cg', None, frame(c + n * 0.0004 + Vector((0, 0, z)), n, up=D))
        for y in (0.320, 0.090):
            cl = lambda: [G.board(soften(both([(0, -0.072), (0.014, -0.072), (0.019, -0.050), (0.013, 0.030), (0.020, 0.062), (0, 0.066)]), 0.003), 0.0080, mu, bev=0.0022, step=0, z=0.002), G.cyl((-0.020, 0.040, 0.008), (0.020, 0.040, 0.008), 0.0068, gd, seg=14, bev=0.001), G.board(rect(0.020, 0.032, 0.004, 3, 0, -0.036), 0.0030, nd, bev=0.001, step=0, z=0.0095)]; put('cl', cl, frame((sx * 0.1885, y, 0.110), (sx, 0, 0), up=BK))
        G.cbox(sx * 0.090, -0.050, 0.060, 0.050, 0.026, 0.040, rub, bev=0.006); G.cbox(sx * 0.090, -0.050, 0.165, 0.050, 0.026, 0.040, rub, bev=0.006)
    G.tube([(-0.070, 0.450, 0.110), (-0.070, 0.492, 0.110), (0.070, 0.492, 0.110), (0.070, 0.450, 0.110)], 0.0085, mu, seg=12, bend=0.018); G.cyl((-0.050, 0.492, 0.110), (0.050, 0.492, 0.110), 0.0125, M.lea, seg=16, bev=0.003); [G.cbox(s * 0.070, 0.455, 0.110, 0.034, 0.012, 0.034, gd, bev=0.003) for s in (1, -1)]
    P.back(0.150, -0.016, 0.440); P.harness((0.150, 0.050, 0.004), cover=M.lea, width=0.062, thick=0.021); P.hips(0.160, pouch=False)
    return G


def drop(G, o):
    """Takes an unused part out again."""
    for L in G.parts.values():
        if o in L: L.remove(o)
    bpy.data.objects.remove(o, do_unlink=True); return True


# ------------------------------------------------------------------ 釣合い背嚢「天秤」: a beam over the pack, two heavy red balls hung from its ends
def bp_tenbin():
    C = (0.034, 0.032, 0.034); M = sewn('w', C, web=(0.024, 0.022, 0.022), pale=2.4, crease=0.0024, scuff=0.18); ur = lacquer('urw', (0.275, 0.0095, 0.0105), rough=0.22, wear=0.4); gd = gold('gdw', rough=0.24); gm = gunmetal('gmw', (0.060, 0.058, 0.062)); rc = red_cloth('rcw')
    P = Pk('bp_tenbin', 87, M, gd, cordm('cow', (0.36, 0.022, 0.020)), gain=0.9); G, put = P.G, P.put
    o, T = P.bag((0, 0.208, 0.084), (0.262, 0.440, 0.160), M.cl, (0.050, 0.030), r=0.034, pin=0.78, slack=0.09)
    b, tb = P.bag((0, 0.050, 0.100), (0.436, 0.124, 0.196), M.cl2, (0.034, 0.034), r=0.034, pin=0.75, slack=0.09, res=0.0122); P.hzip(tb, -0.160, 0.160, 0.072, n=14); [P.hang(tb, (dx, 0.070, 0.5), D, tl) for dx, tl in ((-0.150, 0.05), (0.146, -0.06))]; P.sew(tb, [(lerp(-0.19, 0.19, i / 20), 0.018) for i in range(21)], rc, 0.0200, th=0.0024)
    # front plate: pillar and graduated arc of the scales
    F_ = curved([(0, 0.108), (0.074, 0.116), (0.104, 0.150), (0.108, 0.330), (0.090, 0.392), (0.050, 0.410), (0, 0.414)]); dm = lambda x, y: 0.016 * (1 - (x / 0.11) ** 2); z0 = 0.1660
    full(G, F_, ur, th=0.0070, z=z0, trim=gd, tw=0.0044, r=0.010, bev=0.0026, tin=0.0006, step=0.0120, dens=1.25, dome=dm); zf = z0 + 0.0070
    arc_ = lambda r, a0, a1, n: [(r * math.sin(RAD(lerp(a0, a1, i / n))), r * math.cos(RAD(lerp(a0, a1, i / n)))) for i in range(n + 1)]
    q = [G.board(arc_(0.086, -52, 52, 20)[::-1] + arc_(0.076, -52, 52, 20), 0.0030, gd, bev=0.0008, seg=1, step=0.012, dens=1.2)] + [G.board([(0.069 * math.sin(a) - 0.0012 * math.cos(a), 0.069 * math.cos(a) + 0.0012 * math.sin(a)), (0.0755 * math.sin(a) - 0.0012 * math.cos(a), 0.0755 * math.cos(a) + 0.0012 * math.sin(a)), (0.0755 * math.sin(a) + 0.0012 * math.cos(a), 0.0755 * math.cos(a) - 0.0012 * math.sin(a)), (0.069 * math.sin(a) + 0.0012 * math.cos(a), 0.069 * math.cos(a) - 0.0012 * math.sin(a))][::-1], 0.0022, gd, bev=0, step=0) for a in (RAD(-48 + 12 * k) for k in range(9))]
    q += [G.board([(-0.0060, 0.0), (0.0060, 0.0), (0.0012, 0.0740), (-0.0012, 0.0740)], 0.0044, gd, bev=0.0012, step=0.02, z=0.001), G.board(soften(both([(0, -0.118), (0.036, -0.118), (0.032, -0.104), (0.0120, -0.092), (0.0085, -0.020), (0.0150, 0.0), (0, 0.006)]), 0.002), 0.0060, gd, bev=0.0016, step=0.012, dens=1.2), G.lathe([(0.0200, 0.0), (0.0200, 0.0080), (0.0160, 0.0110), (0.0090, 0.0110), (0.0070, 0.0150), (0, 0.0160)], (0, 0, 0), 'z', gd, seg=28, cap=False)]; G.wrap(q, lambda v: Vector((v.x, v.y, v.z + dm(v.x, 0) - 0.016))); setdown(G, q, T_((0, 0.2760, zf + 0.0158)))
    for s in (1, -1):
        for x, y in ((0.086, 0.160), (0.090, 0.330)): put('hx', lambda: hexbolt(G, gd, 0.0056, 0.0036), at(s * x, y, zf + dm(x, y) - 0.0004, (s * 0.25, 0, 1)))
    # the beam
    zb = 0.120; BM = [Vector((x, 0.470 - 0.020 * (x / 0.2) ** 2 + 0.010 * math.cos(x / 0.2 * PI), zb)) for x in [lerp(-0.208, 0.208, i / 26) for i in range(27)]]
    G.strip(BM, 0.030, gd, nrm=(0, 1, 0), th=0.0110, edge=0.003, curve=False, ds=0.016); G.strip([p + Vector((0, -0.010, 0)) for p in BM[3:-3]], 0.014, gm, nrm=(0, 1, 0), th=0.0100, edge=0.002, curve=False, ds=0.016)
    piv = [G.cyl((0, 0.478, zb - 0.030), (0, 0.478, zb + 0.030), 0.0230, gd, seg=28, bev=0.003), G.cyl((0, 0.478, zb - 0.036), (0, 0.478, zb + 0.036), 0.0100, gm, seg=18, bev=0.002), G.cbox(0, 0.440, zb, 0.040, 0.060, 0.044, gm, bev=0.005), G.lathe([(0.012, 0.498), (0.014, 0.510), (0.008, 0.520), (0.011, 0.532), (0.007, 0.546), (0, 0.556)], (0, 0, zb), 'y', gd, seg=18, cap=False, sharp=60)]
    # balls in their rings, hung from the ends, resting over the lower bag
    R0 = 0.0720
    def ball():
        o = [G.lathe([(R0 * math.sin(a), -R0 * math.cos(a)) for a in (PI * i / 22 for i in range(23))], (0, 0, 0), 'y', ur, seg=40, cap=False, sharp=80, bev=0)]; o[0].data.materials; c = lambda ax, r, z=0.0: [(r * math.cos(TAU * i / 40), z, r * math.sin(TAU * i / 40)) if ax == 'y' else (r * math.cos(TAU * i / 40), r * math.sin(TAU * i / 40), z) if ax == 'z' else (z, r * math.cos(TAU * i / 40), r * math.sin(TAU * i / 40)) for i in range(40)]
        o += [G.tube(c('y', R0 + 0.0026), 0.0058, gd, seg=10, closed=True), G.tube(c('x', R0 + 0.0026), 0.0042, gd, seg=9, closed=True)]
        o += [G.lathe([(0.0200, R0 - 0.004), (0.0200, R0 + 0.0050), (0.0120, R0 + 0.0090), (0.0080, R0 + 0.0160), (0, R0 + 0.0170)], (0, 0, 0), 'y', gd, seg=22, cap=False, sharp=40), G.lathe([(0.0200, -R0 + 0.004), (0.0200, -R0 - 0.0060), (0.0100, -R0 - 0.0110), (0, -R0 - 0.0120)], (0, 0, 0), 'y', gd, seg=22, cap=False, sharp=40)]
        for k in range(4): a = TAU * (k + 0.5) / 4; h = hexbolt(G, gd, 0.0062, 0.0040); G.move(h, frame(((R0 + 0.0075) * math.cos(a), 0, (R0 + 0.0075) * math.sin(a)), (math.cos(a), 0, math.sin(a)))); o += h
        return o
    for s in (1, -1):
        cx, cy, cz = s * 0.1920, 0.2080, zb; put('ball', ball, T_((cx, cy, cz))); dish = G.lathe([(0.050, 0.0), (0.066, 0.006), (0.0740, 0.018), (0.0760, 0.018), (0.0700, 0.002), (0.0520, -0.006), (0, -0.007)], (cx, 0.120, cz), 'y', gm, seg=36, cap=False, sharp=40)
        y0, y1 = cy + R0 + 0.014, 0.446; n = 9
        for k in range(n): y = lerp(y0, y1, (k + 0.5) / n); h = (y1 - y0) / n * 0.86; lk = lambda: [G.tube([(-0.0060, -h / 2, 0), (0.0060, -h / 2, 0), (0.0060, h / 2, 0), (-0.0060, h / 2, 0)], 0.0027, gd, seg=8, bend=0.0055, closed=True)]; put('lk', lk, T_((cx + s * 0.006 * (k / n), y, cz)) @ Matrix.Rotation(PI / 2 * (k % 2), 4, 'Y'))
        G.strip([(s * 0.118, 0.300, 0.080), (s * 0.150, 0.300, 0.060), (s * 0.140, 0.200, 0.050), (s * 0.122, 0.200, 0.060)], 0.02, M.web, nrm=(s, 0, 0), th=0.002) if 0 else None
    P.handle(0.430, x=0.044, z=0.028, h=0.034); P.back(0.136, 0.000, 0.440); P.harness((0.146, 0.046, 0.004), cover=rc, width=0.060, thick=0.020)
    return G


# ------------------------------------------------------------------ 刺し子の大風呂敷「不知火」: a red quilted cloth round everything, knotted over the top
def bp_shiranui():
    K = dict(rough=0.8, worn=0.06, depth=0.30, relief=0.0008); dcs = [dict(img=dec('sashi_asa'), at=(0, 0.280, 0.20), n=D, up=(0, 1, 0), w=0.66, h=0.616, ncos=0.50, **K)] + [dict(img=dec('sashi_asa'), at=(s * 0.19, 0.280, 0.12), n=(s, 0, 0), w=0.66, h=0.616, ncos=0.72, **{**K, 'depth': 0.12}) for s in (1, -1)]
    C = (0.215, 0.0085, 0.0062); M = sewn('f', C, web=(0.0200, 0.0160, 0.0150), pale=1.5, weave='canvas', p=0.0020, crease=0.0040, scuff=0.16, thread=(0.66, 0.60, 0.48), dirtc=(0.05, 0.022, 0.016)); big = red_cloth('bgf', C, crease=0.0042, creasesc=11, decals=dcs); blk = red_cloth('bkf', (0.0200, 0.0160, 0.0150), crease=0.003); gd = gold('gdf'); rp = cloth('rpf', (0.50, 0.42, 0.28), 'lace', rough=0.85, bump=0.0011, fade=0.4, crease=0, dirt=0.3)
    P = Pk('bp_shiranui', 88, M, gd, rp, gain=0.90); G, put = P.G, P.put
    o, T = P.bag((0, 0.180, 0.128), (0.440, 0.380, 0.240), big, (0.150, 0.110), r=0.096, pin=0.6, slack=0.14, press=0.0014, res=0.0125, rough=0.014, fold=0.016, ff=7.0, shape=lambda x, y, z, p: Vector((p.x * (1 - 0.10 * max(0, y) ** 2), p.y, p.z + (0.018 * (1 - x * x) * (1 - 0.6 * y * y) if z > 0 else 0))))
    # the two corners of the cloth, crossed over the front, with their sewn hems
    for s, lf in ((-1, 0.0022), (1, 0.0056)):
        Q = [(s * 0.132, 0.270), (s * 0.108, 0.310), (s * 0.030, 0.334), (-s * 0.048, 0.330), (-s * 0.034, 0.280), (s * 0.016, 0.215), (s * 0.066, 0.150), (s * 0.118, 0.104), (s * 0.140, 0.130), (s * 0.146, 0.200)]; ar = sum(Q[i][0] * Q[(i + 1) % len(Q)][1] - Q[(i + 1) % len(Q)][0] * Q[i][1] for i in range(len(Q))); Q = Q if ar > 0 else Q[::-1]; Q = [(q.x, q.y) for q in smooth_path([(x, y, 0) for x, y in Q + Q[:1]], 0.012)][:-1]
        f = G.board(Q, 0.0036, blk if s < 0 else big, bev=0.0012, step=0.0120, dens=1.0); G.drape(f, T, D, lift=lf); tf = G.tree(f, o); e = inset(Q, 0.0060); P.sew(tf, e, M.bind, 0.0105, closed=True, th=0.0024)
    TA = G.tree(*[q for q in uniq(G)])
    # the knot: a tight middle, two full ears, the gathers that lead to it
    kn = G.soft((0, 0.402, 0.128), (0.086, 0.070, 0.088), big, r=0.032, res=0.0095, it=60, slack=0.10, hold=(), pin=0.4, fold=0.012, ff=16); band = G.pad([(0, 0.366, 0.172), (0, 0.392, 0.184), (0, 0.426, 0.166), (0, 0.440, 0.128), (0, 0.426, 0.090), (0, 0.392, 0.078)], 0.050, 0.018, big, lambda t: (0, math.sin(PI * t) + 0.1, math.cos(PI * t)))
    for s in (1, -1):
        ear = G.pad([(s * 0.018, 0.404, 0.128), (s * 0.058, 0.430, 0.134), (s * 0.108, 0.462, 0.140), (s * 0.158, 0.474, 0.142), (s * 0.204, 0.456, 0.138)], 0.108, 0.036, big, lambda t, s=s: (-s * 0.35, 0.25, 1), taper=lambda t: 0.52 + 0.62 * math.sin(PI * min(1, t * 0.95)) ** 0.8, puff=0.5, m2=blk); te = G.tree(ear)
        for dz in (0.0,): G.strip([(s * 0.050, 0.424, 0.20), (s * 0.108, 0.460, 0.20), (s * 0.172, 0.470, 0.20)], 0.0060, M.seam, te, D, ds=0.010, th=0.0012)
        for x0, z0, x1, z1 in ((0.034, 0.158, 0.120, 0.200), (0.040, 0.136, 0.168, 0.150), (0.036, 0.108, 0.140, 0.080)): G.horn([(s * x0, 0.392, z0), (s * lerp(x0, x1, 0.5), 0.370, lerp(z0, z1, 0.5)), (s * x1, 0.325, z1)], 0.0150, 0.0040, big, n=10, ds=0.012)
    # crest: a black roundel with the fire that nobody can reach
    q0, n0 = G.on(TA, (0, 0.165, 0.5), D); A = at(0, 0.165, q0.z - 0.0010, (n0 + D_(2)).normalized()); R0 = 0.0740; bl = lacquer('blf', (0.0140, 0.0115, 0.0110), rough=0.28, patina=None, wearc=(0.10, 0.05, 0.03)); fl = lambda pts: [(q.x, q.y) for q in smooth_path([(x, y, 0) for x, y in pts + pts[:1]], 0.0035)][:-1]
    q = [G.lathe([(0, 0.0100), (R0 * 0.6, 0.0088), (R0 * 0.95, 0.0050), (R0, 0.0020), (R0, -0.014)], (0, 0, 0), 'z', bl, seg=56, cap=False, sharp=50), G.tube([(R0 * math.cos(TAU * i / 48), R0 * math.sin(TAU * i / 48), 0.0024) for i in range(48)], 0.0046, gd, seg=10, closed=True)]
    FL = [[(0.000, -0.046), (0.026, -0.036), (0.034, -0.010), (0.024, 0.012), (0.018, 0.000), (0.012, 0.022), (0.002, 0.052), (-0.006, 0.030), (-0.016, 0.014), (-0.022, 0.024), (-0.034, -0.004), (-0.028, -0.034)], [(0.000, -0.038), (0.014, -0.030), (0.017, -0.014), (0.008, 0.002), (0.001, 0.020), (-0.007, 0.000), (-0.016, -0.012), (-0.014, -0.030)]]
    q.append(G.board(fl(FL[0]), 0.0050, gd, bev=0.0016, step=0, z=0.0074, sharp=40, dens=1.3)); q.append(G.board(fl(FL[1]), 0.0030, lacquer('rdf', (0.34, 0.012, 0.010), rough=0.25), bev=0.0010, step=0, z=0.0122, sharp=40, dens=1.3)); q += [o_ for s in (1, -1) for o_ in [G.board(fl([(s * x, y) for x, y in ((0.045, -0.018), (0.053, -0.002), (0.046, 0.016), (0.040, 0.000))][::s]), 0.0034, gd, bev=0.0010, step=0, z=0.0066, sharp=40, dens=1.3)]]; setdown(G, q, A)
    # carrying ropes round the bundle
    for s in (1, -1):
        L = [(s * 0.128, 0.180 + 0.4 * math.sin(a), 0.110 + 0.4 * math.cos(a)) for a in (lerp(1.95, -1.9, i / 50) for i in range(51))]; pts = []
        for p in L: d = Vector((0, p[1] - 0.180, p[2] - 0.110)); u, n = G.on(TA, p, d); pts.append(u + n * 0.0050)
        for _ in range(5): pts = [pts[0]] + [(a + b * 2 + c) / 4 for a, b, c in zip(pts, pts[1:], pts[2:])] + [pts[-1]]
        for dx in (-0.0062, 0.0062): rope(G, [p + Vector((dx, 0, 0.001)) for p in pts], 0.0062, rp, ds=0.011)
        for y in (0.262,): u, n = G.on(TA, (s * 0.128, y, 0.5), D); G.move(G.lathe([(0.0150, -0.012), (0.0172, -0.008), (0.0172, 0.008), (0.0150, 0.012)], (0, 0, 0), 'y', gd, seg=20, cap=True, sharp=40), frame(u + n * 0.006, n))
    G.move(G.soft((0, 0.190, 0.012), (0.300, 0.400, 0.030), M.web, r=0.012, res=0.018, it=0, fold=0, hold=(), dens=0.5), Matrix()); P.back(0.146, 0.000, 0.410, m=blk); P.harness((0.146, 0.050, 0.004), outer=big, cover=blk, width=0.064, thick=0.022)
    return G


D_ = lambda k: Vector((0, 0, k))


# ------------------------------------------------------------------ 巣箱の背負籠「熊蜂」: seven red cells rimmed in honey-coloured brass, a bee on the middle one
def bee(G, m, w, s=1.0):
    egg = lambda y0, y1, r, mt: G.lathe([(r * math.sin(a) ** 0.85, lerp(y0, y1, (1 - math.cos(a)) / 2)) for a in (PI * i / 12 for i in range(13))], (0, 0, 0), 'y', mt, seg=20, cap=False, sharp=80); o = []
    for y0, y1, r, mt in ((-0.040, -0.002, 0.0125, m), (-0.006, 0.014, 0.0115, m), (0.011, 0.025, 0.0078, m)): q = egg(y0, y1, r, mt); G.move(q, T_((0, 0, 0.005)) @ Matrix.Diagonal((1, 1, 0.66, 1))); o.append(q)
    for y, r in ((-0.030, 0.0104), (-0.021, 0.0128), (-0.012, 0.0122)): q = G.tube([(r * math.cos(TAU * i / 20), y, 0.005 + r * 0.66 * math.sin(TAU * i / 20)) for i in range(20)], 0.0021, w, seg=7, closed=True); o.append(q)
    for q in (1, -1):
        for P_, z in (([(0.006, 0.006), (0.030, 0.024), (0.050, 0.026), (0.056, 0.016), (0.040, 0.004), (0.012, -0.001)], 0.006), ([(0.008, -0.003), (0.030, -0.004), (0.042, -0.012), (0.038, -0.021), (0.022, -0.018)], 0.004)): Q = [(v.x, v.y) for v in smooth_path([(q * x, y, 0) for x, y in P_ + P_[:1]], 0.004)][:-1]; o.append(G.board(Q[::q], 0.0022, m, bev=0.0007, step=0, z=z, sharp=35, dens=1.3)); o.append(G.horn([(q * x, y, z + 0.0026) for x, y in ((0.010, 0.006 if z > 0.005 else -0.006), (0.030, 0.015 if z > 0.005 else -0.010), (0.046, 0.020 if z > 0.005 else -0.014))], 0.0012, 0.0006, m, n=6, ds=0.006))
        o.append(G.horn([(q * 0.003, 0.022, 0.006), (q * 0.009, 0.032, 0.008), (q * 0.016, 0.036, 0.006)], 0.0012, 0.0009, m, n=6, ds=0.004)); o += [G.horn([(q * 0.008, y, 0.004), (q * 0.018, y - 0.008, 0.005), (q * 0.022, y - 0.020, 0.002)], 0.0014, 0.0006, m, n=6, ds=0.005) for y in (0.006, -0.002)]
    [G.move(q, Matrix.Scale(s, 4)) for q in o]; return o


def bp_kumabachi():
    C = (0.165, 0.105, 0.045); M = sewn('b', C, web=(0.052, 0.032, 0.017), weave='canvas', pale=1.9, crease=0.0028, scuff=0.35, thread=(0.45, 0.31, 0.13)); ur = lacquer('urb', (0.280, 0.0110, 0.0100), rough=0.24); gd = gold('gdb', (0.50, 0.300, 0.075), rough=0.28); wd = wood('wdb', (0.205, 0.112, 0.044)); dk = shade('dkb', (0.017, 0.013, 0.010)); hn = hard('hnb', (0.72, 0.300, 0.030), rough=0.07, wear=0, scratch=0, grain=0.0002, grainsc=60, noisec=0.35, dirt=0.05, emit=(0.060, 0.018, 0.001))
    P = Pk('bp_kumabachi', 89, M, gd, cordm('cob', (0.40, 0.26, 0.10)), gain=0.9); G, put = P.G, P.put; a = 0.0790; yc = 0.212; CE = [(0, 0)] + [(a * math.sqrt(3) * math.cos(TAU * k / 6), a * math.sqrt(3) * math.sin(TAU * k / 6)) for k in range(6)]; hx = lambda r, x=0, y=0: [(x + r * math.cos(TAU * (i + 0.5) / 6), y + r * math.sin(TAU * (i + 0.5) / 6)) for i in range(6)]
    # the box: seven wooden cells glued together, in three layers of combs
    for i, (x, y) in enumerate(CE):
        for z0, z1, d, m in ((0.020, 0.074, 0.0, wd), (0.072, 0.080, 0.006, dk), (0.078, 0.134, 0.0, wd), (0.132, 0.140, 0.006, dk), (0.138, 0.180, 0.0, wd)): put(f'w{z0}', lambda: [G.board(hx(a * 1.004 - d), z1 - z0, m, bev=0.0030 if m is wd else 0, step=0, z=z0, dens=0.85)], T_((x, yc + y, 0)))
        red = i in (1, 2, 3, 4, 5, 6) and i not in (5,)
        put('rim', lambda: [G.board(hx(a * 0.995), 0.0160, gd, bev=0.0028, seg=3, step=0, z=0.1780, holes=[hx(a * 0.845)], dens=1.2)], T_((x, yc + y, 0)))
        if i == 0: G.board(hx(a * 0.85, x, yc + y), 0.0050, dk, bev=0, step=0, z=0.1780)
        else: put('cell' if red else 'hon', lambda red=red: [G.loft([[(r * math.cos(TAU * (k + 0.5) / 6), r * math.sin(TAU * (k + 0.5) / 6), z) for k in range(6)] for r, z in ((a * 0.85, 0.1790), (a * 0.82, 0.1850), (a * 0.56, 0.2020), (a * 0.50, 0.2035))], ur if red else hn, sharp=18, dens=1.2)], T_((x, yc + y, 0)))
        if red: put('st', lambda: rivet(G, gd, 0.0085, 0.0050), at(x, yc + y, 0.2034))
    setdown(G, bee(G, gd, dk, 1.28), T_((0, yc + 0.008, 0.1832)))
    # honey running out of the open cell
    x, y = CE[5]
    for dx, L in ((-0.030, 0.034), (-0.004, 0.062), (0.026, 0.026)): p0 = Vector((x + dx, yc + y - a * 0.62 + 0.3 * abs(dx), 0.1960)); G.horn([p0 + Vector((0, 0.012, -0.004)), p0, p0 + Vector((0, -L * 0.6, 0.0012)), p0 + Vector((0, -L, 0.0020))], 0.0050, 0.0078, hn, n=10, ds=0.006); G.lathe([(0, -0.0086), (0.0070, -0.0050), (0.0086, 0.001), (0.0060, 0.007), (0, 0.009)], tuple(p0 + Vector((0, -L, 0.0018))), 'y', hn, seg=14, cap=False, sharp=80)
    # carrying frame, straps round the combs, rolled cloth under a little roof
    for s in (1, -1):
        G.tube([(s * 0.150, -0.055, 0.016), (s * 0.150, 0.300, 0.014), (s * 0.146, 0.480, 0.008)], 0.0105, wd, seg=12); S_ = G.tree(*[q for q in uniq(G) if q.data.materials[0] == wd])
        for yy in (yc,): G.strip([(s * 0.150, yy, 0.010), (s * 0.196, yy, 0.016), (s * 0.2075, yy, 0.060), (s * 0.2075, yy, 0.130), (s * 0.2060, yy, 0.192), (s * 0.186, yy, 0.199), (s * 0.166, yy, 0.1985)], 0.026, M.lea, nrm=lambda t, s=s: (s * math.sin(PI * t) + s * 0.05, 0, -math.cos(PI * t)), th=0.0044, curve=False); put('ro', lambda: roller(G, gd, gd, 0.032, 0.036, 0.0030), frame((s * 0.2105, yy, 0.105), (s, 0, 0), up=D))
    for yy in (-0.030, 0.210, 0.440): G.tube([(-0.156, yy, 0.016), (0.156, yy, 0.016)], 0.0085, wd, seg=10)
    rl = G.soft((0, 0.460, 0.092), (0.300, 0.084, 0.092), M.cl, r=0.041, res=0.0118, slack=0.10, press=0.0013, pin=0.5, hold=(), rough=0.012); tr = G.tree(rl)
    for s in (1, -1): st = G.strip([(s * 0.090, 0.460 + 0.12 * math.cos(TAU * i / 22 + 2.4), 0.092 + 0.12 * math.sin(TAU * i / 22 + 2.4)) for i in range(23)], 0.024, M.lea, tr, lambda p: (0, p[1] - 0.460, p[2] - 0.092), ds=0.0105, curve=False, lift=0.0012, th=0.0032); put('ro', None, P.on(G.tree(st), (s * 0.090, 0.468, 0.5)))
    P.back(0.138, -0.010, 0.430, m=M.cl); P.harness((0.146, 0.046, 0.002), outer=M.cl, cover=M.lea, width=0.060, thick=0.020); P.hips(0.148, outer=M.cl)
    return G


# ------------------------------------------------------------------ 観測気象パック「野分」: the louvred hut of a weather station in red and white, a cup wheel turning above it
def bp_nowaki():
    C = (0.200, 0.180, 0.140); M = sewn('v', C, web=(0.060, 0.050, 0.038), weave='canvas', pale=1.7, crease=0.0026, scuff=0.25); wh = hard('whv', (0.560, 0.530, 0.460), rough=0.46, wear=0.8, wearc=(0.20, 0.120, 0.062), wearm=0.0, wearr=0.6, edge=0.0028, patina=((0.36, 0.32, 0.25), 0.5), scratch=0.6, grain=0.0003, brushed=True, noisec=0.12, dirt=0.3, decals=[dict(img=dec('tape_nowaki'), at=(0, 0.0420, 0.215), n=D, w=0.090, h=0.0236, rough=0.6, worn=0.12, depth=0.06)]); ur = hard('urv', (0.150, 0.0022, 0.0016), rough=0.92, wear=0.35, wearc=(0.26, 0.12, 0.08), wearm=0.0, wearr=0.5, edge=0.0020, patina=((0.100, 0.0018, 0.0013), 0.45), scratch=0.4, grain=0.0003, brushed=True, noisec=0.16, dirt=0.2); al = steel('alv', (0.50, 0.51, 0.52), rough=0.26, patina=((0.20, 0.20, 0.20), 0.4)); br = gold('brv'); dk = shade('dkv', (0.0160, 0.0140, 0.0130)); dl = hard('dlv', (0.62, 0.56, 0.43), rough=0.4, wear=0.1, wearc=(0.4, 0.3, 0.2), wearm=0, scratch=0.1, dirt=0.15, decals=[dict(img=dec('dial_baro'), at=(0, 0.200, 0.235), n=D, w=0.092, h=0.092, rough=0.5, worn=0.03, depth=0.04)])
    P = Pk('bp_nowaki', 90, M, al, cordm('cov', (0.36, 0.022, 0.020)), gain=0.95); G, put = P.G, P.put; X0, Y0, Y1, Z0, Z1 = 0.166, 0.030, 0.372, 0.024, 0.206
    G.cbox(0, (Y0 + Y1) / 2, (Z0 + Z1) / 2, 2 * X0 - 0.050, Y1 - Y0 - 0.02, Z1 - Z0 - 0.050, dk, bev=0.002)
    for s in (1, -1):
        for z in (Z0 + 0.012, Z1 - 0.012): G.cbox(s * (X0 - 0.012), (Y0 + Y1) / 2, z, 0.028, Y1 - Y0, 0.028, wh, bev=0.0035)
    for y, h in ((Y0 + 0.012, 0.030), (Y1 - 0.010, 0.026)):
        G.cbox(0, y, Z1 - 0.012, 2 * X0 - 0.02, h, 0.026, wh, bev=0.0035); [G.cbox(s * (X0 - 0.012), y, (Z0 + Z1) / 2, 0.026, h, Z1 - Z0 - 0.02, wh, bev=0.0035) for s in (1, -1)]
    N = 10; pit = (Y1 - Y0 - 0.056) / N
    for k in range(N):
        y = Y0 + 0.030 + pit * (k + 0.5); put('lf', lambda: [G.cbox(0, 0, 0, 2 * X0 - 0.052, 0.0052, 0.0430, ur, bev=0.0014)], T_((0, y, Z1 - 0.014)) @ Matrix.Rotation(RAD(60), 4, 'X'))
        for s in (1, -1): put('ls', lambda: [G.cbox(0, 0, 0, Z1 - Z0 - 0.052, 0.0052, 0.0400, ur, bev=0.0014)], T_((s * (X0 - 0.014), y, (Z0 + Z1) / 2)) @ Matrix.Rotation(s * PI / 2, 4, 'Y') @ Matrix.Rotation(RAD(60), 4, 'X'))
    # double roof
    G.cbox(0, 0.380, (Z0 + Z1) / 2 + 0.002, 2 * X0 + 0.010, 0.010, Z1 - Z0 + 0.014, dk, bev=0.002); rf = [(Z0 - 0.006, 0.386), (Z1 + 0.018, 0.386), (Z1 + 0.018, 0.404), (Z0 + 0.06, 0.432), (Z0 - 0.006, 0.432)]; G.move(G.board([(-z, y) for z, y in rf][::-1], 2 * X0 + 0.040, wh, bev=0.0040, seg=3, z=-(X0 + 0.020), step=0), Matrix.Rotation(PI / 2, 4, 'Y')); rp_ = [(Z0 - 0.004, 0.4325), (Z0 + 0.0604, 0.4325), (Z1 + 0.0206, 0.4045), (Z1 + 0.0206, 0.4115), (Z0 + 0.0604, 0.4400), (Z0 - 0.004, 0.4400)]; G.move(G.board([(-z, y) for z, y in rp_], 2 * X0 + 0.052, ur, bev=0.0016, z=-(X0 + 0.026), step=0), Matrix.Rotation(PI / 2, 4, 'Y'))
    # barometer
    R0 = 0.0580; A = at(0, 0.2000, Z1 + 0.0180); q = [G.lathe([(0, 0.0), (R0 * 0.86, 0.0)], (0, 0, 0.010), 'z', dl, seg=48, cap=False), G.lathe([(R0 * 0.84, 0.0080), (R0 * 0.86, 0.0180), (R0 * 0.93, 0.0210), (R0, 0.0170), (R0 * 1.03, 0.0080), (R0 * 1.03, -0.024), (0, -0.024)], (0, 0, 0), 'z', br, seg=52, cap=False, sharp=40), G.board([(-0.0026, -0.014), (0.0026, -0.014), (0.0011, 0.038), (-0.0011, 0.038)], 0.0018, dk, bev=0.0004, step=0, z=0.0130), G.lathe([(0.0056, 0.0110), (0.0056, 0.0160), (0, 0.0175)], (0, 0, 0), 'z', br, seg=16, cap=False)]; G.move(q[2], Matrix.Rotation(RAD(118), 4, 'Z')); [q.extend(shift(G, hexbolt(G, br, 0.0036, 0.0024), (R0 * 0.945 * math.cos(TAU * (k + 0.5) / 6), R0 * 0.945 * math.sin(TAU * (k + 0.5) / 6), 0.0196))) for k in range(6)]; setdown(G, q, A)
    # thin stays, the mast with its cup wheel and the vane on the other side
    for s in (1, -1):
        G.tube([(s * 0.184, -0.090, 0.018), (s * 0.184, 0.200, 0.014), (s * 0.180, 0.480, 0.006)], 0.0078, al, seg=12); G.tube([(s * 0.184, -0.080, 0.022), (s * 0.184, -0.080, 0.190), (s * 0.184, 0.020, 0.222), (s * 0.184, 0.372, 0.222)], 0.0056, al, seg=10, bend=0.02); G.tube([(s * 0.184, 0.372, 0.222), (s * 0.182, 0.440, 0.150), (s * 0.181, 0.470, 0.010)], 0.0056, al, seg=10, bend=0.02); [put('cl', lambda: [G.lathe([(0.0115, -0.009), (0.0125, 0), (0.0115, 0.009)], (0, 0, 0), 'y', br, seg=16, cap=True)], T_((s * 0.184, y, 0.222))) for y in (0.060, 0.330)]
    for y in (-0.080, 0.460): G.tube([(-0.184, y, 0.016), (0.184, y, 0.016)], 0.0066, al, seg=10)
    G.tube([(-0.184, -0.080, 0.190), (0.184, -0.080, 0.190)], 0.0056, al, seg=10)
    mx, mz = 0.126, 0.110; G.cyl((mx, 0.415, mz), (mx, 0.560, mz), 0.0058, al, seg=12); G.lathe([(0.016, 0.424), (0.016, 0.436), (0.0085, 0.444)], (mx, 0, mz), 'y', br, seg=18, cap=True); G.lathe([(0.0100, 0.552), (0.0120, 0.560), (0.0120, 0.574), (0.0060, 0.582), (0, 0.584)], (mx, 0, mz), 'y', br, seg=18, cap=False)
    for k in range(3):
        a = TAU * k / 3 + 0.4; d = Vector((math.cos(a), 0, math.sin(a))); c = Vector((mx, 0.567, mz)); e = c + d * 0.056; G.cyl(c, e, 0.0026, al, seg=8); t = Vector((0, 1, 0)).cross(d); cup = G.lathe([(0, -0.0200), (0.0110, -0.0175), (0.0185, -0.0090), (0.0210, 0.0), (0.0196, 0.0), (0.0172, -0.0080), (0.0100, -0.0160), (0, -0.0182)], (0, 0, 0), 'z', ur, seg=20, cap=False, sharp=50); G.move(cup, frame(e + d * 0.014, t))
    vx = -0.126; G.cyl((vx, 0.415, mz), (vx, 0.520, mz), 0.0052, al, seg=12); G.lathe([(0.016, 0.424), (0.016, 0.436), (0.0080, 0.444)], (vx, 0, mz), 'y', br, seg=18, cap=True); q = [G.board([(-0.058, 0.0), (-0.036, 0.011), (-0.036, 0.0030), (0.030, 0.0030), (0.040, 0.0180), (0.062, 0.0180), (0.052, 0.0), (0.062, -0.0180), (0.040, -0.0180), (0.030, -0.0030), (-0.036, -0.0030), (-0.036, -0.011)][::-1], 0.0036, ur, bev=0.001, step=0, z=-0.0018, dens=1.2)]; setdown(G, q, T_((vx, 0.524, mz)) @ Matrix.Rotation(RAD(25), 4, 'Y'))
    # the bag for the balloon below
    b, tb = P.bag((0, -0.024, 0.108), (0.336, 0.092, 0.180), M.cl, (0.030, 0.034), r=0.034, pin=0.7, slack=0.10); P.hzip(tb, -0.120, 0.120, -0.020, n=10); P.hang(tb, (-0.110, -0.022, 0.5), D, 0.05)
    for s in (1, -1): G.strip([(s * 0.130, y, 0.5) for y in (0.016, -0.02, -0.06)], 0.026, red_cloth('rcv'), tb, D, ds=0.011, lift=0.0014, th=0.0026)
    G.move(G.soft((0, 0.200, 0.014), (0.290, 0.440, 0.026), M.cl2, r=0.012, res=0.018, it=0, fold=0, hold=(), dens=0.5), Matrix()); P.back(0.144, -0.040, 0.440, m=M.cl2); P.harness((0.160, 0.040, 0.002), outer=M.cl, cover=red_cloth('rcv'), width=0.060, thick=0.020); P.hips(0.166, outer=M.cl, pouch=False)
    return G


# ------------------------------------------------------------------ 落下傘改造リュック「鳶」: an open parachute of red and white gores over a wide bag, its lines gathered in a ring
def kite(G, m, e, s=1.0):
    """A black kite on the wing, seen from below: long fingers, forked tail."""
    H = [(0.000, 0.0200), (0.0050, 0.0160), (0.0055, 0.0100), (0.0200, 0.0130), (0.0340, 0.0190), (0.0500, 0.0180), (0.0620, 0.0100), (0.0560, 0.0100), (0.0600, 0.0035), (0.0530, 0.0055), (0.0550, -0.0020), (0.0480, 0.0020), (0.0470, -0.0050), (0.0400, -0.0010), (0.0240, -0.0070), (0.0070, -0.0080), (0.0050, -0.0190), (0.0115, -0.0330), (0.0000, -0.0270)]
    return [G.board(both([(x * s, y * s) for x, y in H[::-1]])[::1] if 0 else [(-x * s, y * s) for x, y in H[1:-1]] + [(H[-1][0], H[-1][1] * s)] + [(x * s, y * s) for x, y in H[1:-1][::-1]] + [(0, H[0][1] * s)], 0.0036 * s, m, bev=0.0010, seg=2, step=0, sharp=28, dens=1.3), G.board(soften([(0, 0.0235 * s), (-0.0042 * s, 0.0160 * s), (-0.0035 * s, -0.016 * s), (0.0035 * s, -0.016 * s), (0.0042 * s, 0.0160 * s)], 0.001), 0.0060 * s, m, bev=0.0020, step=0, dens=1.3)]


def bp_tobi():
    C = (0.400, 0.370, 0.310); M = sewn('k', C, web=(0.042, 0.036, 0.032), weave='ripstop', p=0.0016, pale=1.3, crease=0.0034, scuff=0.16, dirt=0.3); rd = red_cloth('rdk', (0.325, 0.0165, 0.0090), 'ripstop', p=0.0016, crease=0.0030, creasesc=22); wh = red_cloth('whk', (0.560, 0.530, 0.460), 'ripstop', p=0.0016, crease=0.0030, creasesc=22, dirtc=(0.18, 0.15, 0.11)); gd = gold('gdk'); cd = cordm('cdk', (0.58, 0.53, 0.42)); dk = shade('dkk', (0.016, 0.014, 0.013)); gy = cloth('gyk', (0.060, 0.056, 0.052), 'webbing', fade=0.4, crease=0)
    P = Pk('bp_tobi', 91, M, gd, cordm('cok', (0.40, 0.030, 0.014)), gain=0.93); G, put = P.G, P.put
    o, T = P.bag((0, 0.222, 0.096), (0.436, 0.360, 0.184), M.cl, (0.070, 0.050), r=0.044, pin=0.75, slack=0.11, res=0.0125, shape=lambda x, y, z, p: Vector((p.x, p.y, p.z + (0.012 * (1 - x * x) * (1 - y * y) if z > 0 else 0))))
    for s in (1, -1):
        c = G.soft((s * 0.226, 0.190, 0.092), (0.056, 0.230, 0.140), rd, r=0.026, res=0.0118, slack=0.10, press=0.0012, hold=(), pin=0.7); tc = G.tree(c)
        for y in (0.255, 0.130): G.strip([(s * 0.19, y, 0.015), (s * 0.4, y, 0.03), (s * 0.4, y, 0.09), (s * 0.36, y, 0.15), (s * 0.20, y, 0.3)], 0.024, gy, G.tree(o, c), lambda p, s=s: (p[0] - s * 0.17, 0, p[2] - 0.09), ds=0.011, taut=25, lift=0.0018, th=0.0024)
    bt = G.soft((0, 0.054, 0.096), (0.400, 0.046, 0.170), gy, r=0.020, res=0.0135, hold=(), it=30, fold=0.002, dens=0.7)
    # canopy: nine gores from the vent down to the scalloped hem
    ya, yh, N, XW = 0.398, 0.176, 9, 0.204; wd = [1.25 if k % 2 == 0 else 0.72 for k in range(N)]; tot = sum(wd); ed = [-1 + 2 * sum(wd[:k]) / tot for k in range(N + 1)]; bx = lambda u, t: XW * u * (0.12 + 0.88 * math.sin(t * PI / 2) ** 0.85); by = lambda u, t: ya - (ya - yh) * (1 - math.cos(t * PI / 2)) ** 0.92 - 0.030 * (1 - u * u) * t * 0 + 0.052 * u * u * t
    base = lambda x, y: sum(G.on(T, (max(-0.19, min(0.19, x + a)), max(0.06, min(0.385, y + b)), 0.5), D)[0].z for a, b in ((0, 0), (0.014, 0), (-0.014, 0), (0, 0.014), (0, -0.014))) / 5; C_ = {}
    def zb(x, y): k = (round(x * 300), round(y * 300)); C_[k] = C_.get(k) or base(x, y); return C_[k]
    for k in range(N):
        u0, u1 = ed[k], ed[k + 1]; nu, nt = 10, 20
        def f(i, j, u0=u0, u1=u1):
            u = lerp(u0, u1, i); t = 0.02 + 0.98 * j; x, y = bx(u, t), by(u, t) + (0.016 * 4 * (i - 0.5) ** 2 - 0.016) * -1 * 0 + 0.020 * (4 * (i - 0.5) ** 2 - 0) * 0 - 0.016 * (1 - 4 * (i - 0.5) ** 2) * t ** 5 * -1; pf = (1 - (2 * i - 1) ** 2) ** 0.6; return (x, y, zb(x, y) + 0.004 + (0.0240 * pf + 0.010) * math.sin(t * PI * 0.62) ** 0.9 * (0.55 + 0.45 * (wd[round((ed.index(u0)))] > 1)))
        g = G.grid(f, nu, nt, rd if k % 2 == 0 else wh, sharp=180); g['dens'] = 1.25; orient(g)
        hem = [Vector(f(i / nu, 1.0)) for i in range(nu + 1)]; G.strip([p + Vector((0, 0.003, 0.0006)) for p in hem], 0.0100, M.bind, nrm=D, th=0.0026, curve=False, ds=0.009); G.grid(lambda i, j: tuple(Vector(f(i, 1.0)).lerp(Vector((f(i, 1.0)[0], f(i, 1.0)[1] + 0.006, zb(*f(i, 1.0)[:2]) - 0.004)), j)), nu, 2, dk, sharp=180)
    for k in range(N + 1): u = ed[k]; G.tube([(bx(u, t), by(u, t), zb(bx(u, t), by(u, t)) + 0.0058 + 0.006 * math.sin(t * PI * 0.62)) for t in [0.03 + 0.97 * i / 14 for i in range(15)]], 0.0026, cd, seg=7)
    for s, x in ((1, XW), (-1, -XW)): pass
    vr = Vector((0, ya + 0.002, zb(0, ya - 0.01) + 0.010)); G.tube([vr + Vector((0.026 * math.cos(TAU * i / 24), 0.011 * math.sin(TAU * i / 24), 0)) for i in range(24)], 0.0046, gd, seg=9, closed=True)
    # lines and the ring with the kite
    c0 = Vector((0, 0.104, zb(0, 0.104) + 0.010))
    for k in range(N + 1): u = ed[k]; p = Vector((bx(u, 1), by(u, 1), 0)); pts = [Vector((lerp(p.x, c0.x + 0.030 * u, t), lerp(p.y, c0.y + 0.030 * (1 - abs(u)), t), 0)) for t in (i / 8 for i in range(9))]; pts = [Vector((q.x, q.y, zb(q.x, q.y) + 0.0062)) for q in pts]; rope(G, pts, 0.0024, cd, n=7, ds=0.011); put('ey', lambda: [G.lathe([(0.0062, 0), (0.0062, 0.0022), (0.0044, 0.0030), (0.0030, 0.0018), (0.0028, -0.002)], (0, 0, 0), 'z', gd, seg=14, cap=False)], at(p.x, p.y + 0.004, pts[0].z + 0.0036))
    R0 = 0.0460; q = [G.lathe([(0, 0.0060), (R0 * 0.9, 0.0050)], (0, 0, 0), 'z', lacquer('uk', (0.30, 0.0130, 0.0100)), seg=44, cap=False), G.lathe([(R0 * 0.88, 0.0040), (R0 * 0.90, 0.0100), (R0 * 0.97, 0.0124), (R0 * 1.06, 0.0090), (R0 * 1.09, 0.0020), (R0 * 1.09, -0.012)], (0, 0, 0), 'z', gd, seg=48, cap=False, sharp=40)] + shift(G, kite(G, gd, dk, 0.60), (0, 0.003, 0.0058)); setdown(G, q, T_(c0))
    # the packed pilot chute on top, a tape across
    rl = G.soft((0, 0.432, 0.098), (0.360, 0.082, 0.104), rd, r=0.040, res=0.0118, slack=0.12, press=0.0014, pin=0.45, hold=(), rough=0.016, fold=0.013); tr = G.tree(rl); tg = cloth('tgk', (0.018, 0.016, 0.016), 'canvas', p=0.0016, crease=0, decals=[dict(img=dec('tape_tobi'), at=(0, 0.434, 0.15), n=D, w=0.102, h=0.0267, rough=0.8, relief=0.0005, worn=0.06, depth=0.08)]); q = G.board(rect(0.106, 0.030, 0.003, 3), 0.0022, tg, bev=0.0006, step=0.010); G.drape(q, tr, D, lift=0.0004, at=(0, 0.434, 0))
    for s in (1, -1): st = G.strip([(s * 0.112, 0.432 + 0.12 * math.cos(TAU * i / 22 + 2.4), 0.098 + 0.12 * math.sin(TAU * i / 22 + 2.4)) for i in range(23)], 0.028, gy, tr, lambda p: (0, p[1] - 0.432, p[2] - 0.098), ds=0.0105, curve=False, lift=0.0014, th=0.0028); put('trk', P.tri(0.028), P.on(G.tree(st), (s * 0.112, 0.436, 0.5)) @ R90)
    P.handle(0.458, x=0.046, z=0.030, h=0.036); P.back(0.150, 0.050, 0.420); P.harness((0.152, 0.078, 0.004), outer=rd, cover=gy, width=0.060, thick=0.020)
    return G


# ------------------------------------------------------------------ 管制機材の背嚢「零時」: a navy case with the count-down clock on its lid, the ring of twelve rods above, a relay at each side
def bp_reiji():
    C = (0.030, 0.036, 0.052); M = sewn('z', C, web=(0.030, 0.034, 0.046), pale=2.4, crease=0.0018, scuff=0.14); dcl = [dict(img=dec('tape_reiji'), at=(0, 0.034, 0.204), n=D, w=0.150, h=0.0393, rough=0.5, worn=0.10, depth=0.03)]; nv = hard('nvz', (0.026, 0.040, 0.088), rough=0.42, metal=0.1, wear=0.9, wearc=(0.34, 0.35, 0.37), wearm=0.9, wearr=0.3, edge=0.0028, patina=((0.018, 0.028, 0.060), 0.5), scratch=0.8, grain=0.0003, grainsc=520, noisec=0.18, dirt=0.2, decals=dcl)
    st = steel('stz', (0.300, 0.305, 0.315), rough=0.34); gd = gold('gdz', rough=0.26); dl = shade('dlz', (0.62, 0.58, 0.48), rough=0.4, wearc=(0.4, 0.36, 0.3), decals=[dict(img=dec('dial_reiji'), at=(0, 0.252, 0.205), n=D, w=0.206, h=0.206, rough=0.45, worn=0.03, depth=0.04)]); dk = shade('dkz', (0.014, 0.015, 0.020)); rd = lacquer('rdz', (0.40, 0.016, 0.012), rough=0.3); wh = shade('whz', (0.55, 0.55, 0.52), rough=0.45, wearc=(0.3, 0.3, 0.3)); am = shade('amz', (0.62, 0.25, 0.040), rough=0.4); rub = rubber()
    P = Pk('bp_reiji', 92, M, gd, cordm('coz', (0.55, 0.54, 0.50)), gain=0.95); G, put = P.G, P.put; oc = lambda w, y0, y1, k: [(w, y0 + k), (w, y1 - k), (w - k, y1), (-w + k, y1), (-w, y1 - k), (-w, y0 + k), (-w + k, y0), (w - k, y0)]
    # the case: body, a steel joint, the lid
    for z0, z1, d, m in ((0.012, 0.118, 0.0, nv), (0.114, 0.128, 0.0060, st), (0.124, 0.198, 0.0, nv)): G.board(oc(0.164 - d, -0.030 + d, 0.418 - d, 0.030), z1 - z0, m, bev=0.0070 if m is nv else 0.002, seg=3, z=z0, step=0, dens=1.0)
    full(G, oc(0.146, -0.012, 0.400, 0.026), nv, th=0.0050, z=0.1970, trim=st, tw=0.0045, r=0.003, bev=0.0016, tin=0.0006, step=0, dens=1.2)
    for y in (0.085, 0.100, 0.115): G.cbox(0, y, 0.2035, 0.190, 0.0060, 0.0050, dk, bev=0.0012)      # louvres
    # the clock: hands at nine seconds before nought
    R0 = 0.1030; A = at(0, 0.2520, 0.2040); q = [G.lathe([(0, 0.0), (R0 * 0.97, 0.0)], (0, 0, 0.0016), 'z', dl, seg=72, cap=False), G.lathe([(R0 * 0.93, 0.000), (R0 * 0.94, 0.0130), (R0 * 0.98, 0.0175), (R0 * 1.05, 0.0175), (R0 * 1.10, 0.0125), (R0 * 1.13, 0.0050), (R0 * 1.13, -0.003)], (0, 0, 0), 'z', gd, seg=72, cap=False, sharp=40)]
    for a, L, w, z, m in ((0.03, 0.050, 0.0052, 0.0050, dk), (0.0, 0.074, 0.0038, 0.0070, dk), (-TAU * 9 / 60, 0.082, 0.0022, 0.0090, rd)): h = G.board([(0, L), (-w, L * 0.3), (-w * 0.7, -0.016), (w * 0.7, -0.016), (w, L * 0.3)], 0.0016, m, bev=0.0004, seg=1, step=0, z=z, sharp=25, dens=1.3); G.move(h, Matrix.Rotation(-a, 4, 'Z')); q.append(h)
    q.append(G.lathe([(0.0075, 0.0040), (0.0075, 0.0110), (0.0050, 0.0130), (0, 0.0134)], (0, 0, 0), 'z', gd, seg=24, cap=False)); setdown(G, q, A)
    for s in (1, -1):                                              # latches over the joint, feet, handles of the lid
        for y in (0.330, 0.060):
            cl = lambda: [G.board(soften(both([(0, -0.034), (0.012, -0.034), (0.015, -0.018), (0.011, 0.016), (0.015, 0.032), (0, 0.036)]), 0.003), 0.0066, st, bev=0.0020, step=0, z=0.001), G.cyl((-0.016, 0.018, 0.0075), (0.016, 0.018, 0.0075), 0.0052, gd, seg=14, bev=0.001)]; put('cl', cl, frame((s * 0.1645, y, 0.121), (s, 0, 0), up=BK))
        [G.cbox(s * 0.100, -0.040, z, 0.050, 0.024, 0.036, rub, bev=0.006) for z in (0.050, 0.150)]
        # a relay in its holder: drum, lens, three folded feet, two bands
        cx, cz = s * 0.200, 0.086; G.lathe([(0, 0.095), (0.026, 0.095), (0.030, 0.100), (0.030, 0.205), (0.0275, 0.210), (0.0275, 0.216), (0, 0.216)], (cx, 0, cz), 'y', nv, seg=30, cap=False, sharp=40); G.lathe([(0.0210, 0.214), (0.0210, 0.226), (0.0150, 0.236), (0, 0.239)], (cx, 0, cz), 'y', am, seg=24, cap=False); G.lathe([(0.0315, 0.196), (0.0325, 0.200), (0.0315, 0.204)], (cx, 0, cz), 'y', st, seg=30, cap=False)
        for k in range(3): a = TAU * k / 3 + (0 if s > 0 else PI); e = Vector((cx + 0.034 * math.cos(a), 0, cz + 0.034 * math.sin(a))); G.tube([(e.x, 0.190, e.z), (e.x, 0.095, e.z), (e.x - 0.010 * math.cos(a), 0.082, e.z - 0.010 * math.sin(a))], 0.0032, st, seg=8)
        for y in (0.170, 0.120): G.strip([(s * 0.163, y, cz - 0.036), (s * 0.200, y, cz - 0.0385), (s * 0.2385, y, cz), (s * 0.200, y, cz + 0.0385), (s * 0.163, y, cz + 0.036)], 0.020, M.web, nrm=lambda t, s=s: (s * math.sin(PI * t) + s * 0.05, 0, -math.cos(PI * t)), th=0.0028, ds=0.008)
        # stays of the ring
        G.tube([(s * 0.096, 0.412, 0.066), (s * 0.092, 0.452, 0.066), (s * 0.062, 0.492, 0.066)], 0.0050, st, seg=10, bend=0.014); G.cbox(s * 0.096, 0.420, 0.066, 0.030, 0.012, 0.030, gd, bev=0.003)
    # the ring of twelve rods, the one on top red
    RR, c = 0.0800, Vector((0, 0.542, 0.066)); G.tube([c + Vector((RR * math.cos(TAU * i / 48), RR * math.sin(TAU * i / 48), 0)) for i in range(48)], 0.0046, st, seg=10, closed=True); G.tube([c + Vector((RR * 0.58 * math.cos(TAU * i / 36), RR * 0.58 * math.sin(TAU * i / 36), 0)) for i in range(36)], 0.0026, st, seg=8, closed=True); G.lathe([(0, -0.012), (0.0110, -0.012), (0.0130, 0.0), (0.0110, 0.012), (0, 0.013)], tuple(c), 'z', nv, seg=20, cap=False)
    for k in range(4): a = TAU * k / 4 + PI / 4; u = Vector((math.cos(a), math.sin(a), 0)); G.cyl(c + u * 0.010, c + u * RR, 0.0022, st, seg=8)
    for k in range(12): a = TAU * k / 12; u = Vector((math.sin(a), math.cos(a), 0)); b = k % 3 == 0; m_ = c + u * RR * 1.03; G.cbox(m_.x, m_.y, m_.z, 0.0090 if b else 0.0062, RR * (0.40 if b else 0.26), 0.0070, rd if k == 0 else wh, bev=0.0012, rot=(0, 0, -a))
    G.tube([(-0.052, 0.414, 0.140), (-0.052, 0.446, 0.140), (0.052, 0.446, 0.140), (0.052, 0.414, 0.140)], 0.0070, st, seg=12, bend=0.016); G.cyl((-0.036, 0.446, 0.140), (0.036, 0.446, 0.140), 0.0110, M.lea, seg=16, bev=0.003)
    P.back(0.140, -0.016, 0.410); P.harness((0.146, 0.046, 0.004), cover=M.lea, width=0.060, thick=0.021); P.hips(0.150, pouch=False)
    return G


# ------------------------------------------------------------------ 聴音機の背嚢「木霊」: a moss green case of rubbered cloth, two brass-bound horns that open to the sides above it, grille and level meter in front, the listening rod at one side, a coil of hose at the other
def bp_kodama():
    C = (0.046, 0.066, 0.034); M = sewn('k', C, web=(0.036, 0.034, 0.024), pale=2.0, crease=0.0026, scuff=0.22); dcl = [dict(img=dec('tape_kodama'), at=(0, 0.014, 0.196), n=D, w=0.150, h=0.0393, rough=0.5, worn=0.12, depth=0.03)]
    gr = hard('grk', (0.040, 0.078, 0.046), rough=0.42, metal=0.1, wear=0.9, wearc=(0.34, 0.33, 0.28), wearm=0.9, wearr=0.3, edge=0.0026, patina=((0.024, 0.050, 0.032), 0.5), scratch=0.7, grain=0.0003, grainsc=520, noisec=0.20, dirt=0.28, decals=dcl); hn = hard('hnk', (0.030, 0.098, 0.062), rough=0.34, metal=0.55, wear=0.8, wearc=(0.50, 0.34, 0.12), wearm=1.0, wearr=0.3, edge=0.0024, patina=((0.060, 0.120, 0.085), 0.5), scratch=0.5, noisec=0.22, dirt=0.2)
    br = gold('brk', rough=0.28); st = steel('skk', (0.290, 0.300, 0.290), rough=0.34); dk = shade('dkk', (0.014, 0.015, 0.014)); cr = shade('crk', (0.56, 0.49, 0.32), rough=0.5, wearc=(0.4, 0.34, 0.2)); dl = shade('dlk', (0.60, 0.55, 0.42), rough=0.4, wearc=(0.4, 0.36, 0.3), decals=[dict(img=dec('dial_kodama'), at=(-0.022, 0.0850, 0.2010), n=D, w=0.104, h=0.0676, rough=0.4, worn=0.03, depth=0.04)]); wd = wood('wdk', (0.190, 0.092, 0.036)); rub = rubber()
    P = Pk('bp_kodama', 93, M, br, cordm('cok', (0.46, 0.40, 0.24)), gain=0.95); G, put = P.G, P.put; rr = lambda w, y0, y1, r: soften([(-w, y0), (w, y0), (w, y1), (-w, y1)], r)
    o, T = P.bag((0, 0.196, 0.078), (0.318, 0.452, 0.140), M.cl, (0.030, 0.034), r=0.030, pin=0.85, res=0.0120)
    # the face: a pressed plate with its edge in brass
    full(G, rr(0.134, -0.014, 0.392, 0.026), gr, th=0.0460, z=0.1480, trim=br, tw=0.0045, r=0.004, bev=0.0030, tin=0.0006, step=0, dens=1.2)
    # grille: a brass ring, dark inside, bars across
    R0, A = 0.0980, at(0, 0.2620, 0.1945); q = [G.lathe([(0, 0.0015), (R0 * 0.95, 0.0015)], (0, 0, 0), 'z', dk, seg=64, cap=False), G.lathe([(R0 * 0.90, 0.000), (R0 * 0.92, 0.0120), (R0 * 0.97, 0.0160), (R0 * 1.05, 0.0160), (R0 * 1.10, 0.0110), (R0 * 1.12, 0.0040), (R0 * 1.12, -0.003)], (0, 0, 0), 'z', br, seg=72, cap=False, sharp=40)]
    for i in range(-5, 6): y = i * 0.0155; h = math.sqrt(max(0, (R0 * 0.93) ** 2 - y * y)); q.append(G.cyl((-h, y, 0.0085), (h, y, 0.0085), 0.0036, st, seg=10))
    q.append(G.lathe([(0.0260, 0.004), (0.0270, 0.0130), (0.0220, 0.0170), (0, 0.0180)], (0, 0, 0), 'z', gr, seg=36, cap=False, sharp=40)); q.append(G.lathe([(0.0285, 0.006), (0.0300, 0.0110), (0.0285, 0.0145)], (0, 0, 0), 'z', br, seg=36, cap=False)); setdown(G, q, A)
    # the meter, two knobs
    full(G, [(x - 0.022, y + 0.085) for x, y in rr(0.0600, -0.0410, 0.0410, 0.008)], dl, th=0.0050, z=0.1950, trim=br, tw=0.0040, r=0.002, bev=0.0012, tin=0.0004, step=0, dens=1.4)
    for y in (0.108, 0.066): setdown(G, [G.lathe([(0.0165, 0.0), (0.0160, 0.0140), (0.0135, 0.0165), (0, 0.0168)], (0, 0, 0), 'z', dk, seg=26, cap=False, sharp=40), G.cbox(0, 0.008, 0.0170, 0.0024, 0.0130, 0.0016, cr, bev=0.0004)], at(0.072, y, 0.1945))
    for s in (1, -1):
        for y in (0.372, 0.006): put('rvk', lambda: rivet(G, br, 0.0052, 0.0032), at(s * 0.117, y, 0.1945))
    # the horns on their yoke
    L, MO = 0.2150, 0.1020; bell = lambda t: 0.0135 + 0.0230 * t + (MO - 0.0365) * t ** 3.0
    def rip(v): t = max(0.0, min(1.0, v.z / L)); k = 1 + 0.060 * t ** 4 * math.cos(math.atan2(v.y, v.x) * 10); return Vector((v.x * k, v.y * k, v.z))
    G.cyl((-0.100, 0.452, 0.070), (0.100, 0.452, 0.070), 0.0100, st, seg=16)
    for s in (1, -1):
        n = Vector((s * 0.80, 0.46, 0.40)).normalized(); TT = [i / 20 for i in range(21)]
        h = [G.lathe([(bell(t) - 0.0045, t * L) for t in TT], (0, 0, 0), 'z', cr, seg=80, cap=False, sharp=70), G.lathe([(bell(t), t * L) for t in TT[::-1]] + [(0, 0)], (0, 0, 0), 'z', hn, seg=80, cap=False, sharp=70)]
        h += [G.tube([((bell(t) + e) * math.cos(TAU * i / 60), (bell(t) + e) * math.sin(TAU * i / 60), t * L) for i in range(60)], r, br, seg=8, closed=True) for t, r, e in ((0.34, 0.0026, 0.001), (0.66, 0.0026, 0.001), (0.88, 0.0026, 0.0012), (1.0, 0.0048, -0.0022))]; G.wrap(h, rip)
        h += [G.lathe([(0.0190, -0.016), (0.0205, -0.012), (0.0205, 0.016), (0.0175, 0.022)], (0, 0, 0), 'z', br, seg=28, cap=False, sharp=40)]; setdown(G, h, at(s * 0.088, 0.456, 0.070, tuple(n)))
        G.cbox(s * 0.060, 0.432, 0.070, 0.026, 0.040, 0.030, gr, bev=0.004); G.tube([(s * 0.094, 0.446, 0.086), (s * 0.114, 0.436, 0.128), (s * 0.110, 0.420, 0.162), (s * 0.106, 0.384, 0.170)], 0.0056, rub, seg=12, bend=0.02)
    # the rod, one side
    x, z = 0.1790, 0.084; G.cyl((x, -0.055, z), (x, 0.420, z), 0.0052, st, seg=14); G.lathe([(0, -0.085), (0.0052, -0.055)][::-1], (x, 0, z), 'y', st, seg=14, cap=False); G.lathe([(0, 0.255), (0.0095, 0.255), (0.0105, 0.262), (0.0090, 0.300), (0.0105, 0.340), (0.0095, 0.348), (0, 0.348)][::-1], (x, 0, z), 'y', wd, seg=22, cap=False, sharp=40); G.lathe([(0, 0.418), (0.0080, 0.418), (0.0130, 0.432), (0.0290, 0.452), (0.0320, 0.460), (0.0285, 0.465), (0.0120, 0.460), (0, 0.459)][::-1], (x, 0, z), 'y', wd, seg=30, cap=False, sharp=50)
    for y in (0.248, 0.355): G.lathe([(0.0110, y - 0.004), (0.0122, y), (0.0110, y + 0.004)][::-1], (x, 0, z), 'y', br, seg=22, cap=False)
    for y in (0.200, 0.030): G.strip([(0.158, y, z - 0.024), (x, y, z - 0.0130), (x + 0.0135, y, z), (x, y, z + 0.0130), (0.158, y, z + 0.024)], 0.022, M.web, nrm=lambda t: (math.sin(PI * t) + 0.05, 0, -math.cos(PI * t)), th=0.0026, ds=0.006)
    # a coil of hose, the other side
    for k in range(3): r = 0.0560 - 0.0015 * k; G.tube([(-0.1680 - 0.0110 * k, 0.190 + r * math.cos(TAU * i / 48), 0.080 + r * math.sin(TAU * i / 48)) for i in range(48)], 0.0068, rub, seg=12, closed=True)
    for a in (0.6, 2.7, 4.8): c, e = math.cos(a), math.sin(a); p = lambda dx, dr: (-0.1600 - dx, 0.190 + (0.055 + dr) * c, 0.080 + (0.055 + dr) * e); G.strip([p(0.0, -0.011), p(0.016, -0.013), p(0.038, -0.006), p(0.038, 0.006), p(0.016, 0.013), p(0.0, 0.011)], 0.014, M.lea, nrm=lambda t, c=c, e=e: (-math.sin(PI * t) - 0.05, -math.cos(PI * t) * c, -math.cos(PI * t) * e), th=0.0024, ds=0.006)
    P.handle(0.470, x=0.040, z=0.030); P.back(0.136, -0.020, 0.404); P.harness((0.140, 0.044, 0.004), cover=M.lea, width=0.060, thick=0.021); P.hips(0.146, pouch=False)
    return G


# ------------------------------------------------------------------ 映写機箱の背嚢「幻灯」: the travelling case of a projector, red leather on wood with brass corners; a full reel turns in front, a smaller one beside it above, the lens looks out over the right shoulder
def bp_gento():
    C = (0.060, 0.036, 0.022); M = sewn('g', C, web=(0.040, 0.028, 0.018), pale=2.0, crease=0.0024, scuff=0.22); dcl = [dict(img=dec('tape_gento'), at=(0, 0.0200, 0.196), n=D, w=0.170, h=0.0445, rough=0.5, worn=0.12, depth=0.03)]
    rd = hard('rdg', (0.235, 0.0125, 0.0110), rough=0.46, metal=0.0, wear=0.8, wearc=(0.120, 0.060, 0.034), wearm=0.0, wearr=0.6, edge=0.0030, patina=((0.130, 0.0080, 0.0075), 0.6), scratch=0.6, grain=0.0005, grainsc=420, noisec=0.22, dirt=0.28, decals=dcl); wd = wood('wdg', (0.150, 0.075, 0.032))
    br = gold('brg', rough=0.28); st = steel('stg', (0.300, 0.305, 0.295), rough=0.32); dk = shade('dkg', (0.014, 0.014, 0.013)); ir = hard('irg', (0.046, 0.058, 0.048), rough=0.45, metal=0.2, wear=0.9, wearc=(0.34, 0.34, 0.31), wearm=0.9, wearr=0.3, edge=0.0026, scratch=0.6, noisec=0.2, dirt=0.25); fm = hard('fmg', (0.034, 0.018, 0.010), rough=0.24, wear=0.3, wearc=(0.12, 0.07, 0.03), wearm=0.0, scratch=0.4, noisec=0.12, dirt=0.15); gl = shade('glg', (0.66, 0.46, 0.18), rough=0.12, wearc=(0.7, 0.5, 0.2)); rub = rubber()
    P = Pk('bp_gento', 94, M, br, cordm('cog', (0.52, 0.42, 0.22)), gain=0.95); G, put = P.G, P.put; rr = lambda w, y0, y1, r: soften([(-w, y0), (w, y0), (w, y1), (-w, y1)], r)
    # the case: wood, a brass joint, the leather lid
    for z0, z1, d, m in ((0.012, 0.104, 0.0030, wd), (0.100, 0.112, -0.0030, br), (0.108, 0.190, 0.0, rd)): G.board(rr(0.164 - d, -0.036 + d, 0.420 - d, 0.026), z1 - z0, m, bev=0.0075 if m is rd else 0.0025, seg=3, z=z0, step=0, dens=1.0)
    for s in (1, -1):                                              # brass corners, catches, feet
        for y, u in ((0.420, -1), (-0.036, 1)):
            for zz in (0.1870,): G.board(soften([(s * 0.1655, y - u * 0.0015), (s * 0.1655, y + u * 0.052), (s * 0.1500, y + u * 0.056), (s * 0.1120, y + u * 0.018), (s * 0.1080, y - u * 0.0015)][::-1 if s * u < 0 else 1], 0.004), 0.0062, br, bev=0.0016, seg=2, step=0, z=zz, dens=1.3)
            put('rvg', lambda: rivet(G, st, 0.0042, 0.0026), at(s * 0.150, y + u * 0.016, 0.1932)); put('rvg', lambda: rivet(G, st, 0.0042, 0.0026), at(s * 0.1545, y + u * 0.042, 0.1932)); put('rvg', lambda: rivet(G, st, 0.0042, 0.0026), at(s * 0.1240, y + u * 0.0105, 0.1932))
        for y in (0.320, 0.070): put('clg', lambda: [G.board(soften(both([(0, -0.032), (0.012, -0.032), (0.015, -0.016), (0.011, 0.016), (0.015, 0.030), (0, 0.034)]), 0.003), 0.0064, br, bev=0.0020, step=0, z=0.001), G.cyl((-0.015, 0.016, 0.0072), (0.015, 0.016, 0.0072), 0.0050, st, seg=14, bev=0.001)], frame((s * 0.1665, y, 0.106), (s, 0, 0), up=BK))
        [G.cbox(s * 0.105, -0.046, z, 0.046, 0.022, 0.034, rub, bev=0.006) for z in (0.050, 0.140)]
    # a reel: two thin plates with five windows, the film between them
    def reel(c, R, full_, turn):
        q = []; ro, ri, w = R * 0.86, R * 0.36, 0.43
        for z in (0.0040, 0.0330):
            q += [G.tube([(R * 0.975 * math.cos(TAU * i / 72), R * 0.975 * math.sin(TAU * i / 72), z) for i in range(72)], 0.0042, st, seg=10, closed=True), G.lathe([(0, 0.0014), (ri, 0.0014), (ri, -0.0014), (0, -0.0014)], (0, 0, z), 'z', st, seg=48, cap=False, sharp=40), G.lathe([(ro, 0.0014), (R * 0.985, 0.0014), (R * 0.985, -0.0014), (ro, -0.0014), (ro, 0.0014)], (0, 0, z), 'z', st, seg=72, cap=False, sharp=40)]
            for k in range(5): a = turn + TAU * k / 5; hw = 0.20; q.append(G.board([(r * math.cos(a + e), r * math.sin(a + e)) for r, e in ((ri * 0.96, -hw * 1.9), (ro * 0.70, -hw * 0.72), (ro * 1.02, -hw * 1.25), (ro * 1.03, 0), (ro * 1.02, hw * 1.25), (ro * 0.70, hw * 0.72), (ri * 0.96, hw * 1.9))], 0.0028, st, bev=0.0007, seg=1, step=0, z=z - 0.0014, dens=1.2))
        q.append(G.lathe([(0, 0.0065), (R * full_, 0.0065), (R * full_ + 0.001, 0.018), (R * full_, 0.0300), (0, 0.0300)][::-1], (0, 0, 0), 'z', fm, seg=72, cap=False, sharp=40)); [q.append(G.lathe([(R * full_ * t - 0.0009, 0.0302), (R * full_ * t, 0.0308), (R * full_ * t + 0.0009, 0.0302)][::-1], (0, 0, 0), 'z', fm, seg=64, cap=False)) for t in (0.62, 0.74, 0.85, 0.95)]
        q += [G.lathe([(R * 0.19, 0.030), (R * 0.20, 0.0385), (R * 0.16, 0.0440), (R * 0.09, 0.0450), (R * 0.085, 0.0520), (0, 0.0535)], (0, 0, 0), 'z', br, seg=36, cap=False, sharp=40)]; [q.append(G.lathe([(0.0034, 0.034), (0.0034, 0.0372), (0, 0.0378)], (R * 0.275 * math.cos(turn + TAU * k / 5 + 0.63), R * 0.275 * math.sin(turn + TAU * k / 5 + 0.63), 0), 'z', br, seg=12, cap=False)) for k in range(5)]; return setdown(G, q, at(*c))
    full(G, [(0.148 * math.cos(TAU * i / 60), 0.222 + 0.148 * math.sin(TAU * i / 60)) for i in range(60)], dk, th=0.0040, z=0.1885, trim=br, tw=0.0045, r=0.001, bev=0.0014, tin=0.0006, step=0, dens=1.0)
    reel((0, 0.222, 0.1930), 0.1380, 0.80, 0.35)
    # the small reel on its arm, film running down to the big one
    G.tube([(-0.060, 0.408, 0.100), (-0.082, 0.450, 0.112), (-0.088, 0.500, 0.124)], 0.0080, ir, seg=14, bend=0.02); reel((-0.088, 0.502, 0.1240), 0.0860, 0.56, 1.0)
    G.strip([(-0.1360, 0.470, 0.1420), (-0.1420, 0.400, 0.1900), (-0.1340, 0.330, 0.2110), (-0.1120, 0.262, 0.2112)], 0.0150, fm, nrm=(-0.8, 0.1, 0.6), th=0.0012, ds=0.006)
    # the lamp: a finned drum with a lens in front
    x, y, z = 0.084, 0.492, 0.072; G.cbox(x, 0.428, z, 0.062, 0.026, 0.062, ir, bev=0.004)
    G.lathe([(0, -0.052), (0.036, -0.052), (0.040, -0.046), (0.040, 0.050), (0.036, 0.056), (0.030, 0.056)], (x, y, z), 'y', ir, seg=40, cap=False, sharp=40); [G.lathe([(0.039, dy - 0.0022), (0.0475, dy - 0.0018), (0.0475, dy + 0.0018), (0.039, dy + 0.0022)], (x, y, z), 'y', dk, seg=40, cap=False, sharp=40) for dy in (-0.036, -0.022, -0.008, 0.006, 0.020, 0.034)]
    G.lathe([(0.030, 0.054), (0.030, 0.066), (0.024, 0.070), (0.024, 0.084), (0.034, 0.086), (0.034, 0.091), (0.014, 0.100), (0, 0.101)], (x, y, z), 'y', dk, seg=32, cap=False, sharp=40)
    setdown(G, [G.lathe([(0.0250, 0.030), (0.0250, 0.066), (0.0285, 0.068), (0.0285, 0.092), (0.0240, 0.094)], (0, 0, 0), 'z', dk, seg=40, cap=False, sharp=40), G.lathe([(0.0290, 0.074), (0.0305, 0.078), (0.0290, 0.082)], (0, 0, 0), 'z', br, seg=40, cap=False), G.lathe([(0.0250, 0.088), (0.0170, 0.0935), (0, 0.0965)], (0, 0, 0), 'z', gl, seg=36, cap=False)], at(x, y + 0.004, z))
    P.back(0.140, -0.022, 0.410); P.harness((0.146, 0.044, 0.004), cover=M.lea, width=0.060, thick=0.021); P.hips(0.150, pouch=False)
    return G


# ------------------------------------------------------------------ 荷役袋「大錨」: a red canvas cargo sack in a rope net, gathered at the neck under a lifting ring; an old anchor in front, its chain round the foot of the sack
def bp_ikari():
    C = (0.245, 0.0170, 0.0120); M = sewn('i', (0.052, 0.040, 0.028), web=(0.034, 0.027, 0.020), pale=2.0, crease=0.0024, scuff=0.3); rd = red_cloth('rdi', C, 'canvas', p=0.0018, crease=0.0042, creasesc=15, fade=0.55, scuff=0.26); rp = cloth('rpi', (0.46, 0.360, 0.205), 'lace', rough=0.85, bump=0.0012, fade=0.4, crease=0, dirt=0.38)
    ir = hard('iri', (0.042, 0.043, 0.045), rough=0.50, metal=0.35, wear=0.95, wearc=(0.36, 0.35, 0.33), wearm=0.9, wearr=0.34, edge=0.0034, patina=((0.110, 0.040, 0.016), 0.45), scratch=0.7, grain=0.0007, grainsc=240, noisec=0.3, dirt=0.25); st = steel('sti', (0.300, 0.295, 0.280), rough=0.36); br = gold('bri', rough=0.36)
    P = Pk('bp_ikari', 95, M, br, rp, gain=0.92); G, put = P.G, P.put
    form = lambda x, y, z, p: Vector((p.x * (1 - 0.06 * max(0, -y) ** 2 - 0.34 * max(0, (y - 0.35) / 0.65) ** 1.7), p.y, 0.012 + (p.z - 0.012) * (1 - 0.30 * max(0, (y - 0.35) / 0.65) ** 1.7) + (0.022 * (1 - x * x) * (1 - y * y) if z > 0 else 0)))
    o, T = P.bag((0, 0.198, 0.108), (0.420, 0.470, 0.208), rd, (0.085, 0.080), r=0.060, pin=0.62, slack=0.14, res=0.0120, shape=form)
    # the gathered neck and its frill
    nk = G.soft((0, 0.452, 0.088), (0.176, 0.096, 0.104), rd, r=0.044, res=0.0105, slack=0.16, press=0.0010, pin=0.5, hold=(), rough=0.012, fold=0.012, shape=lambda x, y, z, p: Vector((p.x * (0.84 + 0.36 * y * y), p.y, 0.088 + (p.z - 0.088) * (0.84 + 0.34 * y * y)))); tn = G.tree(nk)
    for k in range(4): y = 0.431 + 0.0098 * k; ring_ = [Vector((math.cos(TAU * i / 40), 0, math.sin(TAU * i / 40))) for i in range(40)]; ring_ = [Vector((0.0, y, 0.088)) + e * (G.on(tn, (e.x * 0.2, y, 0.088 + e.z * 0.2), (e.x, 0, e.z))[0] - Vector((0, y, 0.088))).dot(e) for e in ring_]; ring_ = [(ring_[i - 1] + ring_[i] + ring_[(i + 1) % 40]) / 3 + Vector((math.cos(TAU * i / 40), 0, math.sin(TAU * i / 40))) * 0.0034 for i in range(40)]; G.tube(ring_, 0.0054, rp, seg=10, closed=True)
    G.tube([(0.0300 * math.cos(TAU * i / 36), 0.5330 + 0.0360 * math.sin(TAU * i / 36), 0.088) for i in range(36)], 0.0068, st, seg=14, closed=True)
    for s in (1, -1): rope(G, [(s * 0.072, 0.452, 0.098), (s * 0.058, 0.486, 0.100), (s * 0.030, 0.508, 0.094), (s * 0.012, 0.502, 0.088)], 0.0052, rp)
    # the net: two families of ropes over the front and the flanks, a knot where they cross
    front = lambda x, y: G.on(T, (x, y, 0.6), D)[0]; XM, Y0, Y1 = 0.176, 0.030, 0.392; pit = 0.088
    def line(q, s):
        P_ = [];
        for i in range(61):
            t = -0.5 + i / 60 * 1.0; x = t * 0.75; y = q + s * x
            if abs(x) <= XM and Y0 <= y <= Y1 and abs(x) < 0.186 - 0.30 * max(0, y - 0.315): P_.append(Vector((x, y, front(x, y).z + 0.0046)))
        return P_
    for s in (1, -1):
        for k in range(-3, 9):
            L = line(0.022 + pit * k, s)
            if len(L) > 5: rope(G, L[::2] + ([L[-1]] if len(L) % 2 == 0 else []), 0.0040, rp, n=8, ds=0.010)
    for a in range(-6, 16):
        for j in range(-5, 6):
            x = pit * j / 2; y = 0.022 + pit * a / 2
            if (a + j) % 2 or abs(x) > XM - 0.004 or not Y0 < y < Y1 - 0.004 or abs(x) > 0.180 - 0.30 * max(0, y - 0.315): continue
            p = front(x, y); put('kni', lambda: [G.lathe([(0.0098, -0.002), (0.0108, 0.003), (0.0084, 0.0082), (0.0036, 0.0102), (0, 0.0104)], (0, 0, 0), 'z', rp, seg=16, cap=False), G.tube([(0.0070 * math.cos(TAU * i / 16), 0.0052 * math.sin(TAU * i / 16), 0.0078) for i in range(16)], 0.0027, rp, seg=7, closed=True)], at(x, y, p.z))
    eg = [(-0.100, Y1), (-0.050, Y1), (0, Y1), (0.050, Y1), (0.100, Y1), (0.148, 0.372), (0.172, 0.335), (XM, 0.290), (XM, 0.230), (XM, 0.170), (XM, 0.110), (0.170, 0.060), (0.140, Y0), (0.070, Y0), (0, Y0)]; eg += [(-x, y) for x, y in eg[-2:4:-1]]
    eg = smooth_path([(x, y, 0) for x, y in eg + eg[:1]], 0.012); eg = [Vector((q.x, q.y, front(q.x, q.y).z + 0.0056)) for q in eg]; rope(G, eg, 0.0056, rp, n=9, ds=0.010)
    for s in (1, -1):
        for x0, x1 in ((0.030, 0.022), (0.088, 0.056)): rope(G, [front(s * lerp(x0, x1, t), lerp(Y1, 0.418, t)) + Vector((0, 0, 0.0050)) for t in (0, 0.5, 1)] + [G.on(tn, (s * x1 * 0.96, 0.432, 0.6), D)[0] + Vector((0, 0, 0.0060))], 0.0044, rp, n=8, ds=0.010)
    # the anchor
    zf = max(front(x, y).z for x, y in ((0, 0.10), (0, 0.20), (0, 0.30), (0.06, 0.12), (-0.06, 0.12))) + 0.0090; KA = 1.26; A0 = T_((0, -0.046, zf)) @ Matrix.Diagonal((KA, KA, 1.25, 1))
    sh = G.loft([[(-w, y, -d), (w, y, -d), (w, y, d), (-w, y, d)] for y, w, d in ((0.070, 0.0150, 0.0115), (0.150, 0.0120, 0.0100), (0.300, 0.0098, 0.0086), (0.352, 0.0112, 0.0090))], ir, sharp=30, dens=1.2); q = [sh]
    arc = lambda t, r=0.1180: (r * math.sin(t), 0.168 - r * math.cos(t) * 0.94); n = 30; rings = []
    for i in range(n + 1): t = lerp(-1.18, 1.18, i / n); w = 0.0125 * (1 - abs(t) / 1.7); ou, in_ = arc(t, 0.1180 + w), arc(t, 0.1180 - w); rings.append([(*ou, -0.0095), (*in_, -0.0095), (*in_, 0.0095), (*ou, 0.0095)])
    q.append(G.loft(rings, ir, sharp=30, dens=1.3))
    for s in (1, -1):
        c = Vector((*arc(s * 1.05, 0.1120), 0)); a = s * -0.62; F_ = [(0, 0.052), (0.021, 0.018), (0.0245, -0.014), (0.012, -0.024), (-0.012, -0.024), (-0.0245, -0.014), (-0.021, 0.018)]; q.append(G.move(G.board(soften(F_, 0.005), 0.0068, ir, bev=0.0020, seg=2, step=0, sharp=40, dens=1.3, dome=lambda x, y: -0.006 * (x / 0.0245) ** 2), T_((c.x, c.y + 0.006, 0.0085)) @ Matrix.Rotation(a, 4, 'Z')))
        q.append(G.lathe([(0.0062, 0), (0.0080, 0.045), (0.0094, 0.084), (0.0094, 0.0900)] if s > 0 else [(0.0094, -0.0900), (0.0094, -0.084), (0.0080, -0.045), (0.0062, 0)], (0, 0.322, 0), 'x', ir, seg=20, cap=False, sharp=50)); q.append(G.lathe([(0, -0.0135), (0.0095, -0.0095), (0.0135, 0), (0.0095, 0.0095), (0, 0.0135)], (s * 0.0980, 0.322, 0), 'x', ir, seg=22, cap=False, sharp=80))
    q += [G.lathe([(0.0160, -0.0110), (0.0172, -0.0090), (0.0172, 0.0090), (0.0160, 0.0110)], (0, 0.322, 0), 'x', ir, seg=24, sharp=40), G.cyl((0, 0.345, -0.013), (0, 0.345, 0.013), 0.0050, st, seg=14), G.tube([(0.0215 * math.cos(TAU * i / 30), 0.3660 + 0.0215 * math.sin(TAU * i / 30), 0.0) for i in range(30)], 0.0048, st, seg=12, closed=True)]
    [G.move(e, A0) for e in q]
    for y in (0.268, 0.140): z = front(0.05, y).z; G.strip([(-0.056, y, z + 0.002), (-0.026, y, zf + 0.002), (-0.0135, y, zf + 0.0120), (0, y, zf + 0.0128), (0.0135, y, zf + 0.0120), (0.026, y, zf + 0.002), (0.056, y, z + 0.002)], 0.024, M.lea, nrm=D, th=0.0034, ds=0.008); [put('rvi', lambda: rivet(G, br, 0.0048, 0.0030), at(s * 0.047, y, front(s * 0.047, y).z + 0.0060)) for s in (1, -1)]
    # the chain round the foot
    N = 27; W = [(0.196 * math.sin(t), 0.020 - 0.010 * math.cos(t), 0) for t in (lerp(-1.48, 1.48, i / (N - 1)) for i in range(N))]; W = [Vector((x, y, G.on(T, (x * 0.985, max(0.0, y), 0.6), D)[0].z + 0.0085)) for x, y, z in W if abs(x) < 0.192]
    PP = even(W, 0.0195)
    for i, p in enumerate(PP[1:-1], 1):
        t = (PP[i + 1] - PP[i - 1]).normalized(); nz = Vector((p.x * 1.6, 0, 1)).normalized(); u = t.cross(nz).normalized(); v = u if i % 2 else nz; G.tube([p + t * (0.0158 * math.cos(a)) + v * (0.0094 * math.sin(a)) for a in (TAU * j / 18 for j in range(18))], 0.0034, ir if i % 4 else st, seg=8, closed=True)
    # a roll of tarpaulin strapped below, the label on it
    rl = G.soft((0, -0.062, 0.118), (0.330, 0.078, 0.100), M.cl, r=0.035, res=0.0125, slack=0.10, press=0.0012, pin=0.5, hold=(), rough=0.010, fold=0.008); tr = G.tree(rl); tg = cloth('tgi', (0.020, 0.018, 0.016), 'canvas', p=0.0016, crease=0, decals=[dict(img=dec('tape_ikari'), at=(0, -0.066, 0.165), n=D, w=0.118, h=0.0309, rough=0.8, relief=0.0005, worn=0.06, depth=0.08)]); qt = G.board(rect(0.124, 0.034, 0.003, 3), 0.0022, tg, bev=0.0006, step=0.010); G.drape(qt, tr, D, lift=0.0004, at=(0, -0.066, 0))
    for s in (1, -1): G.strip([(s * 0.100, -0.062 + 0.12 * math.cos(TAU * i / 22 + 2.4), 0.118 + 0.12 * math.sin(TAU * i / 22 + 2.4)) for i in range(23)], 0.026, M.web, tr, lambda p: (0, p[1] + 0.062, p[2] - 0.118), ds=0.0105, curve=False, lift=0.0014, th=0.0028)
    P.handle(0.470, x=0.044, z=0.020); P.back(0.140, 0.000, 0.404); P.harness((0.142, 0.044, 0.004), cover=M.lea, width=0.060, thick=0.021); P.hips(0.148, pouch=False)
    return G


# ------------------------------------------------------------------ 排雪筒の背嚢「雪崩」: the red housing of a snow blower on a carrying frame, its screw in the open mouth; the chute goes up between two canvas bags and bends outwards
def bp_nadare():
    C = (0.255, 0.0160, 0.0110); M = sewn('n', (0.046, 0.049, 0.052), web=(0.026, 0.027, 0.028), pale=2.0, crease=0.0024, scuff=0.3); cv = red_cloth('cvn', (0.200, 0.0150, 0.0110), 'canvas', p=0.0018, crease=0.0040, creasesc=16)
    k_ = dict(rough=0.42, metal=0.0, wear=0.95, wearc=(0.120, 0.062, 0.036), wearm=0.2, wearr=0.5, edge=0.0036, patina=((0.060, 0.022, 0.012), 0.40), scratch=0.75, grain=0.0004, noisec=0.24, dirt=0.3); rd = hard('rdn', C, **k_); ye = hard('yen', (0.440, 0.235, 0.022), **k_); bk = shade('bkn', (0.014, 0.014, 0.015)); rub = shade('rbn', (0.020, 0.020, 0.021), rough=0.7)
    st = steel('stn', (0.330, 0.335, 0.340), rough=0.36); ir = hard('irn', (0.190, 0.190, 0.188), rough=0.44, metal=0.75, wear=0.95, wearc=(0.50, 0.50, 0.49), wearm=0.95, wearr=0.28, edge=0.0040, patina=((0.110, 0.050, 0.022), 0.40), scratch=0.8, noisec=0.3, dirt=0.25); am = hard('amn', (0.560, 0.215, 0.018), rough=0.16, metal=0.0, wear=0.2, scratch=0.3, dirt=0.12)
    P = Pk('bp_nadare', 96, M, st, cordm('con', (0.34, 0.24, 0.06)), gain=0.92); G, put = P.G, P.put
    o, T = P.bag((0, 0.262, 0.056), (0.330, 0.400, 0.094), M.cl, (0.036, 0.036), r=0.030, pin=0.8, res=0.0125)
    # the housing: a trough open to the outside, a plate at either end, skids below
    CY, CZ, R0, HX = 0.086, 0.128, 0.1060, 0.186; X = lambda x, r, a: (x, CY + r * math.sin(a), CZ + r * math.cos(a)); AA = [RAD(lerp(62, 302, i / 40)) for i in range(41)]
    G.loft([[X(x, R0, a) for a in AA] + [X(x, R0 - 0.0052, a) for a in AA[::-1]] for x in (-HX, -HX / 3, HX / 3, HX)], rd, sharp=40, dens=1.1)
    side = [(CZ + 0.1130 * math.cos(a), CY + 0.1130 * math.sin(a)) for a in (RAD(lerp(66, 290, i / 30)) for i in range(31))] + [(CZ + 0.098, -0.022), (CZ + 0.112, 0.000), (CZ + 0.104, 0.090), (CZ + 0.078, 0.176)]
    for s in (1, -1):
        G.loft([[(s * x, y, z) for z, y in (side if s < 0 else side[::-1])] for x in (HX - 0.001, HX + 0.0055)], rd, sharp=30, dens=1.1)
        G.lathe([(0.0300, 0), (0.0300, 0.0060), (0.0240, 0.0095), (0.0120, 0.0100), (0.0110, 0.0150), (0, 0.0155)] if s > 0 else [(0, -0.0155), (0.0110, -0.0150), (0.0120, -0.0100), (0.0240, -0.0095), (0.0300, -0.0060), (0.0300, 0)], (s * (HX + 0.0050), CY, CZ), 'x', ir, seg=32, cap=False, sharp=40)
        for a in (80, 130, 180, 230, 280): y, z = CY + 0.0960 * math.sin(RAD(a)), CZ + 0.0960 * math.cos(RAD(a)); put('bon', lambda: rivet(G, st, 0.0056, 0.0036), at(s * (HX + 0.0056), y, z, (s, 0, 0)))
        G.cbox(s * (HX + 0.0100), -0.016, CZ + 0.020, 0.0070, 0.0110, 0.0780, ir, bev=0.003)
    # the screw: left and right hand, towards the gear case in the middle
    TH = [i / 72 for i in range(73)]
    for s in (1, -1):
        rings = []
        for t in TH: x = s * lerp(0.176, 0.030, t); a = s * (TAU * 2.25 * t) + (0.6 if s > 0 else 0.6 + PI); r = 0.0880 - 0.0055 * (math.sin(TAU * 2.25 * t * 9) > 0.55); rings.append([X(x - 0.0026, 0.0160, a), X(x - 0.0026, r, a), X(x + 0.0026, r, a), X(x + 0.0026, 0.0160, a)][::1 if s > 0 else -1])
        G.loft(rings, ir, sharp=35, dens=1.2)
    G.cyl((-HX, CY, CZ), (HX, CY, CZ), 0.0165, ir, seg=24); G.lathe([(0.0180, -0.0320), (0.0300, -0.0250), (0.0340, -0.0100), (0.0340, 0.0100), (0.0300, 0.0250), (0.0180, 0.0320)], (0, CY, CZ), 'x', bk, seg=36, cap=False, sharp=50); [put('bgn', lambda: rivet(G, st, 0.0046, 0.0034), at(0.0, CY + 0.034 * math.sin(a), CZ + 0.034 * math.cos(a), (0, math.sin(a), math.cos(a)))) for a in (-0.5, 0.15, 0.8)]
    # the bar over the mouth, striped; the scraper below
    zb, yb = CZ + 0.0640, CY + 0.1060; G.cbox(0, yb, zb, HX * 2 + 0.012, 0.0300, 0.0080, ye, bev=0.0022)
    for i in range(8): x = -0.168 + i * 0.048; put('hzn', lambda: [G.board([(-0.0210, -0.0146), (0.0000, -0.0146), (0.0210, 0.0146), (0.0000, 0.0146)], 0.0016, bk, bev=0.0004, seg=1, step=0)], at(x, yb, zb + 0.0040))
    G.cbox(0, CY - 0.0970, CZ + 0.0560, HX * 2, 0.0120, 0.0100, ir, bev=0.002)
    # the chute
    path = smooth_path([(0, 0.168, 0.132), (0, 0.260, 0.136), (0, 0.380, 0.136), (0, 0.470, 0.140), (0, 0.532, 0.164), (0, 0.556, 0.212), (0, 0.548, 0.250)], 0.010); path = [Vector(p) for p in path]; n = len(path) - 1
    def sec(i, e):
        t = i / n; d = (path[min(n, i + 1)] - path[max(0, i - 1)]).normalized(); N_ = Vector((1, 0, 0)).cross(d).normalized(); w, h = lerp(0.0480, 0.0640, t ** 1.6) - e, lerp(0.0420, 0.0350, t) - e; f = lambda v: math.copysign(abs(v) ** 0.42, v)
        return [tuple(path[i] + Vector((1, 0, 0)) * (w * f(math.cos(a))) + N_ * (h * f(math.sin(a)))) for a in (TAU * (j + 0.5) / 32 for j in range(32))]
    G.loft([sec(i, 0) for i in range(n + 1)], rd, cap=False, sharp=50, dens=1.1); G.loft([sec(i, 0.0042) for i in range(n, -1, -1)], bk, cap=False, sharp=50); G.loft([sec(n, 0), sec(n, 0.0042)], ir, cap=False, sharp=20)
    for k, e in ((int(n * 0.40), 0.0030), (int(n * 0.66), 0.0030), (n - 1, 0.0034)): q = [Vector(p) for p in sec(k, -e)]; G.tube(q, 0.0040, ir if k < n - 1 else ye, seg=10, closed=True)
    G.lathe([(0.0440, 0.196), (0.0555, 0.198), (0.0570, 0.202), (0.0570, 0.212), (0.0555, 0.216), (0.0440, 0.218)][::-1], (0, 0, 0.133), 'y', bk, seg=56, cap=False, sharp=40)
    for i in range(18): a = TAU * i / 18; put('tth', lambda: [G.cbox(0, 0, 0.0030, 0.0090, 0.0130, 0.0070, ir, bev=0.0012)], at(0.0550 * math.sin(a), 0.207, 0.133 + 0.0550 * math.cos(a), (math.sin(a), 0, math.cos(a))))
    # two canvas bags beside it, a lid and a strap each
    for s in (1, -1):
        b = G.soft((s * 0.1270, 0.316, 0.128), (0.1120, 0.196, 0.094), cv, r=0.028, res=0.0110, slack=0.12, press=0.0010, pin=0.6, hold=('back',), rough=0.010, fold=0.009); t = G.tree(b)
        P.sew(t, [(s * 0.1270 + x, 0.352) for x in (-0.050, -0.025, 0, 0.025, 0.050)], M.web, 0.0110); P.down(t, s * 0.1270, (0.404, 0.232), w=0.022) if False else G.strip([(s * 0.1270, y, 0.6) for y in (0.398, 0.360, 0.320, 0.280, 0.240)], 0.022, M.web, t, D, lift=0.0010); put('bkn2', lambda: [G.cbox(0, 0, 0.0040, 0.0300, 0.0220, 0.0060, st, bev=0.0018), G.cbox(0, 0, 0.0066, 0.0190, 0.0060, 0.0040, bk, bev=0.001)], P.on(t, (s * 0.1270, 0.330, 0.6)))
        if s > 0: tg = cloth('tgn', (0.020, 0.019, 0.018), 'canvas', p=0.0016, crease=0, decals=[dict(img=dec('tape_nadare'), at=(s * 0.1270, 0.268, 0.170), n=D, w=0.0900, h=0.0236, rough=0.8, relief=0.0005, worn=0.06, depth=0.08)]); qt = G.board(rect(0.0960, 0.0290, 0.003, 3), 0.0022, tg, bev=0.0006, step=0.010); G.drape(qt, t, D, lift=0.0016, at=(s * 0.1270, 0.268, 0))
    # the frame, a turning lamp on its left post
    for s in (1, -1): G.tube([(s * 0.1760, -0.030, 0.030), (s * 0.1760, 0.120, 0.024), (s * 0.1760, 0.420, 0.024), (s * 0.1620, 0.466, 0.026), (s * 0.1100, 0.484, 0.028), (0, 0.486, 0.028)], 0.0092, st, seg=14, bend=0.03)
    L_ = (-0.1640, 0, 0.040); G.lathe([(0.0250, 0.474), (0.0270, 0.478), (0.0270, 0.490), (0.0240, 0.495), (0.0200, 0.496)][::-1], L_, 'y', bk, seg=32, cap=False, sharp=40); G.lathe([(0.0215, 0.494), (0.0215, 0.520), (0.0190, 0.533), (0.0110, 0.541), (0, 0.543)][::-1], L_, 'y', am, seg=32, cap=False, sharp=60); G.lathe([(0.0222, 0.506), (0.0230, 0.508), (0.0222, 0.510)][::-1], L_, 'y', st, seg=32, cap=False)
    P.back(0.140, 0.000, 0.404); P.harness((0.142, 0.044, 0.004), cover=M.lea, width=0.060, thick=0.021); P.hips(0.148, pouch=False)
    return G


def orient(o, d=D):
    """Faces of an open sheet towards d."""
    if sum(b2t(p.normal).dot(Vector(d)) * p.area for p in o.data.polygons) < 0: o.data.flip_normals()


if __name__ == '__main__': main({k: v for k, v in globals().items() if k.startswith('bp_') and v.__module__ == '__main__'})
