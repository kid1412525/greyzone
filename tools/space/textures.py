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

    def plate(s, x0, y0, x1, y1, r=0.02, gap=0.006, depth=0.007, bev=0.006, lift=0.0, col=None, rough=None, metal=None, tone=0.0, gk=0.18):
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
        s.c[I] = np.where(g[..., None], s.c[I] * gk, s.c[I]); s.r[I] = np.where(g, 0.85, s.r[I])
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


# ================================================================== exterior hull: 4 x 4 single plates of 1.2 m
def sd_poly(X, Y, V, r=0.0):
    """Signed distance to a convex polygon (y down, any order), corners rounded by r."""
    V = [np.array(v, float) for v in V]; c = sum(V) / len(V); n = len(V); L = []
    for i in range(n):
        a, b = V[i], V[(i + 1) % n]; e = (b - a) / np.hypot(*(b - a)); q = np.array([e[1], -e[0]]); q = q if np.dot(q, (a + b) / 2 - c) > 0 else -q; L.append((q, np.dot(q, a) - r))
    P = []
    for i in range(n):
        (q0, c0), (q1, c1) = L[i - 1], L[i]; P.append(np.linalg.solve(np.array([q0, q1]), np.array([c0, c1])))
    d = np.full(X.shape, 1e9); m = np.full(X.shape, -1e9)
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]; e = b - a; t = np.clip(((X - a[0]) * e[0] + (Y - a[1]) * e[1]) / np.dot(e, e), 0, 1); d = np.minimum(d, np.hypot(X - a[0] - t * e[0], Y - a[1] - t * e[1])); m = np.maximum(m, X * L[i][0][0] + Y * L[i][0][1] - L[i][1])
    return np.where(m < 0, -d, d) - r


def hull():
    """space-hull.js picks the plates one by one. After the debris shields of the modules in orbit (NASA photographs): pressed beads, round
    stand-off pads, rivets in dotted squares, sealant joints, cloth blankets, connector plates."""
    P = 1.2; AL, WP, CL, TAN = (0.545, 0.55, 0.555), (0.66, 0.662, 0.65), (0.70, 0.69, 0.655), (0.50, 0.43, 0.30)
    cv = Cv(4 * P, 4 * P, 2048 / (4 * P), WP, 0.6); R = np.random.default_rng(3)
    def base(i, col, rough, metal, gap=0.012): x, y = (i % 4) * P, (i // 4) * P; cv.plate(x, y, x + P, y + P, 0.016, gap, 0.009, 0.007, col=col, rough=rough, metal=metal, tone=R.uniform(-0.025, 0.025)); return x, y
    def bead(x0, y0, x1, y1, f, w=0.021, h=0.011):
        I, X, Y = cv.win(x0, y0, x1, y1, 0); k = np.clip(1 - np.abs(f(X, Y)) / w, 0, 1); k = k * k * (3 - 2 * k); cv.h[I] += h * k; cv.c[I] = cv.c[I] * (1 + 0.10 * k)[..., None]
    def rivet(x, y, r=0.0058): cv.disc(x, y, r, 0.0034, r * 0.8, (0.40, 0.40, 0.41), 0.42, 0.8)
    def row(x0, y0, x1, y1, d=0.052):
        n = max(1, int(round(np.hypot(x1 - x0, y1 - y0) / d)))
        for k in range(n + 1): rivet(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)
    def rim(x, y, a=0.032, b=0.032, d=0.075, h=P): row(x + b, y + a, x + P - b, y + a, d); row(x + b, y + h - a, x + P - b, y + h - a, d); row(x + b, y + a + d, x + b, y + h - a - d, d); row(x + P - b, y + a + d, x + P - b, y + h - a - d, d)
    def pad(x, y, r=0.082): cv.disc(x, y, r, 0.006, 0.006, (0.72, 0.72, 0.70), 0.75, 0.0); cv.disc(x, y, r * 0.34, -0.022, 0.004, (0.010, 0.010, 0.011), 0.9, 0.0)
    def socket(x, y, s=0.115): row(x - s, y - s, x + s, y - s, 0.038); row(x - s, y + s, x + s, y + s, 0.038); row(x - s, y - s + 0.038, x - s, y + s - 0.038, 0.038); row(x + s, y - s + 0.038, x + s, y + s - 0.038, 0.038); cv.disc(x, y, 0.050, 0.004, 0.004, (0.46, 0.38, 0.24), 0.45, 0.6); cv.disc(x, y, 0.018, -0.014, 0.003, (0.012, 0.012, 0.013), 0.8, 0.0); [cv.disc(x + 0.035 * np.cos(a), y + 0.035 * np.sin(a), 0.0045, -0.003, 0.002, (0.05, 0.05, 0.05), 0.7, 0) for a in np.arange(6) * np.pi / 3]
    def tag(x, y, w, h, lines=2, bg=TAN): cv.bump(x - 0.005, y - 0.005, x + w + 0.005, y + h + 0.005, 0.004, 0.0008, 0.001, (0.03, 0.03, 0.03), 0.6, 0); cv.label(x, y, w, h, R, (0.03, 0.03, 0.03), bg, 0)
    def cross(x, y, g=0.062, m=0.072, r=0.05):
        k = g * np.sqrt(2); T = [(m + k, m), (P - m - k, m), (P / 2, P / 2 - k)]
        for q in range(4):
            V = [(P / 2 + (a - P / 2) * c - (b - P / 2) * s, P / 2 + (a - P / 2) * s + (b - P / 2) * c) for a, b in T for c, s in [(round(np.cos(q * np.pi / 2)), round(np.sin(q * np.pi / 2)))]]
            bead(x + 0.02, y + 0.02, x + P - 0.02, y + P - 0.02, lambda X, Y: sd_poly(X, Y, [(x + a, y + b) for a, b in V], r))
    def box(x0, y0, x1, y1, r=0.06): bead(x0 - 0.03, y0 - 0.03, x1 + 0.03, y1 + 0.03, lambda X, Y: (lambda qx, qy: np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r)(np.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2 + r, np.abs(Y - (y0 + y1) / 2) - (y1 - y0) / 2 + r))
    # 0 1: pressed cross, with two pads / without
    x, y = base(0, AL, 0.44, 0.72); cross(x, y); pad(x + 0.6, y + 0.27); pad(x + 0.6, y + 0.93); rim(x, y, d=0.15); tag(x + 1.02, y + 0.80, 0.035, 0.12, 4)
    x, y = base(1, AL, 0.46, 0.72); cross(x, y); rim(x, y, d=0.15)
    # 2: worksite sockets in dotted squares, sealant seam, placard
    x, y = base(2, WP, 0.6, 0.1); rim(x, y); socket(x + 0.32, y + 0.34); socket(x + 0.32, y + 0.90); cv.bump(x + 0.80, y + 0.0, x + 0.835, y + P, 0.012, -0.007, 0.007, (0.20, 0.20, 0.20), 0.85, 0); row(x + 0.765, y + 0.09, x + 0.765, y + P - 0.09, 0.06); row(x + 0.87, y + 0.09, x + 0.87, y + P - 0.09, 0.06); tag(x + 0.94, y + 0.28, 0.17, 0.10, 3); tag(x + 0.50, y + 0.88, 0.20, 0.075, 2)
    # 3: plain skin on stringers
    x, y = base(3, WP, 0.58, 0.1); rim(x, y); [row(x + 0.09, y + q, x + P - 0.09, y + q, 0.065) for q in (0.40, 0.80)]; [row(x + 0.6 + e, y + 0.09, x + 0.6 + e, y + P - 0.09, 0.065) for e in (-0.02, 0.02)]
    # 4: access cover
    x, y = base(4, AL, 0.45, 0.72); rim(x, y, d=0.15); box(x + 0.11, y + 0.11, x + 1.09, y + 1.09, 0.09); I, X, Y, d = cv.plate(x + 0.27, y + 0.24, x + 0.93, y + 0.96, 0.07, 0.012, 0.010, 0.008, 0.006, col=WP, rough=0.58, metal=0.1); [cv.bolt(x + a, y + b, 0.013, True) for a in (0.325, 0.46, 0.6, 0.74, 0.875) for b in (0.295, 0.905)]; [cv.bolt(x + a, y + b, 0.013, True) for a in (0.325, 0.875) for b in (0.45, 0.6, 0.75)]; cv.handle(x + 0.6, y + 0.78, 0.26, True, (0.62, 0.42, 0.08), 0.014); tag(x + 0.45, y + 0.42, 0.30, 0.13, 3)
    # 5: heat rejection louvres
    x, y = base(5, WP, 0.58, 0.1); rim(x, y); cv.bump(x + 0.16, y + 0.16, x + 1.04, y + 1.04, 0.03, -0.018, 0.008, (0.045, 0.046, 0.05), 0.8, 0.1)
    for k in range(9): yy = y + 0.225 + k * 0.094; cv.bump(x + 0.18, yy - 0.030, x + 1.02, yy + 0.022, 0.006, 0.026, 0.024, (0.50, 0.505, 0.51), 0.5, 0.5)
    [cv.bump(x + q - 0.012, y + 0.16, x + q + 0.012, y + 1.04, 0.004, 0.012, 0.004, (0.56, 0.56, 0.56), 0.5, 0.4) for q in (0.45, 0.75)]
    # 6: cloth blanket, tied down with buttons
    x, y = base(6, CL, 0.93, 0.0); I, X, Y = cv.win(x + 0.02, y + 0.02, x + P - 0.02, y + P - 0.02, 0); u, v = (X - x - 0.02) / (P - 0.04) * 3, (Y - y - 0.02) / (P - 0.04) * 3; w1 = fnoise(cv.H, cv.W, 3.2, 61, lo=5, hi=70)[I]; cr = np.zeros_like(X)
    for a in range(4):
        for b in range(4): dx, dy = X - x - 0.02 - a * 0.3867, Y - y - 0.02 - b * 0.3867; rr = np.hypot(dx, dy); cr += np.maximum(0, np.cos(np.arctan2(dy, dx) * (5 + (a * 3 + b) % 3) + a * 2.1 + b)) ** 3 * np.exp(-(rr / 0.10) ** 2) * ss(0.012, 0.05, rr)
    cv.h[I] += 0.030 * (np.abs(np.sin(u * np.pi)) * np.abs(np.sin(v * np.pi))) ** 0.5 + 0.0022 * w1 + 0.005 * cr
    for a in range(1, 3):
        for b in range(1, 3): cv.disc(x + 0.02 + a * 0.3867, y + 0.02 + b * 0.3867, 0.020, 0.012, 0.004, (0.62, 0.62, 0.60), 0.6, 0); cv.disc(x + 0.02 + a * 0.3867, y + 0.02 + b * 0.3867, 0.007, -0.006, 0.002, (0.03, 0.03, 0.03), 0.8, 0)
    for q in (0.012, P - 0.062): cv.bump(x + 0.012, y + q, x + P - 0.012, y + q + 0.05, 0.004, 0.004, 0.004, (0.55, 0.54, 0.51), 0.95, 0)
    # 7: connector plate
    x, y = base(7, WP, 0.6, 0.1); rim(x, y); cv.bump(x + 0.14, y + 0.30, x + 1.06, y + 0.92, 0.03, -0.012, 0.008, (0.36, 0.365, 0.37), 0.5, 0.5); cc = [(0.05, 0.10, 0.22), (0.05, 0.05, 0.055), (0.42, 0.28, 0.08), (0.05, 0.05, 0.055), (0.30, 0.06, 0.03), (0.05, 0.10, 0.22), (0.05, 0.05, 0.055), (0.42, 0.28, 0.08)]
    for k in range(8): px, py = x + 0.27 + (k % 4) * 0.22, y + 0.47 + (k // 4) * 0.27; cv.disc(px, py, 0.066, 0.012, 0.006, (0.50, 0.50, 0.51), 0.38, 0.85); cv.disc(px, py, 0.050, 0.014, 0.008, cc[k], 0.5, 0.1); cv.bump(px - 0.008, py - 0.045, px + 0.008, py + 0.045, 0.004, 0.008, 0.004, cc[k], 0.5, 0.1); tag(px - 0.045, py - 0.118, 0.09, 0.026, 1)
    tag(x + 0.16, y + 0.12, 0.44, 0.11, 2)
    # 8: hit by debris and patched
    x, y = base(8, AL, 0.47, 0.70); cross(x, y); rim(x, y, d=0.15); I, X, Y = cv.win(x, y, x + P, y + P, 0); q = np.hypot((X - x - 0.40) * 0.9, Y - y - 0.72); cv.h[I] = np.where(q < 0.34, cv.h[I] * ss(0.10, 0.34, q), cv.h[I]); cv.h[I] -= 0.018 * np.exp(-(q / 0.17) ** 2); st = np.exp(-(q / 0.30) ** 2) * 0.55; cv.c[I] = cv.c[I] * (1 - st)[..., None] + st[..., None] * np.array([0.08, 0.075, 0.07]); cv.r[I] = np.clip(cv.r[I] + 0.3 * st, 0, 1)
    cv.plate(x + 0.20, y + 0.54, x + 0.62, y + 0.88, 0.05, 0.006, 0.004, 0.004, 0.006, col=(0.60, 0.60, 0.60), rough=0.40, metal=0.8); [row(x + 0.235, y + q, x + 0.585, y + q, 0.05) for q in (0.575, 0.845)]; [row(x + q, y + 0.625, x + q, y + 0.795, 0.056) for q in (0.235, 0.585)]
    # 9: hand-rail sockets, tether ring, big placard
    x, y = base(9, WP, 0.6, 0.1); rim(x, y); socket(x + 0.27, y + 0.60); socket(x + 0.93, y + 0.60); row(x + 0.09, y + 0.30, x + P - 0.09, y + 0.30, 0.065); row(x + 0.09, y + 0.90, x + P - 0.09, y + 0.90, 0.065); tag(x + 0.475, y + 0.52, 0.25, 0.16, 3)
    # 10 11: half plates
    x, y = base(10, AL, 0.45, 0.72); cv.bump(x, y + 0.594, x + P, y + 0.606, 0.002, -0.009, 0.004, (0.10, 0.10, 0.10), 0.85, 0); rim(x, y, d=0.10, h=0.6); rim(x, y + 0.6, d=0.10, h=0.6); [box(x + 0.13, y + q + 0.13, x + 1.07, y + q + 0.47, 0.16) for q in (0, 0.6)]; pad(x + 0.6, y + 0.9, 0.07)
    x, y = base(11, AL, 0.45, 0.72); cv.bump(x + 0.594, y, x + 0.606, y + P, 0.002, -0.009, 0.004, (0.10, 0.10, 0.10), 0.85, 0); [box(x + q + 0.13, y + 0.13, x + q + 0.47, y + 1.07, 0.16) for q in (0, 0.6)]; [row(x + q, y + 0.09, x + q, y + P - 0.09, 0.10) for q in (0.04, 0.56, 0.64, 1.16)]; pad(x + 0.3, y + 0.32, 0.07); pad(x + 0.9, y + 0.88, 0.07)
    # 12 13: frieze, cut anywhere above 0.5 m (seen from its lower edge up)
    x, y = base(12, WP, 0.58, 0.1); y1 = y + P; [row(x + 0.03, y1 - q, x + P - 0.03, y1 - q, 0.057) for q in (0.035, 0.115)]; cv.bump(x, y1 - 0.44, x + P, y1 - 0.17, 0.03, -0.010, 0.012, (0.40, 0.405, 0.41), 0.55, 0.3); [cv.disc(x + q, y1 - 0.305, 0.015, 0.012, 0.004, (0.45, 0.38, 0.22), 0.5, 0.6) for q in (0.15, 0.45, 0.75, 1.05)]; [row(x + 0.03, y1 - q, x + P - 0.03, y1 - q, 0.057) for q in (0.50, 0.62, 0.90)]
    x, y = base(13, AL, 0.46, 0.70); y1 = y + P; rim(x, y, d=0.10); [box(x + q, y1 - 0.44, x + q + 0.46, y1 - 0.10, 0.09) for q in (0.10, 0.64)]; pad(x + 0.33, y1 - 0.27, 0.055); [box(x + q, y1 - 1.06, x + q + 0.46, y1 - 0.58, 0.09) for q in (0.10, 0.64)]
    # 14: foot plate: dark, vented, dusty
    x, y = base(14, (0.17, 0.175, 0.18), 0.62, 0.35); rim(x, y, d=0.10); y1 = y + P; cv.slots(x + 0.20, y1 - 0.50, x + 1.0, y1 - 0.22, 5, 0.022, -0.016); [row(x + 0.09, y1 - q, x + P - 0.09, y1 - q, 0.08) for q in (0.14, 0.62)]
    # 15: smooth skin (corners, coloured bands)
    x, y = base(15, WP, 0.56, 0.1); [row(x + q, y + 0.06, x + q, y + P - 0.06, 0.06) for q in (0.035, P - 0.035)]; [row(x + 0.09, y + q, x + P - 0.09, y + q, 0.065) for q in (0.035, P - 0.035)]
    # joints: grey sealant, not black gaps · bare metal: brushed, blotched by twenty years of ultraviolet
    j = ss(-0.0055, -0.0085, cv.h) * (cv.h > -0.0095); cv.c = cv.c * (1 - 0.8 * j)[..., None] + (0.8 * j)[..., None] * np.array([0.13, 0.13, 0.13])
    br = fnoise(cv.H, cv.W, 1.1, 71, aniso=(1, 0.05)); bl = fnoise(cv.H, cv.W, 2.6, 72, lo=3); m = np.clip(cv.m, 0, 1); cv.r = np.clip(cv.r + m * (0.045 * br + 0.05 * bl), 0.2, 1); cv.c = cv.c * (1 + m * (0.035 * br + 0.05 * bl))[..., None]
    for _ in range(420):      # micrometeorite pits: bright rim, dark floor
        x, y, r = R.random() * 4.8, R.random() * 4.8, min(0.0085, 0.0016 * (1 - R.random()) ** -0.5); I, X, Y = cv.win(x - 3 * r, y - 3 * r, x + 3 * r, y + 3 * r, 0); d = np.hypot(X - x, Y - y) / r; a, b = 1 - ss(0.5, 1.0, d), np.exp(-((d - 1.25) / 0.35) ** 2); cv.h[I] += r * (-0.55 * (1 - ss(0.0, 1.0, d)) + 0.12 * b); cv.c[I] = cv.c[I] * (1 - 0.7 * a)[..., None] + (0.10 * b)[..., None]
    # settled dust and streaks below ledges
    st = fnoise(cv.H, cv.W, 1.6, 92, aniso=(0.16, 1)); dust = np.clip(0.05 + 0.04 * fnoise(cv.H, cv.W, 2.4, 91) + 0.06 * np.maximum(st, 0), 0, 0.35); cv.c = cv.c * (1 - dust)[..., None] + dust[..., None] * np.array([0.235, 0.225, 0.205]); cv.r = np.clip(cv.r + 0.35 * dust, 0, 1); cv.m = cv.m * (1 - 1.2 * dust)
    finish('hull', cv, 51, dirt=0.6, wear=0.30, scuff=0.10, wearcol=(0.50, 0.50, 0.50), micro=0.3)


# ================================================================== sintered / 3D-printed regolith: 3 m tile, ~7 cm beads
def printed():
    """Printed regolith (cf. the CHAPEA habitat walls at NASA JSC): smooth rounded beads of about 5 cm, wavy joints that follow the layer below, start / stop seams,
    a cold joint every dozen layers, small voids, pale dust lying on the upper side of every bead. 3.0 m tile."""
    N = 1024; H = W = N; ppm = N / 3.0; x = (np.arange(N) + 0.5) / ppm; X, Y = np.meshgrid(x, x); NL = 60; L = 3.0 / NL; R = np.random.default_rng(6)
    # joint lines: walk upwards, every line keeps most of the waviness of the one below; blended back at the end so that the tile closes
    def wave(sd, beta, lo, hi): return fnoise(4, N, beta, sd, lo=lo, hi=hi)[0]
    lines = np.zeros((NL + 1, N)); prev = np.zeros(N)
    for k in range(NL): n = wave(1000 + k, 1.6, 1, 60); n /= n.std() + 1e-9; prev = prev * 0.80 + 0.0021 * n + R.normal(0, 0.0014); lines[k] = prev
    e = np.linspace(0, 1, NL + 1)[:, None]; lines[NL] = lines[0]; bl = np.clip((e - 0.86) / 0.14, 0, 1); lines = lines * (1 - bl) + lines[0] * bl; lines += (np.arange(NL + 1) * L)[:, None]
    # rows count downwards in the picture: layer 0 is at the bottom of the wall
    up = 3.0 - Y; idx = np.zeros((N, N), int); f = np.zeros((N, N)); hb = np.zeros((N, N))
    lo_, hi_ = lines[:-1], lines[1:]
    for k in range(-1, NL + 1):
        a, c = lo_[k % NL] + 3.0 * (k // NL), hi_[k % NL] + 3.0 * (k // NL); m = (up >= a) & (up < c); idx[m] = k % NL; f[m] = ((up - a) / (c - a))[m]; hb[m] = np.broadcast_to(c - a, (N, N))[m]
    depth = 0.0105 * np.clip(hb / L, 0.7, 1.35); u = np.abs(f * 2 - 1); bead = depth * (1 - u ** 2.5) ** 0.55; off = R.normal(0, 0.0017, NL)[idx]
    drag, sand, lump = fnoise(N, N, 1.6, 9, aniso=(0.30, 3.0), lo=2), fnoise(N, N, 0.5, 7, lo=90), fnoise(N, N, 2.6, 8, lo=2, hi=60)
    h = bead + off + 0.0011 * drag + 0.00032 * sand + 0.0010 * lump
    # cold joints: the printer stopped for the night
    cold = np.array([k in (11, 26, 38, 53) for k in range(NL)])[idx]; cj = cold * np.exp(-(f / 0.16) ** 2); h -= 0.004 * cj
    # start / stop seams: the bead ends in a blob and a gap; now and then a lump that dropped off the nozzle
    for _ in range(9):
        k = R.integers(0, NL); xs = R.random() * 3; dx = (X - xs + 1.5) % 3 - 1.5; m = idx == k; h += m * (0.0042 * np.exp(-((np.abs(dx) - 0.026) / 0.018) ** 2) - 0.0045 * np.exp(-(dx / 0.007) ** 2)) * (1 - u ** 4)
    for _ in range(26): xs, ys, r = R.random() * 3, R.random() * 3, R.uniform(0.006, 0.017); d = np.hypot((X - xs + 1.5) % 3 - 1.5, ((Y - ys + 1.5) % 3 - 1.5) * 0.8); h += 0.0040 * np.exp(-(d / r) ** 4) * R.choice([1, 1, -1.4])
    p = fnoise(N, N, 0.1, 303, lo=110, hi=330); po = ss(2.0, 2.9, p + 0.9 * (u > 0.7)); h -= 0.0024 * po
    ao = cavity(h, ppm, (0.006, 0.018), (0.55, 0.42)); tone = R.normal(0, 0.036, NL)[idx] + 0.055 * np.repeat(R.normal(0, 1, 5), [11, 15, 12, 15, 7])[idx]
    dust = np.clip(ss(0.35, 1.0, f) * (0.75 + 0.35 * lump), 0, 1); al = 0.205 * (1 + tone + 0.030 * drag + 0.035 * sand + 0.045 * lump) * (1 - 0.30 * po) * (1 - 0.18 * cj)
    c = np.clip(al, 0.03, 0.5)[..., None] * np.array([1.0, 0.965, 0.915]); c = c * (1 - 0.34 * dust[..., None]) + np.array([0.262, 0.252, 0.234]) * 0.34 * dust[..., None]; c *= (0.62 + 0.38 * ao)[..., None]
    nxy('printed', h, ppm); save('printed', c, h - h.mean(), ao, np.clip(0.93 + 0.02 * sand, 0, 1), 0.0, 0.08)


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
    N = 1024; T = 26.0; ppm = N / T; R = np.random.default_rng(1972); X, Y = np.meshgrid((np.arange(N) + 0.5) / ppm, (np.arange(N) + 0.5) / ppm); h = 0.03 * fnoise(N, N, 3.0, 1, hi=6) + 0.004 * fnoise(N, N, 2.4, 2, lo=8); al = np.zeros((N, N))
    rs = np.sort(0.12 * (1 - R.random(1500)) ** (-1 / 1.75))[::-1]; rs = rs[rs < 2.4]
    for r in rs:
        x, y = R.random() * T, R.random() * T; age = R.random(); dep = r * (0.36 - 0.24 * age); rim = r * (0.095 - 0.065 * age); e = 3.0 * r
        ix = np.arange(int((x - e) * ppm), int((x + e) * ppm) + 1); iy = np.arange(int((y - e) * ppm), int((y + e) * ppm) + 1); I = np.ix_(iy % N, ix % N); A, B = np.meshgrid((ix + 0.5) / ppm, (iy + 0.5) / ppm); d = np.hypot(A - x, (B - y) * R.uniform(0.92, 1.08)) / r
        lev = h[I][d < 1.1].mean() if (d < 1.1).any() else 0; k = 1 - ss(0.75, 1.15, d); h[I] = h[I] * (1 - 0.8 * k * (1 - age * 0.6)) + lev * 0.8 * k * (1 - age * 0.6)
        h[I] += np.where(d < 1, -dep * (1 - d ** 2.1), 0) * ss(1.06, 0.9, d) + rim * np.exp(-((d - 1.05) / 0.32) ** 2); al[I] += (1 - age) ** 3 * (0.10 * np.exp(-((d - 1.0) / 0.55) ** 2))
    # clods and pebbles
    for _ in range(5200): x, y, r = R.random() * T, R.random() * T, 0.022 * (1 - R.random()) ** -0.42; r = min(r, 0.13); ix = np.arange(int((x - 1.5 * r) * ppm), int((x + 1.5 * r) * ppm) + 2); iy = np.arange(int((y - 1.5 * r) * ppm), int((y + 1.5 * r) * ppm) + 2); I = np.ix_(iy % N, ix % N); A, B = np.meshgrid((ix + 0.5) / ppm, (iy + 0.5) / ppm); d = np.hypot(A - x, B - y) / r; h[I] += r * 0.55 * np.sqrt(np.clip(1 - d * d, 0, 1)); al[I] += 0.05 * (d < 1)
    h += 0.003 * fnoise(N, N, 1.4, 3, lo=60); tone = 0.06 * fnoise(N, N, 2.6, 4, hi=14); ao = cavity(h, ppm, (0.06, 0.2, 0.6), (0.4, 0.4, 0.35))
    nxy('craterlet', h, ppm); png(f'{OUT}/craterlet_height.png', np.clip((h - h.mean()) / 1.3 + 0.55, 0, 1)); png(f'{OUT}/craterlet_tone.png', np.clip(0.5 + tone + al - 0.35 * (1 - ao), 0, 1)); print('wrote craterlet %.3f..%.3f' % ((h - h.mean()).min(), (h - h.mean()).max()), flush=True)


# ================================================================== photovoltaic cells: 1.2 m tile
def solar():
    cv = Cv(1.2, 1.2, 1024 / 1.2, (0.012, 0.018, 0.055), 0.16, 0.35); R = np.random.default_rng(4)
    for a in range(8):
        for b in range(8):
            x, y = a * 0.15, b * 0.15; I, X, Y, d = cv.rr(x, y, x + 0.15, y + 0.15, 0.0, pad=0); d = np.hypot(np.maximum(np.abs(X - x - 0.075) - 0.0575, 0), np.maximum(np.abs(Y - y - 0.075) - 0.0575, 0)) - 0.0155; k = d < 0; cv.c[I] = np.where(k[..., None], np.array([0.010, 0.016, 0.050]) * R.uniform(0.75, 1.35) * np.array([1, 1, R.uniform(0.85, 1.15)]), np.array([0.30, 0.31, 0.32])); cv.r[I] = np.where(k, 0.14, 0.5); cv.h[I] -= 0.0008 * (~k)
            f = np.abs(((X - x) / 0.0061) % 1 - 0.5) < 0.09; bb = (np.abs(X - x - 0.05) < 0.0011) | (np.abs(X - x - 0.1) < 0.0011); g = np.abs(((Y - y) / 0.0031) % 1 - 0.5) < 0.12; cv.c[I] = np.where((k & g)[..., None], cv.c[I] * 1.8 + 0.01, cv.c[I]); cv.c[I] = np.where((k & bb)[..., None], np.array([0.34, 0.35, 0.36]), cv.c[I])
    for q in (0.0, 0.6): cv.bump(-0.1, q - 0.012, 1.3, q + 0.012, 0.004, 0.006, 0.004, (0.42, 0.42, 0.43), 0.4, 0.8)
    # moon dust on glass: an even, very thin film of fine grains, and a drift of it against the lower frame of each module (no clouds)
    yy = (np.arange(cv.H) + 0.5) / cv.H * 1.2; up = (0.588 - yy % 0.6) % 0.6; drift = np.exp(-up / 0.022)[:, None] * np.clip(0.55 + 0.3 * fnoise(cv.H, cv.W, 1.6, 7, lo=8), 0, 1)
    d = np.clip(0.030 + 0.010 * fnoise(cv.H, cv.W, 0.5, 8, lo=60) + 0.42 * drift, 0, 0.6); cv.c = cv.c * (1 - d)[..., None] + d[..., None] * np.array([0.2, 0.19, 0.17]); cv.r = np.clip(cv.r + d * 0.9, 0, 1)
    save('solar', cv.c, cv.h, cavity(cv.h, cv.ppm), cv.r, cv.m, 0.03)


# ================================================================== rooms of the 3rd pass: each kind of room gets a skin of its own
def comp():
    """White moulded composite shells (living quarters, corridors, medical), drawn as one wall bay of 2.4 m: tall kick panels, a narrow service strip at hip height with pull tabs
    and connectors, large upper shells. Joints line up vertically and are hair-thin; only the pieces that come off for service carry screws."""
    cv = Cv(2.4, 2.4, 1024 / 2.4, (0.655, 0.645, 0.615), 0.44); R = np.random.default_rng(61); ro = (0.44 + 0.045 * k for k in (1, -1, 0, 1.2, -0.6, -1, 0.8, 0))
    def P(x0, y0, x1, y1, r=0.028, t=0.0):      # hairline joint; a rolled edge that catches the light; each shell from another batch: tone and gloss of its own
        I, X, Y, d = cv.plate(x0, y0, x1, y1, r, 0.0034, 0.0060, 0.010, tone=t, rough=next(ro), gk=0.42); e = np.exp(-((d + 0.0050) / 0.0028) ** 2); cv.c[I] *= (1 + 0.13 * e)[..., None]; cv.r[I] -= 0.08 * e
    H = 2.4; up = lambda y: H - y      # v runs downwards in the picture; the wall is described from the floor
    P(0, up(0.98), 1.2, up(0), t=-0.045); P(1.2, up(0.98), 2.4, up(0), t=0.03)
    P(0, up(1.22), 0.6, up(0.98), 0.02, 0.03); P(0.6, up(1.22), 1.8, up(0.98), 0.02, -0.05); P(1.8, up(1.22), 2.4, up(0.98), 0.02, 0.0)
    P(0, up(2.4), 0.6, up(1.22), t=0.035); P(0.6, up(2.4), 1.8, up(1.22), t=0.0); P(1.8, up(2.4), 2.4, up(1.22), t=-0.045)
    for x0, y0, x1, y1 in ((0.6, 0.98, 1.8, 1.22), (1.2, 0, 2.4, 0.98)):      # the two pieces with screws: service strip, one kick panel
        for x in (x0 + 0.05, x1 - 0.05) if x1 - x0 < 1 else (x0 + 0.05, (x0 + x1) / 2, x1 - 0.05):
            for y in (y0 + 0.045, y1 - 0.045): cv.disc(x, up(y), 0.0105, -0.0016, 0.0025); cv.disc(x, up(y), 0.0070, 0.0012, 0.0025, (0.46, 0.46, 0.45), 0.35, 0.5)
    for x in (0.30, 2.10):                                                   # recessed pull tabs of the two small doors in the strip
        I, X, Y = cv.win(x - 0.07, up(1.13), x + 0.07, up(1.07), 0.01); d = np.maximum(np.abs(X - x) - 0.045, 0); q = np.hypot(d, Y - up(1.10)); m = 1 - ss(0.016, 0.022, q); cv.h[I] -= 0.007 * m; cv.c[I] *= (1 - 0.45 * m)[..., None]
    for x in (0.95, 1.10): cv.disc(x, up(1.10), 0.024, 0.003, 0.003, (0.30, 0.30, 0.30), 0.4, 0.6); cv.disc(x, up(1.10), 0.014, -0.005, 0.003, (0.05, 0.05, 0.05), 0.6, 0.2)      # two utility connectors
    cv.label(1.36, up(1.135), 0.17, 0.05, R, bg=(0.60, 0.59, 0.56)); cv.label(0.07, up(2.31), 0.15, 0.045, R, bg=(0.60, 0.59, 0.56)); cv.h += 0.0011 * fnoise(cv.H, cv.W, 3.2, 63, hi=9)
    # hands and shoulders: soft grey smudges, most of them between hip and shoulder; boot marks above the floor
    Y = 2.4 - (np.arange(cv.H) + 0.5)[:, None] / cv.ppm; band = 0.35 + 0.9 * np.exp(-((Y - 1.25) / 0.35) ** 2) + 0.8 * np.exp(-(Y / 0.16) ** 2)
    m = np.clip(fnoise(cv.H, cv.W, 2.4, 64, lo=2) * 0.5 - 0.25, 0, 1) * band; cv.c *= (1 - 0.12 * m)[..., None]; cv.r = np.clip(cv.r + 0.16 * m, 0, 1)
    finish('comp', cv, 65, dirt=0.32, wear=0.16, scuff=0.26, grain=0.010, micro=0.25, hscale=0.04)


def deck():
    """Trapezoidal steel deck (roofs of the workshops): 0.2 m pitch, galvanised and painted dark, side laps with screws."""
    cv = Cv(1.2, 1.2, 1024 / 1.2, (0.17, 0.176, 0.184), 0.56, 0.25); X, Y = np.meshgrid((np.arange(cv.W) + 0.5) / cv.ppm, (np.arange(cv.H) + 0.5) / cv.ppm)
    f = (X / 0.2) % 1; d = np.abs(f - 0.5) * 2; k = 1 - ss(0.36, 0.62, d); cv.h += 0.046 * k; stiff = np.exp(-((d - 0.0) / 0.10) ** 2); cv.h -= 0.004 * stiff
    n = fnoise(cv.H, cv.W, 1.1, 71, lo=8); cv.c *= (1 + 0.07 * n)[..., None]; cv.r = np.clip(cv.r + 0.05 * n, 0, 1)
    for x in (0.0, 0.6):
        I, XX, YY = cv.win(x - 0.006, 0, x + 0.006, 1.2, 0); cv.c[I] *= 0.35
        for y in np.arange(0.15, 1.2, 0.3): cv.bolt(x + 0.03, y, 0.0075, False)
    st = np.maximum(fnoise(cv.H, cv.W, 1.8, 72, aniso=(0.12, 1)), 0); cv.c = cv.c * (1 - 0.12 * st)[..., None] + (0.010 * st)[..., None]
    finish('deck', cv, 73, dirt=0.85, wear=0.35, scuff=0.05, wearcol=(0.33, 0.33, 0.34), hscale=0.12)


def perf():
    """Perforated steel sheet of the tool walls: 9 mm holes every 25 mm, folded edge every 0.6 m."""
    cv = Cv(0.6, 0.6, 1024 / 0.6, (0.36, 0.385, 0.40), 0.46, 0.15); X, Y = np.meshgrid((np.arange(cv.W) + 0.5) / cv.ppm, (np.arange(cv.H) + 0.5) / cv.ppm)
    s = 0.025
    for w in ((-0.0011, 0, 0.0011, 0.6), (0, -0.0011, 0.6, 0.0011)): I, XX, YY = cv.win(*w, 0); cv.h[I] -= 0.003; cv.c[I] *= 0.2; cv.r[I] = 0.85
    d = np.hypot(((X / s) % 1) - 0.5, ((Y / s) % 1) - 0.5) * s; e = np.minimum.reduce([X, Y, 0.6 - X, 0.6 - Y]) > 0.022
    h = (1 - ss(0.0040, 0.0050, d)) * e; cv.h -= 0.006 * h; cv.c *= (1 - 0.93 * h)[..., None]; cv.r = np.clip(cv.r + 0.3 * h, 0, 1); cv.m *= (1 - h)
    finish('perf', cv, 81, dirt=0.5, wear=0.5, scuff=0.35, micro=0.3, hscale=0.03)


def felt():
    """Pressed felt with V grooves every 60 mm: control room and quiet rooms (tinted per room)."""
    cv = Cv(1.2, 1.2, 1024 / 1.2, (0.52, 0.52, 0.52), 0.97); X, Y = np.meshgrid((np.arange(cv.W) + 0.5) / cv.ppm, (np.arange(cv.H) + 0.5) / cv.ppm)
    g = np.abs(((X / 0.06) % 1) - 0.5) * 0.06; k = 1 - ss(0.0, 0.0065, 0.03 - g); cv.h -= 0.008 * k; f1, f2 = fnoise(cv.H, cv.W, 0.6, 91, lo=60), fnoise(cv.H, cv.W, 1.0, 92, lo=25, aniso=(2.2, 0.6))
    cv.h += 0.00045 * f1 + 0.0003 * f2; cv.c *= (1 + 0.085 * f1 + 0.05 * f2)[..., None]; cv.c *= (1 - 0.45 * k)[..., None]
    I, XX, YY = cv.win(0, -0.004, 1.2, 0.004, 0); cv.h[I] -= 0.006; cv.c[I] *= 0.4
    finish('felt', cv, 93, dirt=0.35, wear=0.0, scuff=0.0, micro=0.2, hscale=0.03)


def ply():
    """Bamboo laminate (the farm's only timber): 20 mm strips with nodes, boards of 0.6 x 1.2 m, oiled."""
    cv = Cv(1.2, 1.2, 1024 / 1.2, (0.43, 0.285, 0.140), 0.52); X, Y = np.meshgrid((np.arange(cv.W) + 0.5) / cv.ppm, (np.arange(cv.H) + 0.5) / cv.ppm); R = np.random.default_rng(101)
    i = np.floor(X / 0.02).astype(int) % 60; tone = R.normal(0, 0.10, 60)[i]; warm = R.normal(0, 0.05, 60)[i]; fib = fnoise(cv.H, cv.W, 0.9, 102, lo=6, aniso=(0.05, 1.0)); fine = fnoise(cv.H, cv.W, 0.5, 103, lo=60, aniso=(0.06, 1.0))
    c = cv.c * (1 + tone + 0.07 * fib + 0.05 * fine)[..., None]; c[..., 0] *= 1 + warm * 0.5; c[..., 2] *= 1 - warm
    e = np.abs(((X / 0.02) % 1) - 0.5) * 0.02; line = 1 - ss(0.0, 0.0011, 0.01 - e); c *= (1 - 0.30 * line)[..., None]; cv.h -= 0.00035 * line
    for k in range(60):
        for _ in range(R.integers(2, 5)):
            y = R.random() * 1.2; I, XX, YY = cv.win(k * 0.02 + 0.0006, y - 0.006, k * 0.02 + 0.0194, y + 0.006, 0); q = np.exp(-((YY - y) / 0.0022) ** 2); c[I] *= (1 - 0.42 * q)[..., None]; cv.h[I] += 0.00025 * q
    cv.c = c
    for x in (0.0, 0.6): cv.plate(x, 0, x + 0.6, 1.2, 0.002, 0.003, 0.003, 0.0025)
    finish('ply', cv, 104, dirt=0.35, wear=0.15, scuff=0.22, wearcol=(0.50, 0.36, 0.20), grain=0.0, micro=0.12, hscale=0.02)


def rub():
    """Recycled rubber floor (gym, workshop): black crumb with a few pale and blue specks, 1.2 m sheets."""
    cv = Cv(1.2, 1.2, 1024 / 1.2, (0.040, 0.041, 0.043), 0.88); n1 = fnoise(cv.H, cv.W, 0.2, 111, lo=90, hi=330); cv.h += 0.0005 * n1; cv.c *= (1 + 0.32 * np.clip(n1, -1.5, 2.0))[..., None]
    for s, th, col in ((112, 2.75, (0.30, 0.31, 0.31)), (113, 3.0, (0.05, 0.13, 0.26))): q = blur(np.random.default_rng(s).standard_normal((cv.H, cv.W)), 1.7); q /= q.std(); m = ss(th - 0.15, th + 0.05, q); cv.c = cv.c * (1 - m)[..., None] + m[..., None] * np.array(col)
    I, X, Y = cv.win(-0.003, 0, 0.003, 1.2, 0); cv.h[I] -= 0.002; cv.c[I] *= 0.4; I, X, Y = cv.win(0, -0.003, 1.2, 0.003, 0); cv.h[I] -= 0.002; cv.c[I] *= 0.4
    d = np.clip(0.5 + 0.55 * fnoise(cv.H, cv.W, 2.6, 114), 0, 1.6) * 0.055; cv.c = cv.c * (1 - d)[..., None] + d[..., None] * np.array([0.23, 0.22, 0.20])
    finish('rub', cv, 115, dirt=0.15, wear=0.0, scuff=0.0, grain=0.03, micro=0.1, hscale=0.02)


def pave():
    """Sintered regolith pavers of the landing pads, the hangar apron and the paths: 4.8 m tile, blocks of 0.6 m in a running bond. Dark glassy basalt with pores,
    chipped corners packed with pale dust, a few cracked blocks, each block baked to its own tone and laid a hair higher or lower."""
    cv = Cv(4.8, 4.8, 2048 / 4.8, (0.120, 0.1155, 0.109), 0.66); R = np.random.default_rng(301); DU = np.array([0.225, 0.215, 0.196]); jd = np.full_like(cv.h, 9.0); nz = fnoise(cv.H, cv.W, 1.7, 306, lo=22)
    for r in range(8):
        for q in range(8):
            x0, y0 = q * 0.6 + (r % 2) * 0.3, r * 0.6; I, X, Y, d = cv.rr(x0 + 0.004, y0 + 0.004, x0 + 0.596, y0 + 0.596, 0.022, 0.012); n = d < 0; t = R.normal(0, 0.115); lift = R.normal(0, 0.0014); gx, gy = R.normal(0, 0.0022, 2)
            face = 1 - ss(-0.014, 0.0, d); hh = lift + gx * (X - x0 - 0.3) + gy * (Y - y0 - 0.3) - 0.0085 * (1 - face); cv.h[I] = np.where(n, hh, np.where(d < 0.01, np.minimum(cv.h[I], -0.0095), cv.h[I])); cv.c[I] = np.where(n[..., None], cv.c[I] * (1 + t) * np.array([1 + R.normal(0, 0.012), 1.0, 1 + R.normal(0, 0.014)]), cv.c[I]); cv.r[I] = np.where(n, 0.66 + R.normal(0, 0.05), cv.r[I]); jd[I] = np.minimum(jd[I], np.abs(d))
            # chipped corners and edges
            for cx, cy in ((x0, y0), (x0 + 0.6, y0), (x0, y0 + 0.6), (x0 + 0.6, y0 + 0.6)):
                if R.random() < 0.34: rr = R.uniform(0.018, 0.055); J, X, Y = cv.win(cx - rr * 1.6, cy - rr * 1.6, cx + rr * 1.6, cy + rr * 1.6, 0); a = R.uniform(0, 3.14); e = R.uniform(0.55, 1.0); u = (X - cx) * np.cos(a) + (Y - cy) * np.sin(a); v = (-(X - cx) * np.sin(a) + (Y - cy) * np.cos(a)) / e; k = 1 - ss(0.80, 1.0, np.hypot(u, v) / (rr * np.clip(1 + 0.42 * nz[J], 0.35, 1.55))); cv.h[J] -= 0.006 * k; cv.c[J] = cv.c[J] * (1 - 0.72 * k)[..., None] + (0.72 * k)[..., None] * DU; cv.r[J] = np.maximum(cv.r[J], 0.9 * k)
            # one block in nine is cracked right through
            if R.random() < 0.11:
                a = R.uniform(0, 3.14); px, py = x0 + R.uniform(0.18, 0.42), y0 + R.uniform(0.18, 0.42); J, X, Y = cv.win(x0 + 0.01, y0 + 0.01, x0 + 0.59, y0 + 0.59, 0); u = (X - px) * np.cos(a) + (Y - py) * np.sin(a); v = -(X - px) * np.sin(a) + (Y - py) * np.cos(a); w = 0.030 * np.sin(u * 13 + R.uniform(0, 6)) * np.sin(u * 5) + 0.008 * np.sin(u * 47); k = 1 - ss(0.0014, 0.0036, np.abs(v - w)); cv.h[J] -= 0.004 * k; cv.c[J] *= (1 - 0.55 * k)[..., None]
    # melt skin: smooth dark glass in patches, pores where the gas came out
    g = fnoise(cv.H, cv.W, 2.2, 302, lo=3); gl = ss(0.35, 1.3, g); cv.c *= (1 - 0.16 * gl)[..., None]; cv.r -= 0.17 * gl; p = fnoise(cv.H, cv.W, 0.1, 303, lo=110, hi=420); po = ss(1.55, 2.3, p) * (1 - 0.6 * gl); cv.h -= 0.0016 * po; cv.c *= (1 - 0.5 * po)[..., None]
    # pale dust in the joints and as a thin film, thicker in places
    f = fnoise(cv.H, cv.W, 2.5, 304); j = np.clip(1 - ss(0.0, 0.010, jd) + 0.35 * np.exp(-jd / 0.03), 0, 1) * np.clip(0.72 + 0.25 * f, 0.2, 1); film = np.clip(0.14 + 0.10 * f, 0, 0.4) * (1 - 0.35 * gl); k = np.clip(np.maximum(j * 0.86, film), 0, 1); cv.c = cv.c * (1 - k)[..., None] + k[..., None] * DU; cv.r = np.clip(cv.r + 0.3 * k, 0, 1); cv.h += 0.0030 * np.clip(j - 0.4, 0, 1)
    finish('pave', cv, 305, dirt=0.12, wear=0.10, scuff=0.16, wearcol=(0.20, 0.195, 0.185), floorish=True, grain=0.05, micro=1.2, hscale=0.03)


SETS = dict(pave=pave, wall=wall, floor=floor, ceil=ceil, hull=hull, printed=printed, quilt=quilt, foil=foil, craterlet=craterlet, solar=solar, comp=comp, deck=deck, perf=perf, felt=felt, ply=ply, rub=rub)
for k, f in SETS.items():
    if not ONLY or k in ONLY: f()
