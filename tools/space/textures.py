"""Procedural texture sets of the 宇宙基地 map (numpy only).

    /Applications/Blender.app/Contents/Resources/5.2/python/bin/python3.13 tools/space/textures.py OUTDIR [set ...]

Writes <set>_color.png (sRGB), <set>_height.png (8-bit luminance, 0.5 = reference plane) and <set>_orm.png
(R = ambient occlusion, G = roughness, B = metalness). tools/space/pack.py turns them into the WebP files in
public/textures/space/. Normals are derived from the height map on the GPU when the map loads (space-kit.js).
Everything tiles in both directions (the wall atlas only horizontally).
"""
import sys, os, zlib, struct
import numpy as np

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
ONLY = set(sys.argv[2:])
os.makedirs(OUT, exist_ok=True)


# ------------------------------------------------------------------ io
def png(path, a):
    a = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
    if a.ndim == 2: a = a[..., None]
    h, w, c = a.shape
    raw = b''.join(b'\0' + a[y].tobytes() for y in range(h))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, {1: 0, 3: 2, 4: 6}[c], 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 6)) + ch(b'IEND', b''))


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def save(name, color, height, ao, rough, metal, hscale):
    """color linear RGB, height in metres (hscale = metres mapped to the 0..1 range)."""
    png(f'{OUT}/{name}_color.png', srgb(color))
    png(f'{OUT}/{name}_height.png', np.clip(height / hscale + 0.5, 0, 1))
    png(f'{OUT}/{name}_orm.png', np.stack([ao, rough, np.broadcast_to(metal, ao.shape)], -1))
    print('wrote', name, color.shape, 'height range %.4f..%.4f of %.4f' % (height.min(), height.max(), hscale), flush=True)


def nxy(name, h_m, ppm):
    """Tangent normal of a height field in metres as two grey images side by side (X | Y, +Y up)."""
    gx = (np.roll(h_m, -1, 1) - np.roll(h_m, 1, 1)) * ppm / 2; gy = (np.roll(h_m, -1, 0) - np.roll(h_m, 1, 0)) * ppm / 2
    l = np.sqrt(gx * gx + gy * gy + 1); png(f'{OUT}/{name}_nxy.png', np.concatenate([-gx / l * 0.5 + 0.5, gy / l * 0.5 + 0.5], 1))


# ------------------------------------------------------------------ noise (tileable, FFT filtered)
def fnoise(h, w, beta, seed, lo=0.0, hi=1e9, aniso=(1, 1)):
    """Tileable 1/f^beta noise, zero mean, unit std. lo / hi: band limits in cycles per tile."""
    r = np.random.default_rng(seed)
    fy = np.fft.fftfreq(h)[:, None] * h * aniso[0]; fx = np.fft.rfftfreq(w)[None, :] * w * aniso[1]
    f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1
    A = f ** (-beta / 2) * (f >= lo) * (f <= hi); A[0, 0] = 0
    n = np.fft.irfft2(A * np.exp(2j * np.pi * r.random(A.shape)), s=(h, w))
    return n / (n.std() + 1e-12)


def blur(a, s):
    """Gaussian blur, wrapping, sigma in px."""
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.rfftfreq(w)[None, :]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (fx * fx + fy * fy)), s=(h, w))


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ canvas in metres
class Cv:
    """Height / albedo / roughness / metal layers addressed in metres. y goes down (row 0 = top of the wall)."""
    def __init__(s, w_m, h_m, ppm, base=(0.6, 0.6, 0.6), rough=0.5, metal=0.0, wrapx=True, wrapy=True):
        s.W, s.H = int(round(w_m * ppm)), int(round(h_m * ppm)); s.wm, s.hm, s.ppm = w_m, h_m, ppm
        s.h = np.zeros((s.H, s.W)); s.c = np.ones((s.H, s.W, 3)) * np.array(base)
        s.r = np.ones((s.H, s.W)) * rough; s.m = np.ones((s.H, s.W)) * metal
        s.wx, s.wy = wrapx, wrapy

    def win(s, x0, y0, x1, y1, pad):
        """Pixel window (index arrays, wrapping) and metre coordinates of its pixel centres."""
        p = s.ppm
        ix = np.arange(int(np.floor((x0 - pad) * p)), int(np.ceil((x1 + pad) * p)) + 1); iy = np.arange(int(np.floor((y0 - pad) * p)), int(np.ceil((y1 + pad) * p)) + 1)
        X, Y = np.meshgrid((ix + 0.5) / p, (iy + 0.5) / p)
        if s.wx: jx = ix % s.W
        else: k = (ix >= 0) & (ix < s.W); jx = ix[k]; X = X[:, k]; Y = Y[:, k]
        if s.wy: jy = iy % s.H
        else: k = (iy >= 0) & (iy < s.H); jy = iy[k]; X = X[k]; Y = Y[k]
        return np.ix_(jy, jx), X, Y

    def rr(s, x0, y0, x1, y1, r, pad=0.03):
        """Signed distance (m, negative inside) to a rounded rectangle, on its window."""
        I, X, Y = s.win(x0, y0, x1, y1, pad)
        cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 - r, (y1 - y0) / 2 - r
        qx, qy = np.abs(X - cx) - hx, np.abs(Y - cy) - hy
        return I, X, Y, np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r

    def plate(s, x0, y0, x1, y1, r=0.02, gap=0.006, depth=0.007, bev=0.006, lift=0.0, col=None, rough=None, metal=None, tone=0.0):
        """A panel: bevelled edge, dark gap around it. lift = height of its face."""
        I, X, Y, d = s.rr(x0 + gap / 2, y0 + gap / 2, x1 - gap / 2, y1 - gap / 2, r)
        face = 1 - ss(-bev, 0, d)
        s.h[I] = np.where(d < 0.0, lift - depth * (1 - face), np.minimum(s.h[I], np.where(d < gap, -depth, s.h[I])))
        inside = d < 0
        if col is not None: s.c[I] = np.where(inside[..., None], np.array(col) * (1 + tone), s.c[I])
        elif tone: s.c[I] = np.where(inside[..., None], s.c[I] * (1 + tone), s.c[I])
        if rough is not None: s.r[I] = np.where(inside, rough, s.r[I])
        if metal is not None: s.m[I] = np.where(inside, metal, s.m[I])
        g = (d >= -0.001) & (d < gap)
        s.c[I] = np.where(g[..., None], s.c[I] * 0.18, s.c[I]); s.r[I] = np.where(g, 0.85, s.r[I])
        return I, X, Y, d

    def bump(s, x0, y0, x1, y1, r, dh, bev=0.005, col=None, rough=None, metal=None):
        """Raise (dh > 0) or sink an area with a rounded profile, on top of what is there."""
        I, X, Y, d = s.rr(x0, y0, x1, y1, r)
        k = 1 - ss(-bev, 0, d); s.h[I] += dh * k
        m = k > 0.5
        if col is not None: s.c[I] = np.where(m[..., None], np.array(col), s.c[I])
        if rough is not None: s.r[I] = np.where(m, rough, s.r[I])
        if metal is not None: s.m[I] = np.where(m, metal, s.m[I])
        return I, X, Y, d

    def disc(s, x, y, r, dh, bev=0.004, col=None, rough=None, metal=None): return s.bump(x - r, y - r, x + r, y + r, r * 0.999, dh, bev, col, rough, metal)

    def bolt(s, x, y, r=0.009, slot=True, col=(0.42, 0.42, 0.43)):
        s.disc(x, y, r * 1.45, -0.0015, 0.002); s.disc(x, y, r, 0.003, r * 0.6, col, 0.35, 0.85)
        if slot: s.bump(x - r * 0.7, y - r * 0.16, x + r * 0.7, y + r * 0.16, r * 0.1, -0.0022, 0.0012, (0.05, 0.05, 0.05))

    def bolts(s, x0, y0, x1, y1, ins=0.035, r=0.009):
        for x in (x0 + ins, x1 - ins):
            for y in (y0 + ins, y1 - ins): s.bolt(x, y, r)

    def handle(s, x, y, L, horiz=True, col=(0.03, 0.10, 0.34), r=0.012):
        """Hand rail: two stand-offs and a rounded bar."""
        if horiz:
            for e in (-1, 1): s.bump(x + e * L / 2 - 0.022, y - 0.02, x + e * L / 2 + 0.022, y + 0.02, 0.008, 0.016, 0.006, (0.5, 0.5, 0.5), 0.4, 0.6)
            s.bump(x - L / 2 - 0.02, y - r, x + L / 2 + 0.02, y + r, r * 0.98, 0.02, r, col, 0.38, 0.0)
        else:
            for e in (-1, 1): s.bump(x - 0.02, y + e * L / 2 - 0.022, x + 0.02, y + e * L / 2 + 0.022, 0.008, 0.016, 0.006, (0.5, 0.5, 0.5), 0.4, 0.6)
            s.bump(x - r, y - L / 2 - 0.02, x + r, y + L / 2 + 0.02, r * 0.98, 0.02, r, col, 0.38, 0.0)

    def label(s, x, y, w, h, rng, col=(0.05, 0.05, 0.06), bg=None, lines=2):
        """A placard with unreadable micro text."""
        if bg is not None: s.bump(x, y, x + w, y + h, 0.003, 0.0006, 0.001, bg, 0.45, 0)
        lh = h / (lines + 0.6)
        for k in range(lines):
            cx = x + w * 0.07; yy = y + lh * (k + 0.45)
            while cx < x + w * (0.93 if k < lines - 1 else rng.uniform(0.5, 0.9)):
                ww = rng.uniform(0.004, 0.014) * (h / 0.05); I, X, Y = s.win(cx, yy, cx + ww, yy + lh * 0.5, 0)
                s.c[I] = np.array(col); cx += ww + 0.004 * (h / 0.05)

    def slots(s, x0, y0, x1, y1, n, w=0.012, dh=-0.012, horiz=True):
        for k in range(n):
            t = (k + 0.5) / n
            if horiz: yy = y0 + (y1 - y0) * t; s.bump(x0, yy - w / 2, x1, yy + w / 2, w * 0.49, dh, 0.003, (0.012, 0.012, 0.013), 0.9, 0)
            else: xx = x0 + (x1 - x0) * t; s.bump(xx - w / 2, y0, xx + w / 2, y1, w * 0.49, dh, 0.003, (0.012, 0.012, 0.013), 0.9, 0)


def cavity(h_m, ppm, radii=(0.006, 0.02, 0.06), k=(0.5, 0.35, 0.3)):
    """Ambient occlusion from the height field: how far a point sits below its blurred surroundings."""
    ao = np.ones_like(h_m)
    for r, kk in zip(radii, k): ao *= 1 - np.clip((blur(h_m, r * ppm) - h_m) / (r * 0.55), 0, 1) * kk * 1.6
    return np.clip(ao, 0.15, 1)


def edges(h_m, ppm, r=0.004):
    """Convex edges (where paint wears off first)."""
    return np.clip((h_m - blur(h_m, r * ppm)) / (r * 0.35), 0, 1)


def finish(name, cv, seed, dirt=0.5, wear=0.35, scuff=0.4, wearcol=(0.36, 0.36, 0.37), hscale=0.06, grain=0.02, floorish=False, micro=1.0):
    H, W, p = cv.H, cv.W, cv.ppm
    ao = cavity(cv.h, p); e = edges(cv.h, p)
    n1, n2, n3 = fnoise(H, W, 2.2, seed), fnoise(H, W, 1.2, seed + 1, lo=6), fnoise(H, W, 0.4, seed + 2, lo=60)
    c = cv.c * (1 + 0.035 * n1 + 0.02 * n2 + grain * n3)[..., None]
    # grime settles in the seams and runs out of them
    g = np.clip((1 - ao) * 1.5 + 0.18 * np.maximum(n1, 0) + 0.1 * np.maximum(n2, 0) - 0.12, 0, 1) * dirt
    c = c * (1 - g[..., None] * np.array([0.62, 0.66, 0.72])) + g[..., None] * np.array([0.045, 0.042, 0.038]) * 0.6
    # worn edges
    wmask = np.clip(e * ss(0.1, 0.9, 0.5 + 0.45 * n2 + 0.25 * n3) * 1.6, 0, 1) * wear
    c = c * (1 - wmask[..., None]) + np.array(wearcol) * wmask[..., None]
    # scuffs: short strokes, mostly in the lower half of a wall / everywhere on a floor
    rng = np.random.default_rng(seed + 9); sc = np.zeros((H, W))
    for _ in range(int(cv.wm * cv.hm * 46 * scuff)):
        x, y = rng.random() * cv.wm, (rng.random() if floorish else rng.random() ** 0.45) * cv.hm; L = rng.uniform(0.03, 0.22); a = rng.normal(0, 0.45) if not floorish else rng.uniform(0, 6.28)
        t = np.linspace(0, 1, max(2, int(L * p * 1.2))); xs = ((x + np.cos(a) * L * t) * p).astype(int) % W; ys = np.clip(((y + np.sin(a) * L * t + rng.normal(0, 0.004) * np.sin(t * 3)) * p).astype(int), 0, H - 1)
        sc[ys, xs] = np.maximum(sc[ys, xs], rng.uniform(0.2, 1) * np.sin(t * np.pi))
    sc = np.clip(blur(sc, 0.6) * 1.6, 0, 1)
    c = c * (1 - 0.3 * sc * scuff)[..., None]
    r = np.clip(cv.r + 0.05 * n1 + 0.04 * n2 + 0.22 * g + 0.12 * sc - 0.05 * wmask, 0.12, 1)
    m = np.clip(cv.m + wmask * 0.6, 0, 1)
    save(name, np.clip(c, 0.004, 0.95), cv.h + (0.00012 * n3 + 0.0004 * n1) * micro, ao, r, m, hscale)


WHITE, GREY, BLUEG, DARK, CREAM = (0.66, 0.665, 0.66), (0.40, 0.41, 0.42), (0.36, 0.41, 0.46), (0.045, 0.048, 0.052), (0.60, 0.575, 0.52)
ORANGE, YELLOW, RED, BLUE = (0.62, 0.20, 0.035), (0.68, 0.46, 0.05), (0.42, 0.035, 0.025), (0.03, 0.10, 0.34)


# ================================================================== interior wall atlas: 8 modules of 1.2 x 2.4 m
def wall():
    cv = Cv(9.6, 2.4, 4096 / 9.6, WHITE, 0.46, wrapy=False); R = np.random.default_rng(5)
    for i in range(8):
        x = i * 1.2
        if i == 0:      # composite panels, quarter-turn fasteners
            for (y0, y1, t) in ((0, 1.5, 0.0), (1.5, 2.4, -0.05)): cv.plate(x, y0, x + 1.2, y1, 0.035, 0.008, 0.008, tone=t); cv.bolts(x, y0, x + 1.2, y1, 0.05)
            cv.bolt(x + 0.6, 0.05); cv.bolt(x + 0.6, 1.45); cv.label(x + 0.12, 1.3, 0.16, 0.05, R, bg=(0.7, 0.7, 0.68)); cv.handle(x + 0.6, 1.72, 0.5)
        elif i == 1:    # rack: drawers
            cv.plate(x, 0, x + 1.2, 0.32, 0.03, tone=-0.03); cv.bolts(x, 0, x + 1.2, 0.32, 0.04)
            for k in range(4):
                y0 = 0.32 + k * 0.52; cv.plate(x, y0, x + 1.2, y0 + 0.52, 0.02, 0.008, 0.012, col=GREY if k % 2 else WHITE, tone=R.uniform(-0.06, 0.04))
                I = cv.bump(x + 0.06, y0 + 0.06, x + 1.14, y0 + 0.46, 0.02, -0.006, 0.006); cv.handle(x + 0.6, y0 + 0.11, 0.62, col=(0.33, 0.34, 0.35))
                for q in (0.09, 1.02): cv.label(x + q, y0 + 0.36, 0.1, 0.055, R, bg=(0.72, 0.72, 0.7))
                cv.bolts(x + 0.06, y0 + 0.06, x + 1.14, y0 + 0.46, 0.03, 0.007)
        elif i == 2:    # ventilation + round port
            cv.plate(x, 0, x + 1.2, 1.55, 0.035, tone=-0.02); cv.bolts(x, 0, x + 1.2, 1.55, 0.05)
            cv.disc(x + 0.6, 0.72, 0.29, 0.012, 0.01, GREY, 0.4, 0.3); cv.disc(x + 0.6, 0.72, 0.235, -0.014, 0.006, WHITE)
            for a in np.linspace(0, 2 * np.pi, 12, endpoint=False): cv.bolt(x + 0.6 + 0.262 * np.cos(a), 0.72 + 0.262 * np.sin(a), 0.007)
            cv.handle(x + 0.6, 0.72, 0.2, col=RED); cv.label(x + 0.92, 0.3, 0.17, 0.09, R, bg=YELLOW, lines=2)
            cv.plate(x, 1.55, x + 1.2, 2.4, 0.03, col=GREY, tone=0.05); cv.bump(x + 0.08, 1.64, x + 1.12, 2.3, 0.02, -0.006, 0.005); cv.slots(x + 0.13, 1.68, x + 1.07, 2.27, 15, 0.016, -0.018)
        elif i == 3:    # service hatch
            cv.plate(x, 0, x + 1.2, 2.4, 0.04, tone=0.0); cv.bump(x + 0.14, 0.42, x + 1.06, 2.02, 0.12, 0.010, 0.010, (0.55, 0.56, 0.56)); cv.bump(x + 0.2, 0.48, x + 1.0, 1.96, 0.09, -0.016, 0.008, WHITE)
            for yy in np.linspace(0.56, 1.88, 7): cv.bolt(x + 0.17, yy, 0.0085); cv.bolt(x + 1.03, yy, 0.0085)
            for xx in np.linspace(0.32, 0.88, 4): cv.bolt(x + xx, 0.45, 0.0085); cv.bolt(x + xx, 1.99, 0.0085)
            cv.bump(x + 0.74, 1.12, x + 0.92, 1.3, 0.02, -0.016, 0.006, DARK, 0.6); cv.handle(x + 0.83, 1.21, 0.1, col=ORANGE); cv.label(x + 0.3, 0.62, 0.34, 0.16, R, bg=(0.7, 0.7, 0.68), lines=3); cv.label(x + 0.3, 0.86, 0.2, 0.06, R, bg=RED, col=(0.8, 0.8, 0.8), lines=1)
        elif i == 4:    # conduit channel
            cv.plate(x, 0, x + 0.3, 2.4, 0.02, tone=-0.03); cv.plate(x + 0.9, 0, x + 1.2, 2.4, 0.02, tone=-0.05); cv.bump(x + 0.31, -0.1, x + 0.89, 2.5, 0.01, -0.028, 0.006, (0.10, 0.105, 0.11), 0.7)
            for xx, r, col in ((0.38, 0.032, (0.45, 0.46, 0.47)), (0.47, 0.022, (0.62, 0.42, 0.06)), (0.535, 0.022, (0.10, 0.22, 0.42)), (0.61, 0.036, (0.5, 0.5, 0.5)), (0.695, 0.016, (0.05, 0.05, 0.05)), (0.735, 0.016, (0.4, 0.05, 0.03)), (0.775, 0.016, (0.05, 0.05, 0.05)), (0.83, 0.026, (0.55, 0.55, 0.54))): cv.bump(x + xx - r, -0.1, x + xx + r, 2.5, r * 0.99, 0.022, r, col, 0.42, 0.25)
            for yy in (0.28, 0.98, 1.68, 2.2): cv.bump(x + 0.29, yy - 0.025, x + 0.91, yy + 0.025, 0.006, 0.030, 0.004, (0.33, 0.34, 0.35), 0.4, 0.7); cv.bolt(x + 0.325, yy); cv.bolt(x + 0.875, yy)
            cv.label(x + 0.06, 0.5, 0.17, 0.05, R, bg=YELLOW, lines=1); cv.bolts(x, 0, x + 0.3, 2.4, 0.04); cv.bolts(x + 0.9, 0, x + 1.2, 2.4, 0.04)
        elif i == 5:    # stowage lockers 2 x 4
            for a in range(2):
                for b in range(4):
                    x0, y0 = x + a * 0.6, b * 0.6; cv.plate(x0, y0, x0 + 0.6, y0 + 0.6, 0.025, 0.007, 0.01, col=CREAM if (a + b) % 3 == 0 else WHITE, tone=R.uniform(-0.07, 0.04)); cv.bump(x0 + 0.045, y0 + 0.045, x0 + 0.555, y0 + 0.555, 0.02, 0.004, 0.006)
                    cv.bump(x0 + 0.22, y0 + 0.46, x0 + 0.38, y0 + 0.52, 0.012, -0.012, 0.004, DARK, 0.6); cv.bump(x0 + 0.24, y0 + 0.475, x0 + 0.36, y0 + 0.492, 0.004, 0.01, 0.003, (0.4, 0.4, 0.4), 0.35, 0.8); cv.label(x0 + 0.09, y0 + 0.1, 0.13, 0.05, R, bg=(0.7, 0.7, 0.68))
        elif i == 6:    # padded panel
            cv.plate(x, 0, x + 1.2, 2.4, 0.04, col=BLUEG, rough=0.88)
            I, X, Y = cv.win(x + 0.04, 0.04, x + 1.16, 2.36, 0); u, v = (X - x - 0.04) / 0.28, (Y - 0.04) / 0.29
            puff = (np.abs(np.sin(np.pi * u)) * np.abs(np.sin(np.pi * v))) ** 0.35; k = np.minimum.reduce([ss(0.04, 0.06, X - x), ss(0.04, 0.06, x + 1.2 - X), ss(0.04, 0.06, Y), ss(0.04, 0.06, 2.4 - Y)])
            cv.h[I] += 0.014 * puff * k; cv.c[I] *= (0.8 + 0.2 * puff)[..., None]; cv.handle(x + 0.6, 1.28, 0.7)
        else:           # equipment bay: dark inset, gauges, connectors
            cv.plate(x, 0, x + 1.2, 0.5, 0.03, tone=-0.02); cv.plate(x, 0.5, x + 1.2, 1.75, 0.03, col=(0.13, 0.14, 0.15), rough=0.5); cv.plate(x, 1.75, x + 1.2, 2.4, 0.03, tone=-0.06); cv.bolts(x, 0, x + 1.2, 0.5, 0.045); cv.bolts(x, 1.75, x + 1.2, 2.4, 0.045); cv.bolts(x, 0.5, x + 1.2, 1.75, 0.035)
            for a in range(3): cv.disc(x + 0.22 + a * 0.2, 0.72, 0.066, 0.008, 0.006, (0.4, 0.4, 0.4), 0.35, 0.7); cv.disc(x + 0.22 + a * 0.2, 0.72, 0.054, -0.006, 0.003, (0.55, 0.55, 0.52), 0.3)
            for a in range(6):
                for b in range(3): cv.bump(x + 0.12 + a * 0.085, 0.9 + b * 0.09, x + 0.165 + a * 0.085, 0.95 + b * 0.09, 0.006, 0.007, 0.004, [(0.35, 0.35, 0.35), (0.5, 0.1, 0.05), (0.1, 0.3, 0.15)][(a * 7 + b) % 3 if (a + b) % 4 == 0 else 0], 0.5)
            for b in range(4): cv.disc(x + 0.78 + (b % 2) * 0.2, 0.75 + (b // 2) * 0.24, 0.062, 0.016, 0.01, (0.33, 0.33, 0.34), 0.35, 0.8); cv.disc(x + 0.78 + (b % 2) * 0.2, 0.75 + (b // 2) * 0.24, 0.04, -0.02, 0.004, DARK, 0.8)
            cv.bump(x + 0.12, 1.28, x + 1.08, 1.62, 0.012, 0.006, 0.004, (0.19, 0.2, 0.21), 0.45, 0.2); cv.slots(x + 0.7, 1.33, x + 1.02, 1.57, 7, 0.012, -0.01); cv.label(x + 0.16, 1.34, 0.46, 0.2, R, col=(0.62, 0.62, 0.58), lines=4); cv.handle(x + 0.6, 2.08, 0.6)
    # hand / boot height dirt
    y = np.linspace(0, 2.4, cv.H)[:, None]; n = fnoise(cv.H, cv.W, 2.0, 77); low = ss(1.7, 2.4, y) * (0.5 + 0.35 * n); cv.c *= (1 - 0.34 * np.clip(low, 0, 1))[..., None]; cv.r = np.clip(cv.r + 0.15 * np.clip(low, 0, 1), 0, 1)
    finish('wall', cv, 21, dirt=0.75, wear=0.4, scuff=0.55, micro=0.35)


# ================================================================== floor: 2.4 m tile, four 1.2 m anti-slip plates (one is a service channel)
def floor():
    cv = Cv(2.4, 2.4, 1024 / 2.4, (0.20, 0.21, 0.225), 0.55); R = np.random.default_rng(8)
    for a in range(2):
        for b in range(2):
            x, y = a * 1.2, b * 1.2; cv.plate(x, y, x + 1.2, y + 1.2, 0.03, 0.008, 0.009, tone=R.uniform(-0.07, 0.07))
            I, X, Y = cv.win(x + 0.09, y + 0.09, x + 1.11, y + 1.11, 0); s = 0.034; u, v = (X + Y) / s, (X - Y) / s
            fu, fv = np.abs((u % 1) - 0.5), np.abs((v % 1) - 0.5); chk = ((np.floor(u) + np.floor(v)) % 2 == 0)
            L = np.where(chk, np.hypot(np.maximum(fu - 0.24, 0), fv * 1.0), np.hypot(fu, np.maximum(fv - 0.24, 0))); st = 1 - ss(0.06, 0.13, L); cv.h[I] += 0.0022 * st; cv.c[I] *= (1 + 0.12 * st)[..., None]; cv.r[I] -= 0.07 * st
            for q in ((0.045, 0.045), (1.155, 0.045), (0.045, 1.155), (1.155, 1.155)): cv.bolt(x + q[0], y + q[1], 0.012)
    finish('floor', cv, 31, dirt=1.0, wear=0.55, scuff=0.5, wearcol=(0.42, 0.42, 0.42), floorish=True, hscale=0.03)


# ================================================================== ceiling / chamfer: 2.4 m tile
def ceil():
    cv = Cv(2.4, 2.4, 1024 / 2.4, WHITE, 0.55); R = np.random.default_rng(12)
    for (x0, y0, x1, y1, k) in ((0, 0, 1.2, 0.8, 'perf'), (1.2, 0, 2.4, 0.8, 'plain'), (0, 0.8, 0.8, 1.6, 'plain'), (0.8, 0.8, 2.4, 1.6, 'duct'), (0, 1.6, 1.6, 2.4, 'vent'), (1.6, 1.6, 2.4, 2.4, 'plain')):
        cv.plate(x0, y0, x1, y1, 0.02, 0.008, 0.008, tone=R.uniform(-0.08, 0.02)); cv.bolts(x0, y0, x1, y1, 0.04, 0.008)
        if k == 'perf':
            I, X, Y = cv.win(x0 + 0.09, y0 + 0.09, x1 - 0.09, y1 - 0.09, 0); s = 0.03; d = np.hypot(((X / s) % 1) - 0.5, ((Y / s) % 1) - 0.5); h = 1 - ss(0.2, 0.3, d); cv.h[I] -= 0.006 * h; cv.c[I] *= (1 - 0.86 * h)[..., None]
        elif k == 'vent': cv.bump(x0 + 0.3, y0 + 0.14, x1 - 0.3, y1 - 0.14, 0.02, 0.008, 0.006, GREY); cv.slots(x0 + 0.36, y0 + 0.18, x1 - 0.36, y1 - 0.18, 10, 0.022, -0.02)
        elif k == 'duct': cv.bump(x0 + 0.08, y0 + 0.2, x1 - 0.08, y1 - 0.2, 0.03, 0.02, 0.02, (0.5, 0.51, 0.52), 0.42, 0.3); [cv.bump(x0 + q, y0 + 0.17, x0 + q + 0.05, y1 - 0.17, 0.005, 0.012, 0.004, GREY, 0.4, 0.5) for q in (0.25, 0.8, 1.32)]
        else: cv.label(x0 + 0.1, y0 + 0.12, 0.2, 0.06, R, bg=(0.68, 0.68, 0.66))
    finish('ceil', cv, 41, dirt=0.7, wear=0.2, scuff=0.12, micro=0.35)


# ================================================================== exterior hull: 4.8 m tile of debris-shield plates
def hull():
    # 1.2 m wide shield panels in columns, joints alternate between two heights; a few access covers, vents and stencils
    cv = Cv(4.8, 4.8, 2048 / 4.8, (0.70, 0.70, 0.685), 0.66); R = np.random.default_rng(3); k = 0
    for c in range(4):
        js = [0, 2.4, 4.8] if c % 2 == 0 else [0, 1.2, 3.6, 4.8]
        for y0, y1 in zip(js[:-1], js[1:]):
            x0, x1 = c * 1.2, c * 1.2 + 1.2; k += 1
            cv.plate(x0, y0, x1, y1, 0.018, 0.009, 0.012, 0.006, tone=R.uniform(-0.035, 0.03))
            for a in np.linspace(x0 + 0.05, x1 - 0.05, 5): cv.bolt(a, y0 + 0.045, 0.0065, False); cv.bolt(a, y1 - 0.045, 0.0065, False)
            for b in np.linspace(y0 + 0.045, y1 - 0.045, max(3, int((y1 - y0) / 0.3)))[1:-1]: cv.bolt(x0 + 0.05, b, 0.0065, False); cv.bolt(x1 - 0.05, b, 0.0065, False)
            if k in (2, 7): # access cover with quarter-turn fasteners
                cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; cv.bump(cx - 0.36, cy - 0.46, cx + 0.36, cy + 0.46, 0.07, 0.006, 0.012); cv.bolts(cx - 0.36, cy - 0.46, cx + 0.36, cy + 0.46, 0.05, 0.012); cv.label(cx - 0.14, cy - 0.05, 0.28, 0.08, R, lines=2)
            if k in (4,): cv.slots(x0 + 0.25, y0 + 0.28, x1 - 0.25, y0 + 0.62, 9, 0.014, -0.02)
            if k in (1, 5, 9): cv.label(x0 + 0.12, y0 + 0.13, 0.26, 0.06, R, lines=2)
    # micrometeorite pits: bright rim, dark floor
    pit = np.zeros_like(cv.h); rim = np.zeros_like(cv.h)
    for _ in range(900):
        x, y, r = R.random() * 4.8, R.random() * 4.8, min(0.0085, 0.0014 * (1 - R.random()) ** -0.5); I, X, Y = cv.win(x - 3 * r, y - 3 * r, x + 3 * r, y + 3 * r, 0); d = np.hypot(X - x, Y - y) / r
        pit[I] = np.maximum(pit[I], 1 - ss(0.5, 1.0, d)); rim[I] = np.maximum(rim[I], np.exp(-((d - 1.25) / 0.35) ** 2)); cv.h[I] += r * (-0.55 * (1 - ss(0.0, 1.0, d)) + 0.12 * np.exp(-((d - 1.1) / 0.3) ** 2))
    cv.c = cv.c * (1 - 0.7 * pit)[..., None] + (0.12 * rim)[..., None]
    # settled dust (grey-brown film, patchy) and thruster / leak streaks
    d1 = fnoise(cv.H, cv.W, 2.4, 91); st = fnoise(cv.H, cv.W, 1.6, 92, aniso=(0.16, 1)); dust = np.clip(0.06 + 0.045 * d1 + 0.07 * np.maximum(st, 0), 0, 0.4); cv.c = cv.c * (1 - dust)[..., None] + dust[..., None] * np.array([0.235, 0.225, 0.205]); cv.r = np.clip(cv.r + 0.3 * dust, 0, 1)
    finish('hull', cv, 51, dirt=0.65, wear=0.45, scuff=0.12, wearcol=(0.45, 0.45, 0.45), micro=0.3)


# ================================================================== sintered / 3D-printed regolith: 3 m tile, ~7 cm beads
def printed():
    N = 1024; H = W = N; ppm = N / 3.0; y = (np.arange(N) + 0.5) / ppm; x = y
    X, Y = np.meshgrid(x, y); L = 3.0 / 42
    wob = 0.012 * fnoise(N, N, 2.2, 5, aniso=(1, 0.5)) * 0.5; lay = (Y + wob) / L; f = lay % 1; idx = np.floor(lay).astype(int) % 42
    R = np.random.default_rng(6); off = R.normal(0, 0.004, 42)[idx]; tone = R.normal(0, 0.05, 42)[idx]; wid = R.normal(0, 0.05, 42)[idx]
    bead = np.sqrt(np.clip(1 - ((f - 0.5) * 2.0) ** 2, 0, 1)); g1, g2 = fnoise(N, N, 0.8, 7, lo=20), fnoise(N, N, 1.8, 8)
    along = fnoise(N, N, 1.4, 9, aniso=(3.0, 0.35), lo=3); h = 0.024 * bead + off + 0.0016 * g1 + 0.002 * along + 0.0012 * g2
    # start / stop blobs, voids, trowelled patches
    for _ in range(46): x0, k = R.random() * 3, R.integers(0, 42); r = R.uniform(0.02, 0.05); d = np.hypot((X - x0 + 1.5) % 3 - 1.5, ((Y - (k + 0.5) * L + 1.5) % 3 - 1.5) * 1.4); h += 0.010 * np.exp(-(d / r) ** 2) * R.choice([1, 1, -1.3])
    ao = cavity(h, ppm, (0.008, 0.025), (0.6, 0.5)); al = np.clip(0.215 * (1 + tone + 0.06 * g2 + 0.05 * along + 0.05 * g1 + 0.6 * wid * 0), 0.03, 0.5)
    c = al[..., None] * np.array([1.0, 0.965, 0.91]); c *= (0.55 + 0.45 * ao)[..., None]
    nxy('printed', h, ppm); save('printed', c, h - h.mean(), ao, np.clip(0.93 + 0.03 * g1, 0, 1), 0.0, 0.08)


# ================================================================== inflatable softgoods: one webbing cell of 0.9 m (2 x 2 cells per tile)
def quilt():
    N = 1024; ppm = N / 1.8; X, Y = np.meshgrid((np.arange(N) + 0.5) / ppm, (np.arange(N) + 0.5) / ppm); C = 0.9
    u, v = (X / C) % 1, (Y / C) % 1; du, dv = np.minimum(u, 1 - u) * C, np.minimum(v, 1 - v) * C; e = np.minimum(du, dv)
    b = (np.sin(np.pi * u) * np.sin(np.pi * v)) ** 0.5; h = 0.085 * b
    lowf = fnoise(N, N, 3.2, 3, hi=9); warp = 0.5 * lowf
    # folds: ridges that start at the webbing, run inwards and die out (sharper towards the strap)
    fold = np.zeros((N, N))
    for (d, along, k) in ((du, Y, 0), (dv, X, 1)):
        ph = along / 0.085 + 1.3 * fnoise(N, N, 3.0, 20 + k, hi=7) + 0.7 * warp; r = 1 - np.abs(((ph % 1) - 0.5) * 2); gate = 0.5 + 0.5 * np.sign(fnoise(N, N, 2.8, 30 + k, hi=11) + 0.15)
        fold += (r ** 2.2) * np.exp(-((d - 0.055) / 0.075) ** 2) * blur(gate, 6)
    h += 0.0085 * blur(fold, 2.2) + 0.004 * lowf * b
    w1, w2 = ss(0.041, 0.037, du), ss(0.041, 0.037, dv); w = np.maximum(w1, w2)
    weave = np.where(w1 > w2, np.sin(Y * 1500) * np.sin(X * 700), np.sin(X * 1500) * np.sin(Y * 700)); near = np.where(w1 > w2, du, dv)
    h = h * (1 - w) + w * (0.020 + 0.0005 * weave - 0.003 * ss(0.026, 0.037, near)); both = np.minimum(w1, w2); h += 0.003 * both
    st = (np.abs(near - 0.029) < 0.0013) & (((np.where(w1 > w2, Y, X) * 70) % 1) < 0.62) & (w > 0.6)
    ao = cavity(h, ppm, (0.012, 0.05, 0.12), (0.3, 0.4, 0.45)); n = fnoise(N, N, 2.6, 8); fine = np.sin(X * 2 * np.pi * 512 / 1.8) * np.sin(Y * 2 * np.pi * 512 / 1.8)
    c = np.ones((N, N, 3)) * np.array([0.66, 0.61, 0.49]) * (1 + 0.035 * n + 0.02 * fine)[..., None]; c = c * (1 - w)[..., None] + w[..., None] * np.array([0.47, 0.45, 0.39]) * (1 + 0.08 * weave)[..., None]; c[st] = (0.74, 0.72, 0.64)
    c = c * (0.35 + 0.65 * ao)[..., None]; d = np.clip(0.10 + 0.10 * n + 0.35 * ss(0.10, 0.03, e) * (1 - w), 0, 0.6); c = c * (1 - d)[..., None] + d[..., None] * np.array([0.25, 0.235, 0.21])
    nxy('quilt', h, ppm); save('quilt', c, h - 0.045, ao, 0.80 + 0.08 * w, 0.0, 0.13)


# ================================================================== crinkled multi-layer insulation foil: 1.2 m tile
def foil():
    N = 1024; ppm = N / 1.2; R = np.random.default_rng(14); X, Y = np.meshgrid((np.arange(N) + 0.5) / N, (np.arange(N) + 0.5) / N); h = np.zeros((N, N))
    for n, a in ((26, 0.011), (90, 0.006), (300, 0.0026)):
        P = R.random((n, 2)); F = np.full((N, N), 9.0); S = np.full((N, N), 9.0); T = R.normal(0, 1, (n, 2)); K = np.zeros((N, N))
        for k in range(n):
            dx = (X - P[k, 0] + 0.5) % 1 - 0.5; dy = (Y - P[k, 1] + 0.5) % 1 - 0.5; d = np.hypot(dx, dy); m = d < F; S = np.where(m, F, np.minimum(S, d)); K = np.where(m, dx * T[k, 0] + dy * T[k, 1], K); F = np.where(m, d, F)
        h += a * (K * np.sqrt(n) * 0.35 + 0.35 * np.exp(-((S - F) * np.sqrt(n) * 5) ** 2))
    ao = cavity(h, ppm, (0.006, 0.02), (0.4, 0.4)); c = np.ones((N, N, 3)) * 0.8 * (0.7 + 0.3 * ao)[..., None]
    nxy('foil', h, ppm); save('foil', c, h - h.mean(), ao, np.clip(0.26 + 0.05 * fnoise(N, N, 1.8, 2), 0.1, 1), 0.92, 0.06)


# ================================================================== craterlets: 26 m tile of regolith relief (power-law crater field, clods, gardening)
def craterlet():
    N = 1024; T = 26.0; ppm = N / T; R = np.random.default_rng(1972); X, Y = np.meshgrid((np.arange(N) + 0.5) / ppm, (np.arange(N) + 0.5) / ppm); h = 0.05 * fnoise(N, N, 3.0, 1, hi=10) + 0.012 * fnoise(N, N, 2.4, 2, lo=8); al = np.zeros((N, N))
    rs = np.sort(0.11 * (1 - R.random(2600)) ** (-1 / 1.9))[::-1]; rs = rs[rs < 1.9]
    for r in rs:
        x, y = R.random() * T, R.random() * T; age = R.random(); dep = r * (0.42 - 0.30 * age); rim = r * (0.085 - 0.06 * age); e = 3.0 * r
        ix = np.arange(int((x - e) * ppm), int((x + e) * ppm) + 1); iy = np.arange(int((y - e) * ppm), int((y + e) * ppm) + 1); I = np.ix_(iy % N, ix % N); A, B = np.meshgrid((ix + 0.5) / ppm, (iy + 0.5) / ppm); d = np.hypot(A - x, (B - y) * R.uniform(0.92, 1.08)) / r
        lev = h[I][d < 1.1].mean() if (d < 1.1).any() else 0; k = 1 - ss(0.75, 1.15, d); h[I] = h[I] * (1 - 0.8 * k * (1 - age * 0.6)) + lev * 0.8 * k * (1 - age * 0.6)
        h[I] += np.where(d < 1, -dep * (1 - d ** 2.1), 0) * ss(1.06, 0.9, d) + rim * np.exp(-((d - 1.05) / 0.32) ** 2); al[I] += (1 - age) ** 3 * (0.10 * np.exp(-((d - 1.0) / 0.55) ** 2))
    # clods and pebbles
    for _ in range(5200): x, y, r = R.random() * T, R.random() * T, 0.022 * (1 - R.random()) ** -0.42; r = min(r, 0.13); ix = np.arange(int((x - 1.5 * r) * ppm), int((x + 1.5 * r) * ppm) + 2); iy = np.arange(int((y - 1.5 * r) * ppm), int((y + 1.5 * r) * ppm) + 2); I = np.ix_(iy % N, ix % N); A, B = np.meshgrid((ix + 0.5) / ppm, (iy + 0.5) / ppm); d = np.hypot(A - x, B - y) / r; h[I] += r * 0.55 * np.sqrt(np.clip(1 - d * d, 0, 1)); al[I] += 0.05 * (d < 1)
    h += 0.006 * fnoise(N, N, 1.4, 3, lo=60); tone = 0.06 * fnoise(N, N, 2.6, 4, hi=14); ao = cavity(h, ppm, (0.06, 0.2, 0.6), (0.4, 0.4, 0.35))
    nxy('craterlet', h, ppm); png(f'{OUT}/craterlet_height.png', np.clip((h - h.mean()) / 1.3 + 0.55, 0, 1)); png(f'{OUT}/craterlet_tone.png', np.clip(0.5 + tone + al - 0.35 * (1 - ao), 0, 1)); print('wrote craterlet %.3f..%.3f' % ((h - h.mean()).min(), (h - h.mean()).max()), flush=True)


# ================================================================== photovoltaic cells: 1.2 m tile
def solar():
    cv = Cv(1.2, 1.2, 1024 / 1.2, (0.012, 0.018, 0.055), 0.16, 0.35); R = np.random.default_rng(4)
    for a in range(8):
        for b in range(8):
            x, y = a * 0.15, b * 0.15; I, X, Y, d = cv.rr(x, y, x + 0.15, y + 0.15, 0.0, pad=0); d = np.hypot(np.maximum(np.abs(X - x - 0.075) - 0.0575, 0), np.maximum(np.abs(Y - y - 0.075) - 0.0575, 0)) - 0.0155; k = d < 0; cv.c[I] = np.where(k[..., None], np.array([0.010, 0.016, 0.050]) * R.uniform(0.75, 1.35) * np.array([1, 1, R.uniform(0.85, 1.15)]), np.array([0.30, 0.31, 0.32])); cv.r[I] = np.where(k, 0.14, 0.5); cv.h[I] -= 0.0008 * (~k)
            f = np.abs(((X - x) / 0.0061) % 1 - 0.5) < 0.09; bb = (np.abs(X - x - 0.05) < 0.0011) | (np.abs(X - x - 0.1) < 0.0011); g = np.abs(((Y - y) / 0.0031) % 1 - 0.5) < 0.12; cv.c[I] = np.where((k & g)[..., None], cv.c[I] * 1.8 + 0.01, cv.c[I]); cv.c[I] = np.where((k & bb)[..., None], np.array([0.34, 0.35, 0.36]), cv.c[I])
    for q in (0.0, 0.6): cv.bump(-0.1, q - 0.012, 1.3, q + 0.012, 0.004, 0.006, 0.004, (0.42, 0.42, 0.43), 0.4, 0.8)
    d = np.clip(0.10 + 0.09 * fnoise(cv.H, cv.W, 2.3, 7), 0, 0.5); cv.c = cv.c * (1 - d)[..., None] + d[..., None] * np.array([0.2, 0.19, 0.17]); cv.r = np.clip(cv.r + d * 0.9, 0, 1)
    save('solar', cv.c, cv.h, cavity(cv.h, cv.ppm), cv.r, cv.m, 0.03)


SETS = dict(wall=wall, floor=floor, ceil=ceil, hull=hull, printed=printed, quilt=quilt, foil=foil, craterlet=craterlet, solar=solar)
for k, f in SETS.items():
    if not ONLY or k in ONLY: f()
