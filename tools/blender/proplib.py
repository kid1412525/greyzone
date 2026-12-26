# GREYZONE prop toolkit for Blender 5.x (headless) — world props, vehicles, loot containers.
#
# Everything is authored in THREE.js space (metres): x = right, y = up, z = front (towards the viewer),
# origin on the floor in the middle of the footprint — the same frame World.model() places it in.
#
#   primitives (each writes a real-world-scaled 'src' UV: metres, grain along the long side)
#     -> booleans -> bevels with hardened normals -> joined per part
#   layered node materials (photo texture or flat paint + edge wear + cavity grime + ground dirt + rust + rain
#     streaks + stencil decals) -> one atlas per PACK, baked with Cycles:
#       colour (AO partly multiplied in) · R tint mask / G roughness / B metalness · tangent normals · emission
#   decimated LOD copies share the atlas -> <pack>.glb (WebP textures, no Draco)
#
# Source photos / CC0 models are cached outside the repo (GZ_ART_CACHE); see fetch_tex() / fetch_model().
import bpy, bmesh, math, os, json, time, random, subprocess
import numpy as np
from mathutils import Vector, Matrix, Euler, noise as mnoise

CACHE = os.environ.get('GZ_ART_CACHE') or os.path.expanduser('~/.cache/greyzone-art')   # photo sources and intermediate maps, never in the repository
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'props')
C3 = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # three -> blender
PI = math.pi
RAD = math.radians


def t2b(p):
    return Vector((p[0], -p[2], p[1]))


def srgb(h):
    """'#rrggbb' -> linear rgb tuple."""
    h = h.lstrip('#')
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v)


# ================================================================== 2-D profile helpers
def arc(cx, cy, r, a0, a1, n=6):
    return [(cx + r * math.cos(RAD(a0 + (a1 - a0) * i / n)), cy + r * math.sin(RAD(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def rrect(w, h, r, n=4, cx=0.0, cy=0.0):
    r = min(r, w / 2 - 1e-5, h / 2 - 1e-5)
    pts = []
    for ox, oy, a in ((w / 2 - r, -h / 2 + r, -90), (w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180)):
        pts += arc(cx + ox, cy + oy, r, a, a + 90, n)
    return pts


def lerp(a, b, t):
    return a + (b - a) * t


def curve(keys, t):
    """Piecewise smooth (Catmull-Rom / monotone-ish) interpolation of [(t, v)...]."""
    if t <= keys[0][0]:
        return keys[0][1]
    if t >= keys[-1][0]:
        return keys[-1][1]
    for i in range(len(keys) - 1):
        t0, v0 = keys[i]; t1, v1 = keys[i + 1]
        if t0 <= t <= t1:
            h = t1 - t0
            u = (t - t0) / h
            def slope(j):
                if j <= 0 or j >= len(keys) - 1:
                    return 0.0 if len(keys) < 3 else ((keys[1][1] - keys[0][1]) / (keys[1][0] - keys[0][0]) if j <= 0 else (keys[-1][1] - keys[-2][1]) / (keys[-1][0] - keys[-2][0]))
                a = (keys[j][1] - keys[j - 1][1]) / (keys[j][0] - keys[j - 1][0]); b = (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0])
                return 0.0 if a * b <= 0 else 2 * a * b / (a + b)          # harmonic mean: no overshoot
            m0, m1 = slope(i) * h, slope(i + 1) * h
            u2, u3 = u * u, u * u * u
            return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1
    return keys[-1][1]


# ================================================================== source files
def fetch_tex(name, kind):
    p = os.path.join(CACHE, 'pbr', name, kind + '.jpg')
    return p if os.path.exists(p) else None


def model_dir(name):
    """Poly Haven: its name · BlenderKit (CC0): the first eight characters of the asset id."""
    p = os.path.join(CACHE, 'ph', name)
    if os.path.isdir(p): return p
    b = os.path.join(CACHE, 'bk'); return os.path.join(b, next(x for x in os.listdir(b) if x.startswith(name)))


_IMG = {}


def image(path, data=False):
    k = (path, data)
    if k not in _IMG:
        im = bpy.data.images.load(path, check_existing=False)
        im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
        _IMG[k] = im
    return _IMG[k]


# ================================================================== materials
class Nodes:
    """Tiny expression layer over a node tree."""
    def __init__(self, nt):
        self.nt = nt

    def new(self, kind, **kw):
        n = self.nt.nodes.new(kind)
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.nt.links.new(a, b)

    def _in(self, sock, v):
        if v is None:
            return
        if isinstance(v, (int, float)):
            sock.default_value = v
        elif isinstance(v, tuple):
            sock.default_value = (*v, 1.0) if len(v) == 3 and len(sock.default_value) == 4 else v
        else:
            self.link(v, sock)

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            self._in(n.inputs[i], v)
        return n.outputs[0]

    def add(self, a, b, clamp=False): return self.math('ADD', a, b, clamp=clamp)
    def sub(self, a, b, clamp=False): return self.math('SUBTRACT', a, b, clamp=clamp)
    def mul(self, a, b, clamp=False): return self.math('MULTIPLY', a, b, clamp=clamp)
    def inv(self, a): return self.math('SUBTRACT', 1.0, a, clamp=True)
    def maxv(self, a, b): return self.math('MAXIMUM', a, b)

    def ramp(self, v, f0, f1, t0=0.0, t1=1.0):
        n = self.new('ShaderNodeMapRange'); n.clamp = True
        self._in(n.inputs['Value'], v)
        n.inputs['From Min'].default_value = f0; n.inputs['From Max'].default_value = f1
        n.inputs['To Min'].default_value = t0; n.inputs['To Max'].default_value = t1
        return n.outputs['Result']

    def mix(self, fac, a, b, blend='MIX'):
        n = self.new('ShaderNodeMix', data_type='RGBA', blend_type=blend)
        self._in(n.inputs['Factor'], fac); self._in(n.inputs[6], a); self._in(n.inputs[7], b)
        return n.outputs[2]

    def noise(self, vec, scale, detail=4, rough=0.55, dist=0.0):
        n = self.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist
        self.link(vec, n.inputs['Vector'])
        return n.outputs['Fac'] if 'Fac' in n.outputs else n.outputs[0]

    def vscale(self, vec, s):
        n = self.new('ShaderNodeVectorMath', operation='MULTIPLY'); self.link(vec, n.inputs[0]); n.inputs[1].default_value = s
        return n.outputs[0]

    def vsub(self, vec, p):
        n = self.new('ShaderNodeVectorMath', operation='SUBTRACT'); self.link(vec, n.inputs[0]); n.inputs[1].default_value = p
        return n.outputs[0]

    def dot(self, vec, d):
        n = self.new('ShaderNodeVectorMath', operation='DOT_PRODUCT'); self.link(vec, n.inputs[0])
        if isinstance(d, (tuple, Vector)): n.inputs[1].default_value = tuple(d)
        else: self.link(d, n.inputs[1])
        return n.outputs['Value']

    def tex(self, path, uv, data=False, ext='REPEAT', interp='Linear'):
        n = self.new('ShaderNodeTexImage', extension=ext, interpolation=interp); n.image = image(path, data)
        self.link(uv, n.inputs['Vector'])
        return n

    def lum(self, c):
        n = self.new('ShaderNodeRGBToBW'); self.link(c, n.inputs[0]); return n.outputs[0]


MATS = {}
RUST_TEX, DIRT_COL = 'rust_coarse_01', (0.085, 0.068, 0.048)
_mean = {}


def tex_mean(name):
    """Mean linear luminance of a photo texture (to re-colour it without losing its contrast)."""
    if name not in _mean:
        im = image(fetch_tex(name, 'col')); w, h = im.size
        px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px)
        c = px.reshape(-1, 4)[::97, :3]
        c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4) if im.colorspace_settings.name != 'sRGB' else c
        _mean[name] = c.mean(0)
    return _mean[name]


def mat(name, tex=None, tile=1.0, base=None, keep=1.0, val=1.0, sat=1.0, tint=False, rough=0.6, rvar=0.15, metal=0.0, nstr=1.0,
        noisec=0.12, wear=0.0, wearc=(0.42, 0.42, 0.43), wearm=1.0, wearr=0.36, edge=0.004, grime=0.5, grimec=DIRT_COL, aod=0.12,
        ground=0.0, groundc=(0.115, 0.092, 0.065), groundh=0.45, rust=0.0, rustsc=3.2, streak=0.0, streakc=(0.05, 0.042, 0.034),
        bump=0.0, bumpsc=60.0, dent=0.0, decals=(), emit=None, special=None, seam=(), over=None):
    """Layered surface. tex = photo set (col/rough/nor), tile = metres per repeat.
    base = target colour: the photo is re-coloured to it (keep = how much of the photo's contrast stays); None = the photo as is.
    wear / rust / grime / ground / streak: 0…1 amounts. decals: [dict(img, at, n, up, w, h, a, rough, metal)] planar projections (three space)."""
    if name in MATS:
        return MATS[name]['mat']
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear(); N = Nodes(nt)
    out = N.new('ShaderNodeOutputMaterial'); bsdf = N.new('ShaderNodeBsdfPrincipled'); N.link(bsdf.outputs[0], out.inputs['Surface'])
    geo = N.new('ShaderNodeNewGeometry'); nor = geo.outputs['Normal']; tco = N.new('ShaderNodeAttribute'); tco.attribute_name = 'opos'; pos0 = tco.outputs['Vector']      # the vertex position in the prop's own frame (Pack.build)
    rr = random.Random(sum(ord(q) * (i + 1) for i, q in enumerate(name))); pv = N.new('ShaderNodeVectorMath', operation='ADD'); N.link(pos0, pv.inputs[0]); pv.inputs[1].default_value = (rr.uniform(-9, 9), rr.uniform(-9, 9), rr.uniform(-9, 9)); pos = pv.outputs[0]
    uvn = N.new('ShaderNodeUVMap'); uvn.uv_map = 'src'
    uv = N.vscale(uvn.outputs[0], (1 / tile, 1 / tile, 1))
    big = N.noise(pos, 1.7, 5); mid = N.noise(pos, 9.0, 6); fine = N.noise(pos, 70.0, 6, 0.65)
    # ---- base colour / roughness / normal
    nsock = None
    if tex and fetch_tex(tex, 'col'):
        c = N.tex(fetch_tex(tex, 'col'), uv).outputs['Color']
        if base is not None:
            mn = tex_mean(tex); k = tuple(float(b / max(1e-3, a)) for a, b in zip(mn, base))
            rec = N.mix(1.0, c, k, 'MULTIPLY')
            # recolour through luminance so a green photo can become grey paint
            l = N.lum(c); ml = float(np.dot(mn, (0.2126, 0.7152, 0.0722))); g = N.new('ShaderNodeCombineColor'); lf = N.add(N.mul(N.sub(N.math('DIVIDE', l, max(ml, 1e-3)), 1.0), keep), 1.0)
            for i in range(3): N.link(N.mul(lf, base[i]), g.inputs[i])
            c = g.outputs[0]
        if val != 1.0 or sat != 1.0:
            h = N.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = sat; h.inputs['Value'].default_value = val; N.link(c, h.inputs['Color']); c = h.outputs[0]
        if fetch_tex(tex, 'rough'):
            r = N.add(N.mul(N.sub(N.lum(N.tex(fetch_tex(tex, 'rough'), uv, True).outputs['Color']), 0.5), 0.7), rough)
        else:
            r = N.add(N.mul(N.sub(mid, 0.5), rvar), rough)
        if nstr > 0 and fetch_tex(tex, 'nor'):
            nm = N.new('ShaderNodeNormalMap'); nm.uv_map = 'src'; nm.inputs['Strength'].default_value = nstr
            N.link(N.tex(fetch_tex(tex, 'nor'), uv, True).outputs['Color'], nm.inputs['Color']); nsock = nm.outputs[0]
    else:
        c = base or (0.5, 0.5, 0.5); r = N.add(N.mul(N.sub(mid, 0.5), rvar), rough)
    if noisec:
        v = N.add(N.mul(N.sub(big, 0.5), noisec * 1.8), N.add(N.mul(N.sub(fine, 0.5), noisec * 0.7), 1.0))
        g = N.new('ShaderNodeCombineColor')
        for i in range(3): N.link(v, g.inputs[i])
        c = N.mix(1.0, c, g.outputs[0], 'MULTIPLY')
    mt = metal; tintv = 1.0 if tint else 0.0
    keepm = N.math('ADD', tintv, 0.0)
    # ---- panel seams: dark hairlines [(point, normal-of-the-cut-plane, width, face normal or None)]
    for sm in seam:
        p, d, w = sm[:3]
        dv = N.math('ABSOLUTE', N.dot(N.vsub(pos0, tuple(t2b(p))), tuple(t2b(d).normalized())))
        k = N.ramp(dv, w * 0.5, w * 0.5 + 0.0012, 1, 0)
        if len(sm) > 3 and sm[3]:
            k = N.mul(k, N.math('GREATER_THAN', N.dot(nor, tuple(t2b(sm[3]).normalized())), 0.5))
        if len(sm) > 4 and sm[4]:                 # clip box (x0,y0,z0,x1,y1,z1) in three space
            x0, y0, z0, x1, y1, z1 = sm[4]
            for ax, lo, hi in (((1, 0, 0), x0, x1), ((0, 1, 0), y0, y1), ((0, 0, 1), z0, z1)):
                q = N.dot(pos0, tuple(t2b(ax))); k = N.mul(k, N.mul(N.math('GREATER_THAN', q, lo), N.math('LESS_THAN', q, hi)))
        c = N.mix(N.mul(k, 0.85), c, (0.006, 0.006, 0.006)); keepm = N.mul(keepm, N.inv(N.mul(k, 0.85)))
    # ---- decals
    dh = None; shield = 0.0
    for D in decals:
        n = Vector(D['n']).normalized(); up = Vector(D.get('up', (0, 1, 0))).normalized(); right = up.cross(n).normalized()
        at = tuple(t2b(D['at'])); nb = t2b(n); ub = t2b(up); rb = t2b(right)
        rel = N.vsub(pos0, at)
        u = N.add(N.mul(N.dot(rel, tuple(rb)), (-1 if D.get('mir') else 1) / D['w']), 0.5); v = N.add(N.mul(N.dot(rel, tuple(ub)), 1 / D['h']), 0.5)
        cv = N.new('ShaderNodeCombineXYZ'); N.link(u, cv.inputs[0]); N.link(v, cv.inputs[1])
        t = N.tex(D['img'], cv.outputs[0], ext='CLIP')
        a = N.mul(t.outputs['Alpha'], D.get('a', 0.9))
        a = N.mul(a, N.math('GREATER_THAN', N.dot(nor, tuple(nb)), D.get('ncos', 0.55)))
        a = N.mul(a, N.math('LESS_THAN', N.math('ABSOLUTE', N.dot(rel, tuple(nb))), D.get('depth', 0.12)))
        if D.get('worn', 0.5) > 0:
            a = N.mul(a, N.ramp(N.add(mid, N.mul(fine, 0.35)), 0.36, 0.62 , 1 - D.get('worn', 0.5), 1))
        c = N.mix(a, c, t.outputs['Color']); keepm = N.mul(keepm, N.inv(a))
        if 'rough' in D: r = N.add(N.mul(r, N.inv(a)), N.mul(a, D['rough']))
        if 'metal' in D or not isinstance(mt, (int, float)) or mt > 0: mt = N.add(N.mul(mt, N.inv(a)), N.mul(a, D.get('metal', 0.0)))
        if D.get('relief'): q_ = N.mul(a, D['relief']); dh = q_ if dh is None else N.add(dh, q_)
        if D.get('shield'): shield = N.maxv(shield, N.mul(a, D['shield']))
    if over:                                      # artwork painted in the 'src' UV space (sewing patterns): {img, h, su, sv, d}
        ov = N.vscale(uvn.outputs[0], (1 / over['su'], 1 / over['sv'], 1)); t = N.tex(over['img'], ov, ext='CLIP')
        c = N.mix(t.outputs['Alpha'], c, t.outputs['Color']); keepm = N.mul(keepm, N.inv(t.outputs['Alpha'])); over_h = N.lum(N.tex(over['h'], ov, True, ext='CLIP').outputs['Color'])
    # ---- masks from geometry
    bev = N.new('ShaderNodeBevel'); bev.samples = 6; bev.inputs['Radius'].default_value = edge
    dv = N.new('ShaderNodeVectorMath', operation='DOT_PRODUCT'); N.link(bev.outputs[0], dv.inputs[0]); N.link(nor, dv.inputs[1])
    edgem = N.ramp(dv.outputs['Value'], 0.995, 0.90)
    conv = N.ramp(geo.outputs['Pointiness'], 0.5, 0.54)
    edgem = N.mul(edgem, conv)
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 12; ao.inputs['Distance'].default_value = aod
    cav = N.ramp(ao.outputs['AO'], 0.92, 0.35)
    up = N.dot(nor, (0, 0, 1)); hgt = N.new('ShaderNodeSeparateXYZ'); N.link(pos0, hgt.inputs[0]); hz = hgt.outputs[2]
    bumps = []
    if wear > 0:
        w = N.mul(edgem, N.ramp(N.add(mid, N.mul(fine, 0.5)), 0.95 - 0.5 * wear, 1.02 - 0.42 * wear), True)
        sc = N.mul(N.ramp(N.noise(N.vscale(pos, (1, 1, 1)), 34, 8, 0.72), 0.70 - 0.05 * wear, 0.74), 0.55 * wear)     # chips and scratches on the faces
        w = N.math('MAXIMUM', w, sc)
        if not isinstance(shield, float): w = N.mul(w, N.inv(shield))
        c = N.mix(w, c, wearc); r = N.add(N.mul(r, N.inv(w)), N.mul(w, wearr)); mt = N.add(N.mul(mt, N.inv(w)), N.mul(w, wearm)); keepm = N.mul(keepm, N.inv(w))
        bumps.append((N.mul(w, -1.0), 0.0006))
    if rust > 0:
        rn = N.noise(pos, rustsc, 9, 0.68, 0.4)
        src = N.add(rn, N.add(N.mul(edgem, 0.16), N.mul(cav, 0.14)))
        rm = N.ramp(src, 0.80 - 0.42 * rust, 0.86 - 0.38 * rust)
        halo = N.ramp(src, 0.72 - 0.42 * rust, 0.84 - 0.38 * rust)
        if not isinstance(shield, float): rm = N.mul(rm, N.inv(shield)); halo = N.mul(halo, N.inv(shield))
        rc = N.tex(fetch_tex(RUST_TEX, 'col'), N.vscale(uvn.outputs[0], (1.3, 1.3, 1))).outputs['Color'] if fetch_tex(RUST_TEX, 'col') else (0.16, 0.065, 0.03)
        rc = N.mix(N.ramp(fine, 0.35, 0.7), rc, (0.06, 0.028, 0.016), 'MIX') if True else rc
        c = N.mix(N.mul(halo, 0.45), c, N.mix(0.5, c, (0.17, 0.07, 0.03)))
        c = N.mix(rm, c, rc); r = N.add(N.mul(r, N.inv(rm)), N.mul(rm, 0.88)); mt = N.mul(mt, N.inv(rm)); keepm = N.mul(keepm, N.inv(N.math('MAXIMUM', rm, N.mul(halo, 0.45))))
        bumps.append((N.mul(rm, N.add(0.6, N.mul(fine, 0.8))), 0.0012))
    if streak > 0:
        sv = N.vscale(pos, (11.0, 11.0, 0.55)); st = N.mul(N.ramp(N.noise(sv, 1.0, 7, 0.62), 0.50, 0.78), N.ramp(N.math('ABSOLUTE', up), 0.75, 0.35))
        st = N.mul(st, streak, True)
        c = N.mix(st, c, N.mix(0.72, c, streakc)); r = N.add(r, N.mul(st, 0.12)); keepm = N.mul(keepm, N.inv(N.mul(st, 0.55)))
    if grime > 0:
        gm = N.mul(N.add(N.mul(cav, 0.95), N.mul(N.ramp(N.add(big, N.mul(mid, 0.4)), 0.62, 0.92), 0.42)), grime, True)
        gm = N.mul(gm, N.ramp(fine, 0.2, 0.55, 0.55, 1.0))
        c = N.mix(gm, c, N.mix(0.78, c, grimec)); r = N.add(N.mul(r, N.inv(gm)), N.mul(gm, 0.86)); mt = N.mul(mt, N.inv(N.mul(gm, 0.8))); keepm = N.mul(keepm, N.inv(N.mul(gm, 0.72)))
    if ground > 0:
        gd = N.mul(N.ramp(N.add(hz, N.mul(N.sub(mid, 0.5), groundh * 0.9)), groundh, 0.0), N.mul(ground, N.ramp(N.add(mid, N.mul(fine, 0.4)), 0.42, 0.85, 0.45, 1.0)), True)
        dust = N.mul(N.ramp(up, 0.55, 0.95), ground * 0.38); gd = N.math('MAXIMUM', gd, N.mul(dust, N.ramp(big, 0.35, 0.65, 0.5, 1.0)))
        c = N.mix(gd, c, N.mix(0.86, c, groundc)); r = N.add(N.mul(r, N.inv(gd)), N.mul(gd, 0.93)); mt = N.mul(mt, N.inv(gd)); keepm = N.mul(keepm, N.inv(N.mul(gd, 0.85)))
    # ---- relief
    if dh is not None: bumps.append((dh, 1.0))
    if over: bumps.append((over_h, over.get('d', 0.003)))
    if bump > 0: bumps.append((N.noise(pos, bumpsc, 5), bump))
    if dent > 0: bumps.append((N.noise(pos, 2.6, 2), dent))
    ns = nsock
    for hsock, dist in bumps:
        b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 1.0; b.inputs['Distance'].default_value = dist; N.link(hsock, b.inputs['Height'])
        if ns is not None: N.link(ns, b.inputs['Normal'])
        ns = b.outputs[0]
    if ns is not None: N.link(ns, bsdf.inputs['Normal'])
    N._in(bsdf.inputs['Base Color'], c); N._in(bsdf.inputs['Roughness'], N.math('MINIMUM', N.math('MAXIMUM', r, 0.05), 1.0)); N._in(bsdf.inputs['Metallic'], mt)
    em = N.new('ShaderNodeEmission')
    esrc = None
    if emit is not None:
        esrc = emit if not isinstance(emit, dict) else None
        if isinstance(emit, dict):   # {'img', 'at', 'n', 'up', 'w', 'h', 'k'}: glowing picture (vending machine front)
            D = emit; n = Vector(D['n']).normalized(); upv = Vector(D.get('up', (0, 1, 0))).normalized(); right = upv.cross(n).normalized(); rel = N.vsub(pos0, tuple(t2b(D['at'])))
            u = N.add(N.mul(N.dot(rel, tuple(t2b(right))), 1 / D['w']), 0.5); v = N.add(N.mul(N.dot(rel, tuple(t2b(upv))), 1 / D['h']), 0.5); cv = N.new('ShaderNodeCombineXYZ'); N.link(u, cv.inputs[0]); N.link(v, cv.inputs[1])
            t = N.tex(D['img'], cv.outputs[0], ext='CLIP'); a = N.mul(N.mul(t.outputs['Alpha'], N.math('GREATER_THAN', N.dot(nor, tuple(t2b(n))), 0.6)), D.get('k', 1.0)); esrc = N.mix(a, (0, 0, 0), t.outputs['Color'])
    MATS[name] = dict(mat=m, out=out, bsdf=bsdf, emitn=em, col=c, rough=r, metal=mt, tint=keepm, emit=esrc, N=N)
    return m


def photo_mat(name, src, tint=False, val=1.0, sat=1.0, alpha=False, hue=0.5):
    """Material imported with a CC0 model: re-expose its Principled inputs to the baker."""
    if name in MATS: return MATS[name]['mat']
    m = src.copy(); m.name = name; nt = m.node_tree; N = Nodes(nt)
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    for n in nt.nodes:
        if n.type == 'UVMAP' or n.type == 'NORMAL_MAP':
            n.uv_map = 'src'
        if n.type == 'TEX_IMAGE' and not n.inputs['Vector'].is_linked:
            u = N.new('ShaderNodeUVMap'); u.uv_map = 'src'; N.link(u.outputs[0], n.inputs['Vector'])
    def src_of(sock):
        s = b.inputs[sock]; return s.links[0].from_socket if s.is_linked else (tuple(s.default_value)[:3] if hasattr(s.default_value, '__len__') else float(s.default_value))
    c = src_of('Base Color')
    if val != 1.0 or sat != 1.0 or hue != 0.5:
        h = N.new('ShaderNodeHueSaturation'); h.inputs['Hue'].default_value = hue; h.inputs['Saturation'].default_value = sat; h.inputs['Value'].default_value = val; N._in(h.inputs['Color'], c); c = h.outputs[0]
    em = N.new('ShaderNodeEmission')
    MATS[name] = dict(mat=m, out=out, bsdf=b, emitn=em, col=c, rough=src_of('Roughness'), metal=src_of('Metallic'), tint=1.0 if tint else 0.0, emit=None, N=N, alpha=src_of('Alpha') if alpha else None)
    return m


# ================================================================== geometry
class Prop:
    """One prop: parts {name: [objects]} (each part becomes its own GLB node), pivots per part."""
    def __init__(self, name, density=1.0, lods=(0.35,), seed=1):
        self.name = name; self.parts = {}; self.pivots = {}; self.twins = {}; self.outs = {}; self.dens = {}; self.density = density; self.lods = lods
        self.R = random.Random(seed * 7919 + sum(map(ord, name))); self.cur = 'body'

    # ---- low level
    def _finish(self, bm, material, bev=0.0, seg=2, sharp=35, part=None, smooth=True):
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(self.name)
        bm.transform(C3); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(ob)
        me.materials.append(material)
        ob['bev'] = bev; ob['seg'] = seg; ob['sharp'] = sharp
        mark_sharp(me, sharp if smooth else 1)
        p = part if part is not None else self.cur
        if p != '': self.parts.setdefault(p, []).append(ob)
        return ob

    def _uvbox(self, bm, grain=None):
        """'src' UVs in metres: planar per face, V along the grain axis (default: the longest side)."""
        lay = bm.loops.layers.uv.new('src')
        xs = [v.co for v in bm.verts]
        sz = [max(c[i] for c in xs) - min(c[i] for c in xs) for i in range(3)]
        g = {'x': 0, 'y': 1, 'z': 2}[grain] if grain else sz.index(max(sz))
        ou, ov = self.R.random() * 7, self.R.random() * 7
        for f in bm.faces:
            n = f.normal; k = max(range(3), key=lambda i: abs(n[i]))
            axes = [i for i in range(3) if i != k]
            if g in axes: v_ax = g; u_ax = axes[0] if axes[1] == g else axes[1]
            else: u_ax, v_ax = axes
            for l in f.loops: l[lay].uv = (l.vert.co[u_ax] + ou + k * 0.37, l.vert.co[v_ax] + ov)

    # ---- primitives
    def box(self, x0, y0, z0, x1, y1, z1, material, bev=0.004, seg=2, grain=None, part=None, rot=None, pivot=None, taper=None, sharp=35):
        """Axis-aligned box (three space); rot = euler (rx, ry, rz) about pivot (default centre). taper = (sx, sz) scales the top."""
        x0, x1 = min(x0, x1), max(x0, x1); y0, y1 = min(y0, y1), max(y0, y1); z0, z1 = min(z0, z1), max(z0, z1)
        bm = bmesh.new(); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; tx, tz = taper or (1, 1)
        vs = [bm.verts.new(p) for p in ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1),
              (cx + (x0 - cx) * tx, y1, cz + (z0 - cz) * tz), (cx + (x1 - cx) * tx, y1, cz + (z0 - cz) * tz), (cx + (x1 - cx) * tx, y1, cz + (z1 - cz) * tz), (cx + (x0 - cx) * tx, y1, cz + (z1 - cz) * tz))]
        for q in ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): bm.faces.new([vs[i] for i in q])
        bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); self._uvbox(bm, grain)
        if rot: bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(pivot or (cx, (y0 + y1) / 2, cz)), matrix=Euler(rot, 'XYZ').to_matrix())
        mn = min(x1 - x0, y1 - y0, z1 - z0)
        return self._finish(bm, material, min(bev, mn * 0.35), seg, sharp, part)

    def cbox(self, cx, cy, cz, w, h, d, material, **k):
        """Box by its centre."""
        return self.box(cx - w / 2, cy - h / 2, cz - d / 2, cx + w / 2, cy + h / 2, cz + d / 2, material, **k)

    def prism(self, pts, axis, a0, a1, material, bev=0.003, seg=2, part=None, sharp=35, grain=None):
        """Closed 2-D profile extruded along an axis. axis 'x': pts = (z, y) · 'z': (x, y) · 'y': (x, z)."""
        out = []
        for p in pts:
            if not out or abs(out[-1][0] - p[0]) + abs(out[-1][1] - p[1]) > 1e-6: out.append(p)
        if abs(out[0][0] - out[-1][0]) + abs(out[0][1] - out[-1][1]) < 1e-6: out.pop()
        P = {'x': lambda p, a: (a, p[1], p[0]), 'z': lambda p, a: (p[0], p[1], a), 'y': lambda p, a: (p[0], a, p[1])}[axis]
        bm = bmesh.new(); A = [bm.verts.new(P(p, a0)) for p in out]; B = [bm.verts.new(P(p, a1)) for p in out]; n = len(out)
        lay = bm.loops.layers.uv.new('src'); ou, ov = self.R.random() * 7, self.R.random() * 7
        per = [0.0]
        for i in range(n): per.append(per[-1] + math.dist(out[i], out[(i + 1) % n]))
        for vs, a in ((A, a0), (B, a1)):
            f = bm.faces.new(vs)
            for l, p in zip(f.loops, out): l[lay].uv = (p[0] + ou, p[1] + ov)
        for i in range(n):
            j = (i + 1) % n; f = bm.faces.new((A[i], A[j], B[j], B[i]))
            for l, (u, v) in zip(f.loops, ((per[i], a0), (per[i + 1], a0), (per[i + 1], a1), (per[i], a1))): l[lay].uv = (u + ou, v + ov)
        return self._finish(bm, material, bev, seg, sharp, part)

    def lathe(self, prof, at, axis, material, seg=24, bev=0.0, part=None, sharp=35, phase=0.0, cap=True, arcdeg=360):
        """Revolve prof = [(r, t)…] about `axis` through `at` (t measured along the axis from `at`)."""
        bm = bmesh.new(); lay = bm.loops.layers.uv.new('src'); rings = []
        full = arcdeg >= 360; ns = seg if full else seg + 1
        def P(r, t, i):
            a = phase + RAD(arcdeg) * i / seg; c, s = r * math.cos(a), r * math.sin(a)
            return {'y': (at[0] + c, at[1] + t, at[2] + s), 'x': (at[0] + t, at[1] + c, at[2] + s), 'z': (at[0] + c, at[1] + s, at[2] + t)}[axis]
        for r, t in prof: rings.append([bm.verts.new(P(0, t, 0))] if r < 1e-6 else [bm.verts.new(P(r, t, i)) for i in range(ns)])
        run = [0.0]
        for a, b in zip(prof, prof[1:]): run.append(run[-1] + math.dist(a, b))
        ou, ov = self.R.random() * 7, self.R.random() * 7
        for k, (A, B) in enumerate(zip(rings, rings[1:])):
            rr = max(prof[k][0], prof[k + 1][0])
            for i in range(seg):
                j = (i + 1) % ns if full else i + 1
                u0, u1 = i / seg * RAD(arcdeg) * rr, (i + 1) / seg * RAD(arcdeg) * rr
                if len(A) == 1 and len(B) == 1: continue
                if len(A) == 1: vs = (A[0], B[i], B[j]); us = ((u0, run[k]), (u0, run[k + 1]), (u1, run[k + 1]))
                elif len(B) == 1: vs = (A[i], A[j], B[0]); us = ((u0, run[k]), (u1, run[k]), (u0, run[k + 1]))
                else: vs = (A[i], A[j], B[j], B[i]); us = ((u0, run[k]), (u1, run[k]), (u1, run[k + 1]), (u0, run[k + 1]))
                f = bm.faces.new(vs)
                for l, t in zip(f.loops, us): l[lay].uv = (t[0] + ou, t[1] + ov)
        if cap and full:
            for R_, pr in ((rings[0], prof[0]), (rings[-1], prof[-1])):
                if len(R_) > 1:
                    f = bm.faces.new(R_)
                    for i, l in enumerate(f.loops): a = i / seg * 2 * PI; l[lay].uv = (pr[0] * math.cos(a) + ou, pr[0] * math.sin(a) + ov)
        return self._finish(bm, material, bev, 2, sharp, part)

    def cyl(self, a, b, r, material, seg=16, r2=None, bev=0.0, part=None, sharp=35):
        """Cylinder / cone between two points."""
        a, b = Vector(a), Vector(b); L = (b - a).length; d = (b - a) / L; r2 = r if r2 is None else r2
        bm = bmesh.new(); lay = bm.loops.layers.uv.new('src'); ou, ov = self.R.random() * 7, self.R.random() * 7
        u = d.orthogonal().normalized(); v = d.cross(u)
        A = [bm.verts.new(a + (u * math.cos(2 * PI * i / seg) + v * math.sin(2 * PI * i / seg)) * r) for i in range(seg)]
        B = [bm.verts.new(b + (u * math.cos(2 * PI * i / seg) + v * math.sin(2 * PI * i / seg)) * r2) for i in range(seg)]
        for i in range(seg):
            j = (i + 1) % seg; f = bm.faces.new((A[i], A[j], B[j], B[i])); w = 2 * PI * r / seg
            for l, t in zip(f.loops, ((i * w, 0), ((i + 1) * w, 0), ((i + 1) * w, L), (i * w, L))): l[lay].uv = (t[0] + ou, t[1] + ov)
        for R_, rr in ((A, r), (B, r2)):
            f = bm.faces.new(R_)
            for i, l in enumerate(f.loops): l[lay].uv = (rr * math.cos(2 * PI * i / seg) + ou, rr * math.sin(2 * PI * i / seg) + ov)
        return self._finish(bm, material, bev, 2, sharp, part)

    def tube(self, pts, r, material, seg=8, part=None, bend=0.0, n=5, closed=False, sharp=50):
        """Round bar along a polyline; bend = corner radius."""
        P = [Vector(p) for p in pts]
        if bend > 0 and len(P) > 2:
            Q = [] if closed else [P[0]]; m = len(P)
            for i in (range(m) if closed else range(1, m - 1)):
                p, a, b = P[i], P[i - 1], P[(i + 1) % m]; da, db = (a - p), (b - p); k = min(bend, da.length * 0.49, db.length * 0.49)
                s, e = p + da.normalized() * k, p + db.normalized() * k
                for t in range(n + 1): u = t / n; Q.append(s.lerp(p, u).lerp(p.lerp(e, u), u))
            if not closed: Q.append(P[-1])
            P = Q
        bm = bmesh.new(); lay = bm.loops.layers.uv.new('src'); m = len(P); rings = []; up = None
        for i, p in enumerate(P):
            a = P[i - 1] if (i > 0 or closed) else None; b = P[(i + 1) % m] if (i < m - 1 or closed) else None
            d = ((b - p).normalized() if b is not None else Vector()) + ((p - a).normalized() if a is not None else Vector()); d.normalize()
            u = d.orthogonal().normalized() if up is None else (up - d * up.dot(d)).normalized(); up = u; v = d.cross(u)
            rings.append([bm.verts.new(p + (u * math.cos(2 * PI * k / seg) + v * math.sin(2 * PI * k / seg)) * r) for k in range(seg)])
        run = 0.0; ov = self.R.random() * 7
        for i in range(m if closed else m - 1):
            A, B = rings[i], rings[(i + 1) % m]; L = (P[(i + 1) % m] - P[i]).length; off = 0
            if closed and i == m - 1: off = min(range(seg), key=lambda o: sum((A[k].co - B[(k + o) % seg].co).length for k in range(seg)))
            for k in range(seg):
                j = (k + 1) % seg; f = bm.faces.new((A[k], A[j], B[(j + off) % seg], B[(k + off) % seg])); w = 2 * PI * r / seg
                for l, t in zip(f.loops, ((k * w, run), ((k + 1) * w, run), ((k + 1) * w, run + L), (k * w, run + L))): l[lay].uv = (t[0], t[1] + ov)
            run += L
        if not closed:
            for R_ in (rings[0], rings[-1]):
                f = bm.faces.new(R_)
                for l in f.loops: l[lay].uv = (l.vert.co.x, l.vert.co.y)
        return self._finish(bm, material, 0, 1, sharp, part)

    def grid(self, fn, nu, nv, material, part=None, sharp=35, thick=0.0, face=None, uvs=None, bev=0.0):
        """Surface patch: fn(i/nu, j/nv) -> (x, y, z)."""
        bm = bmesh.new(); lay = bm.loops.layers.uv.new('src'); V = [[None] * (nv + 1) for _ in range(nu + 1)]
        for i in range(nu + 1):
            for j in range(nv + 1): V[i][j] = bm.verts.new(fn(i / nu, j / nv))
        U = [[0.0] * (nv + 1) for _ in range(nu + 1)]; W = [[0.0] * (nv + 1) for _ in range(nu + 1)]
        for i in range(nu + 1):
            for j in range(nv + 1):
                if i: U[i][j] = U[i - 1][j] + (V[i][j].co - V[i - 1][j].co).length
                if j: W[i][j] = W[i][j - 1] + (V[i][j].co - V[i][j - 1].co).length
        for i in range(nu):
            for j in range(nv):
                vs = [V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]]
                if len({tuple(round(c, 6) for c in v.co) for v in vs}) < 3: continue
                try: f = bm.faces.new(vs)
                except ValueError: continue
                for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[lay].uv = (U[a][b], W[a][b])
        ob = self._finish(bm, material, bev, 2, sharp, part)
        if face:                                                     # open sheet: which way it looks (three space)
            q = t2b(face)
            if sum(p_.normal.dot(q) * p_.area for p_ in ob.data.polygons) < 0: ob.data.flip_normals()
        if thick:
            md = ob.modifiers.new('sol', 'SOLIDIFY'); md.thickness = thick; md.offset = 0; apply_mods(ob); mark_sharp(ob.data, sharp)
        return ob

    def cut(self, ob, *cutters, solver='EXACT'):
        """Boolean difference; cutters are consumed."""
        bevel(ob)
        for c in cutters:
            for L in self.parts.values():
                if c in L: L.remove(c)
            md = ob.modifiers.new('cut', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.solver = solver; md.object = c
            try: md.material_mode = 'TRANSFER'                     # the cut surface keeps the cutter's material
            except Exception: pass
            apply_mods(ob); bpy.data.objects.remove(c, do_unlink=True)
        mark_sharp(ob.data, ob.get('sharp', 35)); ob['bev'] = 0.0
        return ob

    def xform(self, obs, loc=(0, 0, 0), rot=(0, 0, 0), pivot=(0, 0, 0), scale=(1, 1, 1)):
        """Move objects (three space): scale and rotate about pivot, then translate."""
        P = Matrix.Translation(Vector(pivot)); M = Matrix.Translation(Vector(loc)) @ P @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1)) @ P.inverted()
        for o in (obs if isinstance(obs, (list, tuple)) else [obs]):
            o.data.transform(C3 @ M @ C3.inverted())
            if scale[0] * scale[1] * scale[2] < 0: o.data.flip_normals()
        return obs

    def dup(self, obs, part=None, **k):
        out = []
        for o in (obs if isinstance(obs, (list, tuple)) else [obs]):
            c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c)
            p = part if part is not None else next((n for n, L in self.parts.items() if o in L), self.cur)
            self.parts.setdefault(p, []).append(c); out.append(c)
        if k: self.xform(out, **k)
        return out if isinstance(obs, (list, tuple)) else out[0]

    def use(self, out, src, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), pivot=None):
        """Compose finished models from baked parts: a copy of part `src` goes into `<model>` or `<model>.<part>`. The copies share the texture."""
        self.outs.setdefault(out, []).append((src, Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))))
        if pivot: self.pivots[out] = pivot

    def put(self, ob, part=None, keepuv=False, twin=None):
        """Adopt a finished Blender object (already in Blender space). keepuv: its 'src' UV is a clean flat layout. twin = part whose other pose this is."""
        ob['bev'] = 0.0; ob['sharp'] = 180; ob['keepuv'] = int(keepuv)
        self.parts.setdefault(part or self.cur, []).append(ob)
        if twin: self.twins[part] = twin
        return ob

    def mirror(self, obs, part=None):
        """Copy mirrored in x (left <-> right)."""
        return self.dup(obs, part, scale=(-1, 1, 1))

    def model(self, name, pick=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), tris=None, part=None, tint=False, centre=True, val=1.0, sat=1.0, hue=0.5, matname=None):
        """CC0 model from the cache: its objects (names containing any of `pick`), sat on the floor, decimated to ~tris."""
        d = model_dir(name); f = next(x for x in sorted(os.listdir(d)) if x.endswith(('.gltf', '.glb', '.blend'))); before = set(bpy.data.objects)
        if f.endswith('.blend'):
            with bpy.data.libraries.load(os.path.join(d, f), link=False) as (src_, dst_): dst_.objects = src_.objects
            for o in dst_.objects:
                if o and o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
            bpy.context.view_layer.update()
        else: bpy.ops.import_scene.gltf(filepath=os.path.join(d, f))
        new = [o for o in bpy.data.objects if o not in before]
        inc = [q for q in pick or () if q[0] != '!']; exc = [q[1:] for q in pick or () if q[0] == '!']                # pick: 'part of a name', '=exact name', '!leave out'
        obs = [o for o in new if o.type == 'MESH' and (not inc or any(q in o.name or q == '=' + o.name for q in inc)) and not any(q in o.name for q in exc) and not o.name.startswith('Icosphere')]                    # Icosphere: bone shapes of the glTF importer
        bpy.context.view_layer.update()
        for o in obs:
            if o.modifiers: apply_mods(o)
            o.data = o.data.copy(); o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
        for o in new:
            if o not in obs: bpy.data.objects.remove(o, do_unlink=True)
        for o in obs:
            o.data.transform(C3.inverted())            # -> three space
            o.data.uv_layers[0].name = 'src'
            while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(o.data.uv_layers[-1])
            for a in [a for a in o.data.color_attributes]: o.data.color_attributes.remove(a)
            for i, s in enumerate(o.data.materials):
                key = f'{matname or name}:{s.name}'
                o.data.materials[i] = photo_mat(key, s, tint, val, sat, hue=hue)
        mn = [min(v.co[i] for o in obs for v in o.data.vertices) for i in range(3)]; mx = [max(v.co[i] for o in obs for v in o.data.vertices) for i in range(3)]
        base = Matrix.Translation((-(mn[0] + mx[0]) / 2, -mn[1], -(mn[2] + mx[2]) / 2)) if centre else Matrix()
        M = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1)) @ base
        tot = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in obs)
        for o in obs:
            o.data.transform(C3 @ M); o['bev'] = 0.0; o['sharp'] = 180; o['keepn'] = 1
            if tris and tot > tris:
                keep = o.data.copy(); decimate(o, tris / tot)
                if tris_of(o) > 1.5 * tris * max(0.05, tris_of_me(keep) / tot):        # split vertices (glTF seams) stop the collapse: weld first
                    o.data = keep; bm = bmesh.new(); bm.from_mesh(keep); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(keep); bm.free(); decimate(o, tris / tot)
            self.parts.setdefault(part or self.cur, []).append(o)
        return obs


# ------------------------------------------------------------------ mesh internals
def mark_sharp(me, ang):
    bm = bmesh.new(); bm.from_mesh(me); lim = RAD(ang)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(PI) < lim
    bm.to_mesh(me); bm.free()


def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg); old = ob.data
    ob.modifiers.clear(); ob.data = me
    if old.users == 0: bpy.data.meshes.remove(old)


def bevel(ob):
    w = ob.get('bev', 0.0)
    if w and w > 0:
        md = ob.modifiers.new('bev', 'BEVEL'); md.width = w; md.segments = int(ob.get('seg', 2)); md.limit_method = 'ANGLE'; md.angle_limit = RAD(ob.get('sharp', 35))
        md.use_clamp_overlap = True; md.harden_normals = True; md.miter_outer = 'MITER_ARC'; apply_mods(ob); ob['bev'] = 0.0


def decimate(ob, ratio, symmetry=False):
    md = ob.modifiers.new('dec', 'DECIMATE'); md.ratio = max(0.002, min(1, ratio)); md.use_collapse_triangulate = True; apply_mods(ob)


def tris_of_me(me): return sum(len(p.vertices) - 2 for p in me.polygons)


def tris_of(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def join(obs):
    if len(obs) > 1:
        for o in bpy.data.objects: o.select_set(False)
        for o in obs: o.select_set(True)
        with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=obs, selected_objects=obs, object=obs[0]): bpy.ops.object.join()
    return obs[0]


class Tile(dict):
    """Baked maps of one prop, read like an .npz."""
    @property
    def files(self): return list(self)


# ================================================================== pack: every prop is baked on its own (cached), then the tiles are laid out in one atlas
class Pack:
    """K = Pack('loot', size=2048); P = K.prop('crate', tile=640) … ; K.run({'crate': fn, …}, argv)
    argv: names = rebuild only these · 'preview' = quick EEVEE look, no bake · 'all' = rebuild everything · nothing = what has no cache yet.
    tile = edge of the prop's square in the atlas (px); it is baked at twice that size and averaged down."""
    def __init__(self, name, size=2048):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        MATS.clear(); _IMG.clear(); _mean.clear()
        self.name = name; self.size = size; self.dir = os.path.join(CACHE, 'pc', name); os.makedirs(self.dir, exist_ok=True); self.last = None

    def prop(self, name, tile=512, lods=(0.35,), seed=1, **k):
        self.last = Prop(name, 1.0, lods, seed); self.last.tile = tile; return self.last

    def run(self, fns, argv):
        prev = 'preview' in argv; names = [a for a in argv if a in fns]; al = 'all' in argv
        for n, fn in fns.items():
            if names and n not in names: continue
            if not names and not al and not prev and os.path.exists(os.path.join(self.dir, n + '.npz')): continue
            t0 = time.time(); fn(); P = self.last; self.prepare(P)
            if prev: self.compose(P); self.preview(P)
            else: self.unwrap(P); self.bake(P); self.compose(P); self.store(P)
            print(f'[{self.name}] {n} {time.time() - t0:.0f}s', flush=True); self.clear()
        if not prev and 'noassemble' not in argv: self.assemble([n for n in fns if os.path.exists(os.path.join(self.dir, n + '.npz'))])

    def clear(self):
        for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
        for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)

    def prepare(self, P):
        objs = []
        for part, obs in P.parts.items():
            if not obs: continue
            for o in obs: bevel(o)
            ob = join(obs); at = ob.data.attributes.get('opos') or ob.data.attributes.new('opos', 'FLOAT_VECTOR', 'POINT'); b = np.empty(len(ob.data.vertices) * 3, np.float32); ob.data.vertices.foreach_get('co', b); at.data.foreach_set('vector', b)
            ob.name = f'{P.name}.{part}' if part != 'body' else P.name; ob.data.name = ob.name; ob['part'] = part; objs.append(ob)
        P.objs = objs; self.objs = [o for o in objs if o['part'] not in P.twins]
        print(f'[{self.name}] {P.name}: ' + ', '.join(f"{o['part']}={tris_of(o)}" for o in objs), flush=True)

    def compose(self, P):
        """P.use(): build the finished models out of copies of the baked parts."""
        if not P.outs: return
        by = {o['part']: o for o in P.objs}; res = []
        for out, L in P.outs.items():
            cp = []
            for src, M in L:
                a = by[src]; c = a.copy(); c.data = a.data.copy(); bpy.context.scene.collection.objects.link(c); c.data.transform(C3 @ M @ C3.inverted())
                if M.determinant() < 0: c.data.flip_normals()
                cp.append(c)
            o = join(cp); o.name = o.data.name = out; o['part'] = out; res.append(o); df = getattr(P, 'deform', {}).get(out)
            if df:                                                # bend the finished model: fn(Vector three space) -> Vector
                for v_ in o.data.vertices: v_.co = t2b(df(Vector((v_.co.x, v_.co.z, -v_.co.y))))
                o.data.update(); print(f'[{self.name}]   {out}: {tris_of(o)}', flush=True)
        for o in P.objs: bpy.data.objects.remove(o, do_unlink=True)
        P.objs = res

    def preview(self, P, res=(640, 440), views=((0.7, 0.42),)):
        """Quick shape check with EEVEE (edge wear needs Cycles, so it only shows after the bake)."""
        out = os.path.join(CACHE, 'prev'); os.makedirs(out, exist_ok=True); sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'
        try: sc.eevee.taa_render_samples = 12
        except Exception: pass
        sc.render.resolution_x, sc.render.resolution_y = res; sc.view_settings.view_transform = 'AgX'; look_scene(sc)
        cam = bpy.data.cameras.new('c'); cam.lens = 55; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.clip_end = 900
        low = min(v.co.z for o in P.objs for v in o.data.vertices)
        if low < -0.05: [o.data.transform(Matrix.Translation((0, 0, 0.6 - low))) for o in P.objs]              # what hangs on a wall has its origin above it
        groups = {}
        for o in P.objs: groups.setdefault(o['part'].split('.')[0] if P.outs else P.name, []).append(o)
        for gname, G in groups.items():
            if P.outs and getattr(P, 'only', None) and gname not in P.only: continue
            vs = [v.co for o in G for v in o.data.vertices]; mn = Vector([min(v[i] for v in vs) for i in range(3)]); mx = Vector([max(v[i] for v in vs) for i in range(3)]); c = (mn + mx) / 2; r = (mx - mn).length / 2
            vw = list(getattr(P, 'views', views)) + ([list(getattr(P, 'views', views))[0]] if P.twins else [])
            for k, (az, el) in enumerate(vw):
                for o in P.objs: o.hide_render = o not in G or (o['part'] in P.twins) != (bool(P.twins) and k == len(vw) - 1)
                d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))); co.location = c + d * r * 3.5; co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler()
                sc.render.filepath = os.path.join(out, f'{gname}_{k}.png'); bpy.ops.render.render(write_still=True)

    def unwrap(self, P):
        dl = bpy.data.objects
        for o in self.objs:                                     # per object: smart project, then scale the islands to one common density
            for q in dl: q.select_set(False)
            me = o.data
            if 'src' not in me.uv_layers: me.uv_layers.new(name='src')
            a = me.uv_layers.new(name='atlas'); me.uv_layers.active = a; a.active_render = True
            o.select_set(True); bpy.context.view_layer.objects.active = o
            if not o.get('keepuv'):
                bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
                bpy.ops.uv.smart_project(angle_limit=RAD(55), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
                bpy.ops.object.mode_set(mode='OBJECT')
            else:
                b = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers['src'].data.foreach_get('uv', b)
                mi = np.empty(len(o.data.polygons), np.int32); o.data.polygons.foreach_get('material_index', mi); lt = np.empty(len(o.data.polygons), np.int32); o.data.polygons.foreach_get('loop_total', lt)
                b = b.reshape(-1, 2); inner = np.repeat(mi == 0, lt); b[inner] = b[inner] * 0.62 + (0.0, 2.0)          # the lining (material 0) lies on the same sheet coordinates as the outside: give it charts of its own
                b = b.ravel(); o.data.uv_layers['atlas'].data.foreach_set('uv', b)
            me = o.data; n = len(me.loops); uv = np.empty(n * 2, np.float32); me.uv_layers['atlas'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
            me.calc_loop_triangles(); T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', T); T = T.reshape(-1, 3)
            V = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', V); V = V.reshape(-1, 3)
            co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
            a3 = np.linalg.norm(np.cross(co[V[:, 1]] - co[V[:, 0]], co[V[:, 2]] - co[V[:, 0]]), axis=1).sum(); d1, d2 = uv[T[:, 1]] - uv[T[:, 0]], uv[T[:, 2]] - uv[T[:, 0]]; a2 = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum()
            uv *= math.sqrt(a3 / max(a2, 1e-12)) * 0.01 * P.dens.get(o['part'], 1.0); me.uv_layers['atlas'].data.foreach_set('uv', uv.ravel())
        for q in dl: q.select_set(q in self.objs)
        bpy.context.view_layer.objects.active = self.objs[0]
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=getattr(P, 'margin', 4.0) / P.tile, shape_method='CONCAVE' if sum(tris_of(o) for o in self.objs) < 30000 else 'AABB', scale=True)
        bpy.ops.object.mode_set(mode='OBJECT')

    def bake(self, P, ao_samples=48):
        """All parts joined into one temporary mesh (moving parts pushed apart so their occlusion stays neutral) -> P.maps {name: float array SxSx3}."""
        sc = bpy.context.scene; S = P.tile * 2; sc.render.engine = 'CYCLES'; use_gpu(sc); sc.cycles.use_denoising = False
        if not sc.world: sc.world = bpy.data.worlds.new('w')
        sc.world.light_settings.distance = P.aod if hasattr(P, 'aod') else 0.6; sc.render.bake.margin = max(6, S // 160); sc.render.bake.use_clear = True
        tgt = bpy.data.images.new('bake', S, S, alpha=False, float_buffer=True); tgt.colorspace_settings.name = 'Non-Color'; cp = []; used = {m.name for o in self.objs for m in o.data.materials if m}; info = {k: v for k, v in MATS.items() if v['mat'].name in used}; tn = {}
        for k, v in info.items():
            t = v['mat'].node_tree.nodes.new('ShaderNodeTexImage'); t.image = tgt; v['mat'].node_tree.nodes.active = t; tn[k] = t
        for i, o in enumerate(self.objs): c = o.copy(); c.data = o.data.copy(); c.data.transform(Matrix.Translation((0, 0, 40.0 * i))); sc.collection.objects.link(c); cp.append(c)     # moving / reusable parts far apart: no shadows from their neighbours
        for o in bpy.data.objects: o.hide_render = o not in cp
        J = join(cp)
        for o in bpy.data.objects: o.select_set(False)
        J.select_set(True); J.data.uv_layers.active = J.data.uv_layers['atlas']; bpy.context.view_layer.objects.active = J

        def px(): a = np.empty(S * S * 4, np.float32); tgt.pixels.foreach_get(a); return a.reshape(S, S, 4)[..., :3].copy()

        def emit(key, dflt, samples):
            sc.cycles.samples = samples
            for v in info.values():
                N, em = v['N'], v['emitn']; sock = em.inputs['Color']; q = v.get(key)
                for l in list(sock.links): N.nt.links.remove(l)
                if q is None: q = dflt
                if isinstance(q, (int, float)): sock.default_value = (q, q, q, 1)
                elif isinstance(q, tuple): sock.default_value = (*q[:3], 1)
                else: N.link(q, sock)
                N.link(em.outputs[0], v['out'].inputs['Surface'])
            bpy.ops.object.bake(type='EMIT'); return px()
        col = emit('col', 0.5, 8); rough = emit('rough', 0.6, 6)[..., 0]; metal = emit('metal', 0.0, 6)[..., 0]; tint = emit('tint', 0.0, 6)[..., 0]
        emi = emit('emit', 0.0, 4) if any(i['emit'] is not None for i in info.values()) else None; alpha = emit('alpha', 1.0, 4)[..., 0] if any(i.get('alpha') is not None for i in info.values()) else None
        for v in info.values(): v['N'].link(v['bsdf'].outputs[0], v['out'].inputs['Surface'])
        sc.cycles.samples = ao_samples; bpy.ops.object.bake(type='AO'); ao = np.clip(px()[..., 0], 0, 1) ** 1.15
        sc.cycles.samples = 6; bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT'); nrm = np.clip(px(), 0, 1)
        for k, v in info.items(): v['mat'].node_tree.nodes.remove(tn[k])
        bpy.data.objects.remove(J, do_unlink=True); bpy.data.images.remove(tgt)
        for o in bpy.data.objects: o.hide_render = False
        ak = getattr(P, 'aomul', 0.62); alb = np.clip(col, 0, 1) * (1 - ak + ak * ao)[..., None]; tos = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(np.clip(v, 0.0031308, 1), 1 / 2.4) - 0.055)
        half = lambda a: a.reshape(P.tile, 2, P.tile, 2, -1).mean((1, 3))
        n = half(nrm) * 2 - 1; n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-5)
        P.maps = dict(color=half(tos(alb)), normal=n * 0.5 + 0.5, orm=half(np.stack([np.clip(tint, 0, 1), np.clip(rough, 0.04, 1), np.clip(metal, 0, 1)], -1)))
        if emi is not None and emi.max() > 0.02: P.maps['emit'] = half(tos(np.clip(emi, 0, 1)))
        if alpha is not None: P.maps['alpha'] = half(alpha)

    def store(self, P):
        """LODs, pivots -> <cache>/<prop>.blend + .npz (maps as 8 bit)."""
        for part, src in P.twins.items():                        # second poses take the UVs of the first
            a = next(o for o in P.objs if o['part'] == src).data; b = next(o for o in P.objs if o['part'] == part).data
            uv = np.empty(len(a.loops) * 2, np.float32); a.uv_layers['atlas'].data.foreach_get('uv', uv); b.uv_layers.new(name='atlas'); b.uv_layers['atlas'].data.foreach_set('uv', uv); b.uv_layers.active = b.uv_layers['atlas']; b.uv_layers['atlas'].active_render = True
        ex = set(); info = {}
        for o in P.objs:
            pv = P.pivots.get(o['part'])
            if pv: o.data.transform(Matrix.Translation(-t2b(pv))); o.location = t2b(pv)
            for i in range(len(o.data.polygons)): o.data.polygons[i].material_index = 0
            o.data.materials.clear(); o.data.uv_layers.remove(o.data.uv_layers['src'])
            if 'opos' in o.data.attributes: o.data.attributes.remove(o.data.attributes['opos'])
            ex.add(o); t = [tris_of(o)]
            for L, ratio in enumerate(P.lods if not P.twins else ()):
                c = o.copy(); c.data = o.data.copy(); c.name = c.data.name = f'{o.name}__{L + 1}'; bpy.context.scene.collection.objects.link(c); decimate(c, ratio); ex.add(c); t.append(tris_of(c))
            info[o.name] = t
        bpy.data.libraries.write(os.path.join(self.dir, P.name + '.blend'), ex, compress=True)
        np.savez_compressed(os.path.join(self.dir, P.name + '.npz'), tile=P.tile, info=json.dumps(info), **{k: (np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8) for k, v in P.maps.items()})

    @staticmethod
    def layout(size, S):
        """Squares into the atlas (maximal rectangles, best short side): {name: (x, y, edge)}, or the name that found no room."""
        pos = {}; free = [(0, 0, S, S)]
        for n in sorted(size, key=lambda n: -size[n]):
            t = size[n]; fit = [(min(w - t, h - t), max(w - t, h - t), y, x) for x, y, w, h in free if w >= t and h >= t]
            if not fit: return n
            _, _, y, x = min(fit); pos[n] = (x, y, t); out = []
            for fx, fy, fw, fh in free:
                if x >= fx + fw or x + t <= fx or y >= fy + fh or y + t <= fy: out.append((fx, fy, fw, fh)); continue
                if x > fx: out.append((fx, fy, x - fx, fh))
                if x + t < fx + fw: out.append((x + t, fy, fx + fw - x - t, fh))
                if y > fy: out.append((fx, fy, fw, y - fy))
                if y + t < fy + fh: out.append((fx, y + t, fw, fy + fh - y - t))
            out = list(set(out)); free = [r for r in out if not any(q != r and q[0] <= r[0] and q[1] <= r[1] and q[0] + q[2] >= r[0] + r[2] and q[1] + q[3] >= r[1] + r[3] for q in out)]
        return pos

    @staticmethod
    def shrink(z, t):
        """The baked maps of one prop at edge t (triangle filter)."""
        s = int(z['tile']); out = {k: z[k] for k in z.files}
        if t == s: return Tile(out)
        c = (np.arange(t) + 0.5) * s / t - 0.5; w = np.maximum(0, 1 - np.abs(np.arange(s)[None] - c[:, None]) / max(1.0, s / t)); w /= w.sum(1, keepdims=True); w = w.astype(np.float32)
        for k in z.files:
            if out[k].ndim == 3: out[k] = (np.einsum('ai,bj,ijc->abc', w, w, out[k].astype(np.float32), optimize=True) + 0.5).astype(np.uint8)
        return Tile(out)

    def assemble(self, names, quality=86):
        """Lay the baked tiles out in one atlas and export <pack>.glb."""
        self.clear(); D = {n: np.load(os.path.join(self.dir, n + '.npz')) for n in names}; S = self.size; keep = set(getattr(self, 'keep', ()))
        size = {n: int(D[n]['tile']) for n in names}; f = 1.0
        while True:                                              # everything but the lettered props gives way a little until the atlas is big enough
            pos = self.layout({n: t if n in keep else int(round(t * f / 4)) * 4 for n, t in size.items()}, S)
            if isinstance(pos, dict): break
            f -= 0.01
            if f < 0.75: raise RuntimeError(f'{self.name}: {pos} does not fit in {S}px — make tiles smaller')
        if f < 1: print(f'[{self.name}] tiles x{f:.2f}', flush=True)
        D = {n: self.shrink(D[n], pos[n][2]) for n in names}
        kinds = ['color', 'normal', 'orm'] + (['emit'] if any('emit' in D[n].files for n in names) else []); al = any('alpha' in D[n].files for n in names); ims = {}
        os.makedirs(os.path.join(CACHE, 'bake'), exist_ok=True)
        for k in kinds:
            A = np.zeros((S, S, 4), np.float32); A[..., 3] = 1; A[..., :3] = {'color': 0.2, 'normal': (0.5, 0.5, 1), 'orm': (0, 0.8, 0), 'emit': 0}[k]
            if k == 'color' and al: A[..., 3] = 0
            for n, (x, y, t) in pos.items():
                if k in D[n].files: A[y:y + t, x:x + t, :3] = D[n][k] / 255.0
                if k == 'color' and al: A[y:y + t, x:x + t, 3] = (D[n]['alpha'][..., 0] / 255.0) if 'alpha' in D[n].files else 1.0
            im = bpy.data.images.new(f'{self.name}_{k}', S, S, alpha=k == 'color' and al); cs = 'sRGB' if k in ('color', 'emit') else 'Non-Color'; im.colorspace_settings.name = cs; im.alpha_mode = 'CHANNEL_PACKED'; im.pixels.foreach_set(A.ravel())
            p = os.path.join(CACHE, 'bake', f'{self.name}_{k}.png'); im.filepath_raw = p; im.file_format = 'PNG'; im.save(); im.source = 'FILE'; im.filepath = p; im.reload(); im.colorspace_settings.name = cs; im.alpha_mode = 'CHANNEL_PACKED'; ims[k] = im
        m = bpy.data.materials.new(self.name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = Nodes(nt)
        out = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); N.link(b.outputs[0], out.inputs['Surface'])
        def T(k): n = N.new('ShaderNodeTexImage'); n.image = ims[k]; return n
        c = T('color'); N.link(c.outputs['Color'], b.inputs['Base Color'])
        if al: N.link(c.outputs['Alpha'], b.inputs['Alpha'])
        sp = N.new('ShaderNodeSeparateColor'); N.link(T('orm').outputs['Color'], sp.inputs[0]); N.link(sp.outputs[1], b.inputs['Roughness']); N.link(sp.outputs[2], b.inputs['Metallic'])
        nm = N.new('ShaderNodeNormalMap'); N.link(T('normal').outputs['Color'], nm.inputs['Color']); N.link(nm.outputs[0], b.inputs['Normal'])
        if 'emit' in ims: N.link(T('emit').outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
        ex = []; info = {}
        for o in list(bpy.data.objects): o.name = 'old_' + o.name                       # a leftover "bus" would turn the new one into "bus.001"
        for m_ in bpy.data.meshes: m_.name = 'old_' + m_.name
        for n, (x, y, t) in pos.items():
            with bpy.data.libraries.load(os.path.join(self.dir, n + '.blend'), link=False) as (src, dst): dst.objects = src.objects
            for o in dst.objects:
                bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); L = o.data.uv_layers[0]; uv = np.empty(len(o.data.loops) * 2, np.float32); L.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
                uv[:, 0] = (x + np.clip(uv[:, 0], 0, 1) * t) / S; uv[:, 1] = (y + np.clip(uv[:, 1], 0, 1) * t) / S; L.data.foreach_set('uv', uv.ravel()); ex.append(o)
            info.update(json.loads(str(D[n]['info'])))
        for o in bpy.data.objects: o.select_set(o in ex)
        os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, self.name + '.glb')
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_draco_mesh_compression_enable=False,
                                  export_image_format='WEBP', export_image_quality=quality, export_vertex_color='NONE', export_animations=False, export_extras=False, export_cameras=False, export_lights=False, export_tangents=False)
        fill = sum(t * t for _, _, t in pos.values()) / S / S
        print(f'[{self.name}] {os.path.getsize(path) / 1048576:.2f} MB, atlas {fill:.0%} full  ' + json.dumps(info), flush=True)


def look_scene(sc):
    """Neutral overcast + low sun for previews."""
    w = bpy.data.worlds.get('look') or bpy.data.worlds.new('look'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.62, 0.68, 0.76, 1); bg.inputs[1].default_value = 0.75
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = 3.2; L.angle = 0.06; L.color = (1, 0.93, 0.84); lo = bpy.data.objects.new('sun', L); lo.rotation_euler = (0.85, 0.15, 0.75); sc.collection.objects.link(lo)
    me = bpy.data.meshes.new('fl'); s = 400; me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)]); fl = bpy.data.objects.new('fl', me); sc.collection.objects.link(fl)
    fm = bpy.data.materials.get('look_fl') or bpy.data.materials.new('look_fl'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.2, 0.2, 0.2, 1); fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9; me.materials.append(fm)


_gpu = None


def use_gpu(sc):
    """Metal / OptiX when available, else CPU."""
    global _gpu
    if _gpu is None:
        _gpu = False
        if not os.environ.get('GZ_CPU'):
            try:
                pr = bpy.context.preferences.addons['cycles'].preferences
                for t in ('METAL', 'OPTIX', 'CUDA', 'HIP'):
                    try: pr.compute_device_type = t
                    except TypeError: continue
                    pr.get_devices()
                    if any(d.type == t for d in pr.devices):
                        for d in pr.devices: d.use = d.type == t
                        _gpu = True; break
            except Exception as e: print('gpu', e)
        print('cycles device', 'GPU' if _gpu else 'CPU', flush=True)
    sc.cycles.device = 'GPU' if _gpu else 'CPU'


# ================================================================== decal artwork (PIL lives outside Blender: tools/blender/decals.py writes PNGs)
def decal(name):
    p = os.path.join(CACHE, 'decals', name + '.png')
    if not os.path.exists(p): raise FileNotFoundError(p + ' — run tools/blender/decals.py first')
    return p
