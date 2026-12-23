// ============================================================
// GREYZONE — blade models built in code: 戦闘ナイフ, 黒鉄, 荒鷲, 野分, 戦斧, HX-9 (the karambit and the hammer are GLBs, tools/blender/melee.py).
// Every blade is a real section swept along its length — spine chamfer, flats, fuller, hollow grind, polished edge — and
// every grip a lofted oval with its grooves, cord or rivets. Tip toward -Z, edge down (-Y), grip centred on the origin.
// buildBlade(kind) → { parts: { material name: BufferGeometry }, tip, base }: one mesh per material, metal parts apart from the
// grip so weapon skins (skins.js) still find the steel. Built once per kind, then cached.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { PI, cos, sin, abs, sign, min, max, hypot } = Math, TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Piecewise-linear lookup through [[x, y], …] sorted either way. */
const pick = (K, x) => { for (let i = 0; i < K.length - 1; i++) { const [a, p] = K[i], [b, q] = K[i + 1]; if ((x - a) * (x - b) <= 0) return a === b ? p : lerp(p, q, (x - a) / (b - a)); } return abs(x - K[0][0]) < abs(x - K[K.length - 1][0]) ? K[0][1] : K[K.length - 1][1]; };
/** Quadratic curve, n segments. */
const qb = (a, c, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });

/** Collects triangles per material and turns them into creased, box-mapped geometries. */
class Kit {
  constructor() { this.by = {}; }
  put(mat, geo, crease = 38) {
    let g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    crisp(g, cos(crease * PI / 180)); (this.by[mat] ||= []).push(g); return this;
  }
  /** Rings of [x, y, z] skinned into a solid. mats: one name, or a name per ring segment. */
  skin(rings, mats, { crease = 38, caps = true } = {}) {
    const n = rings[0].length, tris = {}, add = (m, a, b, c) => (tris[m] ||= []).push(...a, ...b, ...c), M = (i) => (Array.isArray(mats) ? mats[i] : mats); let vol = 0;
    const V = (a, b, c) => { vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); };
    const T = (m, a, b, c) => { if (hypot(...cross(sub(b, a), sub(c, a))) < 1e-12) return; add(m, a, b, c); V(a, b, c); };
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = rings[r][i], B = rings[r][j], C = rings[r + 1][j], D = rings[r + 1][i]; T(M(i), A, B, C); T(M(i), A, C, D); }
    if (caps) for (const [R, f] of [[rings[0], 1], [rings[rings.length - 1], 0]]) { const c = [0, 1, 2].map((k) => R.reduce((s, p) => s + p[k], 0) / n); for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n]; if (f) T(M(0), c, b, a); else T(M(0), c, a, b); } }
    for (const [m, t] of Object.entries(tris)) { if (vol < 0) for (let i = 0; i < t.length; i += 9) for (let k = 0; k < 3; k++) [t[i + 3 + k], t[i + 6 + k]] = [t[i + 6 + k], t[i + 3 + k]]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t), 3)); this.put(m, g, crease); }
    return this;
  }
  /** Outline [z, y] with thickness along x, all edges bevelled. */
  plate(mat, pts, w, x = 0, bevel = 0.0008, crease = 38) {
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y))), g = new THREE.ExtrudeGeometry(s, { depth: max(1e-5, w - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 1 });
    g.translate(0, 0, -(w - 2 * bevel) / 2); g.rotateY(PI / 2); g.translate(x, 0, 0); return this.put(mat, g, crease);
  }
  /** Outline [x, y] extruded from z0 to z1. */
  slab(mat, pts, z0, z1, bevel = 0.001, crease = 38) {
    const w = abs(z1 - z0), g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: max(1e-5, w - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 1 });
    g.translate(0, 0, min(z0, z1) + bevel); return this.put(mat, g, crease);
  }
  /** Lathe: prof = [[radius, along]…]; axis 'x' | 'y' | 'z' through c. */
  turn(mat, prof, axis = 'z', c = [0, 0, 0], seg = 24, crease = 38, squash = 1) {
    const g = new THREE.LatheGeometry(prof.map(([r, a]) => new THREE.Vector2(max(r, 1e-5), a)), seg);
    if (axis === 'z') g.rotateX(PI / 2); else if (axis === 'x') g.rotateZ(-PI / 2); if (squash !== 1) g.scale(1, squash, 1); g.translate(...c); return this.put(mat, g, crease);
  }
  /** Domed or flat pin across the grip. */
  pin(mat, r, w, y, z, dome = 0.0006) { return this.turn(mat, [[0, -w / 2 - dome], [r * 0.7, -w / 2 - dome * 0.6], [r, -w / 2 + dome * 0.4], [r, w / 2 - dome * 0.4], [r * 0.7, w / 2 + dome * 0.6], [0, w / 2 + dome]], 'x', [0, y, z], 18, 50); }
  ring(mat, R, r, axis, c, seg = 28, squash = 1) { const g = new THREE.TorusGeometry(R, r, 8, seg); if (axis === 'x') g.rotateY(PI / 2); if (squash !== 1) g.scale(1, squash, 1); g.translate(...c); return this.put(mat, g, 80); }
  done(tip, base) {
    const parts = {}; for (const [m, l] of Object.entries(this.by)) { const g = mergeGeometries(l); boxUV(g); parts[m] = g; }
    return { parts, tip, base };
  }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Normals of a triangle soup: smooth across faces that meet at less than the crease angle (c = its cosine), hard elsewhere. */
function crisp(geo, c) {
  const p = geo.attributes.position.array, n = p.length / 9, F = new Float32Array(n * 3), A = new Float32Array(n), N = new Float32Array(p.length), at = new Map(), key = new Float64Array(n * 3), q = (x) => Math.round((x + 0.6) * 1e5);
  for (let i = 0; i < n; i++) {
    const o = i * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = hypot(x, y, z) || 1e-20;
    F[i * 3] = x / l; F[i * 3 + 1] = y / l; F[i * 3 + 2] = z / l; A[i] = l;
    for (let k = 0; k < 3; k++) { const j = o + k * 3, h = (q(p[j]) * 131072 + q(p[j + 1])) * 131072 + q(p[j + 2]); key[i * 3 + k] = h; const L = at.get(h); if (L) L.push(i); else at.set(h, [i]); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    let x = 0, y = 0, z = 0; const a = F[i * 3], b = F[i * 3 + 1], d = F[i * 3 + 2];
    for (const f of at.get(key[i * 3 + k])) { const u = F[f * 3], v = F[f * 3 + 1], w = F[f * 3 + 2]; if (u * a + v * b + w * d >= c) { const m = A[f]; x += u * m; y += v * m; z += w * m; } }
    const l = hypot(x, y, z), o = i * 9 + k * 3; if (l > 1e-20) { N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; } else { N[o] = a; N[o + 1] = b; N[o + 2] = d; }
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
}

/** UVs by the dominant side, in tiles of 1/k metre with u along the blade: every blade gets the same texel density. */
function boxUV(geo, k = 14) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const side = abs(n.getX(i)) >= abs(n.getY(i)); uv[i * 2] = p.getZ(i) * k; uv[i * 2 + 1] = (side ? p.getY(i) : p.getX(i)) * k; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** Rounded oval (e: 2 = ellipse … 4 = boxy). */
const oval = (hx, hy, z, cy = 0, e = 2.5, n = 30) => Array.from({ length: n }, (_, i) => { const a = TAU * i / n, c = cos(a), s = sin(a); return [hx * sign(c) * abs(c) ** (2 / e), cy + hy * sign(s) * abs(s) ** (2 / e), z]; });
/** Grip through sections [z, half width, half height, y offset]; grooves: z positions cut `depth` deep, `w` wide. */
function grip(K, mat, S, { e = 2.5, grooves = [], depth = 0.0011, w = 0.0012, n = 30, step = 0.0045, crease = 44 } = {}) {
  const z0 = S[0][0], z1 = S[S.length - 1][0], zs = new Set(S.map((s) => s[0])); for (let i = 1, m = Math.ceil(abs(z1 - z0) / step); i < m; i++) zs.add(lerp(z0, z1, i / m));
  for (const g of grooves) for (const q of [...zs]) if (abs(q - g) < w * 1.5) zs.delete(q); for (const g of grooves) for (const d of [-1.5, -0.55, 0.55, 1.5]) zs.add(g + d * w);
  const at = (z, k) => pick(S.map((s) => [s[0], s[k]]), z), L = [...zs].filter((z) => (z - z0) * (z - z1) <= 1e-12).sort((a, b) => (a - b) * sign(z1 - z0));
  return K.skin(L.map((z) => { const d = grooves.some((g) => abs(z - g) < w * 0.6) ? depth : 0; return oval(at(z, 1) - d, at(z, 2) - d, z, at(z, 3), e, n); }), mat, { crease });
}

/**
 * Blade. spine / edge: [[z, y]…] from the root to the shared point. h: half thickness, grind: how high the bevel climbs (0..1 of the
 * width), band: share of the bevel that is polished, wave: temper line, chisel: the point is cut straight (stations follow the
 * outline instead of z). fuller: { a: [z, y], b: [z, y], w, d, glow } groove on both flats, glow = its floor is lit.
 */
function blade(K, { spine, edge, h, grind = 0.5, band = 0.3, wave = 0, n = 46, fuller = null, mats = {}, taper = 0.8, serr = null }) {
  const B = mats.body || 'blade', E = mats.edge || 'edge', z0 = spine[0][0], tip = spine[spine.length - 1], rings = [], F = fuller;
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = lerp(z0, tip[0], 1 - (1 - t) ** 1.45), last = i === n, ys = last ? tip[1] : pick(spine, z); let ye = last ? tip[1] : pick(edge, z);
    if (serr && !last) for (const s of serr) ye += max(0, 0.0016 - 0.42 * abs(z - s) * 1.6) ;
    const H = last ? 0.0001 : h * (1 - taper * t ** 3.2), W = ys - ye, yg = ye + W * grind, bd = band * (1 + wave * (sin(z * 210) + 0.45 * sin(z * 470 + 1))), yb = ye + (yg - ye) * min(0.96, bd), hb = H * lerp(0.10, 1, min(0.96, bd)) * 0.72, ch = min(0.0011, W * 0.12);
    let fy1 = ys - ch - W * 0.06, fy0 = fy1 - 1e-5, d = 0;
    if (F) { const u = (z - F.a[0]) / (F.b[0] - F.a[0]), k = ss(0, 0.05, u) * ss(1, 0.93, u); if (u > -0.02 && u < 1.02) { const c = lerp(F.a[1], F.b[1], u) + (F.curve ? F.curve(u) : 0); fy1 = min(ys - ch - 0.0004, c + F.w / 2); fy0 = max(yg + 0.0003, c - F.w / 2); d = min(H * 0.72, F.d) * k; } }
    const lip = min(0.0008, max(1e-5, (fy1 - fy0) * 0.25)), side = [[H * 0.45, ys], [H, ys - ch], [H, fy1], [H - d, fy1 - lip], [H - d, fy0 + lip], [H, fy0], [H, yg], [lerp(H, hb, 0.5) * 0.93, (yg + yb) / 2], [hb, yb]];
    rings.push([...side.map(([x, y]) => [x, y, z]), [0, ye, z], ...side.slice().reverse().map(([x, y]) => [-x, y, z])]);
  }
  const m = 9, seg = []; for (let i = 0; i < m; i++) seg.push(i === 3 && F?.glow ? 'glow' : i === m - 1 ? E : B); seg.push(E); for (let i = m - 2; i >= 0; i--) seg.push(i === 3 && F?.glow ? 'glow' : B); seg.push(B);
  K.skin(rings, seg, { crease: 24 });
}
/** Blade whose stations run along the outline (a point cut straight across: tanto). */
function chisel(K, o) {
  const len = (c) => { const L = [0]; for (let i = 1; i < c.length; i++) L.push(L[i - 1] + hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); return L; };
  const re = (c, t) => { const L = len(c), s = t * L[L.length - 1]; let i = 0; while (i < L.length - 2 && L[i + 1] < s) i++; const u = (s - L[i]) / (L[i + 1] - L[i] || 1); return [lerp(c[i][0], c[i + 1][0], u), lerp(c[i][1], c[i + 1][1], u)]; };
  const { spine, edge, h, grind, band, wave, fuller: F, n = 64, taper = 0.55 } = o, rings = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, S = re(spine, t), E = re(edge, t), last = i === n, H = last ? 0.0001 : h * (1 - taper * t ** 4), at = (k) => [lerp(E[0], S[0], k), lerp(E[1], S[1], k)], W = hypot(S[0] - E[0], S[1] - E[1]) || 1e-6;
    const bd = band * (1 + wave * (sin(t * 34) + 0.5 * sin(t * 81 + 1)) * ss(0, 0.05, t)), kb = min(0.95, bd) * grind, hb = H * lerp(0.1, 1, min(0.95, bd)) * 0.74, kc = 1 - min(0.0011 / W, 0.15);
    let k1 = kc - 0.05, k0 = k1 - 1e-3, d = 0; const u = F ? (S[0] - F.a[0]) / (F.b[0] - F.a[0]) : -1;
    if (F && u > -0.02 && u < 1.02) { const c = (lerp(F.a[1], F.b[1], u) - E[1]) / (S[1] - E[1] || 1); k1 = min(kc - 0.01, c + F.w / 2 / W); k0 = max(grind + 0.01, c - F.w / 2 / W); d = min(H * 0.7, F.d) * ss(0, 0.04, u) * ss(1, 0.95, u); }
    const lip = (k1 - k0) * 0.25, side = [[H * 0.45, 1], [H, kc], [H, k1], [H - d, k1 - lip], [H - d, k0 + lip], [H, k0], [H, grind], [lerp(H, hb, 0.5) * 0.93, (grind + kb) / 2], [hb, kb]], P = (x, k) => { const q = at(k); return [x, q[1], q[0]]; };
    rings.push([...side.map(([x, k]) => P(x, k)), P(0, 0), ...side.slice().reverse().map(([x, k]) => P(-x, k))]);
  }
  const seg = []; for (let i = 0; i < 9; i++) seg.push(i === 3 && F?.glow ? 'glow' : i === 8 ? 'edge' : 'blade'); seg.push('edge'); for (let i = 7; i >= 0; i--) seg.push(i === 3 && F?.glow ? 'glow' : 'blade'); seg.push('blade');
  K.skin(rings, seg, { crease: 24 });
}
/** Flat cord wound both ways round an oval grip, crossing in diamonds (柄巻): one strand rides over the other. */
function cords(K, mat, z0, z1, hx, hy, turns, width, h, e = 2.6, cy = 0) {
  const N = Math.round(turns * 30);
  for (const d of [1, -1]) { const R = []; for (let i = 0; i <= N; i++) { const t = i / N, a = d * TAU * turns * t + PI / 2, z = lerp(z0, z1, t), up = h * (0.62 + 0.55 * (0.5 + 0.5 * cos(2 * (a - PI / 2)) * d)), c = cos(a), s = sin(a), px = sign(c) * abs(c) ** (2 / e), py = sign(s) * abs(s) ** (2 / e); R.push([[-width / 2, -0.0006], [-width * 0.4, 1], [0, 1.12], [width * 0.4, 1], [width / 2, -0.0006]].map(([dz, k]) => { const o = k < 0 ? k : up * k; return [px * (hx + o), cy + py * (hy + o), z + dz]; })); } K.skin(R, mat, { crease: 50 }); }
}
/** Strip of width w along a polyline [z, y], lying on the flat at x = ±X. */
function etch(K, mat, pts, w, X, t = 0.0004) {
  const wid = (i) => w * (0.35 + 0.65 * sin(PI * min(1, max(0, i / (pts.length - 1))))) / 2, off = (i, s) => { const a = pts[max(i - 1, 0)], b = pts[min(i + 1, pts.length - 1)], L = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [pts[i][0] - (b[1] - a[1]) / L * s, pts[i][1] + (b[0] - a[0]) / L * s]; };
  for (const sx of [-1, 1]) K.skin(pts.map((_, i) => { const a = off(i, wid(i)), b = off(i, -wid(i)); return [[sx * (X - t), a[1], a[0]], [sx * (X + t), a[1], a[0]], [sx * (X + t), b[1], b[0]], [sx * (X - t), b[1], b[0]]]; }), mat, { crease: 20 });
}

// ------------------------------------------------------------------ the six
const MAKE = {
  // 17 cm clip point, fuller, serration by the guard, swept double guard, ringed rubber grip, steel cap
  knife() {
    const K = new Kit(), tip = [-0.234, -0.0015];
    blade(K, { spine: [[-0.060, 0.0165], [-0.166, 0.0165], ...qb([-0.166, 0.0165], [-0.198, 0.0125], tip, 10).slice(1)], edge: [[-0.060, -0.0128], [-0.170, -0.0135], ...qb([-0.170, -0.0135], [-0.208, -0.0132], tip, 12).slice(1)], h: 0.0024, grind: 0.56, band: 0.34, n: 70, fuller: { a: [-0.080, 0.0095], b: [-0.160, 0.0095], w: 0.0060, d: 0.0011 }, serr: [0, 1, 2, 3, 4, 5].map((i) => -0.0735 - i * 0.0052) });
    for (let i = 0; i < 6; i++) K.turn('blade', [[0, -0.0024], [0.0011, -0.0024], [0.0011, 0.0024], [0, 0.0024]], 'x', [0, 0.0166, -0.0675 - i * 0.0028], 10);      // thumb ridges
    K.slab('tang', oval(0.0125, 0.0295, 0, 0.0010, 2.7, 36), -0.0600, -0.0540, 0.0014);
    grip(K, 'rubber', [[-0.0545, 0.0118, 0.0142, 0.001], [-0.044, 0.0126, 0.0152, 0.0005], [-0.020, 0.0137, 0.0166, 0], [0.004, 0.0143, 0.0174, -0.0005], [0.026, 0.0138, 0.0167, -0.0003], [0.044, 0.0128, 0.0155, 0], [0.0525, 0.0124, 0.0150, 0]], { e: 2.3, grooves: [0, 1, 2, 3, 4, 5, 6].map((i) => -0.0435 + i * 0.0146), depth: 0.0014, w: 0.0013 });
    grip(K, 'tang', [[0.0520, 0.0126, 0.0152, 0], [0.0535, 0.0140, 0.0166, 0], [0.0605, 0.0143, 0.0169, 0], [0.0655, 0.0135, 0.0159, 0], [0.0676, 0.0108, 0.0130, 0]], { e: 2.3, step: 1 });
    K.pin('socket', 0.0021, 0.0290, 0, 0.0605, 0);
    return K.done(tip, -0.066);
  },
  // black chisel-point tanto, polished edge under a wavy temper line, copper habaki, small square guard, cord in diamonds
  tanto() {
    const K = new Kit(), tip = [-0.2440, 0.0085];
    chisel(K, { spine: [[-0.060, 0.0165], [-0.150, 0.0160], [-0.231, 0.0152], tip], edge: [[-0.060, -0.0135], [-0.150, -0.0140], [-0.2140, -0.0142], tip], h: 0.0029, grind: 0.62, band: 0.46, wave: 0.17, fuller: { a: [-0.082, 0.0098], b: [-0.206, 0.0092], w: 0.0034, d: 0.0011, glow: true } });
    K.slab('brass', oval(0.0044, 0.0166, 0, 0.0015, 4.5, 24), -0.0690, -0.0590, 0.0010);
    K.slab('tang', oval(0.0170, 0.0240, 0, 0.0008, 4.4, 40), -0.0612, -0.0562, 0.0013); for (const x of [-1, 1]) for (const y of [-1, 1]) K.turn('socket', [[0, -0.0618], [0.0024, -0.0618], [0.0024, -0.0556], [0, -0.0556]], 'z', [x * 0.0112, 0.0008 + y * 0.0158, 0], 14);
    grip(K, 'scale', [[-0.0565, 0.0100, 0.0138, 0.0005], [-0.030, 0.0098, 0.0134, 0], [0.005, 0.0096, 0.0131, 0], [0.036, 0.0100, 0.0136, 0], [0.0530, 0.0102, 0.0140, 0]], { e: 2.8 });
    cords(K, 'cord', -0.0530, 0.0500, 0.0099, 0.0135, 4.5, 0.0088, 0.0020, 2.8);
    K.pin('brass', 0.0026, 0.0246, 0, -0.0125, 0.0008);
    grip(K, 'tang', [[0.0522, 0.0112, 0.0150, 0], [0.0540, 0.0126, 0.0164, 0], [0.0602, 0.0128, 0.0167, 0], [0.0642, 0.0116, 0.0152, 0], [0.0664, 0.0080, 0.0112, 0]], { e: 2.8, step: 1 });
    return K.done(tip, -0.069);
  },
  // 22 cm clip-point bowie: brass-lined spine, gilded fuller, S guard with ball ends, rosewood coffin handle, brass pins and butt
  bowie() {
    const K = new Kit(), tip = [-0.2860, 0.0040];
    blade(K, { spine: [[-0.066, 0.0205], [-0.196, 0.0205], ...qb([-0.196, 0.0205], [-0.236, 0.0065], tip, 14).slice(1)], edge: [[-0.066, -0.0190], [-0.178, -0.0240], ...qb([-0.178, -0.0240], [-0.250, -0.0275], tip, 14).slice(1)], h: 0.0031, grind: 0.52, band: 0.28, n: 64, fuller: { a: [-0.088, 0.0118], b: [-0.192, 0.0118], w: 0.0068, d: 0.0014, glow: true } });
    K.plate('brass', [[-0.072, 0.0225], [-0.188, 0.0225], [-0.194, 0.0190], [-0.072, 0.0190]], 0.0076, 0, 0.0009);
    for (const s of [-1, 1]) {
      const R = [], path = [[0.004, -0.0665, 0.0074], [0.016, -0.0665, 0.0068], [0.027, -0.0668 - (s > 0 ? 0.0016 : -0.0010), 0.0056], [0.036, -0.0672 - (s > 0 ? 0.0056 : -0.0044), 0.0046], [0.0415, -0.0672 - (s > 0 ? 0.0100 : -0.0080), 0.0040]];
      for (const [y, z, r] of path) R.push(Array.from({ length: 18 }, (_, k) => { const a = TAU * k / 18; return [r * cos(a), s * y, z + r * 0.80 * sin(a)]; })); K.skin(R, 'brass', { crease: 60 });
      const b = path[4], g = new THREE.SphereGeometry(0.0058, 16, 12); g.translate(0, s * (b[0] + 0.0030), b[1] - s * 0.0010); K.put('brass', g, 80);
    }
    K.slab('brass', oval(0.0098, 0.0225, 0, 0, 4, 32), -0.0712, -0.0618, 0.0016);
    grip(K, 'wood', [[-0.0622, 0.0106, 0.0158, 0], [-0.050, 0.0116, 0.0167, 0], [-0.024, 0.0125, 0.0171, 0], [0.006, 0.0122, 0.0162, 0], [0.030, 0.0126, 0.0177, 0], [0.050, 0.0134, 0.0204, 0], [0.0592, 0.0126, 0.0193, 0]], { e: 3.3, n: 40, crease: 60 });
    for (const z of [-0.040, -0.008, 0.036]) { K.pin('brass', 0.0036, 0.0262, 0, z, 0.0007); K.pin('glow', 0.0014, 0.0280, 0, z, 0.0002); }
    grip(K, 'brass', [[0.0585, 0.0130, 0.0197, 0], [0.0602, 0.0141, 0.0210, 0], [0.0668, 0.0139, 0.0206, 0], [0.0712, 0.0114, 0.0168, 0], [0.0732, 0.0068, 0.0102, 0]], { e: 3.1, n: 40, step: 1 });
    return K.done(tip, -0.074);
  },
  // 37 cm blade, weight forward, wind drawn along the flats, bolted walnut scales on a full tang, cord through the butt
  machete() {
    const K = new Kit(), tip = [-0.4400, 0.0100];
    blade(K, { spine: [[-0.052, 0.0160], [-0.330, 0.0262], ...qb([-0.330, 0.0262], [-0.418, 0.0296], tip, 14).slice(1)], edge: [[-0.052, -0.0160], [-0.180, -0.0180], ...qb([-0.180, -0.0180], [-0.270, -0.0220], [-0.345, -0.0320], 10).slice(1), ...qb([-0.345, -0.0320], [-0.428, -0.0372], tip, 14).slice(1)], h: 0.0022, grind: 0.34, band: 0.42, n: 76, taper: 0.5 });
    const wind = (z0, z1, y0, y1, am, ph) => Array.from({ length: 34 }, (_, i) => { const u = i / 33; return [lerp(z0, z1, u), lerp(y0, y1, u) + am * sin(u * TAU * 1.2 + ph)]; });
    etch(K, 'glow', wind(-0.092, -0.392, 0.0088, 0.0150, 0.0026, 0), 0.0021, 0.00222); etch(K, 'glow', wind(-0.118, -0.338, 0.0010, 0.0040, 0.0023, 0.5), 0.0017, 0.00222); etch(K, 'glow', wind(-0.150, -0.292, -0.0048, -0.0060, 0.0017, 1), 0.0013, 0.00222);
    const hp = [[-0.0600, 0.0162], ...qb([-0.058, 0.0165], [0.010, 0.0205], [0.066, 0.0140], 10), ...qb([0.066, 0.0140], [0.086, 0.0110], [0.088, -0.0060], 6).slice(1), ...qb([0.088, -0.0060], [0.086, -0.0250], [0.070, -0.0215], 6).slice(1), ...qb([0.070, -0.0215], [0.045, -0.0140], [0.010, -0.0175], 8).slice(1), ...qb([0.010, -0.0175], [-0.030, -0.0200], [-0.050, -0.0190], 6).slice(1), [-0.0600, -0.0162]];
    K.plate('tang', hp, 0.0044, 0, 0.0006);
    const sc = hp.slice(1, -1).map(([z, y]) => [z + (z < -0.04 ? 0.0035 : z > 0.07 ? -0.0018 : 0), y * 0.93]); for (const s of [-1, 1]) { K.plate('wood', sc, 0.0108, s * 0.0075, 0.0044, 60); }
    for (const [z, y] of [[-0.040, -0.001], [0.004, 0.001], [0.046, -0.001]]) { K.pin('pin', 0.0042, 0.0262, y, z, 0.0004); K.pin('socket', 0.0018, 0.0268, y, z, 0.0001); }
    const g = new THREE.TorusGeometry(0.0125, 0.0016, 8, 30); g.scale(1, 1.25, 1); g.rotateY(PI / 2); g.rotateX(0.55); g.translate(0, -0.0205, 0.0930); K.put('cord', g, 80); K.turn('cord', [[0, -0.005], [0.0028, -0.005], [0.0036, 0], [0.0028, 0.005], [0, 0.005]], 'y', [0, -0.0345, 0.1015], 12, 60);
    return K.done(tip, -0.060);
  },
  // tomahawk: bearded bit with a window, back spike, langets, contoured G10 scales; heat glows out of the cracks in the cheeks
  tomahawk() {
    const K = new Kit(), H = 0.0044, bit = qb([-0.2340, -0.1090], [-0.2950, -0.1245], [-0.3490, -0.1000], 20), top = bit.map(([z, y], i) => [z + (0.2915 + z) * -0.06, y + 0.0185 - 0.004 * abs(i / 20 - 0.5)]);
    const outer = [[-0.3085, 0.0175], [-0.3100, -0.0140], ...qb([-0.3100, -0.0140], [-0.3135, -0.0590], top[20], 10).slice(1)], inner = [...qb(top[0], [-0.2670, -0.0600], [-0.2555, -0.0140], 10), [-0.2535, 0.0175]];
    const sh = new THREE.Shape([...outer, ...top.slice(1, -1).reverse(), ...inner].map(([z, y]) => new THREE.Vector2(-z, y))), win = [...qb([-0.2715, -0.0280], [-0.2700, -0.0540], [-0.2815, -0.0720], 8), ...qb([-0.2815, -0.0720], [-0.2965, -0.0560], [-0.2960, -0.0280], 8).slice(1)];
    sh.holes.push(new THREE.Path(win.map(([z, y]) => new THREE.Vector2(-z, y)))); const hg = new THREE.ExtrudeGeometry(sh, { depth: 2 * H - 0.0024, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelOffset: -0.0012, bevelSegments: 2, curveSegments: 1 }); hg.translate(0, 0, -(H - 0.0012)); hg.rotateY(PI / 2); K.put('head', hg, 34);
    K.skin(bit.map(([z, y], i) => { const [a, b] = top[i]; return [[-H * 0.93, b + 0.0006, a], [-H * 0.30, lerp(b, y, 0.62), lerp(a, z, 0.62)], [0, y, z], [H * 0.30, lerp(b, y, 0.62), lerp(a, z, 0.62)], [H * 0.93, b + 0.0006, a]]; }), ['head', 'edge', 'edge', 'head', 'head'], { crease: 20 });
    const sp = [[0.0120, -0.2810, 0.0074, 0.0205], [0.0300, -0.2812, 0.0066, 0.0170], [0.0480, -0.2806, 0.0054, 0.0128], [0.0660, -0.2780, 0.0038, 0.0082], [0.0800, -0.2720, 0.0022, 0.0040], [0.0880, -0.2662, 0.0003, 0.0005]]; K.skin(sp.map(([y, z, a, b]) => [[-a, y, z - b * 0.35], [0, y, z - b], [a, y, z - b * 0.35], [a, y, z + b * 0.35], [0, y, z + b], [-a, y, z + b * 0.35]]), 'head', { crease: 22 });
    const X = H + 0.0002; for (const [pts, w] of [[[[-0.3030, 0.0060], [-0.2985, -0.0055], [-0.3035, -0.0150], [-0.3005, -0.0270], [-0.3065, -0.0410], [-0.3075, -0.0580], [-0.3150, -0.0740], [-0.3165, -0.0880]], 0.0023], [[[-0.2610, 0.0050], [-0.2650, -0.0070], [-0.2612, -0.0195], [-0.2640, -0.0390], [-0.2605, -0.0600], [-0.2530, -0.0800]], 0.0021], [[[-0.3005, -0.0270], [-0.2990, -0.0240], [-0.2975, -0.0235]], 0.0012], [[[-0.3075, -0.0580], [-0.3010, -0.0680], [-0.2960, -0.0850]], 0.0014]]) etch(K, 'glow', pts, w, X, 0.0005);
    K.plate('tang', [[-0.2560, 0.0125], [-0.2560, -0.0125], [-0.1500, -0.0115], ...qb([-0.1500, -0.0115], [-0.0500, -0.0150], [0.0200, -0.0140], 8).slice(1), ...qb([0.0200, -0.0140], [0.0480, -0.0150], [0.0660, -0.0240], 6).slice(1), [0.0730, -0.0180], ...qb([0.0730, -0.0180], [0.0700, 0.0100], [0.0560, 0.0140], 6).slice(1), ...qb([0.0560, 0.0140], [-0.0300, 0.0170], [-0.1200, 0.0135], 8).slice(1)], 0.0064, 0, 0.0009);
    // scales in short blocks: the gaps between them are the grip's cross grooves
    const lo = [[-0.1300, -0.0102], [-0.0500, -0.0132], [0.0200, -0.0126], [0.0460, -0.0140], [0.0620, -0.0200]], hi = [[-0.1300, 0.0118], [-0.0300, 0.0150], [0.0530, 0.0122], [0.0640, 0.0060]];
    for (const s of [-1, 1]) { const cut = [-0.1300, -0.0700, ...Array.from({ length: 10 }, (_, i) => -0.0610 + i * 0.0092), 0.0400, 0.0620]; for (let i = 0; i < cut.length - 1; i++) { const a = cut[i] + 0.0005, b = cut[i + 1] - 0.0005, m = Math.max(1, Math.round((b - a) / 0.012)), P = []; for (let k = 0; k <= m; k++) { const z = lerp(a, b, k / m); P.push([z, pick(lo, z)]); } for (let k = m; k >= 0; k--) { const z = lerp(a, b, k / m); P.push([z, pick(hi, z)]); } K.plate('scale', P, 0.0092, s * 0.0077, 0.0022, 50); } }
    for (const z of [-0.1160, -0.0850, 0.0500]) { K.pin('pin', 0.0036, 0.0246, z > 0 ? -0.001 : 0.0004, z, 0.0005); K.pin('socket', 0.0015, 0.0254, z > 0 ? -0.001 : 0.0004, z, 0.0001); }
    K.slab('tang', [[-0.0105, 0.0175], [-0.0140, 0.0130], [-0.0140, -0.0120], [-0.0105, -0.0165], [0.0105, -0.0165], [0.0140, -0.0120], [0.0140, 0.0130], [0.0105, 0.0175]], -0.3090, -0.2530, 0.0018);
    for (const s of [-1, 1]) K.plate('tang', [[-0.2560, 0.0072], [-0.1800, 0.0060], [-0.1740, 0], [-0.1800, -0.0060], [-0.2560, -0.0072]], 0.0026, s * 0.0044, 0.0008); for (const z of [-0.1880, -0.2220]) K.pin('pin', 0.0026, 0.0116, 0, z, 0.0009);
    return K.done([-0.3200, -0.0960], -0.2600);
  },
  // HX-9: finned heat-sink guard, ceramic body with cooling slots, molten edge and a lit core channel, heat rings, screw-in cell
  hotblade() {
    const K = new Kit(), tip = [-0.2960, 0.0060];
    blade(K, { spine: [[-0.084, 0.0185], [-0.206, 0.0205], [-0.2560, 0.0155], tip], edge: [[-0.084, -0.0150], [-0.226, -0.0195], ...qb([-0.226, -0.0195], [-0.2640, -0.0190], tip, 10).slice(1)], h: 0.0034, grind: 0.50, band: 0.50, n: 60, mats: { edge: 'glow' }, fuller: { a: [-0.098, 0.0062], b: [-0.234, 0.0066], w: 0.0050, d: 0.0016, glow: true } });
    for (let i = 0; i < 6; i++) { const z = -0.1080 - i * 0.0172; for (const s of [-1, 1]) K.plate('socket', [[z, 0.0118], [z - 0.0096, 0.0118], [z - 0.0126, 0.0152], [z - 0.0030, 0.0152]], 0.0006, s * 0.0034, 0.0001); }
    const gp = [[-0.0540, 0.0195], [-0.0620, 0.0275], [-0.0840, 0.0245], [-0.0920, 0.0165], [-0.0920, -0.0135], [-0.0840, -0.0265], [-0.0660, -0.0325], [-0.0560, -0.0215]];
    K.plate('tang', gp, 0.0124, 0, 0.0020); for (let i = 0; i < 6; i++) { const z = -0.0610 - i * 0.0050, a = pick([[-0.0540, 0.0180], [-0.0620, 0.0250], [-0.0840, 0.0222], [-0.0920, 0.0145]], z), b = pick([[-0.0560, -0.0195], [-0.0660, -0.0298], [-0.0840, -0.0240], [-0.0920, -0.0118]], z); K.plate('tang', [[z - 0.0013, a], [z + 0.0013, a], [z + 0.0013, b], [z - 0.0013, b]], 0.0212, 0, 0.0005); }
    for (const z of [-0.0635, -0.0735, -0.0835]) for (const s of [-1, 1]) K.plate('glow', [[z - 0.0009, 0.0090], [z + 0.0009, 0.0090], [z + 0.0009, -0.0100], [z - 0.0009, -0.0100]], 0.0004, s * 0.0064, 0);
    grip(K, 'rubber', [[-0.0550, 0.0122, 0.0150, 0], [-0.040, 0.0128, 0.0156, 0], [-0.010, 0.0137, 0.0167, 0], [0.018, 0.0137, 0.0167, 0], [0.044, 0.0128, 0.0156, 0], [0.0525, 0.0124, 0.0152, 0]], { e: 2.7, grooves: Array.from({ length: 13 }, (_, i) => -0.0410 + i * 0.0068).filter((_, i) => i !== 5 && i !== 9), depth: 0.0010, w: 0.0013 });
    for (const z of [-0.0070, 0.0202]) K.skin([-0.0017, -0.0009, 0.0009, 0.0017].map((d, i) => oval(0.0139 + (i % 3 ? 0.0009 : 0), 0.0169 + (i % 3 ? 0.0009 : 0), z + d, 0, 2.7)), 'glow', { crease: 40 });
    grip(K, 'tang', [[0.0520, 0.0128, 0.0150, 0], [0.0536, 0.0142, 0.0164, 0], [0.0640, 0.0142, 0.0164, 0], [0.0655, 0.0126, 0.0148, 0], [0.0692, 0.0126, 0.0148, 0], [0.0710, 0.0104, 0.0124, 0]], { e: 2.2, step: 1 });
    for (let i = 0; i < 14; i++) { const a = TAU * i / 14; const g = new THREE.BoxGeometry(0.0022, 0.0018, 0.0092); g.rotateZ(a); g.translate(0.0142 * cos(a), 0.0164 * sin(a), 0.0588); K.put('tang', g); }
    K.turn('glow', [[0, 0.0706], [0.0052, 0.0706], [0.0052, 0.0718], [0, 0.0720]], 'z', [0, 0, 0], 18);
    return K.done(tip, -0.094);
  },
};
const cache = new Map();
export const BLADE_KINDS = new Set(Object.keys(MAKE));
/** { parts: { material: geometry }, tip: [z, y], base: z of the blade's root } — shared geometry, clone before baking anything in. */
export function buildBlade(kind) { if (!cache.has(kind)) cache.set(kind, MAKE[kind]()); return cache.get(kind); }
