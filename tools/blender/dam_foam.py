"""灰沢ダム: tiling foam map for the river and the stilling basin (numpy + Pillow or a plain PPM → converted by the caller).
    python dam_foam.py OUT.ppm [size]
R = lace: the web of bubbles left between two eddies, at three sizes, torn by noise.  G = body of thick foam: froth with bubble pits.
B = where foam gathers (soft, isotropic fractal noise).  Everything tiles."""
import sys
import numpy as np
S = int(sys.argv[2]) if len(sys.argv) > 2 else 512
rng = np.random.default_rng(7)
yy, xx = np.mgrid[0:S, 0:S] / S


def smooth(t):
    return t * t * t * (t * (t * 6 - 15) + 10)


def grad(P, seed):
    """periodic gradient noise, P cells per tile, about −1…1"""
    r = np.random.default_rng(seed); a = r.uniform(0, 2 * np.pi, (P, P)); gx, gy = np.cos(a), np.sin(a); X, Y = xx * P, yy * P; i, j = X.astype(int) % P, Y.astype(int) % P; fx, fy = X % 1, Y % 1; u, v = smooth(fx), smooth(fy); i1, j1 = (i + 1) % P, (j + 1) % P
    d = lambda jj, ii, dx, dy: gx[jj, ii] * dx + gy[jj, ii] * dy
    return 1.5 * ((d(j, i, fx, fy) * (1 - u) + d(j, i1, fx - 1, fy) * u) * (1 - v) + (d(j1, i, fx, fy - 1) * (1 - u) + d(j1, i1, fx - 1, fy - 1) * u) * v)


def fbm(P, seed, n=4, gain=0.55):
    s, a, t = 0, 1, 0
    for k in range(n): s = s + grad(P << k, seed + k) * a; t += a; a *= gain
    return s / t


def worley(P, seed, wx, wy, jit=0.95):
    """distances to the two nearest of P × P jittered points (in cells)"""
    r = np.random.default_rng(seed); px, py = 0.5 + (r.random((P, P)) - 0.5) * jit, 0.5 + (r.random((P, P)) - 0.5) * jit; X, Y = (xx + wx) * P, (yy + wy) * P; i, j = np.floor(X).astype(int), np.floor(Y).astype(int); f1 = np.full((S, S), 9.0); f2 = f1.copy()
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            ii, jj = i + di, j + dj; d = np.hypot(ii + px[jj % P, ii % P] - X, jj + py[jj % P, ii % P] - Y); f2 = np.where(d < f1, f1, np.minimum(f2, d)); f1 = np.minimum(f1, d)
    return f1, f2


wx, wy = fbm(5, 20) * 0.045 + fbm(17, 31, 3) * 0.012, fbm(5, 40) * 0.045 + fbm(17, 51, 3) * 0.012
lace = np.zeros((S, S)); keep = 1.0
for P, amp, w0, seed in ((9, 1.0, 0.16, 3), (21, 0.82, 0.17, 5), (47, 0.62, 0.2, 9)):
    f1, f2 = worley(P, seed, wx * (1 if P < 20 else 0.6), wy * (1 if P < 20 else 0.6)); w = w0 * (0.45 + 1.1 * np.clip(fbm(7, 60 + P) + 0.5, 0, 1)); line = np.exp(-((f2 - f1) / w) ** 1.4) * (0.35 + 0.65 * np.clip(fbm(11, 80 + P, 3) * 1.4 + 0.55, 0, 1))
    keep = keep * (1 - amp * line)
lace = 1 - keep; lace = lace * (0.8 + 0.35 * fbm(40, 90, 3))
f1, _ = worley(74, 13, wx * 0.3, wy * 0.3); g1, _ = worley(33, 17, wx * 0.5, wy * 0.5)
froth = 0.62 + 0.3 * fbm(9, 100, 5) + 0.16 * (0.55 - f1) + 0.2 * (0.5 - g1)
gather = 0.5 + 0.62 * fbm(4, 120, 5, 0.6)
o = np.stack([np.clip(q, 0, 1) for q in (lace, froth, gather)], -1); print('mean', o.mean((0, 1)).round(3), 'std', o.std((0, 1)).round(3), 'lace p50/p80/p95', np.percentile(o[..., 0], (50, 80, 95)).round(3))
with open(sys.argv[1], 'wb') as f: f.write(b'P6 %d %d 255\n' % (S, S)); f.write((o * 255 + 0.5).astype(np.uint8).tobytes())
