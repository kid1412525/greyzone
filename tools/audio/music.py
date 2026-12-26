"""Original score, rendered from the VSCO 2 Community Edition samples (Versilian Studios, CC0).

A small sampler (nearest sample, varispeed to pitch, cross-faded sustains) and the pieces written for this game:
lobby a / b / c (one minute each, with an end; the engine leaves 40-90 s of nothing between them), explore, combat (loops) and deploy, combat hit, death, fail, extract, boss in / out, achievement (stings), boss drum.
Harmony: D minor / phrygian colours. The exploration bed has no knocks and little energy at 1-5 kHz on purpose:
footsteps live there.
"""
import os
import re
import sys
from functools import lru_cache
from dsp import *
from spaces import box, scatter

SRC = os.environ.get('GZ_SRC', '/private/tmp/claude-501/s/760798487519/scratchpad/soundsrc')
OUT = os.environ.get('GZ_OUT', '/private/tmp/claude-501/s/760798487519/scratchpad/soundtest/out')
V = SRC + '/gh/VSCO-2-CE/'
NOTE = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}


def m(name):
    """'D3' → midi (C4 = 60)"""
    k = re.match(r'([A-G])(#|b)?(-?\d)', name)
    return NOTE[k[1]] + (1 if k[2] == '#' else -1 if k[2] == 'b' else 0) + 12 * (int(k[3]) + 1)


# instrument: folder, octave offset of the file names (VSCO counts middle C as C3), velocity tags soft → loud
INST = {
    'vc': ('Strings/Cello Section/susvib', 1), 'vcs': ('Strings/Cello Section/spic', 1), 'vct': ('Strings/Cello Section/trem', 1),
    'va': ('Strings/Viola Section/susvib', 1), 'vat': ('Strings/Viola Section/trem', 1),
    'vn': ('Strings/Violin Section/susVib', 1), 'vnt': ('Strings/Violin Section/Trem', 1), 'vns': ('Strings/Violin Section/Spic', 1),
    'cb': ('Strings/Solo Contrabass/SusNV', 1), 'cbs': ('Strings/Solo Contrabass/Spic', 1), 'cbt': ('Strings/Solo Contrabass/Trem', 1),
    'solo': ('Strings/Solo Violin/Arco Vib', 0), 'hn': ('Brass/F Horn/sus', 1), 'hns': ('Brass/F Horn/stac', 1),
    'tba': ('Brass/Tuba/sus', 1), 'tb': ('Brass/Tenor Trombone/sus', 1), 'tbs': ('Brass/Tenor Trombone/stac', 1),
    'pno': ('Keys/Upright Nr1', 0),
}


@lru_cache(None)
def table(inst):
    d, off = INST[inst]
    T = {}
    for f in sorted(os.listdir(V + d)):
        k = re.search(r'_([A-G]#?)(-?\d)_', f + '_')
        if not f.endswith('.wav') or not k:
            continue
        n = NOTE[k[1]] + 12 * (int(k[2]) + 1 + off)
        v = re.search(r'_v(\d)', f)
        vel = int(v[1]) if v else {'pp': 1, 'p': 1, 'mf': 2, 'f': 3}.get((re.search(r'_(pp|p|mf|f)(?=[_.])', f) or [0, 'mf'])[1], 2)
        T.setdefault(n, {}).setdefault(vel, []).append(V + d + '/' + f)
    return T


@lru_cache(400)
def smp(path):
    x = centre(load(path, mono=False))        # seats are chosen by the pan positions below, not by where the microphones stood
    o = onset(x, -38)
    return x[max(0, o - 200):]


def grab(inst, note, vel=.6, rr=0):
    """nearest sample as (audio at pitch)"""
    T = table(inst)
    n = min(T, key=lambda k: (abs(k - note), k))
    vs = sorted(T[n])
    L = T[n][vs[min(len(vs) - 1, int(vel * len(vs)))]]
    x = smp(L[rr % len(L)])
    return rate(x, 2 ** ((note - n) / 12))


def adsr(n, a, r, curve=1.0):
    e = np.ones(n)
    i, j = min(n, int(a * SR)), min(n, int(r * SR))
    if i:
        e[:i] = np.sin(np.linspace(0, np.pi / 2, i)) ** curve
    if j:
        e[-j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** curve
    return e[:, None]


def sus(inst, note, dur, vel=.4, a=1.0, r=1.5, skip=.35, rr=0):
    """sustained note of any length: overlapping passes over the steady part of the sample"""
    x = grab(inst, note, vel, rr)
    n = int((dur + r) * SR)
    e = env_ms(x, 120)
    p = e.max()
    end = np.nonzero(e > p * .42)[0][-1]
    st = int(skip * SR) if a > .15 else 0
    seg = x[st:max(st + SR, end)]
    if dur > 4:                                       # long tones: the bow's own swells are evened out, or every pass would be heard as a new stroke
        q = env_ms(seg, 350)
        md = np.median(q)
        seg = seg * ((md / np.maximum(q, md * .2)) ** .85)[:, None]
    xf = min(int((1.6 if dur > 4 else .8) * SR), len(seg) // 3)
    out = np.zeros((n + len(seg), 2))
    t, k = 0, 0
    while t < n:
        y = np.array(seg if k == 0 else seg[int(.12 * len(seg)):])
        if k:
            y[:xf] *= np.sin(np.linspace(0, np.pi / 2, xf))[:, None]
        y[-xf:] *= np.cos(np.linspace(0, np.pi / 2, xf))[:, None]
        out[t:t + len(y)] += y
        t += len(y) - xf
        k += 1
    y = out[:n]
    y = y / (np.sqrt((mono(y)[:max(SR, n)] ** 2).mean()) + 1e-6) * .12        # level by RMS, not by the sample's gain
    return y * adsr(n, a, r)


def bowed(inst, note, dur, vel=.15, seed=0, stroke=(3.4, 5.2), a=2.2, r=2.6, dip=.5):
    """a long tone as a player has to make it: one bow after the other. Each leans in, thins out, and the next one takes over with a small breath between them"""
    q = rng(700 + seed + note)
    y = np.zeros((int((dur + r + .5) * SR), 2))
    t, k = 0.0, 0
    while t < dur - .8:
        d = min(q.uniform(*stroke), dur - t)
        d = dur - t if dur - t - d < 1.6 else d
        last = t + d >= dur - .05
        x = sus(inst, note, d - (0 if last else .12), vel * q.uniform(.85, 1.2), a if k == 0 else .42, r if last else .5, .35 if k == 0 else .12, k)
        n = len(x)
        e = 1 - .34 * np.abs(np.linspace(-1, 1, n)) ** 2.4                 # the arm: heavier in the middle of the bow
        x = x * (e * amp(q.uniform(-1.6, .9)))[:, None]
        o = int(t * SR)
        y[o:o + n] += x[:len(y) - o]
        t += d
        k += 1
    return y


def hit(inst, note, vel=.7, dur=None, rr=0, r=.12):
    x = grab(inst, note, vel, rr)
    if dur:
        x = x[:int((dur + r) * SR)] * adsr(min(len(x), int((dur + r) * SR)), 0, r)
    return x / (np.abs(x).max() + 1e-6) * .5 * (.35 + .65 * vel)


def drum(path, vel=1.0, pitch=0.0, dur=None):
    x = rate(smp(V + path), 2 ** (pitch / 12))
    if dur:
        x = fade(x[:int(dur * SR)], 0, dur * .4)
    return x / (np.abs(x).max() + 1e-6) * .7 * vel


class Bus:
    def __init__(self, dur):
        self.n = int(dur * SR)
        self.x = np.zeros((self.n, 2))

    def add(self, y, t, g=0.0, p=0.0):
        """at time t (s), gain dB, balance −1 … 1"""
        y = stereo(y) * amp(g)
        if p:
            y = y * np.array([[min(1, 1 - p), min(1, 1 + p)]])
        a = int(t * SR)
        if a < 0:
            y, a = y[-a:], 0
        k = min(len(y), self.n - a)
        if k > 0:
            self.x[a:a + k] += y[:k]
        return self


@lru_cache(None)
def hall(kind='large'):
    t60 = dict(large=[3.6, 3.4, 3.0, 2.6, 2.2, 1.6, .9], dark=[5.0, 4.6, 3.8, 3.0, 2.1, 1.2, .6], small=[1.6, 1.5, 1.3, 1.2, 1.0, .8, .5])[kind]
    L = dict(large=3.4, dark=4.6, small=1.5)[kind]
    x = scatter([(.018, -6, 9, 6000, -.5), (.031, -7, 12, 5000, .5), (.052, -8, 18, 4200, -.2), (.083, -9, 26, 3400, .3)], L, 91, t60, 2, .06)
    x = hp(x, 70, 1)
    return x / np.sqrt((x ** 2).sum() / 2)


def wet(x, g, kind='large', pre=.02):
    y = conv(x, hall(kind))[:len(x) + int(4.6 * SR)]
    return mix([(x, 0, 0), (y, pre, g)])


def arc(n, pts):
    """gain curve in dB over time: [(second, dB), …], rounded"""
    t, g = np.array(pts, float).T
    y = np.interp(np.arange(0, n, 480) / SR, t, g)
    k = np.hanning(181)
    y = np.convolve(np.pad(y, 90, 'edge'), k / k.sum(), 'valid')
    return amp(np.interp(np.arange(n), np.arange(len(y)) * 480, y))[:, None]


def master(x, lufs, ceil=-1.5, ratio=1.7):
    """bus glue + loudness (integrated)"""
    x = centre(x)
    low = lp(x, 170, 2, True)
    x = x - low + mono(low)[:, None]                # the bottom stays in the middle
    x = eq(hp(x, 28, 2), ('low', 90, 1.0), ('peak', 320, -1.5, .8), ('high', 9000, 1.0))
    x = comp(x / np.abs(x).max(), -18, ratio, 25, 260, 10)
    import pyloudnorm
    x = x * amp(lufs - pyloudnorm.Meter(SR).integrated_loudness(x if len(x) > SR else np.pad(x, ((0, SR), (0, 0)))))
    return limit(x, ceil, 3, 120)


def wrap(x, dur):
    """loop: everything after `dur` (reverb, releases) rings into the start"""
    n = int(dur * SR)
    y = np.array(x[:n])
    t = x[n:]
    while len(t):
        k = min(len(t), n)
        y[:k] += t[:k]
        t = t[k:]
    return y


# ================================================================ pieces
def _lufs(x):
    import pyloudnorm
    return pyloudnorm.Meter(SR).integrated_loudness(x)


def stems(L, lufs, ceil=-2.0):
    """several layers that sound together: one gain for all of them, so that their balance stays as written"""
    g = lufs - _lufs(sum(L))
    return [limit(x * amp(g), ceil, 3, 120) for x in L]


def lobby():
    """旧工場の隠れ家: slow, 66 bpm, 2 × 16 bars. Felted upright, cello section, a lone horn far away.
    The piano is alone for the first five bars; after every phrase the room rings on before anybody moves; the second round
    stands on other bass notes and has the horn. The two rounds are two files: each ends, and then the room is quiet for a while."""
    b = 60 / 66
    bar = 4 * b
    hold = {4: .45, 8: 1.3, 12: .45, 16: 1.6, 20: .45, 24: 1.3, 28: .3, 32: 1.4}      # after bar n: nobody plays for this long
    at = lambda q: q * bar + sum(h for k, h in hold.items() if k <= q + 1e-6)
    T = at(32)
    pad, key, solo, low = (Bus(T + 8) for _ in range(4))
    # two bars per chord: bass, inner voices
    ch = [('D2', 'A2', 'F3', 'E4'), ('Bb1', 'F2', 'D3', 'A3'), ('G1', 'D3', 'Bb3', 'A3'), ('A1', 'E3', 'G3', 'D4'),
          ('D2', 'C3', 'F3', 'A3'), ('F1', 'C3', 'A3', 'E4'), ('Bb1', 'D3', 'F3', 'C4'), ('G1', 'Bb2', 'D3', 'F3'),
          ('F2', 'D3', 'A3', 'E4'), ('D2', 'F3', 'Bb3', 'D4'), ('Bb1', 'D3', 'G3', 'A3'), ('E2', 'A2', 'D3', 'G3'),
          ('E2', 'Bb2', 'D3', 'G3'), ('F2', 'A2', 'C3', 'G3'), ('Eb2', 'Bb2', 'G3', 'D4'), ('A1', 'E3', 'A3', 'C#4')]
    r = rng(7)
    for i, c in enumerate(ch):
        t = at(i * 2)
        d = at(i * 2 + 2) - t - .5 - max(0, hold.get(i * 2 + 2, 0) - .3)             # the bows leave before the phrase is over
        late = lambda k: k + r.uniform(-.10, .22)                                     # nobody changes the chord on the same instant
        if i < 2:
            continue
        if i == 2:
            t, d = t + bar, d - bar
        low.add(sus('cb', m(c[0]), d, .15, 1.6, 2.2), t + late(.05), -7)
        low.add(sus('vc', m(c[0]) + 12 if m(c[0]) < 36 else m(c[0]), d, .2, 2.0, 2.4), t + late(.2), -12, -.25)
        for j, q in enumerate(c[1:]):
            k = late(.12 + .2 * j)
            pad.add(sus('vc' if j < 2 else 'va', m(q), d - k * .5, .15, 2.0 + .3 * j, 2.4, rr=i), t + k, -9.5 - j, (-.35, .2, .4)[j])
        if i in (6, 10, 14):
            pad.add(sus('vnt', m(c[3]) + 12, d * .75, .1, 3.0, 3.0), t + 1.3, -21, .5)
    # piano: a four note figure that leans on the ninth and is answered a bar later, never the same twice (note, beat, weight)
    fig = [[('A3', 0, .5), ('E4', 1, .55), ('D4', 2.5, .4), ('F4', 4, .5)], [('D4', 0, .5), ('C4', 1.5, .35), ('A3', 3, .45)],
           [('Bb3', .5, .45), ('A3', 2, .4), ('D4', 3, .5), ('G3', 5, .35)], [('E4', 0, .5), ('D4', 1, .4), ('A3', 2, .4), ('G3', 4, .3)],
           [('F4', 0, .55), ('E4', 1.5, .45), ('C4', 2.5, .4), ('A3', 5, .4)], [('G4', 0, .5), ('E4', 1, .4), ('C4', 2, .4), ('A3', 3.5, .35)],
           [('F4', .5, .5), ('D4', 1.5, .4), ('Bb3', 3, .4)], [('D4', 0, .45), ('F4', 1, .45), ('A4', 2.5, .5)],
           [('D4', 0, .45), ('E4', 1, .5), ('F4', 2, .45), ('A4', 3.5, .5)], [('F4', .5, .45), ('D4', 2, .4), ('Bb3', 3.5, .35)],
           [('A3', .5, .4), ('Bb3', 1.5, .45), ('D4', 3, .5), ('A4', 5, .35)], [('G4', 0, .5), ('E4', 1, .4), ('D4', 2.5, .4)],
           [('G4', 0, .5), ('E4', 1.5, .4), ('Bb3', 3, .4), ('D4', 5, .35)], [('A3', 0, .45), ('C4', 1, .4), ('G4', 2.5, .5)],
           [('G4', 0, .5), ('F4', 1, .4), ('D4', 2, .4), ('Bb3', 4, .35)], [('E4', .5, .45), ('A3', 2, .4), ('C#4', 3.5, .4)]]
    for i, f in enumerate(fig):
        for q, k, v in f:
            t = at(i * 2) + k * b * (1 + .012 * max(0, k - 2) * (i % 4 == 3)) + r.normal(0, .014)      # leans back towards the end of a phrase
            x = lp(hit('pno', m(q), .30 + v * .25, None, i), 2600 + 1800 * v, 1)
            key.add(x, t, -4 + 6 * (v - .5), r.uniform(-.15, .1))
        if i % 2 == 0:
            key.add(lp(hit('pno', m(ch[i][0]) - (0 if m(ch[i][0]) < 36 else 12), .4), 1400, 1), at(i * 2) + .02, -7, -.2)
    # horn: two notes in the first round, the second round belongs to it
    for q, k, d in [('F4', 12.2, 1.4), ('D4', 14.1, 1.3), ('D4', 18, 1.6), ('Bb3', 20.1, 1.5), ('E4', 22, 1.3), ('D4', 28.1, 1.6), ('C#4', 30, 1.4)]:
        solo.add(sus('hn', m(q), d * bar, .12, 1.1, 1.8), at(k), -13, .3)
    # the strings breathe with every chord and sink at the end of every phrase
    sw = [(at(i * 2) + a * 2 * bar, g) for i in range(16) for a, g in ((0, -5), (.42, 0), (.7, -1))] + [(T, -5), (T + 9, -5)]
    B = lambda *q: arc(len(pad.x), [(at(k) if k <= 32 else T + 9, g) for k, g in q])
    pad.x *= arc(len(pad.x), sw) * B((0, -12), (5, -10), (7, -2), (7.8, -8), (8, -10), (10, -5), (14.5, 1), (15.8, -9), (16, -11), (19, -4), (22.5, 0), (23.8, -8), (24, -9), (27, -3), (30, 1), (31.7, -10), (33, -12))
    low.x *= B((0, -9), (5, -7), (8, -7), (14, 0), (15.8, -8), (16, -9), (22, -1), (24, -7), (30, 0), (31.8, -9), (33, -9))
    x = mix([(wet(pad.x, -9, 'large'), 0, -6), (wet(key.x, -5, 'large'), 0, 2), (wet(solo.x, -2, 'dark'), 0, -3), (wet(low.x, -14, 'large'), 0, -5)])
    x = master(x, -22, ratio=1.2)
    mid, end = at(16) - .10, min(len(x) / SR, T + 3.2)
    a, b_ = x[:int((mid + .02) * SR)], x[int(mid * SR):int(end * SR)]
    return {'_a': fade(a, .01, 2.6), '_b': fade(b_, .35, 3.0)}


def lobby_c():
    """旧工場の隠れ家, the other arrangement: 60 bpm, 16 bars. A bass that walks down (D C Bb A G F E A), the piano lays the chords out note by note
    and stops before the bar is full; from the fifth bar a violin with a mute, two rooms away; violas under the last half."""
    b, bar = 1.0, 4.0
    T = 16 * bar
    key, solo, pad = (Bus(T + 9) for _ in range(3))
    ch = [('D2', 'A2', 'E3', 'F3', 'A3'), ('C2', 'A2', 'F3', 'G3', 'C4'), ('Bb1', 'F2', 'D3', 'A3', 'D4'), ('A1', 'E2', 'C3', 'G3', 'C4'),
          ('G1', 'D2', 'Bb2', 'A3', 'D4'), ('F1', 'C2', 'A2', 'G3', 'C4'), ('E2', 'Bb2', 'D3', 'G3', 'D4'), ('A1', 'E2', 'A2', 'D3', 'C#4')]
    pats = [[(0, 0, .34), (1, 1, .26), (2, 2, .3), (3, 3, .33), (4, 4, .36), (6, 3, .24), (9, 2, .24), (11, 4, .3)],
            [(0, 0, .34), (1.5, 2, .28), (2.5, 3, .3), (4, 4, .34), (7, 2, .22), (8, 3, .28), (12, 1, .2)],
            [(0, 0, .36), (1, 1, .26), (2, 3, .32), (3.5, 2, .26), (5, 4, .36), (9, 3, .26), (10, 2, .22)],
            [(0, 0, .33), (1, 2, .3), (2, 4, .36), (4, 3, .26), (8, 1, .22), (9, 2, .26), (10, 3, .3)]]
    r = rng(77)
    for i, c in enumerate(ch):
        t0 = i * 2 * bar
        for e, k, v in pats[(i * 3 + i // 4) % 4]:
            if i == 7 and e > 5:
                continue                                       # the last chord is left standing
            t = t0 + e * .5 * (1 + .006 * max(0, e - 6) * (i % 4 == 3)) + r.normal(0, .013) + .02 * (k == 0)
            x = lp(hit('pno', m(c[k]), v + .06 * (k == 4) + r.uniform(-.03, .03), None, i + int(e)), 1700 + 3400 * v, 1)
            key.add(x, t, (-3 if k == 0 else -5) + 8 * (v - .3), (-.22, -.1, .02, .1, .2)[k])
    for q, k, d, g in [('A4', 4, 5.4, 0), ('G4', 5.45, 2.0, -2), ('F4', 6, 5.6, -1), ('E4', 7.5, 2.2, -2.5), ('D4', 8.05, 6.6, -1), ('A4', 10, 3.6, 0), ('C5', 11, 3.4, .5), ('Bb4', 12, 5.2, 0), ('G4', 13.35, 2.6, -2), ('E4', 14.05, 7.0, -2)]:
        solo.add(lp(sus('solo', m(q), d, .12, .8, 1.5), 2600, 1), k * bar, -13 + g, .22)
    for i in range(4, 8):
        t = i * 2 * bar
        for j, (q, inst, p) in enumerate(((ch[i][0], 'vc', -.3), (ch[i][2], 'va', .3), (ch[i][3], 'va', .1))):
            n = m(q) + (12 if inst == 'vc' and m(q) < 36 else 0)
            pad.add(bowed(inst, n, 2 * bar - .9 - .2 * j, .13, i * 5 + j, a=1.9 + .3 * j, r=2.2), t + .15 + .2 * j, -9 - 1.5 * j, p)
    pad.x *= arc(len(pad.x), [(0, -12), (32, -10), (44, -3), (50, 0), (56, -2), (63, -8), (T + 9, -14)])
    x = mix([(wet(key.x, -6, 'large'), 0, 1), (wet(solo.x, 1, 'dark'), 0, -5), (wet(pad.x, -8, 'large'), 0, -7)])
    return fade(master(x, -23, ratio=1.2)[:int((T + 5.5) * SR)], .01, 3.5)


def explore():
    """探索: no pulse. Three layers of 23, 31 and 41 s that never meet the same way twice: basses that breathe, clusters in the
    celli that lean on a half step, bowed metal and one low piano note far away. Every layer swells and sinks by ten dB, the strings change
    their bows. The engine lets them sound for a minute and then leaves the place to itself."""
    def wave(x, D, pts):                                        # periodic in D: the swell belongs to the loop
        q = [(t + k * D, g) for k in (-1, 0, 1) for t, g in pts]
        t, g = np.array(sorted(q)).T
        k = np.arange(-120, len(x) // 480 + 121) * .01
        w = np.hanning(241)
        y = np.convolve(np.interp(k % D, t, g), w / w.sum(), 'valid')
        return x * amp(np.interp(np.arange(len(x)), np.arange(len(y)) * 480, y))[:, None]
    bus = lambda D: Bus(D + 12)
    r = rng(21)
    # 23 s: the ground
    D1, lo = 23.0, bus(23.0)
    n = m('D1') + 12
    for t, d, v in ((0, 12.5, .1), (11.5, 12.5, .2)):
        lo.add(lp(bowed('cb', n, d - 1, v, int(t), (4.2, 6.5), 4, 4.5), 420, 1), t, -3)
    lo.add(lp(sus('cbt', n, 7, .1, 4, 5), 700, 1), 4, -15, .2)
    k = np.arange(int(D1 * SR)) / SR
    f = round(440 * 2 ** ((m('D1') - 69) / 12) * D1) / D1
    y = (np.sin(2 * np.pi * f * k) + .35 * np.sin(2 * np.pi * (f * 2 + 2 / D1) * k)) * .06 * (.62 + .38 * np.sin(2 * np.pi * 2 / D1 * k - 1.2))
    lo.x[:len(y)] += y[:, None] * amp(-3)
    # 31 s: slow clusters enter, lean into a half step, leave
    D2, mid = 31.0, bus(31.0)
    for t, notes, d in [(1.5, ('A2', 'Bb2'), 9), (11.5, ('D3', 'Eb3', 'A3'), 11), (23, ('F2', 'E3'), 10)]:
        for j, q in enumerate(notes):
            mid.add(lp(bowed('vc' if j < 2 else 'va', m(q), d - 1.3 * j, .12, int(t) + 9 * j, (3.2, 4.8), 3.2, 4.0), 1700, 1), t + 1.4 * j, -12 - 1.5 * j, (-.4, .35, 0)[j])
    # 41 s: things far away
    D3, far = 41.0, bus(41.0)
    for t, q, d in [(7, 'A4', 9), (28, 'Eb5', 9)]:
        far.add(lp(bowed('vnt', m(q), d, .12, int(t), (2.8, 4.2), 3, 4.5), 2400, 1), t, -23, r.uniform(-.6, .6))
    for t, p, st, g in [(2, 'VSCO 1 Percussion/varMetal/Cymbals/susp/susp_FX_scrape_1.wav', -17, -20), (17, 'VSCO 1 Percussion/varMetal/Gong/gong_scrape_1.wav', -12, -17),
                        (33, 'VSCO 1 Percussion/varMetal/Cymbals/susp/susp_FX_scrape_2.wav', -19, -20)]:
        x = lp(drum(p, 1, st), 1800, 2)
        far.add(x * adsr(len(x), 1.5, 2), t, g, r.uniform(-.5, .5))
    for t, q in [(13, 'D2'), (36.5, 'A1')]:
        far.add(lp(hit('pno', m(q), .3), 700, 1), t, -13, r.uniform(-.3, .3))
    L = []
    for x, g, D, W in ((lo.x, -12, D1, [(0, -9), (5.5, 0), (9, -2), (12.5, -10), (17.5, 1), (20.5, -5)]), (mid.x, -4, D2, [(0, -8), (6, 1), (10.5, -8), (15.5, -1), (19, 1.5), (23.5, -9), (27.5, 0)]), (far.x, 1, D3, [(0, -4), (3.5, 1), (8, -8), (13, 0), (19, 1), (25, -9), (31, 0), (36.5, 1), (39, -5)])):
        y = eq(hp(centre(wet(x, g, 'dark')), 28, 2), ('peak', 2600, -7, .5), ('high', 5000, -5))
        L.append(wave(wrap(y, D), D, W))
    N = int(90 * SR)
    g = -26 - _lufs(sum(np.tile(y, (int(np.ceil(N / len(y))), 1))[:N] for y in L))
    return dict(zip(('_low', '_mid', '_far'), [limit(y * amp(g), -2, 3, 120) for y in L]))


GIANT = 'VSCO 1 Percussion/drums/other/ethnic/giant/'


def combat():
    """戦闘: 118 bpm, 24 bars in two layers that run together: low = giant drums and low strings, high = brass, high strings, snare.
    Bars 1-4 drums and basses alone · 5-8 the strings join · 9-11 brass · 12 a breath · 13-16 second wave · 17-18 a breath ·
    19-22 the peak · 23-24 it falls away and the last beat picks up again (the engine starts the piece there)."""
    b = 60 / 118
    s = b / 4
    bar = 4 * b
    T = 24 * bar
    st, dr, up, br, hi, sn = (Bus(T + 6) for _ in range(6))
    r = rng(33)
    LV = [-3, -2.5, -2, -1, -1, -1, -.5, -.5, 0, 0, 0, -1, -.5, -.5, 0, 0, -1.5, -1, .5, 1, 1, 1.5, -.5, -1]
    THIN = {11, 16, 17, 22, 23}                                 # a breath: fewer strokes in both layers, never a hole (the pulse goes on, 3-5 dB down)
    # ostinato: 16 steps, accents 0 6 10 14 — D pedal with the flat second and minor third rubbing against it
    A = ['D', 'D', None, 'D', 'D', None, 'Eb', 'D', None, 'D', 'F', None, 'D', 'D', 'Eb', None]
    B = ['D', 'D', None, 'D', 'F', None, 'G', 'F', None, 'D', 'Eb', None, 'D', 'C', 'D', None]
    C = ['Bb', 'Bb', None, 'Bb', 'D', None, 'Eb', 'D', None, 'Bb', 'A', None, 'Bb', 'C', 'A', None]
    acc = {0: 1, 6: .85, 10: .8, 14: .8}
    sect = [A, A, A, B] + [A, A, B, A] + [A, B, C, A] + [A, B, C, C] + [A, A] + [A, B, C, C] + [A, A]
    for i, pat in enumerate(sect):
        q8 = i in THIN
        for k, q in enumerate(pat):
            if not q or q8 and k not in (0, 1, 3, 4, 6, 7, 10, 12, 14):
                continue
            t = i * bar + k * s + r.normal(0, .004)
            v = acc.get(k, .45 + .1 * r.random())
            o = 2 if q not in ('Bb', 'A', 'C') else 1
            st.add(hit('cbs', m(q + str(o)), v * .9, .16, i + k), t, -3 + LV[i], -.12)
            st.add(hit('vcs', m(q + str(o + (0 if o == 2 else 1))), v, .14, i + k), t + .004, -4 + LV[i], .2)
            if i >= 4 and (not q8 or k in (0, 3, 6, 10, 12, 14)):
                up.add(hit('vcs', m(q + str(o + 1)), v * .8, .12, i + k + 1), t + .006, -8 + LV[i], .4)
    for t, d in ((11, .95), (16, 1.9)):          # what is left in a breath: a shiver low down
        st.add(sus('cbt', m('D2'), d * bar, .2, .3, .6), t * bar, -15)
        st.add(sus('vct', m('Eb2'), d * bar * .9, .1, .6, .6), t * bar + .2, -19, .3)

    def dh(f, v, t, g, p=0, pit=0):
        dr.add(drum(f, v, pit), t + r.normal(0, .003), g, p)
    ten = lambda v, i, k: 'VSCO 1 Percussion/drums/tenor/tenor_lower/tenor_%s.wav' % ('ff_%d' % (1 + i % 3) if v > .6 else 'mf_%d' % (1 + k % 4))
    for i in range(24):
        q8 = i in THIN
        P = [(0, .85), (6, .5), (10, .65)] if q8 else [(0, 1), (6, .55), (10, .8)] if i % 2 == 0 else [(0, .9), (3, .4), (6, .6), (10, .8), (13, .5)]
        for k, v in P:
            dh(GIANT + ('mallet/EthnicLargeMallet_hit_ff_%d.wav' % (1 + (i + k) % 2) if v > .7 else 'mallet/EthnicLargeMallet_hit_mf_1.wav'), v, i * bar + k * s, -2 + LV[i], 0, -2)
        if i >= 4:
            for k, v in [(4, .5), (12, .55)] if q8 else [(4, .7), (12, .8)] + ([(14, .45), (15, .55)] if i in (7, 10, 15, 21) else []):
                dh(ten(v, i, k), v, i * bar + k * s, -5 + LV[i], .25, -3)
            for k in range(0, 16, 2):
                if r.random() < (.5 if q8 else .8):
                    sn.add(lp(drum('Percussion/Snare2-taps_v%d_rr%d_Sum.wav' % (1 + k % 3, 1 + i % 2), .5), 3800, 1), i * bar + k * s + r.normal(0, .004), -21 + LV[i], -.3)
        if i in (8, 12, 18):
            hi.add(lp(drum('VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_ff.wav', 1, -3), 5200, 1), i * bar, -16, -.2)
            dh('VSCO 1 Percussion/drums/bass/bdrum_fff_1.wav', 1, i * bar, -3)
        if i in (7, 17):
            hi.add(lp(drum('VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_roll2_cresc.wav', 1, -2), 5000, 1), i * bar, -20, .2)
    for i, L in ((17, [(8, .35), (10, .45), (12, .55), (14, .7), (15, .8)]), (23, [(12, .55), (13, .6), (14, .8), (15, 1)])):      # builds back up, picks up
        for k, v in L:
            dh(ten(v, i, k), v, i * bar + k * s, -4, .2, -3)
            if k in (12, 14):
                dh(GIANT + 'mallet/EthnicLargeMallet_hit_mf_1.wav', v, i * bar + k * s, -4, -.1, -2)
    dr.add(lp(drum('VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_roll2_cresc.wav', 1, -2), 4000, 1), 23 * bar, -24, .2)
    # brass: short falling cells against the pulse
    for i, cell in [(8, [('D3', 0, 6), ('Eb3', 6, 4), ('D3', 10, 6)]), (10, [('F3', 0, 6), ('Eb3', 6, 4), ('C3', 10, 5)]), (12, [('D3', 0, 10), ('A2', 10, 6)]), (14, [('Bb2', 0, 10), ('Eb3', 10, 6)]),
                    (18, [('D3', 0, 6), ('F3', 6, 4), ('Eb3', 10, 6)]), (20, [('Bb2', 0, 8), ('A2', 8, 8)])]:
        for q, k, l in cell:
            t = i * bar + k * s
            for inst, dn, g, p in [('tb', 0, -7, -.2), ('hn', 0, -9, .3), ('tba', -12, -8, 0)]:
                br.add(sus(inst, m(q) + dn, l * s * .85, .75, .05, .22, 0), t, g, p)
    # high strings: one held rub, tightening
    for i, q, d in [(4, 'D5', 3.6), (8, 'Eb5', 2.9), (12, 'D5', 3.8), (18, 'Eb5', 3), (21, 'F5', .9)]:
        hi.add(lp(sus('vnt', m(q), d * bar, .7, .4, .5), 4200, 1), i * bar, -20, .45)
        hi.add(lp(sus('vat', m(q) - 12, d * bar, .7, .4, .5), 3200, 1), i * bar, -19, -.45)
    low = mix([(wet(eq(st.x, ('peak', 220, 2, .8)), -15, 'small'), 0, 0), (wet(dr.x, -14, 'large'), 0, 0)])
    top = mix([(wet(up.x, -14, 'small'), 0, 0), (wet(br.x, -9, 'large'), 0, -1), (wet(hi.x, -6, 'large'), 0, 0), (wet(sn.x, -12, 'small'), 0, 0)])
    n = max(len(low), len(top))
    pk = np.abs(np.pad(low, ((0, n - len(low)), (0, 0))) + np.pad(top, ((0, n - len(top)), (0, 0)))).max()
    L = []
    for x in (low, top):
        x = eq(hp(centre(x), 30, 2), ('peak', 2700, -7.5, .42), ('low', 90, 1.0), ('peak', 320, -1.5, .8))      # the place where steps are heard stays free
        q = lp(x, 170, 2, True)
        x = x - q + mono(q)[:, None]
        L.append(wrap(sat(x / pk * 1.3, 1.1), T))
    return dict(zip(('_low', '_high'), stems(L, -19)))


def bossraid():
    """ボスレイド: 92 bpm, a heavy march in triplets (12/8), 16 bars in three layers: low = giant drums and basses, high = the theme in the brass and the upper
    strings, fin = the second form of the last boss (quick violas and violins, tenor drums, a second horn line above the theme).
    Bars 1-4 the drums walk alone with the basses · 5-8 the theme low in the trombones · 9-12 it climbs, horns answer · 13-15 everything leans on the half step · 16 a breath, the last beat picks up."""
    b = 60 / 92
    s = b / 3
    bar = 4 * b
    T = 16 * bar
    st, dr, br, hi, qs, td, hn2 = (Bus(T + 6) for _ in range(7))
    r = rng(57)
    root = ['D', 'D', 'D', 'Eb', 'D', 'D', 'Bb', 'A', 'D', 'C', 'Bb', 'A', 'G', 'Bb', 'A', 'D']
    LV = [-2.5, -2, -1.5, -1, -1, -.5, -.5, 0, -.5, 0, 0, .5, .5, 1, 1, -2]
    up = {'D': 'Eb', 'Eb': 'F', 'Bb': 'C', 'A': 'Bb', 'C': 'Db', 'G': 'Ab'}
    fifth = {'D': 'A', 'Eb': 'Bb', 'Bb': 'F', 'A': 'E', 'C': 'G', 'G': 'D'}
    fl = lambda q: m({'Db': 'C#', 'Ab': 'G#'}.get(q[:-1], q[:-1]) + q[-1]) if q[:-1] in ('Db', 'Ab') else m(q)
    lo = lambda q: q + ('2' if q in ('D', 'Eb', 'C') else '1')
    # basses: long-short-short, the flat second leans on every fourth beat
    for i, c in enumerate(root):
        P = [(0, c, 1), (2, c, .5), (3, c, .75), (5, c, .5), (6, c, .9), (8, c, .5), (9, up[c], .85), (10, up[c], .5), (11, c, .55)]
        for k, q, v in (P if i != 15 else P[:4]):
            t = i * bar + k * s + r.normal(0, .005)
            n = fl(lo(q))
            st.add(hit('cbs', n, v * .9, .2, i + k), t, -2 + LV[i], -.12)
            st.add(hit('vcs', n + (12 if n < 36 else 0), v, .17, i + k), t + .005, -3.5 + LV[i], .22)
        st.add(sus('cb', fl(lo(c)), bar * .96, .3, .12, .35), i * bar, -11 + LV[i])
        if i >= 4:
            st.add(sus('tba', fl(lo(c)) + (12 if fl(lo(c)) < 29 else 0), bar * .5, .5, .06, .4, 0), i * bar, -13 + LV[i])

    def dh(f, v, t, g, p=0, pit=0):
        dr.add(drum(f, v, pit), t + r.normal(0, .004), g, p)
    for i in range(16):
        P = [(0, 1), (5, .5), (6, .85), (9, .7)] if i % 2 == 0 else [(0, .95), (3, .45), (6, .85), (8, .45), (9, .75), (11, .6)]
        for k, v in (P if i != 15 else [(0, .9), (9, .5), (10, .65), (11, .85)]):
            dh(GIANT + ('mallet/EthnicLargeMallet_hit_ff_%d.wav' % (1 + (i + k) % 2) if v > .7 else 'mallet/EthnicLargeMallet_hit_mf_1.wav'), v, i * bar + k * s, -1 + LV[i], 0, -3)
        if i % 4 == 0:
            dh('VSCO 1 Percussion/drums/bass/bdrum_fff_%d.wav' % (1 + i // 4 % 2), 1, i * bar, -4, 0, -3)
        if i in (4, 8, 12):
            hi.add(lp(drum('VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_ff.wav', 1, -4), 4600, 1), i * bar, -17, -.2)
        if i in (3, 7, 11):
            hi.add(lp(drum('VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_roll2_cresc.wav', 1, -3), 4200, 1), i * bar, -22, .2)
        if i in (0, 8):
            hi.add(lp(drum('VSCO 1 Percussion/varMetal/Gong/gong_hit_mf.wav', 1, -6), 1900, 1), i * bar, -15, .25)
    # theme (note, start in triplets, length)
    theme = {4: [('D3', 0, 6), ('Eb3', 6, 3), ('D3', 9, 3)], 5: [('A2', 0, 11)], 6: [('Bb2', 0, 6), ('D3', 6, 3), ('F3', 9, 3)], 7: [('E3', 0, 6), ('C#3', 6, 5)],
             8: [('D3', 0, 6), ('F3', 6, 3), ('A3', 9, 3)], 9: [('G3', 0, 6), ('Eb3', 6, 5)], 10: [('F3', 0, 6), ('D3', 6, 3), ('F3', 9, 3)], 11: [('E3', 0, 11)],
             12: [('Bb3', 0, 6), ('A3', 6, 3), ('G3', 9, 3)], 13: [('F3', 0, 3), ('G3', 3, 3), ('F3', 6, 3), ('D3', 9, 3)], 14: [('E3', 0, 6), ('C#3', 6, 6)], 15: [('D3', 0, 6)]}
    for i, L in theme.items():
        for q, k, l in L:
            t = i * bar + k * s
            for inst, dn, g, p in [('tb', 0, -6, -.25), ('hn', 0, -8, .3)] + ([('tb', -12, -10, .1)] if i >= 8 else []):
                br.add(sus(inst, fl(q) + dn, l * s * .9, .75, .06, .3, 0), t, g + LV[i] * .5, p)
    for i, q, d in [(4, 'A4', 3.8), (8, 'D5', 2.0), (10, 'F5', 1.9), (12, 'D5', 1.9), (14, 'C#5', 1.0)]:
        hi.add(lp(sus('vnt', fl(q), d * bar, .6, .5, .6), 3800, 1), i * bar, -21, .45)
        hi.add(lp(sus('vat', fl(q) - 12, d * bar, .6, .5, .6), 3000, 1), i * bar, -19, -.45)
    # second form: triplets that never rest, answered high
    for i, c in enumerate(root):
        n = fl(c + '3')
        cell = [0, 7, 12, 1, 7, 12, 0, 7, 12, 1, 8, 7] if i % 4 != 3 else [0, 1, 3, 5, 7, 8, 7, 5, 3, 1, 0, 1]
        for k, d in enumerate(cell if i != 15 else cell[:6]):
            v = .8 if k % 3 == 0 else .5
            t = i * bar + k * s + r.normal(0, .005)
            qs.add(hit('vcs', n + d, v, .12, i + k), t, -7 + LV[i], -.35)
            qs.add(hit('vns', n + d + 12, v * .8, .1, i + k), t + .006, -14 + LV[i], .4)
        ten = lambda v, k: 'VSCO 1 Percussion/drums/tenor/tenor_lower/tenor_%s.wav' % ('ff_%d' % (1 + (i + k) % 3) if v > .6 else 'mf_%d' % (1 + k % 4))
        for k, v in [(3, .75), (5, .4), (9, .85), (10, .4), (11, .5)] if i != 15 else [(9, .6), (10, .75), (11, .95)]:
            td.add(drum(ten(v, k), v, -4), i * bar + k * s + r.normal(0, .004), -6 + LV[i], .25)
    for i, q, l in [(0, 'A3', 11), (1, 'Bb3', 11), (2, 'A3', 11), (3, 'G3', 6), (3.5, 'Bb3', 5), (5, 'D4', 6), (5.5, 'C#4', 5), (7, 'A3', 11), (9, 'Bb3', 11), (11, 'C#4', 6), (11.5, 'E4', 5), (12, 'D4', 11), (13, 'Bb3', 11), (14, 'A3', 11)]:
        hn2.add(sus('hn', fl(q), l * s, .8, .06, .35, 0), i * bar, -8, .1)
        hn2.add(sus('va', fl(q), l * s, .7, .1, .4), i * bar, -13, -.3)
    low = mix([(wet(eq(st.x, ('peak', 220, 2, .8)), -14, 'small'), 0, 0), (wet(dr.x, -11, 'large'), 0, 0)])
    top = mix([(wet(br.x, -8, 'large'), 0, 0), (wet(hi.x, -6, 'large'), 0, 0)])
    fin = mix([(wet(qs.x, -13, 'small'), 0, 0), (wet(td.x, -12, 'large'), 0, 0), (wet(hn2.x, -8, 'large'), 0, -1)])
    L = [low, top, fin]
    n = max(map(len, L))
    L = [np.pad(x, ((0, n - len(x)), (0, 0))) for x in L]
    pk = np.abs(sum(L)).max()
    out = []
    for x in L:
        x = eq(hp(centre(x), 30, 2), ('peak', 2700, -7.5, .42), ('low', 90, 1.0), ('peak', 320, -1.5, .8))      # steps stay audible, as in combat()
        q = lp(x, 170, 2, True)
        x = x - q + mono(q)[:, None]
        out.append(wrap(sat(x / pk * 1.3, 1.1), T))
    return dict(zip(('_low', '_high', '_fin'), stems(out, -19)))


# ---------------------------------------------------------------- stings
def _end(x, dur, lufs, fout=1.2):
    x = centre(x[:int(dur * SR)])
    return fade(master(np.pad(x, ((0, max(0, int(dur * SR) - len(x))), (0, 0))), lufs), .002, fout)


def deploy():
    b = Bus(9)
    for t, v in [(0, 1), (1.05, .7), (1.35, .85)]:
        b.add(drum(GIANT + 'mallet/EthnicLargeMallet_hit_ff_1.wav', v, -4), t, -1)
        b.add(drum('VSCO 1 Percussion/drums/bass/bdrum_fff_2.wav', v, -2), t, -3)
    for q, inst, g, p in [('D1', 'tba', -4, 0), ('D2', 'tb', -5, -.3), ('A2', 'tb', -8, .3), ('D3', 'hn', -9, .1), ('Eb3', 'hn', -14, .4)]:
        b.add(sus(inst, m(q) + (12 if m(q) < 29 else 0), 2.6, .8, .5, 2.0, 0), 1.35, g, p)
    b.add(sus('cbt', m('D2'), 3.2, .8, .3, 2.4), 1.35, -8)
    b.add(lp(drum('VSCO 1 Percussion/varMetal/Gong/gong_hit_mf.wav', 1, -5), 2500, 1), 1.35, -10)
    return _end(wet(b.x, -8, 'large'), 7.5, -17, 2.5)


def combat_hit():
    b = Bus(5)
    b.add(drum(GIANT + 'sticks/EthnicLargeSticks_hit_fff_1.wav', 1, -3), 0, -1)
    b.add(drum('VSCO 1 Percussion/drums/bass/bdrum_fff_1.wav', 1, -3), 0, -2)
    b.add(hit('pno', m('D1'), .95), 0, -4)
    b.add(sus('cbt', m('D2'), .8, .9, .02, .9), 0, -8)
    return _end(wet(b.x, -9, 'large'), 3.2, -17, 1.6)


def death():
    b = Bus(12)
    b.add(drum('VSCO 1 Percussion/drums/bass/bdrum_fff_1.wav', 1, -5), 0, 0)
    b.add(lp(drum('VSCO 1 Percussion/varMetal/Gong/gong_hit_ff.wav', 1, -9), 1800, 1), .02, -6)
    for q, t, d in [('A2', .2, 2.0), ('Ab2', 2.0, 1.8), ('F2', 3.6, 3.4)]:
        b.add(sus('vc', m(q), d, .3, .5, 1.4), t, -7, -.2)
        b.add(sus('va', m(q) + 7, d, .2, .7, 1.4), t + .05, -12, .3)
    b.add(sus('cb', m('D2'), 6.2, .3, .6, 2.6), .2, -5)
    b.add(sus('cbt', m('D1') + 12, 5, .1, 1.5, 2.5), 1.0, -14)
    b.add(lp(hit('pno', m('D1'), .5), 900, 1), 3.6, -6)
    return _end(wet(b.x, -4, 'dark'), 9.5, -18, 3.5)


def fail():
    b = Bus(11)
    for q, t, d in [('D3', 0, 1.5), ('C3', 1.4, 1.4), ('Bb2', 2.7, 1.6), ('A2', 4.2, 3.0)]:
        b.add(sus('hn', m(q), d, .3, .25, 1.0, .1), t, -6, .2)
        b.add(sus('vc', m(q) - 12 if m(q) > 47 else m(q), d, .25, .3, 1.1), t, -7, -.25)
    for q, t, d in [('D2', 0, 2.7), ('G1', 2.7, 1.5), ('D2', 4.2, 3.2)]:
        b.add(sus('cb', m(q), d, .25, .4, 1.6), t, -5)
    b.add(lp(drum('Percussion/BDrumNewhit_v3_rr1_Sum.wav', .8, -3), 900, 1), 0, -6)
    b.add(lp(drum('Percussion/BDrumNewhit_v2_rr1_Sum.wav', .7, -3), 900, 1), 4.2, -8)
    return _end(wet(b.x, -5, 'large'), 9.0, -19, 3.0)


def extract():
    """脱出成功: the lobby's ninth resolves upwards into D major."""
    b = Bus(13)
    b.add(lp(drum('VSCO 1 Percussion/drums/bass/bdrum_roll_short_1.wav', .8), 1500, 1) if os.path.exists(V + 'VSCO 1 Percussion/drums/bass/bdrum_roll_short_1.wav') else drum('Percussion/BDrumNewhit_v3_rr1_Sum.wav', .7), 0, -8)
    b.add(lp(drum('VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_roll2_cresc.wav', 1, -2), 7000, 1), .0, -15)
    H = [(0, 1.35, ('D2', 'A2', 'E3', 'F3')), (1.3, 1.35, ('Bb1', 'F2', 'D3', 'A3')), (2.6, 1.3, ('G1', 'D3', 'Bb3', 'C4')), (3.9, 5.0, ('D2', 'A2', 'F#3', 'E4'))]
    for i, (t, d, c) in enumerate(H):
        b.add(sus('cb', m(c[0]), d, .4, .12, 1.3), t, -5)
        for j, q in enumerate(c[1:]):
            b.add(sus('vc' if j == 0 else 'va', m(q), d, .35 + .08 * i, .2, 1.4), t, -8 - j, (-.3, .1, .4)[j])
    for q, t, d in [('A3', 0, 1.2), ('D4', 1.3, .9), ('E4', 2.2, .5), ('F4', 2.6, 1.2), ('A4', 3.9, 4.6)]:
        b.add(sus('hn', m(q), d, .45, .08, 1.0, .05), t, -6, .15)
    for q, t in [('D4', 3.9), ('A4', 4.25), ('D5', 4.6), ('E5', 5.3)]:
        b.add(lp(hit('pno', m(q), .55), 4500, 1), t, -9, .1)
    b.add(drum('VSCO 1 Percussion/drums/bass/bdrum_ff_1.wav', 1, -1), 3.9, -3)
    b.add(lp(drum('VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_f.wav', 1), 7000, 1), 3.9, -14)
    return _end(wet(b.x, -7, 'large'), 10.5, -17, 3.5)


def boss_in():
    b = Bus(8)
    for t, v in [(0, 1), (.34, .6), (.68, .9)]:
        b.add(drum(GIANT + 'sticks/EthnicLargeSticks_hit_%s.wav' % ('fff_1' if v > .8 else 'f_1'), v, -3), t, -1)
    b.add(drum('VSCO 1 Percussion/drums/bass/bdrum_fff_1.wav', 1, -3), .68, -2)
    for q, inst, g, p in [('D2', 'tba', -4, 0), ('D3', 'tb', -5, -.3), ('Eb3', 'tb', -7, .3), ('A3', 'hn', -9, .1), ('Bb3', 'hn', -12, .4)]:
        b.add(sus(inst, m(q), 1.9, .95, .05, 1.2, 0), .68, g, p)
    b.add(sus('cbt', m('D2'), 2.3, .9, .05, 1.4), .68, -7)
    b.add(sus('vnt', m('Eb5'), 2.0, .9, .1, 1.4), .68, -18, .3)
    return _end(wet(b.x, -8, 'large'), 5.5, -16, 1.8)


def boss_out():
    b = Bus(9)
    b.add(drum('VSCO 1 Percussion/drums/bass/bdrum_fff_2.wav', 1, -3), 0, -2)
    for q, inst, g, p in [('D2', 'tba', -5, 0), ('A2', 'tb', -6, -.3), ('D3', 'tb', -7, .3), ('F#3', 'hn', -8, .2), ('A3', 'hn', -9, -.1)]:
        b.add(sus(inst, m(q), 2.2, .7, .08, 1.8, 0), 0, g, p)
    b.add(sus('cb', m('D2'), 3.5, .5, .1, 2.0), 0, -5)
    b.add(lp(drum('VSCO 1 Percussion/varMetal/Gong/gong_hit_mp.wav', 1, -4), 3000, 1), 0, -8)
    return _end(wet(b.x, -7, 'large'), 6.0, -17, 2.4)


def achieve():
    b = Bus(5)
    for q, t, v in [('D4', 0, .5), ('A4', .13, .5), ('E5', .26, .6), ('F#5', .42, .5)]:
        b.add(lp(hit('pno', m(q), v), 5000, 1), t, -5, (t - .2) * .8)
    for q in ('D3', 'A3', 'F#4'):
        b.add(sus('va', m(q), 1.0, .3, .15, 1.0), .1, -14)
    return _end(wet(b.x, -8, 'large'), 3.2, -20, 1.4)


def boss_drum(i):
    b = Bus(3)
    f = ['mallet/EthnicLargeMallet_hit_ff_1.wav', 'mallet/EthnicLargeMallet_hit_ff_2.wav', 'sticks/EthnicLargeSticks_hit_f_1.wav', 'mallet/EthnicLargeMallet_hit_f_1.wav'][i]
    b.add(drum(GIANT + f, 1, -4 + .3 * i), 0, 0)
    b.add(drum('VSCO 1 Percussion/drums/bass/bdrum_%s.wav' % ('ff_1' if i % 2 else 'fff_1'), 1, -3), .002, -5)
    x = mono(wet(b.x, -13, 'dark', .01))[:int(2.2 * SR)]
    x = eq(hp(x, 35), ('low', 80, 3), ('peak', 400, -3, .8))
    return norm(fade(sat(x / np.abs(x).max() * 1.6, 1.5), .001, .9), -1.5)


# lobby / explore / combat: one file per piece or layer
PIECES = {'mus/lobby': lobby, 'mus/lobby_c': lobby_c, 'mus/explore': explore, 'mus/combat': combat, 'mus/bossraid': bossraid,
          'sting/deploy_0': deploy, 'sting/hit_0': combat_hit, 'sting/death_0': death, 'sting/fail_0': fail,
          'sting/extract_0': extract, 'sting/boss_in_0': boss_in, 'sting/boss_out_0': boss_out, 'sting/achieve_0': achieve}
PIECES.update({f'sting/drum_{i}': (lambda i=i: boss_drum(i)) for i in range(4)})

if __name__ == '__main__':
    for n, f in PIECES.items():
        if not sys.argv[1:] or any(k in n for k in sys.argv[1:]):
            x = f()
            for q, y in (x if isinstance(x, dict) else {'': x}).items():
                save(f'{OUT}/{n}{q}.wav', y)
                print(n + q, round(len(y) / SR, 2), 's peak', round(float(db(np.abs(y).max())), 1), flush=True)
