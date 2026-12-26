// ============================================================
// GREYZONE — 灰浦港: five more places like 漁協の庭 (src/maps/near-yards.js): 魚市場 · 第二冷蔵庫 · クレーン下の岸壁 · 船揚場 · 海岸道路の西口.
// One lamp in or over each door, one or two shapes taller than a man beside the way. The water they shine on: w.damp in src/maps/harbor.js.
//   quayWork(w, K)   while the map is built      Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { townLights } from './town-models.js';
import { overDoor } from './near-yards.js';
import { tub } from './harbor-work.js';

const NC = { collide: false };
const sea = (base) => (y) => (y < 0.22 ? '#39402f' : y < 0.46 ? '#5b6150' : y < 0.62 ? '#7c7d72' : base);      // weed, the wet band, the salt line, dry

/** Wave breaker of four blunt legs, 2 m high, standing on three of them (or on its fellows, at height y). The box it leaves is what one runs into. */
function tetra(w, K, x, z, a, { y = 0, tip = 0, col = '#c4c4b8' } = {}) {
  const L = 1.3, r1 = 0.32, c = [x, y + L / 3 + r1 * 0.943, z], R = new THREE.Euler(tip, a, tip * 0.6, 'YXZ'), v = new THREE.Vector3();
  for (const d of [[0, 1, 0], [0.943, -1 / 3, 0], [-0.4715, -1 / 3, 0.8165], [-0.4715, -1 / 3, -0.8165]]) { v.set(...d).applyEuler(R); const P = (t) => [c[0] + v.x * t, c[1] + v.y * t, c[2] + v.z * t], o = { seg: 16, mat: 'wall' }, k = y ? col : sea(col); K.rod(c, P(L - 0.07), 0.50, r1 + 0.01, k, { ...o, rings: 9 }); K.rod(P(L - 0.07), P(L), r1 + 0.01, r1 - 0.06, k, o); }
  w.C(x, y, z, 1.7, 0.75, 1.7, 'concrete', { visible: false }); w.C(x, y + 0.75, z, 0.85, 1.25, 0.85, 'concrete', { visible: false });
}
/** Log from a raft: straight, sawn off at both ends, grey. Lies on the ground. */
function log(w, K, x, z, a, len, r) {
  const u = [Math.cos(a), Math.sin(a)], P = (t) => [x + u[0] * len * t, r, z + u[1] * len * t]; K.rod(P(-0.5), P(0.5), r, r * 0.86, '#a39c90', { seg: 12, mat: 'wall', rings: 3 }); for (const [t, k, s] of [[-0.5, 1, -1], [0.5, 0.86, 1]]) { const e = P(t); K.rod(e, [e[0] + s * u[0] * 0.006, e[1], e[2] + s * u[1] * 0.006], r * k * 0.9, r * k * 0.9, '#d8c8a6', { seg: 12 }); }
  for (const t of [-0.34, 0, 0.34]) w.C(x + u[0] * len * t, 0, z + u[1] * len * t, 0.4, r * 2, 0.4, 'wood', { visible: false, noNav: true });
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
  for (const [x, z, y, c] of [[-104.0, 20.9, 0, '#3f5a70']]) { w.C(x, y, z, 1.6, 0.95, 1.1, 'paint', { visible: false }); tub(w, x, z, 1.6, 1.1, 0.95, c, y); }
  // 海岸道路の西口: breakers in a row on the edge of the quay, waiting to be set; along the kerb what the last storm left
  for (const [x, z, a] of [[-93.2, 8.35, 0.3], [-91.0, 8.5, 1.5], [-84.6, 8.4, 2.5], [-82.4, 8.5, 0.9], [-80.2, 8.35, 1.9]]) tetra(w, K, x, z, a, { col: ['#b8b9ad', '#a9aaa0', '#c0c0b4'][Math.floor(w.hash(x, z) * 3)] });
  log(w, K, -88.6, -30.7, 0.10, 4.4, 0.17); log(w, K, -88.2, -30.2, -0.06, 3.1, 0.13); log(w, K, -86.6, -31.3, 0.42, 2.3, 0.11);
  hang(-67.6, 3.0, -4.5, 5.48, 0.3, 'tlampD'); L.day(-67.6, 2.85, -4.5, 9, 9);      // the hall behind the back door
}
