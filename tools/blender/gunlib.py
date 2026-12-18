# GREYZONE weapon model toolkit for Blender 5.x (headless).
#
# All geometry is authored in THREE.js space (metres): x = right, y = up, z = back (barrel toward -z),
# origin = grip / trigger area — exactly the space src/weapons.js buildGun() uses, so the numbers can
# be compared 1:1 with the procedural fallback. Vertices are converted to Blender space (x, -z, y)
# when a mesh is created; the glTF exporter (+Y up) converts them back.
#
# Pipeline per gun: primitives (bmesh) -> booleans -> bevel (harden normals) -> join per part ->
# smart-UV atlas -> Cycles bake (albedo / roughness / metal / AO / normal from procedural shaders with
# bevel-node edge wear, noise breakup and stipple bump) -> one PBR material -> .glb (no Draco).
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector, Matrix, Euler

C3 = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # three -> blender
RAD = math.radians


def t2b(x, y, z):
    return Vector((x, -z, y))


# ------------------------------------------------------------------ 2D profile helpers
def arc(cx, cy, r, a0, a1, n=8):
    """Points on a circle arc, angles in degrees (inclusive)."""
    return [(cx + r * math.cos(RAD(a0 + (a1 - a0) * i / n)), cy + r * math.sin(RAD(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def qb(p0, c, p1, n=6):
    """Quadratic bezier points p0..p1 (inclusive)."""
    out = []
    for i in range(n + 1):
        t = i / n
        out.append(((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
                    (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]))
    return out


def rrect(w, h, r, n=3, cx=0.0, cy=0.0):
    """Rounded rectangle (CCW)."""
    r = min(r, w / 2 - 1e-5, h / 2 - 1e-5)
    hw, hh = w / 2, h / 2
    pts = []
    for (ox, oy, a0) in ((hw - r, -hh + r, -90), (hw - r, hh - r, 0), (-hw + r, hh - r, 90), (-hw + r, -hh + r, 180)):
        pts += arc(cx + ox, cy + oy, r, a0, a0 + 90, n) if r > 1e-6 else [(cx + ox, cy + oy)]
    return pts


def chamfer_rect(w, h, c, cx=0.0, cy=0.0):
    hw, hh = w / 2, h / 2
    return [(cx - hw + c, cy - hh), (cx + hw - c, cy - hh), (cx + hw, cy - hh + c), (cx + hw, cy + hh - c),
            (cx + hw - c, cy + hh), (cx - hw + c, cy + hh), (cx - hw, cy + hh - c), (cx - hw, cy - hh + c)]


def _clean(pts):
    out = []
    for p in pts:
        if not out or (abs(out[-1][0] - p[0]) > 1e-7 or abs(out[-1][1] - p[1]) > 1e-7):
            out.append(p)
    if len(out) > 2 and abs(out[0][0] - out[-1][0]) < 1e-7 and abs(out[0][1] - out[-1][1]) < 1e-7:
        out.pop()
    return out


# ------------------------------------------------------------------ materials (procedural, baked later)
# name: base (linear rgb), rough, metal, wear colour, wear rough, wear metal, wear amount, colour noise, bump
PAL = {
    'steel':   ((0.030, 0.031, 0.033), 0.50, 0.80, (0.36, 0.36, 0.37), 0.30, 1.0, 0.85, 0.2, 'fine'),
    'steel2':  ((0.048, 0.049, 0.052), 0.42, 0.85, (0.45, 0.45, 0.46), 0.28, 1.0, 0.8, 0.25, 'fine'),
    'blued':   ((0.020, 0.023, 0.030), 0.30, 0.90, (0.52, 0.52, 0.53), 0.22, 1.0, 1.0, 0.18, None),
    'alu':     ((0.024, 0.024, 0.026), 0.45, 0.45, (0.30, 0.30, 0.31), 0.34, 1.0, 0.75, 0.14, 'fine'),
    'poly':    ((0.020, 0.020, 0.021), 0.66, 0.00, (0.055, 0.055, 0.057), 0.45, 0.0, 0.7, 0.30, 'cast'),
    'polygrip': ((0.018, 0.018, 0.019), 0.78, 0.00, (0.05, 0.05, 0.05), 0.5, 0.0, 0.5, 0.25, 'stipple'),
    'tan':     ((0.19, 0.145, 0.092), 0.72, 0.00, (0.40, 0.34, 0.25), 0.55, 0.0, 0.9, 0.34, 'cast'),
    'tan2':    ((0.165, 0.127, 0.081), 0.72, 0.00, (0.36, 0.31, 0.23), 0.55, 0.0, 0.9, 0.34, 'cast'),
    'tangrip': ((0.200, 0.150, 0.092), 0.80, 0.00, (0.30, 0.25, 0.17), 0.6, 0.0, 0.5, 0.25, 'stipple'),
    'olive':   ((0.062, 0.070, 0.042), 0.72, 0.00, (0.17, 0.17, 0.13), 0.55, 0.0, 0.9, 0.34, 'cast'),
    'olivegrip': ((0.062, 0.071, 0.042), 0.80, 0.00, (0.12, 0.13, 0.09), 0.6, 0.0, 0.5, 0.25, 'stipple'),
    'alugrey': ((0.07, 0.071, 0.073), 0.5, 0.5, (0.34, 0.34, 0.35), 0.34, 1.0, 0.7, 0.14, 'fine'),
    'white':   ((0.52, 0.53, 0.52), 0.62, 0.05, (0.40, 0.40, 0.40), 0.4, 1.0, 0.9, 0.25, 'cast'),
    'fabric':  ((0.055, 0.062, 0.038), 0.92, 0.00, (0.10, 0.11, 0.08), 0.9, 0.0, 0.4, 0.45, 'stipple'),
    'fde2':    ((0.105, 0.085, 0.058), 0.66, 0.00, (0.30, 0.26, 0.19), 0.5, 0.0, 0.9, 0.3, 'cast'),
    'red':     ((0.42, 0.03, 0.02), 0.45, 0.00, (0.5, 0.1, 0.08), 0.4, 0.0, 0.2, 0.1, None),
    'rubber':  ((0.016, 0.016, 0.016), 0.90, 0.00, (0.03, 0.03, 0.03), 0.8, 0.0, 0.2, 0.15, 'stipple'),
    'brass':   ((0.50, 0.33, 0.11), 0.32, 1.00, (0.75, 0.6, 0.35), 0.2, 1.0, 0.5, 0.2, None),
    'wood':    None,
    # item-variant finishes
    'stainless': ((0.40, 0.40, 0.41), 0.30, 1.00, (0.62, 0.62, 0.63), 0.18, 1.0, 0.45, 0.10, 'fine'),
    'gold':    ((0.60, 0.40, 0.12), 0.24, 1.00, (0.85, 0.66, 0.32), 0.16, 1.0, 0.35, 0.12, None),
    'bronze':  ((0.105, 0.072, 0.040), 0.48, 0.55, (0.34, 0.27, 0.18), 0.36, 1.0, 0.8, 0.18, 'fine'),
    'ral8000': ((0.165, 0.130, 0.062), 0.70, 0.00, (0.36, 0.31, 0.21), 0.55, 0.0, 0.9, 0.30, 'cast'),
    'tgreen':  ((0.040, 0.075, 0.038), 0.74, 0.00, (0.12, 0.16, 0.10), 0.6, 0.0, 0.6, 0.28, 'stipple'),
    'tungsten': ((0.058, 0.060, 0.060), 0.52, 0.30, (0.30, 0.30, 0.31), 0.36, 1.0, 0.8, 0.14, 'cast'),
    'smoke':   ((0.060, 0.044, 0.026), 0.26, 0.00, (0.16, 0.12, 0.08), 0.3, 0.0, 0.5, 0.20, None),
    'polygrey': ((0.050, 0.051, 0.053), 0.70, 0.00, (0.12, 0.12, 0.12), 0.5, 0.0, 0.7, 0.30, 'cast'),
    'ralgrip': ((0.165, 0.130, 0.062), 0.80, 0.00, (0.30, 0.26, 0.17), 0.6, 0.0, 0.5, 0.25, 'stipple'),
    # HD remake finishes (guns_hd.py): lighter edge wear, clearer metal / polymer / rubber split
    'anod':    ((0.030, 0.031, 0.034), 0.46, 0.55, (0.34, 0.34, 0.36), 0.32, 1.0, 0.50, 0.12, 'fine'),     # hard-coat anodised aluminium
    'park':    ((0.040, 0.040, 0.039), 0.62, 0.70, (0.40, 0.40, 0.41), 0.34, 1.0, 0.55, 0.22, 'cast'),     # manganese-phosphate steel
    'nitride': ((0.015, 0.015, 0.017), 0.34, 0.85, (0.42, 0.42, 0.44), 0.24, 1.0, 0.30, 0.10, 'fine'),     # black nitride slide / barrel
    'bcg':     ((0.085, 0.085, 0.088), 0.34, 0.90, (0.55, 0.55, 0.56), 0.22, 1.0, 0.50, 0.15, 'fine'),     # bolt carrier / bare machined steel
    'polyb':   ((0.021, 0.021, 0.022), 0.60, 0.00, (0.060, 0.060, 0.062), 0.42, 0.0, 0.45, 0.22, 'cast'),  # glass-filled black polymer
    'polytex': ((0.019, 0.019, 0.020), 0.74, 0.00, (0.055, 0.055, 0.057), 0.50, 0.0, 0.35, 0.18, 'pyramid'),  # moulded pyramid grip texture
    'polyrib': ((0.020, 0.020, 0.021), 0.66, 0.00, (0.058, 0.058, 0.060), 0.46, 0.0, 0.40, 0.20, 'cast'),
    'rubberx': ((0.017, 0.017, 0.017), 0.88, 0.00, (0.035, 0.035, 0.035), 0.8, 0.0, 0.2, 0.15, 'pyramid'),
    'magalu':  ((0.060, 0.061, 0.063), 0.52, 0.55, (0.36, 0.36, 0.37), 0.34, 1.0, 0.65, 0.16, 'fine'),     # grey dry-film aluminium magazine
    'coyote':  ((0.200, 0.150, 0.092), 0.52, 0.38, (0.46, 0.40, 0.31), 0.36, 0.9, 0.45, 0.16, 'fine'),     # coyote anodised receiver
    'coyote2': ((0.172, 0.130, 0.080), 0.56, 0.34, (0.44, 0.38, 0.29), 0.38, 0.9, 0.45, 0.16, 'fine'),
    'coyotep': ((0.185, 0.140, 0.088), 0.70, 0.00, (0.36, 0.31, 0.23), 0.55, 0.0, 0.5, 0.24, 'cast'),      # coyote polymer furniture
    'coyotex': ((0.180, 0.136, 0.085), 0.78, 0.00, (0.30, 0.25, 0.18), 0.60, 0.0, 0.4, 0.20, 'pyramid'),
    'awgreen': ((0.058, 0.068, 0.040), 0.66, 0.00, (0.16, 0.17, 0.12), 0.52, 0.0, 0.5, 0.26, 'cast'),      # olive polymer stock sides
    'awgrip':  ((0.054, 0.063, 0.037), 0.78, 0.00, (0.12, 0.13, 0.09), 0.60, 0.0, 0.35, 0.2, 'pyramid'),
    'brassc':  ((0.52, 0.36, 0.13), 0.30, 1.00, (0.78, 0.62, 0.36), 0.2, 1.0, 0.3, 0.12, None),            # cartridge case
    'copper':  ((0.45, 0.20, 0.10), 0.32, 1.00, (0.70, 0.40, 0.25), 0.22, 1.0, 0.3, 0.12, None),           # bullet jacket
    'woodl':   None,     # light satin hardwood, grain along the stock (long guns)
    'woodw':   None,     # walnut, grain along the stock (long guns)
}
# name: dark, light, breakup, wear colours, grain band direction (Blender axis), band scale, distortion
WOOD = {'wood': ((0.055, 0.022, 0.009), (0.16, 0.075, 0.03), (0.26, 0.14, 0.06), (0.3, 0.17, 0.08), 'Y', 28, 9),
        'woodl': ((0.13, 0.062, 0.024), (0.24, 0.125, 0.052), (0.3, 0.17, 0.08), (0.36, 0.22, 0.12), 'Z', 70, 5),
        'woodw': ((0.05, 0.02, 0.008), (0.13, 0.058, 0.022), (0.2, 0.1, 0.045), (0.26, 0.14, 0.07), 'Z', 70, 5)}
SPECIAL = {'lens', 'dot', 'glass'}
MATS = {}


def _n(nt, kind, loc=(0, 0), **kw):
    n = nt.nodes.new(kind)
    n.location = loc
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def _math(nt, op, a, b=None, clamp=False):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def _maprange(nt, v, f0, f1, t0=0.0, t1=1.0):
    n = nt.nodes.new('ShaderNodeMapRange'); n.clamp = True
    nt.links.new(v, n.inputs['Value'])
    n.inputs['From Min'].default_value = f0; n.inputs['From Max'].default_value = f1
    n.inputs['To Min'].default_value = t0; n.inputs['To Max'].default_value = t1
    return n.outputs['Result']


def _mixc(nt, fac, a, b):
    n = nt.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = 'MIX'
    if isinstance(fac, (int, float)):
        n.inputs['Factor'].default_value = fac
    else:
        nt.links.new(fac, n.inputs['Factor'])
    for sock, v in ((n.inputs[6], a), (n.inputs[7], b)):
        if isinstance(v, tuple):
            sock.default_value = (*v, 1.0)
        else:
            nt.links.new(v, sock)
    return n.outputs[2]


def get_mat(name):
    if name in MATS:
        return MATS[name]['mat']
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    nt.nodes.clear()
    out = _n(nt, 'ShaderNodeOutputMaterial', (900, 0))
    bsdf = _n(nt, 'ShaderNodeBsdfPrincipled', (600, 0))
    nt.links.new(bsdf.outputs[0], out.inputs['Surface'])
    info = {'mat': m, 'out': out, 'bsdf': bsdf, 'special': name in SPECIAL}
    MATS[name] = info
    if name in SPECIAL:
        col = {'lens': (0.02, 0.05, 0.07), 'dot': (1, 0.05, 0.05), 'glass': (0.5, 0.7, 0.8)}[name]
        bsdf.inputs['Base Color'].default_value = (*col, 1)
        bsdf.inputs['Metallic'].default_value = 1.0 if name == 'lens' else 0.0
        bsdf.inputs['Roughness'].default_value = 0.05
        if name == 'lens':
            bsdf.inputs['Emission Color'].default_value = (0.004, 0.012, 0.018, 1); bsdf.inputs['Emission Strength'].default_value = 1.0
        if name == 'dot':
            bsdf.inputs['Emission Color'].default_value = (1, 0.05, 0.05, 1); bsdf.inputs['Emission Strength'].default_value = 3.0
        if name == 'glass':
            bsdf.inputs['Alpha'].default_value = 0.15
        return m
    tc = _n(nt, 'ShaderNodeTexCoord', (-1400, 0))
    obj = tc.outputs['Object']
    geo = _n(nt, 'ShaderNodeNewGeometry', (-1400, -300))
    # --- edge mask (convex edges only) from the bevel shader trick
    bev = _n(nt, 'ShaderNodeBevel', (-1200, -300)); bev.samples = 8; bev.inputs['Radius'].default_value = 0.0016
    dp = nt.nodes.new('ShaderNodeVectorMath'); dp.operation = 'DOT_PRODUCT'
    nt.links.new(bev.outputs[0], dp.inputs[0]); nt.links.new(geo.outputs['Normal'], dp.inputs[1])
    edge = _maprange(nt, dp.outputs['Value'], 0.996, 0.93)
    convex = _maprange(nt, geo.outputs['Pointiness'], 0.5, 0.53)
    nz = _n(nt, 'ShaderNodeTexNoise', (-1200, 200)); nz.inputs['Scale'].default_value = 140; nz.inputs['Detail'].default_value = 8
    nt.links.new(obj, nz.inputs['Vector'])
    breakup = _maprange(nt, nz.outputs['Fac'], 0.42, 0.62)
    nz2 = _n(nt, 'ShaderNodeTexNoise', (-1200, 500)); nz2.inputs['Scale'].default_value = 22; nz2.inputs['Detail'].default_value = 4
    nt.links.new(obj, nz2.inputs['Vector'])
    big = nz2.outputs['Fac']
    if name in WOOD:
        # walnut: grain bands along the barrel axis, distorted
        w0, w1, w2, w3, wdir, wsc, wdist = WOOD[name]
        wave = _n(nt, 'ShaderNodeTexWave', (-900, 300)); wave.wave_type = 'BANDS'; wave.bands_direction = wdir
        wave.inputs['Scale'].default_value = wsc; wave.inputs['Distortion'].default_value = wdist; wave.inputs['Detail'].default_value = 3
        nt.links.new(obj, wave.inputs['Vector'])
        g = _maprange(nt, wave.outputs['Fac'], 0.15, 0.95)
        base = _mixc(nt, g, w0, w1)
        base = _mixc(nt, _math(nt, 'MULTIPLY', breakup, 0.25), base, w2)
        wear = _math(nt, 'MULTIPLY', _math(nt, 'MULTIPLY', edge, convex), breakup, clamp=True)
        col = _mixc(nt, _math(nt, 'MULTIPLY', wear, 0.6), base, w3)
        rough = _maprange(nt, wave.outputs['Fac'], 0, 1, 0.38, 0.55)
        metal = None
        bump_h = wave.outputs['Fac']; bump_s = 0.12; bump_d = 0.0003
    else:
        base, r0, m0, wc, wr, wm, wa, cn, bumpk = PAL[name]
        # mottled base: large + fine noise brightness variation
        var = _math(nt, 'ADD', _math(nt, 'MULTIPLY', _math(nt, 'SUBTRACT', big, 0.5), cn * 1.6), 1.0)
        mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
        mul.inputs[6].default_value = (*base, 1)
        cv = nt.nodes.new('ShaderNodeCombineColor')
        for i in range(3):
            nt.links.new(var, cv.inputs[i])
        nt.links.new(cv.outputs[0], mul.inputs[7])
        basec = mul.outputs[2]
        wear = _math(nt, 'MULTIPLY', _math(nt, 'MULTIPLY', edge, convex), breakup, clamp=True)
        wear = _math(nt, 'MULTIPLY', wear, wa, clamp=True)
        # handling scuffs on broad faces
        scuff = _math(nt, 'MULTIPLY', _maprange(nt, big, 0.55, 0.75), 0.12 * wa)
        wearall = _math(nt, 'ADD', wear, scuff, clamp=True)
        col = _mixc(nt, wearall, basec, wc)
        rv = _math(nt, 'ADD', _math(nt, 'MULTIPLY', _math(nt, 'SUBTRACT', nz.outputs['Fac'], 0.5), 0.18), r0)
        rough = _math(nt, 'ADD', _math(nt, 'MULTIPLY', wearall, wr - r0), rv, clamp=True)
        metal = _math(nt, 'ADD', _math(nt, 'MULTIPLY', wearall, wm - m0), m0, clamp=True)
        bump_h = None
        if bumpk == 'stipple':
            vor = _n(nt, 'ShaderNodeTexVoronoi', (-900, -600)); vor.inputs['Scale'].default_value = 700
            nt.links.new(obj, vor.inputs['Vector'])
            bump_h = vor.outputs['Distance']; bump_s = 0.9; bump_d = 0.0006
        elif bumpk == 'cast':
            fn = _n(nt, 'ShaderNodeTexNoise', (-900, -600)); fn.inputs['Scale'].default_value = 900; fn.inputs['Detail'].default_value = 2
            nt.links.new(obj, fn.inputs['Vector'])
            bump_h = fn.outputs['Fac']; bump_s = 0.12; bump_d = 0.0002
        elif bumpk == 'pyramid':
            # moulded grip texture: small square pyramids (min of triangle waves along the two in-plane axes, max over the pairs)
            ws = []
            for d in ('X', 'Y', 'Z'):
                wv = _n(nt, 'ShaderNodeTexWave', (-900, -600)); wv.wave_type = 'BANDS'; wv.bands_direction = d; wv.wave_profile = 'TRI'
                wv.inputs['Scale'].default_value = 150; wv.inputs['Distortion'].default_value = 0.0
                nt.links.new(obj, wv.inputs['Vector'])
                ws.append(wv.outputs['Fac'])
            sepn = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Normal'], sepn.inputs[0])
            ax = _math(nt, 'ABSOLUTE', sepn.outputs[0]); ay = _math(nt, 'ABSOLUTE', sepn.outputs[1]); az = _math(nt, 'ABSOLUTE', sepn.outputs[2])
            pyz = _math(nt, 'MINIMUM', ws[1], ws[2]); pxz = _math(nt, 'MINIMUM', ws[0], ws[2]); pxy = _math(nt, 'MINIMUM', ws[0], ws[1])
            # pick the pair lying in the surface (largest normal component decides)
            sx = _math(nt, 'MULTIPLY', _math(nt, 'GREATER_THAN', ax, ay), _math(nt, 'GREATER_THAN', ax, az))
            sy = _math(nt, 'MULTIPLY', _math(nt, 'GREATER_THAN', ay, ax), _math(nt, 'GREATER_THAN', ay, az))
            h1 = _math(nt, 'ADD', _math(nt, 'MULTIPLY', sx, pyz), _math(nt, 'MULTIPLY', sy, pxz))
            sz = _math(nt, 'SUBTRACT', 1.0, _math(nt, 'ADD', sx, sy, clamp=True))
            bump_h = _math(nt, 'ADD', h1, _math(nt, 'MULTIPLY', sz, pxy)); bump_s = 1.0; bump_d = 0.0007
        elif bumpk == 'fine':
            fn = _n(nt, 'ShaderNodeTexNoise', (-900, -600)); fn.inputs['Scale'].default_value = 1400; fn.inputs['Detail'].default_value = 2
            nt.links.new(obj, fn.inputs['Vector'])
            bump_h = fn.outputs['Fac']; bump_s = 0.07; bump_d = 0.0001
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
    info['col'] = col; info['rough'] = rough
    info['metal'] = metal
    emit = _n(nt, 'ShaderNodeEmission', (600, 300))
    info['emit'] = emit
    return m


# ------------------------------------------------------------------ mesh primitives (three space)
class Gun:
    def __init__(self, kind):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        MATS.clear()
        self.kind = kind
        self.parts = {}
        self.pivots = {}
        self.empties = {}
        self.col = bpy.context.scene.collection

    # -- low level
    def _finish_bm(self, bm, name, mat, part, bev, seg, rot=None, pivot=(0, 0, 0), sharp=32):
        if rot:
            bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(pivot), matrix=Euler(rot, 'XYZ').to_matrix())
        bm.transform(C3)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(name, me)
        self.col.objects.link(ob)
        me.materials.append(get_mat(mat))
        _mark_sharp(me, sharp)
        ob['bev'] = bev; ob['seg'] = seg; ob['sharp'] = sharp
        if part:
            self.parts.setdefault(part, []).append(ob)
        return ob

    def prism(self, pts, width, x=0.0, mat='steel', part='body', bev=0.0008, seg=2, rot=None, pivot=(0, 0, 0), name='p', sharp=32):
        """Side-view profile pts=[(z, y)...] extruded along x (centred on x)."""
        pts = _clean(pts)
        bm = bmesh.new()
        a = [bm.verts.new((x - width / 2, y, z)) for z, y in pts]
        b = [bm.verts.new((x + width / 2, y, z)) for z, y in pts]
        bm.faces.new(a); bm.faces.new(list(reversed(b)))
        n = len(pts)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
        return self._finish_bm(bm, name, mat, part, bev, seg, rot, pivot, sharp)

    def extrude(self, pts, z0, z1, mat='steel', part='body', bev=0.0008, seg=2, rot=None, pivot=(0, 0, 0), name='e', scale1=None, sharp=32):
        """Cross-section pts=[(x, y)...] extruded along z from z0 to z1. scale1=(sx, sy, cx, cy) tapers the z1 end."""
        pts = _clean(pts)
        bm = bmesh.new()
        a = [bm.verts.new((px, py, z0)) for px, py in pts]
        if scale1:
            sx, sy, cx, cy = scale1
            b = [bm.verts.new((cx + (px - cx) * sx, cy + (py - cy) * sy, z1)) for px, py in pts]
        else:
            b = [bm.verts.new((px, py, z1)) for px, py in pts]
        bm.faces.new(a); bm.faces.new(list(reversed(b)))
        n = len(pts)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
        return self._finish_bm(bm, name, mat, part, bev, seg, rot, pivot, sharp)

    def box(self, w, h, d, x, y, z, mat='steel', part='body', bev=0.0008, seg=2, rot=None, name='b', chamfer=0.0):
        pts = chamfer_rect(w, h, chamfer, x, y) if chamfer > 0 else [(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)]
        return self.extrude(pts, z + d / 2, z - d / 2, mat, part, bev, seg, rot, (x, y, z), name)

    def lathe(self, prof, x=0.0, y=0.0, seg=24, mat='steel', part='body', bev=0.0006, segb=2, rot=None, pivot=None, name='l', phase=0.0, cap=True, sharp=32, closed=False):
        """Revolve prof=[(r, z)...] around the axis parallel to z through (x, y)."""
        prof = [p for i, p in enumerate(prof) if i == 0 or (abs(p[0] - prof[i - 1][0]) > 1e-7 or abs(p[1] - prof[i - 1][1]) > 1e-7)]
        bm = bmesh.new()
        rings = []
        for r, z in prof:
            if r < 1e-6:
                rings.append([bm.verts.new((x, y, z))])
            else:
                rings.append([bm.verts.new((x + r * math.cos(phase + 2 * math.pi * i / seg), y + r * math.sin(phase + 2 * math.pi * i / seg), z)) for i in range(seg)])
        pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
        if closed:
            cap = False
        for ra, rb in pairs:
            if len(ra) == 1 and len(rb) == 1:
                continue
            if len(ra) == 1:
                for i in range(seg):
                    bm.faces.new((ra[0], rb[i], rb[(i + 1) % seg]))
            elif len(rb) == 1:
                for i in range(seg):
                    bm.faces.new((ra[i], ra[(i + 1) % seg], rb[0]))
            else:
                for i in range(seg):
                    j = (i + 1) % seg
                    bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
        if cap:
            if len(rings[0]) > 1:
                bm.faces.new(list(reversed(rings[0])))
            if len(rings[-1]) > 1:
                bm.faces.new(rings[-1])
        return self._finish_bm(bm, name, mat, part, bev, segb, rot, pivot or (x, y, prof[0][1]), sharp)

    def cyl(self, r, length, x, y, z, axis='z', seg=20, mat='steel', part='body', bev=0.0006, name='c', r2=None):
        r2 = r if r2 is None else r2
        if axis == 'z':
            return self.lathe([(r, z - length / 2), (r2, z + length / 2)], x, y, seg, mat, part, bev, name=name)
        rot = (0, math.pi / 2, 0) if axis == 'x' else (math.pi / 2, 0, 0)
        return self.lathe([(r, z - length / 2), (r2, z + length / 2)], x, y, seg, mat, part, bev, rot=rot, pivot=(x, y, z), name=name)

    def torus(self, R, r, x, y, z, axis='z', seg=24, seg2=8, mat='steel', part='body', name='t'):
        bm = bmesh.new()
        rings = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            c, s = math.cos(a), math.sin(a)
            ring = []
            for j in range(seg2):
                b = 2 * math.pi * j / seg2
                rr = R + r * math.cos(b)
                ring.append(bm.verts.new((rr * c, rr * s, r * math.sin(b))))
            rings.append(ring)
        for i in range(seg):
            A, B = rings[i], rings[(i + 1) % seg]
            for j in range(seg2):
                k = (j + 1) % seg2
                bm.faces.new((A[j], B[j], B[k], A[k]))
        rot = None
        if axis == 'x':
            rot = (0, math.pi / 2, 0)
        elif axis == 'y':
            rot = (math.pi / 2, 0, 0)
        if rot:
            bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector((0, 0, 0)), matrix=Euler(rot, 'XYZ').to_matrix())
        bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((x, y, z)))
        return self._finish_bm(bm, name, mat, part, 0.0, 1, sharp=80)

    def loft(self, rings, mat='steel', part='body', bev=0.0, seg=1, name='loft', sharp=40, caps=True, loop=False):
        """Skin a list of rings (each a list of (x, y, z) three-space points, same count) into a closed solid.
        loop=True joins the last ring back to the first (swept closed loops, e.g. trigger guards)."""
        bm = bmesh.new()
        vs = [[bm.verts.new(p) for p in ring] for ring in rings]
        n = len(rings[0])
        pairs = list(zip(vs, vs[1:])) + ([(vs[-1], vs[0])] if loop else [])
        for a, b in pairs:
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new((a[i], a[j], b[j], b[i]))
        if caps and not loop:
            bm.faces.new(list(reversed(vs[0]))); bm.faces.new(vs[-1])
        return self._finish_bm(bm, name, mat, part, bev, seg, sharp=sharp)

    def loftz(self, secs, mat='steel', part='body', bev=0.0, seg=1, name='loftz', sharp=40):
        """Loft of cross-sections along z: secs = [(z, [(x, y)...]), ...]."""
        return self.loft([[(x, y, z) for x, y in pts] for z, pts in secs], mat, part, bev, seg, name, sharp)

    def intersect(self, ob, cutter):
        """Boolean intersection (exact), applied immediately; the cutter is removed."""
        for p in self.parts.values():
            if cutter in p:
                p.remove(cutter)
        md = ob.modifiers.new('isect', 'BOOLEAN'); md.operation = 'INTERSECT'; md.solver = 'EXACT'; md.object = cutter
        _apply_mods(ob)
        bpy.data.objects.remove(cutter, do_unlink=True)
        _mark_sharp(ob.data, ob.get('sharp', 32))
        return ob

    # -- composite helpers
    def cut(self, ob, *cutters, keep=False):
        """Boolean difference (exact), applied immediately."""
        for c in cutters:
            if c is None:
                continue
            for p in self.parts.values():
                if c in p:
                    p.remove(c)
            before = ob.data.copy()
            md = ob.modifiers.new('cut', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.solver = 'EXACT'; md.object = c
            _apply_mods(ob)
            if len(ob.data.vertices) == 0:          # exact solver failed (overlapping cutters): keep the uncut mesh
                print(f'[{self.kind}] WARN cut emptied {ob.name}; skipped', flush=True)
                emptied = ob.data; ob.data = before; bpy.data.meshes.remove(emptied)
            else:
                bpy.data.meshes.remove(before)
            if not keep:
                bpy.data.objects.remove(c, do_unlink=True)
        _mark_sharp(ob.data, ob.get('sharp', 32))
        return ob

    def cutter(self, fn, *a, **kw):
        kw['part'] = None
        kw.setdefault('bev', 0.0)
        return fn(*a, **kw)

    def join_cutters(self, obs):
        """Merge several cutter objects into one (fewer boolean passes)."""
        if len(obs) == 1:
            return obs[0]
        _join(obs)
        return obs[0]

    def rail(self, x, ytop, z0, z1, w=0.0212, part='body', mat='alu', pitch=0.01, side=None):
        """Picatinny-style rail: dovetail base + cross-slotted teeth. side='L'/'R' mounts it on the side (x = mount plane)."""
        h_base, h_tooth = 0.0055, 0.0035
        hw = w / 2
        # cross-section (x, y) about centre x=0, y=0 at the bottom
        base = [(-hw * 0.72, 0), (hw * 0.72, 0), (hw * 0.72, 0.0012), (hw, 0.0032), (hw, h_base - 0.0008), (hw - 0.0012, h_base),
                (-hw + 0.0012, h_base), (-hw, h_base - 0.0008), (-hw, 0.0032), (-hw * 0.72, 0.0012)]
        tooth = [(-hw + 0.0008, 0), (hw - 0.0008, 0), (hw - 0.0008, h_tooth - 0.0008), (hw - 0.0016, h_tooth),
                 (-hw + 0.0016, h_tooth), (-hw + 0.0008, h_tooth - 0.0008)]
        zs, ze = max(z0, z1), min(z0, z1)
        obs = [self.extrude(base, zs, ze, mat, None, 0.0, 1, name='railbase')]
        n = int((zs - ze) / pitch)
        off = ((zs - ze) - n * pitch) / 2
        for i in range(n):
            za = zs - off - i * pitch - 0.0022
            obs.append(self.extrude([(px, py + h_base) for px, py in tooth], za, za - 0.0056, mat, None, 0.0, 1, name='tooth'))
        _join(obs)
        ob = obs[0]
        # place: rotate for side rails, then translate
        if side:
            ang = {'L': math.pi / 2, 'R': -math.pi / 2, 'B': math.pi}[side]
            _xform_three(ob, rot=(0, 0, ang), pivot=(0, 0, 0))
        _xform_three(ob, loc=(x, ytop - (0 if side else (h_base + h_tooth)), 0))
        ob['bev'] = 0.0003; ob['seg'] = 1; ob['sharp'] = 30
        if part:
            self.parts.setdefault(part, []).append(ob)
        return ob

    def screw(self, x, y, z, r=0.0022, axis='x', part='body', mat='steel2', depth=0.0012, slot=True):
        """Small round screw / pin head (with a slot) sitting on a surface facing +axis (sign of x for 'x')."""
        sgn = 1 if (x >= 0 if axis == 'x' else True) else -1
        prof = [(r, -depth / 2), (r, depth * 0.1), (r * 0.75, depth / 2), (0, depth / 2)]
        if axis == 'x':
            ob = self.lathe(prof, 0, 0, 12, mat, part, 0.0, name='screw')
            _xform_three(ob, rot=(0, sgn * math.pi / 2, 0), pivot=(0, 0, 0))
            _xform_three(ob, loc=(x, y, z))
        else:
            ob = self.lathe(prof, 0, 0, 12, mat, part, 0.0, name='screw')
            _xform_three(ob, rot=(-math.pi / 2, 0, 0), pivot=(0, 0, 0))
            _xform_three(ob, loc=(x, y, z))
        ob['bev'] = 0.0; ob['sharp'] = 50
        return ob

    def empty(self, name, x, y, z):
        e = bpy.data.objects.new(name, None)
        e.empty_display_size = 0.01
        e.location = t2b(x, y, z)
        self.col.objects.link(e)
        self.empties[name] = e
        return e

    def pivot(self, part, x, y, z):
        self.pivots[part] = (x, y, z)

    # -- finalize
    def build(self, outdir, tex=1024, samples=8, quality=80):
        parts = []
        for part, obs in self.parts.items():
            if not obs:
                continue
            for ob in obs:
                _bevel(ob)
            if os.environ.get('GZ_TRIS'):      # debug: heaviest sub-objects per part
                top = sorted(((sum(len(p.vertices) - 2 for p in o.data.polygons), o.name) for o in obs), reverse=True)[:14]
                print(f'[{self.kind}] {part}: ' + ', '.join(f'{n}={t}' for t, n in top), flush=True)
            _join(obs)
            ob = obs[0]
            ob.name = part; ob.data.name = part
            px, py, pz = self.pivots.get(part, (0, 0, 0))
            pb = t2b(px, py, pz)
            ob.data.transform(Matrix.Translation(-pb))
            ob.location = pb
            parts.append(ob)
        import time
        t0 = time.time()
        tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts)
        print(f'[{self.kind}] parts={[o.name for o in parts]} tris={tris}')
        _uv_atlas(parts)
        print(f'[{self.kind}] uv {time.time() - t0:.1f}s', flush=True)
        _bake(parts, tex, samples, outdir, self.kind)
        print(f'[{self.kind}] bake {time.time() - t0:.1f}s', flush=True)
        path = os.path.join(outdir, f'{self.kind}.glb')
        for o in bpy.data.objects:
            o.select_set(False)
        for o in parts + list(self.empties.values()):
            o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                                  export_draco_mesh_compression_enable=False, export_image_format='JPEG', export_jpeg_quality=quality,
                                  export_image_quality=quality, export_vertex_color='NONE', export_animations=False, export_extras=False,
                                  export_cameras=False, export_lights=False, export_tangents=False)
        print(f'[{self.kind}] wrote {path} {os.path.getsize(path) / 1024:.0f} KB tris={tris}')
        return tris


# ------------------------------------------------------------------ internals
def _mark_sharp(me, ang):
    bm = bmesh.new(); bm.from_mesh(me)
    lim = RAD(ang)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2:
            try:
                e.smooth = e.calc_face_angle() < lim
            except ValueError:
                e.smooth = False
        else:
            e.smooth = False
    bm.to_mesh(me); bm.free()


def _apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)


def _bevel(ob):
    w = ob.get('bev', 0.0)
    if w and w > 0:
        md = ob.modifiers.new('bev', 'BEVEL')
        md.width = w; md.segments = int(ob.get('seg', 2)); md.limit_method = 'ANGLE'; md.angle_limit = RAD(ob.get('sharp', 32))
        md.use_clamp_overlap = True; md.harden_normals = True; md.miter_outer = 'MITER_ARC'
        _apply_mods(ob)


def _xform_three(ob, loc=None, rot=None, pivot=(0, 0, 0)):
    """Transform an object's mesh by a three-space rotation (about pivot) and/or translation."""
    if rot:
        R = Euler(rot, 'XYZ').to_matrix().to_4x4()
        P = Matrix.Translation(Vector(pivot))
        M3 = P @ R @ P.inverted()
        ob.data.transform(C3 @ M3 @ C3.inverted())
    if loc:
        ob.data.transform(Matrix.Translation(t2b(*loc)))


def _join(obs):
    if len(obs) < 2:
        return obs[0]
    for o in bpy.data.objects:
        o.select_set(False)
    for o in obs:
        o.select_set(True)
    with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=obs, selected_objects=obs, object=obs[0]):
        bpy.ops.object.join()
    del obs[1:]
    return obs[0]


def _uv_atlas(parts):
    for o in bpy.data.objects:
        o.select_set(False)
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=RAD(50), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(rotate=True, margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')


def _img(name, S, float_buf=True):
    img = bpy.data.images.new(name, S, S, alpha=False, float_buffer=float_buf)
    img.colorspace_settings.name = 'Non-Color'
    return img


def _pixels(img):
    S = img.size[0]
    a = np.empty(S * S * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(S, S, 4)


def _bake(parts, S, samples, outdir, kind):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    if not sc.world:
        sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = 0.035
    sc.render.bake.margin = 6
    sc.render.bake.use_clear = True
    target = _img('bake', S)
    mats = [MATS[n] for n in MATS if not MATS[n]['special']]
    for info in mats:
        nt = info['mat'].node_tree
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = target
        nt.nodes.active = tn
        info['tn'] = tn
    # special (unbaked) materials still need an active image node or the bake errors out
    for n, info in MATS.items():
        if info['special']:
            nt = info['mat'].node_tree
            tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = _img('dummy_' + n, 8)
            nt.nodes.active = tn
    for o in bpy.data.objects:
        o.select_set(False)
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]

    def emit_pass(key, default):
        for info in mats:
            nt = info['mat'].node_tree
            em = info['emit']
            src = info.get(key)
            for l in list(em.inputs['Color'].links):
                nt.links.remove(l)
            if src is None:
                em.inputs['Color'].default_value = (default, default, default, 1)
            else:
                nt.links.new(src, em.inputs['Color'])
            nt.links.new(em.outputs[0], info['out'].inputs['Surface'])
        bpy.ops.object.bake(type='EMIT')
        return _pixels(target)[..., :3].copy()

    def bsdf_back():
        for info in mats:
            info['mat'].node_tree.links.new(info['bsdf'].outputs[0], info['out'].inputs['Surface'])

    col = emit_pass('col', 0)
    rough = emit_pass('rough', 0.5)[..., 0]
    metal = emit_pass('metal', 0.0)[..., 0]
    bsdf_back()
    sc.cycles.samples = 48
    bpy.ops.object.bake(type='AO')
    ao = _pixels(target)[..., 0].copy()
    sc.cycles.samples = 4
    bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
    nrm = _pixels(target)[..., :3].copy()
    # compose
    aoc = np.clip(ao, 0, 1) ** 1.3
    albedo = np.clip(col, 0, 1) * (0.3 + 0.7 * aoc)[..., None]
    rough = np.clip(rough + (1 - aoc) * 0.12, 0.04, 1)
    srgb = np.where(albedo <= 0.0031308, albedo * 12.92, 1.055 * np.power(np.clip(albedo, 0.0031308, 1), 1 / 2.4) - 0.055)
    orm = np.stack([aoc, rough, np.clip(metal, 0, 1)], -1)
    texdir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_build')   # intermediate PNGs (not shipped)
    os.makedirs(texdir, exist_ok=True)
    ims = {}
    for nm, arr, cs in (('basecolor', srgb, 'sRGB'), ('orm', orm, 'Non-Color'), ('normal', np.clip(nrm, 0, 1), 'Non-Color')):
        img = bpy.data.images.new(f'{kind}_{nm}', S, S, alpha=False, float_buffer=False)
        img.colorspace_settings.name = cs
        px = np.ones((S, S, 4), np.float32); px[..., :3] = arr
        img.pixels.foreach_set(px.ravel())
        p = os.path.join(texdir, f'{kind}_{nm}.png')
        img.filepath_raw = p; img.file_format = 'PNG'; img.save()
        img.source = 'FILE'; img.filepath = p; img.reload()
        img.colorspace_settings.name = cs
        ims[nm] = img
    # final export material
    fm = bpy.data.materials.new('gun')
    nt = fm.node_tree; nt.nodes.clear()
    out = _n(nt, 'ShaderNodeOutputMaterial', (600, 0))
    b = _n(nt, 'ShaderNodeBsdfPrincipled', (300, 0))
    nt.links.new(b.outputs[0], out.inputs['Surface'])
    tb = _n(nt, 'ShaderNodeTexImage', (-300, 200)); tb.image = ims['basecolor']
    nt.links.new(tb.outputs['Color'], b.inputs['Base Color'])
    to = _n(nt, 'ShaderNodeTexImage', (-300, -100)); to.image = ims['orm']
    sep = _n(nt, 'ShaderNodeSeparateColor', (0, -100))
    nt.links.new(to.outputs['Color'], sep.inputs[0])
    nt.links.new(sep.outputs[1], b.inputs['Roughness'])
    nt.links.new(sep.outputs[2], b.inputs['Metallic'])
    tn = _n(nt, 'ShaderNodeTexImage', (-300, -400)); tn.image = ims['normal']
    nm = _n(nt, 'ShaderNodeNormalMap', (0, -400))
    nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    bake_names = {info['mat'].name for info in mats}
    for o in parts:
        for i, slot in enumerate(o.material_slots):
            if slot.material and slot.material.name in bake_names:
                o.material_slots[i].material = fm
        # collapse duplicate 'gun' slots
        _merge_slots(o)


def _merge_slots(o):
    me = o.data
    names = [m.name if m else '' for m in me.materials]
    first = {}
    remap = []
    for i, n in enumerate(names):
        if n not in first:
            first[n] = len(first)
        remap.append(first[n])
    if len(first) == len(names):
        return
    idx = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get('material_index', idx)
    idx = np.array(remap, np.int32)[idx]
    uniq = list(first.keys())
    mats = {m.name: m for m in me.materials if m}
    me.materials.clear()
    for n in uniq:
        me.materials.append(mats.get(n))
    me.polygons.foreach_set('material_index', idx)
    me.update()
