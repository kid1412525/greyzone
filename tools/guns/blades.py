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
STEEL = np.array([.62, .615, .60])      # honed steel. Half metal only (HONED): it has to answer to the light of an overcast sky too, or the edge is a black line in the shade
HONED = (.19, .52); KEEN = (.15, .80); STRUCK = dict(fill=(.46, .44, .40), keep=.8); ETCHED = dict(fill=(.03, .03, .03), keep=.95)      # roughness and metal of an edge · lettering keeps a pale bottom, so that it reads in the shade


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


def ground(outline, edge, back, h, grind, band, lip, choil, plunge=5.0, swedge=None, rim=.05, taper=None, hollow=0.0, ease=0.0):
    """a blade: `outline` filled to half thickness h, thinned towards the `edge` line over `grind` mm down to `lip`, honed over the last `band` mm to `rim`.
    choil: z where the grind begins (it runs in over `plunge` mm) · back: a point far behind the edge, on the spine side · swedge: (line, back, width, half thickness left)"""
    far = lambda L, b: path([*L, (L[-1][0], b), (L[0][0], b)], .02); E_ = far(edge, back); K = D._key('ground2', outline.key, E_.key, (h, grind, band, lip, choil, plunge, rim, taper, hollow, str(swedge)) + ((ease,) if ease else ())); W_ = far([(swedge[0][0][0] + 400, swedge[0][0][1]), *swedge[0]], swedge[1]) if swedge else None      # it only touches the back where the line crosses it
    def f(p):
        x, y, z = p; a = mx.abs(x); d = mx.maximum(0, -E_.d(z, y)); t = mx.clip((d - band) / (grind - band), 0, 1); q = lip + (h - lip) * (t - hollow * t * (1 - t)); q = mx.where(d < band, rim + (lip - rim) * d / band, q)
        k = smooth((choil + plunge * .5 - z) / plunge + .0); q = h + (q - h) * k; H_ = q if taper is None else mx.minimum(q, h * (1 - (1 - taper) * mx.clip((choil - z) / (choil - outline.lo[0]), 0, 1)))
        if W_ is not None: e = mx.maximum(0, -W_.d(z, y)); H_ = mx.minimum(H_, swedge[3] + (h - swedge[3]) * mx.clip(e / swedge[2], 0, 2))
        o = outline.d(z, y); s = mx.maximum(o, (a - H_) * .96); return s if not ease else mx.maximum(s, (o + a - H_ + ease - 3 * (1 - smooth((d - grind) / 3))) * .707)      # ease: the arris along the back taken off, never the edge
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
    A('blade', bl, 'phos', col=lin(140, 141, 143), me=.90, ro=.42, own=True, h=.16, tol=.022, dens=1.5, wear=1.0, chip=1.6, scr=.45, dirt=.5, **QUIET, grain=(4, 70, .30), scuff=draw, sang=.06, bevel=.25, smear=[*LIFE2(140, 141, 143, .42), (lambda P, N, c: np.clip(.90 + .10 * c['mi'] + .08 * c['fi'], 0, 1) * ss(15.4, 14.8, e(P)) * ss(-72, -77, P[:, 2]), lin(206, 207, 208), .30, .94), oiled(-68, 6), (lambda P, N, c: .60 * ss(2.4, .6, np.abs(np.abs(P[:, 1] - 7.6) - 3.2)) * ss(-78, -84, P[:, 2]) * ss(-152, -146, P[:, 2]) * ss(-.5, .4, c['mi']), lin(43, 39, 35), .56, .35), (honed, STEEL, *KEEN)],
      cuts=[('x-', (-104, 2), (-148, -5), .22, .9), ('x-', (-168, 9), (-197, 2), .18, .7), ('x+', (-96, -3), (-139, 1), .2, .8), ('x+', (-180, -4), (-205, -8), .16, .8), *carried(21, 8, -205, -80, -9, 13, odd=True), *worn(23, -206, -82, -10, 13)])
    # guard: a bar 5 mm thick at the tang, thinner and bent towards the point at its ends, slotted for the tang
    gd = ext(path([(-5.4, 28.6, 5.2), (5.4, 28.6, 5.2), (7.6, 17, 9), (12.2, 7, 8), (12.2, -7, 8), (7.6, -17, 9), (5.4, -28.6, 5.2), (-5.4, -28.6, 5.2), (-7.6, -17, 9), (-12.2, -7, 8), (-12.2, 7, 8), (-7.6, 17, 9)], .5), 'z', -59.4, -54.6, 1.3).warp(lambda x, y, z: (x, y, z + 4.2 * mx.maximum(0, (mx.abs(y) - 9) / 19.6) ** 2), 'bend', [-12.2, -28.6, -64.5], [12.2, 28.6, -54.4])
    gd = gd.cut(box(-2.75, 2.75, -13.7, 16.5, -62, -57.4, .5), .35)
    A('guard', gd, 'phos', col=lin(44, 43, 41), ro=.40, own=True, chip=1.1, wear=.6, h=.25)
    # grip: washers pressed on the tang, five turned grooves with a black fibre ring at the bottom of each
    body = [(-53.2, 11.7, 14.5, 0), (-44, 12.6, 15.7, 0), (-20, 13.6, 16.9, 0), (6, 14.1, 17.5, 0), (28, 13.7, 16.9, 0), (43, 12.6, 15.5, 0), (49.4, 11.9, 14.7, 0)]; lt = oval('z', body, .5); cutz = [-39.5, -20.5, -1.5, 17.5, 35.0]; slim = oval('z', [(z, a - 1.55, b - 1.55, c) for z, a, b, c in body], .3)
    big = oval('z', [(z, a + 3, b + 3, c) for z, a, b, c in body], .1); rings = U(*[big & (half('z', z - 1.45, 1) & half('z', z + 1.45, -1)) for z in cutz])
    lt = lt.cut(rings.cut(slim, .05), .55)
    seams = np.cumsum(np.random.default_rng(11).uniform(2.9, 4.9, 44)) - 56; tone = np.random.default_rng(12).normal(0, 1, 61); s2 = [float(v) for v in seams if v < 50]
    fine = lt.bump(lambda x, y, z: -.24 * U1(z, s2), 'washers12')      # the joints between the washers
    tn = lambda P: tone[np.searchsorted(seams, P[:, 2])]      # every washer is cut from another hide
    def washer(P, N, c): return np.clip(.55 * tn(P) + .20 * c['mi'], 0, .85)
    def pale(P, N, c): return np.clip(-.55 * tn(P) + .20 * c['mi'], 0, .85)
    def joint(P, N, c): return .85 * ss(.42, .08, np.abs(P[:, 2][:, None] - seams[None]).min(1))
    A('washers', lt, 'leather', own=True, col=lin(47, 36, 29), ro=.70, sides=40, tol=.13, fine=fine, h=.3, dens=1.2, smear=[(washer, lin(30, 24, 20), .62, 0), (pale, lin(56, 46, 39), .78, 0), (joint, lin(12, 10, 9), .90, 0), (lambda P, N, c: .50 * ss(-.2, .6, c['lo'] + .4 * c['mi']) * ss(44, 18, np.abs(P[:, 2])), lin(26, 20, 16), .42, 0), (lambda P, N, c: .75 * ss(4.6, 1.2, np.abs(P[:, 2][:, None] - np.array(cutz)[None]).min(1)) * ss(-.7, .3, c['mi']), lin(17, 14, 12), .80, 0), (lambda P, N, c: (.40 + .22 * np.clip(tn(P), -1, 1)) * ss(.45, .95, c['e'] + .35 * c['mi']), lin(76, 62, 52), .68, 0)], hand=lambda P, N: .8 * ss(34, 10, np.abs(P[:, 2] - 2)))
    A('rings', slim.grow(.18), 'fibre', sides=40, h=.3, lod=False)
    for z0, z1, a, b in ((-54.7, -53.1, 12.0, 14.9), (49.3, 51.2, 12.1, 15.0)): A(f'spacer{z0}', oval('z', [(z0, a, b, 0), (z1, a, b, 0)], .35), 'fibre', sides=40, h=.22)
    # cap: turned steel, held by a pin through the tang; the end of the tang shows, peened over
    cp = oval('z', [(51.0, 12.8, 15.6, 0), (52.6, 13.9, 16.8, 0), (57, 14.1, 17.0, 0), (61.6, 13.8, 16.7, 0), (64.4, 12.4, 15.2, 0)], 1.4).cut(box(-3.9, 3.9, -5.5, 5.5, 63.4, 70, .8), .3)
    A('cap', cp, 'phos', sides=72, col=lin(44, 43, 41), ro=.40, own=True, chip=1.2, wear=.7, h=.25, cuts=[('z+', (-7, 6), (3, 9), .3, .8), ('z+', (2, -10), (9, -4), .25, .7)])
    A('tang end', ext(rect(-3.3, -4.9, 3.3, 4.9, 1.6), 'z', 58, 65.2, .7), 'steel', chip=.8, h=.2); A('cap pin', pin('x', (0, 57.0), 1.9, -14.25, 14.25), 'steel', h=.18)
    # lettering, struck into the ricasso
    g.marks.append(Mark('blade', (-2.4, 1.8, -64.6), (0, 1, 0), (0, 0, -1), size=(26, 9), items=[('t', '灰沢造兵廠', 0, 1.7, 2.9, 'jp'), ('t', 'HK-7  0417', 0, -2.1, 2.2, 'din')], depth=.2, **STRUCK))
    g.marks.append(Mark('blade', (2.4, 1.8, -64.6), (0, 1, 0), (0, 0, 1), size=(26, 9), items=[('t', '7', 0, 1.6, 4.0, 'din'), ('t', '灰沢', 0, -2.2, 2.6, 'jp')], depth=.2, **STRUCK))      # the side seen in the hand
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
    hone = lambda P, N, c: ss(4.2, 3.8, e(P) * (1 + .24 * c['mi'] + .10 * c['fi'])) * (P[:, 1] < -60); grind = lambda P, N, c: .85 * ss(11.6, 11.0, e(P) + .25 * c['fi']) * (P[:, 1] < -60)
    A('forging', fo, 'phos', col=lin(68, 68, 68), me=.38, ro=.42, own=True, h=.3, tol=.075, dens=1.4, wear=.6, chip=.9, scr=1.0, dirt=.4, bevel=.5, smear=[(grind, np.array([.34, .335, .32]), .30, .62), (hone, STEEL, *HONED), (lambda P, N, c: .4 * ss(.15, .8, c['mi'] + .6 * c['lo']) * (P[:, 1] > -92), lin(76, 70, 62), .54, .35), (lambda P, N, c: .75 * ss(14, 2, np.hypot(P[:, 2] + 266, P[:, 1] - 86)), np.array([.32, .315, .30]), .30, .9)],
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


# ------------------------------------------------------------------------------------------------ shared by the ones below
import field as FD
from nframe import wood_grain
M['wood'] = dict(col=lin(112, 62, 38), ro=.40, wave=(.006, 5), tone=.08, wear=.2, dirt=.5, under='poly', scr=.35, micro=(0, .12, .1)); PLAIN.add('wood')
M['fit'] = dict(M['phos']); PLAIN.add('fit')      # iron fittings: a skin colours the blade, not these
def life(r, g, b, k=1.0):      # a flat of steel is never one sheet of the same shine: dull where hands and wet have been, brighter where the sheath rubs it
    a = np.array(lin(r, g, b)); flat = lambda N: ss(.5, .85, np.abs(N[:, 0]))
    return [(lambda P, N, c: .62 * k * ss(-.05, .75, c['lo'] + .55 * c['mi']) * flat(N), a * .74, .50, .42), (lambda P, N, c: .55 * k * ss(.05, .8, -c['lo'] + .5 * c['fi']) * flat(N), a * 1.22, .31, .52), (lambda P, N, c: .40 * k * ss(.55, .95, np.sin(P[:, 1] * 9.0 + .35 * P[:, 2] + 2.4 * c['mi']) * .5 + .5 + .3 * c['fi']) * flat(N), a * 1.30, .36, .50)]
LIFE2 = lambda r_, g_, b_, ro=.46: [(lambda P, N, c: .60 * ss(-.4, 1.1, c['lo'] + .25 * c['mi']) * ss(.5, .85, np.abs(N[:, 0])), np.array(lin(r_, g_, b_)) * .86, ro + .05, .88), (lambda P, N, c: .50 * ss(-.3, 1.1, -c['lo'] + .2 * c['mi']) * ss(.5, .85, np.abs(N[:, 0])), np.array(lin(r_, g_, b_)) * 1.10, ro - .04, .90)]      # the same for real steel
def grime(z, w=7.0): return (lambda P, N, c: .60 * ss(z - w, z, P[:, 2]) * ss(-.5, .5, c['mi'] + .4 * c['fi']), lin(30, 24, 19), .70, .10)      # what gathers where the blade goes into the guard
def carried(seed, n, z0, z1, y0, y1, tilt=.10, odd=False):
    """fine scratches from the sheath, all about the same way (odd: no two alike in length and depth)"""
    q = np.random.default_rng(seed); o = []
    for i in range(n): l = q.uniform(7, 44) * q.uniform(.5, 1) if odd else q.uniform(9, 38); z = q.uniform(z0 + l, z1); y = q.uniform(y0, y1); d = q.normal(tilt, .05) * l; o.append(('x-' if i % 2 else 'x+', (z, y), (z - l, y + d), float(q.uniform(*((.06, .17) if odd else (.08, .15)))), float(q.uniform(*((.3, .75) if odd else (.35, .6))))))
    return o


def worn(seed, z0, z1, y0, y1, tilt=.0):
    """eight or so scratches a face that one still reads at arm's length: one to three centimetres, no two alike"""
    q = np.random.default_rng(seed); o = []
    for i in range(17): l = q.uniform(10, 31); z = q.uniform(z0 + l, z1); y = q.uniform(y0, y1); o.append(('x-' if i % 2 else 'x+', (z, y), (z - l, y + q.normal(tilt, .16) * l), float(q.uniform(.17, .34)), float(q.uniform(.55, .95))))
    return o
def oiled(z, w=5.0, k=.78): return (lambda P, N, c: k * ss(z - w - 3, z - w + 2, P[:, 2] - 3.2 * c['mi'] - 1.6 * c['fi']) * ss(-.9, .1, c['mi'] + .5 * c['fi']), lin(43, 39, 35), .58, .30)      # old oil in the corner under the guard
QUIET = dict(micro=(.12, 0, 0))      # no even grain over the whole face


BRASS_ = dict(own=True, col=np.array([.56, .37, .15]), ro=.27, me=.80, wear=.4, chip=0, scr=.8, dirt=.6, smear=[(lambda P, N, c: .60 * ss(-.35, .75, c['mi'] + .8 * c['lo'] - .5 * c['e']), lin(92, 66, 38), .46, .55), (lambda P, N, c: .30 * ss(.3, .9, c['fi']), lin(66, 50, 32), .55, .4)])      # handled brass: brown where nobody rubs it


def grained(light, dark, pore, k=(.7, .55, .6)):
    """smears that turn a plain piece into wood (figure, growth lines, pores)"""
    g_ = lambda i: (lambda P, N, c: k[i] * wood_grain(P[:, [0, 2, 1]] * np.array([1, .55, 1.5], 'f4'))[i]); return [(g_(0), light, .38, 0.0), (g_(1), dark, .40, 0.0), (g_(2), pore, .50, 0.0)]


def sup(hx, hy, e=2.6, n=132, cy=0.0):
    """rounded oval (e: 2 = ellipse … 4 = boxy) as an outline"""
    q = [(2 * math.pi * (i + .5) / n) for i in range(n)]; f = lambda v: math.copysign(abs(v) ** (2 / e), v); return path([(hx * f(math.cos(a)), cy + hy * f(math.sin(a))) for a in q], .02)


def forge(x, y, z, k=1.0):
    """the shallow, overlapping flats a hammer leaves (symbols): 0 … 1"""
    a = mx.cos(z * .47 * k + 1.9 * mx.sin(y * .23 * k + .6) + .8 * mx.sin(z * .13 * k)); b = mx.cos(y * .58 * k + z * .17 * k + 1.5 * mx.sin(z * .29 * k)); c = mx.cos(z * .83 * k - y * .39 * k + 1.1 * mx.sin(y * .5 * k)); return .5 + .22 * a + .18 * b + .10 * c


def ribbon(line, w):
    """outline of a line [(z, y)…] that swells to w in the middle and runs out at both ends"""
    n = len(line); a, b = [], []
    for i, (z, y) in enumerate(line):
        p, q = line[max(0, i - 1)], line[min(n - 1, i + 1)]; l = math.hypot(q[0] - p[0], q[1] - p[1]); h = w / 2 * (.30 + .70 * math.sin(math.pi * i / (n - 1))); u, v = -(q[1] - p[1]) / l * h, (q[0] - p[0]) / l * h; a.append((z + u, y + v)); b.append((z - u, y - v))
    return path(a + b[::-1], .05)


def inlay(s, outline, deep=.45, low=.14, keep=1.1):
    """light let into both faces of a thin piece: the piece with its channel, and what lies in it"""
    q = ext(outline, 'x', -30, 30, .05); hole = q & S(lambda p, i=s.grow(-deep): -i.f(p), s.lo, s.hi, D._key('chan', s.key, deep)); g_ = S(lambda p: outline.d(p[2], p[1]) + .06, [-30, outline.lo[1], outline.lo[0]], [30, outline.hi[1], outline.hi[0]], D._key('in06', outline.key))
    return s.cut(hole, .08), g_ & s.grow(-low) & S(lambda p, i=s.grow(-keep): -i.f(p), s.lo, s.hi, D._key('floor', s.key, keep))


def damask(P, seed, pitch=.95):
    """layers of two steels, folded and twisted; ground open like a hill cut in steps: 0 … 1"""
    t = P[:, 1] * .42 + np.abs(P[:, 0]) * 1.9 + 2.1 * FD.fbm(P, (60, 9, 24), 3, .5, seed) + .55 * FD.fbm(P, (60, 3.2, 8), 2, .5, seed + 1); return ss(-.35, .35, np.sin(2 * math.pi * t / pitch))


# ------------------------------------------------------------------------------------------------ 荒鷲
def bowie():
    """22 cm bowie, forged of folded steel: sharpened clip, brass let into the back, an S of cast brass, a full tang between rosewood"""
    g = Gun('m_bowie'); A = g.add; tip = (-286.0, 4.0); ZC = -80.0
    top = curve((-60, 20.5), (-195, 20.5), ('q', (-236, 6.2), tip)); low = curve((-80, -19.6), (-178, -24.0), ('q', (-250, -27.5), tip)); clip = curve((-120, 44), (-197, 20.5), ('q', (-237, 5.4), tip))
    out = path([*top, *low[::-1], (-77.5, -17.6), (-60, -17.6)], .05); bl = ground(out, [(-60, -17.8), *low], 70, 3.2, 21.0, 2.9, .62, ZC, 6.5, swedge=(clip, -70, 10.5, .55), taper=.72)
    f_ = lambda s: ext(slot(-94, 11.4, -186, 11.4, 3.5), 'x', s * 1.5, s * 7, .3); bl = bl.cut(f_(1), 1.0).cut(f_(-1), 1.0)
    e = near(low); hone = lambda P, N, c: ss(3.0, 2.7, e(P) * (1 + .24 * c['mi'] + .10 * c['fi'])) * ss(ZC + 1, ZC - 2, P[:, 2]); pat = lambda P, N, c: .62 * damask(P, 31) * (1 - .9 * ss(1.2, -.6, np.maximum(np.abs(P[:, 2] + 121) - 15, np.abs(P[:, 1] - 2.8) - 2.6))) * ss(2.6, 3.1, e(P)) * (1 - .35 * ss(.2, .8, c['mi'])); full = lambda P: ss(-93, -96, P[:, 2]) * ss(-187, -184, P[:, 2]) * ss(3.3, 2.6, np.abs(P[:, 1] - 11.4)) * (np.abs(P[:, 0]) < 2.4)
    A('blade', bl, 'phos', col=lin(122, 120, 116), me=.46, ro=.29, own=True, h=.18, tol=.03, dens=1.4, wear=.4, chip=.8, scr=1.2, dirt=.4, sang=.05, bevel=.3, smear=[*life(122, 120, 116), (lambda P, N, c: pat(P, N, c) * (.50 + .50 * ss(20.2, 21.4, e(P))), lin(66, 65, 66), .42, .40), (lambda P, N, c: .8 * full(P), lin(34, 28, 22), .50, .3), grime(-74), (hone, STEEL, *HONED)],
      cuts=[('x-', (-120, -3), (-168, -10), .2, .8), ('x-', (-206, 2), (-232, -6), .16, .7), ('x+', (-110, -8), (-150, -2), .2, .8), *carried(5, 18, -245, -92, -12, 6)])
    A('light', ext(slot(-97, 11.4, -183, 11.4, 1.05), 'x', 1.2, 1.85, .1).mir(), 'lamp', h=.2, tol=.05)
    br = ext(path([(-73, 21.7, .5), (-73, 18.5, .5), (-188, 18.5, 2), (-196, 20.4, .6), (-190, 21.7, 2)]), 'x', -3.7, 3.7, .9).warp(lambda x, y, z: (x * (1 + .55 * smooth((-172 - z) / 24)), y, z), 'thin', [-3.8, 18.4, -196.2], [3.8, 21.8, -72.9]).cut(ext(path([(-60, 0), (-205, 0), (-205, 20.2), (-60, 20.2)], .02), 'x', -2.75, 2.75, .1), .1)      # a slim cap of brass that runs out into the clip
    A('back', br, 'brass', h=.22, tol=.05, **BRASS_, cuts=[('y+', (-110, 1.0), (-122, -1.2), .3, .8), ('y+', (-150, -1), (-156, 1.6), .3, .8), ('y+', (-133, .4), (-137, 1.8), .25, .7)])
    for z in (-92, -136, -178): A(f'rivet{z}', pin('x', (19.9, z), .75, -3.95, 3.95, .2), 'brass', h=.16, lod=False, **BRASS_)
    # guard: a block round the tang, an arm swept to each side, turned ends
    blk = loft('z', [(-74.2, 0, 0, 9.4, 21.4, 5.5), (-72.2, 0, 0, 10.6, 22.8, 6.5), (-66, 0, 0, 11.0, 23.2, 6.5), (-61.8, 0, 0, 10.8, 20.6, 6.5)], er=.9)
    zc = lambda y: -68.0 - (1 if y > 0 else -1) * 7.4 * max(0, (abs(y) - 16) / 26) ** 1.7; ar = lambda s: loft('y', [(s * a, 0, zc(s * a), hx, hz, min(hx, hz) * .95) for a, hx, hz in ((14, 8.6, 5.6), (19, 6.6, 5.0), (24, 4.9, 4.5), (30, 4.2, 4.2), (36, 3.8, 3.8), (42.4, 3.4, 3.4))], er=.5)
    gd = blk.fuse(ar(1), 3.4).fuse(ar(-1), 3.4)
    for s, k in ((1, 1.8), (-1, -1.5)): z = zc(s * 42.6); gd = gd.fuse(lathe([(41.2, 4.6, .5), (42.6, 4.9, .6), (43.0, 3.4, .3), (44.0, 4.6, 1.6), (47.4, 5.6, 2.4), (51.0, 3.4, 2.0), (52.0, 0)] if s > 0 else [(-52.0, 0), (-51.0, 3.4, 2.0), (-47.4, 5.6, 2.4), (-44.0, 4.6, 1.6), (-43.0, 3.4, .3), (-42.6, 4.9, .6), (-41.2, 4.6, .5)], 'y', (z, 0)), .3)
    gd = gd.cut(ext(path([(-3.5, -17.9), (3.5, -17.9), (3.5, 20.8), (-3.5, 20.8)], .4), 'z', -80, -70.5, .1), .5)
    gd = gd.cut(torus('z', (0, 0, -61.8), 50, .1), .05)
    A('guard', gd, 'brass', h=.28, tol=.055, dens=1.2, **BRASS_)
    # rosewood on both sides of the tang, swelling in the palm; the tang stands a hair proud all round
    st = [(-61.7, 0, 0, 10.6, 15.8, 8.2), (-50, 0, 0, 11.8, 16.7, 9), (-24, 0, 0, 12.8, 17.1, 9.6), (6, 0, 0, 12.4, 16.2, 9.4), (30, 0, 0, 12.8, 17.7, 9.6), (50, 0, 0, 13.6, 20.4, 10), (58.6, 0, 0, 12.9, 19.4, 9.6)]
    w = loft('z', st, er=.5); w = w.cut(box(-2.32, 2.32, -40, 40, -80, 80, .05), .25)
    A('wood', w, 'wood', col=lin(82, 47, 34), h=.3, tol=.06, dens=1.3, smear=grained(lin(54, 23, 16), lin(30, 14, 11), lin(17, 10, 8)), hand=lambda P, N: .8 * ss(40, 8, np.abs(P[:, 2] - 4)))
    tg = loft('z', [(z, x, y, 2.2, b + .28, .8) for z, x, y, a, b, r in st], er=.2); A('tang', tg, 'steel', h=.25, tol=.05, chip=.5)
    for z in (-41, -8, 37): X = float(np.interp(z, [q[0] for q in st], [q[3] for q in st])); A(f'pin{z}', tube('x', (0, z), 4.0, 1.9, 8, X + .45, .5).mir(), 'brass', h=.18, dens=1.3, **BRASS_); A(f'core{z}', cyl('x', (0, z), 1.95, -X - .15, X + .15, .2), 'lamp', h=.2, tol=.05)
    pm = loft('z', [(58.4, 0, 0, 13.2, 19.8, 9), (60.2, 0, 0, 14.6, 21.4, 10), (66.5, 0, 0, 14.4, 21.0, 10), (71, 0, 0, 11.8, 17.2, 9), (73.6, 0, 0, 7.2, 11, 6)], er=1.0); q = loft('z', [(61.8, 0, 0, 20, 30, 10), (62.9, 0, 0, 20, 30, 10)], er=.1).cut(loft('z', [(58, 0, 0, 13.6, 20.4, 9.4), (75, 0, 0, 13.6, 20.4, 9.4)], er=.1), .05); pm = pm.cut(q, .3)
    A('pommel', pm, 'brass', h=.28, tol=.055, **BRASS_); A('peen', cyl('z', (0, 0), 3.0, 70, 74.5, .8), 'steel', h=.2, chip=.6)
    # an eagle's three feathers and the maker's name, struck into the ricasso
    fe = [('p', [(-3.4 + i * 3.0 - 2.6 * t + .75 * math.sin(math.pi * t) * sg, -6 + 11.5 * t) for sg, L_ in ((1, np.linspace(0, 1, 9)), (-1, np.linspace(1, 0, 9))) for t in L_]) for i in range(3)]
    g.marks.append(Mark('blade', (-3.2, -4.5, -93), (0, 0, 1), (0, 1, 0), size=(12, 14), items=fe, depth=.25, hires=False, **ETCHED)); g.marks.append(Mark('blade', (-3.1, 2.8, -121), (0, 0, 1), (0, 1, 0), size=(28, 7), items=[('t', '霧ヶ崎鍛造', 0, 0, 4.2, 'jp')], depth=.18, **ETCHED))
    u = g.use; u('touch', (0, 45, -77), r=8, only='guard'); u('touch', (0, -45, -63), r=8, only='guard'); u('touch', (0, 0, 73), r=14, only='pommel'); u('dust', (0, 0, -74), r=17, k=.6); u('dust', (0, 0, -60), r=18, k=.5); u('hand', (0, 0, -30), (0, 0, 40), r=20, only='wood'); u('oil', (0, 11, -96), (0, 11, -184), r=6, k=.5, only='blade')
    g.at = {'tip': (0, tip[1], tip[0])}; return g


# ------------------------------------------------------------------------------------------------ 野分
def machete():
    """38 cm blade, weight forward: hammer scale above the grind, bare steel below, three gusts of wind let into the flats; walnut bolted on a full tang, a thong through the butt"""
    g = Gun('m_machete'); A = g.add; tip = (-440.0, 10.0); Z0 = -83.0
    top = curve((-50, 16), (-330, 26.2), ('q', (-418, 29.6), tip)); low = curve((Z0, -17.0), (-180, -18.2), ('q', (-270, -22), (-345, -32)), ('q', (-428, -37.2), tip))
    out = path([*top, *low[::-1], (-80, -15.3), (-50, -15)], .05); bl = ground(out, [(-55, -15.2), *low], 90, 2.45, 19.0, 3.2, .60, Z0, 7.0, taper=.74)
    fu = ext(slot(-100, 15.2, -300, 21.6, 2.3), 'x', 1.15, 8, .2).mir(); bl = bl.cut(fu, .8)      # a long narrow groove along the back
    wind = lambda z0, z1, y0, y1, am, ph: [(z0 + (z1 - z0) * u, y0 + (y1 - y0) * u + am * math.sin(u * 2 * math.pi * 1.2 + ph)) for u in np.linspace(0, 1, 44)]
    gust = [ribbon(wind(-112, -396, 5.6, 13.0, 2.6, 0), 2.6), ribbon(wind(-132, -346, -1.2, 1.6, 2.3, .5), 2.1), ribbon(wind(-160, -300, -6.2, -6.8, 1.5, 1), 1.7)]; li = []
    for r in gust: bl, q = inlay(bl, r, .42, .12, .95); li.append(q)
    e, sp = near(low), near(top); hone = lambda P, N, c: ss(3.3, 3.0, e(P) * (1 + .24 * c['mi'] + .10 * c['fi'])) * ss(Z0 + 1, Z0 - 2, P[:, 2]); ed = lambda P, N, c: ss(19.6, 18.6, e(P) + .9 * c['mi'] + .5 * c['fi']) * ss(Z0 + 2, Z0 - 4, P[:, 2])
    dent = bl.bump(lambda x, y, z: -.17 * forge(x, y, z) * smooth((y - 3 + .02 * z) / 5), 'hammer2')
    A('blade', bl, 'phos', fine=dent, col=lin(43, 43, 45), me=.38, ro=.52, own=True, h=.22, tol=.035, dens=1.15, wear=.5, chip=.35, scr=.8, dirt=.45, sang=.03, bevel=.35,
      smear=[(lambda P, N, c: .45 * ss(.1, .7, c['mi'] + .7 * c['lo']) * ss(14, 20, e(P)), lin(70, 60, 52), .60, .25), (ed, lin(126, 127, 128), .28, .62), (lambda P, N, c: .55 * ed(P, N, c) * ss(.1, .9, np.sin(P[:, 2] * 7.0 + 2 * c['mi']) * np.sin(P[:, 2] * 2.3 + 1.1)), lin(88, 88, 88), .40, .60), grime(-60, 9), (hone, STEEL, *HONED)],
      cuts=[('x-', (-150, -10), (-205, -4), .22, .9), ('x-', (-300, -18), (-352, -10), .2, .8), ('x+', (-230, -8), (-290, -14), .22, .9), ('x-', (-380, 2), (-410, 12), .2, .7), *carried(6, 22, -400, -92, -14, 12)])
    A('light', U(*li), 'lamp', h=.22, tol=.05)
    hp = [(-60, 16.2, 1), *curve((-58, 16.5), ('q', (10, 20.5), (66, 14)), ('q', (86, 11), (88, -6)), ('q', (86, -25), (70, -21.5)), ('q', (45, -14), (10, -17.5)), ('q', (-30, -20), (-50, -19)), n=12), (-60, -16.2, 1)]; o = path(hp, .4); hl = cyl('x', (-7.8, 76.2), 3.4, -20, 20, .1)
    A('tang', ext(o, 'x', -2.35, 2.35, .4).cut(hl, .3), 'fit', col=lin(104, 101, 96), me=.50, ro=.40, own=True, h=.26, tol=.06, chip=.3)
    sc = ext(path([(z + (3.5 if z < -40 else -1.4 if z > 70 else 0), y * .95, *r) for z, y, *r in hp], .6), 'x', 2.45, 13.0, 5.0).warp(lambda x, y, z: (x * (1 - .085 * mx.cos((z - 4) * .030) - .0), y, z), 'mswell', (2.2, -26, -62), (14.5, 22, 92)).both(half('x', 2.45, 1), .1).cut(hl, .8)
    for z, y in ((-40, -1), (4, 1), (46, -1)): sc = sc.cut(cyl('x', (y, z), 5.55, 8.5, 30, .1), .1)      # counterbored for the bolts
    sc = sc.mir()
    A('wood', sc, 'wood', col=lin(78, 54, 36), h=.34, tol=.07, dens=1.25, smear=grained(lin(53, 35, 23), lin(31, 21, 14), lin(18, 13, 10)), hand=lambda P, N: .8 * ss(46, 10, np.abs(P[:, 2] - 8)))
    for z, y in ((-40, -1), (4, 1), (46, -1)):
        for s in (1, -1): A(f'cup{z}{s}', tube('x', (y, z), 5.6, 3.7, s * 8, s * (14.5 if z == 4 else 13.75), .5), 'brass', h=.18, **BRASS_); A(f'bolt{z}{s}', slotted('x', (y, z), 3.6, s * 8, s * (14.0 if z == 4 else 13.25), 1.0, 1.0, 20 + z * s), 'steel', h=.18, chip=.8)
    # a greased thong through the butt, knotted, two ends hanging
    def soft(P, n=6): C = __import__('scipy.interpolate', fromlist=['x']).CubicSpline(np.arange(len(P)), np.array(P, 'f8')); return [tuple(C(t)) for t in np.linspace(0, len(P) - 1, (len(P) - 1) * n + 1)]
    th = wire(soft([(0, -7.8, 76.2), (9, -8.2, 76.6), (15.0, -10.0, 79.4), (15.6, -13.4, 86), (11, -16.4, 94), (3, -17.8, 100.4), (-3, -17.8, 100.4), (-11, -16.4, 94), (-15.6, -13.4, 86), (-15.0, -10.0, 79.4), (-9, -8.2, 76.6), (0, -7.8, 76.2)], 3), 1.7)
    kn = F(.5, torus('z', (0, -18, 102.2), 2.4, 1.9), cap((-2.4, -20, 104), (2.6, -16, 105.4), 2.0), ball(0, -18, 103.4, 3.0)); en = U(*[wire(soft([(x * .4, -18, 104), (x, y, 109), (x * 1.9, y - 1.2, 104 + l * .6), (x * 2.3, y + .4, 104 + l)], 4), 1.55) for x, y, l in ((2.2, -19, 27), (-2.4, -17, 20))])
    A('thong', U(th, kn, en), 'leather', col=lin(74, 50, 36), h=.28, tol=.08, ltol=.6, dens=.9)
    g.marks.append(Mark('blade', (-2.4, -2.5, -96), (0, 0, 1), (0, 1, 0), size=(22, 12), items=[('t', '野分', 0, 2.0, 5.0, 'jp'), ('t', '灰沢造兵廠', 0, -3.4, 2.4, 'jp')], depth=.22, **ETCHED))
    u = g.use; u('touch', (0, 30, -400), (0, 27, -330), r=6, k=.8, only='blade'); u('touch', (0, 10, -438), r=10, only='blade'); u('hand', (0, 0, -40), (0, 0, 60), r=22, only='wood'); u('dust', (0, 0, -60), r=18, k=.6); u('oil', (0, 16, -105), (0, 21, -296), r=5, k=.5, only='blade')
    g.at = {'tip': (0, tip[1], tip[0])}; return g


# ------------------------------------------------------------------------------------------------ 黒鉄
def ito(core, hy, z0, z1, n, thick=1.35):
    """flat silk bound crosswise over a grip: two bands that lie side by side on the edges and cross on the flats, leaving diamonds; the one on top changes at every crossing"""
    P_ = (z1 - z0) / n; w = P_ / 2 * .985; c0 = z0 + P_ / 2
    def f(p):
        x, y, z = p; d = core.f(p); v = mx.clip(y / hy, -1, 1); q = (z - c0) / P_; out = None
        for s in (1, -1):
            u = q - s * v * .25; i = mx.stop_gradient(mx.round(u)); r = (u - i) * P_ / (w / 2); top = mx.cos((i + (0 if s > 0 else 1)) * math.pi) * mx.where(x > 0, 1.0, -1.0); lift = .55 * smooth(1 - mx.abs(v) / .55) * (.5 + .5 * top)
            h = (thick + lift) * mx.sqrt(mx.maximum(.0, 1 - mx.clip(mx.abs(r), 0, 1) ** 5)) - .25 * mx.maximum(0, mx.abs(r) - 1); e = mx.maximum(d - h, (mx.abs(r) - 1) * w / 2 * .8) * .75; out = e if out is None else mx.minimum(out, e)
        return mx.maximum(out, mx.maximum(z0 - z, z - z1))
    m = thick + .7; return S(f, [core.lo[0] - m, core.lo[1] - m, z0], [core.hi[0] + m, core.hi[1] + m, z1], D._key('ito', core.key, D._r((hy, z0, z1, n, thick))))


def silk(s, hy, z0, z1, n, key):
    """threads along the bands"""
    P_ = (z1 - z0) / n; c0 = z0 + P_ / 2
    def f(x, y, z): v = mx.clip(y / hy, -1, 1); a, b = z - c0 - v * P_ * .25, z - c0 + v * P_ * .25; return -.10 * mx.maximum(0, mx.cos(a * 8.4)) * mx.maximum(0, mx.cos(b * 8.4))
    return s.bump(f, key)


def tanto():
    """black-skinned blade above a polished bevel with its temper line; copper collar, iron guard cut with mist, silk over ray skin"""
    g = Gun('m_tanto'); A = g.add; tip = (-244.0, 8.5)
    top = [(-58, 16.2), (-150, 15.8), (-231, 15.0), tip]; low = [(-58, -13.2), (-150, -13.9), (-213, -14.2), tip]
    bl = ground(path([*top[:-1], *low[::-1]], .05), low, 60, 3.4, 17.5, 1.6, .62, -76.0, 1.5, taper=.80)
    f_ = ext(slot(-88, 9.8, -201, 9.3, 2.3), 'x', 1.75, 8, .3).mir(); bl = bl.cut(f_, .7)
    e = near(low); R_ = np.random.default_rng(21); kz = np.cumsum(R_.uniform(3.2, 9.5, 40)) - 252; kh = np.where(np.arange(40) % 2, R_.uniform(5.6, 8.6, 40), R_.uniform(3.4, 5.4, 40)); wav = lambda z, C=__import__('scipy.interpolate', fromlist=['x']).PchipInterpolator(kz, kh): C(z) + .30 * np.sin(z * 1.3 + .4) + 2.0 * ss(-196, -216, z)      # high and low by turns, no two alike
    bev = lambda P: ss(17.4, 16.9, e(P)) * ss(-75.6, -76.4, P[:, 2]); jag = lambda P, c: wav(P[:, 2]) + .16 * c['fi'] + .40 * c['mi']
    A('blade', bl, 'phos', col=lin(58, 58, 61), me=.35, ro=.47, own=True, h=.18, tol=.028, dens=1.5, wear=.5, chip=.7, scr=.5, dirt=.3, bevel=.3, sang=.05,
      fine=bl.bump(lambda x, y, z: -.13 * forge(x, y, z, 1.35) * smooth((y - 4.2) / 1.5), 'kurokawa2'),
      smear=[(lambda P, N, c: bev(P), lin(98, 100, 105), .21, .68), (lambda P, N, c: .40 * bev(P) * damask(P * np.array([1, .8, .35], 'f4'), 77, 1.7), lin(78, 79, 84), .25, .68), (lambda P, N, c: .78 * bev(P) * ss(1.5, -1.3, e(P) - jag(P, c) + .5 * c['fi']), lin(166, 169, 172), .36, .50), (lambda P, N, c: .60 * bev(P) * ss(.8, .1, np.abs(e(P) - jag(P, c) - .2) + .3 * c['fi']), lin(206, 208, 210), .34, .45), grime(-71), (lambda P, N, c: ss(1.5, 1.3, e(P)) * bev(P), STEEL, .20, .55)],
      cuts=[('x-', (-120, 5), (-150, 12), .16, .6), ('x+', (-170, -2), (-196, 4), .16, .6), *carried(7, 12, -215, -90, -3, 12)])
    A('light', ext(slot(-91, 9.8, -198, 9.3, 1.15), 'x', 1.45, 2.05, .1).mir(), 'lamp', h=.2, tol=.05)
    hb = loft('z', [(-71.6, 0, 1.4, 3.7, 15.7, 1.5), (-70.4, 0, 1.4, 4.2, 16.2, 1.7), (-60, 0, 1.4, 4.9, 17.0, 2.0), (-58.8, 0, 1.4, 4.9, 17.0, 2.0)], er=.35); hb = hb.bump(lambda x, y, z: -.05 * mx.maximum(0, mx.cos((y * .55 + z) * 6.2)) * smooth((z + 70.2) / .4), 'neko'); cop = dict(own=True, col=np.array([.37, .175, .095]), ro=.36, me=.80, smear=[(lambda P, N, c: .55 * ss(-.2, .8, c['mi'] + .7 * c['lo']), lin(82, 48, 36), .50, .5)])
    A('collar', hb, 'copper', h=.2, **cop)
    ring_ = lambda k, m=0.0: path([(22.2 * k * (1 + .045 * math.cos(4 * a)) * math.cos(a) + m * math.cos(a), 25.2 * k * (1 + .045 * math.cos(4 * a)) * math.sin(a) + m * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 176, endpoint=False)], .02)
    disc_ = ext(ring_(.95), 'z', -58.4, -54.8, .3).fuse(ext(ring_(1), 'z', -59.3, -53.9, 1.2).cut(ext(ring_(.90), 'z', -80, -40, .1), .8), .6)
    # three banks of mist on each side, cut right through; a small moon above
    bank = lambda s, x0, x1, y, h: ext(slot(s * x0, y, s * x1, y, h), 'z', -70, -45, .1); hs = [bank(1, 13.4, 16.6, 6.6, 1.35), bank(1, 12.4, 17.6, 2.2, 1.35), bank(1, 13.4, 17.0, -2.2, 1.35), bank(1, 12.6, 15.6, -6.6, 1.35), bank(-1, 12.6, 16.0, 6.6, 1.35), bank(-1, 13.6, 17.4, 2.2, 1.35), bank(-1, 12.2, 16.8, -2.2, 1.35), bank(-1, 13.4, 16.4, -6.6, 1.35), cyl('z', (6.6, 20.6), 1.9, -70, -45, .1), cyl('z', (-6.2, -20.4), 1.5, -70, -45, .1)]
    for h in hs: disc_ = disc_.cham(h, .45)
    A('guard', disc_, 'fit', col=lin(56, 48, 42), ro=.48, me=.40, own=True, h=.24, tol=.05, dens=1.3, wear=.6, chip=.8, fine=disc_.bump(lambda x, y, z: -.16 * forge(z, y, x, 1.9), 'tsuchime2'))
    for a, b in ((-60.4, -59.0), (-54.2, -52.8)): A(f'washer{a}', ext(sup(9.9, 18.7, 2.7, cy=.8), 'z', a, b, .35), 'copper', h=.2, **cop)
    ir = dict(col=lin(60, 52, 45), ro=.44, me=.42, own=True, wear=.6, chip=.8)
    A('ferrule', ext(sup(11.7, 15.9, 2.8), 'z', -53.0, -44.6, .8).cut(torus('z', (0, 0, -30), 1, .1), .01), 'fit', h=.24, **ir); A('ferrule ring', ext(sup(12.0, 16.2, 2.8), 'z', -46.4, -44.9, .4), 'copper', h=.2, lod=False, **cop)
    core = loft('z', [(-45, 0, 0, 9.9, 13.6, 7.6), (-20, 0, 0, 9.5, 13.1, 7.4), (6, 0, 0, 9.3, 12.8, 7.2), (34, 0, 0, 9.7, 13.4, 7.4), (51, 0, 0, 10.1, 14.0, 7.6)], er=.3)
    ray = core.bump(lambda x, y, z: .30 * mx.maximum(0, mx.cos(z * 3.1) * mx.cos((y + mx.abs(x) * .4) * 3.1)) ** .5, 'same'); A('ray skin', core, 'fibre', fine=ray, col=lin(168, 162, 148), ro=.50, h=.3, dens=1.3, dirt=.7, smear=[(lambda P, N, c: .55 * ss(.75, .25, np.maximum(0, np.cos(P[:, 2] * 3.1) * np.cos((P[:, 1] + np.abs(P[:, 0]) * .4) * 3.1))), lin(92, 86, 76), .62, 0)])
    wr = ito(core, 13.4, -44.2, 49.8, 8); A('silk', wr, 'cord', fine=silk(wr, 13.4, -44.2, 49.8, 8, 'silk'), col=lin(41, 38, 52), ro=.74, h=.42, tol=.15, dens=1.35, dirt=.5, hand=lambda P, N: .6 * ss(40, 8, np.abs(P[:, 2])))
    for s, z in ((1, -14.8), (-1, 9.0)): A(f'ornament{s}', F(.35, cap((s * 9.4, -1.2, z - 8), (s * 9.9, .9, z + 1), 1.0, 2.0), cap((s * 9.9, .9, z + 1), (s * 9.5, 1.6, z + 9), 2.0, .8), cap((s * 9.6, 1.6, z - 6), (s * 9.8, -1.4, z + 5), .9, 1.5)), 'brass', h=.18, lod=False, **BRASS_)
    kb = loft('z', [(49.2, 0, 0, 11.3, 15.4, 8.4), (50.8, 0, 0, 12.2, 16.3, 9), (58, 0, 0, 12.0, 16.0, 9), (63.4, 0, 0, 10.4, 14.0, 8), (66.4, 0, 0, 6.0, 8.6, 5)], er=.8); A('cap', kb.cut(slot_ := ext(slot(-4.2, 0, 4.2, 0, 2.1), 'z', 64.2, 80, .1), .4), 'fit', h=.24, **ir); A('cap ring', ext(sup(12.5, 16.6, 2.8), 'z', 49.7, 51.2, .4), 'copper', h=.2, lod=False, **cop)
    A('knot', U(cap((-5.6, -.6, 65.0), (5.6, .6, 65.2), 1.5), cap((-1.6, -2.0, 65.6), (1.8, 2.0, 65.8), 1.4)), 'cord', col=lin(41, 38, 52), h=.2, lod=False)
    A('peg', cyl('x', (0, -28.8), 2.2, -10.6, 10.6, .5), 'wood', col=lin(150, 120, 78), h=.2, lod=False)
    g.marks.append(Mark('blade', (-3.3, -5.5, -84), (0, 0, 1), (0, 1, 0), size=(12, 8), items=[('t', '黒鉄', 0, 0, 3.6, 'jp')], depth=.16, fill=(.03, .03, .03), keep=.9))
    u = g.use; u('touch', (0, 26, -56), r=9, only='guard'); u('touch', (0, -26, -56), r=9, only='guard'); u('touch', (0, 0, 66), r=12, only='cap'); u('hand', (0, 0, -30), (0, 0, 40), r=18, only='silk'); u('dust', (0, 0, -53), r=17, k=.5); u('oil', (0, 9.5, -90), (0, 9.3, -200), r=5, k=.5, only='blade')
    g.at = {'tip': (0, tip[1], tip[0])}; return g


# ------------------------------------------------------------------------------------------------ 鴉爪
def cubic(a, b, c, d, n=36): return [tuple((1 - t) ** 3 * a[i] + 3 * t * (1 - t) ** 2 * b[i] + 3 * t * t * (1 - t) * c[i] + t ** 3 * d[i] for i in (0, 1)) for t in np.linspace(0, 1, n + 1)]
def beside(L, d):
    """a line [(z, y)] moved sideways by d"""
    o = []
    for i, (z, y) in enumerate(L): p, q = L[max(0, i - 1)], L[min(len(L) - 1, i + 1)]; l = math.hypot(q[0] - p[0], q[1] - p[1]); o.append((z - (q[1] - p[1]) / l * d, y + (q[0] - p[0]) / l * d))
    return o


FRAME = [*curve((-44, 13.5), ('q', (0, 17.5), (40, 8))), (40.5, 3), (41, -4), (40.5, -11), (39, -16, 2), (34, -17.4, 5), (25, -19.6, 5), (17, -16.6, 7), (8.5, -21.0, 5), (0.5, -18.0, 7), (-8, -22.0, 5), *curve((-18, -19.5), ('q', (-30, -20), (-34, -30)), ('q', (-44, -22), (-44, -8)), n=8)]      # the steel of the grip: back, finger grooves, the hook in front of the first finger
SCALE = [*curve((-36, 11.5), ('q', (0, 15.2), (36, 6.5)), ('q', (42, 0), (37, -13.5)), n=14), (32, -15.0, 5), (25, -17.0, 5), (17, -14.2, 7), (8.5, -18.4, 5), (.5, -15.6, 7), (-8, -19.4, 5), *curve((-18, -17), ('q', (-30, -16), (-36, -6)), n=8)]


def karambit():
    """talon: hawk-bill blade sharpened inside the curve, black stone-washed steel, crimson let in along the back; one piece with the finger ring, scales of black and red laminate"""
    g = Gun('m_karambit'); A = g.add; tip = (-156.0, -50.0); up = cubic((-36, 12.5), (-100, 30), (-158, 12), tip); lo = cubic((-36, -11.5), (-80, -4), (-128, -6), tip)
    bl = ground(path([*up, *lo[::-1]], .05), lo, 70, 2.2, 11.5, 2.8, .52, -47.0, 3.5, hollow=.35)
    bl, li = inlay(bl, ribbon(beside(up[5:27], 6.4), 1.5), .60, .12, 1.0)
    for i in range(7): z, y = up[4 + i]; bl = bl.cut(cyl('x', (y + .75, z), 1.55, -6, 6, .1), .25)
    for i in (15, 20, 25): (z, y), (z1, y1) = up[i], up[i + 1]; bl = bl.cut(ext(path([(z + 1.2, y + 2.4), (z - 1.0, y - 2.3, .4), (z1 - 5.2, y1 + 2.8)], .1), 'x', -6, 6, .1), .35)      # three steps in the back, like the ends of flight feathers
    hole = cyl('x', (4.6, -57), 2.5, -6, 6, .1); bl = bl.cham(hole, .5)
    e = near(lo); hone = lambda P, N, c: ss(3.2, 2.9, e(P) * (1 + .24 * c['mi'] + .10 * c['fi'])) * ss(-46.5, -48.5, P[:, 2]); gr = lambda P, N, c: .92 * ss(11.7, 11.2, e(P)) * ss(-46.5, -48.5, P[:, 2])
    A('blade', bl, 'phos', col=lin(45, 45, 49), me=.42, ro=.46, own=True, h=.17, tol=.026, dens=1.6, wear=.7, chip=.9, scr=1.0, dirt=.3, bevel=.35, smear=[(lambda P, N, c: .5 * ss(-.2, .8, c['fi'] + .6 * c['mi']), lin(62, 61, 65), .38, .45), (gr, lin(66, 67, 70), .30, .62), (lambda P, N, c: .5 * gr(P, N, c) * ss(.1, .9, np.sin(P[:, 2] * 5.1 + P[:, 1] * 2.2 + 1.5 * c['mi'])), lin(46, 46, 48), .40, .60), grime(-44, 6), (hone, STEEL, *HONED)],
      cuts=[*carried(8, 14, -140, -50, -4, 14), ('x-', (-80, 10), (-104, 13), .18, .8), ('x-', (-120, -2), (-138, -8), .16, .7), ('x+', (-70, 6), (-100, 9), .18, .8)])
    A('light', li, 'lamp', h=.3, tol=.14)
    fr = ext(path(FRAME, .6), 'x', -2.25, 2.25, .5); ring_ = tube('x', (-4, 55), 23.0, 15.2, -3.0, 3.0, 1.5); fr = fr.fuse(ring_, 1.6)
    for i in range(8): a = -math.pi * .33 + i * math.pi * .095; fr = fr.cut(cyl('x', (-4 + math.sin(a) * 23.9, 55 + math.cos(a) * 23.9), 1.55, -9, 9, .1), .35)
    fr = fr.cham(cyl('x', (14.1, 61), 1.5, -9, 9, .1), .4).cut(cyl('x', (-4, 55), 15.2, -9, 9, .1), .1)
    rr = lambda P: np.hypot(P[:, 1] + 4, P[:, 2] - 55); rub = lambda P, N, c: np.maximum(ss(1.8, .5, rr(P) - 15.2), ss(1.7, .5, 23.0 - rr(P))) * ss(25.6, 23.6, rr(P)) * (.62 + .38 * ss(-.3, .5, c['mi']))      # both rims of the ring are bright from the finger
    A('frame', fr, 'fit', col=lin(46, 46, 50), me=.42, ro=.42, own=True, h=.24, tol=.045, dens=1.3, wear=.7, chip=1.1, scr=.9, smear=[(rub, lin(136, 135, 134), .28, .60)])
    # laminate: sheets of black and red glass cloth; where the scale is rounded off the sheets come out as contour lines
    sc = ext(path(SCALE, .5), 'x', 2.3, 7.1, 4.2).mir(); tex = sc.bump(lambda x, y, z: -.34 * smooth(mx.cos((z + y * .75) * 1.95) * 1.6 - .5) * smooth((mx.abs(x) - 6.2) / .5), 'karag10')
    lay = lambda P, N, c: ss(.05, .35, np.sin(2 * math.pi * (np.abs(P[:, 0]) + .10 * c['mi']) / 1.52 + .6))
    A('scales', sc, 'scale', fine=tex, col=lin(25, 25, 27), ro=.54, own=True, h=.24, tol=.045, dens=1.5, smear=[(lay, lin(116, 18, 25), .50, 0.0), (lambda P, N, c: .30 * ss(.2, .9, np.sin(P[:, 2] * 5.5) * np.sin(P[:, 1] * 5.5)), lin(24, 20, 22), .6, 0.0)], hand=lambda P, N: .7 * ss(30, 8, np.abs(P[:, 2])))
    for z, y in ((-26, 1), (4, 0), (28, -3)):
        for s in (1, -1): A(f'bolt{z}{s}', hexs('x', (y, z), 3.0, s * 5.5, s * 7.75), 'steel', h=.16, chip=.8)
    for s in (1, -1): A(f'bolster{s}', ext(path([(-47, 12.4, .8), (-37, 13.0, .8), (-37, -9.5, .8), (-41, -13.5, .8), (-46, -10, .8)]), 'x', s * 2.2, s * 3.9, .6), 'phosd', h=.18, chip=.8)
    g.marks.append(Mark('blade', (-2.2, 2.4, -70), (0, 0, 1), (0, 1, 0), size=(12, 7), items=[('t', '鴉爪', 0, 0, 3.6, 'jp')], depth=.16, hires=False, **STRUCK))
    u = g.use; u('touch', (0, -4, 76), r=16, only='frame'); u('touch', (0, -30, -35), r=8, only='frame'); u('hand', (0, 0, -26), (0, 0, 30), r=17, only='scales'); u('dust', (0, 0, -42), r=13, k=.6); u('dust', (0, -4, 42), r=12, k=.4)
    g.at = {'tip': (0, -30.0, -170.0)}; return g      # the point the blows and the trail are timed on (as before)


# ------------------------------------------------------------------------------------------------ 朧月
OZ, OY, OR = 56.0, -13.0, 13.5      # the ring of the moon claw: where, and how wide
FRAME_O = [*curve((-44, 13.5), ('q', (-4, 17.5), (30, 7.5)), ('q', (40, 3.5), (45, -2)), n=16), (43, -12), (40.5, -20), (38, -23.5, 3), (33, -17.6, 6), (25, -16.8, 5), (17, -13.8, 7), (8.5, -17.6, 5), (0.5, -14.8, 7), (-8, -18.9, 5), *curve((-18, -17.5), ('q', (-30, -19), (-34, -30)), ('q', (-44, -22), (-44, -8)), n=8)]
SCALE_O = [*curve((-36, 11.5), ('q', (-3, 15.2), (29, 5.5)), ('q', (38, 1), (38.5, -6)), n=14), (37, -14, 3), (32, -14.8, 5), (25, -14.2, 5), (17, -11.4, 7), (8.5, -15.1, 5), (.5, -12.4, 7), (-8, -16.3, 5), *curve((-18, -15), ('q', (-30, -15), (-36, -6)), n=8)]


def oboro():
    """the moon behind thin cloud: a crescent of folded steel, its layers only a breath apart, plain and bright along the edge, a new moon cut through it; grip of polished black horn between iron mounts, the ring itself a crescent of worn iron"""
    g = Gun('m_oboro'); A = g.add; tip = (-166.0, -60.0); up = cubic((-36, 13.0), (-88, 41), (-172, 30), tip, 108); lo = cubic((-36, -11.5), (-76, 2.5), (-134, 2), tip, 108)      # fine enough that the curve shows no corners
    u_, v_ = np.array(lo[-16][:2]), np.array(lo[-1][:2]); past = v_ + (v_ - u_) / np.linalg.norm(v_ - u_) * 60      # the line of the edge runs on past the point, so that the grind does not stop short of it
    bl = ground(path([*up, *lo[::-1]], .05), [*lo, (float(past[0]), float(past[1]))], 80, 2.2, 14.0, 2.6, .52, -47.0, 4.0, hollow=.45, ease=.7)
    moon = lambda z, y, R, r, dz, dy, w: S(lambda p: mx.maximum(mx.maximum(hyp(p[2] - z, p[1] - y) - R, r - hyp(p[2] - z - dz, p[1] - y - dy)), mx.abs(p[0]) - w), [-w, y - R, z - R], [w, y + R, z + R], D._key('moon', D._r((z, y, R, r, dz, dy, w))))
    bl = bl.cham(moon(-80, 12.8, 8.0, 7.1, 3.6, 2.0, 20), .35)
    e = near(lo); sp_ = [(float(a), float(b)) for a, b in beside(up, 1.0)]      # five nicks along the back, none like the next
    hone = lambda P, N, c: ss(1.5, 1.3, e(P) * (1 + .2 * c['mi'])) * ss(-46.5, -48.5, P[:, 2]); bevl = lambda P, N, c: np.clip(.90 + .12 * c['mi'], 0, 1) * ss(8.6, 8.1, e(P)) * ss(-46.5, -48.5, P[:, 2])
    dull = lambda P, N, c: .62 * bevl(P, N, c) * ss(-.15, .65, c['lo'] + .6 * c['mi'])      # stones leave a face cloudy
    fold = lambda P, N, c: .22 * damask(P * np.array([1, 1.0, .8], 'f4'), 53, .40) * ss(8.0, 9.2, e(P)) * ss(-.7, .2, c['lo'])      # the layers: fine, uneven, told apart by their shine more than by their colour
    way = lambda P: ss(-52, -150, P[:, 2])      # from the root to the point: browned and dull where it is never honed, brighter towards the belly
    A('blade', bl, 'phos', col=lin(112, 113, 115), me=.90, ro=.42, own=True, h=.17, tol=.017, dens=1.6, wear=.10, chip=0, scr=.35, dirt=.12, **QUIET, grain=(4, 60, .30), bevel=.30, smear=[*LIFE2(112, 113, 115, .42), (lambda P, N, c: .8 * way(P), lin(117, 118, 120), .41, .90), (lambda P, N, c: .7 * (1 - way(P)) * ss(-.9, .9, c['lo'] + .3 * c['mi']), lin(102, 103, 105), .45, .88), (fold, lin(125, 126, 128), .40, .91), (bevl, lin(168, 169, 171), .30, .95), (dull, lin(160, 161, 163), .33, .94), oiled(-46, 6), (hone, STEEL * .72, .22, .84)], cuts=[*carried(31, 7, -150, -56, -4, 24, odd=True), *worn(33, -150, -56, -2, 24, .12), *[('x+' if k % 2 else 'x-', tuple(sp_[i]), tuple(sp_[i + n]), .22, .7) for k, (i, n) in enumerate(((17, 2), (29, 4), (41, 1), (58, 3), (83, 2)))]])
    silver = dict(own=True, col=lin(112, 109, 104), ro=.36, me=.82, wear=.7, chip=.6, scr=1.2, smear=[(lambda P, N, c: .6 * ss(-.2, .7, c['mi'] + .8 * c['lo']), lin(70, 66, 60), .52, .66)])
    fr = ext(path(FRAME_O, .6), 'x', -2.2, 2.2, .5).fuse(tube('x', (OY, OZ), OR + 3.4, OR, -2.4, 2.4, .9), 1.8).cut(cyl('x', (OY, OZ), OR, -9, 9, .1), .1); A('frame', fr, 'fit', col=lin(50, 49, 47), me=.42, ro=.36, own=True, h=.24, tol=.045, wear=.6, chip=.8)
    # a slim steel ring for the finger; round it lies the moon, thick behind, its horns reaching forward to the grip
    wd = lambda z: 2.6 + 1.4 * smooth((z - 47) / 26); cres = lambda p: mx.maximum(hyp(p[2] - 58.4, p[1] - OY) - 21.2, 17.5 - hyp(p[2] - 53.0, p[1] - OY)); rg = S(lambda p: smax(cres(p), mx.abs(p[0]) - wd(p[2]), 1.6), [-4.3, OY - 26, 33], [4.3, OY + 26, 87], 'moonring5')
    ar = lambda r0, r1, m, k: S(lambda p: mx.maximum(mx.maximum(mx.abs(hyp(p[2] - 58.4, p[1] - OY) - 18.9) - r1, 55 - p[2]), mx.abs(mx.abs(p[0]) - (wd(p[2]) - r0)) - m), rg.lo, rg.hi, k); rg = rg.cut(ar(0, .55, .55, 'mrc5'), .08); gi = ar(.40, .50, .30, 'mrl5')
    A('ring', rg, 'satin', h=.22, tol=.045, dens=1.4, **{**silver, 'col': lin(146, 148, 151), 'ro': .36, 'smear': [(lambda P, N, c: .5 * ss(-.8, .9, c['lo'] + .3 * c['mi']), lin(124, 126, 129), .41, .84), (lambda P, N, c: .9 * ss(18.8, 18.0, np.hypot(P[:, 2] - 53.0, P[:, 1] - OY)), lin(158, 158, 156), .24, .86)]}); A('ring light', gi, 'satin', h=.2, tol=.06, **{**silver, 'col': lin(150, 146, 138), 'ro': .26, 'smear': []})
    vein = lambda P, i: wood_grain(P[:, [0, 2, 1]] * np.array([1, .22, .8], 'f4'))[i]      # buffalo horn: black, a few streaks that let light in where it was cut
    sc = ext(path(SCALE_O, .5), 'x', 2.25, 7.1, 3.2).both(ext(path([(-28.5, -40), (-28.5, 40), (30.5, 40), (30.5, -40)], .1), 'x', 0, 20, .1), .3).mir()
    A('horn', sc, 'wood', col=lin(23, 22, 21), ro=.29, h=.24, tol=.045, dens=1.4, dirt=.3, smear=[(lambda P, N, c: .16 * vein(P, 0), lin(42, 38, 34), .27, 0.0), (lambda P, N, c: .10 * vein(P, 1), lin(62, 54, 45), .30, 0.0), (lambda P, N, c: .34 * ss(23, 30, np.abs(P[:, 2] - 1)) * ss(.35, .9, vein(P, 0) + .3 * c['mi']), lin(92, 78, 60), .28, 0.0)], hand=lambda P, N: .5 * ss(30, 8, np.abs(P[:, 2])))
    mt = ext(path(SCALE_O, .5), 'x', 2.25, 7.4, 2.4)
    for n, a, b in (('front mount', -40, -28.9), ('rear mount', 30.9, 44)): q = mt.both(half('z', a, 1), .1).both(half('z', b, -1), .5).mir(); A(n, q, 'satin', h=.2, tol=.045, dens=1.3, **silver)
    for z in (-34.6, 36.4): A(f'rivet{z}', pin('x', (-1.5 if z < 0 else -4.6, z), 1.9, -7.75, 7.75, .5), 'steel', h=.16, chip=.7)
    # phases of the moon let into the horn
    for i, (z, k) in enumerate(((-16, 1.25), (1, 0), (18, -1.25))):
        d = moon(z, -1.0, 3.6, 3.1 if k else 0.01, k * 1.35 if k else 90, .5, 7.32); A(f'phase{i}', d & half('x', 5.5, 1) | (d & half('x', -5.5, -1)), 'satin', h=.17, lod=False, **silver)
    g.marks.append(Mark('blade', (-2.2, 4.2, -61), (0, 0, 1), (0, 1, 0), size=(12, 6), items=[('t', '朧月', 0, 0, 3.2, 'jp')], depth=.16, hires=False, **STRUCK))
    u = g.use; u('touch', (0, OY, 78), r=15, only='ring'); u('hand', (0, 0, -20), (0, 0, 26), r=17, only='horn'); u('dust', (0, 0, -42), r=12, k=.4)
    g.at = {'tip': (0, -30.0, -170.0)}; return g


# ------------------------------------------------------------------------------------------------ 揚羽
def balisong():
    """swallowtail: two channel handles of black titanium cut through like the cells of a wing, their rims turned gold, blue towards the tail; each turns on its own pin through the tang"""
    g = Gun('m_balisong'); A = g.add; ZP, AY, tip = -50.0, 6.6, (-161.0, 1.0)
    from scipy.interpolate import PchipInterpolator
    K_ = np.array([(-50, 13.1), (-40, 12.6), (-20, 12.0), (2, 12.2), (24, 12.9), (44, 13.6), (59, 14.5), (68, 14.8)]); bk = [(float(z), float(PchipInterpolator(K_[:, 0], K_[:, 1])(z))) for z in np.linspace(-50, 68, 34)]
    nose = [(ZP - 6.4 * math.sin(a), AY - 6.2 * math.cos(a) + (.3 * -math.cos(a) if a > math.pi / 2 else 0)) for a in np.linspace(0, math.pi, 17)]
    side = [*nose, *bk[1:], (72.2, 14.0, 1), (74.4, 11.8, 1), (74.8, 8.6, 1), (72.8, 5.6, 1), (72.2, 2.6, 1), (70.0, .5, .6)]
    def drop(z, y, L, W, a): return [(z - L / 2 * math.cos(t) * math.cos(a) - W * .65 * math.sin(t) * math.sin(t / 2) * math.sin(a), y - L / 2 * math.cos(t) * math.sin(a) + W * .65 * math.sin(t) * math.sin(t / 2) * math.cos(a)) for t in [2 * math.pi * (i + .5) / 40 for i in range(40)]]
    cells = [drop(z, y, l, w, .36) for z, y, l, w in ((-31.5, 6.9, 9.4, 5.4), (-16.6, 6.6, 10.8, 5.8), (0, 6.7, 12.2, 6.2), (18.2, 7.0, 13.4, 6.7), (37.6, 7.4, 14.2, 7.2), (56, 7.9, 11.0, 6.8))]; rims = [near([*c, c[0]]) for c in cells]
    solid = ext(path(side, .4), 'x', -5.75, 5.75, 1.1); solid = solid.cut(box(-2.1, 2.1, 3.3, 40, -41, 69.5, .3), .3).cut(box(-2.1, 2.1, -20, 40, -80, -39.5, .4), .3)
    for c in cells: solid = solid.cham(ext(path(c, .3), 'x', -20, 20, .1), .75)
    solid = solid.cut(cyl('x', (AY, ZP), 4.0, -20, 20, .1), .1).cut(box(-2.1, 2.1, -1, 8, 66.5, 90, .3), .3)
    gold = lambda P, N, c: np.maximum.reduce([ss(1.15, .85, r(np.stack([P[:, 0], np.abs(P[:, 1]), P[:, 2]], 1))) for r in rims]) * ss(4.6, 5.0, np.abs(P[:, 0]))
    tail = lambda P: ss(-14, 56, P[:, 2] + 3 * np.sin(P[:, 1] * .8)); scale_ = lambda P: .5 + .5 * np.sin(P[:, 2] * 3.3 + 2.0 * np.sin(P[:, 1] * 1.9)) * np.sin(P[:, 1] * 3.6)
    seam = lambda P, N, c: ss(1.5, 1.0, np.abs(P[:, 1])) * ss(4.0, 4.6, np.abs(P[:, 0]))      # where the two handles lie side by side: one dark line from the pins to the latch
    paint = [(lambda P, N, c: .8 * tail(P) * (.55 + .45 * scale_(P)), lin(97, 99, 103), .38, .84), (lambda P, N, c: .75 * ss(.55, 1, tail(P)) * ss(-.2, .7, c['mi'] + .4), lin(106, 108, 111), .36, .86), (lambda P, N, c: .7 * ss(5.0, 4.4, np.abs(P[:, 0])), lin(56, 56, 58), .50, .6), (seam, lin(9, 9, 9), .85, 0.0), (lambda P, N, c: .96 * ss(.34, .60, c['e'] + .20 * c['mi'] + .18 * c['lo']), lin(172, 174, 177), .32, .86), (gold, lin(120, 96, 58), .36, .60), (lambda P, N, c: .85 * gold(P, N, c) * ss(.42, .80, c['e'] + .45 * c['mi'] + .2 * c['fi']), lin(140, 142, 144), .27, .68)]
    fin = dict(col=lin(92, 94, 98), me=.82, ro=.40, own=True, h=.2, tol=.036, dens=1.5, wear=.6, chip=.8, scr=.7, keep=True, smear=paint)
    hw = solid; dn = solid.mir_y() if hasattr(solid, 'mir_y') else S(lambda p, a=solid: a.f((p[0], -p[1], p[2])), [solid.lo[0], -solid.hi[1], solid.lo[2]], [solid.hi[0], -solid.lo[1], solid.hi[2]], D._key('flipy', solid.key))
    A('held handle', hw, 'fit', **fin); A('bite handle', dn, 'fit', part='bite', **fin)
    for s, part in ((1, 'body'), (-1, 'bite')):
        for x in (1, -1): A(f'washer{s}{x}', tube('x', (s * AY, ZP), 5.0, 1.6, x * 1.56, x * 2.06, .1), 'brass', part=part, h=.16, lod=False, **BRASS_); A(f'pivot{s}{x}', hexs('x', (s * AY, ZP), 3.9, x * 2.5, x * 6.15), 'steel', part=part, h=.16, chip=.7)
        A(f'tail pin{s}', pin('x', (s * 4.0, 66.8), 1.5, -6.0, 6.0, .3), 'steel', part=part, h=.16)
        for z in (-26.5, 9.6, 47): A(f'floor pin{s}{z}', pin('x', (s * 1.9, z), .95, -5.95, 5.95, .2), 'steel', part=part, h=.15, lod=False)
    top = curve((-57, 9.0), (-112, 9.4), ('q', (-142, 7.4), tip)); low = curve((-67.5, -8.9), (-124, -9.4), ('q', (-149, -8.8), tip)); clip = curve((-80, 24), (-113, 9.4), ('q', (-142, 6.6), tip))
    bl = ground(path([*top, *low[::-1], (-57, -8.8)], .05), [(-57, -8.8), *low], 50, 1.5, 11.0, 2.0, .42, -67.5, 3.2, swedge=(clip, -40, 5.5, .38), taper=.82, hollow=.25)
    ear = lambda s: ext(path([(ZP - 5.4 * math.cos(a), s * (AY + 5.4 * math.sin(a))) for a in np.linspace(.5, 4.05, 22)] + [(ZP - 9, s * -3)], .4), 'x', -1.5, 1.5, .2); bl = bl | (ear(1) | ear(-1) | ext(path([(-60, 8.8), (-53, 6), (ZP + 1, 1), (ZP + 1, -1), (-53, -6), (-60, -8.8)], .4), 'x', -1.5, 1.5, .1)); bl = bl.cut(cyl('x', (AY, ZP), 1.7, -9, 9, .1), .1).cut(cyl('x', (-AY, ZP), 1.7, -9, 9, .1), .1).cut(cyl('x', (-9.6, -65.4), 1.9, -9, 9, .1), .2)
    e = near(low); hone = lambda P, N, c: ss(2.1, 1.9, e(P) * (1 + .24 * c['mi'] + .10 * c['fi'])) * ss(-67, -69, P[:, 2])
    A('blade', bl, 'phos', part='blade', col=lin(140, 141, 143), me=.90, ro=.42, own=True, h=.16, tol=.024, dens=1.7, wear=.8, chip=1.3, scr=.4, dirt=.5, **QUIET, bevel=.25, grain=(4, 60, .30), smear=[*LIFE2(140, 141, 143, .42), (lambda P, N, c: np.clip(.92 + .10 * c['mi'] + .06 * c['fi'], 0, 1) * ss(11.2, 10.8, e(P)) * ss(-67, -70, P[:, 2]), lin(206, 207, 208), .30, .94), (lambda P, N, c: .62 * ss(-70, -61, P[:, 2] - 1.0 * c['lo']), lin(62, 60, 57), .52, .45), (hone, STEEL, *KEEN)], cuts=[*carried(9, 7, -140, -68, -7, 7, odd=True), *worn(11, -142, -70, -7, 7), ('x-', (-88, 1), (-112, -3), .14, .8), ('x+', (-96, -2), (-124, 3), .14, .8)])
    for z in (ZP - 8.0, ZP + 7.2): A(f'stop{z}', pin('x', (0, z), 1.6, -3.7 if z < ZP else -3.4, 3.7 if z < ZP else 3.4, .3), 'steel', part='blade', h=.15)
    # T latch on the tail of the loose handle
    tz = 70.6; o = [(-2.6, -1.0), (-1.0, -2.7), (1.2, -2.6), (4.0, -1.8), (12.5, -1.6), (14.0, -.6), (14.0, .6), (12.5, 1.6), (4.0, 1.8), (1.2, 2.6), (-1.0, 2.7), (-2.6, 1.0)]
    A('latch', ext(path([(tz + a, -AY + b) for a, b in o], .5), 'x', -1.7, 1.7, .4).fuse(lathe([(-5.3, 1.5, .4), (-4.4, 2.2, .5), (4.4, 2.2, .5), (5.3, 1.5, .4)], 'x', (-AY, tz + 13.4)), .4), 'steel', part='latch', h=.16, chip=.8); A('latch pin', pin('x', (-AY, tz), 1.35, -6.05, 6.05, .3), 'steel', part='bite', h=.16)
    g.marks.append(Mark('blade', (-1.5, 1.0, -80), (0, 0, 1), (0, 1, 0), size=(12, 7), items=[('t', '揚羽', 0, 0, 3.6, 'jp')], depth=.14, hires=False, **ETCHED))
    g.marks.append(Mark('blade', (1.5, 1.0, -80), (0, 0, -1), (0, 1, 0), size=(12, 7), items=[('t', '揚羽', 0, 0, 3.6, 'jp')], depth=.14, hires=False, **ETCHED))
    g.pivot = {'blade': (0, AY, ZP), 'bite': (0, -AY, ZP), 'latch': (0, -AY, tz)}
    u = g.use; u('touch', (0, 13, 60), r=9, only='held handle'); u('touch', (0, -13, 60), r=9, only='bite handle'); u('touch', (0, 0, ZP), r=9, k=.7); u('dust', (0, 3, -20), (0, 3, 50), r=5, k=.3)
    g.at = {'tip': (0, tip[1], tip[0])}; return g


# ------------------------------------------------------------------------------------------------ 鬼砕き
def pw(t, xs, ys):
    """straight lines through (xs, ys), xs rising (symbols)"""
    o = ys[0]
    for a, b, p, q in zip(xs, xs[1:], ys, ys[1:]): o = o + (q - p) * mx.clip((t - a) / (b - a), 0, 1)
    return o


def smax(a, b, k): return mx.maximum(a, b) + mx.maximum(k - mx.abs(a - b), 0) ** 2 / (4 * k)


def octa(axis, st, r=1.2, k=.78, bend=None):
    """eight-sided forging through sections (along, half width across x, half width across the other way, corner cut off); bend(t) moves the middle of the other way"""
    st = sorted(st); T = [q[0] for q in st]; C = [[q[i] for q in st] for i in (1, 2, 3)]; i, j = (1, 2) if axis == 'y' else (2, 1); m = max(C[1]) + (0 if bend is None else 60)
    def f(p):
        t = p[i]; a, b, c = [pw(t, T, v) for v in C]; u, v = mx.abs(p[0]), mx.abs(p[j] - (0 if bend is None else bend(t))); d = smax(smax(u - a, v - b, r), (u + v - (a + b - c)) * .7071, r); return smax(d * k, mx.maximum(T[0] - t, t - T[-1]), r)
    lo, hi = [-max(C[0]), 0, 0], [max(C[0]), 0, 0]; lo[i], hi[i] = T[0], T[-1]; lo[j], hi[j] = -m, m; return S(f, lo, hi, D._key('octa', axis, D._r(st), r, k, None if bend is None else bend(1.234)))


def crack(ctrl, w, seed, n=4, am=1.7):
    """outline of a jagged split along the points (z, y)"""
    R = np.random.default_rng(seed); L = []
    for a, b in zip(ctrl, ctrl[1:]):
        l = math.dist(a, b)
        for i in range(n): q = 0 if i == 0 else R.uniform(-am, am); t = i / n; L.append((a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / l * q, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / l * q))
    L.append(ctrl[-1]); A_, B_ = [], []
    for i, (z, y) in enumerate(L): p, q = L[max(0, i - 1)], L[min(len(L) - 1, i + 1)]; l = math.dist(p, q); h = w / 2 * (.12 + .88 * math.sin(math.pi * (.12 + .80 * i / (len(L) - 1)))) * R.uniform(.75, 1.25); A_.append((z - (q[1] - p[1]) / l * h, y + (q[0] - p[0]) / l * h)); B_.append((z + (q[1] - p[1]) / l * h, y - (q[0] - p[0]) / l * h))
    return path(A_ + B_[::-1], .05)


M['lacquer'] = dict(col=lin(47, 26, 20), ro=.60, wave=(.006, 4), tone=.10, wear=.6, dirt=.6, under='poly', scr=.5, micro=(0, .1, .1)); PLAIN.add('lacquer')


def sledge():
    """oni crusher: a head forged of black iron, still split by the heat inside it; ground face, a horn for a spike, two more at the corners; crimson lacquered bands, an eight-sided haft with straps up to the head, a leather strip wound over the hands' place"""
    g = Gun('m_sledge'); A = g.add; HZ = -450.0; iron = dict(col=lin(50, 48, 49), me=.46, ro=.55, own=True, wear=.6, chip=1.8, scr=1.1, dirt=.8)
    bd = octa('y', [(-113.4, 34, 38, 11.5), (-110, 38, 42, 13), (-105, 40, 44, 14), (-94, 43, 47, 15), (-82, 41, 45, 14), (-61, 31, 37, 10), (-46, 33, 40, 11), (-36, 34, 41, 12), (30, 34, 41, 12), (44, 25, 31, 9), (47, 21, 27, 8)], r=2.2).warp(lambda x, y, z: (x, y, z - HZ), 'tohead', [-43, -113.4, HZ - 47], [43, 47, HZ + 47])
    t_ = lambda y: mx.clip((y - 36) / 95, 0, 1); sq = [(36 + 95 * i / 16, 20 * (1 - i / 16) ** .82 + .7, 26 * (1 - i / 16) ** .85 + .8, (20 * (1 - i / 16) ** .82 + .7) * .55) for i in range(17)]
    sp = octa('y', sq, r=.9, k=.72, bend=lambda y: -36 * t_(y) ** 2.4).warp(lambda x, y, z: (x, y, z - HZ), 'tohead', [-21, 36, HZ - 40], [21, 131, HZ + 27]); hd = bd.fuse(sp, 4.0)
    hn = []
    for s in (1, -1): q = cubic((24, 24), (58, 30), (72, 54), (60, 88), 14); hn.append(F(1.0, *[cap((s * a[0], a[1], HZ + 3), (s * b[0], b[1], HZ + 3), 12.5 * (1 - i / 14) ** .75 + .7, 12.5 * (1 - (i + 1) / 14) ** .75 + .7) for i, (a, b) in enumerate(zip(q, q[1:]))]))
    # splits on both cheeks, deep enough to see the heat at the bottom only
    cr = [crack([(HZ + 27, 19), (HZ + 12, 6), (HZ + 14, -6), (HZ + 2, -16), (HZ - 8, -33)], 3.6, 3), crack([(HZ + 12, 6), (HZ - 8, 11), (HZ - 27, 17)], 2.6, 4), crack([(HZ + 13, -5), (HZ + 26, -4)], 2.0, 5), crack([(HZ + 2, -16), (HZ - 13, -7), (HZ - 28, -4)], 2.3, 6), crack([(HZ - 2, -23), (HZ + 17, -27)], 1.9, 7), crack([(HZ - 6, -30), (HZ - 9, -52), (HZ + 1, -68), (HZ - 6, -90)], 3.4, 8), crack([(HZ + 1, -68), (HZ + 16, -76), (HZ + 24, -88)], 2.4, 9)]      # it runs on under the band, toward the face: seen from the guard too
    cu = U(*[ext(o, 'x', -60, 60, .05) for o in cr]); deep = lambda d, nm: S(lambda p, i=bd.grow(-d): -i.f(p), bd.lo, bd.hi, D._key(nm, bd.key, d)); hc = hd.cut(cu & deep(4.2, 'cr1c'), .9); em = U(*[ext(o, 'x', -60, 60, .05) for o in cr]).grow(.1) & bd.grow(-2.5) & deep(4.7, 'cr2c')
    nc = [near([(z, y) for z, y in c]) for c in ([(HZ + 27, 19), (HZ + 12, 6), (HZ + 14, -6), (HZ + 2, -16), (HZ - 8, -33)], [(HZ + 12, 6), (HZ - 8, 11), (HZ - 27, 17)], [(HZ + 2, -16), (HZ - 13, -7), (HZ - 28, -4)], [(HZ - 6, -30), (HZ - 9, -52), (HZ + 1, -68), (HZ - 6, -90)], [(HZ + 1, -68), (HZ + 16, -76), (HZ + 24, -88)])]
    burnt = lambda P, N, c: .75 * ss(7.5, 1.5, np.min([f(P) for f in nc], 0) + 1.6 * c['mi']) * ss(.6, .9, np.abs(N[:, 0]))
    face = lambda P, N, c: ss(-104, -108.5, P[:, 1] + .5 * c['mi']); worn = lambda P, N, c: .45 * ss(-86, -95, P[:, 1] + 3 * c['mi'])
    tipw = lambda P, N, c: .7 * ss(98, 122, P[:, 1] + 5 * c['mi']) * (np.abs(P[:, 0]) < 14)
    A('head', hc, 'phos', fine=hc.bump(lambda x, y, z: (-1.15 * forge(x + z * .4, y, z - x * .5, .36) - .22 * forge(x - z * .3, y, z + x * .4, .9)) * smooth((y + 98) / 8), 'onihammer3'), h=.42, tol=.075, dens=1.1, sang=.12, **iron, smear=[(lambda P, N, c: .4 * ss(.1, .8, c['mi'] + .8 * c['lo']) * (P[:, 1] > -90), lin(86, 72, 62), .62, .2), (lambda P, N, c: .80 * ss(.74, 1.02, c['e'] + .20 * c['mi'] + .12 * c['fi']) * (P[:, 1] > -104), lin(118, 115, 110), .34, .58), (burnt, lin(26, 17, 14), .82, .06), (lambda P, N, c: .95 * ss(4.2, 2.6, np.min([f(P) for f in nc], 0)) * ss(.75, .45, np.abs(N[:, 0])), lin(142, 36, 12), .70, .0), (lambda P, N, c: .55 * ss(.25, .9, c['fi'] + .4 * c['lo']) * (P[:, 1] > -96), lin(27, 25, 26), .72, .25), (worn, np.array([.34, .335, .32]), .36, .60), (face, np.array([.30, .29, .275]), .36, .60), (lambda P, N, c: .6 * ss(.2, .8, c['mi'] + .5 * c['fi']) * face(P, N, c), lin(70, 66, 62), .52, .5), (tipw, np.array([.30, .29, .28]), .36, .6)],
      cuts=[('y-', (-26, HZ - 20), (10, HZ - 5), .5, 1.6), ('y-', (-8, HZ + 24), (28, HZ + 10), .4, 1.3), ('y-', (4, HZ - 34), (20, HZ - 22), .5, 1.8), ('x-', (HZ - 30, -86), (HZ + 6, -92), .4, 1.2), ('x+', (HZ - 10, -90), (HZ + 30, -84), .4, 1.2)])
    A('embers', em, 'lamp', h=.4, tol=.16)
    for s, h in zip((1, -1), hn): A(f'horn{s}', h, 'fit', fine=h.bump(lambda x, y, z: -(.34 + .16 * mx.sin(y * .37 + 1)) * mx.maximum(0, mx.cos(y * .98 + mx.abs(x) * .50 + 1.5 * mx.sin(y * .19 + mx.abs(x) * .11))) ** 2 * smooth((mx.abs(x) - 50) / 5) * smooth((80 - y) / 14), 'hornrings2'), h=.32, tol=.11, col=lin(58, 44, 34), me=.10, ro=.48, own=True, chip=.8, smear=[(lambda P, N, c: .9 * ss(48, 82, P[:, 1] + 5 * c['mi']), lin(186, 170, 140), .38, 0), (lambda P, N, c: .45 * ss(.35, .9, np.sin(np.arctan2(P[:, 2] + 450, np.abs(P[:, 0]) - 50) * 11 + 1.5 * c['mi'])), lin(40, 30, 24), .55, 0)])
    for s in (1, -1):      # iron socket the horn is driven into
        q = cubic((24, 24), (58, 30), (72, 54), (60, 88), 14); a, b = q[1], q[4]; A(f'socket{s}', F(1.2, cap((s * a[0], a[1], HZ + 3), (s * b[0], b[1], HZ + 3), 16.0, 13.2)).cut(ball(s * (b[0] + 11), b[1] + 7, HZ + 3, 13.5), .8), 'phos', h=.32, tol=.09, **iron)
    lac = dict(h=.32, tol=.07, dens=1.2, smear=[(lambda P, N, c: .85 * ss(.45, .8, c['e'] + .3 * c['mi']), lin(72, 68, 64), .42, .55), (lambda P, N, c: .50 * ss(.0, .7, c['mi'] + .5 * c['lo']), lin(36, 19, 15), .66, 0), (lambda P, N, c: .8 * ss(.52, .60, c['fi'] * .7 + .35 * c['mi']), lin(33, 28, 26), .66, .4)]); stud = lambda ax, at, a, b, r: lathe([(min(a, b), r, .9 if a > b else .1), (max(a, b), r, .9 if b > a else .1)], ax, at)
    for n, (y0, y1, a, b, c) in enumerate(((-58.4, -46.6, 35.6, 42.6, 11.8), (19.6, 31.4, 36.4, 43.4, 12.6))):
        q = octa('y', [(y0, a, b, c), (y1, a, b, c)], r=1.0, k=1).warp(lambda x, y, z: (x, y, z - HZ), 'tohead', [-a, y0, HZ - b], [a, y1, HZ + b]); q = q.cut(octa('y', [(y0 - 3, a - 5, b - 6, c), (y1 + 3, a - 5, b - 6, c)], r=.3, k=1).warp(lambda x, y, z: (x, y, z - HZ), 'tohead', [-a, y0 - 3, HZ - b], [a, y1 + 3, HZ + b]), .1); A(f'band{n}', q, 'lacquer', **lac); y = (y0 + y1) / 2
        for s in (1, -1):
            for d in (-23, 0, 23) if n else (-22, 22): A(f'stud{n}{s}{d}', stud('x', (y, HZ + d), s * (a - 2), s * (a + 2.4), 3.3), 'steel', h=.26, chip=.8)
            for x in (-17, 17): A(f'nail{n}{s}{x}', stud('z', (x, y), HZ + s * (b - 2), HZ + s * (b + 2.4), 3.3), 'steel', h=.26, chip=.8)
    # haft
    o8 = lambda r: path([(r * math.cos(math.pi * (i / 4 + .125)), r * math.sin(math.pi * (i / 4 + .125))) for i in range(8)], .7); ha = ext(o8(16.2), 'z', -432, 64, .4)
    for i in range(5): ha = ha.cut(box(-20, 20, 14.3, 22, -104 - i * 5.2, -102.6 - i * 5.2, .2), .25)      # five gates
    A('haft', ha, 'fit', fine=ha.bump(lambda x, y, z: -.30 * forge(x * 1.2, y, z, .42) * smooth((-70 - z) / 8), 'hafthammer'), h=.4, tol=.07, col=lin(40, 39, 41), me=.48, ro=.50, own=True, wear=.8, chip=1.0, scr=1.1, dirt=.5, smear=[(lambda P, N, c: .35 * ss(.1, .8, c['mi'] + .7 * c['lo']), lin(88, 74, 62), .56, .3), (lambda P, N, c: .5 * ss(-190, -120, P[:, 2] + 14 * c['mi']) * ss(-66, -80, P[:, 2]), lin(78, 75, 71), .34, .55)], cuts=[('x-', (-150, 3), (-190, -4), .3, 1.1), ('x+', (-220, -3), (-260, 4), .3, 1.1), ('x-', (-345, -2), (-362, 3), .3, 1.0)])
    for n, st in (('collar', [(-409, 19, 19, 10.8), (-403, 21.4, 21.4, 12.2), (-380, 21.4, 21.4, 12.2), (-371, 18.2, 18.2, 10.4)]), ('band', [(-333, 18.7, 18.7, 10.7), (-317, 18.7, 18.7, 10.7)]), ('ring front', [(-67, 18.2, 18.2, 10.4), (-65, 19.5, 19.5, 11.2), (-59, 19.5, 19.5, 11.2), (-57, 18.5, 18.5, 10.6)]), ('ring rear', [(56, 18.5, 18.5, 10.6), (58, 19.5, 19.5, 11.2), (62, 19.5, 19.5, 11.2), (64, 18.5, 18.5, 10.6)])): A(n, octa('z', st, r=.8, k=.9), 'lacquer', **lac)
    for s in (1, -1):
        A(f'strap{s}', exc(path([(-406, 5.6), (-262, 5.6), (-250, 0), (-262, -5.6), (-406, -5.6)]), 'y', s * 16.3 - 2, s * 16.3 + 2, .5), 'fit', h=.3, tol=.06, col=lin(46, 44, 45), me=.50, ro=.46, own=True, chip=1.2)
        for z in (-268, -298, -356): A(f'rivet{s}{z}', stud('y', (z, 0), s * 16.7, s * 19.9, 2.7), 'steel', h=.24, chip=.8)
        A(f'side rivet{s}', stud('x', (0, -325), s * 16.7, s * 20.5, 2.7), 'steel', h=.24, chip=.8)
    # a strip of hide wound over a sleeve, each turn lying on the one before
    P_ = 11.6
    def f(p): x, y, z = p; u = z / P_ + mx.arctan2(y, x) / (2 * math.pi); q = u - mx.floor(u); h = 1.7 * (1 - mx.abs(2 * q - 1) ** 7) + 1.1 * mx.minimum(q / .86, (1 - q) / .14) - .6; return mx.maximum((hyp(x, y) - 16.2 - h) * .7, mx.maximum(-56.8 - z, z - 57.2))
    wr = S(f, [-19, -19, -56.8], [19, 19, 57.2], 'oniwrap4'); A('wrap', wr, 'leather', col=lin(33, 23, 18), h=.36, tol=.13, dens=1.25, dirt=.8, hand=lambda P, N: .8 * ss(52, 14, np.abs(P[:, 2])), smear=[(lambda P, N, c: .35 * ss(-.1, .6, c['lo'] + .4 * c['mi']), lin(34, 21, 17), .42, 0), (lambda P, N, c: .35 * ss(.5, .9, c['e']), lin(92, 62, 44), .6, 0)])
    pm = octa('z', [(63, 17.4, 17.4, 9.8), (70, 21, 21, 12), (82, 21, 21, 12), (88.5, 16.4, 16.4, 9.4), (91.5, 8.4, 8.4, 4.8), (106, .9, .9, .4)], r=.9, k=.72); A('pommel', pm, 'phos', fine=pm.bump(lambda x, y, z: -.25 * forge(x, z, y, .8), 'pmham'), h=.32, tol=.07, **iron)
    g.marks.append(Mark('head', (0, -4, HZ - 41), (-1, 0, 0), (0, 1, 0), size=(40, 40), items=[('t', '鬼', 0, 6, 19, 'jp'), ('t', '砕', 0, -14, 19, 'jp')], depth=.5, fill=(.03, .025, .025), keep=.9))
    u = g.use; u('touch', (0, -112, HZ), r=46, only='head'); u('touch', (0, 128, HZ - 34), r=18, only='head'); u('touch', (0, 0, 88), r=22, only='pommel'); u('hand', (0, 0, -50), (0, 0, 50), r=24, only='wrap'); u('dust', (0, -40, HZ), r=50, k=.5); u('dust', (0, 0, -400), r=26, k=.6)
    g.at = {'tip': (0, -120.0, HZ)}; return g


# ------------------------------------------------------------------------------------------------ HX-9
def hotblade():
    """heated breaching blade: dark ceramic round a segmented core, the last 9 mm of the edge at working heat, a finned steel housing that keeps it from the hand, ribbed rubber, a screwed-in cell"""
    g = Gun('m_hotblade'); A = g.add; tip = (-296.0, 6.0); top = curve((-60, 18.5), (-206, 20.5), (-256, 15.5), tip); low = curve((-84, -15.0), (-226, -19.5), ('q', (-264, -19.0), tip)); clip = curve((-150, 60), (-208, 20.5), (-256, 14.9), tip)
    bl = ground(path([*top, *low[::-1], (-60, -14.2)], .05), [(-60, -14.2), *low], 80, 3.6, 19.0, .9, .30, -66.0, 3.0, swedge=(clip, -60, 9.0, .7), taper=.80, hollow=.15)
    E_ = path([(-60, -14.2), *low, (tip[0], 80), (-60, 80)], .02); hot = lambda b, k: S(lambda p: -(E_.d(p[2], p[1]) + b), bl.lo, bl.hi, D._key(k, E_.key, b)); body = bl.cut(hot(8.5, 'hotz2'), .02); rim = bl.grow(-.05) & hot(8.55, 'hotz')
    seg = [ext(slot(-102 - i * 15.2, 6.7, -112 - i * 15.2, 6.7, 2.7), 'x', 1.5, 9, .2) for i in range(8)]
    for q in seg: body = body.cut(q, .5).cut(q.__class__(lambda p, f=q.f: f((-p[0], p[1], p[2])), [-9, q.lo[1], q.lo[2]], [-1.5, q.hi[1], q.hi[2]], D._key('flipx', q.key)), .5)
    A('core', U(*[ext(slot(-103 - i * 15.2, 6.7, -111 - i * 15.2, 6.7, 1.15), 'x', 1.2, 2.15, .1) for i in range(8)]).mir(), 'lamp', h=.3, tol=.12)
    for i in range(7): z = -106 - i * 16.4; body = body.cut(exc(path([(z, 12.2, .5), (z - 9.6, 12.2, .5), (z - 12.8, 15.6, .5), (z - 3.2, 15.6, .5)]), 'x', -20, 20, .05, .0).cut(box(-2.0, 2.0, -40, 40, -400, 0, .05), .05), .3)
    e = near([(-60, -14.2), *low]); B = lambda P, c: e(P) + 1.9 * c['mi'] + .6 * c['fi']
    A('blade', body, 'phos', col=lin(48, 48, 51), me=.36, ro=.50, own=True, h=.2, tol=.035, dens=1.35, wear=.5, chip=.9, scr=.7, dirt=.3, sang=.10, bevel=.35, smear=[(lambda P, N, c: .70 * ss(20, 15, B(P, c)), lin(40, 50, 82), .36, .50), (lambda P, N, c: .60 * ss(16.6, 14.4, B(P, c)), lin(66, 42, 72), .36, .50), (lambda P, N, c: .75 * ss(14.4, 12.4, B(P, c)), lin(112, 80, 44), .36, .50), (lambda P, N, c: .92 * ss(11.8, 9.8, B(P, c)), lin(26, 18, 16), .62, .20), (lambda P, N, c: .28 * ss(.2, .8, c['mi'] + .5 * c['lo']) * (P[:, 1] > 3), lin(94, 95, 98), .40, .40)], cuts=[('x-', (-216, 1), (-240, 9), .2, .8), ('x+', (-120, 0), (-150, 2), .2, .8)])
    A('hot edge', rim, 'lamp', part='edge', h=.3, tol=.05)
    gp = [(-54, 19.5, 2), (-62, 27.5, 3), (-84, 24.5, 3), (-92, 16.5, 2), (-92, -13.5, 2), (-84, -26.5, 3), (-66, -32.5, 4), (-56, -21.5, 3)]; hs = exc(path(gp), 'x', -11.0, 11.0, 1.8, .8); gap = [-63.6, -68.6, -73.6, -78.6, -83.6]
    for z in gap:
        for s in (1, -1): hs = hs.cut(box(min(s * 6.3, s * 30), max(s * 6.3, s * 30), -40, 40, z - 1.25, z + 1.25, .3), .35)
    hs = hs.cut(ext(path([(-3.9, -17), (3.9, -17), (3.9, 20.5), (-3.9, 20.5)], .5), 'z', -100, -88.5, .1), .5)
    fin = dict(col=lin(88, 90, 95), me=.45, ro=.38, own=True, wear=.7, chip=1.0)
    A('housing', hs, 'phos', h=.28, tol=.05, dens=1.2, smear=[(lambda P, N, c: .55 * ss(-84, -91, P[:, 2] + .8 * c['mi']), lin(96, 74, 58), .40, .45), (lambda P, N, c: .35 * ss(-89.6, -91.6, P[:, 2]), lin(62, 66, 96), .36, .50)], **fin)
    A('housing light', U(*[box(6.0, 6.75, -11, 10, z - .75, z + .75, .15) for z in (gap[0], gap[2], gap[4])]).mir(), 'lamp', h=.3, tol=.12)
    for z, y in ((-58.6, 14.4), (-58.6, -16.4), (-88.6, 13.6), (-88.6, -11.6)):
        for s in (1, -1): A(f'screw{z}{y}{s}', hexs('x', (y, z), 1.9, s * 9, s * 11.75), 'steel', h=.16, chip=.8, lod=False)
    st = [(-55.5, 0, 0, 12.2, 15.0, 8.6), (-40, 0, 0, 12.8, 15.6, 9), (-10, 0, 0, 13.7, 16.7, 9.6), (18, 0, 0, 13.7, 16.7, 9.6), (44, 0, 0, 12.8, 15.6, 9), (52.6, 0, 0, 12.4, 15.2, 8.8)]; gr = loft('z', st, er=.4); inn = loft('z', [(z, x, y, a - 1.15, b - 1.15, r - .8) for z, x, y, a, b, r in st], er=.2); rz = (-7.0, 20.2)
    ribs = [z for i in range(14) for z in [-44.6 + i * 6.8] if min(abs(z - q) for q in rz) > 3.6]
    for z in ribs: gr = gr.cut(box(-40, 40, -40, 40, z - .85, z + .85, .1).cut(inn, .1), .6)
    for z in rz: gr = gr.cut(box(-40, 40, -40, 40, z - 2.5, z + 2.5, .1).cut(inn, .1), .2)
    dots = stipple(gr, lambda x, y, z: smooth((mx.abs(x) - 8) / 3), 'hxgrip', 1.7, .28)
    A('grip', gr, 'scale', fine=dots, col=lin(44, 45, 48), ro=.74, own=True, h=.32, tol=.09, dens=1.2, hand=lambda P, N: .8 * ss(44, 10, np.abs(P[:, 2])))
    full = loft('z', [(z, x, y, a + .25, b + .25, r) for z, x, y, a, b, r in st], er=.2)
    for z in rz:
        for d in (-1.75, 1.75): A(f'hoop{z}{d}', full & box(-40, 40, -40, 40, z + d - .72, z + d + .72, .1), 'phos', h=.2, tol=.05, lod=False, **fin)
        A(f'heat ring{z}', gr.__class__(lambda p, q=full: q.f(p) + .55, full.lo, full.hi, D._key('in55', full.key)) & box(-40, 40, -40, 40, z - 1.0, z + 1.0, .1), 'brass', h=.2, tol=.05, lod=False, **BRASS_)      # nothing glows where the hand is
    cp = oval('z', [(52.2, 12.8, 15.0, 0), (53.8, 14.4, 16.6, 0), (64.2, 14.4, 16.6, 0), (65.8, 12.8, 15.0, 0), (69.2, 12.6, 14.8, 0), (71.0, 10.6, 12.6, 0)], .6); cp = cp.cut(cyl('z', (0, 0), 6.4, 68.6, 80, .2), .4)
    for s in (1, -1): cp = cp.cut(box(min(s * 9.2, s * 20), max(s * 9.2, s * 20), -1.3, 1.3, 68, 80, .2), .3)      # for a coin
    A('cell cap', cp, 'phos', fine=cp.bump(lambda x, y, z: -.42 * smooth(mx.cos(mx.arctan2(y, x) * 30) * 1.6 - .2) * smooth((z - 54.6) / .5) * smooth((63.4 - z) / .5), 'coin'), h=.26, tol=.05, dens=1.2, **fin); A('cell light', cyl('z', (0, 0), 4.2, 67, 69.4, .3) , 'lamp', h=.35, tol=.12); A('cell ring', tube('z', (0, 0), 6.3, 4.7, 67, 70.2, .3), 'brass', h=.18, lod=False, **BRASS_)
    g.marks.append(Mark('blade', (-3.2, 7.0, -238), (0, 0, 1), (0, 1, 0), size=(24, 9), items=[('t', 'HX-9', 0, 1.3, 4.0, 'din'), ('t', '高温注意', 0, -2.6, 2.2, 'jp')], depth=.15, hires=False, fill=(.62, .60, .56), keep=.95))
    u = g.use; u('touch', (0, 27, -72), r=11, only='housing'); u('touch', (0, -31, -68), r=11, only='housing'); u('touch', (0, 0, 68), r=15, only='cell cap'); u('hand', (0, 0, -40), (0, 0, 40), r=20, only='grip'); u('dust', (0, 0, -73), r=16, k=.6)
    g.at = {'tip': (0, tip[1], tip[0])}; return g


# ------------------------------------------------------------------------------------------------ 氷柱
def tsurara():
    """what the ice grows out of: a steel collar and butt cut with frost flowers and rimed over, pale silk crossed on dark ray skin. The icicle and its crystals stay with the game (melee-models.js): they need to be seen through"""
    g = Gun('m_tsurara'); A = g.add; st_ = dict(own=True, col=np.array([.155, .185, .22]), ro=.36, me=.72, wear=.3, chip=.3, scr=.6); rime = [(lambda P, N, c: .30 * ss(.15, 1.5, c['mi'] * .45 + .55 * c['fi'] + 1.1 * ss(-54.5, -62, P[:, 2]) + 1.1 * ss(51.5, 58, P[:, 2])), lin(176, 192, 202), .66, .05)]
    flute = lambda x, y, z: -.34 * (.5 - .5 * mx.cos(mx.arctan2(y, x) * 28 + 1.3 * mx.sin(z * .9 + 2 * x))) ** 2      # run down like water that froze on its way
    cl = ext(sup(13.9, 17.8, 2.6), 'z', -59.6, -52.6, 1.5); cl = cl.fuse(ext(sup(12.2, 15.9, 2.6), 'z', -63.0, -58.5, .9), .6); A('collar', cl, 'satin', fine=cl.bump(lambda x, y, z: flute(x, y, z) * smooth((2.3 - mx.abs(z + 56)) / .8), 'rimec3'), h=.2, tol=.04, dens=1.4, smear=rime, **st_)
    A('collar ring', ext(sup(14.2, 18.1, 2.6), 'z', -53.2, -51.8, .4), 'polish', h=.18, own=True, col=np.array([.27, .30, .34]), ro=.26, me=.8, wear=.2, chip=0)
    core = loft('z', [(-52.4, 0, 0, 10.8, 14.2, 8.4), (-24, 0, 0, 10.6, 13.9, 8.3), (6, 0, 0, 10.8, 14.1, 8.4), (32, 0, 0, 10.8, 14.2, 8.4), (50, 0, 0, 10.8, 14.4, 8.4)], er=.3); node = lambda x, y, z: mx.maximum(0, mx.cos(z * 3.1) * mx.cos((y + mx.abs(x) * .4) * 3.1)) ** .5
    A('ray skin', core, 'fibre', fine=core.bump(lambda x, y, z: .30 * node(x, y, z), 'same3'), col=lin(60, 66, 72), ro=.50, h=.3, dens=1.3, dirt=.3, smear=[(lambda P, N, c: .6 * ss(.75, .25, np.maximum(0, np.cos(P[:, 2] * 3.1) * np.cos((P[:, 1] + np.abs(P[:, 0]) * .4) * 3.1))), lin(28, 38, 54), .5, 0)])
    wr = ito(core, 13.8, -51.6, 48.6, 8); A('silk', wr, 'leather', col=lin(44, 31, 25), ro=.58, h=.42, tol=.15, dens=1.35, smear=[(lambda P, N, c: .42 * ss(.62, .95, c['e'] + .3 * c['mi']), lin(96, 72, 54), .50, 0), (lambda P, N, c: .45 * ss(.0, .7, c['mi'] + .5 * c['lo']), lin(34, 22, 18), .74, 0)], dirt=.6, hand=lambda P, N: .75 * ss(40, 8, np.abs(P[:, 2])))
    for s, z in ((1, -20.3), (-1, 11.0)):      # a snow crystal under the silk
        q = U(*[cap((0, 0, 0), (0, 3.7 * math.sin(a), 3.7 * math.cos(a)), .62) for a in [math.pi / 3 * i for i in range(6)]], *[cap((0, 2.2 * math.sin(a), 2.2 * math.cos(a)), (0, 2.2 * math.sin(a) + 1.3 * math.sin(a + t), 2.2 * math.cos(a) + 1.3 * math.cos(a + t)), .42) for a in [math.pi / 3 * i for i in range(6)] for t in (1.0, -1.0)]); A(f'crystal{s}', q.warp(lambda x, y, z_, s=s, z=z: (x - s * 11.6, y, z_ - z), f'snow3{s}', [s * 11.6 - .7, -4.6, z - 4.6], [s * 11.6 + .7, 4.6, z + 4.6]), 'satin', h=.16, lod=False, **st_)
    bt = loft('z', [(48.2, 0, 0, 11.9, 15.4, 9), (49.6, 0, 0, 13.0, 16.6, 9.9), (55.6, 0, 0, 12.9, 16.4, 9.9), (57.8, 0, 0, 10.6, 13.8, 8.4)], er=.7); A('butt', bt, 'satin', fine=bt.bump(lambda x, y, z: flute(x, y, z) * smooth((2.0 - mx.abs(z - 52.8)) / .8), 'rimeb3'), h=.2, tol=.04, dens=1.4, smear=rime, **st_); A('butt ring', ext(sup(13.4, 17.0, 2.6), 'z', 48.4, 49.8, .4), 'polish', h=.18, own=True, col=np.array([.27, .30, .34]), ro=.26, me=.8, wear=.2, chip=0)
    u = g.use; u('hand', (0, 0, -30), (0, 0, 40), r=18, only='silk')
    g.at = {'tip': (0, 0.0, -316.0)}; return g
