# 使い方: python3 tools/ui/grade-maps.py 撮影先   出撃画面の地図(bake で撮った jpg)を、黒い画面に合う色へ整えて public/ui/maps に置く
import sys, os
from PIL import Image, ImageEnhance, ImageChops
src, out = sys.argv[1], os.path.join(os.path.dirname(__file__), '../../public/ui/maps')
for f in sorted(os.listdir(src)):
    if not f.endswith('.jpg'): continue
    m = Image.open(os.path.join(src, f)).convert('RGB')
    g = ImageEnhance.Color(m).enhance(0.34)
    g = Image.merge('RGB', [c.point([min(255, int(255 * ((v / 255) ** 0.86) * k)) for v in range(256)]) for c, k in zip(g.split(), (1.03, 1.0, 0.97))])
    g = ImageEnhance.Contrast(g).enhance(1.45)
    g.save(os.path.join(out, f[:-4] + '.webp'), quality=84, method=6); print(f, os.path.getsize(os.path.join(out, f[:-4] + '.webp')) // 1024, 'KB')
