# GREYZONE weapon models — HD remakes (trial batch): M4A1 (rifle), G17 (pistol_g17), AWM (sniper), M7 (battle_m7).
#
# Same pipeline / space / part contract as guns.py (see the header there and gunlib.py), but modelled at a higher
# level of detail: real receiver cross-sections and widths, lofted grips / stocks, controls, pins, sights,
# clearer finish split (anodised aluminium / phosphate steel / nitride / polymer / rubber).
# NO manufacturer logos, trademarks, roll-marks or brand text anywhere on the models.
#
# guns.py imports this module and overrides its BUILD entries, so the usual command still works:
#   Blender -b --factory-startup --python tools/blender/guns.py -- rifle pistol_g17 sniper battle_m7
#
# Contract kept from the old models (src/weapons.js buildGunGLB / mountModMeshes / dressArms):
#   part nodes + pivots (body, pgrip, barrel, mdev, stock, mag, sight, slide, bolt), empties (muzzle, sight_anchor,
#   eject), rail tops, stock joint, grip tops, magazine wells, side-rail x and the overall length.
import sys, os, math
import bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *          # noqa: F401,F403
from gunlib import Gun, arc, qb, rrect, chamfer_rect, _xform_three, get_mat

PI = math.pi
HD_TEX = {'rifle': 2048, 'pistol_g17': 2048, 'sniper': 2048, 'battle_m7': 2048}      # bake size per kind
HD_JPEG = {'rifle': 72, 'pistol_g17': 78, 'sniper': 72, 'battle_m7': 72}


# ------------------------------------------------------------------ helpers
def _sg(v):
    return -1.0 if v < 0 else 1.0


def sring(w, uf, ub, n=24, p=3.0):
    """Superellipse ring in (x, u): half-width w/2, depth uf toward +u and ub toward -u."""
    out = []
    for i in range(n):
        a = 2 * PI * (i + 0.5) / n
        c, s = math.cos(a), math.sin(a)
        out.append((w / 2 * _sg(c) * abs(c) ** (2 / p), (uf if s > 0 else ub) * _sg(s) * abs(s) ** (2 / p)))
    return out


def to_part(G, ob, part, pivot=None):
    for lst in G.parts.values():
        if ob in lst:
            lst.remove(ob)
    G.parts.setdefault(part, []).append(ob)
    if pivot:
        G.pivot(part, *pivot)
    return ob


def grip_loft(G, P, tilt, stations, mat, part, n=24, p=3.0, off=0.0, name='grip', sharp=50, rotate=True):
    """Lofted grip around an axis through P=(y, z) leaning back by `tilt` (bottom toward +z).
    stations = [(v, uf, ub, w[, p])]: v = distance down the axis, uf / ub = depth to the front / back strap, w = width.
    Built upright in the local frame of P, then rotated (use rotate=False + grip_rot() to boolean in the local frame)."""
    rings = []
    for st in stations:
        v, uf, ub, w = st[:4]
        pp = st[4] if len(st) > 4 else p
        rings.append([(x, P[0] - v, P[1] - u) for x, u in sring(w + 2 * off, uf + off, ub + off, n, pp)])
    ob = G.loft(rings, mat, part, name=name, sharp=sharp)
    if rotate:
        grip_rot(ob, P, tilt)
    return ob


def grip_rot(ob, P, tilt):
    _xform_three(ob, rot=(-tilt, 0, 0), pivot=(0, P[0], P[1]))
    return ob


def grip_panels(G, P, tilt, stations, regions, mat, part, n=24, p=3.0, proud=0.0004):
    """Raised texture panels on a lofted grip: a thin shell of the grip surface, kept only inside `regions`
    (cutter objects in the grip's local frame)."""
    outer = grip_loft(G, P, tilt, stations, mat, part, n, p, off=proud, name='panel', rotate=False)
    inner = grip_loft(G, P, tilt, [(st[0] + (-0.004 if i == 0 else 0.004 if i == len(stations) - 1 else 0),) + tuple(st[1:]) for i, st in enumerate(stations)],
                      mat, None, n, p, off=-0.0007, name='inner', rotate=False)
    G.cut(outer, inner)
    G.intersect(outer, G.join_cutters(regions))
    outer['bev'] = 0.0; outer['sharp'] = 50
    grip_rot(outer, P, tilt)
    return outer


def lbox(G, P, w, h, d, x, v, u, **kw):
    """Box in a grip-local frame: v = down the axis from P, u = forward."""
    return G.box(w, h, d, x, P[0] - v, P[1] - u, **kw)


def hcut(G, ob, *cutters):
    """G.cut, but the new recess faces keep the object's own finish (not the cutter's material)."""
    import numpy as np
    G.cut(ob, *cutters)
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me)                     # the exact solver can leave loose verts / zero-area faces behind
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.to_mesh(me); bm.free()
    if len(me.materials) > 1:
        first = me.materials[0]
        me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32))
        me.materials.clear(); me.materials.append(first); me.update()
    return ob


def cutall(G, ob, cutters):
    """Boolean-cut with each cutter in turn (robust when cutters overlap each other; G.join_cutters needs disjoint ones)."""
    for c in cutters:
        hcut(G, ob, c)
    return ob


def pin(G, x, y, z, r=0.002, mat='steel2', part='body', depth=0.0009):
    """Flush cross-pin head on a side face (x sign = side)."""
    return G.screw(x, y, z, r=r, part=part, mat=mat, depth=depth)


def xcyl(G, r, l, x, y, z, seg=16, mat='steel', part='body', bev=0.0005, r2=None):
    return G.cyl(r, l, x, y, z, 'x', seg, mat, part, bev, r2=r2)


def serrate(G, ob, zs, x, y, h, depth=0.0012, w=0.0018, rake=0.0):
    """Vertical grip serrations cut into both sides of a slide at the given z positions."""
    cuts = []
    for sx in (-1, 1):
        for z in zs:
            cuts.append(G.cutter(G.box, depth * 2, h, w, sx * x, y, z, rot=(rake, 0, 0) if rake else None))
    hcut(G, ob, G.join_cutters(cuts))


def cartridge(G, x, y, z, r, case, bullet, part='mag', tilt=0.0, neck=0.8):
    """A round lying along -z (nose forward) — top of a magazine."""
    prof = [(0.0, z), (r * 0.82, z), (r * 0.82, z - 0.0008), (r, z - 0.0014), (r, z - case * 0.8), (r * neck, z - case * 0.88), (r * neck, z - case),
            (r * neck * 0.96, z - case - bullet * 0.25), (r * neck * 0.6, z - case - bullet * 0.75), (r * 0.12, z - case - bullet), (0.0, z - case - bullet)]
    i_n = 7
    a = G.lathe(prof[:i_n], x, y, 14, 'brassc', part, bev=0.0, name='case', sharp=40)
    b = G.lathe([(0.0, z - case + 0.0005)] + prof[i_n - 1:], x, y, 14, 'copper', part, bev=0.0, name='bullet', sharp=40)
    if tilt:
        for ob in (a, b):
            _xform_three(ob, rot=(tilt, 0, 0), pivot=(x, y, z))
    return a, b


# ================================================================== G17 (pistol variant)
def pistol_g17():
    """Glock 17-pattern 9 mm (5th-generation look): nitride slide with chamfered top, front + rear serrations, bull nose,
    open ejection port over the chamber hood, 3-dot sights; polymer frame with accessory rail, squared serrated trigger
    guard, straight front strap, humped back strap and pyramid texture panels; steel-lined magazine with a top round."""
    G = Gun('pistol_g17')
    K, KT = 'polyb', 'polytex'
    BY = 0.0575                                   # bore axis (muzzle empty stays near the old 0.055)
    # ---------------- slide (pivot / travel as before)
    sl = [(-0.0128, 0.0402), (0.0128, 0.0402), (0.0128, 0.0670), (0.0097, 0.0705), (-0.0097, 0.0705), (-0.0128, 0.0670)]
    slide = G.extrude(sl, 0.025, -0.163, 'nitride', 'slide', bev=0.0006, name='slide')
    cuts = [G.cutter(G.prism, [(-0.146, 0.039), (-0.166, 0.039), (-0.166, 0.0475)], 0.05, 0, 'poly'),               # relief under the muzzle
            G.cutter(G.box, 0.0185, 0.0225, 0.040, 0.01075, 0.0688, -0.047),                                      # ejection port (top + right)
            G.cutter(G.box, 0.004, 0.0036, 0.007, -0.0128, 0.0405, -0.014),                                       # slide-stop notch
            G.cutter(G.cyl, 0.0074, 0.03, 0, BY, -0.158), G.cutter(G.cyl, 0.0041, 0.02, 0, 0.0452, -0.16, seg=14)]  # muzzle + guide-rod bores
    for sx in (-1, 1):                                                                                             # bull-nose corners
        cuts.append(G.cutter(G.box, 0.012, 0.05, 0.012, sx * 0.0176, 0.055, -0.1665, rot=(0, sx * 0.6, 0)))
    cutall(G, slide, cuts)
    serrate(G, slide, [0.0185 - i * 0.0042 for i in range(8)] + [-0.116 - i * 0.0042 for i in range(5)], 0.0128, 0.0545, 0.0225, depth=0.0009)
    hood = [(-0.0098, 0.052), (0.0126, 0.052), (0.0126, 0.0668), (0.0096, 0.0701), (-0.0098, 0.0701)]
    G.extrude(hood, -0.0272, -0.0668, 'steel2', 'slide', bev=0.0005, name='hood')                                  # chamber hood in the port
    G.box(0.0005, 0.006, 0.012, 0.0125, 0.0625, -0.04, 'steel', 'slide', bev=0.0)                                  # witness mark / chamber flat
    tube(G, 0.0046, 0.0067, -0.13, -0.1646, 0, BY, 20, mat='steel2', part='slide', bev=0.0004)                     # barrel muzzle (crowned)
    G.lathe([(0.0, -0.150), (0.0036, -0.150), (0.0036, -0.1622), (0.0026, -0.1630), (0.0, -0.1630)], 0, 0.0452, 14, 'steel', 'slide', bev=0.0003)   # guide rod
    G.box(0.0014, 0.0034, 0.017, 0.0126, 0.0618, -0.0165, 'steel2', 'slide', bev=0.0004)                           # extractor
    G.box(0.0128, 0.0215, 0.0012, 0, 0.0528, 0.0252, K, 'slide', bev=0.0005, chamfer=0.0015)                       # rear cover plate
    xcyl(G, 0.0012, 0.0004, 0, 0.0, 0.0, 10, 'steel2', 'slide', 0.0)
    _xform_three(G.parts['slide'][-1], rot=(0, PI / 2, 0), pivot=(0, 0, 0)); _xform_three(G.parts['slide'][-1], loc=(0, 0.0575, 0.0259))   # striker indicator
    # sights (steel, 3 white dots)
    G.prism([(-0.1462, 0.0703), (-0.1548, 0.0703), (-0.1528, 0.0783), (-0.1462, 0.0783)], 0.0038, 0, 'steel', 'slide', bev=0.0004, seg=1, name='fsight')
    G.cyl(0.0012, 0.0005, 0, 0.0761, -0.14605, 'z', 10, 'white', 'slide', bev=0)
    rs = G.prism([(0.0212, 0.0703), (0.0065, 0.0703), (0.0085, 0.0785), (0.0212, 0.0785)], 0.0206, 0, 'steel', 'slide', bev=0.0005, seg=1, name='rsight')
    hcut(G, rs, G.cutter(G.box, 0.0044, 0.0056, 0.03, 0, 0.0765, 0.014))
    for sx in (-1, 1):
        G.cyl(0.0011, 0.0005, sx * 0.0054, 0.0756, 0.02135, 'z', 10, 'white', 'slide', bev=0)
    G.pivot('slide', 0, 0.055, -0.07)
    # ---------------- frame
    fr = [(0.0465, 0.0396), (-0.1555, 0.0396), (-0.1575, 0.0372), (-0.1575, 0.0300), (-0.1525, 0.0225), (-0.0865, 0.0225), (-0.0805, 0.0165), (-0.016, 0.0165),
          (-0.012, 0.010), (0.034, 0.010), (0.0385, 0.018)] + qb((0.0385, 0.018), (0.0388, 0.0305), (0.0478, 0.0335), 4)[1:] + [(0.0496, 0.0365)]
    frame = G.prism(fr, 0.0274, 0, K, bev=0.0026, seg=2, name='frame')
    cuts = [G.cutter(G.box, 0.05, 0.0048, 0.0054, 0, 0.0243, -0.108)]                                              # rail cross slot
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.0032, 0.0028, 0.064, sx * 0.0137, 0.0282, -0.119))                           # rail side grooves
        cuts.append(G.cutter(G.box, 0.0014, 0.0085, 0.015, sx * 0.0137, 0.0335, -0.0635))                          # take-down recess
        cuts.append(G.cutter(G.prism, [(-0.050, 0.0375), (-0.079, 0.0375), (-0.083, 0.0335), (-0.079, 0.0262), (-0.056, 0.0262)], 0.0012, sx * 0.0137, 'poly'))   # index pad
    cutall(G, frame, cuts)
    G.box(0.0292, 0.0042, 0.0075, 0, 0.0335, -0.0635, 'steel', bev=0.0005)                                         # take-down bar
    G.prism([(-0.047, 0.0376), (-0.047, 0.0346), (-0.013, 0.0346), (-0.005, 0.0356), (-0.005, 0.0392), (-0.015, 0.0392), (-0.017, 0.0376)], 0.0016, -0.0142, 'steel', bev=0.0004, seg=1, name='sstop')
    G.box(0.0026, 0.0022, 0.0085, -0.0152, 0.0388, -0.0098, 'steel', bev=0.0005)                                   # slide-stop thumb shelf
    for sx in (-1, 1):
        pin(G, sx * 0.01375, 0.0286, -0.0385, 0.0019); pin(G, sx * 0.01375, 0.0352, -0.0462, 0.0015); pin(G, sx * 0.01375, 0.0245, 0.031, 0.0017)
    # trigger guard (narrower than the frame) + trigger with safety blade
    go = [(-0.0865, 0.0225), (-0.0818, 0.006), (-0.0826, -0.006), (-0.0812, -0.0125)] + qb((-0.0812, -0.0125), (-0.0805, -0.0176), (-0.074, -0.0179), 4)[1:] + \
         [(-0.027, -0.0179)] + qb((-0.027, -0.0179), (-0.0145, -0.0176), (-0.009, -0.010), 4)[1:] + [(-0.004, 0.002), (-0.004, 0.018), (-0.03, 0.021)]
    guard = G.prism(go, 0.0158, 0, K, bev=0.0022, seg=2, name='guard')
    gi = [(-0.0768, 0.019), (-0.0778, -0.010)] + qb((-0.0778, -0.010), (-0.0775, -0.0139), (-0.072, -0.0141), 4)[1:] + [(-0.029, -0.0141)] + \
         qb((-0.029, -0.0141), (-0.019, -0.0139), (-0.0142, -0.006), 4)[1:] + [(-0.0118, 0.004), (-0.0122, 0.019)]
    cuts = [G.cutter(G.prism, gi, 0.04, 0, 'poly')]
    for i in range(5):                                                                                              # serrated guard front
        cuts.append(G.cutter(G.box, 0.03, 0.0012, 0.002, 0, 0.004 - i * 0.0036, -0.0826))
    cutall(G, guard, cuts)
    trig = qb((-0.0405, 0.019), (-0.046, 0.006), (-0.0385, -0.0055), 5) + qb((-0.0345, -0.0058), (-0.040, 0.006), (-0.0335, 0.019), 5)
    G.prism(trig, 0.0066, 0, K, bev=0.0012, seg=2, name='trigger')
    G.prism(qb((-0.0425, 0.012), (-0.0455, 0.004), (-0.0398, -0.0035), 3) + [(-0.0388, -0.003), (-0.041, 0.012)], 0.0022, 0, K, bev=0.0003, seg=1, name='tsafety')
    # ---------------- grip (lofted around the magazine axis) with texture panels
    P, TILT = (0.015, 0.012), 0.38
    st = [(-0.0086, 0.0240, 0.0220, 0.0270), (0.0054, 0.0236, 0.0220, 0.0286), (0.0174, 0.0226, 0.0216, 0.0292), (0.0354, 0.0226, 0.0226, 0.0297),
          (0.0554, 0.0226, 0.0246, 0.0301), (0.0714, 0.0226, 0.0263, 0.0302), (0.0854, 0.0227, 0.0260, 0.0300), (0.0934, 0.0232, 0.0262, 0.0302), (0.0954, 0.0228, 0.0258, 0.0296)]
    grip = grip_loft(G, P, TILT, st, K, 'body', n=28, p=3.4, rotate=False)
    cutall(G, grip, [lbox(G, P, 0.0228, 0.03, 0.0345, 0, 0.0954, 0.0, part=None, bev=0.0),                           # magazine well mouth
                     G.cutter(G.cyl, 0.0085, 0.02, 0, P[0] - 0.0975, P[1] - 0.0236, 'z', 16)])                        # front half-moon relief
    grip['bev'] = 0.0008; grip['seg'] = 1; grip['sharp'] = 50
    grip_rot(grip, P, TILT)
    side = G.cutter(G.prism, [(P[1] - 0.001 + u, P[0] - 0.0515 + v) for u, v in rrect(0.031, 0.071, 0.006, 4)], 0.06, 0, 'poly')
    front = lbox(G, P, 0.0215, 0.064, 0.02, 0, 0.052, 0.029, part=None, bev=0.0)
    back = lbox(G, P, 0.0215, 0.068, 0.02, 0, 0.052, -0.031, part=None, bev=0.0)
    grip_panels(G, P, TILT, st, [side, front, back], KT, 'body', n=28, p=3.4)
    mc = lbox(G, P, 0.0036, 0.0075, 0.0095, -0.0149, 0.009, 0.0165, mat=K, bev=0.0012)                               # magazine catch
    grip_rot(mc, P, TILT)
    # ---------------- magazine (pivot = well axis at the frame, as before)
    mg = []
    body = G.loft([[(x, P[0] - v, P[1] - 0.0005 + z) for x, z in rrect(w, d, 0.0042, 3)] for v, w, d in ((0.0955, 0.0212, 0.0318), (0.0, 0.0212, 0.0318), (-0.004, 0.0205, 0.0312))],
                  'polyb', 'mag', name='magbody', sharp=50); body['bev'] = 0.0006
    mg.append(body)
    lips = G.loft([[(x, P[0] - v, P[1] - 0.0005 + z) for x, z in rrect(w, d, 0.003, 3)] for v, w, d in ((-0.004, 0.0205, 0.0312), (-0.0085, 0.0135, 0.0305), (-0.0095, 0.0125, 0.030))],
                  'steel2', 'mag', name='lips', sharp=50)
    hcut(G, lips, lbox(G, P, 0.0095, 0.012, 0.04, 0, -0.008, 0.004, part=None, bev=0.0))
    mg.append(lips)
    for i in range(4):                                                                                              # witness holes (rear)
        mg.append(lbox(G, P, 0.004, 0.0032, 0.0008, 0, 0.02 + i * 0.015, -0.0162, mat='steel', part='mag', bev=0.0))
    bp = G.prism([(P[1] - 0.0215, P[0] - 0.0958), (P[1] - 0.0228, P[0] - 0.0985), (P[1] - 0.0222, P[0] - 0.1022), (P[1] + 0.0188, P[0] - 0.1022), (P[1] + 0.0196, P[0] - 0.0985), (P[1] + 0.0186, P[0] - 0.0958)],
                 0.0262, 0, K, 'mag', bev=0.0016, seg=2, name='baseplate')
    mg.append(bp)
    mg += list(cartridge(G, 0, P[0] + 0.0052, P[1] + 0.011, 0.0048, 0.0185, 0.011, tilt=0.0, neck=0.93))
    mg.append(lbox(G, P, 0.012, 0.004, 0.024, 0, -0.001, 0.0, mat='polyb', part='mag', bev=0.0005))                  # follower
    for ob in mg:
        grip_rot(ob, P, TILT)
    G.pivot('mag', 0, P[0], P[1])
    G.empty('muzzle', 0, BY, -0.166)
    G.empty('sight_anchor', 0, 0.078, -0.1)
    G.empty('eject', 0.02, 0.063, -0.05)
    return G


# ================================================================== shared AR-pattern pieces
def rail_panel(G, side, z0, z1, by, r_s, mat='polyrib', part='body', w=0.0262):
    """Ribbed polymer rail cover clipped over a quad-rail face. side: 'T' / 'L' / 'R' / 'B'; r_s = rail surface distance from the bore."""
    obs = [G.box(w, 0.0072, abs(z1 - z0), 0, by + r_s - 0.0012, (z0 + z1) / 2, mat, part, bev=0.0012, chamfer=0.0022)]
    n = int(abs(z1 - z0) / 0.0078)
    zs = max(z0, z1) - (abs(z1 - z0) - (n - 1) * 0.0078) / 2
    for i in range(n):
        obs.append(G.box(w - 0.004, 0.0014, 0.0036, 0, by + r_s + 0.0028, zs - i * 0.0078, mat, part, bev=0.0, chamfer=0.0006))
    a = {'T': 0, 'L': PI / 2, 'R': -PI / 2, 'B': PI}[side]
    if a:
        for ob in obs:
            _xform_three(ob, rot=(0, 0, a), pivot=(0, by, 0))
    return obs


def birdcage(G, z0, r, length, y, angles=(90, 30, 150, -20, 200), mat='park'):
    """A2-style compensator: slotted on top / sides, solid underneath, wrench flats, crush washer."""
    z1 = z0 - length
    prof = [(0.0, z0), (r * 0.78, z0), (r * 0.78, z0 - 0.004), (r, z0 - 0.007), (r, z1 + 0.004), (r * 0.93, z1), (r * 0.6, z1), (r * 0.6, z1 + 0.014), (0.0, z1 + 0.014)]
    ob = G.lathe(prof, 0, y, 28, mat, 'body', bev=0.0004, name='hider')
    cuts = [G.cutter(G.cyl, r * 0.6, length * 0.6, 0, y, z0 - 0.016 - length * 0.3, seg=20)]
    for a in angles:
        c = G.cutter(G.box, 0.0034, r * 1.2, length * 0.52, 0, r, 0)
        _xform_three(c, rot=(0, 0, math.radians(a) - PI / 2), pivot=(0, 0, 0))
        _xform_three(c, loc=(0, y, z0 - 0.014 - length * 0.33))
        cuts.append(c)
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.004, r * 3, 0.0075, sx * (r * 0.93 + 0.002), y, z0 - 0.0085))
    cutall(G, ob, cuts)
    ob['seg'] = 1
    G.lathe([(r * 0.55, z0 + 0.0032), (r * 0.9, z0 + 0.0032), (r * 0.9, z0), (r * 0.55, z0)], 0, y, 20, 'steel2', 'body', bev=0.0, closed=True, name='washer')
    return ob, G.parts['body'][-1]


def stanag(G, zc, y_top, y_bend, y_bot, sweep, width, depth, mat, part='mag', round_r=0.0047):
    """30-rd aluminium magazine: straight top, curved lower body (lofted along an arc), pressed ribs, floor plate, top round."""
    drop = y_bend - y_bot
    th = 2 * math.atan2(sweep, drop)
    R = drop / math.sin(th)
    path = [(zc, y_top, 0.0), (zc, y_bend, 0.0)]
    N = 7
    for i in range(1, N + 1):
        f = th * i / N
        path.append((zc - R + R * math.cos(f), y_bend - R * math.sin(f), f))

    def ring(pt, pts):
        z, y, f = pt
        return [(x, y - u * math.sin(f), z + u * math.cos(f)) for x, u in pts]
    body = G.loft([ring(pt, rrect(width, depth, 0.0032, 3)) for pt in path], mat, part, name='magbody', sharp=50)
    body['bev'] = 0.0005
    for u0, u1, i0 in ((-depth * 0.36, -depth * 0.2, 1), (-depth * 0.08, depth * 0.24, 1), (depth * 0.34, depth * 0.42, 0)):       # pressed ribs
        pts = [(-width / 2 - 0.0007, u0), (width / 2 + 0.0007, u0), (width / 2 + 0.0007, u1), (-width / 2 - 0.0007, u1)]
        pp = path[i0:]
        pp = [(pp[0][0], pp[0][1] - 0.01, pp[0][2])] + pp[1:-1] + [(pp[-1][0] + 0.004 * math.sin(pp[-1][2]), pp[-1][1] + 0.004 * math.cos(pp[-1][2]), pp[-1][2])]
        rb = G.loft([ring(pt, pts) for pt in pp], mat, part, name='rib', sharp=50); rb['bev'] = 0.0005
    z, y, f = path[-1]
    fp = G.box(width + 0.003, 0.0052, depth + 0.005, 0, y - 0.0012, z, mat, part, bev=0.0012)                        # floor plate
    tab = G.box(width * 0.5, 0.002, 0.012, 0, y - 0.0046, z + 0.004, mat, part, bev=0.0006)
    for ob in (fp, tab):
        _xform_three(ob, rot=(f, 0, 0), pivot=(0, y, z))
    lips = G.box(width - 0.001, 0.005, depth * 0.72, 0, y_top + 0.0015, zc + depth * 0.12, mat, part, bev=0.0006)     # feed lips
    hcut(G, lips, G.cutter(G.box, width * 0.5, 0.02, depth, 0, y_top + 0.004, zc))
    cartridge(G, width * 0.12, y_top + 0.0035, zc + depth * 0.44, round_r, depth * 0.62, depth * 0.3, part=part, neck=0.66)
    return body


def keyhole(R, yc, ybot, hw, n=12, ch=0.003):
    """Stock-sleeve cross-section (x, y): round top of radius R about (0, yc), flat-ish sides down to ybot (half-width hw)."""
    pts = [(R * math.cos(PI * i / n), yc + R * math.sin(PI * i / n)) for i in range(n + 1)]
    return pts + [(-hw, ybot + ch), (-hw + ch, ybot), (hw - ch, ybot), (hw, ybot + ch)]


def red_dot_hd(G, y_axis, z_front, z_back, rail_top, part='sight', mat='anod'):
    """30 mm tube reflex sight on a ring mount: knurled bezels and turret caps, battery cap, clamp knob on the left."""
    R, Ri = 0.0185, 0.0153
    zc = (z_front + z_back) / 2
    tube(G, Ri, R, z_back, z_front, 0, y_axis, 32, mat=mat, part=part, bev=0.0005)
    for z0, z1 in ((z_front + 0.009, z_front - 0.003), (z_back + 0.003, z_back - 0.008)):                            # knurled bezels
        n = 6
        prof = [(Ri + 0.0006, z0)] + [(R + (0.0016 if k % 2 == 0 else 0.0009), z0 + (z1 - z0) * k / n) for k in range(n + 1)] + [(Ri + 0.0006, z1)]
        G.lathe(prof, 0, y_axis, 32, mat, part, bev=0.0, closed=True, name='bezel', sharp=50)
    G.cyl(Ri + 0.0003, 0.001, 0, y_axis, z_front + 0.008, 'z', 28, mat='glass', part=part, bev=0)
    cap = [(0.0, 0.0), (0.0078, 0.0), (0.0078, 0.004), (0.0084, 0.0045), (0.0084, 0.0095), (0.0072, 0.011), (0.0, 0.011)]
    for rot, loc in (((-PI / 2, 0, 0), (0, y_axis + R - 0.001, zc)), ((0, PI / 2, 0), (R - 0.001, y_axis, zc))):       # elevation / windage caps
        c = G.lathe(cap, 0, 0, 18, mat, part, bev=0.0004, name='cap')
        _xform_three(c, rot=rot, pivot=(0, 0, 0)); _xform_three(c, loc=loc)
    b = G.lathe([(0.0, 0.0), (0.0066, 0.0), (0.0066, 0.016), (0.0074, 0.0165), (0.0074, 0.021), (0.0062, 0.0225), (0.0, 0.0225)], 0, 0, 16, mat, part, bev=0.0004, name='batt')
    _xform_three(b, rot=(0, PI / 2, 0), pivot=(0, 0, 0)); _xform_three(b, rot=(0, 0, -0.75), pivot=(0, 0, 0)); _xform_three(b, loc=(0.011, y_axis - 0.011, z_front + 0.022))
    # ring mount + base clamp
    tube(G, R - 0.0002, R + 0.0034, zc + 0.0095, zc - 0.0095, 0, y_axis, 32, mat='anod', part=part, bev=0.0006)
    hb = y_axis - R - rail_top
    G.prism([(zc + 0.014, rail_top + 0.006), (zc - 0.014, rail_top + 0.006), (zc - 0.0095, y_axis - R + 0.004), (zc + 0.0095, y_axis - R + 0.004)], 0.017, 0, 'anod', part, bev=0.0012, name='stem')
    G.box(0.031, 0.0085, 0.036, 0, rail_top + 0.0022, zc, 'anod', part, bev=0.0012, chamfer=0.0025)
    k = G.lathe([(0.0, 0.0), (0.0035, 0.0), (0.0035, 0.003), (0.0078, 0.003), (0.0082, 0.0038), (0.0082, 0.0092), (0.0074, 0.0102), (0.0, 0.0102)], 0, 0, 12, 'park', part, bev=0.0, name='knob', sharp=25)
    _xform_three(k, rot=(0, -PI / 2, 0), pivot=(0, 0, 0)); _xform_three(k, loc=(-0.0152, rail_top + 0.0025, zc))
    for sx in (-1, 1):
        G.screw(sx * 0.0086, y_axis + R + 0.0034, zc, r=0.002, axis='y', part=part)
    G.cyl(0.0014, 0.0008, 0, y_axis, z_front + 0.016, 'z', 10, mat='dot', part=part, bev=0)


# ================================================================== M4A1 (rifle)
def rifle():
    """M4A1 carbine: flat-top upper with real cross-section (round body, rail shelf), open dust cover over the bolt
    carrier, brass deflector, forward assist, charging handle with latch; narrow lower with stepped magazine well,
    bolt catch, selector, fenced magazine button, pins and a flat trigger guard; quad-rail handguard with vent holes
    and ribbed rail covers; A-frame front sight base, stepped barrel, birdcage compensator; 6-position stock on a
    receiver extension with castle nut; 30-rd aluminium magazine with a top round; tube red dot on a ring mount."""
    G = Gun('rifle')
    A, PK, PB = 'anod', 'park', 'polyb'
    BY, SPL, RT = 0.058, 0.040, 0.094               # bore axis, upper/lower split, rail top
    # ---------------- upper receiver
    up = [(-0.0155, SPL), (0.0155, SPL), (0.0168, 0.046), (0.0176, 0.052), (0.0176, 0.064), (0.0166, 0.070), (0.0128, 0.0768), (0.0115, 0.0795), (0.0115, 0.0856),
          (-0.0115, 0.0856), (-0.0115, 0.0795), (-0.0128, 0.0768), (-0.0166, 0.070), (-0.0176, 0.064), (-0.0176, 0.052), (-0.0168, 0.046)]
    upper = G.extrude(up, 0.052, -0.19, A, bev=0.0007, name='upper')
    hcut(G, upper, G.cutter(G.box, 0.012, 0.014, 0.062, 0.014, 0.0585, -0.053))                                       # ejection port
    G.cyl(0.0126, 0.07, 0, BY, -0.053, 'z', 24, 'bcg', bev=0.0004)                                                   # bolt carrier
    G.box(0.0016, 0.0146, 0.063, 0.0199, 0.0438, -0.053, A, bev=0.0004, rot=(0, 0, -0.26))                          # open dust cover
    G.box(0.0022, 0.004, 0.012, 0.0222, 0.0405, -0.053, A, bev=0.0005, rot=(0, 0, -0.26))                           # cover latch
    G.cyl(0.0017, 0.078, 0.0181, 0.0502, -0.053, 'z', 10, 'steel')                                                   # hinge pin
    G.prism([(-0.019, 0.0495), (-0.019, 0.0675), (-0.012, 0.069), (0.002, 0.0655), (0.006, 0.0515)], 0.0075, 0.0183, A, bev=0.0016, name='deflector')
    FA = dict(rot=(0, 0.17, 0), pivot=(0.0186, 0.0668, 0.004))
    G.lathe([(0.0, 0.004), (0.0073, 0.004), (0.0073, 0.038), (0.0, 0.038)], 0.0186, 0.0668, 18, A, bev=0.0006, name='fa', **FA)   # forward-assist housing
    G.lathe([(0.0, 0.036), (0.0054, 0.036), (0.0054, 0.045), (0.0068, 0.0455), (0.0068, 0.050), (0.0058, 0.051), (0.0, 0.051)], 0.0186, 0.0668, 16, PK, bev=0.0003, name='fabtn', **FA)
    G.box(0.020, 0.0064, 0.0145, 0, 0.0822, 0.0595, A, bev=0.0008)                                                  # charging handle
    G.box(0.045, 0.0062, 0.0085, 0, 0.0822, 0.0655, A, bev=0.001, chamfer=0.0022)
    G.box(0.0125, 0.0045, 0.0125, -0.0175, 0.0822, 0.0600, PK, bev=0.0008)                                           # latch
    G.rail(0, RT, 0.05, -0.189, mat=A)
    # ---------------- lower receiver
    G.lathe([(0.0, 0.052), (0.0188, 0.052), (0.0188, 0.070), (0.0, 0.070)], 0, 0.056, 28, A, bev=0.0007, name='tower')   # receiver-extension ring
    lr = [(0.070, SPL), (-0.100, SPL), (-0.100, 0.012), (0.060, 0.012)] + qb((0.060, 0.012), (0.0725, 0.014), (0.0715, 0.030), 4)[1:]
    G.prism(lr, 0.0285, 0, A, bev=0.0011, name='lower')
    mw = [(-0.096, SPL), (-0.186, SPL), (-0.1895, 0.036), (-0.1885, 0.030), (-0.181, 0.0245), (-0.172, 0.0235), (-0.1675, -0.0125), (-0.1635, -0.0148),
          (-0.101, -0.0105), (-0.096, -0.006), (-0.096, 0.012)]
    well = G.prism(mw, 0.0325, 0, A, bev=0.0011, name='magwell')
    hcut(G, well, G.cutter(G.box, 0.0245, 0.09, 0.063, 0, 0.002, -0.131))
    tg = [(-0.098, -0.0075), (-0.004, -0.0105), (0.010, -0.0075), (0.0155, 0.004), (0.016, 0.013), (0.0195, 0.013), (0.019, 0.003), (0.0125, -0.0105), (-0.004, -0.0138), (-0.098, -0.0108)]
    G.prism(tg, 0.0118, 0, A, bev=0.0007, name='guard')
    G.prism(qb((-0.0405, 0.013), (-0.0465, 0.002), (-0.0385, -0.0062), 5) + qb((-0.0352, -0.006), (-0.0405, 0.002), (-0.0340, 0.013), 5), 0.0062, 0, PK, bev=0.001, seg=2, name='trigger')
    # controls (left: bolt catch, selector, magazine catch — the side the player sees)
    G.prism([(-0.094, 0.0525), (-0.108, 0.0525), (-0.1095, 0.041), (-0.1055, 0.031), (-0.0975, 0.031), (-0.093, 0.041)], 0.0032, -0.0178, PK, bev=0.0008, name='boltcatch')
    for i in range(4):
        G.box(0.0012, 0.0012, 0.011, -0.0198, 0.0500 - i * 0.0026, -0.101, PK, bev=0.0)
    xcyl(G, 0.0054, 0.0026, -0.0153, 0.0275, 0.0225, 16, PK)
    G.box(0.0032, 0.0056, 0.0215, -0.0172, 0.0275, 0.0125, PK, bev=0.001, chamfer=0.0012)                            # selector lever (SAFE, forward)
    xcyl(G, 0.0042, 0.002, 0.0150, 0.0275, 0.0225, 14, PK)
    G.box(0.0016, 0.015, 0.0062, -0.0167, 0.0255, -0.1185, PK, bev=0.0005)
    G.box(0.0042, 0.0078, 0.0112, 0.0163, 0.0238, -0.0905, PK, bev=0.0008, chamfer=0.001)                            # magazine button + fence
    G.prism([(-0.083, 0.0178), (-0.0995, 0.0178), (-0.0995, 0.0148), (-0.083, 0.0148)], 0.0042, 0.0158, A, bev=0.0008, name='fence')
    for sx in (-1, 1):
        pin(G, sx * 0.01635, 0.0325, -0.1805, 0.0034, PK); pin(G, sx * 0.01435, 0.0325, 0.047, 0.0034, PK)
        pin(G, sx * 0.01435, 0.0215, -0.043, 0.0019); pin(G, sx * 0.01435, 0.0285, -0.021, 0.0019)
        pin(G, sx * 0.0062, 0.009, 0.0165, 0.0013)
    # ---------------- pistol grip (A2 pattern, lofted)
    P, TILT = (0.014, 0.039), 0.32
    st = [(-0.006, 0.0190, 0.0180, 0.0260), (0.004, 0.0185, 0.0180, 0.0275), (0.017, 0.0176, 0.0185, 0.0290), (0.0275, 0.0208, 0.0190, 0.0296), (0.038, 0.0176, 0.0196, 0.0296),
          (0.060, 0.0176, 0.0206, 0.0296), (0.080, 0.0180, 0.0210, 0.0290), (0.090, 0.0184, 0.0206, 0.0286), (0.093, 0.0172, 0.0192, 0.0272)]
    grip_loft(G, P, TILT, st, PB, 'pgrip', n=24, p=3.0)
    side = G.cutter(G.prism, [(P[1] + 0.001 + u, P[0] - 0.052 + v) for u, v in rrect(0.025, 0.064, 0.005, 4)], 0.06, 0, 'poly')
    back = lbox(G, P, 0.019, 0.07, 0.02, 0, 0.05, -0.0265, part=None, bev=0.0)
    grip_panels(G, P, TILT, st, [side, back], 'polytex', 'pgrip', n=24, p=3.0)
    G.pivot('pgrip', 0, P[0], P[1])
    # ---------------- quad-rail handguard, delta ring, rail covers
    hg = G.extrude(chamfer_rect(0.05, 0.055, 0.0105, 0, BY), -0.206, -0.432, A, bev=0.0009, name='quad')
    holes = []
    for a in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4):
        for i in range(7):
            c = G.cutter(G.cyl, 0.0037, 0.02, 0.028, BY, -0.229 - i * 0.03, 'x', 10)
            _xform_three(c, rot=(0, 0, a), pivot=(0, BY, 0))
            holes.append(c)
    cutall(G, hg, [G.cutter(G.cyl, 0.0188, 0.3, 0, BY, -0.32, seg=24), G.join_cutters(holes)])
    hg['seg'] = 1; hg['bev'] = 0.0006
    G.rail(0, RT, -0.2, -0.431, mat=A)
    last_rail = G.rail(-0.025, BY, -0.302, -0.431, side='L', mat=A)
    last_rail['bev'] = 0.0
    G.rail(0, BY - 0.0275, -0.2, -0.431, side='B', mat=A)['bev'] = 0.0
    rail_panel(G, 'R', -0.214, -0.424, BY, 0.034)
    rail_panel(G, 'L', -0.214, -0.300, BY, 0.034)
    G.lathe([(0.0, -0.188), (0.0226, -0.188), (0.0236, -0.1915), (0.0229, -0.195), (0.0236, -0.1985), (0.0206, -0.207), (0.0, -0.207)], 0, BY, 28, A, bev=0.0005, name='delta')
    G.lathe([(0.0105, -0.431), (0.0262, -0.431), (0.0262, -0.4345), (0.0105, -0.4345)], 0, BY, 3, PK, bev=0.0006, closed=True, phase=PI / 2, name='hgcap')
    # ---------------- barrel, front sight base, compensator
    to_part(G, G.lathe([(0.0098, -0.19), (0.0098, -0.438), (0.0093, -0.44), (0.0093, -0.492), (0.0080, -0.496), (0.0080, -0.538), (0.0093, -0.542), (0.0093, -0.598),
                        (0.0076, -0.600), (0.0076, -0.612)], 0, BY, 24, PK, bev=0.0004, name='barrel'), 'barrel', (0, BY, -0.48))
    for z0, z1 in ((-0.441, -0.4505), (-0.4675, -0.477)):
        G.lathe([(0.0, z0), (0.0134, z0), (0.0134, z1), (0.0, z1)], 0, BY, 24, PK, bev=0.0006, name='band')
    fsb = G.prism([(-0.441, BY + 0.006), (-0.477, BY + 0.006), (-0.4745, 0.086), (-0.468, 0.105), (-0.4655, 0.112), (-0.4525, 0.112), (-0.450, 0.105), (-0.4435, 0.086)], 0.0125, 0, PK, bev=0.0008, name='fsb')
    cutall(G, fsb, [G.cutter(G.prism, [(-0.4485, 0.0715), (-0.4695, 0.0715), (-0.4645, 0.095), (-0.4535, 0.095)], 0.04, 0, 'poly'),
                    G.cutter(G.box, 0.0082, 0.02, 0.0076, 0, 0.1125, -0.459)])
    G.box(0.0125, 0.013, 0.036, 0, BY - 0.0135, -0.459, PK, bev=0.0008)
    G.box(0.0082, 0.0062, 0.021, 0, BY - 0.0225, -0.4675, PK, bev=0.0008)                                            # bayonet lug
    G.torus(0.0062, 0.0014, 0, BY - 0.0255, -0.4465, axis='x', seg=14, seg2=6, mat=PK)                                # sling swivel
    for sx in (-1, 1):
        G.prism([(-0.4535, 0.108), (-0.4645, 0.108), (-0.4635, 0.1195), (-0.4545, 0.1195)], 0.0022, sx * 0.0052, PK, bev=0.0004, seg=1, name='ear')
        pin(G, sx * 0.00635, BY - 0.0125, -0.4465, 0.0015); pin(G, sx * 0.00635, BY - 0.0125, -0.4715, 0.0015)
    G.cyl(0.0013, 0.0085, 0, 0.1145, -0.459, 'y', 8, 'steel')                                                         # front post
    G.cyl(0.0028, 0.018, 0, BY + 0.0205, -0.438, 'z', 10, 'steel2')                                                   # gas tube
    hd, ws = birdcage(G, -0.606, 0.011, 0.064, BY)
    to_part(G, hd, 'mdev', (0, BY, -0.606)); to_part(G, ws, 'mdev')
    # ---------------- folded rear back-up sight (stays with any optic)
    G.box(0.0225, 0.0052, 0.034, 0, RT + 0.0012, 0.030, A, bev=0.0008, chamfer=0.0012)
    G.prism([(0.045, RT + 0.0035), (0.016, RT + 0.0035), (0.013, RT + 0.0062), (0.013, RT + 0.0098), (0.043, RT + 0.0098), (0.045, RT + 0.0075)], 0.0165, 0, PK, bev=0.0008, name='buis')
    xcyl(G, 0.0046, 0.0052, -0.0138, RT + 0.0052, 0.041, 12, PK)
    xcyl(G, 0.0034, 0.0036, 0.0128, RT + 0.0052, 0.041, 12, PK)
    # ---------------- receiver extension + 6-position stock
    G.box(0.030, 0.037, 0.004, 0, 0.0505, 0.072, PK, 'stock', bev=0.0008, chamfer=0.004)                             # end plate
    cn = G.lathe([(0.0, 0.074), (0.0174, 0.074), (0.0174, 0.0845), (0.0, 0.0845)], 0, 0.056, 24, PK, 'stock', bev=0.0004, segb=1, name='castle')
    cs = []
    for i in range(6):
        c = G.cutter(G.box, 0.005, 0.006, 0.006, 0, 0.0174, 0.0835)
        _xform_three(c, rot=(0, 0, i * PI / 3), pivot=(0, 0, 0)); _xform_three(c, loc=(0, 0.056, 0))
        cs.append(c)
    hcut(G, cn, G.join_cutters(cs))
    G.lathe([(0.0, 0.0845), (0.0146, 0.0845), (0.0146, 0.262), (0.0132, 0.2635), (0.0, 0.2635)], 0, 0.056, 24, A, 'stock', bev=0.0005, name='tube')
    rib = G.box(0.0085, 0.0085, 0.172, 0, 0.0385, 0.174, A, 'stock', bev=0.0005, seg=1)
    hcut(G, rib, G.join_cutters([G.cutter(G.cyl, 0.0026, 0.02, 0, 0.036, 0.098 + i * 0.0135, 'y', 10) for i in range(3)]))
    secs = [(0.128, 0.0196, 0.0305, 0.0118), (0.134, 0.0206, 0.0285, 0.0124), (0.20, 0.0206, 0.0065, 0.0118), (0.285, 0.0206, -0.0215, 0.0126),
            (0.312, 0.0206, -0.0305, 0.0150), (0.325, 0.0202, -0.0345, 0.0165)]
    sb = G.loftz([(z, keyhole(R, 0.0562, yb, hw)) for z, R, yb, hw in secs], PB, 'stock', name='m4stock', sharp=40)
    sb['bev'] = 0.0008
    cuts = [G.cutter(G.prism, [(0.192, 0.0300), (0.286, 0.0300), (0.286, -0.0030), (0.214, 0.0185)], 0.06, 0, 'poly'),       # lightening window
            G.cutter(G.prism, [(0.300 + u, -0.0225 + v) for u, v in rrect(0.019, 0.0062, 0.003, 3)], 0.06, 0, 'poly'),        # sling slot
            G.cutter(G.cyl, 0.0149, 0.3, 0, 0.056, 0.2, seg=24)]
    for sx in (-1, 1):
        for i in range(5):
            cuts.append(G.cutter(G.box, 0.004, 0.0165, 0.027, sx * 0.0215, 0.0535, 0.156 + i * 0.034))               # side pockets
    cutall(G, sb, cuts)
    G.prism([(0.134, 0.0288), (0.168, 0.0178), (0.169, 0.0128), (0.165, 0.0112), (0.134, 0.0216)], 0.0125, 0, PB, 'stock', bev=0.0012, name='latch')
    bp = G.prism([(0.323, 0.0775), (0.3365, 0.0760), (0.3385, -0.0345), (0.323, -0.0372)], 0.0352, 0, PB, 'stock', bev=0.002, seg=1, name='butt')
    hcut(G, bp, G.join_cutters([G.cutter(G.box, 0.05, 0.0022, 0.003, 0, 0.066 - i * 0.0085, 0.3385) for i in range(12)]))
    # ---------------- 30-rd aluminium magazine
    stanag(G, -0.131, 0.030, -0.030, -0.142, 0.02, 0.0225, 0.059, 'magalu')
    G.pivot('mag', 0, 0.0, -0.13)
    # ---------------- sight + anchors
    red_dot_hd(G, 0.125, -0.105, -0.045, RT)
    G.empty('muzzle', 0, BY, -0.67)
    G.empty('sight_anchor', 0, 0.125, -0.07)
    G.empty('eject', 0.03, 0.062, -0.05)
    return G



# ================================================================== AWM (sniper)
def fluted_barrel(G, z0, z1, r0, r1, y, n=6, mat='park', taper=0.12):
    br = G.lathe([(r0, z0), (r0, z0 - 0.05), (r1, z0 - taper), (r1, z1 + 0.03), (r1 - 0.0012, z1 + 0.028), (r1 - 0.0012, z1)], 0, y, 24, mat, bev=0.0004, name='barrel')
    zc, L = (z0 - taper - 0.03 + z1 + 0.06) / 2, (z0 - taper - 0.03) - (z1 + 0.06)
    fl = []
    for i in range(n):
        c = G.cutter(G.box, 0.0046, 0.006, L, 0, r1 + 0.0012, zc, chamfer=0.0015)
        _xform_three(c, rot=(0, 0, (i + 0.5) * 2 * PI / n), pivot=(0, 0, zc))
        _xform_three(c, loc=(0, y, 0))
        fl.append(c)
    hcut(G, br, G.join_cutters(fl))
    br['seg'] = 1
    return br


def tank_brake(G, z0, z1, r, y, mat='park'):
    """Two-chamber magnum brake: flat-sided body, big side ports, top vents."""
    L = z0 - z1
    b = G.lathe([(0.0, z0), (r * 0.72, z0), (r * 0.78, z0 - 0.006), (r, z0 - 0.012), (r, z1 + 0.003), (r * 0.9, z1), (0.0, z1)], 0, y, 28, mat, bev=0.0005, name='brake')
    cuts = [G.cutter(G.cyl, r * 0.42, L * 1.5, 0, y, (z0 + z1) / 2, seg=16)]
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.006, r * 3, L - 0.018, sx * (r * 0.86 + 0.003), y, z0 - 0.012 - (L - 0.015) / 2))      # side flats
    for zc in (z0 - 0.012 - (L - 0.012) * 0.27, z0 - 0.012 - (L - 0.012) * 0.72):
        cuts.append(G.cutter(G.box, r * 3, r * 0.95, (L - 0.012) * 0.3, 0, y, zc))                                          # chambers
        cuts.append(G.cutter(G.cyl, 0.0026, r * 1.5, 0, y + r * 0.6, zc, 'y', 10))
    cutall(G, b, cuts)
    b['seg'] = 1
    return b


def bipod_hd(G, z_base, y_base, length, spread=0.017):
    """Folded-forward bipod on a spigot yoke: telescoping legs, lock collars, rubber feet."""
    G.box(0.040, 0.013, 0.026, 0, y_base - 0.0055, z_base, 'anod', bev=0.0012, chamfer=0.003)
    G.cyl(0.0048, 0.046, 0, y_base - 0.008, z_base + 0.004, 'x', 12, 'park')
    for sx in (-1, 1):
        x = sx * spread
        G.lathe([(0.0, z_base - 0.004), (0.006, z_base - 0.004), (0.006, z_base - length * 0.56), (0.0, z_base - length * 0.56)], x, y_base - 0.011, 12, 'anod', bev=0.0004, name='leg')
        G.lathe([(0.0, z_base - length * 0.54), (0.0072, z_base - length * 0.54), (0.0072, z_base - length * 0.62), (0.0, z_base - length * 0.62)], x, y_base - 0.011, 10, 'park', bev=0.0004, name='collar', sharp=25)
        G.lathe([(0.0, z_base - length * 0.6), (0.0046, z_base - length * 0.6), (0.0046, z_base - length), (0.0, z_base - length)], x, y_base - 0.011, 10, 'steel2', bev=0.0003, name='leg2')
        G.box(0.0105, 0.0125, 0.015, x, y_base - 0.011, z_base - length - 0.005, 'rubber', bev=0.0022)
        G.cyl(0.0018, 0.03, x + sx * 0.0062, y_base - 0.011, z_base - 0.03, 'z', 6, 'steel')                               # return spring


def sniper():
    """AWM-pattern .338 bolt action: olive polymer stock sides bolted to a chassis, thumbhole butt with adjustable
    cheekpiece, spacers and rubber pad; flat-sided round-top action with a long rail, open ejection port over a real
    bolt body (moves with the handle), big ball bolt knob; heavy fluted barrel, two-chamber brake; steel 5-rd magazine
    with a top round; folded bipod; tactical scope."""
    G = Gun('sniper')
    O, OG, PK, A = 'awgreen', 'awgrip', 'park', 'anod'
    BY = 0.05
    # ---------------- action
    sec = [(-0.0180, 0.034), (0.0180, 0.034), (0.0188, 0.047)] + [(0.0195 * math.cos(a), BY + 0.0195 * math.sin(a)) for a in [PI * k / 12 for k in range(0, 13)]] + [(-0.0188, 0.047)]
    act = G.extrude(sec, 0.066, -0.18, PK, bev=0.0007, name='action')
    cutall(G, act, [G.cutter(G.box, 0.03, 0.0152, 0.09, 0.0185, 0.0572, -0.03),                                     # ejection port (right)
                    G.cutter(G.cyl, 0.0112, 0.2, 0, BY, 0.0, seg=20)])                                               # bolt raceway
    G.lathe([(0.0, -0.18), (0.0186, -0.18), (0.0186, -0.186), (0.0172, -0.188), (0.0172, -0.196), (0.0, -0.196)], 0, BY, 28, PK, bev=0.0005, name='barrelnut')
    G.rail(0, 0.075, 0.064, -0.178, w=0.02, mat=PK)
    G.box(0.0022, 0.006, 0.02, -0.0195, 0.046, -0.02, PK, bev=0.0006)                                               # bolt release (left)
    for z in (0.04, -0.15):
        G.screw(-0.0196, 0.042, z, r=0.0026)
    # ---------------- stock sides + chassis (body): centre section + forend in one piece
    sp = [(0.090, 0.036), (-0.190, 0.036), (-0.200, 0.0415), (-0.486, 0.0415), (-0.500, 0.034), (-0.500, 0.009), (-0.472, -0.003), (-0.200, -0.012), (-0.150, -0.0165),
          (-0.058, -0.0185), (-0.046, -0.006), (0.090, -0.004)]
    body = G.prism(sp, 0.050, 0, O, bev=0.0036, seg=3, name='stockbody')
    cutall(G, body, [G.cutter(G.cyl, 0.0168, 0.42, 0, BY, -0.36, seg=20),                                            # barrel channel (free-floated)
                     G.cutter(G.box, 0.0282, 0.08, 0.084, 0, -0.005, -0.1),                                         # magazine well
                     G.join_cutters([G.cutter(G.box, 0.004, 0.011, 0.19, sx * 0.0255, 0.0245, -0.33, chamfer=0.0015) for sx in (-1, 1)])])   # forend finger grooves
    G.box(0.0512, 0.0042, 0.275, 0, 0.0352, -0.049, A, bev=0.0008)                                                  # chassis edge under the action
    for sx in (-1, 1):
        for z, y in ((0.06, 0.014), (-0.03, 0.006), (-0.168, 0.008), (-0.275, 0.004), (-0.39, 0.004), (-0.478, 0.022)):   # stock-side bolts
            G.screw(sx * 0.0251, y, z, r=0.0031, mat='steel2')
    trigger_group(G, -0.042, 0.03, -0.004, 0.026, guard_mat=PK, trig_z=-0.005)
    G.box(0.008, 0.012, 0.004, 0, -0.012, -0.0455, PK, bev=0.001, rot=(0.3, 0, 0))                                  # magazine catch
    G.rail(-0.025, 0.018, -0.38, -0.45, side='L', mat=A)
    bipod_hd(G, -0.452, -0.001, 0.15)
    # ---------------- barrel + brake
    to_part(G, fluted_barrel(G, -0.19, -0.79, 0.0152, 0.0128, BY), 'barrel', (0, BY, -0.5))
    to_part(G, tank_brake(G, -0.788, -0.866, 0.0168, BY), 'mdev', (0, BY, -0.788))
    # ---------------- bolt (pivot on the bore axis at z 0.03: lifts about z, slides back)
    G.lathe([(0.0, -0.092), (0.0085, -0.092), (0.0102, -0.088), (0.0102, 0.078), (0.0, 0.078)], 0, BY, 20, 'bcg', 'bolt', bev=0.0004, name='boltbody')
    G.lathe([(0.0, 0.066), (0.0122, 0.066), (0.0122, 0.071), (0.0110, 0.0725), (0.0110, 0.079), (0.0124, 0.081), (0.0124, 0.103), (0.0108, 0.108), (0.0056, 0.108), (0.0056, 0.112), (0.0, 0.112)],
            0, BY, 20, PK, 'bolt', bev=0.0004, name='shroud')
    G.box(0.005, 0.0045, 0.014, 0.0122, BY + 0.006, 0.096, PK, 'bolt', bev=0.0008)                                  # safety lever
    arm = G.lathe([(0.0056, 0.0), (0.0046, 0.012), (0.0042, 0.04), (0.0, 0.04)], 0, 0, 12, 'park', 'bolt', bev=0.0, name='arm')
    _xform_three(arm, rot=(0, PI / 2, 0), pivot=(0, 0, 0)); _xform_three(arm, rot=(0, -0.22, -0.26), pivot=(0, 0, 0)); _xform_three(arm, loc=(0.0085, BY - 0.002, 0.073))
    knob = G.lathe([(0.0, -0.0125), (0.0062, -0.0112), (0.0108, -0.0066), (0.0126, 0.0), (0.0108, 0.0066), (0.0062, 0.0112), (0.0, 0.0125)], 0, 0, 18, 'polyb', 'bolt', bev=0.0, name='knob', sharp=60)
    _xform_three(knob, rot=(0, PI / 2, 0), pivot=(0, 0, 0)); _xform_three(knob, rot=(0, -0.22, -0.26), pivot=(0, 0, 0)); _xform_three(knob, loc=(0.0575, BY - 0.0135, 0.0835))
    G.pivot('bolt', 0, BY, 0.03)
    # ---------------- pistol grip (lofted, separate so grip mods can replace it)
    P, TILT = (-0.002, 0.071), 0.18
    st = [(-0.006, 0.0195, 0.0190, 0.0300), (0.004, 0.0190, 0.0190, 0.0320), (0.020, 0.0180, 0.0196, 0.0336), (0.045, 0.0186, 0.0212, 0.0342), (0.070, 0.0190, 0.0218, 0.0340),
          (0.088, 0.0196, 0.0212, 0.0334), (0.094, 0.0184, 0.0200, 0.0318)]
    grip_loft(G, P, TILT, st, O, 'pgrip', n=24, p=3.0)
    side = G.cutter(G.prism, [(P[1] + 0.001 + u, P[0] - 0.05 + v) for u, v in rrect(0.027, 0.066, 0.006, 4)], 0.07, 0, 'poly')
    front = lbox(G, P, 0.021, 0.066, 0.02, 0, 0.05, 0.0265, part=None, bev=0.0)
    grip_panels(G, P, TILT, st, [side, front], OG, 'pgrip', n=24, p=3.0)
    G.pivot('pgrip', 0, P[0], P[1])
    # ---------------- thumbhole butt (stock part: starts at the receiver rear, z 0.088)
    bt = [(0.088, 0.038), (0.332, 0.042), (0.332, -0.054), (0.318, -0.060), (0.235, -0.066), (0.175, -0.077), (0.128, -0.095), (0.108, -0.095), (0.100, -0.083), (0.102, -0.060), (0.090, -0.006)]
    butt = G.prism(bt, 0.046, 0, O, 'stock', bev=0.0038, seg=3, name='butt')
    th = [(0.113, 0.016), (0.186, 0.0205), (0.198, -0.018)] + qb((0.198, -0.018), (0.186, -0.053), (0.136, -0.067), 5)[1:] + [(0.115, -0.05)]
    cutall(G, butt, [G.cutter(G.prism, th, 0.07, 0, 'poly'),
                     G.join_cutters([G.cutter(G.prism, [(0.225, 0.028), (0.318, 0.030), (0.318, -0.042), (0.238, -0.050)], 0.003, sx * 0.0232, 'poly') for sx in (-1, 1)])])   # recessed side panels
    for sx in (-1, 1):
        for z, y in ((0.150, 0.029), (0.215, -0.056), (0.322, 0.035), (0.322, -0.047)):
            G.screw(sx * 0.0231, y, z, r=0.0029, mat='steel2', part='stock')
    xcyl(G, 0.0072, 0.003, -0.0222, -0.004, 0.292, 16, PK, 'stock')                                                  # flush sling cup (left)
    ck = [(0.194, rrect(0.036, 0.026, 0.010, 3, 0, 0.054)), (0.204, rrect(0.043, 0.042, 0.014, 3, 0, 0.0615)), (0.296, rrect(0.043, 0.042, 0.014, 3, 0, 0.0615)), (0.306, rrect(0.036, 0.026, 0.010, 3, 0, 0.054))]
    G.loftz(ck, O, 'stock', name='cheek', sharp=50)
    for z in (0.222, 0.278):
        xcyl(G, 0.0068, 0.0052, 0.0248, 0.049, z, 14, PK, 'stock')                                                    # cheekpiece clamp knobs
    for i, z in enumerate((0.3335, 0.3385)):
        G.prism([(z - 0.0018, 0.0432), (z + 0.0026, 0.0432), (z + 0.0026, -0.0555), (z - 0.0018, -0.0555)], 0.0452, 0, 'polyb', 'stock', bev=0.0008, name='spacer')
    pad = G.prism([(0.3408, 0.0445), (0.354, 0.043), (0.3565, -0.050), (0.3408, -0.0572)], 0.0468, 0, 'rubber', 'stock', bev=0.0032, seg=2, name='pad')
    G.lathe([(0.0062, 0.0), (0.0062, 0.012), (0.0076, 0.013), (0.0076, 0.022), (0.0048, 0.023), (0.0048, 0.040), (0.003, 0.046), (0.0, 0.047)], 0, 0, 12, PK, 'stock', bev=0.0003, rot=(PI / 2, 0, 0), pivot=(0, 0, 0), name='monopod')
    _xform_three(G.parts['stock'][-1], loc=(0, -0.058, 0.3))
    # ---------------- 5-rd steel magazine
    mb = G.loft([[(x, y, -0.1 + z) for x, z in rrect(0.0262, 0.080, 0.0035, 3)] for y in (-0.030, 0.026)], 'steel2', 'mag', name='magbody', sharp=50); mb['bev'] = 0.0006
    for sx in (-1, 1):
        G.box(0.0008, 0.03, 0.05, sx * 0.0133, -0.006, -0.1, 'steel2', 'mag', bev=0.0, chamfer=0.0)                 # pressed side rib
    G.prism([(-0.143, -0.0295), (-0.145, -0.0335), (-0.143, -0.0372), (-0.058, -0.0372), (-0.0565, -0.0335), (-0.058, -0.0295)], 0.0292, 0, PK, 'mag', bev=0.0012, name='floor')
    cartridge(G, 0.0, 0.0262, -0.064, 0.0068, 0.05, 0.024, part='mag', neck=0.6)
    G.pivot('mag', 0, 0.0, -0.1)
    # ---------------- scope + anchors
    scope(G, 0.135, -0.276, 0.108, [-0.13, 0.02], 0.075, r_tube=0.021, r_obj=0.033, r_eye=0.027, mat=A)
    tube(G, 0.0305, 0.0338, -0.270, -0.318, 0, 0.135, 32, mat=A, part='sight', bev=0.0005)                          # sunshade
    G.empty('muzzle', 0, BY, -0.866)
    G.empty('sight_anchor', 0, 0.135, -0.07)
    G.empty('eject', 0.03, 0.06, 0.0)
    return G



# ================================================================== M7 (battle variant, 至宝)
def mlok_guard(G, z0, z1, by, hw, top, bot, mat, slot_len=0.032, pitch=0.05, first=None, wall=0.004):
    """Slim free-float handguard: octagonal section with a flat top shelf, M-LOK slots at 3 / 6 / 9 o'clock and on the
    lower diagonals, lightening holes on the upper diagonals."""
    ch = hw * 0.52
    sec = [(-hw + ch, bot), (hw - ch, bot), (hw, bot + ch), (hw, top - ch * 0.9), (hw - ch * 0.62, top), (-hw + ch * 0.62, top), (-hw, top - ch * 0.9), (-hw, bot + ch)]
    hg = G.extrude(sec, z0, z1, mat, bev=0.0008, name='hg')
    yc = (top + bot) / 2
    inner = [(x * (1 - wall / hw), yc + (y - yc) * (1 - 2 * wall / (top - bot))) for x, y in sec]
    cuts = [G.cutter(G.extrude, inner, z0 + 0.012, z1 - 0.012, mat)]
    n = int((abs(z1 - z0) - 0.03) / pitch)
    zs = first if first is not None else z0 - 0.022 - slot_len / 2
    side, diag, up = [], [], []
    for i in range(n + 1):
        z = zs - i * pitch
        if z - slot_len / 2 < z1 + 0.012:
            break
        for sx in (-1, 1):
            side.append(G.cutter(G.prism, [(z + u, yc + 0.001 + v) for u, v in rrect(slot_len, 0.0072, 0.0035, 3)], 0.012, sx * hw, mat))
            c = G.cutter(G.extrude, rrect(0.0072, 0.016, 0.0035, 3, 0, 0), z + slot_len / 2, z - slot_len / 2, mat)
            _xform_three(c, rot=(0, 0, sx * PI / 4), pivot=(0, 0, 0)); _xform_three(c, loc=(sx * (hw - ch / 2), bot + ch / 2, 0))
            diag.append(c)
            c = G.cutter(G.cyl, 0.0034, 0.016, 0, 0, z - pitch / 2, 'y', 10)
            _xform_three(c, rot=(0, 0, -sx * 0.62), pivot=(0, 0, z - pitch / 2)); _xform_three(c, loc=(sx * (hw - ch * 0.4), top - ch * 0.42, 0))
            up.append(c)
        side.append(G.cutter(G.extrude, rrect(0.0072, 0.016, 0.0035, 3, 0, bot), z + slot_len / 2, z - slot_len / 2, mat))
    cutall(G, hg, cuts + [G.join_cutters(side), G.join_cutters(diag), G.join_cutters(up)])
    hg['seg'] = 1; hg['bev'] = 0.0006
    return hg


def flip_sight_front(G, z, rail_top, y_line, part='sight', mat='park'):
    G.box(0.0215, 0.0085, 0.030, 0, rail_top + 0.0032, z, mat, part, bev=0.001, chamfer=0.002)
    xcyl(G, 0.0038, 0.0245, 0, rail_top + 0.0052, z + 0.009, 10, 'steel2', part)
    fr = G.prism([(z + 0.0125, rail_top + 0.0055), (z + 0.0045, rail_top + 0.0055), (z + 0.001, y_line + 0.0035), (z + 0.006, y_line + 0.0035)], 0.0215, 0, mat, part, bev=0.0009, name='ffold')
    hcut(G, fr, G.cutter(G.box, 0.0125, 0.03, 0.04, 0, y_line + 0.002, z))
    G.cyl(0.0012, 0.0125, 0, y_line - 0.0052, z + 0.0048, 'y', 8, 'steel', part)
    G.box(0.0125, 0.003, 0.0052, 0, y_line - 0.0125, z + 0.0048, mat, part, bev=0.0005)


def flip_sight_rear(G, z, rail_top, y_line, part='sight', mat='park'):
    G.box(0.0215, 0.0085, 0.028, 0, rail_top + 0.0032, z, mat, part, bev=0.001, chamfer=0.002)
    xcyl(G, 0.0038, 0.0245, 0, rail_top + 0.0052, z - 0.008, 10, 'steel2', part)
    for sx in (-1, 1):
        G.prism([(z - 0.004, rail_top + 0.0055), (z - 0.0115, rail_top + 0.0055), (z - 0.0085, y_line + 0.0085), (z - 0.0045, y_line + 0.0085)], 0.0028, sx * 0.0094, mat, part, bev=0.0006, seg=1, name='wing')
    tube(G, 0.0042, 0.0082, z - 0.0052, z - 0.0078, 0, y_line, 18, mat=mat, part=part, bev=0.0004)
    G.box(0.0185, 0.0045, 0.0036, 0, y_line - 0.0098, z - 0.0065, mat, part, bev=0.0005)
    xcyl(G, 0.0042, 0.004, 0.0128, y_line - 0.0098, z - 0.0065, 12, 'steel2', part)                                   # windage knob


def battle_m7():
    """M7 (NGSW rifle, MCX-Spear pattern), premium finish: coyote-anodised monolithic-look upper with milled side pockets,
    full-length top rail, left folding side charger + rear charging handle, ambidextrous black controls; flared magazine
    well; slim M-LOK handguard; heavy barrel stub and a ringed suppressor-mount flash hider; folding telescoping stock on
    a hinge knuckle; lofted textured grip; 25-rd polymer magazine with a top round; flip-up irons."""
    G = Gun('battle_m7')
    C, C2, CP, CX, K, PK = 'coyote', 'coyote2', 'coyotep', 'coyotex', 'anod', 'park'
    BY, SPL, RT = 0.055, 0.040, 0.094
    HG0, HG_END, MD0 = -0.222, -0.67, -0.705
    # ---------------- upper receiver
    up = [(-0.0165, SPL), (0.0165, SPL), (0.0180, 0.0455), (0.0180, 0.0685), (0.0146, 0.0765), (0.0115, 0.079), (0.0115, 0.0856),
          (-0.0115, 0.0856), (-0.0115, 0.079), (-0.0146, 0.0765), (-0.0180, 0.0685), (-0.0180, 0.0455)]
    upper = G.extrude(up, 0.095, -0.215, C, bev=0.0008, name='upper')
    cutall(G, upper, [G.cutter(G.box, 0.012, 0.0145, 0.066, 0.0145, 0.0575, -0.056),                                  # ejection port
                      G.cutter(G.box, 0.0016, 0.0145, 0.1, -0.0180, 0.055, 0.03, chamfer=0.0),                       # milled pocket (left rear)
                      G.cutter(G.box, 0.0016, 0.0145, 0.07, 0.0180, 0.055, 0.045, chamfer=0.0),                      # milled pocket (right rear)
                      G.cutter(G.box, 0.006, 0.0062, 0.15, -0.0180, 0.0695, -0.13)])                                 # side charging-handle track
    G.cyl(0.0128, 0.074, 0, BY + 0.002, -0.056, 'z', 24, 'bcg', bev=0.0004)                                           # bolt carrier
    G.prism([(-0.02, 0.0495), (-0.02, 0.0665), (-0.012, 0.0675), (0.0, 0.064), (0.004, 0.0515)], 0.0062, 0.0186, C, bev=0.0015, name='deflector')
    G.box(0.0052, 0.0052, 0.03, -0.0205, 0.0695, -0.188, K, bev=0.0012)                                               # side charger carrier
    G.prism([(-0.176, 0.0655), (-0.204, 0.0655), (-0.206, 0.0735), (-0.176, 0.0735)], 0.0032, -0.0242, K, bev=0.0009, name='charger')   # folded lever
    kn = G.lathe([(0.0, 0.0), (0.0052, 0.0), (0.0052, 0.008), (0.0038, 0.0095), (0.0, 0.0095)], 0, 0, 12, K, bev=0.0, name='chknob')
    _xform_three(kn, rot=(0, -PI / 2, 0), pivot=(0, 0, 0)); _xform_three(kn, loc=(-0.0252, 0.0695, -0.198))
    G.box(0.020, 0.0064, 0.016, 0, 0.0822, 0.094, K, bev=0.0008)                                                    # rear charging handle
    G.box(0.046, 0.0062, 0.0085, 0, 0.0822, 0.1005, K, bev=0.001, chamfer=0.0022)
    G.box(0.0125, 0.0045, 0.012, -0.0178, 0.0822, 0.0955, PK, bev=0.0008)
    G.box(0.0125, 0.0045, 0.012, 0.0178, 0.0822, 0.0955, PK, bev=0.0008)                                             # ambi latch
    G.rail(0, RT, 0.092, HG_END + 0.002, mat=C)
    # ---------------- lower receiver
    lr = [(0.095, SPL), (-0.112, SPL), (-0.112, 0.008), (0.066, 0.008)] + qb((0.066, 0.008), (0.094, 0.010), (0.0955, 0.028), 4)[1:]
    G.prism(lr, 0.0300, 0, C2, bev=0.0011, name='lower')
    mw = [(-0.108, SPL), (-0.206, SPL), (-0.2095, 0.036), (-0.2085, 0.030), (-0.203, 0.0245), (-0.2015, -0.012), (-0.2105, -0.0225), (-0.2055, -0.0265),
          (-0.112, -0.021), (-0.108, -0.014), (-0.108, 0.008)]
    well = G.prism(mw, 0.0350, 0, C2, bev=0.0012, name='magwell')
    lip = G.extrude(chamfer_rect(0.0400, 0.0105, 0.003, 0, -0.019), -0.2075, -0.110, C2, bev=0.001, name='mwlip')
    _xform_three(lip, rot=(0.058, 0, 0), pivot=(0, -0.019, -0.158))
    for ob in (well, lip):
        hcut(G, ob, G.cutter(G.box, 0.0305, 0.12, 0.0865, 0, 0.0, -0.156))
    tg = [(-0.110, -0.0135), (-0.006, -0.0155), (0.010, -0.012), (0.0165, 0.0), (0.017, 0.009), (0.0205, 0.009), (0.0200, -0.001), (0.0125, -0.0152), (-0.006, -0.0188), (-0.110, -0.0168)]
    G.prism(tg, 0.0122, 0, C2, bev=0.0007, name='guard')
    G.prism([(-0.0462, 0.009), (-0.0445, -0.0095), (-0.0405, -0.0098), (-0.0392, 0.009)], 0.0064, 0, PK, bev=0.0012, seg=2, name='trigger')   # flat-faced match trigger
    # ambidextrous controls (black)
    for sx in (-1, 1):
        xcyl(G, 0.0054, 0.0026, sx * 0.0160, 0.0268, 0.030, 16, K)
        G.box(0.0032, 0.0056, 0.0205, sx * 0.0179, 0.0268, 0.0205, K, bev=0.001, chamfer=0.0012)                    # selector levers
        G.prism([(-0.106, 0.0525), (-0.120, 0.0525), (-0.1215, 0.041), (-0.1175, 0.031), (-0.1095, 0.031), (-0.105, 0.041)], 0.0032, sx * 0.0192, K, bev=0.0008, name='boltcatch')
        pin(G, sx * 0.0176, 0.0325, -0.2005, 0.0034, PK); pin(G, sx * 0.01505, 0.0325, 0.072, 0.0034, PK)
        pin(G, sx * 0.01505, 0.0195, -0.045, 0.0019); pin(G, sx * 0.01505, 0.0275, -0.022, 0.0019)
    G.box(0.0042, 0.0078, 0.0112, 0.0171, 0.0225, -0.1015, K, bev=0.0008, chamfer=0.001)                             # magazine button (right)
    G.prism([(-0.094, 0.0165), (-0.1105, 0.0165), (-0.1105, 0.0135), (-0.094, 0.0135)], 0.0042, 0.0166, C2, bev=0.0008, name='fence')
    G.prism([(-0.114, 0.020), (-0.100, 0.020), (-0.098, 0.011), (-0.112, 0.009)], 0.0034, -0.0178, K, bev=0.0008, name='magrel')   # ambi magazine paddle (left)
    hb = G.box(0.034, 0.040, 0.022, 0, 0.052, 0.106, K, bev=0.0015, chamfer=0.004)                                  # stock interface / hinge block
    for z, y, x in ((0.080, 0.0145, -0.01515), (-0.56, 0.045, -0.0202)):                                             # QD sling sockets (left)
        q = G.lathe([(0.0, 0.0), (0.0062, 0.0), (0.0062, 0.0022), (0.0036, 0.0022), (0.0036, 0.0008), (0.0, 0.0008)], 0, 0, 16, K, bev=0.0, rot=(0, -PI / 2, 0), pivot=(0, 0, 0), name='qd')
        _xform_three(q, loc=(x, y, z))
    # ---------------- pistol grip (lofted, textured)
    P, TILT = (0.010, 0.042), 0.30
    st = [(-0.006, 0.0200, 0.0190, 0.0270), (0.004, 0.0196, 0.0190, 0.0290), (0.016, 0.0184, 0.0196, 0.0304), (0.040, 0.0184, 0.0212, 0.0312), (0.066, 0.0186, 0.0218, 0.0312),
          (0.086, 0.0192, 0.0214, 0.0306), (0.094, 0.0196, 0.0214, 0.0304), (0.0965, 0.0184, 0.0200, 0.0288)]
    grip_loft(G, P, TILT, st, CP, 'pgrip', n=24, p=3.0)
    side = G.cutter(G.prism, [(P[1] + 0.001 + u, P[0] - 0.052 + v) for u, v in rrect(0.027, 0.068, 0.006, 4)], 0.07, 0, 'poly')
    front = lbox(G, P, 0.019, 0.066, 0.02, 0, 0.052, 0.0265, part=None, bev=0.0)
    back = lbox(G, P, 0.019, 0.070, 0.02, 0, 0.05, -0.029, part=None, bev=0.0)
    grip_panels(G, P, TILT, st, [side, front, back], CX, 'pgrip', n=24, p=3.0)
    G.pivot('pgrip', 0, P[0], P[1])
    # ---------------- slim M-LOK handguard, barrel-nut collar, accessory rail segments
    mlok_guard(G, HG0, HG_END, BY, 0.0200, 0.0856, 0.0275, C, pitch=0.052)
    G.extrude(chamfer_rect(0.0385, 0.047, 0.008, 0, 0.0625), -0.213, HG0 - 0.004, C2, bev=0.0012, name='collar')
    for sx in (-1, 1):
        for z in (-0.232, -0.45, -0.66):
            G.screw(sx * 0.0201, 0.0745, z, r=0.0019)
    rl = G.rail(-0.0195, BY - 0.012, -0.366, -0.434, side='L', mat=K, w=0.018); rl['bev'] = 0.0                       # tactical-device rail (left)
    rb = G.rail(0, 0.028, -0.292, -0.368, side='B', mat=K, w=0.018); rb['bev'] = 0.0                                  # foregrip rail (bottom)
    # ---------------- barrel stub + suppressor-mount flash hider
    to_part(G, G.lathe([(0.0118, -0.215), (0.0118, HG_END + 0.012), (0.0106, HG_END + 0.006), (0.0106, MD0 - 0.006)], 0, BY, 24, PK, bev=0.0004, name='barrel'), 'barrel', (0, BY, HG_END))
    fh = [(0.0, MD0), (0.0110, MD0), (0.0124, MD0 - 0.003), (0.0124, MD0 - 0.007), (0.0166, MD0 - 0.014), (0.0172, MD0 - 0.018), (0.0172, MD0 - 0.022), (0.0158, MD0 - 0.0235),
          (0.0158, MD0 - 0.0265), (0.0172, MD0 - 0.028), (0.0172, MD0 - 0.032), (0.0158, MD0 - 0.0335), (0.0158, MD0 - 0.0365), (0.0164, MD0 - 0.038), (0.0146, MD0 - 0.046),
          (0.0146, -0.787), (0.0134, -0.79), (0.0, -0.79)]
    fho = G.lathe(fh, 0, BY, 32, PK, bev=0.0004, name='fh')
    cuts = [G.cutter(G.cyl, 0.0092, 0.05, 0, BY, -0.775, seg=20)]
    for i in range(4):                                                                                              # closed-tine slots
        c = G.cutter(G.box, 0.0046, 0.02, 0.026, 0, 0.0125, -0.770, chamfer=0.0)
        _xform_three(c, rot=(0, 0, i * PI / 2 + PI / 4), pivot=(0, 0, 0)); _xform_three(c, loc=(0, BY, 0))
        cuts.append(c)
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.006, 0.04, 0.0065, sx * 0.0186, BY, MD0 - 0.0105))                             # wrench flats
    cutall(G, fho, cuts)
    fho['seg'] = 1; fho['bev'] = 0.0
    to_part(G, fho, 'mdev', (0, BY, MD0))
    # ---------------- flip-up irons (deployed: sight line 0.12)
    flip_sight_front(G, HG_END + 0.02, RT, 0.12)
    flip_sight_rear(G, 0.075, RT, 0.12)
    # ---------------- folding / telescoping stock
    G.cyl(0.0062, 0.042, -0.0185, 0.052, 0.119, 'y', 12, 'steel2', 'stock', bev=0.0005)                              # hinge pin (left)
    G.box(0.030, 0.036, 0.016, -0.002, 0.052, 0.1265, K, 'stock', bev=0.0015, chamfer=0.004)                         # hinge knuckle
    beam = G.box(0.0165, 0.0235, 0.150, 0, 0.0565, 0.205, K, 'stock', bev=0.001, chamfer=0.0028)                     # telescoping beam
    hcut(G, beam, G.join_cutters([G.cutter(G.cyl, 0.0026, 0.03, 0, 0.0565, 0.148 + i * 0.013, 'x', 10) for i in range(5)]))
    sk = [(0.196, 0.0745), (0.300, 0.0765), (0.306, 0.071), (0.306, -0.046), (0.293, -0.052), (0.262, -0.030), (0.236, 0.020), (0.196, 0.037)]
    sb = G.prism(sk, 0.0300, 0, C, 'stock', bev=0.0026, seg=2, name='skel')
    cutall(G, sb, [G.cutter(G.prism, [(0.252, 0.030), (0.292, 0.031), (0.292, -0.030), (0.272, -0.018)], 0.05, 0, 'poly'),
                   G.join_cutters([G.cutter(G.box, 0.003, 0.014, 0.036, sx * 0.0152, 0.056, 0.222) for sx in (-1, 1)])])
    G.loftz([(0.206, rrect(0.026, 0.012, 0.005, 3, 0, 0.0775)), (0.214, rrect(0.031, 0.018, 0.0075, 3, 0, 0.079)), (0.290, rrect(0.031, 0.018, 0.0075, 3, 0, 0.080)),
             (0.299, rrect(0.026, 0.012, 0.005, 3, 0, 0.0785))], CP, 'stock', name='cheek', sharp=50)                  # cheek rest
    pad = G.prism([(0.3055, 0.0785), (0.3215, 0.0765), (0.3240, -0.049), (0.3055, -0.055)], 0.0362, 0, 'rubber', 'stock', bev=0.003, seg=2, name='pad')
    hcut(G, pad, G.join_cutters([G.cutter(G.box, 0.05, 0.0022, 0.003, 0, 0.066 - i * 0.0095, 0.3235) for i in range(12)]))
    G.box(0.0085, 0.0105, 0.017, 0, 0.0405, 0.214, 'steel2', 'stock', bev=0.001)                                    # length latch
    xcyl(G, 0.0058, 0.0025, -0.0158, 0.010, 0.286, 14, K, 'stock')                                                    # QD cup
    # ---------------- 25-rd polymer magazine
    stanag(G, -0.156, 0.030, -0.020, -0.140, 0.011, 0.0288, 0.083, 'polyb', round_r=0.0058)
    G.pivot('mag', 0, 0.0, -0.15)
    G.empty('muzzle', 0, BY, -0.79)
    G.empty('sight_anchor', 0, 0.12, -0.07)
    G.empty('eject', 0.03, 0.06, -0.05)
    return G



BUILD_HD = {'pistol_g17': pistol_g17, 'rifle': rifle, 'sniper': sniper, 'battle_m7': battle_m7}
