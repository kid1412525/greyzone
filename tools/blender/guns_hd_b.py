# GREYZONE weapon models — HD remakes, group "b":
#   rifle_g36c, rifle_hk416, rifle_mini14, rifle_44carb, battle_fal, battle_mk17, dmr (M110), dmr_m1a, dmr_mk20, lmg (M249)
#
# Same pipeline / space / part contract as guns.py + guns_hd.py (see gunlib.py): THREE.js gun space, x right, y up,
# barrel toward -z, origin at the grip. guns.py imports every guns_hd_*.py and overrides BUILD for the kinds below:
#   Blender -b --factory-startup --python tools/blender/guns.py -- rifle_g36c dmr lmg ...
#
# What is different from the trial batch (guns_hd.py): the game lights the view model with ACES + a weak IBL
# (environmentIntensity 0.35), so dark, highly metallic finishes read as black blobs. This batch registers its own
# finishes ('b_*', runtime additions to gunlib.PAL / gunlib.WOOD — gunlib.py itself is untouched): coated surfaces are
# mostly dielectric and a little lighter, bare metal shows only in the (stronger) edge wear, and every part family gets
# its own tone so the silhouette and the small parts read from the first-person camera.
#
# NO manufacturer logos, trademarks, roll-marks or brand text anywhere on the models.
#
# Contract kept from the old GLBs (src/weapons.js buildGunGLB / mountModMeshes / dressArms): part nodes + pivots
# (body, pgrip, barrel, mdev, stock, mag, sight), empties (muzzle, sight_anchor, eject), rail tops, stock joint
# (stock part min z), grip tops, magazine wells, side-rail x, overall length, material names (gun / lens).
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gunlib
from parts import *          # noqa: F401,F403  (tube, scope, post_sight, aperture_sight, ...)
from gunlib import Gun, arc, qb, rrect, chamfer_rect, _xform_three
from guns_hd import (sring, to_part, grip_loft, grip_rot, grip_panels, lbox, hcut, cutall, pin, xcyl, cartridge,
                     stanag, keyhole, birdcage, bipod_hd, tank_brake, mlok_guard, flip_sight_front, flip_sight_rear)

PI = math.pi

# ------------------------------------------------------------------ finishes (runtime additions, see header)
# name: base (linear rgb), rough, metal, wear colour, wear rough, wear metal, wear amount, colour noise, bump
gunlib.PAL.update({
    'b_anod':   ((0.050, 0.051, 0.055), 0.40, 0.22, (0.58, 0.58, 0.60), 0.26, 1.0, 0.95, 0.12, 'fine'),    # black hard-coat anodised alu
    'b_anod2':  ((0.068, 0.069, 0.073), 0.46, 0.20, (0.58, 0.58, 0.60), 0.26, 1.0, 0.95, 0.12, 'fine'),    # lighter grey anodised (handguards)
    'b_park':   ((0.064, 0.066, 0.064), 0.58, 0.28, (0.52, 0.52, 0.53), 0.28, 1.0, 1.00, 0.20, 'cast'),    # manganese-phosphate steel
    'b_park2':  ((0.090, 0.092, 0.090), 0.52, 0.30, (0.55, 0.55, 0.56), 0.26, 1.0, 1.00, 0.18, 'cast'),    # lighter phosphate (small parts)
    'b_blued':  ((0.034, 0.040, 0.058), 0.24, 0.50, (0.62, 0.62, 0.64), 0.18, 1.0, 1.25, 0.14, None),      # polished blued steel
    'b_nitr':   ((0.040, 0.041, 0.044), 0.34, 0.45, (0.55, 0.55, 0.57), 0.22, 1.0, 0.80, 0.10, 'fine'),    # nitrided barrels
    'b_bright': ((0.300, 0.300, 0.305), 0.30, 0.80, (0.62, 0.62, 0.63), 0.20, 1.0, 0.50, 0.12, 'fine'),    # bare machined steel (bolts, pins)
    'b_bcg':    ((0.120, 0.120, 0.124), 0.32, 0.70, (0.55, 0.55, 0.56), 0.22, 1.0, 0.70, 0.14, 'fine'),    # bolt carrier
    'b_poly':   ((0.040, 0.040, 0.042), 0.60, 0.00, (0.13, 0.13, 0.135), 0.45, 0.0, 0.60, 0.22, 'cast'),  # black polymer
    'b_poly2':  ((0.056, 0.057, 0.060), 0.64, 0.00, (0.15, 0.15, 0.155), 0.45, 0.0, 0.60, 0.22, 'cast'),  # charcoal polymer (G36 receiver)
    'b_ptex':   ((0.036, 0.036, 0.038), 0.78, 0.00, (0.11, 0.11, 0.115), 0.55, 0.0, 0.35, 0.18, 'pyramid'),  # moulded grip texture
    'b_rubber': ((0.028, 0.028, 0.028), 0.90, 0.00, (0.06, 0.06, 0.06), 0.80, 0.0, 0.20, 0.15, 'stipple'),
    'b_fde':    ((0.235, 0.182, 0.118), 0.50, 0.18, (0.62, 0.60, 0.56), 0.28, 1.0, 0.85, 0.09, 'fine'),    # FDE anodised aluminium
    'b_fdep':   ((0.215, 0.165, 0.104), 0.66, 0.00, (0.40, 0.35, 0.27), 0.52, 0.0, 0.55, 0.22, 'cast'),   # FDE polymer
    'b_fdex':   ((0.205, 0.158, 0.100), 0.80, 0.00, (0.34, 0.29, 0.21), 0.60, 0.0, 0.40, 0.20, 'pyramid'),
    'b_ral':    ((0.180, 0.142, 0.072), 0.52, 0.16, (0.60, 0.58, 0.52), 0.28, 1.0, 0.85, 0.09, 'fine'),    # RAL8000 cerakote
    'b_ralp':   ((0.165, 0.130, 0.066), 0.68, 0.00, (0.36, 0.31, 0.21), 0.55, 0.0, 0.50, 0.22, 'cast'),
    'b_ralx':   ((0.160, 0.126, 0.064), 0.80, 0.00, (0.31, 0.27, 0.18), 0.60, 0.0, 0.40, 0.20, 'pyramid'),
    'b_smoke':  ((0.130, 0.080, 0.032), 0.24, 0.00, (0.26, 0.18, 0.10), 0.30, 0.0, 0.40, 0.16, None),      # translucent-look smoke polymer
    'b_steelg': ((0.115, 0.117, 0.120), 0.44, 0.45, (0.60, 0.60, 0.61), 0.24, 1.0, 0.90, 0.14, 'fine'),    # grey steel magazine
    'b_od':     ((0.082, 0.094, 0.058), 0.86, 0.00, (0.16, 0.17, 0.12), 0.85, 0.0, 0.40, 0.40, 'stipple'),  # olive nylon pouch
    'b_brass':  ((0.52, 0.36, 0.13), 0.30, 1.00, (0.78, 0.62, 0.36), 0.20, 1.0, 0.30, 0.12, None),
    'b_copper': ((0.45, 0.20, 0.10), 0.32, 1.00, (0.70, 0.40, 0.25), 0.22, 1.0, 0.30, 0.12, None),
    'b_gold':   ((0.62, 0.45, 0.14), 0.28, 1.00, (0.80, 0.66, 0.35), 0.20, 1.0, 0.30, 0.10, None),
    'b_white':  ((0.62, 0.62, 0.60), 0.50, 0.00, (0.62, 0.62, 0.60), 0.50, 0.0, 0.00, 0.05, None),
})
# wood: dark, light, breakup, wear, grain direction (Blender axis), band scale, distortion
gunlib.WOOD.update({
    'b_walnut': ((0.085, 0.037, 0.015), (0.150, 0.072, 0.031), (0.19, 0.10, 0.050), (0.30, 0.18, 0.10), 'Z', 48, 3.5),
    'b_hard':   ((0.200, 0.112, 0.052), (0.290, 0.170, 0.083), (0.33, 0.20, 0.10), (0.44, 0.30, 0.17), 'Z', 52, 3.0),
})

HD_TEX = {k: 2048 for k in ('rifle_g36c', 'rifle_hk416', 'rifle_mini14', 'rifle_44carb', 'battle_fal', 'battle_mk17', 'dmr', 'dmr_m1a', 'dmr_mk20', 'lmg')}
HD_JPEG = {k: 68 for k in HD_TEX}
HD_JPEG.update({'dmr': 58, 'dmr_mk20': 58, 'lmg': 62})


# ------------------------------------------------------------------ small helpers
def rail_b(G, *a, **kw):
    """G.rail without the bevel pass (base and teeth profiles are already chamfered): a third of the triangles."""
    ob = G.rail(*a, **kw)
    ob['bev'] = 0.0
    return ob


def rot_obj(ob, rot, pivot=(0, 0, 0)):
    _xform_three(ob, rot=rot, pivot=pivot)
    return ob


def move(ob, loc):
    _xform_three(ob, loc=loc)
    return ob


def ylathe(G, prof, x, y, z, seg=16, mat='b_park', part='body', bev=0.0, name='yl', up=True):
    """Lathe profile [(r, h)] around a vertical axis through (x, y, z) (h grows upward if up)."""
    ob = G.lathe(prof, 0, 0, seg, mat, part, bev=bev, name=name)
    rot_obj(ob, (-PI / 2 if up else PI / 2, 0, 0))
    return move(ob, (x, y, z))


def xlathe(G, prof, x, y, z, sgn=1, seg=16, mat='b_park', part='body', bev=0.0, name='xl'):
    """Lathe profile [(r, h)] around an axis along x through (x, y, z); h grows toward sgn*x."""
    ob = G.lathe(prof, 0, 0, seg, mat, part, bev=bev, name=name)
    rot_obj(ob, (0, sgn * PI / 2, 0))
    return move(ob, (x, y, z))


def lean(G, size=0.03, parts=None):
    """Single-segment bevels on every small piece (max dimension < size): halves their triangle count, the rounding
    still catches the light at view-model distance."""
    for part, lst in G.parts.items():
        if parts and part not in parts:
            continue
        for ob in lst:
            if ob.get('bev', 0.0) > 0 and int(ob.get('seg', 2)) >= 2 and max(ob.dimensions) < size:
                ob['seg'] = 1


def rivet(G, x, y, z, r=0.0019, part='body', mat='b_park2', h=0.0011):
    """Low-poly domed rivet head on a side face (x sign = side)."""
    return xlathe(G, [(0.0, -h), (r, -h), (r, 0.0), (r * 0.7, h * 0.6), (0.0, h)], x, y, z, 1 if x >= 0 else -1, 8, mat, part, name='rivet')


def knob(G, x, y, z, r, l, sgn=1, ridges=8, mat='b_park2', part='body', seg=16):
    """Knurled knob along x (sgn = side): ridged rim + domed cap."""
    prof = [(0.0, 0.0), (r * 0.7, 0.0)]
    for i in range(ridges + 1):
        prof.append((r if i % 2 == 0 else r * 0.9, l * 0.15 + l * 0.7 * i / ridges))
    prof += [(r * 0.8, l), (0.0, l)]
    return xlathe(G, prof, x, y, z, sgn, seg, mat, part, name='knob')


def qd_cup(G, x, y, z, sgn=-1, mat='b_park', part='body'):
    """Flush QD sling socket on a side face."""
    return xlathe(G, [(0.0, 0.0), (0.0064, 0.0), (0.0064, 0.0022), (0.0056, 0.0026), (0.0036, 0.0026), (0.0036, 0.0012), (0.0, 0.0012)], x, y, z, sgn, 16, mat, part, name='qd')


def swivel(G, x, y, z, part='body', mat='b_park', axis='x', r=0.0068):
    """Sling swivel loop hanging below a stud."""
    G.cyl(0.0028, 0.007, x, y - 0.0025, z, 'y', 10, mat, part, bev=0.0)
    G.torus(r, 0.0014, x, y - 0.006 - r, z, axis=axis, seg=16, seg2=6, mat=mat, part=part)


def prong_hider(G, z0, r, length, y, n=4, mat='b_park', part='body', open_front=True):
    """Open-prong flash hider (n prongs) with a threaded collar and wrench flats."""
    z1 = z0 - length
    prof = [(0.0, z0), (r * 0.86, z0), (r * 0.86, z0 - 0.004), (r, z0 - 0.0065), (r, z1 + 0.002), (r * 0.94, z1), (r * 0.66, z1), (r * 0.66, z0 - 0.016), (0.0, z0 - 0.016)]
    ob = G.lathe(prof, 0, y, 28, mat, part, bev=0.0004, name='hider')
    cuts = []
    for i in range(n):
        c = G.cutter(G.box, 0.0036, r * 1.4, length - 0.017 + (0.01 if open_front else -0.004), 0, r * 0.6, 0)
        rot_obj(c, (0, 0, (i + 0.5) * 2 * PI / n))
        move(c, (0, y, z0 - 0.017 - (length - 0.017 + (0.01 if open_front else -0.004)) / 2 + (0.005 if open_front else 0.0)))
        cuts.append(c)
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.004, r * 3, 0.006, sx * (r * 0.92 + 0.002), y, z0 - 0.009))
    cutall(G, ob, cuts)
    ob['seg'] = 1
    return ob


def ring_knurl(G, r0, r1, z0, z1, y, n=8, mat='b_park2', part='body', x=0.0, seg=24):
    """Ring with n raised grip ridges between z0 (rear) and z1 (front)."""
    prof = [(r0, z0)] + [(r1 if k % 2 == 0 else r1 - 0.0009, z0 + (z1 - z0) * k / n) for k in range(n + 1)] + [(r0, z1)]
    return G.lathe(prof, x, y, seg, mat, part, bev=0.0, closed=True, name='knurl', sharp=50)


def stanag_at(zc, y_top, y_bend, y_bot, sweep, y):
    """Centre z and tilt of a stanag() magazine body at height y (for studs / panels on its side)."""
    if y >= y_bend:
        return zc, 0.0
    drop = y_bend - y_bot
    th = 2 * math.atan2(sweep, drop)
    R = drop / math.sin(th)
    f = math.asin(max(-1.0, min(1.0, (y_bend - y) / R)))
    return zc - R + R * math.cos(f), f


def mag_b(G, zc, y_top, y_bend, y_bot, sweep, width, depth, mat, part='mag', round_r=0.0047, floor_mat=None, ribs=True, lips_mat=None):
    """Box magazine (copy of guns_hd.stanag with a separate floor-plate / lip finish): straight top, curved lower body
    lofted along an arc, pressed ribs, floor plate with tab, feed lips and a top round."""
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
    if ribs:
        for u0, u1, i0 in ((-depth * 0.36, -depth * 0.2, 1), (-depth * 0.08, depth * 0.24, 1), (depth * 0.34, depth * 0.42, 0)):
            pts = [(-width / 2 - 0.0007, u0), (width / 2 + 0.0007, u0), (width / 2 + 0.0007, u1), (-width / 2 - 0.0007, u1)]
            pp = path[i0:]
            pp = [(pp[0][0], pp[0][1] - 0.01, pp[0][2])] + pp[1:-1] + [(pp[-1][0] + 0.004 * math.sin(pp[-1][2]), pp[-1][1] + 0.004 * math.cos(pp[-1][2]), pp[-1][2])]
            rb = G.loft([ring(pt, pts) for pt in pp], mat, part, name='rib', sharp=50); rb['bev'] = 0.0005
    z, y, f = path[-1]
    fm = floor_mat or mat
    fp = G.box(width + 0.003, 0.0052, depth + 0.005, 0, y - 0.0012, z, fm, part, bev=0.0012)
    tab = G.box(width * 0.5, 0.002, 0.012, 0, y - 0.0046, z + 0.004, fm, part, bev=0.0006)
    for ob in (fp, tab):
        rot_obj(ob, (f, 0, 0), (0, y, z))
    lips = G.box(width - 0.001, 0.005, depth * 0.72, 0, y_top + 0.0015, zc + depth * 0.12, lips_mat or mat, part, bev=0.0006)
    hcut(G, lips, G.cutter(G.box, width * 0.5, 0.02, depth, 0, y_top + 0.004, zc))
    cartridge(G, width * 0.12, y_top + 0.0035, zc + depth * 0.44, round_r, depth * 0.62, depth * 0.3, part=part, neck=0.66)
    return body


def grip_a2(G, P, tilt, mat, tex, part='pgrip', width=0.0296, scale=1.0, finger=True):
    """AR / A2-pattern lofted pistol grip around P=(y, z) with a finger swell and textured side / back panels."""
    s = scale
    st = [(-0.006, 0.0190 * s, 0.0180 * s, width - 0.0036), (0.004, 0.0185 * s, 0.0180 * s, width - 0.0021), (0.017, 0.0176 * s, 0.0185 * s, width - 0.0006),
          (0.0275, (0.0208 if finger else 0.0180) * s, 0.0190 * s, width), (0.038, 0.0176 * s, 0.0196 * s, width), (0.060, 0.0176 * s, 0.0206 * s, width),
          (0.080, 0.0180 * s, 0.0210 * s, width - 0.0006), (0.090, 0.0184 * s, 0.0206 * s, width - 0.001), (0.093, 0.0172 * s, 0.0192 * s, width - 0.0024)]
    grip_loft(G, P, tilt, st, mat, part, n=24, p=3.0)
    side = G.cutter(G.prism, [(P[1] + 0.001 + u, P[0] - 0.054 + v) for u, v in rrect(0.026, 0.062, 0.005, 4)], 0.06, 0, 'poly')
    back = lbox(G, P, 0.019, 0.07, 0.02, 0, 0.052, -0.0265 * s, part=None, bev=0.0)
    grip_panels(G, P, tilt, st, [side, back], tex, part, n=24, p=3.0)
    G.pivot(part, 0, P[0], P[1])


def bipod_b(G, z_base, y_base, length, spread=0.017, part='body'):
    """Folded-forward bipod on a rail clamp: yoke with tension knob, telescoping legs, lock collars, rubber feet."""
    G.box(0.040, 0.013, 0.026, 0, y_base - 0.0055, z_base, 'b_anod', part, bev=0.0012, chamfer=0.003)
    G.cyl(0.0048, 0.046, 0, y_base - 0.008, z_base + 0.004, 'x', 12, 'b_park', part, bev=0.0)
    knob(G, 0.023, y_base - 0.008, z_base + 0.004, 0.0062, 0.006, 1, 4, 'b_park2', part, seg=12)
    for sx in (-1, 1):
        x = sx * spread
        G.lathe([(0.0, z_base - 0.004), (0.006, z_base - 0.004), (0.006, z_base - length * 0.56), (0.0, z_base - length * 0.56)], x, y_base - 0.011, 12, 'b_anod', part, bev=0.0004, name='leg')
        G.lathe([(0.0, z_base - length * 0.54), (0.0072, z_base - length * 0.54), (0.0072, z_base - length * 0.62), (0.0, z_base - length * 0.62)], x, y_base - 0.011, 8, 'b_park', part, bev=0.0, name='collar', sharp=25)
        G.lathe([(0.0, z_base - length * 0.6), (0.0046, z_base - length * 0.6), (0.0046, z_base - length), (0.0, z_base - length)], x, y_base - 0.011, 10, 'b_bright', part, bev=0.0, name='leg2')
        G.box(0.0105, 0.0125, 0.015, x, y_base - 0.011, z_base - length - 0.005, 'b_rubber', part, bev=0.002)
        G.cyl(0.0018, 0.03, x + sx * 0.0062, y_base - 0.011, z_base - 0.03, 'z', 6, 'b_bright', part, bev=0.0)


def scope_hd(G, y, z_obj, z_eye, ring_zs, rail_top, r_tube=0.0152, r_obj=0.026, r_eye=0.0215, part='sight', mat='b_anod', sunshade=0.0):
    """Variable rifle scope: lathed body with objective bell / sunshade, knurled power ring + throw lever, eyepiece with
    rubber ring, turret saddle with knurled elevation / windage caps and a side-focus knob, two split rings with cap
    screws on recoil-lug bases and cross-bolt nuts."""
    zf, zb = z_obj - sunshade, z_eye
    prof = [(r_obj - 0.0025, zf), (r_obj, zf - 0.0003), (r_obj, z_obj + 0.04), (r_tube + 0.0015, z_obj + 0.07), (r_tube, z_obj + 0.074),
            (r_tube, zb - 0.088), (r_tube + 0.001, zb - 0.084), (r_eye - 0.0018, zb - 0.062), (r_eye, zb - 0.056), (r_eye, zb - 0.004), (r_eye - 0.0015, zb),
            (r_eye - 0.0045, zb), (r_eye - 0.0045, zb - 0.014), (r_tube - 0.003, zb - 0.03), (r_tube - 0.003, z_obj + 0.03), (r_obj - 0.0045, z_obj + 0.012), (r_obj - 0.0045, zf)]
    G.lathe(prof, 0, y, 32, mat, part, bev=0.0004, closed=True, name='scope')
    ring_knurl(G, r_obj - 0.002, r_obj + 0.0007, z_obj + 0.018, z_obj + 0.004, y, 6, mat, part, seg=24)            # objective focus ring
    ring_knurl(G, r_eye - 0.002, r_eye + 0.0014, zb - 0.054, zb - 0.034, y, 8, 'b_rubber', part, seg=24)         # power ring
    lv = G.box(0.0042, 0.012, 0.006, 0.006, y + r_eye + 0.005, zb - 0.044, 'b_anod', part, bev=0.0008)            # throw lever
    rot_obj(lv, (0, 0, -0.5), (0, y, zb - 0.044))
    ring_knurl(G, r_eye - 0.002, r_eye + 0.0009, zb - 0.014, zb - 0.001, y, 4, 'b_rubber', part, seg=24)           # eyepiece rubber
    G.cyl(r_obj - 0.0042, 0.0012, 0, y, z_obj + 0.003, 'z', 32, mat='lens', part=part, bev=0)
    G.cyl(r_eye - 0.0045, 0.0012, 0, y, zb - 0.003, 'z', 32, mat='lens', part=part, bev=0)
    zt = (z_obj + zb) / 2 + 0.012
    G.extrude(rrect(0.026, 0.024, 0.006, 3, 0, y), zt + 0.016, zt - 0.016, mat, part, bev=0.0008, name='saddle')
    cap = [(0.0, 0.0), (0.0095, 0.0), (0.0095, 0.006)] + [(0.0108 if k % 2 == 0 else 0.0099, 0.006 + 0.0011 * k) for k in range(9)] + [(0.0098, 0.0165), (0.0, 0.0172)]
    ylathe(G, cap, 0, y + 0.011, zt, 20, 'b_park2', part, name='elev')
    xlathe(G, cap, 0.011, y, zt, 1, 20, 'b_park2', part, name='wind')
    xlathe(G, [(0.0, 0.0), (0.0105, 0.0), (0.0105, 0.004), (0.0125, 0.0045), (0.0125, 0.0095), (0.0110, 0.011), (0.0, 0.011)], -0.012, y, zt, -1, 24, mat, part, name='focus')
    for z in ring_zs:
        tube(G, r_tube, r_tube + 0.0036, z + 0.0075, z - 0.0075, 0, y, 24, mat=mat, part=part, bev=0.0)
        G.box(0.026, 0.0035, 0.015, 0, y + r_tube * 0.25, z, mat, part, bev=0.0006)                                # split-cap flats
        h = y - r_tube - rail_top
        G.prism([(z + 0.011, rail_top + 0.004), (z - 0.011, rail_top + 0.004), (z - 0.0075, y - r_tube * 0.4), (z + 0.0075, y - r_tube * 0.4)], 0.016, 0, mat, part, bev=0.001, name='ringleg')
        G.box(0.029, 0.0062, 0.018, 0, rail_top + 0.0022, z, mat, part, bev=0.0009, chamfer=0.0015)
        xlathe(G, [(0.0, 0.0), (0.0042, 0.0), (0.0042, 0.004), (0.0, 0.004)], 0.0145, rail_top + 0.0025, z, 1, 6, 'b_park2', part, name='nut')
        xcyl(G, 0.0016, 0.004, -0.0162, rail_top + 0.0025, z, 8, 'b_bright', part)
        for sx in (-1, 1):
            for dz in (-0.0042, 0.0042):
                G.screw(sx * 0.0135, y + r_tube * 0.25, z + dz, r=0.0016, part=part, mat='b_bright')


# ================================================================== G36C (rifle_g36c)
def rifle_g36c():
    """G36C-pattern compact 5.56: charcoal polymer receiver shell (chamfered top, recessed side panels, steel cross pins),
    right ejection port with the brass-deflector lump, folding top cocking handle; separate trigger-group housing with
    the big closed guard and lofted grip, ambidextrous selector, paddle magazine release; short ventilated handguard
    with side / bottom rails; open 4-prong hider; low carry handle with top rail, rear aperture and hooded front post
    (sight part); folding skeleton stock with hinge, latch and ribbed butt pad; smoke 30-rd magazine with coupling studs."""
    G = Gun('rifle_g36c')
    K, K2, KP, PK = 'b_poly2', 'b_poly', 'b_ptex', 'b_park'
    BY, RT = 0.05, 0.094
    # ---------------- receiver shell
    side = [(0.0705, 0.0852), (-0.2125, 0.0852), (-0.2180, 0.0800), (-0.2180, 0.0250), (-0.2080, 0.0205), (-0.1690, 0.0205), (-0.1700, -0.0090),
            (-0.1660, -0.0145), (-0.1010, -0.0145), (-0.0960, -0.0080), (-0.0950, 0.0215), (0.0705, 0.0215)]
    rec = G.prism(side, 0.0470, 0, K, bev=0.0, name='receiver')
    sec = [(-0.0222, -0.03), (0.0222, -0.03), (0.0232, 0.068), (0.0200, 0.0815), (0.0150, 0.0860), (-0.0150, 0.0860), (-0.0200, 0.0815), (-0.0232, 0.068)]
    G.intersect(rec, G.cutter(G.extrude, sec, 0.08, -0.23, K))
    cuts = [G.cutter(G.box, 0.0285, 0.06, 0.057, 0, -0.012, -0.1285),                                              # magazine well
            G.cutter(G.box, 0.012, 0.0155, 0.052, 0.0225, 0.0605, -0.050)]                                       # ejection port
    for sx in (-1, 1):
        cuts.append(G.cutter(G.prism, [(-0.088, 0.031), (0.046, 0.031), (0.058, 0.040), (0.058, 0.064), (-0.074, 0.064), (-0.088, 0.054)], 0.0024, sx * 0.0235, 'poly'))   # recessed side panel
        cuts.append(G.cutter(G.prism, [(-0.206, 0.030), (-0.175, 0.030), (-0.175, 0.070), (-0.206, 0.070)], 0.0024, sx * 0.0235, 'poly'))                                   # front insert recess
    cutall(G, rec, cuts)
    rec['bev'] = 0.0011; rec['seg'] = 2
    # steel insert plates + cross pins with retaining rings
    for sx in (-1, 1):
        G.box(0.0012, 0.036, 0.027, sx * 0.0226, 0.050, -0.1905, 'b_park', bev=0.0003)
        for (y, z, r) in ((0.034, 0.057, 0.0034), (0.034, -0.198, 0.0034), (0.060, -0.198, 0.0026), (0.052, -0.081, 0.0024), (0.040, 0.030, 0.0024)):
            pin(G, sx * 0.0236, y, z, r, 'b_park2')
    # bolt in the port, deflector lump, port rim
    G.cyl(0.0105, 0.056, 0.003, 0.0605, -0.05, 'z', 20, 'b_bcg', bev=0.0004)
    G.box(0.002, 0.004, 0.012, 0.0145, 0.0615, -0.040, 'b_bright', bev=0.0003)                                      # extractor
    G.prism([(-0.024, 0.052), (-0.024, 0.071), (-0.016, 0.0735), (0.006, 0.071), (0.012, 0.056)], 0.0060, 0.0255, K, bev=0.0016, name='deflector')
    # top rail (optics without the handle) + folding cocking handle (folded to the left)
    rail_b(G, 0, RT, 0.066, -0.205, mat='b_anod', w=0.0205)
    G.box(0.0085, 0.0062, 0.038, 0, 0.0884, -0.164, 'b_park', bev=0.0008)
    ch = G.prism([(-0.178, 0.0), (-0.200, 0.0), (-0.203, 0.006), (-0.197, 0.010), (-0.180, 0.010)], 0.0044, 0, K2, bev=0.0012, name='cocker')
    rot_obj(ch, (0, 0, PI / 2)); move(ch, (-0.0232, 0.0884, 0.0))
    knob(G, -0.0335, 0.0884, -0.1915, 0.0046, 0.009, -1, 6, K2)
    # ---------------- trigger-group housing + guard + controls
    th = [(0.0505, 0.0225), (-0.0950, 0.0225), (-0.0960, 0.0130), (-0.0860, 0.0070), (0.0300, 0.0060), (0.0505, 0.0110)]
    G.prism(th, 0.0400, 0, K2, bev=0.0018, seg=2, name='tgroup')
    go = [(-0.0860, 0.0080), (-0.0890, -0.0060)] + qb((-0.0890, -0.0060), (-0.0890, -0.0240), (-0.0700, -0.0260), 4)[1:] + [(-0.0050, -0.0260), (0.0080, -0.0140), (0.0120, 0.0070)]
    guard = G.prism(go, 0.0150, 0, K2, bev=0.0018, seg=2, name='guard')
    gi = [(-0.0790, 0.0090), (-0.0800, -0.0060)] + qb((-0.0800, -0.0060), (-0.0800, -0.0170), (-0.0680, -0.0180), 3)[1:] + [(-0.0080, -0.0180), (0.0010, -0.0090), (0.0040, 0.0090)]
    hcut(G, guard, G.cutter(G.prism, gi, 0.04, 0, 'poly'))
    G.prism(qb((-0.0425, 0.0070), (-0.0480, -0.0040), (-0.0400, -0.0130), 5) + qb((-0.0360, -0.0130), (-0.0420, -0.0040), (-0.0360, 0.0070), 5), 0.0060, 0, 'b_park2', bev=0.0008, name='trigger')
    G.prism([(-0.074, 0.0075), (-0.0745, 0.0005), (-0.0700, -0.0015), (-0.0690, 0.0075)], 0.0080, 0, 'b_park2', bev=0.0006, name='boltrel')   # bolt release lever in the guard
    for sx in (-1, 1):
        xcyl(G, 0.0058, 0.0028, sx * 0.0210, 0.0160, 0.0330, 18, 'b_park')
        lv = G.prism([(0.0330, 0.0185), (0.0330, 0.0135), (0.0095, 0.0105), (0.0080, 0.0140)], 0.0030, sx * 0.0228, 'b_park', bev=0.0008, name='selector')
        pin(G, sx * 0.0201, 0.0130, -0.0700, 0.0022, 'b_park2'); pin(G, sx * 0.0201, 0.0130, 0.0350, 0.0022, 'b_park2')
    G.prism([(-0.0960, 0.0040), (-0.0790, 0.0040), (-0.0775, -0.0080), (-0.0810, -0.0110), (-0.0960, -0.0080)], 0.0300, 0, K2, bev=0.0014, name='paddle')   # mag release paddle
    # ---------------- pistol grip (part of the trigger group on the real gun; separate part for grip mods)
    grip_a2(G, (0.014, 0.042), 0.26, K2, KP, finger=False)
    # ---------------- short ventilated handguard with side / bottom rails
    hgs = [(-0.0255, 0.040), (-0.0255, 0.062), (-0.0215, 0.0735), (-0.0125, 0.0790), (0.0125, 0.0790), (0.0215, 0.0735), (0.0255, 0.062), (0.0255, 0.040),
           (0.0225, 0.0285), (0.0140, 0.0235), (-0.0140, 0.0235), (-0.0225, 0.0285)]
    hg = G.extrude(hgs, -0.2105, -0.3500, K, bev=0.0, name='hg')
    cuts = [G.cutter(G.cyl, 0.0175, 0.2, 0, BY, -0.29, seg=20)]
    for i in range(4):
        for sx in (-1, 1):
            cuts.append(G.cutter(G.prism, [(-0.226 - i * 0.0155 + u, 0.0595 + v) for u, v in rrect(0.0105, 0.0072, 0.0034, 3)], 0.02, sx * 0.0255, 'poly'))
            cuts.append(G.cutter(G.prism, [(-0.226 - i * 0.0155 + u, 0.0430 + v) for u, v in rrect(0.0105, 0.0072, 0.0034, 3)], 0.02, sx * 0.0255, 'poly'))
    cuts.append(G.cutter(G.box, 0.008, 0.012, 0.09, 0, 0.0785, -0.27))                                              # top heat vent channel
    cutall(G, hg, cuts)
    hg['bev'] = 0.0010; hg['seg'] = 2
    for i in range(5):
        G.box(0.0036, 0.0036, 0.0058, 0, 0.0782, -0.233 - i * 0.017, K, bev=0.0006)                                 # vent bridges
    rail_b(G, -0.0255, BY, -0.288, -0.344, side='L', mat='b_anod', w=0.0195)['bev'] = 0.0
    rail_b(G, 0.0255, BY, -0.288, -0.344, side='R', mat='b_anod', w=0.0195)['bev'] = 0.0
    rail_b(G, 0, 0.0235, -0.236, -0.344, side='B', mat='b_anod', w=0.0195)['bev'] = 0.0
    G.lathe([(0.0115, -0.3495), (0.0175, -0.3495), (0.0175, -0.3540), (0.0115, -0.3540)], 0, BY, 24, 'b_park', bev=0.0004, closed=True, name='hgnut')
    # ---------------- barrel + 4-prong hider
    to_part(G, G.lathe([(0.0098, -0.2120), (0.0098, -0.3600), (0.0090, -0.3640), (0.0090, -0.4300)], 0, BY, 24, 'b_nitr', bev=0.0004, name='barrel'), 'barrel', (0, BY, -0.35))
    to_part(G, prong_hider(G, -0.428, 0.0118, 0.052, BY, 4, 'b_park'), 'mdev', (0, BY, -0.428))
    # ---------------- carry handle with irons + top rail (sight part)
    hp = [(0.0600, 0.0940), (0.0580, 0.1300), (0.0500, 0.1360), (-0.1800, 0.1360), (-0.1900, 0.1300), (-0.1960, 0.0940), (-0.1700, 0.0940), (-0.1660, 0.1170),
          (-0.1540, 0.1215), (0.0230, 0.1215), (0.0340, 0.1120), (0.0360, 0.0940)]
    hdl = G.prism(hp, 0.0300, 0, K, 'sight', bev=0.0, name='handle')
    G.intersect(hdl, G.cutter(G.extrude, [(-0.015, 0.08), (0.015, 0.08), (0.015, 0.128), (0.0115, 0.1365), (-0.0115, 0.1365), (-0.015, 0.128)], 0.08, -0.21, K))
    hcut(G, hdl, G.join_cutters([G.cutter(G.box, 0.004, 0.009, 0.15, sx * 0.015, 0.1265, -0.068) for sx in (-1, 1)]))   # side flutes
    hdl['bev'] = 0.0012; hdl['seg'] = 2
    rail_b(G, 0, 0.144, 0.012, -0.150, w=0.0195, part='sight', mat='b_anod')
    for z in (0.046, -0.183):                                                                                     # mounting bolts through the legs
        xcyl(G, 0.0042, 0.034, 0, 0.1020, z, 14, 'b_park', 'sight')
        for sx in (-1, 1):
            knob(G, sx * 0.0150, 0.1020, z, 0.0052, 0.0032, sx, 4, 'b_park2', 'sight')
    # rear aperture (sight line 0.15) on a block with windage screw
    G.box(0.0200, 0.0060, 0.0180, 0, 0.1390, 0.0420, K, 'sight', bev=0.0010, chamfer=0.0015)
    G.box(0.0060, 0.0040, 0.0060, 0, 0.1440, 0.0420, 'b_park', 'sight', bev=0.0005)
    tube(G, 0.0030, 0.0064, 0.0445, 0.0395, 0, 0.1500, 18, mat='b_park', part='sight', bev=0.0004)
    for sx in (-1, 1):
        G.prism([(0.0500, 0.1400), (0.0340, 0.1400), (0.0360, 0.1560), (0.0480, 0.1560)], 0.0026, sx * 0.0098, K, 'sight', bev=0.0005, seg=1, name='wing')
    xcyl(G, 0.0028, 0.0028, 0.0112, 0.1390, 0.0420, 10, 'b_park2', 'sight')
    # hooded front post
    G.box(0.0200, 0.0060, 0.0200, 0, 0.1385, -0.1780, K, 'sight', bev=0.0010)
    for sx in (-1, 1):
        G.prism([(-0.1700, 0.1360), (-0.1860, 0.1360), (-0.1840, 0.1555), (-0.1720, 0.1555)], 0.0026, sx * 0.0088, K, 'sight', bev=0.0005, seg=1, name='ear')
    G.prism([(-0.1750, 0.1400), (-0.1810, 0.1400), (-0.1800, 0.1515), (-0.1760, 0.1515)], 0.0030, 0, 'b_park', 'sight', bev=0.0003, seg=1, name='post')
    # ---------------- folding skeleton stock (deployed)
    hb = G.box(0.0400, 0.0560, 0.0200, 0, 0.0560, 0.0810, K2, 'stock', bev=0.0016, chamfer=0.0045)
    G.cyl(0.0050, 0.0600, 0.0180, 0.0560, 0.0835, 'y', 14, 'b_park2', 'stock', bev=0.0004)                          # hinge pin (right)
    G.box(0.0050, 0.0120, 0.0080, -0.0215, 0.0560, 0.0840, 'b_park', 'stock', bev=0.0008)                           # latch button
    sk = [(0.0920, 0.0850), (0.3080, 0.0840), (0.3180, 0.0760), (0.3180, -0.0400), (0.3040, -0.0480)] + qb((0.3040, -0.0480), (0.2000, -0.0300), (0.0920, 0.0300), 5)[1:]
    st = G.prism(sk, 0.0300, 0, K2, 'stock', bev=0.0, name='skel')
    G.intersect(st, G.cutter(G.extrude, [(-0.013, -0.06), (0.013, -0.06), (0.0150, 0.07), (0.0110, 0.0855), (-0.0110, 0.0855), (-0.0150, 0.07)], 0.08, 0.33, K2))
    win = [(0.1140, 0.0690), (0.2960, 0.0680), (0.2960, -0.0230)] + qb((0.2960, -0.0230), (0.2000, -0.0110), (0.1140, 0.0490), 4)[1:]
    cutall(G, st, [G.cutter(G.prism, win, 0.05, 0, 'poly'),
                   G.join_cutters([G.cutter(G.prism, [(0.130, 0.080), (0.285, 0.079), (0.285, 0.073), (0.130, 0.074)], 0.0016, sx * 0.0150, 'poly') for sx in (-1, 1)])])
    st['bev'] = 0.0022; st['seg'] = 2
    G.box(0.0045, 0.0060, 0.0180, 0, 0.0640, 0.2000, K2, 'stock', bev=0.0008)                                       # sling loop post
    pad = G.prism([(0.3170, 0.0880), (0.3300, 0.0860), (0.3320, -0.0460), (0.3170, -0.0520)], 0.0380, 0, 'b_rubber', 'stock', bev=0.0028, seg=2, name='pad')
    hcut(G, pad, G.join_cutters([G.cutter(G.box, 0.05, 0.0024, 0.0030, 0, 0.074 - i * 0.0115, 0.3318) for i in range(11)]))
    pad['seg'] = 1
    # ---------------- smoke 30-rd magazine with coupling studs
    MZ, YT, YB, YE, SW = -0.1285, 0.0160, -0.0280, -0.1420, 0.0320
    mag_b(G, MZ, YT, YB, YE, SW, 0.0255, 0.0520, 'b_smoke', round_r=0.0047, floor_mat='b_poly', lips_mat='b_poly')
    for k, yy in enumerate((-0.020, -0.075, -0.118)):
        zc, f = stanag_at(MZ, YT, YB, YE, SW, yy)
        s1 = xlathe(G, [(0.0, 0.0), (0.0034, 0.0), (0.0034, 0.0030), (0.0026, 0.0040), (0.0, 0.0040)], -0.0127, yy, zc - 0.012, -1, 12, 'b_poly', 'mag', name='stud')
        s2 = G.box(0.0040, 0.0090, 0.0110, 0.0145, yy, zc - 0.012, 'b_poly', 'mag', bev=0.0007)
        for ob in (s1, s2):
            rot_obj(ob, (f, 0, 0), (0, yy, zc))
    G.pivot('mag', 0, 0.0, -0.13)
    G.empty('muzzle', 0, BY, -0.48)
    G.empty('sight_anchor', 0, 0.15, -0.07)
    G.empty('eject', 0.03, 0.06, -0.05)
    return G



# ================================================================== AR-pattern pieces (HK416, M110)
def ar_upper_b(G, BY, RT, z_rear, z_front, mat, port_z=-0.053, hw=0.0176, spl=None, fa=True, ch_mat='b_anod', port_len=0.062):
    """Flat-top upper: round body + rail shelf cross-section, ejection port with the bolt carrier, open dust cover on
    its hinge rod, brass deflector, forward assist, charging handle with latch, receiver rail."""
    top = RT - 0.0084
    spl = BY - 0.018 if spl is None else spl
    half = [(hw - 0.0021, spl), (hw - 0.0008, spl + 0.006), (hw, BY - 0.006), (hw, BY + 0.006), (hw - 0.001, BY + 0.012), (hw * 0.73, BY + 0.0188), (0.0115, BY + 0.0215), (0.0115, top)]
    sec = half + [(-x, y) for x, y in reversed(half)]
    upper = G.extrude(sec, z_rear, z_front, mat, bev=0.0007, name='upper')
    hcut(G, upper, G.cutter(G.box, 0.012, 0.0145, port_len, hw - 0.0015, BY + 0.0005, port_z))
    G.cyl(0.0126, port_len + 0.006, 0, BY, port_z, 'z', 24, 'b_bcg', bev=0.0004)                                      # bolt carrier
    G.box(0.0016, 0.0146, port_len + 0.001, hw + 0.0023, spl + 0.0038, port_z, mat, bev=0.0004, rot=(0, 0, -0.26))    # open dust cover
    G.box(0.0022, 0.004, 0.012, hw + 0.0046, spl + 0.0005, port_z, mat, bev=0.0005, rot=(0, 0, -0.26))               # cover latch
    G.cyl(0.0017, port_len + 0.016, hw + 0.0005, spl + 0.0102, port_z, 'z', 10, 'b_bright')                          # hinge rod
    G.prism([(port_z + 0.034, BY - 0.0085), (port_z + 0.034, BY + 0.0095), (port_z + 0.041, BY + 0.011), (port_z + 0.055, BY + 0.0075), (port_z + 0.059, BY - 0.0065)],
            0.0075, hw + 0.0007, mat, bev=0.0016, name='deflector')
    if fa:
        FA = dict(rot=(0, 0.17, 0), pivot=(hw + 0.001, BY + 0.0088, port_z + 0.057))
        G.lathe([(0.0, port_z + 0.057), (0.0073, port_z + 0.057), (0.0073, port_z + 0.091), (0.0, port_z + 0.091)], hw + 0.001, BY + 0.0088, 18, mat, bev=0.0006, name='fa', **FA)
        G.lathe([(0.0, port_z + 0.089), (0.0054, port_z + 0.089), (0.0054, port_z + 0.098), (0.0068, port_z + 0.0985), (0.0068, port_z + 0.103), (0.0058, port_z + 0.104), (0.0, port_z + 0.104)],
                hw + 0.001, BY + 0.0088, 14, 'b_park', bev=0.0, name='fabtn', **FA)
    zc = z_rear
    G.box(0.020, 0.0064, 0.0145, 0, top - 0.0034, zc + 0.0075, ch_mat, bev=0.0008)                                    # charging handle
    G.box(0.045, 0.0062, 0.0085, 0, top - 0.0034, zc + 0.0135, ch_mat, bev=0.001, chamfer=0.0022)
    G.box(0.0125, 0.0045, 0.0125, -0.0175, top - 0.0034, zc + 0.008, 'b_park', bev=0.0008)                            # latch
    rail_b(G, 0, RT, z_rear - 0.002, z_front + 0.001, mat=mat)
    for sx in (-1, 1):
        pin(G, sx * (hw + 0.0002), BY - 0.004, z_front + 0.012, 0.0018, 'b_park2')
    return upper


def ar_lower_b(G, SPL, z_rear, mw_front, mw_back, mw_bot, bottom, width, mat, mw_width=0.0325, mag_w=0.0245, ctrl='b_park', y_tower=0.056, ambi=False, guard_big=False):
    """Lower receiver: receiver-extension tower, flared magazine well with the bevelled mouth, flat / flared trigger
    guard, trigger, bolt catch with serrations, selector, fenced magazine button, takedown / pivot pins."""
    G.lathe([(0.0, z_rear - 0.018), (0.0188, z_rear - 0.018), (0.0188, z_rear), (0.0, z_rear)], 0, y_tower, 28, mat, bev=0.0007, name='tower')
    lr = [(z_rear, SPL), (mw_back - 0.004, SPL), (mw_back - 0.004, bottom), (z_rear - 0.010, bottom)] + qb((z_rear - 0.010, bottom), (z_rear + 0.0025, bottom + 0.002), (z_rear + 0.0015, bottom + 0.018), 4)[1:]
    G.prism(lr, width, 0, mat, bev=0.0011, name='lower')
    mw = [(mw_back, SPL), (mw_front + 0.003, SPL), (mw_front - 0.0005, SPL - 0.004), (mw_front + 0.0005, SPL - 0.010), (mw_front + 0.008, SPL - 0.0155), (mw_front + 0.017, SPL - 0.0165),
          (mw_front + 0.0215, mw_bot + 0.0025), (mw_front + 0.0255, mw_bot), (mw_back - 0.005, mw_bot + 0.004), (mw_back, mw_bot + 0.009), (mw_back, bottom)]
    well = G.prism(mw, mw_width, 0, mat, bev=0.0011, name='magwell')
    hcut(G, well, G.cutter(G.box, mag_w, 0.12, (mw_back - mw_front) - 0.024, 0, mw_bot + 0.03, (mw_front + mw_back) / 2 + 0.0025))
    gb = bottom - 0.020
    if guard_big:
        tg = [(mw_back - 0.002, bottom - 0.004), (mw_back - 0.006, gb + 0.0015)] + qb((mw_back - 0.006, gb + 0.0015), (mw_back - 0.004, gb - 0.006), (mw_back + 0.012, gb - 0.006), 3)[1:] + \
             [(-0.010, gb - 0.006), (0.006, gb - 0.002), (0.0155, gb + 0.012), (0.016, bottom + 0.001), (0.0195, bottom + 0.001), (0.019, gb + 0.010), (0.010, gb - 0.0085), (-0.010, gb - 0.0095),
              (mw_back + 0.010, gb - 0.0095)] + qb((mw_back + 0.010, gb - 0.0095), (mw_back - 0.009, gb - 0.009), (mw_back - 0.0095, gb + 0.002), 3)[1:] + [(mw_back - 0.006, bottom - 0.004)]
    else:
        tg = [(mw_back - 0.002, gb + 0.0045), (-0.004, gb + 0.0015), (0.010, gb + 0.0045), (0.0155, bottom - 0.008), (0.016, bottom + 0.001), (0.0195, bottom + 0.001), (0.019, bottom - 0.009),
              (0.0125, gb - 0.0005), (-0.004, gb - 0.0018), (mw_back - 0.002, gb + 0.0012)]
    G.prism(tg, 0.0118, 0, mat, bev=0.0007, name='guard')
    G.prism(qb((-0.0405, bottom + 0.001), (-0.0465, bottom - 0.010), (-0.0385, bottom - 0.0182), 5) + qb((-0.0352, bottom - 0.018), (-0.0405, bottom - 0.010), (-0.0340, bottom + 0.001), 5),
            0.0062, 0, 'b_park2', bev=0.001, seg=2, name='trigger')
    hw = width / 2
    sides = (-1, 1) if ambi else (-1,)
    for sx in sides:                                                                                                # bolt catch (serrated paddle)
        G.prism([(mw_back + 0.002, SPL + 0.0125), (mw_back - 0.012, SPL + 0.0125), (mw_back - 0.0135, SPL + 0.001), (mw_back - 0.0095, SPL - 0.009), (mw_back - 0.0015, SPL - 0.009),
                 (mw_back + 0.003, SPL + 0.001)], 0.0032, sx * (hw + 0.0035), ctrl, bev=0.0008, name='boltcatch')
        for i in range(4):
            G.box(0.0012, 0.0012, 0.011, sx * (hw + 0.0055), SPL + 0.010 - i * 0.0026, mw_back - 0.005, ctrl, bev=0.0)
    for sx in (-1, 1) if ambi else (-1,):                                                                           # selector
        xcyl(G, 0.0054, 0.0026, sx * (hw + 0.001), SPL - 0.0125, 0.0225, 16, ctrl)
        G.box(0.0032, 0.0056, 0.0215, sx * (hw + 0.003), SPL - 0.0125, 0.0125, ctrl, bev=0.001, chamfer=0.0012)
    if not ambi:
        xcyl(G, 0.0042, 0.002, hw + 0.0008, SPL - 0.0125, 0.0225, 14, ctrl)
    G.box(0.0042, 0.0078, 0.0112, hw + 0.0021, SPL - 0.0162, mw_back + 0.0055, ctrl, bev=0.0008, chamfer=0.001)          # magazine button
    G.prism([(mw_back + 0.013, SPL - 0.0222), (mw_back - 0.0035, SPL - 0.0222), (mw_back - 0.0035, SPL - 0.0252), (mw_back + 0.013, SPL - 0.0252)], 0.0042, hw + 0.0008, mat, bev=0.0008, name='fence')
    for sx in (-1, 1):
        pin(G, sx * (mw_width / 2 + 0.0002), SPL - 0.0075, mw_front + 0.0065, 0.0034, ctrl)
        pin(G, sx * (hw + 0.0002), SPL - 0.0075, z_rear - 0.023, 0.0034, ctrl)
        pin(G, sx * (hw + 0.0002), SPL - 0.0185, -0.043, 0.0019)
        pin(G, sx * (hw + 0.0002), SPL - 0.0115, -0.021, 0.0019)
        pin(G, sx * 0.0062, gb + 0.0045, 0.0165, 0.0013)


def buffer_b(G, z0, z1, y, mat='b_anod', part='stock', ribbed=True):
    """Receiver extension: end plate with sling loop, staked castle nut, tube with the bottom index rib."""
    G.box(0.030, 0.037, 0.004, 0, y - 0.0055, z0 + 0.002, 'b_park', part, bev=0.0008, chamfer=0.004)
    G.torus(0.0046, 0.0012, -0.0175, y - 0.006, z0 + 0.003, axis='z', seg=12, seg2=6, mat='b_park', part=part)
    cn = G.lathe([(0.0, z0 + 0.004), (0.0174, z0 + 0.004), (0.0174, z0 + 0.0145), (0.0, z0 + 0.0145)], 0, y, 24, 'b_park', part, bev=0.0, name='castle')
    cs = []
    for i in range(6):
        c = G.cutter(G.box, 0.005, 0.006, 0.006, 0, 0.0174, z0 + 0.0135)
        rot_obj(c, (0, 0, i * PI / 3)); move(c, (0, y, 0))
        cs.append(c)
    hcut(G, cn, G.join_cutters(cs))
    G.lathe([(0.0, z0 + 0.0145), (0.0146, z0 + 0.0145), (0.0146, z1 - 0.0015), (0.0132, z1), (0.0, z1)], 0, y, 24, mat, part, bev=0.0005, name='tube')
    if ribbed:
        rib = G.box(0.0085, 0.0085, z1 - z0 - 0.05, 0, y - 0.0175, (z0 + z1) / 2 + 0.012, mat, part, bev=0.0005, seg=1)
        hcut(G, rib, G.join_cutters([G.cutter(G.cyl, 0.0026, 0.02, 0, y - 0.02, z0 + 0.03 + i * 0.0135, 'y', 10) for i in range(5)]))


def keyhole_guard(G, z0, z1, BY, hw, top, bot, mat, pitch=0.045, first=None, slot_len=0.026, wall=0.0042, sides_from=None):
    """Free-float handguard (HKey look): flat sides, chamfered corners, keyhole slots along the sides and lower
    diagonals, a row of round vent holes up top."""
    ch = hw * 0.42
    sec = [(-hw + ch, bot), (hw - ch, bot), (hw, bot + ch), (hw, top - ch * 0.6), (hw - ch * 0.6, top), (-hw + ch * 0.6, top), (-hw, top - ch * 0.6), (-hw, bot + ch)]
    hg = G.extrude(sec, z0, z1, mat, bev=0.0, name='hg')
    yc = (top + bot) / 2
    inner = [(x * (1 - wall / hw), yc + (y - yc) * (1 - 2 * wall / (top - bot))) for x, y in sec]
    cuts = [G.cutter(G.extrude, inner, z0 + 0.010, z1 - 0.010, mat)]
    n = int((abs(z1 - z0) - 0.03) / pitch)
    zs = first if first is not None else z0 - 0.024 - slot_len / 2
    side, holes, botc, diag, up = [], [], [], [], []
    for i in range(n + 1):
        z = zs - i * pitch
        if z - slot_len / 2 < z1 + 0.012:
            break
        for sx in (-1, 1):
            kh = rrect(slot_len, 0.0062, 0.0031, 3, 0, 0)
            side.append(G.cutter(G.prism, [(z + u, yc + v) for u, v in kh], 0.012, sx * hw, mat))
            holes.append(G.cutter(G.cyl, 0.0052, 0.012, sx * hw, yc, z + slot_len / 2 - 0.002, 'x', 12))
            c = G.cutter(G.extrude, rrect(0.0058, 0.012, 0.0029, 3, 0, 0), z + slot_len / 2 - 0.004, z - slot_len / 2 + 0.004, mat)
            rot_obj(c, (0, 0, sx * PI / 4)); move(c, (sx * (hw - ch / 2), bot + ch / 2, 0))
            diag.append(c)
            c = G.cutter(G.cyl, 0.0030, 0.016, 0, 0, z - pitch / 2, 'y', 10)
            rot_obj(c, (0, 0, -sx * 0.9), (0, 0, z - pitch / 2)); move(c, (sx * (hw - ch * 0.3), top - ch * 0.3, 0))
            up.append(c)
        botc.append(G.cutter(G.extrude, rrect(0.0062, 0.014, 0.0031, 3, 0, bot), z + slot_len / 2, z - slot_len / 2, mat))
    cutall(G, hg, cuts + [G.join_cutters(side), G.join_cutters(holes), G.join_cutters(botc), G.join_cutters(diag), G.join_cutters(up)])
    hg['seg'] = 1; hg['bev'] = 0.0007
    return hg


def hk_drum(G, z, rail_top, y_line, part='sight', mat='b_park'):
    """Rotary diopter drum rear sight on a rail clamp (four apertures on the drum)."""
    G.box(0.0225, 0.0062, 0.026, 0, rail_top + 0.002, z, mat, part, bev=0.0009, chamfer=0.0015)
    G.prism([(z + 0.012, rail_top + 0.004), (z - 0.012, rail_top + 0.004), (z - 0.009, y_line - 0.006), (z + 0.009, y_line - 0.006)], 0.0175, 0, mat, part, bev=0.0012, name='drumbase')
    for sx in (-1, 1):
        G.prism([(z + 0.0085, y_line - 0.008), (z - 0.0085, y_line - 0.008), (z - 0.0085, y_line + 0.004), (z + 0.0085, y_line + 0.004)], 0.0026, sx * 0.0102, mat, part, bev=0.0005, seg=1, name='cheek')
    d = G.lathe([(0.0, -0.0088), (0.0072, -0.0088), (0.0080, -0.0078), (0.0080, 0.0078), (0.0072, 0.0088), (0.0, 0.0088)], 0, 0, 8, 'b_park2', part, bev=0.0004, phase=PI / 8, name='drum')
    rot_obj(d, (0, PI / 2, 0)); move(d, (0, y_line, z))
    hcut(G, d, G.cutter(G.cyl, 0.0016, 0.03, 0, y_line, z, 'z', 10))
    xcyl(G, 0.0032, 0.003, 0.0118, y_line - 0.004, z, 12, 'b_bright', part)
    G.screw(-0.0115, rail_top + 0.003, z, r=0.0022, part=part)


def prs_stock(G, z0, y_tube, mat, part='stock', z_end=0.338, top=0.072, bot=-0.052):
    """PRS-style fixed precision stock on the receiver extension: tube sleeve, deep comb with a cheek riser and its
    knob, length-of-pull spacer + knob, rubber pad, monopod rail under the toe, QD cups."""
    G.extrude(rrect(0.036, 0.034, 0.008, 3, 0, y_tube - 0.002), z0 + 0.018, z0 + 0.075, mat, part, bev=0.0012, name='sleeve')
    sk = [(z0 + 0.070, top - 0.004), (z_end - 0.010, top - 0.002), (z_end, top - 0.010), (z_end, bot + 0.004), (z_end - 0.012, bot), (z_end - 0.07, bot + 0.004)] + \
         qb((z_end - 0.07, bot + 0.004), (z0 + 0.13, y_tube - 0.05), (z0 + 0.075, y_tube - 0.018), 5)[1:]
    st = G.prism(sk, 0.044, 0, mat, part, bev=0.0, name='prs')
    G.intersect(st, G.cutter(G.extrude, [(-0.019, bot - 0.02), (0.019, bot - 0.02), (0.022, y_tube - 0.02), (0.022, top - 0.012), (0.016, top + 0.003), (-0.016, top + 0.003), (-0.022, top - 0.012), (-0.022, y_tube - 0.02)],
                                      z0, z_end + 0.02, mat))
    cutall(G, st, [G.cutter(G.prism, [(z0 + 0.150, y_tube - 0.004), (z_end - 0.040, y_tube - 0.004), (z_end - 0.040, bot + 0.018), (z_end - 0.072, bot + 0.020)] +
                           qb((z_end - 0.072, bot + 0.020), (z0 + 0.19, y_tube - 0.045), (z0 + 0.150, y_tube - 0.022), 3)[1:], 0.06, 0, mat)])
    st['bev'] = 0.0024; st['seg'] = 2
    G.loftz([(z0 + 0.120, rrect(0.026, 0.012, 0.005, 3, 0, top + 0.002)), (z0 + 0.128, rrect(0.034, 0.018, 0.008, 3, 0, top + 0.006)),
             (z_end - 0.032, rrect(0.034, 0.018, 0.008, 3, 0, top + 0.006)), (z_end - 0.024, rrect(0.026, 0.012, 0.005, 3, 0, top + 0.002))], 'b_rubber', part, name='cheek', sharp=50)
    for z in (z0 + 0.150, z_end - 0.05):
        G.cyl(0.0035, 0.012, 0, top - 0.002, z, 'y', 10, 'b_bright', part, bev=0.0003)
    knob(G, -0.0225, y_tube + 0.006, z0 + 0.118, 0.0088, 0.009, -1, 6, 'b_anod', part, seg=14)
    knob(G, -0.0225, bot + 0.034, z_end - 0.018, 0.0088, 0.009, -1, 6, 'b_anod', part, seg=14)
    G.prism([(z_end, top - 0.008), (z_end + 0.006, top - 0.008), (z_end + 0.006, bot + 0.002), (z_end, bot + 0.002)], 0.040, 0, 'b_anod', part, bev=0.0008, name='lop')
    pad = G.prism([(z_end + 0.006, top - 0.004), (z_end + 0.020, top - 0.005), (z_end + 0.022, bot - 0.001), (z_end + 0.006, bot - 0.004)], 0.046, 0, 'b_rubber', part, bev=0.003, seg=2, name='pad')
    hcut(G, pad, G.join_cutters([G.cutter(G.box, 0.06, 0.0024, 0.003, 0, top - 0.012 - i * 0.012, z_end + 0.0215) for i in range(int((top - bot - 0.016) / 0.012))]))
    pad['seg'] = 1
    rail_b(G, 0, bot + 0.0005, z_end - 0.020, z_end - 0.078, w=0.018, side='B', part=part, mat='b_anod')
    qd_cup(G, -0.0222, y_tube - 0.03, z_end - 0.05, -1, 'b_park', part)


# ================================================================== HK416A5 (rifle_hk416)
def rifle_hk416():
    """HK416A5-pattern piston carbine (legendary, RAL8000): flat-top upper with dust cover, deflector and forward
    assist; ambidextrous lower with the flared A5 guard; free-float keyhole-slot rail with full top rail, short side
    and bottom rails, gas block / regulator under the rail end; nitride barrel, birdcage hider; flip front sight and
    rotary diopter drum rear (sight part); slim stock on a ribbed receiver extension; grey steel magazine."""
    G = Gun('rifle_hk416')
    R, RP, RX, PK = 'b_ral', 'b_ralp', 'b_ralx', 'b_park'
    BY, RT, SPL = 0.05, 0.094, 0.034
    ar_upper_b(G, BY, RT, 0.072, -0.19, R, port_z=-0.047, hw=0.0184, spl=SPL, fa=True, ch_mat=PK)
    ar_lower_b(G, SPL, 0.072, -0.158, -0.098, -0.005, 0.010, 0.0290, R, mw_width=0.0335, mag_w=0.0245, ctrl=PK, y_tower=0.054, ambi=True, guard_big=True)
    grip_a2(G, (0.014, 0.039), 0.30, RP, RX, finger=False, width=0.0305)
    # free-float rail + barrel nut ring + gas block / regulator
    keyhole_guard(G, -0.190, -0.505, BY, 0.0255, 0.0856, 0.022, R, pitch=0.048)
    rail_b(G, 0, 0.0228, -0.390, -0.495, side='B', mat=R)['bev'] = 0.0
    rail_b(G, 0.0255, BY + 0.002, -0.440, -0.495, side='R', mat=R)['bev'] = 0.0
    rail_b(G, -0.0255, BY + 0.002, -0.440, -0.495, side='L', mat=R)['bev'] = 0.0
    G.extrude(chamfer_rect(0.054, 0.066, 0.012, 0, 0.0535), -0.1885, -0.1975, R, bev=0.001, name='nutring')
    for sx in (-1, 1):
        for z in (-0.215, -0.480):
            G.screw(sx * 0.0256, 0.072, z, r=0.0019, mat='b_bright')
    G.lathe([(0.0, -0.498), (0.0112, -0.498), (0.0112, -0.522), (0.0, -0.522)], 0, BY + 0.0005, 20, PK, bev=0.0005, name='gasblock')
    G.box(0.024, 0.014, 0.022, 0, BY + 0.017, -0.510, PK, bev=0.0012, chamfer=0.003)
    G.lathe([(0.0, -0.519), (0.0062, -0.519), (0.0062, -0.5245), (0.0070, -0.525), (0.0070, -0.531), (0.0050, -0.533), (0.0, -0.533)], 0, BY + 0.023, 14, 'b_park2', bev=0.0003, name='regulator')
    to_part(G, G.lathe([(0.0098, -0.190), (0.0098, -0.540), (0.0090, -0.544), (0.0090, -0.600)], 0, BY, 24, 'b_nitr', bev=0.0004, name='barrel'), 'barrel', (0, BY, -0.505))
    hd, ws = birdcage(G, -0.598, 0.0112, 0.062, BY, mat=PK)
    to_part(G, hd, 'mdev', (0, BY, -0.598)); to_part(G, ws, 'mdev')
    # irons (sight line 0.118)
    flip_sight_front(G, -0.487, RT, 0.118, mat=PK)
    hk_drum(G, 0.056, RT, 0.118, mat=PK)
    # slim stock on the receiver extension
    buffer_b(G, 0.069, 0.255, 0.054, 'b_anod')
    secs = [(0.120, 0.0200, 0.0300, 0.0120), (0.126, 0.0212, 0.0285, 0.0128), (0.190, 0.0212, 0.0040, 0.0128), (0.290, 0.0212, -0.0260, 0.0140),
            (0.318, 0.0212, -0.0360, 0.0165), (0.322, 0.0208, -0.0400, 0.0170)]
    sb = G.loftz([(z, keyhole(Rr, 0.0545 + 0.0005 * (i > 1), yb, hw)) for i, (z, Rr, yb, hw) in enumerate(secs)], RP, 'stock', name='a5stock', sharp=40)
    cutall(G, sb, [G.cutter(G.cyl, 0.0150, 0.3, 0, 0.054, 0.2, seg=24),
                   G.cutter(G.prism, [(0.200, 0.0280), (0.290, 0.0280), (0.290, -0.0060), (0.228, 0.0120)], 0.06, 0, 'poly'),
                   G.cutter(G.prism, [(0.304 + u, -0.025 + v) for u, v in rrect(0.016, 0.006, 0.0029, 3)], 0.06, 0, 'poly')])
    sb['bev'] = 0.0010
    G.loftz([(0.150, rrect(0.024, 0.010, 0.004, 3, 0, 0.0745)), (0.158, rrect(0.030, 0.016, 0.007, 3, 0, 0.0770)), (0.300, rrect(0.030, 0.018, 0.007, 3, 0, 0.0790)),
             (0.310, rrect(0.024, 0.012, 0.004, 3, 0, 0.0770))], RP, 'stock', name='cheek', sharp=50)
    G.prism([(0.126, 0.0300), (0.162, 0.0185), (0.163, 0.0135), (0.159, 0.0118), (0.126, 0.0225)], 0.0125, 0, PK, 'stock', bev=0.0012, name='latch')
    bp = G.prism([(0.3200, 0.0830), (0.3330, 0.0815), (0.3345, -0.0410), (0.3200, -0.0428)], 0.0390, 0, 'b_rubber', 'stock', bev=0.0024, seg=2, name='butt')
    hcut(G, bp, G.join_cutters([G.cutter(G.box, 0.05, 0.0024, 0.003, 0, 0.072 - i * 0.0115, 0.3345) for i in range(10)]))
    bp['seg'] = 1
    qd_cup(G, -0.0130, 0.030, 0.270, -1, PK, 'stock')
    # grey steel magazine
    mag_b(G, -0.128, 0.012, -0.030, -0.140, 0.026, 0.0240, 0.054, 'b_steelg', round_r=0.0047, floor_mat='b_poly')
    G.pivot('mag', 0, 0.0, -0.13)
    G.empty('muzzle', 0, BY, -0.66)
    G.empty('sight_anchor', 0, 0.118, -0.07)
    G.empty('eject', 0.03, 0.06, -0.05)
    return G


# ================================================================== M110 / SR-25 pattern (dmr)
def dmr():
    """M110-pattern 7.62 marksman rifle: FDE AR-10 upper / lower (larger receiver section, deflector, forward assist,
    charging handle), long free-float rail with a continuous top rail and bolted rail segments, gas block hidden in
    the rail, folded bipod on the rail end, QD suppressor-mount brake, PRS-style stock, black 20-rd steel magazine,
    3.5-10x scope in rings."""
    G = Gun('dmr')
    T, TP, TX, PK, K = 'b_fde', 'b_fdep', 'b_fdex', 'b_park', 'b_poly'
    BY, RT, SPL = 0.05, 0.084, 0.033
    ar_upper_b(G, BY, RT, 0.092, -0.250, T, port_z=-0.058, hw=0.0196, spl=SPL, fa=True, ch_mat=PK, port_len=0.074)
    ar_lower_b(G, SPL, 0.092, -0.1815, -0.0985, -0.013, 0.008, 0.0330, T, mw_width=0.0370, mag_w=0.0285, ctrl=PK, y_tower=0.053)
    grip_a2(G, (0.010, 0.058), 0.30, K, 'b_ptex', width=0.0300)
    # long free-float rail: flat-sided tube, continuous top rail, bolted rail segments
    hs = [(-0.0270, 0.0200), (0.0270, 0.0200)]
    sec = [(-0.0200, 0.0110), (0.0200, 0.0110), (0.0270, 0.0180), (0.0270, 0.0690), (0.0215, 0.0755), (-0.0215, 0.0755), (-0.0270, 0.0690), (-0.0270, 0.0180)]
    hg = G.extrude(sec, -0.2500, -0.6100, T, bev=0.0, name='hg')
    cuts = [G.cutter(G.extrude, [(x * 0.84, 0.043 + (y - 0.043) * 0.86) for x, y in sec], -0.24, -0.62, T)]
    for i in range(6):
        z = -0.290 - i * 0.052
        for sx in (-1, 1):
            cuts.append(G.cutter(G.prism, [(z + u, 0.046 + v) for u, v in rrect(0.032, 0.0075, 0.0037, 3)], 0.02, sx * 0.027, 'poly'))
            if i % 2 == 0:
                cuts.append(G.cutter(G.prism, [(z + u, 0.029 + v) for u, v in rrect(0.020, 0.0060, 0.0029, 3)], 0.02, sx * 0.027, 'poly'))
        cuts.append(G.cutter(G.extrude, rrect(0.0075, 0.030, 0.0037, 3, 0, 0.011), z + 0.016, z - 0.016, 'poly'))
    cutall(G, hg, cuts)
    hg['bev'] = 0.0008; hg['seg'] = 1
    rail_b(G, 0, RT, 0.090, -0.608, mat=T)
    G.extrude([(-0.0215, 0.0740), (0.0215, 0.0740), (0.0215, 0.0755), (-0.0215, 0.0755)], -0.25, -0.61, T, bev=0.0, name='railbase')
    for (x, z0, z1, side) in ((-0.027, -0.41, -0.47, 'L'), (0.027, -0.53, -0.59, 'R')):
        rail_b(G, x, 0.043, z0, z1, side=side, mat=T)['bev'] = 0.0
        for z in (z0 - 0.008, z1 + 0.008):
            G.screw(x + (0.0062 if x > 0 else -0.0062), 0.043, z, r=0.0016, mat='b_bright')
    rail_b(G, 0, 0.011, -0.53, -0.60, side='B', mat=T)['bev'] = 0.0
    G.extrude(chamfer_rect(0.058, 0.070, 0.012, 0, 0.045), -0.2470, -0.2560, T, bev=0.001, name='nutring')
    for sx in (-1, 1):
        for z in (-0.268, -0.588):
            G.screw(sx * 0.0271, 0.062, z, r=0.0018, mat='b_bright')
    qd_cup(G, -0.0271, 0.030, -0.262, -1, PK)
    # folded bipod on the rail end
    bipod_b(G, -0.565, 0.0035, 0.17, spread=0.0145)
    # barrel + QD brake
    to_part(G, G.lathe([(0.0118, -0.250), (0.0118, -0.600), (0.0108, -0.608), (0.0108, -0.760)], 0, BY, 24, 'b_nitr', bev=0.0004, name='barrel'), 'barrel', (0, BY, -0.61))
    mb = G.lathe([(0.0, -0.758), (0.0135, -0.758), (0.0145, -0.762), (0.0145, -0.772)] + [(0.0145 if k % 2 == 0 else 0.0137, -0.772 - k * 0.0034) for k in range(1, 8)] +
                 [(0.0136, -0.799), (0.0128, -0.802), (0.0128, -0.808), (0.0145, -0.811), (0.0145, -0.845), (0.0120, -0.850), (0.0, -0.850)], 0, BY, 24, PK, bev=0.0004, name='brake')
    cuts = [G.cutter(G.cyl, 0.0062, 0.12, 0, BY, -0.83, seg=16)]
    for i in range(3):
        cuts.append(G.cutter(G.box, 0.04, 0.0072, 0.0068, 0, BY, -0.8205 - i * 0.0105))
    cutall(G, mb, cuts)
    mb['seg'] = 1
    to_part(G, mb, 'mdev', (0, BY, -0.758))
    # PRS stock on the receiver extension
    buffer_b(G, 0.089, 0.21, 0.053, 'b_anod', ribbed=False)
    prs_stock(G, 0.089, 0.053, K, z_end=0.338, top=0.074, bot=-0.052)
    # 20-rd steel magazine
    mag_b(G, -0.1395, 0.012, -0.010, -0.100, 0.010, 0.0285, 0.073, PK, round_r=0.0060, floor_mat=K)
    G.pivot('mag', 0, 0.0, -0.14)
    # 3.5-10x scope
    scope_hd(G, 0.13, -0.232, 0.085, [-0.120, 0.000], RT, r_tube=0.0152, r_obj=0.0300, r_eye=0.0215, mat='b_anod')
    lean(G, 0.03)
    G.empty('muzzle', 0, BY, -0.85)
    G.empty('sight_anchor', 0, 0.13, -0.07)
    G.empty('eject', 0.03, 0.06, -0.06)
    return G



# ================================================================== SCAR-H pattern pieces (MK17, MK20)
def scar_upper(G, BY, T, z_rear, z_front, z_step, y_low, mat, hw=0.026, pockets=3):
    """Monolithic aluminium upper: chamfered flat-sided extrusion (rail base T), deeper handguard section in front of
    z_step down to y_low with a hollow barrel channel, oval side pockets, mid-height groove, reversible charging-handle
    slots, ejection port with bolt + small deflector, end cap screws."""
    SPL = BY - 0.006
    side = [(z_rear, T), (z_front + 0.007, T), (z_front, T - 0.006), (z_front, y_low + 0.006), (z_front + 0.007, y_low), (z_step - 0.012, y_low), (z_step, SPL), (z_rear, SPL)]
    up = G.prism(side, 2 * hw, 0, mat, bev=0.0, name='upper')
    sec = [(-hw + 0.0015, y_low - 0.01), (hw - 0.0015, y_low - 0.01), (hw, y_low + 0.004), (hw, T - 0.0075), (hw - 0.0042, T), (-hw + 0.0042, T), (-hw, T - 0.0075), (-hw, y_low + 0.004)]
    G.intersect(up, G.cutter(G.extrude, sec, z_rear + 0.01, z_front - 0.01, mat))
    cuts = [G.cutter(G.box, 2 * hw - 0.008, (SPL - y_low) + 0.004, (z_step - z_front) - 0.02, 0, (SPL + y_low) / 2 - 0.004, (z_step + z_front) / 2 - 0.004),     # open channel underneath
            G.cutter(G.cyl, 0.0145, abs(z_front - z_step) + 0.05, 0, BY, (z_front + z_step) / 2, 'z', 20),
            G.cutter(G.box, 0.014, 0.017, 0.058, hw, BY + 0.0095, -0.050)]                                              # ejection port
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.0034, 0.0062, 0.25, sx * hw, BY + 0.019, -0.205))                                 # charging-handle slots
    cutall(G, up, cuts)
    cuts = []
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.0024, 0.0028, (z_rear - z_step) - 0.02, sx * hw, BY + 0.0055, (z_rear + z_step) / 2))  # groove
        for i in range(pockets):
            zc = z_step - 0.050 - i * 0.052
            if zc - 0.016 < z_front + 0.02:
                break
            cuts.append(G.cutter(G.prism, [(zc + u, (y_low + BY) / 2 - 0.003 + v) for u, v in rrect(0.032, 0.0125, 0.0062, 4)], 0.004, sx * hw, 'poly'))
    cutall(G, up, cuts)
    up['bev'] = 0.0010; up['seg'] = 2
    G.cyl(0.0118, 0.054, 0.004, BY + 0.007, -0.050, 'z', 20, 'b_bcg', bev=0.0004)                                       # bolt carrier in the port
    G.box(0.0022, 0.0042, 0.014, hw - 0.004, BY + 0.0125, -0.036, 'b_bright', bev=0.0003)                                 # extractor
    G.prism([(-0.020, BY + 0.000), (-0.020, BY + 0.019), (-0.013, BY + 0.0205), (-0.002, BY + 0.017), (0.002, BY + 0.002)], 0.0055, hw + 0.0012, mat, bev=0.0013, name='deflector')
    G.box(0.0016, 0.0062, 0.11, hw - 0.0004, BY + 0.019, -0.29, 'b_park', bev=0.0003)                                      # right slot cover
    for sx in (-1, 1):
        for z in (z_rear - 0.012, -0.02, z_step - 0.012):
            G.screw(sx * (hw + 0.0002), SPL + 0.0045, z, r=0.0022, mat='b_park2')
    return up


def scar_charger(G, BY, hw, z, mat='b_park', knob_mat='b_poly'):
    """Reciprocating charging handle on the left: carrier block in the slot + angled knob."""
    G.box(0.0062, 0.0058, 0.026, -hw - 0.002, BY + 0.019, z, mat, bev=0.0012)
    kn = G.lathe([(0.0, 0.0), (0.0044, 0.0), (0.0044, 0.004), (0.0058, 0.006), (0.0058, 0.0145), (0.0048, 0.0168), (0.0, 0.017)], 0, 0, 14, knob_mat, bev=0.0, name='chknob')
    rot_obj(kn, (0, -PI / 2, 0)); rot_obj(kn, (0, 0, -0.42)); move(kn, (-hw - 0.004, BY + 0.019, z))


def scar_lower(G, SPL, y_bot, mat, matg, z_rear=0.095, mw_front=-0.205, mw_back=-0.112, mw_bot=-0.006, bottom=0.008, w=0.048, mag_w=0.034):
    """Polymer lower: flared magazine well with ribbed sides, integral guard, ambidextrous selector + magazine
    release, bolt release above the trigger, takedown pins, rear hinge lugs."""
    low = [(z_rear, SPL), (mw_front, SPL), (mw_front, SPL - 0.020), (mw_front + 0.004, mw_bot + 0.008), (mw_front - 0.002, mw_bot + 0.002), (mw_front + 0.004, mw_bot - 0.003),
           (mw_back - 0.004, mw_bot - 0.002), (mw_back, mw_bot + 0.006), (mw_back + 0.004, bottom), (0.030, bottom)] + qb((0.030, bottom), (z_rear, bottom), (z_rear, bottom + 0.022), 3)[1:]
    lower = G.prism(low, w, 0, mat, bev=0.0, name='lower')
    G.intersect(lower, G.cutter(G.extrude, [(-w / 2 + 0.003, -0.06), (w / 2 - 0.003, -0.06), (w / 2, mw_bot + 0.02), (w / 2, SPL), (-w / 2, SPL), (-w / 2, mw_bot + 0.02)], 0.12, -0.25, mat))
    cuts = [G.cutter(G.box, mag_w, 0.06, mw_back - mw_front - 0.014, 0, mw_bot - 0.005, (mw_front + mw_back) / 2 + 0.006)]
    for sx in (-1, 1):
        for i in range(4):
            cuts.append(G.cutter(G.box, 0.0024, 0.0028, 0.050, sx * w / 2, mw_bot + 0.008 + i * 0.0062, (mw_front + mw_back) / 2 - 0.004))     # well grip ribs
    cutall(G, lower, cuts)
    lower['bev'] = 0.0016; lower['seg'] = 2
    gb = bottom - 0.026
    go = [(mw_back + 0.004, bottom + 0.002), (mw_back + 0.002, gb + 0.008)] + qb((mw_back + 0.002, gb + 0.008), (mw_back + 0.003, gb - 0.001), (mw_back + 0.014, gb - 0.001), 3)[1:] + \
         [(-0.004, gb - 0.001), (0.010, gb + 0.004), (0.016, bottom - 0.004), (0.018, bottom + 0.002)]
    gd = G.prism(go, 0.0135, 0, mat, bev=0.0016, seg=2, name='guard')
    gi = [(mw_back + 0.010, bottom + 0.004), (mw_back + 0.009, gb + 0.010)] + qb((mw_back + 0.009, gb + 0.010), (mw_back + 0.010, gb + 0.0055), (mw_back + 0.016, gb + 0.0055), 3)[1:] + \
         [(-0.006, gb + 0.0055), (0.004, gb + 0.009), (0.010, bottom - 0.004), (0.011, bottom + 0.004)]
    hcut(G, gd, G.cutter(G.prism, gi, 0.04, 0, 'poly'))
    G.prism(qb((-0.0465, bottom + 0.001), (-0.0525, bottom - 0.010), (-0.0445, bottom - 0.0185), 5) + qb((-0.0410, bottom - 0.018), (-0.0465, bottom - 0.010), (-0.0400, bottom + 0.001), 5),
            0.0062, 0, 'b_park2', bev=0.001, seg=2, name='trigger')
    for sx in (-1, 1):
        xcyl(G, 0.0058, 0.0026, sx * (w / 2 + 0.001), SPL - 0.010, 0.026, 16, matg)
        G.prism([(0.026 + 0.003, SPL - 0.0075), (0.026 + 0.003, SPL - 0.0125), (0.004, SPL - 0.0175), (0.0025, SPL - 0.0135)], 0.0032, sx * (w / 2 + 0.0026), matg, bev=0.0009, name='selector')
        G.prism([(mw_back + 0.016, mw_bot + 0.016), (mw_back + 0.002, mw_bot + 0.016), (mw_back + 0.0005, mw_bot + 0.006), (mw_back + 0.015, mw_bot + 0.007)], 0.0034, sx * (w / 2 + 0.0015), matg, bev=0.0008, name='magrel')
        pin(G, sx * (w / 2 + 0.0002), SPL - 0.007, z_rear - 0.018, 0.0030, 'b_park2')
        pin(G, sx * (w / 2 + 0.0002), SPL - 0.007, mw_front + 0.012, 0.0030, 'b_park2')
        pin(G, sx * (w / 2 + 0.0002), bottom + 0.012, -0.036, 0.0019, 'b_park2')
        pin(G, sx * (w / 2 + 0.0002), bottom + 0.012, -0.010, 0.0019, 'b_park2')
    G.prism([(mw_back - 0.002, SPL + 0.001), (mw_back - 0.020, SPL + 0.001), (mw_back - 0.022, SPL - 0.006), (mw_back - 0.004, SPL - 0.008)], 0.0034, -w / 2 - 0.0012, matg, bev=0.0008, name='boltrel')
    for sx in (-1, 1):
        G.box(0.004, 0.018, 0.010, sx * 0.019, SPL + 0.002, z_rear - 0.0055, mat, bev=0.0012)                                 # hinge lugs


def scar_stock(G, z0, y_h, mat, matx, z_end, top, bot, w=0.036, precision=False):
    """Side-folding polymer stock: hinge knuckle + pin, flat-sided shell with a deep window, ribbed lower strut,
    cheek riser (precision: on two posts with a knob), length button, QD cup, ribbed rubber pad (+ LOP plate)."""
    G.box(0.042, 0.050, 0.024, 0, y_h, z0 + 0.012, 'b_park', 'stock', bev=0.0016, chamfer=0.0045)
    G.cyl(0.0052, 0.054, -0.0195, y_h, z0 + 0.014, 'y', 14, 'b_bright', 'stock', bev=0.0004)
    for yy in (y_h + 0.027, y_h - 0.027):
        G.cyl(0.0062, 0.003, -0.0195, yy, z0 + 0.014, 'y', 14, 'b_park2', 'stock', bev=0.0)
    zb = z_end - (0.014 if precision else 0.016)
    sk = [(z0 + 0.020, top - 0.014), (zb - 0.008, top - 0.012), (zb, top - 0.020), (zb, bot + 0.006), (zb - 0.014, bot)] + \
         qb((zb - 0.014, bot), (z0 + 0.12, y_h - 0.035), (z0 + 0.020, y_h - 0.022), 5)[1:]
    st = G.prism(sk, w, 0, mat, 'stock', bev=0.0, name='skel')
    G.intersect(st, G.cutter(G.extrude, [(-w / 2 + 0.002, bot - 0.02), (w / 2 - 0.002, bot - 0.02), (w / 2, y_h - 0.02), (w / 2, top - 0.022), (w / 2 - 0.006, top - 0.012), (-w / 2 + 0.006, top - 0.012),
                                          (-w / 2, top - 0.022), (-w / 2, y_h - 0.02)], z0, z_end + 0.01, mat))
    win = [(z0 + 0.052, top - 0.030), (zb - 0.030, top - 0.030), (zb - 0.030, bot + 0.022)] + qb((zb - 0.030, bot + 0.022), (z0 + 0.15, y_h - 0.040), (z0 + 0.052, y_h - 0.012), 4)[1:]
    cuts = [G.cutter(G.prism, win, 0.06, 0, 'poly')]
    for sx in (-1, 1):
        cuts.append(G.cutter(G.prism, [(z0 + 0.03, top - 0.020), (zb - 0.012, top - 0.019), (zb - 0.012, top - 0.024), (z0 + 0.03, top - 0.025)], 0.003, sx * w / 2, 'poly'))   # comb groove
    cutall(G, st, cuts)
    st['bev'] = 0.0022; st['seg'] = 2
    if precision:
        G.loftz([(z0 + 0.075, rrect(0.024, 0.010, 0.004, 3, 0, top - 0.004)), (z0 + 0.084, rrect(0.032, 0.016, 0.0075, 3, 0, top - 0.002)),
                 (zb - 0.030, rrect(0.032, 0.016, 0.0075, 3, 0, top - 0.002)), (zb - 0.022, rrect(0.024, 0.010, 0.004, 3, 0, top - 0.004))], matx, 'stock', name='cheek', sharp=50)
        for z in (z0 + 0.105, zb - 0.045):
            G.cyl(0.0036, 0.012, 0, top - 0.014, z, 'y', 10, 'b_bright', 'stock', bev=0.0)
        knob(G, 0.019, top - 0.016, z0 + 0.105, 0.0072, 0.008, 1, 6, 'b_park', 'stock', seg=14)
        G.prism([(zb, top - 0.012), (zb + 0.007, top - 0.012), (zb + 0.007, bot + 0.002), (zb, bot + 0.002)], w + 0.004, 0, 'b_fde', 'stock', bev=0.0008, name='lop')
        knob(G, -0.021, bot + 0.022, zb - 0.010, 0.0068, 0.007, -1, 6, 'b_park', 'stock', seg=14)
        rail_b(G, 0, bot + 0.0005, zb - 0.020, zb - 0.072, w=0.018, side='B', part='stock', mat='b_anod')
        zp = zb + 0.007
    else:
        G.loftz([(z0 + 0.085, rrect(0.026, 0.008, 0.0035, 3, 0, top - 0.010)), (z0 + 0.094, rrect(0.034, 0.014, 0.0065, 3, 0, top - 0.007)),
                 (zb - 0.040, rrect(0.034, 0.014, 0.0065, 3, 0, top - 0.007)), (zb - 0.030, rrect(0.026, 0.008, 0.0035, 3, 0, top - 0.010))], matx, 'stock', name='cheek', sharp=50)
        G.box(0.008, 0.010, 0.020, 0, bot + 0.012, zb - 0.040, 'b_park', 'stock', bev=0.0012)
        zp = zb
    qd_cup(G, -w / 2 - 0.0002, y_h - 0.040, z0 + 0.11, -1, 'b_park', 'stock')
    pad = G.prism([(zp, top - 0.010), (z_end, top - 0.011), (z_end + 0.0015, bot - 0.001), (zp, bot - 0.003)], w + 0.006, 0, 'b_rubber', 'stock', bev=0.0026, seg=1, name='pad')
    hcut(G, pad, G.join_cutters([G.cutter(G.box, 0.06, 0.0024, 0.003, 0, top - 0.018 - i * 0.012, z_end + 0.0005) for i in range(int((top - bot - 0.02) / 0.012))]))


# ================================================================== MK17 / SCAR-H (battle_mk17)
def battle_mk17():
    """SCAR-H-pattern 7.62 battle rifle: FDE monolithic upper with the full-length top rail, oval side pockets,
    groove, reversible charging-handle slots + reciprocating handle on the left, short side rails and bottom rail,
    gas block + two-position regulator under the rail end; FDE polymer lower with ribbed flared magazine well,
    integral guard, ambidextrous controls; three-prong hider; flip irons; side-folding stock with cheek riser;
    20-rd steel magazine."""
    G = Gun('battle_mk17')
    T, TP, TX, PK = 'b_fde', 'b_fdep', 'b_fdex', 'b_park'
    BY, RT = 0.05, 0.094
    T0 = RT - 0.0084
    scar_upper(G, BY, T0, 0.095, -0.455, -0.212, 0.018, T)
    scar_charger(G, BY, 0.026, -0.130)
    rail_b(G, 0, RT, 0.092, -0.454, mat=T)
    for sx, side in ((-1, 'L'), (1, 'R')):
        rail_b(G, sx * 0.026, BY, -0.370, -0.440, side=side, mat=T)
    rail_b(G, 0, 0.018, -0.300, -0.450, side='B', mat=T)
    scar_lower(G, BY - 0.006, 0.008, TP, PK, z_rear=0.095, mw_front=-0.205, mw_back=-0.112, mw_bot=-0.006, bottom=0.008, w=0.048, mag_w=0.0335)
    grip_a2(G, (0.010, 0.042), 0.30, TP, TX, width=0.0300)
    # gas block + regulator, barrel, hider
    G.extrude(chamfer_rect(0.026, 0.030, 0.005, 0, BY + 0.008), -0.455, -0.482, PK, bev=0.0009, name='gasblock')
    xlathe(G, [(0.0, 0.0), (0.0068, 0.0), (0.0068, 0.004), (0.0058, 0.0055), (0.0, 0.0055)], 0.013, BY + 0.016, -0.468, 1, 14, 'b_park2', name='regknob')
    G.box(0.0042, 0.0085, 0.0028, 0.0185, BY + 0.016, -0.468, PK, bev=0.0004)
    to_part(G, G.lathe([(0.0125, -0.455), (0.0125, -0.482), (0.0115, -0.488), (0.0115, -0.700), (0.0108, -0.703), (0.0108, -0.715)], 0, BY, 24, 'b_nitr', bev=0.0004, name='barrel'), 'barrel', (0, BY, -0.483))
    to_part(G, prong_hider(G, -0.712, 0.0135, 0.066, BY, 3, PK, open_front=False), 'mdev', (0, BY, -0.712))
    # flip irons (sight line 0.12)
    flip_sight_front(G, -0.440, RT, 0.12, mat=PK)
    flip_sight_rear(G, 0.066, RT, 0.12, mat=PK)
    # stock
    scar_stock(G, 0.094, 0.055, TP, TX, 0.354, 0.097, -0.057)
    # 20-rd steel magazine
    mag_b(G, -0.1525, 0.012, -0.010, -0.110, 0.012, 0.0290, 0.077, PK, round_r=0.0060, floor_mat='b_poly')
    G.pivot('mag', 0, 0.0, -0.15)
    G.empty('muzzle', 0, BY, -0.78)
    G.empty('sight_anchor', 0, 0.12, -0.07)
    G.empty('eject', 0.03, 0.06, -0.05)
    return G


# ================================================================== MK20 SSR (dmr_mk20)
def dmr_mk20():
    """MK20 SSR-pattern 7.62 precision rifle (legendary): SCAR-H upper with the long M-LOK extension and continuous top
    rail, side rails, FDE polymer lower, long nitride barrel and two-chamber brake, folded bipod, precision folding
    stock (cheek riser on posts, LOP plate, monopod rail), 20-rd polymer magazine, scope in rings."""
    G = Gun('dmr_mk20')
    T, TP, TX, PK = 'b_fde', 'b_fdep', 'b_fdex', 'b_park'
    BY, RT = 0.05, 0.084
    T0 = RT - 0.0084
    scar_upper(G, BY, T0, 0.095, -0.455, -0.212, 0.016, T)
    scar_charger(G, BY, 0.026, -0.130)
    mlok_guard(G, -0.453, -0.640, BY, 0.0230, T0, 0.0180, TP, pitch=0.052)
    rail_b(G, 0, RT, 0.092, -0.640, mat=T)
    for sx, side in ((-1, 'L'), (1, 'R')):
        rail_b(G, sx * 0.026, 0.044, -0.370, -0.440, side=side, mat=T)
    for sx in (-1, 1):
        for z in (-0.47, -0.62):
            G.screw(sx * 0.0231, 0.066, z, r=0.0018, mat='b_bright')
    scar_lower(G, BY - 0.010, 0.004, TP, PK, z_rear=0.095, mw_front=-0.205, mw_back=-0.112, mw_bot=-0.012, bottom=0.004, w=0.048, mag_w=0.0335)
    grip_a2(G, (0.006, 0.042), 0.30, TP, TX, width=0.0300)
    bipod_b(G, -0.600, 0.0180, 0.140, spread=0.0145)
    to_part(G, G.lathe([(0.0122, -0.455), (0.0122, -0.480), (0.0112, -0.500), (0.0112, -0.790)], 0, BY, 24, 'b_nitr', bev=0.0004, name='barrel'), 'barrel', (0, BY, -0.64))
    to_part(G, tank_brake(G, -0.788, -0.852, 0.0148, BY, mat=PK), 'mdev', (0, BY, -0.788))
    scar_stock(G, 0.094, 0.051, TP, TX, 0.366, 0.099, -0.063, precision=True)
    mag_b(G, -0.1525, 0.012, -0.012, -0.104, 0.012, 0.0290, 0.077, 'b_poly', round_r=0.0060, floor_mat='b_poly', lips_mat='b_park')
    G.pivot('mag', 0, 0.0, -0.145)
    scope_hd(G, 0.13, -0.240, 0.090, [-0.125, 0.005], RT, r_tube=0.0152, r_obj=0.0285, r_eye=0.0215, mat='b_anod')
    lean(G, 0.03)
    for ob in G.parts['body']:
        if ob.name.split('.')[0] in ('upper', 'hg'):
            ob['seg'] = 1
    G.empty('muzzle', 0, BY, -0.852)
    G.empty('sight_anchor', 0, 0.13, -0.07)
    G.empty('eject', 0.03, 0.06, -0.05)
    return G



# ================================================================== wood-stocked classics
def wood_loft(G, st, mat, part, n=24, p=2.5, name='wood', sharp=60):
    """Lofted wooden stock / forend: st = [(z, y_top, y_bot, half_width[, p])], superellipse sections."""
    rings = []
    for e in st:
        z, top, bot, hw = e[:4]
        pp = e[4] if len(e) > 4 else p
        yc, hh = (top + bot) / 2, (top - bot) / 2
        rings.append([(x, yc + u, z) for x, u in sring(2 * hw, hh, hh, n, pp)])
    ob = G.loft(rings, mat, part, name=name, sharp=sharp)
    ob['bev'] = 0.0
    return ob


def split_loft(G, st, z_split, mat, n=24, p=2.5, front='body', back='stock'):
    """One-piece wooden stock lofted in two parts sharing the section at z_split (wrist stays on the body)."""
    def at(z):
        for a, b in zip(st, st[1:]):
            if a[0] <= z <= b[0]:
                t = (z - a[0]) / (b[0] - a[0])
                return tuple(a[i] + (b[i] - a[i]) * t for i in range(4))
        raise ValueError(z)
    mid = at(z_split)
    A = wood_loft(G, [e for e in st if e[0] < z_split - 1e-6] + [mid], mat, front, n, p, name='woodA')
    B = wood_loft(G, [mid] + [e for e in st if e[0] > z_split + 1e-6], mat, back, n, p, name='woodB')
    return A, B


def butt_plate(G, z, top, bot, hw, mat='b_park', part='stock', trap=False, depth=0.012):
    """Steel butt plate following the butt outline (+ trap door with hinge)."""
    sec = [(x, (top + bot) / 2 + u) for x, u in sring(2 * hw + 0.001, (top - bot) / 2 + 0.0005, (top - bot) / 2 + 0.0005, 24, 2.5)]
    bp = G.extrude(sec, z, z + depth, mat, part, bev=0.0012, name='buttplate')
    hcut(G, bp, G.join_cutters([G.cutter(G.box, 2 * hw + 0.01, 0.0016, 0.004, 0, bot + 0.012 + i * 0.0065, z + depth) for i in range(int((top - bot - 0.024) / 0.0065))]))
    if trap:
        G.box(0.020, 0.040, 0.0016, 0, (top + bot) / 2 + 0.004, z + depth + 0.0006, mat, part, bev=0.0005)
        G.cyl(0.0022, 0.022, 0, (top + bot) / 2 + 0.026, z + depth + 0.0012, 'x', 8, 'b_bright', part, bev=0.0)
    return bp


def stud_swivel(G, x, y, z, part='body', mat='b_park', down=True):
    G.cyl(0.0032, 0.008, x, y - 0.003, z, 'y', 10, mat, part, bev=0.0)
    G.torus(0.0068, 0.0014, x, y - 0.0125, z, axis='x', seg=14, seg2=6, mat=mat, part=part)


# ================================================================== FN FAL (battle_fal)
def battle_fal():
    """FAL-pattern 7.62 battle rifle: parkerised forged upper with the deep side lightening cuts, ejection port with
    the bolt carrier, sheet-metal top cover with an accessory rail, folding charging handle and folded carry handle on
    the left; lower with hinge pin, take-down lever, selector, bolt hold-open, mag-release paddle and steel guard;
    walnut handguard (vent slots, open top over the gas tube), gas block with regulator, eared front sight, bayonet
    lug, long slotted hider; black textured grip; walnut stock with butt plate; straight 20-rd steel magazine."""
    G = Gun('battle_fal')
    K, K2, W, PB = 'b_park', 'b_park2', 'b_walnut', 'b_poly'
    BY, RT = 0.05, 0.094
    # ---------------- upper receiver
    up = [(0.058, 0.0800), (-0.205, 0.0800), (-0.212, 0.0730), (-0.212, 0.0440), (0.058, 0.0440)]
    upper = G.prism(up, 0.0400, 0, K, bev=0.0, name='upper')
    G.intersect(upper, G.cutter(G.extrude, [(-0.0185, 0.04), (0.0185, 0.04), (0.0200, 0.046), (0.0200, 0.0745), (0.0160, 0.0805), (-0.0160, 0.0805), (-0.0200, 0.0745), (-0.0200, 0.046)], 0.07, -0.22, K))
    cuts = [G.cutter(G.box, 0.014, 0.0165, 0.064, 0.0195, 0.0645, -0.056)]                                         # ejection port
    for sx in (-1, 1):
        cuts.append(G.cutter(G.prism, [(-0.196, 0.0470), (-0.092, 0.0470), (-0.084, 0.0545), (-0.084, 0.0600), (-0.196, 0.0600)], 0.0040, sx * 0.0200, 'poly'))   # lightening cut
        cuts.append(G.cutter(G.prism, [(0.010, 0.0475), (0.050, 0.0475), (0.050, 0.0560), (0.010, 0.0560)], 0.0030, sx * 0.0200, 'poly'))
    cutall(G, upper, cuts)
    upper['bev'] = 0.0010; upper['seg'] = 2
    G.box(0.010, 0.0140, 0.060, 0.0115, 0.0645, -0.056, 'b_bcg', bev=0.0004)                                       # bolt carrier
    G.box(0.0022, 0.004, 0.014, 0.0172, 0.0655, -0.040, 'b_bright', bev=0.0003)
    cov = G.extrude(rrect(0.0360, 0.0090, 0.0040, 3, 0, 0.0838), 0.056, -0.112, K2, bev=0.0008, name='cover')
    G.box(0.0300, 0.0030, 0.0080, 0, 0.0868, 0.052, K2, bev=0.0005)
    rail_b(G, 0, RT, -0.002, -0.106, w=0.0200, mat=K)
    for z in (-0.006, -0.102):
        for sx in (-1, 1):
            G.screw(sx * 0.0175, 0.0848, z, r=0.0016, mat='b_bright', axis='y')
    # charging handle (left, folded forward) + carry handle folded to the left
    G.box(0.0100, 0.0090, 0.020, -0.0245, 0.0680, -0.170, K, bev=0.0012)
    lv = G.prism([(-0.160, -0.0025), (-0.188, -0.0025), (-0.192, 0.0), (-0.188, 0.0030), (-0.160, 0.0030)], 0.0060, 0, K2, bev=0.0010, name='chlever')
    rot_obj(lv, (0, 0, PI / 2)); move(lv, (-0.0315, 0.068, 0.0))
    for z in (-0.192, -0.254):
        G.box(0.0300, 0.0060, 0.0070, -0.0360, 0.0720, z, K, bev=0.0008)
        xcyl(G, 0.0030, 0.003, -0.0505, 0.0720, z, 10, K2)
    G.extrude(rrect(0.0110, 0.0130, 0.0045, 3, -0.0555, 0.0720), -0.186, -0.260, PB, bev=0.0012, name='carry')
    # rear aperture (sight part) with protective ears on the cover
    for sx in (-1, 1):
        G.prism([(0.052, 0.0858), (0.030, 0.0858), (0.034, 0.1080), (0.048, 0.1080)], 0.0030, sx * 0.0108, K, bev=0.0006, seg=1, name='ear')
    G.box(0.0180, 0.0060, 0.0150, 0, 0.0905, 0.040, K, 'sight', bev=0.0008, chamfer=0.0012)
    G.prism([(0.0455, 0.0930), (0.0345, 0.0930), (0.0370, 0.1180), (0.0430, 0.1180)], 0.0140, 0, K, 'sight', bev=0.0007, name='leaf')
    tube(G, 0.0026, 0.0054, 0.0425, 0.0395, 0, 0.112, 16, mat=K2, part='sight', bev=0.0003)
    hcut(G, G.parts['sight'][-2], G.cutter(G.cyl, 0.0026, 0.03, 0, 0.112, 0.040, 'z', 12))
    xcyl(G, 0.0034, 0.004, 0.0095, 0.0900, 0.040, 12, K2, 'sight')
    # ---------------- lower receiver
    low = [(0.062, 0.0460), (-0.200, 0.0460), (-0.200, 0.0300), (-0.196, -0.0100), (-0.190, -0.0130), (-0.114, -0.0130), (-0.110, 0.0080), (0.030, 0.0080)] + \
          qb((0.030, 0.0080), (0.062, 0.0080), (0.062, 0.0300), 3)[1:]
    lower = G.prism(low, 0.0440, 0, K, bev=0.0, name='lower')
    G.intersect(lower, G.cutter(G.extrude, [(-0.0200, -0.04), (0.0200, -0.04), (0.0220, 0.0), (0.0220, 0.0470), (-0.0220, 0.0470), (-0.0220, 0.0)], 0.07, -0.21, K))
    cuts = [G.cutter(G.box, 0.0300, 0.05, 0.078, 0, -0.012, -0.152)]
    for sx in (-1, 1):
        cuts.append(G.cutter(G.prism, [(-0.186, 0.0050), (-0.122, 0.0050), (-0.122, 0.0360), (-0.186, 0.0360)], 0.0024, sx * 0.0220, 'poly'))
    cutall(G, lower, cuts)
    lower['bev'] = 0.0012; lower['seg'] = 2
    for sx in (-1, 1):
        xlathe(G, [(0.0, 0.0), (0.0062, 0.0), (0.0062, 0.0018), (0.0050, 0.0028), (0.0, 0.0028)], sx * 0.0220, 0.0360, -0.192, sx, 16, K2, name='hingepin')
        pin(G, sx * 0.0221, 0.0300, -0.060, 0.0024, K2); pin(G, sx * 0.0221, 0.0180, -0.020, 0.0024, K2)
    xcyl(G, 0.0068, 0.0030, -0.0235, 0.0300, 0.022, 16, K2)                                                      # selector
    G.prism([(0.024, 0.0335), (0.024, 0.0265), (0.002, 0.0285), (0.000, 0.0315)], 0.0034, -0.0258, K2, bev=0.0008, name='selector')
    G.prism([(0.058, 0.0420), (0.045, 0.0420), (0.040, 0.0330), (0.046, 0.0300), (0.058, 0.0340)], 0.0040, -0.0242, K2, bev=0.0009, name='takedown')
    G.prism([(-0.118, 0.0360), (-0.106, 0.0360), (-0.104, 0.0230), (-0.117, 0.0220)], 0.0030, -0.0235, K2, bev=0.0007, name='bhold')
    G.prism([(-0.112, 0.0020), (-0.094, 0.0020), (-0.092, -0.0080), (-0.096, -0.0110), (-0.112, -0.0080)], 0.0260, 0, K2, bev=0.0011, name='paddle')
    trigger_group(G, -0.098, -0.008, 0.008, 0.026, guard_mat=K2, trig_z=-0.055)
    grip_a2(G, (0.008, 0.038), 0.32, PB, 'b_ptex', width=0.0300)
    # ---------------- walnut handguard (open top over the gas tube), gas system, front sight, barrel, hider
    hst = []
    for z, s in ((-0.212, 0.90), (-0.222, 1.0), (-0.300, 1.0), (-0.410, 0.97), (-0.426, 0.86)):
        hst.append((z, [(x * s, 0.057 + y * s) for x, y in rrect(0.0500, 0.0580, 0.0170, 4)]))
    hg = G.loftz(hst, W, 'body', name='hgwood', sharp=50)
    cuts = [G.cutter(G.cyl, 0.0140, 0.3, 0, BY, -0.32, 'z', 20), G.cutter(G.box, 0.016, 0.02, 0.17, 0, 0.088, -0.318)]
    for i in range(5):
        for sx in (-1, 1):
            cuts.append(G.cutter(G.prism, [(-0.252 - i * 0.030 + u, 0.0640 + v) for u, v in rrect(0.020, 0.0070, 0.0034, 3)], 0.02, sx * 0.0250, 'poly'))
    cutall(G, hg, cuts)
    hg['bev'] = 0.0012; hg['seg'] = 2
    G.lathe([(0.0, -0.418), (0.0068, -0.418), (0.0068, -0.585), (0.0, -0.585)], 0, 0.077, 16, K2, bev=0.0004, name='gastube')
    G.extrude(rrect(0.0280, 0.0540, 0.0080, 3, 0, 0.0660), -0.580, -0.624, K, bev=0.0012, name='gasblock')
    kn = [(0.0, -0.620)] + [(0.0082 if i % 2 else 0.0074, -0.622 - i * 0.003) for i in range(6)] + [(0.0, -0.640)]
    G.lathe(kn, 0, 0.077, 16, K2, bev=0.0)
    xlathe(G, [(0.0, 0.0), (0.0060, 0.0), (0.0060, 0.003), (0.0040, 0.0045), (0.0, 0.0045)], -0.014, 0.077, -0.600, -1, 12, K2, name='gasplug')
    for sx in (-1, 1):
        G.prism([(-0.594, 0.0930), (-0.610, 0.0930), (-0.608, 0.1140), (-0.596, 0.1140)], 0.0028, sx * 0.0085, K, bev=0.0005, seg=1, name='ear')
    G.prism([(-0.599, 0.0920), (-0.605, 0.0920), (-0.6045, 0.1120), (-0.6005, 0.1120)], 0.0034, 0, K2, bev=0.0003, seg=1, name='post')
    G.box(0.0200, 0.0080, 0.0220, 0, 0.0890, -0.602, K, bev=0.0010)
    G.box(0.0090, 0.0090, 0.0200, 0, 0.0300, -0.610, K, bev=0.0010)                                              # bayonet lug
    G.torus(0.0070, 0.0015, 0, 0.0300, -0.592, axis='x', seg=14, seg2=6, mat=K2)
    G.lathe([(0.0125, -0.212), (0.0125, -0.260), (0.0112, -0.272), (0.0112, -0.625)], 0, BY, 22, K, bev=0.0004, name='barrelin')
    to_part(G, G.lathe([(0.0112, -0.615), (0.0105, -0.700), (0.0098, -0.704), (0.0098, -0.720)], 0, BY, 22, 'b_nitr', bev=0.0004, name='barrel'), 'barrel', (0, BY, -0.622))
    to_part(G, prong_hider(G, -0.716, 0.0128, 0.074, BY, 6, K, open_front=False), 'mdev', (0, BY, -0.716))
    # ---------------- walnut stock + steel butt plate
    G.extrude(rrect(0.0440, 0.0480, 0.006, 3, 0, 0.051), 0.059, 0.074, K, 'stock', bev=0.0010, name='adapter')
    wood_loft(G, [(0.072, 0.0740, 0.0270, 0.0200), (0.110, 0.0745, 0.0100, 0.0200), (0.170, 0.0735, -0.0140, 0.0205), (0.250, 0.0720, -0.0380, 0.0210),
                  (0.320, 0.0705, -0.0580, 0.0215), (0.337, 0.0700, -0.0605, 0.0215)], W, 'stock', name='stockwood')
    butt_plate(G, 0.336, 0.0705, -0.0605, 0.0215, K, 'stock', trap=True, depth=0.014)
    stud_swivel(G, 0, -0.040, 0.290, 'stock', K2)
    # ---------------- straight 20-rd steel magazine
    mag_b(G, -0.1520, 0.010, -0.002, -0.118, 0.006, 0.0280, 0.0750, K2, round_r=0.0060, floor_mat=K)
    G.pivot('mag', 0, 0.0, -0.152)
    G.empty('muzzle', 0, BY, -0.79)
    G.empty('sight_anchor', 0, 0.112, -0.07)
    G.empty('eject', 0.03, 0.06, -0.06)
    return G



# ================================================================== M1A / M14 pattern (dmr_m1a)
def dmr_m1a():
    """M1A / M14-pattern 7.62 rifle: parkerised receiver with the open top over a bright bolt + roller, stripper-clip
    guide, receiver heel with protective ears, aperture rear sight with elevation / windage knobs (sight part), op rod
    with its hump and handle on the right; one-piece walnut stock (semi-pistol-grip wrist) lofted in two parts,
    ventilated black upper handguard, steel ferrule, gas cylinder + lock + front band, sling swivels, steel butt plate
    with trap door; slotted flash suppressor carrying the eared front sight and bayonet lug; 10-rd steel magazine."""
    G = Gun('dmr_m1a')
    K, K2, W = 'b_park', 'b_park2', 'b_walnut'
    BY = 0.05
    # ---------------- receiver
    rec = [(0.060, 0.0410), (0.060, 0.0640), (0.050, 0.0730), (0.024, 0.0740), (0.018, 0.0705), (-0.098, 0.0705), (-0.104, 0.0700), (-0.140, 0.0665), (-0.140, 0.0400)]
    r = G.prism(rec, 0.0340, 0, K, bev=0.0, name='receiver')
    G.intersect(r, G.cutter(G.extrude, [(-0.0160, 0.036), (0.0160, 0.036), (0.0170, 0.044), (0.0170, 0.0640), (0.0120, 0.0750), (-0.0120, 0.0750), (-0.0170, 0.0640), (-0.0170, 0.044)], 0.07, -0.15, K))
    cutall(G, r, [G.cutter(G.box, 0.0170, 0.0200, 0.096, 0, 0.0755, -0.040),                                       # open top
                  G.cutter(G.box, 0.0100, 0.0120, 0.050, 0.0150, 0.0640, -0.040),                                   # ejection side
                  G.cutter(G.box, 0.0040, 0.0060, 0.020, -0.0170, 0.0500, -0.118)])                                 # bolt-stop notch
    r['bev'] = 0.0010; r['seg'] = 2
    G.lathe([(0.0, 0.030), (0.0076, 0.030), (0.0076, -0.072), (0.0068, -0.076), (0.0, -0.076)], 0, 0.0640, 18, 'b_bright', bev=0.0004, name='bolt')
    xlathe(G, [(0.0, 0.0), (0.0042, 0.0), (0.0042, 0.0090), (0.0, 0.0090)], 0.0040, 0.0710, -0.004, 1, 12, 'b_bright', name='roller')
    G.box(0.0060, 0.0050, 0.010, 0, 0.0720, -0.050, 'b_bright', bev=0.0004)
    G.box(0.0200, 0.0060, 0.012, 0, 0.0760, 0.016, K, bev=0.0008)                                                   # stripper-clip guide
    hcut(G, G.parts['body'][-1], G.cutter(G.box, 0.0060, 0.01, 0.02, 0, 0.0780, 0.016))
    for sx in (-1, 1):
        G.prism([(0.058, 0.0700), (0.036, 0.0700), (0.040, 0.0890), (0.054, 0.0890)], 0.0040, sx * 0.0125, K, bev=0.0007, seg=1, name='ear')
    # op rod with hump + handle (right)
    G.box(0.0060, 0.0090, 0.380, 0.0190, 0.0460, -0.330, K2, bev=0.0008)
    G.prism([(-0.100, 0.0420), (-0.140, 0.0420), (-0.150, 0.0510), (-0.108, 0.0560)], 0.0060, 0.0215, K2, bev=0.0009, name='hump')
    G.box(0.0110, 0.0150, 0.018, 0.0270, 0.0580, -0.118, K2, bev=0.0015, chamfer=0.002)
    knob(G, 0.0325, 0.0580, -0.118, 0.0052, 0.010, 1, 4, K2)
    # ---------------- rear sight (sight part): base, aperture leaf, elevation (left) / windage (right) knobs
    G.box(0.0200, 0.0050, 0.0160, 0, 0.0760, 0.046, K, 'sight', bev=0.0008)
    G.prism([(0.0520, 0.0780), (0.0400, 0.0780), (0.0420, 0.1080), (0.0500, 0.1080)], 0.0120, 0, K, 'sight', bev=0.0008, name='leaf')
    hcut(G, G.parts['sight'][-1], G.cutter(G.cyl, 0.0024, 0.03, 0, 0.1000, 0.046, 'z', 12))
    knob(G, -0.0110, 0.0830, 0.046, 0.0078, 0.0100, -1, 10, K2, 'sight', seg=18)
    knob(G, 0.0110, 0.0830, 0.046, 0.0068, 0.0090, 1, 8, K2, 'sight', seg=16)
    # ---------------- walnut stock (body: forend + wrist, stock: butt), upper handguard, ferrule
    st = [(-0.522, 0.0420, 0.0220, 0.0185), (-0.512, 0.0460, 0.0140, 0.0200), (-0.300, 0.0480, 0.0060, 0.0215), (-0.140, 0.0490, 0.0000, 0.0220),
          (0.020, 0.0490, 0.0000, 0.0220), (0.044, 0.0500, -0.0120, 0.0200), (0.072, 0.0520, -0.0450, 0.0170), (0.100, 0.0540, -0.0400, 0.0172),
          (0.150, 0.0580, -0.0360, 0.0185), (0.250, 0.0620, -0.0560, 0.0205), (0.330, 0.0660, -0.0760, 0.0220), (0.3425, 0.0650, -0.0760, 0.0218)]
    A, B = split_loft(G, st, 0.150, W, n=28, p=2.6)
    cutall(G, A, [G.cutter(G.cyl, 0.0122, 0.42, 0, BY, -0.33, 'z', 20),
                  G.cutter(G.box, 0.0300, 0.08, 0.075, 0, 0.010, -0.1445),                                          # magazine well
                  G.cutter(G.box, 0.0130, 0.04, 0.060, 0, 0.000, -0.030),                                           # trigger guard inletting
                  G.cutter(G.box, 0.0350, 0.02, 0.205, 0, 0.0480, -0.040)])                                         # receiver inletting
    A['bev'] = 0.0010; A['seg'] = 1
    G.extrude([(x, 0.032 + y) for x, y in rrect(0.0470, 0.0300, 0.0100, 3)], -0.512, -0.530, K, bev=0.0010, name='ferrule')
    hst = [(-0.142, 0.92), (-0.150, 1.0), (-0.392, 1.0), (-0.400, 0.92)]
    sec = arc(0, 0, 0.0180, 0, 180, 9) + [(-0.0180, -0.004), (0.0180, -0.004)]
    h = G.loftz([(z, [(x * s, BY + y * s) for x, y in sec]) for z, s in hst], 'b_poly', 'body', name='uhg', sharp=40)
    cutall(G, h, [G.cutter(G.cyl, 0.0125, 0.3, 0, BY, -0.27, 'z', 20)] + [G.cutter(G.box, 0.05, 0.0055, 0.016, 0, BY + 0.0115, -0.184 - i * 0.052) for i in range(4)])
    h['bev'] = 0.0010; h['seg'] = 1
    G.lathe([(0.0115, -0.140), (0.0115, -0.200), (0.0105, -0.260), (0.0105, -0.610)], 0, BY, 22, K, bev=0.0004, name='barrelin')
    G.lathe([(0.0, -0.520), (0.0112, -0.520), (0.0112, -0.650), (0.0124, -0.652), (0.0124, -0.664), (0.0090, -0.672), (0.0, -0.672)], 0, 0.0270, 22, K, bev=0.0004, name='gascyl')
    G.extrude([(x, 0.0375 + y) for x, y in rrect(0.0270, 0.0460, 0.0100, 3)], -0.582, -0.604, K, bev=0.0010, name='band')
    G.box(0.0080, 0.0120, 0.016, 0, 0.0090, -0.660, K, bev=0.0010)
    G.torus(0.0068, 0.0014, 0, 0.0010, -0.660, axis='x', seg=14, seg2=6, mat=K2)
    to_part(G, G.lathe([(0.0105, -0.600), (0.0098, -0.775), (0.0098, -0.790)], 0, BY, 22, 'b_nitr', bev=0.0004, name='barrel'), 'barrel', (0, BY, -0.6))
    # ---------------- flash suppressor + front sight + bayonet lug (mdev)
    fs = prong_hider(G, -0.785, 0.0125, 0.064, BY, 5, K, open_front=False)
    to_part(G, fs, 'mdev', (0, BY, -0.785))
    for sx in (-1, 1):
        G.prism([(-0.794, 0.0610), (-0.810, 0.0610), (-0.807, 0.1010), (-0.797, 0.1010)], 0.0030, sx * 0.0085, K, 'mdev', bev=0.0005, seg=1, name='ear')
    G.prism([(-0.798, 0.0600), (-0.806, 0.0600), (-0.8048, 0.1000), (-0.8012, 0.1000)], 0.0036, 0, K2, 'mdev', bev=0.0003, seg=1, name='post')
    G.box(0.0200, 0.0060, 0.020, 0, 0.0625, -0.802, K, 'mdev', bev=0.0008)
    G.box(0.0080, 0.0110, 0.024, 0, 0.0330, -0.800, K, 'mdev', bev=0.0008)
    # ---------------- trigger guard + safety, butt plate, swivel
    trigger_group(G, -0.066, 0.006, 0.0, 0.030, guard_mat=K, trig_z=-0.030)
    G.box(0.0050, 0.0120, 0.0060, 0, -0.0040, -0.070, K2, bev=0.0006)
    G.prism([(-0.110, 0.0020), (-0.100, 0.0020), (-0.100, -0.0060), (-0.108, -0.0080)], 0.0140, 0, K2, bev=0.0008, name='magcatch')
    butt_plate(G, 0.3425, 0.0650, -0.0760, 0.0218, K, 'stock', trap=True, depth=0.0130)
    stud_swivel(G, 0, -0.0640, 0.280, 'stock', K2)
    # ---------------- 10-rd steel magazine
    mag_b(G, -0.1445, 0.012, 0.000, -0.076, 0.004, 0.0280, 0.0700, K2, round_r=0.0060, floor_mat=K, ribs=True)
    G.pivot('mag', 0, 0.0, -0.14)
    G.empty('muzzle', 0, BY, -0.852)
    G.empty('sight_anchor', 0, 0.1, -0.07)
    G.empty('eject', 0.03, 0.07, -0.04)
    return G


# ================================================================== Mini-14 Ranch pattern (rifle_mini14)
def rifle_mini14():
    """Mini-14 Ranch-pattern 5.56: blued Garand-type receiver with the open top over the bolt, op-rod slide + handle
    on the right, integral scope base with a short rail, ghost-ring rear sight (sight part); light hardwood stock
    lofted in two parts with a ventilated black heat-shield handguard, blued gas block with the winged front sight,
    sling studs, rubber recoil pad; blued guard with safety tab and magazine latch; 20-rd steel magazine."""
    G = Gun('rifle_mini14')
    B, W, PB = 'b_blued', 'b_hard', 'b_poly'
    Y = 0.058
    rec = [(0.052, 0.0440), (0.052, 0.0700), (0.036, 0.0800), (-0.105, 0.0800), (-0.135, 0.0740), (-0.135, 0.0440)]
    r = G.prism(rec, 0.0340, 0, B, bev=0.0, name='receiver')
    G.intersect(r, G.cutter(G.extrude, [(-0.0160, 0.04), (0.0160, 0.04), (0.0170, 0.048), (0.0170, 0.0720), (0.0115, 0.0810), (-0.0115, 0.0810), (-0.0170, 0.0720), (-0.0170, 0.048)], 0.06, -0.14, B))
    cutall(G, r, [G.cutter(G.box, 0.0180, 0.0160, 0.085, 0, 0.0830, -0.030), G.cutter(G.box, 0.0140, 0.0140, 0.050, 0.0160, 0.0700, -0.035)])
    r['bev'] = 0.0010; r['seg'] = 2
    G.lathe([(0.0, 0.030), (0.0078, 0.030), (0.0078, -0.072), (0.0070, -0.075), (0.0, -0.075)], 0, 0.0690, 18, 'b_bright', bev=0.0004, name='bolt')
    G.cyl(0.0035, 0.012, 0.0, 0.0800, -0.002, 'y', 10, 'b_bright')
    G.box(0.0070, 0.0100, 0.380, 0.0185, 0.0500, -0.310, B, bev=0.0008)                                             # op-rod slide
    G.box(0.0160, 0.0120, 0.014, 0.0270, 0.0600, -0.118, B, bev=0.0015, chamfer=0.002)
    knob(G, 0.0340, 0.0600, -0.118, 0.0048, 0.0100, 1, 4, B)
    G.box(0.0200, 0.0060, 0.104, 0, 0.0825, -0.045, B, bev=0.0012)                                                  # integral scope base
    rail_b(G, 0, 0.094, 0.006, -0.096, w=0.0200, mat=B)
    for z in (0.010, -0.100):
        G.screw(0.0101, 0.0825, z, r=0.0016, mat='b_bright')
    aperture_sight(G, 0.040, 0.104, r=0.0055, y_base=0.080, part='sight', mat=B)
    # barrel, gas block + winged front sight, barrel tip
    G.lathe([(0.0098, -0.135), (0.0098, -0.200), (0.0088, -0.300), (0.0085, -0.500)], 0, Y, 22, B, bev=0.0004, name='barrelin')
    to_part(G, G.lathe([(0.0085, -0.490), (0.0085, -0.598), (0.0078, -0.603), (0.0040, -0.603), (0.0040, -0.600), (0.0, -0.600)], 0, Y, 22, B, bev=0.0003, name='barrel'), 'barrel', (0, Y, -0.5))
    G.extrude([(x, 0.0480 + y) for x, y in rrect(0.0260, 0.0360, 0.0060, 3)], -0.447, -0.497, B, bev=0.0012, name='gasblock')
    for sx in (-1, 1):
        G.screw(sx * 0.0131, 0.0420, -0.458, r=0.0022, mat='b_bright'); G.screw(sx * 0.0131, 0.0420, -0.486, r=0.0022, mat='b_bright')
    G.box(0.0140, 0.0180, 0.026, 0, 0.0740, -0.478, B, bev=0.0012, chamfer=0.002)
    for sx in (-1, 1):
        G.prism([(-0.470, 0.0820), (-0.488, 0.0820), (-0.485, 0.1060), (-0.473, 0.1060)], 0.0026, sx * 0.0085, B, bev=0.0005, seg=1, name='wing')
    G.prism([(-0.476, 0.0820), (-0.484, 0.0820), (-0.4825, 0.1040), (-0.4775, 0.1040)], 0.0035, 0, B, bev=0.0003, seg=1, name='post')
    stud_swivel(G, 0, 0.0300, -0.465, 'body', B)
    # hardwood stock (body: forend + wrist, stock: butt), black heat-shield handguard
    st = [(-0.442, 0.0470, 0.0320, 0.0180), (-0.430, 0.0530, 0.0260, 0.0205), (-0.250, 0.0545, 0.0160, 0.0220), (-0.125, 0.0550, 0.0080, 0.0220),
          (0.020, 0.0550, 0.0040, 0.0220), (0.045, 0.0550, -0.0120, 0.0200), (0.068, 0.0560, -0.0360, 0.0175), (0.095, 0.0570, -0.0330, 0.0175),
          (0.145, 0.0600, -0.0400, 0.0190), (0.250, 0.0630, -0.0580, 0.0210), (0.330, 0.0660, -0.0750, 0.0220), (0.338, 0.0650, -0.0740, 0.0218)]
    A, Bk = split_loft(G, st, 0.145, W, n=28, p=2.6)
    cutall(G, A, [G.cutter(G.cyl, 0.0112, 0.34, 0, Y, -0.29, 'z', 20),
                  G.cutter(G.box, 0.0260, 0.08, 0.068, 0, 0.012, -0.1365),
                  G.cutter(G.box, 0.0130, 0.04, 0.058, 0, 0.004, -0.030),
                  G.cutter(G.box, 0.0350, 0.02, 0.190, 0, 0.0540, -0.042)])
    A['bev'] = 0.0010; A['seg'] = 1
    hst = [(-0.140, 0.92), (-0.148, 1.0), (-0.362, 1.0), (-0.370, 0.92)]
    sec = arc(0, 0, 0.0170, 0, 180, 9) + [(-0.0170, -0.004), (0.0170, -0.004)]
    h = G.loftz([(z, [(x * s, Y + y * s) for x, y in sec]) for z, s in hst], PB, 'body', name='uhg', sharp=40)
    cutall(G, h, [G.cutter(G.cyl, 0.0102, 0.26, 0, Y, -0.255, 'z', 20)] + [G.cutter(G.box, 0.05, 0.0060, 0.016, 0, Y + 0.0105, -0.168 - i * 0.040) for i in range(5)])
    h['bev'] = 0.0010; h['seg'] = 1
    G.lathe([(0.0090, -0.150), (0.0110, -0.150), (0.0110, -0.360), (0.0090, -0.360)], 0, Y, 18, 'b_park', bev=0.0, closed=True, name='shield')
    G.prism([(0.3380, 0.0670), (0.3500, 0.0670), (0.3520, -0.0730), (0.3380, -0.0760)], 0.0450, 0, 'b_rubber', 'stock', bev=0.0028, seg=2, name='pad')
    stud_swivel(G, 0, -0.0640, 0.290, 'stock', B)
    # guard, safety tab, mag latch
    trigger_group(G, -0.064, 0.004, 0.006, 0.026, guard_mat=B, trig_z=-0.030)
    G.box(0.0045, 0.0100, 0.0060, 0, 0.0000, -0.068, 'b_bright', bev=0.0006)
    G.prism([(-0.104, 0.0060), (-0.090, 0.0060), (-0.089, -0.0020), (-0.100, -0.0040)], 0.0120, 0, B, bev=0.0010, name='latch')
    # 20-rd steel magazine
    mag_b(G, -0.1365, 0.016, 0.004, -0.100, 0.010, 0.0235, 0.0560, 'b_park2', round_r=0.0047, floor_mat='b_park')
    G.pivot('mag', 0, 0.0, -0.13)
    G.empty('muzzle', 0, Y, -0.605)
    G.empty('sight_anchor', 0, 0.104, -0.07)
    G.empty('eject', 0.03, 0.075, -0.035)
    return G


# ================================================================== .44 Magnum carbine (rifle_44carb)
def rifle_44carb():
    """Deerfield-pattern .44 Magnum carbine: round blued receiver with the ejection port, bolt and right-side charging
    handle, receiver block, low scope base with rail, folding peep (sight part); short blued barrel, steel barrel band
    with swivel, ramp front sight with a gold bead; walnut straight-wrist stock lofted in two parts with a rubber pad;
    guard with cross-bolt safety; flush 4-rd rotary magazine."""
    G = Gun('rifle_44carb')
    B, W = 'b_blued', 'b_walnut'
    Y = 0.058
    G.lathe([(0.0, 0.050), (0.0130, 0.050), (0.0165, 0.046), (0.0175, 0.040), (0.0175, -0.122), (0.0165, -0.128), (0.0150, -0.132), (0.0, -0.132)], 0, 0.066, 32, B, bev=0.0005, name='receiver')
    r = G.parts['body'][-1]
    hcut(G, r, G.cutter(G.box, 0.0120, 0.0160, 0.052, 0.0160, 0.0660, -0.035))
    G.lathe([(0.0, 0.010), (0.0105, 0.010), (0.0105, -0.060), (0.0, -0.060)], 0, 0.066, 16, 'b_bright', bev=0.0003, name='bolt')
    G.box(0.0280, 0.0220, 0.180, 0, 0.0500, -0.040, B, bev=0.0015)
    G.box(0.0120, 0.0080, 0.012, 0.0220, 0.0700, -0.085, B, bev=0.0012, chamfer=0.002)
    knob(G, 0.0270, 0.0700, -0.085, 0.0042, 0.0080, 1, 4, B)
    G.box(0.0160, 0.0060, 0.086, 0, 0.0855, -0.047, B, bev=0.0012)
    rail_b(G, 0, 0.094, -0.004, -0.090, w=0.016, mat=B, pitch=0.012)
    for z in (-0.010, -0.084):
        G.screw(0.0081, 0.0855, z, r=0.0015, mat='b_bright')
    for z in (-0.020, -0.100):
        for sx in (-1, 1):
            G.screw(sx * 0.0141, 0.0500, z, r=0.0022, mat='b_bright')
    aperture_sight(G, 0.038, 0.104, r=0.0048, y_base=0.082, part='sight', mat=B)
    # barrel, band, ramp + bead
    G.lathe([(0.0098, -0.130), (0.0098, -0.200), (0.0088, -0.420)], 0, Y, 22, B, bev=0.0004, name='barrelin')
    to_part(G, G.lathe([(0.0088, -0.410), (0.0082, -0.549), (0.0075, -0.553), (0.0055, -0.553), (0.0055, -0.550), (0.0, -0.550)], 0, Y, 22, B, bev=0.0003, name='barrel'), 'barrel', (0, Y, -0.42))
    bd = G.extrude([(x, 0.0430 + y) for x, y in rrect(0.0430, 0.0480, 0.0150, 4)], -0.395, -0.413, 'b_park', bev=0.0008, name='band')
    hcut(G, bd, G.cutter(G.cyl, 0.0105, 0.05, 0, Y, -0.404, 'z', 16))
    G.screw(0.0215, 0.0400, -0.404, r=0.0018, mat='b_bright')
    stud_swivel(G, 0, 0.0200, -0.404, 'body', 'b_park')
    G.lathe([(0.0098, -0.512), (0.0098, -0.535)], 0, Y, 20, B, bev=0.0004)
    G.prism([(-0.512, 0.0650), (-0.536, 0.0650), (-0.536, 0.0960), (-0.531, 0.0990), (-0.526, 0.0990)], 0.0045, 0, B, bev=0.0005, seg=1, name='ramp')
    G.cyl(0.0021, 0.0030, 0, 0.1010, -0.532, 'z', 12, 'b_gold', bev=0)
    # walnut stock (body: forend + wrist, stock: butt)
    st = [(-0.402, 0.0470, 0.0300, 0.0175), (-0.392, 0.0540, 0.0240, 0.0200), (-0.200, 0.0560, 0.0160, 0.0210), (-0.125, 0.0570, 0.0120, 0.0210),
          (0.030, 0.0580, 0.0060, 0.0210), (0.060, 0.0580, -0.0120, 0.0190), (0.140, 0.0640, -0.0320, 0.0195), (0.230, 0.0665, -0.0500, 0.0205),
          (0.318, 0.0680, -0.0700, 0.0215), (0.326, 0.0670, -0.0690, 0.0213)]
    A, Bk = split_loft(G, st, 0.140, W, n=28, p=2.6)
    cutall(G, A, [G.cutter(G.cyl, 0.0108, 0.30, 0, Y, -0.27, 'z', 20),
                  G.cutter(G.box, 0.0300, 0.06, 0.054, 0, 0.0100, -0.105),
                  G.cutter(G.box, 0.0130, 0.04, 0.054, 0, 0.0040, -0.025),
                  G.cutter(G.box, 0.0300, 0.02, 0.185, 0, 0.0560, -0.040)])
    A['bev'] = 0.0010; A['seg'] = 1
    G.prism([(0.3250, 0.0690), (0.3420, 0.0690), (0.3440, -0.0690), (0.3250, -0.0750)], 0.0440, 0, 'b_rubber', 'stock', bev=0.0028, seg=2, name='pad')
    stud_swivel(G, 0, -0.0600, 0.280, 'stock', 'b_park')
    trigger_group(G, -0.056, 0.006, 0.010, 0.025, guard_mat=B, trig_z=-0.024)
    for sx in (-1, 1):
        xcyl(G, 0.0030, 0.0030, sx * 0.0060, 0.0030, -0.051, 12, 'b_bright' if sx > 0 else 'red')
    # flush 4-rd rotary magazine
    G.box(0.0260, 0.0400, 0.046, 0, 0.0320, -0.105, 'b_park2', 'mag', bev=0.0010, chamfer=0.003)
    G.box(0.0300, 0.0060, 0.050, 0, 0.0095, -0.105, 'b_poly', 'mag', bev=0.0015)
    G.cyl(0.0110, 0.0020, 0, 0.0055, -0.105, 'y', 20, 'b_park2', 'mag', bev=0.0003)
    G.box(0.0120, 0.0030, 0.006, 0, 0.0050, -0.086, 'b_park2', 'mag', bev=0.0004)
    G.pivot('mag', 0, 0.01, -0.105)
    G.empty('muzzle', 0, Y, -0.555)
    G.empty('sight_anchor', 0, 0.104, -0.07)
    G.empty('eject', 0.03, 0.07, -0.035)
    return G


# ================================================================== M249 (lmg)
gunlib.PAL.update({
    'b_odw': ((0.060, 0.066, 0.044), 0.90, 0.00, (0.12, 0.13, 0.09), 0.85, 0.0, 0.30, 0.25, 'fine'),     # olive webbing / binding tape
})


def lmg():
    """M249-pattern 5.56 SAW: stamped phosphate receiver with pressed side ribs and rivet rows, feed-tray cover with
    the top rail, rear latch and front hinge, belt-feed mouth with guide lip, left magazine-well housing, right
    charging handle in its slot, link-ejection port; polymer trigger housing with cross-bolt safety and lofted grip;
    ribbed polymer lower handguard with a short accessory rail, perforated top heat shield with clamp bands, folding
    carry handle with a ribbed grip; gas cylinder, gas block with regulator, folded bipod; front-sight tower with
    hooded post (sight part), slotted hider; ribbed fixed polymer stock with fluted sides, rubber butt pad and sling
    loop; olive 100-rd soft pouch with flap, buckle strap, webbing and a short linked belt of brass rounds."""
    G = Gun('lmg')
    K, K2, KP, PK, PK2, P, P2 = 'b_park', 'b_park2', 'b_ptex', 'b_park', 'b_park2', 'b_poly', 'b_poly2'
    BY = 0.05
    # -- receiver: chamfered stamped box with feed mouth, link port and charging slot
    rec = G.extrude(chamfer_rect(0.058, 0.080, 0.005, 0, 0.045), 0.090, -0.205, K, bev=0.0, name='receiver')
    cutall(G, rec, [G.cutter(G.box, 0.010, 0.012, 0.062, -0.029, 0.0785, -0.052),            # belt feed mouth (left)
                    G.cutter(G.box, 0.010, 0.010, 0.046, 0.029, 0.0760, -0.050),             # link ejection port (right)
                    G.cutter(G.box, 0.008, 0.0065, 0.074, 0.029, 0.0500, -0.152)])           # charging-handle slot (right)
    rec['bev'] = 0.0010; rec['seg'] = 2
    G.box(0.050, 0.008, 0.058, 0, 0.0760, -0.052, 'b_bcg', bev=0.0005)                     # feed tray / bolt face seen through the ports
    G.box(0.008, 0.0045, 0.064, -0.0325, 0.0718, -0.052, K2, bev=0.0006)                      # belt guide lip
    G.box(0.050, 0.004, 0.070, 0, 0.0500, -0.152, 'b_bcg', bev=0.0004)                      # op-rod seen in the slot
    # front trunnion collar and rear end plate
    G.extrude(chamfer_rect(0.062, 0.084, 0.006, 0, 0.045), -0.188, -0.206, K2, bev=0.0010, name='trunnion')
    G.extrude(chamfer_rect(0.060, 0.082, 0.006, 0, 0.045), 0.090, 0.080, K2, bev=0.0010, name='endplate')
    for sx in (-1, 1):
        x = sx * 0.029
        G.box(0.0024, 0.0075, 0.268, x + sx * 0.0012, 0.0240, -0.058, K, bev=0.0006)         # pressed lower rib
        G.box(0.0018, 0.0045, 0.240, x + sx * 0.0009, 0.0620, -0.086, K, bev=0.0005)         # upper rib
        for z in (0.072, 0.040, 0.008, -0.100, -0.130, -0.172):
            rivet(G, x + sx * 0.0024, 0.0240, z)
        for z in (0.072, -0.196):
            rivet(G, x + sx * 0.0018, 0.0620, z, r=0.0018)
            G.screw(x + sx * 0.0035, 0.0400, z if z > 0 else -0.197, r=0.0021, mat='b_bright', depth=0.0012)
    # magazine-well housing (left) with dust-cover hinge
    mw = G.box(0.014, 0.026, 0.074, -0.036, 0.039, -0.072, K, bev=0.0, chamfer=0.002)
    hcut(G, mw, G.cutter(G.box, 0.008, 0.02, 0.062, -0.037, 0.030, -0.072))
    mw['bev'] = 0.0008
    G.cyl(0.0022, 0.074, -0.0425, 0.028, -0.072, 'z', 8, 'b_bright', bev=0.0)
    # charging handle (right): carrier block + folding handle + knob
    G.box(0.008, 0.0105, 0.020, 0.0325, 0.0500, -0.166, K2, bev=0.0012, chamfer=0.0015)
    G.box(0.012, 0.0065, 0.010, 0.0420, 0.0500, -0.166, K, bev=0.0012)
    xlathe(G, [(0.0, 0.0), (0.0050, 0.0), (0.0055, 0.002), (0.0055, 0.0075), (0.0045, 0.0095), (0.0, 0.0095)], 0.0445, 0.0500, -0.166, 1, 14, P, name='chknob')
    # -- feed-tray cover: rail, side flanges with stiffening beads, rear latch, front hinge
    cov = G.prism([(0.072, 0.0850), (-0.106, 0.0850), (-0.106, 0.0980), (-0.096, 0.1110), (0.056, 0.1110), (0.072, 0.1010)], 0.054, 0, K, bev=0.0, name='cover')
    hcut(G, cov, G.join_cutters([G.cutter(G.box, 0.060, 0.0030, 0.0055, 0, 0.0975, 0.028 - i * 0.020) for i in range(6)]))
    cov['bev'] = 0.0012; cov['seg'] = 2
    rail_b(G, 0, 0.120, 0.050, -0.100, w=0.021, mat=K)
    for sx in (-1, 1):
        G.box(0.0020, 0.0060, 0.150, sx * 0.0278, 0.0905, -0.020, K2, bev=0.0005)
        for z in (0.050, -0.090):
            G.screw(sx * 0.0270, 0.1040, z, r=0.0016, mat='b_bright', depth=0.0010)
    G.box(0.036, 0.0085, 0.014, 0, 0.0990, 0.079, K2, bev=0.0012, chamfer=0.0015)           # latch block
    for sx in (-1, 1):
        xlathe(G, [(0.0, 0.0), (0.0034, 0.0), (0.0034, 0.0028), (0.0028, 0.0036), (0.0, 0.0036)], sx * 0.018, 0.0990, 0.079, sx, 12, 'b_bright', name='latchbtn')
    G.cyl(0.0050, 0.060, 0, 0.0905, -0.101, 'x', 14, K2, bev=0.0004)                        # cover hinge
    for sx in (-1, 1):
        xcyl(G, 0.0028, 0.002, sx * 0.0305, 0.0905, -0.101, 10, 'b_bright', bev=0.0)
    aperture_sight(G, 0.035, 0.138, r=0.0055, y_base=0.111, part='sight', mat=PK)
    # -- polymer trigger housing, guard, safety, grip
    low = [(0.090, 0.0060), (-0.205, 0.0060), (-0.205, -0.0060), (-0.060, -0.0060), (0.040, -0.0040), (0.090, 0.0)]
    G.prism(low, 0.050, 0, P, bev=0.0016, name='lower')
    for sx in (-1, 1):
        for z in (0.078, -0.012):
            G.screw(sx * 0.0252, 0.0000, z, r=0.0022, mat='b_bright', depth=0.0012)
    trigger_group(G, -0.006, 0.070, 0.0, 0.026, guard_mat=P, trig_z=0.032)
    G.cyl(0.0034, 0.056, 0, 0.0005, 0.042, 'x', 12, K2, bev=0.0004)                           # cross-bolt safety
    grip_a2(G, (0.002, 0.0675), 0.30, P, KP, width=0.0330)
    # -- ribbed lower handguard + short side rail
    lh = G.extrude(rrect(0.056, 0.046, 0.011, 3, 0, 0.022), -0.205, -0.370, P2, bev=0.0, name='lhg', scale1=(0.93, 0.93, 0, 0.03))
    hcut(G, lh, G.join_cutters([G.cutter(G.box, 0.07, 0.004, 0.0055, 0, 0.0005, -0.222 - i * 0.0135) for i in range(11)]))
    hcut(G, lh, G.join_cutters([G.cutter(G.box, 0.004, 0.022, 0.0055, sx * 0.0285, 0.0185, -0.222 - i * 0.0135)
                               for sx in (-1, 1) for i in range(11) if sx > 0 or not 3 <= i <= 7]))
    lh['bev'] = 0.0012; lh['seg'] = 1
    rail_b(G, -0.0275, 0.0255, -0.258, -0.318, side='L', mat=K)['bev'] = 0.0
    for z in (-0.252, -0.324):
        G.screw(-0.0280, 0.0255, z, r=0.0017, mat='b_bright', depth=0.0010)
    G.lathe([(0.0, -0.366), (0.0110, -0.366), (0.0110, -0.374), (0.0, -0.374)], 0, 0.022, 16, K2, bev=0.0004, name='hgcap')
    # -- barrel (part), heat shield, carry handle
    to_part(G, G.lathe([(0.0158, -0.2), (0.0158, -0.46), (0.0145, -0.47), (0.0145, -0.745)], 0, BY, 24, 'b_nitr', bev=0.0004, name='barrel'), 'barrel', (0, BY, -0.472))
    hs = G.lathe([(0.0212, -0.207), (0.0232, -0.207), (0.0232, -0.468), (0.0212, -0.468)], 0, BY, 32, K2, bev=0.0, closed=True, name='shield')
    hc = [G.cutter(G.box, 0.08, 0.05, 0.30, 0, BY - 0.0285, -0.34)]
    for i in range(9):
        for a in (55, 90, 125):
            c = G.cutter(G.cyl, 0.0034, 0.02, 0, 0.0225, 0, 'y', 10)
            _xform_three(c, rot=(0, 0, math.radians(a - 90)), pivot=(0, 0, 0))
            _xform_three(c, loc=(0, BY, -0.232 - i * 0.026 - (0.013 if a != 90 else 0.0)))
            hc.append(c)
    cutall(G, hs, [hc[0], G.join_cutters(hc[1:])])
    hs['bev'] = 0.0
    for z in (-0.214, -0.462):
        G.lathe([(0.0232, z + 0.0045), (0.0250, z + 0.0045), (0.0250, z - 0.0045), (0.0232, z - 0.0045)], 0, BY, 32, PK, bev=0.0, closed=True, name='band')
        G.screw(-0.0248, BY - 0.004, z, r=0.0018, mat='b_bright', depth=0.0010)
    G.box(0.018, 0.012, 0.072, -0.0235, 0.0620, -0.392, K, bev=0.0012, chamfer=0.002)       # handle clamp
    G.cyl(0.0030, 0.076, -0.0290, 0.0690, -0.392, 'z', 10, 'b_bright', bev=0.0)               # handle hinge pin
    G.prism([(-0.358, 0.0665), (-0.338, 0.093), (-0.330, 0.1035), (-0.454, 0.1035), (-0.446, 0.093), (-0.426, 0.0665), (-0.415, 0.0665), (-0.433, 0.0935),
             (-0.351, 0.0935), (-0.369, 0.0665)], 0.0085, -0.0290, K, bev=0.0012, seg=2, name='handle')
    ring_knurl(G, 0.0, 0.0068, -0.350, -0.434, 0.1000, 10, P, x=-0.0290, seg=16)
    # -- gas cylinder, gas block + regulator, bipod
    G.lathe([(0.0085, -0.370), (0.0085, -0.548)], 0, 0.022, 16, PK, bev=0.0003, name='gastube')
    gb = G.box(0.032, 0.042, 0.036, 0, 0.0360, -0.562, K, bev=0.0, chamfer=0.004)
    hcut(G, gb, G.cutter(G.cyl, 0.0146, 0.05, 0, BY, -0.562, 'z', 20))
    gb['bev'] = 0.0012
    G.lathe([(0.0, -0.580), (0.0095, -0.580), (0.0095, -0.590), (0.0080, -0.592), (0.0, -0.592)], 0, 0.022, 16, K2, bev=0.0003, name='regulator')
    rg = G.box(0.0045, 0.014, 0.006, 0.0105, 0.016, -0.586, K2, bev=0.0006)
    rot_obj(rg, (0, 0, 0.5), (0, 0.022, -0.586))
    for sx in (-1, 1):
        G.screw(sx * 0.0160, 0.0300, -0.562, r=0.0024, mat='b_bright', depth=0.0012)
    bipod_b(G, -0.598, 0.0160, 0.128, spread=0.0140)
    # -- front sight tower (body) + post (sight), slotted hider (mdev)
    tw = G.prism([(-0.645, 0.0600), (-0.670, 0.0600), (-0.666, 0.1200), (-0.649, 0.1200)], 0.016, 0, K, bev=0.0, name='tower')
    hcut(G, tw, G.cutter(G.cyl, 0.0148, 0.05, 0, BY, -0.657))
    tw['bev'] = 0.0010
    G.lathe([(0.0170, -0.643), (0.0170, -0.672)], 0, BY, 24, K, bev=0.0005, name='fscollar')
    G.screw(0.0080, 0.0900, -0.657, r=0.0018, mat='b_bright', depth=0.0010)
    post_sight(G, -0.657, 0.12, 0.139, part='sight', ears=True, w=0.0035, mat=PK)
    hd, ws = birdcage(G, -0.742, 0.0185, 0.054, BY, mat=PK)
    to_part(G, hd, 'mdev', (0, BY, -0.742)); to_part(G, ws, 'mdev')
    # -- ribbed fixed stock: lofted shell, fluted sides, rubber pad, sling loop
    st = [(0.088, 0.0800, 0.0040, 0.0215, 3.0), (0.100, 0.0810, -0.0010, 0.0235, 3.0), (0.160, 0.0820, -0.0200, 0.0240, 3.0),
          (0.240, 0.0830, -0.0380, 0.0240, 3.0), (0.300, 0.0840, -0.0520, 0.0240, 3.0), (0.340, 0.0840, -0.0600, 0.0240, 3.0)]
    sk = wood_loft(G, st, P, 'stock', n=24, name='stock')
    hcut(G, sk, G.join_cutters([G.cutter(G.prism, [(z + u, y + v) for u, v in rrect(0.200, 0.0075, 0.0037, 3)], 0.006, sx * 0.0255, 'poly')
                                for sx in (-1, 1) for z, y in ((0.225, 0.0610), (0.230, 0.0440), (0.240, 0.0270))]))
    sk['bev'] = 0.0010; sk['seg'] = 1
    butt_plate(G, 0.340, 0.0855, -0.0625, 0.0250, mat='b_rubber', depth=0.020)['seg'] = 1
    for sx in (-1, 1):
        G.screw(sx * 0.0240, 0.0400, 0.100, r=0.0020, part='stock', mat='b_bright', depth=0.0012)
    G.box(0.0025, 0.012, 0.022, -0.0250, 0.0000, 0.318, K2, 'stock', bev=0.0006)
    G.torus(0.0058, 0.0013, -0.0270, -0.0010, 0.318, axis='x', seg=14, seg2=6, mat=K2, part='stock')
    # -- 100-rd soft pouch + linked belt (mag)
    OD, ODW = 'b_od', 'b_odw'
    G.box(0.068, 0.096, 0.126, -0.035, -0.0750, -0.100, OD, 'mag', bev=0.009, seg=3)
    G.box(0.0715, 0.024, 0.1295, -0.035, -0.0215, -0.100, OD, 'mag', bev=0.0065, seg=3)            # flap
    G.box(0.0725, 0.0030, 0.1305, -0.035, -0.0335, -0.100, ODW, 'mag', bev=0.0010)                 # flap binding
    G.box(0.070, 0.0030, 0.128, -0.035, -0.1200, -0.100, ODW, 'mag', bev=0.0010)                   # bottom binding
    for y in (-0.058, -0.084):
        G.box(0.0026, 0.016, 0.112, -0.0695, y, -0.100, ODW, 'mag', bev=0.0006)                    # webbing rows (outer face)
        for z in (-0.064, -0.100, -0.136):
            G.box(0.0030, 0.017, 0.0022, -0.0697, y, z, ODW, 'mag', bev=0.0)                       # bar tacks
    G.box(0.016, 0.060, 0.0028, -0.035, -0.0560, -0.1640, ODW, 'mag', bev=0.0006)                  # front strap
    G.box(0.020, 0.016, 0.0060, -0.035, -0.0380, -0.1660, P, 'mag', bev=0.0015)                    # side-release buckle
    G.box(0.012, 0.010, 0.0030, -0.035, -0.0520, -0.1670, P, 'mag', bev=0.0008)
    G.box(0.042, 0.008, 0.112, -0.035, -0.0060, -0.100, P, 'mag', bev=0.0015)                       # frame
    G.box(0.034, 0.006, 0.020, -0.030, 0.0010, -0.052, P, 'mag', bev=0.0010)                        # hook
    for i in range(4):
        x, y = -0.052 + i * 0.0030, -0.0040 + i * 0.0082
        cartridge(G, x, y, -0.048, 0.0048, 0.0447, 0.0120, part='mag', neck=0.62)
        for z in (-0.056, -0.080):
            G.torus(0.0052, 0.0009, x, y, z, axis='z', seg=12, seg2=4, mat=K2, part='mag')
        if i:
            G.box(0.0026, 0.0070, 0.012, x - 0.0058, y - 0.0041, -0.068, K2, 'mag', bev=0.0003)
    lean(G, 0.03)
    G.pivot('mag', 0, 0.0, -0.1)
    G.empty('muzzle', 0, BY, -0.796)
    G.empty('sight_anchor', 0, 0.138, -0.07)
    G.empty('eject', 0.03, 0.06, -0.05)
    return G


BUILD_HD = {'rifle_g36c': rifle_g36c, 'rifle_hk416': rifle_hk416, 'dmr': dmr, 'battle_mk17': battle_mk17, 'dmr_mk20': dmr_mk20, 'battle_fal': battle_fal,
            'dmr_m1a': dmr_m1a, 'rifle_mini14': rifle_mini14, 'rifle_44carb': rifle_44carb, 'lmg': lmg}
