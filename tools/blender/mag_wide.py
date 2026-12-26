"""M7 用 45連マガジン (md_mag68_45) -> public/models/mods/mag68_45.glb, mag68_45_lo.glb: the magazine of the gun itself, wider and longer below the well
(four rounds side by side, like the casket magazines). So it sits in the well exactly like the standard one.
    blender -b --factory-startup --python tools/blender/mag_wide.py -- [preview.png]"""
import bpy, sys, os, math
from mathutils import Vector
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models'); ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
WIDE, LONG, DEEP = 1.62, 0.040, 1.05


def smooth(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)


def build(src, out, px, preview=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'weapons', src)); obs = {}
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.name.split('.')[0] in ('mag', 'mag_follower', 'mag_rounds'): obs[o.name.split('.')[0]] = o
    for o in obs.values():
        o.data = o.data.copy(); M = o.matrix_world.copy(); o.parent = None; o.matrix_world.identity(); o.data.transform(M)
    for o in list(bpy.data.objects):
        if o not in obs.values(): bpy.data.objects.remove(o, do_unlink=True)
    P = [(v.co.x, v.co.z, -v.co.y) for o in obs.values() for v in o.data.vertices]; top = max(p[1] for p in P); q = [p for p in P if top - 0.034 <= p[1] <= top - 0.02]; zc = (min(p[2] for p in q) + max(p[2] for p in q)) / 2; bot = min(p[1] for p in P)      # the same measure as drumMag() in src/weapons.js
    me = obs['mag'].data; zz = [p[2] for p in P]; zm = (min(zz) + max(zz)) / 2
    for v in me.vertices:
        x, y, z = v.co.x, v.co.z, -v.co.y; lip = -0.0167 - 0.159 * (z + 0.12) - 0.004                    # lower edge of the magazine well
        k = smooth((lip - y) / 0.020); t = max(0.0, lip - y) / (lip - bot); x *= 1 + (WIDE - 1) * k; z = zm + (z - zm) * (1 + (DEEP - 1) * k); y -= LONG * t
        v.co = (x, -z, y)
    for o in obs.values(): o.data.transform(__import__('mathutils').Matrix.Translation((0, zc, -top)))
    if me.has_custom_normals:
        bpy.context.view_layer.objects.active = obs['mag']; obs['mag'].select_set(True); bpy.ops.mesh.customdata_custom_splitnormals_clear()
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(38))
    bm.to_mesh(me); bm.free()
    # one small sheet of its own instead of the sheet of the whole gun
    L = list(obs.values())
    for o in bpy.data.objects: o.select_set(o in L)
    bpy.context.view_layer.objects.active = L[0]
    for o in L: o.data.uv_layers[0].name = 'src'; u = o.data.uv_layers.new(name='new'); o.data.uv_layers.active = u
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0.004); bpy.ops.object.mode_set(mode='OBJECT')
    mat = L[0].data.materials[0]; nt = mat.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); outn = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'src'
    tex = [n for n in nt.nodes if n.type == 'TEX_IMAGE']; [nt.links.new(uv.outputs[0], n.inputs[0]) for n in tex]; [setattr(n, 'uv_map', 'src') for n in nt.nodes if n.type == 'NORMAL_MAP']
    def up(sock):
        while sock.links:
            n = sock.links[0].from_node
            if n.type == 'TEX_IMAGE': return n
            sock = next((i for i in n.inputs if i.links), None)
            if sock is None: return None
    col, orm = up(bs.inputs['Base Color']), up(bs.inputs['Roughness']); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.render.bake.margin = 6; sc.cycles.device = 'CPU'
    em = nt.nodes.new('ShaderNodeEmission'); tgt = nt.nodes.new('ShaderNodeTexImage'); maps = {}
    for k, srcn in (('col', col), ('orm', orm), ('nor', None)):
        im = bpy.data.images.new('mag68_' + k, px, px); im.colorspace_settings.name = 'sRGB' if k == 'col' else 'Non-Color'; tgt.image = im; nt.nodes.active = tgt; maps[k] = im
        if srcn: nt.links.new(srcn.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], outn.inputs['Surface']); bpy.ops.object.bake(type='EMIT')
        else: nt.links.new(bs.outputs[0], outn.inputs['Surface']); bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
    m2 = bpy.data.materials.new('mag68'); m2.use_nodes = True; n2 = m2.node_tree; b2 = next(n for n in n2.nodes if n.type == 'BSDF_PRINCIPLED'); T = {}
    for k in maps: T[k] = n2.nodes.new('ShaderNodeTexImage'); T[k].image = maps[k]; maps[k].pack()
    n2.links.new(T['col'].outputs[0], b2.inputs['Base Color']); se = n2.nodes.new('ShaderNodeSeparateColor'); n2.links.new(T['orm'].outputs[0], se.inputs[0]); n2.links.new(se.outputs['Green'], b2.inputs['Roughness']); n2.links.new(se.outputs['Blue'], b2.inputs['Metallic'])
    nm = n2.nodes.new('ShaderNodeNormalMap'); n2.links.new(T['nor'].outputs[0], nm.inputs['Color']); n2.links.new(nm.outputs[0], b2.inputs['Normal'])
    for o in L: o.data.uv_layers.remove(o.data.uv_layers['src']); o.data.materials.clear(); o.data.materials.append(m2)
    obs['mag'].name = obs['mag'].data.name = 'body'
    bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'mods', out), export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=88, export_yup=True, export_apply=True, export_tangents=False)
    c = [v.co for o in L for v in o.data.vertices]; print(out, 'size mm', [round((max(p[i] for p in c) - min(p[i] for p in c)) * 1000, 1) for i in range(3)], sum(len(o.data.polygons) for o in L), 'faces', os.path.getsize(os.path.join(ROOT, 'mods', out)) // 1024, 'KB')
    if preview:
        sc.render.engine = 'BLENDER_EEVEE'; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.52, 0.55, 1); s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3; s.rotation_euler = (0.8, 0.2, 0.7); sc.collection.objects.link(s)
        cd = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cd); sc.camera = cd; cd.data.lens = 70; cd.data.clip_start = 0.01; sc.render.resolution_x, sc.render.resolution_y = 520, 640
        for i, d in enumerate((Vector((1, -0.02, 0.05)), Vector((0.75, -0.65, 0.2)), Vector((0.02, -1, 0.05)))):
            mid = Vector((0, 0, -0.095)); cd.location = mid + d.normalized() * 0.5; cd.rotation_euler = (mid - cd.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{preview}_{i}.png'; bpy.ops.render.render(write_still=True)


build('battle_m7.glb', 'mag68_45.glb', 768, ARGS[0] if ARGS else None); build('battle_m7_lo.glb', 'mag68_45_lo.glb', 256)
