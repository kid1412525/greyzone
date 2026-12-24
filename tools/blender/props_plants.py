"""Plants pack -> public/models/props/plants.glb: firs (three shapes), dead tree, bushes — alpha-tested cards on one 2048 atlas.
    blender -b --factory-startup --python tools/blender/props_plants.py
The 2.2 m branches of Poly Haven's fir_tree_01 (CC0) are photographed from above and hung on trunks in whorls. Bushes: the twigs of Poly Haven's shrub_04 (CC0), photographed from the side, piled up to leafy sprays and set in rings.
Level 2 of every tree is a set of crossed pictures of its own level 0."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, proplib; importlib.reload(proplib)
from proplib import *

S = 2048; PH = os.path.join(CACHE, 'ph'); TMP = os.path.join(CACHE, 'plants'); os.makedirs(TMP, exist_ok=True)
R = random.Random(77)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '16'
try: sc.eevee.taa_render_samples = 24
except Exception: pass
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.clip_end = 100; sc.collection.objects.link(cam); sc.camera = cam
to_s = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(np.clip(v, 0.0031308, 1), 1 / 2.4) - 0.055)


def flat_mats(obs, mode, alpha=None):
    """Emission materials: mode 'col' = base colour picture, 'nor' = world normal. alpha: {image name part: mask file}."""
    for o in obs:
        for s in o.material_slots:
            m = s.material; key = m.name.split('::')[0]; k = f'{key}::{mode}'; q = bpy.data.materials.get(k)
            if not q:
                q = bpy.data.materials.new(k); q.use_nodes = True; nt = q.node_tree; nt.nodes.clear(); N = Nodes(nt); out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); src = bpy.data.materials[key]
                TX = [n for n in src.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]; pick = lambda *w: next((n for n in TX if any(q in n.image.name.lower() for q in w)), None); im = pick('diff', 'color', 'col') or (TX[0] if TX else None); am = pick('alpha') or pick('mask', 'opac')
                if mode == 'col' and im: t = N.new('ShaderNodeTexImage'); t.image = im.image; N.link(t.outputs['Color'], em.inputs['Color'])
                if mode == 'nor': g = N.new('ShaderNodeNewGeometry'); v = N.new('ShaderNodeVectorMath', operation='MULTIPLY_ADD'); N.link(g.outputs['Normal'], v.inputs[0]); v.inputs[1].default_value = (0.5, 0.5, 0.5); v.inputs[2].default_value = (0.5, 0.5, 0.5); N.link(v.outputs[0], em.inputs['Color'])
                sh = em.outputs[0]; mk = None
                if alpha == 'tex' and (am or im): a = N.new('ShaderNodeTexImage'); a.image = (am or im).image; tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); N.link(a.outputs['Color'] if am else a.outputs['Alpha'], mx.inputs[0]); N.link(tr.outputs[0], mx.inputs[1]); N.link(sh, mx.inputs[2]); sh = mx.outputs[0]
                if alpha == 'self' and im: a = N.new('ShaderNodeTexImage'); a.image = im.image; tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); N.link(N.math('GREATER_THAN', a.outputs['Alpha'], 0.42), mx.inputs[0]); N.link(tr.outputs[0], mx.inputs[1]); N.link(sh, mx.inputs[2]); sh = mx.outputs[0]
                elif isinstance(alpha, dict): mk = next((f for n, f in alpha.items() if n in key), None)
                if mk: a = N.new('ShaderNodeTexImage'); a.image = image(mk, True); tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); N.link(N.math('GREATER_THAN', a.outputs['Color'], 0.45), mx.inputs[0]); N.link(tr.outputs[0], mx.inputs[1]); N.link(sh, mx.inputs[2]); sh = mx.outputs[0]
                N.link(sh, out.inputs['Surface'])
            s.material = q


def shoot(obs, c, d, up, w, h, px, name, alpha=None):
    """Orthographic picture of `obs` seen along -d: returns HxWx7 (linear rgb, alpha, normal in card space 0…1)."""
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = o not in obs
    z = Vector(d).normalized(); y = Vector(up).normalized(); x = y.cross(z).normalized(); y = z.cross(x); cam.matrix_world = Matrix(((x.x, y.x, z.x, 0), (x.y, y.y, z.y, 0), (x.z, y.z, z.z, 0), (0, 0, 0, 1))); cam.location = Vector(c) + z * 40
    sc.render.resolution_x, sc.render.resolution_y = px; cam.data.ortho_scale = max(w, h) if px[0] == px[1] else (w if px[0] > px[1] else h); res = []
    for mode in ('col', 'nor'):
        flat_mats(obs, mode, alpha); f = os.path.join(TMP, f'{name}_{mode}.exr'); sc.render.filepath = f; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f, check_existing=False); im.colorspace_settings.name = 'Non-Color' if False else im.colorspace_settings.name; a = np.empty(px[0] * px[1] * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); res.append(a.reshape(px[1], px[0], 4))
    col, nor = res; a = col[..., 3:4]; n = nor[..., :3] / np.maximum(nor[..., 3:4], 1e-3) * 2 - 1; M = np.array([[*x], [*y], [*z]], np.float32); n = n @ M.T; n[..., 2] = np.abs(n[..., 2]); return np.concatenate([col[..., :3] / np.maximum(a, 1e-3), a, n * 0.5 + 0.5], -1)


def load_gltf(name):
    before = set(bpy.data.objects); d = os.path.join(PH, name); bpy.ops.import_scene.gltf(filepath=os.path.join(d, next(f for f in os.listdir(d) if f.endswith('.gltf')))); obs = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']; bpy.context.view_layer.update()
    for o in obs: o.data = o.data.copy(); o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
    for o in [o for o in bpy.data.objects if o not in before and o.type != 'MESH']: bpy.data.objects.remove(o, do_unlink=True)
    return obs


# ------------------------------------------------------------------ 1. twigs: the single twigs of Poly Haven's fir_tree_01 seen from above
def twigs():
    """Whole branches (about 2.2 m) and a tip, already modelled as cards by Poly Haven: pictures from above, stem along +y, foot at the bottom."""
    names = [f'fir_tree_01_twig_{k}_LOD1' for k in ('main_a', 'main_c', 'main_b', 'tip_d')]; d = os.path.join(PH, 'fir_tree_01'); tx = os.path.join(d, 'textures')
    with bpy.data.libraries.load(os.path.join(d, next(x for x in os.listdir(d) if x.endswith('.blend'))), link=False) as (src, dst): dst.objects = [n for n in names if n in src.objects]
    for im in bpy.data.images:                                            # appended pictures keep paths relative to the library
        f = os.path.basename(im.filepath.replace('\\', '/')); q = os.path.join(tx, f)
        if im.source == 'FILE' and os.path.exists(q): im.filepath = q; im.reload()
    out = {}
    for o, px in zip(dst.objects, (512, 512, 512, 512)):
        sc.collection.objects.link(o); o.matrix_world = Matrix(); bpy.context.view_layer.update(); V = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', V); V = V.reshape(-1, 3); c = V.mean(0); ax = Vector((float(c[0]), float(c[1]), 0)).normalized(); pr = V[:, 0] * ax.x + V[:, 1] * ax.y; lat = np.abs(-V[:, 0] * ax.y + V[:, 1] * ax.x); L = float(max(pr.max(), lat.max() * 2)) * 1.01
        out[o.name.split('twig_')[1][:-5]] = (shoot([o], ax * L * 0.5 + Vector((0, 0, float(c[2]))), (0, 0, 1), ax, L, L, (px, px), 'tw_' + o.name[-10:], 'tex'), L); print(o.name, round(L, 2), 'cover', round(float(out[o.name.split('twig_')[1][:-5]][0][..., 3].mean()), 2), flush=True); bpy.data.objects.remove(o, do_unlink=True)
    return out


def stamp(D, T, x, y, ang, size, shade=1.0, flip=False):
    """Lay sprite T (foot at its bottom centre, pointing up) on card D with its foot at (x, y) px, turned by ang, `size` px long."""
    h, w = T.shape[:2]; H, W = D.shape[:2]; r = size * 1.12; x0, x1, y0, y1 = int(max(0, x - r)), int(min(W, x + r)), int(max(0, y - r)), int(min(H, y + r))
    if x1 <= x0 or y1 <= y0: return
    Y, X = np.mgrid[y0:y1, x0:x1].astype(np.float32); dx, dy = X - x, Y - y; c, s = math.cos(ang), math.sin(ang); u = (dx * c - dy * s) / size; v = (dx * s + dy * c) / size; u = -u if flip else u
    U, Vv = (u + 0.5) * (w - 1), v * (h - 1); ok = (U >= 0) & (U < w - 1) & (Vv >= 0) & (Vv < h - 1); i, j = np.clip(Vv.astype(int), 0, h - 2), np.clip(U.astype(int), 0, w - 2); fv, fu = (Vv - i)[..., None], (U - j)[..., None]
    q = (T[i, j] * (1 - fv) * (1 - fu) + T[i, j + 1] * (1 - fv) * fu + T[i + 1, j] * fv * (1 - fu) + T[i + 1, j + 1] * fv * fu) * ok[..., None]; a = q[..., 3:4]; P = D[y0:y1, x0:x1]; n = q[..., 4:7] * 2 - 1; nx = -n[..., 0] if flip else n[..., 0]
    P[..., :3] = q[..., :3] * shade * a + P[..., :3] * (1 - a); P[..., 4:7] = np.stack([nx * c + n[..., 1] * s, -nx * s + n[..., 1] * c, n[..., 2]], -1) * 0.5 * a + 0.5 * a + P[..., 4:7] * (1 - a); P[..., 3:4] = a + P[..., 3:4] * (1 - a)


def branch(T, seed, W=1024, H=512):
    """2 m branch growing along +x, laid out of 45 cm twigs at their true size: a dark layer below, then side sprays from the stem outwards, then the tips."""
    r = random.Random(seed); D = np.zeros((H, W, 7), np.float32); D[..., 4:7] = (0.5, 0.5, 1.0); ppm = W / 2.0; ym = H / 2; tw = 0.46 * ppm; big, tips = T[:2], T[2:]
    half = lambda t: (0.46 * (1 - t) ** 0.62 * min(1, 0.45 + t * 3.2) + 0.05) * ppm                                              # outline: half width along the stem
    for sh, step, k in ((0.40, 0.105, 0.84), (0.78, 0.090, 0.88), (1.05, 0.125, 0.70)):
        x = 0.10 * W
        while x < W * 0.90:
            t = x / W
            for s in (1, -1):
                a = r.uniform(0.80, 1.10) * (1 - 0.30 * t); L = half(t) * r.uniform(0.62, 1.16) / math.sin(a); reach = L - tw * 0.72; m = max(1, math.ceil(reach / (tw * 0.42)) + 1)
                for q in range(m):
                    e = max(0, reach) * q / max(1, m - 1) if m > 1 else 0; stamp(D, r.choice(big if q < m - 1 else T), x + math.cos(a) * e, ym + s * math.sin(a) * e, PI / 2 - s * (a + r.uniform(-0.22, 0.22)), min(tw, L * 1.05) * k * r.uniform(0.86, 1.06), sh * r.uniform(0.86, 1.10), r.random() < 0.5)
            x += step * W * r.uniform(0.8, 1.2)
        n = int(W * 0.95); D[int(ym) - 3:int(ym) + 3, :n, :3] = (0.050, 0.036, 0.024); D[int(ym) - 3:int(ym) + 3, :n, 3] = 1
    for q in range(5): stamp(D, r.choice(T), W * (0.64 + 0.045 * q), ym, PI / 2 + r.uniform(-0.35, 0.35), tw * 0.8, 1.05, r.random() < 0.5)
    g = np.linspace(0, 1, W, dtype=np.float32)[None, :, None]; D[..., :3] *= (0.34 + 0.74 * np.clip(g / 0.8, 0, 1) ** 0.9) * np.array([0.80, 0.77, 0.80], np.float32)      # darker towards the stem of the tree, muted green
    print('branch cover', round(float((D[..., 3] > 0.42).mean()), 2), flush=True); return D


def sprigs():
    """The four leafy twigs of Poly Haven's shrub_04 seen from the side: square pictures, foot at the bottom centre."""
    obs = load_gltf('shrub_04'); V = np.concatenate([np.array([v.co[:] for v in o.data.vertices], np.float32) for o in obs]); mn, mx = V.min(0), V.max(0); W = float(mx[0] - mn[0]) * 1.02; c = (mn + mx) / 2; out = []
    P = shoot(obs, (float(c[0]), float(c[1]), float(mn[2]) + W / 4), (0, -1, 0), (0, 0, 1), W, W / 2, (2048, 1024), 'sprigs', 'tex'); on = P[..., 3].max(0) > 0.06; x = 0
    while x < 2048:
        if not on[x]: x += 1; continue
        e = x
        while e < 2048 and on[e:e + 12].any(): e += 1
        if e - x > 60:
            Q = P[:, x:e]; rows = np.where(Q[..., 3].max(1) > 0.06)[0]; y0, y1 = rows[0], rows[-1] + 1; Q = Q[y0:y1]; f = np.where(Q[:max(3, len(Q) // 40), :, 3].max(0) > 0.06)[0]; f = int(f.mean()); h, w = Q.shape[:2]; S_ = max(h, 2 * max(f, w - f)) + 4
            D = np.zeros((S_, S_, 7), np.float32); D[..., 4:7] = (0.5, 0.5, 1.0); i = S_ // 2 - f; D[:h, i:i + w] = Q; out.append(D); print('sprig', w, h, 'cover', round(float((Q[..., 3] > 0.4).mean()), 2), flush=True)
        x = e
    for o in obs: bpy.data.objects.remove(o, do_unlink=True)
    return out


def clump(T, seed, fan=False, W=512):
    """Leaves for one card: a round tuft (twigs from the middle outwards, dark ones behind) or, fan = a single loose shoot with its foot at the bottom centre. Never touches the edge of the card."""
    r = random.Random(seed); D = np.zeros((W, W, 7), np.float32); D[..., 4:7] = (0.5, 0.5, 1.0)
    for sh, n, k in (((0.45, 9, 0.44), (0.92, 11, 0.40)) if fan else ((0.24, 24, 0.50), (0.52, 20, 0.50), (0.96, 19, 0.47))):
        for i in range(n):
            if fan: q = r.random(); x, y, g = W * (0.5 + 0.05 * math.sin(q * 5 + seed)), W * (0.02 + 0.66 * q), (r.uniform(0.25, 1.0) * (1 - 0.6 * q)) * (1 if i % 2 else -1)
            else: a = r.uniform(0, 2 * PI); q = math.sqrt(r.random()) * 0.20; x, y, g = W * (0.5 + math.sin(a) * q), W * (0.5 + math.cos(a) * q), a + r.uniform(-0.55, 0.55)
            L = W * k * r.uniform(0.80, 1.20); c_, s_ = abs(math.cos(g)), abs(math.sin(g)); L = min(L, (0.485 * W - abs(x - W / 2)) / (s_ + 0.32 * c_), (0.485 * W - abs(y - W / 2)) / (c_ + 0.32 * s_) if not fan or math.cos(g) * (y - W / 2) > 0 else 9e9)
            if L > 0.14 * W: stamp(D, r.choice(T), x, y, g, L, sh * r.uniform(0.80, 1.16), r.random() < 0.5)
    if not fan:      # leaves over the middle, where the twigs meet: no wreath
        for i in range(34): a = r.uniform(0, 2 * PI); q = math.sqrt(r.random()) * 0.17; stamp(D, r.choice(T), W * (0.5 + math.sin(a) * q), W * (0.5 + math.cos(a) * q), r.uniform(0, 2 * PI), W * r.uniform(0.20, 0.30), r.uniform(0.62, 1.05), r.random() < 0.5)
    if fan: n = int(W * 0.72); D[:n, W // 2 - 2:W // 2 + 2, :3] = np.where(D[:n, W // 2 - 2:W // 2 + 2, 3:4] > 0.4, D[:n, W // 2 - 2:W // 2 + 2, :3], (0.045, 0.034, 0.024)); D[:n, W // 2 - 2:W // 2 + 2, 3] = 1
    D[..., :3] *= np.array([0.80, 0.80, 0.70], np.float32); print('clump cover', round(float((D[..., 3] > 0.42).mean()), 2), flush=True); return D


# ------------------------------------------------------------------ 2. atlas
A = np.zeros((S, S, 7), np.float32); A[..., 4:7] = (0.5, 0.5, 1.0); REG = {}


def region(name, x, y, w, h, px=None): REG[name] = (x, y, w, h); A[y:y + h, x:x + w] = px if px is not None else A[y:y + h, x:x + w]


def pic(path, size, data=False):
    im = image(path, data); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]; k = max(1, h // size[1]); a = a[:size[1] * k, :size[0] * k] if w // k >= size[0] else a; return a.reshape(a.shape[0] // k, k, a.shape[1] // k, k, 3).mean((1, 3))


lin = lambda v: np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
T = twigs(); T = [T[k][0] for k in ('main_a', 'main_c', 'main_b', 'tip_d')]
for q in T: q[..., 3] = np.clip(q[..., 3] * 1.5, 0, 1)
for nm, x, y, sd in (('br_a', 0, 0, 5), ('br_b', 1024, 0, 23), ('br_c', 0, 512, 41), ('br_d', 1024, 512, 67)): region(nm, x, y, 1024, 512, branch(T, sd))
region('tip', 1536, 1024, 512, 512, T[2])
bk = os.path.join(CACHE, 'pbr', 'pine_bark'); q = np.ones((512, 512, 7), np.float32); q[..., :3] = lin(pic(bk + '/col.jpg', (512, 512))) * np.array([0.52, 0.56, 0.58]); q[..., 4:7] = pic(bk + '/nor.jpg', (512, 512), True); region('bark', 0, 1024, 512, 512, q)
T4 = sprigs(); region('bu_a', 512, 1024, 512, 512, clump(T4, 3)); region('bu_b', 1024, 1024, 512, 512, clump(T4, 8, True))


# ------------------------------------------------------------------ 3. trees
class Tree:
    def __init__(self): self.v, self.n, self.u, self.f = [], [], [], []

    def quad(self, p, uv, n): b = len(self.v); self.v += p; self.u += uv; self.n += n; self.f.append((b, b + 1, b + 2, b + 3))

    def mesh(self, name):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in self.v], [], self.f); L = me.uv_layers.new(name='atlas'); L.data.foreach_set('uv', np.array([self.u[i] for f in self.f for i in f], np.float32).ravel()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set([tuple(Vector(self.n[i]).normalized()) for f in self.f for i in f]); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o


def uvr(name, u, v): x, y, w, h = REG[name]; return ((x + 1.5 + u * (w - 3)) / S, (y + 1.5 + v * (h - 3)) / S)


def trunk(T, path, r0, seg=8, fork=1.0):
    """Tapering trunk along path [(x, y, z)] (Blender space), bark mirrored every 2 m."""
    rings = []; run = 0.0
    for i, p in enumerate(path):
        if i: run += (Vector(p) - Vector(path[i - 1])).length
        t = i / (len(path) - 1); r = r0 * (1 - t) ** 0.85 * fork + 0.012 + (r0 * 0.55 * max(0, 1 - run / 0.55) ** 2); rings.append((Vector(p), r, run))
    for (p, r, a), (q, s, b) in zip(rings, rings[1:]):
        for k in range(seg):
            c = [2 * PI * (k + d) / seg for d in (0, 1)]; pp = [p + Vector((math.cos(e), math.sin(e), 0)) * r for e in c] + [q + Vector((math.cos(e), math.sin(e), 0)) * s for e in reversed(c)]; va, vb = [(lambda m: m if m <= 1 else 2 - m)((w / 2.0) % 2) for w in (a, b)]; va, vb = (va, vb) if abs(va - vb) > 1e-3 else (va, va + 0.2)
            T.quad(pp, [uvr('bark', k / seg, va), uvr('bark', (k + 1) / seg, va), uvr('bark', (k + 1) / seg, vb), uvr('bark', k / seg, vb)], [Vector((math.cos(e), math.sin(e), 0.1)) for e in (c[0], c[1], c[1], c[0])])


def fir(name, H, base, spread, seed, gaps=0.0, lod=0):
    """Whorls of branch cards; every card is folded along its stem and hangs down a little at the sides and the tip."""
    r = random.Random(seed); T_ = Tree(); lean = (r.uniform(-0.02, 0.02), r.uniform(-0.02, 0.02)); at = lambda z: Vector((lean[0] * z + 0.05 * math.sin(z * 0.7 + seed), lean[1] * z + 0.05 * math.cos(z * 0.6 + seed), z)); up = Vector((0, 0, 1))
    trunk(T_, [at(H * i / (9 if lod == 0 else 4)) for i in range(10 if lod == 0 else 5)], 0.14 + H * 0.007, 8 if lod == 0 else 5); z = base; k = 0
    while z < H * 0.975:
        t = (z - base) / (H - base); L = spread * ((1 - t) ** 0.80 * (0.78 + 0.22 * math.sin(PI * min(1, t * 3 + 0.35)))) + 0.22; n = (7 if t < 0.8 else 5) if lod == 0 else 6
        for b in range(n):
            if r.random() < gaps * (1.6 - t): continue
            a = b * 2 * PI / n + k * 0.71 + r.uniform(-0.28, 0.28); l = L * (r.uniform(0.62, 0.86) if r.random() < 0.35 else r.uniform(0.86, 1.14)); zz = z + r.uniform(-0.20, 0.20) * (1 - 0.6 * t); el = lerp(-0.34, 0.80, t ** 1.4) + r.uniform(-0.12, 0.12); d = Vector((math.cos(a), math.sin(a), 0)); reg = ('br_a', 'br_b', 'br_c', 'br_d')[r.randrange(4)]; segs = (3 if t < 0.55 else 2) if lod == 0 else 1; o0 = at(zz) - d * 0.05; wd = l * (0.56 if lod == 0 else 0.80); fold = r.uniform(0.25, 0.50); sd = d.cross(up)
            nn = lambda q: Vector((q.x - o0.x, q.y - o0.y, 0)) * (0.5 / max(0.3, l)) + up * 0.80 + d * 0.22
            for s in (1, -1):
                prev = None
                for i in range(segs + 1):
                    u = i / segs; p = o0 + d * l * u * math.cos(el) + up * (l * u * math.sin(el) - (0.20 * l * u * u if t < 0.7 else -0.04 * l * u)); e = p + (sd * s * math.cos(fold) - up * math.sin(fold)) * wd / 2; row = (p, e, u)
                    if prev: q = [prev[0], row[0], row[1], prev[1]]; w = [uvr(reg, prev[2], 0.5), uvr(reg, u, 0.5), uvr(reg, u, 0.5 + 0.5 * s), uvr(reg, prev[2], 0.5 + 0.5 * s)]; T_.quad(q if s < 0 else q[::-1], w if s < 0 else w[::-1], [nn(v) for v in (q if s < 0 else q[::-1])])
                    prev = row
        k += 1; z += lerp(0.31, 0.19, t) * (1 if lod == 0 else 1.45) * (H / 11) ** 0.5
    for a in (0.3, 1.87): d = Vector((math.cos(a), math.sin(a), 0)) * 0.30; p, q = at(H * 0.93), at(H * 1.02); T_.quad([p - d, p + d, q + d, q - d], [uvr('tip', 0.1, 0.1), uvr('tip', 0.9, 0.1), uvr('tip', 0.9, 1), uvr('tip', 0.1, 1)], [d + up] * 4)
    return T_.mesh(name + (f'__{lod}' if lod else ''))


def dead(name, H, seed, lod=0):
    """Bare standing trunk with broken limbs."""
    r = random.Random(seed); T_ = Tree(); at = lambda z: Vector((0.10 * math.sin(z * 0.5 + seed), 0.09 * math.cos(z * 0.43 + seed), z)); trunk(T_, [at(H * i / 8) for i in range(9)], 0.17, 8 if lod == 0 else 5)
    for i in range(26 if lod == 0 else 12): z = r.uniform(0.18, 0.97) * H; a = r.uniform(0, 6.28); l = r.uniform(0.35, 1.5) * (1.15 - z / H); el = r.uniform(-0.25, 0.65); p = at(z); d = Vector((math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el))); m = p + d * l * 0.55 + Vector((0, 0, -0.06 * l)); trunk(T_, [p, m, p + d * l + Vector((r.uniform(-0.1, 0.1), r.uniform(-0.1, 0.1), 0.10 * l))], 0.030, 4)
    return T_.mesh(name + (f'__{lod}' if lod else ''))


def bush(name, R_, H, seed, lod=0):
    """A shell of round leaf tufts, each turned and tilted its own way, an upright core that closes the view, loose shoots that break the outline; normals of one round mass."""
    r = random.Random(seed); T_ = Tree(); up = Vector((0, 0, 1)); mid = Vector((0, 0, H * 0.25)); nn = lambda p: ((p - mid).normalized() + up * 0.45).normalized(); ph = r.uniform(0, 6.28); lump = lambda a: 1 + 0.27 * math.sin(2 * a + seed) + 0.19 * math.sin(3 * a + 2.1 * seed)
    def card(c, n, size, roll, reg, foot=False):
        n = n.normalized(); x = n.cross(up); x = x.normalized() if x.length > 0.05 else Vector((1, 0, 0)); y = x.cross(n) * -1; y = y if y.z >= 0 else -y; cs, sn = math.cos(roll), math.sin(roll); x, y = x * cs + y * sn, y * cs - x * sn; w, h = size[0] / 2, size[1]; m = r.random() < 0.5
        q = [c - x * w, c + x * w, c + x * w + y * h, c - x * w + y * h] if foot else [c - x * w - y * h / 2, c + x * w - y * h / 2, c + x * w + y * h / 2, c - x * w + y * h / 2]; uv = [uvr(reg, 1 - u if m else u, v) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))]; T_.quad(q, uv, [nn(v) for v in q])
    N = 27 if lod == 0 else 11
    for i in range(N):
        t = (i + 0.5) / N; a = ph + i * 2.39996 + r.uniform(-0.25, 0.25); z = H * (0.08 + 0.74 * t ** 1.15) + r.uniform(-0.05, 0.05); e = max(0.0, 1 - ((z - 0.22 * H) / (0.80 * H)) ** 2) ** 0.5; rad = R_ * lump(a) * e * (0.66 if lod == 0 else 0.58) * r.uniform(0.86, 1.12); p = Vector((math.cos(a) * rad, math.sin(a) * rad, z))
        n = Vector((math.cos(a), math.sin(a), (z - 0.30 * H) / H * 1.5)) + Vector((r.uniform(-0.45, 0.45), r.uniform(-0.45, 0.45), r.uniform(-0.25, 0.45))); s_ = R_ * (0.86 if lod == 0 else 1.22) * r.uniform(0.80, 1.18) * (1 - 0.18 * t); card(p, n, (s_, s_), r.uniform(0, 6.28), 'bu_a')
    for i in range(3 if lod == 0 else 2): a = i * PI / (3 if lod == 0 else 2) + 0.3; card(Vector((0, 0, H * 0.44)), Vector((math.cos(a), math.sin(a), 0)), (R_ * 1.35, H * 0.98), 0, 'bu_a')
    if lod == 0:
        for i in range(9): a = ph + i * 0.70 + r.uniform(-0.3, 0.3); t = r.uniform(0.05, 1.05); d = Vector((math.cos(a), math.sin(a), 0)); f = d * R_ * 0.26 + up * H * r.uniform(0.16, 0.42); y = (up * math.cos(t) + d * math.sin(t)).normalized(); card(f, d * math.cos(t) - up * math.sin(t), (R_ * 0.58, H * r.uniform(0.46, 0.64)), r.uniform(-0.35, 0.35), 'bu_b', True)
    return T_.mesh(name + (f'__{lod}' if lod else ''))


EX = {}
for nm, H, bs, sp, sd, gp in (('fir_a', 12.0, 1.05, 2.55, 11, 0.06), ('fir_b', 10.0, 0.70, 2.45, 29, 0.03), ('fir_c', 13.5, 3.3, 2.20, 47, 0.18)): EX[nm] = [fir(nm, H, bs, sp, sd, gp), fir(nm, H, bs, sp, sd, gp, 1)]
EX['snag'] = [dead('snag', 8.5, 5), dead('snag', 8.5, 5, 1)]
for nm, rr, hh, sd in (('bush_a', 1.02, 1.12, 21), ('bush_b', 0.84, 1.38, 34)): EX[nm] = [bush(nm, rr, hh, sd), bush(nm, rr, hh, sd, 1)]
for k, L in EX.items(): print(k, [tris_of(o) for o in L], [round(d, 2) for d in L[0].dimensions], flush=True)


# ------------------------------------------------------------------ 4. pictures of the trees for level 2, then the finished atlas
def atlas_images():
    fg = A[..., 3:4]; c = A[..., :3].copy(); w = np.repeat((fg > 0.35).astype(np.float32), 3, -1)                                      # bleed leaf colour into the gaps (no dark fringes in the mips)
    acc, wt = c * w, w.copy()
    for k in (1, 2, 4, 8, 16, 32):
        for ax in (0, 1):
            for s_ in (k, -k): acc = acc + np.roll(acc, s_, ax) * 0.5; wt = wt + np.roll(wt, s_, ax) * 0.5
        hole = w[..., :1] < 0.5; f_ = acc / np.maximum(wt, 1e-6); c = np.where(hole & (wt > 1e-5), f_, c)
    out = {}
    for nm, arr, cs in (('color', np.concatenate([to_s(np.clip(c, 0, 1)), np.clip(fg, 0, 1)], -1), 'sRGB'), ('normal', np.concatenate([np.clip(A[..., 4:7], 0, 1), np.ones_like(fg)], -1), 'Non-Color')):
        im = bpy.data.images.new('plants_' + nm, S, S, alpha=nm == 'color'); im.colorspace_settings.name = cs; im.alpha_mode = 'CHANNEL_PACKED'; im.pixels.foreach_set(arr.astype(np.float32).ravel()); p = os.path.join(TMP, f'plants_{nm}.png'); im.filepath_raw = p; im.file_format = 'PNG'; im.save(); im.source = 'FILE'; im.filepath = p; im.reload(); im.colorspace_settings.name = cs; im.alpha_mode = 'CHANNEL_PACKED'; out[nm] = im
    return out


def material(I):
    m = bpy.data.materials.get('plants') or bpy.data.materials.new('plants'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = Nodes(nt); out = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); N.link(b.outputs[0], out.inputs['Surface']); t = N.new('ShaderNodeTexImage'); t.image = I['color']; N.link(t.outputs['Color'], b.inputs['Base Color'])
    g = N.math('GREATER_THAN', t.outputs['Alpha'], 0.5); N.link(g, b.inputs['Alpha']); nm = N.new('ShaderNodeNormalMap'); tn = N.new('ShaderNodeTexImage'); tn.image = I['normal']; N.link(tn.outputs['Color'], nm.inputs['Color']); N.link(nm.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = 0.85; m.use_backface_culling = False; return m


I = atlas_images(); M_ = material(I)
for L in EX.values():
    for o in L: o.data.materials.clear(); o.data.materials.append(M_)
x = 0
for nm in ('fir_a', 'fir_b', 'fir_c', 'snag'):
    o = EX[nm][0]; H = o.dimensions.z; w = H / 2
    for k, d in enumerate(((1, 0, 0), (0, 1, 0)) if nm != 'snag' else ((1, 0, 0),)):
        p = shoot([o], (0, 0, H / 2), d, (0, 0, 1), w, H, (256, 512), f'imp_{nm}{k}', 'self'); region(f'i_{nm}{k}', x, 1536, 256, 512, p); x += 256
    o.data.materials.clear(); o.data.materials.append(M_); T_ = Tree(); n = 2 if nm != 'snag' else 1
    for k in range(2): a = k * PI / 2; d = Vector((-math.sin(a), math.cos(a), 0)) if k == 0 else Vector((-1, 0, 0)); rg = f'i_{nm}{k % n}'; nr = Vector((math.cos(a), math.sin(a), 0)); T_.quad([d * -w / 2, d * w / 2, d * w / 2 + Vector((0, 0, H)), d * -w / 2 + Vector((0, 0, H))], [uvr(rg, 0, 0), uvr(rg, 1, 0), uvr(rg, 1, 1), uvr(rg, 0, 1)], [nr * 0.25 + d * -0.45 + Vector((0, 0, 0.7)), nr * 0.25 + d * 0.45 + Vector((0, 0, 0.7)), nr * 0.25 + d * 0.3 + Vector((0, 0, 0.9)), nr * 0.25 - d * 0.3 + Vector((0, 0, 0.9))])
    q = T_.mesh(nm + '__2'); q.data.materials.append(M_); EX[nm].append(q)
for i, nm in enumerate(('bush_a', 'bush_b')):
    o = EX[nm][0]; w = 2.5; p = shoot([o], (0, 0, w / 2 - 0.08), (1, 0, 0), (0, 0, 1), w, w, (256, 256), f'imp_{nm}', 'self'); region('i_' + nm, 1792, 1536 + 256 * i, 256, 256, p); T_ = Tree(); H = o.dimensions.z * 1.04 / w
    for k in range(2): a = k * PI / 2 + 0.4; d = Vector((-math.sin(a), math.cos(a), 0)); nr = Vector((math.cos(a), math.sin(a), 0)); z0, z1 = Vector((0, 0, -0.08)), Vector((0, 0, -0.08 + H * w)); T_.quad([d * -w / 2 + z0, d * w / 2 + z0, d * w / 2 + z1, d * -w / 2 + z1], [uvr('i_' + nm, 0, 0), uvr('i_' + nm, 1, 0), uvr('i_' + nm, 1, H), uvr('i_' + nm, 0, H)], [(nr * 0.25 + d * s_ + Vector((0, 0, 0.75))).normalized() for s_ in (-0.5, 0.5, 0.35, -0.35)])
    q = T_.mesh(nm + '__2'); EX[nm].append(q); o.data.materials.clear(); o.data.materials.append(M_)
I = atlas_images(); M_ = material(I); ex = [o for L in EX.values() for o in L]
for o in ex: o.data.materials.clear(); o.data.materials.append(M_); o.hide_render = False
for o in list(bpy.data.objects):
    if o not in ex: o.name = 'tmp_' + o.name
for k, L in EX.items():
    for i, o in enumerate(L): o.name = 'zz'; o.name = k + (f'__{i}' if i else ''); o.data.name = o.name
for o in bpy.data.objects: o.select_set(o in ex)
os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, 'plants.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_draco_mesh_compression_enable=False, export_image_format='WEBP', export_image_quality=84, export_vertex_color='NONE', export_animations=False, export_extras=False, export_cameras=False, export_lights=False, export_tangents=False)
print('[plants]', round(os.path.getsize(path) / 1048576, 2), 'MB', flush=True)
