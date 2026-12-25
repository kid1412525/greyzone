"""Atlas of traces (leaks, moss, cracks, leaves, papers, glass, soot, bullet marks...) -> public/textures/traces/{color,normal}.webp
    /usr/bin/python3 -I tools/textures/traces_atlas.py <folder with the unpacked ambientCG 1K-PNG zips> <out folder>
Photo parts: ambientCG, CC0 (see public/textures/CREDITS.txt). Papers, glass, soot, skid marks, bullet marks, peeling paint and boot prints are drawn here.
Layout: 4 columns x 8 rows of 512 px. The rectangles are repeated in src/maps/traces.js."""
import sys, os, glob, math, random
sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages'))
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
SRC, OUT = sys.argv[1], sys.argv[2]; R = random.Random(7); C = 512
ROWS = 8; col = Image.new('RGBA', (C * 4, C * ROWS), (90, 84, 74, 0)); nor = Image.new('RGB', col.size, (128, 128, 255))


def load(k):
    f = lambda s: next(iter(sorted(glob.glob(f'{SRC}/{k}/*_{s}.png'))), None)
    c = Image.open(f('Color')); o = f('Opacity'); a = Image.open(o).convert('L') if o else (c.getchannel('A') if c.mode == 'RGBA' else Image.new('L', c.size, 255)); n = f('NormalGL')
    return c.convert('RGB'), a, (Image.open(n).convert('RGB') if n else Image.new('RGB', c.size, (128, 128, 255)))


def bleed(c, a):
    """Colour of the opaque texels spread outwards, so mip levels don't pick up black."""
    m = a.point(lambda v: 255 if v > 24 else 0); out = c.copy(); k = c.copy()
    for r in (2, 4, 8, 16, 32):
        w = m.filter(ImageFilter.BoxBlur(r)); s = Image.composite(c, Image.new('RGB', c.size, (0, 0, 0)), m).filter(ImageFilter.BoxBlur(r))
        px = Image.merge('RGB', [ImageChops.divide(x, w) if hasattr(ImageChops, 'divide') else Image.eval(x, lambda v: v) for x in s.split()]); k = Image.composite(k, px, m) if False else k
    big = Image.composite(c, Image.new('RGB', c.size, tuple(int(v) for v in mean(c, m))), m); return Image.composite(c, big.filter(ImageFilter.GaussianBlur(10)), m)


def mean(c, m):
    s = [0, 0, 0]; n = 0
    for (r, g, b), q in zip(c.resize((64, 64)).getdata(), m.resize((64, 64)).getdata()):
        if q > 128: s[0] += r; s[1] += g; s[2] += b; n += 1
    return [v / max(1, n) for v in s]


def put(x, y, c, a, n=None, w=None, h=None):
    if w: c, a = c.resize((w, h), Image.LANCZOS), a.resize((w, h), Image.LANCZOS); n = n.resize((w, h), Image.LANCZOS) if n else None
    e = Image.new('L', c.size, 0); ImageDraw.Draw(e).rectangle([3, 3, c.size[0] - 4, c.size[1] - 4], fill=255); a = ImageChops.multiply(a, e.filter(ImageFilter.GaussianBlur(1.2)))   # nothing touches the border of its cell
    q = bleed(c, a).convert('RGBA'); q.putalpha(a); col.paste(q, (x, y))
    if n: nor.paste(Image.composite(n, Image.new('RGB', n.size, (128, 128, 255)), a), (x, y))


def noise(size, cells, seed, octs=4):
    r = random.Random(seed); acc = Image.new('L', (size, size), 0); amp = 0.55
    for o in range(octs):
        n = cells * 2 ** o; s = Image.new('L', (n + 1, n + 1)); s.putdata([r.randrange(256) for _ in range((n + 1) ** 2)]); acc = ImageChops.add(acc, s.resize((size, size), Image.BICUBIC).point(lambda v, a=amp: int(v * a))); amp *= 0.5
    return acc


def step(im, a, b): return im.point(lambda v: 0 if v <= a else 255 if v >= b else int(255 * ((v - a) / (b - a)) ** 1.0))


def hnormal(h, k):
    """height (L) -> OpenGL normal map."""
    dx = h.filter(ImageFilter.Kernel((3, 3), (-1, 0, 1, -2, 0, 2, -1, 0, 1), scale=8 / k, offset=128)); dy = h.filter(ImageFilter.Kernel((3, 3), (1, 2, 1, 0, 0, 0, -1, -2, -1), scale=8 / k, offset=128)); return Image.merge('RGB', (dx.point(lambda v: 255 - v), dy.point(lambda v: 255 - v), Image.new('L', h.size, 250)))


def pieces(k, grid, thr=40):
    """The single items of an atlas photo, cut out on a grid."""
    c, a, n = load(k); W, H = c.size; out = []
    for j in range(grid[1]):
        for i in range(grid[0]):
            b = (W * i // grid[0], H * j // grid[1], W * (i + 1) // grid[0], H * (j + 1) // grid[1]); m = a.crop(b); bb = m.point(lambda v: 255 if v > thr else 0).getbbox()
            if bb and (bb[2] - bb[0]) > 20: out.append((c.crop(b).crop(bb), m.crop(bb), n.crop(b).crop(bb)))
    return out


def scatter(x, y, items, count, size, spread=0.42, dark=(0.55, 1.0), core=0.0):
    c = Image.new('RGB', (C, C), (80, 70, 55)); a = Image.new('L', (C, C), 0); n = Image.new('RGB', (C, C), (128, 128, 255)); i = 0; tries = 0
    while i < count and tries < count * 6:
        tries += 1; g, th = abs(R.gauss(0, 0.5)), R.uniform(0, 2 * math.pi); px, py = C / 2 + math.cos(th) * g * spread * C, C / 2 + math.sin(th) * g * spread * C * 0.85
        ic, ia, inn = R.choice(items); s = size * R.uniform(0.7, 1.25) / max(ic.size); w, h = max(3, int(ic.size[0] * s)), max(3, int(ic.size[1] * s)); rot = R.uniform(0, 360)
        if not (w < px < C - w and h < py < C - h): continue
        ic = ImageEnhance.Brightness(ic.resize((w, h), Image.LANCZOS)).enhance(R.uniform(*dark)).rotate(rot, expand=True, resample=Image.BICUBIC); ia = ia.resize((w, h), Image.LANCZOS).rotate(rot, expand=True, resample=Image.BICUBIC); p = (int(px - ic.size[0] / 2), int(py - ic.size[1] / 2))
        sh = Image.new('L', (C, C), 0); sh.paste(ia, (p[0] + 2, p[1] + 2)); a = ImageChops.lighter(a, sh.filter(ImageFilter.GaussianBlur(1.6)).point(lambda v: int(v * 0.42))); dk = Image.new('RGB', (C, C), (16, 14, 11)); c = Image.composite(dk, c, ImageChops.multiply(sh.filter(ImageFilter.GaussianBlur(1.6)), Image.new('L', (C, C), 150))) if core else c
        c.paste(ic, p, ia); m = Image.new('L', (C, C), 0); m.paste(ia, p, ia); a = ImageChops.lighter(a, m); i += 1
    put(x, y, c, a, n)


# ---- row 0: water stains from above
for i, k in enumerate(('Leaking001', 'Leaking003', 'Leaking004', 'Leaking005')):
    c, a, n = load(k); g = Image.new('L', (1, 256)); g.putdata([int(255 * min(1, (255 - j) / 60)) for j in range(256)]); put(C * i, 0, ImageEnhance.Color(c).enhance(0.8), ImageChops.multiply(a.resize((C, C), Image.LANCZOS), g.resize((C, C))) if False else a.resize((C, C), Image.LANCZOS), None, C, C)
# ---- row 1: moss at the foot, single leaks, manhole, cracks
for j, k in enumerate(('Leaking007', 'Leaking009')): c, a, n = load(k); put(0, C + 256 * j, c, a, None, C, 256)
for i, k in enumerate(('Leaking006', 'Leaking010C', 'Leaking011C')):
    c, a, n = load(k); bb = a.point(lambda v: 255 if v > 12 else 0).getbbox(); put(C + 128 * i, C, c.crop(bb), a.crop(bb), None, 128, C)
b = Image.new('L', (128, C), 0); d = ImageDraw.Draw(b)                                    # boot prints
for i in range(5):
    x, y = (40 if i % 2 else 88), C - 60 - i * 98; [d.ellipse([x - 17, y - 34, x + 17, y + 14], fill=190), d.ellipse([x - 13, y + 16, x + 13, y + 42], fill=200)]; [d.rectangle([x - 20, y + q, x + 20, y + q + 3], fill=0) for q in range(-32, 42, 8)]
b = ImageChops.multiply(b.filter(ImageFilter.GaussianBlur(1.3)), step(noise(C, 24, 5), 90, 170).crop((0, 0, 128, C))); put(C + 384, C, Image.new('RGB', (128, C), (58, 46, 33)), b)
c, a, n = load('ManholeCover003'); put(C * 2, C, c, a, n, C, C)
c, a, n = load('AsphaltDamageSet001')
for i, (y0, y1) in enumerate(((0, 262), (268, 500), (512, 740), (752, 1010))): q = (0, y0, 1024, y1); put(C * (3 if i < 2 else 0), C * (1 if i < 2 else 2) + 256 * (i % 2), ImageEnhance.Brightness(c.crop(q)).enhance(0.62), a.crop(q), n.crop(q), C, 256)
# ---- row 2: pot holes, leaves, needles
c, a, n = load('AsphaltDamageSet002')
for i in range(4): q = (512 * (i % 2), 512 * (i // 2), 512 * (i % 2) + 512, 512 * (i // 2) + 512); put(C + 256 * (i % 2), C * 2 + 256 * (i // 2), ImageEnhance.Brightness(c.crop(q)).enhance(0.75), a.crop(q), n.crop(q), 256, 256)
leaf = pieces('LeafSet030', (4, 4)) + pieces('LeafSet012', (2, 4)) + pieces('LeafSet011', (3, 2)); scatter(C * 2, C * 2, leaf, 130, 32, 0.62, (0.45, 0.95)); scatter(C * 3, C * 2, pieces('PineNeedles001', (2, 5)), 150, 40, 0.42, (0.45, 0.9))
def scraps(n, r):
    out = []
    for i in range(n):
        w, h = r.randrange(26, 60), r.randrange(20, 46); v = r.randrange(120, 190); q = Image.new('RGB', (w, h), (v, int(v * 0.97), int(v * 0.88))); m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).polygon([(w / 2 + w * 0.48 * math.cos(t) * r.uniform(0.7, 1), h / 2 + h * 0.48 * math.sin(t) * r.uniform(0.7, 1)) for t in sorted(r.uniform(0, 6.283) for _ in range(8))], fill=255)
        d = ImageDraw.Draw(q); [d.line([4, y, w - 6, y], fill=(int(v * 0.6),) * 3) for y in range(6, h, 6)] if i % 2 else None; out.append((q, m, Image.new('RGB', (w, h), (128, 128, 255))))
    return out
def litterbed(W, H, dens, seed, ash=0.62):
    """Ash with needles, dead leaves and torn paper on it: dens(x, y) 0…1 says how thick."""
    r = random.Random(seed); S4 = max(W, H); n1 = noise(S4, max(4, S4 // 90), seed, 5).crop((0, 0, W, H)); n2 = noise(S4, S4 // 6, seed + 1, 2).crop((0, 0, W, H)); D = Image.new('L', (W // 4, H // 4)); D.putdata([int(255 * dens((x + 0.5) * 4, (y + 0.5) * 4)) for y in range(H // 4) for x in range(W // 4)]); D = D.resize((W, H), Image.BICUBIC)
    a = step(ImageChops.add(D, n1.point(lambda v: int((v - 128) * 0.9) + 128), 1, -128), 88, 168).point(lambda v: int(v * ash)); c = Image.merge('RGB', [ImageChops.add(n2, n1, 2).point(lambda v, k=k: int(k * (0.66 + v / 255 * 0.62))) for k in (112, 107, 97)]); n = Image.new('RGB', (W, H), (128, 128, 255))
    needles, dead, pap = pieces('PineNeedles001', (2, 5)), pieces('LeafSet012', (2, 4)) + pieces('LeafSet030', (4, 4)), scraps(9, r)
    for i in range(W * H // 620):
        x, y = r.uniform(26, W - 26), r.uniform(26, H - 26); k = r.random()
        if r.random() > dens(x, y) ** 1.3: continue
        ic, ia, inn = r.choice(needles if k < 0.90 else dead if k < 0.965 else pap); sz = (r.uniform(26, 46) if k < 0.90 else r.uniform(13, 22) if k < 0.965 else r.uniform(12, 26)) / max(ic.size); w, h = max(3, int(ic.size[0] * sz)), max(3, int(ic.size[1] * sz)); rot = r.uniform(0, 360)
        ic = ImageEnhance.Brightness(ImageEnhance.Color(ic.resize((w, h), Image.LANCZOS)).enhance(0.62 if k < 0.90 else 0.42 if k < 0.965 else 0.8)).enhance(r.uniform(0.42, 0.95) if k < 0.965 else r.uniform(0.6, 0.95)).rotate(rot, expand=True, resample=Image.BICUBIC); ia = ia.resize((w, h), Image.LANCZOS).rotate(rot, expand=True, resample=Image.BICUBIC); q = (int(x - ic.size[0] / 2), int(y - ic.size[1] / 2))
        sh = Image.new('L', (ia.size[0] + 8, ia.size[1] + 8), 0); sh.paste(ia, (4, 4)); sh = sh.filter(ImageFilter.GaussianBlur(1.6)).point(lambda v: int(v * 0.5)); c.paste((20, 18, 14), (q[0] - 2, q[1] - 2), sh); b4 = a.crop((q[0] - 2, q[1] - 2, q[0] - 2 + sh.size[0], q[1] - 2 + sh.size[1])); a.paste(ImageChops.lighter(b4, sh.point(lambda v: int(v * 0.8))), (q[0] - 2, q[1] - 2))
        c.paste(ic, q, ia); b4 = a.crop((q[0], q[1], q[0] + ia.size[0], q[1] + ia.size[1])); a.paste(ImageChops.lighter(b4, ia), q)
    return c, a, n
c, a, n = litterbed(C, C, lambda x, y: max(0, 1 - math.hypot(x / C - 0.5, (y / C - 0.5) * 1.12) / 0.46) ** 0.85, 71); put(C * 2, C * 2, c, a, n)
# ---- row 3: cardboard, papers, glass
scatter(0, C * 3, pieces('CardboardSet001', (4, 4)), 22, 62, 0.60, (0.6, 0.95))
sheets = []
for i in range(7):
    s = Image.new('RGB', (106, 150), (222 - i * 5, 218 - i * 6, 204 - i * 8)); d = ImageDraw.Draw(s); d.rectangle([12, 12, 12 + R.randrange(30, 80), 20], fill=R.choice(((40, 40, 44), (120, 30, 26), (30, 60, 120)))); [d.line([12, y, 12 + (R.randrange(50, 82) if R.random() < 0.8 else 24), y], fill=(96, 94, 90)) for y in range(30, R.choice((96, 136)), 7)]
    if i % 3 == 0: d.rectangle([12, 100, 94, 138], outline=(96, 94, 90)); d.line([12, 119, 94, 119], fill=(96, 94, 90)); d.line([50, 100, 50, 138], fill=(96, 94, 90))
    sheets.append((s, Image.new('L', s.size, 255), None))
scatter(C, C * 3, sheets, 17, 76, 0.52, (0.72, 1.0), core=1); scatter(C * 2, C * 3, sheets, 8, 76, 0.62, (0.62, 0.95), core=1)
g = Image.new('RGB', (C, C), (150, 165, 162)); a = Image.new('L', (C, C), 0); d = ImageDraw.Draw(a); dc = ImageDraw.Draw(g)
for i in range(340):
    r, th = abs(R.gauss(0, 0.17)) * C, R.uniform(0, 6.283); x, y = C / 2 + r * math.cos(th), C / 2 + r * math.sin(th) * 0.8; s = R.uniform(1.5, 5) if R.random() < 0.85 else R.uniform(6, 16); p = [(x + s * R.uniform(0.5, 1) * math.cos(t), y + s * R.uniform(0.5, 1) * math.sin(t)) for t in sorted(R.uniform(0, 6.283) for _ in range(R.choice((3, 4, 4))))]
    if min(q for k in p for q in k) < 6 or max(q for k in p for q in k) > C - 6: continue
    v = R.randrange(60, 200); d.polygon(p, fill=R.randrange(90, 210)); dc.polygon(p, fill=(int(v * 0.93), v, int(v * 0.97))); dc.line([p[0], p[1]], fill=(235, 245, 242))
put(C * 3, C * 3, g, a)
# ---- row 4: soot, skid marks, bullet marks, peeling paint
rad = Image.new('L', (C, C)); rad.putdata([int(255 * max(0, 1 - math.hypot(x - C / 2, y - C / 2) / (C * 0.49))) for y in range(C) for x in range(C)])
s = ImageChops.add(rad.point(lambda v: int(v * 0.95)), noise(C, 5, 11).point(lambda v: int(v * 0.55) - 60 if v * 0.55 > 60 else 0)); a = ImageChops.multiply(step(s, 40, 230), rad.point(lambda v: min(255, v * 5))); ash = step(noise(C, 40, 12), 150, 200); put(0, C * 4, Image.composite(Image.new('RGB', (C, C), (52, 49, 45)), Image.new('RGB', (C, C), (13, 12, 11)), ash.point(lambda v: v // 3)), a.point(lambda v: int(v * 0.90)))
a = Image.new('L', (C, C), 0); d = ImageDraw.Draw(a)
for bx in (150, 362):
    for t in range(5): d.line([(bx - 26 + t * 13 + 14 * math.sin(y / 260), y) for y in range(8, C - 8, 6)], fill=170 - 20 * (t % 2), width=9)
fd = Image.new('L', (1, C)); fd.putdata([int(255 * min(1, j / 200, (C - j) / 60)) for j in range(C)]); a = ImageChops.multiply(ImageChops.multiply(a.filter(ImageFilter.GaussianBlur(1.5)), step(noise(C, 20, 21), 70, 160)), fd.resize((C, C))); put(C, C * 4, Image.new('RGB', (C, C), (17, 16, 15)), a)
h = Image.new('L', (C, C), 128); a = Image.new('L', (C, C), 0); g = Image.new('RGB', (C, C), (150, 143, 130)); d, dh, dc = ImageDraw.Draw(a), ImageDraw.Draw(h), ImageDraw.Draw(g)
for i in range(11):
    x, y = R.gauss(C / 2, C * 0.17), R.gauss(C / 2, C * 0.13); r = R.uniform(5, 8); k = r * R.uniform(1.8, 3.2); p = [(x + k * R.uniform(0.7, 1.25) * math.cos(t / 11 * 6.283), y + k * R.uniform(0.7, 1.25) * math.sin(t / 11 * 6.283)) for t in range(11)]
    d.polygon(p, fill=255); dh.polygon(p, fill=96); dc.polygon(p, fill=R.choice(((158, 151, 138), (142, 134, 121), (150, 122, 104)))); d.ellipse([x - r, y - r, x + r, y + r], fill=255); dh.ellipse([x - r, y - r, x + r, y + r], fill=20); dc.ellipse([x - r, y - r, x + r, y + r], fill=(22, 20, 18))
    for _ in range(R.randrange(3)): t = R.uniform(0, 6.283); L = k * R.uniform(1.5, 2.8); q = [(x + k * math.cos(t), y + k * math.sin(t)), (x + L * 0.7 * math.cos(t + 0.15), y + L * 0.7 * math.sin(t + 0.15)), (x + L * math.cos(t), y + L * math.sin(t))]; d.line(q, fill=200, width=1); dc.line(q, fill=(40, 37, 33), width=2)
put(C * 2, C * 4, g.filter(ImageFilter.GaussianBlur(0.6)), a.filter(ImageFilter.GaussianBlur(0.7)), hnormal(h.filter(ImageFilter.GaussianBlur(1.6)), 2.2))
q = ImageChops.add(noise(C, 6, 31, 5), rad.point(lambda v: v // 3)); a = ImageChops.multiply(step(q, 196, 200), rad.point(lambda v: min(255, v * 9))); under = Image.merge('RGB', [noise(C, 30, 33).point(lambda v, k=k: int(k + (v - 128) * 0.25)) for k in (128, 121, 110)]); e = ImageChops.subtract(a.filter(ImageFilter.MaxFilter(5)), a); put(C * 3, C * 4, Image.composite(Image.new('RGB', (C, C), (196, 192, 180)), under, e), ImageChops.lighter(a, e.point(lambda v: v // 2)), hnormal(ImageChops.invert(a).filter(ImageFilter.GaussianBlur(1.5)), 1.6))
# ---- row 5: wheel tracks in soil (repeats along x), gravel, trodden mud
def pnoise(w, h, nx, ny, seed, octs=4):
    """Noise that repeats along x."""
    r = random.Random(seed); acc = Image.new('L', (w, h), 0); amp = 0.55
    for o in range(octs):
        a, b = nx * 2 ** o, ny * 2 ** o; s = Image.new('L', (a, b + 1)); s.putdata([r.randrange(256) for _ in range(a * (b + 1))]); q = Image.new('L', (a * 3, b + 1)); [q.paste(s, (a * i, 0)) for i in range(3)]
        acc = ImageChops.add(acc, q.resize((w * 3, h), Image.BICUBIC).crop((w, 0, w * 2, h)).point(lambda v, m=amp: int(v * m))); amp *= 0.5
    return acc
W2 = C * 2; h = Image.new('L', (W2, C), 128); a = Image.new('L', (W2, C), 0); da, dh = ImageDraw.Draw(a), ImageDraw.Draw(h)
for cy in (C * 0.5 - 0.80 / 2.3 * C, C * 0.5 + 0.80 / 2.3 * C):                                    # 2.3 m across, wheels 1.6 m apart; 4 m along
    da.rectangle([0, cy - 46, W2, cy + 46], fill=70); da.rectangle([0, cy - 33, W2, cy + 33], fill=205); dh.rectangle([0, cy - 48, W2, cy - 35], fill=176); dh.rectangle([0, cy + 35, W2, cy + 48], fill=176); dh.rectangle([0, cy - 33, W2, cy + 33], fill=92)
    for x in range(-32, W2 + 32, 16):
        for k in (-1, 1): p = [(x, cy + k * 2), (x + 8, cy + k * 2), (x + 20, cy + k * 31), (x + 12, cy + k * 31)]; dh.polygon(p, fill=62); da.polygon(p, fill=235)
n1, n2 = pnoise(W2, C, 9, 5, 41), pnoise(W2, C, 40, 20, 42, 3); a = ImageChops.multiply(a.filter(ImageFilter.GaussianBlur(3)), step(ImageChops.add(n1, n2, 2), 78, 150)); h = Image.composite(h.filter(ImageFilter.GaussianBlur(2.2)), Image.new('L', h.size, 128), step(n1, 80, 150))
c = Image.merge('RGB', [n2.point(lambda v, k=k: int(k * (0.72 + v / 255 * 0.5))) for k in (74, 60, 43)]); y = C * 5; q = c.convert('RGBA'); q.putalpha(ImageChops.multiply(a, Image.new('L', a.size, 225))); col.paste(q, (0, y)); nn = hnormal(h, 2.4); nor.paste(Image.composite(nn, Image.new('RGB', nn.size, (128, 128, 255)), a.point(lambda v: min(255, v * 2))), (0, y))
g = Image.new('RGB', (C, C), (96, 90, 80)); a = Image.new('L', (C, C), 0); h = Image.new('L', (C, C), 100); dc, da, dh = ImageDraw.Draw(g), ImageDraw.Draw(a), ImageDraw.Draw(h); rr = random.Random(43)
for i in range(3400):
    r, t = abs(rr.gauss(0, 0.21)) * C, rr.uniform(0, 6.283); x, y = C / 2 + r * math.cos(t), C / 2 + r * math.sin(t); s = rr.uniform(1.6, 5.2) if rr.random() < 0.93 else rr.uniform(5, 9); u = s * rr.uniform(0.6, 1)
    if not (12 < x < C - 12 and 12 < y < C - 12): continue
    v = rr.randrange(64, 150); da.ellipse([x - s - 1, y - u - 1, x + s + 1, y + u + 1], fill=235); dc.ellipse([x - s - 1, y - u - 1, x + s + 1, y + u + 1], fill=(30, 27, 23)); dc.ellipse([x - s, y - u, x + s, y + u], fill=(v, int(v * 0.95), int(v * 0.86))); dc.ellipse([x - s * 0.6, y - u * 0.8, x + s * 0.3, y], fill=(min(255, v + 22), int(v * 0.95) + 20, int(v * 0.86) + 18)); dh.ellipse([x - s, y - u, x + s, y + u], fill=rr.randrange(150, 230))
put(0 + C * 2, C * 5, g, a, hnormal(h.filter(ImageFilter.GaussianBlur(1.2)), 2.0))
n1 = noise(C, 4, 51, 5); a = ImageChops.multiply(step(ImageChops.add(n1, rad, 2), 96, 128), rad.point(lambda v: min(255, v * 6))); n2 = noise(C, 26, 52, 4); h = Image.new('L', (C, C), 128); dh = ImageDraw.Draw(h)
for i in range(26): x, y, t = rr.uniform(90, C - 90), rr.uniform(90, C - 90), rr.uniform(0, 6.283); [dh.ellipse([x + d * math.cos(t) - q, y + d * math.sin(t) - q, x + d * math.cos(t) + q, y + d * math.sin(t) + q], fill=70) for d, q in ((-13, 8), (-4, 9), (6, 10), (14, 9))]
put(C * 3, C * 5, Image.merge('RGB', [n2.point(lambda v, k=k: int(k * (0.66 + v / 255 * 0.6))) for k in (62, 50, 36)]), a.point(lambda v: int(v * 0.86)), hnormal(ImageChops.add(h.filter(ImageFilter.GaussianBlur(2.5)), n2, 2), 2.2))
# ---- row 6: worn paint on roads (止まれ, 徐行, 20, arrows) and on warehouse floors (warnings, bay numbers)
from PIL import ImageFont
JP, DIN = (lambda z: ImageFont.truetype('/System/Library/Fonts/ヒラギノ角ゴシック W7.ttc', z)), (lambda z: ImageFont.truetype('/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf', z))
def wear(seed):
    big = step(noise(C * 4, 11, seed, 4), 70, 165); grit = noise(C * 4, 512, seed + 1, 2).filter(ImageFilter.GaussianBlur(0.6)); mid = noise(C * 4, 70, seed + 2, 4); q = ImageChops.add(ImageChops.add(big.point(lambda v: v * 5 // 10), mid.point(lambda v: v * 4 // 10)), grit.point(lambda v: v * 5 // 10)); return step(q, 118, 214).point(lambda v: 14 + v * 241 // 255).crop((0, 0, C * 4, C))
wn = wear(61); dirt = noise(C * 4, 40, 66, 4).crop((0, 0, C * 4, C))
def paint(x, y, w, h, m, rgb, op=0.9, keep=0):
    a = ImageChops.multiply(m, wn.crop((x, y, x + w, y + h)).point(lambda v: keep + v * (255 - keep) // 255)).point(lambda v: int(v * op)); t = dirt.crop((x, y, x + w, y + h)); put(x, C * 6 + y, Image.merge('RGB', [t.point(lambda v, k=k: int(k * (0.62 + v / 255 * 0.55))) for k in rgb]), a)
def words(w, h, lines, f, sx=1.0):
    """Lettering stretched to fill the box (road markings are drawn out along the lane)."""
    m = Image.new('L', (w, h), 0); n = len(lines); ph = (h - 12) // n
    for i, t in enumerate(lines): b = f(200).getbbox(t); q = Image.new('L', (b[2] - b[0] + 4, b[3] - b[1] + 4), 0); ImageDraw.Draw(q).text((2 - b[0], 2 - b[1]), t, font=f(200), fill=255); m.paste(q.resize((int((w - 16) * sx), ph - 14), Image.LANCZOS), (8 + int((w - 16) * (1 - sx) / 2), 6 + i * ph + 7))
    return m
WH_, YE_ = (172, 169, 157), (158, 117, 38)
paint(0, 0, 384, 512, words(384, 512, ['止まれ'], JP), WH_); paint(384, 0, 256, 512, words(256, 512, ['徐行'], JP), WH_); paint(640, 0, 256, 512, words(256, 512, ['20'], DIN), YE_)
m = Image.new('L', (128, 512), 0); d = ImageDraw.Draw(m); d.rectangle([50, 190, 78, 504], fill=255); d.polygon([(64, 8), (120, 200), (8, 200)], fill=255); paint(896, 0, 128, 512, m, WH_)
m = Image.new('L', (256, 512), 0); d = ImageDraw.Draw(m); d.rectangle([170, 210, 200, 504], fill=255); d.polygon([(170, 210), (200, 210), (200, 250), (100, 170), (100, 130)], fill=255); d.polygon([(8, 120), (112, 40), (112, 214)], fill=255); paint(1024, 0, 256, 512, m, WH_)
for i, (t, c_) in enumerate((('立入禁止', YE_), ('吊荷の下に入るな', YE_), ('歩行者通路', WH_), ('救援物資 配給', WH_))): paint(1280, i * 128, 512, 128, words(512, 128, [t], JP), c_, keep=92)
for i in range(16): paint(1792 + (i % 2) * 128, (i // 2) * 64, 128, 64, words(128, 64, ['ABCD'[i // 4] + '-' + str(i % 4 + 1)], DIN), YE_ if i < 8 else WH_, keep=84)
# ---- row 7: the hand-out (large), litter blown against a wall (foot of the wall = bottom edge), broken edge of a road (outside = bottom), dried puddle, shots in steel and wood, ash
Y7 = C * 7; W2 = C * 2
m = Image.new('L', (W2, 256), 0); f = JP(200); d = ImageDraw.Draw(m); x = 26
for ch in '救援物資 配給':
    if ch == ' ': x += 70; continue
    b = f.getbbox(ch); q = Image.new('L', (b[2] - b[0] + 4, b[3] - b[1] + 4), 0); ImageDraw.Draw(q).text((2 - b[0], 2 - b[1]), ch, font=f, fill=255); q = q.resize((140, 200), Image.LANCZOS); m.paste(q, (x, 28)); x += 154
w7 = wear(67); lane = Image.new('L', (W2, 1)); lane.putdata([int(255 * (1 - 0.62 * math.exp(-((x - 300) / 70) ** 2) - 0.55 * math.exp(-((x - 640) / 66) ** 2))) for x in range(W2)]); a = ImageChops.multiply(ImageChops.multiply(m, w7.crop((0, 0, W2, 256))), lane.resize((W2, 256))).point(lambda v: int(v * 0.86)); t = dirt.crop((0, 0, W2, 256)); put(0, Y7, Image.merge('RGB', [t.point(lambda v, k=k: int(k * (0.62 + v / 255 * 0.55))) for k in WH_]), a)
c, a, n = litterbed(W2, 256, lambda x, y: max(0, min(1, (y / 256 - 0.10 - 0.22 * (0.5 + 0.5 * math.sin(x / 163) * math.sin(x / 71 + 1))) * 1.35)) * min(1, x / 60, (W2 - x) / 60), 72, 0.80); put(0, Y7 + 256, c, a, n)
# edge: y = 128 is the edge of the slab; asphalt reaches out below it, earth has come in above it
rr = random.Random(73); knots = [rr.uniform(-1, 1) for _ in range(66)]; fine = [rr.uniform(-1, 1) for _ in range(260)]
def bx(x): i = x / 16; k = int(i); t = i - k; t = t * t * (3 - 2 * t); j = x / 4; q = int(j); u = j - q; return (knots[k % 64] * (1 - t) + knots[(k + 1) % 64] * t) * 44 + (fine[q % 256] * (1 - u) + fine[(q + 1) % 256] * u) * 9 + 6 * math.sin(x / 1024 * 2 * math.pi * 3)
tex = noise(W2, 300, 74, 2).crop((0, 0, W2, 256)); soil = noise(W2, 60, 75, 5).crop((0, 0, W2, 256)); a = Image.new('L', (W2, 256), 0); da = ImageDraw.Draw(a); kind = Image.new('L', (W2, 256), 0); dk = ImageDraw.Draw(kind); hh = Image.new('L', (W2, 256), 128); dh = ImageDraw.Draw(hh)
for x in range(W2):
    b = bx(x); e = min(1, x / 40, (W2 - x) / 40); 
    if b > 0: da.line([x, 122, x, 128 + b], fill=int(250 * e)); dk.line([x, 0, x, 255], fill=255); dh.line([x, 122, x, 128 + b], fill=190); da.line([x, 128 + b, x, 128 + b + 5], fill=int(170 * e))
    else: da.line([x, 128 + b, x, 134], fill=int(250 * e)); dh.line([x, 0, x, 128 + b], fill=190)
asph = Image.merge('RGB', [tex.point(lambda v, k=k: int(k * (0.45 + v / 255 * 1.1))) for k in (60, 59, 57)]); earth = Image.merge('RGB', [ImageChops.add(soil, tex, 2).point(lambda v, k=k: int(k * (0.5 + v / 255 * 0.9))) for k in (98, 88, 72)]); c = Image.composite(asph, earth, kind.filter(ImageFilter.GaussianBlur(1))); rim = ImageChops.subtract(a.filter(ImageFilter.MaxFilter(5)), a); a = ImageChops.lighter(a.filter(ImageFilter.GaussianBlur(0.8)), rim.point(lambda v: v // 3)); dc = ImageDraw.Draw(c); da = ImageDraw.Draw(a)
for i in range(2600):
    x = rr.uniform(20, W2 - 20); y = 128 + bx(x) + rr.gauss(0, 26); sz = rr.uniform(1.2, 3.6) if rr.random() < 0.94 else rr.uniform(4, 8)
    if not 10 < y < 246: continue
    v = rr.randrange(44, 128); da.ellipse([x - sz - 1, y - sz * 0.8 - 1, x + sz + 1, y + sz * 0.8 + 1], fill=225); dc.ellipse([x - sz - 1, y - sz * 0.8 - 1, x + sz + 1, y + sz * 0.8 + 1], fill=(26, 24, 21)); dc.ellipse([x - sz, y - sz * 0.8, x + sz * 0.8, y + sz * 0.6], fill=(v, int(v * 0.96), int(v * 0.88))); dh.ellipse([x - sz, y - sz * 0.8, x + sz, y + sz * 0.8], fill=200)
put(C * 2, Y7, c, a, hnormal(hh.filter(ImageFilter.GaussianBlur(1.4)), 2.0))
Q = 256; r4 = Image.new('L', (Q, Q)); r4.putdata([int(255 * max(0, 1 - math.hypot(x - Q / 2, y - Q / 2) / (Q * 0.49))) for y in range(Q) for x in range(Q)]); v7 = ImageChops.add(r4, noise(Q, 5, 76, 5).point(lambda v: (v - 128) // 3 + 128), 1, -128)
band = lambda im, lo, hi, s: ImageChops.multiply(step(im, lo - s, lo), step(im, hi, hi + s).point(lambda v: 255 - v)); a = ImageChops.lighter(ImageChops.lighter(band(v7, 60, 66, 8).point(lambda v: v * 7 // 10), band(v7, 104, 108, 10).point(lambda v: v * 5 // 10)), step(v7, 58, 70).point(lambda v: v * 3 // 10)); lime = band(v7, 72, 78, 5); c = Image.composite(Image.new('RGB', (Q, Q), (150, 146, 134)), Image.new('RGB', (Q, Q), (50, 41, 29)), lime); a = ImageChops.lighter(a, lime.point(lambda v: v * 4 // 10)); put(C * 2, Y7 + 256, c, ImageChops.multiply(a, r4.point(lambda v: min(255, v * 9))), None)
for k, X in ((0, C * 2 + 256), (1, C * 2 + 512)):                                         # shots: through sheet steel (bare rim, rust running down), into wood (splinters along the grain)
    g = Image.new('RGB', (Q, Q), (70, 46, 30)); a = Image.new('L', (Q, Q), 0); h = Image.new('L', (Q, Q), 128); d, dc, dh = ImageDraw.Draw(a), ImageDraw.Draw(g), ImageDraw.Draw(h)
    for i in range(8):
        x, y, r = rr.gauss(Q / 2, Q * 0.19), rr.gauss(Q / 2 - 14, Q * 0.15), rr.uniform(3.2, 4.6)
        if not k:
            L = rr.uniform(14, 46); d.polygon([(x - r, y), (x + r, y), (x + r * 0.5, y + L), (x - r * 0.3, y + L * 0.9)], fill=130); q = r * 2.1; d.ellipse([x - q, y - q, x + q, y + q], fill=235); dc.ellipse([x - q, y - q, x + q, y + q], fill=(104, 62, 38)); q = r * 1.55; dc.ellipse([x - q, y - q, x + q, y + q], fill=(138, 138, 134)); dh.ellipse([x - q * 1.4, y - q * 1.4, x + q * 1.4, y + q * 1.4], fill=170)
        else:
            for j in range(7): u, l, t = rr.uniform(-r * 1.6, r * 1.6), rr.uniform(6, 22), rr.uniform(0.8, 2.2); p = [(x + u - t, y - l * rr.uniform(0.3, 1)), (x + u + t, y), (x + u, y + l)]; d.polygon(p, fill=240); v = rr.randrange(120, 178); dc.polygon(p, fill=(v, int(v * 0.80), int(v * 0.55))); dh.polygon(p, fill=165)
        d.ellipse([x - r, y - r, x + r, y + r], fill=255); dc.ellipse([x - r, y - r, x + r, y + r], fill=(9, 8, 7)); dh.ellipse([x - r, y - r, x + r, y + r], fill=20)
    put(X, Y7 + 256, g.filter(ImageFilter.GaussianBlur(0.5)), a.filter(ImageFilter.GaussianBlur(0.6)), hnormal(h.filter(ImageFilter.GaussianBlur(1.2)), 2.2))
c, a, n = litterbed(Q, Q, lambda x, y: max(0, 1 - math.hypot(x / Q - 0.5, y / Q - 0.5) / 0.47) ** 0.7, 78, 0.85); put(C * 2 + 768, Y7 + 256, c, a, n)
os.makedirs(OUT, exist_ok=True); col.save(OUT + '/color.webp', quality=82, alpha_quality=88, method=6, exact=True); nor.resize((C * 2, C * ROWS // 2), Image.LANCZOS).save(OUT + '/normal.webp', quality=80, method=6)
bg = Image.new('RGB', col.size, (118, 118, 112)); bg.paste(col, (0, 0), col); bg.resize((C * 2, C * ROWS // 2)).save(sys.argv[3], quality=85) if len(sys.argv) > 3 else None   # argv[3]: where to put an overview of the sheet
