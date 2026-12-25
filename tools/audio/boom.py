"""Explosions, flashbang, smoke, thunder."""
from kit import *
from hits import S, dust, ROCK, snap
from guns import lock, soft4
from spaces import scatter


def roar(seed, dur, t60, f1=1400):
    """fireball: brown noise that closes"""
    x = noise(dur, seed, 1.4)
    k = np.exp(-np.arange(len(x)) / SR / .18)
    return (lp(x, f1 * 2.5, 1) * k + lp(x, f1 * .35, 1) * (1 - k)) * expdec(dur, t60, .004)


def rubble(seed, dur, t0, t1, n, lo=.8, hi=1.5, top=0, fall=12, big=0):
    """stones and clods coming down: real grains (rubble after two demolitions, single stones), many at first, then fewer"""
    r = rng(seed)
    out = np.zeros(int(dur * SR))
    R1, R2 = src(F(132929), 2.9, 3.2), src(F(367622), 2.3, 2.6)
    for k in range(n):
        u = r.random() ** 1.7
        if k % 4 == 3:
            y = rate(ROCK(int(r.integers(4))), r.uniform(1.5, 2.6))[:int(.12 * SR)]
        else:
            q = R1 if r.random() < .6 else R2
            a = int(r.uniform(0, len(q) / SR - .2) * SR)
            y = rate(hp(q[a:a + int(r.uniform(.05, .16) * SR)], 500, 1), r.uniform(lo, hi))
        y = fade(y / (np.abs(y).max() + EPS), .002, .03) * amp(top - fall * u + r.uniform(-8, 2) + (big if k % 6 == 5 else 0))
        o = int((t0 + (t1 - t0) * u) * SR)
        m = min(len(y), len(out) - o)
        if m > 0:
            out[o:o + m] += y[:m]
    return out


def grit(seed, dur, t0, t1, n):
    """splinters and pebbles landing one by one: 5-20 ms each, at odd times, a few of them much closer than the rest"""
    r = rng(seed)
    out = np.zeros(int(dur * SR))
    R1 = src(F(132929), 2.9, 3.2)
    at = np.sort(t0 + (t1 - t0) * r.beta(1.15, 1.5, n))
    for k, t in enumerate(at):
        if k % 3:
            y = rate(snap(ROCK(int(r.integers(4))), -8, .0004), r.uniform(1.4, 3.4))
        else:
            a = int(r.uniform(0, len(R1) / SR - .2) * SR)
            q = R1[a:a + int(.08 * SR)]
            y = rate(q[max(0, int(np.argmax(np.abs(q))) - 30):], r.uniform(.9, 1.8))
        d = r.uniform(.005, .020)
        y = hp(y[:int(d * SR)], 700, 1)
        y = fade(n1(y) * np.exp(-np.arange(len(y)) / SR / (d / 3)), .0002, d * .4)
        o = int(t * SR)
        m = min(len(y), len(out) - o)
        if m > 0:
            out[o:o + m] += y[:m] * amp(-9 * (t - t0) / (t1 - t0) - r.exponential(6.5))
    return out


@recipe('boom/boom', 4)
def f(i):   # hand grenade / charge nearby: the strike stands alone for five milliseconds, a breath, then the push; the fireball closes, splinters land, the hills answer low and late
    r = rng(i + 5)
    a = ev(S([r'grenade_explodes', r'explosion_good', r'heavy_sharp', r'land_explosion'][i]), 0, gap=2, maxd=2.4, thr=-22, fo=1.5)
    a = lp(snap(n1(hp(a, 45, 1)), -10, .002), 13500, 2)
    ground = thump(1.6, 110 * r.uniform(.94, 1.06), 30, .09, .95, 2.0, .004)
    push = bp(noise(1.8, i + 60), 30, 170, 1) * expdec(1.8, .95, .005)          # rank comes from weight and length, not from a higher peak
    punch = thump(.5, 92 * r.uniform(.95, 1.05), 52, .06, .24, 2.2, .006)          # the blow in the chest: 90 falling to 50 Hz
    D = 4.6
    x = lay((hp(sat(a * 3.0, 2.0), 90, 1), 1, 0), (ground, 5, -2), (push, 6, -2), (punch, 7, 1), (roar(i + 30, D - .1, 1.9), 3, -5), dur=D)
    x = match(x, (-8.5, -4.6, -5.4, -6.4, -7.2, -8.4, -10.2, -12.6, -17), .4, 9, 3, .75)          # (what a small speaker plays of it, 500 Hz - 2 kHz, is torn air, not a tone)
    x = sat(n1(x) * 1.25, 1.2)
    # the course of the blast (0 dB = the strike): a breath at 10-15 ms, at its fullest from 26 ms on for a tenth of a second (longer than any gun), then straight down
    x = lock(x, [(0, -12), (.007, -9), (.014, -8.5), (.026, -5.5), (.07, -5.5), (.14, -5.8), (.28, -8.5), (.5, -13.5), (1.0, -25), (1.8, -40), (2.8, -56), (4.6, -84)], 9, 16, 40, .004, (.03, .10))
    x = eq(x, ('peak', 68, 7, 1.1), ('peak', 130, 2.5, .9))                        # … and what one feels
    x = x / rms(x, .024, .08) * amp(-16)                     # (the output of the game takes 8 dB off the strike and nothing off the push: this and a strike of moderate height leave the strike in front without squashing it)
    t = np.arange(len(x)) / SR
    k = np.exp(-np.maximum(0, t - .12) / .22)
    x = x * k + lp(x, 1100, 2) * (1 - k)                    # the fireball closes: what is bright after a quarter of a second is what comes down
    strike = lay((bp(noise(.05, i + 11), 1700, 9500, 1) * expdec(.05, .017, .0001), 0, 0), (bp(noise(.02, i + 12), 700, 5000, 1) * expdec(.02, .010, .00005), 0, 1), (n1(hp(a[:int(.008 * SR)], 900, 1)), .2, 0), (thump(.02, 260, 120, .004, .012, 1.6, .0002), 0, -2))
    strike = lay((strike, 0, 0), (hp(noise(.012, i + 14), 5200, 1) * expdec(.012, .0065, .00005), 0, 1))       # 12 m away the first three milliseconds are the brightest thing of all
    strike = soft4(eq(strike, ('peak', 8200, 5, .6)), 3.0, .5)          # dense rather than spiky: the game's output keeps peaks below full scale, a spike would lose there what the push behind it keeps
    x = mix([(x, 0, 0), (strike / rms(strike, 0, .004) * amp(-10), 0, 0)], D)
    n = int(.040 * SR)                                       # earth and air torn up between the strike and the push: a dip of 10-12 dB, not a hole that would split the blast into a click and a boom
    q = np.arange(n) / SR
    gap = bp(noise(.040, i + 13), 160, 2600, 1)[:n] * np.minimum(1, q / .003) * np.clip((.040 - q) / .018, 0, 1)
    x[:n] += gap / rms(gap, .004, .018) * amp(-19)
    deb = eq(rubble(i + 50, D, .22, 3.3, 64, top=-3, fall=30, big=2), ('low', 500, -6), ('peak', 3600, 3, .6), ('high', 9000, -3))
    grains = eq(np.tanh(1.6 * grit(i + 55, D, .16, 1.7, 90)) / 1.6 + .16 * grit(i + 58, D, 1.3, 3.2, 40), ('low', 900, -5), ('peak', 3600, 4, .6), ('high', 9000, -4))       # the last ones are few and far between
    # the answer of the hills: it begins to roll while the blast is still dying and never stands out as a second bang; broad low waves on top of it, 0.2 s to swell each
    back = np.zeros(int(D * SR))
    for at, g, att, tau, fc in ((.24, 6.5, .10, .34, 400), (r.uniform(.98, 1.12), -5, .17, .30, 330), (r.uniform(1.60, 1.80), -10, .20, .36, 260), (r.uniform(2.35, 2.6), -13, .22, .45, 190), (.95, -7, .30, .62, 170)):      # (the last one: what rolls on under them)
        n = int(3.6 * SR)
        q = np.arange(n) / SR
        y = lp(bp(noise(3.6, int(i * 9 + at * 100), .8), 48, fc, 1), fc, 1)[:n] * (1 - np.exp(-q / att)) * np.exp(-q / tau)
        o = int(at * SR)
        m = min(n, len(back) - o)
        back[o:o + m] += y[:m] / rms(y, att, att + .15) * amp(g)
    top = np.sqrt(np.maximum(0, uniform_filter1d(x ** 2, int(.03 * SR))).max())
    late = amp(-11 * np.clip((np.arange(int(D * SR)) / SR - .9) / .9, 0, 1))          # after a second and a half: a drizzle, no single stone
    x = mix([(x, 0, 0), (n1(deb) * late[:len(deb)], 0, -11), (n1(grains) * late[:len(grains)], 0, -5), (back * top, 0, -25)], D)
    return finish(x, 4.5, .0002, 1.2, hpf=26)


@recipe('boom/boom_far', 3)
def f(i):   # no edge left, the hills roll it on
    a = ev(S([r'medium_distant', r'heavy_explosion_with', r'dull_explosion|single_heavy_explosions_1'][i]), 0, gap=2, maxd=2.6, thr=-22)
    ir = scatter([(.09, -3, 60, 900, -.2), (.3, -5, 100, 700, .3), (.7, -9, 170, 480, -.3), (1.3, -14, 260, 330, .2)], 3.0, 60 + i, [2.8, 2.4, 1.9, 1.3, .9, .5, .3], -6, .1)
    d = lay((lp(n1(a), 1100, 1), 0, -1), (thump(.9, 74, 26, .08, .8, 2, .008), 0, 0), (roar(i + 70, 2.4, 2.2, 500), 5, -5))
    x = d[:int(3.6 * SR)]
    w = mono(conv(x, ir))[:int(3.8 * SR)]
    x = lay((x, 0, 0), (w, 0, -4), dur=3.8)
    x = contour(x, [(.12, 0), (.5, -6), (1.1, -13), (2.0, -23), (3.0, -37), (3.8, -52)], .8, 5, 24, 90, .05)
    return finish(match(x, (-5, -3.5, -5.5, -9, -14, -20, -27, -36, -46), .8, 9, 3, .8), 3.8, .006, 1.6, hpf=22)


@recipe('boom/flash', 2)
def f(i):   # 170 dB in a room: a hard dry crack, no fireball
    a = ev(S([r'heavy_sharp', r'hand_grenade'][i]), 0, gap=.8, maxd=1.0, thr=-22)
    cr = hp(noise(.04, i + 3), 900, 1) * expdec(.04, .016, .0001)
    x = lay((cr, 0, 0), (sat(n1(snap(a, -10, .002)) * 3.4, 2.4), .4, -1), (thump(.4, 120, 42, .03, .24, 2.4, .001), .5, -3), (dust(i + 90, .7, 1500, 11000, .5, 20), 4, -18))
    x = match(x, (-24, -15, -11.5, -10, -8.6, -7.2, -5.8, -6.4, -10), .3, 12, 3, .85)
    x = contour(x, [(.004, 0), (.015, -4), (.05, -11), (.12, -18), (.3, -29), (.6, -42), (1.2, -62)], .9, 4, 30, 10, .005)      # nearly all of it is the edge
    return finish(sat(n1(x) * 1.6, 1.5), 1.2, .0003, .6, hpf=30)


@recipe('boom/smoke', 1)
def f(i):   # fuze pop, then the canister empties
    h = src(S(r'steam_or_air_hissing'), 1.0, 8.0)
    n = bp(noise(8.0, 4), 700, 9000, 1)
    t = np.arange(int(8.0 * SR)) / SR
    e = np.minimum(1, t / .12) * np.where(t < 4.5, 1, np.exp(-(t - 4.5) / 1.3))
    k = min(len(h), len(n))
    x = (n1(hp(h[:k], 300, 1)) * .7 + n1(n[:k]) * .5) * e[:k] * (1 + .12 * lp(noise(8.0, 5), 7, 1)[:k])
    pop = lay((hp(noise(.03, 1), 700, 1) * expdec(.03, .012, .0002), 0, 0), (thump(.1, 230, 110, .008, .05), 0, -3))
    return finish(lay((pop, 0, 0), (x, 60, -7)), 7.6, .0005, 1.6, hpf=120)


def rip(seed, dur=.75):
    """lightning close by: the channel is long and crooked, its pieces arrive one after the other - a cloth torn, then the last hard crack"""
    r = rng(seed)
    out = np.zeros(int((dur + .3) * SR))
    t, k = 0.0, 0
    while t < dur:
        d = r.uniform(.010, .045) * (1.6 if k == 0 else 1)
        y = bp(noise(d * 3, seed * 40 + k), 350, 9000 * (1 - .5 * t / dur), 1) * expdec(d * 3, d * 1.6, .0004)
        g = r.uniform(-9, 0) - 4 * t / dur + (3 if k == 0 else 0)
        o = int(t * SR)
        out[o:o + len(y)] += y[:len(out) - o] * amp(g)
        t += r.uniform(.012, .085)
        k += 1
    return out


def rolling(seed, dur, t0, hold, lumps, fc):
    """thunder walking along the clouds: low noise in uneven waves, 2-4 s before it dies"""
    r = rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = lp(noise(dur, seed, 1.1)[:n], fc, 1) + .7 * bp(noise(dur, seed + 1, .5)[:n], 60, 240, 1)
    e = np.full(n, -9.0)
    for c in np.sort(t0 + (hold - t0) * (np.arange(lumps) + r.uniform(.1, .9, lumps)) / lumps):
        e = np.maximum(e, r.uniform(-4, 0) - ((t - c) / r.uniform(.10, .24)) ** 2 * np.where(t < c, 9, 2.2))
    e = uniform_filter1d(e, int(.05 * SR))
    return hp(x, 28, 2) * amp(e - 17 * np.maximum(0, t - hold)) * np.clip((t - t0 + .3) / .3, 0, 1)


@recipe('boom/thunder_near', 3)
def f(i):   # torn open, one hard blow, then it rolls away for three or four seconds
    a = src([F(397952), F(321164), S(r'strong_but_dull')][i], 0, 9.5)
    o = max(0, onset(a, -18) - int(.05 * SR))
    x = a[o:]
    if len(x) / SR < 8:
        x = np.pad(x, (0, int(8 * SR) - len(x)))
    x = x[:int(8 * SR)]
    blow = .30 + .12 * i
    y = lay((rip(i + 8, blow + .25), 0, -3), (hp(noise(.5, i + 9), 500, 1) * expdec(.5, .30, .001), blow * 1000, -2), (n1(hp(x, 30, 1)), blow * 1000 - 40, 0), (thump(1.6, 66, 24, .2, 1.4, 1.8, .02), blow * 1000 + 10, -4), (rolling(i + 40, 8.0, blow + .3, 3.2 + .4 * i, 5 + i, 700), 0, -5), dur=8.4)
    y = match(y, (-6, -4.5, -6, -8, -10.5, -13, -15.5, -19, -25), 2.0, 7, 3, .6)
    t = np.arange(len(y)) / SR
    return finish(y * amp(-5 * np.clip(t - 4.2, 0, 9)), 8.3, .003, 2.5, hpf=24)


@recipe('boom/thunder_far', 3)
def f(i):   # no edge: it swells, rolls in three or four waves and is gone
    a = src([S(r'long_distant_rolling'), S(r'rolling_thunder'), F(399327)][i], 0, 12)
    x = lp(n1(a), 900, 1)[:int(9 * SR)]
    x = np.pad(x, (0, int(9 * SR) - len(x)))
    y = lay((x, 0, 0), (rolling(i + 60, 9.0, .35, 3.6 + .3 * i, 4 + i, 420), 0, -1), dur=9.0)
    t = np.arange(len(y)) / SR
    return finish(match(y, (-5, -3.8, -5.5, -8.5, -13, -19, -26, -34, -44), 4.0, 8, 3, .7) * amp(-4 * np.clip(t - 4.6, 0, 9)), 9.0, .12, 3.0, hpf=24)


if __name__ == '__main__':
    run(sys.argv[1:])
