import * as THREE from 'three';
// ============================================================
// GREYZONE — 灰沢ダム: from blocked-out boxes to furniture.
//  The builders place furniture as collision boxes (World.C). While this map is being built those calls pass through
//  furnish(): it recognises what the box stands for (size + material) and draws the real thing instead — steel desks,
//  lockers, shelves, benches, crates, futons, school desks… — either from primitives or from the scanned props
//  (dam-props.js). The collision box itself never changes, so play and loot positions stay as they were tuned.
//  dressWindows() puts sashes into every window opening of the map; dressWalls() adds the rain marks below them.
// ============================================================
import { mulberry32 } from '../noise.js';
import { clamp } from '../utils.js';

const PI = Math.PI, R = mulberry32(4242);
const pick = (a) => a[Math.floor(R() * a.length)];

/** Steel cabinet / locker / switchboard: doors with shadow gaps, louvres, handles, a plinth. Fronts on the long sides that look into the room (both). */
function cabinet(K, x0, y0, z0, x1, y1, z1, color, kind = 'locker') {
  const S = K.b('steel'), D = K.b('solid'), W = x1 - x0, L = z1 - z0, h = y1 - y0, alongX = W >= L, a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1, len = a1 - a0;
  S.box(x0, y0 + 0.06, z0, x1, y1, z1, color, 'b'); D.box(x0 + 0.03, y0, z0 + 0.03, x1 - 0.03, y0 + 0.06, z1 - 0.03, '#141615', 'tb');
  const doors = Math.max(1, Math.round(len / (kind === 'locker' ? 0.42 : 0.8))), dw = len / doors;
  for (const s of [-1, 1]) {
    const f = alongX ? (s > 0 ? z1 : z0) : s > 0 ? x1 : x0, bx = (u0, v0, u1, v1, d0, d1, B, c) => (alongX ? B.box(u0, v0, Math.min(f + s * d0, f + s * d1), u1, v1, Math.max(f + s * d0, f + s * d1), c) : B.box(Math.min(f + s * d0, f + s * d1), v0, u0, Math.max(f + s * d0, f + s * d1), v1, u1, c));
    for (let i = 0; i < doors; i++) {
      const u0 = a0 + i * dw + 0.012, u1 = u0 + dw - 0.024; bx(u0, y0 + 0.09, u1, y1 - 0.03, 0, 0.012, S, color);
      const hy = y0 + h * 0.52; bx(u1 - 0.075, hy - 0.06, u1 - 0.045, hy + 0.06, 0.012, 0.03, D, '#23282a');
      if (kind !== 'plain') for (const vy of [y1 - 0.2, y0 + 0.24]) for (let k = 0; k < 4; k++) bx(u0 + (u1 - u0) * 0.28, vy - k * 0.028, u1 - (u1 - u0) * 0.28, vy - k * 0.028 + 0.01, 0.012, 0.016, D, '#1c2022');
      if (kind === 'panel') { bx(u0 + 0.06, y1 - 0.5, u0 + 0.2, y1 - 0.36, 0.012, 0.02, D, '#dcdccf'); bx(u0 + 0.24, y1 - 0.5, u0 + 0.38, y1 - 0.36, 0.012, 0.02, D, '#dcdccf'); }
    }
  }
}
/** Table on four square legs with an apron. */
export function table(K, x0, y0, z0, x1, y1, z1, { top = '#a5815a', leg = '#7d6446', t = 0.035, steel = false, shelf = false } = {}) {
  const T = K.b('plank'), L = K.b(steel ? 'steel' : 'plank'), s = steel ? 0.03 : 0.055; T.uvs = 0.8; T.box(x0, y1 - t, z0, x1, y1, z1, top);
  for (const x of [x0 + 0.05, x1 - 0.05 - s]) for (const z of [z0 + 0.05, z1 - 0.05 - s]) L.box(x, y0, z, x + s, y1 - t, z + s, leg, 'tb');
  if (!steel) { L.box(x0 + 0.07, y1 - t - 0.09, z0 + 0.06, x1 - 0.07, y1 - t, z0 + 0.08, leg); L.box(x0 + 0.07, y1 - t - 0.09, z1 - 0.08, x1 - 0.07, y1 - t, z1 - 0.06, leg); } if (shelf) T.box(x0 + 0.06, y0 + 0.2, z0 + 0.06, x1 - 0.06, y0 + 0.225, z1 - 0.06, leg);
}
/** School desk and chair: wooden tops on bent steel pipe. */
function schoolDesk(K, x0, y0, z0, x1, y1, z1, away) {
  const T = K.b('plank'), P = K.b('steel'), pipe = '#8f9690', cx = (x0 + x1) / 2, zc = (z0 + z1) / 2, tl = (R() - 0.5) * 0.02; T.uvs = 0.9;
  T.box(x0, y1 - 0.022, z0, x1, y1 + tl * 0, z1, '#b08a5c'); P.box(x0 + 0.03, y1 - 0.13, z0 + 0.03, x1 - 0.03, y1 - 0.115, z1 - 0.03, '#7d837e');
  for (const x of [x0 + 0.05, x1 - 0.05]) { P.tube([[x, y1 - 0.03, z0 + 0.06], [x, y0 + 0.02, z0 + 0.05], [x, y0 + 0.02, z1 - 0.05], [x, y1 - 0.03, z1 - 0.06]], 0.013, pipe, 5); } P.bar([x0 + 0.05, y0 + 0.12, zc], [x1 - 0.05, y0 + 0.12, zc], 0.016, pipe);
  // chair
  const s = away, sz = zc + s * (0.5 + R() * 0.12), sx = cx + (R() - 0.5) * 0.12, w = 0.18; T.box(sx - w, y0 + 0.36, sz - 0.17, sx + w, y0 + 0.375, sz + 0.17, '#b08a5c'); T.box(sx - w, y0 + 0.58, sz + s * 0.18 - 0.008, sx + w, y0 + 0.72, sz + s * 0.18 + 0.008, '#b08a5c');
  for (const q of [-1, 1]) P.tube([[sx + q * w, y0 + 0.72, sz + s * 0.19], [sx + q * w, y0 + 0.36, sz + s * 0.16], [sx + q * w, y0 + 0.02, sz + s * 0.18], [sx + q * w, y0 + 0.02, sz - s * 0.16], [sx + q * w, y0 + 0.36, sz - s * 0.14]], 0.011, pipe, 5);
}
/** Mattress / futon with a rumpled quilt and a pillow. */
function futon(K, x0, y0, z0, x1, y1, z1, base) {
  const C = K.b('cloth'), alongX = x1 - x0 > z1 - z0, q = pick([['#c9c2b0', '#6d7f95'], ['#d0c8b4', '#8a5a52'], ['#c4bfae', '#6f7a5e']]), y = y1; C.uvs = 1.1;
  if (base > 0.12) { const S = K.b('steel'); for (const x of [x0 + 0.04, x1 - 0.07]) for (const z of [z0 + 0.04, z1 - 0.07]) S.box(x, y0, z, x + 0.03, y1 - 0.12, z + 0.03, '#59605c'); S.box(x0 + 0.02, y1 - 0.15, z0 + 0.02, x1 - 0.02, y1 - 0.11, z1 - 0.02, '#59605c'); }
  const lo = base > 0.12 ? y1 - 0.11 : y0; soft(C, x0, lo, z0, x1, y - 0.03, z1, q[0], 0.02); const cut = 0.3; if (alongX) { soft(C, x0 + (x1 - x0) * cut, y - 0.05, z0 - 0.02, x1 + 0.02, y + 0.05, z1 + 0.02, q[1], 0.05); soft(C, x0 + 0.06, y - 0.04, z0 + 0.14, x0 + 0.38, y + 0.06, z1 - 0.14, '#d8d3c4', 0.03); } else { soft(C, x0 - 0.02, y - 0.05, z0 + (z1 - z0) * cut, x1 + 0.02, y + 0.05, z1 + 0.02, q[1], 0.05); soft(C, x0 + 0.14, y - 0.04, z0 + 0.06, x1 - 0.14, y + 0.06, z0 + 0.38, '#d8d3c4', 0.03); }
}
/** Something stuffed or folded (mattress, quilt, pillow): rolled edges, rounded corners, a lumpy top with creases, darker towards the floor. */
export function soft(B, x0, y0, z0, x1, y1, z1, color, lump) {
  const n = 6, H = []; for (let k = 0; k < (n + 1) ** 2; k++) H.push((R() - 0.5) * 2 * lump);      // 49 draws: what comes after it in a room stays where it was
  const w = x1 - x0, d = z1 - z0, h = y1 - y0, col = rgbOf(color), rad = Math.min(h * 0.55, 0.075, w * 0.2, d * 0.2), k0 = 1 - rad / h, rc = Math.min(0.1, Math.min(w, d) * 0.2), p1 = H[3] * 400, p2 = H[17] * 400, am = Math.min(0.011, lump * 0.34);
  const axis = (L) => { const m = clamp(Math.round((L - 2 * rad) / 0.11), 2, 15), E = [[0.12 * rad, 0], [0, k0 * 0.72], [0.29 * rad, k0 + (1 - k0) * 0.71]], O = []; let s = 0; const put = (p, k) => { const q = O[O.length - 1]; if (q) s += Math.hypot(p - q[0], (k - q[1]) * h); O.push([p, k, s]); }; for (const [e, k] of E) put(e, k); for (let i = 0; i <= m; i++) put(rad + ((L - 2 * rad) * i) / m, 1); for (const [e, k] of E.reverse()) put(L - e, k); return O; };
  const X = axis(w), Z = axis(d), nx = X.length, nz = Z.length, sm = (v) => v * v * (3 - 2 * v), bump = (u, v) => { const a = clamp(u, 0, 0.9999) * n, b = clamp(v, 0, 0.9999) * n, i = Math.floor(a), j = Math.floor(b), p = sm(a - i), q = sm(b - j), at = (ii, jj) => H[jj * (n + 1) + ii]; return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q; };
  const P = [], N = []; for (let i = 0; i < nx; i++) { P.push([]); for (let j = 0; j < nz; j++) {
    let x = X[i][0], z = Z[j][0]; const k = Math.min(X[i][1], Z[j][1]), cx = x < w / 2 ? rc : w - rc, cz = z < d / 2 ? rc : d - rc, ox = x < w / 2 ? cx - x : x - cx, oz = z < d / 2 ? cz - z : z - cz; if (ox > 0 && oz > 0) { const l = Math.max(ox, oz) / Math.hypot(ox, oz); x = cx + (x < w / 2 ? -1 : 1) * ox * l; z = cz + (z < d / 2 ? -1 : 1) * oz * l; }
    const cr = (1 - Math.abs(Math.sin(x * 7.3 + z * 3.1 + p1 + 0.8 * Math.sin(z * 6 + p2)))) ** 3 + 0.7 * (1 - Math.abs(Math.sin(z * 8.1 - x * 2.4 + p2))) ** 3, by = k > 0.9 ? bump(x / w, z / d) - am * cr : 0, side = k > 0 && k < 0.9 ? am * 1.2 * Math.sin((x + z) * 17 + p1) : 0;
    P[i].push([x0 + x + (X[i][1] < 0.9 ? side * (x < w / 2 ? 1 : -1) : 0), Math.max(y0, y0 + k * h + by), z0 + z + (Z[j][1] < 0.9 ? side * (z < d / 2 ? 1 : -1) : 0)]); } }
  for (let i = 0; i < nx; i++) { N.push([]); for (let j = 0; j < nz; j++) N[i].push(gridN(P, i, j, nx, nz)); }
  const s = B.uvs, V = (i, j) => { const k = Math.min(X[i][1], Z[j][1]), g = 0.46 + 0.54 * k; B._v(P[i][j], ...N[i][j], col.map((v) => v * g), [X[i][2] * s, -Z[j][2] * s]); };
  for (let i = 0; i + 1 < nx; i++) for (let j = 0; j + 1 < nz; j++) for (const [a, b] of [[i, j + 1], [i + 1, j + 1], [i + 1, j], [i, j + 1], [i + 1, j], [i, j]]) V(a, b);
}
/** Normal of a height sheet given as a grid of points (i along x, j along z). */
export function gridN(P, i, j, nx, nz) { const a = P[Math.max(0, i - 1)][j], b = P[Math.min(nx - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], e = P[i][Math.min(nz - 1, j + 1)], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - c[0], e[1] - c[1], e[2] - c[2]], m = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...m) || 1; return m.map((q) => q / l); }
/** Draw n numbers and drop them: a shape that no longer needs them leaves the rest of the room where it was. */
export const skipR = (n) => { for (let i = 0; i < n; i++) R(); };
const _sc = new THREE.Color(), rgbOf = (v) => (Array.isArray(v) ? v : (_sc.set(v), [_sc.r, _sc.g, _sc.b]));
/** Chest of drawers / wardrobe / shoe rack in dark wood. */
export function chest(K, x0, y0, z0, x1, y1, z1) {
  const W = K.b('plank'), D = K.b('solid'), c = pick(['#b5a084', '#a38f74', '#93806a']), alongX = x1 - x0 >= z1 - z0, a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1, h = y1 - y0, rows = Math.max(3, Math.round(h / 0.32)), cols = a1 - a0 > 1.2 ? 2 : 1; W.uvs = 0.7; W.box(x0, y0, z0, x1, y1, z1, c, 'b');
  for (const s of [-1, 1]) { const f = alongX ? (s > 0 ? z1 : z0) : s > 0 ? x1 : x0; const bx = (u0, v0, u1, v1, d, B, col) => (alongX ? B.box(u0, v0, Math.min(f, f + s * d), u1, v1, Math.max(f, f + s * d), col) : B.box(Math.min(f, f + s * d), v0, u0, Math.max(f, f + s * d), v1, u1, col));
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { const u0 = a0 + 0.03 + (q * (a1 - a0 - 0.06)) / cols, u1 = u0 + (a1 - a0 - 0.06) / cols - 0.012, v0 = y0 + 0.05 + (r * (h - 0.08)) / rows, v1 = v0 + (h - 0.08) / rows - 0.012; bx(u0, v0, u1, v1, 0.012, W, c); for (const m of cols === 1 ? [0.25, 0.75] : [0.5]) bx(u0 + (u1 - u0) * m - 0.05, (v0 + v1) / 2 - 0.008, u0 + (u1 - u0) * m + 0.05, (v0 + v1) / 2 + 0.012, 0.028, D, '#1e1a16'); } }
}
/** Slatted park / corridor bench. */
function bench(K, x0, y0, z0, x1, y1, z1) {
  const W = K.b('plank'), S = K.b('steel'), alongX = x1 - x0 >= z1 - z0, n = 4; W.uvs = 0.8; const wd = alongX ? z1 - z0 : x1 - x0, sl = wd / n;
  for (let i = 0; i < n; i++) { const o = (alongX ? z0 : x0) + i * sl + 0.008; if (alongX) W.box(x0, y1 - 0.035, o, x1, y1, o + sl - 0.016, '#9a7a56'); else W.box(o, y1 - 0.035, z0, o + sl - 0.016, y1, z1, '#9a7a56'); }
  const L = alongX ? x1 - x0 : z1 - z0; for (const f of L > 2.2 ? [0.1, 0.5, 0.9] : [0.14, 0.86]) { const u = (alongX ? x0 : z0) + L * f; if (alongX) { S.box(u - 0.025, y0, z0 + 0.04, u + 0.025, y1 - 0.035, z0 + 0.08, '#565d59'); S.box(u - 0.025, y0, z1 - 0.08, u + 0.025, y1 - 0.035, z1 - 0.04, '#565d59'); S.box(u - 0.025, y1 - 0.075, z0 + 0.04, u + 0.025, y1 - 0.035, z1 - 0.04, '#565d59'); } else { S.box(x0 + 0.04, y0, u - 0.025, x0 + 0.08, y1 - 0.035, u + 0.025, '#565d59'); S.box(x1 - 0.08, y0, u - 0.025, x1 - 0.04, y1 - 0.035, u + 0.025, '#565d59'); S.box(x0 + 0.04, y1 - 0.075, u - 0.025, x1 - 0.04, y1 - 0.035, u + 0.025, '#565d59'); } }
}
/** One lot on a shelf: a taped and labelled carton, paint tins, an open parts bin, a row of ledgers. u = along the shelf, w = depth. */
function stock(K, alongX, u0, u1, y, h, w0, w1) {
  const bx = (m, a0, v0, b0, a1, v1, b1, c) => (alongX ? K.b(m).box(a0, y + v0, b0, a1, y + v1, b1, c) : K.b(m).box(b0, y + v0, a0, b1, y + v1, a1, c)), L = u1 - u0, uc = (u0 + u1) / 2, r = R();
  if (r < 0.46) {
    const c = pick(['#a88a60', '#9a7a52', '#b59a70', '#8f7450']), k = R() < 0.25; bx('card', u0, 0, w0, u1, h, w1, c); bx('solid', uc - 0.024, h, w0 - 0.0006, uc + 0.024, h + 0.0012, w1 + 0.0006, '#c8b48c'); if (k) for (const s of [-1, 1]) bx('card', s > 0 ? uc + 0.01 : u0 - 0.01, h, w0 + 0.01, s > 0 ? u1 + 0.01 : uc - 0.01, h + 0.012, w1 - 0.01, '#b99c70');
    for (const [w, q] of [[w0, -0.0014], [w1, 0.0014]]) { const a = Math.min(w, w + q), b = Math.max(w, w + q); bx('solid', uc - 0.024, h * 0.72, a, uc + 0.024, h, b, '#c8b48c'); const a0 = u0 + L * 0.12, a1 = a0 + Math.min(0.13, L * 0.45), v0 = h * 0.16, v1 = v0 + Math.min(0.085, h * 0.42); bx('solid', a0, v0, a, a1, v1, b, '#e3dfd0'); for (let i = 0; i < 3; i++) bx('solid', a0 + 0.008, v1 - 0.02 - i * 0.018, w + q * 1.4 - 0.0002, a1 - 0.012 - i * 0.012, v1 - 0.013 - i * 0.018, w + q * 1.4 + 0.0002, i ? '#6a655a' : '#2b2a26'); }
  } else if (r < 0.62) {
    const q = Math.min(0.085, (w1 - w0) / 4), n = Math.max(1, Math.floor(L / (q * 2.1))), v = 0.15 + R() * 0.06, col = pick(['#6b7f78', '#8a3b2c', '#c0b48e', '#3f5a72']); for (let i = 0; i < n; i++) for (const w of [w1 - q - 0.01, w0 + q + 0.01]) { if (R() < 0.15) continue; const u = u0 + q + (i * (L - q * 2)) / Math.max(1, n - 1 || 1), p = alongX ? [u, y, w] : [w, y, u], S = K.b('steel'); S.cyl(p[0], y, p[2], q * 0.94, v, '#b4b7b0', { seg: 14 }); S.cyl(p[0], y + v * 0.16, p[2], q * 0.955, v * 0.62, col, { seg: 14, caps: false }); S.cyl(p[0], y + v, p[2], q * 0.98, 0.008, '#9b9e97', { seg: 14 }); }
  } else if (r < 0.8) {
    const c = pick(['#4d6876', '#7a3d32', '#5f6a58', '#6d726e']), v = Math.min(h, 0.17); bx('steel', u0, 0, w0, u1, 0.012, w1, c); for (const [a, b] of [[u0, u0 + 0.008], [u1 - 0.008, u1]]) bx('steel', a, 0, w0, b, v, w1, c); bx('steel', u0, 0, w0, u1, v, w0 + 0.008, c); bx('steel', u0, 0, w1 - 0.008, u1, v * 0.62, w1, c); bx('solid', u0 + 0.01, 0.01, w0 + 0.01, u1 - 0.01, v * 0.5, w1 - 0.01, '#2b2a27'); for (let i = 0; i < 7; i++) { const a = u0 + 0.02 + R() * (L - 0.07), b = w0 + 0.03 + R() * (w1 - w0 - 0.09); bx('steel', a, v * 0.46, b, a + 0.02 + R() * 0.025, v * (0.56 + R() * 0.16), b + 0.02 + R() * 0.03, pick(['#a3a69f', '#7d5a3c', '#8d9089', '#b59a4a'])); } for (const w of [w1 + 0.0005]) bx('solid', uc - 0.04, v * 0.18, w - 0.0005, uc + 0.04, v * 0.42, w + 0.001, '#e3dfd0');
  } else {
    let a = u0; while (a < u1 - 0.02) { const t = 0.02 + R() * 0.032, v = 0.2 + R() * 0.07, c = pick(['#2f3f58', '#5a2f2a', '#3c4a3a', '#c9c2ac', '#22252a', '#6d5a3e']); if (R() < 0.9) { bx('solid', a, 0, w1 - 0.19, a + t, v, w1 - 0.02, c); bx('solid', a + t * 0.2, v * 0.5, w1 - 0.02, a + t * 0.8, v * 0.8, w1 - 0.0192, '#e3dfd0'); } a += t + 0.002; }
  }
}
/** Low steel shelf rack with boxes and tins on it. */
function rack(K, x0, y0, z0, x1, y1, z1, color) {
  const S = K.b('steel'), alongX = x1 - x0 >= z1 - z0, n = Math.max(3, Math.round((y1 - y0) / 0.42)); for (const x of [x0, x1 - 0.035]) for (const z of [z0, z1 - 0.035]) S.box(x, y0, z, x + 0.035, y1, z + 0.035, color);
  for (let k = 0; k < n; k++) { const y = y0 + 0.1 + (k * (y1 - y0 - 0.14)) / (n - 1); S.box(x0, y - 0.03, z0, x1, y, z1, color); if (k < n - 1) { let u = (alongX ? x0 : z0) + 0.05; const e = alongX ? x1 : z1, dp = alongX ? z1 - z0 : x1 - x0; while (u < e - 0.16) { const wd = 0.14 + R() * 0.3, h = 0.12 + R() * 0.2; if (u + wd > e - 0.04) break; if (R() < 0.8) stock(K, alongX, u, u + wd, y, h, (alongX ? z0 : x0) + 0.03 + R() * 0.04, (alongX ? z0 : x0) + dp - 0.04); u += wd + 0.02 + R() * 0.07; } } }
}

/** Shrine altar: stepped stand, brocade cloth, round mirror on its cloud foot, sake flasks, vases with green sprigs, a paper wand. Front = +z. */
function altar(K, x0, y0, z0, x1, y1, z1) {
  const P = K.b('plank'), S = K.b('solid'), T = K.b('steel'), cx = (x0 + x1) / 2, H = y1 - y0; P.uvs = 0.8; P.box(x0, y1 - 0.05, z0, x1, y1, z1, '#c7ab7c'); for (const x of [x0 + 0.04, x1 - 0.1]) for (const z of [z0 + 0.04, z1 - 0.1]) P.box(x, y0, z, x + 0.06, y1 - 0.05, z + 0.06, '#b0935f'); P.box(x0 + 0.1, y0 + H * 0.4, z0 + 0.06, x1 - 0.1, y0 + H * 0.4 + 0.03, z1 - 0.12, '#b0935f'); P.box(x0 + 0.05, y0 + H * 0.45, z1 - 0.07, x1 - 0.05, y1 - 0.05, z1 - 0.05, '#c7ab7c');
  P.box(x0 + 0.1, y1, z0, x1 - 0.1, y1 + 0.2, z0 + 0.3, '#cbb083'); S.box(cx - 0.34, y1 + 0.2, z0 + 0.02, cx + 0.34, y1 + 0.206, z0 + 0.315, '#7a1f22', 'b'); S.box(cx - 0.34, y1 + 0.02, z0 + 0.302, cx + 0.34, y1 + 0.2, z0 + 0.308, '#7a1f22'); S.box(cx - 0.34, y1 + 0.02, z0 + 0.308, cx + 0.34, y1 + 0.045, z0 + 0.311, '#b9963c');
  T.cyl(cx, y1 + 0.36, z0 + 0.13, 0.12, 0.018, '#d9dcda', { axis: 'z', seg: 24 }); P.box(cx - 0.12, y1 + 0.2, z0 + 0.08, cx + 0.12, y1 + 0.25, z0 + 0.2, '#6d4f2c'); for (const s of [-1, 1]) { P.bar([cx + s * 0.05, y1 + 0.24, z0 + 0.14], [cx + s * 0.13, y1 + 0.36, z0 + 0.14], 0.025, '#6d4f2c'); S.cyl(cx + s * 0.28, y1 + 0.2, z0 + 0.15, 0.045, 0.1, '#e9e8e0', { seg: 12, rTop: 0.04 }); S.cyl(cx + s * 0.28, y1 + 0.3, z0 + 0.15, 0.018, 0.07, '#e9e8e0', { seg: 10, rTop: 0.024 }); S.cyl(cx + s * 0.56, y1 + 0.2, z0 + 0.14, 0.035, 0.14, '#e9e8e0', { seg: 12, rTop: 0.03 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.03 + (i % 3) * 0.022, h = 0.2 + (i % 4) * 0.05; S.bar([cx + s * 0.56, y1 + 0.34, z0 + 0.14], [cx + s * 0.56 + Math.cos(a) * r * 1.6, y1 + 0.34 + h, z0 + 0.14 + Math.sin(a) * r * 1.2], 0.008, '#3d4a24'); S.bar([cx + s * 0.56 + Math.cos(a) * r * 0.9, y1 + 0.34 + h * 0.6, z0 + 0.14 + Math.sin(a) * r * 0.7], [cx + s * 0.56 + Math.cos(a) * r * 2.6, y1 + 0.38 + h * 0.75, z0 + 0.14 + Math.sin(a) * r * 2], 0.05, '#35521f', 0.006); } }
  P.bar([cx - 0.5, y1 + 0.02, z1 - 0.18], [cx - 0.5, y1 + 0.5, z1 - 0.18], 0.018, '#c7ab7c'); for (let i = 0; i < 7; i++) S.bar([cx - 0.5, y1 + 0.5, z1 - 0.18], [cx - 0.5 + (i - 3) * 0.035, y1 + 0.2 + Math.abs(i - 3) * 0.02, z1 - 0.15 + (i % 2) * 0.03], 0.03, '#efeee6', 0.004); S.box(cx + 0.36, y1, z1 - 0.3, cx + 0.58, y1 + 0.03, z1 - 0.12, '#caa46a'); for (let i = 0; i < 4; i++) S.cyl(cx + 0.41 + (i % 2) * 0.1, y1 + 0.03, z1 - 0.25 + (i >> 1) * 0.09, 0.03, 0.05, '#efeee6', { seg: 10 });
}

/** What does this box stand for? Draws it and returns true (the plain box is then left invisible). */
export function furnish(K, cx, y, cz, W, H, D, mat, o = {}) {
  const x0 = cx - W / 2, x1 = cx + W / 2, z0 = cz - D / 2, z1 = cz + D / 2, y1 = y + H, area = W * D, long = Math.max(W, D), short = Math.min(W, D);
  if (o.as === 'altar') { altar(K, x0, y, z0, x1, y1, z1); return true; }
  if (mat === 'tarp') { if (H <= 0.6 && long > 1.4 && long < 2.6) { futon(K, x0, y, z0, x1, y1, z1, H > 0.3 ? H : 0); return true; } return false; }
  if (mat === 'wood') {
    if (H > 0.58 && H < 0.66 && long < 0.75) { schoolDesk(K, x0, y, z0, x1, y1, z1, 1); return true; }                                  // branch school
    if (H >= 0.66 && H <= 0.92 && short >= 0.5) { if (long >= 1.35 && long <= 1.9 && short >= 0.7) { K.prop('metal_office_desk', cx, y, cz, W >= D ? 0 : PI / 2, { fit: [W, H, D] }); return true; } table(K, x0, y, z0, x1, y1, z1, { shelf: long > 2 }); return true; }
    if (H < 0.55 && long > 1.0 && short < 0.75) { bench(K, x0, y, z0, x1, y1, z1); return true; } if (H < 0.45 && area > 0.6) { table(K, x0, y, z0, x1, y1, z1, { top: '#7d5a3c', leg: '#5d4029', t: 0.05 }); return true; }     // kotatsu
    if (H > 1.3 && short < 0.85) { chest(K, x0, y, z0, x1, y1, z1); return true; }
    if (H > 0.7 && H < 1.5 && long < 2.7 && area > 0.9) { crates(K, x0, y, z0, x1, y1, z1); return true; }
    return false;
  }
  if (mat === 'metal' && o.color) { const c = o.color; if (short > 0.42 && short < 1.0 && H > 1.35 && H < 2.3) { if (long > 2.6 && H > 1.8) rack(K, x0, y, z0, x1, y1, z1, c); else if (/59665e|56625b|5d6a62|49544e/i.test(c)) cabinet(K, x0, y, z0, x1, y1, z1, /5d6a62/i.test(c) ? '#a8a897' : '#b0b0a0', 'panel'); else cabinet(K, x0, y, z0, x1, y1, z1, /4d5a66/i.test(c) ? '#8b949a' : c, 'locker'); return true; } if (H > 0.75 && H < 1.5 && area < 3.5) { cabinet(K, x0, y, z0, x1, y1, z1, c, 'panel'); return true; } }
  return false;
}
/** A box of crates: fills the footprint with one or more scanned crates, slightly askew. */
function crates(K, x0, y0, z0, x1, y1, z1) {
  const W = x1 - x0, D = z1 - z0, H = y1 - y0, nx = Math.max(1, Math.round(W / 1.15)), nz = Math.max(1, Math.round(D / 1.0)), ny = H > 1.05 ? 2 : 1;
  const turn = W / nx > D / nz ? PI / 2 : 0;
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, indoors = (K.w.rooms || []).some((r) => mx > r.x0 && mx < r.x1 && mz > r.z0 && mz < r.z1 && y0 > r.y0 - 0.3 && y0 < r.y0 + r.h), sat = indoors ? 0.85 : 0.42;      // weathered grey outdoors
  for (let k = 0; k < ny; k++) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.prop('wooden_crate_02', x0 + ((i + 0.5) * W) / nx, y0 + (k * H) / ny, z0 + ((j + 0.5) * D) / nz, turn + (R() - 0.5) * 0.06 + (R() < 0.5 ? 0 : PI), { fit: [(W / nx) * 0.94, H / ny, (D / nz) * 0.94], tint: pick(indoors ? ['#dde5e6', '#c2c9c8', '#a9b0b0'] : ['#fffdf6', '#ebe8de', '#d6d2c6']), sat });
}

// ------------------------------------------------------------ windows
/** Sashes for every window opening recorded by World.wall: sliding aluminium pairs, wooden muntins in the school, steel bars stay as built. */
export function dressWindows(K, style = () => 'alu') {
  for (const q of K.w.windows || []) {
    const wd = q.b - q.a, ht = q.y1 - q.y0; if (wd < 0.5 || ht < 0.35 || wd > 7) continue; const m = (q.a + q.b) / 2, X = q.axis === 'x', st = style(X ? m : q.fixed, X ? q.fixed : m, q.y0); if (!st) continue;
    const wood = st === 'wood', B = K.b(wood ? 'plank' : 'steel'), c = wood ? '#8a6a48' : st === 'dark' ? '#5a5148' : '#a3a8a5', f = wood ? 0.05 : 0.035, dp = wood ? 0.035 : 0.022, bx = (u0, v0, u1, v1, o = 0, d = dp, col = c) => (X ? B.box(u0, v0, q.fixed + o - d, u1, v1, q.fixed + o + d, col) : B.box(q.fixed + o - d, v0, u0, q.fixed + o + d, v1, u1, col));
    bx(q.a, q.y0, q.b, q.y0 + f, 0, dp * 2.4); bx(q.a, q.y1 - f, q.b, q.y1, 0, dp * 2.4); bx(q.a, q.y0, q.a + f, q.y1, 0, dp * 2.4); bx(q.b - f, q.y0, q.b, q.y1, 0, dp * 2.4);
    const n = Math.max(1, Math.round(wd / (wood ? 0.95 : 1.1))), pw = (wd - 2 * f) / n; for (let i = 0; i < n; i++) { const u0 = q.a + f + i * pw, u1 = u0 + pw, off = (i % 2 ? 1 : -1) * dp * 0.9, e = wood ? 0.045 : 0.032; bx(u0, q.y0 + f, u0 + e, q.y1 - f, off); bx(u1 - e, q.y0 + f, u1, q.y1 - f, off); bx(u0, q.y0 + f, u1, q.y0 + f + e * 1.3, off); bx(u0, q.y1 - f - e, u1, q.y1 - f, off); if (wood) { for (const v of [0.36, 0.68]) bx(u0, q.y0 + ht * v - 0.012, u1, q.y0 + ht * v + 0.012, off, dp * 0.6); bx((u0 + u1) / 2 - 0.012, q.y0, (u0 + u1) / 2 + 0.012, q.y1, off, dp * 0.6); } }
  }
}
/** Rain marks below the windows, on the side that is not a room. */
export function dressWalls(K, skip = () => false) {
  const rooms = K.w.rooms || [], inside = (x, z, y) => rooms.some((r) => x > r.x0 - 0.1 && x < r.x1 + 0.1 && z > r.z0 - 0.1 && z < r.z1 + 0.1 && y > r.y0 - 0.3 && y < r.y0 + r.h + 0.4);
  for (const q of K.w.windows || []) { const X = q.axis === 'x', m = (q.a + q.b) / 2, y = (q.y0 + q.y1) / 2; if (skip(X ? m : q.fixed, X ? q.fixed : m) || q.b - q.a > 7) continue; for (const s of [-1, 1]) { const px = X ? m : q.fixed + s * 0.7, pz = X ? q.fixed + s * 0.7 : m; if (inside(px, pz, y)) continue; const f = q.fixed + s * 0.155, a = X ? [q.a - 0.08, f] : [f, q.a - 0.08], b = X ? [q.b + 0.08, f] : [f, q.b + 0.08], n = X ? [0, s] : [s, 0]; if (q.y0 > 0.4) K.stain(pick([0, 3, 3]), a, b, q.y0 - 0.02, 0.9 + R() * 0.8, n, { k: 0.5, col: '#22221c' }); if (R() < 0.35) { const u = R() < 0.5 ? q.a : q.b - 0.16, A = X ? [u, f] : [f, u], Bb = X ? [u + 0.16, f] : [f, u + 0.16]; K.stain(7, A, Bb, q.y0, 0.8 + R() * 0.9, n, { col: '#4a2612', k: 0.6 }); } } }
}
