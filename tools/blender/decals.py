#!/usr/bin/env python3
"""Decal artwork for the prop bakes (stencils, labels, plates): transparent PNGs in $GZ_ART_CACHE/decals.
Run with any Python that has Pillow:  python3 tools/blender/decals.py [name…]"""
import os, random, sys, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

CACHE = os.environ.get('GZ_ART_CACHE') or os.path.expanduser('~/.cache/greyzone-art')
OUT = os.path.join(CACHE, 'decals'); os.makedirs(OUT, exist_ok=True)
F = '/System/Library/Fonts/'
def font(kind, s):
    p = {'jp': F + 'ヒラギノ角ゴシック W8.ttc', 'jp6': F + 'ヒラギノ角ゴシック W6.ttc', 'jp3': F + 'ヒラギノ角ゴシック W3.ttc', 'maru': F + 'ヒラギノ丸ゴ ProN W4.ttc', 'min': F + 'ヒラギノ明朝 ProN.ttc',
         'din': F + 'Supplemental/DIN Condensed Bold.ttf', 'dina': F + 'Supplemental/DIN Alternate Bold.ttf', 'cour': F + 'Supplemental/Courier New Bold.ttf', 'arn': F + 'Supplemental/Arial Narrow Bold.ttf'}[kind]
    return ImageFont.truetype(p, s)
REG = {}
def reg(w, h):
    def d(fn): REG[fn.__name__] = (fn, w, h); return fn
    return d
def text(d, xy, s, f, fill, anchor='mm', maxw=None):
    if maxw:
        while d.textlength(s, font=f) > maxw and f.size > 8: f = f.font_variant(size=int(f.size * 0.95))
    d.text(xy, s, font=f, fill=fill, anchor=anchor)
def erode(im, seed, amt=0.35, scale=4):
    """Break the paint up like a worn stencil."""
    R = random.Random(seed); w, h = im.size
    n = Image.new('L', (max(2, w // scale), max(2, h // scale))); n.putdata([int(255 * min(1, max(0, (R.random() - amt * 0.55) * 2.6 + 0.45))) for _ in range(n.width * n.height)])
    n = n.resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(0.8)); a = ImageChops.multiply(im.getchannel('A'), n.point(lambda v: 255 if v > 90 else int(v * 2.2)))
    im.putalpha(a); return im
def bridges(im, d, box, every, w=3):
    x0, y0, x1, y1 = box
    for x in range(x0 + every // 2, x1, every): d.rectangle([x, y0, x + w, y1], fill=(0, 0, 0, 0))

INK, WHITE, YEL = (18, 17, 15, 255), (226, 222, 208, 255), (214, 176, 44, 255)

@reg(900, 260)
def crate_stencil(im, d):
    text(d, (450, 62), '灰域補給', font('jp', 92), INK); text(d, (450, 150), 'HAIIKI SUPPLY DEPOT', font('din', 74), INK); text(d, (450, 220), 'No.07-441   GROSS 62kg', font('cour', 40), INK); erode(im, 3, 0.35)
@reg(300, 300)
def this_side_up(im, d):
    for x in (90, 210):
        d.polygon([(x, 30), (x + 52, 100), (x + 22, 100), (x + 22, 200), (x - 22, 200), (x - 22, 100), (x - 52, 100)], fill=INK)
    d.rectangle([40, 214, 260, 228], fill=INK); text(d, (150, 264), '天地無用', font('jp', 52), INK); erode(im, 5, 0.3)
@reg(420, 200)
def fragile(im, d):
    d.rectangle([4, 4, 415, 195], outline=(168, 34, 26, 255), width=9); text(d, (210, 72), '取扱注意', font('jp', 84), (168, 34, 26, 255)); text(d, (210, 156), 'HANDLE WITH CARE', font('din', 48), (168, 34, 26, 255)); erode(im, 7, 0.3)
@reg(1100, 260)
def mil_stencil(im, d):
    y = (216, 196, 110, 255); text(d, (40, 74), '7.62×51mm  徹甲', font('jp', 92), y, 'lm'); text(d, (40, 196), '200 CARTRIDGES  AP M61', font('din', 96), y, 'lm'); erode(im, 11, 0.38)
@reg(420, 300)
def mil_side(im, d):
    y = (216, 196, 110, 255); d.ellipse([20, 40, 200, 220], outline=y, width=12); text(d, (110, 132), '1.4', font('din', 110), y); text(d, (320, 90), 'EXPLOSIVE', font('din', 54), y); text(d, (320, 150), '火気厳禁', font('jp', 46), y); text(d, (320, 206), 'UN 0012', font('din', 48), y); erode(im, 13, 0.36)
@reg(900, 200)
def weapon_label(im, d):
    w = (206, 206, 190, 255); text(d, (20, 58), 'RIFLE, 5.56mm  ×4', font('din', 88), w, 'lm'); text(d, (20, 130), '装備品番号 1005-344-0709', font('jp6', 50), w, 'lm'); text(d, (20, 176), 'GREYZONE PMC LOGISTICS', font('din', 36), w, 'lm'); erode(im, 17, 0.25)
@reg(600, 240)
def firstaid(im, d):
    g = (16, 122, 62, 255); d.rectangle([84, 18, 146, 222], fill=g); d.rectangle([14, 88, 216, 152], fill=g); text(d, (410, 84), '救急箱', font('jp', 104), g); text(d, (410, 184), 'FIRST AID KIT', font('din', 72), g); erode(im, 19, 0.16)
@reg(360, 360)
def cross(im, d):
    g = (16, 122, 62, 255); d.rounded_rectangle([130, 20, 230, 340], 8, fill=g); d.rounded_rectangle([20, 130, 340, 230], 8, fill=g); erode(im, 23, 0.14)
@reg(520, 170)
def toolbox_plate(im, d):
    d.rounded_rectangle([4, 4, 515, 165], 16, fill=(24, 24, 24, 255), outline=(196, 192, 180, 255), width=6); text(d, (260, 62), 'HAGANE', font('dina', 78), (222, 218, 204, 255)); text(d, (260, 128), '鋼 工具箱  MADE IN JAPAN', font('jp6', 34), (222, 218, 204, 255))
@reg(560, 220)
def safe_plate(im, d):
    d.rounded_rectangle([3, 3, 556, 216], 12, fill=(44, 40, 34, 255), outline=(186, 160, 96, 255), width=6); text(d, (280, 66), '堅守', font('min', 88), (206, 180, 112, 255)); text(d, (280, 140), 'KENSHU SAFE CO.,LTD.', font('dina', 40), (206, 180, 112, 255)); text(d, (280, 186), '耐火2時間  型式 KS-70D', font('jp3', 30), (206, 180, 112, 255))
@reg(512, 512)
def safe_dial(im, d):
    c = 256; d.ellipse([4, 4, 507, 507], fill=(16, 16, 17, 255))
    for i in range(100):
        a = math.radians(i * 3.6 - 90); r0 = 246; r1 = 214 if i % 10 == 0 else 226 if i % 5 == 0 else 234
        d.line([c + math.cos(a) * r0, c + math.sin(a) * r0, c + math.cos(a) * r1, c + math.sin(a) * r1], fill=WHITE, width=5 if i % 10 == 0 else 3)
    for i in range(10):
        a = math.radians(i * 36 - 90); t = Image.new('RGBA', (90, 60)); td = ImageDraw.Draw(t); td.text((45, 30), str(i * 10), font=font('dina', 46), fill=WHITE, anchor='mm'); t = t.rotate(-i * 36, expand=True, resample=Image.BICUBIC); im.alpha_composite(t, (int(c + math.cos(a) * 178 - t.width / 2), int(c + math.sin(a) * 178 - t.height / 2)))
def _file_label(im, d, s, sub):
    d.rectangle([0, 0, 399, 159], fill=(232, 228, 212, 255)); d.rectangle([0, 0, 399, 22], fill=(60, 92, 140, 255)); text(d, (200, 74), s, font('jp6', 56), (30, 30, 34, 255), maxw=370); text(d, (200, 130), sub, font('cour', 34), (60, 60, 64, 255))
for i, (a, b) in enumerate((('契約書類', 'H28 - R02'), ('輸送記録', 'A - M'), ('人事・給与', 'CONFIDENTIAL'), ('設備台帳', 'No.112-340'))):
    REG[f'file{i}'] = (lambda im, d, a=a, b=b: _file_label(im, d, a, b), 400, 160)
@reg(440, 240)
def pc_sticker(im, d):
    d.rectangle([0, 0, 439, 239], fill=(236, 234, 226, 255)); text(d, (14, 34), '備品番号', font('jp6', 34), INK, 'lm'); text(d, (14, 92), 'GZ-0417', font('cour', 62), INK, 'lm'); text(d, (14, 146), 'MODEL PT-5200', font('arn', 30), INK, 'lm')
    R = random.Random(4); x = 14
    while x < 420: w = R.choice((3, 3, 5, 8)); d.rectangle([x, 172, x + w, 228], fill=INK); x += w + R.choice((3, 5, 7))
@reg(300, 120)
def pc_logo(im, d): text(d, (150, 60), 'ORION', font('dina', 96), (150, 156, 164, 255))
@reg(500, 500)
def pcb(im, d):
    R = random.Random(8); d.rectangle([0, 0, 499, 499], fill=(18, 62, 40, 255))
    for _ in range(260):
        x, y = R.randrange(500), R.randrange(500); L = R.randrange(20, 130); c = (34, 96, 62, 255)
        if R.random() < 0.5: d.line([x, y, x + L, y], fill=c, width=2)
        else: d.line([x, y, x, y + L], fill=c, width=2)
    for _ in range(70): x, y = R.randrange(480), R.randrange(480); s = R.randrange(6, 26); d.rectangle([x, y, x + s, y + int(s * R.uniform(0.5, 2))], fill=R.choice(((20, 20, 22, 255), (30, 30, 32, 255), (150, 130, 80, 255), (170, 172, 176, 255))))
    for _ in range(30): x, y = R.randrange(480), R.randrange(480); d.ellipse([x, y, x + 14, y + 14], fill=R.choice(((60, 60, 90, 255), (190, 190, 196, 255))))

# ---- shipping containers (300 px/m): company name, BIC-style number, weights, warning labels
WH = (226, 226, 218, 255)
@reg(780, 420)
def cont_logo(im, d):
    d.polygon([(30, 300), (150, 60), (210, 60), (90, 300)], fill=WH); d.polygon([(130, 300), (250, 60), (310, 60), (190, 300)], fill=WH)
    text(d, (540, 130), 'HAIIKI', font('dina', 170), WH); text(d, (540, 262), 'LINE', font('dina', 130), WH); text(d, (390, 368), '灰域海運株式会社', font('jp', 74), WH); erode(im, 51, 0.14)
@reg(620, 130)
def cont_no(im, d):
    text(d, (10, 65), 'HIKU 417022', font('dina', 104), WH, 'lm'); d.rectangle([520, 14, 604, 116], outline=WH, width=7); text(d, (562, 66), '3', font('dina', 96), WH); erode(im, 53, 0.12)
@reg(300, 90)
def cont_type(im, d): text(d, (6, 46), '22G1', font('dina', 88), WH, 'lm'); erode(im, 55, 0.12)
@reg(460, 420)
def cont_wt(im, d):
    f = font('din', 44); y = 26
    for a, b, c in (('MAX. GROSS', '30,480 KG', '67,200 LB'), ('TARE', '2,230 KG', '4,920 LB'), ('NET', '28,250 KG', '62,280 LB'), ('CU. CAP.', '33.2 CU.M', '1,172 CU.FT')):
        text(d, (4, y), a, f, WH, 'lm'); text(d, (452, y), b, f, WH, 'rm'); text(d, (452, y + 46), c, f, WH, 'rm'); y += 104
    erode(im, 57, 0.14)
@reg(240, 170)
def cont_csc(im, d):
    d.rectangle([2, 2, 237, 167], fill=(168, 170, 168, 255), outline=(60, 60, 60, 255), width=3); text(d, (120, 24), 'CSC SAFETY APPROVAL', font('din', 26), INK)
    for i in range(6): d.line([14, 48 + i * 18, 224, 48 + i * 18], fill=(70, 70, 70, 255), width=2)
@reg(220, 220)
def cont_warn(im, d):
    d.polygon([(110, 12), (210, 200), (10, 200)], fill=(222, 178, 30, 255)); d.polygon([(110, 40), (188, 188), (32, 188)], fill=INK); d.polygon([(110, 58), (174, 180), (46, 180)], fill=(222, 178, 30, 255)); d.polygon([(118, 78), (92, 130), (110, 130), (98, 170), (134, 116), (114, 116), (128, 78)], fill=INK)
@reg(300, 360)
def drum_label(im, d):
    d.rectangle([0, 0, 299, 359], fill=(222, 220, 208, 255)); d.rectangle([0, 0, 299, 84], fill=(178, 40, 30, 255)); text(d, (150, 44), '危険物', font('jp', 56), WH); text(d, (150, 120), '第4類 引火性液体', font('jp6', 30), INK); text(d, (150, 166), '第二石油類 軽油', font('jp6', 30), INK); text(d, (150, 212), '200 L', font('dina', 50), INK); text(d, (150, 262), '火気厳禁', font('jp', 44), (178, 40, 30, 255)); text(d, (150, 322), 'HAIIKI ENERGY', font('din', 40), INK); erode(im, 61, 0.1)
@reg(520, 520)
def spool_label(im, d):
    w = (214, 208, 190, 255); text(d, (260, 90), '灰域電線', font('jp', 92), w); text(d, (260, 190), 'CV 3C×150sq', font('dina', 66), w); text(d, (260, 262), '600V   L=300m', font('dina', 56), w)
    d.line([130, 360, 390, 360], fill=w, width=12); d.polygon([(390, 330), (450, 360), (390, 390)], fill=w); text(d, (260, 430), 'ころがし方向', font('jp6', 44), w); erode(im, 63, 0.3)
@reg(700, 120)
def block_no(im, d): text(d, (350, 62), '灰域建設  No.7-0186', font('jp6', 62), (58, 56, 52, 200)); erode(im, 65, 0.45)
@reg(600, 300)
def crate_mark(im, d): text(d, (300, 70), '第七物流', font('jp', 96), INK); text(d, (300, 164), 'HAIIKI LOGISTICS', font('din', 78), INK); text(d, (300, 246), 'CASE 14 / 36   天地無用', font('jp6', 40), INK); erode(im, 67, 0.36)
@reg(600, 300)
def crate_mil(im, d): y = (206, 190, 120, 255); text(d, (300, 76), '補給品 甲', font('jp', 100), y); text(d, (300, 172), 'NSN 8140-17-044', font('din', 74), y); text(d, (300, 252), 'GROSS 380kg', font('cour', 48), y); erode(im, 69, 0.36)

# ---- trucks, bus, machines
BLU, GRN, DRED = (28, 58, 110, 255), (30, 92, 62, 255), (150, 30, 24, 255)
@reg(420, 420)
def kiken(im, d): d.rounded_rectangle([4, 4, 415, 415], 14, fill=(16, 16, 16, 255), outline=(236, 196, 40, 255), width=6); text(d, (210, 214), '危', font('jp', 330), (240, 200, 40, 255)); erode(im, 71, 0.10)
@reg(1500, 420)
def tank_name(im, d): text(d, (60, 150), '灰域エナジー', font('jp', 210), BLU, 'lm'); text(d, (66, 330), 'HAIIKI ENERGY  軽油・灯油', font('dina', 110), BLU, 'lm') if False else text(d, (66, 330), 'HAIIKI ENERGY', font('dina', 128), DRED, 'lm'); erode(im, 73, 0.14)
@reg(2000, 620)
def trailer_logo(im, d): text(d, (60, 200), '第七物流センター', font('jp', 220), BLU, 'lm'); d.rectangle([60, 338, 1880, 362], fill=(206, 150, 40, 255)); text(d, (62, 470), 'HAIIKI LOGISTICS ZONE 7', font('dina', 150), BLU, 'lm'); erode(im, 75, 0.12)
@reg(1300, 520)
def box_logo(im, d): text(d, (40, 170), '灰域運輸', font('jp', 260), GRN, 'lm'); text(d, (44, 390), 'HAIIKI EXPRESS  TEL 0170-417-022', font('jp6', 62), GRN, 'lm'); erode(im, 77, 0.12)
@reg(420, 120)
def load_max(im, d): text(d, (210, 60), '最大積載量 3500kg', font('jp6', 46), (30, 30, 30, 255)); erode(im, 79, 0.1)
@reg(760, 200)
def fork_name(im, d): text(d, (20, 100), 'TAKUMA', font('dina', 150), (20, 20, 20, 255), 'lm'); text(d, (520, 100), '25', font('dina', 170), (20, 20, 20, 255), 'lm'); erode(im, 81, 0.15)
@reg(600, 160)
def hazard(im, d):
    d.rectangle([0, 0, 599, 159], fill=(222, 178, 30, 255))
    for x in range(-160, 620, 84): d.polygon([(x, 159), (x + 42, 159), (x + 202, 0), (x + 160, 0)], fill=(18, 18, 18, 255))
    erode(im, 83, 0.12)
@reg(520, 220)
def mil_no(im, d): y = (206, 196, 140, 255); text(d, (260, 70), '灰域防衛隊', font('jp', 88), y); text(d, (260, 164), '17-0428', font('dina', 96), y); erode(im, 85, 0.2)
@reg(420, 420)
def mil_mark(im, d): y = (206, 196, 140, 255); d.ellipse([30, 30, 390, 390], outline=y, width=16); d.polygon([(210, 62), (330, 300), (210, 240), (90, 300)], fill=y); text(d, (210, 340), 'VII', font('dina', 66), y); erode(im, 87, 0.25)

# ---- railway wagons (white stencils)
@reg(560, 200)
def loco_no(im, d): d.rounded_rectangle([4, 4, 555, 195], 10, fill=(24, 24, 24, 255), outline=(206, 196, 160, 255), width=8); text(d, (280, 104), 'DE 10-1417', font('dina', 104), (222, 214, 180, 255))
@reg(300, 300)
def tail_mark(im, d): d.ellipse([10, 10, 290, 290], fill=(190, 30, 24, 255), outline=WH, width=14)

# ---- utility poles
@reg(240, 580)
def st_no(im, d):
    d.rectangle([4, 4, 235, 575], outline=(40, 60, 50, 255), width=8); text(d, (120, 70), '北幹', font('jp', 84), (24, 60, 44, 255)); text(d, (120, 190), '第7', font('jp', 84), (24, 60, 44, 255)); text(d, (120, 330), '42', font('dina', 150), (28, 30, 32, 255)); text(d, (120, 470), '右 3', font('jp6', 78), (28, 30, 32, 255)); erode(im, 71, 0.08)
@reg(440, 260)
def st_kva(im, d): text(d, (220, 90), '30 kVA', font('dina', 130), (30, 44, 80, 255)); text(d, (220, 200), '高圧注意', font('jp', 84), (150, 30, 24, 255)); erode(im, 73, 0.10)

@reg(640, 420)
def tf_name(im, d):
    d.rectangle([0, 0, 639, 419], fill=(176, 178, 170, 255), outline=(40, 42, 44, 255), width=6); text(d, (320, 62), '油入変圧器', font('jp', 72), (26, 28, 32, 255)); d.line([24, 112, 616, 112], fill=(40, 42, 44, 255), width=4)
    for i, (k, v) in enumerate((('容量', '5000 kVA'), ('電圧', '66 / 6.6 kV'), ('相数', '3 φ  50 Hz'), ('油量', '3200 L'), ('番号', 'No. 7-02'))): text(d, (40, 150 + i * 52), k, font('jp6', 38), (26, 28, 32, 255), 'lm'); text(d, (190, 150 + i * 52), v, font('dina', 46), (26, 28, 32, 255), 'lm'); d.line([24, 177 + i * 52, 616, 177 + i * 52], fill=(90, 92, 92, 255), width=2)
    erode(im, 75, 0.08)
@reg(420, 420)
def tf_hv(im, d):
    d.polygon([(210, 14), (406, 330), (14, 330)], fill=(226, 184, 30, 255), outline=(20, 20, 20, 255)); d.line([(210, 14), (406, 330), (14, 330), (210, 14)], fill=(20, 20, 20, 255), width=14, joint='curve'); d.polygon([(226, 90), (160, 208), (204, 208), (176, 300), (262, 172), (214, 172), (250, 90)], fill=(20, 20, 20, 255)); text(d, (210, 378), '高電圧 危険', font('jp', 66), (170, 30, 24, 255)); erode(im, 76, 0.10)
for _i in range(12):
    REG[f'lv_{_i + 1}'] = (lambda im, d, k=_i: (d.ellipse([2, 2, 117, 117], fill=(222, 220, 208, 255), outline=(30, 30, 32, 255), width=5), text(d, (60, 62), str(k + 1), font('dina', 78), (24, 26, 30, 255))), 120, 120)

@reg(1360, 152)
def st_drink(im, d): text(d, (330, 80), '冷たい飲みもの', font('jp', 88), (226, 232, 236, 255)); text(d, (980, 80), 'COLD DRINKS', font('dina', 96), (226, 232, 236, 255)); erode(im, 77, 0.10)

# ---- notices, boards and labels for the interiors (all wording invented)
INK, PAPER, REDP, GRNP = (30, 32, 36, 255), (228, 224, 208, 255), (176, 34, 28, 255), (16, 112, 70, 255)
def lines(d, x, y, w, n, seed, dy=16, col=(70, 72, 78, 255), th=3):
    r = random.Random(seed)
    for i in range(n): d.rectangle([x, y + i * dy, x + w * r.uniform(0.55, 1.0), y + i * dy + th], fill=col)
def sheet(im, x, y, w, h, title, seed, ang=0, col=PAPER, head=None):
    """A printed page pinned to a board."""
    q = Image.new('RGBA', (w, h), col); e = ImageDraw.Draw(q); e.rectangle([0, 0, w - 1, h - 1], outline=(150, 146, 132, 255)); top = int(h * 0.16)
    if head: e.rectangle([0, 0, w, top], fill=head)
    text(e, (w / 2, top / 2 + 2), title, font('jp', int(top * 0.62)), (240, 240, 236, 255) if head else INK, maxw=int(w * 0.9)); lines(e, int(w * 0.1), top + 14, int(w * 0.8), max(2, int((h - top - 24) / 15)), seed, 15); q = q.rotate(ang, expand=True, resample=Image.BICUBIC); im.alpha_composite(q, (int(x), int(y))); d = ImageDraw.Draw(im); d.ellipse([x + w / 2 - 6, y + 6, x + w / 2 + 6, y + 18], fill=(170, 40, 34, 255))
@reg(1200, 900)
def dr_board(im, d):
    R = random.Random(4); d.rectangle([0, 0, 1199, 899], fill=(150, 112, 70, 255)); [d.point((R.randrange(1200), R.randrange(900)), fill=(110 + R.randrange(70), 80 + R.randrange(50), 45 + R.randrange(40), 255)) for _ in range(60000)]
    for a in ((40, 40, 250, 350, '勤務割', 1, -2, PAPER, (40, 74, 120, 255)), (320, 60, 300, 220, '通達 第41号', 2, 1, PAPER, None), (660, 36, 240, 330, '停電計画', 3, 2, (232, 220, 170, 255), REDP), (940, 60, 210, 280, '健康診断', 4, -3, PAPER, GRNP), (60, 440, 330, 420, '避難経路図', 5, 1, PAPER, GRNP), (430, 330, 270, 200, '落とし物', 6, -4, (214, 226, 214, 255), None), (430, 580, 300, 290, '搬入予定', 7, 2, PAPER, (40, 74, 120, 255)), (770, 420, 370, 430, '区域封鎖のお知らせ', 8, -1, PAPER, REDP)): sheet(im, *a)
@reg(1500, 900)
def dr_white(im, d):
    d.rectangle([0, 0, 1499, 899], fill=(226, 228, 226, 255)); b, r = (28, 50, 130, 255), (176, 40, 36, 255); text(d, (60, 80), '本日の搬出', font('jp6', 78), b, 'lm'); text(d, (900, 80), '残員 12 名', font('jp6', 78), r, 'lm')
    for i, (a, c, e) in enumerate((('06:30', '1号車', '済'), ('09:00', '2号車', '済'), ('13:00', '3号車', '延期'), ('—', '4号車', '中止'), ('—', '北検問所', '閉鎖'))): y = 200 + i * 92; text(d, (70, y), a, font('cour', 60), b, 'lm'); text(d, (330, y), c, font('jp6', 60), b, 'lm'); text(d, (640, y), e, font('jp6', 60), r if i > 1 else b, 'lm'); d.line([60, y + 44, 820, y + 40], fill=(120, 130, 170, 255), width=3)
    d.line([(930, 200), (1180, 180), (1420, 260), (1390, 560), (1100, 640), (920, 480), (930, 200)], fill=b, width=7); d.line([(1000, 420), (1330, 330)], fill=r, width=9); d.line([(1290, 300), (1332, 330), (1296, 366)], fill=r, width=9); text(d, (1010, 480), '集合', font('jp6', 64), r); text(d, (1200, 760), '全員 北へ', font('jp6', 110), r); erode(im, 61, 0.05)
@reg(600, 860)
def dr_p0(im, d): d.rectangle([0, 0, 599, 859], fill=(232, 232, 224, 255)); d.rectangle([240, 90, 360, 430], fill=GRNP); d.rectangle([130, 200, 470, 320], fill=GRNP); text(d, (300, 550), '安全第一', font('jp', 128), GRNP, maxw=560); text(d, (300, 690), '今日も一日 ご安全に', font('jp6', 50), INK, maxw=540); d.rectangle([0, 780, 599, 859], fill=GRNP); text(d, (300, 822), '第七物流 安全衛生委員会', font('jp6', 38), (236, 238, 232, 255)); erode(im, 31, 0.04)
@reg(600, 860)
def dr_p1(im, d): d.rectangle([0, 0, 599, 859], fill=REDP); d.rectangle([24, 24, 575, 835], outline=(236, 234, 226, 255), width=10); text(d, (300, 250), '火気', font('jp', 220), (238, 236, 228, 255)); text(d, (300, 480), '厳禁', font('jp', 220), (238, 236, 228, 255)); text(d, (300, 700), 'NO OPEN FLAME', font('dina', 78), (238, 236, 228, 255)); erode(im, 33, 0.06)
@reg(600, 860)
def dr_p2(im, d): d.rectangle([0, 0, 599, 859], fill=(230, 226, 210, 255)); d.rectangle([0, 0, 599, 150], fill=INK); text(d, (300, 78), '避難指示', font('jp', 112), (236, 232, 220, 255)); text(d, (300, 220), '第七物流区画の全職員へ', font('jp6', 46), INK, maxw=540); lines(d, 60, 280, 480, 11, 5, 26, INK, 5); text(d, (300, 640), '北検問所へ移動せよ', font('jp', 60), REDP, maxw=540); text(d, (300, 720), '手荷物は一人一個まで', font('jp6', 46), INK, maxw=540); d.ellipse([400, 740, 530, 850], outline=REDP, width=7); text(d, (465, 795), '区画長', font('jp6', 36), REDP); erode(im, 35, 0.05)
@reg(600, 860)
def dr_p3(im, d):
    d.rectangle([0, 0, 599, 859], fill=(214, 206, 170, 255)); d.rectangle([0, 0, 599, 210], fill=(36, 74, 128, 255)); text(d, (300, 105), '5S 運動', font('jp', 130), (238, 236, 228, 255))
    for i, t in enumerate(('整理', '整頓', '清掃', '清潔', 'しつけ')): d.rectangle([60, 250 + i * 116, 150, 340 + i * 116], fill=(36, 74, 128, 255)); text(d, (105, 296 + i * 116), str(i + 1), font('dina', 70), (238, 236, 228, 255)); text(d, (190, 296 + i * 116), t, font('jp', 84), INK, 'lm')
    erode(im, 37, 0.05)
@reg(600, 860)
def dr_p4(im, d): d.rectangle([0, 0, 599, 859], fill=(232, 230, 220, 255)); d.rectangle([16, 16, 583, 843], outline=REDP, width=14); text(d, (300, 180), '運 休', font('jp', 190), REDP); text(d, (300, 330), '貨物・職員列車とも', font('jp6', 52), INK, maxw=520); text(d, (300, 400), '当分の間 運転を見合わせます', font('jp6', 42), INK, maxw=520); lines(d, 70, 470, 460, 8, 9, 30, INK, 5); text(d, (300, 780), '第七貨物駅長', font('jp6', 52), INK); erode(im, 39, 0.05)
@reg(420, 600)
def dr_p5(im, d): d.rectangle([0, 0, 419, 599], fill=(236, 234, 226, 255)); text(d, (210, 50), 'さがしています', font('jp', 50), REDP, maxw=390); d.rectangle([110, 100, 310, 330], fill=(150, 152, 156, 255)); d.ellipse([165, 130, 255, 230], fill=(92, 94, 98, 255)); d.pieslice([120, 235, 300, 430], 180, 360, fill=(92, 94, 98, 255)); d.rectangle([110, 331, 310, 440], fill=(236, 234, 226, 255)); lines(d, 40, 370, 340, 6, 12, 28, INK, 5); text(d, (210, 565), '連絡先 管理棟 1階', font('jp6', 34), INK, maxw=380); erode(im, 41, 0.05)
@reg(840, 420)
def dr_exit(im, d): d.rectangle([0, 0, 839, 419], fill=(226, 236, 228, 255)); d.rectangle([20, 20, 819, 399], fill=(12, 122, 78, 255)); text(d, (300, 215), '非常口', font('jp', 170), (236, 242, 236, 255)); d.rectangle([600, 80, 770, 340], fill=(236, 242, 236, 255)); d.ellipse([650, 100, 696, 146], fill=(12, 122, 78, 255)); d.line([(672, 150), (690, 215), (650, 262), (626, 320)], fill=(12, 122, 78, 255), width=24); d.line([(690, 215), (730, 262), (742, 322)], fill=(12, 122, 78, 255), width=24); d.line([(676, 165), (636, 196), (620, 180)], fill=(12, 122, 78, 255), width=16); d.line([(680, 165), (726, 190), (744, 176)], fill=(12, 122, 78, 255), width=16)
@reg(160, 480)
def dr_ext(im, d): d.rectangle([0, 0, 159, 479], fill=REDP); d.rectangle([8, 8, 151, 471], outline=(238, 236, 228, 255), width=5); [text(d, (80, 95 + i * 142), c, font('jp', 118), (238, 236, 228, 255)) for i, c in enumerate('消火器')]
@reg(360, 600)
def dr_cal(im, d):
    d.rectangle([0, 0, 359, 599], fill=(234, 232, 224, 255)); d.rectangle([0, 0, 359, 270], fill=(92, 120, 132, 255)); d.polygon([(0, 270), (110, 120), (200, 220), (260, 150), (359, 270)], fill=(54, 74, 78, 255)); text(d, (60, 312), '11', font('dina', 62), INK); text(d, (240, 312), '霜月', font('jp6', 40), INK)
    for i in range(30): x, y = 34 + (i + 2) % 7 * 48, 368 + (i + 2) // 7 * 44; text(d, (x, y), str(i + 1), font('din', 30), REDP if (i + 2) % 7 == 0 else INK)
    for i in range(16): x, y = 34 + (i + 2) % 7 * 48, 368 + (i + 2) // 7 * 44; d.line([x - 14, y - 12, x + 14, y + 12], fill=(170, 40, 34, 255), width=4)
@reg(1300, 1000)
def dr_map(im, d):
    """Site plan of the district, drawn from the real layout (x -165…165, z -165…165)."""
    d.rectangle([0, 0, 1299, 999], fill=(222, 224, 212, 255)); d.rectangle([0, 0, 1299, 96], fill=(30, 62, 108, 255)); text(d, (650, 50), '第七物流区画 配置図', font('jp', 62), (236, 238, 232, 255)); X = lambda x: 40 + (x + 165) * 880 / 330; Y = lambda z: 110 + (z + 165) * 860 / 330; rd = (176, 178, 170, 255)
    d.rectangle([X(-165), Y(-165), X(165), Y(165)], outline=(70, 74, 76, 255), width=5)
    for a in ((-5, -165, 5, 165), (-165, 56, 165, 64), (-165, -48, -5, -40), (5, -64, 165, -56)): d.rectangle([X(a[0]), Y(a[1]), X(a[2]), Y(a[3])], fill=rd)
    for i, (x0, z0, x1, z1, c, n) in enumerate(((-33, -10, 29, 22, (88, 118, 150), 'A'), (12, -52, 40, -38, (150, 104, 84), 'B'), (79, -96, 105, -80, (150, 104, 84), 'C'), (-134, -134, -90, -90, (104, 120, 84), 'D'), (-107, 129, -85, 137, (150, 104, 84), 'E'), (2, 105, 38, 136, (150, 140, 100), 'F'), (93, 98, 115, 123, (170, 70, 60), 'G'), (-137, -12, -80, 53, (150, 140, 100), 'H'))): d.rectangle([X(x0), Y(z0), X(x1), Y(z1)], fill=(*c, 255), outline=(50, 52, 54, 255), width=3); text(d, ((X(x0) + X(x1)) / 2, (Y(z0) + Y(z1)) / 2), n, font('dina', 46), (240, 240, 236, 255))
    d.rectangle([X(-165), Y(111), X(-24), Y(121)], fill=(120, 110, 96, 255))
    for i, t in enumerate(('A 中央倉庫', 'B 第二倉庫', 'C 管理棟', 'D 駐屯地', 'E 貨物駅', 'F 燃料基地', 'G 給油所', 'H 荷役場')): text(d, (950, 160 + i * 66), t, font('jp6', 46), INK, 'lm')
    d.ellipse([X(0) - 13, Y(-155) - 13, X(0) + 13, Y(-155) + 13], fill=REDP); text(d, (950, 760), '● 集合場所', font('jp6', 46), REDP, 'lm'); d.polygon([(1120, 840), (1145, 930), (1120, 912), (1095, 930)], fill=INK); text(d, (1120, 962), 'N', font('dina', 46), INK); erode(im, 43, 0.03)
@reg(560, 170)
def dr_hyd(im, d): text(d, (280, 85), '消 火 栓', font('jp', 130), (186, 36, 30, 255))
@reg(400, 400)
def dr_clock(im, d):
    d.ellipse([0, 0, 399, 399], fill=(228, 228, 220, 255)); [d.line([200 + math.sin(i * math.pi / 30) * 188, 200 - math.cos(i * math.pi / 30) * 188, 200 + math.sin(i * math.pi / 30) * (166 if i % 5 == 0 else 180), 200 - math.cos(i * math.pi / 30) * (166 if i % 5 == 0 else 180)], fill=INK, width=8 if i % 5 == 0 else 3) for i in range(60)]
    for i in range(1, 13): text(d, (200 + math.sin(i * math.pi / 6) * 138, 202 - math.cos(i * math.pi / 6) * 138), str(i), font('dina', 44), INK)
    a = (4 + 12 / 60) * math.pi / 6; d.line([200, 200, 200 + math.sin(a) * 88, 200 - math.cos(a) * 88], fill=INK, width=13); a = 12 * math.pi / 30; d.line([200, 200, 200 + math.sin(a) * 138, 200 - math.cos(a) * 138], fill=INK, width=8); d.ellipse([188, 188, 212, 212], fill=INK)
@reg(420, 200)
def dr_water(im, d): d.rectangle([0, 0, 419, 199], fill=(206, 222, 232, 255)); text(d, (210, 66), '非常用飲料水', font('jp', 58), (24, 70, 130, 255), maxw=390); text(d, (210, 146), '2L × 6本  支援物資', font('jp6', 38), (24, 70, 130, 255), maxw=390)
@reg(500, 180)
def dr_blanket(im, d): d.rectangle([0, 0, 499, 179], fill=(226, 224, 212, 255)); text(d, (250, 62), '災害用毛布', font('jp', 72), INK); text(d, (250, 136), '第七物流 備蓄', font('jp6', 44), INK)
def _pk(im, d, a, b, c, e): d.rectangle([0, 0, 299, 399], fill=c); d.rectangle([0, 96, 299, 250], fill=e); text(d, (150, 172), a, font('jp', 84), c, maxw=280); text(d, (150, 330), b, font('jp6', 42), e, maxw=270); erode(im, 51, 0.03)
for _i, (_a, _b, _c, _e) in enumerate((('乾パン', '防災用 100g', (178, 140, 62, 255), (238, 232, 212, 255)), ('粉石けん', '大容量 1.2kg', (46, 96, 116, 255), (236, 238, 232, 255)), ('カレー', '温めるだけ', (138, 44, 32, 255), (240, 222, 168, 255)), ('白飯', '5食分', (222, 220, 208, 255), (62, 92, 66, 255)))): REG[f'dr_pk{_i}'] = (lambda im, d, a=_a, b=_b, c=_c, e=_e: _pk(im, d, a, b, c, e), 300, 400)

# ---- ring binders on a shelf (0.86 m wide, 1 px = 1 mm): the props build their boxes from the same table
from binders import spines
SPN = ('入庫伝票', '出庫伝票', '点検記録', '勤務日報', '契約書', '配車表', '棚卸', '労務', '安全衛生', '燃料台帳', '車両台帳', '往復文書')
def _spn(im, d, seed):
    R = random.Random(seed * 3 + 1)
    for x, w, h, c, _ in spines(seed):
        x0, x1, y0 = int(x * 1000), int((x + w) * 1000), 330 - int(h * 1000); d.rectangle([x0, y0, x1, 329], fill=(*c, 255)); d.rectangle([x0, y0, x0 + 1, 329], fill=tuple(int(v * 0.55) for v in c) + (255,)); m = (x0 + x1) // 2; b = min(17, (x1 - x0) // 2 - 6)
        d.rectangle([m - b, y0 + 34, m + b, y0 + 178], fill=(222, 218, 204, 255)); t = R.choice(SPN); f = font('jp6', 25); [text(d, (m, y0 + 54 + i * 27), q, f, (30, 30, 34, 255)) for i, q in enumerate(t[:4])]; text(d, (m, y0 + 166), str(R.randrange(1, 13)), font('din', 20), (150, 40, 34, 255))
        d.ellipse([m - 11, 262, m + 11, 284], fill=(150, 152, 154, 255)); d.ellipse([m - 7, 266, m + 7, 280], fill=(12, 12, 12, 255))
for _i in range(3): REG[f'dr_spn{_i}'] = (lambda im, d, s=11 + _i * 6: _spn(im, d, s), 860, 330)

def _doc(im, d, k):
    d.rectangle([0, 0, 419, 593], fill=(228, 226, 216, 255)); text(d, (210, 44), ('出庫指示書', '避難者名簿', '車両点検表')[k], font('jp', 40), INK); R = random.Random(k + 5)
    for i in range(15): y = 90 + i * 32; d.line([30, y, 390, y], fill=(110, 112, 116, 255), width=2); (i and d.rectangle([44, y - 20, 44 + R.randrange(40, 110), y - 12], fill=(66, 68, 78, 255))); (i and R.random() < 0.7 and d.rectangle([176, y - 20, 176 + R.randrange(30, 180), y - 12], fill=((66, 68, 78) if R.random() < 0.7 else (40, 60, 150)) + (255,)))
    [d.line([x, 90, x, 538], fill=(110, 112, 116, 255), width=2) for x in (30, 160, 390)]; k == 1 and [d.line([40, 90 + i * 32 - 16, 380, 90 + i * 32 - 16], fill=(176, 40, 36, 255), width=3) for i in (3, 4, 7, 8, 9, 12)]; d.ellipse([318, 540, 372, 588], outline=(176, 40, 36, 255), width=5)
for _i in range(3): REG[f'dr_doc{_i}'] = (lambda im, d, k=_i: _doc(im, d, k), 420, 594)

@reg(1000, 1240)
def dr_chalk(im, d):
    w = (222, 224, 214, 235); y = (226, 202, 120, 235); text(d, (500, 150), 'お知らせ', font('maru', 120), y); d.line([120, 240, 880, 232], fill=w, width=8)
    for i, t in enumerate(('本日の列車は', 'すべて運休です', '次の便 未定')): text(d, (500, 380 + i * 170), t, font('maru', 122), w, maxw=880)
    text(d, (500, 940), '荷物を置いて', font('maru', 104), w); text(d, (500, 1070), '検問所へ', font('maru', 128), (226, 150, 130, 235)); erode(im, 91, 0.16, 5)
@reg(600, 660)
def dr_vest(im, d):
    for x in (120, 430): d.rectangle([x, 0, x + 50, 659], fill=(196, 200, 196, 255)); d.rectangle([x - 14, 0, x, 659], fill=(204, 206, 40, 255)); d.rectangle([x + 50, 0, x + 64, 659], fill=(204, 206, 40, 255))
    for y in (300, 480): d.rectangle([0, y, 599, y + 52], fill=(196, 200, 196, 255)); d.rectangle([0, y - 14, 599, y], fill=(204, 206, 40, 255)); d.rectangle([0, y + 52, 599, y + 66], fill=(204, 206, 40, 255))
    text(d, (300, 220), '第七物流', font('jp', 72), (28, 30, 34, 255)); erode(im, 93, 0.10)

@reg(880, 280)
def dr_kb(im, d):
    d.rectangle([0, 0, 879, 279], fill=(22, 23, 25, 255)); R = random.Random(2)
    for j in range(6):
        x = 12
        while x < 640: w = 38 if j not in (4, 5) or x < 40 or x > 560 else (38 if j == 4 else R.choice((52, 250))); w = min(w, 640 - x); d.rounded_rectangle([x, 12 + j * 44, x + w, 12 + j * 44 + 36], 5, fill=(48, 49, 52, 255), outline=(12, 12, 13, 255)); d.rectangle([x + 6, 18 + j * 44, x + 13, 25 + j * 44], fill=(150, 152, 154, 255)); x += w + 5
    for j in range(5):
        for i in range(4): x = 690 + i * 44; y = 56 + j * 44; d.rounded_rectangle([x, y, x + 38, y + 36], 5, fill=(48, 49, 52, 255), outline=(12, 12, 13, 255)); d.rectangle([x + 8, y + 8, x + 15, y + 17], fill=(150, 152, 154, 255))

# ---- what the fire left of a town bus (side view 10.9 x 2.7 m, 5 mm per px): paint low down, ash above, soot plumes over the windows
def _cloud(w, h, n, seed, octs=5):
    r = random.Random(seed); acc = Image.new('L', (w, h), 0); amp = 0.55
    for o in range(octs): a, b = max(2, int(n * 2 ** o)), max(2, int(n * 2 ** o * h / w)); s = Image.new('L', (a, b)); s.putdata([r.randrange(256) for _ in range(a * b)]); acc = ImageChops.add(acc, s.resize((w, h), Image.BICUBIC).point(lambda v, m=amp: int(v * m))); amp *= 0.5
    return acc
def _busburn(im, d, seed):
    W, H = im.size; st = lambda q, a, b: q.point(lambda v: 0 if v <= a else 255 if v >= b else int(255 * (v - a) / (b - a))); g = Image.new('L', (1, H)); g.putdata([int(255 * min(1, max(0, (y / H - 0.40) * 1.9))) for y in range(H)]); g = g.resize((W, H)); n = _cloud(W, H, 7, seed)
    ash = Image.new('RGBA', (W, H), (150, 138, 124, 0)); up = Image.new('L', (1, H)); up.putdata([int(255 * max(0, 1 - y / H * 1.5)) for y in range(H)]); ash.putalpha(ImageChops.multiply(st(_cloud(W, H, 11, seed + 1), 120, 190), up.resize((W, H))).point(lambda v: int(v * 0.62))); im.alpha_composite(ash)
    paint = Image.new('RGBA', (W, H), (196, 184, 152, 255)); e = ImageDraw.Draw(paint); e.rectangle([0, int(H * 0.60), W, int(H * 0.70)], fill=(34, 74, 116, 255)); e.rectangle([0, int(H * 0.72), W, int(H * 0.735)], fill=(34, 74, 116, 255)); text(e, (W * 0.60, H * 0.80), '灰域バス', font('jp', 100), (34, 74, 116, 255)); text(e, (W * 0.60, H * 0.935), '第七物流 ― 灰浦港', font('jp6', 40), (60, 60, 58, 255))
    m = st(ImageChops.add(n, g, 2), 122, 128); blis = ImageChops.subtract(m.filter(ImageFilter.MaxFilter(9)), m); dk = Image.new('RGBA', (W, H), (30, 22, 17, 255)); dk.putalpha(blis.point(lambda v: int(v * 0.8))); im.alpha_composite(dk); sc = _cloud(W, H, 30, seed + 2); tone = Image.new('RGBA', (W, H), (70, 52, 36, 255)); paint = Image.composite(tone, paint, st(sc, 118, 200).point(lambda v: int(v * 0.75))); paint.putalpha(ImageChops.multiply(m, st(sc, 60, 78))); im.alpha_composite(paint)
    R = random.Random(seed); so = Image.new('L', (W, H), 0); q = ImageDraw.Draw(so)
    for i in range(9): x = int(W * (0.03 + 0.099 * i) + 98); y0 = int(H * (1 - (2.37 - 0.2) / 2.7)); [q.ellipse([x - 78 - k * 3 + R.randrange(-8, 8), y0 - k * 11 - 18, x + 78 + k * 3 + R.randrange(-8, 8), y0 - k * 11 + 22], fill=max(0, 210 - k * 26)) for k in range(7, -1, -1)]
    s_ = Image.new('RGBA', (W, H), (13, 11, 10, 255)); s_.putalpha(ImageChops.multiply(so.filter(ImageFilter.GaussianBlur(12)), st(_cloud(W, H, 20, seed + 3), 40, 120))); im.alpha_composite(s_)
for _i in range(2): REG[f'busburn{_i}'] = (lambda im, d, k=_i: _busburn(im, d, 71 + k * 9), 2180, 540)

# ---- pallet loads under stretch film (1 px = 1 mm)
def _film(im, d, W, H, cols, rows, seed, kind='carton', top=False):
    R = random.Random(seed); cw, ch = W / cols, H / rows; q = Image.new('RGBA', (W, H), (14, 11, 8, 255)); e = ImageDraw.Draw(q)
    for j in range(rows):
        for i in range(cols):
            k = R.uniform(0.86, 1.06); x0, y0 = i * cw + R.uniform(1, 6), j * ch + R.uniform(1, 5); x1, y1 = (i + 1) * cw - R.uniform(1, 6), (j + 1) * ch - R.uniform(1, 4)
            if kind == 'carton':
                e.rectangle([x0, y0, x1, y1], fill=tuple(int(v * k) for v in (150, 108, 66)) + (255,)); m = (x0 + x1) / 2
                if top: e.rectangle([m - 26, y0, m + 26, y1], fill=tuple(int(v * k) for v in (176, 140, 90)) + (255,))
                else:
                    e.rectangle([x0, y0, x1, y0 + 9], fill=tuple(int(v * k) for v in (118, 84, 50)) + (255,)); ink = (58, 38, 24, 255); text(e, (m, y0 + ch * 0.36), R.choice(('灰浦製紙', '第七物流', '救援物資', '救援物資')), font('jp', int(ch * 0.20)), ink, maxw=cw * 0.7); text(e, (m, y0 + ch * 0.62), R.choice(('取扱注意', '天地無用', '水濡れ厳禁')), font('jp6', int(ch * 0.12)), ink)
                    for s in (0, 1): ax = x1 - 74 + s * 30; ay = y1 - 22; e.polygon([(ax, ay - 40), (ax + 12, ay - 24), (ax + 4, ay - 24), (ax + 4, ay), (ax - 4, ay), (ax - 4, ay - 24), (ax - 12, ay - 24)], fill=ink)
            else:
                e.rectangle([x0, y0, x1, y1], fill=tuple(int(v * k) for v in (196, 198, 192)) + (255,)); m = (x0 + x1) / 2
                if not top: e.rectangle([x0, y0 + ch * 0.60, x1, y0 + ch * 0.88], fill=tuple(int(v * k) for v in (32, 84, 140)) + (255,)); text(e, (m, y0 + ch * 0.33), '飲料水 2L×6', font('jp', int(ch * 0.24)), (28, 60, 112, 255), maxw=cw * 0.84); text(e, (m, y0 + ch * 0.74), '災害備蓄', font('jp6', int(ch * 0.20)), (220, 226, 230, 255))
    q = q.filter(ImageFilter.GaussianBlur(2.0)); n = 14; hz = Image.new('L', (n, n)); hz.putdata([R.randrange(256) for _ in range(n * n)]); hz = hz.resize((W, H), Image.BICUBIC); milk = Image.new('RGBA', (W, H), (190, 197, 200, 255)); q = Image.composite(milk, q, hz.point(lambda v: int(26 + max(0, v - 70) * 0.42)))
    ov = Image.new('L', (W, H), 0); o = ImageDraw.Draw(ov); y = R.uniform(-30, 30)
    while y < H and not top: t = R.uniform(-16, 16); o.polygon([(0, y), (W, y + t), (W, y + t + R.uniform(18, 46)), (0, y + R.uniform(18, 46))], fill=34); o.line([(0, y), (W, y + t)], fill=120, width=3); y += R.uniform(70, 150)
    for _ in range(300 if not top else 170):
        x, y, L, a = R.uniform(-80, W), R.uniform(0, H), R.uniform(50, 480), R.gauss(0, 0.13) if not top else R.uniform(0, 3.14); o.line([(x, y), (x + L * math.cos(a), y + L * math.sin(a))], fill=R.randrange(26, 120), width=R.choice((1, 1, 2, 3)))
    for cx, s in ((0, 1), (W, -1)):
        for _ in range(46 if not top else 14): y = R.uniform(0, H); L = R.uniform(30, 200); o.line([(cx, y), (cx + s * L, y + R.gauss(0, 34))], fill=R.randrange(50, 150), width=R.choice((1, 2, 2)))
    q = Image.composite(Image.new('RGBA', (W, H), (226, 232, 234, 255)), q, ov.filter(ImageFilter.GaussianBlur(1.1)))
    if not top and cols == 2 and W > 1000:                                                  # shipping label stuck on the film
        lb = Image.new('RGBA', (230, 160), (226, 224, 214, 255)); g = ImageDraw.Draw(lb); text(g, (10, 24), '灰域運輸', font('jp', 30), INK, 'lm'); lines(g, 10, 48, 200, 3, seed, 15, INK, 5); x = 12
        while x < 214: w = R.choice((2, 2, 3, 5)); g.rectangle([x, 100, x + w, 148], fill=INK); x += w + R.choice((2, 3, 4))
        lb = lb.rotate(R.uniform(-4, 4), expand=True, resample=Image.BICUBIC); q.alpha_composite(lb, (int(W * 0.60), int(H * 0.44)))
    im.paste(q, (0, 0))
for _n, _a in {'fl_a': (1104, 750, 2, 2, 3), 'fl_as': (904, 750, 2, 2, 4), 'fl_at': (1090, 890, 2, 2, 5, 'carton', True), 'fl_b': (1104, 750, 3, 4, 6, 'water'), 'fl_bs': (904, 750, 2, 4, 7, 'water'), 'fl_bt': (1090, 890, 3, 2, 8, 'water', True)}.items(): REG[_n] = (lambda im, d, a=_a: _film(im, d, *a), _a[0], _a[1])

# ---- space base containers (all lettering invented for the game)
NAVY, TEAL, ORG, DG = (22, 62, 130, 255), (12, 118, 112, 255), (206, 92, 18, 255), (40, 44, 50, 255)
@reg(620, 300)
def sp_tag(im, d):
    d.rectangle([3, 3, 616, 296], fill=(232, 232, 226, 255), outline=DG, width=5); d.rectangle([3, 3, 616, 58], fill=NAVY); text(d, (310, 32), 'CARGO TRANSFER  貨物票', font('jp6', 36), (236, 238, 240, 255)); text(d, (22, 100), 'MARE CINERIS BASE  L-07', font('dina', 46), DG, 'lm'); text(d, (22, 156), '補給品 第3区画 / MASS 48.2 kg', font('jp6', 34), DG, 'lm'); R = random.Random(9); x = 22
    while x < 590: w = R.choice((3, 3, 5, 8)); d.rectangle([x, 196, x + w, 276], fill=DG); x += w + R.choice((3, 5, 7))
@reg(900, 150)
def sp_crate(im, d): text(d, (20, 78), '第3区画 補給', font('jp', 100), NAVY, 'lm'); text(d, (790, 78), 'L-07', font('dina', 88), NAVY); erode(im, 91, 0.06)
@reg(420, 170)
def sp_arms(im, d): d.rounded_rectangle([3, 3, 416, 166], 10, fill=ORG); text(d, (210, 56), '保安装備', font('jp', 64), (24, 22, 20, 255)); text(d, (210, 126), 'SECURITY USE ONLY', font('din', 48), (24, 22, 20, 255)); erode(im, 93, 0.05)
@reg(1000, 200)
def sp_guard(im, d): y = (226, 190, 60, 255); text(d, (20, 70), '基地警備隊', font('jp', 112), y, 'lm'); text(d, (22, 160), 'BASE SECURITY   KIT 04', font('dina', 60), y, 'lm'); erode(im, 95, 0.10)
def _spl(im, d, a, b): d.rectangle([0, 0, 399, 159], fill=(236, 238, 238, 255)); d.rectangle([0, 0, 24, 159], fill=NAVY); text(d, (210, 60), a, font('jp6', 56), DG, maxw=350); text(d, (210, 122), b, font('cour', 34), DG)
for _i, (_a, _b) in enumerate((('運用記録', 'OPS LOG'), ('船外活動', 'EVA'), ('試料台帳', 'SAMPLE'), ('保守手順', 'MAINT'))): REG[f'sp_file{_i}'] = (lambda im, d, a=_a, b=_b: _spl(im, d, a, b), 400, 160)
@reg(300, 90)
def sp_unit(im, d): text(d, (150, 28), 'DATA UNIT', font('dina', 40), (190, 196, 200, 255)); text(d, (150, 68), 'DU-2210-B', font('cour', 32), (190, 196, 200, 255))
@reg(360, 480)
def sp_keys(im, d):
    d.rounded_rectangle([0, 0, 359, 479], 20, fill=(22, 24, 27, 255)); d.rectangle([34, 30, 326, 104], fill=(14, 34, 26, 255)); text(d, (180, 68), 'LOCKED', font('cour', 50), (90, 230, 150, 255))
    for i, k in enumerate(('1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'E')): x, y = 34 + (i % 3) * 102, 126 + (i // 3) * 86; d.rounded_rectangle([x, y, x + 88, y + 74], 10, fill=(60, 64, 70, 255)); text(d, (x + 44, y + 38), k, font('dina', 46), (226, 228, 230, 255))
@reg(560, 150)
def sp_tool(im, d): text(d, (280, 50), '船外工具 A', font('jp', 72), (28, 26, 24, 255)); text(d, (280, 114), 'EVA TOOL SET', font('dina', 50), (28, 26, 24, 255)); erode(im, 97, 0.08)
@reg(300, 300)
def sp_med(im, d): d.ellipse([6, 6, 294, 294], fill=(236, 240, 238, 255), outline=(18, 122, 66, 255), width=16); text(d, (150, 154), '医', font('jp', 176), (18, 122, 66, 255))

# ---- jacket pattern: 3.0 m x 0.8 m, 1200 px/m. Front sheet centred on x = 0.75 m, back sheet on x = 2.25 m (same outline as props_loot.jacket()).
def _jacket(kind, sp=False):
    """sp: the crew jacket of the space base (blue cloth; grey yoke, orange cuffs, reflective tape)."""
    from PIL import ImageDraw as ID
    S = 1200; W, H = int(3.0 * S), int(0.8 * S); col = kind == 'c'
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)) if col else Image.new('L', (W, H), 128); d = ID.Draw(im)
    X = lambda cx, x: (cx + x) * S
    Y = lambda y: H - (y + 0.02) * S
    SEAM, ST, DK = ((14, 20, 32, 225), (150, 172, 200, 235), (20, 24, 32, 255)) if sp else ((14, 15, 12, 225), (168, 160, 128, 235), (26, 27, 22, 255))
    GREY, ORNG, TAPE = (178, 183, 184, 240), (206, 88, 22, 245), (204, 208, 206, 255)
    def seam(cx, pts, off=0.006, stitch=True):
        q = [(X(cx, x), Y(y)) for x, y in pts]
        if col:
            d.line(q, fill=SEAM, width=3)
            if stitch:
                for s in ((1, 2) if stitch == 2 else (1,)):
                    for (x0, y0), (x1, y1) in zip(q, q[1:]):
                        L = math.hypot(x1 - x0, y1 - y0) or 1; nx, ny = -(y1 - y0) / L * off * S * s, (x1 - x0) / L * off * S * s; t = 0
                        while t < L - 4: a, b = t / L, min(1, (t + 4) / L); d.line([(x0 + (x1 - x0) * a + nx, y0 + (y1 - y0) * a + ny), (x0 + (x1 - x0) * b + nx, y0 + (y1 - y0) * b + ny)], fill=ST, width=2); t += 7
        else: d.line(q, fill=40, width=7)
    def panel(cx, x0, y0, x1, y1, r=8):
        b = [X(cx, x0), Y(y1), X(cx, x1), Y(y0)]
        if col: d.rounded_rectangle(b, r, fill=(0, 0, 0, 34), outline=SEAM, width=3); seam(cx, [(x0 + .005, y0 + .005), (x1 - .005, y0 + .005), (x1 - .005, y1 - .005), (x0 + .005, y1 - .005), (x0 + .005, y0 + .005)], 0)
        else: d.rounded_rectangle(b, r, fill=205)
    def snap(cx, x, y, r=0.0065):
        b = [X(cx, x) - r * S, Y(y) - r * S, X(cx, x) + r * S, Y(y) + r * S]
        if col: d.ellipse(b, fill=(40, 38, 32, 255), outline=(96, 90, 74, 255), width=2); d.ellipse([b[0] + 4, b[1] + 3, b[0] + 9, b[1] + 8], fill=(150, 142, 120, 255))
        else: d.ellipse(b, fill=255)
    for cx, front in ((0.75, True), (2.25, False)):
        band = lambda x0, y0, x1, y1: (d.rectangle([X(cx, x0), Y(y1), X(cx, x1), Y(y0)], fill=(0, 0, 0, 60)) if col else None)
        if sp:
            P_ = lambda q: [(X(cx, x), Y(y)) for x, y in q]
            arm = lambda sx, t, w: (sx * (.285 + .574 * t + .819 * w), .42 - .819 * t + .574 * w)
            sl = lambda sx, t0, t1, c, g: d.polygon(P_([arm(sx, t0, -.02), arm(sx, t1, -.02), arm(sx, t1, .20), arm(sx, t0, .20)]), fill=c if col else g)
            y0 = .555 if front else .53; d.polygon(P_([(-.30, y0), (0, .575 if front else .515), (.30, y0), (.30, .74), (-.30, .74)]), fill=GREY if col else 150)
            for sx in (1, -1):
                d.polygon(P_([(sx * .225, .70), (sx * .240, .53), (sx * .40, .53), (sx * .40, .70)]), fill=GREY if col else 150); d.line(P_([(sx * .24, y0 - .004), (0, (.575 if front else .515) - .004)]), fill=ORNG if col else 190, width=11)
                sl(sx, .385, .47, ORNG, 128); sl(sx, .245, .290, TAPE, 185); sl(sx, .180, .192, ORNG, 160)
            for a, b, c, g in ((.315, .360, TAPE, 185), (.300, .310, ORNG, 160)): d.rectangle([X(cx, -.30), Y(b), X(cx, .30), Y(a)], fill=c if col else g)
            if col:                                                                                    # weave of the tape
                for k in range(-60, 61): d.line(P_([(k * .005, .315), (k * .005 + .010, .360)]), fill=(150, 156, 158, 150), width=1); d.line(P_([(k * .005 + .010, .315), (k * .005, .360)]), fill=(150, 156, 158, 150), width=1)
                for q in (.316, .359): d.line(P_([(-.30, q), (.30, q)]), fill=(120, 124, 126, 255), width=2)
            d.polygon(P_([(-.11, .700), (.11, .700), (.11, .79), (-.11, .79)]), fill=DK if col else 140)
        band(-.29, -.02, .29, .05); seam(cx, [(-.29, .05), (.29, .05)], stitch=2)                      # hem
        for sx in (1, -1):
            seam(cx, [(sx * .285, .42), (sx * .245, .52), (sx * .232, .60), (sx * .225, .66)], 0.006 * sx, 2)      # armhole
            dx, dy = .574, -.819                                                                      # cuffs, elbow seam
            for t0, w in ((.44 - .055, 1), (.20, 0)):
                a = (sx * (.285 + dx * t0), .42 + dy * t0); b = (sx * (.285 + dx * t0 + .819 * .19), .42 + dy * t0 + .574 * .19)
                if w: seam(cx, [a, b], stitch=2)
            for k in range(26):                                                                        # ribbed cuff
                if col: t = .392 + k * .0022; a = (sx * (.285 + dx * t), .42 + dy * t); b = (sx * (.285 + dx * t + .819 * .16), .42 + dy * t + .574 * .16); d.line([(X(cx, a[0]), Y(a[1])), (X(cx, b[0]), Y(b[1]))], fill=(0, 0, 0, (34 if sp else 70) if k % 2 else (0 if sp else 20)), width=2)
        if front:
            seam(cx, [(-.24, .555), (0, .575), (.24, .555)], stitch=2)
            if col: d.rectangle([X(cx, -.006), Y(.76), X(cx, .006), Y(.0)], fill=DK)
            for k in range(190):                                                                       # zip teeth
                y = .005 + k * .0039
                if col: d.rectangle([X(cx, -.0042 if k % 2 else -.0004), Y(y) - 2, X(cx, .0004 if k % 2 else .0042), Y(y) + 1], fill=(150, 140, 110, 255))
            for s in (1, -1): seam(cx, [(s * .032, .0), (s * .032, .72)], 0.005 * s, 2)
            for s in (1, -1):
                panel(cx, s * .075 if s > 0 else -.205, .395, .205 if s > 0 else -.075, .525); panel(cx, s * .070 if s > 0 else -.210, .490, .210 if s > 0 else -.070, .540, 6); snap(cx, s * .14, .502)
                seam(cx, [(s * .10, .10), (s * .185, .25)], stitch=2); seam(cx, [(s * .118, .092), (s * .203, .242)], stitch=False)
            if col:
                d.rectangle([X(cx, .080), Y(.572), X(cx, .200), Y(.545)], fill=(24, 26, 22, 255), outline=(120, 116, 96, 255), width=2); text(d, (X(cx, .14), Y(.5585)), '船外活動班' if sp else '第七物流', font('jp6', 24), (214, 218, 220, 255) if sp else (206, 200, 172, 255))
            else: d.rectangle([X(cx, .080), Y(.572), X(cx, .200), Y(.545)], fill=200)
            if sp:                                                                                     # round patch: a moon over a ridge
                c = (X(cx, -.140), Y(.618)); r = 42; e = lambda q, f: d.ellipse([c[0] - q, c[1] - q, c[0] + q, c[1] + q], fill=f)
                if col: e(r, (222, 170, 60, 255)); e(r - 4, (22, 38, 72, 255)); d.ellipse([c[0] - 20, c[1] - 28, c[0] + 12, c[1] + 4], fill=(226, 230, 228, 255)); d.ellipse([c[0] - 10, c[1] - 32, c[0] + 20, c[1] - 2], fill=(22, 38, 72, 255)); d.polygon([(c[0] - 34, c[1] + 16), (c[0] - 12, c[1] + 2), (c[0] + 2, c[1] + 12), (c[0] + 16, c[1] + 4), (c[0] + 34, c[1] + 16), (c[0] + 20, c[1] + 32), (c[0] - 20, c[1] + 32)], fill=(150, 158, 166, 255))
                else: e(r, 215)
        else:
            seam(cx, [(-.25, .53), (0, .515), (.25, .53)], stitch=2); seam(cx, [(-.09, .05), (-.10, .52)]); seam(cx, [(.09, .05), (.10, .52)])
            if col:
                w = Image.new('RGBA', (W, H), (0, 0, 0, 0)); q = ID.Draw(w); [text(q, (X(cx, 0), Y(y_ + (.03 if sp else 0))), t_, font(*f_), (222, 226, 226, 240) if sp else (214, 208, 186, 235)) for y_, t_, f_ in (((.42, '灰ノ海基地', ('jp', 70)), (.362, 'MARE CINERIS  EVA', ('din', 44))) if sp else ((.42, '第七物流センター', ('jp', 58)), (.375, 'HAIIKI LOGISTICS No.7', ('din', 40))))]; erode(w, 41, 0.22); im.alpha_composite(w)
        seam(cx, [(-.09, .695), (.09, .695)], stitch=2)
    if not col: im = im.filter(ImageFilter.GaussianBlur(1.6)).convert('RGB')
    im.save(os.path.join(OUT, ('jacketsp_' if sp else 'jacket_') + kind + '.png'))

def _tubes(kind):
    """Lining of the crew jacket: thin water tubes run up and down the body and along the sleeves (same pattern sheet)."""
    from PIL import ImageDraw as ID
    S = 1200; W, H = int(3.0 * S), int(0.8 * S); col = kind == 'c'; im = Image.new('RGBA', (W, H), (0, 0, 0, 0)) if col else Image.new('L', (W, H), 90); d = ID.Draw(im)
    def tube(q, tint=(206, 218, 226)):
        for w, c, g in ((13, (112, 118, 120, 120), 110), (8, (*tint, 255), 190), (3, (250, 252, 252, 255), 255)): d.line(q, fill=c if col else g, width=w, joint='curve')
    for cx in (0.75, 2.25):
        P_ = lambda x, y: ((cx + x) * S, H - (y + 0.02) * S)
        xs = [-.276 + i * .0212 for i in range(27)]
        for i, x in enumerate(xs):
            top = .60 - .10 * max(0, abs(x) - .10) - (.0 if i % 4 in (1, 2) else .012); tube([P_(x, .045 + (0 if i % 4 in (0, 1) else .012)), P_(x, top)], (150, 190, 226) if i % 9 == 0 else (206, 218, 226))
            if i + 1 < len(xs): a = [(x + .0106 - .0106 * math.cos(math.pi * k / 8), (top if i % 2 else .045) + (.0106 if i % 2 else -.0106) * math.sin(math.pi * k / 8)) for k in range(9)]; tube([P_(*q) for q in a])
        for sx in (1, -1):
            for j in range(8): w = .012 + j * .0205; tube([P_(sx * (.285 + .574 * t + .819 * w), .42 - .819 * t + .574 * w) for t in (-.05, .37 - .01 * (j % 2))])
        if col:
            for y in (.12, .24, .36, .48):                                                             # cloth loops that hold the tubes
                for x in xs: d.rectangle([P_(x - .005, y + .004)[0], P_(x, y + .004)[1], P_(x + .005, y)[0], P_(x, y - .004)[1]], fill=(226, 226, 220, 255))
    if not col: im = im.filter(ImageFilter.GaussianBlur(1.6)).convert('RGB')
    im.save(os.path.join(OUT, 'jackettb_' + kind + '.png'))

@reg(480, 320)
def dr_arch(im, d):
    d.rectangle([0, 0, 479, 319], fill=(226, 222, 206, 255)); d.rectangle([10, 10, 469, 309], outline=(60, 60, 64, 255), width=4); text(d, (240, 74), '入出庫伝票', font('jp', 68), INK); d.line([20, 128, 460, 128], fill=(60, 60, 64, 255), width=3); text(d, (240, 170), '第七物流 管理課', font('jp6', 40), INK); text(d, (240, 226), '保存 五年', font('jp6', 40), (150, 40, 32, 255)); text(d, (240, 280), 'No. 7-0412', font('din', 40), INK)
@reg(1040, 110)
def dr_gunno(im, d): d.rectangle([0, 0, 1039, 109], fill=(44, 52, 34, 255)); text(d, (92, 56), '小銃', font('jp', 56), (206, 196, 140, 255)); [text(d, (232 + i * 104, 56), str(i + 1), font('dina', 62), (206, 196, 140, 255)) for i in range(8)]; erode(im, 91, 0.15)
@reg(820, 560)
def dr_news(im, d):
    d.rectangle([0, 0, 819, 559], fill=(206, 200, 182, 255)); d.rectangle([700, 16, 804, 210], outline=INK, width=4); [text(d, (752, 44 + i * 46), c, font('jp', 42), INK) for i, c in enumerate('灰域日報')]
    d.rectangle([16, 16, 684, 118], fill=(34, 34, 36, 255)); text(d, (350, 68), '第七区 今夜閉鎖', font('jp', 78), (226, 222, 208, 255)); d.rectangle([330, 140, 684, 370], fill=(120, 118, 110, 255)); d.polygon([(330, 370), (330, 290), (420, 230), (520, 290), (600, 250), (684, 300), (684, 370)], fill=(70, 70, 68, 255)); text(d, (170, 170), '住民 北へ', font('jp', 52), INK)
    for i in range(9): lines(d, 24 + i * 32 % 290, 210 + (i % 3) * 112, 270, 5, i, 18, (92, 92, 92, 255), 4)
    for i in range(4): lines(d, 340, 392 + i * 38, 440, 2, 40 + i, 18, (92, 92, 92, 255), 4)

RACK = ['srv2', 'srv2', 'gap', 'srv1', 'srv1', 'srv1', 'gap', 'ups', 'gap', 'srv2', 'patch', 'sw', 'patch', 'sw', 'gap', 'srv1', 'gap3', 'patch', 'sw', 'gap', 'srv2', 'srv2', 'gap', 'srv1', 'srv1', 'gap', 'patch', 'sw', 'gap3', 'srv1']   # bottom to top; units of 44.5 mm (props_dress.py srvrack uses the same list)
@reg(640, 2352)
def dr_rack(im, d):
    """Fronts of the units in a 19-inch rack: 0.516 x 1.897 m from y = 0.10."""
    S = 640 / 0.516; U = 0.0445 * S; y = 2352.0; R = random.Random(5); lab = font('dina', 17)
    for k, t in enumerate(RACK):
        n = {'srv2': 2, 'ups': 4, 'gap3': 3}.get(t, 1); y1 = y; y0 = y - U * n; y = y0; b = lambda a0, b0, a1, b1, c, r=0: d.rounded_rectangle([a0, b0, a1, b1], r, fill=c)
        if t[:3] == 'gap': b(0, y0, 640, y1, (30, 31, 33, 255)); [d.line([R.uniform(20, 620), y0, R.uniform(20, 620), y1], fill=c, width=6) for c in ((40, 66, 120, 255), (150, 118, 30, 255), (140, 140, 138, 255))]; continue
        light = t in ('srv1', 'ups') or k % 5 == 1; f = (176, 178, 174, 255) if light else (92, 96, 100, 255); dk = (38, 40, 43, 255); b(0, y0 + 1, 640, y1 - 1, f); d.line([0, y0 + 2, 640, y0 + 2], fill=(222, 222, 218, 255) if light else (140, 144, 148, 255), width=2); d.line([0, y1 - 3, 640, y1 - 3], fill=(60, 62, 64, 255), width=3)
        for x in (4, 612): b(x, y0 + 5, x + 24, y1 - 6, (150, 152, 150, 255) if light else (70, 73, 77, 255), 3); [d.ellipse([x + 7, q - 5, x + 17, q + 5], fill=(214, 214, 208, 255), outline=dk) for q in ((y0 + y1) / 2,)]
        if t in ('srv1', 'srv2'):
            rows = n; hh = (y1 - y0 - 12) / rows
            for r in range(rows):
                for i in range(8):
                    x = 40 + i * 54; q = y0 + 6 + r * hh; b(x, q, x + 50, q + hh - 5, dk, 3); b(x + 3, q + 3, x + 12, q + hh - 8, (150, 40, 36, 255) if (i + r + k) % 7 == 0 else (120, 124, 128, 255), 2); [d.line([x + 16, q + 8 + j * 7, x + 46, q + 8 + j * 7], fill=(82, 86, 90, 255), width=2) for j in range(int((hh - 16) / 7) + 1)]
            b(478, y0 + 7, 604, y1 - 8, (52, 55, 58, 255), 3); d.ellipse([486, y0 + 14, 502, y0 + 30], fill=(190, 192, 190, 255)); [d.rectangle([512 + i * 17, y0 + 18, 518 + i * 17, y0 + 24], fill=((60, 230, 110, 255), (60, 230, 110, 255), (255, 160, 40, 255), (60, 230, 110, 255))[(i + k) % 4]) for i in range(4)]
            d.rectangle([500, y1 - 24, 594, y1 - 12], fill=(226, 224, 210, 255)); d.text((504, y1 - 26), f'SV-{k + 1:02d}', font=font('dina', 13), fill=(30, 30, 34, 255))
        elif t == 'ups':
            b(44, y0 + 26, 330, y1 - 26, (112, 115, 114, 255), 4); [d.line([56, y0 + 40 + i * 12, 318, y0 + 40 + i * 12], fill=dk, width=5) for i in range(int((y1 - y0 - 80) / 12) + 1)]; b(372, y0 + 34, 560, y0 + 120, dk, 4); b(382, y0 + 44, 550, y0 + 110, (28, 84, 66, 255), 2); d.text((392, y0 + 50), 'BATT 34%', font=font('dina', 26), fill=(120, 240, 190, 255)); d.text((392, y0 + 80), 'LOAD LOW', font=font('dina', 20), fill=(120, 240, 190, 255)); [b(376 + i * 48, y0 + 136, 408 + i * 48, y0 + 156, (60, 62, 64, 255), 3) for i in range(4)]
        else:
            for i in range(24):
                x = 38 + i * 23.6; b(x, y0 + 12, x + 19, y0 + 32, (18, 19, 21, 255), 2); d.line([x + 3, y0 + 30, x + 16, y0 + 30], fill=(196, 170, 90, 255), width=2)
                if t == 'sw': d.rectangle([x + 4, y0 + 38, x + 9, y0 + 43], fill=(60, 230, 110, 255) if R.random() < 0.6 else (60, 66, 62, 255))
                else: d.rectangle([x, y0 + 37, x + 19, y0 + 47], fill=(222, 220, 206, 255))
    erode(im, 95, 0.04)


# ---- rooms of the old logistics zone (props_rooms.py)
@reg(1400, 640)
def rm_rail(im, d):
    d.rectangle([0, 0, 1399, 639], fill=(74, 84, 76, 255)); text(d, (700, 46), '第七貨物駅 線路表示盤', font('jp', 52), (226, 224, 208, 255)); W = (214, 214, 200, 255); Y = [170, 270, 370, 470]
    for i, y in enumerate(Y):
        d.line([(90 + i * 60, y), (1310 - i * 40, y)], fill=W, width=10); text(d, (60 + i * 60, y), str(i + 1), font('din', 58), (236, 200, 70, 255))
        if i: d.line([(150 + i * 60, y), (90 + i * 60, y - 100)], fill=W, width=10); d.line([(1240 - i * 40, y), (1310 - i * 40, y - 100)], fill=W, width=10)
        for k in range(5): x = 330 + k * 180; d.rectangle([x - 26, y - 13, x + 26, y + 13], fill=(30, 32, 30, 255), outline=(150, 152, 140, 255)); text(d, (x, y + 32), f'{i + 1}{k + 1}T', font('dina', 22), (200, 200, 186, 255))
    for x, t in ((130, '上り場内'), (1250, '下り場内'), (690, '入換信号')): d.rounded_rectangle([x - 74, 540, x + 74, 592], 6, fill=(28, 32, 30, 255)); text(d, (x, 566), t, font('jp6', 28), (230, 228, 214, 255))
@reg(900, 1100)
def rm_time(im, d):
    d.rectangle([0, 0, 899, 1099], fill=(232, 230, 218, 255)); d.rectangle([0, 0, 899, 130], fill=(30, 66, 104, 255)); text(d, (450, 66), '貨物列車 発着時刻表', font('jp', 62), (240, 240, 232, 255)); R = random.Random(5); names = ['灰浦港', '霧ヶ崎', '北山操車場', '中央倉庫', '東埠頭', '第二物流']
    for j, t in enumerate(('番線', '列車番号', '行先', '到着', '発車')): text(d, ((90, 260, 470, 660, 810)[j], 172), t, font('jp6', 34), (30, 30, 30, 255))
    for i in range(14):
        y = 228 + i * 58; d.line([(30, y - 29), (870, y - 29)], fill=(150, 148, 138, 255), width=2); h = 5 + i
        for x, t in ((90, str(1 + i % 4)), (260, str(R.randrange(3051, 5990))), (470, names[R.randrange(6)]), (660, f'{h}:{R.randrange(0, 59):02d}'), (810, f'{h}:{R.randrange(30, 59):02d}' if i % 5 else '運休')): text(d, (x, y), t, font('jp3', 34), (170, 30, 26, 255) if t == '運休' else (36, 36, 38, 255))
    d.line([(40, 1060), (860, 240)], fill=(176, 30, 24, 235), width=12); d.rectangle([250, 560, 650, 690], fill=(236, 234, 224, 255), outline=(176, 30, 24, 255), width=10); text(d, (450, 626), '全列車 運休', font('jp', 60), (176, 30, 24, 255))
@reg(1100, 1300)
def rm_notice(im, d):
    d.rectangle([0, 0, 1099, 1299], fill=(228, 226, 214, 255)); d.rectangle([0, 0, 1099, 190], fill=(150, 26, 22, 255)); text(d, (550, 96), '告  示', font('jp', 130), (240, 238, 228, 255))
    for i, t in enumerate(('この先 封鎖区域につき', '許可証のない者の通行を禁ずる', '', '一 検問所で停車し 灯火を消すこと', '一 身分証と許可証を提示すること', '一 荷物はすべて検査する', '一 係員の指示に従わない者は', '    拘束することがある')): text(d, (90, 290 + i * 92), t, font('jp' if i < 2 else 'jp6', 62 if i < 2 else 52), (34, 34, 36, 255), 'lm')
    text(d, (1010, 1120), '第七区封鎖隊 本部', font('jp', 58), (34, 34, 36, 255), 'rm'); d.ellipse([880, 1020, 1060, 1200], outline=(170, 30, 26, 220), width=9); text(d, (970, 1110), '封鎖隊印', font('min', 40), (170, 30, 26, 220))
@reg(600, 420)
def rm_hv(im, d): d.rectangle([0, 0, 599, 419], fill=(232, 230, 220, 255)); d.polygon([(130, 60), (240, 250), (20, 250)], fill=(228, 184, 30, 255), outline=(20, 20, 20, 255)); d.polygon([(140, 104), (106, 178), (130, 178), (116, 232), (162, 156), (136, 156), (152, 104)], fill=(20, 20, 20, 255)); text(d, (410, 110), '高電圧', font('jp', 104), (178, 28, 22, 255)); text(d, (410, 220), '危 険', font('jp', 104), (178, 28, 22, 255)); text(d, (300, 340), '6,600V 関係者以外 立入禁止', font('jp6', 40), (30, 30, 30, 255))
@reg(500, 700)
def rm_log(im, d):
    d.rectangle([0, 0, 499, 699], fill=(34, 58, 50, 255)); d.rectangle([70, 90, 430, 260], fill=(226, 222, 204, 255)); text(d, (250, 146), '運転日誌', font('jp', 70), (30, 30, 30, 255)); text(d, (250, 222), '第七貨物駅 信号所', font('jp3', 32), (30, 30, 30, 255))
@reg(420, 900)
def rm_smoke(im, d):
    R = random.Random(8); C = [(150, 34, 30), (226, 224, 214), (30, 58, 104), (40, 88, 60), (196, 160, 70), (70, 66, 62)]
    d.rectangle([0, 0, 419, 899], fill=(52, 50, 46, 255))
    for r in range(6):
        for c in range(7):
            if R.random() < 0.55: continue
            a = C[R.randrange(6)]; b = C[R.randrange(6)]; x, y = 10 + c * 58, 20 + r * 148; d.rectangle([x, y, x + 50, y + 104], fill=a + (255,)); d.rectangle([x, y + 34, x + 50, y + 62], fill=b + (255,)); text(d, (x + 25, y + 48), 'NAGI' if a[0] > 100 else 'SORA', font('dina', 17), (20, 20, 20, 255) if sum(b) > 380 else (230, 230, 220, 255))
        text(d, (210, 20 + r * 148 + 120), ' '.join(str(560 + R.randrange(0, 6) * 20) for _ in range(5)), font('dina', 20), (230, 220, 170, 255))
@reg(900, 640)
def rm_frame(im, d):
    d.rectangle([0, 0, 899, 639], fill=(222, 214, 192, 255)); d.rectangle([24, 24, 875, 615], outline=(120, 92, 40, 255), width=6); text(d, (450, 120), '感 謝 状', font('min', 92), (30, 28, 26, 255))
    for i, t in enumerate(('第七物流区画 殿', '貴区画は災害時の物資輸送において', '多大なる貢献をされました', 'よってここに深く感謝の意を表します')): text(d, (450, 240 + i * 68), t, font('min', 40), (40, 36, 32, 255))
    text(d, (770, 560), '灰域復興協会', font('min', 36), (40, 36, 32, 255), 'rm'); d.rectangle([790, 520, 850, 584], outline=(170, 30, 26, 230), width=6)

# ---- the research station (props_lab.py)
def _vend(im, d, bg, brand, sub, seed):
    R = random.Random(seed); d.rectangle([0, 0, 699, 1399], fill=bg + (255,)); d.rectangle([36, 36, 663, 850], fill=(206, 210, 204, 255)); C = [(150, 34, 30), (30, 70, 120), (214, 208, 190), (52, 104, 62), (190, 140, 40), (60, 44, 34)]
    for r in range(3):
        d.rectangle([36, 296 + r * 272, 663, 312 + r * 272], fill=(150, 154, 150, 255))
        for c in range(8):
            x, y, a = 54 + c * 76, 84 + r * 272, C[R.randrange(6)]
            if R.random() > 0.14: d.rounded_rectangle([x, y, x + 56, y + 200], 12, fill=a + (255,)); d.rectangle([x, y + 66, x + 56, y + 128], fill=C[R.randrange(6)] + (255,)); d.rectangle([x + 8, y - 6, x + 48, y + 6], fill=(190, 192, 190, 255))
            sold = R.random() < 0.6; d.rounded_rectangle([x, y + 236, x + 56, y + 260], 5, fill=(170, 40, 30, 255) if sold else (44, 48, 48, 255)); text(d, (x + 28, y + 222), '130', font('dina', 20), (30, 30, 30, 255))
    text(d, (350, 960), brand, font('jp', 120), (236, 232, 220, 255)); text(d, (350, 1056), sub, font('dina', 52), (236, 232, 220, 255)); erode(im, seed, 0.05)
@reg(700, 1400)
def lb_vend_a(im, d): _vend(im, d, (128, 30, 26), '白峰珈琲', 'SHIRAMINE COFFEE', 401)
@reg(700, 1400)
def lb_vend_b(im, d): _vend(im, d, (36, 70, 104), '北水', 'KITAMIZU  SOFT DRINKS', 402)
@reg(700, 300)
def lb_gen(im, d): d.rectangle([0, 0, 699, 299], fill=(224, 222, 208, 255)); d.rectangle([10, 10, 689, 289], outline=(30, 32, 30, 255), width=6); text(d, (350, 82), '非常用発電機', font('jp', 92), (30, 32, 30, 255)); text(d, (350, 176), '500 kVA   6.6 kV   50 Hz', font('dina', 52), (30, 32, 30, 255)); text(d, (350, 244), '軽油  月例運転 毎月十五日', font('jp6', 40), (150, 30, 24, 255)); erode(im, 403, 0.05)
@reg(500, 260)
def lb_hood(im, d): d.rectangle([0, 0, 499, 259], fill=(228, 230, 224, 255)); text(d, (250, 60), '局所排気装置', font('jp', 62), (24, 90, 70, 255)); text(d, (250, 134), '前面扉は作業時 20cm 以下', font('jp6', 34), (40, 40, 40, 255)); text(d, (250, 200), '排気停止中 使用禁止', font('jp', 42), (170, 30, 24, 255))
@reg(500, 220)
def lb_spec(im, d): d.rectangle([0, 0, 499, 219], fill=(232, 230, 214, 255)); text(d, (250, 58), '検体 K-07', font('jp', 72), (30, 34, 34, 255)); text(d, (250, 130), 'KEEP BELOW  4\u00b0C', font('dina', 46), (30, 34, 34, 255)); text(d, (250, 184), '開封厳禁', font('jp', 40), (170, 30, 24, 255))
@reg(900, 420)
def lb_radio(im, d):
    d.rectangle([0, 0, 899, 419], fill=(28, 34, 32, 255)); R = random.Random(404)
    for i in range(3): d.ellipse([40 + i * 170, 40, 180 + i * 170, 180], fill=(214, 208, 184, 255)); [d.line([(110 + i * 170 + 62 * math.cos(a), 118 - 62 * math.sin(a)), (110 + i * 170 + 50 * math.cos(a), 118 - 50 * math.sin(a))], fill=(30, 30, 30, 255), width=3) for a in [0.5 + k * 0.27 for k in range(9)]]; d.line([(110 + i * 170, 128), (110 + i * 170 - 30 + i * 22, 72)], fill=(160, 30, 24, 255), width=4); text(d, (110 + i * 170, 154), ('出力', '反射', '電圧')[i], font('jp6', 22), (30, 30, 30, 255))
    d.rectangle([560, 40, 860, 180], fill=(16, 20, 18, 255), outline=(120, 124, 116, 255), width=4); [text(d, (580 + i * 33, 110), str(130 + i * 2), font('dina', 22), (190, 170, 110, 255)) for i in range(8)]; d.line([(690, 56), (690, 164)], fill=(200, 50, 40, 255), width=3)
    for i in range(12): text(d, (60 + i * 71, 236), ('受信', '送信', '音量', '同調', '帯域', '利得')[i % 6], font('jp6', 22), (190, 190, 176, 255))
    for i in range(9): d.rectangle([40 + i * 94, 340, 118 + i * 94, 400], fill=(206, 202, 184, 255)); text(d, (79 + i * 94, 370), ('正門', '本部', '塔一', '塔二', '塔三', '塔四', '検疫', '屋上', '地下')[i], font('jp', 28), (30, 30, 30, 255))


# ---------------------------------------------------------------- the tavern (props_tavern.py tv_*; every word invented)
def _brush(im, seed, amt=0.10): return erode(im, seed, amt, 3)
TANZAKU = [('もつ煮込み', '四八〇円'), ('焼鳥 五本', '六五〇円'), ('おでん', '一五〇円ヨリ'), ('肉じゃが', '四二〇円'), ('塩さば', '五五〇円'), ('冷奴', '二八〇円'), ('だし巻玉子', '四五〇円'), ('いか一夜干し', '六〇〇円'), ('漬物盛合せ', '三五〇円'), ('お茶漬', '三八〇円'), ('熱燗 二合', '六八〇円')]
@reg(1980, 420)
def tv_menu(im, d):
    """Eleven paper strips, one every 180 px."""
    R = random.Random(8)
    for i, (n, p) in enumerate(TANZAKU):
        x = 90 + i * 180; y = 46 + R.uniform(-6, 6); s = min(62, 292 / len(n.replace(' ', '')))
        for c in n:
            if c == ' ': y += s * 0.35; continue
            if c == 'ー': d.line([x, y + s * 0.1, x + 3, y + s * 0.85], fill=INK, width=6)
            else: text(d, (x + R.uniform(-2, 2), y + s * 0.5), c, font('min', int(s)), INK); text(d, (x + 1.5, y + s * 0.5), c, font('min', int(s)), INK)
            y += s
        for j, c in enumerate(p): text(d, (x - 58, 372 - (len(p) - 1 - j) * 25), c, font('min', 24), (150, 30, 22, 255))
    _brush(im, 201)
@reg(560, 800)
def tv_osusume(im, d):
    w, y, r = (222, 220, 208, 255), (222, 196, 92, 255), (222, 128, 112, 255); text(d, (280, 70), '本日のおすすめ', font('maru', 62), y); d.line([50, 118, 510, 122], fill=w, width=4)
    for i, (n, p) in enumerate((('ぶり大根', '580'), ('かき酢', '620'), ('白子ポン酢', '680'), ('里芋の煮物', '420'), ('地酒 灰沢', '750'))): text(d, (54, 178 + i * 88), n, font('maru', 54), w, 'lm'); text(d, (508, 180 + i * 88), p, font('maru', 48), w, 'rm')
    d.line([50, 626, 510, 622], fill=w, width=3); text(d, (280, 672), '本日 八時にて閉店', font('maru', 46), r); text(d, (280, 738), '皆さま お気をつけて', font('maru', 42), r); erode(im, 203, 0.22, 3)
@reg(300, 420)
def tv_sake(im, d): text(d, (150, 210), '酒', font('min', 270), (22, 16, 14, 255)); _brush(im, 205)
@reg(240, 480)
def tv_oden(im, d): [text(d, (120, 90 + i * 150), c, font('min', 150), (22, 16, 14, 255)) for i, c in enumerate('おでん')]; _brush(im, 206)
def _label(im, d, name, sub, bg, ink, bar=None):
    w, h = im.size; d.rectangle([0, 0, w, h], fill=bg); d.rectangle([8, 8, w - 9, h - 9], outline=ink, width=3)
    if bar: d.rectangle([8, h - 74, w - 9, h - 9], fill=bar)
    s = min(118, (h - 110) / len(name)); [text(d, (w / 2, 30 + s * (i + 0.5)), c, font('min', int(s)), ink) for i, c in enumerate(name)]; text(d, (w / 2, h - 42), sub, font('min', 30), (240, 234, 214, 255) if bar else ink)
@reg(260, 340)
def tv_lb0(im, d): _label(im, d, '灰沢', '純米 一升', (222, 214, 192, 255), INK, (120, 26, 22, 255))
@reg(260, 340)
def tv_lb1(im, d): _label(im, d, '霧ヶ崎', '本醸造', (34, 44, 74, 255), (226, 214, 170, 255))
@reg(260, 340)
def tv_lb2(im, d): _label(im, d, '白鷺', '吟醸', (228, 226, 216, 255), (30, 60, 84, 255), (30, 60, 84, 255))
@reg(260, 340)
def tv_lb3(im, d): _label(im, d, '芋 黒潮', '本格焼酎', (30, 26, 24, 255), (214, 176, 90, 255), (150, 40, 26, 255))
@reg(700, 200)
def tv_beer(im, d): text(d, (350, 84), '霧ヶ崎ビール', font('jp', 104), (232, 226, 206, 255)); text(d, (350, 164), 'KIRIGASAKI BREWERY', font('din', 52), (232, 226, 206, 255)); erode(im, 207, 0.28)


if __name__ == '__main__':
    if not sys.argv[1:] or 'jacket' in sys.argv: [f(k, *a) for k in 'ch' for f, a in ((_jacket, ()), (_jacket, (True,)), (_tubes, ()))]
    sys.argv = [a for a in sys.argv if a != 'jacket'] or sys.argv[:1]
    for n in ([a for a in sys.argv[1:]] or REG):
        fn, w, h = REG[n]; im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); fn(im, ImageDraw.Draw(im))
        # transparent texels keep the ink colour (no dark fringes when filtered)
        im.save(os.path.join(OUT, n + '.png'))
    print('decals:', len(sys.argv[1:] or REG), '->', OUT)
