"""Ambience: long stereo beds that loop without a seam, and the single events placed around the listener."""
from kit import *
from hits import S


def bed(path, dur, a=0.0, hpf=40, nr=0, st=True, xf=3.0):
    """a stretch of a recording made long enough (overlapping passes) for a loop"""
    x = src(path, a, None, True)
    if np.corrcoef(x[:, 0], x[:, 1])[0, 1] > .97:
        w2 = _wide(path, dur, a, hpf, nr, xf)
        x = x if w2 is None else w2
    if nr:
        x = denoise(x, None, nr)
    x = hp(x, hpf, 1)
    need = int((dur + xf) * SR)
    f = min(int(3 * SR), len(x) // 3)
    out = np.zeros((need + len(x), 2))
    t, k = 0, 0
    while t < need:
        y = np.array(x if k % 2 == 0 else x[:, ::-1])          # every other pass with the sides swapped: no obvious repeat
        s = int((k * .37 % 1) * len(x) * .25) if k else 0
        y = y[s:]
        w = np.ones(len(y))
        w[:f] = np.sin(np.linspace(0, np.pi / 2, f)) if k else 1
        w[-f:] *= np.cos(np.linspace(0, np.pi / 2, f))
        out[t:t + len(y)] += y * w[:, None]
        t += len(y) - f
        k += 1
    y = out[:need]
    return y / (np.sqrt((mono(y) ** 2).mean()) + EPS) * .1


def _wide(path, dur, a, hpf, nr, xf):
    """mono recording: the other side hears the same place at another moment → space around the head instead of a point inside it"""
    x = mono(src(path, a, None, True))
    k, f = int(len(x) * .43), int(.8 * SR)
    if len(x) < 5 * SR:
        return None
    w = np.sin(np.linspace(0, np.pi / 2, f))
    z = np.concatenate([x[k:-f], x[-f:] * w[::-1] + x[:f] * w, x[f:k]])
    return np.stack([x[:len(z)], z], 1) @ np.array([[1, .38], [.38, 1]])


def widen(x, d=.013, k=.55):
    """mono recordings: decorrelate the sides a little"""
    m = mono(x)
    a = np.concatenate([np.zeros(int(d * SR)), hp(m, 200, 1)])[:len(m)]
    return np.stack([m + k * a, m - k * a], 1)


def swell(dur, seed, lo=-4, hi=3, rate_=.08):
    """slow random gusts (periodic, so the loop stays seamless)"""
    r = rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / n * 2 * np.pi
    m = np.zeros(n)
    K = max(2, int(rate_ * dur))
    for k in range(1, K * 2 + 1):
        m += r.normal() / np.sqrt(k) * np.sin(k * t + r.uniform(0, 6.28))
    m = (m - m.min()) / (m.max() - m.min())
    return amp(lo + (hi - lo) * m)[:, None]


def hum(dur, f0, parts, seed=0, drift=.0008):
    """mains / machine tone with whole periods in the loop"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = rng(seed)
    y = np.zeros((n, 2))
    for k, g in parts:
        f = round(f0 * k * dur) / dur
        p = r.uniform(0, 6.28)
        w = 1 + .15 * np.sin(2 * np.pi * round(.13 * dur * (1 + .3 * k)) / dur * t + p)
        y[:, 0] += amp(g) * np.sin(2 * np.pi * f * t + p) * w
        y[:, 1] += amp(g) * np.sin(2 * np.pi * f * t + p + .5) * w
    return y * .1


def delines(x, k=.7, seed=0, sway=.45, lo=90):
    """lines that stand still (fans, ballasts) are taken down and drift slowly, so the ear stops hanging on them. k = share of their height removed"""
    from scipy.ndimage import median_filter
    from scipy.signal import fftconvolve
    m, N = mono(x), 8192
    P = np.median(np.abs(np.stack([np.fft.rfft(m[i:i + N] * np.hanning(N)) for i in range(0, len(m) - N, N)])), 0)
    ex = np.clip(20 * np.log10((P + EPS) / (median_filter(P, 61) + EPS)), 0, 30)
    ex[:int(lo / SR * N)] = 0
    w = np.hanning(9)
    ex = np.convolve(np.where(ex > 2.5, ex, 0), w / w.max(), 'same')
    y = []
    for q in (k, k * sway):
        h = np.roll(np.fft.irfft(amp(-np.clip(ex * q, 0, 26))), N // 2) * np.hanning(N)
        y.append(fftconvolve(x, h[:, None], 'same'))
    r = rng(seed)
    t = np.arange(len(x)) / SR
    a = .5 + .3 * np.sin(2 * np.pi * t / 13.1 + r.uniform(0, 6)) + .2 * np.sin(2 * np.pi * t / 7.7 + r.uniform(0, 6))
    return y[0] * a[:, None] + y[1] * (1 - a[:, None])


def loop(parts, dur, xf=3.0, lufs=-24, bal=None):
    """parts: [(bed, dB)] → loop of `dur` s at the given loudness"""
    n = int((dur + xf) * SR)
    x = sum(p[0][:n] * amp(p[1]) if len(p[0]) >= n else np.concatenate([p[0], p[0]])[:n] * amp(p[1]) for p in parts)
    y = loopify(x, dur, xf)
    c = np.sqrt((y ** 2).mean(0))
    y = y * (np.sqrt((c ** 2).mean()) / c) ** .9                      # neither side of the head is louder for half a minute
    if bal is not None:
        s = np.stack([mono(y)[i:i + int(4 * SR)] for i in range(0, len(y) - int(4 * SR), int(6 * SR))]).mean(0) if False else y
        y = match(np.concatenate([y, y[:int(2 * SR)]]), bal, dur, 8, 3, .6)
        y = np.concatenate([y[int(dur * SR):int(dur * SR) + int(.5 * SR)], y[int(.5 * SR):int(dur * SR)]]) if False else loopify(np.concatenate([y[int(1 * SR):int(dur * SR)], y[:int(3 * SR)]])[:int((dur + 1) * SR)], dur, 1.0)
    import pyloudnorm
    y = y * amp(lufs - pyloudnorm.Meter(SR).integrated_loudness(y))
    return limit(y, -3)


_place = {}


def across(x, place, fc=20000):
    """the same thing from the far side of a place: only what floor, walls and roof hand on is left of it"""
    if not _place:
        from spaces import build
        _place.update(build())
    y = lp(conv(mono(x), _place[place])[:len(x)], fc, 1)
    return y / (np.sqrt((y ** 2).mean()) + EPS) * .1


def flow(dur, f, seed, sway=.10):
    """something running through a pipe behind the wall: narrow bands that breathe, each at its own pace"""
    y = 0
    for k, (f0, q, g) in enumerate(f):
        b = np.stack([noise(dur, seed + 7 * k), noise(dur, seed + 7 * k + 3)], 1)
        b = bp(b, f0 / (1 + .5 / q), f0 * (1 + .5 / q), 1)
        y = y + b / (np.sqrt((b ** 2).mean()) + EPS) * amp(g) * swell(dur, seed + 5 * k, -5, 2, sway)[:len(b)]
    return y / (np.sqrt((y ** 2).mean()) + EPS) * .1


@recipe('bed/yard', 1)
def f(i):   # 物流区画: wind over a flat yard, a sheet metal shed creaking, far machinery of a dead port
    D = 30
    a = bed(S(r'whistling_wind'), D, 1, 45)
    b = bed(S(r'light_wind_with_metal'), D, 1, 120)
    g = swell(D + 3, 1)[:int((D + 3) * SR)]
    c = bp(np.stack([noise(D + 3, 41, .5), noise(D + 3, 42, .5)], 1)[:len(g)], 1300, 6500, 1) * g ** 1.6 * .1      # the metal in b ticked at an even pace: only its low creaking stays, dust and dry grass in the gusts instead
    return loop([(lp(a, 3800, 1) * g, 0), (lp(b, 750, 3), -7), (c, -17), (hum(D + 3, 50, [(1, -8), (2, -12), (3, -18)], 1), -24)], D, lufs=-25)


@recipe('bed/snow', 1)
def f(i):   # 研究施設: dry arctic wind, whistling at the edges of the building
    D = 32
    a = bed(S(r'cold_arctic'), D, 1, 50)
    b = bed(S(r'blizzard_wind_cold'), D, 1, 160)
    c = bp(np.stack([noise(D + 3, 3, .6), noise(D + 3, 4, .6)], 1), 1800, 7000, 1) * swell(D + 3, 5, -14, 0, .15)
    return loop([(a, 0), (b, -5), (c * .1, -13)], D, lufs=-24)


@recipe('bed/street', 1)
def f(i):   # 旧市街: gusts between the houses, wires, nothing alive
    D = 30
    a = bed(S(r'gusty_desert'), D, 0, 70)
    b = bed(S(r'phoenix'), D, 0, 90)
    c = bed(S(r'eerie_wind_strong'), D, 1, 260)
    return loop([(a, 0), (b, -4), (lp(c, 2200, 1) * swell(D + 3, 8, -10, 0), -15), (hum(D + 3, 50, [(1, -14), (2, -8), (4, -16)], 2), -27)], D, lufs=-25)


@recipe('bed/harbor', 1)
def f(i):   # 港: lapping water, a slow open sea behind it, wind
    D = 32
    a = bed(F(275617), D, 0, 60)
    b = bed(S(r'slow_river'), D, 1, 140)
    c = bed(S(r'close_up_surf'), D, 2, 60)
    d = bed(S(r'whistling_wind'), D, 5, 60)
    return loop([(a, -2), (b, -5), (lp(c, 1500, 1), -8), (lp(d, 2200, 1), -7)], D, lufs=-24)


@recipe('bed/shell', 1)
def f(i):   # inside a cold building: wind pressing on the walls, two hollow notes of the rooms when it does, hardly any air in between
    D = 26
    a = bed(S(r'whistling_wind'), D, 9, 45)
    b = bed(S(r'steady_wind'), D, 0, 60)
    rm = np.stack([noise(D + 3, 11, 1.6), noise(D + 3, 12, 1.6)], 1) * .1
    n = flow(D + 3, [(68, 9, 0), (112, 11, -3), (171, 12, -9)], 15, .12)
    hush = ('peak', 460, -4, .6)
    return loop([(eq(lp(a, 420, 2), hush) * swell(D + 3, 13), 0), (eq(lp(b, 260, 2), hush), -4), (n * swell(D + 3, 13), -5), (eq(lp(rm, 1200, 1), hush), -16)], D, lufs=-28)


@recipe('bed/lab', 1)
def f(i):   # 研究棟: two or three machines that hold their notes far off, air in the ducts, little in between
    D = 28
    a = bed(F(279043), D, .3, 50)
    b = bed(F(372548), D, .5, 60)
    c = bed(S(r'exhaust_fan'), D, 1, 60)
    a, b, c = delines(a, .85, 1), delines(b, .85, 2), delines(c, .85, 3)
    w = swell(D + 3, 44, -4, 2, .12)
    hush = ('peak', 450, -7, .45)                            # 200 Hz - 1 kHz is where steps and voices live
    top = lambda x: lp(lp(x, 2100, 1), 6500, 1)              # falls off evenly, no edge at 5 kHz
    ballast = hum(D + 3, 50, [(1, -7), (2, -3), (3, -9), (4, -15), (6, -21)], 3)
    fan = hum(D + 3, 59, [(1, -4), (2, -8), (3, -17)], 31)
    whine = ('peak', 1000, -9, 1.6)                          # the note some machine held at 1 kHz: after an hour one hears nothing else
    y = loop([(eq(top(a), hush, whine) * w, 0), (eq(lp(b, 1400, 1), hush, whine), -5), (eq(lp(c, 1200, 1), hush, whine), -9), (ballast, -12), (fan * swell(D + 3, 45, -5, 1, .10), -13), (across(a, 'corridor', 2500), -15)], D, lufs=-28)
    return y


@recipe('bed/tunnel', 1)
def f(i):   # 地下鉄: a station hall with a high roof and its two tubes. Slow air, a thin run of water along the track, a fall of it somewhere down the line, a transformer
    D = 32
    a = bed(S(r'loud_exhaust|cold_arctic'), D, 3, 40)
    b = lp(limit(bed(F(392668), D, 0, 90), -14, 1, 60), 5200, 1)      # water runs, it does not hammer: single drops are events of their own
    k = limit(bed(F(343741), D, .5, 500), -10, 1, 60)                 # drops of a real cave, from everywhere
    w = across(hp(bed(F(348826), D, 3, 120), 200, 1), 'tunnel', 1500)       # what falls at the far end, handed on by eighty metres of wall
    t = flow(D + 3, [(168, 5, 0), (246, 6, -4), (331, 6, -7)], 25) * swell(D + 3, 25, -9, 1, .10)      # the tube hums when air moves through it
    rm = np.stack([noise(D + 3, 21, 2.0), noise(D + 3, 22, 2.0)], 1) * .1
    y = loop([(lp(a, 200, 2) * swell(D + 3, 23, -7, 3, .10), 1), (across(b, 'vault', 1500), -24), (across(k, 'vault', 3000), -24), (w, -19), (t, -5), (rm, -4), (hum(D + 3, 50, [(1, -6), (2, 0), (4, -7), (6, -12), (8, -19)], 4), -13)], D, lufs=-26)
    return limit(eq(y, ('low', 120, -8), ('peak', 1150, 1.5, .6), ('high', 3000, -1.5)), float(db(np.sqrt((y ** 2).mean()))) + 12, 2, 80)


def _babble(n, seed):
    """level of running water: uneven at 1-6 Hz, mean 1"""
    r = lp(np.abs(bp(noise(n / SR + .1, seed)[:n], 400, 3000, 1)), 5, 2)
    s = lp(np.abs(noise(n / SR + .1, seed + 1)[:n]), 1.2, 2)
    y = (r - r.mean()) / r.std() * .45 + (s - s.mean()) / s.std() * .35 + 1
    return np.clip(y, .15, 2)


@recipe('bed/gallery', 1)
def f(i):   # ダムの監査廊: a wet pipe of concrete, two metres wide, inside the dam. The gutter beside the boots, the sump it all falls into, the river felt through the wall
    D = 30
    g = lp(eq(delines(bed(F(405137), D, .4, 350), 1, 58, .9), ('peak', 2600, -2, .8)), 5600, 2)
    n = limit(delines(bed(F(371830), D, .05, 400), 1, 59, .9), -12, 1, 50)
    g = g * (.55 + .45 * np.clip(_babble(len(g), 60), 0, 2))[:, None]          # water in a gutter is never even: it chuckles, slaps, runs thin
    w = across(hp(bed(F(348826), D, 3, 100), 160, 1), 'gallery', 1900)
    r = lp(bed(F(348826), D, 9, 28), 95, 2)
    tube = flow(D + 3, [(74, 8, -2), (149, 9, 0), (224, 9, -5), (298, 10, -7)], 55) * swell(D + 3, 56, -6, 1, .10)      # wall to wall 2.3 m
    y = loop([(g * swell(D + 3, 57, -3, 1.5, .12) * np.array([[1.25, .6]]), -7), (across(g, 'gallery', 3600), -12), (across(n, 'gallery'), -22), (w * swell(D + 3, 58, -2, 1, .08), -4), (r / np.sqrt((r ** 2).mean()) * .1, -3), (tube, -8), (hum(D + 3, 50, [(1, -5), (2, -9)], 7), -26)], D, lufs=-26)
    k = SR
    for j in range(3):                                          # two notes that never stop (1.6 and 4.2 kHz) are what one still hears at home: taken out of the finished round
        y = delines(np.concatenate([y[-k:], y, y[:k]]), .9, 90 + j, 1, 600)[k:-k]
    return limit(y, float(db(np.sqrt((y ** 2).mean()))) + 12, 2, 80)


@recipe('bed/space_low', 1)
def f(i):   # 宇宙基地の地下: the reactor hall and the machines that keep the base alive. Coolant in pipes behind the walls, slow pumps with a hall around them
    D = 30
    a = delines(bed(F(372548), D, .5, 40), .85, 61)
    b = bed(S(r'submarine_control_room'), D, 1, 50)
    t = np.arange(int((D + 3) * SR)) / SR
    beat = (.5 + .5 * np.sin(2 * np.pi * 24 / D * t)) ** 4               # 24 strokes per loop
    pump = stereo(n1(lp(noise(D + 3, 62, 1.2), 150, 2) * beat))
    pump = pump + .8 * n1(across(pump, 'vault', 900))
    pipe = flow(D + 3, [(212, 5, -2), (318, 6, 0), (540, 5, -5), (905, 5, -11)], 63, .14)
    y = loop([(across(lp(a, 900, 1), 'vault', 1600), -3), (lp(b, 300, 1), -7), (pump / np.sqrt((pump ** 2).mean()) * .1, 0), (across(pipe, 'vault', 2200), -10), (pipe, -17), (hum(D + 3, 50, [(1, -2), (2, -4), (3, -12), (4, -10), (6, -19)], 64), -11), (hum(D + 3, 41.2, [(1, -3), (2, -7), (3, -13)], 65) * swell(D + 3, 66, -7, 0, .10), -14)], D, lufs=-26)
    return limit(eq(y, ('low', 125, 5), ('peak', 380, -3.5, .8), ('high', 1300, -10)), float(db(np.sqrt((y ** 2).mean()))) + 12, 2, 80)


@recipe('bed/valley', 1)
def f(i):   # 灰沢ダム: a wooded valley at night, the river far below, air moving in the cedars; the fall of the spillway has a place of its own
    D = 32
    a = bed(S(r'gusty_desert'), D, 0, 60)
    b = bed(S(r'light_wind_with_metal|steady_wind'), D, 1, 200)
    w = bed(F(348826), D, 5, 70)
    g = swell(D + 3, 71, -6, 3, .12)
    lv = bp(np.stack([noise(D + 3, 72, .5), noise(D + 3, 73, .5)], 1), 1100, 5200, 1) * g[:int((D + 3) * SR)] ** 1.7      # needles: a soft sieve of air, only in the gusts
    n = int((D + 3) * SR)
    return loop([(lp(a, 1500, 1)[:n] * g[:n], 0), (lp(b, 700, 1)[:n], -9), (lp(eq(w, ('peak', 900, -5, .6)), 1100, 1)[:n] * swell(D + 3, 74, -2, 1, .06)[:n], -5), (lv / np.sqrt((lv ** 2).mean()) * .1, -14)], D, lufs=-26)


@recipe('bed/hull', 1)
def f(i):   # 船内: generator far below, water on the plates
    D = 28
    a = bed(S(r'submarine_control_room'), D, 1, 45)
    b = bed(S(r'slow_river'), D, 4, 90)
    c = bed(S(r'whistling_wind'), D, 3, 45)
    hush = ('peak', 450, -5, .5)
    return loop([(eq(lp(a, 900, 1), hush), 0), (eq(lp(b, 900, 1), hush), -5), (lp(c, 300, 2), -5), (hum(D + 3, 25, [(1, -7), (2, -3), (3, -8), (4, -9), (6, -17)], 5), -12)], D, lufs=-27)


@recipe('bed/hideout', 1)
def f(i):   # 隠れ家: generator behind a wall, a fan, a room with cloth in it
    D = 30
    a = bed(F(406110), D, .5, 45)
    b = bed(F(241701), D, .3, 60)
    return loop([(lp(a, 260, 2), 0), (lp(b, 1500, 1), -9), (hum(D + 3, 50, [(1, -4), (2, -8), (3, -15), (4, -18)], 6), -14)], D, lufs=-28)


@recipe('bed/rain_out', 1)
def f(i):   # the sheet of it, far off and all around; what falls close by is rain_near
    D = 26
    a = bed(F(320063), D, .5, 90)
    b = bed(F(382582), D, .5, 200)
    a, b = hp(a, 130, 2), hp(b, 150, 2)                                # the rumble in the recordings is traffic and wind, not rain
    thin = [('peak', 2400, -10.5, .5), ('peak', 300, -3.5, .7)]       # 1-6 kHz stays thin: steps are heard there
    return loop([(eq(a, *thin), 0), (eq(b, *thin), -5)], D, lufs=-22)


def _drops(dur, seed, rate_, lo, hi, wet=.25):
    """single drops: a tick each, some of them in a puddle with the small bubble that follows"""
    r = rng(seed)
    n = int(dur * SR)
    y = np.zeros((n + SR, 2))
    for t in np.sort(r.uniform(0, dur, int(rate_ * dur))):
        fc, d = np.exp(r.uniform(np.log(lo), np.log(hi))), r.uniform(.0012, .005)
        m = int(d * 6 * SR)
        q = np.arange(m) / SR
        x = bp(r.standard_normal(m), fc / 1.5, min(fc * 1.5, 19000), 1) * np.exp(-q / d) * np.minimum(1, q / .0002)
        x = n1(x)
        if r.random() < wet:
            f, e = r.uniform(900, 3200), r.uniform(.006, .02)
            k = np.arange(int(e * 5 * SR)) / SR
            b = np.sin(2 * np.pi * f * (k + 6 * k * k)) * np.exp(-k / e) * np.minimum(1, k / .001) * .5
            z = np.zeros(int(.004 * SR) + len(b))
            z[:m][:len(x)] += x[:len(z)] * .8
            z[int(.004 * SR):] += b
            x = z
        g, a = min(3.0, r.exponential(.55)) + .06, (r.uniform(-1, 1) + 1) * np.pi / 4
        o = int(t * SR)
        y[o:o + len(x)] += x[:, None] * g * np.array([[np.cos(a), np.sin(a)]])
    y[:SR] += y[n:n + SR]                                               # the last ones ring on into the first second
    return y[:n]


@recipe('bed/rain_near', 1)
def f(i):   # drops one can count: on the ground beside the boots, on the hood, on whatever stands around
    D = 24
    y = _drops(D, 81, 30, 3200, 10000) + .6 * _drops(D, 82, 60, 4800, 12500, 0) + .7 * _drops(D, 83, 4, 1000, 2600, .8)
    y = eq(hp(y, 700, 1), ('peak', 2300, -4, .6))
    y = y + .22 * across(y, 'urban', 5000) / .1 * np.sqrt((y ** 2).mean())
    import pyloudnorm
    y = y * amp(-24 - pyloudnorm.Meter(SR).integrated_loudness(y))
    return limit(y, -4, .5, 30)


@recipe('bed/rain_in', 1)
def f(i):   # on the roof above
    D = 24
    a = bed(S(r'rain_on_a_flat_roof'), D, .5, 50)
    b = bed(F(333509), D, .5, 80)
    return loop([(eq(lp(a, 2600, 1), ('peak', 2400, -5, .5), ('peak', 300, -3, .7)), 0), (lp(b, 1800, 1), -4)], D, lufs=-24)


@recipe('bed/blizzard_out', 1)
def f(i):
    D = 28
    a = bed(S(r'cold_arctic'), D, 12, 45)
    b = bed(S(r'blizzard_wind_cold'), D, 4, 90)
    g = swell(D + 3, 33, -7, 3, .16)
    n = int((D + 3) * SR)
    c = np.stack([noise(D + 3, 31, .2), noise(D + 3, 32, .2)], 1)[:n]
    r = rng(34)
    k = np.zeros((n, 2))
    for ch in (0, 1):                                       # ice grains on cloth and goggles: thousands of tiny hits, more of them in a gust
        q = r.integers(0, n, 9000)
        k[q, ch] = r.exponential(1, 9000)
    k = bp(k, 2800, 11000, 1)
    u = lp(bed(S(r'whistling_wind'), D, 3, 28), 130, 2)[:n]
    u = u / (np.sqrt((u ** 2).mean()) + EPS) * .1 * swell(D + 3, 37, -8, 2, .22)[:n]                 # the blows that push at the chest
    a = eq(a, ('peak', 1000, -6, 1.1))
    return loop([(a[:n] * g[:n], -1), (b[:n], -2), (u, 1), (bp(c, 2600, 11000, 1) * .1 * g[:n] ** 1.5, -7), (k / (np.sqrt((k ** 2).mean()) + EPS) * .1 * g[:n] ** 1.5, -12)], D, lufs=-19)


@recipe('bed/blizzard_in', 1)
def f(i):
    D = 24
    a = bed(S(r'cold_arctic'), D, 20, 45)
    b = bed(S(r'eerie_wind_strong'), D, 2, 200)
    return loop([(lp(a, 480, 2) * swell(D + 3, 35, -6, 3, .16), 0), (lp(b, 1500, 1) * swell(D + 3, 36, -12, 0, .12), -13)], D, lufs=-23)


# single events ------------------------------------------------------------------------------------------------------
def spot(x, dur, hpf=80, wetg=-12, fin=.01, fout=.6, seed=0):
    from spaces import scatter
    if wetg is None:                                         # dry: the place it is heard in does the rest (engine)
        return finish(hp(n1(x), hpf, 2), dur, fin, fout, hpf=hpf * .8)
    ir = scatter([(.03, -5, 12, 3500, 0), (.09, -7, 30, 2400, 0), (.2, -12, 60, 1500, 0)], 1.1, 70 + seed, [1.3, 1.2, 1.0, .8, .6, .4, .3], -9, .06)
    x = hp(n1(x), hpf, 2)
    return finish(lay((x, 0, 0), (mono(conv(x, ir)), 0, wetg)), dur, fin, fout, hpf=hpf * .8)


def groan(p, a, d, i, speed=.5, dark=1300, dur=3.2):
    """steel under load a long way off: the recording slowed down and its blows ironed out. Nothing in it is struck, it only gives way"""
    x = hp(rate(src(p, a, d), speed), 55, 2)
    e = env_ms(x, 90)
    x = x / np.maximum(e, e.max() * .06) ** .85
    x = x / np.maximum(1, env_ms(x, 5) / (np.sqrt((x ** 2).mean()) * 1.5))
    x = lp(x, dark, 2)[:int(dur * SR)]
    return spot(x * np.sin(np.linspace(0, np.pi, len(x))) ** .8, dur, 60, -6, .5, 1.4, i)


@recipe('spot/spot_metal', 7)
def f(i):   # a frame, a girder that settles: a slow groan, never a blow of a tool
    p, a, d = [(S(r'boat_creaking_moving'), 3, 2.4), (S(r'steel_girders'), 14, 2.4), (S(r'creak_and_roll.*closer'), 1, 2.4), (F(73257), 1, 2.4), (S(r'boat_creaking_cs|boat_creaking_moving'), 1, 2.4), (F(73257), 9, 2.4), (S(r'steel_girders'), 30, 2.4)][i]
    return groan(p, a, d, i, [.62, .5, .7, .55, .6, .66, .55][i])


@recipe('spot/spot_sheet', 4)
def f(i):   # a loose sheet shivers when the wind gets under it: a low flutter that swells and goes, no bang
    r = rng(500 + i)
    D = 2.4 + .3 * i
    w = noise(D, 510 + i, .6) * (1 + .5 * bp(noise(D, 520 + i), 5, 11, 1) / .3).clip(.4, 1.8)
    m = modal(np.array([112, 176, 263, 391, 540, 760]) * r.uniform(.88, 1.12), [.10, .09, .07, .06, .05, .04], [1, .9, .7, .5, .35, .2], .3, 530 + i)
    y = conv(w, m)[:int(D * SR)]
    return spot(lp(y, 1500, 1) * np.sin(np.linspace(0, np.pi, len(y))) ** 1.3, D, 90, -8, .3, 1.0, i)


@recipe('spot/spot_crow', 5)
def f(i):
    if i < 3:
        E = best(S(r'raven_scolding'), 10, -20, .35, .9, lo=.15)
        x = E[i * 3 % len(E)]
    else:
        x = ev([F(67356), F(66763)][i - 3], 0, gap=.8, maxd=1.6, thr=-24)
    return spot(denoise(hp(x, 300, 2), None, 12), 1.8, 300, -9, .008, .6, i)


@recipe('spot/spot_drip', 8)
def f(i):   # one drop. On concrete it ticks, on standing water it sings
    if i < 5:
        x = ev(F([166317, 166316, 166315, 166318, 166319][i]), 0, gap=.3, maxd=.45)
    else:
        x = ev(F([273868, 273869, 273870][i - 5]), 0, gap=.3, maxd=.45)
    x = snap(hp(n1(x), 260, 1), -9, .0015)
    x = lay((x, 0, 0), (hp(noise(.004, 380 + i), 3500, 1) * expdec(.004, .002, .00005), 0, -7), (hp(rate(x, 1.7), 2500, 1), 0, -8))      # a drop is a point: the edge first, what follows is the place
    return spot(x, .55, 260, None, .0004, .3, i)


@recipe('spot/spot_drop', 7)
def f(i):   # from a high roof into standing water: the hit, the note of the bubble, and two or three small ones that follow
    r = rng(300 + i)
    E = [e for e in ev(F(371830), None, -24, .10, maxd=.30, fo=.12) if len(e) > .06 * SR][:9]
    x = E[(i * 2) % len(E)]
    y = [(rate(x, r.uniform(.70, .95)), 0, 0)]
    f = r.uniform(620, 1050)
    t = np.arange(int(.16 * SR)) / SR
    y.append((np.sin(2 * np.pi * f * (t + 5 * t * t)) * np.exp(-t / .011) * np.minimum(1, t / .002), 9 + 5 * r.random(), -10))
    for k in range(r.integers(1, 4)):
        y.append((rate(E[(i * 2 + 1 + k) % len(E)], r.uniform(1.0, 1.4)), 90 + 70 * k + r.uniform(0, 45), -13 - 3 * k))
    y.append((hp(noise(.005, 390 + i), 3000, 1) * expdec(.005, .0025, .00005), 0, -9))
    x = lay(*y)
    x = eq(x * np.exp(-np.maximum(0, np.arange(len(x)) / SR - .02) / .05) if x.ndim == 1 else x, ('high', 2400, -6))          # the recording's own ring goes: what rings is the place
    return spot(x, .6, 240, None, .0015, .25, i)


@recipe('spot/spot_pour', 4)
def f(i):   # a gush: water that had gathered somewhere lets go and falls a long way
    r = rng(320 + i)
    x = src(F(348826), 4 + 5 * i, 2.6)
    t = np.arange(len(x)) / SR
    e = np.minimum(1, t / .18) * np.exp(-np.maximum(0, t - .5 - .15 * i) / .42)
    d = _drops(2.6, 330 + i, 26, 900, 4200, .8).mean(1) * np.clip(1.2 - t / 2.4, 0, 1)[:int(2.6 * SR)] * np.clip(t / .3, 0, 1)[:int(2.6 * SR)]
    y = lay((lp(hp(x, 260, 1), 2600, 1) * e, 0, 0), (d, 120, -5))
    return spot(y, 2.6, 180, None, .04, .8, i)


@recipe('spot/spot_pipe', 5)
def f(i):   # a pipe that warms or cools: one soft, dull tick somewhere along it
    r = rng(340 + i)
    x = ev(F([369094, 369086][i % 2]), i // 2, gap=.3, maxd=.6)
    x = lp(rate(x, r.uniform(.55, .75)), 1500, 2)
    x = x / np.maximum(1, env_ms(x, 6) / (np.sqrt((x ** 2).mean()) * 2))
    return spot(x, 1.5, 130, None, .02, .8, i)


@recipe('spot/spot_gust', 4)
def f(i):   # snow driven past the ears
    r = rng(i + 7)
    a = src(S(r'eerie_wind_strong') if i % 2 else S(r'gusty_desert'), 2 + 4 * i, 4.0)
    e = np.sin(np.linspace(0, np.pi, len(a))) ** 1.4
    return finish(lp(a, 3200, 1) * e, 3.8, .6, 1.4, hpf=110)


@recipe('spot/spot_vent', 5)
def f(i):   # a duct breathes: air pushed through it for a second or two, the tin gives a little
    r = rng(360 + i)
    D = 1.8 + .25 * i
    n = int(D * SR)
    y = conv(noise(D, 370 + i, .8), modal(np.array([210, 330, 470, 690]) * r.uniform(.85, 1.2), [.05, .05, .04, .03], [1, .8, .6, .4], .2, 380 + i))[:n]
    return spot(lp(y, 1900, 1) * np.sin(np.linspace(0, np.pi, n)) ** 1.5, D, 120, -8, .25, .8, i)


@recipe('spot/spot_door', 4)
def f(i):   # an iron door two floors away falls into its frame; the stairwell keeps it for a second
    from foley import shut
    c = shut(i, [(96, 44), (108, 50), (88, 40), (118, 52)][i])
    x = lay((lp(c, 900, 1), 0, 0), (lp(ev(F(406197), 0, gap=1, maxd=.9, thr=-26), 700, 1), 3, -4), (lp(c, 600, 1), 190 + 60 * i, -11))
    y = across(np.pad(x, (0, int(2.4 * SR))), 'corridor', 1500)
    return finish(lay((x, 0, -5), (mono(y), 8, 0)), 2.6, .004, 1.1, hpf=50)


@recipe('spot/spot_relay', 4)
def f(i):   # a contactor pulls in inside its cabinet: a small dull tick and half a second of hum
    x = ev(R(['D_20', 'C_4', 'D_19', 'X_24'][i]), 0, maxd=.08)
    h = np.sin(2 * np.pi * 100 * np.arange(int(.7 * SR)) / SR) * np.sin(np.linspace(0, np.pi, int(.7 * SR))) ** 2
    return spot(lay((fade(lp(rate(x, .6), 1300, 2), .006, .03), 0, -4), (sat(h * 2, 2), 12, -10)), .9, 90, -8, .006, .3, i)


@recipe('spot/spot_deep', 4)
def f(i):   # something in the far tunnel: a boom of air, or iron that gives way. No blow in it
    if i < 2:
        y = lay((thump(1.8, 62 - 6 * i, 31, .12, 1.3, 1.4, .18), 0, 0), (lp(noise(2.6, 590 + i, 1), 260, 1) * np.sin(np.linspace(0, np.pi, int(2.6 * SR))) ** 2, 0, -4))
        return spot(y, 4.0, 32, -3, .15, 1.8, i)
    return groan(S(r'steel_girders'), 8 + 9 * i, 2.5, i, .42, 620, 4.0)


@recipe('spot/gull', 6)
def f(i):
    L = PP(r'solo-seagull')
    x = ev(L[(i * 3) % len(L)], 0, gap=1.0, maxd=1.8, thr=-26)
    return spot(hp(x, 500, 2), 2.0, 480, -10, .006, .6, i)


@recipe('spot/wave', 4)
def f(i):
    x = src(S(r'close_up_surf'), 3 + 9 * i, 4.2)
    e = np.sin(np.linspace(0, np.pi, len(x))) ** .8
    return finish(x * e, 4.0, .4, 1.6, hpf=60)


@recipe('spot/hull', 6)
def f(i):   # plates and frames of the wreck
    p, a, d = [(F(73257), 1, 3.6), (F(73257), 9, 3.8), (S(r'boat_creaking_cs|boat_creaking_moving'), 1, 3.0), (S(r'boat_creaking_moving'), 3, 3.2), (S(r'creak_and_roll.*closer'), 1, 3.0), (F(73257), 16, 3.4)][i]
    return spot(rate(src(p, a, d), .9), 3.8, 45, -7, .06, 1.4, i)


@recipe('spot/spot_rig', 5)
def f(i):   # a halyard brushes its mast: one soft, high ring far off
    f0 = rng(i + 3).uniform(620, 980)
    ring = fade(modal([f0, f0 * 2.4, f0 * 4.1], [.7, .35, .2], [1, .3, .1], 1.2, i), .02, .3)
    return spot(lp(ring, 2200, 1), 1.6, 300, -5, .02, .7, i)


@recipe('spot/buoy', 3)
def f(i):   # bell buoy far out
    f0 = [392, 410, 392][i]
    b = modal([f0, f0 * 2.02, f0 * 2.98, f0 * 4.15, f0 * 5.4], [2.6, 1.8, 1.2, .8, .5], [1, .7, .5, .35, .2], 3.0, i)
    return spot(lay((b, 0, 0), (rate(b, 1.0), 780 + 210 * i, -5)), 4.0, 250, -6, .003, 1.6, i)


@recipe('spot/ship_horn', 2)
def f(i):
    x = src([S(r'fog_horn_with_echo'), S(r'two_tone_fog_horn')][i], 0, [8.0, 3.2][i])
    return finish(lp(hp(n1(x), 50, 1), 2400, 1), [7.5, 3.1][i], .05, 1.2, hpf=45)


if __name__ == '__main__':
    run(sys.argv[1:])
