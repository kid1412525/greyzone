"""Pictures on the walls of the base: one 4 x 4 atlas (space-mat.js PICS) -> public/textures/space/pics_c.webp

    python3 -I tools/space/pics.py PHOTO_DIR        (photos: NASA, public domain · Poly Haven panoramas, CC0; everything else is drawn here)
"""
import sys, os, glob, math, random
sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages'))
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageEnhance
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]; N = 512; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'public', 'textures', 'space', 'pics_c.webp')
def font(pat, size, idx=0):
    for p in glob.glob('/System/Library/Fonts/*%s*' % pat) + glob.glob('/System/Library/AssetsV2/com_apple_MobileAsset_Font*/*/AssetData/%s*' % pat): return ImageFont.truetype(p, size, index=idx)
    return ImageFont.truetype(sorted(glob.glob('/System/Library/Fonts/*W6.ttc'))[0], size)
G6 = lambda s: font('W6', s); G3 = lambda s: font('W3', s); HAND = lambda s: font('Klee', s, 1); EN = lambda s: ImageFont.truetype('/System/Library/Fonts/HelveticaNeue.ttc', s, index=1)
rnd = random.Random(2076)

def noise(w, h, amp, blur=0):
    im = Image.effect_noise((w, h), amp).convert('L'); return im.filter(ImageFilter.GaussianBlur(blur)) if blur else im
def paper(w=N, h=N, col=(236, 231, 218), grain=10):
    """paper with grain, a soft stain and faint folds"""
    im = Image.new('RGB', (w, h), col); n = noise(w, h, grain, 0.7); im = ImageChops.multiply(im, Image.merge('RGB', [n.point(lambda v: min(255, int(v * 0.35 + 211)))] * 3))
    s = noise(w // 16, h // 16, 60, 2).resize((w, h), Image.BICUBIC).point(lambda v: min(255, int(v * 0.16 + 226))); im = ImageChops.multiply(im, Image.merge('RGB', (s, s, s.point(lambda v: int(v * 0.985)))))
    return im
def folds(im, xs=(), ys=()):
    w, h = im.size; o = Image.new('L', (w, h), 128); d = ImageDraw.Draw(o)
    for x in xs: d.line((x - 2, 0, x - 2, h), fill=96, width=2); d.line((x + 1, 0, x + 1, h), fill=164, width=2)
    for y in ys: d.line((0, y - 2, w, y - 2), fill=96, width=2); d.line((0, y + 1, w, y + 1), fill=164, width=2)
    o = o.filter(ImageFilter.GaussianBlur(1.6)); return ImageChops.overlay(im, Image.merge('RGB', [o] * 3))
def tape(im, x, y, a, w=74, h=26, col=(222, 214, 180, 150)):
    t = Image.new('RGBA', (w, h), col); t = t.rotate(a, expand=True, resample=Image.BICUBIC); im.paste(t, (int(x - t.width / 2), int(y - t.height / 2)), t)
def text(d, xy, s, f, fill, anchor='mm', gap=None):
    y = xy[1]
    for line in s.split('\n'): d.text((xy[0], y), line, font=f, fill=fill, anchor=anchor); y += gap or f.size * 1.35
def cover(im, w, h, cx=0.5, cy=0.5):
    k = max(w / im.width, h / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); x = int((im.width - w) * cx); y = int((im.height - h) * cy); return im.crop((x, y, x + w, y + h))
def pano(name, yaw, pitch, fov, w, h):
    """rectilinear crop of an equirectangular panorama (yaw as a fraction of the width)"""
    im = Image.open(os.path.join(SRC, 'ph_' + name + '.jpg')); im.draft('RGB', (4096, 2048)); im = im.convert('RGB'); im = im.resize((4096, 2048), Image.LANCZOS) if im.width != 4096 else im; W, H = im.size
    f = (w / 2) / math.tan(math.radians(fov) / 2); cp, sp = math.cos(math.radians(pitch)), math.sin(math.radians(pitch))
    def uv(x, y):
        X, Y, Z = (x - w / 2) / f, -(y - h / 2) / f, 1.0; Y, Z = Y * cp + Z * sp, -Y * sp + Z * cp; l = math.sqrt(X * X + Y * Y + Z * Z); return ((yaw + math.atan2(X, Z) / (2 * math.pi)) * W, (0.5 - math.asin(Y / l) / math.pi) * H)
    q, mesh = 32, []; im2 = Image.new('RGB', (W * 2, H)); im2.paste(im, (0, 0)); im2.paste(im, (W, 0)); off = W if yaw < 0.3 else 0
    for y in range(0, h, q):
        for x in range(0, w, q):
            c = [uv(*p) for p in ((x, y), (x, y + q), (x + q, y + q), (x + q, y))]; mesh.append(((x, y, x + q, y + q), tuple(v for a, b in c for v in (a + off, b))))
    return im2.transform((w, h), Image.MESH, mesh, Image.BICUBIC)
def printed(photo, w, h, m=16, col=(238, 236, 230)):
    """photo print with a white border"""
    o = Image.new('RGB', (w, h), col); o.paste(cover(photo, w - 2 * m, h - 2 * m), (m, m)); return ImageChops.multiply(o, Image.merge('RGB', [noise(w, h, 8, 0.6).point(lambda v: min(255, int(v * 0.2 + 230)))] * 3))
def nasa(i): return Image.open(os.path.join(SRC, 'nasa_' + i + '.jpg')).convert('RGB')

cells = {}
# 0 Earthrise, square poster
p = Image.new('RGB', (N, N), (14, 15, 18)); p.paste(cover(nasa('as08-14-2383'), N - 44, N - 104), (22, 22)); d = ImageDraw.Draw(p); text(d, (N / 2, N - 52), '地 球 の 出', G6(30), (232, 228, 216)); text(d, (N / 2, N - 22), 'EARTHRISE — 24 DECEMBER 1968', EN(15), (150, 152, 156)); cells[0] = p
# 1 Blue marble, upright poster (drawn at 3 : 4)
W3, H3 = 768, 1024
p = Image.new('RGB', (W3, H3), (8, 9, 12)); e = nasa('as17-148-22727').rotate(180); e = cover(e, 700, 700); p.paste(e, (34, 110)); d = ImageDraw.Draw(p); text(d, (W3 / 2, 70), '帰る場所', G6(64), (236, 233, 224)); text(d, (W3 / 2, 900), '38万km の むこう', G3(38), (190, 196, 204)); text(d, (W3 / 2, 960), 'MARE CINERIS CREW ASSOCIATION', EN(22), (110, 116, 126)); cells[1] = p
# 2 Japan by night
cells[2] = printed(ImageEnhance.Brightness(nasa('iss073e0824492')).enhance(1.25), 1024, 768, 20)
# 3 Crab nebula
p = Image.new('RGB', (N, N), (10, 10, 12)); p.paste(cover(nasa('PIA03606'), N - 20, N - 70), (10, 10)); d = ImageDraw.Draw(p); text(d, (18, N - 34), 'M1  かに星雲', G6(24), (226, 224, 216), 'lm'); cells[3] = p
# 4 a child's drawing: rocket, moon base, family
def crayon(size, strokes, bg):
    im = bg.copy(); w, h = size
    for pts, col, wd in strokes:
        m = Image.new('L', size, 0); d = ImageDraw.Draw(m); P = [(x + rnd.uniform(-2.2, 2.2), y + rnd.uniform(-2.2, 2.2)) for x, y in pts]
        for k in range(3): d.line([(x + rnd.uniform(-2, 2), y + rnd.uniform(-2, 2)) for x, y in P], fill=210, width=max(2, int(wd * rnd.uniform(0.6, 1))), joint='curve')
        g = noise(w, h, 90, 0.8).point(lambda v: 255 if v > 118 else 70); m = ImageChops.multiply(m, g); im.paste(Image.new('RGB', size, col), (0, 0), m)
    return im
def circ(x, y, r, n=22, a0=0, a1=6.5, sy=1): return [(x + math.cos(a0 + (a1 - a0) * k / n) * r, y + math.sin(a0 + (a1 - a0) * k / n) * r * sy) for k in range(n + 1)]
def scrib(x0, y0, x1, y1, s=11): return [(x0 if (k % 2) else x1, y0 + k * s) for k in range(int((y1 - y0) / s))]
def man(x, y, s, col, hair): return [(circ(x, y, 20 * s), hair, 7), ([(x, y + 20 * s), (x, y + 78 * s)], col, 15), ([(x - 34 * s, y + 38 * s), (x, y + 32 * s), (x + 34 * s, y + 38 * s)], col, 8), ([(x, y + 78 * s), (x - 18 * s, y + 124 * s)], (40, 50, 110), 8), ([(x, y + 78 * s), (x + 18 * s, y + 124 * s)], (40, 50, 110), 8), ([(x - 7 * s, y - 3 * s), (x - 6 * s, y)], (20, 20, 20), 5), ([(x + 7 * s, y - 3 * s), (x + 6 * s, y)], (20, 20, 20), 5), (circ(x, y + 5 * s, 8 * s, 8, 0.3, 2.8), (190, 40, 40), 4)]
ST = [(scrib(20, 560, 1004, 750, 13), (168, 168, 172), 12), ([(16, 556), (300, 540), (640, 566), (1008, 545)], (90, 90, 96), 8), (circ(150, 130, 76), (240, 180, 20), 12), (scrib(100, 80, 200, 180, 12), (250, 205, 40), 12)] + [([(150 + math.cos(a) * 92, 130 + math.sin(a) * 92), (150 + math.cos(a) * 128, 130 + math.sin(a) * 128)], (245, 170, 20), 9) for a in [k * 0.785 for k in range(8)]]
ST += [([(700, 440), (700, 210), (745, 120), (790, 210), (790, 440), (700, 440)], (200, 40, 40), 10), (scrib(712, 230, 780, 430, 12), (232, 232, 235), 10), (circ(745, 260, 24), (40, 90, 190), 8), ([(700, 380), (655, 450), (700, 440)], (200, 40, 40), 10), ([(790, 380), (835, 450), (790, 440)], (200, 40, 40), 10), (scrib(718, 452, 772, 540, 10), (245, 140, 20), 13), (circ(470, 200, 70), (50, 110, 200), 10), (scrib(420, 160, 520, 240, 11), (70, 140, 220), 11), ([(430, 190), (470, 175), (500, 205)], (60, 160, 70), 14)]
ST += [(circ(880, 600, 90, 18, 3.14, 6.28), (120, 120, 130), 10), ([(790, 600), (970, 600)], (120, 120, 130), 9)] + man(240, 520, 1.15, (40, 120, 200), (50, 36, 26)) + man(380, 535, 1.05, (220, 80, 130), (70, 40, 26)) + man(500, 585, 0.72, (240, 170, 30), (50, 36, 26))
p = crayon((1024, 768), ST, paper(1024, 768, (243, 240, 230))); d = ImageDraw.Draw(p); text(d, (512, 60), 'パパ はやく かえってきてね', HAND(54), (60, 90, 190)); p = folds(p, (512,), (384,)); tape(p, 60, 30, 38, 130, 44); tape(p, 964, 30, -40, 130, 44); cells[4] = p
# 5 evacuation map: the real plan of the base
def plan():
    w, h = 1024, 768; im = Image.new('RGB', (w, h), (244, 245, 243)); d = ImageDraw.Draw(im); s = 4.45; ox, oy = 500, 424; X = lambda x: ox + x * s; Y = lambda z: oy + z * s; wall = (52, 58, 66)
    d.rectangle((0, 0, w, 70), fill=(28, 112, 72)); text(d, (30, 36), '避難経路図', G6(40), (255, 255, 255), 'lm'); text(d, (990, 38), 'EVACUATION PLAN', EN(26), (214, 236, 224), 'rm')
    R = [(-66, -2, -17, 2, '中央通路'), (-30, -16, -22, -2, '乗員 A'), (-42, -16, -34, -2, '乗員 B'), (-54, -16, -46, -2, '運動室'), (-34, 2, -20, 15, '食堂'), (-48, 2, -37, 13, '医務室'), (-62, 2, -51, 13, '整備室'), (-29, 15, -25, 44, ''), (-29, 40, -20, 44, ''), (-2, -34, 2, -17, ''), (-2, 17, 2, 30, ''), (17, -2, 24, 2, ''), (24, -2, 58, 2, '研究棟'), (24, -17, 41, -2, '水耕農場'), (41, -17, 58, -2, '分析室'), (24, 2, 41, 17, '電子工作'), (41, 2, 58, 17, '第2分析'), (-16, -58, 16, -34, '管制棟'), (-20, 30, 20, 38, '動力制御'), (-20, 38, 20, 66, '原子炉ホール'), (43, -29, 47, -17, ''), (24, -67, 62, -34, '格納庫'), (-2, -63, 2, -58, ''), (-72, -2, -66, 2, ''), (58, -2, 63, 2, ''), (-2, 66, 2, 71, '')]
    for a, b, c, e, t in R: d.rectangle((X(a), Y(b), X(c), Y(e)), fill=(226, 231, 233), outline=wall, width=3)
    d.ellipse((X(-17), Y(-17), X(17), Y(17)), fill=(206, 226, 208), outline=wall, width=4); text(d, (X(0), Y(3)), '中央ドーム', G6(18), (40, 70, 50))
    for a, b, c, e, t in R:
        if t: text(d, (X((a + c) / 2), Y((b + e) / 2)), t, G3(15 if c - a > 9 else 12), (50, 56, 62))
    g = (20, 150, 84)
    def way(P):
        d.line([(X(x), Y(z)) for x, z in P], fill=g, width=9, joint='curve'); (x0, z0), (x1, z1) = P[-2], P[-1]; a = math.atan2(z1 - z0, x1 - x0); q = [(X(x1) + math.cos(a + t) * r, Y(z1) + math.sin(a + t) * r) for t, r in ((0, 20), (2.4, 17), (-2.4, 17))]; d.polygon(q, fill=g)
    way([(-62, 0), (-20, 0), (-8, -4), (0, -16), (0, -56), (0, -66)]); way([(54, 0), (20, 0), (6, -5), (1.2, -15), (1.2, -22)]); way([(0, 34), (0, 20), (0, 8)])
    for x, z, t in ((0, -70, '集合場所 — 第1着陸場'), ): d.rectangle((X(x) - 330, Y(z) - 4, X(x) - 36, Y(z) + 30), fill=g); text(d, (X(x) - 183, Y(z) + 13), t, G6(22), (255, 255, 255))
    d.ellipse((X(-32) - 13, Y(0) - 13, X(-32) + 13, Y(0) + 13), fill=(210, 40, 34), outline=(255, 255, 255), width=3); text(d, (X(-32), Y(-3.8) - 78), '現在地', G6(22), (200, 36, 30)); d.line((X(-32), Y(0) - 14, X(-32), Y(-3.8) - 62), fill=(200, 36, 30), width=3)
    text(d, (30, 560), '警報が鳴ったら\n1  酸素マスク\n2  隔壁を閉める\n3  緑の矢印に従う\n4  点呼', G6(26), (50, 56, 62), 'lm', gap=40); d.rectangle((3, 3, w - 4, h - 4), outline=(28, 112, 72), width=6); return im
cells[5] = plan()
# 6 safety poster
p = Image.new('RGB', (W3, H3), (222, 172, 34)); d = ImageDraw.Draw(p); d.rectangle((36, 36, W3 - 36, H3 - 36), outline=(24, 24, 26), width=10); text(d, (W3 / 2, 150), '閉めたら\n二度 確認', G6(118), (24, 24, 26), gap=150)
d.ellipse((184, 430, 584, 830), outline=(24, 24, 26), width=34); d.ellipse((262, 508, 506, 752), outline=(24, 24, 26), width=16)
for k in range(8): a = k * math.pi / 4; d.line((384 + math.cos(a) * 120, 630 + math.sin(a) * 120, 384 + math.cos(a) * 190, 630 + math.sin(a) * 190), fill=(24, 24, 26), width=22)
d.rounded_rectangle((350, 560, 418, 700), 24, fill=(24, 24, 26)); text(d, (W3 / 2, 900), '真空は待ってくれない', G6(52), (24, 24, 26)); text(d, (W3 / 2, 956), '保安部 — 閉鎖 ・ 施錠 ・ 復唱', G3(28), (60, 50, 20)); cells[6] = ImageChops.multiply(p, paper(W3, H3, (250, 248, 240)))
# 7 duty roster, written by hand
p = paper(W3, H3, (240, 238, 228)); d = ImageDraw.Draw(p); text(d, (W3 / 2, 64), '食堂 当番表  11月 第2週', G6(44), (36, 40, 46)); names = ['佐伯', '真壁', 'リウ', '藤崎', 'ノヴァク', '柚木', 'ハンセン', '神代', 'マリク', '榊', '三雲', 'ペレス']; col = [(30, 50, 130), (30, 30, 34), (150, 34, 30)]
for i in range(8): d.line((50, 130 + i * 106, W3 - 50, 130 + i * 106), fill=(120, 124, 130), width=3)
for x in (50, 170, 350, 540, W3 - 50): d.line((x, 130, x, 130 + 7 * 106), fill=(120, 124, 130), width=3)
for k, t in enumerate(('朝', '昼', '夜')): text(d, (260 + k * 190, 108), t, G3(30), (70, 74, 80))
for i, day in enumerate('月火水木金土日'):
    text(d, (110, 183 + i * 106), day, G6(42), (150, 34, 30) if i == 6 else (50, 54, 60))
    for k in range(3): text(d, (260 + k * 188 + rnd.uniform(-8, 8), 183 + i * 106 + rnd.uniform(-8, 8)), names[(i * 5 + k * 3) % 12], HAND(44), col[(i + k) % 3 if i == 3 else 0])
text(d, (W3 / 2, 935), 'コーヒーの粉は一人 一日 8g まで！！', HAND(42), (170, 40, 34)); text(d, (W3 / 2, 985), 'カップは自分で洗うこと', HAND(34), (30, 50, 130)); p = folds(p, (), (512,)); tape(p, W3 / 2, 14, 2, 170, 48); cells[7] = p
# 8 calendar, crossed out up to the day it happened
p = Image.new('RGB', (W3, H3), (246, 245, 240)); p.paste(cover(pano('champagne_castle_1', 0.30, 4, 70, 1024, 768), W3, 470), (0, 0)); d = ImageDraw.Draw(p); text(d, (40, 520), '11', EN(84), (40, 44, 50), 'lm'); text(d, (150, 530), '2076 NOVEMBER  霜月', G3(30), (90, 94, 100), 'lm')
for k, c in enumerate('日月火水木金土'): text(d, (84 + k * 100, 594), c, G6(28), (190, 40, 34) if k == 0 else (40, 90, 160) if k == 6 else (70, 74, 80))
for n in range(1, 31):
    k = n - 1; x, y = 84 + (k % 7) * 100, 650 + (k // 7) * 82; text(d, (x, y), str(n), EN(38), (190, 40, 34) if k % 7 == 0 else (54, 58, 64))
    if n < 8: d.line([(x - 30, y - 22), (x + 2 + rnd.uniform(-4, 4), y + rnd.uniform(-4, 4)), (x + 30, y + 22)], fill=(180, 36, 30), width=6); d.line([(x + 30, y - 22), (x - 30, y + 22)], fill=(180, 36, 30), width=6)
    if n == 21: d.ellipse((x - 38, y - 34, x + 38, y + 34), outline=(180, 36, 30), width=6); text(d, (x + 4, y + 48), '帰還！', HAND(28), (180, 36, 30))
cells[8] = ImageChops.multiply(p, paper(W3, H3, (252, 251, 246), 6))
# 9 crew emblem (round patch on dark cloth)
p = Image.new('RGB', (N * 2, N * 2), (40, 48, 58)); d = ImageDraw.Draw(p); C2 = N; d.ellipse((40, 40, 984, 984), fill=(200, 150, 50)); d.ellipse((62, 62, 962, 962), fill=(24, 34, 52)); d.ellipse((200, 200, 824, 824), fill=(200, 150, 50)); d.ellipse((214, 214, 810, 810), fill=(12, 18, 32))
for k in range(60): a, r = rnd.uniform(0, 6.28), 290 * math.sqrt(rnd.random()); x, y = C2 + math.cos(a) * r, C2 + math.sin(a) * r; q = rnd.uniform(1, 4); d.ellipse((x - q, y - q, x + q, y + q), fill=(230, 230, 220))
m = Image.new('L', p.size, 0); ImageDraw.Draw(m).ellipse((214, 214, 810, 810), fill=255); q = Image.new('RGB', p.size, (12, 18, 32)); dq = ImageDraw.Draw(q); dq.ellipse((120, 560, 904, 1344), fill=(150, 148, 142))
for k in range(22): x, y, r = rnd.uniform(230, 800), rnd.uniform(590, 800), rnd.uniform(8, 34); dq.ellipse((x - r, y - r * 0.5, x + r, y + r * 0.5), fill=(120, 118, 113)); dq.ellipse((x - r, y - r * 0.5 + 4, x + r, y + r * 0.5 + 4), outline=(182, 180, 172), width=3)
dq.ellipse((560, 270, 700, 410), fill=(52, 110, 190)); dq.ellipse((590, 290, 660, 350), fill=(210, 224, 232)); dq.polygon([(330, 600), (512, 420), (694, 600)], outline=(220, 222, 224), fill=(66, 76, 92)); dq.pieslice((392, 480, 632, 720), 180, 360, fill=(190, 206, 214), outline=(240, 240, 240), width=5); base = Image.new('RGB', p.size); p.paste(q, (0, 0), ImageChops.multiply(m, m)); d = ImageDraw.Draw(p)
def ring(t, r, f, a0, step, col, flip=False):
    for i, ch in enumerate(t):
        a = a0 + (i - (len(t) - 1) / 2) * step; g = Image.new('L', (110, 110), 0); ImageDraw.Draw(g).text((55, 55), ch, font=f, fill=255, anchor='mm'); g = g.rotate((-math.degrees(a) - 90) + (180 if flip else 0), resample=Image.BICUBIC); p.paste(Image.new('RGB', (110, 110), col), (int(C2 + math.cos(a) * r - 55), int(C2 + math.sin(a) * r - 55)), g)
ring('灰ノ海月面基地', 384, G6(72), -math.pi / 2, 0.29, (232, 214, 160)); ring('MARE CINERIS', 384, EN(54), math.pi / 2, -0.145, (200, 206, 214), True); st = noise(N * 2, N * 2, 60, 0).point(lambda v: min(255, int(v * 0.3 + 190))); p = ImageChops.multiply(p, Image.merge('RGB', [st] * 3)); cells[9] = p
# 10 exercise chart
p = paper(W3, H3, (232, 238, 240), 6); d = ImageDraw.Draw(p); d.rectangle((0, 0, W3, 120), fill=(39, 80, 126)); text(d, (W3 / 2, 62), '骨を守る 1日 2時間', G6(58), (244, 246, 246))
def fig(x, y, s, L, c=(44, 50, 58)):
    d.ellipse((x + L['h'][0] * s - 15 * s, y + L['h'][1] * s - 15 * s, x + L['h'][0] * s + 15 * s, y + L['h'][1] * s + 15 * s), fill=c)
    for P in L['l']: d.line([(x + a * s, y + b * s) for a, b in P], fill=c, width=int(12 * s), joint='curve')
F1 = {'h': (10, -78), 'l': [[(8, -58), (0, 0)], [(0, 0), (26, 30), (18, 66)], [(0, 0), (-22, 30), (-46, 46)], [(6, -50), (28, -26), (44, -40)], [(6, -50), (-18, -30), (-26, -8)]]}; F2_ = {'h': (0, -70), 'l': [[(0, -52), (0, 4)], [(0, 4), (-26, 26), (-18, 62)], [(0, 4), (26, 26), (18, 62)], [(0, -46), (-34, -60), (-34, -92)], [(0, -46), (34, -60), (34, -92)], [(-72, -94), (72, -94)]]}; F3 = {'h': (-26, -62), 'l': [[(-20, -44), (8, -2)], [(8, -2), (34, 16), (26, 48)], [(8, -2), (12, 30), (-4, 50)], [(-20, -44), (14, -40), (34, -38)]]}
for i, (F, t, u) in enumerate(((F1, '走る — 引き綱 60%', '40 分'), (F2_, '持ち上げる', '50 分'), (F3, 'こぐ', '30 分'))):
    y = 270 + i * 236; d.rounded_rectangle((40, y - 124, W3 - 40, y + 96), 18, outline=(120, 140, 156), width=4); fig(170, y, 1.12, F); text(d, (310, y - 40), t, G6(40), (36, 44, 54), 'lm'); text(d, (310, y + 26), u, G6(60), (39, 80, 126), 'lm')
d.rectangle((60, 880, W3 - 60, 960), fill=(216, 222, 224)); d.rectangle((60, 880, 60 + int((W3 - 120) * 0.38), 960), fill=(200, 96, 28)); text(d, (W3 / 2, 921), '骨密度 −1.5% / 月 を ゼロへ', G6(34), (30, 34, 40)); cells[10] = p
# 11 rock specimen chart
p = paper(1024, 768, (238, 234, 222), 8); d = ImageDraw.Draw(p); text(d, (40, 50), '月の岩石 標本対照表', G6(40), (44, 42, 38), 'lm'); text(d, (984, 52), 'LUNAR SAMPLES 01–12', EN(22), (120, 114, 104), 'rm'); kinds = [('玄武岩', (74, 72, 70)), ('斜長岩', (208, 206, 200)), ('角礫岩', (142, 136, 126)), ('チタン鉄鉱', (48, 50, 56)), ('橙色ガラス', (170, 92, 40)), ('緑色ガラス', (92, 120, 84)), ('カンラン石', (128, 140, 84)), ('輝石', (92, 82, 72)), ('衝撃溶融岩', (60, 58, 60)), ('氷混じり土', (134, 146, 154)), ('KREEP', (156, 138, 116)), ('隕鉄', (112, 112, 116))]
for i, (t, c) in enumerate(kinds):
    x, y = 135 + (i % 4) * 250, 190 + (i // 4) * 210; P = [(x + math.cos(k / 9 * 6.283) * rnd.uniform(58, 84), y - 14 + math.sin(k / 9 * 6.283) * rnd.uniform(44, 62)) for k in range(9)]; m = Image.new('L', p.size, 0); ImageDraw.Draw(m).polygon(P, fill=255); m = m.filter(ImageFilter.GaussianBlur(1)); tx = noise(1024, 768, 70, 1.2); g = Image.linear_gradient('L').resize((1024, 768)); r = Image.new('RGB', p.size, c); r = ImageChops.multiply(r, Image.merge('RGB', [tx.point(lambda v: min(255, int(v * 0.9 + 110)))] * 3)); sh = Image.new('L', p.size, 0); ImageDraw.Draw(sh).polygon([(a + 7, b + 9) for a, b in P], fill=120); p.paste(Image.new('RGB', p.size, (90, 84, 74)), (0, 0), sh.filter(ImageFilter.GaussianBlur(7))); p.paste(r, (0, 0), m); hl = Image.new('L', p.size, 0); ImageDraw.Draw(hl).polygon([(x + (a - x) * 0.66 - 9, y + (b - y) * 0.6 - 16) for a, b in P], fill=60); p.paste(Image.new('RGB', p.size, (255, 252, 244)), (0, 0), ImageChops.multiply(hl.filter(ImageFilter.GaussianBlur(8)), m)); d = ImageDraw.Draw(p); text(d, (x, y + 78), '%02d %s' % (i + 1, t), G3(24), (60, 56, 50))
cells[11] = p
# 12 / 13 photographs from home
cells[12] = printed(pano('autumn_forest_01', 0.17, 2, 74, 1024, 768), 1024, 768, 26); cells[13] = printed(pano('lake_pier', 0.60, 6, 66, 1024, 768), 1024, 768, 26)
# 14 a printed letter
p = paper(W3, H3, (244, 243, 238), 7); d = ImageDraw.Draw(p); text(d, (60, 70), '受信 2076-11-07 21:14   地球 → 灰ノ海', G3(26), (110, 112, 116), 'lm'); d.line((60, 100, W3 - 60, 100), fill=(150, 152, 156), width=2)
L = ['元気ですか。こちらは庭の柿が', '今年はよく生りました。', '', '夜、月が出るたびに、あの子が', '「あそこにいるの？」と聞きます。', 'うん、あの暗いところの真ん中、', 'と答えています。', '', '次の便で帰れるのなら、', '駅まで迎えに行きます。', '寒いから、上着を忘れないで。']
for i, t in enumerate(L): d.text((66, 150 + i * 62), t, font=HAND(38), fill=(40, 44, 58))
text(d, (W3 - 70, 880), '11月7日  母', HAND(38), (40, 44, 58), 'rm'); p = folds(p, (), (341, 683)); cells[14] = p
# 15 crop chart
p = paper(1024, 768, (232, 238, 226), 6); d = ImageDraw.Draw(p); d.rectangle((0, 0, 1024, 90), fill=(47, 104, 62)); text(d, (36, 47), '栽培こよみ — 種まきから収穫まで', G6(40), (240, 246, 238), 'lm')
for i, (t, n, c) in enumerate((('レタス', 28, (92, 158, 60)), ('ジャガイモ', 90, (150, 120, 60)), ('大豆', 85, (110, 140, 54)), ('トマト', 75, (196, 60, 40)), ('小麦', 80, (206, 164, 60)))):
    y = 170 + i * 118; text(d, (40, y), t, G6(32), (40, 52, 40), 'lm'); d.rectangle((240, y - 26, 240 + int(n * 6.6), y + 26), fill=tuple(int(v * 0.45 + 140) for v in c)); d.rectangle((240 + int(n * 5.4), y - 26, 240 + int(n * 6.6), y + 26), fill=c); text(d, (252 + int(n * 6.6), y), '%d 日' % n, G6(28), (50, 62, 50), 'lm')
    for k in range(4): x = 290 + k * n * 1.35; hgt = 6 + k * 6; d.line((x, y + 20, x, y + 20 - hgt), fill=(40, 90, 40), width=4); [d.ellipse((x + s * (4 + k * 3) - 6 - k, y + 14 - hgt - 5, x + s * (4 + k * 3) + 6 + k, y + 14 - hgt + 5), fill=(70, 140, 60)) for s in (-1, 1)]
cells[15] = p

A = Image.new('RGB', (N * 4, N * 4))
for i, im in cells.items(): A.paste(im.convert('RGB').resize((N, N), Image.LANCZOS), ((i % 4) * N, (i // 4) * N))
A.save(OUT, 'WEBP', quality=84, method=6); print(OUT, os.path.getsize(OUT) // 1024, 'KB'); A.resize((1600, 1600), Image.LANCZOS).save(os.path.join(SRC, 'atlas.jpg'), quality=86)
