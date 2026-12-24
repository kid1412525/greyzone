// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: the outside of the base.
// Every wing has its own construction, after real projects:
//   居住棟   inflatable modules (cream restraint layer, dark webbing, hard white end caps) banked with regolith bags
//   南側の室  rigid aluminium modules with roof equipment     通路  ribbed tubes with service pipes
//   管制棟   two-storey rigid block, window band with sun visors, antennas     研究棟  long rigid block, skylight
//   動力棟   3D-printed regolith with battered walls and buttresses, radiator panels on the roof
//   格納庫   arched steel hall, unpressurised, 18 m door
// ============================================================
import { clamp, lerp } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { railing } from './space-base.js';

const PI = Math.PI, HID = { visible: false };
const CREAM = [0.80, 0.765, 0.69], STRAP = '#3c3a36', WHITE2 = '#d9dcdd', ORANGE = '#c8601c', BLUE = '#27507e', GREY = '#8b9197', DK = '#3b4046';
const gap = (at, w, h, y = 0) => ({ at, w, h, y, kind: 'gap' });

export function buildShell(w, K, rt) {
  K.out(); K.region('xhab');
  inflatable(w, K, -30, -22, -2.6, -16.3, 'A'); inflatable(w, K, -42, -34, -2.6, -16.3, 'B'); inflatable(w, K, -54, -46, -2.6, -16.3, 'C');
  bags(w, K, [[-32, -4, -32, -15.6, 4], [-44, -4, -44, -15.6, 4], [-20.3, -5, -20.3, -14.5, 3], [-56, -4.4, -56, -15.4, 3]]);
  // spine: hull only between the modules
  const seg = (z, side, L) => { for (const [a, b] of L) K.hull({ x0: a, x1: b, z0: -2, z1: 2, y1: 3.5, sides: side, roof: false, floor: 0, ops: { n: [{ at: -60, w: 1.8, y: 1.0, h: 1.25, kind: 'win' }].filter((o) => o.at > a && o.at < b) } }); void z; };
  seg(0, 'n', [[-66, -54.9], [-45.1, -42.9], [-33.1, -30.9], [-21.1, -17]]); seg(0, 's', [[-66, -62.3], [-50.7, -48.3], [-36.7, -34.3], [-19.7, -17]]);
  K.face('hull', [-66, 3.52, 1.9], [49, 0, 0], [0, 0, -3.8], { step: 5 });
  roofKit(w, K);
  K.region('xsci'); sciShell(w, K);
  K.region('xops'); opsShell(w, K);
  K.region('xpow'); powerShell(w, K, rt);
  K.region('xlock'); lockShells(w, K, rt);
  K.region('hangar'); hangar(w, K, rt);
}

// ------------------------------------------------------------ inflatable module: arch section along z, open at the south end
function inflatable(w, K, x0, x1, zs, zn, letter) {
  const cx = (x0 + x1) / 2, a = (x1 - x0) / 2 + 0.92, H = 4.35, n = 2.7, L = zs - zn, NC = Math.round(L / 1.22), MC = 9, SU = 5, SV = 5;
  const sect = (t, r) => { const c = Math.cos(t), s = Math.sin(t); return [cx + Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * (a + r), Math.pow(Math.max(0, s), 2 / n) * (H + r) - 0.12]; };
  // equal arc steps around the section
  const T = [0]; { const N = 400, P = [], acc = [0]; for (let i = 0; i <= N; i++) P.push(sect(PI * i / N, 0)); for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); for (let k = 1; k <= MC * SV; k++) { const q = acc[N] * k / (MC * SV); let i = 1; while (acc[i] < q && i < N) i++; T.push(PI * (i - (acc[i] - q) / (acc[i] - acc[i - 1])) / N); } }
  const bulge = (u, v) => { const f = (q) => Math.pow(Math.abs(Math.sin(q * PI)), 0.62); return 0.13 * f(u) * f(v) - 0.01; };
  const NU = NC * SU, NV = MC * SV, P = [], g = mulberry32(x0 * -7 + 3);
  const slack = Array.from({ length: NC }, () => Array.from({ length: MC }, () => 0.75 + g() * 0.5));
  for (let i = 0; i <= NU; i++) { const row = []; for (let j = 0; j <= NV; j++) { const u = i / SU, v = j / SV, sl = slack[Math.min(NC - 1, Math.floor(u - 1e-6 < 0 ? 0 : u - 1e-6))][Math.min(MC - 1, Math.floor(v - 1e-6 < 0 ? 0 : v - 1e-6))]; const q = sect(T[j], bulge(u, v) * sl); row.push([q[0], q[1], zs - L * i / NU]); } P.push(row); }
  const nor = (i, j) => { const A = P[Math.min(NU, i + 1)][j], B = P[Math.max(0, i - 1)][j], C = P[i][Math.min(NV, j + 1)], D = P[i][Math.max(0, j - 1)], e = [A[0] - B[0], A[1] - B[1], A[2] - B[2]], f = [C[0] - D[0], C[1] - D[1], C[2] - D[2]], r = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]], l = Math.hypot(...r) || 1; const s = r[0] * (P[i][j][0] - cx) + r[1] * (P[i][j][1] - 1) < 0 ? -1 : 1; return r.map((k) => k * s / l); };
  const Nn = P.map((r, i) => r.map((_, j) => nor(i, j)));
  const tone = (p) => { const d = clamp((1.15 - p[1]) / 1.15, 0, 1), k = 1 - 0.42 * d * d; return [CREAM[0] * k, CREAM[1] * k * (1 - d * 0.02), CREAM[2] * k]; };
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const c = tone(P[i][j]); K.quad('fabric', P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], c, [[j / SV, i / SU], [j / SV, (i + 1) / SU], [(j + 1) / SV, (i + 1) / SU], [(j + 1) / SV, i / SU]], [Nn[i][j], Nn[i + 1][j], Nn[i + 1][j + 1], Nn[i][j + 1]]); }
  // webbing on the seams
  const strap = (pts, wd, nrm) => { for (let k = 1; k < pts.length; k++) { const A = pts[k - 1], B = pts[k], n0 = nrm(k - 1), n1 = nrm(k), o = (p, m, s, sd) => [p[0] + m[0] * 0.018 + sd[0] * s, p[1] + m[1] * 0.018 + sd[1] * s, p[2] + m[2] * 0.018 + sd[2] * s], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, sd = [(n0[1] * d[2] - n0[2] * d[1]) / l, (n0[2] * d[0] - n0[0] * d[2]) / l, (n0[0] * d[1] - n0[1] * d[0]) / l]; K.quad('fabric', o(A, n0, -wd, sd), o(A, n0, wd, sd), o(B, n1, wd, sd), o(B, n1, -wd, sd), STRAP, null, [n0, n0, n1, n1]); K.quad('fabric', o(A, n0, wd, sd), o(A, n0, -wd, sd), o(B, n1, -wd, sd), o(B, n1, wd, sd), STRAP, null, [n0, n0, n1, n1]); } };
  for (let i = SU; i < NU; i += SU) strap(P[i].filter((_, j) => j % 2 === 0 || j === NV), 0.055, (k) => Nn[i][Math.min(NV, k * 2)]);
  for (let j = SV; j < NV; j += SV) strap(P.filter((_, i) => i % 5 === 0).map((r) => r[j]), 0.045, (k) => Nn[Math.min(NU, k * 5)][j]);
  // hard end cap with the window: stepped rings
  const ring = (r0, z0, r1, z1, mat, col) => { const N = 40; for (let k = 0; k < N; k++) { const t0 = PI * k / N, t1 = PI * (k + 1) / N, S = (t, r) => { const c = Math.cos(t), s = Math.sin(t); return [cx + Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * (a + r), Math.pow(s, 2 / n) * (H + r) - 0.12]; }, A = S(t0, r0), B = S(t1, r0), C = S(t1, r1), D = S(t0, r1); K.quad(mat, [...B, z0], [...A, z0], [...D, z1], [...C, z1], col); } };
  const z = zn - 0.02; ring(0.06, z + 0.35, 0.06, z - 0.02, 'paint', WHITE2); ring(0.06, z - 0.02, -0.02, z - 0.10, 'paint', WHITE2); ring(-0.02, z - 0.10, -0.24, z - 0.10, 'paint', WHITE2); ring(-0.24, z - 0.10, -0.30, z - 0.02, 'paint', '#b4b8bb');
  // cap plate with the opening
  const zc = z - 0.02, W0 = cx - 1.1, W1 = cx + 1.1, Y0 = 1.1, Y1 = 2.2, NN = 28; for (let k = 0; k < NN; k++) { const xa = lerp(cx - a + 0.3, cx + a - 0.3, k / NN), xb = lerp(cx - a + 0.3, cx + a - 0.3, (k + 1) / NN), top = (x) => Math.pow(1 - Math.pow(Math.min(1, Math.abs(x - cx) / (a - 0.28)), n), 1 / n) * (H - 0.28) - 0.12, mid = (xa + xb) / 2, q = (ya0, yb0, ya1, yb1) => { if (ya1 - ya0 > 0.01 || yb1 - yb0 > 0.01) K.quad('hull', [xb, yb0, zc], [xa, ya0, zc], [xa, Math.max(ya0, ya1), zc], [xb, Math.max(yb0, yb1), zc]); }; if (mid > W0 && mid < W1) { q(-0.3, -0.3, Y0, Y0); q(Y1, Y1, top(xa), top(xb)); } else q(-0.3, -0.3, top(xa), top(xb)); }
  K._outFrame({ p: (u, y) => [-u, y, zc], n: [0, 0, -1] }, { u0: -W1, u1: -W0, y: Y0, h: 1.1, kind: 'win', odep: 0.42 }, { floor: 0 });
  for (const s of [-1, 1]) { K.at(cx + s * 2.55, 0, zc, 0, () => { K.box('paint', -0.5, 0.35, -0.42, 0.5, 1.75, 0.02, { col: s < 0 ? '#c9cdd0' : '#b9bec2', bev: 0.03 }); K.box('dark', -0.40, 0.5, -0.435, 0.40, 0.95, -0.40, { col: '#22262a' }); K.box('paint', -0.42, 1.05, -0.44, 0.42, 1.62, -0.40, { col: WHITE2 }); }); K.tube('paint', [[cx + s * 2.2, 1.75, zc - 0.2], [cx + s * 2.2, 2.6, zc - 0.2], [cx + s * 1.5, 3.1, zc - 0.05]], 0.045, { col: s < 0 ? ORANGE : '#a7adb2' }); }
  K.sign(letter, cx, 3.05, zc - 0.012, PI, 0.95, 0.95, { bg: ORANGE, fg: '#f3efe6' });
  // legs + collision
  for (const s of [-1, 1]) { w.B(cx + s * (a - 0.45) - 0.45, -0.2, zn + 0.2, cx + s * (a - 0.45) + 0.45, 2.7, zs + 0.2, 'wood', HID); w.B(cx + s * (a - 1.1) - 0.45, 2.7, zn + 0.2, cx + s * (a - 1.1) + 0.45, 3.75, zs + 0.2, 'wood', HID); }
  w.B(x0 + 0.4, 3.4, zn + 0.1, x1 - 0.4, 4.2, zs + 0.2, 'wood', HID); w.B(x0 + 1.0, 0, zn - 0.5, cx - 1.95, 1.78, zn - 0.1, 'metal', HID); w.B(cx + 1.95, 0, zn - 0.5, x1 - 1.0, 1.78, zn - 0.1, 'metal', HID);
}

/** Banks of regolith bags along lines [x0, z0, x1, z1, layers]. */
export function bags(w, K, list, col = [0.33, 0.315, 0.285]) {
  const g = mulberry32(411);
  for (const [x0, z0, x1, z1, lay] of list) {
    const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, yaw = Math.atan2(-dz, dx), H = 0.27;
    for (let r = 0; r < lay; r++) for (let q = 0; q < lay - r; q++) { const side = (q - (lay - r - 1) / 2) * 0.52, n = Math.floor((L - (r % 2) * 0.4) / 0.86); for (let i = 0; i < n; i++) { const s = (r % 2) * 0.4 + 0.43 + i * 0.86 + (g() - 0.5) * 0.06, x = x0 + dx * s - dz * side, z = z0 + dz * s + dx * side, k = 0.86 + g() * 0.24; K.at(x, r * H - 0.03, z, yaw + (g() - 0.5) * 0.12, () => bag(K, 0.9 + g() * 0.08, H + 0.05, 0.54, [col[0] * k, col[1] * k, col[2] * k]), 0, (g() - 0.5) * 0.06); } }
    for (let r = 0; r < lay; r++) { const hw = (lay - r) * 0.26 + 0.02; if (Math.abs(dx) > 0.7) w.B(x0, r * H, z0 - hw, x1, (r + 1) * H, z0 + hw, 'sandbag', HID); else w.B(x0 - hw, r * H, Math.min(z0, z1), x0 + hw, (r + 1) * H, Math.max(z0, z1), 'sandbag', HID); }
  }
}
/** One filled bag: squashed pillow, 60 triangles. */
export function bag(K, L, H, D, col) {
  const NX = 4, NZ = 3, P = (i, j, s) => { const u = i / NX * 2 - 1, v = j / NZ * 2 - 1, e = 1 - 0.16 * v * v, f = 1 - 0.12 * u * u, b = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 3.2)) * Math.max(0, 1 - Math.pow(Math.abs(v), 3)), 0.42); return [u * L / 2 * e, H / 2 + s * H / 2 * b, v * D / 2 * f]; };
  for (const s of [1, -1]) for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { if (s < 0 && j > 0 && j < NZ - 1) continue; const N = (a, b) => { const e = 0.04, u = a / NX * 2 - 1, v = b / NZ * 2 - 1, n = [u * 0.8 * Math.abs(u) + e * 0, s * 0.8, v * 1.1 * Math.abs(v)], l = Math.hypot(...n); return n.map((q) => q / l); }, a = P(i, j, s), b = P(i + 1, j, s), c = P(i + 1, j + 1, s), d = P(i, j + 1, s); if (s > 0) K.quad('fabric', d, c, b, a, col, null, [N(i, j + 1), N(i + 1, j + 1), N(i + 1, j), N(i, j)]); else K.quad('fabric', a, b, c, d, col, null, [N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1)]); }
}

// ------------------------------------------------------------ roof equipment
export const hvac = (K, x, y, z, yaw, L = 2.2, W = 1.3, H = 0.9) => K.at(x, y, z, yaw, () => {
  K.box('paint', -L / 2, 0.12, -W / 2, L / 2, H, W / 2, { col: '#c3c8cb', bev: 0.035 }); for (const s of [-1, 1]) K.box('steel', -L / 2 + 0.1, 0, s * W * 0.32 - 0.05, L / 2 - 0.1, 0.13, s * W * 0.32 + 0.05, { col: '#6c7277' });
  const n = Math.max(1, Math.round(L / 1.1)); for (let i = 0; i < n; i++) { const cx = -L / 2 + L * (i + 0.5) / n, r = Math.min(W, L / n) * 0.36; K.cyl('dark', cx, H - 0.01, 0, r + 0.05, 0.09, { col: '#4c5257', seg: 20 }); K.cyl('dark', cx, H + 0.081, 0, r, 0.004, { col: '#0f1113', seg: 20, bev: 0 }); for (let k = 0; k < 6; k++) K.at(cx, H + 0.09, 0, k * PI / 3, () => K.box('paint', 0.04, 0, -0.035, r * 0.96, 0.012, 0.035, { col: '#8b9197', bev: 0 }), 0, 0); K.cyl('paint', cx, H + 0.085, 0, 0.07, 0.03, { col: '#33383c', seg: 10 }); }
  for (let i = 0; i < 5; i++) K.box('dark', -L / 2 + 0.12, 0.24 + i * 0.11, W / 2, L / 2 - 0.12, 0.29 + i * 0.11, W / 2 + 0.012, { col: '#30353a', bev: 0 });
});
export const tank = (K, x, y, z, yaw, L, r, col = WHITE2, mat = 'paint') => K.at(x, y + r + 0.12, z, yaw, () => { K.lathe(mat, [[0, -L / 2], [r * 0.5, -L / 2 + r * 0.08], [r * 0.85, -L / 2 + r * 0.32], [r, -L / 2 + r * 0.75], [r, L / 2 - r * 0.75], [r * 0.85, L / 2 - r * 0.32], [r * 0.5, L / 2 - r * 0.08], [0, L / 2]], 0, 0, 0, { axis: 'x', seg: 24, col }); for (const s of [-1, 1]) { K.torus('steel', s * L * 0.27, 0, 0, r + 0.012, 0.026, { axis: 'x', seg: 28, rs: 6, col: '#7b8187' }); K.box('steel', s * L * 0.27 - 0.06, -r - 0.12, -r * 0.7, s * L * 0.27 + 0.06, -r * 0.72, r * 0.7, { col: '#5d6368' }); } K.cyl('steel', L * 0.38, r * 0.9, 0, 0.05, 0.22, { seg: 10, col: '#9aa0a5' }); });
/** Pipe run along points with flanges. */
export const pipe = (K, pts, r, col, o = {}) => { K.tube(o.mat || 'paint', pts, r, { col, seg: o.seg || 10 }); if (o.fl !== false) for (let i = 1; i < pts.length; i++) { const A = pts[i - 1], B = pts[i], L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), n = Math.floor(L / (o.every || 3)); for (let k = 1; k <= n; k++) { const t = k / (n + 1), p = [0, 1, 2].map((q) => lerp(A[q], B[q], t)), d = [0, 1, 2].map((q) => (B[q] - A[q]) / L * 0.035); K.tube('steel', [p.map((q, e) => q - d[e]), p.map((q, e) => q + d[e])], r * 1.42, { seg: 14, col: '#565d64' }); } } };

function roofKit(w, K) {
  const R = 3.84;     // roof line of the rigid modules (h + 0.34)
  // 食堂: h 3.5
  K.hull({ x0: -34, x1: -20, z0: 2.3, z1: 15, y1: R, sides: 'sew', ops: { s: [gap(-27, 4.7, 3.55)], e: [{ at: 9, w: 3.0, y: 0.9, h: 1.5, kind: 'win' }] }, bands: [[2.72, 0.16, ORANGE]] });
  hvac(K, -30.5, R, 6, 0, 3.2, 1.5); hvac(K, -30.5, R, 10.5, 0, 2.2, 1.3); tank(K, -23.5, R, 6.2, PI / 2, 3.4, 0.55, '#b9c4ce'); K.cyl('paint', -24, R, 11.5, 0.35, 0.7, { col: GREY, seg: 18 }); K.cyl('dark', -24, R + 0.7, 11.5, 0.45, 0.12, { col: '#2c3135', seg: 18 });
  pipe(K, [[-29, R + 0.45, 7], [-26.6, R + 0.45, 7], [-26.6, R + 0.45, 3], [-26.6, 3.75, 2.6]], 0.08, '#a9b0b6'); w.B(-32.1, R - 0.05, 5.2, -28.9, R + 0.95, 6.8, 'metal', HID); w.B(-31.6, R - 0.05, 9.8, -29.4, R + 0.95, 11.2, 'metal', HID); w.B(-24.1, R - 0.05, 4.4, -22.9, R + 1.3, 8, 'metal', HID);
  // 医務室 h 3.2 + 薬品庫 2.9, 整備室 3.4
  K.hull({ x0: -48, x1: -37, z0: 2.3, z1: 13, y1: 3.54, sides: 'sew', ops: { s: [gap(-42.5, 9.7, 3.6)] }, bands: [[2.45, 0.16, '#b8323a']] }); K.hull({ x0: -47, x1: -38, z0: 13.3, z1: 18, y1: 3.24, sides: 'sew' }); hvac(K, -45, 3.54, 7, PI / 2, 2.4, 1.3); tank(K, -40, 3.54, 8.5, PI / 2, 2.6, 0.42, '#d7dbdd');
  K.hull({ x0: -62, x1: -51, z0: 2.3, z1: 13, y1: 3.74, sides: 'sew', bands: [[2.62, 0.16, '#c79a1c']] }); hvac(K, -59.5, 3.74, 9.5, 0, 2.6, 1.4); pipe(K, [[-61.5, 3.95, 4], [-54, 3.95, 4], [-54, 3.95, 12.6], [-54, 0.2, 13.55]], 0.11, '#b7a26a', { every: 2.4 }); pipe(K, [[-61.5, 3.95, 4.4], [-54.4, 3.95, 4.4], [-54.4, 3.95, 12.6], [-54.4, 0.2, 13.55]], 0.07, '#7d8b98', { every: 2.4 });
  // service crates between the modules + regolith bank on the south side
  bags(w, K, [[-36.2, 13.5, -34.9, 13.5, 2]]);
  // link tunnel
  K.hull({ x0: -29, x1: -25, z0: 15.68, z1: 39.4, y1: 3.54, sides: 'we', ops: { w: [{ at: 24, w: 1.8, y: 1.0, h: 1.25, kind: 'win' }, { at: 34, w: 1.8, y: 1.0, h: 1.25, kind: 'win' }] } }); K.hull({ x0: -29, x1: -25, z0: 39.4, z1: 44, y1: 3.54, sides: 'ws' }); K.hull({ x0: -25, x1: -20.9, z0: 40, z1: 44, y1: 3.54, sides: 'ns' });
  // dome corridors
  K.hull({ x0: -2, x1: 2, z0: -33.7, z1: -17.2, y1: 3.54, sides: 'we', ops: { w: [{ at: -22, w: 1.6, y: 1.0, h: 1.25, kind: 'win' }, { at: -29, w: 1.6, y: 1.0, h: 1.25, kind: 'win' }], e: [{ at: -22, w: 1.6, y: 1.0, h: 1.25, kind: 'win' }, { at: -29, w: 1.6, y: 1.0, h: 1.25, kind: 'win' }] } });
  K.hull({ x0: -2, x1: 2, z0: 17.2, z1: 29.3, y1: 3.54, sides: 'we', ops: { w: [{ at: 22, w: 1.6, y: 1.0, h: 1.25, kind: 'win' }], e: [{ at: 22, w: 1.6, y: 1.0, h: 1.25, kind: 'win' }] } });
  K.hull({ x0: 17.2, x1: 23.6, z0: -2, z1: 2, y1: 3.54, sides: 'ns' });
  // dome ring wall outside: printed footing + panels + buttresses at the gates
  const r = 17.55, N = 72; for (let i = 0; i < N; i++) { const a0 = i / N * PI * 2, a1 = (i + 1) / N * PI * 2, am = (a0 + a1) / 2, P = (a, q, y) => [Math.sin(a) * q, y, -Math.cos(a) * q]; if ([0, PI / 2, PI, -PI / 2].some((g) => Math.abs(Math.atan2(Math.sin(am - g), Math.cos(am - g))) < 0.13)) continue; K.quad('printed', P(a1, r + 0.55, -0.4), P(a0, r + 0.55, -0.4), P(a0, r + 0.12, 1.5), P(a1, r + 0.12, 1.5), '#c9c6c0'); K.quad('printed', P(a1, r + 0.12, 1.5), P(a0, r + 0.12, 1.5), P(a0, r - 0.1, 1.62), P(a1, r - 0.1, 1.62), '#c9c6c0'); K.quad('hull', P(a1, r, 1.5), P(a0, r, 1.5), P(a0, r, 2.95), P(a1, r, 2.95)); if (i % 3 === 0) { const S = P(a0, r + 0.02, 0); K.at(S[0], 0, S[2], -a0, () => K.box('paint', -0.09, 1.5, -0.16, 0.09, 2.95, 0.05, { col: '#a9afb3', bev: 0.02 })); } }
  K.torus('paint', 0, 3.0, 0, 17.35, 0.3, { seg: 72, rs: 10, col: '#c4c8ca' });
}

// ------------------------------------------------------------ science wing
function sciShell(w, K) {
  const W = (at, wd, y, h) => ({ at, w: wd, y, h, kind: 'win' });
  K.hull({ x0: 24.3, x1: 41.15, z0: -17, z1: -2.2, y1: 4.55, sides: 'nw', ops: { w: [W(-10, 3.0, 1.0, 1.7)] }, bands: [[3.42, 0.16, '#3f8a4e']] });
  K.hull({ x0: 41.15, x1: 58, z0: -17, z1: -2.2, y1: 3.76, sides: 'ne', ops: { n: [gap(45, 4.6, 3.6)], e: [gap(-13.5, 7.7, 3.4)] }, bands: [[2.62, 0.16, BLUE]] });
  K.hull({ x0: 58.3, x1: 64, z0: -17, z1: -10, y1: 3.24, sides: 'nse' });
  K.hull({ x0: 24.3, x1: 41.15, z0: 2.2, z1: 17, y1: 3.76, sides: 'sw', ops: { w: [W(10, 3.0, 1.0, 1.4)] }, bands: [[2.62, 0.16, BLUE]] });
  K.face('hull', [24.15, 3.78, 2.2], [34.2, 0, 0], [0, 0, -4.4], { step: 5 });
  // hydroponics skylight: glazed ridge along the roof
  for (let i = 0; i < 6; i++) { const x = 25.9 + i * 2.55; K.at(x, 4.55, -9.6, 0, () => { K.box('paint', -1.1, 0, -5.4, -0.98, 0.35, 5.4, { col: '#c3c8cb', bev: 0.02 }); K.box('paint', 0.98, 0, -5.4, 1.1, 0.35, 5.4, { col: '#c3c8cb', bev: 0.02 }); K.box('paint', -1.1, 0, -5.4, 1.1, 0.35, -5.28, { col: '#c3c8cb', bev: 0.02 }); K.box('paint', -1.1, 0, 5.28, 1.1, 0.35, 5.4, { col: '#c3c8cb', bev: 0.02 }); K.box('dark', -0.98, 0.2, -5.28, 0.98, 0.235, 5.28, { col: '#10161a', bev: 0 }); for (let k = -2; k <= 2; k++) K.box('paint', -1.0, 0.2, k * 2.1 - 0.05, 1.0, 0.33, k * 2.1 + 0.05, { col: '#aeb4b8', bev: 0.01 }); }); }
  w.B(24.8, 4.4, -15, 40.4, 4.9, -4.2, 'metal', HID);
  hvac(K, 45, 3.76, -8, 0, 3.2, 1.6); hvac(K, 51, 3.76, -8, 0, 3.2, 1.6); tank(K, 48, 3.76, -12.6, 0, 5.2, 0.5, '#c7d0d6'); w.B(43.4, 3.7, -8.8, 52.6, 4.7, -7.2, 'metal', HID); w.B(45.4, 3.7, -13.1, 50.6, 4.95, -12.1, 'metal', HID);
  hvac(K, 29, 3.76, 9, PI / 2, 2.6, 1.5); hvac(K, 33.5, 3.76, 9, PI / 2, 2.6, 1.5); pipe(K, [[29, 4.2, 7.6], [29, 4.2, 4.2], [47.5, 4.2, 4.2]], 0.12, '#c8b27c', { every: 2.6 }); pipe(K, [[33.5, 4.15, 7.6], [33.5, 4.15, 4.6], [47.5, 4.15, 4.6]], 0.08, '#8b98a4', { every: 2.6 });
  K.hull({ x0: 43, x1: 47, z0: -33.8, z1: -17.68, y1: 3.54, sides: 'we' });
}

// ------------------------------------------------------------ operations: two storeys, window band, visors, roof
function opsShell(w, K) {
  const W = (at, wd, y, h) => ({ at, w: wd, y, h, kind: 'win' }), U = 4.4, X0 = -16, X1 = 16, Z0 = -58, Z1 = -34.3, T = 9.2, NW = [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5];
  K.hull({ x0: X0, x1: X1, z0: Z0, z1: Z1, y1: T, ch: 0.3, sides: 'nsew', ops: {
    n: [gap(0, 4.7, 3.3), ...NW.map((x) => W(x, 3.1, U + 0.95, 2.1))], s: [gap(0, 4.7, 3.6), W(3, 3.1, U + 0.95, 1.7), W(8, 3.1, U + 0.95, 1.7)],
    w: [W(-52, 3, 1.0, 1.6), W(-54, 3.1, U + 0.95, 2.1), W(-48.5, 3.1, U + 0.95, 2.1), W(-39, 3.0, U + 0.95, 1.7)], e: [gap(-48.3, 4.7, 3.3), W(-54, 3.1, U + 0.95, 2.1)] }, bands: [[4.02, 0.3, '#2c3a48'], [3.86, 0.1, ORANGE]] });
  // sun visors over the control-room windows
  const visor = (x, y, z, yaw, L) => K.at(x, y, z, yaw, () => { K.quad('paint', [-L / 2, 0, 0], [L / 2, 0, 0], [L / 2, -0.28, 0.95], [-L / 2, -0.28, 0.95], '#c9cdd0'); K.quad('paint', [L / 2, -0.03, 0], [-L / 2, -0.03, 0], [-L / 2, -0.31, 0.95], [L / 2, -0.31, 0.95], '#3b4046'); K.box('paint', -L / 2, -0.33, 0.92, L / 2, -0.26, 0.98, { col: '#aeb4b8', bev: 0.01 }); for (const s of [-1, 1]) K.bar('paint', [s * (L / 2 - 0.1), -0.7, 0.02], [s * (L / 2 - 0.1), -0.24, 0.8], 0.05, '#8b9197'); });
  for (const x of NW) visor(x, U + 3.42, Z0 - 0.34, PI, 3.6); for (const z of [-54, -48.5]) visor(X0 - 0.34, U + 3.42, z, -PI / 2, 3.6); visor(X1 + 0.34, U + 3.42, -54, PI / 2, 3.6);
  // roof: parapet, plant, landing-control mast, dishes
  const P = 0.75; for (const [a, b, c, d] of [[X0 - 0.34, Z0 - 0.34, X1 + 0.34, Z0 - 0.14], [X0 - 0.34, Z1 + 0.14, X1 + 0.34, Z1 + 0.34], [X0 - 0.34, Z0 - 0.14, X0 - 0.14, Z1 + 0.14], [X1 + 0.14, Z0 - 0.14, X1 + 0.34, Z1 + 0.14]]) { K.box('paint', a, T - 0.35, b, c, T + P, d, { col: '#c3c7ca', bev: 0.02, step: 4 }); w.B(a, T - 0.4, b, c, T + P, d, 'metal', HID); }
  hvac(K, -11, T, -38.5, 0, 4.2, 1.8, 1.2); hvac(K, -5.5, T, -38.5, 0, 3.2, 1.8, 1.2); w.B(-13.1, T - 0.1, -39.4, -3.9, T + 1.3, -37.6, 'metal', HID); tank(K, 9, T, -38, 0, 4.6, 0.6, '#c7d0d6'); w.B(6.7, T - 0.1, -38.6, 11.3, T + 1.45, -37.4, 'metal', HID);
  K.at(11.5, T, -53, 0, () => { K.box('paint', -1.3, 0, -1.3, 1.3, 0.5, 1.3, { col: '#9aa0a5', bev: 0.04 }); mast(K, 9.5); }); w.B(10.2, T - 0.1, -54.3, 12.8, T + 0.5, -51.7, 'metal', HID);
  dish(K, -11, T, -53, 2.2, -0.7, 0.75); w.B(-12, T - 0.1, -54, -10, T + 1.2, -52, 'metal', HID); dish(K, -4.5, T, -54, 1.1, 0.5, 0.9);
  K.box('paint', 9.42, 2.9, Z1 + 0.30, 12.98, 3.7, Z1 + 0.42, { col: '#8b9197', bev: 0.02 }); K.sign('管制棟', 11.2, 3.3, Z1 + 0.425, 0, 3.4, 0.72, { sub: 'OPERATIONS', bg: '#dfe2e2' }); K.box('paint', -10.98, 2.8, Z0 - 0.42, -7.42, 3.6, Z0 - 0.30, { col: '#8b9197', bev: 0.02 }); K.sign('管制棟', -9.2, 3.2, Z0 - 0.425, PI, 3.4, 0.72, { sub: 'OPERATIONS', bg: '#dfe2e2' });
}
/** Lattice mast with cross arms, h metres. */
export function mast(K, h, o = {}) {
  const a = 0.55, b = 0.18, N = Math.round(h / 0.9), R = (t) => lerp(a, b, t), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], col = o.col || '#c9cdd0'; for (let i = 0; i < N; i++) { const y0 = h * i / N, y1 = h * (i + 1) / N, r0 = R(i / N), r1 = R((i + 1) / N); for (let k = 0; k < 4; k++) { const [x, z] = C[k], [x2, z2] = C[(k + 1) % 4]; K.bar('paint', [x * r0, y0, z * r0], [x * r1, y1, z * r1], 0.06, i % 4 < 2 ? col : ORANGE); K.bar('paint', [x * r1, y1, z * r1], [x2 * r1, y1, z2 * r1], 0.03, col); K.bar('paint', [x * r0, y0, z * r0], [x2 * r1, y1, z2 * r1], 0.028, col); } }
  K.cyl('paint', 0, h, 0, 0.03, 2.2, { col: '#d9dcdd', seg: 8 }); for (const [y, L] of [[h * 0.72, 1.6], [h * 0.88, 1.1]]) { K.bar('paint', [-L, y, 0], [L, y, 0], 0.05, col); for (const s of [-1, 1]) { K.cyl('paint', s * L, y - 0.35, 0, 0.09, 0.7, { col: '#e6e8e8', seg: 12, bev: 0.03 }); } } K.sphere('beacon', 0, h + 2.25, 0, 0.09, { seg: 10, rings: 6, col: [5, 0.5, 0.25] });
}
/** Parabolic dish on a yoke. el: elevation (rad). */
export function dish(K, x, y, z, R, yaw, el, o = {}) {
  K.at(x, y, z, yaw, () => { const hub = R * 0.75 + 0.35; K.cyl('paint', 0, 0, 0, 0.42 * Math.sqrt(R), 0.3, { col: '#8b9197', seg: 20 }); K.cyl('paint', 0, 0.3, 0, 0.2 * Math.sqrt(R), hub - 0.3, { col: '#c3c8cb', seg: 18, r2: 0.15 * Math.sqrt(R) }); K.box('paint', -0.35 * R * 0.5, hub - 0.18, -0.16, 0.35 * R * 0.5, hub + 0.18, 0.16, { col: '#aeb4b8', bev: 0.03 });
    K.at(0, hub, 0, 0, () => { const S = 40, Q = 8, f = R * 0.72, prof = []; for (let i = 0; i <= Q; i++) { const r = R * i / Q; prof.push([r, r * r / (4 * f)]); } const z0 = 0.35; K.lathe('paint', prof, 0, 0, z0, { axis: 'z', seg: S, col: o.col || '#dfe2e2', flip: true, crease: 3 }); K.lathe('paint', prof.map(([r, t]) => [r, t - 0.05]), 0, 0, z0, { axis: 'z', seg: S, col: '#b4b9bd', crease: 3 }); K.torus('paint', 0, 0, z0 + R * R / (4 * f) - 0.02, R, 0.04, { axis: 'z', seg: S, rs: 6, col: '#c9cdd0' }); for (let k = 0; k < 12; k++) { const a = k / 12 * PI * 2, r0 = R * 0.18, r1 = R * 0.94; K.bar('paint', [Math.cos(a) * r0, Math.sin(a) * r0, z0 - 0.2], [Math.cos(a) * r1, Math.sin(a) * r1, z0 + r1 * r1 / (4 * f) - 0.09], 0.05, '#9aa0a5', 0.09); } K.cyl('paint', 0, 0, z0 - 0.35, R * 0.2, 0.32, { axis: 'z', col: '#9aa0a5', seg: 18 }); for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2 + PI / 2; K.tube('paint', [[Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86, z0 + 0.74 * R * R / (4 * f)], [Math.cos(a) * 0.1, Math.sin(a) * 0.1, z0 + f * 0.97]], 0.022 + R * 0.006, { col: '#d0d4d6', seg: 6 }); } K.cyl('paint', 0, 0, z0 + f * 0.93, 0.10 + R * 0.03, 0.22, { axis: 'z', col: '#7d8389', seg: 14 }); }, -el); });
}

// ------------------------------------------------------------ power building: printed regolith, battered walls, buttresses, radiators
const PR = '#fbfaf6';
function powerShell(w, K, rt) {
  const X0 = -20, X1 = 20, Z0 = 30.3, Z1 = 66.3, T = 10.45, B = 1.25, U = 0.42, D2 = 2.2;
  const sideP = { n: { p: (u, y, k) => [X1 + k - u, y, Z0 - k], L: X1 - X0 }, s: { p: (u, y, k) => [X0 - k + u, y, Z1 + k], L: X1 - X0 }, w: { p: (u, y, k) => [X0 - k, y, Z0 - k + u], L: Z1 - Z0 }, e: { p: (u, y, k) => [X1 + k, y, Z1 + k - u], L: Z1 - Z0 } };
  const O = { n: [[0, 4.75, 3.62]], s: [[0, 4.75, 3.45]], w: [[42, 4.75, 3.62]], e: [] }, off = (y) => lerp(B, U, clamp(y / T, 0, 1));
  for (const s of 'nsew') { const S = sideP[s], uAt = (at) => (s === 'n' ? X1 - at : s === 's' ? at - X0 : s === 'w' ? at - Z0 : Z1 - at), holes = O[s].map(([at, wd, h]) => [uAt(at) - wd / 2, uAt(at) + wd / 2, h]), ys = [-0.4, 1.8, 3.62, 6.2, T], Q = (u, y) => S.p(u + (u < 0.01 ? 0 : u > S.L - 0.01 ? 2 * off(y) : off(y)), y, off(y));
    const cuts = [0, S.L, ...holes.flatMap((h) => [h[0], h[1]])].sort((a, b) => a - b); for (let i = 1; i < cuts.length; i++) { const h = holes.find((q) => cuts[i - 1] >= q[0] - 0.01 && cuts[i] <= q[1] + 0.01); for (let j = 1; j < ys.length; j++) { if (h && ys[j] <= h[2] + 0.2) continue; const n = Math.max(1, Math.round((cuts[i] - cuts[i - 1]) / 5)); for (let k = 0; k < n; k++) { const a = lerp(cuts[i - 1], cuts[i], k / n), b = lerp(cuts[i - 1], cuts[i], (k + 1) / n), dust = (y) => { const d = clamp((1.6 - y) / 1.6, 0, 1); return 1 - 0.2 * d; }, c0 = dust(ys[j - 1]), c = [0.98 * c0, 0.975 * c0, 0.96 * c0]; K.quad('printed', Q(a, ys[j - 1]), Q(b, ys[j - 1]), Q(b, ys[j]), Q(a, ys[j]), c); } } }
    // deep reveal where a tunnel enters
    for (const [a, b, h] of holes) { const q = (u, y, k) => S.p(u + k, y, k), y1 = 3.62; for (const [u, dir] of [[a, 1], [b, -1]]) { const A = [q(u, -0.4, 0.1), q(u, -0.4, off(0)), q(u, y1, off(y1)), q(u, y1, 0.1)]; if (dir > 0) K.quad('printed', A[1], A[0], A[3], A[2], '#c9c6c0'); else K.quad('printed', A[0], A[1], A[2], A[3], '#c9c6c0'); } K.quad('printed', q(b, y1, 0.1), q(a, y1, 0.1), q(a, y1, off(y1)), q(b, y1, off(y1)), '#c9c6c0'); void h; }
    // buttresses
    const n = Math.round(S.L / 5.2); for (let i = 0; i <= n; i++) { const u = S.L * i / n; if (holes.some((h) => u > h[0] - 0.7 && u < h[1] + 0.7)) continue; const uc = clamp(u, 0.5, S.L - 0.5), R = (du, y, k) => S.p(uc + du + off(y), y, off(y) + k), W = 0.42, e0 = 1.15, e1 = 0.12, yt = T - 1.4; K.quad('printed', R(-W, -0.4, e0), R(W, -0.4, e0), R(W, yt, e1), R(-W, yt, e1), PR); K.quad('printed', R(-W, -0.4, 0), R(-W, -0.4, e0), R(-W, yt, e1), R(-W, yt, 0), PR); K.quad('printed', R(W, -0.4, e0), R(W, -0.4, 0), R(W, yt, 0), R(W, yt, e1), PR); K.quad('printed', R(-W, yt, e1), R(W, yt, e1), R(W, yt + 0.2, 0), R(-W, yt + 0.2, 0), PR);
      const c = S.p(uc + 1, 0, B + 0.5); w.B(c[0] - 0.62, -0.3, c[2] - 0.62, c[0] + 0.62, 4.2, c[2] + 0.62, 'concrete', HID); }
    // between the buttresses: louvres, risers, flood lamps
    const yw = { n: PI, s: 0, w: -PI / 2, e: PI / 2 }[s], at = (u, y, d, fn) => { const p = S.p(u + off(y), y, off(y) + d); K.at(p[0], p[1], p[2], yw, fn, -0.079); };
    for (let i = 0; i < n; i++) { const uc = S.L * (i + 0.5) / n, t = (i * 5 + 'nswe'.indexOf(s) * 3) % 4; if (holes.some((h) => uc > h[0] - 1.6 && uc < h[1] + 1.6)) continue;
      if (t % 2 === 0) at(uc, 6.5, 0, () => { K.box('dark', -1.25, -0.72, 0, 1.25, 0.72, 0.03, { col: '#15181b', bev: 0 }); for (const [a, b, c, d] of [[-1.38, -0.86, 1.38, -0.72], [-1.38, 0.72, 1.38, 0.86], [-1.38, -0.72, -1.25, 0.72], [1.25, -0.72, 1.38, 0.72]]) K.box('paint', a, b, 0, c, d, 0.22, { col: '#8b9197', bev: 0.015, step: 3 }); for (let k = 0; k < 8; k++) K.at(0, -0.62 + k * 0.178, 0.1, 0, () => K.box('paint', -1.25, -0.012, -0.1, 1.25, 0.012, 0.1, { col: '#b9bec2', bev: 0, step: 3 }), 0.65); });
      else if (t === 1) { const c = ['#a7adb2', '#b8743c', '#5d646a'], P = (y, d, du) => S.p(uc + du + off(y), y, off(y) + d); [[-0.35, 0.10], [0, 0.10], [0.3, 0.06]].forEach(([du, r], q) => { K.tube('paint', [P(0.0, 0.24, du), P(T - 0.3, 0.24, du), P(T + 0.55, 0.24, du), P(T + 0.86, 0.05, du), P(T + 0.86, -0.9, du)], r, { col: c[q], seg: 10 }); }); for (const y of [1.6, 4.2, 6.8, 9.2]) at(uc, y, 0, () => K.box('paint', -0.55, -0.05, 0, 0.5, 0.05, 0.36, { col: '#5d646a', bev: 0.012 })); at(uc + 0.95, 1.35, 0, () => { K.box('paint', -0.32, -0.42, 0, 0.32, 0.42, 0.24, { col: '#c9cdd0', bev: 0.02 }); K.box('dark', -0.22, 0.08, 0.24, 0.22, 0.3, 0.246, { col: '#15181b', bev: 0 }); }); }
      else { at(uc, 7.6, 0, () => { K.bar('paint', [0, 0, 0], [0, 0.1, 0.8], 0.09, '#5d646a'); K.at(0, 0.08, 0.85, 0, () => { K.box('paint', -0.32, -0.2, -0.1, 0.32, 0.2, 0.1, { col: '#33383c', bev: 0.03 }); K.box('beacon', -0.28, -0.16, 0.1, 0.28, 0.16, 0.107, { col: [3.3, 3.15, 2.8], bev: 0 }); }, 0.95); }); const q = S.p(uc, 7.5, 2.2), v = S.p(uc, 7.5, 3.2); K.lamp(q[0], q[1], q[2], 26, '#fff2dc', { dir: [(v[0] - q[0]) * 0.45, -0.89, (v[2] - q[2]) * 0.45], r: 17 }); } }
    // collision of the battered foot
    let cur = -B; for (const [a, b] of [...holes, [S.L + B, S.L + B]]) { if (a - cur > 0.1) { const p = S.p(cur, 0, 0.3), q = S.p(a, 0, B - 0.1); w.B(p[0], -0.3, p[2], q[0], 2.6, q[2], 'concrete', HID); } cur = b; }
    const cop = (u0, u1) => { const P = (u, y, k) => S.p(u, y, k); K.quad('printed', P(0, T, U), P(S.L + 2 * U, T, U), P(S.L + 2 * U, T + 0.7, U), P(0, T + 0.7, U), PR); K.quad('printed', P(0 + 0, T + 0.7, U), P(S.L + 2 * U, T + 0.7, U), P(S.L + 2 * U - U * 0 - 0.5, T + 0.7, U - 0.5), P(0.5, T + 0.7, U - 0.5), PR); const a = S.p(S.L + 2 * U - 0.5, T, U - 0.5), b = S.p(0.5, T, U - 0.5); K.quad('printed', a, b, [b[0], T + 0.7, b[2]], [a[0], T + 0.7, a[2]], PR); void u0; void u1; }; cop(); }
  for (const [a, b, c, d] of [[X0 - U, Z0 - U, X1 + U, Z0 + 0.08], [X0 - U, Z1 - 0.08, X1 + U, Z1 + U], [X0 - U, Z0, X0 + 0.08, Z1], [X1 - 0.08, Z0, X1 + U, Z1]]) w.B(a, T - 0.2, b, c, T + 0.7, d, 'concrete', HID);
  K.face('printed', [X0 - 0.1, T, Z1 + 0.1], [X1 - X0 + 0.2, 0, 0], [0, 0, Z0 - Z1 - 0.2], { step: 6, col: '#a8a49c' });
  // radiators: tall white panels over a heat-pipe header
  for (let i = 0; i < 7; i++) { const x = -15 + i * 5; radiator(K, x, T, 52, 0, 19, 3.4); w.B(x - 0.12, T - 0.1, 42.4, x + 0.12, T + 4.1, 61.6, 'metal', HID); } K.tube('paint', [[-17, T + 0.35, 41.6], [17, T + 0.35, 41.6]], 0.17, { col: '#a7adb2', seg: 12 }); K.tube('paint', [[-17, T + 0.35, 41.0], [17, T + 0.35, 41.0]], 0.17, { col: '#b8743c', seg: 12 }); for (const x of [-17, 0, 17]) K.box('paint', x - 0.5, T, 40.6, x + 0.5, T + 0.75, 42, { col: '#8b9197', bev: 0.04 });
  hvac(K, -13, T, 34, 0, 4, 1.8, 1.2); hvac(K, 12, T, 34, 0, 4, 1.8, 1.2); w.B(-15, T, 33.1, -11, T + 1.2, 34.9, 'metal', HID); w.B(10, T, 33.1, 14, T + 1.2, 34.9, 'metal', HID);
  K.sign('動力棟', -9, 4.6, Z0 - off(4.6) - 0.02, PI, 4.2, 0.9, { sub: 'REACTOR & LIFE SUPPORT', bg: '#d9b32c', fg: '#17181a' }); K.at(X1 + off(3.0) + 0.02, 3.4, 58.6, PI / 2, () => K.sign('動力棟', 0, 0, 0, 0, 4.2, 0.9, { sub: 'REACTOR & LIFE SUPPORT', bg: '#d9b32c', fg: '#17181a' }), -0.079); void D2; void rt;
}
/** Heat radiator standing along local z: panel L × H on struts. */
export function radiator(K, x, y, z, yaw, L, H) {
  K.at(x, y, z, yaw, () => { const n = Math.round(L / 1.9), g = 0.06; for (let i = 0; i < n; i++) { const a = -L / 2 + L * i / n + g / 2, b = -L / 2 + L * (i + 1) / n - g / 2; K.box('paint', -0.035, 0.6, a, 0.035, 0.6 + H, b, { col: '#e8eaea', bev: 0.012, step: 3 }); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) K.box('paint', s * 0.035, 0.75 + k * H / 4.2, a + 0.08, s * 0.05, 0.79 + k * H / 4.2, b - 0.08, { col: '#cfd3d5', bev: 0 }); K.cyl('steel', 0, 0, (a + b) / 2, 0.045, 0.62, { col: '#9aa0a5', seg: 8 }); } K.tube('steel', [[0, 0.55, -L / 2], [0, 0.55, L / 2]], 0.06, { col: '#a7adb2', seg: 8 }); K.tube('steel', [[0, 0.62 + H, -L / 2], [0, 0.62 + H, L / 2]], 0.05, { col: '#a7adb2', seg: 8 }); K.tube('paint', [[0, 0.55, -L / 2], [0, 0.35, -L / 2 - 0.4], [0, 0.35, -L / 2 - 0.9]], 0.06, { col: '#a7adb2', seg: 8 }); });
}

// ------------------------------------------------------------ airlock housings
function lockShells(w, K, rt) {
  const Z = { A1: 'nwe', A2: 'nws', A3: 'ns', A3b: 'nwe', A4: 'swe', A5: 'ens', A6: '', A8: '' };
  for (const L of rt.locks) { const s = Z[L.id]; if (!s) continue; const r = L.rect, D = L.outer, o = { at: D.at, w: D.w, h: D.h, kind: 'door' }, side = D.axis === 'x' ? (D.fixed < (r.z0 + r.z1) / 2 ? 'n' : 's') : D.fixed < (r.x0 + r.x1) / 2 ? 'w' : 'e';
    K.hull({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y1: 3.34, ch: 0.5, sides: s, ops: { [side]: [o] }, bands: [[2.55, 0.14, '#d9a21c']] });
    if (!s.includes(side)) continue; const n = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[side], yaw = Math.atan2(n[0], n[1]), px = D.axis === 'x' ? D.at : D.fixed, pz = D.axis === 'x' ? D.fixed : D.at;
    K.at(px + n[0] * 0.2, 0, pz + n[1] * 0.2, yaw, () => {     // apron, lamps, hand rails, number
      K.box('grate', -1.5, -0.05, 0.05, 1.5, 0.03, 1.9, { bev: 0 }); K.box('paint', -1.56, -0.2, 0.05, -1.5, 0.05, 1.95, { col: '#8b9197', bev: 0.01 }); K.box('paint', 1.5, -0.2, 0.05, 1.56, 0.05, 1.95, { col: '#8b9197', bev: 0.01 }); K.box('paint', -1.56, -0.2, 1.9, 1.56, 0.05, 1.96, { col: '#d9a21c', bev: 0.01 });
      for (const q of [-1, 1]) { K.tube('paint', [[q * 1.42, 0.75, 0.16], [q * 1.42, 0.75, 0.30], [q * 1.42, 1.75, 0.30], [q * 1.42, 1.75, 0.16]], 0.022, { col: '#d9a21c', seg: 8 }); K.box('paint', q * 1.62 - 0.13, 2.0, 0.14, q * 1.62 + 0.13, 2.34, 0.30, { col: '#4a5057', bev: 0.02 }); K.sphere('beacon', q * 1.62, 2.17, 0.33, 0.075, { seg: 12, rings: 8, col: [3.2, 2.9, 2.3] }); }
      K.box('paint', 1.2, 1.15, 0.14, 1.36, 1.45, 0.20, { col: '#33383c', bev: 0.01 }); }); }
}

// ------------------------------------------------------------ hangar: arched steel hall, no air, north door 18 m
export const HG = { x0: 24.3, x1: 62, z0: -66, z1: -34.3, cx: 43.15, hw: 18.85, eave: 5.4, top: 12.6, doorW: 18, doorH: 8.6, mez: 5 };
function hangar(w, K, rt) {
  const { x0, x1, z0, z1, cx, hw, eave, top, doorW, doorH } = HG, NA = 14, AR = [], L = z1 - z0; K.defZone('hangar', '格納庫', { power: 'aux', air: false, g: false, light: 0.75, rects: [[x0 - 0.4, z0 - 0.4, x1 + 0.4, z1 + 0.4, -0.4, 13]] }); const zone = K.zone;
  // section (inner line), from the west foot over the top to the east foot
  AR.push([-hw, 0], [-hw, eave]); for (let i = 1; i < NA; i++) { const t = PI - PI * i / NA; AR.push([Math.cos(t) * hw, eave + Math.sin(t) * (top - eave)]); } AR.push([hw, eave], [hw, 0]);
  const N2 = AR.map((_, i) => { const a = AR[Math.max(0, i - 1)], b = AR[Math.min(AR.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [-dy / l, dx / l]; }), offs = (k) => AR.map((p, i) => [cx + p[0] + N2[i][0] * k, p[1] + N2[i][1] * k]);
  const A = AR.map((p) => [cx + p[0], p[1]]), Bx = offs(0.42); let sI = 0; const S = [0]; for (let i = 1; i < A.length; i++) { sI += Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1]); S.push(sI); }
  for (let i = 1; i < A.length; i++) { const a = A[i - 1], b = A[i], nz = 6, seg = Math.max(1, Math.round((S[i] - S[i - 1]) / 2.7)); for (let k = 0; k < nz; k++) for (let q = 0; q < seg; q++) { const za = lerp(z0, z1, k / nz), zb = lerp(z0, z1, (k + 1) / nz), p = [0, 1].map((c) => lerp(a[c], b[c], q / seg)), r = [0, 1].map((c) => lerp(a[c], b[c], (q + 1) / seg)), sa = lerp(S[i - 1], S[i], q / seg), sb = lerp(S[i - 1], S[i], (q + 1) / seg), uv = [[za / 4.8, sa / 4.8], [zb / 4.8, sa / 4.8], [zb / 4.8, sb / 4.8], [za / 4.8, sb / 4.8]];
      if (hangarGap(p, r, za, zb)) continue; K.zone = zone; K.quad('hull', [p[0], p[1], zb], [p[0], p[1], za], [r[0], r[1], za], [r[0], r[1], zb], '#9da3a8', [uv[1], uv[0], uv[3], uv[2]]); } }
  // west / east side doors of the hall: openings are cut as boxes in the wall strip below the eaves
  K.zone = zone; const sideWall = (x, sg, ops) => { const F = (za, zb, ya, yb) => { if (zb - za > 0.02 && yb - ya > 0.02) K.face('hull', sg > 0 ? [x, ya, zb] : [x, ya, za], [0, 0, sg > 0 ? za - zb : zb - za], [0, yb - ya, 0], { col: '#9da3a8', step: 2.6 }); }; let c = z0; for (const [at, wd, h] of ops) { F(c, at - wd / 2, 0, eave); F(at - wd / 2, at + wd / 2, h, eave); c = at + wd / 2; } F(c, z1, 0, eave); };
  sideWall(x0, 1, [[-48.3, 2.0, 2.35]]); sideWall(x1, -1, []);
  // trusses
  const nF = 6; for (let f = 0; f <= nF; f++) { const z = lerp(z0 + 0.35, z1 - 0.35, f / nF), I = offs(-0.05), J = offs(-0.85), dz = 0.17; for (const [P, r] of [[I, 0.13], [J, 0.13]]) for (let i = 1; i < P.length; i++) for (const s of [-1, 1]) K.bar('paint', [P[i - 1][0], P[i - 1][1], z + s * dz], [P[i][0], P[i][1], z + s * dz], r, '#c9912a'); for (let i = 0; i < I.length; i++) { K.bar('paint', [I[i][0], I[i][1], z], [J[i][0], J[i][1], z], 0.08, '#a87820'); if (i) K.bar('paint', i % 2 ? [I[i - 1][0], I[i - 1][1], z] : [J[i - 1][0], J[i - 1][1], z], i % 2 ? [J[i][0], J[i][1], z] : [I[i][0], I[i][1], z], 0.075, '#a87820'); } for (const s of [-1, 1]) { const X = cx + s * (hw - 0.45); K.box('paint', X - 0.55, 0, z - 0.32, X + 0.55, 0.5, z + 0.32, { col: '#5d646a', bev: 0.02 }); w.B(X - 0.5, 0, z - 0.22, X + 0.5, eave, z + 0.22, 'metal', HID); } }
  // end walls
  const topAt = (x, k = 0) => { const q = clamp(Math.abs(x - cx) / hw, 0, 1); return eave + Math.sqrt(1 - q * q) * (top - eave) + k; }, poly = (P) => (x) => { for (let i = 2; i < P.length - 1; i++) if (x <= P[i][0] + 1e-6 && x >= P[i - 1][0] - 1e-6) { const d = P[i][0] - P[i - 1][0]; return d < 1e-6 ? P[i][1] : lerp(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / d); } return P[1][1]; }, endWall = (z, s, ops, inn) => { const Pl = inn ? A : Bx, tp = poly(Pl), cuts = Pl.slice(1, -1).map((q) => q[0]); for (const [at, wd] of ops) cuts.push(at - wd / 2, at + wd / 2); cuts.sort((a, b) => a - b); for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1], b = cuts[i]; if (b - a < 0.02) continue; const m = (a + b) / 2, o = ops.find(([at, wd]) => Math.abs(m - at) < wd / 2), y0 = o ? o[2] : inn ? 0 : -0.35, ys = [y0, ...[2.7, 5.4, 8.1].filter((y) => y > y0 + 0.3 && y < Math.min(tp(a + 1e-4), tp(b - 1e-4)) - 0.3)]; const P = (x, y) => [x, y, z]; for (let j = 0; j < ys.length; j++) { const lo = ys[j], ta = j + 1 < ys.length ? ys[j + 1] : tp(a + 1e-4), tb = j + 1 < ys.length ? ys[j + 1] : tp(b - 1e-4), q = [P(a, lo), P(b, lo), P(b, tb), P(a, ta)]; if (s < 0) K.quad('hull', q[1], q[0], q[3], q[2], inn ? '#9da3a8' : '#ffffff'); else K.quad('hull', ...q, inn ? '#9da3a8' : '#ffffff'); } } };
  endWall(z0, 1, [[cx, doorW, doorH]], true); endWall(z1, -1, [[45, 2.0, 2.35]], true);
  K.out(); K.region('xhangar'); endWall(z0 - 0.42, -1, [[cx, doorW, doorH]], false); endWall(z1 + 0.42, 1, [[45, 4.7, 3.4]], false);
  // outer skin + standing seams
  for (let i = 1; i < Bx.length; i++) { const a = Bx[i - 1], b = Bx[i], nz = 4; if (i === 1) { const F = (za, zb, ya, yb) => K.face('hull', [a[0], ya, za], [0, 0, zb - za], [0, yb - ya, 0], { step: 5 }); F(z0 - 0.42, -48.3 - 2.35, -0.35, eave); F(-48.3 + 2.35, z1 + 0.42, -0.35, eave); F(-48.3 - 2.35, -48.3 + 2.35, 3.3, eave); continue; } for (let k = 0; k < nz; k++) { const za = lerp(z0 - 0.42, z1 + 0.42, k / nz), zb = lerp(z0 - 0.42, z1 + 0.42, (k + 1) / nz), ya = i === Bx.length - 1 ? -0.35 : null, bb = ya === null ? b : [b[0], ya]; K.quad('hull', [a[0], a[1], za], [bb[0], bb[1], za], [bb[0], bb[1], zb], [a[0], a[1], zb], '#ffffff', [[za / 4.8, S[i - 1] / 4.8], [za / 4.8, S[i] / 4.8], [zb / 4.8, S[i] / 4.8], [zb / 4.8, S[i - 1] / 4.8]]); } }
  for (let f = 0; f <= 12; f++) { const z = lerp(z0 - 0.35, z1 + 0.35, f / 12), Q = offs(0.46); Q[0][1] = -0.3; Q[Q.length - 1][1] = -0.3; for (let i = 1; i < Q.length; i++) { if (i === 1 && Math.abs(z + 48.3) < 2.6) continue; K.bar('paint', [Q[i - 1][0], Q[i - 1][1], z], [Q[i][0], Q[i][1], z], 0.14, f % 2 ? '#c3c8cb' : '#aab0b5'); } }
  // door: portal frame, four leaves (two parked on each side), rails, beacon lights
  const Lf = doorW / 4 + 0.1, zD = z0 - 0.95; K.box('paint', cx - doorW / 2 - 0.5, 0, z0 - 0.75, cx - doorW / 2, doorH + 0.5, z0 + 0.1, { col: '#d9a21c', bev: 0.04, step: 3 }); K.box('paint', cx + doorW / 2, 0, z0 - 0.75, cx + doorW / 2 + 0.5, doorH + 0.5, z0 + 0.1, { col: '#d9a21c', bev: 0.04, step: 3 }); K.box('paint', cx - doorW / 2 - 5.2, doorH, z0 - 1.6, cx + doorW / 2 + 5.2, doorH + 0.75, z0 - 0.35, { col: '#8b9197', bev: 0.04, step: 4 });
  for (const [c, dz] of [[cx - doorW / 2 - 2.4, 0.42], [cx - doorW / 2 + 0.9, 0], [cx + doorW / 2 - 0.9, 0], [cx + doorW / 2 + 2.4, 0.42]]) { const a = c - Lf / 2, b = c + Lf / 2, z = zD - dz + 0.2; K.box('hull', a, 0.08, z - 0.13, b, doorH + 0.1, z + 0.13, { bev: 0.02, step: 3 }); for (let k = 0; k <= 4; k++) K.box('paint', a + 0.05, 0.2 + k * (doorH - 0.5) / 4, z - 0.2, b - 0.05, 0.36 + k * (doorH - 0.5) / 4, z + 0.2, { col: '#aab0b5', bev: 0.02, step: 3 }); for (const s of [a + 0.08, b - 0.08]) K.box('paint', s - 0.08, 0.08, z - 0.2, s + 0.08, doorH + 0.1, z + 0.2, { col: '#aab0b5', bev: 0.02, step: 3 }); w.B(a, 0, z - 0.2, b, doorH + 0.1, z + 0.2, 'metal', HID); }
  for (const s of [-1, 1]) for (const [a, b] of [[-1.1, -1.02], [-0.78, -0.70]]) K.box('steel', cx + s * 0.0 - 14, 0.0, z0 + a, cx + 14, 0.045, z0 + b, { col: '#7d8389', bev: 0.01, step: 6 });
  for (const s of [-1, 1]) { K.sphere('blink', cx + s * (doorW / 2 + 0.25), doorH + 0.95, z0 - 0.6, 0.12, { seg: 12, rings: 8, col: [4.5, 2.2, 0.2] }); K.cyl('paint', cx + s * (doorW / 2 + 0.25), doorH + 0.75, z0 - 0.6, 0.16, 0.1, { col: '#33383c', seg: 14 }); }
  K.sign('格納庫', cx, 10.35, z0 - 0.45, PI, 5.2, 1.15, { sub: 'HANGAR 1', bg: '#d9b32c', fg: '#17181a' });
  // collision
  w.wall('z', x0 - 0.2, z0 - 0.4, z1 + 0.4, 0, eave, 0.4, 'metal', [{ at: -48.3, w: 2.0, y0: 0, y1: 2.35 }], HID); w.wall('z', x1 + 0.2, z0 - 0.4, z1 + 0.4, 0, eave, 0.4, 'metal', [], HID); w.wall('x', z1 + 0.2, x0, x1, 0, 12.6, 0.4, 'metal', [{ at: 45, w: 2.0, y0: 0, y1: 2.35 }], HID);
  w.B(x0, 0, z0 - 0.4, cx - doorW / 2, 11, z0, 'metal', HID); w.B(cx + doorW / 2, 0, z0 - 0.4, x1, 11, z0, 'metal', HID); w.B(cx - doorW / 2, doorH, z0 - 0.4, cx + doorW / 2, 12.6, z0, 'metal', HID);
  for (let i = 1; i <= 9; i++) for (const s of [-1, 1]) { const q0 = (i - 1) / 9, q1 = i / 9, xa = cx + s * q0 * hw, xb = cx + s * q1 * hw, y = topAt(cx + q1 * hw), y2 = topAt(cx + q0 * hw); w.B(Math.min(xa, xb), y - 0.05, z0 - 0.4, Math.max(xa, xb), y2 + 0.42, z1 + 0.4, 'metal', HID); }
  // floor slab: sintered regolith with markings
  K.zone = zone; K.region('hangar'); K.face('slab', [x0, 0.014, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], { col: '#ffffff', step: 1.6 }); const mk = (a, b, c, d, col) => K.quad('paint', [a, 0.02, d], [c, 0.02, d], [c, 0.02, b], [a, 0.02, b], col, null, [0, 1, 0]); mk(cx - 0.1, z0 + 1, cx + 0.1, z1 - 6, '#d9a21c'); for (const s of [-1, 1]) { mk(cx + s * 8 - 0.08, z0 + 1, cx + s * 8 + 0.08, z1 - 2, '#e6e4de'); } for (let i = 0; i < 9; i++) mk(cx - 8 + i * 2, z0 + 0.4, cx - 7 + i * 2, z0 + 0.8, '#d9a21c');
  // lights: rows of high-bay fixtures + emergency
  for (const s of [-0.55, 0, 0.55]) for (let i = 0; i < 4; i++) { const x = cx + s * hw, z = lerp(z0 + 4, z1 - 4, i / 3), y = topAt(x) - 1.35; K.box('paint', x - 0.55, y, z - 0.22, x + 0.55, y + 0.16, z + 0.22, { col: '#4a5057', bev: 0.02 }); K.glow(x - 0.5, y - 0.02, z - 0.17, x + 0.5, y, z + 0.17, '#eef4ff', { k: 3.2 }); K.bar('paint', [x, y + 0.16, z], [x, topAt(x) - 0.4, z], 0.04, '#4a5057'); K.lamp(x, y - 0.1, z, 74, '#eef4ff', { dir: [0, -1, 0], r: 32 }); }
  for (const [x, z] of [[x0 + 1.2, -60], [x0 + 1.2, -40], [x1 - 1.2, -60], [x1 - 1.2, -40]]) { K.glow(x - 0.12, 3.6, z - 0.12, x + 0.12, 3.8, z + 0.12, '#ff3418', { em: true, k: 3, bev: 0.03 }); K.lamp(x, 3.5, z, 3.2, '#ff3a1c', { em: true, r: 16 }); }
  for (const [x, z] of [[cx - 12, -52], [cx + 12, -52], [cx, -40]]) { K.glow(x - 0.25, 6.4, z - 0.2, x + 0.25, 6.42, z + 0.2, '#dfeaff', { em: true, k: 2.6 }); K.box('paint', x - 0.3, 6.42, z - 0.25, x + 0.3, 6.7, z + 0.25, { col: '#d9a21c', bev: 0.03 }); K.bar('paint', [x, 6.7, z], [x, topAt(x) - 0.4, z], 0.03, '#4a5057'); K.lamp(x, 6.2, z, 13, '#cfe0ff', { em: true, dir: [0, -1, 0], r: 24 }); }
  for (const [x, z, I] of [[cx, z0 + 4, 30], [cx - 7, z0 + 9, 18], [cx + 7, z0 + 9, 18]]) K.lamp(x, 1.6, z, I, '#cfc6b4', { em: true, r: 42 });
  void rt;
}
const hangarGap = (p, r) => Math.abs(p[0] - r[0]) < 0.01 && Math.max(p[1], r[1]) <= HG.eave + 0.01;   // vertical strips are built by sideWall()
export { railing };
void DK; void GREY; void BLUE;
