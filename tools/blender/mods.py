"""Attachment GLB generator (Blender 5.x, headless), same bake pipeline as the guns:
    Blender -b --factory-startup --python tools/blender/mods.py [-- name ...]
Writes public/models/mods/<model>[_<variant>].glb (items.js mod `model` + optional `variant`).
Each file holds ONE mesh node whose origin is the mount point, plus anchor empties:
  barrel_*  node 'barrel' : origin = barrel root (where it leaves the receiver/handguard), runs toward -Z.
                            empty 'muzzle' = bore axis at the crown. Root outer radius 0.0105 (rifle).
  pg_*      node 'pgrip'  : origin = grip top centre (same as the guns' 'pgrip' node pivot); hangs -Y, heel toward +Z.
  stk_*     node 'stock'  : origin = joint at the receiver rear on the buffer-tube axis; runs toward +Z.
                            empty 'butt' = butt-plate centre.
  grips     node 'grip'   : origin = rail-top contact under the handguard; hangs -Y.  empty 'hand' = palm centre.
Scale: metres, three.js axes (barrel toward -Z, +Y up).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib
import parts
importlib.reload(parts)
from parts import *          # noqa: F401,F403
from gunlib import Gun, qb, rrect, chamfer_rect, _xform_three

PI = math.pi
OUT_MODS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'mods')


def _drop_stray(ob, lim=1.0):
    """Remove vertices a degenerate exact boolean threw far away (non-finite / > lim metres)."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bad = [v for v in bm.verts if not all(math.isfinite(c) and abs(c) < lim for c in v.co)]
    if bad:
        print(f'[{ob.name}] dropped {len(bad)} stray verts', flush=True)
        bmesh.ops.delete(bm, geom=bad, context='VERTS')
        bm.to_mesh(ob.data)
    bm.free()


# ------------------------------------------------------------------ barrels
def _barrel(name, prof, flutes=0, mat='steel'):
    G = Gun(name)
    b = G.lathe(prof, 0, 0, 28, mat, 'barrel', bev=0.0003)
    tip = min(z for r, z in prof)
    cuts = [G.cutter(G.cyl, 0.0029, 0.03, 0, 0, tip)]                                   # bore
    cuts.append(G.cutter(G.lathe, [(0.0, tip - 0.001), (0.0062, tip - 0.001), (0.0031, tip + 0.0028), (0.0, tip + 0.0028)], 0, 0, 24))   # crown
    G.cut(b, *cuts)
    if flutes:
        z0, z1, r = flutes
        for i in range(6):
            a = i / 6 * 2 * PI
            c = G.cutter(G.box, 0.0034, 0.0034, z0 - z1, math.cos(a) * r, math.sin(a) * r, (z0 + z1) / 2, chamfer=0.0012)
            _xform_three(c, rot=(0, 0, a), pivot=(math.cos(a) * r, math.sin(a) * r, (z0 + z1) / 2))
            G.cut(b, c)
        _drop_stray(b)
        b['bev'] = 0.0   # the bevel modifier explodes on the fluted mesh: flutes are chamfered cutters instead
    G.empty('muzzle', 0, 0, tip)
    return G


def barrel_short():
    return _barrel('barrel_short', [(0.0128, 0.0), (0.0128, -0.012), (0.0105, -0.014), (0.0105, -0.165), (0.0098, -0.168),
                                    (0.0098, -0.178), (0.0085, -0.18), (0.0085, -0.2), (0.0, -0.2)])


def barrel_long():
    # heavy profile: thick to the gas journal, taper, then a long thin section and threads
    return _barrel('barrel_long', [(0.0135, 0.0), (0.0135, -0.014), (0.0122, -0.017), (0.0122, -0.2), (0.0112, -0.205),
                                   (0.0112, -0.235), (0.0105, -0.24), (0.0101, -0.395), (0.0094, -0.398), (0.0086, -0.4),
                                   (0.0086, -0.42), (0.0, -0.42)], mat='blued')


def barrel_match():
    return _barrel('barrel_match', [(0.013, 0.0), (0.013, -0.012), (0.0122, -0.015), (0.0122, -0.29), (0.0108, -0.295),
                                    (0.0105, -0.3), (0.0086, -0.302), (0.0086, -0.32), (0.0, -0.32)],
                   flutes=(-0.03, -0.28, 0.0127), mat='steel2')


# ------------------------------------------------------------------ pistol grips
def _grip_cap(G, L, tilt, d, mat, w, h=0.008):
    c, s = math.cos(tilt), math.sin(tilt)
    z = 0.019 - (d / 2) * c + L * s
    y = -L * c
    return G.box(w, h, d + 0.004, 0, y, z, mat, 'pgrip', bev=0.0015, rot=(-tilt, 0, 0))


def pg_std():
    G = Gun('pg_std')
    pistol_grip(G, 0.019, -0.019, 0.0, length=0.092, tilt=0.3, width=0.03, mat='poly', thumb=False)
    return G


def pg_ergo():
    G = Gun('pg_ergo')
    pistol_grip(G, 0.019, -0.019, 0.0, length=0.094, tilt=0.32, width=0.032, mat='polygrip', thumb=True)
    _grip_cap(G, 0.096, 0.32, 0.036, 'poly', 0.034)
    return G


def pg_cqb():
    G = Gun('pg_cqb')
    pistol_grip(G, 0.019, -0.019, 0.0, length=0.084, tilt=0.12, width=0.031, mat='polygrip', thumb=False)
    _grip_cap(G, 0.086, 0.12, 0.036, 'poly', 0.033, h=0.006)
    return G


def pg_rubber():
    G = Gun('pg_rubber')
    pistol_grip(G, 0.019, -0.019, 0.0, length=0.096, tilt=0.3, width=0.034, mat='rubber', thumb=True)
    for i in range(3):                                                                    # overmould finger ridges
        v = 0.026 + i * 0.024
        c, s = math.cos(0.3), math.sin(0.3)
        G.box(0.0355, 0.004, 0.01, 0, -v * c, 0.019 - 0.036 * c + v * s - 0.002, 'poly', 'pgrip', bev=0.0015, rot=(-0.3, 0, 0))
    return G


def pg_heavy():
    G = Gun('pg_heavy')
    pistol_grip(G, 0.021, -0.021, 0.0, length=0.1, tilt=0.3, width=0.037, mat='polygrip', thumb=True)
    _grip_cap(G, 0.102, 0.3, 0.04, 'alu', 0.038, h=0.012)                                # storage cap
    return G


def pg_thumb():
    G = Gun('pg_thumb')
    pistol_grip(G, 0.019, -0.019, 0.0, length=0.094, tilt=0.3, width=0.031, mat='polygrip', thumb=True)
    # thumb-rest shelf on the left (a right-handed shooter's thumb side)
    G.prism([(0.024, -0.008), (-0.016, -0.006), (-0.012, -0.016), (0.02, -0.02)], 0.012, -0.021, 'poly', 'pgrip', bev=0.002, name='shelf')
    return G


# ------------------------------------------------------------------ stocks
def _tube(G, L, mat='alu'):
    G.cyl(0.0145, L, 0, 0, L / 2, 'z', 24, mat, 'stock', bev=0.0006)
    G.lathe([(0.0175, 0.002), (0.0175, 0.01), (0.0, 0.01), (0.0, 0.002)], 0, 0, 8, 'steel', 'stock', bev=0.0005)   # castle nut
    G.box(0.01, 0.006, L * 0.8, 0, -0.0145, L * 0.5, mat, 'stock', bev=0.0008)               # index rail under the tube


def _slider(G, z0, z1, mat, top=0.02, bot=-0.065, w=0.042, pad=True):
    pts = [(z0, top - 0.004), (z1 - 0.006, top), (z1, top - 0.006), (z1, bot + 0.008), (z1 - 0.01, bot)] + \
          qb((z1 - 0.01, bot), (z0 + (z1 - z0) * 0.5, bot * 0.55), (z0, -0.016), 5)[1:]
    st = G.prism(pts, w, 0, mat, 'stock', bev=0.003, seg=2, name='slider')
    G.cut(st, G.cutter(G.cyl, 0.0152, z1 - z0 + 0.02, 0, 0, (z0 + z1) / 2 - 0.02))           # tube channel
    G.box(0.008, 0.012, 0.016, 0, bot * 0.55 - 0.004, z0 + 0.03, 'steel', 'stock', bev=0.001)  # adjustment lever
    if pad:
        G.prism([(z1, top - 0.004), (z1 + 0.014, top - 0.006), (z1 + 0.014, bot + 0.006), (z1, bot + 0.004)], w + 0.003, 0, 'rubber', 'stock', bev=0.003, name='pad')
    G.empty('butt', 0, (top + bot) / 2, z1 + (0.014 if pad else 0))
    return st


def stk_adj():
    G = Gun('stk_adj')
    _tube(G, 0.2)
    _slider(G, 0.1, 0.215, 'fde2')
    return G


def stk_adj_cqb():
    G = Gun('stk_adj_cqb')
    _tube(G, 0.13)
    _slider(G, 0.06, 0.145, 'poly', top=0.017, bot=-0.055)
    return G


def stk_adj_cheek():
    G = Gun('stk_adj_cheek')
    _tube(G, 0.2)
    _slider(G, 0.1, 0.215, 'fde2')
    G.prism([(0.105, 0.019), (0.2, 0.021), (0.205, 0.042), (0.12, 0.042)], 0.034, 0, 'fde2', 'stock', bev=0.004, name='riser')
    for z in (0.13, 0.18):
        G.screw(0.0172, 0.03, z, r=0.0022, part='stock')
    return G


def stk_adj_skel():
    G = Gun('stk_adj_skel')
    _tube(G, 0.2)
    buttstock(G, 0.09, 0.235, 0.02, 0.02, -0.02, -0.075, 0.02, 'alugrey', pad='rubber', hole=True, toe=0.01)
    G.prism([(0.235, 0.02), (0.247, 0.018), (0.247, -0.073), (0.235, -0.075)], 0.03, 0, 'rubber', 'stock', bev=0.003, name='pad')
    G.empty('butt', 0, -0.027, 0.247)
    return G


def stk_fixed():
    G = Gun('stk_fixed')
    buttstock(G, 0.0, 0.25, 0.014, 0.017, -0.03, -0.1, 0.04, 'poly', hole=False, toe=0.006)
    G.prism([(0.25, 0.017), (0.262, 0.015), (0.262, -0.098), (0.25, -0.1)], 0.043, 0, 'rubber', 'stock', bev=0.003, name='pad')
    G.cyl(0.004, 0.044, 0, -0.02, 0.2, 'x', 12, 'steel', 'stock', bev=0.0005)                 # sling swivel stud
    G.empty('butt', 0, -0.042, 0.262)
    return G


def stk_fixed_pad():
    G = Gun('stk_fixed_pad')
    buttstock(G, 0.0, 0.24, 0.014, 0.017, -0.03, -0.1, 0.04, 'poly', hole=False, toe=0.006)
    # thick ribbed recoil pad
    G.prism([(0.24, 0.019), (0.272, 0.017), (0.274, -0.1), (0.24, -0.102)], 0.046, 0, 'rubber', 'stock', bev=0.005, seg=3, name='pad')
    for i in range(4):
        G.box(0.048, 0.004, 0.02, 0, -0.08 + i * 0.026, 0.26, 'poly', 'stock', bev=0.0012)
    G.empty('butt', 0, -0.042, 0.274)
    return G


def stk_heavy(mono=False):
    G = Gun('stk_heavy_mono' if mono else 'stk_heavy')
    buttstock(G, 0.0, 0.27, 0.012, 0.016, -0.032, -0.112, 0.046, 'poly', hole=True, toe=0.012)
    # adjustable cheek piece on two posts
    G.prism([(0.08, 0.026), (0.22, 0.03), (0.225, 0.046), (0.09, 0.044)], 0.036, 0, 'alugrey', 'stock', bev=0.003, name='cheek')
    for z in (0.12, 0.19):
        G.cyl(0.0035, 0.02, 0, 0.018, z, 'y', 12, 'steel', 'stock', bev=0.0004)
    G.prism([(0.27, 0.018), (0.284, 0.016), (0.284, -0.11), (0.27, -0.112)], 0.05, 0, 'rubber', 'stock', bev=0.004, name='pad')
    if mono:   # monopod under the butt: knurled leg, collar, foot
        G.box(0.024, 0.014, 0.03, 0, -0.098, 0.215, 'alugrey', 'stock', bev=0.002)
        G.cyl(0.0065, 0.07, 0, -0.14, 0.215, 'y', 16, 'alu', 'stock', bev=0.0005)
        G.cyl(0.009, 0.012, 0, -0.12, 0.215, 'y', 16, 'steel', 'stock', bev=0.0008)
        G.cyl(0.013, 0.006, 0, -0.178, 0.215, 'y', 20, 'rubber', 'stock', bev=0.0015)
        G.empty('foot', 0, -0.181, 0.215)
    G.empty('butt', 0, -0.047, 0.284)
    return G


def stk_heavy_mono():
    return stk_heavy(True)


def stk_fold():
    """Folding adapter: hinge block at the receiver + a skeleton stock folded along the LEFT side, pointing forward."""
    G = Gun('stk_fold')
    G.box(0.034, 0.03, 0.026, 0, -0.004, 0.013, 'alugrey', 'stock', bev=0.002, chamfer=0.003)
    G.cyl(0.006, 0.036, -0.02, -0.004, 0.024, 'y', 16, 'steel', 'stock', bev=0.0006)          # hinge pin
    x = -0.032
    G.prism([(0.024, 0.012), (-0.2, 0.014), (-0.205, 0.004), (-0.2, -0.07), (-0.185, -0.072), (-0.17, -0.024), (0.02, -0.018)],
            0.012, x, 'poly', 'stock', bev=0.002, name='folded')
    G.cut(G.parts['stock'][-1], G.cutter(G.prism, [(-0.02, 0.004), (-0.16, 0.006), (-0.17, -0.014), (-0.03, -0.01)], 0.03, x, 'poly'))
    G.prism([(-0.205, 0.012), (-0.215, 0.012), (-0.215, -0.07), (-0.205, -0.07)], 0.014, x, 'rubber', 'stock', bev=0.002, name='pad')
    G.empty('butt', x, -0.03, -0.215)
    return G


def stk_pistol():
    G = Gun('stk_pistol')
    G.box(0.03, 0.03, 0.02, 0, -0.01, 0.01, 'steel', 'stock', bev=0.002)                        # frame adapter
    for x, y0, y1 in ((0.012, 0.0, 0.0), (-0.012, 0.0, 0.0), (0.0, -0.028, -0.07)):
        L = math.hypot(0.2, y1 - y0)
        r = G.cyl(0.0035, L, x, y0, 0.11, 'z', 12, 'steel', 'stock', bev=0.0004)
        if y1 != y0:
            _xform_three(r, rot=(math.atan2(-(y1 - y0), 0.2), 0, 0), pivot=(x, y0, 0.01))
    G.prism([(0.2, 0.012), (0.215, 0.012), (0.215, -0.085), (0.2, -0.085)], 0.036, 0, 'rubber', 'stock', bev=0.003, name='pad')
    G.empty('butt', 0, -0.036, 0.215)
    return G


# ------------------------------------------------------------------ foregrips
def _clamp(G, d=0.05):
    G.box(0.026, 0.01, d, 0, -0.005, 0, 'alugrey', 'grip', bev=0.0012, chamfer=0.002)
    G.screw(0.0131, -0.005, 0.0, r=0.0022, part='grip')


def _vert(G, r, L, ribs, mat, cap=True, flare=1.0):
    _clamp(G)
    G.cyl(r, L, 0, -0.01 - L / 2, 0, 'y', 24, mat, 'grip', bev=0.0012, r2=r * 0.94)
    if ribs:
        for i in range(ribs):
            G.cyl(r + 0.0008, 0.003, 0, -0.022 - i * (L - 0.02) / ribs, 0, 'y', 24, mat, 'grip', bev=0.0008)
    if cap:
        G.cyl(r * flare, 0.008, 0, -0.01 - L - 0.003, 0, 'y', 24, mat, 'grip', bev=0.002)
    G.empty('hand', 0, -0.01 - L / 2, 0)


def vgrip():
    G = Gun('vgrip')
    _vert(G, 0.0148, 0.078, 4, 'poly')
    return G


def vgrip_basic():
    G = Gun('vgrip_basic')
    _vert(G, 0.014, 0.07, 0, 'poly', cap=False)
    return G


def vgrip_heavy():
    G = Gun('vgrip_heavy')
    _vert(G, 0.0175, 0.088, 5, 'polygrip', flare=1.25)
    return G


def vgrip_bipod():
    """Bipod grip: fat grip whose two halves split into legs (seam + release button + feet)."""
    G = Gun('vgrip_bipod')
    _vert(G, 0.0168, 0.098, 0, 'poly', flare=1.1)
    G.box(0.0012, 0.09, 0.036, 0, -0.06, 0, 'steel', 'grip', bev=0.0)                         # leg seam
    G.cyl(0.0045, 0.006, 0, -0.016, -0.016, 'z', 14, 'red', 'grip', bev=0.0008)              # release button
    for sx in (-1, 1):
        G.box(0.014, 0.006, 0.03, sx * 0.008, -0.114, 0, 'rubber', 'grip', bev=0.002)        # feet
    return G


def stubby():
    G = Gun('stubby')
    _vert(G, 0.0152, 0.042, 2, 'poly', flare=1.08)
    return G


def agrip(half=False):
    G = Gun('agrip_half' if half else 'agrip')
    if half:
        pts = [(0.022, 0.0), (-0.028, 0.0), (-0.03, -0.02), (-0.022, -0.026), (0.022, -0.01)]
    else:
        pts = [(0.04, 0.0), (-0.04, 0.0), (-0.042, -0.026), (-0.034, -0.036), (0.04, -0.012)]
    G.prism(pts, 0.028, 0, 'fde2', 'grip', bev=0.003, seg=2, name='ramp')
    G.box(0.03, 0.004, (0.05 if half else 0.08), 0, -0.001, (-0.003 if half else 0.0), 'alugrey', 'grip', bev=0.0008)
    for i in range(3 if half else 5):                                                         # texture ribs on the ramp
        z = (-0.022 if half else -0.034) + i * 0.012
        G.box(0.0285, 0.0025, 0.004, 0, (-0.022 if half else -0.03) + i * (0.004 if half else 0.0045), z, 'poly', 'grip', bev=0.0006, rot=(-0.3, 0, 0))
    G.empty('hand', 0, -0.015, 0.0)
    return G


def agrip_half():
    return agrip(True)


def hstop():
    G = Gun('hstop')
    G.prism([(0.022, 0.0), (-0.016, 0.0), (-0.018, -0.022), (-0.01, -0.024), (0.022, -0.006)], 0.024, 0, 'fde2', 'grip', bev=0.0025, name='stop')
    G.box(0.026, 0.004, 0.04, 0, -0.001, 0.003, 'alugrey', 'grip', bev=0.0008)
    G.empty('hand', 0, -0.01, 0.02)
    return G


BUILD = {f.__name__: f for f in (barrel_short, barrel_long, barrel_match, pg_std, pg_ergo, pg_cqb, pg_rubber, pg_heavy, pg_thumb,
                                 stk_adj, stk_adj_cqb, stk_adj_cheek, stk_adj_skel, stk_fixed, stk_fixed_pad, stk_heavy, stk_heavy_mono,
                                 stk_fold, stk_pistol, vgrip, vgrip_basic, vgrip_heavy, vgrip_bipod, stubby, agrip, agrip_half, hstop)}

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    os.makedirs(OUT_MODS, exist_ok=True)
    for k in argv or list(BUILD):
        BUILD[k]().build(OUT_MODS, tex=512, samples=6, quality=80)
