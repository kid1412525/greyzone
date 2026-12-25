"""灰沢ダム: interior finishes (ceiling boards, wall boards, papers, tiles …) → one atlas, two steps:
    1. <python with numpy>  tools/blender/dam_finish.py proc WORKDIR             procedural cells (raw RGB: colour, normal.xy + roughness)
    2. <python with Pillow> tools/blender/dam_finish.py pack WORKDIR ACGDIR OUT   + photographed cells (ambientCG, CC0) → finish_c.webp, finish_n.webp
    3. <python with Pillow> tools/blender/dam_finish.py patch WORKDIR OUT lino terrazzo   redraws single procedural cells in the atlas that is there
Cells are 512 px and tile inside themselves; dam-finish.js knows how many metres each one covers. The colours are kept near
neutral: the vertex colour of a wall is its paint."""
import sys, os
N = 512; COLS, ROWS = 4, 5
CELLS = ['jip', 'acou', 'veneer', 'board', 'paint', 'peel', 'juraku', 'paper', 'panel', 'prefab', 'tile', 'soot', 'terrazzo', 'lino', 'fusuma', 'carpet', 'sack', 'peg', 'char', 'mold']


def proc(out):
    import numpy as np
    os.makedirs(out, exist_ok=True); X, Y = np.meshgrid(np.arange(N), np.arange(N))

    def noise(px, py, seed, octs=4, gain=0.55):
        """periodic value noise, px × py cells per tile, 0..1 (mean .5)"""
        rs = np.random.RandomState(seed); acc = np.zeros((N, N)); amp = tot = 1.0; tot = 0
        for o in range(octs):
            a, b = min(N, px << o), min(N, py << o); L = rs.rand(b, a); fx, fy = X / N * a, Y / N * b; i, j = fx.astype(int) % a, fy.astype(int) % b; u, v = fx % 1, fy % 1; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
            acc += amp * ((L[j, i] * (1 - u) + L[j, (i + 1) % a] * u) * (1 - v) + (L[(j + 1) % b, i] * (1 - u) + L[(j + 1) % b, (i + 1) % a] * u) * v); tot += amp; amp *= gain
        return acc / tot

    ss = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))

    def save(name, col, h, rough, k=1.0):
        """col: H×W×3 sRGB 0..255; h: height in px units; rough 0..1"""
        gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * k; l = np.sqrt(gx * gx + gy * gy + 1)
        n = np.stack([(-gx / l * 0.5 + 0.5) * 255, (gy / l * 0.5 + 0.5) * 255, np.broadcast_to(rough, (N, N)) * 255], -1)      # GL: +y up in the image
        for t, a in (('c', col), ('n', n)): np.clip(a + 0.5, 0, 255).astype(np.uint8).tofile(f'{out}/{name}_{t}.rgb')

    lo, mid, fine = noise(3, 3, 1), noise(11, 11, 2), noise(60, 60, 3, 3); white = np.random.RandomState(9).rand(N, N)
    rgb = lambda c, v: np.stack([v * c[0], v * c[1], v * c[2]], -1)

    # gypsum ceiling board with "worm holes", 455 × 910 mm, half-offset courses
    rs = np.random.RandomState(5); hole = np.zeros((N, N))
    for _ in range(5200):
        x, y, a, l = rs.rand() * N, rs.rand() * N, rs.rand() * 3.14, rs.randint(1, 5)
        for t in range(l): hole[int(y + np.sin(a) * t) % N, int(x + np.cos(a) * t) % N] = 1; a += (rs.rand() - 0.5) * 1.2
    row = Y // 128; xo = (X + (row % 2) * 128) % 256; ex = np.minimum(xo, 256 - xo); ey = np.minimum(Y % 128, 128 - Y % 128); edge = np.minimum(ex, ey); hole *= edge > 5
    tone = np.random.RandomState(6).rand(4, 4)[row, ((X + (row % 2) * 128) // 256) % 2] ; jo = ss(2.4, 0.4, edge)
    v = (0.93 + 0.035 * tone + 0.05 * (lo - 0.5) + 0.03 * (fine - 0.5)) * (1 - 0.5 * hole) * (1 - 0.42 * jo); st = ss(0.62, 0.78, lo) * 0.10
    save('jip', np.stack([v * 236 * (1 - st * 0.4), v * 233 * (1 - st * 0.9), v * 222 * (1 - st * 1.9)], -1), -hole * 1.5 - jo * 2.2, 0.9)
    # perforated acoustic tiles 300 mm
    t = (X * 6 / N) % 1, (Y * 6 / N) % 1; e = np.minimum(np.minimum(t[0], 1 - t[0]), np.minimum(t[1], 1 - t[1])) * N / 6; u, w = (t[0] * 13) % 1 - 0.5, (t[1] * 13) % 1 - 0.5
    ins = (t[0] > 1 / 13) & (t[0] < 12 / 13) & (t[1] > 1 / 13) & (t[1] < 12 / 13); hole = ss(0.36, 0.2, np.sqrt(u * u + w * w)) * ins; jo = ss(2.2, 0.5, e); tone = np.random.RandomState(7).rand(6, 6)[(Y * 6 // N), (X * 6 // N)]
    v = (0.92 + 0.05 * tone + 0.06 * (lo - 0.5) + 0.03 * (fine - 0.5)) * (1 - 0.66 * hole) * (1 - 0.4 * jo); save('acou', rgb((226, 222, 208), v), -hole * 1.4 - jo * 2.0, 0.92)
    # wood: grain along v
    def grain(seed, boards, arch):
        b = (X * boards // N); o = np.random.RandomState(seed).rand(boards, 4); g = noise(48, 2, seed, 4, 0.6); g2 = noise(110, 3, seed + 1, 3, 0.6); xl = (X * boards / N) % 1 - 0.5; c = o[b, 0] - 0.5
        ring = np.sin(((xl - c * 0.5) ** 2 * arch + (Y / N - o[b, 1]) * 2.0 * np.round(o[b, 2] * 2 - 1) * 0 + g * 1.5) * 34) * 0.5 + 0.5; return 0.55 * g + 0.25 * g2 + 0.2 * ring, o[b, 3], np.minimum((xl + 0.5), 0.5 - xl) * N / boards
    g, tn, e = grain(21, 4, 2.4); jo = ss(2.6, 1.0, e); v = (0.8 + 0.3 * (g - 0.5) + 0.08 * tn + 0.05 * (lo - 0.5)) * (1 - 0.72 * jo); save('veneer', np.stack([v * 214, v * 178 * (1 - 0.06 * g), v * 132 * (1 - 0.16 * g)], -1), -jo * 2.5 + g * 0.4, 0.62)
    # printed plywood with V grooves at irregular distances, two sheets of 910 mm
    g, _, _ = grain(31, 7, 3.0); cuts = [0, 28, 72, 100, 146, 190, 222, 256, 284, 328, 356, 402, 446, 478, 512]; e = np.min([np.abs(X - q) for q in cuts], 0); b = np.searchsorted(cuts, X, 'right'); tn = np.random.RandomState(8).rand(16)[b]; jo = ss(1.9, 0.4, e)
    v = (0.78 + 0.36 * (g - 0.5) + 0.12 * tn + 0.06 * (lo - 0.5)) * (1 - 0.66 * jo); save('panel', np.stack([v * 178, v * 126 * (1 - 0.05 * g), v * 78 * (1 - 0.12 * g)], -1), -jo * 2.0 + g * 0.2, 0.4 + 0.12 * mid)
    # steel sandwich panel: shallow ribs every 75 mm, cover strip every 900 mm with screws
    q = X % 256; rib = ss(0, 3, np.abs((q % 21.33) - 10.66) - 6.2); strip = (q < 12); sc = strip * ss(2.6, 1.6, np.hypot(q - 6, (Y % 64) - 32)); v = 0.93 + 0.05 * (lo - 0.5) + 0.03 * (fine - 0.5) - 0.05 * rib * ~strip; v = v * (1 - 0.25 * (np.abs(q - 12) < 1.2)) * (1 - 0.35 * sc); ru = ss(0.7, 0.86, noise(18, 3, 44)) * 0.25 * strip
    save('prefab', np.stack([v * 230 * (1 - 0.2 * ru), v * 226 * (1 - 0.7 * ru), v * 208 * (1 - 1.2 * ru)], -1), -1.2 * rib * ~strip + 2.0 * strip + sc, 0.5 + 0.2 * mid)
    # vinyl floor tiles, 303 mm (6 × 6 in 1.818 m): marbled, laid a quarter turn apart, no two quite the same; dull from shoes, edges dark with old wax, some corners gone
    T = 6; q = N / T; tx, ty = (X / q).astype(int), (Y / q).astype(int); fx, fy = X - tx * q, Y - ty * q; e = np.minimum(np.minimum(fx, q - fx), np.minimum(fy, q - fy)); rs = np.random.RandomState(53); tn = rs.rand(T, T)[ty, tx]; quarter = (tx + ty) % 2 == 0
    m1, m2, m3 = noise(7, 46, 51, 4, 0.62), noise(46, 7, 51, 4, 0.62), noise(34, 34, 54, 3, 0.6); marb = np.where(quarter, m1, m2); vein = ss(0.6, 0.74, marb) - 0.8 * ss(0.4, 0.28, marb); wear = noise(3, 3, 57, 5, 0.6); sc = np.zeros((N, N))
    for _ in range(120):
        x, y, a, l, bend = rs.rand() * N, rs.rand() * N, rs.rand() * 6.28, rs.randint(8, 60), (rs.rand() - 0.5) * 0.05; k = 0.3 + rs.rand() * 0.7
        for t in range(l): a += bend; x += np.cos(a); y += np.sin(a); sc[int(y) % N, int(x) % N] = max(sc[int(y) % N, int(x) % N], k * min(1, (l - t) / 8))
    jo = ss(1.7, 0.5, e); wax = np.exp(-e / 5.0) * (0.35 + 0.65 * ss(0.4, 0.62, noise(5, 5, 58, 4))); gone = np.zeros((N, N))
    for i, j, cx, cy, r in ((3, 4, 1, 1, 12),): d = (np.abs(X - (i + cx) * q) + np.abs(Y - (j + cy) * q)) + 5 * (noise(40, 40, 60, 3) - 0.5); gone = np.maximum(gone, ((d < r) & (tx == i) & (ty == j)) * 1.0)
    v = (0.80 + 0.07 * (tn - 0.5) + 0.10 * vein + 0.09 * (m3 - 0.5) + 0.10 * (wear - 0.5) + 0.05 * sc * (rs.rand(N, N) > 0.3)) * (1 - 0.34 * jo) * (1 - 0.2 * wax) * (1 - 0.09 * sc); c = np.stack([v * 206, v * 200 * (1 - 0.01 * vein), v * 178 * (1 - 0.05 * wax)], -1)
    g = gone[..., None]; c = c * (1 - g) + np.stack([58 + 26 * fine, 50 + 24 * fine, 40 + 20 * fine], -1) * g; save('lino', c, -0.9 * jo - 1.5 * gone + 0.1 * fine - 0.2 * sc, np.clip(0.4 + 0.2 * (wear - 0.5) + 0.16 * wax + 0.25 * sc + 0.5 * gone + 0.1 * (fine - 0.5), 0, 1))
    # terrazzo ground smooth: marble chips of 5–15 mm in grey cement, brass strip round every field of 1.2 m
    rs = np.random.RandomState(61); K = 5200; px, py = rs.rand(K) * N, rs.rand(K) * N; F1, F2, I = np.full((N, N), 1e9), np.full((N, N), 1e9), np.zeros((N, N), int); R = 17; o = np.arange(-R, R + 1); wt = 0.72 + rs.rand(K) ** 1.6 * 1.0
    for k in range(K):
        xs, ys = (int(px[k]) + o), (int(py[k]) + o); d = np.maximum(np.abs(xs[None] - px[k]) * 0.92 + np.abs(ys[:, None] - py[k]) * 0.28, np.hypot(xs[None] - px[k], ys[:, None] - py[k])) / wt[k]; ix = np.ix_(ys % N, xs % N); f1, f2, i1 = F1[ix], F2[ix], I[ix]
        n1 = d < f1; F2[ix] = np.where(n1, f1, np.minimum(f2, d)); F1[ix] = np.where(n1, d, f1); I[ix] = np.where(n1, k, i1)
    pal = np.array([[214, 210, 200], [198, 193, 182], [176, 172, 163], [146, 143, 137], [108, 106, 102], [70, 69, 67], [168, 146, 118]]); pc = rs.choice(7, K, p=[0.2, 0.22, 0.2, 0.15, 0.1, 0.06, 0.07]); here = rs.rand(K) < 0.8
    chip = ss(0.35, 1.15, F2 - F1) * here[I]; cem = np.stack([178 + 26 * (fine - 0.5), 175 + 26 * (fine - 0.5), 167 + 26 * (fine - 0.5)], -1); col = pal[pc[I]] * (0.94 + 0.12 * rs.rand(K)[I])[..., None]; c = cem * (1 - chip[..., None]) + col * chip[..., None]
    dirt = ss(0.42, 0.7, noise(4, 4, 63, 5, 0.6)); c = c * (1 - 0.09 * dirt[..., None] * np.array([0.8, 1.0, 1.25])) ; e = np.minimum(np.minimum(X, N - 1 - X), np.minimum(Y, N - 1 - Y)); st = ss(3.6, 2.4, e); soil = ss(9, 4, e) * (1 - st); c = c * (1 - 0.16 * soil[..., None]); c = c * (1 - st[..., None]) + np.array([142, 124, 88]) * (0.9 + 0.2 * fine)[..., None] * st[..., None]
    save('terrazzo', c, -0.1 * (1 - chip) * fine, np.clip(0.3 + 0.2 * dirt + 0.05 * (1 - chip) + 0.2 * soil, 0, 1))
    # fusuma (one sliding door, 0.9 × 1.8 m squeezed into the cell): paper, mist bands, lacquered frame, finger pull
    fr = np.minimum(np.minimum(X, N - 1 - X) / 2.0, np.minimum(Y, N - 1 - Y)) < 5.6; band = ss(0.52, 0.62, noise(2, 9, 61, 3) + 0.10 * np.sin(Y / N * 12.6)); pd = np.hypot((X - 50) / 2.0, Y - 262); pull = ss(9.5, 8.5, pd); rim = ss(2, 0.6, np.abs(pd - 8.6)); fl = ss(0.80, 0.86, noise(26, 14, 62, 2)) * band
    v = 0.93 + 0.05 * (lo - 0.5) + 0.05 * (fine - 0.5) - 0.045 * band; c = np.stack([v * 226, v * 216 * (1 - 0.02 * band), v * 188 * (1 - 0.06 * band)], -1); c = c * (1 - 0.12 * fl[..., None]); c[fr] = (30, 26, 24); c = c * (1 - pull[..., None] * 0.62); c += rim[..., None] * 60; save('fusuma', c, fr * 3.0 - pull * 2 + rim * 2 + fine * 0.3, np.where(fr, 0.35, 0.93))
    # soot after a fire: v = the whole height of the wall (top of the image = ceiling)
    h = 1 - Y / N; n1 = noise(5, 3, 71); n2 = noise(14, 7, 72); k = ss(0.12, 0.62, h + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.22); ash = ss(0.6, 0.75, n2) * k; v = (0.8 + 0.12 * (fine - 0.5) + 0.1 * (mid - 0.5)) * (1 - k * 0.93) + ash * 0.05; fl = ss(0.66, 0.7, noise(9, 9, 73)) * ss(0.45, 0.7, h); v = v * (1 - fl) + fl * (0.3 + 0.16 * mid)
    save('soot', np.stack([v * 214, v * (206 - 14 * k), v * (188 - 24 * k)], -1), -fl * 2 + fine * 0.8, 0.96)
    # pegboard
    d = np.hypot((X % 16) - 8, (Y % 16) - 8); hole = ss(2.6, 1.6, d); v = (0.85 + 0.08 * (lo - 0.5) + 0.06 * (fine - 0.5)) * (1 - 0.8 * hole); save('peg', np.stack([v * 184, v * 148, v * 104], -1), -hole * 2, 0.75)
    # charred wood: alligator pattern
    a, b = noise(20, 7, 81, 2), noise(20, 7, 82, 2); cr = np.minimum(np.abs(np.sin((X / N * 14 + a * 1.6) * 3.14159)), np.abs(np.sin((Y / N * 9 + b * 1.4 + (X * 14 // N) * 0.37) * 3.14159))); k = ss(0.0, 0.34, cr); v = 0.10 + 0.09 * k + 0.05 * fine + 0.05 * ss(0.7, 0.8, mid); save('char', np.stack([v * 255, v * 246, v * 236], -1), k * 3 + fine, 0.55 + 0.35 * fine)
    for t in ('noiseA', 'noiseB'): (np.clip(noise(*(4, 4, 91) if t == 'noiseA' else (17, 17, 92)), 0, 1) * 255).astype(np.uint8).tofile(f'{out}/{t}.gray')
    print('ok', len(os.listdir(out)))

    # black mould: grey veils with brown tide marks (a multiply layer) and colonies of small specks where the damp sits (colour + alpha)
    rs = np.random.RandomState(77); F = 0.62 * noise(5, 5, 8, 5) + 0.38 * noise(2, 2, 61, 5); damp = ss(0.5, 0.66, F) * (0.18 + 0.82 * ss(0.38, 0.62, noise(16, 16, 41))); veil = ss(0.44, 0.68, F)[..., None]
    mul = (1 - 0.17 * veil) * (1 - veil * np.array([0, 0, 0.05])); G = F + 0.05 * (noise(14, 14, 91, 3) - 0.5); br = ss(0.35, 0.6, noise(5, 5, 203, 5))
    for lv, k in ((0.485, 0.3), (0.52, 0.18)): mul = mul * (1 - (np.exp(-((G - lv) / 0.0065) ** 2) * br * k)[..., None] * np.array([0.24, 0.36, 0.52]))
    A = np.zeros((N, N)); C = np.zeros((N, N, 3)); cols = np.array([[34, 38, 31], [52, 54, 42], [28, 29, 27], [66, 62, 46]], float)
    for _ in range(210000):
        x, y = rs.rand(2) * N; d = damp[int(y), int(x)]
        if rs.rand() > d ** 1.5 * 0.5 + 0.0006: continue
        r = 0.45 + rs.exponential(0.5) + (rs.rand() < 0.03) * rs.rand() * 2.4 * d; a = (0.14 + 0.42 * rs.rand()) * (0.5 + 0.5 * d); R = int(r + 3); xs, ys = np.arange(int(x) - R, int(x) + R + 1), np.arange(int(y) - R, int(y) + R + 1)
        m = a * np.clip((r + 0.7 - np.hypot(xs[None] - x, (ys[:, None] - y) * (0.85 + 0.3 * rs.rand()))) / 1.2, 0, 1); ix = np.ix_(ys % N, xs % N); C[ix] = C[ix] * (1 - m[..., None]) + cols[rs.randint(4)] * m[..., None]; A[ix] = A[ix] * (1 - m) + m
    (np.clip(mul, 0, 1) * 255).astype(np.uint8).tofile(f'{out}/mold_m.rgb'); np.clip(C / np.maximum(A, 1e-4)[..., None], 0, 255).astype(np.uint8).tofile(f'{out}/mold_k.rgb'); (np.clip(A, 0, 1) * 255).astype(np.uint8).tofile(f'{out}/mold_a.gray')


def pack(src, acg, dst):
    from PIL import Image, ImageChops, ImageOps, ImageFilter
    A = Image.new('RGB', (N * COLS, N * ROWS)); B = Image.new('RGB', A.size, (128, 128, 230)); os.makedirs(dst, exist_ok=True)
    raw = lambda n: Image.frombytes('RGB', (N, N), open(f'{src}/{n}.rgb', 'rb').read()); gray = lambda n: Image.frombytes('L', (N, N), open(f'{src}/{n}.gray', 'rb').read())

    def photo(asset, mean, sat=0.4, crop=1.0, con=1.0, nk=1.0):
        """1K set → cell: colour (× occlusion) brought to a mean value, normal, roughness. crop = part of the image used (tiles only if 1)"""
        b = f'{acg}/{asset}/{asset}_1K-JPG_'; im = Image.open(b + 'Color.jpg').convert('RGB'); s = int(im.width * crop); im = im.crop((0, 0, s, s)).resize((N, N), Image.LANCZOS)
        if os.path.exists(b + 'AmbientOcclusion.jpg'): ao = Image.open(b + 'AmbientOcclusion.jpg').convert('L').crop((0, 0, s, s)).resize((N, N), Image.LANCZOS).point(lambda v: int(110 + v * 145 / 255)); im = ImageChops.multiply(im, Image.merge('RGB', [ao] * 3))
        g = im.convert('L'); m = sum(i * c for i, c in enumerate(g.histogram())) / (N * N); im = Image.blend(Image.merge('RGB', [g] * 3), im, sat); im = im.point(lambda v: max(0, min(255, int((v - m) * con + mean))))
        n = Image.open(b + 'NormalGL.jpg').convert('RGB').crop((0, 0, s, s)).resize((N, N), Image.LANCZOS); x, y, _ = n.split(); f = lambda c: c.point(lambda v: max(0, min(255, int((v - 128) * nk + 128)))); r = Image.open(b + 'Roughness.jpg').convert('L').crop((0, 0, s, s)).resize((N, N), Image.LANCZOS)
        return im, Image.merge('RGB', (f(x), f(y), r))
    nA, nB = gray('noiseA'), gray('noiseB')
    P = {'paint': lambda: photo('Plaster001', 222, 0.2, 1, 0.8, 0.7), 'peel': lambda: photo('PaintedPlaster015', 206, 0.7, 1, 1.15), 'juraku': lambda: photo('Plaster003', 196, 0.3, 1, 1.5, 1.3), 'board': lambda: photo('Planks010', 214, 0.2, 1, 0.9),
         'tile': lambda: photo('Tiles133C', 208, 0.6), 'carpet': lambda: photo('Carpet012', 186, 0.1, 1, 1.4), 'sack': lambda: photo('Fabric028', 178, 0.35, 1, 1.2, 1.4)}
    for i, name in enumerate(CELLS):
        x, y = (i % COLS) * N, (i // COLS) * N
        if name in P: c, n = P[name]()
        elif name == 'paper':      # a small woven-diamond print on old wallpaper, damp at places
            c, n = photo('Wallpaper001C', 224, 0.4, 1, 1.0); from PIL import ImageDraw; pt = Image.new('L', (N * 2, N * 2), 255); d = ImageDraw.Draw(pt); s = 64
            for j in range(N * 2 // s + 1):
                for k in range(N * 2 // s + 1):
                    ox, oy = k * s + (j % 2) * s // 2, j * s
                    for r in (9, 4): d.polygon([(ox, oy - r * 1.5), (ox + r, oy), (ox, oy + r * 1.5), (ox - r, oy)], outline=205)
                    for a, b in ((-15, 0), (15, 0), (0, -21), (0, 21)): d.ellipse((ox + a - 2, oy + b - 2, ox + a + 2, oy + b + 2), fill=212)
            c = ImageChops.multiply(c, Image.merge('RGB', [pt.resize((N, N), Image.LANCZOS)] * 3))
        elif name == 'mold':
            c, n = photo('Plaster001', 222, 0.2, 1, 0.8, 0.7); c = Image.composite(raw('mold_k'), ImageChops.multiply(c, raw('mold_m')), gray('mold_a'))
        else: c, n = raw(name + '_c'), raw(name + '_n')
        A.paste(c, (x, y)); B.paste(n, (x, y))
    A.save(dst + '/finish_c.webp', quality=84, method=6); B.save(dst + '/finish_n.webp', quality=86, method=6)
    A.resize((A.width // 2, A.height // 2)).save(src + '/preview.jpg', quality=84); print([os.path.getsize(f'{dst}/finish_{t}.webp') // 1024 for t in 'cn'])


def patch(src, dst, *names):
    """redraw single procedural cells of the finished atlas (the photographs are not needed)"""
    from PIL import Image
    A, B = (Image.open(f'{dst}/finish_{t}.webp').convert('RGB') for t in 'cn')
    for name in names:
        i = CELLS.index(name); at = ((i % COLS) * N, (i // COLS) * N)
        for t, im in (('c', A), ('n', B)): im.paste(Image.frombytes('RGB', (N, N), open(f'{src}/{name}_{t}.rgb', 'rb').read()), at)
    A.save(dst + '/finish_c.webp', quality=88, method=6); B.save(dst + '/finish_n.webp', quality=88, method=6); print([os.path.getsize(f'{dst}/finish_{t}.webp') // 1024 for t in 'cn'])


if __name__ == '__main__': {'proc': proc, 'pack': pack, 'patch': patch}[sys.argv[1]](*sys.argv[2:])
