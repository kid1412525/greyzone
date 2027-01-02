# Helmets. Blender -b --factory-startup --python tools/blender/gear_helms.py -- hm_fast [look] [S=2048]
# Own designs (no outside drawings): 隼 high-cut shell with head set · NV-2 light shell with night sight · 重装帽 full shell with ballistic visor ·
# 鉄面 steel bell with a hinged face plate · 金剛面 ribbed bowl, guardian's face, gilt vajra. Origin between the eyes; x right, y up, z front.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gear_kit import *
plate = capped                                                       # metal on the corners of a plate only, its edges stay bare

FACE = lambda: Skin([(-0.20, 0.040), (-0.165, 0.054), (-0.13, 0.070), (-0.10, 0.085), (-0.05, 0.101), (0.0, 0.109), (0.05, 0.113)], [(-0.20, 0.094), (-0.165, 0.110), (-0.13, 0.125), (-0.10, 0.1345), (-0.05, 0.1415), (0.0, 0.1400), (0.05, 0.1380)], [(-0.2, 0.0), (0, 0.0)], p=2.0)


def lens(name, c=(0.0055, 0.0058, 0.0065), **k): return hard(name, c, **{**dict(rough=0.05, metal=0.45, wear=0.0, scratch=0.10, wearc=(0.05, 0.05, 0.05), wearm=0, grain=0, dirt=0.05, noisec=0.03, rvar=0.02), **k})


# ------------------------------------------------------------------ 高機動ヘルメット「隼」(紫)
def hm_fast():
    G = Gear('hm_fast', seed=51); G.gain = 0.80; put = Set(G); C = (0.150, 0.112, 0.062); CAM = [((0.066, 0.056, 0.032), 0.50), ((0.150, 0.052, 0.330), 0.535), ((0.030, 0.025, 0.018), 0.645)]
    M = sewn('f', (0.115, 0.086, 0.050), web=(0.075, 0.058, 0.036)); ti = steel('ti', (0.17, 0.165, 0.160)); pl = poly('plf', (0.026, 0.025, 0.023)); rub = rubber(); tan = poly('tanp', (0.105, 0.080, 0.050), rough=0.56, wearc=(0.22, 0.17, 0.11))
    sh = Shell(edge=((0, 0.0470), (34, 0.0450), (58, 0.0420), (74, 0.0490), (96, 0.0530), (116, 0.0430), (134, 0.0050), (150, -0.0280), (180, -0.0330)), w=0.0090, bump=lambda th, t: 0.0030 * ease_((t - 0.34) / 0.05) * ease_((0.90 - t) / 0.05) * ease_((abs(math.sin(th)) * math.cos(max(0, t) * PI / 2) - 0.20) / 0.05) * ease_((0.80 - abs(math.sin(th)) * math.cos(max(0, t) * PI / 2)) / 0.05))
    skin = cloth('camf', C, 'canvas', p=0.0030, bump=0.00016, rough=0.80, wdark=0.22, scuff=0.20, fade=0.55, fadec=(0.30, 0.235, 0.150), crease=0, camo=CAM, camosc=17.0, dirt=0.26, dirtc=(0.06, 0.046, 0.030), edge=0.0028)
    sh.build(G, skin, M.mesh); sh.rim(G, rub, 0.0050); sh.pads(G, M.mesh); rail(G, sh, pl, ti); shroud(G, sh, pl, ti); dial(G, pl, rub, sh, 0.000); chin(G, M, pl, yf=0.040, yb=0.034, x0=0.1100)
    # velcro fields, the falcon on the side, strobe and cable behind
    for s in (1, -1): patch(G, sh, M.pile, 0.064, 0.046, (s, 0.62, 0), (0, 0.108, -0.006), r=0.010)
    patch(G, sh, M.pile, 0.078, 0.034, (0, 0.45, -1), (0, 0.084, 0), r=0.008); patch(G, sh, M.pile, 0.040, 0.058, (0, 1, -0.05), (0, 0, -0.018), r=0.008, up=(0, 0, 1))
    em = cloth('emf', (0.030, 0.027, 0.022), 'canvas', p=0.0012, bump=0.0002, crease=0, fade=0.3, decals=[dict(img=dec('patch_hayabusa'), at=(0, 0.1085, -0.006), n=(1, 0.62, 0), w=0.0500, h=0.0360, rough=0.75, relief=0.0008, worn=0.10, depth=0.16, ncos=0.2)])
    o = G.board(rect(0.0520, 0.0380, 0.0050, 3), 0.0030, em, bev=0.0009, step=0.009); G.drape(o, sh.T, (1, 0.62, 0), lift=0.0010, at=(0, 0.1085, -0.006)); o2 = G.board(rect(0.0520, 0.0250, 0.0040, 3), 0.0028, M.cl2, bev=0.0009, step=0.009); G.drape(o2, sh.T, (-1, 0.62, 0), lift=0.0010, at=(0, 0.1085, -0.006))
    for d in ((-1, 0.62, 0),):
        for x in (-0.0135, 0.0, 0.0135): q = G.board(rect(0.0070, 0.0150, 0.0018, 2), 0.0012, tan, bev=0.0004, step=0); G.drape(q, sh.T, d, lift=0.0036, at=(0, 0.1085, -0.006 + x))
    b = [G.board(rect(0.030, 0.052, 0.010, 5), 0.0110, pl, bev=0.0036, seg=3, step=0), G.board(rect(0.0200, 0.0240, 0.007, 4, 0, 0.0100), 0.0055, lens('strobe', (0.10, 0.13, 0.12), metal=0.1, rough=0.12), bev=0.0024, seg=3, step=0, z=0.0100), G.board(rect(0.0120, 0.0100, 0.003, 3, 0, -0.0140), 0.0030, rub, bev=0.0010, step=0, z=0.0105)]; A = sh.fr(180, 0.1230, 0.0022); [G.move(q, A) for q in b]
    for s in (1, -1):
        for d, y in ((28, 0.0640), (63, 0.0820), (117, 0.0820), (153, 0.0300)): put('bolt', lambda: hexbolt(G, ti, 0.0038, 0.0024), sh.fr(s * d, y, 0.0))
    # shock cord from the shroud to the rails, the battery case at the nape
    for s in (1, -1): G.tube([sh.at(RAD(s * d), sh.t(y), 0.0030) for d, y in ((13, 0.078), (24, 0.074), (38, 0.071), (52, 0.0715), (62, 0.073))], 0.0021, M.thr, seg=8); [put('hook', lambda: [G.cbox(0, 0, 0.0030, 0.0090, 0.0075, 0.0060, pl, bev=0.0016)], sh.fr(s * d, y, 0.0002)) for d, y in ((13, 0.078), (62, 0.073))]
    bc = G.soft((0, 0, 0.0140), (0.076, 0.042, 0.026), M.cl, r=0.009, res=0.0070, hold=('back',), slack=0.05, press=0.0006, fold=0.0014, dens=1.1); t = G.tree(bc); fl = G.board(rect(0.0740, 0.0210, 0.005, 3, 0, 0.0100), 0.0030, M.cl2, bev=0.0010, step=0.010); G.drape(fl, t, lift=0.0004); sm_ = G.strip([(x, -0.0010 + 0.0025, 0.1) for x in (-0.034, 0, 0.034)], 0.0030, M.seam, G.tree(fl), FR, ds=0.009, th=0.0007); ta = G.strip([(0, 0.016, 0.1), (0, 0.0, 0.1), (0, -0.013, 0.1)], 0.0150, M.web2, G.tree(fl, bc), FR, ds=0.006, th=0.0016, taut=3); A = sh.fr(180, 0.0470, -0.0030); [G.move(q, A) for q in (bc, fl, sm_, ta)]
    muff(G, M, tan, rub, ti, at=(0.1135, -0.0020, -0.0050), tint=poly('vif', (0.125, 0.043, 0.275), rough=0.50, wearc=(0.34, 0.22, 0.52))); return G


# ------------------------------------------------------------------ 暗視ヘルメット NV-2 (青)
def hm_nv2():
    G = Gear('hm_nv2', seed=52); G.gain = 0.85; put = Set(G); M = sewn('n', SLATE); blueweb(M, 'n'); pl = poly('pln', (0.024, 0.024, 0.023)); rub = rubber(); gm = gunmetal(); body = poly('nvb', (0.030, 0.031, 0.029), rough=0.60, wear=0.8, wearc=(0.17, 0.17, 0.165), grain=0.0003, grainsc=900)
    od = paint('odn', SLATE, chip=(0.150, 0.190, 0.245), wear=0.55, decals=[dict(img=dec('label_nv2'), at=(0, 0.060, -0.13), n=(0, 0.2, -1), w=0.066, h=0.024, rough=0.6, worn=0.25, depth=0.06)])
    vent = lambda th, t: -0.0042 * max((ease_((0.085 - abs((abs(th) - c) * math.cos(max(0, t) * PI / 2))) / 0.03) * ease_((0.13 - abs(t - t0)) / 0.03) for c, t0 in ((0.62, 0.56), (1.18, 0.56), (1.75, 0.56), (2.35, 0.56))), default=0)
    sh = Shell(edge=((0, 0.0440), (45, 0.0400), (70, 0.0380), (95, 0.0340), (120, 0.0200), (145, -0.0120), (180, -0.0180)), w=0.0070, bump=vent); sh.build(G, od, M.mesh); sh.rim(G, rub, 0.0042); sh.pads(G, M.mesh); chin(G, M, pl, yf=0.030, yb=0.018, x0=0.1105)
    for c in (0.62, 1.18, 1.75, 2.35):
        for s in (1, -1): q = G.board(rect(0.0125, 0.034, 0.005, 4), 0.0012, M.mesh, bev=0, step=0.006, dens=0.8); G.move(q, frame(sh.raw(s * c, 0.56) - sh.nor(s * c, 0.56) * 0.0044, sh.nor(s * c, 0.56)))
    rail(G, sh, pl, gm, z0=0.060, z1=-0.050, lo=0.0070, hi=0.0250, th=0.0055); dial(G, pl, rub, sh, 0.008); shroud(G, sh, gm, pl, y=0.0860, w=0.050, h=0.042)
    # webbing band that holds the sight, its power cable and the battery behind
    sh.line(G, M.web2, 0.0340, lambda d: curve([(0, 0.070), (60, 0.072), (120, 0.060), (180, 0.052)], abs(d)), 20, 160, th=0.0020); sh.line(G, M.web2, 0.0340, lambda d: curve([(0, 0.070), (60, 0.072), (120, 0.060), (180, 0.052)], abs(d)), -20, -160, th=0.0020)
    for s in (1, -1):
        put('lad', lambda: ladder(G, pl, 0.0340), sh.fr(s * 78, 0.0712, 0.0022) @ R90)
        for d in (26, 154): put('bolt', lambda: hexbolt(G, gm, 0.0036, 0.0022), sh.fr(s * d, 0.071 if d < 90 else 0.0555, 0.0020))
    bt = [G.board(rect(0.062, 0.034, 0.006, 4), 0.0210, body, bev=0.0034, seg=3, step=0), G.board(rect(0.052, 0.0030, 0.001, 1, 0, 0.006), 0.0012, rub, bev=0, step=0, z=0.0206), G.board(rect(0.052, 0.0030, 0.001, 1, 0, -0.006), 0.0012, rub, bev=0, step=0, z=0.0206)] + shift(G, [G.lathe([(0.0085, 0), (0.0085, 0.010), (0.0070, 0.0115), (0, 0.0115)], (0, 0, 0), 'x', gm, seg=18, cap=False)], (0.0300, 0.0, 0.0115)); A = sh.fr(180, 0.0860, 0.0006); [G.move(q, A) for q in bt]
    G.tube([sh.at(RAD(d), t, 0.0042) for d, t in ((-166, 0.50), (-140, 0.60), (-100, 0.72), (-55, 0.76), (-25, 0.68), (-10, 0.58))], 0.0023, rub, seg=8); [put('clip', lambda: [G.board(rect(0.013, 0.0060, 0.0015, 2), 0.0066, pl, bev=0.0012, step=0)], sh.fr(0, 0.02) if 0 else frame(sh.at(RAD(d), t, 0.0), sh.nor(RAD(d), t), up=sh.at(RAD(d + 4), t) - sh.at(RAD(d), t))) for d, t in ((-120, 0.665), (-76, 0.745), (-40, 0.72))]
    # ---- the sight: arm from the shroud, bridge, two tubes before the eyes
    y = 0.0060; z = 0.1710; IP = 0.0330
    G.cbox(0, 0.0830, 0.1265, 0.0210, 0.0240, 0.0130, gm, bev=0.0022); [G.cbox(s * 0.0125, 0.0830, 0.1275, 0.0050, 0.0120, 0.0090, rub, bev=0.0014) for s in (1, -1)]; G.prism(soften([(0.1260, 0.0930), (0.1420, 0.0900), (0.1600, 0.0720), (0.1760, 0.0560), (0.1860, 0.0420), (0.1860, 0.0290), (0.1660, 0.0290), (0.1620, 0.0440), (0.1480, 0.0620), (0.1360, 0.0740), (0.1260, 0.0760)], 0.006), 'x', -0.0120, 0.0120, body, bev=0.0022); G.cyl((-0.0165, 0.0500, 0.1620), (0.0165, 0.0500, 0.1620), 0.0072, gm, seg=20, bev=0.0012); [G.cyl((s * 0.0160, 0.0500, 0.1620), (s * 0.0215, 0.0500, 0.1620), 0.0095, rub, seg=14, bev=0.0012) for s in (1, -1)]
    G.prism(soften(both([(0, 0.0340), (0.0160, 0.0340), (0.0300, 0.0300), (0.0440, 0.0225), (0.0440, 0.0140), (0.0120, 0.0150), (0, 0.0165)]), 0.004), 'z', 0.1610, 0.1930, body, bev=0.0024); [G.cbox(0, 0.0352, 0.1700 + 0.006 * k, 0.018, 0.0016, 0.0026, gm, bev=0.0005) for k in range(3)]
    grn = lens('grn', (0.010, 0.060, 0.030), rough=0.06, metal=0.25, emit=(0.004, 0.030, 0.012)); eye = lens('eyeb', (0.004, 0.010, 0.014))
    for s in (1,):
        c = (s * IP, y, 0); q = [G.lathe([(0.0150, 0.1400), (0.0172, 0.1420), (0.0172, 0.1540), (0.0190, 0.1560), (0.0190, 0.1740), (0.0205, 0.1755), (0.0205, 0.1900), (0.0188, 0.1915), (0.0188, 0.2050), (0.0222, 0.2075), (0.0222, 0.2270), (0.0210, 0.2285), (0.0180, 0.2285), (0.0172, 0.2230)], c, 'z', body, seg=40, cap=False, sharp=32), G.lathe([(0.0174, 0.2232), (0.0120, 0.2258), (0.0060, 0.2271), (0, 0.2275)], c, 'z', grn, seg=32, cap=False, sharp=80), G.lathe([(0.0152, 0.1405), (0, 0.1400)], c, 'z', eye, seg=24, cap=False)]
        q.append(G.lathe([(0.0160, 0.1470), (0.0200, 0.1440), (0.0235, 0.1330), (0.0225, 0.1322), (0.0180, 0.1420), (0.0150, 0.1440)], c, 'z', rub, seg=30, cap=False, sharp=70))
        for k in range(22): a = TAU * k / 22; q.append(G.cbox(c[0] + 0.0207 * math.cos(a), y + 0.0207 * math.sin(a), 0.1828, 0.0022, 0.0022, 0.0125, body, bev=0.0005, rot=(0, 0, a)))
        for k in range(26): a = TAU * k / 26; q.append(G.cbox(c[0] + 0.0222 * math.cos(a), y + 0.0222 * math.sin(a), 0.2172, 0.0018, 0.0018, 0.0120, rub, bev=0.0004, rot=(0, 0, a)))
        q += [G.cyl((s * IP + 0.016, y + 0.011, 0.1620), (s * IP + 0.0235, y + 0.0155, 0.1620), 0.0052, gm, seg=12, bev=0.0008), G.cyl((s * IP + 0.017, y - 0.005, 0.1980), (s * IP + 0.022, y - 0.0065, 0.1980), 0.0036, gm, seg=10, bev=0.0006)]; [G.mir(o) for o in q]
    G.tube([(-0.0080, 0.0320, 0.1640), (-0.0200, 0.0480, 0.1600), (-0.0230, 0.0700, 0.1500), (-0.0200, 0.0900, 0.1320), (-0.0170, 0.1000, 0.1160)], 0.0023, rub, seg=8, bend=0.014); return G


# ------------------------------------------------------------------ 重装フェイスシールド付ヘルメット「重装帽」(紫)
def hm_heavy():
    G = Gear('hm_heavy', seed=53); G.gain = 0.82; put = Set(G); M = sewn('h', (0.022, 0.024, 0.023), pale=3.0); pl = poly('plh', (0.020, 0.020, 0.020)); rub = rubber(); gm = gunmetal('gmh', (0.060, 0.061, 0.064)); ti = steel('tih', (0.145, 0.145, 0.150))
    vh = hard('vih', (0.170, 0.058, 0.370), rough=0.36, metal=0.35, wear=0.8, wearc=(0.46, 0.34, 0.66), wearr=0.28, edge=0.0030, patina=((0.090, 0.030, 0.205), 0.4), scratch=0.7, grain=0.0003, grainsc=480, noisec=0.20, dirt=0.15)      # brow and neck lames in violet: the colour of its tier
    pa = hard('pah', (0.085, 0.086, 0.084), rough=0.50, metal=0.55, wear=1.0, wearc=(0.42, 0.42, 0.42), wearr=0.28, edge=0.0034, patina=((0.040, 0.037, 0.033), 0.5), scratch=1.1, grain=0.0003, grainsc=480, noisec=0.24)
    bk = paint('bkh', (0.030, 0.0345, 0.0275), chip=(0.155, 0.160, 0.140), wear=0.75, scratch=0.9, decals=[dict(img=dec('stencil_heavy'), at=(0.12, 0.066, -0.030), n=(1, 0.35, 0), w=0.066, h=0.027, rough=0.6, worn=0.35, depth=0.10, a=0.85)])
    sh = Shell(a=0.1230, b=0.1380, H=0.1330, edge=((0, 0.0460), (40, 0.0430), (62, 0.0200), (78, -0.0300), (95, -0.0440), (125, -0.0440), (180, -0.0480)), w=0.0100, flare=0.25, bump=lambda th, t: 0.0035 * ease_((0.52 - t) / 0.04) * ease_((abs(th) - 0.75) / 0.06)); sh.build(G, bk, M.mesh); sh.rim(G, rub, 0.0054); sh.pads(G, M.mesh); chin(G, M, pl, yf=-0.008, yb=-0.020, x0=0.1060, zf=0.020, zb=-0.040)
    # armoured crown: three titanium-edged segments bolted on
    for x0, x1 in ((-0.024, 0.024),): P = soften([(x0, -0.082), (x1, -0.082), (x1 + 0.006, 0.0), (x1, 0.074), (x0, 0.074), (x0 - 0.006, 0.0)], 0.006); ob = plate(G, P, vh, th=0.0052, trim=ti, tw=0.0024, r=0.001, bev=0.0015, tin=0.0006, step=0.0105); G.drape(ob, sh.T, (0, 1, 0), lift=-0.0002, up=(0, 0, 1)); shroud(G, sh, gm, pl, y=0.0880, w=0.042, h=0.036); [put('bolt', lambda: hexbolt(G, ti, 0.0036, 0.0023), frame(*(lambda h: (h[0] + h[1] * 0.0046, h[1]))(G.on(sh.T, (x, 0.3, z), (0, 1, 0))))) for x in (-0.0165, 0.0165) for z in (-0.070, 0.062)]
    for s in (1, -1):
        P = soften([(0.034, -0.058), (0.072, -0.042), (0.080, 0.004), (0.070, 0.044), (0.034, 0.060)], 0.007); P = P if s > 0 else mirx(P); ob = plate(G, P, vh, th=0.0042, trim=ti, tw=0.0020, r=0.001, bev=0.0013, tin=0.0006, step=0.0105); G.drape(ob, sh.T, (0, 1, 0), lift=-0.0002, up=(0, 0, 1)); [put('bolt', None, frame(*(lambda h: (h[0] + h[1] * 0.0037, h[1]))(G.on(sh.T, (s * x, 0.3, z), (0, 1, 0)))) @ Matrix.Scale(0.85, 4)) for x, z in ((0.0425, -0.046), (0.0425, 0.047), (0.070, 0.0))]
    # ---- visor: thick laminate in a steel frame, hinge drums at the temples
    V = Skin([(-0.16, 0.088), (-0.12, 0.106), (-0.07, 0.119), (0.0, 0.1275), (0.06, 0.1300)], [(-0.16, 0.1400), (-0.12, 0.1550), (-0.07, 0.1640), (0.0, 0.1660), (0.06, 0.1560)], [(0, -0.004)], p=2.15); vs = lambda off=0.0: (lambda v: V.at(v.x, v.y, v.z + off))
    out_ = soften(both([(0, 0.0500), (0.100, 0.0500), (0.158, 0.0440), (0.176, 0.0230), (0.172, -0.0220), (0.146, -0.0640), (0.108, -0.1040), (0.060, -0.1180), (0, -0.1200)]), 0.012, 4); gl = lens('visor', (0.0110, 0.0190, 0.0215), metal=0.6, rough=0.045, scratch=0.22, wearc=(0.16, 0.17, 0.17))
    o = G.board(inset(out_, 0.004), 0.0085, gl, bev=0.0016, step=0.0095, dens=1.25); G.wrap(o, vs()); o['sharp'] = 60; mark_sharp(o.data, 60)
    f1 = border(G, out_, inset(out_, 0.0120), 0.0036, gm, 0.0078, None, 0.0095, b=0.0009); G.wrap(f1, vs()); G.tube([V.at(x, y, 0.0040) for x, y in even2(out_ + [out_[0]], 0.008)][:-1], 0.0052, rub, seg=9, closed=True)
    br = G.board(soften(both([(0, 0.0560), (0.118, 0.0555), (0.166, 0.0500), (0.166, 0.0330), (0.110, 0.0345), (0, 0.0345)]), 0.005), 0.0060, vh, bev=0.0018, step=0.0095, z=0.0092); G.wrap(br, vs()); [put('bolt', None, frame(V.at(s * u, 0.0452, 0.0148), V.nor(s * u, 0.0452)) @ Matrix.Scale(0.8, 4)) for s in (1, -1) for u in (0.022, 0.066, 0.108, 0.146)]
    jb = plate(G, both([(0, -0.0930), (0.052, -0.0910), (0.094, -0.0800), (0.112, -0.0900), (0.098, -0.1110), (0.058, -0.1230), (0, -0.1250)]), vh, th=0.0055, z=0.0090, trim=ti, tw=0.0020, r=0.004, bev=0.0015, tin=0.0006, step=0.0095); G.wrap(jb, vs()); [[put('slot', lambda: [G.board(rect(0.0200, 0.0038, 0.0018, 3), 0.0012, rub, bev=0.0003, step=0)], frame(V.at(s * u, -0.1045, 0.0143), V.nor(s * u, -0.1045)))] for s in (1, -1) for u in (0.014, 0.042)]
    for s in (1,):
        A = frame((0.1310, 0.0170, 0.0060), (1, 0, 0.06)); dr = [G.lathe([(0.0250, -0.010), (0.0250, 0.0040), (0.0232, 0.0062), (0.0190, 0.0062), (0.0182, 0.0050), (0.0100, 0.0050), (0.0094, 0.0082), (0.0078, 0.0094), (0, 0.0094)], (0, 0, 0), 'z', gm, seg=36, cap=False)] + [q for k in range(6) for q in shift(G, hexbolt(G, ti, 0.0020, 0.0014), (0.0142 * math.cos(TAU * k / 6), 0.0142 * math.sin(TAU * k / 6), 0.0048))]; [G.move(q, A) for q in dr]; [G.mir(q) for q in dr]
        ar = G.strip([(0.1335, 0.0170, 0.0100), (0.1375, 0.0190, 0.0340), (0.1350, 0.0210, 0.0560)], 0.0240, gm, nrm=(1, 0, 0.35), th=0.0060, edge=0.0015, ds=0.012); G.mir(ar)
    # ---- neck: three hinged laminated lames on ballistic cloth
    nk = lambda a, v, off=0.0: Vector((0.1290 * math.sin(a) * (1 + 0.45 * v), -0.0300 - v, -0.001 - 0.1430 * math.cos(a) * (1 + 0.75 * v))) + Vector((math.sin(a), 0.2, -math.cos(a))).normalized() * off; RN = 0.136
    cu = G.board(soften([(-RAD(84) * RN, -0.088), (-RAD(60) * RN, -0.112), (RAD(60) * RN, -0.112), (RAD(84) * RN, -0.088), (RAD(88) * RN, -0.010), (-RAD(88) * RN, -0.010)], 0.012), 0.0110, M.cl, bev=0.004, seg=3, step=0.0120, dens=0.8); G.wrap(cu, lambda v: nk(v.x / RN, -v.y, v.z - 0.0085)); t = G.tree(cu); G.strip([nk(RAD(a), 0.1055, 0.03) for a in range(-58, 59, 8)], 0.0090, M.bind, t, ds=0.0115, th=0.0010)
    for i, (v0, v1, am) in enumerate(((0.004, 0.036, 76), (0.031, 0.066, 72), (0.061, 0.096, 64))):
        A0 = RAD(am) * RN; h = both([(0, -v1 - 0.0015), (A0 - 0.010, -v1), (A0, -v1 + 0.009), (A0, -v0), (0, -v0)]); ob = plate(G, h, vh, th=0.0050, trim=ti, tw=0.0020, r=0.004, bev=0.0015, tin=0.0006, step=0.0115); G.wrap(ob, lambda v, v0=v0, v1=v1: nk(v.x / RN, -v.y, v.z + 0.0030 + 0.0095 * max(0, (-v.y - v0) / (v1 - v0))))
        for a in (-am + 7, -am / 2, 0, am / 2, am - 7): put('bolt', None, frame(nk(RAD(a), lerp(v0, v1, 0.34), 0.0030 + 0.0095 * 0.34 + 0.0044), (math.sin(RAD(a)), 0.3, -math.cos(RAD(a)))) @ Matrix.Scale(0.8, 4))
    throat(G, M); sh.line(G, vh, 0.0260, lambda d: 0.030, 88, 272, th=0.0040, n=36); put('lad', lambda: ladder(G, pl, 0.0200), sh.fr(180, 0.030, 0.0048) @ R90); return G


# ------------------------------------------------------------------ 重装ヘルメット「鉄面」(金)
def hm_maska():
    G = Gear('hm_maska', seed=54); G.gain = 0.80; put = Set(G); M = sewn('m', (0.020, 0.021, 0.0195), pale=3.0); br = gold('brm'); gf_ = gilt('gfm'); rub = rubber(); CH = (0.36, 0.35, 0.335)
    st = hard('stm', (0.045, 0.051, 0.046), rough=0.50, metal=0.55, wear=1.1, wearc=CH, wearr=0.26, edge=0.0046, patina=((0.030, 0.024, 0.018), 0.55), scratch=1.3, dent=0.00035, dentsc=46, grain=0.00032, grainsc=420, noisec=0.30, rvar=0.20, crackle=0.10, decals=[dict(img=dec('stencil_maska'), at=(0.12, 0.068, -0.044), n=(1, 0.40, -0.25), w=0.060, h=0.025, rough=0.5, worn=0.40, depth=0.10)])
    fc = hard('stf', (0.060, 0.065, 0.061), rough=0.40, metal=0.80, wear=1.1, wearc=(0.46, 0.45, 0.43), wearr=0.22, edge=0.0042, patina=((0.030, 0.025, 0.020), 0.65), scratch=1.5, dent=0.00025, dentsc=52, grain=0.00028, grainsc=460, noisec=0.28, rvar=0.2)
    sh = Shell(a=0.1240, b=0.1385, H=0.1420, edge=((0, 0.0400), (48, 0.0370), (64, 0.0100), (76, -0.0420), (95, -0.0560), (130, -0.0540), (180, -0.0560)), w=0.0090, flare=0.55, p=0.80, bump=lambda th, t: 0.0045 * ease_((0.16 - t) / 0.05) * ease_((t + 0.06) / 0.05)); sh.build(G, st, M.mesh); sh.rim(G, br, 0.0036, off=0.0045); sh.pads(G, M.mesh)
    # comb over the crown, studded with brass
    cb = [(0.0, 0.0)]; K_ = []
    for i in range(41): a = RAD(lerp(33, 158, i / 40)); p, n = G.on(sh.T, (0, 0.02 + 0.3 * math.sin(a), sh.zc + 0.3 * math.cos(a)), (0, math.sin(a), math.cos(a))); e = min(1, 7 * min(i / 40, 1 - i / 40)); K_.append([p + Vector((x, 0, 0)) + n * o for x, o in ((-0.0150, -0.002), (-0.0135, 0.0030), (-0.0048, 0.0042 + 0.0075 * e), (0, 0.0050 + 0.0092 * e), (0.0048, 0.0042 + 0.0075 * e), (0.0135, 0.0030), (0.0150, -0.002), (0, -0.003))])
    G.loft(K_, gf_, sharp=24)
    for i in (3, 9, 15, 21, 27, 33, 38):
        for s in (1, -1): a = RAD(lerp(33, 158, i / 40)); p, n = G.on(sh.T, (s * 0.0105, 0.02 + 0.3 * math.sin(a), sh.zc + 0.3 * math.cos(a)), (0, math.sin(a), math.cos(a))); put('st', lambda: rivet(G, br, 0.0026, 0.0017), frame(p + n * 0.0031, n))
    for s in (1, -1):                                               # forged ribs, side to side
        for z in (0.045, -0.040): sh.arc(G, gf_, 0.0125, z + 0.0, 28 if s > 0 else 97, 83 if s > 0 else 152, th=0.0034, axis='z', edge=0.0014); [put('st', None, (lambda h: frame(h[0] + h[1] * 0.0032, h[1]))(G.on(sh.T, (s * 0.3 * math.cos(RAD(a)), 0.02 + 0.3 * math.sin(RAD(a)), z), (s * math.cos(RAD(a)), math.sin(RAD(a)), 0)))) for a in (31, 80)]
    sh.line(G, gf_, 0.0300, lambda d: -0.0140, 84, 276, th=0.0036, edge=0.0014, n=80)      # a hand's breadth of gold round the hem
    for d in range(70, 291, 20): put('rb', lambda: rivet(G, br, 0.0042, 0.0026), sh.fr(d, 0.0310, -0.0002))
    # ---- face plate, one piece of armour steel: a keel, two slits, breathing holes
    F = Skin([(-0.16, 0.074), (-0.12, 0.092), (-0.07, 0.111), (0.0, 0.1225), (0.06, 0.1270)], [(-0.16, 0.1260), (-0.12, 0.1420), (-0.07, 0.1540), (0.0, 0.1580), (0.06, 0.1560)], [(0, -0.003)], p=2.05); fs = lambda off=0.0: (lambda v: F.at(v.x, v.y, v.z + off))
    kd = lambda x, y: 0.0135 * max(0.0, 1 - abs(x) / 0.030) ** 1.3 * curve([(-0.125, 0.55), (-0.06, 0.8), (-0.02, 1.0), (0.02, 0.55), (0.05, 0.25)], y) - 0.0050 * ease_(1 - abs(y - 0.004) / 0.018) * ease_((abs(x) - 0.010) / 0.014) * ease_((0.086 - abs(x)) / 0.014) + 0.0042 * ease_(1 - abs(y - 0.034) / 0.011) * ease_((0.105 - abs(x)) / 0.012)
    fo = both([(0, 0.0580), (0.088, 0.0560), (0.140, 0.0500), (0.168, 0.0340), (0.172, -0.0040), (0.158, -0.0420), (0.124, -0.0820), (0.084, -0.1180), (0.040, -0.1320), (0, -0.1350)]); hs_ = []
    for s in (1, -1):
        hs_.append(soften([(s * x, y) for x, y in ((0.0170, -0.0010), (0.0720, -0.0005), (0.0770, 0.0060), (0.0700, 0.0100), (0.0200, 0.0072))][::s], 0.0018, 2))
        for k in range(4): y = -0.048 - 0.0135 * k; x1 = 0.046 - 0.0045 * k; hs_.append([(s * x, yy) for x, yy in ((0.0120, y - 0.0052), (x1, y - 0.0014), (x1, y + 0.0026), (0.0120, y - 0.0012))][::s])
        for x, y in ((0.078, -0.044), (0.092, -0.040), (0.072, -0.057), (0.086, -0.053), (0.100, -0.049), (0.080, -0.066), (0.094, -0.062)): hs_.append([(s * x + 0.0030 * math.cos(TAU * k / 10), y + 0.0030 * math.sin(TAU * k / 10)) for k in range(10)])
    o = plate(G, fo, fc, th=0.0068, trim=None, r=0.010, bev=0.0019, holes=hs_, dome=kd, step=0.0070, dens=1.5)
    for q in o: G.wrap(q, fs()); q['sharp'] = 30; mark_sharp(q.data, 30)
    bb = G.board(inset(soften(fo, 0.010), 0.006), 0.0015, M.cl2, bev=0, z=-0.0042, dome=kd, step=0.0095, dens=0.5); G.wrap(bb, fs()); le = lens('lensm', (0.012, 0.0085, 0.0040))
    for s in (1, -1): q = G.board([(s * x, y) for x, y in ((0.012, -0.005), (0.080, -0.005), (0.080, 0.014), (0.012, 0.012))][::s], 0.0014, le, bev=0, z=-0.0012, dome=kd, step=0.0095); G.wrap(q, fs())
    eb = soften(fo, 0.010); b2 = border(G, inset(eb, 0.0006), inset(eb, 0.0080), 0.0020, gf_, 0.0066, kd, 0.0085); G.wrap(b2, fs())
    for s in (1, -1):                                               # visor of steel over each slit, riveted
        P = soften([(s * x, y) for x, y in ((0.0140, 0.0115), (0.0760, 0.0140), (0.0860, 0.0070), (0.0920, 0.0120), (0.0840, 0.0240), (0.0140, 0.0220))][::s], 0.003); q = G.board(P, 0.0048, gf_, bev=0.0015, z=0.0068, step=0.0085, dome=lambda x, y: kd(x, y) + 0.0045 * max(0, (0.022 - y) / 0.012)); G.wrap(q, fs())
        for x in (0.0220, 0.0520, 0.0790): put('st', None, frame(F.at(s * x, 0.0190, 0.0113 + kd(x, 0.019) + 0.0012), F.nor(s * x, 0.0190)))
        for x, y in ((0.118, -0.0720), (0.150, -0.0330), (0.060, -0.1120), (0.020, -0.1190)): put('rb', None, frame(F.at(s * x, y, 0.0066 + kd(x, y)), F.nor(s * x, y)) @ Matrix.Scale(0.85, 4))
    np_ = G.board(rect(0.0400, 0.0150, 0.0020, 2), 0.0022, hard('nplm', (0.43, 0.275, 0.095), rough=0.30, metal=1.0, wear=0.6, wearc=(0.8, 0.62, 0.3), patina=((0.10, 0.06, 0.026), 0.5), scratch=0.3, decals=[dict(img=dec('plate_maska'), at=(0, 0.0400, 0.16), n=(0, 0, 1), w=0.036, h=0.0120, rough=0.6, relief=-0.0005, worn=0.05, depth=0.06, metal=0.3)]), bev=0.0006, z=0.0072, dome=kd, step=0.0095); shift(G, [np_], (0, 0.0400, 0)); G.wrap(np_, fs(0.0022))
    # ---- hinges at the brow, latches at the jaw
    for s in (1,):
        A = frame((0.1295, 0.0400, 0.0180), (1, 0.10, 0.12)); q = [G.board(soften([(-0.030, -0.011), (0.006, -0.015), (0.022, -0.010), (0.022, 0.010), (0.006, 0.015), (-0.030, 0.011)], 0.005), 0.0062, br, bev=0.0016, step=0)] + [G.lathe([(0.0098, 0), (0.0098, 0.0040), (0.0084, 0.0056), (0.0046, 0.0056), (0.0042, 0.0046), (0, 0.0046)], (0, 0, 0), 'z', br, seg=26, cap=False)]; G.move(q[1], T_((0.006, 0, 0.0058))); q += shift(G, rivet(G, br, 0.0030, 0.0018), (-0.0205, 0, 0.0060)); [G.move(o, A) for o in q]; [G.mir(o) for o in q]
        t0 = Vector((0.1150, -0.0420, 0.0560)); A = frame((0.1235, -0.0300, 0.0420), (1, 0, 0.42), up=(0, 1, 0)); q = [G.board(rect(0.0340, 0.0170, 0.004, 3), 0.0050, br, bev=0.0015, step=0), G.board(soften([(-0.0120, -0.0052), (0.0190, -0.0034), (0.0190, 0.0034), (-0.0120, 0.0052)], 0.002), 0.0050, fc, bev=0.0014, step=0, z=0.0048)] + shift(G, rivet(G, br, 0.0026, 0.0018), (-0.0070, 0, 0.0096)); [G.move(o, A) for o in q]; [G.mir(o) for o in q]
    throat(G, M)
    # ---- leather curtain
    nk = lambda a, v, off=0.0: Vector((0.1260 * math.sin(a) * (1 + 0.30 * v), -0.0400 - v, -0.001 - 0.1400 * math.cos(a) * (1 + 0.60 * v))) + Vector((math.sin(a), 0.15, -math.cos(a))).normalized() * off; RN = 0.134
    for k in range(7):
        c = RAD(-72 + 24 * k) * RN; w = RAD(12.6) * RN; L = 0.074 + 0.018 * math.cos(RAD(-72 + 24 * k)); P = soften([(c - w, 0.010), (c - w, -L + 0.010), (c - w * 0.55, -L), (c + w * 0.55, -L), (c + w, -L + 0.010), (c + w, 0.010)][::1], 0.006); z_ = 0.0016 * (k % 2); q = G.board(P, 0.0056, M.lea, bev=0.0018, step=0.0110, z=-0.0030 + z_); G.wrap(q, lambda v: nk(v.x / RN, -v.y, v.z)); t = G.tree(q); G.strip([nk(x / RN, -y, 0.03) for x, y in inset(P, 0.0038) if y < 0.003], 0.0028, M.seam, t, ds=0.0095, curve=False, th=0.0006)
        for dx in (-0.55, 0.55): a = (c + dx * w) / RN; put('st', None, frame(nk(a, 0.016, 0.0024 + z_), (math.sin(a), 0.1, -math.cos(a))) @ Matrix.Scale(1.1, 4))
    return G


# ------------------------------------------------------------------ 重装面頬「金剛面」(金・ボス限定)
def hm_kongo():
    G = Gear('hm_kongo', seed=55); G.gain = 0.80; put = Set(G); M = sewn('k', (0.021, 0.020, 0.017), pale=3.0); gd = gold('gdk', patina=((0.105, 0.060, 0.026), 0.45)); gf_ = gilt('gfk'); rub = rubber()
    st = hard('stk', (0.052, 0.055, 0.040), rough=0.46, metal=0.62, wear=1.0, wearc=(0.40, 0.37, 0.28), wearr=0.26, edge=0.0036, patina=((0.026, 0.023, 0.016), 0.7), scratch=1.0, grain=0.00030, grainsc=420, noisec=0.30, rvar=0.2, dent=0.0002, dentsc=60)
    dk = hard('dkk', (0.024, 0.0235, 0.021), rough=0.52, metal=0.6, wear=0.9, wearc=(0.30, 0.27, 0.20), wearr=0.3, edge=0.0032, patina=((0.040, 0.030, 0.018), 0.4), scratch=0.9, grain=0.0003, grainsc=420, noisec=0.26)
    N = 20; sh = Shell(a=0.1220, b=0.1370, H=0.1380, edge=((0, 0.0520), (50, 0.0480), (74, 0.0160), (92, 0.0040), (180, 0.0000)), w=0.0085, p=0.80, bump=lambda th, t: 0.0040 * (1 - abs(math.sin(th * N / 2))) ** 0.0 * ((abs((th * N / TAU) % 1 - 0.5) * 2) ** 2.2) * min(1, 2.2 * math.cos(max(0, min(1, t)) * PI / 2)))
    sh.build(G, st, M.mesh, nu=160, nv=22); sh.rim(G, gd, 0.0034, off=0.0045); sh.pads(G, M.mesh)
    for k in range(N):                                               # gilt ridge on every joint of the bowl, studs between them
        th = TAU * k / N; t0 = sh.t(sh.ey(th) + 0.016); q = [sh.at(th, lerp(t0, 0.90, i / 12), 0.0006) for i in range(13)]; G.horn(q, 0.0036, 0.0016, gf_, n=8, ds=0.010, sharp=80)
        m = TAU * (k + 0.5) / N
        for t in (0.34, 0.50, 0.65): put('sd', lambda: rivet(G, dk, 0.0030, 0.0022, 10), frame(sh.at(m, t, -0.0002), sh.nor(m, t)) @ Matrix.Scale(1.05 - 0.45 * t, 4))
    cr = [G.lathe([(0.0250, 0.000), (0.0255, 0.0026), (0.0210, 0.0044), (0.0190, 0.0070), (0.0150, 0.0078), (0.0138, 0.0110), (0.0085, 0.0122), (0.0078, 0.0160), (0.0040, 0.0190), (0, 0.0200)], (0, 0, 0), 'y', gd, seg=32, cap=False)] + [G.board(petal(0.0078, 0.0220), 0.0020, gd, bev=0.0006, step=0) for _ in range(0)]; [G.move(q, T_((0, sh.y0 + sh.H + 0.0005, sh.zc))) for q in cr]
    sh.line(G, gf_, 0.0190, lambda d: 0.0240, 76, 284, th=0.0040, edge=0.0012); [put('rg', lambda: rivet(G, gd, 0.0044, 0.0030), sh.fr(d, 0.0240, 0.0038)) for d in range(84, 277, 16)]
    # ---- brow: peak and the two flames of the guardian
    HS = Skin([(0.0, 0.1250), (0.06, 0.1220), (0.11, 0.1040)], [(0.0, 0.1440), (0.06, 0.1420), (0.11, 0.1190)], [(0, -0.001)], p=2.0); hs = lambda off: (lambda v: HS.at(v.x, v.y, v.z + off))
    pk = both([(0, 0.0420), (0.058, 0.0440), (0.112, 0.0400), (0.150, 0.0300), (0.156, 0.0440), (0.138, 0.0640), (0.100, 0.0730), (0, 0.0740)]); o = plate(G, pk, dk, th=0.0050, trim=gd, tw=0.0026, r=0.004, bev=0.0015, step=0.0100, tin=0.0006, dome=lambda x, y: 0.017 * max(0, (0.072 - y) / 0.030) ** 1.25 * max(0.25, 1 - abs(x) / 0.20)); G.wrap(o, hs(0.0040))
    # vajra: five prongs on a lotus hub, upright on the brow
    A = frame((0, 0.0860, 0.1480), (0, 0.10, 1)); vj = []
    vj += [G.lathe([(0.0060, -0.0160), (0.0092, -0.0130), (0.0070, -0.0100), (0.0120, -0.0060), (0.0140, 0.0), (0.0120, 0.0060), (0.0070, 0.0100), (0.0100, 0.0130), (0.0064, 0.0170)], (0, 0, 0), 'y', gd, seg=24)]
    vj += [G.horn([(0, 0.0150, 0), (0, 0.0400, 0), (0, 0.0720, 0.001)], 0.0085, 0.0009, gd, n=4, ds=0.006, sharp=30)]
    for s in (1, -1): vj += [G.horn([(s * 0.0035, 0.0140, 0), (s * 0.0190, 0.0230, 0.001), (s * 0.0235, 0.0390, 0.001), (s * 0.0150, 0.0550, 0.001), (s * 0.0065, 0.0640, 0.001)], 0.0062, 0.0014, gd, n=8, ds=0.005), G.horn([(s * 0.0050, 0.0120, 0.001), (s * 0.0300, 0.0120, 0.000), (s * 0.0480, 0.0260, -0.003), (s * 0.0520, 0.0500, -0.007), (s * 0.0430, 0.0720, -0.010)], 0.0074, 0.0014, gd, n=8, ds=0.006), G.horn([(s * 0.0230, 0.0125, 0), (s * 0.0330, 0.0040, 0.001), (s * 0.0420, 0.0060, 0.000)], 0.0032, 0.0008, gd, n=7, ds=0.004)]
    vj += [G.lathe([(0.0042, 0), (0.0036, 0.0022), (0, 0.0034)], (0, 0, 0.0130), 'z', hard('gem', (0.120, 0.012, 0.010), rough=0.08, metal=0.1, wear=0, scratch=0, grain=0, dirt=0.05, emit=(0.05, 0.003, 0.002)), seg=16, cap=False)]; vj += [G.board(rect(0.0300, 0.0260, 0.0060, 3), 0.0060, dk, bev=0.0018, step=0, z=-0.0140)]; [G.move(q, A) for q in vj]
    # ---- face
    F = FACE(); fs = lambda off=0.0: (lambda v: F.at(v.x, v.y, v.z + off)); nose = lambda x, y: curve([(-0.030, 0.0060), (-0.022, 0.0210), (-0.012, 0.0190), (0.006, 0.0120), (0.030, 0.0060)], y) * max(0.0, 1 - abs(x) / curve([(-0.03, 0.026), (-0.018, 0.027), (0.01, 0.016)], y)) ** 1.1
    back = G.board(soften(both([(0, 0.055), (0.150, 0.045), (0.172, 0.0), (0.150, -0.060), (0.098, -0.110), (0.050, -0.130), (0, -0.132)]), 0.010), 0.0030, M.cl2, bev=0.001, step=0.0115, dens=0.6); G.wrap(back, fs(-0.0060)); ey = hard('eyek', (0.40, 0.150, 0.022), rough=0.10, metal=0.2, wear=0, scratch=0.05, grain=0, dirt=0.05, noisec=0.05, emit=(0.22, 0.070, 0.008))
    for s in (1, -1): q = G.board([(s * x, y) for x, y in ((0.012, -0.012), (0.078, -0.012), (0.082, 0.020), (0.012, 0.014))][::s], 0.0016, ey, bev=0, z=-0.0010, step=0.0095); G.wrap(q, fs())
    eyeh = lambda s: soften([(s * x, y) for x, y in ((0.0190, -0.0045), (0.0400, -0.0080), (0.0640, -0.0020), (0.0740, 0.0110), (0.0460, 0.0060), (0.0220, 0.0000))][::s], 0.0020, 2)
    def dm(x, y): a = abs(x); return nose(x, y) + 0.0085 * math.exp(-((a - 0.062) / 0.022) ** 2 - ((y + 0.034) / 0.019) ** 2) - 0.0060 * math.exp(-((a - 0.040) / 0.024) ** 2 - ((y - 0.001) / 0.011) ** 2) - 0.0040 * math.exp(-((a - (0.030 + (-(y + 0.022)) * 0.55)) / 0.0065) ** 2) * ease_((-0.018 - y) / 0.01) * ease_((y + 0.066) / 0.01)
    up_ = both([(0, 0.0460), (0.090, 0.0440), (0.128, 0.0360), (0.134, 0.0000), (0.122, -0.0340), (0.098, -0.0560), (0.064, -0.0570), (0.046, -0.0470), (0.022, -0.0440), (0, -0.0450)])
    for o in plate(G, up_, st, th=0.0062, trim=gd, tw=0.0022, r=0.005, bev=0.0016, holes=[eyeh(1), eyeh(-1)], dome=dm, step=0.0062, tin=0.0005, dens=1.4): G.wrap(o, fs(0.0030)); o['sharp'] = 50; mark_sharp(o.data, 50)
    for s in (1, -1):                                               # knotted brows, moustache of gilt scrolls
        bw = [[F.at(s * x, y, 0.0095 + o_ + dm(x, y)) for x, y, o_ in L] for L in (((0.0120, 0.0090, 0.004), (0.0280, 0.0140, 0.006), (0.0520, 0.0200, 0.005), (0.0780, 0.0290, 0.003), (0.0980, 0.0390, 0.001)), ((0.0160, 0.0200, 0.003), (0.0360, 0.0260, 0.004), (0.0600, 0.0330, 0.002), (0.0780, 0.0400, 0.000)))]
        for L, r in zip(bw, (0.0064, 0.0044)): G.horn(L, r, 0.0014, gd, n=10, ds=0.006, flat=0.8)
        for L, r in ((((0.0195, -0.0230, 0.006), (0.0330, -0.0330, 0.007), (0.0480, -0.0460, 0.007), (0.0560, -0.0560, 0.005)), 0.0034), (((0.0620, -0.0440, 0.008), (0.0820, -0.0400, 0.009), (0.1000, -0.0240, 0.009), (0.1080, -0.0020, 0.008)), 0.0036), (((0.0760, -0.0500, 0.008), (0.0980, -0.0440, 0.009), (0.1150, -0.0260, 0.009), (0.1220, -0.0060, 0.008)), 0.0030), (((0.0560, -0.0320, 0.008), (0.0720, -0.0280, 0.009), (0.0860, -0.0150, 0.009), (0.0920, 0.0000, 0.008)), 0.0030)): G.horn([F.at(s * x, y, o_ + dm(x, y)) for x, y, o_ in L], r, 0.0008, gd, n=8, ds=0.005)
        G.horn([F.at(s * x, y, o_ + 0.006) for x, y, o_ in ((0.0060, -0.0240, 0.018), (0.0130, -0.0285, 0.013), (0.0175, -0.0250, 0.010))], 0.0036, 0.0014, st, n=8, ds=0.004)
    # jaw: open mouth behind bars, tusks, beard plates
    mo = both([(0, -0.0600), (0.0240, -0.0590), (0.0380, -0.0640), (0.0360, -0.0820), (0.0200, -0.0890), (0, -0.0900)]); jw = both([(0, -0.0500), (0.0240, -0.0490), (0.0480, -0.0520), (0.0660, -0.0620), (0.1000, -0.0610), (0.1260, -0.0380), (0.1340, -0.0480), (0.1160, -0.0860), (0.0780, -0.1180), (0.0380, -0.1340), (0, -0.1380)]); jd = lambda x, y: 0.0130 * math.exp(-(x / 0.030) ** 2 - ((y + 0.112) / 0.016) ** 2) + 0.0040 * math.exp(-(x / 0.05) ** 2)
    for o in plate(G, jw, dk, th=0.0062, trim=gd, tw=0.0022, r=0.005, bev=0.0016, holes=[soften(mo, 0.004)], dome=jd, step=0.0068, tin=0.0005, dens=1.3): G.wrap(o, fs(0.0020)); o['sharp'] = 50; mark_sharp(o.data, 50)
    b3 = border(G, inset(soften(mo, 0.004), -0.0034), soften(mo, 0.004), 0.0022, gd, 0.0062, jd, 0.006); G.wrap(b3, fs(0.0020)); bb = G.board(inset(mo, -0.003), 0.0012, rub, bev=0, z=-0.004, step=0.0095, dome=jd); G.wrap(bb, fs(0.002))
    for x in (-0.0280, -0.0168, -0.0056, 0.0056, 0.0168, 0.0280): G.tube([F.at(x, y, 0.0035 + jd(x, y)) for y in (-0.0580, -0.0740, -0.0900)], 0.0024, st, seg=8)
    for s in (1, -1): G.horn([F.at(s * 0.0300, -0.0860, 0.0100 + jd(0.030, -0.086)), F.at(s * 0.0335, -0.0730, 0.0175), F.at(s * 0.0320, -0.0560, 0.0190)], 0.0050, 0.0008, gd, n=10, ds=0.004); [put('rg', None, frame(F.at(s * x, y, 0.0080 + jd(x, y)), F.nor(s * x, y)) @ Matrix.Scale(0.85, 4)) for x, y in ((0.1180, -0.0560), (0.0940, -0.0880), (0.0560, -0.1140))]
    for k, (w, y0, y1) in enumerate(((0.046, -0.128, -0.156), (0.034, -0.150, -0.178))): h = both([(0, y1 - 0.004), (w * 0.60, y1 + 0.003), (w, y0 - 0.012), (w * 0.94, y0), (0, y0)]); o = plate(G, h, st, th=0.0040, trim=gd, tw=0.0018, r=0.003, bev=0.0013, tin=0.0005, step=0.0095, dome=lambda x, y: 0.007 * max(0, 1 - abs(x) / 0.05)); G.wrap(o, fs(0.0015 - 0.0035 * k))
    throat(G, M)
    # ---- turned-back wings and the neck guard
    nk = lambda a, v, off=0.0: Vector((0.1280 * math.sin(a) * (1 + 2.6 * v), 0.0160 - v, -0.001 - 0.1430 * math.cos(a) * (1 + 2.2 * v))) + Vector((math.sin(a), 0.5, -math.cos(a))).normalized() * off; RN = 0.136
    cu = G.board(soften([(-RAD(92) * RN, -0.126), (RAD(92) * RN, -0.126), (RAD(92) * RN, 0.0), (-RAD(92) * RN, 0.0)], 0.014), 0.0050, M.cl, bev=0.002, step=0.0130, dens=0.6); G.wrap(cu, lambda v: nk(v.x / RN * (1 - 0.15 * ease_((-v.y - 0.06) / 0.07)), -v.y, v.z - 0.0075))
    for i, (v0, v1, am) in enumerate(((0.000, 0.036, 92), (0.030, 0.064, 92), (0.058, 0.092, 88), (0.086, 0.122, 80))):
        A0 = RAD(am) * RN; h = both([(0, -v1 - 0.0015), (A0 * 0.5, -v1 - 0.0010), (A0, -v1), (A0, -v0), (0, -v0)]); ob = plate(G, h, gf_ if i == 3 else st if i % 2 == 0 else dk, th=0.0044, trim=gd, tw=0.0022, r=0.003, bev=0.0013, tin=0.0005, step=0.0115); f = lambda v, v0=v0, v1=v1: nk(v.x / RN, -v.y, v.z + 0.0020 + 0.0070 * max(0, (-v.y - v0) / (v1 - v0))); G.wrap(ob, f)
        for a in range(-int(am) + 8, int(am), 19): put('rg', None, frame(nk(RAD(a), lerp(v0, v1, 0.52), 0.0020 + 0.0070 * 0.52 + 0.0040), (math.sin(RAD(a)), 0.5, -math.cos(RAD(a)))) @ Matrix.Scale(0.72, 4))
    for s in (1,):
        q = plate(G, soften([(-0.030, -0.034), (0.022, -0.040), (0.034, 0.000), (0.026, 0.034), (0.000, 0.042), (-0.026, 0.026)], 0.010), gf_, th=0.0052, trim=gd, tw=0.0026, r=0.002, bev=0.0016, tin=0.0006, step=0.010, dome=lambda x, y: -5.0 * x * x); A = frame((0.1500, 0.0000, 0.0180), (0.72, 0.16, 0.66)); ws = [G.horn([(-0.012, -0.018, 0.0062), (0.010, -0.014, 0.0060), (0.016, 0.006, 0.0056), (0.002, 0.016, 0.0066), (-0.008, 0.006, 0.0068), (0.000, -0.001, 0.0070)], 0.0026, 0.0011, gd, n=8, ds=0.004)]; [G.move(o, A) for o in q + ws]; [G.mir(o) for o in q + ws]
    return G


if __name__ == '__main__': main({k: v for k, v in globals().items() if k.startswith('hm_')})
