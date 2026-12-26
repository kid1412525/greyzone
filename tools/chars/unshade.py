"""See unshade.mjs."""
import sys, os, json
mode, D, names = sys.argv[1], sys.argv[2], sys.argv[3:]; T = 'public/textures/chars/'
if mode in ('in', 'out'):
    sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages')); from PIL import Image, ImageDraw
    for n in names:
        if mode == 'in':
            im = Image.open(f'{T}{n}_c.webp').convert('RGB'); open(f'{D}/{n}.rgb', 'wb').write(im.tobytes()); W, H = im.size; m = Image.new('L', im.size); d = ImageDraw.Draw(m)
            for z, uv in json.load(open(f'{D}/zone_{n.split("_")[0]}.json')).items():
                for i in range(0, len(uv), 6): d.polygon([(uv[i + k] * W - .5, uv[i + k + 1] * H - .5) for k in (0, 2, 4)], fill=int(z) * 20, outline=int(z) * 20)
            open(f'{D}/{n}.msk', 'wb').write(m.tobytes())
        else:
            a = os.path.getsize(f'{T}{n}_c.webp'); N = int((os.path.getsize(f'{D}/{n}.out') / 3) ** .5); Image.frombytes('RGB', (N, N), open(f'{D}/{n}.out', 'rb').read()).save(f'{T}{n}_c.webp', quality=88, method=6); print(n, a, '->', os.path.getsize(f'{T}{n}_c.webp'))
else:
    import numpy as np
    def blur(A, s):
        n = int(s * 3) + 1; k = np.exp(-.5 * (np.arange(-n, n + 1) / s) ** 2); k /= k.sum(); L = A.shape[0] + 2 * n; F = np.fft.rfft(k, 2 * L)
        for ax in (0, 1): B = np.moveaxis(A, ax, -1); C = np.fft.irfft(np.fft.rfft(B, 2 * L) * F, 2 * L)[..., n:n + B.shape[-1]]; A = np.moveaxis(C, -1, ax)
        return A
    for n in names:
        A = np.fromfile(f'{D}/{n}.rgb', np.uint8); N = int((A.size / 3) ** .5); A = A.reshape(N, N, 3) / 255.; M = np.fromfile(f'{D}/{n}.msk', np.uint8).reshape(N, N); L = (A ** 2.2) @ [.3, .59, .11] + 1e-3; O = A.copy(); g = np.ones((N, N))
        for z in (20, 40, 60, 140):
            m = (M == z) * 1.
            if m.sum() < 200: continue
            f = lambda s: blur(np.log(L) * m, s) / np.maximum(blur(m, s), 1e-4)
            fine, wide = f(3.5 * N / 1024), f(110 * N / 1024); q = np.exp((wide - fine) * .85); g = np.where(m > 0, np.clip(q, .55, 1.9), g)
        O = np.clip((A ** 2.2 * g[..., None]), 0, 1) ** (1 / 2.2); print(n, 'std of light before/after', round(float(L[M > 0].std()), 4), round(float((((O ** 2.2) @ [.3, .59, .11])[M > 0]).std()), 4)); np.round(O * 255).astype(np.uint8).tofile(f'{D}/{n}.out')
