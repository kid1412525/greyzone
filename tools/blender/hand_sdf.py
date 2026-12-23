# GREYZONE first-person hand: the shape, as a signed distance function (numpy only, no bpy).
#
# Canonical RIGHT hand, three.js axes, metres: fingers toward -Z, palm facing -X, thumb side +Y, forearm toward +Z.
# Rest pose = relaxed half-open hand (every joint bent ~20-30 deg, fingers spread so nothing touches): the pose the
# mesh is built, unwrapped, baked and skinned in. hand.py meshes it, hand_tex.py paints it, src/arm-rig.js poses it.
#
# Proportions: adult male hand (phalanx lengths 45/26/23 … mm, PIP breadth ~20 mm) plus ~1 mm of glove.
import math
import numpy as np

F = np.float32


def V(*a):
    return np.array(a, F)


def nrm(v):
    v = np.asarray(v, F)
    return v / np.linalg.norm(v)


def rot_axis(v, axis, a):
    """Rodrigues rotation of v about unit axis by a radians."""
    axis = nrm(axis); v = np.asarray(v, F)
    return (v * math.cos(a) + np.cross(axis, v) * math.sin(a) + axis * float(np.dot(axis, v)) * (1 - math.cos(a))).astype(F)


# ------------------------------------------------------------------ skeleton (rest pose)
WRIST = V(0.0, -0.002, 0.006)
FORE = nrm((0.0, -0.10, 1.0))                 # forearm direction from the wrist
ELBOW_L = 0.28
NAMES = ('index', 'middle', 'ring', 'pinky')
MCP = {'index': V(0.0045, 0.0285, -0.0865), 'middle': V(0.0076, 0.0072, -0.0905), 'ring': V(0.0056, -0.0146, -0.0862), 'pinky': V(0.0004, -0.0346, -0.0775)}
CARP = {'index': V(0.0020, 0.0165, -0.0100), 'middle': V(0.0034, 0.0048, -0.0080), 'ring': V(0.0022, -0.0080, -0.0080), 'pinky': V(-0.0004, -0.0195, -0.0100)}
LEN = {'index': (0.0455, 0.0262, 0.0236), 'middle': (0.0500, 0.0302, 0.0246), 'ring': (0.0465, 0.0288, 0.0244), 'pinky': (0.0365, 0.0215, 0.0222)}
# glove-on radii at: MCP, PIP, DIP, fingertip centre
RAD = {'index': (0.0122, 0.0111, 0.0101, 0.0088), 'middle': (0.0124, 0.0113, 0.0103, 0.0090), 'ring': (0.0117, 0.0107, 0.0097, 0.0085), 'pinky': (0.0104, 0.0094, 0.0085, 0.0076)}
REST = {'index': (0.36, 0.44, 0.26), 'middle': (0.38, 0.48, 0.28), 'ring': (0.42, 0.50, 0.30), 'pinky': (0.46, 0.50, 0.30)}
SPREAD = {'index': 0.17, 'middle': 0.02, 'ring': -0.13, 'pinky': -0.30}   # + = toward the thumb side

DORSAL = V(1, 0, 0)


def finger_frames():
    """name -> list of (origin, direction, dorsal, side, length) for the three phalanges."""
    out = {}
    for n in NAMES:
        d = rot_axis(V(0, 0, -1), V(1, 0, 0), -SPREAD[n])       # spread in the palm plane (about the dorsal axis)
        if SPREAD[n] and np.sign(d[1]) != np.sign(SPREAD[n]):
            d = V(d[0], -d[1], d[2])
        side = nrm(np.cross(d, DORSAL))                         # flexion axis
        nn = DORSAL.copy()
        p = MCP[n].copy(); fr = []
        for L, a in zip(LEN[n], REST[n]):
            # flex toward the palm (-X)
            d2 = rot_axis(d, side, a)
            if np.dot(d2, DORSAL) > np.dot(d, DORSAL):
                a = -a; d2 = rot_axis(d, side, a)
            nn = rot_axis(nn, side, a); d = d2
            fr.append((p.copy(), d.copy(), nn.copy(), side.copy(), L))
            p = p + d * L
        out[n] = fr
    return out


# thumb: carpometacarpal, then proximal and distal phalanx. n = nail side.
T_CMC = V(-0.0050, 0.0225, -0.0150)
T_LEN = (0.0455, 0.0350, 0.0290)
T_RAD = (0.0150, 0.0130, 0.0122, 0.0100)     # CMC, MCP, IP, tip centre


def thumb_frames():
    d = nrm((-0.40, 0.56, -0.72))
    n = V(-0.55, 0.62, 0.0); n = nrm(n - d * float(np.dot(n, d)))
    s = nrm(np.cross(d, n))
    p = T_CMC.copy(); fr = []
    for L, a in zip(T_LEN, (0.0, 0.26, 0.20)):
        # flex: tip moves away from the nail side
        d2 = rot_axis(d, s, a)
        if np.dot(d2, n) > np.dot(d, n) and a:
            a = -a; d2 = rot_axis(d, s, a)
        n = rot_axis(n, s, a); d = d2
        fr.append((p.copy(), d.copy(), n.copy(), s.copy(), L))
        p = p + d * L
    return fr


FR = finger_frames()
FR['thumb'] = thumb_frames()
RADS = {**RAD, 'thumb': T_RAD}


# ------------------------------------------------------------------ SDF primitives (vectorised over points P: (N, 3))
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0.0) / k
    return np.minimum(a, b) - h * h * h * k * (1 / 6.0)


def smax(a, b, k):
    return -smin(-a, -b, k)


def dot(a, b):
    return np.einsum('ij,ij->i', a, b)


def round_cone(P, a, b, r1, r2):
    ba = b - a; l2 = float(np.dot(ba, ba)); rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1.0 / l2
    pa = P - a; y = pa @ ba; z = y - l2
    x = pa * l2 - ba[None, :] * y[:, None]; x2 = np.einsum('ij,ij->i', x, x)
    y2 = y * y * l2; z2 = z * z * l2
    k = np.sign(rr) * rr * rr * x2
    d = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
    c1 = np.sign(z) * a2 * z2 > k; c2 = np.sign(y) * a2 * y2 < k
    d = np.where(c1, np.sqrt(np.maximum(x2 + z2, 0)) * il2 - r2, np.where(c2, np.sqrt(np.maximum(x2 + y2, 0)) * il2 - r1, d))
    return d.astype(F)


def ellipsoid(P, c, axes, R=None):
    """axes = half sizes, R = 3x3 matrix whose rows are the ellipsoid's local axes (None = world)."""
    q = P - c
    if R is not None:
        q = q @ np.asarray(R, F).T
    ax = np.asarray(axes, F)
    k0 = np.linalg.norm(q / ax, axis=1); k1 = np.linalg.norm(q / (ax * ax), axis=1)
    return (k0 * (k0 - 1.0) / np.maximum(k1, 1e-6)).astype(F)


def local(P, fr):
    """Coordinates in a phalanx frame: along, dorsal, side."""
    o, d, n, s, _ = fr
    q = P - o
    return q @ d, q @ n, q @ s


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ the bare glove
def flat_cone(P, fr, r1, r2, squash=1.07, bulge=0.0):
    """Phalanx: round cone slightly wider than thick."""
    o, d, n, s, L = fr
    q = P - o
    h = q @ n
    Q = P + n[None, :] * (h * (squash - 1.0))[:, None]        # squeeze along the dorsal axis
    return round_cone(Q, o, o + d * L, r1, r2)


def finger_sdf(P, name):
    fr, R = FR[name], RADS[name]
    thumb = name == 'thumb'
    a, b, c = fr
    d = flat_cone(P, a, R[0], R[1], 1.05)
    # slimmer between the joints: waist by subtracting a hair in the middle of each phalanx (joints read as joints)
    d2 = flat_cone(P, b, R[1], R[2], 1.08)
    o, dr, n, s, L = c
    tip = (o, dr, n, s, L - R[3])
    d3 = flat_cone(P, tip, R[2], R[3], 1.12)
    d = smin(d, d2, 0.0060); d = smin(d, d3, 0.0055)
    for i, f in enumerate(fr):
        t, h, sd = local(P, f)
        L = f[4]; u = t / L
        w = np.clip(u * (1 - u) * 4, 0, 1) * ((u > 0) & (u < 1))
        waist = (0.0004 if i == 0 else 0.0002 if i == 1 else 0.0) * w
        side_w = np.clip(np.abs(sd) / np.maximum(np.sqrt(sd * sd + h * h), 1e-5), 0, 1)
        d = d + waist * (0.35 + 0.65 * side_w) * smoothstep(0.018, 0.012, np.sqrt(sd * sd + h * h))
        # palmar pads (the flesh / padding bulges between the flexion creases)
        rm = 0.5 * (R[i] + R[i + 1])
        Rl = np.stack([f[1], f[2], f[3]])
        if not (thumb and i == 0):
            pad = ellipsoid(P, f[0] + f[1] * (L * (0.50 if i < 2 else 0.44)) - f[2] * (rm * 0.36), (L * (0.52 if i < 2 else 0.52), rm * 0.70, rm * 0.88), Rl)
            d = smin(d, pad, 0.0060)
    # knuckle widening on the back of the PIP / IP joint
    for k in ((1, 2) if not thumb else (1, 2)):
        o, dr, n, s, L = fr[k]
        r = R[k]
        d = smin(d, ellipsoid(P, o + n * (r * 0.10), (r * 1.25, r * 0.92, r * 0.985), np.stack([dr, n, s])), 0.0050)
    return d


def palm_sdf(P):
    d = None
    for i, n in enumerate(NAMES):
        m = MCP[n]; r1 = RAD[n][0]
        c = round_cone(P + DORSAL[None, :] * ((P[:, 0] - m[0]) * 0.02)[:, None], CARP[n], m, 0.0128, r1 * 0.985)
        d = c if d is None else smin(d, c, 0.0125)
    # carpal block / heel of the hand
    d = smin(d, ellipsoid(P, V(-0.0068, -0.0015, -0.0110), (0.0150, 0.0285, 0.0320)), 0.012)
    # thenar eminence (muscle belly at the base of the thumb) and hypothenar (outer edge)
    f = FR['thumb'][0]
    Rt = np.stack([f[1], f[2], f[3]])
    d = smin(d, ellipsoid(P, V(-0.0135, 0.0205, -0.0330), (0.0290, 0.0160, 0.0150), np.stack([nrm((-0.16, 0.42, -0.90)), nrm((-0.80, 0.50, 0.37)), nrm((0.6, 0.78, 0.26))])), 0.011)
    d = smin(d, ellipsoid(P, V(-0.0098, -0.0262, -0.0340), (0.0122, 0.0140, 0.0360)), 0.016)
    # pads under the finger roots
    d = smin(d, ellipsoid(P, V(-0.0040, -0.0030, -0.0770), (0.0105, 0.0370, 0.0095)), 0.010)
    # hollow of the palm
    hollow = ellipsoid(P, V(-0.0290, -0.0010, -0.0510), (0.0120, 0.0190, 0.0280))
    d = smax(d, -hollow, 0.020)
    return d


def wrist_sdf(P):
    """Elliptic wrist + glove cuff, narrowest just behind the heel of the hand."""
    q = P - WRIST
    t = q @ FORE
    side = nrm(np.cross(FORE, DORSAL)); up = nrm(np.cross(side, FORE))     # side ~ +-Y, up ~ +X
    y = q @ side; x = q @ up
    pr = np.interp(t, [-0.03, -0.012, 0.004, 0.016, 0.034, 0.046, 0.052], [0.0180, 0.0262, 0.0268, 0.0274, 0.0292, 0.0300, 0.0300]).astype(F)   # half breadth
    px = np.interp(t, [-0.03, -0.012, 0.004, 0.016, 0.034, 0.046, 0.052], [0.0090, 0.0172, 0.0188, 0.0198, 0.0222, 0.0232, 0.0232]).astype(F)   # half thickness
    k0 = np.sqrt((y / pr) ** 2 + (x / px) ** 2); k1 = np.sqrt((y / (pr * pr)) ** 2 + (x / (px * px)) ** 2)
    d = k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    d = smax(d, np.abs(t - 0.011) - 0.041, 0.004)                          # ends: hidden in the palm / open cuff
    return d.astype(F), t, y, x


CUFF_END = 0.052


def folds(P, d, tw):
    """Displacement (m, + = groove) of the soft shell: bunching at the wrist, creases at the finger roots and joints."""
    near = np.abs(d) < 0.006
    out = np.zeros(len(P), F)
    if not near.any():
        return out
    Q = P[near]; t = tw[near]
    ang = np.arctan2(Q[:, 1] - WRIST[1], Q[:, 0])
    # wrist: three or four uneven rings, broken up around the arm
    w = smoothstep(-0.026, -0.012, t) * smoothstep(0.012, 0.004, t)
    ph = t / 0.0068 + 0.42 * np.sin(2 * ang + 0.7) + 0.24 * np.sin(5 * ang + 2.1)
    amp = 0.55 + 0.45 * np.sin(3 * ang + 1.3 + 90 * t)
    f = w * (0.00062 * np.sin(2 * math.pi * ph) * np.clip(amp, 0.12, 1))
    # thumb root / web: folds fanning out from the crook between thumb and index
    c = V(-0.0010, 0.0330, -0.0560); q = Q - c; r = np.linalg.norm(q, axis=1)
    a2 = np.arctan2(q[:, 1], q[:, 2])
    w2 = smoothstep(0.030, 0.010, r) * smoothstep(0.002, 0.007, r)
    f += w2 * 0.00042 * np.sin(a2 * 9.0 + 26 * q[:, 0] / 0.02)
    # flexion creases on the palm side of every joint, stretch lines on the back of the PIP
    for n in list(NAMES) + ['thumb']:
        fr = FR[n]; R = RADS[n]
        for k in (0, 1, 2):
            if n == 'thumb' and k == 0:
                continue
            o, dr, nn, s2, L = fr[k]
            axm = nrm(dr + (fr[k - 1][1] if k else V(0, 0, -1))); nm = nrm(nn + (fr[k - 1][2] if k else DORSAL)); r0 = R[k]
            q = Q - o; u = q @ axm; h = q @ nm; v = q @ s2
            nearj = (np.abs(u) < 0.011) & (np.sqrt(h * h + v * v) < r0 * 1.7)
            if not nearj.any():
                continue
            u = u[nearj]; h = h[nearj]; v = v[nearj]
            pal = smoothstep(0.1, 0.75, -h / r0); dor = smoothstep(0.35, 0.85, h / r0)
            bow = 0.10 * v * v / r0
            g = np.zeros(len(u), F)
            for off, am, wd in ((-0.0034, 0.7, 0.0008), (0.0, 1.0, 0.0009), (0.0033, 0.65, 0.0008)):
                g += am * np.exp(-((u + bow - off) / wd) ** 2)
            g2 = np.zeros(len(u), F)
            for off, am in ((-0.0040, 0.6), (-0.0013, 1.0), (0.0013, 1.0), (0.0040, 0.6)):
                g2 += am * np.exp(-((u - bow * 1.6 - off) / 0.0007) ** 2)
            tmp = np.zeros(len(Q), F); tmp[nearj] = pal * g * (0.00055 if k else 0.00040) + (dor * g2 * 0.00022 if k == 1 else 0)
            f += tmp
    out[near] = f * smoothstep(0.006, 0.002, np.abs(d[near]))
    return out


def bare_sdf(P):
    """Glove without guards / straps. Returns d plus the per-digit distances (index, middle, ring, pinky, thumb)."""
    dp = palm_sdf(P)
    dw, tw, _, _ = wrist_sdf(P)
    dp = smin(dp, dw, 0.014)
    dig = {}
    # web between thumb and index: a skin fold, thick near the palm
    web = round_cone(P, V(-0.0020, 0.0270, -0.0450), V(-0.0085, 0.0400, -0.0520), 0.0105, 0.0068)
    dpw = smin(dp, web, 0.014)
    for n in NAMES:
        f = finger_sdf(P, n)
        dig[n] = f
    th = finger_sdf(P, 'thumb')
    dig['thumb'] = th
    # webs between neighbouring fingers (crotch at ~35 % of the first phalanx)
    webs = {n: None for n in NAMES}
    for a, b in zip(NAMES, NAMES[1:]):
        fa, fb = FR[a][0], FR[b][0]
        pa = fa[0] + fa[1] * (fa[4] * 0.30) - fa[2] * 0.0022; pb = fb[0] + fb[1] * (fb[4] * 0.33) - fb[2] * 0.0022
        w = round_cone(P, pa, pb, 0.0066, 0.0062)
        webs[a] = w if webs[a] is None else np.minimum(webs[a], w)
        webs[b] = w if webs[b] is None else np.minimum(webs[b], w)
    d = None
    for n in NAMES:
        g = smin(dig[n], webs[n], 0.0060)
        g = smin(dp, g, 0.0085)
        d = g if d is None else np.minimum(d, g)
    d = np.minimum(d, smin(dpw, th, 0.0120))
    return d + folds(P, d, tw), dig, tw


# ------------------------------------------------------------------ glove hardware: moulded guards, strap, cuff hem
def box2(u, v, hu, hv, r):
    """Rounded rectangle in two surface coordinates."""
    qx = np.abs(u) - (hu - r); qy = np.abs(v) - (hv - r)
    return np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2) + np.minimum(np.maximum(qx, qy), 0) - r


def guard_blocks():
    """The moulded rubber guard: columns of chevron blocks down the fingers and over the knuckles.
    Each: (origin, along, side, dorsal, half length, half width, height, chevron, bevel, digit)."""
    out = []
    for n in NAMES:
        fr = FR[n]; R = RAD[n]
        wmul = {'index': 0.86, 'middle': 1.0, 'ring': 1.0, 'pinky': 0.96}[n]
        # phalanx blocks (index: only the first phalanx, the trigger finger stays slim)
        plan = {0: [0.30, 0.47, 0.64, 0.80], 1: [0.24, 0.47, 0.70], 2: [0.26, 0.50]}
        if n == 'index':
            plan = {0: [0.34, 0.53, 0.72]}
        if n == 'pinky':
            plan = {0: [0.34, 0.56, 0.77], 1: [0.30, 0.62], 2: [0.36]}
        for i, us in plan.items():
            o, d, nn, s, L = fr[i]
            r = 0.5 * (R[i] + R[i + 1])
            step = (us[1] - us[0]) * L if len(us) > 1 else 0.0062
            for k, u in enumerate(us):
                hl = step * 0.40
                h = (0.0021, 0.0019, 0.0016)[i] * (0.82 if (k == 0 and i == 0) else 1.0)
                out.append((o + d * (u * L), d, s, nn, hl, r * (0.74 - 0.05 * i) * wmul, h, 0.30, 0.0007, n))
        # knuckle cap + two shrinking blocks running back over the hand
        m = MCP[n]
        back = nrm(CARP[n] - m); back = nrm(back - DORSAL * float(np.dot(back, DORSAL)))
        sd = nrm(np.cross(back, DORSAL))
        # tilt the cap's axis half way between the hand and the finger so it sits square on the bent knuckle
        fd = -fr[0][1]
        ax = nrm(back + fd); nn = nrm(DORSAL + fr[0][2]); s2 = nrm(np.cross(ax, nn)); nn = nrm(np.cross(s2, ax))
        cw = {'index': 0.0088, 'middle': 0.0092, 'ring': 0.0088, 'pinky': 0.0080}[n]
        out.append((m + ax * 0.0006, ax, s2, nn, 0.0068, cw, 0.0031, 0.10, 0.0014, n))
        for k, (dist, hl, w, h) in enumerate(((0.0118, 0.0033, 0.92, 0.0024), (0.0200, 0.0031, 0.80, 0.0020), (0.0277, 0.0028, 0.64, 0.0016))):
            out.append((m + back * dist, back, sd, DORSAL, hl, cw * w, h, -0.32, 0.0008, n))
    # thumb: three blocks on the first phalanx, one on the metacarpal
    fr = FR['thumb']
    for i, us in ((1, (0.24, 0.46, 0.68)), (0, (0.80,))):
        o, d, nn, s, L = fr[i]
        for u in us:
            out.append((o + d * (u * L), d, s, nn, 0.0031, 0.0080 if i else 0.0086, 0.0019, 0.28, 0.0007, 'thumb'))
    return out


BLOCKS = guard_blocks()


def strap_coords(P):
    q = P - WRIST
    t = q @ FORE
    side = nrm(np.cross(FORE, DORSAL)); up = nrm(np.cross(side, FORE))
    y = q @ side; x = q @ up
    ang = np.arctan2(y, x)       # 0 = back of the wrist, +-pi = palm side
    return t, ang, x, y


STRAP_T = 0.0235        # strap centre along the forearm
STRAP_W = 0.0125        # half width


def full_sdf(P, parts=False):
    """Everything. parts=True also returns the component distances (for masks)."""
    base, dig, tw = bare_sdf(P)
    d = base
    # which digit owns the point (guards must not climb onto a neighbour)
    names = list(NAMES) + ['thumb']
    D = np.stack([dig[n] for n in names]); own = np.argmin(D, axis=0)
    guard = np.full(len(P), 1.0, F); plate = np.full(len(P), 1.0, F)
    for (o, ax, s, n, hl, hw, h, chev, bev, name) in BLOCKS:
        q = P - o
        u = q @ ax; v = q @ s; w = q @ n
        near = (np.abs(u) < 0.02) & (np.abs(v) < 0.02) & (w > -0.004)
        if not near.any():
            continue
        reg = box2(u + chev * np.abs(v), v, hl, hw, min(0.0016, hl * 0.6))
        reg = np.maximum(reg, -(w + 0.002))
        g = smax(base - h, reg, bev)
        ok = (own == names.index(name)) | (base < dig[name] - 0.0004)
        g = np.where(near & ok, g, 1.0)
        guard = np.minimum(guard, g)
        # low carrier strip under the blocks so they read as one moulded part
        reg2 = box2(u, v, hl + 0.0022, hw + 0.0007, 0.0022); reg2 = np.maximum(reg2, -(w + 0.002))
        p2 = smax(base - 0.0008, reg2, 0.0005)
        plate = np.minimum(plate, np.where(near & ok, p2, 1.0))
    # bridge plate linking the four knuckle columns
    m0, m1, m2, m3 = (MCP[n] for n in NAMES)
    yy = np.array([m3[1], m2[1], m1[1], m0[1]], F); zz = np.array([m3[2], m2[2], m1[2], m0[2]], F)
    arc = np.interp(P[:, 1], yy, zz).astype(F)
    v = P[:, 2] - arc
    br = box2(v - 0.0095, P[:, 1] + 0.0030, 0.0088, 0.0372, 0.0060); br = np.maximum(br, -(P[:, 0] - 0.006))
    plate = np.minimum(plate, smax(base - 0.0010, br, 0.0006))
    d = np.minimum(d, plate); d = smin(d, guard, 0.0004)
    # wrist strap (hook-and-loop band) + its rounded end lying on the back of the wrist + moulded pull tab
    t, ang, x, y = strap_coords(P)
    band = np.abs(t - STRAP_T) - STRAP_W
    dw, *_ = wrist_sdf(P)
    strap = smax(dw - 0.0019, band, 0.0009)
    rr = 0.026
    tabend = box2(t - STRAP_T, (ang - 0.42) * rr, STRAP_W - 0.0004, 0.0215, 0.0065)
    strap2 = smax(dw - 0.0036, np.maximum(tabend, -x), 0.0010)
    tab = smax(dw - 0.0050, np.maximum(box2(t - STRAP_T, (ang - 0.88) * rr, STRAP_W - 0.0030, 0.0080, 0.0030), -x + 0.002), 0.0010)
    ribs = np.minimum(np.minimum(np.abs((ang - 0.88) * rr) - 0.0009, np.abs((ang - 0.88) * rr - 0.0040) - 0.0009), np.abs((ang - 0.88) * rr + 0.0040) - 0.0009)
    tab = np.minimum(tab, smax(dw - 0.0057, np.maximum(ribs, np.abs(t - STRAP_T) - STRAP_W + 0.0050), 0.0006))
    d = np.minimum(d, strap); d = np.minimum(d, strap2); d = np.minimum(d, tab)
    # cuff hem: a rolled, bound edge
    hem = smax(dw - 0.0009, np.abs(t - 0.0478) - 0.0040, 0.0010)
    d = np.minimum(d, hem)
    if parts:
        return d, dict(base=base, plate=plate, guard=guard, strap=strap, strap2=strap2, tab=tab, hem=hem, dig=D, own=own, t=t, ang=ang)
    return d
