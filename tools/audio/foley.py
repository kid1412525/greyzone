"""Doors, locks, containers, medicine, items, menu."""
import kit
from kit import *
from hits import S, slap

CREAK = P  # readability


def close_up(x, hpf=90, pres=2.0, air=2.0, nr=0):
    x = denoise(x, None, nr) if nr else x
    return eq(hp(n1(x), hpf, 2), ('peak', 420, -2, .9), ('peak', 3200, pres, .8), ('high', 9000, air))


def shut(i, low=(120, 58), g=-4):
    """weight of a steel leaf hitting its frame"""
    r = modal(np.array([96, 143, 221, 338, 517]) * [1, 1.06, .95, 1.1][i % 4], [.45, .4, .32, .24, .18], [1, .8, .6, .4, .25], .7, i)
    return lay((thump(.3, low[0], low[1], .018, .16, 1.7, .001), 0, 0), (r, 1, -6))


# doors -----------------------------------------------------------------------------------------------------------
IRON = np.array([61, 94, 141, 187, 263, 352])      # a steel leaf hanging in its frame


def gong(dur, seed, k=1.0, t=1.0):
    r = rng(seed)
    f = IRON * k * r.uniform(.97, 1.03, 6)
    return modal(np.repeat(f, 2) * np.tile([1, 1.008], 6), np.repeat([1.15, 1.0, .85, .7, .5, .4], 2) * t, np.repeat([.6, .9, 1, .8, .55, .4], 2) * np.tile([1, .6], 6), dur, seed, .002)


def grip(k):
    """one movement of an old door handle"""
    return close_up(ev(F(345312), k, thr=-26, gap=.09, maxd=.34), 110)


HINGE = lambda n: P(r'Toolbox Rummaging.*Metal Hinge %d' % n)
CATCH = lambda k: ev(S(r'large_metal_cabinet'), k, gap=.7, maxd=.22, thr=-26)


@lru_cache(1)
def stair():
    """the room every steel door of this game stands in: a bare concrete landing. One answer for opening, shutting and the lock, so that they belong together"""
    r = rng(77)
    n = int(.95 * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for at, g in ((.0071, .9), (.0113, -.8), (.0158, .75), (.0226, -.6), (.0301, .55), (.0412, .45), (.0533, -.4)):
        o = int(at * SR)
        w = lp(r.standard_normal(90) * np.exp(-np.arange(90) / 18), 6500, 1)
        y[o:o + 90] += g * w / np.sqrt((w ** 2).sum())
    late = noise(.95, 78)[:n]
    late = lp(late, 1500, 1) * 10 ** (-3 * t / .95) + hp(late, 1500, 1) * 10 ** (-3 * t / .62)
    y = y + late * np.clip(t / .02, 0, 1) * .028
    y = eq(hp(y, 140, 1), ('high', 6000, -4))
    return y / np.sqrt((y ** 2).sum())


def landing(x, g=-13.5):
    x = n1(x)
    w = conv(np.concatenate([x, np.zeros(int(.9 * SR))]), stair())[:len(x) + int(.9 * SR)]
    return mix([(x, 0, 0), (w, 0, g + 6)])


def squeal(i, dur, g0=1.0):
    """dry hinge pins turning: short dry squeaks that slide, never the same twice"""
    y = src(HINGE(1 + i % 2), [1.70, 1.60, 3.30, .03, 2.30][i % 5], [.62, .55, .60, .62, .50][i % 5])
    y = hp(rate(n1(y), [.78, .92, .84, .70, 1.0][i % 5]), 1300, 2)
    y = stretch(y, max(1.0, dur / (len(y) / SR)))[:int(dur * SR)]
    t = np.arange(len(y)) / SR / dur
    return n1(y) * np.interp(t, (0, .10, .35, .75, 1), (0, .9, .45, 1, 0)) * g0


@recipe('foley/door', 5)
def f(i):   # handle and catch, a beat, the leaf comes free and turns on dry hinges, the stop, the catch falls in again
    r = rng(i + 3)
    p, a, d = [(F(429130), .55, 1.4), (F(429130), 2.85, 1.5), (S(r'steel_girders'), 14, 1.4), (F(429130), 3.5, 1.4), (S(r'steel_girders'), 30, 1.5)][i]
    x = lp(hp(rate(src(p, a, d), [.70, .62, .85, .66, .80][i]), 150, 2), 7000, 1)
    t1, t2 = 118 + 9 * i, 735 + [0, 30, 15, 45, -15][i]      # the leaf swings for 0.73 s in the game
    n = (t2 - t1 + 40) / 1000
    x = n1(x[:int(n * SR)])
    x = x * np.interp(np.arange(len(x)) / SR, (0, .05, .22, n * .7, n), (0, .75, .45, 1, .15))
    rub = bp(noise(n, 70 + i, .8), 160, 900, 1) * np.interp(np.arange(int(n * SR)) / SR, (0, .08, n * .75, n), (0, .8, 1, .2))
    catch = eq(close_up(CATCH(1 + i % 2), 220, 4, 2), ('peak', 2600, 4, .8))
    slam = lp(hp(rate(src(F(406197), .335, 2.2), [.86, .80, .90, .76, .83][i]), 90, 1), 6000, 1)
    slam = slam * np.exp(-np.maximum(0, np.arange(len(slam)) / SR - .05) / .24)      # the recording's own hall goes, the landing answers
    tick = eq(close_up(rate(grip([10, 20, 0, 12, 7][i]), 1.1), 500, 4, 2), ('peak', 3500, 3, .8))
    y = lay((eq(grip([3, 10, 4, 20, 23][i]), ('peak', 3000, 4, .7)), 0, -3), (catch, t1 - 12, -5), (gong(.6, 20 + i, 1.3, .6), t1, -20), (x, t1, -3), (squeal(i, n * .92), t1 + 20, -7), (rub, t1, -14),
            (slam, t2, 0), (tick, t2 + 16, -6), (rate(catch, 1.15), t2 + 42 + 8 * r.random(), -9), (gong(1.1, 10 + i, r.uniform(.95, 1.10), .7), t2 + 2, -13), (thump(.2, 120, 66, .016, .12, 1.3), t2, -10))
    y = eq(y, ('low', 200, -4), ('peak', 3200, 2.5, .5))
    return finish(landing(y), 2.35, .002, .8, hpf=55)


@recipe('foley/door_locked', 3)
def f(i):   # the handle goes down against the lock: a loose, light rattle, again, and once more; the leaf hardly answers
    r = rng(i + 30)
    K = [(3, 10, 23, 16, 20), (4, 7, 11, 17, 0), (20, 0, 12, 10, 4)][i]
    T = [(0, 108, 176, 318, 372), (0, 88, 214, 283, 351), (0, 131, 192, 346, 398)][i]
    G = [(0, -5, -2, -4.5, -9), (-1.5, 0, -6, -2.5, -8), (0, -4, -7.5, -1.5, -8)][i]
    L = []
    for j, (k, t, g) in enumerate(zip(K, T, G)):
        q = eq(close_up(ev(F(345312), k, thr=-26, gap=.09, maxd=.22), 260, 3, 2), ('peak', 2600, 3, .7))
        L += [(q, t, g), (rate(q, r.uniform(1.25, 1.5))[:int(.06 * SR)], t + r.uniform(24, 44), g - r.uniform(5, 9)), (hp(rate(CATCH(1 + (i + j) % 2), r.uniform(1.2, 1.5)), 600, 1)[:int(.08 * SR)], t + r.uniform(8, 18), g - 9)]
    L.append((gong(.35, 30 + 4 * i, 1.9, .2), T[2] + 3, -20))
    return finish(landing(lay(*L), -12.5), 1.35, .002, .5, hpf=130)


@recipe('foley/door_unlock', 3)
def f(i):   # key in, the wards click past, one bolt goes over
    r = rng(i + 45)
    a = [(P(r'DoorLockSounds/UnlockDoor'), 0), (P(r'DoorLockSounds/UnlockDoor'), 0), (F(232918), 0)][i]
    key = close_up(ev(F(422262), [14, 18, 14][i], thr=-26, gap=.09, maxd=.22), 400)
    turn = close_up(rate(ev(a[0], a[1], gap=.8, maxd=.30, thr=-24), [1, .84, 1][i]), 260)
    bolt = eq(close_up(rate(ev(P(r'lock_open_01'), 1, thr=-26, gap=.09, maxd=.13), [.80, .74, .86][i]), 200), ('peak', 2600, 3, .7))
    t = 430 + 15 * i
    ward = [(hp(rate(n1(ev(R('D_22'), k % 2, maxd=.04)), r.uniform(.8, 1.2)), 1200, 1), 210 + 46 * k + r.uniform(-9, 9), -15 + r.uniform(-3, 2)) for k in range(4)]
    return finish(landing(lay((key, 0, -7), (turn, 150, -5), *ward, (bolt, t, 0), (eq(rate(grip([0, 10, 23][i]), .95), ('peak', 3000, 3, .7)), t + 1, -4), (hp(CATCH(1 + i % 2), 500, 1), t + 26, -9), (thump(.10, 170, 95, .010, .06, 1.3), t + 2, -11),
                              (gong(.4, 50 + i, 1.7, .25), t + 3, -19)), -12.5), 1.45, .002, .5, hpf=110)


# airdrop -----------------------------------------------------------------------------------------------------------
@recipe('foley/drop_plane', 1)
def f(i):   # a C-130 goes over: far, overhead at 9 s, gone
    x = src(F(330816), 0, 17.8)
    t = np.arange(len(x)) / SR
    x = lp(hp(n1(x), 42, 2), 3400, 1)
    x = comp(x, -20, 1.6, 60, 400)
    x = x * np.interp(t, (0, 1.2, 4.5, 8.8, 12.5, 17.8), (0, .22, .62, 1, .62, 0))
    return finish(x, 17.7, 1.0, 4.0, hpf=40)


@recipe('foley/drop_flare', 2)
def f(i):   # striker, then the compound burns: a ragged hiss that spits
    r = rng(i + 40)
    D = 4.4
    t = np.arange(int(D * SR)) / SR
    h = src(S(r'steam_or_air_hissing'), 3.0 + 2.2 * i, D)
    h = h[:len(t)] if len(h) >= len(t) else np.pad(h, (0, len(t) - len(h)))
    rag = 1 + .55 * np.clip(lp(noise(D + .01, 7 + i), 34, 1)[:len(t)] * 9, -1, 1.6)
    burn = (n1(hp(h, 1300, 1)) * .8 + n1(bp(noise(D + .01, 3 + i), 1100, 9500, 1)[:len(t)]) * .45 + n1(bp(noise(D + .01, 13 + i), 160, 620, 1)[:len(t)]) * .35) * rag
    burn = burn * np.minimum(1, t / .22) * np.where(t < 2.9, 1, np.exp(-(t - 2.9) / .42))
    spit = np.zeros(len(t))
    for q in np.sort(r.uniform(.15, 3.4, 46)):
        g = hp(noise(.02, int(q * 1e4)), 2600, 1) * expdec(.02, .009, .0002) * amp(r.uniform(-14, 0))
        o = int(q * SR); m = min(len(g), len(spit) - o); spit[o:o + m] += g[:m]
    pop = lay((hp(noise(.04, i + 1), 800, 1) * expdec(.04, .014, .0002), 0, 0), (thump(.12, 210, 96, .008, .06), 0, -4))
    return finish(lay((pop, 0, -1), (n1(burn), 35, -5), (n1(spit), 0, -9)), 4.3, .0005, .5, hpf=120)


@recipe('foley/drop_land', 3)
def f(i):   # half a tonne of crate comes down under its canopy: ground, steel frame, what is inside shifts, dirt settles
    slam = lp(rate(src(F(406197), .335, 2.2), [.66, .60, .72][i]), 2200, 1)
    slam = slam * np.exp(-np.maximum(0, np.arange(len(slam)) / SR - .05) / .22)
    rat = close_up(ev(S(r'large_metal_cabinet'), [1, 2, 1][i], gap=.7, maxd=.34, thr=-26), 90, 0, 0)
    rat = rate(rat, [1, .9, 1.16][i]) * np.exp(-np.arange(len(rate(rat, [1, .9, 1.16][i]))) / SR / .16)
    from boom import rubble
    deb = eq(rubble(80 + i, 1.4, .03, .9, 34, .6, 1.1, 0, 14), ('low', 400, -3))
    return finish(sat(lay((thump(.5, 86, 33, .035, .34, 1.7, .002), 0, 0), (slam, 1, -2), (gong(1.0, 60 + i, .78, .6), 2, -12), (rat, 95 + 12 * i, -9), (shut(i, (84, 40)), 190 + 20 * i, -10), (n1(deb), 10, -13)) * 1.2, 1.3), 1.7, .001, .7, hpf=30)


@recipe('foley/drop_pry', 5)
def f(i):   # crowbar under a steel latch: it bites, bends the lip, slips off
    r = rng(i + 90)
    c = rate(src(S(r'steel_girders'), [3.0, 14.2, 30.3, 8.1, 21.5][i], .55), [1.45, 1.7, 1.3, 1.6, 1.52][i])
    n = int(r.uniform(.24, .32) * SR)
    c = n1(hp(c[:n], 220, 2)) * np.interp(np.arange(n) / n, (0, .12, .75, 1), (0, .45, 1, .3))
    bite = close_up(rate(grip([4, 11, 17, 3, 23][i]), 1.25), 160)
    slip = close_up(rate(grip([10, 20, 0, 12, 7][i]), 1.05), 140)
    bar = modal(np.array([612, 1690, 3310, 5470]) * r.uniform(.94, 1.06), [.22, .16, .10, .06], [1, .7, .5, .3], .35, i)
    t2 = 40 + n / SR * 1000
    return finish(lay((bite, 0, -7), (c, 40, -6), (slip, t2, 0), (bar, t2, -13), (gong(.4, 70 + i, 1.5, .25), t2 + 2, -13)), .85, .001, .3, hpf=90)


@recipe('foley/lockpick', 6)
def f(i):   # pins and tension wrench
    E = best(P(r'lockpicking-sound'), 10, -24, .16, .45, lo=.06)
    return finish(close_up(E[i % len(E)], 350, 3, 2), .42, .002, .18, hpf=300)


@recipe('foley/shutter', 2)
def f(i):   # roller shutter going up: motor-less chain, slats rattling over the drum, stop
    a = [F(383828), F(414820)][i]
    x = src(a, 0, 7.0)
    e = env_ms(x, 60)
    o = int(np.argmax(e > e.max() * .16))                  # from the first real movement
    x = x[max(0, o - int(.03 * SR)):][:int(3.4 * SR)]
    x = lp(close_up(x, 70, 1, 1, 10), 11000, 4)            # the second recording carries a whistle at 13.8 and 18.4 kHz
    x = transient(lift(n1(x), -34, 7, 3, 90), 2, 0)
    return finish(lay((fade(x, .02, .5), 0, 0), (shut(i, (105, 48)), 2850, -5)), 3.5, .01, .6, hpf=45)


@recipe('foley/safe', 3)
def f(i):   # bolts drawn, heavy door swings
    a = close_up(ev(P(r'metal_open_01|metal_close_01'), 0, gap=.8, maxd=.6), 110)
    b = close_up(ev(S(r'large_metal_cabinet'), i + 2, gap=.7, maxd=.9, thr=-26), 80)
    d = close_up(ev(P(r'lock_open_01'), 0, maxd=.3), 150)
    return finish(lay((rate(d, .8), 0, -5), (rate(a, .86), 190, -1), (shut(i, (110, 50)), 195, -5), (rate(b, .8), 480, -5)), 1.5, .002, .5, hpf=45)


@recipe('foley/card_ok', 1)
def f(i):   # reader: card slides, two rising notes from a small speaker, magnet lets go
    s = hp(noise(.09, 1), 2500, 1) * np.sin(np.linspace(0, np.pi, int(.09 * SR))) ** 2
    t = lambda fq, d: np.sin(2 * np.pi * fq * np.arange(int(d * SR)) / SR) * adsr1(d)
    x = bp(lay((s, 0, -16), (sat(t(1480, .09) * 1.3, 1.5), 130, -4), (sat(t(1975, .16) * 1.3, 1.5), 225, -3)), 500, 5200, 1)
    k = close_up(ev(R('D_20'), 0, maxd=.12), 200)
    return finish(lay((x, 0, 0), (k, 430, -4), (thump(.08, 230, 130, .008, .04), 431, -9)), .62, .002, .15, hpf=120)


def adsr1(d, a=.004, r=.03):
    n = int(d * SR)
    e = np.ones(n)
    e[:int(a * SR)] = np.linspace(0, 1, int(a * SR))
    e[-int(r * SR):] = np.linspace(1, 0, int(r * SR))
    return e


@recipe('foley/card_deny', 1)
def f(i):
    t = lambda fq, d: (np.sin(2 * np.pi * fq * np.arange(int(d * SR)) / SR) + .35 * np.sin(2 * np.pi * fq * 3 * np.arange(int(d * SR)) / SR)) * adsr1(d)
    x = bp(lay((sat(t(392, .13) * 1.6, 2), 0, 0), (sat(t(370, .2) * 1.6, 2), 190, 0)), 330, 4200, 1)
    return finish(x, .42, .002, .09, hpf=150)


# containers --------------------------------------------------------------------------------------------------------
@lru_cache(12)
def _evened(p):
    """a whole recording of handling with its blows ironed out: only the stretches where something moves, all of them equally loud"""
    x = hp(mono(kit._load(p, False, 0.0, None)), 300, 2)
    e = env_ms(x, 25)
    y = x / np.maximum(e, np.percentile(e, 97) * .02)
    f = env_ms(y, 3)                                             # what is still a tip after that is a knock: held down
    y = y / np.maximum(1, f / 1.35)
    return y, uniform_filter1d((e > np.percentile(e, 97) * amp(-26)).astype(float), int(.1 * SR))


def evened(p):
    USED.setdefault(p, set()).add(kit._cur[0])
    return _evened(p)


def rustle(files, seed, dur, lows=330, top=6500, strokes=None, deep=5.0, rise=.07):
    """hands in cloth and nylon: one unbroken rub made of many overlapping scraps, never a row of blows. It swells and sinks a little with the strokes of the hand"""
    r = rng(seed)
    n = int(dur * SR)
    y = np.zeros(n + SR)
    t = -.10
    while t < dur:
        q, on = evened(files[int(r.integers(len(files)))])
        d = int(r.uniform(.22, .42) * SR)
        for _ in range(60):
            a = int(r.integers(0, max(1, len(q) - d - 1)))
            if on[a:a + d].min(initial=1) > .5:
                break
        g = q[a:a + d]
        g = rate(g, r.uniform(.86, 1.12))
        o = int((t + .12) * SR)
        y[o:o + len(g)] += (g * np.sin(np.linspace(0, np.pi, len(g))) ** 2 * amp(r.uniform(-3, 0)))[:len(y) - o]
        t += r.uniform(.05, .085)
    y = y[int(.12 * SR):][:n]
    y = y / np.maximum(env_ms(y, 60), 1e-6) ** .75
    k = strokes or max(2, int(round(dur / .42)))                 # strokes of the hand: soft waves of 4-6 dB, no gap between them
    c = np.linspace(0, dur, k * 2 + 1) + np.concatenate([[0], r.uniform(-.05, .05, k * 2 - 1), [0]])
    v = np.array([-(deep if j % 2 == 0 else 0) - r.uniform(0, 1.5) for j in range(k * 2 + 1)])
    tt = np.arange(n) / SR
    y = y * amp(uniform_filter1d(np.interp(tt, c, v), int(.08 * SR)))
    y = lp(hp(hp(y, lows, 2), lows, 2), top, 1)
    y = limit(n1(y), -7, 3, 60)
    return n1(fade(y, rise, min(.32, dur * .3)))


def soft_lid(x, rise=.004, low=-14, ceil=-9):
    """a lid, a latch, a drawer: one knows what it is, but its weight stays on the ground: hardly anything below 250 Hz, no hard head"""
    y = eq(hp(x, 170, 2), ('low', 280, low))
    y = y / np.maximum(1, env_ms(y, 4) / (np.sqrt((y ** 2).mean()) * 2.4)) ** .8
    return n1(fade(limit(n1(y), ceil, 2, 60), rise, 0))


def bit(p, i, hpf=900, d=.16):
    """a buckle, some small thing among the cloth"""
    E = best(p, 12, -26, .08, d)
    return fade(limit(n1(close_up(E[i % len(E)], hpf, 1, 0)), -8, 1.5, 40), .008, d * .5)


NYLON, WEB, CLOTH_ = F(264653), F(60380), F(208689)
ZIPS = [250586, 392062, 391779]


def zipper(i, d=.42):
    """a short pull of a zip, thin and even"""
    z = hp(ev(F(ZIPS[i % 3]), 0, gap=.5, maxd=d), 900, 2)
    return n1(fade(limit(n1(z / np.maximum(env_ms(z, 30), env_ms(z, 30).max() * .1) ** .6), -8, 2, 40), .05, .12))


@recipe('search/search_bag', 5)
def f(i):   # an arm in a rucksack; now and then a zip or something small
    x = rustle([NYLON, WEB], 100 + i, 1.15 + .06 * (i % 3))
    return finish(lay((x, 0, 0), *([(zipper(i), 90 + 60 * i, -13)] if i % 2 == 0 else [(bit(F(405043), i * 3), 430 + 70 * i, -14)])), 1.25, .03, .3, hpf=300)


@recipe('search/search_cloth', 3)
def f(i):   # the pockets of a jacket
    return finish(rustle([CLOTH_, WEB], 120 + i, 1.05, 350, 5200), 1.05, .03, .3, hpf=300)


@recipe('search/search_body', 4)
def f(i):   # webbing and pouches, one buckle
    x = rustle([NYLON, CLOTH_], 140 + i, 1.15, 330, 6000)
    return finish(lay((x, 0, 0), (bit(F(405043), 2 + i * 5), 380 + 110 * i, -12)), 1.2, .03, .3, hpf=300)


@recipe('search/search_crate', 3)
def f(i):   # a lid of planks is lifted, then hands among packing and small goods
    l = soft_lid(ev(P(r'wood_close_0*%d' % (1 + i % 2)), 0, gap=.6, maxd=.45))
    return finish(lay((l, 0, -4), (rustle([NYLON, WEB], 160 + i, 1.05, 330, 5500), 200, 0), (bit(F(405043), 4 + i * 3), 640 + 90 * i, -14)), 1.35, .006, .35, hpf=170)


@recipe('search/search_metal', 4)
def f(i):   # a tool box: small steel parts pushed aside, no single one struck
    x = rustle([F(265311), *PP(r'Toolbox Rummaging')[:6]], 180 + i, 1.2, 420, 6500, deep=6)
    return finish(lay((x, 0, -2), (rustle([WEB], 190 + i, 1.2), 0, -3)), 1.25, .03, .32, hpf=350)


@recipe('search/search_drawer', 3)
def f(i):   # the runners of a drawer, then paper
    a = [F(151574), F(403542), F(94173)][i]
    x = soft_lid(ev(a, 0, gap=.8, maxd=.6, thr=-26), .03)
    return finish(lay((x, 0, -3), (rustle([F(388497)], 200 + i, .95, 420, 7000), 330, 0)), 1.3, .02, .35, hpf=190)


@recipe('search/search_case', 3)
def f(i):   # two latches, the lid, foam and cloth
    E = [soft_lid(hp(ev(R('D_18'), k, maxd=.16), 500, 1), .002) for k in (0, 1)]
    l = soft_lid(ev(S(r'large_metal_cabinet'), i, gap=.6, maxd=.5, thr=-26), .02)
    return finish(lay((E[0], 0, -5), (E[1], 130 + 20 * i, -6), (l, 290, -7), (rustle([NYLON, WEB], 220 + i, 1.28, 330, 5500), 40, 0)), 1.35, .003, .35, hpf=190)


@recipe('search/search_med', 3)
def f(i):   # a nylon zip, sealed packs
    x = rustle([*PP(r'opengameart-sound-effect/chips-bag')[:4], WEB], 240 + i, 1.0, 500, 6000)
    return finish(lay((zipper(i), 0, -7), (x, 180, 0)), 1.2, .03, .32, hpf=350)


# medicine ------------------------------------------------------------------------------------------------------------
@recipe('med/bandage', 2)
def f(i):   # wrapper torn, roll pulled round, end pressed down
    a = close_up(ev(F([245198, 235501][i]), 0, gap=.5, maxd=.7), 300)
    b = rustle([CLOTH_], 260 + i, 2.0, 330, 6000, strokes=4)
    return finish(lay((soft_lid(a, .01), 0, -5), (b, 160, 0), (lp(ev(F(346692), 0, maxd=.2), 1800, 1), 2050, -16)), 2.3, .01, .4, hpf=250)


@recipe('med/medkit', 2)
def f(i):
    v = close_up(ev(F([125063, 252263][i]), 0, gap=.6, maxd=.6), 350)
    return finish(lay((soft_lid(v, .02), 0, -4), (rustle([*PP(r'opengameart-sound-effect/chips-bag')[:4], WEB], 270 + i, 1.7, 400, 6000), 120, 0)), 1.9, .02, .4, hpf=300)


@recipe('med/pills', 3)
def f(i):   # cap, rattle, swallow of water
    L = PP(r'Pill Bottles')
    c = close_up(ev(L[(i * 7 + 2) % len(L)], 0, gap=.5, maxd=.4), 300)
    s = close_up(ev(L[(i * 7 + 9) % len(L)], 0, gap=.7, maxd=.7), 300)
    return finish(lay((s, 0, 0), (c, 620, -2)), 1.1, .003, .3, hpf=220)


@recipe('med/surgical', 2)
def f(i):   # instruments on a tray, cloth
    k = [close_up(ev(P(r'Kitchen Knives/Small Knife - (Unsheath|Sheath|Scrape) %d\.' % j), 0, gap=.5, maxd=.35), 700) for j in (1, 2)]
    t = close_up(ev(P(r'tools_0*%d' % (2 + i)), 0, gap=.4, maxd=.4), 500)
    return finish(lay((t, 0, -2), (k[0], 380, -4), (rustle([CLOTH_], 280 + i, 1.4), 400, -3), (k[1], 1300, -6)), 2.0, .004, .4, hpf=160)


@recipe('med/injector', 2)
def f(i):   # cap off, spring fires, pressure hiss
    c = close_up(ev(R('X_24'), 0, maxd=.1), 400)
    s = close_up(ev(R('D_20'), 0, maxd=.12), 260)
    h = bp(noise(.5, 5 + i), 1800, 9500, 1) * expdec(.5, .42, .012)
    return finish(lay((c, 0, -7), (s, 260, 0), (h, 268, -12), (thump(.06, 260, 160, .006, .03), 261, -9)), .85, .002, .25, hpf=160)


@recipe('med/gel', 2)
def f(i):
    y = ev(P(r'slime_0*%d\.' % (3 + i)), 0, gap=.5, maxd=.5)
    return finish(close_up(y, 180, 1, 1), .5, .006, .2, hpf=140)


@recipe('med/nasal', 2)
def f(i):   # two pumps of a spray and a sniff
    y = close_up(ev(F(344664), i, gap=.2, maxd=.3, thr=-16), 500)
    s = bp(noise(.42, 9 + i), 900, 6500, 1) * np.sin(np.linspace(0, np.pi, int(.42 * SR))) ** 1.5
    return finish(lay((y, 0, 0), (y, 260, -2), (s, 560, -9)), 1.0, .003, .25, hpf=300)


# items and menu --------------------------------------------------------------------------------------------------------
@recipe('ui/item_pick', 4)
def f(i):
    E = best(F(405043), 18, -28, .1, .3)
    return finish(limit(n1(close_up(E[(i * 4 + 3) % len(E)], 420, 1, 0)), -8, 1.5, 40), .16, .008, .11, hpf=380)


@recipe('ui/item_drop', 4)
def f(i):
    E = best(F(405043), 18, -28, .1, .3)
    return finish(lay((close_up(E[(i * 4) % len(E)], 200, 1, 0), 0, -3), (lp(hp(ev(F(346692 + i), 0, maxd=.15), 260, 2), 2400, 1), 4, -5)), .20, .006, .11, hpf=260)


@recipe('ui/zip', 3)
def f(i):
    return finish(close_up(ev(F([250586, 391779, 392062][i]), 0, gap=.5, maxd=.6), 420, 1, 0), .5, .006, .15, hpf=350)


@recipe('ui/ui_click', 3)
def f(i):   # the selector of a radio, not a computer beep
    k = close_up(ev(R(['D_20', 'C_4', 'D_19'][i]), [0, 1, 1][i], maxd=.06), 500, 1, 0)
    return finish(lay((k, 0, 0), (thump(.03, 520, 380, .004, .016, 1, .0005), 0, -8)), .07, .0005, .04, hpf=300)


@recipe('ui/ui_hover', 2)
def f(i):
    return finish(lp(ev(R('D_22'), i, maxd=.04), 6000, 1), .034, .0008, .026, hpf=700)


@recipe('ui/buy', 1)
def f(i):   # notes counted onto the table, a stamp
    c = PP(r'kenney_casinoaudio.*(chip|card)')
    x = [close_up(ev(c[(k * 3) % len(c)], 0, gap=.4, maxd=.25), 400) for k in range(3)]
    return finish(lay((x[0], 0, -3), (x[1], 110, -4), (x[2], 210, -5), (thump(.1, 210, 115, .009, .05), 340, -1), (lp(ev(F(346694), 0, maxd=.15), 2600, 1), 338, -3)), .6, .002, .2, hpf=90)


@recipe('ui/sell', 1)
def f(i):   # coins dropped into a drawer
    c = PP(r'kenney_casinoaudio.*chip')
    k = close_up(ev(c[0], 0, gap=.4, maxd=.3), 500)
    d = close_up(ev(F(151572), 0, gap=.6, maxd=.4), 90)
    return finish(lay((k, 0, 0), (rate(k, 1.12), 90, -4), (d, 210, -3)), .65, .002, .2, hpf=80)


@recipe('ui/ex_start', 1)
def f(i):   # a handset is keyed, two low pips
    q = close_up(ev(R('D_20'), 0, maxd=.1), 300)
    p = lambda fq: bp(sat(np.sin(2 * np.pi * fq * np.arange(int(.11 * SR)) / SR) * adsr1(.11) * 1.4, 1.6), 500, 3800, 1)
    n = bp(noise(.7, 3), 500, 3400, 1) * adsr1(.7, .01, .06)
    return finish(lay((q, 0, -5), (n, 20, -23), (p(880), 160, -2), (p(1108), 330, -1), (q, 700, -8)), .85, .002, .1, hpf=200)


@recipe('ui/ex_tick', 1)
def f(i):
    p = bp(sat(np.sin(2 * np.pi * 988 * np.arange(int(.05 * SR)) / SR) * adsr1(.05, .002, .03) * 1.4, 1.5), 500, 4200, 1)
    return finish(lay((p, 0, 0), (ev(R('D_22'), 0, maxd=.03), 0, -10)), .075, .001, .035, hpf=300)


# machines on the maps ----------------------------------------------------------------------------------------------------
@recipe('spot/gen_pull', 2)
def f(i):   # cord, no start
    y = src(F(155390), .2 + .8 * i, .9)
    return finish(close_up(y, 80), .8, .004, .3, hpf=60)


@recipe('spot/gen_run', 1)
def f(i):   # it catches and settles
    y = src(F(406110), 0, 4.2)
    return finish(eq(y, ('low', 110, 3)), 4.0, .02, 1.2, hpf=40)


@recipe('spot/radio', 3)
def f(i):   # squelch, a burst of static, squelch
    L = PP(r'frequency-static-sound-effects')
    y = src(L[(i * 4) % len(L)], .2, 1.2)
    y = bp(sat(n1(y) * 1.5, 1.6), 420, 3300, 2)
    q = close_up(ev(R('D_20'), 0, maxd=.08), 400)
    return finish(lay((q, 0, -6), (y * adsr1(len(y) / SR, .01, .02), 40, -2), (q, 1180, -8)), 1.35, .002, .1, hpf=300)


@recipe('spot/power', 1)
def f(i):   # breaker falls, the hum of the building dies
    b = close_up(ev(P(r'metal_slam_01'), 0, maxd=.6), 60)
    t = np.arange(int(1.9 * SR)) / SR
    f0 = 100 * np.exp(-t * 1.1)
    h = sat(np.sin(2 * np.pi * np.cumsum(f0) / SR) + .5 * np.sin(2 * np.pi * np.cumsum(f0 * 3) / SR), 1.5) * np.exp(-t * 1.8)
    a = ev(S(r'arcing_and_sparking'), 0, gap=.4, maxd=.35)
    return finish(lay((b, 0, 0), (shut(0, (120, 50)), 0, -3), (hp(n1(a), 900, 1), 10, -12), (h, 30, -9)), 2.0, .001, .8, hpf=40)


if __name__ == '__main__':
    run(sys.argv[1:])
