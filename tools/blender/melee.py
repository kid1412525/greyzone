"""Melee GLB generator (Blender 5.x, headless):
    Blender -b --factory-startup --python tools/blender/melee.py [-- karambit]
Writes public/models/melee/<kind>.glb. Unlike the guns nothing is baked: every part keeps its own named
material (blade / edge / tang / scale / pin / socket / glow) and src/weapons.js swaps in three.js materials by
name, so the melee skins (skins.js applyMeleeSkin, which keys off metalness/roughness) keep working.
Coordinates are three.js space: blade toward -Z, up +Y, the finger ring pivot at (0, -0.004, 0.055)
(melee-motion.js spins the karambit about it).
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
        'glow': ((1.0, 0.1, 0.15), 0.0, 0.5),
        # sledge
        'head': ((0.022, 0.022, 0.024), 0.78, 0.5), 'face': ((0.7, 0.72, 0.74), 1.0, 0.16), 'horn': ((0.03, 0.028, 0.027), 0.7, 0.45),
        'strap': ((0.12, 0.02, 0.012), 0.55, 0.55), 'rivet': ((0.5, 0.5, 0.52), 0.92, 0.3), 'haft': ((0.02, 0.02, 0.022), 0.65, 0.5),
        'wrap': ((0.05, 0.028, 0.018), 0.05, 0.85), 'groove': ((0.004, 0.004, 0.004), 0.2, 0.9)}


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


# ------------------------------------------------------------------ 破城槌「鬼砕き」 (boss breaching war-hammer)
def _loop(bm, y, hx, hz, c, zc):
    """Chamfered (octagonal) section in the x/z plane at height y."""
    from gunlib import chamfer_rect
    return [bm.verts.new((px, y, pz)) for px, pz in chamfer_rect(2 * hx, 2 * hz, c, 0.0, zc)]


def loft_y(G, secs, zc, key, name, bev=0.0015, seg=2, sharp=30):
    """Faceted block lofted along +Y through octagonal sections [(y, hx, hz, chamfer)...], capped."""
    bm = bmesh.new()
    L = [_loop(bm, *s, zc) for s in secs]
    for a, b in zip(L, L[1:]):
        for i in range(8):
            j = (i + 1) % 8
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(L[0]))); bm.faces.new(L[-1])
    return G._finish_bm(bm, name, 'steel', key, bev, seg, sharp=sharp)


def loft_path(G, path, side, sizes, key, name, cf=0.3, bev=0.0008, sharp=30):
    """Tapered faceted horn along a 3D path (three space). side = fixed unit axis across the path's plane;
    sizes[i] = (half size along side, half size along the in-plane normal). Ends in a point."""
    bm = bmesh.new()
    side = Vector(side)
    loops = []
    n = len(path)
    for i in range(n - 1):
        p = Vector(path[i])
        t = (Vector(path[min(i + 1, n - 1)]) - Vector(path[max(i - 1, 0)])).normalized()
        nn = side.cross(t).normalized()
        a, b = sizes[i]
        c = min(a, b) * cf
        loop = []
        for u, v in ((-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c)):
            loop.append(bm.verts.new(p + side * u + nn * v))
        loops.append(loop)
    tip = bm.verts.new(Vector(path[-1]))
    for A, B in zip(loops, loops[1:]):
        for i in range(8):
            j = (i + 1) % 8
            bm.faces.new((A[i], A[j], B[j], B[i]))
    for i in range(8):
        bm.faces.new((loops[-1][i], loops[-1][(i + 1) % 8], tip))
    bm.faces.new(list(reversed(loops[0])))
    return G._finish_bm(bm, name, 'steel', key, bev, 2, sharp=sharp)


def band_poly(pts, w):
    """Closed outline of a stroke of width w around a (z, y) polyline (square ends)."""
    top = offset_curve(pts, w / 2); bot = offset_curve(pts, -w / 2)
    return top + list(reversed(bot))


def dome(G, x, y, z, d, r=0.0028, h=0.0019, key='rivet'):
    """Domed rivet head facing direction d ('+x', '-x', '+y', '-y', '+z', '-z')."""
    ob = G.lathe([(r, -0.0004), (r, 0.0004), (r * 0.72, h * 0.8), (0.0, h)], 0, 0, 14, 'steel', key, bev=0.0)
    rot = {'+z': None, '-z': (0, PI, 0), '+x': (0, PI / 2, 0), '-x': (0, -PI / 2, 0), '+y': (-PI / 2, 0, 0), '-y': (PI / 2, 0, 0)}[d]
    if rot:
        _xform_three(ob, rot=rot, pivot=(0, 0, 0))
    _xform_three(ob, loc=(x, y, z))
    return ob


def sledge():
    """破城槌「鬼砕き」: forged black-iron breaching head (faceted, flared polished striking face down, curved spike up,
    short oni horns), crimson-lacquered riveted straps, glowing ember cracks on both cheeks, octagonal steel haft with
    riveted langets, spiral leather wrap and a spiked pommel. Same envelope as the procedural sledge:
    haft along -Z, grip at the origin, head centred at z -0.45 (face down to y -0.113, spike up to ~0.13)."""
    G = Gun('sledge')
    G.nodemap = {}                                   # every key -> the single 'sledge' node
    HZ = -0.45
    # ---------------- head body: flared striking bell, waist, eye block, shoulder
    body = [(-0.105, 0.040, 0.044, 0.014), (-0.094, 0.043, 0.047, 0.015), (-0.082, 0.041, 0.045, 0.014),
            (-0.060, 0.031, 0.037, 0.010), (-0.046, 0.033, 0.040, 0.011), (-0.036, 0.034, 0.041, 0.012),
            (0.030, 0.034, 0.041, 0.012), (0.044, 0.026, 0.032, 0.009)]
    loft_y(G, body, HZ, 'head', 'head', bev=0.0016)
    # polished, slightly domed striking face
    loft_y(G, [(-0.1055, 0.0395, 0.0435, 0.0138), (-0.11, 0.038, 0.042, 0.013), (-0.1135, 0.034, 0.038, 0.0115)], HZ, 'face', 'face', bev=0.0008)
    # crimson straps around the waist and under the shoulder, riveted on every face
    for y0, y1, hx, hz, c in ((-0.0575, -0.0475, 0.0352, 0.0422, 0.0118), (0.021, 0.031, 0.0365, 0.0435, 0.0128)):
        loft_y(G, [(y0, hx, hz, c), (y1, hx, hz, c)], HZ, 'strap', 'strap', bev=0.0009)
        ym = (y0 + y1) / 2
        for sx in (-1, 1):
            for dz in (-0.022, 0.022):
                dome(G, sx * hx, ym, HZ + dz, '+x' if sx > 0 else '-x', r=0.0026)
            dome(G, sx * 0.018, ym, HZ - hz, '-z', r=0.0026)
            dome(G, sx * 0.018, ym, HZ + hz, '+z', r=0.0026)
    # ---------------- curved breaching spike (sweeps forward like a horn)
    sp = cubic((HZ, 0.034), (HZ, 0.08), (HZ - 0.004, 0.108), (HZ - 0.034, 0.13), 14)
    path = [(0.0, y, z) for z, y in sp]
    sizes = [(0.019 * (1 - i / 14) ** 0.85 + 0.0006, 0.027 * (1 - i / 14) ** 0.85 + 0.0008) for i in range(15)]
    loft_path(G, path, (1, 0, 0), sizes, 'head', 'spike', cf=0.32)
    # ---------------- short oni horns out of the upper corners
    for sx in (-1, 1):
        hp = cubic((0.026, 0.03), (0.056, 0.034), (0.07, 0.056), (0.061, 0.086), 9)
        path = [(sx * x, y, HZ + 0.004) for x, y in hp]
        sizes = [(0.012 * (1 - i / 9) ** 0.8 + 0.0005, 0.0108 * (1 - i / 9) ** 0.8 + 0.0005) for i in range(10)]
        loft_path(G, path, (0, 0, 1), sizes, 'horn', 'horn', cf=0.3)
    # ---------------- ember cracks on both cheeks: jagged, tapering fissures (black groove + glowing core)
    import random
    rnd = random.Random(11)

    def jag(ctrl, n, amp):
        out = []
        for (z0, y0), (z1, y1) in zip(ctrl, ctrl[1:]):
            for k in range(n):
                t = k / n
                j = 0.0 if k == 0 else rnd.uniform(-amp, amp)
                dz, dy = z1 - z0, y1 - y0
                L = math.hypot(dz, dy) or 1
                out.append((z0 + dz * t - dy / L * j, y0 + dy * t + dz / L * j))
        out.append(ctrl[-1])
        return out

    def stroke(pts, w0, w1):
        """Closed outline of a stroke whose width runs w0 (start) -> w1 (end), pointed with a tiny end width."""
        n = len(pts)
        top, bot = [], []
        for i, p in enumerate(pts):
            a = pts[max(i - 1, 0)]; b = pts[min(i + 1, n - 1)]
            tz, ty = b[0] - a[0], b[1] - a[1]
            L = math.hypot(tz, ty) or 1.0
            w = (w0 + (w1 - w0) * (i / (n - 1))) / 2
            top.append((p[0] - ty / L * w, p[1] + tz / L * w)); bot.append((p[0] + ty / L * w, p[1] - tz / L * w))
        return top + list(reversed(bot))

    trunk = jag([(0.027, 0.019), (0.012, 0.006), (0.014, -0.006), (0.002, -0.016), (-0.008, -0.033)], 3, 0.0022)
    cracks = [(trunk, 0.0012, 0.0002, 0.0030)]
    for i0, ctrl, w in ((3, [(-0.008, 0.012), (-0.026, 0.017)], 0.0022), (6, [(0.024, -0.004)], 0.0018),
                        (9, [(-0.012, -0.006), (-0.027, -0.004)], 0.002), (11, [(0.016, -0.026)], 0.0016)):
        st = trunk[i0]
        br = jag([st] + ctrl, 3, 0.0016)
        cracks.append((br, w, 0.0002, 0.0))
    for sx in (-1, 1):
        for pts, w0, w1, wm in cracks:
            P = [(HZ + dz * sx, y) for dz, y in pts]      # mirrored so the trunk runs front-top -> rear-bottom on both cheeks
            if wm:                                        # trunk: thick in the middle (two halves)
                m = len(P) // 2
                parts = [(P[:m + 1][::-1], wm, w0), (P[m:], wm, w1)]
            else:
                parts = [(P, w0, w1)]
            for q, a0, a1 in parts:
                G.prism(stroke(q, a0 + 0.0022, a1 + 0.0012), 0.0008, sx * 0.0343, 'steel', 'groove', bev=0.0, name='groove')
                G.prism(stroke(q, a0, a1), 0.0008, sx * 0.0349, 'steel', 'glow', bev=0.0, name='glow')
    # ---------------- haft: octagonal steel bar, socket collar, riveted langets, band
    G.lathe([(0.0, 0.062), (0.0145, 0.062), (0.0145, -0.43), (0.0, -0.43)], 0, 0, 8, 'steel', 'haft', bev=0.0006, phase=PI / 8)
    G.lathe([(0.0172, -0.408), (0.0198, -0.402), (0.0198, -0.38), (0.0168, -0.372)], 0, 0, 8, 'steel', 'strap', bev=0.0006, phase=PI / 8)
    for sy in (-1, 1):
        G.box(0.011, 0.0026, 0.15, 0, sy * 0.0156, -0.33, 'steel', 'strap', bev=0.0006, chamfer=0.003)
        for z in (-0.27, -0.3, -0.355):
            dome(G, 0, sy * 0.0169, z, '+y' if sy > 0 else '-y', r=0.0022, h=0.0015)
    G.lathe([(0.0168, -0.332), (0.0168, -0.318)], 0, 0, 8, 'steel', 'strap', bev=0.0005, phase=PI / 8)
    for sx in (-1, 1):
        dome(G, sx * 0.0156, 0, -0.325, '+x' if sx > 0 else '-x', r=0.0022, h=0.0015)
    # ---------------- leather grip: sleeve + spiral wrap ridges, steel end rings
    G.lathe([(0.0157, -0.056), (0.0157, 0.058)], 0, 0, 16, 'steel', 'wrap', bev=0.0)
    for i in range(10):
        z = -0.049 + i * 0.0114
        t = G.torus(0.0158, 0.0026, 0, 0, z, 'z', 16, 6, 'steel', 'wrap')
        _xform_three(t, rot=(0.24, 0, 0), pivot=(0, 0, z))
    for z0, z1 in ((-0.066, -0.057), (0.057, 0.064)):
        G.lathe([(0.0172, z0), (0.0182, z0 + 0.002), (0.0182, z1 - 0.002), (0.0172, z1)], 0, 0, 8, 'steel', 'strap', bev=0.0004, phase=PI / 8)
    # ---------------- heavy faceted pommel with a short butt spike
    G.lathe([(0.0, 0.063), (0.0178, 0.063), (0.0215, 0.07), (0.0215, 0.082), (0.017, 0.088), (0.0085, 0.091), (0.0, 0.106)],
            0, 0, 8, 'steel', 'head', bev=0.0008, phase=PI / 8)
    G.empty('muzzle', 0, -0.12, HZ)
    G.empty('tip', 0, 0.13, HZ - 0.034)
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
    single = getattr(G, 'nodemap', None) is not None          # e.g. the sledge: one rigid node named after the kind
    for key, obs in G.parts.items():
        for ob in obs:
            _bevel(ob)
            ob.data.materials.clear(); ob.data.materials.append(_material(key))
            nodes.setdefault(G.kind if single else NODE.get(key, key), []).append(ob)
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


BUILD = {'karambit': karambit, 'sledge': sledge}

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for k in argv or list(BUILD):
        export(BUILD[k](), OUT)
