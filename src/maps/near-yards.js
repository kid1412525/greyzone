// ============================================================
// GREYZONE — four yards one stands in: 車庫前 (旧第七物流区画), 本館正面 (北方研究施設), 北の路地 (霧ヶ崎旧市街), 漁協の庭 (灰浦港).
// Each has three things: one lamp that burns inside or over its door, a ground with a height or a sheen of its own, and one big shape beside the way.
//   …Work(w)   while the map is built (lamps, big shapes: they stand in the way like everything else)      …Snow / …Ash(w)   w.settle
// Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lightVolumeShader, fewLights } from '../light-volume.js';
import { propBox } from '../prop-models.js';
import { frontPiers, grit } from './close-work.js';
import { blanket, blanketH, clods, crown, caps, icicles, Field } from './blanket.js';
import { Marks } from './marks.js';
import { lying } from './blanket-yards.js';
import { netWall, netHeap, tub, floats } from './harbor-work.js';
import { townLights, into } from './town-models.js';
import { cartons } from './cartons.js';
import { pools } from './pools.js';
import { footprints } from './footprints.js';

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

/** Cement bags that slid off the load or were thrown down beside it: no two lie the same way, one has burst. */
function sacks(w, x, z) {
  if (w._ghost) return; const c = new THREE.Color(), L = []; [[-0.16, 1.15, -0.30, 0.35, 0.05], [0.22, 1.16, 0.28, -0.55, -0.07], [-0.02, 1.26, 0.02, 1.25, 0.12], [0.86, 0.01, 0.34, 0.9, 0], [0.92, 0.01, -0.36, 2.0, 0], [0.84, 0.13, -0.02, 1.4, 0.16], [-0.25, 0.01, 0.98, 0.25, 0]].forEach(([a, y, b, yaw, tilt], n) => {
    let g = new THREE.BoxGeometry(0.60, 0.13, 0.38, 20, 4, 14); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position, C = new Float32Array(p.count * 3), h = (k) => w.hash(n * 3.7, k, 47), t = 0.55 + 0.25 * h(1); for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getZ(i), q = p.getY(i), e = Math.max(Math.abs(u) / 0.30, Math.abs(v) / 0.19); p.setY(i, 0.065 + q * (1.12 - 0.80 * e ** 5) + (q > 0 ? 0.014 * Math.sin(u * 19 + n * 2.1) * Math.cos(v * 15 + n) : 0)); p.setX(i, u * (1 + 0.04 * Math.sin(v * 21 + n))); p.setZ(i, v * (1 + 0.07 * Math.sin(u * 13 + n * 1.7)));
      c.set(Math.abs(u) > 0.235 ? '#6e2d28' : Math.abs(v) < 0.05 && Math.abs(u) < 0.15 && q > 0.03 ? '#4a4840' : '#857b68').multiplyScalar(t * (q < -0.02 ? 0.62 : 1)); C.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, yaw, tilt * 0.6)).setPosition(x + a, y, z + b)); L.push(g.index ? g.toNonIndexed() : g); });
  const mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }); mt.onBeforeCompile = (sh) => { lightVolumeShader(sh); fewLights(sh); }; mt.customProgramCacheKey = () => 'sacks'; const m = new THREE.Mesh(mergeGeometries(L), mt); m.name = 'sacks'; m.castShadow = m.receiveShadow = true; w.objects.add(m);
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
  for (const [g, l, thick] of w.cords) { const P = [], y = (x, z) => w.traces.ground(x, z) + blanketH(w.blankets || [], x, z) + (thick ? thick * 0.55 : 0.014), dx = l[0] - g[0], dz = l[2] - g[2], d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, s0 = 0.36; P.push(new THREE.Vector3(g[0] + ux * s0, g[1] + 0.30, g[2] + uz * s0));
    for (let i = 0; i <= 12; i++) { const t = i / 12, k = s0 + 0.16 + (d - s0 - 0.26) * t, o = thick ? -1.15 * Math.sin(t * Math.PI) ** 1.3 + 0.14 * Math.sin(t * 11) : 0.34 * Math.sin(t * Math.PI) + 0.10 * Math.sin(t * 9.4), x = g[0] + ux * k - uz * o, z = g[2] + uz * k + ux * o; P.push(new THREE.Vector3(x, y(x, z), z)); } if (thick) for (let i = 0; i < 16; i++) { const a = Math.atan2(-uz, -ux) + i * 0.86, q = 0.36 - 0.006 * i, x = l[0] - uz * 0.72 + Math.cos(a) * q, z = l[2] + ux * 0.72 + Math.sin(a) * q; P.push(new THREE.Vector3(x, y(x, z) + 0.006 * i, z)); } P.push(new THREE.Vector3(l[0] - ux * 0.03, l[1] + 0.55, l[2] - uz * 0.03), new THREE.Vector3(l[0], l[1] + 1.30, l[2])); L.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, 'centripetal'), thick ? 110 : 44, thick || 0.011, thick ? 7 : 5)); const n = L.at(-1).attributes.position.count, C = new THREE.Color(thick ? '#141516' : '#b5501c'); L.at(-1).setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [C.r, C.g, C.b][i % 3]), 3)); }
  const m = new THREE.Mesh(mergeGeometries(L), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })); m.name = 'cords'; m.castShadow = false; m.receiveShadow = true; w.objects.add(m); w.cords = null; housing(w);
}

// ---------------------------------------------------------------- 車庫前
export const SHAKO = [93.5, 26.72, 129.3, 39.2];
export function shakoWork(w) {
  if (!w.props.on) return; townLights(w).spot(104.75, 2.48, 23.4, 11, 13);      // the ceiling lamp that hangs there, burning by day
  // what was still to go on the pickup: two loads side by side, in line with its tail
  w.solid('pallet', 111.95, 0, 33.35, 0, {}, true); cartons(w, [{ x: 111.95, z: 33.35, y: 0.15, nx: 2, ny: 3, nz: 2, seed: 2, gone: 1, crush: 1 }]); w.fit('load_sacks', 1, 113.5, 0, 33.5, 1.2, 1.15, 1.3, 'wood', { color: '#9a8562' }); sacks(w, 113.5, 33.5);
  w.solid('compressor', 107.42, 0.04, 24.0, 0, {}, true); w.solid('gascyl', 107.5, 0.04, 22.6, 0.3, {}, true);
  const P = pools(w); P.door(104.75, 26.55, 0, 1, 2.5, 5.6, 1.9, '#ffc488', 3.1, 0.36); P.spot(104.6, 24.4, 2.2, 0.7, '#ffc88c', 0.6);
  w.solid('suitcase_b', 112.35, -0.03, 30.45, 0.55, { tint: '#8a6a58' }, true);      // it fell open behind the pickup, and nobody came back for it: half under by now
  // after dark: the lamp on the pier between the two last bays
  const L = townLights(w); L.wall(114.70, 3.25, 26.66, 0, 1, 5.5, 17); P.wall('x', 26.66, 114.7, 2.3, 4.2, 2.3, 1, 1.1, '#ffcf9a', 0.02, 0); P.spot(114.4, 30.2, 7.0, 1.3, '#ffd3a2', 0);
}
export function shakoAsh(w) {
  if (!w.props.on) return; const R = SHAKO, F = new Field(w), doors = [0, 1, 2, 3].map((i) => 98.15 + i * 6.6);
  F.wheels([[104.75, 24], [104.75, 28.6], [105.8, 32.8], [109.4, 36.2], [120, 37.0], [131, 37.0]], { gauge: 1.45, wd: 0.42, k: 1, ridge: 0.022, bed: 0.002 });
  F.wheels([[92, 37.2], [101, 36.6], [108, 36.9], [118, 37.8], [131, 38.2]], { gauge: 1.6, wd: 0.5, k: 0.95, ridge: 0.016, bed: 0.003 }).wheels([[111.35, 24], [111.3, 29], [109.6, 33.2], [103, 36.0], [92, 36.2]], { gauge: 1.45, wd: 0.4, k: 0.9, ridge: 0.016, bed: 0.003 });
  F.feet([[99, 27.4], [104, 28.6], [111, 28.4], [118, 28.0], [126, 29]], { wd: 0.9, k: 0.85, bed: 0.003 }); F.things(...R); F.boxes = F.boxes.filter((q) => !(112.35 > q.x0 && 112.35 < q.x1 && 30.45 > q.z0 && 30.45 < q.z1));      // the case lies in it
  // banks of its own between the tracks: a long gentle side to the wind, a steep one away from it, a crest one can follow with the eye. [middle x, z, half length, half width, height, turned]
  const BANKS = [[101.5, 27.55, 1.5, 0.55, 0.26, 0], [114.7, 27.5, 1.7, 0.55, 0.28, 0], [121.3, 27.55, 1.8, 0.6, 0.30, 0], [126.4, 28.1, 2.4, 0.9, 0.34, 0.1], [113.0, 34.9, 1.5, 0.45, 0.16, 0.05]];      // in the corners and against the piers, nowhere in the open: there the wheels and the wind keep the asphalt bare
  const banks = (x, z) => { let h = 0, dark = 0; for (const [cx, cz, a, b, k, r] of BANKS) { const dx = x - cx, dz = z - cz, c = Math.cos(r), s = Math.sin(r), u = (dx * c + dz * s) / a, v = (dz * c - dx * s) / b + 0.45 * u * u + 0.5 * (F.n(x, z, 1.5, 40) - 0.5); if (Math.abs(u) > 1.05 || Math.abs(v) > 2) continue; const e = 1 - u * u, p = v < 0 ? sm(-1.35, 0.05, v) : 1 - sm(0.0, 0.42, v); if (e > 0) { const q = k * p * e ** 0.7 * (0.75 + 0.5 * F.n(x, z, 0.9, 41)); if (q > h) { h = q; dark = v > 0 ? e * sm(0.0, 0.12, v) * 0.75 : 0; } } } return [h * sm(0.05, 0.5, F.near(x, z)), dark]; };
  const depth = (x, z) => {
    const dw = z - 26.72, dd = Math.min(...doors.map((c) => Math.abs(x - c))), pier = sm(2.2, 2.7, dd), q = F.near(x, z); if (q <= 0) return -0.02;
    let d = -0.052 + 0.016 * (F.n(x, z, 1.0, 1) - 0.5) + 0.060 * sm(0.50, 0.86, F.n(x * 0.30 + z * 0.1, z * 1.25, 1.5, 2) * 0.72 + F.n(x, z, 4.4, 5) * 0.34);
    d += (0.22 + 0.26 * F.n(x, 1.5, 1.7, 3)) * Math.exp(-((Math.max(0, dw) / (0.46 + 0.5 * F.n(x, 4.5, 2.6, 4))) ** 1.3)) * pier; d -= 0.05 * (1 - sm(0.2, 1.6, dw)) * (1 - pier);
    if (q < 1.6) { const p = F.near(x - 0.45, z - 0.35), lee = sm(0.10, -0.45, p - q); d += 0.24 * Math.exp(-q / 0.42) * lee * (0.5 + 0.9 * F.n(x, z, 0.6, 8)) - 0.05 * Math.exp(-q / 0.25) * (1 - lee); }      // the wind came from the corner of the sheds: a tail behind everything, swept bare in front
    d -= 0.10 * (1 - rim(x, z, [R[0], 0, R[2], R[3]], 2.6)); const o = F.driven(x, z, d); o[0] -= 0.40 * Math.exp(-(((x - 107.92) / 0.62) ** 4 + ((z - 27.35) / 0.55) ** 4));      // the tyres stand on the ground, not on a white plate
    { const [h, dark] = banks(x, z); o[0] += h; if (h > 0.03) o[1] = Math.max(o[1] * (1 - 0.8 * sm(0.03, 0.10, h)), dark); const r = Math.hypot(x - 112.45, z - 30.65) + 0.35 * (F.n(x, z, 0.5, 44) - 0.5); o[0] = Math.max(o[0], 0.125 * sm(1.35, 0.25, r) - 0.004); } return o;
  };
  blanket(w, { x0: R[0], z0: R[1], x1: R[2], z1: R[3], step: 0.17, kind: 'ash', depth });
  // lumps on the heaps and off them, stones and grit along the foot, a dark line where they meet the asphalt
  { const H = [...BANKS.map(([x, z, a, b]) => [x, z, a, b]), [112.45, 30.65, 1.15, 1.0]], C = [], M = new Marks(w), h = (i, k) => w.hash(i, k, 101); H.forEach(([x, z, a, b], r) => { for (let i = 0; i < 64; i++) { const t = h(i + r * 70, 1) * 6.283, d = 1.3 * h(i + r * 70, 2) ** 0.7, X = x + Math.cos(t) * d * a, Z = z + Math.sin(t) * d * b * 1.2; if (Z < 26.95) continue; C.push([X, Math.max(0, blanketH(w.blankets, X, Z)) + (w.traces.ground?.(X, Z) || 0), Z, 0.010 + 0.050 * h(i + r * 70, 3) ** 2.6, h(i, 4) < 0.4 ? 0.6 : 0]); } for (let i = 0; i < 7; i++) { const u = (i - 3) / 3.2; M.blob(x + u * a, 0.014, z + b * (0.62 + 0.25 * (1 - u * u)), a * 0.26, 0.10, 0, 0.09, { rag: 0.4 }); } }); clods(w, 'ash', C); grit(w, H.map(([x, z, a, b]) => [x, z, a * 1.05, b * 1.25, 110])); M.done(); }
  // blown in through the open bays: thick over the sill, then tongues along the floor
  for (const i of [0, 1, 2]) { const x0 = 95.25 + 6.6 * i, x1 = x0 + 5.8, G = new Field(w); G.things(x0, 21, x1, 26.7); blanket(w, { x0, z0: 21.6, x1, z1: 26.72, step: 0.13, kind: 'ash', depth: (x, z) => { const v = 26.5 - z, mid = Math.abs(x - x0 - 2.9), q = G.near(x, z); if (q <= 0.02) return -0.02;
    const lane = G.n(x + 0.22 * v, z * 0.22, 0.42, 21 + i) * 0.65 + G.n(x + 0.3 * v, z * 0.3, 1.1, 22 + i) * 0.6; let d = -0.010 + 0.055 * Math.exp(-Math.max(0, v) / 0.55) + 0.070 * sm(0.54, 0.84, lane) * Math.exp(-Math.max(0, v) / 1.9) + 0.030 * Math.exp(-q / 0.16) * Math.exp(-Math.max(0, v) / 1.7); d -= 0.05 * sm(2.3, 2.75, mid) * sm(0.1, 0.6, v); d *= i ? 1 : 0.8; return (Math.min(x - x0, x1 - x) < 0.05 || z < 21.8) ? -0.02 : d; } }); }
  // … and on everything that looks up: thick in the open, a film on the car and the shelves inside
  const rolling = (m) => /^(car|pickup|van)/.test(m);
  crown(w, 'ash', lying(w, R, /^(pickup|car|van|load_|pallet|drum|toolcart|suitcase|tyre|dumpster)/), { h: (m) => (rolling(m) ? 0.045 : /load_|toolcart|pallet/.test(m) ? 0.065 : 0.030), drop: (m) => (rolling(m) ? 1.05 : /load_/.test(m) ? 0.34 : 0.16) });
  crown(w, 'ash', lying(w, [95, 18, 121, 26.6], /^(car|drum|compressor|tarpheap)/), { h: 0.013, drop: (m) => (rolling(m) ? 0.85 : 0.12) });
  caps(w, 'ash', [0, 1, 2, 3].flatMap((i) => [[1.36, 0.016], [1.96, 0.020]].map(([y, h]) => [95.21 + 6.6 * i, 21.02, 95.59 + 6.6 * i, 25.48, y, h])));
  closedNotice(w, 108.04, 1.78);
}
/** The order that closed the yard, pasted on the pier between two bays. */
function closedNotice(w, x, y) {
  const hit = w.phys.raycast(x, y, 28, 0, 0, -1, 2.5); if (!hit) return; const z = 28 - hit.t + 0.006, c = document.createElement('canvas'); c.width = 512; c.height = 724; const g = c.getContext('2d'), F = '"Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif', t = (s, X, Y, px, wt = 600, col = '#24221e') => { g.font = `${wt} ${px}px ${F}`; g.fillStyle = col; g.fillText(s, X, Y); }; g.textBaseline = 'middle';
  g.fillStyle = '#cfc8b2'; g.fillRect(0, 0, 512, 724); g.fillStyle = '#8f2a1e'; g.fillRect(24, 24, 464, 132); g.textAlign = 'center'; t('封 鎖', 256, 92, 96, 800, '#e6dfcb'); t('告 示', 256, 200, 44); g.textAlign = 'left';
  ['降灰の濃度が基準を超えたため、', '本日十八時をもって車庫前の', '区画を封鎖する。'].forEach((s, i) => t(s, 44, 264 + i * 42, 29)); ['一、許可のない立入りを禁ずる', '一、車両は鍵を付けたまま残すこと', '一、手荷物は一人一つまで', '一、避難は北検問所へ'].forEach((s, i) => t(s, 44, 416 + i * 44, 26, 500)); t('第七物流区画 管理棟', 196, 632, 27); g.strokeStyle = 'rgba(150,34,24,.72)'; g.lineWidth = 5; g.strokeRect(410, 654, 48, 48); t('管', 419, 679, 30, 700, 'rgba(150,34,24,.72)');
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${i % 3 ? '96,82,56' : '60,58,52'},${0.03 + 0.07 * w.hash(i, 3)})`; g.beginPath(); g.ellipse(w.hash(i, 1) * 512, w.hash(i, 2) * 724, 8 + 60 * w.hash(i, 4), 6 + 40 * w.hash(i, 5), i, 0, 7); g.fill(); } for (let i = 0; i < 26; i++) { const X = w.hash(i, 6) * 512, l = 120 + 500 * w.hash(i, 7), e = g.createLinearGradient(0, 0, 0, l); e.addColorStop(0, 'rgba(66,62,54,.22)'); e.addColorStop(1, 'rgba(66,62,54,0)'); g.fillStyle = e; g.fillRect(X, 0, 2 + 10 * w.hash(i, 8), l); }
  { const e = g.createLinearGradient(60, 0, 470, 724); e.addColorStop(0, 'rgba(226,212,172,.62)'); e.addColorStop(0.55, 'rgba(214,196,150,.42)'); e.addColorStop(1, 'rgba(190,166,118,.26)'); g.fillStyle = e; g.fillRect(0, 0, 512, 724); for (const [y, k] of [[241, 0.20], [482, 0.24]]) { g.fillStyle = `rgba(92,74,44,${k})`; g.fillRect(0, y, 512, 3); g.fillStyle = 'rgba(244,236,212,.25)'; g.fillRect(0, y + 3, 512, 4); } const d = g.createLinearGradient(0, 560, 0, 724); d.addColorStop(0, 'rgba(92,84,70,0)'); d.addColorStop(1, 'rgba(92,84,70,.5)'); g.fillStyle = d; g.fillRect(0, 560, 512, 164); }      // the sun took the red first, then the black; it had been folded
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(512, 724); g.lineTo(512, 610); g.lineTo(486, 640); g.lineTo(470, 676); g.lineTo(428, 700); g.lineTo(410, 724); g.fill();      // a corner gone
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; const G = new THREE.PlaneGeometry(0.50, 0.707, 4, 6), p = G.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / 0.5, b = p.getY(i) / 0.707; p.setZ(i, 0.018 * Math.max(0, -a - b - 0.35) ** 2 * 4 + 0.003 * Math.sin(b * 9 + a * 4)); } G.computeVertexNormals();
  const o = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ map: m, roughness: 0.93, alphaTest: 0.5, side: THREE.DoubleSide })); o.position.set(x, y, z + 0.003); o.rotation.z = -0.018; o.receiveShadow = true; o.name = 'closed notice'; w.objects.add(o);
}

// ---------------------------------------------------------------- 本館正面
export const HONKAN = [-30, -15.78, 26, 8];
/** 画質「低」 and phones have no models: what stands in the way there is a few plain boxes, so the cover is the same for everybody. [x0, y0, z0, x1, y1, z1, colour] round (x, y, z) */
export function plain(w, x, y, z, B) { for (const [a, b, c, d, e, f, color] of B) w.B(x + a, y + b, z + c, x + d, y + e, z + f, 'paint', { color, noNav: true }); }
export function honkanWork(w) { if (!w.props.on) { plain(w, 13.0, w.traces.ground?.(13.0, -14.4) || 0, -14.4, [[-1.45, 0, -0.50, 1.45, 0.20, 0.50, '#2c2f2e'], [-1.35, 0.20, -0.42, 0.75, 1.10, 0.42, '#4d5b47'], [0.80, 0.20, -0.46, 1.10, 1.45, 0.46, '#4d5b47'], [-0.45, 1.10, -0.25, 0.05, 1.60, 0.25, '#8d9088']]); return; } const L = townLights(w), P = pools(w), g = (x, z) => w.traces.ground?.(x, z) || 0; L.spot(0, 2.7, -14.6, 12, 15); /* the batten under the porch */
  P.door(0, -15.7, 0, 1, 1.6, 7.5, 0.80, '#ffc588', 3.0); P.wall('x', -15.78, 0, 2.3, 4.8, 2.6, 1, 1.3, '#ffc27c', 0.02, 1, true); P.door(-9, -15.7, 0, 1, 1.1, 3.6, 0.25, '#ffcf98', 2.6); P.wall('x', -15.78, -9, 1.6, 1.7, 1.25, 1, 2.0, '#ffc27c', 0.02, 1, true);      // somebody left the desk lamp on
  // it ran on its own power at the end: the set stands by the wall, a lamp on a tripod lights the steps and the way in
  w.solid('genset', 13.0, g(13.0, -14.4), -14.4, 0, {}, true); const lx = 7.35, lz = -12.35, ly = g(lx, lz); reveals(w); frontPiers(w, -15.78, panes(w)); w.solid('worklight', lx, ly - 0.03, lz, -1.05, {}, true); lampFaces(w, lx, ly - 0.03, lz, -1.05); w._lampAt = [lx, lz]; L.spot(lx - 0.55, ly + 1.75, lz + 0.1, 2.8, 12); L.halo(lx - 0.12, ly + 1.62, lz + 0.05, 1.9, '#ffe2b4', 1.7); P.spot(lx - 3.0, lz + 0.7, 4.4, 0.55, '#ffd29a', 0.12);      // beside the way, not in it
  (w.cords ||= []).push([[11.33, g(11.3, -14.0), -13.95], [lx, ly, lz], 0.021]);
  // after dark: a lamp under the eaves on the left, the light of it on the wall and on the trodden snow in front
  L.wall(-15.2, 4.15, -15.78, 0, 1, 4.5, 17); P.wall('x', -15.78, -15.2, 3.0, 5.4, 3.4, 1, 0.9, '#ffd2a0', 0.02, 0); P.spot(-13.6, -11.8, 8.0, 1.0, '#ffd7ac', 0); P.spot(-6.0, -4.6, 6.5, 0.9, '#ffdcb8', 0);
  // the guards burned pallets in a drum: cold now, the snow gone round it, what was left to burn beside it
  w.solid('drum', -8.3, g(-8.3, -10.2), -10.2, 0.7, { tint: '#5a3a28' }, true); for (let i = 0; i < 2; i++) w.solid('pallet', -9.9 + 0.05 * i, g(-9.9, -11.2) + 0.15 * i, -11.2 - 0.04 * i, 0.25 + 0.06 * i, {}, true);
}
const panes = (w) => (w.windows || []).filter((q) => q.axis === 'x' && Math.abs(q.fixed + 16) < 0.3 && q.a > -36 && q.b < 36 && q.y0 > 0.4 && q.y0 < 9);
/** A cast surround, a hand deep, round every window of the front: the glass lies in it and has a shadow of its own. */
function reveals(w) {
  const o = { ...NC, color: '#a8a498' }, B = (a, b, c, d, e) => w.B(a, b, -15.79, c, d, -15.78 + e, 'concrete', o); for (const q of panes(w)) { B(q.a - 0.17, q.y0 - 0.02, q.a - 0.02, q.y1 + 0.15, 0.20); B(q.b + 0.02, q.y0 - 0.02, q.b + 0.17, q.y1 + 0.15, 0.20); B(q.a - 0.02, q.y1 + 0.02, q.b + 0.02, q.y1 + 0.15, 0.20); B(q.a - 0.24, q.y1 + 0.15, q.b + 0.24, q.y1 + 0.19, 0.27); B(q.a - 0.21, q.y0 - 0.10, q.b + 0.21, q.y0 - 0.02, 0.25); }
}
/** Where the water runs: from both ends of every sill and hood, off the joint under the roof over the door; the wall beneath a sill stays dark. */
function runs(w) {
  const M = new Marks(w), f = -15.78, D = [0.050, 0.046, 0.040], h = (a, b) => w.hash(a * 3.1, b * 1.7, 53), run = (x, y, l, wd, k, c = D) => M.spot('x', f, x, y - l * 0.42, wd, l * 0.62, 1, k, { film: c, rag: 0.7 });
  for (const q of panes(w)) { const s = q.y0 - 0.06; M.wall('x', f, q.a - 0.1, q.b + 0.1, Math.max(0.1, s - 0.55), s, 1, 0, 0.42); for (const [x, i] of [[q.a - 0.13, 0], [q.a - 0.06, 1], [q.b + 0.06, 2], [q.b + 0.13, 3]]) run(x, s, Math.min(s - 0.1, 0.5 + 1.3 * h(x, i)), 0.035 + 0.04 * h(i, x), 0.75); for (let i = 0; i < 4; i++) run(q.a + (q.b - q.a) * h(i, q.a), s, Math.min(s - 0.1, 0.25 + 0.5 * h(q.a, i + 9)), 0.03, 0.45); M.wall('x', f + 0.012, q.a, q.b, q.y1 - 0.35, q.y1, 1, 0, 0.5);
    run(q.a - 0.2, q.y1 + 0.15, 0.7, 0.03, 0.5); run(q.b + 0.2, q.y1 + 0.15, 0.9, 0.03, 0.5); }
  for (const x of [-4.02, 4.02]) { run(x, 3.2, 1.9, 0.10, 0.8); run(x * 1.02, 3.1, 1.1, 0.05, 0.7, [0.10, 0.052, 0.026]); } M.wall('x', f, -36, 36, 0.02, 0.75, 1, 0.5, 0); M.done();
}
/** The glass of the two heads, alight (they burn by day, too: nobody was left to switch them off). */
function lampFaces(w, x, y, z, yaw) {
  const M = townLights(w) && w.M.tlamp.clone(); M.emissiveIntensity = 3.4; (w.powerMats ||= []).push(M); const B = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z), G = [[-1, -0.16, 0.30], [1, 0.22, 0.20]].map(([s, a, t]) => new THREE.PlaneGeometry(0.205, 0.138).translate(0, 0, 0.037).applyMatrix4(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(t)).setPosition(s * 0.215, 1.665, 0.03)).applyMatrix4(B));
  if (w._ghost) return; const m = new THREE.Mesh(mergeGeometries(G), M); m.name = 'lamp faces'; w.objects.add(m);
}
export function honkanSnow(w) {
  if (!w.props.on) return; const R = HONKAN, F = new Field(w);
  F.wheels([[-1.9, 10], [-1.7, 2], [-0.8, -5], [1.4, -9.2], [6.4, -10.6], [14, -10.2], [28, -10.4]], { gauge: 1.9, wd: 0.55, k: 1, ridge: 0.030, bed: 0.010 }).wheels([[2.2, 10], [2.2, 0], [3.6, -5.4], [9, -7.2], [28, -7.0]], { gauge: 1.8, wd: 0.5, k: 0.85, ridge: 0.024, bed: 0.012, old: 0.3 });
  // the way everybody took: to the tents on the left. Trodden down over its whole width, no ridge left between two rows; the prints are single ones
  const WAY = [[-0.2, -13.6], [-1.2, -10.8], [-3.6, -8.2], [-8.4, -6.0], [-18, -4.5], [-32, -3.9]], way = (x, z) => { let m = 1e9; for (let i = 1; i < WAY.length; i++) { const [ax, az] = WAY[i - 1], ex = WAY[i][0] - ax, ez = WAY[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); m = Math.min(m, Math.hypot(x - ax - ex * t, z - az - ez * t)); } return m; }, fire = (x, z) => Math.hypot(x + 8.0, z + 9.6);
  // (off: in deep snow everybody treads where somebody trod before, three files side by side)
  const W = (pts, sole, o) => ({ pts, sole, ...o }), off = (k0, s = 0) => { const k = k0; return WAY.map(([x, z], i) => [x + 0.35 * k + s * 0.05 * Math.sin(i * 2.1 + k0 * 5), z + k + s * 0.07 * Math.sin(i * 1.7 + k0 * 9)]); }, back = (p) => [...p].reverse();
  footprints(w, [-30, -15.4, 9, 8], [
    W(off(-0.34, 1), 2, { old: 0.9, size: 1.04, stride: 0.62 }), W(back(off(0.38, 1)), 0, { old: 0.8, stride: 0.70 }), W(off(0.02, 1), 1, { old: 0.6, size: 0.98, stride: 0.60 }), W([[1.4, -14], [1.0, -9], [2.4, -2], [3.0, 8]], 0, { old: 0.6 }),
    W([[-7.2, -7.2], [-7.6, -8.6], [-9.0, -9.2], [-9.4, -10.4], [-8.7, -11.4], [-7.4, -11.2], [-7.0, -10.0], [-7.6, -9.0], [-8.6, -8.8]], 2, { old: 0.4, stride: 0.42, wide: 0.13 }), W([[-3.2, -8.6], [-5.4, -9.6], [-7.0, -9.8], [-7.1, -10.8], [-8.2, -11.6], [-9.2, -11.0]], 0, { old: 0.3, stride: 0.5 }),
    W(back(off(-0.1, -1)), 2, { size: 1.02, stride: 0.66, deep: 0.036 }), W(off(0.30), 0, { size: 1.06, stride: 0.72, wide: 0.11, deep: 0.040 }),
    /* beside the trodden way: three people who each went alone, boot by boot */ W(off(1.75, 1), 0, { size: 1.14, stride: 0.74, wide: 0.125, deep: 0.058 }), W(back(off(2.75, 1)), 2, { size: 1.08, stride: 0.70, wide: 0.12, deep: 0.056, old: 0.15 }), W(off(-1.75, -1), 0, { size: 1.12, stride: 0.72, wide: 0.12, deep: 0.056, drag: 0.2 }),
    W([[-0.6, -14], [-0.9, -9], [-0.2, -2], [-0.8, 8]], 1, { stride: 0.7 }), W([[0.9, -14.4], [4.0, -11.2], [6.4, -11.0], [7.2, -11.4]], 0, { stride: 0.6 }), W([[6.6, -11.2], [3.0, -9.6], [0.6, -11.4]], 0, { stride: 0.78, deep: 0.04 }), W([[-2.2, -11.2], [-4.6, -12.9], [-8.6, -13.9], [-9.6, -14.2]], 2, { stride: 0.55, deep: 0.045, drag: 0.5 }), W([[-10, -14], [-11.6, -10.6], [-12.4, -6.2]], 2, { stride: 0.7, deep: 0.045, drag: 0.4 }), W([[-13.5, -4.6], [-10.2, -1.2], [-6.2, 2.4], [-3.4, 8]], 0, { size: 1.05, stride: 0.8, deep: 0.05, wide: 0.12, drag: 0.7 })]);
  F.things(...R); { const [a, b] = w._lampAt; F.boxes = F.boxes.filter((q) => !(a > q.x0 && a < q.x1 && b > q.z0 && b < q.z1)); }      // it lies between the legs of the lamp as well
  const depth = (x, z) => {
    const dw = z + 15.78, q = F.near(x, z); if (q <= 0) return -0.02; if (Math.abs(x) < 3.9 && z < -12.2) return F.driven(x, z, 0.05 * F.n(x, z, 0.7, 12) * sm(-14.6, -12.2, z) - 0.012);      // nothing falls under the porch
    let trod = 0, d = 0.15 + 0.045 * (F.n(x, z, 4.6) - 0.42) + 0.012 * (F.n(x, z, 0.9, 1) - 0.5); { const u = x * 0.80 + z * 0.60, v = z * 0.80 - x * 0.60, r = F.n(u, v * 0.30, 0.62, 21) * 0.65 + F.n(u, v * 0.42, 1.5, 22) * 0.55; d += 0.016 * (sm(0.42, 0.66, r) - 0.45); }
    d -= 0.17 * sm(4.6, 2.9, Math.abs(x - 0.2) + 0.7 * (F.n(x, z, 1.1, 30) - 0.5)) * sm(-16, -13, z);                                      // the road was cleared …
    for (const e of [-4.7, 5.0]) d += (0.12 + 0.26 * F.n(z, e, 2.1, 31)) * Math.exp(-(((x - e - 0.5 * (F.n(z, e, 1.4, 32) - 0.5)) / 0.62) ** 2)) * sm(-11.4, -9.6, z) * (e > 0 ? sm(-4.6, -3.2, z) : 1 - 0.85 * Math.exp(-(((z + 7.6) / 2.0) ** 2)));      // … and the banks stayed
    d += (0.34 + 0.44 * F.n(x, 1.5, 2.3, 3)) * Math.exp(-((dw / (0.8 + 0.8 * F.n(x, 4.5, 3.1, 4))) ** 1.35)) * sm(4.2, 5.4, Math.abs(x)) * (0.75 + 0.9 * sm(0.52, 0.78, F.n(x, 9.5, 3.4, 60))); d += 0.10 * Math.exp(-((Math.hypot(x - w._lampAt[0], z - w._lampAt[1]) / 0.62) ** 2));
    { const t = sm(1.35, 0.60, way(x, z) + 0.9 * (F.n(x, z, 1.1, 61) - 0.5) + 0.3 * (F.n(x, z, 0.35, 62) - 0.5)), u = sm(2.7, 1.3, fire(x, z) + 0.8 * (F.n(x, z, 0.9, 63) - 0.5)), k = Math.max(t, u * 0.8); d += k * (0.066 + 0.020 * (F.n(x, z, 0.8, 64) - 0.5) + 0.012 * (F.n(x, z, 0.3, 65) - 0.5) - d) * (0.88 + 0.12 * F.n(x, z, 1.6, 66)); trod = t * (0.42 + 0.34 * F.n(x, z, 0.7, 67)); }
    if (q < 1.6) d += 0.18 * Math.exp(-q / 0.34) * (0.6 + 0.8 * F.n(x, z, 0.7, 8)); const e = Math.hypot(x + 8.3, z + 10.2) + 0.34 * (F.n(x, z, 0.8, 50) - 0.5); d -= 0.13 * (1 - sm(0.45, 1.25, e)) - 0.035 * Math.exp(-(((e - 1.28) / 0.17) ** 2)); d -= 0.24 * (1 - rim(x, z, [R[0], -99, R[2], R[3]], 3.4));
    // away from the cleared road nothing wears through to the ground: trodden and thawed snow freezes to a grey crust
    const o = F.driven(x, z, d), off = sm(4.3, 5.3, Math.abs(x - 0.2)) * sm(0.2, 1.4, rim(x, z, [R[0], -99, R[2], R[3]], 1.4) * 1.4), least = off * (0.030 + 0.022 * F.n(x, z, 0.5, 52)); if (o[0] < least) o[0] = least; o[1] = Math.max(o[1], trod, 0.62 * (1 - sm(0.35, 1.0, e))); return o;
  };
  blanket(w, { x0: R[0], z0: R[1], x1: R[2], z1: R[3], step: 0.19, kind: 'snow', depth });
  const C = [], h = (i, k) => w.hash(i, k, 43); for (let i = 0; i < 70; i++) { const e = i % 2 ? -4.7 : 5.0, x = e + (e > 0 ? -1 : 1) * (0.5 + 0.8 * h(i, 1) ** 1.5), z = (e > 0 ? -3.2 : -9.4) + (e > 0 ? 10 : 16) * h(i, 2); if (F.near(x, z) < 0.2) continue; C.push([x, blanketH(w.blankets, x, z) + w.traces.ground(x, z), z, 0.02 + 0.055 * h(i, 3) ** 2, h(i, 4) < 0.3 ? 0.6 : 0]); } clods(w, 'snow', C);
  // what looks up is white: the canopy, the board over it, the sills, the set, the pallets, the drum's rim, the bags
  const L = [[-3.97, -15.68, 3.97, -13.61, 3.25, 0.17]], ice = [[-3.95, -13.615, 3.95, -13.615, 3.02, 0.46]]; for (const q of panes(w)) { L.push([q.a - 0.01, -15.79, q.b + 0.01, -15.56, q.y0 - 0.02, 0.12], [q.a - 0.23, -15.79, q.b + 0.23, -15.52, q.y1 + 0.19, 0.085]); ice.push([q.a - 0.20, -15.525, q.b + 0.20, -15.525, q.y1 + 0.155, 0.20]); } icicles(w, ice); runs(w); { const N = (x) => F.n(x, 3.3, 5.2, 70) * 0.75 + F.n(x, 7.7, 1.6, 71) * 0.4; for (let x = -35.6; x < 35.4; x += 1.9) { const hit = w.phys.raycast(x + 0.9, 30, -16.0, 0, -1, 0, 30); if (!hit || 30 - hit.t < 5) continue; const h = 0.06 + 0.46 * sm(0.42, 0.95, N(x)); L.push([x, -16.18, x + 2.1, -15.80, 30 - hit.t, h]); } }      // along the edge of the roof
  caps(w, 'snow', L);
  crown(w, 'snow', lying(w, [R[0], -15.7, R[2], R[3]], /^(pallet|sandbags|barrier|drum|tarpheap|load_|crate)/), { h: (m) => (/drum/.test(m) ? 0.035 : m === 'pallet' ? 0.10 : 0.075) }); crown(w, 'snow', lying(w, [R[0], -15.7, R[2], R[3]], /^genset/), { h: 0.075, drop: 1.4, high: 1.62 });
}

// ---------------------------------------------------------------- 北の路地
export function alleyWork(w) {
  if (!w.props.on) { plain(w, -24.95, w.traces.ground?.(-24.95, -80.6) || 0, -80.6, [[-0.72, 0.35, -1.68, 0.72, 0.68, 1.62, '#5a5d5c'], [-0.72, 0.68, -1.68, 0.72, 1.75, -0.42, '#b9b9ae'], [-0.72, 0.68, -0.40, 0.72, 0.92, -0.36, '#b9b9ae'], [-0.60, 0.68, -0.15, 0.60, 1.55, 1.40, '#8b7a5e'], [-0.66, 1.20, -1.70, 0.66, 1.60, -1.66, '#20262a']]); return; } overDoor(w, -14.2, 2.70, -84.0, -1, 0, 11, 15);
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
