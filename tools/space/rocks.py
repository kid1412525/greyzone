"""Moon rocks (Poly Haven "Moon Rock 02-06", CC0) -> two LODs each in one GLB (no textures) + normal / AO sheets.
    Blender -b --factory-startup --python tools/space/rocks.py -- SOURCES_DIR
Every rock is scaled to a unit footprint (largest horizontal half extent = 1), sits on y = 0 and is sunk a little.
"""
import bpy, sys, os, math
import numpy as np
SRC = sys.argv[sys.argv.index('--') + 1]
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
os.makedirs(ROOT + '/public/models/space', exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
keep = []
for i, n in enumerate(('moon_rock_02', 'moon_rock_03', 'moon_rock_04', 'moon_rock_06', 'moon_rock_01')):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/rocks/{n}/{n}.gltf')
    obs = [o for o in set(bpy.data.objects) - before if o.type == 'MESH']; bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # textures -> normal X | Y | AO sheet
    d = f'{SRC}/rocks/{n}/textures/'; g = {}
    for k in ('nor_gl', 'arm'):
        im = bpy.data.images.load(f'{d}{n}_{k}_1k.jpg'); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4); g[k] = a[:h // 2 * 2, :w // 2 * 2].reshape(h // 2, 2, w // 2, 2, 4).mean((1, 3))
    sheet = np.concatenate([g['nor_gl'][..., 0], g['nor_gl'][..., 1], g['arm'][..., 0]], 1); px = np.ones((*sheet.shape, 4), np.float32); px[..., :3] = sheet[..., None]
    im = bpy.data.images.new(f's{i}', sheet.shape[1], sheet.shape[0]); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(px.ravel()); im.filepath_raw = f'{SRC}/rocks/sheet{i}.png'; im.file_format = 'PNG'; im.save()
    me = o.data; co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    c = (co.min(0) + co.max(0)) / 2; s = 1 / max(co[:, 0].max() - co[:, 0].min(), co[:, 1].max() - co[:, 1].min()) * 2; co = (co - [c[0], c[1], co[:, 2].min()]) * s; me.vertices.foreach_set('co', co.ravel()); me.update()
    tris = sum(len(p.vertices) - 2 for p in me.polygons); me.materials.clear()
    for lod, target in (('a', 1500), ('b', 220)):
        q = o.copy(); q.data = me.copy(); bpy.context.scene.collection.objects.link(q); q.name = q.data.name = f'rock{i}_{lod}'; bpy.ops.object.select_all(action='DESELECT'); q.select_set(True); bpy.context.view_layer.objects.active = q
        m = q.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / tris); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
        for p in q.data.polygons: p.use_smooth = True
        keep.append(q); print(n, lod, len(q.data.polygons), 'height %.2f' % co[:, 2].max(), flush=True)
    bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT')
for q in keep: q.select_set(True)
bpy.ops.export_scene.gltf(filepath=ROOT + '/public/models/space/rocks.glb', use_selection=True, export_format='GLB', export_materials='NONE', export_yup=True, export_apply=True)
print('size KB', os.path.getsize(ROOT + '/public/models/space/rocks.glb') / 1024)
