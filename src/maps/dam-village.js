// ============================================================
// GREYZONE — 灰沢ダム: everything round the dam that is not the dam or the power station.
//  • roads (asphalt ribbons draped on the terrain, lines, guard rails, cut-slope frames)
//  • 管理事務所 on the west abutment (2F 操作室 = yellow card), parking, garage, monument
//  • east plaza (lookout, toilets), rock shed at the east exit
//  • 職員宿舎 A/B (three storeys, open galleries, room 203 = key) + 旧灰沢分校 on the west terrace
//  • 灰沢神社 above the west road, materials yard on the west bank, the toe aprons
//  • 艇庫 (key) + floating pier on the reservoir, the drowned old road
//  • scatterNature: cedars (collision), undergrowth, boulders, the far forest
// ============================================================
import { lerp, clamp } from '../utils.js';
import { mulberry32, createNoise2D } from '../noise.js';
import { addLockedRoom } from '../doors.js';
import {
  HALF, CREST, LAKE, HWL, DAM, BASIN, PH, ROADS, STAIRS, PADS, groundY, farY, slopeAt, roadDist, onStairs, riverX, damHeight,
} from './dam-terrain.js';
import { slab } from './dam-power.js';

const PI = Math.PI;
const WALL = '#d3cfc1', RAILC = '#8a8f8c', DARK = '#3c4340', WOOD = '#8a6a4a';
const _s = { x: 0, z: 0, s: 0 };

// ------------------------------------------------------------ helpers
/** Points every `step` m along a road centre line, shifted sideways by `off` (+ = left of the direction of travel): [x, z, dirx, dirz]. */
function along(pts, step, off = 0, from = 0, to = 1e9) {
  const out = [];
  let acc = 0, next = from;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
    while (next <= acc + l && next <= to) { const t = next - acc; out.push([a[0] + ux * t + uz * off, a[1] + uz * t - ux * off, ux, uz]); next += step; }
    acc += l;
  }
  return out;
}
/** Up-facing quad whatever the order of its corners. */
function flat(B, a, b, c, d, color) {
  const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  if (ny >= 0) B.quad(a, b, c, d, color); else B.quad(d, c, b, a, color);
}
/** Asphalt ribbon over a road (two strips so it follows the camber of the terrain mesh) + optional centre dashes. */
function ribbon(K, r, { from = 0, to = 1e9, line = false, edge = false, color = '#9a9a98', inset = 0.25 } = {}) {
  const B = K.b('road'), Mk = K.b('mark'); B.uvs = 0.12;
  const hw = r.w - inset, P = along(r.pts, 2, 0, from, to), Y = (x, z) => groundY(x, z) + 0.05;
  const row = (p) => { const [x, z, ux, uz] = p; return [[x + uz * hw, 0, z - ux * hw], [x, 0, z], [x - uz * hw, 0, z + ux * hw]].map((q) => [q[0], Math.max(Y(q[0], q[2]), Y(x, z) - 0.12), q[2]]); };
  let prev = null, k = 0;
  for (const p of P) {
    if (Math.abs(p[0]) > 172 || Math.abs(p[1]) > 172) { prev = null; continue; }
    const cur = row(p);
    if (prev) {
      flat(B, prev[0], cur[0], cur[1], prev[1], color); flat(B, prev[1], cur[1], cur[2], prev[2], color);
      const [, , ux, uz] = p, o = 0.07, c0 = prev[1], c1 = cur[1], e = 0.012;
      if (line && k % 4 < 2) flat(Mk, [c0[0] + uz * o, c0[1] + e, c0[2] - ux * o], [c1[0] + uz * o, c1[1] + e, c1[2] - ux * o], [c1[0] - uz * o, c1[1] + e, c1[2] + ux * o], [c0[0] - uz * o, c0[1] + e, c0[2] + ux * o], '#d8d8d0');
      if (edge) for (const s of [0, 2]) { const q = (v, d) => [lerp(v[s][0], v[1][0], d / hw), lerp(v[s][1], v[1][1], d / hw) + e, lerp(v[s][2], v[1][2], d / hw)]; flat(Mk, q(prev, 0.3), q(cur, 0.3), q(cur, 0.42), q(prev, 0.42), '#cfcfc6'); }
    }
    prev = cur; k++;
  }
}
/** W-beam guard rail along a list of [x, z] points (posts every 2 m, collision every metre). */
function guardrail(w, K, P, { collide = true } = {}) {
  const St = K.b('steel');
  let prev = null;
  P.forEach((p, i) => {
    const y = groundY(p[0], p[1]);
    if (i % 2 === 0) St.box(p[0] - 0.06, y - 0.2, p[1] - 0.06, p[0] + 0.06, y + 0.72, p[1] + 0.06, '#9aa09c');
    if (prev) St.bar([prev[0], prev[2] + 0.58, prev[1]], [p[0], y + 0.58, p[1]], 0.07, '#d5d8d2', 0.3);
    if (collide) w.B(p[0] - 0.3, y - 0.5, p[1] - 0.3, p[0] + 0.3, y + 0.8, p[1] + 0.3, 'metal', { visible: false, noBullet: true });
    prev = [p[0], p[1], y];
  });
}
/** A flight of thin steps (open underneath, unlike World.stairs). Returns its run. */
function flight(w, x, z, dir, wd, rise, y0, mat = 'dm_conc', color = '#b9b5a8') {
  const steps = Math.ceil(rise / 0.235), sr = rise / steps, run = 0.32;
  const dx = dir === 'e' ? 1 : dir === 'w' ? -1 : 0, dz = dir === 's' ? 1 : dir === 'n' ? -1 : 0;
  const prev = w._tag; w._tag = 'stairs';
  for (let i = 0; i < steps; i++) {
    const a0 = i * run, a1 = (i + 1) * run, top = y0 + (i + 1) * sr;
    const bx0 = dx ? x + dx * a0 : x - wd / 2, bx1 = dx ? x + dx * a1 : x + wd / 2, bz0 = dz ? z + dz * a0 : z - wd / 2, bz1 = dz ? z + dz * a1 : z + wd / 2;
    w.B(bx0, top - 0.42, bz0, bx1, top, bz1, mat, { color, noNav: true });
  }
  w._tag = prev;
  return steps * run;
}
/** Visual treads on a diagonal stair strip (the walking surface is the terrain ramp). */
function treads(K, st, mat = 'conc', color = '#b5b2a6') {
  const B = K.b(mat), [a, b] = st.pts, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), rise = b[2] - a[2], n = Math.round(Math.abs(rise) / 0.2), yaw = Math.atan2(dx, dz), run = L / n;
  for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, top = a[2] + ((i + (rise > 0 ? 1 : 0)) / n) * rise + 0.02; B.obox(a[0] + dx * f, top - 0.34, a[1] + dz * f, st.w * 2, 0.34, run + 0.02, yaw, i % 9 === 8 ? '#a5a297' : color); }
  return { yaw, L };
}
/** Parked vehicle at any ground height (World.vehicle only works at y 0). q = quarter turns. */
function car(w, K, x, y, z, q, kind = 'car', color = '#d8d8d0') {
  const tr = (lx, lz) => { const c = [[lx, lz], [-lz, lx], [-lx, -lz], [lz, -lx]][q & 3]; return [x + c[0], z + c[1]]; };
  const part = (lx0, y0, lz0, lx1, y1, lz1, mat, o) => { const [ax, az] = tr(lx0, lz0), [bx, bz] = tr(lx1, lz1); w.B(ax, y + y0, az, bx, y + y1, bz, mat, o); };
  const wheels = (list, r, t) => { for (const [wx, wz] of list) part(wx - t, 0, wz - r, wx + t, r * 2, wz + r, 'paint', { color: '#161616', collide: false }); };
  if (kind === 'car') { part(-0.85, 0.3, -2.1, 0.85, 0.95, 2.1, 'paint', { color }); part(-0.8, 0.95, -1.0, 0.8, 1.45, 1.0, 'paint', { color: '#2a2e30' }); wheels([[-0.9, -1.35], [0.9, -1.35], [-0.9, 1.35], [0.9, 1.35]], 0.32, 0.11); K.cov(...tr(-0.9, -2.1), ...tr(0.9, 2.1), true); }
  else if (kind === 'kei') { part(-0.7, 0.35, -1.65, 0.7, 0.9, 0.5, 'paint', { color: '#b9bdb6' }); part(-0.7, 0.35, 0.5, 0.7, 1.75, 1.65, 'paint', { color }); part(-0.66, 1.2, 1.64, 0.66, 1.65, 1.67, 'paint', { color: '#2a2e30', collide: false }); for (const s of [-1, 1]) part(s * 0.7 - 0.03, 0.9, -1.65, s * 0.7 + 0.03, 1.15, 0.5, 'paint', { color: '#b9bdb6', collide: false }); wheels([[-0.72, -1.15], [0.72, -1.15], [-0.72, 1.15], [0.72, 1.15]], 0.27, 0.09); K.cov(...tr(-0.75, -1.65), ...tr(0.75, 1.65), true); }
  else if (kind === 'patrol') { part(-0.95, 0.4, -2.4, 0.95, 1.1, 2.4, 'paint', { color: '#e6e6de' }); part(-0.92, 1.1, -0.6, 0.92, 1.8, 2.0, 'paint', { color: '#e6e6de' }); part(-0.97, 0.75, -2.42, 0.97, 0.9, 2.42, 'paint', { color: '#d8b020', collide: false }); part(-0.3, 1.8, 0.3, 0.3, 1.95, 0.7, 'paint', { color: '#d07a1e', collide: false }); wheels([[-0.98, -1.5], [0.98, -1.5], [-0.98, 1.5], [0.98, 1.5]], 0.38, 0.13); K.cov(...tr(-1, -2.4), ...tr(1, 2.4), false); }
}

export function buildVillage(w, K, rt) {
  K.region = 'roads'; roads(w, K);
  K.region = 'admin'; admin(w, K); plaza(w, K); rockShed(w, K);
  K.region = 'housing'; housing(w, K); shrine(w, K);
  K.region = 'valley'; yard(w, K); toe(w, K);
  K.region = 'lake'; lakeSide(w, K);
}

// ============================================================ roads
function roads(w, K) {
  const R = ROADS, St = K.b('steel');
  ribbon(K, R.crestW, { line: true, edge: true }); ribbon(K, R.east, { line: true, edge: true }); ribbon(K, R.west, { line: true, edge: true });
  ribbon(K, R.bridgeW); ribbon(K, R.bridgeE); ribbon(K, R.valleyE, { color: '#a8a8a2' }); ribbon(K, R.yardE, { color: '#a8a8a2' }); ribbon(K, R.housing, { color: '#a8a8a2' });
  ribbon(K, R.lakeE, { color: '#8f8a80', inset: 0.5 });       // the old road: broken, silted asphalt
  // guard rails on the valley side
  guardrail(w, K, along(R.west.pts, 1, -(R.west.w + 0.25), 18, 122));     // west road, east (valley) edge; gap = the housing spur
  guardrail(w, K, along(R.west.pts, 1, -(R.west.w + 0.25), 141, 204));
  guardrail(w, K, along(R.east.pts, 1, R.east.w + 0.25, 30, 96));         // upper east road, west (valley) edge
  guardrail(w, K, along(R.east.pts, 1, R.east.w + 0.25, 132, 172));
  guardrail(w, K, along(R.crestW.pts, 1, R.crestW.w + 0.3, 1, 12)); guardrail(w, K, along(R.crestW.pts, 1, -(R.crestW.w + 0.3), 1, 20));
  guardrail(w, K, along(R.lakeW.pts, 1, R.lakeW.w + 0.3, 14, 30), { collide: false });
  // cut-slope frames (法枠) on the hill side of the west road
  const frame = (pts, d0, d1, rows = 3, pitch = 2.5) => {
    const C = K.b('conc'), P = [];
    for (let r = 0; r <= rows; r++) P.push(along(pts, pitch, ROADS.west.w + 1.4 + r * pitch, d0, d1));
    const y = (p) => groundY(p[0], p[1]) + 0.1;
    for (let r = 0; r <= rows; r++) for (let i = 0; i < P[r].length; i++) {
      const a = P[r][i];
      if (i + 1 < P[r].length) { const b = P[r][i + 1]; C.bar([a[0], y(a), a[1]], [b[0], y(b), b[1]], 0.32, '#b9b6aa', 0.3); }
      if (r < rows && P[r + 1][i]) { const b = P[r + 1][i]; C.bar([a[0], y(a), a[1]], [b[0], y(b), b[1]], 0.32, '#b9b6aa', 0.3); }
    }
  };
  frame(R.west.pts, 40, 78); frame(R.west.pts, 96, 130, 4);
  // retaining wall at the foot of the cut (collision-free dressing) + drain pipes
  for (const p of along(R.west.pts, 2, R.west.w + 0.75, 40, 130)) { const y = groundY(p[0], p[1]); K.b('mossy').obox(p[0], y - 0.4, p[1], 0.5, 1.3, 2.06, Math.atan2(p[2], p[3]), '#aaa89c'); }
  // curve mirrors, signs, lamps
  const post = (x, z, h = 2.6) => { const y = groundY(x, z); St.bar([x, y - 0.2, z], [x, y + h, z], 0.07, '#b9bdb8'); return y; };
  const mirror = (x, z, yaw) => { const y = post(x, z, 2.9); St.cyl(x + Math.sin(yaw) * 0.08, y + 2.5, z + Math.cos(yaw) * 0.08, 0.42, 0.06, '#d07a1e', { seg: 14, axis: Math.abs(Math.sin(yaw)) > 0.7 ? 'x' : 'z' }); };
  mirror(-123.6, -4, PI / 2); mirror(-113.6, -96, 0); mirror(101.6, 31, -PI / 2);
  const rsign = (text, x, z, face, o = {}) => { const y = post(x, z); K.sign(text, x, y + 2.2, z, face, o.w || 0.9, o.h || 0.9, { bg: '#e8c020', fg: '#1a1a1a', ...o }); };
  rsign('落石注意', -116, 8, 's'); rsign('落石注意', -111, -98, 'e'); rsign('警笛鳴らせ', -123.4, -40, 'n', { bg: '#2a4a8a', fg: '#ffffff' }); rsign('落石注意', 112.6, -40, 'n');
  rsign('灰沢ダム 0.4km ↑', -43, -108, 'n', { w: 1.8, h: 0.6, bg: '#2a5a3a', fg: '#ffffff' }); rsign('発電所 →', -33.6, -50, 'n', { w: 1.4, h: 0.5, bg: '#2a5a3a', fg: '#ffffff' });
  const lamps = (r, step, off, from, to) => { for (const p of along(r.pts, step, off, from, to)) { const sg = off > 0 ? -1 : 1; K.streetLamp(p[0], groundY(p[0], p[1]), p[1], p[3] * sg, -p[2] * sg); } };
  lamps(R.west, 46, -(R.west.w + 0.9), 30, 250); lamps(R.east, 46, R.east.w + 0.9, 50, 175); lamps(R.valleyW, 38, R.valleyW.w + 0.8, 14, 100); lamps(R.valleyE, 30, -(R.valleyE.w + 0.8), 12, 50);
  // utility poles with sagging lines down the west road
  const poles = along(R.west.pts, 26, R.west.w + 0.9, 10, 250);
  let prev = null;
  for (const p of poles) {
    const y = groundY(p[0], p[1]); K.b('bark').cyl(p[0], y - 0.3, p[1], 0.16, 9.3, '#8a7a66', { rTop: 0.11, seg: 8 }); St.bar([p[0] - p[3] * 0.9, y + 8.4, p[1] + p[2] * 0.9], [p[0] + p[3] * 0.9, y + 8.4, p[1] - p[2] * 0.9], 0.09, '#8a8f8c');
    w.B(p[0] - 0.16, y - 0.3, p[1] - 0.16, p[0] + 0.16, y + 4, p[1] + 0.16, 'wood', { visible: false, noNav: true });
    const top = [p[0], y + 8.5, p[1], p[2], p[3]];
    if (prev) for (const s of [-0.8, 0, 0.8]) { const a = [prev[0] - prev[4] * s, prev[1], prev[2] + prev[3] * s], b = [top[0] - top[4] * s, top[1], top[2] + top[3] * s]; St.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.9, (a[2] + b[2]) / 2], b], 0.02, '#1c1c1c', 4); }
    prev = top;
  }
  // an abandoned kei truck in the middle of the west road, sandbag block where the road meets the crest
  car(w, K, -119.6, groundY(-119.6, -30), -30, 0, 'kei', '#5c7a8a');
  // exit dressings ---- west: the prefectural road is barricaded
  const Y = CREST;
  for (const z of [37.4, 39.2, 41.0, 42.8]) { w.B(-128.6, Y, z - 0.8, -128, Y + 0.85, z + 0.8, 'concrete'); }
  K.cov(-128.6, 36.6, -128, 43.6, true);
  K.sign('この先 通行止', -127.96, Y + 1.5, 40, 'e', 2.4, 0.7, { bg: '#f2f0e6', fg: '#b02a1e', sub: '土砂崩れのため　県土木事務所' }); for (const z of [38.9, 41.1]) St.bar([-128, Y, z], [-128, Y + 1.9, z], 0.06, RAILC);
  car(w, K, -122.5, Y, 42.2, 1, 'car', '#3a4a5a');
  // ---- north: the forest road gate
  { const gy = groundY(-41, -124.5); for (const x of [-44.2, -37.6]) { St.box(x - 0.1, gy - 0.2, -124.6, x + 0.1, gy + 1.3, -124.4, '#d07a1e'); w.B(x - 0.15, gy, -124.65, x + 0.15, gy + 1.3, -124.35, 'metal', { visible: false }); }
    St.tube([[-44.2, gy + 1.0, -124.5], [-40.9, gy + 0.7, -124.5], [-37.6, gy + 1.0, -124.5]], 0.025, '#3c4340', 4);
    K.sign('林道 灰沢線', -45.6, gy + 1.5, -123, 's', 1.4, 0.5, { bg: '#f2f0e6', fg: '#1f5a36', sub: '一般車両通行禁止　森林管理署' }); St.bar([-45.6, gy, -123], [-45.6, gy + 1.8, -123], 0.06, RAILC);
    for (let i = 0; i < 5; i++) K.b('bark').cyl(-36.4, gy + 0.3 + (i > 2 ? 0.5 : 0), -121 + (i > 2 ? (i - 3) * 0.6 + 0.3 : i * 0.6), 0.28, 4.4, '#8a6a4a', { seg: 8, axis: 'x' });
    w.B(-36.4, gy, -121.3, -32, gy + 1.1, -119.5, 'wood', { visible: false }); K.cov(-36.4, -121.3, -32, -119.5, true); w.lootAt('crate', -46.5, gy, -117.5, 0.3); }
}

// ============================================================ management office (west abutment, y 36)
function admin(w, K) {
  const Y = CREST, x0 = -104, x1 = -84, z0 = 18, z1 = 30, F2 = Y + 3.6, TOP = Y + 7.2, MAT = 'dm_conc', o = { color: WALL };
  const C = K.b('conc'), St = K.b('steel'), So = K.b('solid');
  const HS = { x0: -90.4, z0: 18.3, x1: -84.2, z1: 20.0 };
  w.B(x0, Y - 0.3, z0, x1, Y + 0.04, z1, 'floor', { collide: false });
  slab(w, x0, z0, x1, z1, F2 - 0.25, F2, [HS], 'floor');
  w.B(x0 - 0.4, TOP, z0 - 0.4, x1 + 0.4, TOP + 0.3, z1 + 0.4, MAT, { color: '#8d8f8a' });
  for (const [a, b, c, d] of [[x0 - 0.4, z0 - 0.4, x1 + 0.4, z0 - 0.2], [x0 - 0.4, z1 + 0.2, x1 + 0.4, z1 + 0.4], [x0 - 0.4, z0 - 0.4, x0 - 0.2, z1 + 0.4], [x1 + 0.2, z0 - 0.4, x1 + 0.4, z1 + 0.4]]) w.B(a, TOP + 0.3, b, c, TOP + 0.9, d, MAT, o);
  const g = (at, wd = 2.2) => ({ at, w: wd, y0: 1.0, y1: 2.3 });
  const wall2 = (axis, fixed, a0, a1, lo, up) => { w.wall(axis, fixed, a0, a1, Y, 3.6, 0.3, MAT, lo, o); w.wall(axis, fixed, a0, a1, F2, 3.6, 0.3, MAT, up, o); };
  wall2('x', z1, x0 - 0.15, x1 + 0.15, [{ at: -93, w: 2.0, y0: 0, y1: 2.3 }, g(-100.5), g(-88)], [g(-101), g(-96.6), g(-90), g(-86.4, 1.6)]);
  wall2('x', z0, x0 - 0.15, x1 + 0.15, [g(-100.5), g(-94.5)], [g(-100.5), g(-95)]);
  wall2('z', x0, z0 + 0.15, z1 - 0.15, [g(25.4)], [g(25.4)]);
  wall2('z', x1, z0 + 0.15, z1 - 0.15, [g(25.4)], [g(25.4, 3.0)]);
  // string courses, entrance canopy, name plate, flag poles
  for (const y of [Y + 3.45, TOP - 0.1]) C.box(x0 - 0.22, y, z1 + 0.15, x1 + 0.22, y + 0.2, z1 + 0.25, '#b5b2a6');
  w.B(-95.2, Y + 2.6, z1 + 0.15, -90.8, Y + 2.8, z1 + 2.4, MAT, { color: '#b5b2a6' }); for (const x of [-95, -91]) St.bar([x, Y, z1 + 2.2], [x, Y + 2.6, z1 + 2.2], 0.14, '#8a8f8c');
  K.sign('灰沢ダム管理事務所', -93, Y + 3.15, z1 + 2.42, 's', 3.6, 0.5, { bg: '#1d2a3a', sub: '県企業局　灰沢発電管理事務所' });
  K.lamp(-93, Y + 2.58, z1 + 1.3, 0.16, '#ffe2b0', Y);
  for (let i = 0; i < 3; i++) { St.cyl(-103 + i * 1.2, Y, z1 + 3.4, 0.05, 7.5, '#d5d8d2', { seg: 6 }); }
  C.box(-103.6, Y, z1 + 3.0, -99.8, Y + 0.3, z1 + 3.8, '#b5b2a6');
  for (const [x, z] of [[-86, z0 - 0.5], [-100, z0 - 0.5]]) { St.box(x - 0.5, Y + 0.2, z - 0.35, x + 0.5, Y + 1.0, z + 0.1, '#9aa09c'); }
  for (const x of [x0 + 0.5, x1 - 0.5]) St.tube([[x, TOP + 0.2, z0 - 0.22], [x, Y + 0.1, z0 - 0.22]], 0.06, '#8a8f8c', 6);
  // roof: lattice mast with a parabolic dish, level-gauge telemetry antenna, AC units
  const mx = -99, mz = 22.5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) St.bar([mx + sx * 0.6, TOP + 0.3, mz + sz * 0.6], [mx + sx * 0.2, TOP + 9, mz + sz * 0.2], 0.07, '#b03a2a');
  for (let y = 0; y < 8.5; y += 1.4) { const a = 0.6 - (0.4 * y) / 8.7, b = 0.6 - (0.4 * (y + 1.4)) / 8.7; for (const [sx, sz, tx, tz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) St.bar([mx + sx * a, TOP + 0.3 + y, mz + sz * a], [mx + tx * b, TOP + 1.7 + y, mz + tz * b], 0.04, y % 2.8 < 1.4 ? '#b03a2a' : '#e6e6de'); }
  St.cyl(mx + 0.5, TOP + 6.4, mz, 0.9, 0.25, '#e6e6de', { seg: 14, axis: 'x', rTop: 0.25 }); St.cyl(mx, TOP + 9, mz, 0.02, 2.2, '#8a8f8c', { seg: 4 });
  w.C(mx, TOP + 0.3, mz, 1.3, 2.4, 1.3, 'metal', { visible: false });
  St.box(-90, TOP + 0.3, 21, -87.6, TOP + 1.3, 22.6, '#9aa09c'); w.B(-90, TOP + 0.3, 21, -87.6, TOP + 1.3, 22.6, 'metal', { visible: false });
  // ---- ground floor: lobby (east) with the dam model, office (west)
  (w.rooms ||= []).push({ x0: -96.4, z0: z0 + 0.2, x1: x1 - 0.2, z1: z1 - 0.2, y0: Y, h: 3.35 }, { x0: x0 + 0.2, z0: z0 + 0.2, x1: -96.6, z1: z1 - 0.2, y0: Y, h: 3.35 });
  w.wall('z', -96.5, z0 + 0.15, z1 - 0.15, Y, 3.35, 0.2, MAT, [{ at: 27, w: 1.2, y0: 0, y1: 2.1 }], o);
  w.stairs(-85.4, 19.15, 'w', 1.6, 3.6, Y, 'dm_conc');
  K.rail([[-85.4, Y, 20.0], [-90.2, F2, 20.0]], { collide: false, color: RAILC });
  w.B(-92.6, Y, 23.2, -88.2, Y + 1.05, 24.0, 'wood'); K.cov(-92.6, 23.2, -88.2, 24, true);                               // reception counter
  w.B(-95.6, Y, 26.4, -93.2, Y + 0.8, 28.6, 'wood'); So.box(-95.4, Y + 0.8, 26.6, -93.4, Y + 0.86, 28.4, '#5f7a5a', 'b'); // the dam model
  for (let i = 0; i < 8; i++) C.box(-95.1 + i * 0.2, Y + 0.86, 27.3, -94.95 + i * 0.2, Y + 0.86 + 0.5 * (1 - Math.abs(i - 3.5) / 4), 27.55, '#c9c6ba');
  K.sign('灰沢ダム 模型 1/500', -94.4, Y + 1.05, 28.62, 's', 1.4, 0.28, { bg: '#f2f0e6', fg: '#1d2a3a', off: 0.01 });
  K.sign('灰沢ダム 諸元', -84.17, Y + 1.8, 23.2, 'w', 2.2, 1.3, { bg: '#1d2a3a', sub: '重力式コンクリート　堤高 46.0m　堤頂長 140.0m' });
  K.sign('受付', -90.4, Y + 2.5, 23.6, 's', 0.8, 0.3, { bg: '#1d2a3a' }); K.sign('見学の方は記帳してください', -90.4, Y + 1.3, 24.02, 's', 1.6, 0.3, { bg: '#f2f0e6', fg: '#1d2a3a', off: 0.01 });
  w.C(-85, Y, 28.6, 1.0, 1.85, 0.8, 'paint', { color: '#b02a1e' }); K.glow(-85.4, Y + 0.9, 28.18, -84.6, Y + 1.6, 28.19, '#dff0ff', 0.9);                // vending machine
  w.C(-88.4, Y, 28.9, 2.2, 0.45, 0.6, 'wood');
  for (const [x, z] of [[-102, 21.4], [-99.2, 21.4], [-102, 25.6], [-99.2, 25.6]]) { w.C(x, Y, z, 1.5, 0.74, 0.8, 'wood'); K.cov(x - 0.75, z - 0.4, x + 0.75, z + 0.4, true); }
  w.C(-103.4, Y, 28.6, 0.7, 1.9, 2.2, 'metal', { color: '#4d5a66' }); K.sign('業務予定表', -100.6, Y + 1.9, z0 + 0.17, 's', 2.4, 1.0, { bg: '#f2f0e6', fg: '#1d2a3a', sub: '放流時はサイレンを吹鳴すること' });
  w.lootAt('computer', -102, Y + 0.74, 21.4); w.lootAt('filing', -97.2, Y, 19); w.lootAt('jacket', -99.2, Y + 0.74, 25.6); w.lootAt('filing', -103.3, Y, 24.4, PI / 2); w.lootAt('jacket', -88.4, Y + 0.45, 28.9); w.lootAt('medcase', -86.4, Y, 22.4); w.lootAt('crate', -95.6, Y, 19.2, 0.2);
  // ---- upper floor: corridor (north), 操作室 (yellow card, west), document room (east)
  w.wall('x', 20.4, -92, x1 - 0.15, F2, 3.35, 0.2, MAT, [{ at: -91.2, w: 1.0, y0: 0, y1: 2.1 }], o);
  (w.rooms ||= []).push({ x0: x0 + 0.2, z0: z0 + 0.2, x1: -90.5, z1: 20.3, y0: F2, h: 3.35 }, { x0: -91.9, z0: 20.5, x1: x1 - 0.2, z1: z1 - 0.2, y0: F2, h: 3.35 }, { x0: x0 + 0.2, z0: 20.5, x1: -92.1, z1: z1 - 0.2, y0: F2, h: 3.35 });
  addLockedRoom(w, {
    id: 'dm_ops', name: '管理事務所 操作室', key: 'kc_dm_ops',
    x0: x0 + 0.15, z0: 20.4, x1: -92, z1: z1 - 0.15, y0: F2, h: 3.35, t: 0.2, mat: MAT, walls: 'ne', roof: false, floor: false,
    door: { side: 'n', at: -98, w: 1.1, h: 2.1, color: '#6a5a2a' },
    loot: [
      { type: 'safe', x: -103.2, z: 29, rot: PI / 2 }, { type: 'weaponbox', x: -93.2, z: 26, rot: PI / 2 }, { type: 'military', x: -93.3, z: 22.2, rot: PI / 2 },
      { type: 'computer', x: -99.5, y: F2 + 0.85, z: 28.9 }, { type: 'filing', x: -103.3, z: 22 , rot: PI / 2 }, { type: 'crate', table: 'lk_cache', x: -95.6, z: 28.8 }, { type: 'medcase', table: 'lk_cache', x: -101.4, z: 21.2 }, { type: 'jacket', x: -96.4, y: F2 + 0.85, z: 28.9 },
    ],
    props: () => {
      w.B(-101.6, F2, 28.4, -95.4, F2 + 0.85, 29.5, 'metal', { color: '#5d6a62' }); So.box(-101.6, F2 + 0.85, 28.3, -95.4, F2 + 1.0, 29.5, '#2c3331', 'b');
      for (let i = 0; i < 10; i++) K.glow(-101.3 + i * 0.6, F2 + 1.0, 28.6, -101.15 + i * 0.6, F2 + 1.012, 28.72, ['#40ff70', '#ffb020', '#40ff70', '#ff4030'][i % 4], 1.4);
      K.sign('ゲート操作卓', -98.5, F2 + 2.55, z1 - 0.32, 'n', 2.0, 0.32, { bg: '#1d2a3a' }); K.sign('貯水位 EL.426.0m', -103.83, F2 + 2.2, 26, 'e', 1.8, 0.5, { bg: '#10202a', fg: '#7fe0a0' });
      w.C(-98.5, F2, 24.2, 2.6, 0.74, 1.2, 'wood');
    },
  });
  K.sign('操作室', -98, F2 + 2.4, 20.28, 'n', 0.9, 0.3, { bg: '#1d2a3a' }); K.sign('資料室', -91.2, F2 + 2.4, 20.28, 'n', 0.9, 0.3, { bg: '#1d2a3a' });
  for (let i = 0; i < 3; i++) w.C(-90.6 + i * 2.2, F2, 26.6, 0.6, 2.0, 4.2, 'metal', { color: '#59635c' });
  w.C(-85, F2, 21.4, 1.4, 0.74, 0.8, 'wood'); w.lootAt('filing', -88.4, F2, 21); w.lootAt('filing', -84.8, F2, 28.6, -PI / 2); w.lootAt('computer', -85, F2 + 0.74, 21.4); w.lootAt('jacket', -102.6, F2, 19.2);
  w.C(-101.5, F2, 18.75, 2.0, 0.45, 0.5, 'wood');
  // ---- outside: parking, garage, monument, weather station, the crest gate
  car(w, K, -80, Y, 32.6, 1, 'patrol'); car(w, K, -74.5, Y, 32.4, 1, 'car', '#7a7a72'); car(w, K, -106.5, Y, 33.2, 1, 'kei', '#d8d8d0');
  for (let x = -83; x <= -71; x += 3) So.box(x - 0.06, Y + 0.012, 30.8, x + 0.06, Y + 0.02, 35.2, '#d8d8d0', 'b');
  // garage (open to the road), with the snow plough truck gone and a boat trailer left
  const gx0 = -118, gx1 = -106, gz0 = 47, gz1 = 55;
  w.wall('x', gz1, gx0, gx1, Y, 3.6, 0.25, 'dm_conc', [], o); w.wall('z', gx0, gz0, gz1, Y, 3.6, 0.25, 'dm_conc', [], o); w.wall('z', gx1, gz0, gz1, Y, 3.6, 0.25, 'dm_conc', [{ at: 50, w: 1.6, y0: 1.2, y1: 2.4 }], o);
  for (const x of [gx0 + 4, gx0 + 8]) w.B(x - 0.15, Y, gz0 - 0.15, x + 0.15, Y + 3.6, gz0 + 0.15, 'dm_conc', o);
  w.B(gx0 - 0.4, Y + 3.6, gz0 - 0.8, gx1 + 0.4, Y + 3.85, gz1 + 0.4, 'dm_conc', { color: '#8d8f8a' }); (w.rooms ||= []).push({ x0: gx0, z0: gz0, x1: gx1, z1: gz1, y0: Y, h: 3.6 });
  K.sign('車庫', gx0 + 6, Y + 3.3, gz0 - 0.82, 'n', 1.2, 0.36, { bg: '#1d2a3a' });
  car(w, K, -115.8, Y, 51.2, 0, 'kei', '#e6e6de'); w.C(-111.5, Y, 53.6, 3.0, 0.9, 0.8, 'wood'); K.cov(-113, 53.2, -110, 54, true);
  for (const [x, z, c] of [[-107.2, 53.8, '#b02a1e'], [-108.1, 54.0, '#3d5a7a']]) { St.cyl(x, Y, z, 0.3, 0.9, c, { seg: 10 }); w.C(x, Y, z, 0.6, 0.9, 0.6, 'metal', { visible: false }); }
  w.lootAt('toolbox', -111.5, Y + 0.9, 53.6); w.lootAt('crate', -108.5, Y, 49, 0.3); w.lootAt('jacket', -117.4, Y, 54.2);
  // monument + information board + weather station (百葉箱)
  K.inst.rock.push([-78, Y + 0.7, 49.5, 1.5, 1.6, 0.8, 0.3]); C.box(-79.6, Y, 48.5, -76.4, Y + 0.35, 50.5, '#b5b2a6'); w.B(-79.6, Y, 48.5, -76.4, Y + 1.9, 50.5, 'concrete', { visible: false }); K.cov(-79.6, 48.5, -76.4, 50.5, false);
  K.sign('灰沢ダム', -78, Y + 1.25, 48.72, 'n', 1.5, 0.6, { bg: '#2c2f2c', fg: '#d8c890', sub: '昭和四十三年十月 竣工', off: 0.02 });
  K.sign('殉職者慰霊碑 → 50m', -83, Y + 1.2, 46, 'n', 1.4, 0.4, { bg: '#f2f0e6', fg: '#1d2a3a' }); St.bar([-83, Y, 46], [-83, Y + 1.5, 46], 0.06, RAILC);
  St.box(-98.6, Y + 1.1, 49.4, -97.6, Y + 1.9, 50.4, '#e6e6de'); for (const [dx, dz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) St.bar([-98.1 + dx, Y, 49.9 + dz], [-98.1 + dx, Y + 1.1, 49.9 + dz], 0.05, '#e6e6de');
  K.rail([[-100.5, Y, 48], [-95.5, Y, 48], [-95.5, Y, 52], [-100.5, Y, 52], [-100.5, Y, 48]], { h: 1.0, rails: [1.0, 0.5], color: '#e6e6de' });
  St.cyl(-96.4, Y, 51.2, 0.04, 3.2, RAILC, { seg: 5 }); St.cyl(-96.4, Y + 3.2, 51.2, 0.18, 0.2, '#e6e6de', { seg: 8 });
  // lake-side fence of the terrace + the gate onto the crest
  K.rail([[-120, Y, 61], [-94.5, Y, 61]], { color: RAILC }); K.rail([[-89.5, Y, 61], [-71, Y, 61], [-71, Y, 44.3]], { color: RAILC });
  K.rail([[-71, Y, 35.7], [-71, Y, 30.5]], { color: RAILC });
  for (const z of [36.2, 43.8]) { St.box(-71.3, Y, z - 0.12, -71.05, Y + 1.3, z + 0.12, '#d07a1e'); w.B(-71.35, Y, z - 0.15, -71, Y + 1.3, z + 0.15, 'metal', { visible: false, noNav: true }); }
  St.bar([-71.2, Y + 1.05, 36.2], [-74.6, Y + 1.05, 37.4], 0.09, '#d8b020');
  K.sign('天端道路　一般車両通行止', -71.4, Y + 1.7, 44.6, 'w', 2.2, 0.55, { bg: '#f2f0e6', fg: '#b02a1e', sub: '歩行者は通行できます' }); St.bar([-71.4, Y, 44.6], [-71.4, Y + 2, 44.6], 0.06, RAILC);
  K.streetLamp(-82, Y, 36, 0, -1); K.streetLamp(-100, Y, 44.2, 0, -1); K.streetLamp(-116, Y, 44.2, 0, -1);
  w.lootAt('crate', -72.6, Y, 56.5, 0.4); w.C(-74.6, Y, 58, 2.4, 1.2, 1.4, 'wood'); K.cov(-75.8, 57.3, -73.4, 58.7, true);
  for (const [x, z] of [[-88, 46.6], [-90.6, 54], [-106, 40.6], [-112, 39.2]]) { w.B(x - 0.8, Y, z - 0.25, x + 0.8, Y + 0.85, z + 0.25, 'concreteDark'); K.cov(x - 0.8, z - 0.25, x + 0.8, z + 0.25, true); }
}

// ============================================================ east plaza (lookout), toilets, bus stop
function plaza(w, K) {
  const Y = CREST, St = K.b('steel'), C = K.b('conc'), So = K.b('solid');
  K.rail([[71, Y, 44.3], [71, Y, 51], [80.5, Y, 51]], { color: RAILC }); K.rail([[71, Y, 35.7], [71, Y, 29], [91, Y, 29], [91, Y, 34]], { color: RAILC });
  K.sign('灰沢湖', 75.6, Y + 1.5, 51.05, 'n', 1.8, 0.7, { bg: '#2a5a3a', fg: '#ffffff', sub: '湛水面積 0.42km²　総貯水量 5,100千m³' }); for (const x of [74.9, 76.3]) St.bar([x, Y, 51.1], [x, Y + 1.9, 51.1], 0.06, RAILC);
  K.sign('下流 展望台', 80, Y + 1.5, 28.95, 's', 1.6, 0.5, { bg: '#2a5a3a', fg: '#ffffff' }); St.bar([80, Y, 28.9], [80, Y + 1.8, 28.9], 0.06, RAILC);
  for (const [x, z] of [[74, 30.2], [78.5, 30.2]]) { w.C(x, Y, z, 1.8, 0.45, 0.5, 'wood'); }
  // toilets
  K.bld({ x0: 84, z0: 30, x1: 90, z1: 34, y0: Y, h: 2.9, color: '#c9c2ad', t: 0.25, doors: { s: [{ at: 85.4, w: 1.0 }, { at: 88.6, w: 1.0 }] }, wins: { n: [{ at: 85.4, w: 1.0, y0: 1.8, y1: 2.3 }, { at: 88.6, w: 1.0, y0: 1.8, y1: 2.3 }] }, roofColor: '#8d8f8a' });
  w.B(86.9, Y, 30.2, 87.1, Y + 2.9, 33.9, 'dm_conc', { color: '#c9c2ad' });
  K.sign('公衆便所', 87, Y + 2.55, 34.16, 's', 1.2, 0.3, { bg: '#2a4a8a', fg: '#ffffff' }); w.lootAt('jacket', 84.6, Y, 30.6); w.lootAt('medcase', 89.4, Y, 30.6);
  // bus shelter + stop sign, phone box
  w.B(74, Y, 46.6, 78, Y + 2.3, 46.75, 'metal', { color: '#6f7a74' }); w.B(74, Y + 2.3, 44.9, 78, Y + 2.4, 46.9, 'metal', { color: '#59635c' }); for (const x of [74.1, 77.9]) St.bar([x, Y, 45], [x, Y + 2.3, 45], 0.08, DARK);
  w.C(76, Y, 46.2, 3.0, 0.42, 0.45, 'wood'); K.cov(74, 46.6, 78, 46.8, false);
  St.bar([79.2, Y, 45.2], [79.2, Y + 2.4, 45.2], 0.07, RAILC); K.sign('灰沢ダム', 79.2, Y + 2.1, 45.2, 'w', 0.6, 0.6, { bg: '#e6e2d4', fg: '#1d2a3a', sub: '町営バス　1日3便' });
  w.B(88.6, Y, 46, 89.6, Y + 2.3, 47, 'paint', { color: '#5f8a6a' }); So.box(88.58, Y + 0.9, 46.1, 88.6, Y + 2.1, 46.9, '#20303a'); K.cov(88.6, 46, 89.6, 47, false);
  car(w, K, 86, Y, 37.2, 1, 'car', '#5a2a2a'); car(w, K, 76.4, Y, 33.6, 0, 'kei', '#e6e6de');
  for (const [x, z] of [[73.6, 39], [81, 41.6]]) { w.B(x - 0.25, Y, z - 0.8, x + 0.25, Y + 0.85, z + 0.8, 'concreteDark'); K.cov(x - 0.25, z - 0.8, x + 0.25, z + 0.8, true); }
  w.lootAt('crate', 90.6, Y, 50, 0.3); w.lootAt('toolbox', 72.2, Y, 49.6);
  K.streetLamp(83, Y, 44.3, 0, -1); K.streetLamp(90.5, Y, 36.2, -1, 0);
  C.box(71.5, Y, 51.2, 80, Y + 0.04, 51.6, '#b5b2a6');
}

// ============================================================ rock shed at the east exit
function rockShed(w, K) {
  const C = K.b('mossy'), a = [112, -98.8], b = [133, -110], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, yaw = Math.atan2(ux, uz);
  const nx = -uz, nz = ux, hill = groundY(122 + nx * 8, -104 + nz * 8) > groundY(122 - nx * 8, -104 - nz * 8) ? 1 : -1;
  const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, y = groundY(cx, cz), H = 5;
  C.obox(cx, y + H, cz, 9.6, 0.7, L, yaw, '#aaa89c');
  C.obox(cx + nx * hill * 4.5, y - 1, cz + nz * hill * 4.5, 0.7, H + 1, L, yaw, '#aaa89c');
  for (let t = 1; t < L; t += 3.5) {
    const px = a[0] + ux * t - nx * hill * 4.4, pz = a[1] + uz * t - nz * hill * 4.4, py = groundY(px, pz);
    C.obox(px, py - 2, pz, 0.6, y + H - py + 2, 0.6, yaw, '#b5b2a6'); w.B(px - 0.35, py - 2, pz - 0.35, px + 0.35, y + H, pz + 0.35, 'concrete', { visible: false, noNav: true });
    C.obox(px, y + H - 0.6, pz, 0.6, 0.6, 1.6, yaw, '#aaa89c');
  }
  // rubble that came down on the roof and through the far end
  for (const [t, s, k] of [[4, 0.5, 1.1], [9, -0.2, 0.8], [15, 0.4, 1.4], [20, 0.1, 0.9]]) K.inst.rock.push([a[0] + ux * t + nx * hill * (2 + s), y + H + 0.9, a[1] + uz * t + nz * hill * (2 + s), k, k * 0.7, k * 1.1, t]);
  for (const [t, s, k] of [[19, 1.5, 0.9], [20.5, 0.2, 0.7], [21.5, 2.4, 1.2]]) { const px = a[0] + ux * t + nx * hill * s, pz = a[1] + uz * t + nz * hill * s; K.inst.rock.push([px, groundY(px, pz) + k * 0.3, pz, k, k * 0.8, k, t]); }
  K.sign('灰沢覆道', a[0] - ux * 0.3, y + H + 0.3, a[1] - uz * 0.3, yaw + PI, 2.2, 0.5, { bg: '#3a3f3c', fg: '#e8e4d6', sub: '延長 24m' });
  K.sign('落石のため通行注意', a[0] - ux * 2 - nx * hill * 4.6, y + 1.6, a[1] - uz * 2 - nz * hill * 4.6, yaw + PI, 1.6, 0.5, { bg: '#e8c020', fg: '#1a1a1a' });
  car(w, K, 116.5, groundY(116.5, -99), -99.2, 1, 'car', '#6a5a4a');
  w.lootAt('crate', 124, groundY(124, -103.4), -103.4, 0.5); w.lootAt('jacket', 119.6, groundY(119.6, -104.6), -104.6);
}

// ============================================================ staff housing terrace (y 14): two blocks + the old branch school
function danchi(w, K, { x0, z0, name, open, locked, seed }) {
  const Y = 14, FH = 2.8, NF = 3, x1 = x0 + 24, z1 = z0 + 8, MAT = 'dm_conc', col = '#cfc9b6', o = { color: col }, WH = FH - 0.22;
  const St = K.b('steel'), C = K.b('conc'), R = mulberry32(seed), TOP = Y + NF * FH;
  for (let f = 0; f < NF; f++) {
    const y = Y + f * FH;
    if (f === 0) w.B(x0, y - 0.3, z0 - 1.4, x1, y + 0.04, z1 + 1.1, 'floor', { collide: false });
    else w.B(x0 - 0.1, y - 0.22, z0 - 1.4, x1 + 0.1, y, z1 + 1.1, MAT, { color: '#b9b5a8' });
    if (f > 0) w.B(x0, y, z0 - 1.4, x1, y + 1.1, z0 - 1.28, MAT, o);
    w.B(x0, y, z1 + 0.98, x1, y + 1.0, z1 + 1.1, MAT, o);
    for (let i = 0; i < 4; i++) {
      const a = x0 + i * 6, b = a + 6, no = `${f + 1}0${i + 1}`, isOpen = open.includes(no), isLocked = locked === no;
      const door = { at: a + 1.3, w: 0.95, y0: 0, y1: 2.05 }, kw = { at: a + 4, w: 1.4, y0: 1.2, y1: 2.0 };
      const sd = { at: a + 1.8, w: 1.7, y0: 0, y1: 2.0 }, sw = { at: a + 4.4, w: 1.6, y0: 0.9, y1: 2.0 };
      w.B(a - 0.1, y, z0, a + 0.1, y + WH, z1 + 1.1, MAT, o);
      K.sign(no, a + 1.3, y + 2.25, z0 - 0.12, 'n', 0.42, 0.2, { bg: '#e6e2d4', fg: '#1d2a3a', off: 0.01 });
      St.box(a + 2.2, y + 1.0, z0 - 0.22, a + 2.5, y + 1.5, z0 - 0.1, '#8a8f8c');                                          // meter box
      if (isLocked) {
        w.wall('x', z1, a + 0.1, b - 0.1, y, WH, 0.2, MAT, [], o);
        St.box(a + 0.95, y + 0.05, z1 + 0.1, a + 2.65, y + 2.0, z1 + 0.15, '#8f989c'); St.box(a + 3.6, y + 0.9, z1 + 0.1, a + 5.2, y + 2.0, z1 + 0.15, '#8f989c');   // storm shutters, closed
        addLockedRoom(w, {
          id: locked === '203' ? 'dm_203' : 'dm_' + no, name: `職員宿舎${name}棟 ${no}号室`, key: 'key_dm_203',
          x0: a + 0.1, z0, x1: b - 0.1, z1: z1 - 0.1, y0: y, h: WH, t: 0.2, mat: MAT, walls: 'n', roof: false, floor: false,
          door: { side: 'n', at: a + 1.3, w: 0.95, h: 2.05, color: '#4a5a52' },
          loot: [{ type: 'safe', x: b - 0.8, z: z1 - 0.8, rot: -PI / 2 }, { type: 'jacket', x: a + 0.8, y: y + 0.4, z: z1 - 2.4 }, { type: 'filing', x: b - 0.7, z: z0 + 1.2, rot: -PI / 2 }, { type: 'crate', table: 'lk_cache', x: a + 3, z: z1 - 0.9 }, { type: 'weaponbox', x: a + 3.2, z: z0 + 3.4 }, { type: 'medcase', x: a + 0.7, z: z0 + 0.7 }],
          props: () => { w.C(a + 0.9, y, z1 - 2.4, 1.2, 0.4, 2.0, 'tarp'); w.C(a + 4.4, y, z0 + 5.4, 1.6, 0.36, 0.9, 'wood'); w.C(b - 0.5, y, z0 + 4.4, 0.5, 1.8, 1.6, 'wood'); K.sign('所長', a + 1.3, y + 1.6, z0 - 0.12, 'n', 0.3, 0.14, { bg: '#f2f0e6', fg: '#1d2a3a', off: 0.012 }); },
        });
        (w.rooms ||= []).push({ x0: a + 0.1, z0: z0 + 0.1, x1: b - 0.1, z1: z1 - 0.1, y0: y, h: WH });
        continue;
      }
      w.wall('x', z0, a + 0.1, b - 0.1, y, WH, 0.2, MAT, [door, kw], o);
      w.wall('x', z1, a + 0.1, b - 0.1, y, WH, 0.2, MAT, [sd, sw], o);
      if (!isOpen) {
        w.B(a + 0.825, y, z0 - 0.06, a + 1.775, y + 2.05, z0 + 0.06, 'metal', { color: '#5d6a72' }); w.B(a + 0.95, y, z1 - 0.06, a + 2.65, y + 2.0, z1 + 0.06, 'metal', { color: '#8f989c' });
        if (R() < 0.5) St.box(a + 3.6, y + 0.9, z1 + 0.1, a + 5.2, y + 2.0, z1 + 0.15, '#8f989c');
        continue;
      }
      // open flat: door ajar, a partition, what was left behind
      St.box(a + 1.78, y, z0 - 0.9, a + 1.83, y + 2.05, z0, '#5d6a72');
      w.B(a + 2.6, y, z0 + 3.9, b - 0.1, y + WH, z0 + 4.0, MAT, o);
      w.C(a + 4.2, y, z0 + 0.5, 3.0, 0.85, 0.6, 'metal', { color: '#b9bdb6' });
      const v = Math.floor(R() * 3);
      if (v === 0) { w.C(a + 1.4, y, z1 - 2.2, 1.3, 0.2, 2.0, 'tarp'); w.C(a + 4.4, y, z1 - 2, 1.1, 0.36, 0.8, 'wood'); }
      else if (v === 1) { w.C(a + 4.3, y, z1 - 1.6, 1.8, 0.4, 0.9, 'wood'); w.C(b - 0.55, y, z0 + 5.6, 0.5, 1.7, 1.4, 'wood'); }
      else { w.C(a + 0.6, y, z0 + 5.2, 0.6, 1.8, 1.8, 'wood'); w.C(a + 3.8, y, z1 - 2.6, 0.9, 0.7, 0.9, 'paint', { color: '#6a6f6a' }); }
      const kinds = ['jacket', 'crate', 'toolbox', 'medcase', 'filing', 'jacket'];
      w.lootAt(kinds[Math.floor(R() * kinds.length)], a + 4.8, y, z0 + 2.4, R() * 3); w.lootAt(kinds[Math.floor(R() * kinds.length)], a + 0.9, y, z1 - 0.8, R() * 3);
      if (R() < 0.5) w.lootAt('jacket', a + 4.2, y + 0.85, z0 + 0.5);
      (w.rooms ||= []).push({ x0: a + 0.1, z0: z0 + 0.1, x1: b - 0.1, z1: z1 - 0.1, y0: y, h: WH });
    }
    w.B(x1 - 0.1, y, z0, x1 + 0.1, y + WH, z1 + 1.1, MAT, o);
    // balcony clutter: laundry poles, AC units
    for (let i = 0; i < 4; i++) { const a = x0 + i * 6; St.bar([a + 0.4, y + 1.9, z1 + 0.8], [a + 5.6, y + 1.9, z1 + 0.8], 0.03, '#b9bdb8'); if ((i + f) % 2) St.box(a + 4.9, y + 0.05, z1 + 0.3, a + 5.7, y + 0.6, z1 + 0.6, '#c9cdc6'); }
  }
  // roof, parapet, water tank, TV aerials
  w.B(x0 - 0.3, TOP - 0.22, z0 - 1.6, x1 + 0.3, TOP + 0.1, z1 + 1.3, MAT, { color: '#8d8f8a' });
  for (const [a, b, c, d] of [[x0 - 0.3, z0 - 1.6, x1 + 0.3, z0 - 1.45], [x0 - 0.3, z1 + 1.15, x1 + 0.3, z1 + 1.3]]) C.box(a, TOP + 0.1, b, c, TOP + 0.45, d, col);
  St.cyl(x0 + 5, TOP + 1.0, z0 + 4, 1.0, 1.6, '#d6d8cf', { seg: 14 }); for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) St.bar([x0 + 5 + dx, TOP + 0.1, z0 + 4 + dz], [x0 + 5 + dx, TOP + 1.0, z0 + 4 + dz], 0.07, RAILC);
  for (const x of [x0 + 11, x0 + 19]) { St.bar([x, TOP + 0.1, z0 + 2], [x, TOP + 2.4, z0 + 2], 0.03, RAILC); for (let k = 0; k < 4; k++) St.bar([x - 0.4 + k * 0.05, TOP + 1.6 + k * 0.2, z0 + 2], [x + 0.4 - k * 0.05, TOP + 1.6 + k * 0.2, z0 + 2], 0.015, RAILC); }
  K.sign(`${name}棟`, x1 + 3.52, Y + 6.6, z0 + 1.2, 'e', 1.6, 1.0, { bg: col, fg: '#3a4a5a' });
  // weather streaks under the gallery slabs are in the texture; rain pipes at the corners
  for (const x of [x0 - 0.2, x1 + 0.2]) St.tube([[x, TOP, z1 + 1.2], [x, Y + 0.1, z1 + 1.2]], 0.05, '#8a8f8c', 5);
  // stair tower (east end): two flights per storey, landings on the gallery side
  const tx0 = x1 + 0.1, tx1 = x1 + 3.4;
  w.B(tx1, Y, z0 - 1.4, tx1 + 0.2, TOP + 0.1, z0 + 3.8, MAT, o); w.B(tx0, Y, z0 + 3.6, tx1 + 0.2, TOP + 0.1, z0 + 3.8, MAT, o);
  w.B(tx0 + 1.56, Y, z0, tx0 + 1.72, TOP - 0.6, z0 + 1.92, MAT, o);
  w.B(tx0, TOP - 0.22, z0 - 1.6, tx1 + 0.4, TOP + 0.1, z0 + 4, MAT, { color: '#8d8f8a' });
  for (let f = 0; f < NF; f++) {
    const y = Y + f * FH;
    if (f > 0) { w.B(tx0 - 0.1, y - 0.22, z0 - 1.4, tx1, y, z0, MAT, { color: '#b9b5a8' }); w.B(tx0, y, z0 - 1.4, tx1, y + 1.1, z0 - 1.28, MAT, o); }
    if (f < NF - 1) {
      flight(w, tx0 + 0.78, z0, 's', 1.5, 1.4, y); w.B(tx0, y + 1.2, z0 + 1.92, tx1, y + 1.4, z0 + 3.6, MAT, { color: '#b9b5a8' }); flight(w, tx0 + 2.5, z0 + 1.92, 'n', 1.5, 1.4, y + 1.4);
    } else w.B(tx0, y, z0 - 0.1, tx0 + 1.6, y + 1.1, z0 + 0.02, MAT, o);
  }
  (w.rooms ||= []).push({ x0: tx0, z0: z0 - 1.4, x1: tx1, z1: z0 + 3.6, y0: Y + FH, h: 2.5 });
  K.cov(x0, z0, x1 + 3.6, z1, false);
}

function housing(w, K) {
  const Y = 14, St = K.b('steel'), C = K.b('conc'), So = K.b('solid');
  danchi(w, K, { x0: -104, z0: -78, name: 'A', open: ['101', '103', '202', '301', '304'], locked: '203', seed: 71 });
  danchi(w, K, { x0: -104, z0: -62, name: 'B', open: ['102', '104', '201', '203', '302'], locked: null, seed: 93 });
  // ---- the old branch school (wooden, single storey): corridor on the north side, three rooms
  const x0 = -100, x1 = -76, z0 = -46, z1 = -36.6, H = 3.2, MAT = 'wood', o = {};
  w.B(x0, Y - 0.3, z0, x1, Y + 0.04, z1, 'wood', { collide: false });
  const win = (at, wd = 2.4) => ({ at, w: wd, y0: 0.9, y1: 2.3 });
  w.wall('x', z0, x0 - 0.1, x1 + 0.1, Y, H, 0.2, MAT, [win(-96), win(-90), win(-84), win(-79, 1.8)], o);
  w.wall('x', z1, x0 - 0.1, x1 + 0.1, Y, H, 0.2, MAT, [win(-96.6, 3), win(-92.6, 3), win(-88.6, 3), win(-84.6, 3), win(-80.6, 3), win(-77.4, 1.4)], o);
  w.wall('z', x0, z0 + 0.1, z1 - 0.1, Y, H, 0.2, MAT, [{ at: -44.9, w: 1.4, y0: 0, y1: 2.1 }], o);
  w.wall('z', x1, z0 + 0.1, z1 - 0.1, Y, H, 0.2, MAT, [{ at: -44.9, w: 1.4, y0: 0, y1: 2.1 }, win(-40.5, 1.8)], o);
  w.wall('x', z0 + 2.2, x0 + 0.1, x1 - 0.1, Y, H, 0.16, MAT, [{ at: -97.6, w: 1.2, y0: 0, y1: 2.05 }, { at: -89.6, w: 1.2, y0: 0, y1: 2.05 }, { at: -81.6, w: 1.2, y0: 0, y1: 2.05 }, win(-93.6, 2), win(-85.6, 2)], o);
  for (const x of [-92, -84]) w.B(x - 0.08, Y, z0 + 2.28, x + 0.08, Y + H, z1 - 0.1, MAT, o);
  w.B(x0 - 0.3, Y + H, z0 - 0.3, x1 + 0.3, Y + H + 0.15, z1 + 0.3, 'wood');
  K.gable(x0, z0, x1, z1, Y + H + 0.15, 2.3, 'x', '#8a5a4a', '#9a8468', 0.8);
  (w.rooms ||= []).push({ x0, z0, x1, z1: z0 + 2.1, y0: Y, h: H }, { x0, z0: z0 + 2.3, x1: -92.1, z1, y0: Y, h: H }, { x0: -91.9, z0: z0 + 2.3, x1: -84.1, z1, y0: Y, h: H }, { x0: -83.9, z0: z0 + 2.3, x1, z1, y0: Y, h: H });
  K.sign('灰沢小学校 灰沢分校', x0 - 0.12, Y + 2.55, -44.9, 'w', 1.9, 0.36, { bg: '#6a5238', fg: '#f0e8d0' });
  K.sign('さようなら 灰沢分校', -96, Y + 1.9, z1 - 0.12, 'n', 3.4, 1.1, { bg: '#2a4a3a', fg: '#e8e8d8', sub: 'みんな げんきで　昭和六十二年三月' });
  K.sign('日直', -88, Y + 1.9, z1 - 0.12, 'n', 3.0, 1.1, { bg: '#2a4a3a', fg: '#e8e8d8', sub: '今日のめあて：ろうかを走らない' });
  K.sign('保健室', -81.6, Y + 2.4, z0 + 2.1, 'n', 0.8, 0.26, { bg: '#f2f0e6', fg: '#1d2a3a' }); K.sign('1・2・3年', -97.6, Y + 2.4, z0 + 2.1, 'n', 0.9, 0.26, { bg: '#f2f0e6', fg: '#1d2a3a' }); K.sign('4・5・6年', -89.6, Y + 2.4, z0 + 2.1, 'n', 0.9, 0.26, { bg: '#f2f0e6', fg: '#1d2a3a' });
  for (const cx of [-96, -88]) for (let i = 0; i < 6; i++) { const x = cx - 2.2 + (i % 3) * 2.2, z = -42 + Math.floor(i / 3) * 1.8; w.C(x, Y, z, 0.65, 0.62, 0.45, 'wood'); }
  K.cov(-98.6, -42.3, -93.4, -39.9, true); K.cov(-90.6, -42.3, -85.4, -39.9, true);
  w.C(-96, Y, -37.6, 1.4, 0.9, 0.6, 'wood'); w.C(-80, Y, -38, 2.0, 0.5, 0.9, 'tarp'); w.C(-77, Y, -42.4, 0.6, 1.8, 1.6, 'metal', { color: '#e6e6de' }); w.C(-99.4, Y, -41, 0.5, 1.5, 2.4, 'wood');
  w.lootAt('medcase', -77, Y + 1.8, -42.4); w.lootAt('medcase', -82.6, Y, -37.4); w.lootAt('jacket', -80, Y + 0.5, -38); w.lootAt('filing', -99.3, Y, -38); w.lootAt('jacket', -86, Y, -45.4); w.lootAt('crate', -91, Y, -37.6, 0.3); w.lootAt('toolbox', -78, Y, -45.3);
  // school yard: flag pole, horizontal bars, the gate posts
  St.cyl(-72, Y, -40, 0.05, 7, '#e6e6de', { seg: 6 }); C.box(-72.5, Y, -40.5, -71.5, Y + 0.3, -39.5, '#b5b2a6');
  for (let i = 0; i < 3; i++) { const x = -70 + i * 1.6, h = 1.1 + i * 0.25; St.bar([x, Y, -33.4], [x, Y + h, -33.4], 0.06, '#3d5a7a'); if (i < 2) St.bar([x, Y + h, -33.4], [x + 1.6, Y + h, -33.4], 0.04, '#b9bdb8'); }
  for (const z of [-34.6, -31.4]) { w.B(-101.6, Y, z - 0.3, -101, Y + 1.6, z + 0.3, 'dm_mossy'); }
  K.sign('灰沢分校跡', -101.62, Y + 1.1, -34.6, 'w', 0.4, 0.9, { bg: '#6a5238', fg: '#f0e8d0' });
  // ---- terrace: water tower, bike shed, propane, cars, play equipment, lamps
  const wx = -68, wz = -72;
  for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { St.bar([wx + dx, Y, wz + dz], [wx + dx * 0.8, Y + 8, wz + dz * 0.8], 0.14, '#7d8782'); w.C(wx + dx, Y, wz + dz, 0.3, 3, 0.3, 'metal', { visible: false }); }
  for (const y of [2.6, 5.2]) for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { const k = 1.5 - (0.3 * y) / 8; St.bar([wx + a[0] * k, Y + y, wz + a[1] * k], [wx + b[0] * k, Y + y, wz + b[1] * k], 0.07, '#7d8782'); St.bar([wx + a[0] * k, Y + y, wz + a[1] * k], [wx + b[0] * (k + 0.1), Y + y - 2.6, wz + b[1] * (k + 0.1)], 0.05, '#7d8782'); }
  St.cyl(wx, Y + 8, wz, 2.1, 3.0, '#c9cdc6', { seg: 16 }); St.cyl(wx, Y + 11, wz, 2.1, 0.7, '#b9bdb6', { seg: 16, rTop: 0.2 }); K.sign('灰沢簡易水道', wx, Y + 9.5, wz + 2.12, 's', 2.2, 0.5, { bg: '#c9cdc6', fg: '#3a4a5a' });
  K.cov(wx - 1.6, wz - 1.6, wx + 1.6, wz + 1.6, false);
  w.B(-74, Y + 2.0, -66, -66, Y + 2.1, -63.6, 'metal', { color: '#6f7a74' }); for (const x of [-73.8, -70, -66.2]) St.bar([x, Y, -63.8], [x, Y + 2, -63.8], 0.06, RAILC); w.B(-74, Y, -66.05, -66, Y + 2.0, -65.95, 'metal', { color: '#8a8f8c' }); K.cov(-74, -66.05, -66, -65.9, false);
  for (let i = 0; i < 4; i++) { St.cyl(-73 + i * 0.5, Y, -80.6, 0.2, 1.3, '#c9cdc6', { seg: 8 }); } w.B(-73.4, Y, -81, -71, Y + 1.4, -80.2, 'metal', { visible: false }); K.rail([[-73.6, Y, -80], [-70.8, Y, -80]], { h: 1.5, rails: [1.5, 0.8, 0.1], color: RAILC, collide: false });
  car(w, K, -70, Y, -52, 0, 'car', '#7a7a72'); car(w, K, -66.5, Y, -45, 0, 'kei', '#e6e6de'); car(w, K, -72.4, Y, -59, 1, 'car', '#5a6a5a');
  St.tube([[-68, Y, -36.4], [-68, Y + 2.2, -36.4], [-65, Y + 2.2, -36.4], [-65, Y, -36.4]], 0.05, '#b03a2a', 6); for (const x of [-67.2, -65.8]) St.bar([x, Y + 2.2, -36.4], [x, Y + 0.5, -36.4], 0.02, '#3c4340');   // swing
  So.box(-67.6, Y + 0.45, -36.6, -66.8, Y + 0.5, -36.2, '#8a6a4a'); So.box(-66.2, Y + 0.45, -36.6, -65.4, Y + 0.5, -36.2, '#8a6a4a');
  K.rail([[-62.4, Y, -82], [-62.4, Y, -36]], { color: RAILC }); K.rail([[-62.4, Y, -32.8], [-62.4, Y, -31], [-100, Y, -31]], { color: RAILC });
  K.streetLamp(-78, Y, -66.5, 0, 1); K.streetLamp(-75.5, Y, -50, -1, 0); K.streetLamp(-64, Y, -37, -1, 0); K.streetLamp(-106.5, Y, -68, 1, 0);
  K.sign('県企業局 灰沢職員宿舎', -106.4, Y + 1.4, -83.2, 'n', 2.2, 0.5, { bg: '#f2f0e6', fg: '#1d2a3a' }); for (const x of [-107.3, -105.5]) St.bar([x, Y, -83.2], [x, Y + 1.7, -83.2], 0.06, RAILC);
  K.sign('ゴミ集積所', -76.5, Y + 1.5, -82.9, 's', 1.0, 0.3, { bg: '#f2f0e6', fg: '#1d2a3a' }); w.B(-78, Y, -83.6, -75, Y + 1.2, -83.0, 'dm_mossy'); w.B(-78, Y, -83, -77.85, Y + 1.2, -81.6, 'dm_mossy'); w.B(-75.15, Y, -83, -75, Y + 1.2, -81.6, 'dm_mossy'); w.lootAt('jacket', -76.5, Y, -82.3);
  w.lootAt('crate', -70, Y, -64.8, 0.2); w.lootAt('toolbox', -67, Y, -70); w.lootAt('jacket', -72.2, Y, -80.6);
  // stairs down to the materials yard
  const st = STAIRS[2]; treads(K, st);
  { const [a, b] = st.pts, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = dz / L, nz = -dx / L; for (const s of [-1, 1]) K.rail([[a[0] + nx * s * (st.w + 0.05), a[2], a[1] + nz * s * (st.w + 0.05)], [b[0] + nx * s * (st.w + 0.05), b[2], b[1] + nz * s * (st.w + 0.05)]], { collide: false, step: 2.2, color: RAILC }); }
  K.sign('資材置き場・発電所 ↓', -62.6, Y + 1.5, -35, 'w', 1.6, 0.4, { bg: '#2a5a3a', fg: '#ffffff' });
}

// ============================================================ shrine above the west road (y 20)
function shrine(w, K) {
  const Y = 20, St = K.b('steel'), C = K.b('mossy'), W = K.b('wood'), RED = '#a8382a';
  const st = STAIRS[1], { yaw } = treads(K, st, 'mossy', '#9a998c');
  const [a, b] = st.pts, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = uz, nz = -ux;
  const torii = (x, y, z, s = 1) => {
    for (const k of [-1, 1]) { const px = x + nx * k * 1.5 * s, pz = z + nz * k * 1.5 * s; W.cyl(px, y - 0.3, pz, 0.17 * s, 4.2 * s, RED, { seg: 10, rTop: 0.14 * s }); W.cyl(px, y - 0.3, pz, 0.24 * s, 0.6, '#2c2f2c', { seg: 10 }); w.C(px, y, pz, 0.34, 3, 0.34, 'wood', { visible: false, noNav: true }); }
    W.bar([x - nx * 2.3 * s, y + 3.95 * s, z - nz * 2.3 * s], [x + nx * 2.3 * s, y + 3.95 * s, z + nz * 2.3 * s], 0.26 * s, RED, 0.24 * s);
    W.bar([x - nx * 2.5 * s, y + 4.18 * s, z - nz * 2.5 * s], [x + nx * 2.5 * s, y + 4.18 * s, z + nz * 2.5 * s], 0.34 * s, '#2c2f2c', 0.14 * s);
    W.bar([x - nx * 1.9 * s, y + 3.2 * s, z - nz * 1.9 * s], [x + nx * 1.9 * s, y + 3.2 * s, z + nz * 1.9 * s], 0.16 * s, RED, 0.2 * s);
    W.bar([x, y + 3.3 * s, z], [x, y + 3.85 * s, z], 0.3, '#2c2f2c', 0.06);
  };
  torii(a[0] - ux * 0.8, a[2], a[1] - uz * 0.8); torii(b[0] + ux * 1.2, Y, b[1] + uz * 1.2, 0.9);
  K.sign('灰沢神社', a[0] - ux * 0.8 - nx * 2.6, a[2] + 1.2, a[1] - uz * 0.8 - nz * 2.6, yaw + PI, 0.5, 1.5, { bg: '#8a8578', fg: '#22241f' });
  for (const s of [-1, 1]) K.rail([[a[0] + nx * s * (st.w + 0.1), a[2], a[1] + nz * s * (st.w + 0.1)], [b[0] + nx * s * (st.w + 0.1), b[2], b[1] + nz * s * (st.w + 0.1)]], { collide: false, step: 2.4, color: '#7d7a70', h: 0.9, rails: [0.9] });
  // stone lanterns + guardian dogs along the approach
  const lantern = (x, z) => { C.box(x - 0.3, Y, z - 0.3, x + 0.3, Y + 0.25, z + 0.3, '#9a998c'); C.cyl(x, Y + 0.25, z, 0.13, 1.0, '#9a998c', { seg: 8 }); C.box(x - 0.28, Y + 1.25, z - 0.28, x + 0.28, Y + 1.7, z + 0.28, '#a5a497'); C.cyl(x, Y + 1.7, z, 0.42, 0.3, '#8a897c', { seg: 4, rTop: 0.06 }); w.C(x, Y, z, 0.6, 1.9, 0.6, 'concrete', { visible: false }); K.lamp(x, Y + 1.46, z, 0.2, '#ffcf8a', null); };
  lantern(-95.4, -114.6); lantern(-89.6, -114.6);
  for (const x of [-95.2, -89.8]) { C.box(x - 0.4, Y, -117.9, x + 0.4, Y + 0.7, -117.1, '#9a998c'); K.inst.rock.push([x, Y + 1.0, -117.5, 0.36, 0.5, 0.5, x]); w.C(x, Y, -117.5, 0.8, 1.4, 0.8, 'concrete', { visible: false }); }
  // worship hall: raised floor, open front (south), bell rope, offering box
  const hx0 = -95, hx1 = -90, hz0 = -124.4, hz1 = -120, F = Y + 0.7;
  w.B(hx0 - 0.5, Y, hz0 - 0.5, hx1 + 0.5, F, hz1 + 0.9, 'wood'); for (let i = 0; i < 3; i++) w.B(hx0 + 0.8, Y, hz1 + 0.9 + i * 0.3, hx1 - 0.8, F - 0.23 * (i + 1), hz1 + 1.2 + i * 0.3, 'dm_mossy');
  w.wall('x', hz0, hx0, hx1, F, 2.6, 0.16, 'wood'); w.wall('z', hx0, hz0, hz1, F, 2.6, 0.16, 'wood'); w.wall('z', hx1, hz0, hz1, F, 2.6, 0.16, 'wood');
  w.wall('x', hz1, hx0, hx1, F, 2.6, 0.16, 'wood', [{ at: -92.5, w: 2.4, y0: 0, y1: 2.2 }]);
  w.B(hx0 - 0.2, F + 2.6, hz0 - 0.2, hx1 + 0.2, F + 2.75, hz1 + 0.2, 'wood');
  K.gable(hx0 - 0.5, hz0 - 0.5, hx1 + 0.5, hz1 + 1.6, F + 2.75, 2.0, 'x', '#4f6a5c', '#8a6a4a', 0.9);
  for (const x of [hx0 - 0.3, hx1 + 0.3]) { W.cyl(x, Y, hz1 + 1.3, 0.12, 3.4, WOOD, { seg: 8 }); w.C(x, Y, hz1 + 1.3, 0.3, 3, 0.3, 'wood', { visible: false, noNav: true }); }
  w.C(-92.5, F, hz1 + 0.45, 1.3, 0.6, 0.55, 'wood'); K.sign('奉納', -92.5, F + 0.35, hz1 + 0.74, 's', 0.6, 0.26, { bg: '#6a5238', fg: '#f0e8d0', off: 0.01 });
  W.tube([[-92.5, F + 2.6, hz1 + 0.7], [-92.5, F + 1.2, hz1 + 0.75]], 0.04, '#c8a23a', 5); St.cyl(-92.5, F + 2.45, hz1 + 0.7, 0.14, 0.2, '#c8a23a', { seg: 8 });
  (w.rooms ||= []).push({ x0: hx0, z0: hz0, x1: hx1, z1: hz1, y0: F, h: 2.6 });
  w.C(-92.5, F, hz0 + 0.6, 1.6, 0.9, 0.7, 'wood'); w.lootAt('safe', -94.2, F, hz0 + 0.7); w.lootAt('jacket', -92.5, F + 0.9, hz0 + 0.6); w.lootAt('crate', -90.8, F, hz0 + 1.6, 0.4); w.lootAt('medcase', -94.3, F, hz1 - 0.7);
  K.cov(hx0 - 0.5, hz0 - 0.5, hx1 + 0.5, hz1 + 0.9, false);
  // the sacred cedar with its rope, the ema rack, a hand-washing basin
  K.inst.cedar.push([-85.6, Y, -111.2, 36, 1.5, 1.1]); w.C(-85.6, Y - 1, -111.2, 1.5, 12, 1.5, 'wood', { visible: false });
  W.cyl(-85.6, Y + 1.5, -111.2, 0.86, 0.14, '#d8cfa8', { seg: 12 }); for (let i = 0; i < 6; i++) { const an = i * 1.05; K.b('solid').box(-85.6 + Math.cos(an) * 0.9 - 0.06, Y + 1.15, -111.2 + Math.sin(an) * 0.9 - 0.02, -85.6 + Math.cos(an) * 0.9 + 0.06, Y + 1.5, -111.2 + Math.sin(an) * 0.9 + 0.02, '#f2f0e6'); }
  K.sign('御神木', -86.9, Y + 0.9, -110, 0.6 + PI, 0.3, 0.8, { bg: '#8a6a4a', fg: '#f0e8d0' });
  for (const x of [-99.4, -97.4]) W.bar([x, Y, -119], [x, Y + 1.7, -119], 0.09, WOOD); W.bar([-99.6, Y + 1.6, -119], [-97.2, Y + 1.6, -119], 0.07, WOOD); W.bar([-99.6, Y + 1.0, -119], [-97.2, Y + 1.0, -119], 0.05, WOOD);
  for (let i = 0; i < 8; i++) K.b('solid').box(-99.3 + i * 0.25, Y + 1.1 + (i % 2) * 0.24, -118.97, -99.12 + i * 0.25, Y + 1.25 + (i % 2) * 0.24, -118.95, '#d8b88a');
  C.box(-87.6, Y, -118.6, -86.2, Y + 0.6, -117.6, '#8a897c'); K.b('solid').box(-87.45, Y + 0.56, -118.45, -86.35, Y + 0.58, -117.75, '#27302c', 'b'); w.B(-87.6, Y, -118.6, -86.2, Y + 0.6, -117.6, 'concrete', { visible: false });
  K.rail([[-83.4, Y, -108], [-83.4, Y, -124.6], [-100.6, Y, -124.6]], { color: '#7d7a70', h: 0.9, rails: [0.9, 0.45] });
  w.lootAt('jacket', -98.4, Y, -118.4); w.lootAt('crate', -86, Y, -122.6, 0.5);
}

// ============================================================ materials yard on the west bank (y 0.6)
function yard(w, K) {
  const Y = 0.6, St = K.b('steel'), C = K.b('conc'), G = K.b('gravel');
  // site office (prefab), enterable
  K.bld({ x0: -50, z0: -60, x1: -43, z1: -56.4, y0: Y, h: 2.6, color: '#c9cdc6', t: 0.16, mat: 'paint', doors: { e: [{ at: -58.6, w: 1.0, h: 2.0 }] }, wins: { n: [{ at: -48, w: 1.6 }, { at: -45, w: 1.6 }], s: [{ at: -46.5, w: 1.6 }] }, roofColor: '#9aa09c', slabMat: 'paint' });
  K.sign('灰沢ダム堆砂対策工事 現場事務所', -46.5, Y + 2.4, -56.3, 's', 3.2, 0.36, { bg: '#f2f0e6', fg: '#1d2a3a' }); K.sign('安全第一', -42.9, Y + 2.3, -57.4, 'e', 1.2, 0.36, { bg: '#f2f0e6', fg: '#1f5a36' });
  w.C(-48.6, Y, -59.4, 1.6, 0.74, 0.8, 'wood'); w.C(-44, Y, -57, 0.6, 1.8, 0.9, 'metal', { color: '#4d5a66' });
  w.lootAt('computer', -48.6, Y + 0.74, -59.4); w.lootAt('filing', -49.5, Y, -57); w.lootAt('jacket', -45.4, Y, -59.4); K.cov(-50, -60, -43, -56.4, false);
  // containers, precast blocks, pipe stacks, aggregate heaps, tetrapods
  w.B(-51, Y, -52, -45, Y + 2.6, -49.6, 'container', { color: '#7a4a3a' }); w.B(-51, Y, -49.2, -45, Y + 2.6, -46.8, 'container', { color: '#3a5a6a' }); w.B(-50.4, Y + 2.6, -51, -44.4, Y + 5.2, -48.6, 'container', { color: '#5a6a4a' });
  K.cov(-51, -52, -45, -46.8, false);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j++) { const x = -40 + j * 1.3 + (i % 2) * 0.3, y = Y + i * 0.8; w.B(x, y, -68, x + 1.2, y + 0.78, -64, 'concrete'); }
  K.cov(-40, -68, -37.4, -64, false);
  for (let i = 0; i < 5; i++) { const lvl = i > 2 ? 1 : 0, z = -40 + (lvl ? (i - 3) * 0.9 + 0.45 : i * 0.9); St.cyl(-50.5, Y + 0.42 + lvl * 0.78, z, 0.42, 6, '#6e7f76', { seg: 10, axis: 'x' }); }
  w.B(-50.5, Y, -40.5, -44.5, Y + 1.6, -37.7, 'metal', { visible: false }); K.cov(-50.5, -40.5, -44.5, -37.7, false);
  for (const [x, z, r, h, c] of [[-46, -30, 3.4, 2.2, '#b4b0a4'], [-39.5, -26, 2.6, 1.7, '#9a927e'], [-47, -22.5, 2.4, 1.5, '#c2bca8']]) { G.cyl(x, Y - 0.1, z, r, h, c, { rTop: 0.3, seg: 12, caps: false }); w.C(x, Y, z, r * 0.9, h * 0.6, r * 0.9, 'concrete', { visible: false, surface: 'dirt' }); K.cov(x - r * 0.5, z - r * 0.5, x + r * 0.5, z + r * 0.5, false); }
  const tetra = (x, z, y, rot) => { for (let k = 0; k < 3; k++) { const an = rot + (k * PI * 2) / 3; C.bar([x, y + 0.6, z], [x + Math.cos(an) * 1.1, y + 0.1, z + Math.sin(an) * 1.1], 0.5, '#aaa89c'); } C.bar([x, y + 0.6, z], [x, y + 1.7, z], 0.5, '#aaa89c'); };
  for (const [x, z, rot] of [[-26.5, -62, 0], [-25.4, -59.6, 1], [-26.8, -57.2, 2.1], [-25.2, -54.8, 0.4], [-26.6, -52.2, 1.7], [-25.8, -64.6, 2.6]]) { tetra(x, z, groundY(x, z) - 0.1, rot); w.C(x, groundY(x, z), z, 1.5, 1.2, 1.5, 'concrete', { visible: false }); K.cov(x - 0.75, z - 0.75, x + 0.75, z + 0.75, true); }
  K.sign('消波ブロック 仮置場', -28.4, Y + 1.3, -58, 'w', 1.5, 0.36, { bg: '#f2f0e6', fg: '#1d2a3a' }); St.bar([-28.4, Y, -58], [-28.4, Y + 1.6, -58], 0.06, RAILC);
  // excavator
  const ex = -41, ez = -34.4, YL = '#d0a020';
  w.B(ex - 1.5, Y, ez - 1.3, ex + 1.5, Y + 0.7, ez - 0.75, 'paint', { color: '#2c2f2c' }); w.B(ex - 1.5, Y, ez + 0.75, ex + 1.5, Y + 0.7, ez + 1.3, 'paint', { color: '#2c2f2c' });
  w.B(ex - 1.3, Y + 0.7, ez - 1.0, ex + 1.5, Y + 1.7, ez + 1.0, 'paint', { color: YL }); w.B(ex - 0.2, Y + 1.7, ez - 1.0, ex + 1.1, Y + 2.7, ez - 0.1, 'paint', { color: YL });
  St.bar([ex + 1.2, Y + 1.6, ez + 0.5], [ex + 3.6, Y + 4.0, ez + 0.5], 0.36, YL); St.bar([ex + 3.6, Y + 4.0, ez + 0.5], [ex + 5.4, Y + 1.6, ez + 0.5], 0.3, YL); St.box(ex + 5.0, Y + 0.7, ez + 0.1, ex + 5.9, Y + 1.6, ez + 0.9, '#3c4340');
  K.cov(ex - 1.5, ez - 1.3, ex + 1.5, ez + 1.3, false);
  // fence + gate along the valley road, lamps, drums, loot
  K.rail([[-36.8, Y, -70], [-36.8, Y, -48]], { h: 1.8, rails: [1.8, 0.9, 0.1], step: 2.75, mesh: true, color: RAILC }); K.rail([[-36.8, Y, -43], [-36.8, Y, -19]], { h: 1.8, rails: [1.8, 0.9, 0.1], step: 3, mesh: true, color: RAILC });
  K.sign('工事関係者以外 立入禁止', -36.76, Y + 1.3, -47, 'e', 1.6, 0.5, { bg: '#f2f0e6', fg: '#b02a1e', off: 0.06 });
  for (const [x, z, c] of [[-43.2, -53.2, '#3d5a7a'], [-42.4, -53.6, '#3d5a7a'], [-42.9, -52.4, '#b02a1e']]) { St.cyl(x, Y, z, 0.3, 0.9, c, { seg: 10 }); w.C(x, Y, z, 0.6, 0.9, 0.6, 'metal', { visible: false }); }
  K.streetLamp(-37.6, Y, -45.5, -1, 0); K.streetLamp(-51, Y, -33, 1, 0); K.streetLamp(-44, Y, -64, 0, 1);
  w.lootAt('crate', -44, Y, -44, 0.3); w.lootAt('toolbox', -39, Y, -36.6); w.lootAt('crate', -48, Y, -66, 0.6); w.lootAt('weaponbox', -46.2, Y, -53.2, PI / 2); w.lootAt('toolbox', -38, Y, -62.6);
  w.lootAt('military', -47.4, Y + 2.6, -50.2);
  const st = STAIRS[2]; void st;
  // riverside: railing + a gauging staff on the east edge of the yard
  K.rail([[-24.2, Y, -70], [-24.2, Y, -48.5]], { color: RAILC });
}

// ============================================================ toe aprons (y 2): drain culvert (extract), gauging hut
function toe(w, K) {
  const Y = 2, St = K.b('steel'), C = K.b('mossy'), So = K.b('solid');
  // west apron: the basin drain culvert in the training wall
  So.box(-15.26, Y - 0.1, 2.9, -15.2, Y + 1.5, 5.1, '#070a09', 'b'); C.box(-15.5, Y + 1.5, 2.6, -15.2, Y + 1.8, 5.4, '#a9a79b'); for (const z of [2.7, 5.3]) C.box(-15.5, Y, z - 0.15, -15.2, Y + 1.5, z + 0.15, '#a9a79b');
  for (let z = 3.1; z < 5; z += 0.32) St.bar([-15.3, Y, z], [-15.3, Y + 1.5, z], 0.035, '#5a4a3a'); St.bar([-15.3, Y + 0.75, 2.9], [-15.3, Y + 0.75, 5.1], 0.04, '#5a4a3a');
  K.sign('排水暗渠', -15.52, Y + 2.1, 4, 'w', 1.0, 0.3, { bg: '#f2f0e6', fg: '#1d2a3a' }); K.sign('立入禁止', -15.52, Y + 1.0, 6.2, 'w', 0.7, 0.5, { style: 'danger', bg: '#f2f0e6', fg: '#1a1a1a', sub: '酸欠のおそれ' });
  w.C(-30, Y, -1, 2.4, 1.1, 1.3, 'wood'); K.cov(-31.2, -1.65, -28.8, -0.35, true); w.lootAt('crate', -30, Y + 1.1, -1); w.lootAt('toolbox', -20, Y, 7.4);
  for (const [x, z] of [[-24, 3], [-21.6, -1.8]]) { w.B(x - 0.8, Y, z - 0.25, x + 0.8, Y + 0.85, z + 0.25, 'concreteDark'); K.cov(x - 0.8, z - 0.25, x + 0.8, z + 0.25, true); }
  K.streetLamp(-33, Y, 5, 1, 0); K.streetLamp(33, Y, 5, -1, 0);
  // east apron: water-quality hut, seepage weir, pipe rack
  K.bld({ x0: 28, z0: -3, x1: 32, z1: 1, y0: Y, h: 2.6, color: '#c9c2ad', t: 0.2, doors: { w: [{ at: -1, w: 1.0 }] }, wins: { n: [{ at: 30, w: 1.2 }] }, roofColor: '#8d8f8a' });
  K.sign('漏水量観測室', 27.88, Y + 2.3, -1, 'w', 1.2, 0.3, { bg: '#1d2a3a' }); w.C(31.3, Y, -1.8, 0.8, 0.8, 1.6, 'wood'); w.lootAt('computer', 31.3, Y + 0.8, -1.8); w.lootAt('jacket', 30.6, Y, 0.3); w.lootAt('medcase', 28.6, Y, -2.4); K.cov(28, -3, 32, 1, false);
  C.box(19, Y - 0.2, 3.2, 23, Y + 0.3, 3.5, '#a9a79b'); C.box(19, Y - 0.2, 5.5, 23, Y + 0.3, 5.8, '#a9a79b'); So.box(19.1, Y + 0.14, 3.5, 22.9, Y + 0.16, 5.5, '#2c3a36', 'b'); St.box(20.9, Y - 0.1, 3.5, 21.0, Y + 0.34, 5.5, '#8a8f8c');
  for (const z of [-2, -2.5]) St.tube([[16, Y + 0.5, z], [26.5, Y + 0.5, z]], 0.12, z < -2.2 ? '#6e8a6a' : '#3d5a7a', 8); for (let x = 17; x < 27; x += 3) St.box(x - 0.06, Y, -2.7, x + 0.06, Y + 0.4, -1.8, RAILC);
  w.B(16, Y, -2.7, 26.5, Y + 0.65, -1.8, 'metal', { visible: false }); K.cov(16, -2.7, 26.5, -1.8, true);
  w.lootAt('crate', 33.5, Y, 6.4, 0.5); w.lootAt('toolbox', 18, Y, 7.2);
  for (const [x, z] of [[22, -6.5], [26.4, 6.2]]) { w.B(x - 0.8, groundY(x, z), z - 0.25, x + 0.8, groundY(x, z) + 0.85, z + 0.25, 'concreteDark'); K.cov(x - 0.8, z - 0.25, x + 0.8, z + 0.25, true); }
}

// ============================================================ reservoir: boathouse + floating pier (west shore), the drowned old road (east shore)
function lakeSide(w, K) {
  const St = K.b('steel'), W = K.b('wood'), C = K.b('mossy'), Y = 32.2;
  // boathouse (key): timber shed, big doors to the slipway (shut), a side door
  const x0 = -88, x1 = -80, z0 = 78, z1 = 86;
  addLockedRoom(w, {
    id: 'dm_boat', name: '貯水池 艇庫', key: 'key_dm_boat',
    x0, z0, x1, z1, y0: Y, h: 3.0, t: 0.2, mat: 'wood',
    door: { side: 'n', at: -85.4, w: 1.0, h: 2.05, color: '#4a5a52' },
    loot: [{ type: 'toolbox', x: -87.3, y: Y + 0.85, z: 84.6 }, { type: 'crate', table: 'lk_cache', x: -80.9, z: 79 }, { type: 'jacket', x: -87.4, z: 80 }, { type: 'weaponbox', x: -83.6, z: 85.2 }, { type: 'medcase', x: -80.8, z: 85.2 }, { type: 'crate', x: -86.8, z: 78.9, rot: 0.3 }],
    props: () => {
      w.C(-87.4, Y, 84.6, 0.8, 0.85, 2.2, 'wood');
      w.B(-85.6, Y + 0.5, 80.4, -81.6, Y + 1.1, 82.4, 'paint', { color: '#c9cdc6' }); w.B(-85.9, Y + 0.6, 80.9, -85.6, Y + 1.0, 81.9, 'paint', { color: '#c9cdc6', collide: false });
      for (const z of [80.5, 82.3]) St.bar([-85.4, Y + 0.4, z], [-81.2, Y + 0.4, z], 0.08, RAILC); for (const [x, z] of [[-84.4, 80.3], [-84.4, 82.5]]) St.cyl(x, Y + 0.3, z - 0.08, 0.3, 0.16, '#161616', { seg: 10, axis: 'z' });
      K.sign('巡視艇 はいさわ', -83.6, Y + 0.86, 80.38, 'n', 1.6, 0.26, { bg: '#c9cdc6', fg: '#1d2a3a', off: 0.01 });
    },
  });
  (w.rooms ||= []).push({ x0, z0, x1, z1, y0: Y, h: 3.0 });
  K.gable(x0, z0, x1, z1, Y + 3.25, 1.6, 'z', '#5c7a8a', '#8a6a4a', 0.6);
  St.box(x1 + 0.11, Y, 79.6, x1 + 0.16, Y + 2.6, 84.4, '#6d7a82'); for (const z of [79.6, 82, 84.4]) St.box(x1 + 0.1, Y, z - 0.05, x1 + 0.2, Y + 2.6, z + 0.05, DARK);
  K.sign('艇庫', -85.4, Y + 2.4, z0 - 0.12, 'n', 0.8, 0.3, { bg: '#1d2a3a' }); K.sign('灰沢湖 巡視基地', x1 + 0.18, Y + 2.85, 82, 'e', 2.4, 0.34, { bg: '#f2f0e6', fg: '#1d2a3a' });
  K.lamp(-85.4, Y + 2.7, z0 - 0.3, 0.12, '#ffe2b0', Y); K.cov(x0, z0, x1, z1, false);
  // slipway rails into the water + winch
  for (const z of [81, 83]) St.bar([x1 + 0.3, Y + 0.06, z], [-66, 29.4, z], 0.1, '#6a4a3a');
  for (let x = -79; x > -68; x -= 1.4) W.bar([x, groundY(x, 82) + 0.04, 80.6], [x, groundY(x, 82) + 0.04, 83.4], 0.2, '#6a5238', 0.12);
  // pier: fixed trestle, gangway steps, floating pontoons (T-head). The paid ferry lands at the head.
  const PY = LAKE + 0.32, pz0 = 87.6, pz1 = 89.6;
  w.B(-76.5, Y - 0.25, pz0, -71.4, Y + 0.06, pz1, 'wood'); for (const x of [-75.5, -72]) for (const z of [pz0 + 0.15, pz1 - 0.15]) W.cyl(x, 27, z, 0.12, Y - 27, '#5a4a3a', { seg: 6 });
  const prev = w._tag; w._tag = 'stairs';
  for (let i = 0; i < 3; i++) w.B(-71.4 + i * 0.5, Y - 0.25 - (i + 1) * 0.2, pz0, -70.9 + i * 0.5, Y - (i + 1) * 0.2, pz1, 'wood');
  w._tag = prev;
  w.B(-69.9, PY - 0.4, pz0, -58, PY, pz1, 'wood'); w.B(-58, PY - 0.4, 84.6, -55.6, PY, 92.6, 'wood');
  for (let x = -69; x < -57; x += 2.4) for (const z of [pz0 - 0.12, pz1 + 0.12]) St.cyl(x, PY - 0.42, z, 0.3, 0.34, '#3d5a7a', { seg: 8 });
  K.rail([[-76.5, Y, pz1], [-71.4, Y, pz1]], { color: RAILC }); K.rail([[-69.9, PY, pz1], [-58, PY, pz1]], { color: RAILC, h: 0.95, rails: [0.95, 0.5] });
  for (const [x, z] of [[-55.9, 85], [-55.9, 92.2], [-60, pz0 + 0.2]]) { St.cyl(x, PY, z, 0.09, 0.4, DARK, { seg: 6 }); }
  // a moored skiff at the head
  { const bx = -54.4, bz = 88.6, hull = '#6a7a6a'; W.box(bx - 0.7, LAKE - 0.15, bz - 2.2, bx + 0.7, LAKE + 0.35, bz + 1.6, hull, 't'); W.tri([bx - 0.7, LAKE - 0.15, bz + 1.6], [bx + 0.7, LAKE - 0.15, bz + 1.6], [bx, LAKE + 0.1, bz + 2.6], hull); W.tri([bx - 0.7, LAKE + 0.35, bz + 1.6], [bx - 0.7, LAKE - 0.15, bz + 1.6], [bx, LAKE + 0.4, bz + 2.6], hull); W.tri([bx + 0.7, LAKE - 0.15, bz + 1.6], [bx + 0.7, LAKE + 0.35, bz + 1.6], [bx, LAKE + 0.4, bz + 2.6], hull); W.box(bx - 0.7, LAKE + 0.12, bz - 0.4, bx + 0.7, LAKE + 0.17, bz, '#8a6a4a'); St.tube([[bx - 0.7, LAKE + 0.3, bz + 1], [-55.9, PY + 0.3, 92.2 - 3]], 0.015, '#c9c2a0', 4); }
  K.sign('灰沢湖 桟橋', -76.4, Y + 1.5, pz0 - 0.1, 'n', 1.2, 0.36, { bg: '#f2f0e6', fg: '#1d2a3a', sub: '関係者以外使用禁止' }); St.bar([-76.4, Y, pz0 - 0.1], [-76.4, Y + 1.8, pz0 - 0.1], 0.06, RAILC);
  w.lootAt('crate', -59.5, PY, 88.2, 0.2); w.lootAt('jacket', -78.5, Y, 89.5); w.lootAt('toolbox', -79.4, Y, 77.2);
  w.C(-77.5, Y, 79, 1.4, 0.9, 1.4, 'wood'); K.cov(-78.2, 78.3, -76.8, 79.7, true); K.streetLamp(-78.6, Y, 86.6, 1, 0);
  // level staff on the shore (量水標)
  for (let i = 0; i < 2; i++) { const x = -70.5 - i * 3.2, y = groundY(x, 76); St.box(x - 0.07, y - 0.5, 75.96, x + 0.07, y + 2.2, 76.04, '#e6e6de'); for (let k = 0; k < 8; k++) K.b('solid').box(x - 0.075, y + k * 0.3, 75.95, x + 0.075, y + k * 0.3 + 0.1, 76.05, k % 5 === 0 ? '#b02a1e' : '#1a1a1a'); }

  // ---- the old road on the east shore: below the high-water line, bared by the drawdown
  const R = mulberry32(57), old = ROADS.lakeE.pts;
  // kerb stones (駒止) on the lake side, half of them gone
  for (const p of along(old, 3, -(ROADS.lakeE.w + 0.3), 14, 96)) { if (R() < 0.35) continue; const y = groundY(p[0], p[1]); C.obox(p[0], y - 0.2, p[1], 0.3, 0.75, 0.5, Math.atan2(p[2], p[3]), '#b3ad9c'); w.B(p[0] - 0.25, y - 0.2, p[1] - 0.25, p[0] + 0.25, y + 0.55, p[1] + 0.25, 'concrete', { visible: false, noNav: true }); }
  // leaning utility poles, a bus stop, a drowned house's foundations and its gate posts
  for (const [x, z, lx, lz] of [[76.6, 70, 0.8, 0.3], [76.6, 96, -0.4, 0.9], [77.4, 118, 1.1, -0.2]]) { const y = groundY(x, z); K.b('bark').bar([x, y - 0.5, z], [x + lx, y + 7.2, z + lz], 0.24, '#8f8676'); St.bar([x + lx * 0.9 - 0.7, y + 6.6, z + lz * 0.9], [x + lx * 0.9 + 0.7, y + 6.6, z + lz * 0.9], 0.07, '#7d7a70'); w.B(x - 0.15, y - 0.5, z - 0.15, x + 0.15, y + 3, z + 0.15, 'wood', { visible: false, noNav: true }); }
  { const x = 81.6, z = 92, y = groundY(x, z); St.bar([x, y - 0.2, z], [x + 0.15, y + 2.3, z], 0.06, '#8a6a4a'); K.sign('灰沢村役場前', x + 0.15, y + 2.0, z, 'w', 0.6, 0.6, { bg: '#b9a98a', fg: '#4a3a2a', sub: '村営バス' }); }
  const ruin = (cx, cz, wd, dp) => { const y = Math.min(groundY(cx - wd / 2, cz - dp / 2), groundY(cx + wd / 2, cz + dp / 2), groundY(cx, cz)); if (y < LAKE - 1.5) return; for (const [a, b, c, d] of [[cx - wd / 2, cz - dp / 2, cx + wd / 2, cz - dp / 2 + 0.3], [cx - wd / 2, cz + dp / 2 - 0.3, cx + wd / 2, cz + dp / 2], [cx - wd / 2, cz - dp / 2, cx - wd / 2 + 0.3, cz + dp / 2], [cx + wd / 2 - 0.3, cz - dp / 2, cx + wd / 2, cz + dp / 2]]) w.B(a, y - 0.6, b, c, y + 0.55 + R() * 0.3, d, 'dm_mossy', { color: '#b3ad9c' }); K.cov(cx - wd / 2, cz - dp / 2, cx + wd / 2, cz + dp / 2, true); };
  ruin(73.5, 84, 6, 5); ruin(73, 108, 7, 5.4); ruin(74.5, 60.5, 5, 4);
  for (const z of [102.6, 104.4]) { const y = groundY(76.4, z); C.box(76.2, y - 0.3, z - 0.2, 76.6, y + 1.3, z + 0.2, '#b3ad9c'); }
  w.lootAt('crate', 73.5, groundY(73.5, 84), 84, 0.4); w.lootAt('jacket', 73, groundY(73, 108), 108); w.lootAt('safe', 74.4, groundY(74.4, 60.4), 60.4, 0.8);
  // dead trees standing in the shallows (both shores)
  const Bk = K.b('bark');
  for (let i = 0; i < 46; i++) {
    const east = i % 2 === 0, z = 50 + R() * 120, x = (east ? 1 : -1) * (58 + R() * 16), y = groundY(x, z);
    if (y > LAKE - 0.3 || y < LAKE - 7) continue;
    const h = LAKE - y + 3 + R() * 5, lx = (R() - 0.5) * 0.8, lz = (R() - 0.5) * 0.8;
    Bk.cyl(x, y - 0.3, z, 0.2 + R() * 0.1, h, '#b0a898', { rTop: 0.05, seg: 6, caps: false });
    for (let k = 0; k < 3; k++) { const an = R() * 6.3, hy = y + h * (0.55 + k * 0.13); Bk.bar([x, hy, z], [x + Math.cos(an) * (1.2 - k * 0.3) + lx, hy + 0.7, z + Math.sin(an) * (1.2 - k * 0.3) + lz], 0.07, '#b0a898'); }
  }
  // the south end: where the road goes under
  { const x = 80.5, z = 124, y = groundY(x, z); for (const dx of [-2.1, 2.1]) { w.B(x + dx - 0.7, y, z - 0.2, x + dx + 0.7, y + 0.9, z + 0.2, 'paint', { color: '#d07a1e' }); K.cov(x + dx - 0.7, z - 0.2, x + dx + 0.7, z + 0.2, true); }
    K.sign('旧県道 この先水没', x + 3.6, y + 1.6, z + 0.25, 'n', 2.0, 0.5, { bg: '#f2f0e6', fg: '#b02a1e', sub: '渇水期のみ通行可' }); for (const dx of [2.7, 4.5]) St.bar([x + dx, y, z + 0.25], [x + dx, y + 1.9, z + 0.25], 0.06, RAILC); }
}

// ============================================================ nature
export function scatterNature(w, K) {
  K.region = 'nature';
  const R = mulberry32(4471), n = createNoise2D(88), n2 = createNoise2D(301);
  const pads = Object.values(PADS);
  const inPad = (x, z, m) => pads.some((p) => x > p[0] - m && x < p[2] + m && z > p[1] - m && z < p[3] + m);
  const blocked = (x, z, m = 1) => {
    if (inPad(x, z, m)) return true;
    if (roadDist(x, z) < m + 1.4 || onStairs(x, z, m + 1.2)) return true;
    if (x > DAM.x0 - 4 && x < DAM.x1 + 4 && z > 6 && z < DAM.z1 + 3) return true;                 // the dam and its abutments
    if (x > 50 && x < 106 && z > -74 && z < -53) return true;                                      // penstock corridor
    if (x > BASIN.x0 - 3 && x < BASIN.x1 + 3 && z > BASIN.z0 - 4 && z < 12) return true;
    if (x > PH.x0 - 3 && x < PH.x1 + 6 && z > PH.z0 - 3 && z < PH.z1 + 3) return true;
    if (x > 104 && x < 136 && z > -114 && z < -94) return true;                                    // rock shed
    return false;
  };
  const ground = (x, z) => groundY(x, z);
  // ---- cedars: a jittered 4.6 m lattice over the hillsides; plantation rows where the noise says so
  let trees = 0;
  for (let gz = -156; gz <= 156; gz += 4.6) for (let gx = -156; gx <= 156; gx += 4.6) {
    const x = gx + (R() - 0.5) * 3.4, z = gz + (R() - 0.5) * 3.4, h = ground(x, z);
    const dens = 0.62 + n(x * 0.02, z * 0.02) * 0.3;
    if (R() > dens || blocked(x, z, 1.2)) continue;
    if (z > DAM.z1 - 2 && h < HWL + 1.2) continue;                                                // reservoir + bare band
    if (h < 2.6 && z < 14) { if (Math.abs(x - riverX(z)) < 15 || R() < 0.75) continue; }          // valley floor: only a few
    slopeAt(x, z, _s); if (_s.s > 1.35) continue;
    const big = n2(x * 0.03, z * 0.03) * 0.5 + 0.5, ht = lerp(13, 25, big) * (0.85 + R() * 0.3), s = 0.95 + R() * 0.35;
    K.inst.cedar.push([x, h, z, ht, s, R() * 6.3]); trees++;
    if (Math.abs(x) < HALF + 3 && Math.abs(z) < HALF + 3) w.B(x - 0.27, h - 1, z - 0.27, x + 0.27, h + 7, z + 0.27, 'wood', { visible: false });
  }
  // a few landmark trees in the open (collision too)
  for (const [x, z, ht] of [[-109, 26, 17], [-76, 24, 15], [-112, 58, 19], [88, 26.5, 14], [-64, -86, 18], [-106, -50, 16], [-21, -30, 13], [10, -92, 15], [62, -50, 14], [-53, -76, 15], [96, -50, 16], [112, -70, 17]]) {
    const h = ground(x, z); K.inst.cedar.push([x, h, z, ht, 1.25, x]); w.B(x - 0.3, h - 1, z - 0.3, x + 0.3, h + 7, z + 0.3, 'wood', { visible: false });
  }
  // ---- undergrowth
  for (let i = 0; i < 15000; i++) {
    const x = (R() - 0.5) * 290, z = (R() - 0.5) * 290, h = ground(x, z);
    if (blocked(x, z, 0.3) || (z > DAM.z1 - 2 && h < HWL + 0.4)) continue;
    if (h < 2.6 && z < 14 && Math.abs(x - riverX(z)) < 9) continue;
    if (n(x * 0.06 + 20, z * 0.06) < -0.25) continue;
    slopeAt(x, z, _s); if (_s.s > 1.2) continue;
    K.inst.fern.push([x, h, z, 0.8 + R() * 1.0, R() * 6.3]);
  }
  // ---- boulders: river bed, hillsides, the bare shore
  const rock = (x, z, k, collide) => { const h = ground(x, z), sx = k * (0.8 + R() * 0.5), sy = k * (0.55 + R() * 0.35), sz = k * (0.8 + R() * 0.5); K.inst.rock.push([x, h + sy * 0.25, z, sx, sy, sz, R() * 6.3]); if (collide && k > 0.9) { w.B(x - sx * 0.62, h - 0.5, z - sz * 0.62, x + sx * 0.62, h + sy * 0.95, z + sz * 0.62, 'concrete', { visible: false }); K.cov(x - sx * 0.62, z - sz * 0.62, x + sx * 0.62, z + sz * 0.62, sy < 1.5); } };
  for (let i = 0; i < 150; i++) { const z = -18 - R() * 150, x = riverX(z) + (R() - 0.5) * 22; if (x > -24 && x < 2.6 && z > -48.5 && z < -39.5) continue; if (x > -6.5 && z < -53 && z > -77) continue; rock(x, z, 0.35 + R() * R() * 1.5, z > -128); }
  for (let i = 0; i < 260; i++) { const x = (R() - 0.5) * 300, z = (R() - 0.5) * 300; if (blocked(x, z, 2)) continue; const h = ground(x, z); if (z > DAM.z1 && h < LAKE - 0.5) continue; slopeAt(x, z, _s); if (_s.s < 0.35 && R() < 0.7) continue; rock(x, z, 0.4 + R() * R() * 1.8, Math.abs(x) < HALF && Math.abs(z) < HALF); }
  for (let i = 0; i < 130; i++) { const z = 46 + R() * 110, side = R() < 0.5 ? -1 : 1, x = side * (56 + R() * 30), h = ground(x, z); if (h < LAKE - 1 || h > HWL + 0.6 || blocked(x, z, 1.5)) continue; rock(x, z, 0.3 + R() * 0.9, true); }
  // ---- the far forest (no collision, no shadows)
  for (let gz = -470; gz <= 470; gz += 8.5) for (let gx = -470; gx <= 470; gx += 8.5) {
    if (Math.abs(gx) < 158 && Math.abs(gz) < 158) continue;
    const x = gx + (R() - 0.5) * 7, z = gz + (R() - 0.5) * 7;
    if (R() > 0.8) continue;
    const h = farY(x, z);
    if (z > 40 && h < HWL + 1) continue;
    if (z < 0 && h < 4 && (Math.abs(x - riverX(z)) < 16 || R() < 0.8)) continue;
    if (Math.abs(z - 41) < 6 && x < -150) continue; if (roadDist(x, z) < 3) continue;
    K.inst.lod.push([x, h, z, 15 + R() * 12, 1 + R() * 0.4]);
  }
  w.dmStats = { trees, ferns: K.inst.fern.length, rocks: K.inst.rock.length, far: K.inst.lod.length };
  void damHeight; void clamp;
}
