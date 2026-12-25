"""Gunshots: one's own (close, suppressed), somebody else's at 20-60 m (m) and beyond (f), the answers of the ground (ret), supersonic crack, tails.

Source: "The Free Firearm Sound Effects Library" (Still North Media, CC0) — raw master tracks, one folder per gun.
One's own shot = head (0.5 ms at full height, rounded off by a soft clipper) + body (two near microphones, dense, at its loudest right behind the head, then
10-15 dB down within 80-100 ms) + core (the range a gun is told apart by: pistol high and short, sniper rifle low and long) + push (below 120 Hz) + the action.
"""
import glob
import os
import sys
from functools import lru_cache
from scipy import ndimage
from dsp import *
from spaces import scatter, build as build_spaces

SRC = os.environ.get('GZ_SRC', '/private/tmp/claude-501/s/760798487519/scratchpad/soundsrc')
RAW = SRC + '/ffsl/raw/'
OUT = os.environ.get('GZ_OUT', '/private/tmp/claude-501/s/760798487519/scratchpad/soundtest/out')


@lru_cache(None)
def path(k):
    f = glob.glob(RAW + '*/' + k + '.wav')
    if not f:
        raise FileNotFoundError(k)
    return f[0]


@lru_cache(64)
def rec(k):
    return load(path(k), mono=False)


@lru_cache(None)
def starts(k):
    """first sample of every shot in a take of single shots (terrain echoes and ejected cases are skipped)"""
    m = mono(rec(k))
    e = env_ms(m, 1.0)
    idx = np.nonzero(e > e.max() * amp(-18))[0]
    out, last = [], -1e9
    for i in idx:
        if i - last > 0.05 * SR and (not out or i - out[-1] > 0.8 * SR):
            out.append(int(i))
        last = i
    return out


def shot(k, i=0, dur=0.6, pre=0.0015, st=False):
    """i-th shot of take k, aligned to its first pressure rise, peak = 1"""
    x = rec(k)
    s = starts(k)[i]
    w = x[max(0, s - int(0.01 * SR)):s + int(dur * SR) + int(0.02 * SR)]
    m = mono(w)
    o = onset(m, -26)
    a = max(0, o - int(pre * SR))
    y = w[a:a + int(dur * SR)]
    y = fade(y, 0.0004, min(0.05, dur * 0.2))
    y = y / np.abs(y).max()
    return y if st else mono(y) / np.abs(mono(y)).max()


def main_blast(x):
    """rifles in front of the mic: the bullet crack arrives first → start at the muzzle blast (largest peak)"""
    p = int(np.argmax(np.abs(x)))
    o = p
    lim = 0.12 * np.abs(x[p])
    while o > 0 and np.abs(x[max(0, o - 60):o]).max() > lim:
        o -= 30
    return fade(x[max(0, o - 40):], 0.0004, 0.02)


def dense_ir(seed, dur=0.12, t60=0.10, f=(180, 6500), hf=0.45):
    """very short diffuse tail (ground, gun, shoulder): thickens a dry outdoor shot without sounding like a room"""
    r = rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = r.standard_normal(n)
    lo, hi = lp(x, 1800, 1), hp(x, 1800, 1)
    y = lo * 10 ** (-3 * t / t60) + hi * 10 ** (-3 * t / (t60 * hf))
    y *= np.minimum(1, t / 0.0025)
    y = lp(hp(y, f[0], 1), f[1], 1)
    return y / np.sqrt((y ** 2).sum())


# class recipe -------------------------------------------------------------------------------------------------
# near / body: (take, shot) lists — body = mic behind the shooter. roar: takes whose terrain reverb becomes the "roar".
# core: pitch (Hz) of the range that carries the gun, ms until it is 10 dB down, dB above the balance; t10: the same time for everything above it
# bal: target balance per octave band (40 85 175 350 700 1k4 2k8 5k6 11k3 Hz) over the first 160 ms; head: how far it stands above the body behind it (4 ms average, dB); hollow: how far the body of a heavy gun steps back 10-40 ms
# behind its head (dB; its lows come back at 60-120 ms, so that the weight follows the blow instead of hiding it); clip: how hard both run into the clipper; stand: the head over the body (10-40 ms) in the end; wide: the head slowed down (below 1 = longer); voice: what one knows the gun by (last EQ).
# The balances are far apart on purpose: 9 mm 1-2 kHz and the slide, a submachine gun 200-400 Hz and the bolt, a PDW 2-4 kHz, 5.56 3-5 kHz, 7.62 150-400 Hz.
def takes(*a):
    return [(k, i) for k, n in a for i in range(n)]


SHORT = [(0, -3), (.015, -5), (.045, -14), (.09, -26), (.16, -40), (.3, -60)]
MID = [(0, -3), (.02, -5), (.06, -13), (.12, -23), (.2, -34), (.34, -56)]
LONG = [(0, -2), (.03, -4), (.09, -11), (.18, -21), (.3, -32), (.5, -54)]
G = {
    'pistol': dict(near=takes(('X_39', 3), ('X_41', 3)), body=takes(('X_38', 3), ('X_40', 3)), roar=takes(('X_30', 2), ('F_40', 2)), env=SHORT, roarg=-10, core=(320, 57, 3.5), t10=48,
                   sub=(240, 80, .022, .066), lift=13, dur=.24, bal=(-30, -16.5, -11, -10, -7.5, -4.3, -7.3, -10.5, -15.5), drive=1.5, edge=6, head=10, clip=1.1, mech=[('X_16', 24, -13.5, 1.3), ('X_17', 26, -14.5, 1.3)], stand=9.5, voice=[('peak', 1150, 2.5, 1.6), ('peak', 420, -2, 1.4)]),
    'smg': dict(near=takes(('G_25', 3), ('G_31', 3)), body=takes(('G_26', 3), ('G_32', 3)), roar=takes(('G_14', 4)), env=SHORT, roarg=-10, core=(280, 59, 3), t10=48,
                sub=(225, 74, .021, .060), lift=13, dur=.24, bal=(-25, -12.5, -7.8, -6.2, -7, -8, -8.3, -10, -16.5), drive=1.6, edge=5, head=8.3, clip=1.2, mech=[('G_3', 26, -10.5, 1.05)], stand=8, voice=[('peak', 285, 1.5, 1.8), ('peak', 2900, 2, 1.2)]),
    'pdw': dict(near=takes(('P_30', 5)), body=takes(('P_31', 5)), roar=takes(('P_13', 4)), env=SHORT, roarg=-11, rate=1.10, core=(420, 55, 3.5), t10=48,
                sub=(270, 88, .020, .058), lift=13, dur=.22, bal=(-31, -17.5, -12, -10.5, -8.5, -6.3, -6.2, -8.4, -12.8), drive=1.6, edge=5, head=10, clip=1.1, mech=[('P_1', 20, -17, 1.6)], stand=10, voice=[('peak', 2500, 2, 1.4), ('peak', 800, -2, 1.2)]),
    'rifle': dict(near=takes(('D_31', 3), ('D_32', 2)), body=takes(('D_27', 3), ('D_29', 2)), roar=takes(('D_24', 2), ('D_26', 2)), env=MID, roarg=-9.5, core=(210, 80, 3), t10=64,
                  sub=(200, 56, .026, .08), lift=14, dur=.34, bal=(-18, -7.5, -7.8, -8.6, -7.8, -7.4, -7, -9.2, -13.2), drive=1.7, edge=5, head=9.8, clip=1.45, mech=[('D_12', 30, -22, 1.25), ('D_7', 28, -22, 1.2)], stand=8.3, wide=1, voice=[('peak', 2700, 1.5, 1.2)]),
    'battle': dict(near=takes(('W_27', 2), ('W_29', 2)), body=takes(('W_26', 2), ('W_28', 2)), roar=takes(('W_22', 2), ('W_24', 2)), env=LONG, roarg=-9, rate=1.04, core=(165, 76, 3), t10=60,
                   sub=(185, 46, .028, .084), lift=15, dur=.40, bal=(-15, -6.8, -6.4, -6.6, -7.2, -7, -9, -10.3, -15.5), drive=1.8, edge=5, head=9.2, clip=1.4, hollow=2, mech=[('C_1', 34, -21, 1.15), ('C_13', 34, -22, 1.15)], stand=7.2, wide=0.92, voice=[('peak', 700, 2, 1.3), ('peak', 215, 1, 1.5)]),
    'dmr': dict(near=takes(('B_23', 2), ('B_24', 2)), body=takes(('B_17', 2), ('B_18', 2)), roar=takes(('B_16', 2), ('B_15', 2)), env=LONG, roarg=-9, rate=1.04, core=(180, 82, 3), t10=64,
                sub=(180, 45, .028, .088), lift=15, dur=.42, bal=(-15, -7.5, -6.5, -9.5, -9.5, -7, -6.8, -10, -15), drive=1.8, edge=6, head=10.5, clip=1.8, hollow=3.5, mech=[('D_13', 34, -22, 1.1)], stand=7.6, wide=0.85, voice=[('peak', 2000, 2, 1.4), ('peak', 520, -2, 1.4)]),
    'sniper': dict(near=takes(('M_19', 3), ('M_21', 2)), body=takes(('M_20', 3), ('M_22', 2)), roar=takes(('M_24', 3), ('B_16', 2)), env=LONG, roarg=-7.5, rate=.90, core=(95, 98, 3), t10=67,
                   sub=(135, 32, .039, .130), lift=16, dur=.52, bal=(-8.5, -5.2, -6.8, -9.5, -10.5, -10, -9, -9.5, -14), drive=2.0, edge=8, head=12, clip=2.1, hollow=4, stand=8.2, wide=0.7, voice=[('peak', 110, 1.5, 1.4), ('peak', 6200, 2, 1)]),
    'lmg': dict(near=takes(('C_28', 5)), body=takes(('C_42', 5)), roar=takes(('C_31', 2), ('D_24', 2)), env=MID, roarg=-10, rate=1.04, core=(130, 84, 3.5), t10=62,
                sub=(195, 55, .026, .075), lift=15, dur=.34, bal=(-15, -5.2, -6.3, -9.3, -6.3, -7, -9.6, -11.5, -15.5), drive=1.8, edge=5, head=8.5, clip=1.4, hollow=1, mech=[('C_1', 30, -14, 1.2), ('C_13', 30, -15, 1.2)], stand=7.4, wide=1, voice=[('peak', 720, 2.5, 1.8), ('peak', 330, -2, 1.6)]),
    'shotgun': dict(near=takes(('H_19', 2), ('H_21', 2)), body=takes(('H_18', 2), ('H_20', 2)), roar=takes(('H_14', 2), ('H_16', 2)), env=LONG, roarg=-7.5, rate=.95, core=(120, 74, 3), t10=58,
                    sub=(270, 62, .033, .088), lift=17, dur=.46, bal=(-14, -5.3, -5.8, -7.8, -6, -5.7, -9.6, -13, -18), drive=2.0, edge=6, head=11, clip=1.6, hollow=3.5, stand=8.2, wide=0.8, voice=[('peak', 900, 2, 1.1), ('peak', 190, 1, 1.4)]),
    'autoshot': dict(near=takes(('K_20', 2), ('K_22', 2)), body=takes(('K_19', 2), ('K_21', 2)), roar=takes(('K_15', 2), ('K_17', 2)), env=MID, roarg=-8, rate=1.02, core=(140, 71, 3), t10=57,
                     sub=(255, 60, .030, .084), lift=16, dur=.40, bal=(-16, -6.8, -7, -7.2, -5, -7.6, -11.4, -13.4, -18), drive=1.9, edge=5, head=9, clip=1.45, hollow=2.5, mech=[('C_13', 36, -18, 1.05), ('C_1', 36, -18, 1.05)], stand=7.8, wide=0.88, voice=[('peak', 500, 2.5, 1.6), ('peak', 1300, -2, 1.4)]),
    'magnum': dict(near=takes(('I_20', 2), ('I_22', 2)), body=takes(('I_19', 2), ('I_21', 2)), roar=takes(('A_34', 2), ('I_15', 2)), env=MID, roarg=-8, rate=1.06, low=[('A_42', 0), ('A_42', 1)], lowg=-4, core=(190, 74, 3.5), t10=60,
                   sub=(215, 55, .028, .082), lift=16, dur=.38, bal=(-16.5, -9, -9.4, -8, -4.8, -6, -9.6, -12.5, -17), drive=1.8, edge=6, head=9.6, clip=1.4, hollow=1.5, stand=8.2, wide=0.92, voice=[('peak', 820, 2.5, 1.5), ('peak', 240, -2, 1.5)]),
}


def lr(x, f, high):
    """one side of a crossover (24 dB/oct): two layers that share it do not cancel each other in between"""
    c = hp if high else lp
    return c(c(x, f, 2), f, 2)


def fill(x, lo=95, hi=900, dur=.10, slack=2.5, maxg=15, it=5):
    """no holes where layers meet: every third of an octave between lo and hi comes up to `slack` dB below the straight line that joins its neighbours (upper hull)"""
    c = lo * 2 ** (np.arange(int(np.log2(hi / lo) * 6) + 1) / 6)
    wide = lo / 1.6 * 2 ** (np.arange(int(np.log2(hi / lo * 2.9) * 6) + 1) / 6)
    f = np.fft.rfftfreq(1 << 16, 1 / SR)
    n = int(dur * SR)
    g = np.zeros(len(c))
    y = x
    for _ in range(it):
        P = np.abs(np.fft.rfft(mono(y)[:n], 1 << 16)) ** 2 * np.maximum(f, 20)
        lev = lambda q: 10 * np.log10(np.array([P[(f > v / 1.12) & (f < v * 1.12)].mean() for v in q]) + 1e-15)
        W = lev(wide)
        q = np.arange(len(W))
        line = W.copy()
        for i in q:                                     # upper hull over log f
            for j in range(i + 2, len(W)):
                k = q[i + 1:j]
                line[i + 1:j] = np.maximum(line[i + 1:j], W[i] + (W[j] - W[i]) * (k - i) / (j - i))
        g = np.clip(g + .8 * np.maximum(0, np.interp(np.log(c), np.log(wide), line) - slack - lev(c)), 0, maxg)
        y = x
        for v, k in zip(c, g):
            if k > .4:
                y = eq(y, ('peak', v, k * .5, 3.0))
    return y


def share(bal, n):
    """energy of the lowest n octave bands of a balance against the rest"""
    e = 10 ** (np.asarray(bal, float) / 10)
    return e[:n].sum() / e[n:].sum()


def lock(x, pts, ms=6.0, up=16, down=30, smooth=.005, ref=(.001, .02)):
    """the course of the level as designed: pts = [(s, dB)], straight lines between them; the fine texture of the recording stays"""
    e = db(env_ms(x, ms) + 1e-9)
    t = np.arange(len(x)) / SR
    g = np.interp(t, [p[0] for p in pts], [p[1] for p in pts]) - e
    g = np.clip(g - np.median(g[(t >= ref[0]) & (t < ref[1])]), -down, up)
    g = uniform_filter1d(g, max(3, int(smooth * SR)), mode='nearest')
    return x * (amp(g) if x.ndim == 1 else amp(g)[:, None])


def fall(t10, k=1.0, hollow=0.0):
    """level over time of a shot that is 10 dB down after t10 ms: at its loudest at once, steeper the longer it lasts, no swell anywhere.
    hollow: that many dB less from 9 ms on, flat until the plain course has come down to it"""
    P = _fall(t10, k)
    if not hollow:
        return P
    t = np.array(sorted({a for a, _ in P} | {.004, .009, .04, .06, .08}))
    g = np.interp(t, *zip(*P))
    return list(zip(t, np.minimum(g, np.interp(t, [0, .004, .009, .04, .09, .14, 9], [0, -.5, -hollow, -hollow - 1.2, -hollow - 3.8, -hollow - 8, -hollow - 8]))))


def _fall(t10, k):
    return [(a * t10 / 1000 * k, g) for a, g in ((0, 0), (.08, -.4), (.3, -2.4), (.6, -5.6), (1, -10), (1.35, -14.5), (1.8, -21), (2.5, -32), (3.4, -45), (4.6, -62), (6, -80))]


def soft4(x, drive, knee=.6):
    """soft clipper at four times the rate: straight up to `knee`, then rounded off below 1 (x peaks at `drive`)"""
    y = signal.resample_poly(x / np.abs(x).max() * drive, 4, 1, axis=0)
    a = np.abs(y)
    y = np.where(a < knee, y, np.sign(y) * (knee + (1 - knee) * np.tanh((a - knee) / (1 - knee))))
    y = signal.resample_poly(y, 1, 4, axis=0)[:len(x)]
    return y / max(1e-9, np.abs(y).max())


def along(b, n, w=.004, lim=.0015):
    """b moved so that its first front lies on the one of n"""
    k = int(w * SR)
    u = lambda x: signal.resample_poly(hp(x, 300, 1)[:k], 8, 1)
    c = signal.correlate(u(b), u(n))
    z, L = len(u(n)) - 1, int(lim * SR * 8)
    o = (int(np.argmax(np.abs(c[z - L:z + L + 1]))) - L) / 8
    s = 1 if c[z + int(round(o * 8))] >= 0 else -1                # (two microphones may be wired the other way round)
    o = int(round(o))
    y = b[o:] if o > 0 else np.concatenate([np.zeros(-o), b])
    return s * np.pad(y, (0, max(0, len(b) - len(y))))[:len(b)]


def close(kind, i):
    g = G[kind]
    seed = 100 + i * 17 + sum(map(ord, kind))
    r = rng(seed)
    nk, ni = g['near'][i % len(g['near'])]
    bk, bi = g['body'][i % len(g['body'])]
    dur = g['dur']
    L = int(dur * SR)
    n, b = shot(nk, ni, dur), shot(bk, bi, dur)
    if g.get('low'):        # a heavier gun underneath
        q = shot(*g['low'][i % len(g['low'])], dur)
        n = n + q * amp(g['lowg'])
    if g.get('rate'):
        n, b = rate(n, g['rate']), rate(b, g['rate'])
    n, b = fade(n[:int(.125 * SR)], 0, .05), fade(b[:int(.125 * SR)], 0, .05)          # only the direct part: the range answers at ~150 ms
    fc, tc, up = g['core']
    fc, tc, th = fc * r.uniform(.96, 1.04), tc * r.uniform(.94, 1.06), g['t10'] * r.uniform(.94, 1.06)
    # 1 head: the blast front itself, 3-10 kHz restored
    hd = fade(hp(n, 500, 1)[:int(.009 * SR)], 0, .007)
    hd = eq(hd, ('peak', 5600, g['edge'], .45), ('high', 9000, 2))
    hd = soft4(rate(hd, g.get('wide', 1)) if g.get('wide', 1) != 1 else hd, 3.0, .45)        # (a big gun's blow is broader, not sharper: a needle would only be shaved off at the output)
    hd = hd * amp(-3.2 * np.clip((np.arange(len(hd)) / SR * 1000 - .9 / g.get('wide', 1)), 0, 4))      # one front that stands alone; every swing after it is 3 dB lower (a row of equal peaks is what a clipper sounds like)
    # 2 body: the two microphones together, decay lifted
    m = max(len(n), len(b))
    n0, b0 = n, along(b, n)                                       # the second microphone on the front of the first (to the sample), and quiet until that front is through
    b0 = b0 * amp(-10 * (1 - np.clip((np.arange(len(b0)) / SR - .0022) / .002, 0, 1)))
    base = sat((0.6 * np.pad(n0, (0, m - len(n0))) + 0.8 * np.pad(b0, (0, m - len(b0)))) * 2.2, 1.3)
    body = lift(base, -42, g['lift'], .3, 26)
    # 3 roar: the real reverberation of the same gun, short: thickness, not length
    rk, ri = g['roar'][i % len(g['roar'])]
    q = shot(rk, ri, 1.4)
    o = int(np.argmax(np.abs(q))) + int((.17 + .02 * r.random()) * SR)
    roar = reshape(hp(q[o:o + L + 4800], 110, 1), g['env'])[:L]
    roar = fade(sat(roar * 1.4, 1.2), .0008, .1)
    # 4 core: the same blast slowed down, around the pitch of this gun — the microphones close to the gun hear nothing there (and small speakers live on it)
    core = bp(rate(lift(base, -42, g['lift'] + 4, .3, 26), r.uniform(.36, .44)), fc / 1.7, fc * 1.8, 1)[:L]
    core = np.pad(core, (0, max(0, L - len(core))))
    core = core / rms(core, 0, .04) + .7 * (lambda z: z / rms(z, 0, .04))(bp(noise(dur, seed + 5), fc / 1.6, fc * 1.6, 1))
    body, roar, core = (y / rms(y, 0, .03) * .30 for y in (np.pad(body, (0, max(0, L - len(body))))[:L], roar, core))
    x = mix([(body, 0, 0), (roar, .0005, g['roarg'] + 2 + r.uniform(-.8, .8)), (core, .0008, -2)], dur)
    bal = np.array(g['bal'], float) + r.normal(0, .4, 9)          # every take is a little different
    f2 = {'pistol': 128, 'smg': 118, 'pdw': 134, 'rifle': 108, 'battle': 98, 'dmr': 104, 'sniper': 92, 'lmg': 112, 'shotgun': 116, 'autoshot': 122, 'magnum': 106}[kind]      # below: the push (not at the same place for all of them)
    x = match(lr(x, f2, True), np.concatenate([[-40, -30], bal[2:]]), .16, maxg=14)
    x = fill(x, f2 * 1.1)
    # the course of the level, band by band: highs shut first, the core stands longest
    split = max(380, fc * 1.9)
    hi, lo = lr(x, split, True), lr(x, split, False)
    hol = g.get('hollow', 0)
    hi, lo = lock(hi, fall(th, 1, hol), 4), lock(lo, fall(tc * (1 + .04 * hol), 1, hol), 9, ref=(.0005, .006) if hol else (.002, .03))
    x = match(mix([(hi, 0, 0), (lo, 0, 0)], dur), np.concatenate([[-40, -30], bal[2:]]), .16, maxg=6, amount=.6)
    x = eq(fill(x, f2 * 1.1, it=3), ('peak', fc, up, 1.3))
    # 5 push: a few ms behind the head, falls in pitch and dies on its own; most of it is noise (a blast is not a note)
    f0, f1, tau, t6 = g['sub']
    d = .0015 + .0012 * r.random()
    sub = thump(min(dur, .45), f0 * r.uniform(.94, 1.06), f1 * r.uniform(.95, 1.05), tau, t6, 1.6, .002)
    rum = bp(noise(min(dur, .45), seed + 3), max(28, f1 * .7), min(260, f0 * 1.1), 1) * expdec(min(dur, .45), t6 * 1.1, .002)
    sub = lr(.7 * sub / rms(sub, 0, .06) + rum / rms(rum, 0, .06), f2, False)
    sub *= np.sqrt(share(bal, 2) * (x[:int(.2 * SR)] ** 2).sum() / (sub[:int(.2 * SR)] ** 2).sum())
    meet = lambda w, e: (lambda y: (y ** 2).sum())(bp(mix([(x, 0, 0), (sub * w, e, 0)], dur)[:int(.12 * SR)], f2 / 1.25, f2 * 1.25, 1))
    w, d = max(((w, e) for w in (1, -1) for e in (d, d + .0009, d + .0018, d + .0027)), key=lambda q: meet(*q))      # the two must not cancel each other where they overlap
    x = hp(mix([(x, 0, 0), (sub * w, d, 0)], dur), 28, 2)
    x = sat(x / np.abs(x).max() * 1.5, g['drive'])
    # the head stands on top of it; then both together run into the clipper
    e = lambda y, a, b: env_ms(y, .7)[int(a * SR):int(b * SR)].max()
    w = np.clip((np.arange(len(x)) / SR - .0018) / .0022, 0, 1)
    x = x * amp(-9 * (1 - w))                                     # (the first 2 ms belong to the head alone)
    hd = hd * e(x, .003, .05) / e(hd, 0, .005)
    c = lambda h: mix([(x, 0, 0), (hd, 0, h)], dur)
    lo, hi = -4.0, 20.0
    for _ in range(12):
        m = (lo + hi) / 2
        q = db(env_ms(c(m), 4))
        lo, hi = (m, hi) if q[:int(.006 * SR)].max() - q[int(.008 * SR):int(.025 * SR)].mean() < g['head'] else (lo, m)
    x = eq(match(c(hi), bal, .16, maxg=5, amount=.75), *g['voice'])
    x, t = hp(x, 26, 2), np.arange(len(x)) / SR
    dent = np.interp(t, [0, .004, .010, .042, .095], [0, 0, 1, 1, 0])     # the last word on it: the body behind the head gives way (never the head up), its lows from 60 ms on stay
    lo, hi = 0.0, 7.0
    for _ in range(8):
        m = (lo + hi) / 2
        y = soft4(x * amp(-m * dent), g['clip'], .55)
        q = db(env_ms(y, 4))
        lo, hi = (m, hi) if q[:int(.006 * SR)].max() - 10 * np.log10((y[int(.0115 * SR):int(.0415 * SR)] ** 2).mean()) < g['stand'] else (lo, m)
    x = soft4(x * amp(-hi * dent), g['clip'], .55)
    # 6 the action: back at 30-40 ms, forward again at 70-90 ms
    if g.get('mech'):
        M = g['mech']
        for j, at in enumerate((M[i % len(M)][1] + 4, M[i % len(M)][1] * 2.35 + 6)):
            mk, _, mg, sp = M[(i + j) % len(M)]
            y = eq(mech(mk, sp * (1 if j else .94), seed + j, .10), ('peak', 3400, 4, .7))
            x = mix([(x, 0, 0), (y / np.abs(y).max(), (at + r.uniform(-3, 3)) / 1000, mg + (1 if j else -1))], dur)
    x = fade(limit(x, -.5, .3, 20), .0002, dur * .35)
    return front(x, kind, r)


# the blast front as it is in the air: straight up, down along a curve, shallow suction behind it (Friedlander). [ms from the front to zero]: the bore sets it
FRONT = {'pistol': .20, 'pdw': .17, 'smg': .22, 'rifle': .26, 'magnum': .32, 'dmr': .32, 'battle': .34, 'lmg': .33, 'autoshot': .40, 'shotgun': .44, 'sniper': .50}

CREST = {'pistol': 11.9, 'smg': 10.9, 'pdw': 13.8, 'rifle': 13.5, 'battle': 9.6, 'dmr': 12.8, 'sniper': 9.9, 'lmg': 10.4, 'shotgun': 9.2, 'autoshot': 9.7, 'magnum': 11.9}      # highest point above the loudness of the take (dB): no higher than it has been, so nothing gets louder or reaches the limiter


def front(x, kind, r):
    """one front stands alone. What the steps before made of the first three milliseconds is a row of equally high, flat peaks: it goes down to half and becomes the grain behind
    a front that was never clipped. Nothing behind the front comes closer to it than 3 dB, the highest point of the take stays where it was"""
    top = np.abs(x).max()
    o = onset(x, -20)
    w = np.abs(x[o:o + int(.0009 * SR)])
    p = o + int(np.argmax(w > .5 * w.max()))                                   # the first edge, not the highest point behind it
    p += int(np.argmax(np.abs(x[p:p + 8])))
    sg = 1                                                                     # pressure comes first
    o = max(o, p - int(.00035 * SR))
    t = np.arange(len(x)) / SR * 1000 - o / SR * 1000                          # ms
    dip = np.interp(t, [-.1, 0, 1.5, 4, 8, 45, 90], [0, -6.5, -6, -2.5, -1, -1, 0])       # (dB)
    y = x * amp(dip)
    T = FRONT[kind] * r.uniform(.92, 1.08)
    N = 8                                                                      # drawn at eight times the rate, so that its edge has no steps
    n = int(.004 * SR)
    u = np.arange(n * N) / (SR * N) * 1000 / T - .04 / T
    f = np.where(u < 0, 0, (1 - u) * np.exp(-1.15 * np.maximum(u, 0)))
    f = signal.resample_poly(np.concatenate([np.zeros(16 * N), f]), 1, N)
    f = lp(f, 15000, 2)
    a = max(0, o - 16)
    m = min(len(f), len(y) - a)
    f = f[:m] / np.abs(f).max() * sg
    crest = min(db(top) - loud(x), CREST[kind] + r.uniform(-.3, .3))
    back = np.where(t > .6, np.abs(y), 0)
    w = int(.001 * SR)

    def put(g):                                                                # nothing behind the front comes closer to it than 3 dB: a gain that dips for 2 ms, no clipping
        need = np.minimum(1, g * 10 ** (-3 / 20) / np.maximum(back, 1e-9))
        q = y * ndimage.uniform_filter1d(ndimage.minimum_filter1d(need, 2 * w + 1), 2 * w + 1)
        q[a:a + m] = q[a:a + m] * np.interp(np.arange(m) / SR * 1000, [0, .1, .5, 1], [1, .15, .15, 1]) + f * g
        return q
    G_ = top * 10 ** (np.arange(6, -26, -.5) / 20)                               # the tallest front that is no higher above the loudness of the take than before: nothing gets a higher peak in the game
    C_ = [db(np.abs(q).max()) - loud(q) for q in map(put, G_)]
    lo = next((g for g, c in zip(G_, C_) if c <= crest), G_[int(np.argmin(C_))])
    y = put(lo)
    return y * min(1, top / np.abs(y).max())


def mech(k, sp, seed, dur=.16):
    """bolt / slide noise of a handling take, sped up to firing speed"""
    y = mono(rec(k))
    y = hp(y, 350, 2)
    o = onset(y, -20)
    y = y[max(0, o - 60):o + int(dur * sp * 1.6 * SR)]
    y = rate(y / np.abs(y).max(), sp)[:int(dur * SR)]
    return fade(sat(y * 1.5, 1.2), .001, dur * .5)


def air_lp(x, f0, f1, tau):
    """low-pass that closes over time (distance / air absorption on the tail)"""
    a, b = lp(x, f0, 1), lp(x, f1, 1)
    k = np.exp(-np.arange(len(x)) / SR / tau)
    k = k if x.ndim == 1 else k[:, None]
    return a * k + b * (1 - k)


# somebody else's gun: (takes at 20-60 m, takes beyond, balance over the first 160 ms, level of the pressure below 120 Hz comes with it)
D = {
    'pistol': dict(mid=takes(('X_30', 2), ('F_40', 1)), far=takes(('X_31', 2), ('X_33', 1)), bal=(-34, -23, -16, -10.5, -6.5, -4, -8, -14, -22)),
    'smg': dict(mid=takes(('G_14', 4))[:3], far=takes(('G_13', 4))[:3], bal=(-30, -18, -9.5, -5.2, -5.2, -7.5, -11, -15.5, -22)),
    'pdw': dict(mid=takes(('P_13', 5))[2:], far=takes(('P_14', 4))[1:], bal=(-35, -24, -17, -11.5, -7.5, -4.6, -7.5, -14, -22), rate=1.1),
    'rifle': dict(mid=takes(('D_23', 1), ('D_24', 2)), far=takes(('D_25', 1), ('D_26', 2)), bal=(-25, -13, -11, -10, -8, -6, -8.5, -13, -20.5)),
    'battle': dict(mid=takes(('W_22', 2), ('W_24', 1)), far=takes(('W_23', 2), ('W_25', 1)), bal=(-19, -9, -5.8, -5.2, -7.5, -9, -11.5, -15.5, -23.5), rate=1.02),
    'dmr': dict(mid=takes(('B_15', 1), ('B_16', 2)), far=takes(('B_21', 2), ('B_22', 1)), bal=(-19, -9, -7.5, -9, -8.5, -6.2, -8.5, -14, -22), rate=1.03),
    'sniper': dict(mid=takes(('M_24', 3)), far=takes(('M_23', 2), ('M_25', 1)), bal=(-13, -5, -5.8, -8.5, -9.5, -9.5, -10.5, -14.5, -22.5), rate=.88),
    'lmg': dict(mid=takes(('C_37', 1), ('C_38', 1), ('C_31', 2))[:3], far=takes(('C_23', 1), ('C_17', 2)), bal=(-20, -7.5, -6.5, -8.5, -6, -7.8, -11, -15, -22.5), rate=1.03),
    'shotgun': dict(mid=takes(('H_14', 1), ('H_16', 2)), far=takes(('H_15', 1), ('H_17', 2)), bal=(-15.5, -6, -4.6, -6.2, -8.5, -10, -12, -16, -23), rate=.95),
    'autoshot': dict(mid=takes(('K_15', 1), ('K_17', 2)), far=takes(('K_16', 1), ('K_18', 2)), bal=(-17, -7.5, -6.6, -8.5, -5.8, -7.5, -11, -15.5, -23), rate=1.03),
    'magnum': dict(mid=takes(('I_15', 1), ('I_17', 2)), far=takes(('I_16', 2), ('I_18', 1)), bal=(-19.5, -9.5, -9, -7.5, -5, -6.8, -11, -15.5, -23), rate=1.05),
}


def flat(x, hold, t10, floor=-46):
    """a bang from far away: as loud for `hold` s as at its first edge (the player rounds the head off by the distance), then away"""
    return [(0, 0), (hold, -.6), (hold + .3 * t10, -3), (hold + t10, -10), (hold + 1.7 * t10, -17.5), (hold + 3.2 * t10, -29), (hold + 6.5 * t10, floor), (2, floor - 60)]


def dist(kind, far, i):
    """another shooter at 20-60 m or beyond: distance microphones, direct sound only — the crack and the answers of the ground come from the player, at other times for every shot.
    Every take is another recording, with its own noise and its own pressure below 250 Hz: two shots must not be copies of each other"""
    g, G0 = D[kind], G[kind]
    pool = g['far'] + g['mid'] if far else g['mid'] + g['far']
    k, si = pool[(i * (1 if i < 3 else 1)) % len(pool)]
    r = rng(900 + i * 31 + sum(map(ord, kind)) + far * 7)
    L = .62 if far else .5
    x = main_blast(shot(k, si, L * g.get('rate', 1) + .2))
    x = rate(x, g.get('rate', 1) * r.uniform(.95, 1.05))[:int(L * SR)]
    x = np.pad(x, (0, int(L * SR) - len(x)))
    x = sat(x / np.abs(x).max() * (4.5 if far else 3.2), 1.8)
    x[int(.13 * SR):] *= np.exp(-np.arange(len(x) - int(.13 * SR)) / SR / .03)          # before the range answers
    # ground, bushes, air: the bang gets thick on its way
    x = x / rms(x, 0, .03) + (1.2 if far else .8) * (lambda y: y / rms(y, .002, .05))(conv(x, dense_ir(700 + i * 13 + far * 5 + sum(map(ord, kind)), .30, .20 if far else .15, (150, 5200), .6))[:len(x)])
    f0, f1, tau, t6 = G0['sub']
    fc = G0['core'][0]
    seed = 40 * i + far * 17 + sum(map(ord, kind))
    low = bp(noise(L, seed, .6), max(38, f1 * .8), 250, 1) * (1 + .5 * bp(noise(L, seed + 1), 12, 45, 1))
    core = bp(noise(L, seed + 2), fc / 1.6 * r.uniform(.9, 1.1), fc * 1.6 * r.uniform(.9, 1.1), 1)
    hold = .020 if far else .009
    t10 = G0['t10'] / 1000 * (.95 if far else .85)
    x = lock(x + .55 * core / rms(core), flat(x, hold, t10), 5, ref=(.001, .015))
    low = lock(low, flat(low, hold, t10 * 1.5), 14, ref=(.004, .03))
    x = mix([(lr(x / rms(x, 0, .03), 170, True), 0, 0), (lr(low / rms(low, 0, .03), 170, False), .0005 + .002 * r.random(), 0)], L)
    b = np.array(g['bal'], float) + r.normal(0, .8, 9)
    if far:
        b = b + np.array([1, 1.5, 1.5, 1, 0, -1, -3, -6, -9])
    x = match(x, b, .16)
    x = lock(sat(x / np.abs(x).max() * 1.7, 1.5), flat(x, hold, t10 * 1.12), 6, 8, 8, ref=(.001, .018))
    x = soft4(match(x, b, .16, maxg=5), 1.25, .6)
    return norm(fade(trim_tail(x, -56, .08), .00035, .12), -1.5)


# the answers of the ground (near bank, next one, far hills): recorded echoes of eleven ranges, one short return each, dry; the player sets time, pitch and level
BANKS = [('X_33', 0), ('X_30', 1), ('G_13', 1), ('G_14', 2), ('D_26', 0), ('D_24', 0), ('H_17', 0), ('K_18', 1), ('B_22', 0), ('M_24', 1), ('W_25', 0), ('I_16', 1)]


def echo(k, si, a=.085, d=.42):
    """a stretch of the range's own answer, evened out (stereo)"""
    q = rec(k)
    s0 = starts(k)[si]
    p = s0 + int(np.argmax(np.abs(mono(q[s0:s0 + int(.12 * SR)]))))
    y = hp(q[p + int((.03 + a) * SR):p + int((.03 + a + d) * SR)], 75, 1)
    e = env_ms(y, 30)
    return centre(y / np.maximum(e, e.max() * .02)[:, None])


def ret(w, i):
    fc, att, tau, d = {'a': (2600, .003, .055, .32), 'b': (1450, .008, .080, .42), 'c': (820, .016, .115, .50)}[w]
    r = rng(300 + i * 7 + ord(w))
    k, si = BANKS[(i * 3 + 'abc'.index(w)) % len(BANKS)]
    y = mono(echo(k, si, r.uniform(.05, .12), .5) @ np.array([[.7, .3], [.3, .7]]))
    y = rate(y, r.uniform(.82, 1.0))[:int(d * SR)]
    t = np.arange(len(y)) / SR
    two = r.uniform(.03, .07)                                       # a bank is never one plane: a second, softer edge
    y = y * ((1 - np.exp(-t / att)) * np.exp(-t / tau) + .5 * (t > two) * (1 - np.exp(-np.maximum(0, t - two) / att)) * np.exp(-np.maximum(0, t - two) / tau))
    y = lp(hp(y, 90, 1), fc, 2)
    return norm(fade(y, .0005, .12), -3)


# suppressed ----------------------------------------------------------------------------------------------------
SUP = {'pistol': ('p', 1.0), 'smg': ('p', .97), 'pdw': ('p', 1.12), 'rifle': ('r', 1.06), 'battle': ('r', .93), 'dmr': ('r', .97), 'sniper': ('r', .82), 'lmg': ('r', 1.02),
       'shotgun': ('r', .74), 'autoshot': ('r', .78), 'magnum': ('p', .82)}
SUPTAKES = {'p': (takes(('X_43', 3), ('X_45', 2)), takes(('X_42', 3), ('X_44', 2))), 'r': (takes(('T_29', 2), ('T_31', 2)), takes(('T_28', 2), ('T_30', 2)))}
SBAL = {'p': (-32, -20, -12, -8.5, -6.8, -6.3, -7.5, -9, -12), 'r': (-26, -14, -9.5, -7.5, -6.8, -6.8, -8, -9.5, -12.5)}


def suppressed(kind, i):
    c, rt = SUP[kind]
    g = G[kind]
    r = rng(500 + i * 13 + sum(map(ord, kind)))
    nk, bk = SUPTAKES[c]
    n, b = shot(*nk[i % len(nk)], .3), shot(*bk[i % len(bk)], .3)
    n, b = rate(n, rt * r.uniform(.98, 1.02)), rate(b, rt)
    n, b = fade(n[:int(.125 * SR)], 0, .06), fade(b[:int(.125 * SR)], 0, .06)
    dur = .26 if c == 'p' else .32
    m = max(len(n), len(b))
    base = sat((.7 * np.pad(n, (0, m - len(n))) + .7 * np.pad(b, (0, m - len(b)))) * 2.2, 1.3)
    body = lift(base, -42, 18, .4, 28)
    # gas leaving the can: "tsh", 5-12 kHz, 30-80 ms
    t60 = r.uniform(.05, .085)
    puff = bp(noise(.14, 60 + i), 4600, 12500, 1) * expdec(.14, t60, .0025) + .5 * bp(noise(.14, 160 + i), 1500, 5000, 1) * expdec(.14, t60 * .8, .002)
    f0, f1, tau, t6 = g['sub']
    sub = thump(.2, f0 * .8, f1, tau * .8, t6 * .5, 1.3, .003)
    x = mix([(fade(body[:int(.09 * SR)], 0, .05), 0, 0), (puff / np.abs(puff).max(), .0025, -5), (sub, .003, -13 if c == 'r' else -18)], dur)
    x = match(hp(x, 35, 2), np.array(SBAL[c]) + r.normal(0, .5, 9), .08)
    x = eq(x, ('peak', {'pistol': 1500, 'smg': 820, 'pdw': 2600, 'rifle': 1900, 'battle': 620, 'dmr': 1300, 'sniper': 420, 'lmg': 950, 'shotgun': 520, 'autoshot': 700, 'magnum': 1050}[kind], 6.5, .95))      # a can does not make all guns one: bore and bolt still have their own middle
    x = contour(sat(x / np.abs(x).max() * 1.5, 1.3), [(.004, 0), (.012, -4), (.03, -8), (.06, -15), (.09, -25), (.14, -42), (.2, -60)], .75, 6, 20, 6, .004)
    # the action is what the shooter hears most: back, then forward
    if kind not in ('sniper', 'shotgun', 'magnum'):
        M = g.get('mech') or [('D_12', 30, 0, 1.2)]
        for j, (at, lv) in enumerate(((36, -11.5), (82, -10.5))):
            mk, _, _, sp = M[(i + j) % len(M)]
            y = eq(mech(mk, sp * (1 if j else .92), 7 + j, .12), ('peak', 4800, 5, .6), ('low', 700, -5))
            x = mix([(x / np.abs(x).max(), 0, 0), (y / np.abs(y).max(), (at + r.uniform(-4, 4)) / 1000, lv + r.uniform(-1, 1))], dur)
    return fade(limit(norm(x, 1.0), -1.0), .0003, dur * .4)


def quiet(c, i):
    """a silenced gun 20 m and more away: a dull cough with a breath of gas behind it, the same course for every shot, nothing of the action"""
    r = rng(640 + i * 11 + ord(c))
    nk, bk = SUPTAKES[c]
    n, b = shot(*nk[i % len(nk)], .3), shot(*bk[(i + 1) % len(bk)], .3)
    rt = {'p': .96, 'r': .98}[c] * r.uniform(.95, 1.05)
    n, b = rate(fade(n[:int(.12 * SR)], 0, .06), rt), rate(fade(b[:int(.12 * SR)], 0, .06), rt)
    L = .40
    m = int(L * SR)
    x = lift(sat((.7 * np.pad(n, (0, m - len(n))) + .7 * np.pad(b, (0, m - len(b)))) * 2.4, 1.4), -42, 18, .4, 28)
    x = x / rms(x, 0, .03) + .9 * (lambda y: y / rms(y, .002, .05))(conv(x, dense_ir(820 + i * 7 + ord(c), .26, .16, (170, 6000), .6))[:m]) + .5 * bp(noise(L, 90 + i + ord(c)), 1500, 7000, 1) * expdec(L, .11, .002)
    low = bp(noise(L, 30 + i * 3 + ord(c), .6), 60, 240, 1)
    x = lock(x, flat(x, .012, .040 if c == 'p' else .052), 5, ref=(.001, .012))
    low = lock(low, flat(low, .012, .055), 14, ref=(.004, .02))
    x = lr(x / rms(x, 0, .03), 170, True) + lr(low / rms(low, 0, .03), 170, False)
    x = match(x, np.array((-34, -21, -13, -8.5, -6.5, -6, -7, -10, -15) if c == 'p' else (-28, -15, -10, -8, -7, -6.8, -8, -11, -16)) + r.normal(0, .7, 9), .12)
    return norm(fade(trim_tail(soft4(x, 1.25, .6), -56, .06), .00035, .1), -1.5)


def nwave(T=.00028, rise=.00002):
    """pressure of a passing shock wave: up at once, straight down through zero, back at once"""
    n = int((T + 6 * rise) * SR * 8)
    t = np.arange(n) / (SR * 8) - 2 * rise
    y = np.where((t >= 0) & (t <= T), 1 - 2 * t / T, 0.0)
    k = max(3, int(rise * SR * 8))
    y = np.convolve(y, np.hanning(k + 2)[1:-1] / np.hanning(k + 2).sum(), 'same')
    y = signal.resample_poly(np.concatenate([np.zeros(80), y, np.zeros(160)]), 1, 8)
    return y / np.abs(y).max()


# supersonic crack ------------------------------------------------------------------------------------------------
def crack(i):
    """bullet shock wave: the part of the mid / far takes that arrives before the muzzle blast"""
    src = [('D_24', 0), ('D_23', 1), ('B_16', 0), ('M_24', 1), ('D_26', 0), ('B_15', 1)]
    k, si = src[i % len(src)]
    x = shot(k, si, .4)
    p = int(np.argmax(np.abs(x) > .5 * np.abs(x).max()))
    o = onset(x, -26)
    c = fade(x[max(0, o - 20):max(o + int(.006 * SR), min(p - 60, o + int(.02 * SR)))], .0002, .004)
    c = c / np.abs(c).max()
    c = sat(c * 2.5, 1.5)
    r = rng(70 + i)
    tail = conv(hp(c, 700, 1), dense_ir(80 + i, .3, .12 * r.uniform(.8, 1.3), (500, 9000), .8))
    y = mix([(nwave(r.uniform(.00022, .00034)), .0002, 0), (c, .0003, -4), (tail / np.abs(tail).max(), .001, -13)], .3)
    y = match(hp(y, 250, 2), (-60, -36, -23, -15, -10, -7, -5.5, -6, -8), .05, 9, 3, .7)
    return fade(norm(sat(y / np.abs(y).max() * 1.6, 1.4), -1), .0002, .12)


# environment tails (own gun) --------------------------------------------------------------------------------------
# Out of doors: a wash that dies away along one straight line (dB over time), highs first, and three to five banks standing out of it, each softer and duller
# than the one before. Nothing rises again behind the last one. How far a gun carries is the slope of that line. Texture: recorded echoes of the firing ranges.
TCLS = {'pistol': 'L', 'smg': 'N', 'pdw': 'N', 'rifle': 'M', 'lmg': 'M', 'battle': 'M', 'dmr': 'H', 'sniper': 'H', 'shotgun': 'S', 'autoshot': 'S', 'magnum': 'S'}
COURSE = {   # wash: dB at 50 ms (0 = the first 30 ms of the shot), dB per second; banks: (s, dB over the wash at that moment, low-pass Hz): higher than 6 dB they are heard as a second bang
    'L': (-22, 33, [(.150, 4.5, 3000), (.355, 5, 1800), (.64, 4, 1100)]),
    'N': (-21.5, 28.5, [(.145, 4.5, 3000), (.325, 5, 1900), (.60, 5, 1200), (.93, 4, 800)]),
    'M': (-21, 22, [(.160, 4.5, 2800), (.385, 5, 1750), (.72, 5, 1100), (1.17, 4.5, 740)]),
    'S': (-20, 17.5, [(.175, 4.5, 2400), (.43, 5, 1450), (.81, 5, 950), (1.33, 4.5, 650)]),
    'H': (-21, 12.6, [(.170, 4.5, 2800), (.44, 5, 1700), (.88, 4.5, 1050), (1.48, 4, 720), (2.2, 3.5, 540)]),
}


def tf(x, gain, n=1024):
    """a gain over time and frequency, gain(f, t) in dB, without steps anywhere"""
    out = []
    for c in (stereo(x).T if x.ndim > 1 else [x]):
        f, t, Z = signal.stft(np.concatenate([np.zeros(n), c, np.zeros(n)]), SR, nperseg=n, noverlap=n * 3 // 4, boundary=None, padded=False)
        _, y = signal.istft(Z * amp(gain(f[:, None], np.maximum(0, t[None] - n / SR))), SR, nperseg=n, noverlap=n * 3 // 4, boundary=False)
        y = y[n:n + len(c)]
        out.append(np.pad(y, (0, max(0, len(c) - len(y)))))
    return np.stack(out, 1) if x.ndim > 1 else out[0]


def wash(L, slope, seed, dark=1.0):
    """slopes far and near all at once: hundreds of short stretches of recorded echo, turned round and re-pitched, no two the same"""
    r = rng(seed)
    n = int(L * SR)
    x = np.zeros((n + SR, 2))
    src = [echo(*BANKS[j], .06, .45) for j in r.permutation(len(BANKS))[:6]]
    h = int(.055 * SR)
    for o in range(0, n, h):
        c = rate(src[r.integers(len(src))], r.uniform(.72, 1.05))
        m = int(r.uniform(.20, .30) * SR)
        a = r.integers(0, max(1, len(c) - m))
        c = c[a:a + m][::(-1 if r.random() < .5 else 1)]
        c = c[:, ::(-1 if r.random() < .5 else 1)] * np.sin(np.linspace(0, np.pi, len(c)))[:, None] * r.choice([-1, 1])
        x[o:o + len(c)] += c / np.sqrt((c ** 2).mean() + EPS)
    x = match(x[int(.15 * SR):int(.15 * SR) + n], (-26, -13, -8, -6.5, -6.5, -8, -11, -16, -24), L)
    x = np.pad(x, ((0, max(0, n - len(x))), (0, 0)))
    x = tf(x, lambda f, t: -slope * t * (1 + .62 * np.maximum(0, np.log2(np.maximum(f, 40) / (420 * dark)))))
    return lock(x, [(0, 0), (L + 1, -slope * (L + 1))], 70, 20, 20, .06, (.02, .20))


def open_air(cls, i, k=1.0, dark=1.0, seed=0):
    """answer of open ground to one shot, k: size of the place; 0 dB = the first 30 ms of the shot"""
    w0, slope, banks = COURSE[cls]
    slope = slope / k ** .8
    r = rng(seed + i * 7 + ord(cls))
    L = (74 + w0) / slope + .15
    n = int(L * SR)
    x = wash(L, slope, seed + 90 + i + ord(cls), dark)
    t = np.arange(n) / SR
    x = x / np.sqrt((x[:int(.03 * SR)] ** 2).mean()) * amp(w0 + slope * .05) * np.clip(t / .035, 0, 1)[:, None] ** 1.5
    side = r.choice([-1, 1])
    for j, (at, g, fc) in enumerate(banks):
        at = at * k * r.uniform(.88, 1.12)
        g = w0 - slope * (at - .05) + g + r.uniform(-.8, .8) - (0 if k == 1 else .8 * j)
        c = echo(*BANKS[(3 * j + 5 * i + ord(cls)) % len(BANKS)], r.uniform(.05, .12), .5)
        c = rate(c, r.uniform(.84, 1.0) * (1 if cls in 'LN' else .92))
        tp = np.arange(len(c)) / SR
        att, tau = .008 + .030 * at + (.02 if at > .5 else 0), .050 + .050 * at + (.03 if at > .5 else 0)
        two = r.uniform(.035, .06) + .03 * at
        env = (1 - np.exp(-tp / att)) * np.exp(-tp / tau) + .5 * (tp > two) * (1 - np.exp(-np.maximum(0, tp - two) / att)) * np.exp(-np.maximum(0, tp - two) / tau)
        c = lp(hp(c, 80, 1), fc * dark, 2) * (env * np.clip((tp[-1] - tp) / .15, 0, 1))[:, None]
        side = -side
        c = c * (1 + np.array([[-.6, .6]]) * side * r.uniform(.4, 1) * (1 - .25 * j))
        o, m = int(at * SR), min(len(c), n - int(at * SR))
        if m > 0:
            x[o:o + m] += c[:m] / np.sqrt(uniform_filter1d((c ** 2).mean(1), int(.03 * SR)).max()) * amp(g)
    return x


def tail(space, cls, i):
    ir = _irs()
    r = rng(40 + i + sum(map(ord, space + cls)))
    if space in ('field', 'snow'):
        x = open_air(cls, i, *((1, 1) if space == 'field' else (.62, .6)), seed=40 + (space == 'snow') * 50)
        bal = {'L': (-32, -20, -12, -7, -5.8, -6.5, -9.5, -14, -20), 'N': (-30, -18, -11, -7, -5.8, -6.5, -9.5, -14, -20), 'M': (-25, -13, -8.5, -7, -6.5, -7.5, -10.5, -15, -21), 'S': (-22, -9, -6.5, -6.5, -7.5, -9.5, -13, -17, -24),
               'H': (-17, -8, -7.2, -7.2, -7.2, -9, -12, -16.5, -23)}[cls]
        x = match(x, np.array(bal) + r.normal(0, .4, 9), .6, maxg=9)
        t = np.arange(len(x)) / SR
        x = centre(x) * amp(-10 * np.clip((t - t[-1] + .5) / .5, 0, 1) ** 2)[:, None]
        return norm(fade(x, .004, .12), -3)
    kind, ci = {'L': [('pistol', 0), ('smg', 1)], 'N': [('smg', 0), ('smg', 2)], 'M': [('rifle', 0), ('rifle', 2)], 'S': [('shotgun', 0), ('shotgun', 2)], 'H': [('sniper', 0), ('sniper', 2)] if space == 'urban' else [('sniper', 0), ('shotgun', 1)]}[cls][i]
    dry = close(kind, ci)
    L = {'room': .9, 'corridor': 1.7, 'hall': 2.9, 'tunnel': 3.3, 'vault': 4.0, 'gallery': 3.2, 'metal': 1.3, 'urban': {'L': 1.2, 'N': 1.35, 'M': 1.7, 'S': 1.9, 'H': 2.5}.get(cls, 1.6)}[space]
    x = conv(sat(dry * 1.3, 1.5), ir[space])[:int(L * SR)]
    x = np.pad(x, ((0, max(0, int(L * SR) - len(x))), (0, 0)))
    x = x / np.sqrt((x[:int(.15 * SR)] ** 2).mean())
    bal = {'L': (-24, -13, -9, -7, -6, -7, -9.5, -13, -18), 'N': (-23, -12.5, -8.5, -7, -6, -7, -9.5, -13, -18), 'M': (-19, -9.5, -7.5, -7, -6.8, -8, -10.5, -14, -19.5), 'S': (-18, -7.5, -5, -6.5, -8, -10, -12.5, -16, -22), 'H': (-13, -7, -6.5, -7, -7.5, -9, -11.5, -15, -20.5)}[cls]
    bal = np.array(bal, float) + r.normal(0, .4, 9)
    if space == 'room':
        bal[2:5] += [4, 4.5, 3]          # a small room presses at 100-500 Hz
    if space in ('hall', 'corridor', 'vault', 'urban', 'metal'):
        bal[2:5] += [1.5, 2.5, 2]
    if space == 'gallery':
        bal[2:5] += [2, 3.5, 2]
    if space == 'tunnel':
        bal[2:5] += [2, 2.5, 1]          # a tube sings at 150-400 Hz
    if space == 'urban':                  # between two rows of houses the wash dies away along one line as well
        s0 = {'L': 40, 'N': 36, 'M': 28, 'S': 25, 'H': 19}[cls]
        t = np.arange(len(x)) / SR
        w = wash(L, s0, 500 + i + ord(cls), 1.6)[:len(x)]
        ref = np.sqrt((x[int(.10 * SR):int(.16 * SR)] ** 2).mean())
        x = x * np.exp(-np.maximum(0, t - .13) / .06)[:, None]
        x[:len(w)] += w / np.sqrt((w[int(.13 * SR):int(.2 * SR)] ** 2).mean()) * ref * np.clip((t[:len(w)] - .03) / .10, 0, 1)[:, None]
    x = match(x, bal, .6)
    if space in EARLY:                       # single walls answering, by the shot's first 25 ms only, so that they stay apart
        e = conv(fade(hp(dry, 160, 1)[:int(.025 * SR)], 0, .018), early(space, 7 * i + ord(cls)))
        m = min(len(e), len(x))
        x[:m] += e[:m] / np.sqrt((e[:int(.15 * SR)] ** 2).mean()) * np.sqrt((x[:int(.15 * SR)] ** 2).mean()) * amp(EARLY[space][0])
    x = centre(eq(x, *COLOUR.get(space, ())))                                   # (the pair of microphones did not stand in the middle)
    x = trim_tail(x, -72, .02)
    t = np.arange(len(x)) / SR
    return norm(fade(x * amp(-12 * np.clip((t - t[-1] + .35) / .35, 0, 1) ** 2)[:, None], .002, .12), -3)


# space: level of the single reflections against the reverb, their times (s, dB, blur ms, low-pass Hz, side) — never at even distances
EARLY = {
    'room': (3, [(.0035, -1, .5, 7000, -.7), (.0062, -2, .6, 6500, .6), (.0091, -1.5, .8, 6000, .2), (.0127, -3, 1, 5200, -.5), (.0149, -4, 1, 4800, .8), (.0171, -4, 1.2, 4600, -.8), (.0204, -5, 1.4, 4200, .4), (.0236, -6.5, 1.6, 3900, -.3), (.0279, -7.5, 2, 3500, .7), (.0322, -9, 2.4, 3200, -.6)]),
    'hall': (7, [(.0125, -4, 1.2, 6000, .1), (.041, 0, 1.6, 7000, -.6), (.0585, -3, 2, 6200, .8), (.079, -1.5, 2.4, 5400, -.3), (.0975, -4.5, 3, 4800, .5), (.121, -3.5, 3.5, 4200, -.8), (.166, -8, 6, 3200, .3), (.235, -11, 9, 2400, -.2)]),
    'urban': (9, [(.0155, 0, 1.2, 8000, -.9), (.0275, 0, 1.4, 7200, .9), (.0435, -3.5, 1.8, 6000, -.85), (.0555, -3, 2, 5600, .85), (.0735, -6.5, 2.5, 5000, -.9), (.0865, -7, 3, 4400, .8), (.107, -10.5, 4, 3600, -.7), (.121, -12, 4.5, 3200, .7), (.17, -16, 10, 2700, -.2), (.29, -21, 24, 2100, .6), (.47, -26, 34, 1500, -.3)]),
    'corridor': (4, [(.0065, -2, .7, 7000, .8), (.009, -2, .8, 7000, -.6), (.018, -3, 1, 6500, .6), (.075, -7, 3, 3800, -.2), (.15, -11, 5, 2800, .2)]),
    'vault': (6, [(.0095, -5, 1.2, 6500, 0), (.017, -4, 1.4, 7000, -.8), (.0305, -6, 1.8, 6400, .7), (.0555, 0, 2.4, 6000, .05), (.0735, -5, 2.6, 5200, -.5), (.0985, -4, 3.2, 4700, .9), (.131, -7, 4, 4100, -.9), (.178, -6, 5, 3600, .5), (.243, -10, 8, 2900, -.3), (.352, -8.5, 13, 2300, .6), (.425, -12, 18, 1900, -.6), (.71, -18, 30, 1300, .2)]),
    'gallery': (5, 'pipe'),
    'metal': (4, [(.0041, 0, .5, 9000, -.8), (.0078, -1.5, .6, 8500, .8), (.0126, -3, .8, 8000, -.7), (.0161, -4.5, 1, 7000, .7), (.0213, -6, 1.2, 6500, -.6), (.031, -9, 2, 5000, .3)]),
    'tunnel': (-1.5, 'flutter'),       # vault wall to vault wall, over and over, but no two crossings are the same length
}
COLOUR = {   # what the room itself favours
    'tunnel': [('peak', 200, 2.5, 1.2), ('peak', 350, 1.5, 1.6), ('peak', 620, -2, 1.8), ('high', 3200, -3)],
    'vault': [('peak', 240, 2, .8), ('peak', 3600, 2, .8), ('low', 70, -2)], 'gallery': [('peak', 149, 3, 2.6), ('peak', 298, 2.5, 3), ('peak', 447, 2, 3), ('peak', 900, 1.5, 1), ('low', 90, -4)],
    'hall': [('low', 170, -3), ('high', 5000, 1.5)], 'corridor': [('peak', 880, 3, 1.4), ('low', 160, -2)], 'metal': [('peak', 1500, 3, 1.2), ('low', 200, -3)],
}


def early(space, seed):
    r = rng(seed)
    E = EARLY[space][1]
    if E == 'flutter':                # three or four crossings are heard, each 3-4.5 dB softer, blunter and duller, none the same length; by 0.3 s they have run into each other and the tube itself goes on
        at = np.cumsum(.054 * r.uniform(.70, 1.32, 7))
        lv = np.cumsum(np.concatenate([[0], r.uniform(3, 4.5, 6)]))
        E = [(a, -g, 1.4 + 60 * a, 5200 / (1 + a * 18) ** 1.15, (-1) ** j * r.uniform(.4, .9)) for j, (a, g) in enumerate(zip(at, lv))]
    if E == 'pipe':                 # arms out, both walls touched: they answer 130 times a second, one hears the width of it buzz; then the depth, late and dull
        at = np.cumsum(.0076 * r.uniform(.86, 1.16, 15))
        E = [(a, -1.1 * j - 1.5 * (j % 2), .6 + 14 * a, 7600 / (1 + 16 * a), (-1) ** j * r.uniform(.5, .9)) for j, a in enumerate(at)] + [(.128, -12, 14, 2100, .3), (.215, -14, 20, 1700, -.3), (.343, -19, 30, 1400, .2)]
    n = int((E[-1][0] + .1) * SR)
    y = np.zeros((n, 2))
    for t, g, blur, fc, side in E:
        m = int(blur / 1000 * 5 * SR)
        w = np.arange(m) / SR
        c = lp(r.standard_normal(m) * np.exp(-w / (blur / 1000)), fc, 1)
        c = c / np.sqrt((c ** 2).sum()) * amp(g + r.uniform(-1, 1))
        o = int((t + r.normal(0, .0006)) * SR)
        a = (side + 1) * np.pi / 4
        k = min(m, n - o)
        y[o:o + k] += c[:k, None] * np.array([[np.cos(a), np.sin(a)]]) * 1.414
    return y


@lru_cache(1)
def _irs():
    return build_spaces()


SPACES = ['field', 'snow', 'urban', 'room', 'corridor', 'hall', 'tunnel', 'metal', 'vault', 'gallery']


def jobs(kinds=None, what='cmfs'):
    for k in kinds or G:
        for w in what:
            for i in range(len(G[k]['near']) if w == 'c' else 4):
                yield f'gun/{k}_{w}{i}', {'c': lambda k=k, i=i: close(k, i), 'm': lambda k=k, i=i: dist(k, 0, i), 'f': lambda k=k, i=i: dist(k, 1, i), 's': lambda k=k, i=i: suppressed(k, i)}[w]


def shared(what=None):
    for i in range(6):
        yield f'gun/crack_{i}', lambda i=i: crack(i)
    for w in 'abc':
        for i in range(4):
            yield f'gun/ret_{w}_{i}', lambda w=w, i=i: ret(w, i)
    for c in 'pr':
        for i in range(4):
            yield f'gun/quiet_{c}_{i}', lambda c=c, i=i: quiet(c, i)
    for sp in SPACES:
        for c in ('LNMSH' if sp in ('field', 'snow', 'urban') else 'LMH'):
            for i in range(2 if sp in ('field', 'snow', 'urban', 'room', 'metal') else 1):        # a hall answers the same way every time
                yield f'tail/{sp}_{c}{i}', lambda sp=sp, c=c, i=i: tail(sp, c, i)


if __name__ == '__main__':        # guns.py [kind …] [shared] [=text: only the takes whose name contains it]
    a = [x for x in sys.argv[1:] if x[0] != '=']
    only = [x[1:] for x in sys.argv[1:] if x[0] == '=']
    todo = list(jobs([x for x in a if x in G] or None)) if not a or any(x in G for x in a) else []
    if not a or 'shared' in a:
        todo += list(shared())
    todo = [t for t in todo if not only or any(o in t[0] for o in only)]
    for name, fn in todo:
        try:
            save(f'{OUT}/{name}.wav', fn())
        except FileNotFoundError as e:
            print('missing source', name, e)
    print(len(todo), 'done')
