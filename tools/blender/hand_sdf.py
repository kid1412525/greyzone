# GREYZONE first-person hand: the shape, as a signed distance function (numpy only, no bpy).
#
# Canonical RIGHT hand, three.js axes, metres: fingers toward -Z, palm facing -X, thumb side +Y, forearm toward +Z.
# Rest pose = relaxed half-open hand (every joint bent ~20-30 deg, fingers spread so nothing touches): the pose the
# mesh is built, unwrapped, baked and skinned in. hand.py meshes it, hand_tex.py paints it, src/arm-rig.js poses it.
#
# Proportions: adult male hand (Buryanov & Kotiuk's phalanx lengths for a large hand; the little finger ends level with the ring
# finger's last joint) plus ~1 mm of glove. Joints are the wide places, the phalanges between them are waisted.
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
LEN = {'index': (0.0432, 0.0246, 0.0222), 'middle': (0.0480, 0.0288, 0.0232), 'ring': (0.0442, 0.0274, 0.0230), 'pinky': (0.0342, 0.0194, 0.0200)}
# glove-on radii at: MCP, PIP, DIP, fingertip centre
RAD = {'index': (0.0122, 0.0105, 0.0090, 0.0072), 'middle': (0.0125, 0.0108, 0.0093, 0.0075), 'ring': (0.0118, 0.0100, 0.0085, 0.0068), 'pinky': (0.0102, 0.0084, 0.0072, 0.0059)}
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
T_LEN = (0.0455, 0.0325, 0.0268)
T_RAD = (0.0150, 0.0120, 0.0103, 0.0079)     # CMC, MCP, IP, tip centre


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
    """One digit. The glove is stretched over it: straight, tapering sides without waists or rings; only the inside of the joints is soft."""
    fr, R = FR[name], RADS[name]
    thumb = name == 'thumb'
    a, b, c = fr
    d = flat_cone(P, a, R[0], R[1], 1.05)
    d2 = flat_cone(P, b, R[1], R[2], 1.08)
    o, dr, n, s, L = c
    tip = (o, dr, n, s, L - R[3])
    d3 = flat_cone(P, tip, R[2], R[3], 1.14)
    d = smin(d, d2, 0.0026); d = smin(d, d3, 0.0024)
    for i, f in enumerate(fr):
        L = f[4]; rm = 0.5 * (R[i] + R[i + 1])
        Rl = np.stack([f[1], f[2], f[3]])
        if not (thumb and i == 0):      # palmar pads between the flexion creases
            pad = ellipsoid(P, f[0] + f[1] * (L * (0.50 if i < 2 else 0.44)) - f[2] * (rm * 0.33), (L * (0.54 if i < 2 else 0.52), rm * 0.70, rm * 0.90), Rl)
            d = smin(d, pad, 0.0050)
    # the joint itself: broad and flat under the cloth, hardly higher than the phalanges
    for k in (1, 2):
        o, dr, n, s, L = fr[k]
        r = R[k]
        d = smin(d, ellipsoid(P, o + n * (r * 0.04), (r * 1.25, r * 0.955, r * 0.985), np.stack([dr, n, s])), 0.0030)
    return d


def palm_sdf(P):
    d = None
    for i, n in enumerate(NAMES):
        m = MCP[n]; r1 = RAD[n][0]
        c = round_cone(P + DORSAL[None, :] * ((P[:, 0] - m[0]) * 0.02)[:, None], CARP[n], m, 0.0128, r1 * 0.985)
        d = c if d is None else smin(d, c, 0.0125)
    # heads of the metacarpals under cloth: low hills that run back into the tendons, shallow valleys between them
    for n, up in (('index', 0.26), ('middle', 0.32), ('ring', 0.27), ('pinky', 0.22)):
        m, r = MCP[n], RAD[n][0]; b = nrm(CARP[n] - m)
        d = smin(d, ellipsoid(P, m + V(r * up, 0, 0) + b * 0.0050, (r * 0.78, r * 0.88, r * 1.75)), 0.0090)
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


CUFF_T = np.array([-0.030, -0.012, 0.002, 0.012, 0.025, 0.040, 0.056, 0.070])
CUFF_B = np.array([0.0180, 0.0280, 0.0286, 0.0292, 0.0302, 0.0314, 0.0322, 0.0326])       # half breadth
CUFF_X = np.array([0.0090, 0.0180, 0.0196, 0.0208, 0.0226, 0.0244, 0.0256, 0.0262])       # half thickness


def cubic(x, X, Y):
    """Smooth curve through (X, Y) (monotone Hermite, no kinks to catch the light)."""
    h = np.diff(X); dl = np.diff(Y) / h; m = np.zeros(len(X))
    ok = dl[1:] * dl[:-1] > 0; w = h[1:] + 2 * h[:-1], 2 * h[1:] + h[:-1]
    m[1:-1][ok] = ((w[0] + w[1]) / (w[0] / np.where(dl[:-1] == 0, 1, dl[:-1]) + w[1] / np.where(dl[1:] == 0, 1, dl[1:])))[ok]; m[0] = dl[0]; m[-1] = dl[-1]
    x = np.clip(x, X[0], X[-1]); i = np.clip(np.searchsorted(X, x) - 1, 0, len(h) - 1); t = (x - X[i]) / h[i]; t2 = t * t; t3 = t2 * t
    return ((2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * Y[i + 1] + (t3 - t2) * h[i] * m[i + 1]).astype(F)


def wrist_sdf(P):
    """Elliptic wrist that flares into the cuff of the glove."""
    q = P - WRIST
    t = q @ FORE
    side = nrm(np.cross(FORE, DORSAL)); up = nrm(np.cross(side, FORE))     # side ~ +-Y, up ~ +X
    y = q @ side; x = q @ up
    pr = cubic(t, CUFF_T, CUFF_B); px = cubic(t, CUFF_T, CUFF_X)
    k0 = np.sqrt((y / pr) ** 2 + (x / px) ** 2); k1 = np.sqrt((y / (pr * pr)) ** 2 + (x / (px * px)) ** 2)
    d = k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    d = smax(d, np.abs(t - 0.020) - 0.050, 0.004)                          # ends: hidden in the palm / inside the sleeve
    return d.astype(F), t, y, x


CUFF_END = 0.070


def folds(P, d, tw):
    """Displacement (m, + = groove) of the soft shell: bunching at the wrist, creases at the finger roots and joints."""
    near = np.abs(d) < 0.006
    out = np.zeros(len(P), F)
    if not near.any():
        return out
    Q = P[near]; t = tw[near]
    ang = np.arctan2(Q[:, 1] - WRIST[1], Q[:, 0])
    # wrist: two broad soft folds where the hand bends back, each on its own part of the round
    f = np.zeros(len(Q), F)
    for t0, a0, wa, sl, dp, wd in ((-0.0040, 0.5, 1.5, 0.0030, 0.00075, 0.0034), (0.0040, -1.2, 1.3, -0.0036, 0.00060, 0.0030), (-0.0110, 2.4, 1.1, 0.0030, 0.00050, 0.0032)):
        da = np.arctan2(np.sin(ang - a0), np.cos(ang - a0)); e = smoothstep(1.0, 0.25, np.abs(da) / wa); u = (t - t0 - sl * da) / wd
        f += e * dp * (np.exp(-u * u) - 0.45 * np.exp(-((u - 1.9) / 1.2) ** 2) - 0.35 * np.exp(-((u + 1.9) / 1.2) ** 2))
    # thumb root / web: folds fanning out from the crook between thumb and index
    c = V(-0.0010, 0.0330, -0.0560); q = Q - c; r = np.linalg.norm(q, axis=1)
    a2 = np.arctan2(q[:, 1], q[:, 2])
    w2 = smoothstep(0.032, 0.018, r) * smoothstep(0.008, 0.017, r)
    f += w2 * 0.00009 * np.sin(a2 * 7.0 + 26 * q[:, 0] / 0.02)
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
            for off, am, wd in ((-0.0026, 0.45, 0.0009), (0.0004, 1.0, 0.0011)):
                g += am * np.exp(-((u + bow - off) / wd) ** 2)
            g2 = np.zeros(len(u), F)
            for off, am, sl in ((-0.0060, 0.45, 0.10), (-0.0030, 0.9, -0.07), (0.0002, 1.0, 0.05), (0.0032, 0.8, 0.09), (0.0062, 0.4, -0.10)):
                g2 += am * (np.exp(-((u - bow * 1.6 - off - sl * v) / 0.00075) ** 2) - 0.35 * np.exp(-((u - bow * 1.6 - off - sl * v - 0.0015) / 0.0008) ** 2))
            tmp = np.zeros(len(Q), F); tmp[nearj] = pal * g * (0.00060 if k else 0.00040) + dor * g2 * (0.00034 if k == 1 else 0.00020 if k == 2 else 0)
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


# ------------------------------------------------------------------ what is sewn on: one padded panel over the row of knuckles, a pad on
# the back of every finger, the closure of the wrist (band, overlapping end, pull tab)
def box2(u, v, hu, hv, r):
    """Rounded rectangle in two surface coordinates."""
    qx = np.abs(u) - (hu - r); qy = np.abs(v) - (hv - r)
    return np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2) + np.minimum(np.maximum(qx, qy), 0) - r


_KY = np.array([MCP[n][1] for n in ('pinky', 'ring', 'middle', 'index')], F); _KZ = np.array([MCP[n][2] for n in ('pinky', 'ring', 'middle', 'index')], F)
PANEL_H, PAD_H = 0.0011, 0.0008


def knuckle_s(P):
    """How far beyond the row of knuckles (+ = toward the finger ends), along the hand."""
    y = P[:, 1]; z = np.interp(y, _KY, _KZ) + 0.24 * np.maximum(y - _KY[-1], 0) + 0.52 * np.maximum(_KY[0] - y, 0)
    return (z - P[:, 2]).astype(F)


def panel_edge(P):
    """Knuckle panel: signed distance to its outline (< 0 on it). Its front edge reaches a little way on to every finger."""
    y = P[:, 1]; s = knuckle_s(P); near = np.min(np.abs(y[:, None] - _KY[None]), axis=1)
    front = 0.0088 - 0.0060 * smoothstep(0.0040, 0.0100, near); back = 0.0150 - 0.0030 * np.cos((y + 0.003) / 0.034 * math.pi)
    e = np.maximum(s - front, -s - back); e = smax(e, np.abs(y + 0.0030) - 0.0385, 0.006)
    return np.maximum(e, 0.006 - P[:, 0]).astype(F)


# the pad on the back of the first phalanx of every finger (and of the thumb): from, to (m from the joint), half width
PADS = {'index': (0.0150, 0.0350, 0.0060), 'middle': (0.0155, 0.0392, 0.0063), 'ring': (0.0150, 0.0358, 0.0058), 'pinky': (0.0135, 0.0268, 0.0049)}
BLOCKS = [(FR[n][0][0] + FR[n][0][1] * ((a + b) / 2), FR[n][0][1], FR[n][0][3], FR[n][0][2], (b - a) / 2, w, n) for n, (a, b, w) in PADS.items()]
_o, _d, _n, _s, _L = FR['thumb'][1]; BLOCKS.append((_o + _d * (_L * 0.46), _d, _s, _n, 0.0082, 0.0060, 'thumb'))


def strap_coords(P):
    q = P - WRIST
    t = q @ FORE
    side = nrm(np.cross(FORE, DORSAL)); up = nrm(np.cross(side, FORE))
    y = q @ side; x = q @ up
    ang = np.arctan2(y, x)       # 0 = back of the wrist, +-pi = palm side
    return t, ang, x, y


STRAP_T = 0.0268        # middle of the closure band along the forearm
STRAP_W = 0.0148        # half width
BAND_H = 0.0017         # thickness
END_A, END_W = 0.10, 0.0330      # the overlapping end of the strap: middle (angle), half length round the arm
STRAP_R = 0.028


def band_edge(t, ang):
    """Distance to the band's edge along the forearm (< 0 on the band). Cut and sewn by hand: the edge is not a perfect circle."""
    return np.abs(t + 0.0008 * np.sin(ang + 0.8) + 0.0004 * np.sin(2 * ang + 2.0) - STRAP_T) - STRAP_W


def end_edge(t, ang):
    """The strap's free end, folded back over the band (< 0 on it); it lies a little askew."""
    a = np.arctan2(np.sin(ang - END_A), np.cos(ang - END_A)) * STRAP_R
    return box2(t - STRAP_T + 0.045 * a, a, STRAP_W - 0.0020, END_W, 0.0055), a


def tab_edge(t, ang):
    """The pull tab at the tip of the strap."""
    a = np.arctan2(np.sin(ang - END_A), np.cos(ang - END_A)) * STRAP_R - END_W + 0.0010
    return box2(t - STRAP_T + 0.045 * (a + END_W), a, 0.0078, 0.0092, 0.0030), a


def full_sdf(P, parts=False):
    """Everything. parts=True also returns the component distances (for masks)."""
    base, dig, tw = bare_sdf(P)
    names = list(NAMES) + ['thumb']
    D = np.stack([dig[n] for n in names]); own = np.argmin(D, axis=0)
    # knuckle panel: padded cloth, quilted between the knuckles, its edge turned under
    pe = panel_edge(P); near = np.min(np.abs(P[:, 1][:, None] - _KY[None]), axis=1)
    puff = PANEL_H * (1 + 0.45 * smoothstep(0.0, 0.0050, -pe) * smoothstep(0.0095, 0.0030, near))
    panel = np.where((P[:, 0] > 0.004) & (pe < 0.01), smax(base - puff, pe, 0.0010), 1.0)
    pad = np.full(len(P), 1.0, F); pdE = np.full(len(P), 1.0, F)
    for (o, ax, s, n, hl, hw, name) in BLOCKS:
        q = P - o
        u = q @ ax; v = q @ s; w = q @ n
        nr = (np.abs(u) < 0.024) & (np.abs(v) < 0.018) & (w > 0.0)
        if not nr.any():
            continue
        e = box2(u, v, hl, hw * (1 - 0.10 * u / hl), 0.0040)
        ok = nr & ((own == names.index(name)) | (base < dig[name] - 0.0004))
        pad = np.minimum(pad, np.where(ok, smax(base - PAD_H * (1 + 0.5 * smoothstep(0, 0.004, -e)), e, 0.0009), 1.0)); pdE = np.where(ok, np.minimum(pdE, e), pdE)
    d = np.minimum(np.minimum(base, panel), pad)
    # the closure: a band round the wrist, its end folded over it, a tab to pull
    t, ang, x, y = strap_coords(P)
    e = band_edge(t, ang); dw = np.minimum(wrist_sdf(P)[0], base + 0.0004)
    lip = 0.0005 * np.exp(-((e + 0.0014) / 0.0011) ** 2)
    band = smax(dw - BAND_H - lip, e, 0.0012)
    ee, ea = end_edge(t, ang); lift = 0.0005 * smoothstep(0.012, 0.030, ea)
    end = smax(dw - BAND_H - 0.0017 - lift - 0.4 * lip, ee, 0.0010)
    te, ta = tab_edge(t, ang); rib = 0.0005 * (0.5 + 0.5 * np.cos(2 * math.pi * ta / 0.0034)) * smoothstep(-0.0008, -0.0022, te)
    tab = smax(dw - BAND_H - 0.0030 - lift - rib, te, 0.0009)
    d = np.minimum(np.minimum(d, band), np.minimum(end, tab))
    if parts:
        return d, dict(base=base, panel=panel, pad=pad, band=band, end=end, tab=tab, dig=D, own=own, t=t, ang=ang, edge=e, ee=ee, te=te, ta=ta, ea=ea, pe=pe, pde=pdE)
    return d
