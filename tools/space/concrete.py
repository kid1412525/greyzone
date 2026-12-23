"""Concrete of the 宇宙基地 map: Poly Haven CC0 scans + formwork joints, tie holes, saw cuts -> public/textures/space/{conc,slab}_{c,n,o}.webp

    python3 -I tools/space/concrete.py SOURCES_DIR        (concrete_layers_02, garage_floor: diff, nor_gl, rough, ao at 2k)
conc  walls, 4.8 m tile: cast in 2.4 x 1.2 m forms · slab  sealed floor, 6 m tile, saw-cut every 3 m
"""
import sys, os
sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages'))
from PIL import Image, ImageOps, ImageChops, ImageDraw, ImageFilter, ImageStat
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'textures', 'space'); N = 1024
def sv(im, name, q): p = os.path.join(OUT, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6); print('%-10s %s %5.0f KB' % (name, im.size, os.path.getsize(p) / 1024))
def load(n, k): return Image.open(f'{SRC}/{n}_{k}.jpg').convert('RGB').resize((N, N), Image.LANCZOS)
def base(n, sat, mean, gain):   # greyed, mean brightness set, contrast scaled
    im = load(n, 'diff'); g = ImageOps.grayscale(im).convert('RGB'); im = Image.blend(g, im, sat); m = ImageStat.Stat(ImageOps.grayscale(im)).mean[0]; return im.point(lambda v: max(0, min(255, int((v - m) * gain + mean))))
def make(name, src, sat, mean, gain, joints, holes, rough, k_n):
    c = base(src, sat, mean, gain); r, g, _ = load(src, 'nor_gl').split(); r, g = [q.point(lambda v: int(max(0, min(255, 128 + (v - 128) * k_n)))) for q in (r, g)]; ao = ImageOps.grayscale(load(src, 'ao')); ro = ImageOps.grayscale(load(src, 'rough')); m = ImageStat.Stat(ro).mean[0]; ro = ro.point(lambda v: max(0, min(255, int((v - m) * rough[1] + rough[0]))))
    k = Image.new('L', (N, N), 255); dk = ImageDraw.Draw(k); dr, dg = ImageDraw.Draw(r), ImageDraw.Draw(g); w = joints['w']
    for x in joints['x']: dk.rectangle([x - w, 0, x + w - 1, N], fill=70); dr.rectangle([x - w, 0, x - 1, N], fill=205); dr.rectangle([x, 0, x + w - 1, N], fill=50)
    for y in joints['y']: dk.rectangle([0, y - w, N, y + w - 1], fill=70); dg.rectangle([0, y - w, N, y - 1], fill=50); dg.rectangle([0, y, N, y + w - 1], fill=205)
    if holes:
        st = Image.new('L', (N, N), 0); ds = ImageDraw.Draw(st)
        for (x, y) in holes:
            for q in range(70): ds.line([x - 3 + q // 30, y + q, x + 3 - q // 30, y + q], fill=int(70 * (1 - q / 70) ** 1.5))
            dk.ellipse([x - 7, y - 7, x + 7, y + 7], fill=205); dk.ellipse([x - 4, y - 4, x + 4, y + 4], fill=45)
            for q in range(-6, 7): dr.line([x + q, y - 6, x + q, y + 6], fill=int(128 - q * 9)); dg.line([x - 6, y + q, x + 6, y + q], fill=int(128 + q * 9))
        st = st.filter(ImageFilter.GaussianBlur(2.2)); c = Image.composite(Image.new('RGB', (N, N), (52, 48, 43)), c, st)
    k = k.filter(ImageFilter.GaussianBlur(0.7)); c = ImageChops.multiply(c, Image.merge('RGB', (k, k, k))); ao = ImageChops.multiply(ao, k)
    n = Image.new('L', (N * 2, N)); n.paste(r, (0, 0)); n.paste(g, (N, 0)); sv(c, name + '_c', 80); sv(n, name + '_n', 82); sv(Image.merge('RGB', (ao, ro, Image.new('L', (N, N), 0))).resize((N // 2, N // 2), Image.LANCZOS), name + '_o', 78)
P = N / 4.8; f = lambda v: int(round(v * P))
make('conc', 'concrete_layers_02', 0.25, 150, 1.0, dict(x=[f(0), f(2.4), N], y=[f(1.2 * i) for i in range(4)] + [N], w=3), [(f(2.4 * i + dx), f(1.2 * j + dy)) for i in range(2) for j in range(4) for dx in (0.45, 1.95) for dy in (0.3, 0.9)], (205, 0.8), 1.0)
make('slab', 'garage_floor', 0.18, 132, 1.05, dict(x=[0, N // 2, N], y=[0, N // 2, N], w=2), None, (128, 1.5), 0.9)


def vinyl():
    """Sheet floor of the living and working rooms (tinted per room): chips, scuffs, a welded seam every 1.8 m."""
    import random
    R = random.Random(5); c = base('garage_floor', 0.0, 206, 0.32); n = Image.effect_noise((N, N), 90).filter(ImageFilter.GaussianBlur(1.15)); k = lambda f: n.point(f)
    c = Image.composite(Image.new('RGB', (N, N), (118, 120, 124)), c, k(lambda v: 105 if v < 104 else 0)); c = Image.composite(Image.new('RGB', (N, N), (238, 238, 236)), c, k(lambda v: 120 if v > 151 else 0))
    sc = Image.new('L', (N, N), 0); d = ImageDraw.Draw(sc)
    for _ in range(230): x, y, r, a = R.random() * N, R.random() * N, R.uniform(20, 190), R.uniform(0, 360); d.arc([x - r, y - r * 0.6, x + r, y + r * 0.6], a, a + R.uniform(6, 34), fill=R.randint(14, 46), width=R.choice((1, 1, 2, 3)))
    sc = sc.filter(ImageFilter.GaussianBlur(0.8)); c = Image.composite(Image.new('RGB', (N, N), (62, 60, 58)), c, sc); w = Image.new('L', (N, N), 255); dw = ImageDraw.Draw(w); r, g, _ = load('garage_floor', 'nor_gl').split(); r, g = [q.point(lambda v: int(128 + (v - 128) * 0.28)) for q in (r, g)]; dr, dg = ImageDraw.Draw(r), ImageDraw.Draw(g)
    for q in (0, N // 2, N): dw.rectangle([q - 2, 0, q + 1, N], fill=176); dr.rectangle([q - 2, 0, q - 1, N], fill=112); dr.rectangle([q, 0, q + 1, N], fill=144)
    c = ImageChops.multiply(c, Image.merge('RGB', (w, w, w))); ro = ImageOps.grayscale(load('garage_floor', 'rough')); m = ImageStat.Stat(ro).mean[0]; ro = ImageChops.add(ro.point(lambda v: max(0, min(255, int((v - m) * 0.9 + 126)))), sc)
    o = Image.new('L', (N * 2, N)); o.paste(r, (0, 0)); o.paste(g, (N, 0)); sv(c, 'vinyl_c', 74); sv(o, 'vinyl_n', 78); sv(Image.merge('RGB', (w, ro, Image.new('L', (N, N), 0))).resize((N // 2, N // 2), Image.LANCZOS), 'vinyl_o', 76)
vinyl()


def soil():
    c = Image.open(f'{SRC}/mud_forest_diff.jpg').convert('RGB').resize((N, N), Image.LANCZOS).point(lambda v: min(255, int(v * 1.25))); r, g, _ = Image.open(f'{SRC}/mud_forest_nor_gl.jpg').convert('RGB').resize((N, N), Image.LANCZOS).split()
    o = Image.new('L', (N * 2, N)); o.paste(r, (0, 0)); o.paste(g, (N, 0)); sv(c, 'soil_c', 76); sv(o.resize((N, N // 2), Image.LANCZOS), 'soil_n', 76)
soil()
