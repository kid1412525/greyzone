#!/usr/bin/env python3
"""Grass card atlas from the photo textures of Poly Haven grass_medium_01 / grass_medium_02 (CC0) -> public/textures/plants/grass.webp (2048 x 1024, alpha).
Row 0 green tufts, row 1 the same tufts dried, row 2 (half height of the sheet) tall dry pampas-like clumps put together from single blades and seed heads."""
import os, sys, math, random
sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages'))
from PIL import Image, ImageFilter, ImageChops, ImageDraw, ImageEnhance
C = os.environ.get('GZ_ART_CACHE') or os.path.expanduser('~/.cache/greyzone-art')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'textures', 'plants', 'grass.webp')
P1, P2 = C + '/ph/grass_medium_01/textures/grass_medium_01_', C + '/ph/grass_medium_02/textures/grass_medium_02_'


def clean(rgb, a, cut=26, er=3):
    """Cut the black fringe off and bleed the leaf colour outwards."""
    lum = rgb.convert('L'); ok = ImageChops.multiply(a.point(lambda v: 255 if v > 110 else 0), lum.point(lambda v: 255 if v > cut else 0)); ok2 = ok.filter(ImageFilter.MinFilter(er)) if er > 1 else ok
    out = Image.new('RGB', rgb.size, (0, 0, 0)); fill = None
    for r in (40, 12, 4, 1.5):
        m = ok2.filter(ImageFilter.GaussianBlur(r)); c = Image.composite(rgb, Image.new('RGB', rgb.size), ok2).filter(ImageFilter.GaussianBlur(r))
        chans = [ImageChops.multiply(x, Image.new('L', x.size, 255)) for x in c.split()]
        # colour / mask, done through 8-bit lookups row by row is slow in PIL: scale with point() on a normalised blend instead
        inv = m.point(lambda v: 0 if v < 6 else 255); mm = m.convert('F'); ch = [Image.eval(ImageMathDiv(x, m), lambda v: v) for x in chans]; q = Image.merge('RGB', ch)
        fill = q if fill is None else Image.composite(q, fill, inv)
    out = Image.composite(rgb, fill, ok2); alpha = ok2.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.7)); out = out.convert('RGBA'); out.putalpha(alpha); return out


def ImageMathDiv(x, m):
    X, M = x.tobytes(), m.tobytes(); return Image.frombytes('L', x.size, bytes(min(255, (p * 255) // q) if q > 5 else 0 for p, q in zip(X, M)))


def sprite(src, al, box, **k):
    s = clean(src.crop(box), al.crop(box), **k); b = s.getchannel('A').getbbox(); return s.crop(b)


def main():
    g, d, a = Image.open(P1 + 'diff_2k.jpg').convert('RGB'), Image.open(P1 + 'dry_diff_2k.jpg').convert('RGB'), Image.open(P1 + 'alpha_2k.png').convert('L')
    boxes = [(392, 1520, 1012, 1798), (1205, 1548, 1672, 1744), (52, 1780, 412, 1996), (490, 1812, 1022, 2008), (1182, 1764, 1616, 2026)]
    a.paste(0, (480, 1800, 545, 1838))                                                       # drips of the tuft above
    A = Image.new('RGBA', (2048, 1024), (96, 92, 52, 0)); info = []
    for row, src in enumerate((g, d)):
        x = 4
        for i, b in enumerate(boxes):
            s = sprite(src, a, b); w, h = 400, 248; k = min(w / s.width, h / s.height); s = s.resize((int(s.width * k), int(s.height * k)), Image.LANCZOS); y = 252 + row * 256 - s.height; A.paste(s, (x + (w - s.width) // 2, y), None); x += 409
    # single blades and seed heads
    d2, a2 = Image.open(P2 + 'dry_diff_2k.jpg').convert('RGB'), Image.open(P2 + 'alpha_2k.png').convert('L'); q = 2.048
    bl = [sprite(d2, a2, tuple(int(v * q) for v in b), er=1) for b in ((28, 12, 178, 968), (146, 158, 304, 806), (356, 228, 412, 730), (446, 52, 618, 768), (546, 440, 638, 808), (666, 165, 835, 898), (856, 15, 988, 1000))]
    o = lambda b: tuple(int(v) for v in (950 + b[0] * 1.5, b[1] * 1.5, 950 + b[2] * 1.5, b[3] * 1.5)); hd = [sprite(d, a, o(b), cut=40, er=1) for b in ((522, 10, 612, 226), (628, 16, 716, 236), (655, 304, 724, 600), (298, 388, 330, 700), (70, 420, 158, 700))]
    R = random.Random(12)

    def put(T, s, base, L, ang, col):
        """Sprite scaled to length L, its foot at base, leaning by ang degrees."""
        k = L / s.height; s = s.resize((max(3, int(s.width * k * 1.15)), max(3, int(L))), Image.LANCZOS)
        if R.random() < 0.5: s = s.transpose(Image.FLIP_LEFT_RIGHT)
        al = s.getchannel('A'); foot = al.crop((0, int(s.height * 0.96), s.width, s.height)).getbbox() or (0, 0, s.width, 1); fx = (foot[0] + foot[2]) / 2
        P = Image.new('RGBA', (s.height * 2 + 8, s.height * 2 + 8), (*col, 0)); c = P.width // 2; P.paste(s, (int(c - fx), c - s.height), None); P = P.rotate(-ang, resample=Image.BICUBIC, center=(c, c)); P = Image.merge('RGBA', (*ImageEnhance.Brightness(P.convert('RGB')).enhance(R.uniform(0.72, 1.12)).split(), P.getchannel('A')))
        T.alpha_composite(P.crop((max(0, c - int(base[0])), max(0, c - int(base[1])), P.width, P.height)), (max(0, int(base[0]) - c), max(0, int(base[1]) - c)))
    for n in range(3):
        T = Image.new('RGBA', (680, 508), (150, 124, 84, 0)); tall = n < 2
        for i in range(34 if tall else 26): put(T, R.choice(bl), (340 + R.gauss(0, 30), 506), R.uniform(190, 400) * (1 if tall else 0.8), R.gauss(0, 24), (150, 124, 84))
        for i in range(7 if tall else 3):
            an = R.gauss(0, 13); L = R.uniform(330, 440); bx = 340 + R.gauss(0, 24); dr = ImageDraw.Draw(T); x, y = bx, 506; cv = R.uniform(-0.05, 0.05); pts = [(x, y)]
            for t in range(24): x += math.sin(math.radians(an + cv * t * 14)) * L / 24; y -= math.cos(math.radians(an + cv * t * 14)) * L / 24; pts.append((x, y))
            dr.line(pts, fill=(158, 134, 92, 255), width=3); put(T, R.choice(hd), (pts[-3][0], pts[-3][1]), R.uniform(120, 175), an + cv * 330 * 0.3, (170, 146, 104))
        A.paste(T, (2 + n * 682, 514), None)
    A.save(OUT, quality=84, method=6, exact=True); print('grass atlas', os.path.getsize(OUT) // 1024, 'KB'); bg = Image.new('RGBA', A.size, (118, 128, 138, 255)); bg.alpha_composite(A); bg.convert('RGB').save(C + '/_ga.jpg', quality=88)


main()
