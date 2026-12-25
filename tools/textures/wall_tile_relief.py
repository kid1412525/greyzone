"""Relief and gloss of the glazed station tiles (public/textures/wall_tile), rebuilt from the joints in color.jpg.
The scanned normal map was a small JPEG with halved colour: up close a lamp mirrored in the glaze broke up into its 8 px blocks.
Three steps, because Pillow and numpy may live in different Pythons (Blender brings numpy); TMP is an empty folder:
  python3 wall_tile_relief.py mask public/textures/wall_tile TMP      (Pillow)
  python3 wall_tile_relief.py make public/textures/wall_tile TMP      (numpy)
  python3 wall_tile_relief.py save public/textures/wall_tile TMP      (Pillow)"""
import sys

step, d, tmp = sys.argv[1:4]
N, W = 2048, 64                                            # W: wrapped margin, so that the result tiles

if step == 'mask':                                         # 255 = glaze, 0 = joint
    from PIL import Image, ImageChops, ImageFilter as F
    im = Image.open(d + '/color.jpg').convert('L').filter(F.MedianFilter(3)); n = im.width; m = W * n // N
    big = Image.new('L', (n + 2 * m,) * 2)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1): big.paste(im, (m + i * n, m + j * n))
    big = big.resize((N + 2 * W,) * 2, Image.BICUBIC); around = big.filter(F.GaussianBlur(60))
    mask = ImageChops.subtract(big, around.point(lambda v: v * 0.90)).point(lambda v: 255 if v > 0 else 0)
    # specks in the glaze are dirt, not holes; crumbs in the joints are not tiles
    mask = mask.filter(F.MaxFilter(7)).filter(F.MinFilter(7)).filter(F.MinFilter(5)).filter(F.MaxFilter(5)).crop((W, W, W + N, W + N))
    open(tmp + '/mask.raw', 'wb').write(mask.tobytes())
elif step == 'make':
    import numpy as np
    f = np.fromfile(tmp + '/mask.raw', 'uint8').reshape(N, N) / 255.0
    q = np.fft.fftfreq(N)[:, None] ** 2 + np.fft.rfftfreq(N)[None, :] ** 2
    blur = lambda a, s: np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * s) ** 2 * q), (N, N))
    noise = lambda seed, s: (lambda v: v / v.std())(blur(np.random.default_rng(seed).standard_normal((N, N)), s))
    h = blur(f, 2.2) * 2.8 + blur(f, 5.0) * 1.6 + noise(5, 26) * 0.12           # rounded edges; the glaze is never quite flat
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    v = np.stack([-gx, gy, np.ones_like(h)], -1); v /= np.linalg.norm(v, axis=-1, keepdims=True)
    np.round(v * 127.5 + 127.5).clip(0, 255).astype('uint8').tofile(tmp + '/normal.raw')
    s = blur(f, 1.6).clip(0, 1); rough = s * (0.27 + 0.04 * noise(9, 40).clip(-1.5, 1.5)) + (1 - s) * 0.92
    np.round(np.stack([0.55 + 0.45 * blur(f, 3.0), rough, np.zeros_like(s)], -1) * 255).clip(0, 255).astype('uint8').tofile(tmp + '/arm.raw')
    print('glaze', f.mean(), 'slope', np.abs(gx).max())
else:
    from PIL import Image
    for k, size, ql in (('normal', N, 93), ('arm', 1024, 92)):
        im = Image.frombytes('RGB', (N, N), open(tmp + f'/{k}.raw', 'rb').read())
        (im if size == N else im.resize((size, size), Image.LANCZOS)).save(d + f'/{k}.jpg', quality=ql, subsampling=0, optimize=True)
