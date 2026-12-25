// ============================================================
// GREYZONE — blade models built in code: 戦闘ナイフ, 黒鉄, 荒鷲, 野分, 戦斧, HX-9, 氷柱, 揚羽 (the karambit and the hammer are GLBs, tools/blender/melee.py).
// Every blade is a real section swept along its length — spine chamfer, flats, fuller, primary bevel running in at the ricasso,
// a narrow sharpening bevel, a false edge on the back — and every grip is made of what it would be made of: leather washers,
// silk over ray skin, bolted scales on a tang. Tip toward -Z, edge down (-Y), grip centred on the origin.
// buildBlade(kind) → { parts: { material name: BufferGeometry }, tip, base }: one mesh per material, metal parts apart from the
// grip so weapon skins (skins.js) still find the steel. Built once per kind, then cached. Surfaces: blade-finish.js.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { creases } from './blade-finish.js';

const { PI, cos, sin, abs, sign, min, max, hypot, sqrt, exp } = Math, TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Piecewise-linear lookup through [[x, y], …] sorted either way. */
const pick = (K, x) => { for (let i = 0; i < K.length - 1; i++) { const [a, p] = K[i], [b, q] = K[i + 1]; if ((x - a) * (x - b) <= 0) return a === b ? p : lerp(p, q, (x - a) / (b - a)); } return abs(x - K[0][0]) < abs(x - K[K.length - 1][0]) ? K[0][1] : K[K.length - 1][1]; };
/** Quadratic curve, n segments. */
const qb = (a, c, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });

/** Collects triangles per material and turns them into creased geometries that know their corners (blade-finish.js). */
class Kit {
  constructor() { this.by = {}; }
  /** o: { crease, groups: smoothing group per triangle, warp: (x, y, z) → [x, y, z] } */
  put(mat, geo, crease = 38, { groups = null, warp = null } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'aP') g.deleteAttribute(k);
    if (warp) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...warp(p.getX(i), p.getY(i), p.getZ(i))); }
    crisp(g, cos(crease * PI / 180), groups); creases(g, { groups });
    if (!g.attributes.aP) { const p = g.attributes.position, n = g.attributes.normal, P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { P[i * 3] = p.getZ(i); P[i * 3 + 1] = abs(n.getX(i)) < abs(n.getY(i)) ? p.getX(i) : p.getY(i); } g.setAttribute('aP', new THREE.BufferAttribute(P, 3)); }
    (this.by[mat] ||= []).push(g); return this;
  }
  /**
   * Rings of [x, y, z] skinned into a solid. mats: one name, a name per ring segment, or (segment, ring) → name. strips: smoothing group per
   * segment. aP = way along the rings, way round from vertex `zero` (both: 1 = the same sign on both sides), spill per vertex.
   */
  skin(rings, mats, { crease = 38, caps = true, strips = null, zero = 0, both = false, spill = null, warp = null } = {}) {
    const n = rings[0].length, out = {}, M = typeof mats === 'function' ? mats : Array.isArray(mats) ? (i) => mats[i] : () => mats, dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mid = (R) => [0, 1, 2].map((k) => R.reduce((s, p) => s + p[k], 0) / n); let vol = 0;
    const S = [0], C = rings.map(mid); for (let r = 1; r < rings.length; r++) S[r] = S[r - 1] + dist(C[r], C[r - 1]);
    const D = rings.map((R) => { const d = new Array(n).fill(0), h = n >> 1; let a = 0; for (let k = 1; k <= h; k++) d[(zero + k) % n] = a += dist(R[(zero + k) % n], R[(zero + k - 1) % n]); a = 0; for (let k = 1; k < n - h; k++) d[(zero - k + n) % n] = (a += dist(R[(zero - k + n) % n], R[(zero - k + 1 + n) % n])) * (both ? 1 : -1); return d; });
    const V = (r, i) => [...rings[r][i], S[r], D[r][i], spill ? spill[i] : 0], ctr = (r) => [...C[r], S[r], 1, 0];
    const T = (m, g, a, b, c) => { if (hypot(...cross(sub(b, a), sub(c, a))) < 1e-12) return; const o = out[m] ||= { v: [], g: [] }; o.v.push(a, b, c); o.g.push(g); vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); };
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, g = strips ? strips[i] : 0, m = M(i, r), A = V(r, i), B = V(r, j), Q = V(r + 1, j), E = V(r + 1, i); T(m, g, A, B, Q); T(m, g, A, Q, E); }
    if (caps) for (const [r, f] of [[0, 1], [rings.length - 1, 0]]) { const c = ctr(r), m = M(0, min(r, rings.length - 2)); for (let i = 0; i < n; i++) { const a = V(r, i), b = V(r, (i + 1) % n); if (f) T(m, -1, c, b, a); else T(m, -1, c, a, b); } }
    for (const [m, { v, g }] of Object.entries(out)) {
      const p = new Float32Array(v.length * 3), q = new Float32Array(v.length * 3), geo = new THREE.BufferGeometry();
      v.forEach((w, i) => { const t = i - i % 3, k = vol < 0 && i % 3 ? t + 3 - i % 3 : i; p.set(w.slice(0, 3), k * 3); q.set(w.slice(3), k * 3); });
      geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('aP', new THREE.BufferAttribute(q, 3)); this.put(m, geo, crease, { groups: strips ? g : null, warp });
    }
    return this;
  }
  /** Outline [z, y] with thickness along x, all edges bevelled. holes: more outlines. */
  plate(mat, pts, w, x = 0, bevel = 0.0008, crease = 38, { holes = [], warp = null } = {}) {
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(-z, y))));
    const g = new THREE.ExtrudeGeometry(s, { depth: max(1e-5, w - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 1 });
    g.translate(0, 0, -(w - 2 * bevel) / 2); g.rotateY(PI / 2); g.translate(x, 0, 0); return this.put(mat, g, crease, { warp });
  }
  /** Outline [x, y] extruded from z0 to z1. */
  slab(mat, pts, z0, z1, bevel = 0.001, crease = 38, { holes = [], warp = null } = {}) {
    const w = abs(z1 - z0), s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ExtrudeGeometry(s, { depth: max(1e-5, w - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 1 });
    g.translate(0, 0, min(z0, z1) + bevel); return this.put(mat, g, crease, { warp });
  }
  /** Lathe: prof = [[radius, along]…]; axis 'x' | 'y' | 'z' through c. */
  turn(mat, prof, axis = 'z', c = [0, 0, 0], seg = 24, crease = 38, squash = 1) {
    const g = new THREE.LatheGeometry(prof.map(([r, a]) => new THREE.Vector2(max(r, 1e-5), a)), seg);
    if (axis === 'z') g.rotateX(PI / 2); else if (axis === 'x') g.rotateZ(-PI / 2); if (squash !== 1) g.scale(1, squash, 1); g.translate(...c); return this.put(mat, g, crease);
  }
  /** Domed or flat pin across the grip. */
  pin(mat, r, w, y, z, dome = 0.0006) { return this.turn(mat, [[0, -w / 2 - dome], [r * 0.7, -w / 2 - dome * 0.6], [r, -w / 2 + dome * 0.4], [r, w / 2 - dome * 0.4], [r * 0.7, w / 2 + dome * 0.6], [0, w / 2 + dome]], 'x', [0, y, z], 18, 50); }
  ball(mat, r, c, s = [1, 1, 1], crease = 80) { const g = new THREE.SphereGeometry(r, 18, 12); g.scale(...s); g.translate(...c); return this.put(mat, g, crease); }
  /** Round cord along points. */
  rope(mat, pts, r, { seg = 9, n = 40, closed = false } = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), f = c.computeFrenetFrames(n, closed), R = [];
    for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), k = i % (closed ? n : 1e9), N = f.normals[k], B = f.binormals[k], e = closed ? 1 : min(1, 0.45 + min(i, n - i) * 0.4); R.push(Array.from({ length: seg }, (_, j) => { const a = TAU * j / seg, u = cos(a) * r * e, v = sin(a) * r * e; return [p.x + N.x * u + B.x * v, p.y + N.y * u + B.y * v, p.z + N.z * u + B.z * v]; })); }
    return this.skin(R, mat, { crease: 80, caps: !closed });
  }
  done(tip, base) {
    const parts = {}; for (const [m, l] of Object.entries(this.by)) { const g = mergeGeometries(l); boxUV(g); parts[m] = g; }
    return { parts, tip, base };
  }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Normals of a triangle soup: smooth across faces of one group that meet at less than the crease angle (c = its cosine), hard elsewhere. */
function crisp(geo, c, grp = null) {
  const p = geo.attributes.position.array, n = p.length / 9, F = new Float32Array(n * 3), A = new Float32Array(n), N = new Float32Array(p.length), at = new Map(), key = new Float64Array(n * 3), q = (x) => Math.round((x + 0.6) * 1e5);
  for (let i = 0; i < n; i++) {
    const o = i * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = hypot(x, y, z) || 1e-20;
    F[i * 3] = x / l; F[i * 3 + 1] = y / l; F[i * 3 + 2] = z / l; A[i] = l;
    for (let k = 0; k < 3; k++) { const j = o + k * 3, h = (q(p[j]) * 131072 + q(p[j + 1])) * 131072 + q(p[j + 2]); key[i * 3 + k] = h; const L = at.get(h); if (L) L.push(i); else at.set(h, [i]); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    let x = 0, y = 0, z = 0; const a = F[i * 3], b = F[i * 3 + 1], d = F[i * 3 + 2];
    for (const f of at.get(key[i * 3 + k])) { if (grp && grp[f] !== grp[i]) continue; const u = F[f * 3], v = F[f * 3 + 1], w = F[f * 3 + 2]; if (u * a + v * b + w * d >= c) { const m = A[f]; x += u * m; y += v * m; z += w * m; } }
    const l = hypot(x, y, z), o = i * 9 + k * 3; if (l > 1e-20) { N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; } else if (A[i] > 1e-19) { N[o] = a; N[o + 1] = b; N[o + 2] = d; }
    else {      // a triangle without area faces nowhere: it takes the side of what touches it (a normal of 0 is a NaN pixel, and the bloom makes a black screen of that)
      for (const f of at.get(key[i * 3 + k])) { x += F[f * 3] * A[f]; y += F[f * 3 + 1] * A[f]; z += F[f * 3 + 2] * A[f]; }
      const m = hypot(x, y, z); if (m > 1e-20) { N[o] = x / m; N[o + 1] = y / m; N[o + 2] = z / m; } else N[o] = 1;
    }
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
  for (const g of grooves) for (const q of [...zs]) if (abs(q - g) < w * 1.5) zs.delete(q); for (const g of grooves) for (const d of [-1.5, -0.95, -0.4, 0.4, 0.95, 1.5]) zs.add(g + d * w);
  const at = (z, k) => pick(S.map((s) => [s[0], s[k] ?? 0]), z), L = [...zs].filter((z) => (z - z0) * (z - z1) <= 1e-12).sort((a, b) => (a - b) * sign(z1 - z0));
  return K.skin(L.map((z) => { let d = 0; for (const g of grooves) { const u = abs(z - g) / w; if (u < 1.4) d = depth * (u < 0.6 ? 1 : 0.62); } return oval(at(z, 1) - d, at(z, 2) - d, z, at(z, 3), e, n); }), mat, { crease });
}

const arcLen = (c) => { const L = [0]; for (let i = 1; i < c.length; i++) L.push(L[i - 1] + hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); return L; };
const along = (c, t) => { const L = arcLen(c), s = t * L[L.length - 1]; let i = 0; while (i < L.length - 2 && L[i + 1] < s) i++; const u = (s - L[i]) / (L[i + 1] - L[i] || 1); return [lerp(c[i][0], c[i + 1][0], u), lerp(c[i][1], c[i + 1][1], u)]; };
/**
 * Blade, ground the way a maker would. spine / edge: [[z, y]…] from the root to the shared point; arc: stations follow the outlines instead
 * of z (cut points, hooks). h: half thickness · grind: height of the primary bevel (share of the width) · hollow: how far it is scooped out ·
 * band: width of the sharpening bevel (m), lip: half thickness where it starts · ricasso: length left square at the guard, plunge: how fast
 * the grind runs in · swedge: [z from, z to, share] false edge on the back · fuller: { a, b: [z, y], w, d, glow: width of the light at its
 * bottom } · teeth: { from, to, n, d } · part names: flat (above the grind), body (primary bevel), edge, glow.
 */
function blade(K, { spine, edge, arc = false, h, taper = 0.45, grind = 0.5, hollow = 0, band = 0.0013, lip = 0.0004, ricasso = 0, plunge = 0.004, swedge = null, fuller: F = null, teeth = null, n = 56, flat = 'flat', body = 'body', edgeM = 'edge', glow = 'glow' }) {
  const z0 = spine[0][0], tip = spine[spine.length - 1], L = abs(tip[0] - z0), ts = new Set(); for (let i = 0; i <= n; i++) ts.add(1 - (1 - i / n) ** 1.45);
  const more = (za, zb, m) => { for (let i = 0; i <= m; i++) { const t = (z0 - lerp(za, zb, i / m)) / L; if (t > 0 && t < 1) ts.add(t); } };
  if (ricasso) more(z0 - ricasso + 0.001, z0 - ricasso - plunge - 0.005, 14); if (F) { more(F.a[0] + 0.0004, F.a[0] - F.w * 0.6, 7); more(F.b[0] + F.w * 0.6, F.b[0] - 0.0004, 7); } if (teeth) more(teeth.from, teeth.to, teeth.n * 9); if (swedge) more(swedge[0] + 0.001, swedge[0] - 0.012, 7);
  const T = [...ts].sort((a, b) => a - b).filter((t, i, A) => !i || t - A[i - 1] > 1.2e-4), rings = [], ric = [], gw = F?.glow ? min(0.45, F.glow / F.w) : 0.14, U = [-1, -0.80, -0.46, -gw, gw, 0.46, 0.80, 1];
  for (const t of T) {
    const last = t > 1 - 1e-9, z = lerp(z0, tip[0], t), S = last ? tip : arc ? along(spine, t) : [z, pick(spine, z)], E = last ? tip : arc ? along(edge, t) : [z, pick(edge, z)];
    let bd = band; if (teeth && z < teeth.from && z > teeth.to) { const u = ((z - teeth.from) / (teeth.to - teeth.from) * teeth.n) % 1, c = 1 - (2 * u - 1) ** 2; E[1] += teeth.d * c; bd = band * (1.5 + 0.7 * c); }
    const W = max(1e-5, hypot(S[0] - E[0], S[1] - E[1])), H = last ? 1e-5 : h * (1 - taper * t ** 2.4) * min(1, 0.16 + (1 - t) * 16), r = (k) => (ricasso ? ss(z0 - ricasso, z0 - ricasso - plunge, z - (1 - k) * plunge * 0.5) : 1), sw = swedge && !last ? ss(swedge[0], swedge[0] - 0.007, z) * ss(swedge[1] - 0.004, swedge[1] + 0.012, z) : 0;
    const kc = 1 - min(0.0009 / W, 0.18), kt = lerp(kc, 1 - (swedge?.[2] || 0), sw), xs = lerp(H * 0.55, min(H * 0.5, 0.0003), sw), kg = min(grind, kt - 0.03), kb = min(kg * 0.9, lerp(0.0008, bd, r(0)) / W), hb = min(H * 0.8, lip);
    let kf = (kg + kt) / 2, wf = 1e-4, d = 0;
    if (F && !last) { const u = (S[0] - F.a[0]) / (F.b[0] - F.a[0]), e = min(abs(S[0] - F.a[0]), abs(S[0] - F.b[0])) / (F.w / 2), c = lerp(F.a[1], F.b[1], min(1, max(0, u))); kf = (c - E[1]) / (S[1] - E[1] || 1e-6); if (u > 0 && u < 1) { const q = e < 1 ? sqrt(max(0, 1 - (1 - e) ** 2)) : 1; wf = max(1e-4, F.w / 2 / W * q); d = min(H * 0.8, F.d * q); } kf = min(kt - wf - 0.004, max(kg + wf + 0.004, kf)); }
    const g = (k) => lerp(hb, H, (k - kb) / max(1e-6, kg - kb)) - hollow * sin(PI * min(1, max(0, (k - kb) / max(1e-6, kg - kb)))), P = (x, k) => [x, lerp(E[1], S[1], k), lerp(E[0], S[0], k)], kq = [kg, lerp(kb, kg, 0.66), lerp(kb, kg, 0.33), kb];
    const side = [[xs, 1], [H, kt], ...U.map((u) => [H - d * sqrt(max(0, 1 - u * u)), kf - u * wf]), [H, kg], ...kq.slice(1).map((k) => [lerp(H, max(1e-5, g(k)), r(k)), k]), [lerp(H * 0.6, 0, r(0)), 0]];
    rings.push([...side.map(([x, k]) => P(x, k)), ...side.slice().reverse().map(([x, k]) => P(-x, k))]); ric.push(r(0) < 0.5);
  }
  const half = (i) => (i < 2 || i === 9 ? flat : i < 9 ? (i === 5 && F?.glow ? glow : flat) : i < 13 ? body : edgeM), strip = (i) => (i === 0 ? 0 : i === 1 || i === 9 ? 1 : i < 9 ? 2 : i < 13 ? 3 : 4), M = (i, q) => { const k = i < 14 ? i : i > 14 && i < 29 ? 28 - i : -1; if (k < 0 || (ric[q] && k > 9)) return flat; return half(k); };
  const strips = Array.from({ length: 30 }, (_, i) => (i < 14 ? strip(i) : i === 14 ? 9 : i === 29 ? 19 : 10 + strip(28 - i))), sp = [0, 0.05, 0.2, 0.5, 0.85, 1, 1, 0.85, 0.5, 0.2, 0, 0, 0, 0, 0], spill = F?.glow ? [...sp, ...sp.slice().reverse()] : null;
  return K.skin(rings, M, { crease: 34, strips, zero: 14, both: true, spill });
}

/** Flat braid wound both ways round an oval grip (柄巻): the two tapes cross on the flats, fold there and ride over one another by turns; diamonds stay open between. */
function wrap(K, mat, z0, z1, hx, hy, { crossings = 7, width = 0.0085, h = 0.0015, e = 2.7, cy = 0 } = {}) {
  const N = crossings * 16, turns = crossings / 2, thick = 0.00080, step = abs(z1 - z0) / crossings, at = (f, t) => (typeof f === 'function' ? f(lerp(z0, z1, t)) : f);
  for (const d of [1, -1]) {
    const R = [];
    for (let i = 0; i <= N; i++) {
      const c = i / N * crossings, t = (c + 0.70 * sin(TAU * c) / TAU) / crossings, near = abs(c - Math.round(c)), fold = exp(-((near / 0.17) ** 2)), over = (Math.round(c) % 2 ? 1 : -1) * d > 0 ? 1 : 0, a = d * PI * c, z = lerp(z0, z1, t), ww = width * (1 - 0.42 * fold), lift = 0.0003 + fold * (over ? 0.0021 : 0.0008), n = 7, tilt = 0.42 * fold;
      R.push([...Array.from({ length: n }, (_, k) => [k / (n - 1) - 0.5, 1]), ...Array.from({ length: n }, (_, k) => [0.5 - k / (n - 1), 0])].map(([u, top]) => {
        const rx = at(hx, t), ry = at(hy, t), R0 = (rx + ry) / 2, round = PI * R0, adv = step * (1 + 0.70 * cos(TAU * c)), s = hypot(round, adv), da = -d * u * ww * (adv / s) / R0, dz = u * ww * (round / s), b = a + da, cb = cos(b), sb = sin(b), q = lift + (top ? thick * (1 - 0.55 * (2 * u) ** 4) : -0.0002) + u * tilt * ww * 0.5;
        return [(rx + q) * sign(cb) * abs(cb) ** (2 / e), cy + (ry + q) * sign(sb) * abs(sb) ** (2 / e), z + dz * sign(z1 - z0)];
      }));
    }
    K.skin(R, mat, { crease: 50, zero: 3 });
  }
  return K;
}
/** Cord laid turn beside turn round an oval (whipping). */
function whip(K, mat, z0, z1, hx, hy, r, { e = 2.6, cy = 0 } = {}) {
  const turns = Math.round(abs(z1 - z0) / (r * 1.96)), N = turns * 22, R = [];
  for (let i = 0; i <= N; i++) { const t = i / N, a = TAU * turns * t, c = cos(a), s = sin(a), x = sign(c) * abs(c) ** (2 / e), y = sign(s) * abs(s) ** (2 / e), l = hypot(x, y); R.push(Array.from({ length: 8 }, (_, k) => { const b = TAU * k / 8, u = cos(b) * r, v = sin(b) * r; return [hx * x + x / l * (u + r * 0.7), cy + hy * y + y / l * (u + r * 0.7), lerp(z0, z1, t) + v]; })); }
  return K.skin(R, mat, { crease: 80 });
}
/** Strip of width w along a polyline [z, y], lying on the flats at x = ±X(z). */
function etch(K, mat, pts, w, X, t = 0.0004, warp = null) {
  const wid = (i) => w * (0.35 + 0.65 * sin(PI * min(1, max(0, i / (pts.length - 1))))) / 2, off = (i, s) => { const a = pts[max(i - 1, 0)], b = pts[min(i + 1, pts.length - 1)], L = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [pts[i][0] - (b[1] - a[1]) / L * s, pts[i][1] + (b[0] - a[0]) / L * s]; };
  for (const sx of [-1, 1]) K.skin(pts.map((_, i) => { const a = off(i, wid(i)), b = off(i, -wid(i)), x = X(pts[i][0]); return [[sx * (x - 0.0003), a[1], a[0]], [sx * (x + t), a[1], a[0]], [sx * (x + t), b[1], b[0]], [sx * (x - 0.0003), b[1], b[0]]]; }), mat, { crease: 20, warp });
}
/** Closed outline through points [a, b] rounded by Catmull-Rom. */
/** Open curve through points [a, b]. */
const smoothOpen = (pts, n = 24) => { const c = new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(a, b, 0))); return Array.from({ length: n + 1 }, (_, i) => { const p = c.getPoint(i / n); return [p.x, p.y]; }); };
const smoothLoop = (pts, n = 48) => { const c = new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(a, b, 0)), true); return Array.from({ length: n }, (_, i) => { const p = c.getPoint(i / n); return [p.x, p.y]; }); };

// ------------------------------------------------------------------ the blades
/** Half thickness of a blade's flats at z (same taper as blade()): inlays and etched lines lie on it. */
const flatAt = (o) => (z) => { const t = (o.spine[0][0] - z) / (o.spine[0][0] - o.spine[o.spine.length - 1][0]); return o.h * (1 - (o.taper ?? 0.45) * max(0, t) ** 2.4) * min(1, 0.16 + (1 - t) * 16); };
const MAKE = {
  // 17.5 cm clip point, black oxide, half serrated: round-ended fuller, false edge, square ricasso; stacked leather, steel guard and cap
  knife() {
    const K = new Kit(), tip = [-0.2340, -0.0012];
    blade(K, { spine: [[-0.0580, 0.0160], [-0.1560, 0.0160], ...qb([-0.1560, 0.0160], [-0.1960, 0.0076], tip, 14).slice(1)], edge: [[-0.0580, -0.0132], [-0.1720, -0.0138], ...qb([-0.1720, -0.0138], [-0.2130, -0.0132], tip, 14).slice(1)], h: 0.00240, grind: 0.50, hollow: 0.00012, band: 0.0013, lip: 0.00042, ricasso: 0.0110, plunge: 0.0045, swedge: [-0.1580, -0.2290, 0.36], fuller: { a: [-0.0760, 0.0102], b: [-0.1480, 0.0102], w: 0.0062, d: 0.00105 }, teeth: { from: -0.0755, to: -0.1085, n: 6, d: 0.0016 }, n: 60 });
    for (let i = 0; i < 6; i++) { const z = -0.0645 - i * 0.0020; K.plate('flat', [[z, 0.0156], [z - 0.0010, 0.0156], [z - 0.0010, 0.0166], [z, 0.0166]], 0.0040, 0, 0.0002); }      // thumb ridges
    K.slab('fit', oval(0.0119, 0.0288, 0, 0.0004, 2.5, 52), -0.0592, -0.0542, 0.0014, 38, { warp: (x, y, z) => [x, y, z - 0.0032 * (abs(y) / 0.0288) ** 2.2] });
    grip(K, 'spacer', [[-0.0546, 0.0118, 0.0146, 0], [-0.0522, 0.0119, 0.0148, 0]], { e: 2.3, step: 1 });
    grip(K, 'leather', [[-0.0522, 0.0116, 0.0144, 0], [-0.0440, 0.0126, 0.0157, 0], [-0.0200, 0.0136, 0.0169, 0], [0.0060, 0.0141, 0.0175, 0], [0.0280, 0.0137, 0.0169, 0], [0.0430, 0.0126, 0.0155, 0], [0.0486, 0.0119, 0.0147, 0]], { e: 2.3, grooves: [-0.0395, -0.0205, -0.0015, 0.0175, 0.0350], depth: 0.0014, w: 0.0015, n: 36, step: 0.0033 });
    grip(K, 'spacer', [[0.0486, 0.0120, 0.0149, 0], [0.0510, 0.0121, 0.0150, 0]], { e: 2.3, step: 1 });
    grip(K, 'fit', [[0.0508, 0.0128, 0.0156, 0], [0.0520, 0.0140, 0.0169, 0], [0.0620, 0.0140, 0.0169, 0], [0.0640, 0.0128, 0.0156, 0], [0.0644, 0.0118, 0.0146, 0]], { e: 2.3, step: 1, n: 40 });
    K.slab('pin', oval(0.0036, 0.0052, 0, 0, 2.6, 18), 0.0636, 0.0654, 0.0005); K.pin('pin', 0.0019, 0.0286, 0, 0.0570, 0.0002);
    return K.done(tip, -0.066);
  },
  // tanto: black forge skin above a bare polished bevel with its temper line; copper collar, iron openwork guard, silk over ray skin
  tanto() {
    const K = new Kit(), tip = [-0.2440, 0.0085], TB = 0.0252, TA = 0.0222;
    blade(K, { arc: true, spine: [[-0.0580, 0.0162], [-0.1500, 0.0158], [-0.2310, 0.0150], tip], edge: [[-0.0580, -0.0132], [-0.1500, -0.0139], [-0.2130, -0.0142], tip], h: 0.0034, taper: 0.30, grind: 0.60, band: 0.0007, lip: 0.00032, fuller: { a: [-0.0860, 0.0100], b: [-0.2010, 0.0094], w: 0.0044, d: 0.0015, glow: 0.0014 }, n: 60 });
    grip(K, 'copper', [[-0.0592, 0.0050, 0.0172, 0.0014], [-0.0720, 0.0044, 0.0166, 0.0014], [-0.0742, 0.0042, 0.0163, 0.0014], [-0.0748, 0.0036, 0.0157, 0.0014]], { e: 7, n: 40, step: 1, crease: 30 });      // habaki
    const ring = (k) => Array.from({ length: 72 }, (_, i) => { const a = TAU * i / 72, f = k * (1 + 0.040 * cos(4 * a)); return [TA * f * cos(a), TB * f * sin(a)]; });
    const ana = (s) => smoothLoop(s > 0 ? [[0.0118, 0], [0.0128, 0.0078], [0.0158, 0.0092], [0.0178, 0.0040], [0.0182, 0], [0.0178, -0.0040], [0.0158, -0.0092], [0.0128, -0.0078]] : [[-0.0118, 0], [-0.0130, 0.0056], [-0.0150, 0.0088], [-0.0166, 0.0054], [-0.0184, 0.0030], [-0.0172, 0], [-0.0184, -0.0030], [-0.0166, -0.0054], [-0.0150, -0.0088], [-0.0130, -0.0056]], 36);
    const mist = (s) => smoothLoop([[-0.0088, s * 0.0196], [0, s * 0.0212], [0.0088, s * 0.0196], [0.0094, s * 0.0206], [0, s * 0.0227], [-0.0094, s * 0.0206]], 30);
    K.slab('iron', ring(0.955), -0.0586, -0.0544, 0.0004, 34, { holes: [ana(1), ana(-1), mist(1), mist(-1)] }); K.slab('iron', ring(1), -0.0594, -0.0536, 0.0012, 34, { holes: [ring(0.915)] });      // guard and its raised rim
    for (const [a, b] of [[-0.0602, -0.0590], [-0.0540, -0.0528]]) K.slab('copper', oval(0.0098, 0.0186, 0, 0.0008, 2.7, 44), a, b, 0.0003);      // washers
    grip(K, 'iron', [[-0.0530, 0.0110, 0.0152, 0], [-0.0520, 0.0117, 0.0158, 0], [-0.0452, 0.0116, 0.0156, 0], [-0.0444, 0.0109, 0.0149, 0]], { e: 2.8, step: 1, n: 40 }); grip(K, 'copper', [[-0.0452, 0.0117, 0.0157, 0], [-0.0440, 0.0117, 0.0157, 0]], { e: 2.8, step: 1, n: 40 });
    grip(K, 'ray', [[-0.0446, 0.0101, 0.0139, 0], [-0.0200, 0.0097, 0.0134, 0], [0.0060, 0.0095, 0.0131, 0], [0.0340, 0.0099, 0.0137, 0], [0.0510, 0.0103, 0.0143, 0]], { e: 2.7, n: 40, step: 0.003 });
    wrap(K, 'cord', -0.0430, 0.0500, (z) => pick([[-0.0446, 0.0101], [0.0060, 0.0095], [0.0510, 0.0103]], z), (z) => pick([[-0.0446, 0.0139], [0.0060, 0.0131], [0.0510, 0.0143]], z), { crossings: 11, width: 0.0084, e: 2.7 });
    for (const [x, z] of [[1, -0.0165], [-1, 0.0100]]) { K.ball('gold', 0.01, [x * 0.0100, 0.0002, z], [0.13, 0.27, 0.92]); K.ball('gold', 0.01, [x * 0.0106, 0.0010, z - 0.0040], [0.10, 0.17, 0.30]); }      // menuki under the wrap
    grip(K, 'iron', [[0.0494, 0.0112, 0.0152, 0], [0.0506, 0.0121, 0.0162, 0], [0.0580, 0.0120, 0.0160, 0], [0.0628, 0.0108, 0.0146, 0], [0.0656, 0.0080, 0.0112, 0], [0.0664, 0.0040, 0.0060, 0]], { e: 2.8, step: 1, n: 40, crease: 60 }); grip(K, 'copper', [[0.0500, 0.0122, 0.0163, 0], [0.0512, 0.0122, 0.0163, 0]], { e: 2.8, step: 1, n: 40 });
    return K.done(tip, -0.0750);
  },
  // 22 cm bowie: satin steel, sharpened clip, brass-lined back, light lying in the bottom of a deep fuller; S guard, full tang between rosewood
  bowie() {
    const K = new Kit(), tip = [-0.2860, 0.0040], o = { spine: [[-0.0640, 0.0205], [-0.1950, 0.0205], ...qb([-0.1950, 0.0205], [-0.2360, 0.0062], tip, 16).slice(1)], edge: [[-0.0640, -0.0178], [-0.0770, -0.0178], [-0.0800, -0.0196], [-0.1780, -0.0240], ...qb([-0.1780, -0.0240], [-0.2500, -0.0275], tip, 16).slice(1)], h: 0.0032 };
    blade(K, { ...o, grind: 0.50, hollow: 0.00022, band: 0.0015, lip: 0.00045, ricasso: 0.0160, plunge: 0.0060, swedge: [-0.1970, -0.2800, 0.44], fuller: { a: [-0.0920, 0.0120], b: [-0.1860, 0.0120], w: 0.0070, d: 0.0019, glow: 0.0015 }, n: 64 });
    K.plate('brass', [[-0.0780, 0.0222], [-0.1850, 0.0222], [-0.1930, 0.0194], [-0.0740, 0.0194]], 0.0078, 0, 0.0009);
    for (const [a, b, c] of [[-0.0085, -0.0010, 0.0060], [-0.0070, 0.0010, 0.0085], [-0.0050, 0.0030, 0.0105]]) etch(K, 'mark', Array.from({ length: 12 }, (_, i) => { const u = i / 11; return [-0.0728 - 0.0062 * u - 0.0016 * sin(u * 3), lerp(a, c, u) + b * sin(u * PI)]; }), 0.0011, () => 0.0032, 0.00005);      // three feathers struck into the ricasso
    for (const s of [-1, 1]) {
      const R = [], path = [[0.004, -0.0665, 0.0076], [0.016, -0.0665, 0.0070], [0.0215, -0.0666, 0.0050], [0.027, -0.0668 - (s > 0 ? 0.0016 : -0.0010), 0.0052], [0.036, -0.0672 - (s > 0 ? 0.0056 : -0.0044), 0.0044], [0.0415, -0.0672 - (s > 0 ? 0.0100 : -0.0080), 0.0036]];
      const C = new THREE.CatmullRomCurve3(path.map(([y, z, r]) => new THREE.Vector3(r, y, z))); for (let i = 0; i <= 26; i++) { const q = C.getPoint(i / 26); R.push(Array.from({ length: 20 }, (_, k) => { const a = TAU * k / 20; return [q.x * cos(a), s * q.y, q.z + q.x * 0.80 * sin(a)]; })); } K.skin(R, 'brass', { crease: 60 });
      const b = path[5]; K.ball('brass', 0.0058, [0, s * (b[0] + 0.0032), b[1] - s * 0.0010]); K.turn('brass', [[0, -0.0009], [0.0046, -0.0009], [0.0052, 0], [0.0046, 0.0009], [0, 0.0009]], 'y', [0, s * (b[0] - 0.0016), b[1]], 20, 60);
    }
    K.slab('brass', oval(0.0100, 0.0226, 0, 0, 4, 40), -0.0716, -0.0618, 0.0016); K.slab('brass', oval(0.0086, 0.0206, 0, 0, 4, 40), -0.0738, -0.0712, 0.0008);
    grip(K, 'wood', [[-0.0620, 0.0106, 0.0158, 0], [-0.050, 0.0118, 0.0167, 0], [-0.024, 0.0128, 0.0171, 0], [0.006, 0.0124, 0.0162, 0], [0.030, 0.0128, 0.0177, 0], [0.050, 0.0136, 0.0204, 0], [0.0592, 0.0128, 0.0193, 0]], { e: 3.3, n: 44, crease: 60, step: 0.003 });
    const sp = [[-0.0600, 0.0161], [-0.050, 0.01705], [-0.024, 0.01745], [0.006, 0.01655], [0.030, 0.01805], [0.050, 0.02075], [0.0586, 0.0198]]; K.plate('tang', [...sp, ...sp.slice().reverse().map(([z, y]) => [z, -y])], 0.0044, 0, 0.0005);      // the tang shows as a steel line round the handle
    for (const z of [-0.040, -0.008, 0.036]) { K.pin('brass', 0.0036, 0.0266, 0, z, 0.0007); K.pin('glow', 0.0013, 0.0284, 0, z, 0.0002); }
    grip(K, 'brass', [[0.0585, 0.0132, 0.0199, 0], [0.0602, 0.0143, 0.0212, 0], [0.0668, 0.0141, 0.0208, 0], [0.0712, 0.0114, 0.0168, 0], [0.0732, 0.0068, 0.0102, 0]], { e: 3.1, n: 44, step: 1, crease: 50 });
    return K.done(tip, -0.0800);
  },
  // 38 cm blade, weight forward: forge black above the grind, bare steel below, wind cut into the flats; bolted walnut on a full tang, cord through the butt
  machete() {
    const K = new Kit(), tip = [-0.4400, 0.0100], o = { spine: [[-0.0500, 0.0160], [-0.3300, 0.0262], ...qb([-0.3300, 0.0262], [-0.4180, 0.0296], tip, 16).slice(1)], edge: [[-0.0500, -0.0150], [-0.0800, -0.0154], [-0.0830, -0.0170], [-0.1800, -0.0182], ...qb([-0.1800, -0.0182], [-0.2700, -0.0220], [-0.3450, -0.0320], 12).slice(1), ...qb([-0.3450, -0.0320], [-0.4280, -0.0372], tip, 16).slice(1)], h: 0.0024, taper: 0.38 }, X = flatAt(o);
    blade(K, { ...o, grind: 0.36, hollow: 0.00008, band: 0.0019, lip: 0.00050, ricasso: 0.0330, plunge: 0.0070, n: 84 });
    const wind = (z0, z1, y0, y1, am, ph) => Array.from({ length: 44 }, (_, i) => { const u = i / 43; return [lerp(z0, z1, u), lerp(y0, y1, u) + am * sin(u * TAU * 1.2 + ph)]; });
    etch(K, 'glow', wind(-0.092, -0.392, 0.0088, 0.0150, 0.0026, 0), 0.0024, X, 0.00012); etch(K, 'glow', wind(-0.118, -0.338, 0.0010, 0.0040, 0.0023, 0.5), 0.0019, X, 0.00012); etch(K, 'glow', wind(-0.150, -0.292, -0.0040, -0.0046, 0.0015, 1), 0.0015, X, 0.00012);
    const hp = [[-0.0600, 0.0162], ...qb([-0.058, 0.0165], [0.010, 0.0205], [0.066, 0.0140], 14), ...qb([0.066, 0.0140], [0.086, 0.0110], [0.088, -0.0060], 8).slice(1), ...qb([0.088, -0.0060], [0.086, -0.0250], [0.070, -0.0215], 8).slice(1), ...qb([0.070, -0.0215], [0.045, -0.0140], [0.010, -0.0175], 10).slice(1), ...qb([0.010, -0.0175], [-0.030, -0.0200], [-0.050, -0.0190], 8).slice(1), [-0.0600, -0.0162]], hole = Array.from({ length: 16 }, (_, i) => [0.0762 + 0.0034 * cos(TAU * i / 16), -0.0078 + 0.0034 * sin(TAU * i / 16)]);
    K.plate('tang', hp, 0.0048, 0, 0.0006, 38, { holes: [hole] });
    const sc = hp.slice(1, -1).map(([z, y]) => [z + (z < -0.04 ? 0.0035 : z > 0.07 ? -0.0018 : 0), y * 0.93]); for (const s of [-1, 1]) K.plate('wood', sc, 0.0108, s * 0.0077, 0.0044, 60, { holes: [hole], warp: (x, y, z) => [x + s * 0.0010 * cos((z - 0.004) * 30), y, z] });
    for (const [z, y] of [[-0.040, -0.001], [0.004, 0.001], [0.046, -0.001]]) { K.pin('pin', 0.0044, 0.0272, y, z, 0.0004); K.pin('socket', 0.0019, 0.0278, y, z, 0.0001); K.turn('brass', [[0.0044, -0.0137], [0.0054, -0.0137], [0.0054, 0.0137], [0.0044, 0.0137]], 'x', [0, y, z], 20, 40); }
    // a short loop of cord through the butt, knotted, its two ends hanging (guard: butt down, so +Z is down)
    K.rope('cord', [[0.0000, -0.0078, 0.0762], [0.0150, -0.0098, 0.0790], [0.0155, -0.0150, 0.0880], [0.0060, -0.0175, 0.0985], [0.0000, -0.0178, 0.1005], [-0.0060, -0.0175, 0.0985], [-0.0155, -0.0150, 0.0880], [-0.0150, -0.0098, 0.0790]], 0.0015, { closed: true, n: 60 });
    K.ball('cord', 0.0040, [0, -0.0180, 0.1030], [1.05, 0.95, 0.85]); K.rope('cord', [[-0.0034, -0.0176, 0.1010], [0, -0.0216, 0.1030], [0.0036, -0.0182, 0.1052], [0, -0.0142, 0.1030]], 0.0015, { closed: true, n: 26 });
    for (const [x, y, l] of [[0.0022, -0.0190, 0.0250], [-0.0024, -0.0170, 0.0190]]) { K.rope('cord', [[x * 0.4, -0.0180, 0.1040], [x, y, 0.1090], [x * 1.9, y - 0.0012, 0.1040 + l * 0.6], [x * 2.1, y + 0.0004, 0.1040 + l]], 0.0014, { n: 22 }); K.turn('cord', [[0, -0.0016], [0.0021, -0.0012], [0.0024, 0.0010], [0.0017, 0.0022], [0, 0.0024]], 'z', [x * 2.1, y + 0.0004, 0.1040 + l], 9, 40); }
    return K.done(tip, -0.0830);
  },
  // forged tomahawk: bearded bit drawn thin from a thick eye, window, back spike, langets, whipped neck, contoured laminate scales; heat in the cracks
  tomahawk() {
    const K = new Kit(), H = 0.0044, bit = qb([-0.2340, -0.1090], [-0.2950, -0.1245], [-0.3490, -0.1000], 28), top = bit.map(([z, y], i) => [z + (0.2915 + z) * -0.06, y + 0.0185 - 0.004 * abs(i / 28 - 0.5)]);
    const thin = (x, y, z) => [x * pick([[0.0300, 1.75], [-0.0120, 1.75], [-0.0300, 1.38], [-0.0600, 0.86], [-0.0900, 0.60], [-0.1300, 0.52]], y), y, z];      // drawn out from the eye to the bit
    const outer = [[-0.3085, 0.0175], [-0.3100, -0.0140], ...qb([-0.3100, -0.0140], [-0.3135, -0.0590], top[28], 14).slice(1)], inner = [...qb(top[0], [-0.2670, -0.0600], [-0.2555, -0.0140], 14), [-0.2535, 0.0175]], win = [...qb([-0.2715, -0.0280], [-0.2700, -0.0540], [-0.2815, -0.0720], 10), ...qb([-0.2815, -0.0720], [-0.2965, -0.0560], [-0.2960, -0.0280], 10).slice(1)];
    const mesh = [...outer, ...top.slice(1, -1).reverse(), ...inner];      // rows between eye and bit so the taper bends evenly
    K.plate('head', mesh, 2 * H, 0, 0.0014, 30, { holes: [win], warp: thin });
    K.skin(bit.map(([z, y], i) => { const [a, b] = top[i], q = (k) => [lerp(b, y, k), lerp(a, z, k)], [y1, z1] = q(0.90); return [[-H * 0.96, b + 0.0008, a], [-H * 0.20, y1, z1], [0, y, z], [H * 0.20, y1, z1], [H * 0.96, b + 0.0008, a]]; }), ['bevel', 'edge', 'edge', 'bevel', 'head'], { crease: 14, strips: [0, 1, 2, 3, 4], zero: 2, both: true, warp: thin });
    const sp = [[0.0120, -0.2810, 0.0074, 0.0205], [0.0300, -0.2812, 0.0066, 0.0170], [0.0480, -0.2806, 0.0054, 0.0128], [0.0660, -0.2780, 0.0038, 0.0082], [0.0800, -0.2720, 0.0022, 0.0040], [0.0880, -0.2662, 0.0003, 0.0005]]; K.skin(sp.map(([y, z, a, b]) => [[-a, y, z - b * 0.35], [0, y, z - b], [a, y, z - b * 0.35], [a, y, z + b * 0.35], [0, y, z + b], [-a, y, z + b * 0.35]]), 'head', { crease: 22, zero: 1, both: true });
    const jag = (P, k = 5) => { const o = []; for (let i = 0; i < P.length - 1; i++) for (let q = 0; q < k; q++) { const u = q / k, r = sin((i * k + q) * 12.9898) * 43758.5453, f = r - Math.floor(r) - 0.5; o.push([lerp(P[i][0], P[i + 1][0], u) + (q ? f * 0.0016 : 0), lerp(P[i][1], P[i + 1][1], u)]); } o.push(P[P.length - 1]); return o; };
    for (const [pts, w] of [[[[-0.3030, 0.0060], [-0.2985, -0.0055], [-0.3035, -0.0150], [-0.3005, -0.0270], [-0.3065, -0.0410], [-0.3075, -0.0580], [-0.3150, -0.0740], [-0.3165, -0.0880]], 0.0022], [[[-0.2610, 0.0050], [-0.2650, -0.0070], [-0.2612, -0.0195], [-0.2640, -0.0390], [-0.2605, -0.0600], [-0.2530, -0.0800]], 0.0020], [[[-0.3005, -0.0270], [-0.2990, -0.0240], [-0.2975, -0.0235]], 0.0012], [[[-0.3075, -0.0580], [-0.3010, -0.0680], [-0.2960, -0.0850]], 0.0015], [[[-0.2605, -0.0600], [-0.2680, -0.0760], [-0.2700, -0.0880]], 0.0013]]) etch(K, 'glow', jag(pts), w, () => H + 0.00012, 0.00010, thin);
    K.plate('tang', [[-0.2560, 0.0125], [-0.2560, -0.0125], [-0.1500, -0.0115], ...qb([-0.1500, -0.0115], [-0.0500, -0.0150], [0.0200, -0.0140], 8).slice(1), ...qb([0.0200, -0.0140], [0.0480, -0.0150], [0.0660, -0.0240], 6).slice(1), [0.0730, -0.0180], ...qb([0.0730, -0.0180], [0.0700, 0.0100], [0.0560, 0.0140], 6).slice(1), ...qb([0.0560, 0.0140], [-0.0300, 0.0170], [-0.1200, 0.0135], 8).slice(1)], 0.0068, 0, 0.0009);
    // scales in short blocks: the gaps between them are the grip's cross grooves
    const lo = [[-0.1300, -0.0102], [-0.0500, -0.0132], [0.0200, -0.0126], [0.0460, -0.0140], [0.0620, -0.0200]], hi = [[-0.1300, 0.0118], [-0.0300, 0.0150], [0.0530, 0.0122], [0.0640, 0.0060]];
    for (const s of [-1, 1]) { const cut = [-0.1300, -0.0700, ...Array.from({ length: 10 }, (_, i) => -0.0610 + i * 0.0092), 0.0400, 0.0620]; for (let i = 0; i < cut.length - 1; i++) { const a = cut[i] + 0.0005, b = cut[i + 1] - 0.0005, m = Math.max(1, Math.round((b - a) / 0.012)), P = []; for (let k = 0; k <= m; k++) { const z = lerp(a, b, k / m); P.push([z, pick(lo, z)]); } for (let k = m; k >= 0; k--) { const z = lerp(a, b, k / m); P.push([z, pick(hi, z)]); } K.plate('scale', P, 0.0092, s * 0.0079, 0.0022, 50); } }
    for (const z of [-0.1160, -0.0850, 0.0500]) { K.pin('pin', 0.0036, 0.0252, z > 0 ? -0.001 : 0.0004, z, 0.0005); K.pin('socket', 0.0015, 0.0260, z > 0 ? -0.001 : 0.0004, z, 0.0001); }
    K.slab('head', [[-0.0110, 0.0180], [-0.0146, 0.0134], [-0.0146, -0.0124], [-0.0110, -0.0170], [0.0110, -0.0170], [0.0146, -0.0124], [0.0146, 0.0134], [0.0110, 0.0180]], -0.3095, -0.2525, 0.0022);
    for (const s of [-1, 1]) K.plate('head', [[-0.2560, 0.0076], [-0.1860, 0.0062], [-0.1790, 0], [-0.1860, -0.0062], [-0.2560, -0.0076]], 0.0030, s * 0.0046, 0.0009); for (const z of [-0.2020, -0.2360]) K.pin('pin', 0.0028, 0.0124, 0, z, 0.0009);
    whip(K, 'cord', -0.1780, -0.1340, 0.0040, 0.0118, 0.0014, { e: 5 }); K.rope('cord', [[0.0052, 0.0060, -0.1350], [0.0066, 0.0000, -0.1500], [0.0062, -0.0050, -0.1640]], 0.0012, { n: 16 });      // whipped neck, its tail tucked under
    return K.done([-0.3200, -0.0960], -0.2600);
  },
  // HX-9: finned heat-sink guard, ceramic body with cooling slots, molten edge and a lit core channel, heat rings, screw-in cell
  hotblade() {
    const K = new Kit(), tip = [-0.2960, 0.0060], o = { spine: [[-0.0840, 0.0185], [-0.2060, 0.0205], [-0.2560, 0.0155], tip], edge: [[-0.0840, -0.0150], [-0.2260, -0.0195], ...qb([-0.2260, -0.0195], [-0.2640, -0.0190], tip, 14).slice(1)], h: 0.0036 }, X = flatAt(o);
    blade(K, { ...o, grind: 0.52, band: 0.0088, lip: 0.0019, swedge: [-0.2080, -0.2900, 0.24], fuller: { a: [-0.0990, 0.0066], b: [-0.2330, 0.0070], w: 0.0054, d: 0.0021, glow: 0.0018 }, edgeM: 'molten', n: 64 });
    for (let i = 0; i < 6; i++) { const z = -0.1080 - i * 0.0172; for (const s of [-1, 1]) K.plate('socket', [[z, 0.0122], [z - 0.0096, 0.0122], [z - 0.0126, 0.0154], [z - 0.0030, 0.0154]], 0.0004, s * (X(z) + 0.0001), 0.0001); }
    const gp = [[-0.0540, 0.0195], [-0.0620, 0.0275], [-0.0840, 0.0245], [-0.0920, 0.0165], [-0.0920, -0.0135], [-0.0840, -0.0265], [-0.0660, -0.0325], [-0.0560, -0.0215]];
    K.plate('tang', gp, 0.0124, 0, 0.0020); for (let i = 0; i < 6; i++) { const z = -0.0610 - i * 0.0050, a = pick([[-0.0540, 0.0180], [-0.0620, 0.0250], [-0.0840, 0.0222], [-0.0920, 0.0145]], z), b = pick([[-0.0560, -0.0195], [-0.0660, -0.0298], [-0.0840, -0.0240], [-0.0920, -0.0118]], z); K.plate('tang', [[z - 0.0013, a], [z + 0.0013, a], [z + 0.0013, b], [z - 0.0013, b]], 0.0212, 0, 0.0005); }
    for (const z of [-0.0635, -0.0735, -0.0835]) for (const s of [-1, 1]) K.plate('glow', [[z - 0.0009, 0.0090], [z + 0.0009, 0.0090], [z + 0.0009, -0.0100], [z - 0.0009, -0.0100]], 0.0004, s * 0.0064, 0);
    for (const [z, y] of [[-0.0585, 0.0150], [-0.0585, -0.0165], [-0.0888, 0.0140], [-0.0888, -0.0118]]) { K.pin('pin', 0.0017, 0.0128, y, z, 0.0004); K.pin('socket', 0.0008, 0.0137, y, z, 0.0001); }      // housing screws
    grip(K, 'rubber', [[-0.0550, 0.0122, 0.0150, 0], [-0.040, 0.0128, 0.0156, 0], [-0.010, 0.0137, 0.0167, 0], [0.018, 0.0137, 0.0167, 0], [0.044, 0.0128, 0.0156, 0], [0.0525, 0.0124, 0.0152, 0]], { e: 2.7, n: 36, grooves: Array.from({ length: 13 }, (_, i) => -0.0410 + i * 0.0068).filter((_, i) => i !== 5 && i !== 9), depth: 0.0010, w: 0.0013 });
    for (const z of [-0.0070, 0.0202]) K.skin([-0.0017, -0.0009, 0.0009, 0.0017].map((d, i) => oval(0.0139 + (i % 3 ? 0.0009 : 0), 0.0169 + (i % 3 ? 0.0009 : 0), z + d, 0, 2.7)), 'glow', { crease: 40 });
    grip(K, 'tang', [[0.0520, 0.0128, 0.0150, 0], [0.0536, 0.0142, 0.0164, 0], [0.0640, 0.0142, 0.0164, 0], [0.0655, 0.0126, 0.0148, 0], [0.0692, 0.0126, 0.0148, 0], [0.0710, 0.0104, 0.0124, 0]], { e: 2.2, step: 1, n: 40 });
    for (let i = 0; i < 18; i++) { const a = TAU * i / 18; const g = new THREE.BoxGeometry(0.0020, 0.0018, 0.0092); g.rotateZ(a); g.translate(0.0142 * cos(a), 0.0164 * sin(a), 0.0588); K.put('tang', g); }
    K.turn('glow', [[0, 0.0706], [0.0052, 0.0706], [0.0052, 0.0718], [0, 0.0720]], 'z', [0, 0, 0], 18);
    return K.done(tip, -0.0940);
  },
  // ice: a long knapped icicle with a lit core, frosted steel collar grown over with crystals, pale silk over dark ray skin, crystal pommel
  tsurara() {
    const K = new Kit(), Z0 = -0.0600, L = 0.2560, rnd = (i, k) => { const r = sin(i * 127.1 + k * 311.7) * 43758.5453; return r - Math.floor(r); }, R = [], n = 70;
    const half = (u) => pick([[0, 0.0120], [0.04, 0.0150], [0.12, 0.0146], [0.42, 0.0122], [0.70, 0.0086], [0.88, 0.0046], [0.97, 0.0016], [1, 0]], u), bite = [[5, 0.17, 0.30, 0.020], [0, 0.27, 0.22, 0.014], [5, 0.41, 0.24, 0.013], [0, 0.52, 0.34, 0.022], [5, 0.66, 0.30, 0.016], [0, 0.78, 0.24, 0.012]];      // pieces knocked out of the two edges
    for (let i = 0; i <= n; i++) {
      const u = i / n, r = half(u), z = Z0 - L * u, rip = 1 + 0.045 * sin(u * L * TAU / 0.0125 + 0.6) * (1 - u), last = i === n;      // icicles grow in ripples about a centimetre apart
      const P = [[0, 1], [0.24, 0.52], [0.40, 0.06], [0.42, -0.06], [0.25, -0.50], [0, -1], [-0.25, -0.50], [-0.42, -0.06], [-0.40, 0.06], [-0.24, 0.52]];
      R.push(P.map(([x, y], k) => { const chip = k % 5 ? 1 - 0.20 * rnd(Math.floor(i / 1.7) + k * 7, k) * (rnd(i >> 2, k + 3) > 0.35 ? 1 : 0.2) : 1 - 0.05 * rnd(i, k); let cut = 1; for (const [e, at, deep, wide] of bite) if (e === k) cut -= deep * Math.max(0, 1 - Math.abs(u - at) / wide) ** 0.6; return last ? [0, 0, z] : [x * r * 0.86 * rip * chip * (x > 0 ? 1.10 : 0.92), y * r * (0.5 + 0.5 * rip) * chip * cut, z]; }));
    }
    K.skin(R, 'ice', { crease: 9, zero: 0 }); K.skin([0, 0.02, 0.5, 0.86, 0.90].map((u, i) => Array.from({ length: 7 }, (_, k) => { const a = TAU * k / 7, r = [0.0002, 0.0012, 0.0009, 0.0005, 0.00005][i]; return [r * 0.6 * cos(a), r * sin(a), Z0 - L * u]; })), 'glow', { crease: 80 });
    const shard = (c, d, r, l, k = 0) => { const D = new THREE.Vector3(...d).normalize(), A = new THREE.Vector3(0, 0, 1).cross(D).normalize(), B = D.clone().cross(A), S = [[0, 0.80], [0.16, 1], [0.66, 0.80], [1, 0]]; K.skin(S.map(([t, q]) => Array.from({ length: 6 }, (_, i) => { const a = TAU * i / 6 + k, f = q * r * (1 + 0.16 * (rnd(i, k * 9) - 0.5)); return [c[0] + D.x * t * l + (A.x * cos(a) + B.x * sin(a)) * f, c[1] + D.y * t * l + (A.y * cos(a) + B.y * sin(a)) * f, c[2] + D.z * t * l + (A.z * cos(a) + B.z * sin(a)) * f]; })), 'ice', { crease: 12 }); };
    // guard: two swept icicles out of a steel collar, smaller crystals round their roots
    for (const s of [-1, 1]) { shard([0, s * 0.0090, -0.0560], [0, s * 0.92, -0.42], 0.0052, 0.0230, 0.2 + s); shard([0.0034, s * 0.0100, -0.0580], [0.30, s * 0.80, -0.62], 0.0030, 0.0125, 1.1 + s); shard([-0.0036, s * 0.0090, -0.0575], [-0.34, s * 0.78, -0.58], 0.0028, 0.0110, 2.3 + s); shard([s * 0.0062, 0.0030 * s, -0.0590], [s * 0.72, 0.16 * s, -0.68], 0.0026, 0.0092, 3.1 + s); }
    K.slab('steel', oval(0.0131, 0.0170, 0, 0, 2.6, 40), -0.0596, -0.0528, 0.0016); K.slab('steel', oval(0.0098, 0.0136, 0, 0, 2.6, 40), -0.0626, -0.0590, 0.0009);
    grip(K, 'ray', [[-0.0532, 0.0090, 0.0124, 0], [-0.0240, 0.0087, 0.0119, 0], [0.0060, 0.0086, 0.0117, 0], [0.0320, 0.0089, 0.0122, 0], [0.0500, 0.0092, 0.0126, 0]], { e: 2.7, n: 40, step: 0.003 });
    wrap(K, 'cord', -0.0515, 0.0490, (z) => pick([[-0.0532, 0.0090], [0.0060, 0.0086], [0.0500, 0.0092]], z), (z) => pick([[-0.0532, 0.0124], [0.0060, 0.0117], [0.0500, 0.0126]], z), { crossings: 12, width: 0.0078, e: 2.7 });
    grip(K, 'steel', [[0.0482, 0.0100, 0.0134, 0], [0.0494, 0.0110, 0.0145, 0], [0.0556, 0.0109, 0.0143, 0], [0.0576, 0.0094, 0.0124, 0]], { e: 2.6, step: 1, n: 40 });
    shard([0, 0, 0.0560], [0, -0.05, 1], 0.0088, 0.0240, 0.5); shard([0.0050, 0.0050, 0.0560], [0.42, 0.40, 0.80], 0.0036, 0.0110, 1.7); shard([-0.0040, -0.0062, 0.0560], [-0.30, -0.55, 0.78], 0.0034, 0.0100, 2.9);
    return K.done([Z0 - L, 0], -0.0640);
  },
  // 揚羽 — butterfly knife. Two channel handles, 13 cm, cut through like the cells of a wing; each turns on its own pin through the tang, so the 10 cm clip point folds away
  // between them. Built in the open position; `sub` = what turns on what: blade on the held handle, the other handle on the blade, the latch on that one (melee-motion.js _fold)
  balisong() {
    const ZP = -0.0500, A = 0.0066, SL = 0.0021, WL = 0.00365, K = new Kit(), B = new Kit(), H = new Kit(), T = new Kit(), tip = [-0.1610, 0.0010];
    const drop = (z, y, L, W, a) => Array.from({ length: 28 }, (_, i) => { const t = TAU * (i + 0.5) / 28, u = -(L / 2) * cos(t), v = W * 0.65 * sin(t) * sin(t / 2), c = cos(a), s = sin(a); return [z + u * c - v * s, y + u * s + v * c]; });
    const back = smoothOpen([[-0.0500, 0.0131], [-0.0400, 0.0126], [-0.0200, 0.0120], [0.0020, 0.0122], [0.0240, 0.0129], [0.0440, 0.0136], [0.0590, 0.0145], [0.0680, 0.0148]], 26);
    const nose = Array.from({ length: 13 }, (_, i) => { const a = PI * i / 12; return [ZP - 0.0064 * sin(a), A - 0.0062 * cos(a) + (a > PI / 2 ? 0.0003 * -cos(a) : 0)]; });      // round over the pin
    const side = [...nose, ...back.slice(1), [0.0722, 0.0140], [0.0744, 0.0118], [0.0748, 0.0086], [0.0728, 0.0056], [0.0722, 0.0026], [0.0700, 0.0005]];
    const cells = [[-0.0315, 0.0069, 0.0094, 0.0054], [-0.0166, 0.0066, 0.0108, 0.0058], [0.0000, 0.0067, 0.0122, 0.0062], [0.0182, 0.0070, 0.0134, 0.0067], [0.0376, 0.0074, 0.0142, 0.0072], [0.0560, 0.0079, 0.0110, 0.0068]].map(([z, y, l, w]) => drop(z, y, l, w, 0.36));
    const handle = (Q, s) => {
      const m = (P) => P.map(([z, y]) => [z, s * y]);
      for (const x of [-1, 1]) Q.plate('ti', m(side), WL, x * (SL + WL / 2), 0.0007, 30, { holes: cells.map(m) });      // the two walls
      Q.plate('ti', m([[ZP + 0.0100, 0.0007], [0.0690, 0.0007], [0.0690, 0.0033], [ZP + 0.0100, 0.0033]]), 2 * SL + 0.0004, 0, 0.0002);      // and the floor of the channel
      for (const x of [-1, 1]) { Q.turn('washer', [[0, 0], [0.0052, 0], [0.0052, 0.0005], [0, 0.0005]], 'x', [x * SL - (x > 0 ? 0.0005 : 0), s * A, ZP], 24); }
      Q.pin('screw', 0.0037, 0.0126, s * A, ZP, 0.0005); Q.pin('socket', 0.00155, 0.0141, s * A, ZP, 0.0001);      // pivot screw, its star socket
      for (const x of [-1, 1]) for (let i = 0; i < 6; i++) { const a = TAU * i / 6; Q.turn('socket', [[0, 0], [0.00052, 0], [0.00052, 0.0002], [0, 0.0002]], 'x', [x > 0 ? 0.00688 : -0.00708, s * A + 0.00160 * sin(a), ZP + 0.00160 * cos(a)], 8); }
      Q.pin('screw', 0.0017, 0.0122, s * 0.0040, 0.0668, 0.0003);
    };
    handle(K, 1); handle(H, -1);
    const L = { spine: [[-0.0580, 0.0090], [-0.1120, 0.0094], ...qb([-0.1120, 0.0094], [-0.1420, 0.0074], tip, 16).slice(1)], edge: [[-0.0580, -0.0088], [-0.1240, -0.0094], ...qb([-0.1240, -0.0094], [-0.1490, -0.0088], tip, 16).slice(1)], h: 0.00155, taper: 0.30, grind: 0.60, hollow: 0.00010, band: 0.0011, lip: 0.00034, ricasso: 0.0095, plunge: 0.0036, swedge: [-0.1130, -0.1570, 0.40], n: 58 };
    blade(B, L);
    const ear = (s) => Array.from({ length: 14 }, (_, i) => { const a = lerp(0.50, 4.05, i / 13); return [ZP - 0.0054 * cos(a), s * (A + 0.0054 * sin(a))]; });
    B.plate('flat', [[-0.0588, 0.0089], ...ear(1), [ZP + 0.0012, 0], ...ear(-1).reverse(), [-0.0588, -0.0087]], 0.0030, 0, 0.0002, 30);      // the tang and its two eyes
    B.pin('screw', 0.0017, 0.0080, 0, ZP - 0.0080, 0.0003); B.pin('screw', 0.0015, 0.0074, 0, ZP + 0.0072, 0.0002);      // stop pins
    // T latch on the tail of the loose handle
    const tz = 0.0706, arm = [[tz - 0.0026, -A - 0.0010], [tz - 0.0010, -A - 0.0027], [tz + 0.0012, -A - 0.0026], [tz + 0.0040, -A - 0.0018], [tz + 0.0125, -A - 0.0016], [tz + 0.0140, -A - 0.0006], [tz + 0.0140, -A + 0.0006], [tz + 0.0125, -A + 0.0016], [tz + 0.0040, -A + 0.0018], [tz + 0.0012, -A + 0.0026], [tz - 0.0010, -A + 0.0027], [tz - 0.0026, -A + 0.0010]];
    T.plate('fit', arm, 0.0034, 0, 0.0004); T.turn('fit', [[0, -0.0053], [0.0014, -0.0053], [0.0021, -0.0046], [0.0021, 0.0046], [0.0014, 0.0053], [0, 0.0053]], 'x', [0, -A, tz + 0.0134], 16); T.pin('screw', 0.0013, 0.0122, -A, tz, 0.0002);
    const R = K.done(tip, -0.0700); R.sub = { blade: { parts: B.done().parts, at: [A, ZP] }, bite: { parts: H.done().parts, at: [-A, ZP] }, latch: { parts: T.done().parts, at: [-A, tz] } }; return R;
  },
};
const cache = new Map();
export const BLADE_KINDS = new Set(Object.keys(MAKE));
/** { parts: { material: geometry }, tip: [z, y], base: z of the blade's root } — shared geometry, clone before baking anything in. */
export function buildBlade(kind) { if (!cache.has(kind)) cache.set(kind, MAKE[kind]()); return cache.get(kind); }
