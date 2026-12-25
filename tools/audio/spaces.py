"""Acoustic spaces of the game: stereo impulse responses (used for the runtime reverb and for the gun tails)."""
from dsp import *

# wall materials: energy absorption at 125 … 8k Hz
MAT = {
    'concrete': [.02, .02, .03, .04, .05, .07, .10], 'plaster': [.12, .10, .08, .07, .09, .12, .18], 'metal': [.06, .05, .04, .04, .05, .06, .09],
    'brick': [.03, .03, .04, .05, .07, .09, .12], 'clutter': [.18, .22, .28, .32, .36, .40, .48], 'ground': [.12, .22, .35, .45, .5, .55, .65],
    'snow': [.45, .7, .85, .92, .95, .95, .97], 'sky': [1, 1, 1, 1, 1, 1, 1], 'steelroof': [.18, .14, .10, .08, .08, .09, .12],
}


def box(size, src, mic, walls, t60, length, late=0.0, seed=1, order=5, orders=None, mixt=None, up=2):
    """image sources with one material per wall (x0 x1 floor ceiling z0 z1) + diffuse tail"""
    r = rng(seed)
    n = int(length * SR)
    size, src, mic = (np.asarray(v, float) for v in (size, src, mic))
    R = [np.sqrt(1 - np.minimum(.999999, np.asarray(MAT[w], float))) for w in walls]
    ox, oy, oz = orders or (order, order, order)
    early = np.zeros((7, n, 2))
    air = np.array([0, .0001, .0003, .0006, .0012, .003, .009])
    def wh(i):
        p = i % 2
        k = (i + p) // 2
        return abs(k - p), abs(k)
    for i in range(-ox, ox + 1):
        for j in range(-oy, oy + 1):
            for k in range(-oz, oz + 1):
                if i == j == k == 0:
                    continue
                g = np.ones(7)
                for a, q in enumerate((i, j, k)):
                    h0, h1 = wh(q)
                    g = g * R[2 * a] ** h0 * R[2 * a + 1] ** h1
                if g.max() < 1e-3:
                    continue
                q = np.array([i, j, k])
                p = q * size + np.where(q % 2 == 0, src, size - src)
                nr = np.abs(q).sum()
                p = p + r.normal(0, .02 + .06 * nr, 3)
                for c, sx in ((0, -1), (1, 1)):
                    d = np.linalg.norm(p - mic - np.array([sx * .09, 0, 0]))
                    a = int(d / 343 * SR)
                    if a >= n - 1:
                        continue
                    lr = 1 + .45 * sx * (p[0] - mic[0]) / max(d, .1)
                    early[:, a, c] += g * lr / max(d, .7) * np.exp(-d * air) * (1 if r.random() < .5 else -1 if nr > 3 else 1)
    out = np.zeros((n, 2))
    t = np.arange(n) / SR
    V = np.prod(size)
    mt = mixt or min(.10, .0025 * np.sqrt(V) + .004)
    for c in range(2):
        for b, f in enumerate(BANDS):
            e = early[b, :, c]
            out[:, c] += lp(e, f * 1.414, 2) if b == 0 else hp(e, f / 1.414, 2) if b == 6 else bp(e, f / 1.414, f * 1.414, 1)
        out[:, c] += fading(n, t60, r) * np.clip(t / mt, 0, 1) ** up * amp(late) * .02
    return fade(out, 0, .2 * length)


def fading(n, t60, r):
    """noise that dies away at every frequency in its own time (t60 at 125 … 8k Hz, in between without steps)"""
    w = 1024
    f, t, Z = signal.stft(r.standard_normal(n + 2 * w), SR, nperseg=w, noverlap=w * 3 // 4, boundary=None, padded=False)
    T = np.exp(np.interp(np.log(np.maximum(f, 40)), np.log(BANDS), np.log(t60)))
    T = uniform_filter1d(T, 5, mode='nearest')
    _, y = signal.istft(Z * 10 ** (-3 * np.maximum(0, t[None] - w / SR) / T[:, None]), SR, nperseg=w, noverlap=w * 3 // 4, boundary=False)
    return y[w:w + n]


def scatter(events, length, seed, t60, late=0.0, lateat=.08):
    """open-air response: diffuse reflections (sec, dB, blur ms, low-pass Hz, pan) + a faint tail"""
    r = rng(seed)
    n = int(length * SR)
    out = np.zeros((n, 2))
    for t0, g, blur, fc, p in events:
        m = int(blur / 1000 * SR * 5)
        w = np.arange(m) / SR
        e = r.standard_normal((m, 2)) * (np.minimum(1, w / (blur / 4000)) * np.exp(-w / (blur / 1000)))[:, None]
        c = mono(e)[:, None] * .75 + e * .5                # mostly coherent: keeps a direction
        c = c * np.array([[np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)]]) * 1.414
        c = lp(c, fc, 1)
        c = c / np.sqrt((c ** 2).sum() + EPS) * amp(g)
        a = int(t0 * SR)
        m = min(m, n - a)
        if m > 0:
            out[a:a + m] += c[:m]
    t = np.arange(n) / SR
    for c in range(2):
        out[:, c] += fading(n, t60, r) * np.clip(t / lateat, 0, 1) ** 2 * amp(late) / np.sqrt(SR * .2)
    return fade(out, 0, .25 * length)


def build(seed=1):
    S = {}
    S['room'] = box((5.2, 2.8, 4.3), (1.9, 1.5, 1.7), (2.9, 1.6, 2.6), ['plaster', 'plaster', 'concrete', 'plaster', 'clutter', 'plaster'],
                    [.62, .56, .48, .42, .38, .33, .26], .62, 8.5, seed, 6)
    q = np.arange(len(S['room'])) / SR
    S['room'] = S['room'] * amp(4 * np.clip((q - .002) / .001, 0, 1) * np.clip((.032 - q) / .012, 0, 1))[:, None]          # walls 1-3 m away: what makes it small
    S['corridor'] = box((3.0, 2.8, 26), (1.3, 1.5, 11), (1.6, 1.6, 12.6), ['concrete'] * 6, [1.5, 1.35, 1.2, 1.05, .92, .74, .5], 1.35, 2, seed + 1, 5, (8, 6, 4))
    S['hall'] = box((42, 9.5, 26), (18, 1.5, 12), (20, 1.6, 13.5), ['steelroof', 'steelroof', 'concrete', 'steelroof', 'steelroof', 'steelroof'],
                    [2.6, 2.4, 2.15, 1.9, 1.55, 1.15, .7], 2.9, 6, seed + 2, 4, mixt=.22, up=2.2)      # roof and walls answer one after the other (40-120 ms) before it all closes up
    one = scatter([(.0425, 0, 2, 6500, -.6), (.061, -3, 2.4, 5800, .8), (.0785, -1.5, 3, 5000, -.2), (.1015, -4, 3.6, 4400, .5), (.1225, -5, 4.4, 3800, -.7), (.171, -9, 8, 2800, .3)], len(S['hall']) / SR, seed + 62, [.1] * 7, -60)
    h = S['hall'] / np.sqrt((S['hall'] ** 2).sum() / 2)
    S['hall'] = h + one / np.sqrt((one ** 2).sum() / 2) * .62
    S['tunnel'] = box((9.5, 4.8, 95), (4.2, 1.4, 40), (5.0, 1.6, 41.5), ['concrete'] * 6, [2.7, 2.9, 2.8, 2.5, 2.0, 1.4, .85], 3.0, 9, seed + 3, 4, (9, 7, 2), mixt=.05)
    # a tube: the wall opposite comes back about every 55 ms, 20-30 % sooner or later each time, 3-4.5 dB softer and blunter: after five or six crossings only the tube itself is left; the far ends after 0.27 and 0.32 s
    r = rng(seed + 60)
    T, n = S['tunnel'], len(S['tunnel'])
    fl = np.zeros((n, 2))
    at = np.cumsum(.0552 * r.uniform(.72, 1.30, 8))
    drop = np.cumsum(r.uniform(3, 4.5, 9))
    for j in range(1, 8):
        a0 = int(at[j - 1] * SR)
        k = np.array([1.25, .75] if j % 2 else [.75, 1.25]) * amp(3.5 - drop[j - 1]) * (1 if r.random() < .7 else -1)
        w = np.hanning(22 + 34 * j) * np.sqrt(22 / (22 + 34 * j)) if j < 3 else r.standard_normal(22 + 90 * j) * np.hanning(22 + 90 * j) * .25
        fl[a0:a0 + len(w)] += w[:, None] * k
    fl = bp(fl, 260, 2300, 1)
    far = scatter([(.27, -9, 30, 1700, -.5), (.32, -11, 36, 1500, .6), (.58, -13, 50, 1200, .3), (.63, -15, 54, 1100, -.4), (.86, -16, 70, 900, .2), (1.18, -21, 110, 800, -.2)], n / SR, seed + 61, [.1] * 7, -60)
    T = T / np.sqrt((T ** 2).sum() / 2)
    T = T + fl / np.sqrt((fl ** 2).sum() / 2) * .42 + far / np.sqrt((far ** 2).sum() / 2) * .22
    S['tunnel'] = eq(T, ('peak', 200, 2.5, 1.5), ('peak', 340, 1.5, 2), ('peak', 700, -2, 1.5))
    # a flooded hall under the ground: 31 × 62 m, 11 m high, a wood of columns, water for a floor. The roof answers first, then column after column, never in step, and it all takes four seconds to go
    v = box((31, 11, 62), (13.2, 1.5, 24), (15.4, 1.6, 26.1), ['concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete'], [5.6, 5.2, 4.5, 3.6, 2.6, 1.7, .8], 4.2, 7.5, seed + 9, 4, (4, 5, 3), mixt=.19, up=2)
    r = rng(seed + 63)
    at = np.cumsum(r.uniform(.013, .037, 11)) + .012
    c = scatter([(t, -1.0 - 26 * t - r.uniform(0, 5), 1.6 + 9 * t, 7200 / (1 + 9 * t), r.uniform(.35, .95) * (-1) ** j) for j, t in enumerate(at)]
                + [(.0555, 1.0, 2.2, 6200, .05), (.352, -11, 16, 2300, -.5), (.418, -12.5, 20, 2000, .6), (.71, -19, 34, 1400, .2)], len(v) / SR, seed + 64, [.1] * 7, -60)
    v = v / np.sqrt((v ** 2).sum() / 2)
    S['vault'] = eq(v + c / np.sqrt((c ** 2).sum() / 2) * .55, ('peak', 240, 1.5, .8), ('peak', 3600, 1.5, .8))
    # a gallery inside a dam: a horseshoe pipe 2.3 m wide and 2.6 m high. The two walls answer 150 times a second (one hears the width), the far end after a quarter of a second
    g = box((2.3, 2.6, 58), (1.02, 1.5, 21), (1.22, 1.6, 22.4), ['concrete'] * 6, [2.0, 2.6, 2.5, 2.3, 1.8, 1.15, .6], 3.4, 9, seed + 10, 5, (11, 9, 5), mixt=.03)
    rp = np.random.default_rng(seed + 66)
    at = np.cumsum(.0076 * rp.uniform(.86, 1.16, 14))                   # the two walls, over and over: the width of the pipe
    e = scatter([(t, 2 - 1.2 * j, .7 + 12 * t, 7000 / (1 + 14 * t), (-1) ** j * .7) for j, t in enumerate(at)] + [(.128, -9, 12, 2300, .3), (.215, -11, 18, 1900, -.3), (.343, -16, 30, 1500, .2)], len(g) / SR, seed + 65, [.1] * 7, -60)
    g = g / np.sqrt((g ** 2).sum() / 2)
    S['gallery'] = eq(g + e / np.sqrt((e ** 2).sum() / 2) * .34, ('peak', 149, 3, 3), ('peak', 298, 2.5, 3.5), ('peak', 447, 1.5, 4), ('low', 70, -3))
    m = box((2.5, 2.6, 12), (1.1, 1.4, 5), (1.4, 1.6, 6.4), ['metal'] * 6, [.9, 1.0, 1.1, 1.1, .95, .75, .5], 1.1, 3, seed + 4, 5, (9, 7, 4))
    r = rng(seed + 40)
    f = np.sort(r.uniform(140, 2600, 26))
    ring = modal(f, .30 + .45 * (300 / np.maximum(f, 260)) ** .5 * r.uniform(.6, 1.15, 26), r.uniform(.35, .8, 26), 1.1, seed + 41)
    m = m + .02 * np.stack([ring, np.roll(ring, 31) * .9], 1) * np.sqrt((m ** 2).sum() / 2)
    S['metal'] = m
    # street canyon 9 m wide: facades left / right, ground, open sky; far crossings add late slaps
    u = box((9.0, 14.0, 60), (3.9, 1.5, 26), (5.0, 1.65, 28), ['brick', 'brick', 'concrete', 'sky', 'clutter', 'brick'], [1.5, 1.45, 1.3, 1.2, 1.0, .75, .5], 1.7, -4, seed + 5, 5, (12, 1, 3), mixt=.06)
    u2 = scatter([(.0165, 0, 1.4, 7500, -.9), (.028, 0, 1.6, 7000, .9), (.0445, -3.5, 2, 6000, -.85), (.0565, -3, 2.4, 5400, .85), (.0745, -6.5, 3, 4600, -.9), (.0875, -7, 4, 4200, .8), (.108, -11, 5, 3600, -.6), (.17, -17, 16, 2800, .2), (.29, -23, 34, 2000, .65), (.50, -27, 50, 1500, -.35), (.68, -29, 90, 1000, .2), (.80, -31, 110, 900, -.2)], 1.7, seed + 6, [1.5, 1.45, 1.3, 1.2, 1.0, .75, .5], -24)
    S['urban'] = u / np.sqrt((u ** 2).sum() / 2) + u2 * 1.0
    S['field'] = scatter([(.012, -14, 4, 6000, .2), (.128, -8, 18, 3200, -.55), (.17, -9, 24, 2700, .6), (.33, -15, 60, 1700, -.35), (.61, -19, 110, 1100, .45), (.93, -24, 160, 800, -.15), (1.2, -29, 220, 600, .2)],
                         2.4, seed + 7, [2.4, 2.2, 1.9, 1.5, 1.1, .8, .45], -16, .3)
    S['snow'] = scatter([(.024, -16, 5, 3000, -.2), (.14, -10, 22, 1500, .6), (.33, -14, 40, 900, -.4), (.62, -20, 70, 600, .3)], 1.5, seed + 8, [1.7, 1.4, 1.0, .7, .5, .35, .2], -14, .12)
    for k, x in S.items():
        x = centre(hp(x, 45, 1))
        S[k] = x / np.sqrt((x ** 2).sum() / 2)          # unit energy per channel: levels are set in the engine
    return S


if __name__ == '__main__':
    import sys
    for k, x in build().items():
        e = env_ms(mono(x), 15)
        t = np.nonzero(e > e.max() * amp(-60))[0][-1] / SR
        c80 = 10 * np.log10((mono(x)[:int(.08 * SR)] ** 2).sum() / (mono(x)[int(.08 * SR):] ** 2).sum())
        xc = np.corrcoef(x[:, 0], x[:, 1])[0, 1]
        print(f'{k:9s} len {len(x) / SR:.2f} -60dB@{t:.2f}s C80 {c80:5.1f} dB  LR corr {xc:.2f}  LR lvl {db(np.sqrt((x[:,0]**2).sum()/(x[:,1]**2).sum())):+.1f}  bal', np.round(balance(x, 3)).astype(int))
        if len(sys.argv) > 1:
            save(sys.argv[1] + '/ir_' + k + '.wav', x * .5 / np.abs(x).max())
