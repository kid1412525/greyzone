# Margins of the pictures of clothes: everything outside the pieces takes the colour of the nearest cloth, so that no light line shows where two pieces meet.
#   first the triangles: node tools/chars/uvs.mjs DIR, then: python3 -I tools/chars/pad.py DIR_OF_TRIANGLES public/textures/chars name…
import sys, os, json
sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages'))
from PIL import Image, ImageDraw, ImageFilter, ImageChops
def mask(uv, W, H, lo=0):
    m = Image.new('L', (W, H)); d = ImageDraw.Draw(m)
    for i in range(0, len(uv), 6): d.polygon([(uv[i + k] * W - 0.5, uv[i + k + 1] * H - 0.5) for k in (0, 2, 4)], fill=255)
    return m
def pad(im, m, n):
    m = m.filter(ImageFilter.MinFilter(3)); im = im.copy()   # the outermost row is mixed with the margin already
    for _ in range(n):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            s, q = Image.new(im.mode, im.size), Image.new('L', im.size); s.paste(im, (dx, dy)); q.paste(m, (dx, dy)); new = ImageChops.subtract(q, m); im.paste(s, mask=new); m = ImageChops.lighter(m, q)
    return im
tri, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
for k in names:
    uv = json.load(open(f'{tri}/uv_{k.split(":")[0]}.json')); t = k.split(':')[-1]
    for s in 'cn':
        f = f'{out}/{t}_{s}.webp'
        if not os.path.exists(f): continue
        im = Image.open(f); a = os.path.getsize(f); im = im.convert('RGBA' if im.mode == 'RGBA' else 'RGB'); W, H = im.size; m = mask(uv, H, H)
        for x in range(0, W, H): im.paste(pad(im.crop((x, 0, x + H, H)), m, 6 if s == 'n' else 12), (x, 0))
        im.save(f, quality=88 if s == 'c' else 90, method=6); print(t, s, im.size, a, '->', os.path.getsize(f))
