"""灰沢ダム: 杉 (Cryptomeria) branch textures, built needle by needle and rendered to an atlas (Blender 5.x, headless):
    Blender -b --factory-startup --python tools/blender/dam_sugi.py -- OUTDIR [px]
Writes OUTDIR/{color,normal}_<cell>.png (RGBA colour with baked occlusion, camera-space normals).
Real sugi: awl-shaped needles (6-12 mm) spiral round rope-like shoots; shoots cluster into rounded, upturned sprays;
inside the crown the sprays go brown and hang on dead twigs. Cells:
  a, b  green sprays 1.0 x 1.0 m (branch grows from the bottom centre upwards)
  c     a whole branch end, 2.4 x 2.4 m, made of many sprays (for the mid-distance trees)
  d     dead twig with brown needles (lower stem, forest-floor litter)
"""
import bpy, sys, os, math, random
from mathutils import Vector, Matrix, noise
GOLD = math.radians(137.508)


class Mesh:
    def __init__(self): self.v, self.f, self.c = [], [], []

    def needle(self, p, d, side, l, w, col):
        """thin 3-sided spike curved a little towards the shoot axis"""
        n = d.cross(side).normalized(); b = len(self.v)
        self.v += [p + side * w, p - side * w * 0.5 + n * w * 0.8, p - side * w * 0.5 - n * w * 0.8, p + d * l * 0.62 + side * w * 0.2, p + d * l]
        self.f += [(b, b + 1, b + 3), (b + 1, b + 2, b + 3), (b + 2, b, b + 3), (b + 3, b + 1, b + 4), (b, b + 3, b + 4)]
        self.c += [col] * 5

    def stem(self, pts, r0, r1, col):
        n = 5; base = len(self.v)
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            u = d.cross(Vector((0.3, 0.1, 1))).normalized(); w = d.cross(u); r = r0 + (r1 - r0) * i / max(1, len(pts) - 1)
            for k in range(n): a = k / n * 6.2832; self.v.append(p + (u * math.cos(a) + w * math.sin(a)) * r); self.c.append(col)
        for i in range(len(pts) - 1):
            for k in range(n): a, b = base + i * n + k, base + i * n + (k + 1) % n; self.f.append((a, b, b + n, a + n))


def curve(p, d, L, bend, n, wob=0.0, R=random):
    """polyline of length L starting at p along d, bending towards `bend` (vector per metre)"""
    pts, q, dd = [p.copy()], p.copy(), d.normalized()
    for i in range(n):
        dd = (dd + bend * (L / n) + Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1))) * wob).normalized()
        q = q + dd * (L / n); pts.append(q.copy())
    return pts


def shoot(M, R, pts, dens, l0, col, tip, w0=0.0011, start=0.0):
    """needles spiralling round a shoot (polyline): incurved awls, the shoot reads as a green rope 2*l0*0.7 thick"""
    seg = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]; L = sum(seg); n = int(L * dens); a0 = R.random() * 6.28
    for k in range(int(n * start), n):
        s = (k + 0.5) / n * L; i = 0
        while i < len(seg) - 1 and s > seg[i]: s -= seg[i]; i += 1
        t = (k + 0.5) / n; ax = (pts[i + 1] - pts[i]).normalized(); p = pts[i] + ax * s
        u = ax.cross(Vector((0.21, 0.35, 0.91))).normalized(); w = ax.cross(u); a = a0 + k * GOLD; rad = u * math.cos(a) + w * math.sin(a)
        prof = min(1, 0.7 + t * 2) * min(1, (1 - t) * 6 + 0.45)
        d = (ax * R.uniform(0.5, 0.75) + rad * R.uniform(0.7, 0.95)).normalized()
        k2 = R.uniform(0.8, 1.15) * (0.8 + 0.32 * t); y = max(0.0, t - 0.6) * 2.2; c = [col[j] * k2 * (1 + (tip[j] - 1) * y) for j in range(3)]
        M.needle(p + rad * 0.0008, d, ax.cross(rad), l0 * prof * R.uniform(0.85, 1.15), w0, c)


GREEN = (0.052, 0.098, 0.026); TIPC = (2.0, 1.7, 1.25); TWIG = (0.075, 0.055, 0.03); BROWN = (0.15, 0.072, 0.03)


def spray(M, R, p, d, up, L, dens=1700, col=GREEN, tip=TIPC, bare=0.0, needle=0.0125, w0=0.0011, sp1=0.034, sp2=0.021):
    """one sugi spray: leader -> side shoots all round it (mostly to the sides) -> crowded finger-like shoots that sweep upwards / forwards"""
    side = d.cross(up).normalized()
    main = curve(p, d, L, up * 0.9 / max(L, 0.2), 10, 0.03, R); M.stem(main, 0.0032 * (L / 0.9 + 0.3), 0.001, TWIG)
    if bare < 0.5: shoot(M, R, main, dens, needle, col, tip, w0, 0.12)
    n = max(5, int(L / sp1)); az = R.random() * 6.28
    for i in range(n):
        t = 0.05 + 0.9 * (i + R.uniform(-0.3, 0.3)) / n
        if t < bare * 0.55 or t < 0: continue
        k = min(9, int(t * 10)); q = main[k].lerp(main[min(10, k + 1)], t * 10 - k); dm = (main[k + 1] - main[k]).normalized()
        az += GOLD; s = (side * math.cos(az) * 1.35 + up * math.sin(az) * 0.8).normalized()
        l = L * (0.47 * math.sin(math.pi * min(1, 0.25 + t * 0.75)) ** 0.7 + 0.05) * R.uniform(0.78, 1.12)
        sub = curve(q, dm * R.uniform(0.8, 1.05) + s * R.uniform(0.7, 0.95), l, (dm * 1.2 + up * 1.1) / max(l, 0.1) * 0.55, 7, 0.04, R)
        M.stem(sub, 0.0017, 0.0008, TWIG); cc = [c * R.uniform(0.86, 1.14) for c in col]
        shoot(M, R, sub, dens, needle, cc, tip, w0, 0.0 if bare < 0.5 else 0.5)
        m = max(1, int(l / sp2)); a2 = R.random() * 6.28; sd = dm.cross(up).normalized()
        for j in range(m):
            u = 0.08 + 0.86 * (j + R.random() * 0.6) / m
            if R.random() < bare * 0.7: continue
            a = min(6, int(u * 7)); q2 = sub[a].lerp(sub[a + 1], u * 7 - a); d2 = (sub[a + 1] - sub[a]).normalized(); a2 += GOLD
            e1 = d2.cross(up).normalized(); e2 = e1.cross(d2); s2 = e1 * math.cos(a2) * 1.2 + e2 * math.sin(a2)
            l2 = R.uniform(0.06, 0.13) * (1.2 - u * 0.55) * (0.62 + L * 0.42)
            shoot(M, R, curve(q2, d2 * 0.95 + s2 * 0.75, l2, (d2 * 1.4 + up * 1.2) * 4.5, 5, 0.04, R), dens * 1.05, needle, cc, tip, w0)


def build(cell):
    R = random.Random({'a': 11, 'b': 29, 'c': 47, 'd': 83}[cell]); M = Mesh(); Y, Z = Vector((0, 1, 0)), Vector((0, 0, 1))
    if cell in 'ab':
        size = 1.0
        spray(M, R, Vector((0, 0, 0)), Vector((0.05 if cell == 'a' else -0.06, 1, 0)), Z, 0.9)
        for k in range(5):      # neighbouring sprays of the same branch: the card is a full, rounded clump
            y = 0.0 + k * 0.1; s = 1 if (k + (cell == 'b')) % 2 else -1
            spray(M, R, Vector((0.0, y, -0.06 - 0.02 * k)), Vector((s * R.uniform(0.35, 0.8), 1, R.uniform(-0.1, 0.2))), Z, 0.7 - k * 0.06, dens=1200, col=[c * 0.8 for c in GREEN], sp1=0.045, sp2=0.028)
    elif cell == 'c':
        size = 2.4
        main = curve(Vector((0, 0, 0)), Y, 2.2, Vector((0.05, 0, 0.1)), 12, 0.03, R); M.stem(main, 0.016, 0.004, TWIG)
        for i in range(34):
            t = 0.03 + 0.95 * i / 34; k = min(11, int(t * 12)); q = main[k].lerp(main[k + 1], t * 12 - k); s = 1 if i % 2 else -1
            l = (0.78 * math.sin(math.pi * min(1, 0.32 + t * 0.68)) ** 0.7 + 0.22) * R.uniform(0.75, 1.1); z = R.uniform(-0.3, 0.3)
            spray(M, R, q + Vector((0, 0, z)), Vector((s * R.uniform(0.5, 1.15) * (1.1 - t * 0.75), 0.75 + t * 0.4, z * 0.6)), Z, l, dens=430, col=[c * R.uniform(0.75, 1.15) for c in GREEN], needle=0.021, w0=0.0026, sp1=0.075, sp2=0.045)
    else:
        size = 1.0
        spray(M, R, Vector((0, 0, 0)), Vector((0.1, 1, 0)), Z, 0.9, dens=1100, col=BROWN, tip=(1.3, 1.2, 1.05), bare=0.62, needle=0.011)
        spray(M, R, Vector((0, 0.1, -0.04)), Vector((-0.6, 1, 0)), Z, 0.6, dens=900, col=[c * 0.8 for c in BROWN], tip=(1.2, 1.1, 1), bare=0.6, needle=0.011)
        spray(M, R, Vector((0, 0.25, -0.02)), Vector((0.8, 1, 0)), Z, 0.45, dens=900, col=[c * 0.9 for c in BROWN], tip=(1.2, 1.1, 1), bare=0.55, needle=0.011)
    return M, size


def nodes(mat, kind, dist=0.09):
    mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); N, Lk = nt.nodes.new, nt.links.new
    out, em = N('ShaderNodeOutputMaterial'), N('ShaderNodeEmission'); Lk(em.outputs[0], out.inputs[0])
    if kind == 'color':
        at = N('ShaderNodeVertexColor'); at.layer_name = 'Col'; ao = N('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = dist; ao.samples = 12
        mp = N('ShaderNodeMapRange'); mp.inputs[1].default_value = 0.08; mp.inputs[2].default_value = 0.95; mp.inputs[3].default_value = 0.26; mp.inputs[4].default_value = 1.12
        mx = N('ShaderNodeVectorMath'); mx.operation = 'SCALE'
        Lk(ao.outputs['AO'], mp.inputs[0]); Lk(at.outputs[0], mx.inputs[0]); Lk(mp.outputs[0], mx.inputs['Scale']); Lk(mx.outputs[0], em.inputs[0])
    else:
        g = N('ShaderNodeNewGeometry'); tr = N('ShaderNodeVectorTransform'); tr.vector_type = 'NORMAL'; tr.convert_from = 'WORLD'; tr.convert_to = 'CAMERA'
        a = N('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = (0.5, 0.5, -0.5); a.inputs[2].default_value = (0.5, 0.5, 0.5)
        Lk(g.outputs['Normal'], tr.inputs[0]); Lk(tr.outputs[0], a.inputs[0]); Lk(a.outputs[0], em.inputs[0])


def render(M, size, name, out, px, ao=0.09, samples=40, top=False):
    """colour (occlusion baked in) + camera-space normals of a mesh standing on y 0 (x -size/2..size/2), orthographic; top: a mat centred on the origin"""
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    me = bpy.data.meshes.new('s'); me.from_pydata([v[:] for v in M.v], [], M.f); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', [x for c in M.c for x in (*c, 1.0)]); me.update()
    ob = bpy.data.objects.new('s', me); sc.collection.objects.link(ob)
    mat = bpy.data.materials.new('m'); me.materials.append(mat)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = size; co = bpy.data.objects.new('c', cam); co.location = (0, 0 if top else size / 2, 4); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = False; sc.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; sc.cycles.filter_width = 1.2
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
        for dv in pr.devices: dv.use = True
        sc.cycles.device = 'GPU'
    except Exception as e: print('cpu', e)
    sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = px
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '8'
    for kind in ('color', 'normal'):
        nodes(mat, kind, ao); sc.view_settings.view_transform = 'Standard' if kind == 'color' else 'Raw'
        sc.render.filepath = os.path.join(out, f'{kind}_{name}.png'); bpy.ops.render.render(write_still=True)
    print('cell', name, len(M.f), 'faces', flush=True)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    OUT = argv[0]; PX = int(argv[1]) if len(argv) > 1 else 1024
    os.makedirs(OUT, exist_ok=True)
    for cell in (argv[2] if len(argv) > 2 else 'abcd'):
        M, size = build(cell); render(M, size, cell, OUT, PX)
