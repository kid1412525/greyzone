# GREYZONE weapon models — recognisable real-world service weapons, modelled from general public
# reference (silhouette, proportions, signature features). NO manufacturer logos, trademarks,
# roll-marks or brand text anywhere on the models.
#
# Run:  Blender -b --factory-startup --python tools/blender/guns.py -- [kind ...]
# Output: public/models/weapons/<kind>.glb   (kinds = src/weapons.js buildGun kinds + item variants)
#
# Space = THREE.js gun space (see gunlib.py): x right, y up, barrel toward -z, origin at the grip.
# Every model keeps the anchor measurements of the procedural fallback in src/weapons.js
# (muzzle, sight line, magazine well, stock joint, rail heights, side-rail x) so attachments,
# the reload animation and the first-person/ADS framing line up.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib
import parts
importlib.reload(parts)
from parts import *          # noqa: F401,F403  (Gun, helpers, PI, OUT ...)
from gunlib import Gun, qb, rrect, chamfer_rect, _xform_three


def to_part(G, ob, part, pivot=None):
    """Move an object to another part (e.g. 'barrel' / 'mdev', swapped by barrel mods in weapons.js)."""
    for lst in G.parts.values():
        if ob in lst:
            lst.remove(ob)
    G.parts.setdefault(part, []).append(ob)
    if pivot:
        G.pivot(part, *pivot)
    return ob


def last(G, part='body'):
    return G.parts[part][-1]


# ------------------------------------------------------------------ extra sub-assemblies
def slots_hider(G, z0, r, length, y=0.05, angles=(90, 45, 135, 0, 180), mat='steel'):
    """A2-style birdcage: slotted on top/sides, solid underneath."""
    prof = [(0.0, z0 + 0.004), (r * 0.82, z0 + 0.004), (r * 0.82, z0), (r, z0 - 0.004), (r, z0 - length + 0.003), (r * 0.9, z0 - length),
            (r * 0.55, z0 - length), (r * 0.55, z0 - length + 0.012), (0, z0 - length + 0.012)]
    ob = G.lathe(prof, 0, y, 24, mat, 'body', bev=0.0004, name='hider')
    cuts = []
    for a in angles:
        c = G.cutter(G.box, 0.003, r * 1.2, length * 0.6, 0, r, 0)
        _xform_three(c, rot=(0, 0, math.radians(a) - PI / 2), pivot=(0, 0, 0))
        _xform_three(c, loc=(0, y, z0 - length * 0.6))
        cuts.append(c)
    G.cut(ob, G.join_cutters(cuts))
    return ob


def ar_upper(G, z0, z1, top, w=0.046, yb=0.046, mat='alu', port_z=-0.045, fa=True):
    """AR-pattern flat-top upper: ejection port with open dust cover, brass deflector, forward assist, T charging handle."""
    up = [(-w / 2, yb), (w / 2, yb), (w / 2, top - 0.008), (w / 2 - 0.004, top), (-w / 2 + 0.004, top), (-w / 2, top - 0.008)]
    upper = G.extrude(up, z0, z1, mat, bev=0.0012, name='upper')
    G.cut(upper, G.cutter(G.box, 0.012, 0.016, 0.052, w / 2 + 0.001, yb + 0.016, port_z))
    G.box(0.004, 0.012, 0.048, w / 2 - 0.003, yb + 0.016, port_z, 'steel', bev=0.0004)                          # bolt carrier
    G.box(0.0018, 0.014, 0.052, w / 2 + 0.003, yb - 0.004, port_z, 'alu', bev=0.0004, rot=(0, 0, -0.35))         # open dust cover
    G.prism([(port_z + 0.03, yb + 0.01), (port_z + 0.026, yb + 0.03), (port_z + 0.05, yb + 0.03), (port_z + 0.056, yb + 0.012)], 0.008, w / 2 + 0.002, mat, bev=0.0012, name='deflector')
    if fa:
        G.lathe([(0.0068, port_z + 0.072), (0.0068, port_z + 0.1), (0.0, port_z + 0.1)], w / 2 - 0.002, yb + 0.022, 16, mat, bev=0.0006)
        G.lathe([(0.0, port_z + 0.098), (0.0082, port_z + 0.098), (0.0082, port_z + 0.108), (0.0, port_z + 0.108)], w / 2 - 0.002, yb + 0.022, 16, 'steel', bev=0.0005)
    # T charging handle at the rear
    G.box(0.032, 0.006, 0.01, 0, top - 0.006, z0 + 0.006, 'alu', bev=0.0012)
    G.box(0.012, 0.005, 0.02, 0, top - 0.006, z0 - 0.004, 'alu', bev=0.0008)
    for sx in (-1, 1):
        G.screw(sx * (w / 2 + 0.0005), yb + 0.006, z0 - 0.01, r=0.0022)
    return upper


def ar_lower(G, z_rear, mw_front, mw_back, mw_bot, top=0.046, w=0.042, mat='alu', bottom=0.012):
    """AR-pattern lower: flared magwell, guard, pins, selector, bolt catch, mag release with fence."""
    low = [(z_rear, top), (mw_front - 0.003, top), (mw_front - 0.003, top - 0.014), (mw_front - 0.008, mw_bot), (mw_back + 0.002, mw_bot),
           (mw_back + 0.004, bottom), (0.03, bottom)] + qb((0.03, bottom), (z_rear, bottom), (z_rear, bottom + 0.02), 3)[1:]
    lower = G.prism(low, w, 0, mat, bev=0.0015, name='lower')
    G.cut(lower, G.cutter(G.box, w - 0.012, 0.06, mw_back - mw_front - 0.004, 0, mw_bot, (mw_front + mw_back) / 2))
    G.prism([(mw_front - 0.003, top - 0.014), (mw_front - 0.008, mw_bot), (mw_front - 0.004, mw_bot), (mw_front + 0.001, top - 0.014)], w + 0.006, 0, mat, bev=0.0015, name='flare')
    for sx in (-1, 1):
        G.screw(sx * (w / 2 + 0.0004), top - 0.016, z_rear - 0.018, r=0.0028)
        G.screw(sx * (w / 2 + 0.0004), top - 0.016, mw_front + 0.006, r=0.0028)
        G.screw(sx * (w / 2 + 0.0004), bottom + 0.014, -0.03, r=0.0016)
        G.screw(sx * (w / 2 + 0.0004), bottom + 0.014, -0.012, r=0.0016)
    G.box(0.004, 0.007, 0.024, -w / 2 - 0.002, top - 0.012, 0.018, 'steel', bev=0.0007, rot=(0.35, 0, 0))     # selector
    G.box(0.003, 0.018, 0.012, -w / 2 - 0.0015, top - 0.012, mw_back + 0.01, 'steel', bev=0.0006)               # bolt catch
    G.cyl(0.0052, 0.004, w / 2 + 0.002, top - 0.017, mw_back + 0.008, 'x', 14, 'steel2')                        # mag release
    G.prism([(mw_back + 0.001, top - 0.026), (mw_back + 0.016, top - 0.026), (mw_back + 0.016, top - 0.022), (mw_back + 0.001, top - 0.022)], 0.004, w / 2 + 0.002, mat, bev=0.0008, name='fence')
    return lower


def buffer_tube(G, z0, z1, y=0.056, part='stock'):
    tube(G, 0.0, 0.0145, z0, z1, 0, y, 24, mat='alu', part=part, bev=0.0008)
    G.lathe([(0.0, z0), (0.0165, z0), (0.0165, z0 + 0.008), (0.0, z0 + 0.008)], 0, y, 12, 'steel', part, bev=0.0006, name='castle')   # castle nut
    G.box(0.036, 0.03, 0.004, 0, y - 0.006, z0 - 0.001, 'steel', part, bev=0.0008)                               # end plate


def m4_stock(G, z0=0.13, z1=0.325, y_tube=0.056, mat='poly', part='stock'):
    """6-position collapsible stock with sling slot and lock lever."""
    pts = [(z0, y_tube + 0.02), (z1 - 0.004, y_tube + 0.022), (z1, y_tube + 0.016), (z1, -0.032), (z1 - 0.016, -0.034),
           (z0 + 0.07, y_tube - 0.03), (z0 + 0.02, y_tube - 0.027), (z0, y_tube - 0.022)]
    st = G.prism(pts, 0.04, 0, mat, part, bev=0.0026, seg=2, name='m4stock')
    G.cut(st, G.join_cutters([G.cutter(G.prism, [(z1 - 0.045 + u, -0.008 + v) for u, v in rrect(0.026, 0.008, 0.0039, 3)], 0.06, 0, 'poly'),
                               G.cutter(G.prism, [(z0 + 0.03, y_tube - 0.016), (z1 - 0.03, y_tube - 0.012), (z1 - 0.03, 0.0)] + qb((z1 - 0.03, 0.0), (z1 - 0.06, -0.005), (z0 + 0.09, y_tube - 0.03), 3)[1:], 0.034, 0, 'poly')]))
    G.prism([(z1 - 0.002, y_tube + 0.022), (z1 + 0.012, y_tube + 0.02), (z1 + 0.013, -0.033), (z1 - 0.002, -0.036)], 0.043, 0, 'rubber', part, bev=0.0025, name='pad')
    G.box(0.008, 0.008, 0.04, 0, y_tube - 0.03, z0 + 0.03, 'poly', part, bev=0.0015)                             # lock lever
    return st


def quad_rail(G, z0, z1, yc, w, h, mat='alu', sides=True, bottom=True):
    hg = G.extrude(chamfer_rect(w, h, 0.007, 0, yc), z0, z1, mat, bev=0.001, name='quad')
    G.cut(hg, G.cutter(G.extrude, chamfer_rect(w - 0.01, h - 0.01, 0.005, 0, yc), z0 + 0.01, z1 - 0.01, 'poly'))
    if sides:
        G.rail(-w / 2, yc, z0 - 0.008, z1 + 0.006, side='L', mat=mat)
        G.rail(w / 2, yc, z0 - 0.008, z1 + 0.006, side='R', mat=mat)
    if bottom:
        G.rail(0, yc - h / 2, z0 - 0.008, z1 + 0.006, side='B', mat=mat)
    return hg


def mag_ribbed_v(G, z_front, z_back, y_top, length, curve, width, mat, part='mag', floor_mat=None):
    """STANAG-style aluminium magazine: curved body + vertical stamped ribs following the curve."""
    body = mag_curved(G, z_front, z_back, y_top, length, curve, width, mat, ribs=False, part=part, floor_mat=floor_mat or mat)
    N = 14
    fr = qb((z_front, y_top), (z_front, y_top - length * 0.55), (z_front - curve, y_top - length), N)
    bk = qb((z_back, y_top), (z_back, y_top - length * 0.6), (z_back - curve, y_top - length), N)
    for k0, k1 in ((0.22, 0.30), (0.62, 0.7)):
        a = [(fr[i][0] + (bk[i][0] - fr[i][0]) * k0, fr[i][1]) for i in range(1, N)]
        b = [(fr[i][0] + (bk[i][0] - fr[i][0]) * k1, fr[i][1]) for i in range(N - 1, 0, -1)]
        G.prism(a + b, width + 0.002, 0, mat, part, bev=0.0005, seg=1, name='rib')
    return body


def folded_bipod(G, z_base, y_base, length, spread=0.013, mat='steel'):
    G.box(0.034, 0.012, 0.024, 0, y_base - 0.006, z_base, mat, bev=0.0015, chamfer=0.003)
    for sx in (-1, 1):
        G.lathe([(0.0042, z_base - 0.005), (0.0042, z_base - length), (0.0028, z_base - length - 0.006)], sx * spread, y_base - 0.01, 12, mat, bev=0.0003)
        G.lathe([(0.0032, z_base - length * 0.55), (0.0032, z_base - length + 0.004)], sx * spread, y_base - 0.01, 12, 'steel2', bev=0.0003)
        G.box(0.008, 0.009, 0.012, sx * spread, y_base - 0.01, z_base - length - 0.008, 'rubber', bev=0.002)


def flip_front(G, z, rail_top, y_line, part='sight'):
    """Folding front sight (deployed) on a rail."""
    G.box(0.02, 0.01, 0.03, 0, rail_top + 0.005, z, 'alu', part, bev=0.0012, chamfer=0.002)
    G.prism([(z + 0.008, rail_top + 0.009), (z - 0.008, rail_top + 0.009), (z - 0.004, y_line - 0.006), (z + 0.004, y_line - 0.006)], 0.022, 0, 'alu', part, bev=0.001, name='ffold')
    G.cut(G.parts[part][-1], G.cutter(G.box, 0.012, 0.03, 0.04, 0, y_line - 0.006, z))
    post_sight(G, z, y_line - 0.012, y_line + 0.001, part=part, ears=False, w=0.003)


# ------------------------------------------------------------------ M17 (pistol)
def pistol():
    """M17: striker-fired service pistol — coyote slide & frame, front/rear serrations, optic-plate rear sight, rail."""
    G = Gun('pistol')
    T = 'tan'
    sl = [(-0.0142, 0.039), (0.0142, 0.039), (0.0142, 0.0655), (0.012, 0.0712), (-0.012, 0.0712), (-0.0142, 0.0655)]
    slide = G.extrude(sl, 0.027, -0.166, T, 'slide', bev=0.0009, name='slide')
    cuts = [G.cutter(G.prism, [(-0.132, 0.038), (-0.17, 0.038), (-0.17, 0.052)], 0.05, 0, 'poly'),             # dust-cover nose taper
            G.cutter(G.box, 0.014, 0.016, 0.044, 0.0085, 0.0725, -0.047)]                                    # ejection port
    for sx in (-1, 1):
        for i in range(8):
            cuts.append(G.cutter(G.box, 0.003, 0.022, 0.0016, sx * 0.0146, 0.054, 0.021 - i * 0.0036))
        for i in range(6):
            cuts.append(G.cutter(G.box, 0.003, 0.02, 0.0016, sx * 0.0146, 0.053, -0.118 - i * 0.0036))
    G.cut(slide, G.join_cutters(cuts))
    G.box(0.012, 0.012, 0.042, 0.005, 0.064, -0.047, 'steel2', 'slide', bev=0.0006)                        # barrel hood
    G.lathe([(0.0042, -0.163), (0.0066, -0.163), (0.0066, -0.169), (0.0042, -0.169)], 0, 0.055, 18, 'steel2', 'slide', bev=0.0003, closed=True)
    G.box(0.0035, 0.0095, 0.007, 0, 0.0765, -0.153, 'steel', 'slide', bev=0.0005, chamfer=0.0008)        # front night sight
    G.cyl(0.0012, 0.001, 0, 0.0775, -0.1495, 'z', 8, 'brass', 'slide')
    G.box(0.022, 0.0045, 0.03, 0, 0.0734, 0.004, 'steel', 'slide', bev=0.0006)                              # optic cover plate
    notch_sight(G, 0.017, 0.0815, 0.021, 0.01, 'slide')
    G.box(0.003, 0.004, 0.016, 0.0145, 0.067, -0.01, 'steel', 'slide', bev=0.0004)                          # extractor
    G.pivot('slide', 0, 0.055, -0.07)
    fr = [(0.03, 0.0395), (-0.16, 0.0395), (-0.16, 0.024), (-0.153, 0.017), (-0.064, 0.017), (-0.058, 0.014), (0.0, 0.014), (0.036, 0.022), (0.045, 0.032), (0.04, 0.0395)]
    G.prism(fr, 0.0285, 0, T, bev=0.0016, name='frame')
    G.rail(0, 0.017, -0.09, -0.148, w=0.019, mat=T, side='B')
    trigger_group(G, -0.064, -0.004, 0.0165, 0.027, guard_mat=T, trig_z=-0.03)
    pistol_grip(G, 0.035, -0.012, 0.02, length=0.084, tilt=0.3, width=0.029, mat='tangrip', part='body')
    G.prism([(0.03, 0.03), (0.05, 0.03), (0.054, 0.024), (0.034, 0.014)], 0.028, 0, T, bev=0.003, name='beaver')
    G.box(0.003, 0.006, 0.026, -0.0155, 0.035, -0.032, 'steel', bev=0.0006)                                  # slide catch
    for sx in (-1, 1):
        G.box(0.003, 0.006, 0.014, sx * 0.0155, 0.034, 0.024, 'steel', bev=0.0006)                          # ambi thumb safety
        G.screw(sx * 0.0143, 0.03, -0.012, r=0.0017)
    G.box(0.003, 0.004, 0.012, -0.0155, 0.026, -0.066, 'steel', bev=0.0005)                                  # takedown lever
    G.box(0.009, 0.008, 0.008, -0.0125, 0.012, -0.005, 'steel', bev=0.0015)                                  # mag release
    mb = G.box(0.021, 0.086, 0.03, 0, -0.028, 0.012, 'steel2', 'mag', bev=0.001, chamfer=0.003)
    bp = G.box(0.026, 0.008, 0.036, 0, -0.074, 0.012, 'poly', 'mag', bev=0.002)
    for ob in (mb, bp):
        _xform_three(ob, rot=(-0.3, 0, 0), pivot=(0, 0.015, 0.012))
    G.pivot('mag', 0, 0.015, 0.012)
    G.empty('muzzle', 0, 0.055, -0.17)
    G.empty('sight_anchor', 0, 0.08, -0.1)
    G.empty('eject', 0.02, 0.06, -0.06)
    return G


# ------------------------------------------------------------------ MP5 (smg)
def smg():
    """MP5 (A3): slim stamped receiver with cocking tube, hooded front ring, rear drum diopter, slim handguard,
    curved 30-rd mag, navy lower, collapsible strut stock, claw-style rail mount."""
    G = Gun('smg')
    # receiver: round-topped cocking-tube section over a flat-sided lower section
    sec = [(-0.017, 0.038), (0.017, 0.038)] + [(0.017 * math.cos(math.radians(a)), 0.063 + 0.017 * math.sin(math.radians(a))) for a in range(0, 181, 15)]
    rec = G.extrude(sec, 0.05, -0.14, 'steel', bev=0.001, name='rec')
    cuts = [G.cutter(G.box, 0.01, 0.012, 0.04, 0.017, 0.058, -0.035)]                                         # ejection port
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.003, 0.0025, 0.16, sx * 0.0175, 0.049, -0.045))                         # pressed groove
    G.cut(rec, G.join_cutters(cuts))
    G.box(0.004, 0.01, 0.036, 0.0145, 0.058, -0.035, 'steel2', bev=0.0004)
    # cocking tube runs forward to the front sight
    G.lathe([(0.0145, -0.13), (0.0145, -0.262), (0.012, -0.27), (0.0, -0.27)], 0, 0.066, 24, 'steel', bev=0.0005)
    cl = G.box(0.004, 0.006, 0.07, -0.0135, 0.075, -0.205, 'steel', bev=0.0004)                                 # cocking slot cover
    _xform_three(cl, rot=(0, 0, 0.8), pivot=(0, 0.066, -0.205))
    ch = G.box(0.006, 0.026, 0.008, -0.022, 0.08, -0.235, 'steel', bev=0.001)                                   # cocking handle (folded up 45 deg)
    _xform_three(ch, rot=(0, 0, 0.75), pivot=(-0.012, 0.072, -0.235))
    G.cyl(0.005, 0.014, -0.03, 0.093, -0.235, 'z', 12, 'poly')
    # slim handguard under the tube
    hg = G.extrude(rrect(0.034, 0.034, 0.012, 3, 0, 0.038), -0.14, -0.255, 'poly', bev=0.0015, name='hg', scale1=(0.92, 0.9, 0, 0.044))
    G.cut(hg, G.join_cutters([G.cutter(G.box, 0.05, 0.003, 0.004, 0, 0.03, -0.155 - i * 0.012) for i in range(8)]))
    # barrel with tri-lug + front sight hood
    to_part(G, G.lathe([(0.0095, -0.25), (0.0095, -0.285), (0.0105, -0.286), (0.0105, -0.3), (0.0085, -0.302), (0.0085, -0.33), (0.006, -0.333), (0.0, -0.333)], 0, 0.045, 20, 'steel', bev=0.0004), 'barrel', (0, 0.045, -0.27))
    for a in (90, 210, 330):
        lug = G.box(0.006, 0.004, 0.012, 0, 0.0115, -0.292, 'steel', bev=0.0005)
        _xform_three(lug, rot=(0, 0, math.radians(a - 90)), pivot=(0, 0, 0))
        _xform_three(lug, loc=(0, 0.045, 0))
        to_part(G, lug, 'barrel')
    G.box(0.014, 0.022, 0.016, 0, 0.081, -0.262, 'steel', bev=0.0012, chamfer=0.002)
    tube(G, 0.0092, 0.0118, -0.256, -0.268, 0, 0.096, 24, mat='steel', bev=0.0004)
    G.box(0.0026, 0.01, 0.004, 0, 0.091, -0.262, 'steel', bev=0.0002)                                         # post inside hood
    # rear diopter drum
    G.box(0.018, 0.012, 0.018, 0, 0.081, 0.03, 'steel', bev=0.0012, chamfer=0.002)
    drum = G.lathe([(0.0, -0.011), (0.0085, -0.011), (0.0085, 0.011), (0.0, 0.011)], 0, 0, 12, 'steel', bev=0.0006, phase=PI / 12)
    _xform_three(drum, rot=(0, PI / 2, 0), pivot=(0, 0, 0))
    _xform_three(drum, loc=(0, 0.0835, 0.03))
    G.cut(drum, G.cutter(G.box, 0.0035, 0.006, 0.05, 0, 0.0935, 0.03))
    # claw mount with a short rail (optics)
    G.box(0.022, 0.006, 0.09, 0, 0.0795, -0.05, 'alu', bev=0.0012)
    for z in (-0.01, -0.085):
        for sx in (-1, 1):
            G.box(0.004, 0.012, 0.012, sx * 0.012, 0.074, z, 'alu', bev=0.0008)
    G.rail(0, 0.088, -0.005, -0.095, w=0.02)
    # navy lower + grip
    low = [(0.05, 0.038), (-0.08, 0.038), (-0.085, 0.02), (-0.075, 0.012), (0.0, 0.012), (0.035, 0.016), (0.052, 0.028)]
    G.prism(low, 0.036, 0, 'poly', bev=0.0018, name='lower')
    trigger_group(G, -0.072, -0.008, 0.013, 0.025, guard_mat='poly')
    pistol_grip(G, 0.052, 0.014, 0.015, length=0.09, tilt=0.24, width=0.031, mat='polygrip')
    G.box(0.004, 0.006, 0.02, -0.0195, 0.03, 0.02, 'steel', bev=0.0006, rot=(0.4, 0, 0))                     # selector
    for sx in (-1, 1):
        G.screw(sx * 0.0185, 0.03, 0.04, r=0.0026)
        G.screw(sx * 0.0175, 0.058, 0.044, r=0.0022)
    # magwell + paddle
    mw = G.prism([(-0.142, 0.038), (-0.098, 0.038), (-0.098, 0.002), (-0.144, 0.002)], 0.03, 0, 'steel', bev=0.0012, name='magwell')
    G.cut(mw, G.cutter(G.box, 0.02, 0.05, 0.034, 0, 0.0, -0.12))
    G.box(0.014, 0.004, 0.012, 0, 0.0, -0.092, 'steel', bev=0.0008)
    # A3 collapsible stock: two struts each side + curved buttplate
    G.box(0.038, 0.03, 0.012, 0, 0.055, 0.056, 'steel', 'stock', bev=0.0015)
    for sx in (-1, 1):
        G.lathe([(0.004, 0.056), (0.004, 0.225)], sx * 0.0165, 0.064, 10, 'steel2', 'stock', bev=0.0003)
        s2 = G.lathe([(0.004, 0.056), (0.004, 0.23)], sx * 0.0165, 0.036, 10, 'steel2', 'stock', bev=0.0003)
        _xform_three(s2, rot=(-0.18, 0, 0), pivot=(sx * 0.0165, 0.036, 0.056))
    bp = [(0.222, 0.078), (0.232, 0.08), (0.238, 0.06), (0.24, -0.004), (0.234, -0.012), (0.222, -0.01)]
    G.prism(bp, 0.04, 0, 'steel', 'stock', bev=0.0025, seg=2)
    G.prism([(0.237, 0.08), (0.247, 0.077), (0.249, -0.01), (0.238, -0.014)], 0.042, 0, 'rubber', 'stock', bev=0.003, seg=2)
    # curved 30-rd 9 mm magazine
    mag_curved(G, -0.134, -0.106, 0.004, 0.165, 0.045, 0.021, 'steel2', ribs=False, floor_mat='steel')
    G.pivot('mag', 0, 0.0, -0.12)
    G.empty('muzzle', 0, 0.045, -0.335)
    G.empty('sight_anchor', 0, 0.097, -0.1)
    G.empty('eject', 0.03, 0.06, -0.08)
    return G


# ------------------------------------------------------------------ M4A1 (rifle)
def rifle():
    """M4A1: flat-top upper, quad-rail handguard, A-frame front sight base, A2 flash hider,
    6-position collapsible stock, 30-rd aluminium mag, tube red dot."""
    G = Gun('rifle')
    ar_upper(G, 0.072, -0.19, 0.085)
    ar_lower(G, 0.072, -0.158, -0.098, -0.004)
    trigger_group(G, -0.09, -0.006, 0.012, 0.024, guard_mat='alu')
    pistol_grip(G, 0.058, 0.02, 0.014, length=0.092, tilt=0.32, width=0.03, mat='polygrip')
    quad_rail(G, -0.19, -0.432, 0.055, 0.05, 0.06)
    G.lathe([(0.0, -0.186), (0.024, -0.186), (0.024, -0.194), (0.0, -0.194)], 0, 0.055, 24, 'alu', bev=0.0006)   # delta ring
    G.rail(0, 0.094, 0.068, -0.43)
    # barrel + A-frame front sight base with bayonet lug
    to_part(G, G.lathe([(0.0098, -0.19), (0.0098, -0.476), (0.0088, -0.48), (0.0088, -0.61)], 0, 0.05, 20, 'steel', bev=0.0004, name='barrel'), 'barrel', (0, 0.05, -0.48))
    G.lathe([(0.0128, -0.442), (0.0128, -0.476)], 0, 0.05, 20, 'steel', bev=0.0006)
    fsb = G.prism([(-0.441, 0.058), (-0.477, 0.058), (-0.469, 0.103), (-0.465, 0.112), (-0.453, 0.112), (-0.449, 0.103)], 0.013, 0, 'steel', bev=0.0008, name='fsb')
    G.cut(fsb, G.cutter(G.box, 0.03, 0.02, 0.008, 0, 0.104, -0.459))
    for sx in (-1, 1):
        G.prism([(-0.454, 0.1), (-0.464, 0.1), (-0.463, 0.119), (-0.455, 0.119)], 0.0025, sx * 0.0072, 'steel', bev=0.0004, seg=1, name='ear')
    G.box(0.0028, 0.012, 0.004, 0, 0.112, -0.459, 'steel', bev=0.0002)                                         # front post
    G.box(0.009, 0.012, 0.022, 0, 0.034, -0.462, 'steel', bev=0.0008)                                          # bayonet lug
    G.torus(0.006, 0.0014, 0, 0.028, -0.47, axis='x', seg=14, seg2=6)                                          # sling swivel
    to_part(G, slots_hider(G, -0.606, 0.011, 0.064, 0.05), 'mdev', (0, 0.05, -0.606))
    # stock
    buffer_tube(G, 0.072, 0.25)
    m4_stock(G)
    # 30-rd aluminium STANAG
    mag_ribbed_v(G, -0.155, -0.101, 0.012, 0.15, 0.03, 0.0235, 'alugrey')
    G.pivot('mag', 0, 0.0, -0.13)
    red_dot(G, 0.125, -0.105, -0.045, 0.094)
    G.empty('muzzle', 0, 0.05, -0.67)
    G.empty('sight_anchor', 0, 0.125, -0.07)
    G.empty('eject', 0.03, 0.06, -0.05)
    return G


# ------------------------------------------------------------------ M870 (shotgun)
def shotgun():
    """M870: pump-action 12 ga, steel receiver, synthetic stock & ribbed fore-end, tube magazine, bead sight."""
    G = Gun('shotgun')
    rc = [(0.062, 0.016), (0.062, 0.066)] + qb((0.062, 0.066), (0.058, 0.077), (0.04, 0.0775), 3)[1:] + [(-0.162, 0.0775), (-0.17, 0.072), (-0.17, 0.016), (-0.158, 0.012), (0.05, 0.012)]
    rec = G.prism(rc, 0.044, 0, 'blued', bev=0.0014, name='receiver')
    G.cut(rec, G.join_cutters([G.cutter(G.box, 0.012, 0.022, 0.064, 0.022, 0.054, -0.075), G.cutter(G.box, 0.026, 0.02, 0.075, 0, 0.012, -0.1)]))
    G.box(0.004, 0.02, 0.06, 0.0175, 0.054, -0.075, 'steel2', bev=0.0004)                                       # bolt
    for sx in (-1, 1):
        G.screw(sx * 0.022, 0.024, 0.035, r=0.0024)
        G.screw(sx * 0.022, 0.024, -0.035, r=0.0024)
    G.cut(G.box(0.04, 0.004, 0.2, 0, 0.0785, -0.06, 'blued', bev=0.0006), G.cutter(G.box, 0.003, 0.004, 0.25, 0, 0.081, -0.06))   # matted top groove
    # trigger plate (black alloy) with guard, crossbolt safety, action release
    G.prism([(0.05, 0.014), (-0.05, 0.014), (-0.05, 0.008), (0.05, 0.008)], 0.03, 0, 'alu', bev=0.001, name='tplate')
    trigger_group(G, -0.03, 0.03, 0.009, 0.026, guard_mat='alu', trig_z=0.0)
    G.cyl(0.0035, 0.036, 0, 0.002, 0.038, 'x', 12, 'steel2')
    G.box(0.003, 0.01, 0.012, -0.016, 0.0, -0.036, 'steel', bev=0.0005)
    # synthetic stock: wrist on the body (so the hand still has a grip with a mod stock), butt on the stock part
    wrist = [(0.06, 0.077), (0.14, 0.068), (0.14, -0.022)] + qb((0.14, -0.022), (0.1, -0.012), (0.075, -0.0), 3)[1:] + [(0.06, 0.012)]
    G.prism(wrist, 0.036, 0, 'polygrip', bev=0.0045, seg=3, name='wrist')
    butt = [(0.138, 0.068), (0.335, 0.07), (0.338, 0.064), (0.338, -0.058), (0.33, -0.062)] + qb((0.33, -0.062), (0.22, -0.042), (0.138, -0.022), 5)[1:]
    G.prism(butt, 0.04, 0, 'poly', 'stock', bev=0.0035, name='butt')
    G.prism([(0.336, 0.072), (0.356, 0.072), (0.358, -0.06), (0.336, -0.064)], 0.043, 0, 'rubber', 'stock', bev=0.004)
    G.cyl(0.0035, 0.045, 0, -0.045, 0.3, 'x', 10, 'steel', 'stock')
    # barrel, tube, cap, barrel loop, bead
    G.lathe([(0.0145, -0.17), (0.0145, -0.21), (0.0135, -0.26), (0.0132, -0.65), (0.012, -0.656), (0.0, -0.656)], 0, 0.06, 24, 'blued', bev=0.0004)
    G.cut(G.parts['body'][-1], G.cutter(G.cyl, 0.0094, 0.04, 0, 0.06, -0.66))
    G.lathe([(0.0122, -0.17), (0.0122, -0.556), (0.0, -0.556)], 0, 0.03, 20, 'steel', bev=0.0004)
    G.lathe([(0.0, -0.553), (0.0135, -0.553), (0.0135, -0.57), (0.0125, -0.575), (0.0125, -0.58), (0.009, -0.586), (0.0, -0.586)], 0, 0.03, 20, 'steel2', bev=0.0005)
    G.torus(0.006, 0.0013, 0, 0.012, -0.578, axis='x', seg=14, seg2=6)
    G.prism([(-0.525, 0.074), (-0.548, 0.074), (-0.55, 0.026), (-0.523, 0.026)], 0.014, 0, 'blued', bev=0.0015, name='loop')
    G.lathe([(0.0, 0.0), (0.0026, 0.0), (0.0026, 0.002), (0.0, 0.0042)], 0, 0, 10, 'brass', bev=0.0, rot=(-PI / 2, 0, 0), pivot=(0, 0, 0))
    _xform_three(G.parts['body'][-1], loc=(0, 0.0735, -0.632))
    # synthetic fore-end (pump) with lengthwise grip grooves + action bars
    fe = rrect(0.046, 0.042, 0.016, 4, 0, 0.03)
    pump = G.extrude(fe, -0.228, -0.372, 'poly', 'pump', bev=0.002, name='fe', scale1=(0.95, 0.95, 0, 0.03))
    pc = [G.cutter(G.cyl, 0.0128, 0.2, 0, 0.03, -0.3), G.cutter(G.cyl, 0.0142, 0.2, 0, 0.06, -0.3)]
    for sx in (-1, 1):
        for k in range(4):
            pc.append(G.cutter(G.box, 0.006, 0.0025, 0.12, sx * 0.0235, 0.018 + k * 0.007, -0.3))
    G.cut(pump, G.join_cutters(pc))
    for sx in (-1, 1):
        G.box(0.003, 0.006, 0.17, sx * 0.0145, 0.03, -0.2, 'steel', 'pump', bev=0.0004)
    G.pivot('pump', 0, 0.035, -0.3)
    G.empty('muzzle', 0, 0.06, -0.66)
    G.empty('sight_anchor', 0, 0.082, -0.1)
    G.empty('eject', 0.03, 0.06, -0.06)
    return G


# ------------------------------------------------------------------ M110 (dmr)
def dmr():
    """M110: AR-10 pattern 7.62 marksman rifle, long free-float rail, folded bipod, adjustable stock, scope."""
    G = Gun('dmr')
    T = 'tan'
    ar_upper(G, 0.092, -0.25, 0.075, w=0.05, mat=T, port_z=-0.05)
    ar_lower(G, 0.092, -0.182, -0.098, -0.012, w=0.046, mat=T, bottom=0.008)
    trigger_group(G, -0.09, -0.006, 0.008, 0.024, guard_mat=T)
    pistol_grip(G, 0.078, 0.038, 0.01, length=0.094, tilt=0.3, width=0.032, mat='polygrip')
    # long free-float rail: square tube, full top rail, rail segments and slots
    hg = G.extrude(chamfer_rect(0.054, 0.064, 0.01, 0, 0.043), -0.25, -0.61, T, bev=0.001, name='hg')
    cuts = [G.cutter(G.extrude, chamfer_rect(0.044, 0.054, 0.008, 0, 0.043), -0.24, -0.62, 'poly')]
    for i in range(6):
        z = -0.29 - i * 0.052
        for sx in (-1, 1):
            cuts.append(G.cutter(G.prism, [(z + u, 0.043 + v) for u, v in rrect(0.032, 0.0075, 0.0037, 3)], 0.02, sx * 0.027, 'poly'))
    G.cut(hg, G.join_cutters(cuts))
    G.rail(0, 0.084, 0.088, -0.608)
    G.rail(-0.027, 0.043, -0.41, -0.47, side='L', mat=T)
    G.rail(0.027, 0.043, -0.53, -0.59, side='R', mat=T)
    G.rail(0, 0.011, -0.53, -0.6, side='B', mat=T)
    folded_bipod(G, -0.565, 0.002, 0.17)
    to_part(G, G.lathe([(0.0115, -0.25), (0.0115, -0.6), (0.0105, -0.62), (0.0105, -0.76)], 0, 0.05, 24, 'steel', bev=0.0004), 'barrel', (0, 0.05, -0.61))
    # suppressor-mount muzzle brake (ratchet ring + ports)
    mb = G.lathe([(0.0, -0.758), (0.0135, -0.758), (0.0145, -0.762), (0.0145, -0.8), (0.0128, -0.802), (0.0128, -0.81), (0.0145, -0.812), (0.0145, -0.845), (0.012, -0.85), (0.0, -0.85)], 0, 0.05, 24, 'steel', bev=0.0005)
    G.cut(mb, G.join_cutters([G.cutter(G.box, 0.04, 0.006, 0.007, 0, 0.05, -0.82 - i * 0.011) for i in range(3)] + [G.cutter(G.cyl, 0.0055, 0.1, 0, 0.05, -0.83)]))
    to_part(G, mb, 'mdev', (0, 0.05, -0.758))
    # PRS-style adjustable stock
    buffer_tube(G, 0.092, 0.21)
    st = [(0.11, 0.07), (0.335, 0.072), (0.338, 0.062), (0.338, -0.048), (0.33, -0.054), (0.25, -0.044), (0.2, 0.012), (0.13, 0.03), (0.11, 0.036)]
    G.prism(st, 0.044, 0, 'poly', 'stock', bev=0.003, name='prs')
    G.box(0.036, 0.016, 0.12, 0, 0.083, 0.255, 'poly', 'stock', bev=0.004)
    G.cyl(0.009, 0.012, -0.024, 0.06, 0.2, 'x', 18, 'alu', 'stock')
    G.cyl(0.009, 0.012, -0.024, 0.02, 0.312, 'x', 18, 'alu', 'stock')
    G.prism([(0.338, 0.076), (0.356, 0.076), (0.358, -0.05), (0.338, -0.055)], 0.047, 0, 'rubber', 'stock', bev=0.003)
    G.rail(0, -0.042, 0.26, 0.31, w=0.018, side='B', part='stock', mat='alu')
    # 20-rd polymer magazine
    mag_curved(G, -0.176, -0.103, 0.012, 0.11, 0.012, 0.027, 'poly', ribs=True)
    G.pivot('mag', 0, 0.0, -0.14)
    scope(G, 0.13, -0.235, 0.085, [-0.12, 0.0], 0.084)
    G.empty('muzzle', 0, 0.05, -0.85)
    G.empty('sight_anchor', 0, 0.13, -0.07)
    G.empty('eject', 0.03, 0.06, -0.06)
    return G


# ------------------------------------------------------------------ M29-style .44 revolver
def revolver():
    """Large-frame .44 Magnum double-action revolver: 6.5in ribbed barrel with ejector-rod shroud, fluted cylinder,
    adjustable rear sight, red-ramp front, wide target hammer, wooden finger-groove grips."""
    G = Gun('revolver')
    B = 'blued'
    fr = [(0.036, 0.068), (0.012, 0.079), (-0.07, 0.079), (-0.073, 0.064), (-0.073, 0.027), (-0.06, 0.019), (0.0, 0.019), (0.02, 0.023), (0.037, 0.04)]
    frame = G.prism(fr, 0.031, 0, B, bev=0.0012, name='frame')
    G.cut(frame, G.cutter(G.box, 0.05, 0.05, 0.047, 0, 0.048, -0.025))
    G.box(0.031, 0.006, 0.047, 0, 0.076, -0.025, B, bev=0.001)
    G.box(0.031, 0.005, 0.047, 0, 0.0215, -0.025, B, bev=0.001)
    G.prism([(0.03, 0.03), (-0.0, 0.03), (-0.0, 0.066), (0.03, 0.066)], 0.0015, 0.0158, B, bev=0.0003, seg=1, name='sideplate')
    for z, y in ((0.025, 0.06), (0.025, 0.034), (0.005, 0.064), (0.008, 0.028)):
        G.screw(0.0168, y, z, r=0.0019)
    # barrel: tapered, full-length top rib, half-length ejector shroud
    G.lathe([(0.0118, -0.072), (0.0112, -0.12), (0.0108, -0.232), (0.0098, -0.237), (0.0, -0.237)], 0, 0.058, 24, B, bev=0.0005)
    G.cut(G.parts['body'][-1], G.cutter(G.cyl, 0.0055, 0.03, 0, 0.058, -0.242))
    G.prism([(-0.072, 0.0695), (-0.236, 0.0695), (-0.236, 0.073), (-0.072, 0.074)], 0.0085, 0, B, bev=0.0008, name='rib')
    G.cut(G.parts['body'][-1], G.join_cutters([G.cutter(G.box, 0.002, 0.003, 0.17, sx * 0.0026, 0.074, -0.154) for sx in (-1, 1)]))
    G.prism([(-0.072, 0.05), (-0.17, 0.05), (-0.17, 0.04)] + qb((-0.17, 0.04), (-0.17, 0.033), (-0.16, 0.033), 2)[1:] + [(-0.078, 0.031), (-0.072, 0.034)], 0.0155, 0, B, bev=0.0012, name='shroud')
    G.lathe([(0.0034, -0.048), (0.0034, -0.074)], 0, 0.037, 12, 'steel2', bev=0.0003)
    # sights: red-insert ramp front, adjustable rear on the top strap
    G.prism([(-0.205, 0.0725), (-0.232, 0.0725), (-0.232, 0.0815), (-0.225, 0.0815)], 0.004, 0, B, bev=0.0004, seg=1, name='ramp')
    G.box(0.0042, 0.0025, 0.005, 0, 0.078, -0.222, 'red', bev=0)
    G.box(0.014, 0.004, 0.026, 0, 0.0795, 0.0, B, bev=0.0006)
    notch_sight(G, 0.006, 0.0825, 0.014, 0.006, 'body', mat=B, notch=0.003)
    G.cyl(0.002, 0.004, 0.0075, 0.079, 0.004, 'x', 10, 'steel2')
    # target hammer, trigger, guard, latch
    G.prism([(0.022, 0.06), (0.034, 0.061), (0.042, 0.07), (0.049, 0.073), (0.047, 0.077), (0.034, 0.074), (0.026, 0.075), (0.02, 0.068)], 0.011, 0, 'steel', bev=0.0007, name='hammer')
    G.cut(G.parts['body'][-1], G.join_cutters([G.cutter(G.box, 0.02, 0.0012, 0.002, 0, 0.076, 0.044 - i * 0.003) for i in range(4)]))
    trigger_group(G, -0.054, 0.004, 0.02, 0.026, guard_mat=B, trig_z=-0.022)
    G.box(0.006, 0.009, 0.014, -0.0165, 0.056, 0.014, 'steel', bev=0.0009)                                     # cylinder release
    # finger-groove wooden target grips (round butt) + grip screw
    gp = pistol_grip(G, 0.047, 0.004, 0.025, length=0.1, tilt=0.36, width=0.036, mat='wood', thumb=False, part='body')
    G.screw(0.0182, -0.018, 0.033, r=0.0028, mat='steel2')
    G.screw(-0.0182, -0.018, 0.033, r=0.0028, mat='steel2')
    # cylinder (= magazine; spins on its own axis, swings out on reload)
    cyl = G.lathe([(0.0, -0.002), (0.0205, -0.002), (0.0228, -0.0045), (0.0228, -0.0455), (0.0205, -0.048), (0.0, -0.048)], 0, 0.048, 36, B, 'mag', bev=0.0005)
    cc = []
    for i in range(6):
        a = PI / 6 + i * PI / 3
        cc.append(G.cutter(G.cyl, 0.0042, 0.03, 0.026 * math.cos(a), 0.048 + 0.026 * math.sin(a), -0.034, 'z', 12))
        b = i * PI / 3
        cc.append(G.cutter(G.cyl, 0.0054, 0.016, 0.0138 * math.cos(b), 0.048 + 0.0138 * math.sin(b), -0.05, 'z', 14))
    cc.append(G.cutter(G.cyl, 0.003, 0.01, 0, 0.048, -0.05, 'z', 10))
    G.cut(cyl, G.join_cutters(cc))
    for i in range(6):   # brass case rims visible at the rear of the chambers
        b = i * PI / 3
        G.cyl(0.0058, 0.0016, 0.0138 * math.cos(b), 0.048 + 0.0138 * math.sin(b), -0.0012, 'z', 12, 'brass', 'mag', bev=0)
    G.pivot('mag', 0, 0.048, -0.025)
    G.empty('muzzle', 0, 0.058, -0.24)
    G.empty('sight_anchor', 0, 0.08, -0.1)
    G.empty('eject', 0.02, 0.06, -0.03)
    return G


# ------------------------------------------------------------------ Micro UZI (pdw)
def pdw():
    """Micro UZI: compact boxy stamped receiver with pressed ribs, top cocking knob, magazine through the grip,
    grip safety, big trigger guard, barrel nut, folding wire stock."""
    G = Gun('pdw')
    rec = G.extrude(chamfer_rect(0.044, 0.06, 0.006, 0, 0.045), 0.05, -0.17, 'steel', bev=0.0012, name='rec')
    cuts = [G.cutter(G.box, 0.012, 0.016, 0.04, 0.022, 0.06, -0.035), G.cutter(G.box, 0.006, 0.02, 0.12, 0, 0.075, -0.075)]
    for sx in (-1, 1):
        for y in (0.03, 0.057):
            cuts.append(G.cutter(G.box, 0.003, 0.004, 0.19, sx * 0.0225, y, -0.06))
    G.cut(rec, *cuts)   # one at a time: the port overlaps a rib groove (a joined cutter breaks the exact solver)
    G.box(0.004, 0.014, 0.036, 0.0185, 0.06, -0.035, 'steel2', bev=0.0004)
    # top cocking knob (ribbed)
    kp = [(0.0, 0.0)]
    for i in range(6):
        kp += [(0.0072, 0.002 + i * 0.0024), (0.0082, 0.0032 + i * 0.0024)]
    kp += [(0.0072, 0.016), (0.0, 0.017)]
    knob = G.lathe(kp, 0, 0, 16, 'poly', bev=0.0)
    _xform_three(knob, rot=(-PI / 2, 0, 0), pivot=(0, 0, 0))
    _xform_three(knob, loc=(0, 0.071, -0.12))
    # front: barrel nut + short barrel, front post with ears; rear flip sight
    nut = [(0.0, -0.168)]
    for i in range(5):
        nut += [(0.0138, -0.169 - i * 0.004), (0.0128, -0.171 - i * 0.004)]
    nut += [(0.0125, -0.19), (0.0, -0.19)]
    G.lathe(nut, 0, 0.045, 24, 'steel', bev=0.0)
    to_part(G, G.lathe([(0.0072, -0.19), (0.0072, -0.203), (0.0058, -0.205), (0.0, -0.205)], 0, 0.045, 16, 'steel2', bev=0.0003), 'barrel', (0, 0.045, -0.19))
    G.box(0.016, 0.012, 0.016, 0, 0.081, -0.158, 'steel', bev=0.0012, chamfer=0.002)
    post_sight(G, -0.158, 0.087, 0.1, part='body', w=0.003)
    G.box(0.018, 0.01, 0.016, 0, 0.08, 0.036, 'steel', bev=0.001)
    aperture_sight(G, 0.036, 0.1, r=0.0042, y_base=0.084, part='body')
    G.rail(0, 0.087, 0.02, -0.065, w=0.019)
    G.rail(-0.022, 0.045, -0.12, -0.16, w=0.016, side='L')
    # grip frame + polymer panels, grip safety, trigger guard
    grip = pistol_grip(G, 0.042, -0.004, 0.016, length=0.098, tilt=0.12, width=0.036, mat='polygrip', thumb=False, part='body')
    G.box(0.006, 0.06, 0.008, 0, -0.025, 0.047, 'steel', bev=0.0012, rot=(-0.12, 0, 0))                      # grip safety
    gd = [(-0.0, 0.016), (-0.075, 0.016), (-0.079, 0.006), (-0.072, -0.018), (-0.004, -0.018)]
    g = G.prism(gd, 0.012, 0, 'steel', bev=0.0012, name='guard')
    G.cut(g, G.cutter(G.prism, [(-0.004, 0.02), (-0.07, 0.02), (-0.073, 0.008), (-0.067, -0.013), (-0.003, -0.013)], 0.03, 0, 'poly'))
    G.prism(qb((-0.03, 0.016), (-0.034, 0.006), (-0.028, -0.003), 4) + qb((-0.025, -0.003), (-0.029, 0.006), (-0.026, 0.016), 4), 0.005, 0, 'steel', bev=0.0004, name='trig')
    G.box(0.004, 0.006, 0.014, -0.0235, 0.026, 0.02, 'steel', bev=0.0006)                                       # selector
    # folding wire stock (extended)
    G.box(0.046, 0.014, 0.014, 0, 0.045, 0.054, 'steel', 'stock', bev=0.0015)
    for sx in (-1, 1):
        G.lathe([(0.0038, 0.055), (0.0038, 0.212)], sx * 0.018, 0.05, 10, 'steel', 'stock', bev=0.0003)
        s2 = G.lathe([(0.0038, 0.055), (0.0038, 0.215)], sx * 0.018, 0.03, 10, 'steel', 'stock', bev=0.0003)
        _xform_three(s2, rot=(-0.2, 0, 0), pivot=(sx * 0.018, 0.03, 0.055))
    G.prism([(0.208, 0.062), (0.222, 0.062), (0.224, -0.004), (0.21, -0.006)], 0.044, 0, 'steel', 'stock', bev=0.003)
    G.prism([(0.222, 0.064), (0.232, 0.062), (0.234, -0.006), (0.223, -0.008)], 0.046, 0, 'rubber', 'stock', bev=0.003)
    # magazine through the grip (protrudes below)
    mb = G.box(0.02, 0.17, 0.026, 0, -0.07, 0.0, 'steel2', 'mag', bev=0.001, chamfer=0.003)
    bp = G.box(0.025, 0.01, 0.032, 0, -0.155, 0.0, 'steel', 'mag', bev=0.002)
    for ob in (mb, bp):
        _xform_three(ob, rot=(-0.12, 0, 0), pivot=(0, 0.0, 0.0))
        _xform_three(ob, loc=(0, 0.0, 0.02))
    G.pivot('mag', 0, 0.0, 0.02)
    G.empty('muzzle', 0, 0.045, -0.205)
    G.empty('sight_anchor', 0, 0.1, -0.1)
    G.empty('eject', 0.03, 0.06, -0.04)
    return G


# ------------------------------------------------------------------ M7 (battle)
def battle_m7():
    """M7 (NGSW rifle, MCX-Spear pattern): two-piece receiver — flat-top coyote upper with a full-length continuous rail,
    AR-pattern lower (flared magwell, ambi controls) in a slightly different tan; long SLIM free-float M-LOK handguard
    under a rail spine, ending short of a large suppressor-mount flash hider; left side charger + rear T-handle stub;
    folding/collapsing skeletal stock on a short tube; 25-rd 6.8 polymer magazine."""
    G = Gun('battle_m7')
    T, T2, K = 'tan', 'tan2', 'alu'          # coyote upper/furniture, lower, black controls
    HG_END, MD0 = -0.67, -0.705              # handguard front, muzzle device rear
    # ---------------- upper (taller and wider than the handguard)
    ar_upper(G, 0.095, -0.215, 0.085, w=0.042, yb=0.046, mat=T, port_z=-0.045, fa=False)
    # left non-reciprocating side charging handle: slot, folded lever, knob
    up_l = G.parts['body'][0]
    G.cut(up_l, G.cutter(G.box, 0.008, 0.007, 0.13, -0.021, 0.068, -0.135))
    G.box(0.006, 0.008, 0.03, -0.024, 0.068, -0.19, K, bev=0.0012, chamfer=0.0015)
    kn = G.lathe([(0.0, 0.0), (0.0058, 0.0), (0.0058, 0.012), (0.0045, 0.015), (0.0, 0.015)], 0, 0, 16, K, bev=0.0)
    _xform_three(kn, rot=(0, -PI / 2, 0), pivot=(0, 0, 0))
    _xform_three(kn, loc=(-0.026, 0.068, -0.2))
    for sx in (-1, 1):
        for z in (0.07, -0.2):
            G.screw(sx * 0.0212, 0.054, z, r=0.0021)
    # ---------------- lower (AR pattern, slightly different tan)
    ar_lower(G, 0.095, -0.2, -0.11, -0.016, top=0.046, w=0.044, mat=T2, bottom=0.008)
    # pronounced angled magwell flare (front lip sweeps forward-down) + flared mouth lip around the opening
    G.prism([(-0.196, 0.036), (-0.214, -0.022), (-0.206, -0.026), (-0.19, -0.016), (-0.186, 0.036)], 0.05, 0, T2, bev=0.002, name='mwflare')
    G.extrude(chamfer_rect(0.05, 0.007, 0.002, 0, -0.022), -0.206, -0.112, T2, bev=0.0012, name='mwlip', scale1=(1.0, 1.0, 0, 0))
    G.cut(G.parts['body'][-1], G.cutter(G.box, 0.034, 0.02, 0.088, 0, -0.022, -0.158))
    trigger_group(G, -0.1, -0.006, 0.008, 0.025, guard_mat=T2)
    pistol_grip(G, 0.062, 0.022, 0.01, length=0.094, tilt=0.3, width=0.032, mat='tangrip')
    G.box(0.004, 0.007, 0.024, 0.0245, 0.034, 0.018, K, bev=0.0007, rot=(0.35, 0, 0))                       # ambi selector (right)
    G.box(0.003, 0.018, 0.012, 0.0237, 0.034, -0.1, K, bev=0.0006)                                           # ambi bolt release (right)
    G.prism([(-0.104, 0.012), (-0.09, 0.012), (-0.088, 0.004), (-0.102, 0.002)], 0.004, -0.024, K, bev=0.0006, name='magrel')   # ambi mag release paddle (left)
    G.box(0.05, 0.03, 0.022, 0, 0.06, 0.106, K, bev=0.002, chamfer=0.003)                                     # stock hinge block
    for z, y in ((0.088, 0.038), (-0.548, 0.033)):                                                            # QD sling sockets
        G.lathe([(0.0, 0.0), (0.0062, 0.0), (0.0062, 0.004), (0.0035, 0.004), (0.0035, 0.002), (0.0, 0.002)], 0, 0, 16, K, bev=0.0, rot=(0, -PI / 2, 0), pivot=(0, 0, 0))
        _xform_three(G.parts['body'][-1], loc=(-0.0215 if z > 0 else -0.0175, y if z > 0 else 0.04, z))
    # ---------------- slim free-float M-LOK handguard + rail spine + continuous top rail
    handguard(G, -0.225, HG_END, 0.034, 0.038, 0.053, T, n_slots=9, chamfer=0.008, wall=0.0042, slot_len=0.03)
    G.box(0.04, 0.046, 0.014, 0, 0.051, -0.222, T2, bev=0.0015, chamfer=0.006)                                # barrel-nut collar
    G.extrude([(-0.011, 0.07), (0.011, 0.07), (0.011, 0.085), (-0.011, 0.085)], -0.215, HG_END, T, bev=0.0008, name='spine')
    G.rail(0, 0.094, 0.095, HG_END)
    for sx in (-1, 1):
        for z in (-0.3, -0.45, -0.6):
            G.screw(sx * 0.0171, 0.062, z, r=0.0017)
    # ---------------- barrel (short exposed section) + large suppressor-mount flash hider
    to_part(G, G.lathe([(0.0118, -0.215), (0.0118, HG_END + 0.01), (0.0108, HG_END), (0.0108, MD0 - 0.006)], 0, 0.05, 24, 'steel', bev=0.0004), 'barrel', (0, 0.05, HG_END))
    fh = [(0.0, MD0), (0.0112, MD0), (0.0128, MD0 - 0.004), (0.0172, MD0 - 0.02), (0.0175, MD0 - 0.024), (0.0175, MD0 - 0.03),
          (0.0165, MD0 - 0.032), (0.0165, MD0 - 0.037), (0.0175, MD0 - 0.039), (0.0175, -0.786), (0.0158, -0.79), (0.0125, -0.79),
          (0.0125, -0.775), (0.0, -0.775)]
    fho = G.lathe(fh, 0, 0.05, 32, 'steel', bev=0.0005, name='fh')
    G.cut(fho, G.cutter(G.cyl, 0.0125, 0.03, 0, 0.05, -0.79))                                                # bore cup
    for i in range(6):                                                                                       # open prongs
        c = G.cutter(G.box, 0.0042, 0.02, 0.034, 0, 0.0165, -0.775)
        _xform_three(c, rot=(0, 0, i * PI / 3 + PI / 6), pivot=(0, 0, 0))
        _xform_three(c, loc=(0, 0.05, 0))
        G.cut(fho, c)
    for sx in (-1, 1):                                                                                       # wrench flats
        G.cut(fho, G.cutter(G.box, 0.006, 0.04, 0.012, sx * 0.019, 0.05, MD0 - 0.012))
    to_part(G, fho, 'mdev', (0, 0.05, MD0))
    # ---------------- flip-up irons at both ends of the rail (deployed: sight line 0.12)
    flip_front(G, HG_END + 0.018, 0.094, 0.12)
    aperture_sight(G, 0.075, 0.12, r=0.0085, y_base=0.094, part='sight')
    # ---------------- folding / collapsing skeletal stock on a short tube
    G.cyl(0.0055, 0.034, -0.025, 0.06, 0.106, 'y', 12, 'steel2', 'stock')                                   # hinge pin (left)
    G.box(0.03, 0.026, 0.07, 0, 0.062, 0.152, K, 'stock', bev=0.002, chamfer=0.004)                          # short tube / rail
    G.rail(0, 0.081, 0.125, 0.18, w=0.018, part='stock', mat=K)
    sk = [(0.17, 0.084), (0.3, 0.086), (0.306, 0.08), (0.306, -0.05), (0.292, -0.055), (0.24, -0.02), (0.17, 0.04)]
    st = G.prism(sk, 0.036, 0, T, 'stock', bev=0.003, name='skel')
    G.cut(st, G.cutter(G.prism, [(0.19, 0.068), (0.282, 0.07), (0.284, -0.03), (0.25, -0.006), (0.19, 0.046)], 0.05, 0, 'poly'))
    G.prism([(0.2, 0.084), (0.29, 0.087), (0.292, 0.1), (0.21, 0.098)], 0.03, 0, 'poly', 'stock', bev=0.004, name='cheek')   # cheek piece
    G.prism([(0.305, 0.09), (0.322, 0.088), (0.324, -0.053), (0.305, -0.058)], 0.043, 0, 'rubber', 'stock', bev=0.003, name='pad')
    G.box(0.008, 0.01, 0.016, 0, 0.05, 0.165, 'steel2', 'stock', bev=0.001)                                  # length-adjust latch
    # ---------------- 25-rd 6.8 polymer magazine (slight curve, ribs, flared baseplate)
    mag_curved(G, -0.198, -0.114, 0.012, 0.15, 0.016, 0.03, 'poly', ribs=True, floor_mat='poly')
    G.box(0.036, 0.009, 0.096, 0, -0.143, -0.164, 'poly', 'mag', bev=0.002, rot=(0.12, 0, 0))                 # flared baseplate
    G.pivot('mag', 0, 0.0, -0.15)
    G.empty('muzzle', 0, 0.05, -0.79)
    G.empty('sight_anchor', 0, 0.12, -0.07)
    G.empty('eject', 0.03, 0.06, -0.05)
    return G


# ------------------------------------------------------------------ MK17 (battle, SCAR-H look)
def battle_mk17():
    """MK17 7.62 battle rifle: FDE monolithic upper with full-length top rail, short side/lower rails,
    left non-reciprocating charging handle, polymer lower, side-folding polymer stock, 20-rd steel mag."""
    G = Gun('battle_mk17')
    T = 'tan'
    up = [(0.095, 0.086), (-0.455, 0.086), (-0.462, 0.08), (-0.462, 0.024), (-0.455, 0.018), (-0.222, 0.018), (-0.212, 0.046), (0.095, 0.046)]
    upper = G.prism(up, 0.052, 0, T, bev=0.0022, name='upper')
    cuts = [G.cutter(G.box, 0.012, 0.018, 0.058, 0.026, 0.062, -0.05),                                       # ejection port
            G.cutter(G.box, 0.012, 0.006, 0.24, -0.026, 0.07, -0.2)]                                         # charging-handle slot
    for sx in (-1, 1):
        for i in range(3):
            cuts.append(G.cutter(G.prism, [(-0.26 - i * 0.05 + u, 0.034 + v) for u, v in rrect(0.03, 0.012, 0.0059, 3)], 0.02, sx * 0.026, 'poly'))
    G.cut(upper, G.join_cutters(cuts))
    G.box(0.004, 0.014, 0.054, 0.022, 0.062, -0.05, 'steel', bev=0.0004)
    G.box(0.014, 0.006, 0.026, -0.03, 0.07, -0.13, 'steel', bev=0.0012)                                        # charging handle
    ch = G.lathe([(0.0, 0.0), (0.0055, 0.0), (0.0055, 0.014), (0.004, 0.017), (0.0, 0.017)], 0, 0, 14, 'poly', bev=0.0)
    _xform_three(ch, rot=(0, -PI / 2, 0), pivot=(0, 0, 0))
    _xform_three(ch, rot=(0, 0, -0.5), pivot=(0, 0, 0))
    _xform_three(ch, loc=(-0.035, 0.07, -0.13))
    G.rail(0, 0.094, 0.09, -0.455)
    G.rail(-0.026, 0.05, -0.37, -0.44, side='L', mat=T)
    G.rail(0.026, 0.05, -0.37, -0.44, side='R', mat=T)
    G.rail(0, 0.018, -0.3, -0.45, side='B', mat=T)
    for sx in (-1, 1):
        for z in (0.07, -0.02, -0.19):
            G.screw(sx * 0.0262, 0.05, z, r=0.0022)
    # polymer lower
    low = [(0.095, 0.046), (-0.205, 0.046), (-0.205, 0.024), (-0.198, -0.006), (-0.112, -0.006), (-0.108, 0.008), (0.03, 0.008)] + qb((0.03, 0.008), (0.095, 0.008), (0.095, 0.03), 3)[1:]
    lower = G.prism(low, 0.048, 0, T, bev=0.002, name='lower')
    G.cut(lower, G.cutter(G.box, 0.034, 0.04, 0.074, 0, -0.005, -0.15))
    trigger_group(G, -0.1, -0.006, 0.008, 0.025, guard_mat=T)
    pistol_grip(G, 0.062, 0.022, 0.01, length=0.094, tilt=0.3, width=0.032, mat='polygrip')
    for sx in (-1, 1):
        G.box(0.004, 0.007, 0.024, sx * 0.0255, 0.034, 0.02, 'steel', bev=0.0007, rot=(0.35, 0, 0))
        G.screw(sx * 0.0245, 0.03, 0.075, r=0.0028)
        G.screw(sx * 0.0245, 0.03, -0.19, r=0.0028)
    G.cyl(0.0055, 0.004, 0.0255, 0.026, -0.1, 'x', 14, 'steel2')
    # barrel, gas block stub, flash hider
    to_part(G, G.lathe([(0.0125, -0.455), (0.0125, -0.47), (0.0115, -0.48), (0.0115, -0.715)], 0, 0.05, 24, 'steel', bev=0.0004), 'barrel', (0, 0.05, -0.483))
    G.box(0.024, 0.024, 0.02, 0, 0.052, -0.472, 'steel', bev=0.0015, chamfer=0.003)
    to_part(G, slots_hider(G, -0.712, 0.0135, 0.066, 0.05, angles=(90, 18, 162, 234, 306)), 'mdev', (0, 0.05, -0.712))
    # flip-up irons (sight line 0.12)
    flip_front(G, -0.44, 0.094, 0.12)
    aperture_sight(G, 0.06, 0.12, r=0.0085, y_base=0.094, part='sight')
    # side-folding polymer stock: hinge block, comb with cheek riser, butt, rubber pad
    G.box(0.042, 0.05, 0.024, 0, 0.055, 0.106, T, 'stock', bev=0.0025, chamfer=0.004)
    G.cyl(0.005, 0.054, -0.02, 0.055, 0.108, 'y', 12, 'steel2', 'stock')
    st = [(0.115, 0.082), (0.33, 0.084), (0.336, 0.076), (0.336, -0.05), (0.322, -0.056), (0.25, -0.03), (0.18, 0.02), (0.115, 0.03)]
    stk = G.prism(st, 0.036, 0, T, 'stock', bev=0.003, name='stock')
    G.cut(stk, G.cutter(G.prism, [(0.15, 0.066), (0.29, 0.068), (0.29, -0.024), (0.25, -0.014), (0.17, 0.038)], 0.05, 0, 'poly'))
    G.box(0.03, 0.014, 0.12, 0, 0.09, 0.23, 'poly', 'stock', bev=0.004)
    G.prism([(0.335, 0.088), (0.352, 0.088), (0.354, -0.052), (0.335, -0.058)], 0.044, 0, 'rubber', 'stock', bev=0.003)
    # 20-rd steel magazine
    mag_curved(G, -0.188, -0.112, 0.012, 0.125, 0.012, 0.028, 'steel2', ribs=True, floor_mat='poly')
    G.pivot('mag', 0, 0.0, -0.15)
    G.empty('muzzle', 0, 0.05, -0.78)
    G.empty('sight_anchor', 0, 0.12, -0.07)
    G.empty('eject', 0.03, 0.06, -0.05)
    return G


# ------------------------------------------------------------------ AWM-style .338 bolt action (sniper)
def _bolt(G, knob_mat='poly'):
    G.lathe([(0.0, 0.03), (0.0105, 0.03), (0.0105, 0.088), (0.009, 0.096), (0.0, 0.096)], 0, 0.05, 20, 'steel2', 'bolt', bev=0.0005)
    arm = G.cyl(0.0045, 0.05, 0.03, 0.05, 0.045, 'x', 12, 'steel', 'bolt')
    _xform_three(arm, rot=(0, -0.25, -0.18), pivot=(0.008, 0.05, 0.045))
    knob = G.lathe([(0.0, -0.013), (0.008, -0.011), (0.0125, -0.004), (0.0125, 0.004), (0.008, 0.011), (0.0, 0.013)], 0, 0, 18, knob_mat, 'bolt', bev=0.0)
    _xform_three(knob, rot=(0, PI / 2, 0), pivot=(0, 0, 0))
    _xform_three(knob, loc=(0.059, 0.041, 0.057))
    G.pivot('bolt', 0, 0.05, 0.03)


def _fluted_barrel(G, z0, z1, r0, r1, y=0.05, n=6):
    br = G.lathe([(r0, z0), (r0, z0 - 0.06), (r1, z0 - 0.12), (r1, z1)], 0, y, 24, 'steel', bev=0.0004)
    zc, L = (z0 - 0.15 + z1 + 0.03) / 2, (z0 - 0.15) - (z1 + 0.03)
    fl = []
    for i in range(n):
        c = G.cutter(G.box, 0.0042, 0.006, L, 0, r1 + 0.0012, zc)
        _xform_three(c, rot=(0, 0, i * 2 * PI / n), pivot=(0, 0, zc))
        _xform_three(c, loc=(0, y, 0))
        fl.append(c)
    G.cut(br, G.join_cutters(fl))
    return br


def _port_brake(G, z0, z1, r, y=0.05):
    b = G.lathe([(0.0, z0), (r * 0.85, z0), (r, z0 - 0.004), (r, z1 + 0.004), (r * 0.85, z1), (0.0, z1)], 0, y, 24, 'steel', bev=0.0005, name='brake')
    cuts = [G.cutter(G.cyl, r * 0.45, abs(z1 - z0) * 1.5, 0, y, (z0 + z1) / 2)]
    for i in range(4):
        z = z0 - 0.012 - i * (abs(z1 - z0) - 0.02) / 3.5
        cuts.append(G.cutter(G.cyl, 0.0042, r * 3, 0, y, z, 'x', 12))
        cuts.append(G.cutter(G.cyl, 0.0032, r * 3, 0, y, z, 'y', 10))
    G.cut(b, G.join_cutters(cuts))
    return b


def sniper():
    """AWM-style .338: green thumbhole stock on an aluminium chassis, round action, long fluted barrel,
    multi-port brake, big round bolt knob, folded bipod, 5-rd mag, high-power scope."""
    G = Gun('sniper')
    O = 'olive'
    act = G.lathe([(0.0, 0.08), (0.017, 0.08), (0.0195, 0.075), (0.0195, -0.172), (0.017, -0.18), (0.0, -0.18)], 0, 0.05, 28, 'steel', bev=0.0006)
    G.cut(act, G.cutter(G.box, 0.016, 0.02, 0.07, 0.016, 0.058, 0.0))
    G.rail(0, 0.075, 0.075, -0.175, w=0.02, mat='steel')
    # forend + chassis centre (green stock halves on aluminium)
    fe = [(-0.15, 0.04), (-0.48, 0.04), (-0.5, 0.034), (-0.5, 0.006), (-0.46, -0.004), (-0.15, -0.014)]
    fo = G.prism(fe, 0.05, 0, O, bev=0.003, name='forend')
    G.cut(fo, G.join_cutters([G.cutter(G.cyl, 0.0165, 0.4, 0, 0.05, -0.33)] + [G.cutter(G.prism, [(-0.22 - i * 0.065 + u, 0.016 + v) for u, v in rrect(0.045, 0.01, 0.0049, 3)], 0.07, 0, 'poly') for i in range(4)]))
    ch = [(0.09, 0.036), (-0.152, 0.036), (-0.152, -0.016), (-0.03, -0.018), (0.03, -0.004), (0.09, -0.004)]
    G.prism(ch, 0.052, 0, O, bev=0.003, name='chassis')
    G.box(0.054, 0.006, 0.24, 0, 0.032, -0.03, 'alu', bev=0.0012)                                             # aluminium bedding block edge
    trigger_group(G, -0.042, 0.03, -0.004, 0.026, guard_mat='alu', trig_z=-0.005)
    pistol_grip(G, 0.09, 0.052, -0.002, length=0.092, tilt=0.18, width=0.034, mat='olivegrip', thumb=False)
    folded_bipod(G, -0.43, -0.012, 0.16)
    for sx in (-1, 1):
        G.screw(sx * 0.026, 0.012, -0.02, r=0.003)
        G.screw(sx * 0.026, 0.012, -0.12, r=0.003)
    G.rail(-0.025, 0.018, -0.38, -0.44, side='L', mat='alu')
    to_part(G, _fluted_barrel(G, -0.18, -0.79, 0.0148, 0.0125), 'barrel', (0, 0.05, -0.5))
    to_part(G, _port_brake(G, -0.788, -0.866, 0.0165), 'mdev', (0, 0.05, -0.788))
    _bolt(G)
    # thumbhole stock (green): spine from the action to the butt, joined to the grip bottom -> thumbhole
    st = [(0.088, 0.036), (0.13, 0.064), (0.33, 0.066), (0.338, 0.058), (0.338, -0.052), (0.322, -0.058), (0.22, -0.064), (0.16, -0.075), (0.115, -0.088), (0.098, -0.08),
          (0.1, -0.06), (0.09, -0.004)]
    stock = G.prism(st, 0.046, 0, O, 'stock', bev=0.003, name='awmstock')
    G.cut(stock, G.join_cutters([G.cutter(G.prism, [(0.112, 0.022), (0.19, 0.032), (0.2, -0.02)] + qb((0.2, -0.02), (0.18, -0.05), (0.13, -0.06), 3)[1:] + [(0.112, -0.045)], 0.06, 0, 'poly'),
                                 G.cutter(G.prism, [(0.235, 0.03), (0.3, 0.032), (0.3, -0.028), (0.24, -0.035)], 0.06, 0, 'poly')]))
    G.box(0.036, 0.02, 0.1, 0, 0.08, 0.25, O, 'stock', bev=0.004)                                            # cheekpiece
    G.cyl(0.008, 0.012, 0.024, 0.07, 0.212, 'x', 16, 'alu', 'stock')
    G.prism([(0.338, 0.068), (0.354, 0.068), (0.356, -0.056), (0.338, -0.06)], 0.048, 0, 'rubber', 'stock', bev=0.003)
    G.lathe([(0.0055, 0.0), (0.0055, 0.04), (0.003, 0.046), (0.0, 0.047)], 0, 0, 12, 'steel', 'stock', bev=0.0003, rot=(PI / 2, 0, 0), pivot=(0, 0, 0))   # rear monopod
    _xform_three(G.parts['stock'][-1], loc=(0, -0.06, 0.3))
    G.box(0.028, 0.04, 0.072, 0, -0.012, -0.1, 'steel2', 'mag', bev=0.001, chamfer=0.003)
    G.box(0.032, 0.008, 0.078, 0, -0.034, -0.1, 'poly', 'mag', bev=0.0015)
    G.pivot('mag', 0, 0.0, -0.1)
    scope(G, 0.135, -0.276, 0.108, [-0.13, 0.02], 0.075, r_tube=0.021, r_obj=0.033, r_eye=0.027)
    G.empty('muzzle', 0, 0.05, -0.866)
    G.empty('sight_anchor', 0, 0.135, -0.07)
    G.empty('eject', 0.03, 0.06, 0.0)
    return G


def sniper_mk22():
    """MK22-style multi-role sniper (氷雨 variant): white-cerakote angular chassis with full-length rail,
    long M-LOK handguard, folding skeleton stock with adjustable cheek riser, separate grip."""
    G = Gun('sniper_mk22')
    W = 'white'
    up = [(-0.024, 0.028), (0.024, 0.028), (0.024, 0.06), (0.019, 0.068), (-0.019, 0.068), (-0.024, 0.06)]
    upper = G.extrude(up, 0.09, -0.18, W, bev=0.0014, name='upper')
    G.cut(upper, G.cutter(G.box, 0.012, 0.02, 0.07, 0.025, 0.054, -0.01))
    G.lathe([(0.0175, 0.06), (0.0175, -0.17)], 0, 0.05, 24, 'steel', bev=0.0005)
    G.rail(0, 0.075, 0.088, -0.6)
    hg = G.extrude(chamfer_rect(0.052, 0.058, 0.012, 0, 0.04), -0.18, -0.6, W, bev=0.001, name='hg')
    cuts = [G.cutter(G.extrude, chamfer_rect(0.042, 0.048, 0.009, 0, 0.04), -0.17, -0.61, 'poly')]
    for i in range(7):
        z = -0.21 - i * 0.055
        for sx in (-1, 1):
            cuts.append(G.cutter(G.prism, [(z + u, 0.036 + v) for u, v in rrect(0.032, 0.0075, 0.0037, 3)], 0.02, sx * 0.026, 'poly'))
    G.cut(hg, G.join_cutters(cuts))
    G.rail(-0.026, 0.036, -0.38, -0.44, side='L', mat=W)
    low = [(0.09, 0.028), (-0.18, 0.028), (-0.18, 0.006), (-0.135, -0.03), (-0.068, -0.03), (-0.06, 0.0), (0.09, 0.0)]
    G.prism(low, 0.05, 0, W, bev=0.002, name='lower')
    trigger_group(G, -0.042, 0.03, 0.0, 0.026, guard_mat=W, trig_z=-0.005)
    pistol_grip(G, 0.09, 0.05, 0.002, length=0.094, tilt=0.3, width=0.033, mat='polygrip')
    to_part(G, _fluted_barrel(G, -0.17, -0.79, 0.0142, 0.0122), 'barrel', (0, 0.05, -0.6))
    to_part(G, _port_brake(G, -0.788, -0.866, 0.0165), 'mdev', (0, 0.05, -0.788))
    _bolt(G, knob_mat='poly')
    # folding skeleton stock
    G.box(0.04, 0.05, 0.022, 0, 0.04, 0.1, W, 'stock', bev=0.002, chamfer=0.003)
    sk = [(0.11, 0.065), (0.335, 0.066), (0.338, 0.058), (0.338, -0.05), (0.322, -0.056), (0.24, -0.04), (0.11, 0.015)]
    st = G.prism(sk, 0.03, 0, W, 'stock', bev=0.0025, name='skel')
    G.cut(st, G.cutter(G.prism, [(0.13, 0.052), (0.31, 0.053), (0.31, -0.036), (0.25, -0.026), (0.14, 0.024)], 0.05, 0, 'poly'))
    G.box(0.032, 0.016, 0.12, 0, 0.086, 0.245, 'poly', 'stock', bev=0.004)
    for z in (0.2, 0.29):
        G.cyl(0.004, 0.024, 0, 0.074, z, 'y', 12, 'steel2', 'stock')
    G.prism([(0.338, 0.068), (0.354, 0.068), (0.356, -0.054), (0.338, -0.058)], 0.044, 0, 'rubber', 'stock', bev=0.003)
    G.box(0.028, 0.04, 0.072, 0, -0.012, -0.1, 'steel2', 'mag', bev=0.001, chamfer=0.003)
    G.box(0.032, 0.008, 0.078, 0, -0.034, -0.1, 'poly', 'mag', bev=0.0015)
    G.pivot('mag', 0, 0.0, -0.1)
    scope(G, 0.135, -0.276, 0.108, [-0.13, 0.02], 0.075, r_tube=0.021, r_obj=0.033, r_eye=0.027)
    G.empty('muzzle', 0, 0.05, -0.866)
    G.empty('sight_anchor', 0, 0.135, -0.07)
    G.empty('eject', 0.03, 0.06, 0.0)
    return G


# ------------------------------------------------------------------ M249 (lmg)
def lmg():
    """M249: stamped receiver, feed tray cover with rail, ribbed lower handguard, perforated heat shield,
    carry handle, gas block + folded bipod, birdcage hider, ribbed solid stock, 100-rd soft pouch and belt."""
    G = Gun('lmg')
    rec = G.extrude(chamfer_rect(0.058, 0.08, 0.006, 0, 0.045), 0.09, -0.205, 'steel', bev=0.0012, name='receiver')
    G.cut(rec, G.join_cutters([G.cutter(G.box, 0.016, 0.02, 0.06, 0.0, 0.003, -0.03), G.cutter(G.box, 0.012, 0.02, 0.05, -0.03, 0.066, -0.06)]))
    for sx in (-1, 1):
        G.box(0.002, 0.008, 0.28, sx * 0.0292, 0.024, -0.06, 'steel', bev=0.0005)
        for z in (0.075, 0.03, -0.07, -0.13, -0.19):
            G.screw(sx * 0.0292, 0.07, z, r=0.0022, mat='steel2', depth=0.001)
            G.screw(sx * 0.0302, 0.024, z, r=0.0018, mat='steel2', depth=0.001)
    cov = G.prism([(0.07, 0.085), (-0.105, 0.085), (-0.105, 0.098), (-0.095, 0.111), (0.055, 0.111), (0.07, 0.1)], 0.054, 0, 'steel', bev=0.0014, name='cover')
    G.cut(cov, G.join_cutters([G.cutter(G.box, 0.06, 0.004, 0.006, 0, 0.098, 0.03 - i * 0.022) for i in range(5)]))
    G.cyl(0.006, 0.058, 0, 0.09, 0.066, 'x', 14, 'steel2')
    G.box(0.034, 0.008, 0.016, 0, 0.1, 0.076, 'steel', bev=0.0014)
    G.rail(0, 0.12, 0.05, -0.1, w=0.021)
    G.box(0.016, 0.01, 0.05, -0.035, 0.08, -0.045, 'steel', bev=0.0012)                                        # feed tray lip (left)
    low = [(0.09, 0.005), (-0.205, 0.005), (-0.205, -0.006), (-0.06, -0.006), (0.04, -0.004), (0.09, 0.0)]
    G.prism(low, 0.05, 0, 'poly', bev=0.0016, name='lower')
    trigger_group(G, -0.006, 0.07, 0.0, 0.026, guard_mat='poly', trig_z=0.032)
    pistol_grip(G, 0.088, 0.047, 0.002, length=0.094, tilt=0.3, width=0.033, mat='polygrip')
    G.box(0.012, 0.012, 0.026, 0.034, 0.05, -0.16, 'steel', bev=0.0015)                                        # charging handle (right)
    G.cyl(0.005, 0.016, 0.046, 0.05, -0.16, 'x', 12, 'poly')
    # ribbed lower handguard, heat shield, barrel, gas block, carry handle, bipod
    lh = G.extrude(rrect(0.056, 0.046, 0.012, 3, 0, 0.022), -0.205, -0.37, 'poly', bev=0.0016, name='lhg', scale1=(0.92, 0.92, 0, 0.03))
    # bottom ribs and side ribs cross at the corners: join each set separately, then cut twice
    G.cut(lh, G.join_cutters([G.cutter(G.box, 0.07, 0.004, 0.005, 0, 0.004, -0.22 - i * 0.014) for i in range(10)]),
          G.join_cutters([G.cutter(G.box, 0.004, 0.04, 0.005, sx * 0.028, 0.022, -0.225 - i * 0.014) for i in range(10) for sx in (-1, 1)]))
    to_part(G, G.lathe([(0.0158, -0.2), (0.0158, -0.46), (0.0145, -0.47), (0.0145, -0.745)], 0, 0.05, 24, 'steel', bev=0.0004), 'barrel', (0, 0.05, -0.472))
    hs = G.lathe([(0.0215, -0.205), (0.0235, -0.205), (0.0235, -0.47), (0.0215, -0.47)], 0, 0.05, 24, 'steel', bev=0.0004, closed=True, name='shield')
    hc = [G.cutter(G.box, 0.08, 0.04, 0.3, 0, 0.03, -0.34)]
    for i in range(9):
        for a in (60, 90, 120):
            c = G.cutter(G.cyl, 0.0035, 0.02, 0, 0.0235, 0, 'y', 10)
            _xform_three(c, rot=(0, 0, math.radians(a - 90)), pivot=(0, 0, 0))
            _xform_three(c, loc=(0, 0.05, -0.225 - i * 0.026))
            hc.append(c)
    G.cut(hs, G.join_cutters(hc))
    to_part(G, slots_hider(G, -0.742, 0.0185, 0.054, 0.05, angles=(90, 30, 150, 210, 330)), 'mdev', (0, 0.05, -0.742))
    G.box(0.03, 0.04, 0.034, 0, 0.036, -0.56, 'steel', bev=0.0015, chamfer=0.004)
    G.lathe([(0.0085, -0.37), (0.0085, -0.545)], 0, 0.022, 14, 'steel', bev=0.0003)
    hd = [(-0.33, 0.07), (-0.332, 0.092)] + qb((-0.332, 0.092), (-0.332, 0.106), (-0.32, 0.106), 2)[1:] + [(-0.44, 0.106)] + qb((-0.44, 0.106), (-0.452, 0.106), (-0.452, 0.092), 2)[1:] + [(-0.454, 0.07), (-0.438, 0.07), (-0.438, 0.094), (-0.346, 0.094), (-0.346, 0.07)]
    G.prism(hd, 0.011, -0.03, 'poly', bev=0.0018, name='handle')
    G.box(0.016, 0.016, 0.03, -0.024, 0.066, -0.39, 'steel', bev=0.0012)
    folded_bipod(G, -0.575, 0.018, 0.15, spread=0.014)
    tw = G.prism([(-0.645, 0.06), (-0.67, 0.06), (-0.666, 0.12), (-0.649, 0.12)], 0.016, 0, 'steel', bev=0.001, name='tower')
    G.cut(tw, G.cutter(G.cyl, 0.0148, 0.05, 0, 0.05, -0.657))
    G.lathe([(0.0158, -0.643), (0.0158, -0.672)], 0, 0.05, 20, 'steel', bev=0.0005)
    post_sight(G, -0.657, 0.12, 0.139, part='sight', ears=True, w=0.0035)
    aperture_sight(G, 0.035, 0.138, r=0.0055, y_base=0.111, part='sight')
    # ribbed solid stock
    st = [(0.088, 0.08), (0.335, 0.084), (0.34, 0.074), (0.34, -0.055), (0.32, -0.062)] + qb((0.32, -0.062), (0.2, -0.034), (0.088, 0.004), 5)[1:]
    stock = G.prism(st, 0.048, 0, 'poly', 'stock', bev=0.0028, name='stock')
    G.cut(stock, G.join_cutters([G.cutter(G.box, 0.004, 0.006, 0.2, sx * 0.024, y, 0.22) for sx in (-1, 1) for y in (0.055, 0.035, 0.015)]))
    G.prism([(0.34, 0.086), (0.358, 0.086), (0.36, -0.058), (0.34, -0.064)], 0.051, 0, 'rubber', 'stock', bev=0.003)
    G.cyl(0.005, 0.054, 0, 0.0, 0.31, 'x', 12, 'steel', 'stock')
    # 100-rd soft pouch on its plastic frame + short belt into the tray
    G.box(0.068, 0.1, 0.128, -0.035, -0.073, -0.1, 'fabric', 'mag', bev=0.008, seg=3)
    G.box(0.07, 0.03, 0.13, -0.035, -0.022, -0.1, 'fabric', 'mag', bev=0.006, seg=3)                           # flap
    G.box(0.04, 0.008, 0.11, -0.035, -0.006, -0.1, 'poly', 'mag', bev=0.0015)                                   # frame
    G.box(0.004, 0.018, 0.03, -0.0705, -0.03, -0.1, 'poly', 'mag', bev=0.001)                                    # buckle
    for i in range(5):
        G.lathe([(0.0, 0.0), (0.0048, 0.0), (0.0048, 0.034), (0.003, 0.04), (0.0028, 0.046), (0.0, 0.049)], 0, 0, 12, 'brass', 'mag', bev=0.0)
        rd = G.parts['mag'][-1]
        _xform_three(rd, rot=(0, PI, 0), pivot=(0, 0, 0))
        _xform_three(rd, loc=(-0.03 + i * 0.0075, 0.0 + i * 0.006, -0.058))
        G.box(0.006, 0.004, 0.03, -0.03 + i * 0.0075, 0.0 + i * 0.006 - 0.004, -0.085, 'steel', 'mag', bev=0.0003)   # links
    G.pivot('mag', 0, 0.0, -0.1)
    G.empty('muzzle', 0, 0.05, -0.796)
    G.empty('sight_anchor', 0, 0.138, -0.07)
    G.empty('eject', 0.03, 0.06, -0.05)
    return G


# ------------------------------------------------------------------ Saiga-12 (autoshot)
def autoshot():
    """Saiga-12: AK-pattern stamped receiver with railed dust cover, AK safety lever, rear tangent sight block,
    gas tube + polymer handguards, AK front sight block, large box magazine, AK grip, polymer stock."""
    G = Gun('autoshot')
    rec = G.extrude(chamfer_rect(0.044, 0.05, 0.004, 0, 0.037), 0.075, -0.17, 'steel', bev=0.0012, name='rec')
    G.cut(rec, G.join_cutters([G.cutter(G.box, 0.012, 0.016, 0.07, 0.022, 0.054, -0.08), G.cutter(G.box, 0.03, 0.04, 0.074, 0, 0.0, -0.13)]))
    for sx in (-1, 1):
        G.box(0.002, 0.014, 0.05, sx * 0.0222, 0.037, -0.13, 'steel', bev=0.0005)                              # mag-well dimple plates
        for z in (0.06, 0.035, -0.155):
            G.screw(sx * 0.0222, 0.028, z, r=0.002, mat='steel2', depth=0.001)
    # railed dust cover (ribbed rounded top) + rear trunnion bump
    dc = [(-0.022, 0.061), (0.022, 0.061)] + [(0.022 * math.cos(math.radians(a)), 0.07 + 0.011 * math.sin(math.radians(a))) for a in range(0, 181, 20)]
    G.extrude(dc, 0.072, -0.135, 'steel', bev=0.0008, name='cover')
    G.rail(0, 0.09, 0.06, -0.125, w=0.02)
    # rear sight block + tangent leaf (sight part)
    G.prism([(-0.135, 0.062), (-0.175, 0.062), (-0.175, 0.076), (-0.16, 0.084), (-0.135, 0.084)], 0.03, 0, 'steel', bev=0.0012, name='rsb')
    leaf = G.prism([(-0.13, 0.084), (-0.176, 0.084), (-0.176, 0.101), (-0.172, 0.104), (-0.134, 0.088)], 0.018, 0, 'steel', 'sight', bev=0.0006, name='leaf')
    G.cut(leaf, G.cutter(G.box, 0.0032, 0.006, 0.01, 0, 0.104, -0.174))
    G.box(0.024, 0.006, 0.01, 0, 0.087, -0.15, 'steel2', 'sight', bev=0.0008)
    # AK safety lever (right) + charging handle
    G.prism([(0.072, 0.052), (-0.08, 0.06), (-0.085, 0.054), (-0.06, 0.044), (0.07, 0.046)], 0.002, 0.0235, 'steel', bev=0.0004, seg=1, name='safety')
    G.box(0.004, 0.01, 0.014, 0.025, 0.042, 0.064, 'steel', bev=0.0006)
    G.lathe([(0.0035, -0.06), (0.0035, -0.15)], 0.024, 0.058, 10, 'steel', bev=0.0003)
    G.box(0.016, 0.008, 0.01, 0.031, 0.058, -0.15, 'steel', bev=0.0012)
    # AK guard / trigger / mag release paddle / grip
    trigger_group(G, -0.075, -0.0, 0.013, 0.022, guard_mat='steel', trig_z=-0.032)
    G.box(0.016, 0.006, 0.02, 0, 0.004, -0.088, 'steel', bev=0.0008, rot=(0.3, 0, 0))
    pistol_grip(G, 0.058, 0.026, 0.014, length=0.094, tilt=0.36, width=0.028, mat='polygrip', thumb=False)
    # front trunnion, barrel, gas block w/ tube, handguards, front sight block
    G.lathe([(0.0158, -0.17), (0.0158, -0.47), (0.015, -0.48), (0.015, -0.578), (0.0165, -0.58), (0.0165, -0.586), (0.012, -0.588), (0.0, -0.588)], 0, 0.06, 24, 'steel', bev=0.0004)
    G.cut(G.parts['body'][-1], G.cutter(G.cyl, 0.0105, 0.03, 0, 0.06, -0.59))
    to_part(G, last(G), 'barrel', (0, 0.06, -0.372))
    G.lathe([(0.0095, -0.18), (0.0095, -0.45)], 0, 0.087, 18, 'steel', bev=0.0004)
    G.extrude(rrect(0.044, 0.026, 0.011, 3, 0, 0.088), -0.2, -0.36, 'poly', bev=0.002, name='uhg')
    lhg = G.extrude(rrect(0.05, 0.05, 0.016, 3, 0, 0.052), -0.19, -0.37, 'poly', bev=0.002, name='lhg', scale1=(0.94, 0.96, 0, 0.06))
    G.cut(lhg, G.join_cutters([G.cutter(G.cyl, 0.0175, 0.24, 0, 0.06, -0.28)] + [G.cutter(G.box, 0.06, 0.003, 0.012, 0, 0.032, -0.215 - i * 0.022) for i in range(7)]))
    G.prism([(-0.445, 0.04), (-0.48, 0.04), (-0.48, 0.096), (-0.47, 0.1), (-0.445, 0.096)], 0.026, 0, 'steel', bev=0.0012, name='gasblock')
    G.box(0.016, 0.01, 0.02, 0, 0.034, -0.462, 'steel', bev=0.0008)
    fsb = G.prism([(-0.535, 0.044), (-0.56, 0.044), (-0.556, 0.082), (-0.54, 0.082)], 0.022, 0, 'steel', bev=0.001, name='fsb')
    G.cut(fsb, G.cutter(G.cyl, 0.0152, 0.05, 0, 0.06, -0.548))
    post_sight(G, -0.548, 0.08, 0.104, part='sight', ears=True, w=0.0035)
    # polymer fixed stock
    G.box(0.04, 0.03, 0.02, 0, 0.05, 0.085, 'steel', 'stock', bev=0.0015)
    buttstock(G, 0.09, 0.32, 0.072, 0.062, 0.03, -0.055, 0.04, 'poly', hole=False, toe=0.008)
    G.cyl(0.0035, 0.044, 0, -0.035, 0.29, 'x', 10, 'steel', 'stock')
    # big 8-rd box magazine with front lug
    mag_curved(G, -0.165, -0.096, 0.012, 0.13, 0.016, 0.036, 'poly', ribs=True)
    G.box(0.014, 0.008, 0.008, 0, 0.012, -0.168, 'steel', 'mag', bev=0.0008)
    G.pivot('mag', 0, 0.0, -0.13)
    G.empty('muzzle', 0, 0.06, -0.59)
    G.empty('sight_anchor', 0, 0.104, -0.07)
    G.empty('eject', 0.03, 0.06, -0.06)
    return G


# ------------------------------------------------------------------ AA-12 (autoshot variant, 金剛)
def autoshot_aa12():
    """AA-12: boxy full-auto 12 ga, in-line fixed stock, long top rail with sight towers, barrel shroud,
    20-rd drum magazine."""
    G = Gun('autoshot_aa12')
    O = 'olive'
    rec = G.extrude(chamfer_rect(0.05, 0.082, 0.008, 0, 0.041), 0.075, -0.26, O, bev=0.0016, name='rec')
    cuts = [G.cutter(G.box, 0.012, 0.02, 0.06, 0.025, 0.058, -0.06), G.cutter(G.box, 0.036, 0.04, 0.06, 0, -0.005, -0.13)]
    for sx in (-1, 1):
        for i in range(5):
            cuts.append(G.cutter(G.box, 0.003, 0.05, 0.005, sx * 0.025, 0.045, 0.06 - i * 0.012))
    G.cut(rec, G.join_cutters(cuts))
    G.box(0.004, 0.016, 0.055, 0.021, 0.058, -0.06, 'steel', bev=0.0004)
    for sx in (-1, 1):
        for z in (-0.02, -0.18, -0.24):
            G.screw(sx * 0.0252, 0.012, z, r=0.0026)
    G.rail(0, 0.091, 0.07, -0.32)
    G.box(0.014, 0.01, 0.06, 0, 0.081, -0.29, O, bev=0.0012)
    G.box(0.01, 0.012, 0.03, -0.03, 0.065, -0.16, 'steel', bev=0.0014)                                          # charging handle (left)
    # barrel in a vented shroud + front sight tower, ghost ring rear (sight part)
    G.lathe([(0.016, -0.26), (0.016, -0.578), (0.0175, -0.58), (0.0175, -0.586), (0.012, -0.588), (0.0, -0.588)], 0, 0.06, 24, 'steel', bev=0.0004)
    G.cut(G.parts['body'][-1], G.cutter(G.cyl, 0.0105, 0.03, 0, 0.06, -0.59))
    to_part(G, last(G), 'barrel', (0, 0.06, -0.442))
    sh = G.extrude(chamfer_rect(0.046, 0.05, 0.01, 0, 0.055), -0.26, -0.44, O, bev=0.0014, name='shroud')
    G.cut(sh, G.join_cutters([G.cutter(G.prism, [(-0.29 - i * 0.03 + u, 0.055 + v) for u, v in rrect(0.02, 0.01, 0.0049, 3)], 0.06, 0, 'poly') for i in range(5)]))
    G.extrude(chamfer_rect(0.05, 0.03, 0.008, 0, 0.018), -0.26, -0.43, 'poly', bev=0.0016, name='fgrip')
    G.rail(-0.025, 0.03, -0.29, -0.35, side='L', mat=O)
    G.prism([(-0.31, 0.091), (-0.33, 0.091), (-0.33, 0.096), (-0.31, 0.096)], 0.02, 0, 'steel', 'sight', bev=0.001, name='fbase')
    post_sight(G, -0.32, 0.095, 0.104, part='sight', ears=True, w=0.0035)
    aperture_sight(G, 0.03, 0.104, r=0.006, y_base=0.091, part='sight')
    trigger_group(G, -0.075, -0.006, 0.0, 0.026, guard_mat='poly')
    pistol_grip(G, 0.058, 0.018, 0.002, length=0.092, tilt=0.28, width=0.032, mat='polygrip')
    # in-line fixed stock
    st = [(0.075, 0.082), (0.31, 0.08), (0.316, 0.072), (0.316, -0.05), (0.3, -0.056), (0.15, -0.02), (0.075, 0.0)]
    stock = G.prism(st, 0.046, 0, O, 'stock', bev=0.003, name='stock')
    G.cut(stock, G.cutter(G.prism, [(0.12, 0.06), (0.28, 0.058), (0.28, -0.03), (0.16, 0.0)], 0.06, 0, 'poly'))
    G.prism([(0.315, 0.084), (0.332, 0.084), (0.334, -0.054), (0.315, -0.058)], 0.049, 0, 'rubber', 'stock', bev=0.003)
    # 20-rd drum
    G.box(0.032, 0.03, 0.05, 0, -0.008, -0.13, 'poly', 'mag', bev=0.002)
    dr = G.lathe([(0.0, -0.028), (0.07, -0.028), (0.075, -0.022), (0.075, 0.022), (0.07, 0.028), (0.0, 0.028)], 0, 0, 40, 'poly', 'mag', bev=0.0015)
    _xform_three(dr, rot=(0, PI / 2, 0), pivot=(0, 0, 0))
    _xform_three(dr, loc=(0, -0.095, -0.135))
    for sx in (-1, 1):
        G.cyl(0.03, 0.006, sx * 0.03, -0.095, -0.135, 'x', 28, 'poly', 'mag', bev=0.0012)
        G.cyl(0.012, 0.008, sx * 0.032, -0.095, -0.135, 'x', 18, 'steel2', 'mag', bev=0.001)
        for i in range(8):
            rb = G.box(0.004, 0.004, 0.034, sx * 0.0295, -0.095, -0.135 - 0.05, 'poly', 'mag', bev=0.0008)
            _xform_three(rb, rot=(i * PI / 4, 0, 0), pivot=(sx * 0.0295, -0.095, -0.135))
    G.pivot('mag', 0, 0.0, -0.13)
    G.empty('muzzle', 0, 0.06, -0.59)
    G.empty('sight_anchor', 0, 0.104, -0.07)
    G.empty('eject', 0.03, 0.06, -0.06)
    return G


BUILD = {
    'pistol': pistol, 'smg': smg, 'rifle': rifle, 'shotgun': shotgun, 'dmr': dmr, 'revolver': revolver,
    'pdw': pdw, 'battle_mk17': battle_mk17, 'battle_m7': battle_m7, 'sniper': sniper, 'lmg': lmg, 'autoshot': autoshot,
    'sniper_mk22': sniper_mk22, 'autoshot_aa12': autoshot_aa12,
}
JPEG_Q = {'dmr': 70, 'lmg': 70, 'battle_m7': 75}   # keep every GLB under ~1.5 MB

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    kinds = argv or list(BUILD)
    os.makedirs(OUT, exist_ok=True)
    for k in kinds:
        G = BUILD[k]()
        G.build(OUT, quality=JPEG_Q.get(k, 80))
