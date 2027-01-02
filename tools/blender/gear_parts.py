# Hard surfaces and the small parts every piece of gear is closed with: buckles, ladder locks, rings, zip pulls, rivets.
# Parts are made in xy, face towards +z, strap running along y, middle at the origin; place them with G.put(part, frame(p, n, up)).
from gearlib import *
from gearlib import _decals


def hard(name, base, rough=0.5, metal=0.0, wear=0.5, wearc=(0.30, 0.30, 0.31), wearm=1.0, wearr=0.32, edge=0.0014, dirt=0.3, dirtc=(0.07, 0.058, 0.042), grain=0.00012, grainsc=900, dent=0.0, dentsc=38, scratch=0.4, noisec=0.12,
         decals=(), aod=0.03, patina=None, brushed=False, emit=None, rvar=0.12, crackle=0.0):
    """Metal, polymer, lacquer, ceramic at the scale of things held in the hand. patina = (colour, amount): second tone in the hollows and blotches."""
    if name in MATS: return MATS[name]['mat']
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = Nodes(nt); out = N.new('ShaderNodeOutputMaterial'); bsdf = N.new('ShaderNodeBsdfPrincipled'); N.link(bsdf.outputs[0], out.inputs['Surface'])
    geo = N.new('ShaderNodeNewGeometry'); nor = geo.outputs['Normal']; tco = N.new('ShaderNodeAttribute'); tco.attribute_name = 'opos'; pos = tco.outputs['Vector']
    big = N.noise(pos, 11.0, 4); mid = N.noise(pos, 55.0, 5, 0.6); fine = N.noise(pos, 380.0, 4, 0.65)
    v = N.add(N.mul(N.sub(big, 0.5), noisec * 1.8), N.add(N.mul(N.sub(mid, 0.5), noisec), 1.0)); g = N.new('ShaderNodeCombineColor'); [N.link(v, g.inputs[i]) for i in range(3)]; c = N.mix(1.0, base, g.outputs[0], 'MULTIPLY')
    r = N.add(rough, N.add(N.mul(N.sub(mid, 0.5), rvar), N.mul(N.sub(big, 0.5), rvar))); mt = metal; bumps = []
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = aod; cav = N.ramp(ao.outputs['AO'], 0.92, 0.35)
    if patina: k = N.mul(N.maxv(N.mul(cav, 0.9), N.ramp(N.add(big, N.mul(mid, 0.45)), 0.66, 0.86)), patina[1], True); c = N.mix(k, c, patina[0]); r = N.add(r, N.mul(k, 0.18))
    c, r, mt, dh = _decals(N, decals, pos, nor, c, r, mt, mid, fine)
    bev = N.new('ShaderNodeBevel'); bev.samples = 6; bev.inputs['Radius'].default_value = edge; dv = N.new('ShaderNodeVectorMath', operation='DOT_PRODUCT'); N.link(bev.outputs[0], dv.inputs[0]); N.link(nor, dv.inputs[1])
    e = N.mul(N.ramp(dv.outputs['Value'], 0.997, 0.90), N.ramp(geo.outputs['Pointiness'], 0.5, 0.535))
    w = N.mul(e, N.ramp(N.add(mid, N.mul(fine, 0.5)), 0.98 - 0.55 * wear, 1.06 - 0.48 * wear), True)
    if scratch:
        st = N.ramp(N.noise(N.vscale(pos, (70.0, 420.0, 34.0)), 1.0, 3, 0.5, 0.5), 0.695, 0.72); w = N.maxv(w, N.mul(N.mul(st, N.ramp(big, 0.42, 0.62)), scratch * 0.7)); w = N.maxv(w, N.mul(N.ramp(N.noise(pos, 130, 6, 0.75), 0.735, 0.765), scratch * 0.8))
    if crackle:                                                      # the finish has crazed: a web of hair lines rubbed down to the metal, here and there
        q1 = N.ramp(N.math('ABSOLUTE', N.sub(N.noise(pos, 52.0, 5, 0.62, 0.5), 0.5)), 0.003, 0.014, 1, 0); q2 = N.ramp(N.math('ABSOLUTE', N.sub(N.noise(pos, 88.0, 4, 0.6, 0.8), 0.5)), 0.003, 0.016, 1, 0)
        w = N.maxv(w, N.mul(N.mul(N.maxv(q1, N.mul(q2, 0.8)), N.ramp(N.add(big, N.mul(fine, 0.25)), 0.50, 0.76)), crackle))
    if wear or scratch: c = N.mix(w, c, wearc); r = N.add(N.mul(r, N.inv(w)), N.mul(w, wearr)); mt = N.add(N.mul(mt, N.inv(w)), N.mul(w, wearm)); bumps.append((N.mul(w, -1.0), 0.00022))
    dm = N.mul(N.add(N.mul(cav, 0.8), N.mul(N.ramp(N.add(big, N.mul(mid, 0.5)), 0.72, 1.0), 0.4)), dirt, True); c = N.mix(dm, c, N.mix(0.75, c, dirtc)); r = N.add(N.mul(r, N.inv(dm)), N.mul(dm, 0.85)); mt = N.mul(mt, N.inv(N.mul(dm, 0.7)))
    if grain: bumps.append((N.noise(pos, grainsc, 2, 0.6) if not brushed else N.noise(N.vscale(pos, (40, 900, 40)), 1.0, 3), grain))
    if dent: vo = N.new('ShaderNodeTexVoronoi', feature='SMOOTH_F1'); vo.inputs['Scale'].default_value = dentsc; N.link(pos, vo.inputs['Vector']); bumps.append((vo.outputs['Distance'], dent))
    if dh is not None: bumps.append((dh, 1.0))
    ns = None
    for hs, dist in bumps:
        b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 1.0; b.inputs['Distance'].default_value = dist; N.link(hs, b.inputs['Height'])
        if ns is not None: N.link(ns, b.inputs['Normal'])
        ns = b.outputs[0]
    if ns is not None: N.link(ns, bsdf.inputs['Normal'])
    r = N.math('MINIMUM', N.math('MAXIMUM', r, 0.05), 1.0); N._in(bsdf.inputs['Base Color'], c); N._in(bsdf.inputs['Roughness'], r); N._in(bsdf.inputs['Metallic'], mt)
    MATS[name] = dict(mat=m, out=out, bsdf=bsdf, emitn=N.new('ShaderNodeEmission'), col=c, rough=r, metal=mt, tint=0.0, emit=emit, N=N)
    return m


def poly(name='poly', base=(0.022, 0.022, 0.022), **k): return hard(name, base, **{**dict(rough=0.52, wear=0.45, wearc=(0.085, 0.085, 0.085), wearm=0.0, wearr=0.42, grain=0.00016, grainsc=1500, scratch=0.2, dirt=0.3), **k})
def gunmetal(name='gunmetal', base=(0.052, 0.053, 0.056), **k): return hard(name, base, **{**dict(rough=0.40, metal=0.85, wear=0.75, wearc=(0.45, 0.45, 0.46), wearr=0.25, scratch=0.5), **k})
def brass(name='brass', base=(0.46, 0.29, 0.095), **k): return hard(name, base, **{**dict(rough=0.32, metal=1.0, wear=0.5, wearc=(0.78, 0.60, 0.30), wearr=0.18, scratch=0.25, patina=((0.10, 0.062, 0.030), 0.75), dirt=0.25), **k})
def rubber(name='rubber', base=(0.017, 0.017, 0.017), **k): return hard(name, base, **{**dict(rough=0.82, wear=0.2, wearc=(0.04, 0.04, 0.04), wearm=0.0, wearr=0.7, grain=0.0002, scratch=0.0, dirt=0.45), **k})


rect = lambda w, h, r=0.001, n=3, cx=0, cy=0: rrect(w, h, r, n, cx, cy)


def buckle(G, m, w=0.025, m2=None):
    """Side-release buckle, closed: waisted body, a sprung arm showing in each waist, keeper bar below."""
    s = w / 0.025; W = w / 2 + 0.00425; m2 = m2 or m; out = []
    half = [(W - 0.002 * s, 0.0190 * s), (W, 0.0170 * s), (W, 0.0085 * s), (W - 0.0030 * s, 0.0060 * s), (W - 0.0062 * s, 0.0020 * s), (W - 0.0062 * s, -0.0030 * s), (W - 0.0034 * s, -0.0068 * s), (W - 0.0034 * s, -0.0092 * s)]
    out.append(G.board([(-x, y) for x, y in half] + [(x, y) for x, y in reversed(half)], 0.0096, m, bev=0.0017, seg=3, step=0, holes=[rect(w * 0.90, 0.0026 * s, 0.0008, 1, 0, 0.0150 * s)]))
    for k in (-0.0006, 0.0026, 0.0058): out.append(G.board(rect(w * 0.34, 0.0013 * s, 0.0004, 1, 0, k * s), 0.0009, m2, bev=0, z=0.0094, step=0))      # three grip ribs
    arm = [(W - 0.0050 * s, 0.0050 * s), (W - 0.0016 * s, 0.0050 * s), (W + 0.0008 * s, 0.0015 * s), (W + 0.0010 * s, -0.0040 * s), (W - 0.0004 * s, -0.0100 * s), (W - 0.0056 * s, -0.0100 * s)]
    for q in (1, -1): out.append(G.board([(q * x, y) for x, y in arm][::-q], 0.0074, m2, bev=0.0015, z=0.0010, step=0))
    out.append(G.board(rect(W * 2, 0.0120 * s, 0.0024, 3, 0, -0.0156 * s), 0.0084, m2, bev=0.0016, z=0.0006, holes=[rect(w * 0.92, 0.0028 * s, 0.0008, 1, 0, -0.0172 * s)], step=0))
    return out


def qb_(a, c, b, n=5): return [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]) for t in (i / n for i in range(1, n))]


def ladder(G, m, w=0.025):
    """Ladder lock / tri-glide."""
    W = w + 0.008; s = w / 0.025
    return [G.board(rect(W, 0.024 * s, 0.003, 3), 0.0046, m, bev=0.0012, holes=[rect(w, 0.005 * s, 0.001, 2, 0, 0.0052 * s), rect(w, 0.005 * s, 0.001, 2, 0, -0.0042 * s)], step=0), G.board(rect(W * 0.8, 0.0042 * s, 0.0012, 2, 0, -0.0136 * s), 0.0066, m, bev=0.0012, z=0.0012, step=0)]


def roller(G, m, mpin, w=0.04, h=0.046, r=0.0032):
    """Forged frame buckle with a pin."""
    return [G.tube([(-w / 2, -h / 2, 0.004), (w / 2, -h / 2, 0.004), (w / 2, h / 2, 0.004), (-w / 2, h / 2, 0.004)], r, m, seg=10, bend=0.009, closed=True), G.cyl((-w / 2 - 0.002, 0, 0.003), (w / 2 + 0.002, 0, 0.003), r * 0.8, m, seg=10), G.tube([(0, 0.0, 0.006), (0, -h * 0.30, 0.0095), (0, -h / 2 - 0.003, 0.0088)], r * 0.72, mpin, seg=8, bend=0.006)]


def dring(G, m, w=0.03, r=0.0022): return [G.tube([(-w / 2, 0, 0.003), (-w / 2, -0.006, 0.003), (-w * 0.3, -w * 0.62, 0.004), (w * 0.3, -w * 0.62, 0.004), (w / 2, -0.006, 0.003), (w / 2, 0, 0.003)], r, m, seg=8, bend=0.008, closed=True)]


def pull(G, metal, cord, tab, L=0.042):
    """Zip slider with a cord and a moulded tab (hangs along -y)."""
    return [G.board([(-0.0048, 0.006), (0.0048, 0.006), (0.0058, -0.001), (0.0036, -0.007), (-0.0036, -0.007), (-0.0058, -0.001)], 0.0042, metal, bev=0.0012, step=0), G.tube([(0, 0.004, 0.004), (0, 0.001, 0.0082), (0, -0.006, 0.0062)], 0.0011, metal, seg=6, bend=0.003),
            G.tube([(-0.0012, -0.005, 0.0062), (-0.0022, -L * 0.45, 0.0058)], 0.0013, cord, seg=6), G.tube([(0.0012, -0.005, 0.0062), (0.0022, -L * 0.45, 0.0058)], 0.0013, cord, seg=6),
            G.board(rect(0.0105, L * 0.62, 0.0036, 4, 0, -L * 0.72), 0.0058, tab, bev=0.0016, z=0.0026, step=0, holes=())] + [G.board(rect(0.0085, 0.0016, 0.0006, 1, 0, -L * (0.6 + 0.09 * i)), 0.0009, tab, bev=0.0004, z=0.0083, step=0) for i in range(4)]


def rivet(G, m, r=0.0042, h=0.0024, seg=12): return [G.lathe([(r, 0), (r, h * 0.3), (r * 0.82, h * 0.78), (r * 0.42, h), (0, h * 1.04)], (0, 0, 0), 'z', m, seg=seg, cap=False)]


def hexbolt(G, m, r=0.005, h=0.003): return [G.lathe([(r * 1.35, 0), (r * 1.35, h * 0.25), (r * 1.2, h * 0.4), (r, h * 0.4)], (0, 0, 0), 'z', m, seg=14, cap=False), G.board([(r * math.cos(TAU * i / 6), r * math.sin(TAU * i / 6)) for i in range(6)], h, m, bev=0.0006, z=h * 0.3, step=0)]


# ================================================================== flat outlines
def inset(P, d):
    """Outline moved inwards by d (corners mitred)."""
    P = [Vector((p[0], p[1])) for p in P]; n = len(P); ar = sum(P[i].x * P[(i + 1) % n].y - P[(i + 1) % n].x * P[i].y for i in range(n)); s = 1 if ar > 0 else -1; out = []
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]; e1, e2 = (b - a).normalized(), (c - b).normalized(); n1, n2 = Vector((-e1.y, e1.x)) * s, Vector((-e2.y, e2.x)) * s; k = (n1 + n2); L = k.length_squared; k = k * (2 / L) if L > 0.25 else n1; out.append(tuple(b + k * d))
    return out


def soften(P, r, n=3):
    """Round every corner of an outline by up to r."""
    P = [Vector((p[0], p[1])) for p in P]; out = []
    for i, b in enumerate(P):
        a, c = P[i - 1], P[(i + 1) % len(P)]; k = min(r, (a - b).length * 0.45, (c - b).length * 0.45); s, e = b + (a - b).normalized() * k, b + (c - b).normalized() * k
        for t in range(n + 1): u = t / n; out.append(tuple(s.lerp(b, u).lerp(b.lerp(e, u), u)))
    return out


mirx = lambda P: [(-x, y) for x, y in reversed(P)]


def plate(G, P, m, th=0.008, z=0.0, trim=None, tw=0.0042, r=0.006, bev=0.0022, dome=None, holes=(), step=0.013, rivets=None, rv=None, dens=1.0, tin=0.0016, hi=0.0018):
    """Armour plate with rounded corners, and a raised metal border (trim) along its edge. Returns its parts, still flat."""
    Q = soften(P, r); out = [G.board(Q, th, m, bev=bev, z=z, dome=dome, step=step, holes=holes, dens=dens)]
    if trim: out.append(border(G, soften(inset(P, tin), max(0.0006, r - tin)), soften(inset(P, tin + tw), max(0.0004, r - tin - tw)), hi, trim, z + th - 0.0002, dome, step, dens))
    return out


def corner(G, P, at, m, z, dome=None, L=0.0115, r=0.004, tin=0.0003, step=0.006):
    """Forged brass cap over one corner of a plate."""
    Q = inset(soften(P, max(r, 0.003)), tin); n = len(Q); i0 = min(range(n), key=lambda i: (Q[i][0] - at[0]) ** 2 + (Q[i][1] - at[1]) ** 2)
    def walk(d):
        out, run, i = [], 0.0, i0
        while run < L:
            a, b = Vector(Q[i % n]), Vector(Q[(i + d) % n]); s = (b - a).length
            if run + s > L: out.append(tuple(a.lerp(b, (L - run) / s))); break
            out.append(tuple(b)); run += s; i += d
        return out
    f, k = walk(1), walk(-1); e = (Vector(f[-1]) + Vector(k[-1])) / 2; c = Vector(Q[i0]); A = k[::-1] + [Q[i0]] + f + [tuple(e.lerp(c, 0.30))]
    return G.board(A, 0.0013, m, bev=0.0005, seg=1, z=z, dome=dome, step=step, dens=1.0)


def capped(G, P, m, th=0.008, z=0.0, trim=None, tw=0.0, r=0.006, tin=0.0, dome=None, caps='low', dens=1.0, **k):
    """A plate; trim: brass on its corners only (low: the two lower ones, all: four), its edges stay bare."""
    out = plate(G, P, m, th=th, z=z, r=r, dome=dome, dens=dens, **k)
    if trim:
        for sx in (1, -1):
            for sy in ((-0.6,) if caps == 'low' else (-0.6, 0.6)): out.append(corner(G, P, max(P, key=lambda p: sx * p[0] + sy * p[1]), trim, z + th - 0.0003, dome, r=r))
    return out


def border(G, A, B, h, m, z, dome=None, step=0.013, dens=1.0, b=0.0005):
    """Raised rim between two outlines with the same number of corners, cut finely enough to be bent with its plate."""
    bm = bmesh.new(); lay = bm.loops.layers.uv.new('src'); n = len(A); pr = []
    for i in range(n):
        a0, a1, b0, b1 = (Vector(q) for q in (A[i], A[(i + 1) % n], B[i], B[(i + 1) % n])); k = max(1, math.ceil((a1 - a0).length / (step or 9))); pr += [(a0.lerp(a1, j / k), b0.lerp(b1, j / k)) for j in range(k) if (a1 - a0).length > 1e-7]
    rows, run = [], [0.0]
    for i, (a, c) in enumerate(pr):
        d = (c - a); w = max(d.length, 1e-6); e = d / w * min(b, w * 0.3); f = lambda q, zz: bm.verts.new((q.x, q.y, zz + (dome(q.x, q.y) if dome else 0))); rows.append([f(a, z), f(a, z + h - b), f(a + e, z + h), f(c - e, z + h), f(c, z + h - b), f(c, z)]); run.append(run[-1] + (pr[(i + 1) % len(pr)][0] - a).length)
    U = [0, h, h + b, h + 0.003, h + 0.003 + b, 2 * h + 0.003]
    for i in range(len(rows)):
        R0, R1 = rows[i], rows[(i + 1) % len(rows)]
        for k in range(5):
            f = bm.faces.new((R0[k], R1[k], R1[k + 1], R0[k + 1])); f.smooth = True
            for l, q in zip(f.loops, ((U[k], run[i]), (U[k], run[i + 1]), (U[k + 1], run[i + 1]), (U[k + 1], run[i]))): l[lay].uv = q
    ar = sum(pr[i][0].x * pr[(i + 1) % len(pr)][0].y - pr[(i + 1) % len(pr)][0].x * pr[i][0].y for i in range(len(pr)))
    me = bpy.data.meshes.new(G.name)
    if ar < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.transform(C3); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(G.name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(m); mark_sharp(me, 50); ob['bev'] = 0.0; ob['sharp'] = 50; ob['dens'] = dens; G.parts.setdefault(G.cur, []).append(ob); return ob


def petal(w, h, lean=0.0):
    bz = lambda p0, c0, c1, p1, n=9: [tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, c0, c1, p1)) for t in (i / n for i in range(n + 1))]
    tip = (lean * h, h); return bz((0, 0), (w * 1.15, h * 0.28), (w * 0.75 + lean * h * 0.4, h * 0.62), tip)[:-1] + bz(tip, (-w * 0.35 + lean * h * 0.5, h * 0.66), (-w * 1.2, h * 0.34), (0, 0))[:-1]


def lotus(G, m, s, th=0.003, m2=None, z=0.0, step=0):
    """The crest of 紅蓮 in relief, made of its petals; s = metres per drawing unit (the crest is ~330 units wide, 260 high)."""
    out = []
    for k, (ang, w, h, ln) in enumerate(((74, 30, 128, -0.10), (-74, 30, 128, 0.10), (46, 34, 158, -0.06), (-46, 34, 158, 0.06), (22, 36, 178, -0.03), (-22, 36, 178, 0.03), (0, 40, 196, 0.0))):
        a = RAD(-ang); rot = lambda p: (s * (p[0] * math.cos(a) - p[1] * math.sin(a)), s * (p[0] * math.sin(a) + p[1] * math.cos(a)))
        P = [rot(p) for p in petal(w, h, -ln)]; out.append(G.board(P, th, m, bev=min(0.0009, th * 0.3), seg=2, z=z + k // 2 * th * 0.38, step=step, sharp=30, dens=1.3)); out.append(G.board([rot((p[0], p[1] + h * 0.20)) for p in petal(w * 0.36, h * 0.52, -ln)], th * 0.35, m2 or m, bev=th * 0.12, seg=1, z=z + k // 2 * th * 0.38 + th * 0.97, step=step, dens=1.3))
    for q in (1, -1): P = [(q * x * s, y * s) for x, y in [(8, -14), (60, -20), (110, -10), (150, 22), (126, -34), (60, -44), (8, -36)]]; out.append(G.board(soften(P, 0.05 * 330 * s, 4), th, m, bev=min(0.0009, th * 0.3), z=z, step=step, dens=1.3))
    out.append(G.board([(0, -8 * s), (12 * s, -26 * s), (0, -62 * s), (-12 * s, -26 * s)], th * 1.5, m, bev=min(0.0009, th * 0.3), z=z, step=step, dens=1.3)); return out


class Skin:
    """A body of superelliptic sections: at(u, y, off) = the point u metres round it from the middle of the front, height y, off above the surface."""
    def __init__(self, a, b, zc=None, p=2.4, cx=0.0):
        self.a, self.b, self.zc, self.p, self.cx, self.C_ = a, b, zc or [(0, 0.0)], p, cx, {}
    def sec(self, y):
        k = round(y * 500)
        if k not in self.C_:
            y_ = k / 500; a, b, z = curve(self.a, y_), curve(self.b, y_), curve(self.zc, y_); pts = []
            for i in range(97): t = PI * i / 96; s, c = math.sin(t), math.cos(t); pts.append((a * abs(s) ** (2 / self.p), b * math.copysign(abs(c) ** (2 / self.p), c) + z))
            run = [0.0]; [run.append(run[-1] + math.dist(p, q)) for p, q in zip(pts, pts[1:])]; self.C_[k] = (pts, run)
        return self.C_[k]
    def raw(self, u, y):
        y0 = math.floor(y * 500) / 500; out = []
        for yy in (y0, y0 + 0.002):
            pts, run = self.sec(yy); s = abs(u); s = min(s, run[-1] * 2 - s if s > run[-1] else s); s = max(0, s); lo, hi = 0, len(run) - 1
            while hi - lo > 1: m = (lo + hi) // 2; lo, hi = (m, hi) if run[m] <= s else (lo, m)
            f = (s - run[lo]) / max(1e-9, run[hi] - run[lo]); x = lerp(pts[lo][0], pts[hi][0], f); z = lerp(pts[lo][1], pts[hi][1], f); out.append(Vector((math.copysign(x, u) if abs(u) <= run[-1] else -math.copysign(x, u), yy, z)))
        r = out[0].lerp(out[1], (y - y0) * 500); return r
    def half(self, y): return self.sec(y)[1][-1]
    def nor(self, u, y, e=0.006): n = (self.raw(u + e, y) - self.raw(u - e, y)).cross(self.raw(u, y + e) - self.raw(u, y - e)); return n.normalized()
    def at(self, u, y, off=0.0): r = self.raw(u, y) + self.nor(u, y) * off; r.x += self.cx; return r
    def back(self, u, y): return self.half(y) + u                      # u counted from the middle of the back (to the wearer's left)


def cords(G, metal, cord, L=0.066, pair=1):
    """Zip slider with a doubled cord, two knots and frayed ends, as on the drawings (hangs along -y)."""
    K = lambda y, r: G.lathe([(0, -r * 1.25), (r * 0.75, -r * 0.95), (r, -r * 0.35), (r * 0.86, 0), (r, r * 0.35), (r * 0.75, r * 0.95), (0, r * 1.25)], (0, y, 0.0062), 'y', cord, seg=10, cap=False, sharp=80)
    o = [G.board([(-0.0052, 0.007), (0.0052, 0.007), (0.0060, -0.001), (0.0040, -0.0085), (-0.0040, -0.0085), (-0.0060, -0.001)], 0.0052, metal, bev=0.0015, step=0), G.tube([(-0.0030, 0.002, 0.005), (-0.0034, -0.006, 0.0080), (-0.0030, -0.019, 0.0070), (0.0030, -0.019, 0.0070), (0.0034, -0.006, 0.0080), (0.0030, 0.002, 0.005)], 0.0013, metal, seg=6, bend=0.003)]
    for q in (1, -1): o.append(G.tube([(q * 0.0006, -0.017, 0.0072), (q * 0.0023, -0.026, 0.0070), (q * 0.0021, -L * 0.62, 0.0062), (q * 0.0008, -L * 0.78, 0.0062)], 0.00185, cord, seg=7, bend=0.004))
    o += [K(-L * 0.80, 0.0050), K(-L * 0.93, 0.0044)]
    for q in (1, -1): o.append(G.cyl((q * 0.0010, -L * 0.94, 0.0062), (q * 0.0030, -L * 1.06, 0.0060), 0.0019, cord, seg=7, r2=0.0026))
    return o


def sr(G, m, w=0.032, m2=None):
    """Big side-release buckle, closed, strap along x: body with its two windows, the sprung arms, bar at each end."""
    b = buckle(G, m, w, m2); G.move(b, Matrix.Rotation(PI / 2, 4, 'Z')); return b


def slide(G, m, w=0.032, r=0.0026, L=0.030, d=0.005, bar=True):
    """Metal or moulded frame slider with a middle bar, strap along x."""
    return [G.tube([(-L / 2, -w / 2 - r, d), (L / 2, -w / 2 - r, d), (L / 2, w / 2 + r, d), (-L / 2, w / 2 + r, d)], r, m, seg=10, bend=0.007, closed=True, n=4)] + ([G.cbox(0.0, 0, d + 0.0004, 0.006, w + r * 2, 0.0044, m, bev=0.0014)] if bar else [])


def lotus3(G, m, s, th=0.0035, step=0):
    """The small crest of 紅蓮: three upright leaves, each with its midrib. s = height."""
    leaf = lambda w, h: [(0, 0)] + [(w * math.sin(PI * t ** 0.85) * 0.5, h * t) for t in (i / 9 for i in range(1, 9))] + [(0, h)] + [(-w * math.sin(PI * t ** 0.85) * 0.5, h * t) for t in (i / 9 for i in range(8, 0, -1))]
    out = []
    for a, w, h, x, y in ((0, 0.43, 0.84, 0, 0.16), (60, 0.37, 0.70, 0.10, 0.03), (-60, 0.37, 0.70, -0.10, 0.03)):
        R_ = RAD(-a); P = [(s * (x + p[0] * math.cos(R_) - p[1] * math.sin(R_)), s * (y + p[0] * math.sin(R_) + p[1] * math.cos(R_))) for p in leaf(w, h)]
        ax = Vector((-math.sin(R_), math.cos(R_))); o = Vector((x * s, y * s)); out.append(G.board(P, th, m, bev=th * 0.35, seg=2, step=s * 0.07 if not step else step, sharp=40, dens=1.6, dome=lambda px, py, o=o, ax=ax, w=w: th * 0.5 * max(0, 1 - abs((Vector((px, py)) - o).cross(ax)) / (w * s * 0.5))))
    return out


def stitches(G, t, pts, cord, d=(0, 0, 1), r=0.0022, lift=0.0, n=None):
    """One thick lace over each (a, b): goes into the surface at both ends."""
    out = []
    for a, b in pts:
        (p, n1), (q, n2) = G.on(t, a, d), G.on(t, b, d); m = (p + q) / 2; nn = (n1 + n2).normalized(); mm = G.on(t, m, d)[0]; h = max(0.0, (mm - m).dot(nn)); out.append(G.tube([p - n1 * r * 1.6, p + n1 * (r * 1.1 + lift), m + nn * (h + r * 1.25 + lift), q + n2 * (r * 1.1 + lift), q - n2 * r * 1.6], r, cord, seg=8, bend=0.004, n=3))
    return out


# ================================================================== the bronze bear of 「鬼熊」: a low-cut mask, facet by facet (right half; units: 1/3875 m, z = height)
BEAR_V = dict(A=(0, 213, 60), B=(90, 212, 58), T1=(165, 190, 55), T2=(262, 100, 48), F0=(0, 112, 112), F1=(0, 168, 92), R1=(58, 104, 120), R2=(100, 162, 104), R3=(178, 128, 92), Y1=(168, 88, 60), Y2=(74, 74, 86), Y3=(118, 66, 64), K1=(218, 70, 76), S1=(335, 20, 22), S2=(262, -106, 20), S3=(170, -126, 22), S4=(78, -236, 20), C1=(46, -282, 26), C0=(0, -284, 30), P1=(186, -42, 70), P2=(122, -112, 64),
              N0=(0, 100, 128), N1=(30, 94, 134), M1=(58, 58, 188), M2=(78, -12, 170), M3=(104, 62, 112), M4=(112, -22, 98), Nt=(0, 64, 200), n1=(44, 54, 194), n2=(30, 12, 192), n0=(0, 2, 194), L0=(0, -18, 184), L1=(56, -26, 176), L2=(76, -42, 142), J1=(92, -130, 108), J2=(58, -244, 96), J0=(0, -248, 104), Q1=(66, -48, 128), Q2=(44, -206, 88), Q0=(0, -212, 94), H1=(52, -52, 40), H2=(32, -184, 42), HB=(0, -188, 44), HA=(0, -44, 40), E1=(128, 206, 52), E2=(172, 234, 62), E3=(250, 232, 58), E4=(290, 192, 50), E5=(314, 142, 32), I=(226, 166, 6))
BEAR_F = 'A B R2 F1|F1 R2 R1 F0|B E1 T1|B T1 R3 R2|R3 T1 T2|R3 T2 K1|T2 S1 K1|R1 R2 R3|R1 R3 Y1 Y2|Y2 Y1 Y3|Y1 R3 K1|Y3 Y1 K1|Y2 Y3 M3|Y3 K1 M3|K1 S1 S2 P1|K1 P1 M3|M3 P1 M4|P1 S2 S3|P1 S3 P2|M4 P1 P2|P2 S3 S4|M4 P2 J1|P2 S4 J1|J1 S4 J2|S4 C1 J2|C1 C0 J0 J2|F0 R1 N1 N0|R1 Y2 M3 N1|N1 M3 M1|N0 N1 M1 n1 Nt|M1 M3 M4 M2|M1 M2 L1 n2 n1|n2 L1 L0 n0|M2 M4 L2 L1|L0 L1 L2 H1 HA|M4 J1 Q1 L2|J1 J2 Q2 Q1|J2 J0 Q0 Q2|L2 Q1 H1|Q1 Q2 H2 H1|Q2 Q0 HB H2|E1 E2 I|E2 E3 I|E3 E4 I|E4 E5 I|E5 T2 I|T2 T1 I|T1 E1 I'
BEAR_O = 'A B E1 E2 E3 E4 E5 T2 S1 S2 S3 S4 C1 C0'


def bear(G, bronze, dark, tooth, s=1 / 3875):
    """Roaring bear in facets, origin in its middle, face +z."""
    def mesh(faces, m, sharp=14, bev=0.0008):
        bm = bmesh.new(); lay = bm.loops.layers.uv.new('src'); V = {}
        def v(k, q, down=0): x, y, z = BEAR_V[k]; x *= q; q_ = q if x else 1; i = (k, q_, down); V[i] = V.get(i) or bm.verts.new((x * s, y * s, (z if not down else -32) * s)); return V[i]
        for q in (1, -1):
            for f in faces: vs = [v(k, q) for k in f]; vs = vs if q > 0 else vs[::-1]; len(set(vs)) > 2 and bm.faces.new(vs)
            if m is bronze:
                O = BEAR_O.split()
                for a, b in zip(O, O[1:]): vs = [v(a, q), v(b, q), v(b, q, 1), v(a, q, 1)]; bm.faces.new(vs if q > 0 else vs[::-1])
        for f in bm.faces:
            for l in f.loops: l[lay].uv = (l.vert.co.x, l.vert.co.y)
        ob = G._finish(bm, m, 0.0, 2, sharp); ob['dens'] = 1.7
        if m is bronze:                                              # the ridges between the facets are burnished bright
            ob.data.materials.append(tooth); md = ob.modifiers.new('bev', 'BEVEL'); md.width = 0.00050; md.segments = 1; md.limit_method = 'ANGLE'; md.angle_limit = RAD(9); md.material = 1; md.use_clamp_overlap = True; md.harden_normals = True; apply_mods(ob)
        else: ob['bev'] = bev
        return ob
    A = [f.split() for f in BEAR_F.split('|')]; out = [mesh(A, bronze), mesh([['Nt', 'n1', 'n2', 'n0']], dark, bev=0)]
    for q in (1, -1):
        for x, y0, y1, r, z in ((52, -30, -96, 11, 166), (36, -204, -156, 9, 96)): out.append(G.horn([(q * x * s, y0 * s, (z - 14) * s), (q * x * s, lerp(y0, y1, 0.5) * s, z * s), (q * (x - 4) * s, y1 * s, (z - 10) * s)], r * s, 1.2 * s, tooth, n=8, ds=0.003))
        for i in range(3): out.append(G.cbox(q * (6 + 12.5 * i) * s, -34 * s, 166 * s, 10 * s, 20 * s, 9 * s, tooth, bev=0.0005)); 
        for i in range(2): out.append(G.cbox(q * (6 + 12 * i) * s, -200 * s, 90 * s, 10 * s, 16 * s, 8 * s, tooth, bev=0.0005))
        out.append(G.lathe([(9 * s, 0), (7 * s, 4 * s), (0, 6 * s)], (q * 112 * s, 78 * s, 72 * s), 'z', tooth, seg=10, cap=False))
    out.append(G.board(soften([(-30 * s, -180 * s), (30 * s, -180 * s), (36 * s, -90 * s), (0, -62 * s), (-36 * s, -90 * s)], 0.004), 0.004, dark, bev=0.0015, z=52 * s, step=0)); return out
