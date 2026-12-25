# means.py : mean colour of every colour picture of the people -> "mean" in chars.json. A person is painted with it until the picture itself has arrived.
# python3 -I tools/chars/means.py   (from the project folder; needs Pillow)
import glob, json, os, sys
sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages'))
from PIL import Image
J = 'public/models/chars/chars.json'; d = json.load(open(J)); m = {}
for f in sorted(glob.glob('public/textures/chars/*_c.webp')):
    i = Image.open(f).convert('RGBA').resize((64, 64), Image.BOX); p = [q for q in i.getdata() if q[3] > 128 and max(q[:3]) > 12] or [(128, 128, 128, 255)]; m[os.path.basename(f)[:-7]] = '%02x%02x%02x' % tuple(round(sum(q[k] for q in p) / len(p)) for k in range(3))
d['mean'] = m; json.dump(d, open(J, 'w'), separators=(',', ':'), ensure_ascii=False); print(len(m), {k: m[k] for k in list(m)[:6]}, {k: v for k, v in m.items() if k.startswith('face')})
