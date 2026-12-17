# Render quick look-dev previews of exported weapon GLBs.
# Blender -b --factory-startup --python tools/blender/preview.py -- OUTDIR kind [kind ...]
import bpy, sys, os, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
outdir, kinds = argv[0], argv[1:]
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
os.makedirs(outdir, exist_ok=True)

for kind in kinds:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y = 1400, 700
    sc.view_settings.view_transform = 'AgX'
    bpy.ops.import_scene.gltf(filepath=next(os.path.join(ROOT, 'public', 'models', d, f'{kind}.glb') for d in ('melee', 'mods', 'arms', 'weapons') if os.path.exists(os.path.join(ROOT, 'public', 'models', d, f'{kind}.glb'))))
    obs = [o for o in sc.objects if o.type == 'MESH']
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    for o in obs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    ctr = (lo + hi) / 2; size = (hi - lo).length
    w = bpy.data.worlds.new('w'); sc.world = w
    w.use_nodes = True if hasattr(w, 'use_nodes') else None
    bg = w.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (0.25, 0.27, 0.3, 1); bg.inputs[1].default_value = 0.6
    for rot, en, col in (((0.9, 0.2, 0.6), 4.0, (1, 0.95, 0.88)), ((1.2, -0.3, 3.6), 2.0, (0.75, 0.85, 1.0))):
        L = bpy.data.lights.new('sun', 'SUN'); L.energy = en; L.color = col
        lo_ = bpy.data.objects.new('sun', L); lo_.rotation_euler = rot; sc.collection.objects.link(lo_)
    cam = bpy.data.cameras.new('cam'); cam.lens = 50
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    for i, (az, el, zoom, tgt) in enumerate(((-0.35, 0.25, 1.0, 0.0), (0.9, 0.35, 0.55, 0.25), (-2.6, 0.3, 0.6, -0.3))):
        t = ctr + Vector((0, tgt * size * 0.6, 0))
        d = size * 1.9 * zoom
        co.location = t + Vector((d * math.cos(el) * math.cos(az), d * math.cos(el) * math.sin(az), d * math.sin(el)))
        dirv = t - co.location
        co.rotation_euler = dirv.to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(outdir, f'{kind}_{i}.png')
        bpy.ops.render.render(write_still=True)
    print('rendered', kind)
