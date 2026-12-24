"""Jacket sleeve for the first-person arm (called by hand.py, stage 'sleeve').
A cloth tube is pushed up a forearm and twisted a little (cloth simulation), which gives real folds; everything else
(cuff band, hook-and-loop tab, hems, felled seam, weave, wear) is painted from the tube's own coordinates:
u = around (0..1, 0.5 = back of the wrist), v = along (0 = cuff opening, 1 = elbow end)."""
import os, math, time
import numpy as np
import bpy
import hand
from hand import scan, ELBOW, F, V, nrm, WRIST, FORE, DORSAL, BUILD, OUT, BONES, log, fbm, noise3, stitch, smoothstep, srgb, save_img, to_tangent

T0, T1 = 0.0285, 0.56             # along the arm (m from the wrist): cuff opening … above the elbow (ELBOW)
CUFF = 0.052                      # length of the cuff band
NU, NV = 112, 232                 # simulated tube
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


CIRC = 0.215


def tab_fields(u, t):
    """Hook-and-loop cuff tab: a strap across the back of the wrist with a clipped end."""
    a = (u - 0.5) * CIRC; b = t - 0.0265
    hw = 0.0125; e = np.maximum(np.abs(b) - hw, np.maximum(a - 0.036, -0.047 - a)); e = np.maximum(e, (a - 0.036 + np.abs(b) - hw + 0.007) * 0.7071)
    return a, b, e


# The folds of a worn sleeve, placed one by one; no two alike and nothing repeats: cloth gathered behind the cuff, two or three long
# shallow pulls of the twist along the forearm (which is otherwise flat), and the fan in the crook of the elbow (u ~ 0, the palm side).
# (u, t of the middle, half length in turns, slant m / turn, bow m / turn^2, depth mm, half width mm)
FOLDS = ((0.93, 0.066, 0.30, 0.030, 0.10, 2.2, 3.2), (0.15, 0.079, 0.23, -0.055, -0.12, 1.8, 3.6), (0.62, 0.071, 0.25, -0.040, 0.08, 1.6, 3.0), (0.83, 0.093, 0.16, 0.085, 0.0, 1.4, 3.9),
         (0.40, 0.091, 0.21, 0.050, -0.10, 1.6, 4.0), (0.05, 0.110, 0.12, 0.11, 0.0, 0.9, 4.6),
         (0.90, 0.146, 0.25, 0.27, 0.0, 0.9, 7.6), (0.30, 0.170, 0.24, -0.24, 0.0, 0.9, 7.0), (0.52, 0.212, 0.15, 0.20, 0.0, 0.7, 6.5),
         (0.98, 0.284, 0.24, 0.010, 0.25, 3.5, 4.6), (0.95, 0.261, 0.19, -0.060, 0.15, 2.7, 4.2), (0.03, 0.305, 0.21, 0.075, 0.20, 2.7, 4.7), (0.89, 0.240, 0.14, -0.13, 0.05, 1.6, 4.7),
         (0.10, 0.243, 0.12, 0.12, 0.10, 1.4, 4.0), (0.06, 0.330, 0.17, 0.13, 0.0, 1.7, 5.3), (0.86, 0.323, 0.16, -0.10, 0.0, 1.5, 5.0), (0.50, 0.292, 0.13, 0.05, 0.0, 0.8, 6.0))


def folds(u, t):
    """Sharp valleys with a soft roll on either side (m)."""
    h = np.zeros(np.broadcast(u, t).shape); wob = 0.0016 * np.sin(2 * math.pi * u * 3 + 40 * t) + 0.0010 * np.sin(2 * math.pi * u * 7 - 23 * t + 1.0)
    for u0, t0, hl, sl, bow, dp, wd in FOLDS:
        d = ((u - u0 + 0.5) % 1.0) - 0.5; env = smoothstep(1.0, 0.30, np.abs(d) / hl)
        s = (t - t0 - sl * d - bow * d * d - wob) / (wd * 0.001 * (0.75 + 0.5 * env))
        h = h + 0.001 * dp * env * (0.62 * np.exp(-((s - 1.75) / 1.30) ** 2) + 0.42 * np.exp(-((s + 1.85) / 1.40) ** 2) - np.exp(-s * s))
    return h


def pocket_fields(u, t):
    """A flat pen pocket on the outside of the forearm and its flap: rounded boxes (signed distances)."""
    a = (((u - 0.69 + 0.5) % 1.0) - 0.5) * CIRC; b = t - 0.176

    def box(a_, b_, ha, hb, r):
        x, y = np.abs(a_) - ha + r, np.abs(b_) - hb + r
        return np.hypot(np.maximum(x, 0), np.maximum(y, 0)) + np.minimum(np.maximum(x, y), 0) - r
    return a, b, box(a, b, 0.0270, 0.0440, 0.0050), box(a, b + 0.0330, 0.0282, 0.0125, 0.0045)


def relief(u, t):
    h = 0.0011 * smoothstep(CUFF + 0.0010, CUFF - 0.0006, t)                                   # doubled cuff band
    a, b, e = tab_fields(u, t)
    h = h + 0.0021 * smoothstep(0.0006, -0.0005, e)
    h = h + 0.0006 * np.exp(-((t - 0.0022) / 0.0017) ** 2)                                     # rolled edge
    s = np.abs(((u - 0.02 + 0.5) % 1.0) - 0.5) * CIRC                                             # felled seam along the underside
    h = h + 0.0007 * smoothstep(0.0052, 0.0044, s) * smoothstep(CUFF - 0.002, CUFF + 0.004, t)
    _a, _b, e1, e2 = pocket_fields(u, t); h = h + 0.0010 * smoothstep(0.0006, -0.0006, e1) + 0.0010 * smoothstep(0.0006, -0.0006, e2)
    return h + folds(u, t) * (1 - 0.6 * smoothstep(0.012, 0.004, s)) * (1 - 0.55 * smoothstep(0.004, -0.004, e1))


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
    tz = G[..., 2].mean(1); k = (0.10 + 0.22 * smoothstep(0.115, 0.085, tz) + 0.30 * smoothstep(0.215, 0.265, tz))[:, None, None]; k[:n0] = 1; G = L0 + (G - L0) * k
    seg = np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1); cum = np.concatenate([[0], np.cumsum(seg)]); vv = np.linspace(0, 1, len(cum))

    def arcs(v):
        return np.interp(v, vv, cum)
    total = cum[-1]; gs, gi = [0.0, 0.20, total], [0.0, 0.56, 1.0]             # image rows: the 20 cm next to the hand get 56 %
    # ---- game mesh: denser rings in the cuff
    nu = 44; vr = np.concatenate([np.interp(np.array([0, 0.0012, 0.0045, 0.0128, 0.0146, 0.0265, 0.0385, 0.0402, CUFF - 0.0008, CUFF + 0.0012]), cum, vv), np.linspace(np.interp(CUFF + 0.006, cum, vv), np.interp(0.24, cum, vv), 44), np.linspace(np.interp(0.24, cum, vv), 1, 38)[1:]])
    uu = np.linspace(0, 1, nu + 1); U, VV = np.meshgrid(uu, vr); P = surface(G, U.ravel(), VV.ravel(), arcs)
    nr = len(vr)
    # lip: the opening turns inward so the edge has thickness
    lip = []
    for k, (sc_, dz) in enumerate(((0.955, 0.0010), (0.93, 0.0200))):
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
            U_ = A / CIRC; h = 0.000024 * (np.sin(2 * math.pi * (A + L_) / 0.00094) * 0.5 + 0.5)                 # twill
            h = h + 0.000028 * np.clip(scan('Fabric066', 'disp', A, L_, 0.1075), -2.5, 2.5)                      # photographed weave (two tiles round the arm)
            ga = np.abs((A / 0.0043) % 1 - 0.5) * 0.0043; gl = np.abs((L_ / 0.0043) % 1 - 0.5) * 0.0043
            h = h + 0.000042 * np.exp(-(np.minimum(0.00215 - ga, 0.00215 - gl) / 0.00026) ** 2)                      # ripstop
            for r0 in (0.0052, CUFF - 0.0032, CUFF + 0.0040):
                e_ = np.abs(L_ - r0); h = h + stitch(e_, A, 0.0032, 0.00045) * 0.00026 - 0.00016 * np.exp(-(e_ / 0.0009) ** 2)
            s_ = np.abs(((U_ - 0.02 + 0.5) % 1.0) - 0.5) * CIRC; m_ = smoothstep(CUFF, CUFF + 0.006, L_)
            e_ = np.minimum(np.abs(s_ - 0.0035), 9); h = h + m_ * (stitch(e_, L_, 0.0032, 0.00045) * 0.00026 - 0.00014 * np.exp(-(e_ / 0.0009) ** 2))
            pk = 0.00035 * np.sin(2 * math.pi * L_ / 0.0145 + 3 * np.sin(L_ * 90)) * np.exp(-((s_ - 0.008) / 0.004) ** 2) * m_; h = h + pk      # puckers beside the seam
            a_, b_, e2 = tab_fields(U_, L_); q_ = np.abs(e2 + 0.0024); h = h + (e2 < 0.0004) * (stitch(q_, np.where(np.abs(b_) > 0.0085, a_, b_), 0.0032, 0.00045) * 0.00026 - 0.00012 * np.exp(-(q_ / 0.0008) ** 2))
            _, _, p1, p2 = pocket_fields(U_, L_)
            for q_, along in ((np.where(p2 > 0.0008, np.abs(p1 + 0.0022), 9), A + L_), (np.abs(p2 + 0.0022), A + L_)):
                h = h + stitch(q_, along, 0.0032, 0.00045) * 0.00024 - 0.00012 * np.exp(-(q_ / 0.0008) ** 2)
            return h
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
        a_, b_, e2 = tab_fields(uu_, tl); intab = e2 < 0; ao = ao * (1 - 0.45 * np.exp(-(np.clip(e2, 0, 1) / 0.0014) ** 2) * (e2 > 0)) * (1 - 0.35 * np.exp(-(np.abs(tl - CUFF - 0.0012) / 0.0014) ** 2))
        # colour: washed olive-drab, paler on the ridges and edges, darker and dustier in the folds
        pf = p.astype(F); big = fbm(pf, 1 / 0.045, 4, 41); mid = fbm(pf, 1 / 0.010, 4, 43); fineN = fbm(pf, 1 / 0.0016, 2, 47)
        col = np.array((0.066, 0.071, 0.048), F)[None] * (0.74 + 0.42 * big + 0.16 * (mid - 0.5) + 0.12 * (fineN - 0.5))[:, None]
        col = col * ((0.88 + 0.20 * np.clip(hf / 0.00007, 0, 1)) * (0.42 + 0.58 * scan('Fabric066', 'lum', arc, tl, 0.1075)))[:, None]
        col = col + np.array((0.050, 0.052, 0.034), F)[None] * (ridge * 0.55 + smoothstep(0.004, 0.0, np.abs(tl - 0.0015)) * 0.5)[:, None] * (0.4 + 0.8 * mid)[:, None]
        col = np.where(intab[:, None], col * 0.80, col)
        st_ = np.zeros(len(col), F)
        for r0 in (0.0052, CUFF - 0.0032, CUFF + 0.0040):
            st_ = np.maximum(st_, stitch(np.abs(tl - r0), arc, 0.0032, 0.00042))
        s_ = np.abs(((uu_ - 0.02 + 0.5) % 1.0) - 0.5) * CIRC; st_ = np.maximum(st_, stitch(np.abs(s_ - 0.0035), tl, 0.0032, 0.00042) * (tl > CUFF + 0.004))
        q_ = np.abs(e2 + 0.0024); st_ = np.maximum(st_, stitch(q_, np.where(np.abs(b_) > 0.0085, a_, b_), 0.0032, 0.00042) * intab)
        _, _, p1, p2 = pocket_fields(uu_, tl)
        for q_ in (np.where(p2 > 0.0008, np.abs(p1 + 0.0022), 9), np.abs(p2 + 0.0022)):
            st_ = np.maximum(st_, stitch(q_, arc + tl, 0.0032, 0.00042))
        ao = ao * (1 - 0.40 * np.exp(-(np.clip(p1, 0, 1) / 0.0014) ** 2) * (p1 > 0) * (p2 > 0)) * (1 - 0.45 * np.exp(-(np.clip(p2, 0, 1) / 0.0014) ** 2) * (p2 > 0))
        col = col * (1 - 0.8 * st_[:, None]) + np.array((0.125, 0.128, 0.080), F)[None] * (0.8 * st_)[:, None]
        dirt = smoothstep(0.50, 0.80, big * 0.6 + mid * 0.45) * 0.35 + (1 - ao) * 0.12; col = col * (1 - dirt[:, None] * 0.6) + np.array((0.105, 0.085, 0.060), F)[None] * (dirt * 0.45)[:, None]
        lin = vimg[s] < 0.045; col[lin] = np.array((0.020, 0.021, 0.018), F); ao = np.where(lin, 0.45, ao)          # lining
        alb[s] = col * (0.55 + 0.45 * ao)[:, None]; nor[s] = np.where(lin[:, None], np.array([0, 0, 1.0]), nt); orm[s] = np.stack([ao, np.clip(0.90 - 0.10 * ridge + 0.05 * (fineN - 0.5), 0.5, 1), np.zeros_like(ao)], 1)
    save_img('sleeve_color', srgb(alb).reshape(S, S, 3), 86); save_img('sleeve_normal', nor.reshape(S, S, 3) * 0.5 + 0.5, 88); save_img('sleeve_orm', np.clip(orm, 0, 1).reshape(S, S, 3), 82, S // 2)
