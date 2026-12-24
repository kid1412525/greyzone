"""Concrete of the 宇宙基地 map: Poly Haven CC0 scans + formwork joints, tie holes, saw cuts -> public/textures/space/{conc,slab}_{c,n,o}.webp

    python3 -I tools/space/concrete.py SOURCES_DIR        (concrete_wall_008, damaged_concrete_floor, garage_floor: diff, nor_gl, rough, ao at 2k)
conc  walls, 3.6 m tile (concrete_wall_008) · slab  worn floor, 4.5 m tile (damaged_concrete_floor)
"""
import math, random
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
    k = Image.new('L', (N, N), 255); dk = ImageDraw.Draw(k); dr, dg = ImageDraw.Draw(r), ImageDraw.Draw(g); halo = Image.new('L', (N, N), 255); dh = ImageDraw.Draw(halo); rng = random.Random(7)
    if joints.get('forms'):      # every form was poured or oiled a little differently
        tone = Image.new('L', (N, N), 128); dt = ImageDraw.Draw(tone); xs, ys = joints['x'], joints['y']
        for i in range(len(xs) - 1):
            for j in range(len(ys) - 1): dt.rectangle([xs[i], ys[j], xs[i + 1], ys[j + 1]], fill=int(128 + rng.uniform(-9, 9)))
        c = ImageChops.add(c, Image.merge('RGB', [tone] * 3), 1, -128)
    ds = joints['dark']
    for x in joints['x']: dk.rectangle([x - 1, 0, x, N], fill=ds); dr.rectangle([x - 1, 0, x - 1, N], fill=158); dr.rectangle([x, 0, x, N], fill=98); dh.rectangle([x - 5, 0, x + 4, N], fill=joints['halo'])
    for y in joints['y']: dk.rectangle([0, y - 1, N, y], fill=ds); dg.rectangle([0, y - 1, N, y - 1], fill=98); dg.rectangle([0, y, N, y], fill=158); dh.rectangle([0, y - 5, N, y + 4], fill=joints['halo'])
    wob = Image.new('L', (24, 24)); wob.putdata([int(rng.uniform(ds - 30, 236)) for _ in range(576)]); k = ImageChops.lighter(k, wob.resize((N, N), Image.BICUBIC))      # (the line fades here and there)
    k = ImageChops.multiply(k, halo.filter(ImageFilter.GaussianBlur(4))); dk = ImageDraw.Draw(k)
    if holes:
        st = Image.new('L', (N, N), 0); ds = ImageDraw.Draw(st)
        for (x, y) in holes:
            for q in range(70): ds.line([x - 3 + q // 30, y + q, x + 3 - q // 30, y + q], fill=int(42 * (1 - q / 70) ** 1.5))
            dk.ellipse([x - 6, y - 6, x + 6, y + 6], fill=210); dk.ellipse([x - 3, y - 3, x + 3, y + 3], fill=84)
            for q in range(-6, 7): dr.line([x + q, y - 6, x + q, y + 6], fill=int(128 - q * 9)); dg.line([x - 6, y + q, x + 6, y + q], fill=int(128 + q * 9))
        st = st.filter(ImageFilter.GaussianBlur(2.2)); c = Image.composite(Image.new('RGB', (N, N), (52, 48, 43)), c, st)
    k = k.filter(ImageFilter.GaussianBlur(0.55)); c = ImageChops.multiply(c, Image.merge('RGB', (k, k, k))); ao = ImageChops.multiply(ao, k)
    n = Image.new('L', (N * 2, N)); n.paste(r, (0, 0)); n.paste(g, (N, 0)); sv(c, name + '_c', 80); sv(n, name + '_n', 82); sv(Image.merge('RGB', (ao, ro, Image.new('L', (N, N), 0))).resize((N // 2, N // 2), Image.LANCZOS), name + '_o', 78)
def photo(name, src, n, sat, mean, gain, rough, k_n, roll=(0, 0), nn=None, tint=(1, 1, 1), qc=80, qn=76):
    """A scan as it is: greyed a little, tone set, rolled so that its form joints lie on the borders of the tile (space-mat.js shuffles the forms)."""
    ld = lambda k: ImageChops.offset(Image.open(f'{SRC}/{src}_{k}.jpg').convert('RGB'), roll[0], roll[1])
    im = ld('diff'); g = ImageOps.grayscale(im).convert('RGB'); im = Image.blend(g, im, sat); m = ImageStat.Stat(im).mean; big = ImageOps.grayscale(im).filter(ImageFilter.GaussianBlur(im.size[0] / 5)); M = ImageStat.Stat(big).mean[0]
    im = Image.merge('RGB', [ch.point(lambda v, i=i: max(0, min(255, int(((v - m[i]) * gain + mean) * tint[i])))) for i, ch in enumerate(im.split())]).resize((n, n), Image.LANCZOS); im = im.filter(ImageFilter.UnsharpMask(1.2, 40, 2)); sv(im, name + '_c', qc)
    nn = nn or n; r, gg, _ = ld('nor_gl').resize((nn, nn), Image.LANCZOS).split(); r, gg = [q.point(lambda v: int(max(0, min(255, 128 + (v - 128) * k_n)))) for q in (r, gg)]; o = Image.new('L', (nn * 2, nn)); o.paste(r, (0, 0)); o.paste(gg, (nn, 0)); sv(o, name + '_n', qn)
    ro = ImageOps.grayscale(ld('rough')); q = ImageStat.Stat(ro).mean[0]; ro = ro.point(lambda v: max(0, min(255, int((v - q) * rough[1] + rough[0])))); sv(Image.merge('RGB', (ImageOps.grayscale(ld('ao')), ro, Image.new('L', ro.size, 0))).resize((n // 2, n // 2), Image.LANCZOS), name + '_o', 76)
#  walls: 3.6 m tile = 4 x 2 forms of 0.9 x 1.8 m with plugged tie holes · floor: 4.5 m tile = one slab
photo('conc', 'concrete_wall_008', 2048, 0.30, 148, 1.55, (208, 1.0), 1.25, (-33, -591), tint=(1.0, 0.995, 0.975), qn=88)
photo('slab', 'damaged_concrete_floor', 2048, 0.34, 118, 1.25, (150, 1.3), 1.1, nn=1024, tint=(1.0, 0.99, 0.97), qn=90)


def vinyl():
    """Sheet floor of the living and working rooms (tinted per room): chips, scuffs, a welded seam every 1.8 m."""
    import random
    R = random.Random(5); c = base('garage_floor', 0.0, 206, 0.32); n = Image.effect_noise((N, N), 90).filter(ImageFilter.GaussianBlur(1.15)); k = lambda f: n.point(f)
    c = Image.composite(Image.new('RGB', (N, N), (118, 120, 124)), c, k(lambda v: 62 if v < 104 else 0)); c = Image.composite(Image.new('RGB', (N, N), (232, 232, 230)), c, k(lambda v: 44 if v > 151 else 0))
    sc = Image.new('L', (N, N), 0)      # rubber heels: soft dark smears as wide as the edge of a sole, never a thin line
    for _ in range(46):
        l, wd, a, b, s = R.uniform(26, 110), R.uniform(5, 15), R.uniform(0, 6.283), R.uniform(-0.7, 0.7), R.uniform(0.3, 1); m = int(l + wd * 2 + 6); pt = Image.new('L', (2 * m, 2 * m), 0)
        for _h in range(int(wd * 2.2)):
            off, t0, t1 = R.gauss(0, wd / 2.7), R.uniform(0, 0.3), R.uniform(0.4, 1); hair = Image.new('L', (2 * m, 2 * m), 0); dh = ImageDraw.Draw(hair); q = []
            for i in range(7): t = t0 + (t1 - t0) * i / 6; h = a + b * t; q.append((m + math.cos(h) * l * (t - 0.5) - math.sin(a) * off, m + math.sin(h) * l * (t - 0.5) + math.cos(a) * off))
            dh.line(q, fill=int(R.uniform(5, 17) * s) + 1, width=R.choice((1, 2, 3, 4))); pt = ImageChops.add(pt, hair)
        x, y = int(R.uniform(m, N - m)), int(R.uniform(m, N - m)); bx = (x - m, y - m, x + m, y + m); sc.paste(ImageChops.add(sc.crop(bx), pt.filter(ImageFilter.GaussianBlur(1.5))), bx)
    c = Image.composite(Image.new('RGB', (N, N), (70, 68, 66)), c, sc.point(lambda v: min(150, v))); w = Image.new('L', (N, N), 255); dw = ImageDraw.Draw(w); r, g, _ = load('garage_floor', 'nor_gl').split(); r, g = [q.point(lambda v: int(128 + (v - 128) * 0.28)) for q in (r, g)]; dr, dg = ImageDraw.Draw(r), ImageDraw.Draw(g)
    for q in (0, N // 2, N): dw.rectangle([q - 2, 0, q + 1, N], fill=176); dr.rectangle([q - 2, 0, q - 1, N], fill=112); dr.rectangle([q, 0, q + 1, N], fill=144)
    c = ImageChops.multiply(c, Image.merge('RGB', (w, w, w))); ro = ImageOps.grayscale(load('garage_floor', 'rough')); m = ImageStat.Stat(ro).mean[0]; ro = ro.point(lambda v: max(0, min(255, int((v - m) * 0.55 + 132))))      # (scuffs in the gloss read as white scratches against the light)
    o = Image.new('L', (N * 2, N)); o.paste(r, (0, 0)); o.paste(g, (N, 0)); sv(c, 'vinyl_c', 74); sv(o, 'vinyl_n', 78); sv(Image.merge('RGB', (w, ro, Image.new('L', (N, N), 0))).resize((N // 2, N // 2), Image.LANCZOS), 'vinyl_o', 76)
if len(sys.argv) < 3: vinyl()


def soil():
    c = Image.open(f'{SRC}/mud_forest_diff.jpg').convert('RGB').resize((N, N), Image.LANCZOS).point(lambda v: min(255, int(v * 1.25))); r, g, _ = Image.open(f'{SRC}/mud_forest_nor_gl.jpg').convert('RGB').resize((N, N), Image.LANCZOS).split()
    o = Image.new('L', (N * 2, N)); o.paste(r, (0, 0)); o.paste(g, (N, 0)); sv(c, 'soil_c', 76); sv(o.resize((N, N // 2), Image.LANCZOS), 'soil_n', 76)
if len(sys.argv) < 3: soil()
