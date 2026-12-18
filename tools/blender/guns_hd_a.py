# GREYZONE weapon models — HD remakes, group "a": handguns + SMGs
#   pistol (M17), pistol_deagle, revolver (M29), revolver_bhawk, revolver_raitei, smg (MP5A3), smg_mpx, smg_vector, pdw (Micro UZI)
#
# Same pipeline / space / part contract as guns.py + guns_hd.py (THREE space: x right, y up, barrel toward -z,
# origin at the grip). guns.py auto-imports this module and overrides BUILD for the kinds in BUILD_HD:
#   Blender -b --factory-startup --python tools/blender/guns.py -- pistol revolver smg ...
#
# What is new compared with the first HD batch (guns_hd.py):
#   * an own material set (APAL / amat) with brighter, clearly separated finishes (coyote PVD, blued, brushed
#     stainless, parkerized, anodised, gold, polymer, rubber, walnut / checkered wood) and much stronger edge wear,
#     plus baked micro-detail (diamond checkering, knurling, stippling, brushing) in the normal map;
#   * real cross-sections, V-groove serrations, lofted grips, revolver cylinders with flutes / bolt notches /
#     extractor star / case heads, sights with dots and inserts, pins, screws with slots, levers.
# NO manufacturer logos, trademarks, roll-marks or brand text anywhere on the models.
#
# Contract kept from the old GLBs (checked numerically): part nodes + pivots, empties (muzzle / sight_anchor / eject),
# rail tops, stock joints, grip tops, magazine wells, overall length and the material names ('gun' + glass / dot / lens).
# Deliberate change: the revolvers' bore axis is raised to the top chamber of the cylinder (cylinder pivot unchanged),
# the muzzle / sight_anchor empties move with it.
import sys, os, math
import bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gunlib
from parts import tube
from gunlib import Gun, qb, rrect, chamfer_rect, _xform_three, _n, _math, _maprange, _mixc
from guns_hd import to_part, grip_loft, grip_rot, grip_panels, lbox, hcut, cutall, xcyl, cartridge

PI = math.pi

# ------------------------------------------------------------------ materials
# name: base (linear rgb), rough, metal, wear colour, wear rough, wear metal, wear amount, colour noise, bump, extra
APAL = {
    'a_blued':   ((0.030, 0.036, 0.050), 0.20, 1.00, (0.56, 0.56, 0.58), 0.18, 1.0, 1.00, 0.10, 'polish', {}),
    'a_bluedm':  ((0.034, 0.038, 0.048), 0.36, 0.95, (0.52, 0.52, 0.54), 0.22, 1.0, 0.90, 0.14, 'fine', {}),     # matte blued (top strap, sights)
    'a_black':   ((0.022, 0.022, 0.025), 0.30, 0.90, (0.50, 0.50, 0.52), 0.20, 1.0, 0.70, 0.10, 'polish', {}),   # deep black (raitei)
    'a_steel':   ((0.36, 0.36, 0.37), 0.30, 1.00, (0.60, 0.60, 0.61), 0.20, 1.0, 0.40, 0.10, 'brushed', {}),    # bare machined steel
    'a_steeld':  ((0.060, 0.060, 0.062), 0.46, 0.85, (0.45, 0.45, 0.46), 0.26, 1.0, 0.75, 0.14, 'fine', {}),     # dark phosphate small parts
    'a_case':    ((0.20, 0.19, 0.20), 0.26, 1.00, (0.60, 0.60, 0.61), 0.18, 1.0, 0.40, 0.10, 'polish', {'mottle': ((0.16, 0.15, 0.16), (0.11, 0.13, 0.22), (0.30, 0.20, 0.11))}),   # colour-case hardened hammer / trigger
    'a_stain':   ((0.46, 0.46, 0.47), 0.26, 1.00, (0.70, 0.70, 0.71), 0.16, 1.0, 0.35, 0.06, 'brushed', {}),   # brushed stainless
    'a_stainm':  ((0.38, 0.38, 0.39), 0.42, 1.00, (0.64, 0.64, 0.65), 0.24, 1.0, 0.45, 0.08, 'fine', {}),      # bead-blasted stainless
    'a_nitride': ((0.020, 0.020, 0.023), 0.34, 0.85, (0.48, 0.48, 0.50), 0.22, 1.0, 0.70, 0.10, 'fine', {}),
    'a_park':    ((0.058, 0.059, 0.057), 0.62, 0.65, (0.42, 0.42, 0.43), 0.30, 1.0, 0.85, 0.20, 'cast', {}),      # parkerized / painted steel
    'a_parkb':   ((0.034, 0.035, 0.036), 0.55, 0.60, (0.40, 0.40, 0.41), 0.28, 1.0, 0.85, 0.18, 'cast', {}),      # black-painted stamped steel
    'a_anod':    ((0.034, 0.035, 0.039), 0.40, 0.55, (0.50, 0.50, 0.52), 0.26, 1.0, 0.80, 0.10, 'fine', {}),
    'a_anodg':   ((0.075, 0.076, 0.080), 0.44, 0.55, (0.50, 0.50, 0.52), 0.26, 1.0, 0.75, 0.10, 'fine', {}),      # grey anodised
    'a_coyote':  ((0.255, 0.190, 0.118), 0.46, 0.40, (0.58, 0.56, 0.52), 0.22, 1.0, 0.95, 0.12, 'fine', {}),     # coyote PVD / cerakote on steel
    'a_coyp':    ((0.232, 0.176, 0.112), 0.62, 0.00, (0.42, 0.36, 0.27), 0.50, 0.0, 0.60, 0.16, 'cast', {}),      # coyote polymer
    'a_coyx':    ((0.215, 0.163, 0.104), 0.76, 0.00, (0.36, 0.30, 0.22), 0.60, 0.0, 0.40, 0.14, 'stipple', {}),   # coyote stippled grip
    'a_bronze':  ((0.150, 0.105, 0.060), 0.38, 0.75, (0.62, 0.50, 0.34), 0.22, 1.0, 0.80, 0.12, 'fine', {}),      # bronze cerakote
    'a_fde':     ((0.190, 0.150, 0.100), 0.58, 0.10, (0.44, 0.38, 0.29), 0.45, 0.5, 0.70, 0.16, 'cast', {}),
    'a_fdex':    ((0.175, 0.138, 0.092), 0.76, 0.00, (0.33, 0.28, 0.21), 0.60, 0.0, 0.40, 0.14, 'pyramid', {}),
    'a_poly':    ((0.030, 0.030, 0.032), 0.58, 0.00, (0.085, 0.085, 0.088), 0.42, 0.0, 0.55, 0.20, 'cast', {}),
    'a_polyx':   ((0.026, 0.026, 0.028), 0.78, 0.00, (0.075, 0.075, 0.078), 0.55, 0.0, 0.40, 0.16, 'stipple', {}),
    'a_polyg':   ((0.046, 0.047, 0.050), 0.64, 0.00, (0.110, 0.110, 0.114), 0.48, 0.0, 0.55, 0.20, 'cast', {}),      # dark grey polymer
    'a_polyp':   ((0.026, 0.026, 0.028), 0.74, 0.00, (0.075, 0.075, 0.078), 0.55, 0.0, 0.40, 0.16, 'pyramid', {}),
    'a_rubber':  ((0.022, 0.022, 0.022), 0.86, 0.00, (0.045, 0.045, 0.045), 0.80, 0.0, 0.25, 0.12, 'stipple', {}),
    'a_gold':    ((0.80, 0.56, 0.20), 0.20, 1.00, (0.98, 0.84, 0.50), 0.14, 1.0, 0.45, 0.08, 'polish', {}),
    'a_brass':   ((0.62, 0.43, 0.16), 0.28, 1.00, (0.85, 0.70, 0.42), 0.18, 1.0, 0.30, 0.10, None, {}),
    'a_nickel':  ((0.55, 0.53, 0.50), 0.24, 1.00, (0.72, 0.71, 0.69), 0.18, 1.0, 0.20, 0.06, None, {}),
    'a_copper':  ((0.55, 0.25, 0.12), 0.30, 1.00, (0.75, 0.45, 0.28), 0.22, 1.0, 0.30, 0.10, None, {}),
    'a_white':   ((0.80, 0.80, 0.78), 0.45, 0.00, (0.80, 0.80, 0.78), 0.45, 0.0, 0.00, 0.02, None, {}),
    'a_trit':    ((0.42, 0.78, 0.36), 0.30, 0.00, (0.42, 0.78, 0.36), 0.30, 0.0, 0.00, 0.02, None, {}),    # tritium vial (green)
    'a_orange':  ((0.85, 0.22, 0.02), 0.40, 0.00, (0.85, 0.22, 0.02), 0.40, 0.0, 0.00, 0.04, None, {}),
    'a_red':     ((0.62, 0.03, 0.02), 0.35, 0.00, (0.62, 0.03, 0.02), 0.35, 0.0, 0.00, 0.04, None, {}),
    'a_spring':  ((0.30, 0.30, 0.31), 0.35, 1.00, (0.50, 0.50, 0.51), 0.25, 1.0, 0.20, 0.10, None, {}),
    # wood: base = (dark, light), grain dir (Blender axis), band scale, distortion; bump 'checker' adds diamond checkering
    'a_walnut':  ((0.090, 0.038, 0.014), 0.42, 0.00, (0.26, 0.15, 0.07), 0.38, 0.0, 0.70, 0.0, None, {'wood': ((0.060, 0.024, 0.008), (0.150, 0.066, 0.026), 'Y', 40, 6)}),
    'a_walnutck': ((0.090, 0.038, 0.014), 0.50, 0.00, (0.26, 0.15, 0.07), 0.45, 0.0, 0.70, 0.0, 'checker', {'wood': ((0.060, 0.024, 0.008), (0.150, 0.066, 0.026), 'Y', 40, 6)}),
    'a_goncalo':  ((0.15, 0.06, 0.02), 0.44, 0.00, (0.34, 0.18, 0.08), 0.40, 0.0, 0.70, 0.0, 'checker', {'wood': ((0.080, 0.030, 0.010), (0.215, 0.090, 0.032), 'Y', 34, 6)}),
    'a_ebony':   ((0.020, 0.016, 0.014), 0.38, 0.00, (0.10, 0.08, 0.06), 0.35, 0.0, 0.60, 0.0, 'checker', {'wood': ((0.012, 0.010, 0.009), (0.040, 0.030, 0.024), 'Y', 80, 6)}),
}


def _tri(nt, x):
    """Triangle wave 0..1 (period 1)."""
    return _math(nt, 'MULTIPLY', _math(nt, 'ABSOLUTE', _math(nt, 'SUBTRACT', _math(nt, 'FRACT', x), 0.5)), 2.0)


def _planar(nt, obj, geo, fn):
    """Evaluate a 2D height pattern fn(a, b) in the plane facing the dominant normal axis (cheap tri-planar)."""
    s = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(obj, s.inputs[0])
    sn = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Normal'], sn.inputs[0])
    X, Y, Z = s.outputs[0], s.outputs[1], s.outputs[2]
    ax, ay, az = (_math(nt, 'ABSOLUTE', sn.outputs[i]) for i in range(3))
    px, py, pz = fn(Y, Z), fn(X, Z), fn(X, Y)
    sx = _math(nt, 'MULTIPLY', _math(nt, 'GREATER_THAN', ax, ay), _math(nt, 'GREATER_THAN', ax, az))
    sy = _math(nt, 'MULTIPLY', _math(nt, 'GREATER_THAN', ay, ax), _math(nt, 'GREATER_THAN', ay, az))
    sz = _math(nt, 'SUBTRACT', 1.0, _math(nt, 'ADD', sx, sy, clamp=True))
    return _math(nt, 'ADD', _math(nt, 'ADD', _math(nt, 'MULTIPLY', sx, px), _math(nt, 'MULTIPLY', sy, py)), _math(nt, 'MULTIPLY', sz, pz))


def _diamond(nt, period):
    def fn(a, b):
        u = _math(nt, 'MULTIPLY', _math(nt, 'ADD', a, b), 1.0 / period)
        v = _math(nt, 'MULTIPLY', _math(nt, 'SUBTRACT', a, b), 1.0 / period)
        return _math(nt, 'MINIMUM', _tri(nt, u), _tri(nt, v))
    return fn


def _square(nt, period):
    def fn(a, b):
        return _math(nt, 'MINIMUM', _tri(nt, _math(nt, 'MULTIPLY', a, 1.0 / period)), _tri(nt, _math(nt, 'MULTIPLY', b, 1.0 / period)))
    return fn


def amat(name):
    """Create (once per gun) one of the APAL materials in gunlib's registry, so G.box(..., 'a_xxx') and the bake use it."""
    if name in gunlib.MATS:
        return gunlib.MATS[name]['mat']
    import bpy
    base, r0, m0, wc, wr, wm, wa, cn, bumpk, ex = APAL[name]
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    nt.nodes.clear()
    out = _n(nt, 'ShaderNodeOutputMaterial', (900, 0))
    bsdf = _n(nt, 'ShaderNodeBsdfPrincipled', (600, 0))
    nt.links.new(bsdf.outputs[0], out.inputs['Surface'])
    info = {'mat': m, 'out': out, 'bsdf': bsdf, 'special': False}
    gunlib.MATS[name] = info
    tc = _n(nt, 'ShaderNodeTexCoord', (-1400, 0))
    obj = tc.outputs['Object']
    geo = _n(nt, 'ShaderNodeNewGeometry', (-1400, -300))
    bev = _n(nt, 'ShaderNodeBevel', (-1200, -300)); bev.samples = 8; bev.inputs['Radius'].default_value = 0.0017
    dp = nt.nodes.new('ShaderNodeVectorMath'); dp.operation = 'DOT_PRODUCT'
    nt.links.new(bev.outputs[0], dp.inputs[0]); nt.links.new(geo.outputs['Normal'], dp.inputs[1])
    edge = _maprange(nt, dp.outputs['Value'], 0.997, 0.94)
    convex = _maprange(nt, geo.outputs['Pointiness'], 0.5, 0.525)
    nz = _n(nt, 'ShaderNodeTexNoise', (-1200, 200)); nz.inputs['Scale'].default_value = 160; nz.inputs['Detail'].default_value = 8
    nt.links.new(obj, nz.inputs['Vector'])
    breakup = _maprange(nt, nz.outputs['Fac'], 0.36, 0.58)
    nz2 = _n(nt, 'ShaderNodeTexNoise', (-1200, 500)); nz2.inputs['Scale'].default_value = 26; nz2.inputs['Detail'].default_value = 4
    nt.links.new(obj, nz2.inputs['Vector'])
    big = nz2.outputs['Fac']
    wear = _math(nt, 'MULTIPLY', _math(nt, 'MULTIPLY', edge, convex), breakup, clamp=True)
    wear = _math(nt, 'MULTIPLY', wear, wa * 1.25, clamp=True)
    scuff = _math(nt, 'MULTIPLY', _maprange(nt, big, 0.64, 0.82), 0.05 * wa)
    wearall = _math(nt, 'ADD', wear, scuff, clamp=True)
    bump_h = None; bump_s = 0.1; bump_d = 0.0002
    if 'wood' in ex:
        w0, w1, wdir, wsc, wdist = ex['wood']
        wave = _n(nt, 'ShaderNodeTexWave', (-900, 300)); wave.wave_type = 'BANDS'; wave.bands_direction = wdir
        wave.inputs['Scale'].default_value = wsc; wave.inputs['Distortion'].default_value = wdist; wave.inputs['Detail'].default_value = 3
        nt.links.new(obj, wave.inputs['Vector'])
        g = _maprange(nt, wave.outputs['Fac'], 0.1, 0.95)
        basec = _mixc(nt, g, w0, w1)
        pores = _n(nt, 'ShaderNodeTexNoise', (-900, 600)); pores.inputs['Scale'].default_value = 900; pores.inputs['Detail'].default_value = 2
        nt.links.new(obj, pores.inputs['Vector'])
        basec = _mixc(nt, _math(nt, 'MULTIPLY', _maprange(nt, pores.outputs['Fac'], 0.55, 0.75), 0.35), basec, w0)
        rough = _maprange(nt, wave.outputs['Fac'], 0, 1, r0 - 0.06, r0 + 0.08)
        metal = None
        bump_h = wave.outputs['Fac']; bump_s = 0.10; bump_d = 0.00025
    else:
        var = _math(nt, 'ADD', _math(nt, 'MULTIPLY', _math(nt, 'SUBTRACT', big, 0.5), cn * 1.6), 1.0)
        mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
        mul.inputs[6].default_value = (*base, 1)
        cv = nt.nodes.new('ShaderNodeCombineColor')
        for i in range(3):
            nt.links.new(var, cv.inputs[i])
        nt.links.new(cv.outputs[0], mul.inputs[7])
        basec = mul.outputs[2]
        if 'mottle' in ex:
            c1, c2, c3 = ex['mottle']
            m1 = _n(nt, 'ShaderNodeTexNoise', (-900, 900)); m1.inputs['Scale'].default_value = 120; m1.inputs['Detail'].default_value = 3
            m2 = _n(nt, 'ShaderNodeTexNoise', (-900, 1100)); m2.inputs['Scale'].default_value = 75; m2.inputs['Detail'].default_value = 3
            nt.links.new(obj, m1.inputs['Vector']); nt.links.new(obj, m2.inputs['Vector'])
            basec = _mixc(nt, _maprange(nt, m1.outputs['Fac'], 0.42, 0.62), c1, c2)
            basec = _mixc(nt, _maprange(nt, m2.outputs['Fac'], 0.5, 0.7), basec, c3)
        rv = _math(nt, 'ADD', _math(nt, 'MULTIPLY', _math(nt, 'SUBTRACT', nz.outputs['Fac'], 0.5), 0.16), r0)
        rough = _math(nt, 'ADD', _math(nt, 'MULTIPLY', wearall, wr - r0), rv, clamp=True)
        metal = _math(nt, 'ADD', _math(nt, 'MULTIPLY', wearall, wm - m0), m0, clamp=True)
    col = _mixc(nt, wearall, basec, wc)
    if bumpk == 'stipple':
        vor = _n(nt, 'ShaderNodeTexVoronoi', (-900, -600)); vor.inputs['Scale'].default_value = 1100
        nt.links.new(obj, vor.inputs['Vector'])
        bump_h = vor.outputs['Distance']; bump_s = 0.85; bump_d = 0.0005
    elif bumpk == 'cast':
        fn = _n(nt, 'ShaderNodeTexNoise', (-900, -600)); fn.inputs['Scale'].default_value = 1100; fn.inputs['Detail'].default_value = 2
        nt.links.new(obj, fn.inputs['Vector'])
        bump_h = fn.outputs['Fac']; bump_s = 0.10; bump_d = 0.00018
    elif bumpk == 'fine':
        fn = _n(nt, 'ShaderNodeTexNoise', (-900, -600)); fn.inputs['Scale'].default_value = 1800; fn.inputs['Detail'].default_value = 2
        nt.links.new(obj, fn.inputs['Vector'])
        bump_h = fn.outputs['Fac']; bump_s = 0.06; bump_d = 0.0001
    elif bumpk == 'polish':
        fn = _n(nt, 'ShaderNodeTexNoise', (-900, -600)); fn.inputs['Scale'].default_value = 300; fn.inputs['Detail'].default_value = 1
        nt.links.new(obj, fn.inputs['Vector'])
        bump_h = fn.outputs['Fac']; bump_s = 0.03; bump_d = 0.0001
    elif bumpk == 'brushed':
        vm = nt.nodes.new('ShaderNodeVectorMath'); vm.operation = 'MULTIPLY'
        nt.links.new(obj, vm.inputs[0]); vm.inputs[1].default_value = (2600.0, 30.0, 2600.0)
        fn = _n(nt, 'ShaderNodeTexNoise', (-900, -600)); fn.inputs['Scale'].default_value = 1.0; fn.inputs['Detail'].default_value = 3
        nt.links.new(vm.outputs[0], fn.inputs['Vector'])
        bump_h = fn.outputs['Fac']; bump_s = 0.12; bump_d = 0.0001
        rough = _math(nt, 'ADD', rough, _math(nt, 'MULTIPLY', _math(nt, 'SUBTRACT', fn.outputs['Fac'], 0.5), 0.12), clamp=True)
    elif bumpk == 'pyramid':
        bump_h = _planar(nt, obj, geo, _square(nt, 0.0019)); bump_s = 1.0; bump_d = 0.0006
    elif bumpk == 'checker':
        h = _planar(nt, obj, geo, _diamond(nt, 0.0022))
        groove = _maprange(nt, h, 0.0, 0.35)                       # darken the cut grooves a little (oil / dirt)
        col = _mixc(nt, _math(nt, 'MULTIPLY', _math(nt, 'SUBTRACT', 1.0, groove), 0.55), col, (0.02, 0.01, 0.005))
        bump_h = h; bump_s = 1.0; bump_d = 0.0007
    elif bumpk == 'knurl':
        bump_h = _planar(nt, obj, geo, _diamond(nt, 0.0012)); bump_s = 1.0; bump_d = 0.0004
    nt.links.new(col, bsdf.inputs['Base Color'])
    nt.links.new(rough, bsdf.inputs['Roughness'])
    if metal is not None:
        nt.links.new(metal, bsdf.inputs['Metallic'])
    else:
        bsdf.inputs['Metallic'].default_value = 0.0
    if bump_h is not None:
        bp = _n(nt, 'ShaderNodeBump', (300, -400))
        bp.inputs['Strength'].default_value = bump_s; bp.inputs['Distance'].default_value = bump_d
        nt.links.new(bump_h, bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], bsdf.inputs['Normal'])
    info['col'] = col; info['rough'] = rough; info['metal'] = metal
    info['emit'] = _n(nt, 'ShaderNodeEmission', (600, 300))
    return m


# APAL variants that share a base but differ in bump
APAL['a_goncalos'] = APAL['a_goncalo'][:8] + (None, APAL['a_goncalo'][9])
APAL['a_casek'] = APAL['a_case'][:8] + ('knurl', {})
APAL['a_steelk'] = APAL['a_steel'][:8] + ('knurl', {})
APAL['a_bluedk'] = APAL['a_bluedm'][:8] + ('knurl', {})
APAL['a_goldk'] = APAL['a_gold'][:8] + ('knurl', {})
APAL['a_anodk'] = APAL['a_anod'][:8] + ('knurl', {})


class AGun(Gun):
    """Gun whose primitives may use the APAL materials (registered on first use)."""
    def _finish_bm(self, bm, name, mat, part, bev, seg, rot=None, pivot=(0, 0, 0), sharp=32):
        if mat in APAL:
            amat(mat)
        return super()._finish_bm(bm, name, mat, part, bev, seg, rot, pivot, sharp)


# ------------------------------------------------------------------ small parts
def vserr(G, ob, zs, x, y, h, s=0.0017, sides=(-1, 1), rake=0.0):
    """V-groove serrations cut into the side faces (x = +-x) of `ob` at the given z positions."""
    cuts = []
    for sx in sides:
        for z in zs:
            c = G.cutter(G.box, s, h, s, 0, 0, 0)
            _xform_three(c, rot=(0, PI / 4, 0))
            if rake:
                _xform_three(c, rot=(rake, 0, 0))
            _xform_three(c, loc=(sx * x, y, z))
            cuts.append(c)
    hcut(G, ob, G.join_cutters(cuts))
    return ob


def zdot(G, x, y, z, r, part, mat='a_white', ring=None, l=0.0008):
    """Sight dot facing the shooter (+z), optional ring material around it."""
    if ring:
        G.cyl(r * 1.45, l * 0.8, x, y, z - 0.0001, 'z', 14, ring, part, bev=0)
    return G.cyl(r, l, x, y, z, 'z', 14, mat, part, bev=0)


def slot_screw(G, x, y, z, r, axis='x', mat='a_steel', part='body', depth=0.0012, sgn=None, ang=0.0):
    """Domed screw head with a real cut slot, sitting on a surface facing +axis (x: by the sign of x, or sgn)."""
    prof = [(0.0, -depth / 2), (r, -depth / 2), (r, depth * 0.05), (r * 0.82, depth * 0.38), (r * 0.45, depth / 2), (0.0, depth / 2)]
    ob = G.lathe(prof, 0, 0, 14, mat, part, 0.0, name='screw', sharp=50)
    hcut(G, ob, G.cutter(G.box, r * 2.6, r * 0.32, depth * 1.2, 0, 0, depth * 0.62, rot=(0, 0, ang)))
    s = sgn if sgn is not None else (1 if x >= 0 else -1)
    if axis == 'x':
        _xform_three(ob, rot=(0, s * PI / 2, 0))
    elif axis == 'y':
        _xform_three(ob, rot=(-s * PI / 2, 0, 0))
    elif s < 0:
        _xform_three(ob, rot=(0, PI, 0))
    _xform_three(ob, loc=(x, y, z))
    ob['bev'] = 0.0; ob['sharp'] = 50
    return ob


def pin(G, x, y, z, r=0.0016, mat='a_steel', part='body', depth=0.0009):
    """Flush cross-pin head on a side face (x sign = side)."""
    ob = G.lathe([(0.0, -depth / 2), (r, -depth / 2), (r, depth * 0.2), (r * 0.8, depth / 2), (0.0, depth / 2)], 0, 0, 12, mat, part, 0.0, name='pin', sharp=50)
    _xform_three(ob, rot=(0, (1 if x >= 0 else -1) * PI / 2, 0))
    _xform_three(ob, loc=(x, y, z))
    ob['bev'] = 0.0
    return ob


def side_prism(G, pts, w, x, mat, part='body', bev=0.0005, seg=2, name='lever'):
    return G.prism(pts, w, x, mat, part, bev=bev, seg=seg, name=name)


# ================================================================== M17 (pistol)
def pistol():
    """M17-pattern 9 mm striker pistol (P320 full size): coyote PVD slide with V-groove front / rear serrations, optic
    cover plate carrying the rear night sight, external extractor, black nitride barrel hood in the open port; coyote
    polymer grip module with stippled panels, beavertail, rounded-square undercut guard, 3-slot rail and the steel
    chassis window; black controls (ambi safety, long slide catch, takedown lever, reversible magazine button);
    steel 17-rd magazine with a top round."""
    G = AGun('pistol')
    C, CP, CX, K, N, ST = 'a_coyote', 'a_coyp', 'a_coyx', 'a_anod', 'a_nitride', 'a_steel'
    BY = 0.055
    hw = 0.0131
    # ---------------- slide (pivot / travel as before)
    sl = [(-hw, 0.0395), (hw, 0.0395), (hw, 0.0640), (0.0119, 0.0676), (0.0095, 0.0702), (0.0074, 0.0712), (-0.0074, 0.0712), (-0.0095, 0.0702), (-0.0119, 0.0676), (-hw, 0.0640)]
    slide = G.extrude(sl, 0.027, -0.166, C, 'slide', bev=0.0007, name='slide')
    cuts = [G.cutter(G.prism, [(-0.137, 0.0385), (-0.170, 0.0385), (-0.170, 0.0478), (-0.160, 0.0478)], 0.05, 0, 'poly'),   # nose relief
            G.cutter(G.box, 0.0185, 0.0235, 0.044, 0.0106, 0.0683, -0.046),                                      # ejection port (top + right)
            G.cutter(G.box, 0.0206, 0.006, 0.0352, 0, 0.0719, 0.0045),                                            # optic pocket
            G.cutter(G.cyl, 0.0076, 0.03, 0, BY, -0.162, seg=24), G.cutter(G.cyl, 0.0041, 0.02, 0, 0.0452, -0.163, seg=14),
            G.cutter(G.cyl, 0.0028, 0.01, 0, 0.0560, 0.029, seg=12)]                                               # striker channel (rear)
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.0016, 0.0036, 0.25, sx * hw, 0.0411, -0.07))                                # lower step line
        c = G.cutter(G.box, 0.010, 0.06, 0.010, 0, 0, 0)                                                          # front corner dehorn
        _xform_three(c, rot=(0, PI / 4, 0)); _xform_three(c, loc=(sx * (hw + 0.0035), 0.055, -0.1675))
        cuts.append(c)
    cutall(G, slide, cuts)
    vserr(G, slide, [0.0215 - i * 0.0034 for i in range(8)], hw + 0.0002, 0.0527, 0.0205)
    vserr(G, slide, [-0.1155 - i * 0.0034 for i in range(6)], hw + 0.0002, 0.0527, 0.0205)
    # barrel hood in the port + crown at the muzzle (black nitride)
    hood = [(-0.0099, 0.0505), (0.0124, 0.0505), (0.0124, 0.0668), (0.0094, 0.0700), (-0.0099, 0.0700)]
    hd = G.extrude(hood, -0.0236, -0.0678, N, 'slide', bev=0.0005, name='hood')
    hcut(G, hd, G.cutter(G.box, 0.006, 0.004, 0.012, 0.0124, 0.0642, -0.031))                                      # chamber flat
    tube(G, 0.0045, 0.0069, -0.128, -0.1652, 0, BY, 24, mat=N, part='slide', bev=0.0004)
    G.lathe([(0.0, -0.150), (0.0035, -0.150), (0.0035, -0.1640), (0.0024, -0.1648), (0.0, -0.1648)], 0, 0.0452, 14, ST, 'slide', bev=0.0003)
    # external extractor (right) + rear cover plate + striker
    G.prism([(-0.0002, 0.0598), (-0.0255, 0.0598), (-0.0262, 0.0612), (-0.0255, 0.0632), (-0.0002, 0.0632), (0.0008, 0.0615)], 0.0014, hw + 0.0004, N, 'slide', bev=0.0003, seg=1, name='extractor')
    pin(G, hw + 0.0011, 0.0615, -0.004, 0.0011, N, 'slide')
    G.box(0.0186, 0.0196, 0.0012, 0, 0.0525, 0.0272, 'a_coyp', 'slide', bev=0.0004, chamfer=0.0018)
    hcut(G, G.parts['slide'][-1], G.cutter(G.cyl, 0.0024, 0.01, 0, 0.056, 0.028, seg=12))
    G.cyl(0.0019, 0.004, 0, 0.056, 0.0262, 'z', 12, ST, 'slide', bev=0.0002)                                         # striker tail
    # optic cover plate (flush) + 2 screws, rear night sight on it
    pl = [(-0.0102, 0.0690), (0.0102, 0.0690), (0.0102, 0.0694), (0.0094, 0.0702), (0.0074, 0.0711), (-0.0074, 0.0711), (-0.0094, 0.0702), (-0.0102, 0.0694)]
    G.extrude(pl, 0.0219, -0.0129, N, 'slide', bev=0.0004, name='plate')
    for z in (0.006, -0.0075):
        slot_screw(G, 0, 0.0712, z, 0.0016, 'y', ST, 'slide', depth=0.0008, ang=0.6)
    rs = G.prism([(0.0208, 0.0711), (0.0108, 0.0711), (0.0108, 0.0815), (0.0118, 0.0818), (0.0198, 0.0818), (0.0210, 0.0805)], 0.0205, 0, N, 'slide', bev=0.0005, seg=2, name='rsight')
    cutall(G, rs, [G.cutter(G.box, 0.0036, 0.0062, 0.03, 0, 0.0822, 0.016)] +
           [G.cutter(G.box, 0.03, 0.0006, 0.0008, 0, 0.0726 + i * 0.0011, 0.0212) for i in range(4)])               # notch + anti-glare grooves
    for sx in (-1, 1):
        zdot(G, sx * 0.0058, 0.0786, 0.0211, 0.0011, 'slide', 'a_trit', ring='a_white')
    # front night sight (dovetail base + post)
    G.prism([(-0.1485, 0.0711), (-0.1585, 0.0711), (-0.1575, 0.0722), (-0.1495, 0.0722)], 0.0092, 0, N, 'slide', bev=0.0003, seg=1, name='dovetail')
    G.prism([(-0.1490, 0.0715), (-0.1570, 0.0715), (-0.1545, 0.0812), (-0.1495, 0.0812)], 0.0036, 0, N, 'slide', bev=0.0004, seg=2, name='fsight')
    zdot(G, 0, 0.0790, -0.1492, 0.0010, 'slide', 'a_trit', ring='a_white')
    G.pivot('slide', 0, 0.055, -0.07)
    # ---------------- frame (coyote grip module)
    fr = [(0.027, 0.0395), (-0.1572, 0.0395), (-0.1600, 0.0370), (-0.1600, 0.0240), (-0.1570, 0.0172), (-0.0660, 0.0172), (-0.0040, 0.0150),
          (0.0060, 0.0200), (0.0270, 0.0280)]
    frame = G.prism(fr, 0.0268, 0, CP, bev=0.0016, seg=2, name='frame')
    cuts = []
    for sx in (-1, 1):
        cuts.append(G.cutter(G.prism, [(-0.0705, 0.0365), (-0.1450, 0.0365), (-0.1480, 0.0330), (-0.1450, 0.0270), (-0.0705, 0.0270)], 0.0016, sx * 0.0134, 'poly'))   # dust-cover flat
    cutall(G, frame, cuts)
    G.rail(0, 0.0172, -0.090, -0.148, w=0.019, mat=CP, side='B', pitch=0.0098)
    # beavertail tang over the web of the hand
    G.prism([(0.024, 0.0395), (0.034, 0.0395), (0.046, 0.0368), (0.0545, 0.0314), (0.0562, 0.0268), (0.0535, 0.0228), (0.0470, 0.0185), (0.0415, 0.0110), (0.0360, 0.0050), (0.0240, 0.0120)], 0.0225, 0, CP, bev=0.0028, seg=3, name='tang')
    # steel chassis window (right) + pins
    G.box(0.0006, 0.0042, 0.0118, 0.0135, 0.0318, -0.0835, ST, bev=0.0001)
    for sx in (-1, 1):
        pin(G, sx * 0.0135, 0.0303, -0.0505, 0.0017)
        pin(G, sx * 0.0135, 0.0255, -0.0085, 0.0015)
        pin(G, sx * 0.0135, 0.0328, 0.0205, 0.0016)
    # controls (black): long slide catch (left), takedown lever (left), ambi manual safety, magazine button
    side_prism(G, [(-0.0505, 0.0388), (-0.0555, 0.0372), (-0.0545, 0.0348), (-0.0160, 0.0348), (-0.0085, 0.0334), (-0.0035, 0.0346), (-0.0030, 0.0384), (-0.0150, 0.0390)], 0.0018, -0.0143, K, name='catch')
    G.box(0.0024, 0.0016, 0.007, -0.0156, 0.0352, -0.0065, K, bev=0.0004)                                          # catch thumb shelf
    xcyl(G, 0.0040, 0.0018, -0.0142, 0.0332, -0.0640, 16, K, 'body', 0.0004)
    side_prism(G, [(-0.0640, 0.0360), (-0.0690, 0.0350), (-0.0770, 0.0300), (-0.0760, 0.0286), (-0.0660, 0.0318), (-0.0615, 0.0310)], 0.0016, -0.0152, K, name='takedown')
    for sx in (-1, 1):
        xcyl(G, 0.0036, 0.0016, sx * 0.0141, 0.0335, 0.0195, 16, K, 'body', 0.0004)
        side_prism(G, [(0.0170, 0.0360), (0.0240, 0.0358), (0.0290, 0.0335), (0.0272, 0.0312), (0.0175, 0.0315)], 0.0018, sx * 0.0153, K, name='safety')
    mrb = G.extrude(rrect(0.0070, 0.0070, 0.0022, 3), -0.0118, -0.0157, K, bev=0.0006, name='magbtn')                 # magazine button (left)
    _xform_three(mrb, rot=(0, PI / 2, 0)); _xform_three(mrb, rot=(-0.3, 0, 0)); _xform_three(mrb, loc=(0.0, 0.0105, -0.0005))
    # ---------------- trigger guard (rounded square, undercut) + trigger
    go = [(-0.0665, 0.0175), (-0.0670, 0.0040), (-0.0668, -0.0040)] + qb((-0.0668, -0.0040), (-0.0664, -0.0108), (-0.0590, -0.0110), 4)[1:] + \
         [(-0.0190, -0.0110)] + qb((-0.0190, -0.0110), (-0.0070, -0.0105), (-0.0020, -0.0010), 4)[1:] + [(0.0010, 0.0080), (0.0020, 0.0175)]
    guard = G.prism(go, 0.0148, 0, CP, bev=0.0021, seg=2, name='guard')
    gi = [(-0.0628, 0.0195), (-0.0632, -0.0030)] + qb((-0.0632, -0.0030), (-0.0628, -0.0074), (-0.0580, -0.0076), 4)[1:] + [(-0.0200, -0.0076)] + \
         qb((-0.0200, -0.0076), (-0.0105, -0.0072), (-0.0068, 0.0000), 4)[1:] + [(-0.0058, 0.0080), (-0.0060, 0.0195)]
    hcut(G, guard, G.cutter(G.prism, gi, 0.04, 0, 'poly'))
    trig = qb((-0.0338, 0.0172), (-0.0398, 0.0050), (-0.0322, -0.0058), 5) + qb((-0.0284, -0.0062), (-0.0336, 0.0050), (-0.0272, 0.0172), 5)
    G.prism(trig, 0.0062, 0, K, bev=0.0012, seg=2, name='trigger')
    # ---------------- grip (lofted around the magazine axis) + stippled panels
    P, TILT = (0.015, 0.012), 0.30
    st = [(-0.0080, 0.0236, 0.0250, 0.0262), (0.0040, 0.0230, 0.0258, 0.0282), (0.0160, 0.0222, 0.0264, 0.0298), (0.0300, 0.0222, 0.0272, 0.0306),
          (0.0500, 0.0222, 0.0278, 0.0309), (0.0680, 0.0224, 0.0272, 0.0307), (0.0790, 0.0228, 0.0266, 0.0303), (0.0838, 0.0224, 0.0258, 0.0294)]
    grip = grip_loft(G, P, TILT, st, CP, 'body', n=28, p=3.3, rotate=False)
    cutall(G, grip, [lbox(G, P, 0.0222, 0.03, 0.0345, 0, 0.0838, 0.0, part=None, bev=0.0)])
    grip['bev'] = 0.0008; grip['seg'] = 1; grip['sharp'] = 50
    grip_rot(grip, P, TILT)
    side = G.cutter(G.prism, [(P[1] + 0.0015 + u, P[0] - 0.0475 + v) for u, v in rrect(0.032, 0.062, 0.007, 4)], 0.06, 0, 'poly')
    front = lbox(G, P, 0.0215, 0.056, 0.02, 0, 0.050, 0.0285, part=None, bev=0.0)
    back = lbox(G, P, 0.0215, 0.060, 0.02, 0, 0.050, -0.0330, part=None, bev=0.0)
    grip_panels(G, P, TILT, st, [side, front, back], CX, 'body', n=28, p=3.3)
    # ---------------- magazine (pivot = well axis at the frame, as before)
    mg = []
    body = G.loft([[(x, P[0] - v, P[1] - 0.0010 + z) for x, z in rrect(w, d, 0.0045, 3)] for v, w, d in ((0.0840, 0.0212, 0.0322), (0.0, 0.0212, 0.0322), (-0.004, 0.0205, 0.0316))],
                  'a_steeld', 'mag', name='magbody', sharp=50); body['bev'] = 0.0005
    mg.append(body)
    lips = G.loft([[(x, P[0] - v, P[1] - 0.0010 + z) for x, z in rrect(w, d, 0.003, 3)] for v, w, d in ((-0.004, 0.0205, 0.0316), (-0.0085, 0.0135, 0.0308), (-0.0095, 0.0125, 0.0302))],
                  'a_steeld', 'mag', name='lips', sharp=50)
    hcut(G, lips, lbox(G, P, 0.0095, 0.012, 0.04, 0, -0.008, 0.004, part=None, bev=0.0))
    mg.append(lips)
    for i in range(5):
        mg.append(lbox(G, P, 0.0042, 0.0030, 0.0008, 0, 0.012 + i * 0.0135, -0.0168, mat='a_brass', part='mag', bev=0.0))   # witness holes (rear, cases inside)
    bp = G.prism([(P[1] - 0.0226, P[0] - 0.0838), (P[1] - 0.0240, P[0] - 0.0868), (P[1] - 0.0232, P[0] - 0.0905), (P[1] + 0.0190, P[0] - 0.0905), (P[1] + 0.0198, P[0] - 0.0868), (P[1] + 0.0190, P[0] - 0.0838)],
                 0.0262, 0, 'a_poly', 'mag', bev=0.0015, seg=2, name='baseplate')
    mg.append(bp)
    mg += list(cartridge(G, 0, P[0] + 0.0052, P[1] + 0.011, 0.0048, 0.0185, 0.011, tilt=0.0, neck=0.93))
    mg.append(lbox(G, P, 0.012, 0.004, 0.024, 0, -0.001, 0.0, mat='a_poly', part='mag', bev=0.0005))
    for ob in mg:
        grip_rot(ob, P, TILT)
    G.pivot('mag', 0, P[0], P[1])
    G.empty('muzzle', 0, BY, -0.17)
    G.empty('sight_anchor', 0, 0.08, -0.1)
    G.empty('eject', 0.02, 0.06, -0.06)
    return G



# ================================================================== revolver parts (shared by M29 / Blackhawk / 雷帝)
CY, RC = 0.048, 0.0138            # cylinder axis height (= old 'mag' pivot) and chamber circle radius
RBY = CY + RC                     # bore axis: in line with the top chamber


def capsule(G, r, z_hi, z_lo, x, y, seg=12, part=None, mat='steel'):
    """Capsule along z (hemispherical ends) — ball-end-mill flute cutter."""
    prof = [(0.0, z_hi + r)] + [(r * math.sin(PI / 2 * k / 4), z_hi + r * math.cos(PI / 2 * k / 4)) for k in range(1, 5)] + \
           [(r * math.cos(PI / 2 * k / 4), z_lo - r * math.sin(PI / 2 * k / 4)) for k in range(0, 4)] + [(0.0, z_lo - r)]
    prof = sorted(prof, key=lambda p: -p[1])
    return G.lathe(prof, x, y, seg, mat, part, 0.0, name='capsule')


def revolver_cylinder(G, R, z0, z1, mat, rch=0.0058, flutes=True, notches=True, band=None, loaded=True, seg=48):
    """6-shot cylinder (part 'mag', pivot = its axis): chamfered ends, ball-end flutes between the chambers, bolt notches
    with lead-in grooves over each chamber, extractor star + centre hub at the rear, case heads with primers, bullet noses
    visible in the chamber mouths. The top chamber (90 deg) lines up with the bore."""
    prof = [(0.0, z0), (R - 0.0026, z0), (R - 0.0004, z0 - 0.0022), (R, z0 - 0.0034), (R, z1 + 0.0026), (R - 0.0016, z1), (0.0, z1)]
    cyl = G.lathe(prof, 0, CY, seg, mat, 'mag', bev=0.0003, name='cyl', sharp=25)
    cuts = []
    for i in range(6):
        a = PI / 2 + i * PI / 3
        cuts.append(G.cutter(G.cyl, rch, abs(z1 - z0) + 0.01, RC * math.cos(a), CY + RC * math.sin(a), (z0 + z1) / 2, 'z', 20))
    hcut(G, cyl, G.join_cutters(cuts))                                                                       # chambers (disjoint)
    hcut(G, cyl, G.cutter(G.lathe, [(0.0, z0 + 0.001), (0.0128, z0 + 0.001), (0.0128, z0 - 0.0016), (0.0030, z0 - 0.0016), (0.0030, z0 - 0.008), (0.0, z0 - 0.008)], 0, CY, 36))   # star recess + centre bore
    if flutes:
        fl = []
        for i in range(6):
            a = PI / 2 + PI / 6 + i * PI / 3
            fl.append(capsule(G, 0.0043, z0 - 0.0135, z1 + 0.0085, (R + 0.0013) * math.cos(a), CY + (R + 0.0013) * math.sin(a)))
        hcut(G, cyl, G.join_cutters(fl))
    if notches:
        nc = []
        for i in range(6):
            a = PI / 2 + i * PI / 3
            for L, zc, w, d in ((0.0048, z0 - 0.0115, 0.0034, 0.0024), (0.0080, z0 - 0.0045, 0.0014, 0.0014)):
                c = G.cutter(G.box, w, d, L, 0, R, zc)
                _xform_three(c, rot=(0, 0, a - PI / 2)); _xform_three(c, loc=(0, CY, 0))
                nc.append(c)
        hcut(G, cyl, G.join_cutters(nc))
    cyl['seg'] = 1
    # extractor star (6 arms between the chambers) + ratchet hub
    star = G.lathe([(0.0, z0 + 0.0002), (0.0125, z0 + 0.0002), (0.0125, z0 - 0.0016), (0.0, z0 - 0.0016)], 0, CY, 36, 'a_steel', 'mag', bev=0.0, name='star')
    hcut(G, star, G.join_cutters([G.cutter(G.cyl, rch + 0.0007, 0.01, RC * math.cos(PI / 2 + i * PI / 3), CY + RC * math.sin(PI / 2 + i * PI / 3), z0, 'z', 18) for i in range(6)] +
                                 [G.cutter(G.cyl, 0.0026, 0.01, 0, CY, z0, 'z', 10)]))
    hub = G.lathe([(0.0026, z0 + 0.0001), (0.0052, z0 + 0.0001), (0.0052, z0 + 0.0013), (0.0026, z0 + 0.0013)], 0, CY, 6, 'a_steel', 'mag', bev=0.0, closed=True, name='ratchet')
    for i in range(6):
        a = PI / 2 + i * PI / 3
        x, y = RC * math.cos(a), CY + RC * math.sin(a)
        if loaded:
            G.lathe([(0.0, z0 + 0.0011), (rch + 0.0004, z0 + 0.0011), (rch + 0.0004, z0 - 0.0001), (rch - 0.0002, z0 - 0.0003), (rch - 0.0002, z0 - 0.004), (0.0, z0 - 0.004)],
                    x, y, 20, 'a_brass', 'mag', bev=0.0, name='rim')
            G.lathe([(0.0, z0 + 0.0013), (0.0021, z0 + 0.0013), (0.0021, z0 + 0.0007), (0.0, z0 + 0.0007)], x, y, 12, 'a_nickel', 'mag', bev=0.0, name='primer')
            G.lathe([(0.0, z1 + 0.0032), (0.0018, z1 + 0.0034), (0.0038, z1 + 0.0042), (rch - 0.0004, z1 + 0.0058), (rch - 0.0004, z1 + 0.0110), (0.0, z1 + 0.0110)], x, y, 16, 'a_copper', 'mag', bev=0.0, name='bullet')
    if band:
        G.lathe([(R - 0.0004, z0 - 0.019), (R + 0.0006, z0 - 0.019), (R + 0.0006, z0 - 0.025), (R - 0.0004, z0 - 0.025)], 0, CY, seg, band, 'mag', bev=0.0002, closed=True, name='band')
    # ejector rod (rides with the cylinder / crane), knurled head hidden in the shroud
    G.lathe([(0.0, z1 + 0.001), (0.0031, z1 + 0.001), (0.0031, z1 - 0.026), (0.0, z1 - 0.026)], 0, CY, 12, 'a_steel', 'mag', bev=0.0002, name='rod')
    G.pivot('mag', 0, CY, (z0 + z1) / 2)
    return cyl


def rev_barrel(G, z0, z1, r0, r1, mat, rib_w=0.0086, rib_h=0.0038, rib=True, seg=32):
    """Round barrel on the RBY axis (shank ring at the frame), recessed crown and bore, optional matted top rib."""
    br = G.lathe([(r0 + 0.0008, z0), (r0 + 0.0008, z0 - 0.012), (r0, z0 - 0.0135), (r1, z1 + 0.0015), (r1 - 0.0012, z1), (0.0, z1)], 0, RBY, seg, mat, bev=0.0004, name='barrel')
    hcut(G, br, G.cutter(G.lathe, [(0.0, z1 + 0.06), (0.0055, z1 + 0.06), (0.0055, z1 + 0.0016), (0.0072, z1 - 0.001), (0.0, z1 - 0.001)], 0, RBY, 24))
    br['seg'] = 1
    rb = None
    if rib:
        top = RBY + r1 + rib_h
        rp = [(-rib_w / 2, RBY + r1 - 0.002), (rib_w / 2, RBY + r1 - 0.002), (rib_w / 2, top - 0.0008), (rib_w / 2 - 0.0008, top), (-rib_w / 2 + 0.0008, top), (-rib_w / 2, top - 0.0008)]
        rb = G.extrude(rp, z0 - 0.004, z1 + 0.0008, mat, bev=0.0004, name='rib')
        n = int((z0 - z1 - 0.02) / 0.0026)
        hcut(G, rb, G.join_cutters([G.cutter(G.box, rib_w * 0.8, 0.0012, 0.0011, 0, top, z0 - 0.012 - i * 0.0026) for i in range(n)]))   # matted (cross-serrated) top
        rb['bev'] = 0.0003; rb['seg'] = 1
    return br, rb


def adj_rear_sight(G, z, strap_y, top_y, mat='a_bluedm', w=0.0145, notch=0.0032, outline=True, ears=0.0):
    """Micro-adjustable rear sight: leaf along the top strap, blade with a square notch (white outline), windage screw (right),
    elevation screw on the leaf; optional protective ears (Blackhawk)."""
    G.prism([(z + 0.004, strap_y), (z - 0.028, strap_y), (z - 0.030, strap_y + 0.0022), (z - 0.006, strap_y + 0.0032), (z + 0.004, strap_y + 0.0030)], 0.0096, 0, mat, bev=0.0004, seg=1, name='leaf')
    bl = G.prism([(z + 0.0045, strap_y + 0.0012), (z - 0.0010, strap_y + 0.0012), (z - 0.0010, top_y), (z + 0.0040, top_y), (z + 0.0046, top_y - 0.0008)], w, 0, mat, bev=0.0004, seg=1, name='blade')
    hcut(G, bl, G.cutter(G.box, notch, 0.006, 0.02, 0, top_y + 0.0005 - 0.0003, z))
    hcut(G, bl, G.join_cutters([G.cutter(G.box, 0.03, 0.0005, 0.0008, 0, strap_y + 0.0024 + i * 0.0009, z + 0.0046) for i in range(int((top_y - strap_y - 0.003) / 0.0009))]))   # serrated face
    if outline:
        G.prism([(z + 0.0047, top_y - 0.0047), (z + 0.0042, top_y - 0.0047), (z + 0.0042, top_y - 0.0028), (z + 0.0047, top_y - 0.0028)], notch + 0.0034, 0, 'a_white', bev=0.0, seg=1, name='outline')
        G.prism([(z + 0.0047, top_y - 0.0028), (z + 0.0042, top_y - 0.0028), (z + 0.0042, top_y - 0.0002), (z + 0.0047, top_y - 0.0002)], notch + 0.0034, 0, 'a_white', bev=0.0, seg=1, name='outline')
        hcut(G, G.parts['body'][-1], G.cutter(G.box, notch, 0.006, 0.02, 0, top_y + 0.0002, z))
    slot_screw(G, w / 2 + 0.0004, (strap_y + top_y) / 2 + 0.0008, z + 0.0015, 0.0016, 'x', 'a_steel', depth=0.0012)
    slot_screw(G, 0, strap_y + 0.0031, z - 0.017, 0.0017, 'y', 'a_steel', depth=0.001)
    if ears:
        for sx in (-1, 1):
            G.prism([(z + 0.006, strap_y - 0.001), (z - 0.026, strap_y - 0.001), (z - 0.024, strap_y + 0.0035), (z - 0.004, top_y - 0.0006), (z + 0.006, top_y - 0.0006)], 0.0026, sx * ears, G.parts['body'][0].data.materials[0].name, bev=0.0004, seg=1, name='ear')


# ================================================================== M29 (revolver)
def revolver():
    """M29-pattern .44 Magnum N-frame double action: deep-blued frame with round recoil shield, right sideplate with slot
    screws, hammer slot, serrated cylinder-release thumbpiece; 7in tapered barrel with matted rib, half-lug ejector
    shroud and recessed crown, pinned red-ramp front, micro-adjustable white-outline rear; colour-case target hammer
    (knurled spur) and smooth combat trigger; checkered wood target stocks. Cylinder ('mag'): fluted, bolt notches,
    extractor star, loaded with brass cases."""
    G = AGun('revolver')
    B, BM, H = 'a_blued', 'a_bluedm', 'a_case'
    W = 0.032
    # ---------------- frame
    fr = [(0.0085, 0.0790), (-0.0505, 0.0790), (-0.0545, 0.0768), (-0.0545, 0.0300), (-0.0525, 0.0232), (-0.0465, 0.0192), (-0.0040, 0.0192), (0.0040, 0.0230),
          (0.0150, 0.0262), (0.0300, 0.0300), (0.0400, 0.0360), (0.0412, 0.0440), (0.0370, 0.0505), (0.0300, 0.0570), (0.0215, 0.0650), (0.0140, 0.0718), (0.0105, 0.0770)]
    frame = G.prism(fr, W, 0, B, bev=0.0018, seg=3, name='frame')
    cutall(G, frame, [G.cutter(G.box, 0.06, 0.0480, 0.0475, 0, 0.0478, -0.0250),                                    # cylinder window
                      G.cutter(G.box, 0.0086, 0.04, 0.034, 0, 0.0720, 0.0260),                                         # hammer slot
                      G.cutter(G.box, 0.0090, 0.012, 0.030, 0, 0.0180, -0.0200)])                                     # trigger slot
    G.lathe([(0.0, 0.0058), (0.0212, 0.0058), (0.0222, 0.0040), (0.0222, -0.0006), (0.0, -0.0006)], 0, CY, 40, B, bev=0.0004, name='shield')   # recoil shield
    hcut(G, G.parts['body'][-1], G.cutter(G.box, 0.05, 0.03, 0.03, 0, 0.0855, 0.0))
    G.cyl(0.0019, 0.0012, 0, RBY, -0.0007, 'z', 12, 'a_steel', bev=0)                                               # firing-pin bushing
    # sideplate (right) + screws, yoke screw
    sp = [(0.0010, 0.0700), (0.0010, 0.0250), (0.0160, 0.0262), (0.0300, 0.0320), (0.0362, 0.0430), (0.0310, 0.0545), (0.0190, 0.0650), (0.0110, 0.0700)]
    G.prism(sp, 0.0008, W / 2, B, bev=0.0003, seg=1, name='sideplate')
    for z, y in ((0.0050, 0.0655), (0.0275, 0.0395), (0.0080, 0.0300)):
        slot_screw(G, W / 2 + 0.0004, y, z, 0.0021, 'x', B, ang=0.5 + z * 20)
    slot_screw(G, W / 2, 0.0262, -0.0475, 0.0019, 'x', B, ang=1.1)
    pin(G, -W / 2, 0.0300, 0.0215, 0.0016, BM); pin(G, -W / 2, 0.0610, 0.0262, 0.0019, BM)
    # cylinder release thumbpiece (left)
    tp = G.prism([(0.0125, 0.0500), (0.0010, 0.0506), (-0.0005, 0.0532), (0.0010, 0.0568), (0.0130, 0.0570), (0.0150, 0.0535)], 0.0030, -W / 2 - 0.0014, BM, bev=0.0006, name='thumbpiece')
    hcut(G, tp, G.join_cutters([G.cutter(G.box, 0.006, 0.010, 0.0008, -W / 2 - 0.003, 0.0535, 0.0110 - i * 0.0017) for i in range(6)]))
    # ---------------- barrel, rib, ejector shroud, front sight
    br, rb = rev_barrel(G, -0.0490, -0.2390, 0.0112, 0.0098, B, rib_w=0.0088, rib_h=0.0036)
    rib_top = RBY + 0.0098 + 0.0036
    sh = G.prism([(-0.0540, RBY - 0.0040), (-0.1160, RBY - 0.0040), (-0.1180, RBY - 0.0095)] + qb((-0.1180, RBY - 0.0095), (-0.1180, CY - 0.0098), (-0.1080, CY - 0.0100), 3)[1:] +
                 [(-0.0560, CY - 0.0100), (-0.0540, CY - 0.0080)], 0.0150, 0, B, bev=0.0012, seg=2, name='shroud')
    hcut(G, sh, G.cutter(G.cyl, 0.0034, 0.03, 0, CY, -0.050, 'z', 12))
    G.lathe([(0.0, -0.1135), (0.0036, -0.1135), (0.0036, -0.1185), (0.0, -0.1185)], 0, CY, 12, 'a_steelk', bev=0.0, name='rodtip')   # knurled rod tip / lock
    fz = -0.2255
    G.prism([(fz + 0.0105, rib_top), (fz - 0.0105, rib_top), (fz - 0.0105, rib_top + 0.0024), (fz + 0.0105, rib_top + 0.0024)], 0.0080, 0, BM, bev=0.0005, name='fbase')
    G.prism([(fz + 0.0085, rib_top + 0.0022), (fz - 0.0080, rib_top + 0.0022), (fz - 0.0080, 0.0836), (fz - 0.0045, 0.0838)], 0.0034, 0, BM, bev=0.0003, seg=1, name='ramp')
    G.prism([(fz - 0.0030, 0.0786), (fz - 0.0042, 0.0786), (fz - 0.0074, 0.0834), (fz - 0.0050, 0.0834)], 0.0036, 0, 'a_red', bev=0.0, seg=1, name='insert')
    xcyl(G, 0.0009, 0.0084, 0, rib_top + 0.0012, fz - 0.0040, 10, 'a_steel', 'body', 0.0)
    # ---------------- rear sight on the top strap
    adj_rear_sight(G, 0.0010, 0.0790, 0.0846)
    # ---------------- hammer (colour-case, knurled target spur) + trigger
    G.prism([(0.0110, 0.0560), (0.0230, 0.0545), (0.0330, 0.0600), (0.0400, 0.0660), (0.0445, 0.0720), (0.0420, 0.0752), (0.0300, 0.0735), (0.0200, 0.0760),
             (0.0130, 0.0748), (0.0095, 0.0690), (0.0090, 0.0630)], 0.0078, 0, H, bev=0.0007, name='hammer')
    G.prism([(0.0330, 0.0688), (0.0450, 0.0703), (0.0508, 0.0742), (0.0494, 0.0778), (0.0420, 0.0768), (0.0330, 0.0742)], 0.0125, 0, 'a_casek', bev=0.0009, name='spur')
    xcyl(G, 0.0026, W + 0.0006, 0, 0.0565, 0.0175, 14, BM)                                                         # hammer pivot pin
    trig = qb((-0.0205, 0.0192), (-0.0285, 0.0070), (-0.0215, -0.0025), 5) + qb((-0.0158, -0.0025), (-0.0218, 0.0070), (-0.0140, 0.0192), 5)
    G.prism(trig, 0.0088, 0, H, bev=0.0016, seg=2, name='trigger')
    # trigger guard (round, integral look)
    go = [(-0.0440, 0.0200), (-0.0452, 0.0080)] + qb((-0.0452, 0.0080), (-0.0458, -0.0068), (-0.0320, -0.0072), 5)[1:] + [(-0.0100, -0.0072)] + \
         qb((-0.0100, -0.0072), (0.0012, -0.0068), (0.0040, 0.0080), 5)[1:] + [(0.0048, 0.0200)]
    gi = [(-0.0408, 0.0212), (-0.0418, 0.0080)] + qb((-0.0418, 0.0080), (-0.0422, -0.0036), (-0.0318, -0.0040), 5)[1:] + [(-0.0106, -0.0040)] + \
         qb((-0.0106, -0.0040), (-0.0016, -0.0036), (0.0008, 0.0080), 5)[1:] + [(0.0014, 0.0212)]
    guard = G.prism(go, 0.0098, 0, B, bev=0.0018, seg=2, name='guard')
    hcut(G, guard, G.cutter(G.prism, gi, 0.04, 0, 'poly'))
    # ---------------- checkered wood target stocks (lofted, wrap the grip frame) + stock screw
    P, TILT = (0.030, 0.026), 0.36
    st = [(-0.004, 0.0255, 0.0150, 0.0300), (0.008, 0.0265, 0.0185, 0.0345), (0.024, 0.0220, 0.0200, 0.0368), (0.048, 0.0210, 0.0210, 0.0372),
          (0.072, 0.0218, 0.0215, 0.0368), (0.090, 0.0230, 0.0222, 0.0360), (0.100, 0.0225, 0.0215, 0.0340), (0.104, 0.0200, 0.0190, 0.0300)]
    grip_loft(G, P, TILT, st, 'a_goncalos', 'body', n=28, p=2.6, name='stocks')
    side = G.cutter(G.prism, [(P[1] + 0.0005 + u, P[0] - 0.056 + v) for u, v in rrect(0.030, 0.066, 0.010, 4)], 0.07, 0, 'poly')
    grip_panels(G, P, TILT, st, [side], 'a_goncalo', 'body', n=28, p=2.6)
    sc = slot_screw(G, -0.0186, 0, 0, 0.0030, 'x', B, depth=0.0014)
    nut = G.lathe([(0.0, -0.0007), (0.0030, -0.0007), (0.0030, 0.0004), (0.0022, 0.0007), (0.0, 0.0007)], 0, 0, 16, B, bev=0.0, name='nut')
    _xform_three(nut, rot=(0, PI / 2, 0)); _xform_three(nut, loc=(0.0186, 0, 0))
    for ob in (sc, nut):
        _xform_three(ob, loc=(0, P[0] - 0.052, P[1]))
        grip_rot(ob, P, TILT)
    # ---------------- cylinder ('mag', pivot = its axis as before)
    revolver_cylinder(G, 0.0226, -0.0020, -0.0480, B)
    G.empty('muzzle', 0, RBY, -0.240)
    G.empty('sight_anchor', 0, 0.0835, -0.1)
    G.empty('eject', 0.02, 0.06, -0.03)
    return G



# ================================================================== Desert Eagle .44 (pistol variant)
def pistol_deagle():
    """Desert Eagle Mark XIX-pattern .44 Magnum, brushed stainless: fixed trapezoid-section barrel with long side channels,
    cross-slotted top rail and dovetailed front blade, recessed crown; slide with raked V serrations, right ejection port
    showing the multi-lug rotating bolt, slide-mounted ambi safety drums, combat rear sight; frame with full dust cover,
    barrel latch, slide stop, exposed ring hammer, beavertail; squared hooked guard; wrap-around black rubber grip;
    steel magazine with polymer base."""
    G = AGun('pistol_deagle')
    S, SM, K, N = 'a_stain', 'a_stainm', 'a_rubber', 'a_nitride'
    BY = 0.056
    # ---------------- fixed barrel (body)
    bx = [(-0.0158, 0.0400), (0.0158, 0.0400), (0.0158, 0.0565), (0.0108, 0.0700), (0.0078, 0.0745), (-0.0078, 0.0745), (-0.0108, 0.0700), (-0.0158, 0.0565)]
    brl = G.extrude(bx, -0.0640, -0.2120, S, bev=0.0008, name='barrel')
    cuts = [G.cutter(G.lathe, [(0.0, -0.18), (0.0058, -0.18), (0.0058, -0.2104), (0.0074, -0.2125), (0.0, -0.2125)], 0, BY, 24)]
    for sx in (-1, 1):
        cuts.append(G.cutter(G.prism, [(-0.088, 0.0520), (-0.188, 0.0520), (-0.192, 0.0480), (-0.188, 0.0440), (-0.088, 0.0440), (-0.084, 0.0480)], 0.0024, sx * 0.0158, 'poly'))   # side channel
        c = G.cutter(G.box, 0.012, 0.06, 0.012, 0, 0, 0)
        _xform_three(c, rot=(0, PI / 4, 0)); _xform_three(c, loc=(sx * 0.0198, 0.050, -0.2155))                     # front corner chamfer
        cuts.append(c)
    cutall(G, brl, cuts)
    G.rail(0, 0.0815, -0.0745, -0.2005, w=0.0130, mat=S, pitch=0.009)
    G.prism([(-0.1950, 0.0812), (-0.2040, 0.0812), (-0.2040, 0.0880), (-0.2000, 0.0895), (-0.1972, 0.0895)], 0.0042, 0, N, bev=0.0004, seg=1, name='fsight')
    G.box(0.0110, 0.0030, 0.0090, 0, 0.0820, -0.1995, N, bev=0.0004)                                                  # front sight dovetail block
    xcyl(G, 0.0009, 0.0112, 0, 0.0820, -0.1995, 10, 'a_steel', 'body', 0.0)
    # ---------------- slide (rear section, pivot / travel as before)
    sl = [(-0.0168, 0.0400), (0.0168, 0.0400), (0.0168, 0.0712), (0.0140, 0.0770), (0.0100, 0.0800), (-0.0100, 0.0800), (-0.0140, 0.0770), (-0.0168, 0.0712)]
    slide = G.extrude(sl, 0.0300, -0.0660, SM, 'slide', bev=0.0008, name='slide')
    cuts = [G.cutter(G.prism, [(-0.0470, 0.0830), (-0.0700, 0.0830), (-0.0700, 0.0560)], 0.05, 0, 'poly'),
            G.cutter(G.box, 0.0130, 0.0175, 0.0330, 0.0142, 0.0700, -0.0310),                                       # ejection port (right / top-right)
            G.cutter(G.cyl, 0.0026, 0.01, 0, 0.0620, 0.031, seg=12)]
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.0016, 0.0030, 0.12, sx * 0.0168, 0.0412, -0.02))
    cutall(G, slide, cuts)
    vserr(G, slide, [0.0255 - i * 0.0036 for i in range(9)], 0.0170, 0.0555, 0.0215, s=0.0019, rake=-0.32)
    # rotating bolt in the port (bright steel, lugs)
    G.lathe([(0.0, -0.014), (0.0090, -0.014), (0.0090, -0.048), (0.0076, -0.0495), (0.0, -0.0495)], 0, 0.0652, 24, 'a_steel', 'slide', bev=0.0003, name='bolt')
    for i in range(5):
        lug = G.box(0.0030, 0.0030, 0.0040, 0, 0.0098, -0.0470)
        _xform_three(lug, rot=(0, 0, -0.5 + i * 0.55)); _xform_three(lug, loc=(0, 0.0652, 0))
        to_part(G, lug, 'slide'); lug.data.materials[0] = amat('a_steel')
    # combat rear sight (dovetail) with white dots + safety drums / levers
    rs = G.prism([(0.0262, 0.0800), (0.0150, 0.0800), (0.0150, 0.0880), (0.0170, 0.0888), (0.0248, 0.0888), (0.0264, 0.0872)], 0.0190, 0, N, 'slide', bev=0.0005, name='rsight')
    hcut(G, rs, G.cutter(G.box, 0.0044, 0.0060, 0.03, 0, 0.0895, 0.02))
    for sx in (-1, 1):
        zdot(G, sx * 0.0062, 0.0856, 0.0265, 0.0010, 'slide', 'a_white')
        xcyl(G, 0.0048, 0.0030, sx * 0.0182, 0.0668, 0.0205, 18, SM, 'slide', 0.0005)
        G.prism([(0.0180, 0.0700), (0.0300, 0.0708), (0.0345, 0.0690), (0.0330, 0.0660), (0.0200, 0.0645)], 0.0026, sx * 0.0194, SM, 'slide', bev=0.0006, name='safety')
    G.pivot('slide', 0, 0.055, -0.07)
    # ---------------- frame with full dust cover, tang, hammer
    fr = [(0.0300, 0.0405), (-0.1680, 0.0405), (-0.1720, 0.0370), (-0.1720, 0.0280), (-0.1650, 0.0210), (-0.0780, 0.0210), (-0.0050, 0.0150),
          (0.0080, 0.0220), (0.0300, 0.0300)]
    frame = G.prism(fr, 0.0330, 0, SM, bev=0.0018, seg=2, name='frame')
    hcut(G, frame, G.join_cutters([G.cutter(G.prism, [(-0.0880, 0.0350), (-0.1560, 0.0350), (-0.1600, 0.0300), (-0.1560, 0.0250), (-0.0880, 0.0250)], 0.0016, sx * 0.0165, 'poly') for sx in (-1, 1)]))
    G.prism([(0.0260, 0.0405), (0.0360, 0.0405), (0.0480, 0.0380), (0.0580, 0.0320), (0.0600, 0.0265), (0.0560, 0.0225), (0.0480, 0.0170), (0.0400, 0.0080), (0.0300, 0.0060), (0.0240, 0.0150)],
            0.0250, 0, SM, bev=0.0030, seg=3, name='tang')
    hm = G.prism([(0.0300, 0.0440), (0.0400, 0.0450), (0.0460, 0.0560), (0.0500, 0.0700), (0.0485, 0.0765), (0.0440, 0.0775), (0.0400, 0.0740), (0.0380, 0.0640), (0.0300, 0.0600)],
                 0.0090, 0, S, bev=0.0008, name='hammer')
    cutall(G, hm, [G.cutter(G.cyl, 0.0030, 0.02, 0, 0.0715, 0.0450, 'x', 14)] +
           [G.cutter(G.box, 0.02, 0.0008, 0.0010, 0, 0.0778 - i * 0.0012, 0.0465 - i * 0.0010, rot=(0.7, 0, 0)) for i in range(4)])
    for sx in (-1, 1):
        pin(G, sx * 0.0165, 0.0305, -0.0480, 0.0021, SM)
        pin(G, sx * 0.0165, 0.0335, 0.0205, 0.0019, SM)
        pin(G, sx * 0.0165, 0.0260, -0.0130, 0.0016, SM)
    # barrel latch (left, front of the guard), slide stop (left), magazine button (left)
    xcyl(G, 0.0058, 0.0022, -0.0175, 0.0305, -0.0790, 20, S, 'body', 0.0005)
    G.prism([(-0.0780, 0.0330), (-0.0905, 0.0322), (-0.0905, 0.0282), (-0.0780, 0.0280)], 0.0018, -0.0188, S, bev=0.0005, name='latch')
    G.prism([(-0.0560, 0.0395), (-0.0600, 0.0375), (-0.0560, 0.0350), (-0.0160, 0.0350), (-0.0080, 0.0335), (-0.0030, 0.0352), (-0.0030, 0.0390), (-0.0160, 0.0396)], 0.0020, -0.0175, S, bev=0.0005, name='stop')
    mrb = G.extrude(rrect(0.0075, 0.0075, 0.0024, 3), -0.0150, -0.0188, S, bev=0.0007, name='magbtn')
    _xform_three(mrb, rot=(0, PI / 2, 0)); _xform_three(mrb, rot=(-0.3, 0, 0)); _xform_three(mrb, loc=(0.0, 0.0090, 0.0010))
    # ---------------- squared, hooked trigger guard + trigger
    go = [(-0.0770, 0.0170), (-0.0790, 0.0020), (-0.0815, -0.0010), (-0.0820, -0.0060), (-0.0790, -0.0090), (-0.0770, -0.0150)] + qb((-0.0770, -0.0150), (-0.0760, -0.0175), (-0.0700, -0.0178), 3)[1:] + \
         [(-0.0200, -0.0178)] + qb((-0.0200, -0.0178), (-0.0080, -0.0172), (-0.0030, -0.0080), 4)[1:] + [(0.0000, 0.0060), (0.0010, 0.0170)]
    gi = [(-0.0735, 0.0190), (-0.0738, -0.0110)] + qb((-0.0738, -0.0110), (-0.0735, -0.0140), (-0.0690, -0.0142), 3)[1:] + [(-0.0205, -0.0142)] + \
         qb((-0.0205, -0.0142), (-0.0110, -0.0138), (-0.0068, -0.0070), 4)[1:] + [(-0.0050, 0.0060), (-0.0052, 0.0190)]
    guard = G.prism(go, 0.0118, 0, SM, bev=0.0020, seg=2, name='guard')
    hcut(G, guard, G.cutter(G.prism, gi, 0.04, 0, 'poly'))
    trig = qb((-0.0355, 0.0160), (-0.0420, 0.0030), (-0.0345, -0.0080), 5) + qb((-0.0300, -0.0082), (-0.0355, 0.0030), (-0.0285, 0.0160), 5)
    G.prism(trig, 0.0070, 0, 'a_steel', bev=0.0012, seg=2, name='trigger')
    # ---------------- wrap-around rubber grip (lofted) with moulded panels
    P, TILT = (0.015, 0.012), 0.30
    st = [(-0.0080, 0.0270, 0.0300, 0.0300), (0.0050, 0.0272, 0.0315, 0.0330), (0.0200, 0.0268, 0.0322, 0.0350), (0.0450, 0.0268, 0.0328, 0.0358),
          (0.0680, 0.0272, 0.0326, 0.0356), (0.0830, 0.0278, 0.0318, 0.0350), (0.0900, 0.0272, 0.0306, 0.0338), (0.0930, 0.0250, 0.0285, 0.0310)]
    grip = grip_loft(G, P, TILT, st, K, 'body', n=28, p=3.0, rotate=False)
    cutall(G, grip, [lbox(G, P, 0.0200, 0.03, 0.0380, 0, 0.0930, 0.0, part=None, bev=0.0)])
    grip['bev'] = 0.0010; grip['seg'] = 1; grip['sharp'] = 50
    grip_rot(grip, P, TILT)
    side = G.cutter(G.prism, [(P[1] + 0.0010 + u, P[0] - 0.052 + v) for u, v in rrect(0.040, 0.070, 0.010, 4)], 0.08, 0, 'poly')
    grip_panels(G, P, TILT, st, [side], 'a_polyp', 'body', n=28, p=3.0)
    # ---------------- magazine (pivot = well axis, as before)
    mg = []
    body = G.loft([[(x, P[0] - v, P[1] + 0.0005 + z) for x, z in rrect(w, d, 0.0040, 3)] for v, w, d in ((0.0935, 0.0182, 0.0360), (0.0, 0.0182, 0.0360), (-0.004, 0.0176, 0.0354))],
                  'a_stainm', 'mag', name='magbody', sharp=50); body['bev'] = 0.0005
    mg.append(body)
    mg.append(G.prism([(P[1] - 0.0220, P[0] - 0.0935), (P[1] - 0.0232, P[0] - 0.0970), (P[1] - 0.0225, P[0] - 0.1010), (P[1] + 0.0218, P[0] - 0.1010), (P[1] + 0.0226, P[0] - 0.0970), (P[1] + 0.0218, P[0] - 0.0935)],
                      0.0280, 0, 'a_poly', 'mag', bev=0.0015, seg=2, name='baseplate'))
    mg += list(cartridge(G, 0, P[0] + 0.0055, P[1] + 0.0170, 0.0058, 0.0270, 0.0100, tilt=0.0, neck=0.95))
    for ob in mg:
        grip_rot(ob, P, TILT)
    G.pivot('mag', 0, P[0], P[1])
    G.empty('muzzle', 0, BY, -0.214)
    G.empty('sight_anchor', 0, 0.087, -0.1)
    G.empty('eject', 0.02, 0.07, -0.03)
    return G



# ================================================================== shared SMG pieces
def drum_diopter(G, z, y_c, y_line, part='body', mat='a_parkb', r=0.0102):
    """HK-style rotary rear drum on a base block: knurled rim, aperture bored through on the sight line, detent knob."""
    G.box(0.0170, y_c - 0.0800 + 0.002, 0.0220, 0, (y_c + 0.0800) / 2 - 0.001, z, mat, part, bev=0.0010, chamfer=0.0018)
    d = G.lathe([(0.0, -0.0075), (r - 0.0008, -0.0075), (r, -0.0067), (r, 0.0067), (r - 0.0008, 0.0075), (0.0, 0.0075)], 0, 0, 24, mat, part, bev=0.0, name='drum', sharp=40)
    _xform_three(d, rot=(0, PI / 2, 0)); _xform_three(d, loc=(0, y_c, z))
    hcut(G, d, G.cutter(G.cyl, 0.0014, 0.03, 0, y_line, z, 'z', 12))                                      # aperture
    cuts = []
    for i in range(12):                                                                                    # rim grooves
        c = G.cutter(G.box, 0.0172, 0.0014, 0.0014, 0, 0, 0)
        _xform_three(c, rot=(PI / 4, 0, 0)); _xform_three(c, loc=(0, r, 0))
        _xform_three(c, rot=(i * PI / 6 + PI / 12, 0, 0)); _xform_three(c, loc=(0, y_c, z))
        cuts.append(c)
    hcut(G, d, G.join_cutters(cuts))
    d['seg'] = 1
    xcyl(G, 0.0030, 0.0040, 0.0105, y_c, z, 12, 'a_steel', part, 0.0003)


def hooded_post(G, z, y_base, y_line, part='body', mat='a_parkb', r=0.0102):
    """Ring-hooded front post (HK / UZI style) on a base clamped round the cocking tube / barrel."""
    tube(G, r, r + 0.0022, z + 0.0060, z - 0.0060, 0, y_line, 28, mat=mat, part=part, bev=0.0004)
    G.prism([(z + 0.0050, y_base), (z - 0.0050, y_base), (z - 0.0050, y_line - r + 0.0004), (z + 0.0050, y_line - r + 0.0004)], 0.0080, 0, mat, part, bev=0.0005, name='postbase')
    G.prism([(z + 0.0012, y_line - r), (z - 0.0012, y_line - r), (z - 0.0008, y_line - 0.0002), (z + 0.0008, y_line - 0.0002)], 0.0022, 0, mat, part, bev=0.0002, seg=1, name='post')


# ================================================================== MP5A3 (smg)
def smg():
    """MP5A3-pattern 9 mm: stamped receiver (flat sides, round top, pressed ribs, weld dimples) with the bolt visible in
    the right port, cocking tube with left cocking handle, ring-hooded front post, rotary rear drum, claw mount + rail;
    black polymer trigger group with ambi selector and integral guard, slim ribbed tropical handguard, tri-lug barrel,
    steel magwell + paddle, curved 30-rd steel magazine, A3 twin-strut stock with rubber pad."""
    G = AGun('smg')
    PB, PK, K, X = 'a_parkb', 'a_park', 'a_poly', 'a_polyx'
    BY = 0.045
    # ---------------- receiver
    sec = [(-0.0172, 0.0355), (0.0172, 0.0355), (0.0172, 0.0625)] + [(0.0172 * math.cos(PI * k / 12), 0.0625 + 0.0172 * math.sin(PI * k / 12)) for k in range(1, 12)] + [(-0.0172, 0.0625)]
    rec = G.extrude(sec, 0.0505, -0.1420, PB, bev=0.0008, name='receiver')
    cuts = [G.cutter(G.box, 0.010, 0.0175, 0.034, 0.0175, 0.0565, -0.0360)]                                        # ejection port
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.0014, 0.0030, 0.172, sx * 0.0172, 0.0468, -0.0470))                            # pressed rib groove
    cutall(G, rec, cuts)
    for sx in (-1, 1):
        for z in (0.030, -0.006, -0.088, -0.124):
            G.cyl(0.0028, 0.0012, sx * 0.0172, 0.0715, z, 'x', 12, PB, bev=0.0004)                                   # claw-mount dimples
        pin(G, sx * 0.0172, 0.0400, 0.0425, 0.0022, 'a_steel'); pin(G, sx * 0.0172, 0.0400, -0.0920, 0.0022, 'a_steel')
    G.box(0.0110, 0.0150, 0.0330, 0.0120, 0.0560, -0.0360, 'a_steel', bev=0.0005)                                     # bolt head in the port
    G.box(0.0020, 0.0040, 0.0120, 0.0172, 0.0575, -0.0285, 'a_steel', bev=0.0003)                                     # extractor
    G.box(0.0350, 0.0320, 0.0030, 0, 0.0545, 0.0515, PB, bev=0.0008, chamfer=0.004)                                    # end cap
    # ---------------- cocking tube, cocking handle (left, forward), front sight
    ct = G.lathe([(0.0, -0.1300), (0.0142, -0.1300), (0.0142, -0.2560), (0.0130, -0.2600), (0.0, -0.2600)], 0, 0.0665, 28, PB, bev=0.0005, name='ctube')
    slot = G.cutter(G.box, 0.006, 0.010, 0.080, 0, 0.0140, -0.1950)
    _xform_three(slot, rot=(0, 0, PI / 4)); _xform_three(slot, loc=(0, 0.0665, 0))
    hcut(G, ct, slot)
    G.box(0.0040, 0.0050, 0.0105, -0.0108, 0.0773, -0.2290, 'a_steel', bev=0.0005, rot=(0, 0, PI / 4))
    arm = G.box(0.0050, 0.0280, 0.0080, -0.0215, 0.0860, -0.2290, PB, bev=0.0012, rot=(0, 0, PI / 4))
    kn = G.lathe([(0.0, 0.0), (0.0052, 0.0), (0.0056, 0.0030), (0.0056, 0.0105), (0.0046, 0.0130), (0.0, 0.0130)], 0, 0, 16, K, bev=0.0, name='chknob')
    _xform_three(kn, rot=(PI / 2, 0, 0)); _xform_three(kn, loc=(-0.0312, 0.0960, -0.2355))
    G.box(0.0180, 0.0260, 0.0180, 0, 0.0720, -0.2635, PB, bev=0.0012, chamfer=0.0028)                                  # front sight base (clamps tube + barrel)
    G.lathe([(0.0, -0.2545), (0.0118, -0.2545), (0.0118, -0.2725), (0.0, -0.2725)], 0, BY, 24, PB, bev=0.0006, name='fsbase')
    hooded_post(G, -0.2635, 0.0850, 0.0970)
    # ---------------- rear drum + claw mount with rail
    drum_diopter(G, 0.0290, 0.0900, 0.0970)
    G.box(0.0220, 0.0050, 0.0960, 0, 0.0820, -0.0500, 'a_anod', bev=0.0010, chamfer=0.0012)
    for z in (-0.0090, -0.0910):
        for sx in (-1, 1):
            G.prism([(z + 0.0065, 0.0815), (z - 0.0065, 0.0815), (z - 0.0055, 0.0690), (z + 0.0055, 0.0690)], 0.0030, sx * 0.0190, 'a_anod', bev=0.0005, name='claw')
            G.box(0.0045, 0.0030, 0.0100, sx * 0.0172, 0.0695, z, 'a_anod', bev=0.0004)
        xcyl(G, 0.0048, 0.0050, -0.0235, 0.0770, z, 16, 'a_anodk', 'body', 0.0004)                                    # clamp knobs (left)
    G.rail(0, 0.0880, -0.0050, -0.0950, w=0.0200, mat='a_anod')
    # ---------------- polymer trigger group (black) + integral guard, selector
    low = [(0.0505, 0.0360), (-0.0820, 0.0360), (-0.0850, 0.0260), (-0.0800, 0.0140), (-0.0720, 0.0115), (0.0, 0.0115), (0.0300, 0.0150), (0.0480, 0.0240), (0.0520, 0.0320)]
    G.prism(low, 0.0330, 0, K, bev=0.0020, seg=2, name='lower')
    go = [(-0.0790, 0.0130), (-0.0790, -0.0040)] + qb((-0.0790, -0.0040), (-0.0785, -0.0140), (-0.0690, -0.0145), 4)[1:] + [(-0.0100, -0.0145)] + \
         qb((-0.0100, -0.0145), (0.0020, -0.0140), (0.0060, -0.0020), 4)[1:] + [(0.0080, 0.0130)]
    gi = [(-0.0750, 0.0150), (-0.0752, -0.0030)] + qb((-0.0752, -0.0030), (-0.0748, -0.0102), (-0.0680, -0.0105), 4)[1:] + [(-0.0110, -0.0105)] + \
         qb((-0.0110, -0.0105), (-0.0020, -0.0100), (0.0015, -0.0010), 4)[1:] + [(0.0030, 0.0150)]
    guard = G.prism(go, 0.0150, 0, K, bev=0.0020, seg=2, name='guard')
    hcut(G, guard, G.cutter(G.prism, gi, 0.04, 0, 'poly'))
    trig = qb((-0.0385, 0.0115), (-0.0445, 0.0010), (-0.0375, -0.0080), 5) + qb((-0.0330, -0.0082), (-0.0385, 0.0010), (-0.0322, 0.0115), 5)
    G.prism(trig, 0.0062, 0, 'a_steeld', bev=0.0010, seg=2, name='trigger')
    for sx in (-1, 1):
        xcyl(G, 0.0062, 0.0024, sx * 0.0174, 0.0290, 0.0195, 18, K, 'body', 0.0005)
        sel = G.prism([(0.0195, 0.0320), (0.0040, 0.0405), (0.0018, 0.0380), (0.0180, 0.0262)], 0.0026, sx * 0.0193, 'a_steeld', bev=0.0006, name='selector')
        pin(G, sx * 0.0166, 0.0215, -0.0560, 0.0018, 'a_steel')
    # ---------------- magwell + release paddle / button
    mw = G.prism([(-0.1430, 0.0360), (-0.0960, 0.0360), (-0.0960, 0.0040), (-0.1000, 0.0010), (-0.1415, 0.0010), (-0.1450, 0.0045)], 0.0290, 0, PB, bev=0.0012, name='magwell')
    hcut(G, mw, G.cutter(G.box, 0.0222, 0.05, 0.0315, 0, 0.004, -0.1200))
    G.prism([(-0.0955, 0.0060), (-0.0890, 0.0050), (-0.0860, -0.0020), (-0.0900, -0.0040), (-0.0955, -0.0010)], 0.0150, 0, 'a_steeld', bev=0.0008, name='paddle')
    xcyl(G, 0.0040, 0.0030, 0.0158, 0.0250, -0.0920, 14, 'a_steeld', 'body', 0.0004)
    # ---------------- slim tropical handguard (ribbed polymer, flared finger stop)
    hs = [(z, rrect(w, h, 0.0115, 4, 0, yc)) for z, w, h, yc in ((-0.1405, 0.0330, 0.0300, 0.0395), (-0.1480, 0.0350, 0.0320, 0.0390), (-0.2320, 0.0350, 0.0320, 0.0390),
                                                                  (-0.2420, 0.0390, 0.0360, 0.0380), (-0.2520, 0.0380, 0.0350, 0.0380), (-0.2550, 0.0330, 0.0300, 0.0390))]
    hg = G.loftz(hs, K, name='handguard', sharp=40)
    hg['bev'] = 0.0006
    cuts = [G.cutter(G.cyl, 0.0098, 0.13, 0, BY, -0.200, seg=16)]
    for i in range(7):
        cuts.append(G.cutter(G.box, 0.05, 0.0024, 0.0040, 0, 0.0255, -0.160 - i * 0.0105))                              # bottom finger grooves
    cutall(G, hg, cuts)
    for sx in (-1, 1):
        hcut(G, hg, G.join_cutters([G.cutter(G.box, 0.0030, 0.0050, 0.0640, sx * 0.0178, 0.0420 + k * 0.0080, -0.1950) for k in (-1, 0)]))   # side flutes
    # ---------------- barrel (tri-lug, pivot = exposed root as before)
    br = G.lathe([(0.0098, -0.2500), (0.0098, -0.2840), (0.0106, -0.2850), (0.0106, -0.2990), (0.0090, -0.3010), (0.0090, -0.3290), (0.0080, -0.3325), (0.0, -0.3325)], 0, BY, 24, PK, bev=0.0004, name='barrel')
    hcut(G, br, G.cutter(G.lathe, [(0.0, -0.31), (0.0042, -0.31), (0.0042, -0.3315), (0.0058, -0.3335), (0.0, -0.3335)], 0, BY, 16))
    to_part(G, br, 'barrel', (0, BY, -0.2700))
    for a in (90, 210, 330):
        lug = G.box(0.0060, 0.0040, 0.0120, 0, 0.0118, -0.2920, PK, bev=0.0005)
        _xform_three(lug, rot=(0, 0, math.radians(a - 90))); _xform_three(lug, loc=(0, BY, 0))
        to_part(G, lug, 'barrel')
    # ---------------- A3 stock: front block, twin struts, butt + rubber pad, latch
    G.box(0.0400, 0.0340, 0.0130, 0, 0.0560, 0.0570, PB, 'stock', bev=0.0015, chamfer=0.004)
    G.box(0.0120, 0.0080, 0.0160, 0, 0.0765, 0.0600, PB, 'stock', bev=0.0010)                                          # latch
    for sx in (-1, 1):
        G.lathe([(0.0, 0.0560), (0.0042, 0.0560), (0.0042, 0.2270), (0.0, 0.2270)], sx * 0.0175, 0.0660, 12, 'a_steel', 'stock', bev=0.0003, name='strut')
        s2 = G.lathe([(0.0, 0.0560), (0.0042, 0.0560), (0.0042, 0.2320), (0.0, 0.2320)], sx * 0.0175, 0.0360, 12, 'a_steel', 'stock', bev=0.0003, name='strut')
        _xform_three(s2, rot=(-0.18, 0, 0), pivot=(sx * 0.0175, 0.0360, 0.0560))
        G.box(0.0060, 0.0360, 0.0100, sx * 0.0175, 0.0470, 0.0620, PB, 'stock', bev=0.0010)
    bp = [(0.2200, 0.0785), (0.2310, 0.0800), (0.2370, 0.0620), (0.2390, 0.0000), (0.2330, -0.0100), (0.2200, -0.0080), (0.2240, 0.0300)]
    G.prism(bp, 0.0400, 0, PB, 'stock', bev=0.0024, seg=2, name='butt')
    pad = G.prism([(0.2360, 0.0790), (0.2460, 0.0770), (0.2490, -0.0090), (0.2380, -0.0130)], 0.0420, 0, 'a_rubber', 'stock', bev=0.0030, seg=2, name='pad')
    hcut(G, pad, G.join_cutters([G.cutter(G.box, 0.06, 0.0020, 0.003, 0, 0.070 - i * 0.0072, 0.2485) for i in range(11)]))
    # ---------------- pistol grip (lofted, textured; pivot = grip top as before)
    P, TILT = (0.015, 0.033), 0.24
    st = [(-0.006, 0.0190, 0.0190, 0.0270), (0.004, 0.0192, 0.0192, 0.0292), (0.016, 0.0182, 0.0200, 0.0306), (0.032, 0.0192, 0.0210, 0.0312), (0.046, 0.0178, 0.0216, 0.0314),
          (0.062, 0.0190, 0.0220, 0.0312), (0.078, 0.0180, 0.0218, 0.0306), (0.088, 0.0190, 0.0212, 0.0300), (0.0915, 0.0176, 0.0196, 0.0280)]
    grip_loft(G, P, TILT, st, K, 'pgrip', n=24, p=3.0)
    side = G.cutter(G.prism, [(P[1] + 0.001 + u, P[0] - 0.050 + v) for u, v in rrect(0.028, 0.068, 0.006, 4)], 0.06, 0, 'poly')
    back = lbox(G, P, 0.019, 0.070, 0.02, 0, 0.048, -0.0275, part=None, bev=0.0)
    grip_panels(G, P, TILT, st, [side, back], X, 'pgrip', n=24, p=3.0)
    G.pivot('pgrip', 0, P[0], P[1])
    # ---------------- curved 30-rd steel magazine (pivot as before)
    stanag_mag(G, -0.1200, 0.0040, -0.0200, -0.1600, 0.040, 0.0210, 0.0290, 'a_parkb', round_r=0.0048)
    G.pivot('mag', 0, 0.0, -0.1200)
    G.empty('muzzle', 0, BY, -0.335)
    G.empty('sight_anchor', 0, 0.097, -0.1)
    G.empty('eject', 0.03, 0.06, -0.08)
    return G


def stanag_mag(G, zc, y_top, y_bend, y_bot, sweep, width, depth, mat, part='mag', round_r=0.0047, ribs=2, floor=None):
    """Curved double-stack magazine lofted along an arc: pressed side ribs, floor plate with tab, feed lips, top round."""
    drop = y_bend - y_bot
    th = 2 * math.atan2(sweep, drop)
    R = drop / math.sin(th)
    path = [(zc, y_top, 0.0), (zc, y_bend, 0.0)]
    N = 8
    for i in range(1, N + 1):
        f = th * i / N
        path.append((zc - R + R * math.cos(f), y_bend - R * math.sin(f), f))

    def ring(pt, pts):
        z, y, f = pt
        return [(x, y - u * math.sin(f), z + u * math.cos(f)) for x, u in pts]
    body = G.loft([ring(pt, rrect(width, depth, 0.0035, 3)) for pt in path], mat, part, name='magbody', sharp=50)
    body['bev'] = 0.0005
    bands = ((-depth * 0.30, -depth * 0.12), (depth * 0.10, depth * 0.30))[:ribs]
    for u0, u1 in bands:
        pts = [(-width / 2 - 0.0006, u0), (width / 2 + 0.0006, u0), (width / 2 + 0.0006, u1), (-width / 2 - 0.0006, u1)]
        pp = path[1:-1]
        rb = G.loft([ring(pt, pts) for pt in pp], mat, part, name='rib', sharp=50); rb['bev'] = 0.0004
    z, y, f = path[-1]
    fp = G.box(width + 0.0030, 0.0050, depth + 0.0050, 0, y - 0.0012, z, floor or mat, part, bev=0.0012)
    tab = G.box(width * 0.5, 0.0020, 0.0100, 0, y - 0.0046, z + 0.0040, floor or mat, part, bev=0.0006)
    for ob in (fp, tab):
        _xform_three(ob, rot=(f, 0, 0), pivot=(0, y, z))
    lips = G.box(width - 0.0010, 0.0050, depth * 0.72, 0, y_top + 0.0015, zc + depth * 0.12, mat, part, bev=0.0006)
    hcut(G, lips, G.cutter(G.box, width * 0.5, 0.02, depth, 0, y_top + 0.004, zc))
    cartridge(G, width * 0.12, y_top + 0.0035, zc + depth * 0.44, round_r, depth * 0.55, depth * 0.36, part=part, neck=0.95)
    return body



# ================================================================== MPX 「黒鷺」 (smg variant, legendary)
def three_prong(G, z0, r, length, y, mat='a_park'):
    """Three-prong flash hider: wrench flats, open-ended prongs."""
    z1 = z0 - length
    ob = G.lathe([(0.0, z0), (r * 0.80, z0), (r * 0.80, z0 - 0.003), (r, z0 - 0.005), (r, z1 + 0.002), (r - 0.0012, z1), (0.0, z1)], 0, y, 28, mat, bev=0.0004, name='hider')
    hcut(G, ob, G.cutter(G.cyl, r * 0.62, length * 0.8, 0, y, z1 + length * 0.36, 'z', 20))
    cuts = []
    for i in range(3):
        c = G.cutter(G.box, 0.0030, r * 1.3, length * 0.62, 0, r * 0.55, 0)
        _xform_three(c, rot=(0, 0, i * 2 * PI / 3)); _xform_three(c, loc=(0, y, z1 + length * 0.30))
        cuts.append(c)
    for sx in (-1, 1):
        cuts.append(G.cutter(G.box, 0.0040, r * 3, 0.0070, sx * (r * 0.92 + 0.002), y, z0 - 0.009))
    hcut(G, ob, G.join_cutters(cuts))
    ob['seg'] = 1
    return ob


def smg_mpx():
    """MPX-pattern 9 mm, legendary custom finish (bronze cerakote upper / handguard, FDE lower / stock): flat-top upper with
    integral cross-slotted rail, right port with the bolt carrier, case deflector, AR-style charging handle; slim M-LOK
    handguard over a free-floated barrel and barrel-nut collar; three-prong hider; lower with flared magwell, ambi selector
    and magazine release, bolt catch, flat guard; textured grip; curved polymer magazine; folding skeleton stock; flip irons."""
    G = AGun('smg_mpx')
    BZ, F, FX, K = 'a_bronze', 'a_fde', 'a_fdex', 'a_anod'
    BY, SPL, RT = 0.052, 0.044, 0.088
    # ---------------- upper receiver
    up = [(-0.0168, SPL), (0.0168, SPL), (0.0178, 0.0480), (0.0178, 0.0690), (0.0148, 0.0760), (0.0112, 0.0790), (-0.0112, 0.0790), (-0.0148, 0.0760), (-0.0178, 0.0690), (-0.0178, 0.0480)]
    upper = G.extrude(up, 0.0500, -0.1380, BZ, bev=0.0008, name='upper')
    cutall(G, upper, [G.cutter(G.box, 0.012, 0.0145, 0.040, 0.0170, 0.0590, -0.0320),                                  # ejection port
                      G.cutter(G.box, 0.0016, 0.0120, 0.070, -0.0178, 0.0590, 0.0050)])                                # milled pocket (left)
    G.cyl(0.0118, 0.046, 0, BY + 0.003, -0.0320, 'z', 24, 'a_steel', bev=0.0004)                                       # bolt carrier
    G.prism([(-0.0080, 0.0500), (-0.0080, 0.0670), (0.0000, 0.0680), (0.0110, 0.0650), (0.0140, 0.0520)], 0.0060, 0.0186, BZ, bev=0.0014, name='deflector')
    G.box(0.0200, 0.0064, 0.0160, 0, 0.0822, 0.0560, K, bev=0.0008)                                                    # charging handle
    G.box(0.0420, 0.0062, 0.0085, 0, 0.0822, 0.0620, K, bev=0.0010, chamfer=0.0022)
    for sx in (-1, 1):
        G.box(0.0110, 0.0045, 0.0110, sx * 0.0165, 0.0822, 0.0575, 'a_parkb', bev=0.0008)                               # ambi latches
    G.rail(0, RT, 0.0480, -0.3180, mat=BZ, w=0.0206)
    # ---------------- handguard, collar, barrel
    from guns_hd import mlok_guard
    mlok_guard(G, -0.1380, -0.3180, BY, 0.0188, 0.0790, 0.0290, BZ, slot_len=0.026, pitch=0.040, first=-0.158)
    G.extrude(chamfer_rect(0.0400, 0.0480, 0.0080, 0, 0.0560), -0.1360, -0.1440, F, bev=0.0012, name='collar')
    for sx in (-1, 1):
        for z in (-0.150, -0.240, -0.306):
            slot_screw(G, sx * 0.0190, 0.0700, z, 0.0018, 'x', 'a_steeld', ang=0.7)
    to_part(G, G.lathe([(0.0085, -0.1350), (0.0085, -0.3250), (0.0078, -0.3270), (0.0078, -0.3365)], 0, BY, 24, 'a_park', bev=0.0004, name='barrel'), 'barrel', (0, BY, -0.3180))
    to_part(G, three_prong(G, -0.3340, 0.0110, 0.0440, BY), 'mdev', (0, BY, -0.3340))
    # ---------------- lower receiver (FDE) + magwell + guard + controls
    lr = [(0.0500, SPL), (-0.0980, SPL), (-0.0980, 0.0110), (0.0360, 0.0110)] + qb((0.0360, 0.0110), (0.0520, 0.0130), (0.0525, 0.0300), 4)[1:]
    G.prism(lr, 0.0310, 0, F, bev=0.0012, name='lower')
    mw = [(-0.0950, SPL), (-0.1460, SPL), (-0.1490, 0.0390), (-0.1480, 0.0310), (-0.1440, 0.0260), (-0.1420, 0.0020), (-0.1490, -0.0080), (-0.1450, -0.0120),
          (-0.0990, -0.0090), (-0.0950, -0.0040), (-0.0950, 0.0110)]
    well = G.prism(mw, 0.0320, 0, F, bev=0.0012, name='magwell')
    hcut(G, well, G.cutter(G.box, 0.0232, 0.12, 0.0335, 0, 0.0, -0.1200))
    tg = [(-0.0970, -0.0040), (-0.0060, -0.0070), (0.0080, -0.0045), (0.0130, 0.0060), (0.0140, 0.0120), (0.0170, 0.0120), (0.0165, 0.0040), (0.0110, -0.0075), (-0.0060, -0.0105), (-0.0970, -0.0075)]
    G.prism(tg, 0.0120, 0, F, bev=0.0007, name='guard')
    G.prism(qb((-0.0405, 0.0110), (-0.0460, 0.0010), (-0.0385, -0.0058), 5) + qb((-0.0352, -0.0058), (-0.0405, 0.0010), (-0.0340, 0.0110), 5), 0.0060, 0, 'a_steeld', bev=0.0010, seg=2, name='trigger')
    for sx in (-1, 1):
        xcyl(G, 0.0054, 0.0024, sx * 0.0163, 0.0300, 0.0260, 16, K)
        G.box(0.0030, 0.0055, 0.0200, sx * 0.0180, 0.0300, 0.0165, K, bev=0.0010, chamfer=0.0012)                        # selector levers
        pin(G, sx * 0.0155, 0.0350, -0.0420, 0.0019, 'a_steel'); pin(G, sx * 0.0155, 0.0260, -0.0200, 0.0019, 'a_steel')
        pin(G, sx * 0.0160, 0.0390, 0.0420, 0.0030, 'a_steeld'); pin(G, sx * 0.0160, 0.0390, -0.0910, 0.0030, 'a_steeld')
    G.prism([(-0.0900, 0.0500), (-0.1030, 0.0500), (-0.1045, 0.0400), (-0.1005, 0.0310), (-0.0930, 0.0310), (-0.0890, 0.0400)], 0.0030, -0.0172, K, bev=0.0008, name='boltcatch')
    G.box(0.0042, 0.0078, 0.0110, 0.0174, 0.0250, -0.0890, K, bev=0.0008, chamfer=0.0010)                               # magazine button (right)
    G.prism([(-0.0940, 0.0360), (-0.1000, 0.0360), (-0.0990, 0.0200), (-0.0935, 0.0200)], 0.0030, -0.0170, K, bev=0.0006, name='magpaddle')   # ambi release (left)
    # ---------------- grip (lofted, textured)
    P, TILT = (0.013, 0.031), 0.30
    st = [(-0.006, 0.0190, 0.0180, 0.0260), (0.004, 0.0185, 0.0182, 0.0278), (0.017, 0.0176, 0.0188, 0.0292), (0.030, 0.0196, 0.0194, 0.0298), (0.044, 0.0176, 0.0200, 0.0298),
          (0.062, 0.0182, 0.0208, 0.0296), (0.080, 0.0184, 0.0210, 0.0290), (0.089, 0.0186, 0.0204, 0.0286), (0.092, 0.0172, 0.0190, 0.0270)]
    grip_loft(G, P, TILT, st, 'a_poly', 'pgrip', n=24, p=3.0)
    side = G.cutter(G.prism, [(P[1] + 0.001 + u, P[0] - 0.052 + v) for u, v in rrect(0.025, 0.064, 0.005, 4)], 0.06, 0, 'poly')
    back = lbox(G, P, 0.019, 0.07, 0.02, 0, 0.05, -0.0265, part=None, bev=0.0)
    grip_panels(G, P, TILT, st, [side, back], 'a_polyp', 'pgrip', n=24, p=3.0)
    G.pivot('pgrip', 0, P[0], P[1])
    # ---------------- flip-up irons (sight part, deployed: sight line 0.112)
    from guns_hd import flip_sight_front, flip_sight_rear
    flip_sight_front(G, -0.3040, RT, 0.112, mat=K)
    flip_sight_rear(G, 0.0400, RT, 0.112, mat=K)
    # ---------------- folding skeleton stock (FDE) on a hinge block
    G.box(0.0340, 0.0360, 0.0200, 0, 0.0580, 0.0600, K, 'stock', bev=0.0015, chamfer=0.0040)
    G.cyl(0.0050, 0.0400, -0.0175, 0.0580, 0.0640, 'y', 14, 'a_steel', 'stock', bev=0.0005)                            # hinge pin (left)
    sk = [(0.0700, 0.0760), (0.2480, 0.0790), (0.2560, 0.0720), (0.2560, -0.0300), (0.2460, -0.0360), (0.2200, -0.0200), (0.0700, 0.0420)]
    sb = G.prism(sk, 0.0220, 0, F, 'stock', bev=0.0022, seg=2, name='skel')
    cutall(G, sb, [G.cutter(G.prism, [(0.0900, 0.0660), (0.2380, 0.0690), (0.2380, -0.0180), (0.2200, -0.0080), (0.0900, 0.0530)], 0.05, 0, 'poly')])
    G.loftz([(0.120, rrect(0.0240, 0.0100, 0.0045, 3, 0, 0.0800)), (0.128, rrect(0.0290, 0.0150, 0.0065, 3, 0, 0.0820)), (0.236, rrect(0.0290, 0.0150, 0.0065, 3, 0, 0.0840)),
             (0.244, rrect(0.0240, 0.0100, 0.0045, 3, 0, 0.0830))], 'a_poly', 'stock', name='cheek', sharp=50)
    pad = G.prism([(0.2550, 0.0820), (0.2680, 0.0800), (0.2700, -0.0340), (0.2550, -0.0390)], 0.0340, 0, 'a_rubber', 'stock', bev=0.0030, seg=2, name='pad')
    hcut(G, pad, G.join_cutters([G.cutter(G.box, 0.05, 0.0020, 0.003, 0, 0.072 - i * 0.0095, 0.2695) for i in range(11)]))
    # ---------------- curved polymer magazine
    stanag_mag(G, -0.1200, 0.0040, -0.0300, -0.1560, 0.026, 0.0222, 0.0315, 'a_poly', round_r=0.0048, floor='a_poly')
    G.pivot('mag', 0, 0.0, -0.1200)
    G.empty('muzzle', 0, BY, -0.38)
    G.empty('sight_anchor', 0, 0.112, -0.1)
    G.empty('eject', 0.03, 0.06, -0.04)
    return G



# ================================================================== shared: AR buffer tube + collapsible stock
def ar_stock(G, z_tube0, z_tube1, z_stock0, z_butt, y=0.056, mat='a_poly', tube_mat='a_anod'):
    """Receiver-extension tube with castle nut + 6-position stock (keyhole section loft, side pockets, sling slot,
    lock lever, ribbed butt) — stock part."""
    from guns_hd import keyhole
    cn = G.lathe([(0.0, z_tube0), (0.0172, z_tube0), (0.0172, z_tube0 + 0.0100), (0.0, z_tube0 + 0.0100)], 0, y, 24, 'a_parkb', 'stock', bev=0.0004, segb=1, name='castle')
    cs = []
    for i in range(6):
        c = G.cutter(G.box, 0.0050, 0.0060, 0.0060, 0, 0.0172, z_tube0 + 0.0090)
        _xform_three(c, rot=(0, 0, i * PI / 3)); _xform_three(c, loc=(0, y, 0))
        cs.append(c)
    hcut(G, cn, G.join_cutters(cs))
    G.lathe([(0.0, z_tube0 + 0.0100), (0.0146, z_tube0 + 0.0100), (0.0146, z_tube1), (0.0132, z_tube1 + 0.0015), (0.0, z_tube1 + 0.0015)], 0, y, 24, tube_mat, 'stock', bev=0.0005, name='tube')
    rib = G.box(0.0085, 0.0085, z_tube1 - z_tube0 - 0.03, 0, y - 0.0175, (z_tube0 + z_tube1) / 2 + 0.01, tube_mat, 'stock', bev=0.0005, seg=1)
    hcut(G, rib, G.join_cutters([G.cutter(G.cyl, 0.0026, 0.02, 0, y - 0.020, z_stock0 - 0.03 + i * 0.0135, 'y', 10) for i in range(4)]))
    L = z_butt - z_stock0
    secs = [(z_stock0, 0.0196, y + 0.0005 - 0.025, 0.0118), (z_stock0 + 0.006, 0.0206, y - 0.0275, 0.0124), (z_stock0 + 0.072, 0.0206, y - 0.0495, 0.0118),
            (z_stock0 + L * 0.82, 0.0206, y - 0.0775, 0.0126), (z_butt - 0.013, 0.0206, y - 0.0865, 0.0150), (z_butt, 0.0202, y - 0.0905, 0.0165)]
    sb = G.loftz([(z, keyhole(R, y + 0.0002, yb, hw)) for z, R, yb, hw in secs], mat, 'stock', name='stock', sharp=40)
    sb['bev'] = 0.0008
    cuts = [G.cutter(G.prism, [(z_stock0 + 0.058, y - 0.026), (z_stock0 + 0.152, y - 0.026), (z_stock0 + 0.152, y - 0.059), (z_stock0 + 0.080, y - 0.0375)], 0.06, 0, 'poly'),
            G.cutter(G.prism, [(z_butt - 0.025 + u, y - 0.0785 + v) for u, v in rrect(0.019, 0.0062, 0.003, 3)], 0.06, 0, 'poly'),
            G.cutter(G.cyl, 0.0149, 0.4, 0, y, z_stock0 + 0.1, seg=24)]
    for sx in (-1, 1):
        for i in range(4):
            cuts.append(G.cutter(G.box, 0.0040, 0.0165, 0.0270, sx * 0.0215, y - 0.0025, z_stock0 + 0.028 + i * 0.034))
    cutall(G, sb, cuts)
    G.prism([(z_stock0, y - 0.0272), (z_stock0 + 0.034, y - 0.0382), (z_stock0 + 0.035, y - 0.0432), (z_stock0 + 0.031, y - 0.0448), (z_stock0, y - 0.0340)], 0.0125, 0, mat, 'stock', bev=0.0012, name='latch')
    bp = G.prism([(z_butt - 0.002, y + 0.0215), (z_butt + 0.0115, y + 0.0200), (z_butt + 0.0135, y - 0.0905), (z_butt - 0.002, y - 0.0932)], 0.0352, 0, 'a_rubber', 'stock', bev=0.0020, seg=2, name='butt')
    hcut(G, bp, G.join_cutters([G.cutter(G.box, 0.05, 0.0022, 0.003, 0, y + 0.0135 - i * 0.0085, z_butt + 0.0135) for i in range(12)]))


# ================================================================== KRISS Vector (smg variant)
def smg_vector():
    """Vector-pattern 9 mm: slim black-anodised upper with full-length rail, right port, folding left charging handle;
    faceted polymer 'Super V' lower dropping in front of the guard with the magazine well at its front, chamfered
    bottom edges, ambi selector + safety, ambi magazine paddle; vented barrel shroud with bottom rail, A2-style hider;
    folding adapter, buffer tube and collapsible stock; textured grip; long 33-rd polymer magazine; flip irons."""
    G = AGun('smg_vector')
    A, K, X, PB = 'a_anod', 'a_poly', 'a_polyx', 'a_parkb'
    BY, RT = 0.045, 0.088
    # ---------------- upper (aluminium)
    up = [(-0.0170, 0.0340), (0.0170, 0.0340), (0.0170, 0.0720), (0.0130, 0.0790), (-0.0130, 0.0790), (-0.0170, 0.0720)]
    upper = G.extrude(up, 0.0580, -0.2380, A, bev=0.0009, name='upper')
    cutall(G, upper, [G.cutter(G.box, 0.0110, 0.0140, 0.0360, 0.0170, 0.0570, -0.0350),
                      G.cutter(G.box, 0.0060, 0.0062, 0.0900, -0.0170, 0.0640, -0.1500)] +
           [G.cutter(G.box, 0.0016, 0.0050, 0.0300, sx * 0.0170, 0.0470, -0.1000 - k * 0.040) for sx in (-1, 1) for k in range(3)])
    G.box(0.0080, 0.0120, 0.0320, 0.0128, 0.0570, -0.0350, 'a_steel', bev=0.0004)                                     # bolt in the port
    G.rail(0, RT, 0.0560, -0.2330, mat=A, w=0.0206)
    # folding charging handle (left, forward)
    G.box(0.0060, 0.0090, 0.0220, -0.0200, 0.0640, -0.1900, A, bev=0.0012, chamfer=0.0015)
    kn = G.lathe([(0.0, 0.0), (0.0050, 0.0), (0.0050, 0.0080), (0.0040, 0.0100), (0.0, 0.0100)], 0, 0, 14, K, bev=0.0, name='chknob')
    _xform_three(kn, rot=(0, -PI / 2, 0)); _xform_three(kn, loc=(-0.0228, 0.0640, -0.1950))
    # ---------------- Super V lower (polymer, faceted)
    low = [(0.0580, 0.0360), (-0.2360, 0.0360), (-0.2420, 0.0300), (-0.2440, 0.0100), (-0.2320, -0.0200), (-0.2140, -0.0500), (-0.2000, -0.0580), (-0.0960, -0.0580),
           (-0.0860, -0.0300), (-0.0760, 0.0100), (-0.0700, 0.0120), (0.0000, 0.0120), (0.0300, 0.0160), (0.0500, 0.0260), (0.0580, 0.0300)]
    lower = G.prism(low, 0.0470, 0, 'a_polyg', bev=0.0020, seg=2, name='lower')
    cuts = [G.cutter(G.box, 0.0248, 0.10, 0.0350, 0, -0.0300, -0.1220)]                                                   # magazine well
    for sx in (-1, 1):
        c = G.cutter(G.box, 0.012, 0.012, 0.14, 0, 0, 0)
        _xform_three(c, rot=(0, 0, PI / 4)); _xform_three(c, loc=(sx * 0.0235, -0.0580, -0.1500))                       # bottom edge chamfers
        cuts.append(c)
    cutall(G, lower, cuts)
    for sx in (-1, 1):                                                                                                  # raised side facets + diagonal crease
        G.prism([(-0.2300, 0.0300), (-0.2000, -0.0460), (-0.1480, -0.0480), (-0.1480, -0.0040), (-0.1950, 0.0300)], 0.0018, sx * 0.0240, 'a_polyg', bev=0.0006, seg=1, name='facet')
        G.prism([(-0.0900, -0.0280), (-0.0780, 0.0100), (-0.0040, 0.0140), (-0.0040, 0.0200), (-0.0820, 0.0180), (-0.0960, -0.0200)], 0.0012, sx * 0.0240, 'a_polyg', bev=0.0004, seg=1, name='crease')
        for z, y in ((0.0400, 0.0240), (-0.1900, 0.0200), (-0.0400, 0.0260), (-0.1300, 0.0250)):
            pin(G, sx * 0.0236, y, z, 0.0020, 'a_steel')
        xcyl(G, 0.0052, 0.0024, sx * 0.0245, 0.0290, 0.0250, 16, K)
        G.prism([(0.0250, 0.0330), (0.0100, 0.0370), (0.0080, 0.0335), (0.0240, 0.0265)], 0.0026, sx * 0.0262, 'a_steeld', bev=0.0006, name='selector')
        G.prism([(-0.0960, -0.0040), (-0.0905, -0.0050), (-0.0880, -0.0260), (-0.0935, -0.0280)], 0.0030, sx * 0.0245, 'a_steeld', bev=0.0006, name='magpaddle')
    # trigger guard (polymer, integral) + trigger
    go = [(-0.0740, 0.0130), (-0.0745, -0.0040)] + qb((-0.0745, -0.0040), (-0.0740, -0.0140), (-0.0650, -0.0145), 4)[1:] + [(-0.0100, -0.0145)] + \
         qb((-0.0100, -0.0145), (0.0010, -0.0140), (0.0050, -0.0020), 4)[1:] + [(0.0070, 0.0130)]
    gi = [(-0.0705, 0.0150), (-0.0708, -0.0030)] + qb((-0.0708, -0.0030), (-0.0704, -0.0102), (-0.0640, -0.0105), 4)[1:] + [(-0.0110, -0.0105)] + \
         qb((-0.0110, -0.0105), (-0.0025, -0.0100), (0.0010, -0.0010), 4)[1:] + [(0.0020, 0.0150)]
    guard = G.prism(go, 0.0150, 0, K, bev=0.0020, seg=2, name='guard')
    hcut(G, guard, G.cutter(G.prism, gi, 0.04, 0, 'poly'))
    G.prism(qb((-0.0380, 0.0120), (-0.0440, 0.0010), (-0.0370, -0.0080), 5) + qb((-0.0325, -0.0082), (-0.0380, 0.0010), (-0.0318, 0.0120), 5), 0.0062, 0, 'a_steeld', bev=0.0010, seg=2, name='trigger')
    # ---------------- barrel shroud (vented) + bottom rail, barrel, hider
    sh = G.extrude(chamfer_rect(0.0340, 0.0340, 0.0075, 0, 0.0460), -0.2370, -0.3000, A, bev=0.0010, name='shroud')
    cutall(G, sh, [G.cutter(G.cyl, 0.0095, 0.1, 0, BY, -0.27, seg=16),
                   G.join_cutters([G.cutter(G.prism, [(z + u, 0.0500 + v) for u, v in rrect(0.0120, 0.0055, 0.0027, 3)], 0.05, 0, 'poly') for z in (-0.2540, -0.2700, -0.2860)])])
    G.rail(0, 0.0290, -0.2420, -0.2960, w=0.0180, side='B', mat=A)
    to_part(G, G.lathe([(0.0082, -0.2900), (0.0082, -0.3100), (0.0, -0.3100)], 0, BY, 20, 'a_park', bev=0.0003, name='barrel'), 'barrel', (0, BY, -0.3000))
    from guns_hd import birdcage
    hd, ws = birdcage(G, -0.3100, 0.0098, 0.0300, BY, mat='a_park')
    to_part(G, hd, 'mdev', (0, BY, -0.3100)); to_part(G, ws, 'mdev')
    # ---------------- flip irons (sight part)
    from guns_hd import flip_sight_front, flip_sight_rear
    flip_sight_front(G, -0.2220, RT, 0.112, mat=A)
    flip_sight_rear(G, 0.0440, RT, 0.112, mat=A)
    # ---------------- folding adapter + tube + collapsible stock
    G.box(0.0360, 0.0440, 0.0240, 0, 0.0560, 0.0700, A, 'stock', bev=0.0020, chamfer=0.0035)
    G.cyl(0.0048, 0.0480, 0.0200, 0.0560, 0.0700, 'y', 14, 'a_steel', 'stock', bev=0.0005)
    G.box(0.0060, 0.0100, 0.0140, -0.0200, 0.0560, 0.0720, 'a_steeld', 'stock', bev=0.0008)                             # fold button
    ar_stock(G, 0.0820, 0.2500, 0.1250, 0.3100, y=0.0560)
    # ---------------- grip (lofted, textured)
    P, TILT = (0.015, 0.031), 0.20
    st = [(-0.006, 0.0190, 0.0180, 0.0260), (0.004, 0.0185, 0.0182, 0.0278), (0.017, 0.0176, 0.0188, 0.0292), (0.030, 0.0196, 0.0194, 0.0298), (0.044, 0.0176, 0.0200, 0.0298),
          (0.062, 0.0182, 0.0208, 0.0296), (0.080, 0.0184, 0.0210, 0.0290), (0.089, 0.0186, 0.0204, 0.0286), (0.092, 0.0172, 0.0190, 0.0270)]
    grip_loft(G, P, TILT, st, K, 'pgrip', n=24, p=3.0)
    side = G.cutter(G.prism, [(P[1] + 0.001 + u, P[0] - 0.052 + v) for u, v in rrect(0.025, 0.064, 0.005, 4)], 0.06, 0, 'poly')
    back = lbox(G, P, 0.019, 0.07, 0.02, 0, 0.05, -0.0265, part=None, bev=0.0)
    grip_panels(G, P, TILT, st, [side, back], X, 'pgrip', n=24, p=3.0)
    G.pivot('pgrip', 0, P[0], P[1])
    # ---------------- long 33-rd polymer magazine (straight)
    zc = -0.1220
    body = G.loft([[(x, y, zc + z) for x, z in rrect(0.0222, 0.0330, 0.0060, 3)] for y in (0.0170, -0.1820)], K, 'mag', name='magbody', sharp=50); body['bev'] = 0.0006
    for sx in (-1, 1):
        for zz in (-0.0080, 0.0070):
            G.box(0.0012, 0.1500, 0.0035, sx * 0.0113, -0.0900, zc + zz, K, 'mag', bev=0.0003)                           # side ribs
        for i in range(5):
            G.box(0.0010, 0.0030, 0.0040, sx * 0.0112, -0.0250 - i * 0.030, zc - 0.0130, 'a_brass', 'mag', bev=0.0)    # witness holes (cases inside)
    bp = G.prism([(zc - 0.0190, -0.1800), (zc - 0.0205, -0.1850), (zc - 0.0190, -0.1950), (zc + 0.0185, -0.1950), (zc + 0.0195, -0.1850), (zc + 0.0185, -0.1800)], 0.0262, 0, K, 'mag', bev=0.0015, name='baseplate')
    cartridge(G, 0, 0.0200, zc + 0.0120, 0.0048, 0.0185, 0.0110, part='mag', neck=0.93)
    G.pivot('mag', 0, 0.0, zc)
    G.empty('muzzle', 0, BY, -0.34)
    G.empty('sight_anchor', 0, 0.112, -0.1)
    G.empty('eject', 0.03, 0.06, -0.04)
    return G



# ================================================================== Micro UZI (pdw)
def pdw():
    """Micro-UZI-pattern 9 mm: stamped box receiver with raised side ribs, top cover with central cocking knob, rail and
    side rail, right port with the bolt; knurled barrel nut, ear-protected front post, flip aperture rear; grip frame with
    checkered polymer panels, grip safety, heel magazine release, sliding selector; big stamped guard; folding wire stock
    (extended) with butt plate; magazine through the grip."""
    G = AGun('pdw')
    PB, K, ST = 'a_parkb', 'a_poly', 'a_steel'
    BY = 0.045
    # ---------------- receiver + raised ribs + top cover
    rec = G.extrude(chamfer_rect(0.0440, 0.0600, 0.0055, 0, 0.0450), 0.0500, -0.1700, PB, bev=0.0010, name='receiver')
    cutall(G, rec, [G.cutter(G.box, 0.0120, 0.0160, 0.0400, 0.0220, 0.0580, -0.0350)])
    G.box(0.0060, 0.0140, 0.0360, 0.0182, 0.0580, -0.0350, ST, bev=0.0004)                                           # bolt face in the port
    for sx in (-1, 1):
        for y in (0.0300, 0.0610):
            G.extrude(rrect(0.0030, 0.0042, 0.0015, 2, sx * 0.0222, y), 0.0420, -0.1600, PB, bev=0.0003, name='rib')
        pin(G, sx * 0.0222, 0.0215, 0.0420, 0.0024, ST); pin(G, sx * 0.0222, 0.0215, -0.0700, 0.0020, ST)
    cov = G.extrude([(-0.0225, 0.0740), (0.0225, 0.0740), (0.0225, 0.0765), (0.0200, 0.0785), (-0.0200, 0.0785), (-0.0225, 0.0765)], 0.0500, -0.1680, PB, bev=0.0006, name='cover')
    hcut(G, cov, G.cutter(G.box, 0.0060, 0.02, 0.0600, 0, 0.0780, -0.1150))                                         # cocking slot
    kp = [(0.0, 0.0)]
    for i in range(6):
        kp += [(0.0068, 0.0020 + i * 0.0022), (0.0078, 0.0031 + i * 0.0022)]
    kp += [(0.0068, 0.0150), (0.0050, 0.0162), (0.0, 0.0165)]
    knob = G.lathe(kp, 0, 0, 18, K, bev=0.0, name='knob')
    _xform_three(knob, rot=(-PI / 2, 0, 0)); _xform_three(knob, loc=(0, 0.0775, -0.1220))
    G.rail(0, 0.0870, 0.0200, -0.0650, w=0.0190, mat='a_anod')
    G.rail(-0.0222, BY, -0.1200, -0.1600, w=0.0160, side='L', mat='a_anod')
    # ---------------- barrel nut (knurled) + barrel, front post with ears, flip aperture rear
    nut = [(0.0, -0.1680)]
    for i in range(6):
        nut += [(0.0140, -0.1695 - i * 0.0034), (0.0128, -0.1712 - i * 0.0034)]
    nut += [(0.0126, -0.1900), (0.0, -0.1900)]
    G.lathe(nut, 0, BY, 30, PB, bev=0.0, name='nut', sharp=25)
    to_part(G, G.lathe([(0.0072, -0.1880), (0.0072, -0.2030), (0.0060, -0.2050), (0.0, -0.2050)], 0, BY, 20, 'a_park', bev=0.0003, name='barrel'), 'barrel', (0, BY, -0.1900))
    hcut(G, G.parts['barrel'][-1], G.cutter(G.cyl, 0.0045, 0.01, 0, BY, -0.2055, seg=14))
    fz = -0.1580
    G.box(0.0200, 0.0080, 0.0180, 0, 0.0810, fz, PB, bev=0.0010, chamfer=0.0018)
    for sx in (-1, 1):
        G.prism([(fz + 0.0070, 0.0840), (fz - 0.0070, 0.0840), (fz - 0.0045, 0.1070), (fz + 0.0045, 0.1070)], 0.0026, sx * 0.0084, PB, bev=0.0005, seg=1, name='ear')
    G.prism([(fz + 0.0030, 0.0840), (fz - 0.0030, 0.0840), (fz - 0.0012, 0.1000), (fz + 0.0012, 0.1000)], 0.0026, 0, PB, bev=0.0003, seg=1, name='post')
    rz = 0.0360
    G.box(0.0200, 0.0080, 0.0160, 0, 0.0820, rz, PB, bev=0.0010, chamfer=0.0018)
    for sx in (-1, 1):
        G.prism([(rz + 0.0080, 0.0850), (rz - 0.0060, 0.0850), (rz - 0.0030, 0.1060), (rz + 0.0040, 0.1060)], 0.0026, sx * 0.0090, PB, bev=0.0005, seg=1, name='ear')
    ap = G.prism([(rz + 0.0010, 0.0850), (rz - 0.0018, 0.0850), (rz - 0.0018, 0.1040), (rz + 0.0010, 0.1040)], 0.0110, 0, PB, bev=0.0004, seg=1, name='aperture')
    hcut(G, ap, G.cutter(G.cyl, 0.0018, 0.02, 0, 0.1000, rz, 'z', 14))
    xcyl(G, 0.0018, 0.0200, 0, 0.0860, rz + 0.0040, 10, ST)
    # ---------------- trigger housing, guard, trigger, selector
    G.prism([(0.0500, 0.0160), (-0.0800, 0.0160), (-0.0800, 0.0040), (-0.0040, 0.0040), (0.0500, 0.0080)], 0.0400, 0, PB, bev=0.0012, name='housing')
    go = [(-0.0790, 0.0100), (-0.0815, 0.0000)] + qb((-0.0815, 0.0000), (-0.0820, -0.0190), (-0.0700, -0.0195), 4)[1:] + [(-0.0080, -0.0195)] + [(-0.0020, -0.0150), (0.0000, 0.0060)]
    gi = [(-0.0770, 0.0110), (-0.0782, 0.0000)] + qb((-0.0782, 0.0000), (-0.0786, -0.0160), (-0.0690, -0.0162), 4)[1:] + [(-0.0060, -0.0162)] + [(-0.0030, -0.0130), (-0.0030, 0.0110)]
    guard = G.prism(go, 0.0140, 0, PB, bev=0.0012, seg=2, name='guard')
    hcut(G, guard, G.cutter(G.prism, gi, 0.04, 0, 'poly'))
    G.prism(qb((-0.0300, 0.0045), (-0.0350, -0.0050), (-0.0285, -0.0120), 5) + qb((-0.0250, -0.0120), (-0.0300, -0.0050), (-0.0255, 0.0045), 5), 0.0060, 0, ST, bev=0.0008, seg=2, name='trigger')
    G.prism([(0.0360, 0.0140), (0.0180, 0.0140), (0.0180, 0.0060), (0.0360, 0.0060)], 0.0012, -0.0206, ST, bev=0.0002, seg=1, name='selplate')
    xcyl(G, 0.0034, 0.0060, -0.0230, 0.0100, 0.0300, 14, K, 'body', 0.0006)                                          # selector knob (left)
    # ---------------- grip (lofted frame + checkered polymer panels), grip safety, heel release
    P, TILT = (0.0160, 0.0219), 0.12
    st = [(-0.0020, 0.0200, 0.0220, 0.0360), (0.0100, 0.0200, 0.0230, 0.0362), (0.0300, 0.0196, 0.0236, 0.0364), (0.0600, 0.0196, 0.0236, 0.0364),
          (0.0850, 0.0200, 0.0232, 0.0360), (0.0960, 0.0204, 0.0226, 0.0352), (0.1000, 0.0196, 0.0216, 0.0336)]
    grip = grip_loft(G, P, TILT, st, PB, 'body', n=24, p=4.0, rotate=False)
    cutall(G, grip, [lbox(G, P, 0.0215, 0.03, 0.0275, 0, 0.1000, -0.0005, part=None, bev=0.0)])
    grip['bev'] = 0.0008; grip['seg'] = 1; grip['sharp'] = 50
    grip_rot(grip, P, TILT)
    side = G.cutter(G.prism, [(P[1] - 0.0005 + u, P[0] - 0.0520 + v) for u, v in rrect(0.0340, 0.0800, 0.0060, 4)], 0.07, 0, 'poly')
    grip_panels(G, P, TILT, st, [side], 'a_polyp', 'body', n=24, p=4.0, proud=0.0012)
    gs = lbox(G, P, 0.0120, 0.0640, 0.0060, 0, 0.0400, -0.0240, mat='a_park', bev=0.0012)
    grip_rot(gs, P, TILT)
    hr = xcyl(G, 0.0032, 0.0040, -0.0186, P[0] - 0.0930, P[1] - 0.0150, 14, ST, 'body', 0.0004)
    grip_rot(hr, P, TILT)
    G.torus(0.0060, 0.0013, -0.0240, 0.0300, 0.0450, axis='x', seg=14, seg2=6, mat=ST)                              # sling loop (left rear)
    # ---------------- folding wire stock (extended)
    G.box(0.0460, 0.0160, 0.0140, 0, 0.0450, 0.0560, PB, 'stock', bev=0.0015, chamfer=0.0030)
    G.cyl(0.0040, 0.0500, 0, 0.0450, 0.0560, 'x', 12, ST, 'stock', bev=0.0004)
    for sx in (-1, 1):
        G.lathe([(0.0, 0.0560), (0.0036, 0.0560), (0.0036, 0.2150), (0.0, 0.2150)], sx * 0.0190, 0.0520, 12, PB, 'stock', bev=0.0003, name='rod')
        r2 = G.lathe([(0.0, 0.0560), (0.0036, 0.0560), (0.0036, 0.2180), (0.0, 0.2180)], sx * 0.0190, 0.0320, 12, PB, 'stock', bev=0.0003, name='rod')
        _xform_three(r2, rot=(0.17, 0, 0), pivot=(sx * 0.0190, 0.0320, 0.0560))
        G.box(0.0060, 0.0120, 0.0100, sx * 0.0190, 0.0450, 0.0610, PB, 'stock', bev=0.0010)
    G.prism([(0.2080, 0.0620), (0.2200, 0.0620), (0.2230, 0.0560), (0.2240, -0.0040), (0.2100, -0.0060), (0.2120, 0.0300)], 0.0440, 0, PB, 'stock', bev=0.0024, seg=2, name='butt')
    pad = G.prism([(0.2220, 0.0640), (0.2320, 0.0620), (0.2340, -0.0060), (0.2230, -0.0080)], 0.0460, 0, 'a_rubber', 'stock', bev=0.0030, seg=2, name='pad')
    hcut(G, pad, G.join_cutters([G.cutter(G.box, 0.06, 0.0020, 0.003, 0, 0.058 - i * 0.0068, 0.2335) for i in range(9)]))
    # ---------------- magazine through the grip (pivot as before)
    mg = []
    mg.append(G.loft([[(x, y, z) for x, z in rrect(0.0200, 0.0260, 0.0030, 3)] for y in (0.0150, -0.1520)], 'a_parkb', 'mag', name='magbody', sharp=50))
    mg[-1]['bev'] = 0.0005
    for sx in (-1, 1):
        mg.append(G.box(0.0010, 0.1200, 0.0050, sx * 0.0102, -0.0800, 0.0020, 'a_parkb', 'mag', bev=0.0003))
    mg.append(G.prism([(-0.0170, -0.1500), (-0.0180, -0.1560), (-0.0165, -0.1610), (0.0165, -0.1610), (0.0175, -0.1560), (0.0165, -0.1500)], 0.0250, 0, 'a_steeld', 'mag', bev=0.0014, name='floor'))
    mg += list(cartridge(G, 0, 0.0185, 0.0100, 0.0048, 0.0185, 0.0110, part='mag', neck=0.93))
    for ob in mg:
        _xform_three(ob, rot=(-0.12, 0, 0), pivot=(0, 0, 0)); _xform_three(ob, loc=(0, 0, 0.0200))
    G.pivot('mag', 0, 0.0, 0.0200)
    G.empty('muzzle', 0, BY, -0.205)
    G.empty('sight_anchor', 0, 0.1, -0.1)
    G.empty('eject', 0.03, 0.06, -0.04)
    return G



# ================================================================== Blackhawk (revolver_bhawk)
def revolver_bhawk():
    """Blackhawk-pattern single-action .44: blued flat-top frame with integral protective ears around the adjustable
    rear sight, loading gate on the right, cross-bolt base-pin latch, knurled base-pin head; 7.5in tapered round barrel,
    offset ejector-rod housing with screw and knurled rod button, pinned ramp front with red insert; wide checkered SA
    hammer; plow-handle grip frame with smooth walnut panels. Cylinder ('mag'): fluted, loaded."""
    G = AGun('revolver_bhawk')
    B, BM = 'a_blued', 'a_bluedm'
    W = 0.031
    # ---------------- frame
    fr = [(0.0130, 0.0795), (-0.0700, 0.0795), (-0.0742, 0.0772), (-0.0748, 0.0300), (-0.0705, 0.0235), (-0.0600, 0.0210), (-0.0020, 0.0210),
          (0.0100, 0.0232), (0.0220, 0.0290), (0.0330, 0.0380), (0.0385, 0.0470), (0.0390, 0.0545), (0.0350, 0.0615), (0.0260, 0.0690), (0.0190, 0.0760)]
    frame = G.prism(fr, W, 0, B, bev=0.0018, seg=3, name='frame')
    cutall(G, frame, [G.cutter(G.box, 0.06, 0.0480, 0.0475, 0, 0.0478, -0.0250),
                      G.cutter(G.box, 0.0090, 0.04, 0.036, 0, 0.0740, 0.0285),
                      G.cutter(G.box, 0.0080, 0.012, 0.028, 0, 0.0180, -0.0190)])
    G.lathe([(0.0, 0.0058), (0.0212, 0.0058), (0.0222, 0.0040), (0.0222, -0.0006), (0.0, -0.0006)], 0, CY, 40, B, bev=0.0004, name='shield')
    hcut(G, G.parts['body'][-1], G.cutter(G.box, 0.05, 0.03, 0.03, 0, 0.0855, 0.0))
    G.cyl(0.0019, 0.0012, 0, RBY, -0.0007, 'z', 12, 'a_steel', bev=0)
    # loading gate (right, over the 4 o'clock chamber) with thumbnail notch
    gate = G.prism([(0.0010, 0.0300), (0.0145, 0.0300), (0.0150, 0.0480), (0.0120, 0.0540), (0.0030, 0.0545), (0.0005, 0.0500)], 0.0016, W / 2 + 0.0004, BM, bev=0.0004, seg=2, name='gate')
    hcut(G, gate, G.cutter(G.cyl, 0.0026, 0.01, W / 2 + 0.0014, 0.0540, 0.0075, 'x', 14))
    # frame pins / screws (left screws, right pin heads)
    for z, y in ((0.0260, 0.0585), (0.0120, 0.0300), (0.0040, 0.0700)):
        slot_screw(G, -W / 2 - 0.0004, y, z, 0.0021, 'x', B, ang=0.4 + z * 30)
        pin(G, W / 2, y, z, 0.0018, BM)
    # cross-bolt base-pin latch + knurled base-pin head
    xcyl(G, 0.0027, W + 0.0030, 0, CY - 0.0020, -0.0640, 16, 'a_steel', 'body', 0.0005)
    G.lathe([(0.0, -0.0745), (0.0034, -0.0745), (0.0034, -0.0790), (0.0, -0.0790)], 0, CY, 12, 'a_steel', bev=0.0002, name='basepin')
    G.lathe([(0.0, -0.0790), (0.0048, -0.0790), (0.0048, -0.0870), (0.0036, -0.0880), (0.0, -0.0880)], 0, CY, 16, 'a_steelk', bev=0.0, name='pinhead')
    # ---------------- barrel, ejector housing + rod button, front sight
    rev_barrel(G, -0.0720, -0.2710, 0.0120, 0.0100, B, rib=False)
    ex, ey = 0.0110, 0.0430
    hs = G.extrude(rrect(0.0110, 0.0180, 0.0050, 3, ex, ey), -0.0745, -0.1850, B, bev=0.0010, name='ejhousing')
    hcut(G, hs, G.cutter(G.box, 0.0030, 0.010, 0.080, ex, ey - 0.0090, -0.1400))                                 # rod-button slot underneath
    slot_screw(G, ex + 0.0055 + 0.0003, ey + 0.0010, -0.0900, 0.0019, 'x', B, ang=0.9)
    rx, ry = RC * math.cos(-PI / 6), CY + RC * math.sin(-PI / 6)
    G.lathe([(0.0, -0.1850), (0.0026, -0.1850), (0.0026, -0.1890), (0.0, -0.1890)], ex, ey, 12, 'a_steel', bev=0.0, name='rod')
    G.lathe([(0.0, -0.1890), (0.0048, -0.1890), (0.0048, -0.1960), (0.0036, -0.1975), (0.0, -0.1975)], ex, ey, 16, 'a_steelk', bev=0.0, name='button')
    fz = -0.2560
    G.prism([(fz + 0.0110, 0.0702), (fz - 0.0110, 0.0702), (fz - 0.0110, 0.0738), (fz + 0.0110, 0.0738)], 0.0064, 0, B, bev=0.0005, name='fbase')
    G.prism([(fz + 0.0085, 0.0736), (fz - 0.0080, 0.0736), (fz - 0.0080, 0.0836), (fz - 0.0045, 0.0838)], 0.0034, 0, BM, bev=0.0003, seg=1, name='ramp')
    G.prism([(fz - 0.0030, 0.0786), (fz - 0.0042, 0.0786), (fz - 0.0074, 0.0834), (fz - 0.0050, 0.0834)], 0.0036, 0, 'a_red', bev=0.0, seg=1, name='insert')
    xcyl(G, 0.0009, 0.0068, 0, 0.0718, fz + 0.0060, 10, 'a_steel', 'body', 0.0)
    # ---------------- protected adjustable rear sight
    adj_rear_sight(G, 0.0040, 0.0795, 0.0846, ears=0.0094)
    # ---------------- SA hammer (wide checkered spur) + trigger + guard
    G.prism([(0.0150, 0.0570), (0.0260, 0.0555), (0.0360, 0.0620), (0.0440, 0.0690), (0.0485, 0.0750), (0.0455, 0.0780), (0.0330, 0.0760), (0.0230, 0.0790),
             (0.0160, 0.0780), (0.0130, 0.0715), (0.0125, 0.0640)], 0.0080, 0, BM, bev=0.0007, name='hammer')
    G.prism([(0.0370, 0.0700), (0.0490, 0.0722), (0.0555, 0.0775), (0.0540, 0.0828), (0.0450, 0.0815), (0.0360, 0.0770)], 0.0160, 0, 'a_bluedk', bev=0.0010, name='spur')
    trig = qb((-0.0195, 0.0205), (-0.0275, 0.0080), (-0.0205, -0.0020), 5) + qb((-0.0160, -0.0020), (-0.0215, 0.0080), (-0.0140, 0.0205), 5)
    G.prism(trig, 0.0060, 0, BM, bev=0.0010, seg=2, name='trigger')
    go = [(-0.0440, 0.0215), (-0.0452, 0.0080)] + qb((-0.0452, 0.0080), (-0.0458, -0.0068), (-0.0320, -0.0072), 5)[1:] + [(-0.0100, -0.0072)] + \
         qb((-0.0100, -0.0072), (0.0012, -0.0068), (0.0040, 0.0080), 5)[1:] + [(0.0048, 0.0215)]
    gi = [(-0.0408, 0.0222), (-0.0418, 0.0080)] + qb((-0.0418, 0.0080), (-0.0422, -0.0036), (-0.0318, -0.0040), 5)[1:] + [(-0.0106, -0.0040)] + \
         qb((-0.0106, -0.0040), (-0.0016, -0.0036), (0.0008, 0.0080), 5)[1:] + [(0.0014, 0.0222)]
    guard = G.prism(go, 0.0098, 0, B, bev=0.0018, seg=2, name='guard')
    hcut(G, guard, G.cutter(G.prism, gi, 0.04, 0, 'poly'))
    # ---------------- plow-handle grip frame + smooth walnut panels + escutcheon screw
    gp = [(0.0020, 0.0240)] + qb((0.0020, 0.0240), (0.0045, -0.0220), (0.0160, -0.0580), 6)[1:] + qb((0.0160, -0.0580), (0.0210, -0.0690), (0.0360, -0.0695), 3)[1:] + \
         qb((0.0360, -0.0695), (0.0580, -0.0700), (0.0640, -0.0600), 3)[1:] + qb((0.0640, -0.0600), (0.0500, -0.0300), (0.0500, 0.0000), 4)[1:] + \
         qb((0.0500, 0.0000), (0.0470, 0.0300), (0.0400, 0.0480), 4)[1:] + [(0.0330, 0.0400), (0.0220, 0.0300)]
    G.prism(gp, 0.0300, 0, B, bev=0.0028, seg=3, name='gripframe')
    pn = [(0.0090, 0.0150)] + qb((0.0090, 0.0150), (0.0110, -0.0240), (0.0220, -0.0540), 5)[1:] + qb((0.0220, -0.0540), (0.0380, -0.0600), (0.0520, -0.0580), 3)[1:] + \
         qb((0.0520, -0.0580), (0.0425, -0.0300), (0.0430, -0.0040), 4)[1:] + qb((0.0430, -0.0040), (0.0415, 0.0180), (0.0380, 0.0270), 3)[1:] + [(0.0300, 0.0265)]
    G.prism(pn, 0.0360, 0, 'a_walnut', bev=0.0048, seg=4, name='panels')
    for sx in (-1, 1):
        G.cyl(0.0034, 0.0010, sx * 0.0181, -0.0200, 0.0300, 'x', 16, 'a_steel', bev=0.0002)                            # escutcheon
        slot_screw(G, sx * 0.0187, -0.0200, 0.0300, 0.0024, 'x', 'a_steel', ang=0.7)
    # ---------------- cylinder
    revolver_cylinder(G, 0.0222, -0.0020, -0.0480, B)
    G.empty('muzzle', 0, RBY, -0.274)
    G.empty('sight_anchor', 0, 0.0835, -0.1)
    G.empty('eject', 0.02, 0.06, -0.03)
    return G


# ================================================================== custom .44 "雷帝" (revolver_raitei)
def revolver_raitei():
    """Custom .44 Magnum: deep-black DA frame and sideplate, heavy full-lug barrel with a vented, matted rib, four top
    ports and a gold crown band; gold hammer (knurled spur), trigger, cylinder release, screws and front bead; gold
    lightning inlays on both lug flanks; black finger-groove grips with plain gold medallions. Cylinder ('mag'): heavy,
    unfluted, gold band, loaded."""
    G = AGun('revolver_raitei')
    B, Au = 'a_black', 'a_gold'
    W = 0.032
    fr = [(0.0085, 0.0790), (-0.0505, 0.0790), (-0.0545, 0.0768), (-0.0545, 0.0300), (-0.0525, 0.0228), (-0.0465, 0.0188), (-0.0040, 0.0188), (0.0040, 0.0230),
          (0.0150, 0.0262), (0.0300, 0.0300), (0.0400, 0.0360), (0.0412, 0.0440), (0.0370, 0.0505), (0.0300, 0.0570), (0.0215, 0.0650), (0.0140, 0.0718), (0.0105, 0.0770)]
    frame = G.prism(fr, W, 0, B, bev=0.0018, seg=3, name='frame')
    cutall(G, frame, [G.cutter(G.box, 0.06, 0.0490, 0.0475, 0, 0.0480, -0.0250),
                      G.cutter(G.box, 0.0086, 0.04, 0.034, 0, 0.0720, 0.0260),
                      G.cutter(G.box, 0.0090, 0.012, 0.030, 0, 0.0180, -0.0200)])
    G.lathe([(0.0, 0.0058), (0.0226, 0.0058), (0.0236, 0.0040), (0.0236, -0.0006), (0.0, -0.0006)], 0, CY, 40, B, bev=0.0004, name='shield')
    hcut(G, G.parts['body'][-1], G.cutter(G.box, 0.05, 0.03, 0.03, 0, 0.0855, 0.0))
    G.cyl(0.0019, 0.0012, 0, RBY, -0.0007, 'z', 12, Au, bev=0)
    sp = [(0.0010, 0.0700), (0.0010, 0.0250), (0.0160, 0.0262), (0.0300, 0.0320), (0.0362, 0.0430), (0.0310, 0.0545), (0.0190, 0.0650), (0.0110, 0.0700)]
    G.prism(sp, 0.0008, W / 2, B, bev=0.0003, seg=1, name='sideplate')
    for z, y in ((0.0050, 0.0655), (0.0275, 0.0395), (0.0080, 0.0300)):
        slot_screw(G, W / 2 + 0.0004, y, z, 0.0021, 'x', Au, ang=0.5 + z * 20)
    slot_screw(G, W / 2, 0.0262, -0.0475, 0.0019, 'x', Au, ang=1.1)
    pin(G, -W / 2, 0.0300, 0.0215, 0.0016, Au); pin(G, -W / 2, 0.0610, 0.0262, 0.0019, Au)
    tp = G.prism([(0.0125, 0.0500), (0.0010, 0.0506), (-0.0005, 0.0532), (0.0010, 0.0568), (0.0130, 0.0570), (0.0150, 0.0535)], 0.0030, -W / 2 - 0.0014, Au, bev=0.0006, name='thumbpiece')
    hcut(G, tp, G.join_cutters([G.cutter(G.box, 0.006, 0.010, 0.0008, -W / 2 - 0.003, 0.0535, 0.0110 - i * 0.0017) for i in range(6)]))
    # ---------------- heavy barrel + full lug + vented rib + ports + gold band
    z0, z1 = -0.0490, -0.2535
    br, _ = rev_barrel(G, z0, z1, 0.0132, 0.0128, B, rib=False, seg=36)
    btop = RBY + 0.0128
    rt = btop + 0.0046
    rib = G.extrude([(-0.0049, btop - 0.0030), (0.0049, btop - 0.0030), (0.0049, rt - 0.0008), (0.0041, rt), (-0.0041, rt), (-0.0049, rt - 0.0008)], -0.0520, z1 + 0.0010, B, bev=0.0004, name='rib')
    cutall(G, rib, [G.join_cutters([G.cutter(G.box, 0.02, 0.0026, 0.0150, 0, btop + 0.0013, -0.0800 - i * 0.0230) for i in range(7)]),
                    G.join_cutters([G.cutter(G.box, 0.0078, 0.0011, 0.0011, 0, rt, -0.0600 - i * 0.0026) for i in range(int((0.2535 - 0.068) / 0.0026))])])
    rib['bev'] = 0.0003; rib['seg'] = 1
    ports = []
    for sx in (-1, 1):
        for i in range(2):
            c = G.cutter(G.box, 0.0030, 0.0120, 0.0075, 0, 0, 0)
            _xform_three(c, rot=(0, 0, sx * 0.60)); _xform_three(c, loc=(sx * 0.0080, RBY + 0.0100, -0.2280 + i * 0.0120))
            ports.append(c)
    hcut(G, br, G.join_cutters(ports))
    br['bev'] = 0.0
    G.lathe([(0.0127, z1 + 0.0060), (0.0134, z1 + 0.0060), (0.0134, z1 + 0.0016), (0.0127, z1 + 0.0016)], 0, RBY, 36, Au, bev=0.0002, closed=True, name='band')
    lug = G.prism([(-0.0545, RBY - 0.0068), (z1 + 0.0020, RBY - 0.0068), (z1 + 0.0020, 0.0400), (z1 + 0.0060, 0.0336)] + qb((z1 + 0.0060, 0.0336), (-0.1600, 0.0312), (-0.0600, 0.0318), 3)[1:] + [(-0.0545, 0.0360)],
                  0.0190, 0, B, bev=0.0014, seg=2, name='lug')
    hcut(G, lug, G.cutter(G.cyl, 0.0030, 0.01, 0, 0.0420, z1 + 0.0020, 'z', 14))                                       # front locking-plunger hole
    # gold lightning inlays (tapered zig-zag) on both lug flanks
    cl = [(-0.0820, 0.0470), (-0.1150, 0.0515), (-0.1300, 0.0420), (-0.1700, 0.0490), (-0.1840, 0.0385), (-0.2380, 0.0445)]
    n = len(cl)
    up = [(z, y + 0.0019 * (1 - i / (n - 1)) + 0.0004) for i, (z, y) in enumerate(cl)]
    dn = [(z, y - 0.0019 * (1 - i / (n - 1)) - 0.0004) for i, (z, y) in enumerate(cl)]
    for sx in (-1, 1):
        G.prism(up + list(reversed(dn)), 0.0010, sx * 0.0096, Au, bev=0.0, seg=1, name='bolt')
    # ---------------- sights: ramp with gold bead (front), black adjustable rear
    fz = -0.2400
    G.prism([(fz - 0.0130, rt - 0.0004), (fz, rt - 0.0004), (fz, 0.0838), (fz - 0.0006, 0.0845), (fz - 0.0040, 0.0845)], 0.0040, 0, B, bev=0.0004, seg=1, name='ramp')
    G.cyl(0.0015, 0.0010, 0, 0.0827, fz + 0.0004, 'z', 14, Au, bev=0)
    adj_rear_sight(G, 0.0010, 0.0790, 0.0856, mat=B)
    # ---------------- gold hammer + trigger, guard
    G.prism([(0.0110, 0.0560), (0.0230, 0.0545), (0.0330, 0.0600), (0.0400, 0.0660), (0.0445, 0.0720), (0.0420, 0.0752), (0.0300, 0.0735), (0.0200, 0.0760),
             (0.0130, 0.0748), (0.0095, 0.0690), (0.0090, 0.0630)], 0.0078, 0, Au, bev=0.0007, name='hammer')
    G.prism([(0.0330, 0.0688), (0.0450, 0.0703), (0.0508, 0.0742), (0.0494, 0.0778), (0.0420, 0.0768), (0.0330, 0.0742)], 0.0125, 0, 'a_goldk', bev=0.0009, name='spur')
    xcyl(G, 0.0026, W + 0.0006, 0, 0.0565, 0.0175, 14, Au)
    trig = qb((-0.0205, 0.0192), (-0.0285, 0.0070), (-0.0215, -0.0025), 5) + qb((-0.0158, -0.0025), (-0.0218, 0.0070), (-0.0140, 0.0192), 5)
    G.prism(trig, 0.0088, 0, Au, bev=0.0016, seg=2, name='trigger')
    go = [(-0.0440, 0.0200), (-0.0452, 0.0080)] + qb((-0.0452, 0.0080), (-0.0458, -0.0068), (-0.0320, -0.0072), 5)[1:] + [(-0.0100, -0.0072)] + \
         qb((-0.0100, -0.0072), (0.0012, -0.0068), (0.0040, 0.0080), 5)[1:] + [(0.0048, 0.0200)]
    gi = [(-0.0408, 0.0212), (-0.0418, 0.0080)] + qb((-0.0418, 0.0080), (-0.0422, -0.0036), (-0.0318, -0.0040), 5)[1:] + [(-0.0106, -0.0040)] + \
         qb((-0.0106, -0.0040), (-0.0016, -0.0036), (0.0008, 0.0080), 5)[1:] + [(0.0014, 0.0212)]
    guard = G.prism(go, 0.0098, 0, B, bev=0.0018, seg=2, name='guard')
    hcut(G, guard, G.cutter(G.prism, gi, 0.04, 0, 'poly'))
    # ---------------- black finger-groove grips + plain gold medallions
    P, TILT = (0.030, 0.026), 0.36
    st = [(-0.004, 0.0255, 0.0150, 0.0300), (0.008, 0.0265, 0.0185, 0.0350), (0.020, 0.0222, 0.0200, 0.0374)]
    v = 0.026
    while v < 0.093:
        uf = 0.0222 + 0.0024 * math.cos(2 * PI * (v - 0.034) / 0.0255)
        st.append((v, uf, 0.0205 + 0.0015 * (v - 0.026) / 0.067, 0.0378 - 0.0010 * max(0, v - 0.07) / 0.023))
        v += 0.0042
    st += [(0.098, 0.0228, 0.0222, 0.0356), (0.104, 0.0205, 0.0195, 0.0310)]
    grip_loft(G, P, TILT, st, 'a_rubber', 'body', n=28, p=2.6, name='grips')
    for sx in (-1, 1):
        md = G.lathe([(0.0, -0.0008), (0.0058, -0.0008), (0.0058, 0.0002), (0.0050, 0.0008), (0.0, 0.0010)], 0, 0, 24, Au, bev=0.0, name='medallion')
        _xform_three(md, rot=(0, sx * PI / 2, 0)); _xform_three(md, loc=(sx * 0.0188, P[0] - 0.0300, P[1] - 0.0010))
        grip_rot(md, P, TILT)
    # ---------------- heavy unfluted cylinder with a gold band
    revolver_cylinder(G, 0.0236, -0.0020, -0.0480, B, flutes=False, band=Au)
    G.empty('muzzle', 0, RBY, -0.256)
    G.empty('sight_anchor', 0, 0.0845, -0.1)
    G.empty('eject', 0.02, 0.06, -0.03)
    return G


BUILD_HD = {'pistol': pistol, 'revolver': revolver, 'pistol_deagle': pistol_deagle, 'smg': smg, 'smg_mpx': smg_mpx, 'smg_vector': smg_vector, 'pdw': pdw, 'revolver_bhawk': revolver_bhawk, 'revolver_raitei': revolver_raitei}
HD_TEX = {'pistol': 2048, 'revolver': 2048, 'pistol_deagle': 2048, 'smg': 2048, 'smg_mpx': 2048, 'smg_vector': 2048, 'pdw': 2048, 'revolver_bhawk': 2048, 'revolver_raitei': 2048}
HD_JPEG = {'pistol': 82, 'revolver': 77, 'pistol_deagle': 80, 'smg': 78, 'smg_mpx': 76, 'smg_vector': 76, 'pdw': 80, 'revolver_bhawk': 78, 'revolver_raitei': 78}
