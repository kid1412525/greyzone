# python3 tools/chars/gloves2.py ROOT: pictures of the people's glove (gloves2.mjs) from the first-person one: neutral grey like all cloth (mean 0.25 linear, tinted in the game),
# with its own small colour differences between leather and knit; normal X | normal Y | roughness side by side
import sys, os
from PIL import Image
P = sys.argv[1] + '/public/'; A = P + 'models/arms/'; T = P + 'textures/chars/'; N = 1024
rd = lambda f: Image.open(A + f).convert('RGB').resize((N, N), Image.LANCZOS)
c, o, n = rd('glove_color.webp').tobytes(), rd('glove_orm.webp'), rd('glove_normal.webp'); ao, ro = o.getchannel(0).tobytes(), o.getchannel(1)
lin = [(v / 255 / 12.92 if v <= 10 else ((v / 255 + .055) / 1.055) ** 2.4) for v in range(256)]; enc = lambda x: int(255 * (12.92 * x if x <= .0031308 else 1.055 * min(1, x) ** (1 / 2.4) - .055) + .5)
E = [enc(i / 4096) for i in range(4097)]; ch = [c[k::3] for k in range(3)]; bg = [max(set(q), key=q.count) for q in ch]; used = [sum(abs(ch[k][i] - bg[k]) for k in range(3)) > 5 for i in range(N * N)]
L = [.2126 * lin[a] + .7152 * lin[b] + .0722 * lin[d] for a, b, d in zip(*ch)]; m = sum(l for l, u in zip(L, used) if u) / sum(used); print('mean', m, 'used', sum(used) / N / N)
out = bytearray(N * N * 3); g = E[1024]
for i in range(N * N):
    if not used[i]: out[i * 3:i * 3 + 3] = bytes((g, g, g)); continue
    f = 0.55 + 0.45 * ao[i] / 255
    for k in range(3): out[i * 3 + k] = E[min(4096, int(4096 * 0.25 * (max(1e-5, (L[i] + (lin[ch[k][i]] - L[i]) * 0.75) / m * f)) ** 0.92))]
Image.frombytes('RGB', (N, N), bytes(out)).save(T + 'glove_c.webp', 'WEBP', quality=82, method=5)
W = Image.new('L', (N * 3, N)); up = lambda v: int(max(0, min(255, 127.5 + (v - 127.5) * 1.15 + .5)))
W.paste(n.getchannel(0).point(up), (0, 0)); W.paste(n.getchannel(1).point(up), (N, 0)); W.paste(ro.point(lambda v: int(max(90, min(247, v)))), (N * 2, 0)); W.save(T + 'glove_n.webp', 'WEBP', quality=80, method=5)
print([os.path.getsize(T + f) // 1024 for f in ('glove_c.webp', 'glove_n.webp')], 'KB')
