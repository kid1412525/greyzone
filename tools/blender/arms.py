"""First-person gloved hands + forearms (Blender 5.x, headless):
    Blender -b --factory-startup --python tools/blender/arms.py [-- pose ...]
Writes public/models/arms/<pose>.glb. Static posed meshes, no skinning.

Each file: one mesh node 'hand' (origin = grip point) with named materials glove / glove_pad / sleeve / strap
(no bake, so code can tint them), plus empties:
  grip  = (0,0,0): the contact point = the gripped object's axis at the middle of the hand (index..pinky span)
  wrist = wrist joint, elbow = forearm end (0.28 m from the wrist) — use wrist->elbow to aim the forearm.
Axes as the guns: -Z forward, +Y up, right hand on +X. Metres.

How it is built: a canonical RIGHT hand (handshake: fingers -Z, palm facing -X, thumb +Y, the gripped object's
axis crossing the palm diagonally) whose fingers are wrapped around a cylinder of the pose's radius by a small
solver; the whole hand is then rotated so the object axis matches the pose and rolled about that axis so the
forearm points as close as possible to the wanted direction. Left hands are built as the mirror image.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib
import gunlib
importlib.reload(gunlib)
import bpy, bmesh
from mathutils import Vector, Matrix
from gunlib import Gun, C3, rrect, _bevel, _join, _uv_atlas, t2b

PI = math.pi
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'arms')

LOOK = {'glove': ((0.034, 0.033, 0.028), 0.0, 0.82), 'glove_pad': ((0.012, 0.012, 0.013), 0.0, 0.48),
        'sleeve': ((0.055, 0.06, 0.045), 0.0, 0.92), 'strap': ((0.02, 0.02, 0.019), 0.0, 0.88)}

PHI = 0.42                      # object axis tilt across the palm (index side forward)
AXIS = Vector((0, math.cos(PHI), -math.sin(PHI)))
PALM_X = -0.016                 # palm surface
ZC0 = -0.058                    # object axis z at y=0
FINGERS = [  # name, knuckle y, phalanx lengths, radius
    ('index', 0.026, (0.042, 0.025, 0.021), 0.0094),
    ('middle', 0.006, (0.046, 0.028, 0.022), 0.0097),
    ('ring', -0.0135, (0.043, 0.026, 0.021), 0.0092),
    ('pinky', -0.031, (0.034, 0.021, 0.019), 0.0082),
]
F_CANON = Vector((0, -0.18, 1)).normalized()     # forearm direction (canonical)
WRIST = Vector((0, -0.004, 0.004))


def xform(ob, M):
    """Apply a three-space 4x4 matrix to an object's mesh."""
    ob.data.transform(C3 @ M @ C3.inverted())
    ob.data.update()


def basis(d, dorsal):
    z = d.normalized()
    x = (dorsal - z * dorsal.dot(z)).normalized()
    y = z.cross(x)
    return Matrix(((x.x, y.x, z.x), (x.y, y.y, z.y), (x.z, y.z, z.z)))


def place(ob, p, d, dorsal):
    """Object built along local +Z (local +X = dorsal) -> start at p, along d."""
    R = basis(d, dorsal).to_4x4()
    xform(ob, Matrix.Translation(p) @ R)


def capsule(G, r0, r1, L, mat, name='seg', seg=14, rings=4):
    prof = []
    for k in range(rings + 1):
        a = -PI / 2 + k * (PI / 2) / rings
        prof.append((max(r0 * math.cos(a), 0.0), r0 * math.sin(a)))
    for k in range(rings + 1):
        a = k * (PI / 2) / rings
        prof.append((max(r1 * math.cos(a), 0.0), L + r1 * math.sin(a)))
    prof[0] = (0.0, prof[0][1]); prof[-1] = (0.0, prof[-1][1])
    ob = G.lathe(prof, 0, 0, seg, 'steel', mat, bev=0.0, name=name, cap=False, sharp=89)
    return ob


def rotY(v, a):
    c, s = math.cos(a), math.sin(a)
    return Vector((v.x * c + v.z * s, v.y, -v.x * s + v.z * c))


def wrap_chain(start, lengths, R, y, sign=1, fixed=None, head=Vector((0, 0, -1))):
    """Finger chain in the horizontal plane at height y. Each phalanx turns (about Y, +sign = toward the palm)
    just enough for its end to touch the object's circle. fixed = explicit curl angles (radians)."""
    c = Vector((PALM_X - R_OBJ[0], y, ZC0 - y * math.tan(PHI)))
    pts, d, p = [start.copy()], head.normalized(), start.copy()
    for i, L in enumerate(lengths):
        if fixed is not None:
            d = rotY(d, sign * fixed[i])
        else:
            a = 0.0
            while a < 1.9:
                dd = rotY(d, sign * a)
                q = p + dd * L
                if (Vector((q.x, 0, q.z)) - Vector((c.x, 0, c.z))).length <= R_OBJ[1]:
                    break
                a += 0.02
            d = rotY(d, sign * max(a, 0.12))
        p = p + d * L
        pts.append(p.copy())
    return pts


R_OBJ = [0.017, 0.027]   # [object radius, contact radius for finger centres] (set per pose)


INDEX_PTS = []   # last built index finger joints (canonical), for poses anchored on the finger


def build_hand(G, R, trigger=False, thumb_fwd=False, fist=False, ring_index=False, spin=None):
    """spin = finger name ('index' / 'pinky'): that finger points out through the karambit ring, the rest make a fist."""
    fist = fist or bool(spin)
    R_OBJ[0] = R
    R_OBJ[1] = R + 0.0095
    # palm (rounded block, wrist end narrower)
    palm = G.extrude(rrect(0.03, 0.082, 0.012, 4, 0, -0.002), -0.088, 0.0, 'steel', 'glove', bev=0.006, seg=3, name='palm',
                     scale1=(0.85, 0.74, 0, -0.004), sharp=80)
    for ob in (palm,):
        xform(ob, Matrix.Translation(Vector((-0.001, 0, 0))))
    # heel of the hand / thenar pad toward the thumb
    th = capsule(G, 0.016, 0.012, 0.04, 'glove', 'thenar')
    place(th, Vector((-0.006, 0.018, -0.004)), Vector((-0.25, 0.3, -1)), Vector((1, 0, 0)))
    # back-of-hand padding (glove_pad) and knuckle bar
    # back-of-hand protector: thin, rounded, split into two shells with a flex gap
    for z0, z1 in ((-0.066, -0.046), (-0.042, -0.022)):
        G.extrude(rrect(0.0035, 0.054, 0.0017, 3, 0.0158, -0.002), z0, z1, 'steel', 'glove_pad', bev=0.0012, name='backpad', sharp=80,
                  scale1=(1.0, 0.9, 0.0158, -0.002))
    # fingers
    for fi, (nm, ky, Ls, r) in enumerate(FINGERS):
        start = Vector((-0.002, ky, -0.084))
        if trigger and nm == 'index':
            pts = wrap_chain(start, Ls, R, ky, fixed=(0.32, 0.35, 0.2))
        elif spin and nm == spin:               # karambit spin: this finger pointed out through the ring, the rest a fist
            pts = wrap_chain(start, Ls, R, ky, fixed=(0.22, 0.42, 0.3) if nm == 'index' else (0.35, 0.45, 0.3))
            INDEX_PTS[:] = pts
        elif ring_index and nm == 'index':      # karambit: index curls through the ring (close round the axis)
            R_OBJ[1] = 0.006
            pts = wrap_chain(start, Ls, R, ky)
            R_OBJ[1] = R + 0.0095
        else:
            pts = wrap_chain(start, Ls, R if not fist else 0.006, ky)
        for k in range(3):
            p0, p1 = pts[k], pts[k + 1]
            d = (p1 - p0)
            rr0 = r * (1.0 - 0.06 * k); rr1 = r * (0.94 - 0.06 * k)
            ob = capsule(G, rr0, rr1, d.length, 'glove', nm)
            dors = rotY(d.normalized(), -PI / 2)
            place(ob, p0, d, dors)
            if k < 2:   # reinforced dorsal pads on the proximal + middle phalanges
                pad = G.box(r * 1.3, r * 0.5, d.length * 0.6, 0, 0, 0, 'steel', 'glove_pad', bev=min(0.0018, r * 0.2), name='fpad')
                place(pad, p0 + d * 0.5 + dors * (rr0 * 0.82) - d.normalized() * d.length * 0.3, d, dors)
                xform(pad, Matrix.Identity(4))
        # knuckle pad
        kp = capsule(G, 0.0062, 0.0062, 0.006, 'glove_pad', 'kpad', seg=12, rings=3)
        place(kp, Vector((0.0128, ky - 0.001, -0.0775)), Vector((0, 0, -1)), Vector((1, 0, 0)))
        xform(kp, Matrix.Translation(Vector((0, 0, 0))))
    # thumb: metacarpal from the heel, then two phalanges (wrapped round the back of the object or pointing forward)
    tb = Vector((-0.006, 0.03, -0.022))
    if thumb_fwd:
        d0 = Vector((-0.55, 0.22, -0.8)).normalized()
        segs = [(tb, d0, 0.04, 0.0125), None, None]
        p1 = tb + d0 * 0.04
        d1 = Vector((-0.32, 0.12, -0.94)).normalized()
        p2 = p1 + d1 * 0.032
        d2 = Vector((-0.22, 0.08, -0.97)).normalized()
        chain = [(tb, p1, 0.0125), (p1, p2, 0.0108), (p2, p2 + d2 * 0.027, 0.0098)]
    else:
        d0 = Vector((-0.68, 0.36, -0.64)).normalized()
        p1 = tb + d0 * 0.04
        yt = p1.y
        c = Vector((PALM_X - R, yt, ZC0 - yt * math.tan(PHI)))
        # wrap round the far side of the object, pointing forward-down over the fingers
        d1 = (Vector((c.x - 0.006, yt - 0.006, c.z - (R + 0.006))) - p1).normalized() if not fist else Vector((-0.5, -0.25, -0.83)).normalized()
        p2 = p1 + d1 * 0.032
        d2 = rotY(d1, 0.5) + Vector((0, -0.25, 0))
        d2.normalize()
        chain = [(tb, p1, 0.0125), (p1, p2, 0.0108), (p2, p2 + d2 * 0.027, 0.0098)]
    for k, (a, b, r) in enumerate(chain):
        d = b - a
        ob = capsule(G, r, r * 0.92, d.length, 'glove', 'thumb')
        place(ob, a, d, Vector((0, 1, 0)).cross(d).normalized() if k else Vector((0.4, 1, 0)))
    tp = G.box(0.012, 0.006, 0.02, 0, 0, 0, 'steel', 'glove_pad', bev=0.0022, name='tpad')
    da = chain[1][1] - chain[1][0]
    place(tp, chain[1][0] + da * 0.2 + Vector((0, 0.008, 0)), da, Vector((0, 1, 0)))
    # cuff, velcro wrist strap with tab, sleeve with a rolled cuff (forearm along F_CANON)
    f = F_CANON
    def along(prof, mat, name, seg=24, segb=1):
        ob = G.lathe(prof, 0, 0, seg, 'steel', mat, bev=0.0, name=name, sharp=89, cap=True)
        place(ob, WRIST, f, Vector((1, 0, 0)))
        return ob
    along([(0.0, -0.012), (0.026, -0.012), (0.03, 0.0), (0.032, 0.03), (0.034, 0.05), (0.0, 0.05)], 'glove', 'cuff')
    along([(0.0, 0.006), (0.0345, 0.006), (0.0352, 0.01), (0.0352, 0.03), (0.0345, 0.034), (0.0, 0.034)], 'strap', 'strap')
    tab = G.box(0.012, 0.03, 0.026, 0, 0, 0, 'steel', 'strap', bev=0.002, name='tab')
    place(tab, WRIST + f * 0.007 + Vector((0.034, 0.0, 0)), f, Vector((1, 0, 0)))
    xform(tab, Matrix.Identity(4))
    along([(0.0, 0.04), (0.035, 0.04), (0.0365, 0.06), (0.04, 0.12), (0.044, 0.2), (0.046, 0.28), (0.0, 0.28)], 'sleeve', 'sleeve', seg=24)
    ring = G.lathe([(0.0355, 0.044), (0.044, 0.046), (0.047, 0.056), (0.046, 0.068), (0.04, 0.072), (0.036, 0.07)], 0, 0, 24, 'steel',
                   'sleeve', bev=0.0, name='rollcuff', sharp=89, closed=True)
    place(ring, WRIST, f, Vector((1, 0, 0)))


def frame(axis, palm_n):
    a = axis.normalized()
    n = (palm_n - a * palm_n.dot(a)).normalized()
    return Matrix((a, n, a.cross(n))).transposed()     # columns a, n, a x n


def pose_matrix(A, D, mirror=False):
    """Rotation taking the canonical object axis to A, rolled about A so the forearm points closest to D
    (D/A given for the final hand; mirrored poses are solved as the equivalent right hand)."""
    A = Vector(A).normalized(); D = Vector(D).normalized()
    if mirror:
        A = Vector((-A.x, A.y, A.z)); D = Vector((-D.x, D.y, D.z))
    can = frame(AXIS, Vector((-1, 0, 0)))
    ref = A.orthogonal().normalized()
    best = None
    for i in range(180):
        t = i * 2 * PI / 180
        n = (ref * math.cos(t) + A.cross(ref) * math.sin(t))
        R = frame(A, n) @ can.transposed()
        s = (R @ F_CANON).dot(D)
        if best is None or s > best[0]:
            best = (s, R)
    return best[1]


POSES = {
    # name: (object radius, axis toward the index finger, forearm direction, mirror, options)
    'r_rifle': (0.016, (0, math.cos(0.3), -math.sin(0.3)), (0.12, -0.55, 1), False, dict(trigger=True)),
    'r_pistol': (0.016, (0, math.cos(0.25), -math.sin(0.25)), (0.25, -0.3, 1), False, dict(trigger=True, thumb_fwd=True)),
    'l_pistol_support': (0.029, (0, math.cos(0.25), -math.sin(0.25)), (-0.5, -0.3, 1), True, dict(thumb_fwd=True)),
    'l_foregrip': (0.015, (0, 1, -0.08), (-0.55, -0.4, 1), True, {}),
    'l_handguard': (0.021, (0, 0.05, -1), (-0.6, -0.55, 0.75), True, {}),
    'l_pump': (0.022, (0, 0.05, -1), (-0.45, -0.65, 0.7), True, {}),
    'r_knife': (0.014, (0, 0.3, -0.95), (0.12, -0.55, 1), False, {}),
    'r_karambit': (0.013, (0, 0.3, 0.95), (0.25, -0.9, 0.35), False, dict(ring_index=True)),
    'l_free': (0.012, (0, 0.4, -0.9), (-0.45, -0.5, 0.8), True, dict(fist=True)),
    'l_mag': (0.019, (0, 1, 0.05), (-0.5, -0.45, 0.8), True, {}),
    'r_karambit_spin': None,   # build_spin()
    'r_karambit_pinky': None,  # build_spin(finger='pinky')
}


def build_spin(name, finger='index'):
    """r_karambit_spin: origin = the ring centre on the index finger; the finger runs along the ring axis A (-X: pointing
    left, so the blade's spin plane x=0 sits clear of the fist / forearm on the +X side)."""
    G = Gun(name)
    build_hand(G, 0.013, spin=finger)
    p0, p1 = INDEX_PTS[0], INDEX_PTS[1]
    fd = (p1 - p0).normalized()
    ring = p1 - fd * 0.011
    A, D = Vector((-1, 0, 0)), Vector((0.55, -0.6, 0.55)).normalized()
    can = frame(fd, Vector((0, 1, 0)))
    best = None
    ref = A.orthogonal().normalized()
    for i in range(360):
        t = i * 2 * PI / 360
        n = ref * math.cos(t) + A.cross(ref) * math.sin(t)
        Rr = frame(A, n) @ can.transposed()
        sc = (Rr @ F_CANON).dot(D)
        if best is None or sc > best[0]:
            best = (sc, Rr)
    M = best[1].to_4x4() @ Matrix.Translation(-ring)
    for ob in [o for o in bpy.data.objects if o.type == 'MESH']:
        xform(ob, M)
    w = M @ WRIST
    e = M @ (WRIST + F_CANON * 0.28)
    G.empty('grip', 0, 0, 0)
    G.empty('wrist', w.x, w.y, w.z)
    G.empty('elbow', e.x, e.y, e.z)
    return G


def build(name):
    if name == 'r_karambit_spin':
        return build_spin(name)
    if name == 'r_karambit_pinky':   # inspect: the ring on the little finger, spun under the fist
        return build_spin(name, 'pinky')
    R, A, D, mirror, opt = POSES[name]
    G = Gun(name)
    build_hand(G, R, **opt)
    g0 = Vector((PALM_X - R, 0.0, ZC0))                       # grip point (object axis, middle of the hand)
    Rm = pose_matrix(A, D, mirror).to_4x4()
    M = Rm @ Matrix.Translation(-g0)
    if mirror:
        M = Matrix.Scale(-1, 4, Vector((1, 0, 0))) @ M
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    for ob in obs:
        xform(ob, M)
        if mirror:
            bm = bmesh.new(); bm.from_mesh(ob.data)
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
            bm.to_mesh(ob.data); bm.free()
    w = M @ WRIST
    e = M @ (WRIST + F_CANON * 0.28)
    G.empty('grip', 0, 0, 0)
    G.empty('wrist', w.x, w.y, w.z)
    G.empty('elbow', e.x, e.y, e.z)
    return G


def _material(key):
    m = bpy.data.materials.get(key)
    if m:
        return m
    col, met, rough = LOOK[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Metallic'].default_value = met
    b.inputs['Roughness'].default_value = rough
    return m


def export(G, outdir):
    os.makedirs(outdir, exist_ok=True)
    obs = []
    for key, lst in G.parts.items():
        for ob in lst:
            _bevel(ob)
            ob.data.materials.clear(); ob.data.materials.append(_material(key))
            obs.append(ob)
    _join(obs)
    hand = obs[0]
    hand.name = 'hand'; hand.data.name = 'hand'
    _uv_atlas([hand])
    tris = sum(len(p.vertices) - 2 for p in hand.data.polygons)
    path = os.path.join(outdir, f'{G.kind}.glb')
    for o in bpy.data.objects:
        o.select_set(o is hand or o in G.empties.values())
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_draco_mesh_compression_enable=False, export_vertex_color='NONE', export_animations=False,
                              export_extras=False, export_cameras=False, export_lights=False, export_tangents=False)
    em = {k: tuple(round(v, 4) for v in (e.location.x, e.location.z, -e.location.y)) for k, e in G.empties.items()}
    print(f'[{G.kind}] wrote {path} {os.path.getsize(path) / 1024:.0f} KB tris={tris} empties(three)={em}', flush=True)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for k in argv or list(POSES):
        export(build(k), OUT)
