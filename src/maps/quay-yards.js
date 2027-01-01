// ============================================================
// GREYZONE — 灰浦港: five more places like 漁協の庭 (src/maps/near-yards.js): 魚市場 · 第二冷蔵庫 · クレーン下の岸壁 · 船揚場 · 海岸道路の西口.
// One lamp in or over each door, one or two shapes taller than a man beside the way. The water they shine on: w.damp in src/maps/harbor.js.
//   quayWork(w, K)   while the map is built      Off in 画質「低」 and on phones.
// ============================================================
import { plain } from './near-yards.js';
import { pools } from './pools.js';
import * as THREE from 'three';
import { townLights } from './town-models.js';
import { overDoor } from './near-yards.js';
import { tub, floats } from './harbor-work.js';

const NC = { collide: false };
const sea = (base) => (y) => (y < 0.22 ? '#39402f' : y < 0.46 ? '#5b6150' : y < 0.62 ? '#7c7d72' : base);      // weed, the wet band, the salt line, dry

/** Wave breaker of four blunt legs, 2 m high, standing on three of them (or on its fellows, at height y). The box it leaves is what one runs into. */
function tetra(w, K, x, z, a, { y = 0, tip = 0, col = '#c4c4b8' } = {}) {
  const L = 1.3, r1 = 0.32, c = [x, y + L / 3 + r1 * 0.943, z], R = new THREE.Euler(tip, a, tip * 0.6, 'YXZ'), v = new THREE.Vector3();
  for (const d of [[0, 1, 0], [0.943, -1 / 3, 0], [-0.4715, -1 / 3, 0.8165], [-0.4715, -1 / 3, -0.8165]]) { v.set(...d).applyEuler(R); const P = (t) => [c[0] + v.x * t, c[1] + v.y * t, c[2] + v.z * t], o = { seg: 16, mat: 'wall' }, k = y ? col : sea(col); K.rod(c, P(L - 0.07), 0.50, r1 + 0.01, k, { ...o, rings: 9 }); K.rod(P(L - 0.07), P(L), r1 + 0.01, r1 - 0.06, k, o); }
  w.C(x, y, z, 1.7, 0.75, 1.7, 'concrete', { visible: false }); w.C(x, y + 0.75, z, 0.85, 1.25, 0.85, 'concrete', { visible: false });
}
/** Smooth tube through points, its girth and colour from functions of 0 … 1; the grain runs along it. */
function trunk(K, pts, R, col, { n = 48, seg = 22, end = 0.2 } = {}) {
  if (K.w._ghost) return; const C = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), F = (K.rf['wall#'] ||= { p: [], u: [], c: [], n: [] }), G = [], T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), L = C.getLength();
  for (let i = 0; i <= n; i++) { const t = i / n, p = C.getPointAt(t); C.getTangentAt(t, T); U.set(0, 1, 0).addScaledVector(T, -T.y).normalize(); if (U.lengthSq() < 0.1) U.set(1, 0, 0); V.crossVectors(T, U).normalize(); const row = []; for (let k = 0; k <= seg; k++) { const a = (k / seg) * 6.2832, r = R(t, a), x = Math.cos(a), y = Math.sin(a); row.push([[p.x + (U.x * x + V.x * y) * r, p.y + (U.y * x + V.y * y) * r, p.z + (U.z * x + V.z * y) * r], [U.x * x + V.x * y, U.y * x + V.y * y, U.z * x + V.z * y], [k / seg * 0.55, t * L / 9], K._rgb(col(t, a))]); } G.push(row); }
  const put = (v, m) => { F.p.push(...v[0]); F.n.push(...(m || v[1])); F.u.push(...v[2]); F.c.push(...v[3]); };
  for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) { const a = G[i][k], b = G[i][k + 1], c = G[i + 1][k + 1], d = G[i + 1][k]; for (const v of [a, b, c, a, c, d]) put(v); }
  for (const [i, s] of [[0, -1], [n, 1]]) { const m = C.getTangentAt(i / n).multiplyScalar(s).toArray(), p = C.getPointAt(i / n).addScaledVector(new THREE.Vector3(...m), end * R(i / n, 0)).toArray(), o = [p, m, [0.2, 0.2], K._rgb('#a09a8c')]; for (let k = 0; k < seg; k++) { const a = G[i][k], b = G[i][k + 1]; for (const v of s > 0 ? [o, a, b] : [o, b, a]) put(v, m); } }
}
/** Tree the sea brought: bleached, one long bend, a butt that spreads in the ridges its roots grew from, thin and splintered at the top, half sunk where it lies. a: where the thin end points */
function driftwood(w, K, x, z, a, len, r, { root = true, bend = 0.045, stubs = [] } = {}) {
  const u = [Math.cos(a), Math.sin(a)], h = (i) => w.hash(i, x, z), S = (t) => bend * len * Math.sin(t * 2.6) + 0.012 * len * Math.sin(t * 9 + x), g = (t) => r * (1.10 - 0.72 * t) * (root ? (1 + 0.34 * Math.exp(-t * 10)) * Math.min(1, 0.42 + t * 17) : 1), P = (t, y, s = 0) => [x + u[0] * len * (t - 0.5) - u[1] * (S(t) + s), y, z + u[1] * len * (t - 0.5) + u[0] * (S(t) + s)];
  const R = (t, q) => g(t) * (1 + (root ? 0.30 * Math.exp(-t * 11) * (0.38 * Math.sin(q * 5 + 0.6) + 0.30 * Math.sin(q * 3 + 2) + 0.16 * Math.sin(q * 2 + 1)) : 0) + 0.07 * Math.sin(q * 3 + t * 4) + 0.05 * Math.abs(Math.sin(q * 3 - t * 3 + 1)) + 0.03 * Math.sin(t * 31 + q) + 0.10 * Math.exp(-(((t - 0.44) / 0.03) ** 2)) * (1 + Math.cos(q - 1)) + 0.09 * Math.exp(-(((t - 0.71) / 0.025) ** 2)) * (1 + Math.cos(q + 1.4))), tone = ['#8d8a80', '#a3a096', '#aeaba1', '#b8b5ab', '#98958b'], col = (t, q) => tone[Math.floor(w.hash(Math.round((q % 6.28 + t * 0.5) * 2.2), Math.round(t * 3), 91) * 4.99)];
  trunk(K, Array.from({ length: 9 }, (_, i) => P(i / 8, g(i / 8) * 0.74 + (i > 5 ? (i - 5) * 0.02 : 0))), R, col, { end: 0.35 });
  for (const [t, s, l] of stubs) { const y = g(t) * 0.8, k = g(t) * 0.42; trunk(K, [P(t, y), P(t + 0.02, y + l * 0.30, s * l * 0.4), P(t + 0.07, y + l * 0.42, s * l)], (v) => k * (1 - 0.6 * v), col, { n: 8, seg: 9, end: 0.8 }); }
  for (const t of [0.12, 0.37, 0.62, 0.87]) { const p = P(t, 0); w.C(p[0], 0, p[2], 0.42, g(t) * 1.7, 0.42, 'wood', { visible: false, noNav: true }); }
}
/** What the highest tide left: a crooked line of weed, ribbons curled into each other. pts: [x, z, how many, how wide] (the wet stain under it: harbor-work.js) */
function wrack(w, K, pts) {
  pts.forEach(([x, z, n = 9, s = 0.5], i) => { for (let j = 0; j < n * 2; j++) { const h = (k) => w.hash(i * 31 + j, k, 77), a = h(1) * 6.28, l = s * (0.10 + 0.22 * h(2)), tw = (h(5) - 0.5) * 3.4, c = h(7) < 0.3 ? '#443a22' : '#26281a'; let p = [x + (h(3) - 0.5) * s * 1.6, 0.012, z + (h(4) - 0.5) * s * 0.55]; for (let k = 0; k < 4; k++) { const b = a + tw * k / 3, e = [p[0] + Math.cos(b) * l * 0.5, 0.012 + (k < 3 ? 0.022 * h(8 + k) : 0), p[2] + Math.sin(b) * l * 0.5], q = [0.011, 0.015, 0.014, 0.009, 0.003]; K.rod(p, e, q[k], q[k + 1], c, { seg: 4, caps: false }); p = e; } } });
}

export function quayWork(w, K) {
  if (!w.props.on) { plain(w, 24.32, 0, -63.42, [[-0.60, 0.18, -0.95, 0.60, 1.15, 1.25, '#b08a2c'], [-0.62, 0.0, 0.55, 0.62, 0.62, 1.10, '#26282a'], [-0.62, 0.0, -0.95, 0.62, 0.62, -0.40, '#26282a'], [-0.55, 1.15, 0.72, 0.55, 2.10, 0.78, '#2a2d2f'], [-0.55, 1.15, -0.72, 0.55, 2.10, -0.66, '#2a2d2f'], [-0.60, 2.10, -0.78, 0.60, 2.18, 0.84, '#2a2d2f'], [-0.48, 0.05, -1.22, 0.48, 2.10, -1.06, '#33373a'], [-0.42, 0.06, -2.05, -0.28, 0.12, -1.22, '#33373a'], [0.28, 0.06, -2.05, 0.42, 0.12, -1.22, '#33373a']]); return; } const L = townLights(w);
  const hang = (x, y, z, top, wd = 0.34, m = 'tlamp') => { w.B(x - wd, y, z - 0.10, x + wd, y + 0.06, z + 0.10, m, NC); for (const s of [-1, 1]) w.B(x + s * wd * 0.7 - 0.012, y + 0.06, z - 0.012, x + s * wd * 0.7 + 0.012, top, z + 0.012, 'paint', { ...NC, color: '#3c4143' }); };
  // 魚市場: the light over the first lots is the one that still burns white, one more lets the back wall be seen
  hang(-49.0, 4.10, -2.6, 5.48, 0.6); L.day(-49.0, 3.95, -2.6, 19, 21); hang(-37.0, 4.10, -20.0, 5.48, 0.6, 'tlampD'); L.day(-37.0, 3.95, -20.0, 15, 19);
  // 第二冷蔵庫: behind the strips of the dock door
  hang(28.5, 3.75, -70.2, 5.38, 0.5); L.spot(28.5, 3.05, -69.9, 15, 18);
  { const P = pools(w); w.late(() => P.done()); // a batten as they are sold: channel with a dented hood, a tube between two sockets, hung from the canopy, its conduit along the sheets to the wall
    const bx = (a, b, c, d, e, f, col, m = 'paint') => w.B(28.5 + a, b, -66.1 + c, 28.5 + d, e, -66.1 + f, m, m === 'paint' ? { ...NC, color: col } : NC);
    bx(-0.68, 3.285, -0.045, 0.68, 3.345, 0.045, '#a9aca4'); for (const s of [-1, 1]) { bx(-0.68, 3.272, s > 0 ? 0.045 : -0.125, 0.68, 3.286, s > 0 ? 0.125 : -0.045, '#8f928a'); bx(-0.68, 3.232, s > 0 ? 0.118 : -0.125, 0.68, 3.272, s > 0 ? 0.125 : -0.118, '#7b6a58'); bx(s * 0.645 - 0.018, 3.215, -0.024, s * 0.645 + 0.018, 3.285, 0.024, '#d2d2c8'); bx(s * 0.48 - 0.006, 3.345, -0.006, s * 0.48 + 0.006, 3.5, 0.006, '#3c4143'); }
    bx(-0.627, 3.222, -0.015, 0.627, 3.252, 0.015, '', 'ttube'); bx(-0.10, 3.345, -0.05, 0.10, 3.40, 0.05, '#7d817c'); bx(-0.010, 3.40, -0.010, 0.010, 3.5, 0.010, '#5c6060'); bx(-0.010, 3.478, -1.74, 0.010, 3.498, 0.010, '#5c6060'); L.spot(28.5, 3.05, -66.1, 8, 11); P.door(28.5, -67.7, 0, 1, 2.0, 7.5, 1.5, '#dbe9f2', 0.30); P.spot(28.5, -65.9, 3.6, 0.8, '#d6e6f2'); P.wall('x', -67.84, 28.5, 2.2, 5.2, 2.3, 1, 1.0, '#d6e6f2');
    // what was being loaded when they left
    w.solid('forklift', 24.32, 0, -63.42, Math.PI + 0.02, { tint: '#cbbfa6' }, true);      // forks under the load, half way through the job; the way along the containers is free
    w.solid('pallet', 24.3, 0, -65.2, 0.05, {}, true); w.solid('load_wrap', 24.3, 0.15, -65.2, 0.05, {}, true); w.solid('platscale', 30.95, 0, -64.35, Math.PI / 2, { dye: 1, tint: '#8f8a78' }, true); }
  // クレーン下: on the leg one walks past
  overDoor(w, 20.6, 3.05, -3.5, 0, 1, 9, 15);
  // 船揚場: the shipwright's shed; a davit on the edge of the quay, tubs beside the planks
  hang(-108.8, 2.70, 48.5, 3.58); L.spot(-108.6, 2.55, 48.5, 19, 19);
  { const x = -96.5, z = 29.6, y = '#77683c', d = '#4b3f36'; K.rod([x, 0, z], [x, 0.10, z], 0.30, 0.30, d, { seg: 12 }); K.rod([x, 0.10, z], [x, 3.3, z], 0.105, 0.09, (h) => (h < 0.7 ? '#5a4130' : y), { seg: 12, rings: 5 }); const Q = (t) => [x + 2.2 * (1 - Math.cos(t * 1.571)), 3.28 + 1.15 * Math.sin(t * 1.571), z - 0.5 * t];
    for (let i = 0; i < 9; i++) K.rod(Q(i / 9), Q((i + 1.06) / 9), 0.09 - 0.004 * i, 0.086 - 0.004 * i, y, { seg: 10 }); const e = Q(1); K.rod(e, [e[0], 1.9, e[2]], 0.012, 0.012, '#2a2c2c', { seg: 5 }); K.rod([e[0], 2.02, e[2]], [e[0], 1.72, e[2]], 0.08, 0.06, d, { seg: 8 });
    K.rod([x - 0.34, 1.15, z], [x - 0.14, 1.15, z], 0.17, 0.17, d, { seg: 12 }); K.rod([x - 0.34, 1.15, z], [x - 0.42, 1.42, z + 0.12], 0.018, 0.018, d, { seg: 6 }); K.rod([x - 0.24, 1.30, z], Q(0.5), 0.010, 0.010, '#2a2c2c', { seg: 5 }); w.C(x, 0, z, 0.5, 3.4, 0.5, 'metal', { visible: false }); }
  for (const [x, z, y, c] of [[-104.0, 20.9, 0, '#3f5a70']]) { w.C(x, y, z, 1.6, 0.95, 1.1, 'paint', { visible: false }); tub(w, x, z, 1.6, 1.1, 0.95, c, y); }
  // 海岸道路の西口: breakers in a row on the edge of the quay, waiting to be set; along the kerb what the last storm left
  for (const [x, z, a] of [[-93.2, 8.35, 0.3], [-91.0, 8.5, 1.5], [-84.6, 8.4, 2.5], [-82.4, 8.5, 0.9], [-80.2, 8.35, 1.9]]) tetra(w, K, x, z, a, { col: ['#b8b9ad', '#a9aaa0', '#c0c0b4'][Math.floor(w.hash(x, z) * 3)] });
  tetra(w, K, -95.4, -25.4, 2.1, { col: '#b8b9ad' });      // one was set down here already; the way past it is free on both sides
  driftwood(w, K, -87.9, -30.9, 0.16 + Math.PI, 4.6, 0.19, { stubs: [[0.44, 0.9, 0.46], [0.71, -0.8, 0.24]] }); driftwood(w, K, -83.0, -32.6, -0.30, 2.3, 0.085, { root: false, bend: 0.07 });
  wrack(w, K, [[-93.6, -28.6, 7, 0.4], [-91.9, -29.3, 12, 0.6], [-90.4, -29.5, 8, 0.45], [-88.6, -29.7, 14, 0.7], [-86.6, -30.3, 9, 0.5], [-85.2, -30.6, 13, 0.6], [-83.0, -30.9, 8, 0.45], [-81.4, -31.6, 10, 0.55]]); floats(w, [[-91.2, 0.10, -29.25], [-84.6, 0.10, -30.35], [-84.3, 0.10, -30.5]], '#8c5a2a', 0.10);
  hang(-67.6, 3.0, -4.5, 5.48, 0.3, 'tlampD'); L.day(-67.6, 2.85, -4.5, 9, 9);      // the hall behind the back door
}
