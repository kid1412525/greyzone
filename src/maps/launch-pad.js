// ============================================================
// GREYZONE — 天ノ岬射場: launch mound, flame trench, rooms in the mound, mobile launcher with tower and rocket, propellant farm,
// water tower, lightning masts (called from launch.js).
// ============================================================
import * as THREE from 'three';
import { slabs } from './launch-detail.js';
import { canvasTexture } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { weatherSurface } from '../surface-fx.js';
import { addLockedRoom } from '../doors.js';
import { padFloor } from './launch-deck.js';
import { launchHeight, topH, retain, lids, CUTS, PAD, PAD_Y, TRENCH, TRENCH_RAMP, TRENCH_Y, STAIR_L, STAIR_R, LAND_L, LAND_R, ROOM_A, ROOM_B, ROOM_C, PASS_W, PASS_E, DOOR_A, DOOR_B, DOOR_C, LID } from './launch-ground.js';

import { pump, flange, valve, wheel, gauge, hangers, gutter, tubes, table, place, sheetOf, bunkerRoom } from './launch-rooms.js';
import { YARD } from './launch-shade.js';
import { floodMats, floodStands, floodLit, lit, list } from './launch-flood.js';

const PI = Math.PI, NC = { collide: false };
export const ROCKET = { x: 54, z: -24, y: 12.4 };
export const DECK = { x0: 40, z0: -38, x1: 68, z1: -6, y: 11, under: 7.8, hole: [50, -28.5, 58, -19.5] };
const TOWER = { x0: 50, z0: -14, x1: 58, z1: -7 };

export function buildPad(w, K, T, rt) {
  floodMats(w, K); mound(w, K, T); padFloor(w, K, T); slopes(w, K, T); trench(w, K, T); rooms(w, K, T, rt); lit(K, () => { launcher(w, K, T, rt); tower(w, K, T); rocket(w, K, T); tail(w, K, T); }); floodStands(w, K, T); pools(w);
  // lightning masts: thick enough to read against the sky, a working platform, red obstruction lights at two heights and on the spike
  for (const [x, z] of [[29, 5], [79, 5], [79, -49]]) { lit(K, () => { T.mast(x, PAD_Y, z, 60, 2.6, 0.5, 16, { leg: 0.24, brace: 0.115 }); w._free = true; K.rod([x, 64.9, z], [x, 71, z], 0.11, 0.03, '#b9b8b0'); for (const [y, r] of [[35, 1.65], [64.9, 0.75]]) { K.quad([x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r], '#5d625e'); for (const h of [0.55, 1.05]) for (const [a, b, c, d] of [[-r, -r, r, -r], [r, -r, r, r], [r, r, -r, r], [-r, r, -r, -r]]) K.bar([x + a, y + h, z + b], [x + c, y + h, z + d], 0.06, '#a8443a');  for (const a of [-r, r]) for (const b of [-r, r]) K.bar([x + a, y, z + b], [x + a, y + 1.05, z + b], 0.06, '#a8443a'); K.bar([x - r, y + 0.02, z], [x + r, y + 0.02, z], 0.12, '#8a8f8a'); K.bar([x, y + 0.02, z - r], [x, y + 0.02, z + r], 0.12, '#8a8f8a'); } w._free = false; });
    for (const [y, r, s] of [[35, 1.65, 3.4], [64.9, 0.75, 4.2]]) for (const q of [-1, 1]) beacon(w, K, T, x + q * r, y + 1.05, z + q * r, s); }
  lit(K, () => masts(w, K, T)); farm(w, K, T); waterTower(w, K, T);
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

/** Emergency lamp on a short post: a steel box with a wired glass that looks at (nx, nz); it burns after dark whatever else has failed. */
export function bollard(w, K, T, x, y, z, nx, nz, p = 5, r = 14) {
  const X = Math.abs(nx) > 0.5, B = (o0, o1, a, y0, y1, m, col) => { const A = [x + nx * o0 - (X ? 0 : a), z + nz * o0 - (X ? a : 0)], C = [x + nx * o1 + (X ? 0 : a), z + nz * o1 + (X ? a : 0)]; w.B(Math.min(A[0], C[0]), y + y0, Math.min(A[1], C[1]), Math.max(A[0], C[0]), y + y1, Math.max(A[1], C[1]), m, { collide: false, color: col }); };
  w.C(x, y - 0.25, z, 0.34, 0.33, 0.34, 'concrete', { collide: false }); K.rod([x, y, z], [x, y + 0.95, z], 0.05, 0.05, '#6b706b'); B(-0.10, 0.09, 0.17, 0.86, 1.14, 'paint', '#8a7a2c'); B(0.09, 0.115, 0.135, 0.90, 1.10, w.props.on ? 'tlampN' : 'paint', '#ffe2b0'); w._free = true; for (const a of [0.95, 1.05]) B(0.112, 0.128, 0.16, a - 0.008, a + 0.008, 'paint', '#3a3d39'); w._free = false; B(-0.12, 0.20, 0.19, 1.14, 1.165, 'paint', '#5c5f58');
  w.B(x - 0.15, y - 0.2, z - 0.15, x + 0.15, y + 1.16, z + 0.15, 'metal', { visible: false, noNav: true }); T.L.spot(x + nx * 0.6, y + 1.05, z + nz * 0.6, p, r, false, true); T.L.halo(x + nx * 0.16, y + 1.0, z + nz * 0.16, 1.1, '#ffd9a0', 1.5);
}
/** Red obstruction light: a base, a ribbed red glass, a cap. */
function beacon(w, K, T, x, y, z, s = 3) {
  w._free = true; K.rod([x, y, z], [x, y + 0.14, z], 0.13, 0.13, '#4a4e4b'); K.rod([x, y + 0.42, z], [x, y + 0.48, z], 0.14, 0.09, '#4a4e4b'); if (w.props.on) { w.M.ln_red ||= REDM ||= new THREE.MeshStandardMaterial({ color: '#7a1c14', emissive: new THREE.Color('#ff2a14'), emissiveIntensity: 5, roughness: 0.35 }); list(w, w.M.ln_red); K.rod([x, y + 0.14, z], [x, y + 0.42, z], 0.12, 0.12, '#ffffff', { mat: 'ln_red#t', caps: false, seg: 12 }); } else K.rod([x, y + 0.14, z], [x, y + 0.42, z], 0.12, 0.12, '#8a241a'); w._free = false; T.L.halo(x, y + 0.28, z, s, '#ff4a30', 2.2);
}
let REDM = null;

// ------------------------------------------------------------ the four slopes of the mound: slabs, joints, weep holes, gutter, stairs, spray line, guard rail
const SIDE = {      // P(a, d): a along the edge, d metres down the slope (0 = kerb, 12 = foot)
  s: { a0: PAD.x0, a1: PAD.x1, P: (a, d, h = 0) => [a, 5 - d * 5 / 12 + h, PAD.z1 + d], rot: 0, in: (a) => false },
  n: { a0: PAD.x0, a1: PAD.x1, P: (a, d, h = 0) => [a, 5 - d * 5 / 12 + h, PAD.z0 - d], rot: PI, in: (a) => a > 47 && a < 61 },
  e: { a0: PAD.z0, a1: PAD.z1, P: (a, d, h = 0) => [PAD.x1 + d, 5 - d * 5 / 12 + h, a], rot: PI / 2, in: (a) => a > -47 && a < -41 },
  w: { a0: PAD.z0, a1: PAD.z1, P: (a, d, h = 0) => [PAD.x0 - d, 5 - d * 5 / 12 + h, a], rot: -PI / 2, in: (a) => (a > -47 && a < -41) || (a > -34.5 && a < -9.5) },
};
const STEPS = [['s', 44], ['s', 70], ['e', 0], ['w', 0], ['n', 43]];
const GAPS = { n: [38, 72.6], s: [81], e: [], w: [] };
function slopes(w, K, T) {
  slabs(w, K, T, SIDE);
  // the four ridges: a cast coping strip lies over the mitre, where the slabs of two sides would meet in a broken pattern; short lengths, one or two have shifted
  if (w.props.on) for (const [cx, cz, sx, sz] of [[PAD.x0, PAD.z0, -1, -1], [PAD.x1, PAD.z0, 1, -1], [PAD.x1, PAD.z1, 1, 1], [PAD.x0, PAD.z1, -1, 1]]) for (let i = 0; i < 6; i++) {
    const h = w.hash(cx, cz, i + 90), g = w.hash(cz, cx, i + 91), d0 = i * 2 + 0.03, d1 = Math.min(12, i * 2 + 1.97), up = 0.055 + h * 0.03, sh = (g - 0.5) * 0.05, P = (d, o, t) => { const k = Math.abs(o) * 0.7071, u = o * 0.7071 + sh; return [cx + sx * d + sx * u, 5 - (d + k) * 5 / 12 + t, cz + sz * d - sz * u]; }, col = ['#cfc8b8', '#bdb5a5', '#d8d1c1', '#b2ab9c'][Math.floor(h * 4)], face = (q, c = col) => { const a = q[1].map((v, k) => v - q[0][k]), b = q[2].map((v, k) => v - q[0][k]); K.sheet('ln_hard', a[2] * b[0] - a[0] * b[2] > 0 ? q : [...q].reverse(), c, 1, 0); };
    for (const s of [-1, 1]) { face([P(d0, 0, up), P(d1, 0, up), P(d1, s * 0.30, up), P(d0, s * 0.30, up)]); face([P(d0, s * 0.30, up), P(d1, s * 0.30, up), P(d1, s * 0.40, -0.01), P(d0, s * 0.40, -0.01)], '#8f897c'); T.film([P(d0, s * 0.38, 0.02), P(d1, s * 0.38, 0.02), P(d1, s * 0.85, 0.02), P(d0, s * 0.85, 0.02)], '#1f1b15', [0.55, 0.55, 0, 0]); }
    T.film([P(d1 - 0.02, -0.38, up + 0.004), P(d1 - 0.02, 0.38, up + 0.004), P(d1 + 0.025, 0.38, up + 0.004), P(d1 + 0.025, -0.38, up + 0.004)], '#2a251d', 0.7);
    if (g > 0.55) { const s = h > 0.5 ? 1 : -1; T.film([P(d1 - 0.20, s * 0.30, up + 0.005), P(d1 - 0.07, s * 0.19, up + 0.005), P(d1 - 0.02, s * 0.30, up + 0.005), P(d1 - 0.02, s * 0.31, up + 0.005)], '#4a4337', 0.6); }
  }
  // emergency lamps along the foot of the mound, turned to the slope, and up both sides of the crawlerway
  for (const [id, S] of Object.entries(SIDE)) for (let a = S.a0 - 5; a <= S.a1 + 6; a += 15) { if (S.in(a) || S.in(a + 2) || S.in(a - 2) || STEPS.some((q) => q[0] === id && Math.abs(q[1] - a) < 2.2)) continue; const p = S.P(a, 13.35), n = S.P(a, 12); bollard(w, K, T, p[0], 0, p[2], Math.sign(Math.round(n[0] - p[0])), Math.sign(Math.round(n[2] - p[2])), 6, 15); }
  for (const x of [-36, -24, -12, 2, 16]) for (const [z, n] of [[-33.2, 1], [-10.8, -1]]) bollard(w, K, T, x, topH(x, z), z, 0, n, 8, 17);
  for (const z of [-112, -88, -64, -28, -2, 24, 52, 108]) bollard(w, K, T, 110.0, 0, z, -1, 0, 7, 17);      // … and along the sea wall
  const HW = 1.2;
  for (const [id, S] of Object.entries(SIDE)) {
    const cut = (a) => S.in(a), st = STEPS.filter((q) => q[0] === id).map((q) => q[1]), J = [0, id === 's' ? 2 : 6, id === 's' ? 8 : 12, 12], rows = id === 's' ? [[0, 2], [2, 8], [8, 12]] : [[0, 6], [6, 12]], line = (p, q, wd, a, up) => { const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...v), n = up ? S.P(0, 1).map((k, i) => k - S.P(0, 0)[i]) : S.P(1, 0).map((k, i) => k - S.P(0, 0)[i]), m = Math.hypot(...n), o = n.map((k) => k / m * wd / 2); if (l > 0.05) T.film([p.map((k, i) => k - o[i]), q.map((k, i) => k - o[i]), q.map((k, i) => k + o[i]), p.map((k, i) => k + o[i])], '#1d1a16', a); };
    // slabs of their own shade, cast one after the other; the mitred corners belong to both neighbours
    const lo = Math.ceil((S.a0 - 12) / 6) * 6, hi = S.a1 + 12;
    for (let a = lo; a < hi; a += 6) for (const [d0, d1] of rows) {
      const q = [[a, d0], [a + 6, d0], [a + 6, d1], [a, d1]].map(([u, d]) => [Math.max(S.a0 - d, Math.min(S.a1 + d, u)), d]), mid = a + 3; if (cut(mid) || (q[1][0] - q[0][0] < 0.2 && q[2][0] - q[3][0] < 0.2)) continue; const h = w.hash(a, d0, id.charCodeAt(0)), P = q.map(([u, d]) => S.P(u, d, 0.012));
      T.film(P, h > 0.72 ? '#d8cdb6' : ['#4a4238', '#5b5a50', '#3e3a34'][Math.floor(h * 30) % 3], h > 0.72 ? 0.16 : 0.06 + h * 0.34);
      T.film(P, '#2b261f', [0.02, 0.02, 0.30 + h * 0.2, 0.30 + h * 0.2]);      // the lower half of every slab stays damp longer
    }
    for (let a = lo; a <= hi; a += 6) { const d0 = Math.max(0, S.a0 - a, a - S.a1); if (d0 >= 12 || cut(a)) continue; line(S.P(a, d0, 0.016), S.P(a, 12, 0.016), 0.07, 0.75, false); }
    for (const d of J.slice(1, -1)) for (let a = S.a0 - d; a < S.a1 + d; a += 3) if (!cut(a + 1.5)) line(S.P(a, d, 0.016), S.P(Math.min(S.a1 + d, a + 3), d, 0.016), 0.07, 0.75, true);
    // form marks: faint boards' ends across every slab; foot: earth splashed up, darkest at the gutter
    for (let a = S.a0 - 11; a < S.a1 + 11; a += 3) { if (cut(a + 1.5)) continue; const e = Math.max(S.a0 - 12, a), f = Math.min(S.a1 + 12, a + 3), k = 1.3 + w.hash(a, 7) * 1.5; T.film([S.P(e, 12, 0.02), S.P(f, 12, 0.02), S.P(f, 12 - k, 0.02), S.P(e, 12 - k, 0.02)], '#2e2a1e', [0.75, 0.75, 0, 0]); }
    if (w.traces.on) for (let a = S.a0 - 5; a < S.a1 + 5; a += 2.6) {
      const h = w.hash(a, 11, S.rot), g = w.hash(a, 13, S.rot), d0 = Math.max(0, S.a0 - a + 1.5, a + 1.5 - S.a1); if (cut(a) || d0 > 4) continue; const len = 4 + h * 6, d = Math.min(12 - len / 2, d0 + len / 2 + (g > 0.6 ? 1.5 : 0.1)), p = S.P(a, d);
      if (g > 0.22) w.traces.drape('leak_' + 'abcd'[Math.floor(h * 4)], p[0], p[2], 1.8 + g * 2.2, len, S.rot, { a: 0.65 + g * 0.35, n: 4, lift: 0.024 }); if (h > 0.62) { const q = S.P(a + 1, 10.9); w.traces.drape(h > 0.8 ? 'moss_a' : 'moss_b', q[0], q[2], 3.6, 2.0, S.rot, { a: 0.8, n: 3, lift: 0.028, tint: [0.62, 0.62, 0.5] }); }
      if (h < 0.2 && a > S.a0 && a < S.a1) { let u = a, v = 1.5 + g * 2; for (let k = 0; k < 9 && v < 11.4; k++) { const u1 = u + (w.hash(a, k, 5) - 0.42) * 0.9, v1 = v + 0.35 + w.hash(a, k, 6) * 0.7; line(S.P(u, v, 0.017), S.P(u1, v1, 0.017), 0.05 - k * 0.004, 0.8, false); u = u1; v = v1; } }      // a settlement crack, wandering downhill
    }
    // weep holes, each with its rust; the spray line below the kerb on stools, a nozzle every three metres
    w._free = true;
    for (let a = S.a0 + 3; a < S.a1; a += 6) for (const d of [id === 's' ? 5 : 3.4, 9.4]) { if (cut(a) || st.some((s) => Math.abs(s - a) < 2)) continue; T.film([S.P(a - 0.16, d, 0.018), S.P(a + 0.16, d, 0.018), S.P(a + 0.16, d + 0.13, 0.018), S.P(a - 0.16, d + 0.13, 0.018)], '#0b0a09', 0.96); T.film([S.P(a - 0.22, d + 0.13, 0.018), S.P(a + 0.22, d + 0.13, 0.018), S.P(a + 0.3, d + 0.9, 0.018), S.P(a - 0.3, d + 0.9, 0.018)], '#2a2018', [0.6, 0.6, 0, 0]); if (w.traces.on) { const q = S.P(a, d + 1.2); w.traces.drape(w.hash(a, d) > 0.5 ? 'drip_a' : 'rust', q[0], q[2], 0.55, 2.3, S.rot, { a: 1, n: 3, lift: 0.03 }); } }
    const runs = []; { let s = null; for (let a = S.a0 + 0.5; a <= S.a1 - 0.5; a += 0.5) { const bad = cut(a) || GAPS[id].some((q) => Math.abs(q - a) < 0.9) || st.some((q) => Math.abs(q - a) < HW + 0.35); if (!bad && s === null) s = a; if ((bad || a + 0.5 > S.a1 - 0.5) && s !== null) { if (a - s > 2) runs.push([s, bad ? a - 0.5 : a]); s = null; } } }
    for (const [a, b] of runs) { K.rod(S.P(a, 0.75, 0.34), S.P(b, 0.75, 0.34), 0.11, 0.11, '#7d8a88'); for (let q = a + 0.6; q < b; q += 3) { K.bar(S.P(q, 0.75, -0.05), S.P(q, 0.75, 0.30), 0.10, '#5c605b'); K.rod(S.P(q + 0.9, 0.75, 0.34), S.P(q + 0.9, 1.05, 0.58), 0.05, 0.035, '#8f8a6a'); K.rod(S.P(q + 0.9, 1.03, 0.565), S.P(q + 0.9, 1.10, 0.62), 0.075, 0.09, '#a08a3a'); } }
    w._free = false;
    // guard rail on the kerb, open at the stairs
    for (const [a, b] of runs) { const p = S.P(a, -0.2), q = S.P(b, -0.2); T.rail2(p[0], p[2], q[0], q[2], PAD_Y + 0.2); }
    // gutter round the foot: two kerbs, black water between them, a grating here and there
    for (let a = S.a0 - 13; a < S.a1 + 13; a += 2) { if (cut(a + 1)) continue; const p = S.P(a, 12.1), q = S.P(a + 2, 12.9), x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), z0 = Math.min(p[2], q[2]), z1 = Math.max(p[2], q[2]), X = S.rot === 0 || S.rot === PI; for (const k of [0, 1]) { if (X) w.B(x0, -0.05, k ? z1 - 0.14 : z0, x1, 0.09, k ? z1 : z0 + 0.14, 'concrete', NC); else w.B(k ? x1 - 0.14 : x0, -0.05, z0, k ? x1 : x0 + 0.14, 0.09, z1, 'concrete', NC); } if (w.hash(a, 3) > 0.35) w.B(x0 + (X ? 0 : 0.13), 0.03, z0 + (X ? 0.13 : 0), x1 - (X ? 0.02 : 0.13), 0.07, z1 - (X ? 0.13 : 0.02), 'hb_deck', { ...NC, color: '#3c3f3c' }); else w.B(x0 + (X ? 0 : 0.13), 0.0, z0 + (X ? 0.13 : 0), x1 - (X ? 0 : 0.13), 0.02, z1 - (X ? 0.13 : 0), 'paint', { ...NC, color: '#17150f' }); }
    // stairs down the slope: treads between two strings
    for (const a of st) {
      const n = 25; for (let i = 0; i < n; i++) { const d0 = i * 12 / n, d1 = (i + 1) * 12 / n, y = 5 - d0 * 5 / 12 + 0.02, p = S.P(a - HW, d0), q = S.P(a + HW, d1); w.B(Math.min(p[0], q[0]), y - 0.42, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y, Math.max(p[2], q[2]), 'concrete', { noNav: true }); }
      for (const s of [-1, 1]) { const f = a + s * (HW + 0.13), A = [S.P(f - 0.13, 0, 0.26), S.P(f + 0.13, 0, 0.26), S.P(f + 0.13, 12.1, 0.26), S.P(f - 0.13, 12.1, 0.26)], B = [S.P(f - 0.13, 0, -0.1), S.P(f + 0.13, 0, -0.1), S.P(f + 0.13, 12.1, -0.1), S.P(f - 0.13, 12.1, -0.1)]; K.quad(...A, '#a39c8e'); K.quad(A[0], A[3], B[3], B[0], '#8d8678'); K.quad(A[1], A[2], B[2], B[1], '#8d8678'); K.quad(A[2], A[3], B[3], B[2], '#8d8678');
        w._free = true; for (const h of [0.75, 1.2]) K.bar(S.P(f, 0, h), S.P(f, 12, h), 0.055, '#a88a34'); for (let i = 0; i <= 6; i++) K.bar(S.P(f, i * 2, 0.2), S.P(f, i * 2, 1.2), 0.055, '#a88a34'); w._free = false; for (let i = 0; i < 12; i++) { const p = S.P(f - 0.05, i), q = S.P(f + 0.05, i + 1); w.B(Math.min(p[0], q[0]), q[1] - 0.1, Math.min(p[2], q[2]), Math.max(p[0], q[0]), q[1] + 1.4, Math.max(p[2], q[2]), 'metal', { visible: false, noBullet: true }); } }
    }
  }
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
    // cast in lifts of 2.4 m between pilasters: joints, bolt holes, and what eleven tests left on it
    for (let z = -40; z < -10; z += 6) if (z > -40 || true) w.B(d < 0 ? x : x - 0.28, Y, z - 0.35, d < 0 ? x + 0.28 : x, PAD_Y - 0.4, z + 0.35, 'concrete', { noNav: true });
    { const X = x - d * 0.013, f = (z0, z1, y0, y1, a, c = '#171410') => T.film([[X, y0, z0], [X, y0, z1], [X, y1, z1], [X, y1, z0]], c, a);
      for (const y of [Y + 2.4, Y + 4.8]) { f(-54, -46, y - 0.03, y + 0.03, 0.7); f(-40, -10, y - 0.03, y + 0.03, 0.7); } for (let z = -37; z < -10; z += 6) f(z - 0.025, z + 0.025, Y, PAD_Y - 0.5, 0.6); f(-80, -54, Y + 2.37, Y + 2.43, 0.7); for (let z = -78; z < -54; z += 6) f(z - 0.025, z + 0.025, Y, Math.min(0, 0), 0.6);
      for (let z = -39.2; z < -10.5; z += 1.5) for (const y of [Y + 0.7, Y + 1.8, Y + 3.1, Y + 4.2, Y + 5.5, Y + 6.6]) if (w.hash(z, y, x) > 0.2) f(z - 0.035, z + 0.035, y - 0.035, y + 0.035, 0.85);
      for (let z = -40; z < -10; z += 6) { const h = w.hash(z, x, 6); f(z + 0.35, z + 5.65, Y, PAD_Y - 0.5, [0.30, 0.30, 0.04 + h * 0.10, 0.04 + h * 0.10], '#1b1510'); } f(-40, -14, Y, Y + 3.2, [0.36, 0.36, 0, 0], '#120e0b'); }
    { const X = x - d * 0.016, n = 24, L = d < 0; for (let i = 0; i < n; i++) { const z0 = -78 + i * 68 / n, z1 = -78 + (i + 1) * 68 / n, k = (z) => Math.max(0, Math.min(1, (z + 78) / 56)) ** 1.7, top = (z) => Math.min(PAD_Y - 0.5, topH(x + d * 0.4, z) - 0.05), e = (z) => Math.min(top(z), Y + 1.6 + k(z) * (5.2 + Math.sin(z * (L ? 0.31 : 0.23) + (L ? 0 : 2.1)) * 1.2)), a0 = k(z0), a1 = k(z1), m0 = (Y + e(z0)) / 2, m1 = (Y + e(z1)) / 2; T.film([[X, Y, z0], [X, Y, z1], [X, m1, z1], [X, m0, z0]], '#0b0908', [a0 * 0.80, a1 * 0.80, a1 * 0.62, a0 * 0.62]); T.film([[X, m0, z0], [X, m1, z1], [X, e(z1), z1], [X, e(z0), z0]], '#0b0908', [a0 * 0.62, a1 * 0.62, 0, 0]); } }
    if (w.traces.on) for (let z = d < 0 ? -52 : -49.3; z < -10; z += d < 0 ? 2.7 : 3.7) { const h = w.hash(z * 1.7, x + d * 3, 2), out = -d, fx = x; w.traces.wall('soot', 'z', fx, z, z + 3.6 + h * 2, Y + h, Y + 5 + h * 2, out, 0.75, { flip: h > 0.5 }); w.traces.wall('leak_' + 'abcd'[Math.floor(h * 4)], 'z', fx, z + h, z + h + 2.4, Y + 0.3, PAD_Y - 0.6, out, 0.8); if (h > (d < 0 ? 0.62 : 0.44)) { const s = d < 0 ? 1.5 + h * 1.6 : 0.8 + h * 0.9, y = d < 0 ? Y + 2.6 + h * 1.4 : Y + 0.7 + h * 2.4; w.traces.wall('peel', 'z', fx, z + h, z + h + s, y, y + s * (d < 0 ? 0.75 : 1.5), out, 0.55 + h * 0.3, { flip: d < 0 ? h > 0.8 : h > 0.6 }); } }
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
  deflector(w, P, W0 + 0.02, W1 - 0.02);
  for (let i = 1; i < P.length - 1; i++) { const [z0, y0] = P[i - 1], [z1, y1] = P[i]; w.B(W0, Y - 0.2, z1, W1, (y0 + y1) / 2, z0, 'concrete', { visible: false, surface: 'metal' }); }
  w.B(W0, Y, -12, W1, 3.95, -10, 'concrete'); for (let x = W0 + 0.6; x < W1; x += 0.8) { K.rod([x, 4.0, -11.6], [x, 4.35, -12.2], 0.09, 0.07, '#6c5a48'); } K.rod([W0 + 0.2, 4.0, -11.4], [W1 - 0.2, 4.0, -11.4], 0.22, 0.22, '#70604e');
  // spray mains along both walls, on brackets, with a nozzle turned to the plate every metre and a half
  for (const [x, d] of [[W0, 1], [W1, -1]]) { const X = x + d * 0.62; w._free = true; K.rod([X, 4.1, -38.6], [X, 4.1, -11.2], 0.2, 0.2, '#6f7f86', { seg: 16 }); K.rod([X, 4.1, -38.9], [X, 4.1, -38.6], 0.27, 0.27, '#8b8c86', { seg: 16 }); for (let z = -37.6; z < -11.5; z += 1.5) { K.rod([X, 4.0, z], [X + d * 0.14, 3.62, z], 0.06, 0.05, '#6c6a5c'); K.rod([X + d * 0.14, 3.64, z], [X + d * 0.17, 3.54, z], 0.09, 0.11, '#8a7440'); } for (let z = -37; z < -11; z += 3) { K.bar([x, 3.86, z], [X + d * 0.24, 3.86, z], 0.1, '#4d514d'); K.bar([x, 3.2, z], [X, 3.82, z], 0.07, '#4d514d'); K.rod([X, 4.1, z - 0.05], [X, 4.1, z + 0.05], 0.235, 0.235, '#4d514d', { seg: 16 }); } for (const z of [-31, -22]) { K.rod([X, 4.1, z - 0.04], [X, 4.1, z + 0.04], 0.32, 0.32, '#8b8c86', { seg: 16 }); K.rod([X, 4.1, z + 0.07], [X, 4.1, z + 0.15], 0.32, 0.32, '#8b8c86', { seg: 16 }); } w._free = false; w.B(X - 0.22, 3.86, -38.9, X + 0.22, 4.32, -11.2, 'metal', { visible: false, noNav: true }); }
  if (w.traces.on) for (let x = W0 + 1; x < W1 - 1; x += 2.6) w.traces.floor('soot', x + 1, -37 - w.hash(x, 1) * 5, 4.5, 6, x, { y: Y, a: 0.8 });
  // numbers on the piers, the height gauge, a tide line where the deluge water stands after a test
  for (const [x, f] of [[W0, 'e'], [W1, 'w']]) for (let i = 0; i < 4; i++) { const z = -76 + i * 7.6; T.mark(`${f === 'e' ? 'L' : 'R'}${i + 1}`, x, -1.35, z, f, 0.95, '#d6d1c2', 2.4); }
  T.mark('排炎方向　北', W1, 0.9, -51.6, 'w', 0.6, '#c9a53a', 3.4); T.mark('危険　頭上注意', W0, 0.9, -51.6, 'e', 0.6, '#c9a53a', 3.4);
  if (w.traces.on) for (const [x, o] of [[W0, 1], [W1, -1]]) for (let z = -80; z < -41; z += 4) w.traces.wall('moss_a', 'z', x, z, z + 4, Y, Y + 0.55 + w.hash(z, x) * 0.4, o, 0.9, { flip: w.hash(z, 5) > 0.5, tint: [0.42, 0.38, 0.30] });
  // what was washed down: grit, a cone, planks; lamps along the wall that still burn
  if (w.props.on) { w.props.add('rubble', 53.6, Y, -44.2, 1.2, { s: 0.55 }); w.props.add('cone', 53.2, Y, -61, 0.4, { rz: 1.4, pre: [0, 0.1, 0] }); }
  for (const [x, z, d] of [[W0, -60, 1], [W1, -72, -1], [W1, -36.5, -1], [W0, -38.5, 1], [W0, -31, 1]]) bulkhead(w, K, T, x, -0.6, z, d, 0, 9, 17, 0.35); for (const [x, z, d] of [[W0, -52.6, 1], [W1, -52.6, -1], [W1, -47.6, -1], [W0, -66, 1], [W1, -63, -1]]) bulkhead(w, K, T, x, z < -60 ? -0.75 : 2.2, z, d, 0, 10, 16, z < -60 ? 0.3 : 2.0); for (const [x, z, d] of [[W0, -20, 1], [W1, -14, -1], [W1, -26, -1]]) bulkhead(w, K, T, x, 2.6, z, d, 0, 8, 16, 3.0);
  K.sign('火炎溝　立入禁止', 54, 4.6, -54.02, 'n', 5.0, 0.8, { bg: '#b8a03a', fg: '#23221e', off: 0.02 });
  w.lootAt('toolbox', 52.9, Y, -36.4, 0.4); w.lootAt('crate', 49.2, Y, -64, PI / 2); w.lootAt('jacket', 58.6, Y, -61.5, 0.8);
}
/** Caged lamp on a wall, burning day and night: cast back, glass, four bars and a ring; up = height the conduit climbs to (above the lamp). */
export function bulkhead(w, K, T, x, y, z, nx, nz, p = 3, r = 10, up = 0) {
  const P = (o, a, h) => [x + nx * o + Math.abs(nz) * a, y + h, z + nz * o + Math.abs(nx) * a], flat = !nx && !nz, box = (o0, o1, a, h0, h1, m, c) => { const A = P(o0, -a, h0), B = P(o1, a, h1); w.B(Math.min(A[0], B[0]), A[1], Math.min(A[2], B[2]), Math.max(A[0], B[0]), B[1], Math.max(A[2], B[2]), m, { ...NC, color: c }); };
  if (flat) { w.B(x - 0.17, y + 0.05, z - 0.17, x + 0.17, y + 0.14, z + 0.17, 'paint', { ...NC, color: '#4b4f4c' }); w.B(x - 0.11, y - 0.06, z - 0.11, x + 0.11, y + 0.05, z + 0.11, w.props.on ? 'tlamp' : 'paint', { ...NC, color: '#ffe2b0' }); T.L.spot(x, y - 0.1, z, p, r); return; }
  box(0, 0.09, 0.20, -0.13, 0.13, 'paint', '#4b4f4c'); box(0.09, 0.19, 0.145, -0.085, 0.085, w.props.on ? 'tlamp' : 'paint', '#ffe2b0'); w._free = true;
  for (const a of [-0.1, 0, 0.1]) { K.bar(P(0.08, a, -0.115), P(0.215, a, -0.10), 0.016, '#2f3331'); K.bar(P(0.215, a, -0.10), P(0.215, a, 0.10), 0.016, '#2f3331'); K.bar(P(0.215, a, 0.10), P(0.08, a, 0.115), 0.016, '#2f3331'); } K.bar(P(0.215, -0.165, 0), P(0.215, 0.165, 0), 0.016, '#2f3331'); box(0.02, 0.26, 0.21, 0.13, 0.15, 'paint', '#3d423f');
  if (up) { K.rod(P(0.045, 0, 0.13), P(0.045, 0, up), 0.022, 0.022, '#5c605b'); for (let h = 0.6; h < up; h += 0.9) box(0, 0.075, 0.05, h, h + 0.04, 'paint', '#4b4f4c'); }
  w._free = false; T.L.spot(...P(0.5, 0, 0), p, r);
}

/** The curved steel face of the flame deflector: plates welded side by side, scorched in rays from where the jet came down, blued and rusted, the welds ground bright again after every test. */
let DEF = null;
function deflector(w, P, x0, x1) {
  if (!DEF) {
    const R = mulberry32(515), map = canvasTexture(1024, (c, W, H) => {      // u across the trench, v down the plate (0 = crest)
      const g = c.createLinearGradient(0, 0, 0, H); for (const [t, q] of [[0, '#6a5547'], [0.25, '#6e594b'], [0.5, '#584e47'], [0.8, '#4c4541'], [1, '#3c3632']]) g.addColorStop(t, q); c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) { c.fillStyle = `rgba(${R() < 0.5 ? '20,16,14' : '168,120,84'},${R() * 0.16})`; c.fillRect(i * W / 6, j * H / 9, W / 6, H / 9); }
      for (let i = 0; i < 240; i++) { const x = R() * W, y = R() * H, r = 10 + R() * 70, q = c.createRadialGradient(x, y, 0, x, y, r); const k = R(); q.addColorStop(0, `rgba(${k < 0.45 ? '122,62,28' : k < 0.7 ? '64,74,92' : '24,20,18'},${0.08 + R() * 0.22})`); q.addColorStop(1, 'rgba(60,40,30,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
      const cx = W / 2, cy = H * 0.36;      // where the jet struck
      for (let i = 0; i < 1500; i++) { const a = R() * 6.283, r0 = 40 + R() * 160, l = 160 + R() * R() * 1100, up = Math.sin(a) < 0 ? 0.55 : 1.25; c.save(); c.translate(cx, cy); c.rotate(a); const q = c.createLinearGradient(r0, 0, r0 + l * up, 0), b = R() < 0.72; q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.2, b ? `rgba(14,11,10,${0.12 + R() * 0.3})` : `rgba(186,170,150,${0.03 + R() * 0.09})`); q.addColorStop(1, 'rgba(14,11,10,0)'); c.fillStyle = q; c.beginPath(); const h = 1 + R() * R() * 9; c.moveTo(r0, -h * 0.3); c.lineTo(r0 + l * up, -h); c.lineTo(r0 + l * up, h); c.lineTo(r0, h * 0.3); c.fill(); c.restore(); }
      { const q = c.createRadialGradient(cx, cy, 20, cx, cy, 250); q.addColorStop(0, 'rgba(176,162,146,0.62)'); q.addColorStop(0.45, 'rgba(120,96,84,0.35)'); q.addColorStop(0.7, 'rgba(58,62,84,0.28)'); q.addColorStop(1, 'rgba(20,16,14,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H); }
      for (let i = 1; i < 6; i++) { const x = i * W / 6; c.fillStyle = 'rgba(12,10,9,0.8)'; c.fillRect(x - 1.5, 0, 3, H); c.fillStyle = 'rgba(190,164,138,0.30)'; c.fillRect(x + 1.5, 0, 2, H); } for (let j = 1; j < 9; j++) { const y = j * H / 9; c.fillStyle = 'rgba(12,10,9,0.8)'; c.fillRect(0, y - 2, W, 5); c.fillStyle = 'rgba(190,164,138,0.28)'; c.fillRect(0, y + 3, W, 2); }
      for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) for (let k = 0; k < 10; k++) for (const [x, y] of [[i * W / 6 + 9, j * H / 9 + (k + 0.5) * H / 90], [(i + 1) * W / 6 - 9, j * H / 9 + (k + 0.5) * H / 90]]) { if (R() < 0.06) continue; c.fillStyle = 'rgba(8,7,6,0.75)'; c.beginPath(); c.arc(x + 0.6, y + 0.8, 2.6, 0, 7); c.fill(); c.fillStyle = `rgba(${R() < 0.5 ? '138,96,66' : '120,108,96'},0.9)`; c.beginPath(); c.arc(x, y, 1.9, 0, 7); c.fill(); }
      for (let i = 0; i < 150; i++) { const x = R() * W, y = R() * H * 0.8, l = 40 + R() * 240, q = c.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, `rgba(110,64,38,${0.10 + R() * 0.25})`); q.addColorStop(1, 'rgba(136,72,34,0)'); c.fillStyle = q; c.fillRect(x, y, 1 + R() * 5, l); }
      for (let i = 0; i < 16000; i++) { c.fillStyle = `rgba(${R() < 0.6 ? '16,12,10' : '176,140,112'},${R() * 0.16})`; c.fillRect(R() * W, R() * H, 1 + R() * 3, 1 + R() * 5); }
    }, { w: 1024, h: 2048 }); map.anisotropy = 8; DEF = new THREE.MeshStandardMaterial({ map, roughness: 0.78, metalness: 0.2 }); weatherSurface(DEF, 'prim');
  }
  const p = [], u = [], idx = [], S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = S[S.length - 1];
  P.forEach(([z, y], i) => { p.push(x0, y, z, x1, y, z); u.push(0, 1 - S[i] / L, 1, 1 - S[i] / L); if (i) { const b = i * 2; idx.push(b - 2, b - 1, b, b - 1, b + 1, b); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.setIndex(idx.reverse()); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, DEF); m.receiveShadow = true; m.name = 'deflector'; w.objects.add(m);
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
  for (let i = 0; i < 3; i++) { const z = -49.6 + i * 1.0, x = 66 + i * 4.4; pump(w, K, x, 0, -48.6); T.pipe([[x + 0.85, 1.55, -48.6], [x + 0.85, 2.9, -48.6], [x + 0.85, 2.9, -50.3]], 0.2, '#3f5f72'); valve(w, K, x + 0.85, 2.9, -49.62, 'z', 0.2); gauge(w, K, x + 1.12, 2.08, -48.6, 0, 1, 0.09, 0.02 + i * 0.03); T.mark(`P-${i + 1}`, x, 0.18, -47.84, 's', 0.2, '#d8d4c6', 0.8); }
  T.pipe([[62.4, 2.9, -50.6], [79.6, 2.9, -50.6]], 0.42, '#3f5f72'); T.pipe([[62.4, 2.9, -50.6], [62.4, 2.9, -46.2]], 0.3, '#3f5f72');
  const V = { x: 70, y: 0, z: -40.2 }; rt.valve = V; w.C(V.x, 0, V.z, 1.1, 0.4, 1.1, 'concrete'); w._free = true; K.rod([V.x - 1.7, 0.75, V.z], [V.x + 1.7, 0.75, V.z], 0.3, 0.3, '#3f5f72', { seg: 32 }); K.rod([V.x, 0.4, V.z], [V.x, 1.12, V.z], 0.40, 0.34, '#3f5f72', { seg: 32 }); w._free = false; flange(w, K, V.x, 1.13, V.z, 'y', 0.27, { n: 12 }); for (const s of [-1, 1]) { flange(w, K, V.x + s * 0.62, 0.75, V.z, 'x', 0.3, { n: 14 }); w._free = true; K.bar([V.x + s * 0.16, 1.16, V.z], [V.x + s * 0.07, 1.42, V.z], 0.05, '#33506a'); w._free = false; } wheel(w, K, V.x, 1.47, V.z, 0.38, '#b0402e', 0.32); gauge(w, K, V.x + 0.95, 1.3, V.z, 0, 1, 0.1, 0.08); gauge(w, K, V.x - 0.95, 1.3, V.z, 0, 1, 0.1, 0.72); T.hazard(V.x - 1.2, V.z + 0.9, V.x + 1.2, V.z + 1.02, 0.046, 0.12);
  w.B(V.x - 0.5, 0.4, V.z - 0.4, V.x + 0.5, 1.5, V.z + 0.4, 'metal', { visible: false }); for (const s of [-1, 1]) { T.pipe([[V.x + s * 1.5, 0.75, V.z], [V.x + s * 2.5, 0.75, V.z], [V.x + s * 2.5, -0.2, V.z]], 0.3, '#3f5f72'); flange(w, K, V.x + s * 2.5, 0.09, V.z, 'y', 0.3, { n: 14 }); }
  hangers(w, K, [63.8, 69.0, 73.2, 77.6].map((x) => [x, 2.9, -50.6, 'x']), 0.42, H); hangers(w, K, [[79.35, 2.9, -46.0, 'z'], [79.35, 2.9, -38.0, 'z'], [62.4, 2.9, -47.6, 'z']], 0.3, H); flange(w, K, 71.4, 2.9, -50.6, 'x', 0.42, { n: 18 }); flange(w, K, 75.6, 2.9, -50.6, 'x', 0.42, { n: 18 });
  gutter(w, K, T, 'x', -47.2, 62.8, 79.2); gutter(w, K, T, 'z', 73.6, -47.0, -34.9); for (const [x, z] of [[66.5, -46.4], [74.4, -46.4], [67.0, -38.6], [76.4, -38.6]]) tubes(w, K, T, x, 3.35, z, 'x', H, 5.2, 11);
  for (const [x, z] of [[32, -47.0], [41.5, -47.0], [32, -37.6], [41.5, -37.6]]) tubes(w, K, T, x, 3.2, z, 'x', H, 4.6, 10, x !== 41.5 || z > -40);
  K.sign('消音注水 主弁', 70, 2.4, -34.32, 'n', 2.4, 0.5, { bg: '#24506a' });
  back('powerpanel', 64.4, -34.55, 2); back('powerpanel', 65.4, -34.55, 2); back('compressor', 78.6, -37.2, 3); T.drum(63.2, -37.4, '#3a5a6a'); T.drum(63.9, -36.8, '#6a4a2a');
  w.lootAt('toolbox', 74.6, 0, -34.9, PI); w.lootAt('crate', 78.9, 0, -48.8, -PI / 2); w.lootAt('jacket', 62.9, 0, -40.8, PI / 2);
  for (const x of [33, 41]) bulkhead(w, K, T, x, 3.1, -51.8, 0, 1, 2.2, 8, 0.9); for (const [x, z, n] of [[62.2, -40.2, 1], [79.8, -47.4, -1]]) bulkhead(w, K, T, x, 2.75, z, n, 0, 3, 9, 1.2);

  // both rooms: downstand beams on pilasters, numbers on the walls, the second row of cabinets
  for (const [r, id, zs] of [[ROOM_A, 'A', [-48.4, -39.6]], [ROOM_B, 'B', [-46.9, -39.6]], [ROOM_C, 'C', [-28.4, -23.8]]]) {
    for (const z of zs) { w.B(r.x0 + 0.2, H - 0.42, z - 0.2, r.x1 - 0.2, H, z + 0.2, 'concrete', NC); for (const [x, d] of [[r.x0 + 0.2, 1], [r.x1 - 0.2, -1]]) { w.B(Math.min(x, x + d * 0.28), 0, z - 0.26, Math.max(x, x + d * 0.28), H - 0.42, z + 0.26, 'concrete'); T.mark(`${id}${zs.indexOf(z) + (d > 0 ? 1 : 3)}`, x + d * 0.28, 1.9, z, d > 0 ? 'e' : 'w', 0.34, '#d8d4c6', 1.1); } }
    if (w.traces.on) for (const [ax, f, a0, a1, o] of [['x', r.z0 + 0.2, r.x0, r.x1, 1], ['x', r.z1 - 0.2, r.x0, r.x1, -1], ['z', r.x0 + 0.2, r.z0, r.z1, 1], ['z', r.x1 - 0.2, r.z0, r.z1, -1]]) w.traces.leak(ax, f, a0 + 0.3, a1 - 0.3, 0.1, H - 0.1, o, 0.9);
  }
  T.mark('射点地下 A', 34, 2.75, -51.8, 's', 0.62, '#cfc9b6', 3.4); T.mark('射点地下 B', 74.5, 2.2, -34.2, 'n', 0.62, '#cfc9b6', 3.4);
  for (let i = 0; i < 4; i++) back('rack42', 32.4 + i * 0.82, -45.6, 0); for (let i = 0; i < 4; i++) back('rack42', 32.4 + i * 0.82, -44.5, 2); for (let i = 0; i < 3; i++) back('battrack', 40.2 + i * 1.5, -36.0, 2); back('floorac', 28.9, -50.9, 0); back('console', 30.2, -40.2, 0); back('console', 31.5, -40.2, 0);
  pump(w, K, 77.4, 0, -40.4); T.pipe([[78.25, 1.55, -40.4], [78.25, 2.9, -40.4], [79.2, 2.9, -40.4]], 0.2, '#3f5f72'); T.pipe([[79.35, 2.9, -50.6], [79.35, 2.9, -34.6]], 0.3, '#3f5f72'); { const t = table(w, K, 66.4, 0.04, -37.0, 2.0, 0.8); place(w, K, 66.0, t, -36.9, 0, 1, 0.35); if (w.props.on) { w.props.add('toolspread', 66.9, t, -37.0, 0.3); for (let i = 0; i < 4; i++) sheetOf(K, 65.7 + i * 0.16, t + 0.002 + i * 0.001, -37.1 + (i % 2) * 0.09, i * 0.5, i * 0.23); } } back('toolchest', 66.8, -34.6, 2); back('gasbottle', 79.4, -36.0, 3); back('spool', 64.6, -44.6, 0, { s: 0.7 }); T.crate(74.2, -37.2, 1.0); T.crate(75.3, -37.0, 0.8, 0.7, 0);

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
  w.rooms.push({ x0: r.x0 + 0.2, z0: r.z0 + 0.2, x1: r.x1 - 0.2, z1: r.z1 - 0.2, y0: 0, h: H, style: 'bunker', base: 0.04 }); bunkerRoom(w, K, T, H);
}

// ------------------------------------------------------------ mobile launcher: a steel box on six posts
function launcher(w, K, T, rt) {
  const D = DECK, Y = D.y, U = D.under, [hx0, hz0, hx1, hz1] = D.hole, grey = '#c3c4bb', dark = '#94978f';
  for (const x of [43, 65]) for (const z of [-35, -22, -9]) { w.C(x, PAD_Y, z, 3.6, 0.5, 3.8, 'concrete'); w.C(x, PAD_Y + 0.5, z, 2.5, 0.16, 2.7, 'ln_hull', { color: dark }); w.C(x, PAD_Y + 0.66, z, 2.0, U - PAD_Y - 1.1, 2.2, 'ln_hull', { color: '#b3b5ac' }); w.C(x, U - 0.44, z, 3.0, 0.44, 3.2, 'ln_hull', { color: dark });
    w._free = true; for (const sx of [-1, 1]) for (const dz of [-0.75, 0, 0.75]) { w.B(x + sx * 1.0 - 0.0, PAD_Y + 0.66, z + dz - 0.05, x + sx * 1.24, PAD_Y + 1.3, z + dz + 0.05, 'ln_hull', { ...NC, color: dark }); w.B(x + sx * 1.0, U - 1.0, z + dz - 0.05, x + sx * 1.4, U - 0.44, z + dz + 0.05, 'ln_hull', { ...NC, color: dark }); } for (const sx of [-1, 1]) for (const dz of [-1.15, -0.4, 0.4, 1.15]) K.rod([x + sx * 1.14, PAD_Y + 0.66, z + dz], [x + sx * 1.14, PAD_Y + 0.76, z + dz], 0.06, 0.06, '#8a8578', { seg: 6 }); w._free = false; }
  // raking struts between the posts, the trunk mains and cable ladders hung under the floor
  w._free = true; for (const x of [43, 65]) for (const [a, b] of [[-35, -22], [-22, -9]]) { const m = (a + b) / 2; K.rod([x, PAD_Y + 0.9, a + 1.2], [x, U - 0.4, m - 0.4], 0.16, 0.16, '#a3a69d'); K.rod([x, PAD_Y + 0.9, b - 1.2], [x, U - 0.4, m + 0.4], 0.16, 0.16, '#a3a69d'); } w._free = false;
  for (const x of [43, 65]) for (const [a, b] of [[-35, -22], [-22, -9]]) { const m = (a + b) / 2; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const t0 = i / 5, za = s < 0 ? a + 1.2 : b - 1.2, zb = m + s * 0.4, y0 = PAD_Y + 0.9 + (U - PAD_Y - 1.3) * t0, z0 = za + (zb - za) * t0, z1 = za + (zb - za) * (t0 + 0.2); w.B(x - 0.15, y0 - 0.1, Math.min(z0, z1), x + 0.15, y0 + (U - PAD_Y - 1.3) / 5 + 0.1, Math.max(z0, z1), 'metal', { visible: false, noBullet: true }); } }
  for (const q of T.minus([D.x0, D.z0, D.x1, D.z1], D.hole)) w.B(q[0], U, q[1], q[2], Y, q[3], 'ln_hull', { color: grey });
  for (const q of T.minus([D.x0, D.z0, D.x1, D.z1], [hx0 - 0.4, hz0 - 0.4, hx1 + 0.4, hz1 + 0.4])) w.B(q[0], Y, q[1], q[2], Y + 0.012, q[3], 'ln_deck', { ...NC, color: '#8b8f88' });
  // ribs on its sides, a walkway band, girders below
  w._free = true;
  for (let x = D.x0 + 1; x < D.x1; x += 2.25) for (const [z, s] of [[D.z0, -1], [D.z1, 1]]) w.B(x - 0.09, U + 0.2, Math.min(z, z + s * 0.38), x + 0.09, Y - 0.25, Math.max(z, z + s * 0.38), 'ln_hull', { ...NC, color: dark });
  for (let z = D.z0 + 1; z < D.z1; z += 2.25) for (const [x, s] of [[D.x0, -1], [D.x1, 1]]) w.B(Math.min(x, x + s * 0.24), U + 0.2, z - 0.09, Math.max(x, x + s * 0.24), Y - 0.25, z + 0.09, 'ln_hull', { ...NC, color: dark });
  for (const y of [U + 0.1, Y - 0.22]) for (const [z, s] of [[D.z0, -1], [D.z1, 1]]) w.B(D.x0 - 0.28, y, Math.min(z, z + s * 0.5), D.x1 + 0.28, y + 0.24, Math.max(z, z + s * 0.5), 'ln_hull', { ...NC, color: '#a9aca2' });
  for (const y of [U + 0.1, Y - 0.22]) for (const [x, s] of [[D.x0, -1], [D.x1, 1]]) w.B(Math.min(x, x + s * 0.3), y, D.z0, Math.max(x, x + s * 0.3), y + 0.2, D.z1, 'ln_hull', { ...NC, color: '#a9aca2' });
  for (let x = D.x0 + 3; x < D.x1; x += 5.5) if (x < hx0 - 0.5 || x > hx1 + 0.5) w.B(x - 0.2, U - 0.55, D.z0 + 0.3, x + 0.2, U, D.z1 - 0.3, 'ln_hull', { ...NC, color: '#7c7f78' });
  // along the north and south sides: a pipe main, junction boxes between the ribs, lamps that show the edge
  for (const [z, s] of [[D.z0, -1], [D.z1, 1]]) { K.rod([D.x0 + 0.3, U + 0.75, z + s * 0.62], [D.x1 - 0.3, U + 0.75, z + s * 0.62], 0.15, 0.15, '#8f938d'); K.rod([D.x0 + 0.3, U + 1.15, z + s * 0.56], [D.x1 - 0.3, U + 1.15, z + s * 0.56], 0.07, 0.07, '#7a3a30'); for (let x = D.x0 + 1; x < D.x1; x += 2.25) { w.B(x - 0.11, U + 0.52, Math.min(z + s * 0.3, z + s * 0.80), x + 0.11, U + 0.60, Math.max(z + s * 0.3, z + s * 0.80), 'ln_hull', { ...NC, color: dark }); if (w.hash(x, z) > 0.6) w.B(x + 0.6, U + 1.7, Math.min(z, z + s * 0.22), x + 1.4, U + 2.5, Math.max(z, z + s * 0.22), 'paint', { ...NC, color: ['#7f8a86', '#8a7a4a', '#5e6b72'][Math.floor(w.hash(z, x) * 3)] }); } }
  w._free = false;
  // flame hole: scorched plate, a rail round it
  for (const [x0, z0, x1, z1] of T.minus([hx0 - 0.4, hz0 - 0.4, hx1 + 0.4, hz1 + 0.4], D.hole)) w.B(x0, Y, z0, x1, Y + 0.06, z1, 'rust', NC);
  if (w.traces.on) for (let i = 0; i < 10; i++) { const a = i * 0.63; w.traces.floor('soot', 54 + Math.cos(a) * 6.6, -24 + Math.sin(a) * 6.8, 5, 5, a, { y: Y + 0.012, a: 0.85 }); }
  T.rail2(hx0 - 0.6, hz0 - 0.6, hx1 + 0.6, hz0 - 0.6, Y); T.rail2(hx0 - 0.6, hz1 + 0.6, hx1 + 0.6, hz1 + 0.6, Y); T.rail2(hx0 - 0.6, hz0 - 0.6, hx0 - 0.6, hz1 + 0.6, Y); T.rail2(hx1 + 0.6, hz0 - 0.6, hx1 + 0.6, hz1 + 0.6, Y);
  // hold-down posts carrying the rocket
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = 54 + dx * 2.2, z = -24 + dz * 2.2; K.bar([54 + dx * 4.1, Y - 1.2, -24 + dz * 4.6], [x, ROCKET.y + 0.05, z], 0.8, '#6d5a49'); w.C(x, ROCKET.y - 0.5, z, 0.9, 0.55, 0.9, 'ln_hull', { color: '#5d5148' }); }
  // two tail masts
  for (const s of [-1, 1]) { const x = 54 + s * 5.4; w.C(x, Y, -17.6, 1.2, 4.2, 1.2, 'ln_hull', { color: '#8d9089' }); w.C(x, Y + 4.2, -17.6, 1.5, 0.7, 1.5, 'ln_hull', { color: dark }); }
  // outer rail with gaps at the two stairs
  const S = [[D.x0 + 0.15, D.z0 + 0.15, D.x1 - 0.15, D.z0 + 0.15], [D.x0 + 0.15, D.z1 - 0.15, D.x1 - 0.15, D.z1 - 0.15], [D.x0 + 0.15, D.z0 + 0.15, D.x0 + 0.15, -21.2], [D.x0 + 0.15, -18.8, D.x0 + 0.15, D.z1 - 0.15], [D.x1 - 0.15, D.z0 + 0.15, D.x1 - 0.15, -29.2], [D.x1 - 0.15, -26.8, D.x1 - 0.15, D.z1 - 0.15]];
  for (const q of S) T.rail2(...q, Y);
  for (const [x, s, z, dir, zl] of [[38.9, -1, -10.8, 'n', -20], [69.1, 1, -37.2, 's', -28]]) {      // stairs up the flanks, a landing at the deck
    const len = T.steel(x, z, dir, 1.6, Y - PAD_Y, PAD_Y); const ze = z + (dir === 'n' ? -len : len), a = Math.min(ze, zl + (dir === 'n' ? -1.2 : 1.2)), b = Math.max(ze, zl + (dir === 'n' ? -1.2 : 1.2));
    w.B(x - 0.9, Y - 0.2, a, x + 0.9 + (s < 0 ? 0.3 : 0), Y, b, 'ln_deck', { color: '#70746e' }); if (s > 0) w.B(x - 1.2, Y - 0.2, a, x - 0.9, Y, b, 'ln_deck', { color: '#70746e' }); T.rail2(x + s * 0.8, a, x + s * 0.8, b, Y); const e = dir === 'n' ? a : b; T.rail2(x - 0.8, e, x + 0.8, e, Y);
    for (const zz of [a + 0.2, b - 0.2]) K.bar([x + s * 0.7, PAD_Y, zz], [x + s * 0.7, Y - 0.2, zz], 0.16, '#5c605b');
  }
  // deck furniture: a purge cabin, hose reels, a crate or two, work light
  w.C(44.4, Y, -34.8, 3.0, 2.5, 2.4, 'ln_corr', { color: '#8f9a96' }); w.C(44.4, Y + 2.5, -34.8, 3.3, 0.12, 2.7, 'ln_deck', { color: '#5b605c' }); K.sign('窒素置換装置', 44.4, Y + 1.8, -33.6, 's', 1.7, 0.36, { bg: '#2f4a3a' });
  for (const [x, z, nx, nz] of [[D.x0 + 3, D.z1, 0, 1], [D.x1 - 3, D.z1, 0, 1], [D.x0 + 3, D.z0, 0, -1], [D.x1 - 3, D.z0, 0, -1]]) bulkhead(w, K, T, x + nx, U + 2.0, z + nz * 0.02, nx, nz, 5, 12);
  T.crate(65.6, -9.2, 1.2, 1.2, Y); T.crate(64.2, -8.9, 1.0, 0.9, Y); if (w.props.has('gascyl')) for (let i = 0; i < 4; i++) w.props.add('gascyl', 65.8, Y, -33.6 + i * 0.45, i);
  w.B(65.4, Y, -33.9, 66.2, Y + 1.5, -31.9, 'metal', { visible: !w.props.has('gascyl') });
  w.lootAt('toolbox', 46.9, Y, -34.4, PI / 2); w.lootAt('military', 64.6, Y, -20.2, -PI / 2); w.lootAt('crate', 43.2, Y, -9.0, PI);
  for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; rt.jets.push([54 + Math.cos(a) * 5.6, Y + 0.8, -24 + Math.sin(a) * 6, -Math.cos(a), -Math.sin(a)]); }
}

// ------------------------------------------------------------ umbilical tower
function tower(w, K, T) {
  const { x0, z0, x1, z1 } = TOWER, B = DECK.y, H = 4, N = 12, red = '#b0503f', gr = '#b3bab3';
  const C = [[x0 + 0.3, z0 + 0.3], [x1 - 0.3, z0 + 0.3], [x1 - 0.3, z1 - 0.3], [x0 + 0.3, z1 - 0.3]];
  w._free = true;
  // rolled sections: flange, web, flange; columns 0.66 m deep, girders 0.55 m
  const HC = (x, z, y0, y1, col, s = 0.33) => { for (const q of [-1, 1]) w.B(x - s, y0, z + q * s - 0.045, x + s, y1, z + q * s + 0.045, 'ln_hull', { ...NC, color: col }); w.B(x - 0.05, y0, z - s, x + 0.05, y1, z + s, 'ln_hull', { ...NC, color: col }); };
  const HB = (ax, f, a0, a1, y, col, h = 0.55, s = 0.16) => { const b = (u0, u1, v0, v1) => (ax === 'x' ? w.B(a0, v0, f + u0, a1, v1, f + u1, 'ln_hull', { ...NC, color: col }) : w.B(f + u0, v0, a0, f + u1, v1, a1, 'ln_hull', { ...NC, color: col })); b(-s, s, y - 0.06, y); b(-s, s, y - h, y - h + 0.06); b(-0.04, 0.04, y - h, y); };
  for (let k = 0; k < N; k++) {
    const y = B + k * H, col = k > 8 ? red : gr;
    for (const c of C) { HC(c[0], c[1], y, y + H, col); w.B(c[0] - 0.42, y + H - 0.7, c[1] - 0.42, c[0] + 0.42, y + H - 0.62, c[1] + 0.42, 'ln_hull', { ...NC, color: col }); w.B(c[0] - 0.42, y + H - 0.02, c[1] - 0.42, c[0] + 0.42, y + H + 0.06, c[1] + 0.42, 'ln_hull', { ...NC, color: col }); }
    for (const z of [z0 + 0.3, z1 - 0.3]) HB('x', z, x0 + 0.5, x1 - 0.5, y + H - 0.02, col); for (const x of [x0 + 0.3, x1 - 0.3]) HB('z', x, z0 + 0.5, z1 - 0.5, y + H - 0.02, col); if (k >= 3) HB('z', 54, z0 + 0.5, z1 - 1.8, y - 0.06, col, 0.4, 0.12);
    for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4]; if (k > 2 || i === 2) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = [i === 1 ? 1 : i === 3 ? -1 : 0, i === 0 ? -1 : i === 2 ? 1 : 0], ap = [m[0], y + H - 0.5, m[1]]; for (const e of [a, b]) K.rod([e[0], y + 0.25, e[1]], ap, 0.125, 0.125, col, { seg: 10 }); K.bar([ap[0] - n[0] * 0.05, ap[1], ap[2] - n[1] * 0.05], [ap[0] + n[0] * 0.05, ap[1], ap[2] + n[1] * 0.05], 0.62, col); } }
    if (k >= 3) { w.B(x0 + 0.2, y - 0.06, z0 + 0.2, x1 - 0.2, y, z1 - 0.2, 'ln_deck', { ...NC, color: '#868c86' }); for (const [a, b] of [[C[0], C[1]], [C[1], C[2]], [C[3], C[0]]]) for (const h of [0.55, 1.05]) K.bar([a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.065, '#a88a34'); }
    // what stands on the upper platforms: valve cabinets, a hose drum, bottles
    if (k >= 3) { const h = w.hash(k, 4), g = w.hash(k, 5); w.B(x0 + 0.9, y, z1 - 1.5, x0 + 1.7 + h, y + 1.3 + g * 0.6, z1 - 0.8, 'ln_hull', { ...NC, color: ['#8a918c', '#6d7f86', '#94865a'][Math.floor(h * 3)] }); if (g > 0.4) w.B(x1 - 1.6, y, z0 + 1.0 + h, x1 - 0.8, y + 1.1, z0 + 2.2 + h, 'ln_hull', { ...NC, color: '#7b837e' }); if (h > 0.5) K.rod([x0 + 1.4, y + 0.7, z0 + 1.2], [x0 + 1.4, y + 0.7, z0 + 1.7], 0.6, 0.6, '#8a4a34', { seg: 18 }); }
  }
  w._free = false; for (const c of C) w.C(c[0], B, c[1], 0.74, 13, 0.74, 'metal', { visible: false });
  // lower levels one can climb: two floors with the stair changing sides
  const lv = (k, hole, sx, dir, sz) => { const y = B + k * H; T.deck(x0 + 0.1, z0 + 0.1, x1 - 0.1, z1 - 0.1, y, { hole }); T.steel(sx, sz, dir, 1.3, H, y - H, { run: 0.25 });
    T.rail2(x0 + 0.2, z0 + 0.2, x1 - 0.2, z0 + 0.2, y); T.rail2(x0 + 0.2, z1 - 0.2, x1 - 0.2, z1 - 0.2, y); T.rail2(x0 + 0.2, z0 + 0.2, x0 + 0.2, z1 - 0.2, y); T.rail2(x1 - 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2, y); };
  // first flight north along the east side, second south along the west side, a metre of deck before and after each
  lv(1, [x1 - 1.9, z1 - 4.9, x1 - 0.4, z1 - 0.5], x1 - 1.15, 'n', z1 - 0.6); lv(2, [x0 + 0.4, z0 + 1.3, x0 + 1.9, z0 + 5.6], x0 + 1.15, 's', z0 + 1.3);
  T.rail2(x1 - 2.0, z1 - 4.9, x1 - 2.0, z1 - 0.3, B + H); T.rail2(x0 + 2.0, z0 + 1.3, x0 + 2.0, z0 + 5.6, B + 2 * H); T.rail2(x0 + 0.3, z0 + 1.2, x0 + 2.0, z0 + 1.2, B + 2 * H);
  w.B(x0, B + 3 * H - 0.2, z0, x1, B + 3 * H, z1, 'ln_deck', { color: '#5d625e' });
  // lift shaft, risers and cable ladders up the back
  w._free = true; w.B(53, B, z1 - 1.9, 55, B + N * H + 2.6, z1 - 0.2, 'ln_corr', { ...NC, color: '#b4b8b1' }); for (let i = 0; i < 5; i++) K.rod([56 + i * 0.32, B, z1 - 0.05], [56 + i * 0.32, B + (N - 1 - i) * H, z1 - 0.05], 0.09 + (i % 2) * 0.05, 0.09 + (i % 2) * 0.05, ['#b7b6ae', '#7a3a30', '#b7b6ae', '#3f5f72', '#8b8c86'][i]);
  // service arms: box trusses with a floor and sides of mesh, the umbilical cabin at the end, hoses as thick as a thigh; the top one stands swung away
  const az = z0 + 0.45, arm = (y, x, ze, half, col, cab) => {
    const n = 5, hh = 2.3; for (const s of [-half, half]) for (const dy of [0, hh]) K.bar([x + s, y + dy, az], [x + s, y + dy, ze], 0.26, col);
    for (let i = 0; i < n; i++) { const a = az + (ze - az) * i / n, b = az + (ze - az) * (i + 1) / n; for (const s of [-half, half]) { K.bar([x + s, i % 2 ? y + hh : y, a], [x + s, i % 2 ? y : y + hh, b], 0.14, col); K.bar([x + s, y, b], [x + s, y + hh, b], 0.15, col); for (const h of [0.6, 1.1]) K.bar([x + s * 0.93, y + h, a], [x + s * 0.93, y + h, b], 0.05, '#a88a34'); } for (const dy of [0, hh]) K.bar([x - half, y + dy, b], [x + half, y + dy, b], 0.15, col); K.bar([x - half, y + hh, a], [x + half, y + hh, b], 0.10, col); }
    w.B(x - half, y + 0.05, ze, x + half, y + 0.13, az, 'ln_deck', { ...NC, color: '#5d625e' }); for (const s of [-1, 1]) K.bar([x + s * half, y - 1.9, az], [x + s * half, y - 0.1, az - 2.4], 0.2, col);
    for (const [q, r, c] of [[-0.45, 0.13, '#b7b6ae'], [0.0, 0.09, '#7a3a30'], [0.4, 0.15, '#c5c2b8']]) K.rod([x + q, y + hh + 0.3, az], [x + q, y + hh + 0.3, ze + 0.6], r, r, c);
    if (cab === 'cabin') { w.B(x - half - 0.35, y - 0.25, ze - 0.1, x + half + 0.35, y + 2.75, ze + 1.9, 'ln_corr', { ...NC, color: '#c9cac4' }); w.B(x - half - 0.45, y + 2.75, ze - 0.2, x + half + 0.45, y + 2.95, ze + 2.0, 'ln_hull', { ...NC, color: '#7c837e' }); w.B(x - half - 0.45, y - 0.42, ze - 0.2, x + half + 0.45, y - 0.25, ze + 2.0, 'ln_hull', { ...NC, color: '#7c837e' }); for (let i = 0; i < 4; i++) w.B(x - half - 0.2 - i * 0.02, y - 0.05 - i * 0.02, ze - 0.24 - i * 0.12, x + half + 0.2 + i * 0.02, y + 2.5 + i * 0.02, ze - 0.14 - i * 0.12, 'paint', { ...NC, color: i % 2 ? '#2c2e2f' : '#3b3e40' }); }
    if (cab === 'plate') { w.B(x - 0.8, y - 0.1, ze - 0.35, x + 0.8, y + 1.9, ze, 'ln_hull', { ...NC, color: '#8a8f89' }); for (const [q, h, r] of [[-0.4, 1.35, 0.26], [0.4, 1.35, 0.26], [0, 0.45, 0.33]]) { K.rod([x + q, y + h, ze - 0.35], [x + q, y + h, ze - 0.75], r, r * 0.8, '#35373a'); K.rod([x + q, y + h, ze - 0.42], [x + q, y + h, ze - 0.5], r * 1.3, r * 1.3, '#8b8c86'); } }
    // hoses from the pipes over the arm to the plate, and slack ones below it
    if (cab) for (const [q, r, s] of [[-0.62, 0.15, 1.5], [0.62, 0.15, 1.9], [0.2, 0.10, 1.1]]) T.hose([x + q, y - 0.05, az - 1.2], [x + q * 0.75, y + (cab === 'cabin' ? -0.3 : 0.2), ze - 0.1], s, r);
  };
  arm(B + 9.0, 54, -20.55, 0.9, gr, 'plate'); arm(B + 21, 54, -20.55, 1.0, gr, 'plate'); arm(B + 33, 54, -20.75, 1.05, gr, 'cabin');
  // swung away: along the west face, its hoses hanging
  { const y = B + 41, X = x0 - 0.5; for (const zz of [z0 - 0.2, z0 + 1.5]) for (const dy of [0, 1.9]) K.bar([X + 0.6, y + dy, zz], [X - 6.4, y + dy, zz], 0.2, red); for (let i = 0; i < 4; i++) { const a = X + 0.4 - i * 1.7, b = a - 1.7; for (const zz of [z0 - 0.2, z0 + 1.5]) { K.bar([a, i % 2 ? y : y + 1.9, zz], [b, i % 2 ? y + 1.9 : y, zz], 0.11, red); K.bar([b, y, zz], [b, y + 1.9, zz], 0.12, red); } K.bar([b, y, z0 - 0.2], [b, y, z0 + 1.5], 0.12, red); K.bar([b, y + 1.9, z0 - 0.2], [b, y + 1.9, z0 + 1.5], 0.12, red); } T.hose([X - 6.2, y, z0 + 0.6], [X - 0.2, y - 1.0, z0 + 0.6], 3.4, 0.14); T.hose([X - 5.6, y, z0 + 0.2], [X - 0.2, y - 2.2, z0 + 0.3], 4.0, 0.11); }
  // hammerhead crane on top
  const Y = B + N * H; K.rod([54, Y, -10.5], [54, Y + 5, -10.5], 1.0, 0.85, red, { seg: 16 }); for (const s of [-0.5, 0.5]) { K.bar([54 + s, Y + 5, -4], [54 + s, Y + 5, -26], 0.3, red); K.bar([54 + s, Y + 6.2, -7], [54 + s, Y + 6.2, -14], 0.16, red); for (let z = -7, k = 0; z >= -14; z -= 1.75, k++) { K.bar([54 + s, Y + 5, z], [54 + s, Y + 6.2, z], 0.12, red); if (z > -13) K.bar([54 + s, Y + (k % 2 ? 6.2 : 5), z], [54 + s, Y + (k % 2 ? 5 : 6.2), z - 1.75], 0.09, red); } K.bar([54 + s, Y + 6.2, -14], [54 + s, Y + 5, -16.4], 0.12, red); K.bar([54 + s, Y + 6.2, -7], [54 + s, Y + 5, -5.4], 0.12, red); } for (let z = -25; z < -4; z += 2) K.bar([53.5, Y + 5, z], [54.5, Y + 5, z + 1], 0.09, red); w.B(53, Y + 4.4, -5.2, 55, Y + 5.6, -3.8, 'concrete', NC); K.bar([54, Y + 9, -10.5], [54, Y + 5.2, -24], 0.07, '#4a3a34'); K.bar([54, Y + 9, -10.5], [54, Y + 5.2, -5], 0.07, '#4a3a34'); K.bar([54, Y + 5, -10.5], [54, Y + 9, -10.5], 0.3, red); K.bar([54, Y + 5, -20], [54, Y - 2, -20], 0.05, '#1c1c1c');
  w._free = false;
  w.B(53, B, z1 - 1.9, 55, B + 13, z1 - 0.2, 'metal', { visible: false });
  w.lootAt('weaponbox', 51.3, B + H, z0 + 0.66, PI); w.lootAt('medcase', 56.8, B + 2 * H, z0 + 0.9, 0); w.lootAt('computer', 54.4, B + 2 * H, z1 - 2.6, PI);
  // on every landing: a bracket, a hooded floodlight with its lens turned down, a pool of light on the plate below it (every third one is a lamp of the light volume)
  w._free = true; for (let k = 3; k < N; k++) for (const [a, b, nx, nz] of [[x0 + 1.4, z0 + 0.3, 0, -1], [x1 - 1.4, z0 + 0.3, 0, -1], [x0 + 0.3, z0 + 3.6, -1, 0], [x1 - 0.3, z0 + 3.6, 1, 0], [x0 + 1.6, z1 - 0.3, 0, 1]]) {
    if (w.hash(k, a, b) < 0.18) continue; const y = B + k * H + H - 0.66, X = a + nx * 0.62, Z = b + nz * 0.62; K.bar([a, y + 0.1, b], [X, y + 0.16, Z], 0.07, '#4a4e4b'); w.B(X - 0.34, y - 0.02, Z - 0.34, X + 0.34, y + 0.05, Z + 0.34, 'paint', { ...NC, color: '#4a4e4b' }); w.B(X - 0.18, y + 0.05, Z - 0.18, X + 0.18, y + 0.2, Z + 0.18, 'paint', { ...NC, color: '#3e4340' }); w.B(X - 0.22, y - 0.10, Z - 0.22, X + 0.22, y - 0.02, Z + 0.22, w.props.on ? 'tlampN' : 'paint', { ...NC, color: '#ffe9c4' });
    if (k < 6 && nz) T.L.spot(X, y - 0.3, Z, 6, 9, true, true); if ((k + (nx ? 1 : 0)) % 2) T.L.halo(X, y - 0.1, Z, 2.3, '#ffdca8', 1.2);
    // its light on the floor of the landing: a film that glows with the lamp
    pool(w, K, X - nx * 1.7, B + k * H + 0.012, Z - nz * 1.7);
  } w._free = false;
  for (const [a, b] of [[x0 + 0.3, z0 + 0.3], [x1 - 0.3, z1 - 0.3]]) beacon(w, K, T, a, B + N * H + 0.1, b, 3.6); beacon(w, K, T, 54, Y + 9.15, -10.5, 4.6); beacon(w, K, T, 54, Y + 5.2, -25.8, 3.2);
  for (const y of [B + 3.2, B + 7.2]) for (const x of [x0 + 0.8, x1 - 0.8]) bulkhead(w, K, T, x, y - 0.35, z0 + 0.12, 0, -1, 5, 13);
}
/** Warm patch on a floor under a lamp of the tower, only after dark (one mesh: rows of quads fading outwards). */
function pool(w, K, x, y, z, r = 1.9) {
  if (!w.props.on) return; const F = w._pools ||= { p: [], c: [] };
  for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2, b = (i + 1) / 14 * PI * 2; F.p.push(x, y, z, x + Math.cos(b) * r, y, z + Math.sin(b) * r, x + Math.cos(a) * r, y, z + Math.sin(a) * r); F.c.push(1, 0.82, 0.55, 0, 0, 0, 0, 0, 0); }
}
export function pools(w) {
  const F = w._pools; if (!F) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(F.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(F.c, 3)); POOLM ||= new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(0.10, 0.10, 0.10), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const m = new THREE.Mesh(g, POOLM); m.visible = false; m.name = 'pools'; m.renderOrder = 2; m.userData.noLV = true; w.objects.add(m); (w.nightGlows ||= []).push(m); w._pools = null;
}
let POOLM = null;

// ------------------------------------------------------------ the rocket 「鵲」 No. 4
let RM = null;
/** One picture round the whole vehicle: u = round it, v = height from the engines (0) to the nose (1). */
function rocketMat() {
  if (RM) return RM; const R = mulberry32(9041);
  const map = canvasTexture(2048, (c, W, H) => {
    const Y = (v) => H * (1 - v), band = (v0, v1, col) => { c.fillStyle = col; c.fillRect(0, Y(v1), W, Y(v0) - Y(v1)); };
    band(0, 0.055, '#6d6a62'); band(0.055, 0.50, '#a8743f'); band(0.50, 0.575, '#a9a79e'); band(0.575, 0.72, '#9c6c3c'); band(0.72, 1, '#aeaca3');      // painted white eleven years ago: under a low sun a fresh white has no form left
    for (let i = 0; i < 12; i++) for (let j = 0; j < 14; j++) { const v0 = 0.055 + j * 0.0475; if (v0 > 0.70 || (v0 > 0.47 && v0 < 0.57)) continue; c.fillStyle = `rgba(${R() < 0.55 ? '74,40,18' : '226,176,118'},${R() * 0.20})`; c.fillRect(i * W / 12, Y(v0 + 0.0475), W / 12, H * 0.0475); c.fillStyle = 'rgba(66,38,20,0.30)'; c.fillRect(i * W / 12, Y(v0 + 0.0475), 3, H * 0.0475); c.fillRect(i * W / 12, Y(v0), W / 12, 2); }      // sprayed in fields, every batch cured to another brown
    for (let i = 0; i < 60; i++) { const x = R() * W, y = Y(0.06 + R() * 0.66), r = 60 + R() * 220, q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${R() < 0.6 ? '88,46,20' : '232,190,138'},${0.10 + R() * 0.18})`); q.addColorStop(1, 'rgba(120,70,34,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 10; i++) for (const [v0, v1] of [[0.72, 0.785], [0.785, 0.85], [0.85, 0.92]]) { c.fillStyle = `rgba(${R() < 0.6 ? '96,92,82' : '255,255,250'},${R() * 0.13})`; c.fillRect(i * W / 10, Y(v1), W / 10, Y(v0) - Y(v1)); c.fillStyle = 'rgba(70,66,58,0.35)'; c.fillRect(i * W / 10, Y(v1), 2, Y(v0) - Y(v1)); }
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
  return floodLit(RM, 'ROCKET');
}
function rocket(w, K, T) {
  const { x, z, y } = ROCKET, L = 47.5, R0 = 2.6, prof = [[0.0, 0], [2.35, 0], [R0, 1.4], [R0, 23.6], [2.62, 23.7], [2.62, 27.3], [R0, 27.4], [R0, 34.2], [2.78, 35.0], [2.78, 40.2], [2.62, 42.2], [2.2, 44.2], [1.55, 45.9], [0.75, 47.1], [0.25, 47.45], [0, 47.5]];
  const lathe = (P, seg, v0 = 0, v1 = 1, h = L) => { const g = new THREE.LatheGeometry(P.map(([r, q]) => new THREE.Vector2(r, q)), seg), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setY(i, v0 + (v1 - v0) * p.getY(i) / h); return g; };
  const add = (g, px, py, pz) => { const m = new THREE.Mesh(g, rocketMat()); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; w.objects.add(m); return m; }; list(w, rocketMat());
  add(lathe(prof, 56), x, y, z).rotation.y = PI * 0.75;
  // strap-on boosters: white, soot at the skirt (their picture is the fairing's part)
  const bp = [[0, 0], [1.42, 0], [1.42, 0.9], [1.25, 1.8], [1.25, 13.6], [1.05, 15.2], [0.6, 16.6], [0.12, 17.4], [0, 17.45]], ring = (cx, cz, h, r, t, col, hh = 0.16) => K.rod([cx, h, cz], [cx, h + hh, cz], r + t, r + t, col, { seg: 36 });
  // nozzle bell: throat, curve, lip; dark inside
  const bell = (cx, yt, cz, R, h, col = '#4a433d') => { const q = [[0, 0.30], [0.12, 0.42], [0.3, 0.60], [0.55, 0.80], [0.8, 0.93], [1, 1]]; for (let i = 1; i < q.length; i++) K.rod([cx, yt - q[i][0] * h, cz], [cx, yt - q[i - 1][0] * h, cz], q[i][1] * R, q[i - 1][1] * R, col, { caps: false, seg: 28 }); for (const t of [0.42, 0.68]) K.rod([cx, yt - t * h - 0.03, cz], [cx, yt - t * h + 0.03, cz], R * (0.30 + t * 0.72), R * (0.30 + t * 0.72), '#6d6258', { seg: 28 }); K.rod([cx, yt - h, cz], [cx, yt - h + 0.07, cz], R * 1.03, R * 1.03, '#7a6d60', { caps: false, seg: 28 }); K.rod([cx, yt - h * 0.55, cz], [cx, yt - h * 0.52, cz], R * 0.8, R * 0.8, '#0c0b0a', { seg: 20 }); };
  for (const s of [-1, 1]) {
    const bx = x + s * (R0 + 1.45), Y = y - 0.2; add(lathe(bp, 36, 0.86, 0.99, 17.45), bx, Y, z); w.disc(bx, z, 1.25, Y, 16); w._free = true;
    for (const h of [1.9, 5.2, 8.5, 11.8, 13.5]) ring(bx, z, Y + h, 1.25, 0.035, h === 13.5 ? '#3a3d3e' : '#a9a79f', 0.12); ring(bx, z, Y + 0.02, 1.42, 0.05, '#4b4640', 0.3); bell(bx, Y + 0.05, z, 0.98, 1.5);
    // forward fitting: a cast shoe on the tank, a ball joint, two sway braces; aft: a ring with three struts
    const f = Y + 12.6; w.B(x + s * (R0 - 0.05) - 0.12, f - 0.55, z - 0.5, x + s * (R0 - 0.05) + 0.16 * s + 0.12, f + 0.55, z + 0.5, 'ln_hull', { ...NC, color: '#8d8c85' }); K.rod([x + s * R0, f, z], [x + s * (R0 + 0.32), f, z], 0.30, 0.17, '#7d7f7b', { seg: 16 }); for (const q of [-0.75, 0.75]) K.rod([x + s * (R0 - 0.18), f + 0.9, z + q], [bx - s * 1.0, f - 0.1, z + q], 0.075, 0.075, '#6d706c');
    const g = Y + 2.6; ring(x, z, g - 0.18, R0, 0.07, '#8d8c85', 0.36); for (const q of [-1.15, 0, 1.15]) { const zz = z + q * 0.9, xa = x + s * Math.sqrt(R0 * R0 - (q * 0.9) ** 2), xb = bx - s * Math.sqrt(1.25 * 1.25 - (q * 0.9) ** 2); K.rod([xa, g, zz], [xb, g + (q ? 0.5 : -0.2), zz], 0.11, 0.11, '#6d706c', { seg: 12 }); for (const X of [xa, xb]) K.rod([X - 0.12, g + (X === xa ? 0 : q ? 0.5 : -0.2), zz], [X + 0.12, g + (X === xa ? 0 : q ? 0.5 : -0.2), zz], 0.19, 0.19, '#8d8c85', { seg: 12 }); }
    w.B(bx - 0.16, Y + 2.0, z + 1.18, bx + 0.16, Y + 13.4, z + 1.36, 'ln_hull', { ...NC, color: '#b9b7ae' }); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; K.rod([bx + Math.cos(a) * 1.5, Y + 0.25, z + Math.sin(a) * 1.5], [bx + Math.cos(a) * 1.5, Y + 1.1, z + Math.sin(a) * 1.5], 0.16, 0.05, '#6d6258'); }      // cable tunnel, separation motors
    w._free = false;
  }
  w.disc(x, z, R0, y, 30); w._free = true;
  // engine bay and two bells; ring frames and stringers of the bare bays; feed line, vent line and cable tunnel with their brackets
  K.rod([x, y - 0.5, z], [x, y + 0.02, z], 1.9, 2.35, '#57504a', { seg: 36 }); for (const q of [-1.02, 1.02]) bell(x, y - 0.4, z + q, 0.98, 1.95); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; K.rod([x + Math.cos(a) * 1.5, y - 0.5, z + Math.sin(a) * 1.5], [x + Math.cos(a) * 0.7, y - 1.1, z + Math.sin(a) * 1.3], 0.05, 0.05, '#8a7a5c'); }
  for (const [h, t] of [[1.4, 0.03], [7.4, 0.025], [12.6, 0.025], [18.1, 0.025], [23.55, 0.06], [27.3, 0.06], [30.8, 0.025], [34.1, 0.05]]) ring(x, z, y + h, R0, t, t > 0.04 ? '#c4c1b6' : '#7d5531', t > 0.04 ? 0.14 : 0.10);
  for (let i = 0; i < 60; i++) { const a = i / 60 * PI * 2; K.bar([x + Math.cos(a) * 2.65, y + 23.75, z + Math.sin(a) * 2.65], [x + Math.cos(a) * 2.65, y + 27.25, z + Math.sin(a) * 2.65], 0.085, '#cfcdc4'); }
  const line = (a, r, h0, h1, col, st = 2.6) => { const px = x + Math.cos(a) * (R0 + r + 0.05), pz = z + Math.sin(a) * (R0 + r + 0.05); K.rod([px, y + h0, pz], [px, y + h1, pz], r, r, col, { seg: 14 }); for (let h = h0 + 0.8; h < h1; h += st) { K.rod([px, y + h, pz], [px, y + h + 0.16, pz], r * 1.22, r * 1.22, '#8b8c86', { seg: 14 }); K.bar([x + Math.cos(a) * (R0 - 0.02), y + h + 0.08, z + Math.sin(a) * (R0 - 0.02)], [px, y + h + 0.08, pz], 0.12, '#8b8c86'); } K.rod([px, y + h1, pz], [x + Math.cos(a) * (R0 - 0.2), y + h1 + r * 1.6, z + Math.sin(a) * (R0 - 0.2)], r, r, col, { seg: 14 }); K.rod([px, y + h0, pz], [x + Math.cos(a) * (R0 - 0.2), y + h0 - r * 1.6, z + Math.sin(a) * (R0 - 0.2)], r, r, col, { seg: 14 }); };
  line(PI * 0.72, 0.24, 1.8, 23.0, '#d2cfc5'); line(PI * 0.80, 0.09, 1.8, 33.4, '#b9b7ae'); line(-PI * 0.30, 0.16, 1.8, 23.0, '#b9834c'); for (const a of [PI * 0.40, -PI * 0.62]) { const c = Math.cos(a), s = Math.sin(a), px = x + c * (R0 + 0.06), pz = z + s * (R0 + 0.06); for (let h = 1.6; h < 33.6; h += 1.6) K.bar([px, y + h, pz], [px, y + h + 1.52, pz], 0.26, h > 23 && h < 27.4 ? '#c4c1b6' : '#b07c48'); }
  w._free = false;
}

/** Foot of the vehicle: panels and rivets of the skirt, foil over the engine bay, clamps with their rams, the plates where the ground lines plug in, what is written on it. */
function tail(w, K, T) {
  const { x, z, y } = ROCKET, R = (h) => 2.35 + 0.25 * Math.min(1, Math.max(0, h / 1.4)), P = (a, h, o = 0) => [x + Math.cos(a) * (R(h) + o), y + h, z + Math.sin(a) * (R(h) + o)], f = w._free; w._free = true;
  for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * PI; K.bar(P(a, 0.06, 0.012), P(a, 1.36, 0.012), 0.045, i % 4 ? '#6d6a63' : '#8a867c'); if (i % 4 === 0) for (let k = 0; k < 7; k++) K.rod(P(a + 0.03, 0.15 + k * 0.18, -0.01), P(a + 0.03, 0.15 + k * 0.18, 0.018), 0.014, 0.014, '#a8a498', { seg: 6 }); }
  for (const h of [0.03, 0.72]) for (let i = 0; i < 48; i++) K.bar(P(i / 48 * 2 * PI, h, 0.02), P((i + 1) / 48 * 2 * PI, h, 0.02), 0.06, '#8a867c');
  for (const [a, h, u, v, c] of [[0.42, 0.40, 0.10, 0.22, '#8f7a4a'], [1.16, 0.95, 0.09, 0.18, '#a09c90'], [2.62, 0.42, 0.10, 0.22, '#a09c90'], [3.8, 0.95, 0.09, 0.18, '#8f7a4a'], [5.1, 0.40, 0.12, 0.22, '#a09c90'], [5.75, 0.95, 0.09, 0.18, '#a09c90']]) { const q = [P(a - u, h - v, 0.045), P(a + u, h - v, 0.045), P(a + u, h + v, 0.045), P(a - u, h + v, 0.045)]; K.quad(...q, c); K.quad(...[...q].reverse(), c); for (let k = 0; k < 4; k++) K.rod(q[k], q[k].map((e, j) => e + (j === 1 ? 0 : (e - [x, 0, z][j]) * 0.006)), 0.018, 0.018, '#3a3a36', { seg: 6 }); }      // hatches
  // crumpled foil between the skirt and the two bells
  for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI, b = (i + 1) / 40 * 2 * PI, e = (t, r, h) => [x + Math.cos(t) * r, y + h + 0.09 * (w.hash(Math.round(t * 40), r) - 0.5), z + Math.sin(t) * r]; const c = ['#a5823e', '#7d6230', '#c09a50', '#5d4a28'][Math.floor(w.hash(i, 5) * 4)]; for (const [r0, h0, r1, h1] of [[2.3, 0.0, 1.95, -0.30], [1.95, -0.30, 1.88, -0.62]]) { K.quad(e(a, r0, h0), e(b, r0, h0), e(b, r1, h1), e(a, r1, h1), c); K.quad(e(a, r1, h1), e(b, r1, h1), e(b, r0, h0), e(a, r0, h0), c); } }
  // four clamps: a forged jaw over the skirt ring, its pin, a ram with a bright rod, two pressure lines, stripes on the arm
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const a = Math.atan2(dz, dx), A = (r, h, s = 0) => [x + Math.cos(a) * r - Math.sin(a) * s, y + h, z + Math.sin(a) * r + Math.cos(a) * s]; for (const s of [-0.24, 0.24]) { K.bar(A(3.1, -0.1, s), A(2.95, 0.42, s), 0.13, '#6f6a60'); K.bar(A(2.95, 0.40, s), A(2.45, 0.36, s), 0.15, '#6f6a60'); } K.bar(A(2.5, 0.36, -0.34), A(2.5, 0.36, 0.34), 0.14, '#8d8779'); K.rod(A(3.06, 0.02, -0.40), A(3.06, 0.02, 0.40), 0.075, 0.075, '#b9b5a8', { seg: 14 });
    K.rod(A(3.75, -0.62), A(3.4, -0.12), 0.11, 0.11, '#a08a3a', { seg: 16 }); K.rod(A(3.4, -0.12), A(3.02, 0.30), 0.05, 0.05, '#c9c7be', { seg: 12 }); for (const s of [-0.1, 0.1]) T.tube([A(3.75, -0.5, s), A(3.95, -0.35, s * 2), A(4.2, -0.7, s * 3), A(4.3, -1.15, s * 3)], 0.022, '#1c1d1d', 7); for (let k = 0; k < 5; k++) { const q = 3.0 + k * 0.26, h = -0.36 - k * 0.22; K.bar(A(q, h, -0.43), A(q, h, 0.43), 0.10, k % 2 ? '#1f1e1b' : '#a8862e'); }
  }
  // umbilical plates: three couplings each, hoses that sag to the tail masts, frost-bleached paint under them
  for (const s of [-1, 1]) { const a = Math.atan2(1.55, s * 2.0), a0 = P(a, 1.9, 0.02), N = [Math.cos(a), Math.sin(a)], U = [-N[1], N[0]], Q = (u, h, o) => [a0[0] + U[0] * u + N[0] * o, y + h, a0[2] + U[1] * u + N[1] * o]; for (const o of [0.02, 0.10]) { const q = [Q(-0.42, 1.5, o), Q(0.42, 1.5, o), Q(0.42, 2.5, o), Q(-0.42, 2.5, o)]; K.quad(...q, '#9a978b'); K.quad(...[...q].reverse(), '#9a978b'); } for (let i = 0; i < 3; i++) { const h = 1.72 + i * 0.28, u = (i % 2 - 0.5) * 0.3; K.rod(Q(u, h, 0.02), Q(u, h, 0.24), 0.105, 0.105, '#6f7a7c', { seg: 18 }); K.rod(Q(u, h, 0.24), Q(u, h, 0.30), 0.135, 0.135, '#b0ac9e', { seg: 18 }); const e = [x + s * 5.0, y + 1.5 + i * 0.32, z + 5.9 - i * 0.12], b = Q(u, h, 0.30); T.tube(Array.from({ length: 11 }, (_, k) => { const t = k / 10; return [b[0] + (e[0] - b[0]) * t, b[1] + (e[1] - b[1]) * t - 0.75 * 4 * t * (1 - t) * (0.7 + i * 0.15), b[2] + (e[2] - b[2]) * t]; }), 0.075, i === 1 ? '#a9a79c' : '#242626', 12); } }
  w._free = f;
  const word = (t, a, h, wd, ht, col) => T.stencil(t, (u, v) => { const q = a - (u - 0.5) * wd / 2.62, c = Math.cos(q), s = Math.sin(q), r = (h > 1.4 ? 2.6 : R(h)) + 0.03; return [x + c * r, y + h + (v - 0.5) * ht, z + s * r, c, 0, s]; }, col, 8, 1);
  word('液体水素 充填口', 2.0, 3.1, 1.7, 0.30, '#2a201a'); word('液体水素 充填口', 1.0, 3.1, 1.7, 0.30, '#2a201a'); word('手を触れるな', -0.9, 2.2, 1.5, 0.26, '#8a2a1e'); word('手を触れるな', -2.3, 2.2, 1.5, 0.26, '#8a2a1e'); for (const a of [-1.57, 1.57]) word('段間部 作業口', a, 25.2, 1.8, 0.34, '#3a3a36');
}

// ------------------------------------------------------------ yard masts with lamps, one at every corner of the mound that has no lightning mast
function masts(w, K, T) {
  for (const [x, z] of [[27, -50.5], [30, -8]]) { K.rod([x, PAD_Y, z], [x, PAD_Y + 17, z], 0.22, 0.12, '#6f7470', { seg: 10 }); w.C(x, PAD_Y - 0.1, z, 0.9, 0.5, 0.9, 'concrete'); w.C(x, PAD_Y + 0.4, z, 0.4, 15.4, 0.4, 'metal', { visible: false, noNav: true }); w._free = true; for (const d of [-0.8, 0, 0.8]) { w.B(x + d - 0.28, PAD_Y + 16.8, z - 0.2, x + d + 0.28, PAD_Y + 17.2, z + 0.24, 'paint', { ...NC, color: '#4a4e4b' }); w.B(x + d - 0.22, PAD_Y + 16.78, z - 0.14, x + d + 0.22, PAD_Y + 16.8, z + 0.18, w.props.on ? 'tlampN' : 'paint', { ...NC, color: '#ddd' }); } w._free = false; T.L.halo(x, PAD_Y + 16.7, z, 4.4, '#f6efdc', 2.4); T.L.spot(x + 1.1, PAD_Y + 16.5, z + (z < -30 ? 1.1 : -0.2), 60, 40, true, true); }
  // the three lightning masts carry a bracket of lamps each at the same height: the whole top of the mound lies in their light
  for (const [x, z, h] of YARD.slice(2)) { const m = x < 54 ? 29 : 79, s = Math.sign(x - m), y = PAD_Y + h; w._free = true; K.bar([m + s * 1.6, y + 0.25, z], [x + s * 0.3, y + 0.25, z], 0.12, '#6f7470'); K.bar([m + s * 1.7, y - 1.1, z], [x - s * 0.2, y + 0.2, z], 0.08, '#6f7470'); K.bar([x, y + 0.25, z - 1.1], [x, y + 0.25, z + 1.1], 0.1, '#6f7470'); for (const d of [-0.8, 0, 0.8]) { w.B(x - 0.22, y + 0.02, z + d - 0.27, x + 0.22, y + 0.2, z + d + 0.27, 'paint', { ...NC, color: '#4a4e4b' }); w.B(x - 0.16, y, z + d - 0.21, x + 0.16, y + 0.02, z + d + 0.21, w.props.on ? 'tlampN' : 'paint', { ...NC, color: '#ddd' }); } w._free = false; T.L.halo(x, y - 0.1, z, 4.2, '#f6efdc', 2.2); T.L.spot(x, y - 0.3, z, 52, 38, true, true); }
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
  const g = new THREE.LatheGeometry([[0, 0], [1.4, 0.1], [3.4, 1.2], [5.0, 2.9], [5.7, 5.0], [5.7, 7.4], [5.0, 9.0], [3.2, 10.2], [1.2, 10.7], [0, 10.8]].map(([r, y]) => new THREE.Vector2(r, y)), 40), p = g.attributes.position, nn = g.attributes.normal, I = g.index, F = K.rf['solid#'] ||= { p: [], u: [], c: [], n: [] }, A = new THREE.Color('#9f9e95'), B = new THREE.Color('#6f6a5c'), c = new THREE.Color();
  for (let i = 0; i < I.count; i++) { const k = I.getX(i); c.copy(A).lerp(B, Math.max(0, 0.6 - p.getY(k) / 6)); F.p.push(x + p.getX(k), H + p.getY(k), z + p.getZ(k)); F.n.push(nn.getX(k), nn.getY(k), nn.getZ(k)); F.u.push(0, p.getY(k) / 4); F.c.push(c.r, c.g, c.b); }
  w._free = true; K.rod([x, 0, z], [x, H + 0.3, z], 0.85, 0.85, '#a3a59e'); w._free = false; w.disc(x, z, 0.85, 0, H); w.C(x, 0, z, 2.6, 0.4, 2.6, 'concrete');
  for (const a0 of [PI / 2, -PI / 2, PI]) T.stencil('消音注水塔', (u, v) => { const a = a0 - (u - 0.5) * 1.7; return [x + Math.cos(a) * 5.73, H + 5.15 + v * 2.1, z + Math.sin(a) * 5.73, Math.cos(a), 0, Math.sin(a)]; }, '#2f4c60', 16, 1);
  T.pipe([[x, 0.9, z + 0.6], [x, 0.9, z + 10], [30, 0.9, -64.6]], 0.5, '#8f938d'); T.pipe([[30, 0.9, -64.6], [38, 6.0, -53.4], [38, 6.0, -44], [41, 6.4, -39]], 0.5, '#8f938d', {});
  w.lootAt('toolbox', 9.4, 0, -76.4, -PI / 2);
}
