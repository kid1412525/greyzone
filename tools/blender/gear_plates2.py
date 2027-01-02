# Body armour, second group. Blender -b --factory-startup --python tools/blender/gear_plates2.py -- ar_asura [look] [S=2048]
# Own designs: 阿修羅 a gilt powered frame over black plates, a burning core · 不動 a blast suit with the sword and the flames · 重装甲 a wall of ceramic tiles, violet among them · 疾風 blades drawn across by the wind, a violet scarf.
# The colour of the tier is to be seen from across a field: gold as broad ribs, edges and emblem; violet as whole tiles, blades and cloth.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gear_plates import *
import gear_parts
full = gear_parts.plate
VIO = (0.215, 0.080, 0.460); VCL = (0.120, 0.046, 0.245)
def violet(name, **k): return hard(name, VIO, **{**dict(rough=0.38, metal=0.55, wear=0.6, wearc=(0.50, 0.36, 0.70), wearm=0.6, wearr=0.24, edge=0.0016, scratch=0.5, dirt=0.15, patina=((0.085, 0.030, 0.190), 0.45)), **k})
def dark(name, c=(0.030, 0.031, 0.034), **k): return hard(name, c, **{**dict(rough=0.44, metal=0.35, wear=0.9, wearc=(0.30, 0.29, 0.28), wearr=0.3, edge=0.0032, patina=((0.016, 0.015, 0.015), 0.55), scratch=0.9, grain=0.0003, grainsc=460, noisec=0.24, rvar=0.16, dirt=0.22), **k})
def arm_plates(G, tiers, m, trim, tw, th=0.0072, tilt=0.0170, ridge=0.0, shape=None, rv=None, put=None, xs=(0.78, 0.26)):
    """Plates over the upper arm, one over the other. tiers: (from, to, half width)."""
    for i, (t0, t1, w) in enumerate(tiers):
        h = shape(t0, t1, w) if shape else both([(0, -t1), (w * 0.72, -t1 + 0.002), (w * 0.96, -t1 + 0.014), (w, -t1 + 0.032), (w * 0.92, -t0 - 0.004), (w * 0.60, -t0), (0, -t0)]); dm = lambda x, y, t0=t0, t1=t1, w=w: tilt * max(0, min(1, (-y - t0) / (t1 - t0))) ** 1.4 + ridge * max(0, 1 - abs(x) / (w * 0.6)); z = 0.0036 + 0.0012 * i
        ob = full(G, h, m[i % len(m)] if isinstance(m, (list, tuple)) else m, th=th, z=z, trim=trim, tw=tw, r=0.006, bev=0.0024, tin=0.0006, step=0.0115, dome=dm, hi=0.0024); G.wrap(ob, lambda v: arm(v.x, -v.y, v.z)); [G.mir(o) for o in ob]
        if rv:
            for x in xs:
                for s in (1, -1): A = afr(s * w * x, t1 - 0.020, z + th + dm(s * w * x, -t1 + 0.020)); put(rv[0], rv[1], A); put(rv[0], None, MX @ A)


# ------------------------------------------------------------------ 強化外骨格アーマー「阿修羅」(金)
def ar_asura():
    G = Gear('ar_asura', seed=66); G.gain = 0.84; C = (0.0165, 0.0160, 0.0165); M = sewn('as', C, pale=3.0, web=(0.0130, 0.0125, 0.0125), scuff=0.10, dirt=0.18); B = Body(G, M, 0.003); put = B.put; gd = gilt('gdas', rough=0.28); rub = rubber(); gm = gunmetal('gmas'); chrome = steel('chas', (0.50, 0.50, 0.52), rough=0.16, patina=None, scratch=0.3, dirt=0.1)
    blk = dark('bkas', decals=[dict(img=dec('stencil_asura'), at=(0, 0.0560, 0.16), n=(0, 0, 1), w=0.088, h=0.023, rough=0.5, worn=0.10, depth=0.10)]); core = hard('cras', (0.55, 0.16, 0.02), rough=0.2, wear=0, scratch=0, grain=0, dirt=0, noisec=0.2, emit=(0.72, 0.160, 0.010)); B.lining()
    half = [(0, -0.020), (0.128, -0.020), (0.170, 0.030), (0.184, 0.200), (0.184, 0.262), (0.170, 0.330), (0.148, 0.400), (0.138, 0.488), (0.064, 0.498), (0.052, 0.455), (0, 0.444)]
    for back in (False, True): B.panel(half, M.cl, 0.0120, 0.0, back, M.bind)
    for s in (1, -1): um = B.S.half(0.13) / 2; P = [(s * (um + a), y) for a, y in ((-0.135, 0.0), (0.135, 0.0), (0.135, 0.28), (0.10, 0.32), (0, 0.262), (-0.10, 0.32), (-0.135, 0.28))]; B.panel(None, M.mesh, 0.0090, -0.0030, False, M.bind, closed=P[::s], dens=0.8)
    for back in (False, True):
        # breast: two black plates with a gilt edge, hollowed for the core
        for s in (1, -1):
            P = [(0.012, 0.252), (0.070, 0.244), (0.128, 0.262), (0.138, 0.300), (0.124, 0.362), (0.098, 0.412), (0.070, 0.420), (0.050, 0.396), (0.012, 0.390)]; ob = full(G, P if s > 0 else mirx(P), blk, th=0.0095, z=0.0190, trim=gd, tw=0.0064, r=0.010, bev=0.0030, tin=0.0006, step=0.0112, dens=1.15, hi=0.0026, dome=lambda x, y: 0.0110 * max(0, 1 - ((abs(x) - 0.065) / 0.075) ** 2) * ease_((y - 0.244) / 0.05)); G.wrap(ob, B.sk(0, back))
        # the belly: four narrow plates
        for i in range(4):
            y0, y1 = 0.034 + 0.050 * i, 0.094 + 0.050 * i; w = 0.056 + 0.003 * i; dm = lambda x, y, y0=y0, y1=y1: 0.0090 * (y1 - y) / (y1 - y0) + 0.0050 * max(0, 1 - abs(x) / 0.06); ob = full(G, both([(0, y0 - 0.006), (w * 0.6, y0), (w, y0 + 0.014), (w * 0.94, y1), (0, y1)]), blk, th=0.0070, z=0.0150 + 0.0012 * i, trim=gd, tw=0.0030, r=0.005, bev=0.0022, tin=0.0006, step=0.0115, dome=dm, hi=0.0022); G.wrap(ob, B.sk(0, back))
        # ribs of the frame: gilt, broad, from the breast bone round to the flank
        for i in range(5):
            y0 = 0.232 - 0.0430 * i; us = [lerp(0.062, 0.166 - 0.003 * i, k / 14) for k in range(15)]; yy = lambda u, y0=y0: y0 + 0.016 * math.sin((u - 0.062) / 0.10 * PI * 0.75) - 0.030 * ((u - 0.062) / 0.10) ** 2
            for s in (1, -1): G.strip([B.pt(s * u, yy(u), 0.0190 + 0.0070 * math.sin(PI * min(1, (u - 0.060) / 0.11)), back) for u in us], 0.0290 - 0.0010 * i, gd, nrm=lambda t, s=s, back=back: B.S.nor(B.u(s * lerp(0.062, 0.166, t), 0.15, back), 0.15), th=0.0080, edge=0.0026, curve=False); [put('hxa', lambda: hexbolt(G, gm, 0.0052, 0.0034), B.fr(s * u, yy(u), 0.0258 + 0.0070 * math.sin(PI * min(1, (u - 0.060) / 0.11)), back)) for u in (0.074, 0.152)]
    # the core on the breast: a gilt ring of petals, fire behind three bars
    A = B.fr(0, 0.3300, 0.0400); R0 = 0.0420; q = [G.lathe([(0, 0.0060), (R0 * 0.55, 0.0050), (R0 * 0.80, 0.0030)], (0, 0, 0), 'z', core, seg=40, cap=False), G.lathe([(R0 * 0.78, 0.0010), (R0 * 0.80, 0.0110), (R0 * 0.90, 0.0150), (R0 * 1.06, 0.0135), (R0 * 1.18, 0.0070), (R0 * 1.18, -0.024)], (0, 0, 0), 'z', gd, seg=48, cap=False, sharp=40)]
    for k in range(3): a = TAU * k / 3 + PI / 2; q.append(G.cyl((0, 0, 0.0115), (R0 * 0.84 * math.cos(a), R0 * 0.84 * math.sin(a), 0.0115), 0.0030, gd, seg=10))
    q += [G.lathe([(0.0090, 0.0060), (0.0090, 0.0140), (0.0060, 0.0165), (0, 0.0170)], (0, 0, 0), 'z', gd, seg=20, cap=False)]
    for k in range(6): a = TAU * k / 6; f = G.board([(0, 0.0470), (0.0120, 0.0490), (0.0100, 0.0610), (0, 0.0760 if k % 3 == 0 else 0.0670), (-0.0100, 0.0610), (-0.0120, 0.0490)][::-1], 0.0060, gd, bev=0.0016, step=0, z=0.0010, sharp=28, dens=1.2); G.move(f, Matrix.Rotation(-a, 4, 'Z')); q.append(f)
    [G.move(o, A) for o in q]
    # backbone: vertebrae, and three pairs of folded arms
    for i in range(7):
        y = 0.050 + 0.052 * i; put('vt', lambda: [G.board(soften(both([(0, -0.021), (0.0130, -0.019), (0.0270, -0.006), (0.0290, 0.006), (0.0150, 0.016), (0, 0.019)]), 0.004), 0.0130, gd, bev=0.0034, seg=3, step=0), G.board(rect(0.0150, 0.0230, 0.004, 3), 0.0060, blk, bev=0.0018, step=0, z=0.0120)], B.fr(0, y, 0.0250, True))
    for i, (y0, y1, x1) in enumerate(((0.318, 0.404, 0.112), (0.246, 0.300, 0.138), (0.176, 0.190, 0.146))):
        for s in (1, -1):
            a, m_, b = B.pt(s * 0.026, y0, 0.0400, True), B.pt(s * lerp(0.026, x1, 0.52), lerp(y0, y1, 0.3), 0.0420, True), B.pt(s * x1, y1, 0.0370, True); G.cyl(a, m_, 0.0088, blk, seg=16, bev=0.0016); G.cyl(m_, b, 0.0052, chrome, seg=14); G.tube([a + Vector((0, 0.013, -0.002)), m_ + Vector((0, 0.015, -0.004)), b + Vector((0, 0.008, -0.002))], 0.0026, rub, seg=7, bend=0.01)
            for p, r_ in ((a, 0.0125), (m_, 0.0110), (b, 0.0135)): n_ = Vector((0, 0, -1)); G.cyl(p - n_ * 0.010, p + n_ * 0.0125, r_, gd, seg=18, bev=0.0022)
    for s in (1, -1):                                                # pistons down the flanks
        um = B.S.half(0.13) / 2; a, m_, b = B.S.at(s * um, 0.028, 0.0230), B.S.at(s * um, 0.130, 0.0230), B.S.at(s * um, 0.236, 0.0230); G.cyl(a, m_, 0.0125, blk, seg=18, bev=0.002); G.cyl(m_, b, 0.0070, chrome, seg=14)
        for y, r_ in ((0.034, 0.0150), (0.122, 0.0146), (0.232, 0.0135)): G.cyl(B.S.at(s * um, y - 0.008, 0.0230), B.S.at(s * um, y + 0.008, 0.0230), r_, gd, seg=20, bev=0.002)
        for y in (0.070, 0.190):
            for d in (-0.066, 0.066): G.strip([B.S.at(s * (um + d + e), y, 0.0110) for e in (-0.030, 0, 0.030)], 0.0240, M.web, nrm=B.S.nor(s * (um + d), y), th=0.0030); put('sla', lambda: slide(G, gd, 0.0250, 0.0026, 0.0240, 0.0036, bar=False), B.fr(s * (um + d), y, 0.0145))
    B.strap(M.web, w=0.048, x=0.090, y0=0.396, y1=0.396, o0=0.034, th=0.0060, pad=M.cl, pw=0.070, pt=0.016); B.on_strap('sba', lambda: slide(G, gd, 0.0500, 0.0036, 0.0320, 0.0044, bar=False), 0.15); B.on_strap('sba', None, 0.85)
    collar(G, M, M.cl, y0=0.480, y1=0.540, gap=0.050, back=0.022, rows=2, bind=M.bind)
    # shoulders: round plates with the joint of the frame, a gilt rod down the arm
    sleeve(G, M.cl, [(0, -0.240), (0.118, -0.240), (0.122, -0.11), (0.098, -0.004), (0, 0.0)], off=-0.006, bind=M.bind)
    # six narrow lames, every second of gold, each drawn out into a claw before and behind: the six arms of the guardian
    claw = lambda t0, t1, w: both([(0, -t1 - 0.004), (w * 0.40, -t1), (w * 0.78, -t1 + 0.002), (w * 1.02, -t1 - 0.006), (w * 1.24, -t1 - 0.020), (w * 1.13, -t1 + 0.014), (w * 1.00, -t0 - 0.006), (w * 0.60, -t0), (0, -t0)])
    arm_plates(G, tuple((0.036 * i, 0.036 * i + 0.050, 0.092 + 0.0050 * min(i, 4)) for i in range(6)), (blk, gd), gd, 0.0034, th=0.0062, tilt=0.0150, ridge=0.005, shape=claw)
    jt = lambda: [G.lathe([(0.0310, -0.006), (0.0310, 0.0070), (0.0270, 0.0110), (0.0210, 0.0110), (0.0190, 0.0070), (0.0110, 0.0070), (0.0100, 0.0130), (0.0060, 0.0150), (0, 0.0150)], (0, 0, 0), 'z', gd, seg=36, cap=False, sharp=40)]
    for t, k in ((0.022, 0.86), (0.200, 0.66)): A = afr(0, t, 0.0200 if t < 0.1 else 0.0290) @ Matrix.Scale(k, 4); put('jt', jt, A); put('jt', None, MX @ A)
    for s_ in (0.016, -0.016): G.mir(G.cyl(arm(s_, 0.040, 0.0270), arm(s_, 0.192, 0.0330), 0.0050, gd, seg=12))
    gf = full(G, both([(0, -0.070), (0.034, -0.062), (0.066, -0.034), (0.080, 0.008), (0.074, 0.026), (0, 0.028)]), blk, th=0.0068, z=0.0150, trim=gd, tw=0.0044, r=0.008, bev=0.0022, tin=0.0006, step=0.0115, dome=lambda x, y: 0.0080 * max(0, 1 - abs(x) / 0.08), hi=0.0024); G.wrap(gf, B.sk()); return G


# ------------------------------------------------------------------ 重防護スーツ「不動」(金): a blast suit
def kurikara(G, gd, m2, s=1.0):
    """The sword of the immovable one, standing in a mantle of flames."""
    fl = lambda pts, ds=0.004: [(q.x, q.y) for q in smooth_path([(x * s, y * s, 0) for x, y in pts + pts[:1]], ds * s)][:-1]; out = []
    F = [(0.000, -0.070), (0.030, -0.062), (0.052, -0.040), (0.060, -0.012), (0.052, 0.012), (0.046, -0.002), (0.046, 0.030), (0.036, 0.056), (0.032, 0.034), (0.024, 0.062), (0.0165, 0.088), (0.0115, 0.080), (0.005, 0.096), (0.000, 0.104)]; half = [(q.x, q.y) for q in smooth_path([(x * s, y * s, 0) for x, y in F], 0.0045 * s)]; out.append(G.board(both(half), 0.0050, gd, bev=0.0016, seg=2, step=0.012, sharp=35, dens=1.2))
    I = [(0.000, -0.050), (0.022, -0.046), (0.038, -0.026), (0.036, -0.004), (0.028, 0.006), (0.024, 0.028), (0.014, 0.052), (0.000, 0.074)]; half = [(q.x, q.y) for q in smooth_path([(x * s, y * s, 0) for x, y in I], 0.0045 * s)]; out.append(G.board(both(half), 0.0016, m2, bev=0.0005, seg=1, z=0.0048, step=0.012, dens=1.1))
    out.append(G.board([(x * s, y * s) for x, y in ((-0.0062, -0.022), (0.0062, -0.022), (0.0066, 0.046), (0, 0.066), (-0.0066, 0.046))], 0.0060, gd, bev=0.0022, seg=2, z=0.0050, step=0.012, sharp=25, dens=1.3)); out.append(G.board(soften([(x * s, y * s) for x, y in ((-0.0190, -0.0300), (0.0190, -0.0300), (0.0150, -0.0220), (-0.0150, -0.0220))], 0.002 * s), 0.0080, gd, bev=0.0018, z=0.0045, step=0.012))
    out.append(G.board(rect(0.0076 * s, 0.0260 * s, 0.002 * s, 2, 0, -0.0430 * s), 0.0080, gd, bev=0.0022, z=0.0045, step=0.012)); out.append(G.lathe([(0.0062 * s, 0.006), (0.0062 * s, 0.0110), (0, 0.0135)], (0, -0.0600 * s, 0), 'z', gd, seg=16, cap=False)); return out


def ar_fortress():
    G = Gear('ar_fortress', seed=67); G.gain = 0.86; C = (0.040, 0.043, 0.030); M = sewn('fo', C, pale=2.4, web=(0.030, 0.030, 0.023), weave='canvas', scuff=0.16, crease=0.0036, thread=(0.42, 0.29, 0.11)); B = Body(G, M, 0.006); put = B.put; gd = gilt('gdfo', rough=0.30); gm = gunmetal('gmfo')
    pn = dark('pnfo', (0.042, 0.045, 0.033), metal=0.15, wearc=(0.27, 0.25, 0.19), decals=[dict(img=dec('stencil_fudo'), at=(0, 0.3300, -0.16), n=(0, 0, -1), w=0.130, h=0.040, rough=0.5, worn=0.10, depth=0.12)]); ink = dark('ikfo', (0.014, 0.013, 0.012), metal=0.1); B.lining()
    half = [(0, -0.040), (0.136, -0.040), (0.182, 0.020), (0.192, 0.200), (0.194, 0.262), (0.182, 0.330), (0.160, 0.400), (0.146, 0.498), (0.064, 0.512), (0.052, 0.462), (0, 0.450)]; inner = lambda x, y: ease_((0.150 - abs(x)) / 0.030) * ease_((y + 0.010) / 0.030)
    quilt = lambda x, y: 0.0030 * inner(x, y) * abs(math.sin(PI * (x + y) / 0.040)) ** 0.5 * abs(math.sin(PI * (x - y) / 0.040)) ** 0.5
    for back in (False, True): B.panel(half, M.cl, 0.0200, 0.0, back, M.bind, dome=quilt, bw=0.0150)
    for s in (1, -1):
        um = B.S.half(0.13) / 2; P = [(s * (um + a), y) for a, y in ((-0.145, -0.02), (0.145, -0.02), (0.145, 0.29), (0.10, 0.33), (0, 0.262), (-0.10, 0.33), (-0.145, 0.29))]; B.panel(None, M.cl, 0.0160, -0.0030, False, M.bind, closed=P[::s], dens=0.85)
        for y in (0.040, 0.120, 0.200):
            G.strip([B.S.at(s * lerp(um - 0.096, um + 0.096, k / 12), y, 0.0185) for k in range(13)], 0.0340, M.web, nrm=lambda t, s=s, y=y, um=um: B.S.nor(s * lerp(um - 0.096, um + 0.096, t), y), th=0.0036, curve=False); put('slf', lambda: slide(G, gd, 0.0350, 0.0034, 0.0320, 0.0044), B.fr(s * (um - 0.040), y, 0.0225)); put('slf', None, B.fr(s * (um + 0.040), y, 0.0225))
    # three great plates before and behind, bowed outwards, broad gilt edges
    bow = lambda x: 0.0230 * max(0.0, 1 - (x / 0.150) ** 2)
    for back in (False, True):
        for i, (Q, y0, y1) in enumerate(((curved_([(0, -0.016), (0.060, -0.012), (0.116, 0.004), (0.136, 0.040), (0.138, 0.104), (0.120, 0.112), (0, 0.108)]), -0.016, 0.112), (curved_([(0, 0.092), (0.080, 0.092), (0.128, 0.100), (0.142, 0.126), (0.143, 0.196), (0.126, 0.208), (0, 0.208)]), 0.092, 0.208), (curved_([(0, 0.190), (0.090, 0.190), (0.138, 0.204), (0.149, 0.240), (0.143, 0.300), (0.128, 0.352), (0.108, 0.390), (0.082, 0.409), (0.044, 0.413), (0, 0.413)]), 0.190, 0.430))):
            dm = lambda x, y, y0=y0, y1=y1: bow(x) + 0.0130 * max(0, (y1 - y) / (y1 - y0)) ** 2; z = 0.0240 + 0.0030 * i; ob = full(G, Q, gd if back and i == 1 else pn, th=0.0120, z=z, trim=gd, tw=0.0095, r=0.002, bev=0.0040, tin=0.0010, step=0.0115, dens=1.15, dome=dm, hi=0.0030); G.wrap(ob, B.sk(0, back))
            for s in (1, -1):
                for x, y in (((0.114, y0 + 0.040), (0.060, y0 + 0.022)) if i < 2 else ((0.130, 0.250), (0.120, 0.346), (0.074, 0.398))): put('rvf', lambda: rivet(G, gd, 0.0070, 0.0044), B.fr(s * x, y, z + 0.0116 + dm(x, y), back))
    E = kurikara(G, gd, ink, 1.42); shift(G, E, (0, 0.2900, 0)); G.wrap(E, lambda v: B.S.at(v.x, v.y, 0.0300 + 0.0118 + bow(v.x) + 0.0130 * max(0, (0.430 - v.y) / 0.24) ** 2 + v.z))
    # high blast collar with a gilt lip
    Cc, H, tc = collar(G, M, M.cl, y0=0.474, y1=0.584, gap=0.036, back=0.026, rows=3, th=0.018, bind=M.bind); us = [0.036 + (2 * H - 0.072) * i / 40 for i in range(41)]; f_ = lambda u: min(u, 2 * H - u); ty = lambda u: lerp(0.584, 0.610, ease_(min(1, f_(u) / H)))
    G.strip([Cc.at(u * Cc.half(ty(u)) / H, ty(u) - 0.016, 0.0190) for u in us], 0.0140, gd, nrm=lambda t: Cc.nor((0.036 + (2 * H - 0.072) * t) * Cc.half(0.58) / H, 0.58), th=0.0044, curve=False, edge=0.0014)
    B.strap(M.web, w=0.056, x=0.090, y0=0.404, y1=0.404, o0=0.046, th=0.0064, pad=M.cl, pw=0.080, pt=0.020); B.on_strap('sbf', lambda: slide(G, gd, 0.0580, 0.0040, 0.0360, 0.0048, bar=False), 0.14); B.on_strap('sbf', None, 0.86)
    # arms: thick quilted sleeve, three broad plates
    sleeve(G, M.cl, [(0, -0.290), (0.120, -0.290), (0.132, -0.12), (0.104, -0.002), (0, 0.0)], off=-0.006, th=0.0140, bind=M.bind)
    arm_plates(G, ((0.000, 0.098, 0.110), (0.080, 0.180, 0.124), (0.160, 0.262, 0.126)), (pn, pn, gd), gd, 0.0068, th=0.0100, tilt=0.0200, rv=('rvf', None), put=put, xs=(0.74, 0.24))
    # his mantle of flames: tongues of gold standing up from the shoulders and, behind the head, a halo (put away with the collar under the straps of a pack or a rig)
    def flame(P, th, m=gd): return G.board([(q.x, q.y) for q in smooth_path([(x, y, 0) for x, y in P + P[:1]], 0.0040)][:-1], th, m, bev=0.0018, seg=2, step=0.012, sharp=35, dens=1.1)
    TG = [(-0.020, 0.000), (0.020, 0.000), (0.027, 0.022), (0.019, 0.044), (0.022, 0.060), (0.009, 0.050), (0.003, 0.072), (-0.004, 0.098), (-0.010, 0.064), (-0.018, 0.048), (-0.027, 0.026)]
    for k, (s_, sc, an_) in enumerate(((-0.066, 0.62, -0.50), (-0.034, 0.82, -0.24), (0.0, 1.0, 0.0), (0.034, 0.82, 0.24), (0.066, 0.62, 0.50))):
        f = flame([(x * sc, y * sc * 0.60) for x, y in TG], 0.0046); p = arm(s_, 0.052, 0.0240); up_ = (arm(s_, 0.030, 0) - arm(s_, 0.075, 0)).normalized() * 0.55 + Vector((0.55, 0.62, 0)) + Vector((0, 0, math.sin(an_) * 0.8)); n_ = Vector((1, -0.35, 0.9 * math.sin(an_))); G.move(f, frame(p, n_ - up_.normalized() * n_.dot(up_.normalized()), up=up_)); G.mir(f)
    for k in range(7):
        a = RAD(lerp(-66, 66, k / 6)); sc = (0.68, 0.84, 0.96, 1.10, 0.96, 0.84, 0.68)[k]; f = flame([(x * sc * (1 if k <= 3 else -1), y * sc) for x, y in (TG if k <= 3 else TG[::-1])], 0.0050); G.move(f, frame((0.088 * math.sin(a), 0.560 + 0.060 * math.cos(a) - 0.010, -0.1260), (0, 0.05, -1), up=(math.sin(a) * 0.9, math.cos(a) + 0.15, 0)))
    G.tube([(0.088 * math.sin(RAD(d)), 0.548 + 0.060 * math.cos(RAD(d)), -0.1240) for d in range(-84, 85, 7)], 0.0070, gd, seg=10)
    for d in (-80, -42, 0, 42, 80): q = (0.088 * math.sin(RAD(d)), 0.548 + 0.060 * math.cos(RAD(d))); G.tube([(q[0], q[1], -0.1240), (q[0] * 0.97, q[1] - 0.012, -0.1180), (q[0] * 0.90, q[1] - 0.026, -0.0960)], 0.0058, gd, seg=10)      # clasps that hold it on the collar
    g0 = B.panel(None, M.cl, 0.0160, 0.0120, False, M.bind, closed=both([(0, -0.150), (0.050, -0.146), (0.092, -0.110), (0.108, -0.030), (0.104, 0.000), (0, 0.000)]), r=0.016); dm = lambda x, y: 0.0120 * max(0, 1 - (x / 0.09) ** 2); ob = full(G, curved_([(0, -0.130), (0.036, -0.124), (0.070, -0.096), (0.084, -0.044), (0.080, -0.022), (0, -0.018)]), pn, th=0.0090, z=0.0290, trim=gd, tw=0.0060, r=0.002, bev=0.0030, tin=0.0008, step=0.0115, dome=dm, hi=0.0028); G.wrap(ob, B.sk()); [put('rvf', None, B.fr(s * 0.058, -0.050, 0.0378 + dm(0.058, 0))) for s in (1, -1)]; return G


curved_ = lambda half, ds=0.011: both([(max(0.0, q.x), q.y) for q in smooth_path([(x, y, 0) for x, y in half], ds)])


# ------------------------------------------------------------------ 重装甲ボディアーマー (紫): a wall of ceramic tiles
def ar_heavy():
    G = Gear('ar_heavy', seed=68); G.gain = 0.86; C = (0.026, 0.029, 0.027); M = sewn('hv', C, pale=2.8, web=(0.092, 0.035, 0.190), scuff=0.14, thread=(0.34, 0.16, 0.60)); B = Body(G, M, 0.003); put = B.put; vi = violet('vihv'); pl = poly('plhv', (0.024, 0.023, 0.027)); bk = cloth('bkhv', mul(C, 0.6), 'canvas', p=0.0018, crease=0); B.lining()
    cer = dark('cehv', (0.064, 0.068, 0.072), rough=0.36, metal=0.05, wear=0.8, wearc=(0.30, 0.31, 0.33), wearm=0.0, edge=0.0024, patina=((0.040, 0.042, 0.046), 0.4), scratch=0.6, grain=0.0002, noisec=0.20); cev = hard('cvhv', (0.150, 0.052, 0.330), rough=0.26, metal=0.20, wear=0.8, wearc=(0.42, 0.30, 0.62), wearm=0.0, wearr=0.4, edge=0.0024, patina=((0.080, 0.028, 0.190), 0.4), scratch=0.5, grain=0.0002, noisec=0.22, dirt=0.18)
    half = [(0, -0.030), (0.128, -0.030), (0.172, 0.024), (0.186, 0.200), (0.186, 0.262), (0.174, 0.330), (0.154, 0.400), (0.142, 0.490), (0.064, 0.502), (0.052, 0.458), (0, 0.446)]
    for back in (False, True): B.panel(half, M.cl, 0.0150, 0.0, back, M.web2, bw=0.0160)
    for s in (1, -1): um = B.S.half(0.13) / 2; P = [(s * (um + a), y) for a, y in ((-0.138, -0.01), (0.138, -0.01), (0.138, 0.28), (0.10, 0.322), (0, 0.262), (-0.10, 0.322), (-0.138, 0.28))]; B.panel(None, M.cl2, 0.0110, -0.0030, False, M.web2, closed=P[::s], dens=0.8)
    W = lambda y: curve([(0.0, 0.118), (0.06, 0.140), (0.28, 0.146), (0.34, 0.128), (0.40, 0.104)], y); ry = [0.006 + 0.0505 * k for k in range(8)]
    for back in (False, True):
        o = G.board(curved_([(0, 0.000), (0.080, 0.000), (0.128, 0.020), (0.152, 0.070), (0.156, 0.270), (0.136, 0.346), (0.112, 0.414), (0.066, 0.416), (0, 0.410)]), 0.0060, bk, bev=0.002, step=0.0125, z=0.0145, dens=0.6); G.wrap(o, B.sk(0, back)); e = inset(curved_([(0, 0.000), (0.080, 0.000), (0.128, 0.020), (0.152, 0.070), (0.156, 0.270), (0.136, 0.346), (0.112, 0.414), (0.066, 0.416), (0, 0.410)]), 0.003); G.tube([B.pt(x, y, 0.0200, back) for x, y in e], 0.0042, vi, seg=9, closed=True)
        for j, y in enumerate(ry):
            n = 5 if y < 0.33 else 4; w = W(y + 0.024); p = 2 * w / n
            for k in range(n):
                x = -w + p * (k + 0.5); c = (k - (n - 1) / 2); v = (n == 5 and ((abs(c) < 0.1 and j in (1, 2)) or (abs(abs(c) - 1) < 0.1 and j in (2, 3)) or (abs(abs(c) - 2) < 0.1 and j in (3, 4)))) or (n == 4 and j == 7)          # a violet chevron rising to both sides
                t = lambda yy, sg: (sg * p * 0.475) * (W(yy) / w); cx = x / w; y0, y1 = y + 0.0014, y + 0.0490; L = lambda yy, sg: cx * W(yy) + sg * p * 0.478 * W(yy) / w; ch = 0.0075; Q = [(L(y0, -1) + ch, y0), (L(y0, 1) - ch, y0), (L(y0 + ch, 1), y0 + ch), (L(y1 - ch, 1), y1 - ch), (L(y1, 1) - ch, y1), (L(y1, -1) + ch, y1), (L(y1 - ch, -1), y1 - ch), (L(y0 + ch, -1), y0 + ch)]
                z = 0.0195 + 0.0016 * ((j * 7 + k * 3) % 3); o = G.board(Q, 0.0120, cev if v else cer, bev=0.0026, seg=1, sharp=28, step=0.0170, z=z, dens=1.0, dome=lambda a, b, x=x, y=y, p=p: 0.0013 * max(0, 1 - ((a - x) / (p / 2)) ** 2) * max(0, 1 - ((b - y - 0.025) / 0.025) ** 2)); G.wrap(o, B.sk(0, back)); A = B.fr(x, y + 0.0250, z + 0.0130, back); put('tb', lambda: hexbolt(G, pl, 0.0036, 0.0020), A)
    lb = hard('lbhv', (0.030, 0.030, 0.033), rough=0.5, wear=0.3, scratch=0.3, decals=[dict(img=dec('stencil_juso'), at=(0, 0.4300, 0.16), n=(0, 0, 1), w=0.084, h=0.022, rough=0.5, worn=0.05, depth=0.12)]); o = G.board(rect(0.096, 0.0270, 0.004, 3), 0.0044, lb, bev=0.0014, step=0.0125); G.wrap(o, lambda v: B.S.at(v.x, v.y + 0.4300, v.z + 0.0160))
    B.band(0.040, 0.215, M.cl2, off=0.010, th=0.0110, bind=M.web2, cut=(0.150, 0.150), rows=())
    for s in (1, -1):
        um = B.S.half(0.13) / 2
        for i, y in enumerate((0.046, 0.102, 0.158)): ob = G.board(soften([(s * um + x, y + b) for x, b in ((-0.046, 0.002), (0.046, 0.002), (0.046, 0.052), (-0.046, 0.052))], 0.007), 0.0095, cev if i == 1 else cer, bev=0.0030, step=0.0120, z=0.0200); G.wrap(ob, B.sk()); [put('tb', None, B.fr(s * um + dx, y + 0.027, 0.0290)) for dx in (-0.030, 0.030)]
        for y in (0.074, 0.186):
            for d in (-0.070, 0.070): G.strip([B.S.at(s * (um + d + e), y, 0.0225) for e in (-0.026, 0, 0.026)], 0.0260, M.web2, nrm=B.S.nor(s * (um + d), y), th=0.0028); put('bkh', lambda: buckle(G, pl, 0.0260), B.fr(s * (um + d), y, 0.0250) @ R90)
    B.strap(M.web, w=0.046, x=0.090, y0=0.396, y1=0.396, o0=0.036, th=0.0054, pad=M.cl, pw=0.070, pt=0.017); B.on_strap('ldh', lambda: ladder(G, pl, 0.0440), 0.12, turn=False); B.on_strap('ldh', None, 0.88, turn=False); collar(G, M, M.cl, y0=0.480, y1=0.552, gap=0.044, back=0.020, rows=2, bind=M.web2, th=0.015)
    sleeve(G, M.cl, [(0, -0.244), (0.120, -0.244), (0.126, -0.11), (0.100, -0.004), (0, 0.0)], off=-0.006, bind=M.web2)
    for i, (t0, w, n) in enumerate(((0.008, 0.094, 4), (0.066, 0.110, 4), (0.124, 0.116, 4), (0.182, 0.114, 4))):       # four rows of tiles over each shoulder
        p = 2 * w / n
        for k in range(n):
            x = -w + p * (k + 0.5); ch = 0.0075; a = p * 0.475; Q = [(x - a + ch, -t0 - 0.0545), (x + a - ch, -t0 - 0.0545), (x + a, -t0 - 0.0545 + ch), (x + a, -t0 - ch), (x + a - ch, -t0), (x - a + ch, -t0), (x - a, -t0 - ch), (x - a, -t0 - 0.0545 + ch)]; o = G.board(Q, 0.0110, cev if i == 1 else cer, bev=0.0026, seg=1, sharp=28, step=0.0170, z=0.0035, dens=1.0, dome=lambda q, b, x=x, t0=t0: 0.0013 * max(0, 1 - ((q - x) / 0.026) ** 2) + 0.0060 * (-b - t0) / 0.055); G.wrap(o, lambda v: arm(v.x, -v.y, v.z)); G.mir(o); A = afr(x, t0 + 0.0270, 0.0184); put('tb', None, A); put('tb', None, MX @ A)
    B.panel(None, M.cl, 0.0130, 0.010, False, M.web2, closed=both([(0, -0.098), (0.046, -0.094), (0.080, -0.060), (0.090, 0.000), (0, 0.002)]), r=0.012)
    for s in (-1, 1): ob = G.board(soften([(s * 0.0265 + a, b) for a, b in ((-0.0245, -0.070), (0.0245, -0.070), (0.0245, -0.022), (-0.0245, -0.022))], 0.007), 0.0095, cev, bev=0.0030, step=0.0120, z=0.0235); G.wrap(ob, B.sk()); put('tb', None, B.fr(s * 0.0265, -0.046, 0.0325))
    return G


# ------------------------------------------------------------------ 偵察用アーマー「疾風」(紫)
def ar_scout():
    G = Gear('ar_scout', seed=69); G.gain = 0.88; C = (0.064, 0.066, 0.042); M = sewn('sc', C, pale=2.1, web=(0.046, 0.046, 0.032), scuff=0.20, crease=0.0024); B = Body(G, M, 0.0); put = B.put; vi = violet('visc'); pl = poly('plsc', (0.026, 0.025, 0.028)); rub = rubber(); vc = cloth('vcsc', VCL, 'canvas', p=0.0021, rough=0.9, bump=0.0004, wdark=0.5, scuff=0.12, fade=0.45, fadec=(0.27, 0.14, 0.46), crease=0.0034, creasesc=20, dirt=0.2, noisec=0.28, camo=[((0.060, 0.024, 0.125), 0.60)], camosc=14); vb = cloth('vbsc', VCL, 'webbing', fade=0.5, fadec=(0.27, 0.14, 0.46), crease=0)
    cer = dark('cesc', (0.060, 0.062, 0.046), rough=0.42, metal=0.05, wearc=(0.24, 0.23, 0.18), wearm=0.0, edge=0.0026, scratch=0.5, decals=[dict(img=dec('stencil_hayate'), at=(0.052, 0.1200, 0.15), n=(0, 0, 1), up=(-0.42, 1, 0), w=0.076, h=0.020, rough=0.5, worn=0.06, depth=0.08)]); cev = hard('cvsc', (0.170, 0.060, 0.370), rough=0.30, metal=0.25, wear=0.7, wearc=(0.44, 0.32, 0.64), wearm=0.0, wearr=0.4, edge=0.0024, patina=((0.090, 0.030, 0.205), 0.4), scratch=0.4, grain=0.0002, noisec=0.2, dirt=0.15); B.lining(y0=0.085)
    half = [(0, 0.070), (0.100, 0.070), (0.130, 0.100), (0.136, 0.245), (0.122, 0.318), (0.110, 0.372), (0.108, 0.412), (0.072, 0.412), (0.058, 0.392), (0, 0.390)]
    for back in (False, True):
        T = B.panel(half, M.cl, 0.0120, 0.004, back, vb, bw=0.0140)
        # blades swept across by the wind: from the left hip up to the right shoulder, each over the one below
        D_ = Vector((0.92, 0.39)).normalized(); N_ = Vector((-D_.y, D_.x)); O_ = Vector((0, 0.232))
        for i, (d, a, b, w, v) in enumerate(((-0.104, -0.086, 0.084, 0.050, 0), (-0.052, -0.112, 0.116, 0.056, 1), (0.004, -0.116, 0.120, 0.058, 0), (0.060, -0.100, 0.104, 0.056, 1), (0.112, -0.064, 0.072, 0.044, 0))):
            pt = lambda u, n: tuple(O_ + D_ * u + N_ * (d + n + 0.016 * math.sin(u / 0.12 * 1.3))); us = [lerp(a, b, k / 10) for k in range(11)]; lo = [pt(u, -w * 0.52 * min(1, 0.30 + 2.6 * (u - a) / (b - a))) for u in us]; hi_ = [pt(u, w * 0.52 * min(1, 0.25 + 2.2 * (b + 0.012 - u) / (b - a))) for u in us]; Q = lo + [pt(b + 0.012, w * 0.10)] + hi_[::-1]; clip = lambda q: (max(-0.126 + 0.020 * ease_((q[1] - 0.28) / 0.1), min(0.126 - 0.020 * ease_((q[1] - 0.28) / 0.1), q[0])), max(0.082, min(0.384, q[1]))); Q = [clip(q) for q in Q]; Q = [q for k, q in enumerate(Q) if math.dist(q, Q[k - 1]) > 0.003]
            dm = lambda x, y, d=d, w=w: 0.0090 * max(0, min(1, 0.5 - ((Vector((x, y)) - O_).dot(N_) - d) / w)) + 0.0030; ob = full(G, Q, cev if v else cer, th=0.0074, z=0.0130 + 0.0012 * i, trim=vi, tw=0.0026, r=0.003, bev=0.0024, tin=0.0006, step=0.0112, dens=1.15, dome=dm, hi=0.0020); G.wrap(ob, B.sk(0, back))
        for s in (1, -1): put('hxs', lambda: hexbolt(G, vi, 0.0048, 0.0030), B.fr(s * 0.108, 0.395 if 0 else 0.366, 0.0160, back))
        if back: G.strip([B.pt(-0.034, 0.380, 0.022, True), B.pt(-0.026, 0.400, 0.036, True), B.pt(0.026, 0.400, 0.036, True), B.pt(0.034, 0.380, 0.022, True)], 0.0220, vb, nrm=(0, 0.35, -1), th=0.0044)
    # elastic side bands
    B.band(0.100, 0.200, M.cl2, off=0.004, th=0.0060, bind=vb, cut=(0.116, 0.116), rows=(0.150,), w=0.030)
    for s in (1, -1):
        for y in (0.118, 0.182): put('bks', lambda: buckle(G, pl, 0.0200), B.fr(s * 0.1420, y, 0.0135) @ R90)
    B.strap(M.web, w=0.036, pad=M.cl, pw=0.058, pt=0.012, o0=0.020, y0=0.380, y1=0.380, th=0.0040); B.on_strap('lds', lambda: ladder(G, pl, 0.0340), 0.13, turn=False); B.on_strap('lds', None, 0.87, turn=False)
    # soft ballistic sleeves, quilted, with two violet streaks and one light plate at the top
    sleeve(G, M.cl, [(0, -0.262), (0.104, -0.262), (0.116, -0.12), (0.096, -0.004), (0, 0.0)], off=-0.005, th=0.0110, bind=vb, dome=lambda x, y: 0.0024 * abs(math.sin(PI * y / 0.030)) ** 0.6)
    for k, (w0, w1, dt) in enumerate(((0.092, -0.088, 0.0), (0.096, -0.092, 0.046), (0.096, -0.090, 0.092))):
        m_ = cev if k % 2 == 0 else cer; n = 12; U = [lerp(w0, w1, i / n) for i in range(n + 1)]; c_ = lambda u, dt=dt: 0.040 + dt + 0.030 * (u / 0.09) + 0.012 * math.sin(u / 0.09 * 1.6); h_ = lambda i: 0.0270 * min(1, 0.22 + 2.0 * (1 - i / n)); up_ = [(u, -(c_(u) - h_(i))) for i, u in enumerate(U)]; dn = [(u, -(c_(u) + h_(i))) for i, u in enumerate(U)]; Q = dn[::-1] + up_; Q = [(x, min(-0.004, y)) for x, y in Q]; ob = full(G, Q, m_, th=0.0062, z=0.0065 + 0.0010 * k, trim=vi, tw=0.0024, r=0.002, bev=0.0020, tin=0.0006, step=0.0112, dens=1.1, hi=0.0020, dome=lambda x, y, c_=c_: 0.0070 * max(0, min(1, 0.5 + (-y - c_(x)) / 0.054))); G.wrap(ob, lambda v: arm(v.x, -v.y, v.z)); [G.mir(o) for o in ob]
    # scarf: two turns of cloth about the neck, its ends thrown over the breast
    def turn(y0, R, r, ph, k):
        def f(i, j): a, b = TAU * i, TAU * j; w = 1 + 0.16 * math.sin(3 * a + ph) + 0.10 * math.sin(7 * a + 2 * b + ph); rr = R * (1 - 0.06 * math.sin(a)) + 0.0; rad = r * w * (1 + 0.22 * math.sin(5 * b + 3.2 * a * k + ph) * 0.45); return (rr * math.sin(a) * 1.02 + rad * math.cos(b) * math.sin(a), y0 - 0.014 * math.cos(a) + 0.006 * math.sin(2 * a + ph) + rad * 1.10 * math.sin(b), 0.002 + rr * math.cos(a) + rad * math.cos(b) * math.cos(a))
        o = G.grid(f, 72, 26, vc, sharp=180); c = sum((b2t(p.normal).dot(b2t(p.center) - Vector((R * math.sin(math.atan2(b2t(p.center).x, b2t(p.center).z)), y0, R * math.cos(math.atan2(b2t(p.center).x, b2t(p.center).z))))) for p in o.data.polygons)); c < 0 and o.data.flip_normals(); o['dens'] = 1.0; return o
    turn(0.487, 0.0980, 0.0220, 0.4, 1); turn(0.520, 0.0930, 0.0200, 2.1, -1)
    kn = G.soft((0.020, 0.474, 0.128), (0.042, 0.040, 0.030), vc, r=0.014, res=0.0075, it=40, hold=(), pin=0.4, fold=0.006, ff=22)
    for P, w in (([(0.022, 0.466, 0.128), (0.034, 0.430, 0.150), (0.046, 0.380, 0.166), (0.052, 0.325, 0.174)], 0.046), ([(0.016, 0.464, 0.130), (0.004, 0.430, 0.152), (-0.010, 0.395, 0.164)], 0.040)): t = G.pad(P, w, 0.0090, vc, (0.05, 0.25, 1), taper=lambda t: 0.60 + 0.50 * t, puff=0.25, n=16); tt = G.tree(t); G.strip([Vector(P[-1]) + Vector((dx, 0.004, 0.03)) for dx in (-w * 0.44, 0, w * 0.44)], 0.0080, vi if 0 else vb, tt, FR, ds=0.009, th=0.0020)
    return G


if __name__ == '__main__': main({k: v for k, v in globals().items() if k.startswith('ar_') and v.__module__ == '__main__'})
