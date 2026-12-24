"""Second sheet of the self-made gear: high-visibility vest, sewn-on patches, torn cloth, fur, dry grass, burlap, scarred armour, welding mask, canvas, laced boot, rope, wood (alpha = shape).
    python3.13 tools/chars/kit.py OUTDIR      (numpy: run with Blender's python; OUTDIR/kit_text.pgm = lettering, drawn by textures.py kittext)
Writes OUTDIR/kit_c.png (RGBA) and kit_n.png (normal X | normal Y | roughness | metal). Neutral cloth has the mean 0.25 (linear) and is tinted in the game. CELLS: x0, y0, x1, y1 in pixels of 1024, the same numbers as KIT in gear.mjs."""
import sys, os, zlib, struct
import numpy as np
O = sys.argv[1]; N = 1024
CELLS = dict(hvF=(0, 0, 300, 400), hvB=(300, 0, 600, 400), patch=(600, 0, 760, 110), patchL=(760, 0, 1024, 110), rag=(600, 110, 1024, 400), fur=(0, 400, 340, 620), grass=(340, 400, 620, 620), jute=(620, 400, 820, 620), plate=(820, 400, 1024, 620), canvas=(0, 620, 512, 1024), boot=(512, 620, 700, 860), rope=(512, 860, 700, 900), wood=(512, 900, 560, 1024), visor=(560, 900, 606, 1024), web=(606, 900, 700, 962), iron=(606, 962, 700, 1024), weld=(700, 620, 1024, 1024))
def noise(b, seed, lo=0, hi=1e9, n=N):
    r = np.random.default_rng(seed); fy = np.fft.fftfreq(n)[:, None] * n; fx = np.fft.rfftfreq(n)[None] * n; f = np.hypot(fx, fy); f[0, 0] = 1; a = f ** (-b / 2) * (f >= lo) * (f <= hi); a[0, 0] = 0; q = np.fft.irfft2(a * np.exp(2j * np.pi * r.random(a.shape)), s=(n, n)); return q / q.std()
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
C = np.full((N, N, 3), 0.25); A = np.ones((N, N)); H = np.zeros((N, N)); R = np.full((N, N), 0.86); M = np.zeros((N, N))
low, mid, fine, grit = noise(2.4, 1, 1), noise(1.6, 2, 8), noise(0.6, 3, 60), noise(0.1, 4, 150)
soft, blob = noise(3.0, 5, 2, 26), noise(1.5, 6, 5, 110)   # soft = folds of cloth, blob = edges of flaking paint
def cell(k):
    a = CELLS[k]; s = np.s_[a[1]:a[3], a[0]:a[2]]; h, w = a[3] - a[1], a[2] - a[0]; v, u = np.mgrid[0:h, 0:w]; return s, (u + 0.5) / w, (v + 0.5) / h, w, h
G = lambda x, w: np.exp(-(x / w) ** 2)
twill = lambda s: 0.5 + 0.5 * np.sin((np.mgrid[0:N, 0:N].sum(0)[s]) * 2.09)
rgb = lambda *c: np.array(c)
def over(c, col, m): return c * (1 - m[..., None]) + np.asarray(col) * m[..., None]
text = None
p = os.path.join(O, 'kit_text.pgm')
if os.path.exists(p):
    b = open(p, 'rb').read(); hd = b.split(b'\n', 3); w, h = map(int, hd[1].split()); text = np.frombuffer(hd[3], np.uint8).reshape(h, w) / 255.0

# ---- high-visibility vest: lime mesh, reflecting tape, navy panels with the word 警備
for k in ('hvF', 'hvB'):
    s, u, v, w, h = cell(k); mesh = 0.5 + 0.5 * np.sin(u * w * 1.9) * np.sin(v * h * 1.9); c = np.ones((h, w, 3)) * rgb(0.50, 0.565, 0.050) * (0.86 + 0.16 * mesh + 0.05 * mid[s])[..., None]; hh = 0.35 * mesh; r = np.full((h, w), 0.9); m = np.zeros((h, w))
    def tape(d, half):   # 5 cm tape: glass beads in a fine honeycomb, scuffed
        global c, hh, r, m
        t = ss(half, half - 0.006, np.abs(d)); hc = 0.5 + 0.5 * np.cos(u * w * 0.8) * np.cos((v * h + u * w * 0.5) * 0.8); sc = ss(0.6, 1.8, fine[s] + 0.6 * mid[s]); c = over(c, 1, t * 0) ; g = (0.44 + 0.05 * hc - 0.16 * sc) * (1 + 0.06 * low[s]); c = c * (1 - t[..., None]) + (g[..., None] * rgb(0.98, 1.0, 1.0)) * t[..., None]; hh = hh * (1 - t) + (1.4 + 0.12 * hc) * t; r = r * (1 - t) + (0.42 + 0.25 * sc) * t; m = m * (1 - t) + 0.12 * t; st = G(np.abs(d) - half + 0.012, 0.0022); c = c * (1 - 0.35 * st[..., None])
    tape(u - 0.215, 0.050); tape(u - 0.785, 0.050); tape(v - 0.655, 0.046); tape(v - 0.875, 0.046)
    if k == 'hvF':
        z = ss(0.017, 0.013, np.abs(u - 0.5)); c = over(c, rgb(0.018, 0.019, 0.022), z); teeth = ss(0.007, 0.004, np.abs(u - 0.5)) * (np.floor(v * h / 3) % 2); c = over(c, rgb(0.20, 0.20, 0.19), teeth); hh += z * 1.0 + teeth * 1.5
        boxes = [(0.625, 0.275, 0.115, 0.058, 0)]; pk = ((np.abs(u - 0.335) < 0.075) & (v > 0.40) & (v < 0.58)) * 1.0; e = np.abs(np.maximum(np.abs(u - 0.335) - 0.075, np.abs(v - 0.49) - 0.09)); c *= (1 - 0.30 * G(e, 0.005))[..., None]; hh += pk * 0.9
        card = (np.abs(u - 0.335) < 0.050) & (np.abs(v - 0.30) < 0.052); c = np.where(card[..., None], rgb(0.52, 0.52, 0.49), c); hh += card * 1.2; ph = (np.abs(u - 0.310) < 0.016) & (np.abs(v - 0.298) < 0.030); c = np.where(ph[..., None], rgb(0.10, 0.09, 0.09), c)
        for i, q in enumerate((0.275, 0.292, 0.309, 0.326)): c = np.where(((np.abs(v - q) < 0.0045) & (u > 0.335) & (u < (0.378 if i % 2 else 0.366)))[..., None], rgb(0.12, 0.13, 0.15), c)
        r = np.where(card, 0.35, r)
    else: boxes = [(0.5, 0.285, 0.345, 0.125, 1)]
    for bx, by, bw, bh, big in boxes:
        d = np.maximum(np.abs(u - bx) - bw, np.abs(v - by) - bh * 1.0); t = ss(0.003, -0.003, d); c = over(c, rgb(0.012, 0.020, 0.052), t); hh += t * 1.0; st = G(d + 0.012, 0.0026) * (np.floor((u * w + v * h) / 3) % 2); c = over(c, rgb(0.25, 0.26, 0.30), st * 0.8)
        if text is not None:
            T = text[:text.shape[0] // 2] if big else text[text.shape[0] // 2:]; th, tw = T.shape; iy = ((v - by) / (2 * bh * 0.80) + 0.5) * th; ix = ((u - bx) / (2 * bw * 0.86) + 0.5) * tw; ok = (iy >= 0) & (iy < th - 1) & (ix >= 0) & (ix < tw - 1); q = np.where(ok, T[np.clip(iy, 0, th - 1).astype(int), np.clip(ix, 0, tw - 1).astype(int)], 0); worn = 1 - 0.55 * ss(1.0, 2.2, fine[s] + 0.5 * mid[s]); c = over(c, rgb(0.60, 0.60, 0.57), q * worn); hh += q * 0.5
    side = np.minimum(u, 1 - u) * w; c *= (1 - 0.45 * ss(3.5, 1.5, side) - 0.22 * G(side - 9, 1.0))[..., None]; b = ss(9, 7, np.minimum(v, 1 - v) * h); c = over(c, rgb(0.020, 0.022, 0.026), b); hh += b * 1.2 - 1.6 * ss(4, 1, side)
    grime = np.clip(0.18 + 0.30 * ss(0.4, 1.0, v) + 0.16 * low[s] + 0.10 * mid[s], 0, 0.62); c = c * (1 - grime[..., None]) + c * rgb(0.50, 0.42, 0.30) * grime[..., None]; C[s] = c * (1 + 0.07 * soft[s])[..., None]; H[s] = hh + 3.4 * soft[s] + 0.12 * mid[s]; R[s] = r; M[s] = m

# ---- patches: twill with a merrowed edge
for k, wide in (('patch', 0), ('patchL', 1)):
    s, u, v, w, h = cell(k); x, y = (u - 0.5) * w, (v - 0.5) * h; d = np.maximum(np.abs(x) - w / 2 + 9, np.abs(y) - h / 2 + 9); d = np.where((np.abs(x) > w / 2 - 14) & (np.abs(y) > h / 2 - 14), np.hypot(np.maximum(np.abs(x) - w / 2 + 14, 0), np.maximum(np.abs(y) - h / 2 + 14, 0)) - 5, d); tw = twill(s); c = 0.25 * (0.84 + 0.20 * tw + 0.05 * mid[s]); edge = ss(-7, -5, d) * ss(1.5, 0, d); coil = 0.5 + 0.5 * np.sin((x - y) * 1.35)
    if wide: em = sum(ss(1.0, 0.0, np.maximum(np.abs(x - i * 34 + y * 0.55) - 8.5, np.abs(y) - h * 0.24)) for i in (-1.5, -0.5, 0.5, 1.5))
    else: em = sum(ss(1.0, 0.0, np.maximum(np.abs(y - q + np.abs(x) * 0.62) - 6.0, np.abs(x) - 40)) for q in (2, 26))
    em = np.clip(em, 0, 1); c = c * (1 - em) + 0.25 * (0.30 + 0.10 * coil) * em; c = c * (1 - edge) + 0.25 * (0.62 + 0.35 * coil) * edge; c *= 1 - 0.30 * np.clip(0.25 + 0.45 * low[s] + 0.25 * mid[s], 0, 1); C[s] = c[..., None]; A[s] = ss(0.8, -0.8, d); H[s] = 0.5 * tw + 1.4 * edge * coil + 1.2 * em + ss(2, -3, d) * 2.2 + 1.2 * soft[s]

# ---- torn cloth: hangs in folds (light and dark lengthwise), the hem is frayed; ends of threads
s, u, v, w, h = cell('rag'); rr = np.random.default_rng(9); fold = sum(a * np.sin(u * f * 2 * np.pi + ph + 0.8 * v) for a, f, ph in ((0.5, 5, 0.3), (0.42, 9, 1.7), (0.30, 14, 0.9), (0.18, 23, 2.2))); jag = 0.862 + 0.030 * np.sin(u * 31) + 0.024 * np.sin(u * 83 + 1) + np.interp(u[0], np.linspace(0, 1, 60), rr.uniform(-0.055, 0.045, 60))[None] + 0.010 * np.repeat(rr.normal(size=w)[None], h, 0)
tear = np.zeros((h, w)); 
for x0, dp, wd in ((0.12, 0.20, 0.010), (0.31, 0.11, 0.008), (0.47, 0.26, 0.012), (0.66, 0.14, 0.009), (0.83, 0.22, 0.012)): tear = np.maximum(tear, ss(wd * np.clip((v - (0.87 - dp)) / dp, 0, 1) + 0.0005, 0, np.abs(u - x0 - 0.012 * np.sin(v * 40)))*(v > 0.87 - dp))
a = ss(0.012, -0.004, v - jag) * (1 - tear); thr = (np.repeat(rr.random(w)[None], h, 0) > 0.90) * (v < jag + 0.075 * np.repeat(rr.random(w)[None], h, 0)); a = np.maximum(a, thr * (1 - tear * 0.5)); k = 0.5 + 0.5 * np.sin(u * w * 2.2) * np.sin(v * h * 2.2); mudd = np.clip(ss(0.45, 1.0, v) * (0.55 + 0.22 * mid[s] + 0.18 * low[s]), 0, 0.85); c = 0.25 * (0.98 + 0.26 * fold + 0.12 * (k - 0.5) + 0.05 * mid[s]); c = c[..., None] * (1 - mudd[..., None] * rgb(0.42, 0.50, 0.60)); holes = ss(3.1, 3.3, mid[s] + 0.5 * ss(0.4, 0.9, v)); C[s] = c; A[s] = a * (1 - holes); H[s] = 4.2 * fold + 0.30 * k + 0.16 * mid[s] + 1.4 * soft[s]

# ---- strands: drawn one after another, the later ones lie on top
def strands(k, n, fn, back=0.0):
    s, u, v, w, h = cell(k); c, a, z = np.full((h, w), back), np.zeros((h, w)), np.zeros((h, w)); q = np.random.default_rng(hash_(k))
    for i in range(n):
        xs, ys, wd, col, ht = fn(q, i / n, w, h)
        for x, y, b, g, t in zip(xs, ys, wd, col, ht):
            i0, i1 = int(np.floor(x - b / 2)), int(np.ceil(x + b / 2)); j = int(y)
            if j < 0 or j >= h: continue
            for ii in range(max(0, i0), min(w, i1 + 1)):
                e = 1 - abs(ii + 0.5 - x) / (b / 2 + 0.5)
                if e > 0.02: c[j, ii] = g * (0.70 + 0.40 * e); a[j, ii] = 1.0; z[j, ii] = t + e
    return s, c, a, z
hash_ = lambda k: sum(ord(x) * 31 ** i for i, x in enumerate(k)) % 100003
def hair(q, f, w, h):   # fur: rows from the bottom up, wet looking tufts
    y0 = h * (0.66 - 0.70 * f) + q.uniform(-10, 10); L = q.uniform(40, 78); tuft = np.sin(y0 * 0.11 + q.integers(0, 3)); x0 = q.uniform(0, w); n = int(L); t = np.linspace(0, 1, n); lean = 9 * np.sin(x0 * 0.055 + y0 * 0.03) + 4 * tuft + q.uniform(-4, 4); g = 0.25 * q.uniform(0.45, 1.45); return x0 + lean * t ** 1.4, y0 + L * t, 2.5 * (1 - 0.75 * t) + 0.4, g * (0.50 + 0.85 * t), np.full(n, 2.0 * f)
s, c, a, z = strands('fur', 5200, hair, 0.05); vv = np.linspace(0, 1, a.shape[0])[:, None]; a = np.maximum(a, (vv < 0.60) * 1.0); C[s] = c[..., None] * rgb(1.04, 1.0, 0.94); A[s] = a; H[s] = z * 0.9; R[s] = 0.78
def blade(q, f, w, h):  # dry grass and thin twigs, hanging from the upper edge
    x0 = q.uniform(4, w - 4); L = h * q.uniform(0.45, 0.98); n = int(L); t = np.linspace(0, 1, n); b = q.uniform(-1, 1) * 26; kink = q.uniform(0.5, 0.9); x = x0 + b * t + (t > kink) * (t - kink) * q.uniform(-60, 60); wd = q.uniform(2.0, 5.5) * np.sin(np.clip(t * 0.92 + 0.12, 0, 1) * np.pi) ** 0.7 + 0.4; g = 0.25 * q.uniform(0.45, 1.75); return x, t * L, wd, g * (0.62 + 0.55 * t + 0.10 * np.sin(t * 60)), np.full(n, 2 * f)
s, c, a, z = strands('grass', 175, blade); q = np.random.default_rng(5); C[s] = c[..., None] * rgb(1.10, 1.0, 0.70); A[s] = a; H[s] = z * 1.2; R[s] = 0.92
def strip(q, f, w, h):  # strips of burlap and scrim
    x0 = q.uniform(8, w - 8); L = h * q.uniform(0.5, 0.98); n = int(L); t = np.linspace(0, 1, n); x = x0 + q.uniform(-1, 1) * 18 * t + 4 * np.sin(t * q.uniform(4, 12) + q.uniform(0, 6)); wd = q.uniform(9, 19) * (0.75 + 0.25 * np.sin(t * q.uniform(8, 20))) * np.where(t > 0.9, 1 - (t - 0.9) * 6, 1); g = 0.25 * q.uniform(0.55, 1.5); return x, t * L, wd, g * (0.70 + 0.30 * np.sin(np.arange(n) * 1.5) * 0.5 + 0.25 * t), np.full(n, 2 * f)
s, c, a, z = strands('jute', 30, strip); u = np.mgrid[0:a.shape[0], 0:a.shape[1]][1]; c = c * (0.86 + 0.20 * np.sin(u * 1.9)); C[s] = c[..., None] * rgb(1.06, 1.0, 0.84); A[s] = a * (1 - ss(1.7, 2.2, fine[s])); H[s] = z * 1.6 + 0.6 * np.sin(u * 1.9); R[s] = 0.95

# ---- armour that has been hit for years: paint, bare steel at the edges and in the gouges, bolts, a weld
s, u, v, w, h = cell('plate'); e = np.minimum(np.minimum(u, 1 - u) * w, np.minimum(v, 1 - v) * h); chip = ss(0.10, 0.45, 1.30 * G(e, 13) + 0.12 * fine[s] + 0.46 * blob[s] - 0.62); q = np.random.default_rng(3); go = np.zeros((h, w)); lip = np.zeros((h, w))
for _ in range(26):
    x0, y0, an, L = q.uniform(0, w), q.uniform(0, h), q.normal(0.5, 0.5), q.uniform(14, 80); dx, dy = np.cos(an), np.sin(an); X, Y = u * w - x0, v * h - y0; t = X * dx + Y * dy; d = np.abs(-X * dy + Y * dx); k = ss(L / 2, L / 2 - 6, np.abs(t)); go = np.maximum(go, k * G(d, q.uniform(0.8, 1.9))); 
for _ in range(7):
    x0, y0, r0 = q.uniform(20, w - 20), q.uniform(20, h - 20), q.uniform(4, 7.5); d = np.hypot(u * w - x0, v * h - y0); go = np.maximum(go, ss(r0 + 1.5, r0 - 1.5, d)); lip = np.maximum(lip, G(d - r0 - 1.5, 1.6))
bolt = np.zeros((h, w)); bh = np.zeros((h, w))
for x0, y0 in ((15, 15), (w - 15, 15), (15, h - 15), (w - 15, h - 15), (15, h / 2), (w - 15, h / 2)): d = np.hypot(u * w - x0, v * h - y0); bolt = np.maximum(bolt, ss(7.5, 6.5, d)); bh = np.maximum(bh, 3.0 * np.sqrt(np.clip(1 - (d / 8) ** 2, 0, 1)))
bare = np.clip(np.maximum(chip, go * 0.95) + 0.5 * bolt, 0, 1); rust = np.clip(0.5 * ss(0.2, 1.4, mid[s] + 0.6 * low[s]) * ss(0.02, 0.4, bare) * (1 - ss(0.75, 1, bare)), 0, 0.8); c = 0.25 * (0.92 + 0.07 * low[s] + 0.05 * mid[s]); c = c * (1 - bare) + 0.60 * (0.72 + 0.10 * fine[s]) * bare; c = c[..., None] * rgb(1, 1, 1) * (1 - rust[..., None]) + rgb(0.30, 0.125, 0.045) * rust[..., None]; run = np.clip(ss(0.4, 1.0, noise(0.8, 31, 20)[:1, :w].repeat(h, 0)) * 0.30 * ss(0, 0.8, v), 0, 0.35); c *= (1 - run)[..., None]; C[s] = c; H[s] = -2.6 * go + 2.0 * lip + bh - 0.9 * chip + 0.16 * mid[s] + 1.0 * soft[s]; R[s] = np.where(bare > 0.5, 0.46, 0.74) + 0.05 * mid[s] + 0.25 * rust; M[s] = np.clip(bare * 0.85 - rust, 0, 1)

# ---- canvas of the packs: creases, seams, darts, faded edges, sweat and mud
s, u, v, w, h = cell('canvas'); k = 0.5 + 0.5 * np.sin(u * w * 2.1) * np.sin(v * h * 2.1); big = noise(2.8, 22, 1, 9)[s]; X2, Y2 = np.mgrid[0:N, 0:N]; n0 = noise(2.6, 21, 1.5, 30); wr = 1 - np.abs(np.sin(0.030 * (0.45 * X2 + Y2) + 1.5 * n0)); wr = (wr ** 2.2)[s] * ss(-0.3, 1.2, noise(2.2, 27, 1, 8)[s]); hh = 2.4 * big + 4.2 * wr + 0.34 * k + 0.12 * mid[s] + 1.6 * soft[s]; c = 0.25 * (0.95 + 0.07 * big + 0.15 * wr + 0.09 * (k - 0.5) + 0.04 * mid[s])
for x0, y0, x1, y1 in ((0.03, 0, 0.03, 1), (0.97, 0, 0.97, 1), (0.5, 0.0, 0.5, 1), (0, 0.03, 1, 0.03), (0, 0.97, 1, 0.97), (0, 0.38, 1, 0.38)):
    d = np.abs(u - x0) * w if x0 == x1 else np.abs(v - y0) * h; t = v * h if x0 == x1 else u * w; hh += -2.4 * G(d, 1.6) + 1.3 * G(d - 5, 2.6); st = G(d - 5.5, 0.9) * (np.floor(t / 4) % 2); c = c * (1 - 0.32 * G(d, 1.6)) + 0.07 * st + 0.025 * G(d - 4, 3); hh += st * 1.2
gm = np.clip(0.10 + 0.55 * ss(0.62, 1.0, v) * (0.8 + 0.3 * mid[s]) + 0.14 * low[s] + 0.08 * mid[s], 0, 0.75); C[s] = c[..., None] * (1 - gm[..., None] * rgb(0.34, 0.42, 0.52)); H[s] = hh; R[s] = 0.93

# ---- laced boot: tongue and laces in the middle (u 0.5), pull tab, scuffed toe side at the bottom
s, u, v, w, h = cell('boot'); cr = np.abs(noise(1.4, 23, 12, 200)[s]); lea = 0.25 * (1.0 - 0.28 * G(cr, 0.16) + 0.12 * mid[s] + 0.10 * low[s]); hh = -1.1 * G(cr, 0.16) + 0.2 * fine[s]; x = np.abs(u - 0.5); to = ss(0.085, 0.075, x); lea = lea * (1 - 0.35 * to); hh -= 1.2 * to; ed = G(x - 0.085, 0.006); hh += 2 * ed; lea *= 1 - 0.3 * G(x - 0.10, 0.004)
for i in range(9): y = 0.06 + i * 0.105; dl = np.abs((v - y) * h + (np.where(i % 2, 1, -1)) * (u - 0.5) * w * 0.30); lc = ss(2.6, 1.6, dl) * ss(0.105, 0.095, x); lea = lea * (1 - lc) + 0.09 * lc * (0.7 + 0.5 * (np.floor(u * w / 2) % 2)); hh += lc * 3; ey = ss(4.2, 3.2, np.hypot((x - 0.105) * w, (v - y) * h)); lea = lea * (1 - ey) + 0.20 * ey; hh += ey * 1.6
hh -= 1.4 * G((v - 0.93) * h, 1.5); top = ss(0.05, 0.035, v); lea = lea * (1 - 0.4 * top); mu = np.clip(ss(0.45, 1.0, v) * (0.5 + 0.2 * mid[s]), 0, 0.8); C[s] = lea[..., None] * (1 - mu[..., None]) + rgb(0.20, 0.165, 0.12) * mu[..., None]; H[s] = hh; R[s] = 0.62 + 0.25 * mu + 0.05 * mid[s]
s, u, v, w, h = cell('rope'); tw = np.abs(np.sin(u * w * 0.16 * np.pi + v * 2.6)); C[s] = (0.25 * (0.55 + 0.62 * tw ** 0.6))[..., None]; H[s] = 4 * tw ** 0.6 + 3 * np.sqrt(np.clip(1 - (2 * v - 1) ** 2, 0, 1)) + 0.4 * fine[s]; R[s] = 0.95
s, u, v, w, h = cell('wood'); gr = noise(1.2, 25, 4)[s[0], :][:, :w]; gr = np.repeat(noise(1.0, 26, 6)[:h, :1], w, 1) + 0.35 * np.sin(u * 5 + gr) ; C[s] = (0.25 * (1.0 + 0.20 * gr + 0.10 * fine[s]))[..., None] * rgb(1.15, 0.98, 0.78); H[s] = 0.8 * gr + 0.3 * fine[s]; R[s] = 0.80

s, u, v, w, h = cell('visor'); hz = 0.55 + 0.05 * (2 * u - 1) ** 2; sky = 0.030 + 0.075 * ss(0.10, 0.0, np.abs(v - hz + 0.05)) + 0.030 * ss(0.5, 0.0, v); gnd = 0.012 + 0.012 * ss(0.30, 0.0, v - hz); c = np.where(v < hz, sky, gnd); lamp = G(np.hypot((u - 0.30) * 0.9, v - 0.20), 0.10); c = c + 0.11 * lamp; C[s] = c[..., None] * rgb(0.90, 1.0, 1.08); H[s] = 0; R[s] = 0.16; M[s] = 0
s, u, v, w, h = cell('web'); e = np.minimum(v, 1 - v); k = np.maximum(np.sin(u * w * np.pi / 3) ** 2 * (np.floor(v * h / 3) % 2), np.sin(v * h * np.pi / 3) ** 2 * (1 - np.floor(v * h / 3) % 2)); C[s] = (0.25 * (0.60 + 0.34 * ss(0, 0.10, e) + 0.16 * k + 0.05 * mid[s]))[..., None]; H[s] = 1.8 * ss(0, 0.12, e) + 0.8 * k + 0.9 * G(e - 0.2, 0.03); R[s] = 0.80
s, u, v, w, h = cell('iron'); sc = ss(0.9, 1.6, blob[s] + 0.4 * fine[s]); C[s] = (0.25 * (0.92 + 0.08 * mid[s] + 0.10 * low[s]) + 0.14 * sc)[..., None]; H[s] = -0.5 * sc + 0.2 * mid[s]; R[s] = 0.46 + 0.10 * sc; M[s] = 0.80

# ---- welding mask: pressed steel, paint burnt off around the window, spatter, brow plate with rivets
s, u, v, w, h = cell('weld'); x, y = (u - 0.5) * w, v * h; wx, wy, hw, hh2 = 0, h * 0.315, 88, 40; d = np.maximum(np.abs(x - wx) - hw, np.abs(y - wy) - hh2); fr = ss(17, 15, d) * ss(-1, 1, d); q = np.random.default_rng(8); heat = G(np.maximum(d, 0), 70); chip = ss(0.10, 0.42, 1.0 * G(np.minimum(np.minimum(u, 1 - u) * w, np.minimum(v, 1 - v) * h), 12) + 0.05 * fine[s] + 0.30 * blob[s] + 0.24 * heat - 0.62); sp = np.zeros((h, w))
for _ in range(70): x0, y0, r0 = q.normal(0, 80), q.normal(h * 0.62, 70), q.uniform(0.9, 2.6); sp = np.maximum(sp, G(np.hypot(x - x0, y - y0), r0))
c = 0.062 * (1.0 + 0.10 * low[s] + 0.08 * mid[s]) * (1 - 0.35 * heat); bare = np.clip(chip * 0.9 + 0.55 * fr * ss(-0.6, 0.8, blob[s]), 0, 1); c = c * (1 - bare) + 0.27 * (0.80 + 0.10 * fine[s]) * bare; c = c[..., None] * (1 - 0.30 * heat[..., None] * rgb(0.2, 0.7, 1.0)); rust = np.clip(0.55 * ss(0.3, 1.5, mid[s] + 0.5 * low[s]) * ss(0.02, 0.3, bare) * (1 - fr), 0, 0.7); c = c * (1 - rust[..., None]) + rgb(0.26, 0.11, 0.04) * rust[..., None]; c = over(c, rgb(0.20, 0.185, 0.17), sp * 0.6); win = ss(1, -1, d); c = over(c, rgb(0.012, 0.020, 0.016), win)
br = ss(0.5, -0.5, np.abs(y - h * 0.115) - 15); hh = 3.0 * br + 4.5 * fr - 3.0 * win + 1.8 * sp - 0.7 * chip + 0.18 * mid[s] + 1.2 * soft[s] - 2 * G(x, 3) * (y > h * 0.52); rv = np.zeros((h, w))
for x0, y0 in [(i * 34 - 119, h * 0.115) for i in range(8)] + [(-105, wy - 57), (105, wy - 57), (-105, wy + 57), (105, wy + 57), (-128, h * 0.80), (128, h * 0.80), (-128, h * 0.60), (128, h * 0.60)]: dd = np.hypot(x - x0, y - y0); rv = np.maximum(rv, 3.4 * np.sqrt(np.clip(1 - (dd / 6.5) ** 2, 0, 1))); c = over(c, rgb(0.17, 0.16, 0.15), ss(6.5, 5, dd) * 0.8)
for i in range(4): yy = h * 0.70 + i * 13; sl = ss(1, -1, np.maximum(np.abs(x) - 34, np.abs(y - yy) - 2.6)); c = over(c, rgb(0.004, 0.004, 0.004), sl); hh -= 5 * sl
C[s] = c; H[s] = hh + rv; R[s] = np.where(win > 0.5, 0.10, 0.56 + 0.22 * rust - 0.14 * bare + 0.04 * mid[s]); M[s] = np.where(win > 0.5, 0.0, np.clip(0.30 + 0.6 * bare - rust, 0, 1))

# colours spread outwards under the holes, so that no dark rim appears in the smaller pictures
m = (A > 0.5)[..., None] * 1.0; cc, mm = C * m, m.copy()
for _ in range(10):
    a2 = sum(np.roll(cc, d, (0, 1)) for d in ((1, 0), (-1, 0), (0, 1), (0, -1))); b2 = sum(np.roll(mm, d, (0, 1)) for d in ((1, 0), (-1, 0), (0, 1), (0, -1))); f = (mm[..., 0] == 0) & (b2[..., 0] > 0); cc[f] = a2[f] / b2[f]; mm[f] = 1
C = np.where(mm > 0, cc, C)
g = np.roll(H, -1, 1) - np.roll(H, 1, 1), np.roll(H, -1, 0) - np.roll(H, 1, 0); gx, gy = g[0] * 0.5, g[1] * 0.5
for a in CELLS.values():   # no steps between neighbouring cells
    for t in (np.s_[a[1]:a[3], a[0]], np.s_[a[1]:a[3], a[2] - 1], np.s_[a[1], a[0]:a[2]], np.s_[a[3] - 1, a[0]:a[2]]): gx[t] = 0; gy[t] = 0
l = np.sqrt(gx * gx + gy * gy + 4.0)
def png(p, a):
    a = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8); a = a[..., None] if a.ndim == 2 else a; h, w, c = a.shape; raw = b''.join(b'\0' + a[y].tobytes() for y in range(h)); ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff); open(p, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, {1: 0, 3: 2, 4: 6}[c], 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 6)) + ch(b'IEND', b''))
C = np.clip(C, 0, 1); png(O + '/kit_c.png', np.concatenate([np.where(C <= 0.0031308, C * 12.92, 1.055 * C ** (1 / 2.4) - 0.055), A[..., None]], 2)); png(O + '/kit_n.png', np.concatenate([-gx / l * 0.5 + 0.5, gy / l * 0.5 + 0.5, np.clip(R, 0, 1), np.clip(M, 0, 1)], 1)); print('kit sheet written')
