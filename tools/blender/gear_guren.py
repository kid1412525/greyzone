# The set 「紅蓮」: armour, helmet, plate rig, after the four-view drawings of the user. Blender -b --factory-startup --python tools/blender/gear_guren.py -- ar_crimson [look] [S=2048]
# Blackened plates worn to copper at their edges, black quilted cloth, leather, old brass, crimson lacing. x right, y up (body gear: from the hips, helmet: from the eyes), z front.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gearlib import *
from gear_parts import *
from gear_packs import molle, Set

D = (0, 0, 1)
R90 = Matrix.Rotation(PI / 2, 4, 'Z')
MX = Matrix.Diagonal((-1, 1, 1, 1))


def mats():
    M = type('M', (), {})(); RED = (0.125, 0.0090, 0.0115)
    M.lam = hard('lam', (0.0262, 0.0240, 0.0229), rough=0.53, metal=0.42, wear=0.80, wearc=(0.135, 0.112, 0.094), wearr=0.36, wearm=0.9, edge=0.0010, patina=((0.0335, 0.0300, 0.0280), 0.30), scratch=0.75, grain=0.00040, grainsc=300, noisec=0.26, dirt=0.18, dirtc=(0.040, 0.034, 0.029), rvar=0.12, crackle=0.10)
    M.uru = hard('uru', (0.225, 0.0084, 0.0102), rough=0.38, metal=0.0, wear=0.55, wearc=(0.046, 0.022, 0.018), wearr=0.5, wearm=0.0, edge=0.0011, patina=((0.140, 0.0062, 0.0076), 0.55), scratch=0.45, grain=0.00022, grainsc=260, noisec=0.16, dirt=0.16, dirtc=(0.05, 0.02, 0.016), rvar=0.10, crackle=0.05)   # #7A1418 … #8F1A1C
    M.rim = hard('rim', (0.215, 0.132, 0.062), rough=0.40, metal=0.95, wear=1.0, wearc=(0.50, 0.335, 0.170), wearr=0.28, edge=0.0016, patina=((0.060, 0.038, 0.022), 0.85), scratch=0.5, noisec=0.30)
    M.gm = gunmetal('mask', (0.056, 0.0535, 0.0525), rough=0.72, crackle=0.26, metal=0.82, wear=0.85, wearc=(0.40, 0.345, 0.30), edge=0.0036, patina=((0.034, 0.029, 0.026), 0.8), scratch=1.2, grain=0.0003, grainsc=420, noisec=0.28, rvar=0.2)
    M.br = brass('brassg', (0.255, 0.158, 0.076), rough=0.43, wearc=(0.52, 0.36, 0.19), patina=((0.080, 0.047, 0.025), 0.9)); M.pl = poly('polk', (0.016, 0.016, 0.016), rough=0.46)
    B = (0.0122, 0.0122, 0.0128); F0 = (0.036, 0.0355, 0.036); TH = (0.115, 0.085, 0.060)
    M.cl = cloth('blk', B, 'cordura', p=0.0026, rough=0.90, bump=0.0006, wdark=0.7, scuff=0.14, fade=0.45, fadec=F0, crease=0.0024, creasesc=20, dirt=0.25, noisec=0.30); M.cl2 = cloth('blk2', tuple(q * 1.35 for q in B), 'canvas', p=0.0024, bump=0.0005, rough=0.90, wdark=0.6, scuff=0.18, fade=0.5, fadec=(0.055, 0.050, 0.047), crease=0.0020, creasesc=26, dirt=0.3, noisec=0.34)
    M.lid = cloth('lidb', (0.0270, 0.0235, 0.0205), 'canvas', p=0.0031, rough=0.88, bump=0.0006, wdark=0.55, scuff=0.30, fade=0.6, fadec=(0.088, 0.074, 0.062), crease=0.0020, creasesc=24, dirt=0.3, noisec=0.3)
    M.lea = cloth('leab', (0.0140, 0.0126, 0.0120), 'leather', rough=0.60, bump=0.00026, scuff=0.20, fade=0.45, fadec=(0.062, 0.050, 0.042), crease=0.0002, creasesc=30, dirt=0.25, noisec=0.3)
    M.web = cloth('webb', (0.0105, 0.0100, 0.0096), 'webbing', fade=0.32, fadec=(0.052, 0.046, 0.042), crease=0, wdark=0.6, stitch=(-0.0125, 0.0125), stitchc=(0.050, 0.044, 0.040)); M.web2 = cloth('webb2', (0.0105, 0.0100, 0.0096), 'webbing', fade=0.32, fadec=(0.052, 0.046, 0.042), crease=0, wdark=0.6); M.mol = cloth('molb', (0.0105, 0.0100, 0.0096), 'webbing', fade=0.32, fadec=(0.052, 0.046, 0.042), crease=0, wdark=0.6, tack=0.030)
    M.seam = cloth('seamb', B, 'canvas', p=0.0026, fade=0.7, fadec=F0, crease=0, stitch=(0.0,), stitchc=TH); M.rseam = cloth('rseam', B, 'canvas', p=0.0026, fade=0.5, fadec=F0, crease=0, stitch=(0.0,), stitchc=(0.24, 0.018, 0.022)); M.bind = cloth('bindb', tuple(q * 1.1 for q in B), 'canvas', p=0.0026, fade=0.9, fadec=(0.075, 0.068, 0.062), crease=0, stitch=(-0.0036, 0.0036), stitchc=TH); M.thr = cloth('thrb', TH, 'plain', fade=0, crease=0, dirt=0.1)
    M.red = cloth('redc', (0.390, 0.0140, 0.0220) if RED_FACES else RED, 'lace', rough=0.70, bump=0.00035, fade=0.5, fadec=(0.34, 0.055, 0.055), crease=0, wdark=0.7, dirt=0.3, dirtc=(0.02, 0.008, 0.008)); M.mesh = cloth('meshb', (0.026, 0.0245, 0.024), 'mesh', p=0.0056, bump=0.0016, wdark=1.1, scuff=0.0, fade=0.3, fadec=(0.045, 0.043, 0.042), crease=0.0006, dirt=0.2)
    return M


RED_FACES = os.environ.get('GZ_RED') != '0'                          # some plates in deep red lacquer (the choice of the user); GZ_RED=0: the all black version, to compare
plate = capped


def eye(G, M, x, y, r=0.0034): o = G.lathe([(r, -0.0004), (r, 0.0006), (r * 0.84, 0.0010), (r * 0.66, 0.0006), (r * 0.62, -0.0010)], (x, y, 0), 'z', M.pl, seg=10, cap=False); return o


def lame(G, M, half, y0, y1, th=0.0056, z=0.0, tilt=0.010, crease=0.008, cw=0.11, trim=0.0030, r=0.004, rear=False, sym=True, mat=None, red=False):
    """Blackened plate, mirrored half outline, its lower edge standing out over the next one, a soft keel down the middle, edge rubbed to copper."""
    P = half + [(-x, y) for x, y in reversed(half) if abs(x) > 1e-6] if sym else half; mat = M.uru if red and RED_FACES else mat; dm = lambda x, y: tilt * max(0.0, min(1.0, (y0 - y) / max(1e-6, y0 - y1))) + crease * max(0.0, 1 - abs(x) / cw)
    return plate(G, P, mat or M.lam, th=th, z=z, trim=M.rim, tw=trim, r=r, bev=0.0014, dome=dm, step=0.0125, tin=0.0006, dens=1.05)


def knot(G, M, h=0.020, r=0.00205):
    """Lacing between two plates: two cords down, one wound round them."""
    return [G.tube([(x, -h / 2, -0.004), (x, -h / 2, 0.0022), (x, 0, 0.0036), (x, h / 2, 0.0022), (x, h / 2, -0.004)], r, M.red, seg=7, bend=0.0035, n=3) for x in (-0.0021, 0.0021)] + [G.tube([(-0.0075, 0.0012, 0.0010), (-0.004, 0.0006, 0.0052), (0.004, -0.0006, 0.0052), (0.0075, -0.0012, 0.0010)], r, M.red, seg=7, bend=0.003, n=3)]


def lace(G, M, h=0.030, r=0.0023):
    """Doubled lace lying straight across a joint, its ends sunk into eyelets."""
    return [eye(G, M, 0, y, 0.0058) for y in (-h / 2, h / 2)] + [G.tube([(x, -h / 2, -0.006), (x, -h / 2, 0.0026), (x * 1.1, 0, 0.0050), (x, h / 2, 0.0026), (x, h / 2, -0.006)], r, M.red, seg=8, bend=0.005, n=3) for x in (-0.0022, 0.0022)]


_slide = slide
def slide(G, m, w=0.032, r=0.0026, L=0.030, d=0.005): return _slide(G, m, w, r * 1.12, L, d, bar=False)      # forged frames: the webbing goes round the bar


# ------------------------------------------------------------------ 紅蓮装甲「紅蓮鎧」
def ar_crimson():
    G = Gear('ar_crimson', seed=21); G.gain = 0.74; M = mats(); put = Set(G); K = 0.0011; X = lambda p: (p - 323) * K; Y = lambda p: -0.030 + (597 - p) * K
    S = Skin([(-0.05, 0.174), (0.04, 0.174), (0.12, 0.165), (0.27, 0.190), (0.38, 0.188), (0.47, 0.166), (0.54, 0.120), (0.62, 0.100)], [(-0.05, 0.128), (0.13, 0.126), (0.30, 0.137), (0.42, 0.126), (0.50, 0.100), (0.56, 0.086), (0.62, 0.084)], [(0, 0.002), (0.45, 0.002), (0.60, -0.004)])
    sk = lambda off=0.0, back=False: (lambda v: S.at(S.back(v.x, v.y) if back else v.x, v.y, v.z + off)); fr = lambda u, y, o, back=False, up=(0, 1, 0): frame(S.at(S.back(u, y) if back else u, y, o), S.nor(S.back(u, y) if back else u, y), up)
    # ---- quilted vest: front, back, flanks, thick rims round the arms
    for back in (False, True):
        half = [(0.0, -0.026), (0.132, -0.026), (0.176, 0.030), (0.188, 0.200), (0.190, 0.262), (0.178, 0.330), (0.160, 0.400), (0.146, 0.505), *([(0.060, 0.520), (0.050, 0.475), (0.0, 0.462)] if back else [(0.086, 0.514), (0.068, 0.462), (0.046, 0.434), (0.0, 0.426)])]; P = soften(half + [(-x, y) for x, y in reversed(half) if x > 0], 0.014)
        b = G.board(P, 0.014, M.cl, bev=0.005, seg=3, step=0.0125, dens=0.9, dome=lambda x, y: 0.0016 * abs(math.sin(x * 95)) ** 0.6); G.wrap(b, sk(0.0, back)); t = G.tree(b); e = [S.at(S.back(x, y) if back else x, y, 0.03) for x, y in inset(P, 0.006)]; G.strip(e + [e[0]], 0.0130, M.bind, t, ds=0.0125, curve=False, th=0.0036)
        for s in (1, -1):
            arm = [(0.196, 0.262), (0.186, 0.315), (0.168, 0.385), (0.154, 0.450), (0.148, 0.505)]; G.tube([S.at(S.back(s * x, y) if back else s * x, y, 0.013) for x, y in smooth2(arm)], 0.0088, M.cl, seg=10)
            for k in (0.020, 0.034): G.strip([S.at(S.back(s * (x - k), y) if back else s * (x - k), y, 0.03) for x, y in smooth2(arm)], 0.0035, M.seam, t, ds=0.0125, curve=False, th=0.0008)
            G.strip([S.at(S.back(s * 0.150, y) if back else s * 0.150, y, 0.03) for y in (-0.005, 0.06, 0.13, 0.20)], 0.0035, M.seam, t, ds=0.0125, th=0.0008)
    for s in (1, -1):
        um = S.half(0.13) / 2; P = [(um - 0.150, 0.000), (um - 0.110, -0.012), (um - 0.055, 0.020), (um + 0.055, 0.020), (um + 0.110, -0.012), (um + 0.150, 0.000), (um + 0.150, 0.300), (um + 0.128, 0.372), (um + 0.108, 0.330), (um + 0.066, 0.282), (um, 0.262), (um - 0.066, 0.282), (um - 0.108, 0.330), (um - 0.128, 0.372), (um - 0.150, 0.300)]; P = P if s > 0 else mirx(P); b = G.board(soften(P, 0.014), 0.010, M.cl, bev=0.004, seg=3, step=0.0125, dens=0.85); G.wrap(b, lambda v, um=um: S.at(v.x, v.y, v.z + 0.0100 - 0.0090 * max(0, min(1, (v.y - 0.22) / 0.10)))); T = G.tree(b); pi_ = inset(soften(P, 0.014), 0.0055); G.strip([S.at(x, y, 0.04) for x, y in pi_ + [pi_[0]]], 0.0110, M.bind, T, ds=0.0125, curve=False, th=0.0030); lin = G.board([(s * (um + q), y) for q, y in ((-0.135, 0.22), (0.135, 0.22), (0.120, 0.47), (-0.120, 0.47))][::s], 0.003, M.cl, bev=0.001, step=0.0125, dens=0.6); G.wrap(lin, sk(-0.012))
        e = [S.at(s * x, y, 0.03) for x, y in ((um - 0.10, 0.29), (um, 0.262), (um + 0.10, 0.29))]; G.tube([S.at(s * x, y, 0.0125 - 0.006 * max(0, (y - 0.30) / 0.07)) for x, y in smooth2([(um - 0.126, 0.372), (um - 0.107, 0.331), (um - 0.066, 0.284), (um, 0.264), (um + 0.066, 0.284), (um + 0.107, 0.331), (um + 0.126, 0.372)])], 0.0085, M.cl, seg=10)
        for k in (-0.045, 0.045): G.strip([S.at(s * (um + k), y, 0.03) for y in (0.030, 0.09, 0.18, 0.258)], 0.0035, M.seam, T, ds=0.0125, th=0.0008)
        for y in (Y(417), Y(485)):
            st = G.strip([S.at(s * (um + lerp(-0.125, 0.105, i / 9)), y, 0.0215) for i in range(10)], 0.031, M.web, nrm=lambda t, s=s, y=y: S.nor(s * (um + lerp(-0.125, 0.105, t)), y), th=0.0030, curve=False, lift=0.001)
            put('buck', lambda: [*slide(G, M.br, 0.033, 0.0030, 0.030, 0.0045), G.tube([(0.0, 0, 0.0085), (0.0155, 0, 0.0088)], 0.0018, M.br, seg=8)], fr(s * (um - 0.005), y, 0.0240))
    for s in (1, -1):                                               # leather tabs of the side straps (front and back ends)
        um = S.half(0.13) / 2
        for y in (Y(417), Y(485)):
            for c, w in ((um - 0.120, 0.044), (um + 0.098, 0.056)):
                put('tab%.3f' % w, lambda: [G.board(soften([(-w / 2, -0.0185), (w / 2, -0.0185), (w / 2, 0.0185), (-w / 2, 0.0185)], 0.003), 0.0036, M.lea, bev=0.0012, step=0)] + [(G.move(q, Matrix.Translation((0, 0, 0.0038))), q)[1] for q in G.boxx(w * 0.62, 0.025, M.thr)], fr(s * c, y, 0.0250))
    # ---- six plates in front, six behind
    PL = [([(0, 267), (0.045, 251), (0.074, 243), (0.101, 250), (0.102, 231), (0.083, 174), (0.045, 186), (0, 191)], 176, 262), ([(0, 332), (0.055, 313), (0.086, 303), (0.126, 309), (0.129, 291), (0.108, 240), (0, 240)], 240, 330), ([(0, 394), (0.055, 371), (0.086, 361), (0.126, 369), (0.131, 353), (0.147, 345), (0.147, 331), (0.120, 301), (0, 301)], 301, 392),
          ([(0, 456), (0.055, 435), (0.086, 427), (0.118, 431), (0.122, 405), (0.113, 362), (0, 362)], 362, 454), ([(0, 524), (0.055, 503), (0.086, 495), (0.116, 499), (0.122, 472), (0.113, 428), (0, 428)], 428, 522), ([(0, 595), (0.055, 579), (0.086, 570), (0.119, 566), (0.123, 552), (0.113, 496), (0, 496)], 496, 593)]
    rv = lambda: rivet(G, M.br, 0.0044, 0.0026)
    for back in (False, True):
        Ps = []
        for i, (h, a, b) in enumerate(PL):
            bc = h[0][1]; sd = h[2][1]; h = [(x, Y(y - (1 - min(1, x / h[2][0])) * (bc - sd) * 0.34 if k < 2 else y)) for k, (x, y) in enumerate(h)]; obs = lame(G, M, h, Y(a), Y(b), z=0.0155, tilt=0.0090, crease=0.0085, cw=0.125, red=i in (0, 5)); G.wrap(obs, sk(0.0, back)); Ps += obs; z = 0.0155 + 0.0056
            for s in (1, -1):
                for x, y in ({0: [(0.090, 237), (0.074, 183), (0.077, 236)], 1: [(0.117, 296)], 2: [(0.137, 339)], 3: [(0.109, 419)], 4: [(0.108, 487)], 5: [(0.110, 556)]}[i]): yy = Y(y); put('rv', rv, fr(s * x, yy, z + 0.0090 * (Y(a) - yy) / (Y(a) - Y(b)) + 0.0085 * max(0, 1 - x / 0.125) - 0.0004, back))
        for i, (h, a, b) in enumerate(PL[:5]):
            for s in (1, -1): yy = Y({0: 244, 1: 304, 2: 362, 3: 428, 4: 496}[i]) - 0.0035; put('lace', lambda: lace(G, M, 0.031), fr(s * 0.0885, yy, z + 0.0060, back))
        for s in (1, -1): put('lace', None, fr(s * 0.0885, Y(548), z + 0.0075, back) @ Matrix.Scale(0.9, 4))
        if not back: L = lotus3(G, M.br, 0.036, 0.0020, step=0.01); [G.move(o, Matrix.Translation((0, Y(238), 0.0))) for o in L]; G.wrap(L, lambda v: S.at(v.x, v.y, v.z + 0.0209 + 0.0090 * (Y(176) - v.y) / (Y(176) - Y(262)) + 0.0085 * max(0, 1 - abs(v.x) / 0.125)))
    # ---- shoulder straps: leather, frame buckle before and behind and on top
    for s in (1,):
        f = S.at(0.097, Y(182), 0.0255); bk = S.at(S.back(-0.097, Y(182)), Y(182), 0.0255); st = [f, S.at(0.106, Y(146), 0.0265), Vector((0.119, Y(112), 0.096)), Vector((0.130, Y(86), 0.048)), Vector((0.133, Y(80), 0.0)), Vector((0.130, Y(86), -0.048)), Vector((0.119, Y(112), -0.094)), Vector((-S.at(S.back(0.106, Y(146)), Y(146), 0.0265).x, Y(146), S.at(S.back(0.106, Y(146)), Y(146), 0.0265).z)), Vector((abs(bk.x), bk.y, bk.z))]
        st = [Vector((abs(p.x), p.y, p.z)) for p in st]; nr = lambda t: (0.28 * math.sin(PI * t), 0.25 + math.sin(PI * t) * 1.1, math.cos(PI * t)); o = G.strip(st, 0.039, M.lea, nrm=nr, th=0.0076, edge=0.0024); G.mir(o); o2 = G.strip(st[2:7], 0.052, M.cl, nrm=lambda t: nr(0.2 + 0.6 * t), th=0.010, lift=-0.0105, edge=0.003); G.mir(o2); Q = smooth_path(st, 0.006); tt = G.tree(o)
        for t in (0.02, 0.98): q = Q[round(t * (len(Q) - 1))]; n = S.nor(0.097, Y(182)); n = n if t < 0.5 else Vector((n.x, n.y, -n.z)); up = (Q[6] - Q[0]) if t < 0.5 else (Q[-7] - Q[-1]); A = frame(q + n * 0.0036, n, up=up); put('end', lambda: [G.board(soften([(-0.0215, -0.020), (0.0215, -0.020), (0.0215, 0.022), (-0.0215, 0.022)], 0.003), 0.0060, M.lea, bev=0.0016, step=0)] + [(G.move(q_, Matrix.Translation((0, 0.002, 0.0062))), q_)[1] for q_ in G.boxx(0.027, 0.032, M.thr)], A, mirror=False); put('end', None, MX @ A)
        for t in (0.20, 0.80, 0.50): i = round(t * (len(Q) - 1)); A = frame(Q[i] + Vector(nr(t)).normalized() * 0.0076, nr(t), up=Q[i + 1] - Q[i - 1]) @ R90; put('sb', lambda: [*slide(G, M.br, 0.041, 0.0030, 0.028, 0.0036)], A); put('sb', None, MX @ A)
    # ---- standing collar, open in front, rows of quilting, crimson stitches
    C = Skin([(0.44, 0.128), (0.50, 0.112), (0.56, 0.099), (0.66, 0.098)], [(0.44, 0.112), (0.50, 0.110), (0.56, 0.105), (0.66, 0.106)], [(0.44, 0.000), (0.66, 0.012)], p=2.15); H = C.half(0.55); top = lambda u: lerp(Y(44), Y(2), ease_(min(1, abs(u) / H))); bot = lambda u: lerp(Y(150), Y(118), ease_(min(1, abs(u) / H)))
    for s in (1, -1):
        us = [0.012 + (H - 0.012) * i / 14 for i in range(15)]; P = [(u, bot(u)) for u in us] + [(0.034 + (u - 0.012) * (H - 0.034) / (H - 0.012), top(u)) for u in reversed(us)]; P = P if s > 0 else mirx(P); b = G.board(soften(P, 0.004, 2) if 0 else P, 0.013, M.cl, bev=0.0048, seg=3, step=0.0115, dens=1.0, sharp=50, dome=lambda x, y: 0.0035 * abs(math.sin(PI * 3 * (y - bot(x)) / (top(x) - bot(x)))) ** 0.5); cu = lambda u, y: u * C.half(y) / H; G.wrap(b, lambda v: C.at(cu(v.x, v.y), v.y, v.z)); tc = G.tree(b)
        for k in (0.333, 0.667, 0.93): G.strip([C.at(cu(s * u, lerp(bot(u), top(u), k)), lerp(bot(u), top(u), k), 0.03) for u in us], 0.0045, M.seam, tc, ds=0.0115, curve=False, th=0.0012)
        for u in (0.062, 0.190, H - 0.055):
            for k in (0.22, 0.52, 0.80): y = lerp(bot(u), top(u), k); q = C.at(cu(s * u, y), y, 0.0170); put('cst', lambda: [G.tube([(0, -0.012, -0.004), (0, -0.012, 0.002), (0, 0, 0.0036), (0, 0.012, 0.002), (0, 0.012, -0.004)], 0.0023, M.red, seg=7, bend=0.004)], frame(q, C.nor(cu(s * u, y), y)))
    ins = G.board([(-0.100, Y(196)), (0.100, Y(196)), (0.085, Y(105)), (-0.085, Y(105))], 0.005, M.cl, bev=0.001, step=0.012, dens=0.6); G.wrap(ins, lambda v: C.at(v.x, v.y, v.z - 0.012)); nb = G.board([(-0.055, Y(128)), (0.055, Y(128)), (0.050, Y(8)), (-0.050, Y(8))], 0.011, M.cl, bev=0.003, seg=2, step=0.0115); G.wrap(nb, lambda v: C.at(C.half(v.y) + v.x, v.y, v.z + 0.0046)); tn = G.tree(nb); [G.strip([C.at(C.half(y) + u, y, 0.04) for u in (-0.05, -0.025, 0, 0.025, 0.05)], 0.0045, M.seam, tn, ds=0.0115, th=0.0010) for y in (Y(96), Y(56), Y(18))]
    # ---- shoulder guards: three curved lames
    pp = [Vector((0.134, 0.526)), Vector((0.184, 0.512)), Vector((0.230, 0.466)), Vector((0.258, 0.395)), Vector((0.274, 0.270))]; PP = [Vector((q.x, q.y)) for q in smooth_path([(p.x, p.y, 0) for p in pp], 0.004)]
    def arm(s_, t, off, R_=0.086):
        k = max(0.0, min(len(PP) - 1.001, t / 0.004)); i = int(k); c = PP[i].lerp(PP[i + 1], k - i); d = (PP[min(len(PP) - 1, i + 3)] - PP[max(0, i - 2)]).normalized(); n = Vector((-d.y, d.x)); n = n if n.y > 0 or n.x > 0 else -n; ph = s_ / R_; r = R_ + off; q = c + n * (r * math.cos(ph) - R_); return Vector((q.x, q.y, r * math.sin(ph)))
    an = lambda s_, t, o: -((arm(s_ + 0.002, t, o) - arm(s_ - 0.002, t, o)).cross(arm(s_, t - 0.002, o) - arm(s_, t + 0.002, o))).normalized(); lam = []
    und = G.board(soften([(-0.098, -0.250), (0.098, -0.250), (0.097, -0.12), (0.078, 0.0), (-0.078, 0.0), (-0.097, -0.10)], 0.012), 0.008, M.cl, bev=0.004, seg=3, step=0.012, dens=0.7); G.wrap(und, lambda v: arm(v.x, -v.y, v.z - 0.006)); G.mir(und)
    for i, (t0, t1, w0, w1) in enumerate(((0.004, 0.104, 0.084, 0.099), (0.089, 0.172, 0.098, 0.103), (0.158, 0.264, 0.101, 0.107))):
        h = [(0, -t1 - 0.003), (w1 * 0.55, -t1 - 0.001), (w1, -t1), (w0, -t0 - 0.004), (w0 - 0.010, -t0), (0, -t0 + 0.002)]; z0 = 0.0050 + 0.0006 * i; obs = lame(G, M, h, -t0, -t1, th=0.0046, z=z0, tilt=0.0135, crease=0.0, r=0.006, trim=0.0032, red=i == 2); G.wrap(obs, lambda v: arm(v.x, -v.y, v.z)); [G.mir(o) for o in obs]; top_ = lambda t, z0=z0, t0=t0, t1=t1: z0 + 0.0046 + 0.0135 * max(0, min(1, (t - t0) / (t1 - t0)))
        for s_ in (1, -1):
            for w, t in ((w1 - 0.0125, t1 - 0.0125), (w1 * 0.94 - 0.0125, t0 + 0.034)): A = frame(arm(s_ * w, t, top_(t)), an(s_ * w, t, 0)); put('rv', None, A); put('rv', None, MX @ A)
        for s_ in (0.064, 0.0, -0.064):
            for t in ((t1 - 0.004,) if i < 2 else (t1 - 0.036,)) + ((t0 + 0.034,) if i == 0 else ()):
                A = frame(arm(s_, t, top_(t) + 0.0006), an(s_, t, 0), up=arm(s_, t - 0.01, 0) - arm(s_, t + 0.01, 0)); put('cst2', lambda: [eye(G, M, 0, 0.0135, 0.0038), G.tube([(0, -0.0135, -0.012), (0, -0.0135, -0.0010), (0, 0, 0.0030), (0, 0.0135, 0.0016), (0, 0.0135, -0.005)], 0.00235, M.red, seg=7, bend=0.004)], A); put('cst2', None, MX @ A)
    for s in (1,): o = G.strip([(0.120, 0.535, 0.030), (0.150, 0.542, 0.018), (0.185, 0.532, 0.010)], 0.030, M.lea, nrm=(0.2, 1, 0), th=0.004); G.mir(o)
    return G


ease_ = lambda t: t * t * (3 - 2 * t)
mirrored = lambda half: half + [(-x, y) for x, y in reversed(half) if abs(x) > 1e-6]
def smooth2(P, ds=0.012): return [(q.x, q.y) for q in smooth_path([(x, y, 0) for x, y in P], ds)]


# ------------------------------------------------------------------ 紅蓮面頬「紅蓮兜」 — origin between the eyes
def hm_crimson():
    G = Gear('hm_crimson', seed=31); G.gain = 0.74; M = mats(); put = Set(G); K = 0.00062; X = lambda p: (p - 317) * K; Y = lambda p: (275 - p) * K; Z = lambda p: (955 - p) * K
    M.lens = hard('lens', (0.0055, 0.0058, 0.0065), rough=0.055, metal=0.45, wear=0.0, scratch=0.10, wearc=(0.05, 0.05, 0.05), wearm=0, grain=0, dirt=0.06, noisec=0.03, rvar=0.02); rub = rubber()
    a0, b0, y0, H_, zc = 0.1190, 0.1330, 0.022, 0.1320, -0.001
    q_ = lambda th, t: Vector((a0 * math.sin(th) * math.cos(t * PI / 2) ** 0.84, y0 + H_ * math.sin(t * PI / 2) ** 1.02, zc + b0 * math.cos(th) * math.cos(t * PI / 2) ** 0.84))
    def bowl(th, t, off=0.0):
        p = q_(th, t); t_ = min(t, 0.985); e = 0.01; n = (q_(th + e, t_) - q_(th - e, t_)).cross(q_(th, t_ + e) - q_(th, max(0, t_ - e))); n = n.normalized(); n = n if n.dot(p - Vector((0, 0.01, zc))) > 0 else -n; return p + n * off
    sh = G.grid(lambda i, j: tuple(bowl(TAU * i, j * 0.992)), 72, 22, M.cl2, sharp=180); inn = G.grid(lambda i, j: tuple(bowl(TAU * i, j * 0.985, -0.008)), 40, 10, M.mesh, sharp=180); inn['dens'] = 0.5; sh['dens'] = 1.1
    for o, k in ((sh, 1), (inn, -1)):
        if sum((b2t(p.center) - Vector((0, 0.03, zc))).dot(b2t(p.normal)) for p in o.data.polygons) * k < 0: o.data.flip_normals()
    T = G.tree(sh); C0 = Vector((0, 0.02, zc))
    fa = lambda c, a0_, a1_, n=40: ([(c, 0.02 + 0.3 * math.sin(RAD(lerp(a0_, a1_, i / n))), zc + 0.3 * math.cos(RAD(lerp(a0_, a1_, i / n)))) for i in range(n + 1)]); dfa = lambda p: (0, p[1] - 0.02, p[2] - zc); ew = lambda z, a0_, a1_, n=36: [(0.3 * math.cos(RAD(lerp(a0_, a1_, i / n))), 0.02 + 0.3 * math.sin(RAD(lerp(a0_, a1_, i / n))), z) for i in range(n + 1)]; dew = lambda p: (p[0], p[1] - 0.02, 0)
    # ---- cover: seams and bands over a padded shell
    G.strip(fa(0.0, 22, 168), 0.0320, M.web, T, dfa, ds=0.0105, curve=False, th=0.0034, edge=0.0006); G.strip(fa(0.0, 28, 160), 0.050, M.cl, T, dfa, ds=0.0105, curve=False, th=0.0014)
    for s in (1, -1):
        G.strip(fa(0.0385 * s, 24, 162), 0.0250, M.web2, T, dfa, ds=0.0105, curve=False, th=0.0022); G.strip(fa(0.0600 * s, 20, 162), 0.0042, M.rseam, T, dfa, ds=0.0105, curve=False, th=0.0016); G.strip(fa(0.0640 * s, 20, 162), 0.0060, M.cl, T, dfa, ds=0.0105, curve=False, th=0.0020)
    G.strip(ew(0.016, 6, 174), 0.0440, M.cl, T, dew, ds=0.0105, curve=False, th=0.0020); G.strip(ew(0.016, 6, 174), 0.0290, M.web, T, dew, ds=0.0105, curve=False, th=0.0042)
    for dz in (0.0232, -0.0232): G.strip(ew(0.016 + dz, 8, 172), 0.0036, M.rseam, T, dew, ds=0.0105, curve=False, th=0.0026)
    ring = lambda y, a0_, a1_, n=40: [(0.3 * math.sin(RAD(lerp(a0_, a1_, i / n))), y, zc + 0.3 * math.cos(RAD(lerp(a0_, a1_, i / n)))) for i in range(n + 1)]; dr_ = lambda p: (p[0], 0, p[2] - zc)
    G.strip(ring(0.0640, 52, 308), 0.0280, M.web, T, dr_, ds=0.0105, curve=False, th=0.0060, edge=0.0007); G.strip(ring(0.0345, 60, 300), 0.0230, M.cl, T, dr_, ds=0.0105, curve=False, th=0.0048, edge=0.001); G.strip(ring(0.0880, 62, 298), 0.0200, M.cl, T, dr_, ds=0.0105, curve=False, th=0.0024); G.strip(ring(0.0790, 62, 298), 0.0036, M.seam, T, dr_, ds=0.0105, curve=False, th=0.0032)
    for th in (118, 138, 158, 202, 222, 242): G.strip([(0.3 * math.sin(RAD(th)), y, zc + 0.3 * math.cos(RAD(th))) for y in (0.048, 0.064, 0.080)], 0.0110, M.web2, T, dr_, ds=0.008, th=0.0076)
    for s in (1, -1): q, n = G.on(T, (0.3 * s, 0.0660, 0.008), (s, 0, 0)); put('bk', lambda: [*slide(G, M.br, 0.0310, 0.0034, 0.0300, 0.0040), G.tube([(-0.001, 0, 0.0095), (0.0165, 0, 0.0085)], 0.0019, M.br, seg=8)], frame(q + n * 0.0046, n))
    q, n = G.on(T, (0, 0.066, -0.5), (0, 0, -1)); G.strip([(0, 0.10, -0.5), (0, 0.07, -0.5), (0, 0.04, -0.5), (0, 0.016, -0.5)], 0.0290, M.web, T, (0, 0, -1), ds=0.009, th=0.0086, edge=0.0007); put('dr', lambda: dring(G, M.br, 0.034, 0.0032), frame(Vector((0, 0.0740, q.z - 0.0085)), (0, 0.15, -1)))
    # ---- brow: steel peak, riveted leather ends, standing plate with the crest
    HS = Skin([(-0.03, 0.1235), (0.03, 0.1225), (0.09, 0.1130), (0.13, 0.095)], [(-0.03, 0.1390), (0.03, 0.1375), (0.09, 0.1260), (0.13, 0.108)], [(0, zc)], p=2.0); hs = lambda off: (lambda v: HS.at(v.x, v.y, v.z + off))
    pk = [(0, Y(232)), (0.060, Y(236)), (0.118, Y(250)), (0.156, Y(262)), (0.160, Y(246)), (0.148, Y(214)), (0.110, Y(196)), (0, Y(190))]; P = pk + [(-x, y) for x, y in reversed(pk) if x > 0]; br = plate(G, P, M.gm, th=0.0046, z=0, trim=M.rim, tw=0.0026, r=0.004, bev=0.0015, step=0.0105, tin=0.0006, dome=lambda x, y: 0.0055 * max(0, (Y(200) - y) / (Y(200) - Y(240))) ** 1.3 * max(0.35, 1 - abs(x) / 0.25)); G.wrap(br, hs(0.0055))
    for s in (1, -1):
        e = [(0.044, Y(170)), (0.104, Y(150)), (0.126, Y(158)), (0.136, Y(184)), (0.120, Y(212)), (0.044, Y(206))]; e = e if s > 0 else mirx(e); o = G.board(soften(e, 0.005), 0.0044, M.lea, bev=0.0015, step=0.0105); G.wrap(o, hs(0.0085)); t = G.tree(o); G.strip([HS.at(x, y, 0.03) for x, y in inset(soften(e, 0.005), 0.0030)], 0.0032, M.seam, t, ds=0.010, curve=False, th=0.0007); put('rv', lambda: rivet(G, M.br, 0.0042, 0.0026), frame(HS.at(s * 0.122, Y(183), 0.0128), HS.nor(s * 0.122, Y(183))))
    cp = [(1.22 * x, 1.22 * y) for x, y in ((-0.0510, -0.0375), (-0.040, -0.0420), (0.040, -0.0420), (0.0510, -0.0375), (0.0515, 0.0080), (0.0320, 0.0395), (-0.0320, 0.0395), (-0.0515, 0.0080))]; pls = plate(G, cp, M.gm, th=0.0056, z=0, trim=M.rim, tw=0.0022, r=0.0025, bev=0.0017, step=0.010, tin=0.0006, caps='all', dome=lambda x, y: -3.6 * x * x + 0.004 * max(0, 1 - abs(x) / 0.04)); A = frame((0, 0.0835, 0.1215), (0, math.sin(RAD(28)), math.cos(RAD(28)))); [G.move(o, A) for o in pls]
    L = lotus3(G, M.br, 0.0390, 0.0022); [G.move(o, A @ Matrix.Translation((0, -0.0195, 0.0084))) for o in L]
    for x, y in ((0.0540, 0.0040), (-0.0540, 0.0040), (0.0490, -0.0350), (-0.0490, -0.0350)): put('rv', None, A @ Matrix.Translation((x, y, 0.0056 - 3.6 * x * x)) @ Euler((0, 7.0 * x, 0)).to_matrix().to_4x4() @ Matrix.Scale(0.82, 4))
    # ---- face: section narrows to the chin
    F = Skin([(-0.20, 0.036), (-0.165, 0.050), (-0.13, 0.066), (-0.10, 0.082), (-0.05, 0.099), (0.0, 0.106), (0.04, 0.109)], [(-0.20, 0.090), (-0.165, 0.106), (-0.13, 0.121), (-0.10, 0.131), (-0.05, 0.1385), (0.0, 0.136), (0.04, 0.132)], [(-0.2, 0.0), (0, 0.0)], p=2.0); fs = lambda off=0.0: (lambda v: F.at(v.x, v.y, v.z + off))
    hd = G.board(soften([(-0.215, 0.035), (-0.215, -0.030), (-0.170, -0.085), (-0.085, -0.165), (0.085, -0.165), (0.170, -0.085), (0.215, -0.030), (0.215, 0.035)], 0.012), 0.005, M.cl, bev=0.0015, step=0.0125, dens=0.7); G.wrap(hd, fs(-0.0055))
    go = [(0, Y(240)), (0.055, Y(238)), (0.083, Y(240)), (0.1010, Y(262)), (0.0985, Y(296)), (0.0720, Y(325)), (0.046, Y(330)), (0.026, Y(318)), (0.011, Y(302)), (0, Y(299))]; gp = soften(go + [(-x, y) for x, y in reversed(go) if x > 0], 0.010, 5); gd = lambda x, y: 0.0115 * max(0.0, 1 - (x / 0.110) ** 2) ** 0.7
    bk_ = G.board(inset(gp, -0.0085), 0.0100, rub, bev=0.003, seg=3, step=0.0105, dome=gd, dens=0.8); G.wrap(bk_, fs(-0.002)); ln = G.board(inset(gp, 0.0015), 0.0030, M.lens, bev=0.0010, step=0.009, dome=gd); G.wrap(ln, fs(0.0075)); G.tube([F.at(x, y, 0.0105 + gd(x, y)) for x, y in even2(gp + [gp[0]], 0.007)][:-1], 0.0036, M.pl, seg=9, closed=True); G.tube([F.at(x, y, 0.0070 + gd(x, y)) for x, y in even2(inset(gp, -0.006) + [inset(gp, -0.006)[0]], 0.009)][:-1], 0.0034, rub, seg=7, closed=True)
    # ---- half mask of steel
    nd = lambda x, y: curve([(Y(490), 0.0055), (Y(440), 0.0060), (Y(385), 0.0115), (Y(350), 0.0185), (Y(322), 0.0140), (Y(304), 0.0085)], y) * max(0.0, 1 - abs(x) / 0.034) + 0.0035 * max(0.0, 1 - abs(x) / 0.10)
    mk = [(0, Y(305)), (0.0080, Y(308)), (0.0240, Y(325)), (0.0470, Y(337)), (0.0730, Y(332)), (0.0960, Y(312)), (0.1080, Y(330)), (0.1040, Y(400)), (0.0900, Y(455)), (0.0580, Y(478)), (0.0250, Y(486)), (0, Y(487))]; sl = []
    for s in (1, -1):
        for y, x1 in ((408, 0.0335), (425, 0.0325), (443, 0.0310)): sl.append([(s * 0.0080, Y(y + 4) - 0.0020), (s * x1, Y(y) - 0.0020), (s * (x1 + 0.0012), Y(y)), (s * x1, Y(y) + 0.0020), (s * 0.0080, Y(y + 4) + 0.0020)][::s])
        sl.append([(s * 0.0065, Y(383)), (s * 0.0190, Y(374) - 0.0008), (s * 0.0200, Y(374) + 0.0016), (s * 0.0075, Y(383) + 0.0036)][::s])
    for o in plate(G, mk + [(-x, y) for x, y in reversed(mk) if x > 0], M.gm, th=0.0050, z=0.0005, r=0.005, bev=0.0016, holes=sl, dome=nd, step=0.0075):
        bevel(o); o.data.materials.append(M.pl)
        for f in o.data.polygons:
            c_ = b2t(f.center); f.material_index = int(abs(c_.x) < 0.037 and Y(452) < c_.y < Y(366) and abs(b2t(f.normal).z) < 0.85 and (abs(c_.x) > 0.005))
        G.wrap(o, fs()); o['dens'] = 1.35; o['sharp'] = 24; mark_sharp(o.data, 24)
    bk2 = G.board([(-0.046, Y(460)), (0.046, Y(460)), (0.046, Y(364)), (-0.046, Y(364))], 0.0012, M.pl, bev=0, z=-0.0026, dome=nd, step=0.0075, dens=0.5); G.wrap(bk2, fs())
    up = [(0, Y(307)), (0.0080, Y(310)), (0.0240, Y(327)), (0.0470, Y(339)), (0.0730, Y(334)), (0.0950, Y(315)), (0.1060, Y(331)), (0.1000, Y(352)), (0.0720, Y(357)), (0.0430, Y(359)), (0.0220, Y(376)), (0, Y(360))]
    for o in plate(G, up + [(-x, y) for x, y in reversed(up) if x > 0], M.gm, th=0.0034, z=0.0050, r=0.003, bev=0.0016, dome=nd, step=0.0075): G.wrap(o, fs()); o['dens'] = 1.3; o['sharp'] = 24; mark_sharp(o.data, 24)
    lw = [(0.0440, Y(385)), (0.0640, Y(372)), (0.0880, Y(375)), (0.0940, Y(392)), (0.0780, Y(400)), (0.0690, Y(412)), (0.0640, Y(446)), (0.0560, Y(466)), (0.0480, Y(470)), (0.0520, Y(440))]
    for o in plate(G, lw, M.gm, th=0.0030, z=0.0050, r=0.004, bev=0.0014, dome=nd, step=0.0075): G.wrap(o, fs()); G.mir(o)
    for s in (1, -1): put('dot', lambda: [G.lathe([(0.0034, 0), (0.0030, 0.0008), (0.0022, 0.0006), (0, 0.0002)], (0, 0, 0), 'z', M.pl, seg=14, cap=False)], frame(F.at(s * 0.0215, Y(346), 0.0084 + nd(0.0215, Y(346))), F.nor(s * 0.0215, Y(346)) + Vector((s * 0.5, 0, 0))))
    # ---- cheeks: leather-faced plates, hinge above, crimson lace
    ck = [(0.1040, Y(318)), (0.1300, Y(292)), (0.1480, Y(294)), (0.1540, Y(312)), (0.1430, Y(338)), (0.1290, Y(352)), (0.1260, Y(372)), (0.1400, Y(382)), (0.1440, Y(425)), (0.1180, Y(462)), (0.0880, Y(470)), (0.0790, Y(458)), (0.0840, Y(420)), (0.0960, Y(405)), (0.1100, Y(398)), (0.1130, Y(372)), (0.1060, Y(350))]
    for o in plate(G, ck, M.lam, th=0.0032, z=0.0056, trim=M.rim, tw=0.0020, r=0.004, bev=0.0014, step=0.0085, tin=0.0006): G.wrap(o, fs()); G.mir(o)
    for x, y in ((0.1420, 303), (0.1160, 338), (0.1210, 380)): A = frame(F.at(x, Y(y), 0.0086), F.nor(x, Y(y))); put('rv', None, A @ Matrix.Scale(0.85, 4)); put('rv', None, MX @ A @ Matrix.Scale(0.85, 4))
    fl = lambda P, r=0.0021: [G.mir(o) for o in [G.tube([F.at(x, Y(y), o_ - 0.0044) for x, y, o_ in P], r, M.red, seg=7, bend=0.003)]]
    fl([(0.1220, 334, 0.008), (0.1220, 334, 0.0155), (0.1370, 326, 0.0155), (0.1370, 326, 0.008)]); fl([(0.1010, 408, 0.008), (0.1010, 408, 0.0155), (0.1180, 436, 0.0160), (0.1180, 436, 0.008)]); fl([(0.1180, 408, 0.008), (0.1180, 408, 0.0172), (0.1010, 436, 0.0172), (0.1010, 436, 0.008)])
    jb = [(0.0760, Y(462)), (0.0360, Y(486)), (0.0250, Y(498)), (0.0255, Y(514)), (0.0350, Y(520)), (0.0450, Y(516)), (0.0820, Y(490))]
    for o in plate(G, jb, M.gm, th=0.0042, z=0.0075, trim=M.rim, tw=0.0018, r=0.005, bev=0.0014, step=0.0085, tin=0.0006): G.wrap(o, fs()); G.mir(o)
    for x, y in ((0.0340, 505), (0.0700, 482)): A = frame(F.at(x, Y(y), 0.0116), F.nor(x, Y(y))); put('rv', None, A @ Matrix.Scale(0.9, 4)); put('rv', None, MX @ A @ Matrix.Scale(0.9, 4))
    # ---- chin: laced leather tongue, strap under the jaw with two buckles on each side
    ch = [(0, Y(534)), (0.0220, Y(532)), (0.0265, Y(512)), (0.0265, Y(494)), (0.0190, Y(480)), (0, Y(477))]; P = soften(ch + [(-x, y) for x, y in reversed(ch) if x > 0], 0.005); o = G.board(P, 0.0060, M.lea, bev=0.0024, seg=3, step=0.0085, dome=lambda x, y: 0.005 * max(0, 1 - (x / 0.03) ** 2)); G.wrap(o, fs(0.0075)); t = G.tree(o); e = [F.at(x, y, 0.04) for x, y in inset(P, 0.0036)]; G.strip(e + [e[0]], 0.0030, M.rseam, t, ds=0.008, curve=False, th=0.0008)
    for dy in (0.0018, -0.0018): G.tube([F.at(-0.0190, Y(506), 0.012), F.at(-0.0190, Y(506), 0.0185), F.at(0.0, Y(506) + dy, 0.0210), F.at(0.0190, Y(506), 0.0185), F.at(0.0190, Y(506), 0.012)], 0.0021, M.red, seg=7, bend=0.004)
    cu = G.soft((0, Y(556), 0.092), (0.060, 0.038, 0.044), M.cl2, r=0.013, res=0.0072, hold=(), slack=0.06, press=0.0006, fold=0.0020, dens=1.1, shape=lambda x, y, z, p: Vector((p.x * (1 - 0.14 * max(0, -y)), p.y, p.z - 0.010 * x * x))); tc = G.tree(cu)
    for s in (1, -1):
        for a, b in ((0.0, 0.012), (0.012, 0.024), (0.024, 0.036)): yy = Y(534) - a; q, n = G.on(tc, (s * 0.0235, yy - 0.006, 0.3), D); put('cs', lambda: [G.tube([(0, -0.0060, -0.003), (0, -0.0060, 0.0016), (0, 0.0060, 0.0016), (0, 0.0060, -0.003)], 0.0020, M.red, seg=7, bend=0.0025)], frame(q, n))
    js = [(0.1060, Y(322), -0.092), (0.1120, Y(350), -0.062), (0.1120, Y(372), -0.036), (0.1100, Y(402), -0.010), (0.1060, Y(434), 0.022), (0.0930, Y(478), 0.050), (0.0690, Y(518), 0.077), (0.0410, Y(546), 0.096), (0.0220, Y(556), 0.102)]; jn = lambda t: Vector((1.0 - 0.5 * t, -0.22 - 0.35 * t, 0.30 + 0.5 * t)); o = G.strip(js, 0.0250, M.web, nrm=jn, th=0.0034, edge=0.0010); G.mir(o); Q = smooth_path(js, 0.004)
    for t in (0.52, 0.74): i = round(t * (len(Q) - 1)); n = jn(t).normalized(); A = frame(Q[i] + n * 0.0036, n, up=Q[i + 1] - Q[i - 1]) @ R90; put('bk', None, A @ Matrix.Scale(0.74, 4)); put('bk', None, MX @ A @ Matrix.Scale(0.74, 4))
    # ---- throat guard under the chin: cloth and two lames hung from it by lace
    TG = Skin([(-0.262, 0.103), (-0.225, 0.092), (-0.170, 0.078)], [(-0.262, 0.120), (-0.225, 0.108), (-0.170, 0.096)], [(0, 0.002)], p=2.0); tg = lambda off=0.0: (lambda v: TG.at(v.x, v.y, v.z + off)); o = G.board(soften(mirrored([(0, -0.262), (0.070, -0.254), (0.122, -0.222), (0.120, -0.180), (0.060, -0.172), (0, -0.172)]), 0.008), 0.0060, M.cl, bev=0.0024, seg=3, step=0.0105, dens=0.8); G.wrap(o, tg(-0.004))
    for i, (ya, yb, w0, w1) in enumerate(((-0.180, -0.220, 0.104, 0.112), (-0.212, -0.252, 0.108, 0.096))):
        h = [(0, yb - 0.004), (w1 * 0.55, yb - 0.002), (w1, yb + 0.006), (w0, ya), (0, ya)]; zz = 0.0035; o = lame(G, M, h, ya, yb, th=0.0036, z=zz, tilt=0.0075, crease=0.003, cw=0.06, r=0.003, red=True); G.wrap(o, tg())
        for x in (-0.080, -0.048, -0.016, 0.016, 0.048, 0.080): yy = ya + 0.007 if i else ya - 0.008; put('tl', lambda: lace(G, M, 0.0150, 0.0019), frame(TG.at(x, yy, 0.0125 if i else 0.0090), TG.nor(x, yy)))
    # ---- ear flaps
    FS = Skin([(-0.06, 0.1180), (0.03, 0.1215), (0.07, 0.1200)], [(-0.06, 0.134), (0.03, 0.1365), (0.07, 0.134)], [(0, zc)], p=2.0); tab = {}
    def uz(y, z):
        k = round(y * 500)
        if k not in tab: pts, run = FS.sec(k / 500); tab[k] = [(p[1], r_) for p, r_ in zip(pts, run)]
        L_ = tab[k]
        for (z0, r0), (z1, r1) in zip(L_, L_[1:]):
            if z1 <= z <= z0: return lerp(r0, r1, (z0 - z) / max(1e-9, z0 - z1))
        return L_[-1][1]
    ef = [(-Z(852), Y(216)), (-Z(985), Y(216)), (-Z(985), Y(318)), (-Z(946), Y(341)), (-Z(905), Y(334)), (-Z(868), Y(282))]; P = soften(ef[::-1], 0.006); o = G.board(P, 0.0070, M.cl2, bev=0.0024, seg=3, step=0.0105); side = lambda off: (lambda v: FS.at(uz(v.y, -v.x), v.y, v.z + off)); G.wrap(o, side(0.0045)); G.mir(o); t = G.tree(o); i_ = inset(P, 0.0048); e = G.strip([FS.at(uz(y, -x), y, 0.04) for x, y in i_ + [i_[0]]], 0.0034, M.seam, t, ds=0.0095, curve=False, th=0.0008); G.mir(e)
    for px, py in ((873, 268), (915, 325), (930, 329), (945, 330)): A = frame(FS.at(uz(Y(py), Z(px)), Y(py), 0.0117), FS.nor(uz(Y(py), Z(px)), Y(py))); k = 0.9 if px == 873 else 0.55; put('rv', None, A @ Matrix.Scale(k, 4)); put('rv', None, MX @ A @ Matrix.Scale(k, 4))
    # ---- neck guard: four broad lames, each hung from the one above by paired crimson laces
    def neck(a, v, off=0.0): r = 1.0 + 0.62 * v; rb = 1.0 + 1.05 * v; return Vector(((a0 + 0.0060) * math.sin(a) * r, 0.0330 - v, zc - (b0 + 0.0050) * math.cos(a) * rb)) + Vector((math.sin(a), 0.22, -math.cos(a))).normalized() * off
    nn = lambda a: Vector((math.sin(a), 0.14, -math.cos(a))).normalized(); RN = 0.130
    for i, (v0, v1, am, am2) in enumerate(((0.000, 0.0490, 76, 79), (0.0380, 0.0960, 80, 83), (0.0850, 0.1410, 76, 79), (0.1250, 0.1920, 72, 76))):
        A0, A1 = RAD(am) * RN, RAD(am2) * RN; h = [(0, -v1 - 0.0020), (A1 * 0.5, -v1 - 0.0010), (A1, -v1 + 0.0015), (A1 + 0.001, -v1 + 0.0080), (A0, -v0), (0, -v0)]; f = lambda v, v0=v0, v1=v1: neck(v.x / RN, -v.y, v.z + 0.0030 + 0.0125 * max(0, (-v.y - v0) / (v1 - v0)))
        for o in plate(G, h + [(-x, y) for x, y in reversed(h) if x > 0], M.uru if RED_FACES and i == 3 else M.lam, th=0.0042, z=0, trim=M.rim, r=0.003, bev=0.0013, step=0.0115, tin=0.0006): G.wrap(o, f)
        vm = lerp(v0, v1, 0.52); off = 0.0030 + 0.0125 * 0.52 + 0.0042
        for a in ((-66, -41, -14, 14, 41, 66) if i < 3 else (-50, -17, 17, 50)): put('pair', lambda: [eye(G, M, x, y + k, 0.0031) for x in (-0.0046, 0.0046) for y in (-0.0068, 0.0068) for k in (-0.0062, 0.0062)] + [G.tube([(x, y - 0.0062, -0.003), (x, y - 0.0062, 0.0016), (x, y, 0.0030), (x, y + 0.0062, 0.0016), (x, y + 0.0062, -0.003)], 0.0021, M.red, seg=7, bend=0.0028) for x in (-0.0046, 0.0046) for y in (-0.0068, 0.0068)], frame(neck(RAD(a), vm, off), nn(RAD(a))) @ Euler((0, 0, 0.06 * (1 if a > 0 else -1))).to_matrix().to_4x4())
        for s in (1, -1): put('rv', None, frame(neck(s * (RAD(am) - 0.055), v0 + 0.022, off - 0.002), nn(s * (RAD(am) - 0.055))) @ Matrix.Scale(0.62, 4))
    cur = G.board(soften([(-RAD(90) * RN, -0.130), (-RAD(66) * RN, -0.206), (RAD(66) * RN, -0.206), (RAD(90) * RN, -0.130), (RAD(95) * RN, -0.005), (-RAD(95) * RN, -0.005)], 0.014), 0.0065, M.cl, bev=0.0028, seg=3, step=0.0125, dens=0.7); G.wrap(cur, lambda v: neck(v.x / RN, -v.y, v.z - 0.0060)); t = G.tree(cur); G.strip([neck(RAD(a), 0.2010, 0.03) for a in range(-64, 65, 8)], 0.0036, M.seam, t, ds=0.0115, th=0.0008); [G.strip([neck(s * RAD(a), v, 0.03) for a, v in ((90.8, 0.074), (89, 0.110), (86.5, 0.134), (77, 0.172), (66, 0.202))], 0.0130, M.web, t, ds=0.0105, th=0.0032, edge=0.0008) for s in (1, -1)]
    for th, t_, s in ((0.0, 0.30, (0.060, 0.046, 0.018)), (PI, 0.30, (0.066, 0.050, 0.018)), (PI / 2, 0.28, (0.060, 0.048, 0.018)), (-PI / 2, 0.28, (0.060, 0.048, 0.018)), (0.3, 0.97, (0.075, 0.060, 0.016))):
        p = bowl(th, t_, -0.017); q = G.soft((0, 0, 0), s, M.mesh, r=0.008, res=0.011, hold=(), slack=0.02, press=0.0005, it=50, dens=0.5, fold=0.0); G.move(q, frame(p, Vector((0, 0.045, zc)) - p, up=(0, 1, 0) if t_ < 0.9 else (0, 0, 1)))
    return G


def even2(P, ds): return [(q.x, q.y) for q in even([(x, y, 0) for x, y in P], ds)]


# ------------------------------------------------------------------ 紅蓮装甲リグ「紅蓮帯」
def rig_crimson():
    G = Gear('rig_crimson', seed=41); G.gain = 0.74; M = mats(); put = Set(G); K = 0.00088; X = lambda p: (p - 330) * K; Y = lambda p: 0.010 + (600 - p) * K; Z = lambda p: (974 - p) * K
    B = Skin([(0, 0.166), (0.14, 0.160)], [(0, 0.124), (0.14, 0.119)], p=2.15); S = Skin([(0.10, 0.160), (0.26, 0.170), (0.38, 0.165), (0.45, 0.14)], [(0.10, 0.112), (0.26, 0.124), (0.38, 0.120), (0.45, 0.10)], p=2.3)
    bs = lambda off=0.0, c=0.0: (lambda v: B.at(v.x + c, v.y, v.z + off)); ss = lambda off=0.0, back=False: (lambda v: S.at(S.back(v.x, v.y) if back else v.x, v.y, v.z + off)); at = lambda SK, u, y, o, up=(0, 1, 0): frame(SK.at(u, y, o), SK.nor(u, y), up); cord = cloth('cordk', (0.018, 0.0175, 0.017), 'lace', fade=0.5, crease=0, bump=0.0006); zp = cloth('zipk', (0.017, 0.0165, 0.0165), 'zip', fade=0.2, crease=0, bump=0.0011, p=0.0040)
    rv = lambda: rivet(G, M.br, 0.0042, 0.0026); kn = lambda: knot(G, M, 0.0185)
    # ---- the belt: padded ring, webbing, plates in front and on the flanks
    HB = B.half(0.06); y0, y1 = Y(600), Y(474)
    for s, c in ((1, 0.0), (1, HB)):
        b = G.board(soften([(-HB / 2, y0), (HB / 2, y0), (HB / 2, y1), (-HB / 2, y1)], 0.001, 1), 0.0125, M.cl, bev=0.004, seg=3, step=0.0125, dens=0.8); G.wrap(b, bs(0.0, c)); inb = G.board([(-HB / 2, y0 + 0.006), (HB / 2, y0 + 0.006), (HB / 2, y1 - 0.006), (-HB / 2, y1 - 0.006)], 0.005, M.mesh, bev=0.001, step=0.02, dens=0.5); G.wrap(inb, bs(-0.004, c))
    for y in (y0 + 0.006, y1 - 0.006): G.strip([B.at(2 * HB * i / 64, y, 0.0125) for i in range(65)], 0.0125, M.bind, nrm=lambda t, y=y: B.nor(2 * HB * t, y), th=0.0024, curve=False)
    G.strip([B.at(2 * HB * i / 64, (y0 + y1) / 2, 0.0125) for i in range(65)], 0.046, M.web2, nrm=lambda t: B.nor(2 * HB * t, 0.06), th=0.0030, curve=False)
    cp = [(-0.051, Y(592)), (0.051, Y(592)), (0.051, Y(513)), (-0.051, Y(513))]; cp = [(-0.044, Y(593)), (0.044, Y(593)), (0.0525, Y(583)), (0.0525, Y(522)), (0.044, Y(512)), (-0.044, Y(512)), (-0.0525, Y(522)), (-0.0525, Y(583))]
    for o in plate(G, cp, M.lam, th=0.0062, z=0.0185, trim=M.rim, caps='all', r=0.002, bev=0.0017, tin=0.0004, step=0.012): G.wrap(o, bs())
    for x, y in ((0.0425, 527), (0.0425, 578), (-0.0425, 527), (-0.0425, 578)): put('rv', rv, at(B, x, Y(y), 0.0247))
    L = lotus3(G, M.br, 0.0330, 0.0020); [G.move(o, at(B, 0, Y(567), 0.0247)) for o in L]
    def flank(c, w=0.074, n=3, ya=500, yb=596, red=False):
        h = (yb - ya) / n
        for i in range(n):
            a, b = ya + h * i - (5 if i else 0), ya + h * (i + 1) + 1; P = [(-w / 2, Y(b)), (w / 2, Y(b)), (w / 2, Y(a)), (-w / 2, Y(a))]; G.wrap(lame(G, M, P, Y(a), Y(b), th=0.0040, z=0.0150, tilt=0.0075, crease=0, trim=0.0022, r=0.002, sym=False, red=red), bs(0.0, c))
            for s in (1, -1): put('kn', kn, at(B, c + s * (w / 2 + 0.0005), Y(a + h * 0.50), 0.0215))
    for c in (0.1185, -0.1185): flank(c, w=0.104, red=True)
    for c in (HB - 0.1130, HB + 0.1130): flank(c, w=0.088, red=True)
    for s in (1, -1):
        flank(s * (HB / 2 + 0.002), w=0.086, red=True)                # the lacquer goes round the hips as a band
        for u in (): put('kp', lambda: [G.board(soften([(-0.0120, -0.022), (0.0120, -0.022), (0.0120, 0.022), (-0.0120, 0.022)], 0.002), 0.0050, M.web2, bev=0.0015, step=0)], at(B, s * u, (y0 + y1) / 2, 0.0150))
        for y in (522, 582): put('rv', None, at(B, HB + s * 0.058, Y(y), 0.0128))
    for u in range(-1, 2): put('kp2', lambda: [G.board([(-0.0015, -0.022), (0.0015, -0.022), (0.0015, 0.022), (-0.0015, 0.022)], 0.0016, M.thr, bev=0.0004, seg=1, step=0)], at(B, HB + u * 0.034, (y0 + y1) / 2, 0.0152))
    # ---- chest panel
    h = [(0, Y(446)), (0.190, Y(446)), (0.196, Y(300)), (0.158, Y(262)), (0.136, Y(214)), (0.118, Y(180)), (0.098, Y(162)), (0, Y(160))]; P = soften(h + [(-x, y) for x, y in reversed(h) if x > 0], 0.010); b = G.board(P, 0.0115, M.cl, bev=0.004, seg=3, step=0.0125, dens=0.9); G.wrap(b, ss()); T = G.tree(b); e = [S.at(x, y, 0.03) for x, y in inset(P, 0.0045)]; G.strip(e + [e[0]], 0.0115, M.bind, T, ds=0.0115, curve=False, th=0.0024)
    for (a, b_, w0, w1, z) in ((222, 262, 0.104, 0.101, 0.0120), (194, 240, 0.098, 0.1095, 0.0150), (170, 214, 0.062, 0.0735, 0.0180)):
        hh = [(0, Y(b_ + 2)), (w1 * 0.6, Y(b_)), (w1, Y(b_ - 4)), (w0, Y(a)), (0, Y(a))]; G.wrap(lame(G, M, hh, Y(a), Y(b_), th=0.0042, z=z, tilt=0.0090, crease=0.005, cw=0.12, trim=0.0024, r=0.003), ss())
    L = lotus3(G, M.br, 0.0330, 0.0020, step=0.01); [G.move(o, Matrix.Translation((0, Y(207), 0))) for o in L]; G.wrap(L, lambda v: S.at(v.x, v.y, v.z + 0.0221 + 0.0090 * (Y(170) - v.y) / (Y(170) - Y(214)) + 0.005 * max(0, 1 - abs(v.x) / 0.12)))
    for s in (1, -1):
        for y, o in ((183, 0.0250), (211, 0.0300), (236, 0.0265), (256, 0.0235)): put('kn', None, at(S, s * 0.0690, Y(y), o))
    # ---- four magazine pouches: plated lid, cloth tongue, brass buckle
    def mag(w=0.0835, h=0.178, d=0.044):
        s = G.soft((0, 0, d / 2), (w, h, d), M.cl2, r=0.0125, res=0.0080, rxy=(0.010, 0.016), slack=0.06, press=0.0008, fold=0.0034, ff=17, dens=1.05); t = G.tree(s); out = [s]; yl = lambda p: h / 2 - (p - 256) * K; bend = lambda x, y: -3.4 * x * x
        for x in (-w * 0.43, w * 0.43): out.append(G.strip([(x, y, 0.2) for y in (-h * 0.44, 0, h * 0.3)], 0.0034, M.seam, t, D, ds=0.011, th=0.0008))
        lid = G.loft([[(x * (w * 0.5 + 0.0015), yy + dy, zz + dz) for x, dy, dz in ((-1, 0, 0), (-0.95, oy, oz), (0.95, oy, oz), (1, 0, 0), (0.95, -0.0015 * (oz != 0), -0.001), (-0.95, -0.0015 * (oz != 0), -0.001))] for yy, zz, oy, oz in ((h / 2 - 0.010, 0.0, 0.004, 0), (h / 2 + 0.003, 0.003, 0.0045, 0), (h / 2 + 0.0015, d * 0.5, 0.0045, 0.001), (h / 2 - 0.0035, d * 0.82, 0.0038, 0.0025), (h / 2 - 0.0100, d * 0.97, 0.0025, 0.0040), (h / 2 - 0.020, d + 0.0045, 0.0008, 0.0045), (yl(352), d + 0.0050, 0, 0.0040))], M.cl2, sharp=40); out.append(lid)
        tg = [(0, yl(382)), (0.0200, yl(380)), (0.0330, yl(366)), (0.0370, yl(340)), (0, yl(340))]; o = G.board(soften(tg + [(-x, y) for x, y in reversed(tg) if x > 0], 0.003), 0.0050, M.cl2, bev=0.0018, step=0.012, z=d + 0.0042, dome=bend); out.append(o)
        for i, (a, b_) in enumerate(((262, 295), (289, 322), (316, 358))):
            hh = [(0, yl(b_)), (w * 0.34, yl(b_)), (w * 0.475, yl(b_ - (14 if i == 2 else 1))), (w * 0.475, yl(a)), (0, yl(a))]; L_ = lame(G, M, hh, yl(a), yl(b_), th=0.0040, z=d + 0.0085, tilt=0.0070, crease=0, trim=0.0022, r=0.0026); [setattr(v, 'co', t2b(Vector((b2t(v.co).x, b2t(v.co).y, b2t(v.co).z + bend(b2t(v.co).x, 0))))) for q in L_ for v in q.data.vertices]; out += L_
        st = G.strip([(0, yl(345), d + 0.0115), (0, yl(372), d + 0.0120), (0, yl(392), d + 0.0110), (0, yl(415), d + 0.0035), (0, yl(446), d + 0.0035)], 0.0215, M.web, nrm=D, th=0.0026); out.append(st); bb = sr(G, M.br, 0.0190); [G.move(o, Matrix.Translation((0, yl(392), d + 0.0125)) @ R90) for o in bb]; out += bb
        for i, y in enumerate((283, 307, 333)):
            for s_ in (1, -1): k = lace(G, M, 0.0165, 0.0017); [G.move(o, Matrix.Translation((s_ * w * 0.395, yl(y), d + 0.0185 - 3.4 * (w * 0.395) ** 2)) @ Euler((0, s_ * 0.24, s_ * 0.12)).to_matrix().to_4x4()) for o in k]; out += k
        out.append(G.strip([(-w * 0.36, h / 2 + 0.0085, d * 0.5), (0, h / 2 + 0.0088, d * 0.5), (w * 0.36, h / 2 + 0.0085, d * 0.5)], 0.0034, M.rseam, nrm=(0, 1, 0), th=0.0008)); return out
    mp = lambda u: frame(S.at(u, Y(357), 0.0120), S.nor(u, Y(357)) * 0.6 + Vector((0, 0, 0.4)))
    for px in (192, 286, 380, 473): put('mag', mag, mp(X(px) * 1.02 - 0.002))
    # ---- side bags
    def bag(w=0.130, h=0.146, d=0.070):
        s = G.soft((0, 0, d / 2), (w, h, d), M.cl2, r=0.017, res=0.0092, rxy=(0.018, 0.018), slack=0.07, press=0.0010, fold=0.0040, ff=14, dens=0.95); t = G.tree(s); out = [s]; out.append(G.strip([(x, y, 0.2) for x, y in rrect(w * 0.90, h * 0.90, 0.016, 5)] , 0.0070, M.bind, t, D, ds=0.0105, curve=False, th=0.0016))
        for y in (-0.060, -0.0365, -0.013): out.append(molle(G, t, M.mol, -w * 0.42, w * 0.42, y, w=0.0190, pitch=0.027))
        ld = soften([(-w * 0.44, 0.004), (w * 0.44, 0.004), (w * 0.46, 0.014), (w * 0.455, h * 0.47), (-w * 0.455, h * 0.47), (-w * 0.46, 0.014)], 0.006); o = G.board(ld, 0.0036, M.lid, bev=0.0015, step=0.0100); G.drape(o, t, lift=0.0022); out.append(o); t = G.tree(s, o); e = inset(ld, 0.0042); out.append(G.strip([(x, y, 0.2) for x, y in e + [e[0]]], 0.0034, M.seam, t, D, ds=0.010, curve=False, th=0.0008))
        f = [(0, -0.0060), (0.0290, -0.0060), (0.0350, 0.0010), (0.0370, 0.060), (0, 0.064)]; o = G.board(soften(f + [(-x, y) for x, y in reversed(f) if x > 0], 0.004), 0.0055, M.lea, bev=0.002, step=0.0115); G.drape(o, t, lift=0.0026); out.append(o); tf = G.tree(o, s); P_ = inset(soften(f + [(-x, y) for x, y in reversed(f) if x > 0], 0.004), 0.0035); out.append(G.strip([(x, y, 0.2) for x, y in P_ + [P_[0]]], 0.0030, M.seam, tf, D, ds=0.010, curve=False, th=0.0007))
        st = G.strip([(0, 0.016, 0.2), (0, -0.010, 0.2), (0, -0.040, 0.2), (0, -0.066, 0.2)], 0.0205, M.web, tf, D, ds=0.009, taut=6, lift=0.0035, th=0.0024); out.append(st); q, n = G.on(G.tree(st), (0, -0.015, 0), D); bb = sr(G, M.br, 0.0190); [G.move(o, frame(q, D) @ R90) for o in bb]; out += bb; q, n = G.on(tf, (0, 0.040, 0), D); r_ = rivet(G, M.br, 0.0052, 0.0028); [G.move(o, frame(q, n)) for o in r_]; out += r_
        zt = [(-w * 0.55, -0.048, d * 0.60), (-w * 0.55, 0.0, d * 0.60), (-w * 0.55, 0.045, d * 0.60), (-w * 0.40, 0.09, d * 0.60), (0, 0.10, d * 0.60), (w * 0.40, 0.09, d * 0.60), (w * 0.55, 0.045, d * 0.60), (w * 0.55, -0.02, d * 0.60)]; out.append(G.strip(zt, 0.0200, zp, t, lambda p: (p[0], p[1], 0), ds=0.0095, lift=0.0012))
        for k, dy in ((0, 0.0), (1, -0.008)): q, n = G.on(t, (-w, 0.036 + dy, d * (0.58 + 0.06 * k)), (-1, 0, 0)); c = cords(G, M.br, M.red, 0.062); [G.move(o, frame(q + n * 0.0026, n, up=(0, 1, 0.12 * (1 - 2 * k)))) for o in c]; out += c
        q = h / 2; out.append(G.tube([(-0.042, q + 0.001, d * 0.35), (-0.030, q + 0.008, d * 0.40), (0, q + 0.0065, d * 0.45), (0.030, q + 0.008, d * 0.40), (0.042, q + 0.001, d * 0.35)], 0.0024, cord, seg=7, bend=0.01)); [out.append(G.lathe([(0, -0.006), (0.0042, -0.004), (0.0042, 0.004), (0, 0.006)], (x, q + 0.0055, d * 0.42), 'x', cord, seg=9, cap=False)) for x in (-0.018, 0.018)]; return out
    for s in (1, -1):
        A = frame((s * 0.160, Y(398), Z(955)), (s, 0, 0.16)); k = 'bag' + str(s)
        if s > 0: put('bag', bag, A)
        else: put('bag', None, MX @ frame((0.160, Y(398), Z(955)), (1, 0, 0.16)))
    # ---- panel to belt
    for s in (1, -1):
        for SK, u, o in ((S, 0.125, 0.006), (S, S.half(0.14) - 0.080, 0.004)):
            p1, p2 = SK.at(s * u, Y(428), o), B.at(s * u, Y(498), 0.0165); G.strip([p1, p1.lerp(p2, 0.5), p2], 0.0285, M.web, nrm=SK.nor(s * u, 0.14), th=0.0026); put('psl', lambda: slide(G, M.br, 0.0300, 0.0028, 0.0200, 0.0030), frame(p1.lerp(p2, 0.72) + SK.nor(s * u, 0.14) * 0.0022, SK.nor(s * u, 0.14)) @ R90)
    # ---- shoulder straps: pads faced with small lames stapled in crimson
    pts = [(0.1100, Y(128), 0.062), (0.1140, Y(82), 0.040), (0.1180, Y(38), 0.000), (0.1195, Y(13), -0.052), (0.1190, Y(28), -0.102), (0.1160, Y(80), -0.136), (0.1120, Y(128), -0.140)]; PP = smooth_path(pts, 0.006); ln = len(PP) - 1
    def nr(t): i = min(ln, max(0, round(t * ln))); n = (PP[min(ln, i + 1)] - PP[max(0, i - 1)]).normalized().cross(Vector((1, 0, 0))).normalized(); return n if n.dot(PP[i] - Vector((0.115, Y(110), -0.045))) > 0 else -n
    pa = lambda t, o=0.0: PP[min(ln, max(0, round(t * ln)))] + nr(t) * o; pad = G.pad(pts, 0.056, 0.017, M.cl, nr, m2=M.mesh, puff=0.08); G.mir(pad); tp = G.tree(pad)
    for dx in (-0.0235, 0.0235): e = G.strip([pa(i / 30, 0.03) + Vector((dx, 0, 0)) for i in range(1, 30)], 0.0070, M.bind, tp, ds=0.011, curve=False); G.mir(e)
    e = G.strip([pa(i / 30, 0.03) for i in range(0, 31)], 0.0340, M.web2, tp, ds=0.011, curve=False); G.mir(e); ng = 9
    for i in range(ng):
        t0, t1 = 0.045 + 0.91 * i / ng, 0.045 + 0.91 * (i + 0.86) / ng; o = G.strip([pa(lerp(t0, t1, k / 4), 0.0125) for k in range(5)], 0.0365, M.lam, nrm=lambda t, t0=t0, t1=t1: nr(lerp(t0, t1, t)), th=0.0036, edge=0.0014, curve=False, ds=0.009); G.mir(o)
        if i:
            tm = 0.045 + 0.91 * (i - 0.07) / ng
            for dx in (-0.0140, 0.0140): A = frame(pa(tm, 0.0160) + Vector((dx, 0, 0)), nr(tm), up=pa(tm + 0.02) - pa(tm - 0.02)); put('st', lambda: [G.tube([(0, -0.0070, -0.003), (0, -0.0070, 0.0018), (0, 0.0070, 0.0018), (0, 0.0070, -0.003)], 0.0021, M.red, seg=7, bend=0.003)], A); put('st', None, MX @ A)
    fe = S.at(0.0930, Y(186), 0.0150); wf = [pa(0.02, 0.004), Vector((0.106, Y(146), 0.085)), fe + Vector((0.004, 0.016, 0.002)), fe + Vector((-0.002, -0.006, 0.0))]; o = G.strip(wf, 0.0340, M.web, nrm=(0.15, 0.45, 1), th=0.0030); G.mir(o); Q = smooth_path(wf, 0.004); A = frame(Q[round(0.42 * len(Q))] + Vector((0, 0.001, 0.0034)), (0.15, 0.5, 1), up=Q[2] - Q[-3]) @ R90; put('fsl', lambda: slide(G, M.br, 0.0370, 0.0032, 0.0260, 0.0034), A); put('fsl', None, MX @ A)
    A = frame(fe + Vector((0.0, 0.0, 0.0022)), S.nor(0.093, Y(186)), up=(0.22, 1, 0)); put('fend', lambda: [G.board(soften([(-0.0200, -0.0180), (0.0200, -0.0180), (0.0190, 0.0200), (-0.0190, 0.0200)], 0.003), 0.0052, M.web2, bev=0.0015, step=0)] + [(G.move(q, Matrix.Translation((0, 0.001, 0.0054))), q)[1] for q in G.boxx(0.029, 0.027, M.thr)], A); put('fend', None, MX @ A)
    for s in (1, -1): put('rv', None, at(S, s * 0.1240, Y(204), 0.0118)); u = S.half(0.3) * 0.0 + 0.1650; G.strip([S.at(s * 0.118, Y(226), 0.016), S.at(s * 0.142, Y(238), 0.016), S.at(s * 0.166, Y(262), 0.014), S.at(s * 0.190, Y(290), 0.012)], 0.0260, M.web, nrm=lambda t, s=s: S.nor(s * lerp(0.118, 0.19, t), 0.33), th=0.0026); put('dsl', lambda: slide(G, M.br, 0.0280, 0.0026, 0.0200, 0.0030), frame(S.at(s * 0.1480, Y(243), 0.0190), S.nor(s * 0.148, 0.33), up=(0.75 * s, 1, 0)))
    # ---- behind: yoke of mesh, two webs crossing down to the belt, strap with the great buckle
    yk = [(0.058, Y(308)), (0.096, Y(300)), (0.100, Y(262)), (0.078, Y(192)), (-0.078, Y(192)), (-0.100, Y(262)), (-0.096, Y(300)), (-0.058, Y(308))]; b = G.board(soften(yk, 0.010), 0.0100, M.mesh, bev=0.004, seg=3, step=0.0125, dens=0.9); G.wrap(b, ss(0.0120, True)); ty = G.tree(b); e = [S.at(S.back(x, y), y, 0.03) for x, y in inset(soften(yk, 0.010), 0.0045)]; G.strip(e + [e[0]], 0.0115, M.bind, ty, ds=0.0115, curve=False, th=0.0024)
    G.strip([(-0.100, Y(148), -0.136), (0, Y(149), -0.139), (0.100, Y(148), -0.136)], 0.0340, M.web, nrm=(0, 0.05, -1), th=0.0030)
    hb = S.half(0.22); wb = [pa(0.985, 0.002), Vector((0.1060, Y(172), -0.142)), Vector((0.1050, Y(262), -0.1400)), Vector((0.1180, Y(340), -0.1250)), Vector((0.1370, Y(410), -0.1020)), Vector((0.1420, Y(498), -0.0900))]; o = G.strip(wb, 0.0360, M.web, nrm=lambda t: (0.45 + 0.6 * t, 0, -1), th=0.0030); G.mir(o); Q = smooth_path(wb, 0.004)
    for t, k in ((0.10, 'fsl'), (0.37, 'fsl')): i = round(t * (len(Q) - 1)); A = frame(Q[i] + Vector((0.0014, 0, -0.0032)), (0.45 + 0.6 * t, 0, -1), up=Q[i - 1] - Q[i + 1]) @ R90 @ Matrix.Scale(0.95, 4); put(k, None, A); put(k, None, MX @ A)
    A = frame(Q[round(0.19 * (len(Q) - 1))] + Vector((0, 0, -0.0032)), (0.2, 0, -1), up=(0, 1, 0)); put('fend', None, A); put('fend', None, MX @ A)
    for s in (1, -1): p1, p2 = S.at(S.back(s * 0.078, Y(300)), Y(300), 0.006), B.at(B.back(s * 0.078, Y(498)), Y(498), 0.0160); G.strip([p1, p1.lerp(p2, 0.5), p2], 0.0285, M.web, nrm=(0, 0, -1), th=0.0026); put('psl', None, frame(p1.lerp(p2, 0.90) + Vector((0, 0, -0.0028)), (0, 0, -1)) @ R90)
    yb = Y(383); cb = [Vector((-0.172, yb, -0.040)), Vector((-0.150, yb, -0.098)), Vector((-0.09, yb, -0.1345)), Vector((0, yb, -0.1400)), Vector((0.09, yb, -0.1345)), Vector((0.150, yb, -0.098)), Vector((0.172, yb, -0.040))]; G.strip(cb, 0.0330, M.web, nrm=lambda t: (-1.2 * math.cos(PI * t), 0, -math.sin(PI * t) - 0.05), th=0.0032); put('bigb', lambda: sr(G, M.br, 0.0330), frame((0, yb, -0.1430), (0, 0, -1)))
    for s in (1, -1): put('bpt', lambda: [G.board(soften([(-0.0230, -0.0185), (0.0230, -0.0185), (0.0230, 0.0185), (-0.0230, 0.0185)], 0.003), 0.0046, M.web2, bev=0.0014, step=0)], frame((s * 0.073, yb, -0.1395), (s * 0.14, 0, -1)))
    return G


if __name__ == '__main__': main({k: v for k, v in globals().items() if k in ('ar_crimson', 'hm_crimson', 'rig_crimson')})
