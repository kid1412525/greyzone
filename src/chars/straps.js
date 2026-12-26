// Shoulder straps of packs and chest rigs, laid over what a person really wears.
// The shape is made when the parts of a person are joined: the surface of the clothes, vest and carrier is measured from two sides (over the shoulder, around the trunk),
// then the padded strap, its webbing, buckles and the chest strap follow that surface. So a strap never runs through a jacket and never floats above it.
const OY = 1.30, OZ = -0.015, PI = Math.PI;
const NX = 40, X0 = -0.20, DX = 0.01, NE = 66, E0 = -0.75, DE = 0.07;            // over the shoulder: columns of 1 cm, angle from the front (0) over the top to the back (pi)
const NA = 72, NY = 34, Y0 = 1.00, DY = 0.0125;                                 // around the trunk
const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, bell = (x, w) => Math.exp(-((x / w) ** 2));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, at = (o, ...L) => { const r = [o[0], o[1], o[2]]; for (let i = 0; i < L.length; i += 2) for (let k = 0; k < 3; k++) r[k] += L[i][k] * L[i + 1]; return r; };
const CELL = { canvas: [0, 620, 512, 1024], web: [606, 900, 700, 962], iron: [606, 962, 700, 1024] }, uvOf = (c, u, v) => { const [a, b, x, y] = CELL[c]; return [mix(a + 1.5, x - 1.5, Math.max(0, Math.min(1, u))) / 1024, mix(b + 1.5, y - 1.5, Math.max(0, Math.min(1, v))) / 1024]; };
const LIMB = new Set([7, 8, 11, 12, 22, 23, 24, 25]);

/** Fills cells nobody hit from their neighbours. */
function fill(M, w, h, wrap) { for (let n = 0; n < 7; n++) { const o = M.slice(); let left = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (o[i]) continue; let s = 0, c = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let X = x + a; const Y = y + b; if (wrap) X = (X + w) % w; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = o[Y * w + X]; if (q) { s += q; c++; } } if (c) M[i] = s / c; else left++; } if (!left) break; } }
const look = (M, w, h, x, y, wrap) => { y = Math.max(0, Math.min(h - 1.001, y)); if (wrap) x = ((x % w) + w) % w; else x = Math.max(0, Math.min(w - 1.001, x)); const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = wrap ? (i + 1) % w : i + 1; return mix(mix(M[j * w + i], M[j * w + k], u), mix(M[(j + 1) * w + i], M[(j + 1) * w + k], u), v); };

/** What is worn on the trunk, measured. B: [first corner, corners, first index, last index] of clothes, vests, carriers. */
export function* surface(p, si, sw, idx, B) {
  const A = new Float32Array(NX * NE), R = new Float32Array(NA * NY), S = [], limb = (v) => { let w = 0; for (let k = v * 4; k < v * 4 + 4; k++) if (LIMB.has(si[k])) w += sw[k]; return w > 100; };
  const hit = (x, y, z, arm) => { const dz = z - OZ, dy = y - OY; if (y < 1.505 && x > X0 && x < -X0) { const r = Math.hypot(dy, dz); if (r > 0.03 && r < 0.30) { let e = Math.atan2(dy, dz); if (e < E0) e += 2 * PI; const j = Math.round((e - E0) / DE); if (j >= 0 && j < NE) { const i = j * NX + Math.min(NX - 1, Math.round((x - X0) / DX)); if (r > A[i]) A[i] = r; } } }
    if (!arm && y > Y0 - 0.006 && y < Y0 + NY * DY) { const r = Math.hypot(x, dz); if (r < 0.28) { const i = Math.min(NY - 1, Math.max(0, Math.round((y - Y0) / DY))) * NA + (Math.round((Math.atan2(x, dz) / (2 * PI) + 1) * NA) % NA); if (r > R[i]) R[i] = r; } } };
  let n = 0; for (const [v0, c, i0, i1] of B) { for (let v = v0; v < v0 + c; v++) { const y = p[v * 3 + 1]; if (y > 1.02 && y < 1.52 && Math.abs(p[v * 3]) < 0.21 && v % 2 === 0) S.push(v); }
    for (let t = i0; t < i1; t += 3) { if (++n % 6000 === 0) yield; const a = idx[t] * 3, b = idx[t + 1] * 3, c2 = idx[t + 2] * 3, y = p[a + 1]; if (y < 0.98 || y > 1.54 || Math.abs(p[a]) > 0.30) continue; const arm = limb(idx[t]); for (const [u, v] of [[1, 0], [0.5, 0.5], [0, 0.5], [0.34, 0.33]]) { const w = 1 - u - v; hit(p[a] * u + p[b] * v + p[c2] * w, p[a + 1] * u + p[b + 1] * v + p[c2 + 1] * w, p[a + 2] * u + p[b + 2] * v + p[c2 + 2] * w, arm); } } }
  yield; fill(A, NX, NE, false); fill(R, NA, NY, true); return { over: (x, e) => look(A, NX, NE, (x - X0) / DX, (e - E0) / DE, false) || 0.15, ring: (a, y) => look(R, NA, NY, a / (2 * PI) * NA, (y - Y0) / DY, true) || 0.15, near: (q) => { let m = 9, b = -1; for (const v of S) { const d = (p[v * 3] - q[0]) ** 2 + (p[v * 3 + 1] - q[1]) ** 2 + (p[v * 3 + 2] - q[2]) ** 2; if (d < m) { m = d; b = v; } } return b; } };
}
const FLAT = { over: () => 0.15, ring: () => 0.15, near: () => -1 };
/** A stiff band does not follow every dent: highest value around, then smoothed. */
const taut = (L, n) => { const a = L.map((_, i) => Math.max(...L.slice(Math.max(0, i - n), i + n + 1))); return a.map((_, i) => { let s = 0, c = 0; for (let k = -n - 1; k <= n + 1; k++) { const q = a[Math.max(0, Math.min(a.length - 1, i + k))], w = n + 2 - Math.abs(k); s += q * w; c += w; } return s / c; }); };

/** Corners and triangles of a set of straps on the surface S. The number of corners only depends on kind and level. */
function make(kind, lod, S) {
  const g = { p: [], n: [], uv: [], zone: [], near: [], idx: [], runs: [] }, fine = lod < 1;
  // a band along the points P with outward N and across X; prof: [across -1..1, height] ; f(j): half width, thickness; uv along
  const band = (P, N, X, prof, f, cell, len, zones, cap) => { const o = g.p.length / 3, w = prof.length, Q = []; g.runs.push([o, w, P.length]); P.forEach((q, j) => { const [hw, th, base] = f(j); for (const [u, h] of prof) Q.push(at(q, X[j], u * hw, N[j], h < 0 ? base : h * th)); });
    if (cap) for (let k = 0; k < w; k++) { const h = prof[k][1]; if (h > 0) Q[k] = at(P[0], X[0], prof[k][0] * f(0)[0] * 0.94, N[0], f(0)[2]); }   // the lower end is closed
    P.forEach((q, j) => { const near = S.near(at(q, N[j], -0.004)); for (let k = 0; k < w; k++) { const a = Q[j * w + Math.min(w - 1, k + 1)], b = Q[j * w + Math.max(0, k - 1)], c = Q[Math.min(P.length - 1, j + 1) * w + k], d = Q[Math.max(0, j - 1) * w + k]; let m = unit(cross(sub(c, d), sub(a, b))); if (dot(m, at([0, 0, 0], N[j], 1, X[j], prof[k][0] * 0.4)) < 0) m = m.map((v) => -v); g.p.push(...Q[j * w + k]); g.n.push(...m); g.uv.push(...cell(k / (w - 1), j / (P.length - 1) * len, prof[k])); g.zone.push(zones ? zones[k] : 2); g.near.push(near); } });
    for (let j = 0; j < P.length - 1; j++) for (let k = 0; k < w - 1; k++) { const a = o + j * w + k, b = a + 1, c = a + w, d = c + 1; const F = (x, y, z) => { const A = g.p.slice(x * 3, x * 3 + 3), m = cross(sub(g.p.slice(y * 3, y * 3 + 3), A), sub(g.p.slice(z * 3, z * 3 + 3), A)); return dot(m, g.n.slice(x * 3, x * 3 + 3)) + dot(m, g.n.slice(z * 3, z * 3 + 3)); }; if (flip === null) flip = F(a, b, d) < 0; g.idx.push(...(flip ? [a, d, b, a, c, d] : [a, b, d, a, d, c])); } };
  let flip = null;
  const box = (c, X, Y, N, w, h, t, near) => { const o = g.p.length / 3, b = 0.72, q = (i, j, k) => at(c, X, i * w / 2 * (k ? 1 - (1 - b) * Math.min(1, 0.006 / w) * 2 : 1), Y, j * h / 2 * (k ? 1 - (1 - b) * Math.min(1, 0.006 / h) * 2 : 1), N, k ? t : 0); let v = o;
    for (const F of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], N], [[-1, -1, 0], [1, -1, 0], [1, -1, 1], [-1, -1, 1], Y.map((x) => -x)], [[1, -1, 0], [1, 1, 0], [1, 1, 1], [1, -1, 1], X], [[1, 1, 0], [-1, 1, 0], [-1, 1, 1], [1, 1, 1], Y], [[-1, 1, 0], [-1, -1, 0], [-1, -1, 1], [-1, 1, 1], X.map((x) => -x)]]) { const C = F.slice(0, 4).map((e) => q(...e)), m = cross(sub(C[1], C[0]), sub(C[2], C[0])), fl = dot(m, F[4]) < 0; C.forEach((e, i) => { g.p.push(...e); g.n.push(...unit(at(F[4], unit(sub(e, c)), 0.45))); g.uv.push(...uvOf('iron', [0.2, 0.8, 0.8, 0.2][i], [0.8, 0.8, 0.2, 0.2][i])); g.zone.push(3); g.near.push(near); }); g.idx.push(...(fl ? [v, v + 2, v + 1, v, v + 3, v + 2] : [v, v + 1, v + 2, v, v + 2, v + 3])); v += 4; } };
  /** Ladder buckle: a frame with two slots, the webbing goes through. Y along the strap. */
  const ladder = (c, X, Y, N, w, h) => { const m = S.near(c), t = 0.0062; if (!fine) return box(c, X, Y, N, w, h, t, m); for (const k of [-1, 0, 1]) box(at(c, Y, k * (h / 2 - 0.0026), N, k ? 0 : 0.0016), X, Y, N, w, 0.0056, t, m); for (const k of [-1, 1]) box(at(c, X, k * (w / 2 - 0.0024)), X, Y, N, 0.0050, h, t * 0.92, m); };
  /** Side release buckle of the chest strap. */
  const click = (c, X, Y, N) => { const m = S.near(c); box(c, X, Y, N, 0.030, 0.026, 0.0080, m); if (fine) { box(at(c, X, 0.0205), X, Y, N, 0.013, 0.021, 0.0062, m); box(at(c, X, -0.0215), X, Y, N, 0.014, 0.024, 0.0066, m); } };
  const WEB = fine ? [[-1, -1], [-1, 0.75], [-0.86, 1], [0.86, 1], [1, 0.75], [1, -1]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]];
  const PAD = fine ? [[-1, -1], [-1, 0.42], [-0.93, 0.80], [-0.83, 0.84], [-0.74, 0.62], [-0.40, 0.98], [0.40, 0.98], [0.74, 0.62], [0.83, 0.84], [0.93, 0.80], [1, 0.42], [1, -1]] : [[-1, -1], [-0.97, 0.62], [-0.45, 1], [0.45, 1], [0.97, 0.62], [1, -1]], BIND = fine ? [1, 1, 1, 1, 2, 2, 2, 2, 1, 1, 1, 1] : [1, 1, 2, 2, 1, 1];
  const ONE = WEB.map(() => 1), webUV = (rep) => (u, v) => uvOf('web', (v * rep) % 1 * 0.96 + 0.02, u), frame = (P, out) => { const T = P.map((_, j) => unit(sub(P[Math.min(P.length - 1, j + 1)], P[Math.max(0, j - 1)]))), X = P.map((_, j) => unit(cross(T[j], out[j]))), N = P.map((_, j) => unit(cross(X[j], T[j]))); return [T, X, N.map((q, j) => (dot(q, out[j]) < 0 ? q.map((v) => -v) : q))]; };
  /** Line over the shoulder: x(v), angles e0..e1, half width w(v). Returns points, across, outward. */
  const shoulder = (n, x, w, e0, e1, tight) => { const V = Array.from({ length: n + 1 }, (_, j) => j / n), e = V.map((v) => mix(e0, e1, v)), ease = (a) => a.map((q, j) => (a[Math.max(0, j - 1)] + 2 * q + a[Math.min(n, j + 1)]) / 4), side = (k) => ease(ease(taut(V.map((v, j) => S.over(x(v) + k * w(v), e[j])), tight))), L = side(-0.62), M = side(0), H = side(0.62), pt = (X, r, a) => [X, OY + Math.sin(a) * r, OZ + Math.cos(a) * r], P = [], X = [], O = []; V.forEach((v, j) => { const c = Math.max(M[j], (L[j] + H[j]) / 2), d = (H[j] - L[j]) / 2 * 0.85, u = [Math.sin(e[j]), Math.cos(e[j])]; P.push(pt(x(v), c, e[j])); X.push(unit([0.62 * w(v), d * u[0], d * u[1]])); O.push([0, u[0], u[1]]); }); const T = P.map((_, j) => unit(sub(P[Math.min(n, j + 1)], P[Math.max(0, j - 1)]))), N = P.map((_, j) => { let q = unit(cross(T[j], X[j])); if (dot(q, O[j]) < 0) q = q.map((v) => -v); return q; }); return [P, T, X, N]; };
  /** Line around the trunk at a(t), y(t). */
  const girth = (n, a, y, off, tight) => { const V = Array.from({ length: n + 1 }, (_, j) => j / n), r = taut(V.map((v) => Math.max(S.ring(a(v), y(v) - 0.006), S.ring(a(v), y(v) + 0.006))), tight), P = V.map((v, j) => [Math.sin(a(v)) * (r[j] + off), y(v), OZ + Math.cos(a(v)) * (r[j] + off)]), O = V.map((v) => [Math.sin(a(v)), 0, Math.cos(a(v))]); return [P, O]; };
  if (kind === 'bs' || kind === 'bs2') {
    const n = fine ? 23 : 10, ends = [];
    for (const s of [1, -1]) {
      const x = (v) => s * (0.136 + 0.008 * (1 - sm(v * 2)) - 0.052 * sm((v - 0.55) / 0.38)), w = (v) => mix(0.0245, 0.0325, sm(v * 2.6)) * (1 - 0.20 * sm((v - 0.75) / 0.25)), th = (v) => 0.0135 * (1 - 0.22 * bell(v - 0.58, 0.16)) * (1 - 0.35 * sm((0.05 - v) / 0.05)), [P, T, X, N] = shoulder(n, x, w, -0.27, 2.82, fine ? 3 : 1);
      flip = null; band(P, N, X, PAD, (j) => [w(j / n), th(j / n), -0.0075], (u, v) => uvOf('canvas', 0.02 + 0.14 * u, 0.38 + 0.55 * v), 1, BIND, true);
      const m = fine ? 10 : 5, on = (v) => { const j = Math.min(n - 1, Math.floor(v * n)), f = v * n - j, l = (A) => A[j].map((c, k) => mix(c, A[j + 1][k], f)); return [l(P), unit(l(N)), unit(l(X))]; };   // webbing sewn on the middle of the pad
      { const Q = Array.from({ length: m + 1 }, (_, j) => on(j / m * 0.52)), t = Q.map((_, j) => th(j / m * 0.52)); flip = null; band(Q.map((q, j) => at(q[0], q[1], t[j] * 0.93)), Q.map((q) => q[1]), Q.map((q) => q[2]), WEB, (j) => [0.0105, 0.0024 + (fine && j % 2 ? 0.0010 : 0), -0.001], webUV(5), 1); }
      const e = [P[0], unit(T[0].map((v) => -v)), X[0], N[0]], b = at(e[0], e[1], 0.017, e[3], 0.0035); ladder(b, e[2], e[1], e[3], 0.036, 0.029);
      const a0 = Math.atan2(b[0], b[2] - OZ), y0 = b[1] - 0.006, W = girth(fine ? 15 : 7, (t) => mix(a0, s * 2.62, t), (t) => mix(y0, 1.075, sm(t * 1.12)), 0.0012, 1), k0 = at(e[0], e[1], 0.006, e[3], 0.0045), k1 = at(e[0], e[1], 0.030, e[3], 0.0035); W[0].splice(0, 1, k0, k1); W[1].splice(0, 1, e[3], e[3]); const [, X2, N2] = frame(W[0], W[1]); X2[0] = X2[1] = dot(X2[2], e[2]) < 0 ? e[2].map((v) => -v) : e[2]; flip = null; band(W[0], N2, X2, WEB, () => [0.0125, 0.0028, -0.0012], webUV(8), 1);
      const q = fine ? 5 : 2, y1 = Math.min(b[1] - 0.030, Math.max(b[1] - 0.074, 1.196)), tail = girth(q, (t) => a0 - s * 0.05 * t, (t) => mix(b[1] - 0.004, y1, t), 0.0050, 1); tail[0][0] = at(b, e[3], 0.0070); tail[0] = tail[0].map((c, j) => at(c, tail[1][j], j / q * j / q * 0.007)); const [, X3, N3] = frame(tail[0], tail[1]); flip = null; band(tail[0], N3, X3, WEB, (j) => [0.0118, j === q ? 0.0042 : 0.0022, -0.0008], webUV(2), 1);   // the loose end, folded over and sewn
      ends.push(on(0.155));
    }
    if (kind === 'bs') { const [A, B] = ends, a = Math.atan2(A[0][0] - A[2][0] * 0.020, A[0][2] - OZ), y = (A[0][1] + B[0][1]) / 2, n2 = fine ? 14 : 6, W = girth(n2, (t) => mix(a, -a, t), (t) => y - 0.007 * Math.sin(t * PI), 0.0030, fine ? 3 : 1); W[0] = W[0].map((c, j) => { const t = j / n2, k = bell(Math.min(t, 1 - t), 0.09), o = t < 0.5 ? A : B, z = at(o[0], o[1], 0.0135, o[2], t < 0.5 ? -0.016 : 0.016); return c.map((v, i) => mix(v, z[i], i === 1 ? 0 : k * 0.9)); }); const [, X, N] = frame(W[0], W[1]); flip = null; band(W[0], N, X, WEB, () => [0.0098, 0.0026, -0.0010], webUV(6), 1); const c = Math.round(n2 * 0.5), T = unit(sub(W[0][c + 1], W[0][c - 1])); click(at(W[0][c], N[c], 0.0008), T, X[c], N[c]); }
  } else {   // chest rig: two bands over the shoulders and one around the chest
    const n = fine ? 20 : 10; for (const s of [1, -1]) { const x = () => s * 0.102, w = () => 0.0160, [P, T, X, N] = shoulder(n, x, w, -0.36, 3.45, fine ? 2 : 1); flip = null; band(P, N, X, WEB, () => [0.0160, 0.0042, -0.0050], webUV(14), 1, ONE); const j = fine ? 1 : 0; ladder(at(P[j], N[j], 0.0020), X[j], T[j], N[j], 0.042, 0.030); }
    const m = fine ? 40 : 18, W = girth(m, (t) => t * 2 * PI, () => 1.16, 0.0006, 1); W[0][m] = W[0][0].slice(); const [, X, N] = frame(W[0], W[1]); X[0] = X[m] = X[1]; N[0] = N[m] = W[1][0]; flip = null; band(W[0], N, X, WEB, () => [0.0215, 0.0042, -0.0045], webUV(16), 1, ONE);
  }
  return g;
}
const made = new Map();
/** Straps that are laid on the person: { kind } for a part name, or null. */
export const laid = (name, lod) => { if (lod > 1) return null; const m = /^(bs|harness)_([a-z]+)(\d?)$/.exec(name); return m ? (m[1] === 'bs' ? (m[3] === '2' ? 'bs2' : 'bs') : 'harness') : null; };
/** The part with its corners not yet in place. */
export function strapPart(name, lod) {
  const kind = laid(name, lod); if (!kind) return null; const k = kind + lod; let g = made.get(k); if (g) return g; const m = make(kind, lod, FLAT), v = m.p.length / 3, si = new Uint8Array(v * 4), sw = new Uint8Array(v * 4); for (let i = 0; i < v; i++) { si[i * 4] = 3; sw[i * 4] = 255; }
  made.set(k, g = { v, i: m.idx.length, p: Float32Array.from(m.p), n: new Int8Array(v * 4), uv: Float32Array.from(m.uv), zone: Uint8Array.from(m.zone), si, sw, idx: Uint16Array.from(m.idx), tex: 'kit', kind }); return g;
}
/** Lays the strap at corner v0 onto the surface S. */
export function lay(kind, lod, S, v0, p, n, si, sw, map) {
  const m = make(kind, lod, S), v = m.p.length / 3; p.set(m.p, v0 * 3); for (let i = 0; i < v; i++) { const a = (v0 + i) * 4, b = m.near[i] * 4; for (let c = 0; c < 3; c++) n[a + c] = Math.round(Math.max(-1, Math.min(1, m.n[i * 3 + c])) * 127); if (b >= 0) for (let c = 0; c < 4; c++) { si[a + c] = map[si[b + c]] ?? si[b + c]; sw[a + c] = sw[b + c]; } }
  // neighbours along a strap move alike: the weights of the bones are smoothed from one cross section to the next, or the edges turn into a saw when an arm is raised
  for (const [o, w, c] of m.runs) { let L = Array.from({ length: c }, (_, j) => { const a = (v0 + o + j * w) * 4, q = new Float32Array(80); for (let k = 0; k < 4; k++) q[si[a + k]] += sw[a + k]; return q; });
    for (let t = 0; t < (lod ? 2 : 6); t++) L = L.map((q, j) => { const a = L[Math.max(0, j - 1)], b = L[Math.min(c - 1, j + 1)]; return q.map((x, k) => (a[k] + 2 * x + b[k]) / 4); });
    L.forEach((q, j) => { const B = Array.from(q.keys()).sort((a, b) => q[b] - q[a]).slice(0, 4), sum = B.reduce((x, k) => x + q[k], 0) || 1, W = B.map((k) => Math.round(q[k] / sum * 255)); W[0] += 255 - W.reduce((x, y) => x + y, 0); for (let k = 0; k < w; k++) { const a = (v0 + o + j * w + k) * 4; for (let e = 0; e < 4; e++) { si[a + e] = B[e]; sw[a + e] = W[e]; } } }); }
}
