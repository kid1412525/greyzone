"""Melee GLB generator (Blender 5.x, headless):
    Blender -b --factory-startup --python tools/blender/melee.py [-- karambit]
Writes public/models/melee/<kind>.glb. Unlike the guns nothing is baked: every part keeps its own named
material (blade / edge / tang / scale / pin / socket / glow) and src/weapons.js swaps in three.js materials by
name, so the melee skins (skins.js applyMeleeSkin, which keys off metalness/roughness) keep working.
Coordinates are three.js space: blade toward -Z, up +Y, the finger ring pivot at (0, -0.004, 0.055)
(inspect.js spins the karambit about it).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib
import gunlib
importlib.reload(gunlib)
import bpy, bmesh
from mathutils import Vector
from gunlib import Gun, qb, t2b, _xform_three, _bevel, _join, _uv_atlas, C3, _mark_sharp
from mathutils import Matrix

PI = math.pi
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'melee')

# preview colours only (the game replaces these by name)
LOOK = {'ring': ((0.03, 0.03, 0.033), 0.7, 0.45), 'blade': ((0.035, 0.036, 0.04), 0.75, 0.42), 'edge': ((0.7, 0.72, 0.74), 1.0, 0.12), 'tang': ((0.03, 0.03, 0.033), 0.7, 0.45),
        'scale': ((0.03, 0.035, 0.03), 0.1, 0.75), 'pin': ((0.5, 0.5, 0.52), 0.9, 0.3), 'socket': ((0.01, 0.01, 0.01), 0.6, 0.6),
        'glow': ((1.0, 0.1, 0.15), 0.0, 0.5)}


def cubic(p0, p1, p2, p3, n):
    out = []
    for i in range(n + 1):
        t = i / n; u = 1 - t
        out.append((u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
                    u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]))
    return out


def lerp2(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def blade_mesh(G, spine, edge, half, grind=0.45, band=0.3):
    """Hollow-ground blade between two (z, y) curves of equal length (they meet at the tip).
    Flats run from the spine to the grind line, the bevel from the grind line to the edge apex;
    the last `band` of the bevel is a separate polished 'edge' object."""
    n = len(spine)
    rows = []
    for i in range(n):
        s, e = spine[i], edge[i]
        k = 1.0 - (i / (n - 1)) ** 3 * 0.85          # thinner toward the tip
        h = half * k if i < n - 1 else 0.0003
        gl = lerp2(e, s, grind)
        bd = lerp2(e, gl, band)
        rows.append((s, gl, bd, e, h))
    bm_main, bm_edge = bmesh.new(), bmesh.new()

    def V(bm, x, zy):
        return bm.verts.new((x, zy[1], zy[0]))
    # main: per row verts [sL, gL, bL, bR, gR, sR] (loop around the section, minus the apex)
    M = []
    for s, gl, bd, e, h in rows:
        hb = h * 0.22
        M.append([V(bm_main, -h, s), V(bm_main, -h, gl), V(bm_main, -hb, bd), V(bm_main, hb, bd), V(bm_main, h, gl), V(bm_main, h, s)])
    for i in range(n - 1):
        a, b = M[i], M[i + 1]
        for j in range(6):
            jn = (j + 1) % 6
            if j == 2:      # bL-bR is the joint with the edge band: leave open there
                continue
            bm_main.faces.new((a[j], b[j], b[jn], a[jn]) if j != 5 else (a[5], b[5], b[0], a[0]))
    bm_main.faces.new([v for v in reversed(M[0])])    # root cap (hidden in the bolster)
    E = []
    for s, gl, bd, e, h in rows:
        hb = h * 0.22
        E.append([V(bm_edge, -hb, bd), V(bm_edge, 0.0, e), V(bm_edge, hb, bd)])
    for i in range(n - 1):
        a, b = E[i], E[i + 1]
        bm_edge.faces.new((a[0], a[1], b[1], b[0]))
        bm_edge.faces.new((a[1], a[2], b[2], b[1]))
    ob = G._finish_bm(bm_main, 'blade', 'steel', 'blade', 0.0, 1, sharp=50)
    ob2 = G._finish_bm(bm_edge, 'edge', 'steel', 'edge', 0.0, 1, sharp=50)
    return ob, ob2


def offset_curve(pts, d):
    """Offset a (z, y) polyline by d along its left normal."""
    out = []
    for i, p in enumerate(pts):
        a = pts[max(i - 1, 0)]; b = pts[min(i + 1, len(pts) - 1)]
        tz, ty = b[0] - a[0], b[1] - a[1]
        L = math.hypot(tz, ty) or 1.0
        out.append((p[0] - ty / L * d, p[1] + tz / L * d))
    return out


def karambit():
    G = Gun('karambit')
    RZ, RY = 0.055, -0.004                 # finger ring centre (inspect pivot)
    H = 0.0021                             # half blade thickness
    # ---------------- blade: talon with a hooked point
    tip = (-0.156, -0.05)
    spine = cubic((-0.036, 0.0125), (-0.1, 0.03), (-0.158, 0.012), tip, 28)
    edge = cubic((-0.036, -0.0115), (-0.08, -0.004), (-0.128, -0.006), tip, 28)
    blade, _ = blade_mesh(G, spine, edge, H)
    # fuller: groove that follows the spine on both flats, with a crimson inlay
    fc = offset_curve(spine[2:19], 0.0062)
    top = offset_curve(fc, 0.0019); bot = offset_curve(fc, -0.0019)
    band = top + list(reversed(bot))
    cuts = [G.cutter(G.prism, band, 0.0016, sx * (H + 0.0002), 'steel') for sx in (-1, 1)]
    # jimping: notches across the spine near the root
    for i in range(3, 10):
        a, b = spine[i - 1], spine[i + 1]
        ang = math.atan2(b[1] - a[1], -(b[0] - a[0]))
        z, y = spine[i]
        c = G.cutter(G.box, 0.01, 0.0026, 0.0011, 0, y + 0.0006, z)
        _xform_three(c, rot=(ang, 0, 0), pivot=(0, y, z))
        cuts.append(c)
    G.cut(blade, *cuts)
    for sx in (-1, 1):
        inl = offset_curve(fc, 0.0007) + list(reversed(offset_curve(fc, -0.0007)))
        G.prism(inl, 0.0004, sx * (H - 0.0005), 'steel', 'glow', bev=0.0, name='inlay')
    # ---------------- full tang frame: handle body + ring, one steel piece
    hp = []
    hp += qb((-0.044, 0.0135), (0.0, 0.0175), (0.04, 0.008), 8)                       # back of the handle (top)
    hp += [(0.0405, 0.003), (0.041, -0.004), (0.0405, -0.011), (0.039, -0.016)]          # ends inside the ring band
    hp += [(0.034, -0.017), (0.024, -0.019), (0.016, -0.0175), (0.008, -0.0205), (0.0, -0.019), (-0.008, -0.0215),
           (-0.018, -0.0195)]                                                         # finger grooves
    hp += qb((-0.018, -0.0195), (-0.03, -0.02), (-0.034, -0.03), 3)[1:]               # index-finger choil hook
    hp += qb((-0.034, -0.03), (-0.044, -0.022), (-0.044, -0.008), 3)[1:]
    G.prism(hp, 0.0044, 0, 'steel', 'tang', bev=0.0005, seg=2, name='tang', sharp=50)
    # ---------------- finger ring: own node (pivot = ring centre), chamfered inner edge, lanyard hole in the rim
    rp = [(0.0128, -0.0012), (0.0128, 0.0012), (0.0152, 0.0026), (0.0212, 0.0026), (0.0212, -0.0026), (0.0152, -0.0026)]
    ring = G.lathe(rp, 0, 0, 48, 'steel', 'ring', bev=0.0004, segb=2, closed=True, name='ring', sharp=40)
    _xform_three(ring, rot=(0, PI / 2, 0), pivot=(0, 0, 0))
    _xform_three(ring, loc=(0, RY, RZ))
    G.cut(ring, G.cutter(G.cyl, 0.0017, 0.03, 0, RY + 0.0172, RZ + 0.004, 'x', 12))
    for i in range(10):   # grip notches around the outer rim (rear half)
        a = -PI * 0.35 + i * PI * 0.08
        c = G.cutter(G.box, 0.01, 0.0016, 0.0016, 0, RY + math.sin(a) * 0.0214, RZ + math.cos(a) * 0.0214)
        _xform_three(c, rot=(-a, 0, 0), pivot=(0, RY + math.sin(a) * 0.0214, RZ + math.cos(a) * 0.0214))
        G.cut(ring, c)
    G.pivot('ring', 0, RY, RZ)
    G.empty('ring_center', 0, RY, RZ)
    G.empty('tip', 0, tip[1], tip[0])
    G.empty('muzzle', 0, -0.03, -0.17)
    # ---------------- G10 scales (both sides), inset from the frame, finger grooves, palm swell
    sp = []
    sp += qb((-0.036, 0.0115), (0.0, 0.0152), (0.036, 0.0065), 8)
    sp += qb((0.036, 0.0065), (0.042, 0.0), (0.037, -0.0135), 3)[1:]                   # stops short of the ring
    sp += [(0.032, -0.0148), (0.024, -0.0165), (0.016, -0.015), (0.008, -0.018), (0.0, -0.0165), (-0.008, -0.019), (-0.018, -0.017)]
    sp += qb((-0.018, -0.017), (-0.03, -0.016), (-0.036, -0.006), 3)[1:]
    for sx in (-1, 1):
        G.prism(sp, 0.0042, sx * 0.0043, 'steel', 'scale', bev=0.0016, seg=3, name='scale', sharp=60)
    # ---------------- pins / screws through the scales
    for z, y in ((-0.026, 0.001), (0.004, 0.0), (0.028, -0.003)):
        G.cyl(0.0027, 0.0158, 0, y, z, 'x', 20, 'steel', 'pin', bev=0.0005)
        for sx in (-1, 1):
            G.cyl(0.0012, 0.0006, sx * 0.0079, y, z, 'x', 6, 'steel', 'socket', bev=0.0)   # hex socket
    # bolster plates where the blade meets the frame
    for sx in (-1, 1):
        G.prism([(-0.046, 0.0125), (-0.036, 0.0128), (-0.036, -0.012), (-0.046, -0.01)], 0.0012, sx * 0.0027, 'steel', 'tang', bev=0.0003, name='bolster')
    return G


# material key (G.parts key) -> exported node; every node keeps one material per key (named after it)
NODE = {'blade': 'blade', 'edge': 'blade', 'glow': 'blade', 'tang': 'handle', 'scale': 'handle', 'pin': 'handle', 'socket': 'handle',
        'ring': 'ring'}
MATNAME = {'ring': 'tang'}


def _material(key):
    name = MATNAME.get(key, key)
    m = bpy.data.materials.get(name)
    if m:
        return m
    col, met, rough = LOOK[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Metallic'].default_value = met
    b.inputs['Roughness'].default_value = rough
    return m


def export(G, outdir):
    os.makedirs(outdir, exist_ok=True)
    nodes = {}
    for key, obs in G.parts.items():
        for ob in obs:
            _bevel(ob)
            ob.data.materials.clear(); ob.data.materials.append(_material(key))
            nodes.setdefault(NODE.get(key, key), []).append(ob)
    parts = []
    for name, obs in nodes.items():
        _join(obs)
        ob = obs[0]
        ob.name = name; ob.data.name = name
        px, py, pz = G.pivots.get(name, (0, 0, 0))
        pb = t2b(px, py, pz)
        ob.data.transform(Matrix.Translation(-pb))
        ob.location = pb
        parts.append(ob)
    _uv_atlas(parts)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts)
    path = os.path.join(outdir, f'{G.kind}.glb')
    for o in bpy.data.objects:
        o.select_set(o in parts or o in G.empties.values())
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_draco_mesh_compression_enable=False, export_vertex_color='NONE', export_animations=False,
                              export_extras=False, export_cameras=False, export_lights=False, export_tangents=False)
    print(f'[{G.kind}] wrote {path} {os.path.getsize(path) / 1024:.0f} KB tris={tris} nodes={[o.name for o in parts]} '
          f'empties={list(G.empties)}', flush=True)


BUILD = {'karambit': karambit}

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for k in argv or list(BUILD):
        export(BUILD[k](), OUT)
