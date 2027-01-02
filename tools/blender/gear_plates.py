# Body armour. Blender -b --factory-startup --python tools/blender/gear_plates.py -- ar_plate [look] [S=2048]
# Own designs (no outside drawings): プレートキャリア · 鋼鬣 steel mane · 鎧武者 laced scales with great shoulder shields · 隼 composite feathers · 鉄城 castle of stepped plates.
# No magazine pouches stand off them: the rig is worn over them. x right, y up from the hips (shoulders at 0.52), z front.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gear_kit import *
framed = plate                                                      # with its whole edge in gold
plate = capped                                                       # metal on the corners of a plate only, its edges stay bare


class Body:
    """The trunk below the armour and what every carrier is made of."""
    def __init__(self, G, M, grow=0.0):
        g = grow; self.G, self.M = G, M; self.put = Set(G)
        self.S = Skin([(-0.05, 0.174 + g), (0.04, 0.174 + g), (0.12, 0.165 + g), (0.27, 0.190 + g), (0.38, 0.188 + g), (0.47, 0.166 + g), (0.54, 0.120), (0.62, 0.100)], [(-0.05, 0.128 + g), (0.13, 0.126 + g), (0.30, 0.137 + g), (0.42, 0.126 + g), (0.50, 0.100), (0.56, 0.086), (0.62, 0.084)], [(0, 0.002), (0.45, 0.002), (0.60, -0.004)])
    def u(self, x, y, back): return self.S.back(x, y) if back else x
    def sk(self, off=0.0, back=False): return lambda v: self.S.at(self.u(v.x, v.y, back), v.y, v.z + off)
    def fr(self, x, y, o, back=False, up=(0, 1, 0)): u = self.u(x, y, back); return frame(self.S.at(u, y, o), self.S.nor(u, y), up)
    def pt(self, x, y, o, back=False): return self.S.at(self.u(x, y, back), y, o)
    def panel(self, half, m, th, off=0.0, back=False, bind=None, r=0.014, bev=0.005, step=0.0125, dens=0.95, bw=0.0130, dome=None, seam=None, closed=None):
        """Sewn panel, mirrored half outline, with its binding and a row of stitches. Returns its surface."""
        P = soften(closed or both(half), r); o = self.G.board(P, th, m, bev=bev, seg=3, step=step, dens=dens, dome=dome); self.G.wrap(o, self.sk(off, back)); t = self.G.tree(o)
        for mat, d, w, h in ((bind, 0.0060, bw, 0.0032), (seam, 0.0160 if bind else 0.0060, 0.0036, 0.0008)):
            if mat: q = inset(P, d); e = [self.pt(x, y, off + th + 0.03, back) for x, y in q]; self.G.strip(e + [e[0]], w, mat, t, ds=0.0125, curve=False, th=h)
        self.last = o; return t
    def molle(self, t, x0, x1, ys, back=False, w=0.0230, m=None, pitch=0.038):
        for y in ys: k = max(1, round((x1 - x0) / pitch)); p = (x1 - x0) / k; P = [self.pt(lerp(x0, x1, i / (k * 4)), y, 0.10, back) for i in range(k * 4 + 1)]; self.G.strip(P, w, m or self.M.mol, t, (0, 0, -1 if back else 1), bulge=(p, 0.0024), ds=p / 4, curve=False)
    def band(self, y0, y1, m, off=0.004, th=0.008, bind=None, cut=(0.10, 0.10), rows=(), w=0.022, windows=(), dens=0.9):
        """Side bands (cummerbund) from the front bag to the back bag, left and right."""
        out = []
        for s in (1, -1):
            H = self.S.half((y0 + y1) / 2); a, b = cut[0], H - cut[1]; P = soften([(a, y0), (b, y0), (b, y1), (a, y1)], 0.008); hs = [rrect(ww, hh, 0.006, 3, a + (b - a) * cx, cy) for cx, cy, ww, hh in windows]
            if s < 0: P = mirx(P); hs = [mirx(h) for h in hs]
            o = self.G.board(P, th, m, bev=0.003, seg=3, step=0.0125, dens=dens, holes=hs); self.G.wrap(o, self.sk(off)); t = self.G.tree(o); out.append(t)
            if bind: q = inset(P, 0.0050); e = [self.S.at(x, y, off + 0.04) for x, y in q]; self.G.strip(e + [e[0]], 0.0110, bind, t, ds=0.0125, curve=False, th=0.0026)
            for y in rows: n = 24; k = max(1, round((b - a - 0.02) / 0.038)); p = (b - a - 0.02) / k; self.G.strip([self.S.at(s * lerp(a + 0.01, b - 0.01, i / (k * 4)), y, off + 0.04) for i in range(k * 4 + 1)], w, self.M.mol, t, None, bulge=(p, 0.0022), ds=p / 4, curve=False)
        return out
    def strap(self, m, w=0.040, x=0.094, y0=0.372, y1=0.372, o0=0.024, th=0.0050, pad=None, pw=0.062, pt=0.014, hw=None, top=0.541, ty=0.0):
        """Shoulder straps with their pads. Returns (path, normal(t))."""
        G, S = self.G, self.S; f, b = S.at(x, y0, o0), self.pt(-x, y1, o0, True); f.x = abs(f.x); b.x = abs(b.x); f2, b2 = S.at(x + 0.008, y0 + 0.058, o0), self.pt(-x - 0.008, y1 + 0.058, o0, True); st = [f, f2, Vector((x + 0.026, top - 0.033, 0.096)), Vector((x + 0.036, top - 0.006, 0.048)), Vector((x + 0.039, top, 0.0)), Vector((x + 0.036, top - 0.006, -0.048)), Vector((x + 0.026, top - 0.033, -0.094)), Vector((abs(b2.x), b2.y, b2.z)), b]
        nr = lambda t: Vector((0.28 * math.sin(PI * t), 0.25 + math.sin(PI * t) * 1.1, math.cos(PI * t))).normalized()
        if pad: p = G.pad([q - nr(i / 8) * 0.0060 for i, q in enumerate(st)][1:8], pw, pt, pad, lambda t: nr(0.12 + 0.76 * t), m2=self.M.mesh, puff=0.08); G.mir(p); tp = G.tree(p); [G.mir(G.strip([q + Vector((dx, 0, 0)) + nr(0.14 + 0.72 * i / 20) * 0.03 for i, q in enumerate(even(smooth_path(st[1:8], 0.006), 0.018)[1:-1])], 0.0036, self.M.seam, tp, ds=0.0115, th=0.0008)) for dx in (-pw * 0.42, pw * 0.42)]
        o = G.strip(st, w, m, nrm=nr, th=th, edge=0.0014, lift=0.0030 if pad else 0); G.mir(o); Q = smooth_path(st, 0.006); self.Q, self.nr, self.lif = Q, nr, th + (0.0030 if pad else 0); return Q, nr
    def on_strap(self, key, make, t, turn=True, lift=0.0, sc=1.0):
        Q = self.Q; i = max(1, min(len(Q) - 2, round(t * (len(Q) - 1)))); A = frame(Q[i] + self.nr(t) * (self.lif + lift), self.nr(t), up=Q[i + 1] - Q[i - 1]); A = (A @ R90 if turn else A) @ Matrix.Scale(sc, 4); self.put(key, make, A); self.put(key, None, MX @ A)
    def tab(self, w, h, m, x, y, o, back=False, key=None, th=0.0040): self.put(key or f'tab{w:.3f}{h:.3f}', lambda: [self.G.board(rect(w, h, 0.003, 3), th, m, bev=0.0012, step=0)] + shift(self.G, self.G.boxx(w * 0.66, h * 0.66, self.M.thr), (0, 0, th + 0.0001)), self.fr(x, y, o, back))
    def lining(self, m=None, y0=0.02):
        for back in (False, True): o = self.G.board(soften(both([(0, y0), (0.120, y0), (0.150, y0 + 0.03), (0.160, 0.20), (0.140, 0.34), (0.118, 0.44), (0.050, 0.455), (0.040, 0.43), (0, 0.415)]), 0.02), 0.0050, m or self.M.mesh, bev=0.0015, step=0.0150, dens=0.5); self.G.wrap(o, self.sk(-0.0052, back))


# the sleeve over the shoulder: arm(s, t, off) — s metres round the arm (+ = forward), t metres down it
PP = None
def arm(s_, t, off, R_=0.086):
    s_ = s_ * 0.775                                                  # a close tube round the arm, not a ball
    global PP
    if PP is None: PP = [Vector((q.x, q.y)) for q in smooth_path([(0.134, 0.526, 0), (0.184, 0.512, 0), (0.230, 0.466, 0), (0.258, 0.395, 0), (0.274, 0.270, 0)], 0.004)]
    k = max(0.0, min(len(PP) - 1.001, t / 0.004)); i = int(k); c = PP[i].lerp(PP[i + 1], k - i); d = (PP[min(len(PP) - 1, i + 3)] - PP[max(0, i - 2)]).normalized(); n = Vector((-d.y, d.x)); n = n if n.y > 0 or n.x > 0 else -n; ph = s_ / R_; r = R_ + off; q = c + n * (r * math.cos(ph) - R_); return Vector((q.x, q.y, r * math.sin(ph)))
an = lambda s_, t, o=0.0: -((arm(s_ + 0.002, t, o) - arm(s_ - 0.002, t, o)).cross(arm(s_, t - 0.002, o) - arm(s_, t + 0.002, o))).normalized()
afr = lambda s_, t, o: frame(arm(s_, t, o), an(s_, t), up=arm(s_, t - 0.01, 0) - arm(s_, t + 0.01, 0))
def sleeve(G, m, half, off=0.0, th=0.009, bev=0.004, dens=0.75, bind=None, **k):
    """Padding or plate over the upper arm, both sides; half outline in (s, -t)."""
    half = [(x * (1 + 0.34 * ease_(1 - abs(-y - 0.055) / 0.075)), y) for x, y in [(q.x, q.y) for q in even([(x, y, 0) for x, y in half], 0.02)]]      # wider round the joint: it closes the gap behind the plates when the arm goes forward
    P = soften(both(half), 0.004); o = G.board(P, th, m, bev=bev, seg=3, step=0.012, dens=dens, **k); G.wrap(o, lambda v: arm(v.x, -v.y, v.z + off)); G.mir(o)
    if bind: t = G.tree(o); e = [arm(x, -y, 0.05) for x, y in inset(P, 0.0055)]; G.mir(G.strip(e + [e[0]], 0.0110, bind, t, ds=0.0115, curve=False, th=0.0026))
    return o


def collar(G, M, m, y0=0.485, y1=0.560, gap=0.040, th=0.013, back=0.015, rows=3, bind=None):
    """Padded collar, open in front."""
    C = Skin([(0.44, 0.128), (0.50, 0.113), (0.56, 0.101), (0.66, 0.100)], [(0.44, 0.112), (0.50, 0.110), (0.56, 0.106), (0.66, 0.108)], [(0.44, 0.000), (0.66, 0.012)], p=2.15); H = C.half(0.54); top = lambda u: lerp(y1, y1 + back, ease_(min(1, abs(u) / H))); bot = lambda u: lerp(y0, y0 + 0.030, ease_(min(1, abs(u) / H)))
    us = [gap + (2 * H - 2 * gap) * i / 30 for i in range(31)]; f = lambda u: min(u, 2 * H - u); P = [(u, bot(f(u))) for u in us] + [(u + (0.012 if k == 0 else -0.012 if k == 30 else 0), top(f(u))) for k, u in reversed(list(enumerate(us)))]; cu = lambda u, y: u * C.half(y) / H
    o = G.board(P, th, m, bev=0.0048, seg=3, step=0.0115, sharp=50, dome=lambda x, y: 0.0030 * abs(math.sin(PI * rows * (y - bot(f(x))) / max(1e-3, top(f(x)) - bot(f(x))))) ** 0.5); G.wrap(o, lambda v: C.at(cu(v.x, v.y), v.y, v.z)); t = G.tree(o)
    for k in [i / rows for i in range(1, rows)]: G.strip([C.at(cu(u, lerp(bot(f(u)), top(f(u)), k)), lerp(bot(f(u)), top(f(u)), k), 0.03) for u in us], 0.0045, M.seam, t, ds=0.0115, curve=False, th=0.0010)
    if bind: G.strip([C.at(cu(u, top(f(u)) - 0.005), top(f(u)) - 0.005, 0.03) for u in us], 0.0110, bind, t, ds=0.0115, curve=False, th=0.0026)
    for c in (0.0, H):                                               # the cloth that joins it to the carrier, before and behind
        b = G.board([(-0.120, 0.405), (0.120, 0.405), (0.120, y0 + 0.022), (-0.120, y0 + 0.022)] if not c else [(-0.120, 0.405), (0.120, 0.405), (0.120, y0 + 0.040), (-0.120, y0 + 0.040)], 0.0050, m, bev=0.001, step=0.012, dens=0.6); G.wrap(b, lambda v, c=c: C.at(C.half(v.y) * (c > 0) + v.x, v.y, v.z - 0.0085))
    return C, H, t


def radio(G, M, B, x, y, mp, rub, back=False, o=0.030):
    """Small radio in its sleeve on the chest, with a stub aerial."""
    A = B.fr(x, y, o, back); q = [G.board(rrect(0.046, 0.082, 0.006, 3), 0.0250, M.cl2, bev=0.0050, seg=3, step=0), G.board(rrect(0.040, 0.030, 0.004, 3, 0, 0.046), 0.0210, mp, bev=0.0024, step=0, z=0.002), G.cyl((-0.011, 0.060, 0.012), (-0.011, 0.118, 0.012), 0.0040, rub, seg=10, r2=0.0030, bev=0.0008), G.cyl((0.009, 0.060, 0.012), (0.009, 0.070, 0.012), 0.0062, rub, seg=14, bev=0.001), G.strip([(0, 0.066, 0.026), (0, 0.040, 0.0285), (0, 0.006, 0.0275)], 0.016, M.web2, nrm=FR, th=0.0018), G.board(rect(0.022, 0.018, 0.003), 0.0016, M.pile, bev=0.0004, step=0, z=0.0290)]
    shift(G, q[5:], (0, 0.008, 0)); [G.move(o_, A) for o_ in q]; return A


# ------------------------------------------------------------------ プレートキャリア (青)
def ar_plate():
    G = Gear('ar_plate', seed=61); G.gain = 0.84; C = SLATE; M = sewn('p', C); blueweb(M, 'p'); blu = blues('p'); B = Body(G, M); put = B.put; pl = poly('plp', (0.026, 0.027, 0.024)); rub = rubber(); gm = gunmetal()
    tn = cloth('tnp', (0.026, 0.034, 0.046), 'canvas', p=0.0016, crease=0, fade=0.3, decals=[dict(img=dec('tape_plate'), at=(0, 0.3380, 0.155), n=(0, 0, 1), w=0.100, h=0.0285, rough=0.8, relief=0.0006, worn=0.1, depth=0.08)]); B.lining(y0=0.072)
    half = [(0, 0.060), (0.112, 0.060), (0.140, 0.082), (0.142, 0.250), (0.128, 0.318), (0.112, 0.372), (0.112, 0.408), (0.072, 0.408), (0.058, 0.392), (0, 0.390)]
    for back in (False, True):
        T = B.panel(half, M.cl, 0.0180, 0.004, back, M.bind, dome=lambda x, y: 0.0060 * ease_((0.118 - abs(x)) / 0.018) * ease_((y - 0.082) / 0.018) * ease_((0.356 - y - 0.45 * max(0, abs(x) - 0.06)) / 0.02)); B.molle(T, -0.1140, 0.1140, [0.112 + 0.0345 * k for k in range(5)], back)
        if not back:
            o = G.board(rect(0.150, 0.050, 0.004, 3), 0.0022, M.pile, bev=0.0006, step=0.0125); shift(G, [o], (0, 0.3380, 0)); G.drape(o, T, FR, lift=0.0002); o = G.board(rect(0.108, 0.030, 0.003, 3), 0.0030, tn, bev=0.0008, step=0.0125); G.drape(o, T, FR, lift=0.0022, at=(0, 0.3380, 0)); tnm = tn
        else:
            o = G.strip([B.pt(-0.034, 0.380, 0.030, True), B.pt(-0.026, 0.398, 0.045, True), B.pt(0.026, 0.398, 0.045, True), B.pt(0.034, 0.380, 0.030, True)], 0.0230, M.web, nrm=(0, 0.35, -1), th=0.0044); [B.tab(0.026, 0.030, M.web2, s * 0.036, 0.366, 0.0275, True) for s in (1, -1)]; o = G.board(rect(0.170, 0.042, 0.004, 3), 0.0022, M.pile, bev=0.0006, step=0.0125); G.drape(o, T, (0, 0, -1), lift=0.0002, at=(0, 0.3120, 0))
    # flat front flap with three sleeves for magazines lying against the plate, closed by shock cord
    for s in (-1, 0, 1):
        x = s * 0.0770; o = G.soft((0, 0, 0.0140), (0.0700, 0.0980, 0.0270), blu, r=0.008, res=0.0085, rxy=(0.004, 0.010), slack=0.05, press=0.0006, fold=0.0020, dens=1.05); t = G.tree(o); q = [o, G.strip([(a, b, 0.1) for a, b in ((-0.031, 0.042), (-0.031, -0.043), (0.031, -0.043), (0.031, 0.042))], 0.0034, M.seam, t, FR, ds=0.010, curve=False, th=0.0008), G.strip([(-0.030, 0.0385, 0.1), (0, 0.0385, 0.1), (0.030, 0.0385, 0.1)], 0.0150, M.bind, t, FR, ds=0.010, th=0.0018), G.strip([(0, 0.046, 0.1), (0, 0.014, 0.1), (0, -0.012, 0.1)], 0.0170, M.web2, t, FR, ds=0.008, th=0.0020)]; q += [G.board(rect(0.0200, 0.0160, 0.0040, 3), 0.0032, rub, bev=0.0010, step=0, z=0.0220)]; shift(G, q[-1:], (0, -0.0120, 0))
        q += [G.tube([(-0.026, 0.0385, 0.0205), (-0.018, 0.049, 0.018), (0.018, 0.049, 0.018), (0.026, 0.0385, 0.0205)], 0.0018, M.thr, seg=7, bend=0.006)]; A = B.fr(x, 0.1180, 0.0245); [G.move(o_, A) for o_ in q]
    B.band(0.075, 0.190, M.cl2, off=0.006, th=0.0090, bind=M.bind, cut=(0.118, 0.118), rows=(0.1010, 0.1330, 0.1650))
    for s in (1, -1):
        for y in (0.102, 0.164): B.tab(0.034, 0.026, M.web2, s * 0.1290, y, 0.0230); put('bk', lambda: buckle(G, pl, 0.0220), B.fr(s * 0.1560, y, 0.0180) @ R90)
    B.strap(M.web, w=0.040, pad=blu, pw=0.078, pt=0.020, o0=0.026); B.on_strap('ld', lambda: ladder(G, pl, 0.0380), 0.10, turn=False); B.on_strap('ld', None, 0.90, turn=False); B.on_strap('lp', lambda: [G.board(rect(0.014, 0.060, 0.003, 2), 0.0024, M.web2, bev=0.0008, step=0)], 0.34); B.on_strap('lp', None, 0.66)
    radio(G, M, B, 0.0960, 0.2850, pl, rub, o=0.0285)
    # a long pouch across the breast, from the right shoulder down to the middle: what tells it from the soft vest
    o = G.soft((0, 0, 0.0170), (0.0560, 0.1500, 0.0330), blu, r=0.011, res=0.0088, rxy=(0.010, 0.016), slack=0.05, press=0.0006, fold=0.0024, dens=1.05); t = G.tree(o); L = G.board(rect(0.0590, 0.0520, 0.007, 3, 0, 0.0480), 0.0034, M.cl, bev=0.0012, step=0.010); G.drape(L, t, FR, lift=0.0006); q = [o, L]
    q += [G.strip([(0, y, 0.1) for y in (0.060, 0.034, 0.008, -0.014)], 0.0210, M.web2, G.tree(o, L), FR, ds=0.008, th=0.0022, taut=4)]; b = buckle(G, pl, 0.0210); [G.move(o_, T_((0, 0.0150, 0.0395))) for o_ in b]; q += b; q += [G.strip([(x, -0.0480, 0.1) for x in (-0.030, 0, 0.030)], 0.0200, M.web2, t, FR, ds=0.009, th=0.0020)]
    A = B.fr(-0.0620, 0.2520, 0.0230) @ Matrix.Rotation(RAD(38), 4, 'Z'); [G.move(o_, A) for o_ in q]
    return G


# ------------------------------------------------------------------ 突撃用アーマー「鋼鬣」(紫)
def ar_assault():
    G = Gear('ar_assault', seed=62); G.gain = 0.80; C = (0.108, 0.072, 0.039); M = sewn('a', C, web=(0.060, 0.042, 0.026), scuff=0.22); B = Body(G, M, 0.002); put = B.put; pl = poly('pla', (0.030, 0.025, 0.021)); rub = rubber(); ti = steel('tia', (0.20, 0.190, 0.178))
    sp = hard('spa', (0.060, 0.052, 0.044), rough=0.46, metal=0.75, wear=1.1, wearc=(0.48, 0.44, 0.38), wearr=0.24, edge=0.0044, patina=((0.040, 0.026, 0.016), 0.6), scratch=1.3, grain=0.0003, grainsc=440, noisec=0.28, rvar=0.2, decals=[dict(img=dec('stencil_mane'), at=(0, 0.1480, 0.15), n=(0, 0, 1), w=0.115, h=0.030, rough=0.55, worn=0.35, depth=0.10)])
    sv = hard('sva', (0.150, 0.052, 0.330), rough=0.36, metal=0.35, wear=1.0, wearc=(0.46, 0.38, 0.60), wearr=0.28, edge=0.0040, patina=((0.080, 0.028, 0.190), 0.5), scratch=0.9, grain=0.0003, grainsc=440, noisec=0.24, rvar=0.2)       # the mane, the lowest plate and the shoulder straps in violet: the colour of its tier
    vw = cloth('vwa', (0.120, 0.044, 0.255), 'webbing', stitch=(-0.0105, 0.0105), stitchc=(0.300, 0.160, 0.500), fade=0.5, fadec=(0.270, 0.140, 0.460), crease=0, wdark=0.55)
    em = cloth('ema', (0.030, 0.024, 0.018), 'canvas', p=0.0014, crease=0, fade=0.3, decals=[dict(img=dec('patch_mane'), at=(0, 0.3150, 0.15), n=(0, 0, 1), w=0.060, h=0.060, rough=0.75, relief=0.0009, worn=0.08, depth=0.10)]); B.lining(y0=0.045)
    half = [(0, 0.030), (0.118, 0.030), (0.150, 0.060), (0.156, 0.240), (0.142, 0.318), (0.120, 0.380), (0.118, 0.425), (0.070, 0.430), (0.058, 0.408), (0, 0.402)]
    for back in (False, True):
        T = B.panel(half, M.cl, 0.0150, 0.004, back, M.bind); B.molle(T, -0.1330, 0.1330, (0.060,), back)
        # thick strike plate in two parts standing proud of the cloth
        for hp, z, tl in (([(0, 0.0950), (0.080, 0.0950), (0.116, 0.1170), (0.120, 0.1960), (0.106, 0.2080), (0, 0.2020)], 0.0200, 0.006), ([(0, 0.2060), (0.108, 0.2120), (0.124, 0.2240), (0.122, 0.2700), (0.096, 0.3560), (0.078, 0.3720), (0, 0.3720)], 0.0240, 0.010)):
            y0, y1 = hp[-1][1], hp[0][1]; ob = plate(G, both(hp), sp, th=0.0085, z=z, trim=None, r=0.007, bev=0.0030, dome=lambda x, y, y0=y0, y1=y1, tl=tl: 0.0070 * max(0, 1 - abs(x) / 0.12) + tl * max(0, (max(y0, y1) - y) / abs(y1 - y0)) * 0.5, step=0.0115, dens=1.15); G.wrap(ob, B.sk(0, back)); tt = G.tree(*ob)
            ys = (0.1100, 0.1960) if z < 0.022 else (0.2270, 0.3560)
            for s in (1, -1):
                for x, y in ((0.0800 if z < 0.022 else 0.1110, ys[0]), (0.1080 if z < 0.022 else 0.0780, ys[1])): h = G.on(tt, B.pt(s * x, y, 0.03, back), (0, 0, -1 if back else 1)); put('hx', lambda: hexbolt(G, ti, 0.0046, 0.0030), frame(h[0] - h[1] * 0.0004, h[1]))
            if not back and z > 0.022: o = G.board(soften([(-0.0330, 0.0320), (0.0330, 0.0320), (0.0330, -0.0110), (0, -0.0360), (-0.0330, -0.0110)], 0.003), 0.0030, em, bev=0.0008, step=0.0100); G.drape(o, tt, FR, lift=0.0006, at=(0, 0.3150, 0))
        if back: G.strip([B.pt(-0.040, 0.388, 0.022, True), B.pt(-0.030, 0.412, 0.042, True), B.pt(0.030, 0.412, 0.042, True), B.pt(0.040, 0.388, 0.022, True)], 0.0260, M.web, nrm=(0, 0.35, -1), th=0.0054); [B.tab(0.030, 0.026, M.web2, s * 0.042, 0.384, 0.0195, True) for s in (1, -1)]
    B.band(0.060, 0.215, M.cl2, off=0.006, th=0.0110, bind=M.bind, cut=(0.122, 0.122), rows=())
    for s in (1, -1):                                               # side plates, buckles before and behind
        um = B.S.half(0.14) / 2; ob = plate(G, soften([(s * um + x, y) for x, y in ((-0.052, 0.078), (0.052, 0.078), (0.062, 0.094), (0.056, 0.196), (-0.056, 0.196), (-0.062, 0.094))], 0.006), sp, th=0.0065, z=0.0165, r=0.002, bev=0.0024, step=0.0115, dens=1.05); G.wrap(ob, B.sk()); [put('hx', None, B.fr(s * um + dx, y, 0.0228) @ Matrix.Scale(0.85, 4)) for dx in (-0.044, 0.044) for y in (0.096, 0.184)]
        for y in (0.098, 0.176):
            for u, k in ((0.1380, 1), (B.S.half(y) - 0.1380, -1)): G.strip([B.S.at(s * (u + d), y, 0.0195) for d in (-0.026, 0, 0.026)], 0.0250, M.web, nrm=B.S.nor(s * u, y), th=0.0026); put('bk', lambda: buckle(G, pl, 0.0250), B.fr(s * (u + 0.002), y, 0.0215) @ R90)
    B.strap(vw, w=0.044, pad=M.cl, pw=0.070, pt=0.017, o0=0.022); B.on_strap('ld', lambda: ladder(G, pl, 0.0420), 0.11, turn=False); B.on_strap('ld', None, 0.89, turn=False)
    # the mane: blades of steel in two rows, rising from the collar over the shoulders to the arm
    Cc, H, tc = collar(G, M, M.cl2, y0=0.478, y1=0.548, gap=0.052, back=0.020, rows=2, bind=M.bind)
    bl = lambda w, h: [(-w * 0.5, 0), (w * 0.5, 0), (w * 0.56, h * 0.42), (w * 0.10, h), (-w * 0.42, h * 0.50)]
    for k in range(15):
        u = lerp(0.072, 2 * H - 0.072, k / 14); f = min(u, 2 * H - u) / H; y = lerp(0.492, 0.518, f); cu = u * Cc.half(y) / H; h = lerp(0.046, 0.066, f) * (1.0 if k % 2 else 0.86); n = Cc.nor(cu, y); A = frame(Cc.at(cu, y, 0.0150 if k % 2 else 0.0170), (n + Vector((0, 0.10, 0))).normalized()); put(f'bl{k % 2}', lambda: [G.board(soften(bl(0.0270, 0.0560), 0.0022, 2), 0.0042, sv, bev=0.0016, step=0.009, dome=lambda x, y: 0.0050 * max(0, 1 - abs(x) / 0.014) + 5.0 * y * y)], A @ Matrix.Diagonal((1, h / 0.056, 1, 1)))
        put('rv', lambda: rivet(G, ti, 0.0034, 0.0022), A @ T_((0, 0.0070, 0.0078)))
    for o in [G.strip([Cc.at(u * Cc.half(0.5) / H, lerp(0.488, 0.514, min(u, 2 * H - u) / H), 0.0165) for u in [lerp(0.056, 2 * H - 0.056, i / 30) for i in range(31)]], 0.0180, M.web, nrm=lambda t: Cc.nor(lerp(0.056, 2 * H - 0.056, t), 0.5), th=0.0048, curve=False)]: pass
    sleeve(G, M.cl, [(0, -0.232), (0.118, -0.232), (0.122, -0.11), (0.098, -0.006), (0, -0.002)], off=-0.006, bind=M.bind)
    for i, (t0, t1, w) in enumerate(((0.016, 0.090, 0.096), (0.074, 0.150, 0.108), (0.134, 0.210, 0.112))):
        n = 5; P = [(-w, -t0)]; W = 2 * w / n
        for k in range(n): x = -w + W * k; P += [(x + W * 0.04, -t1 + 0.030), (x + W * 0.50, -t1 - 0.004), (x + W * 0.96, -t1 + 0.030)]
        P += [(w, -t0)]; z0 = 0.0035 + 0.0012 * i; ob = G.board(soften(P, 0.0035, 2), 0.0056, sv, bev=0.0019, step=0.0110, z=z0, dens=1.15, dome=lambda x, y, t0=t0, t1=t1, W=W, w=w: 0.0150 * ease_((-y - t0) / (t1 - t0)) + 0.0042 * max(0, 1 - abs(((x + w) % W) - W / 2) / (W * 0.45)) * ease_((-y - t0) / 0.03)); G.wrap(ob, lambda v: arm(v.x, -v.y, v.z)); G.mir(ob); [[put('rv', None, A), put('rv', None, MX @ A)] for k in range(n) for A in (afr(-w + W * (k + 0.5), t0 + 0.022, z0 + 0.0056 + 0.0150 * ease_(0.022 / (t1 - t0)) + 0.0030),)]
    radio(G, M, B, 0.1060, 0.0960, pl, rub, back=True, o=0.0200) if 0 else None
    gf = B.panel(None, M.cl, 0.0120, 0.010, False, M.bind, closed=both([(0, -0.052), (0.046, -0.050), (0.078, -0.020), (0.090, 0.034), (0, 0.036)]), r=0.012); o = plate(G, both([(0, -0.034), (0.036, -0.032), (0.060, -0.010), (0.066, 0.016), (0, 0.018)]), sv, th=0.0055, z=0.0235, r=0.005, bev=0.0020, step=0.0115, dome=lambda x, y: 0.004 * max(0, 1 - abs(x) / 0.07)); G.wrap(o, B.sk()); return G


# ------------------------------------------------------------------ 肩部装甲付きアーマー「鎧武者」(紫)
def ar_samurai():
    G = Gear('ar_samurai', seed=63); G.gain = 0.80; C = (0.040, 0.029, 0.023); M = sewn('s', C, pale=2.8, web=(0.030, 0.022, 0.018)); B = Body(G, M, 0.0); put = B.put; st = steel('sts', (0.17, 0.165, 0.160)); gm = gunmetal('gms', (0.050, 0.046, 0.043))
    lac = hard('lacs', (0.050, 0.030, 0.0215), rough=0.34, metal=0.10, wear=0.95, wearc=(0.235, 0.160, 0.105), wearm=0.35, wearr=0.40, edge=0.0024, patina=((0.022, 0.014, 0.011), 0.5), scratch=0.8, grain=0.00018, grainsc=520, noisec=0.30, rvar=0.18)
    lav = hard('lavs', (0.150, 0.052, 0.330), rough=0.30, metal=0.15, wear=0.9, wearc=(0.40, 0.29, 0.58), wearm=0.1, wearr=0.40, edge=0.0024, patina=((0.080, 0.028, 0.190), 0.45), scratch=0.7, grain=0.00018, grainsc=520, noisec=0.26, rvar=0.18)       # the lowest rows in violet lacquer: the colour of its tier
    IND = (0.120, 0.044, 0.255); ai = cloth('ai', IND, 'lace', rough=0.72, bump=0.00035, fade=0.6, fadec=(0.270, 0.140, 0.460), crease=0, wdark=0.6, dirt=0.25); wh = cloth('whs', (0.34, 0.31, 0.25), 'lace', rough=0.75, bump=0.00035, fade=0.3, crease=0, wdark=0.5, dirt=0.3); B.lining()
    half = [(0, -0.020), (0.132, -0.020), (0.172, 0.030), (0.184, 0.200), (0.182, 0.262), (0.168, 0.330), (0.146, 0.400), (0.134, 0.480), (0.066, 0.490), (0.056, 0.446), (0, 0.434)]
    for back in (False, True): B.panel(half, M.cl, 0.0130, 0.0, back, M.bind, dome=lambda x, y: 0.0014 * abs(math.sin(x * 95)) ** 0.6)
    for s in (1, -1): um = B.S.half(0.13) / 2; P = [(s * (um + a), y) for a, y in ((-0.135, 0.0), (0.135, 0.0), (0.135, 0.28), (0.10, 0.32), (0, 0.262), (-0.10, 0.32), (-0.135, 0.28))]; B.panel(None, M.cl2, 0.0095, -0.0035, False, M.bind, closed=P[::s], dens=0.8)
    def scales(y0, y1, x0, x1, n, back, z, m=lac, tilt=0.0060):
        """One row of small scales, each with a rounded head, overlapping sideways, laced in two lines."""
        w = (x1 - x0) / n; h = y1 - y0; B_ = []
        for k in range(n):
            x = x0 + w * (k + 0.5); o = G.board(soften([(x - w * 0.60, y0), (x + w * 0.52, y0), (x + w * 0.52, y1 - w * 0.28), (x + w * 0.10, y1), (x - w * 0.60, y1 - w * 0.10)], w * 0.14, 2), 0.0034, m, bev=0.0011, seg=2, step=0.0140, z=z + 0.0011 * (k % 2), dens=1.1, dome=lambda a, b, x=x, w=w: 0.0024 * max(0, 1 - abs(a - x) / (w * 0.5)) + tilt * max(0, (y1 - b) / h)); B_.append(o)
        return B_
    top = [0.398, 0.346, 0.294, 0.242, 0.190, 0.138, 0.086, 0.034]; hw = [0.074, 0.098, 0.118, 0.126, 0.126, 0.122, 0.120, 0.120]
    for back in (False, True):
        for i, (y, w) in enumerate(zip(top, hw)):
            n = max(5, round(2 * w / 0.0205)); ob = scales(y - 0.058, y, -w, w, n, back, 0.0135, lav if i == 7 else lac); G.wrap(ob, B.sk(0, back)); q = [B.pt(lerp(-w, w, k / 20), y - 0.0125, 0.0215, back) for k in range(21)]
            G.strip(q, 0.0085, ai if i % 3 else wh, nrm=lambda t, w=w, y=y, back=back: B.S.nor(B.u(lerp(-w, w, t), y, back), y), th=0.0030, curve=False, lift=0.0006, edge=0.0008)
            if i < 7:
                m_ = max(3, round(2 * w / 0.038)); ww = min(w, hw[i + 1])
                for k in range(m_): x = lerp(-ww + 0.011, ww - 0.011, k / (m_ - 1)); put('la', lambda: [G.tube([(a, 0.0085, -0.006), (a, 0.0085, 0.0030), (a, -0.0015, 0.0050), (a, -0.0200, 0.0020), (a, -0.0200, -0.006)], 0.0021, ai, seg=7, bend=0.004, n=3) for a in (-0.0026, 0.0026)], B.fr(x, y - 0.0480, 0.0235, back))
    # breast plate: one solid plate over the upper rows, with its moulding and the clasp
    for back in (False, True):
        ch = both([(0, 0.3580), (0.060, 0.3600), (0.098, 0.3700), (0.112, 0.3920), (0.104, 0.4180), (0.082, 0.4380), (0.060, 0.4220), (0, 0.4160)]); ob = plate(G, ch, lac, th=0.0070, z=0.0215, trim=st, tw=0.0030, r=0.005, bev=0.0020, tin=0.0008, step=0.0115, dome=lambda x, y: 0.0050 * max(0, 1 - abs(x) / 0.10)); G.wrap(ob, B.sk(0, back)); [put('rs', lambda: rivet(G, st, 0.0044, 0.0028), B.fr(s * x, y, 0.0285 + 0.005 * max(0, 1 - x / 0.10), back)) for s in (1, -1) for x, y in ((0.094, 0.386), (0.078, 0.424), (0.040, 0.372))]
    cr = [G.lathe([(0.0200, 0), (0.0200, 0.0024), (0.0178, 0.0034), (0.0160, 0.0024), (0.0055, 0.0024), (0.0050, 0.0044), (0, 0.0050)], (0, 0, 0), 'z', st, seg=32, cap=False)] + [G.board([(math.cos(a) * 0.0058 - math.sin(a) * p, math.sin(a) * 0.0058 + math.cos(a) * p) for p in ()] or [(r_ * math.cos(b), r_ * math.sin(b)) for r_, b in ((0.0062, a - 0.22), (0.0112, a - 0.30), (0.0150, a), (0.0112, a + 0.30), (0.0062, a + 0.22))], 0.0022, st, bev=0.0006, step=0, z=0.0020) for a in (TAU * k / 8 for k in range(8))]; [G.move(q, B.fr(0, 0.3900, 0.0330)) for q in cr]
    # side cords and toggles
    for s in (1, -1):
        for y in (0.075, 0.150, 0.215):
            a, b = 0.128, B.S.half(y) - 0.128; P = [B.S.at(s * lerp(a, b, k / 8), y + 0.004 * math.sin(PI * k / 8), 0.0140) for k in range(9)]; [G.tube([p + Vector((0, d, 0)) for p in P], 0.0028, ai, seg=8) for d in (0.0032, -0.0032)]; u = (a + b) / 2; put('kn', lambda: [G.lathe([(0, -0.0135), (0.0058, -0.0110), (0.0078, -0.004), (0.0078, 0.004), (0.0058, 0.0110), (0, 0.0135)], (0, 0, 0.004), 'x', st, seg=16, cap=False), *[G.tube([(x, 0.0095, 0.003), (x, 0, 0.0115), (x, -0.0095, 0.003)], 0.0018, ai, seg=6, bend=0.008) for x in (-0.006, 0.006)]], B.fr(s * u, y + 0.004, 0.0150))
    B.strap(M.lea, w=0.046, x=0.090, y0=0.392, y1=0.392, o0=0.028, th=0.0058, pad=M.cl, pw=0.064, pt=0.013); B.on_strap('sl', lambda: slide(G, st, 0.048, 0.0032, 0.028, 0.0040, bar=False), 0.13); B.on_strap('sl', None, 0.87); B.on_strap('rs', None, 0.03, lift=-0.0004); B.on_strap('rs', None, 0.97, lift=-0.0004)
    # great shoulder shields: flat, broad, seven laced rows, hung from a steel head plate
    sleeve(G, M.cl, [(0, -0.236), (0.112, -0.236), (0.118, -0.11), (0.096, -0.004), (0, 0.0)], off=-0.006, bind=M.bind)
    flat_ = lambda v, o=0.0: (lambda s_, t: arm(s_ * (1 - 0.06 * ease_(t / 0.2)), t, o + v.z + 0.020 * ease_((abs(s_) - 0.060) / 0.07)))(v.x, -v.y)
    hd = plate(G, both([(0, -0.050), (0.098, -0.054), (0.108, -0.040), (0.096, -0.008), (0.060, 0.000), (0, 0.004)]), lac, th=0.0064, z=0.0040, trim=st, tw=0.0032, r=0.005, bev=0.0019, tin=0.0008, step=0.0115); G.wrap(hd, flat_); [G.mir(o) for o in hd]
    for i in range(4):
        y1 = -0.036 - 0.0480 * i; w = 0.108 + 0.0045 * i; ob = scales(y1 - 0.0560, y1, -w, w, 11, False, 0.0052 + 0.0006 * i, lav if i == 3 else lac, tilt=0.0105); G.wrap(ob, flat_); [G.mir(o) for o in ob]
        q = [flat_(Vector((lerp(-w, w, k / 20), y1 - 0.0260, 0.0165 + 0.0006 * i))) for k in range(21)]; o = G.strip(q, 0.0100, wh if i == 3 else ai, nrm=lambda t, w=w, y1=y1: an(lerp(-w, w, t), -y1 + 0.026), th=0.0030, curve=False, edge=0.0008); G.mir(o)
        for k in range(6): x = lerp(-w + 0.014, w - 0.014, k / 5); A = frame(flat_(Vector((x, y1 - 0.0480, 0.0195 + 0.0006 * i))), an(x, -y1 + 0.048), up=flat_(Vector((x, y1 - 0.040, 0))) - flat_(Vector((x, y1 - 0.056, 0)))); (i < 3) and (put('la', None, A), put('la', None, MX @ A))
    for x in (-0.078, -0.026, 0.026, 0.078): A = frame(flat_(Vector((x, -0.026, 0.0104))), an(x, 0.026)); put('rs', None, A); put('rs', None, MX @ A)
    for z in (0.045, -0.045): o = G.tube([(0.118, 0.542, z), (0.135, 0.556, z * 1.02), (0.156, 0.550, z * 1.05), (0.172, 0.532, z * 1.08)], 0.0034, ai, seg=8, bend=0.012); G.mir(o); A = frame((0.1480, 0.5555, z * 1.04), (0.2, 1, 0), up=(1, -0.3, 0)); put('kn', None, A); put('kn', None, MX @ A)
    collar(G, M, M.cl2, y0=0.480, y1=0.538, gap=0.060, back=0.022, rows=2, bind=M.bind); return G


# ------------------------------------------------------------------ 精鋭用プレートキャリア「隼」(金)
def ar_elite():
    G = Gear('ar_elite', seed=64); G.gain = 0.82; C = (0.0190, 0.0190, 0.0200); M = sewn('e', C, pale=2.5, web=(0.0150, 0.0148, 0.0150), scuff=0.08, p=0.0020, dirt=0.18); B = Body(G, M, 0.0); put = B.put; gd = gold('gde'); pl = poly('ple', (0.018, 0.019, 0.021)); rub = rubber(); INK = (0.235, 0.225, 0.205); gf_ = gilt('gfe'); ink = hard('inke', (0.020, 0.018, 0.016), rough=0.42, metal=0.5, wear=0.5, wearc=(0.30, 0.22, 0.10))
    cer = hard('cere', (0.0260, 0.0265, 0.0285), rough=0.38, metal=0.30, wear=0.8, wearc=INK, wearm=0.3, wearr=0.30, edge=0.0026, patina=((0.016, 0.016, 0.017), 0.4), scratch=0.5, grain=0.00022, grainsc=640, noisec=0.16, dirt=0.15, decals=[dict(img=dec('stencil_elite'), at=(-0.0835, 0.1560, 0.14), n=(0, 0, 1), w=0.050, h=0.0132, rough=0.45, worn=0.10, depth=0.10)])
    car = carbon('care'); B.lining(y0=0.098)
    half = [(0, 0.085), (0.088, 0.085), (0.124, 0.118), (0.132, 0.245), (0.118, 0.318), (0.108, 0.372), (0.108, 0.412), (0.074, 0.412), (0.060, 0.394), (0, 0.392)]
    for back in (False, True):
        T = B.panel(half, M.cl, 0.0120, 0.004, back, None, seam=M.seam, bev=0.004); gg = -1 if back else 1
        ce = both([(0, 0.1160), (0.030, 0.1060), (0.044, 0.1300), (0.050, 0.2100), (0.040, 0.2820), (0.056, 0.3420), (0.050, 0.3740), (0, 0.3700)]); ob = plate(G, ce, gf_, th=0.0100, z=0.0165, r=0.004, bev=0.0028, step=0.0105, dens=1.2, dome=lambda x, y: 0.0110 * max(0, 1 - abs(x) / 0.055)); G.wrap(ob, B.sk(0, back))
        b = border(G, inset(soften(ce, 0.004), 0.0042), inset(soften(ce, 0.004), 0.0051), 0.0008, gd, 0.0262, lambda x, y: 0.0110 * max(0, 1 - abs(x) / 0.055), 0.0100, b=0.0003); G.wrap(b, B.sk(0, back))
        for s in (1, -1):                                           # five feathers of composite on each side, the lowest outermost
            for i in range(5):
                y = 0.3400 - 0.0440 * i; P = [(0.050 - 0.002 * i, y + 0.022), (0.096 + 0.004 * i - 0.014 * (i == 0), y + 0.034 - 0.004 * i), (0.118 + 0.002 * i - 0.016 * (i == 0), y + 0.014 - 0.004 * i), (0.108 + 0.002 * i - 0.010 * (i == 0), y - 0.020 - 0.006 * i), (0.060, y - 0.034), (0.046 - 0.001 * i, y - 0.026)]; P = P if s > 0 else mirx(P); m = gf_ if i == 4 else car if i % 2 else cer
                ob = plate(G, P, m, th=0.0056, z=0.0150 + 0.0006 * i, r=0.005, bev=0.0018, step=0.0105, dens=1.1, dome=lambda x, yy, y=y: 0.0075 * max(0, min(1, (y + 0.030 - yy) / 0.065)) ); G.wrap(ob, B.sk(0, back)); e = [(s * (0.107 + 0.002 * i - 0.010 * (i == 0)), y - 0.0160 - 0.006 * i), (s * 0.084, y - 0.0235 - 0.003 * i), (s * 0.061, y - 0.0300)]; G.strip([B.pt(x, yy, 0.0150 + 0.0006 * i + 0.0056 + 0.0072, back) for x, yy in e], 0.0034, gf_, nrm=lambda t, s=s, y=y, back=back: B.S.nor(B.u(s * 0.085, y, back), y), th=0.0008, edge=0.0003, curve=False)
        o = G.board(rect(0.100, 0.0200, 0.0030, 2), 0.0018, M.pile, bev=0.0005, step=0.0125); G.drape(o, T, (0, 0, gg), lift=0.0002, at=(0, 0.3840, 0))
    # falcon in black on the keel
    fa = []
    for s in (1, -1):
        for i in range(5): P = [(0.0030, -0.0070 + 0.0052 * i), (0.0400 - 0.0062 * i, 0.0250 - 0.0078 * i), (0.0345 - 0.0057 * i, 0.0155 - 0.0070 * i), (0.0044, -0.0110 + 0.0044 * i - 0.004)]; P = [(s * x, y + 0.004) for x, y in P]; fa.append(G.board(P if s > 0 else P[::-1], 0.0026, ink, bev=0.0006, step=0, z=0.0006 * (4 - i)))
    fa.append(G.board(soften([(-0.0048, 0.0140), (-0.0012, 0.0190), (0.0042, 0.0180), (0.0088, 0.0130), (0.0052, 0.0120), (0.0050, 0.0040), (0.0040, -0.0140), (0.0075, -0.0290), (0, -0.0235), (-0.0075, -0.0290), (-0.0040, -0.0140), (-0.0050, 0.0040)], 0.0010, 2), 0.0046, ink, bev=0.0010, step=0, z=0.0006)); A = B.fr(0, 0.3180, 0.0366); A = A @ Matrix.Scale(1.25, 4); [G.move(q, A) for q in fa]
    # open-work side bands, gilt quick releases
    B.band(0.110, 0.205, M.cl2, off=0.004, th=0.0055, cut=(0.112, 0.112), windows=[(cx, cy, 0.030, 0.0190) for cx in (0.14, 0.38, 0.62, 0.86) for cy in (0.1340, 0.1810)]); [G.strip([B.S.at(s * lerp(0.114, B.S.half(0.157) - 0.114, k / 12), 0.1575, 0.0096) for k in range(13)], 0.0170, M.web2, nrm=lambda t, s=s: B.S.nor(s * lerp(0.114, B.S.half(0.157) - 0.114, t), 0.157), th=0.0024, curve=False) for s in (1, -1)]
    qr = lambda: [G.board(soften([(-0.0170, -0.0230), (0.0130, -0.0230), (0.0190, -0.0110), (0.0190, 0.0110), (0.0130, 0.0230), (-0.0170, 0.0230)], 0.004), 0.0080, pl, bev=0.0022, step=0), G.board(rect(0.0200, 0.0260, 0.0040, 3), 0.0036, gd, bev=0.0011, step=0, z=0.0074), *[G.board(rect(0.0022, 0.0180, 0.0008, 1, -0.005 + 0.005 * k), 0.0010, pl, bev=0.0003, step=0, z=0.0108) for k in range(3)]]
    for s in (1, -1): A = B.fr(s * 0.1300, 0.1575, 0.0110); put('qr', qr, A if s > 0 else MX @ B.fr(0.1300, 0.1575, 0.0110)); A = B.fr(s * (B.S.half(0.157) - 0.1300), 0.1575, 0.0110); put('qr', None, A)
    B.strap(M.web2, w=0.034, pad=M.cl2, pw=0.054, pt=0.011, o0=0.018, y0=0.380, y1=0.380, th=0.0036); B.on_strap('qs', lambda: [G.board(soften(both([(0, -0.019), (0.0170, -0.019), (0.0215, -0.010), (0.0215, 0.010), (0.0170, 0.019), (0, 0.019)]), 0.003), 0.0066, pl, bev=0.0018, step=0), G.board(rect(0.0230, 0.0130, 0.0035, 3), 0.0030, gd, bev=0.0010, step=0, z=0.0062)], 0.14, turn=False); B.on_strap('qs', None, 0.86, turn=False)
    G.tube([B.pt(-0.098, 0.386, 0.020), B.pt(-0.116, 0.300, 0.030), B.pt(-0.128, 0.235, 0.030), B.pt(-0.133, 0.185, 0.020)], 0.0023, rub, seg=8); A = B.fr(-0.0960, 0.3930, 0.0210); q = [G.lathe([(0.0125, 0), (0.0125, 0.0070), (0.0108, 0.0088), (0.0040, 0.0088), (0, 0.0080)], (0, 0, 0), 'z', pl, seg=24, cap=False), G.lathe([(0.0090, 0.0084), (0.0086, 0.0096), (0.0070, 0.0096), (0.0066, 0.0084)], (0, 0, 0), 'z', gd, seg=24, cap=False)]; [G.move(o, A) for o in q]
    # shoulder: long feathers of ceramic and carbon fanned over the arm
    sleeve(G, M.cl2, [(0, -0.196), (0.090, -0.190), (0.108, -0.10), (0.090, -0.008), (0, -0.004)], off=-0.006, th=0.0070, bev=0.003)
    for i, (t0, t1, w) in enumerate(((0.008, 0.086, 0.092), (0.066, 0.140, 0.104), (0.120, 0.196, 0.106))):
        P = [(-w * 0.94, -t0 - 0.008), (-w, -t1 + 0.030), (-w * 0.66, -t1 + 0.006), (0, -t1 - 0.012), (w * 0.66, -t1 + 0.006), (w, -t1 + 0.030), (w * 0.94, -t0 - 0.008), (w * 0.60, -t0), (-w * 0.60, -t0)]; dm = lambda x, y, t0=t0, t1=t1: 0.0120 * ease_((-y - t0) / (t1 - t0)) + 0.0065 * max(0, 1 - abs(x) / 0.05) * ease_((-y - t0 + 0.02) / 0.04); m = gf_ if i == 2 else car if i == 1 else cer; ob = plate(G, P, m, th=0.0060, z=0.0030 + 0.0010 * i, r=0.006, bev=0.0020, step=0.0110, dens=1.15, dome=dm); Q = soften(P, 0.006); b = border(G, inset(Q, 0.0030), inset(Q, 0.0039), 0.0008, gd, 0.0088 + 0.0010 * i, dm, 0.0110, b=0.0003); ob.append(b); G.wrap(ob, lambda v: arm(v.x, -v.y, v.z)); [G.mir(o) for o in ob]
        for s_ in (1, -1): A = afr(s_ * w * 0.80, t0 + 0.022, 0.0092 + 0.0010 * i + 0.0120 * ease_(0.022 / (t1 - t0))); put('hg', lambda: hexbolt(G, gd, 0.0036, 0.0022), A); put('hg', None, MX @ A)
    return G


def carbon(name, c=(0.0110, 0.0125, 0.0140), rough=0.24, metal=0.25):
    """Twill of carbon fibre under clear resin."""
    if name in MATS: return MATS[name]['mat']
    m = cloth(name, c, 'canvas', p=0.0042, rough=rough, bump=0.00010, wdark=1.3, fade=0.35, fadec=(0.085, 0.092, 0.098), crease=0, dirt=0.10, noisec=0.10, edge=0.002, scuff=0.0, metal=metal); return m


# ------------------------------------------------------------------ 指揮官用装甲「鉄城」(金・ボス限定)
def ar_bastion():
    G = Gear('ar_bastion', seed=65); G.gain = 0.80; C = (0.0165, 0.0170, 0.0180); M = sewn('b', C, pale=3.2, web=(0.0125, 0.0125, 0.0130), scuff=0.12); B = Body(G, M, 0.003); put = B.put; gd = gold('gdb', patina=((0.095, 0.053, 0.022), 0.45)); gf_ = gilt('gfb'); gm = gunmetal('gmb', (0.060, 0.061, 0.065))
    K = dict(rough=0.46, metal=0.70, wear=1.15, wearc=(0.42, 0.41, 0.40), wearr=0.22, patina=((0.024, 0.021, 0.019), 0.65), scratch=1.4, grain=0.00032, grainsc=420, noisec=0.30, rvar=0.2)
    st = hard('stb', (0.038, 0.041, 0.045), edge=0.0046, decals=[dict(img=dec('stencil_bastion'), at=(0, 0.3250, -0.15), n=(0, 0, -1), w=0.120, h=0.037, rough=0.5, worn=0.15, depth=0.12)], **K); s2 = hard('st2b', (0.066, 0.069, 0.074), edge=0.0036, **K); B.lining()
    half = [(0, -0.026), (0.132, -0.026), (0.176, 0.030), (0.188, 0.200), (0.190, 0.262), (0.176, 0.330), (0.154, 0.400), (0.142, 0.495), (0.064, 0.508), (0.052, 0.462), (0, 0.450)]
    for back in (False, True): B.panel(half, M.cl, 0.0140, 0.0, back, M.bind)
    for s in (1, -1): um = B.S.half(0.13) / 2; P = [(s * (um + a), y) for a, y in ((-0.140, 0.0), (0.140, 0.0), (0.140, 0.29), (0.10, 0.325), (0, 0.262), (-0.10, 0.325), (-0.140, 0.29))]; B.panel(None, M.cl, 0.0100, -0.0030, False, M.bind, closed=P[::s], dens=0.8)
    eaves = lambda w, y0, y1, e=0.010, r=0.010: both([(0, y0), (w * 0.62, y0), (w * 0.90, y0 + 0.003), (w + e, y0 + r), (w + e * 0.9, y0 + r + 0.009), (w * 0.985, y0 + r + 0.013), (w * 0.94, y1), (0, y1)])      # a roof line: the corners turned up
    for back in (False, True):
        for i, (y0, y1, w, z) in enumerate(((0.010, 0.082, 0.126, 0.0150), (0.066, 0.140, 0.128, 0.0175), (0.124, 0.200, 0.130, 0.0200), (0.184, 0.262, 0.134, 0.0225))):
            dm = lambda x, y, y0=y0, y1=y1: 0.0120 * max(0, (y1 - y) / (y1 - y0)) ** 1.4 + 0.0050 * max(0, 1 - abs(x) / 0.13); ob = plate(G, eaves(w, y0, y1), gf_ if i == 3 and back else st if i % 2 else s2, th=0.0072, z=z, trim=gd, tw=0.0030, r=0.003, bev=0.0022, tin=0.0008, step=0.0115, dome=dm); G.wrap(ob, B.sk(0, back))
            for s in (1, -1):
                for x in (0.030, 0.074, 0.114): put('rg', lambda: rivet(G, gd, 0.0046, 0.0030), B.fr(s * x, y0 + 0.021, z + 0.0070 + dm(x, y0 + 0.021), back))
        bp = both([(0, 0.2440), (0.090, 0.2440), (0.128, 0.2560), (0.140, 0.2800), (0.126, 0.3500), (0.106, 0.4020), (0.092, 0.4280), (0.070, 0.4300), (0.054, 0.4120), (0, 0.4080)]); dm = lambda x, y: 0.0150 * max(0, 1 - abs(x) / 0.13) ** 0.8 * ease_((y - 0.238) / 0.05) + 0.0060 * ease_((0.262 - y) / 0.02); ob = framed(G, bp, st, th=0.0105, z=0.0250, trim=gf_, tw=0.0100, r=0.005, bev=0.0030, tin=0.0008, step=0.0110, dens=1.15, dome=dm, hi=0.0032); G.wrap(ob, B.sk(0, back))
        # the roof of the castle across the breast: a broad gilt eave with upturned corners and a bowed gable, standing out like a shelf
        rf = both([(0, 0.2360), (0.040, 0.2300), (0.086, 0.2200), (0.128, 0.2220), (0.1560, 0.2420), (0.1600, 0.2560), (0.1420, 0.2520), (0.112, 0.2560), (0.066, 0.2680), (0.030, 0.2860), (0, 0.2960)]); rd = lambda x, y: 0.0150 + 0.0230 * max(0, min(1, (0.2960 - 0.20 * abs(x) - y) / 0.055)) ** 0.9; ob = framed(G, rf, s2, th=0.0070, z=0.0300, trim=gf_, tw=0.0105, r=0.003, bev=0.0022, tin=0.0006, step=0.0095, dens=1.2, dome=rd, hi=0.0030); G.wrap(ob, B.sk(0, back))
        for k in range(-6, 7): x = 0.0205 * k; G.strip([B.pt(x * (1 + 0.10 * t), lerp(0.2860 - 0.22 * abs(x), 0.2420 - 0.12 * abs(x) + 0.10 * max(0, abs(x) - 0.09), t), 0.0374 + rd(x, lerp(0.2860 - 0.22 * abs(x), 0.2420 - 0.12 * abs(x), t)), back) for t in (0, 0.25, 0.5, 0.75, 1)], 0.0062, st, nrm=(0, 0.35, -1 if back else 1), th=0.0040, edge=0.0016, ds=0.009)
        for s in (1, -1):
            for x, y in ((0.118, 0.274), (0.112, 0.352), (0.082, 0.414)): put('hx', lambda: hexbolt(G, gd, 0.0062, 0.0040), B.fr(s * x, y, 0.0352 + dm(x, y), back))
            P = [(s * x, y) for x, y in ((0.022, 0.3900), (0.064, 0.3980), (0.098, 0.3400), (0.112, 0.2860), (0.096, 0.2740), (0.040, 0.2660), (0.022, 0.2720))][::s]
            if not back: ob = plate(G, P, s2, th=0.0042, z=0.0350, r=0.006, bev=0.0016, step=0.0110, dome=dm); G.wrap(ob, B.sk())
    # the keep: three roofs, white walls left dark, two gilt fish on the ridge
    kp = []; roof = lambda w, y, h, e: soften(both([(0, y), (w * 0.72, y), (w, y + h * 0.42), (w * 0.93, y + h * 0.55), (w * 0.60, y + h), (0, y + h)]), 0.0010, 2)
    for w, y, h in ((0.0270, -0.0090, 0.0100), (0.0215, 0.0060, 0.0092), (0.0160, 0.0200, 0.0100)): kp.append(G.board(roof(w, y, h, 0), 0.0054, gd, bev=0.0011, step=0, z=0.0010))
    for w, y0, y1 in ((0.0195, -0.0200, -0.0080), (0.0150, 0.0000, 0.0070), (0.0110, 0.0145, 0.0210)): kp.append(G.board([(-w, y0), (w, y0), (w * 0.96, y1), (-w * 0.96, y1)], 0.0036, gd, bev=0.0006, step=0, z=0.0008)); kp += [G.board(rect(0.0036, (y1 - y0) * 0.50, 0.0005, 1, x, (y0 + y1) / 2), 0.0008, gm, bev=0, step=0, z=0.0042) for x in ((-0.0115, -0.0040, 0.0040, 0.0115) if w > 0.018 else (-0.0070, 0, 0.0070) if w > 0.012 else (-0.0035, 0.0035))]
    kp.append(G.board([(-0.0290, -0.0330), (0.0290, -0.0330), (0.0215, -0.0200), (-0.0215, -0.0200)], 0.0044, gd, bev=0.0009, step=0, z=0.0006)); kp += [G.horn([(s * 0.0082, 0.0285, 0.0040), (s * 0.0100, 0.0330, 0.0042), (s * 0.0082, 0.0372, 0.0040), (s * 0.0050, 0.0392, 0.0036)], 0.0020, 0.0008, gd, n=7, ds=0.002) for s in (1, -1)]; A = B.fr(0, 0.3340, 0.0478) @ Matrix.Scale(1.18, 4); [G.move(q, A) for q in kp]
    # flank plates with their belts
    for s in (1, -1):
        um = B.S.half(0.13) / 2
        for i, (y0, y1) in enumerate(((0.034, 0.108), (0.092, 0.168), (0.152, 0.226))): P = [(s * um + x, y) for x, y in ((-0.054, y0), (0.054, y0), (0.058, y0 + 0.010), (0.050, y1), (-0.050, y1), (-0.058, y0 + 0.010))]; ob = plate(G, P, s2 if i % 2 == 0 else st, th=0.0054, z=0.0120, trim=gd, tw=0.0022, r=0.003, bev=0.0016, tin=0.0006, step=0.0115, dome=lambda x, y, y0=y0, y1=y1: 0.0080 * (y1 - y) / (y1 - y0)); G.wrap(ob, B.sk())
        for y in (0.064, 0.128, 0.190):
            for u in (um - 0.078, um + 0.078): G.strip([B.S.at(s * (u + d), y, 0.0125) for d in (-0.030, 0, 0.030)], 0.0250, M.lea, nrm=B.S.nor(s * u, y), th=0.0036, edge=0.001); put('sl', lambda: slide(G, gd, 0.0260, 0.0026, 0.0240, 0.0036, bar=False), B.fr(s * u, y, 0.0165))
    B.strap(M.lea, w=0.050, x=0.088, y0=0.398, y1=0.398, o0=0.036, th=0.0064, pad=M.cl, pw=0.072, pt=0.016); B.on_strap('sb', lambda: slide(G, gd, 0.0520, 0.0036, 0.0320, 0.0044, bar=False), 0.15); B.on_strap('sb', None, 0.85); [B.on_strap('rg', None, t, lift=-0.0004) for t in (0.03, 0.97)]
    # steel gorget, two tiers
    Cc, H, tc = collar(G, M, M.cl, y0=0.480, y1=0.552, gap=0.030, back=0.030, rows=1, bind=M.bind)
    for s in (1, -1):
        for y0, y1, z, g0 in ((0.486, 0.532, 0.0170, 0.046), (0.520, 0.560, 0.0135, 0.058)):
            f = lambda u: ease_(min(1, u / H)) * 0.026; us = [lerp(g0, H - 0.0006, k / 12) for k in range(13)]; P = [(u, y0 + f(u)) for u in us] + [(u, y1 + f(u) * 1.1 - 0.010 * max(0, 1 - (u - g0) / 0.03)) for u in reversed(us)]; P = P if s > 0 else mirx(P); ob = plate(G, P, st if z > 0.015 else s2, th=0.0050, z=z, trim=gd, tw=0.0022, r=0.004, bev=0.0015, tin=0.0006, step=0.0105, dome=lambda x, y, y0=y0, y1=y1: 0.005 * max(0, (y1 - y) / (y1 - y0))); G.wrap(ob, lambda v: Cc.at(v.x * Cc.half(v.y) / H, v.y, v.z)); [put('rg', None, frame(Cc.at(s * u * Cc.half(0.51) / H, y0 + f(u) + 0.014, z + 0.0084), Cc.nor(s * u * Cc.half(0.51) / H, 0.51)) @ Matrix.Scale(0.8, 4)) for u in (g0 + 0.014, H * 0.55, H - 0.030)]
    # shoulders like corner towers: four roofs, a raised haute-piece against the neck
    sleeve(G, M.cl, [(0, -0.250), (0.126, -0.250), (0.128, -0.12), (0.102, -0.002), (0, 0.0)], off=-0.006, bind=M.bind)
    for i, (t0, t1, w) in enumerate(((0.002, 0.082, 0.106), (0.062, 0.138, 0.120), (0.118, 0.194, 0.128), (0.174, 0.250, 0.132))):
        h = both([(0, -t1), (w * 0.66, -t1), (w * 0.94, -t1 + 0.003), (w + 0.008, -t1 + 0.013), (w + 0.006, -t1 + 0.022), (w * 0.97, -t1 + 0.028), (w * 0.92, -t0), (0, -t0)]); dm = lambda x, y, t0=t0, t1=t1, i=i, w=w: 0.0190 * max(0, min(1, (-y - t0) / (t1 - t0))) ** 1.5 + (0.0140 * max(0, (abs(x) - w * 0.72) / (w * 0.40)) ** 1.5 * max(0, min(1, (-y - t0) / (t1 - t0))) if i in (0, 3) else 0); h = h if i not in (0, 3) else both([(0, -t1 + (0.012 if i == 0 else 0)), (w * 0.60, -t1 + 0.004), (w * 0.90, -t1 - 0.002), (w + 0.018, -t1 + 0.018), (w + 0.022, -t1 + 0.034), (w * 0.98, -t1 + 0.030), (w * 0.92, -t0), (0, -t0)]); ob = (framed if i in (0, 3) else plate)(G, h, gf_ if i == 3 else s2 if i % 2 else st, th=0.0074, z=0.0040 + 0.0012 * i, trim=gf_ if i == 0 else gd, tw=0.0085 if i == 0 else 0.0032, r=0.004, bev=0.0023, tin=0.0008, step=0.0115, dome=dm); G.wrap(ob, lambda v: arm(v.x, -v.y, v.z)); [G.mir(o) for o in ob]
        for x in (-w * 0.78, -w * 0.26, w * 0.26, w * 0.78): A = afr(x, t1 - 0.021, 0.0040 + 0.0012 * i + 0.0072 + dm(0, -t1 + 0.021)); put('rg', None, A); put('rg', None, MX @ A)
    gf = plate(G, both([(0, -0.064), (0.040, -0.060), (0.074, -0.034), (0.088, 0.010), (0.084, 0.026), (0, 0.028)]), st, th=0.0068, z=0.0170, trim=gd, tw=0.0030, r=0.006, bev=0.0020, tin=0.0008, step=0.0115, dome=lambda x, y: 0.0060 * max(0, 1 - abs(x) / 0.08)); G.wrap(gf, B.sk()); [put('rg', None, B.fr(s * x, y, 0.0236 + 0.006 * (1 - x / 0.08))) for s in (1, -1) for x, y in ((0.062, -0.020), (0.030, -0.046))]
    return G


if __name__ == '__main__': main({k: v for k, v in globals().items() if k.startswith('ar_')})
