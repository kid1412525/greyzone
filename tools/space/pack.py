"""PNG sets (textures.py) + downloaded CC0 / public-domain sources -> public/textures/space/*.webp

    python3 -I tools/space/pack.py GENERATED_DIR SOURCES_DIR
<set>_c = colour (sRGB), <set>_h = height (grey), <set>_o = AO / roughness / metal (half size),
<set>_n = tangent normal as two grey images side by side (X | Y): the lossy chroma subsampling never touches it.
"""
import sys, os
sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages'))
from PIL import Image, ImageOps, ImageFilter
GEN, SRC = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else None)      # without SOURCES_DIR only the generated sets are packed
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'textures', 'space'); os.makedirs(OUT, exist_ok=True)
Image.MAX_IMAGE_PIXELS = None
def sv(im, name, q): p = os.path.join(OUT, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6); print('%-10s %s %5.0f KB' % (name, im.size, os.path.getsize(p) / 1024))
def letter(im):
    """Placards and stencils on the hull plates: (cell, x, y, w, h in metres, lines, ink, turned)."""
    from PIL import ImageDraw, ImageFont
    k = im.width / 4.8; F = lambda s: ImageFont.truetype('/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc', max(6, int(s)))
    for cell, x, y, w, h, T, ink, turn in [(0, 1.02, 0.80, 0.035, 0.12, ['C2-03'], 0, 1), (1, 0.50, 0.195, 0.20, 0.06, ['C2-07'], 1, 0), (2, 0.94, 0.28, 0.17, 0.10, ['足場金具', 'WIF-07'], 0, 0), (2, 0.50, 0.88, 0.20, 0.075, ['遮へい板', '交換 71.03'], 0, 0),
        (4, 0.45, 0.42, 0.30, 0.13, ['点検口 H-14', '開ける前に減圧'], 0, 0), (7, 0.16, 0.12, 0.44, 0.11, ['外部電源 接続盤', 'DC 120 V  通電中は抜かない'], 0, 0), (8, 0.29, 0.665, 0.24, 0.08, ['補修 71.03', '次回 73.03'], 1, 0), (9, 0.475, 0.52, 0.25, 0.16, ['命綱', '3 kN まで', '→ 気密室'], 0, 0)]:
        cx, cy, W, H = (cell % 4) * 1.2 + x, (cell // 4) * 1.2 + y, w * k, h * k; W, H = (H, W) if turn else (W, H); L = Image.new('L', (int(W) * 4, int(H) * 4), 0); d = ImageDraw.Draw(L); lh = L.height / (len(T) + 0.25)
        for i, t in enumerate(T):
            s = lh * 0.80; f = F(s); b = d.textbbox((0, 0), t, font=f)
            if b[2] - b[0] > L.width * 0.88: s *= L.width * 0.88 / (b[2] - b[0]); f = F(s)
            d.text((L.width * (0.5 if ink == 0 else 0.03), lh * (i + 0.62)), t, font=f, fill=255, anchor='mm' if ink == 0 else 'lm')
        L = L.resize((int(W), int(H)), Image.LANCZOS); L = L.rotate(90, expand=True) if turn else L; im.paste(Image.new('RGB', L.size, (30, 30, 31) if ink == 0 else (62, 63, 65)), (int(cx * k), int(cy * k)), L)
for n in ('wall', 'floor', 'ceil', 'hull', 'printed', 'quilt', 'foil', 'solar', 'comp', 'deck', 'perf', 'felt', 'ply', 'rub', 'pave'):
    if not os.path.exists(f'{GEN}/{n}_color.png'): continue
    c = Image.open(f'{GEN}/{n}_color.png').convert('RGB'); h = Image.open(f'{GEN}/{n}_height.png').convert('L'); o = Image.open(f'{GEN}/{n}_orm.png').convert('RGB')
    if n == 'foil': c = c.resize((256, 256), Image.LANCZOS)
    if n == 'hull': letter(c)
    sv(c, n + '_c', 82); (sv(Image.open(f'{GEN}/{n}_nxy.png').convert('L'), n + '_n', 86) if os.path.exists(f'{GEN}/{n}_nxy.png') else sv(h, n + '_h', 88)); sv(o.resize((o.width // 2, o.height // 2), Image.LANCZOS), n + '_o', 78)
if SRC is None: sys.exit()
sv(Image.open(f'{GEN}/craterlet_nxy.png').convert('L'), 'crat_n', 88); sv(Image.open(f'{GEN}/craterlet_tone.png').convert('L'), 'crat_t', 80)
def nxy(im, size):
    r, g, _ = im.convert('RGB').resize(size, Image.LANCZOS).split(); o = Image.new('L', (size[0] * 2, size[1])); o.paste(r, (0, 0)); o.paste(g, (size[0], 0)); return o
def grey(im, size, sat=0.35):
    im = im.convert('RGB').resize(size, Image.LANCZOS); g = ImageOps.grayscale(im).convert('RGB'); return Image.blend(g, im, sat)
T = SRC + '/tex/'
sv(grey(Image.open(T + 'moon_03_diff.jpg'), (1024, 1024)), 'reg_c', 84); sv(nxy(Image.open(T + 'moon_03_nor_gl.jpg'), (1024, 1024)), 'reg_n', 86)
sv(nxy(Image.open(T + 'moon_macro_01_nor_gl.jpg'), (512, 512)), 'mac_n', 86)
sv(grey(Image.open(T + 'moon_footprints_01_diff.jpg'), (512, 1024)), 'foot_c', 82); sv(nxy(Image.open(T + 'moon_footprints_01_nor_gl.jpg'), (512, 1024)), 'foot_n', 86)
def crop(p, x0, x1): im = Image.open(p); w = im.width; return im.crop((int(w * x0), 0, int(w * x1), im.height))
sv(grey(crop(T + 'moon_footprints_02_diff.jpg', 0.32, 0.82), (512, 1024)), 'walk_c', 82); sv(nxy(crop(T + 'moon_footprints_02_nor_gl.jpg', 0.32, 0.82), (512, 1024)), 'walk_n', 86)
sv(grey(crop(T + 'moon_track_02_diff.jpg', 0.28, 0.82), (512, 1024)), 'track_c', 82); sv(nxy(crop(T + 'moon_track_02_nor_gl.jpg', 0.28, 0.82), (512, 1024)), 'track_n', 86)
e = Image.open(SRC + '/earth/a.png').convert('RGB'); bb = ImageOps.grayscale(e).point(lambda v: 255 if v > 14 else 0).getbbox(); print('earth disc', bb)
cx, cy, r = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2, max(bb[2] - bb[0], bb[3] - bb[1]) / 2; e = e.crop((int(cx - r), int(cy - r), int(cx + r), int(cy + r))).resize((1024, 1024), Image.LANCZOS); sv(e, 'earth', 86)
if os.path.exists(SRC + '/stars/mw.png'): sv(Image.open(SRC + '/stars/mw.png').convert('RGB'), 'milky', 80)
print('total %.1f MB' % (sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1048576))
for i in range(5):
    p = SRC + f'/rocks/sheet{i}.png'
    if os.path.exists(p): sv(Image.open(p).convert('L'), f'rock{i}_n', 84)
