"""Folds of clothes: heights over (angle around the limb, length along it) for a trouser leg, a sleeve and a jacket, shared by everybody.
Cloth folds along the lines in which it is pulled: a field of directions is written down for every limb (from the crotch, around the back of the knee, from the armpit, above the belt, above the boot),
noise is drawn out along that field, and its zero lines become the sharp valleys between soft rolls.
    /Applications/Blender.app/Contents/Resources/5.2/python/bin/python3.13 tools/chars/folds.py OUTDIR      (numpy) -> folds.raw, folds.bin
    python3 -I tools/chars/folds.py OUTDIR public                                                          (PIL)   -> textures/chars/folds.webp, models/chars/folds.bin
Picture 1024 x 1024: u = angle (0 = back, 0.5 = front, mirrored on the right side of the body), leg | arm | trunk; v = along. R, G = slope around and along (0.5 = flat, 1 unit = 1.6), B = open sky (dark in the valleys)."""
import sys, os
OUT = sys.argv[1]
PART = dict(leg=(0, 368, 0.085, 0.90, 0.088), arm=(368, 656, 0.0, 0.52, 0.056), trunk=(656, 1024, 0.66, 1.44, 0.150))   # columns, metres from..to, radius
if len(sys.argv) > 2:
    sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages')); from PIL import Image
    Image.frombytes('RGB', (1024, 1024), open(OUT + '/folds.raw', 'rb').read()).save(sys.argv[2] + '/textures/chars/folds.webp', quality=90, method=6); open(sys.argv[2] + '/models/chars/folds.bin', 'wb').write(open(OUT + '/folds.bin', 'rb').read()); sys.exit()
import numpy as np
H = 1024; pic = np.full((H, 1024, 3), 128, np.uint8); pic[..., 2] = 255; coarse = []; pi = np.pi
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); bell = lambda x, w: np.exp(-(x / w) ** 2); wrap = lambda a: (a + pi) % (2 * pi) - pi
def blur(A, sy, sx):   # sigma in pixels; columns wrap, rows are mirrored at the ends
    B = np.concatenate([A[::-1], A, A[::-1]]); fy, fx = np.fft.fftfreq(B.shape[0])[:, None], np.fft.rfftfreq(B.shape[1])[None]; return np.fft.irfft2(np.fft.rfft2(B) * np.exp(-2 * pi ** 2 * ((fy * sy) ** 2 + (fx * sx) ** 2)), s=B.shape)[H:2 * H]
def drawn(seed, lam, L, dx, dy, px, py, bendy=0.35):
    """noise with folds about lam metres apart, drawn out by L metres to both sides along the field (dx, dy)"""
    h, w = dx.shape; r = np.random.default_rng(seed); n = r.standard_normal((h, w)); n = blur(n, lam / py * 0.30, lam / px * 0.30) - blur(n, lam / py * 0.62, lam / px * 0.62); n /= n.std()
    t = blur(r.standard_normal((h, w)), 0.05 / py, 0.05 / px); t *= bendy / t.std(); c, s = np.cos(t), np.sin(t); dx, dy = dx * c - dy * s, dx * s + dy * c; l = np.hypot(dx, dy) + 1e-9; dx, dy = dx / l, dy / l
    Y0, X0 = np.mgrid[0:h, 0:w].astype(float); acc = n.copy(); W = 1.0; N = 22
    for sg in (1, -1):
        X, Y = X0.copy(), Y0.copy(); px0, py0 = dx * sg, dy * sg
        for k in range(1, N + 1):
            i, j = np.clip(np.rint(Y).astype(int), 0, h - 1), np.rint(X).astype(int) % w; a, b = dx[i, j], dy[i, j]; f = np.sign(a * px0 + b * py0); f[f == 0] = 1; a, b = a * f, b * f; px0, py0 = a, b
            X += a * L / N / px; Y += b * L / N / py; g = np.cos(k / N * pi / 2) ** 2; acc += n[np.clip(np.rint(Y).astype(int), 0, h - 1), np.rint(X).astype(int) % w] * g; W += g
    acc = blur(acc, 0.0012 / py, 0.0012 / px); return acc / acc.std()
rolls = lambda n: np.sqrt(n * n + 0.05) - 0.22            # soft rolls, sharp valleys
def field(*parts):   # sum of directions (weight, around, along); a direction has no sign, so all of them point the same way round
    fx = fy = 0
    for m, dx, dy in parts: l = np.hypot(dx, dy) + 1e-6; g = np.where(dx < 0, -1, 1) * m / l; fx = fx + g * dx; fy = fy + g * dy
    return fx, fy
def fold(cx, cy, pts, a, w):                                # one big fold along points (angle, metres): steep on one side, as cloth that lies over itself
    P = np.array(pts, float); best = np.full(cx.shape, 9.0); out = np.zeros(cx.shape); K = 40; q = np.linspace(0, len(P) - 1, K); g = np.exp(-((np.arange(-12, 13)) / 6.0) ** 2); g /= g.sum(); C = np.stack([np.convolve(np.pad(np.interp(q, np.arange(len(P)), P[:, i]), 12, mode='reflect', reflect_type='odd'), g, 'valid') for i in (0, 1)], 1)
    for k in range(K - 1):
        (x0, y0), (x1, y1) = C[k], C[k + 1]; ex, ey = (x1 - x0) * R, y1 - y0; L2 = ex * ex + ey * ey + 1e-12; ax, ay = wrap(cx - x0) * R, cy - y0; t = np.clip((ax * ex + ay * ey) / L2, 0, 1); d = np.hypot(ax - t * ex, ay - t * ey); s = np.sign(ax * ey - ay * ex); u = (k + t) / (K - 1); z = d / (w * (0.55 + 0.9 * np.sin(u * pi))); v = np.where(s > 0, np.exp(-(z / 1.25) ** 2), np.exp(-(z / 0.62) ** 2)) * np.sin(u * pi) ** 1.1; m = d < best; out = np.where(m, v, out); best = np.where(m, d, best)
    return a * out
def folds(cx, cy, L, seed):   # a pull never makes one fold alone: a smaller one runs beside it, starting later; and none has the same height all along
    r = np.random.default_rng(seed); w = blur(r.standard_normal(cx.shape), 26, 18); w = 1 + 0.38 * w / w.std(); h = 0
    for pts, a, q in L:
        P = np.array(pts, float); D = P[-1] - P[0]; n = np.array([-D[1] / R, D[0] * R]) / (np.hypot(D[0] * R, D[1]) + 1e-9); sg = r.choice((-1, 1)); m = P[0] + D * 0.5
        h = h + fold(cx, cy, pts, a, q * 1.35) * w + fold(cx, cy, m + (P - m) * r.uniform(0.55, 0.8) + D * r.uniform(-0.12, 0.12) + sg * n * q * 2.3 * np.array([1, 1]), a * r.uniform(0.40, 0.60), q * 0.95) * w
    return h
for name, (c0, c1, lo, hi, R) in PART.items():
    w = c1 - c0; th = ((np.arange(w) + 0.5) / w - 0.5) * 2 * pi; y = np.linspace(lo, hi, H); T, Y = np.meshgrid(th, y); px, py = 2 * pi * R / w, (hi - lo) / (H - 1); S = T * R; back = 0.5 - 0.5 * np.cos(T); front = 1 - back; inner = np.clip(-np.sin(T), 0, 1); outer = np.clip(np.sin(T), 0, 1)
    if name == 'leg':
        side = np.sin(T); away = np.clip((Y - 0.49) / 0.03, -1, 1); one = np.ones_like(T)
        fx, fy = field((1.3 * ss(0.62, 0.78, Y), wrap(T + pi / 2) * R + 1e-4, Y - 0.93), (0.5, one, -1.6 * side), (2.2 * bell(Y - 0.49, 0.10), one, away * side * 0.5), (4.0 * ss(0.31, 0.20, Y), one, 0.35 * np.sin(T + 0.6)))   # fan from the crotch; slanting pulls; around the back of the knee, up and down at its sides; stacked above the boot
        # few and large where the cloth is pushed together (behind the knee, the crotch, above the boot); thigh, shin and calf hang taut in between
        big = 0.0052 * ss(0.27, 0.17, Y) + 0.0040 * bell(Y - 0.495, 0.055) * back ** 2 + 0.0024 * ss(0.76, 0.86, Y) * inner + 0.0009; mid = 0.0005 * ss(0.25, 0.16, Y) + 0.0005 * bell(Y - 0.50, 0.06) * back + 0.00025
        h = big * rolls(drawn(3, 0.074, 0.120, fx, fy, px, py, 0.15)) + mid * rolls(drawn(4, 0.030, 0.044, fx, fy, px, py))
        h = h + folds(T, Y, [([(-1.7, .875), (-.9, .815), (.1, .735), (1.1, .675)], .0120, .019), ([(-1.8, .845), (-1.3, .76), (-.9, .66)], .0085, .018), ([(-2.0, .85), (-2.8, .785), (-3.7, .72)], .0095, .019), ([(1.2, .565), (2.2, .522), (3.3, .508), (4.4, .545)], .0105, .015), ([(1.1, .415), (2.1, .458), (3.2, .468), (4.4, .43), (5.1, .36)], .0100, .015), ([(1.2, .33), (.5, .265), (-.7, .205)], .0075, .016), ([(-1.4, .165), (-.1, .148), (1.2, .168), (2.4, .150)], .0095, .014), ([(1.9, .235), (3.0, .208), (4.5, .245)], .0090, .015)], len(name))
        keep = ss(0.085, 0.10, Y) * 0.5 + 0.5
    elif name == 'arm':
        side = np.sin(T); away = np.clip((Y - 0.285) / 0.025, -1, 1); one = np.ones_like(T)
        fx, fy = field((1.4 * ss(0.20, 0.06, Y), wrap(T + pi / 2) * R + 1e-4, Y + 0.02), (0.6, one, 0.9 * np.sin(T + 0.5)), (2.2 * bell(Y - 0.285, 0.075), one, away * side * 0.45), (3.5 * ss(0.38, 0.45, Y), one, 0.35 * np.sin(T + 1.0)))   # from the armpit; a slow spiral; around the crook of the elbow; pushed up above the cuff
        big = 0.0036 * bell(Y - 0.285, 0.055) * front ** 2 + 0.0032 * ss(0.40, 0.47, Y) + 0.0022 * ss(0.14, 0.04, Y) * inner + 0.0008; mid = 0.0006 * bell(Y - 0.285, 0.05) * front + 0.0005 * ss(0.40, 0.47, Y) + 0.00025   # the upper arm, the forearm and the point of the elbow are drawn tight
        h = big * rolls(drawn(13, 0.054, 0.090, fx, fy, px, py, 0.15)) + mid * rolls(drawn(14, 0.024, 0.034, fx, fy, px, py))
        h = h + folds(T, Y, [([(-1.8, .045), (-.8, .095), (.3, .165), (1.1, .215)], .0066, .014), ([(-1.5, .035), (-2.4, .095), (-3.4, .155)], .0056, .014), ([(-1.8, .225), (-.7, .262), (.6, .262), (1.8, .222)], .0082, .012), ([(-2.0, .355), (-.7, .310), (.6, .310), (1.8, .350), (2.6, .40)], .0082, .012), ([(-2.6, .425), (-1.2, .447), (.2, .440), (1.2, .415)], .0060, .012)], len(name))
        keep = 1
    else:
        A = np.abs(T); one = np.ones_like(T); fan = ss(1.16, 1.30, Y)
        fx, fy = field((1.3 * fan, (A - 1.45) * R * np.sign(T) + 1e-4, Y - 1.40), (0.6, one, -1.2 * np.sin(T)), (3.0 * bell(Y - 1.075, 0.07), one, 0.40 * np.sin(2 * T + 0.8)), (1.6 * ss(1.0, 0.92, Y), one, 2.5 * np.sin(T * 1.5 + 0.4)))   # from the armpits; slanting; gathered at the belt; hanging below it
        big = 0.0046 * bell(Y - 1.075, 0.045) + 0.0022 * fan * bell(A - 1.3, 0.5) + 0.0014 * ss(0.99, 0.95, Y) * ss(0.70, 0.86, Y) + 0.0009; mid = 0.0006 * bell(Y - 1.07, 0.05) + 0.00025
        h = big * rolls(drawn(23, 0.082, 0.130, fx, fy, px, py, 0.15)) + mid * rolls(drawn(24, 0.034, 0.048, fx, fy, px, py))
        h = h + folds(T, Y, [([(1.45, 1.37), (1.0, 1.30), (.55, 1.20), (.35, 1.12)], .0080, .019), ([(1.5, 1.33), (1.35, 1.22), (1.2, 1.12)], .0066, .018), ([(1.7, 1.36), (2.2, 1.27), (2.8, 1.18)], .0080, .019), ([(.1, 1.065), (.8, 1.082), (1.5, 1.062), (2.2, 1.080)], .0092, .017), ([(1.7, 1.12), (2.4, 1.105), (3.1, 1.125)], .0072, .016), ([(1.3, .98), (1.25, .88), (1.4, .76)], .0080, .020), ([(2.4, .98), (2.5, .86), (2.4, .74)], .0066, .020)], len(name))
        keep = 1 - 0.95 * np.exp(-((A - 1.45) * R / 0.030) ** 2 - ((Y - 1.40) / 0.050) ** 2)   # all lines meet in the armpit: nothing to see there but a comb
    h = h - blur(h, 0.05 / py, 0.05 / px); h = h * keep; print(name, 'mm: std %.1f  min %.1f  max %.1f' % (h.std() * 1e3, h.min() * 1e3, h.max() * 1e3))
    soft = blur(h, 0.0080 / py, 0.0080 / px); iy = np.rint(np.linspace(0, H - 1, 64)).astype(int); ix = np.rint(np.arange(48) / 48 * w).astype(int) % w; coarse.append(np.clip(np.round(soft[np.ix_(iy, ix)] * 8000), -127, 127).astype(np.int8))
    f = h - 0.55 * soft; sa, sl = (np.roll(f, -1, 1) - np.roll(f, 1, 1)) / (2 * px), np.gradient(f, py, axis=0); sky = sum(k * np.clip((blur(h, m / py, m / px) - h) / m, 0, 1) for m, k in ((0.006, 0.35), (0.016, 0.9))); ao = np.clip(1 - sky, 0.45, 1)
    pic[:, c0:c1] = np.round(np.stack([np.clip(sa / 1.6 * .5 + .5, 0, 1), np.clip(sl / 1.6 * .5 + .5, 0, 1), ao], -1) * 255)
open(OUT + '/folds.raw', 'wb').write(pic.tobytes()); open(OUT + '/folds.bin', 'wb').write(b''.join(c.tobytes() for c in coarse))
