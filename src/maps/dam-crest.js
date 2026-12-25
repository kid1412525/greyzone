// 灰沢ダム: what stands on the crest road. 136 m of bare road is a shooting lane without a place to hide and tells nothing, so:
//   A  driftwood and boom floats fished out of the reservoir
//   B  the barricade of the men who held the crest (it was shot at from the west), their fire drum and ammunition
//   C  the maintenance truck
//   D  the stoplogs of the spillway bays below the hoist deck, cable tray and strip lamps under the slab
//   E  two more road blocks, F  a road repair that was never finished (blue sheet, cones, trestles)
// Every group leaves at least 2.4 m of the road free (bots and the boss walk this road).
import * as THREE from 'three';
import { mulberry32 } from '../noise.js';
import { At, sack, SACKC, sandbags, ammoCans, gunCloth, kettle, mug, pick, chairDown } from './dam-items.js';
import { roadBlock } from './dam-yard.js';
import { parkVehicle } from './dam-cars.js';
import { floodlight, trestle } from './dam-tunnel.js';
import { fireDrum } from './dam-stories.js';
import { fireAt } from './dam-water.js';
import { CREST } from './dam-terrain.js';

const PI = Math.PI, Y = CREST + 0.006, F = 0.012;      // F: decals lie above the lane markings

/** Traffic cone: rubber foot, orange body, two white bands. */
export function cone(A, { down = false } = {}) {
  const c = '#c4421c', w = '#dcdad0', L = [[0.03, 0.132, 0.3, 0.092, c], [0.3, 0.092, 0.4, 0.077, w], [0.4, 0.077, 0.49, 0.063, c], [0.49, 0.063, 0.57, 0.051, w], [0.57, 0.051, 0.7, 0.03, c]];
  if (!down) { A.box('solid', -0.19, 0, -0.19, 0.19, 0.032, 0.19, '#8f3218'); for (const [a, r, b, q, k] of L) A.cyl('solid', 0, a, 0, r, b - a, k, { rTop: q, seg: 12, caps: false }); A.cyl('solid', 0, 0.7, 0, 0.03, 0.006, c, { seg: 10 }); A.shade(0, 0, 0.36, 0.36, 0.6, 0.12, F); return; }
  const P = (y) => [y - 0.35, 0.14 - (y / 0.7) * 0.105]; for (const [a, r, b, q, k] of L) for (let i = 0; i < 10; i++) { const s = (i / 10) * 6.2832, t = ((i + 1) / 10) * 6.2832, V = (y, R, g) => { const [x, h] = P(y); return [x, h + Math.cos(g) * R, Math.sin(g) * R]; }; A.quad('solid', [V(a, r, t), V(a, r, s), V(b, q, s), V(b, q, t)], k); }
  A.box('solid', -0.37, 0, -0.19, -0.335, 0.37, 0.19, '#8f3218'); A.shade(0, 0, 0.8, 0.3, 0.6, 0.12, F);
}
/** Goods on pallets below a blue sheet: folds down the sides, roped, sacks on the hem. w along x, d along z. */
export function tarpStack(A, w, h, d, R, c = '#2d5f93') {
  for (const x of [-w / 2 + 0.12, 0, w / 2 - 0.12]) A.box('wood', x - 0.05, 0, -d / 2 + 0.04, x + 0.05, 0.1, d / 2 - 0.04, '#8a7a5e'); A.box('wood', -w / 2 + 0.04, 0.1, -d / 2 + 0.04, w / 2 - 0.04, 0.125, d / 2 - 0.04, '#94845f');
  // the sheet: rings from the middle over the uneven stack, round the edge and down to the hem
  const N = 72, per = 2 * (w + d), at = (s) => { s = ((s % per) + per) % per; if (s < w) return [-w / 2 + s, d / 2]; s -= w; if (s < d) return [w / 2, d / 2 - s]; s -= d; if (s < w) return [w / 2 - s, -d / 2]; s -= w; return [-w / 2, -d / 2 + s]; };
  const top = (x, z) => { const u = x / w + 0.5, st = u < 0.36 ? 1 : u < 0.46 ? 1 - (u - 0.36) * 2.1 : 0.79; return h * (st - 0.035 * (1 - Math.cos(u * 18.85)) * 0.5 - 0.03 * Math.abs(Math.sin(z * 5.2))); };
  const ph = Array.from({ length: N }, (_, i) => Math.sin(i * 1.31) * 0.55 + Math.sin(i * 0.53 + 1) * 0.4 + (R() - 0.5) * 0.55), KS = [[0.0, 1], [0.34, 1], [0.68, 1], [0.9, 1], [0.975, 0.985], [1.0, 0.93], [1.012, 0.66], [1.03, 0.36], [1.055, 0.1], [1.12, 0]];
  const P = (i, k) => { const j = ((i % N) + N) % N, [bx, bz] = at((j / N) * per), [f, v] = KS[k], q = k > 4 ? ph[j] * 0.014 * (k - 3.4) : 0, l = Math.hypot(bx, bz) || 1, x = bx * f + (bx / l) * q, z = bz * f + (bz / l) * q, t = top(Math.max(-w / 2, Math.min(w / 2, x)), z); return [x, k === 9 ? 0.014 + Math.max(0, ph[j]) * 0.03 : t * v + (k > 1 && k < 6 ? ph[j] * 0.008 : 0), z]; };
  const lit = ['#5f86ab', '#587fa5', '#5179a0', '#4a739b', '#5f87ac', '#44709b', '#3a6592', '#365f8b', '#3a628c']; void c; for (let i = 0; i < N; i++) for (let k = 0; k < 9; k++) { const a = P(i, k + 1), b = P(i + 1, k + 1), e = P(i + 1, k), f = P(i, k); A.quad('cloth', [a, b, e, f], lit[k], [[i * 0.17, k * 0.3], [i * 0.17 + 0.17, k * 0.3], [i * 0.17 + 0.17, k * 0.3 + 0.3], [i * 0.17, k * 0.3 + 0.3]]); }
  for (const x of [-w * 0.24, w * 0.26]) A.tube('solid', [[x, 0.05, d / 2 + 0.12], [x + 0.02, h * 0.5, d / 2 + 0.06], [x, top(x, d / 2) * 0.94, d / 2 + 0.02], [x - 0.02, top(x, d / 4) + 0.012, d / 4], [x, top(x, -d / 4) + 0.012, -d / 4], [x, top(x, -d / 2) * 0.94, -d / 2 - 0.02], [x + 0.03, h * 0.5, -d / 2 - 0.07], [x, 0.05, -d / 2 - 0.12]], 0.007, '#c9b98a', 4);
  for (const [x, z, y] of [[-w * 0.38, d / 2 + 0.24, 0.2], [w * 0.34, d / 2 + 0.22, -0.2], [w / 2 + 0.24, 0, 1.4], [-w / 2 - 0.25, -d * 0.2, 1.7]]) sack(A.K, ...A.p(x, 0, z), 0.5, 0.14, 0.3, A.yaw + y, pick(R, SACKC), R);
  A.shade(0, 0, w + 0.2, d + 0.2, 0.66, 0.24, F);
}
/** Wooden cable drum lying on its rim, axis along x. */
function cableDrum(A, r, w) {
  const O = { axis: Math.abs(A.s) > 0.7 ? 'z' : 'x' }, C = '#9a8560'; for (const x of [-w / 2 - 0.05, w / 2]) A.cyl('plank', x, r, 0, r, 0.05, C, { ...O, seg: 22 }); A.cyl('solid', -w / 2, r, 0, r * 0.7, w, '#1f211f', { ...O, seg: 20, caps: false });
  for (let i = 0; i < 8; i++) { const x = -w / 2 + ((i + 0.5) * w) / 8, L = []; for (let k = 0; k <= 16; k++) { const a = (k / 16) * 6.2832; L.push([x + 0.004 * k / 16, r + Math.cos(a) * r * 0.705, Math.sin(a) * r * 0.705]); } A.tube('solid', L, w / 17, i % 3 ? '#242624' : '#2d302d', 4); }
  A.tube('solid', [[w * 0.2, r - r * 0.66, r * 0.3], [w * 0.22, 0.03, r * 0.7], [w * 0.1, 0.02, r + 0.5], [w * 0.6, 0.02, r + 0.9]], 0.02, '#1f211f', 6); for (const z of [-r * 0.62, r * 0.62]) A.box('wood', -w / 2, 0, z - 0.05, w / 2, 0.09, z + 0.05, '#7a6a4c'); A.shade(0, 0, w + 0.1, r * 1.5, 0.7, 0.2, F);
}
/** Steel stoplogs (角落し) on timbers: a skin plate, ribs, rubber seals, lifting eyes. L along x. */
export function stopLogs(A, L, R) {
  const C = ['#5f7468', '#586c61', '#667b6e'], H = 0.42, D = 0.36; for (const x of [-L * 0.36, 0, L * 0.36]) A.box('wood', x - 0.09, 0, -0.52, x + 0.09, 0.14, 0.52, '#7d6b4c');
  const log = (y, z, o, c) => { const a = -L / 2 + o, b = L / 2 + o; A.box('steel', a, y, z - D / 2, b, y + H, z - D / 2 + 0.02, c); A.box('steel', a, y, z - D / 2 + 0.02, b, y + 0.025, z + D / 2, c); A.box('steel', a, y + H - 0.025, z - D / 2 + 0.02, b, y + H, z + D / 2, c);
    for (let i = 0; i <= 8; i++) { const x = a + 0.01 + (i / 8) * (b - a - 0.02); A.box('steel', x - 0.01, y + 0.025, z - D / 2 + 0.02, x + 0.01, y + H - 0.025, z + D / 2 - 0.03, c); } A.box('steel', a, y + H / 2 - 0.012, z - D / 2 + 0.02, b, y + H / 2 + 0.012, z + D / 2 - 0.06, c);
    A.box('solid', a, y - 0.012, z - D / 2 - 0.014, b, y + 0.05, z - D / 2, '#1b1c1b'); for (const x of [a + 0.03, b - 0.03]) A.box('solid', x - 0.03, y, z - D / 2 - 0.016, x + 0.03, y + H, z - D / 2, '#1b1c1b');
    for (const x of [a + L * 0.22, b - L * 0.22]) { A.box('steel', x - 0.06, y + H, z - 0.012, x + 0.06, y + H + 0.1, z + 0.012, '#b08a2a'); A.box('solid', x - 0.02, y + H + 0.035, z - 0.0135, x + 0.02, y + H + 0.075, z + 0.0135, '#15171a'); } };
  log(0.14, -0.24, 0.04, C[0]); log(0.14, 0.24, -0.06, C[1]); for (const x of [-L * 0.34, L * 0.34]) A.box('wood', x - 0.05, 0.14 + H, -0.44, x + 0.05, 0.14 + H + 0.11, 0.44, '#86744f'); log(0.25 + H, 0.02, 0.1, C[2]);
  A.shade(0, 0, L, 0.96, 0.68, 0.2, F); void R;
}
/** Orange floats of the debris boom, taken out for repair: three, two and one, their chains thrown on top. Axis along x. */
function floats(A, R) {
  const r = 0.235, L = 0.92, C = ['#c25f1f', '#b2561f', '#a9521e', '#8a6a52'], O = { axis: Math.abs(A.s) > 0.7 ? 'z' : 'x' }, one = (x, y, z) => { const c = pick(R, C); A.cyl('solid', x - L / 2, y, z, r, L, c, { ...O, seg: 16, caps: false }); A.cyl('solid', x + L / 2, y, z, r, 0.1, c, { ...O, seg: 16, rTop: r * 0.55 }); A.tube('solid', [[x - L / 2 + 0.001, y, z], [x - L / 2 - 0.05, y, z]], r * 0.94, c, 14); A.cyl('solid', x - L / 2 - 0.05, y, z, r * 0.94, 0.004, '#7a3f1c', { ...O, seg: 14 }); for (const e of [-0.28, 0.28]) A.cyl('solid', x + e, y, z, r + 0.006, 0.05, '#3a2c22', { ...O, seg: 16, caps: false }); };
  for (const z of [-0.5, 0, 0.5]) one((R() - 0.5) * 0.08, r + 0.02, z); for (const z of [-0.25, 0.25]) one((R() - 0.5) * 0.12, r * 2.73 + 0.02, z); one(0.05, r * 4.46 + 0.02, 0.0);
  A.tube('solid', [[-0.3, 0.02, 1.0], [-0.2, 0.3, 0.74], [-0.1, 0.72, 0.5], [0.0, 1.06, 0.2], [0.05, 1.3, 0], [0.12, 1.02, -0.24], [0.16, 0.6, -0.56], [0.2, 0.05, -0.84], [0.5, 0.02, -1.0]], 0.017, '#3c3a36', 5); A.shade(0, 0, 1.05, 1.55, 0.68, 0.2, F);
}

/** One trunk lying along x (yaw about its middle), half length l, radius r. */
function driftLog(B, x, y, z, l, r, yaw, R, color) {
  const Q = [-1, -1 + r * 0.16 / l, -1 + r * 0.6 / l, ...Array.from({ length: 11 }, (_, i) => -0.86 + i * 0.172), 1 - r * 0.6 / l, 1 - r * 0.16 / l, 1], n = Q.length - 1, seg = 20, ca = Math.cos(yaw), sa = Math.sin(yaw), ph = R() * 6.28, col = new THREE.Color(color), C = [col.r, col.g, col.b], knots = Array.from({ length: 4 }, () => [R() * 1.5 - 0.75, R() * 6.28, 0.12 + R() * 0.16]);
  const ring = (i) => { const t = Q[i], w = (1 - Math.abs(t)) * l / r, e = 0.84 + 0.16 * Math.min(1, Math.sqrt(w / 0.6)), bx = t * l, by = Math.sin(t * 2.1 + ph) * r * 0.16, bz = Math.sin(t * 1.7 + ph * 2.3) * r * 0.55, q = r * (1.0 - 0.26 * t + 0.16 * Math.max(0, -t - 0.7) / 0.3) * e, L = [];
    for (let k = 0; k <= seg; k++) { const a = (k % seg) / seg * 6.28318; let b = 1 + 0.045 * Math.sin(a * 3 + ph + t * 2) + 0.03 * Math.sin(a * 7 + ph * 3 - t * 5); for (const [kt, ka, kh] of knots) { const da = Math.atan2(Math.sin(a - ka), Math.cos(a - ka)); b += kh * Math.exp(-(((t - kt) * l / 0.14) ** 2) - (da / 0.42) ** 2); } const cy = Math.cos(a), cz = Math.sin(a), oz = bz + cz * q * b; L.push([[x + bx * ca + oz * sa, y + by + cy * q * b, z - bx * sa + oz * ca], [cz * sa, cy, cz * ca], a * r, bx]); } return { L, c: [x + bx * ca + bz * sa, y + by, z - bx * sa + bz * ca] }; };
  const P = Array.from({ length: n + 1 }, (_, i) => ring(i)), put = (v, c, m = null) => B._v(v[0], ...(m || v[1]), c, [v[2] * 2, v[3] * 0.7]);
  for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) { const a = P[i].L[k], b = P[i].L[k + 1], c = P[i + 1].L[k + 1], d = P[i + 1].L[k]; for (const v of [a, b, c, a, c, d]) { const m = (Math.sin(v[2] / r * 5 + ph * 7) * 0.5 + Math.sin(v[2] / r * 2 - v[3] * 1.3 + ph) * 0.5) * 0.17 + Math.sin(v[3] * 3.1 + ph * 5 + v[2] * 9) * 0.07, wet = v[1][1] < -0.2 ? 0.62 : 1; put(v, C.map((q, h) => q * (0.98 + m) * wet * (h === 2 && m < -0.08 ? 0.9 : 1))); } }      // sun-bleached streaks between darker ones, damp below
  // sawn ends: growth rings, darker heart, a dark rim of bark, a few drying cracks running outwards
  const Rc = mulberry32(Math.floor(ph * 1e4));      // own numbers: the pile stays as it was laid
  for (const [e, s] of [[P[0], -1], [P[n], 1]]) { const N = [s * ca, 0, -s * sa], F = [0, 0.13, 0.24, 0.33, 0.43, 0.5, 0.59, 0.66, 0.74, 0.8, 0.87, 0.94, 1], cr = Array.from({ length: 3 }, () => [Math.floor(Rc() * seg), 0.3 + Rc() * 0.4]), at = (k, f) => { const v = e.L[k][0], w = f * (1 + (f < 1 ? 0.05 * Math.sin(k / seg * 12.57 + ph) : 0)); return [0, 1, 2].map((h) => e.c[h] + (v[h] - e.c[h]) * w); };
    for (let q = 1; q < F.length; q++) for (let k = 0; k < seg; k++) { const m = (q === F.length - 1 ? 0.42 : (q & 1 ? 1.16 : 0.9) * (0.74 + 0.4 * F[q])) * (cr.some(([a, l]) => a === k && F[q] > l) ? 0.62 : 1) * (0.94 + 0.12 * Rc()), c = C.map((v, h) => Math.min(1, v * m * (h === 0 ? 1.08 : 1))), A = at(k, F[q]), D = at(k + 1, F[q]), G = at(k, F[q - 1]), H = at(k + 1, F[q - 1]); for (const v of s > 0 ? [G, A, D, G, D, H] : [G, D, A, G, H, D]) B._v(v, ...N, c, [v[1] * 1.7, (v[2] - z) * 1.7]); } }
  for (const [kt, ka, kh] of knots) if (kh > 0.2) { const t = kt, b = P.reduce((a, p, i) => (Math.abs(Q[i] - t) < a[0] ? [Math.abs(Q[i] - t), p.c] : a), [9])[1], u = [Math.sin(ka) * sa, Math.cos(ka), Math.sin(ka) * ca], len = r * 1.25 + 0.05 + R() * 0.12; B.tube([[b[0] + u[0] * r * 0.7, b[1] + u[1] * r * 0.7, b[2] + u[2] * r * 0.7], [b[0] + u[0] * len + 0.03, b[1] + u[1] * len, b[2] + u[2] * len]], 0.02 + R() * 0.02, color, 6); }
}

export function crestRoad(w, K) {
  const R = mulberry32(136), at = (x, z, yaw = 0, y = Y) => new At(K, x, y, z, yaw);
  const solid = (x0, z0, x1, z1, h, mat, low = h < 1.35) => { w.B(x0, CREST, z0, x1, CREST + h, z1, mat, { visible: false }); K.cov(x0, z0, x1, z1, low); };

  // ---- A: driftwood on the lake side, floats beside it
  { const x = -57, z = 42.1; const B = K.b('bark');
    // trunks the reservoir has washed bare: bent, thicker at the root end, ground round at both ends, a few broken stubs of branches
    for (const [dx, y, dz, l, r, yaw, c] of [[0.1, 0.2, -0.62, 2.1, 0.2, 0.03, 0], [-0.25, 0.23, -0.14, 2.3, 0.235, -0.04, 1], [0.3, 0.18, 0.36, 1.9, 0.185, 0.06, 2], [0.15, 0.53, -0.4, 1.8, 0.165, -0.09, 1], [-0.35, 0.56, 0.12, 2.0, 0.175, 0.08, 0], [0.35, 0.83, -0.18, 1.5, 0.14, 0.03, 2]]) driftLog(B, x + dx, CREST + y, z + dz, l, r, yaw, R, ['#b9bab4', '#8f8b82', '#d2cfc4'][c]);
    // what lies among them: limbs resting on the heap, their ends down on the road
    for (let i = 0; i < 46; i++) { const up = i % 3, a = (R() - 0.5) * 0.9 + (i % 7 === 0 ? 1.2 : 0), l = 0.45 + R() * 0.85, r = 0.014 + R() ** 2 * 0.034, px = x + (R() - 0.5) * 3.7, dz0 = (R() - 0.5) * 1.3, y = CREST + r + (up ? Math.max(0.05, 0.94 - Math.abs(dz0 + 0.12) * 0.95) * (0.75 + R() * 0.2) : 0), c = Math.cos(a) * l, s = Math.sin(a) * l, lean = up ? (R() - 0.5) * 0.24 : 0; B.tube([[px - c, y - lean, z + dz0 - s * 0.5], [px - c * 0.3, y + 0.03 * R(), z + dz0 - s * 0.12 + (R() - 0.5) * 0.1], [px + c * 0.4, y + lean * 0.4 + 0.03 * R(), z + dz0 + s * 0.2 + (R() - 0.5) * 0.08], [px + c, y + lean, z + dz0 + s * 0.5]], r, pick(R, ['#b4b2a8', '#8d8a80', '#cbc8bc']), 6); }
    at(x, z).shade(0, 0, 5.0, 1.9, 0.7, 0.3, F); at(x + 0.6, z - 1.2).flat('silt', 0, F + 0.002, 0, 2.6, 0.1, { col: '#6a5f4e' }); at(x - 1.5, z - 1.25).flat('silt', 0, F + 0.003, 0, 1.9, 2.2, { col: '#6a5f4e' }); solid(x - 2.4, z - 0.95, x + 2.4, z + 0.95, 1.12, 'wood');
    floats(at(-52.6, 42.2, 0), R); solid(-53.2, 41.4, -52.0, 43.0, 1.2, 'metal'); }

  // ---- B: the barricade, facing west
  { roadBlock(w, K, -42.6, CREST, 38.05, PI / 2, { bag: false }); roadBlock(w, K, -42.4, CREST, 39.75, PI / 2, { bag: true }); roadBlock(w, K, -36.6, CREST, 42.0, PI / 2, { bag: true });
    const S = at(-40.9, 38.7, PI / 2); sandbags(S, 2.4, 6, R, { d: 0.38, gapAt: 0.2 }); solid(-41.0, 37.5, -40.45, 39.9, 0.92, 'concrete'); sack(K, -40.1, CREST, 39.9, 0.56, 0.16, 0.32, 0.4, SACKC[1], R);
    const A = at(-39.4, 38.3); A.flat('casings', 0.1, F, 0.1, 1.1, 0.4); A.flat('casings', -0.3, F + 0.001, 0.8, 0.8, 1.9); ammoCans(A.sub(0.2, 0, -0.62, 0.3), 5, 3, R); chairDown(A, 1.0, 0.5, 2.1); A.sub(1.9, 0, -0.5, 0.5).tube('solid', [[-0.05, 0.05, 0], [0.05, 0.05, 0.02]], 0.05, '#6f7a5a', 8); gunCloth(at(-37.6, 38.3, 0.35), R);
    fireDrum({ at: (x, z) => at(x, z), w, fy: CREST, R }, -34.6, 41.9); K.ilamp(-34.6, CREST + 1.25, 41.9, 4.5, '#ff9a4a', [-92, 20, 24, 60, CREST - 1, CREST + 9]); w.dmLamps[w.dmLamps.length - 1][10] = 1; fireAt(w, -34.6, CREST + 0.66, 41.9); kettle(at(-35.4, 42.3), 0, 0, 0); mug(at(-35.1, 42.55), 0, 0, 0); at(-35.6, 41.2).prop('wooden_stool_01', 0, 0, 0, 0.4); at(-34.1, 41.0).prop('wooden_crate_02', 0, 0, 0, 0.3, { gain: 1.2 });
    floodlight(K, -39.0, CREST, 37.75, -PI / 2, 2.0); at(-46.2, 39.4).flat('oil', 0, F, 0, 1.9, 0.4, { col: '#141210' }); at(-44.6, 38.6).flat('powder', 0, F + 0.001, 0, 1.3, 1.1, { col: '#1a1815' }); }

  // ---- C: the maintenance truck before the piers, its cones run over
  { parkVehicle(w, K, -24.6, CREST, 41.55, 1, 'kei', '#d9d8cc', { turn: 0.06 }); const A = at(-24.6, 41.5); cone(A.sub(-2.7, 0, -0.9)); cone(A.sub(-2.9, 0, 0.7)); cone(A.sub(2.7, 0, -1.6, 0.7), { down: true }); cone(A.sub(3.1, 0, -0.3)); cableDrum(at(-21.4, 42.0, 0.0), 0.5, 0.62); solid(-21.75, 41.5, -21.05, 42.5, 1.0, 'wood');
    A.flat('oil', 0.4, F, -0.4, 1.1, 0.8, { col: '#1a1714' }); A.sub(-1.9, 0, -1.25, 0.2).prop('metal_tool_chest', 0, 0, 0, 0, { s: 0.8 }); }

  // ---- D: below the hoist deck
  { stopLogs(at(0, 38.15, PI), 5.6, R); solid(-2.85, 37.62, 2.85, 38.68, 1.12, 'metal'); K.sign('角落し 2号', 0, CREST + 0.34, 38.68, 's', 0.62, 0.15, { bg: '#5f7468', fg: '#e6e2d2' });
    const gen = at(9.6, 41.9, 0.4); gen.prop('portable_generator', 0, 0, 0, 0, { gain: 1.3 }); gen.prop('metal_jerrycan', 0.75, 0, 0.1, 0.6); gen.prop('metal_jerrycan', 0.95, 0, -0.22, 1.4); gen.shade(0, 0, 0.85, 0.62, 0.65, 0.14, F); solid(9.1, 41.5, 10.1, 42.35, 0.6, 'metal'); K.b('solid').tube([[9.4, CREST + 0.2, 41.6], [8.4, CREST + 0.02, 41.2], [5.8, CREST + 0.02, 41.9], [4.6, CREST + 0.02, 42.75], [4.2, CREST + 0.14, 42.9]], 0.012, '#c8641e', 5);
    const St = K.b('steel'), D0 = 42.5; for (const z of [38.4, 41.9]) { St.box(-13.9, D0 - 0.22, z - 0.13, 13.9, D0 - 0.2, z + 0.13, '#aeb4ae'); for (const s of [-0.13, 0.12]) St.box(-13.9, D0 - 0.2, z + s, 13.9, D0 - 0.12, z + s + 0.01, '#aeb4ae'); for (let i = 0; i < 3; i++) K.b('solid').tube([[-13.9, D0 - 0.165, z - 0.07 + i * 0.06], [0, D0 - 0.17, z - 0.06 + i * 0.055], [13.9, D0 - 0.165, z - 0.07 + i * 0.06]], 0.02, i === 1 ? '#5a3a30' : '#23262a', 5); for (let x = -13; x <= 13; x += 2) { St.box(x - 0.012, D0 - 0.22, z - 0.15, x + 0.012, D0, z - 0.138, '#aeb4ae'); St.box(x - 0.012, D0 - 0.22, z + 0.138, x + 0.012, D0, z + 0.15, '#aeb4ae'); } }
    for (const x of [-10, 0, 10]) { St.box(x - 0.65, D0 - 0.1, 40.02, x + 0.65, D0, 40.24, '#c9cdc6'); K.lamp(x, D0 - 0.1, 40.13, 0.1, '#fff0d2', CREST); Object.assign(w.dmLamps[w.dmLamps.length - 1], { 8: 0.7, 9: 1.5 }); K.b('solid').box(x - 0.6, D0 - 0.125, 40.07, x + 0.6, D0 - 0.1, 40.19, '#e9e6da'); } }

  // ---- E, F: more road blocks, the unfinished road repair
  roadBlock(w, K, 23.4, CREST, 41.7, PI / 2, { bag: true }); roadBlock(w, K, 34.4, CREST, 38.3, PI / 2, { bag: false }); roadBlock(w, K, 34.6, CREST, 39.95, PI / 2 + 0.12, { bag: true });
  { tarpStack(at(53.4, 38.35, 0), 2.1, 1.12, 1.25, R); solid(52.3, 37.68, 54.5, 39.02, 1.12, 'wood'); const As = K.b('road'), q = (x0, z0, x1, z1, y, c) => As.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, [[0, 0], [2, 0], [2, 1], [0, 1]]);
    q(55.6, 37.5, 60.6, 39.4, CREST + 0.011, '#565654'); for (const [x, z, d] of [[55.2, 39.75, 0], [57.0, 39.85, 0], [58.7, 39.8, 1], [61.0, 39.7, 0], [61.2, 38.0, 0]]) cone(at(x, z, x), { down: !!d });
    trestle(K, 55.0, CREST, 38.6, PI / 2 + 0.1); trestle(K, 61.7, CREST, 38.8, PI / 2 - 0.12); K.sign('路面補修中', 62.02, CREST + 1.0, 38.8, 'e', 0.95, 0.36, { bg: '#d8a51e', fg: '#1a1a18' }); K.b('steel').bar([61.98, CREST, 38.5], [61.98, CREST + 1.2, 38.5], 0.03, '#8b908c'); K.b('steel').bar([61.98, CREST, 39.1], [61.98, CREST + 1.2, 39.1], 0.03, '#8b908c'); w.B(61.5, CREST, 38.2, 62.05, CREST + 0.9, 39.4, 'metal', { visible: false, noNav: true, noBullet: true });
    const G = K.b('road'), hx = 58.3, hz = 38.3, n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, r = (t) => 0.72 + 0.09 * Math.sin(t * 3 + 1) + 0.05 * Math.sin(t * 7), p = (t, k, y) => [hx + Math.cos(t) * r(t) * k, CREST + y, hz + Math.sin(t) * r(t) * k * 0.8]; G.quad(p(b, 1, 0.012), p(a, 1, 0.012), p(a, 0.5, 0.26), p(b, 0.5, 0.26), '#6a6966'); G.quad(p(b, 0.5, 0.26), p(a, 0.5, 0.26), [hx, CREST + 0.4, hz], [hx, CREST + 0.4, hz], '#72716d'); } at(hx, hz).shade(0, 0, 1.4, 1.1, 0.5, 0.25, F); at(hx + 0.75, hz + 0.45, 0.8).tube('wood', [[0, 0.02, 0], [0.3, 0.5, -0.1], [0.55, 0.98, -0.2]], 0.016, '#a08a62', 6); at(hx + 0.7, hz + 0.45, 0.8).box('steel', -0.12, 0.0, -0.1, 0.12, 0.02, 0.16, '#5c625f'); }
  w.lootAt('toolbox', -22.9, CREST + 0.13, 43.28, PI); w.lootAt('weaponbox', -37.72, CREST, 37.51, 0);
}
