"""Prop pack of the 宇宙基地 map: Poly Haven (CC0) and NASA 3D Resources (public domain) models -> one atlas + one binary.

    blender -b --factory-startup -P tools/space/models.py -- PH_DIR NASA_DIR OUT_DIR
Every model is joined, reduced to the triangle budget of modellist.py, put on the floor at the origin and written as
quantised arrays (models.bin + models.json). Colour / normal / AO-roughness-metal tiles are composed into two atlases
(PNG; modelpack.py turns them into WebP). 'flat' models get their material colours and ray-cast AO in the vertices.
"""
import bpy, bmesh, sys, os, re, json, glob, math, struct, zlib
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from modellist import P, SIZES, SWATCH
PH, NASA, OUT = sys.argv[sys.argv.index('--') + 1:][:3]
ONLY = set(sys.argv[sys.argv.index('--') + 4:])
os.makedirs(OUT, exist_ok=True)
base = lambda n: re.sub(r'\.\d+$', '', n)


def png(path, a):
    a = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
    if a.ndim == 2: a = a[..., None]
    h, w, c = a.shape; raw = np.concatenate([np.zeros((h, 1), np.uint8), a.reshape(h, w * c)], 1).tobytes()
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, {1: 0, 3: 2, 4: 6}[c], 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 4)) + ch(b'IEND', b''))


def pixels(img, px):
    """Image -> float array px*px*4, top row first (raw values, no colour conversion)."""
    im = img.copy() if img.packed_file or img.source != 'FILE' else bpy.data.images.load(bpy.path.abspath(img.filepath), check_existing=False)
    if tuple(im.size) != (px, px): im.scale(px, px)
    a = np.empty(px * px * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(px, px, 4)[::-1]


def tex_nodes(mat):
    """(base image or None, base colour, normal image, arm image, roughness, metal) of an imported material."""
    out = dict(col=(0.8, 0.8, 0.8), base=None, nor=None, arm=None, rough=0.6, metal=0.0, glass=False)
    if not mat or not mat.node_tree: return out
    b = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b: return out
    def img(sock):
        seen, st = set(), [l.from_node for l in sock.links]
        while st:
            n = st.pop()
            if n in seen: continue
            seen.add(n)
            if n.type == 'TEX_IMAGE' and n.image: return n.image
            st += [l.from_node for i in n.inputs for l in i.links]
        return None
    c = b.inputs['Base Color']; out['col'] = tuple(c.default_value)[:3]; out['base'] = img(c); out['nor'] = img(b.inputs['Normal']); out['arm'] = img(b.inputs['Roughness']); out['rough'] = b.inputs['Roughness'].default_value; out['metal'] = b.inputs['Metallic'].default_value
    for n in mat.node_tree.nodes:   # factor * texture
        if n.type == 'MIX' and n.blend_type == 'MULTIPLY' and out['base']: out['col'] = tuple(n.inputs[7].default_value)[:3]
    out['glass'] = 'glass' in mat.name.lower() or out['col'] != out['col']; return out


def joined(objs):
    """One mesh in world space (bmesh), polygons tagged with a global material index."""
    dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); mats = []
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0: me.flip_normals()
        uv = me.uv_layers.active or me.uv_layers.new(name='UVMap')
        for l in list(me.uv_layers):
            if l.name != uv.name: me.uv_layers.remove(l)
        me.uv_layers[0].name = 'UVMap'; idx = []
        for m in (list(me.materials) or [None]):
            if m not in mats: mats.append(m)
            idx.append(mats.index(m))
        mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); mi = np.array(idx)[np.clip(mi, 0, len(idx) - 1)]; me.polygons.foreach_set('material_index', mi.astype(np.int32))
        for a in [a for a in me.attributes if a.name not in ('position', '.edge_verts', '.corner_vert', '.corner_edge', 'UVMap', 'material_index', 'sharp_face')]:
            try: me.attributes.remove(a)
            except Exception: pass
        bm.from_mesh(me); bpy.data.meshes.remove(me)
    return bm, mats


def arms_down(bm):
    """Robonaut comes with its arms stretched out sideways: bend the elbows, lower the arms (rigid parts, x sideways, y forward, z up)."""
    r = lambda a, b, t: (a * math.cos(t) - b * math.sin(t), a * math.sin(t) + b * math.cos(t))
    lo, hi = [Vector([f(v.co[i] for v in bm.verts) for i in range(3)]) for f in (min, max)]; o = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    for v in bm.verts:
        x, y, z = v.co - o; s = 1 if x > 0 else -1; x = abs(x)
        if x < 0.36 or z < 1.8: continue
        if x > 0.74: dx, dy = r(x - 0.74, y - 0.15, math.radians(62 if s > 0 else 38)); x, y = 0.74 + dx, 0.15 + dy
        dx, dz = r(x - 0.36, z - 2.10, math.radians(-76 if s > 0 else -70)); v.co = o + Vector((s * (0.38 + dx), y, 2.10 + dz))
    bm.normal_update()


def reduce(bm, target, size):
    bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=size * 2e-5)
    n = len(bm.faces); me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob)
    if n > target * 1.05:
        d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = target / n; d.use_collapse_triangulate = True
        me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); ob.data = me2; bpy.data.meshes.remove(me); me = me2
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=size * 1e-6); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(40)); return ob, me, n


def ao(me, n=24, dist=None):
    bm = bmesh.new(); bm.from_mesh(me); tree = BVHTree.FromBMesh(bm); bm.free(); V = len(me.vertices); co = np.empty(V * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); no = np.empty(V * 3, np.float32); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3)
    size = float(np.linalg.norm(co.max(0) - co.min(0))); D = dist or size * 0.16; g = np.random.default_rng(3); z = 1 - (np.arange(n) + 0.5) / n; ph = np.arange(n) * 2.399963; r = np.sqrt(1 - z * z); dirs = np.stack([np.cos(ph) * r, np.sin(ph) * r, z], 1); out = np.ones(V, np.float32)
    for i in range(V):
        k = Vector(no[i]); 
        if k.length < 0.1: continue
        q = k.to_track_quat('Z', 'Y'); o = Vector(co[i]) + k * size * 0.0012; hit = 0.0
        for d in dirs:
            h = tree.ray_cast(o, q @ Vector(d), D)
            if h[0] is not None: hit += 1 - 0.6 * h[3] / D
        out[i] = 1 - hit / n
    del g; return out


# ------------------------------------------------------------------ geometry
tiles, meta, blob, arrays = {k: {} for k in SIZES}, {}, bytearray(), {}
bysrc = {}
for n, e in P.items():
    if ONLY and n not in ONLY: continue
    bysrc.setdefault(e[0], []).append(n)
for src, names in bysrc.items():
    kind0, asset = src.split(':'); f = f'{PH}/{asset}/{asset}.gltf' if kind0 == 'ph' else f'{OUT}/{asset}.glb' if kind0 == 'own' else f'{NASA}/{asset}.glb'
    if not os.path.exists(f): print('MISSING', f, flush=True); continue
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f); bpy.context.view_layer.update()
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not base(o.name).lower().startswith('icosphere')]
    for n in names:
        _, flt, target, px, kind, opt = P[n]
        objs = [o for o in meshes if not flt or any((base(o.name) == q[1:]) if q[0] == '=' else (q in base(o.name)) for q in flt)]
        if not objs: print('EMPTY', n, [base(o.name) for o in meshes][:12], flush=True); continue
        bm, mats = joined(objs)
        if opt.get('pose') == 'arms': arms_down(bm)
        co = np.array([v.co for v in bm.verts]); size = float(np.linalg.norm(co.max(0) - co.min(0)))
        ob, me, n0 = reduce(bm, target, size); me.calc_loop_triangles(); T = len(me.loop_triangles); L = np.empty(T * 3, np.int32); me.loop_triangles.foreach_get('loops', L); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi)
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); nr = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); tm = np.empty(T, np.int32); me.loop_triangles.foreach_get('material_index', tm)
        pos, nor, tuv = co[vi[L]], nr[L], uv[L].copy(); col = np.ones((T * 3, 3), np.float32); tile = np.zeros(T * 3, np.int32); keys = []
        A = ao(me) if kind == 'flat' else None
        for i, m in enumerate(mats):
            sel = np.repeat(tm == i, 3)
            if not sel.any(): continue
            q = tex_nodes(m); K = 'solid' if kind == 'flat' else kind; sw = min(range(len(SWATCH)), key=lambda s: abs(SWATCH[s][0] - q['rough']) + abs(SWATCH[s][1] - q['metal']) * 1.5)
            if kind != 'flat' and q['base'] is not None and not q['glass']:
                key = base(q['base'].name)
                if key not in tiles[K]:
                    a = dict(px=px, base=pixels(q['base'], px)); a['nor'] = pixels(q['nor'], px) if q['nor'] else None; a['arm'] = pixels(q['arm'], px) if q['arm'] else None; ap = glob.glob(f'{PH}/{asset}/textures/*alpha*') if kind0 == 'ph' else []
                    ap = [p for p in ap if 'leaves' in p] if 'leaves' in key else [p for p in ap if 'leaves' not in p]
                    if ap and kind == 'plant': im = bpy.data.images.load(ap[0]); a['base'][..., 3] = pixels(im, px)[..., 0]
                    if opt.get('bump'):
                        g = lambda w: next((im for im in bpy.data.images if w in im.name.lower()), None); bu, sp = g('bump'), g('spec')
                        if bu: h = pixels(bu, px)[..., 0]; s = opt['bump'] * px; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s; l = np.sqrt(gx * gx + gy * gy + 1); a['nor'] = np.stack([-gx / l * 0.5 + 0.5, gy / l * 0.5 + 0.5, 0.5 / l + 0.5, np.ones_like(l)], -1)
                        r = 0.75 - 0.45 * pixels(sp, px)[..., :3].mean(-1) if sp else np.full((px, px), 0.6); a['arm'] = np.stack([np.ones_like(r), r, np.zeros_like(r), np.ones_like(r)], -1)
                    tiles[K][key] = a
                keys.append(key); tile[sel] = len(keys) - 1; t3 = tuv[sel].reshape(-1, 3, 2); t3 -= np.floor(t3.min(1, keepdims=True) + 1e-4); over = float((t3 > 1.002).any((1, 2)).mean()); tuv[sel] = np.clip(t3, 0, 1).reshape(-1, 2)
                if over > 0.02: print('  uv wraps', n, key, '%.0f%%' % (over * 100))
            else:
                c = np.array(q['col'], np.float32)
                if q['glass'] and kind != 'flat': c = np.array([0.02, 0.022, 0.025]); sw = 5
                keys.append('#%d' % sw); tile[sel] = len(keys) - 1; tuv[sel] = 0.5
                if q['base'] is not None and kind == 'flat':
                    w = 256; im = pixels(q['base'], w); u = tuv[sel]; uu = uv[L][sel]; X = np.clip((uu[:, 0] % 1) * w, 0, w - 1).astype(int); Y = np.clip((1 - uu[:, 1] % 1) * w, 0, w - 1).astype(int); s = im[Y, X, :3]; s = np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4); col[sel] = s * c; del u
                else: col[sel] = c
        if A is not None: a = A[vi[L]]; col *= (0.25 + 0.75 * a ** 1.4)[:, None]
        # Blender z-up -> y-up, origin on the floor in the middle
        pos = np.stack([pos[:, 0], pos[:, 2], -pos[:, 1]], 1); nor = np.stack([nor[:, 0], nor[:, 2], -nor[:, 1]], 1); lo, hi = pos.min(0), pos.max(0); pos -= np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2])
        arrays[n] = (pos, nor, tuv, col, tile, keys, kind); d = hi - lo; print('OK %-12s %6d -> %5d tris  %.2f x %.2f x %.2f  %s' % (n, n0, T, d[0], d[1], d[2], keys), flush=True)
        bpy.data.objects.remove(ob)

# ------------------------------------------------------------------ atlas layout
def pack(items, size):
    free, out = [(0, 0, size)], {}
    for k, px in sorted(items.items(), key=lambda t: (-t[1], t[0])):
        c = [i for i, (x, y, w) in enumerate(free) if w >= px]
        if not c: raise SystemExit(f'atlas full at {k}')
        x, y, w = free.pop(min(c, key=lambda i: free[i][2]))
        while w > px: w //= 2; free += [(x + w, y, w), (x, y + w, w), (x + w, y + w, w)]
        out[k] = (x, y, px)
    return out
place = {}
for K, size in SIZES.items():
    if not tiles[K]: continue
    items = {k: v['px'] for k, v in tiles[K].items()}
    if K == 'solid': items['_swatch'] = 128
    place[K] = lay = pack(items, size); C = np.zeros((size, size, 4), np.float32); C[..., 3] = 1; N = np.zeros((size, size, 4), np.float32); N[..., :3] = (0.5, 0.5, 1); M = np.zeros((size, size, 3), np.float32); M[..., 0] = 1; M[..., 1] = 0.7
    for k, (x, y, px) in lay.items():
        if k == '_swatch':
            C[y:y + px, x:x + px] = 1
            for i, (r, m) in enumerate(SWATCH): sx, sy = x + (i % 4) * 32, y + (i // 4) * 32; M[sy:sy + 32, sx:sx + 32] = (1, r, m)
            continue
        t = tiles[K][k]; C[y:y + px, x:x + px] = t['base']
        if K == 'solid': C[y:y + px, x:x + px, 3] = 1
        if t['nor'] is not None: N[y:y + px, x:x + px] = t['nor']
        if t['arm'] is not None: M[y:y + px, x:x + px] = t['arm'][..., :3]
    if K == 'plant':   # bleed the leaf colour into the cut-out area so mip levels keep green edges
        for _ in range(14):
            a = C[..., 3:] > 0.4; acc = np.zeros_like(C[..., :3]); cnt = np.zeros_like(C[..., :1])
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): acc += np.roll(C[..., :3] * a, (dy, dx), (0, 1)); cnt += np.roll(a.astype(np.float32), (dy, dx), (0, 1))
            f = (~a) & (cnt > 0); C[..., :3] = np.where(f, acc / np.maximum(cnt, 1), C[..., :3]); break
    png(f'{OUT}/{K}_c.png', C if K == 'plant' else C[..., :3]); png(f'{OUT}/{K}_n.png', N[..., :3]); png(f'{OUT}/{K}_o.png', M)
    print(K, 'atlas used %.0f%%' % (100 * sum(p * p for _, _, p in lay.values()) / size / size), flush=True)

# ------------------------------------------------------------------ binary: per model  pos u16x3 · nor i8x3 · uv u16x2 · col u8x4 · idx u16
for n, (pos, nor, tuv, col, tile, keys, kind) in arrays.items():
    K = 'plant' if kind == 'plant' else 'solid'; size = SIZES[K]; uv = np.empty_like(tuv)
    for i, k in enumerate(keys):
        s = tile == i
        if k[0] == '#': x, y, _ = place[K].get('_swatch', (0, 0, 128)); q = int(k[1:]); uv[s] = ((x + (q % 4) * 32 + 16) / size, (y + (q // 4) * 32 + 16) / size)
        else: x, y, px = place[K][k]; e = 1.0; uv[s, 0] = (x + e + tuv[s, 0] * (px - 2 * e)) / size; uv[s, 1] = (y + e + (1 - tuv[s, 1]) * (px - 2 * e)) / size
    lo, hi = pos.min(0), pos.max(0); sc = np.maximum(hi - lo, 1e-6); Q = np.concatenate([np.round((pos - lo) / sc * 65535), np.round(nor * 127), np.round(uv * 65535), np.round(np.sqrt(np.clip(col, 0, 2) * 0.5) * 255)], 1).astype(np.int32)
    U, inv = np.unique(Q, axis=0, return_inverse=True); inv = inv.reshape(-1); first = np.full(len(U), len(Q)); np.minimum.at(first, inv, np.arange(len(Q))); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); U = U[order]; idx = rank[inv]
    t = idx.reshape(-1, 3); idx = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])].reshape(-1); V = len(U)
    if V > 65535: raise SystemExit(n + ': too many vertices')
    off = len(blob); blob += U[:, 0:3].astype('<u2').tobytes(); blob += b'\0' * (-len(blob) % 4); o1 = len(blob); blob += np.concatenate([U[:, 3:6], np.zeros((V, 1), np.int32)], 1).astype(np.int8).tobytes(); o2 = len(blob); blob += U[:, 6:8].astype('<u2').tobytes(); o3 = len(blob); blob += np.concatenate([U[:, 8:11], np.full((V, 1), 255)], 1).astype(np.uint8).tobytes(); o4 = len(blob); blob += idx.astype('<u2').tobytes(); blob += b'\0' * (-len(blob) % 4)
    meta[n] = dict(k=1 if K == 'plant' else 0, v=V, i=len(idx), o=[off, o1, o2, o3, o4], lo=[round(float(x), 4) for x in lo], sz=[round(float(x), 4) for x in sc])
open(f'{OUT}/models.bin', 'wb').write(blob); json.dump(meta, open(f'{OUT}/models.json', 'w'), separators=(',', ':'))
print('DONE %d models, %.2f MB, %d triangles' % (len(meta), len(blob) / 1e6, sum(m['i'] for m in meta.values()) // 3), flush=True)
