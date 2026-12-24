"""People: breath, pain, death, shouts. Real voices (CC0 / CC-BY), worn over a radio or a mask where it fits the game."""
from kit import *

YELL = r'male-gruntyelling'
DEAD = r'male-dead-voice'
STRAIN = r'15-vocal-male-strain'


def person(x, semi=0.0, hpf=110, body=1.5, pres=2.5, drive=1.5):
    x = rate(n1(x), 2 ** (semi / 12)) if semi else n1(x)
    x = denoise(x, None, 12)
    x = eq(hp(x, hpf, 2), ('peak', 230, body, .8), ('peak', 700, -1.5, .9), ('peak', 2900, pres, .7), ('high', 8500, -2))
    x = comp(sat(n1(x) * 1.6, drive), -18, 3, 3, 90, 8)
    return n1(x)


def far_wall(x, g=-15, seed=1):
    """a little open air behind the voice"""
    from spaces import scatter
    ir = scatter([(.045, -5, 14, 2600, -.2), (.12, -9, 28, 1800, .2), (.24, -15, 50, 1200, 0)], .6, 30 + seed, [.7, .7, .65, .55, .45, .3, .2], -10, .05)
    return lay((x, 0, 0), (mono(conv(x, ir)), 0, g))


@recipe('voice/shout', 8)
def f(i):   # "contact": one or two hard syllables
    L = PP(YELL)
    x = ev(L[(i * 7 + 3) % len(L)], 0, gap=.35, maxd=.95, thr=-24, pre=.02)
    return finish(far_wall(person(x, [-1.5, -.5, -2.5, 0, -1, -3, -2, .5][i]), -15, i), 1.1, .004, .3, hpf=95)


@recipe('voice/boss', 5)
def f(i):   # bigger chest, mask in front of the mouth
    L = PP(YELL)
    x = ev(L[(i * 11 + 5) % len(L)], 0, gap=.4, maxd=1.4, thr=-24, pre=.02)
    x = person(x, -4.5 - .4 * i, 70, 4, 1.5, 2.2)
    m = bp(x, 500, 2400, 1)
    return finish(far_wall(lay((x, 0, 0), (sat(m * 2, 2), 2, -11), (lp(rate(x, .5)[:len(x)], 260, 2), 0, -13)), -12, i), 1.7, .004, .5, hpf=60)


@recipe('voice/call', 3)
def f(i):
    L = PP(YELL)
    x = ev(L[(i * 9 + 1) % len(L)], 0, gap=.4, maxd=1.1, thr=-24, pre=.02)
    return finish(far_wall(person(x, -1, 110, 1, 3.5, 2), -13, i), 1.2, .004, .3, hpf=100)


@recipe('voice/death_self', 3)
def f(i):   # air driven out, the body meets the ground with its gear
    L = PP(STRAIN)
    x = person(ev(L[(i * 4 + 2) % len(L)], 0, gap=.5, maxd=1.1, thr=-26, pre=.02), -2, 80, 3, .5, 1.3)
    b = lp(ev(F(346692 + i), 0, maxd=.5), 2200, 1)
    g = best(F(405043), 12, -26, .1, .5)
    return finish(lay((x, 0, 0), (b, 620, 0), (thump(.3, 110, 48, .016, .15, 1.5, .003), 622, -2), (lp(g[i], 4500, 1), 650, -7), (lp(g[i + 4], 3500, 1), 900, -12)), 1.7, .004, .6, hpf=45)


@recipe('voice/hurt', 5)
def f(i):   # being hit: the thud through one's own body, a clenched breath
    from hits import slap
    L = PP(STRAIN)
    v = person(ev(L[(i * 3) % len(L)], 0, gap=.4, maxd=.35, thr=-26, pre=.01), -1.5, 90, 2, 0, 1.2)
    h = PP(r'37-hitspunches.*hits/')
    p = ev(h[(i * 7 + 4) % len(h)], 0, maxd=.25)
    return finish(lay((slap(i + 60, 900), 0, -8), (thump(.22, 135, 52, .014, .11, 1.8, .0008), 0, 0), (lp(n1(p), 1700, 1), 0, -2), (lp(v, 3600, 1), 45, -9)), .5, .0005, .2, hpf=40)


@recipe('voice/breath', 5)
def f(i):   # own breath after a sprint: in through the mouth, out
    a, k = [(F(317477), 0), (F(317478), 1), (F(422342), 1), (F(345464), 1), (F(317477), 2)][i]
    x = ev(a, k, thr=-26, gap=.45, maxd=1.5, pre=.06, ms=25, fo=.3)
    x = denoise(hp(n1(x), 170, 2), None, 14)
    return finish(eq(x, ('peak', 1500, 1, .7), ('high', 7000, -2)), 1.5, .05, .35, hpf=150)


@recipe('voice/heart', 3)
def f(i):   # lub-dub from inside the chest
    r = rng(i)
    k = r.uniform(.97, 1.03)
    a, b = thump(.22, 74 * k, 41, .018, .15, 1.5, .006), thump(.18, 92 * k, 52, .013, .10, 1.4, .005)
    return finish(lp(lay((a, 0, 0), (b, 205, -4)), 220, 2), .5, .004, .15, ceil=-2, hpf=26)


if __name__ == '__main__':
    run(sys.argv[1:])
