// ============================================================
// GREYZONE — 灰沢ダム: what stands about in the open. Steel stock, precast channels, road blocks, a telephone box,
//  utility poles, gas bottles and the other things fixed to the back of a building.
//  Local coordinates through At (dam-items.js): x along the object, y up, +z = its front.
// ============================================================
import { At, sack, SACKC, pick } from './dam-items.js';
import { trestle } from './dam-tunnel.js';
import { mulberry32 } from '../noise.js';

const PI = Math.PI, GALV = '#a9b0ac', WOODC = '#8f7a5c';

/** Rolled H-section from x0 to x1, its foot at y, its middle at z. */
export function hbeam(A, x0, x1, y, z, h, b, c) {
  const t = 0.02, e = 0.0015; A.box('steel', x0, y, z - b / 2, x1, y + t, z + b / 2, c); A.box('steel', x0, y + h - t, z - b / 2, x1, y + h, z + b / 2, c); A.box('steel', x0, y + t, z - 0.007, x1, y + h - t, z + 0.007, c);
  for (const s of [-1, 1]) { const f = s < 0 ? x0 - e : x1, g = f + e, w = '#a9785a'; A.box('steel', f, y, z - b / 2, g, y + t, z + b / 2, w); A.box('steel', f, y + h - t, z - b / 2, g, y + h, z + b / 2, w); A.box('steel', f, y + t, z - 0.007, g, y + h - t, z + 0.007, w); }      // sawn ends
}
/** Two layers of rusty beams on timbers, a few bars and an offcut beside them. */
export function steelStock(A, L = 6) {
  const R = mulberry32(611), C = ['#8a5a42', '#7a4e3a', '#94634a'], H = 0.3; for (const x of [-L * 0.36, 0, L * 0.36]) { A.box('wood', x - 0.06, 0, -0.7, x + 0.06, 0.11, 0.7, WOODC); A.box('wood', x - 0.045, 0.11 + H, -0.56, x + 0.045, 0.2 + H, 0.56, WOODC); }
  for (let i = 0; i < 4; i++) { const o = (R() - 0.5) * 0.5; hbeam(A, -L / 2 + 0.2 + o, L / 2 - 0.2 + o, 0.11, -0.52 + i * 0.345, H, 0.3, C[i % 3]); }
  for (let i = 0; i < 2; i++) { const o = (R() - 0.5) * 0.9; hbeam(A, -L / 2 + 0.5 + o, L / 2 - 0.5 + o, 0.2 + H, -0.3 + i * 0.36, H, 0.3, C[(i + 1) % 3]); }
  for (let i = 0; i < 7; i++) { const z = 0.8 + i * 0.045 + (R() - 0.5) * 0.02, s = (R() - 0.5) * 0.24; A.tube('steel', [[-L * 0.42 + s, 0.018 + (i % 3 === 2 ? 0.03 : 0), z], [L * 0.4 + s, 0.018 + (i % 3 === 2 ? 0.03 : 0), z + (R() - 0.5) * 0.05]], 0.0145, pick(R, C), 5); }
  A.shade(0, 0, L, 1.5, 0.62, 0.2);
}
/** Precast roadside channels (U字溝), stacked upright on timbers: nx × ny × nz pieces, 2 m long along z. */
export function channels(A, nx, ny, nz) {
  const R = mulberry32(377), W = 0.6, H = 0.6, t = 0.08, l = 1.96;
  for (let k = 0; k < ny; k++) for (let j = 0; j < nz; j++) { const m = nx - k, z0 = (j - nz / 2) * 2 + 0.02; for (const q of [0.35, 1.6]) A.box('wood', -m * 0.33, k * (H + 0.08), z0 + q - 0.045, m * 0.33, k * (H + 0.08) + 0.08, z0 + q + 0.045, WOODC);
    for (let i = 0; i < m; i++) {
      if (k === ny - 1 && j === nz - 1 && i === m - 1) continue; const x = (i - (m - 1) / 2) * 0.66 + (R() - 0.5) * 0.025, y = k * (H + 0.08) + 0.08, z = z0 + (R() - 0.5) * 0.06, c = pick(R, ['#aaa79c', '#a09d92', '#97948a', '#a8a497']), B = A.sub(x, y, z, (R() - 0.5) * 0.012);
      B.box('plaster', -W / 2, 0, 0, W / 2, t, l, c); for (const s of [-1, 1]) { B.quad('plaster', [[s * W / 2, t, s > 0 ? l : 0], [s * W / 2, t, s > 0 ? 0 : l], [s * (W / 2 - 0.015), H, s > 0 ? 0 : l], [s * (W / 2 - 0.015), H, s > 0 ? l : 0]], c, [[0, 0], [l, 0], [l, H], [0, H]]); const u = W / 2 - t; B.quad('plaster', [[s * (u - 0.02), t, s > 0 ? 0 : l], [s * (u - 0.02), t, s > 0 ? l : 0], [s * u, H, s > 0 ? l : 0], [s * u, H, s > 0 ? 0 : l]], '#7f7c73', [[0, 0], [l, 0], [l, H], [0, H]]);
        B.box('plaster', Math.min(s * u, s * (W / 2 - 0.015)), H - 0.004, 0, Math.max(s * u, s * (W / 2 - 0.015)), H, l, '#b9b6ab'); for (const e of [0, l]) { const P = [[s * (u - 0.02), t, e], [s * W / 2, t, e], [s * (W / 2 - 0.015), H, e], [s * u, H, e]]; B.quad('plaster', (s > 0) === (e > 0) ? P : P.reverse(), '#b2afa5', [[0, 0], [t, 0], [t, H], [0, H]]); } }
    } }
  A.shade(0, 0, nx * 0.66, nz * 2, 0.62, 0.2);
}
/** Concrete road block (scanned) with its collision and cover; some of them wear a sandbag. */
export function roadBlock(w, K, x, y, z, yaw, { bag = false, tint = '#b9bfc4', s = 0.95 } = {}) {
  const R = mulberry32(Math.abs(x * 31 + z * 17) | 0), c = Math.abs(Math.cos(yaw)), q = Math.abs(Math.sin(yaw)), hx = 0.76 * c + 0.22 * q, hz = 0.76 * q + 0.22 * c;
  K.prop('concrete_road_barrier_02', x, y, z, yaw + (R() - 0.5) * 0.14, { s, tint, gain: 1.75, sat: 0.55 }); w.B(x - hx, y, z - hz, x + hx, y + 1.02 * s, z + hz, 'concrete', { visible: false }); K.cov(x - hx, z - hz, x + hx, z + hz, true);
  const A = new At(K, x, y, z, yaw); A.shade(0, 0, 1.5, 0.45, 0.6, 0.16); if (bag) for (let i = 0; i < 3; i++) sack(K, ...A.p(-0.4 + i * 0.42, i === 2 ? 0.0 : 0, 0.42 + (R() - 0.5) * 0.08), 0.56, 0.16, 0.32, yaw + (R() - 0.5) * 0.3, SACKC[i], R);
}
/** Row of black and yellow A-frames with a bag on each foot; `down` = index of the one that fell over. */
export function barricades(w, K, x, y, z, n, { down = -1, gap = 1.42 } = {}) {
  const R = mulberry32(129); for (let i = 0; i < n; i++) { const a = x + (i - (n - 1) / 2) * gap; trestle(K, a, y, z + (i % 2) * 0.05, (R() - 0.5) * 0.12, { fallen: i === down }); if (i !== down) for (const s of [-1, 1]) sack(K, a + s * 0.5, y, z + 0.02, 0.44, 0.14, 0.3, R() * 0.5, pick(R, SACKC), R); }
  w.B(x - (n / 2) * gap, y, z - 0.2, x + (n / 2) * gap, y + 0.85, z + 0.2, 'metal', { visible: false }); K.cov(x - (n / 2) * gap, z - 0.2, x + (n / 2) * gap, z + 0.2, true);
}
/** Concrete utility pole: taper, step bolts, striped guard, cross arm with insulators, a transformer on some. (dx, dz) = along the line. */
export function utilityPole(K, x, y, z, dx, dz, { h = 9.3, trans = false, no = 1 } = {}) {
  const C = K.b('conc'), S = K.b('steel'), D = K.b('solid'), nx = -dz, nz = dx, at = (k) => 0.17 - (0.06 * k) / h; C.cyl(x, y - 0.3, z, 0.17, h + 0.3, '#cfccc2', { rTop: 0.11, seg: 12 });
  for (let i = 0; i < 6; i++) D.cyl(x, y + 0.7 + i * 0.2, z, at(0.7 + i * 0.2) + 0.006, 0.2, i % 2 ? '#1d1d1b' : '#c79a1e', { seg: 12, caps: false });
  for (let i = 0; i < 13; i++) { const v = 2.2 + i * 0.42, s = i % 2 ? 1 : -1; S.bar([x + dx * s * 0.1, y + v, z + dz * s * 0.1], [x + dx * s * 0.27, y + v, z + dz * s * 0.27], 0.017, GALV); }
  D.box(x + nx * 0.17 - 0.06, y + 2.15, z + nz * 0.17 - 0.06, x + nx * 0.17 + 0.06, y + 2.5, z + nz * 0.17 + 0.06, no % 2 ? '#e3e0d2' : '#d9c24a');
  for (const [v, l] of [[h - 0.8, 0.95], [h - 1.55, 0.6]]) { S.bar([x - nx * l, y + v, z - nz * l], [x + nx * l, y + v, z + nz * l], 0.075, GALV); S.bar([x - nx * l * 0.6, y + v, z - nz * l * 0.6], [x, y + v - 0.42, z], 0.03, GALV); for (const s of v > h - 1 ? [-0.85, 0.02, 0.85] : [-0.9, 0.9]) { const p = [x + nx * l * s, z + nz * l * s]; D.cyl(p[0], y + v + 0.04, p[1], 0.05, 0.07, '#e8e6dd', { seg: 8, rTop: 0.035 }); D.cyl(p[0], y + v + 0.11, p[1], 0.04, 0.06, '#e8e6dd', { seg: 8, rTop: 0.026 }); } }
  if (trans) { const cx = x + nx * 0.5, cz = z + nz * 0.5; S.cyl(cx, y + h - 3.1, cz, 0.27, 0.82, '#b4bab6', { seg: 14 }); S.cyl(cx, y + h - 2.28, cz, 0.285, 0.05, '#9da4a0', { seg: 14 }); for (const s of [-1, 1]) { D.cyl(cx + dx * s * 0.13, y + h - 2.23, cz + dz * s * 0.13, 0.035, 0.17, '#e4e1d6', { seg: 8, rTop: 0.02 }); S.tube([[cx + dx * s * 0.13, y + h - 2.06, cz + dz * s * 0.13], [cx + dx * s * 0.2, y + h - 1.8, cz], [x + nx * 0.5, y + h - 1.5, z + nz * 0.5]], 0.01, '#23262a', 4); } S.bar([x, y + h - 3.14, z], [cx + nx * 0.3, y + h - 3.14, cz + nz * 0.3], 0.08, GALV); S.bar([x, y + h - 3.7, z], [cx, y + h - 3.14, cz], 0.045, GALV); for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI; S.box(cx + Math.cos(a) * 0.285 - 0.012, y + h - 3.0, cz + Math.sin(a) * 0.285 - 0.012, cx + Math.cos(a) * 0.285 + 0.012, y + h - 2.4, cz + Math.sin(a) * 0.285 + 0.012, '#9da4a0'); } }
}
/** Public telephone box: aluminium frame, most of the glass gone, a green card telephone and its directories inside. Front = +z. */
export function phoneBox(A) {
  const R = mulberry32(110), AL = '#c3c8c5', W = 0.46, H = 2.12, DK = '#1b1d1d', GR = '#5f9a72';
  A.box('conc', -W - 0.05, 0, -W - 0.05, W + 0.05, 0.09, W + 0.05, '#b5b1a5'); for (const x of [-1, 1]) for (const z of [-1, 1]) A.box('steel', x * W - 0.026, 0.09, z * W - 0.026, x * W + 0.026, H, z * W + 0.026, AL);
  A.box('steel', -W - 0.07, H, -W - 0.07, W + 0.07, H + 0.2, W + 0.07, '#dfe2dc'); A.box('steel', -W - 0.03, H + 0.2, -W - 0.03, W + 0.03, H + 0.225, W + 0.03, '#a9aeaa');
  A.K.sign('電話', ...A.p(0, H + 0.1, W + 0.075), A.yaw, 0.62, 0.15, { bg: '#e9ece4', fg: '#2c6a4a', sub: '' }); for (const s of [-1, 1]) A.K.sign('公衆電話', ...A.p(s * (W + 0.075), H + 0.1, 0), A.yaw + (s * PI) / 2, 0.7, 0.15, { bg: '#e9ece4', fg: '#2c6a4a' });
  const side = (B, door) => { for (const y of door ? [0.12, 1.02, 2.06] : [0.12, 0.98, 2.06]) B.box('steel', -W + 0.02, y - 0.022, -0.016, W - 0.02, y + 0.022, 0.016, AL); };
  const shard = (B, L) => { const q = L.map(([x, y]) => [x, y, 0]); for (const V of [q, [...q].reverse()]) B.quad('glass', V.length === 3 ? [...V, V[2]] : V, '#b9cbc8'); };
  const back = A.sub(0, 0, -W, PI), left = A.sub(-W, 0, 0, -PI / 2), right = A.sub(W, 0, 0, PI / 2); for (const B of [back, left, right]) side(B);
  shard(back, [[-W + 0.02, 0.14], [W - 0.02, 0.14], [W - 0.02, 0.96], [-W + 0.02, 0.96]]); shard(left, [[-W + 0.02, 0.14], [0.1, 0.14], [-0.12, 0.52], [-W + 0.02, 0.8]]); shard(left, [[W - 0.02, 2.04], [0.12, 2.04], [W - 0.02, 1.62]]); shard(right, [[-W + 0.02, 1.0], [-0.1, 1.0], [-W + 0.02, 1.4]]); shard(right, [[-W + 0.02, 0.14], [W - 0.02, 0.14], [W - 0.02, 0.55], [0.0, 0.42], [-W + 0.02, 0.6]].slice(0, 4)); shard(back, [[W - 0.02, 1.0], [W - 0.02, 1.7], [0.2, 1.0]]);
  // the folding door, pushed in and jammed half open
  const d1 = A.sub(-W + 0.03, 0, W, 1.05), leaf = (B, w0) => { for (const y of [0.13, 1.02, 2.05]) B.box('steel', 0, y - 0.02, -0.014, w0, y + 0.02, 0.014, AL); for (const x of [0.012, w0 - 0.012]) B.box('steel', x - 0.014, 0.12, -0.014, x + 0.014, 2.06, 0.014, AL); shard(B, [[0.02, 0.15], [w0 - 0.02, 0.15], [w0 - 0.02, 1.0], [0.02, 1.0]]); }; leaf(d1, 0.42); leaf(d1.sub(0.42, 0, 0, -1.9), 0.42);
  // telephone on its shelf, directories, a notice
  A.box('steel', -0.36, 0.86, -W + 0.03, 0.36, 0.9, -W + 0.36, '#9ea49f'); A.box('steel', -0.36, 0.5, -W + 0.03, 0.36, 0.52, -W + 0.3, '#9ea49f'); for (let i = 0; i < 5; i++) { const x = -0.28 + i * 0.066; A.box('card', x, 0.52, -W + 0.05, x + 0.055, 0.8 - (i % 2) * 0.02, -W + 0.27, pick(R, ['#d9b93a', '#d8d4c4', '#8fae9a'])); } A.box('card', 0.12, 0.52, -W + 0.06, 0.34, 0.56, -W + 0.28, '#d9b93a');
  const T = A.sub(0.04, 0.9, -W + 0.07); T.box('steel', -0.19, 0, 0, 0.19, 0.46, 0.13, GR); T.quad('steel', [[-0.19, 0.0, 0.2], [0.19, 0.0, 0.2], [0.19, 0.3, 0.13], [-0.19, 0.3, 0.13]], '#6aa67d'); for (const s of [-1, 1]) { const q = [[s * 0.19, 0, 0.13], [s * 0.19, 0, 0.2], [s * 0.19, 0.3, 0.13]]; T.quad('steel', [...(s > 0 ? [q[1], q[0], q[2]] : q), q[2]], GR); }
  T.box('solid', -0.02, 0.33, 0.13, 0.15, 0.4, 0.134, '#22302a'); T.box('steel', -0.02, 0.42, 0.13, 0.15, 0.435, 0.136, DK); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const y = 0.24 - r * 0.052, z = 0.2 - (y / 0.3) * 0.07 + 0.002; T.box('solid', -0.005 + c * 0.05, y - 0.016, z - 0.004, 0.033 + c * 0.05, y + 0.016, z + 0.008, '#dfe1da'); }
  T.tube('solid', [[-0.13, 0.42, 0.16], [-0.13, 0.12, 0.2]], 0.021, DK, 8); for (const y of [0.4, 0.13]) T.cyl('solid', -0.13, y - 0.03, 0.17 + (0.4 - y) * 0.1, 0.034, 0.06, DK, { seg: 10 }); T.tube('solid', [[-0.13, 0.1, 0.19], [-0.16, -0.12, 0.24], [-0.05, -0.2, 0.26], [0.02, -0.06, 0.2]], 0.007, DK, 5);
  A.box('solid', -0.24, 1.52, -W + 0.018, 0.02, 1.86, -W + 0.021, '#e8e4d4'); A.box('solid', -0.21, 1.76, -W + 0.021, -0.01, 1.82, -W + 0.022, '#b3281c'); for (let i = 0; i < 5; i++) A.box('solid', -0.21, 1.7 - i * 0.032, -W + 0.021, -0.03 - (i % 3) * 0.03, 1.706 - i * 0.032, -W + 0.022, '#4a4e4c');
  A.glow(-0.3, H - 0.05, -0.06, 0.3, H - 0.015, 0.06, '#eaf6ff', 1.5); A.halo(0, 1.5, 0, 0.9, '#dfeeff', 0.05); A.shade(0, 0, 1.1, 1.1, 0.6, 0.2);
  for (let i = 0; i < 16; i++) { const a = R() * 6.3, q = 0.6 + R() * 0.35, l = 0.03 + R() * 0.05, B = A.sub(Math.cos(a) * q, 0.004, Math.sin(a) * q, R() * 6.3), T = [[-l, 0, -l * 0.5], [l * 0.2, 0, l], [l, 0, -l * 0.3]]; B.quad('steel', [...T, T[2]], '#cfdcd9'); }
}
/** Three gas bottles chained to a wall, regulator and pipe. A stands at the wall, +z out. */
export function gasBottles(A, n = 3) {
  const R = mulberry32(77), w = n * 0.42; A.box('conc', -w / 2 - 0.1, 0, 0.02, w / 2 + 0.1, 0.1, 0.52, '#b9b5a9');
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.42, c = pick(R, ['#aeb4b0', '#a2a9a6', '#b7bab2']), z = 0.27; A.cyl('steel', x, 0.1, z, 0.17, 0.06, '#7d8481', { seg: 16 }); A.cyl('steel', x, 0.14, z, 0.183, 0.86, c, { seg: 18 }); A.cyl('steel', x, 1.0, z, 0.183, 0.1, c, { seg: 18, rTop: 0.13 }); A.cyl('steel', x, 1.1, z, 0.13, 0.04, c, { seg: 18, rTop: 0.06 }); A.cyl('steel', x, 1.12, z, 0.105, 0.17, c, { seg: 16, caps: false }); A.cyl('steel', x, 1.14, z, 0.025, 0.1, '#b08a3a', { seg: 8 }); A.box('solid', x - 0.07, 0.62, z + 0.181, x + 0.07, 0.72, z + 0.187, '#c23a2c'); A.tube('steel', [[x, 1.2, z], [x + 0.04, 1.34, z - 0.12], [0, 1.42, 0.06]], 0.008, '#a8622e', 5); }
  for (const y of [0.52, 0.92]) { const L = []; for (let i = 0; i <= n * 6; i++) { const u = -w / 2 + (i / (n * 6)) * w; L.push([u, y - 0.012 * Math.abs(Math.sin(i * 1.3)), 0.27 + 0.19 * Math.sqrt(Math.max(0, 1 - (((u + w / 2) % 0.42) / 0.21 - 1) ** 2)) * 0.98 + 0.004]); } A.tube('steel', [[-w / 2 - 0.02, y, 0.01], ...L, [w / 2 + 0.02, y, 0.01]], 0.007, '#8f9692', 4); }
  A.box('steel', -0.09, 1.36, 0.01, 0.09, 1.5, 0.1, '#8d9490'); A.tube('steel', [[0.09, 1.43, 0.05], [w / 2 + 0.2, 1.43, 0.05], [w / 2 + 0.2, 0.3, 0.05]], 0.016, '#c9cbc2', 6); A.K.sign('火気厳禁', ...A.p(-w / 2 - 0.02, 1.72, 0.012), A.yaw, 0.6, 0.2, { bg: '#f2f0e6', fg: '#b02a1e', sub: 'ＬＰガス' }); A.shade(0, 0.27, w + 0.2, 0.5, 0.6, 0.18);
}
/** Outdoor unit on blocks with its lagged pipes going up into the wall at height `h`. */
export function airUnit(A, h = 2.4) {
  for (const x of [-0.3, 0.3]) A.box('conc', x - 0.06, 0, 0.12, x + 0.06, 0.1, 0.52, '#aaa69a'); A.prop('exterior_aircon_unit', 0, 0.1, 0.33, 0); A.tube('cloth', [[0.42, 0.42, 0.24], [0.52, 0.42, 0.16], [0.52, 0.6, 0.05], [0.52, h, 0.05], [0.5, h + 0.05, -0.02]], 0.034, '#d3cfc0', 8); A.cyl('solid', 0.52, h - 0.02, 0.04, 0.06, 0.05, '#b9b5a6', { seg: 10 }); A.tube('steel', [[0.36, 0.34, 0.2], [0.44, 0.3, 0.1], [0.44, 0.02, 0.12], [0.5, 0.015, 0.4]], 0.011, '#b7bcb6', 5); for (const y of [0.9, 1.5, 2.1]) if (y < h) A.box('steel', 0.475, y, 0.0, 0.565, y + 0.02, 0.088, '#8b918d'); A.shade(0, 0.3, 0.9, 0.5, 0.55, 0.16);
}
/** Rain pipe from the eaves (height h) to a gully. */
export function rainPipe(A, h, c = '#a29c8c') { A.tube('steel', [[0, h, 0.07], [0, 0.22, 0.07], [0, 0.08, 0.2]], 0.042, c, 9); for (let y = 0.7; y < h; y += 1.3) A.box('steel', -0.055, y, 0, 0.055, y + 0.03, 0.118, '#7d827e'); A.box('steel', -0.09, h - 0.04, 0, 0.09, h + 0.12, 0.17, c); A.box('conc', -0.2, -0.02, 0.05, 0.2, 0.05, 0.46, '#a19d91'); A.box('solid', -0.13, 0.045, 0.14, 0.13, 0.052, 0.4, '#1c1f1d'); }
/** Electricity meter, its breaker box and the conduit from above. */
export function meter(A, h) {
  A.box('steel', -0.16, 1.45, 0, 0.16, 1.9, 0.05, '#b9b5a6'); A.cyl('steel', 0, 1.72, 0.05, 0.1, 0.07, '#cfd2cc', { axis: 'z', seg: 18 }); A.cyl('solid', 0, 1.72, 0.12, 0.088, 0.03, '#aebdba', { axis: 'z', seg: 18 }); A.box('solid', -0.05, 1.7, 0.15, 0.05, 1.74, 0.152, '#e8e4d8'); A.box('steel', -0.08, 1.48, 0.05, 0.08, 1.57, 0.09, '#8d928c');
  A.tube('steel', [[0, 1.9, 0.03], [0, h, 0.03]], 0.018, '#a9aea9', 6); A.box('steel', 0.34, 1.2, 0, 0.72, 1.75, 0.16, '#aeb0a4'); A.box('solid', 0.38, 1.6, 0.16, 0.5, 1.68, 0.163, '#d9b93a'); A.box('steel', 0.67, 1.42, 0.16, 0.69, 1.52, 0.18, '#5d625e'); A.tube('steel', [[0.16, 1.5, 0.03], [0.34, 1.5, 0.03]], 0.014, '#a9aea9', 6); A.tube('steel', [[0.53, 1.2, 0.05], [0.53, 0, 0.05]], 0.022, '#a9aea9', 6);
}
/** Kerb stone (駒止) of an old mountain road: battered sides, chipped corners, the last of its whitewash on top. */
export function kerbStone(A, r) {
  const w = 0.16, d = 0.27, h = 0.42 + r * 0.12, b = 0.045, t = (r - 0.5) * 0.08, c = r < 0.5 ? '#8f8c80' : '#9b978a', top = r < 0.6 ? '#c9c6ba' : '#a7a396', B = A.sub(0, 0, 0, t * 2), k = 1.16;
  const L = [[-w * k, -0.15, -d * k], [w * k, -0.15, -d * k], [w * k, -0.15, d * k], [-w * k, -0.15, d * k]], M = [[-w, h - b, -d], [w, h - b, -d], [w, h - b, d], [-w, h - b, d]], T = [[-w + b, h, -d + b], [w - b, h, -d + b], [w - b, h, d - b], [-w + b, h, d - b]];
  if (r > 0.35) { M[2] = [w - 0.09, h - b - 0.1, d - 0.05]; T[2] = [w - 0.12, h - 0.03, d - 0.11]; }      // a corner knocked off by a wheel
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, l = i % 2 ? 0.54 : 0.32; B.quad('plaster', [L[j], L[i], M[i], M[j]], c, [[r, 0], [r + l, 0], [r + l, h], [r, h]]); B.quad('face', [M[j], M[i], T[i], T[j]], top, [[0, 0], [l, 0], [l, 0.06], [0, 0.06]]); }
  B.quad('face', [T[3], T[2], T[1], T[0]], top, [[0, 0], [0.3, 0], [0.3, 0.5], [0, 0.5]]); A.shade(0, 0, 0.36, 0.6, 0.6, 0.12);
}

/** Tarred timber pole gone grey, leaning by (lx, lz) over its height: iron bands, step bolts, number plate, cross arm, slack wire coiled at the foot. */
export function oldPole(K, x, y, z, lx, lz, H = 7.4) {
  const at = (h) => [x + lx * h / H, y + h, z + lz * h / H], C = K.b('cedar'), T = K.b('steel'), S = K.b('solid');
  C.tube([at(-0.5), at(1.1)], 0.15, '#5e584f', 10); C.tube([at(1.0), at(3.6)], 0.136, '#8d877b', 10); C.tube([at(3.5), at(H)], 0.12, '#a39d90', 10);      // darker where the tar was brushed on
  { const p = at(H); S.cyl(p[0], p[1], p[2], 0.13, 0.05, '#6f6f68', { seg: 10, rTop: 0.03 }); }
  for (const h of [1.45, 1.75, 5.9, H - 0.75]) { const p = at(h); T.cyl(p[0], p[1], p[2], 0.146, 0.035, '#7a4f36', { seg: 12 }); }
  for (let i = 0; i < 11; i++) { const h = 2.0 + i * 0.42, p = at(h), s = i % 2 ? 1 : -1; T.bar([p[0], p[1], p[2] + s * 0.1], [p[0], p[1] + 0.015, p[2] + s * 0.29], 0.018, '#6d4a35'); }
  { const p = at(1.6), d = -0.142; S.box(p[0] + d - 0.006, p[1] - 0.2, p[2] - 0.055, p[0] + d, p[1] + 0.12, p[2] + 0.055, '#b9bcae'); for (let i = 0; i < 5; i++) S.box(p[0] + d - 0.009, p[1] + 0.05 - i * 0.055, p[2] - 0.02, p[0] + d - 0.006, p[1] + 0.085 - i * 0.055, p[2] + 0.02, '#2c3230'); }
  const a = at(H - 0.6), n = Math.hypot(lx, lz) || 1, ux = -lz / n, uz = lx / n; T.bar([a[0] - ux * 0.75, a[1] - 0.05, a[2] - uz * 0.75], [a[0] + ux * 0.75, a[1] + 0.09, a[2] + uz * 0.75], 0.08, '#6f6a60');
  for (const u of [-0.66, -0.2, 0.5]) { S.cyl(a[0] + ux * u, a[1] + 0.04, a[2] + uz * u, 0.045, 0.13, '#dcd9cd', { seg: 8, rTop: 0.026 }); }
  { const q = []; for (let i = 0; i <= 14; i++) { const t = i / 14, h = H - 0.45 - t * (H - 0.6), p = at(h); q.push([p[0] + ux * (0.5 * (1 - t) + 0.16) + Math.sin(t * 9) * 0.05, h < 0.1 ? y + 0.05 : p[1], p[2] + uz * (0.5 * (1 - t) + 0.16) + Math.cos(t * 7) * 0.05]); } S.tube(q, 0.007, '#1c1d1b', 4); }      // the service wire hangs down
  { const q = []; for (let i = 0; i <= 26; i++) { const a2 = i * 0.62, r = 0.26 + 0.05 * Math.sin(i * 1.7); q.push([x + ux * 0.45 + Math.cos(a2) * r, y + 0.05 + (i % 3) * 0.012, z + uz * 0.45 + Math.sin(a2) * r]); } S.tube(q, 0.007, '#1c1d1b', 4); }
}

/** Outside of a rented prefab hut: aluminium battens between the panels, coloured fascia, a dark gap over concrete blocks. ops: { n, s, e, w: [[centre, width, bottom, top], …] } */
export function prefab(K, x0, z0, x1, z1, y, h, ops = {}, { fascia = '#3f6d8c', c = '#dfe0d8', o = 0.1 } = {}) {
  const S = K.b('steel'), P = K.b('plaster'), D = K.b('solid');
  for (const [k, a0, a1, f, n, X] of [['n', x0, x1, z0, -1, 1], ['s', x0, x1, z1, 1, 1], ['w', z0, z1, x0, -1, 0], ['e', z0, z1, x1, 1, 0]]) {
    const L = ops[k] || [], N = Math.round((a1 - a0) / 0.9), bx = (B, u0, v0, u1, v1, d0, d1, col) => { const p = f + n * d0, q = f + n * d1, lo = Math.min(p, q), hi = Math.max(p, q); if (X) B.box(u0, y + v0, lo, u1, y + v1, hi, col); else B.box(lo, y + v0, u0, hi, y + v1, u1, col); };
    for (let i = 0; i <= N; i++) { const u = a0 + ((a1 - a0) * i) / N, cut = L.filter((q) => Math.abs(u - q[0]) < q[1] / 2 + 0.05).sort((a, b) => a[2] - b[2]); let v = 0.1; for (const q of cut) { if (q[2] - 0.05 > v) bx(S, u - 0.024, v, u + 0.024, q[2] - 0.05, o - 0.03, o + 0.016, c); v = q[3] + 0.05; } if (v < h - 0.2) bx(S, u - 0.024, v, u + 0.024, h - 0.2, o - 0.03, o + 0.016, c); }
    bx(S, a0 - o, h - 0.2, a1 + o, h + 0.02, o - 0.04, o + 0.03, fascia); const dr = L.filter((q) => q[2] < 0.1); let u = a0 - o; for (const q of [...dr, [a1 + o, 0]]) { const e = q[0] - q[1] / 2; if (e > u) { bx(D, u, -0.06, e, 0.1, o - 0.06, o + 0.012, '#2b2d2b'); bx(S, u, 0.09, e, 0.13, o - 0.03, o + 0.02, c); } u = q[0] + q[1] / 2; }
    for (let i = 0; i <= Math.round((a1 - a0) / 1.75); i++) { const m = a0 + 0.2 + (i * (a1 - a0 - 0.4)) / Math.round((a1 - a0) / 1.75); if (!dr.some((q) => Math.abs(m - q[0]) < q[1] / 2 + 0.2)) bx(P, m - 0.19, -0.1, m + 0.19, 0.075, o - 0.05, o + 0.05, '#a8a498'); }
    for (const q of L) if (q[2] > 0.1) { bx(S, q[0] - q[1] / 2 - 0.08, q[3] + 0.06, q[0] + q[1] / 2 + 0.08, q[3] + 0.09, o - 0.02, o + 0.2, c); bx(S, q[0] - q[1] / 2 - 0.05, q[2] - 0.05, q[0] + q[1] / 2 + 0.05, q[2] - 0.015, o - 0.02, o + 0.05, c); }
  }
}

/** Tapered round leg from p to q (radii a, b) with a flat end. Smooth normals. */
function leg(B, p, q, a, b, c0, c1, n = 16) {
  const d = q.map((v, i) => v - p[i]), l = Math.hypot(...d), t = d.map((v) => v / l), h = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], x = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], e = x(h, t), k = Math.hypot(...e), E1 = e.map((v) => v / k), E2 = x(t, E1);
  const N = (i) => { const w = (i / n) * PI * 2, c = Math.cos(w), s = Math.sin(w); return E1.map((v, j) => v * c + E2[j] * s); }, P = (o, r, m) => o.map((v, j) => v + m[j] * r), up = (m) => m.map((v, j) => (v + t[j] * ((a - b) / l)) / Math.hypot(1, (a - b) / l));
  for (let i = 0; i < n; i++) { const m = N(i), o = N(i + 1), A0 = P(p, a, m), A1 = P(p, a, o), B0 = P(q, b, m), B1 = P(q, b, o), e0 = q.map((v, j) => v + t[j] * 0.035), C0 = P(e0, b * 0.88, m), C1 = P(e0, b * 0.88, o), nm = up(m), no = up(o), bv = (w) => { const v = w.map((g, j) => g * 0.7 + t[j] * 0.7), r = Math.hypot(...v); return v.map((g) => g / r); }; B.tri(A0, A1, B1, c0, null, null, [nm, no, no]); B.tri(A0, B1, B0, c1, null, null, [nm, no, nm]); B.tri(B0, B1, C1, c1, null, null, [bv(m), bv(o), bv(o)]); B.tri(B0, C1, C0, c1, null, null, [bv(m), bv(o), bv(m)]); B.tri(e0, C0, C1, c1, null, null, [t, t, t]); }
}
/** Wave-breaking block of the 2 t kind: four tapered legs, a lifting loop, the seam of the mould; y = ground. */
export function tetrapod(K, x, y, z, rot) {
  const B = K.b('conc'), o = [x, y + 0.6, z], L = 1.04, D = (a) => [Math.cos(a) * 0.9428, -0.3333, Math.sin(a) * 0.9428]; leg(B, o, [x, y + 0.6 + L, z], 0.43, 0.27, '#b4b1a4', '#bdbaad'); for (let k = 0; k < 3; k++) { const d = D(rot + (k * PI * 2) / 3); leg(B, o, o.map((v, i) => v + d[i] * L), 0.43, 0.27, '#a9a698', k === 1 ? '#8f8c7e' : '#9b988a'); }
  K.b('steel').tube([[x - 0.07, y + 1.62, z], [x - 0.07, y + 1.74, z], [x, y + 1.78, z], [x + 0.07, y + 1.74, z], [x + 0.07, y + 1.62, z]], 0.011, '#7a4a30', 6);
}
/** Steel pipe along x with open ends: wall, inside going dark. */
export function openPipe(K, x0, x1, y, z, r, c, n = 26) {
  const B = K.b('steel'), S = K.b('solid'), t = 0.022, P = (x, a, k) => [x, y + Math.sin(a) * k, z + Math.cos(a) * k], Q = (V, m, col, D = B) => { D.tri(V[0], V[1], V[2], col, null, null, [m[0], m[1], m[2]]); D.tri(V[0], V[2], V[3], col, null, null, [m[0], m[2], m[3]]); };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2, b = ((i + 1) / n) * PI * 2, na = [0, Math.sin(a), Math.cos(a)], nb = [0, Math.sin(b), Math.cos(b)], ia = na.map((v) => -v), ib = nb.map((v) => -v); Q([P(x0, a, r), P(x1, a, r), P(x1, b, r), P(x0, b, r)], [na, na, nb, nb], c);
    for (const [xe, s] of [[x0, 1], [x1, -1]]) { const e = [-s, 0, 0], V = [P(xe, a, r), P(xe, b, r), P(xe, b, r - t), P(xe, a, r - t)]; Q(s > 0 ? V : [V[1], V[0], V[3], V[2]], [e, e, e, e], '#8c7a66'); for (const [d0, d1, k] of [[0, 0.35, '#5a4636'], [0.35, 1.1, '#2a211b'], [1.1, 1.9, '#0f0d0b']]) { const W = [P(xe + s * d0, a, r - t), P(xe + s * d0, b, r - t), P(xe + s * d1, b, r - t), P(xe + s * d1, a, r - t)]; Q(s > 0 ? W : [W[1], W[0], W[3], W[2]], s > 0 ? [ia, ib, ib, ia] : [ib, ia, ia, ib], k, S); } const q = xe + s * 1.9, U = [[q, y, z], P(q, a, r - t), P(q, b, r - t)]; S.tri(U[0], U[s > 0 ? 2 : 1], U[s > 0 ? 1 : 2], '#050505', null, null, [e, e, e]); }
  }
}
/** What makes a corrugated box a shipping container: posts, rails, corner castings, doors with locking bars on the +x end, numbers. */
export function containerTrim(K, x0, y0, z0, x1, y1, z1, c, no) {
  const B = K.b('steel'), S = K.b('solid'), mul = (k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join(''), D = mul(0.82), L = mul(1.12), o = 0.018, zm = (z0 + z1) / 2;
  for (const x of [x0, x1]) for (const z of [z0, z1]) { const a = x === x0 ? [x0 - o, x0 + 0.11] : [x1 - 0.11, x1 + o], b = z === z0 ? [z0 - o, z0 + 0.11] : [z1 - 0.11, z1 + o]; B.box(a[0], y0 + 0.11, b[0], a[1], y1 - 0.11, b[1], D); for (const [p, q] of [[y0, y0 + 0.118], [y1 - 0.11, y1 + 0.012]]) { const e = 0.012, w = 0.055; B.box(a[0] - (x === x0 ? e : 0), p, b[0] - (z === z0 ? e : 0), a[1] + (x === x1 ? e : 0), q, b[1] + (z === z1 ? e : 0), mul(0.68)); const ym = (p + q) / 2, zf = z === z0 ? b[0] - e - 0.002 : b[1] + e, xm = (a[0] + a[1]) / 2, xf = x === x0 ? a[0] - e - 0.002 : a[1] + e; S.box(xm - w * 0.5, ym - 0.03, zf, xm + w * 0.5, ym + 0.03, zf + 0.002, '#0a0b0b'); S.box(xf, ym - 0.03, (b[0] + b[1]) / 2 - w * 0.5, xf + 0.002, ym + 0.03, (b[0] + b[1]) / 2 + w * 0.5, '#0a0b0b'); } }
  for (const z of [z0, z1]) { const b = z === z0 ? [z0 - o, z0 + 0.05] : [z1 - 0.05, z1 + o]; B.box(x0 + 0.1, y0 + 0.01, b[0], x1 - 0.1, y0 + 0.15, b[1], D); B.box(x0 + 0.1, y1 - 0.075, b[0], x1 - 0.1, y1 + 0.008, b[1], D); for (const q of [0.34, 0.66]) { const x = x0 + (x1 - x0) * q, f = z === z0 ? b[0] - 0.002 : b[1]; S.box(x - 0.17, y0 + 0.03, f, x + 0.17, y0 + 0.13, f + 0.002, '#0b0c0c'); } }      // fork pockets
  B.box(x0 - o, y0 + 0.01, z0 + 0.1, x0 + 0.05, y0 + 0.15, z1 - 0.1, D); B.box(x0 - o, y1 - 0.1, z0 + 0.1, x0 + 0.05, y1 + 0.008, z1 - 0.1, D); B.box(x1 - 0.05, y0 + 0.01, z0 + 0.1, x1 + o, y0 + 0.13, z1 - 0.1, D); B.box(x1 - 0.05, y1 - 0.12, z0 + 0.1, x1 + o, y1 + 0.008, z1 - 0.1, D);
  for (const s of [-1, 1]) {      // door leaves
    const a = s < 0 ? z0 + 0.115 : zm + 0.006, b = s < 0 ? zm - 0.006 : z1 - 0.115, f = x1 + 0.012; B.box(x1 - 0.02, y0 + 0.135, a, f, y1 - 0.125, b, c); S.box(f, y0 + 0.14, s < 0 ? b - 0.014 : a, f + 0.004, y1 - 0.13, s < 0 ? b : a + 0.014, '#17191a'); for (const v of [0.24, 0.5, 0.76]) B.box(f, y0 + (y1 - y0) * v - 0.11, a + 0.06, f + 0.012, y0 + (y1 - y0) * v + 0.11, b - 0.06, mul(1.05));
    for (const q of [0.27, 0.73]) { const z = a + (b - a) * q; B.tube([[f + 0.045, y0 + 0.06, z], [f + 0.045, y1 - 0.05, z]], 0.017, '#9aa09b', 8); for (const v of [0.05, 0.3, 0.55, 0.8, 0.96]) B.box(f, y0 + (y1 - y0) * v - 0.03, z - 0.045, f + 0.062, y0 + (y1 - y0) * v + 0.03, z + 0.045, L); const h = y0 + (q < 0.5 ? 1.02 : 1.14); B.box(f + 0.055, h - 0.018, z - (s < 0 ? 0.02 : 0.34), f + 0.07, h + 0.018, z + (s < 0 ? 0.34 : 0.02), '#8a908b'); B.box(f, h - 0.06, z + (s < 0 ? 0.24 : -0.32), f + 0.055, h + 0.05, z + (s < 0 ? 0.32 : -0.24), D); }
    for (const v of [0.12, 0.38, 0.64, 0.9]) { const y = y0 + (y1 - y0) * v, z = s < 0 ? a : b; B.box(f - 0.01, y - 0.055, z - 0.05, f + 0.022, y + 0.055, z + 0.05, D); }
  }
  const W = { bg: c, fg: '#e4e1d4', off: 0.004 }; K.sign(no, x1 + 0.026, y1 - 0.4, z1 - 0.62, 'e', 0.86, 0.17, W); for (const [z, f] of [[z0 - 0.002, 'n'], [z1 + 0.002, 's']]) K.sign(no, x1 - 1.05, y1 - 0.34, z, f, 1.15, 0.2, { ...W, off: 0.02 });
  for (const [z, n] of [[z0 - 0.012, -1], [z1 + 0.012, 1]]) K.stain(1, [x0 + 0.2, z], [x1 - 0.2, z], y1 - 0.06, 1.6, [0, n], { k: 0.7 });
}
