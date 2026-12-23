"""Relight the generated sets for a look on disk: python3.13 preview.py DIR OUT.png name[:x0:y0:w:h[:scale]] ..."""
import sys, os, zlib, struct
import numpy as np
sys.argv = [sys.argv[0]] + sys.argv[1:]
D, OUT, items = sys.argv[1], sys.argv[2], sys.argv[3:]
HS = dict(wall=(0.06, 4096 / 9.6), floor=(0.03, 1024 / 2.4), ceil=(0.06, 1024 / 2.4), hull=(0.06, 2048 / 4.8), printed=(0.08, 1024 / 3.0), quilt=(0.13, 1024 / 1.8), foil=(0.06, 1024 / 1.2), craterlet=(1.3, 1024 / 26), solar=(0.03, 1024 / 1.2))
def rd(p):
    b = open(p, 'rb').read(); i = 8; dat = b''
    while i < len(b):
        n = struct.unpack('>I', b[i:i + 4])[0]; t = b[i + 4:i + 8]; d = b[i + 8:i + 8 + n]; i += 12 + n
        if t == b'IHDR': w, h, _, ct = struct.unpack('>IIBB', d[:10]); c = {0: 1, 2: 3, 6: 4}[ct]
        elif t == b'IDAT': dat += d
    a = np.frombuffer(zlib.decompress(dat), np.uint8).reshape(h, w * c + 1)[:, 1:].reshape(h, w, c); return a.astype(np.float32) / 255
def png(path, a):
    a = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8); h, w, c = a.shape; raw = b''.join(b'\0' + a[y].tobytes() for y in range(h)); ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 5)) + ch(b'IEND', b''))
tiles = []
for it in items:
    q = it.split(':'); n = q[0]; H = rd(f'{D}/{n}_height.png')[..., 0]
    if os.path.exists(f'{D}/{n}_color.png'): C = rd(f'{D}/{n}_color.png')[..., :3] ** 2.2; O = rd(f'{D}/{n}_orm.png')
    else: C = np.repeat(rd(f'{D}/{n}_tone.png')[..., :1], 3, 2) * 0.34; O = np.stack([np.ones_like(H), np.ones_like(H), np.zeros_like(H)], -1)
    hs, ppm = HS[n]; gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * hs * ppm / 2; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * hs * ppm / 2
    if len(q) >= 5: x, y, w, h = map(int, q[1:5]); s = np.s_[y:y + h, x:x + w]; H, C, O, gx, gy = H[s], C[s], O[s], gx[s], gy[s]
    N = np.stack([-gx, gy, np.ones_like(gx)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True); L = np.array([-0.62, 0.5, 0.6]) if n != 'craterlet' else np.array([-0.9, 0.3, 0.38]); L = L / np.linalg.norm(L); V = np.array([0, 0, 1.0]); Hv = (L + V) / np.linalg.norm(L + V)
    nl = np.clip((N * L).sum(-1), 0, 1); nh = np.clip((N * Hv).sum(-1), 0, 1); r = np.clip(O[..., 1], 0.08, 1); a = r * r; sp = a * a / (np.pi * ((nh * nh) * (a * a - 1) + 1) ** 2) * 0.25; m = O[..., 2:3]
    col = C * (1 - m) * (nl[..., None] * 1.5 + 0.22 * O[..., :1]) + (0.04 * (1 - m) + C * m) * (sp * nl)[..., None] * 1.5 + C * m * 0.25
    col = (col / (1 + col * 0.35)) ** (1 / 2.2)
    k = int(q[5]) if len(q) > 5 else 1
    if k > 1: h2, w2 = col.shape[0] // k * k, col.shape[1] // k * k; col = col[:h2, :w2].reshape(h2 // k, k, w2 // k, k, 3).mean((1, 3))
    tiles.append(col)
W = max(t.shape[1] for t in tiles); rows = []
cur, cw = [], 0
for t in tiles:
    if cw + t.shape[1] > max(W, 1600): rows.append(cur); cur, cw = [], 0
    cur.append(t); cw += t.shape[1] + 6
rows.append(cur); RW = max(sum(t.shape[1] + 6 for t in r) for r in rows); im = np.zeros((sum(max(t.shape[0] for t in r) + 6 for r in rows), RW, 3)); y = 0
for r in rows:
    x = 0
    for t in r: im[y:y + t.shape[0], x:x + t.shape[1]] = t; x += t.shape[1] + 6
    y += max(t.shape[0] for t in r) + 6
png(OUT, im); print(im.shape)
