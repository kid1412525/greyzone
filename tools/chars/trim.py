"""Trim sheet of the self-made gear (cloth, webbing, straps, hard shell, steel, rubber, leather, knit, glass, glow) -> public/textures/chars/trim_{c,n}.webp (numpy: run with Blender's python, writes PNG strips next to OUT)
    python3.13 tools/chars/trim.py OUTDIR
Neutral colours (mean 0.25 linear), tinted in the game. Cells (x0, y0, x1, y1 in 1/4): see CELLS."""
import sys, os, zlib, struct
import numpy as np
O = sys.argv[1]; N = 1024; Y, X = np.mgrid[0:N, 0:N] / N; rng = np.random.default_rng(4)
def noise(b, seed, lo=0, hi=1e9):
    r = np.random.default_rng(seed); fy = np.fft.fftfreq(N)[:, None] * N; fx = np.fft.rfftfreq(N)[None] * N; f = np.hypot(fx, fy); f[0, 0] = 1; a = f ** (-b / 2) * (f >= lo) * (f <= hi); a[0, 0] = 0; n = np.fft.irfft2(a * np.exp(2j * np.pi * r.random(a.shape)), s=(N, N)); return n / n.std()
H = np.zeros((N, N)); C = np.full((N, N), 0.25); R = np.full((N, N), 0.85); M = np.zeros((N, N)); n1, n2, n3 = noise(1.0, 1, 30), noise(2.2, 2), noise(0.2, 3, 120)
CELLS = dict(cord=(0, 0, 2, 2), molle=(2, 0, 4, 1), pouch=(2, 1, 4, 2), strap=(0, 2, 2, 3), shell=(2, 2, 3, 3), steel=(3, 2, 4, 3), rubber=(0, 3, 1, 4), leather=(1, 3, 2, 4), knit=(2, 3, 3, 4), glass=(3, 3, 3.5, 4), glow=(3.5, 3, 4, 3.5), brass=(3.5, 3.5, 4, 4))
def cell(k): a = [int(v * N / 4) for v in CELLS[k]]; s = np.s_[a[1]:a[3], a[0]:a[2]]; u = (X[s] - a[0] / N) * N / (a[2] - a[0]); v = (Y[s] - a[1] / N) * N / (a[3] - a[1]); return s, u, v, (a[2] - a[0]), (a[3] - a[1])
weave = lambda u, v, a, b: np.maximum(np.sin(u * np.pi * a) ** 2 * (np.floor(v * b) % 2), np.sin(v * np.pi * b) ** 2 * (1 - np.floor(v * b) % 2) * 0.9)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
s, u, v, w, h = cell('cord'); k = weave(u, v, 128, 128); H[s] = k * 0.5 + n2[s] * 0.35; C[s] = 0.25 * (0.86 + 0.22 * k + 0.05 * n2[s])
for q in (0.02, 0.98):   # double seams near the edges
    for e in (u, v): d = np.abs(e - q); H[s] += -1.6 * np.exp(-(d / 0.004) ** 2); st = np.exp(-((np.abs(e - q) - 0.012) / 0.0022) ** 2) * ((np.floor((v if e is u else u) * 90) % 2)); H[s] += st * 1.2; C[s] += st * 0.05
s, u, v, w, h = cell('molle'); rows = (v * 5) % 1; band = ss(0.10, 0.16, rows) * ss(0.90, 0.84, rows); k = weave(u, v, 160, 80); tack = np.exp(-(((u * 9) % 1 - 0.5) / 0.03) ** 2); H[s] = band * (2.6 - 1.8 * tack * ss(0.2, 0.3, rows) * ss(0.8, 0.7, rows)) + k * 0.45 + n2[s] * 0.2; C[s] = 0.25 * (0.55 + 0.5 * band - 0.22 * band * tack + 0.10 * k)
s, u, v, w, h = cell('pouch'); k = weave(u, v, 110, 60); flap = ss(0.46, 0.44, v); e = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)); H[s] = flap * 2.6 + k * 0.4 + ss(0, 0.06, e) * 2 + n2[s] * 0.3; C[s] = 0.25 * (0.72 + 0.30 * ss(0, 0.05, e) + 0.08 * k - 0.35 * np.exp(-((v - 0.46) / 0.012) ** 2)); b = (np.abs(u - 0.5) < 0.07) * 1.0; H[s] += b * 1.2; C[s] *= 1 - 0.12 * b; buck = (np.abs(u - 0.5) < 0.085) & (np.abs(v - 0.60) < 0.07); H[s] += buck * 2.0; C[s] = np.where(buck, 0.05, C[s]); R[s] = np.where(buck, 0.45, R[s])
s, u, v, w, h = cell('strap'); b4 = (v * 4) % 1; e = np.minimum(b4, 1 - b4); k = weave(u, v, 200, 96); H[s] = ss(0.0, 0.08, e) * 2.2 + k * 0.6; st = np.exp(-((e - 0.16) / 0.02) ** 2) * (np.floor(u * 70) % 2); H[s] += st; C[s] = 0.25 * (0.62 + 0.42 * ss(0, 0.07, e) + 0.10 * k) + st * 0.05
s, u, v, w, h = cell('shell'); sc = ss(1.7, 2.6, n1[s]); H[s] = n3[s] * 0.10 + n2[s] * 0.1 - sc * 0.5; C[s] = 0.25 * (0.97 + 0.05 * n2[s]) + sc * 0.10; R[s] = 0.62 + 0.05 * n2[s]
s, u, v, w, h = cell('steel'); br = np.repeat(noise(0.6, 9, 40)[:1, :], h, 0)[:, :w]; sc = ss(1.5, 2.6, n1[s]); H[s] = br * 0.12 - sc * 0.6; C[s] = 0.25 * (0.95 + 0.06 * br + 0.10 * n2[s]) + sc * 0.16; R[s] = 0.42 + 0.07 * n2[s]; M[s] = 0.85
s, u, v, w, h = cell('rubber'); H[s] = n3[s] * 0.15; C[s] = 0.25 * (1 + 0.05 * n2[s]); R[s] = 0.60
s, u, v, w, h = cell('leather'); cr = np.abs(noise(1.2, 12, 14))[s]; H[s] = -np.exp(-(cr / 0.22) ** 2) * 1.2 + n3[s] * 0.1; C[s] = 0.25 * (1.06 - 0.35 * np.exp(-(cr / 0.25) ** 2) + 0.16 * n2[s]); R[s] = 0.58 + 0.1 * np.exp(-(cr / 0.25) ** 2)
s, u, v, w, h = cell('knit'); a = np.abs(np.sin(u * np.pi * 34)); z = np.abs(((v * 44 + 0.5 * np.abs(((u * 34) % 1) - 0.5) * 2) % 1) - 0.5) * 2; H[s] = a ** 0.6 * 1.7 + z * 0.8; C[s] = 0.25 * (0.55 + 0.42 * a ** 0.6 + 0.18 * z); R[s] = 0.95
s, u, v, w, h = cell('glass'); C[s] = 0.25; R[s] = 0.10; M[s] = 0.0
s, u, v, w, h = cell('glow'); C[s] = 0.25; R[s] = 0.02; M[s] = 1.0
s, u, v, w, h = cell('brass'); C[s] = 0.25 * (1 + 0.08 * n2[s]); R[s] = 0.30; M[s] = 0.95
gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * 0.5; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * 0.5; l = np.sqrt(gx * gx + gy * gy + 1)
def png(p, a):
    a = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8); a = a[..., None] if a.ndim == 2 else a; h, w, c = a.shape; raw = b''.join(b'\0' + a[y].tobytes() for y in range(h)); ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff); open(p, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, {1: 0, 3: 2}[c], 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 6)) + ch(b'IEND', b''))
C = np.clip(C, 0, 1); png(O + '/trim_c.png', np.where(C <= 0.0031308, C * 12.92, 1.055 * C ** (1 / 2.4) - 0.055)); png(O + '/trim_n.png', np.concatenate([-gx / l * 0.5 + 0.5, gy / l * 0.5 + 0.5, np.clip(R, 0, 1), np.clip(M, 0, 1)], 1))
