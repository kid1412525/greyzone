"""Jacket sleeve for the first-person arm (called by hand.py, stage 'sleeve').
A cloth tube is pushed up a forearm and twisted a little (cloth simulation), which gives real folds; everything else
(rolled hem, felled seam, weave, wear) is painted from the tube's own coordinates:
u = around (0..1, 0.5 = back of the wrist), v = along (0 = cuff opening, 1 = elbow end)."""
import os, math, time
import numpy as np
import bpy
import hand
from hand import scan, ELBOW, F, V, nrm, WRIST, FORE, DORSAL, BUILD, OUT, BONES, log, fbm, noise3, stitch, smoothstep, srgb, save_img, to_tangent

T0, T1 = 0.0285, 0.56             # along the arm (m from the wrist): cuff opening … above the elbow (ELBOW)
CUFF = 0.052                      # length of the cuff band
NU, NV = 112, 232                 # simulated tube
OPEN = 0.0352                     # where the finished sleeve begins: over the lower third of the glove's closure band, close enough that no gap shows


def refit(G):
    """The simulated tube, cut to the wide cuff of the glove: moved back to OPEN and let out, its folds kept."""
    z = G[..., 2]; k = np.clip((T1 - z) / (T1 - T0), 0, None); zn = z + (OPEN - T0) * k ** 1.5; a, b = radius(z)
    X = [OPEN, 0.050, 0.075, 0.11, 0.18, 0.30, T1 + 0.1]
    A = np.interp(zn, X, [0.0374, 0.0384, 0.0402, 0.0425, 0.0475, 0.0545, 0.0615]); B = np.interp(zn, X, [0.0312, 0.0326, 0.0352, 0.0384, 0.0444, 0.0522, 0.0595])
    return np.stack([G[..., 0] * B / b, G[..., 1] * A / a, zn], -1)
SIDE = nrm(np.cross(FORE, DORSAL)); UP = nrm(np.cross(SIDE, FORE))


def radius(t):
    """Resting half sizes (across, thickness) of the sleeve at distance t from the wrist."""
    a = np.interp(t, [T0, T0 + 0.004, T0 + CUFF, T0 + CUFF + 0.03, 0.18, 0.30, T1 + 0.1], [0.0365, 0.0362, 0.0385, 0.0455, 0.0510, 0.0555, 0.0620])
    b = np.interp(t, [T0, T0 + 0.004, T0 + CUFF, T0 + CUFF + 0.03, 0.18, 0.30, T1 + 0.1], [0.0300, 0.0297, 0.0325, 0.0405, 0.0475, 0.0530, 0.0600])
    return a, b


def simulate():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    L = T1 - T0; slack = 1.17
    verts = []; vs = np.linspace(0, 1, NV)
    # the cuff keeps its length; the slack sits in the soft part
    ncuff = int(round(CUFF / L * NV * 0.86))
    tt = np.concatenate([np.linspace(T0, T0 + CUFF, ncuff, endpoint=False), T0 + CUFF + np.linspace(0, (L - CUFF) * slack, NV - ncuff)])
    rng = np.random.default_rng(5)
    for j, t in enumerate(tt):
        a, b = radius(t)
        for i in range(NU):
            an = 2 * math.pi * i / NU - math.pi
            r = 1 + (0.012 * math.sin(3 * an + 19 * t) + 0.010 * math.sin(5 * an - 31 * t + 1) + rng.normal(0, 0.0015)) * (0 if j < ncuff else 1)
            verts.append((r * b * math.cos(an), r * a * math.sin(an), t))          # local: x = up (back of the wrist), y = side, z = along
    faces = [(j * NU + i, j * NU + (i + 1) % NU, (j + 1) * NU + (i + 1) % NU, (j + 1) * NU + i) for j in range(NV - 1) for i in range(NU)]
    me = bpy.data.meshes.new('sl'); me.from_pydata(verts, [], faces); me.update()
    ob = bpy.data.objects.new('sl', me); sc.collection.objects.link(ob)
    pin = ob.vertex_groups.new(name='pin')
    for j in range(NV):
        w = 1.0 if j < ncuff - 1 else 0.75 if j < ncuff + 1 else 1.0 if j >= NV - 2 else 0.0
        if w:
            pin.add([j * NU + i for i in range(NU)], w, 'REPLACE')
    # push the elbow end toward the wrist and twist it: shape keys driven over the first 45 frames
    ob.shape_key_add(name='Basis'); k = ob.shape_key_add(name='push')
    dz = (L - CUFF) * (slack - 1); tw = 0.62
    for j in range(ncuff, NV):
        f = (j - ncuff) / (NV - 1 - ncuff)
        for i in range(NU):
            x, y, z = verts[j * NU + i]; c, s = math.cos(tw * f), math.sin(tw * f)
            k.data[j * NU + i].co = (x * c - y * s, x * s + y * c, z - dz * f)
    k.value = 0; k.keyframe_insert('value', frame=1); k.value = 1; k.keyframe_insert('value', frame=48)
    # the arm inside
    prof = [(0.0, 0.02), (0.026, 0.02), (0.027, 0.06), (0.032, 0.12), (0.040, 0.20), (0.0440, 0.28), (0.0490, 0.38), (0.0530, 0.70), (0.0, 0.70)]
    av, af = [], []
    for r, z in prof:
        for i in range(40):
            an = 2 * math.pi * i / 40; av.append((max(r, 1e-4) * 0.92 * math.cos(an), max(r, 1e-4) * math.sin(an), z))
    for j in range(len(prof) - 1):
        for i in range(40):
            af.append((j * 40 + i, j * 40 + (i + 1) % 40, (j + 1) * 40 + (i + 1) % 40, (j + 1) * 40 + i))
    am = bpy.data.meshes.new('arm'); am.from_pydata(av, [], af); am.update(); ao = bpy.data.objects.new('arm', am); sc.collection.objects.link(ao)
    ao.modifiers.new('c', 'COLLISION'); ao.collision.thickness_outer = 0.0015; ao.collision.cloth_friction = 6
    md = ob.modifiers.new('cloth', 'CLOTH'); st = md.settings
    st.quality = 10; st.mass = 0.18; st.tension_stiffness = 18; st.compression_stiffness = 14; st.shear_stiffness = 6; st.bending_stiffness = 0.9; st.bending_model = 'ANGULAR'
    st.tension_damping = 8; st.compression_damping = 8; st.shear_damping = 6; st.bending_damping = 0.6; st.air_damping = 3
    st.vertex_group_mass = 'pin'; st.pin_stiffness = 2
    st.effector_weights.gravity = 0.35
    sc.gravity = (-6.0, 1.5, 4.0)                      # the arm points forward and up in use: cloth hangs toward the elbow and the underside
    md.collision_settings.distance_min = 0.0015; md.collision_settings.collision_quality = 3
    md.collision_settings.use_self_collision = True; md.collision_settings.self_distance_min = 0.0012; md.collision_settings.self_friction = 5
    sc.frame_start = 1; sc.frame_end = 85; md.point_cache.frame_start = 1; md.point_cache.frame_end = 85
    t0 = time.time()
    for f in range(1, 86):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); m2 = ev.to_mesh()
    P = np.empty(len(m2.vertices) * 3, np.float64); m2.vertices.foreach_get('co', P); P = P.reshape(NV, NU, 3)
    log('sleeve simulated', f'{time.time() - t0:.0f}s', 'z', P[..., 2].min().round(3), P[..., 2].max().round(3))
    np.savez(os.path.join(BUILD, 'sleeve_sim.npz'), P=P.astype(F), ncuff=ncuff)


def bicubic(G, u, v):
    """Catmull-Rom sample of a (NV, NU, C) grid, periodic in u."""
    nv, nu = G.shape[:2]; x = (u % 1.0) * nu; y = np.clip(v, 0, 1) * (nv - 1)
    i = np.floor(x).astype(int); j = np.minimum(np.floor(y).astype(int), nv - 2); fx = x - i; fy = y - j

    def w(t):
        return (-0.5 * t + t * t - 0.5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, 0.5 * t + 2 * t * t - 1.5 * t ** 3, -0.5 * t * t + 0.5 * t ** 3)
    wx, wy = w(fx), w(fy); out = 0
    for a in range(4):
        jj = np.clip(j + a - 1, 0, nv - 1); r = 0
        for b in range(4):
            r = r + G[jj, (i + b - 1) % nu] * wx[b][..., None]
        out = out + r * wy[a][..., None]
    return out


def surface(G, u, v, arcs):
    """Sleeve surface with the sewn-on parts: cuff band, tab, hem. Returns local xyz."""
    p = bicubic(G, u, v)
    t = arcs(v)                                         # cloth length from the opening (m)
    c = p.copy(); c[..., 2] = 0; n = c / np.maximum(np.linalg.norm(c, axis=-1, keepdims=True), 1e-6)
    return p + n * relief(u, t)[..., None]


CIRC = 0.300


TURN = 0.0340                     # the cuff is turned back once: this much of the sleeve lies double
# the fan of folds in the crook of the elbow (u ~ 0, the palm side), placed one by one
# (u, t of the middle, half length in turns, slant m / turn, bow m / turn^2, depth mm, half width mm)
FOLDS = ((0.60, 0.049, 0.23, 0.052, 0.10, 2.9, 4.6), (0.30, 0.064, 0.19, -0.034, 0.16, 2.3, 4.2), (0.86, 0.083, 0.24, 0.070, -0.08, 2.0, 5.6), (0.47, 0.128, 0.30, 0.135, 0.0, 1.3, 8.5),
         (0.98, 0.262, 0.26, 0.010, 0.25, 4.2, 7.0), (0.94, 0.232, 0.21, -0.060, 0.15, 3.2, 6.5), (0.03, 0.296, 0.23, 0.075, 0.20, 3.2, 7.2), (0.50, 0.270, 0.14, 0.05, 0.0, 1.1, 9.0))


def drag(u, t, turn, seed, f=0.0125):
    """Folds that run slantwise round the arm (the pull of a twisted sleeve): 0 = a sharp valley, 1 = a round crest; long, wandering, no two alike."""
    a = 2 * math.pi * u + turn * t; r = 0.045
    q = np.stack([np.cos(a) * r / f, np.sin(a) * r / f, t / 0.075 + seed], -1).reshape(-1, 3); w = noise3(q.astype(F) * 0.45, 1.0, seed + 5) - 0.5
    q = q + (w * 1.1)[:, None]; return np.abs(2 * noise3(q.astype(F), 1.0, seed) - 1).reshape(np.shape(a)) ** 0.9


def folds(u, t):
    """Relief of the worn cloth (m): slanting pulls bunched behind the cuff, long taut stretches along the forearm, a fan in the elbow."""
    u, t = np.broadcast_arrays(np.asarray(u, float), np.asarray(t, float)); h = np.zeros(u.shape)
    q = np.stack([np.cos(2 * math.pi * u) * 0.045, np.sin(2 * math.pi * u) * 0.045, t], -1).reshape(-1, 3).astype(F); loose = smoothstep(0.38, 0.62, noise3(q, 1 / 0.040, 311)).reshape(u.shape)
    k1 = smoothstep(TURN - 0.002, TURN + 0.008, t) * smoothstep(0.120, 0.050, t); k2 = 0.10 + 0.42 * loose * (1 - 0.8 * smoothstep(0.095, 0.130, t) * smoothstep(0.225, 0.185, t)); k3 = smoothstep(0.170, 0.225, t) * smoothstep(0.36, 0.31, t)
    A = drag(u, t, 17.0, 301, 0.0160) - 0.5; B = drag(u, t, 7.0, 302, 0.0240) - 0.5; m = 0.15 + 0.85 * smoothstep(0.35, 0.62, noise3(q, 1 / 0.034, 317)).reshape(u.shape)      # one pull, all the same way round, dying out here and there into the slack of a slower one
    s = A * m + 0.8 * B * (1 - 0.6 * m); h += s * (0.0034 * k1 + 0.0034 * k2 * smoothstep(TURN, TURN + 0.03, t) + 0.0016 * k3)
    h += 0.0007 * (drag(u, t, 9.0, 303, 0.020) - 0.55) * smoothstep(TURN + 0.001, TURN - 0.008, t)      # the turned cuff is stiffer
    for u0, t0, hl, sl, bow, dp, wd in FOLDS:
        d = ((u - u0 + 0.5) % 1.0) - 0.5; env = smoothstep(1.0, 0.30, np.abs(d) / hl); wob = 0.0016 * np.sin(2 * math.pi * u * 3 + 40 * t)
        x = (t - t0 - sl * d - bow * d * d - wob) / (wd * 0.001 * (0.75 + 0.5 * env))
        h = h + 0.001 * dp * env * (0.62 * np.exp(-((x - 1.75) / 1.30) ** 2) + 0.42 * np.exp(-((x + 1.85) / 1.40) ** 2) - np.exp(-x * x))
    return h


HEM = 0.0072


def turn_edge(u):
    return TURN + 0.0009 * np.sin(2 * math.pi * u + 1.0) + 0.0005 * np.sin(6 * math.pi * u)


def relief(u, t):
    te = turn_edge(u); h = 0.0017 * smoothstep(te + 0.0005, te - 0.0005, t) + 0.0007 * np.exp(-((t - te + 0.0016) / 0.0014) ** 2) - 0.0009 * smoothstep(0.0022, 0.0, t)      # turned back once: a rolled fold in front, a thick hem behind
    s = np.abs(((u - 0.02 + 0.5) % 1.0) - 0.5) * CIRC                                             # felled seam along the underside
    h = h + 0.0006 * smoothstep(0.0052, 0.0040, s)
    return h + folds(u, t)


def build(S=1024):
    if not os.path.exists(os.path.join(BUILD, 'sleeve_sim.npz')) or os.environ.get('GZ_RESIM'):
        simulate()
    d = np.load(os.path.join(BUILD, 'sleeve_sim.npz')); G = d['P'].astype(np.float64)
    # light smoothing of the simulated grid (solver noise), cuff left alone
    for _ in range(2):
        s = (np.roll(G, 1, 1) + np.roll(G, -1, 1)) * 0.25 + G * 0.5; q = s.copy(); q[1:-1] = s[:-2] * 0.25 + s[1:-1] * 0.5 + s[2:] * 0.25
        G[int(d['ncuff']):] = q[int(d['ncuff']):]
    # the solver gathers the tube into even rings: keep a hint of them behind the cuff and at the elbow, none along the forearm
    n0 = int(d['ncuff']); L0 = G.copy()
    for _ in range(60):
        L0[n0 + 1:-1] = L0[n0:-2] * 0.25 + L0[n0 + 1:-1] * 0.5 + L0[n0 + 2:] * 0.25
    tz = G[..., 2].mean(1); k = (0.10 + 0.22 * smoothstep(0.115, 0.085, tz) + 0.30 * smoothstep(0.215, 0.265, tz))[:, None, None]; k[:n0] = 1; G = refit(L0 + (G - L0) * k)
    seg = np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1); cum = np.concatenate([[0], np.cumsum(seg)]); vv = np.linspace(0, 1, len(cum))

    def arcs(v):
        return np.interp(v, vv, cum)
    total = cum[-1]; gs, gi = [0.0, 0.20, total], [0.0, 0.56, 1.0]             # image rows: the 20 cm next to the hand get 56 %
    # ---- game mesh: denser rings in the cuff
    nu = 56; vr = np.concatenate([np.interp(np.array([0, 0.0010, 0.0024, 0.0060, 0.0120, 0.0180, 0.0240, 0.0290, TURN - 0.0022, TURN - 0.0010, TURN + 0.0008, TURN + 0.0030]), cum, vv), np.linspace(np.interp(TURN + 0.0066, cum, vv), np.interp(0.24, cum, vv), 56), np.linspace(np.interp(0.24, cum, vv), 1, 38)[1:]])
    uu = np.linspace(0, 1, nu + 1); U, VV = np.meshgrid(uu, vr); P = surface(G, U.ravel(), VV.ravel(), arcs)
    nr = len(vr)
    # lip: the opening turns inward so the edge has thickness
    lip = []
    for k, (sc_, dz) in enumerate(((0.965, 0.0012), (0.935, 0.0220))):
        q = P[:nu + 1].copy(); q[:, :2] *= sc_; q[:, 2] += dz; lip.append(q)
    Pall = np.concatenate([lip[1], lip[0], P]); uvv = np.concatenate([np.stack([uu, np.full(nu + 1, -0.030)], 1), np.stack([uu, np.full(nu + 1, -0.006)], 1), np.stack([U.ravel(), VV.ravel()], 1)])
    R = nr + 2; T = []
    for j in range(R - 1):
        for i in range(nu):
            a, b, c, e = j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i
            T += [(a, b, c), (a, c, e)]
    T = np.array(T)
    # local → canonical hand space
    M = np.stack([UP, SIDE, FORE]).astype(np.float64); W = WRIST.astype(np.float64)
    Q = (Pall @ M + W).astype(F)
    # outward winding
    a, b, c = Q[T[:, 0]], Q[T[:, 1]], Q[T[:, 2]]; fn = np.cross(b - a, c - a); ctr = W + np.outer(((a + b + c) / 3 - W) @ FORE, FORE)
    body = np.arange(len(T)) >= 4 * nu
    if np.einsum('ij,ij->i', fn[body], ((a + b + c) / 3 - ctr)[body]).mean() < 0:
        T = T[:, ::-1]
    # smooth normals with the u seam welded
    N = np.zeros_like(Q); fn = np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]])
    for k in range(3):
        np.add.at(N, T[:, k], fn)
    for j in range(R):
        s = N[j * (nu + 1)] + N[j * (nu + 1) + nu]; N[j * (nu + 1)] = s; N[j * (nu + 1) + nu] = s
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    # texture coordinates: v 0.06 .. 0.985 of the image height (the strip above holds the lining)
    iv = np.where(uvv[:, 1] < 0, uvv[:, 1], np.interp(arcs(uvv[:, 1]), gs, gi))
    uvt = np.stack([uvv[:, 0], 0.045 + 0.94 * np.clip(iv, -0.045, 1.0)], 1).astype(F)
    # ---- skin: forearm bone, the first centimetres follow the hand a little
    J = np.zeros((len(Q), 4), np.uint8); Wt = np.zeros((len(Q), 4), np.uint8); J[:, 0] = BONES.index('forearm'); J[:, 1] = BONES.index('hand')
    t = (Q - WRIST) @ FORE; wh = np.round(255 * 0.10 * smoothstep(0.050, 0.028, t)).astype(int); wu = np.round(255 * smoothstep(ELBOW - 0.048, ELBOW + 0.048, t)).astype(int)
    J[:, 2] = BONES.index('upper'); Wt[:, 1] = wh; Wt[:, 2] = wu; Wt[:, 0] = 255 - wh - wu; J[wh == 0, 1] = 0; J[wu == 0, 2] = 0
    np.savez(os.path.join(BUILD, 'sleeve.npz'), P=Q, N=N.astype(F), uv=uvt, J=J, W=Wt, T=T.astype(np.int32))
    log('sleeve mesh', len(Q), 'verts', len(T), 'tris')
    # ---- texture
    y, x = np.meshgrid(np.arange(S), np.arange(S), indexing='ij'); u = (x.ravel() + 0.5) / S; vimg = (y.ravel() + 0.5) / S; v = np.interp(np.interp(np.clip((vimg - 0.045) / 0.94, 0, 1), gi, gs), cum, vv)
    alb = np.zeros((S * S, 3), F); nor = np.zeros((S * S, 3), F); orm = np.ones((S * S, 3), F)
    uvtri = uvt[T]
    for i in range(0, S * S, 262144):
        s = slice(i, i + 262144); uu_, v_ = u[s], v[s]; tl = arcs(v_)
        eu, ev = 0.6 / S, 0.4 / S

        def pt(a, b):
            return surface(G, a, np.clip(b, 0, 1), arcs) @ M + W
        p = pt(uu_, v_); du = pt(uu_ + eu, v_) - pt(uu_ - eu, v_); dv = pt(uu_, v_ + ev) - pt(uu_, v_ - ev)
        n = np.cross(du, dv); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        ax = W + np.outer((p - W) @ FORE, FORE); out = p - ax
        n = np.where(np.einsum('ij,ij->i', n, out)[:, None] < 0, -n, n)
        # low-poly normal / tangents at this texel: find the triangle on the regular grid
        ci = np.minimum((uu_ * nu).astype(int), nu - 1); rj = np.clip(np.searchsorted(vr, v_, 'right') - 1, 0, nr - 2); fx = uu_ * nu - ci; fy = (v_ - vr[rj]) / (vr[rj + 1] - vr[rj])
        base = (rj + 2) * nu * 2 + ci * 2; up = fx < fy; tr = base + up
        a, b, c, e = (rj + 2) * (nu + 1) + ci, (rj + 2) * (nu + 1) + ci + 1, (rj + 3) * (nu + 1) + ci + 1, (rj + 3) * (nu + 1) + ci
        n0 = np.where(up[:, None], N[a] * (1 - fy)[:, None] + N[c] * fx[:, None] + N[e] * (fy - fx)[:, None], N[a] * (1 - fx)[:, None] + N[b] * (fx - fy)[:, None] + N[c] * fy[:, None])
        n0 /= np.linalg.norm(n0, axis=1, keepdims=True)
        # fine relief (weave, stitches, puckering) as a height field over (arc, length)
        arc = uu_ * CIRC

        def fine(A, L_):
            U_ = A / CIRC; h = 0.000062 * hand.weave_twill(A, L_ * 1.0) + 0.000012 * np.clip(scan('Fabric066', 'disp', A, L_, 0.060), -2.5, 2.5)
            ga = np.abs((A / 0.0075) % 1 - 0.5) * 0.0075; gl = np.abs((L_ / 0.0075) % 1 - 0.5) * 0.0075; h = h + 0.000011 * np.exp(-(np.minimum(0.00375 - ga, 0.00375 - gl) / 0.00042) ** 2)      # ripstop
            te_ = turn_edge(U_)
            for o_ in (0.0050, 0.0074):
                e_ = np.abs(L_ - te_ + o_); h = h + stitch(e_, A, 0.0030, 0.00024) * 0.00019 - 0.00020 * np.exp(-(e_ / 0.00066) ** 2)
            s_ = np.abs(((U_ - 0.02 + 0.5) % 1.0) - 0.5) * CIRC
            e_ = np.abs(s_ - 0.0030); h = h + stitch(e_, L_, 0.0030, 0.00024) * 0.00019 - 0.00018 * np.exp(-(e_ / 0.00066) ** 2)
            return h + 0.00026 * np.sin(2 * math.pi * L_ / 0.0150 + 3 * np.sin(L_ * 90)) * np.exp(-((s_ - 0.009) / 0.005) ** 2)      # puckers beside the seam
        hf = fine(arc, tl); e = 0.00018
        gu = (fine(arc + e, tl) - fine(arc - e, tl)) / (2 * e); gv = (fine(arc, tl + e) - fine(arc, tl - e)) / (2 * e)
        tu = du / np.maximum(np.linalg.norm(du, axis=1, keepdims=True), 1e-9); tv = dv / np.maximum(np.linalg.norm(dv, axis=1, keepdims=True), 1e-9)
        nn = n - tu * np.clip(gu, -1, 1)[:, None] - tv * np.clip(gv, -1, 1)[:, None]; nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        nt = to_tangent(nn.astype(F), n0.astype(F), Q, T, uvtri, tr)
        # cavity from the folds: how far the cloth lies inside its neighbourhood
        r = np.linalg.norm(out, axis=1); rb = 0; cnt = 0
        for da in (-0.045, -0.022, 0.022, 0.045):
            q = pt(uu_ + da, v_); rb = rb + np.linalg.norm(q - (W + np.outer((q - W) @ FORE, FORE)), axis=1); cnt += 1
        for db in (-0.030, -0.014, 0.014, 0.030):
            q = pt(uu_, np.clip(v_ + db, 0, 1)); rb = rb + np.linalg.norm(q - (W + np.outer((q - W) @ FORE, FORE)), axis=1); cnt += 1
        cav = (rb / cnt - r); ao = 1 - 0.75 * smoothstep(0.0000, 0.0048, cav); ridge = smoothstep(0.0006, 0.0040, -cav)
        te_ = turn_edge(uu_); ao = ao * (1 - 0.55 * np.exp(-(np.clip(tl - te_, 0, 1) / 0.0020) ** 1.0) * (tl > te_))
        # colour: the glove's dark blue grey, a little paler on the ridges
        pf = p.astype(F); big = fbm(pf, 1 / 0.045, 4, 41); mid = fbm(pf, 1 / 0.010, 4, 43); fineN = fbm(pf, 1 / 0.0016, 2, 47)
        back = tl < te_
        col = np.where(back[:, None], np.array((0.0420, 0.0500, 0.0545), F)[None], np.array((0.0345, 0.0412, 0.0440), F)[None]) * (0.84 + 0.26 * big + 0.16 * (mid - 0.5) + 0.08 * (fineN - 0.5))[:, None]
        col = col * ((0.76 + 0.36 * hand.weave_twill(arc, tl)) * (0.88 + 0.12 * scan('Fabric066', 'lum', arc, tl, 0.060)))[:, None]
        worn = ridge * 0.7 + 0.9 * np.exp(-((tl - te_ + 0.0012) / 0.0010) ** 2) + 0.8 * smoothstep(0.004, 0.0, tl)
        col = col + np.array((0.0150, 0.0165, 0.0168), F)[None] * (worn * (0.3 + 0.9 * smoothstep(0.35, 0.65, mid)))[:, None]
        s_ = np.abs(((uu_ - 0.02 + 0.5) % 1.0) - 0.5) * CIRC
        st_ = np.maximum(np.maximum(stitch(np.abs(tl - te_ + 0.0050), arc, 0.0030, 0.00026), stitch(np.abs(tl - te_ + 0.0074), arc, 0.0030, 0.00026)), stitch(np.abs(s_ - 0.0030), tl, 0.0030, 0.00026))
        col = col * (1 - st_[:, None]) + np.array((0.125, 0.140, 0.145), F)[None] * st_[:, None]
        dirt = smoothstep(0.50, 0.80, big * 0.6 + mid * 0.45) * 0.10; col = col * (1 - dirt[:, None]) + np.array((0.105, 0.096, 0.080), F)[None] * dirt[:, None]
        lin = vimg[s] < 0.045; col[lin] = np.array((0.022, 0.026, 0.028), F); ao = np.where(lin, 0.45, ao)          # lining
        alb[s] = col * (0.55 + 0.45 * ao)[:, None]; nor[s] = np.where(lin[:, None], np.array([0, 0, 1.0]), nt); orm[s] = np.stack([ao, np.clip(0.90 - 0.05 * ridge - 0.05 * mid + 0.05 * (fineN - 0.5), 0.5, 1), np.zeros_like(ao)], 1)
    save_img('sleeve_color', srgb(alb).reshape(S, S, 3), 86); save_img('sleeve_normal', nor.reshape(S, S, 3) * 0.5 + 0.5, 88); save_img('sleeve_orm', np.clip(orm, 0, 1).reshape(S, S, 3), 82, S // 2)
