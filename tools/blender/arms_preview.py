# Look-dev: first-person hand GLBs placed on gun GLBs (the grip points used by the game should match these).
# Blender -b --factory-startup --python tools/blender/arms_preview.py -- OUTDIR
import bpy, sys, os, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
outdir = argv[0]
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
os.makedirs(outdir, exist_ok=True)
c3, s3 = math.cos(0.3), math.sin(0.3)

# scene: gun GLB + [(hand pose, three-space grip point)]
SCENES = {
    'm4': ('weapons/rifle.glb', [('r_rifle', (0, 0.014 - 0.034 * c3, 0.039 + 0.034 * s3)), ('l_handguard', (0, 0.05, -0.33))]),
    'm7': ('weapons/battle_m7.glb', [('r_rifle', (0, 0.010 - 0.034 * c3, 0.042 + 0.034 * s3)), ('l_handguard', (0, 0.053, -0.42))]),
    'm4_fg': ('weapons/rifle.glb', [('r_rifle', (0, 0.014 - 0.034 * c3, 0.039 + 0.034 * s3)), ('l_foregrip', (0, 0.0, -0.3))]),
    'pistol': ('weapons/pistol.glb', [('r_pistol', (0, -0.028, 0.03)), ('l_pistol_support', (0, -0.036, 0.022))]),
    'shotgun': ('weapons/shotgun.glb', [('l_pump', (0, 0.035, -0.33))]),
    'karambit': ('melee/karambit.glb', [('r_karambit', (0, -0.004, 0.055 - 0.026 * 0.95))]),
    'knife': (None, [('r_knife', (0, 0, 0))]),
    'l_free': (None, [('l_free', (0, 0, 0))]),
    'l_mag': (None, [('l_mag', (0, 0, 0))]),
}


def t2b(x, y, z):
    return Vector((x, -z, y))


def imp(path, off):
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'public', 'models', path))
    for o in set(bpy.context.scene.objects) - before:
        if o.parent is None:
            o.location += t2b(*off)


for name, (gun, hands) in SCENES.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y = 1200, 700
    sc.view_settings.view_transform = 'AgX'
    if gun:
        imp(gun, (0, 0, 0))
    for pose, p in hands:
        imp(f'arms/{pose}.glb', p)
    w = bpy.data.worlds.new('w'); sc.world = w
    bg = w.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (0.25, 0.27, 0.3, 1); bg.inputs[1].default_value = 0.7
    for rot, en, col in (((0.9, 0.2, 0.6), 4.0, (1, 0.95, 0.88)), ((1.2, -0.3, 3.6), 2.2, (0.75, 0.85, 1.0))):
        L = bpy.data.lights.new('sun', 'SUN'); L.energy = en; L.color = col
        lo_ = bpy.data.objects.new('sun', L); lo_.rotation_euler = rot; sc.collection.objects.link(lo_)
    cam = bpy.data.cameras.new('cam'); cam.lens = 50
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    # frame on the hands (and the gun between them)
    pts = [t2b(*p) for _, p in hands]
    ctr = sum(pts, Vector()) / len(pts)
    size = max(0.35, max((a - b).length for a in pts for b in pts) + 0.3)
    views = ((-0.3, 0.2, 'side'), (-1.99, 0.4, 'fp'), (2.6, 0.3, 'left'))
    for az, el, tag in views:
        d = size * 1.7
        co.location = ctr + Vector((d * math.cos(el) * math.cos(az), d * math.cos(el) * math.sin(az), d * math.sin(el)))
        co.rotation_euler = (ctr - co.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(outdir, f'{name}_{tag}.png')
        bpy.ops.render.render(write_still=True)
    print('rendered', name, flush=True)
