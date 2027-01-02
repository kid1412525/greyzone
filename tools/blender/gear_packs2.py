# Backpacks, second group. Blender -b --factory-startup --python tools/blender/gear_packs2.py -- bp_raid [look] [S=2048]
# Own designs (no outside drawings). How far up the scale a pack stands can be told from across a field:
#   blue    sewn cloth and moulded plastic, one colour, slate webbing           山猫 · 大型遠征リュック
#   purple  a hard shell of carbon feathers edged in violet                     鴉
#   gold    leather and canvas on a brass frame, a gilt eagle with open wings   大鷲
#   red     a shape of its own, lacquer or cloth in red as one big face, a crest 轟鉄 · 金剛 · 氷雨 · 黒潮
# Written with the outside towards +z, x right, y up from the hips (shoulders at 0.52); the wearer's back is the plane z = 0. Turned to -z on export.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gear_kit import *
from gear_packs import lay, arch, shoulder, RAY
import gear_parts
from gear_plates import carbon

D = (0, 0, 1); BK = (0, 0, -1); full = gear_parts.plate                 # a plate with its whole edge in metal


def lacquer(name='uru', base=(0.225, 0.0084, 0.0102), **k): return hard(name, base, **{**dict(rough=0.36, metal=0.0, wear=0.55, wearc=(0.046, 0.022, 0.018), wearr=0.5, wearm=0.0, edge=0.0014, patina=((base[0] * 0.62, base[1] * 0.75, base[2] * 0.75), 0.55), scratch=0.45, grain=0.00022, grainsc=260, noisec=0.16, dirt=0.16, dirtc=(0.05, 0.02, 0.016), rvar=0.10, crackle=0.05), **k})
def zipper(name='zipq', c=(0.020, 0.020, 0.021)): return cloth(name, c, 'zip', fade=0.2, crease=0, bump=0.0011, p=0.0042)
def cordm(name, c): return cloth(name, c, 'lace', fade=0.5, crease=0, bump=0.0006)


class Pk:
    """A pack and what every pack is made of. M: cloths of sewn(), met: buckles, cord: zip pulls."""
    def __init__(self, name, seed, M, met, cord, zipm=None, gain=0.84):
        self.G = Gear(name, seed=seed, flip=True); self.G.gain = gain; self.M, self.met, self.cord, self.zip = M, met, cord, zipm or zipper(); self.put = Set(self.G)
    def bag(self, c, size, m, rxy=(0.034, 0.022), r=0.022, **k): o = self.G.soft(c, size, m, **{**dict(r=r, rxy=rxy, res=0.0115, slack=0.085, press=0.0010, rough=0.009, dens=1.0), **k}); return o, self.G.tree(o)
    def shell(self, c, size, m, r=0.02, rxy=None, shape=None, dens=1.0, res=0.0115):
        """Hard body. shape works in the places of the pack (not from the middle of the box)."""
        k = Vector(c); f = shape and (lambda x, y, z, p: shape(x, y, z, p + k) - k); o = self.G.soft(c, size, m, r=r, rxy=rxy, res=res, it=0, fold=0, hold=(), shape=f, dens=dens); return o, self.G.tree(o)
    def sew(self, t, P, m=None, w=0.0085, d=D, closed=False, **k): P = [(x, y, 0.5) if len(q) == 2 else q for q in P for x, y in [q[:2]]]; return self.G.strip(P + [P[0]] if closed else P, w, m or self.M.bind, t, d, ds=0.0105, curve=False, **k)
    def azip(self, t, cx, y0, y1, hw, r, w=0.0160, off=0.0125, d=D):
        """Arched zip between two rows of stitched edge."""
        for o in (off, -off): self.sew(t, [(cx + x, y) for x, y, _ in arch(hw + o, y0, y1 + o, max(0.008, r + o), 0)], w=0.0078, d=d)
        self.sew(t, [(cx + x, y) for x, y, _ in arch(hw, y0, y1, r, 0)], self.zip, w, d=d, lift=0.0014)
    def hzip(self, t, x0, x1, y, w=0.018, n=8): self.sew(t, [(lerp(x0, x1, i / n), y) for i in range(n + 1)], self.zip, w, lift=0.0012); self.sew(t, [(lerp(x0 - 0.002, x1 + 0.002, i / n), y + w * 0.66) for i in range(n + 1)], w=0.0085, lift=0.0016)
    def hang(self, t, p, d=D, tilt=0.0, L=0.058): q, n = self.G.on(t, p, d); self.put('pull', lambda: cords(self.G, self.met, self.cord, L), lay(t, q, n, L, tilt, d))
    def on(self, t, p, d=D, up=(0, 1, 0), lift=0.0006): q, n = self.G.on(t, p, d); return frame(q + n * lift, n, up)
    def box(self, t, p, d=D, lift=0.0024): self.put('boxx', lambda: self.G.boxx(0.019, 0.019, self.M.thr), self.on(t, p, d, lift=lift))
    def tri(self, w, r=0.0034): return lambda: slide(self.G, self.met, w + 0.001, r, 0.028, 0.0040)
    def round(self, t, y, hw, zs, w=0.028, m=None, buck=True, side=True, taut=40, drop=0.010, key=''):
        """Compression strap from the back round both sides to a buckle in the middle of the front."""
        G, m = self.G, m or self.M.web; L = [(hw + 0.05, y + drop, 0.014), (hw + 0.05, y + drop * 0.7, zs * 0.4), (hw + 0.04, y + drop * 0.3, zs * 0.8), (hw * 0.75, y, zs + 0.1), (hw * 0.4, y, zs + 0.15), (0, y, zs + 0.15)]; P = [Vector(p) for p in L]; P += [Vector((-p.x, p.y, p.z)) for p in reversed(P[:-1])]
        st = G.strip(P, w, m, t, RAY(zs * 0.42), ds=0.0105, taut=taut, lift=0.0014, th=0.0024); ts = G.tree(st)
        if buck: self.put('sr' + key, lambda: sr(G, self.met, w), self.on(ts, (0, y, 0), lift=0.0010))
        if side:
            for s in (1, -1): self.put('tri' + key, self.tri(w), self.on(ts, (0.4 * s, y + drop * 0.5, zs * 0.50), (s, 0, 0)))
        return ts
    def down(self, t, x, ys, w=0.026, m=None, d=D, buck=None, taut=12, **k):
        """Strap straight down the front at x through the heights ys; buck: height of its buckle."""
        st = self.G.strip([(x, y, 0.5) for y in ys], w, m or self.M.web, t, d, ds=0.0105, taut=taut, lift=0.0016, th=0.0024, **k); ts = self.G.tree(st)
        if buck is not None: self.put(f'srd{w}', lambda: sr(self.G, self.met, w), self.on(ts, (x, buck, 0.5), lift=0.0010) @ R90)
        return ts
    def handle(self, y, x=0.050, z=0.022, h=0.034, m=None, w=0.026): self.G.strip([(-x, y - 0.012, z + 0.003), (-x * 0.94, y + h * 0.45, z), (-x * 0.5, y + h * 0.95, z), (0, y + h, z), (x * 0.5, y + h * 0.95, z), (x * 0.94, y + h * 0.45, z), (x, y - 0.012, z + 0.003)], w, m or self.M.web, nrm=lambda t: (-math.cos(PI * t), math.sin(PI * t) + 0.15, 0), th=0.0080, edge=0.0024)

    def back(self, w, y0, y1, m=None, th=0.022, mid=None):
        """The side against the back: a stiff panel with two pairs of mesh cushions and an open channel."""
        G, M = self.G, self.M; turn = Matrix.Rotation(PI, 4, 'Y'); pl = lambda P, t, mt, **k: G.move(G.board(soften(P, k.pop('r', 0.02)), t, mt, **{**dict(bev=0.007, seg=4, step=0.0135, dens=0.9), **k}), turn)
        pl([(-w, y0), (w, y0), (w * 1.02, lerp(y0, y1, 0.7)), (w * 0.82, y1), (-w * 0.82, y1), (-w * 1.02, lerp(y0, y1, 0.7))], 0.006, m or M.cl2, bev=0.0025, step=0.02, dens=0.6); ym = lerp(y0, y1, 0.52)
        for P in ([(0.016, y0 + 0.012), (w * 0.88, y0 + 0.012), (w * 0.95, y0 + 0.07), (w * 0.95, ym - 0.040), (w * 0.72, ym - 0.008), (0.016, ym - 0.008)], [(0.016, ym + 0.008), (w * 0.72, ym + 0.008), (w * 0.95, ym + 0.030), (w * 0.94, lerp(ym, y1, 0.72)), (w * 0.72, y1 - 0.014), (0.016, y1 - 0.014)]): G.mir(pl(P, th, M.mesh, r=0.026, bev=0.009, dens=1.0))
        G.strip([(0, y1 - 0.02, -0.0066), (0, ym, -0.0068), (0, y0 + 0.02, -0.0066)], 0.026, M.web2, nrm=BK, ds=0.02)
    def harness(self, foot, outer=None, cover=None, width=0.056, thick=0.018, top=0.515, x0=0.082, lift=None, pin=None, w2=0.0265):
        """Shoulder straps; foot = (x, y, z) on the pack where their webbing is sewn. Chest strap with its buckle."""
        G, M, met = self.G, self.M, self.met; pts = [(x0 - 0.008, top - 0.036, -0.004), (x0, top + 0.002, -0.024), (x0 + 0.007, top + 0.012, -0.070), (x0 + 0.015, top - 0.016, -0.115), (x0 + 0.023, top - 0.088, -0.142), (x0 + 0.032, top - 0.172, -0.143), (x0 + 0.044, top - 0.250, -0.127), (x0 + 0.054, top - 0.295, -0.108)]
        at, tp = shoulder(G, self.put, pts, width, thick, outer or M.cl, M.mesh, M.bind, M.web2, cover or M.cl2, pin or (lambda: dring(G, met, 0.028, 0.0026)), M.thr); e0 = Vector(pts[-1]); f = Vector(foot)
        lk = slide(G, met, w2 + 0.002, 0.0027, 0.028, 0.003); G.move(lk, frame(e0 + Vector((0.003, -0.017, 0)), (0.1, 0.25, -1), up=(-0.16, 1, 0.25)) @ R90); [G.mir(o) for o in lk]
        G.mir(G.strip([e0 + Vector((0, 0.011, -0.005)), e0 + Vector((0.010, -0.048, 0.036)), e0.lerp(f, 0.72) + Vector((0.010, -0.012, -0.004)), f + Vector((0.000, 0.000, -0.003))], w2, M.web, nrm=(0.2, -0.5, -1), th=0.0026)); G.mir(G.strip([e0 + Vector((0.003, -0.018, -0.008)), e0 + Vector((0.008, -0.056, -0.014)), e0 + Vector((0.009, -0.088, -0.011))], w2, M.web, nrm=(0.2, -0.2, -1), th=0.0024))
        o = G.board(soften([(-0.021, -0.020), (0.021, -0.020), (0.017, 0.022), (-0.017, 0.022)], 0.003), 0.0050, M.web2, bev=0.0012, step=0); G.move(o, frame(f + Vector((0, 0, 0.001)), (0.35, -0.3, -1), up=(0.05, 1, -0.3))); G.mir(o)
        if lift: q = at(0.16, 0.011); G.mir(G.strip([q, q + Vector((0, 0.022, 0.012)), (x0 + 0.008, lift[0] + 0.006, lift[1] - 0.016), (x0 + 0.008, lift[0], lift[1])], 0.022, M.web, nrm=(0, 1, -0.9), th=0.0022))
        q = at(0.63, thick / 2 + 0.006); zz, yy = q.z - 0.002, q.y; G.strip([(-q.x, yy, zz), (-0.05, yy, zz - 0.003), (0, yy, zz - 0.003), (0.05, yy, zz - 0.003), (q.x, yy, zz)], 0.022, M.web, nrm=BK); self.put('srcs', lambda: sr(G, met, 0.022), frame((0, yy, zz - 0.0035), BK))
        for s in (1, -1): self.put('slcs', lambda: slide(G, met, 0.022, 0.0022, 0.016, 0.003), frame((s * 0.050, yy, zz - 0.003), BK))
        self.at = at; return at, tp
    def hips(self, x, outer=None, pouch=True, h=0.130, z0=0.0):
        """Hip belt, tied to the lower corners of the pack at x."""
        G, M, met = self.G, self.M, self.met; outer = outer or M.cl; hp = [(0.150, 0.048, 0.000), (0.176, 0.040, -0.040), (0.187, 0.030, -0.100), (0.180, 0.020, -0.165), (0.148, 0.013, -0.218), (0.105, 0.010, -0.246)]; HP = smooth_path(hp, 0.01); n = len(HP) - 1; cc = Vector((0.03, 0.03, -0.11)); ix = lambda t: min(n, max(0, round(t * n))); tap = lambda t: 1.05 - 0.45 * max(0, t - 0.5) * 2
        def hn(t): i = ix(t); d = (HP[min(n, i + 1)] - HP[max(0, i - 1)]).normalized(); q = d.cross(Vector((0, 1, 0))); return q if q.dot(HP[i] - cc) > 0 else -q
        e = G.pad(hp, h, 0.024, outer, hn, taper=tap, m2=M.mesh, dens=0.85, puff=0.10); G.mir(e); t_ = G.tree(e)
        for o in (-h * 0.38, h * 0.38): G.mir(G.strip([HP[ix(u)] + hn(u) * 0.03 + Vector((0, o * tap(u), 0)) for u in (lerp(0.05, 0.93, i / 20) for i in range(21))], 0.0085, M.bind, t_, ds=0.011, curve=False))
        G.mir(G.strip([HP[ix(u)] + hn(u) * 0.03 for u in (lerp(0.06, 0.95, i / 20) for i in range(21))], 0.030, M.web2, t_, ds=0.0105, curve=False, bulge=(0.036, 0.0018)))
        if pouch:
            A = frame(HP[ix(0.48)] + hn(0.48) * 0.028, hn(0.48)); pc = G.soft((0, 0, 0), (0.120, 0.096, 0.042), outer, r=0.014, rxy=(0.016, 0.016), res=0.0105, slack=0.08, press=0.0009, shape=lambda x, y, z, p: Vector((p.x, p.y, p.z - 0.010 * x * x))); tp = G.tree(pc); H = [pc, G.strip([(-0.050, 0.022, 0.3), (0, 0.023, 0.3), (0.050, 0.022, 0.3)], 0.017, self.zip, tp, D, ds=0.010, lift=0.001), G.strip([(x_, y_, 0.3) for x_, y_ in rrect(0.104, 0.080, 0.014, 4)], 0.0072, M.bind, tp, D, ds=0.010, curve=False)]; [G.move(o, A) for o in H]; [G.mir(o) for o in H]
            q, nn = G.on(tp, (0.030, 0.021, 0), D); self.put('pull', lambda: cords(G, met, self.cord, 0.058), A @ frame(q + nn * 0.003, nn)); self.put('pull', None, MX @ A @ frame(q + nn * 0.003, nn))
        zb = -0.255; G.strip([(-0.125, 0.011, zb + 0.022), (-0.08, 0.010, zb + 0.006), (0, 0.010, zb), (0.08, 0.010, zb + 0.006), (0.125, 0.011, zb + 0.022)], 0.040, M.web2, nrm=BK, th=0.0034); self.put('srb', lambda: sr(G, met, 0.040), frame((0, 0.010, zb - 0.003), BK))
        G.mir(G.strip([(x - 0.008, 0.050, z0 + 0.010), (max(x, 0.168) + 0.004, 0.048, z0 - 0.018), (0.1930, 0.044, -0.048), (0.1965, 0.040, -0.080)], 0.030, M.web, nrm=lambda t: (0.5 + t, 0, -0.9 + 0.6 * t), th=0.0030)); A = frame((0.1940, 0.0440, -0.050), (1, 0, -0.30)); self.put('tt', self.tri(0.030), A); self.put('tt', None, MX @ A)


def outline(P, s=1.0, m=1): Q = [(m * x * s, y * s) for x, y in P]; return Q if m > 0 else Q[::-1]


# ------------------------------------------------------------------ 大型強襲リュック「山猫」 (青): tall lid with two ears, two stacked pockets, crossed compression straps
def bp_raid():
    C = SLATE; M = sewn('r', C, crease=0.0024, scuff=0.22); blueweb(M, 'r'); blu = blues('r', crease=0.0024); grn = cloth('grnr', (0.046, 0.060, 0.032), 'cordura', p=0.0024, bump=0.0005, wdark=0.55, scuff=0.24, fade=0.5, fadec=(0.13, 0.155, 0.09), crease=0.0024, creasesc=20, dirt=0.28, noisec=0.28); pl = poly('plr', (0.030, 0.034, 0.038)); P = Pk('bp_raid', 71, M, pl, cordm('cor', (0.055, 0.085, 0.115)), gain=0.86); G, put = P.G, P.put
    o, T = P.bag((0, 0.222, 0.090), (0.310, 0.460, 0.180), M.cl2, (0.030, 0.034), r=0.030, pin=0.8)
    def ears(x, y, z, p): return Vector((p.x * (1 + 0.02 * max(0, -y)), p.y + (0.034 * ease_((abs(x) - 0.45) / 0.5) - 0.010) * max(0, y) * (0.45 + 0.55 * (z < 0.4)) - 0.030 * max(0, (z + 0.2) / 1.2) ** 2 * (y > -0.9), p.z))
    lid, TL = P.bag((0, 0.452, 0.100), (0.318, 0.130, 0.232), grn, None, r=0.030, hold=(), pin=0.6, shape=ears); TA = G.tree(o, lid)
    P.sew(TL, [(s * 0.01 * i, 0.410) for s, i in [(1, k) for k in range(-15, 16)]], w=0.0100, th=0.0026); q_, n_ = G.on(TL, (0, 0.4480, 0.5), D); tg = cloth('tagr', C, 'canvas', p=0.0018, crease=0, fade=0.3, decals=[dict(img=dec('patch_lynx'), at=tuple(q_), n=tuple(n_), w=0.078, h=0.0558, rough=0.75, relief=0.0014, worn=0.08, depth=0.1, ncos=0.2)]); q = G.board(rect(0.082, 0.060, 0.005, 3), 0.0030, tg, bev=0.0009, step=0.009); G.drape(q, TL, tuple(n_), lift=0.0004, at=tuple(q_))
    for s in (1, -1):                                                # two pricked ears on the lid, blue inside
        E_ = [(-0.040, -0.030), (0.040, -0.030), (0.034, 0.012), (0.014, 0.060), (0.004, 0.064), (-0.022, 0.030)]; E_ = E_ if s > 0 else mirx(E_); e = G.board(soften(E_, 0.008), 0.0300, grn, bev=0.0110, seg=4, step=0.0110, dome=lambda x, y: 0.0030 * math.sin(y * 70)); f = G.board(soften([(x * 0.62, y * 0.66 + 0.004) for x, y in E_], 0.005), 0.0040, blu, bev=0.0016, step=0.0110, z=0.0290); A = frame((s * 0.112, 0.5180, 0.060), (s * 0.20, 0.10, 1), up=(s * 0.16, 1, -0.05)); [G.move(q, A) for q in (e, f)]
    for s in (1, -1): P.sew(TL, [(s * 0.3, y, z) for y, z in ((0.420, 0.02), (0.418, 0.08), (0.415, 0.14), (0.414, 0.19))], d=(s, 0, 0)); P.sew(TL, [(s * x, y) for x, y in ((0.055, 0.492), (0.075, 0.455), (0.090, 0.418))], w=0.0078)
    a, ta = P.bag((0, 0.305, 0.205), (0.240, 0.150, 0.066), blu, (0.030, 0.014), dens=1.1); P.azip(ta, 0, 0.262, 0.362, 0.098, 0.026); [P.hang(ta, (dx, 0.364, 0.5), D, tl) for dx, tl in ((-0.010, 0.06), (0.006, -0.08))]; molle(G, ta, M.mol, -0.078, 0.078, 0.322, w=0.024, pitch=0.039); molle(G, ta, M.mol, -0.078, 0.078, 0.284, w=0.024, pitch=0.039)
    b, tb = P.bag((0, 0.122, 0.222), (0.264, 0.196, 0.098), blu, (0.040, 0.026), r=0.028, dens=1.1); P.azip(tb, 0, 0.060, 0.198, 0.110, 0.034); [P.hang(tb, (dx, 0.200, 0.5), D, tl) for dx, tl in ((-0.014, 0.05), (0.004, -0.06))]
    for y in (0.140, 0.100, 0.060): molle(G, tb, M.mol, -0.084, 0.084, y, w=0.024, pitch=0.042)
    sb = G.soft((0.166, 0.170, 0.088), (0.056, 0.250, 0.132), blu, r=0.018, res=0.0110, slack=0.09, press=0.0011, hold=(), rough=0.010, pin=0.75, shape=lambda x, y, z, p: Vector((p.x, p.y + 0.012 * max(0, y) * -z, p.z))); G.mir(sb); ts = G.tree(sb); G.mir(P.sew(ts, [(0.4, 0.286 - 0.10 * (z - 0.088), z) for z in (0.030, 0.06, 0.09, 0.12, 0.146)], w=0.012, d=(1, 0, 0)))
    SB2 = G.tree(o, lid, a, b, sb)
    P.round(SB2, 0.392, 0.155, 0.21, buck=False, side=False, drop=0.0) if 0 else None
    for s in (1, -1):                                                # the crossed straps of the sides
        for y0, y1 in ((0.360, 0.235), (0.215, 0.085)):
            L = [(0.34 * s, y0, 0.016), (0.34 * s, lerp(y0, y1, 0.35), 0.075), (0.34 * s, lerp(y0, y1, 0.7), 0.130), (0.20 * s, y1 + 0.004, 0.215), (0.112 * s, y1, 0.40)]; st = G.strip(L, 0.025, M.web, SB2, RAY(0.08), ds=0.0105, taut=45, lift=0.0016, th=0.0024); put('trx', P.tri(0.025), P.on(G.tree(st), (0.4 * s, lerp(y0, y1, 0.42), 0.085), (s, 0, 0), up=(0, 1, 0.9)))
    for s in (1, -1): td = P.down(TA, s * 0.1300, (0.508, 0.480, 0.440, 0.410), buck=None); P.down(T, s * 0.1380, (0.398, 0.380, 0.340, 0.250), w=0.025, taut=30); put('srl', lambda: sr(G, pl, 0.025), P.on(G.tree(lid), (s * 0.1330, 0.4000, 0.5), lift=0.0060) @ R90)
    P.handle(0.512, x=0.046); P.back(0.142, 0.020, 0.470); P.harness((0.140, 0.055, 0.004), cover=M.cl2)
    return G


# ------------------------------------------------------------------ 大型遠征リュック (青): mountain pack, rolled mat below, floating lid, long side pockets, hip belt
def bp_large():
    C = (0.050, 0.072, 0.096); M = sewn('l', C, web=(0.030, 0.034, 0.038), weave='ripstop', p=0.0022, crease=0.0028, scuff=0.26); M2 = sewn('l2', (0.190, 0.140, 0.078), crease=0.0026, scuff=0.3); pl = poly('pll', (0.032, 0.033, 0.034)); P = Pk('bp_large', 72, M, pl, cordm('col', (0.24, 0.17, 0.08)), gain=0.84); G, put = P.G, P.put
    o, T = P.bag((0, 0.205, 0.108), (0.330, 0.460, 0.206), M.cl, (0.052, 0.040), r=0.046, pin=0.75, slack=0.12, res=0.0122)
    lid, TL = P.bag((0, 0.482, 0.106), (0.346, 0.100, 0.258), M.cl, None, r=0.044, hold=(), pin=0.55, slack=0.11, shape=lambda x, y, z, p: Vector((p.x * (1 - 0.05 * max(0, y)), p.y + 0.014 * (1 - x * x) * max(0, y) - 0.030 * max(0, z) ** 2, p.z))); TA = G.tree(o, lid)
    sk = G.soft((0, 0.418, 0.108), (0.300, 0.060, 0.190), M2.cl2, r=0.026, res=0.0120, hold=(), slack=0.16, press=0.0012, rough=0.014, pin=0.4, fold=0.016)     # the throat under the lid
    P.hzip(TL, -0.120, 0.120, 0.474, n=12); [P.hang(TL, (dx, 0.472, 0.5), D, tl) for dx, tl in ((-0.100, 0.05), (0.096, -0.06))]
    b, tb = P.bag((0, 0.198, 0.236), (0.240, 0.290, 0.078), M.cl2, (0.060, 0.030), r=0.026, slack=0.11, dens=1.1); P.azip(tb, 0, 0.110, 0.318, 0.096, 0.052); [P.hang(tb, (dx, 0.320, 0.5), D, tl) for dx, tl in ((-0.012, 0.05), (0.006, -0.06))]; lb = G.board(rect(0.090, 0.034, 0.003, 3), 0.0022, cloth('labl', (0.030, 0.034, 0.038), 'plain', crease=0, fade=0.2, decals=[dict(img=dec('tape_kai'), at=(0, 0.240, 0.30), n=D, w=0.088, h=0.031, rough=0.8, relief=0.0005, worn=0.1, depth=0.3)]), bev=0.0006, step=0.011); G.drape(lb, tb, D, lift=0.0004, at=(0, 0.240, 0))
    for s in (1, -1): P.sew(tb, [(s * 0.060, 0.200), (s * 0.062, 0.150), (s * 0.066, 0.075)], w=0.0078); G.strip([(s * 0.060, y, 0.5) for y in (0.190, 0.160, 0.130, 0.100, 0.072)], 0.022, M.mol, tb, D, bulge=(0.029, 0.0026), ds=0.0073, curve=False)
    sb = G.soft((0.196, 0.196, 0.108), (0.076, 0.300, 0.150), M.cl2, r=0.030, res=0.0118, slack=0.10, press=0.0012, hold=(), rough=0.011, pin=0.7); G.mir(sb); ts = G.tree(sb); G.mir(P.sew(ts, [(0.5, y, z) for y, z in ((0.090, 0.108), (0.20, 0.108), (0.300, 0.108), (0.335, 0.108))], P.zip, 0.0165, d=(1, 0.1, 0), lift=0.0014)); [G.mir(P.sew(ts, [(0.5, y, 0.108 + dz) for y in (0.090, 0.16, 0.24, 0.335)], w=0.0078, d=(1, 0.1, 0))) for dz in (0.0130, -0.0130)]
    q, n = G.on(ts, (0.5, 0.318, 0.108), (1, 0, 0)); [put('pull', None, A) for A in (frame(q + n * 0.003, n), MX @ frame(q + n * 0.003, n))]; AL = G.tree(o, b, sb)
    for y in (0.300, 0.130): P.round(AL, y, 0.225, 0.20, w=0.025, buck=False, taut=40, drop=0.004) if 0 else None
    for s in (1, -1):
        for y in (0.290, 0.120): st = G.strip([(0.34 * s, y, 0.020), (0.34 * s, y, 0.070), (0.34 * s, y, 0.14), (0.22 * s, y, 0.24), (0.150 * s, y, 0.40), (0.112 * s, y, 0.40)], 0.025, M.web, AL, RAY(0.10), ds=0.0105, taut=35, lift=0.0016, th=0.0024); put('trl', P.tri(0.025), P.on(G.tree(st), (0.5 * s, y, 0.075), (s, 0, 0)))
        x = s * 0.1180; P.down(TA, x, (0.548, 0.520, 0.480, 0.452), w=0.025); P.down(AL, x * 1.10, (0.440, 0.400, 0.345, 0.300), w=0.025, taut=30); put('srl', lambda: sr(G, pl, 0.025), P.on(TA, (x * 1.04, 0.4460, 0.5), lift=0.0100) @ R90)
    roll = G.soft((0, -0.062, 0.140), (0.430, 0.130, 0.140), M2.cl, r=0.060, res=0.0120, slack=0.10, press=0.0013, pin=0.5, hold=(), rough=0.012); tr = G.tree(roll); ring = lambda x, n_=26: [(x, -0.062 + 0.14 * math.cos(TAU * i / n_ + 2.4), 0.140 + 0.14 * math.sin(TAU * i / n_ + 2.4)) for i in range(n_ + 1)]
    for s in (1, -1):
        spiral = [(s * 0.2145, -0.062 + (0.010 + 0.0060 * k / 6) * math.cos(k / 6 * 2.1), 0.140 + (0.010 + 0.0060 * k / 6) * math.sin(k / 6 * 2.1)) for k in range(46)]; G.strip(spiral, 0.006, M2.bind, tr, (s, 0, 0), ds=0.007, th=0.0022)
        st = G.strip(ring(s * 0.105), 0.0285, M.web, tr, lambda p: (0, p[1] + 0.062, p[2] - 0.140), ds=0.0110, curve=False, lift=0.0014, th=0.0024); put('tr', P.tri(0.0285), P.on(G.tree(st), (s * 0.105, -0.048, 0.5)) @ R90); P.sew(tr, ring(s * 0.190), M2.bind, 0.010, d=lambda p: (0, p[1] + 0.062, p[2] - 0.140)); G.strip([(s * 0.105, 0.016, 0.155), (s * 0.105, -0.002, 0.150), (s * 0.105, -0.010, 0.140)], 0.0285, M.web, nrm=D, th=0.0026)
    P.handle(0.536, x=0.040, z=0.006); P.back(0.148, -0.010, 0.480); P.harness((0.150, 0.060, 0.006), width=0.060, thick=0.021, lift=(0.530, 0.010)); P.hips(0.150)
    return G


# ------------------------------------------------------------------ カーボンシェルパック「鴉」 (紫): feathers of carbon edged in violet, a raven's head on the keel
def raven(G, m, e, s=1.0):
    H = [(-0.0300, -0.0200), (-0.0200, 0.0060), (-0.0060, 0.0190), (0.0100, 0.0200), (0.0210, 0.0130), (0.0300, 0.0080), (0.0480, -0.0030), (0.0520, -0.0110), (0.0440, -0.0080), (0.0270, -0.0040), (0.0240, -0.0120), (0.0120, -0.0190), (0.0080, -0.0340), (0.0000, -0.0240), (-0.0060, -0.0400), (-0.0120, -0.0260), (-0.0220, -0.0390), (-0.0220, -0.0230)]
    return [G.board(outline(H, s), 0.0034 * s, m, bev=0.0010, seg=2, step=0, sharp=28), G.board(outline([(0.0250, 0.0075), (0.0470, -0.0045), (0.0270, -0.0015)], s), 0.0012 * s, m, bev=0.0004, step=0, z=0.0032 * s), *shift(G, [G.lathe([(0.0026 * s, 0), (0.0022 * s, 0.0010), (0, 0.0014)], (0, 0, 0), 'z', e, seg=12, cap=False)], (0.0120 * s, 0.0085 * s, 0.0032 * s))]


def bp_carbon():
    C = (0.046, 0.022, 0.082); M = sewn('k', C, web=(0.016, 0.014, 0.020), pale=2.0, crease=0.0018, scuff=0.12, dirt=0.2); cf = carbon('cfk', (0.0400, 0.0330, 0.0560), rough=0.40, metal=0.10); vi = hard('viok', (0.250, 0.098, 0.520), rough=0.36, metal=0.85, wear=0.5, wearc=(0.42, 0.28, 0.62), wearr=0.2, edge=0.0010, scratch=0.3, dirt=0.15); ti = hard('tik', (0.56, 0.53, 0.62), rough=0.42, metal=0.35, wear=0.5, wearc=(0.75, 0.73, 0.80), scratch=0.3, dirt=0.1); gm = gunmetal('gmk', (0.050, 0.047, 0.060))
    P = Pk('bp_carbon', 73, M, gm, cordm('cok', (0.125, 0.052, 0.240)), gain=0.88); G, put = P.G, P.put
    o, T = P.bag((0, 0.222, 0.070), (0.314, 0.500, 0.140), M.cl, (0.070, 0.050), r=0.030, pin=0.85, slack=0.05)
    wd = lambda y: curve([(-0.030, 0.108), (0.05, 0.142), (0.20, 0.156), (0.36, 0.150), (0.44, 0.128), (0.500, 0.080)], y); dz = lambda y: curve([(-0.030, 0.150), (0.05, 0.188), (0.20, 0.206), (0.34, 0.196), (0.44, 0.166), (0.500, 0.130)], y)
    sh, ts = P.shell((0, 0.232, 0.150), (0.300, 0.516, 0.110), M.cl2, r=0.030, shape=lambda x, y, z, p: Vector((x * wd(p.y) * (1.0 if z < 0.9 else 0.92), p.y, 0.105 + (dz(p.y) - 0.112) * (z + 1) / 2 * (1 - 0.26 * abs(x) ** 1.6)))); wall = lambda x, y: G.on(ts, (max(-0.92 * wd(y), min(0.92 * wd(y), x)), max(0.0, min(0.478, y)), 0.5), D)[0].z
    surf = lambda x, y: 0.0025 + sum(wall(x + a, y + b) for a, b in ((0, 0), (0.016, 0), (-0.016, 0), (0, 0.02), (0, -0.02))) / 5
    # five tiers of feathers, the upper ones over the lower ones, and the keel between the two wings
    for i, (y, L, n) in enumerate(((0.030, 0.100, 3), (0.112, 0.118, 3), (0.196, 0.122, 3), (0.280, 0.118, 3), (0.360, 0.100, 2))):
        for j in range(n):
            f = (j + 0.5) / n; w = wd(y + 0.02) * 1.02 / n; x0, x1 = w * j + 0.010, w * (j + 1) + 0.006; yt, yb = y + L * 0.74 - 0.010 * j, y - L * 0.38 + 0.020 * j; X = lambda a: lerp(x0, x1, a); Q = [(X(0.0), yb + 0.030), (X(0.30), yb + 0.008), (X(0.62), yb), (X(0.90), yb + 0.022), (X(1.0), yb + 0.050), (X(0.98), yt - 0.012), (X(0.80), yt), (X(0.10), yt)]
            for q in full(G, Q, cf, th=0.0044, z=0.0040 + 0.0016 * (j % 2), trim=vi, tw=0.0046, hi=0.0034, r=0.006, bev=0.0014, step=0.0150, tin=0.0003, dens=1.15, dome=lambda x, yy, yt=yt, yb=yb: 0.0120 * (yt - yy) / (yt - yb)): G.wrap(q, lambda v: Vector((v.x, v.y, surf(v.x, v.y) + v.z))); G.mir(q)
    kl = [(-0.020, 0.452), (0.020, 0.452), (0.0235, 0.380), (0.0190, 0.160), (0.0130, 0.020), (0, -0.010), (-0.0130, 0.020), (-0.0190, 0.160), (-0.0235, 0.380)]
    for q in full(G, kl, cf, th=0.0060, z=0.0180, trim=vi, tw=0.0046, hi=0.0034, r=0.005, bev=0.0018, step=0.0130, tin=0.0003, dome=lambda x, y: 0.0080 * max(0, 1 - abs(x) / 0.022)): G.wrap(q, lambda v: Vector((v.x, v.y, surf(v.x, v.y) + v.z)))
    cap = [(0, 0.404), (0.056, 0.412), (0.082, 0.446), (0.064, 0.484), (0.030, 0.502), (0, 0.504)]
    for q in full(G, both(cap), cf, th=0.0052, z=0.0290, trim=vi, tw=0.0050, hi=0.0034, r=0.006, bev=0.0018, step=0.0130, tin=0.0003, dome=lambda x, y: -0.030 * max(0, (y - 0.47) / 0.034) ** 2): G.wrap(q, lambda v: Vector((v.x, v.y, surf(v.x, v.y) + v.z)))
    A = frame((-0.006, 0.4560, surf(0, 0.456) + 0.0345), (0, 0.18, 1)); [G.move(q, A) for q in raven(G, ti, vi, 1.06)]
    P.sew(T, [(x * 1.0, y, z) for x, y, z in arch(0.30, 0.070, 0.50, 0.10, 0.086)], P.zip, 0.0160, d=lambda p: (p[0], max(0, p[1] - 0.40) * 3, 0), lift=0.0014); [P.sew(T, arch(0.30, 0.060, 0.50, 0.10, 0.086 + q), w=0.0080, d=lambda p: (p[0], max(0, p[1] - 0.40) * 3, 0)) for q in (-0.0130, 0.0130)]
    for s in (1, -1):
        P.hang(T, (0.3 * s, 0.395, 0.088), (s, 0, 0))
        for y in (0.130, 0.300): G.strip([(0.3 * s, y, 0.012), (0.3 * s, y, 0.05), (0.3 * s, y, 0.090), (0.3 * s, y, 0.118)], 0.026, M.web, G.tree(o, sh), (s, 0, 0), ds=0.0105, taut=30, lift=0.0030, th=0.0024); q, n = G.on(G.tree(o, sh), (0.3 * s, y, 0.072), (s, 0, 0)); put('hk', lambda: [*slide(G, vi, 0.027, 0.0034, 0.026, 0.0046, bar=False), G.board(rect(0.016, 0.022, 0.003, 3), 0.0050, gm, bev=0.0016, step=0, z=0.0020)], frame(q + n * 0.0050, n))
    P.handle(0.470, x=0.042, z=0.030, h=0.040); P.back(0.138, 0.000, 0.462); P.harness((0.134, 0.050, 0.004), outer=M.cl, cover=M.cl2, pin=lambda: dring(G, vi, 0.028, 0.0028))
    return G


# ------------------------------------------------------------------ 背負子式フレームパック「大鷲」 (金): canvas and leather on a brass frame, a gilt eagle over the lid
def eagle(G, m, e, s=1.0):
    """Eagle from the front with its wings open: three layers of feathers, body with a fanned tail, head turned aside."""
    out = []; R = lambda a, x, y: (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a))
    for q in (1, -1):
        for lay_, (n, L0, L1, a0, a1, w, z) in enumerate(((7, 0.066, 0.046, 14, -74, 0.0068, 0.0), (6, 0.046, 0.034, 20, -70, 0.0060, 0.0016), (5, 0.030, 0.022, 26, -64, 0.0056, 0.0032))):
            for i in range(n): t = i / (n - 1); a = RAD(lerp(a0, a1, t)); L = lerp(L0, L1, t); root = (lerp(0.030, 0.008, t), lerp(0.020, 0.004, t)); F_ = [(0, -w * 0.5), (L * 0.75, -w * 0.62), (L, 0), (L * 0.78, w * 0.58), (0, w * 0.5)]; Q = [(root[0] + x, root[1] + y) for x, y in (R(a, *p) for p in F_)]; out.append(G.board(outline(Q, s, q), 0.0022 * s, m, bev=0.0006, seg=1, step=0, z=(z + 0.0003 * (i % 2)) * s, sharp=30, dens=1.3))
        out.append(G.board(outline([(0.000, 0.016), (0.020, 0.030), (0.042, 0.030), (0.048, 0.020), (0.030, 0.014), (0.006, -0.004)], s, q), 0.0036 * s, m, bev=0.0011, step=0, z=0.0044 * s))
        for i in range(3): a = RAD(-90 + 13 * (i + 0.5)); Q = [(0.000 + x, -0.022 + y) for x, y in (R(a, *p) for p in [(0, -0.003), (0.030, -0.0042), (0.036, 0), (0.030, 0.0042), (0, 0.003)])]; out.append(G.board(outline(Q, s, q), 0.0024 * s, m, bev=0.0006, seg=1, step=0, z=0.0008 * i * s, dens=1.3))
    body = G.lathe([(0, -0.034), (0.0060, -0.028), (0.0105, -0.010), (0.0115, 0.006), (0.0085, 0.018), (0.0050, 0.024), (0, 0.026)], (0, 0, 0), 'y', m, seg=16, cap=False, sharp=60); G.move(body, Matrix.Translation((0, 0, 0.0036 * s)) @ Matrix.Diagonal((s, s, s * 0.62, 1))); out.append(body)
    out.append(G.board(outline([(-0.0070, 0.0210), (-0.0066, 0.0330), (-0.0010, 0.0385), (0.0062, 0.0370), (0.0100, 0.0330), (0.0158, 0.0300), (0.0150, 0.0262), (0.0116, 0.0268), (0.0070, 0.0250), (0.0060, 0.0200)], s), 0.0086 * s, m, bev=0.0022, seg=3, step=0, z=0.0020 * s, dens=1.3)); out += shift(G, [G.lathe([(0.0014 * s, 0), (0.0011 * s, 0.0006), (0, 0.0008)], (0, 0, 0), 'z', e, seg=10, cap=False)], (0.0052 * s, 0.0322 * s, 0.0104 * s)); return out


def bp_frame():
    C = (0.040, 0.033, 0.027); M = sewn('e', C, weave='canvas', p=0.0024, pale=2.2, web=(0.030, 0.023, 0.018), crease=0.0030, scuff=0.26, thread=(0.50, 0.33, 0.12)); gd = gilt('gde', rough=0.29); gcl = cloth('gcle', (0.560, 0.315, 0.060), 'webbing', rough=0.42, metal=0.85, bump=0.0005, wdark=0.35, fade=0.5, fadec=(0.80, 0.58, 0.24), crease=0, dirt=0.15, noisec=0.12); lea = cloth('leae', (0.0230, 0.0190, 0.0160), 'leather', rough=0.55, bump=0.00026, scuff=0.25, fade=0.6, fadec=(0.13, 0.095, 0.060), crease=0.0003, creasesc=30, dirt=0.2, noisec=0.3); dk = poly('dke', (0.012, 0.010, 0.009)); wool = cloth('wooe', (0.34, 0.27, 0.17), 'pile', bump=0.0009, rough=0.95, fade=0.3, crease=0.002, creasesc=18, dirt=0.35)
    P = Pk('bp_frame', 74, M, gd, cordm('coe', (0.30, 0.19, 0.075)), zipper('zipe', (0.040, 0.024, 0.014)), gain=0.86); G, put = P.G, P.put; gr = lambda: roller(G, gd, gd, 0.032, 0.036, 0.0030)
    o, T = P.bag((0, 0.190, 0.118), (0.320, 0.470, 0.196), M.cl, (0.030, 0.036), r=0.036, pin=0.75, slack=0.11, res=0.0122)
    lid, TL = P.bag((0, 0.424, 0.126), (0.346, 0.104, 0.256), lea, None, r=0.034, hold=(), pin=0.6, slack=0.06, fold=0.005, shape=lambda x, y, z, p: Vector((p.x, p.y + 0.014 * (1 - x * x) * max(0, y) - 0.052 * max(0, (z + 0.3) / 1.3) ** 2, p.z)))
    fl = G.board(soften(both([(0, 0.232), (0.062, 0.244), (0.120, 0.276), (0.160, 0.322), (0.164, 0.410), (0, 0.410)]), 0.012), 0.0052, lea, bev=0.0018, step=0.0115, dens=1.15); G.wrap(fl, lambda v: Vector((v.x, v.y, v.z + max(0.2390 + 0.012 * (1 - (v.x / 0.17) ** 2) - 0.10 * max(0, v.y - 0.36) - 0.031 * ease_((0.352 - v.y) / 0.09), 0.0040 + sum(G.on(T, (max(-0.145, min(0.145, v.x + a)), min(0.40, v.y + b), 0.5), D)[0].z for a, b in ((0, 0), (0.016, 0), (-0.016, 0), (0, 0.016), (0, -0.016))) / 5)))); TF = G.tree(fl, lid); e = inset(soften(both([(0, 0.232), (0.062, 0.244), (0.120, 0.276), (0.160, 0.322), (0.164, 0.410), (0, 0.410)]), 0.012), 0.0065); P.sew(TF, [q for q in e if q[1] < 0.398], gcl, 0.0125, th=0.0022)
    for x, y in ((0, 0.232), (0.160, 0.324), (-0.160, 0.324), (0.090, 0.259), (-0.090, 0.259)): put('rv', lambda: rivet(G, gd, 0.0058, 0.0034), P.on(TF, (x * 0.94, y + 0.014, 0.5)))
    E = eagle(G, gd, dk, 2.02); G.wrap(E, lambda v: Vector((v.x, v.y, v.z - 1.1 * v.x * v.x))); A = P.on(TF, (0, 0.3460, 0.5), lift=0.0010); A = frame(A.translation + Vector((0, 0, 0.0040)), (0, 0.10, 1)); [G.move(q, A) for q in E]
    # two front pockets with leather lids and roller buckles
    for s in (1, -1):
        b, tb = P.bag((s * 0.078, 0.116, 0.232), (0.142, 0.182, 0.074), M.cl2, (0.016, 0.024), r=0.020, dens=1.1); k = soften([(-0.072, -0.060), (0, -0.074), (0.072, -0.060), (0.074, 0.006), (-0.074, 0.006)], 0.010); q = G.board(k, 0.0044, lea, bev=0.0016, step=0.0110); G.drape(q, tb, D, lift=0.0012, at=(s * 0.078, 0.2000, 0)); tk = G.tree(q, b); P.sew(tk, [(s * 0.078 + x, 0.2000 + y) for x, y in inset(k, 0.0058) if y < -0.004], M.seam, 0.0042, th=0.0009)
        st = G.strip([(s * 0.078, y, 0.5) for y in (0.190, 0.150, 0.110, 0.070)], 0.024, lea, tk, D, ds=0.0105, taut=8, lift=0.0020, th=0.0030); put('ro', gr, P.on(G.tree(st), (s * 0.078, 0.1130, 0.5), lift=0.0002)); [put('rvs', lambda: rivet(G, gd, 0.0042, 0.0026), P.on(G.tree(st), (s * 0.078, y, 0.5))) for y in (0.184, 0.076)]
    # long side bags
    sb = G.soft((0.214, 0.190, 0.120), (0.092, 0.330, 0.156), M.cl2, r=0.030, res=0.0118, slack=0.095, press=0.0012, hold=(), rough=0.011, pin=0.75); G.mir(sb); ts = G.tree(sb); cp, tc = P.shell((0.214, 0.352, 0.120), (0.100, 0.040, 0.164), lea, r=0.018); G.mir(cp); 
    for y in (0.275, 0.120):
        for yb in ((0.318,) if y > 0.2 else (0.052,)): G.mir(G.strip([(0.165, yb, 0.03), (0.34, yb, 0.04), (0.34, yb, 0.12), (0.33, yb, 0.19), (0.27, yb, 0.26), (0.20, yb, 0.27), (0.165, yb, 0.25)], 0.032, gcl, ts, lambda p: (p[0] - 0.19, 0, p[2] - 0.12), ds=0.011, taut=25, lift=0.0016, th=0.0026))      # mouth and foot of the long bags in gold
        e = G.strip([(0.165, y, 0.03), (0.34, y, 0.04), (0.34, y, 0.12), (0.33, y, 0.19), (0.27, y, 0.26), (0.20, y, 0.27), (0.165, y, 0.25)], 0.026, lea, ts, lambda p: (p[0] - 0.19, 0, p[2] - 0.12), ds=0.011, taut=25, lift=0.0026, th=0.0030); G.mir(e); te = G.tree(e)
        for A in (P.on(te, (0.5, y, 0.100), (1, 0, 0)) @ R90.inverted(),): put('ro', None, A); put('ro', None, MX @ A)
    q, n = G.on(tc, (0.214, 0.350, 0.5), D); [put('rv', None, A) for A in (frame(q, n), MX @ frame(q, n))]
    # blanket roll over the top
    roll = G.soft((0, 0.520, 0.092), (0.390, 0.100, 0.106), wool, r=0.049, res=0.0120, slack=0.08, press=0.0012, pin=0.5, hold=(), rough=0.012); tr = G.tree(roll); ring = lambda x, n_=24: [(x, 0.520 + 0.12 * math.cos(TAU * i / n_ + 2.4), 0.092 + 0.12 * math.sin(TAU * i / n_ + 2.4)) for i in range(n_ + 1)]
    for s in (1, -1): st = G.strip(ring(s * 0.118), 0.026, lea, tr, lambda p: (0, p[1] - 0.520, p[2] - 0.092), ds=0.0105, curve=False, lift=0.0012, th=0.0032); put('ro', None, P.on(G.tree(st), (s * 0.118, 0.528, 0.5))); G.strip([(s * 0.118, 0.474, 0.140), (s * 0.118, 0.466, 0.160), (s * 0.118, 0.458, 0.175), (s * 0.118, 0.450, 0.190)], 0.024, lea, TL, lambda p: (0, 1, 0.9), ds=0.01, lift=0.0016, th=0.0030)
    for s in (1, -1): P.sew(tr, ring(s * 0.170), M.seam, 0.0200, d=lambda p: (0, p[1] - 0.520, p[2] - 0.092))
    # the brass frame: uprights that open like wings at the top
    xs = 0.168; zt = lambda y: curve([(-0.10, 0.020), (0.30, 0.012), (0.50, 0.006), (0.62, -0.006)], y); up = [(xs, -0.082, 0.020), (xs, 0.10, zt(0.1)), (xs + 0.004, 0.36, zt(0.36)), (xs + 0.016, 0.470, 0.006), (xs + 0.052, 0.548, 0.000), (xs + 0.060, 0.596, -0.004)]; G.mir(G.tube(up, 0.0098, gd, seg=14, bend=0.05, n=7))
    kb = G.lathe([(0, -0.016), (0.0110, -0.013), (0.0150, -0.002), (0.0130, 0.009), (0.0062, 0.015), (0, 0.017)], (0, 0, 0), 'y', gd, seg=18, cap=False, sharp=60); G.move(kb, Matrix.Translation(Vector(up[-1]) + Vector((0.001, 0.008, 0)))); G.mir(kb)
    for y in (-0.030, 0.200, 0.440): G.tube([(-xs, y, zt(y) + 0.002), (xs, y, zt(y) + 0.002)], 0.0072, gd, seg=10)
    G.mir(G.tube([(xs, -0.080, 0.020), (xs, -0.092, 0.050), (xs, -0.092, 0.200)], 0.0088, gd, seg=12, bend=0.02)); G.tube([(-xs, -0.092, 0.200), (xs, -0.092, 0.200)], 0.0088, gd, seg=12); G.tube([(-xs, -0.092, 0.110), (xs, -0.092, 0.110)], 0.0060, gd, seg=10); [G.mir(G.lathe([(0.0135, -0.010), (0.0150, 0), (0.0135, 0.010)], (xs + 0.001, y, zt(y) + 0.001), 'y', gd, seg=16, cap=True)) for y in (-0.030, 0.200, 0.440)]
    tb_ = G.soft((0, -0.044, 0.120), (0.318, 0.070, 0.180), lea, r=0.024, res=0.0125, hold=(), it=40, slack=0.03, fold=0.003, dens=0.8); tt_ = G.tree(tb_)
    for s in (1, -1): st = P.down(G.tree(o, tb_), s * 0.118, (0.040, 0.000, -0.040, -0.070), m=lea, w=0.026)
    P.back(0.138, -0.020, 0.470, m=M.cl); P.harness((0.160, 0.060, 0.000), outer=lea, cover=lea, width=0.062, thick=0.021); P.hips(0.162, outer=lea)
    return G


# ------------------------------------------------------------------ 指揮官強襲リュック「轟鉄」 (赤): the thunder god's drums at both sides, red lames below, a red disc with three gilt commas
def tomoe(G, m, r, th=0.004, n=3, z=0.0):
    """Three commas chasing each other: heads, tails that run along the rim."""
    out = []
    for k in range(n):
        a0 = TAU * k / n; P = []; c = Vector((math.cos(a0), math.sin(a0))) * r * 0.46; hr = r * 0.285
        out_ = [(a0 + RAD(d), lerp(r * 0.745, r * 0.985, t ** 0.8)) for t, d in ((i / 14, lerp(8, 150, i / 14)) for i in range(15))]; in_ = [(a0 + RAD(d), lerp(r * 0.44, r * 0.945, t ** 0.9)) for t, d in ((i / 12, lerp(52, 150, i / 12)) for i in range(12, -1, -1))]
        arc_ = [c + Vector((math.cos(a0 + RAD(q)), math.sin(a0 + RAD(q)))) * hr for q in range(118, 352, 16)]
        P = [(rr * math.cos(a), rr * math.sin(a)) for a, rr in out_ + in_] + [tuple(q) for q in arc_]; out.append(G.board(P, th, m, bev=min(0.0012, th * 0.3), seg=2, step=0, z=z, sharp=28, dens=1.3))
    return out


def bp_goutetsu():
    C = (0.0215, 0.0180, 0.0175); M = sewn('g', C, web=(0.0150, 0.0135, 0.0130), pale=3.0, crease=0.0022, scuff=0.16, thread=(0.30, 0.060, 0.040)); ur = lacquer('urug'); gd = gold('gdg'); K = dict(rough=0.46, metal=0.70, wear=1.1, wearc=(0.42, 0.41, 0.40), wearr=0.22, patina=((0.024, 0.021, 0.019), 0.65), scratch=1.2, grain=0.00032, grainsc=420, noisec=0.30, rvar=0.2, edge=0.0040); st = hard('stg', (0.042, 0.042, 0.044), **K); hide = cloth('hidg', (0.40, 0.33, 0.235), 'leather', rough=0.62, bump=0.0003, scuff=0.3, fade=0.4, fadec=(0.56, 0.47, 0.34), crease=0.0004, dirt=0.35, decals=[dict(img=dec('drum_guren'), at=(s * 0.250, 0.315, 0.110), n=(s, 0, 0), w=0.130, h=0.130, rough=0.5, worn=0.1, depth=0.05) for s in (1, -1)])
    P = Pk('bp_goutetsu', 75, M, gd, cordm('cog', (0.40, 0.020, 0.024)), gain=0.82); G, put = P.G, P.put; rv = lambda: rivet(G, gd, 0.0056, 0.0034)
    o, T = P.bag((0, 0.205, 0.100), (0.348, 0.490, 0.196), M.cl, (0.030, 0.030), r=0.032, pin=0.8, slack=0.08, res=0.0122); pk, tp = P.bag((0, 0.118, 0.212), (0.316, 0.250, 0.076), M.cl2, (0.020, 0.024), r=0.024)
    lid, TL = P.bag((0, 0.432, 0.112), (0.362, 0.096, 0.236), M.cl2, None, r=0.032, hold=(), pin=0.6, slack=0.06, shape=lambda x, y, z, p: Vector((p.x, p.y + 0.012 * (1 - x * x) * max(0, y) - 0.030 * max(0, z) ** 2, p.z)))
    # lames over the lower pocket: lacquer, hung one over the other
    bow = lambda x: 0.014 * (1 - (x / 0.18) ** 2)
    for i, (y0, y1) in enumerate(((0.000, 0.068), (0.052, 0.120), (0.104, 0.172), (0.156, 0.226))):
        w = 0.150 + 0.004 * i; Q = both([(0, y0 - 0.006), (w * 0.55, y0 - 0.002), (w + 0.006, y0 + 0.008), (w + 0.004, y0 + 0.022), (w * 0.97, y1), (0, y1)]); dm = lambda x, y, y0=y0, y1=y1: 0.0100 * (y1 - y) / (y1 - y0) + bow(x)
        for q in full(G, Q, ur, th=0.0058, z=0.2500, trim=gd, tw=0.0030, r=0.004, bev=0.0020, tin=0.0006, step=0.0115, dens=1.1, dome=dm): pass
        for x in (0.132, 0.066, -0.066, -0.132): put('rv', rv, frame((x, y0 + 0.018, 0.2556 + dm(x, y0 + 0.018)), D))
    for s in (1, -1): G.strip([(s * 0.100, y, z) for y, z in ((0.232, 0.266), (0.160, 0.2860), (0.080, 0.2870), (0.020, 0.2880), (0.000, 0.2780), (-0.010, 0.2480))], 0.026, M.lea, nrm=(0, 0, 1), th=0.0036); put('ro', lambda: roller(G, gd, gd, 0.034, 0.038, 0.0032), frame((s * 0.100, 0.1180, 0.2890), D))
    # the great disc on a plate of black steel
    for q in full(G, both([(0, 0.226), (0.074, 0.234), (0.138, 0.276), (0.148, 0.350), (0.138, 0.392), (0, 0.392)]), st, th=0.0068, z=0.1960, trim=gd, tw=0.0038, r=0.008, bev=0.0026, tin=0.0008, step=0.0120, dome=lambda x, y: 0.012 * (1 - (x / 0.16) ** 2) ) : pass
    A = Matrix.Translation((0, 0.3260, 0.2350)); R0 = 0.0860; dk = [G.lathe([(0, 0.0100), (R0 * 0.55, 0.0092), (R0 * 0.94, 0.0060), (R0, 0.0030), (R0, -0.034)], (0, 0, 0), 'z', ur, seg=64, cap=False, sharp=45), G.tube([(R0 * math.cos(TAU * i / 48), R0 * math.sin(TAU * i / 48), 0.0036) for i in range(48)], 0.0052, gd, seg=10, closed=True)]; [G.move(q, A) for q in dk]; td = G.tree(dk[0]); T3 = tomoe(G, gd, R0 * 0.80, 0.0040); G.wrap(T3, lambda v: Vector((v.x, v.y, v.z + 0.0100 - 0.0048 * (v.length / R0) ** 2))); [G.move(q, A) for q in T3]
    for s in (1, -1):
        for x, y in ((0.126, 0.372), (0.126, 0.290), (0.080, 0.250)): put('rv', None, frame((s * x, y, 0.2030 + 0.012 * (1 - (x / 0.16) ** 2)), D))
    # thunder drums
    dr = [G.lathe([(0, 0.0560), (0.0620, 0.0550), (0.0680, 0.0520), (0.0715, 0.0440)], (0, 0, 0), 'z', hide, seg=40, cap=False, sharp=60), G.lathe([(0.0715, 0.0440), (0.0770, 0.0300), (0.0790, 0.0100), (0.0770, -0.0100), (0.0715, -0.0220), (0, -0.0220)], (0, 0, 0), 'z', ur, seg=40, cap=False, sharp=60)] + [G.tube([(0.0735 * math.cos(TAU * i / 40), 0.0735 * math.sin(TAU * i / 40), z) for i in range(40)], 0.0042, gd, seg=9, closed=True) for z in (0.0430, -0.0190)]
    for k in range(16): a = TAU * k / 16; q = rivet(G, gd, 0.0038, 0.0026); G.move(q, frame((0.0785 * math.cos(a), 0.0785 * math.sin(a), 0.0300), (math.cos(a), math.sin(a), 0.15))); dr += q
    for y in (0.315, 0.135): A = frame((0.1960, y, 0.1100), (1, 0, 0)); put('dr', lambda: dr, A); put('dr', None, MX @ A)
    P.handle(0.486, x=0.050, m=M.lea); P.back(0.148, -0.016, 0.460); P.harness((0.150, 0.056, 0.004), cover=M.lea, width=0.062, thick=0.021); P.hips(0.152, pouch=False)
    return G


# ------------------------------------------------------------------ 重装外骨格パック「金剛」 (赤): black shell held by gilt ribs, red lacquer between them, the vajra down its spine, pistons beside it
def vajra(G, m, L=0.20, r=0.0125):
    """The thunderbolt sceptre: lotus grip, five prongs at each end."""
    o = [G.lathe([(0, -0.052), (r * 0.62, -0.046), (r * 0.95, -0.036), (r * 0.60, -0.028), (r * 0.98, -0.018), (r * 1.18, 0), (r * 0.98, 0.018), (r * 0.60, 0.028), (r * 0.95, 0.036), (r * 0.62, 0.046), (0, 0.052)], (0, 0, 0), 'y', m, seg=20, cap=False, sharp=40)]
    for s in (1, -1):
        o.append(G.horn([(0, s * 0.040, 0), (0, s * L * 0.36, 0), (0, s * L * 0.50, 0)], r * 0.50, r * 0.14, m, n=10, ds=0.008))
        for k in range(4): a = TAU * (k + 0.5) / 4; ca, sa = math.cos(a), math.sin(a); o.append(G.horn([(ca * r * 0.4, s * 0.042, sa * r * 0.4), (ca * r * 1.75, s * L * 0.285, sa * r * 1.75), (ca * r * 1.85, s * L * 0.36, sa * r * 1.85), (ca * r * 0.9, s * L * 0.445, sa * r * 0.9), (ca * r * 0.25, s * L * 0.475, sa * r * 0.25)], r * 0.36, r * 0.20, m, n=9, ds=0.006))
    return o


def bp_kongo():
    C = (0.0200, 0.0190, 0.0175); M = sewn('j', C, web=(0.0150, 0.0140, 0.0130), pale=3.0, crease=0.0018, scuff=0.14); ur = lacquer('uruj'); gd = gold('gdj', rough=0.25); gm = gunmetal('gmj', (0.060, 0.058, 0.056)); blk = hard('blkj', (0.024, 0.0225, 0.0210), rough=0.40, metal=0.25, wear=0.8, wearc=(0.20, 0.17, 0.12), wearr=0.3, edge=0.0032, scratch=0.9, grain=0.0003, grainsc=480, noisec=0.25, rvar=0.16, dirt=0.25); chrome = steel('chrj', (0.50, 0.50, 0.52), rough=0.14, patina=None, scratch=0.3, dirt=0.1); rub = rubber()
    P = Pk('bp_kongo', 76, M, gd, cordm('coj', (0.36, 0.20, 0.06)), gain=0.84); G, put = P.G, P.put; W = lambda y: curve([(-0.060, 0.118), (0.02, 0.158), (0.22, 0.176), (0.40, 0.164), (0.50, 0.124), (0.545, 0.086)], y); Z = lambda y: curve([(-0.060, 0.140), (0.02, 0.208), (0.20, 0.244), (0.38, 0.228), (0.50, 0.168), (0.545, 0.124)], y)
    sec = lambda x, y, f=0.34: Z(y) - Z(y) * f * max(0.0, abs(x) / W(y) - 0.30) ** 1.25            # flat in the middle, falling away to both sides
    sh, ts = P.shell((0, 0.242, 0.110), (0.34, 0.606, 0.220), blk, r=0.016, shape=lambda x, y, z, p: Vector((x * W(p.y), p.y, (sec(x * W(p.y), p.y) if z > 0 else 0.5 * Z(p.y)) * max(0.0, (z + 1) / 2 if z < 0.0 else lerp(0.5, 1, z)) if z > -0.999 else 0.001)), res=0.0120)
    put_on = lambda off=0.0: (lambda v: Vector((v.x, v.y, sec(v.x, v.y) + v.z + off)))
    # red lacquer fields, one above the other, left and right of the spine
    edges = (-0.014, 0.090, 0.194, 0.298, 0.396, 0.476)
    for i, (a, b) in enumerate(zip(edges, edges[1:])):
        a_, b_ = a + 0.016, b - 0.012; Q = [(0.036, a_), (W(a_) * 0.84, a_ + 0.006), (W((a + b) / 2) * 0.90, (a_ + b_) / 2), (W(b_) * 0.84, b_ - 0.004), (0.036, b_)]
        for q in full(G, Q, ur if i < 4 else blk, th=0.0060, z=0.0006, trim=gd, tw=0.0026, r=0.006, bev=0.0022, tin=0.0004, step=0.0115, dens=1.1): G.wrap(q, put_on()); G.mir(q)
    # gilt ribs from the back over the shell
    for y in edges:
        L = []; w = W(y) + 0.006
        for i in range(37): x = lerp(-w, w, i / 36); k = min(1.0, abs(x) / W(y)); L.append(Vector((x, y - 0.010 * (1 - k), sec(min(abs(x), W(y)), y) + 0.0035)))
        zz = L[0].z; side = [Vector((-w - 0.003, y, zz * f)) for f in (0.05, 0.35, 0.7)]; RB = side + L + [Vector((-q.x, q.y, q.z)) for q in reversed(side)]; cen = Vector((0, y, 0.05)); G.strip(RB, 0.0170, gd, nrm=lambda t, RB=RB, cen=cen: (RB[min(len(RB) - 1, round(t * (len(RB) - 1)))] - cen).normalized(), th=0.0085, edge=0.0026, ds=0.0100)
        for s in (1, -1): put('hx', lambda: hexbolt(G, gm, 0.0054, 0.0036), frame((s * W(y) * 0.86, y - 0.0015, sec(W(y) * 0.86, y) + 0.0118), (s * 0.55, 0, 1)))
    # the spine
    SP = [(0, -0.040), (0.018, -0.036), (0.030, -0.010), (0.030, 0.470), (0.020, 0.500), (0, 0.506)]
    for q in full(G, both(SP), blk, th=0.0100, z=0.0060, trim=gd, tw=0.0032, r=0.006, bev=0.0030, tin=0.0006, step=0.0120): G.wrap(q, put_on())
    V_ = vajra(G, gd, 0.300, 0.0200); [G.move(q, Matrix.Translation((0, 0.246, Z(0.246) + 0.0300))) for q in V_]; [G.tube([(-0.020, y, Z(y) + 0.014), (-0.016, y, Z(y) + 0.040), (0.016, y, Z(y) + 0.040), (0.020, y, Z(y) + 0.014)], 0.0036, gd, seg=8, bend=0.010) for y in (0.206, 0.286)]
    gem = hard('gemj', (0.300, 0.010, 0.012), rough=0.07, metal=0.1, wear=0, scratch=0, grain=0, dirt=0.05)
    for y in (0.020, 0.455): q = [G.lathe([(0.0160, 0), (0.0160, 0.0050), (0.0135, 0.0062)], (0, 0, 0), 'z', gd, seg=24, cap=False), G.lathe([(0.0135, 0.0045), (0.0105, 0.0095), (0.0050, 0.0120), (0, 0.0124)], (0, 0, 0), 'z', gem, seg=24, cap=False, sharp=80)]; [G.move(u, frame((0, y, Z(y) + 0.0155), D)) for u in q]
    # exoskeleton: pistons at both sides, yokes over the shoulders
    for s in (1,):
        x = 0.196; z = 0.070; a, b, c = Vector((x - 0.012, -0.010, z)), Vector((x + 0.006, 0.240, z)), Vector((x - 0.012, 0.455, z)); m_ = [G.cyl(a, a.lerp(b, 0.98), 0.0150, blk, seg=20, bev=0.002), G.cyl(b, c, 0.0085, chrome, seg=16)] + [G.cyl(a.lerp(b, t), a.lerp(b, t + 0.05), 0.0172, gd, seg=20, bev=0.0015) for t in (0.02, 0.48, 0.93)] + [G.cbox(x - 0.020, y, z, 0.034, 0.040, 0.044, blk, bev=0.005) for y in (-0.018, 0.462)] + [G.cyl((x - 0.034, y, z), (x + 0.006, y, z), 0.0115, gd, seg=18, bev=0.0015) for y in (-0.018, 0.462)] + [G.tube([(x - 0.006, 0.02, z + 0.020), (x + 0.012, 0.10, z + 0.030), (x + 0.010, 0.20, z + 0.028), (x - 0.020, 0.27, z + 0.050)], 0.0046, rub, seg=8, bend=0.03)]; [G.mir(q) for q in m_]
        yk = [Vector((x - 0.022, 0.480, 0.062)), Vector((x - 0.030, 0.535, 0.045)), Vector((0.128, 0.566, 0.010)), Vector((0.112, 0.566, -0.030))]; G.mir(G.strip(yk, 0.040, blk, nrm=lambda t: (0.9 - t, 1, 0.3), th=0.0100, edge=0.003)); G.mir(G.strip([q + Vector((0.004, 0.0100, 0)) for q in yk[:4]], 0.0150, gd, nrm=lambda t: (0.9 - t, 1, 0.3), th=0.0034, edge=0.001))
    G.move(G.soft((0, 0.235, 0.020), (0.290, 0.500, 0.044), M.cl, r=0.018, res=0.014, it=0, fold=0, hold=(), dens=0.6), Matrix()); P.back(0.140, -0.010, 0.480); P.harness((0.150, 0.056, 0.004), cover=M.cl2, width=0.062, thick=0.021, lift=(0.520, 0.020)); P.hips(0.160, pouch=False)
    return G


# ------------------------------------------------------------------ 雪原迷彩パック「氷雨」 (赤): wide and white, broad straps in signal red, a crystal of snow, a fur roll
def crystal(G, m, r, th=0.0034):
    out = [G.board([(r * 0.20 * math.cos(TAU * (i + 0.5) / 6), r * 0.20 * math.sin(TAU * (i + 0.5) / 6)) for i in range(6)], th * 1.25, m, bev=th * 0.3, step=0)]
    for k in range(6):
        R_ = Matrix.Rotation(TAU * k / 6, 4, 'Z'); P = [[(-r * 0.036, 0), (r * 0.036, 0), (r * 0.036, r * 0.90), (0, r), (-r * 0.036, r * 0.90)]]
        for y, L in ((0.36, 0.26), (0.58, 0.30), (0.78, 0.18)):
            for s in (1, -1): a = RAD(60); d = Vector((s * math.sin(a), math.cos(a))); n = Vector((-d.y, d.x)) * r * 0.030; b = Vector((0, y * r)); e = b + d * L * r; Q = [tuple(b - n), tuple(e - n), tuple(e + d * r * 0.04), tuple(e + n), tuple(b + n)]; P.append(Q)
        for i, Q in enumerate(P): o = G.board(Q, th * (1.0 if not i else 0.85), m, bev=th * 0.25, seg=1, step=0, sharp=28, dens=1.3); G.move(o, R_); out.append(o)
    return out


def bp_hisame():
    W_ = (0.540, 0.560, 0.585); M = sewn('h', W_, web=(0.300, 0.0130, 0.0160), pale=1.25, crease=0.0028, scuff=0.20, thread=(0.34, 0.36, 0.39), dirtc=(0.16, 0.155, 0.145), dirt=0.26, camo=[((0.250, 0.275, 0.310), 0.545), ((0.105, 0.120, 0.145), 0.625)], camosc=8.0); red = cloth('redh', (0.250, 0.0125, 0.0120), 'cordura', p=0.0024, rough=0.84, bump=0.0005, wdark=0.50, fade=0.5, fadec=(0.420, 0.085, 0.065), dirt=0.20, dirtc=(0.060, 0.026, 0.020), crease=0.0028, creasesc=20, scuff=0.18, noisec=0.26); gy = cloth('greh', (0.125, 0.138, 0.160), 'webbing', fade=0.4, crease=0); sv = steel('svh', (0.56, 0.58, 0.62), rough=0.24, patina=((0.16, 0.17, 0.19), 0.5)); ur = lacquer('uruh', (0.285, 0.0095, 0.0120)); fur = cloth('furh', (0.66, 0.66, 0.66), 'pile', bump=0.0016, rough=0.97, fade=0.3, crease=0.0036, creasesc=34, dirt=0.25, dirtc=(0.3, 0.28, 0.25))
    P = Pk('bp_hisame', 77, M, sv, cordm('coh', (0.34, 0.016, 0.020)), zipper('ziph', (0.060, 0.066, 0.076)), gain=0.96); G, put = P.G, P.put
    o, T = P.bag((0, 0.262, 0.096), (0.430, 0.380, 0.186), M.cl, (0.060, 0.050), r=0.042, pin=0.75, slack=0.11, res=0.0125); sh = lambda x, y, z, p: Vector((p.x, p.y, p.z + (0.008 * (1 - x * x) * (1 - y * y) if z > 0 else 0)))
    b, tb = P.bag((0, 0.252, 0.212), (0.250, 0.290, 0.072), [M.cl, red], (0.050, 0.040), mats=lambda v, f: int(v.y < 0.262), r=0.026, dens=1.1, shape=sh); P.azip(tb, 0, 0.160, 0.362, 0.102, 0.042); [P.hang(tb, (dx, 0.364, 0.5), D, tl) for dx, tl in ((-0.016, 0.05), (0.002, -0.06))]
    for s in (1, -1):
        q, tq = P.bag((s * 0.176, 0.236, 0.200), (0.086, 0.250, 0.060), red, (0.022, 0.022), r=0.020, dens=1.05); P.sew(tq, [(s * 0.176 + x, y) for x, y in ((-0.034, 0.318), (0, 0.322), (0.034, 0.318))], P.zip, 0.015, lift=0.0014); P.sew(tq, [(s * 0.176 + x, y) for x, y in rrect(0.070, 0.226, 0.018, 4, 0, 0.236)], w=0.0078, closed=True)
        c = G.soft((s * 0.236, 0.262, 0.096), (0.060, 0.330, 0.150), red, r=0.028, res=0.0120, slack=0.09, press=0.0011, hold=(), pin=0.7); tc = G.tree(c)
        for y in (0.345, 0.180): st = G.strip([(s * 0.20, y, 0.015), (s * 0.4, y, 0.03), (s * 0.4, y, 0.09), (s * 0.36, y, 0.16), (s * 0.24, y, 0.3), (s * 0.20, y, 0.28)], 0.026, gy, G.tree(o, c), lambda p, s=s: (p[0] - s * 0.18, 0, p[2] - 0.09), ds=0.011, taut=25, lift=0.0020, th=0.0024); put('trh', P.tri(0.026), P.on(G.tree(st), (s * 0.5, y, 0.085), (s, 0, 0)))
    bt = G.soft((0, 0.084, 0.100), (0.410, 0.050, 0.180), gy, r=0.022, res=0.0130, hold=(), it=30, fold=0.002, dens=0.7)
    AL = G.tree(o, b, bt)
    # two broad red straps over the whole pack, and the plate with the crystal where they are tied
    for s in (1, -1):
        L = [(s * 0.088, 0.262 + 0.30 * math.sin(a), 0.090 + 0.30 * math.cos(a)) for a in (lerp(1.92, -1.80, i / 46) for i in range(47))]; st = G.strip(L, 0.0440, M.web2, AL, lambda p: (0, p[1] - 0.262, p[2] - 0.090), ds=0.0190, taut=25, lift=0.0026, th=0.0030); t2 = G.tree(st); put('srw', lambda: sr(G, sv, 0.0440), P.on(t2, (s * 0.088, 0.1560, 0.5), lift=0.001) @ R90); put('trw', P.tri(0.0450, 0.0040), P.on(t2, (s * 0.088, 0.3700, 0.5)) @ R90)
    q0, n0 = G.on(tb, (0, 0.262, 0.5), D); hx = [(0.0780 * math.cos(TAU * (i + 0.5) / 6), 0.0780 * math.sin(TAU * (i + 0.5) / 6)) for i in range(6)]; A = frame((0, 0.2620, q0.z + 0.0060), D)
    PL = full(G, hx, ur, th=0.0062, z=0.0, trim=sv, tw=0.0042, r=0.006, bev=0.0022, tin=0.0006, step=0.013, dens=1.2) + [G.board([(x * 0.99, y * 0.99) for x, y in hx], 0.0060, M.cl2, bev=0.001, step=0, z=-0.0060)]; cr = crystal(G, sv, 0.0610, 0.0042); shift(G, cr, (0, 0, 0.0060)); [G.move(u, A) for u in PL + cr]
    roll = G.soft((0, 0.474, 0.110), (0.400, 0.094, 0.110), fur, r=0.046, res=0.0115, slack=0.10, press=0.0013, pin=0.4, hold=(), rough=0.016, fold=0.014); tr = G.tree(roll); R_ = random_(7)
    pts = []
    for i in range(700): a = R_.uniform(-0.4, PI + 0.5); x = R_.uniform(-0.195, 0.195); d = Vector((R_.uniform(-0.1, 0.1) + (1.5 if x > 0.18 else -1.5 if x < -0.18 else 0), math.sin(a), math.cos(a))); q, n = G.on(tr, (x, 0.474, 0.110), d); pts.append((q, n, Vector((R_.uniform(-0.5, 0.5), -0.7, 0.3)) + n * 0.5))
    G.tufts(pts, fur, L=0.020, w=0.0050)
    for s in (1, -1): st = G.strip([(s * 0.130, 0.474 + 0.12 * math.cos(TAU * i / 22 + 2.4), 0.110 + 0.12 * math.sin(TAU * i / 22 + 2.4)) for i in range(23)], 0.030, M.web2, tr, lambda p: (0, p[1] - 0.474, p[2] - 0.110), ds=0.0105, curve=False, lift=0.0070, th=0.0030); put('trh2', P.tri(0.030), P.on(G.tree(st), (s * 0.130, 0.478, 0.5)) @ R90)
    P.back(0.150, 0.075, 0.470); P.harness((0.152, 0.098, 0.004), cover=M.web2, width=0.060, thick=0.020)
    return G


def random_(s): import random; return random.Random(s)


# ------------------------------------------------------------------ 防水航海パック「黒潮」 (赤): a ship's side — tarred black above, the red of the bottom paint up to a white line over the porthole with the helm; rope lacing
def helm(G, m, r):
    o = [G.tube([(r * 0.72 * math.cos(TAU * i / 40), r * 0.72 * math.sin(TAU * i / 40), 0.0050) for i in range(40)], r * 0.085, m, seg=10, closed=True), G.tube([(r * 0.56 * math.cos(TAU * i / 32), r * 0.56 * math.sin(TAU * i / 32), 0.0050) for i in range(32)], r * 0.030, m, seg=7, closed=True), G.lathe([(r * 0.20, 0.001), (r * 0.20, 0.0074), (r * 0.12, 0.0100), (0, 0.0108)], (0, 0, 0), 'z', m, seg=20, cap=False)]
    for k in range(8): R_ = Matrix.Rotation(TAU * k / 8, 4, 'Z'); q = G.lathe([(r * 0.045, r * 0.16), (r * 0.060, r * 0.40), (r * 0.042, r * 0.62), (r * 0.042, r * 0.80), (r * 0.068, r * 0.88), (r * 0.062, r * 0.97), (0, r * 1.02)], (0, 0, 0), 'y', m, seg=10, cap=False, sharp=60); G.move(q, R_ @ Matrix.Translation((0, 0, 0.0050))); o.append(q)
    return o


def bp_kuroshio():
    tp = lambda n, c, **k: cloth(n, c, 'canvas', p=0.0012, rough=0.42, bump=0.00016, wdark=0.25, fade=0.45, fadec=tuple(min(1, q * 2.0 + 0.02) for q in c), crease=0.0030, creasesc=14, dirt=0.26, dirtc=(0.20, 0.19, 0.17), noisec=0.24, scuff=0.22, **k)
    NV = (0.0190, 0.0195, 0.0210); M = sewn('q', NV, web=(0.0150, 0.0180, 0.0230), crease=0.002); nv = tp('nvq', NV); nv2 = tp('nvq2', mul(NV, 0.72)); hull = tp('hulq', (0.285, 0.0160, 0.0140)); wl = tp('wlq', (0.62, 0.62, 0.58)); gd = gold('gdq', patina=((0.060, 0.085, 0.062), 0.55)); rope = cloth('ropq', (0.42, 0.315, 0.175), 'lace', rough=0.85, bump=0.0011, fade=0.4, crease=0, dirt=0.35); gl = hard('glsq', (0.006, 0.016, 0.022), rough=0.05, metal=0.3, wear=0, scratch=0.1, grain=0, dirt=0.1)
    P = Pk('bp_kuroshio', 78, M, gd, rope, gain=0.90); G, put = P.G, P.put
    yw = lambda x: 0.394 + 0.016 * (abs(x) / 0.2) ** 2             # the sheer of the water line
    form = lambda x, y, z, p: Vector((p.x * (1 - 0.10 * max(0, -y) ** 2 - 0.05 * max(0, y) ** 2), p.y, p.z + (0.012 * (1 - x * x) * (1 - 0.5 * y * y) if z > 0 else 0)))
    o, T = P.bag((0, 0.212, 0.112), (0.390, 0.500, 0.224), [nv, hull], (0.060, 0.070), r=0.056, pin=0.7, slack=0.10, res=0.0125, shape=form, mats=lambda v, f: int(v.y < 0.394))
    LN = [(0.34, yw(0.2), -0.060), (0.34, yw(0.2), 0.05), (0.34, yw(0.2), 0.16), (0.20, yw(0.17), 0.30), (0.12, yw(0.12), 0.5), (0.05, yw(0.05), 0.5), (0, yw(0), 0.5)]; LN = LN + [(-x, y, z) for x, y, z in LN[-2::-1]]; G.strip([(x, y - 0.014, z) for x, y, z in LN], 0.030, hull, T, RAY(0.10), ds=0.011, lift=0.0006, th=0.0020, taut=6); G.strip([(x, y + 0.008, z) for x, y, z in LN], 0.0180, wl, T, RAY(0.10), ds=0.011, lift=0.0016, th=0.0024, taut=6)
    # roll-top: folded three times, its ends buckled down at the sides
    rt = G.soft((0, 0.478, 0.110), (0.380, 0.060, 0.090), nv2, r=0.028, res=0.0120, hold=(), slack=0.08, press=0.0010, pin=0.5, fold=0.008); tr = G.tree(rt); [G.strip([(x, 0.478 + dy, 0.5) for x in (-0.184, -0.09, 0, 0.09, 0.184)], 0.0060, nv, tr, D, ds=0.011, th=0.0020) for dy in (0.012, -0.010)]; stf = G.strip([(x, 0.5, 0.110) for x in (-0.180, -0.09, 0, 0.09, 0.180)], 0.030, M.web, tr, (0, 1, 0), ds=0.011, th=0.0030)
    for s in (1, -1): e = G.strip([(s * 0.150, 0.60, 0.110), (s * 0.186, 0.56, 0.110), (s * 0.30, 0.478, 0.110), (s * 0.32, 0.420, 0.110), (s * 0.32, 0.340, 0.110), (s * 0.32, 0.270, 0.110)], 0.030, M.web, G.tree(o, rt), lambda p, s=s: (s * 0.9, max(0, p[1] - 0.44) * 9, 0), ds=0.011, taut=40, lift=0.0020, th=0.0026); put('srs', lambda: sr(G, gd, 0.030), P.on(G.tree(e), (s * 0.5, 0.375, 0.110), (s, 0, 0), lift=0.001) @ R90)
    # porthole
    q0, n0 = G.on(T, (0, 0.300, 0.5), D); A = frame((0, 0.3000, q0.z - 0.0030), D); R0 = 0.0900; ph = [G.lathe([(0, 0.0080), (R0 * 0.50, 0.0072), (R0 * 0.78, 0.0050)], (0, 0, 0), 'z', gl, seg=56, cap=False, sharp=80), G.lathe([(R0 * 0.76, 0.0030), (R0 * 0.77, 0.0130), (R0 * 0.82, 0.0165), (R0 * 0.92, 0.0150), (R0 * 1.00, 0.0100), (R0 * 1.02, 0.0040), (R0 * 1.02, -0.0080)], (0, 0, 0), 'z', gd, seg=64, cap=False, sharp=45)]
    for k in range(10): a = TAU * (k + 0.5) / 10; q = hexbolt(G, gd, 0.0050, 0.0036); G.move(q, frame((R0 * 0.905 * math.cos(a), R0 * 0.905 * math.sin(a), 0.0150), (0.14 * math.cos(a), 0.14 * math.sin(a), 1))); ph += q
    hl = helm(G, gd, R0 * 0.66); shift(G, hl, (0, 0, 0.0070)); ph += hl; [G.move(q, A) for q in ph]
    # rope laced in a zigzag across the red, through brass eyes
    top = [(x, 0.126 + 0.016 * (abs(x) / 0.2) ** 2) for x in (-0.150, -0.090, -0.030, 0.030, 0.090, 0.150)]; bot = [(x, 0.014) for x in (-0.120, -0.060, 0.0, 0.060, 0.120)]
    for x, y in top + bot: q, n = G.on(T, (x, y, 0.5), D); put('ey', lambda: [G.lathe([(0.0092, 0), (0.0092, 0.0020), (0.0072, 0.0034), (0.0052, 0.0022), (0.0048, -0.002)], (0, 0, 0), 'z', gd, seg=18, cap=False)], frame(q + n * 0.0016, n))
    zz = [top[0]] + [p for a, b in zip(bot, top[1:]) for p in (a, b)]; pts = []
    for (x0, y0), (x1, y1) in zip(zz, zz[1:]):
        for i in range(8): x, y = lerp(x0, x1, i / 8), lerp(y0, y1, i / 8); q, n = G.on(T, (x, y, 0.5), D); pts.append(q + n * 0.0072)
    q, n = G.on(T, (*zz[-1], 0.5), D); pts.append(q + n * 0.0072); G.horn(pts, 0.0044, 0.0044, rope, n=9, ds=0.008)
    for s in (1, -1):                                                # coil of rope at each side
        for k in range(3): q, n = G.on(T, (s * 0.5, 0.235, 0.095), (s, 0, 0)); C0 = q + n * (0.0075 + 0.0010 * k); G.tube([C0 + Vector((s * 0.004 * math.cos(3 * TAU * i / 30 + k), (0.064 - 0.011 * k) * math.cos(TAU * i / 30), (0.040 - 0.010 * k) * math.sin(TAU * i / 30))) for i in range(30)], 0.0056, rope, seg=9, closed=True)
        G.strip([(s * 0.5, 0.275, 0.095), (s * 0.5, 0.235, 0.095), (s * 0.5, 0.195, 0.095)], 0.030, M.web, T, (s, 0, 0), ds=0.01, lift=0.0140, th=0.0030) if 0 else None; q, n = G.on(T, (s * 0.5, 0.290, 0.095), (s, 0, 0)); G.strip([q + n * 0.001 + Vector((0, 0.030, 0)), q + n * 0.018 + Vector((0, 0.012, 0)), q + n * 0.018 + Vector((0, -0.006, 0)), q + n * 0.002 + Vector((0, -0.024, 0))], 0.026, M.web, nrm=(s, 0.1, 0), th=0.0030)
    P.sew(T, [(s_, 0.420) for s_ in [lerp(-0.165, 0.165, i / 12) for i in range(13)]], nv2, 0.016, lift=0.0004) if 0 else None
    P.handle(0.498, x=0.050, z=0.070, h=0.040); P.back(0.150, 0.010, 0.460); P.harness((0.150, 0.060, 0.006), outer=nv, cover=hull, width=0.060, thick=0.020)
    return G


if __name__ == '__main__': main({k: v for k, v in globals().items() if k.startswith('bp_') and v.__module__ == '__main__'})
