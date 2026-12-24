"""灰沢ダム: packs the rendered / downloaded plant images into atlases (plain python3 + Pillow, no Blender).
    python3 tools/blender/dam_atlas.py sugi SRCDIR public/textures/dam_plants
Colours are bled into the transparent pixels first, so the mipmaps never pick up a dark or bright fringe."""
import sys, os
from PIL import Image, ImageFilter, ImageChops


def bleed(im, rounds=7):
    """fill the RGB of transparent pixels from their neighbours (push-pull by repeated blur of premultiplied colour)"""
    im = im.convert('RGBA'); a = im.getchannel('A'); solid = a.point(lambda v: 255 if v > 200 else 0)
    base = Image.composite(im.convert('RGB'), Image.new('RGB', im.size, (0, 0, 0)), solid); out = base.copy(); cover = solid.copy()
    r = 2
    for _ in range(rounds):
        b = out.filter(ImageFilter.BoxBlur(r)); m = cover.filter(ImageFilter.BoxBlur(r))
        # un-premultiply: b / m
        bands = [ImageChops.multiply(c, Image.new('L', im.size, 255)) for c in b.split()]; px = []
        import array
        mb = m.tobytes(); new = []
        for c in bands:
            cb = c.tobytes(); new.append(bytes(min(255, (v * 255) // w) if w > 2 else 0 for v, w in zip(cb, mb)))
        filled = Image.merge('RGB', [Image.frombytes('L', im.size, n) for n in new]); has = m.point(lambda v: 255 if v > 2 else 0)
        todo = ImageChops.subtract(has, cover); out.paste(filled, (0, 0), todo); cover = ImageChops.lighter(cover, has); r *= 2
    return out, a


def save(C, A, N, dst, name):
    """opaque colour + separate alpha: a 2D canvas is premultiplied and would drop the colour under transparent pixels"""
    C.convert('RGB').save(f'{dst}/{name}_color.webp', quality=82, method=6); A.save(f'{dst}/{name}_alpha.webp', quality=88, method=6); N.save(f'{dst}/{name}_normal.webp', quality=80, method=6)
    print(name, ' '.join(f"{k} {round(os.path.getsize(f'{dst}/{name}_{k}.webp') / 1024)}KB" for k in ('color', 'alpha', 'normal')))


PLANTS = ['fern', 'fernd', 'sasa', 'sasa2', 'grass', 'grassd', 'susuki', 'weeds', 'aoki', 'shrub', 'ivy', 'kudzu', 'litter', 'litter2', 'leaves', 'moss',
          'fuki', 'dokudami', 'yomogi', 'itadori', 'itadorid', 'naegi', 'sugina', 'suge']   # rows 5 and 6: dam_plants2.py, same SRCDIR


def sugi(src, dst, cell=1024): pack(src, dst, 'sugi', 'abcd', 2, int(cell))
def plants(src, dst, cell=512): pack(src, dst, 'plants', PLANTS, 4, int(cell))


def pack(src, dst, name, keys, cols, cell):
    os.makedirs(dst, exist_ok=True); C = Image.new('RGB', (cell * cols, cell * -(-len(keys) // cols))); A = Image.new('L', C.size); N = Image.new('RGB', C.size, (128, 128, 255))
    for i, k in enumerate(keys):
        x, y = (i % cols) * cell, (i // cols) * cell
        rgb, a = bleed(Image.open(f'{src}/color_{k}.png').resize((cell, cell), Image.LANCZOS)); C.paste(rgb, (x, y)); A.paste(a, (x, y))
        n, _ = bleed(Image.open(f'{src}/normal_{k}.png').resize((cell, cell), Image.LANCZOS)); N.paste(Image.blend(n, Image.new('RGB', n.size, (128, 128, 255)), 0.35), (x, y))
    save(C, A, N, dst, name)


GROUND = [('litter', 'floor', 0), ('grass', 'Ground037', 1.0), ('moss', 'Moss002', 1.0), ('soil', 'Ground103', 1.0), ('gravel', 'Gravel043', 1.0), ('cobble', 'Gravel021', 1.0), ('rock', 'Rock030', 1.0), ('shore', 'Ground081', 1.0)]


def ground(plants_dir, acg_dir, dst):
    """terrain layers: <name>_c.webp = colour x occlusion (1024), <name>_d.webp = normal.x, normal.y, height (512)"""
    os.makedirs(dst, exist_ok=True); tot = 0
    for name, src, k in GROUND:
        if src == 'floor': c, n, h, ao = (Image.open(f'{plants_dir}/floor_{q}.png') for q in ('color', 'normal', 'height', 'height')); ao = None
        else: b = f'{acg_dir}/{src}/{src}_1K-JPG_'; c, n, h, ao = Image.open(b + 'Color.jpg'), Image.open(b + 'NormalGL.jpg'), Image.open(b + 'Displacement.jpg'), Image.open(b + 'AmbientOcclusion.jpg')
        c = c.convert('RGB').resize((1024, 1024), Image.LANCZOS)
        if ao: ao = ao.convert('L').resize((1024, 1024), Image.LANCZOS).point(lambda v: int(90 + v * 165 / 255)); c = ImageChops.multiply(c, Image.merge('RGB', [ao] * 3))
        n = n.convert('RGB').resize((512, 512), Image.LANCZOS)
        h = h.convert('L') if h.mode != 'I;16' else h.point(lambda v: v / 256).convert('L')
        lo, hi = [sorted(h.resize((64, 64)).getdata())[q] for q in (40, 4055)]; h = h.resize((512, 512), Image.LANCZOS).point(lambda v: max(0, min(255, int((v - lo) * 255 / max(1, hi - lo)))))
        d = Image.merge('RGB', [n.getchannel('R'), n.getchannel('G'), h])
        c.save(f'{dst}/{name}_c.webp', quality=76, method=6); d.save(f'{dst}/{name}_d.webp', quality=80, method=6)
        m = c.resize((1, 1), Image.BOX).getpixel((0, 0)); s = [os.path.getsize(f'{dst}/{name}_{q}.webp') // 1024 for q in 'cd']; tot += sum(s); print(name, 'mean sRGB', m, 'KB', s)
    print('total', tot, 'KB')


def stains(acg_dir, dst):
    """grey masks (white = stained) of scanned leaks, 2048 x 1536: rows of 512: 001 | 003, 004 | 005, then 256: 007 | 008, 009 | 006 turned on its side"""
    os.makedirs(dst, exist_ok=True); A = Image.new('L', (2048, 1536))
    for k, x, y in (('Leaking001', 0, 0), ('Leaking003', 1024, 0), ('Leaking004', 0, 512), ('Leaking005', 1024, 512), ('Leaking007', 0, 1024), ('Leaking008', 1024, 1024), ('Leaking009', 0, 1280), ('Leaking006', 1024, 1280)):
        o = Image.open(f'{acg_dir}/{k}/{k}_1K-JPG_Opacity.jpg').convert('L')
        if k == 'Leaking006': o = o.rotate(90, expand=True)
        A.paste(o, (x, y))
    A.save(f'{dst}/stains.webp', quality=80, method=6); print('stains', os.path.getsize(f'{dst}/stains.webp') // 1024, 'KB')


if __name__ == '__main__': globals()[sys.argv[1]](*sys.argv[2:])
