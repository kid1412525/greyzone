"""灰沢ダム: turns downloaded glTF models (Poly Haven, CC0) into light game props.
    blender -b --factory-startup --python tools/blender/dam_props.py -- MODELS_DIR OUT_DIR [name,name…]
Finished models are skipped and one run converts at most MAX (4th argument, default 6), so long jobs can be split:
    … -- MODELS_DIR OUT_DIR all 6   (repeat until it prints "nothing left")
Every model is joined, decimated to its budget and written as raw arrays (OUT_DIR/<name>.json: positions in metres, y up, base at y 0,
centred on x / z; normals; uv; indices; one group per material with the paths of its textures).
Rocks and logs are written without textures: the map projects its ground layers onto them.
tools/blender/dam_props_pack.py then packs all textures into one atlas and all geometry into one binary."""
import bpy, sys, os, json, math
import numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = argv[0], argv[1]; only = argv[2].split(',') if len(argv) > 2 and argv[2] != 'all' else None; MAX = int(argv[3]) if len(argv) > 3 else 6; done = 0; have = {f[:-5] for f in os.listdir(OUT) if f.endswith('.json')} if os.path.isdir(OUT) else set(); os.makedirs(OUT, exist_ok=True)
# name: (triangles, atlas cell in px)
PROPS = {
    'metal_office_desk': (700, 512), 'metal_stool_02': (420, 256), 'plastic_monobloc_chair_01': (520, 256), 'wooden_bookshelf_worn': (460, 512), 'worn_metal_rack': (420, 256), 'Television_01': (620, 512), 'television_02': (560, 512),
    'vintage_radio_transceiver': (620, 512), 'vintage_microwave': (420, 256), 'exterior_aircon_unit': (520, 512), 'power_box_01': (520, 512), 'utility_box_01': (420, 512), 'utility_box_02': (420, 512), 'hanging_industrial_lamp': (420, 256),
    'industrial_wall_lamp': (420, 256), 'cardboard_box_01': (160, 512), 'plastic_crate_02': (420, 256), 'Barrel_01': (420, 512), 'barrel_03': (420, 512), 'metal_jerrycan': (420, 256), 'metal_tool_chest': (520, 512), 'metal_trash_can': (420, 256),
    'industrial_storage_cart': (560, 256), 'hand_truck': (520, 256), 'wooden_ladder': (260, 256), 'lifebuoy': (360, 256), 'old_tyre': (420, 256), 'covered_car': (1500, 1024), 'concrete_road_barrier_02': (260, 512), 'drill_press_01': (820, 512),
    'bench_vice_01': (420, 256), 'old_military_compressor': (900, 512), 'portable_generator': (800, 512), 'old_bed_frame': (620, 256), 'wooden_bucket_01': (360, 256), 'small_wooden_table_01': (220, 256), 'wooden_stool_01': (300, 256), 'desk_lamp_arm_01': (420, 256),
    'wooden_crate_02': (300, 512),
}
ROCKS = {'rock_moss_set_01': 460, 'rock_moss_set_02': 460, 'boulder_01': 900, 'tree_stump_01': 520, 'tree_stump_02': 520, 'dead_tree_trunk': 620, 'dead_tree_trunk_02': 620}


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True); d = os.path.join(SRC, name); f = [x for x in os.listdir(d) if x.endswith('.gltf')][0]
    bpy.ops.import_scene.gltf(filepath=os.path.join(d, f)); obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in obs:
        if o.data.users > 1: o.data = o.data.copy()
        o.data.transform(o.matrix_world)
    for o in obs: o.parent = None; o.matrix_world.identity()
    return obs


def join(obs):
    for o in bpy.context.selected_objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    return bpy.context.view_layer.objects.active


def decimate(o, tris):
    me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles)
    if n > tris:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True
        dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me2
    return n


def image_of(mat, socket):
    b = next((x for x in mat.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'), None) if mat and mat.use_nodes else None
    if not b: return None
    seen, stack = set(), [l.from_node for l in b.inputs[socket].links] if socket in b.inputs else []
    while stack:
        x = stack.pop()
        if x in seen: continue
        seen.add(x)
        if x.type == 'TEX_IMAGE' and x.image: return bpy.path.abspath(x.image.filepath)
        for i in x.inputs: stack += [l.from_node for l in i.links]
    return None


def arrays(o, group_by_mat, base=True):
    me = o.data; me.calc_loop_triangles(); nt = len(me.loop_triangles)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tv = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', tv); tm = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', tm)
    ln = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', ln); ln = ln.reshape(-1, 3); uvl = me.uv_layers.active; uv = np.zeros((len(me.loops), 2), np.float32)
    if uvl: u = np.empty(len(me.loops) * 2, np.float32); uvl.data.foreach_get('uv', u); uv = u.reshape(-1, 2)
    P, N, T = co[tv][:, [0, 2, 1]] * [1, 1, -1], ln[tl][:, [0, 2, 1]] * [1, 1, -1], uv[tl]
    lo, hi = P.min(0), P.max(0)
    if base: P = P - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]
    groups = []
    for g in (sorted(set(tm.tolist())) if group_by_mat else [None]):
        sel = np.repeat(tm == g, 3) if g is not None else np.ones(nt * 3, bool); key = np.concatenate([np.round(P[sel], 4), np.round(N[sel], 2), np.round(T[sel], 4)], 1); uq, inv = np.unique(key, axis=0, return_inverse=True)
        m = me.materials[g] if g is not None and g < len(me.materials) else None
        groups.append({'p': [round(float(v), 4) for v in uq[:, :3].ravel()], 'n': [round(float(v), 2) for v in uq[:, 3:6].ravel()], 'u': [round(float(v), 4) for v in uq[:, 6:8].ravel()], 'i': inv.ravel().tolist(),
                       'color': image_of(m, 'Base Color') if m else None, 'normal': image_of(m, 'Normal') if m else None, 'arm': image_of(m, 'Roughness') if m else None})
    return groups, (hi - lo).round(3).tolist()


for name, (tris, cell) in PROPS.items():
    if (only and name not in only) or not os.path.isdir(os.path.join(SRC, name)) or (name in have and not only) or done >= MAX: continue
    done += 1
    try:
        o = join(load(name)); n = decimate(o, tris); G, size = arrays(o, True); json.dump({'name': name, 'cell': cell, 'size': size, 'groups': G}, open(os.path.join(OUT, name + '.json'), 'w')); print('PROP', name, n, '->', sum(len(g['i']) // 3 for g in G), 'size', size, 'mats', len(G), flush=True)
    except Exception as e: print('FAIL', name, e, flush=True)
for name, tris in ROCKS.items():
    if (only and name not in only) or not os.path.isdir(os.path.join(SRC, name)) or (any(h.rsplit('_', 1)[0] == name for h in have) and not only) or done >= MAX: continue
    done += 1
    try:
        obs = load(name)
        for k, o in enumerate(obs):
            for x in obs: x.hide_viewport = x is not o
            n = decimate(o, tris); G, size = arrays(o, False); json.dump({'name': f'{name}_{k}', 'cell': 0, 'size': size, 'groups': G}, open(os.path.join(OUT, f'{name}_{k}.json'), 'w')); print('ROCK', f'{name}_{k}', n, '->', len(G[0]['i']) // 3, 'size', size, flush=True)
    except Exception as e: print('FAIL', name, e, flush=True)
print('converted', done, 'models' if done else '- nothing left', flush=True)
