# Shared weapon sub-assemblies (grips, trigger groups, magazines, rails, sights, muzzle devices).
# Coordinates are THREE.js gun space (see gunlib.py).
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib
import gunlib
importlib.reload(gunlib)
from gunlib import Gun, arc, qb, rrect, chamfer_rect, _xform_three

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'models', 'weapons')
PI = math.pi


# ------------------------------------------------------------------ shared parts
def tube(G, ri, ro, z0, z1, x=0.0, y=0.0, seg=24, **kw):
    """Hollow tube along z."""
    return G.lathe([(ri, z0), (ro, z0), (ro, z1), (ri, z1)], x, y, seg, closed=True, **kw)


def pistol_grip(G, top_z0, top_z1, top_y, length=0.1, tilt=0.3, width=0.031, mat='polygrip', part='pgrip', thumb=True):
    """Ergonomic pistol grip: side profile with finger bumps, rounded hard (big bevel)."""
    # profile in a local frame: v = down along the grip, u = forward(-z) ; then tilted back by `tilt`
    d = top_z0 - top_z1      # depth at the top
    L = length
    pts = []
    pts += [(0.0, 0.0), (d, 0.0)]                                 # top edge (front at u=d)
    # front strap with finger bumps
    fr = [(d, 0.0), (d + 0.002, L * 0.18), (d - 0.003, L * 0.30), (d + 0.002, L * 0.45), (d - 0.003, L * 0.58), (d + 0.001, L * 0.72), (d - 0.004, L * 0.98)]
    pts += fr[1:]
    pts += qb((d - 0.004, L * 0.98), (d - 0.006, L * 1.04), (d * 0.5, L * 1.04), 3)[1:]
    pts += qb((d * 0.5, L * 1.04), (-0.004, L * 1.04), (-0.005, L * 0.95), 3)[1:]
    # back strap (palm swell)
    pts += qb((-0.005, L * 0.95), (-0.009, L * 0.5), (-0.006, L * 0.18), 5)[1:]
    if thumb:
        pts += qb((-0.006, L * 0.18), (-0.012, L * 0.05), (-0.006, 0.0), 3)[1:-1]
    # to three (z, y): u forward -> -z, v down -> -y ; rotate by tilt (grip leans back = bottom toward +z)
    c, s = math.cos(tilt), math.sin(tilt)
    out = []
    for u, v in pts:
        z = -u * c + v * s
        y = -v * c - u * s * 0.0
        out.append((top_z0 + z, top_y + y))
    ob = G.prism(out, width, 0.0, mat, part, bev=0.0065, seg=3, name='grip', sharp=40)
    if part == 'pgrip' and 'pgrip' not in G.pivots:
        G.pivot('pgrip', 0, top_y, (top_z0 + top_z1) / 2)   # grip top centre (pgrip mods mount here)
    return ob


def trigger_group(G, z_front, z_back, y_top, depth=0.024, part='body', guard_mat='poly', trig_z=None):
    """Trigger guard (ring cut with a boolean) + curved trigger blade."""
    zf, zb = z_front, z_back
    yb = y_top - depth
    outer = [(zb, y_top), (zb + 0.002, yb + 0.006)] + qb((zb + 0.002, yb + 0.006), (zb, yb - 0.001), (zb - 0.008, yb - 0.001), 3)[1:] + \
            [(zf + 0.006, yb - 0.001)] + qb((zf + 0.006, yb - 0.001), (zf - 0.001, yb), (zf - 0.001, yb + 0.008), 3)[1:] + [(zf - 0.001, y_top)]
    g = G.prism(outer, 0.010, 0, guard_mat, part, bev=0.0012, seg=2, name='guard')
    t = 0.0035
    inner = [(zb - t, y_top + 0.002), (zb - t + 0.001, yb + t + 0.005)] + qb((zb - t + 0.001, yb + t + 0.005), (zb - t, yb + t), (zb - t - 0.007, yb + t), 3)[1:] + \
            [(zf + t + 0.005, yb + t)] + qb((zf + t + 0.005, yb + t), (zf + t, yb + t), (zf + t, yb + t + 0.007), 3)[1:] + [(zf + t, y_top + 0.002)]
    G.cut(g, G.cutter(G.prism, inner, 0.03, 0.0, 'poly'))
    tz = trig_z if trig_z is not None else (zf + zb) / 2 + 0.004
    blade = qb((tz, y_top), (tz - 0.004, y_top - 0.01), (tz + 0.002, y_top - 0.019), 4) + qb((tz + 0.005, y_top - 0.019), (tz + 0.0005, y_top - 0.009), (tz + 0.0045, y_top), 4)
    G.prism(blade, 0.0055, 0, 'steel', part, bev=0.0005, seg=1, name='trigger')
    return g


def mag_curved(G, z_front, z_back, y_top, length, curve, width=0.025, mat='poly', ribs=True, part='mag', floor_mat=None):
    """Double-stack magazine with a forward sweep `curve` (0 = straight box), floor plate and a ribbed grip panel."""
    zf, zb = z_front, z_back
    yb = y_top - length
    N = 16
    fr = qb((zf, y_top), (zf, y_top - length * 0.55), (zf - curve, yb), N)
    bk = qb((zb, y_top), (zb, y_top - length * 0.6), (zb - curve, yb), N)
    body = G.prism(fr[::2] + bk[::-2], width, 0.0, mat, part, bev=0.0012, seg=2, name='mag')
    # floor plate: wider lip at the bottom
    fp = [(zf - curve - 0.003, yb + 0.005), (zf - curve - 0.002, yb - 0.004), (zb - curve + 0.003, yb - 0.004), (zb - curve + 0.003, yb + 0.006)]
    G.prism(fp, width + 0.004, 0.0, floor_mat or mat, part, bev=0.0012, seg=2, name='floor')
    if ribs:
        # slightly raised panel on the lower half (inset from the silhouette) with shallow horizontal grooves
        i0, i1 = int(N * 0.42), int(N * 0.86)
        ins = abs(zb - zf) * 0.12
        panel = [(p[0] - ins, p[1]) for p in fr[i0:i1 + 1]] + [(p[0] + ins, p[1]) for p in reversed(bk[i0:i1 + 1])]
        panel = [(z, y) for z, y in panel]
        # zf is the more negative z: move panel edges inward (toward the middle)
        mid = [((fr[i][0] + bk[i][0]) / 2) for i in range(N + 1)]
        panel = [(fr[i][0] + (mid[i] - fr[i][0]) * 0.22, fr[i][1]) for i in range(i0, i1 + 1)] + \
                [(bk[i][0] + (mid[i] - bk[i][0]) * 0.22, bk[i][1]) for i in range(i1, i0 - 1, -1)]
        pnl = G.prism(panel, width + 0.0024, 0.0, mat, part, bev=0.0004, seg=1, name='panel')
        cuts = []
        for k in range(6):
            t = (i0 + 0.8 + (i1 - i0 - 1.6) * k / 5)
            i = int(t)
            y = fr[i][1] + (fr[min(N, i + 1)][1] - fr[i][1]) * (t - i)
            zc = mid[i]
            cuts.append(G.cutter(G.box, width + 0.01, 0.0016, abs(zb - zf) * 1.4, 0, y, zc, rot=(0.12 * curve / 0.03, 0, 0)))
        G.cut(pnl, G.join_cutters(cuts))
    return body


def stanag_well(G, z_front, z_back, y_top, y_bot, width, mat, part='body'):
    """Flared magazine well."""
    pts = [(z_back, y_top), (z_front, y_top), (z_front - 0.004, y_bot), (z_back + 0.004, y_bot)]
    return G.prism(pts, width, 0, mat, part, bev=0.0015, seg=2, name='well')


def flash_hider(G, z0, r, length, y=0.05, slots=4, mat='steel'):
    """Birdcage-style hider: lathe + longitudinal slots."""
    prof = [(0.0, z0 + 0.004), (r * 0.82, z0 + 0.004), (r * 0.82, z0), (r, z0 - 0.004), (r, z0 - length + 0.003), (r * 0.9, z0 - length), (r * 0.55, z0 - length), (r * 0.55, z0 - length + 0.01), (0, z0 - length + 0.01)]
    ob = G.lathe(prof, 0, y, 24, mat, 'body', bev=0.0005, name='hider')
    cuts = []
    for i in range(slots):
        a = PI / 2 + (i + 0.5) * 2 * PI / slots
        c = G.cutter(G.box, 0.0032, r * 1.2, length * 0.62, 0, r, 0, rot=None)
        _xform_three(c, rot=(0, 0, a - PI / 2), pivot=(0, 0, 0))
        _xform_three(c, loc=(0, y, z0 - length * 0.58))
        cuts.append(c)
    G.cut(ob, G.join_cutters(cuts))
    return ob


def muzzle_brake(G, z0, r, length, y=0.05, ports=3, mat='steel', w=None):
    """Flat-sided brake with side ports."""
    w = w or r * 2.1
    h = r * 1.9
    ob = G.box(w, h, length, 0, y, z0 - length / 2, mat, bev=0.0012, chamfer=r * 0.35)
    cuts = []
    for i in range(ports):
        z = z0 - length * (0.25 + 0.55 * i / max(1, ports - 1))
        cuts.append(G.cutter(G.box, w * 1.5, h * 0.55, length * 0.12, 0, y, z))
    cuts.append(G.cutter(G.cyl, r * 0.45, length * 1.5, 0, y, z0 - length / 2))
    G.cut(ob, G.join_cutters(cuts))
    return ob


def red_dot(G, y_axis, z_front, z_back, rail_top, part='sight', mat='alu'):
    """Tube reflex sight: hollow housing, glass, emissive dot, turrets, rail clamp."""
    R = 0.0185
    zc = (z_front + z_back) / 2
    tube(G, R - 0.0032, R, z_back, z_front, 0, y_axis, 28, mat=mat, part=part, bev=0.0006)
    # sunshade lip + rear ring
    tube(G, R - 0.0025, R + 0.0012, z_front + 0.006, z_front - 0.004, 0, y_axis, 28, mat=mat, part=part, bev=0.0005)
    tube(G, R - 0.0028, R + 0.0010, z_back + 0.003, z_back - 0.004, 0, y_axis, 28, mat='poly', part=part, bev=0.0005)
    G.cyl(R - 0.002, 0.0012, 0, y_axis, z_front + 0.01, 'z', 24, mat='glass', part=part, bev=0)
    # turrets
    G.cyl(0.0075, 0.012, 0, y_axis + R + 0.004, zc, 'y', 16, mat=mat, part=part, bev=0.0008)
    G.cyl(0.0075, 0.012, R + 0.004, y_axis, zc, 'x', 16, mat=mat, part=part, bev=0.0008)
    # saddle & clamp onto the rail
    hb = y_axis - R + 0.002 - rail_top
    G.box(0.026, hb, (z_back - z_front) * 0.8, 0, rail_top + hb / 2, zc, mat=mat, part=part, bev=0.0012, chamfer=0.003)
    G.box(0.03, 0.006, 0.022, 0, rail_top + 0.001, zc, mat=mat, part=part, bev=0.001)
    G.screw(0.016, rail_top + 0.002, zc, r=0.003, part=part)
    # dot (emissive) — on the sight line, inside the tube
    G.cyl(0.0014, 0.0008, 0, y_axis, z_front + 0.016, 'z', 10, mat='dot', part=part, bev=0)


def scope(G, y_axis, z_obj, z_eye, ring_zs, rail_top, r_tube=0.0205, r_obj=0.031, r_eye=0.027, part='sight', mat='alu'):
    """Rifle scope: main tube, objective bell, eyepiece, turrets, power ring, rings on the rail."""
    zf, zb = z_obj, z_eye
    prof = [(r_obj - 0.003, zf - 0.002), (r_obj, zf), (r_obj, zf + 0.045), (r_tube + 0.001, zf + 0.075), (r_tube, zf + 0.08),
            (r_tube, zb - 0.09), (r_tube + 0.0015, zb - 0.085), (r_eye - 0.002, zb - 0.06), (r_eye, zb - 0.05), (r_eye, zb), (r_eye - 0.003, zb + 0.002),
            (r_eye - 0.006, zb + 0.002), (r_eye - 0.006, zb - 0.02), (r_tube - 0.004, zb - 0.03), (r_tube - 0.004, zf + 0.02), (r_obj - 0.006, zf + 0.012), (r_obj - 0.006, zf - 0.002)]
    G.lathe(prof, 0, y_axis, 36, mat, part, bev=0.0006, closed=True, name='scope')
    # power ring with grip ridges
    pr = []
    for i in range(9):
        z = zb - 0.048 + i * 0.0035
        pr += [(r_eye + (0.0012 if i % 2 else 0.0), z)]
    G.lathe([(r_eye - 0.004, zb - 0.05)] + pr + [(r_eye - 0.004, zb - 0.018)], 0, y_axis, 36, 'rubber', part, bev=0.0, closed=True, name='powring')
    G.cyl(r_obj - 0.0045, 0.0012, 0, y_axis, zf + 0.004, 'z', 32, mat='lens', part=part, bev=0)
    G.cyl(r_eye - 0.005, 0.0012, 0, y_axis, zb - 0.004, 'z', 32, mat='lens', part=part, bev=0)
    # turrets (elevation top, windage right) with knurled caps
    zt = (zf + zb) / 2 + 0.01
    G.cyl(0.011, 0.012, 0, y_axis + r_tube + 0.005, zt, 'y', 20, mat=mat, part=part, bev=0.0008)
    G.lathe([(0, 0), (0.0095, 0), (0.0095, 0.009), (0.008, 0.011), (0, 0.011)], 0, 0, 20, 'steel2', part, bev=0.0, name='cap', rot=(-PI / 2, 0, 0), pivot=(0, 0, 0))
    cap = G.parts[part][-1]
    _xform_three(cap, loc=(0, y_axis + r_tube + 0.011, zt))
    G.cyl(0.011, 0.012, r_tube + 0.005, y_axis, zt, 'x', 20, mat=mat, part=part, bev=0.0008)
    G.box(0.02, 0.016, 0.03, 0, y_axis, zt, mat=mat, part=part, bev=0.0015)   # turret saddle
    G.cyl(0.006, 0.01, -r_tube - 0.004, y_axis, zt, 'x', 16, mat=mat, part=part, bev=0.0006)   # parallax knob
    for z in ring_zs:
        # ring + base onto the rail
        tube(G, r_tube, r_tube + 0.0035, z + 0.007, z - 0.007, 0, y_axis, 28, mat='steel', part=part, bev=0.0005)
        h = y_axis - r_tube - rail_top
        G.box(0.02, h + 0.002, 0.014, 0, rail_top + h / 2, z, mat='steel', part=part, bev=0.001, chamfer=0.002)
        G.box(0.028, 0.006, 0.016, 0, rail_top + 0.0015, z, mat='steel', part=part, bev=0.0008)
        G.screw(0.0145, rail_top + 0.002, z, r=0.0028, part=part)
        for sx in (-1, 1):
            G.screw(sx * 0.009, y_axis + r_tube + 0.0025, z, r=0.0018, axis='y', part=part)


def handguard(G, z0, z1, w, h, yc, mat, n_slots=4, chamfer=0.01, wall=0.005, slot_len=0.032, sides=True, bottom=True, part='body', first=None, pitch=None):
    """Chamfered tubular handguard with M-LOK-style slots on the sides and bottom."""
    hg = G.extrude(chamfer_rect(w, h, chamfer, 0, yc), z0, z1, mat, part, bev=0.001, name='hg')
    cuts = [G.cutter(G.extrude, chamfer_rect(w - 2 * wall, h - 2 * wall, chamfer * 0.75, 0, yc), z0 + 0.01, z1 - 0.01, 'poly')]
    L = abs(z1 - z0)
    pitch = pitch or (L - 0.02) / max(n_slots, 1)
    zs = first if first is not None else z0 - 0.012 - slot_len / 2 - max(0.0, (L - 0.024 - pitch * (n_slots - 1) - slot_len) / 2)
    for i in range(n_slots):
        z = zs - i * pitch
        if sides:
            for sx in (-1, 1):
                cuts.append(G.cutter(G.prism, [(z + u, yc + v) for u, v in rrect(slot_len, 0.0075, 0.0037, 3)], 0.02, sx * w / 2, 'poly'))
        if bottom:
            cuts.append(G.cutter(G.extrude, rrect(0.0075, 0.03, 0.0037, 3, 0, yc - h / 2), z + slot_len / 2, z - slot_len / 2, 'poly'))
    G.cut(hg, G.join_cutters(cuts))
    return hg


def buttstock(G, z0, z1, top0, top1, bot0, bot1, width, mat, pad='rubber', part='stock', hole=True, toe=0.0, bev=0.0025):
    """Side-profile buttstock from the joint (z0) to the butt (z1) with an optional lightening cut and rubber pad."""
    pts = [(z0, top0), (z1 - 0.004, top1), (z1, top1 - 0.004), (z1, bot1 + 0.004), (z1 - 0.006, bot1)] + \
          qb((z1 - 0.006, bot1), (z1 - (z1 - z0) * 0.45, (bot0 + bot1) / 2 - toe), (z0, bot0), 6)[1:]
    st = G.prism(pts, width, 0, mat, part, bev=bev, seg=2, name='stock')
    if hole:
        L = z1 - z0
        za, zb = z0 + L * 0.3, z0 + L * 0.82
        ya0, ya1 = top0 - 0.012, top1 - 0.012
        yb0 = bot0 + (bot1 - bot0) * 0.3 + 0.014
        yb1 = bot0 + (bot1 - bot0) * 0.82 + 0.016
        hp = [(za, ya0 + (ya1 - ya0) * 0.3), (zb, ya0 + (ya1 - ya0) * 0.82)] + qb((zb, ya0 + (ya1 - ya0) * 0.82), (zb + 0.004, yb1), (zb - 0.02, yb1), 3)[1:] + [(za + 0.01, yb0 + 0.01)]
        G.cut(st, G.cutter(G.prism, hp, width + 0.03, 0, 'poly'))
    if pad:
        G.prism([(z1 - 0.002, top1 + 0.002), (z1 + 0.016, top1 + 0.001), (z1 + 0.018, bot1 - 0.001), (z1 - 0.002, bot1 - 0.002)], width + 0.003, 0, pad, part, bev=0.003, seg=2, name='pad')
    return st


def post_sight(G, z, y_base, y_top, part='sight', ears=True, mat='steel', w=0.0035):
    """Front post with protective ears."""
    G.prism([(z + 0.004, y_base), (z - 0.004, y_base), (z - 0.003, y_top), (z + 0.002, y_top)], w, 0, mat, part, bev=0.0003, seg=1, name='post')
    if ears:
        for sx in (-1, 1):
            G.prism([(z + 0.006, y_base), (z - 0.006, y_base), (z - 0.004, y_top + 0.001), (z + 0.004, y_top + 0.001)], 0.003, sx * 0.0085, mat, part, bev=0.0005, seg=1, name='ear')
        G.box(0.02, 0.006, 0.014, 0, y_base - 0.001, z, mat, part, bev=0.001)


def aperture_sight(G, z, y_axis, r=0.0105, y_base=None, part='sight', mat='steel'):
    """Ghost-ring / aperture rear sight centred on the sight line."""
    tube(G, r, r + 0.0032, z + 0.0025, z - 0.0025, 0, y_axis, 20, mat=mat, part=part, bev=0.0004)
    yb = y_base if y_base is not None else y_axis - r - 0.012
    for sx in (-1, 1):
        G.prism([(z + 0.008, yb), (z - 0.006, yb), (z - 0.002, y_axis + r * 0.6), (z + 0.003, y_axis + r * 0.6)], 0.003, sx * (r + 0.0045), mat, part, bev=0.0005, seg=1, name='wing')
    G.box(0.022, max(0.004, y_axis - r - yb + 0.001), 0.016, 0, (yb + y_axis - r) / 2, z, mat, part, bev=0.001)


def notch_sight(G, z, y_top, w=0.02, h=0.01, part='body', mat='steel', notch=0.0035):
    rs = G.box(w, h, 0.008, 0, y_top - h / 2, z, mat, part, bev=0.0006, chamfer=0.001)
    G.cut(rs, G.cutter(G.box, notch, 0.006, 0.02, 0, y_top - 0.002, z))
    return rs


