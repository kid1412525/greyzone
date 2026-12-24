// ============================================================
// GREYZONE — 灰沢ダム: carpentry and masonry of the shrine — torii with leaning pillars and an upswept top beam, sacred rope,
// steps of hand-cut stones (none of them quite straight any more), stone lanterns.
// ============================================================
import { At } from './dam-items.js';

const PI = Math.PI, T = PI * 2, hex = (c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2), mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** Round body through rings [x, y, z, r, colour] (rings lie flat), smooth-shaded, lid on top. */
export function turned(B, rings, seg = 20) {
  const s = B.uvs; let v0 = 0; for (let j = 1; j < rings.length; j++) { const a = rings[j - 1], b = rings[j], dy = b[1] - a[1], l = Math.hypot(dy, b[3] - a[3]) || 1e-4, ny = -(b[3] - a[3]) / l, nr = dy / l, v1 = v0 + l * s; for (let i = 0; i < seg; i++) { const p = [i / seg * T, (i + 1) / seg * T], f = (g, q, v) => [[g[0] + Math.cos(q) * g[3], g[1], g[2] + Math.sin(q) * g[3]], [Math.cos(q) * nr, ny, Math.sin(q) * nr], g[4], [q * 0.3 * 0.9 * s * 2, v]], A = f(a, p[0], v0), C = f(b, p[0], v1), D = f(b, p[1], v1), E = f(a, p[1], v0); for (const w of [A, C, D, A, D, E]) B._v(w[0], ...w[1], w[2], w[3]); } v0 = v1; }
  const t = rings[rings.length - 1]; if (t[3] > 0.01) for (let i = 0; i < seg; i++) { const a = i / seg * T, b = (i + 1) / seg * T; B.tri([t[0], t[1], t[2]], [t[0] + Math.cos(b) * t[3], t[1], t[2] + Math.sin(b) * t[3]], [t[0] + Math.cos(a) * t[3], t[1], t[2] + Math.sin(a) * t[3]], t[4]); }
}
/** Cut stone with worn edges; one corner in eight is broken off. (cx, y0, cz) = middle of its foot, w across, d deep. */
export function stone(B, cx, y0, cz, w, h, d, yaw, col, R, { bev = 0.014, chip = 0.12, tilt = 0 } = {}) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b, y) => [cx + a * c + b * s, y, cz - a * s + b * c], S4 = [[-1, 1], [1, 1], [1, -1], [-1, -1]], k = S4.map(() => (R() < chip ? 0.04 + R() * 0.07 : bev * (0.6 + R() * 0.9))), dy = S4.map(([a]) => a * tilt + (R() - 0.5) * 0.008), X = w / 2, Z = d / 2, y1 = y0 + h;
  const lo = S4.map(([a, b]) => P(a * X, b * Z, y0)), md = S4.map(([a, b], i) => P(a * X, b * Z, y1 + dy[i] - Math.min(k[i] * 0.9, h * 0.6))), tp = S4.map(([a, b], i) => P(a * (X - k[i]), b * (Z - k[i]), y1 + dy[i])), dark = col.map((v) => v * 0.72);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.quad(lo[i], lo[j], md[j], md[i], dark); B.quad(md[i], md[j], tp[j], tp[i], col.map((v) => v * 1.08)); } B.quad(tp[0], tp[1], tp[2], tp[3], col);
}

/** Flight of old stone steps on a terrain strip st = { pts: [[x, z, y] × 2], w: half width }. */
export function stoneSteps(K, st, R, color = '#bdbbad') {
  const B = K.b('mossy'), [a, b] = st.pts, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), rise = b[2] - a[2], n = Math.round(Math.abs(rise) / 0.2), yaw = Math.atan2(dx, dz), run = L / n, col = hex(color), ax = Math.cos(yaw), az = -Math.sin(yaw), up = rise > 0 ? 1 : 0, ux = dx / L, uz = dz / L;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, top = a[2] + ((i + up) / n) * rise + 0.02, cx = a[0] + dx * f, cz = a[1] + dz * f; let u = -st.w - 0.04 * R();
    while (u < st.w - 0.12) { let l = 0.55 + R() * 0.75; if (st.w - u - l < 0.4) l = st.w - u + (R() - 0.5) * 0.05; const m = u + l / 2, o = (R() - 0.5) * 0.05, sink = R() < 0.16 ? 0.012 + R() * 0.02 : R() * 0.007, t = 0.84 + R() * 0.3; stone(B, cx + ax * m + ux * o, top - 0.3 - sink, cz + az * m + uz * o, l - 0.012 - R() * 0.014, 0.3, run + 0.05, yaw + (R() - 0.5) * 0.028, mixc(col.map((v) => v * t), hex('#7c8468'), R() * 0.35), R, { tilt: (R() - 0.5) * 0.012 }); u += l; }
  }
  // kerb stones on both sides, following the slope in short level pieces
  for (const s of [-1, 1]) for (let q = 0.2; q < L - 0.2; q += 0.82) { const f = q / L, x = a[0] + dx * f + ax * s * (st.w + 0.2), z = a[1] + dz * f + az * s * (st.w + 0.2), t = 0.8 + R() * 0.3; stone(B, x + (R() - 0.5) * 0.03, a[2] + rise * f - 0.3, z + (R() - 0.5) * 0.03, 0.27 + R() * 0.05, 0.5 + R() * 0.05, 0.8, yaw + (R() - 0.5) * 0.05, mixc(col.map((v) => v * t), hex('#6c7658'), R() * 0.5), R, { bev: 0.03, chip: 0.2 }); }
  return { yaw, L };
}

/** Myōjin torii. (x, y, z) = middle between the pillars, (nx, nz) = direction of the beams. */
export function torii(K, x, y, z, nx, nz, s, R, name) {
  const W = K.b('steel'), C = K.b('mossy'), So = K.b('solid'), A = new At(K, x, y, z, Math.atan2(-nz, nx)), red = (k) => mixc(hex('#b23f2a'), hex('#9a6a56'), k), blk = hex('#26292a');
  for (const k of [-1, 1]) {
    const P = (a, b) => A.p(k * a * s, b * s, 0), foot = P(1.6, 0), st = hex('#93917f'); turned(C, [[foot[0], y - 0.3, foot[2], 0.38 * s, st], [foot[0], y + 0.1 * s, foot[2], 0.385 * s, st], [foot[0], y + 0.17 * s, foot[2], 0.35 * s, st], [foot[0], y + 0.21 * s, foot[2], 0.26 * s, st]], 18);
    const rings = []; for (let i = 0; i <= 14; i++) { const f = i / 14, h = 0.18 + f * 3.72, q = P(1.6 - 0.15 * f, h); rings.push([q[0], q[1], q[2], (0.178 - 0.026 * f) * s * (h < 0.8 ? 1.1 : 1), h < 0.8 ? blk : red(Math.max(0, 0.75 - f) * (0.6 + R() * 0.5))]); } turned(W, rings, 20);
    const c = P(1.45, 3.88); turned(W, [[c[0], c[1], c[2], 0.21 * s, blk], [c[0], c[1] + 0.07 * s, c[2], 0.25 * s, blk]], 18);
    for (const d of [-1, 1]) { const q = P(1.475 + d * 0.21, 3.33); W.obox(q[0], q[1], q[2], 0.1 * s, 0.05 * s, 0.13 * s, A.yaw, hex('#6d3a2a')); }      // wedges
  }
  A.box('steel', -2.02 * s, 3.12 * s, -0.055 * s, 2.02 * s, 3.33 * s, 0.055 * s, red(0.25)); for (const k of [-1, 1]) A.box('steel', k * 2.03 * s - 0.02, 3.11 * s, -0.062 * s, k * 2.03 * s + 0.02, 3.34 * s, 0.062 * s, blk);      // lower beam through the pillars
  A.box('steel', -0.11 * s, 3.33 * s, -0.045 * s, 0.11 * s, 3.96 * s, 0.045 * s, red(0.3));
  if (name) { A.box('steel', -0.2 * s, 3.36 * s, 0.045 * s, 0.2 * s, 3.98 * s, 0.1 * s, blk); const q = A.p(0, 3.67 * s, 0.1 * s); K.sign(name, q[0], q[1], q[2], A.yaw, 0.32 * s, 0.54 * s, { bg: '#2d2a24', fg: '#c9b36a', off: 0.006 }); }
  // upper beams: swept up towards the ends, ends cut at a slant; the top one roofed with copper
  const n = 20, lift = (t) => 0.27 * Math.abs(t) ** 2.5 * s, beam = (hw, y0, sec, col, slant) => { const Q = (i, j) => { const t = i / n * 2 - 1, [b, d] = sec[j]; return A.p(t * (hw + b * slant) * s, y0 * s + lift(t) + b * s, d * s); }, m = sec.length; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m; W.quad(Q(i, j), Q(i, k), Q(i + 1, k), Q(i + 1, j), col(j)); } for (const i of [0, n]) for (let j = 1; j < m - 1; j++) { const t = [Q(i, 0), Q(i, j), Q(i, j + 1)]; W.tri(...(i ? t : [t[0], t[2], t[1]]), hex('#34302a')); } };
  beam(2.3, 3.95, [[0, -0.105], [0.21, -0.105], [0.21, 0.105], [0, 0.105]], () => red(0.18), 0.35); beam(2.42, 4.16, [[0, -0.15], [0.1, -0.175], [0.2, 0], [0.1, 0.175], [0, 0.15]], (j) => (j === 1 || j === 2 ? hex('#4d6a5c') : blk), 0.5);
  // sacred rope: two strands, paper streamers
  const y2 = 2.86, rope = (ph) => { const L = []; for (let i = 0; i <= 64; i++) { const t = i / 64 * 2 - 1, th = 0.018 + 0.02 * (1 - t * t), a = i * 0.62 + ph; L.push([t * 1.33 * s, (y2 + 0.24 * t * t + Math.sin(a) * th) * s, (0.2 + Math.cos(a) * th) * s]); } return L; }; for (const ph of [0, PI]) A.tube('solid', rope(ph), 0.024 * s, ph ? '#b9a672' : '#a8945f', 5);
  for (const t of [-0.66, -0.22, 0.22, 0.66]) { const yy = (y2 + 0.24 * t * t - 0.03) * s; let u = t * 1.33 * s, v = yy; for (let i = 0; i < 4; i++) { const w = 0.075 * s, h = 0.1 * s, o = i % 2 ? 0.035 * s : -0.02 * s; A.quad('solid', [[u + o - w / 2, v - h, 0.215 * s + i * 0.006], [u + o + w / 2, v - h - 0.02, 0.215 * s + i * 0.006], [u + o + w / 2, v, 0.21 * s + i * 0.006], [u + o - w / 2, v + 0.015, 0.21 * s + i * 0.006]], i % 2 ? '#dcd9cc' : '#eceade'); v -= h * 0.86; } }
  A.shade(-1.6 * s, 0, 0.9, 0.9, 0.5); A.shade(1.6 * s, 0, 0.9, 0.9, 0.5); void So;
}

/** Kasuga lantern: base, shaft, fire box with openings, roof with turned-up corners, jewel. */
export function stoneLantern(K, x, y, z, R) {
  const B = K.b('mossy'), c = hex('#9a998c'), c2 = hex('#86887a'), yaw = (R() - 0.5) * 0.12, hexa = (r0, r1, y0, y1, col) => { for (let i = 0; i < 6; i++) { const a = yaw + i / 6 * T, b = yaw + (i + 1) / 6 * T, P = (q, r, h) => [x + Math.cos(q) * r, h, z + Math.sin(q) * r]; B.quad(P(b, r0, y0), P(a, r0, y0), P(a, r1, y1), P(b, r1, y1), col); if (r1 > 0.05) B.tri([x, y1, z], P(b, r1, y1), P(a, r1, y1), col); B.tri([x, y0, z], P(a, r0, y0), P(b, r0, y0), col.map((v) => v * 0.6)); } };
  hexa(0.38, 0.36, y - 0.1, y + 0.12, c2); hexa(0.3, 0.2, y + 0.12, y + 0.26, c); turned(B, [[x, y + 0.26, z, 0.14, c], [x, y + 0.7, z, 0.125, c], [x, y + 0.72, z, 0.15, c], [x, y + 0.78, z, 0.15, c], [x, y + 0.8, z, 0.125, c], [x, y + 1.24, z, 0.14, c]], 14); hexa(0.2, 0.3, y + 1.24, y + 1.36, c); hexa(0.3, 0.3, y + 1.36, y + 1.42, c2);
  for (let i = 0; i < 6; i++) { const a = yaw + (i + 0.5) / 6 * T; B.obox(x + Math.cos(yaw + i / 6 * T) * 0.2, y + 1.42, z + Math.sin(yaw + i / 6 * T) * 0.2, 0.07, 0.32, 0.07, -a, c); if (i % 3 === 1) B.obox(x + Math.cos(a) * 0.165, y + 1.42, z + Math.sin(a) * 0.165, 0.03, 0.32, 0.2, -a, c2); } hexa(0.22, 0.22, y + 1.74, y + 1.79, c);
  for (let i = 0; i < 6; i++) { const a = yaw + i / 6 * T, b = yaw + (i + 1) / 6 * T, P = (q, r, h) => [x + Math.cos(q) * r, h, z + Math.sin(q) * r], m = (a + b) / 2; for (const [p, q] of [[a, m], [m, b]]) { const hp = p === m ? 0 : 0.055, hq = q === m ? 0 : 0.055, rp = p === m ? 0.38 : 0.46, rq = q === m ? 0.38 : 0.46; B.quad(P(q, rq, y + 1.8 + hq), P(p, rp, y + 1.8 + hp), P(p, rp * 0.98, y + 1.86 + hp), P(q, rq * 0.98, y + 1.86 + hq), c2); B.quad(P(q, rq * 0.98, y + 1.86 + hq), P(p, rp * 0.98, y + 1.86 + hp), P(p, 0.1, y + 2.06), P(q, 0.1, y + 2.06), c); B.quad(P(p, rp, y + 1.8 + hp), P(q, rq, y + 1.8 + hq), P(q, 0.18, y + 1.79), P(p, 0.18, y + 1.79), c2.map((v) => v * 0.5)); } }
  turned(B, [[x, y + 2.05, z, 0.1, c], [x, y + 2.09, z, 0.075, c], [x, y + 2.16, z, 0.1, c], [x, y + 2.22, z, 0.07, c], [x, y + 2.29, z, 0.012, c]], 12);
}
