"""Character textures: Rocketbox TGA -> public/textures/chars/<name>_{c,n}.webp

    python3 -I tools/chars/textures.py AVATARS_DIR [name ...]
_c colour (sRGB; cloth zones are neutral grey with mean 0.25 linear, tinted in the game) · _n three grey pictures side by side: normal X | normal Y | roughness
"""
import sys, os, json, glob, math, random
sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages'))
from PIL import Image, ImageOps, ImageChops, ImageDraw, ImageFilter, ImageStat
SRC = sys.argv[1]; ONLY = sys.argv[2:]; H = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(H, '..', '..', 'public', 'textures', 'chars'); os.makedirs(OUT, exist_ok=True)
def tga(d, stem, kind):
    f = sorted(glob.glob(f'{SRC}/{d}/{stem}_{kind}*.tga')); return Image.open(f[0]) if f else None
def sv(im, n, q): p = f'{OUT}/{n}.webp'; im.save(p, 'WEBP', quality=q, method=5); print('%-14s %s %4d KB' % (n, im.size, os.path.getsize(p) // 1024), flush=True)
lin = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
srgb = lambda v: v * 12.92 if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055
def neutral(c, mask, mean=0.25, keep=0.10, soft=0.75):
    """Grey cloth: the average of the masked part becomes `mean` (linear), contrast is softened a little."""
    g = ImageOps.grayscale(c); used = ImageChops.multiply(mask, g.point(lambda v: 255 if v > 9 else 0)); h = g.histogram(used); n = max(1, sum(h)); m = sum(lin(i / 255) * k for i, k in enumerate(h)) / n; m = max(m, 0.004)
    lut = [int(round(255 * min(1, srgb(min(1, mean * (lin(i / 255) / m) ** soft))))) for i in range(256)]; g2 = g.point(lut); o = Image.merge('RGB', (g2, g2, g2)); k = Image.merge('RGB', [ImageChops.multiply(q, g2) for q in c.split()]); return Image.composite(Image.blend(o, k, keep), c, mask), m
def even(c, mask, r=10, k=0.92):
    """Stains and burnt-in shadows go, folds and seams stay: the light and dark of larger areas is taken out (in logarithms)."""
    L = [int(round(255 * (1 + math.log(max(i, 8) / 255) / 3.5))) for i in range(256)]; E = [int(round(255 * math.exp((i / 255 - 1) * 3.5))) for i in range(256)]; l = ImageOps.grayscale(c).point(L); m = ImageStat.Stat(l, mask).mean[0]; flat = Image.new('L', l.size, int(m)); f = Image.composite(l, flat, mask); b = Image.blend(flat, f.filter(ImageFilter.GaussianBlur(r)), k); q = ImageChops.subtract(f, b, 1, int(m)).point(E); return Image.composite(Image.merge('RGB', (q, q, q)), c, mask)
def rough(spec, base): return ImageOps.grayscale(spec).point(lambda v: int(max(70, min(248, base - v * 0.62)))) if spec else None
def nxyr(nor, rg, size):
    r, g, _ = nor.convert('RGB').resize((size, size), Image.LANCZOS).split(); o = Image.new('L', (size * 3, size)); o.paste(r, (0, 0)); o.paste(g, (size, 0)); o.paste(rg.resize((size, size), Image.LANCZOS) if rg else 218, (size * 2, 0) if rg else (size * 2, 0, size * 3, size)); return o
def wool(c):
    """Balaclava: wool instead of the black cut-out around the eyes, a hem around the opening, and what cloth does over a face: nose, mouth, folds to the ears and at the neck (light and dark painted in; places measured on the mesh, in 1024ths)."""
    W = c.size[0]; r, g, b = c.split(); box = Image.new('L', c.size, 0); box.paste(255, (350, 0, 674, 212)); skin = ImageChops.multiply(ImageChops.subtract(r, g).point(lambda v: 255 if v > 7 else 0), box); ImageDraw.Draw(skin).ellipse([418, -64, 606, 129], fill=0); skin = skin.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(27)).filter(ImageFilter.MinFilter(27)); eye = Image.new('L', c.size, 0); ImageDraw.Draw(eye).ellipse([418, -64, 606, 129], fill=255)
    out = ImageChops.subtract(box, ImageChops.lighter(skin, eye)); n = Image.effect_noise(c.size, 9).filter(ImageFilter.GaussianBlur(0.8)).point(lambda v: 58 + (v - 128) // 3); c.paste(Image.merge('RGB', (n, n, n)), (0, 0), ImageChops.multiply(out, ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v < 90 else 0).filter(ImageFilter.MaxFilter(5))))
    a = Image.new('L', c.size, 128); wide = Image.new('L', c.size, 128); dw = ImageDraw.Draw(wide); m = lambda P: [(1024 - x, y) for x, y in P]
    def pair(P, w, v, dr=None):
        for Q in (P, m(P)): (dr or dw).line(Q, fill=v, width=w, joint='curve')
    pair([(540, 190), (549, 222), (553, 250)], 20, 74); dw.line([(512, 186), (512, 244)], fill=182, width=22); dw.ellipse([494, 222, 530, 252], fill=190); dw.line([(484, 266), (540, 266)], fill=70, width=14)                    # nose
    dw.line([(470, 301), (554, 301)], fill=84, width=12); dw.line([(478, 286), (546, 286)], fill=158, width=10); dw.line([(482, 317), (542, 317)], fill=160, width=11); dw.line([(484, 341), (540, 341)], fill=92, width=12); dw.ellipse([478, 352, 546, 398], fill=152)      # mouth and chin
    pair([(562, 226), (600, 214), (650, 214)], 14, 150); pair([(560, 250), (576, 286), (584, 330)], 12, 88); wide = wide.filter(ImageFilter.GaussianBlur(8))
    fine = Image.new('L', c.size, 128); df = ImageDraw.Draw(fine); rnd = random.Random(5)
    def fold(P, w, v):   # runs out at both ends
        n = len(P) - 1
        for q in range(n * 6): k = math.sin(math.pi * (q + 0.5) / (n * 6)) ** 0.8; e, f = divmod(q, 6); A, B2 = P[e], P[e + 1]; f0, f1 = f / 6, (f + 1) / 6; df.line([(A[0] + (B2[0] - A[0]) * f0, A[1] + (B2[1] - A[1]) * f0), (A[0] + (B2[0] - A[0]) * f1, A[1] + (B2[1] - A[1]) * f1)], fill=int(128 + (v - 128) * k), width=max(2, int(w * (0.4 + 0.6 * k))))
    for sd in (0, 1):
        for y0, y1, x1, bow in ((244, 268, 770, -16), (258, 306, 740, 8), (276, 338, 700, 18), (300, 350, 760, 26), (330, 378, 690, 20)):   # drawn tight between nose, cheekbone and ear
            y0 += rnd.uniform(-9, 9); y1 += rnd.uniform(-16, 16); x0 = 562 + rnd.uniform(0, 34); x1 += rnd.uniform(-50, 40); P = [(x0 + (x1 - x0) * t / 8, y0 + (y1 - y0) * (t / 8) ** 1.3 + bow * math.sin(math.pi * t / 8) + rnd.uniform(-2, 2)) for t in range(9)]; P = m(P) if sd else P
            fold(P, 8, 84); fold([(x, y - 10) for x, y in P], 8, 160)
    for k in range(15):   # bunched at the neck
        x0 = rnd.uniform(90, 760); L = rnd.uniform(150, 330); y0 = rnd.uniform(405, 512); P = [(x0 + L * t / 8, y0 + 12 * math.sin(t * 0.55 + k) + rnd.uniform(-3, 3)) for t in range(9)]; fold(P, 11, 78); fold([(x, y - 13) for x, y in P], 10, 164)
    fine = fine.filter(ImageFilter.GaussianBlur(2.6)); knit = Image.new('L', c.size, 128); dk = ImageDraw.Draw(knit)
    for x in range(0, W, 8): dk.line([(x, 0), (x, W)], fill=112, width=2); dk.line([(x + 4, 0), (x + 4, W)], fill=140, width=2)
    for y in range(0, W, 7): dk.line([(0, y), (W, y)], fill=122, width=1)
    ring = lambda k0, k1: ImageChops.subtract(skin.filter(ImageFilter.MaxFilter(k1)), skin.filter(ImageFilter.MaxFilter(k0)) if k0 else skin)
    hem = Image.new('L', c.size, 128); hem.paste(168, (0, 0), ring(5, 21)); hem.paste(74, (0, 0), ring(0, 5)); hem.paste(80, (0, 0), ring(21, 27)); hem = hem.filter(ImageFilter.GaussianBlur(1.6)); keep = ImageChops.lighter(skin.filter(ImageFilter.MinFilter(3)), eye)
    for q in (wide, fine, knit, hem): a = ImageChops.multiply(a, q).point(lambda v: min(255, v * 2))
    a.paste(128, (0, 0), keep); s = ImageChops.subtract(skin, skin.filter(ImageFilter.MinFilter(23))).filter(ImageFilter.GaussianBlur(5)).point(lambda v: 128 - v * 44 // 255); s.paste(128, (0, 0), eye); a = ImageChops.multiply(a, s).point(lambda v: min(255, v * 2)); return ImageChops.multiply(c, Image.merge('RGB', (a, a, a))).point(lambda v: min(255, v * 2))
def body(n, d, S=1024):
    c = tga(d['src'], d['tex'], 'color').convert('RGB').resize((S, S), Image.LANCZOS)
    for x0, y0, x1, y1, sx, sy in d.get('fix', []):
        b = [int(v * S) for v in (x0, y0, x1, y1)]; w, h = b[2] - b[0], b[3] - b[1]; p = c.crop((int(sx * S), int(sy * S), int(sx * S) + w, int(sy * S) + h)); m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rectangle([5, 5, w - 6, h - 6], fill=255); c.paste(p, b[:2], m.filter(ImageFilter.GaussianBlur(3)))
    z = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(z)
    for i, x0, y0, x1, y1 in reversed(d['z']): dr.rectangle([x0 * S, y0 * S, x1 * S - 1, y1 * S - 1], fill=i)
    zp = os.path.join(SRC, '..', '..', 'zones', n + '.pgm')
    if os.path.exists(zp): q = Image.open(zp).resize((S, S), Image.NEAREST); z = Image.composite(z, q, q.point(lambda v: 255 if v == 255 else 0))
    if d.get('even'): c = even(c, z.point(lambda v: 255 if v in d['n'] else 0), d['even'], 0.90)   # shadows of the photo studio between the legs and under the arms
    for i in d['n']: c, m = neutral(c, z.point(lambda v, i=i: 255 if v == i else 0), 0.25, 0.10, d.get('soft', 0.75)); print('   zone', i, 'mean %.3f' % m)
    for i, q in d.get('dull', {}).items(): c, m = neutral(c, z.point(lambda v, i=int(i): 255 if v == i else 0), q, 0.2, 0.55); print('   dull', i, 'mean %.3f -> %.3f' % (m, q))
    sv(c, n + '_c', 80); sv(nxyr(tga(d['src'], d['tex'], 'normal'), rough(tga(d['src'], d['tex'], 'specular'), 236), 512), n + '_n', 74)
    if d.get('plain'):   # the same uniform without its camouflage: large shading and folds stay, the pattern goes, weave and wear are added
        g = ImageOps.grayscale(c); lo = g.filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.GaussianBlur(9)); nx, ny, _ = tga(d['src'], d['tex'], 'normal').convert('RGB').resize((S, S), Image.LANCZOS).split(); fold = ny.filter(ImageFilter.GaussianBlur(1.0)); wide = ny.filter(ImageFilter.GaussianBlur(5)); cross = nx.filter(ImageFilter.GaussianBlur(2)); w = Image.effect_noise((S, S), 26).filter(ImageFilter.GaussianBlur(0.6)); rub = Image.effect_noise((S // 16, S // 16), 80).resize((S, S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(5))
        f = lambda im, k, m0: im.point(lambda v: int(max(0, min(255, 128 * (1 + k * (v - m0) / 128))))); mean = ImageStat.Stat(lo, z.point(lambda v: 255 if v in d['n'] else 0)).mean[0]; a = f(lo, 0.10, mean)
        for q, k in ((fold, 0.40), (wide, 0.42), (cross, 0.14), (w, 0.10), (rub, 0.05)): a = ImageChops.multiply(a, f(q, k, 128)).point(lambda v: min(255, v * 2))
        for i in d['n']: c, m = neutral(Image.composite(Image.merge('RGB', (a, a, a)), c, z.point(lambda v, i=i: 255 if v == i else 0)), z.point(lambda v, i=i: 255 if v == i else 0), 0.25, 0.0, 1.0)
        sv(c, n + '_p_c', 82); sv(Image.open(f'{OUT}/{n}_n.webp').convert('L'), n + '_p_n', 80)
B = json.load(open(H + '/bodies.json'))
for n, d in B.items():
    if n != '_' and (not ONLY or n in ONLY): body(n, d)
HEADS = json.load(open(H + '/heads.json')) if os.path.exists(H + '/heads.json') else {}
for n, d in HEADS.items():
    if n == '_' or (ONLY and n not in ONLY): continue
    c = tga(d['src'], d['tex'], 'color').convert('RGB').resize((1024, 1024), Image.LANCZOS)
    for b in d.get('blank', []): b = [int(v * 1024) for v in b]; m = Image.new('L', c.size, 0); m.paste(255, b); e = [b[0] - 6, b[1] - 6, b[2] + 6, b[3] + 6]; q = c.crop(e); t = q.filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.GaussianBlur(14)); g = Image.effect_noise(q.size, 10).point(lambda v: v // 8 + 112); c.paste(ImageChops.multiply(t, Image.merge('RGB', (g, g, g))).point(lambda v: min(255, v * 2)), e[:2], m.crop(e).filter(ImageFilter.GaussianBlur(1.5)))   # name tapes
    if d.get('badge'):   # cap badge of a real navy -> three waves in a ring
        x0, y0, x1, y1 = [int(v * 1024) for v in d['badge']]; w, h = x1 - x0, y1 - y0; q = Image.new('RGB', (w * 4, h * 4), (15, 20, 21)); D = ImageDraw.Draw(q); cx, cy, r = w * 1.78, h * 2 + 10, h * 1.36
        for k, col in ((0, (92, 62, 20)), (5, (214, 168, 74)), (26, (120, 84, 30)), (31, (14, 19, 22))): D.ellipse([cx - r + k, cy - r + k, cx + r - k, cy + r - k], fill=col)
        for i in range(3):
            P = [(cx - r * 0.74 + t * r * 1.48 / 40, cy - r * 0.34 + i * r * 0.36 + math.sin(t / 40 * 4 * math.pi + i) * r * 0.10) for t in range(41)]; P = [p for p in P if (p[0] - cx) ** 2 + (p[1] - cy) ** 2 < (r * 0.76) ** 2]; D.line([(x, y + 5) for x, y in P], fill=(110, 76, 26), width=13); D.line(P, fill=(222, 178, 84), width=10)
        m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).polygon([(3, h * 0.30), (w * 0.30, 2), (w * 0.62, 2), (w * 0.70, h * 0.28), (w - 4, h * 0.82), (w - 4, h - 3), (3, h - 3)], fill=255); c.paste(q.resize((w, h), Image.LANCZOS), (x0, y0), m.filter(ImageFilter.GaussianBlur(1.5)))
    if d.get('n'):
        m = Image.new('L', c.size, 0); dr = ImageDraw.Draw(m)
        for x0, y0, x1, y1 in d['n']: dr.rectangle([x0 * 1024, y0 * 1024, x1 * 1024, y1 * 1024], fill=255)
        c, _ = neutral(c, m, *((0.045, 0.0, 0.35) if n == 'balaclava' else (0.25, 0.10, d.get('soft', 0.75))))
    if n == 'balaclava':   # the stitches are nearly white, they would run over the head as a bright line: only a little lighter than the wool
        r, g, b = c.split(); grey = ImageChops.subtract(ImageChops.lighter(ImageChops.lighter(r, g), b), ImageChops.darker(ImageChops.darker(r, g), b)).point(lambda v: 255 if v < 22 else 0); ImageDraw.Draw(grey).ellipse([410, -60, 610, 128], fill=0); c.paste(c.point(lambda v: v if v < 58 else 58 + (v - 58) // 7), (0, 0), grey)
    if n == 'balaclava': c = wool(c)
    s = d.get('size', 512); sv(c.resize((s, s), Image.LANCZOS), n + '_c', 82); sv(nxyr(tga(d['src'], d['tex'], 'normal'), rough(tga(d['src'], d['tex'], 'specular'), 225 if d.get('gear') else 190), 512 if s > 512 else 384), n + '_n', 76)
# weapons (pictures written by guns.mjs into SRC/../../gunimg; for weapons alone SRC can be that folder itself): 512 px, occlusion multiplied into the colour, + metal
G = SRC if glob.glob(SRC + '/*_o.*') else os.path.join(SRC, '..', '..', 'gunimg')
GUNS = json.load(open(os.path.join(H, '..', '..', 'public', 'models', 'chars', 'chars.json')))['holds']
for f in sorted(glob.glob(G + '/*_c.*')):
    k = os.path.splitext(os.path.basename(f))[0][:-2]; n = 'gun_' + k
    if k not in GUNS: continue
    if ONLY and 'guns' not in ONLY and n not in ONLY: continue
    S = 512; op = lambda t: Image.open(glob.glob(f'{G}/{k}_{t}.*')[0]).convert('RGB').resize((S, S), Image.LANCZOS); c, nn, o = op('c'), op('n'), op('o'); a, r, m = o.split(); a = a.point(lambda v: 90 + v * 165 // 255); sv(ImageChops.multiply(c, Image.merge('RGB', (a, a, a))), n + '_c', 78)
    x, y, _ = nn.split(); w = Image.new('L', (S * 4, S)); [w.paste(q, (S * i, 0)) for i, q in enumerate((x, y, r, m))]; sv(w, n + '_n', 72)
# space suit: pieces of the NASA picture packed again (plans, zones and folds come from suit.mjs), emblems and inner sides left out
def bleed(c, m, steps=(1, 1, 2, 2, 4)):
    """Colours of the edge spread outwards over the empty part."""
    for d in steps:
        for dx, dy in ((d, 0), (-d, 0), (0, d), (0, -d), (d, d), (-d, -d), (d, -d), (-d, d)):
            om = ImageChops.offset(m, dx, dy); c.paste(ImageChops.offset(c, dx, dy), (0, 0), ImageChops.multiply(ImageChops.invert(m), om)); m = ImageChops.lighter(m, om)
    return c
if (not ONLY or 'suit' in ONLY) and os.path.exists(G + '/eva_map.json'):
    MAP = json.load(open(G + '/eva_map.json')); Z2 = Image.open(G + '/z2_c.jpg').convert('RGB'); W = Z2.size[0]; random.seed(5); pgm = lambda at, k: Image.open(f'{G}/eva_{at}_{k}.pgm').convert('L')
    noise = lambda s, a, b: Image.effect_noise((s, s), a).filter(ImageFilter.GaussianBlur(b)); cloud = lambda S, n, lo, hi: Image.effect_noise((S // n, S // n), 90).resize((S, S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(n / 3)).point(lambda v: int(max(0, min(255, (v - lo) * 255 / (hi - lo)))))
    for at, pl in MAP.items():
        S = pl['px']; c = Image.new('RGB', (S, S), (128, 128, 128)); Z = pgm(at, 'z'); used = Z.point(lambda v: 255 if v else 0); zone = lambda *q: Z.point(lambda v: 255 if v in q else 0)
        for o in pl['list']:
            x0, y0, x1, y1 = [v * W for v in o['src']]; dx, dy, dw, dh = o['dst']; X, Y = int(math.floor(dx)) - 2, int(math.floor(dy)) - 2; w, h = int(math.ceil(dw)) + 5, int(math.ceil(dh)) + 5; kx, ky = (x1 - x0) / dw, (y1 - y0) / dh; b = (x0 + (X - dx) * kx, y0 + (Y - dy) * ky); P = 24
            sx, sy = int(b[0]) - P, int(b[1]) - P; src = Z2.crop((sx, sy, int(b[0] + w * kx) + P, int(b[1] + h * ky) + P)); m = ImageOps.invert(ImageChops.darker(ImageChops.darker(*src.split()[:2]), src.split()[2])).point(lambda v: 255 if v > 7 else 0).filter(ImageFilter.MinFilter(5))
            if o['n'] == 'torso':   # black edge of the opening on the back (the black hem at the bottom stays)
                bl = ImageOps.grayscale(src).point(lambda v: 255 if v < 52 else 0).filter(ImageFilter.MaxFilter(9)); lim = Image.new('L', src.size, 0); a, q = src.size; ImageDraw.Draw(lim).polygon([(0, 0), (a, 0), (a, q * 0.80), (a * 0.5, q * 0.865), (0, q * 0.90)], fill=255); m = ImageChops.subtract(m, ImageChops.multiply(bl, lim)); src = bleed(src, m, (2, 4, 8, 12, 16, 8, 4))
            src = bleed(src, m)
            t = src.resize((w, h), Image.LANCZOS, box=(b[0] - sx, b[1] - sy, b[0] - sx + w * kx, b[1] - sy + h * ky)); c.paste(t, (X, Y), used.crop((X, Y, X + w, Y + h)))
        for o in pl['list']:   # small emblem on the chest box
            if o['n'] == 'chestP': dx, dy, dw, dh = [int(v) for v in o['dst']]; m = Image.new('L', (S, S), 0); m.paste(255, (dx + 2, dy + 2, dx + dw - 2, dy + dh - 2)); g = ImageOps.grayscale(c); hot = ImageChops.multiply(m, ImageChops.lighter(ImageChops.difference(c.split()[0], c.split()[2]).point(lambda v: 255 if v > 60 else 0), ImageChops.subtract(c.split()[2], c.split()[0]).point(lambda v: 255 if v > 10 else 0))).filter(ImageFilter.MaxFilter(7)); c.paste(Image.merge('RGB', [g.filter(ImageFilter.GaussianBlur(9)).point(lambda v, k=k: int(v * k)) for k in (1.0, 0.985, 0.95)]), (0, 0), hot.filter(ImageFilter.GaussianBlur(1.5)))
        r, g, b = c.split(); seam = ImageChops.subtract(r, b).point(lambda v: int(max(0, min(255, (v - 24) * 9)))); seam = ImageChops.multiply(seam, zone(1, 2, 3, 7)).filter(ImageFilter.GaussianBlur(0.8)); v6 = ImageChops.lighter(ImageChops.lighter(r, g), b); c.paste(Image.merge('RGB', (v6, v6, v6)), (0, 0), zone(6)); sh = pgm(at, 's')
        for q, soft in ((1, 0.52), (2, 0.56), (3, 0.46), (5, 0.6), (6, 0.4), (7, 0.55)):
            m = zone(q)
            if m.getbbox():
                if q in (1, 3, 7): c = even(c, ImageChops.subtract(m, ImageOps.grayscale(c).point(lambda v: 255 if v < 34 else 0).filter(ImageFilter.MaxFilter(9)) if at == 'a' else Image.new('L', (S, S), 0)))
                c, _ = neutral(c, m, 0.25, 0.05, soft)
        rub = Image.blend(Image.new('L', (S, S), 132), cloud(S, 24, 90, 170), 0.22); rub = Image.blend(rub, noise(S, 60, 0.7), 0.12); c.paste(Image.merge('RGB', (rub, rub, rub)), (0, 0), zone(4))   # rubber boots under dust
        k = sh.point(lambda v: min(255, int(v * 255 / 180))); k = ImageChops.multiply(k, seam.point(lambda v: 255 - v // 6)); c = Image.composite(ImageChops.multiply(c, Image.merge('RGB', (k, k, k))).point(lambda v: min(255, int(v * 1.115))), c, zone(1, 2, 3, 4, 5, 6, 7))
        relief = ImageChops.subtract(noise(S, 9, 0.6), seam.point(lambda v: v // 7)); s = 1.6; K1 = [1, 0, -1, 2, 0, -2, 1, 0, -1]; K2 = [-1, -2, -1, 0, 0, 0, 1, 2, 1]
        nx = ImageChops.add(pgm(at, 'x'), relief.filter(ImageFilter.Kernel((3, 3), K1, scale=s, offset=128)), 1, -128); ny = ImageChops.add(pgm(at, 'y'), relief.filter(ImageFilter.Kernel((3, 3), K2, scale=s, offset=128)), 1, -128)
        rg = Z.point(lambda v: {1: 226, 2: 214, 3: 230, 4: 196, 5: 205, 6: 214, 7: 210, 8: 120, 9: 110}.get(v, 220))
        if 'kit' in pl:   # added parts: hoses, louvres, hatch, control unit (places: see the constants in suit.mjs)
            X, Y, q = pl['kit']; F = 4; A = Image.new('RGB', (q * F, q * F), (120, 120, 118)); D = ImageDraw.Draw(A); Hh = Image.new('L', (q * F, q * F), 128); Dh = ImageDraw.Draw(Hh); R0 = Image.new('L', (q, q), 120); Dr = ImageDraw.Draw(R0); B = lambda x, y, w, h: [x * F, y * F, (x + w) * F - 1, (y + h) * F - 1]
            D.rectangle(B(0, 0, 32, 256), fill=(38, 39, 41)); Dr.rectangle([0, 0, 31, 255], fill=150)
            for i in range(44): y = 2 + i * 252 / 44; D.rectangle(B(0, y, 32, 2.6), fill=(74, 75, 77)); Dh.rectangle(B(0, y, 32, 2.6), fill=190)
            D.rectangle(B(33, 0, 126, 96), fill=(150, 149, 144))
            for i in range(9): y = 24 + i * 6.4; D.rectangle(B(44, y, 74, 3.2), fill=(34, 34, 35)); Dh.rectangle(B(44, y, 74, 3.2), fill=60); D.rectangle(B(44, y + 3.2, 74, 0.8), fill=(214, 213, 208))
            D.rectangle(B(40, 8, 34, 9), fill=(196, 150, 40)); [D.polygon([((40 + i * 6) * F, 17 * F), ((43 + i * 6) * F, 17 * F), ((46 + i * 6) * F, 8 * F), ((43 + i * 6) * F, 8 * F)], fill=(28, 27, 26)) for i in range(5)]
            for x, y in ((128, 30), (142, 30), (128, 48)): D.ellipse(B(x, y, 10, 10), fill=(58, 58, 60)); D.ellipse(B(x + 2, y + 2, 6, 6), fill=(120, 40, 30)); Dh.ellipse(B(x, y, 10, 10), fill=200)
            D.rectangle(B(126, 64, 28, 14), fill=(60, 60, 58)); [D.line([128 * F, (67 + i * 3) * F, (150 - i * 3) * F, (67 + i * 3) * F], fill=(200, 200, 195), width=3) for i in range(4)]
            D.rectangle(B(33, 96, 126, 128), fill=(137, 137, 137)); Dh.rectangle(B(33, 96, 126, 128), fill=128)   # hatch: cloth cover, tinted like the pack
            for x, y, w, h in ((40, 103, 112, 114),): D.rectangle(B(x, y, w, h), outline=(96, 96, 96), width=5); Dh.rectangle(B(x, y, w, h), outline=70, width=6)
            D.rectangle(B(74, 126, 44, 9), fill=(70, 70, 70)); Dh.rectangle(B(74, 126, 44, 9), fill=205); D.rectangle(B(48, 180, 50, 24), fill=(120, 120, 120)); [D.line([51 * F, (185 + i * 5) * F, (92 - i * 7) * F, (185 + i * 5) * F], fill=(70, 70, 70), width=5) for i in range(4)]
            for x in (44, 146): [(D.ellipse(B(x, y, 4, 4), fill=(90, 90, 90)), Dh.ellipse(B(x, y, 4, 4), fill=180)) for y in (107, 158, 209)]
            D.rectangle(B(160, 0, 48, 48), fill=(146, 145, 141)); D.rectangle(B(208, 0, 48, 48), fill=(36, 36, 38)); D.ellipse(B(214, 6, 36, 36), outline=(70, 70, 72), width=6); D.rectangle(B(230, 6, 4, 14), fill=(210, 208, 200))
            D.rectangle(B(160, 48, 96, 48), fill=(182, 180, 172)); D.rectangle(B(166, 53, 84, 36), outline=(60, 60, 58), width=3); [D.line([170 * F, (59 + i * 6) * F, (244 - (i * 17) % 40) * F, (59 + i * 6) * F], fill=(70, 68, 64), width=5) for i in range(5)]
            D.rectangle(B(160, 96, 96, 82), fill=(164, 163, 158)); D.rectangle(B(196, 104, 40, 25), fill=(14, 20, 20)); D.rectangle(B(196, 104, 40, 25), outline=(60, 60, 60), width=5); [D.rectangle(B(199, 108 + i * 5, 30 - (i * 11) % 17, 2), fill=(70, 190, 150)) for i in range(4)]
            for i in range(5): x = 168 + i * 9; D.rectangle(B(x, 150, 5, 12), fill=(48, 48, 50)); D.rectangle(B(x + 1, 151 + (i * 5) % 6, 3, 4), fill=(200, 198, 190)); Dh.rectangle(B(x, 150, 5, 12), fill=170)
            for i in range(3): D.rectangle(B(166 + i * 28, 137, 20, 3), fill=(60, 60, 58)); D.rectangle(B(244, 104 + i * 9, 6, 6), fill=[(170, 40, 26), (190, 140, 30), (60, 130, 80)][i])
            D.rectangle(B(160, 210, 96, 46), fill=(122, 122, 122)); [D.line([160 * F, (212 + i * 6) * F, 256 * F, (212 + i * 6) * F], fill=(96, 96, 97), width=4) for i in range(8)]
            wear = Image.blend(Image.blend(Image.new('L', (q, q), 190), cloud(q, 20, 40, 225), 0.35), noise(q, 60, 0.6), 0.3); A = A.resize((q, q), Image.LANCZOS); A = ImageChops.multiply(A, Image.merge('RGB', [Image.blend(Image.new('L', (q, q), 255), wear, 0.34)] * 3)); Hh = Hh.resize((q, q), Image.LANCZOS); Dr.rectangle([33, 96, 158, 223], fill=214); c.paste(A, (X, Y)); nx.paste(Hh.filter(ImageFilter.Kernel((3, 3), K1, scale=3.2, offset=128)), (X, Y)); ny.paste(Hh.filter(ImageFilter.Kernel((3, 3), K2, scale=3.2, offset=128)), (X, Y)); rg.paste(R0, (X, Y)); ImageDraw.Draw(used).rectangle([X, Y, X + q - 1, Y + q - 1], fill=255)
        c = bleed(c, used); sv(c, f'eva_{at}_c', 82); o = Image.new('L', (S // 2 * 3, S // 2)); [o.paste(q.resize((S // 2, S // 2), Image.LANCZOS), (i * S // 2, 0)) for i, q in enumerate((nx, ny, rg))]; sv(o, f'eva_{at}_n', 80)
    # visor: the moon in a curved mirror (left), dark glass, lamp and light patches (right)
    S = 512; c = Image.new('RGB', (S, S), (20, 20, 22)); px = c.load(); VW, VH = 384, 288; rock = Image.effect_noise((30, 12), 110).resize((VW, 96), Image.BICUBIC).filter(ImageFilter.GaussianBlur(3)).load(); fine = Image.effect_noise((VW, VH), 60).load()
    for y in range(VH):
        for x in range(VW):
            u, v = (x / VW - 0.5) * 2, y / VH; hz = 0.50 + 0.10 * u * u + 0.005 * math.sin(u * 7) + 0.0025 * math.sin(u * 23 + 1); e = u * u + ((v - 0.5) * 2) ** 2 * 0.9
            if v < hz: k = 0.030 + 0.05 * max(0, 1 - (hz - v) * 9) + 0.10 * max(0, 0.16 - v) / 0.16
            else: d = (v - hz) / (1 - hz); k = (0.42 - 0.34 * d ** 0.5) * (1.0 + 0.55 * (rock[x, min(95, int(d ** 0.45 * 95))] / 255 - 0.5)) * (0.96 + 0.10 * (fine[x, y] / 255 - 0.5))
            k *= max(0.10, 1 - max(0, e - 0.72) * 1.5); q = int(max(0, min(255, 255 * (k ** (1 / 2.2))))); px[x, y] = (q, q, q)
    D = ImageDraw.Draw(c); glow = Image.new('L', (VW, VH), 0); Dg = ImageDraw.Draw(glow); Dg.ellipse([92, 62, 104, 74], fill=255); Dg.line([48, 88, 150, 48], fill=120, width=2); Dg.line([70, 44, 126, 94], fill=90, width=2); glow = ImageChops.lighter(glow.filter(ImageFilter.GaussianBlur(1.2)), glow.filter(ImageFilter.GaussianBlur(7)).point(lambda v: min(255, v * 3))); c.paste((255, 255, 255), (0, 0), Image.composite(glow, Image.new('L', (VW, VH), 0), Image.new('L', (VW, VH), 255)).resize((VW, VH)))
    D.rectangle([384, 0, 511, 70], fill=(58, 58, 60)); D.rectangle([384, 74, 511, 166], fill=(120, 120, 120)); D.ellipse([399, 84, 492, 156], fill=(255, 255, 255)); [D.ellipse([x - 7, y - 6, x + 7, y + 6], fill=(200, 200, 200)) for x, y in ((426, 108), (446, 100), (466, 108), (426, 132), (446, 140), (466, 132), (446, 120))]; D.rectangle([384, 170, 511, 250], fill=(255, 255, 255)); sv(c, 'eva_v_c', 84)
    mk = lambda v, *p: [Image.new('L', (S, S), v)] + list(p); X = Image.new('L', (S, S), 128); R = Image.new('L', (S, S), 26); Dq = ImageDraw.Draw(R); Dq.rectangle([384, 74, 511, 250], fill=12); smear = cloud(S, 18, 110, 190); R.paste(Image.blend(Image.new('L', (VW, VH), 22), smear.crop((0, 0, VW, VH)), 0.16), (0, 0)); Me = Image.new('L', (S, S), 150); Dq = ImageDraw.Draw(Me); Dq.rectangle([384, 0, 511, 70], fill=60); Dq.rectangle([384, 74, 511, 250], fill=255); o = Image.new('L', (S * 4, S)); [o.paste(q, (S * i, 0)) for i, q in enumerate((X, X, R, Me))]; sv(o.resize((1024, 256), Image.LANCZOS), 'eva_v_n', 84)
# painted masks: the pale face of 「朧」 (upper half) and the skull of the bounty heads (lower half); a = angle, e = elevation as in gear.mjs
if not ONLY or 'masks' in ONLY:
    W, HH, K, E0, E1 = 2048, 1024, 1.10, -1.02, 0.56; random.seed(11); X = lambda a: (a / (2 * K) + 0.5) * W; Y = lambda e: (1 - (e - E0) / (E1 - E0)) * HH; soft = lambda im, r: im.filter(ImageFilter.GaussianBlur(r))
    def ell(D, a, e, ra, re, f, rot=0): P = [(X(a + math.cos(t / 24 * math.pi) * ra * math.cos(rot) - math.sin(t / 24 * math.pi) * re * math.sin(rot)), Y(e + math.cos(t / 24 * math.pi) * ra * math.sin(rot) + math.sin(t / 24 * math.pi) * re * math.cos(rot))) for t in range(48)]; D.polygon(P, fill=f)
    def layer(f, r): m = Image.new('L', (W, HH), 0); f(ImageDraw.Draw(m)); return soft(m, r) if r else m
    def shade(c, m, col, k=1.0): return Image.composite(Image.new('RGB', c.size, col), c, m.point(lambda v: int(v * k)))
    def cracks(D, S, w, f):
        for a, e, da, de, n in S:
            P = [(a, e)]
            for i in range(n): a += da / n * (1 + random.uniform(-0.6, 0.6)); e += de / n * (1 + random.uniform(-0.6, 0.6)); P.append((a + random.uniform(-0.008, 0.008), e + random.uniform(-0.008, 0.008)))
            D.line([(X(p), Y(q)) for p, q in P], fill=f, width=w)
    def stain(c, lo, k): n = Image.effect_noise((W // 24, HH // 24), 90).resize((W, HH), Image.BICUBIC); n = soft(n, 14); fine = soft(Image.effect_noise((W, HH), 36), 1.2); f = [n.point(lambda v, q=q: int(255 - max(0, v - 96) * k * (1 - q / 255) * 1.5)) for q in lo]; c = ImageChops.multiply(c, Image.merge('RGB', f)); return ImageChops.multiply(c, Image.merge('RGB', [fine.point(lambda v: min(255, 208 + v // 5))] * 3)).point(lambda v: min(255, int(v * 1.09)))
    rim = layer(lambda D: (D.rectangle([0, 0, W, HH], fill=255), D.rounded_rectangle([W * 0.07, HH * 0.07, W * 0.93, HH * 0.93], 260, fill=0)), 60)
    # pale face
    c = shade(Image.new('RGB', (W, HH), (226, 220, 205)), rim, (120, 108, 90), 0.85); h = Image.new('L', (W, HH), 128)
    for s in (-1, 1):
        c = shade(c, layer(lambda D: ell(D, s * 0.33, 0.10, 0.26, 0.17, 255), 44), (150, 132, 110), 0.55); c = shade(c, layer(lambda D: ell(D, s * 0.27, 0.43, 0.15, 0.055, 255, s * 0.22), 24), (24, 21, 20), 0.80); c = shade(c, layer(lambda D: ell(D, s * 0.17, -0.12, 0.05, 0.22, 255), 26), (128, 108, 88), 0.6); c = shade(c, layer(lambda D: ell(D, s * 0.42, -0.42, 0.10, 0.24, 255, -s * 0.5), 40), (150, 128, 104), 0.5)
        lid = lambda D: D.polygon([(X(s * 0.15), Y(0.045)), (X(s * 0.24), Y(0.125)), (X(s * 0.36), Y(0.155)), (X(s * 0.52), Y(0.175)), (X(s * 0.42), Y(0.085)), (X(s * 0.30), Y(0.035))], fill=255); c = shade(c, layer(lid, 9), (60, 44, 36), 0.9); c = shade(c, layer(lid, 2), (6, 5, 5)); h = Image.composite(Image.new('L', h.size, 40), h, layer(lid, 6))
    c = shade(c, layer(lambda D: ell(D, 0, -0.27, 0.10, 0.035, 255), 12), (110, 88, 70), 0.7); lips = lambda D: D.polygon([(X(-0.21), Y(-0.44)), (X(-0.08), Y(-0.385)), (X(0), Y(-0.405)), (X(0.08), Y(-0.385)), (X(0.21), Y(-0.44)), (X(0.10), Y(-0.545)), (X(0), Y(-0.565)), (X(-0.10), Y(-0.545))], fill=255); gap = lambda D: D.polygon([(X(-0.17), Y(-0.445)), (X(0), Y(-0.435)), (X(0.17), Y(-0.445)), (X(0.07), Y(-0.49)), (X(-0.07), Y(-0.49))], fill=255)
    c = shade(c, layer(lips, 4), (112, 22, 20)); c = shade(c, layer(gap, 3), (9, 6, 6)); h = Image.composite(Image.new('L', h.size, 165), h, layer(lips, 10)); h = Image.composite(Image.new('L', h.size, 50), h, layer(gap, 5)); c = shade(c, layer(lambda D: ell(D, 0, -0.63, 0.16, 0.03, 255), 20), (140, 118, 96), 0.6)
    ck = layer(lambda D: cracks(D, [(-0.62, 0.52, 0.30, -0.50, 12), (-0.42, 0.18, -0.30, -0.20, 7), (0.74, -0.30, -0.36, -0.28, 9), (0.55, -0.45, 0.10, -0.32, 6)], 5, 255), 1); c = shade(c, ck, (44, 34, 28), 0.9); h = ImageChops.subtract(h, ck.point(lambda v: v // 3)); c = shade(c, layer(lambda D: (D.polygon([(X(0.29), Y(0.05)), (X(0.37), Y(0.05)), (X(0.345), Y(-0.62)), (X(0.325), Y(-0.70)), (X(0.31), Y(-0.55))], fill=255)), 3), (126, 16, 14), 0.95); A1, H1 = stain(c, (150, 132, 104), 0.45), h
    # skull
    c = shade(Image.new('RGB', (W, HH), (212, 200, 172)), rim, (92, 78, 58), 0.9); h = Image.new('L', (W, HH), 128)
    for s in (-1, 1):
        c = shade(c, layer(lambda D: ell(D, s * 0.36, 0.09, 0.27, 0.21, 255), 34), (92, 74, 54), 0.8); so = lambda D: ell(D, s * 0.345, 0.095, 0.195, 0.150, 255, s * -0.22); c = shade(c, layer(so, 12), (30, 23, 18)); c = shade(c, layer(so, 3), (8, 7, 6), 0.96); h = Image.composite(Image.new('L', h.size, 30), h, layer(so, 14))
        c = shade(c, layer(lambda D: ell(D, s * 0.60, -0.42, 0.20, 0.26, 255, s * 0.35), 46), (84, 68, 48), 0.85); h = Image.composite(Image.new('L', h.size, 84), h, layer(lambda D: ell(D, s * 0.60, -0.42, 0.18, 0.24, 255, s * 0.35), 30)); no = lambda D: D.polygon([(X(s * 0.012), Y(-0.02)), (X(s * 0.05), Y(-0.06)), (X(s * 0.105), Y(-0.21)), (X(s * 0.085), Y(-0.255)), (X(s * 0.02), Y(-0.215))], fill=255); c = shade(c, layer(no, 10), (52, 40, 30)); c = shade(c, layer(no, 2), (9, 7, 6)); h = Image.composite(Image.new('L', h.size, 40), h, layer(no, 8)); c = shade(c, layer(lambda D: ell(D, s * 0.30, 0.33, 0.24, 0.035, 255, s * 0.12), 20), (244, 234, 208), 0.6)
    c = shade(c, layer(lambda D: D.rounded_rectangle([X(-0.50), Y(-0.37), X(0.50), Y(-0.74)], 60, fill=255), 18), (112, 92, 66), 0.8)
    for row, (e0, e1) in enumerate(((-0.385, -0.525), (-0.555, -0.69))):
        for i in range(-5, 6):
            w = 0.080 - 0.0035 * abs(i) - (0.008 if row else 0); a = i * (0.086 - 0.0025 * abs(i)); dy = 0.012 * (i / 5) ** 2 * (1 if row == 0 else -1); t = lambda D: D.rounded_rectangle([X(a - w / 2), Y(e0 - dy), X(a + w / 2), Y(e1 + dy)], 22, fill=255); c = shade(c, layer(t, 7), (40, 30, 22)); c = shade(c, layer(lambda D: D.rounded_rectangle([X(a - w * 0.40), Y(e0 - dy - 0.012), X(a + w * 0.40), Y(e1 + dy + 0.012)], 18, fill=255), 4), (216 - abs(i) * 7, 201 - abs(i) * 8, 166 - abs(i) * 9)); h = Image.composite(Image.new('L', h.size, 178), h, layer(lambda D: D.rounded_rectangle([X(a - w * 0.40), Y(e0 - dy - 0.012), X(a + w * 0.40), Y(e1 + dy + 0.012)], 18, fill=255), 5))
    gp = layer(lambda D: D.line([(X(-0.46), Y(-0.548)), (X(-0.2), Y(-0.538)), (X(0.2), Y(-0.538)), (X(0.46), Y(-0.548))], fill=255, width=16), 4); c = shade(c, gp, (10, 8, 6)); h = Image.composite(Image.new('L', h.size, 60), h, gp)
    ck = layer(lambda D: cracks(D, [(0.10, 0.56, 0.16, -0.26, 9), (0.22, 0.38, 0.22, 0.04, 6), (-0.66, 0.44, 0.18, -0.20, 7), (-0.78, -0.12, 0.26, -0.10, 6), (0.12, -0.72, -0.05, -0.26, 6)], 6, 255), 1); c = shade(c, ck, (30, 23, 17), 0.95); h = ImageChops.subtract(h, ck.point(lambda v: v // 3)); A2, H2 = stain(c, (118, 98, 66), 0.6), h
    # face armour of the red samurai set (menpo): dark red lacquer, wrinkles, gold teeth, grey moustache; e runs from -1.02 to 0.16
    K0 = E1; E1 = 0.16; W, HH = 1024, 1024
    c = Image.new('RGB', (W, HH), (92, 20, 17)); h = Image.new('L', (W, HH), 128)
    for s in (-1, 1):
        c = shade(c, layer(lambda D: ell(D, s * 0.47, -0.20, 0.22, 0.13, 255), 40), (150, 42, 32), 0.75); c = shade(c, layer(lambda D: ell(D, s * 0.20, -0.17, 0.05, 0.16, 255, s * -0.3), 22), (34, 6, 6), 0.9); c = shade(c, layer(lambda D: ell(D, s * 0.36, -0.50, 0.07, 0.24, 255, s * 0.3), 30), (38, 7, 7), 0.8)
        for i in range(6):   # wrinkles from the nose over the cheeks
            P = [(s * (0.17 + t * 0.052), -0.10 - i * 0.085 + 0.085 * math.sin(t * 0.42 + 0.4) - 0.010 * i * t * 0.5) for t in range(11)]; ln = lambda D, d=0.0, w=13: D.line([(X(p), Y(q + d)) for p, q in P], fill=255, width=w, joint='curve'); c = shade(c, layer(ln, 7), (30, 5, 5), 0.85); c = shade(c, layer(lambda D: ln(D, 0.026, 8), 6), (176, 62, 46), 0.55); h = Image.composite(Image.new('L', h.size, 70), h, layer(ln, 7)); h = Image.composite(Image.new('L', h.size, 165), h, layer(lambda D: ln(D, 0.028, 9), 7))
        no = lambda D: ell(D, s * 0.045, -0.265, 0.024, 0.020, 255, s * 0.4); c = shade(c, layer(no, 4), (6, 2, 2)); h = Image.composite(Image.new('L', h.size, 40), h, layer(no, 6))
    c = shade(c, layer(lambda D: ell(D, 0, -0.10, 0.035, 0.16, 255), 18), (168, 56, 42), 0.7)
    mo = lambda D: D.polygon([(X(-0.27), Y(-0.475)), (X(-0.12), Y(-0.415)), (X(0), Y(-0.425)), (X(0.12), Y(-0.415)), (X(0.27), Y(-0.475)), (X(0.14), Y(-0.565)), (X(0), Y(-0.580)), (X(-0.14), Y(-0.565))], fill=255); c = shade(c, layer(mo, 9), (24, 4, 4)); c = shade(c, layer(mo, 3), (7, 3, 3)); h = Image.composite(Image.new('L', h.size, 46), h, layer(mo, 9))
    for row, (e0, e1) in enumerate(((-0.425, -0.478), (-0.520, -0.566))):
        for i in range(-4, 5):
            w, a = 0.042, i * 0.046; dy = 0.030 * (i / 4) ** 2; t = lambda D: D.rounded_rectangle([X(a - w / 2), Y(e0 - (dy if row == 0 else -dy * 0.6)), X(a + w / 2), Y(e1 - (dy if row == 0 else -dy * 0.6))], 9, fill=255); c = shade(c, layer(t, 3), (196 - abs(i) * 12, 152 - abs(i) * 10, 70 - abs(i) * 5)); h = Image.composite(Image.new('L', h.size, 178), h, layer(t, 4))
    D = ImageDraw.Draw(c); mh = layer(lambda D: None, 0)
    for s in (-1, 1):
        for i in range(150):   # moustache of boar bristle
            t = random.random(); a0 = s * (0.02 + 0.15 * t); e0 = -0.335 - 0.03 * t + random.uniform(-0.014, 0.014); L = random.uniform(0.10, 0.19); v = random.randint(120, 205); P = [(a0 + s * L * k / 5 * (0.75 + 0.35 * t), e0 - 0.035 * (k / 5) ** 0.8 - 0.16 * (k / 5) ** 2 * (0.4 + 0.6 * t)) for k in range(6)]; D.line([(X(p), Y(q)) for p, q in P], fill=(v, int(v * 0.96), int(v * 0.88)), width=random.choice((2, 3, 3, 4))); ImageDraw.Draw(mh).line([(X(p), Y(q)) for p, q in P], fill=255, width=4)
    h = Image.composite(Image.new('L', h.size, 172), h, soft(mh, 2)); edge = layer(lambda D: (D.rectangle([0, 0, W, HH], fill=255), D.rounded_rectangle([W * 0.045, HH * 0.10, W * 0.955, HH * 0.965], 150, fill=0)), 5); c = shade(c, edge, (122, 92, 38), 0.8)
    wear = soft(Image.effect_noise((W // 6, HH // 6), 120).resize((W, HH), Image.BICUBIC), 2).point(lambda v: 255 if v > 206 else 0); c = shade(c, soft(wear, 1.5), (40, 26, 22), 0.6); c = ImageChops.multiply(c, Image.merge('RGB', [soft(Image.effect_noise((W // 16, HH // 16), 70).resize((W, HH), Image.BICUBIC), 6).point(lambda v: min(255, 178 + v // 3))] * 3)); A3, H3 = c, h; E1 = K0; W, HH = 2048, 1024
    S3 = 512; sv(A3.resize((S3, S3), Image.LANCZOS), 'hat_menpo_c', 84); hh = soft(H3, 2.5).resize((S3, S3), Image.LANCZOS); o = Image.new('L', (S3 * 3, S3)); [o.paste(q, (S3 * i, 0)) for i, q in enumerate((hh.filter(ImageFilter.Kernel((3, 3), [1, 0, -1, 2, 0, -2, 1, 0, -1], scale=2.6, offset=128)), hh.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale=2.6, offset=128)), Image.new('L', (S3, S3), 84)))]; sv(o.resize((S3 * 3 // 2, S3 // 2), Image.LANCZOS), 'hat_menpo_n', 80)
    S = 512; out = Image.new('RGB', (S, S)); out.paste(A1.resize((S, S // 2), Image.LANCZOS), (0, 0)); out.paste(A2.resize((S, S // 2), Image.LANCZOS), (0, S // 2)); sv(out, 'hat_masks_c', 84); hh = Image.new('L', (S, S)); hh.paste(soft(H1, 3).resize((S, S // 2), Image.LANCZOS), (0, 0)); hh.paste(soft(H2, 3).resize((S, S // 2), Image.LANCZOS), (0, S // 2))
    o = Image.new('L', (S * 3, S)); [o.paste(q, (S * i, 0)) for i, q in enumerate((hh.filter(ImageFilter.Kernel((3, 3), [1, 0, -1, 2, 0, -2, 1, 0, -1], scale=2.6, offset=128)), hh.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale=2.6, offset=128)), Image.new('L', (S, S), 120)))]; sv(o.resize((S * 3 // 2, S // 2), Image.LANCZOS), 'hat_masks_n', 80)
# straps, webbing, glass (pictures drawn by trim.py into SRC/../..)
if (not ONLY or 'trim' in ONLY) and os.path.exists(os.path.join(SRC, '..', '..', 'trim_c.png')):
    c, n = (Image.open(os.path.join(SRC, '..', '..', f'trim_{k}.png')) for k in 'cn'); sv(c.convert('RGB'), 'trim_c', 82); sv(n.convert('L').resize((2048, 512), Image.LANCZOS), 'trim_n', 78)
# second sheet: high-visibility vest, patches, torn cloth, fur, grass, scarred armour, canvas (kit.py). First `kittext` (the lettering), then kit.py, then `kit`
KD = os.path.join(SRC, '..', '..')
if 'kittext' in ONLY:
    from PIL import ImageFont
    f = [p for p in glob.glob('/System/Library/Fonts/*W7.ttc') + glob.glob('/System/Library/Fonts/*W8.ttc') + glob.glob('/System/Library/Fonts/STHeiti Medium.ttc')][0]; im = Image.new('L', (640, 520), 0); D = ImageDraw.Draw(im); F = ImageFont.truetype(f, 236)
    for row in (0, 1):
        for i, ch in enumerate('警備'): b = D.textbbox((0, 0), ch, font=F); D.text((170 + i * 300 - (b[0] + b[2]) / 2, 130 + row * 260 - (b[1] + b[3]) / 2), ch, font=F, fill=255)
    im = im.filter(ImageFilter.GaussianBlur(0.8)); open(KD + '/kit_text.pgm', 'wb').write(b'P5\n640 520\n255\n' + im.tobytes())
if (not ONLY or 'kit' in ONLY) and os.path.exists(KD + '/kit_c.png'):
    c, n = (Image.open(KD + f'/kit_{k}.png') for k in 'cn'); p = f'{OUT}/kit_c.webp'; c.convert('RGBA').save(p, 'WEBP', quality=84, method=5, alpha_quality=90); print('kit_c', os.path.getsize(p) // 1024, 'KB'); sv(n.convert('L').resize((2048, 512), Image.LANCZOS), 'kit_n', 80)
