"""灰沢ダム: packs the props written by dam_props.py into one texture atlas + one binary (plain python3 + Pillow, no Blender).
    python3 tools/blender/dam_props_pack.py PROPS_DIR public/models/dam
Writes props_color.webp (2048²), props_normal.webp / props_arm.webp (1024²), props.bin and props.json
({ name: { s: [w, h, d], v: first vertex, n: vertices, i: first index, k: indices, tex: 0|1 } }).
Vertex = 3 × int16 position (÷ 32767 × q) + int16 pad, 3 × int8 normal + pad, 2 × uint16 uv → three separate blocks."""
import sys, os, json, struct, array
from PIL import Image
SRC, DST = sys.argv[1], sys.argv[2]; os.makedirs(DST, exist_ok=True); A = 2048; PAD = 6
P = [json.load(open(os.path.join(SRC, f))) for f in sorted(os.listdir(SRC)) if f.endswith('.json')]
# ---- atlas: one square per material, biggest first, shelf packing
cells = {}
for p in P:
    if not p['cell']: continue
    for g in p['groups']:
        if g['color'] and g['color'] not in cells: cells[g['color']] = {'px': {1024: 640, 512: 372, 256: 190}[p['cell']], 'n': g['normal'], 'a': g['arm'], 'who': p['name']}
x = y = h = 0; scale = 1.0; order = sorted(cells, key=lambda k: -cells[k]['px'])
def pack(sc):
    x = y = h = 0
    for k in order:
        s = int(cells[k]['px'] * sc) + PAD * 2
        if x + s > A: x, y, h = 0, y + h, 0
        cells[k]['r'] = (x + PAD, y + PAD, s - PAD * 2); x += s; h = max(h, s)
        if y + s > A: return False
    return True
while not pack(scale): scale *= 0.97
print('cells', len(cells), 'scale', round(scale, 3))
C, N, R = Image.new('RGB', (A, A), (90, 88, 84)), Image.new('RGB', (A, A), (128, 128, 255)), Image.new('RGB', (A, A), (255, 200, 0))
def paste(dst, path, r, fill):
    x, y, s = r; im = Image.open(path).convert('RGB').resize((s, s), Image.LANCZOS) if path and os.path.exists(path) else Image.new('RGB', (s, s), fill)
    big = Image.new('RGB', (s + PAD * 2, s + PAD * 2)); big.paste(im.resize((s + PAD * 2, s + PAD * 2)), (0, 0)); big.paste(im, (PAD, PAD))
    big.paste(im.crop((0, 0, s, 1)).resize((s, PAD)), (PAD, 0)); big.paste(im.crop((0, s - 1, s, s)).resize((s, PAD)), (PAD, s + PAD)); big.paste(im.crop((0, 0, 1, s)).resize((PAD, s)), (0, PAD)); big.paste(im.crop((s - 1, 0, s, s)).resize((PAD, s)), (s + PAD, PAD)); dst.paste(big, (x - PAD, y - PAD))
for k, c in cells.items(): paste(C, k, c['r'], (128, 128, 128)); paste(N, c['n'], c['r'], (128, 128, 255)); paste(R, c['a'], c['r'], (255, 190, 0))
C.save(f'{DST}/props_color.webp', quality=80, method=6); N.resize((A // 2, A // 2), Image.LANCZOS).save(f'{DST}/props_normal.webp', quality=78, method=6); R.resize((A // 2, A // 2), Image.LANCZOS).save(f'{DST}/props_arm.webp', quality=76, method=6)
# ---- geometry
pos, nor, uvs, idx, meta = array.array('h'), array.array('b'), array.array('H'), array.array('H'), {}
for p in P:
    q = max(max(abs(v) for v in g['p']) for g in p['groups']) or 1; v0, i0, nv = len(pos) // 4, len(idx), 0
    for g in p['groups']:
        n = len(g['p']) // 3; r = cells.get(g['color'], {}).get('r') if p['cell'] else None; off = [min(int(v // 1) for v in g['u'][k::2]) for k in (0, 1)] if g['u'] else [0, 0]; spill = 0
        for k in range(n):
            pos.extend([round(g['p'][k * 3 + a] / q * 32767) for a in range(3)] + [0]); nor.extend([max(-127, min(127, round(g['n'][k * 3 + a] * 127))) for a in range(3)] + [0])
            u, v = g['u'][k * 2], 1 - g['u'][k * 2 + 1]
            if u < -0.01 or u > 1.01 or v < -0.01 or v > 1.01: spill += 1
            u, v = min(1, max(0, u)), min(1, max(0, v)); x, y, s = r or (0, 0, 0); uvs.extend([round((x + u * s) / A * 65535), round((y + v * s) / A * 65535)])
        idx.extend([nv + i for i in g['i']]); nv += n
        if spill > n * 0.02 and p['cell']: print('  uv outside its tile:', p['name'], spill, '/', n)
    meta[p['name']] = {'s': p['size'], 'q': round(q, 5), 'v': v0, 'n': nv, 'i': i0, 'k': len(idx) - i0, 'tex': 1 if p['cell'] else 0}
if len(idx) % 2: idx.append(0)
head = [len(pos) * 2, len(nor), len(uvs) * 2, len(idx) * 2]
with open(f'{DST}/props.bin', 'wb') as f: f.write(struct.pack('<4I', *head)); f.write(pos.tobytes()); f.write(nor.tobytes()); f.write(uvs.tobytes()); f.write(idx.tobytes())
json.dump(meta, open(f'{DST}/props.json', 'w'), separators=(',', ':'))
print('props', len(P), 'triangles', len(idx) // 3, *(f'{f} {os.path.getsize(os.path.join(DST, f)) // 1024}KB' for f in sorted(os.listdir(DST))))
print('SIZES', json.dumps({k: m['s'] for k, m in meta.items()}, separators=(',', ':')))
