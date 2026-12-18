# GREYZONE weapon models — HD remakes, group "c": bolt-action / chassis snipers and shotguns.
#   sniper_mk22, sniper_mrad, sniper_r700, sniper_sav110, sniper_t5000, sniper_trg42,
#   shotgun (M870), shotgun_db, shotgun_m1014, autoshot (Saiga-12), autoshot_aa12, autoshot_usas
#
# Same pipeline / space / part contract as guns.py + guns_hd.py (THREE.js gun space: x right, y up, barrel toward -z,
# origin at the grip). guns.py imports every guns_hd_*.py and overrides BUILD for the kinds in BUILD_HD:
#   Blender -b --factory-startup --python tools/blender/guns.py -- sniper_trg42 shotgun ...
#
# Contract kept from the previous GLB of each kind (checked numerically against it): part nodes + pivots (body, pgrip,
# barrel, mdev, stock, mag, sight, bolt, pump), empties (muzzle, sight_anchor, eject), rail tops (sniper 0.075,
# shotgun 0.078, autoshot 0.09), stock joint (min z of the stock part), grip tops, magazine wells, side-rail x,
# overall length and material names (gun + lens).
#
# What is new versus the old builders: real cross-sections (lofted stocks, forends, grips), bevels on every hard edge,
# a much richer finish split (nitride / blued / parkerised steel, bright machined bolts, anodised aluminium, cerakote,
# textured polymer, rubber, walnut with checkering, case-coloured steel) and the small parts that read from the
# first-person camera: scope turrets with serrated caps and index marks, rings with cap screws and cross-bolt nuts,
# bolt shrouds with cocking indicators, fluted bolts, cheek risers, bipods, loading gates, shell lifters and carriers,
# sling swivels, pins and screws.
# NO manufacturer logos, trademarks, roll-marks or brand text anywhere on the models.
import sys, os, math
import bmesh
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gunlib
from parts import *          # noqa: F401,F403
from gunlib import Gun, arc, qb, rrect, chamfer_rect, _xform_three, get_mat, PAL, WOOD, MATS
from guns_hd import sring, to_part, grip_loft, grip_rot, grip_panels, lbox, hcut, cutall, pin, xcyl, cartridge

PI = math.pi

# ------------------------------------------------------------------ finishes (new PAL / WOOD entries, prefix c_)
# name: base (linear rgb), rough, metal, wear colour, wear rough, wear metal, wear amount, colour noise, bump
PAL.update({
    'c_nitride': ((0.040, 0.041, 0.045), 0.34, 0.85, (0.56, 0.56, 0.58), 0.24, 1.0, 0.80, 0.10, 'fine'),    # black nitride steel
    'c_blued':   ((0.026, 0.032, 0.050), 0.20, 0.95, (0.62, 0.62, 0.64), 0.18, 1.0, 1.00, 0.10, None),      # polished blued steel
    'c_park':    ((0.072, 0.074, 0.072), 0.52, 0.60, (0.44, 0.44, 0.45), 0.32, 1.0, 0.85, 0.09, 'cast'),    # parkerised steel
    'c_bright':  ((0.46, 0.46, 0.47), 0.24, 1.00, (0.66, 0.66, 0.67), 0.18, 1.0, 0.30, 0.08, 'fine'),       # machined bolt body
    'c_steel':   ((0.10, 0.10, 0.105), 0.36, 0.90, (0.50, 0.50, 0.52), 0.26, 1.0, 0.60, 0.10, 'fine'),     # screws / pins
    'c_anod':    ((0.034, 0.035, 0.038), 0.40, 0.62, (0.52, 0.52, 0.54), 0.30, 1.0, 0.85, 0.10, 'fine'),   # black hard-anodised
    'c_alugrey': ((0.115, 0.118, 0.124), 0.40, 0.72, (0.52, 0.52, 0.54), 0.28, 1.0, 0.70, 0.10, 'fine'),   # grey anodised
    'c_alubare': ((0.36, 0.36, 0.37), 0.34, 0.95, (0.60, 0.60, 0.61), 0.25, 1.0, 0.30, 0.08, 'fine'),      # bare aluminium bedding
    'c_tung':    ((0.092, 0.094, 0.098), 0.50, 0.30, (0.46, 0.46, 0.48), 0.32, 1.0, 0.90, 0.09, 'cast'),   # tungsten cerakote
    'c_fde':     ((0.235, 0.175, 0.112), 0.58, 0.05, (0.46, 0.44, 0.41), 0.34, 1.0, 0.85, 0.09, 'cast'),   # FDE cerakote
    'c_fdep':    ((0.215, 0.160, 0.102), 0.68, 0.00, (0.36, 0.31, 0.23), 0.55, 0.0, 0.50, 0.10, 'cast'),   # FDE polymer
    'c_white':   ((0.60, 0.61, 0.60), 0.52, 0.02, (0.26, 0.26, 0.27), 0.30, 1.0, 0.95, 0.10, 'cast'),     # white cerakote
    'c_green':   ((0.062, 0.108, 0.046), 0.60, 0.00, (0.17, 0.21, 0.13), 0.50, 0.0, 0.70, 0.07, 'cast'),   # TRG green polymer
    'c_greentex': ((0.058, 0.102, 0.043), 0.78, 0.00, (0.14, 0.18, 0.10), 0.60, 0.0, 0.40, 0.07, 'pyramid'),
    'c_olive':   ((0.072, 0.080, 0.048), 0.58, 0.10, (0.36, 0.36, 0.33), 0.36, 1.0, 0.85, 0.10, 'cast'),   # OD green coated alloy
    'c_olivep':  ((0.066, 0.074, 0.044), 0.68, 0.00, (0.17, 0.18, 0.13), 0.55, 0.0, 0.55, 0.10, 'cast'),
    'c_poly':    ((0.030, 0.030, 0.032), 0.64, 0.00, (0.11, 0.11, 0.115), 0.45, 0.0, 0.60, 0.09, 'cast'),
    'c_polytex': ((0.027, 0.027, 0.029), 0.78, 0.00, (0.09, 0.09, 0.09), 0.55, 0.0, 0.40, 0.08, 'pyramid'),
    'c_polygrey': ((0.098, 0.100, 0.104), 0.64, 0.00, (0.21, 0.21, 0.21), 0.50, 0.0, 0.60, 0.09, 'cast'),
    'c_polyglo': ((0.020, 0.020, 0.021), 0.22, 0.00, (0.10, 0.10, 0.10), 0.3, 0.0, 0.30, 0.10, None),       # glossy forend tip / grip cap
    'c_rubber':  ((0.022, 0.022, 0.022), 0.90, 0.00, (0.05, 0.05, 0.05), 0.80, 0.0, 0.20, 0.08, 'stipple'),
    'c_check':   ((0.075, 0.032, 0.012), 0.72, 0.00, (0.16, 0.08, 0.035), 0.60, 0.0, 0.30, 0.12, 'pyramid'),  # checkered walnut
    'c_white2':  ((0.70, 0.70, 0.68), 0.40, 0.00, (0.5, 0.5, 0.5), 0.4, 0.0, 0.2, 0.05, None),             # index marks / spacer line
    'c_red':     ((0.40, 0.030, 0.020), 0.42, 0.00, (0.55, 0.12, 0.08), 0.40, 0.0, 0.30, 0.10, None),     # cocking indicator / shell hull
    'c_hullg':   ((0.040, 0.120, 0.050), 0.45, 0.00, (0.10, 0.25, 0.12), 0.40, 0.0, 0.30, 0.10, None),
    'c_brass':   ((0.56, 0.38, 0.14), 0.28, 1.00, (0.80, 0.64, 0.38), 0.18, 1.0, 0.30, 0.12, None),
    'c_silver':  ((0.42, 0.42, 0.42), 0.28, 1.00, (0.70, 0.70, 0.71), 0.2, 1.0, 0.30, 0.06, 'fine'),      # case-coloured action (base)
})
WOOD.update({'c_walnut': ((0.098, 0.046, 0.019), (0.140, 0.068, 0.028), (0.19, 0.10, 0.045), (0.30, 0.17, 0.085), 'Z', 46, 9),
             'c_walnutd': ((0.068, 0.033, 0.015), (0.100, 0.049, 0.021), (0.15, 0.075, 0.034), (0.26, 0.14, 0.065), 'Z', 48, 9)})

# per-kind bake size / JPEG quality (keep every GLB <= 2.2 MB)
HD_TEX = {}
HD_JPEG = {}


# ------------------------------------------------------------------ material post-processing
def case_colour(name='c_silver'):
    """Case-hardened colours: mottled blue / straw / purple patches over the bright steel (in the baked albedo)."""
    get_mat(name)
    info = MATS[name]
    nt = info['mat'].node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 24; nz.inputs['Detail'].default_value = 4
    nz.inputs['Distortion'].default_value = 1.2
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.elements[0].position = 0.32; cr.elements[0].color = (0.30, 0.34, 0.46, 1)
    cr.elements[1].position = 0.68; cr.elements[1].color = (0.70, 0.58, 0.40, 1)
    e = cr.elements.new(0.45); e.color = (0.44, 0.38, 0.48, 1)
    e = cr.elements.new(0.56); e.color = (0.66, 0.66, 0.68, 1)
    nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac'])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 0.75
    nt.links.new(info['col'], mix.inputs[6]); nt.links.new(ramp.outputs['Color'], mix.inputs[7])
    out = mix.outputs[2]
    nt.links.new(out, info['bsdf'].inputs['Base Color'])
    info['col'] = out
    return info['mat']


# ------------------------------------------------------------------ small geometry helpers
def orient(ob, axis, sgn=1):
    """Rotate an object built along +z (from the origin) so that +z points along +/-axis."""
    if axis == 'x':
        _xform_three(ob, rot=(0, sgn * PI / 2, 0), pivot=(0, 0, 0))
    elif axis == 'y':
        _xform_three(ob, rot=(-sgn * PI / 2, 0, 0), pivot=(0, 0, 0))
    elif sgn < 0:
        _xform_three(ob, rot=(0, PI, 0), pivot=(0, 0, 0))
    return ob


def place(ob, x, y, z):
    _xform_three(ob, loc=(x, y, z))
    return ob


def rod(G, p0, p1, r0, r1=None, seg=12, mat='c_steel', part='body', bev=0.0, caps=True, name='rod'):
    """Tapered round rod between two three-space points."""
    r1 = r0 if r1 is None else r1
    d = Vector(p1) - Vector(p0)
    L = d.length
    prof = ([(0.0, 0.0)] if caps else []) + [(r0, 0.0), (r1, L)] + ([(0.0, L)] if caps else [])
    ob = G.lathe(prof, 0, 0, seg, mat, part, bev, name=name, sharp=40)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    _xform_three(ob, rot=tuple(q.to_euler('XYZ')), pivot=(0, 0, 0))
    _xform_three(ob, loc=tuple(p0))
    return ob


def lathe_at(G, prof, axis, sgn, x, y, z, seg=16, mat='c_steel', part='body', bev=0.0, name='la', phase=0.0, sharp=40, closed=False):
    """Lathe built along +z from the origin, turned to `axis` and moved to (x, y, z)."""
    ob = G.lathe(prof, 0, 0, seg, mat, part, bev, name=name, phase=phase, sharp=sharp, closed=closed)
    orient(ob, axis, sgn)
    return place(ob, x, y, z)


def knurl(G, r, h, axis, sgn, x, y, z, n=24, depth=0.0007, mat='c_anod', part='sight', cap=0.0008, name='knurl'):
    """Serrated knob / turret cap: star cross-section extruded along the axis (base at (x, y, z)), chamfered top disc."""
    pts = [((r if i % 2 == 0 else r - depth) * math.cos(PI * i / n), (r if i % 2 == 0 else r - depth) * math.sin(PI * i / n)) for i in range(2 * n)]
    ob = G.extrude(pts, 0.0, h - cap, mat, part, bev=0.0, name=name, sharp=20)
    orient(ob, axis, sgn); place(ob, x, y, z)
    if cap > 0:
        lathe_at(G, [(0.0, h - cap - 0.0002), (r - depth, h - cap - 0.0002), (r - depth, h - cap * 0.4), (r - depth - cap * 0.8, h), (0.0, h)], axis, sgn, x, y, z,
                 seg=max(12, n // 2), mat=mat, part=part, name='kcap', sharp=50)
    return ob


def hexnut(G, r, h, axis, sgn, x, y, z, mat='c_steel', part='body'):
    return lathe_at(G, [(0.0, 0.0), (r, 0.0), (r, h * 0.8), (r * 0.82, h), (0.0, h)], axis, sgn, x, y, z, seg=6, mat=mat, part=part, phase=PI / 6, sharp=35, name='nut')


def capscrew(G, r, axis, sgn, x, y, z, mat='c_steel', part='body', h=None):
    """Socket-head cap screw (hex socket as a darker inset disc) on a surface facing +/-axis."""
    h = h or r * 0.9
    ob = lathe_at(G, [(0.0, -0.0004), (r, -0.0004), (r, h * 0.75), (r * 0.86, h), (r * 0.5, h), (r * 0.5, h - r * 0.4), (0.0, h - r * 0.4)], axis, sgn, x, y, z,
                  seg=6, mat=mat, part=part, sharp=40, name='cap', phase=PI / 6)
    return ob


def swivel(G, x, y, z, part='body', mat='c_steel', down=True, r=0.0065):
    """Sling swivel: stud + loop hanging below (or a QD cup when down=False)."""
    G.cyl(0.0032, 0.007, x, y - 0.0025, z, 'y', 10, mat, part, bev=0.0)
    G.box(0.005, 0.006, 0.0075, x, y - 0.007, z, mat, part, bev=0.0006)
    G.torus(r, 0.0012, x, y - 0.0095 - r, z, axis='x', seg=16, seg2=6, mat=mat, part=part)


def shell(G, x, y, z, axis='z', sgn=-1, hull='c_red', part='body', r=0.0096, L=0.066, seg=14):
    """12-gauge shell, head at (x, y, z), nose toward sgn*axis."""
    lathe_at(G, [(0.0, 0.0), (r + 0.0007, 0.0), (r + 0.0007, 0.0012), (r, 0.0016), (r, 0.0105), (0.0, 0.0105)], axis, sgn, x, y, z, seg=seg, mat='c_brass', part=part, name='head')
    lathe_at(G, [(0.0, 0.010), (r - 0.0002, 0.010), (r - 0.0002, L - 0.004), (r * 0.72, L), (0.0, L)], axis, sgn, x, y, z, seg=seg, mat=hull, part=part, name='hull')


def proud(G, pts_zy, x, t=0.0009, mat='c_polytex', part='body', bev=0.0003):
    """Thin raised panel (texture / checkering) on a flat side face at x (sign = side)."""
    s = 1 if x >= 0 else -1
    return G.prism(pts_zy, t, x + s * t / 2 - s * 0.0002, mat, part, bev=bev, seg=1, name='panel')


def ssec(w, ytop, ybot, n=20, p=2.6, x=0.0, ptop=None):
    """Superellipse cross-section (x, y) of width w between ybot and ytop."""
    yc = (ytop + ybot) / 2
    h = (ytop - ybot) / 2
    out = []
    for i in range(n):
        a = 2 * PI * (i + 0.5) / n
        c, s = math.cos(a), math.sin(a)
        pp = ptop if (ptop and s > 0) else p
        out.append((x + w / 2 * (1 if c >= 0 else -1) * abs(c) ** (2 / pp), yc + h * (1 if s >= 0 else -1) * abs(s) ** (2 / pp)))
    return out


def loft_secs(G, secs, mat, part, name='loft', bev=0.0, sharp=45, n=20, p=2.6, ptop=None, off=0.0):
    """secs = [(z, w, ytop, ybot[, p])] -> lofted solid along z (off grows / shrinks every section)."""
    rings = []
    for s in secs:
        z, w, yt, yb = s[:4]
        pp = s[4] if len(s) > 4 else p
        rings.append((z, ssec(w + 2 * off, yt + off, yb - off, n, pp, ptop=ptop)))
    ob = G.loftz(rings, mat, part, name=name, sharp=sharp)
    ob['bev'] = bev
    return ob


def open_end(ob, z, plug=0.0):
    """Delete the flat cap faces lying in the plane THREE z = `z` (where a stock loft butts against its other half), so
    the baked edge-wear does not draw a bright ring at the stock-part split. plug > 0: close the opening again with a
    slightly smaller disc set `plug` metres inside (towards the muzzle), so the body looks finished when a stock mod
    hides the stock part."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    mw = ob.matrix_world
    yb = -z                                               # Blender y of the plane
    caps = [f for f in bm.faces if all(abs((mw @ v.co).y - yb) < 2e-5 for v in f.verts)]
    ring = []
    if plug and caps:
        cs = set(caps)
        bnd = {e for f in caps for e in f.edges if any(f2 not in cs for f2 in e.link_faces)}
        vs = {v for e in bnd for v in e.verts}
        # walk the boundary loop
        start = next(iter(vs)); loop = [start]; prev = None; cur = start
        while True:
            nxt = [w for e in cur.link_edges if e in bnd for w in e.verts if w is not cur and w is not prev]
            if not nxt or nxt[0] is start:
                break
            prev, cur = cur, nxt[0]; loop.append(cur)
        ring = [v.co.copy() for v in loop]
    bmesh.ops.delete(bm, geom=caps, context='FACES')
    if ring:
        c = sum(ring, Vector()) / len(ring)
        inv = mw.inverted()
        dy = (inv.to_3x3() @ Vector((0, plug, 0)))        # towards the muzzle = Blender +y
        nv = [bm.verts.new(c + (v - c) * 0.94 + dy) for v in ring]
        f = bm.faces.new(nv)
        f.normal_update()
        if (mw.to_3x3() @ f.normal).y > 0:                 # the plug faces the stock (Blender -y)
            f.normal_flip()
    bm.to_mesh(ob.data); bm.free()
    return ob


# ------------------------------------------------------------------ sniper sub-assemblies

def rail_c(G, x, ytop, z0, z1, w=0.0212, part='body', mat='alu', pitch=0.01, side=None):
    """gunlib rail copy (same section / heights) with the teeth as a separate unbevelled object: the teeth's chamfered
    profile already catches the light, and the per-tooth bevels were ~3-4k triangles on a full-length rail."""
    h_base, h_tooth = 0.0055, 0.0035
    hw = w / 2
    base = [(-hw * 0.72, 0), (hw * 0.72, 0), (hw * 0.72, 0.0012), (hw, 0.0032), (hw, h_base - 0.0008), (hw - 0.0012, h_base),
            (-hw + 0.0012, h_base), (-hw, h_base - 0.0008), (-hw, 0.0032), (-hw * 0.72, 0.0012)]
    tooth = [(-hw + 0.0008, 0), (hw - 0.0008, 0), (hw - 0.0008, h_tooth - 0.0008), (hw - 0.0016, h_tooth),
             (-hw + 0.0016, h_tooth), (-hw + 0.0008, h_tooth - 0.0008)]
    zs, ze = max(z0, z1), min(z0, z1)
    rb = G.extrude(base, zs, ze, mat, None, 0.0, 1, name='railbase')
    n = int((zs - ze) / pitch)
    off = ((zs - ze) - n * pitch) / 2
    teeth = []
    for i in range(n):
        za = zs - off - i * pitch - 0.0022
        teeth.append(G.extrude([(px, py + h_base) for px, py in tooth], za, za - 0.0056, mat, None, 0.0, 1, name='tooth'))
    gunlib._join(teeth)
    out = []
    for ob, bev in ((rb, 0.0003), (teeth[0], 0.0)):
        if side:
            ang = {'L': PI / 2, 'R': -PI / 2, 'B': PI}[side]
            _xform_three(ob, rot=(0, 0, ang), pivot=(0, 0, 0))
        _xform_three(ob, loc=(x, ytop - (0 if side else (h_base + h_tooth)), 0))
        ob['bev'] = bev; ob['seg'] = 1; ob['sharp'] = 30
        if part:
            G.parts.setdefault(part, []).append(ob)
        out.append(ob)
    return out[0]


def mlok_c(G, z0, z1, by, hw, top, bot, mat, slot_len=0.032, pitch=0.05, first=None, wall=0.004):
    """guns_hd.mlok_guard copy, lighter: M-LOK slots at 3 / 6 / 9 o'clock and lightening holes on the upper diagonals
    (the lower-diagonal slots, never seen from the shooter's eye, are dropped)."""
    ch = hw * 0.52
    sec = [(-hw + ch, bot), (hw - ch, bot), (hw, bot + ch), (hw, top - ch * 0.9), (hw - ch * 0.62, top), (-hw + ch * 0.62, top), (-hw, top - ch * 0.9), (-hw, bot + ch)]
    hg = G.extrude(sec, z0, z1, mat, bev=0.0008, name='hg')
    yc = (top + bot) / 2
    inner = [(x * (1 - wall / hw), yc + (y - yc) * (1 - 2 * wall / (top - bot))) for x, y in sec]
    cuts = [G.cutter(G.extrude, inner, z0 + 0.012, z1 - 0.012, mat)]
    n = int((abs(z1 - z0) - 0.03) / pitch)
    zs = first if first is not None else z0 - 0.022 - slot_len / 2
    side, up = [], []
    for i in range(n + 1):
        z = zs - i * pitch
        if z - slot_len / 2 < z1 + 0.012:
            break
        for sx in (-1, 1):
            side.append(G.cutter(G.prism, [(z + u, yc + 0.001 + v) for u, v in rrect(slot_len, 0.0072, 0.0035, 2)], 0.012, sx * hw, mat))
            c = G.cutter(G.cyl, 0.0034, 0.016, 0, 0, z - pitch / 2, 'y', 8)
            _xform_three(c, rot=(0, 0, -sx * 0.62), pivot=(0, 0, z - pitch / 2)); _xform_three(c, loc=(sx * (hw - ch * 0.4), top - ch * 0.42, 0))
            up.append(c)
        side.append(G.cutter(G.extrude, rrect(0.0072, 0.016, 0.0035, 2, 0, bot), z + slot_len / 2, z - slot_len / 2, mat))
    cutall(G, hg, cuts + [G.join_cutters(side), G.join_cutters(up)])
    hg['seg'] = 1; hg['bev'] = 0.0006
    return hg


def scope_hd(G, y, zf, zb, rings, rail_top, rt=0.0205, ro=0.031, re=0.027, mat='c_anod', part='sight', shade=0.0, zt=None,
             ring_mat='c_nitride', big=True):
    """Tactical riflescope: objective bell with retaining ring, main tube, boxy turret saddle with serrated elevation /
    windage caps (index lines, zero stop ring), side-focus wheel with illumination knob, power ring with throw lever,
    ridged diopter ring, rubber eyecup, coated lenses; two-piece rings with cap screws on clamp bases with cross-bolt nuts."""
    zt = (zf + zb) / 2 + 0.012 if zt is None else zt
    S = 28
    # --- main body (one closed lathe: outer front->rear, inner rear->front)
    outer = [(ro - 0.0022, zf), (ro, zf + 0.0022), (ro, zf + 0.009), (ro - 0.0009, zf + 0.0102), (ro - 0.0009, zf + 0.0128), (ro, zf + 0.014),
             (ro, zf + 0.046), (ro - 0.0018, zf + 0.0505)] + \
            [(rt + (ro - 0.0018 - rt) * (1 - t) ** 1.6, zf + 0.0505 + 0.036 * t) for t in (0.25, 0.5, 0.75, 1.0)] + \
            [(rt, zb - 0.118), (rt + 0.0006, zb - 0.116)] + \
            [(rt + 0.0006 + (re - rt - 0.0006) * t ** 1.4, zb - 0.084 + 0.026 * t) for t in (0.0, 0.33, 0.66, 1.0)] + \
            [(re, zb - 0.004), (re - 0.0018, zb)]
    inner = [(re - 0.0048, zb), (re - 0.0048, zb - 0.010), (rt - 0.004, zb - 0.03), (rt - 0.004, zf + 0.06), (ro - 0.0048, zf + 0.012), (ro - 0.0048, zf)]
    G.lathe(outer + inner, 0, y, S, mat, part, bev=0.0004, closed=True, name='scope', sharp=30)
    G.cyl(ro - 0.0046, 0.001, 0, y, zf + 0.0115, 'z', S, mat='lens', part=part, bev=0)
    G.cyl(re - 0.0046, 0.001, 0, y, zb - 0.0105, 'z', S, mat='lens', part=part, bev=0)
    if shade:
        G.lathe([(ro - 0.0028, zf + 0.001), (ro - 0.0002, zf + 0.001), (ro - 0.0002, zf - shade + 0.002), (ro - 0.0012, zf - shade), (ro - 0.0028, zf - shade)],
                0, y, S, mat, part, bev=0.0, closed=True, name='shade', sharp=40)
    # --- power ring (ridged) + throw lever, diopter ring, eyecup
    pr = [(rt + 0.0010, zb - 0.112)]
    for i in range(9):
        z = zb - 0.110 + i * 0.0028
        pr.append((rt + (0.0036 if i % 2 else 0.0028), z))
    pr += [(rt + 0.0010, zb - 0.086)]
    G.lathe([(rt - 0.0005, zb - 0.112)] + pr + [(rt - 0.0005, zb - 0.086)], 0, y, S, 'c_poly', part, bev=0.0, closed=True, name='powring', sharp=50)
    lv = G.box(0.0045, 0.012, 0.007, 0, y + rt + 0.0085, zb - 0.099, mat, part, bev=0.0008, chamfer=0.0012)
    _xform_three(lv, rot=(0, 0, -0.55), pivot=(0, y, zb - 0.099))
    dr = [(re - 0.0006, zb - 0.034)]
    for i in range(7):
        dr.append((re + (0.0011 if i % 2 else 0.0004), zb - 0.032 + i * 0.0032))
    dr += [(re - 0.0006, zb - 0.012)]
    G.lathe(dr, 0, y, S, mat, part, bev=0.0, closed=True, name='diopter', sharp=50)
    G.lathe([(re - 0.0036, zb - 0.003), (re + 0.0007, zb - 0.003), (re + 0.0012, zb + 0.004), (re + 0.0004, zb + 0.0105), (re - 0.0012, zb + 0.011), (re - 0.0028, zb + 0.004)],
            0, y, S, 'c_rubber', part, bev=0.0, closed=True, name='eyecup', sharp=60)
    # --- turret saddle + turrets
    sh = 0.0215 if big else 0.018
    G.extrude(rrect(2 * sh, 2 * sh, 0.0085, 4, 0, y), zt + 0.029, zt - 0.029, mat, part, bev=0.0008, name='saddle')
    G.lathe([(0.0, zt + 0.031), (rt + 0.0028, zt + 0.031), (rt + 0.0028, zt + 0.0285), (rt + 0.0028, zt - 0.0285), (rt + 0.0028, zt - 0.031), (0.0, zt - 0.031)],
            0, y, S, mat, part, bev=0.0, name='saddlering', sharp=30)
    tr = 0.0138 if big else 0.0118
    th = 0.0155 if big else 0.012
    # elevation (top)
    lathe_at(G, [(0.0, 0.0), (tr - 0.0016, 0.0), (tr - 0.0016, 0.0042), (0.0, 0.0042)], 'y', 1, 0, y + sh - 0.0005, zt, seg=32, mat=mat, part=part, name='ebase')
    G.lathe([(tr - 0.0030, 0.0), (tr - 0.0006, 0.0), (tr - 0.0006, 0.0024), (tr - 0.0030, 0.0024)], 0, 0, 32, 'c_poly', part, 0.0, closed=True, name='zstop')
    orient(G.parts[part][-1], 'y', 1); place(G.parts[part][-1], 0, y + sh + 0.0034, zt)
    knurl(G, tr, th, 'y', 1, 0, y + sh + 0.0058, zt, n=26, depth=0.0008, mat=mat, part=part, cap=0.0012)
    G.box(0.0008, 0.0034, 0.0006, 0, y + sh + 0.0058 + th * 0.55, zt + tr - 0.0001, 'c_white2', part, bev=0.0)     # turret index lines
    G.box(0.0008, 0.0036, 0.0006, 0, y + sh + 0.0012, zt + tr - 0.0012, 'c_white2', part, bev=0.0)
    for k in range(6):                                                                                            # graduation ticks on the cap
        a = PI / 2 + (k - 2.5) * 0.17
        tk = G.box(0.0007, 0.0028 if k % 2 else 0.0018, 0.0005, 0, 0, 0, 'c_white2', part, bev=0.0)
        _xform_three(tk, loc=(0, 0, tr - 0.0002)); _xform_three(tk, rot=(0, a - PI / 2, 0), pivot=(0, 0, 0))
        _xform_three(tk, loc=(0, y + sh + 0.0058 + th * 0.62, zt))
    # windage (right)
    lathe_at(G, [(0.0, 0.0), (tr - 0.002, 0.0), (tr - 0.002, 0.004), (0.0, 0.004)], 'x', 1, sh - 0.0005, y, zt, seg=28, mat=mat, part=part, name='wbase')
    knurl(G, tr - 0.0008, th * 0.72, 'x', 1, sh + 0.0032, y, zt, n=24, depth=0.0008, mat=mat, part=part, cap=0.0011)
    G.box(0.0006, 0.0008, 0.003, sh + 0.0032 + th * 0.4, y + tr - 0.0009, zt, 'c_white2', part, bev=0.0)
    # side focus / parallax wheel (left) + illumination knob
    wr = 0.0175 if big else 0.0145
    lathe_at(G, [(0.0, 0.0), (0.009, 0.0), (0.009, 0.004), (0.0, 0.004)], 'x', -1, -sh + 0.0005, y, zt, seg=20, mat=mat, part=part, name='fbase')
    knurl(G, wr, 0.0065, 'x', -1, -sh - 0.0032, y, zt, n=30, depth=0.0008, mat=mat, part=part, cap=0.001)
    knurl(G, 0.0072, 0.0075, 'x', -1, -sh - 0.0095, y, zt, n=14, depth=0.0006, mat='c_poly', part=part, cap=0.0008)
    G.box(0.0006, 0.0028, 0.0008, -sh - 0.0097, y + wr - 0.0016, zt, 'c_white2', part, bev=0.0)
    # --- rings + bases
    for zr in rings:
        G.lathe([(rt - 0.0001, zr + 0.0078), (rt + 0.0036, zr + 0.0078), (rt + 0.0044, zr + 0.0068), (rt + 0.0044, zr - 0.0068), (rt + 0.0036, zr - 0.0078), (rt - 0.0001, zr - 0.0078)],
                0, y, S, ring_mat, part, bev=0.0, closed=True, name='ring', sharp=40)
        G.box(2 * rt + 0.014, 0.0062, 0.0156, 0, y + 0.0004, zr, ring_mat, part, bev=0.0007, chamfer=0.0016)        # split ears
        for sx in (-1, 1):
            for dz in (-0.0038, 0.0038):
                capscrew(G, 0.0021, 'y', 1, sx * (rt + 0.0042), y + 0.0035, zr + dz, part=part)
        G.prism([(zr + 0.0095, rail_top + 0.006), (zr - 0.0095, rail_top + 0.006), (zr - 0.0068, y - rt + 0.0025), (zr + 0.0068, y - rt + 0.0025)], 0.0175, 0,
                ring_mat, part, bev=0.0012, seg=2, name='stem')
        G.extrude(chamfer_rect(0.031, 0.0125, 0.003, 0, rail_top + 0.001), zr + 0.0105, zr - 0.0105, ring_mat, part, bev=0.0008, name='clamp')
        hexnut(G, 0.0048, 0.0042, 'x', 1, 0.0154, rail_top + 0.0005, zr, mat='c_steel', part=part)
        G.cyl(0.0022, 0.004, 0.0205, rail_top + 0.0005, zr, 'x', 10, 'c_steel', part, bev=0.0)
        capscrew(G, 0.0036, 'x', -1, -0.0154, rail_top + 0.0005, zr, part=part)


def bolt_hd(G, BY=0.05, knob='tac', zf=-0.07, r=0.0102, zh=0.071, shroud=(0.080, 0.110), kp=(0.0575, None, 0.0835), body_mat='c_bright',
            shroud_mat='c_nitride', arm_mat='c_nitride', knob_mat='c_poly', flutes=True, kr=0.0105, kl=0.022, sr=0.0118, cock=True):
    """Bolt (part 'bolt', pivot on the bore axis at z 0.03: rolls about z to lift, slides back): fluted machined body with
    locking lugs and extractor, handle collar + swept tapered arm, knob, shroud with cocking indicator."""
    kx, ky, kz = kp[0], (BY - 0.0135 if kp[1] is None else kp[1]), kp[2]
    body = G.lathe([(0.0, zf), (r - 0.0016, zf), (r, zf + 0.0018), (r, zh + 0.006), (0.0, zh + 0.006)], 0, BY, 24, body_mat, 'bolt', bev=0.0003, name='boltbody')
    if flutes:
        cs = []
        for a in (0.35, -0.35, PI - 0.35, PI + 0.35):
            c = G.cutter(G.box, 0.0034, 0.004, zh - zf - 0.045, 0, r + 0.0006, (zf + 0.02 + zh - 0.025) / 2)
            _xform_three(c, rot=(0, 0, a - PI / 2), pivot=(0, 0, 0)); _xform_three(c, loc=(0, BY, 0))
            cs.append(c)
        hcut(G, body, G.join_cutters(cs))
        body['seg'] = 1
    G.box(0.0072, 2 * r + 0.0052, 0.011, 0, BY, zf + 0.0075, body_mat, 'bolt', bev=0.0005)                     # locking lugs
    G.box(0.0022, 0.0032, 0.016, r * 0.86, BY + r * 0.42, zf + 0.009, 'c_steel', 'bolt', bev=0.0003)             # extractor
    G.lathe([(0.0, zh - 0.0085), (r + 0.0016, zh - 0.0085), (r + 0.0016, zh + 0.0075), (0.0, zh + 0.0075)], 0, BY, 24, arm_mat, 'bolt', bev=0.0005, name='collar')
    # handle arm: from the collar (right side) to the knob, tapered
    p0 = (r * 0.7, BY - 0.0015, zh)
    root = Vector((kx, ky, kz)) - Vector(p0)
    kd = root.normalized()
    rod(G, p0, tuple(Vector((kx, ky, kz)) - kd * (kl * 0.45)), 0.0052, 0.0040, seg=14, mat=arm_mat, part='bolt', bev=0.0, name='arm')
    # knob along the arm direction, centred at kp
    if knob == 'tac':      # cylindrical tactical knob with grip rings
        prof = [(0.0, 0.0), (kr * 0.55, 0.0), (kr * 0.8, 0.0025)]
        for i in range(7):
            z = 0.0045 + i * (kl - 0.009) / 6
            prof.append((kr if i % 2 == 0 else kr - 0.0011, z))
        prof += [(kr * 0.9, kl - 0.0015), (kr * 0.55, kl), (0.0, kl)]
    elif knob == 'ball':
        prof = [(0.0, 0.0), (kr * 0.45, 0.0)] + [(kr * math.sin(t), kl / 2 - kl / 2 * math.cos(t)) for t in [PI * k / 10 for k in range(2, 11)]]
    elif knob == 'pear':   # sporter pear-shaped knob
        prof = [(0.0, 0.0), (kr * 0.42, 0.0), (kr * 0.48, kl * 0.18), (kr * 0.82, kl * 0.42), (kr, kl * 0.62), (kr * 0.96, kl * 0.8), (kr * 0.7, kl * 0.95), (0.0, kl)]
    else:                  # 'oval' big polymer knob
        prof = [(0.0, 0.0), (kr * 0.5, 0.0), (kr * 0.78, kl * 0.12), (kr * 0.97, kl * 0.32), (kr, kl * 0.55), (kr * 0.93, kl * 0.78), (kr * 0.68, kl * 0.95), (0.0, kl)]
    kn = G.lathe(prof, 0, 0, 22, knob_mat, 'bolt', 0.0, name='knob', sharp=60)
    _xform_three(kn, loc=(0, 0, -kl / 2))
    q = Vector((0, 0, 1)).rotation_difference(kd)
    _xform_three(kn, rot=tuple(q.to_euler('XYZ')), pivot=(0, 0, 0)); _xform_three(kn, loc=(kx, ky, kz))
    # shroud + cocking indicator
    s0, s1 = shroud
    G.lathe([(0.0, s0), (sr - 0.001, s0), (sr, s0 + 0.0012), (sr, s0 + 0.008), (sr - 0.0012, s0 + 0.0095), (sr - 0.0012, s0 + 0.0115), (sr, s0 + 0.013),
             (sr, s1 - 0.006), (sr - 0.0025, s1 - 0.0012), (sr * 0.55, s1), (0.0, s1)], 0, BY, 20, shroud_mat, 'bolt', bev=0.0, name='shroud', sharp=35)
    G.box(0.0042, 0.004, (s1 - s0) * 0.5, sr - 0.0006, BY + 0.0055, s0 + (s1 - s0) * 0.55, shroud_mat, 'bolt', bev=0.0006)   # shroud safety / guide
    if cock:
        G.lathe([(0.0, s1 - 0.001), (0.0026, s1 - 0.001), (0.0026, s1 + 0.0035), (0.0018, s1 + 0.0045), (0.0, s1 + 0.0045)], 0, BY, 12, 'c_red', 'bolt', 0.0, name='cock')
    G.pivot('bolt', 0, BY, 0.03)


def action_hd(G, BY, z_rear, z_front, R=0.0178, mat='c_nitride', port=(-0.03, 0.07), flat=True, lug=True, ring_front=True, part='body', zh=0.071):
    """Round bolt action: flat-bottomed receiver, bolt raceway open at the rear bridge, ejection port, handle notch,
    recoil lug, front ring step, bolt release (left)."""
    n = 36
    pts = []
    yb = BY - R * 0.86
    for i in range(n + 1):
        a = -PI / 2 + 2 * PI * i / n
        x, y = R * math.cos(a), BY + R * math.sin(a)
        pts.append((x, max(y, yb) if flat else y))
    pts = pts[:-1]
    act = G.extrude(pts, z_rear, z_front, mat, part, bev=0.0008, name='action', sharp=30)
    pz, pl = port
    cuts = [G.cutter(G.cyl, 0.0108, abs(z_rear - z_front) + 0.02, 0, BY, (z_rear + z_front) / 2, 'z', 24),
            G.cutter(G.box, 0.03, 0.0175, pl, R * 0.95, BY + 0.0068, pz),                                            # ejection port
            G.cutter(G.box, 0.03, 0.0135, 0.016, R * 0.8, BY - 0.0045, zh - 0.002)]                                  # handle notch
    cutall(G, act, cuts)
    act['seg'] = 2
    if ring_front:
        G.lathe([(0.0, z_front + 0.0002), (R + 0.0012, z_front + 0.0002), (R + 0.0012, z_front - 0.0055), (R - 0.0006, z_front - 0.0072), (0.0, z_front - 0.0072)],
                0, BY, 28, mat, part, bev=0.0004, name="lug")
    if lug:
        G.box(0.026, 0.012, 0.0068, 0, yb - 0.004, z_front - 0.0035, mat, part, bev=0.0006)
    G.prism([(zh - 0.022, BY - 0.002), (zh - 0.04, BY - 0.0015), (zh - 0.04, BY - 0.0095), (zh - 0.026, BY - 0.011)], 0.0022, -R - 0.0006, mat, part, bev=0.0005, seg=1, name='release')
    return act


def mag_box(G, zc, y_top, y_bot, depth=0.08, width=0.026, mat='c_steel', floor_mat='c_poly', part='mag', round_r=0.0068, wit=True, lip=0.0):
    """Detachable 5/10-round box magazine with pressed side ribs, polymer floor plate, top round."""
    body = G.loft([[(x, yy, zc + z) for x, z in rrect(width, depth, 0.0036, 3)] for yy in (y_bot + 0.004, y_top)], mat, part, name='magbody', sharp=50)
    body['bev'] = 0.0006
    for sx in (-1, 1):
        G.prism([(zc - depth * 0.36, y_top - 0.012), (zc + depth * 0.3, y_top - 0.012), (zc + depth * 0.3, y_bot + 0.012), (zc - depth * 0.36, y_bot + 0.012)],
                0.0012, sx * (width / 2 + 0.0002), mat, part, bev=0.0004, seg=1, name='rib')
    if wit:
        for i in range(3):
            G.box(0.0009, 0.0034, 0.0034, width / 2 + 0.0002, y_top - 0.012 - i * 0.008, zc + depth * 0.42, 'c_poly', part, bev=0.0)
    fp = [(zc - depth / 2 - 0.004, y_bot + 0.006), (zc - depth / 2 - 0.0055, y_bot + 0.002), (zc - depth / 2 - 0.004, y_bot - 0.0035), (zc + depth / 2 + 0.003, y_bot - 0.0035),
          (zc + depth / 2 + 0.0042, y_bot + 0.002), (zc + depth / 2 + 0.003, y_bot + 0.006)]
    G.prism(fp, width + 0.0035, 0, floor_mat, part, bev=0.0012, seg=2, name='floor')
    cartridge(G, 0.0, y_top - 0.0005 + round_r * 0.55, zc + depth * 0.42, round_r, depth * 0.58, depth * 0.3, part=part, neck=0.6)
    return body


def barrel_hd(G, BY, z0, z1, r0, r1, mat='c_nitride', fl=0, taper=0.12, crown=True, seg=28, name='barrel'):
    """Heavy barrel with a shank step, contour taper, optional straight flutes and a recessed crown."""
    prof = [(0.0, z0), (r0, z0), (r0, z0 - taper * 0.4), (r1, z0 - taper)]
    prof += [(r1, z1 + 0.006), (r1 - 0.0012, z1)] + ([(r1 * 0.55, z1), (r1 * 0.45, z1 + 0.003), (0.0, z1 + 0.003)] if crown else [(0.0, z1)])
    br = G.lathe(prof, 0, BY, seg, mat, bev=0.0004, name=name, sharp=30)
    if fl:
        zc, L = (z0 - taper - 0.03 + z1 + 0.05) / 2, (z0 - taper - 0.03) - (z1 + 0.05)
        cs = []
        for i in range(fl):
            c = G.cutter(G.box, 0.0044, 0.0055, L, 0, r1 + 0.0013, zc, chamfer=0.0014)
            _xform_three(c, rot=(0, 0, (i + 0.5) * 2 * PI / fl), pivot=(0, 0, zc)); _xform_three(c, loc=(0, BY, 0))
            cs.append(c)
        hcut(G, br, G.join_cutters(cs))
        br['seg'] = 1
    return br


def brake_hd(G, z0, z1, r, y, style='round', mat='c_nitride', w=None, ports=3):
    """Muzzle brakes: 'round' = cylindrical with rows of round side ports; 'tank' = two-chamber flat-sided magnum brake;
    'slot' = cylindrical with transverse slots; 'block' = wide 3-port box brake."""
    L = z0 - z1
    if style == 'block':
        w = w or r * 2.2
        h = r * 2.0
        b = G.extrude(chamfer_rect(w, h, r * 0.38, 0, y), z0 - 0.004, z1, mat, bev=0.0008, name='brake')
        G.lathe([(0.0, z0), (r * 0.82, z0), (r * 0.82, z0 - 0.006), (0.0, z0 - 0.006)], 0, y, 24, mat, bev=0.0004, name='brakecollar')
        cuts = [G.cutter(G.cyl, r * 0.42, L * 1.5, 0, y, (z0 + z1) / 2, seg=16)]
        n = ports
        for i in range(n):
            zc = z0 - 0.012 - (L - 0.02) * (i + 0.5) / n
            cuts.append(G.cutter(G.box, w * 1.5, h * 0.56, (L - 0.024) / n * 0.62, 0, y, zc))
        for sx in (-1, 1):
            G.screw(sx * w / 2, y - h * 0.32, z1 + 0.008, r=0.0018, mat='c_steel')
        cutall(G, b, cuts)
        b['seg'] = 1
        return b
    if style == 'tank':
        b = G.lathe([(0.0, z0), (r * 0.72, z0), (r * 0.78, z0 - 0.006), (r, z0 - 0.012), (r, z1 + 0.004), (r * 0.9, z1), (0.0, z1)], 0, y, 28, mat, bev=0.0005, name='brake')
        cuts = [G.cutter(G.cyl, r * 0.42, L * 1.5, 0, y, (z0 + z1) / 2, seg=16)]
        for sx in (-1, 1):
            cuts.append(G.cutter(G.box, 0.006, r * 3, L - 0.018, sx * (r * 0.86 + 0.003), y, z0 - 0.012 - (L - 0.015) / 2))
        for zc in (z0 - 0.012 - (L - 0.012) * 0.27, z0 - 0.012 - (L - 0.012) * 0.72):
            cuts.append(G.cutter(G.box, r * 3, r * 0.95, (L - 0.012) * 0.3, 0, y, zc))
            cuts.append(G.cutter(G.cyl, 0.0026, r * 1.5, 0, y + r * 0.6, zc, 'y', 10))
        cutall(G, b, cuts)
        b['seg'] = 1
        return b
    b = G.lathe([(0.0, z0), (r * 0.8, z0), (r * 0.86, z0 - 0.004), (r, z0 - 0.008), (r, z1 + 0.004), (r - 0.0014, z1), (r * 0.5, z1), (r * 0.45, z1 + 0.003), (0.0, z1 + 0.003)],
                0, y, 24, mat, bev=0.0004, name='brake')
    cuts = [G.cutter(G.cyl, r * 0.45, L * 0.9, 0, y, (z0 + z1) / 2 - L * 0.08, seg=16)]
    if style == 'slot':
        for i in range(5):
            cuts.append(G.cutter(G.box, r * 3, r * 0.34, 0.0045, 0, y, z0 - 0.016 - i * (L - 0.026) / 4.5))
    else:
        for i in range(3):
            z = z0 - 0.018 - i * (L - 0.03) / 2.2
            for a in (0.35, -0.35):
                c = G.cutter(G.cyl, 0.0042, r * 3, 0, 0, 0, 'x', 8)
                _xform_three(c, rot=(0, 0, a), pivot=(0, 0, 0)); _xform_three(c, loc=(0, y, z))
                cuts.append(c)
    cutall(G, b, cuts)
    b['seg'] = 1
    return b


def bipod_folded(G, z_base, y_base, length, spread=0.017, mat='c_anod', part='body'):
    """Folded-forward bipod on a clamp: yoke, pivot bolt, telescoping legs with lock collars, springs, rubber feet."""
    G.extrude(chamfer_rect(0.040, 0.012, 0.003, 0, y_base - 0.0055), z_base + 0.014, z_base - 0.014, mat, part, bev=0.0008, name='yoke')
    hexnut(G, 0.0045, 0.0035, 'x', 1, 0.0205, y_base - 0.0055, z_base, part=part)
    G.cyl(0.0042, 0.048, 0, y_base - 0.011, z_base + 0.004, 'x', 14, 'c_steel', part, bev=0.0004)
    yl = y_base - 0.0115
    for sx in (-1, 1):
        x = sx * spread
        G.lathe([(0.0, z_base + 0.008), (0.0058, z_base + 0.008), (0.0062, z_base + 0.002), (0.0062, z_base - length * 0.55), (0.0, z_base - length * 0.55)], x, yl, 14, mat, part, bev=0.0003, name='leg')
        G.lathe([(0.0, z_base - length * 0.53), (0.0074, z_base - length * 0.53), (0.0074, z_base - length * 0.61), (0.0, z_base - length * 0.61)], x, yl, 6, 'c_nitride', part, 0.0003, name='collar', phase=PI / 6)
        G.lathe([(0.0, z_base - length * 0.6), (0.0044, z_base - length * 0.6), (0.0044, z_base - length + 0.006), (0.0, z_base - length + 0.006)], x, yl, 12, 'c_bright', part, 0.0003, name='leg2')
        G.lathe([(0.0, z_base - length + 0.008), (0.0068, z_base - length + 0.006), (0.0072, z_base - length - 0.006), (0.0050, z_base - length - 0.013), (0.0, z_base - length - 0.014)],
                x, yl, 14, 'c_rubber', part, 0.0, name='foot')
        rod(G, (x + sx * 0.0064, yl, z_base - 0.004), (x + sx * 0.0064, yl, z_base - 0.05), 0.0016, seg=6, mat='c_steel', part=part)


def trigger_hd(G, zf, zb, y_top, depth=0.026, mat='c_nitride', part='body', trig_z=None, w=0.010, blade=True, trig_mat='c_steel', flat=False):
    """Trigger guard (rounded, bevelled ring) + curved (or flat-faced) trigger blade."""
    yb = y_top - depth
    outer = [(zb, y_top), (zb + 0.0015, yb + 0.008)] + qb((zb + 0.0015, yb + 0.008), (zb + 0.001, yb - 0.0012), (zb - 0.010, yb - 0.0012), 4)[1:] + \
            [(zf + 0.008, yb - 0.0012)] + qb((zf + 0.008, yb - 0.0012), (zf - 0.0015, yb - 0.0008), (zf - 0.0015, yb + 0.010), 4)[1:] + [(zf - 0.0015, y_top)]
    g = G.prism(outer, w, 0, mat, part, bev=0.0016, seg=2, name='guard')
    t = 0.0034
    inner = [(zb - t, y_top + 0.002), (zb - t + 0.001, yb + t + 0.006)] + qb((zb - t + 0.001, yb + t + 0.006), (zb - t, yb + t), (zb - t - 0.008, yb + t), 4)[1:] + \
            [(zf + t + 0.007, yb + t)] + qb((zf + t + 0.007, yb + t), (zf + t, yb + t), (zf + t, yb + t + 0.008), 4)[1:] + [(zf + t, y_top + 0.002)]
    hcut(G, g, G.cutter(G.prism, inner, 0.04, 0.0, 'poly'))
    if blade:
        tz = trig_z if trig_z is not None else (zf + zb) / 2 + 0.004
        if flat:
            G.prism([(tz - 0.0035, y_top), (tz - 0.0045, y_top - 0.018), (tz + 0.001, y_top - 0.0186), (tz + 0.0022, y_top)], 0.0062, 0, trig_mat, part, bev=0.0008, seg=2, name='trigger')
        else:
            bl = qb((tz - 0.001, y_top), (tz - 0.006, y_top - 0.010), (tz - 0.0005, y_top - 0.0195), 5) + qb((tz + 0.003, y_top - 0.0192), (tz - 0.0025, y_top - 0.010), (tz + 0.003, y_top), 5)
            G.prism(bl, 0.006, 0, trig_mat, part, bev=0.0008, seg=2, name='trigger')
    return g


# ================================================================== TRG-42 (sniper variant)
def sniper_trg42():
    """TRG-42-pattern .338: black nitride round action with a top rail and a flat-bottom recoil lug; green polymer stock on
    a bare-aluminium bedding chassis — deep slab forend with side channels, integral near-vertical textured grip with
    finger grooves, big moulded trigger guard, butt open below the comb, height-adjustable cheek piece on two posts with
    clamp knobs, butt spacers and an adjustable rubber pad; heavy barrel, round-port brake, oval polymer bolt knob;
    steel 5-rd magazine; tactical scope."""
    G = Gun('sniper_trg42')
    BY, GR, GT, K = 0.05, 'c_green', 'c_greentex', 'c_nitride'
    # ---------------- action + rail
    action_hd(G, BY, 0.080, -0.172, R=0.0178, mat=K, port=(-0.03, 0.068))
    rail_c(G, 0, 0.075, 0.074, -0.165, w=0.017, mat=K, pitch=0.012)
    for z in (0.06, -0.02, -0.145):
        capscrew(G, 0.0022, 'y', 1, 0, 0.0752, z, part='body')
    # ---------------- aluminium bedding chassis (visible band along the stock top)
    G.extrude(chamfer_rect(0.0525, 0.0062, 0.0015, 0, 0.0335), 0.078, -0.172, 'c_alubare', bev=0.0005, name='chassis')
    for sx in (-1, 1):
        for z in (0.05, -0.12):
            capscrew(G, 0.0026, 'x', sx, sx * 0.0262, 0.0335, z, part='body')
    # ---------------- forend (deep slab with side channels and a sling stud)
    fe = [(-0.168, 0.0305), (-0.495, 0.0300), (-0.509, 0.0255), (-0.514, 0.016), (-0.514, 0.0)] + qb((-0.514, 0.0), (-0.513, -0.012), (-0.496, -0.0125), 3)[1:] + \
         [(-0.30, -0.018), (-0.168, -0.022)]
    fo = G.prism(fe, 0.054, 0, GR, bev=0.0058, seg=3, name='forend')
    cuts = [G.cutter(G.cyl, 0.0168, 0.37, 0, BY, -0.345, seg=24)]
    for sx in (-1, 1):
        cuts.append(G.cutter(G.prism, [(-0.215 + u, 0.010 + v) for u, v in rrect(0.25, 0.0095, 0.0047, 3)], 0.004, sx * 0.027, 'poly'))     # side channel
        cuts.append(G.cutter(G.prism, [(-0.215 + u, -0.006 + v) for u, v in rrect(0.20, 0.0055, 0.0027, 3)], 0.003, sx * 0.027, 'poly'))
    cutall(G, fo, cuts)
    G.lathe([(0.0, -0.171), (0.0186, -0.171), (0.0186, -0.178), (0.0175, -0.180), (0.0, -0.180)], 0, BY, 32, K, bev=0.0004, name='barrelnut')
    rail_c(G, -0.027, 0.018, -0.43, -0.49, side='L', mat='c_anod')
    for z in (-0.437, -0.483):
        capscrew(G, 0.0021, 'x', -1, -0.0272, 0.009, z)
    swivel(G, 0, -0.0125, -0.47)
    # ---------------- grip section (body): integral near-vertical grip with finger grooves, big guard
    gp = [(-0.168, 0.0305), (0.082, 0.0305), (0.158, 0.046), (0.158, 0.0)] + qb((0.158, 0.0), (0.150, -0.004), (0.128, -0.006), 3)[1:] + \
         [(0.124, -0.060)] + qb((0.124, -0.060), (0.126, -0.082), (0.112, -0.086), 3)[1:] + [(0.088, -0.088)] + \
         qb((0.088, -0.088), (0.080, -0.086), (0.082, -0.074), 2)[1:] + qb((0.082, -0.074), (0.074, -0.066), (0.080, -0.056), 2)[1:] + \
         qb((0.080, -0.056), (0.072, -0.047), (0.077, -0.038), 2)[1:] + qb((0.077, -0.038), (0.070, -0.026), (0.058, -0.018), 3)[1:] + [(0.045, -0.016), (-0.168, -0.022)]
    grip = G.prism(gp, 0.050, 0, GR, bev=0.0055, seg=3, name='grip')
    hcut(G, grip, G.cutter(G.box, 0.03, 0.05, 0.084, 0, -0.004, -0.1))                                            # magazine well
    for sx in (-1, 1):
        proud(G, [(0.090, -0.012), (0.118, -0.012), (0.117, -0.074), (0.091, -0.078), (0.087, -0.045)], sx * 0.025, mat=GT)
    trigger_hd(G, -0.044, 0.032, -0.016, 0.026, mat='c_poly', trig_z=-0.006, w=0.013, trig_mat='c_steel')
    G.prism([(-0.054, -0.012), (-0.046, -0.012), (-0.047, -0.021), (-0.055, -0.022)], 0.010, 0, 'c_steel', bev=0.0008, name='magcatch')
    for sx in (-1, 1):
        pin(G, sx * 0.0252, 0.006, 0.02, 0.0024, 'c_steel')
    # ---------------- butt (stock part: z >= 0.155), cheek piece, spacers, pad
    bt = [(0.155, 0.046), (0.30, 0.050), (0.334, 0.051), (0.336, 0.046), (0.336, -0.060), (0.326, -0.066), (0.262, -0.060), (0.205, -0.034), (0.172, -0.012), (0.155, -0.004)]
    butt = G.prism(bt, 0.046, 0, GR, 'stock', bev=0.0055, seg=3, name='butt')
    cutall(G, butt, [G.cutter(G.prism, [(0.236, 0.032), (0.318, 0.034), (0.318, -0.044), (0.268, -0.044)], 0.004, sx * 0.0232, 'poly') for sx in (-1, 1)])
    for sx in (-1, 1):
        proud(G, [(0.262, 0.024), (0.31, 0.026), (0.31, -0.036), (0.280, -0.036)], sx * 0.0213, mat=GT, part='stock')
    ck = [(0.205, 0.064 - 0.010, 0.026), (0.212, 0.074, 0.040), (0.300, 0.074, 0.040), (0.308, 0.064 - 0.006, 0.030)]
    G.loftz([(z, rrect(w, 0.020, 0.008, 3, 0, yt - 0.010)) for z, yt, w in ck], GR, 'stock', name='cheek', sharp=50)['bev'] = 0.0012
    for z in (0.226, 0.286):
        G.cyl(0.0042, 0.024, 0, 0.051, z, 'y', 14, 'c_bright', 'stock', bev=0.0003)                                # cheek posts
        knurl(G, 0.0066, 0.008, 'x', 1, 0.0228, 0.044, z, n=14, depth=0.0006, mat='c_anod', part='stock', cap=0.0008)
    for i in range(2):
        z = 0.3365 + i * 0.0055
        G.prism([(z, 0.0505), (z + 0.0045, 0.0505), (z + 0.0045, -0.062), (z, -0.066)], 0.044, 0, 'c_poly', 'stock', bev=0.0008, seg=1, name='spacer')
    pad = G.prism([(0.3475, 0.054), (0.3605, 0.053), (0.3635, -0.062), (0.3475, -0.069)], 0.046, 0, 'c_rubber', 'stock', bev=0.003, seg=2, name='pad')
    hcut(G, pad, G.join_cutters([G.cutter(G.box, 0.06, 0.002, 0.004, 0, 0.036 - i * 0.016, 0.3635) for i in range(7)]))
    for y in (0.03, -0.04):
        capscrew(G, 0.0024, 'z', 1, 0, y, 0.3475, part='stock')
    swivel(G, 0, -0.060, 0.30, part='stock')
    # ---------------- barrel + brake
    to_part(G, barrel_hd(G, BY, -0.5, -0.8, 0.0136, 0.0136, mat=K, taper=0.01, crown=False), 'barrel', (0, BY, -0.514))
    G.lathe([(0.0148, -0.180), (0.0148, -0.25), (0.0137, -0.42), (0.0137, -0.505)], 0, BY, 28, K, bev=0.0004, name='shank')
    to_part(G, brake_hd(G, -0.798, -0.866, 0.0168, BY, 'round', mat=K), 'mdev', (0, BY, -0.798))
    # ---------------- bolt, magazine, scope
    bolt_hd(G, BY, knob='oval', kr=0.0122, kl=0.026, kp=(0.0595, BY - 0.0125, 0.081), knob_mat='c_poly', shroud=(0.080, 0.108))
    mag_box(G, -0.1, 0.007, -0.040, depth=0.074, width=0.028, mat='c_steel', floor_mat='c_poly')
    G.pivot('mag', 0, 0.0, -0.1)
    scope_hd(G, 0.133, -0.27, 0.105, [-0.13, 0.02], 0.075, rt=0.021, ro=0.031, re=0.027)
    G.empty('muzzle', 0, BY, -0.866)
    G.empty('sight_anchor', 0, 0.133, -0.07)
    G.empty('eject', 0.03, 0.06, 0.0)
    return G




# ------------------------------------------------------------------ shared stock / grip pieces
def loft_panel(G, secs, regions, mat, part, n=28, p=2.6, ptop=None, proud=0.0005):
    """Raised texture / checkering panels conforming to a loft_secs surface, kept inside `regions` (side-view prisms)."""
    outer = loft_secs(G, secs, mat, part, name='panel', n=n, p=p, ptop=ptop, off=proud)
    ins = [(s[0] + (-0.004 if i == 0 else 0.004 if i == len(secs) - 1 else 0.0),) + tuple(s[1:]) for i, s in enumerate(secs)]
    inner = loft_secs(G, ins, mat, None, name='inner', n=n, p=p, ptop=ptop, off=-0.0007)
    G.cut(outer, inner)
    G.intersect(outer, G.join_cutters(regions))
    outer['bev'] = 0.0; outer['sharp'] = 50
    return outer


def point_panel(z0, z1, y0, y1, tip=0.018):
    """Classic pointed checkering outline (side view)."""
    ym = (y0 + y1) / 2
    return [(z0, ym), (z0 + tip, y1), (z1 - tip, y1), (z1, ym), (z1 - tip, y0), (z0 + tip, y0)]


def tac_grip(G, P, tilt, mat='c_poly', tex='c_polytex', part='pgrip', w=1.0):
    """Lofted tactical pistol grip (finger-groove front strap, palm swell, flared base) with moulded texture panels."""
    st = [(-0.006, 0.0195, 0.0190, 0.0300 * w), (0.004, 0.0190, 0.0190, 0.0318 * w), (0.018, 0.0182, 0.0196, 0.0334 * w), (0.030, 0.0198, 0.0206, 0.0340 * w),
          (0.044, 0.0181, 0.0214, 0.0344 * w), (0.058, 0.0199, 0.0218, 0.0342 * w), (0.072, 0.0184, 0.0216, 0.0338 * w), (0.086, 0.0198, 0.0214, 0.0336 * w),
          (0.093, 0.0204, 0.0218, 0.0338 * w), (0.0965, 0.0188, 0.0202, 0.0320 * w)]
    grip_loft(G, P, tilt, st, mat, part, n=24, p=3.0)
    side = G.cutter(G.prism, [(P[1] + 0.001 + u, P[0] - 0.051 + v) for u, v in rrect(0.027, 0.062, 0.006, 4)], 0.07, 0, 'poly')
    back = lbox(G, P, 0.020, 0.064, 0.02, 0, 0.05, -0.028, part=None, bev=0.0)
    grip_panels(G, P, tilt, st, [side, back], tex, part, n=24, p=3.0)
    G.pivot(part, 0, P[0], P[1])


def sporter_stock(G, BY, front, back, split, mat, part_front='body', n=28, ptop=4.0, p=2.4, chan=(-0.56, -0.166, 0.0148), act=(-0.17, 0.078, 0.0178)):
    """One-piece sporter stock as two lofts that meet at the stock joint `split` (front -> body, rear -> stock part),
    with the barrel channel, action inlet and bolt-shroud relief cut into the top."""
    f = loft_secs(G, front, mat, part_front, name='stockf', n=n, p=p, ptop=ptop)
    b = loft_secs(G, back, mat, 'stock', name='stockb', n=n, p=p, ptop=ptop)
    z0, z1, rc = chan
    a0, a1, ra = act
    cutall(G, f, [G.cutter(G.cyl, rc, abs(z1 - z0), 0, BY, (z0 + z1) / 2, 'z', 28), G.cutter(G.cyl, ra, abs(a1 - a0), 0, BY, (a0 + a1) / 2, 'z', 32),
                  G.cutter(G.cyl, 0.0128, 0.07, 0, BY, a1 + 0.02, 'z', 24)])
    f['bev'] = 0.0; b['bev'] = 0.0
    open_end(f, split, plug=0.002); open_end(b, split)
    return f, b


def butt_pad(G, z0, top, bot, w, t=0.016, mat='c_rubber', part='stock', spacer=None, vents=6):
    """Recoil pad (optionally behind a white-line / black spacer) with horizontal vent grooves."""
    if spacer:
        G.prism([(z0, top), (z0 + 0.003, top), (z0 + 0.003, bot), (z0, bot)], w, 0, spacer, part, bev=0.0005, seg=1, name='spacer')
        z0 += 0.003
    pad = G.prism([(z0, top + 0.001), (z0 + t * 0.8, top + 0.0005), (z0 + t, top - 0.006), (z0 + t, bot + 0.004), (z0 + t * 0.8, bot - 0.0005), (z0, bot - 0.001)],
                  w + 0.0012, 0, mat, part, bev=0.0025, seg=1 if vents else 2, name='pad')
    if vents:
        hcut(G, pad, G.join_cutters([G.cutter(G.box, w * 1.5, 0.0024, t * 0.7, 0, bot + (top - bot) * (i + 1) / (vents + 1), z0 + t) for i in range(vents)]))
    return pad


# ================================================================== R700 BDL (sniper variant, iron sights)
def sniper_r700():
    """Sporter-pattern .308 hunting rifle: polished blued round action with two-piece scope bases, slim tapered sporter
    barrel with a crowned muzzle, ramp front sight with a brass bead and an adjustable open rear leaf; glossy walnut
    Monte Carlo stock lofted from real cross-sections (rounded forend, slim wrist, raked pistol grip with a glossy cap and
    white-line spacer, raised cheekpiece) with checkering panels, black forend tip, white-line recoil pad; blued
    hinged-floorplate bottom metal, sling swivels; bright bolt with a pear knob."""
    G = Gun('sniper_r700')
    BY, B, W = 0.05, 'c_blued', 'c_walnut'
    action_hd(G, BY, 0.078, -0.166, R=0.0175, mat=B, port=(-0.028, 0.066), flat=False, lug=False)
    for z, L in ((0.046, 0.026), (-0.126, 0.024)):                                                          # two-piece bases
        bs = G.extrude(chamfer_rect(0.019, 0.0086, 0.002, 0, 0.0705), z + L / 2, z - L / 2, B, bev=0.0008, name='base')
        hcut(G, bs, G.cutter(G.box, 0.03, 0.0032, 0.0045, 0, 0.0752, z))
        for dz in (-L * 0.32, L * 0.32):
            capscrew(G, 0.0021, 'y', 1, 0, 0.0742, z + dz, mat='c_steel')
    G.lathe([(0.0138, -0.166), (0.0138, -0.2), (0.0108, -0.34), (0.0095, -0.505)], 0, BY, 28, B, bev=0.0004, name='shank')
    to_part(G, G.lathe([(0.0, -0.5), (0.0095, -0.5), (0.0084, -0.829), (0.0078, -0.832), (0.0044, -0.832), (0.0040, -0.8295), (0.0, -0.8295)], 0, BY, 28, B, bev=0.0003, name='barrel'),
            'barrel', (0, BY, -0.5))
    to_part(G, G.lathe([(0.0, -0.799), (0.0096, -0.799), (0.0096, -0.8265), (0.0, -0.8265)], 0, BY, 24, B, bev=0.0004, name='rampband'), 'barrel')
    to_part(G, G.prism([(-0.792, 0.057), (-0.826, 0.057), (-0.826, 0.0766), (-0.8215, 0.0772), (-0.817, 0.0772), (-0.801, 0.0665)], 0.0066, 0, B, bev=0.0007, seg=1, name='ramp'), 'barrel')
    to_part(G, G.cyl(0.0011, 0.004, 0, 0.0786, -0.8195, 'y', 8, 'c_brass', bev=0.0), 'barrel')
    to_part(G, lathe_at(G, [(0.0, -0.0017)] + [(0.0017 * math.sin(t), -0.0017 * math.cos(t)) for t in (0.6, 1.2, 1.9, 2.5)] + [(0.0, 0.0017)], 'z', -1, 0, 0.0818, -0.8195, seg=10, mat='c_brass'), 'barrel')
    # open rear leaf (sight part, hidden with an optic)
    G.lathe([(0.0104, -0.3315), (0.0120, -0.3315), (0.0120, -0.3485), (0.0104, -0.3485)], 0, BY, 24, B, 'sight', bev=0.0003, closed=True, name='band')
    G.box(0.0115, 0.0048, 0.017, 0, 0.0612, -0.34, B, 'sight', bev=0.0007, chamfer=0.001)
    lf = G.prism([(-0.3355, 0.063), (-0.3445, 0.063), (-0.3432, 0.0835), (-0.3378, 0.0835)], 0.017, 0, B, 'sight', bev=0.0004, seg=1, name='leaf')
    hcut(G, lf, G.cutter(G.prism, [(-0.33, 0.0786), (-0.35, 0.0786), (-0.35, 0.0845), (-0.33, 0.0845)], 0.0034, 0, 'poly'))
    G.prism([(-0.3448, 0.063), (-0.3485, 0.063), (-0.3485, 0.0682), (-0.3448, 0.0712)], 0.0095, 0, 'c_bright', 'sight', bev=0.0003, seg=1, name='elev')
    G.box(0.0016, 0.0008, 0.0006, 0, 0.0815, -0.3352, 'c_white2', 'sight', bev=0.0)
    # walnut stock (front loft -> body, butt loft -> stock part at z >= 0.155)
    front = [(-0.532, 0.034, 0.0455, 0.017), (-0.50, 0.038, 0.0465, 0.013), (-0.42, 0.041, 0.047, 0.008), (-0.32, 0.044, 0.047, 0.002), (-0.22, 0.046, 0.0472, -0.006),
             (-0.15, 0.0465, 0.0474, -0.0115), (0.030, 0.0465, 0.0474, -0.013), (0.062, 0.042, 0.0465, -0.016), (0.10, 0.0345, 0.0468, -0.024), (0.13, 0.0345, 0.0515, -0.034),
             (0.155, 0.0362, 0.0585, -0.046)]
    back = [(0.155, 0.0362, 0.0585, -0.046), (0.18, 0.0378, 0.0655, -0.050), (0.215, 0.040, 0.0675, -0.0545), (0.26, 0.0425, 0.0668, -0.060), (0.30, 0.0445, 0.0665, -0.066),
            (0.346, 0.0462, 0.0662, -0.0745)]
    sporter_stock(G, BY, front, back, 0.155, W, chan=(-0.56, -0.166, 0.0146), act=(-0.17, 0.078, 0.0176))
    loft_panel(G, front[2:6], [G.cutter(G.prism, point_panel(-0.43, -0.25, 0.008, 0.037), 0.1, 0, 'poly')], 'c_check', 'body', n=28, p=2.4, ptop=4.0)
    tip = loft_secs(G, [(-0.578, 0.026, 0.040, 0.023), (-0.575, 0.032, 0.0435, 0.019), (-0.566, 0.0345, 0.0452, 0.0175), (-0.5315, 0.0345, 0.0456, 0.017)], 'c_polyglo', 'body',
                    name='tip', n=28, p=2.4, ptop=4.0)
    hcut(G, tip, G.cutter(G.cyl, 0.0101, 0.08, 0, BY, -0.55, 'z', 24))
    G.prism([(0.205, 0.0625), (0.300, 0.0615), (0.305, 0.040), (0.295, 0.016), (0.226, 0.026)], 0.0065, -0.0212, W, 'stock', bev=0.0028, seg=3, name='cheek')
    # pistol grip (body) + cap + checkering
    P, TILT = (-0.004, 0.086), 0.62
    st = [(-0.012, 0.0172, 0.0185, 0.0335), (0.010, 0.0176, 0.0190, 0.0340), (0.035, 0.0176, 0.0192, 0.0336), (0.058, 0.0168, 0.0186, 0.0326), (0.074, 0.0158, 0.0176, 0.0312),
          (0.080, 0.0152, 0.0170, 0.0304)]
    grip_loft(G, P, TILT, st, W, 'body', n=24, p=2.4)
    grip_loft(G, P, TILT, [(0.0798, 0.0153, 0.0171, 0.0305), (0.081, 0.0153, 0.0171, 0.0305)], 'c_white2', 'body', n=24, p=2.4, name='gline')
    grip_loft(G, P, TILT, [(0.0808, 0.0153, 0.0171, 0.0305), (0.087, 0.0149, 0.0166, 0.0298), (0.0885, 0.0138, 0.0155, 0.0284)], 'c_polyglo', 'body', n=24, p=2.4, name='gcap')
    side = G.cutter(G.prism, [(P[1] + 0.001 + u, P[0] - 0.040 + v) for u, v in point_panel(-0.016, 0.016, -0.026, 0.026, 0.012)], 0.08, 0, 'poly')
    grip_panels(G, P, TILT, st, [side], 'c_check', 'body', n=24, p=2.4)
    butt_pad(G, 0.346, 0.0662, -0.0745, 0.0462, t=0.0165, spacer='c_white2', vents=0)
    swivel(G, 0, 0.0095, -0.462)
    swivel(G, 0, -0.0632, 0.292, part='stock')
    # bottom metal: guard (body) + hinged floorplate (mag part)
    trigger_hd(G, -0.042, 0.031, -0.0115, 0.0245, mat=B, trig_z=-0.005, w=0.0105, trig_mat='c_bright')
    G.extrude(chamfer_rect(0.0255, 0.0032, 0.001, 0, -0.0128), -0.032, 0.034, B, bev=0.0006, name='gstrap')
    G.box(0.0062, 0.0032, 0.0062, 0, -0.0142, -0.0462, 'c_bright', bev=0.0006)                              # floorplate release
    fp = G.prism([(-0.043, -0.0112), (-0.149, -0.0112), (-0.149, -0.0135), (-0.145, -0.0158), (-0.047, -0.0158), (-0.043, -0.0135)], 0.0245, 0, B, 'mag', bev=0.0008, seg=2, name='floor')
    G.box(0.022, 0.03, 0.08, 0, 0.004, -0.1, 'c_steel', 'mag', bev=0.0008)
    G.cyl(0.0014, 0.0262, 0, -0.0128, -0.145, 'x', 8, 'c_steel', 'mag', bev=0.0)
    cartridge(G, 0.0, 0.0225, -0.064, 0.0058, 0.048, 0.022, part='mag', neck=0.6)
    G.pivot('mag', 0, 0.0, -0.1)
    bolt_hd(G, BY, knob='pear', kr=0.0098, kl=0.020, kp=(0.0585, BY - 0.0115, 0.079), knob_mat=B, arm_mat='c_bright', shroud_mat=B, shroud=(0.080, 0.104), sr=0.0112,
            cock=False)
    G.empty('muzzle', 0, BY, -0.834)
    G.empty('sight_anchor', 0, 0.0835, -0.07)
    G.empty('eject', 0.03, 0.06, 0.0)
    return G


# ================================================================== Savage 110 .338 (sniper variant)
def sniper_sav110():
    """110-pattern .338 hunter: matte black round action with the knurled barrel lock nut, one-piece rail, bladed
    (dual-blade) trigger; plain grey synthetic sporter stock lofted from real sections with black textured grip and
    forend panels, straight comb, vented recoil pad, sling studs; detachable box magazine; slotted muzzle brake;
    hunting scope on low rings."""
    G = Gun('sniper_sav110')
    BY, K, P_ = 0.05, 'c_nitride', 'c_polygrey'
    action_hd(G, BY, 0.078, -0.162, R=0.018, mat=K, port=(-0.028, 0.068), flat=False, lug=False)
    rail_c(G, 0, 0.075, 0.072, -0.158, w=0.020, mat=K)
    for z in (0.058, -0.04, -0.142):
        capscrew(G, 0.0021, 'y', 1, 0, 0.0752, z)
    nut = [(0.0, -0.16), (0.0172, -0.16)] + [(0.0198 if i % 2 else 0.0189, -0.1615 - i * 0.0021) for i in range(11)] + [(0.0176, -0.186), (0.0, -0.186)]
    G.lathe(nut, 0, BY, 32, 'c_steel', bev=0.0, name='barrelnut', sharp=30)
    G.lathe([(0.0146, -0.186), (0.0146, -0.24), (0.0126, -0.38), (0.0118, -0.505)], 0, BY, 28, K, bev=0.0004, name='shank')
    to_part(G, barrel_hd(G, BY, -0.5, -0.79, 0.0118, 0.0113, mat=K, taper=0.2, crown=False), 'barrel', (0, BY, -0.5))
    to_part(G, brake_hd(G, -0.788, -0.866, 0.0148, BY, 'slot', mat=K), 'mdev', (0, BY, -0.788))
    front = [(-0.556, 0.030, 0.040, 0.016), (-0.548, 0.037, 0.0445, 0.010), (-0.50, 0.042, 0.046, 0.006), (-0.40, 0.045, 0.046, 0.002), (-0.30, 0.047, 0.046, -0.004),
             (-0.20, 0.048, 0.0465, -0.011), (-0.15, 0.048, 0.0465, -0.0135), (0.030, 0.048, 0.0465, -0.0145), (0.062, 0.043, 0.046, -0.017), (0.10, 0.036, 0.0465, -0.025),
             (0.135, 0.036, 0.052, -0.036), (0.160, 0.0375, 0.058, -0.046)]
    back = [(0.160, 0.0375, 0.058, -0.046), (0.20, 0.040, 0.0625, -0.051), (0.26, 0.043, 0.0638, -0.058), (0.31, 0.0455, 0.0640, -0.065), (0.346, 0.047, 0.064, -0.0718)]
    sporter_stock(G, BY, front, back, 0.16, P_, chan=(-0.56, -0.16, 0.0156), act=(-0.165, 0.078, 0.0182))
    loft_panel(G, front[2:7], [G.cutter(G.prism, [(-0.45 + u, 0.024 + v) for u, v in rrect(0.20, 0.026, 0.008, 3)], 0.1, 0, 'poly')], 'c_polytex', 'body', n=28, p=2.4, ptop=4.0)
    P, TILT = (-0.004, 0.088), 0.58
    st = [(-0.012, 0.0176, 0.0188, 0.0340), (0.012, 0.0182, 0.0194, 0.0346), (0.036, 0.0180, 0.0196, 0.0342), (0.058, 0.0172, 0.0190, 0.0332), (0.073, 0.0164, 0.0182, 0.0320),
          (0.081, 0.0152, 0.0170, 0.0302)]
    grip_loft(G, P, TILT, st, P_, 'body', n=24, p=2.4)
    side = G.cutter(G.prism, [(P[1] + 0.001 + u, P[0] - 0.042 + v) for u, v in rrect(0.032, 0.056, 0.008, 3)], 0.08, 0, 'poly')
    grip_panels(G, P, TILT, st, [side], 'c_polytex', 'body', n=24, p=2.4)
    butt_pad(G, 0.346, 0.064, -0.0718, 0.047, t=0.017, spacer=None, vents=5)
    swivel(G, 0, 0.0035, -0.47)
    swivel(G, 0, -0.0615, 0.292, part='stock')
    trigger_hd(G, -0.044, 0.031, -0.0135, 0.0245, mat='c_poly', trig_z=-0.006, w=0.0115, trig_mat='c_nitride')
    G.box(0.0016, 0.0085, 0.0022, 0, -0.0222, -0.0072, 'c_red', bev=0.0)                                     # trigger safety blade
    G.box(0.0055, 0.0045, 0.0065, 0, -0.0165, -0.0505, 'c_steel', bev=0.0006)                                # magazine latch
    mag_box(G, -0.1, 0.013, -0.036, depth=0.076, width=0.026, mat='c_steel', floor_mat='c_poly', round_r=0.0068)
    G.pivot('mag', 0, 0.0, -0.1)
    bolt_hd(G, BY, knob='ball', kr=0.0108, kl=0.0215, kp=(0.0585, BY - 0.0125, 0.080), knob_mat=K, arm_mat=K, shroud_mat=K, shroud=(0.080, 0.106), sr=0.0114, cock=True)
    scope_hd(G, 0.128, -0.255, 0.098, [-0.12, 0.02], 0.075, rt=0.019, ro=0.028, re=0.025, big=False)
    G.empty('muzzle', 0, BY, -0.866)
    G.empty('sight_anchor', 0, 0.128, -0.07)
    G.empty('eject', 0.03, 0.06, 0.0)
    return G


# ================================================================== T-5000 (sniper variant)
def sniper_t5000():
    """T-5000-pattern tactical bolt rifle: black anodised action under a long top rail, grey-anodised round forend tube
    with rows of lightening holes and a clamp ring, grey chassis lower with a flared magazine well, lofted textured grip,
    tubular skeleton folding stock (hinge knuckle, top tube with a two-post cheek riser, diagonal lower tube, anodised
    butt plate, ribbed rubber pad, monopod), 3-port box brake, tactical bolt knob, big scope."""
    G = Gun('sniper_t5000')
    BY, A, GY = 0.05, 'c_anod', 'c_alugrey'
    action_hd(G, BY, 0.078, -0.172, R=0.0185, mat=A, port=(-0.03, 0.068))
    rail_c(G, 0, 0.075, 0.076, -0.56, w=0.021, mat=A)
    fo = G.lathe([(0.0218, -0.168), (0.0265, -0.168), (0.0265, -0.57), (0.0218, -0.57)], 0, 0.046, 32, GY, bev=0.0006, closed=True, name='forend')
    side, bot = [], []
    for i in range(7):
        side.append(G.cutter(G.cyl, 0.0082, 0.07, 0, 0.042, -0.212 - i * 0.05, 'x', 14))
        if i < 6:
            bot.append(G.cutter(G.cyl, 0.0052, 0.016, 0, 0.022, -0.237 - i * 0.05, 'y', 10))
    cutall(G, fo, [G.join_cutters(side), G.join_cutters(bot)])
    fo['seg'] = 1
    G.lathe([(0.0, -0.163), (0.0292, -0.163), (0.0292, -0.181), (0.0, -0.181)], 0, 0.046, 40, A, bev=0.0006, name='clampring')
    for sx in (-1, 1):
        capscrew(G, 0.0026, 'x', sx, sx * 0.029, 0.03, -0.172)
    G.lathe([(0.0205, -0.566), (0.0272, -0.566), (0.0272, -0.574), (0.0205, -0.574)], 0, 0.046, 40, A, bev=0.0004, closed=True, name='fcap')
    rail_c(G, -0.026, 0.046, -0.46, -0.53, side='L', mat=GY)
    low = [(0.078, 0.030), (-0.17, 0.030), (-0.17, 0.008), (-0.153, -0.024), (-0.060, -0.024), (-0.054, -0.004), (0.078, -0.004)]
    lw = G.prism(low, 0.050, 0, GY, bev=0.0018, seg=2, name='lower')
    hcut(G, lw, G.cutter(G.box, 0.03, 0.06, 0.082, 0, -0.01, -0.1))
    mw = G.extrude(chamfer_rect(0.054, 0.010, 0.003, 0, -0.022), -0.158, -0.056, GY, bev=0.0008, name='mwlip')
    hcut(G, mw, G.cutter(G.box, 0.03, 0.06, 0.082, 0, -0.01, -0.1))
    for sx in (-1, 1):
        for z in (-0.02, -0.14, 0.05):
            capscrew(G, 0.0026, 'x', sx, sx * 0.0252, 0.012, z)
    G.prism([(-0.057, -0.007), (-0.047, -0.007), (-0.046, -0.019), (-0.056, -0.021)], 0.030, 0, A, bev=0.0008, name='magrel')
    trigger_hd(G, -0.042, 0.03, -0.004, 0.025, mat=A, trig_z=-0.005, w=0.0115, flat=True)
    tac_grip(G, (-0.002, 0.071), 0.24)
    G.lathe([(0.0146, -0.172), (0.0146, -0.25), (0.0134, -0.565)], 0, BY, 28, 'c_nitride', bev=0.0004, name='shank')
    to_part(G, barrel_hd(G, BY, -0.56, -0.79, 0.0134, 0.0128, mat='c_nitride', taper=0.05, crown=False), 'barrel', (0, BY, -0.57))
    to_part(G, brake_hd(G, -0.788, -0.868, 0.0165, BY, 'block', mat=A, w=0.0346, ports=3), 'mdev', (0, BY, -0.788))
    bolt_hd(G, BY, knob='tac', kr=0.0118, kl=0.026, kp=(0.0605, BY - 0.0145, 0.083), knob_mat='c_poly', shroud=(0.080, 0.110))
    # folding tubular stock (stock part from z 0.079)
    G.extrude(chamfer_rect(0.042, 0.052, 0.007, 0, 0.042), 0.079, 0.106, A, 'stock', bev=0.0012, name='hinge')
    G.cyl(0.0052, 0.058, -0.0215, 0.042, 0.092, 'y', 16, 'c_steel', 'stock', bev=0.0005)
    for yy in (0.016, 0.068):
        G.cyl(0.0068, 0.004, -0.0215, yy, 0.092, 'y', 16, A, 'stock', bev=0.0004)
    G.box(0.006, 0.010, 0.010, 0.0235, 0.042, 0.096, 'c_poly', 'stock', bev=0.0012)                          # fold button
    rod(G, (0, 0.058, 0.104), (0, 0.058, 0.312), 0.0098, seg=24, mat=GY, part='stock')
    rod(G, (0, 0.022, 0.104), (0, -0.046, 0.312), 0.0084, seg=20, mat=GY, part='stock')
    G.lathe([(0.0, 0.103), (0.0118, 0.103), (0.0118, 0.115), (0.0, 0.115)], 0, 0.058, 24, A, 'stock', bev=0.0005, name='collar')
    for z in (0.198, 0.278):
        G.cyl(0.0035, 0.024, 0, 0.074, z, 'y', 12, 'c_bright', 'stock', bev=0.0)
        G.lathe([(0.0, 0.0), (0.0062, 0.0), (0.0062, 0.006), (0.0, 0.006)], 0, 0, 16, A, 'stock', 0.0004, rot=(-PI / 2, 0, 0), pivot=(0, 0, 0), name='postclamp')
        place(G.parts['stock'][-1], 0, 0.064, z)
    knurl(G, 0.0068, 0.008, 'x', 1, 0.0095, 0.058, 0.238, n=14, depth=0.0006, mat=A, part='stock', cap=0.0008)
    G.loftz([(0.176, rrect(0.024, 0.010, 0.004, 3, 0, 0.0845)), (0.184, rrect(0.030, 0.016, 0.007, 3, 0, 0.0855)), (0.298, rrect(0.030, 0.016, 0.007, 3, 0, 0.0855)),
             (0.304, rrect(0.024, 0.010, 0.004, 3, 0, 0.0845))], 'c_poly', 'stock', name='cheek', sharp=50)['bev'] = 0.0012
    G.prism([(0.304, 0.078), (0.322, 0.078), (0.322, -0.053), (0.304, -0.053)], 0.036, 0, A, 'stock', bev=0.0022, seg=2, name='plate')
    butt_pad(G, 0.322, 0.082, -0.056, 0.040, t=0.016, vents=4)
    G.lathe([(0.0, 0.0), (0.0068, 0.0), (0.0068, 0.012), (0.0055, 0.013), (0.0055, 0.036), (0.0040, 0.040), (0.0, 0.041)], 0, 0, 16, A, 'stock', 0.0003, rot=(PI / 2, 0, 0), pivot=(0, 0, 0), name='monopod')
    place(G.parts['stock'][-1], 0, -0.044, 0.29)
    G.lathe([(0.0, 0.0), (0.0075, 0.0), (0.0075, 0.006), (0.0, 0.006)], 0, 0, 12, 'c_rubber', 'stock', 0.0, rot=(PI / 2, 0, 0), pivot=(0, 0, 0), name='mfoot')
    place(G.parts['stock'][-1], 0, -0.083, 0.29)
    mag_box(G, -0.1, 0.010, -0.040, depth=0.072, width=0.028, mat='c_steel', floor_mat='c_poly')
    G.pivot('mag', 0, 0.0, -0.1)
    scope_hd(G, 0.137, -0.3, 0.1, [-0.15, 0.0], 0.075, rt=0.021, ro=0.035, re=0.027, shade=0.03)
    G.empty('muzzle', 0, BY, -0.868)
    G.empty('sight_anchor', 0, 0.137, -0.07)
    G.empty('eject', 0.03, 0.06, 0.0)
    return G


# ================================================================== chassis rifles: MRAD / MK22
def chassis_upper(G, BY, z0, z1, w, top, bot, mat, port_z=-0.005):
    """Flat-sided monolithic upper with chamfered top corners, ejection port, bolt raceway open at the rear, handle notch
    and shallow milled side flutes."""
    up = [(-w / 2, bot), (w / 2, bot), (w / 2, top - 0.007), (w / 2 - 0.0045, top), (-w / 2 + 0.0045, top), (-w / 2, top - 0.007)]
    upper = G.extrude(up, z0, z1, mat, bev=0.0011, name='upper')
    cuts = [G.cutter(G.cyl, 0.0108, abs(z0 - z1) + 0.02, 0, BY, (z0 + z1) / 2, 'z', 24),
            G.cutter(G.box, 0.03, 0.017, 0.072, w / 2, BY + 0.0055, port_z),
            G.cutter(G.box, 0.03, 0.0135, 0.016, w / 2, BY - 0.0045, 0.069)]
    for sx in (-1, 1):
        cuts.append(G.cutter(G.prism, [(-0.06 + u, bot + 0.010 + v) for u, v in rrect(0.17, 0.0048, 0.0023, 3)], 0.003, sx * w / 2, 'poly'))
    cutall(G, upper, cuts)
    return upper


def sniper_mrad():
    """MRAD-pattern multi-role sniper (legendary): tungsten-grey monolithic upper with milled flutes and a long octagonal
    M-LOK handguard under a full-length rail, bottom rail, folded bipod; FDE lower with flared magazine well and paddle
    release; folding FDE stock with a big lightening cut, adjustable cheek riser with clamp knob, LOP spacers, butt
    plate, ribbed rubber pad and bottom rail; fluted barrel; wide two-port box brake; tactical bolt knob; large scope."""
    G = Gun('sniper_mrad')
    BY, T, F = 0.05, 'c_tung', 'c_fde'
    chassis_upper(G, BY, 0.092, -0.192, 0.050, 0.0668, 0.028, T)
    rail_c(G, 0, 0.075, 0.09, -0.635, mat='c_anod')
    mlok_c(G, -0.198, -0.635, BY, 0.0272, 0.0700, 0.0125, T, pitch=0.064)
    G.extrude(chamfer_rect(0.058, 0.060, 0.012, 0, 0.042), -0.188, -0.200, T, bev=0.001, name='collar')
    for sx in (-1, 1):
        for z in (-0.208, -0.222):
            capscrew(G, 0.0021, 'x', sx, sx * 0.0273, 0.030, z)
        for z in (0.07, -0.10, -0.17):
            capscrew(G, 0.0021, 'x', sx, sx * 0.025, 0.036, z)
    rail_c(G, 0, 0.0125, -0.52, -0.625, side='B', mat=T)
    bipod_folded(G, -0.585, 0.0115, 0.15, spread=0.017)
    low = [(0.092, 0.030), (-0.172, 0.030), (-0.172, 0.008), (-0.152, -0.028), (-0.064, -0.028), (-0.058, -0.004), (0.092, -0.004)]
    lw = G.prism(low, 0.054, 0, F, bev=0.0018, seg=2, name='lower')
    mw = G.prism([(-0.155, -0.014), (-0.169, -0.034), (-0.060, -0.034), (-0.064, -0.014)], 0.058, 0, F, bev=0.0014, name='mwlip')
    for ob in (lw, mw):
        hcut(G, ob, G.cutter(G.box, 0.036, 0.06, 0.084, 0, -0.012, -0.11))
    G.prism([(-0.062, -0.007), (-0.049, -0.007), (-0.047, -0.018), (-0.06, -0.02)], 0.034, 0, 'c_anod', bev=0.0008, name='magrel')
    for sx in (-1, 1):
        pin(G, sx * 0.027, 0.012, 0.05, 0.0026, 'c_steel'); pin(G, sx * 0.027, 0.012, -0.03, 0.0022, 'c_steel')
    trigger_hd(G, -0.044, 0.03, -0.004, 0.026, mat=F, trig_z=-0.006, w=0.012, flat=True)
    tac_grip(G, (-0.002, 0.07), 0.28)
    G.lathe([(0.0146, -0.192), (0.0146, -0.25), (0.0135, -0.505)], 0, BY, 28, 'c_nitride', bev=0.0004, name='shank')
    to_part(G, barrel_hd(G, BY, -0.5, -0.79, 0.0135, 0.0128, mat='c_nitride', fl=6, taper=0.06, crown=False), 'barrel', (0, BY, -0.635))
    to_part(G, brake_hd(G, -0.788, -0.87, 0.0195, BY, 'block', mat=T, w=0.046, ports=2), 'mdev', (0, BY, -0.788))
    bolt_hd(G, BY, knob='tac', kr=0.0125, kl=0.027, kp=(0.0615, BY - 0.016, 0.084), knob_mat='c_poly', shroud=(0.080, 0.110))
    # folding stock (stock part from z 0.091)
    G.extrude(chamfer_rect(0.046, 0.052, 0.007, 0, 0.044), 0.091, 0.117, T, 'stock', bev=0.0012, name='hinge')
    G.cyl(0.0052, 0.058, 0.0238, 0.044, 0.104, 'y', 16, 'c_steel', 'stock', bev=0.0005)
    for yy in (0.017, 0.071):
        G.cyl(0.0066, 0.004, 0.0238, yy, 0.104, 'y', 16, T, 'stock', bev=0.0004)
    st = [(0.117, 0.068), (0.335, 0.068), (0.342, 0.062), (0.342, -0.054), (0.33, -0.06), (0.25, -0.056), (0.19, -0.02), (0.117, 0.0)]
    sb = G.prism(st, 0.040, 0, F, 'stock', bev=0.0032, seg=3, name='stock')
    cutall(G, sb, [G.cutter(G.prism, [(0.137, 0.050), (0.232, 0.052), (0.232, -0.022), (0.19, -0.006), (0.137, 0.014)], 0.06, 0, 'poly'),
                   G.cutter(G.prism, [(0.262, 0.030), (0.318, 0.031), (0.318, -0.030), (0.266, -0.038)], 0.06, 0, 'poly')])
    for sx in (-1, 1):
        capscrew(G, 0.0024, 'x', sx, sx * 0.020, 0.058, 0.13, part='stock')
    G.loftz([(0.196, rrect(0.028, 0.010, 0.004, 3, 0, 0.0775)), (0.204, rrect(0.034, 0.018, 0.008, 3, 0, 0.0785)), (0.318, rrect(0.034, 0.018, 0.008, 3, 0, 0.0785)),
             (0.326, rrect(0.028, 0.010, 0.004, 3, 0, 0.0775))], 'c_poly', 'stock', name='cheek', sharp=50)['bev'] = 0.0012
    for z in (0.215, 0.305):
        G.cyl(0.0040, 0.014, 0, 0.0685, z, 'y', 12, 'c_bright', 'stock', bev=0.0)
    knurl(G, 0.0072, 0.008, 'x', 1, 0.0198, 0.040, 0.262, n=14, depth=0.0006, mat='c_anod', part='stock', cap=0.0008)
    for i in range(2):
        z = 0.342 + i * 0.0045
        G.prism([(z, 0.0705), (z + 0.004, 0.0705), (z + 0.004, -0.058), (z, -0.061)], 0.043, 0, 'c_poly' if i == 0 else T, 'stock', bev=0.0006, seg=1, name='spacer')
    butt_pad(G, 0.351, 0.073, -0.061, 0.045, t=0.016, vents=4)
    rail_c(G, 0, -0.055, 0.265, 0.325, w=0.018, side='B', part='stock', mat=T)
    mag_box(G, -0.11, 0.007, -0.044, depth=0.076, width=0.028, mat='c_steel', floor_mat='c_poly')
    G.pivot('mag', 0, 0.0, -0.11)
    scope_hd(G, 0.138, -0.32, 0.105, [-0.155, 0.02], 0.075, rt=0.021, ro=0.037, re=0.028, shade=0.035)
    G.empty('muzzle', 0, BY, -0.87)
    G.empty('sight_anchor', 0, 0.138, -0.07)
    G.empty('eject', 0.03, 0.06, 0.0)
    return G


def sniper_mk22():
    """MK22-pattern multi-role sniper (氷雨 variant), white cerakote: angular monolithic upper with milled flutes, long
    octagonal M-LOK handguard under a full-length black rail, left accessory rail; white lower with flared well; black
    textured grip; folding skeleton stock with a two-post adjustable cheek riser and LOP spacers; fluted barrel running
    back into the handguard; two-chamber brake; tactical bolt knob; tactical scope."""
    G = Gun('sniper_mk22')
    BY, W, K = 0.05, 'c_white', 'c_anod'
    chassis_upper(G, BY, 0.09, -0.18, 0.048, 0.0668, 0.028, W)
    rail_c(G, 0, 0.075, 0.088, -0.6, mat=K)
    mlok_c(G, -0.186, -0.6, BY, 0.026, 0.0700, 0.0115, W, pitch=0.064)
    G.extrude(chamfer_rect(0.055, 0.060, 0.012, 0, 0.041), -0.176, -0.188, W, bev=0.001, name='collar')
    for sx in (-1, 1):
        capscrew(G, 0.0021, 'x', sx, sx * 0.0262, 0.030, -0.196)
        for z in (0.06, -0.10):
            capscrew(G, 0.0021, 'x', sx, sx * 0.024, 0.036, z)
    rail_c(G, -0.026, 0.036, -0.38, -0.44, side='L', mat=K)
    low = [(0.09, 0.028), (-0.18, 0.028), (-0.18, 0.006), (-0.137, -0.03), (-0.066, -0.03), (-0.06, 0.0), (0.09, 0.0)]
    lw = G.prism(low, 0.050, 0, W, bev=0.0018, seg=2, name='lower')
    mw = G.prism([(-0.140, -0.016), (-0.152, -0.031), (-0.060, -0.031), (-0.064, -0.016)], 0.054, 0, W, bev=0.0014, name='mwlip')
    for ob in (lw, mw):
        hcut(G, ob, G.cutter(G.box, 0.032, 0.06, 0.08, 0, -0.012, -0.1))
    G.prism([(-0.062, -0.004), (-0.050, -0.004), (-0.048, -0.016), (-0.06, -0.018)], 0.032, 0, K, bev=0.0008, name='magrel')
    for sx in (-1, 1):
        pin(G, sx * 0.025, 0.014, 0.05, 0.0026, 'c_steel'); pin(G, sx * 0.025, 0.014, -0.03, 0.0022, 'c_steel')
    trigger_hd(G, -0.042, 0.03, 0.0, 0.026, mat=W, trig_z=-0.005, w=0.012, flat=True, trig_mat='c_nitride')
    tac_grip(G, (0.002, 0.07), 0.30)
    to_part(G, barrel_hd(G, BY, -0.17, -0.79, 0.0142, 0.0122, mat='c_nitride', fl=6, taper=0.12, crown=False), 'barrel', (0, BY, -0.6))
    to_part(G, brake_hd(G, -0.788, -0.866, 0.0165, BY, 'tank', mat='c_nitride'), 'mdev', (0, BY, -0.788))
    bolt_hd(G, BY, knob='tac', kr=0.0118, kl=0.026, kp=(0.0600, BY - 0.0145, 0.083), knob_mat='c_poly', shroud=(0.080, 0.110))
    # folding skeleton stock (from z 0.089)
    G.extrude(chamfer_rect(0.040, 0.050, 0.007, 0, 0.040), 0.089, 0.111, W, 'stock', bev=0.0012, name='hinge')
    G.cyl(0.0048, 0.054, -0.021, 0.040, 0.100, 'y', 16, 'c_steel', 'stock', bev=0.0005)
    sk = [(0.111, 0.065), (0.335, 0.066), (0.338, 0.058), (0.338, -0.05), (0.322, -0.056), (0.24, -0.04), (0.111, 0.015)]
    sb = G.prism(sk, 0.030, 0, W, 'stock', bev=0.0028, seg=3, name='skel')
    cutall(G, sb, [G.cutter(G.prism, [(0.131, 0.052), (0.226, 0.053), (0.226, 0.005), (0.142, 0.024)], 0.05, 0, 'poly'),
                   G.cutter(G.prism, [(0.238, 0.053), (0.312, 0.053), (0.312, -0.036), (0.252, -0.026), (0.238, -0.010)], 0.05, 0, 'poly')])
    G.loftz([(0.186, rrect(0.026, 0.010, 0.004, 3, 0, 0.0855)), (0.194, rrect(0.032, 0.018, 0.008, 3, 0, 0.0865)), (0.296, rrect(0.032, 0.018, 0.008, 3, 0, 0.0865)),
             (0.304, rrect(0.026, 0.010, 0.004, 3, 0, 0.0855))], 'c_poly', 'stock', name='cheek', sharp=50)['bev'] = 0.0012
    for z in (0.205, 0.285):
        G.cyl(0.0040, 0.016, 0, 0.074, z, 'y', 12, 'c_bright', 'stock', bev=0.0)
    knurl(G, 0.0066, 0.008, 'x', 1, 0.015, 0.058, 0.245, n=14, depth=0.0006, mat=K, part='stock', cap=0.0008)
    G.prism([(0.338, 0.0665), (0.342, 0.0665), (0.342, -0.0545), (0.338, -0.0565)], 0.040, 0, 'c_poly', 'stock', bev=0.0006, seg=1, name='spacer')
    butt_pad(G, 0.342, 0.068, -0.056, 0.042, t=0.014, vents=6)
    mag_box(G, -0.1, 0.008, -0.038, depth=0.074, width=0.028, mat='c_steel', floor_mat='c_poly')
    G.pivot('mag', 0, 0.0, -0.1)
    scope_hd(G, 0.135, -0.276, 0.108, [-0.13, 0.02], 0.075, rt=0.021, ro=0.033, re=0.027, shade=0.03)
    G.empty('muzzle', 0, BY, -0.866)
    G.empty('sight_anchor', 0, 0.135, -0.07)
    G.empty('eject', 0.03, 0.06, 0.0)
    return G


# ================================================================== shotgun pieces
def arch(w, y0, ys, ytop, n=8, c=0.002):
    """Flat-sided receiver cross-section (x, y) with an elliptic arched top and chamfered bottom corners."""
    pts = [(-w / 2 + c, y0), (w / 2 - c, y0), (w / 2, y0 + c)]
    pts += [(w / 2 * math.cos(PI * k / (2 * n)), ys + (ytop - ys) * math.sin(PI * k / (2 * n))) for k in range(2 * n + 1)]
    return pts + [(-w / 2, y0 + c)]


def receiver_shape(G, sec, prof, z0, z1, mat, bev=0.0012, name='receiver', part='body', w=0.2):
    """Receiver = cross-section (x, y) extruded along z, intersected with a side profile (z, y)."""
    ob = G.extrude(sec, z0, z1, mat, part, bev=bev, name=name)
    G.intersect(ob, G.cutter(G.prism, prof, w, 0, mat))
    ob['bev'] = bev
    return ob


def flat_plate(G, pts_xz, y0, y1, mat, part='body', bev=0.0006, name='plate'):
    """Flat part lying in the x-z plane (outline pts_xz), from y0 to y1."""
    ob = G.loft([[(x, y0, z) for x, z in pts_xz], [(x, y1, z) for x, z in pts_xz]], mat, part, name=name, sharp=35)
    ob['bev'] = bev; ob['seg'] = 2
    return ob


def ring_cutters(G, zs, y, r_in, r_out=0.05, width=0.0035, seg=24):
    """Joined annular cutters (circumferential grooves) at the given z positions."""
    cs = [G.cutter(G.lathe, [(r_in, z + width / 2), (r_out, z + width / 2), (r_out, z - width / 2), (r_in, z - width / 2)], 0, y, seg, 'poly', closed=True) for z in zs]
    return G.join_cutters(cs)


def tube_mag(G, y, z0, z1, r=0.0124, cap=0.033, mat='c_park', cap_mat='c_steel', part='body'):
    """Tube magazine with a knurled end cap (cap from z1 forward)."""
    G.lathe([(r, z0), (r, z1 + 0.001)], 0, y, 28, mat, part, bev=0.0, name='magtube', sharp=30)
    prof = [(0.0, z1 + 0.002), (r + 0.0012, z1 + 0.002), (r + 0.0012, z1 - 0.002)]
    for i in range(8):
        prof.append((r + (0.0016 if i % 2 else 0.0008), z1 - 0.004 - i * (cap - 0.012) / 7))
    prof += [(r + 0.0004, z1 - cap + 0.004), (r - 0.002, z1 - cap), (0.0, z1 - cap)]
    G.lathe(prof, 0, y, 28, cap_mat, part, bev=0.0, name='magcap', sharp=50)


def shotgun_barrel(G, BY, z0, z1, r0, r1, mat='c_park', part='body', bore=0.0092, cone=0.06, seg=32, r_ext=None):
    """Smoothbore barrel: receiver extension ring, forcing-cone taper, recessed muzzle bore."""
    re_ = r_ext or r0 + 0.0012
    prof = [(0.0, z0), (re_, z0), (re_, z0 - 0.04), (r0, z0 - 0.046), (r0, z0 - 0.046 - cone * 0.3), (r1, z0 - 0.046 - cone), (r1, z1 + 0.004), (r1 - 0.0008, z1),
            (bore + 0.0005, z1), (bore, z1 + 0.004), (0.0, z1 + 0.004)]
    return G.lathe(prof, 0, BY, seg, mat, part, bev=0.0004, name='barrel', sharp=30)


def ghost_ring(G, z, rail_top, y_line, part='sight', mat='c_anod', ring=0.0062, wings=0.0105, wing_top=None):
    """Protected ghost-ring rear sight on a rail clamp: aperture on a stem, two wings, windage drum."""
    wing_top = wing_top or y_line + 0.010
    G.extrude(chamfer_rect(0.0255, 0.0075, 0.002, 0, rail_top + 0.0018), z + 0.008, z - 0.008, mat, part, bev=0.0008, name='grbase')
    for sx in (-1, 1):
        G.prism([(z + 0.0075, rail_top + 0.004), (z - 0.0075, rail_top + 0.004), (z - 0.0055, wing_top), (z + 0.0045, wing_top)], 0.0036, sx * wings, mat, part, bev=0.0006,
                seg=1, name='wing')
    G.box(0.0075, y_line - ring - rail_top - 0.004, 0.0045, 0, (y_line - ring + rail_top + 0.004) / 2, z, mat, part, bev=0.0005)
    G.lathe([(ring * 0.42, z + 0.0022), (ring, z + 0.0022), (ring, z - 0.0022), (ring * 0.42, z - 0.0022)], 0, y_line, 20, mat, part, bev=0.0003, closed=True, name='aperture')
    knurl(G, 0.0042, 0.004, 'x', 1, 0.0128, rail_top + 0.0055, z, n=12, depth=0.0005, mat='c_steel', part=part, cap=0.0006)


def front_blade(G, z, y_base, y_top, part='body', mat='c_park', ears=True, w=0.0034, ear_x=0.0088):
    """Front sight blade on a ramp base with protective ears."""
    G.extrude(chamfer_rect(0.017, y_top - y_base - 0.012 if y_top - y_base > 0.02 else 0.006, 0.002, 0, y_base + 0.003), z + 0.012, z - 0.012, mat, part, bev=0.0008, name='fbase')
    G.prism([(z + 0.006, y_base + 0.004), (z - 0.004, y_base + 0.004), (z - 0.003, y_top), (z + 0.0025, y_top)], w, 0, mat, part, bev=0.0003, seg=1, name='blade')
    G.box(w + 0.0002, 0.0012, 0.0012, 0, y_top - 0.0016, z + 0.0026, 'c_red', part, bev=0.0)
    if ears:
        for sx in (-1, 1):
            G.prism([(z + 0.010, y_base + 0.003), (z - 0.008, y_base + 0.003), (z - 0.005, y_top + 0.0015), (z + 0.005, y_top + 0.0015)], 0.0028, sx * ear_x, mat, part,
                    bev=0.0005, seg=1, name='ear')


def ribbed_forend(G, secs, zs_grooves, part, mat='c_poly', yc=0.03, chans=((0.03, 0.0128), (0.06, 0.0142)), r_in=0.0212, n=28):
    """Polymer forend loft with circumferential grip grooves and barrel / tube channels."""
    fe = loft_secs(G, secs, mat, part, name='forend', n=n, p=2.6, ptop=3.6)
    zmin, zmax = min(s[0] for s in secs), max(s[0] for s in secs)
    cuts = [ring_cutters(G, zs_grooves, yc, r_in)]
    for y, r in chans:
        cuts.append(G.cutter(G.cyl, r, zmax - zmin + 0.02, 0, y, (zmin + zmax) / 2, 'z', 28))
    cutall(G, fe, cuts)
    return fe


# ================================================================== M870 (shotgun)
def shotgun():
    """M870-pattern pump 12 ga: parkerised steel receiver with flat sides and an arched top (sighting groove), open
    ejection port over a bright bolt, bottom loading port with shell lifter, alloy trigger plate with crossbolt safety and
    action-release lever; vent-ribbed barrel with brass bead, tube magazine with a knurled cap and swivel, barrel hanger;
    synthetic stock lofted from real sections with textured wrist panels and a vented pad; ribbed synthetic pump with
    steel action bars."""
    G = Gun('shotgun')
    BY, K = 0.06, 'c_park'
    sec = arch(0.044, 0.010, 0.060, 0.0778, n=8)
    prof = [(0.064, 0.0115), (0.064, 0.074), (0.0615, 0.0779), (-0.1635, 0.0779), (-0.1712, 0.0742), (-0.1712, 0.0115)]
    rec = receiver_shape(G, sec, prof, 0.07, -0.18, K, bev=0.0012)
    cutall(G, rec, [G.cutter(G.box, 0.012, 0.024, 0.062, 0.0225, 0.0535, -0.076),                            # ejection port
                    G.cutter(G.box, 0.0275, 0.032, 0.080, 0, 0.011, -0.104),                                   # loading port
                    G.cutter(G.box, 0.0034, 0.0018, 0.21, 0, 0.0786, -0.055)])                                 # sighting groove
    bolt = G.box(0.0064, 0.0215, 0.060, 0.0172, 0.0535, -0.076, 'c_bright', bev=0.0005)
    hcut(G, bolt, G.cutter(G.box, 0.004, 0.0032, 0.07, 0.0205, 0.0535, -0.076))
    G.prism([(-0.066, 0.0255), (-0.140, 0.0238), (-0.1425, 0.0185), (-0.068, 0.0162)], 0.0236, 0, 'c_steel', bev=0.0005, name='lifter')
    for sx in (-1, 1):
        G.box(0.002, 0.004, 0.018, sx * 0.0128, 0.021, -0.072, 'c_steel', bev=0.0003)                         # shell latches
        pin(G, sx * 0.0222, 0.0245, 0.035, 0.0027, 'c_steel'); pin(G, sx * 0.0222, 0.0245, -0.035, 0.0027, 'c_steel')
    G.prism([(0.056, 0.0135), (-0.052, 0.0135), (-0.056, 0.0085), (0.052, 0.0085)], 0.030, 0, 'c_anod', bev=0.001, name='tplate')
    trigger_hd(G, -0.030, 0.032, 0.0095, 0.026, mat='c_anod', trig_z=0.0, w=0.0105, trig_mat=K)
    G.cyl(0.0036, 0.034, 0, 0.0035, 0.040, 'x', 14, K, bev=0.0004)                                            # crossbolt safety
    G.cyl(0.0038, 0.0022, -0.0168, 0.0035, 0.040, 'x', 14, 'c_red', bev=0.0)
    G.prism([(-0.037, 0.0085), (-0.027, 0.0085), (-0.0295, -0.0035), (-0.0375, -0.006)], 0.0032, -0.0072, K, bev=0.0005, seg=1, name='release')
    # barrel + vent rib + bead, tube, hanger
    shotgun_barrel(G, BY, -0.17, -0.656, 0.0137, 0.0131, mat=K, bore=0.0092)
    G.extrude(chamfer_rect(0.0078, 0.0026, 0.0006, 0, 0.0784), -0.178, -0.652, K, bev=0.0003, name='rib')
    for i in range(16):
        G.box(0.0036, 0.0058, 0.0042, 0, 0.0746, -0.19 - i * 0.03, K, bev=0.0)
    lathe_at(G, [(0.0, -0.002)] + [(0.0019 * math.sin(t), -0.0019 * math.cos(t)) for t in (0.6, 1.2, 1.9, 2.5)] + [(0.0, 0.0019)], 'z', 1, 0, 0.0813, -0.645, seg=12, mat='c_brass')
    G.cyl(0.0012, 0.0012, 0, 0.0802, -0.42, 'y', 8, 'c_steel', bev=0.0)
    tube_mag(G, 0.03, -0.17, -0.553, r=0.0124, cap=0.033, mat=K, cap_mat='c_steel')
    G.torus(0.0062, 0.0013, 0, 0.0115, -0.577, axis='x', seg=16, seg2=6, mat='c_steel')
    G.cyl(0.0026, 0.006, 0, 0.0158, -0.577, 'y', 8, 'c_steel', bev=0.0)
    hg = G.prism([(-0.526, 0.064), (-0.549, 0.064), (-0.550, 0.030), (-0.525, 0.030)], 0.0135, 0, K, bev=0.0014, seg=2, name='hanger')
    hcut(G, hg, G.cutter(G.cyl, 0.0125, 0.04, 0, 0.03, -0.537, 'z', 24))
    # synthetic stock: wrist on the body, butt on the stock part (joint z 0.138)
    front = [(0.0635, 0.0425, 0.0776, 0.0118), (0.074, 0.0405, 0.0765, 0.007), (0.092, 0.0372, 0.0742, -0.004), (0.114, 0.0360, 0.0728, -0.0135), (0.138, 0.0372, 0.0718, -0.0222)]
    back = [(0.138, 0.0372, 0.0718, -0.0222), (0.17, 0.0388, 0.0714, -0.0292), (0.24, 0.0412, 0.0708, -0.0428), (0.30, 0.0428, 0.0704, -0.0535), (0.338, 0.0436, 0.0702, -0.0606)]
    wf = loft_secs(G, front, 'c_poly', 'body', name='wrist', n=28, p=2.4, ptop=3.2)
    bt = loft_secs(G, back, 'c_poly', 'stock', name='butt', n=28, p=2.4, ptop=3.2)
    open_end(wf, 0.138, plug=0.002); open_end(bt, 0.138)
    loft_panel(G, front, [G.cutter(G.prism, point_panel(0.070, 0.136, -0.006, 0.058, 0.016), 0.1, 0, 'poly')], 'c_polytex', 'body', n=28, p=2.4, ptop=3.2)
    butt_pad(G, 0.338, 0.0702, -0.0606, 0.0436, t=0.019, vents=5)
    swivel(G, 0, -0.0505, 0.300, part='stock')
    # pump (pivot / travel as before)
    secs = [(-0.2275, 0.0405, 0.0472, 0.0128), (-0.2330, 0.0460, 0.0504, 0.0094), (-0.3000, 0.0466, 0.0505, 0.0091), (-0.3665, 0.0460, 0.0504, 0.0094), (-0.3720, 0.0405, 0.0472, 0.0128)]
    ribbed_forend(G, secs, [-0.243 - i * 0.0155 for i in range(8)], 'pump', mat='c_poly', yc=0.030, chans=((0.03, 0.0130), (0.06, 0.0142)))
    G.lathe([(0.0130, -0.2265), (0.0142, -0.2265), (0.0142, -0.3735), (0.0130, -0.3735)], 0, 0.03, 28, K, 'pump', bev=0.0, closed=True, name='sleeve')
    for sx in (-1, 1):
        G.box(0.0030, 0.0062, 0.118, sx * 0.0146, 0.030, -0.174, 'c_bright', 'pump', bev=0.0004)
    G.pivot('pump', 0, 0.035, -0.3)
    G.empty('muzzle', 0, BY, -0.66)
    G.empty('sight_anchor', 0, 0.082, -0.1)
    G.empty('eject', 0.03, 0.06, -0.06)
    return G


# ================================================================== side-by-side double (shotgun variant)
def shotgun_db():
    """Side-by-side boxlock 12 ga: case-coloured action (rounded bar, hinge knuckle, fences, top tang with a swept top
    lever and slide safety), polished blued barrels with a concave matted top rib and brass bead, blued long-tang guard
    with double triggers, dark walnut splinter forend with case-coloured iron and latch, lofted pistol-grip stock with
    checkering, grip cap and a rubber pad."""
    G = Gun('shotgun_db')
    BY, B, W, CC = 0.06, 'c_blued', 'c_walnutd', 'c_silver'
    case_colour(CC)
    X = 0.0118
    for sx in (-1, 1):
        G.lathe([(0.0, -0.064), (0.0127, -0.064), (0.0127, -0.118), (0.0121, -0.20), (0.0113, -0.40), (0.0108, -0.652), (0.0101, -0.656), (0.0089, -0.656), (0.0086, -0.652),
                 (0.0, -0.652)], sx * X, BY, 32, B, bev=0.0004, name='tube', sharp=30)
    rib = [(-0.0058, 0.0655), (0.0058, 0.0655), (0.0056, 0.0744), (0.0028, 0.0737), (0.0, 0.0735), (-0.0028, 0.0737), (-0.0056, 0.0744)]
    G.extrude(rib, -0.064, -0.652, B, bev=0.0003, name='toprib')
    G.extrude([(-0.0048, 0.0475), (0.0048, 0.0475), (0.0048, 0.0555), (-0.0048, 0.0555)], -0.20, -0.652, B, bev=0.0004, name='botrib')
    lathe_at(G, [(0.0, -0.0019)] + [(0.0019 * math.sin(t), -0.0019 * math.cos(t)) for t in (0.6, 1.2, 1.9, 2.5)] + [(0.0, 0.0019)], 'z', 1, 0, 0.0756, -0.645, seg=12, mat='c_brass')
    # action (case-coloured): side profile intersected with a rounded-bottom section
    act = [(0.052, 0.0668), (0.024, 0.0782), (-0.064, 0.0782), (-0.064, 0.0485), (-0.104, 0.0470)] + qb((-0.104, 0.047), (-0.122, 0.046), (-0.119, 0.030), 4)[1:] + \
          qb((-0.119, 0.030), (-0.115, 0.016), (-0.096, 0.0138), 3)[1:] + [(0.032, 0.0138), (0.052, 0.034)]
    ac = receiver_shape(G, ssec(0.047, 0.10, 0.0125, 28, 2.3, ptop=10.0), act, 0.06, -0.13, CC, bev=0.0012, name='action')
    for sx in (-1, 1):
        G.lathe([(0.0, -0.0455), (0.0082, -0.0485), (0.0124, -0.0555), (0.0136, -0.0615), (0.0136, -0.0645), (0.0, -0.0645)], sx * X, BY, 28, CC, bev=0.0004, name='fence')
        pin(G, sx * 0.0236, 0.031, -0.036, 0.0027, 'c_steel'); pin(G, sx * 0.0236, 0.05, 0.016, 0.0022, 'c_steel')
    G.cyl(0.0046, 0.0484, 0, 0.034, -0.108, 'x', 16, 'c_steel', bev=0.0003)                                    # hinge pin
    G.extrude(chamfer_rect(0.0155, 0.0042, 0.0012, 0, 0.0794), -0.006, 0.072, CC, bev=0.0006, name='tang')
    flat_plate(G, [(-0.0045, 0.006), (0.0, 0.0015), (0.0055, 0.004), (0.0175, 0.022), (0.0215, 0.034), (0.0175, 0.038), (0.0115, 0.031), (0.0, 0.017), (-0.0045, 0.013)],
               0.0812, 0.0852, B, name='toplever')
    G.cyl(0.0058, 0.0042, 0, 0.0832, 0.0082, 'y', 16, B, bev=0.0004)
    sf = G.box(0.0062, 0.0036, 0.0125, 0, 0.0828, 0.050, B, bev=0.0006)
    hcut(G, sf, G.join_cutters([G.cutter(G.box, 0.01, 0.0012, 0.0012, 0, 0.0846, 0.046 + i * 0.0026) for i in range(4)]))
    # guard + double triggers
    trigger_hd(G, -0.046, 0.030, 0.0145, 0.0275, mat=B, trig_z=-0.025, w=0.0095, trig_mat='c_bright')
    bl = qb((-0.009, 0.0145), (-0.0135, 0.004), (-0.0085, -0.0045), 5) + qb((-0.005, -0.0048), (-0.0102, 0.004), (-0.0055, 0.0145), 5)
    G.prism(bl, 0.006, 0, 'c_bright', bev=0.0007, seg=2, name='trigger2')
    G.prism([(0.026, 0.0035), (0.034, 0.0072), (0.086, -0.0185), (0.084, -0.0228), (0.030, -0.0012)], 0.0088, 0, B, bev=0.0008, seg=2, name='guardtang')
    # splinter forend + iron + latch
    fsec = [(-0.0748, 0.0455, 0.0585, 0.0322), (-0.086, 0.0482, 0.0592, 0.0298), (-0.20, 0.0478, 0.0588, 0.0302), (-0.30, 0.0468, 0.0580, 0.0312), (-0.338, 0.0440, 0.0568, 0.0335),
            (-0.350, 0.0372, 0.0540, 0.0385)]
    fo = loft_secs(G, fsec, W, 'body', name='forend', n=28, p=2.2, ptop=5.0)
    cutall(G, fo, [G.cutter(G.cyl, 0.0124, 0.30, sx * X, BY, -0.21, 'z', 28) for sx in (-1, 1)])
    loft_panel(G, fsec[1:4], [G.cutter(G.prism, point_panel(-0.29, -0.11, 0.031, 0.056, 0.03), 0.1, 0, 'poly')], 'c_check', 'body', n=28, p=2.2, ptop=5.0)
    G.extrude(chamfer_rect(0.026, 0.0036, 0.0012, 0, 0.0306), -0.0752, -0.142, CC, bev=0.0006, name='iron')
    G.box(0.0075, 0.0034, 0.020, 0, 0.0298, -0.205, 'c_steel', bev=0.0006)
    # stock: wrist + grip on the body, butt on the stock part (joint z 0.15)
    front = [(0.050, 0.0405, 0.0676, 0.0215), (0.072, 0.0352, 0.0665, 0.0045), (0.100, 0.0328, 0.0656, -0.012), (0.128, 0.0338, 0.0652, -0.028), (0.150, 0.0358, 0.0652, -0.040)]
    back = [(0.150, 0.0358, 0.0652, -0.040), (0.20, 0.0392, 0.0660, -0.0505), (0.27, 0.0422, 0.0662, -0.0605), (0.353, 0.0458, 0.0660, -0.0718)]
    open_end(loft_secs(G, front, W, 'body', name='wrist', n=28, p=2.3, ptop=3.0), 0.150, plug=0.002)
    open_end(loft_secs(G, back, W, 'stock', name='butt', n=28, p=2.3, ptop=3.0), 0.150)
    P, TILT = (0.002, 0.078), 0.58
    st = [(-0.010, 0.0160, 0.0178, 0.0318), (0.012, 0.0168, 0.0185, 0.0326), (0.034, 0.0168, 0.0186, 0.0322), (0.052, 0.0160, 0.0178, 0.0312), (0.064, 0.0150, 0.0166, 0.0298)]
    grip_loft(G, P, TILT, st, W, 'body', n=24, p=2.3)
    grip_loft(G, P, TILT, [(0.0638, 0.0151, 0.0167, 0.0299), (0.0700, 0.0146, 0.0161, 0.0290), (0.0712, 0.0134, 0.0149, 0.0274)], 'c_steel', 'body', n=24, p=2.3, name='gcap')
    side = G.cutter(G.prism, [(P[1] + 0.001 + u, P[0] - 0.034 + v) for u, v in point_panel(-0.015, 0.015, -0.022, 0.022, 0.011)], 0.08, 0, 'poly')
    grip_panels(G, P, TILT, st, [side], 'c_check', 'body', n=24, p=2.3)
    butt_pad(G, 0.353, 0.0660, -0.0718, 0.0458, t=0.019, vents=0)
    G.empty('muzzle', 0, BY, -0.66)
    G.empty('sight_anchor', 0, 0.079, -0.1)
    G.empty('eject', 0.03, 0.06, -0.06)
    return G


# ================================================================== M1014 (shotgun variant)
def shotgun_m1014():
    """M1014-pattern semi-auto 12 ga: black anodised receiver (flat sides, rounded top) with a full rail and a protected
    ghost-ring rear, oversized bright cocking handle, bolt release, loading port with lifter; alloy trigger group with
    crossbolt safety; lofted textured grip; parkerised barrel with a protected front blade; tube magazine with a knurled
    extension cap and barrel clamp with sling loop; ribbed polymer forend; telescoping stock with a raised comb on a
    receiver tube, castle nut and end plate."""
    G = Gun('shotgun_m1014')
    BY, A, K = 0.06, 'c_anod', 'c_park'
    sec = arch(0.043, 0.010, 0.060, 0.0705, n=6, c=0.0025)
    prof = [(0.0645, 0.0115), (0.0645, 0.0645), (0.0585, 0.0706), (-0.1675, 0.0706), (-0.1745, 0.0635), (-0.1745, 0.0205), (-0.1645, 0.0115)]
    rec = receiver_shape(G, sec, prof, 0.07, -0.18, A, bev=0.0012)
    cutall(G, rec, [G.cutter(G.box, 0.012, 0.021, 0.060, 0.0218, 0.0505, -0.075), G.cutter(G.box, 0.0272, 0.032, 0.080, 0, 0.011, -0.104)])
    for sx in (-1, 1):
        hcut(G, rec, G.cutter(G.prism, [(-0.02 + u, 0.034 + v) for u, v in rrect(0.20, 0.0035, 0.0017, 3)], 0.003, sx * 0.0215, 'poly'))
        pin(G, sx * 0.0217, 0.0245, 0.036, 0.0027, 'c_steel'); pin(G, sx * 0.0217, 0.0245, -0.036, 0.0027, 'c_steel')
    G.box(0.0062, 0.019, 0.058, 0.0172, 0.0505, -0.075, 'c_bright', bev=0.0005)
    lathe_at(G, [(0.0, 0.0), (0.0058, 0.0), (0.0058, 0.010), (0.0076, 0.0125), (0.0076, 0.0205), (0.0064, 0.0235), (0.0, 0.0235)], 'x', 1, 0.0205, 0.0505, -0.062, seg=20,
             mat='c_bright', name='cockhandle')
    G.prism([(-0.066, 0.0255), (-0.140, 0.0238), (-0.1425, 0.0185), (-0.068, 0.0162)], 0.0236, 0, 'c_steel', bev=0.0005, name='lifter')
    G.prism([(-0.048, 0.030), (-0.036, 0.030), (-0.036, 0.022), (-0.048, 0.022)], 0.0032, 0.0225, 'c_steel', bev=0.0006, seg=1, name='boltrel')
    rail_c(G, 0, 0.078, 0.058, -0.164, mat=A)
    ghost_ring(G, 0.034, 0.078, 0.097, part='sight', mat=A, ring=0.0062, wings=0.0105, wing_top=0.107)
    G.prism([(0.056, 0.0135), (-0.054, 0.0135), (-0.058, 0.0085), (0.052, 0.0085)], 0.032, 0, A, bev=0.001, name='tplate')
    trigger_hd(G, -0.036, 0.031, 0.0095, 0.027, mat=A, trig_z=-0.003, w=0.0115, trig_mat=K)
    G.cyl(0.0036, 0.036, 0, 0.003, 0.037, 'x', 14, K, bev=0.0004)
    G.cyl(0.0038, 0.0022, -0.0178, 0.003, 0.037, 'x', 14, 'c_red', bev=0.0)
    tac_grip(G, (0.012, 0.045), 0.32)
    shotgun_barrel(G, BY, -0.17, -0.622, 0.0136, 0.0130, mat=K, bore=0.0094)
    front_blade(G, -0.600, 0.0705, 0.097, part='body', mat=K, ears=True, ear_x=0.0090)
    tube_mag(G, 0.03, -0.17, -0.548, r=0.0128, cap=0.030, mat=K, cap_mat='c_steel')
    cl = G.extrude(rrect(0.032, 0.052, 0.013, 4, 0, 0.045), -0.518, -0.536, A, bev=0.001, name='clamp')
    cutall(G, cl, [G.cutter(G.cyl, 0.0131, 0.04, 0, 0.06, -0.527, 'z', 28), G.cutter(G.cyl, 0.0129, 0.04, 0, 0.03, -0.527, 'z', 28)])
    capscrew(G, 0.0024, 'x', 1, 0.016, 0.045, -0.527)
    G.torus(0.0064, 0.0014, 0, 0.0115, -0.527, axis='x', seg=16, seg2=6, mat='c_steel')
    secs = [(-0.176, 0.0450, 0.0570, 0.0130), (-0.182, 0.0500, 0.0590, 0.0100), (-0.300, 0.0500, 0.0590, 0.0098), (-0.414, 0.0490, 0.0585, 0.0105), (-0.420, 0.0440, 0.0560, 0.0140)]
    ribbed_forend(G, secs, [-0.215 - i * 0.022 for i in range(9)], 'body', mat='c_poly', yc=0.034, chans=((0.03, 0.0134), (0.06, 0.0144)), r_in=0.0238)
    # telescoping stock on a receiver tube (stock part from z 0.061)
    G.box(0.036, 0.030, 0.004, 0, 0.050, 0.063, A, 'stock', bev=0.0008, chamfer=0.004)
    cn = G.lathe([(0.0, 0.065), (0.0168, 0.065), (0.0168, 0.073), (0.0, 0.073)], 0, 0.056, 24, K, 'stock', bev=0.0004, name='castle')
    cs = []
    for i in range(6):
        c = G.cutter(G.box, 0.0045, 0.006, 0.005, 0, 0.0168, 0.0725)
        _xform_three(c, rot=(0, 0, i * PI / 3), pivot=(0, 0, 0)); _xform_three(c, loc=(0, 0.056, 0))
        cs.append(c)
    hcut(G, cn, G.join_cutters(cs))
    G.lathe([(0.0, 0.073), (0.0145, 0.073), (0.0145, 0.24), (0.0, 0.24)], 0, 0.056, 28, A, 'stock', bev=0.0006, name='tube')
    st = [(0.118, 0.0765), (0.170, 0.0905), (0.322, 0.0925), (0.333, 0.084), (0.333, -0.040), (0.318, -0.046), (0.200, 0.010), (0.118, 0.034)]
    sb = G.prism(st, 0.0400, 0, 'c_poly', 'stock', bev=0.0032, seg=3, name='stock')
    cutall(G, sb, [G.cutter(G.prism, [(0.224, 0.028), (0.308, 0.030), (0.308, -0.026)], 0.06, 0, 'poly'),
                   G.join_cutters([G.cutter(G.prism, [(0.135 + u, 0.056 + v) for u, v in rrect(0.17, 0.020, 0.008, 3)], 0.003, sx * 0.020, 'poly') for sx in (-1, 1)])])
    for sx in (-1, 1):
        proud(G, [(0.18, 0.084), (0.31, 0.086), (0.31, 0.066), (0.18, 0.068)], sx * 0.0195, mat='c_polytex', part='stock')
    butt_pad(G, 0.333, 0.0925, -0.046, 0.040, t=0.015, vents=6)
    G.prism([(0.118, 0.034), (0.150, 0.0275), (0.152, 0.0235), (0.120, 0.029)], 0.010, 0, 'c_poly', 'stock', bev=0.0012, name='latch')
    G.empty('muzzle', 0, BY, -0.625)
    G.empty('sight_anchor', 0, 0.097, -0.1)
    G.empty('eject', 0.03, 0.06, -0.07)
    return G


# ================================================================== autoshot pieces
def rivet(G, x, y, z, r=0.0019, part='body', mat='c_steel'):
    s = 1 if x >= 0 else -1
    return lathe_at(G, [(0.0, -0.0004), (r, -0.0004), (r * 0.9, 0.0004), (r * 0.5, 0.0009), (0.0, 0.001)], 'x', s, x, y, z, seg=8, mat=mat, part=part, name='rivet')


def box_mag(G, zf, zb, y_top, length, curve, width, mat, part='mag', ribs=4, floor_mat=None, hull='c_red', lug=True):
    """Single-stack 12 ga box magazine: swept body, raised side panels with ribs, floor plate, top shell, front lug."""
    yb = y_top - length
    N = 12
    fr = qb((zf, y_top), (zf, y_top - length * 0.55), (zf - curve, yb), N)
    bk = qb((zb, y_top), (zb, y_top - length * 0.6), (zb - curve, yb), N)
    G.prism(fr + bk[::-1], width, 0, mat, part, bev=0.0016, seg=2, name='mag')
    mid = [((fr[i][0] + bk[i][0]) / 2) for i in range(N + 1)]
    i0, i1 = 2, N - 1
    panel = [(fr[i][0] + (mid[i] - fr[i][0]) * 0.16, fr[i][1]) for i in range(i0, i1 + 1)] + [(bk[i][0] + (mid[i] - bk[i][0]) * 0.16, bk[i][1]) for i in range(i1, i0 - 1, -1)]
    for sx in (-1, 1):
        G.prism(panel, 0.0016, sx * (width / 2 + 0.0004), mat, part, bev=0.0005, seg=1, name='side')
        for k in range(ribs):
            i = i0 + 1 + k * (i1 - i0 - 2) // max(1, ribs - 1)
            y = fr[i][1]
            G.box(0.0012, 0.0028, abs(bk[i][0] - fr[i][0]) * 0.56, sx * (width / 2 + 0.0016), y, mid[i], mat, part, bev=0.0004)
    G.prism([(zf - curve - 0.004, yb + 0.006), (zf - curve - 0.005, yb - 0.004), (zb - curve + 0.004, yb - 0.004), (zb - curve + 0.0045, yb + 0.006)], width + 0.004, 0,
            floor_mat or mat, part, bev=0.0016, seg=2, name='floor')
    shell(G, 0, y_top + 0.0005, zb - 0.006, 'z', -1, hull=hull, part=part, r=0.0094, L=min(0.064, abs(zb - zf) - 0.006))
    if lug:
        G.box(0.014, 0.008, 0.008, 0, y_top - 0.002, zf - 0.003, 'c_steel', part, bev=0.0008)


# ================================================================== Saiga-12 (autoshot)
def autoshot():
    """Saiga-12-pattern AK 12 ga: stamped receiver with rivets, magazine-well dimples and selector stops, railed dust
    cover, rear sight block with a tangent leaf, big AK safety lever, charging handle on the carrier, gas block with gas
    tube, polymer upper / lower handguards on retainers, front sight block with a hooded post; ribbed AK grip; polymer
    stock with a steel tang; 8-rd polymer box magazine with a red top shell."""
    G = Gun('autoshot')
    BY, K, P_ = 0.06, 'c_park', 'c_poly'
    rec = G.extrude(chamfer_rect(0.044, 0.050, 0.004, 0, 0.037), 0.075, -0.17, K, bev=0.001, name='rec')
    cuts = [G.cutter(G.box, 0.012, 0.016, 0.070, 0.022, 0.054, -0.080), G.cutter(G.box, 0.030, 0.040, 0.074, 0, 0.0, -0.13)]
    for sx in (-1, 1):
        cuts.append(G.cutter(G.prism, [(-0.13 + u, 0.040 + v) for u, v in rrect(0.05, 0.010, 0.004, 3)], 0.0024, sx * 0.022, 'poly'))   # magwell dimples
    cutall(G, rec, cuts)
    for sx in (-1, 1):
        for z, y in ((-0.152, 0.022), (-0.162, 0.022), (-0.152, 0.052), (0.058, 0.022), (0.066, 0.022), (0.058, 0.052), (-0.04, 0.016), (0.02, 0.016)):
            rivet(G, sx * 0.0222, y, z)
        pin(G, sx * 0.0222, 0.030, -0.012, 0.0024, 'c_steel'); pin(G, sx * 0.0222, 0.030, 0.008, 0.0024, 'c_steel')
    G.box(0.0045, 0.0145, 0.066, 0.0185, 0.054, -0.080, 'c_bright', bev=0.0005)                                  # bolt carrier
    G.extrude(arch(0.0445, 0.0605, 0.066, 0.0792, n=8, c=0.001), 0.072, -0.135, K, bev=0.0008, name='cover')
    rail_c(G, 0, 0.09, 0.06, -0.125, w=0.020, mat=K)
    G.cyl(0.0042, 0.006, 0, 0.066, 0.076, 'z', 14, 'c_steel', bev=0.0003)
    G.prism([(-0.135, 0.062), (-0.176, 0.062), (-0.176, 0.0775), (-0.162, 0.0845), (-0.135, 0.0845)], 0.030, 0, K, bev=0.0012, name='rsb')
    leaf = G.prism([(-0.131, 0.0845), (-0.176, 0.0845), (-0.176, 0.1012), (-0.172, 0.1042), (-0.134, 0.0885)], 0.018, 0, K, 'sight', bev=0.0006, seg=1, name='leaf')
    hcut(G, leaf, G.cutter(G.box, 0.0032, 0.006, 0.01, 0, 0.1045, -0.174))
    G.box(0.024, 0.0062, 0.010, 0, 0.0875, -0.150, 'c_steel', 'sight', bev=0.0008)
    G.box(0.005, 0.0045, 0.008, 0.0145, 0.0875, -0.150, 'c_steel', 'sight', bev=0.0006)
    # safety lever (right) + charging handle
    G.prism([(0.072, 0.0525), (-0.078, 0.0605), (-0.086, 0.0555), (-0.084, 0.050), (-0.060, 0.0445), (0.070, 0.0465)], 0.0022, 0.0234, K, bev=0.0005, seg=1, name='safety')
    G.box(0.005, 0.010, 0.016, 0.0248, 0.0415, 0.066, K, bev=0.0008)
    for i in range(3):
        G.box(0.0012, 0.0024, 0.0035, 0.0228, 0.040 - i * 0.006, -0.002 - i * 0.004, K, bev=0.0)                   # selector stops
    G.cyl(0.0034, 0.09, 0.0232, 0.058, -0.104, 'z', 12, 'c_bright', bev=0.0003)
    lathe_at(G, [(0.0, 0.0), (0.0052, 0.0), (0.0056, 0.006), (0.0050, 0.012), (0.0, 0.013)], 'x', 1, 0.0232, 0.058, -0.152, seg=14, mat='c_bright', name='chknob')
    # guard, paddle, grip
    trigger_hd(G, -0.075, 0.0, 0.0125, 0.022, mat=K, trig_z=-0.032, w=0.010, trig_mat=K)
    G.prism([(-0.083, 0.012), (-0.076, 0.012), (-0.080, -0.003), (-0.090, -0.0055), (-0.092, -0.001)], 0.016, 0, K, bev=0.0008, name='paddle')
    P, TILT = (0.014, 0.042), 0.36
    st = [(-0.006, 0.0170, 0.0165, 0.0255), (0.004, 0.0168, 0.0168, 0.0268), (0.030, 0.0168, 0.0178, 0.0280), (0.060, 0.0168, 0.0188, 0.0284), (0.084, 0.0168, 0.0190, 0.0280),
          (0.092, 0.0165, 0.0186, 0.0272)]
    grip_loft(G, P, TILT, st, P_, 'pgrip', n=24, p=2.6)
    side = G.cutter(G.prism, [(P[1] + 0.0 + u, P[0] - 0.05 + v) for u, v in rrect(0.026, 0.07, 0.006, 4)], 0.07, 0, 'poly')
    grip_panels(G, P, TILT, st, [side], 'c_polytex', 'pgrip', n=24, p=2.6)
    G.pivot('pgrip', 0, P[0], P[1])
    # barrel (part), gas tube, handguards, front sight block
    br = G.lathe([(0.0, -0.17), (0.0158, -0.17), (0.0158, -0.47), (0.0150, -0.48), (0.0150, -0.577), (0.0165, -0.579), (0.0165, -0.586), (0.0128, -0.588), (0.0105, -0.588),
                  (0.0102, -0.584), (0.0, -0.584)], 0, BY, 32, 'c_nitride', bev=0.0004, name='barrel', sharp=30)
    to_part(G, br, 'barrel', (0, BY, -0.372))
    G.lathe([(0.0092, -0.178), (0.0092, -0.452)], 0, 0.087, 20, K, bev=0.0, name='gastube')
    up = G.extrude(rrect(0.040, 0.024, 0.010, 4, 0, 0.0885), -0.196, -0.362, P_, bev=0.0015, name='uhg')
    hcut(G, up, G.join_cutters([G.cutter(G.cyl, 0.0042, 0.06, 0, 0.0885, -0.225 - i * 0.032, 'x', 12) for i in range(5)]))
    lsec = [(-0.190, 0.044, 0.068, 0.034), (-0.196, 0.050, 0.072, 0.030), (-0.364, 0.0475, 0.072, 0.032), (-0.370, 0.044, 0.069, 0.036)]
    lh = loft_secs(G, lsec, P_, 'body', name='lhg', n=28, p=2.6, ptop=6.0)
    cutall(G, lh, [G.cutter(G.cyl, 0.0176, 0.24, 0, BY, -0.28, 'z', 28),
                   G.join_cutters([G.cutter(G.box, 0.06, 0.0028, 0.010, 0, 0.040, -0.215 - i * 0.022) for i in range(7)])])
    for z0 in (-0.183, -0.366):
        G.lathe([(0.0158, z0), (0.0262, z0), (0.0262, z0 - 0.007), (0.0158, z0 - 0.007)], 0, BY + 0.003, 28, K, bev=0.0003, closed=True, name='retainer')
    G.prism([(-0.445, 0.044), (-0.480, 0.044), (-0.480, 0.0965), (-0.470, 0.1002), (-0.445, 0.0965)], 0.026, 0, K, bev=0.0012, name='gasblock')
    G.box(0.016, 0.010, 0.020, 0, 0.034, -0.462, K, bev=0.0008)
    fsb = G.prism([(-0.535, 0.0445), (-0.560, 0.0445), (-0.556, 0.082), (-0.540, 0.082)], 0.022, 0, K, bev=0.001, name='fsb')
    hcut(G, fsb, G.cutter(G.cyl, 0.0158, 0.05, 0, BY, -0.548, 'z', 24))
    G.lathe([(0.0019, 0.0), (0.0019, 0.022)], 0, 0, 10, 'c_steel', 'sight', 0.0, rot=(-PI / 2, 0, 0), pivot=(0, 0, 0), name='post')
    place(G.parts['sight'][-1], 0, 0.082, -0.548)
    for sx in (-1, 1):
        G.prism([(-0.541, 0.080), (-0.555, 0.080), (-0.553, 0.1045), (-0.543, 0.1045)], 0.0028, sx * 0.0085, K, 'sight', bev=0.0005, seg=1, name='ear')
    # stock (from z 0.075)
    G.box(0.040, 0.030, 0.020, 0, 0.050, 0.085, K, 'stock', bev=0.0015, chamfer=0.003)
    sk = [(0.090, 0.072), (0.316, 0.0625), (0.321, 0.059), (0.321, -0.055), (0.312, -0.0575)] + qb((0.312, -0.0575), (0.20, -0.032), (0.090, 0.030), 6)[1:]
    sb = G.prism(sk, 0.040, 0, P_, 'stock', bev=0.0034, seg=3, name='butt')
    hcut(G, sb, G.join_cutters([G.cutter(G.prism, [(0.14 + u, 0.040 + v) for u, v in rrect(0.15, 0.016, 0.006, 3)], 0.003, sx * 0.020, 'poly') for sx in (-1, 1)]))
    G.prism([(0.321, 0.064), (0.338, 0.064), (0.338, -0.057), (0.321, -0.059)], 0.044, 0, 'c_rubber', 'stock', bev=0.003, seg=2, name='pad')
    G.prism([(0.088, 0.064), (0.150, 0.061), (0.150, 0.057), (0.088, 0.059)], 0.012, 0, K, 'stock', bev=0.0006, name='tang')
    G.cyl(0.0035, 0.044, 0, -0.035, 0.29, 'x', 10, 'c_steel', 'stock', bev=0.0)
    box_mag(G, -0.165, -0.097, 0.014, 0.132, 0.016, 0.036, P_, ribs=4)
    G.pivot('mag', 0, 0.0, -0.13)
    G.empty('muzzle', 0, BY, -0.59)
    G.empty('sight_anchor', 0, 0.104, -0.07)
    G.empty('eject', 0.03, 0.06, -0.06)
    return G


# ================================================================== AA-12 (autoshot variant, 金剛)
def autoshot_aa12():
    """AA-12-pattern full-auto 12 ga: boxy OD-green receiver with ribbed sides, raised top rail with sight towers, vented
    barrel shroud, finger-grooved fore-grip, left charging handle in a slot, protected ghost-ring rear and hooded front
    post, big polymer guard and textured grip, in-line stock housing the recoil spring, 20-rd drum with ribbed covers,
    hubs and winding key."""
    G = Gun('autoshot_aa12')
    BY, O, K = 0.06, 'c_olive', 'c_poly'
    rec = G.extrude(chamfer_rect(0.050, 0.082, 0.008, 0, 0.041), 0.075, -0.26, O, bev=0.0014, name='rec')
    cuts = [G.cutter(G.box, 0.012, 0.020, 0.060, 0.025, 0.058, -0.060), G.cutter(G.box, 0.036, 0.040, 0.060, 0, -0.005, -0.13),
            G.cutter(G.box, 0.010, 0.0062, 0.12, -0.025, 0.065, -0.17)]
    for sx in (-1, 1):
        for i in range(5):
            cuts.append(G.cutter(G.prism, [(0.058 - i * 0.012 + u, 0.045 + v) for u, v in rrect(0.0055, 0.048, 0.0027, 3)], 0.003, sx * 0.025, 'poly'))
    cutall(G, rec, cuts)
    G.box(0.0045, 0.016, 0.055, 0.021, 0.058, -0.060, 'c_bright', bev=0.0005)
    for sx in (-1, 1):
        for z in (-0.02, -0.18, -0.24):
            capscrew(G, 0.0026, 'x', sx, sx * 0.0252, 0.012, z)
        pin(G, sx * 0.0252, 0.070, 0.050, 0.0026, 'c_steel')
    G.extrude(chamfer_rect(0.024, 0.0075, 0.002, 0, 0.0838), 0.072, -0.322, O, bev=0.0008, name='railbase')
    rail_c(G, 0, 0.091, 0.070, -0.320, mat='c_anod')
    G.box(0.010, 0.012, 0.030, -0.0305, 0.065, -0.160, K, bev=0.0014, chamfer=0.002)
    G.cyl(0.0032, 0.012, -0.026, 0.065, -0.160, 'x', 10, 'c_steel', bev=0.0)
    # barrel (part) in a vented shroud, fore-grip, side rail
    br = G.lathe([(0.0, -0.26), (0.0160, -0.26), (0.0160, -0.578), (0.0175, -0.580), (0.0175, -0.586), (0.0128, -0.588), (0.0105, -0.588), (0.0102, -0.584), (0.0, -0.584)],
                 0, BY, 32, 'c_nitride', bev=0.0004, name='barrel', sharp=30)
    to_part(G, br, 'barrel', (0, BY, -0.442))
    sh = G.extrude(chamfer_rect(0.046, 0.050, 0.010, 0, 0.055), -0.26, -0.44, O, bev=0.0012, name='shroud')
    cutall(G, sh, [G.cutter(G.cyl, 0.0175, 0.2, 0, BY, -0.35, 'z', 24),
                   G.join_cutters([G.cutter(G.prism, [(-0.29 - i * 0.03 + u, 0.058 + v) for u, v in rrect(0.022, 0.010, 0.0049, 3)], 0.06, 0, 'poly') for i in range(5)])])
    G.lathe([(0.0, -0.438), (0.0200, -0.438), (0.0200, -0.446), (0.0, -0.446)], 0, BY, 28, O, bev=0.0004, name='shroudcap')
    fg = G.extrude(chamfer_rect(0.050, 0.030, 0.008, 0, 0.018), -0.26, -0.43, K, bev=0.0014, name='fgrip')
    hcut(G, fg, G.join_cutters([G.cutter(G.cyl, 0.0055, 0.06, 0, 0.0005, -0.285 - i * 0.028, 'x', 14) for i in range(5)]))
    rail_c(G, -0.025, 0.030, -0.29, -0.35, side='L', mat='c_anod')
    G.prism([(-0.310, 0.091), (-0.330, 0.091), (-0.330, 0.096), (-0.310, 0.096)], 0.020, 0, O, 'sight', bev=0.0008, name='fbase')
    for sx in (-1, 1):
        G.prism([(-0.312, 0.095), (-0.328, 0.095), (-0.326, 0.1132), (-0.314, 0.1132)], 0.0032, sx * 0.0088, O, 'sight', bev=0.0005, seg=1, name='ear')
    G.prism([(-0.317, 0.095), (-0.323, 0.095), (-0.3225, 0.104), (-0.3175, 0.104)], 0.0034, 0, 'c_steel', 'sight', bev=0.0003, seg=1, name='post')
    ghost_ring(G, 0.030, 0.091, 0.104, part='sight', mat='c_anod', ring=0.0058, wings=0.0098, wing_top=0.1132)
    trigger_hd(G, -0.075, -0.006, 0.0, 0.026, mat=K, trig_z=-0.040, w=0.013, trig_mat='c_steel')
    tac_grip(G, (0.002, 0.038), 0.28, mat=K, tex='c_polytex')
    # in-line stock (from z 0.075)
    st = [(0.075, 0.082), (0.31, 0.080), (0.316, 0.072), (0.316, -0.050), (0.30, -0.056), (0.15, -0.020), (0.075, 0.0)]
    sb = G.prism(st, 0.046, 0, O, 'stock', bev=0.0032, seg=3, name='stock')
    cutall(G, sb, [G.cutter(G.prism, [(0.12, 0.060), (0.28, 0.058), (0.28, -0.030), (0.16, 0.0)], 0.06, 0, 'poly')])
    G.lathe([(0.0, 0.075), (0.0115, 0.075), (0.0115, 0.30), (0.0, 0.30)], 0, 0.044, 24, 'c_nitride', 'stock', bev=0.0004, name='springtube')
    for sx in (-1, 1):
        proud(G, [(0.10, 0.076), (0.30, 0.074), (0.30, 0.064), (0.10, 0.066)], sx * 0.023, mat='c_polytex', part='stock')
    butt_pad(G, 0.316, 0.084, -0.058, 0.049, t=0.018, vents=6)
    # 20-rd drum (mag part)
    G.extrude(chamfer_rect(0.032, 0.040, 0.004, 0, -0.012), -0.105, -0.155, K, 'mag', bev=0.0012, name='tower')
    dr = G.lathe([(0.0, -0.028), (0.068, -0.028), (0.073, -0.024), (0.075, -0.018), (0.075, 0.018), (0.073, 0.024), (0.068, 0.028), (0.0, 0.028)], 0, 0, 48, K, 'mag', bev=0.0,
                 name='drum', sharp=35)
    _xform_three(dr, rot=(0, PI / 2, 0), pivot=(0, 0, 0)); _xform_three(dr, loc=(0, -0.095, -0.135))
    for sx in (-1, 1):
        G.cyl(0.032, 0.006, sx * 0.0305, -0.095, -0.135, 'x', 32, K, 'mag', bev=0.0012)
        G.cyl(0.013, 0.008, sx * 0.0325, -0.095, -0.135, 'x', 20, 'c_steel', 'mag', bev=0.001)
        for i in range(8):
            rb = G.box(0.004, 0.0045, 0.034, sx * 0.0295, -0.095, -0.135 - 0.052, K, 'mag', bev=0.0008)
            _xform_three(rb, rot=(i * PI / 4, 0, 0), pivot=(sx * 0.0295, -0.095, -0.135))
    G.box(0.004, 0.022, 0.006, 0.0375, -0.095, -0.135, 'c_steel', 'mag', bev=0.0008)                             # winding key
    G.pivot('mag', 0, 0.0, -0.13)
    G.empty('muzzle', 0, BY, -0.59)
    G.empty('sight_anchor', 0, 0.104, -0.07)
    G.empty('eject', 0.03, 0.06, -0.06)
    return G


# ================================================================== USAS-12 (autoshot variant, legendary)
def autoshot_usas():
    """USAS-12-pattern 12 ga (legendary): bulky tungsten receiver with reinforcing ribs, pins and screws, open port over
    a bright bolt, short top rail inside a carry handle with a protected aperture rear and windage drum (sight part),
    A-frame front sight with protective ears, fat ribbed round handguard between a delta ring and front cap, in-line
    stock with a sling bar and vented pad, textured grip, 10-rd box magazine with a top shell."""
    G = Gun('autoshot_usas')
    BY, T, K = 0.06, 'c_tung', 'c_poly'
    rp = [(0.075, 0.081), (-0.188, 0.081), (-0.194, 0.074), (-0.194, 0.006), (-0.172, -0.016), (-0.092, -0.016), (-0.086, 0.008), (0.03, 0.008)] + \
         qb((0.03, 0.008), (0.075, 0.008), (0.075, 0.04), 3)[1:]
    rv = receiver_shape(G, chamfer_rect(0.058, 0.12, 0.007, 0, 0.04), rp, 0.08, -0.2, T, bev=0.0018)
    cutall(G, rv, [G.cutter(G.box, 0.046, 0.06, 0.074, 0, -0.012, -0.132), G.cutter(G.box, 0.014, 0.022, 0.070, 0.029, 0.054, -0.07)])
    G.box(0.0045, 0.020, 0.066, 0.0245, 0.054, -0.07, 'c_bright', bev=0.0005)
    for sx in (-1, 1):
        G.box(0.0025, 0.0065, 0.24, sx * 0.0292, 0.030, -0.06, T, bev=0.0006)
        for z in (0.055, -0.03, -0.17):
            capscrew(G, 0.0024, 'x', sx, sx * 0.0292, 0.064, z)
        pin(G, sx * 0.0292, 0.018, 0.018, 0.0026, 'c_steel'); pin(G, sx * 0.0292, 0.018, -0.006, 0.0026, 'c_steel')
    G.prism([(0.034, 0.030), (0.012, 0.034), (0.010, 0.026), (0.032, 0.024)], 0.003, -0.0305, K, bev=0.0006, seg=1, name='selector')
    xcyl(G, 0.0052, 0.003, -0.0298, 0.029, 0.034, 16, 'c_steel')
    rail_c(G, 0, 0.09, 0.066, -0.11, mat='c_anod')
    G.box(0.026, 0.008, 0.014, 0, 0.085, 0.068, 'c_steel', bev=0.0012, chamfer=0.002)
    G.prism([(-0.100, 0.0), (-0.080, 0.0), (-0.078, -0.010), (-0.100, -0.012)], 0.030, 0, K, bev=0.0012, name='paddle')
    trigger_hd(G, -0.082, -0.004, 0.008, 0.027, mat=K, trig_z=-0.040, w=0.012, trig_mat='c_steel')
    tac_grip(G, (0.009, 0.039), 0.32, mat=K, tex='c_polytex')
    # carry handle (sight part)
    hp = [(0.070, 0.081), (0.066, 0.124), (0.054, 0.132), (-0.125, 0.132), (-0.138, 0.124), (-0.142, 0.081), (-0.118, 0.081), (-0.116, 0.116), (0.030, 0.116), (0.036, 0.081)]
    ch = G.prism(hp, 0.030, 0, T, 'sight', bev=0.0022, seg=2, name='handle')
    hcut(G, ch, G.join_cutters([G.cutter(G.prism, [(-0.025 - i * 0.03 + u, 0.124 + v) for u, v in rrect(0.020, 0.0042, 0.002, 3)], 0.004, sx * 0.015, 'poly')
                                for i in range(3) for sx in (-1, 1)]))
    for sx in (-1, 1):
        G.prism([(0.060, 0.131), (0.044, 0.131), (0.046, 0.1484), (0.058, 0.1484)], 0.0034, sx * 0.0098, T, 'sight', bev=0.0006, seg=1, name='wing')
    G.box(0.008, 0.006, 0.006, 0, 0.134, 0.052, T, 'sight', bev=0.0005)
    G.lathe([(0.0022, 0.0545), (0.0054, 0.0545), (0.0054, 0.0495), (0.0022, 0.0495)], 0, 0.140, 20, T, 'sight', bev=0.0003, closed=True, name='aperture')
    knurl(G, 0.0045, 0.004, 'x', 1, 0.015, 0.123, 0.052, n=12, depth=0.0005, mat='c_steel', part='sight', cap=0.0006)
    G.box(0.003, 0.016, 0.004, 0, 0.134, -0.4465, 'c_steel', 'sight', bev=0.0002)
    # handguard, barrel, front sight
    pr = [(0.0, -0.19)]
    for i in range(10):
        z = -0.198 - i * 0.02
        pr += [(0.0312, z), (0.0312, z - 0.0115), (0.0288, z - 0.0135), (0.0284, z - 0.0185), (0.0300, z - 0.0198)]
    pr += [(0.0300, -0.396), (0.0262, -0.402), (0.0, -0.402)]
    G.lathe(pr, 0, 0.058, 32, K, bev=0.0, name='hg', sharp=35)
    G.lathe([(0.0, -0.186), (0.0345, -0.186), (0.0350, -0.191), (0.0345, -0.198), (0.0, -0.198)], 0, 0.058, 32, T, bev=0.0006, name='delta')
    G.lathe([(0.0, -0.400), (0.0275, -0.400), (0.0275, -0.408), (0.0, -0.408)], 0, 0.058, 32, T, bev=0.0006, name='hgcap')
    br = G.lathe([(0.0, -0.40), (0.0158, -0.40), (0.0158, -0.582), (0.0172, -0.584), (0.0172, -0.590), (0.0128, -0.592), (0.0105, -0.592), (0.0102, -0.588), (0.0, -0.588)],
                 0, BY, 32, 'c_nitride', bev=0.0004, name='barrel', sharp=30)
    to_part(G, br, 'barrel', (0, BY, -0.46))
    G.lathe([(0.0, -0.420), (0.0190, -0.420), (0.0190, -0.472), (0.0, -0.472)], 0, BY, 32, T, bev=0.0006, name='gasblock')
    fsb = G.prism([(-0.425, 0.0725), (-0.468, 0.0725), (-0.458, 0.128), (-0.453, 0.135), (-0.440, 0.135), (-0.435, 0.128)], 0.016, 0, T, bev=0.0009, name='fsb')
    hcut(G, fsb, G.cutter(G.box, 0.03, 0.022, 0.010, 0, 0.126, -0.4465))
    for sx in (-1, 1):
        G.prism([(-0.441, 0.120), (-0.452, 0.120), (-0.451, 0.142), (-0.442, 0.142)], 0.0026, sx * 0.0085, T, bev=0.0004, seg=1, name='ear')
    G.torus(0.007, 0.0016, 0, 0.034, -0.45, axis='x', seg=16, seg2=6, mat='c_steel')
    # in-line stock (from z 0.072)
    G.box(0.050, 0.050, 0.020, 0, 0.050, 0.082, T, 'stock', bev=0.002, chamfer=0.004)
    st = [(0.090, 0.080), (0.330, 0.078), (0.336, 0.070), (0.336, -0.056), (0.320, -0.062), (0.200, -0.034)] + qb((0.200, -0.034), (0.120, 0.0), (0.090, 0.024), 3)[1:]
    sk = G.prism(st, 0.048, 0, K, 'stock', bev=0.0034, seg=3, name='stock')
    hcut(G, sk, G.join_cutters([G.cutter(G.prism, [(0.22 + u, 0.055 + v) for u, v in rrect(0.20, 0.006, 0.0029, 3)], 0.004, sx * 0.024, 'poly') for sx in (-1, 1)]))
    for sx in (-1, 1):
        proud(G, [(0.14, 0.040), (0.31, 0.038), (0.31, -0.035), (0.21, -0.03)], sx * 0.024, mat='c_polytex', part='stock')
    butt_pad(G, 0.336, 0.082, -0.064, 0.051, t=0.018, vents=6)
    G.cyl(0.0035, 0.052, 0, -0.040, 0.300, 'x', 10, 'c_steel', 'stock', bev=0.0)
    box_mag(G, -0.17, -0.097, 0.008, 0.132, 0.012, 0.043, K, ribs=5, hull='c_hullg')
    G.pivot('mag', 0, 0.0, -0.13)
    G.empty('muzzle', 0, BY, -0.594)
    G.empty('sight_anchor', 0, 0.14, -0.07)
    G.empty('eject', 0.035, 0.06, -0.07)
    return G


BUILD_HD = {'sniper_trg42': sniper_trg42, 'sniper_r700': sniper_r700, 'sniper_sav110': sniper_sav110, 'sniper_t5000': sniper_t5000,
            'sniper_mrad': sniper_mrad, 'sniper_mk22': sniper_mk22,
            'shotgun': shotgun, 'shotgun_db': shotgun_db, 'shotgun_m1014': shotgun_m1014,
            'autoshot': autoshot, 'autoshot_aa12': autoshot_aa12, 'autoshot_usas': autoshot_usas}
HD_TEX.update({k: 2048 for k in BUILD_HD})
HD_JPEG.update({k: 68 for k in BUILD_HD})
HD_JPEG.update({'sniper_t5000': 60, 'sniper_mrad': 57, 'sniper_mk22': 62, 'sniper_trg42': 64})
