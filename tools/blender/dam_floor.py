"""灰沢ダム: tileable forest-floor texture (2 x 2 m) of a cedar plantation: shed brown sprays, needles, twigs and cones on dark humus.
    Blender -b --factory-startup --python tools/blender/dam_floor.py -- OUTDIR [px]
Writes floor_color.png, floor_normal.png (tangent space, +Y up in the image), floor_height.png."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import dam_sugi as S, dam_plants as P
from mathutils import Vector as V, Matrix, noise
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; PX = int(argv[1]) if len(argv) > 1 else 1024
R = random.Random(7); SIZE = 2.0; Z = V((0, 0, 1))
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
mat = bpy.data.materials.new('m')


def obj_mesh(M, name):
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in M.v], [], M.f); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', [x for c in M.c for x in (*c, 1.0)]); me.update(); me.materials.append(mat); return me


def place(me, x, y, z, yaw, s, tilt=(0, 0)):
    for ox in (-SIZE, 0, SIZE):
        for oy in (-SIZE, 0, SIZE):
            if abs(x + ox) > 1.6 or abs(y + oy) > 1.6: continue
            o = bpy.data.objects.new('i', me); o.matrix_world = Matrix.Translation((x + ox, y + oy, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(tilt[0], 4, 'X') @ Matrix.Rotation(tilt[1], 4, 'Y') @ Matrix.Scale(s, 4); sc.collection.objects.link(o)


# humus: a grid displaced by periodic noise
n = 200; M = S.Mesh()
per = lambda x, y, f, o: noise.noise(V((math.cos(x * math.pi) * f + o, math.sin(x * math.pi) * f, math.cos(y * math.pi) * f + math.sin(y * math.pi) * f * 1.7 + o)))
for j in range(n + 1):
    for i in range(n + 1):
        x, y = -1 + 2 * i / n, -1 + 2 * j / n; h = per(x, y, 1.6, 3) * 0.012 + per(x, y, 7, 9) * 0.005 + per(x, y, 24, 5) * 0.002
        M.v.append(V((x, y, h - 0.012))); k = 0.75 + 0.5 * (per(x, y, 5, 21) * 0.5 + 0.5) + per(x, y, 40, 2) * 0.25; M.c.append((0.052 * k, 0.034 * k, 0.021 * k))
for j in range(n):
    for i in range(n): a = j * (n + 1) + i; M.f.append((a, a + 1, a + n + 2, a + n + 1))
soil = obj_mesh(M, 'soil'); place(soil, 0, 0, 0, 0, 1)
sprays = []
for k in range(14):
    M = S.Mesh(); col = P.mul(R.choice([(0.17, 0.082, 0.035), (0.13, 0.064, 0.03), (0.2, 0.108, 0.05), (0.1, 0.055, 0.031), (0.15, 0.1, 0.06)]), R.uniform(0.75, 1.1))
    if k == 13: col = (0.07, 0.085, 0.028)
    S.spray(M, R, V((0, -0.12, 0)), V((0, 1, 0)), Z, 0.26, dens=640, col=col, tip=(1.15, 1.1, 1.05), bare=0 if k % 3 else 0.4, needle=0.0115, w0=0.0013, sp1=0.03, sp2=0.024); sprays.append(obj_mesh(M, f's{k}'))
for i in range(330):
    k = R.randrange(13) if R.random() < 0.985 else 13; place(sprays[k], R.uniform(-1, 1), R.uniform(-1, 1), i * 0.00009, R.random() * 6.28, R.uniform(0.6, 1.25), (R.uniform(-0.12, 0.12), R.uniform(-0.12, 0.12)))
for b in range(10):      # loose needles, 700 per patch
    M = S.Mesh()
    for i in range(700):
        p = V((R.uniform(-0.5, 0.5), R.uniform(-0.5, 0.5), R.uniform(0, 0.012))); a = R.random() * 6.28; d = V((math.cos(a), math.sin(a), R.uniform(-0.2, 0.2))); M.needle(p, d, d.cross(Z).normalized(), R.uniform(0.008, 0.018), 0.0012, P.mul((0.17, 0.09, 0.042), R.uniform(0.45, 1.35)))
    me = obj_mesh(M, f'n{b}')
    for q in range(3): place(me, R.uniform(-1, 1), R.uniform(-1, 1), 0.004, R.random() * 6.28, 1)
for i in range(46):      # twigs
    M = S.Mesh(); M.stem(S.curve(V((0, 0, 0.004)), V((0, 1, 0)), R.uniform(0.12, 0.5), V((R.uniform(-1, 1), 0, 0)), 8, 0.03, R), R.uniform(0.0025, 0.006), 0.0015, P.mul((0.13, 0.095, 0.065), R.uniform(0.5, 1.2))); place(obj_mesh(M, f't{i}'), R.uniform(-1, 1), R.uniform(-1, 1), 0.02, R.random() * 6.28, 1)
cones = []
for k in range(3):
    M = S.Mesh(); c = P.mul((0.14, 0.08, 0.042), 0.8 + 0.2 * k)
    for m in range(90): t = (m + 0.5) / 90; ph = math.acos(1 - 2 * t); th = m * S.GOLD; dv = V((math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), math.cos(ph))); M.needle(dv * 0.007, dv, dv.cross(V((0.3, 0.4, 0.86))).normalized(), 0.008, 0.003, P.mul(c, R.uniform(0.7, 1.3)))
    cones.append(obj_mesh(M, f'c{k}'))
for i in range(38): place(R.choice(cones), R.uniform(-1, 1), R.uniform(-1, 1), 0.03, R.random() * 6.28, R.uniform(0.8, 1.2))
for i in range(26):      # a few broad leaves blown in
    M = S.Mesh(); l = R.uniform(0.045, 0.08); P.leaf(M, V((0, 0, 0)), V((0, 1, 0.1)), V((R.uniform(-0.4, 0.4), 0, 1)), l, l * 0.55, P.mul(R.choice([(0.19, 0.11, 0.05), (0.12, 0.065, 0.035), (0.24, 0.16, 0.07)]), R.uniform(0.6, 1)), bend=R.uniform(-0.5, 0.9), n=6); place(obj_mesh(M, f'l{i}'), R.uniform(-1, 1), R.uniform(-1, 1), 0.032, R.random() * 6.28, 1)

cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = SIZE; co = bpy.data.objects.new('c', cam); co.location = (0, 0, 4); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = False
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for dv in pr.devices: dv.use = True
    sc.cycles.device = 'GPU'
except Exception as e: print('cpu', e)
sc.render.resolution_x = sc.render.resolution_y = PX; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'
for kind in ('color', 'normal', 'height'):
    if kind == 'height':
        nt = mat.node_tree; nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new; g = N('ShaderNodeNewGeometry'); s = N('ShaderNodeSeparateXYZ'); m = N('ShaderNodeMapRange'); m.inputs[1].default_value = -0.03; m.inputs[2].default_value = 0.05; e = N('ShaderNodeEmission'); o = N('ShaderNodeOutputMaterial'); L(g.outputs['Position'], s.inputs[0]); L(s.outputs[2], m.inputs[0]); L(m.outputs[0], e.inputs[0]); L(e.outputs[0], o.inputs[0])
    else: S.nodes(mat, kind, 0.045)
    sc.view_settings.view_transform = 'Standard' if kind == 'color' else 'Raw'; sc.render.filepath = os.path.join(OUT, f'floor_{kind}.png'); bpy.ops.render.render(write_still=True)
print('floor done')
