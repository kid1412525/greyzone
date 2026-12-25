"""宇宙基地: doors, airlocks, power, pumps, the launcher — and what one hears inside a suit."""
from kit import *
from hits import S, slap, dust
from foley import close_up, shut, adsr1
from ambient import bed, swell, hum, loop, spot


def hiss(dur, seed, lo=500, hi=9000):
    return bp(noise(dur, seed, .3), lo, hi, 1)


def motor(dur, f0, f1, seed, up=.12, down=.15, tone=.5):
    """geared motor: whine with load ripple, runs up and stops"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    e = np.minimum(1, t / up) * np.minimum(1, (dur - t) / down)
    f = f0 + (f1 - f0) * e
    ph = 2 * np.pi * np.cumsum(f) / SR
    r = rng(seed)
    y = sum(a * np.sin(k * ph + r.uniform(0, 6)) for k, a in ((1, 1), (2, .6), (3.02, .4), (5.1, .22), (8.2, .12)))
    y = y * (1 + .25 * np.sin(ph / 9)) * tone + bp(noise(dur, seed), 700, 4200, 1) * .35
    return y * e


def panel(x):
    """small speaker in a panel or a helmet"""
    return bp(sat(n1(x) * 1.4, 1.6), 380, 4600, 2)


@recipe('space/sp_door', 4)
def f(i):   # valve opens, leaf glides, soft stop
    r = rng(i)
    a = [F(349138), F(349137), F(349139), F(275443)][i]
    x = close_up(ev(a, 0, gap=.9, maxd=1.0, thr=-28, fo=.3), 80, 1, 1)
    p = hiss(.28, i, 900, 10000) * expdec(.28, .22, .004)
    m = motor(.62, 90, 230 + 20 * i, i, .08, .2)
    s = lay((thump(.12, 170, 84, .012, .07, 1.3), 0, 0), (lp(p[::-1], 3000, 1), -0, -14))
    return finish(lay((p, 0, -4), (m, 50, -13), (x, 40, -2), (s, 640 + 20 * i, -4), (p, 670 + 20 * i, -11)), 1.05, .001, .25, hpf=55)


@recipe('space/sp_lockdoor', 3)
def f(i):   # clamps let go, a hand's width of steel moves, clamps bite
    m = motor(1.25, 46, 118, 10 + i, .25, .3, .8)
    g = lp(src(S(r'steel_girders'), 4 + 9 * i, 1.3), 1500, 1)
    c = shut(i, (118, 50))
    k = close_up(ev(F(406197), 0, gap=1, maxd=1.2, thr=-26), 45, 0, 0)
    p = hiss(.5, 20 + i, 600, 9000) * expdec(.5, .4, .006)
    parts = [(p, 0, -5), (c, 60, -7), (c, 175, -9), (m, 260, -11), (g, 300, -10), (k, 1430, -1), (c, 1435, 0), (c, 1600, -6), (c, 1720, -8), (p, 1450, -13)]
    return finish(lay(*parts), 2.5, .001, .8, hpf=36)


def _air(dur, up, seed):
    """air leaving (up=False): full at once, then weaker by the same share every moment, thinner and higher until only a whistle of it is left. Air coming in (up=True): a narrow jet
    behind the valve that opens into the room, broader and lower as the pressures meet, and dies away on its own"""
    n = int(dur * SR)
    t = np.arange(n) / SR / dur
    src_ = n1(hp(src(S(r'steam_or_air_hissing'), 2 + seed, dur), 120, 1))
    y = .6 * src_[:n] + .55 * n1(noise(dur, seed, .5))
    m, out = 9, np.zeros(n)
    k = 1 - np.clip(t * 1.25, 0, 1) ** .7 if up else t ** .6            # 0 = broad and low, 1 = thin and high
    for j in range(m):                              # cross-fade of fixed bands
        c = j / (m - 1)
        w = np.clip(1 - np.abs(k - c) * (m - 1), 0, 1)
        out += (lp(hp(y, 180 + 2300 * c ** 1.5, 1), 7000 - 2600 * c, 1) if not up else lp(hp(y, 110 + 1500 * c ** 1.4, 1), 1500 + 5200 * c, 1)) * w
    e = 10 ** (-1.75 * t) if not up else np.minimum(1, t / .03) * (.42 + .58 * np.clip(t / .35, 0, 1)) * np.where(t < .55, 1, 10 ** (-1.7 * (t - .55) / .45))
    return out * e, t


@recipe('space/sp_vent', 2)
def f(i):
    a, t = _air(2.6, False, 1 + i)
    v = lay((slap(i, 600), 0, -4), (shut(i, (130, 62)), 0, -3))
    r = thump(1.1, 58, 30, .3, 1.0, 1.4, .02)
    return finish(lay((v, 0, -3), (a, 20, 0), (r, 10, -7), (close_up(ev(R('D_20'), 0, maxd=.1), 200), 2300, -20)), 2.6, .001, .25, hpf=40)


@recipe('space/sp_jet', 3)
def f(i):   # thruster pack: a hard burst, felt more than heard
    D = 1.0
    t = np.arange(int(D * SR)) / SR
    h = src(S(r'steam_or_air_hissing'), 5 + 3 * i, D + .1)[:len(t)]
    e = np.minimum(1, t / .014) * np.where(t < .56, 1, np.exp(-(t - .56) / .10)) * (1 + .25 * np.clip(lp(noise(D + .01, 30 + i), 40, 1)[:len(t)] * 9, -1, 1))
    y = (n1(bp(h, 260, 6500, 1)) * .8 + n1(bp(noise(D + .01, i), 420, 5200, 1)[:len(t)]) * .5 + n1(bp(noise(D + .01, 20 + i), 48, 190, 2)[:len(t)]) * .9) * e
    return finish(sat(lay((y, 0, 0), (slap(i, 520), 0, -5), (thump(.3, 120, 52, .02, .2), 0, -4)) * 1.4, 1.5), 1.05, .001, .2, hpf=38)


@recipe('space/sp_slam', 2)
def f(i):   # tonnes of machine set down: the floor carries it
    k = lp(close_up(src(F(406197), .335, 1.6), 40, 0, 0), 1500, 1)
    k = k * np.exp(-np.maximum(0, np.arange(len(k)) / SR - .04) / .20)
    return finish(sat(lay((thump(.8, 76, 30, .05, .55, 1.8, .002), 0, 0), (rate(k, [.7, .62][i]), 1, -2), (shut(i, (92, 36)), 3, -4), (shut(i + 1, (100, 44)), 150 + 30 * i, -11), (dust(70 + i, .9, 300, 3500, .5, 24), 30, -20)) * 1.2, 1.3), 1.5, .001, .6, hpf=28)


@recipe('space/sp_impact', 4)
def f(i):   # a stone from the sky: one knock through the ground, then the spray
    from hits import ROCK
    k = lp(rate(ROCK(i), .62 + .07 * i), 2600, 1)
    return finish(lay((thump(.4, [104, 92, 112, 98][i], 36, .02, .26, 1.8, .001), 0, 0), (k, 1, -3), (lp(noise(.2, i), 1100, 1) * expdec(.2, .11, .0008), 0, -4), (dust(90 + i, .7, 400, 5000, .35, 34), 12, -14)), .85, .0008, .3, hpf=32)


@recipe('space/sp_fill', 2)
def f(i):
    a, t = _air(2.45, True, 4 + i)
    c = shut(i + 1, (125, 56))
    return finish(lay((close_up(ev(R('D_20'), 0, maxd=.1), 200), 0, -16), (fade(a, .05, .09), 20, 0), (c, 2380, -4), (thump(.5, 70, 38, .1, .4, 1.3, .03), 2380, -8)), 2.75, .002, .3, hpf=40)


@recipe('space/sp_lockready', 1)
def f(i):   # two soft notes, a fourth apart
    def note(fq, d):
        t = np.arange(int(d * SR)) / SR
        return (np.sin(2 * np.pi * fq * t) + .3 * np.sin(2 * np.pi * fq * 2 * t) * np.exp(-t * 9) + .12 * np.sin(2 * np.pi * fq * 3 * t) * np.exp(-t * 14)) * np.minimum(1, t / .006) * 10 ** (-3 * t / (d * 1.4))
    return finish(panel(lay((note(622.3, .5), 0, -1), (note(830.6, .8), 210, 0))), 1.0, .002, .3, hpf=250)


@recipe('space/sp_breach', 2)
def f(i):   # the pane goes, then the room tries to follow
    g = [ev(F(a), 0, gap=1.5, maxd=1.5, thr=-24) for a in (199906, 203375)]
    b = S([r'heavy_sharp', r'hand_grenade'][i])
    x = ev(b, 0, gap=.8, maxd=.6, thr=-22)
    a, t = _air(3.6, False, 7 + i)
    n = len(a)
    fl = 1 + .35 * lp(noise(n / SR + .01, 40 + i), 22, 1)[:n]           # flutter in the hole
    w = bp(noise(n / SR + .01, 50 + i), 260, 700, 2)[:n] * np.exp(-np.arange(n) / SR / 1.1)
    parts = [(n1(x), 0, -2), (hp(n1(g[0]), 200, 1), 2, -1), (hp(n1(g[1]), 500, 1), 120, -9), (sat(n1(a * fl) * 2, 1.6), 5, 0), (w, 10, -7), (thump(1.2, 74, 27, .12, 1.0, 2, .002), 0, -2), (dust(60 + i, 2.4, 900, 9000, 1.6, 50), 200, -15)]
    return finish(sat(n1(lay(*parts)) * 1.6, 1.5), 3.7, .0004, .9, hpf=30)


@recipe('space/sp_shutter', 2)
def f(i):   # released, falls, hits the sill
    c = shut(i, (108, 40))
    s = close_up(ev(F(383828), i, gap=.6, maxd=.5, thr=-26), 80)
    k = close_up(ev(P(r'metal_slam_01'), 0, maxd=.8), 45, 1, 0)
    rat = close_up(ev(P(r'metal_sheet_0*%d' % (2 + i)), 0, gap=.8, maxd=.8, thr=-28), 120)
    return finish(sat(lay((close_up(ev(R('C_4'), 0, maxd=.1), 200), 0, -8), (s, 40, -8), (k, 400, 0), (c, 401, 1), (rat, 430, -8), (dust(80 + i, .6, 700, 6000, .4, 20), 420, -18)) * 1.2, 1.3), 1.9, .001, .7, hpf=32)


@recipe('space/sp_power', 1)
def f(i):   # main power: contactors fall in one after the other, the hum of the station comes up behind them
    D = 6.2
    t = np.arange(int(D * SR)) / SR
    r = rng(5)
    up = 1 / (1 + np.exp(-(t - 2.7) * 1.9))
    f0 = 50 * (0.25 + .75 * np.minimum(1, t / 3.2) ** .7)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    h = sum(a * np.sin(k * ph + r.uniform(0, 6)) for k, a in ((1, 1), (2, .8), (3, .3), (4, .35), (6, .16), (8, .1)))
    fan = bp(noise(D, 3), 180, 1400, 1) * np.minimum(1, t / 4.5) ** 2
    parts = [(sat(h * .5, 1.4) * up, 0, -5), (fan, 0, -14)]
    at = 0
    K = [R('D_20'), R('C_4'), P(r'metal_close_01'), R('D_19'), P(r'metal_hit_02'), R('C_3'), P(r'lock_open_01'), P(r'metal_close_01')]
    for j, k in enumerate(K):
        y = lay((close_up(rate(ev(k, 0, maxd=.3), .72 + .05 * (j % 3)), 80), 0, 0), (thump(.14, 150 - 6 * j, 66, .012, .08, 1.5), .5, -2))
        parts.append((y, at, -4 + .35 * j))
        at += [560, 470, 430, 360, 330, 300, 280, 260][j]
    parts.append((shut(0, (112, 46)), at, 0))
    a = ev(S(r'arcing_and_sparking'), 1, gap=.4, maxd=.4)
    parts.append((hp(n1(a), 1200, 1), at + 4, -13))
    x = lay(*parts, dur=D)
    return finish(x * np.minimum(1, (D - t) / 1.4)[:len(x)], D, .002, .5, hpf=30)


@recipe('space/sp_reactor', 1)
def f(i):   # coolant starts to move, then the core: a chord of machine tones that locks together
    D = 8.2
    n = int(D * SR)
    t = np.arange(n) / SR
    r = rng(9)
    g = np.clip(t / 6.2, 0, 1)
    x = np.zeros(n)
    for k, (fa, fb, a) in enumerate([(19, 41.2, 1), (27, 61.7, .8), (38, 82.4, .7), (70, 123.5, .4), (110, 164.8, .3), (180, 247, .18), (300, 329.6, .12), (520, 494, .06)]):
        f = fa + (fb - fa) * g ** (.7 + .1 * k)
        w = 1 + (.35 * (1 - g)) * np.sin(2 * np.pi * (3.1 + k * .4 + 5 * g) * t + r.uniform(0, 6))
        x += a * np.sin(2 * np.pi * np.cumsum(f) / SR + r.uniform(0, 6)) * w * np.clip((g - .06 * k) * 2.2, 0, 1)
    flow = lp(noise(D, 11, 1), 900, 1) * (.15 + .85 * g) * (1 + .3 * np.sin(2 * np.pi * (1.4 + 2 * g) * t))
    ring = modal([329.6, 494.4, 659.2, 988.8], [2.2, 1.8, 1.4, 1.0], [1, .8, .5, .3], 2.4, 3)
    e = np.minimum(1, (D - t) / 1.7)
    y = lay((sat(n1(x) * 1.7, 1.6) * e, 0, 0), (n1(flow) * e, 0, -12), (shut(1, (110, 44)), 60, -7), (thump(1.8, 58, 26, .3, 1.5, 1.8, .02), 6150, 1), (ring, 6160, -13), (hiss(1.4, 14, 800, 8000) * expdec(1.4, 1.1, .05), 6200, -20), dur=D)
    return finish(y, D, .02, .8, hpf=24)


@recipe('space/sp_launch', 1)
def f(i):   # capacitors, coils fired in sequence down the track, the sled leaves
    D = 9.2
    n = int(D * SR)
    t = np.arange(n) / SR
    c = np.clip(t / 4.4, 0, 1)
    f0 = 34 * (1 + 9.5 * c ** 2.1)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    wh = sum(a * np.sin(k * ph) for k, a in ((1, 1), (2, .5), (3, .35), (4.01, .22), (7.03, .12), (11.1, .06)))
    ew = np.clip(t / 1.2, 0, 1) * np.where(t < 4.5, .25 + .75 * c, np.exp(-(t - 4.5) / .22))
    y = [(sat(n1(wh) * 1.6, 1.8) * ew, 0, -5), (shut(0, (116, 48)), 0, -6)]
    ta, gap, j = 4.45, .165, 0                                  # coils: closer and closer
    while ta < 6.35 and gap > .012:
        z = lay((slap(j % 7, 900), 0, -5), (thump(.09, 210 + 9 * j, 95 + 5 * j, .009, .05, 1.6, .0005), 0, 0))
        y.append((z, ta * 1000, -8 + 6 * (ta - 4.45) / 1.9))
        ta += gap
        gap *= .905
        j += 1
    n2 = int(2.0 * SR)
    q = np.arange(n2) / SR
    sweep_ = bp(noise(2.0, 21, .4), 300, 7000, 1) * (q / 2.0) ** 2.4
    y.append((sweep_, 4450, -7))
    y.append((thump(1.6, 84, 24, .1, 1.3, 2.4, .002), 6430, 1))
    y.append((slap(3, 700), 6430, -3))
    y.append((lp(noise(2.6, 23, 1.2), 1600, 1) * expdec(2.6, 1.7, .004), 6430, -5))
    f = np.array([118, 187, 263, 402, 611, 907, 1390])
    y.append((modal(f, [2.6, 2.4, 2.0, 1.7, 1.3, 1.0, .7], [1, .9, .8, .6, .5, .35, .2], 2.8, 5), 6432, -9))
    return finish(lay(*y, dur=D), D, .01, 1.4, hpf=24)


def _round(x, T, X=2.0):
    """T seconds that go round without a seam: noise crosses over at equal power (whatever is made of whole waves needs no crossing and is added afterwards)"""
    n, k = int(T * SR), int(X * SR)
    y = x[:n].copy()
    f = np.linspace(0, np.pi / 2, k)
    y[:k] = x[:k] * np.sin(f) + x[n:n + k] * np.cos(f)
    return y


def _breathe(T, seed, dB, n=5):
    """slow, uneven, and the same at both ends: whole waves of 1..n turns per round"""
    r = rng(seed)
    t = np.arange(int(T * SR)) / SR
    y = sum(np.sin(2 * np.pi * k * t / T + r.uniform(0, 6)) / k ** .3 for k in range(1, n + 1))
    return amp(dB * y / np.abs(y).max())


@recipe('space/sp_pump', 1)
def f(i):   # a coolant pump behind its housing: an even hum and water in a pipe, no strokes to count. One round of 7 s, played as a loop (audio-real.js _running)
    T = 7.0
    t = np.arange(int(T * SR)) / SR
    h = sum(amp(g) * np.sin(2 * np.pi * 50 * k * t + p) for k, g, p in ((1, -4, 0), (2, -3, 1), (3, -14, 2), (4, -16, 3), (6, -24, 4)))
    fl = _round(lp(hp(noise(T + 2.1, 50, .8), 120, 1), 700, 1), T)
    return norm(n1(h) + 1.1 * n1(fl) * _breathe(T, 51, .35), -3)


@recipe('space/sp_core', 1)
def f(i):   # the reactor while it runs: the chord the start-up ends on, coolant in thick pipes, and a soft turning at 300-900 Hz that a small speaker plays too. One round of 16 s, played as a loop
    T = 16.0
    t = np.arange(int(T * SR)) / SR
    r = rng(12)
    y = sum(a * np.sin(2 * np.pi * round(f * T) / T * t + r.uniform(0, 6)) for f, a in ((41.2, 1), (61.7, .8), (82.4, .6), (123.5, .38), (164.8, .26), (247, .16), (329.6, .12), (494.4, .08), (659.2, .05)))
    fl = _round(lp(hp(noise(T + 2.1, 13, .5), 160, 1), 1300, 1), T)
    mid = _round(bp(noise(T + 2.1, 14, .3), 320, 900, 2), T) * (.86 + .14 * np.sin(2 * np.pi * round(.62 * T) / T * t))
    y = sat(n1(y) * 1.5, 1.5) + .9 * n1(fl) * _breathe(T, 15, .35) + .35 * n1(mid)
    return norm(y, -3)


@recipe('space/sp_alarm', 1)
def f(i):   # the station's own horn, twice up and down through every loudspeaker of the building: a reed in a metal bell, not a beeper; the hall answers
    def horn(f0, f1, d):
        t = np.arange(int(d * SR)) / SR
        f = f0 + (f1 - f0) * np.clip(t / .11, 0, 1) ** .6
        ph = 2 * np.pi * np.cumsum(f * (1 + .0025 * np.sin(2 * np.pi * 5.3 * t))) / SR
        y = sum(np.sin(k * ph + .3 * k) / k ** .8 for k in range(1, 13)) + .12 * noise(d, int(f0))[:len(t)]
        return eq(sat(n1(y) * 1.8, 1.8), ('peak', 950, 6, 1.4), ('peak', 2100, 4, 1.8)) * np.minimum(1, t / .025) * np.clip((d - t) / .07, 0, 1)
    L = []
    for k in range(3):
        L += [(horn(392, 466.2, .46), 980 * k, 0), (horn(349.2, 311.1, .42), 980 * k + 480, -1.5)]
    x = bp(lay(*L, dur=4.2), 330, 4200, 2)
    from ambient import across
    far = across(x, 'hall', 2600)                                 # the loudspeakers one does not stand under
    return finish(lay((x, 0, 0), (n1(np.concatenate([np.zeros(int(.045 * SR)), mono(far)])), 0, -7), dur=4.2), 4.2, .004, 1.0, hpf=250)


@recipe('space/sp_geiger', 8)
def f(i):   # the counter on the sleeve: two to seven ticks where they fall, each a tiny snap in a plastic case
    r = rng(1200 + i)
    out = np.zeros(int(.46 * SR))
    for t in np.sort(r.uniform(.002, .40, 2 + (i * 3) % 6)):
        q = lay((hp(noise(.006, int(t * 1e5) + i), 2500, 1) * expdec(.006, .003, .00003), 0, 0), (modal(np.array([2350, 3900, 6100]) * r.uniform(.98, 1.02), [.010, .007, .004], [1, .7, .4], .03, 7), .05, -4))
        o = int(t * SR)
        out[o:o + len(q)] += q[:len(out) - o] * r.uniform(.6, 1)
    return finish(helmet(out, -14), .46, .0003, .05, hpf=700)


@recipe('space/sp_scan', 1)
def f(i):   # carriage runs under the lid, detector sweeps, result
    D = 2.8
    t = np.arange(int(D * SR)) / SR
    m = motor(1.9, 150, 310, 31, .15, .2, .7)
    sw = np.sin(2 * np.pi * np.cumsum(620 + 520 * (.5 - .5 * np.cos(2 * np.pi * t / .62))) / SR) * (t < 1.9)
    tick = [(panel(np.sin(2 * np.pi * (1567 if k % 3 else 2093) * np.arange(int(.018 * SR)) / SR) * adsr1(.018, .001, .008)), 320 + 118 * k, -15) for k in range(12)]
    d = panel(lay((np.sin(2 * np.pi * 1046.5 * np.arange(int(.1 * SR)) / SR) * adsr1(.1), 0, 0), (np.sin(2 * np.pi * 1568 * np.arange(int(.2 * SR)) / SR) * adsr1(.2, .004, .12), 120, 0)))
    return finish(lay((close_up(ev(R('D_20'), 0, maxd=.1), 200), 0, -6), (m, 60, -4), (lp(sw, 2400, 1), 80, -17), *tick, (d, 2150, -4)), D, .002, .3, hpf=90)


# inside the suit --------------------------------------------------------------------------------------------------------
def helmet(x, g=-10):
    """20 cm of glass around the ears: two short resonances and no far highs"""
    y = lp(hp(x, 90, 1), 5200, 1)
    d1, d2 = int(.00061 * SR), int(.00143 * SR)
    z = y + amp(-7) * np.concatenate([np.zeros((d1,) + y.shape[1:]), y])[:len(y)] + amp(g) * np.concatenate([np.zeros((d2,) + y.shape[1:]), y])[:len(y)]
    return eq(z, ('peak', 620, 4, 1.2), ('peak', 1650, 3, 1.5))


@recipe('space/sp_gasp', 4)
def f(i):   # not enough in it
    a = [F(401333), F(271245), F(207779), F(317479)][i]
    x = ev(a, 0, gap=.5, maxd=1.3, thr=-26, pre=.04, ms=20, fo=.3)
    x = denoise(hp(n1(x), 180, 2), None, 14)
    return finish(helmet(sat(n1(x) * 1.4, 1.3)), 1.4, .02, .35, hpf=150)


@recipe('space/sp_breath', 4)
def f(i):   # one calm breath inside the helmet
    x = ev(F(256519), i, thr=-26, gap=.5, maxd=2.4, pre=.08, ms=30, fo=.4)
    x = denoise(hp(n1(x), 140, 2), None, 16)
    x = x * np.clip(np.arange(len(x)) / SR / .22, 0, 1) ** 1.5         # the breath swells; the click of the lips in front of it is not wanted this close to the ear
    return finish(helmet(x), 2.4, .05, .5, hpf=130)


@recipe('space/sp_o2low', 1)
def f(i):   # three falling pips, repeated once: cannot be mistaken for the menu
    def p(fq, d=.10):
        t = np.arange(int(d * SR)) / SR
        return sat((np.sin(2 * np.pi * fq * t) + .3 * np.sin(2 * np.pi * 2 * fq * t)) * 1.5, 1.8) * adsr1(d, .003, .03)
    a = [(p(1318), 0, 0), (p(1108), 125, 0), (p(880, .16), 250, 0)]
    b = [(x, t + 520, g - 1) for x, t, g in a]
    return finish(helmet(panel(lay(*a, *b))), 1.0, .002, .1, hpf=250)


@recipe('space/sp_o2fill', 1)
def f(i):   # coupling, flow, coupling
    c = close_up(ev(F(386182), 0, gap=.4, maxd=.35), 200)
    k = close_up(ev(R('D_4'), 1, maxd=.2), 160)
    h = src(S(r'steam_or_air_hissing'), 6, 1.6)
    n = len(h)
    e = np.minimum(1, np.arange(n) / SR / .15) * np.minimum(1, (n - np.arange(n)) / SR / .2) * np.linspace(.6, 1, n)
    b = np.linspace(0, 1, n)
    y = lp(h, 2600, 1) * (1 - b) + hp(lp(h, 7500, 1), 500, 1) * b
    return finish(helmet(lay((k, 0, -1), (y * e, 120, -5), (c, 1740, -2), (thump(.1, 170, 90, .01, .05), 1742, -8))), 2.1, .001, .25, hpf=70)


@recipe('space/sp_radio', 2)
def f(i):   # key down / key up
    q = close_up(ev(R(['D_20', 'D_19'][i]), 0, maxd=.08), 400)
    s = bp(noise(.13, 61 + i), 600, 3300, 2) * adsr1(.13, .002, .03 if i else .06)
    return finish(helmet(lay((q, 0, -4), (s, 18, -6), (s[:int(.03 * SR)], 175, -10))), .26, .0008, .06, hpf=300)


# the two places -----------------------------------------------------------------------------------------------------------
@recipe('bed/space_in', 1)
def f(i):   # ventilation of a sealed building, a pump two rooms away, 50 Hz in the floor
    D = 30
    a = bed(F(372548), D, .5, 40)
    b = bed(S(r'submarine_control_room'), D, 1, 50)
    t = np.arange(int((D + 3) * SR)) / SR
    pulse = (.5 + .5 * np.sin(2 * np.pi * 26 / D * t)) ** 3                      # 26 strokes per loop
    pm = lp(noise(D + 3, 71, 1.4), 130, 2) * pulse
    rm = np.stack([noise(D + 3, 72, 1.3), noise(D + 3, 73, 1.3)], 1) * .1
    return loop([(lp(a, 700, 1), 0), (lp(b, 420, 1), -4), (stereo(n1(pm)) * .3, -11), (lp(rm, 2600, 1), -17), (hum(D + 3, 50, [(1, -3), (2, -5), (3, -14), (4, -12), (6, -20)], 9), -13)], D, lufs=-26)


@recipe('bed/space_out', 1)
def f(i):   # suit: one's own breath, the fan of the life support, the open radio channel
    D = 34.0
    n = int((D + 1) * SR)
    x = np.zeros(n)
    E = [ev(F(256519), k, thr=-26, gap=.5, maxd=2.6, pre=.08, ms=30, fo=.4) for k in range(6)]
    E = [denoise(hp(n1(e), 140, 2), None, 16) for e in E if len(e) > .5 * SR]
    r = rng(17)
    t, k = .4, 0
    while t < D - 3.4:                                                         # seven calm breaths, each a little different
        e = rate(E[(k * 5 + 1) % len(E)], r.uniform(.95, 1.04))
        a = int(t * SR)
        m = min(len(e), n - a)
        x[a:a + m] += fade(e[:m], .05, .3) * r.uniform(.75, 1)
        t += len(e) / SR * (1.0 if k % 2 == 0 else 1.0) + (r.uniform(.25, .5) if k % 2 == 0 else r.uniform(1.0, 1.5))
        k += 1
    fan = hum(D, 118, [(1, -8), (2, -12), (3, -17), (5, -22)], 18)
    fan = np.concatenate([fan, fan])[:n]
    air = np.stack([bp(noise(D + 1, 74, .6), 240, 1900, 1), bp(noise(D + 1, 75, .6), 240, 1900, 1)], 1)
    st = bp(noise(D + 1, 76), 900, 3000, 2) * (.35 + .65 * (lp(np.abs(noise(D + 1, 77)), 1.2, 1) ** 2))
    y = stereo(helmet(n1(x))) * .42 + fan * .22 + air / np.abs(air).max() * .055 + stereo(n1(st)) * np.array([[.016, .012]])
    y = loopify(y, D, 1.0)
    import pyloudnorm
    return limit(y * amp(-25 - pyloudnorm.Meter(SR).integrated_loudness(y)), -3)


if __name__ == '__main__':
    run(sys.argv[1:])
