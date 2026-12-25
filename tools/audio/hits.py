"""Bullets landing and passing, glass, cases on the floor, blades."""
from kit import *
from guns import nwave, shot, lock, soft4

_ev = ev


def ev(path, i=None, **k):        # layers of an impact start on the same blow
    y = _ev(path, i, **k)
    return snap(y) if i is not None else y


SSE = SRC + '/sse/'
BFH = r'75-cc0-breaking-falling-hit-sfx/bfh1_'


def S(pat):
    f = sorted(x for x in glob.glob(SSE + '*.wav') if re.search(pat, x, re.I))
    if not f:
        raise FileNotFoundError(pat)
    return f[0]


HIT = [(.006, 0), (.03, -6), (.08, -15), (.16, -27), (.3, -44), (.5, -62)]      # a blow is over quickly
RING = [(.006, 0), (.03, -5), (.1, -13), (.25, -25), (.5, -44)]


def settle(x, t0, rate_):
    """from t0 on the sound dies away at least this fast (dB/s) — no recording is allowed to stop dead"""
    return x * amp(-rate_ * np.maximum(0, np.arange(len(x)) / SR - t0))


def slap(seed, f0=900, dur=.02):
    """the instant of the strike: a 2 ms broadband tick"""
    return hp(noise(dur, seed), f0, 1) * expdec(dur, .006, .0001)


def dust(seed, dur, f0, f1, t60, grain=0):
    """fine debris: noise with random grains"""
    x = bp(noise(dur, seed), f0, f1, 1)
    if grain:
        r = rng(seed + 1)
        g = np.zeros(len(x))
        for _ in range(grain):
            a = int(r.random() ** 1.6 * dur * SR * .9)
            m = int(r.uniform(.0015, .008) * SR)
            g[a:a + m] += (r.uniform(.3, 1) * np.exp(-np.linspace(0, 5, m)))[:len(g[a:a + m])]
        x = x * (g + .06)
    return x * expdec(dur, t60, .001)


ROCK = lambda i: [lambda: ev(F(381155), 0, maxd=.4), lambda: ev(F(381156), 0, maxd=.4), lambda: ev(P(BFH + 'rock_hit_01'), 0, maxd=.4), lambda: ev(P(BFH + 'rock_breaking_02'), 0, maxd=.4)][i % 4]()


def chips(seed, dur, t0, t1, n, top=0, fall=14):
    """fragments of the wall: tiny stones, each its own pitch"""
    r = rng(seed)
    parts = []
    for k in range(n):
        u = ((k + r.random()) / n) ** 1.25
        y = hp(rate(ROCK(int(r.integers(4))), r.uniform(2.2, 4.2)), 1500, 1)[:int(.03 * SR)]
        parts.append((fade(y, .0003, .018), (t0 + (t1 - t0) * u) * 1000, top - fall * u + r.uniform(-7, 2)))
    return lay(*parts, dur=dur)


@recipe('hit/hit_concrete', 6)
def f(i):       # crack of the surface, then chips and grit for a third of a second
    r = rng(i + 10)
    rock = rate(ROCK(i), r.uniform(1.25, 1.6))
    x = lay((slap(i, 1200), 0, -1), (sat(rock * 2, 1.5), .6, -2), (thump(.1, 230, 115, .008, .05, 1.4, .0005), .4, -10), dur=.5)
    x = contour(x, HIT, .8, 4, 18, 8, .004)
    x = lay((x, 0, 0), (dust(i + 20, .5, 2000, 9500, .16, 40), 7, -5), (chips(i + 60, .5, .02, .40, 30), 0, -5), dur=.52)
    return finish(settle(match(x, (-34, -20, -14, -10.5, -9, -7.5, -5.6, -5.4, -9), .2, 9, 3, .8), .07, 75), .5, .0003, .2, hpf=70)


STEEL = [(.006, 0), (.03, -5), (.08, -11), (.16, -20), (.25, -31), (.4, -52), (.6, -70)]
PLATE = [386113, 386114, 386111]        # a hammer on 3 mm steel (CC0): the ring of a real plate


@recipe('hit/hit_metal', 7)
def f(i):   # the strike, then what says "metal": a real plate and a steel target ringing at uneven pitches, another pitch on every take; hardly any low end
    r = rng(i + 40)
    s = [lambda: ev(F(267893), 0, maxd=.5), lambda: ev(F(396940), 0, maxd=.5), lambda: ev(F(164562), 0, maxd=.5), lambda: ev(P(r'33-metal-clang.*cast_iron_clangs/'), 0, maxd=.5),
         lambda: ev(P(r'100-CC0-wood-metal-SFX/metal_hit_01'), 0, maxd=.5), lambda: ev(P(BFH + 'metal_hit_03'), 0, maxd=.5), lambda: ev(F(319529), 0, maxd=.5)][i]()
    s = contour(rate(hp(s, 220, 2), r.uniform(1.0, 1.3)), HIT, .7, 0, 20, 8, .004)
    t = _ev(S(r'shooting_gallery_hitting_metal'), [1, 2, 3, 5, 7, 10, 12][i], -18, .3, maxd=.95)
    t = snap(hp(t, 700, 2), -8, .002)
    pl = snap(n1(hp(src(F(PLATE[i % 3]), 0, .72), 420, 2)), -8, .001)
    pl = rate(pl, [.62, .80, 1.05, .70, .92, .55, 1.22][i])                    # thick or thin sheet
    fr = np.sort(np.array([1, 1.58, 2.13, 2.74, 3.62, 4.71]) * [700, 1180, 890, 1500, 1010, 800, 1330][i] * r.uniform(.94, 1.06, 6))
    ring = modal(np.concatenate([fr, fr * r.uniform(1.004, 1.011, 6)]), np.tile(r.uniform(.10, .22, 6) * (1200 / fr) ** .35, 2), np.tile(r.uniform(.35, 1, 6), 2) * np.repeat([1, .6], 6), .8, i)
    f2 = np.sort(r.uniform(*[(1900, 3600), (2900, 5600), (2100, 4300), (3300, 6200), (2400, 5000), (1800, 3900), (3000, 5400)][i], 5))                                     # the part of the ring that carries: 2-5 kHz, gone after a quarter of a second
    high = modal(np.concatenate([f2, f2 * r.uniform(1.003, 1.008, 5)]), np.tile(r.uniform(.14, .21, 5), 2), np.tile(r.uniform(.5, 1, 5), 2) * np.repeat([1, .55], 5), .6, i + 20)
    x = lay((slap(i + 5, 2200), 0, -1), (sat(n1(s) * 1.8, 1.5), .3, -4), (t, .3, -4), (sat(pl * 1.5, 1.3), .3, -1), (ring, .3, -6), (high, .3, -3.5), dur=.85)
    x = match(x, (-60, -46, -34, -20, -11, -6.5, -4, -6, -11.5), .3, 10, 3, .7)
    return finish(settle(contour(x, STEEL, .8, 3, 24, 10, .004), .12, 60), .5, .0003, .2, hpf=230)


SPLIT = [(403642, .115, .32), (403643, .10, .34), (403644, .14, .28), (403645, .11, .27), (183453, .98, .34), (183450, 1.36, .34)]      # dry wood breaking (CC0)


@recipe('hit/hit_wood', 6)
def f(i):       # the hole, then the board splits: a handful of dry cracks and splinters
    r = rng(i + 70)
    L = PP(r'35-wooden.*wood_impact')
    s = ev(L[(i * 5) % len(L)], 0, maxd=.35)
    b = ev(P(r'100-CC0-wood-metal-SFX/wood_hit_0*%d' % (1 + i % 3)), 0, maxd=.3)
    k, a, d = SPLIT[i]
    q = fade(hp(src(F(k), a, d), 350, 1), .001, .2)
    q2 = fade(hp(src(F(SPLIT[(i + 2) % 4][0]), .30, .12), 900, 1), .002, .05)
    x = lay((slap(i + 9, 1400), 0, -4), (sat(rate(n1(s), r.uniform(1.0, 1.2)) * 1.4, 1.2), .3, -1), (n1(b), .3, -4), (rate(n1(q), r.uniform(.95, 1.2)), 4 + 4 * r.random(), -2), (rate(n1(q2), r.uniform(1.1, 1.5)), 95 + 50 * r.random(), -12), (dust(i + 80, .4, 900, 8000, .6, 30), 14, -17), (modal(np.array([262, 418, 655]) * r.uniform(.88, 1.14), [.085, .07, .05], [1, .8, .5], .2, i + 88), .3, -4), dur=.45)
    x = match(contour(x, [(.006, 0), (.03, -4), (.08, -10), (.16, -20), (.3, -36), (.45, -55)], .6, 3, 16, 8, .004), (-30, -16, -8.5, -4.6, -5.6, -8.6, -9.8, -11.5, -15.5), .2, 8, 3, .75)
    return finish(settle(x, .10, 130), .45, .0003, .2)


@recipe('hit/hit_dirt', 6)
def f(i):
    r = rng(i + 100)
    T = best(F(278930), 6, maxd=.4) + best(F(278931), 6, maxd=.4)
    s = rate(T[(i * 2) % len(T)], r.uniform(1.2, 1.5))
    x = lay((slap(i + 13, 500), 0, -8), (thump(.14, 170, 70, .011, .075, 1.5, .0008), .3, -1), (lp(n1(s), 5200, 1), .5, -4), (dust(i + 110, .5, 700, 5200, .34, 34), 16, -11))
    return finish(match(x, (-19, -8, -6, -7, -9, -10, -11.5, -14, -18), .2, 8, 3, .7), .52, .0005, .26)


@recipe('hit/hit_snow', 4)
def f(i):
    T = best(F(382275), 6, maxd=.4)
    x = lay((thump(.13, 150, 65, .012, .07, 1.3, .001), 0, -2), (rate(T[i % len(T)], 1.3), .5, -3), (dust(i + 130, .4, 1200, 7000, .26, 12), 10, -14))
    return finish(match(x, (-20, -9, -7, -7.5, -8.5, -9, -9.5, -11, -14), .2, 8, 3, .7), .42, .0008, .22)


@recipe('hit/hit_water', 4)
def f(i):
    y = ev(P(r'40-cc0-water-splash-slime-sfx/splash_0*%d\.' % (2 + i)), 0, maxd=.7)
    x = lay((slap(i + 17, 700), 0, -9), (rate(y, 1.15), .5, 0), (thump(.12, 190, 80, .01, .06, 1.2, .001), .5, -7))
    return finish(x, .7, .0006, .35)


@recipe('hit/hit_flesh', 6)
def f(i):   # a wet slap over a dull body blow; no gore for its own sake
    r = rng(i + 150)
    a = PP(r'40-wet-towel.*wet_towel_on_body')
    b = PP(r'37-hitspunches.*hits/')
    s, h = ev(a[(i * 6) % len(a)], 0, maxd=.3), ev(b[(i * 5) % len(b)], 0, maxd=.3)
    x = lay((slap(i + 21, 1500), 0, -17), (lp(sat(rate(n1(s), r.uniform(.90, 1.08)) * 1.7, 1.4), 4200, 1), .8, -2), (lp(n1(h), 1100, 1), .4, 0), (thump(.14, 165, 72, .012, .075, 1.6, .0016), .2, -2))
    return finish(match(contour(x, HIT, .7, 4, 18, 8, .004), (-20, -7, -4.6, -5.4, -8.8, -12, -15.5, -20, -27), .18, 10, 3, .85), .30, .0009, .14)


@recipe('hit/hit_armor', 5)
def f(i):   # ceramic plate under cloth: a hard crack without ring
    r = rng(i + 170)
    p = ev(P(r'impactPlate_heavy_00%d' % i), 0, maxd=.25)
    k = rate(ROCK(i), 1.7)
    x = lay((slap(i + 25, 1800), 0, -3), (n1(p), .2, -2), (hp(n1(k), 500, 1), .3, -4), (thump(.1, 230, 110, .008, .045, 1.5, .0005), .2, -9), (modal([690, 1120, 3350, 4700], [.030, .024, .016, .012], [.8, 1, .7, .5], .08, i + 5), .2, -5), (dust(i + 180, .12, 2500, 9000, .07, 10), 4, -12))
    dry = [(.004, 0), (.015, -8), (.035, -18), (.07, -31), (.13, -52)]
    return finish(match(contour(x, dry, .9, 2, 24, 6, .003), (-34, -19, -13, -10, -6.6, -5.8, -5.6, -7.6, -11.5), .12, 10, 3, .85), .20, .0003, .09)


@recipe('hit/hit_block', 4)
def f(i):   # round stopped: thin clank
    m = ev(P(r'impactMetal_medium_00%d' % i), 0, maxd=.3)
    p = ev(P(r'impactPlate_medium_00%d' % i), 0, maxd=.25)
    x = lay((slap(i + 31, 2200), 0, -4), (rate(n1(m), 1.12), .2, -1), (n1(p), .2, -4))
    return finish(match(contour(x, HIT, .8, 4, 18, 8, .004), (-32, -19, -12, -8, -6.5, -6.5, -7.5, -10, -14), .15, 8, 3, .6), .28, .0003, .14)


@recipe('hit/hit_helmet', 4)
def f(i):   # the clear "tock" that says: head
    r = rng(i + 190)
    p = ev(P(r'impactPlate_light_00%d' % i), 0, maxd=.3)
    f0 = [1580, 1690, 1500, 1630][i]
    ring = modal([f0, f0 * 1.006, f0 * 1.71, f0 * 2.63, f0 * 3.9], [.21, .17, .13, .08, .05], [1, .5, .6, .4, .25], .34, i)
    x = lay((slap(i + 35, 1500), 0, -3), (n1(p), .2, -4), (ring, .3, -1), (thump(.09, 260, 150, .007, .04, 1.4, .0005), .2, -11))
    return finish(match(x, (-44, -29, -18, -13, -9, -3.4, -5.6, -9.5, -15), .15, 9, 3, .75), .34, .0003, .18, hpf=120)


# window panes in three sizes: real windows being smashed (all CC0), with single pieces reaching the floor afterwards.
SMALL_W, WINDOW, BIG_W = 163364, 112213, 155620
SMALL_AT = [(1.63, .95), (3.82, 1.1), (7.69, .8), (9.04, .8), (10.54, .7), (6.09, .65)]                 # start, length
WINDOW_AT = [(.03, 2.3), (2.88, 1.95), (5.13, 1.6), (7.03, 1.6), (8.98, 2.0)]
BIG_AT = [(.985, 1.5), (6.69, 1.45)]
CLINK = [44.665, 46.035, 47.675, 51.785, 53.105, 62.285, 67.565, 73.695, 30.125, 89.885, 95.635, 43.405]   # single pieces of glass in "many takes"
BREAKS = [233607, 233606, 203375, 203374, 199906]


FALLING = [(.03, 0), (.1, -7), (.3, -10.5), (.6, -14), (1.0, -19), (1.5, -31), (2.0, -48)]      # how a real window goes: the break, then the heap of pieces


def fall_off(y, t60, att=.0003):
    return y * expdec(len(y) / SR + .001, t60, att)[:len(y)]


def pane(clip, at, r=1.0, f0=70):
    y = snap(hp(src(F(clip), max(0, at[0] - .01), at[1]), f0, 2), -10, .002)
    return fade(rate(y, r), .0008, .12)


def pieces(seed, n, t0, t1, lo, hi, top=-9, fall=14):
    """pieces landing: many at first, then fewer and smaller ones; every third is a splinter with the very high tinkle"""
    r = rng(seed)
    parts = []
    for k in range(n):
        u = r.random() ** 1.4
        if k % 3 == 2:
            y = hp(src(F(BREAKS[int(r.integers(5))]), r.uniform(.22, .42), .13), 2500, 2)
            y = rate(fade(y, .001, .05), r.uniform(.9, 1.25))
        else:
            y = hp(rate(src(S('many_takes'), CLINK[int(r.integers(len(CLINK)))] - .003, .20), r.uniform(lo, hi)), 900, 1)
        parts.append((fall_off(y, r.uniform(.06, .22)), (t0 + (t1 - t0) * u) * 1000, top - fall * u + r.uniform(-5, 3)))
    return parts


@recipe('hit/glass_s', 4)
def f(i):       # a small pane: quick and bright
    x = lay((slap(i + 41, 2500), 0, -8), (pane(SMALL_W, SMALL_AT[i], [1.06, 1.0, 1.1, 1.04][i], 130), .3, 0), *pieces(i + 300, 7, .28, .85, 1.0, 1.6, -18))
    x = eq(x, ('low', 520, -8), ('peak', 900, -3, .8), ('high', 3500, 5))
    return finish(x, 1.2, .0004, .35, hpf=110)


@recipe('hit/glass', 5)
def f(i):       # an ordinary window, about 1.5 × 1.3 m
    x = lay((slap(i + 45, 2200), 0, -7), (pane(WINDOW, WINDOW_AT[i], 1.0, 80), .3, 0), (pane(SMALL_W, SMALL_AT[(i + 2) % 6], .92, 200), 1.5, -6), *pieces(i + 320, 12, .40, 1.45, .85, 1.45, -12))
    x = eq(contour(x, FALLING, .8, 3, 16, 45, .012), ('peak', 850, 3.5, .6), ('peak', 4800, -2, .7))
    return finish(x, 2.0, .0004, .55, hpf=70)


@recipe('hit/glass_l', 4)
def f(i):       # shop-front sized: weight first, then heavy pieces sliding and landing
    big = pane(BIG_W, BIG_AT[i % 2], [1.0, 1.0, .93, .94][i], 55)
    more = pane(WINDOW, WINDOW_AT[[1, 4, 0, 3][i]], [.90, .86, .84, .88][i], 80)
    x = lay((slap(i + 49, 1800), 0, -7), (big, .3, 0), (more, 5 + 3 * i, -4), (pane(WINDOW, WINDOW_AT[[2, 0, 4, 1][i]], .80, 160)[:int(1.1 * SR)], 520 + 60 * i, -13), *pieces(i + 340, 18, .5, 2.1, .7, 1.3, -12))
    x = contour(x, [(t * 1.35, g) for t, g in FALLING], .5, 3, 12, 60, .015)
    return finish(x, 2.7, .0004, .7, hpf=48)


@recipe('hit/ricochet', 6)
def f(i):
    p = S(r'machine_gun_ricochet') if i % 2 == 0 else S(r'rifle_ricochet')
    E = best(p, 8, -16, .5, .75, lo=.25)
    x = E[(i // 2) % len(E)]
    x = denoise(hp(x, 350, 2), None, 14)
    return finish(eq(x, ('peak', 3000, 2, .7), ('high', 9000, 3)), .8, .001, .5)


@recipe('hit/whiz', 10)
def f(i):
    """round passing the head: 1.5-3 ms of shock wave with all its highs (the ground answers inside it), a breath of nothing, then the air closing behind it: a rush whose
    centre falls from 4 to 1.2 kHz within 80 ms, 12-20 dB lower. Near, middling and wider misses."""
    r = rng(i + 230)
    w = [0, 1, 0, 2, 1, 0, 2, 0, 1, 0][i]                          # how wide the miss is
    T = r.uniform(.00020, .00026) * (1 + .3 * w)
    k, si = [('D_24', 0), ('D_23', 1), ('B_16', 0), ('M_24', 1), ('D_26', 0), ('B_15', 1)][i % 6]
    c = shot(k, si, .03)                                           # the same instant on a real range: its first three milliseconds
    c = fade(hp(c, 1500, 1)[:int(.0034 * SR)], .0001, .0014)
    n = int(.0034 * SR)
    burr = hp(noise(.0034, 270 + i), 2200, 1)[:n] * np.exp(-np.arange(n) / SR / .0011)          # leaves, ground, the head itself: the edge comes back many times within two milliseconds
    crack = lay((nwave(T, [.000014, .00003, .00006][w]), 0, 0), (c, .12, -4), (burr, .10, -5), (nwave(T * 1.2, .00004), r.uniform(.8, 1.3), -6 - w), (nwave(T * 1.3, .00006), r.uniform(1.6, 2.4), -9 - w), dur=.012)
    crack = soft4(eq(crack, ('high', 6000, [6, 3, -1.5][w])), 1.9, .4)             # the edge is rounded: it comes with every near miss, a needle would tire the ear
    m = int(.2 * SR)
    t = np.arange(m) / SR
    f0, f1 = r.uniform(2900, 4800) * (1 - .08 * w), r.uniform(850, 1600)
    ph = np.cumsum(f1 + (f0 - f1) * np.exp(-t / r.uniform(.016, .050))) / SR
    bw = r.uniform(420, 700)
    air = lp(noise(.2, 240 + i), bw, 2) * np.cos(2 * np.pi * ph) + lp(noise(.2, 260 + i), bw, 2) * np.sin(2 * np.pi * ph)
    dur = [.07, .16, .11, .19, .09, .14, .17, .08, .13, .10][i] * r.uniform(.92, 1.08)
    air = air * (1 - np.exp(-t / .003)) * np.exp(-t / (dur / 3.6)) * (1 + .35 * lp(noise(.2, 280 + i), 90, 1))
    x = lay((crack, .5, 0), (air, r.uniform(4.5, 7.5), [-10.5, -9, -8][w] + r.uniform(-2.5, 2)), dur=.2)
    return fade(norm(hp(x, 500, 1), -1), .0001, .06)


# cases -----------------------------------------------------------------------------------------------------------
BRASS = [(159003, 0), (159008, 0), (159005, 0), (159002, 0), (159004, 0), (159007, 0)]


def _floor(c):
    return {'concrete': 'hard', 'tile': 'hard', 'metal': 'metal', 'wood': 'wood'}.get(c, 'soft')


def case(i, kind, floor):
    k = {'brass': BRASS, 'rifle': [(158993, 0), (158997, 0), (337235, 0), (337235, 1)], 'shell': [(159004, 0), (159007, 0)]}[kind]
    a, e = k[i % len(k)]
    x = ev(F(a), e, gap=.5, maxd=.7, thr=-26)
    x = rate(x, {'brass': [.86, .74, 1.0, .80, .92, .68], 'rifle': [.66, .80, .58, .74], 'shell': [1.0, .9]}[kind][i % (6 if kind == 'brass' else 4 if kind == 'rifle' else 2)])      # the ring of a case sits at 7-10 kHz: every take its own pitch, none of them a whistle
    x = eq(x, ('high', 6500, -7), ('peak', 2600, 4, .6))
    x = hp(n1(x), 500 if kind != 'shell' else 220, 1)
    if kind == 'shell':        # plastic hull with a brass foot: a hollow tock, little ring
        hull = lay((modal([430 + 30 * i, 910, 1680], [.05, .035, .02], [1, .6, .3], .12, i), 0, 0), (modal([470, 980], [.04, .03], [1, .5], .1, i + 3), 118 + 20 * i, -7))
        x = lay((lp(rate(x, .72), 3600, 1), 0, -5), (hull, 0, 0))
    if floor == 'metal':
        x = lay((x, 0, 0), (modal([640, 1370, 2210, 3480], [.18, .14, .1, .07], [1, .7, .5, .3], .3, i), 0, -14))
    if floor == 'wood':
        x = lay((lp(x, 7000, 1), 0, 0), (thump(.05, 420, 260, .006, .03, 1), 0, -12))
    if floor in ('soft', 'dirt', 'grass'):
        x = fade(lp(x[:int(.16 * SR)], 2600, 1), 0, .12)
    if floor != 'soft':        # small and over at once: it must not cover a footstep
        x = contour(x, [(.004, 0), (.015, -8), (.04, -16), (.08, -26), (.15, -42), (.3, -66)], .9, 0, 40, 5, .003)
    return finish(x, .28 if floor != 'soft' else .16, .0006, .14 if floor != 'soft' else .1, hpf=150)


for _f in ('concrete', 'tile', 'metal', 'wood', 'soft'):
    recipe(f'case/case_brass_{_f}', 5)(lambda i, _f=_f: case(i, 'brass', _f))
    recipe(f'case/case_rifle_{_f}', 3)(lambda i, _f=_f: case(i, 'rifle', _f))
    recipe(f'case/case_shell_{_f}', 2)(lambda i, _f=_f: case(i, 'shell', _f))


# blades, throwing ----------------------------------------------------------------------------------------------------
def whoosh(y, pk, tail, lead=1.6, split=2200):
    """air parted by a blade. The game calls a swing 85 ms before the edge comes through (player.js) and plays it about a tenth faster: it has to swell until `pk` ms and be at its
    loudest and brightest there. The recordings begin at their peak: the way in is their own way out, turned round."""
    y = n1(y)
    e = np.sqrt(np.maximum(0, uniform_filter1d(y ** 2, int(.012 * SR))))
    i = int(np.argmax(e))
    n, o = int(pk * SR / 1000), int(.006 * SR)
    out = np.concatenate([y[i:], np.zeros(n + o)])
    q = np.arange(n + o) / n
    a = out[:n + o][::-1] * np.minimum(1, q) ** lead          # approach
    a[-o:] *= np.linspace(1, 0, o)
    b = out[:int(tail * SR)].copy()
    b[:o] *= np.linspace(0, 1, o)
    x = np.zeros(n + len(b))
    x[:n + o] += a[:len(x)]
    x[n:] += b
    t = (np.arange(len(x)) - n) / n
    k = np.exp(-(t / .55) ** 2)                               # bright only as long as it is fast
    return lp(x, split, 1) + (x - lp(x, split, 1)) * (.25 + .95 * k)


@recipe('blade/swing', 6)
def f(i):
    y = ev(P(r'Organic Wooshes/Swish %d\.' % (i + 1)), 0, gap=.6, maxd=.4, thr=-24)
    y = eq(hp(n1(y), 150, 1), ('low', 260, 3), ('peak', 5200, 2, .7))
    return finish(whoosh(y, 92, .2), .30, .004, .12, hpf=110)


@recipe('blade/balisong_swing', 5)
def f(i):   # a short thin blade, very quick: narrow, high, over at once; the pins of the loose handle tick in the middle of it
    y = ev(P(r'Organic Wooshes/Swish %d\.' % (1 + (i * 2 + 1) % 6)), 0, gap=.6, maxd=.4, thr=-24)
    y = eq(hp(rate(n1(y), [1.45, 1.6, 1.38, 1.7, 1.52][i]), 500, 1), ('peak', 4600, 4, .8), ('low', 700, -4))
    r = rng(i + 960)
    return finish(lay((whoosh(y, 98, .11, 2.4, 3000), 0, 0), (clack([9, 3, 10, 8, 5][i], r.uniform(1.3, 1.6), .012), 84 + r.uniform(-6, 6), -17), (handles(i + 965, .06, 1.1, .6), 86, -21), (glove(i, .09), 40, -20)), .20, .004, .06, hpf=300)


@recipe('blade/throw', 4)
def f(i):
    y = ev(P(r'Organic Wooshes/Twirl %d\.' % (i + 1)), 0, gap=.8, maxd=.42, thr=-24)
    G = best(F(405043), 14, -26, .1, .4)
    return finish(lay((n1(y), 0, 0), (lp(G[i * 3 % len(G)], 5000, 1), 0, -9)), .40, .006, .2, hpf=110)


@recipe('blade/stab', 5)
def f(i):
    a = PP(r'8-wet-squish.*impsplat')
    b = PP(r'37-hitspunches.*hits/')
    s, h = ev(a[i % len(a)], 0, maxd=.3), ev(b[(i * 7 + 2) % len(b)], 0, maxd=.25)
    sc = ev(P(r'Kitchen Knives/Small Knife - Scrape %d\.' % (1 + i)), 0, gap=.5, maxd=.12)
    x = lay((hp(n1(sc), 2000, 1), 0, -13), (sat(n1(h) * 1.6, 1.4), 6, -2), (n1(s), 12, -3), (thump(.1, 190, 85, .009, .05, 1.4, .0006), 6, -6))
    return finish(match(contour(x, HIT, .8, 4, 18, 8, .004), (-22, -9.5, -6.5, -6.5, -7.5, -8.5, -10, -12.5, -17), .18, 8, 3, .6), .34, .0008, .16)


@recipe('blade/stick', 3)
def f(i):   # a blade stops in wood and hums
    a = [S(r'arrow_being_shot_into_hard'), S(r'hard_arrow_thud'), S(r'machete')] if False else None
    w = ev(P(r'100-CC0-wood-metal-SFX/wood_hit_0*%d' % (4 + i)), 0, maxd=.25)
    f0 = [310, 345, 290][i]
    hum = modal([f0, f0 * 2.76, f0 * 5.4], [.35, .2, .1], [1, .6, .3], .5, i)
    return finish(lay((slap(i + 55, 1800), 0, -5), (n1(w), .3, 0), (hum, 2, -11), (thump(.08, 240, 120, .007, .04), .3, -6)), .55, .0005, .3)


@recipe('blade/pin', 3)
def f(i):   # ring pulled through, lever held
    y = ev(R('C_4'), [0, 3, 1][i], maxd=.12)
    c = best(F(138961), 6, -24, .12, .3)
    return finish(lay((hp(n1(c[i % len(c)]), 900, 1), 0, -3), (hp(n1(y), 700, 1), 60, 0)), .34, .001, .15, hpf=300)


@recipe('blade/bounce', 5)
def f(i):   # steel body on a hard floor
    m = ev(P(BFH + r'metal_falling_0*%d' % (1 + i)), 0, maxd=.4, gap=.3)
    x = lay((n1(m), 0, 0), (thump(.1, 260, 140, .008, .05, 1.3), .2, -6), (rate(ROCK(i), 1.4), .2, -9))
    return finish(match(contour(x, RING, .8, 4, 18, 8, .004), (-28, -13, -8, -7, -6.5, -7.5, -9.5, -12, -16), .2, 7, 3, .6), .42, .0005, .2)


@recipe('blade/bounce_soft', 3)
def f(i):
    T = best(F(278930), 5, maxd=.35)
    return finish(lay((thump(.13, 170, 82, .011, .07, 1.2, .001), 0, 0), (lp(n1(T[i]), 3500, 1), .5, -4)), .32, .001, .16)


# butterfly knife: two steel handles that swing on pins and strike each other, a latch. Everything is small, dry and held in a glove.
KNIFE = F(321811)                                    # a pocket knife flicked open, three times
SPRING = lambda n: P(r'Smol Mechanisms.*Spring Loaded Blade %d' % n)
SCISS = lambda n: P(r'Smol Mechanisms.*Jagged Scissors %d' % n)
CLACK = [(KNIFE, .149), (KNIFE, .519), (KNIFE, .806)]


def clack(n, sp=1.0, d=.09, f0=900):
    """steel on steel, one contact; n: 0-2 pocket knife, 3-7 spring blade, 8-10 scissors"""
    if n < 3:
        y = src(*(CLACK[n][0], CLACK[n][1] - .006, .17))
    elif n < 8:
        y = _ev(SPRING(n - 2), 0 if n != 6 else 1, thr=-9, gap=.06, maxd=.2)
    else:
        y = _ev(SCISS(n - 7), 0, thr=-6, gap=.05, maxd=.2)
    y = snap(rate(hp(n1(y), f0, 2), sp), -9, .0008)
    y = y[:int(d * 2.2 * SR)]
    return fade(n1(y) * expdec(len(y) / SR + .001, d * 1.6, .0001)[:len(y)], .0002, d * .5)


def handles(seed, d=.10, k=1.0, long=1.0):
    """what the two channels of steel sing for a moment after they meet: high, uneven, damped by the hand"""
    r = rng(seed)
    f = np.array([3350, 4480, 5870, 7450, 9300]) * k * r.uniform(.97, 1.03, 5)
    return modal(f, np.array([.050, .060, .048, .036, .026]) * long * r.uniform(.8, 1.2, 5), np.array([.5, 1, .8, .6, .35]) * r.uniform(.6, 1.2, 5), d, seed, .0002)


def turn(i, d, lo=700, hi=5200):
    """the air a swinging handle moves, and the glove that lets it turn"""
    y = ev(P(r'Organic Wooshes/Swish %d\.' % (1 + i % 6)), 0, gap=.6, maxd=.4, thr=-24)
    y = lp(hp(rate(n1(y), 1.7), lo, 1), hi, 1)[:int(d * SR)]
    return fade(n1(y), .3 * d, .5 * d)


def glove(i, d=.12):
    E = best(F(405043), 14, -26, .1, .5)
    return fade(lp(hp(n1(E[(i * 5 + 3) % len(E)]), 700, 1), 5200, 1)[:int(d * SR)], .02, d * .5)


def scrape(i, k=1.0, d=.09):
    return fade(n1(ev(P(r'Kitchen Knives/Small Knife - Scrape %d\.' % (1 + i % 5)), 0, gap=.5, maxd=.2)), .0004, .03) if k == 1 else rate(scrape(i, 1, d), k)


@recipe('blade/balisong_hit', 5)
def f(i):   # the thin blade goes through cloth and in: little weight behind it, a dry rip, a short wet note, and both handles jolt against the tang
    a, b = PP(r'8-wet-squish.*impsplat'), PP(r'37-hitspunches.*hits/')
    s, h = ev(a[(i + 2) % 5], 0, maxd=.2), ev(b[((i + 3) % 5 * 7 + 2) % len(b)], 0, maxd=.16)
    r = rng(i + 980)
    x = lay((hp(scrape(i + 2, 1.25), 2200, 1), 0, -8), (glove(i + 1, .08), 0, -10), (rate(sat(n1(h) * 1.5, 1.4), 1.18), 5, -3), (rate(n1(s), 1.15), 9, -4), (thump(.07, 230, 120, .007, .03, 1.3, .0006), 5, -9), (clack([3, 8, 5, 10, 4][i], r.uniform(1.1, 1.25), .022), 14 + 8 * r.random(), -10), (handles(i + 985, .08, 1.03, .7), 16, -18))
    return finish(match(contour(x, HIT, .8, 4, 18, 8, .004), (-28, -14, -9, -7.5, -6.5, -7, -8.5, -11, -16), .15, 8, 3, .6), .26, .0006, .11, hpf=90)


@recipe('blade/blade_hard', 5)
def f(i):   # the point skids off stone or plaster: a tick, a short scratch, grit
    r = rng(i + 1000)
    x = lay((clack([8, 3, 9, 5, 10][i], r.uniform(.9, 1.05), .030), .3, 0), (lp(rate(ROCK(i), 1.35), 7000, 1), .3, -1), (lp(hp(scrape(i, r.uniform(1.05, 1.2)), 1500, 1), 7500, 1), 5, -10), (thump(.05, 420, 240, .004, .02, 1.2, .0004), .3, -4))
    x = match(contour(x, HIT, .7, 4, 14, 8, .004), (-30, -17, -10, -7.5, -6, -6.5, -7.5, -10, -16), .14, 9, 3, .6)
    return finish(sat(n1(x) * 1.2, 1.1), .26, .0004, .1, hpf=160)


@recipe('blade/blade_metal', 5)
def f(i):   # steel on plate: bright, a thin ring that the hand stops
    r = rng(i + 1020)
    f0 = np.array([2150, 3480, 5230, 7600]) * [1, 1.07, .94, 1.13, .98][i]
    x = lay((clack([0, 5, 2, 4, 1][i], r.uniform(.95, 1.1), .045), .3, 0), (modal(f0, np.array([.22, .17, .11, .06]), np.array([.7, 1, .6, .35]), .34, i + 1025, .0002), .3, -9), (lp(hp(scrape(i + 1, 1.1), 2000, 1), 8000, 1), 6, -14), (thump(.05, 700, 420, .005, .02, 1.1, .0004), .3, -5))
    x = eq(match(x, (-40, -24, -14, -9, -6, -5, -6, -8, -15), .14, 8, 3, .5), ('high', 9000, -3))
    return finish(sat(n1(x) * 1.2, 1.1), .32, .0004, .14, hpf=220)


# The game calls these at the very moment something runs against its stop (melee-motion.js, _clack): one contact each, at once, with the little bounce the picture shows
# 0.1 s later. What sounds like a flourish is made of several calls; nothing here may come late or bring a movement of its own.
def bounce(i, k, lv, at=101):
    r = rng(i + 940)
    L, t, gap = [], at + r.uniform(-16, 14), r.uniform(44, 62)            # each bounce sooner than the one before, one to three of them; pivot and air join them up
    for j in range([2, 1, 3, 2, 1, 3][i % 6]):
        L.append((clack([9, 3, 8, 5, 10, 6][(i + 2 * j) % 6], k * r.uniform(1.15, 1.35) * (1 + .15 * j), .016 - .003 * j), t, lv - 5.5 * j + r.uniform(-2, 1.5)))
        t, gap = t + gap, gap * r.uniform(.48, .62)
    n = int(.17 * SR)
    q = np.arange(n) / SR
    rub = bp(noise(.17, i + 945), 1800, 6500, 1)[:n] * np.sin(np.pi * q / .17) ** 1.5 * (.6 + .4 * np.sin(2 * np.pi * r.uniform(17, 29) * q + r.uniform(0, 6)))
    return L + [(n1(rub), 12, lv - 5)]


@recipe('blade/balisong_flip', 6)
def f(i):   # the loose handle runs against the tang: "cha", light, two channels of steel a hair apart
    r = rng(i + 820)
    a, b = [(3, 0), (8, 5), (1, 4), (9, 2), (7, 8), (0, 10)][i]
    k = [1.0, 1.10, .93, 1.05, 1.16, .97][i]
    x = lay((clack(b, k * r.uniform(1.0, 1.12), .036), .5, 0), (clack(a, k * r.uniform(1.1, 1.25), .024), [9, 13, 7, 15, 11, 10][i] + r.uniform(-1, 1), [-5, -3, -7, -4, -6, -3][i]), (handles(i + 830, .13, k, 1.7), .5, -9), (glove(i, .10), 4, -21), *bounce(i, k, -14), dur=.24)
    x = eq(x, ('peak', 3000, 2, .8), ('high', 9000, -3), ('low', 900, -3))
    return finish(sat(n1(x) * 1.2, 1.1), [.21, .22, .21, .23, .20, .22][i], .0003, .05, hpf=420)


@recipe('blade/balisong_open', 4)
def f(i):   # the blade comes out and stops on its pins: harder and brighter, the thin steel sings for a moment, the hand takes the blow
    r = rng(i + 860)
    k = [1.0, .94, 1.06, 1.02][i]
    song = modal(np.array([2720, 4390, 6910, 9800]) * k * r.uniform(.98, 1.02, 4), np.array([.085, .070, .050, .032]), np.array([.55, 1, .7, .35]) * r.uniform(.7, 1.2, 4), .26, i + 880, .0002)
    x = lay((clack([0, 2, 1, 0][i], k * [1, 1.04, .97, 1.08][i], .050), .5, 0), (clack([5, 3, 4, 7][i], k * .95, .038), 3 + 3 * r.random(), -2), (thump(.05, 620, 380, .006, .028, 1.1, .0004), .5, -11), (song, .5, -11), (handles(i + 870, .12, k), 1, -12), (glove(i, .12), 8, -21), *bounce(i + 2, k * 1.05, -15), dur=.30)
    x = eq(x, ('peak', 2900, 2, .8), ('high', 9000, -2.5), ('low', 800, -3))
    return finish(sat(n1(x) * 1.2, 1.1), .28, .0003, .08, hpf=330)


@recipe('blade/balisong_close', 3)
def f(i):   # the blade drops between the handles: shorter and duller, both channels at once, then the latch
    r = rng(i + 900)
    k = [.97, 1.05, .91][i]
    x = lay((clack([1, 0, 2][i], k * .9, .036), .5, 0), (clack([6, 3, 5][i], k * .92, .030), 5 + 3 * r.random(), -3), (thump(.045, 560, 340, .006, .026, 1.0, .0004), .5, -9), (handles(i + 910, .08, k * .9, .7), 1, -13), (clack([9, 8, 10][i], k * 1.2, .018), 58 + 16 * r.random(), -8), (glove(i + 4, .12), 12, -20), *bounce(i + 1, k * .95, -17, 112), dur=.27)
    x = eq(x, ('peak', 2600, 2, .8), ('high', 8000, -4), ('low', 700, -2))
    return finish(sat(n1(x) * 1.2, 1.1), .25, .0003, .06, hpf=300)


if __name__ == '__main__':
    run(sys.argv[1:])
