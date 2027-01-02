#!/usr/bin/env python3
"""Emblems, patches and labels of the gear (all drawn here, no outside artwork): transparent PNGs in $GZ_GEAR_WORK/decals.
Run with any Python that has Pillow:  python3 tools/blender/gear_decals.py [name…]"""
import os, sys, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = os.path.join(os.environ.get('GZ_GEAR_WORK') or os.path.expanduser('~/.cache/greyzone-gear'), 'decals'); os.makedirs(OUT, exist_ok=True)
F = '/System/Library/Fonts/'; K = 3
FONT = {'jp': F + 'ヒラギノ角ゴシック W8.ttc', 'jp6': F + 'ヒラギノ角ゴシック W6.ttc', 'min': F + 'ヒラギノ明朝 ProN.ttc', 'din': F + 'Supplemental/DIN Condensed Bold.ttf', 'dina': F + 'Supplemental/DIN Alternate Bold.ttf'}
font = lambda k, s: ImageFont.truetype(FONT[k], int(s * K))
REG = {}
def reg(w, h):
    def d(fn): REG[fn.__name__] = (fn, w, h); return fn
    return d
P = lambda pts, cx=0, cy=0, s=1.0, m=1: [((cx + m * x * s) * K, (cy + y * s) * K) for x, y in pts]
def bez(p0, c0, c1, p1, n=16):
    return [tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, c0, c1, p1)) for t in (i / n for i in range(n + 1))]
def txt(d, xy, s, f, fill, anchor='mm'): d.text((xy[0] * K, xy[1] * K), s, font=f, fill=fill, anchor=anchor)

# ---- hound: the 猟犬 packs
# head and neck of a running hound, looking right: long jaw, ear laid back, the throat drawn out into two locks
RUN = [(41, 184), (45, 167), (52, 150), (83, 118), (126, 79), (192, 44), (205, 33), (200, 47), (219, 55), (232, 66), (239, 79), (266, 94), (291, 108), (278, 126), (261, 145), (243, 136), (223, 127), (200, 127), (188, 121), (180, 112), (176, 120), (138, 139), (99, 162), (76, 180), (60, 184)]
THROAT = [(179, 127), (188, 128), (181, 144), (167, 163), (164, 184), (146, 176), (135, 162), (157, 145)]
@reg(330, 236)
def patch_run(im, d):
    d.rounded_rectangle([3 * K, 3 * K, 327 * K, 233 * K], 7 * K, fill=(58, 42, 34, 255)); c = (176, 140, 92, 255)
    for i in range(22): x = 18 + i * 13.6; [d.line([(x * K, y * K), ((x + 7.5) * K, y * K)], fill=(150, 118, 78, 255), width=3 * K) for y in (14, 222)]
    for i in range(15): y = 20 + i * 13.6; [d.line([(x * K, y * K), (x * K, (y + 7.5) * K)], fill=(150, 118, 78, 255), width=3 * K) for x in (14, 316)]
    d.polygon(P(RUN), fill=c); d.polygon(P(THROAT), fill=c); d.ellipse([212 * K, 71 * K, 223 * K, 81 * K], fill=(44, 32, 26, 255))
@reg(420, 90)
def tape_gz(im, d):
    d.rounded_rectangle([3 * K, 3 * K, 417 * K, 87 * K], 8 * K, fill=(40, 39, 31, 255)); txt(d, (210, 48), 'GREYZONE  PMC', font('din', 62), (172, 156, 116, 255))
@reg(300, 190)
def label_spec(im, d):
    d.rounded_rectangle([2 * K, 2 * K, 298 * K, 188 * K], 6 * K, fill=(24, 25, 24, 255)); c = (190, 188, 176, 255)
    txt(d, (16, 34), '灰域装備', font('jp', 30), c, 'lm'); txt(d, (16, 76), 'TYPE 20L  ASSAULT', font('din', 30), c, 'lm'); txt(d, (16, 112), 'NYLON 1000D / PU', font('din', 26), c, 'lm')
    R = random.Random(4); x = 16
    while x < 280: w = R.choice((2, 2, 3, 5)); d.rectangle([x * K, 136 * K, (x + w) * K, 174 * K], fill=c); x += w + R.choice((2, 3, 4))

# ---- 紅蓮: a lotus whose petals are flames (armour, helmet, rig)
def petal(w, h, lean=0.0):
    tip = (lean * h, -h); return bez((0, 0), (-w * 1.15, -h * 0.28), (-w * 0.75 + lean * h * 0.4, -h * 0.62), tip) + bez(tip, (w * 0.35 + lean * h * 0.5, -h * 0.66), (w * 1.2, -h * 0.34), (0, 0))
def lotus(d, cx, cy, s, c, gap=(0, 0, 0, 0)):
    for ang, w, h, ln in ((74, 30, 128, -0.10), (-74, 30, 128, 0.10), (46, 34, 158, -0.06), (-46, 34, 158, 0.06), (22, 36, 178, -0.03), (-22, 36, 178, 0.03), (0, 40, 196, 0.0)):
        a = math.radians(ang); rot = lambda p: (p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a))
        d.polygon(P([rot(p) for p in petal(w * 1.24, h * 1.07, ln)], cx, cy, s), fill=gap); d.polygon(P([rot(p) for p in petal(w, h, ln)], cx, cy, s), fill=c); d.polygon(P([rot((p[0] * 0.9, p[1] - h * 0.16)) for p in petal(w * 0.34, h * 0.56, ln)], cx, cy, s), fill=gap)
    for m in (1, -1): d.polygon(P(bez((8, 14), (60, 20), (110, 10), (150, -22)) + bez((150, -22), (126, 34), (60, 44), (8, 36)), cx, cy, s, m), fill=c)
    d.polygon(P([(0, 8), (12, 26), (0, 62), (-12, 26)], cx, cy, s), fill=c)
@reg(420, 360)
def crest_guren(im, d): lotus(d, 210, 262, 1.18, (236, 226, 204, 255))
@reg(420, 360)
def crest_guren_gold(im, d): lotus(d, 210, 262, 1.18, (214, 158, 70, 255))
@reg(300, 300)
def patch_guren(im, d):
    d.ellipse([6 * K, 6 * K, 294 * K, 294 * K], fill=(22, 20, 20, 255)); d.ellipse([16 * K, 16 * K, 284 * K, 284 * K], outline=(150, 108, 48, 255), width=5 * K); lotus(d, 150, 172, 0.62, (150, 26, 22, 255), (22, 20, 20, 255)); txt(d, (150, 236), '紅蓮', font('min', 40), (186, 140, 66, 255))
@reg(340, 90)
def tape_guren(im, d):
    d.rounded_rectangle([3 * K, 3 * K, 337 * K, 87 * K], 8 * K, fill=(24, 21, 21, 255)); txt(d, (170, 47), '紅蓮 零式', font('min', 50), (186, 140, 66, 255))
@reg(420, 110)
def stencil_guren(im, d): txt(d, (210, 36), 'GUREN TYPE-0', font('din', 58), (200, 170, 110, 255)); txt(d, (210, 86), 'COMPOSITE ARMOUR  CLASS 6', font('din', 32), (200, 170, 110, 255))
@reg(420, 110)
def stencil_guren5(im, d): txt(d, (210, 36), 'GUREN TYPE-0', font('din', 58), (200, 170, 110, 255)); txt(d, (210, 86), 'PLATE CARRIER RIG  CLASS 5', font('din', 32), (200, 170, 110, 255))

# ---- second group: helmets and armour
WING = lambda d, cx, cy, s, c, m=1: [d.polygon(P([(6, -18 + 13 * i), (150 - 24 * i, -92 + 30 * i), (128 - 22 * i, -60 + 27 * i), (14, 2 + 11 * i)], cx, cy, s, m), fill=c) for i in range(5)]
def falcon(d, cx, cy, s, c, e):
    """A falcon from the front, diving: wings drawn up, head turned, tail a wedge."""
    for m in (1, -1): WING(d, cx, cy, s, c, m)
    d.polygon(P([(-15, -34), (-4, -50), (12, -48), (26, -36), (16, -32), (15, -14), (13, 44), (22, 92), (0, 74), (-22, 92), (-13, 44), (-15, -14)], cx, cy, s), fill=c); d.ellipse([(cx + 2 * s) * K, (cy - 43 * s) * K, (cx + 8 * s) * K, (cy - 37 * s) * K], fill=e)
@reg(330, 236)
def patch_hayabusa(im, d):
    d.rounded_rectangle([3 * K, 3 * K, 327 * K, 233 * K], 12 * K, fill=(44, 40, 33, 255)); d.rounded_rectangle([13 * K, 13 * K, 317 * K, 223 * K], 7 * K, outline=(150, 124, 82, 255), width=4 * K); falcon(d, 165, 116, 0.92, (190, 164, 116, 255), (44, 40, 33, 255))
@reg(330, 120)
def label_nv2(im, d):
    d.rounded_rectangle([2 * K, 2 * K, 328 * K, 118 * K], 6 * K, fill=(22, 23, 22, 255)); c = (176, 182, 160, 255); txt(d, (16, 38), 'NV-2', font('din', 54), c, 'lm'); txt(d, (128, 28), '微光暗視装置', font('jp', 26), c, 'lm'); txt(d, (128, 60), 'GEN 3  40 DEG  LOT 20-117', font('din', 24), c, 'lm'); txt(d, (16, 94), 'GREYZONE OPTICS  BATTERY CR123 x1', font('din', 22), c, 'lm')
@reg(330, 134)
def stencil_heavy(im, d): c = (196, 196, 184, 255); txt(d, (165, 40), 'H-4 HEAVY', font('din', 66), c); txt(d, (165, 100), '重装  面部防護  CLASS 4', font('jp6', 25), c)
@reg(300, 124)
def stencil_maska(im, d): c = (200, 190, 164, 255); txt(d, (150, 44), '鉄面', font('min', 72), c); txt(d, (150, 102), 'TYPE 5  No. 0417', font('din', 34), c)
@reg(360, 120)
def plate_maska(im, d): txt(d, (180, 62), '鉄  面', font('min', 92), (46, 28, 14, 255))
@reg(420, 120)
def tape_plate(im, d): d.rounded_rectangle([3 * K, 3 * K, 417 * K, 117 * K], 8 * K, fill=(34, 38, 26, 255)); txt(d, (210, 64), 'GREYZONE  灰域', font('jp', 44), (160, 158, 118, 255))
@reg(300, 300)
def patch_mane(im, d):
    d.polygon(P([(-140, -130), (140, -130), (140, 40), (0, 146), (-140, 40)], 150, 148), fill=(36, 29, 22, 255)); d.polygon(P([(-126, -117), (126, -117), (126, 33), (0, 128), (-126, 33)], 150, 148), outline=(150, 112, 66, 255), width=5 * K); c = (186, 146, 90, 255)
    for i in range(6): a = -62 + 25 * i; x, y = math.sin(math.radians(a)), -math.cos(math.radians(a)); d.polygon(P([(x * 34 - y * 15, y * 34 + x * 15 + 20), (x * 118, y * 118 + 20), (x * 34 + y * 15, y * 34 - x * 15 + 20)], 150, 148), fill=c)
    d.polygon(P([(-36, 18), (36, 18), (26, 60), (0, 92), (-26, 60)], 150, 148), fill=c); d.polygon(P([(-24, 32), (-8, 38), (-20, 46)], 150, 148), fill=(36, 29, 22, 255)); d.polygon(P([(24, 32), (8, 38), (20, 46)], 150, 148), fill=(36, 29, 22, 255))
@reg(420, 110)
def stencil_mane(im, d): c = (176, 150, 108, 255); txt(d, (210, 38), 'KORYO 鋼鬣', font('jp', 46), c); txt(d, (210, 86), 'ASSAULT ARMOUR  CLASS 4', font('din', 32), c)
@reg(420, 110)
def stencil_elite(im, d): c = (206, 176, 112, 255); txt(d, (210, 38), 'HAYABUSA 隼', font('jp', 44), c); txt(d, (210, 86), 'LIGHT COMPOSITE  CLASS 5', font('din', 32), c)
@reg(420, 130)
def stencil_bastion(im, d): c = (196, 158, 88, 255); txt(d, (210, 48), '鉄 城', font('min', 78), c); txt(d, (210, 108), 'COMMAND ARMOUR  CLASS 6', font('din', 32), c)

# ---- third group: packs and rigs
LYNX = [(-58, 92), (-88, 44), (-96, 4), (-90, -40), (-104, -112), (-58, -66), (-26, -78), (0, -80)]
@reg(330, 236)
def patch_lynx(im, d):
    bg = (34, 40, 46, 255); c = (150, 170, 184, 255); d.rounded_rectangle([3 * K, 3 * K, 327 * K, 233 * K], 9 * K, fill=bg); d.rounded_rectangle([13 * K, 13 * K, 317 * K, 223 * K], 6 * K, outline=(96, 118, 134, 255), width=4 * K); y = 128
    for m in (1, -1):
        d.polygon(P(LYNX + [(0, 92)], 165, y, 0.98, m), fill=c); d.polygon(P([(-98, -100), (-64, -62), (-86, -44)], 165, y, 0.98, m), fill=bg); d.polygon(P([(-62, -16), (-22, -2), (-30, 10), (-56, 4)], 165, y, 0.98, m), fill=bg); d.polygon(P([(-96, 20), (-46, 34), (-44, 41), (-94, 34)], 165, y, 0.98, m), fill=bg); d.polygon(P([(-88, 48), (-44, 48), (-44, 55), (-80, 62)], 165, y, 0.98, m), fill=bg); d.polygon(P([(-10, -76), (-3, -76), (-4, -34), (-8, -30)], 165, y, 0.98, m), fill=bg); d.polygon(P([(-34, -70), (-26, -72), (-20, -40), (-26, -36)], 165, y, 0.98, m), fill=bg)
    d.polygon(P([(-15, 30), (15, 30), (5, 44), (4, 58), (24, 68), (0, 64), (-24, 68), (-4, 58), (-5, 44)], 165, y, 0.98), fill=bg)
@reg(420, 150)
def tape_kai(im, d): d.rounded_rectangle([3 * K, 3 * K, 417 * K, 147 * K], 8 * K, fill=(30, 36, 42, 255)); txt(d, (210, 54), '灰域遠征隊', font('jp', 52), (186, 176, 140, 255)); txt(d, (210, 112), 'EXPEDITION  65 L', font('din', 44), (186, 176, 140, 255))
@reg(300, 300)
def drum_guren(im, d):
    c = (110, 16, 14, 255); d.ellipse([40 * K, 40 * K, 260 * K, 260 * K], outline=c, width=12 * K)
    for k in range(3):
        a0 = math.tau * k / 3; X = lambda a, r: ((150 + r * math.cos(a)) * K, (150 + r * math.sin(a)) * K); cx, cy = X(a0, 44); d.ellipse([cx - 27 * K, cy - 27 * K, cx + 27 * K, cy + 27 * K], fill=c)
        d.polygon([X(a0 + math.radians(4 + 146 * i / 20), 70 + 20 * i / 20) for i in range(21)] + [X(a0 + math.radians(30 + 120 * i / 20), 44 + 46 * i / 20) for i in range(20, -1, -1)], fill=c)
@reg(330, 120)
def tape_hachi(im, d):
    d.rounded_rectangle([3 * K, 3 * K, 327 * K, 117 * K], 7 * K, fill=(36, 34, 22, 255)); c = (206, 160, 58, 255)
    for i, (x, y) in enumerate(((40, 36), (74, 36), (57, 65), (40, 94), (74, 94), (91, 65), (23, 65))): d.polygon([((x + 16 * math.sin(math.tau * k / 6)) * K, (y + 16 * math.cos(math.tau * k / 6)) * K) for k in range(6)], fill=c if i != 2 else None, outline=c)
    txt(d, (212, 62), '蜂巣', font('min', 74), c)
@reg(420, 120)
def tape_mukade(im, d):
    d.rounded_rectangle([3 * K, 3 * K, 417 * K, 117 * K], 7 * K, fill=(40, 28, 18, 255)); c = (190, 120, 62, 255); pts = [(34 + 13 * i, 60 + 20 * math.sin(i * 0.62)) for i in range(15)]
    for i, (x, y) in enumerate(pts): d.ellipse([(x - 8.5) * K, (y - 11) * K, (x + 8.5) * K, (y + 11) * K], fill=c); [d.line([(x * K, y * K), ((x - 7) * K, (y + q * 27) * K)], fill=c, width=3 * K) for q in (1, -1)]
    txt(d, (322, 62), '百足', font('min', 74), c)
@reg(420, 120)
def tape_tac(im, d): d.rounded_rectangle([3 * K, 3 * K, 417 * K, 117 * K], 7 * K, fill=(28, 36, 32, 255)); txt(d, (210, 42), 'GREYZONE', font('din', 56), (150, 168, 152, 255)); txt(d, (210, 90), '灰域  TYPE 16', font('jp', 30), (150, 168, 152, 255))

# ---- fourth group: the packs of the bosses, heavy armour
@reg(600, 560)
def sashi_asa(im, d):
    """Sashiko: hemp-leaf pattern in rows of white running stitches."""
    c = (236, 226, 208, 255); a = 62.0; h = a * math.sqrt(3) / 2
    def run(p, q):
        L = math.dist(p, q); n = max(1, round(L / 8.2))
        for i in range(n): t0, t1 = (i + 0.16) / n, (i + 0.80) / n; d.line([((p[0] + (q[0] - p[0]) * t) * K, (p[1] + (q[1] - p[1]) * t) * K) for t in (t0, t1)], fill=c, width=int(2.3 * K))
    for j in range(-1, 12):
        for i in range(-2, 12):
            x, y = i * a + (j % 2) * a / 2, j * h
            for V in (((x, y), (x + a, y), (x + a / 2, y + h)), ((x + a, y), (x + a * 1.5, y + h), (x + a / 2, y + h))):
                g = (sum(v[0] for v in V) / 3, sum(v[1] for v in V) / 3); [run(v, g) for v in V]; run(V[0], V[1]); run(V[1], V[2])
@reg(300, 300)
def sign_hi(im, d):
    d.polygon(P([(0, -146), (146, 0), (0, 146), (-146, 0)], 150, 150), fill=(232, 224, 204, 255)); d.polygon(P([(0, -128), (128, 0), (0, 128), (-128, 0)], 150, 150), outline=(150, 18, 14, 255), width=6 * K); txt(d, (150, 148), '火', font('min', 128), (150, 18, 14, 255))
@reg(420, 120)
def tape_happa(im, d): d.rounded_rectangle([3 * K, 3 * K, 417 * K, 117 * K], 5 * K, fill=(30, 22, 15, 255)); txt(d, (210, 62), '山鳴 発破', font('min', 70), (214, 176, 96, 255))
@reg(400, 400)
def dial_rashin(im, d):
    c = (232, 224, 204, 255); r_ = (200, 30, 22, 255); X = lambda a, r: ((200 + r * math.sin(a)) * K, (200 - r * math.cos(a)) * K)
    for i in range(72): a = math.tau * i / 72; d.line([X(a, 196), X(a, 176 if i % 6 == 0 else 186)], fill=c, width=(4 if i % 6 == 0 else 2) * K)
    for i in range(12):
        t = Image.new('RGBA', (90 * K, 50 * K)); ImageDraw.Draw(t).text((45 * K, 25 * K), f'{i * 30:03d}', font=font('din', 26), fill=c, anchor='mm'); t = t.rotate(-i * 30, expand=True, resample=Image.BICUBIC); x, y = X(math.tau * i / 12, 157); im.alpha_composite(t, (int(x - t.width / 2), int(y - t.height / 2)))
    for i, k in enumerate('北東南西'): x, y = X(math.tau * i / 4, 122); d.text((x, y), k, font=font('min', 42), fill=r_ if i == 0 else c, anchor='mm')
@reg(400, 400)
def dial_reiji(im, d):
    """The face of the count-down clock: sixty strokes, twelve numbers, red for the last ten seconds."""
    c = (30, 32, 40, 255); r_ = (176, 30, 20, 255); d.ellipse([2 * K, 2 * K, 398 * K, 398 * K], fill=(222, 216, 198, 255)); X = lambda a, r: ((200 + r * math.sin(a)) * K, (200 - r * math.cos(a)) * K); d.arc([22 * K, 22 * K, 378 * K, 378 * K], 210, 270, fill=r_, width=13 * K)
    for i in range(60): a = math.tau * i / 60; d.line([X(a, 192), X(a, 162 if i % 5 == 0 else 178)], fill=r_ if i >= 50 or i == 0 else c, width=(6 if i % 5 == 0 else 3) * K)
    for i in range(12): x, y = X(math.tau * i / 12, 134); d.text((x, y), '0' if i == 0 else str(60 - i * 5), font=font('din', 46 if i % 3 == 0 else 34), fill=r_ if i == 0 else c, anchor='mm')
@reg(420, 110)
def tape_reiji(im, d): txt(d, (210, 40), '発射管制  零時', font('jp', 46), (222, 218, 204, 255)); txt(d, (210, 92), 'COMMAND LINK  T-00:09', font('din', 36), (222, 218, 204, 255))
@reg(400, 260)
def dial_kodama(im, d):
    """The level meter of the listening device: an arc of strokes, the last third in red, the needle a little over the middle."""
    c = (34, 34, 28, 255); r_ = (170, 40, 24, 255); d.rounded_rectangle([2 * K, 2 * K, 398 * K, 258 * K], 16 * K, fill=(220, 212, 184, 255)); X = lambda a, r: ((200 + r * math.sin(a)) * K, (236 - r * math.cos(a)) * K); d.arc([38 * K, 74 * K, 362 * K, 398 * K], 218, 290, fill=c, width=4 * K); d.arc([38 * K, 74 * K, 362 * K, 398 * K], 290, 322, fill=r_, width=12 * K)
    for i in range(21): a = math.radians(-52 + i * 5.2); d.line([X(a, 162), X(a, 190 if i % 5 == 0 else 178)], fill=r_ if i > 13 else c, width=(6 if i % 5 == 0 else 3) * K)
    for i, t in enumerate(('0', '2', '4', '7', '10')): x, y = X(math.radians(-52 + i * 26), 206); d.text((x, y), t, font=font('din', 34), fill=r_ if i > 2 else c, anchor='mm')
    txt(d, (200, 150), '漏水音', font('jp', 30), c); d.line([X(math.radians(12), 22), X(math.radians(12), 184)], fill=r_, width=5 * K); d.ellipse([186 * K, 222 * K, 214 * K, 250 * K], fill=c)
@reg(420, 110)
def tape_kodama(im, d): txt(d, (210, 40), '堤体監視  木霊', font('jp', 46), (214, 206, 176, 255)); txt(d, (210, 92), 'LEAK LISTENER  No. 4', font('din', 36), (214, 206, 176, 255))
@reg(420, 110)
def tape_gento(im, d): txt(d, (210, 40), '霧ヶ崎座  幻灯', font('jp', 46), (226, 204, 150, 255)); txt(d, (210, 92), 'PROJECTION ROOM  REEL 12', font('din', 34), (226, 204, 150, 255))
@reg(420, 110)
def tape_ikari(im, d): txt(d, (210, 40), '灰浦荷役  大錨', font('jp', 46), (222, 210, 180, 255)); txt(d, (210, 92), 'CARGO SLING  S.W.L. 2 t', font('din', 34), (222, 210, 180, 255))
@reg(420, 110)
def tape_nadare(im, d): txt(d, (210, 40), '北方除雪隊  雪崩', font('jp', 44), (226, 222, 210, 255)); txt(d, (210, 92), 'SNOW BLOWER  UNIT 7', font('din', 36), (226, 222, 210, 255))
@reg(420, 120)
def tape_rashin(im, d): txt(d, (210, 40), '磁気遮蔽', font('jp', 50), (232, 224, 204, 255)); txt(d, (210, 94), 'MU-METAL CASE  No. 08', font('din', 36), (232, 224, 204, 255))
@reg(300, 200)
def label_denki(im, d):
    d.rounded_rectangle([2 * K, 2 * K, 298 * K, 198 * K], 6 * K, fill=(222, 212, 186, 255)); c = (34, 28, 22, 255); txt(d, (150, 46), '高圧注意', font('jp', 50), (160, 20, 16, 255)); txt(d, (150, 104), '66 kV', font('din', 62), c); txt(d, (150, 164), '送電班  雷鳥  絶縁背嚢', font('jp6', 22), c)
@reg(300, 300)
def dial_baro(im, d):
    c = (40, 34, 28, 255); X = lambda a, r: ((150 + r * math.sin(a)) * K, (150 - r * math.cos(a)) * K)
    for i in range(49): a = math.radians(-135 + 270 * i / 48); d.line([X(a, 142), X(a, 120 if i % 6 == 0 else 130)], fill=c, width=(4 if i % 6 == 0 else 2) * K)
    for i, k in enumerate(('嵐', '雨', '変', '晴', '乾')): x, y = X(math.radians(-120 + 60 * i), 92); d.text((x, y), k, font=font('min', 40), fill=(170, 20, 16, 255) if i == 0 else c, anchor='mm')
@reg(420, 110)
def tape_nowaki(im, d): txt(d, (210, 36), '気象観測  野分', font('jp', 44), (60, 54, 46, 255)); txt(d, (210, 86), 'WEATHER STATION  PORTABLE', font('din', 34), (60, 54, 46, 255))
@reg(420, 110)
def tape_tobi(im, d): d.rounded_rectangle([3 * K, 3 * K, 417 * K, 107 * K], 7 * K, fill=(26, 24, 24, 255)); txt(d, (210, 58), '鳶 回収班', font('jp', 56), (236, 228, 210, 255))
@reg(420, 110)
def stencil_asura(im, d): c = (224, 176, 84, 255); txt(d, (210, 40), '阿修羅', font('min', 62), c); txt(d, (210, 90), 'POWERED FRAME  CLASS 6', font('din', 32), c)
@reg(420, 130)
def stencil_fudo(im, d): c = (224, 176, 84, 255); txt(d, (210, 48), '不 動', font('min', 78), c); txt(d, (210, 108), 'BLAST SUIT  CLASS 6', font('din', 34), c)
@reg(420, 110)
def stencil_juso(im, d): c = (190, 170, 220, 255); txt(d, (210, 38), '重装甲', font('jp', 50), c); txt(d, (210, 88), 'CERAMIC TILE  CLASS 5', font('din', 34), c)
@reg(420, 110)
def stencil_hayate(im, d): c = (200, 180, 228, 255); txt(d, (210, 38), 'HAYATE 疾風', font('jp', 44), c); txt(d, (210, 86), 'RECON  CLASS 4', font('din', 34), c)

# ---- fifth group: the plain equipment (white, green, blue). Printed cloth and plain lettering only, no metal emblems
@reg(330, 110)
def stencil_bump(im, d): c = (66, 66, 60, 255); txt(d, (165, 38), 'B-1', font('din', 66), c); txt(d, (165, 88), '軽防護帽  作業用', font('jp6', 28), c)
@reg(300, 130)
def label_cap(im, d): d.rounded_rectangle([3 * K, 3 * K, 297 * K, 127 * K], 8 * K, fill=(74, 72, 64, 255)); c = (206, 200, 182, 255); txt(d, (150, 46), '灰域', font('jp', 54), c); txt(d, (150, 100), 'GREYZONE', font('din', 36), c)
@reg(300, 190)
def label_inner(im, d):
    d.rounded_rectangle([2 * K, 2 * K, 298 * K, 188 * K], 5 * K, fill=(226, 222, 208, 255)); c = (52, 50, 46, 255); txt(d, (16, 36), '薄衣', font('min', 44), c, 'lm'); txt(d, (128, 38), '防弾肌着  II', font('jp6', 28), c, 'lm'); [txt(d, (16, 78 + 27 * i), t, font('jp6', 20), c, 'lm') for i, t in enumerate(('表面  綿100%', '芯材  アラミド 18枚', '洗濯  芯材を抜いて手洗い', '寸法  M'))]
@reg(420, 110)
def tape_soft(im, d): d.rounded_rectangle([3 * K, 3 * K, 417 * K, 107 * K], 7 * K, fill=(34, 46, 26, 255)); c = (158, 176, 120, 255); txt(d, (210, 38), 'SOFT ARMOUR', font('din', 50), c); txt(d, (210, 84), '布製防弾衣  二級', font('jp6', 30), c)
def dog(d, cx, cy, s, c, e):
    """A watchdog from the front: square head, pricked ears, heavy jaw."""
    for m in (1, -1):
        d.polygon(P([(0, -58), (-34, -54), (-58, -104), (-84, -44), (-80, 6), (-58, 36), (-44, 74), (-20, 96), (0, 98)], cx, cy, s, m), fill=c); d.polygon(P([(-58, -84), (-70, -44), (-50, -52)], cx, cy, s, m), fill=e); d.polygon(P([(-56, -14), (-20, -2), (-26, 10), (-50, 4)], cx, cy, s, m), fill=e); d.polygon(P([(0, 66), (-26, 58), (-40, 40), (-34, 66), (0, 78)], cx, cy, s, m), fill=e)
    d.polygon(P([(-20, 26), (20, 26), (12, 46), (0, 52), (-12, 46)], cx, cy, s), fill=e)
@reg(300, 340)
def badge_dog(im, d):
    d.polygon(P([(-134, -150), (134, -150), (134, 40), (0, 158), (-134, 40)], 150, 164), fill=(24, 34, 48, 255)); d.polygon(P([(-121, -137), (121, -137), (121, 34), (0, 140), (-121, 34)], 150, 164), outline=(150, 172, 196, 255), width=5 * K); dog(d, 150, 146, 0.86, (176, 194, 214, 255), (24, 34, 48, 255)); txt(d, (150, 254), '警備', font('jp', 30), (176, 194, 214, 255))
@reg(600, 130)
def tape_keibi(im, d): d.rectangle([2 * K, 2 * K, 598 * K, 128 * K], fill=(22, 30, 42, 255)); c = (206, 214, 220, 255); txt(d, (20, 66), '警備', font('jp', 84), c, 'lm'); txt(d, (586, 66), 'SECURITY', font('din', 104), c, 'rm')
@reg(600, 190)
def panel_kido(im, d): c = (222, 226, 228, 255); txt(d, (300, 64), '警  察', font('jp', 112), c); txt(d, (300, 166), 'POLICE', font('din', 44), c)
@reg(300, 110)
def stencil_tate(im, d): c = (196, 208, 224, 255); txt(d, (150, 32), '盾', font('jp', 52), c); txt(d, (150, 92), 'CLASS 3  No. 226', font('din', 32), c)
@reg(330, 150)
def label_ball(im, d): c = (176, 190, 208, 255); txt(d, (165, 48), 'H-2', font('din', 74), c); txt(d, (165, 112), '防弾  CLASS 3', font('jp6', 32), c)
@reg(330, 236)
def patch_tsubame(im, d):
    bg = (92, 92, 84, 255); c = (226, 222, 206, 255); d.rounded_rectangle([3 * K, 3 * K, 327 * K, 233 * K], 10 * K, fill=bg); d.rounded_rectangle([13 * K, 13 * K, 317 * K, 223 * K], 6 * K, outline=c, width=4 * K)
    body = bez((70, 74), (100, 62), (140, 84), (172, 126)) + bez((172, 126), (196, 150), (222, 176), (268, 204)) + bez((268, 204), (226, 190), (206, 180), (190, 170)) + bez((190, 170), (196, 186), (206, 200), (214, 216)) + bez((214, 216), (180, 186), (150, 160), (120, 124)) + bez((120, 124), (98, 104), (84, 90), (58, 84)); d.polygon(P(body), fill=c)
    d.polygon(P(bez((136, 92), (170, 60), (220, 40), (290, 34)) + bez((290, 34), (240, 60), (204, 96), (176, 132))), fill=c); d.polygon(P(bez((112, 112), (92, 140), (80, 170), (62, 204)) + bez((62, 204), (100, 184), (132, 166), (152, 146))), fill=c); d.ellipse([84 * K, 76 * K, 91 * K, 83 * K], fill=bg)
@reg(330, 120)
def tape_masu(im, d):
    d.rounded_rectangle([3 * K, 3 * K, 327 * K, 117 * K], 7 * K, fill=(36, 44, 28, 255)); c = (164, 176, 124, 255)
    for i in range(3): q = 46 - 15 * i; d.rectangle([(62 - q) * K, (60 - q) * K, (62 + q) * K, (60 + q) * K], outline=c, width=5 * K)
    txt(d, (212, 62), '升', font('min', 84), c)
@reg(420, 110)
def tape_chest(im, d): d.rounded_rectangle([3 * K, 3 * K, 417 * K, 107 * K], 7 * K, fill=(38, 46, 28, 255)); c = (164, 172, 122, 255); txt(d, (210, 38), 'GREYZONE', font('din', 52), c); txt(d, (210, 86), '胸掛  四連', font('jp', 30), c)
@reg(300, 300)
def patch_mino(im, d):
    """A bagworm on its thread."""
    bg = (40, 54, 34, 255); c = (170, 184, 128, 255); d.ellipse([6 * K, 6 * K, 294 * K, 294 * K], fill=bg); d.ellipse([17 * K, 17 * K, 283 * K, 283 * K], outline=c, width=5 * K); d.line([(150 * K, 22 * K), (150 * K, 92 * K)], fill=c, width=4 * K); R = random.Random(8)
    for j in range(7):
        y = 92 + 21 * j; w = 42 * math.sin(math.pi * (j + 1.3) / 8.6)
        for i in range(7): x = 150 + w * (i - 3) / 3; a = (i - 3) * 2.4 + R.uniform(-3, 3); d.polygon(P([(x - 7, y), (x + 7, y), (x + 5 + a, y + 31), (x - 4 + a, y + 34)]), fill=c if (i + j) % 2 else (124, 142, 88, 255))
@reg(420, 110)
def tape_mino(im, d): txt(d, (210, 36), '蓑虫  防水袋', font('jp', 44), (186, 196, 150, 255)); txt(d, (210, 88), 'ROLL TOP  30 L', font('din', 40), (186, 196, 150, 255))
@reg(420, 110)
def tape_tac2(im, d): d.rounded_rectangle([3 * K, 3 * K, 417 * K, 107 * K], 7 * K, fill=(38, 46, 28, 255)); c = (164, 172, 122, 255); txt(d, (210, 38), 'GREYZONE', font('din', 52), c); txt(d, (210, 86), '戦術背嚢  20 L', font('jp6', 30), c)
@reg(300, 220)
def patch_suzume(im, d):
    bg = (96, 88, 74, 255); c = (230, 222, 202, 255); k = (60, 52, 42, 255); d.rounded_rectangle([3 * K, 3 * K, 297 * K, 217 * K], 12 * K, fill=bg); d.ellipse([92 * K, 66 * K, 214 * K, 172 * K], fill=c); d.ellipse([66 * K, 38 * K, 146 * K, 114 * K], fill=c); d.pieslice([66 * K, 36 * K, 146 * K, 112 * K], 190, 350, fill=k); d.polygon(P([(70, 74), (46, 84), (72, 90)]), fill=k); d.ellipse([86 * K, 72 * K, 95 * K, 81 * K], fill=k); d.ellipse([104 * K, 82 * K, 120 * K, 98 * K], fill=k)
    d.polygon(P([(196, 104), (262, 74), (270, 92), (206, 142)]), fill=c); d.polygon(P(bez((132, 104), (160, 88), (196, 98), (212, 134)) + bez((212, 134), (184, 146), (150, 142), (132, 104))), fill=k); [d.line([(x * K, 168 * K), ((x - 4) * K, 194 * K)], fill=c, width=4 * K) for x in (140, 162)]
@reg(300, 110)
def tape_sling(im, d): d.rounded_rectangle([3 * K, 3 * K, 297 * K, 107 * K], 7 * K, fill=(214, 206, 186, 255)); c = (72, 64, 52, 255); txt(d, (150, 38), '肩掛鞄', font('jp', 44), c); txt(d, (150, 86), 'CANVAS No. 9', font('din', 34), c)

for n, (fn, w, h) in REG.items():
    if len(sys.argv) > 1 and n not in sys.argv[1:]: continue
    im = Image.new('RGBA', (w * K, h * K), (0, 0, 0, 0)); fn(im, ImageDraw.Draw(im)); im = im.resize((w * 2, h * 2), Image.LANCZOS)
    rgb = im.convert('RGB'); a = im.getchannel('A'); bg = Image.composite(rgb, rgb.filter(ImageFilter.GaussianBlur(5)), a.point(lambda v: 255 if v > 200 else 0)); bg.putalpha(a); bg.save(os.path.join(OUT, n + '.png'))
