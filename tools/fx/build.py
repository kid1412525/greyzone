"""Pictures of the battle effects: smoke puffs, explosion, muzzle flashes, bullet marks, blood.

    python3 -I tools/fx/build.py SEQ_DIR WORK_DIR            unpack the TGA frames (PIL) -> build (numpy, Blender's python) -> public/textures/fx/*.webp
SEQ_DIR: "VFX Image Sequences" of Unity Labs Paris (CC0), one folder per sequence: Cloud01, WispySmoke01, WispySmoke03, Explosion01-light-nofire,
Explosion02HD, FireBall03, FireBall04.
puff   8 x 8 cells of 256: R = baked shading, G B = direction the puff faces there (for the light of the raid), A = density
         rows 0-1 cauliflower cloud, 2-3 wispy, 4-5 ragged, 6-7 burst that thins out (16 frames each)
boom   5 x 5 cells: fireball turning into black smoke (colour, A = density)
flash  4 x 4 cells of 256, additive: 0-3 rifle from the side (barrel at the left edge), 4-7 rifle from the front, 8-9 pistol side, 10-11 pistol front,
         12-13 shotgun side, 14-15 shotgun front
marks  8 x 8 cells of 256: c colour + coverage, n tangent normal X Y + roughness. Rows: 0 concrete, plaster / brick · 1 bare metal, painted metal ·
         2 wood, glass · 3 earth, snow · 4 blood spray (walls) · 5 blood drops / pools (floors) · 6 blade cuts, glancing gouges · 7 burn marks
"""
import sys, os, glob, subprocess, struct, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); OUT = os.path.join(ROOT, 'public', 'textures', 'fx')
BPY = '/Applications/Blender.app/Contents/Resources/5.2/python/bin/python3.13'
SEQ, WORK = sys.argv[1], sys.argv[2]; STAGE = sys.argv[3] if len(sys.argv) > 3 else ''; ONLY = set(sys.argv[4:]); os.makedirs(WORK, exist_ok=True)
FRAMES = {   # sequence: (frames, size)
    'Cloud01': (range(1, 241, 15), 256), 'WispySmoke01': (range(1, 241, 15), 256), 'WispySmoke03': (range(1, 241, 15), 256), 'Explosion01-light-nofire': ([14, 18, 22, 26, 30, 35, 40, 46, 52, 58, 64, 70, 76, 82, 88, 94], 256),
    'Explosion02HD': ([1, 3, 5, 7, 9, 11, 14, 17, 20, 23, 27, 31, 35, 40, 45, 50, 55, 60, 66, 72, 78, 84, 90, 95, 100], 409), 'FireBall03': (range(1, 481, 60), 256), 'FireBall04': (range(1, 481, 40), 256)}

if STAGE == '':
    sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages')); from PIL import Image
    for n, (fr, s) in FRAMES.items():
        o = f'{WORK}/{n}.raw'
        if os.path.exists(o): continue
        F = sorted(glob.glob(f'{SEQ}/{n}/**/*.tga', recursive=True)); b = b''
        for i in fr: b += Image.open(F[i - 1]).convert('RGBA').resize((s, s), Image.LANCZOS).tobytes()
        open(o, 'wb').write(b); print('frames', n, len(list(fr)))
    if subprocess.call([BPY, '-I', os.path.abspath(__file__), SEQ, WORK, 'np', *sys.argv[3:]]): sys.exit(1)
    os.makedirs(OUT, exist_ok=True)
    for f, q, size in (('puff', 88, 2048), ('boom', 84, 2048), ('flash', 88, 1024), ('marks_c', 86, 2048), ('marks_n', 86, 1024)):
        p = f'{WORK}/{f}.raw'
        if not os.path.exists(p): continue
        d = open(p, 'rb').read(); w, h, c = struct.unpack('<3I', d[:12]); im = Image.frombytes('RGBA' if c == 4 else 'RGB', (w, h), d[12:])
        if im.width != size: im = im.resize((size, size * h // w), Image.LANCZOS)
        im.save(f'{OUT}/{f}.webp', 'WEBP', quality=q, method=6, exact=True); im.convert('RGB').resize((1024, 1024 * h // w)).save(f'{WORK}/{f}_v.jpg'); print('%-8s %s %4.0f KB' % (f, im.size, os.path.getsize(f'{OUT}/{f}.webp') / 1024))
    sys.exit(0)

import numpy as np
want = lambda k: not ONLY or k in ONLY
def raw(n): fr, s = FRAMES[n]; return np.fromfile(f'{WORK}/{n}.raw', np.uint8).reshape(len(list(fr)), s, s, 4).astype(np.float32) / 255
def put(name, a): a = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8); open(f'{WORK}/{name}.raw', 'wb').write(struct.pack('<3I', a.shape[1], a.shape[0], a.shape[2]) + a.tobytes()); print('built', name, a.shape, flush=True)
def blur(a, s):
    if s <= 0: return a
    r = int(s * 3 + 1); k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum(); p = np.pad(a, ((r, r), (r, r)), 'edge')
    p = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 0, p); return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 1, p)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(n, beta, seed, lo=0):   # tileable 1/f^beta, zero mean, unit std
    r = np.random.default_rng(seed); fy = np.fft.fftfreq(n)[:, None] * n; fx = np.fft.rfftfreq(n)[None] * n; f = np.hypot(fx, fy); f[0, 0] = 1; A = f ** (-beta / 2) * (f >= lo); A[0, 0] = 0; v = np.fft.irfft2(A * np.exp(2j * np.pi * r.random(A.shape)), s=(n, n)); return v / v.std()
srgb = lambda x: np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.clip(x, 0, 1), 1 / 2.4) - 0.055)
lin = lambda x: np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
def sheet(cells, n, s, c):
    A = np.zeros((n * s, n * s, c), np.float32)
    for i, q in cells.items(): A[i // n * s:i // n * s + s, i % n * s:i % n * s + s] = q
    return A

# ------------------------------------------------------------------ smoke
if want('puff'):
    cells = {}
    for row, (n, zoom) in enumerate((('Cloud01', 1.12), ('WispySmoke01', 1.25), ('WispySmoke03', 1.3), ('Explosion01-light-nofire', 1.0))):
        F = raw(n); S = 256; Y, X = np.meshgrid(np.arange(S), np.arange(S), indexing='ij')
        lum = F[..., :3].mean(-1); a = F[..., 3]; m = a > 0.35; lo, hi = np.percentile(lum[m], (2, 98.5))
        for i in range(16):
            if zoom != 1:   # cut the empty margin
                yy = np.clip((Y - 127.5) / zoom + 127.5, 0, 254.99); xx = np.clip((X - 127.5) / zoom + 127.5, 0, 254.99); y0, x0 = yy.astype(int), xx.astype(int); fy, fx = yy - y0, xx - x0
                z = lambda v: (v[y0, x0] * (1 - fx) + v[y0, x0 + 1] * fx) * (1 - fy) + (v[y0 + 1, x0] * (1 - fx) + v[y0 + 1, x0 + 1] * fx) * fy
                A, L = z(a[i]), z(lum[i])
            else: A, L = a[i], lum[i]
            r = np.hypot(X - 127.5, Y - 127.5) / 127.5; A = A * ss(1.0, 0.86, r)   # nothing reaches the border
            sh = np.clip((L - lo) / (hi - lo), 0, 1); h = blur(np.sqrt(np.clip(A, 0, 1)), 9) * 74 + blur(A * (0.4 + 0.6 * sh), 2.6) * 26   # thickness as a height field
            gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; l = np.sqrt(gx * gx + gy * gy + 1); cells[row * 16 + i] = np.stack([0.18 + 0.82 * sh, -gx / l * 0.5 + 0.5, gy / l * 0.5 + 0.5, A], -1)
        print(n, 'shade %.2f..%.2f' % (lo, hi), flush=True)
    A = sheet(cells, 8, 256, 4); A[..., 1:3][A[..., 3] < 0.004] = 0.5; A[..., 0][A[..., 3] < 0.004] = 0.6; put('puff', A)

# ------------------------------------------------------------------ explosion
if want('boom'):
    F = raw('Explosion02HD'); S = 409; A = np.zeros((2048, 2048, 4), np.float32)
    for i in range(25): q = F[i].copy(); A[i // 5 * S:i // 5 * S + S, i % 5 * S:i % 5 * S + S] = q
    put('boom', A)

# ------------------------------------------------------------------ muzzle flashes: burning gas (fireball frames) squeezed into jets
if want('flash'):
    S = 256; g = [lin(f[..., :3]).mean(-1) for f in raw('FireBall04')]; b = [lin(f[..., :3]).mean(-1) for f in raw('FireBall03')]; g = [v / np.percentile(v, 99.5) for v in g]; b = [v / np.percentile(v, 99.5) for v in b]
    Y, X = np.meshgrid((np.arange(S) + 0.5) / S * 2 - 1, (np.arange(S) + 0.5) / S * 2 - 1, indexing='ij'); R = np.random.default_rng(12)
    def tex(T, u, v): u = np.clip((u * 0.5 + 0.5) * (S - 1), 0, S - 1.001); v = np.clip((v * 0.5 + 0.5) * (S - 1), 0, S - 1.001); x0, y0 = u.astype(int), v.astype(int); fx, fy = u - x0, v - y0; return (T[y0, x0] * (1 - fx) + T[y0, x0 + 1] * fx) * (1 - fy) + (T[y0 + 1, x0] * (1 - fx) + T[y0 + 1, x0 + 1] * fx) * fy
    def jet(ox, oy, ang, L, W, T, core=1.0, belly=0.42):   # one tongue of flame from (ox, oy): L long, W wide
        c, s = np.cos(ang), np.sin(ang); u = ((X - ox) * c + (Y - oy) * s) / L; v = (-(X - ox) * s + (Y - oy) * c); w = W * np.clip(u, 0, 1) ** 0.42 * np.clip(1 - u, 0, 1) ** 0.75 / (belly ** 0.42 * (1 - belly) ** 0.75) + 0.012
        q = np.abs(v) / w; body = np.exp(-(q * 1.25) ** 2.6) * ss(-0.02, 0.04, u) * (1 - ss(0.80, 1.0, u)); t = tex(T, u * 1.5 - 0.75, np.clip(v / w, -1, 1) * 0.72); hot = np.exp(-(q * 2.3) ** 2) * np.clip(1 - u * 1.25, 0, 1) ** 1.2 * core
        return body * (0.16 + 0.95 * t ** 1.15) * (1 - 0.45 * np.clip(u, 0, 1)), hot * ss(-0.02, 0.03, u)
    def colour(gas, hot):   # white-yellow core, orange gas, red rim
        t = np.clip(gas * 0.9 + hot * 1.2, 0, 2.2); c = np.stack([np.clip(t * 1.5, 0, 1), np.clip(t * 1.02 - 0.10, 0, 1) ** 1.35, np.clip(t * 0.85 - 0.42, 0, 1) ** 1.6], -1); return c * ss(0.015, 0.12, t)[..., None]
    def star(n, r0, r1, T, jitter, core):   # looking into the muzzle
        a = np.arctan2(Y, X); r = np.hypot(X, Y); th = R.uniform(0, 6.28); gas = np.zeros((S, S)); hot = np.exp(-(r / core) ** 2) * 1.5
        for k in range(n): d = th + k / n * 2 * np.pi + R.normal(0, jitter); L = R.uniform(r0, r1); g1, h1 = jet(0, 0, d, L, L * R.uniform(0.17, 0.27), T[R.integers(len(T))], 0.7, 0.36); gas = np.maximum(gas, g1 * 1.1); hot = np.maximum(hot, h1 * 0.8)
        ring = np.exp(-((r - core * 1.7) / (core * 0.9)) ** 2) * 0.5; return gas + ring * tex(T[0], X * 1.4, Y * 1.4), hot
    cells = {}
    for k in range(4):   # rifle: main tongue + gas thrown out sideways by the flash hider
        gas, hot = jet(-0.94, 0, R.normal(0, 0.03), R.uniform(1.25, 1.7), R.uniform(0.15, 0.22), g[k], 1.1, 0.34)
        for sgn in (-1, 1):
            for q in range(2): a, h = jet(-0.90, 0, sgn * R.uniform(0.55, 1.15), R.uniform(0.34, 0.66), R.uniform(0.06, 0.11), g[(k * 3 + q + 4) % len(g)], 0.6, 0.4); gas = np.maximum(gas, a); hot = np.maximum(hot, h)
        cells[k] = colour(gas, hot); gas, hot = star([5, 3, 5, 4][k], 0.50, 0.92, g, 0.16, 0.15); cells[4 + k] = colour(gas, hot)
    for k in range(2):
        gas, hot = jet(-0.94, 0, R.normal(0, 0.05), R.uniform(0.75, 1.05), R.uniform(0.20, 0.27), g[5 + k], 0.9, 0.45); a, h = jet(-0.92, 0.0, R.uniform(-0.5, 0.5), 0.5, 0.12, b[k], 0.5); cells[8 + k] = colour(np.maximum(gas, a * 0.8), np.maximum(hot, h))
        r = np.hypot(X, Y); a = np.arctan2(Y, X); rad = 0.52 + 0.10 * np.sin(a * 3 + k * 2) + 0.07 * np.sin(a * 7 + k); gas = ss(1.0, 0.25, r / rad) * (0.25 + 0.9 * tex(g[7 + k], X * 1.25, Y * 1.25)); cells[10 + k] = colour(gas, np.exp(-(r / 0.16) ** 2) * 1.3)
        gas, hot = jet(-0.94, 0, R.normal(0, 0.04), R.uniform(1.55, 1.8), R.uniform(0.34, 0.44), b[2 + k], 1.2, 0.5)
        for q in range(5): a, h = jet(-0.9, 0, R.uniform(-0.55, 0.55), R.uniform(0.7, 1.5), R.uniform(0.07, 0.15), g[(q + k * 5) % len(g)], 0.8, 0.5); gas = np.maximum(gas, a); hot = np.maximum(hot, h)
        cells[12 + k] = colour(gas * 1.1, hot); g1, h1 = star(8, 0.55, 0.95, b, 0.25, 0.26); cells[14 + k] = colour(g1 * 1.1, h1)
    put('flash', srgb(sheet(cells, 4, S, 3)))

# ------------------------------------------------------------------ marks: height fields -> colour, normal, roughness
if want('marks'):
    S = 256; Y, X = np.meshgrid((np.arange(S) + 0.5) / S * 2 - 1, (np.arange(S) + 0.5) / S * 2 - 1, indexing='ij'); rr = np.hypot(X, Y); aa = np.arctan2(Y, X); C, N = {}, {}
    def polar(seed, n=9, beta=1.6):   # smooth random radius factor around the circle, zero mean, unit-ish
        r = np.random.default_rng(seed); v = np.zeros_like(aa)
        for k in range(2, n + 2): v += np.sin(aa * k + r.uniform(0, 6.28)) * k ** (-beta / 2) * r.uniform(0.5, 1)
        return v / (v.std() + 1e-9)
    def cell(i, col, alpha, h, rough, k=46):
        alpha = alpha * ss(0.99, 0.90, np.maximum(np.abs(X), np.abs(Y))); gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(gx * gx + gy * gy + 1); C[i] = np.concatenate([srgb(np.broadcast_to(col, (S, S, 3))), alpha[..., None]], -1); N[i] = np.stack([-gx / l * 0.5 + 0.5, gy / l * 0.5 + 0.5, np.broadcast_to(rough, (S, S))], -1)
    lerp3 = lambda a, b, t: np.array(a) * (1 - t[..., None]) + np.array(b) * t[..., None]
    def chip(i, seed, light, dust, r0=0.17, r1=0.56, rough=0.95, depth=1.0):   # spalled crater of concrete / plaster / brick
        n1, n2, n3 = noise(S, 2.2, seed), noise(S, 1.2, seed + 1, 6), noise(S, 3.0, seed + 2); edge = r1 * (1 + 0.20 * polar(seed) + 0.05 * n2); hole = r0 * (1 + 0.12 * polar(seed + 5)); q = rr / edge; inside = ss(1.03, 0.93, q)
        facet = np.floor((n3 * 1.3 + polar(seed + 9, 5) * 0.6) * 2.2) / 2.2 * 0.05; bowl = -(0.30 * (1 - np.clip(q, 0, 1) ** 1.5) + facet * np.clip(1 - q, 0, 1) * 2) * inside * depth; h = bowl - 0.5 * ss(hole * 1.1, hole * 0.6, rr) + 0.012 * n2 * inside + 0.02 * np.exp(-((q - 1.06) / 0.06) ** 2)
        cr = np.zeros_like(rr); R = np.random.default_rng(seed + 20)
        for _ in range(R.integers(2, 5)): t = R.uniform(0, 6.28); L = R.uniform(0.62, 0.95); d = np.abs(np.sin(aa - t + 0.10 * np.sin(rr * 14 + R.uniform(0, 6)))) * rr; cr = np.maximum(cr, ss(0.016, 0.004, d) * (np.cos(aa - t) > 0) * ss(L, L * 0.8, rr) * (rr > edge * 0.8))
        shade = 1 + 0.10 * n1 + 0.10 * n2; col = lerp3(light, dust, ss(0.55, 1.0, q)) * shade[..., None]; col *= (1 - 0.93 * ss(hole * 1.25, hole * 0.75, rr))[..., None]; col *= (1 - 0.35 * np.clip(-facet * 9, 0, 1) * inside)[..., None]; col = col * (1 - cr[..., None]) + np.array([0.05, 0.048, 0.045]) * cr[..., None]
        halo = np.exp(-(np.clip(q - 1, 0, 9) / 0.24) ** 1.3) * (0.42 + 0.14 * n2) * (q > 1); cell(i, col, np.clip(np.maximum(inside, np.maximum(halo, cr * 0.85)), 0, 1), h - cr * 0.05, rough)
    for k in range(4): chip(k, 100 + k * 31, (0.42, 0.41, 0.39), (0.50, 0.49, 0.47), 0.15 + 0.02 * k, 0.46 + 0.05 * k); chip(4 + k, 400 + k * 37, (0.46, 0.33, 0.27), (0.55, 0.45, 0.40), 0.16, 0.40 + 0.06 * k)
    def metal(i, seed, paint):   # clean punched hole: turned-in lip, stressed ring, chipped paint
        n2 = noise(S, 1.3, seed, 4); r0 = 0.20; hole = r0 * (1 + 0.05 * polar(seed)); q = rr / hole; dent = -0.34 * np.exp(-(rr / 0.42) ** 2) + 0.12 * np.exp(-((q - 1.22) / 0.16) ** 2); lip = ss(1.45, 1.15, q); peel = r0 * (2.1 + 0.55 * polar(seed + 3, 12) + 0.16 * n2) if paint else r0 * 1.5; bare = ss(peel * 1.04, peel * 0.96, rr)
        hot = np.exp(-((rr - peel) / 0.10) ** 2) * 0.5; col = lerp3((0.30, 0.31, 0.32), (0.56, 0.57, 0.58), np.clip(lip * 0.9 + 0.12 * n2, 0, 1)); streak = np.clip(noise(S, 2.0, seed + 8), 0, 1) * 0.12; col = col * (1 - streak[..., None]); col *= (1 - 0.97 * ss(1.02, 0.86, q))[..., None]; soot = np.exp(-(np.clip(rr - hole, 0, 9) / 0.16) ** 1.2) * 0.30 * (q > 1)
        a = np.maximum(np.maximum(bare, ss(1.05, 0.9, q)), soot + (hot * 0.35 if paint else 0)); cell(i, np.where((bare > 0.5)[..., None], col, np.array([0.05, 0.048, 0.046])), np.clip(a, 0, 1), dent - 0.55 * ss(1.0, 0.8, q), np.where(bare > 0.5, 0.36, 0.8), 40)
    for k in range(4): metal(8 + k, 700 + k * 13, False); metal(12 + k, 800 + k * 17, True)
    def wood(i, seed):   # torn fibres along the grain (vertical)
        R = np.random.default_rng(seed); n = noise(S, 1.8, seed); fib = np.array([R.normal(0, 1) for _ in range(64)]); fx = np.interp((X[0] + 1) * 31.5, np.arange(64), np.convolve(fib, [0.25, 0.5, 0.25], 'same')); len_ = 0.40 + 0.20 * fx; w = 0.17 * (1 + 0.10 * polar(seed)); q = np.abs(X) / w; tear = ss(1.25, 0.85, q + (np.abs(Y) / np.clip(len_, 0.16, 0.9)) ** 2.2); hole = ss(1.05, 0.85, rr / 0.15); g = np.sin(X * 95 + 2 * n) * 0.5 + 0.5
        col = lerp3((0.40, 0.27, 0.15), (0.56, 0.42, 0.26), np.clip(g * 0.7 + 0.2 * n, 0, 1)) * (1 - 0.95 * hole)[..., None]; rim = ss(0.32, 0.12, rr) * 0.45; col *= (1 - rim)[..., None]; cell(i, col, np.clip(np.maximum(tear, hole), 0, 1), -0.16 * tear + 0.05 * tear * (g - 0.5) - 0.5 * hole, 0.92, 38)
    for k in range(4): wood(16 + k, 900 + k * 7)
    def glass(i, seed):   # star break: radial cracks, frosted centre
        R = np.random.default_rng(seed); A = np.zeros_like(rr); fr = np.exp(-(rr / 0.20) ** 2)
        for k in range(R.integers(11, 17)): t = R.uniform(0, 6.28); L = R.uniform(0.35, 0.96); b = R.uniform(-0.4, 0.4); d = np.abs(np.sin(aa - t - b * rr * 0.5)) * rr; A = np.maximum(A, ss(0.013, 0.002, d) * (np.cos(aa - t) > 0) * ss(L, L * 0.55, rr))
        for r0 in (0.30, 0.52): A = np.maximum(A, ss(0.014, 0.003, np.abs(rr - r0 * (1 + 0.10 * polar(seed + int(r0 * 10), 14)))) * (np.sin(aa * 3 + seed) > -0.2) * 0.8)
        hole = ss(0.085, 0.06, rr * (1 + 0.1 * polar(seed))); col = np.ones((S, S, 3)) * 0.80 * (1 - hole)[..., None]; cell(i, col, np.clip(np.maximum(A * 0.9, np.maximum(fr * 0.75, hole)), 0, 1), A * 0.06 - hole * 0.3, 0.25, 40)
    for k in range(4): glass(20 + k, 1000 + k * 5)
    def soil(i, seed, a0, a1, snow):   # soft crater with thrown-out crumbs
        n1, n2 = noise(S, 1.9, seed), noise(S, 0.9, seed + 1, 8); e = 0.40 * (1 + 0.16 * polar(seed)); q = rr / e; h = -0.30 * np.exp(-(q / 0.75) ** 2) + 0.13 * np.exp(-((q - 1.05) / 0.22) ** 2) + 0.03 * n2 * ss(1.9, 0.8, q); col = lerp3(a0, a1, np.clip(ss(0.2, 1.2, q) + 0.15 * n1, 0, 1)) * (1 + 0.12 * n2)[..., None]; crumbs = ss(1.35, 1.7, n2) * ss(2.3, 1.2, q); cell(i, col, np.clip(np.maximum(ss(1.5, 0.95, q + 0.10 * n2), crumbs), 0, 1) * (0.92 if snow else 0.96), h + crumbs * 0.05, 0.96)
    for k in range(4): soil(24 + k, 1100 + k * 9, (0.055, 0.042, 0.030), (0.15, 0.12, 0.085), False); soil(28 + k, 1200 + k * 9, (0.36, 0.40, 0.46), (0.72, 0.75, 0.80), True)
    # blood: 32-39 sprayed onto a wall (thrown to the right), 40-43 drops on the floor, 44-47 pools. Built at 512 from single droplets (sizes follow a power law: hundreds of specks, a few big ones), then halved
    Q = 512; yq, xq = np.meshgrid((np.arange(Q) + 0.5) / Q * 2 - 1, (np.arange(Q) + 0.5) / Q * 2 - 1, indexing='ij'); half = lambda a: a.reshape(S, 2, S, 2).mean((1, 3)); rq = np.hypot(xq, yq)
    def drop(D, T, cx, cy, r, l=1.0, t=0.0, tail=0.0):   # one stain: ellipse, drawn out to a point in the direction it flew
        L = r * l; e = L + tail * r + r + 0.01; i0, i1, j0, j1 = [int(np.clip((v + 1) / 2 * Q, 0, Q)) for v in (cy - e, cy + e, cx - e, cx + e)]
        if i1 <= i0 or j1 <= j0: return
        X_, Y_ = xq[i0:i1, j0:j1] - cx, yq[i0:i1, j0:j1] - cy; c, s_ = np.cos(t), np.sin(t); u, v = X_ * c + Y_ * s_, np.abs(-X_ * s_ + Y_ * c); w = r * np.sqrt(np.clip(1 - (u / L) ** 2, 0, 1))
        if tail: w = np.maximum(w, r * 0.45 * np.clip(1 - (u - L * 0.6) / (tail * r), 0, 1) * (u > L * 0.6))
        px = 2 / Q; m = np.clip((w - v) / px + 0.5, 0, 1); D[i0:i1, j0:j1] = np.maximum(D[i0:i1, j0:j1], m); T[i0:i1, j0:j1] = np.maximum(T[i0:i1, j0:j1], m * np.sqrt(np.clip(1 - (v / (w + 1e-6)) ** 2, 0, 1)) * min(1.0, 0.25 + r * 11))
    def stain(i, D, T, seed, wet=0.0):
        D, T = half(D), half(T); n = noise(S, 1.7, seed + 3); col = lerp3((0.23, 0.0125, 0.0095), (0.052, 0.0026, 0.0024), np.clip(T * (1 + 0.16 * n), 0, 1)); cell(i, col, D * (0.76 + 0.22 * np.clip(T * 1.6, 0, 1)), np.sqrt(np.clip(T, 0, 1)) * 0.032, 0.16 + 0.26 * (1 - T), 40)
    def blood(i, seed):
        R = np.random.default_rng(seed); D, T, F = np.zeros((Q, Q)), np.zeros((Q, Q)), np.zeros((Q, Q)); n1, n2 = noise(Q, 1.9, seed + 1, 3), noise(Q, 1.3, seed + 2, 14); ox = -0.46; lean = R.uniform(-0.25, 0.25)
        for _ in range(R.integers(26, 44)): a = R.normal(lean, 0.9); d = abs(R.normal(0, 0.115)); r = R.uniform(0.022, 0.075); F += np.exp(-((xq - ox - np.cos(a) * d * 1.7) ** 2 + (yq - np.sin(a) * d) ** 2) / r ** 2) * R.uniform(0.5, 1)
        F *= 1 + 0.30 * n1 + 0.10 * n2; D = ss(0.52, 0.60, F); T = ss(0.5, 2.4, F) * D
        for _ in range(R.integers(480, 760)):
            a = R.normal(lean, 0.46); d = (0.05 + 1.32 * R.beta(1.15, 2.1)); r = min(0.034, 0.0034 * R.pareto(1.55) + 0.0026) * (1.15 - 0.5 * d); q = np.clip(d * 1.5, 0, 1); drop(D, T, ox + np.cos(a) * d, np.sin(a) * d * 0.92, r, 1 + R.uniform(0.2, 2.4) * q, a + R.normal(0, 0.05), R.uniform(0, 5) * q)
        for _ in range(R.integers(40, 90)): a, d = R.uniform(0, 6.28), abs(R.normal(0, 0.22)); drop(D, T, ox + np.cos(a) * d, np.sin(a) * d, R.uniform(0.002, 0.009), R.uniform(1, 1.6), a)      # back spatter
        low = np.argwhere((F > 1.1) & (xq < ox + 0.3))
        for _ in range(R.integers(1, 4)):   # runs: thin where it has drained, heavier at the front, never quite straight
            if not len(low): break
            j, k = low[R.integers(len(low))]; x, y = xq[j, k], yq[j, k]; L = R.uniform(0.16, 0.60); w0 = R.uniform(0.0055, 0.0105); v = (yq - y) / L; wob = 0.012 * np.interp(yq[:, 0], np.linspace(-1, 1, 24), R.normal(0, 1, 24))[:, None]; w = w0 * (0.75 + 0.5 * np.clip(v, 0, 1) + 0.22 * np.interp(yq[:, 0], np.linspace(-1, 1, 60), R.normal(0, 1, 60))[:, None]) * np.sqrt(np.clip((1 - v) * 14, 0, 1)); m = np.clip((w - np.abs(xq - x - wob * np.clip(v * 4, 0, 1))) * Q / 2 + 0.5, 0, 1) * (v > 0) * (v < 1); D = np.maximum(D, m * 0.92); T = np.maximum(T, m * (0.22 + 0.55 * np.clip(v, 0, 1) ** 3))
        stain(i, D, T, seed)
    def floor(i, seed):   # drops that fell: round, a crown of fine spines around the bigger ones, a few run together
        R = np.random.default_rng(seed); D, T = np.zeros((Q, Q)), np.zeros((Q, Q)); a0 = R.uniform(0, 6.28); C2 = [(R.normal(0, 0.24), R.normal(0, 0.24)) for _ in range(4)]
        for q in range(R.integers(90, 160)):
            cx, cy = C2[R.integers(4)]; k = R.normal(0, 0.30, 2); x, y = cx + k[0] * 1.2, cy + k[1] * 0.8; x, y = x * np.cos(a0) - y * np.sin(a0), x * np.sin(a0) + y * np.cos(a0); r = min(0.085, 0.006 * R.pareto(1.25) + 0.004)
            if max(abs(x), abs(y)) > 0.92: continue
            drop(D, T, x, y, r, R.uniform(1, 1.18), R.uniform(0, 6.28))
            if r > 0.022:
                for _ in range(int(R.integers(9, 26))): t = R.uniform(0, 6.28); drop(D, T, x + np.cos(t) * r * 0.96, y + np.sin(t) * r * 0.96, r * R.uniform(0.04, 0.10), R.uniform(1, 2.6), t, R.uniform(0, 3))
                for _ in range(int(R.integers(2, 9))): t, d = R.uniform(0, 6.28), r * R.uniform(1.25, 2.6); drop(D, T, x + np.cos(t) * d, y + np.sin(t) * d, r * R.uniform(0.03, 0.09), R.uniform(1, 2), t)
        stain(i, D, T, seed)
    def pool(i, seed):   # what gathers under a body: lobes that ran together, thick and nearly black, only the last few millimetres are thin enough to be red; fills the cell
        R = np.random.default_rng(seed); n1, n2 = noise(Q, 2.7, seed + 1, 2), noise(Q, 2.0, seed + 2, 10); F = np.exp(-(rq / 0.44) ** 2) * 1.15; a0 = R.uniform(0, 6.28)
        for q in range(9): a = a0 + q * 0.7 + R.uniform(-0.3, 0.3); d = R.uniform(0.26, 0.62); F = F + R.uniform(0.6, 1.05) * np.exp(-((xq - np.cos(a) * d) ** 2 + (yq - np.sin(a) * d) ** 2) / R.uniform(0.12, 0.27) ** 2)
        F = (F + 0.060 * n1 + 0.012 * n2) * ss(0.97, 0.80, rq); q = F / 0.46; D = ss(0.975, 1.02, q); T = D * (0.34 + 0.66 * ss(0.98, 1.28, q))
        for _ in range(R.integers(8, 20)): t, d = R.uniform(0, 6.28), R.uniform(0.66, 0.93); drop(D, T, np.cos(t) * d, np.sin(t) * d, R.uniform(0.004, 0.018), R.uniform(1, 1.3), t)
        D, T = half(D), half(T); n = noise(S, 2.2, seed + 5); col = lerp3((0.150, 0.0075, 0.0060), (0.036, 0.0016, 0.0016), np.clip(T * (1 + 0.05 * n), 0, 1)); cell(i, col, D * (0.90 + 0.095 * T), np.sqrt(np.clip(T, 0, 1)) * 0.03, 0.10 + 0.2 * (1 - T), 40)
    for k in range(8): blood(32 + k, 1300 + k * 3)
    for k in range(4): floor(40 + k, 1400 + k * 3); pool(44 + k, 1450 + k * 7)
    def cut(i, seed, wide):   # blade cut / glancing gouge, along x
        n = noise(S, 1.4, seed, 5); L = 0.86; w = (0.022 if not wide else 0.075) * np.clip(1 - (np.abs(X) / L) ** 2.2, 0, 1) * (1 + 0.35 * n * (1 if wide else 0.3)); y = Y - 0.05 * np.sin(X * 2 + seed); q = np.abs(y) / np.maximum(w, 1e-4); a = ss(1.15, 0.85, q) * (np.abs(X) < L); halo = ss(3.2, 1.0, q) * 0.45 * (np.abs(X) < L); col = lerp3((0.05, 0.05, 0.05) if not wide else (0.34, 0.33, 0.32), (0.55, 0.54, 0.52), np.clip(q * 0.8 + 0.2 * n, 0, 1)); cell(i, col, np.clip(np.maximum(a, halo * (0.6 + 0.4 * n)), 0, 1), -0.18 * a, 0.8, 34)
    for k in range(4): cut(48 + k, 1500 + k, False); cut(52 + k, 1600 + k, True)
    def burn(i, seed):   # soot thrown outwards in soft tongues, ash grey in the middle
        n1, n2, n3 = noise(S, 2.4, seed), noise(S, 1.1, seed + 1, 5), noise(S, 1.8, seed + 4, 2); ray = blur(polar(seed + 2, 18, 1.5), 2.5); e = np.clip(0.50 * (1 + 0.15 * ray + 0.13 * n1), 0.12, 0.8); q = rr / e; a = np.exp(-(q / 1.08) ** 3.2) * (0.80 + 0.12 * n3) + np.exp(-(rr / 0.62) ** 2) * 0.22 * (0.7 + 0.3 * n3)
        crumbs = ss(1.7, 2.1, n2) * ss(0.95, 0.4, rr) * 0.7; col = lerp3((0.105, 0.098, 0.088), (0.020, 0.018, 0.016), ss(0.10, 0.62, q + 0.10 * n3)); cell(i, col, np.clip(np.maximum(a, crumbs), 0, 0.94), 0.015 * n2 * ss(1.2, 0.6, q) - 0.06 * np.exp(-(q / 0.5) ** 2), 0.97)
    for k in range(8): burn(56 + k, 1700 + k * 5)
    c, n = sheet(C, 8, S, 4), sheet(N, 8, S, 3); n[..., :2][c[..., 3] < 0.004] = 0.5
    for i, q in C.items():   # colour runs on under the transparent part (no dark fringe in the mip levels)
        y, x = i // 8 * S, i % 8 * S; al = q[..., 3:4]; m = (q[..., :3] * al).sum((0, 1)) / max(1e-6, al.sum()); k = ss(0.0, 0.12, al); c[y:y + S, x:x + S, :3] = q[..., :3] * k + m * (1 - k)
    put('marks_c', c); put('marks_n', n)
