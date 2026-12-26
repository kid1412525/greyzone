// ============================================================
// GREYZONE — 灰浦港: five more places like 漁協の庭 (src/maps/near-yards.js): 魚市場 · 第二冷蔵庫 · クレーン下の岸壁 · 船揚場 · 海岸道路の西口.
// One lamp in or over each door, one or two shapes taller than a man beside the way. The water they shine on: w.damp in src/maps/harbor.js.
//   quayWork(w, K)   while the map is built      Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { townLights } from './town-models.js';
import { overDoor } from './near-yards.js';
import { tub, netHeap, floats } from './harbor-work.js';

const NC = { collide: false };
const sea = (base, wet) => (y) => (y < 0.35 ? wet : base);

/** Wave breaker of four blunt legs, 2 m high, standing on three of them (or on its fellows, at height y). The box it leaves is what one runs into. */
function tetra(w, K, x, z, a, { y = 0, tip = 0, col = '#c4c4b8' } = {}) {
  const L = 1.3, r1 = 0.32, c = [x, y + L / 3 + r1 * 0.943, z], R = new THREE.Euler(tip, a, tip * 0.6, 'YXZ'), v = new THREE.Vector3();
  for (const d of [[0, 1, 0], [0.943, -1 / 3, 0], [-0.4715, -1 / 3, 0.8165], [-0.4715, -1 / 3, -0.8165]]) { v.set(...d).applyEuler(R); const P = (t) => [c[0] + v.x * t, c[1] + v.y * t, c[2] + v.z * t], o = { seg: 16, mat: 'wall' }, k = y ? col : sea(col, '#8a917c'); K.rod(c, P(L - 0.07), 0.50, r1 + 0.01, k, { ...o, rings: 4 }); K.rod(P(L - 0.07), P(L), r1 + 0.01, r1 - 0.06, k, o); }
  w.C(x, y, z, 1.7, 0.75, 1.7, 'concrete', { visible: false }); w.C(x, y + 0.75, z, 0.85, 1.25, 0.85, 'concrete', { visible: false });
}
/** Trunk the sea brought: grey-brown, barkless, never quite straight, a root plate at the thick end, stumps of branches. Lies on the ground. */
function drift(w, K, x, z, a, len, r) {
  const u = [Math.cos(a), Math.sin(a)], h = (i) => w.hash(i, x, z), P = (t, y, s = 0) => [x + u[0] * len * t - u[1] * s, y, z + u[1] * len * t + u[0] * s], C = ['#8a8072', '#867c6e', '#8a8072'], o = { seg: 9, mat: 'wall' };
  const R = (t) => r * (1.12 - 0.62 * (t + 0.5)) * (0.92 + 0.16 * h(Math.round(t * 20))), S = (t) => 0.14 * Math.sin(t * 5 + x) * len / 4, N = 8, Q = (i) => { const t = -0.5 + i / N; return P(t, R(t) * 0.95, S(t)); };
  for (let i = 0; i < N; i++) K.rod(Q(i), Q(i + 1), R(-0.5 + i / N), R(-0.5 + (i + 1) / N), C[i % 3], o);
  for (const [t, y, s, k] of [[-0.10, 0.42, -0.30, 0.36], [0.16, 0.10, 0.55, 0.30], [0.30, 0.30, 0.16, 0.24]]) { const b = Q(Math.round((t + 0.5) * N)), m = P(t + 0.09, b[1] + y * 0.55, S(t) + s * 0.6), e = P(t + 0.14, b[1] + y, S(t) + s); K.rod(b, m, r * k, r * k * 0.7, C[1], o); K.rod(m, e, r * k * 0.7, r * k * 0.3, C[2], o); }
  for (let i = 0; i < 7; i++) { const b = i * 0.9 + 0.2, l = 0.26 + 0.20 * h(i + 40); K.rod(P(-0.47, R(-0.5), S(-0.5)), P(-0.53 - 0.03 * h(i), Math.max(0.03, R(-0.5) + l * Math.sin(b)), S(-0.5) + l * Math.cos(b)), r * 0.5, 0.025, C[i % 3], o); }
  for (const t of [-0.34, 0, 0.34]) w.C(x + u[0] * len * t - u[1] * S(t), 0, z + u[1] * len * t + u[0] * S(t), 0.4, r * 1.6, 0.4, 'wood', { visible: false, noNav: true });
}

export function quayWork(w, K) {
  if (!w.props.on) return; const L = townLights(w);
  const hang = (x, y, z, top, wd = 0.34, m = 'tlamp') => { w.B(x - wd, y, z - 0.10, x + wd, y + 0.06, z + 0.10, m, NC); for (const s of [-1, 1]) w.B(x + s * wd * 0.7 - 0.012, y + 0.06, z - 0.012, x + s * wd * 0.7 + 0.012, top, z + 0.012, 'paint', { ...NC, color: '#3c4143' }); };
  // 魚市場: the light over the first lots is the one that still burns white, one more lets the back wall be seen
  hang(-49.0, 4.10, -2.6, 5.48, 0.6); L.day(-49.0, 3.95, -2.6, 19, 21); hang(-37.0, 4.10, -20.0, 5.48, 0.6, 'tlampD'); L.day(-37.0, 3.95, -20.0, 15, 19);
  // 第二冷蔵庫: behind the strips of the dock door
  hang(28.5, 3.75, -70.2, 5.38, 0.5); L.spot(28.5, 3.05, -69.9, 8, 18);
  // クレーン下: on the leg one walks past
  overDoor(w, 20.6, 3.05, -3.5, 0, 1, 9, 15);
  // 船揚場: the shipwright's shed; a davit on the edge of the quay, tubs beside the planks
  hang(-108.8, 2.70, 48.5, 3.58); L.spot(-108.6, 2.55, 48.5, 19, 19);
  { const x = -96.5, z = 29.6, y = '#77683c', d = '#4b3f36'; K.rod([x, 0, z], [x, 0.10, z], 0.30, 0.30, d, { seg: 12 }); K.rod([x, 0.10, z], [x, 3.3, z], 0.105, 0.09, (h) => (h < 0.7 ? '#5a4130' : y), { seg: 12, rings: 5 }); const Q = (t) => [x + 2.2 * (1 - Math.cos(t * 1.571)), 3.28 + 1.15 * Math.sin(t * 1.571), z - 0.5 * t];
    for (let i = 0; i < 9; i++) K.rod(Q(i / 9), Q((i + 1.06) / 9), 0.09 - 0.004 * i, 0.086 - 0.004 * i, y, { seg: 10 }); const e = Q(1); K.rod(e, [e[0], 1.9, e[2]], 0.012, 0.012, '#2a2c2c', { seg: 5 }); K.rod([e[0], 2.02, e[2]], [e[0], 1.72, e[2]], 0.08, 0.06, d, { seg: 8 });
    K.rod([x - 0.34, 1.15, z], [x - 0.14, 1.15, z], 0.17, 0.17, d, { seg: 12 }); K.rod([x - 0.34, 1.15, z], [x - 0.42, 1.42, z + 0.12], 0.018, 0.018, d, { seg: 6 }); K.rod([x - 0.24, 1.30, z], Q(0.5), 0.010, 0.010, '#2a2c2c', { seg: 5 }); w.C(x, 0, z, 0.5, 3.4, 0.5, 'metal', { visible: false }); }
  for (const [x, z, y, c] of [[-102.05, 24.85, 0, '#3f5a70']]) { w.C(x, y, z, 1.6, 0.95, 1.1, 'paint', { visible: false }); tub(w, x, z, 1.6, 1.1, 0.95, c, y); }
  // 海岸道路の西口: breakers that were never set, what the last storm left along the kerb, a lamp over the back door of the market
  tetra(w, K, -96.7, -27.7, 0.3); tetra(w, K, -95.0, -26.5, 1.5); tetra(w, K, -97.0, -25.7, 2.5, { col: '#b6b8ad' }); tetra(w, K, -96.2, -26.6, -1.19, { y: 0.72, tip: 0.10, col: '#d0d0c4' });
  drift(w, K, -88.8, -30.6, 0.12, 4.6, 0.20); drift(w, K, -84.6, -31.3, -0.35, 3.0, 0.14); netHeap(w, -90.9, -30.4, 0.85, 0.50, 0.34, '#2c2f1e'); netHeap(w, -86.2, -30.7, 1.15, 0.42, 0.26, '#33321f'); floats(w, [[-90.2, 0.10, -29.7], [-87.3, 0.10, -30.0], [-83.2, 0.10, -30.6]], '#8c5a2a', 0.11);
  overDoor(w, -70.15, 2.45, -4.5, -1, 0, 15, 17);
}
