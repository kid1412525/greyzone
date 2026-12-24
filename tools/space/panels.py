"""Instrument panels of the 宇宙基地 map: a 4 × 4 atlas (one cell = 0.9 m of panel) with colour, height and ORM.
   python3 -I tools/space/panels.py [preview.jpg]  →  public/textures/space/panel_{c,h,o}.webp
   0 annunciator windows  1 round gauges      2 switches        3 mimic lines
   4 chart recorders      5 push buttons      6 digital racks   7 blank, vents
   8 breaker front        9 relay cases      10 open wiring    11 core map
  12 controllers         13 desk switches    14 turbine row    15 handling, keys
Drawn at 2× and reduced. Cells touch: every cell keeps its outer 10 px plain so mip levels stay clean."""
import sys, os, math, random
sys.path.append('/Users/kid1412525/Library/Python/3.9/lib/python/site-packages')
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
N = 512; Q = N * 2; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/textures/space/')
F = {w: '/System/Library/Fonts/ヒラギノ角ゴシック W%d.ttc' % w for w in (3, 6, 8)}; cache = {}
def font(s, w=6):
    k = (int(s), w)
    if k not in cache: cache[k] = ImageFont.truetype(F[w], int(s))
    return cache[k]
PLATE = (206, 208, 200); DARK = (34, 37, 40); BLACK = (18, 19, 21); IV = (236, 233, 222); RED = (188, 40, 30); GRN = (44, 140, 74); AMB = (226, 150, 30); BLU = (42, 92, 150)

class P:
    def __init__(s, base=PLATE, rough=140, seed=1):
        s.c = Image.new('RGB', (Q, Q), base); s.h = Image.new('L', (Q, Q), 110); s.r = Image.new('L', (Q, Q), rough); s.m = Image.new('L', (Q, Q), 10); s.e = Image.new('L', (Q, Q), 0); s.ed = ImageDraw.Draw(s.e)      # e: what is lit
        s.d = [ImageDraw.Draw(i) for i in (s.c, s.h, s.r, s.m)]; s.R = random.Random(seed); s.base = base
    def box(s, x0, y0, x1, y1, col=None, h=None, r=None, m=None, rad=0):
        for d, v in zip(s.d, (col, h, r, m)):
            if v is not None: d.rounded_rectangle([x0, y0, x1, y1], rad, fill=v) if rad else d.rectangle([x0, y0, x1, y1], fill=v)
    def disc(s, x, y, q, col=None, h=None, r=None, m=None):
        for d, v in zip(s.d, (col, h, r, m)):
            if v is not None: d.ellipse([x - q, y - q, x + q, y + q], fill=v)
    def dome(s, x, y, q, a, b):
        for i in range(8): t = i / 8; e = q * math.cos(t * 1.5); s.d[1].ellipse([x - e, y - e, x + e, y + e], fill=int(a + (b - a) * math.sin(t * 1.57)))
    def line(s, pts, col, w, h=None):
        s.d[0].line(pts, fill=col, width=int(w), joint='curve')
        if h is not None: s.d[1].line(pts, fill=h, width=int(w), joint='curve')
    def text(s, x, y, t, size=20, col=(24, 26, 28), a='mm', w=6, lit=0):
        s.d[0].text((x, y), t, font=font(size, w), fill=col, anchor=a)
        if lit: s.ed.text((x, y), t, font=font(size, w), fill=lit, anchor=a)
    def screw(s, x, y, q=8):
        s.disc(x, y, q + 2, None, 92); s.disc(x, y, q, (150, 152, 150), 122, 90, 200); a = s.R.random() * 3.14; s.d[0].line([x - math.cos(a) * q * .7, y - math.sin(a) * q * .7, x + math.cos(a) * q * .7, y + math.sin(a) * q * .7], fill=(60, 62, 62), width=3)
    def module(s, x0, y0, x1, y1, col=None, h=120, screws=True, r=150):
        s.box(x0 - 3, y0 - 3, x1 + 3, y1 + 3, (74, 77, 76), 84, 200); s.box(x0, y0, x1, y1, col or tuple(int(v * 1.03) if v < 240 else v for v in s.base), h, r, 10, 4)
        if screws:
            for x in (x0 + 16, x1 - 16):
                for y in (y0 + 16, y1 - 16): s.screw(x, y, 6)
    def name(s, x, y, t, w=None, size=20, dark=False, col=None):
        w = w or font(size).getlength(t) + 22; s.box(x - w / 2, y - size * .78, x + w / 2, y + size * .78, col or (BLACK if dark else (240, 239, 232)), 132, 110, 10, 3); s.text(x, y, t, size, (240, 238, 230) if dark or col else (20, 22, 24))
    def lamp(s, x, y, q, col, on=True):
        s.disc(x, y, q + 7, (52, 54, 56), 150, 90, 180); s.disc(x, y, q + 2, (20, 20, 20), 120); c = tuple(min(255, int(v * 1.25 + 20)) for v in col) if on else tuple(int(v * 0.42 + 12) for v in col); s.disc(x, y, q, c, None, 50, 0); s.dome(x, y, q, 150, 188); on and s.ed.ellipse([x - q, y - q, x + q, y + q], fill=235); e = q * .34; s.disc(x - q * .3, y - q * .34, e * .7, tuple(min(255, int(v * .5 + 128)) for v in c))
    def rotary(s, x, y, q, a, plate=True, col=BLACK):
        if plate:
            s.disc(x, y, q * 1.75, (224, 224, 216), 126, 120)
            for k in range(-4, 5): b = k * .32; s.d[0].line([x + math.sin(b) * q * 1.35, y - math.cos(b) * q * 1.35, x + math.sin(b) * q * 1.62, y - math.cos(b) * q * 1.62], fill=(30, 30, 30), width=4 if k % 2 == 0 else 2)
        s.disc(x + 4, y + 7, q, tuple(int(v * .55) for v in s.base) if not plate else (150, 150, 144)); s.disc(x, y, q, col, 196, 120, 0); s.disc(x, y, q * .74, tuple(min(255, v + 18) for v in col), 226, 100); s.d[0].line([x, y, x + math.sin(a) * q * .95, y - math.cos(a) * q * .95], fill=(240, 240, 232), width=6)
    def pistol(s, x, y, a=0.0, lab='', sc=1.0):      # control switch with a grip, two lamps above, name plate below
        w = 44 * sc; s.box(x - w, y - w, x + w, y + w, BLACK, 134, 110, 10, 6); s.d[0].arc([x - w * .8, y - w * .8, x + w * .8, y + w * .8], 200, 340, fill=(230, 230, 222), width=3)
        for k, t in ((-1, '切'), (0, '中'), (1, '入')): s.text(x + k * w * .62, y - w * .68 + abs(k) * w * .26, t, 13 * sc, (232, 230, 220))
        ca, sa = math.cos(a), math.sin(a); L, B = w * .74, w * .20; pts = [(x + sa * L * i - ca * B * j, y - ca * L * i - sa * B * j) for i, j in ((1, .6), (1, -.6), (.2, -1.3), (-.9, -1), (-.9, 1), (.2, 1.3))]; sh = [(p[0] + 7, p[1] + 9) for p in pts]; s.d[0].polygon(sh, fill=(6, 6, 6)); s.d[0].polygon(pts, fill=(44, 46, 48)); s.d[1].polygon(pts, fill=232); s.d[2].polygon(pts, fill=95); s.d[0].line([x + sa * L * .55, y - ca * L * .55, x + sa * L * .95, y - ca * L * .95], fill=(238, 236, 226), width=5)
        if lab: s.name(x, y + w + 24 * sc, lab, None, 17 * sc)
    def gauge(s, x, y, q, lab, unit, v, lo='0', hi='10', red=.8, face=IV):
        s.disc(x + 5, y + 8, q + 14, tuple(int(k * .62) for k in s.base)); s.disc(x, y, q + 14, (28, 30, 32), 172, 80, 60); s.disc(x, y, q + 5, (70, 72, 74), 150, 70, 160); s.disc(x, y, q, face, 116, 60, 0); A = lambda t: math.radians(-135 + 270 * t)
        s.d[0].arc([x - q * .86, y - q * .86, x + q * .86, y + q * .86], -225 + 270 * red, 45, fill=RED, width=int(q * .09)); s.d[0].arc([x - q * .86, y - q * .86, x + q * .86, y + q * .86], -225 + 270 * .3, -225 + 270 * .62, fill=GRN, width=int(q * .05))
        for k in range(51):
            t = k / 50; b = A(t); i = .70 if k % 10 == 0 else .78 if k % 5 == 0 else .83; s.d[0].line([x + math.sin(b) * q * i, y - math.cos(b) * q * i, x + math.sin(b) * q * .90, y - math.cos(b) * q * .90], fill=(22, 24, 26), width=max(2, int(q * (.035 if k % 10 == 0 else .016))))
        for k in range(6): b = A(k / 5); n = float(lo) + (float(hi) - float(lo)) * k / 5; s.text(x + math.sin(b) * q * .55, y - math.cos(b) * q * .55, ('%g' % round(n, 1)), q * .17)
        s.text(x, y + q * .28, unit, q * .15, w=3); s.text(x, y + q * .70, lab, q * .165); b = A(v); s.d[0].polygon([(x + math.sin(b) * q * .86, y - math.cos(b) * q * .86), (x + math.cos(b) * q * .05, y + math.sin(b) * q * .05), (x - math.sin(b) * q * .22, y + math.cos(b) * q * .22), (x - math.cos(b) * q * .05, y - math.sin(b) * q * .05)], fill=(18, 18, 20)); s.disc(x, y, q * .10, (24, 24, 26), 140)
    def edge(s, x, y, w, h, lab, v):                 # vertical edgewise meter
        s.box(x - w / 2 - 6, y - 6, x + w / 2 + 6, y + h + 6, (26, 28, 30), 160, 90, 40, 4); s.box(x - w / 2 + 3, y + 5, x + w / 2 - 3, y + h - 34, IV, 124, 70); n = 40
        for k in range(n + 1): yy = y + 12 + (h - 54) * k / n; s.d[0].line([x - w * .10, yy, x + w * (.30 if k % 5 == 0 else .16), yy], fill=(24, 26, 28), width=3 if k % 5 == 0 else 2)
        yy = y + 12 + (h - 54) * (1 - v); s.d[0].polygon([(x - w / 2 + 5, yy - 8), (x - w * .02, yy), (x - w / 2 + 5, yy + 8)], fill=RED); s.text(x, y + h - 14, lab, 17, (236, 234, 224))
    def recorder(s, x0, y0, x1, y1, lab):
        s.box(x0 - 8, y0 - 8, x1 + 8, y1 + 8, (30, 32, 34), 168, 90, 40, 6); s.box(x0 + 8, y0 + 8, x1 - 8, y1 - 58, (238, 236, 220), 112, 170); w = x1 - x0 - 16; h = y1 - y0 - 66
        for k in range(1, 20): s.d[0].line([x0 + 8 + w * k / 20, y0 + 8, x0 + 8 + w * k / 20, y1 - 58], fill=(196, 214, 196), width=2 if k % 5 else 3)
        for k in range(1, 14): s.d[0].line([x0 + 8, y0 + 8 + h * k / 14, x1 - 8, y0 + 8 + h * k / 14], fill=(196, 214, 196), width=2 if k % 7 else 3)
        for col, m0 in (((190, 34, 26), .62), ((30, 70, 150), .36), ((30, 120, 60), .5)):
            P0, m, v = [], m0, 0
            for i in range(90): v = v * .8 + (s.R.random() - .5) * .018; m += v; t = i / 89; e = m if t > .22 else m0 * (t / .22) ** 2 * .3 + .06; P0.append((x0 + 8 + w * min(.96, max(.04, e)), y0 + 8 + h * t))
            s.d[0].line(P0, fill=col, width=3)
        s.box(x0 + 8, y0 + 8 + h * .20, x1 - 8, y0 + 8 + h * .20 + 10, (160, 162, 162), 190, 80, 160); s.box(x0 + 8, y1 - 52, x1 - 8, y1 - 8, (44, 47, 50), 150); s.text((x0 + x1) / 2, y1 - 30, lab, 20, (238, 236, 226)); s.disc(x1 - 28, y1 - 30, 8, (170, 172, 172), 190, 80, 200)
    def seg(s, x, y, t, size, col=(255, 90, 40)):    # digits of a display
        SG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd', '-': 'g', ' ': ''}; w, h = size * .52, size
        for ch in t:
            if ch == '.': s.disc(x - size * .06, y + h, size * .07, col); continue
            pt = {'a': [(0, 0), (w, 0)], 'b': [(w, 0), (w, h / 2)], 'c': [(w, h / 2), (w, h)], 'd': [(0, h), (w, h)], 'e': [(0, h / 2), (0, h)], 'f': [(0, 0), (0, h / 2)], 'g': [(0, h / 2), (w, h / 2)]}
            for k, (a, b) in pt.items(): s.d[0].line([x + a[0] + (h / 2 - a[1]) * .10, y + a[1], x + b[0] + (h / 2 - b[1]) * .10, y + b[1]], fill=col if k in SG.get(ch, '') else tuple(int(v * .10 + 8) for v in col), width=max(3, int(size * .13))); k in SG.get(ch, '') and s.ed.line([x + a[0] + (h / 2 - a[1]) * .10, y + a[1], x + b[0] + (h / 2 - b[1]) * .10, y + b[1]], fill=255, width=max(3, int(size * .13)))
            x += size * .82
    def button(s, x, y, w, h, col, lab='', on=False, tc=(20, 22, 24)):
        s.box(x - w / 2 - 5, y - h / 2 - 5, x + w / 2 + 5, y + h / 2 + 5, (30, 32, 34), 118, 120, 0, 5); c = tuple(min(255, int(v * 1.2 + 26)) for v in col) if on else col; s.box(x - w / 2, y - h / 2, x + w / 2, y + h / 2, tuple(int(v * .78) for v in c), 176, 100, 0, 5); s.box(x - w / 2 + 4, y - h / 2 + 3, x + w / 2 - 4, y + h / 2 - 7, c, 190, 95, 0, 4); on and s.ed.rounded_rectangle([x - w / 2 + 4, y - h / 2 + 3, x + w / 2 - 4, y + h / 2 - 7], 4, fill=150)
        if lab: s.text(x, y - 2, lab, min(20, h * .42), tc)
    def tag(s, x, y, t, col=(236, 190, 40)): s.d[0].line([x, y - 26, x, y], fill=(230, 228, 220), width=3); s.box(x - 38, y, x + 38, y + 60, col, 150, 170, 0, 6); s.text(x, y + 20, '操作', 20); s.text(x, y + 43, t, 20)

def c0():
    p = P(seed=2); p.module(24, 24, 1000, 1000); p.name(512, 62, '警報 表示窓　第 3 群', 420, 28, True); L = ['炉心 温度 高', '一次圧力 高', '流量 低', '制御棒 落下', '冷却材 漏洩', '中性子束 高', '格納圧 高', '停止系 作動', '循環機 停止', '入口温度 高', '軸受 温度 高', '軸振動 大', '潤滑油圧 低', '真空度 低', '発電機 過負荷', '母線 電圧 低', '直流 地絡', '蓄電池 放電', '換気 停止', '火災', '放射線 高 A', '放射線 高 B', '水槽 水位 低', '水槽 温度 高', '弁 不一致', '計器 電源 断', '隔壁 閉', '気圧 低', '補機 冷却', '通信 断', '試験 中', '点検 中', '予備', '予備', '予備', '予備']
    lit = {2: AMB, 3: RED, 7: RED, 8: AMB, 15: AMB, 17: AMB, 18: AMB, 26: RED, 27: RED, 29: AMB}
    for i, t in enumerate(L):
        c, r = i % 6, i // 6; x, y = 56 + c * 154, 108 + r * 118; q = lit.get(i); p.box(x - 4, y - 4, x + 146, y + 106, (40, 42, 44), 96); p.box(x, y, x + 142, y + 102, tuple(min(255, int(v * 1.1 + 26)) for v in q) if q else (226, 224, 210), 150, 80, 0, 4); q and p.ed.rounded_rectangle([x, y, x + 142, y + 102], 4, fill=190); a, b = (t.split(' ', 1) + [''])[:2]; k = (252, 246, 236) if q == RED else (26, 26, 24); p.text(x + 71, y + (34 if b else 51), a, 25, k); b and p.text(x + 71, y + 70, b, 23, k)
    for i, (t, c) in enumerate((('確認', IV), ('復帰', IV), ('試験', BLU), ('警報音 停止', RED))): p.button(160 + i * 236, 900, 190, 82, c, t, tc=(250, 248, 240) if c in (BLU, RED) else (20, 22, 24))
    return p
def c1():
    p = P(seed=3); p.module(24, 24, 1000, 560); p.module(24, 580, 1000, 1000); p.gauge(190, 236, 132, '一次圧力', 'MPa', .06, 0, 20); p.gauge(512, 236, 132, '出口温度', '℃', .10, 0, 1000); p.gauge(834, 236, 132, '循環流量', 'kg/s', .02, 0, 50)
    for x, t in ((190, '原子炉 圧力'), (512, '原子炉 出口'), (834, '一次 循環')): p.name(x, 440, t, 200, 24, True)
    for i, x in enumerate(range(90, 960, 84)): p.edge(x, 616, 46, 270, 'ABCDEFGHJKL'[i], [.08, .10, .07, .52, .09, .11, .06, .48, .10, .12, .09][i])
    p.name(512, 946, '中性子束　核計装　1 〜 11', 440, 24); return p
def c2():
    p = P(seed=4); p.module(24, 24, 1000, 1000); names = ['循環機 A', '循環機 B', '補機 1', '補機 2', '注水 A', '注水 B', '隔離弁 1', '隔離弁 2', '隔離弁 3', '逃し弁', '換気 A', '換気 B']
    for i, t in enumerate(names):
        x, y = 146 + (i % 4) * 244, 190 + (i // 4) * 300; g = i in (3, 7, 11); p.lamp(x - 34, y - 88, 17, GRN, not g); p.lamp(x + 34, y - 88, 17, RED, g); p.pistol(x, y + 6, .8 if g else -.8, t, 1.25)
    for y in (344, 644): p.box(60, y - 2, 964, y + 2, (90, 94, 92), 100)
    p.name(512, 62, '補機 操作', 260, 26, True); p.tag(634, 520, '禁止'); return p
def mim(p, pts, col, w=16): p.line(pts, tuple(int(v * .5) for v in col), w + 8, 128); p.line(pts, col, w, 150)
def c3():
    p = P(seed=5); p.module(24, 24, 1000, 1000, screws=False); G, O, B = (60, 140, 90), (206, 110, 40), (52, 104, 168); mim(p, [(24, 200), (330, 200), (330, 430), (700, 430), (700, 120), (1000, 120)], O); mim(p, [(24, 620), (240, 620), (240, 840), (560, 840), (560, 640), (1000, 640)], B); mim(p, [(700, 430), (860, 430), (860, 1000)], G); mim(p, [(330, 430), (130, 430), (130, 620)], B)
    def valve(x, y, on, v=False):
        a = [(x - 24, y - 17), (x + 24, y + 17), (x + 24, y - 17), (x - 24, y + 17)] if not v else [(x - 17, y - 24), (x + 17, y + 24), (x - 17, y + 24), (x + 17, y - 24)]; p.d[0].polygon(a, fill=(240, 238, 228), outline=(20, 20, 20)); p.d[1].polygon(a, fill=170); p.lamp(x + (0 if not v else 44), y - (44 if not v else 0), 12, RED if on else GRN, True)
    for x, y, on, v in ((180, 200, 0, 0), (520, 430, 1, 0), (700, 270, 0, 1), (860, 560, 0, 1), (380, 840, 0, 0), (800, 640, 1, 0), (900, 120, 0, 0)): valve(x, y, on, v)
    p.disc(330, 310, 54, (240, 238, 228), 160); p.d[0].ellipse([276, 256, 384, 364], outline=(20, 20, 20), width=6); p.d[0].polygon([(306, 280), (306, 340), (366, 310)], fill=(20, 22, 24)); p.box(490, 690, 630, 800, (240, 238, 228), 160); p.d[0].rectangle([490, 690, 630, 800], outline=(20, 20, 20), width=6); p.d[0].line([(490, 800), (525, 700), (560, 790), (595, 700), (630, 800)], fill=(20, 20, 20), width=6)
    for x, y, t in ((330, 392, '循環機'), (560, 822, '熱交換器'), (90, 164, '炉心 出口'), (90, 584, '炉心 入口'), (920, 164, 'タービンへ'), (900, 600, '復水'), (860, 950, '逃し管')): p.name(x, y, t, None, 20)
    for x, y, t in ((560, 330, '0042'), (430, 900, '0018'), (740, 740, '0000')): p.box(x - 70, y - 30, x + 70, y + 30, BLACK, 140, 70, 0, 4); p.seg(x - 54, y - 18, t, 36)
    return p
def c4():
    p = P(seed=6); p.module(24, 24, 1000, 1000)
    for i, t in enumerate(('炉出力', '出口温度', '一次圧力', '水槽 水位')): x, y = 70 + (i % 2) * 456, 70 + (i // 2) * 456; p.recorder(x, y, x + 428, y + 412, t)
    return p
def c5():
    p = P(base=(178, 184, 182), seed=7); p.module(24, 24, 1000, 640); cols = [IV, IV, IV, (150, 190, 160), IV, (232, 200, 110), IV, (214, 120, 96)]
    for r in range(6):
        for c in range(9): q = cols[p.R.randrange(8)]; p.button(92 + c * 105, 92 + r * 94, 78, 66, q, ('%d%s' % (r + 1, 'ABCDEFGHJ'[c])), p.R.random() < .12)
    p.module(24, 664, 1000, 1000, DARK); p.box(70, 706, 560, 954, (10, 14, 12), 100, 60)
    for i, l in enumerate(('> 系統 B 起動 待機', '  外部電源 ........ 断', '  非常用母線 ...... 断', '  蓄電池 ......... 11 %', '  手動起動 可', '> _')): p.text(90, 734 + i * 38, l, 25, (96, 226, 140), 'lm', 3, 255)
    for r in range(4):
        for c in range(3): p.button(664 + c * 74, 734 + r * 64, 58, 48, (70, 74, 78), '123456789*0#'[r * 3 + c], tc=(236, 236, 230))
    p.button(918, 760, 104, 84, RED, '停止', True, (255, 250, 240)); p.button(918, 890, 104, 100, GRN, '起動', False, (250, 250, 240)); return p
def c6():
    p = P(base=(58, 62, 66), seed=8, rough=120); y = 24
    for i, (h, k) in enumerate(((150, 'd'), (110, 'b'), (190, 'c'), (96, 'v'), (150, 'd'), (110, 'b'), (150, 'k'))):
        p.box(24, y, 1000, y + h - 8, (74, 78, 82) if i % 2 else (52, 56, 60), 134, 120, 40, 4); [p.screw(x, y + yy, 7) for x in (44, 980) for yy in (22, h - 30)]; m = y + (h - 8) / 2
        if k == 'd':
            for c in range(4): x = 90 + c * 212; p.box(x, y + 26, x + 170, y + h - 40, (12, 12, 13), 110, 60, 0, 4); p.seg(x + 18, y + 40, ['0418', '19.6', '0000', '-127', '0.02', '88.4', '3076', '0011'][(c + i) % 8], 42, (255, 84, 36) if c % 2 else (90, 230, 120)); p.text(x + 85, y + h - 24, ('温度', '圧力', '流量', '水位')[c], 18, (226, 226, 220))
        elif k == 'b':
            for c in range(16): p.lamp(92 + c * 54, m - 12, 10, [GRN, AMB, RED, GRN][(c * 7 + i) % 4], p.R.random() < .4); p.box(82 + c * 54, m + 16, 102 + c * 54, m + 26, (200, 200, 194))
        elif k == 'c':
            for c in range(9): x = 84 + c * 98; p.box(x, y + 16, x + 82, y + h - 24, (96, 100, 104), 150, 110, 60, 3); p.box(x + 34, y + 30, x + 48, y + 74, (150, 152, 152), 190, 80, 180); p.disc(x + 41, y + 110, 13, (24, 24, 26), 90); p.lamp(x + 41, y + 146, 8, GRN, p.R.random() < .5)
        elif k == 'v':
            for c in range(30): p.box(84 + c * 29, y + 18, 98 + c * 29, y + h - 26, (12, 13, 14), 70)
        else:
            for c in range(5): p.rotary(140 + c * 120, m, 26, p.R.random() * 4 - 2, True)
            p.box(740, y + 20, 960, y + h - 30, (120, 124, 126), 160, 110, 40, 4); p.text(850, m, 'COMM　交換', 26)
        y += h
    return p
def c7():
    p = P(seed=9); p.module(24, 24, 1000, 1000)
    for r in range(11): p.box(200, 560 + r * 34, 824, 574 + r * 34, (26, 28, 30), 66, 200, 0, 7)
    p.box(420, 90, 604, 150, (120, 124, 124), 96, 120, 120, 8); p.box(440, 104, 584, 136, (60, 62, 64), 82, 120, 40, 8); p.name(512, 230, '点検口　三人以上で開けること', 480, 26); p.d[0].polygon([(512, 300), (590, 436), (434, 436)], fill=(232, 180, 24), outline=(20, 20, 20)); p.text(512, 392, '高圧', 34); p.text(512, 480, '感電 注意', 30, RED); return p
def c8():
    p = P(base=(176, 184, 186), seed=10)
    for x0, t, v in ((24, '母線 A', .04), (520, '母線 B', .52)):
        x1 = x0 + 480; p.module(x0, 24, x1, 1000, screws=False); c = (x0 + x1) / 2; p.gauge(c - 110, 150, 82, 'A', 'A', v, 0, 600); p.gauge(c + 110, 150, 82, 'V', 'V', v * 1.4, 0, 500); p.name(c, 290, t, 220, 28, True); p.lamp(c - 70, 360, 18, GRN, v < .3); p.lamp(c, 360, 18, RED, v > .3); p.lamp(c + 70, 360, 18, AMB, False)
        p.box(c - 130, 420, c + 130, 700, (60, 64, 68), 140, 120, 60, 10); p.box(c - 34, 450, c + 34, 670, (24, 25, 27), 90, 150, 0, 30); y = 480 if v > .3 else 640; p.box(c - 74, y - 34, c + 74, y + 34, (34, 36, 38), 214, 90, 0, 14); p.box(c - 66, y - 26, c + 66, y + 18, (52, 54, 58), 236, 90, 0, 12); p.text(c + 100, 470, '入', 30, (236, 90, 70)); p.text(c + 100, 650, '切', 30, (110, 210, 130)); p.box(x0 + 40, 760, x1 - 40, 940, tuple(int(k * .94) for k in p.base), 104, 150, 0, 8)
        for r in range(6): p.box(x0 + 90, 784 + r * 26, x1 - 90, 794 + r * 26, (26, 28, 30), 70, 200, 0, 5)
    p.tag(264, 712, '禁止'); return p
def c9():
    p = P(base=(150, 158, 158), seed=11)
    for r in range(4):
        for c in range(5):
            x, y = 34 + c * 194, 34 + r * 242; p.box(x, y, x + 180, y + 226, (30, 32, 34), 150, 90, 20, 8); p.box(x + 14, y + 14, x + 166, y + 176, (64, 70, 72) if (r + c) % 3 else (96, 98, 88), 112, 50, 0, 4); p.disc(x + 90, y + 84, 44, (176, 150, 96) if (r * 5 + c) % 4 else (190, 192, 188), 130, 70, 180); p.disc(x + 90, y + 84, 14, (40, 40, 42), 146); p.box(x + 40, y + 140, x + 140, y + 160, (232, 230, 220)); p.text(x + 90, y + 150, '51-%d%d' % (r + 1, c + 1), 16); p.lamp(x + 34, y + 202, 8, AMB, p.R.random() < .15); p.box(x + 62, y + 192, x + 160, y + 212, (226, 224, 214)); p.text(x + 111, y + 202, ('過電流', '地絡', '差動', '不足電圧', '逆電力')[c], 15)
    return p
def c10():
    p = P(base=(52, 56, 58), seed=12, rough=170); p.box(30, 30, 994, 994, (118, 122, 120), 60, 170)
    for r in range(4):
        y = 80 + r * 238; p.box(60, y, 964, y + 56, (206, 206, 196), 120, 160, 0, 6)
        for c in range(28): x = 74 + c * 32; p.box(x, y + 6, x + 24, y + 50, (80, 84, 86) if c % 7 else (190, 150, 60), 146, 120, 60, 3); p.disc(x + 12, y + 28, 6, (200, 200, 196), 166, 80, 220)
        for c in range(28):
            x = 86 + c * 32; col = [(180, 40, 30), (30, 32, 34), (40, 80, 150), (226, 176, 40), (40, 130, 70), (220, 220, 214), (30, 32, 34)][p.R.randrange(7)]; xb = 90 + p.R.random() * 840; pts = [(x + (xb - x) * (t * t * (3 - 2 * t)), y + 56 + 150 * t) for t in [k / 9 for k in range(10)]]; p.line([(a + 4, b + 5) for a, b in pts], (40, 42, 42), 8); p.line(pts, col, 8, 150)
        p.box(60, y + 190, 964, y + 214, (150, 152, 146), 130, 170, 0, 4)
    return p
def c11():
    p = P(base=(40, 44, 48), seed=13, rough=110); p.disc(512, 512, 492, (92, 96, 98), 150, 100, 120); p.disc(512, 512, 474, (22, 24, 27), 110, 90, 0); n = 17; s = 940 / n
    for i in range(n):
        for j in range(n):
            x, y = 42 + (i + .5) * s, 42 + (j + .5) * s; d = math.hypot(x - 512, y - 512)
            if d > 450: continue
            rod = (i * 2 + j) % 5 == 0; e = .5 + .5 * math.cos(d / 450 * 3.0); col = (196, 54, 40) if rod else tuple(int(a + (b - a) * e) for a, b in zip((44, 84, 116), (92, 168, 150))); p.box(x - s / 2 + 3, y - s / 2 + 3, x + s / 2 - 3, y + s / 2 - 3, col, 160, 80, 0, 5); p.text(x, y - 7, '%s%d' % ('ABCDEFGHJKLMNPQRS'[i], j + 1), 14, (240, 240, 232)); p.text(x, y + 10, '%03d' % (0 if rod else 18 + int(e * 24)), 14, (250, 240, 200)); p.ed.rounded_rectangle([x - s / 2 + 3, y - s / 2 + 3, x + s / 2 - 3, y + s / 2 - 3], 5, fill=170 if rod else 105)
    return p
def c12():
    p = P(seed=14); p.module(24, 24, 1000, 1000)
    for i in range(8):
        c, r = i % 4, i // 4; x, y = 50 + c * 238, 56 + r * 470; p.box(x, y, x + 208, y + 440, (32, 34, 37), 160, 90, 20, 8); p.text(x + 104, y + 26, ('出口温度', '流量', '圧力', '水位', '入口温度', '回転数', '弁開度', '補給水')[i], 23, (236, 234, 226))
        for k, col in ((0, (90, 220, 130)), (1, (240, 170, 60))):
            v = p.R.random() * .5 + .1; p.box(x + 26 + k * 52, y + 52, x + 60 + k * 52, y + 292, (10, 11, 12), 118, 60); [p.box(x + 30 + k * 52, y + 284 - q * 11, x + 56 + k * 52, y + 291 - q * 11, col if q / 21 < v else tuple(int(z * .12 + 6) for z in col)) for q in range(21)]; p.ed.rectangle([x + 30 + k * 52, y + 292 - int(v * 21 + .999) * 11, x + 56 + k * 52, y + 291], fill=225)
        for q in range(11): p.d[0].line([x + 134, y + 58 + q * 22.8, x + (152 if q % 5 else 164), y + 58 + q * 22.8], fill=(220, 220, 212), width=2)
        p.box(x + 26, y + 312, x + 182, y + 356, (10, 10, 10), 118, 60); p.seg(x + 44, y + 320, ['0127', '0.02', '0.41', '6.35', '0098', '0000', '12.5', '0.00'][i], 28); [p.button(x + 50 + k * 54, y + 398, 42, 34, (88, 92, 96), t, tc=(236, 236, 230)) for k, t in enumerate(('手', '自', '遠'))]
    return p
def c13():
    p = P(base=(188, 196, 188), seed=15); p.module(24, 24, 1000, 500); p.module(24, 524, 1000, 1000)
    for c in range(8): x = 86 + c * 121; p.lamp(x - 22, 92, 12, GRN, c % 3 != 1); p.lamp(x + 22, 92, 12, RED, c % 3 == 1); p.pistol(x, 190, -.8 if c % 3 != 1 else .8, ['1号', '2号', '3号', '4号', '5号', '6号', '7号', '8号'][c], .95); p.rotary(x, 366, 24, p.R.random() * 3 - 1.5); p.name(x, 442, ('設定', '偏差', '速度', '利得')[c % 4], 84, 17)
    p.box(80, 566, 470, 960, (28, 30, 32), 140, 90, 20, 10); p.text(275, 596, '制御棒 駆動', 26, (238, 236, 226)); p.disc(275, 780, 128, (60, 64, 68), 150, 110, 60); [p.d[0].line([275 + math.sin(k * .26) * 112, 780 - math.cos(k * .26) * 112, 275 + math.sin(k * .26) * 126, 780 - math.cos(k * .26) * 126], fill=(236, 236, 228), width=4) for k in range(-9, 10)]; p.rotary(275, 780, 72, -1.1, False, (24, 25, 28)); p.lamp(120, 640, 13, RED, True); p.lamp(430, 640, 13, GRN, False)
    p.box(520, 566, 960, 760, (12, 13, 14), 110, 60, 0, 6); p.seg(552, 600, '000.0', 92, (255, 74, 34)); p.text(900, 724, '% 出力', 22, (230, 228, 220)); p.box(560, 800, 716, 940, (232, 190, 30), 124, 120, 0, 8); p.disc(638, 870, 58, (110, 16, 12), 150); p.disc(638, 870, 52, (206, 34, 24), 216, 70); p.dome(638, 870, 52, 216, 250); p.text(638, 872, '緊急停止', 20, (255, 246, 236)); [p.button(790 + (k % 2) * 104, 836 + (k // 2) * 72, 84, 52, IV if k != 3 else (210, 120, 40), ('挿入', '引抜', '保持', '解除')[k]) for k in range(4)]; return p
def c14():
    p = P(base=(184, 192, 190), seed=16); p.module(24, 24, 1000, 1000); p.gauge(212, 230, 160, '回転数', 'rpm', .0, 0, 12000, .9); p.gauge(616, 200, 110, '軸受 1', '℃', .2, 0, 200); p.gauge(860, 200, 110, '軸受 2', '℃', .22, 0, 200); [p.edge(560 + k * 78, 350, 46, 250, t, v) for k, (t, v) in enumerate((('入', .1), ('出', .12), ('油', .3), ('振', .02), ('真', .7), ('水', .5)))]; p.recorder(60, 430, 440, 780, '発電出力')
    for c in range(6): x = 120 + c * 157; p.lamp(x - 24, 846 - 40, 0.1, RED); p.pistol(x, 890, -.8 if c % 2 else .8, ('調速', '励磁', '同期', '冷却', '潤滑', '軸封')[c], .92)
    p.name(740, 650, '3号 発電機　4.8 MW', 380, 28, True); return p
def c15():
    p = P(base=(196, 194, 184), seed=17); p.module(24, 24, 1000, 470); p.module(24, 494, 1000, 1000); p.name(512, 66, '鍵管理　持出しは当直長の許可を得ること', 640, 25, True)
    for i in range(14): x, y = 90 + (i % 7) * 142, 150 + (i // 7) * 160; p.disc(x, y, 12, (150, 152, 152), 180, 80, 220); p.name(x, y - 32, 'K-%02d' % (i + 1), 78, 19); i not in (3, 9, 10) and (p.d[0].ellipse([x - 15, y + 6, x + 15, y + 36], outline=(196, 176, 110), width=7), p.d[1].ellipse([x - 15, y + 6, x + 15, y + 36], outline=190, width=7), p.box(x - 5, y + 34, x + 5, y + 92, (196, 176, 110), 180, 80, 220), p.box(x + 5, y + 72, x + 17, y + 80, (196, 176, 110), 180, 80, 220))
    for i, t in enumerate(('燃料 取扱', '天井 走行', '巻上', '遮蔽 扉')): x = 146 + i * 244; p.lamp(x - 34, 590, 16, GRN, i != 2); p.lamp(x + 34, 590, 16, RED, i == 2); p.pistol(x, 690, -.8 if i != 2 else 0, t, 1.25); p.button(x - 40, 880, 66, 66, (90, 94, 98), '上', tc=(240, 240, 232)); p.button(x + 40, 880, 66, 66, (90, 94, 98), '下', tc=(240, 240, 232))
    return p

def finish(p, i):
    c = p.c; h = p.h.filter(ImageFilter.GaussianBlur(1.6)); wide = p.h.filter(ImageFilter.GaussianBlur(9)); ao = ImageChops.subtract(wide, p.h).point(lambda v: 255 - min(170, int(v * 1.7)))       # low places beside high ones are darker
    c = ImageChops.multiply(c, Image.merge('RGB', [ao.point(lambda v: int(255 - (255 - v) * .55))] * 3)); rnd = random.Random(77 + i); g = Image.new('L', (Q, Q), 128); d = ImageDraw.Draw(g)      # hand grime, scratches
    for _ in range(160): x, y, r = rnd.random() * Q, rnd.random() * Q, 10 + rnd.random() * 60; d.ellipse([x - r, y - r, x + r, y + r], fill=128 + int((rnd.random() - .62) * 26))
    g = g.filter(ImageFilter.GaussianBlur(12)); d = ImageDraw.Draw(g)
    for _ in range(26): x, y, a, l = rnd.random() * Q, rnd.random() * Q, rnd.random() * 3.14, 20 + rnd.random() * 90; d.line([x, y, x + math.cos(a) * l, y + math.sin(a) * l], fill=128 + int((rnd.random() - .4) * 46), width=2)
    c = ImageChops.multiply(c, Image.merge('RGB', [g.point(lambda v: min(255, int(v * 1.98)))] * 3)); o = Image.merge('RGB', (ao, ImageChops.add(p.r, g.point(lambda v: max(0, int((128 - v) * 1.4)))), p.m)); em = ImageChops.multiply(c, Image.merge('RGB', [p.e.filter(ImageFilter.GaussianBlur(1.2))] * 3)); return [im.resize((N, N), Image.LANCZOS) for im in (c, h, o, em)]

cells = [c0, c1, c2, c3, c4, c5, c6, c7, c8, c9, c10, c11, c12, c13, c14, c15]; A = [Image.new('RGB', (N * 4, N * 4)), Image.new('L', (N * 4, N * 4)), Image.new('RGB', (N * 4, N * 4)), Image.new('RGB', (N * 4, N * 4))]
for i, f in enumerate(cells):
    for a, im in zip(A, finish(f(), i)): a.paste(im, ((i % 4) * N, (i // 4) * N))
for a, s, q in zip(A, 'choe', (90, 86, 80, 84)): a.save(OUT + 'panel_%s.webp' % s, quality=q, method=6); print('panel_' + s, os.path.getsize(OUT + 'panel_%s.webp' % s))
if len(sys.argv) > 1: A[0].save(sys.argv[1], quality=90); A[3].save(sys.argv[1].replace('.jpg', '_e.jpg'), quality=88)
