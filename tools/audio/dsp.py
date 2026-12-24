"""GREYZONE sound pipeline — DSP helpers (numpy / scipy only, 48 kHz float).

Signals are 1-D (mono) or (n, 2) stereo float64 arrays. Times in seconds unless a name says ms.
"""
import os
import warnings
import numpy as np
import soundfile as sf
from math import gcd
from scipy import signal
from scipy.ndimage import minimum_filter1d, maximum_filter1d, uniform_filter1d

warnings.filterwarnings('ignore', message='NOLA condition')     # denoise() pads both ends, the edges are cut off again
SR = 48000
EPS = 1e-12


# ---------------------------------------------------------------- basics
def db(x):
    return 20 * np.log10(np.maximum(np.abs(x), 1e-9))


def amp(d):
    return 10 ** (d / 20)


def load(path, mono=True, sr=SR, start=0.0, dur=None):
    info = sf.info(path)
    a = int(start * info.samplerate)
    n = -1 if dur is None else int(dur * info.samplerate)
    x, r = sf.read(path, start=a, frames=n, always_2d=True, dtype='float64')
    if r != sr:
        g = gcd(int(sr), int(r))
        x = signal.resample_poly(x, sr // g, r // g, axis=0)
    if mono:
        return x.mean(1)
    return x if x.shape[1] == 2 else np.repeat(x[:, :1], 2, 1)


def mono(x):
    return x.mean(1) if x.ndim > 1 else x


def stereo(x):
    return x if x.ndim > 1 else np.stack([x, x], 1)


def silence(sec, ch=1):
    n = int(sec * SR)
    return np.zeros(n) if ch == 1 else np.zeros((n, ch))


def fade(x, fin=0.001, fout=0.01, curve=1.0):
    y = np.array(x, dtype=np.float64)
    a, b = min(len(y), int(fin * SR)), min(len(y), int(fout * SR))
    if a > 0:
        w = np.linspace(0, 1, a, endpoint=False) ** curve
        y[:a] *= w if y.ndim == 1 else w[:, None]
    if b > 0:
        w = (np.cos(np.linspace(0, np.pi, b)) * 0.5 + 0.5) ** curve
        y[-b:] *= w if y.ndim == 1 else w[:, None]
    return y


def cut(x, t0, dur, fin=0.001, fout=0.02):
    a = int(round(t0 * SR))
    n = int(round(dur * SR))
    if a < 0:
        pad = np.zeros((-a,) + x.shape[1:])
        x = np.concatenate([pad, x])
        a = 0
    y = x[a:a + n]
    return fade(y, fin, fout)


def mix(parts, dur=None, ch=None):
    """parts: [(signal, start_sec, gain_db)] → sum"""
    if ch is None:
        ch = 2 if any(p[0].ndim > 1 for p in parts) else 1
    n = max(int(p[1] * SR) + len(p[0]) for p in parts) if dur is None else int(dur * SR)
    out = np.zeros(n) if ch == 1 else np.zeros((n, 2))
    for x, t, g in parts:
        x = mono(x) if ch == 1 else stereo(x)
        a = int(round(t * SR))
        if a < 0:
            x = x[-a:]
            a = 0
        m = min(len(x), n - a)
        if m > 0:
            out[a:a + m] += x[:m] * amp(g)
    return out


def pan(x, p, width=1.0):
    """constant-power pan of a mono signal, p −1 … 1"""
    a = (p + 1) * np.pi / 4
    m = mono(x)
    return np.stack([m * np.cos(a), m * np.sin(a)], 1) * np.sqrt(2)


def rate(x, r):
    """varispeed: r > 1 = faster and higher"""
    if abs(r - 1) < 1e-6:
        return np.array(x)
    n = max(2, int(len(x) / r))
    if r > 1:   # anti-alias
        x = lp(x, min(0.45 * SR, 0.47 * SR / r), 4)
    t = np.arange(n) * r
    i = np.minimum(t.astype(int), len(x) - 2)
    f = t - i
    # 4-point cubic (Catmull-Rom)
    xp = np.concatenate([x[:1], x, x[-1:], x[-1:]])
    a, b, c, d = xp[i], xp[i + 1], xp[i + 2], xp[i + 3]
    if x.ndim > 1:
        f = f[:, None]
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))


def stretch(x, k, n=1024):
    """phase-vocoder time stretch without pitch change: k > 1 = longer"""
    x = mono(x)
    h = n // 4
    w = signal.windows.hann(n, False)
    pad = np.concatenate([np.zeros(n), x, np.zeros(n)])
    ta = np.arange(0, len(pad) - n - h, h / k)
    ph = None
    out = np.zeros(int(len(ta) * h + n))
    nrm = np.zeros_like(out)
    om = 2 * np.pi * h * np.arange(n // 2 + 1) / n
    for i, t in enumerate(ta):
        a = int(t)
        A = np.fft.rfft(pad[a:a + n] * w)
        B = np.fft.rfft(pad[a + h:a + h + n] * w)
        if ph is None:
            ph = np.angle(A)
        y = np.fft.irfft(np.abs(A) * np.exp(1j * ph)) * w
        out[i * h:i * h + n] += y
        nrm[i * h:i * h + n] += w * w
        d = np.angle(B) - np.angle(A) - om
        ph = ph + om + d - 2 * np.pi * np.round(d / (2 * np.pi))
    y = out / np.maximum(nrm, 0.1)
    s = int(n * k)
    return y[s:s + int(len(x) * k)]


# ---------------------------------------------------------------- filters
def _sos(x, sos, zero=False):
    return (signal.sosfiltfilt if zero else signal.sosfilt)(sos, x, axis=0)


def hp(x, f, order=2, zero=False):
    return _sos(x, signal.butter(order, f, 'hp', fs=SR, output='sos'), zero)


def lp(x, f, order=2, zero=False):
    if f >= SR * 0.49:
        return np.array(x)
    return _sos(x, signal.butter(order, f, 'lp', fs=SR, output='sos'), zero)


def bp(x, a, b, order=2, zero=False):
    return _sos(x, signal.butter(order, [a, min(b, SR * 0.49)], 'bp', fs=SR, output='sos'), zero)


def _rbj(kind, f, q, g):
    A = 10 ** (g / 40)
    w = 2 * np.pi * min(f, SR * 0.49) / SR
    c, s = np.cos(w), np.sin(w)
    al = s / (2 * q)
    if kind == 'peak':
        b = [1 + al * A, -2 * c, 1 - al * A]
        a = [1 + al / A, -2 * c, 1 - al / A]
    elif kind == 'low':
        r = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) - (A - 1) * c + r), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - r)]
        a = [(A + 1) + (A - 1) * c + r, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - r]
    else:
        r = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)]
        a = [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r]
    b, a = np.array(b) / a[0], np.array(a) / a[0]
    return np.concatenate([b, a])[None, :]


def eq(x, *bands):
    """bands: ('peak'|'low'|'high', freq, gain_db, q)"""
    for k, f, g, *q in bands:
        x = signal.sosfilt(_rbj(k, f, q[0] if q else 0.707, g), x, axis=0)
    return x


# ---------------------------------------------------------------- dynamics
HOP = 12   # control rate: 0.25 ms


def follow(x, att_ms, rel_ms, det='peak'):
    """envelope follower at control rate (attack / release), returned at audio rate"""
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1)
    n = int(np.ceil(len(m) / HOP))
    m = np.pad(m, (0, n * HOP - len(m)))
    c = m.reshape(n, HOP)
    c = c.max(1) if det == 'peak' else np.sqrt((c ** 2).mean(1))
    ka = np.exp(-HOP / SR / max(att_ms, 0.01) * 1000)
    kr = np.exp(-HOP / SR / max(rel_ms, 0.01) * 1000)
    e = np.empty(n)
    v = 0.0
    for i in range(n):
        k = ka if c[i] > v else kr
        v = k * v + (1 - k) * c[i]
        e[i] = v
    return np.interp(np.arange(len(x)), (np.arange(n) + 0.5) * HOP, e)


def comp(x, thr, ratio, att=1.0, rel=80.0, knee=6.0, makeup=0.0, det='rms'):
    e = db(follow(x, att, rel, det) + 1e-9)
    o = e - thr
    g = np.where(o <= -knee / 2, 0, np.where(o >= knee / 2, o, (o + knee / 2) ** 2 / (2 * knee)))
    g = amp(-g * (1 - 1 / ratio) + makeup)
    return x * (g if x.ndim == 1 else g[:, None])


def lift(x, floor_db, amount, att=0.5, rel=60.0):
    """upward compression: raises the parts between floor_db and the peak by up to `amount` dB (body / tail density)"""
    e = db(follow(x, att, rel, 'rms') + 1e-9)
    p = e.max()
    k = np.clip((p - e) / max(1e-6, -floor_db), 0, 1)
    fall = np.clip((e - p - floor_db * 1.6) / (-floor_db * 0.6), 0, 1)   # below the floor the boost fades out again (noise)
    g = amp(amount * k * fall)
    return x * (g if x.ndim == 1 else g[:, None])


def transient(x, attack_db=0.0, sustain_db=0.0, fast=0.4, slow=18.0):
    """transient shaper: difference of a fast and a slow envelope"""
    f = follow(x, fast, 30, 'peak')
    s = follow(x, slow, 60, 'peak')
    d = np.clip(db(f + 1e-9) - db(s + 1e-9), -12, 24)
    k = np.clip(d / 12, 0, 1)
    g = amp(attack_db * k + sustain_db * (1 - k))
    return x * (g if x.ndim == 1 else g[:, None])


def sat(x, drive=1.0, bias=0.0):
    """soft clip, normalised so that ±1 stays ±1 (drive 1 = gentle, 4 = heavy)"""
    y = np.tanh(drive * x + bias) - np.tanh(bias)
    return y / np.tanh(drive)


def limit(x, ceil_db=-1.0, look_ms=1.5, rel_ms=40.0):
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1)
    c = amp(ceil_db)
    n = max(1, int(look_ms * SR / 1000))
    g = np.minimum(1.0, c / np.maximum(m, 1e-9))
    g = minimum_filter1d(g, 2 * n + 1)
    # release smoothing at control rate, then a short smoother (inside the look-ahead)
    q = g[::HOP].copy()
    kr = np.exp(-HOP / SR / rel_ms * 1000)
    for i in range(1, len(q)):
        if q[i] > q[i - 1]:
            q[i] = min(q[i], 1 - (1 - q[i - 1]) * kr)
    s = np.interp(np.arange(len(m)), np.arange(len(q)) * HOP, q)
    s = np.minimum(uniform_filter1d(np.minimum(s, g), n), 1.0)
    y = x * (s if x.ndim == 1 else s[:, None])
    return np.clip(y, -c, c)


def norm(x, peak_db=-1.0):
    p = np.abs(x).max()
    return x * (amp(peak_db) / p) if p > 1e-9 else x


# ---------------------------------------------------------------- loudness
def _kweight(x):
    x = signal.sosfilt(_rbj('high', 1681.97, 0.7072, 4.0), x, axis=0)
    return signal.sosfilt(signal.butter(2, 38.1, 'hp', fs=SR, output='sos'), x, axis=0)


def loud(x, win=0.1):
    """loudest K-weighted window (LUFS-like, `win` seconds): how loud a one-shot feels"""
    y = _kweight(np.concatenate([np.array(x), np.zeros((int(win * SR),) + x.shape[1:])]))
    p = y ** 2 if y.ndim == 1 else (y ** 2).sum(1)
    e = uniform_filter1d(p, max(1, int(win * SR)))
    return -0.691 + 10 * np.log10(e.max() + 1e-14)


def set_loud(x, target, win=0.1, ceil_db=-1.0, soft=True):
    """gain to the target loudness; peaks above the ceiling go through the limiter"""
    y = x * amp(target - loud(x, win))
    if np.abs(y).max() > amp(ceil_db):
        y = limit(y, ceil_db) if soft else norm(y, ceil_db)
    return y


# ---------------------------------------------------------------- analysis
def env_ms(x, ms=1.0):
    return np.sqrt(np.maximum(uniform_filter1d(mono(x) ** 2, max(1, int(SR * ms / 1000))), 0))


def onset(x, thr=-30):
    a = np.abs(mono(x))
    return int(np.argmax(a > a.max() * amp(thr)))


def hits(x, thr=-22, gap=0.08, ms=3.0):
    """start samples of separate events"""
    e = env_ms(x, ms)
    idx = np.nonzero(e > e.max() * amp(thr))[0]
    out, last = [], -1e9
    for k in idx:
        if k - last > gap * SR:
            out.append(int(k))
        last = k
    return out


def align(x, lead_ms=1.0, thr=-30):
    """drop the silence before the first transient (keeps lead_ms)"""
    o = max(0, onset(x, thr) - int(lead_ms * SR / 1000))
    return x[o:]


def trim_tail(x, thr=-60, fout=0.02, ref=None):
    e = env_ms(x, 8)
    p = ref or e.max()
    idx = np.nonzero(e > p * amp(thr))[0]
    n = min(len(x), (idx[-1] if len(idx) else 0) + int(0.02 * SR))
    return fade(x[:n], 0, fout)


# ---------------------------------------------------------------- noise reduction
def denoise(x, noise=None, red_db=18.0, n=2048, over=1.6, smooth=3):
    """spectral gate. noise: a stretch of background (signal) or None → the quietest 8 % of the frames"""
    if x.ndim > 1:
        return np.stack([denoise(x[:, c], None if noise is None else (noise[:, c] if noise.ndim > 1 else noise), red_db, n, over, smooth) for c in range(x.shape[1])], 1)
    h = n // 4
    pad = np.concatenate([np.zeros(n), x, np.zeros(n)])
    _, _, Z = signal.stft(pad, SR, nperseg=n, noverlap=n - h, boundary=None, padded=False)
    M = np.abs(Z)
    if noise is not None and len(noise) > n:
        _, _, N = signal.stft(noise, SR, nperseg=n, noverlap=n - h, boundary=None, padded=False)
        prof = np.sqrt((np.abs(N) ** 2).mean(1))
    else:
        e = (M ** 2).sum(0)
        k = np.argsort(e + (e < 1e-14) * 1e9)[:max(3, int(len(e) * 0.08))]
        prof = np.sqrt((M[:, k] ** 2).mean(1))
    snr = M / (prof[:, None] * over + 1e-12)
    g = np.clip((snr ** 2 - 1) / (snr ** 2 + 1e-9), 0, 1)
    g = uniform_filter1d(uniform_filter1d(g, smooth, axis=0), 3, axis=1)
    g = amp(-red_db) + (1 - amp(-red_db)) * g
    _, y = signal.istft(Z * g, SR, nperseg=n, noverlap=n - h, boundary=False)
    y = y[n:n + len(x)]
    return np.pad(y, (0, max(0, len(x) - len(y))))


# ---------------------------------------------------------------- synthesis
def rng(seed):
    return np.random.default_rng(seed)


def noise(dur, seed=0, color=0.0):
    """white (0), pink (−3 dB/oct = 1) … brown (2) noise, unit RMS"""
    n = int(dur * SR)
    X = np.fft.rfft(rng(seed).standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    X *= np.where(f > 10, np.maximum(f, 10) ** (-color / 2), 0)
    x = np.fft.irfft(X, n)
    return x / (np.sqrt((x ** 2).mean()) + EPS)


def expdec(dur, t60, att=0.0005):
    t = np.arange(int(dur * SR)) / SR
    return np.minimum(1, t / max(att, 1e-6)) * 10 ** (-3 * t / t60)


def sweep(dur, f0, f1, tau, phase=0.0):
    """sine falling from f0 to f1 with time constant tau"""
    t = np.arange(int(dur * SR)) / SR
    f = f1 + (f0 - f1) * np.exp(-t / tau)
    return np.sin(2 * np.pi * np.cumsum(f) / SR + phase)


def thump(dur=0.25, f0=120, f1=45, tau=0.03, t60=0.22, drive=1.5, att=0.001):
    return sat(sweep(dur, f0, f1, tau, 0.3) * expdec(dur, t60, att), drive)


def modal(freqs, t60s, gains, dur, seed=0, att=0.0003):
    """sum of decaying partials (metal / glass / wood resonance)"""
    r = rng(seed)
    t = np.arange(int(dur * SR)) / SR
    y = np.zeros(len(t))
    for f, d, g in zip(freqs, t60s, gains):
        if f < SR * 0.45:
            y += g * np.sin(2 * np.pi * f * t + r.uniform(0, 6.28)) * 10 ** (-3 * t / d)
    return y * np.minimum(1, t / att)


# ---------------------------------------------------------------- spaces
BANDS = [125, 250, 500, 1000, 2000, 4000, 8000]


def _bandsplit(x):
    """7 octave bands that sum back to x (complementary low-passes, zero phase)"""
    out, prev = [], np.zeros_like(x)
    for f in BANDS[:-1]:
        l = lp(x, f * 1.414, 2, True)
        out.append(l - prev)
        prev = l
    out.append(x - prev)
    return out


def room_ir(size, src, mic, absorb, t60, length, late_db=0.0, seed=1, width=0.17, order=6, mix_ms=None, dry=False):
    """stereo impulse response of a box room: image sources (early) + diffuse noise tail (late).
    size/src/mic (m, y up), absorb: per-band energy absorption of the walls (7 values), t60: per-band decay (7 values)"""
    r = rng(seed)
    n = int(length * SR)
    size, src, mic = map(np.asarray, (size, src, mic))
    refl = np.sqrt(1 - np.asarray(absorb))                      # pressure reflection per band
    early = np.zeros((7, n, 2))
    V, S = np.prod(size), 2 * (size[0] * size[1] + size[1] * size[2] + size[0] * size[2])
    for i in range(-order, order + 1):
        for j in range(-order, order + 1):
            for k in range(-order, order + 1):
                nref = abs(i) + abs(j) + abs(k)
                if nref == 0 and not dry or nref > order * 2:
                    continue
                q = np.array([i, j, k])
                p = q * size + np.where(q % 2 == 0, src, size - src)
                p = p + r.normal(0, 0.03 + 0.05 * nref, 3)      # rough walls: no comb filter
                for c, sx in ((0, -1), (1, 1)):
                    e = mic + np.array([sx * width / 2, 0, 0])
                    d = np.linalg.norm(p - e)
                    t = d / 343.0
                    a = int(t * SR)
                    if a >= n - 1:
                        continue
                    lr = 1 + 0.35 * sx * (p[0] - mic[0]) / max(d, 0.1)   # a little head shadow
                    early[:, a, c] += refl ** nref * lr / max(d, 0.7) * np.exp(-d * np.array([0, 0, .0003, .0006, .0012, .003, .009]))
    late = np.zeros((7, n, 2))
    t = np.arange(n) / SR
    mt = (mix_ms / 1000) if mix_ms else min(0.09, 0.0022 * np.sqrt(V) + 0.004)   # mixing time
    ramp = np.clip(t / mt, 0, 1) ** 2
    pw = np.sqrt(16 * np.pi / max(S * np.mean(absorb), 0.5)) * np.sqrt(1 / (SR * 0.05))
    for c in range(2):
        for b, y in enumerate(_bandsplit(r.standard_normal(n))):
            late[b, :, c] = y * 10 ** (-3 * t / t60[b]) * ramp * pw * amp(late_db)
    out = np.zeros((n, 2))
    for c in range(2):
        for b in range(7):
            e = early[b, :, c]
            f = BANDS[b]
            y = (lp(e, f * 1.414, 2) if b == 0 else hp(e, f / 1.414, 2) if b == 6 else bp(e, f / 1.414, f * 1.414, 1))
            out[:, c] += y + late[b, :, c]
    return fade(out, 0, 0.15 * length)


def conv(x, ir):
    if ir.ndim == 1:
        return signal.fftconvolve(x, ir if x.ndim == 1 else ir[:, None], axes=0)
    x = stereo(x)
    return np.stack([signal.fftconvolve(x[:, c], ir[:, c]) for c in range(2)], 1)


# ---------------------------------------------------------------- loops
def loopify(x, dur, xf=2.0):
    """seamless loop of `dur` seconds: the overrun is cross-faded (equal power) into the head"""
    n, m = int(dur * SR), int(xf * SR)
    if len(x) < n + m:
        raise ValueError(f'need {dur + xf:.1f} s, have {len(x) / SR:.1f} s')
    y = np.array(x[:n])
    a = np.sin(np.linspace(0, np.pi / 2, m))
    b = np.cos(np.linspace(0, np.pi / 2, m))
    if y.ndim > 1:
        a, b = a[:, None], b[:, None]
    y[:m] = x[:m] * a + x[n:n + m] * b
    return y


def save(path, x):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sf.write(path, np.asarray(x, dtype=np.float32), SR, subtype='FLOAT')


# ---------------------------------------------------------------- spectral balance
OCT = np.array([40, 85, 175, 350, 700, 1400, 2800, 5600, 11300])            # band centres
EDGE = [20, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000]


def balance(x, dur=.3):
    s = mono(x)[:int(dur * SR)]
    X = np.abs(np.fft.rfft(s, 1 << 16)) ** 2
    f = np.fft.rfftfreq(1 << 16, 1 / SR)
    e = np.array([X[(f >= a) & (f < b)].sum() for a, b in zip(EDGE[:-1], EDGE[1:])])
    return 10 * np.log10(e / e.sum() + 1e-9)


def shape(x, gains, n=4096):
    """minimum-phase EQ through gains (dB) at the octave-band centres"""
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.interp(np.log2(np.maximum(f, 15)), np.log2(np.concatenate([[20], OCT, [18000]])), np.concatenate([[gains[0]], gains, [gains[-1]]]))
    c = np.fft.irfft(np.log(amp(g)), n)
    w = np.zeros(n)
    w[0] = 1
    w[1:n // 2] = 2
    w[n // 2] = 1
    h = np.fft.irfft(np.exp(np.fft.rfft(c * w)), n)[:n // 2]
    h *= np.concatenate([np.ones(n // 4), np.linspace(1, 0, n // 4)])
    return signal.fftconvolve(x, h if x.ndim == 1 else h[:, None], axes=0)[:len(x)]


def match(x, target, dur=.3, maxg=12, it=4, amount=1.0):
    """EQ towards a target band balance (dB per octave band, relative)"""
    t = np.asarray(target, float)
    t = t - 10 * np.log10((10 ** (t / 10)).sum())
    G = np.zeros(len(t))
    y = x
    for _ in range(it):
        G = np.clip(G + 0.8 * (t - balance(y, dur)), -maxg, maxg)
        G -= G.mean()
        y = shape(x, G * amount)
    return y


def reshape(x, points, ms=6.0, floor=-55):
    """replace the envelope of x: points = [(sec, dB)] (relative); keeps the fine texture of the recording"""
    e = np.maximum(env_ms(x, ms), env_ms(x, 60).max() * amp(floor))
    t = np.arange(len(x)) / SR
    g = amp(np.interp(t, [p[0] for p in points], [p[1] for p in points])) / e
    return x * (g if x.ndim == 1 else g[:, None])


def rms(x, a=0.0, b=None):
    y = mono(x)[int(a * SR):None if b is None else int(b * SR)]
    return float(np.sqrt((y ** 2).mean() + EPS)) if len(y) else 1e-9


def contour(x, points, strength=0.8, up=8, down=14, ms=10, start=.006):
    """nudge the decay of x towards points [(sec, dB re the peak)] — keeps the transient and the fine texture"""
    e = db(env_ms(x, ms) + 1e-9)
    e = e - e.max()
    t = np.arange(len(x)) / SR
    want = np.interp(t, [p[0] for p in points], [p[1] for p in points])
    g = np.clip(want - e, -down, up) * strength * np.clip((t - start) / .008, 0, 1)
    g = uniform_filter1d(uniform_filter1d(g, int(.012 * SR)), int(.012 * SR))
    return x * (amp(g) if x.ndim == 1 else amp(g)[:, None])


def centre(x, limit_db=9.0):
    """level the two sides of a stereo recording (off-centre microphones), direction inside the recording stays"""
    a, b = np.sqrt((x[:, 0] ** 2).mean()), np.sqrt((x[:, 1] ** 2).mean())
    g = np.clip(db(a) - db(b), -limit_db, limit_db)
    return x * amp(np.array([[-g / 2, g / 2]]))
