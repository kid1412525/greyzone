"""Space Exploration Vehicle (NASA 3D Resources, 413k triangles): reduced to 26k with a fresh unwrap; colour, normals, AO and gloss are baked
from the original, because collapsing its scan-like UV islands smears the windows.

    blender -b --factory-startup -P tools/space/sevbake.py -- NASA_DIR OUT_DIR      -> OUT_DIR/sev_baked.glb   (source 'own:sev_baked' of modellist.py)
"""
import bpy, sys, os, math
import numpy as np
NASA, OUT = sys.argv[sys.argv.index('--') + 1:][:2]; N, TARGET = 2048, 30000
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{NASA}/Space Exploration Vehicle.glb'); sc = bpy.context.scene
ms = [o for o in sc.objects if o.type == 'MESH' and not o.name.lower().startswith('icosphere')]; bpy.ops.object.select_all(action='DESELECT')
for o in ms: o.select_set(True)
bpy.context.view_layer.objects.active = ms[0]
if len(ms) > 1: bpy.ops.object.join()
hi = bpy.context.view_layer.objects.active; hi.name = 'hi'; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
print('high', len(hi.data.polygons), [m.name for m in hi.data.materials], [i.name for i in bpy.data.images], tuple(round(v, 2) for v in hi.dimensions), flush=True)
def keep_big():
    """Weight 1 on small loose parts, little on the cabin shell and other large ones: the collapse eats bolts first, silhouettes last."""
    me = lo.data; par = list(range(len(me.vertices)))
    def f(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for e in me.edges: a, b = f(e.vertices[0]), f(e.vertices[1]); par[a] = b
    r = np.array([f(i) for i in range(len(par))]); co = np.empty(len(par) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); g = lo.vertex_groups.new(name='small'); u, inv = np.unique(r, return_inverse=True); mn = np.full((len(u), 3), 1e9); mx = -mn; np.minimum.at(mn, inv, co); np.maximum.at(mx, inv, co); size = np.linalg.norm(mx - mn, axis=1)
    for q, w in ((size > 1.4, 0.12), ((size <= 1.4) & (size > 0.6), 0.55), (size <= 0.6, 1.0)): g.add([int(i) for i in np.nonzero(q[inv])[0]], w, 'REPLACE')
    print('parts', len(u), 'large', int((size > 1.4).sum()), flush=True)
bpy.ops.object.duplicate(); lo = bpy.context.view_layer.objects.active; lo.name = 'lo'
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0015); bpy.ops.mesh.dissolve_degenerate(threshold=0.0005); bpy.ops.object.mode_set(mode='OBJECT')
n = sum(len(p.vertices) - 2 for p in lo.data.polygons); keep_big()
d = lo.modifiers.new('d', 'DECIMATE'); d.ratio = TARGET / n; d.use_collapse_triangulate = True; d.vertex_group = 'small'; d.vertex_group_factor = 2.5; bpy.ops.object.modifier_apply(modifier='d')
while lo.data.uv_layers: lo.data.uv_layers.remove(lo.data.uv_layers[0])
lo.data.uv_layers.new(name='UVMap'); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38)); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(78), island_margin=0.0005, area_weight=0.0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin_method='ADD', margin=0.0006); bpy.ops.object.mode_set(mode='OBJECT'); print('low', len(lo.data.polygons), flush=True)
# ---- high: textures as emission
img = lambda *w: next((i for i in bpy.data.images if any(q in i.name.lower() for q in w)), None); COL, BUMP, SPEC = img('color'), img('bump'), img('spec'); print('maps', COL, BUMP, SPEC, flush=True)
def emit(im, invert=False):
    m = bpy.data.materials.new('emit'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); e = t.nodes.new('ShaderNodeEmission'); q = t.nodes.new('ShaderNodeTexImage'); q.image = im; t.links.new(q.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0]); hi.data.materials.clear(); hi.data.materials.append(m)
sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
try: pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(q, 'use', q.type != 'CPU') for q in pr.devices]; sc.cycles.device = 'GPU'
except Exception as e: print('cpu', e)
sc.cycles.use_denoising = False; lm = bpy.data.materials.new('lo'); lm.use_nodes = True; lo.data.materials.clear(); lo.data.materials.append(lm); T = lm.node_tree; tn = T.nodes.new('ShaderNodeTexImage'); T.nodes.active = tn
def bake(name, kind, samples, colour):
    im = bpy.data.images.new(name, N, N, alpha=False, float_buffer=False); im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'; tn.image = im; sc.cycles.samples = samples; bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.03, max_ray_distance=0.09, margin=6, use_clear=True); print('baked', name, flush=True); return im
emit(COL); c = bake('sev_c', 'EMIT', 4, True); nor = None
if SPEC: SPEC.colorspace_settings.name = 'Non-Color'; emit(SPEC); s = bake('sev_s', 'EMIT', 2, False)
# relief of the original: geometry + bump map
m = bpy.data.materials.new('hn'); m.use_nodes = True; t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
if BUMP: BUMP.colorspace_settings.name = 'Non-Color'; q = t.nodes.new('ShaderNodeTexImage'); q.image = BUMP; k = t.nodes.new('ShaderNodeBump'); k.inputs['Distance'].default_value = 0.012; k.inputs['Strength'].default_value = 0.6; t.links.new(q.outputs[0], k.inputs['Height']); t.links.new(k.outputs[0], b.inputs['Normal'])
hi.data.materials.clear(); hi.data.materials.append(m); nor = bake('sev_n', 'NORMAL', 4, False); w = sc.world = bpy.data.worlds.new('w'); w.light_settings.distance = 1.6; ao = bake('sev_ao', 'AO', 48, False)
g = lambda im: np.array(im.pixels[:], np.float32).reshape(N, N, 4)
A = g(ao)[..., 0]; C = g(c); S = g(s)[..., :3].mean(-1) if SPEC else np.full((N, N), 0.3, np.float32); C[..., :3] *= (0.62 + 0.38 * np.clip(A * 1.15, 0, 1))[..., None]; c.pixels.foreach_set(C.ravel()); c.update()
arm = bpy.data.images.new('sev_arm', N, N, alpha=False); arm.colorspace_settings.name = 'Non-Color'; M = np.ones((N, N, 4), np.float32); M[..., 0] = np.clip(A * 1.1, 0, 1); M[..., 1] = np.clip(0.80 - 0.60 * S, 0.12, 0.9); M[..., 2] = 0; arm.pixels.foreach_set(M.ravel()); arm.update()
for im in (c, nor, arm): im.filepath_raw = f'{OUT}/{im.name}.png'; im.file_format = 'PNG'; im.save()
T.nodes.clear(); o = T.nodes.new('ShaderNodeOutputMaterial'); b = T.nodes.new('ShaderNodeBsdfPrincipled'); T.links.new(b.outputs[0], o.inputs[0])
def tex(im): q = T.nodes.new('ShaderNodeTexImage'); q.image = im; return q
T.links.new(tex(c).outputs[0], b.inputs['Base Color']); nm = T.nodes.new('ShaderNodeNormalMap'); T.links.new(tex(nor).outputs[0], nm.inputs['Color']); T.links.new(nm.outputs[0], b.inputs['Normal']); q = tex(arm); sp = T.nodes.new('ShaderNodeSeparateColor'); T.links.new(q.outputs[0], sp.inputs[0]); T.links.new(sp.outputs[1], b.inputs['Roughness']); T.links.new(sp.outputs[2], b.inputs['Metallic'])
bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); bpy.context.view_layer.objects.active = lo; bpy.ops.export_scene.gltf(filepath=f'{OUT}/sev_baked.glb', use_selection=True, export_format='GLB', export_image_format='AUTO'); print('finished', os.path.getsize(f'{OUT}/sev_baked.glb'), flush=True)
