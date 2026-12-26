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
    P = np.array(pts, float); best = np.full(cx.shape, 9.0); out = np.zeros(cx.shape); K = 40; q = np.linspace(0, len(P) - 1, K); C = np.stack([np.interp(q, np.arange(len(P)), P[:, 0]), np.interp(q, np.arange(len(P)), P[:, 1])], 1)
    for k in range(K - 1):
        (x0, y0), (x1, y1) = C[k], C[k + 1]; ex, ey = (x1 - x0) * R, y1 - y0; L2 = ex * ex + ey * ey + 1e-12; ax, ay = wrap(cx - x0) * R, cy - y0; t = np.clip((ax * ex + ay * ey) / L2, 0, 1); d = np.hypot(ax - t * ex, ay - t * ey); s = np.sign(ax * ey - ay * ex); u = (k + t) / (K - 1); z = d / (w * (0.55 + 0.9 * np.sin(u * pi))); v = np.where(s > 0, np.exp(-(z / 1.25) ** 2), np.exp(-(z / 0.62) ** 2)) * np.sin(np.clip(u, 0.02, 0.98) * pi) ** 0.6; m = d < best; out = np.where(m, v, out); best = np.where(m, d, best)
    return a * out
for name, (c0, c1, lo, hi, R) in PART.items():
    w = c1 - c0; th = ((np.arange(w) + 0.5) / w - 0.5) * 2 * pi; y = np.linspace(lo, hi, H); T, Y = np.meshgrid(th, y); px, py = 2 * pi * R / w, (hi - lo) / (H - 1); S = T * R; back = 0.5 - 0.5 * np.cos(T); front = 1 - back; inner = np.clip(-np.sin(T), 0, 1); outer = np.clip(np.sin(T), 0, 1)
    if name == 'leg':
        side = np.sin(T); away = np.clip((Y - 0.49) / 0.03, -1, 1); one = np.ones_like(T)
        fx, fy = field((1.3 * ss(0.62, 0.78, Y), wrap(T + pi / 2) * R + 1e-4, Y - 0.93), (0.5, one, -1.6 * side), (2.2 * bell(Y - 0.49, 0.10), one, away * side * 0.5), (4.0 * ss(0.31, 0.20, Y), one, 0.35 * np.sin(T + 0.6)))   # fan from the crotch; slanting pulls; around the back of the knee, up and down at its sides; stacked above the boot
        big = 0.0062 * ss(0.30, 0.19, Y) + 0.0058 * bell(Y - 0.50, 0.070) * (0.12 + 0.88 * back) + 0.0040 * ss(0.66, 0.84, Y) * (0.25 + 0.75 * inner) + 0.0010 + 0.0018 * bell(Y - 0.42, 0.22); mid = 0.0010 * ss(0.30, 0.18, Y) + 0.0013 * bell(Y - 0.50, 0.09) * (0.2 + 0.8 * back) + 0.0007
        h = big * rolls(drawn(3, 0.056, 0.085, fx, fy, px, py, 0.2)) + mid * rolls(drawn(4, 0.022, 0.030, fx, fy, px, py))
        for pts, a, q in [([(-1.6, .87), (-.7, .80), (.5, .715), (1.2, .68)], .0085, .016), ([(-1.7, .84), (-1.0, .74), (-.3, .64)], .0065, .015), ([(-2.0, .84), (-2.8, .77), (-3.7, .70)], .0070, .016), ([(1.5, .55), (2.3, .515), (3.3, .505), (4.3, .54)], .0075, .013), ([(1.3, .43), (2.2, .465), (3.2, .47), (4.4, .43), (5.0, .37)], .0070, .012), ([(1.0, .30), (.2, .24), (-.9, .20)], .0062, .013), ([(-1.0, .17), (.2, .15), (1.4, .165), (2.6, .15)], .0075, .012), ([(2.0, .22), (3.0, .205), (4.4, .235)], .0070, .012), ([(-1.1, .60), (-.2, .56), (.9, .555), (1.5, .58)], .0055, .013), ([(-1.3, .40), (-.3, .43), (.7, .425), (1.4, .39)], .0055, .013), ([(-1.4, .36), (-.4, .31), (.4, .28)], .0045, .013), ([(1.6, .82), (2.0, .72), (2.1, .62)], .0060, .016)]: h = h + fold(T, Y, pts, a, q)
        keep = ss(0.085, 0.10, Y) * 0.5 + 0.5
    elif name == 'arm':
        side = np.sin(T); away = np.clip((Y - 0.285) / 0.025, -1, 1); one = np.ones_like(T)
        fx, fy = field((1.4 * ss(0.20, 0.06, Y), wrap(T + pi / 2) * R + 1e-4, Y + 0.02), (0.6, one, 0.9 * np.sin(T + 0.5)), (2.2 * bell(Y - 0.285, 0.075), one, away * side * 0.45), (3.5 * ss(0.38, 0.45, Y), one, 0.35 * np.sin(T + 1.0)))   # from the armpit; a slow spiral; around the crook of the elbow; pushed up above the cuff
        big = 0.0044 * bell(Y - 0.285, 0.075) * (0.25 + 0.75 * front) + 0.0040 * ss(0.36, 0.45, Y) + 0.0030 * ss(0.18, 0.05, Y) * (0.3 + 0.7 * inner) + 0.0016; mid = 0.0013 * bell(Y - 0.285, 0.08) + 0.0013 * ss(0.36, 0.45, Y) + 0.0007; calm = 1 - 0.85 * bell(Y - 0.285, 0.10) * ss(0.45, 0.95, back); big = big * calm; mid = mid * calm   # the point of the elbow is drawn tight
        h = big * rolls(drawn(13, 0.042, 0.065, fx, fy, px, py, 0.2)) + mid * rolls(drawn(14, 0.018, 0.024, fx, fy, px, py))
        for pts, a, q in [([(-1.8, .05), (-.8, .10), (.3, .175), (1.0, .21)], .0044, .011), ([(-1.5, .04), (-2.4, .10), (-3.4, .15)], .0040, .011), ([(-1.6, .245), (-.6, .262), (.6, .258), (1.7, .235)], .0052, .010), ([(-1.8, .335), (-.6, .312), (.6, .315), (1.8, .345), (2.6, .39)], .0052, .010), ([(-2.6, .40), (-1.4, .425), (0, .43), (1.0, .41)], .0044, .010), ([(1.0, .46), (2.2, .45), (3.6, .47)], .0046, .010)]: h = h + fold(T, Y, pts, a, q)
        keep = 1
    else:
        A = np.abs(T); one = np.ones_like(T); fan = ss(1.16, 1.30, Y)
        fx, fy = field((1.3 * fan, (A - 1.45) * R * np.sign(T) + 1e-4, Y - 1.40), (0.6, one, -1.2 * np.sin(T)), (3.0 * bell(Y - 1.075, 0.07), one, 0.40 * np.sin(2 * T + 0.8)), (1.6 * ss(1.0, 0.92, Y), one, 2.5 * np.sin(T * 1.5 + 0.4)))   # from the armpits; slanting; gathered at the belt; hanging below it
        big = 0.0060 * bell(Y - 1.075, 0.060) + 0.0036 * fan * bell(A - 1.2, 0.7) + 0.0034 * ss(0.99, 0.95, Y) * ss(0.70, 0.90, Y) + 0.0017; mid = 0.0015 * bell(Y - 1.07, 0.07) + 0.0008
        h = big * rolls(drawn(23, 0.064, 0.085, fx, fy, px, py, 0.2)) + mid * rolls(drawn(24, 0.026, 0.034, fx, fy, px, py))
        for pts, a, q in [([(1.35, 1.36), (.9, 1.29), (.45, 1.21)], .0050, .015), ([(1.5, 1.33), (1.2, 1.23), (.9, 1.15)], .0048, .015), ([(1.8, 1.35), (2.3, 1.26), (2.8, 1.19)], .0052, .015), ([(.2, 1.06), (.8, 1.075), (1.5, 1.06), (2.1, 1.075)], .0070, .014), ([(1.6, 1.11), (2.4, 1.10), (3.1, 1.12)], .0058, .014), ([(1.3, .97), (1.25, .88), (1.35, .78)], .0065, .016), ([(2.3, .97), (2.4, .86), (2.35, .74)], .0050, .016), ([(.6, .96), (.55, .87)], .0036, .014)]: h = h + fold(T, Y, pts, a, q)
        keep = 1
    h = h - blur(h, 0.05 / py, 0.05 / px); h = h * keep; print(name, 'mm: std %.1f  min %.1f  max %.1f' % (h.std() * 1e3, h.min() * 1e3, h.max() * 1e3))
    soft = blur(h, 0.0080 / py, 0.0080 / px); iy = np.rint(np.linspace(0, H - 1, 64)).astype(int); ix = np.rint(np.arange(48) / 48 * w).astype(int) % w; coarse.append(np.clip(np.round(soft[np.ix_(iy, ix)] * 8000), -127, 127).astype(np.int8))
    f = h - 0.55 * soft; sa, sl = (np.roll(f, -1, 1) - np.roll(f, 1, 1)) / (2 * px), np.gradient(f, py, axis=0); sky = sum(k * np.clip((blur(h, m / py, m / px) - h) / m, 0, 1) for m, k in ((0.006, 0.35), (0.016, 0.9))); ao = np.clip(1 - sky, 0.45, 1)
    pic[:, c0:c1] = np.round(np.stack([np.clip(sa / 1.6 * .5 + .5, 0, 1), np.clip(sl / 1.6 * .5 + .5, 0, 1), ao], -1) * 255)
open(OUT + '/folds.raw', 'wb').write(pic.tobytes()); open(OUT + '/folds.bin', 'wb').write(b''.join(c.tobytes() for c in coarse))
