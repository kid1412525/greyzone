"""Leaf cards of the hydroponics (2 × 2 atlas, straight alpha): lettuce · basil · carrot top · withered.
   python3 -I tools/space/leaves.py  →  public/textures/space/leaves_c.webp
   Each cell: stem at the bottom centre, tip at the top. Painted at 4× and reduced."""
import sys, os, math, random
sys.path.append('/Users/kid1412525/Library/Python/3.9/lib/python/site-packages')
from PIL import Image, ImageDraw, ImageFilter, ImageChops
N, SS = 512, 4; W = N * SS; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/textures/space/leaves_c.webp')

def width(kind, t):                       # half width of the blade at height t (0 stem … 1 tip), in cell units
    if kind == 'lettuce' or kind == 'dead':       # narrow at the stem, broad above the middle
        k = min(1, t / 0.64); w = 0.10 + 0.90 * k * k * (3 - 2 * k); e = max(0, (t - 0.64) / 0.36); return 0.43 * w * math.sqrt(max(0, 1 - e * e))
    if kind == 'basil': return 0.36 * math.sin(max(0, min(1, (t - 0.10) / 0.90)) ** 0.8 * math.pi) ** 0.9
    return 0.4

def blade(kind, seed, base, edge, rib, amp, freq):
    rnd = random.Random(seed); im = Image.new('RGB', (W, W), base); m = Image.new('L', (W, W), 0); d = ImageDraw.Draw(m)
    y0, y1 = W * 0.985, W * 0.02; ph = [rnd.random() * 6.28 for _ in range(6)]; M = 420
    def outline(s, k=1.0):
        P = []
        for i in range(M + 1):
            t = i / M; w = width(kind, t) * k; r = amp * (0.35 + 0.65 * t) * (math.sin(t * freq + ph[0] + s) * 0.6 + math.sin(t * freq * 2.3 + ph[1] * s) * 0.4 + math.sin(t * freq * 4.7 + ph[2]) * 0.25); P.append((W / 2 + s * W * max(0.004, w + (r if w > 0.05 else 0)), y0 + (y1 - y0) * min(0.995, t * 0.95 + (r * 0.9 if t > 0.75 else 0))))
        return P
    a, b = outline(-1), outline(1); d.polygon(a + b[::-1], fill=255)
    # light and dark of the blistered surface
    shade = Image.new('L', (W, W), 128); s = ImageDraw.Draw(shade)
    for _ in range(1500 if kind != 'basil' else 500):
        x, y, r = rnd.random() * W, rnd.random() * W, W * (0.007 + 0.016 * rnd.random()); v = 128 + int((rnd.random() - 0.45) * (70 if kind != 'basil' else 34)); s.ellipse([x - r, y - r * 1.4, x + r, y + r * 1.4], fill=v)
    shade = shade.filter(ImageFilter.GaussianBlur(W * 0.006))
    # edges: another tone
    inner = Image.new('L', (W, W), 0); ImageDraw.Draw(inner).polygon(outline(-1, 0.66) + outline(1, 0.66)[::-1], fill=255); inner = inner.filter(ImageFilter.GaussianBlur(W * 0.05)); im = Image.composite(im, Image.new('RGB', (W, W), edge), inner)
    # ribs: one in the middle, side ribs curving up, a net between them
    v = Image.new('L', (W, W), 0); q = ImageDraw.Draw(v)
    for i in range(60):
        t = i / 60; w = W * (0.034 if kind == 'lettuce' else 0.015) * (1 - t) ** 0.9 + 3; y = y0 + (y1 - y0) * t; q.ellipse([W / 2 - w, y - W * 0.012, W / 2 + w, y + W * 0.012], fill=235)
    for k in range(9 if kind == 'lettuce' else 7):
        t0 = 0.10 + k * (0.085 if kind == 'lettuce' else 0.105)
        for s2 in (-1, 1):
            P = []
            for i in range(26):
                f = i / 25; t = t0 + f * 0.20 + f * f * 0.10; w = width(kind, min(0.98, t0 + 0.22)) * 0.97; P.append((W / 2 + s2 * W * w * f, y0 + (y1 - y0) * min(0.99, t)))
            for i in range(25): q.line([P[i], P[i + 1]], fill=int(200 * (1 - i / 32)), width=max(3, int(W * 0.0095 * (1 - i / 30))))
            for i in range(5, 24, 4):
                x, y = P[i]; e = (x + s2 * W * 0.035 * rnd.random(), y - W * (0.045 + 0.03 * rnd.random())); q.line([P[i], e], fill=90, width=max(2, int(W * 0.0035)))
    v = v.filter(ImageFilter.GaussianBlur(W * 0.0016)); im = Image.composite(Image.new('RGB', (W, W), rib), im, v)
    bright = shade.point(lambda p: p); im = ImageChops.multiply(im, Image.merge('RGB', [bright.point(lambda p: min(255, int(p * 1.55)))] * 3))
    im = ImageChops.add(im, Image.merge('RGB', [bright.point(lambda p: max(0, int((p - 128) * 0.36)))] * 3)); return im, m

def feather(seed, col, dark):
    rnd = random.Random(seed); im = Image.new('RGB', (W, W), col); m = Image.new('L', (W, W), 0); d = ImageDraw.Draw(m); c = ImageDraw.Draw(im); x0, y0 = W / 2, W * 0.985
    def twig(x, y, a, l, w, depth):
        ex, ey = x + math.sin(a) * l, y - math.cos(a) * l; d.line([(x, y), (ex, ey)], fill=255, width=max(4, int(w))); c.line([(x, y), (ex, ey)], fill=dark if depth < 2 else col, width=max(4, int(w)))
        if depth == 3:
            r = W * 0.017; k = 0.8 + rnd.random() * 0.5; d.ellipse([ex - r * k, ey - r * k, ex + r * k, ey + r * k], fill=255); g = [int(v * (0.8 + rnd.random() * 0.5)) for v in col]; c.ellipse([ex - r * k * 1.1, ey - r * k * 1.1, ex + r * k * 1.1, ey + r * k * 1.1], fill=tuple(min(255, v) for v in g)); return
        n = [11, 7, 5][depth]
        for i in range(n):
            f = 0.26 + 0.74 * i / max(1, n - 1); s = 1 if i % 2 else -1; twig(x + (ex - x) * f, y + (ey - y) * f, a + s * (0.95 - 0.30 * f) + (rnd.random() - 0.5) * 0.25, l * (0.46 if depth == 0 else 0.40) * (1.12 - 0.66 * f), w * 0.55, depth + 1)
    twig(x0, y0, 0.02, W * 0.86, W * 0.018, 0); return im, m.filter(ImageFilter.GaussianBlur(3))

cells = [blade('lettuce', 3, (110, 168, 58), (150, 196, 74), (206, 222, 158), 0.034, 46), blade('basil', 8, (58, 128, 44), (74, 146, 52), (132, 182, 92), 0.004, 20), feather(5, (82, 150, 58), (120, 160, 84)), blade('dead', 12, (120, 98, 62), (92, 74, 48), (168, 148, 108), 0.050, 38)]
A = Image.new('RGBA', (N * 2, N * 2))
for i, (im, m) in enumerate(cells):
    # bleed the colour past the outline so mip levels keep no dark fringe
    big = im.filter(ImageFilter.GaussianBlur(W * 0.01)); im = Image.composite(im, big, m); c = im.resize((N, N), Image.LANCZOS); a = m.resize((N, N), Image.LANCZOS); c.putalpha(a); A.paste(c, ((i % 2) * N, (i // 2) * N))
A.save(OUT, quality=88, method=6, exact=True); print(OUT, os.path.getsize(OUT)); bg = Image.new('RGB', A.size, (40, 42, 46)); bg.paste(A, (0, 0), A); bg.save(sys.argv[1] if len(sys.argv) > 1 else '/tmp/leaves.jpg', quality=90)
