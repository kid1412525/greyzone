// ============================================================
// GREYZONE — four yards one stands in: 車庫前 (旧第七物流区画), 本館正面 (北方研究施設), 北の路地 (霧ヶ崎旧市街), 漁協の庭 (灰浦港).
// Each has three things: one lamp that burns inside or over its door, a ground with a height or a sheen of its own, and one big shape beside the way.
//   …Work(w)   while the map is built (lamps, big shapes: they stand in the way like everything else)      …Snow / …Ash(w)   w.settle
// Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lightVolumeShader, fewLights } from '../light-volume.js';
import { propBox } from '../prop-models.js';
import { blanket, blanketH, clods, Field } from './blanket.js';
import { netWall, netHeap, tub, floats } from './harbor-work.js';
import { townLights, into } from './town-models.js';
import { cartons } from './cartons.js';
import { pools } from './pools.js';

const NC = { collide: false }, H = Math.PI / 2;
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const rim = (x, z, R, e) => sm(0, e, Math.min(x - R[0], z - R[1], R[2] - x, R[3] - z));

/** Hooded lamp on an arm over a door: burns by day, too. */
export function overDoor(w, x, y, z, nx, nz, p, r) {
  const L = townLights(w), X = x + nx * 0.48, Z = z + nz * 0.48; w.B(Math.min(x, X) - 0.02, y + 0.10, Math.min(z, Z) - 0.02, Math.max(x, X) + 0.02, y + 0.14, Math.max(z, Z) + 0.02, 'paint', { ...NC, color: '#3c4143' });
  w.B(X - 0.19, y, Z - 0.19, X + 0.19, y + 0.10, Z + 0.19, 'paint', { ...NC, color: '#43484a' }); w.B(X - 0.10, y - 0.07, Z - 0.10, X + 0.10, y, Z + 0.10, 'tlamp', NC); L.spot(X, y - 0.16, Z, p, r, false); L.halo(X, y - 0.05, Z, 2.2, '#ffcf8c', 1.5);
}

/** A battery lantern somebody left standing: base, glowing glass, cap with a handle. */
export function lantern(w, x, y, z, p, r) {
  if (!w.props.on) return; for (const [a, b, h, m, o] of [[0.055, 0, 0.05, 'paint', { ...NC, color: '#3e4a3c' }], [0.040, 0.05, 0.16, 'tlamp', NC], [0.055, 0.16, 0.20, 'paint', { ...NC, color: '#3e4a3c' }]]) w.B(x - a, y + b, z - a, x + a, y + h, z + a, m, o);
  for (const s of [-1, 1]) w.B(x + s * 0.05 - 0.004, y + 0.20, z - 0.004, x + s * 0.05 + 0.004, y + 0.27, z + 0.004, 'paint', { ...NC, color: '#2a2c2c' }); w.B(x - 0.054, y + 0.265, z - 0.004, x + 0.054, y + 0.275, z + 0.004, 'paint', { ...NC, color: '#2a2c2c' });
  const L = townLights(w); L.spot(x, y + 0.45, z, p, r); L.halo(x, y + 0.11, z, 1.1, '#ffcf8c', 1.2);
}
/** Light that was brought here: a generator (at g: x, y, z, yaw), its cord along the ground, a lamp on a tripod (the model stands at l already) that shines towards (to). */
export function power(w, g, l, to) {
  if (!w.props.on || !w.props.has('generator')) return; w.solid('generator', g[0], g[1], g[2], g[3], { dye: 1, tint: [2.5, 1.45, 0.62] }, true); (w.gens ||= []).push(g); (w.cords ||= []).push([g, l]);
  const d = Math.hypot(to[0] - l[0], to[1] - l[2]) || 1, L = townLights(w), X = l[0] + (to[0] - l[0]) / d * 0.5, Z = l[2] + (to[1] - l[2]) / d * 0.5; L.spot(X, l[1] + 1.55, Z, 13, 16); L.halo(X, l[1] + 1.6, Z, 1.8, '#ffe2b4', 1.6);
}

/** What is painted on it: a red tank, light panels with louvres. In plain black it fell apart into loose dark plates as soon as snow or ash lay on its top. */
function housing(w) {
  const L = [], c = new THREE.Color(), B = propBox('generator'), W = B.max.x - B.min.x, D = B.max.z - B.min.z, T = B.max.y, cx = (B.min.x + B.max.x) / 2, cz = (B.min.z + B.max.z) / 2;
  for (const [x, y, z, yaw] of w.gens || []) {
    const M = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z), box = (a, h, d, r, X, Y, Z, col) => { const g = new RoundedBoxGeometry(a, h, d, 3, r); g.translate(X, Y, Z).applyMatrix4(M); c.set(col); const n = g.attributes.position.count, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); L.push(g.toNonIndexed()); };
    box(W * 0.80, T * 0.34, D * 0.84, 0.05, cx, T * 0.87, cz, '#5e2618'); box(W * 0.82, 0.016, D * 0.86, 0.007, cx, T * 0.80, cz, '#461d13'); box(0.085, 0.035, 0.085, 0.016, cx - W * 0.16, T * 1.04 + 0.014, cz, '#26282a');
    for (const s of [-1, 1]) { box(W * 0.62, T * 0.40, 0.03, 0.012, cx, T * 0.42, cz + s * (D * 0.46), '#8d8877'); for (let i = 0; i < 5; i++) box(W * 0.24, 0.010, 0.012, 0.004, cx + W * 0.15, T * (0.30 + i * 0.055), cz + s * (D * 0.46 + 0.014), '#2c2d2c'); box(W * 0.16, 0.07, 0.012, 0.004, cx - W * 0.18, T * 0.46, cz + s * (D * 0.46 + 0.013), '#a8953c'); }
  }
  if (!L.length) return; const mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58 }); mt.onBeforeCompile = (sh) => { lightVolumeShader(sh); fewLights(sh); }; mt.customProgramCacheKey = () => 'housing'; const m = new THREE.Mesh(mergeGeometries(L), mt); m.name = 'housing'; m.castShadow = m.receiveShadow = true; w.objects.add(m); w.gens = null;
}
/** … the cord, once it is known what lies on the ground: from the socket down, in a loose bow over snow or ash, up a leg of the tripod. */
export function cords(w) {
  if (!w.cords?.length) return; const L = [];
  for (const [g, l] of w.cords) { const P = [], y = (x, z) => w.traces.ground(x, z) + blanketH(w.blankets || [], x, z) + 0.014, dx = l[0] - g[0], dz = l[2] - g[2], d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, s0 = 0.36; P.push(new THREE.Vector3(g[0] + ux * s0, g[1] + 0.30, g[2] + uz * s0));
    for (let i = 0; i <= 12; i++) { const t = i / 12, k = s0 + 0.16 + (d - s0 - 0.26) * t, o = 0.34 * Math.sin(t * Math.PI) + 0.10 * Math.sin(t * 9.4), x = g[0] + ux * k - uz * o, z = g[2] + uz * k + ux * o; P.push(new THREE.Vector3(x, y(x, z), z)); } P.push(new THREE.Vector3(l[0] - ux * 0.03, l[1] + 0.55, l[2] - uz * 0.03), new THREE.Vector3(l[0], l[1] + 1.30, l[2])); L.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, 'centripetal'), 44, 0.011, 5)); }
  const m = new THREE.Mesh(mergeGeometries(L), new THREE.MeshStandardMaterial({ color: '#b5501c', roughness: 0.7 })); m.name = 'cords'; m.castShadow = false; m.receiveShadow = true; w.objects.add(m); w.cords = null; housing(w);
}

// ---------------------------------------------------------------- 車庫前
export const SHAKO = [93.5, 26.72, 129.3, 39.2];
export function shakoWork(w) {
  if (!w.props.on) return; townLights(w).spot(104.75, 2.48, 23.4, 11, 13);      // the ceiling lamp that hangs there, burning by day
  // what was still to go on the pickup: two loads side by side, in line with its tail
  w.solid('pallet', 111.95, 0, 33.35, 0, {}, true); cartons(w, [{ x: 111.95, z: 33.35, y: 0.15, nx: 2, ny: 3, nz: 2, seed: 2, gone: 1 }]); w.fit('load_sacks', 1, 113.5, 0, 33.5, 1.2, 1.15, 1.3, 'wood', { color: '#9a8562' });
  w.solid('compressor', 107.42, 0.04, 24.0, 0, {}, true); w.solid('gascyl', 107.5, 0.04, 22.6, 0.3, {}, true);
  const P = pools(w); P.door(104.75, 26.55, 0, 1, 2.5, 5.2, 1.6, '#ffc488', 0.30); P.spot(104.6, 24.4, 2.2, 0.7, '#ffc88c'); P.wall('x', 26.52, 101.75, 1.4, 0.9, 1.7, 1, 0.8, '#ffbe78'); P.wall('x', 26.52, 107.75, 1.4, 0.9, 1.7, 1, 0.8, '#ffbe78');
}
export function shakoAsh(w) {
  if (!w.props.on) return; const R = SHAKO, F = new Field(w), doors = [0, 1, 2, 3].map((i) => 98.15 + i * 6.6);
  F.wheels([[104.75, 24], [104.75, 28.6], [105.8, 32.8], [109.4, 36.2], [120, 37.0], [131, 37.0]], { gauge: 1.45, wd: 0.42, k: 1, ridge: 0.022, bed: 0.002 });
  F.wheels([[92, 37.2], [101, 36.6], [108, 36.9], [118, 37.8], [131, 38.2]], { gauge: 1.6, wd: 0.5, k: 0.95, ridge: 0.016, bed: 0.003 }).wheels([[111.35, 24], [111.3, 29], [109.6, 33.2], [103, 36.0], [92, 36.2]], { gauge: 1.45, wd: 0.4, k: 0.9, ridge: 0.016, bed: 0.003 });
  F.feet([[99, 27.4], [104, 28.6], [111, 28.4], [118, 28.0], [126, 29]], { wd: 0.9, k: 0.85, bed: 0.003 }); F.things(...R);
  const depth = (x, z) => {
    const dw = z - 26.72, dd = Math.min(...doors.map((c) => Math.abs(x - c))), pier = sm(2.2, 2.7, dd), q = F.near(x, z); if (q <= 0) return -0.02;
    let d = 0.040 + 0.055 * (F.n(x, z, 3.6) - 0.46) + 0.020 * (F.n(x, z, 1.0, 1) - 0.5); d -= 0.060 * sm(0.50, 0.74, F.n(x, z, 5.4, 2));
    d += (0.10 + 0.16 * F.n(x, 1.5, 1.7, 3)) * Math.exp(-dw / 0.45) * pier; d -= 0.05 * (1 - sm(0.2, 1.6, dw)) * (1 - pier);
    if (q < 1.3) d += 0.11 * Math.exp(-q / 0.24) * (0.4 + 1.1 * F.n(x, z, 0.6, 8)); d -= 0.10 * (1 - rim(x, z, [R[0], 0, R[2], R[3]], 2.6)); return F.driven(x, z, d);
  };
  blanket(w, { x0: R[0], z0: R[1], x1: R[2], z1: R[3], step: 0.22, kind: 'ash', depth });
}

// ---------------------------------------------------------------- 本館正面
export const HONKAN = [-30, -15.78, 26, 8];
export function honkanWork(w) { if (!w.props.on) return; const L = townLights(w), P = pools(w), g = (x, z) => w.traces.ground?.(x, z) || 0; L.spot(0, 2.7, -14.6, 12, 15); /* the batten under the porch */
  P.door(0, -15.7, 0, 1, 1.6, 7.5, 0.62, '#ffc588', 0.34); P.wall('x', -15.78, 0, 2.3, 4.8, 2.6, 1, 1.3, '#ffc27c'); P.door(-9, -15.7, 0, 1, 1.1, 3.6, 0.25, '#ffcf98', 0.3); P.wall('x', -15.78, -9, 1.6, 1.7, 1.25, 1, 2.0, '#ffc27c');      // somebody left the desk lamp on
  // it ran on its own power at the end: the set stands by the wall, a lamp on a tripod shows the way to the tent
  w.solid('genset', 13.0, g(13.0, -14.4), -14.4, 0, {}, true); w.solid('worklight', -4.9, g(-4.9, -10.2), -10.2, -2.3, {}, true); L.spot(-5.4, g(-4.9, -10.2) + 1.6, -9.8, 3.5, 9); L.halo(-5.1, g(-4.9, -10.2) + 1.62, -10.0, 1.6, '#ffe2b4', 1.5); P.spot(-7.0, -8.7, 3.4, 0.12, '#ffcf94');
  // the guards burned pallets in a drum: cold now, the snow gone round it, what was left to burn beside it
  w.solid('drum', -8.3, g(-8.3, -10.2), -10.2, 0.7, { tint: '#5a3a28' }, true); for (let i = 0; i < 2; i++) w.solid('pallet', -9.9 + 0.05 * i, g(-9.9, -11.2) + 0.15 * i, -11.2 - 0.04 * i, 0.25 + 0.06 * i, {}, true);
}
export function honkanSnow(w) {
  if (!w.props.on) return; const R = HONKAN, F = new Field(w);
  F.wheels([[-1.9, 10], [-1.7, 2], [-0.8, -5], [1.4, -9.2], [6.4, -10.6], [14, -10.2], [28, -10.4]], { gauge: 1.9, wd: 0.55, k: 1, ridge: 0.07, bed: 0.012 }).wheels([[2.2, 10], [2.2, 0], [3.6, -5.4], [9, -7.2], [28, -7.0]], { gauge: 1.8, wd: 0.5, k: 0.85, ridge: 0.04, bed: 0.014, old: 0.3 });
  F.feet([[0, -16], [-0.3, -12], [-2.6, -8.6], [-8, -6.2], [-18, -4.6], [-32, -4]], { wd: 1.5, k: 0.95, bed: 0.055 }).feet([[-1.4, -11], [-3.4, -8.2], [-8.4, -5.9], [-18, -4.4], [-32, -3.8]], { wd: 1.1, k: 0.8, bed: 0.055 }).feet([[0.4, -16], [0.6, -10], [0.2, -2], [0, 9]], { wd: 1.3, k: 0.95, bed: 0.05 }); F.feet([[-6.4, -6.9], [-7.0, -8.6], [-7.2, -10.4], [-8.4, -11.3], [-9.3, -10.0], [-8.4, -9.1], [-7.2, -9.2], [-4.6, -10.6], [-1.8, -11.6]], { wd: 1.0, k: 0.9, bed: 0.03 }).feet([[-1.2, -12.4], [-3.2, -11.6], [-5.4, -9.6], [-7.6, -7.4], [-10.6, -5.6]], { wd: 0.8, k: 0.75, bed: 0.05 }); F.things(...R);
  const depth = (x, z) => {
    const dw = z + 15.78, q = F.near(x, z); if (q <= 0) return -0.02; if (Math.abs(x) < 3.9 && z < -12.2) return F.driven(x, z, 0.05 * F.n(x, z, 0.7, 12) * sm(-14.6, -12.2, z) - 0.012);      // nothing falls under the porch
    let d = 0.15 + 0.045 * (F.n(x, z, 4.6) - 0.42) + 0.012 * (F.n(x, z, 0.9, 1) - 0.5); { const u = x * 0.80 + z * 0.60, v = z * 0.80 - x * 0.60, r = F.n(u, v * 0.30, 0.62, 21) * 0.65 + F.n(u, v * 0.42, 1.5, 22) * 0.55; d += 0.016 * (sm(0.42, 0.66, r) - 0.45); }
    d -= 0.17 * sm(4.6, 2.9, Math.abs(x - 0.2) + 0.7 * (F.n(x, z, 1.1, 30) - 0.5)) * sm(-16, -13, z);                                      // the road was cleared …
    for (const e of [-4.7, 5.0]) d += (0.12 + 0.26 * F.n(z, e, 2.1, 31)) * Math.exp(-(((x - e - 0.5 * (F.n(z, e, 1.4, 32) - 0.5)) / 0.62) ** 2)) * sm(-11.4, -9.6, z) * (e > 0 ? sm(-4.6, -3.2, z) : 1);      // … and the banks stayed
    d += (0.22 + 0.30 * F.n(x, 1.5, 2.3, 3)) * Math.exp(-((dw / (0.7 + 0.6 * F.n(x, 4.5, 3.1, 4))) ** 1.35)) * sm(4.2, 5.4, Math.abs(x));
    if (q < 1.6) d += 0.18 * Math.exp(-q / 0.34) * (0.6 + 0.8 * F.n(x, z, 0.7, 8)); d -= (0.10 + 0.10 * F.n(x, z, 0.9, 51)) * Math.exp(-(((x + 4.4) / 2.6) ** 2 + ((z + 9.4) / 1.9) ** 2)); d -= 0.26 * Math.exp(-(((x + 8.3) ** 2 + (z + 10.2) ** 2) / (1.0 + 0.5 * F.n(x, z, 0.8, 50)))); d -= 0.24 * (1 - rim(x, z, [R[0], -99, R[2], R[3]], 3.4)); return F.driven(x, z, d);
  };
  blanket(w, { x0: R[0], z0: R[1], x1: R[2], z1: R[3], step: 0.25, kind: 'snow', depth });
  const C = [], h = (i, k) => w.hash(i, k, 43); for (let i = 0; i < 70; i++) { const e = i % 2 ? -4.7 : 5.0, x = e + (e > 0 ? -1 : 1) * (0.5 + 0.8 * h(i, 1) ** 1.5), z = (e > 0 ? -3.2 : -9.4) + (e > 0 ? 10 : 16) * h(i, 2); if (F.near(x, z) < 0.2) continue; C.push([x, blanketH(w.blankets, x, z) + w.traces.ground(x, z), z, 0.02 + 0.055 * h(i, 3) ** 2, h(i, 4) < 0.3 ? 0.6 : 0]); } clods(w, 'snow', C);
}

// ---------------------------------------------------------------- 北の路地
export function alleyWork(w) {
  if (!w.props.on) return; overDoor(w, -14.2, 2.70, -84.0, -1, 0, 11, 15);
  // a small truck, loaded for the way out and left
  const x = -24.95, z = -80.6, g = w.traces.ground?.(x, z) || 0; w.solid('keitruck', x, g, z, Math.PI, { tint: '#c9c9bf' }, true); into((...a) => w.props.add(...a), 'load_mix', x, g + 0.655, z + 0.78, H, 1.35, 0.95, 1.25);
}

// ---------------------------------------------------------------- the other five places of the town: one lamp each, inside or over the door
export function townLamps(w) {
  if (!w.props.on) return; const L = townLights(w), hang = (x, y, z, top) => { w.B(x - 0.30, y, z - 0.10, x + 0.30, y + 0.06, z + 0.10, 'tlamp', NC); w.B(x - 0.02, y + 0.06, z - 0.02, x + 0.02, top, z + 0.02, 'paint', { ...NC, color: '#3c4143' }); };
  overDoor(w, -19.2, 2.52, 10.95, 0, -1, 11, 14);                                                   // 大通り: the side door of the cleaner's
  hang(8.5, 2.72, -49.3, 3.38); L.spot(8.5, 2.6, -49.3, 15, 16);                                   // きりや: over the first tables
  hang(-31.4, 2.95, -36.5, 3.58); L.spot(-31.4, 2.8, -36.5, 17, 17);                                // キリマート: over the till
}

// ---------------------------------------------------------------- 漁協の庭
export function coopWork(w) {
  if (!w.props.on) return; overDoor(w, -37.5, 2.30, -61.85, 0, 1, 5.5, 13); netHeap(w, -43.5, -60.75, 1.45, 0.95, 1.05, '#4a3826');
  // the drying frame east of the door: three posts, two rails, nets over them down to the ground
  const z = -58.2, xs = [-35.2, -32.6, -30.0]; for (const x of xs) { w.B(x - 0.05, 0, z - 0.05, x + 0.05, 2.95, z + 0.05, 'wood', { color: '#6f6352' }); for (const s of [-1, 1]) w.B(x - 0.03, 0, z + s * 0.55 - 0.03, x + 0.03, 0.9, z + s * 0.55 + 0.03, 'wood', { ...NC, color: '#6f6352' }); w.B(x - 0.03, 0.82, z - 0.58, x + 0.03, 0.90, z + 0.58, 'wood', { ...NC, color: '#6f6352' }); }
  for (const y of [2.80, 1.75]) w.B(-35.3, y, z - 0.035, -29.9, y + 0.07, z + 0.035, 'wood', { ...NC, color: '#7a6c58' });
  netWall(w, 'x', z + 0.04, -35.1, -32.7, 2.80, 1, { foot: 0.6, y0: 0, col: '#8c5a2a' }); netWall(w, 'x', z + 0.04, -32.5, -30.1, 2.80, 1, { foot: 0.7, y0: 0, col: '#8d8a7c' }); netWall(w, 'x', z - 0.04, -34.6, -30.3, 2.78, -1, { foot: 0.5, y0: 0, col: '#8c5a2a' });
  w.late(() => w.phys.addBox(-35.3, 0, z - 0.5, -29.9, 1.2, z + 0.5, 'wood', { noNav: true, noBullet: true }));
  // tubs waiting for the lorry, beside the crates
  for (const [x, zz, y, c] of [[-35.45, -55.1, 0, '#3f5a70'], [-35.45, -56.35, 0, '#8b7a42']]) { w.C(x, y, zz, 1.6, 0.95, 1.1, 'paint', { visible: false, noNav: true }); tub(w, x, zz, 1.6, 1.1, 0.95, c, y); }
  floats(w, [0, 1, 2, 3, 4].map((i) => [-35.9 + 0.22 * i, 1.04, -56.35 + 0.12 * (i % 2)]), '#8c5a2a', 0.10);
}
