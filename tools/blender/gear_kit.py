# What helmets and armour of the second group share: a helmet shell with its rim and lining, rails, pads, chin straps, head sets; a plate carrier with its
# bags, webbing, side bands and shoulder straps. Frames as in gear_guren.py (helmets: origin between the eyes; body gear: from the hips).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gearlib import *
from gear_parts import *
from gear_packs import molle, Set

dec = lambda n: os.path.join(DEC, n + '.png')
MX = Matrix.Diagonal((-1, 1, 1, 1)); R90 = Matrix.Rotation(PI / 2, 4, 'Z'); FR = (0, 0, 1)
ease_ = lambda t: (lambda q: q * q * (3 - 2 * q))(max(0.0, min(1.0, t)))
def smooth2(P, ds=0.012): return [(q.x, q.y) for q in smooth_path([(x, y, 0) for x, y in P], ds)]
def even2(P, ds): return [(q.x, q.y) for q in even([(x, y, 0) for x, y in P], ds)]
both = lambda half: list(half) + [(-x, y) for x, y in reversed(half) if abs(x) > 1e-6]
T_ = Matrix.Translation
mul = lambda c, k: tuple(min(1.0, q * k) for q in c)


def shift(G, obs, v): [G.move(o, T_(Vector(v))) for o in obs]; return obs


def sewn(tag, base, pale=2.4, weave='cordura', p=0.0024, thread=None, scuff=0.16, crease=0.0022, dirt=0.3, dirtc=(0.07, 0.056, 0.040), camo=None, camosc=7.0, decals=(), web=None, **k):
    """The cloths of one piece: cl body, cl2 second cloth, web / web2 webbing, mol with bar tacks, seam, bind, thr, mesh, lea, pile."""
    M = type('M', (), {})(); F0 = tuple(min(1, q * pale + 0.012) for q in base); TH = thread or tuple(min(1, q * 2.6 + 0.02) for q in base); W = web or mul(base, 0.72); WF = tuple(min(1, q * 2.4 + 0.014) for q in W)
    M.cl = cloth('cl' + tag, base, weave, p=p, bump=0.0005, wdark=0.55, scuff=scuff, fade=0.5, fadec=F0, crease=crease, creasesc=20, dirt=dirt, dirtc=dirtc, noisec=0.28, camo=camo, camosc=camosc, decals=decals, **k)
    M.cl2 = cloth('cl2' + tag, mul(base, 0.82), 'canvas', p=p, bump=0.0005, rough=0.82, wdark=0.55, scuff=scuff, fade=0.5, fadec=F0, crease=crease * 0.8, creasesc=26, dirt=dirt, dirtc=dirtc, noisec=0.3)
    w = dict(fade=0.5, fadec=WF, crease=0, wdark=0.55); M.web = cloth('web' + tag, W, 'webbing', stitch=(-0.0105, 0.0105), stitchc=mul(WF, 1.1), **w); M.web2 = cloth('web2' + tag, W, 'webbing', **w); M.mol = cloth('mol' + tag, W, 'webbing', tack=0.038, **w)
    s = dict(p=p, fade=0.7, fadec=F0, crease=0); M.seam = cloth('seam' + tag, mul(base, 0.9), 'canvas', stitch=(0.0,), stitchc=TH, **s); M.bind = cloth('bind' + tag, mul(W, 1.05), 'canvas', stitch=(-0.0036, 0.0036), stitchc=TH, **s); M.thr = cloth('thr' + tag, TH, 'plain', fade=0, crease=0, dirt=0.1)
    M.mesh = cloth('mesh' + tag, (0.024, 0.0235, 0.023), 'mesh', p=0.0056, bump=0.0016, wdark=1.1, scuff=0.0, fade=0.3, fadec=(0.05, 0.048, 0.046), crease=0.0006, dirt=0.2); M.pile = cloth('pile' + tag, mul(W, 0.9), 'pile', bump=0.0007, rough=0.95, fade=0.3, crease=0, dirt=0.35)
    M.lea = cloth('lea' + tag, (0.030, 0.021, 0.0150), 'leather', rough=0.62, bump=0.00024, scuff=0.22, fade=0.5, fadec=(0.13, 0.085, 0.052), crease=0.0002, creasesc=30, dirt=0.25, noisec=0.3); return M


def paint(name, base, chip=(0.30, 0.30, 0.31), wear=0.7, **k):
    """Hard shell of a helmet or a plate: matt paint over metal or laminate, rubbed through at its edges."""
    return hard(name, base, **{**dict(rough=0.70, metal=0.0, wear=wear, wearc=chip, wearm=0.0, wearr=0.5, edge=0.0026, dirt=0.3, grain=0.00032, grainsc=620, scratch=0.5, noisec=0.20, rvar=0.16), **k})


def gold(name='goldk', base=(0.43, 0.275, 0.095), **k): return brass(name, base, **{**dict(rough=0.30, wear=0.8, wearc=(0.82, 0.63, 0.31), wearr=0.16, patina=((0.105, 0.060, 0.026), 0.72), scratch=0.3, dirt=0.18), **k})
def gilt(name='giltk', base=(0.600, 0.345, 0.070), **k): return brass(name, base, **{**dict(rough=0.34, metal=0.90, wear=0.55, wearc=(0.86, 0.66, 0.30), wearr=0.20, patina=((0.300, 0.150, 0.030), 0.35), scratch=0.35, dirt=0.10, noisec=0.10, grain=0.00018, edge=0.0026), **k})      # whole faces of gold: has to read as gold from across a field, so no dark blotches
SLATE = (0.046, 0.074, 0.112); BLUE = (0.024, 0.070, 0.200); BLUF = (0.105, 0.200, 0.400)      # ground and accent of the blue tier
def blues(tag, c=BLUE, weave='cordura', **k): return cloth('blu' + tag, c, weave, **{**dict(p=0.0024, bump=0.0005, wdark=0.55, scuff=0.16, fade=0.5, fadec=BLUF, crease=0.0020, creasesc=20, dirt=0.22, dirtc=(0.050, 0.045, 0.040), noisec=0.26), **k})
def blueweb(M, tag, c=(0.024, 0.056, 0.142)):
    w = dict(fade=0.5, fadec=(0.100, 0.190, 0.370), crease=0, wdark=0.55); M.web = cloth('webb' + tag, c, 'webbing', stitch=(-0.0105, 0.0105), stitchc=(0.110, 0.195, 0.370), **w); M.web2 = cloth('web2b' + tag, c, 'webbing', **w); M.mol = cloth('molb' + tag, c, 'webbing', tack=0.038, **w); return M
def steel(name='steelk', base=(0.20, 0.205, 0.215), **k): return hard(name, base, **{**dict(rough=0.36, metal=1.0, wear=0.8, wearc=(0.62, 0.62, 0.64), wearr=0.18, patina=((0.045, 0.042, 0.040), 0.7), scratch=0.9, dirt=0.25, noisec=0.22), **k})


class Shell:
    """Helmet bowl over an oval: th round the head (0 = front, + = the wearer's left), t from the brow line (0) to the crown (1), below it walls (t < 0). edge: [(degrees, height)…]; bump(th, t): relief."""
    def __init__(self, a=0.1200, b=0.1345, H=0.1320, y0=0.022, zc=-0.001, edge=((0, 0.03), (180, -0.03)), p=0.84, flare=0.0, bump=None, w=0.0085):
        self.a, self.b, self.H, self.y0, self.zc, self.e, self.p, self.fl, self.bp, self.w = a, b, H, y0, zc, list(edge), p, flare, bump, w
    def t(self, y): q = (y - self.y0) / self.H; return q if q < 0 else math.asin(min(1, q) ** (1 / 1.02)) * 2 / PI
    def ey(self, th): return curve(self.e, abs((math.degrees(th) + 180) % 360 - 180))
    def raw(self, th, t):
        q = max(0.0, min(1.0, t)) * PI / 2; c = max(0.0, math.cos(q)) ** self.p; f = (self.fl(th) if callable(self.fl) else self.fl); k = 1 + (f * t * t if t < 0 else 0); return Vector((self.a * math.sin(th) * c * k, self.y0 + (self.H * math.sin(q) ** 1.02 if t > 0 else t * self.H), self.zc + self.b * math.cos(th) * c * k))
    def nor(self, th, t):
        t = min(t, 0.975); e = 0.012; n = (self.raw(th + e, t) - self.raw(th - e, t)).cross(self.raw(th, t + e) - self.raw(th, t - e)).normalized(); return n if n.dot(self.raw(th, t) - Vector((0, -0.03, self.zc))) > 0 else -n
    def at(self, th, t, off=0.0): return self.raw(th, t) + self.nor(th, t) * (off + (self.bp((th + PI) % TAU - PI, t) if self.bp else 0.0))
    def fr(self, deg, y, off=0.0, up=(0, 1, 0)): th = RAD(deg); t = self.t(y); return frame(self.at(th, t, off), self.nor(th, t), up)
    def th_at(self, z, t=0.0): c = max(1e-3, math.cos(max(0, t) * PI / 2) ** self.p); return math.acos(max(-1, min(1, (z - self.zc) / (self.b * c))))
    def build(self, G, m, lining=None, nu=112, nv=24, dens=1.15):
        w = self.w; L = [(1 - (1 - i / nv) ** 1.0, 0, 0) for i in range(nv + 1)]; rows = [(i / nv, 0.0, 0.0) for i in range(nv + 1)] + [(1.0, -w / 2 + w / 2 * math.cos(a), w / 2 * math.sin(a)) for a in (PI * k / 5 for k in range(1, 5))] + [(1.0, -w, 0.0), (0.93, -w, 0.0), (0.80, -w, 0.0)]; n = len(rows) - 1
        def f(i, j):
            q, off, down = rows[round(j * n)]; th = TAU * i; te = self.t(self.ey(th)); t = lerp(1.0, te, q) - down / self.H * 1.1; return tuple(self.at(th, t, off))
        o = G.grid(f, nu, n, m, sharp=42); c = Vector((0, 0.02, self.zc)); s = sum((b2t(p.center) - c).dot(b2t(p.normal)) for p in o.data.polygons)
        if s < 0: o.data.flip_normals()
        o['dens'] = dens; self.T = G.tree(o)
        if lining:
            i_ = G.grid(lambda i, j: tuple(self.at(TAU * i, lerp(1.0, self.t(self.ey(TAU * i)) + 0.05, j), -w - 0.0008)), 48, 12, lining, sharp=180); i_['dens'] = 0.5
            if sum((b2t(p.center) - c).dot(b2t(p.normal)) for p in i_.data.polygons) > 0: i_.data.flip_normals()
        return o
    def rim(self, G, m, r=0.0044, n=120, off=None):
        """Gasket over the edge."""
        o = self.w / 2 if off is None else off; G.tube([self.at(TAU * i / n, self.t(self.ey(TAU * i / n)) - 0.004, -o) for i in range(n)], r, m, seg=9, closed=True, sharp=80)
    def line(self, G, mat, width, ys, a0, a1, th=0.0016, n=60, **k):
        """Band round the bowl; ys(deg) or a height."""
        f = ys if callable(ys) else (lambda d: ys); P = []
        for i in range(n + 1): d = lerp(a0, a1, i / n); P.append(self.at(RAD(d), self.t(f(d)), 0.02))
        NN = lambda p: self.nor(math.atan2(p[0] / self.a, (p[2] - self.zc) / self.b), self.t(p[1])); return G.strip(P, width, mat, self.T, NN, ds=0.009, curve=False, th=th, **k)
    def arc(self, G, mat, width, x, a0, a1, th=0.0016, axis='x', n=40, **k):
        """Band over the crown: front to back at x, or side to side at z."""
        P = [((x, 0.02 + 0.3 * math.sin(RAD(lerp(a0, a1, i / n))), self.zc + 0.3 * math.cos(RAD(lerp(a0, a1, i / n)))) if axis == 'x' else (0.3 * math.cos(RAD(lerp(a0, a1, i / n))), 0.02 + 0.3 * math.sin(RAD(lerp(a0, a1, i / n))), x)) for i in range(n + 1)]
        return G.strip(P, width, mat, self.T, (lambda p: (0, p[1] - 0.02, p[2] - self.zc)) if axis == 'x' else (lambda p: (p[0], p[1] - 0.02, 0)), ds=0.0095, curve=False, th=th, **k)
    def pads(self, G, m, L=((0, 0.36), (180, 0.30), (90, 0.34), (-90, 0.34), (17, 0.97), (135, 0.20), (-135, 0.20))):
        for d, t, in L:
            q = G.soft((0, 0, 0), (0.062, 0.046, 0.017), m, r=0.008, res=0.011, hold=(), slack=0.02, press=0.0005, it=50, dens=0.45, fold=0.0); p = self.at(RAD(d), t, -self.w - 0.008); G.move(q, frame(p, Vector((0, 0.045, self.zc)) - p, up=(0, 1, 0) if t < 0.9 else (0, 0, 1)))


def chin(G, M, mb, x0=0.1075, yf=0.010, yb=0.000, cup=True, w=0.0170, zf=0.036, zb=-0.052, buck=True):
    """Four-point chin strap: front and rear band meet below the ear, moulded cup on the chin."""
    J = Vector((0.0965, -0.066, 0.016)); n1 = lambda t: Vector((1, -0.15, 0.30)); put = Set(G)
    a = G.strip([(x0, yf, zf), (0.1040, -0.030, 0.028), J], w, M.web2, nrm=n1, th=0.0020, edge=0.0006); b = G.strip([(x0, yb, zb), (0.1050, -0.030, -0.024), J + Vector((0.0004, 0, 0))], w, M.web2, nrm=lambda t: Vector((1, -0.15, 0.0)), th=0.0020, edge=0.0006)
    P = [J, (0.0790, -0.096, 0.050), (0.0490, -0.1170, 0.0820), (0.0240, -0.1215, 0.0990)]; c = G.strip(P, w, M.web2, nrm=lambda t: Vector((1.0 - 0.75 * t, -0.35, 0.35 + 0.55 * t)), th=0.0020, edge=0.0006); [G.mir(o) for o in (a, b, c)]
    o = [G.board(soften([(-0.012, 0.013), (0.012, 0.013), (0.010, -0.012), (-0.010, -0.012)], 0.005), 0.0040, mb, bev=0.0012, step=0)]; A = frame(J + Vector((0.0016, 0, 0.0004)), (1, -0.15, 0.15)); put('j', lambda: o, A); put('j', None, MX @ A)
    if buck: Q = smooth_path(P, 0.004); i = round(0.34 * (len(Q) - 1)); A = frame(Q[i] + Vector((0.0016, -0.0006, 0.0010)), (0.72, -0.35, 0.60), up=Q[i - 1] - Q[i + 1]); put('b', lambda: buckle(G, mb, w), A)
    if cup:
        q = G.board(soften(both([(0, -0.0150), (0.0200, -0.0135), (0.0290, 0.0), (0.0210, 0.0120), (0, 0.0135)]), 0.006), 0.0060, M.cl2, bev=0.0022, seg=3, step=0.008, dome=lambda x, y: -7.0 * x * x - 6.0 * max(0, -y) ** 2); G.move(q, frame((0, -0.1215, 0.1030), (0, -0.32, 1)))


def throat(G, M, y0=-0.244, y1=-0.128, m=None):
    """Black cloth from inside the mask down into the collar: no bare skin under the chin. Moves between head and chest (part 'throat' of fit.js)."""
    TG = Skin([(-0.250, 0.068), (-0.190, 0.071), (-0.160, 0.075), (-0.120, 0.079)], [(-0.250, 0.067), (-0.190, 0.071), (-0.160, 0.085), (-0.120, 0.108)], [(0, 0.002)], p=2.0)
    o = G.board(soften(both([(0, y0), (0.070, y0 + 0.006), (0.135, y0 + 0.024), (0.142, y0 + 0.056), (0.138, y1 - 0.004), (0.060, y1), (0, y1)]), 0.010), 0.0060, m or M.cl, bev=0.0022, seg=2, step=0.0100, dens=0.7, dome=lambda x, y: 0.0007 * math.sin(y * 300 + 2.2 * math.sin(x * 30))); G.wrap(o, lambda v: TG.at(v.x, v.y, v.z - 0.004)); jowl(G, m or M.cl); return o


def jowl(G, m):
    """The same cloth over the jaw and the cheeks, moving with the head: closes the gap between the mask and the shell behind it."""
    TG = Skin([(-0.180, 0.078), (-0.115, 0.082), (-0.060, 0.087), (-0.025, 0.089)], [(-0.180, 0.092), (-0.115, 0.113), (-0.060, 0.112), (-0.025, 0.110)], [(0, 0.002)], p=2.0)
    o = G.board(soften(both([(0, -0.172), (0.090, -0.172), (0.165, -0.160), (0.188, -0.130), (0.188, -0.034), (0.110, -0.030), (0.075, -0.078), (0, -0.080)]), 0.008), 0.0045, m, bev=0.0018, seg=2, step=0.0100, dens=0.7, dome=lambda x, y: 0.0005 * math.sin(y * 260 + 2.0 * math.sin(x * 34))); G.wrap(o, lambda v: TG.at(v.x, v.y, v.z - 0.002)); return o


def dial(G, mb, rub, sh, y=0.004):
    """Fitting band and wheel at the nape."""
    th = PI; A = frame(sh.at(th, sh.t(y), 0.0006), sh.nor(th, sh.t(y))); o = [G.board(rect(0.050, 0.030, 0.007, 4), 0.0050, mb, bev=0.0016, step=0.012)] + shift(G, [G.lathe([(0.0128, 0), (0.0128, 0.0088), (0.0112, 0.0104), (0.0050, 0.0104), (0.0046, 0.0094), (0, 0.0094)], (0, 0, 0), 'z', rub, seg=28, cap=False)], (0, 0, 0.0046))
    o += [G.cbox(0.0130 * math.cos(TAU * k / 14), 0.0130 * math.sin(TAU * k / 14), 0.0086, 0.0024, 0.0024, 0.0078, rub, bev=0.0005, rot=(0, 0, TAU * k / 14)) for k in range(14)]; [G.move(q, A) for q in o]


def rail(G, sh, m, mbolt, z0=0.070, z1=-0.066, lo=0.0060, hi=0.0270, th=0.0070, slot=True):
    """Accessory rail over the ear, following the edge of the shell."""
    P = []; n = 12; E = lambda z: sh.ey(sh.th_at(z)); zs = [lerp(z0, z1, i / n) for i in range(n + 1)]; up = [(-z, E(z) + hi - 0.0055 * (abs(i - n / 2) / (n / 2)) ** 3) for i, z in enumerate(zs)]; dn = [(-z, E(z) + lo + 0.0045 * (abs(i - n / 2) / (n / 2)) ** 3) for i, z in enumerate(zs)]
    P = soften(dn + up[::-1], 0.0035); o = G.board(P, th, m, bev=0.0016, step=0.0105); G.drape(o, sh.T, (1, 0, 0), lift=-0.0005); out = [o]
    mid = [(-z, E(z) + (lo + hi) / 2) for z in zs[2:-2]]; ups = [(x, y + 0.0042) for x, y in mid]; dns = [(x, y - 0.0042) for x, y in mid]
    b = G.board(soften(dns + ups[::-1], 0.002), 0.0026, m, bev=0.0008, step=0.0105, z=th - 0.0004); G.drape(b, sh.T, (1, 0, 0), lift=-0.0005); out.append(b)
    for i in range(7):
        x = lerp(mid[0][0] + 0.006, mid[-1][0] - 0.006, i / 6); y = curve([(a, c) for a, c in mid], x); q = G.cbox(x, y, th + 0.0026, 0.0040, 0.0105, 0.0022, m, bev=0.0006); G.drape(q, sh.T, (1, 0, 0), lift=-0.0005); out.append(q)
    for k in (1, n - 1): z = zs[k]; h = hexbolt(G, mbolt, 0.0034, 0.0022); p, nn = G.on(sh.T, (0.3, E(z) + (lo + hi) / 2 + 0.001, z), (1, 0, 0)); [G.move(q, frame(p + nn * (th - 0.0008), nn)) for q in h]; out += h
    [G.mir(o) for o in out]; return out


def shroud(G, sh, m, mb, y=0.0900, w=0.046, h=0.046):
    """Mount for a night sight on the brow."""
    d = Vector((0, 0.42, 1)).normalized(); P = soften(both([(0, -h * 0.60), (w * 0.34, -h * 0.60), (w * 0.52, -h * 0.34), (w * 0.52, h * 0.22), (w * 0.30, h * 0.52), (0, h * 0.52)]), 0.004); o = [G.board(P, 0.0062, m, bev=0.0016, step=0.010, holes=[rrect(w * 0.46, h * 0.56, 0.003, 3, 0, -h * 0.10)]), G.board(rrect(w * 0.44, h * 0.54, 0.002, 2, 0, -h * 0.10), 0.0022, mb, bev=0.0006, step=0.010)]
    o += [G.cbox(s * w * 0.205, -h * 0.10, 0.0052, 0.0030, h * 0.50, 0.0040, mb, bev=0.0007) for s in (1, -1)] + [G.cbox(0, h * 0.205, 0.0056, w * 0.24, 0.0044, 0.0046, mb, bev=0.0010)]
    G.drape(o, sh.T, d, lift=-0.0004, at=(0, y, 0)); return o


def patch(G, sh, m, w, h, d, at, r=0.004, th=0.0014, up=(0, 1, 0)): o = G.board(rect(w, h, r, 3), th, m, bev=0.0005, seg=1, step=0.009); G.drape(o, sh.T, d, lift=-0.0002, at=at, up=up); return o


def muff(G, M, mp, rub, met, at=(0.1180, 0.0040, -0.0060), mic=True, tint=None):
    """Electronic ear cup; its twin on the other side."""
    o = [G.board(rrect(0.062, 0.084, 0.026, 7), 0.0130, rub, bev=0.0050, seg=3, step=0, z=-0.0120), G.board(rrect(0.066, 0.088, 0.027, 7), 0.0100, mp, bev=0.0024, seg=3, step=0, z=-0.0010), G.board(rrect(0.058, 0.080, 0.024, 7), 0.0120, tint or mp, bev=0.0062, seg=4, step=0, z=0.0080), G.board(rrect(0.030, 0.050, 0.008, 4), 0.0030, mp, bev=0.0011, step=0, z=0.0190)]
    o += [G.cbox(0, -0.012 + 0.008 * k, 0.0226, 0.018, 0.0030, 0.0018, rub, bev=0.0006) for k in range(4)] + shift(G, [G.lathe([(0.0062, 0), (0.0062, 0.0058), (0.0050, 0.0070), (0, 0.0070)], (0, 0, 0), 'y', rub, seg=14, cap=False)], (0.012, 0.0410, 0.0110)) + shift(G, hexbolt(G, met, 0.0024, 0.0016), (0, 0.0205, 0.0215))
    A = frame(at, (1, 0.02, 0.05)); [G.move(q, A) for q in o]; [G.mir(q) for q in o]
    a = G.tube([Vector(at) + Vector(v) for v in ((0.006, 0.036, -0.004), (0.016, 0.052, -0.006), (0.004, 0.075, -0.010))], 0.0034, mp, seg=8, bend=0.012); G.mir(a)
    if mic:
        b = Vector(at) + Vector((0.006, -0.030, 0.022)); G.horn([b, (0.1110, -0.0560, 0.0560), (0.0840, -0.0820, 0.0980), (0.0480, -0.0880, 0.1260)], 0.0027, 0.0024, rub, n=8, ds=0.010); q = G.lathe([(0, -0.0130), (0.0062, -0.0100), (0.0080, -0.002), (0.0078, 0.005), (0.0050, 0.0110), (0, 0.0125)], (0, 0, 0), 'y', M.pile, seg=14, cap=False, sharp=80); G.move(q, frame((0.0420, -0.0885, 0.1285), (0.3, 0, 1), up=(1, 0, -0.35)))
