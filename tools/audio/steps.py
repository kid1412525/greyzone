"""Footsteps by floor (10 materials × walk / run), landing, jumping, climbing, lying down.

Boots recorded on the real floor, plus a short low push for the body weight. Each floor is EQ'd towards its own balance so the
materials stay apart by ear: concrete = dry slap, tile = bright slap, metal = ring, wood = hollow, gravel / grass / snow = noise bands.
A step is three movements, not one: heel - weight rolling over the sole - push-off. On soft ground each of them presses other grains; the highs close first
and a few last grains fall when the foot has gone. Below 300 Hz every floor carries the same share, so their order stays the same on small speakers.
"""
from kit import *

#            balance per octave band (40 85 175 350 700 1k4 2k8 5k6 11k3)      push f0 f1 t60  dB run/walk  length
FLOOR = {
    'concrete': ((-20, -9, -7.5, -8, -8, -8, -8.5, -12.5, -18.5), (150, 72, .07), (-9, -14), .30),
    'tile': ((-26, -15, -12, -9, -7.5, -6.8, -5, -6.5, -12), (170, 90, .05), (-12, -17), .28),
    'metal': ((-23, -13, -9.5, -8, -6.5, -6, -7, -10.5, -16), (140, 80, .08), (-12, -17), .50),
    'wood': ((-20, -9.5, -5.5, -5.5, -7.2, -8, -9.8, -14.5, -21), (125, 74, .10), (-8, -12), .42),
    'dirt': ((-19, -9, -7, -7.2, -8.4, -9.2, -9.8, -12.5, -17), (120, 62, .08), (-12, -16), .42),
    'grass': ((-34, -23, -18, -12.5, -9.5, -8, -6.2, -7.2, -11.5), (115, 62, .07), (-18, -23), .44),
    'gravel': ((-34, -24, -20, -14, -10, -8, -6, -4.2, -4.8), (120, 66, .06), (-19, -24), .46),
    'snow': ((-26, -16, -13, -10, -8.4, -5.6, -5.6, -10, -15.5), (115, 62, .08), (-15, -19), .49),
    'mud': ((-19, -9, -6.5, -6, -6.8, -8.6, -11.5, -15.5, -21), (110, 60, .10), (-12, -16), .46),
    'water': ((-31, -21, -16, -11, -8.3, -7, -6.6, -7.4, -10.5), (115, 65, .08), (-20, -25), .62),
    'wet': ((-22, -10.5, -9, -9, -8.4, -7.6, -7.2, -9, -13), (145, 72, .06), (-11, -16), .40),       # concrete under a finger of water
}
# soft ground, the three movements: (dB, high-pass, low-pass Hz, rise ms, fall ms)
PHASE = {
    'gravel': ((0, 90, 9000, 2, 26), (-2.5, 700, 11000, 9, 38), (-4, 1300, 12000, 11, 58)),
    'grass': ((0, 110, 8000, 4, 24), (-3, 600, 9000, 14, 36), (-5, 1300, 11000, 14, 50)),
    'snow': ((0, 80, 7000, 7, 26), (-1.5, 500, 7500, 16, 42), (-4, 800, 9000, 12, 60)),
    'dirt': ((0, 70, 8000, 2, 24), (-5, 300, 7000, 9, 36), (-7, 700, 9000, 10, 46)),
    'mud': ((0, 70, 6500, 4, 28), (-3.5, 200, 5000, 14, 44), (-7, 350, 5500, 12, 45)),
}
FILL = {'gravel': (-13, 1800), 'snow': (-15, 900), 'grass': (-16, 1500), 'dirt': (-20, 900)}      # dB, from Hz
CRUMB = {'gravel': (10, -12, 2200, 9000), 'grass': (4, -23, 2500, 9000), 'snow': (3, -25, 1200, 5000), 'dirt': (4, -23, 1500, 7000), 'mud': (2, -24, 500, 2600), 'water': (6, -18, 1800, 8000)}      # last grains: how many, dB, from - to Hz


RUN = {
    'concrete': [(F(273116), 4), (F(273117), 4)], 'tile': [(F(272556), 4), (F(272557), 4)], 'wood': [(F(273399), 4), (F(273409), 4)], 'dirt': [(F(278930), 4), (F(278931), 4)],
    'gravel': [(F(401346), 5), (F(422747), 3)], 'grass': [(F(155920), 4), (F(411148), 4)], 'snow': [(F(382275), 4), (F(262699), 4)],
    'metal': [(F(273116), 7)], 'mud': [(P(r'25-CC0-mud-sfx/mud_0[1-9]'), 1)], 'water': [(F(249911), 5), (F(328168), 3)], 'wet': [(F(273117), 4), (F(273116), 4)],
}
WALK = {     # quiet, close recordings only; hard floors: other strides of the same boots, landed softer (below)
    'concrete': [(F(273117), 9), (F(273116), 9)], 'tile': [(F(272557), 9)], 'wood': [(F(273409), 8), (F(405112), 3)], 'dirt': [(F(278931), 8), (F(278930), 8)],
    'gravel': [(F(422743), 5), (F(398778), 4)], 'grass': [(F(335176), 6), (F(155920), 5)], 'snow': [(F(187381), 5), (F(379207), 4)],
    'metal': [(F(273117), 9)], 'mud': [(F(30934), 6)], 'water': [(F(204014), 1), (F(204013), 1), (F(204018), 1), (F(204017), 1), (F(204032), 1), (F(270423), 2)], 'wet': [(F(273116), 9), (F(273117), 9)],
}
SOFT = {'grass', 'gravel', 'snow', 'mud', 'water'}


@lru_cache(None)
def takes(floor, gait):
    L = []
    for p, n in (RUN if gait == 'run' else WALK)[floor]:
        try:
            if floor == 'mud' and gait == 'run':
                for q in PP(r'25-CC0-mud-sfx/mud_'):
                    L += [t for t in best(q, 1, maxd=.45) if len(t) > .17 * SR]
            else:
                L += best(p, n, maxd=.5)
        except FileNotFoundError as e:
            print('missing', floor, gait, e)
    return L


@lru_cache(None)
def LADDER():
    return best(F(152792), 6, -16, .2, .5) + [ev(F(152795), 0, -18, .16, maxd=.5), ev(F(152796), 1, -18, .16, maxd=.5)]


def ring(x, f, t60, up, seed):
    """inharmonic partials, each a slightly beating pair; `up` = their energy over the energy the recording has in the third of an octave around them"""
    r = rng(seed)
    y = np.zeros(len(x))
    k = min(len(x), int(.2 * SR))
    for q, t6, u in zip(f, t60, up):
        s = modal([q, q * r.uniform(1.006, 1.016)], [t6, t6 * .75], [1, .55], len(x) / SR + .01, seed + int(q), .0015)[:len(x)]
        b = bp(x[:k], q / 1.13, q * 1.13, 2)
        y += s * np.sqrt((b ** 2).sum() / ((s[:k] ** 2).sum() + EPS)) * amp(u)
    return y


def close_top(x, t0=.08, k=1.0):
    """the top of a step closes first: no rustle or hiss runs flat to the end and stops like a cut"""
    t = np.arange(len(x)) / SR
    for fc, tau in ((6500, .030), (3000, .046), (1400, .080)):
        lo = lp(x, fc, 1, True)
        x = lo + (x - lo) * np.exp(-np.maximum(0, t - t0) / (tau * k))
    return x


def bubbles(dur, seed, n=9, lo=900, hi=2000):
    """air caught under the boot: short tones that rise as each bubble nears the surface"""
    r = rng(seed)
    y = np.zeros(int(dur * SR))
    for _ in range(n):
        f, d = np.exp(r.uniform(np.log(lo), np.log(hi))), r.uniform(.018, .045)
        t = np.arange(int(d * 1.6 * SR)) / SR
        s = np.sin(2 * np.pi * f * (t + .5 * r.uniform(2, 6) * t * t)) * np.exp(-t / d * 3.2) * np.minimum(1, t / .0015)
        k = int(r.beta(1.2, 2.2) * (len(y) - len(s)))
        y[k:k + len(s)] += s * r.uniform(.3, 1)
    return y


# a walkway: frame, tread and grating, none of them in tune with another
TREAD = np.array([318, 512, 845, 1370, 2240])
PLATE = [386113, 386114, 386111]


def part(y, a, b, rise, tau, at=0.0):
    """one movement of a foot, cut out of a recorded step: its loudest stretch, `rise` / `tau` ms"""
    y = lp(hp(y, a, 1), b, 1)
    o = max(0, int(np.argmax(env_ms(y, 8))) - int((.004 + rise / 1000) * SR) + int(at * SR))
    y = y[o:o + int((rise * 3 + tau * 6) / 1000 * SR)]
    t = np.arange(len(y)) / SR * 1000
    return fade(y * (1 - np.exp(-t / rise)) * np.exp(-np.maximum(0, t - rise) / tau), .0005, .02)


def crumbs(y, floor, r, t0, t1):
    """the last grains: a few, at odd times, each its own size"""
    n, _, a, b = CRUMB[floor]
    q = hp(y, a, 2)
    out = np.zeros(int((t1 + .05) * SR))
    for t in np.sort(r.uniform(t0, t1, r.integers(max(2, n - 1), n + 1))):
        o, m = int(r.uniform(.02, .7) * len(q)), int(r.uniform(.004, .013) * SR)
        g = q[o:o + m]
        if len(g) < m // 2 or np.abs(g).max() < 1e-6:
            continue
        g = lp(n1(g) * np.exp(-np.arange(len(g)) / len(g) * 4), b * r.uniform(.5, 1), 1) * r.uniform(.35, 1)
        k = int(t * SR)
        out[k:k + len(g)] += g[:len(out) - k]
    return out


def lows(x, want=2.1, lim=7.0):
    """what lies below 300 Hz weighs the same on every floor: loudness of the whole against the loudness without it (dB)"""
    lo = lr2(x, 300, False)
    hi = lr2(x, 300, True)
    g0, g1 = -lim, lim
    for _ in range(12):
        g = (g0 + g1) / 2
        g0, g1 = (g, g1) if loud(hi + lo * amp(g), .4) - loud(hi, .4) < want else (g0, g)
    return hi + lo * amp(g)


def lr2(x, f, high):
    c = hp if high else lp
    return c(c(x, f, 2), f, 2)


def step(floor, gait, i):
    T = takes(floor, gait)
    run = gait == 'run'
    r = rng(i * 31 + len(floor) + run)
    y = T[(i if run or len(T) < 9 else 2 * i + 1) % len(T)]
    y = snap(y, -7, .012 if floor in SOFT else .004)      # heel down = time zero, everything below is layered on it
    bal, (f0, f1, t6), g, dur = FLOOR[floor]
    y = rate(y, r.uniform(.96, 1.04) * (1 if i < len(T) else 1.05))
    y = transient(hp(n1(y), 60, 2), 3 if run else -3, -1)
    if not run:
        y = lp(y, 7500, 1)
    t0 = 12 if floor in SOFT and floor not in PHASE else 4
    o, o2 = T[(i + 3) % len(T)], T[(i + 5) % len(T)]      # other steps of the same boots
    roll, off = (r.uniform(46, 88), r.uniform(122, 188)) if run else (r.uniform(68, 120), r.uniform(155, 232))      # ms: the weight comes over the sole; the ball of the foot leaves
    if floor in PHASE:
        p = PHASE[floor]
        L = [(part(y, *p[0][1:]), 0, 0), (part(rate(snap(o, -9, .012), r.uniform(.92, 1.1)), *p[1][1:]), roll, p[1][0] + r.uniform(-1.5, 1.5)), (part(rate(snap(o2, -9, .012), r.uniform(1.0, 1.2)), *p[2][1:]), off, p[2][0] + r.uniform(-1.5, 1.5) - (0 if run else 1))]
        if floor == 'mud':        # the boot has to come out again: suction, then air running in under it
            q = bp(rate(snap(o2, -9, .012), r.uniform(1.15, 1.4))[::-1], 260, 3000, 1)[-int(.11 * SR):]
            t = np.arange(int(.034 * SR)) / SR
            pop = np.sin(2 * np.pi * np.cumsum(r.uniform(300, 400) + r.uniform(11000, 17000) * t) / SR) * np.minimum(1, t / .003) * np.exp(-t / .010)
            L += [(fade(q, .06, .006), off - 74, -7), (pop, off + 32, -11), (bubbles(.10, 700 + i + 10 * run, 3, 500, 1300), off + 30, -19)]
        if floor == 'snow':       # packed snow gives way in small jerks: a creak at 1-3 kHz that climbs while the weight comes on
            n = int(.13 * SR)
            t = np.arange(n) / SR
            jerk = np.zeros(n)
            for k in np.cumsum(r.uniform(.0045, .0105, 24)):
                if k < .125:
                    jerk[int(k * SR)] = r.uniform(.4, 1)
            f = 1150 * r.uniform(.9, 1.15) * (1 + 6.5 * t)
            tone = np.sin(2 * np.pi * np.cumsum(f * (1 + .02 * r.standard_normal(n))) / SR) + .7 * np.sin(2 * np.pi * np.cumsum(f * 1.63) / SR + 1) + 1.1 * bp(noise(.13, 500 + i), 1100, 3000, 1)[:n]
            gr = signal.lfilter([1], [1, -np.exp(-1 / (.0016 * SR))], jerk)
            L.append((fade(tone * gr * np.sin(np.pi * t / .13) ** .7, .006, .03), roll - 34, -5 if run else -6))
        if floor in FILL:             # the grains between the movements do not wait for the next one
            g = hp(rate(snap(T[(i + 4) % len(T)], -9, .012), r.uniform(.9, 1.15)), FILL[floor][1], 1)[:int(.24 * SR)]
            e = env_ms(g, 25)
            t = np.arange(len(g)) / SR
            L.append((n1(g / np.maximum(e, e.max() * .05)) * np.minimum(1, t / .02) * np.exp(-t / .14) * (1 + .5 * lp(noise(len(g) / SR + .01, 640 + i, 0), 60, 1)[:len(g)]), 8, FILL[floor][0]))
        c = CRUMB[floor]
        L.append((crumbs(o, floor, r, (off + 45) / 1000, (off + 45) / 1000 + (.10 if floor != 'gravel' else .13)), 0, c[1] + r.uniform(-2, 2)))
        y = lay(*L)
    elif floor == 'metal':      # boot on a tread: the sole, the plate it hits, the grating that keeps ringing
        L = LADDER()
        tr = snap(L[(i * 3 + (0 if run else 1)) % len(L)], -8, .003)      # the same kind of boot on real steel treads
        pl = snap(ev(F(PLATE[i % 3]), i // 3, thr=-14, gap=.25, maxd=.7), -8, .003)
        y = lay((lp(y, 4200, 1), 0, -8), (rate(tr, r.uniform(.80, .93)), t0 - 1, 0), (lp(rate(pl, r.uniform(.36, .50)), 5200, 1), t0, -4 if run else -6), (fade(lp(rate(snap(L[(i * 3 + 2) % len(L)], -8, .003), r.uniform(.85, 1)), 3800, 1)[:int(.1 * SR)], .001, .06), roll, -9))
    elif floor == 'water':    # splash, drops falling back, bubbles
        q = hp(snap(o, -9, .01), 1500, 2)
        y = lay((y, 0, 0), (fade(q, .03, .08), 105 + 50 * r.random(), -12), (bubbles(.30, 400 + i + 10 * run), 105, -18))
    elif floor == 'wet':      # the sole claps on the film, water runs out from under it, a few drops land around it, and it lets go of the floor with a small kiss
        W = takes('water', 'run' if run else 'walk')
        w1, w2 = (hp(rate(snap(W[(i * 2 + k) % len(W)], -9, .008), r.uniform(1.05, 1.3)), 900, 1) for k in (0, 1))
        q = fade(lp(snap(o, -8, .003), 3400, 1)[:int(.09 * SR)], .001, .06)
        kiss = bp(rate(snap(o2, -9, .004), 1.3)[::-1], 700, 4200, 1)[-int(.03 * SR):]
        y = lay((lp(y, 6000, 1), 0, -1), (fade(w1[:int(.12 * SR)], .001, .08), 1, -4 if run else -6), (q, roll * 1.08, -8), (fade(w2[int(.03 * SR):int(.13 * SR)], .012, .07), roll, -9), (fade(kiss, .012, .003), off - 26, -13), (bubbles(.16, 900 + i + 10 * run, 5, 1500, 4200), 60, -20), (crumbs(W[(i * 2 + 1) % len(W)], 'water', r, .16, .34), 0, -18))
    else:                     # hard floors: heel, then the sole comes down flat - softer, duller, never at the same distance
        q = fade(lp(snap(o, -8, .003), 4800 if floor == 'tile' else 3600, 1)[:int(.09 * SR)], .001, .06)
        n_ = int(.22 * SR)                                   # between heel and sole the boot does not hover: the edge of it grinds over the floor, a dirty one on concrete, a clean one on tiles
        gz = bp(noise(.22, 820 + i + 10 * run), *{'concrete': (450, 4200), 'tile': (1800, 7500), 'wood': (240, 1500)}[floor], 1)[:n_]
        t_ = np.arange(n_) / SR
        gz = gz * (1 - np.exp(-t_ / .004)) * np.exp(-t_ / {'concrete': .040, 'tile': .030, 'wood': .055}[floor]) * (1 + .6 * lp(noise(.22, 840 + i, 0), 90, 1)[:n_])
        y = lay((y, 0, 0), (q, roll * 1.08, (-10 if run else -11.5) + r.uniform(-2, 1.5)), (n1(gz), 5, {'concrete': -14, 'tile': -17, 'wood': -13}[floor]))
    push = thump(.2, f0 * r.uniform(.94, 1.06), f1 * r.uniform(.95, 1.05), .012, t6, 1.3, .002)
    x = lay((y, 0, 0), (push, t0 - 2 + 2 * r.random(), g[0 if run else 1] + r.uniform(-1, 1)))
    b = np.array(bal, float) + r.normal(0, .4, 9)
    if not run:
        b = b + np.array([-1, -1.5, -1, 0, 0, .3, 0, -.5, -1.5])
    x = match(x, b, .22, 9, 4, .92)
    n = np.arange(len(x)) / SR
    if floor == 'water':      # a step has an end: the rustle of the recording is not allowed to stay flat
        x = contour(x, [(.015, 0), (.142, -5), (.27, -12), (.37, -22), (.48, -38), (.62, -55)], .7, 3, 16, 12, .012)
    if floor == 'metal':
        k = r.uniform(.95, 1.06)
        pick = [j for j in range(5) if j != (i * 2 + run) % 5]              # not every bar of the grating answers every time
        x = x + ring(x, TREAD[pick] * k * r.uniform(.985, 1.015, 4), np.array([.20, .17, .15, .12, .09])[pick], np.array([3, 3.5, 4, 3.5, 2.5])[pick] + (0 if run else -.5), 60 + i + 9 * run)
    elif floor == 'wood':     # boards over a hollow, and the edge of the sole on them
        k = r.uniform(.94, 1.07)
        x = x + ring(x, np.array([158, 236, 305, 470]) * k, (.24, .21, .19, .16), (1, 2, 2, 1), 80 + i)
        kn = lambda q, sd: modal(np.array([880, 1290, 1730, 2380]) * q, [.030, .024, .019, .014], [.8, 1, .8, .5], .07, sd, .0004)
        x = lay((x, 0, 0), (kn(k, 95 + i), t0, -5.5 if run else -8), (kn(k * r.uniform(.9, 1.12), 195 + i), roll * 1.08, -13))
    elif floor == 'tile':     # one hard click of the heel on glaze
        k = r.uniform(.93, 1.08)
        x = lay((x, 0, 0), (modal(np.array([2650, 3300, 3950]) * k, [.016, .013, .010], [1, .8, .6], .05, 90 + i), t0, -8 if run else -11))
    if floor in PHASE:
        end = off / 1000 + .05
        x = close_top(x, end - .02, {'gravel': 1.5, 'snow': 1.1, 'mud': 1.0}.get(floor, .8))
        x = x * amp(-np.maximum(0, n - end) * {'gravel': 35, 'snow': 45, 'mud': 45}.get(floor, 55))            # the foot is gone; the last grains fall on their own, nothing is cut
    else:
        x = close_top(x, {'water': .20, 'wet': .14}.get(floor, .10), 1.25 if floor in ('water', 'wet') else 1.0)
    if floor in ('concrete', 'tile', 'wood'):               # a hard floor: struck and gone. What stays is the room
        x = x * amp(-np.maximum(0, n - {'concrete': .03, 'tile': .03, 'wood': .06}[floor]) * {'concrete': 90, 'tile': 105, 'wood': 40}[floor])
    x = eq(x, ('peak', 2050, 3 if floor in ('concrete', 'tile', 'metal', 'wood', 'dirt') else 1.5, 1.1))      # what the head filter takes away from somebody close by
    x = lows(x, {'grass': .6, 'gravel': .4, 'water': .7, 'snow': 1.1, 'dirt': 1.5, 'mud': 1.6, 'tile': 1.3}.get(floor, 2.1))      # (earth, stones and snow swallow the thud)
    x = sat(n1(x) * (1.4 if run else 1.2), 1.2)
    return finish(x, (dur if run else dur * (1.06 if floor in PHASE else .95)), .0015, dur * (.27 if floor in PHASE else .35), hpf=60 if floor == 'grass' else 45)


for _f in FLOOR:
    for _g in ('run', 'walk'):
        recipe(f'step/step_{_f}_{_g}', 7)(lambda i, _f=_f, _g=_g: step(_f, _g, i))


def _landing(floor, i):
    a, b = step(floor, 'run', i * 2), step(floor, 'run', i * 2 + 1)
    f0, f1, t6 = FLOOR[floor][1]
    x = lay((a, 0, 0), (b, 26 + 9 * i, -3), (thump(.3, f0 * .8, f1 * .8, .02, .16, 1.6, .003), 4, -3))
    return finish(sat(n1(x) * 1.6, 1.3), .5, .002, .22, hpf=38)


for _f in FLOOR:
    recipe(f'step/land_{_f}', 2)(lambda i, _f=_f: _landing(_f, i))

GEAR = F(405043)


@recipe('step/jump', 3)
def f(i):   # push-off: a boot scrape, cloth and gear
    E = best(GEAR, 14, -26, .1, .5)
    return finish(lay((step('concrete', 'walk', i + 2), 0, -4), (lp(E[i * 4 % len(E)], 6000, 1), 20, -3), (lp(E[(i * 4 + 5) % len(E)], 5000, 1), 90, -8)), .36, .003, .18, hpf=60)


@recipe('step/vault', 3)
def f(i):   # hands on the edge, body over it, gear dragging
    E = best(GEAR, 18, -28, .1, .7)
    palm = lp(ev(F(346692 + i % 3), 0, maxd=.25), 2500, 1)
    return finish(lay((palm, 0, -2), (E[(i * 3) % len(E)], 60, -4), (lp(E[(i * 3 + 6) % len(E)], 4500, 1), 190, -5), (step('concrete', 'walk', i), 330, -8)), .75, .003, .3, hpf=60)


@recipe('step/prone', 3)
def f(i):
    E = best(GEAR, 18, -28, .1, .7)
    b = lp(ev(F(346693 + i % 3), 0, maxd=.4), 1600, 1)
    return finish(lay((lp(E[(i * 5 + 1) % len(E)], 5000, 1), 0, -5), (b, 120, 0), (lp(E[(i * 5 + 4) % len(E)], 4000, 1), 180, -8)), .6, .006, .25, hpf=55)


@recipe('step/cloth', 5)
def f(i):
    y = best(F(208689), 7, -26, .15, .5)
    return finish(lp(hp(y[i % len(y)], 260, 1), 5500, 1), .34, .02, .18, hpf=160)


if __name__ == '__main__':
    run(sys.argv[1:])
