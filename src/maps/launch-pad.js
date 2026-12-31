// ============================================================
// GREYZONE — 天ノ岬射場: launch mound, flame trench, rooms in the mound, mobile launcher with tower and rocket, propellant farm,
// water tower, lightning masts (called from launch.js).
// ============================================================
import * as THREE from 'three';
import { canvasTexture } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { weatherSurface } from '../surface-fx.js';
import { addLockedRoom } from '../doors.js';
import { launchHeight, topH, retain, lids, CUTS, PAD, PAD_Y, TRENCH, TRENCH_RAMP, TRENCH_Y, STAIR_L, STAIR_R, LAND_L, LAND_R, ROOM_A, ROOM_B, ROOM_C, PASS_W, PASS_E, DOOR_A, DOOR_B, DOOR_C, LID } from './launch-ground.js';

const PI = Math.PI, NC = { collide: false };
export const ROCKET = { x: 54, z: -24, y: 12.4 };
export const DECK = { x0: 40, z0: -38, x1: 68, z1: -6, y: 11, under: 7.8, hole: [50, -28.5, 58, -19.5] };
const TOWER = { x0: 50, z0: -14, x1: 58, z1: -7 };

export function buildPad(w, K, T, rt) {
  mound(w, K, T); trench(w, K, T); rooms(w, K, T, rt); launcher(w, K, T, rt); tower(w, K, T); rocket(w, K);
  for (const [x, z] of [[29, 5], [79, 5], [79, -49]]) T.mast(x, PAD_Y, z, 60, 2.6, 0.5, 16);
  masts(w, K, T); farm(w, K, T); waterTower(w, K, T);
}

// ------------------------------------------------------------ earthwork
function mound(w, K, T) {
  const C = { uvs: 0.25 };
  lids(w);
  for (const [r, k] of [[ROOM_A, [['w', -46, -42, 3.6], ['e', DOOR_A.z0, DOOR_A.z1, 2.6], ['s', DOOR_C.x0, DOOR_C.x1, 2.4]]], [ROOM_B, [['e', -46, -42, 3.6], ['w', DOOR_B.z0, DOOR_B.z1, 2.6]]], [ROOM_C, [['n', DOOR_C.x0, DOOR_C.x1, 2.4]]]]) retain(w, r, -0.1, 'concrete', C, k, 0.5);
  retain(w, PASS_W, -0.1, 'concrete', C, [['e', -46, -42], ['n', 10, 24, 99], ['s', 10, 24, 99]]); retain(w, PASS_E, -0.1, 'concrete', C, [['w', -46, -42], ['n', 84, 98, 99], ['s', 84, 98, 99]]);
  for (const [a, b] of [[11.6, 24], [96.4, 84]]) for (const [f0, f1] of [[-46.5, -46], [-42, -41.5]]) T.slopeWall('x', f0, f1, a, b, -0.1, 0.12, 5.12);      // the walls of the cuts, their coping as straight as the slope
  // portals: a frame round the mouth, a lamp and the name of the place over it
  for (const [x, s, t] of [[24, -1, '射点地下 A室 機械・制御'], [84, 1, '射点地下 B室 注水ポンプ']]) {
    w.B(x - 0.35, 0, -46.7, x + 0.35, 5.5, -45.7, 'concrete'); w.B(x - 0.35, 0, -42.3, x + 0.35, 5.5, -41.3, 'concrete'); w.B(x - 0.35, 3.6, -45.7, x + 0.35, 5.5, -42.3, 'concrete');
    K.sign(t, x + s * 0.36, 4.3, -44, s < 0 ? 'w' : 'e', 3.0, 0.5, { bg: '#2f4a3a', off: 0.02 }); T.L.wall(x + s * 0.35, 3.45, -44, s, 0, 5, 13);
  }
  // coping over the cut of the passages, so that nobody walks off unseen
  for (const z of [-46.6, -41.4]) { T.railG('x', z, 13, 24, (x) => launchHeight(x, z < -44 ? -46.6 : -41.4)); T.railG('x', z, 84, 95, (x) => launchHeight(x, z < -44 ? -46.6 : -41.4)); }
  T.rail2(24.2, -46, 24.2, -42, PAD_Y); T.rail2(83.8, -46, 83.8, -42, PAD_Y);
  // kerb round the top: gaps where the crawlerway and two steps come up
  const kerb = (x0, z0, x1, z1) => w.B(x0, PAD_Y - 0.1, z0, x1, PAD_Y + 0.22, z1, 'concrete', { noNav: true });
  kerb(24, -54, 48, -53.6); kerb(60, -54, 84, -53.6); kerb(24, 9.6, 84, 10); kerb(83.6, -53.6, 84, 9.6); kerb(24, -53.6, 24.4, -46.6); kerb(24, -41.4, 24.4, -32); kerb(24, -12, 24.4, 9.6);
  // steel runners the launcher is parked on, bolted to the top
  for (const x of [43, 65]) w.B(x - 0.7, PAD_Y - 0.05, -40, x + 0.7, PAD_Y + 0.05, -4, 'rust', NC);
}

// ------------------------------------------------------------ flame trench
function trench(w, K, T) {
  const W0 = TRENCH.x0, W1 = TRENCH.x1, Y = TRENCH_Y;
  // walls: cast concrete, lined with refractory brick where the flame turned
  const doorL = ['w', DOOR_A.z0, DOOR_A.z1], doorR = ['e', DOOR_B.z0, DOOR_B.z1], G = 4.4;
  for (const [x, d, q] of [[W0, -1, DOOR_A], [W1, 1, DOOR_B]]) {
    const A = Math.min(x, x + d * 0.6), B = Math.max(x, x + d * 0.6), seg = (z0, z1, y0, y1, m = 'concrete', o = {}) => w.B(A, y0, z0, B, y1, z1, m, o);
    seg(-54, q.z0, Y - 0.2, PAD_Y); seg(q.z1, -10, Y - 0.2, PAD_Y); seg(q.z0, q.z1, Y - 0.2, 0); seg(q.z0, q.z1, 2.6, PAD_Y);
    seg(-80, -54, Y - 0.2, 0);
    for (let z = -96; z < -80; z += 2) seg(z, z + 2, Y * (z + 98) / 16 - 0.3, 0.02);
    // the sloping coping over the stepped wall
    const f = x + d * 0.0; T.slopeWall('z', A, B, -66, -54, -0.2, 0.08, 5.02);
    const H = (z) => topH(x + d * 0.4, z); T.railG('z', x + d * 0.35, -94, -54, H); T.railG('z', x + d * 0.35, -49.2, -10, () => PAD_Y);
    // brick lining and what eleven tests left on it
    for (let z = -40; z < -10; z += 3) { const hy = w.hash(z, x); w.B(d < 0 ? x : x - 0.12, Y, z, d < 0 ? x + 0.12 : x, PAD_Y - 0.5 - (hy < 0.25 ? 0.9 : 0), z + 3, 'wbrick', { color: ['#8d7a62', '#80705c', '#947e63', '#74675a'][Math.floor(hy * 4)], noNav: true }); }
    if (w.traces.on) for (let z = -52; z < -10; z += 2.7) { const h = w.hash(z, x, 2), out = -d, fx = z > -40 ? x - d * 0.12 : x; w.traces.wall('soot', 'z', fx, z, z + 3.6 + h * 2, Y + h, Y + 5 + h * 2, out, 0.75, { flip: h > 0.5 }); w.traces.wall('leak_' + 'abcd'[Math.floor(h * 4)], 'z', fx, z + h, z + h + 2.4, Y + 0.3, PAD_Y - 0.6, out, 0.8); if (h > 0.6) w.traces.wall('peel', 'z', fx, z, z + 1.8, Y + 1 + h, Y + 3 + h, out, 0.8); }
    if (w.traces.on) for (let z = -80; z < -54; z += 3.1) { const h = w.hash(z, x, 3); w.traces.wall('leak_' + 'abcd'[Math.floor(h * 4)], 'z', x, z, z + 2.6, Y + 0.2, Math.max(-0.1, topH(x + d, z) - 0.1), -d, 0.8); if (h > 0.5) w.traces.wall('moss_a', 'z', x, z, z + 2.6, Y, Y + 0.9, -d, 0.8); }
  }
  w.B(W0 - 0.6, Y - 0.2, -10, W1 + 0.6, PAD_Y, -9.4, 'concrete'); T.rail2(W0 - 0.35, -9.7, W1 + 0.35, -9.7, PAD_Y);
  // landings and their ramps down, with a rail on the open side
  for (const [S, L, d] of [[STAIR_L, LAND_L, 1], [STAIR_R, LAND_R, -1]]) {
    const x = d > 0 ? S.x1 : S.x0; w.B(Math.min(x, x - d * 0.25), Y, L.z0, Math.max(x, x - d * 0.25), 0.0, L.z1, 'concrete'); w.B(L.x0, Y, L.z1 - 0.25, L.x1, 0, L.z1, 'concrete');
    for (let z = S.z0; z < S.z1; z += 1) w.B(Math.min(x, x - d * 0.25), Y - 0.2, z, Math.max(x, x - d * 0.25), Y * (S.z1 - z) / 12 + 0.02, z + 1, 'concrete', {});
    T.railG('z', x - d * 0.12, S.z0 + 1, L.z1 - 0.2, (z) => launchHeight(x - d * 0.4, Math.min(z, L.z1 - 0.3))); T.rail2(L.x0 + 0.1, L.z1 - 0.12, L.x1 - 0.1, L.z1 - 0.12, 0);
  }
  // service bridge over the trench
  w.B(W0, PAD_Y - 0.6, -54, W1, PAD_Y - 0.012, -49, 'concrete'); w.B(W0 - 0.7, PAD_Y - 0.02, -54, W1 + 0.7, PAD_Y + 0.0, -49, 'ln_hard', { ...NC, color: '#7d786e' }); T.rail2(W0, -53.8, W1, -53.8, PAD_Y); T.rail2(W0, -49.2, W1, -49.2, PAD_Y);
  // flame deflector: a curved steel face on a concrete wedge, water nozzles along its crest
  const P = [[-12, 3.9], [-15, 3.2], [-18, 2.0], [-21, 0.7], [-24, -0.6], [-27, -1.7], [-30, -2.45], [-33, -2.85], [-34.5, -3]];
  for (let i = 1; i < P.length; i++) { const [z0, y0] = P[i - 1], [z1, y1] = P[i]; K.sheet('hull', [[W0 + 0.12, y0, z0], [W1 - 0.12, y0, z0], [W1 - 0.12, y1, z1], [W0 + 0.12, y1, z1]], ['#6a4a38', '#74503a', '#5a4438', '#6d5648', '#4c4039', '#5b4a40', '#4a4039', '#3f3934'][i - 1], 1, 0); }
  for (let i = 1; i < P.length - 1; i++) { const [z0, y0] = P[i - 1], [z1, y1] = P[i]; w.B(W0, Y - 0.2, z1, W1, (y0 + y1) / 2, z0, 'concrete', { visible: false, surface: 'metal' }); }
  w.B(W0, Y, -12, W1, 3.95, -10, 'concrete'); for (let x = W0 + 0.6; x < W1; x += 0.8) { K.rod([x, 4.0, -11.6], [x, 4.35, -12.2], 0.09, 0.07, '#6c5a48'); } K.rod([W0 + 0.2, 4.0, -11.4], [W1 - 0.2, 4.0, -11.4], 0.22, 0.22, '#70604e');
  if (w.traces.on) for (let x = W0 + 1; x < W1 - 1; x += 2.6) w.traces.floor('soot', x + 1, -37 - w.hash(x, 1) * 5, 4.5, 6, x, { y: Y, a: 0.8 });
  // numbers on the piers, the height gauge, a tide line where the deluge water stands after a test
  for (const [x, f] of [[W0, 'e'], [W1, 'w']]) for (let i = 0; i < 4; i++) { const z = -76 + i * 7.6; T.mark(`${f === 'e' ? 'L' : 'R'}${i + 1}`, x, -1.35, z, f, 0.95, '#d6d1c2', 2.4); }
  T.mark('排炎方向　北', W1, 0.9, -51.6, 'w', 0.6, '#c9a53a', 3.4); T.mark('危険　頭上注意', W0, 0.9, -51.6, 'e', 0.6, '#c9a53a', 3.4);
  if (w.traces.on) for (const [x, o] of [[W0, 1], [W1, -1]]) for (let z = -80; z < -41; z += 4) w.traces.wall('moss_a', 'z', x, z, z + 4, Y, Y + 0.55 + w.hash(z, x) * 0.4, o, 0.9, { flip: w.hash(z, 5) > 0.5, tint: [0.42, 0.38, 0.30] });
  // what was washed down: grit, a cone, planks; lamps along the wall that still burn
  if (w.props.on) { w.props.add('rubble', 57.5, Y, -44.2, 1.2, { s: 0.55 }); w.props.add('cone', 53.2, Y, -61, 0.4, { rz: 1.4, pre: [0, 0.1, 0] }); }
  for (const [x, z, d] of [[W0, -60, 1], [W1, -72, -1], [W1, -36.5, -1], [W0, -38.5, 1], [W0, -30, 1]]) bulkhead(w, K, T, x + d * (z > -40 ? 0.12 : 0), -0.6, z, d, 0, 6.5, 14); for (const [x, z, d] of [[W0, -21, 1], [W1, -17, -1], [W1, -27, -1]]) bulkhead(w, K, T, x + d * 0.12, 3.6, z, d, 0, 8, 16);
  K.sign('火炎溝　立入禁止', 54, 4.6, -54.02, 'n', 5.0, 0.8, { bg: '#b8a03a', fg: '#23221e', off: 0.02 });
  w.lootAt('toolbox', 52.9, Y, -36.4, 0.4); w.lootAt('crate', 49.2, Y, -64, PI / 2); w.lootAt('jacket', 58.6, Y, -61.5, 0.8);
}
/** Caged lamp on a wall, burning day and night. */
export function bulkhead(w, K, T, x, y, z, nx, nz, p = 3, r = 10) {
  const X = x + nx * 0.12, Z = z + nz * 0.12; w.B(X - 0.1 - Math.abs(nz) * 0.05, y - 0.08, Z - 0.1 - Math.abs(nx) * 0.05, X + 0.1 + Math.abs(nz) * 0.05, y + 0.08, Z + 0.1 + Math.abs(nx) * 0.05, 'paint', { ...NC, color: '#4b4f4c' });
  w.B(X + nx * 0.08 - 0.05 - Math.abs(nz) * 0.04, y - 0.06, Z + nz * 0.08 - 0.05 - Math.abs(nx) * 0.04, X + nx * 0.08 + 0.05 + Math.abs(nz) * 0.04, y + 0.04, Z + nz * 0.08 + 0.05 + Math.abs(nx) * 0.04, w.props.on ? 'tlamp' : 'paint', { ...NC, color: '#ffe2b0' }); T.L.spot(X + nx * 0.35, y, Z + nz * 0.35, p, r);
}

/** Deluge pump: ribbed motor, guarded coupling, volute with its flange, on a plinth 2.8 × 1.5 m (shaft along x, discharge up at x + 0.85). */
function pump(w, K, x, y, z) {
  w.C(x, y, z, 2.8, 0.35, 1.5, 'concrete'); const q = y + 0.35; w._free = true; w.B(x - 1.25, q, z - 0.42, x + 1.25, q + 0.14, z + 0.42, 'hb_hull', { ...NC, color: '#3c4446' });
  K.rod([x - 1.15, q + 0.62, z], [x - 0.05, q + 0.62, z], 0.40, 0.40, '#4a6a5c'); for (let i = 0; i < 9; i++) K.rod([x - 1.05 + i * 0.11, q + 0.62, z], [x - 1.02 + i * 0.11, q + 0.62, z], 0.455, 0.455, '#3f5c50'); K.rod([x - 1.27, q + 0.62, z], [x - 1.15, q + 0.62, z], 0.34, 0.41, '#2e3a36'); w.B(x - 0.8, q + 0.95, z - 0.2, x - 0.4, q + 1.18, z + 0.2, 'paint', { ...NC, color: '#46655a' }); for (const s of [-0.9, -0.3]) w.B(x + s - 0.08, q + 0.1, z - 0.36, x + s + 0.08, q + 0.4, z + 0.36, 'paint', { ...NC, color: '#3f5c50' });
  w.B(x - 0.02, q + 0.36, z - 0.24, x + 0.36, q + 0.86, z + 0.24, 'paint', { ...NC, color: '#b5902e' }); K.rod([x + 0.36, q + 0.62, z], [x + 0.62, q + 0.62, z], 0.16, 0.30, '#33506a'); K.rod([x + 0.62, q + 0.62, z], [x + 1.0, q + 0.62, z], 0.52, 0.52, '#3f5f72'); K.rod([x + 1.0, q + 0.62, z], [x + 1.34, q + 0.62, z], 0.24, 0.20, '#3f5f72'); K.rod([x + 1.30, q + 0.62, z], [x + 1.37, q + 0.62, z], 0.32, 0.32, '#8b8c86'); K.rod([x + 0.85, q + 1.0, z], [x + 0.85, q + 1.2, z], 0.2, 0.2, '#3f5f72'); K.rod([x + 0.85, q + 1.15, z], [x + 0.85, q + 1.22, z], 0.3, 0.3, '#8b8c86'); w.B(x + 0.6, q + 0.1, z - 0.3, x + 1.0, q + 0.3, z + 0.3, 'hb_hull', { ...NC, color: '#3c4446' }); w._free = false;
  w.B(x - 1.27, q, z - 0.46, x + 1.37, q + 1.1, z + 0.46, 'metal', { visible: false });
}

// ------------------------------------------------------------ rooms inside the mound
function rooms(w, K, T, rt) {
  const H = PAD_Y - LID, lining = (r, d) => T.room({ x0: r.x0 + 0.1, z0: r.z0 + 0.1, x1: r.x1 - 0.1, z1: r.z1 - 0.1, h: H, mat: 'concrete', t: 0.2, slab: false, floor: false, ...d });
  lining(ROOM_A, { style: 'plant', doors: { w: [{ at: -44, w: 3, h: 3 }], e: [{ at: -43.5, w: 2.2, h: 2.6 }], s: [{ at: 37, w: 1.6, h: 2.4 }] } });
  lining(ROOM_B, { style: 'plant', doors: { e: [{ at: -44, w: 3, h: 3 }], w: [{ at: -43.5, w: 2.2, h: 2.6 }] } });
  // short passages: heads over the openings
  for (const q of [DOOR_A, DOOR_B]) w.B(q.x0, 2.6, q.z0, q.x1, H, q.z1, 'concrete'); w.B(DOOR_C.x0, 2.4, DOOR_C.z0, DOOR_C.x1, H, DOOR_C.z1, 'concrete'); retain(w, DOOR_C, -0.1, 'concrete', {}, [['n', 36, 38], ['s', 36, 38]], 0.4);
  w.B(DOOR_A.x0, 0, DOOR_A.z0 - 0.4, DOOR_A.x1, 2.6, DOOR_A.z0 + 0.4, 'concrete'); w.B(DOOR_A.x0, 0, DOOR_A.z1 - 0.4, DOOR_A.x1, 2.6, DOOR_A.z1 + 0.4, 'concrete'); w.B(DOOR_B.x0, 0, DOOR_B.z0 - 0.4, DOOR_B.x1, 2.6, DOOR_B.z0 + 0.4, 'concrete'); w.B(DOOR_B.x0, 0, DOOR_B.z1 - 0.4, DOOR_B.x1, 2.6, DOOR_B.z1 + 0.4, 'concrete');
  for (const p of [PASS_W, PASS_E]) { const x0 = p === PASS_W ? 24 : 80, x1 = x0 + 4; (w.rooms ||= []).push({ x0, z0: -46, x1, z1: -42, y0: 0, h: H, style: null }); }

  // A: control racks, switchboard, cable trays, a watch desk
  const back = (n, x, z, q, o) => w.solid(n, x, 0, z, q * PI / 2, o);
  for (let i = 0; i < 5; i++) back('powerpanel', 30.2 + i * 1.0, -51.55, 0); back('srvrack', 36.4, -51.3, 0); back('srvrack', 37.3, -51.3, 0); back('transformer', 41.6, -50.2, 0, { s: 0.9 });
  if (w.props.has('desk')) { w.model('desk', 31.6, 0, -36.2, PI, () => w.C(31.6, 0, -36.2, 1.6, 0.75, 0.8, 'wood')); w.props.add('chair', 31.6, 0, -37.2, 0.4); } else w.C(31.6, 0, -36.2, 1.6, 0.75, 0.8, 'wood');
  for (const z of [-48.9, -37.6]) { w.C(37, 3.55, z, 17, 0.06, 0.5, 'hb_deck', { ...NC, color: '#7c807b' }); w.C(37, 3.6, z + 0.22, 17, 0.1, 0.02, 'paint', { ...NC, color: '#6e726d' }); for (let i = 0; i < 5; i++) K.rod([28.6, 3.63 + (i % 2) * 0.03, z - 0.18 + i * 0.08], [45.4, 3.63 + (i % 2) * 0.03, z - 0.18 + i * 0.08], 0.03, 0.03, ['#1d1e1f', '#2a2623', '#35302a'][i % 3]); }
  w.C(37, 0, -43.2, 1.0, H, 1.0, 'concrete'); T.hazard(36.3, -43.9, 37.7, -43.7, 0.045); T.pipe([[28.4, 2.95, -34.6], [45.6, 2.95, -34.6]], 0.14, '#8a3a30'); T.pipe([[28.4, 2.6, -34.55], [45.6, 2.6, -34.55]], 0.09, '#9a9a92');
  T.crate(43.8, -36.4, 1.1); T.crate(43.7, -37.7, 0.9, 0.7); T.drum(29.3, -47.8, '#5a6a4a');
  w.lootAt('computer', 31.6, 0.75, -36.1, PI); w.lootAt('toolbox', 34.2, 0, -35.0, PI); w.lootAt('filing', 45.24, 0, -47.6, -PI / 2); w.lootAt('crate', 44.7, 0, -40.2, -PI / 2); w.lootAt('medcase', 29.0, 0, -39.2, PI / 2);
  // B: three deluge pumps on plinths, a manifold as thick as a man, the big valve
  for (let i = 0; i < 3; i++) { const z = -49.6 + i * 1.0, x = 66 + i * 4.4; pump(w, K, x, 0, -48.6); T.pipe([[x + 0.85, 1.5, -48.6], [x + 0.85, 2.0, -48.6], [x + 0.85, 2.9, -50.6]], 0.2, '#3f5f72'); T.mark(`P-${i + 1}`, x, 0.18, -47.84, 's', 0.2, '#d8d4c6', 0.8); }
  T.pipe([[62.4, 2.9, -50.6], [79.6, 2.9, -50.6]], 0.42, '#3f5f72'); T.pipe([[62.4, 2.9, -50.6], [62.4, 2.9, -46.2]], 0.3, '#3f5f72');
  const V = { x: 70, y: 0, z: -40.2 }; rt.valve = V; w.C(V.x, 0, V.z, 1.1, 0.4, 1.1, 'concrete'); K.rod([V.x, 0.4, V.z], [V.x, 1.15, V.z], 0.34, 0.34, '#3f5f72'); K.rod([V.x - 1.6, 0.75, V.z], [V.x + 1.6, 0.75, V.z], 0.3, 0.3, '#3f5f72'); K.rod([V.x, 1.15, V.z], [V.x, 1.5, V.z], 0.05, 0.05, '#77797a'); w._free = true; for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, b = (i + 1) / 16 * PI * 2; K.rod([V.x + Math.cos(a) * 0.36, 1.46, V.z + Math.sin(a) * 0.36], [V.x + Math.cos(b) * 0.36, 1.46, V.z + Math.sin(b) * 0.36], 0.028, 0.028, '#a03a2c'); if (i % 4 === 0) K.rod([V.x, 1.46, V.z], [V.x + Math.cos(a) * 0.36, 1.46, V.z + Math.sin(a) * 0.36], 0.02, 0.02, '#a03a2c'); } w._free = false;
  w.B(V.x - 0.5, 0.4, V.z - 0.4, V.x + 0.5, 1.5, V.z + 0.4, 'metal', { visible: false }); for (const s of [-1, 1]) T.pipe([[V.x + s * 1.6, 0.75, V.z], [V.x + s * 1.6, 0.0, V.z]], 0.3, '#3f5f72');
  K.sign('消音注水 主弁', 70, 2.4, -34.32, 'n', 2.4, 0.5, { bg: '#24506a' });
  back('powerpanel', 64.4, -34.55, 2); back('powerpanel', 65.4, -34.55, 2); back('compressor', 78.6, -37.2, 3); T.drum(63.2, -37.4, '#3a5a6a'); T.drum(63.9, -36.8, '#6a4a2a');
  w.lootAt('toolbox', 74.6, 0, -34.9, PI); w.lootAt('crate', 78.9, 0, -48.8, -PI / 2); w.lootAt('jacket', 62.9, 0, -40.8, PI / 2);
  for (const [x, z] of [[33, -51.7], [41, -51.7]]) bulkhead(w, K, T, x, 3.1, -51.8, 0, 1, 2.2, 8);

  // both rooms: downstand beams on pilasters, numbers on the walls, the second row of cabinets
  for (const [r, id, zs] of [[ROOM_A, 'A', [-48.4, -39.6]], [ROOM_B, 'B', [-46.9, -39.6]], [ROOM_C, 'C', [-28.4, -23.8]]]) {
    for (const z of zs) { w.B(r.x0 + 0.2, H - 0.42, z - 0.2, r.x1 - 0.2, H, z + 0.2, 'concrete', NC); for (const [x, d] of [[r.x0 + 0.2, 1], [r.x1 - 0.2, -1]]) { w.B(Math.min(x, x + d * 0.28), 0, z - 0.26, Math.max(x, x + d * 0.28), H - 0.42, z + 0.26, 'concrete'); T.mark(`${id}${zs.indexOf(z) + (d > 0 ? 1 : 3)}`, x + d * 0.28, 1.9, z, d > 0 ? 'e' : 'w', 0.34, '#d8d4c6', 1.1); } }
    if (w.traces.on) for (const [ax, f, a0, a1, o] of [['x', r.z0 + 0.2, r.x0, r.x1, 1], ['x', r.z1 - 0.2, r.x0, r.x1, -1], ['z', r.x0 + 0.2, r.z0, r.z1, 1], ['z', r.x1 - 0.2, r.z0, r.z1, -1]]) w.traces.leak(ax, f, a0 + 0.3, a1 - 0.3, 0.1, H - 0.1, o, 0.9);
  }
  T.mark('射点地下 A', 34, 2.75, -51.8, 's', 0.62, '#cfc9b6', 3.4); T.mark('射点地下 B', 74.5, 2.2, -34.2, 'n', 0.62, '#cfc9b6', 3.4);
  for (let i = 0; i < 4; i++) back('rack42', 32.4 + i * 0.82, -45.6, 0); for (let i = 0; i < 4; i++) back('rack42', 32.4 + i * 0.82, -44.5, 2); for (let i = 0; i < 3; i++) back('battrack', 40.2 + i * 1.5, -36.0, 2); back('floorac', 28.9, -50.9, 0); back('console', 30.2, -40.2, 0); back('console', 31.5, -40.2, 0);
  pump(w, K, 77.4, 0, -40.4); T.pipe([[78.25, 1.5, -40.4], [78.25, 2.9, -40.4], [79.6, 2.9, -40.4]], 0.2, '#3f5f72'); T.pipe([[79.35, 2.9, -50.6], [79.35, 2.9, -34.6]], 0.3, '#3f5f72'); T.table?.(66.4, -37.0, 2.0, 0.8); back('toolchest', 66.8, -34.6, 2); back('gasbottle', 79.4, -36.0, 3); back('spool', 64.6, -44.6, 0, { s: 0.7 }); T.crate(74.2, -37.2, 1.0); T.crate(75.3, -37.0, 0.8, 0.7, 0);

  // C (red card): the reserve command post
  const r = ROOM_C;
  addLockedRoom(w, {
    id: 'ln_bunker', name: '射点地下 予備指令室', key: 'kc_ln_bunker', x0: r.x0 + 0.1, z0: r.z0 + 0.1, x1: r.x1 - 0.1, z1: r.z1 - 0.1, y0: 0, h: H, t: 0.2, walls: 'nsew', roof: false, floor: false, mat: 'concrete',
    door: { side: 'n', at: 37, w: 1.4, h: 2.2, color: '#5c6a58' },
    loot: [{ type: 'safe', table: 'lk_safe', x: 28.9, z: -30.9, rot: PI / 2 }, { type: 'safe', table: 'lk_safe', x: 28.9, z: -29.7, rot: PI / 2 }, { type: 'weaponbox', table: 'lk_weapons', x: 31.6, z: -20.8, rot: PI }, { type: 'weaponbox', table: 'lk_weapons', x: 33.4, z: -20.8, rot: PI }, { type: 'military', table: 'lk_military', x: 45.26, z: -29.6, rot: -PI / 2 }, { type: 'military', table: 'lk_military', x: 45.2, z: -27.6, rot: -PI / 2 }, { type: 'crate', table: 'lk_cache', x: 44.9, z: -21.4, rot: -PI / 2 }, { type: 'computer', x: 37.0, y: 0.78, z: -25.4, rot: 0 }],
    props: () => {
      w.model('bigdesk', 37, 0, -25.6, 0, () => w.C(37, 0, -25.6, 1.9, 0.78, 1.0, 'wood')); if (w.props.has('bosschair')) w.props.add('bosschair', 37.1, 0, -27.1, 0.3);
      for (let i = 0; i < 4; i++) w.solid('console', 35.2 + i * 1.22, 0, -20.75, PI); for (let i = 0; i < 3; i++) w.solid('srvrack', 28.75, 0, -25.6 + i * 0.95, PI / 2);
      K.sign('予備指令室', 37, 2.75, -33.98, 'n', 1.7, 0.34, { bg: '#7a2a22' });
    },
  });
  w.rooms.push({ x0: r.x0 + 0.2, z0: r.z0 + 0.2, x1: r.x1 - 0.2, z1: r.z1 - 0.2, y0: 0, h: H, style: 'bunker', base: 0.04 });
}

// ------------------------------------------------------------ mobile launcher: a steel box on six posts
function launcher(w, K, T, rt) {
  const D = DECK, Y = D.y, U = D.under, [hx0, hz0, hx1, hz1] = D.hole, grey = '#8b8e88', dark = '#5f625d';
  for (const x of [43, 65]) for (const z of [-35, -22, -9]) { w.C(x, PAD_Y, z, 2.6, 0.5, 2.8, 'concrete'); w.C(x, PAD_Y + 0.5, z, 1.7, U - PAD_Y - 0.5, 1.9, 'hb_hull', { color: '#7c7f79' }); w.C(x, U - 0.3, z, 2.3, 0.3, 2.5, 'hb_hull', { color: dark }); }
  for (const q of T.minus([D.x0, D.z0, D.x1, D.z1], D.hole)) w.B(q[0], U, q[1], q[2], Y, q[3], 'hb_hull', { color: grey });
  for (const q of T.minus([D.x0, D.z0, D.x1, D.z1], [hx0 - 0.4, hz0 - 0.4, hx1 + 0.4, hz1 + 0.4])) w.B(q[0], Y, q[1], q[2], Y + 0.012, q[3], 'hb_deck', { ...NC, color: '#666a65' });
  // ribs on its sides, a walkway band, girders below
  w._free = true;
  for (let x = D.x0 + 1; x < D.x1; x += 2.25) for (const [z, s] of [[D.z0, -1], [D.z1, 1]]) w.B(x - 0.09, U + 0.2, Math.min(z, z + s * 0.24), x + 0.09, Y - 0.25, Math.max(z, z + s * 0.24), 'hb_hull', { ...NC, color: dark });
  for (let z = D.z0 + 1; z < D.z1; z += 2.25) for (const [x, s] of [[D.x0, -1], [D.x1, 1]]) w.B(Math.min(x, x + s * 0.24), U + 0.2, z - 0.09, Math.max(x, x + s * 0.24), Y - 0.25, z + 0.09, 'hb_hull', { ...NC, color: dark });
  for (const y of [U + 0.1, Y - 0.22]) for (const [z, s] of [[D.z0, -1], [D.z1, 1]]) w.B(D.x0 - 0.28, y, Math.min(z, z + s * 0.3), D.x1 + 0.28, y + 0.2, Math.max(z, z + s * 0.3), 'hb_hull', { ...NC, color: '#75786f' });
  for (const y of [U + 0.1, Y - 0.22]) for (const [x, s] of [[D.x0, -1], [D.x1, 1]]) w.B(Math.min(x, x + s * 0.3), y, D.z0, Math.max(x, x + s * 0.3), y + 0.2, D.z1, 'hb_hull', { ...NC, color: '#75786f' });
  for (let x = D.x0 + 3; x < D.x1; x += 5.5) if (x < hx0 - 0.5 || x > hx1 + 0.5) w.B(x - 0.2, U - 0.55, D.z0 + 0.3, x + 0.2, U, D.z1 - 0.3, 'hb_hull', { ...NC, color: '#50534e' });
  w._free = false;
  // flame hole: scorched plate, a rail round it
  for (const [x0, z0, x1, z1] of T.minus([hx0 - 0.4, hz0 - 0.4, hx1 + 0.4, hz1 + 0.4], D.hole)) w.B(x0, Y, z0, x1, Y + 0.06, z1, 'rust', NC);
  if (w.traces.on) for (let i = 0; i < 10; i++) { const a = i * 0.63; w.traces.floor('soot', 54 + Math.cos(a) * 6.6, -24 + Math.sin(a) * 6.8, 5, 5, a, { y: Y + 0.012, a: 0.85 }); }
  T.rail2(hx0 - 0.6, hz0 - 0.6, hx1 + 0.6, hz0 - 0.6, Y); T.rail2(hx0 - 0.6, hz1 + 0.6, hx1 + 0.6, hz1 + 0.6, Y); T.rail2(hx0 - 0.6, hz0 - 0.6, hx0 - 0.6, hz1 + 0.6, Y); T.rail2(hx1 + 0.6, hz0 - 0.6, hx1 + 0.6, hz1 + 0.6, Y);
  // hold-down posts carrying the rocket
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = 54 + dx * 2.2, z = -24 + dz * 2.2; K.bar([54 + dx * 4.1, Y - 1.2, -24 + dz * 4.6], [x, ROCKET.y + 0.05, z], 0.8, '#6d5a49'); w.C(x, ROCKET.y - 0.5, z, 0.9, 0.55, 0.9, 'hb_hull', { color: '#5d5148' }); }
  // two tail masts
  for (const s of [-1, 1]) { const x = 54 + s * 5.4; w.C(x, Y, -17.6, 1.2, 4.2, 1.2, 'hb_hull', { color: '#8d9089' }); w.C(x, Y + 4.2, -17.6, 1.5, 0.7, 1.5, 'hb_hull', { color: dark }); w._free = true; for (let i = 0; i < 3; i++) K.rod([x - s * 0.5, Y + 3.2 + i * 0.35, -18 - i * 0.15], [54 + s * 2.4, ROCKET.y + 2.2 + i * 0.3, -22.6], 0.09, 0.09, '#2a2b2b'); w._free = false; }
  // outer rail with gaps at the two stairs
  const S = [[D.x0 + 0.15, D.z0 + 0.15, D.x1 - 0.15, D.z0 + 0.15], [D.x0 + 0.15, D.z1 - 0.15, D.x1 - 0.15, D.z1 - 0.15], [D.x0 + 0.15, D.z0 + 0.15, D.x0 + 0.15, -21.2], [D.x0 + 0.15, -18.8, D.x0 + 0.15, D.z1 - 0.15], [D.x1 - 0.15, D.z0 + 0.15, D.x1 - 0.15, -29.2], [D.x1 - 0.15, -26.8, D.x1 - 0.15, D.z1 - 0.15]];
  for (const q of S) T.rail2(...q, Y);
  for (const [x, s, z, dir, zl] of [[38.9, -1, -10.8, 'n', -20], [69.1, 1, -37.2, 's', -28]]) {      // stairs up the flanks, a landing at the deck
    const len = T.steel(x, z, dir, 1.6, Y - PAD_Y, PAD_Y); const ze = z + (dir === 'n' ? -len : len), a = Math.min(ze, zl + (dir === 'n' ? -1.2 : 1.2)), b = Math.max(ze, zl + (dir === 'n' ? -1.2 : 1.2));
    w.B(x - 0.9, Y - 0.2, a, x + 0.9 + (s < 0 ? 0.3 : 0), Y, b, 'hb_deck', { color: '#70746e' }); if (s > 0) w.B(x - 1.2, Y - 0.2, a, x - 0.9, Y, b, 'hb_deck', { color: '#70746e' }); T.rail2(x + s * 0.8, a, x + s * 0.8, b, Y); const e = dir === 'n' ? a : b; T.rail2(x - 0.8, e, x + 0.8, e, Y);
    for (const zz of [a + 0.2, b - 0.2]) K.bar([x + s * 0.7, PAD_Y, zz], [x + s * 0.7, Y - 0.2, zz], 0.16, '#5c605b');
  }
  // deck furniture: a purge cabin, hose reels, a crate or two, work light
  w.C(44.4, Y, -34.8, 3.0, 2.5, 2.4, 'hb_corr', { color: '#8f9a96' }); w.C(44.4, Y + 2.5, -34.8, 3.3, 0.12, 2.7, 'hb_deck', { color: '#5b605c' }); K.sign('窒素置換装置', 44.4, Y + 1.8, -33.6, 's', 1.7, 0.36, { bg: '#2f4a3a' });
  T.crate(65.6, -9.2, 1.2, 1.2, Y); T.crate(64.2, -8.9, 1.0, 0.9, Y); if (w.props.has('gascyl')) for (let i = 0; i < 4; i++) w.props.add('gascyl', 65.8, Y, -33.6 + i * 0.45, i);
  w.B(65.4, Y, -33.9, 66.2, Y + 1.5, -31.9, 'metal', { visible: !w.props.has('gascyl') });
  w.lootAt('toolbox', 46.9, Y, -34.4, PI / 2); w.lootAt('military', 64.6, Y, -20.2, -PI / 2); w.lootAt('crate', 43.2, Y, -9.0, PI);
  for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; rt.jets.push([54 + Math.cos(a) * 5.6, Y + 0.8, -24 + Math.sin(a) * 6, -Math.cos(a), -Math.sin(a)]); }
}

// ------------------------------------------------------------ umbilical tower
function tower(w, K, T) {
  const { x0, z0, x1, z1 } = TOWER, B = DECK.y, H = 4, N = 12, red = '#94463a', gr = '#7d8580';
  const C = [[x0 + 0.3, z0 + 0.3], [x1 - 0.3, z0 + 0.3], [x1 - 0.3, z1 - 0.3], [x0 + 0.3, z1 - 0.3]];
  w._free = true;
  for (let k = 0; k < N; k++) {
    const y = B + k * H, col = k > 8 ? red : gr;
    for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4]; K.bar([a[0], y, a[1]], [a[0], y + H, a[1]], 0.42, col); K.bar([a[0], y + H - 0.15, a[1]], [b[0], y + H - 0.15, b[1]], 0.26, col); if (k > 2 || i === 2) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; K.bar([a[0], y + 0.1, a[1]], [m[0], y + H - 0.2, m[1]], 0.14, col); K.bar([b[0], y + 0.1, b[1]], [m[0], y + H - 0.2, m[1]], 0.14, col); } }
    if (k >= 3) { w.B(x0 + 0.2, y - 0.06, z0 + 0.2, x1 - 0.2, y, z1 - 0.2, 'hb_deck', { ...NC, color: '#5d625e' }); for (const [a, b] of [[C[0], C[1]], [C[1], C[2]], [C[3], C[0]]]) for (const h of [0.55, 1.05]) K.bar([a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.05, '#a88a34'); }
  }
  w._free = false; for (const c of C) w.C(c[0], B, c[1], 0.44, 13, 0.44, 'metal', { visible: false });
  // lower levels one can climb: two floors with the stair changing sides
  const lv = (k, hole, sx, dir, sz) => { const y = B + k * H; T.deck(x0 + 0.1, z0 + 0.1, x1 - 0.1, z1 - 0.1, y, { hole }); T.steel(sx, sz, dir, 1.3, H, y - H, { run: 0.25 });
    T.rail2(x0 + 0.2, z0 + 0.2, x1 - 0.2, z0 + 0.2, y); T.rail2(x0 + 0.2, z1 - 0.2, x1 - 0.2, z1 - 0.2, y); T.rail2(x0 + 0.2, z0 + 0.2, x0 + 0.2, z1 - 0.2, y); T.rail2(x1 - 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2, y); };
  // first flight north along the east side, second south along the west side, a metre of deck before and after each
  lv(1, [x1 - 1.9, z1 - 4.9, x1 - 0.4, z1 - 0.5], x1 - 1.15, 'n', z1 - 0.6); lv(2, [x0 + 0.4, z0 + 1.3, x0 + 1.9, z0 + 5.6], x0 + 1.15, 's', z0 + 1.3);
  T.rail2(x1 - 2.0, z1 - 4.9, x1 - 2.0, z1 - 0.3, B + H); T.rail2(x0 + 2.0, z0 + 1.3, x0 + 2.0, z0 + 5.6, B + 2 * H); T.rail2(x0 + 0.3, z0 + 1.2, x0 + 2.0, z0 + 1.2, B + 2 * H);
  w.B(x0, B + 3 * H - 0.2, z0, x1, B + 3 * H, z1, 'hb_deck', { color: '#5d625e' });
  // lift shaft, risers and cable ladders up the back
  w._free = true; w.B(53, B, z1 - 1.9, 55, B + N * H + 2.6, z1 - 0.2, 'hb_corr', { ...NC, color: '#8c918c' }); for (let i = 0; i < 5; i++) K.rod([56 + i * 0.32, B, z1 - 0.05], [56 + i * 0.32, B + (N - 1 - i) * H, z1 - 0.05], 0.09 + (i % 2) * 0.05, 0.09 + (i % 2) * 0.05, ['#b7b6ae', '#7a3a30', '#b7b6ae', '#3f5f72', '#8b8c86'][i]);
  // service arms: trusses reaching the rocket, a bellows at the end; the top one swung away
  const az = z0 + 0.45, arm = (y, x, ze, half = 0.9, col = '#7c847f') => { const n = 4; for (const s of [-half, half]) for (const dy of [0, 1.9]) K.bar([x + s, y + dy, az], [x + s, y + dy, ze], 0.16, col); for (let i = 0; i < n; i++) { const a = az + (ze - az) * i / n, b = az + (ze - az) * (i + 1) / n; for (const s of [-half, half]) { K.bar([x + s, y, a], [x + s, y + 1.9, b], 0.09, col); K.bar([x + s, y, b], [x + s, y + 1.9, b], 0.09, col); } K.bar([x - half, y, b], [x + half, y, b], 0.1, col); } w.B(x - half, y - 0.05, ze, x + half, y, az, 'hb_deck', { ...NC, color: '#5d625e' }); K.rod([x, y + 1, ze], [x, y + 1, ze - 0.5], 0.75, 0.6, '#35373a'); };
  arm(B + 21, 54, -20.6); arm(B + 33, 54, -20.9, 0.9); arm(B + 40, 52.4, -20.4, 0.6, red);
  // hammerhead crane on top
  const Y = B + N * H; K.rod([54, Y, -10.5], [54, Y + 5, -10.5], 0.7, 0.6, red, { seg: 12 }); for (const s of [-0.5, 0.5]) { K.bar([54 + s, Y + 5, -4], [54 + s, Y + 5, -26], 0.2, red); K.bar([54 + s, Y + 6.2, -7], [54 + s, Y + 6.2, -14], 0.16, red); } for (let z = -25; z < -4; z += 2) K.bar([53.5, Y + 5, z], [54.5, Y + 5, z + 1], 0.09, red); w.B(53, Y + 4.4, -5.2, 55, Y + 5.6, -3.8, 'concrete', NC); K.bar([54, Y + 9, -10.5], [54, Y + 5.2, -24], 0.07, '#4a3a34'); K.bar([54, Y + 9, -10.5], [54, Y + 5.2, -5], 0.07, '#4a3a34'); K.bar([54, Y + 5, -10.5], [54, Y + 9, -10.5], 0.3, red); K.bar([54, Y + 5, -20], [54, Y - 2, -20], 0.05, '#1c1c1c');
  w._free = false;
  w.B(53, B, z1 - 1.9, 55, B + 13, z1 - 0.2, 'metal', { visible: false });
  w.lootAt('weaponbox', 51.3, B + H, z0 + 0.66, PI); w.lootAt('medcase', 56.8, B + 2 * H, z0 + 0.9, 0); w.lootAt('computer', 54.4, B + 2 * H, z1 - 2.6, PI);
  // a lamp on every landing, red lights at the corners of the top; they glow after dark
  w._free = true; if (w.props.on) { for (let k = 3; k < N; k++) for (const [a, b] of [[x0 + 0.5, z0 + 0.35], [x1 - 0.5, z0 + 0.35], [x0 + 0.9, z1 - 0.3], [x1 - 0.9, z1 - 0.3]]) if (w.hash(k, a) > 0.22) w.B(a - 0.5, B + k * H + H - 0.46, b - 0.07, a + 0.5, B + k * H + H - 0.32, b + 0.07, 'tlampN', { ...NC, color: '#fff' }); } w._free = false;
  T.L.halo(54, Y + 9.3, -10.5, 3, '#ff5a40', 2.4); for (const y of [B + 3.2, B + 7.2]) { bulkhead(w, K, T, x0 + 0.6, y, z0 + 0.5, 0, -1, 4, 13); }
}

// ------------------------------------------------------------ the rocket 「鵲」 No. 4
let RM = null;
/** One picture round the whole vehicle: u = round it, v = height from the engines (0) to the nose (1). */
function rocketMat() {
  if (RM) return RM; const R = mulberry32(9041);
  const map = canvasTexture(2048, (c, W, H) => {
    const Y = (v) => H * (1 - v), band = (v0, v1, col) => { c.fillStyle = col; c.fillRect(0, Y(v1), W, Y(v0) - Y(v1)); };
    band(0, 0.055, '#6d6a62'); band(0.055, 0.50, '#a8743f'); band(0.50, 0.575, '#d2d0c8'); band(0.575, 0.72, '#ad7a45'); band(0.72, 1, '#d6d4cc');
    for (let i = 0; i < 9000; i++) { const y = Y(0.055 + R() * 0.665), l = 6 + R() * 26; c.fillStyle = `rgba(${R() < 0.5 ? '70,38,16' : '222,170,112'},${R() * 0.12})`; c.fillRect(R() * W, y, l, 2 + R() * 7); }      // sprayed foam: lumpy, sanded in patches
    for (const v of [0.055, 0.16, 0.27, 0.385, 0.50, 0.575, 0.65, 0.72, 0.84]) { c.fillStyle = 'rgba(40,34,28,0.55)'; c.fillRect(0, Y(v), W, 5); c.fillStyle = 'rgba(255,240,214,0.18)'; c.fillRect(0, Y(v) + 5, W, 3); }
    for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(60,54,46,0.35)'; c.fillRect(i * W / 16, Y(0.575), 2, Y(0.50) - Y(0.575)); } for (const x of [0, 0.5]) { c.fillStyle = 'rgba(50,48,44,0.5)'; c.fillRect(x * W, 0, 4, Y(0.72)); }      // panels of the interstage, the split of the fairing
    c.fillStyle = '#26282a'; c.fillRect(0, Y(0.545), W, 34); 
    const word = (t, u, v, s, col, step) => { c.save(); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${s}px "Hiragino Mincho ProN","Hiragino Kaku Gothic ProN","Noto Sans JP",serif`; [...t].forEach((q, i) => { c.save(); c.translate(u * W, Y(v) + i * step); c.scale(1.55, 1); c.fillText(q, 0, 0); c.restore(); }); c.restore(); };
    for (const u of [0.12, 0.62]) { word('鵲', u, 0.815, 170, '#1d2022', 0); word('天ノ岬', u + 0.0, 0.70, 74, 'rgba(238,232,218,0.85)', 84); word('四号', u, 0.43, 120, 'rgba(238,232,218,0.82)', 136); }
    // magpie wing: two black sweeps on the fairing
    for (const u of [0.12, 0.62]) { c.fillStyle = '#1d2022'; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo((u - 0.10) * W, Y(0.755) + k * 13); c.quadraticCurveTo(u * W, Y(0.765) + k * 13, (u + 0.11 - k * 0.016) * W, Y(0.785) + k * 13); c.lineTo((u + 0.10 - k * 0.016) * W, Y(0.783) + k * 13 + 7); c.quadraticCurveTo(u * W, Y(0.763) + k * 13 + 7, (u - 0.10) * W, Y(0.755) + k * 13 + 6); c.fill(); } }
    for (let i = 0; i < 420; i++) { const x = R() * W, y = Y([0.98, 0.84, 0.72, 0.575, 0.5, 0.385, 0.27][Math.floor(R() * 7)]) + 4, l = 60 + R() * R() * 620, g = c.createLinearGradient(0, y, 0, y + l), a = 0.05 + R() * 0.20; g.addColorStop(0, `rgba(44,36,26,${a})`); g.addColorStop(1, 'rgba(44,36,26,0)'); c.fillStyle = g; c.fillRect(x, y, 3 + R() * 16, l); }      // eleven years of rain and gull droppings
    for (let i = 0; i < 46; i++) { const x = R() * W, y = Y(0.06 + R() * 0.64), s = 8 + R() * 34; c.fillStyle = `rgba(206,196,170,${0.35 + R() * 0.4})`; c.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28, r = s * (0.5 + R() * 0.6); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6); } c.fill(); }      // foam broken off down to the primer
  });
  map.anisotropy = 8; RM = new THREE.MeshStandardMaterial({ map, roughness: 0.72, metalness: 0.04 }); weatherSurface(RM, 'prim');
  // after dark the floodlights of the mound stand on the vehicle: the same picture, brighter from below and from four sides (glows by itself, costs no lamp)
  RM.emissiveMap = canvasTexture(1024, (c, W, H) => {
    c.drawImage(map.image, 0, 0, W, H); const im = c.getImageData(0, 0, W, H), d = im.data;
    for (let j = 0; j < H; j++) { const v = 1 - j / H, up = 0.16 + 0.95 * Math.exp(-(((v - 0.30) / 0.30) ** 2)) + 0.30 * Math.exp(-(((v - 0.86) / 0.12) ** 2)); for (let i = 0; i < W; i++) { const a = i / W * Math.PI * 2, s = 0.30 + 0.70 * Math.max(0, Math.cos(2 * a + 0.7)) ** 1.4, k = Math.min(1, up * s), o = (j * W + i) * 4; d[o] *= k; d[o + 1] *= k * 0.97; d[o + 2] *= k * 0.88; } }
    c.putImageData(im, 0, 0);
  });
  RM.emissive = new THREE.Color('#ffffff'); RM.emissiveIntensity = 1.15; return RM;
}
function rocket(w, K) {
  const { x, z, y } = ROCKET, L = 47.5, R0 = 2.6, prof = [[0.0, 0], [2.35, 0], [R0, 1.4], [R0, 23.6], [2.62, 23.7], [2.62, 27.3], [R0, 27.4], [R0, 34.2], [2.78, 35.0], [2.78, 40.2], [2.62, 42.2], [2.2, 44.2], [1.55, 45.9], [0.75, 47.1], [0.25, 47.45], [0, 47.5]];
  const lathe = (P, seg, v0 = 0, v1 = 1, h = L) => { const g = new THREE.LatheGeometry(P.map(([r, q]) => new THREE.Vector2(r, q)), seg), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setY(i, v0 + (v1 - v0) * p.getY(i) / h); return g; };
  const add = (g, px, py, pz) => { const m = new THREE.Mesh(g, rocketMat()); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; w.objects.add(m); return m; }; { const m = rocketMat(); w.nightMats ||= []; if (!w.nightMats.includes(m)) w.nightMats.push(m); }
  add(lathe(prof, 56), x, y, z).rotation.y = PI * 0.75;
  // strap-on boosters: white, soot at the skirt (their picture is the fairing's part)
  const bp = [[0, 0], [1.5, 0], [1.25, 1.6], [1.25, 13.6], [1.05, 15.2], [0.6, 16.6], [0.12, 17.4], [0, 17.45]];
  for (const s of [-1, 1]) { add(lathe(bp, 32, 0.86, 0.99, 17.45), x + s * (R0 + 1.45), y - 0.2, z); w.disc(x + s * (R0 + 1.45), z, 1.25, y - 0.2, 16); for (const h of [2.2, 12.4]) K.bar([x + s * R0, y + h, z], [x + s * (R0 + 0.4), y + h, z], 0.35, '#5a5b58'); w._free = true; K.rod([x + s * (R0 + 1.45), y - 1.3, z], [x + s * (R0 + 1.45), y - 0.2, z], 0.95, 0.6, '#3b3632'); w._free = false; }
  w.disc(x, z, R0, y, 30); w._free = true;
  K.rod([x, y - 1.9, z], [x, y + 0.1, z], 1.05, 0.5, '#4d4640'); K.rod([x + R0 + 0.12, y + 1.5, z + 0.9], [x + R0 + 0.12, y + 23.4, z + 0.9], 0.16, 0.16, '#c5c2b8'); K.rod([x - 1.1, y + 1.5, z + R0 + 0.05], [x - 1.1, y + 34, z + R0 + 0.05], 0.12, 0.12, '#c5c2b8'); w._free = false;
}

// ------------------------------------------------------------ yard masts with lamps, one at every corner of the mound that has no lightning mast
function masts(w, K, T) {
  for (const [x, z] of [[27, -50.5], [30, -8]]) { K.rod([x, PAD_Y, z], [x, PAD_Y + 17, z], 0.22, 0.12, '#6f7470', { seg: 10 }); w.C(x, PAD_Y - 0.1, z, 0.9, 0.5, 0.9, 'concrete'); w.C(x, PAD_Y + 0.4, z, 0.4, 16.4, 0.4, 'metal', { visible: false, noNav: true }); w._free = true; for (const d of [-0.8, 0, 0.8]) { w.B(x + d - 0.28, PAD_Y + 16.8, z - 0.2, x + d + 0.28, PAD_Y + 17.2, z + 0.24, 'paint', { ...NC, color: '#4a4e4b' }); w.B(x + d - 0.22, PAD_Y + 16.78, z - 0.14, x + d + 0.22, PAD_Y + 16.8, z + 0.18, w.props.on ? 'tlampN' : 'paint', { ...NC, color: '#ddd' }); } w._free = false; T.L.halo(x, PAD_Y + 16.7, z, 4.4, '#f6efdc', 2.4); T.L.spot(x, PAD_Y + 16.5, z, 34, 38, true, true); }
  if (K.wires) for (const [a, b] of [[[29, 65, 5], [79, 65, 5]], [[79, 65, 5], [79, 65, -49]], [[29, 65, 5], [79, 65, -49]]]) K.wires.add(a, b, 2.2, 0.03, '#2b2c2d');
}

// ------------------------------------------------------------ propellant farm: hydrogen in the north-east, oxygen in the south-east
function farm(w, K, T) {
  const bund = (x0, z0, x1, z1, gap) => { const t = 0.35, h = 1.15, L = [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]; L.forEach(([a, b, c, d], i) => { const X = b === d, m = X ? (a + c) / 2 : (b + d) / 2, g = gap[i] ?? 1.5, P = X ? [[a, m - g], [m + g, c]] : [[b, m - g], [m + g, d]]; for (const [p, q] of P) { if (q - p < 0.2) continue; if (X) { w.B(p, 0, b - t / 2, q, h, b + t / 2, 'concrete'); w.B(p, h, b - t / 2 - 0.05, q, h + 0.08, b + t / 2 + 0.05, 'concrete', { noNav: true }); } else { w.B(a - t / 2, 0, p, a + t / 2, h, q, 'concrete'); w.B(a - t / 2 - 0.05, h, p, a + t / 2 + 0.05, h + 0.08, q, 'concrete', { noNav: true }); } } }); };
  T.sphere(84, -82, 7, 10, { text: '液体水素', face: 's' }); bund(74, -92, 94, -72, [1.5, 1.5, 1.5, 1.5]);
  T.sphere(91, 50, 6, 8.6, { text: '液体酸素', face: 'n' }); bund(82, 41.5, 99, 59, [1.5, 1.5, 1.5, 1.5]);
  const G = (x, z) => topH(x, z);
  T.pipe([[84, 3.2, -82], [80.5, 1.7, -72.6], [78, 1.7, -67], [73, 6.4, -53], [70.5, 6.4, -39], [66.5, 6.4, -36]], 0.24, '#bdbcb4', { legs: 6, ground: G }); T.pipe([[82, 3.0, -80], [79.2, 1.15, -72.6], [77, 1.15, -67], [72.2, 5.9, -53], [69.8, 5.9, -39], [66, 5.9, -34]], 0.12, '#9c9d97');
  T.pipe([[91, 2.6, 50], [88.8, 1.7, 41], [86, 1.7, 23], [81, 6.4, 9.4], [72, 6.4, 0], [66, 7.4, -5]], 0.22, '#bdbcb4', { legs: 6, ground: G });
  // vaporizers: rows of finned tubes
  w._free = true;
  for (const [x, z] of [[96.5, -70], [103, 46]]) { for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) { const px = x - 1.5 + i * 0.5, pz = z - 0.6 + j * 0.6; K.rod([px, 0.5, pz], [px, 3.2, pz], 0.045, 0.045, '#a3a59f'); w.B(px - 0.17, 0.6, pz - 0.012, px + 0.17, 3.1, pz + 0.012, 'paint', { ...NC, color: '#a9aba5' }); w.B(px - 0.012, 0.6, pz - 0.17, px + 0.012, 3.1, pz + 0.17, 'paint', { ...NC, color: '#9b9d98' }); } w.B(x - 1.9, 0, z - 1.0, x + 1.9, 0.5, z + 1.0, 'concrete'); w.B(x - 1.75, 0.5, z - 0.85, x + 1.75, 3.2, z + 0.85, 'metal', { visible: false }); K.bar([x - 1.8, 3.2, z - 0.8], [x + 1.8, 3.2, z - 0.8], 0.1, '#6f7470'); K.bar([x - 1.8, 3.2, z + 0.8], [x + 1.8, 3.2, z + 0.8], 0.1, '#6f7470'); }
  w._free = false;
  // nitrogen bottles as long as a lorry, on saddles
  for (let i = 0; i < 5; i++) { const a = i < 3 ? 0 : 1, z = 43.6 + (i % 3) * 1.35 + (a ? 0.67 : 0), y = 0.95 + a * 1.17; w._free = true; K.rod([64.4, y, z], [71.4, y, z], 0.55, 0.55, i % 2 ? '#8f9691' : '#a4a9a3'); K.rod([64.4, y, z], [64.05, y, z], 0.55, 0.2, '#8f9691'); K.rod([71.4, y, z], [71.75, y, z], 0.55, 0.2, '#8f9691'); K.rod([71.7, y, z], [72.0, y, z], 0.05, 0.05, '#7c6a3a'); w._free = false; }
  for (const x of [65.8, 70.0]) w.B(x - 0.2, 0, 42.9, x + 0.2, 0.5, 47.0, 'concrete'); w.B(64.1, 0.4, 43.1, 71.7, 1.5, 46.9, 'metal', { visible: false }); w.B(64.1, 1.5, 43.8, 71.7, 2.65, 46.2, 'metal', { visible: false });
  K.sign('高圧窒素', 67.9, 2.95, 47.1, 's', 2.4, 0.5, { bg: '#2f4a3a' }); for (const x of [66.8, 69.0]) K.bar([x, 0, 47.05], [x, 3.15, 47.05], 0.08, '#5c605b');
  // valve hut beside each tank, a tanker still coupled up
  T.room({ x0: 95.6, z0: -88, x1: 99.4, z1: -80, h: 3, mat: 'hb_wall', color: '#b9b7ac', doors: { s: [{ at: 97.5, w: 1.6 }] }, wins: { w: [{ at: -84, w: 1.2 }] }, style: 'stock' });
  w.lootAt('toolbox', 96.2, 0, -84.4, PI / 2); w.lootAt('filing', 98.9, 0, -87.2, -PI / 2);
  if (w.props.has('tanker')) w.model('tanker', 76.5, 0, 50, 0, () => w.C(76.5, 0.3, 50, 2.5, 2.9, 8.8, 'metal'), { tint: '#c4c4bc' }); else w.C(76.5, 0.3, 50, 2.5, 2.9, 8.8, 'metal');
  w.lootAt('crate', 88, 0, -90.8, 0); w.lootAt('medcase', 97.6, 0, 57.8, PI); w.lootAt('toolbox', 83.2, 0, 57.6, PI / 2); w.lootAt('jacket', 101, 0, 19.2, 0.6);
  K.sign('火気厳禁', 87.8, 0.62, -71.8, 's', 2.0, 0.6, { bg: '#b8b6ac', fg: '#9a2a22' }); K.sign('火気厳禁', 86.2, 0.62, 41.3, 'n', 2.0, 0.6, { bg: '#b8b6ac', fg: '#9a2a22' });
  for (const [x, z] of [[73.2, -72], [81.3, 41]]) T.lampPost(x, z, 7);
}

// ------------------------------------------------------------ deluge water tower
function waterTower(w, K, T) {
  const x = 6, z = -74, H = 30, n = 6, P = (i, y) => { const a = (i + 0.5) / n * PI * 2, r = 5.6 - 1.4 * y / H; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) { K.rod(P(i, 0), P(i, H), 0.34, 0.28, '#a9aba4', { seg: 12 }); const f = P(i, 0); w.C(f[0], -0.1, f[2], 1.4, 0.5, 1.4, 'concrete'); w._free = true; for (const [a, b] of [[0.4, 10], [10, 20], [20, 29]]) { K.bar(P(i, a), P(i + 1, b), 0.09, '#8b8e87'); K.bar(P(i + 1, a), P(i, b), 0.09, '#8b8e87'); K.bar(P(i, b), P(i + 1, b), 0.18, '#a9aba4'); } w._free = false; }
  const g = new THREE.LatheGeometry([[0, 0], [1.4, 0.1], [3.4, 1.2], [5.0, 2.9], [5.7, 5.0], [5.7, 7.4], [5.0, 9.0], [3.2, 10.2], [1.2, 10.7], [0, 10.8]].map(([r, y]) => new THREE.Vector2(r, y)), 40), p = g.attributes.position, nn = g.attributes.normal, I = g.index, F = K.rf['solid#'] ||= { p: [], u: [], c: [], n: [] }, A = new THREE.Color('#bfbfb7'), B = new THREE.Color('#6f6a5c'), c = new THREE.Color();
  for (let i = 0; i < I.count; i++) { const k = I.getX(i); c.copy(A).lerp(B, Math.max(0, 0.6 - p.getY(k) / 6)); F.p.push(x + p.getX(k), H + p.getY(k), z + p.getZ(k)); F.n.push(nn.getX(k), nn.getY(k), nn.getZ(k)); F.u.push(0, p.getY(k) / 4); F.c.push(c.r, c.g, c.b); }
  w._free = true; K.rod([x, 0, z], [x, H + 0.3, z], 0.85, 0.85, '#a3a59e'); w._free = false; w.disc(x, z, 0.85, 0, H); w.C(x, 0, z, 2.6, 0.4, 2.6, 'concrete');
  for (const a0 of [PI / 2, -PI / 2, PI]) T.stencil('消音注水塔', (u, v) => { const a = a0 - (u - 0.5) * 1.7; return [x + Math.cos(a) * 5.73, H + 5.15 + v * 2.1, z + Math.sin(a) * 5.73, Math.cos(a), 0, Math.sin(a)]; }, '#2f4c60', 16, 1);
  T.pipe([[x, 0.9, z + 0.6], [x, 0.9, z + 10], [30, 0.9, -64.6]], 0.5, '#8f938d'); T.pipe([[30, 0.9, -64.6], [38, 6.0, -53.4], [38, 6.0, -44], [41, 6.4, -39]], 0.5, '#8f938d', {});
  w.lootAt('toolbox', 9.4, 0, -76.4, -PI / 2);
}
