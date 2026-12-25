"""Close-combat weapons, written with the solids and the painter of the guns (tools/guns). One function per weapon; millimetres, tip towards -Z,
edge down (-Y), the middle of the grip at the origin, as src/melee-sets.js and the fitted hands expect them.
   python quick.py blades:knife out.jpg left q1      python export.py blades:knife knife.glb --size=1024"""
import math, numpy as np
from lib import *
from gun import Gun
from paint import Mark, M, PLAIN, UNDER
import sdf as D
from scipy.spatial import cKDTree

# materials the guns do not have
M['leather'] = dict(col=lin(78, 46, 31), ro=.55, wave=(.012, 2.4), tone=.16, wear=.5, dirt=.75, under='poly', scr=.5, micro=(0, .25, .8)); PLAIN.add('leather')
M['fibre'] = dict(col=lin(30, 28, 27), ro=.62, wave=(.004, 3), tone=.08, wear=.3, dirt=.5, under='poly', scr=.3, micro=(0, .5, .3)); PLAIN.add('fibre')
M['scale'] = dict(M['poly']); PLAIN.add('scale')      # moulded grips stay as they are when the blade is painted
STEEL = np.array([.80, .79, .77])      # honed steel. Half metal only (HONED): it has to answer to the light of an overcast sky too, or the edge is a black line in the shade
HONED = (.24, .50); STRUCK = dict(fill=(.46, .44, .40), keep=.8)      # roughness and metal of an edge · lettering keeps a pale bottom, so that it reads in the shade


def curve(*seg, n=40):
    """points along straight lines and quadratic bends: (z, y) | ('q', control, end)"""
    P = [seg[0]]
    for s in seg[1:]:
        if s[0] == 'q': a, c, b = P[-1], s[1], s[2]; P += [tuple((1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i] for i in (0, 1)) for t in np.linspace(0, 1, n + 1)[1:]]
        else: P.append(s)
    return P


def near(line, step=.1):
    """distance of points (z, y) from a line, for the painter"""
    Q = np.concatenate([np.linspace(a, b, max(2, int(math.dist(a, b) / step)), endpoint=False) for a, b in zip(line, line[1:])] + [np.array([line[-1]])]); T = cKDTree(Q)
    return lambda P: T.query(P[:, [2, 1]], workers=4)[0].astype('f4')


def ground(outline, edge, back, h, grind, band, lip, choil, plunge=5.0, swedge=None, rim=.05, taper=None, hollow=0.0):
    """a blade: `outline` filled to half thickness h, thinned towards the `edge` line over `grind` mm down to `lip`, honed over the last `band` mm to `rim`.
    choil: z where the grind begins (it runs in over `plunge` mm) · back: a point far behind the edge, on the spine side · swedge: (line, back, width, half thickness left)"""
    far = lambda L, b: path([*L, (L[-1][0], b), (L[0][0], b)], .02); E_ = far(edge, back); K = D._key('ground', outline.key, E_.key, (h, grind, band, lip, choil, plunge, rim, taper, hollow, str(swedge))); W_ = far(swedge[0], swedge[1]) if swedge else None
    def f(p):
        x, y, z = p; a = mx.abs(x); d = mx.maximum(0, -E_.d(z, y)); t = mx.clip((d - band) / (grind - band), 0, 1); q = lip + (h - lip) * (t - hollow * t * (1 - t)); q = mx.where(d < band, rim + (lip - rim) * d / band, q)
        k = smooth((choil + plunge * .5 - z) / plunge + .0); q = h + (q - h) * k; H_ = q if taper is None else mx.minimum(q, h * (1 - (1 - taper) * mx.clip((choil - z) / (choil - outline.lo[0]), 0, 1)))
        if W_ is not None: e = mx.maximum(0, -W_.d(z, y)); H_ = mx.minimum(H_, swedge[3] + (h - swedge[3]) * mx.clip(e / swedge[2], 0, 2))
        return mx.maximum(outline.d(z, y), (a - H_) * .96)
    return S(f, [-h, outline.lo[1], outline.lo[0]], [h, outline.hi[1], outline.hi[0]], K)


def oval(axis, st, er=.6):
    """round grip through sections (z, half width, half height, centre y): true ellipses, smooth in between"""
    from scipy.interpolate import PchipInterpolator
    import tape as TP
    T = np.array([q[0] for q in st], 'f8'); V = np.array([q[1:] for q in st], 'f8'); N = 257; tt = np.linspace(T[0], T[-1], N); C = PchipInterpolator(T, V, axis=0)(tt) if len(T) > 2 else np.stack([np.interp(tt, T, V[:, i]) for i in range(3)], 1)
    tab = [TP.Table(C[:, i]) for i in range(3)]; a0, a1 = float(T[0]), float(T[-1])
    def f(p):
        t = (p[2] - a0) / (a1 - a0) * (N - 1); a, b, cy = [TP.table(t, q) for q in tab]; u, v = p[0], p[1] - cy; k0, k1 = hyp(u / a, v / b), hyp(u / (a * a), v / (b * b)); d = k0 * (k0 - 1) / mx.maximum(k1, 1e-3); e = mx.abs(p[2] - (a0 + a1) / 2) - (a1 - a0) / 2
        return mx.minimum(mx.maximum(d, e), -er) + hyp(pos(er + d), pos(er + e))
    return S(f, [-float(C[:, 0].max()), float((C[:, 2] - C[:, 1]).min()), a0], [float(C[:, 0].max()), float((C[:, 2] + C[:, 1]).max()), a1], D._key('oval', D._r(st), er))


# ------------------------------------------------------------------------------------------------ 戦闘ナイフ
def knife():
    """fixed blade of the infantry: 17.5 cm clip point, parkerised, leather washers on a round tang, steel guard and cap"""
    g = Gun('m_knife'); A = g.add; tip = (-234.0, -1.2)
    top = curve((-55, 16), (-155, 16), ('q', (-194, 8.4), tip)); low = curve((-55, -13.2), (-172, -13.8), ('q', (-214, -13.0), tip)); clip = curve((-60, 38), (-157, 16), ('q', (-195, 7.2), tip))
    teeth = [(-75.5 - 5.5 * i, -14.6) for i in range(6)]      # scallops ground in from the left, as sharpening stones leave them
    bl = ground(path([*top, *low[::-1]], .05), low, 60, 2.4, 15.5, 2.9, .62, -72.0, 5.0, swedge=(clip, -60, 8.5, .55), taper=.78)
    f_ = lambda s: ext(slot(-81, 7.6, -146, 7.6, 3.3), 'x', s * 1.35, s * 6, .2); bl = bl.cut(f_(1), .9).cut(f_(-1), .9)      # fullers, both sides
    for z, y in teeth: bl = bl.cut(cyl('x', (y, z - 2.6), 3.0, -6, 6, .1).rot('y', 14, (0, y, z - 2.6)), .10)
    bl = bl.cut(cyl('x', (-14.6, -70.0), 2.3, -6, 6, .1), .3)      # the notch where the edge ends
    e, sw = near(low), near(clip); hone = lambda P: ss(3.0, 2.7, e(P)) * ss(-68, -71, P[:, 2]); grain = np.random.default_rng(4)
    def honed(P, N, c): return np.maximum(hone(P), .9 * ss(3.4, 2.9, np.min([np.hypot(P[:, 2] - z + 2.6, P[:, 1] - y) for z, y in teeth], 0)) * ss(.35, .75, np.abs(N[:, 1]) + np.abs(N[:, 2])) * (P[:, 1] < -9))
    def draw(P, N): return .55 * ss(.6, .9, np.abs(N[:, 0])) * ss(-90, -130, P[:, 2])      # rubbed by the sheath
    A('blade', bl, 'phos', col=lin(104, 102, 98), me=.40, ro=.33, own=True, h=.16, tol=.022, dens=1.5, wear=.6, chip=.75, scr=1.0, dirt=.35, grain=(4, 70, .35), scuff=draw, sang=.06, bevel=.25, smear=[(honed, STEEL, *HONED), (lambda P, N, c: .30 * ss(.1, .7, c['mi'] + .5 * c['lo']) * ss(.6, .9, np.abs(N[:, 0])), lin(78, 75, 70), .50, .45)],
      cuts=[('x-', (-104, 2), (-148, -5), .22, .9), ('x-', (-168, 9), (-197, 2), .18, .7), ('x+', (-96, -3), (-139, 1), .2, .8), ('x+', (-180, -4), (-205, -8), .16, .8)])
    # guard: a bar 5 mm thick at the tang, thinner and bent towards the point at its ends, slotted for the tang
    gd = ext(path([(-5.4, 28.6, 5.2), (5.4, 28.6, 5.2), (7.6, 17, 9), (12.2, 7, 8), (12.2, -7, 8), (7.6, -17, 9), (5.4, -28.6, 5.2), (-5.4, -28.6, 5.2), (-7.6, -17, 9), (-12.2, -7, 8), (-12.2, 7, 8), (-7.6, 17, 9)], .5), 'z', -59.4, -54.6, 1.3).warp(lambda x, y, z: (x, y, z + 4.2 * mx.maximum(0, (mx.abs(y) - 9) / 19.6) ** 2), 'bend', [-12.2, -28.6, -64.5], [12.2, 28.6, -54.4])
    gd = gd.cut(box(-2.75, 2.75, -13.7, 16.5, -62, -57.4, .5), .35)
    A('guard', gd, 'phos', col=lin(44, 43, 41), ro=.40, own=True, chip=1.1, wear=.6, h=.25)
    # grip: washers pressed on the tang, five turned grooves with a black fibre ring at the bottom of each
    body = [(-53.2, 11.7, 14.5, 0), (-44, 12.6, 15.7, 0), (-20, 13.6, 16.9, 0), (6, 14.1, 17.5, 0), (28, 13.7, 16.9, 0), (43, 12.6, 15.5, 0), (49.4, 11.9, 14.7, 0)]; lt = oval('z', body, .5); cutz = [-39.5, -20.5, -1.5, 17.5, 35.0]; slim = oval('z', [(z, a - 1.55, b - 1.55, c) for z, a, b, c in body], .3)
    big = oval('z', [(z, a + 3, b + 3, c) for z, a, b, c in body], .1); rings = U(*[big & (half('z', z - 1.45, 1) & half('z', z + 1.45, -1)) for z in cutz])
    lt = lt.cut(rings.cut(slim, .05), .55)
    seams = np.cumsum(np.random.default_rng(11).uniform(2.1, 3.3, 60)) - 56; tone = np.random.default_rng(12).normal(0, 1, 61); s2 = [float(v) for v in seams if v < 50]
    fine = lt.bump(lambda x, y, z: -.16 * U1(z, s2), 'washers11')      # the joints between the washers
    def washer(P, N, c): return np.clip(.34 + .24 * tone[np.searchsorted(seams, P[:, 2])] + .15 * c['mi'], 0, .8)
    def joint(P, N, c): return .75 * ss(.26, .06, np.abs(P[:, 2][:, None] - seams[None]).min(1))
    A('washers', lt, 'leather', sides=40, tol=.13, fine=fine, h=.3, dens=1.2, smear=[(washer, lin(47, 28, 20), .50, 0), (joint, lin(24, 15, 11), .8, 0), (lambda P, N, c: .55 * ss(-.1, .6, c['lo'] + .4 * c['mi']) * ss(44, 20, np.abs(P[:, 2])), lin(38, 25, 19), .40, 0), (lambda P, N, c: .5 * ss(.45, .9, c['e']) , lin(112, 74, 50), .62, 0)], hand=lambda P, N: .8 * ss(34, 10, np.abs(P[:, 2] - 2)))
    A('rings', slim.grow(.18), 'fibre', sides=40, h=.3, lod=False)
    for z0, z1, a, b in ((-54.7, -53.1, 12.0, 14.9), (49.3, 51.2, 12.1, 15.0)): A(f'spacer{z0}', oval('z', [(z0, a, b, 0), (z1, a, b, 0)], .35), 'fibre', sides=40, h=.22)
    # cap: turned steel, held by a pin through the tang; the end of the tang shows, peened over
    cp = oval('z', [(51.0, 12.8, 15.6, 0), (52.6, 13.9, 16.8, 0), (57, 14.1, 17.0, 0), (61.6, 13.8, 16.7, 0), (64.4, 12.4, 15.2, 0)], 1.4).cut(box(-3.9, 3.9, -5.5, 5.5, 63.4, 70, .8), .3)
    A('cap', cp, 'phos', sides=72, col=lin(44, 43, 41), ro=.40, own=True, chip=1.2, wear=.7, h=.25, cuts=[('z+', (-7, 6), (3, 9), .3, .8), ('z+', (2, -10), (9, -4), .25, .7)])
    A('tang end', ext(rect(-3.3, -4.9, 3.3, 4.9, 1.6), 'z', 58, 65.2, .7), 'steel', chip=.8, h=.2); A('cap pin', pin('x', (0, 57.0), 1.9, -14.25, 14.25), 'steel', h=.18)
    # lettering, struck into the ricasso
    g.marks.append(Mark('blade', (-2.4, 1.8, -64.6), (0, 1, 0), (0, 0, -1), size=(26, 9), items=[('t', '灰沢造兵廠', 0, 1.7, 2.9, 'jp'), ('t', 'HK-7  0417', 0, -2.1, 2.2, 'din')], depth=.2, **STRUCK))
    u = g.use; u('touch', (0, 28, -60), (0, 20, -58), r=9, only='guard'); u('touch', (0, -28, -60), (0, -22, -58), r=9, only='guard'); u('touch', (0, 14, 62), r=11, only='cap'); u('touch', (0, 16, -62), (0, 16, -150), r=5, k=.8, only='blade'); u('touch', (0, 9, -190), tuple([0, tip[1], tip[0]]), r=8, only='blade'); u('dust', (0, 0, -54), r=18, k=.5); u('oil', (0, 6, -80), (0, 6, -146), r=6, k=.6, only='blade')
    g.at = {'tip': (0, tip[1], tip[0])}
    return g


def U1(z, s):
    """1 at the joints s, 0 a quarter of a millimetre away (symbols)"""
    d = mx.abs(z - s[0])
    for v in s[1:]: d = mx.minimum(d, mx.abs(z - v))
    return mx.clip(1 - d / .28, 0, 1)


# ------------------------------------------------------------------------------------------------ 戦斧
def hawk():
    """breaching tomahawk: one forged piece from the bit to the butt, light cut out behind the edge, a back spike, moulded scales bolted through"""
    g = Gun('m_tomahawk'); A = g.add
    bit = curve((-234, -109), ('q', (-295, -124.5), (-349, -100)))      # as the old one: the blows are timed on it
    toe, heel = bit[-1], bit[0]
    head = path([*bit, (-342, -90, 5), ('x',)][:-1] + [*curve((-336, -84), ('q', (-315, -56), (-311, -12)))[1:], (-309.5, 17, 2), (-296, 24, 6)] + [*curve((-291, 40), ('q', (-286, 66), (-265, 88)))[0:], *curve((-266.5, 84), ('q', (-268, 58), (-262, 36)))[0:], (-256, 19, 6), (-254, -10, 6)] + curve((-256, -26), ('q', (-262, -72), (-243, -100)))[1:], .25)
    pr = lambda y: .0 + 5.4 * smooth((y + 74) / 62)      # drawn out from the eye to the bit
    far = path([*bit, (-420, -60), (-420, 200), (-160, 200), (-160, -90)], .02)
    def f(p):
        x, y, z = p; d = mx.maximum(0, -far.d(z, y)); t = mx.clip(d / 78, 0, 1); q = 1.15 + 3.95 * smooth(t * 1.05); q = mx.where(d < 11, .10 + (1.62) * d / 11 + 0 * d, mx.maximum(q, 1.72)); q = mx.where(d < 4.0, .05 + .62 * d / 4.0 + .02, q)
        up = mx.maximum(0, y - 18); q = mx.minimum(q, 5.1 * mx.maximum(.03, 1 - (up / 71.5) ** 2 * .45 - up / 71.5 * .55)); return mx.maximum(head.d(z, y), (mx.abs(x) - q) * .97)
    hd = S(f, [-5.2, head.lo[1], head.lo[0]], [5.2, head.hi[1], head.hi[0]], D._key('hawkhead7', head.key))
    ridge = near([(-279, 20), (-277, 60), (-266, 88)])
    win = path(curve((-273, -31), ('q', (-270.5, -55), (-283, -74)))+curve((-283, -74), ('q', (-298, -57), (-297.5, -31)))[1:], 3.5)
    hd = hd.cham(ext(win, 'x', -20, 20, .1), .9)
    eye = exc(path([(-311, 15, 3), (-303, 20, 4), (-259, 20, 4), (-253, 15, 3), (-253, -11, 3), (-259, -17, 5), (-303, -17, 5), (-311, -11, 3)]), 'x', -8.6, 8.6, 2.6, .5); hd = hd.fuse(eye, 3.2)      # the eye: a thick block the rest is drawn out of
    sk = lambda s: ext(path([(-302, 11.5, 2.5), (-262, 11.5, 2.5), (-262, -9, 2.5), (-302, -9, 2.5)]), 'x', s * 7.7, s * 12, .1); hd = hd.cut(sk(1), .4).cut(sk(-1), .4)
    # light laid into the steel: round the window and down the spike
    wl = path(curve((-277, -31), ('q', (-275, -52), (-283.3, -65)))+curve((-283.3, -65), ('q', (-293.4, -53), (-293.6, -31)))[1:], 3); rim = lambda a, b: S(lambda p: mx.maximum(wl.d(p[2], p[1]) - b, a - wl.d(p[2], p[1])), [-20, -90, -310], [20, -20, -262], D._key('rim', wl.key, a, b))
    ln = lambda w: path([(-281 - w, 33), (-281 + w, 33), (-277.5 + w * .9, 56), (-270.8 + w * .3, 75), (-271.4 - w * .3, 75), (-279 - w * .9, 56)], .3); ch = rim(7.2, 8.6) & half('y', -36, -1); sp = ext(ln(.95), 'x', -9, 9, .05); base = hd
    inl = (rim(7.35, 8.45) & half('y', -36.2, -1) | ext(ln(.8), 'x', -9, 9, .05)) & base.grow(-.35) & (base.grow(-1.6)).__class__(lambda p, q=base.grow(-1.6): -q.f(p), base.lo, base.hi, D._key('neg', base.key)); hd = hd.cut((ch | sp) & S(lambda p, q=base.grow(-1.0): -q.f(p), base.lo, base.hi, D._key('skin', base.key)), .12)
    inl = inl & S(lambda p, q=base.grow(-1.4): -q.f(p), base.lo, base.hi, D._key('skin2', base.key)); A('light', inl, 'lamp', h=.2, tol=.06)
    tang = path([(-262, 12.5), (-256, -12.5), (-150, -11.5), *curve((-150, -11.5), ('q', (-50, -15), (20, -14)))[1:], *curve((20, -14), ('q', (48, -15), (66, -24)))[1:], (73, -18, 3), *curve((73, -18), ('q', (70, 10), (56, 14)))[1:], *curve((56, 14), ('q', (-30, 17), (-120, 13.5)))[1:]], 1.0)
    tg = exc(tang, 'x', -3.4, 3.4, .7, .3); hole = cyl('x', (-9.5, 63.5), 3.6, -9, 9, .1); tg = tg.cham(hole, .7)
    for i in range(0): tg = tg.cham(ext(slot(-160 - i * 21, 0, -171 - i * 21, 0, 3.6), 'x', -9, 9, .1), .7)      # lightened neck
    lan = exc(path([(-262, 8.2, 2), (-262, -8.2, 2), (-196, -6.6, 5), (-187, 0, 3), (-196, 6.6, 5)]), 'x', -5.6, 5.6, .9, .3); tg = tg.fuse(lan, .8)      # straps that carry the eye down the neck
    fo = hd.fuse(tg.both(box(-9, 9, -30, 30, -263, 80, .1), .1), 3.0)
    e = near(bit)
    hone = lambda P, N, c: ss(4.2, 3.8, e(P)) * (P[:, 1] < -60); grind = lambda P, N, c: .85 * ss(11.6, 11.0, e(P) + .25 * c['fi']) * (P[:, 1] < -60)
    A('forging', fo, 'phos', col=lin(96, 96, 95), me=.38, ro=.35, own=True, h=.3, tol=.075, dens=1.4, wear=.6, chip=.9, scr=1.0, dirt=.4, bevel=.5, smear=[(grind, np.array([.52, .51, .49]), .32, .62), (hone, STEEL, *HONED), (lambda P, N, c: .4 * ss(.15, .8, c['mi'] + .6 * c['lo']) * (P[:, 1] > -92), lin(76, 70, 62), .54, .35), (lambda P, N, c: .75 * ss(14, 2, np.hypot(P[:, 2] + 266, P[:, 1] - 86)), np.array([.32, .315, .30]), .30, .9)],
      cuts=[('x-', (-318, -76), (-262, -84), .28, .9), ('x-', (-300, -90), (-258, -97), .2, .8), ('x+', (-322, -70), (-280, -90), .26, .9), ('x-', (-306, 2), (-270, 14), .22, .7), ('x+', (-240, 6), (-200, -5), .2, .7)])
    for z in (-240, -206): A(f'rivet{z}', lathe([(-7.0, 3.6, 1.6), (7.0, 3.6, 1.6)], 'x', (0, z)), 'steel', h=.2, chip=1)
    # scales: moulded, with a palm swell, cross grooves for the fingers and checkering between them
    side = path([(-129.5, 12.4, 4), (-129.5, -10.4, 4), *curve((-124, -10.8), ('q', (-50, -14.2), (20, -13.2)))[1:], *curve((20, -13.2), ('q', (44, -14.0), (60, -20.6)))[1:], (65, -14, 6), (62.5, 8, 8), *curve((52, 13.2), ('q', (-30, 16.2), (-122, 12.9)))[1:]], .8)
    prof = loft('z', [(-131, 0, 0, 9.4, 20, 7), (-110, 0, 0, 11.0, 21, 8), (-70, 0, 0, 11.6, 22, 8), (-25, 0, 0, 12.9, 22, 9), (15, 0, 0, 12.3, 22, 9), (45, 0, -3, 12.6, 24, 9), (67, 0, -6, 11.0, 26, 8)], er=.3)
    sc = prof.both(ext(side, 'x', -14, 14, 3.6), 2.2).cut(box(-3.55, 3.55, -40, 40, -140, 80, .1), .15)
    for i in range(5):
        z = -58 + i * 19.0; sc = sc.cut(cyl('x', (-18.6 - (.6 if i > 2 else 0), z), 6.6, -20, 20, .2), 1.6)      # finger grooves
    pan = path([(-104, 7.5, 3), (-104, -6.0, 3), (28, -7.4, 3), (28, 8.8, 3)]); bolt = [(-116, .6), (-86, .6), (46, -2.4)]
    scf = checker(sc, 'zy', lambda x, y, z: inside(pan)(x, y, z) * mx.clip(hyp(z + 86, y - .6) - 6.8, 0, 1), 'hawk', 2.3, .55, .75)
    A('scales', sc, 'scale', fine=scf, col=lin(52, 54, 45), ro=.70, own=True, h=.3, tol=.05, dens=1.1, hand=lambda P, N: .7 * ss(60, 10, np.abs(P[:, 2] - 0)), chip=.6)
    for z, y in bolt:
        for s in (1, -1): A(f'bolt{z}{s}', hexs('x', (y, z), 4.3, s * 9.0, s * (12.1 if z == -116 else 12.6)), 'phosd', h=.18, chip=.8)
    # cord whipped round the neck, its end tucked under
    r = 1.15; n = 17; wr = U(*[ext(rect(-5.3, -13.6, 5.3, 13.9, 4.4), 'z', -177 + i * 2 * r * 1.02, -177 + (i * 1.02 + 1) * 2 * r, r * .98) for i in range(n)])
    cordf = wr.bump(lambda x, y, z: -.20 * mx.maximum(0, mx.cos((z * 2.2 + (y + x) * 2.6) * 1.0)), 'cordlay')
    A('whipping', wr, 'cord', fine=cordf, h=.25, dens=1.1); A('cord tail', wire([(5.6, 7, -141), (6.1, 1, -152), (5.9, -5, -163), (5.6, -8, -171)], 1.1), 'cord', h=.2, lod=False)
    g.marks.append(Mark('forging', (-7.7, 1.2, -282), (0, 0, 1), (0, 1, 0), size=(38, 16), items=[('t', '灰沢造兵廠', 0, 2.9, 4.0, 'jp'), ('t', 'TB-3  破', 0, -3.0, 3.8, 'jp')], depth=.25, **STRUCK))
    u = g.use; u('touch', (0, -104, -340), (0, -112, -240), r=9, only='forging'); u('touch', (0, 88, -265), r=26, only='forging'); u('touch', (0, 18, -306), (0, 18, -258), r=9, only='forging'); u('touch', (0, -20, 70), r=14, only='forging'); u('hand', (0, 0, -50), (0, 0, 40), r=22, only='scales'); u('dust', (0, -10, -285), r=20, k=.6); u('dust', (0, 0, -185), r=20, k=.4)
    g.at = {'tip': (0, -96.0, -320.0)}
    return g


M['cord'] = dict(col=lin(74, 70, 52), ro=.86, wave=(.02, 1.2), tone=.12, wear=.2, dirt=.8, under='poly', scr=.1, micro=(0, 0, 1)); PLAIN.add('cord')
