# Chest rigs. Blender -b --factory-startup --python tools/blender/gear_rigs.py -- rig_tac [look] [S=2048]
# Own designs (no outside drawings). Pouches tell the size of a rig, never what may be put in it. Shoulder straps are flat (11 mm), so that an armour below
# and the straps of a pack above them do not pile up. x right, y up from the hips (shoulders at 0.52), z front.
#   blue: cloth and plastic, slate webbing — 戦術リグ open magazine sleeves · 百足 long lids in segments · 蜂巣 comb of hexagons;  purple: 女郎蜘蛛 two tiers, a steel spider whose legs hold the pouches
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gear_kit import *
import gear_parts
from gear_packs2 import zipper, cordm, full, outline, random_
D = (0, 0, 1); BK = (0, 0, -1)


class Rg:
    def __init__(self, name, seed, M, met, cord, zipm=None, gain=0.84):
        self.G = Gear(name, seed=seed); self.G.gain = gain; self.M, self.met, self.cord, self.zip = M, met, cord, zipm or zipper(); self.put = Set(self.G)
        self.S = Skin([(0.02, 0.166), (0.10, 0.161), (0.26, 0.171), (0.38, 0.166), (0.46, 0.138)], [(0.02, 0.122), (0.10, 0.116), (0.26, 0.125), (0.38, 0.121), (0.46, 0.098)], p=2.3)
    def fr(self, u, y, o, up=(0, 1, 0), lean=0.0): n = self.S.nor(u, y); n = n * (1 - lean) + Vector((0, 0, lean)); return frame(self.S.at(u, y, o), n, up)
    def bfr(self, u, y, o, up=(0, 1, 0)): return self.fr(self.S.back(u, y), y, o, up)
    def panel(self, half, m=None, th=0.0100, back=False, off=0.0, r=0.010, dens=0.9):
        """Cloth carrier on the body, bound along its edge. Returns its surface."""
        G, S = self.G, self.S; P = soften(both(half), r); b = G.board(P, th, m or self.M.cl, bev=0.0035, seg=3, step=0.0125, dens=dens); U = (lambda x, y: S.back(x, y)) if back else (lambda x, y: x); G.wrap(b, lambda v: S.at(U(v.x, v.y), v.y, v.z + off)); T = G.tree(b); e = [S.at(U(x, y), y, 0.05) for x, y in inset(P, 0.0048)]; G.strip(e + [e[0]], 0.0112, self.M.bind, T, ds=0.0115, curve=False, th=0.0024); return T
    def bar(self, t, y, u0, u1, w=0.024, pitch=0.038, back=False):
        k = max(1, round((u1 - u0) / pitch)); p = (u1 - u0) / k; self.G.strip([self.S.at(self.S.back(lerp(u0, u1, i / (k * 4)), y) if back else lerp(u0, u1, i / (k * 4)), y, 0.06) for i in range(k * 4 + 1)], w, self.M.mol, t, None, bulge=(p, 0.0022), ds=p / 4, curve=False)

    # ---- pouches: made lying in xy, back at z = 0, their middle at the origin
    def sack(self, w, h, d, m=None, rxy=(0.010, 0.016), fold=0.0032, r=0.0120): o = self.G.soft((0, 0, d / 2), (w, h, d), m or self.M.cl2, r=r, res=0.0085, rxy=rxy, slack=0.06, press=0.0008, fold=fold, ff=17, dens=1.05); return o, self.G.tree(o)
    def lid(self, w, h, d, drop, m, ov=0.0016):
        """Cloth that comes from behind over the mouth of a pouch and hangs down in front by drop."""
        ring = lambda yy, zz, oy, oz: [(x * (w * 0.5 + ov), yy + dy, zz + dz) for x, dy, dz in ((-1, 0, 0), (-0.95, oy, oz), (0.95, oy, oz), (1, 0, 0), (0.95, -0.0015 * (oz != 0), -0.001), (-0.95, -0.0015 * (oz != 0), -0.001))]
        return self.G.loft([ring(*q) for q in ((h / 2 - 0.012, 0.0, 0.004, 0), (h / 2 + 0.0030, 0.003, 0.0045, 0), (h / 2 + 0.0020, d * 0.5, 0.0045, 0.001), (h / 2 - 0.0030, d * 0.82, 0.0038, 0.0025), (h / 2 - 0.0095, d * 0.97, 0.0025, 0.0040), (h / 2 - 0.020, d + 0.0045, 0.0008, 0.0045), (h / 2 - drop, d + 0.0052, 0, 0.0040))], m, sharp=40)
    def hem(self, t, P, m=None, w=0.0036, d=D, closed=True, **k): P = [(x, y, 0.3) for x, y in P]; return self.G.strip(P + [P[0]] if closed else P, w, m or self.M.seam, t, d, ds=0.0105, curve=False, th=0.0010, **{**dict(lift=0.0007), **k})
    def tongue(self, t, x, y0, y1, w=0.021, yb=None, size=0.0200, m=None):
        """Strap over the lid with its buckle."""
        G = self.G; st = G.strip([(x, lerp(y0, y1, i / 5), 0.3) for i in range(6)], w, m or self.M.web2, t, D, ds=0.009, taut=8, lift=0.0016, th=0.0024); out = [st]
        if yb is not None: b = sr(G, self.met, size); q, n = G.on(G.tree(st), (x, yb, 0.3), D); [G.move(o, frame(q, D) @ R90) for o in b]; out += b
        return out
    def zipbag(self, w, h, d, mol=(), m=None, tape=None):
        """General pouch with a zip round three sides."""
        G, M = self.G, self.M; s, t = self.sack(w, h, d, m or M.cl, (0.018, 0.018), 0.0040, 0.016); out = [s, self.hem(t, rrect(w * 0.88, h * 0.88, 0.016, 5), M.bind, 0.0072)]
        zt = [(-w * 0.55, -h * 0.30, d * 0.56), (-w * 0.55, 0.0, d * 0.56), (-w * 0.55, h * 0.32, d * 0.56), (-w * 0.38, h * 0.62, d * 0.56), (0, h * 0.68, d * 0.56), (w * 0.38, h * 0.62, d * 0.56), (w * 0.55, h * 0.32, d * 0.56), (w * 0.55, -h * 0.14, d * 0.56)]; out.append(G.strip(zt, 0.0165, self.zip, t, lambda p: (p[0], p[1], 0), ds=0.0095, lift=0.0012))
        for y in mol: k = max(1, round(w * 0.80 / 0.027)); p = w * 0.80 / k; out.append(G.strip([(-w * 0.40, y, 0.3), (0, y, 0.3), (w * 0.40, y, 0.3)], 0.0190, M.mol, t, D, bulge=(p, 0.0020), ds=p / 4, curve=False))
        for dy in (0.0, -0.009): q, n = G.on(t, (-w, h * 0.22 + dy, d * 0.58), (-1, 0, 0)); c = cords(G, self.met, self.cord, 0.046); [G.move(o, frame(q + n * 0.0026, n, up=(0, 1, 0.3 * (dy + 0.004) * 60))) for o in c]; out += c
        if tape: o = G.board(rect(*tape[1], 0.003, 3), 0.0022, tape[0], bev=0.0006, step=0.010); G.drape(o, t, D, lift=0.0004, at=(0, tape[2], 0)); out.append(o)
        return out
    def magazine(self, w, h, m, rib):
        """Top of a rifle magazine standing in an open sleeve."""
        G = self.G; o = [G.board(soften([(-w / 2, -h), (w / 2, -h), (w / 2, 0), (w * 0.30, 0.0035), (-w / 2, 0.0015)], 0.003), 0.0215, m, bev=0.0026, seg=3, step=0), G.board(rect(w * 1.06, 0.0090, 0.0020, 2, 0, -0.0010), 0.0235, rib, bev=0.0018, step=0, z=-0.0010)]
        return o + [G.board(rect(w * 0.13, h * 0.66, 0.001, 1, x * w, -h * 0.48), 0.0012, rib, bev=0.0004, step=0, z=0.0213) for x in (-0.28, 0, 0.28)]

    # ---- what carries it
    def straps(self, x=0.100, y=0.345, o=0.014, w=0.046, th=0.0110, pad=None, face=None, top=0.5225, buck=None, yb=0.345):
        """Flat shoulder straps, webbing and ladder locks before and behind."""
        G, M = self.G, self.M; pts = [(0.1120, 0.424, 0.066), (0.1150, 0.464, 0.042), (0.1185, 0.503, 0.000), (0.1195, top, -0.052), (0.1190, 0.508, -0.102), (0.1160, 0.464, -0.132), (0.1130, 0.420, -0.137)]; PP = smooth_path(pts, 0.006); ln = len(PP) - 1
        def nr(t): i = min(ln, max(0, round(t * ln))); n = (PP[min(ln, i + 1)] - PP[max(0, i - 1)]).normalized().cross(Vector((1, 0, 0))).normalized(); return n if n.dot(PP[i] - Vector((0.115, 0.44, -0.045))) > 0 else -n
        pa = lambda t, q=0.0: PP[min(ln, max(0, round(t * ln)))] + nr(t) * q; self.pa, self.nr = pa, nr; pd = G.pad(pts, w, th, pad or M.cl, nr, m2=M.mesh, puff=0.05); G.mir(pd); tp = G.tree(pd); self.tp = tp
        for dx in (-w * 0.42, w * 0.42): G.mir(G.strip([pa(i / 30, 0.03) + Vector((dx, 0, 0)) for i in range(1, 30)], 0.0062, M.bind, tp, ds=0.011, curve=False, th=0.0020))
        G.mir(G.strip([pa(i / 30, 0.03) for i in range(0, 31)], 0.0255, face or M.web2, tp, ds=0.0105, curve=False, bulge=None if face else (0.036, 0.0012)))
        fe = self.S.at(x, y, o); wf = [pa(0.02, 0.003), Vector((0.108, 0.405, 0.086)), fe + Vector((0.004, 0.018, 0.002)), fe + Vector((0, -0.010, 0))]; G.mir(G.strip(wf, 0.0270, M.web, nrm=(0.15, 0.45, 1), th=0.0026)); Q = smooth_path(wf, 0.004); A = frame(Q[round(0.42 * len(Q))] + Vector((0, 0.0008, 0.0028)), (0.15, 0.5, 1), up=Q[2] - Q[-3]); mk = buck or (lambda: ladder(G, self.met, 0.0270)); self.put('ldr', mk, A); self.put('ldr', None, MX @ A)
        A = frame(fe + Vector((0, -0.002, 0.0046)), self.S.nor(x, y), up=(0.2, 1, 0)); mkf = lambda: [G.board(rect(0.0340, 0.0320, 0.003, 3), 0.0040, M.web2, bev=0.0012, step=0)] + shift(G, G.boxx(0.024, 0.022, M.thr), (0, 0, 0.0042)); self.put('foot', mkf, A); self.put('foot', None, MX @ A)
        be = self.S.at(self.S.back(-0.092, yb), yb, 0.0120); be.x = abs(be.x); wb = [pa(0.985, 0.002), pa(0.99, 0.002).lerp(be, 0.45) + Vector((0, 0, -0.004)), be + Vector((0, -0.014, 0))]; G.mir(G.strip(wb, 0.0270, M.web, nrm=(0.1, 0.1, -1), th=0.0026)); A = frame(wb[1] + Vector((0, 0.006, -0.0034)), (0.1, 0.1, -1)); self.put('ldr', None, A); self.put('ldr', None, MX @ A); A = frame(be + Vector((0, -0.004, -0.0024)), (0.1, 0, -1)); self.put('foot', None, A); self.put('foot', None, MX @ A)
    def behind(self, y0=0.235, y1=0.372, ys=0.190, w=0.030, yoke=True, m=None, big=0.030, half=None):
        """Yoke of mesh between the shoulder blades; the strap round the back with its buckle."""
        G, M, S = self.G, self.M, self.S; t = self.panel(half or [(0, y0), (0.086, y0 + 0.006), (0.108, y0 + 0.050), (0.104, y1 - 0.020), (0.078, y1), (0, y1)], m or M.mesh, 0.0090, True, 0.001); H = lambda y: S.half(y)
        for s in (1, -1):
            f = lambda u, y, o: S.at(s * u, y, o); h = H(ys); G.strip([f(lerp(0.235, h, i / 12), ys, 0.0035) for i in range(13)], w, M.web, nrm=lambda q, s=s, h=h: S.nor(s * lerp(0.235, h, q), ys), th=0.0026); self.put('bsl', lambda: slide(G, self.met, w + 0.001, 0.0026, 0.024, 0.0032), self.fr(s * (h - 0.090), ys, 0.0062))
            a, b = self.bfr(s * 0.066, y0 + 0.020, 0.0110), self.bfr(s * 0.072, ys, 0.0060); p, q = a.translation, b.translation; G.strip([p, p.lerp(q, 0.5) + Vector((0, 0, -0.002)), q], 0.0250, M.web, nrm=(0, 0, -1), th=0.0026); self.put('bbx', lambda: G.boxx(0.017, 0.017, M.thr), self.bfr(s * 0.066, y0 + 0.018, 0.0140)) if 0 else None
        self.put('bigb', lambda: sr(G, self.met, big), self.bfr(0, ys, 0.0060)); G.strip([S.at(S.back(x, y1 - 0.030), y1 - 0.030, 0.0110) for x in (-0.030, -0.026, 0, 0.026, 0.030)], 0.020, M.web2, nrm=BK, th=0.0060); return t


# ------------------------------------------------------------------ タクティカルリグ (青): four open sleeves with magazines standing in them, map flap above, general pouch at the left
def rig_tac():
    C = SLATE; M = sewn('t', C, crease=0.0018, scuff=0.20); blueweb(M, 't'); blu = blues('t'); pl = poly('plt', (0.028, 0.032, 0.034)); R = Rg('rig_tac', 81, M, pl, cordm('cot', (0.06, 0.09, 0.11)), gain=0.88); G, put, S = R.G, R.put, R.S; mg = poly('mgt', (0.030, 0.029, 0.026), rough=0.55); rb = rubber()
    tp = cloth('tapt', C, 'canvas', p=0.0016, crease=0, fade=0.3, decals=[dict(img=dec('tape_tac'), at=(0, 0.3540, 0.155), n=D, w=0.088, h=0.0250, rough=0.8, relief=0.0006, worn=0.1, depth=0.09)])
    T = R.panel([(0, 0.112), (0.226, 0.112), (0.234, 0.128), (0.230, 0.270), (0.176, 0.300), (0.132, 0.352), (0.116, 0.378), (0, 0.378)]); R.bar(T, 0.302, -0.126, 0.126)
    def pouch(w=0.0800, h=0.130, d=0.036):
        o = G.soft((0, 0, d / 2), (w, h, d), M.cl2, r=0.0105, res=0.0083, rxy=(0.003, 0.016), slack=0.06, press=0.0008, fold=0.0032, ff=17, dens=1.05); t = G.tree(o); q = [o, R.hem(t, [(-w * 0.44, h * 0.5), (-w * 0.44, -h * 0.43), (w * 0.44, -h * 0.43), (w * 0.44, h * 0.5)], closed=False), R.hem(t, [(-w * 0.47, h * 0.445), (0, h * 0.435), (w * 0.47, h * 0.445)], M.bind, 0.0130, closed=False)]
        for y in (-h * 0.18, h * 0.12): p = w * 0.80 / 3; q.append(G.strip([(-w * 0.40, y, 0.3), (0, y, 0.3), (w * 0.40, y, 0.3)], 0.0200, M.mol, t, D, bulge=(p, 0.0020), ds=p / 4, curve=False))
        m_ = R.magazine(w * 0.80, 0.070, mg, rb); shift(G, m_, (0, h / 2 + 0.034, d * 0.5 - 0.0110)); q += m_
        q += [G.tube([(-w * 0.44, h * 0.40, d + 0.003), (-w * 0.44, h * 0.5 + 0.012, d * 0.80), (-w * 0.20, h / 2 + 0.0400, d * 0.52), (w * 0.20, h / 2 + 0.0400, d * 0.52), (w * 0.44, h * 0.5 + 0.012, d * 0.80), (w * 0.44, h * 0.40, d + 0.003)], 0.0020, R.cord, seg=7, bend=0.012), G.strip([(0, h / 2 + 0.0405, d * 0.42), (0, h / 2 + 0.0420, d * 0.60), (0, h / 2 + 0.026, d + 0.004), (0, h / 2 + 0.004, d + 0.006)], 0.0150, M.web2, nrm=lambda t: (0, 1 - t, 0.1 + t), th=0.0030)]; return q
    def big(w=0.1060, h=0.164, d=0.050):                              # three big boxes with blue lids, where the other rigs have four narrow ones
        s, t = R.sack(w, h, d, M.cl2, (0.010, 0.018)); L = R.lid(w, h, d, 0.088, blu); tl = G.tree(L, s); q = [s, L, R.hem(tl, [(-w * 0.44, h / 2 - 0.022), (-w * 0.44, h / 2 - 0.082), (w * 0.44, h / 2 - 0.082), (w * 0.44, h / 2 - 0.022)], closed=False)]
        for x in (-0.030, 0.030): q += R.tongue(tl, x, h / 2 - 0.026, -h * 0.34, 0.0200, h / 2 - 0.096, 0.0190)
        q.append(G.strip([(-w * 0.46, -h * 0.34, 0.3), (0, -h * 0.34, 0.3), (w * 0.46, -h * 0.34, 0.3)], 0.0230, M.mol, t, D, bulge=(w * 0.92 / 3, 0.0020), ds=w * 0.92 / 12, curve=False)); return q
    for u in (-0.1360, -0.0220, 0.0920): put('big', big, R.fr(u, 0.1960, 0.0095, lean=0.25))
    bg = R.zipbag(0.112, 0.138, 0.052, (-0.036, -0.010)); A = R.fr(0.2080, 0.1960, 0.0095); [G.move(o, A) for o in bg]; q = R.fr(-0.226, 0.205, 0.0095); o, t = R.sack(0.060, 0.122, 0.040, blu); rr = [o, R.hem(t, rrect(0.050, 0.108, 0.010, 4)), *R.tongue(t, 0, 0.058, -0.030, 0.0190, 0.010, 0.0180), G.board(rrect(0.048, 0.064, 0.005, 3, 0, 0.074), 0.0300, pl, bev=0.0030, step=0, z=0.004), G.board(rect(0.030, 0.020, 0.002, 2, 0, 0.088), 0.0020, rb, bev=0.0006, step=0, z=0.0335), G.cyl((-0.014, 0.104, 0.018), (-0.014, 0.172, 0.018), 0.0044, rb, seg=12, r2=0.0032, bev=0.0008), G.cyl((0.010, 0.104, 0.018), (0.010, 0.116, 0.018), 0.0074, rb, seg=14, bev=0.001)]; [G.move(u, q) for u in rr]      # a radio standing in its sleeve at the right side
    f = soften(both([(0, 0.322), (0.0900, 0.322), (0.0980, 0.332), (0.0920, 0.3745), (0, 0.3745)]), 0.006); o = G.board(f, 0.0055, M.cl2, bev=0.0018, step=0.0120); G.drape(o, T, D, lift=0.0006); t = G.tree(o); R.hem(t, inset(f, 0.0045)); o = G.board(rect(0.0950, 0.0280, 0.003, 3), 0.0026, tp, bev=0.0007, step=0.0120); G.drape(o, t, D, lift=0.0004, at=(0, 0.3540, 0))
    R.straps(y=0.348, o=0.0135); R.behind(m=blu); return G


# ------------------------------------------------------------------ 大容量アサルトリグ「百足」 (青): four long pouches whose lids run down in segments, a big bag at each end
def rig_assault():
    C = SLATE; M = sewn('c', C, crease=0.0020, scuff=0.20, thread=(0.60, 0.22, 0.05)); leg = poly('legc', (0.480, 0.130, 0.018), rough=0.5, wearc=(0.70, 0.32, 0.10)); pl = poly('plc', (0.030, 0.032, 0.036)); R = Rg('rig_assault', 82, M, pl, cordm('coc', (0.05, 0.065, 0.085)), gain=0.86); G, put, S = R.G, R.put, R.S; blu = cloth('clbc', BLUE, 'cordura', p=0.0024, bump=0.0005, wdark=0.55, scuff=0.20, fade=0.5, fadec=(0.110, 0.190, 0.360), crease=0.0020, creasesc=20, dirt=0.26, dirtc=(0.055, 0.045, 0.034), noisec=0.28)       # every second segment and the webbing in blue: the colour of its tier
    w = dict(fade=0.5, fadec=(0.100, 0.175, 0.330), crease=0, wdark=0.55); BL = (0.024, 0.056, 0.142); M.web = cloth('webcb', BL, 'webbing', stitch=(-0.0105, 0.0105), stitchc=(0.110, 0.180, 0.330), **w); M.web2 = cloth('web2cb', BL, 'webbing', **w); M.mol = cloth('molcb', BL, 'webbing', tack=0.038, **w)
    tp = cloth('tapc', C, 'canvas', p=0.0016, crease=0, fade=0.3, decals=[dict(img=dec('tape_mukade'), at=(0, 0.3520, 0.155), n=D, w=0.100, h=0.0286, rough=0.8, relief=0.0006, worn=0.1, depth=0.09)])
    T = R.panel([(0, 0.078), (0.220, 0.078), (0.232, 0.096), (0.230, 0.268), (0.176, 0.304), (0.132, 0.352), (0.116, 0.380), (0, 0.380)])
    def pouch(w=0.0480, h=0.216, d=0.042):
        s, t = R.sack(w, h, d, M.cl2, (0.006, 0.018)); L = R.lid(w, h, d, 0.045, blu); q = [s, L]; zf = d + 0.0060; n = 4
        for i in range(n):                                           # segments, each over the next one, its corners cut like the plates of the animal
            y1 = h / 2 - 0.016 - 0.0345 * i; y0 = y1 - 0.0415; P = both([(0, y0 - 0.002), (w * 0.26, y0), (w * 0.455, y0 + 0.010), (w * 0.480, y1), (0, y1)]); o = G.board(soften(P, 0.003), 0.0042, blu, bev=0.0015, step=0.0110, z=zf, dome=lambda x, y, y0=y0, y1=y1: 0.0062 * (y1 - y) / (y1 - y0) - 2.6 * x * x); q.append(o); to = G.tree(o); q.append(R.hem(to, [(x, y) for x, y in inset(soften(P, 0.003), 0.0038) if y < y1 - 0.006], closed=False)); q += [G.board([(sx * a, b) for a, b in ((w * 0.455, y0 + 0.008), (w * 0.60, y0 + 0.001), (w * 0.475, y0 + 0.020))][::sx], 0.0040, leg, bev=0.0008, step=0, z=zf + 0.001) for sx in (1, -1)]      # a leg at each side
        y = h / 2 - 0.016 - 0.0345 * 3; st = G.strip([(0, y + 0.004, zf + 0.0100), (0, y - 0.020, zf + 0.0125), (0, y - 0.044, zf + 0.0110), (0, y - 0.066, zf - 0.0005), (0, y - 0.090, zf - 0.0030)], 0.0200, M.web2, nrm=D, th=0.0026); q.append(st); b = sr(G, pl, 0.0200); [G.move(o, Matrix.Translation((0, y - 0.0380, zf + 0.0138)) @ R90) for o in b]; q += b
        return q
    for u in (-0.1325, -0.0795, -0.0265, 0.0265, 0.0795, 0.1325): put('pouch', pouch, R.fr(u, 0.1940, 0.0095, lean=0.25))
    bg = lambda: R.zipbag(0.108, 0.176, 0.054, (-0.052, -0.026, 0.000)); A = R.fr(0.2120, 0.1780, 0.0095); put('bag', bg, A); put('bag', None, MX @ A)
    o = G.board(rect(0.1700, 0.0400, 0.004, 3), 0.0030, M.pile, bev=0.0008, step=0.0120); G.drape(o, T, D, lift=0.0004, at=(0, 0.3500, 0)); t = G.tree(o); o = G.board(rect(0.1060, 0.0310, 0.003, 3), 0.0026, tp, bev=0.0007, step=0.0120); G.drape(o, t, D, lift=0.0004, at=(0, 0.3520, 0))
    R.straps(y=0.350, o=0.0135, w=0.050); R.behind(ys=0.170, big=0.036, w=0.036)
    for i in range(5):                                               # the back of the animal: segments of blue down the yoke, legs at both sides
        y1 = 0.366 - 0.0270 * i; y0 = y1 - 0.0340; w_ = 0.058 - 0.0035 * abs(i - 1.5); P = both([(0, y0 - 0.003), (w_ * 0.62, y0), (w_, y0 + 0.010), (w_ * 1.02, y1), (0, y1)]); o = G.board(soften(P, 0.004), 0.0046, blu, bev=0.0016, step=0.0115, z=0.0100, dome=lambda x, y, y0=y0, y1=y1: 0.0060 * (y1 - y) / (y1 - y0)); legs = [G.board([(sx * a, b) for a, b in ((w_ * 0.98, y0 + 0.008), (w_ + 0.026, y0 - 0.004), (w_, y0 + 0.022))][::sx], 0.0040, leg, bev=0.0010, step=0.0110, z=0.0110) for sx in (1, -1)]; G.wrap([o] + legs, lambda v: S.at(S.back(v.x, v.y), v.y, v.z))
    return G


# ------------------------------------------------------------------ 突撃チェストリグ「蜂巣」 (青): lids quilted in hexagons, two flat pouches below, a round one at each side
def rig_raider():
    C = SLATE; M = sewn('w', C, crease=0.0018, scuff=0.20, thread=(0.55, 0.36, 0.06)); blueweb(M, 'w'); blu = blues('w'); pl = poly('plw', (0.030, 0.032, 0.034)); R = Rg('rig_raider', 83, M, pl, cordm('cow', (0.33, 0.215, 0.045)), gain=0.86); G, put, S = R.G, R.put, R.S; hxm = cloth('hexw', (0.480, 0.270, 0.022), 'canvas', p=0.0019, rough=0.80, bump=0.0004, crease=0.0006, fade=0.6, fadec=(0.30, 0.245, 0.10), dirt=0.3, scuff=0.2)
    tp = cloth('tapw', C, 'canvas', p=0.0016, crease=0, fade=0.3, decals=[dict(img=dec('tape_hachi'), at=(0, 0.3560, 0.155), n=D, w=0.082, h=0.030, rough=0.8, relief=0.0006, worn=0.1, depth=0.09)])
    T = R.panel([(0, 0.088), (0.222, 0.088), (0.234, 0.106), (0.230, 0.272), (0.176, 0.304), (0.132, 0.352), (0.116, 0.382), (0, 0.382)])
    hexa = lambda r, cx, cy: [(cx + r * math.sin(TAU * k / 6), cy + r * math.cos(TAU * k / 6)) for k in range(6)]
    def comb(x0, x1, y0, y1, r, z, dome=None, keep=lambda x, y: True):
        """Cushions in a honeycomb; those over the edge are left out."""
        out = []; dx, dy = r * math.sqrt(3) * 1.09, r * 1.5 * 1.09; ny = int((y1 - y0) / dy) + 2; nx = int((x1 - x0) / dx) + 2; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        for j in range(-ny, ny + 1):
            for i in range(-nx, nx + 1):
                x, y = cx + (i + (j % 2) * 0.5) * dx, cy + j * dy
                if x - r * 0.86 < x0 or x + r * 0.86 > x1 or y - r < y0 or y + r > y1 or not keep(x, y): continue
                out.append(G.board(hexa(r, x, y), 0.0046, hxm, bev=0.0021, seg=3, step=0, z=z + (dome(x, y) if dome else 0), dens=1.1))
        return out
    def cell(r=0.0500, d=0.050):                                     # a pouch that is itself a cell of the comb: six-sided, with a six-sided lid
        o = G.board(hexa(r, 0, 0), d, M.cl2, bev=0.0075, seg=4, step=0.0110, dens=1.0, dome=lambda x, y: 0.0016 * math.sin(x * 120) * math.sin(y * 90)); k = hexa(r * 0.97, 0, 0); L = G.board(k, 0.0056, blu, bev=0.0022, seg=3, step=0.0110, z=d - 0.0006, dens=1.15, dome=lambda x, y: 0.0050 * (1 - (x * x + y * y) / (r * r))); tl = G.tree(L); q = [o, L, R.hem(tl, inset(k, 0.0056))]
        q += [G.board(hexa(r * 0.34, 0, r * 0.14), 0.0044, hxm, bev=0.0018, seg=3, step=0, z=d + 0.0092, dens=1.1)]; st = G.strip([(0, -r * y, 0.3) for y in (0.30, 0.50, 0.70, 0.86)], 0.0190, M.web2, tl, D, ds=0.008, th=0.0026); return q + [st]
    for u, y in [(0.0920 * k, 0.1800) for k in (-2, -1, 0, 1, 2)] + [(0.0920 * (k + 0.5), 0.2610) for k in (-2, -1, 0, 1)]: put('cell', cell, R.fr(u, y, 0.0095, lean=0.15))
    R.bar(T, 0.1060, -0.196, 0.196)
    o = G.board(rect(0.1700, 0.0400, 0.004, 3), 0.0030, M.pile, bev=0.0008, step=0.0120); G.drape(o, T, D, lift=0.0004, at=(0, 0.3520, 0)); t = G.tree(o); o = G.board(rect(0.0880, 0.0330, 0.003, 3), 0.0026, tp, bev=0.0007, step=0.0120); G.drape(o, t, D, lift=0.0004, at=(0, 0.3560, 0))
    R.straps(y=0.350, o=0.0135, w=0.050); tb = R.behind(ys=0.170, m=blu, half=[(0, 0.210), (0.050, 0.222), (0.1120, 0.262), (0.1120, 0.340), (0.066, 0.372), (0, 0.384)])
    for i, (a, b) in enumerate([(0, 0)] + [(math.cos(TAU * (k + 0.5) / 6), math.sin(TAU * (k + 0.5) / 6)) for k in range(6)]): o = G.board(hexa(0.0190, 0, 0), 0.0050, hxm if i == 0 else M.cl2, bev=0.0021, seg=3, step=0.010); G.drape(o, tb, BK, lift=0.0004, at=(0.0370 * math.sin(TAU * i / 6 + PI / 6) * (i > 0), 0.298 + 0.0370 * math.cos(TAU * i / 6 + PI / 6) * (i > 0), 0))
    return G


# ------------------------------------------------------------------ 大型レイドリグ「女郎蜘蛛」 (紫): two tiers of pouches, a spider of steel on the breast, its eight legs reach over them
def spider(G, m, e, s=1.0):
    """Body of the spider, flat on its back side; the legs come separately."""
    o = [G.soft((0, -0.0230 * s, 0.0075 * s), (0.0370 * s, 0.0530 * s, 0.0230 * s), m, r=0.0110 * s, res=0.0048, it=0, fold=0, hold=(), rxy=(0.016 * s, 0.018 * s), dens=1.3), G.soft((0, 0.0110 * s, 0.0055 * s), (0.0240 * s, 0.0230 * s, 0.0150 * s), m, r=0.0070 * s, res=0.0042, it=0, fold=0, hold=(), rxy=(0.009 * s, 0.009 * s), dens=1.3)]
    for q in (1, -1): o += [G.horn([(q * 0.0050 * s, 0.0200 * s, 0.006 * s), (q * 0.0085 * s, 0.0290 * s, 0.0085 * s), (q * 0.0030 * s, 0.0360 * s, 0.006 * s)], 0.0028 * s, 0.0007 * s, m, n=8, ds=0.003)] + [G.lathe([(r * s, 0), (r * 0.7 * s, r * 0.6 * s), (0, r * 0.85 * s)], (q * x * s, y * s, 0.0122 * s), 'z', e, seg=10, cap=False, sharp=80) for x, y, r in ((0.0035, 0.0165, 0.0021), (0.0078, 0.0145, 0.0015))]
    o.append(G.board([(x * s, y * s) for x, y in ((-0.0075, -0.0120), (0.0075, -0.0120), (0.0022, -0.0220), (0.0075, -0.0330), (-0.0075, -0.0330), (-0.0022, -0.0220))], 0.0016 * s, e, bev=0.0005, step=0, z=0.0186 * s, dens=1.3)); return o


def rig_spider():
    C = (0.034, 0.020, 0.052); M = sewn('s', C, web=(0.0155, 0.0140, 0.0190), pale=2.4, crease=0.0016, scuff=0.14, dirt=0.22, thread=(0.22, 0.12, 0.36)); M.bind = cloth('vbs', (0.078, 0.030, 0.175), 'canvas', p=0.0022, fade=0.5, fadec=(0.17, 0.088, 0.30), crease=0, stitch=(-0.0036, 0.0036), stitchc=(0.21, 0.13, 0.33)); st = steel('sts', (0.34, 0.33, 0.37), rough=0.28, patina=((0.070, 0.062, 0.085), 0.6)); gm = gunmetal('gms', (0.060, 0.056, 0.072)); vi = hard('vis', (0.240, 0.060, 0.520), rough=0.12, metal=0.35, wear=0, scratch=0, grain=0, dirt=0.05); bk = cloth('bks', (0.0150, 0.0135, 0.0185), 'cordura', p=0.0026, bump=0.0005, scuff=0.12, fade=0.5, fadec=(0.052, 0.046, 0.062), crease=0.0016, creasesc=24, dirt=0.2)
    R = Rg('rig_spider', 84, M, gm, cordm('cos', (0.155, 0.065, 0.310)), gain=0.90); G, put, S = R.G, R.put, R.S; T = R.panel([(0, 0.062), (0.228, 0.062), (0.242, 0.082), (0.238, 0.296), (0.196, 0.332), (0.142, 0.366), (0.124, 0.404), (0.100, 0.412), (0, 0.412)], bk)
    def mag(w=0.0745, h=0.140, d=0.040):
        s, t = R.sack(w, h, d, bk, (0.006, 0.016)); L = R.lid(w, h, d, 0.056, M.cl); k = soften(both([(0, h / 2 - 0.088), (w * 0.20, h / 2 - 0.082), (w * 0.47, h / 2 - 0.058), (w * 0.49, h / 2 - 0.012), (0, h / 2 - 0.012)]), 0.004); o = G.board(k, 0.0046, M.cl, bev=0.0016, step=0.0110, z=d + 0.0062, dome=lambda x, y: -2.4 * x * x); to = G.tree(o); q = [s, L, o, R.hem(to, [p for p in inset(k, 0.0048) if p[1] < h / 2 - 0.016], M.bind, 0.0082, closed=False)]
        sn = [G.lathe([(0.0085, 0), (0.0085, 0.0022), (0.0070, 0.0036), (0.0036, 0.0030), (0, 0.0030)], (0, 0, 0), 'z', st, seg=22, cap=False)]; shift(G, sn, (0, h / 2 - 0.0720, d + 0.0108)); q += sn; q += [G.strip([(0, h / 2 - 0.084, d + 0.0075), (0, h / 2 - 0.098, d + 0.0060), (0, h / 2 - 0.112, d + 0.0035)], 0.0180, M.web2, nrm=D, th=0.0026), R.hem(t, [(-w * 0.43, -h * 0.05), (-w * 0.43, -h * 0.43), (w * 0.43, -h * 0.43), (w * 0.43, -h * 0.05)], closed=False)]; return q
    for u in (-0.1980, -0.1188, -0.0396, 0.0396, 0.1188, 0.1980): put('mag', mag, R.fr(u, 0.1400, 0.0095, lean=0.15))
    def small(w=0.0620, h=0.088, d=0.032): s, t = R.sack(w, h, d, bk, (0.006, 0.014)); L = R.lid(w, h, d, 0.046, M.cl); tl = G.tree(L, s); return [s, L, R.hem(tl, [(-w * 0.43, h / 2 - 0.018), (-w * 0.43, h / 2 - 0.041), (w * 0.43, h / 2 - 0.041), (w * 0.43, h / 2 - 0.018)], M.bind, 0.0072, closed=False), *R.tongue(tl, 0, h / 2 - 0.022, -h * 0.40, 0.0175, h / 2 - 0.054, 0.0165)]
    for s in (1, -1): put('small', small, R.fr(s * 0.0345, 0.2640, 0.0095, lean=0.3))
    bag = lambda: R.zipbag(0.1020, 0.1020, 0.046, (-0.018,), m=M.cl); A = R.fr(0.1260, 0.2680, 0.0095, lean=0.2); put('bag', bag, A); put('bag', None, MX @ A)
    o = G.board(soften(both([(0, 0.3180), (0.060, 0.3200), (0.088, 0.3400), (0.092, 0.3860), (0.070, 0.4040), (0, 0.4060)]), 0.006), 0.0060, carbon_('cfs'), bev=0.0020, step=0.0110); G.drape(o, T, D, lift=0.0006); TC = G.tree(o); Q = inset(soften(both([(0, 0.3180), (0.060, 0.3200), (0.088, 0.3400), (0.092, 0.3860), (0.070, 0.4040), (0, 0.4060)]), 0.006), 0.0030); R.hem(TC, Q, vi, 0.0030)
    A = frame(G.on(TC, (0, 0.366, 0.5), D)[0] + Vector((0, 0, 0.0016)), (0, 0.06, 1)); [G.move(q, A) for q in spider(G, st, vi, 1.16)]; z0 = A.translation.z
    # eight legs: from the breast over the edge of the pouches, a claw at the end of each
    tw = twins(G); ALL = G.tree(*uniq(G), *tw); [bpy.data.objects.remove(o, do_unlink=True) for o in tw]
    for s in (1, -1):
        for P in ([(0.012, 0.3830), (0.042, 0.4050), (0.078, 0.4010), (0.104, 0.3720)], [(0.013, 0.3770), (0.050, 0.3860), (0.096, 0.3700), (0.150, 0.3180), (0.172, 0.2760)], [(0.013, 0.3710), (0.048, 0.3560), (0.072, 0.3180), (0.0745, 0.2620), (0.0790, 0.2160)], [(0.011, 0.3640), (0.026, 0.3380), (0.018, 0.3080), (0.0045, 0.2560), (0.0040, 0.2140)]):
            L = []
            for i, q in enumerate(smooth_path([(x, y, 0) for x, y in P], 0.008)): p, n = G.on(ALL, (s * q.x, q.y, 0.5), D); L.append(Vector((s * q.x, q.y, p.z + 0.0058)))
            for _ in range(10): L = [L[0]] + [Vector((b.x, b.y, max(b.z, (a.z + c.z) / 2))) for a, b, c in zip(L, L[1:], L[2:])] + [L[-1]]
            L[0].z = z0 + 0.008; L[-1].z -= 0.0045; G.horn(L, 0.0050, 0.0016, st, n=10, ds=0.007, flat=0.9); i = len(L) // 2; G.move(j := G.lathe([(0, -0.0050), (0.0050, -0.0030), (0.0056, 0), (0.0050, 0.0030), (0, 0.0050)], (0, 0, 0), 'y', st, seg=12, cap=False, sharp=70), frame(L[i], D, up=L[i + 1] - L[i - 1]))
    R.straps(y=0.376, o=0.0145, w=0.054, buck=lambda: ladder(G, st, 0.0270)); tb = R.behind(y0=0.205, y1=0.380, ys=0.140, w=0.036, big=0.036)
    # a web on the yoke behind
    for k in range(7): a = RAD(-160 + 23.5 * k + 0) ; P = [(0.0, 0.372), (0.16 * math.cos(a) * 0.55, 0.372 + 0.16 * math.sin(a) * 0.55), (0.150 * math.cos(a), 0.372 + 0.150 * math.sin(a))]; P = [(x, y) for x, y in P if abs(x) < 0.098 and y > 0.216]; len(P) > 1 and G.strip([S.at(S.back(x, y), y, 0.05) for x, y in even2(P, 0.01)], 0.0040, M.bind, tb, None, ds=0.0105, curve=False, th=0.0016)
    for r in (0.050, 0.088, 0.126):
        P = []
        for k in range(6):
            a, b = RAD(-160 + 23.5 * k), RAD(-160 + 23.5 * (k + 1))
            for i in range(6): t = i / 6; q = lerp(a, b, t); rr = r * (1 - 0.16 * math.sin(PI * t)); P.append((rr * math.cos(q), 0.372 + rr * math.sin(q)))
        P = [(x, y) for x, y in P if abs(x) < 0.097 and 0.216 < y < 0.366]; G.strip([S.at(S.back(x, y), y, 0.05) for x, y in P], 0.0036, M.bind, tb, None, ds=0.009, curve=False, th=0.0016)
    return G


def carbon_(n): from gear_plates import carbon; return carbon(n, (0.0120, 0.0115, 0.0150))


if __name__ == '__main__': main({k: v for k, v in globals().items() if k.startswith('rig_') and v.__module__ == '__main__'})
