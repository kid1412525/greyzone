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
import { solid as turned } from './turned.js';
import { torii, stoneSteps, stoneLantern, komainu, shrineHall, emaRack, namePost } from './dam-shrine.js';
import { buildRuts } from './dam-ruts.js';
import { danchiFace } from './dam-danchi.js';
import { At, terminal, ITEMS, consoleTop, deskFront, vendor } from './dam-items.js';
import { kerbStone, roadBlock, barricades, channels, phoneBox, utilityPole, gasBottles, airUnit, rainPipe, meter, oldPole, prefab, tetrapod, openPipe, containerTrim } from './dam-yard.js';
import { damModel } from './dam-model.js';
import { tunnel, trestle, floodlight } from './dam-tunnel.js';
import { lerp, clamp } from '../utils.js';
import { mulberry32, createNoise2D } from '../noise.js';
import { addLockedRoom } from '../doors.js';
import {
  HALF, CREST, LAKE, HWL, RIVER_Y, DAM, BASIN, PH, ROADS, STAIRS, PADS, groundY, farY, slopeAt, roadDist, onStairs, riverX, damHeight, canopyG, wild } from './dam-terrain.js';
import { slab } from './dam-power.js';
import { parkVehicle, boat, boatTrailer } from './dam-cars.js';
import { digger } from './dam-digger.js';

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
function flat(B, a, b, c, d, color, mu = null) {
  const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  if (ny >= 0) B.quad(a, b, c, d, color, null, mu); else B.quad(d, c, b, a, color, null, mu && [mu[3], mu[2], mu[1], mu[0]]);
}
/** Asphalt ribbon over a road (two strips so it follows the camber of the terrain mesh) + optional centre dashes. */
/** Rounds the corners of a path of [x, z, ux, uz] points (2 m apart) and turns its directions with it. */
const curve = (P) => { let Q = P.map((p) => [...p]); for (let k = 0; k < 4; k++) Q = Q.map((p, i) => (i && i < Q.length - 1 ? [(Q[i - 1][0] + 2 * p[0] + Q[i + 1][0]) / 4, (Q[i - 1][1] + 2 * p[1] + Q[i + 1][1]) / 4, ...p.slice(2)] : p)); return Q.map((p, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return i && i < Q.length - 1 ? [p[0], p[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l, ...p.slice(4)] : p; }); };
/** ends: [start, end] = where the asphalt simply stops on gravel: it narrows to a broken tongue instead of a straight cut. */
function ribbon(K, r, { from = 0, to = 1e9, line = false, edge = false, color = '#9a9a98', inset = 0.25, ends = [0, 0], lift = 0.05 } = {}) {
  const B = K.b('road'), Mk = K.b('mark'); B.uvs = 0.12;
  const HW = r.w - inset, P0 = curve(along(r.pts, 2, 0, from, to)), P = [], n = P0.length - 1, len = n * 2, Y = (x, z) => groundY(x, z) + lift;
  P0.forEach((p, i) => { P.push([...p.slice(0, 4), i * 2]); if (i < n && ((ends[0] && i < 2) || (ends[1] && i > n - 3))) for (let q = 1; q < 5; q++) P.push([0, 1, 2, 3].map((j) => lerp(p[j], P0[i + 1][j], q / 5)).concat(i * 2 + q * 0.4)); });
  const tip = (s) => { const d = Math.min(ends[0] ? s : 9, ends[1] ? len - s : 9); return HW * (d < 3 ? 0.1 + 0.9 * Math.sqrt(1 - (1 - d / 3) ** 2) : 1); };
  // sky over the carriageway: 1 = open, 0 = closed by the crowns on both sides (height of the tree line in the wet mirror image)
  const sky = (x, z) => { let c = 0; for (let k = 0; k < 8; k++) { const q = (k / 8) * PI * 2; c += Math.min(1, canopyG(x + Math.cos(q) * 7, z + Math.sin(q) * 7) * 1.3); } return 1 - c / 8; };
  const row = (p) => { const [x, z, ux, uz, s] = p, hw = tip(s); return [[x + uz * hw, 0, z - ux * hw], [x, 0, z], [x - uz * hw, 0, z + ux * hw]].map((q) => [q[0], Math.max(Y(q[0], q[2]), Y(x, z) - 0.12), q[2]]); };
  let prev = null, sp = 1, s0 = 0;
  for (const p of P) {
    if (Math.abs(p[0]) > 172 || Math.abs(p[1]) > 172) { prev = null; continue; }
    const cur = row(p), sc = sky(p[0], p[1]), s1 = p[4], h1 = tip(s1), h0 = tip(s0), hw = h1;
    if (prev) {
      const U = (v, i) => [v, i ? h1 : h0, i ? s1 : s0, i ? sc : sp];
      flat(B, prev[0], cur[0], cur[1], prev[1], color, [U(h0, 0), U(h1, 1), U(0, 1), U(0, 0)]); flat(B, prev[1], cur[1], cur[2], prev[2], color, [U(0, 0), U(0, 1), U(-h1, 1), U(-h0, 0)]);
      const [, , ux, uz] = p, o = 0.07, c0 = prev[1], c1 = cur[1], e = 0.012;
      if (line && h0 > HW - 0.01 && h1 > HW - 0.01 && Math.round(s1 / 2) % 4 < 2 && s1 - s0 > 1) flat(Mk, [c0[0] + uz * o, c0[1] + e, c0[2] - ux * o], [c1[0] + uz * o, c1[1] + e, c1[2] - ux * o], [c1[0] - uz * o, c1[1] + e, c1[2] + ux * o], [c0[0] - uz * o, c0[1] + e, c0[2] + ux * o], '#c6c6bc', [U(o, 0), U(o, 1), U(-o, 1), U(-o, 0)]);
      if (edge && h0 > HW - 0.01 && h1 > HW - 0.01 && s1 - s0 > 1) for (const s of [0, 2]) { const q = (v, d) => [lerp(v[s][0], v[1][0], d / hw), lerp(v[s][1], v[1][1], d / hw) + e, lerp(v[s][2], v[1][2], d / hw)], g = s ? -1 : 1, d0 = 0.5, d1 = 0.63; flat(Mk, q(prev, d0), q(cur, d0), q(cur, d1), q(prev, d1), '#bdbdb2', [U(g * (hw - d0), 0), U(g * (hw - d0), 1), U(g * (hw - d1), 1), U(g * (hw - d1), 0)]); }
    }
    prev = cur; sp = sc; s0 = s1;
  }
}
const WB = [[0, -0.175], [0.012, -0.165], [0.062, -0.12], [0.075, -0.09], [0.062, -0.06], [0.012, -0.018], [0.004, 0], [0.012, 0.018], [0.062, 0.06], [0.075, 0.09], [0.062, 0.12], [0.012, 0.165], [0, 0.175]], GR0 = [0.6, 0.62, 0.59], GR1 = [0.5, 0.5, 0.46];      // W-beam: [out, up]
/** Twelve mats on a 6 × 4 grid (no four corners meet), on a dark bed; each mat has its own cloth edges and its own age. */
const MATS = [[0, 0, 1], [2, 0, 1], [4, 0, 0], [5, 0, 0], [0, 1, 0], [1, 1, 1], [3, 1, 0], [1, 2, 1], [4, 2, 1], [0, 3, 1], [2, 3, 1], [4, 3, 1]];
function mats(K, x0, z0, x1, z1, y) {
  const T = K.b('tatami'), cw = (x1 - x0) / 6, cd = (z1 - z0) / 4, g = 0.0025, R = mulberry32(Math.round(x0 * 13 + z0 * 7 + y * 29)); K.b('solid').quad([x0, y - 0.003, z1], [x1, y - 0.003, z1], [x1, y - 0.003, z0], [x0, y - 0.003, z0], '#1c1a12');
  for (const [i, j, flat] of MATS) { const a = x0 + i * cw + g, b = x0 + (i + (flat ? 2 : 1)) * cw - g, c = z0 + j * cd + g, d = z0 + (j + (flat ? 1 : 2)) * cd - g, k = 0.86 + R() * 0.14, h = R() * 0.05; T.quad([a, y, d], [b, y, d], [b, y, c], [a, y, c], [k, k * (0.98 - h * 0.6), k * (0.94 - h * 2)], flat ? [[0, 0], [1, 0], [1, 0.5], [0, 0.5]] : [[0, 0], [0, 0.5], [1, 0.5], [1, 0]]); }
}
/** W-beam guard rail along a list of [x, z] points (posts every 2 m, collision every metre). */
function guardrail(w, K, P, { collide = true } = {}) {
  const St = K.b('steel');
  let prev = null, vote = null;
  P.forEach((p, i) => {
    const y = groundY(p[0], p[1]);
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / dl, nz = (b[0] - a[0]) / dl; let side = 1; { const h1 = groundY(p[0] + nx * 1.5, p[1] + nz * 1.5), h0 = groundY(p[0] - nx * 1.5, p[1] - nz * 1.5); side = Math.abs(h1 - y) <= Math.abs(h0 - y) ? 1 : -1; }
    if (vote === null) vote = side;
    const s = vote, row = WB.map(([o, h]) => [p[0] + nx * s * (0.085 + o), y + 0.58 + h, p[1] + nz * s * (0.085 + o)]), nn = WB.map((_, k) => { const u = WB[Math.max(0, k - 1)], v = WB[Math.min(WB.length - 1, k + 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]), o = (v[1] - u[1]) / l, h = -(v[0] - u[0]) / l; return [nx * s * o, h, nz * s * o]; });
    if (i % 2 === 0) { St.cyl(p[0], y - 0.3, p[1], 0.057, 1.02, '#b4b8b2', { seg: 10 }); St.bar([p[0], y + 0.58, p[1]], [p[0] + nx * s * 0.1, y + 0.58, p[1] + nz * s * 0.1], 0.07, '#a4a8a2', 0.16); St.bar([p[0] + nx * s * 0.09, y + 0.58, p[1] + nz * s * 0.09], [p[0] + nx * s * 0.112, y + 0.58, p[1] + nz * s * 0.112], 0.04, '#6e5a46'); }
    if (prev) for (let k = 0; k + 1 < WB.length; k++) { const q = [prev[3][k], row[k], row[k + 1], prev[3][k + 1]], m = [prev[4][k], nn[k], nn[k + 1], prev[4][k + 1]], c = k === 0 || k === WB.length - 2 ? GR1 : GR0, U = [[i - 1, k * 0.06], [i, k * 0.06], [i, k * 0.06 + 0.06], [i - 1, k * 0.06 + 0.06]]; const e = (o, inv) => { for (const g of o) St._v(q[g], m[g][0] * inv, m[g][1] * inv, m[g][2] * inv, c, U[g]); }; const ux = q[1][0] - q[0][0], uz = q[1][2] - q[0][2], up = q[2][1] - q[1][1], fx = -uz * up, fz = ux * up, front = fx * nx * s + fz * nz * s > 0; e(front ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], 1); e(front ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], -1); }
    if (collide && prev) { const n = Math.max(1, Math.round(Math.hypot(p[0] - prev[0], p[1] - prev[1]) / 0.28)); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, X = prev[0] + (p[0] - prev[0]) * t + nx * s * 0.05, Z = prev[1] + (p[1] - prev[1]) * t + nz * s * 0.05, Y = prev[2] + (y - prev[2]) * t; w.B(X - 0.16, Y - 0.5, Z - 0.16, X + 0.16, Y + 0.8, Z + 0.16, 'metal', { visible: false, noBullet: true }); } }
    prev = [p[0], p[1], y, row, nn];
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
const car = parkVehicle;

/** Rain marks from the top edge of a rectangular building down its four walls. */
export function facadeStains(K, x0, z0, x1, z1, yTop, h, { sides = 'nsew', gap = 0.25, k = 0.6, col = '#20201a' } = {}) {
  const S = { n: [[x0, z0], [x1, z0], [0, -1]], s: [[x0, z1], [x1, z1], [0, 1]], w: [[x0, z0], [x0, z1], [-1, 0]], e: [[x1, z0], [x1, z1], [1, 0]] };
  for (const q of sides) { const [a, b, n] = S[q]; K.stain(0, a, b, yTop, h, n, { k, col, gap }); K.stain(2, a, b, yTop, h * 0.55, n, { k: k * 0.8, col, gap: gap + 0.2, off: 0.016 }); }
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
  ribbon(K, { ...R.crestW, pts: [...R.crestW.pts.slice(0, 2), [-132, 40, CREST]] }, { line: true, edge: true, lift: 0.085 }); tunnel(w, K); ribbon(K, R.east, { line: true, edge: true }); ribbon(K, R.west, { line: true, edge: true, ends: [0, 1] });
  ribbon(K, R.bridgeW, { ends: [1, 0] }); ribbon(K, R.bridgeE); ribbon(K, R.valleyE, { color: '#a8a8a2', ends: [0, 1] }); ribbon(K, R.yardE, { color: '#a8a8a2', ends: [0, 1] }); ribbon(K, R.housing, { color: '#a8a8a2', ends: [0, 1] });
  ribbon(K, R.lakeE, { color: '#8f8a80', inset: 0.5, ends: [1, 0] });       // the old road: broken, silted asphalt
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
  for (const p of along(R.west.pts, 2, R.west.w + 0.75, 40, 130)) { const y = groundY(p[0], p[1]); K.b('stone').obox(p[0], y - 0.4, p[1], 0.5, 1.3, 2.06, Math.atan2(p[2], p[3]), '#d8d6cc'); const nx = -p[3], nz = p[2]; (K.ivy ||= []).push([p[0] + nx * 0.27 - p[2], p[1] + nz * 0.27 - p[3], p[0] + nx * 0.27 + p[2], p[1] + nz * 0.27 + p[3], y, 0.95, nx, nz, 0.55]); }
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
    const y = groundY(p[0], p[1]); utilityPole(K, p[0], y, p[1], p[2], p[3], { trans: poles.indexOf(p) % 4 === 1, no: poles.indexOf(p) });
    w.B(p[0] - 0.16, y - 0.3, p[1] - 0.16, p[0] + 0.16, y + 4, p[1] + 0.16, 'wood', { visible: false, noNav: true });
    const top = [p[0], y + 8.68, p[1], p[2], p[3]];
    if (prev) for (const s of [-0.8, 0, 0.8]) { const a = [prev[0] - prev[4] * s, prev[1], prev[2] + prev[3] * s], b = [top[0] - top[4] * s, top[1], top[2] + top[3] * s]; St.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.9, (a[2] + b[2]) / 2], b], 0.02, '#1c1c1c', 4); }
    prev = top;
  }
  // an abandoned kei truck in the middle of the west road, sandbag block where the road meets the crest
  car(w, K, -119.6, groundY(-119.6, -30), -30, 0, 'kei', '#5c7a8a');
  // exit dressings ---- west: the prefectural road is closed in front of the tunnel (dam-tunnel.js)
  const Y = CREST;
  for (const z of [37.4, 39.2, 41.0, 42.8]) roadBlock(w, K, -128.3, Y, z, PI / 2, { bag: z > 40 && z < 42 });
  K.cov(-128.6, 36.6, -128, 43.6, true);
  trestle(K, -127.3, Y + 0.05, 35.7, PI / 2 + 0.16); trestle(K, -127.5, Y + 0.05, 44.5, PI / 2 - 0.1); trestle(K, -126.4, Y + 0.06, 38.3, PI / 2 + 0.7, { fallen: true });
  for (const z of [44.05, 45.35]) St.bar([-129.3, Y - 0.2, z], [-129.3, Y + 2.35, z], 0.06, RAILC); K.sign('この先 通行止', -129.26, Y + 1.85, 44.7, 'e', 1.7, 0.85, { bg: '#f2f0e6', fg: '#b02a1e', sub: '隧道内 崩落のおそれ　県土木事務所' });
  car(w, K, -122.5, Y, 42.2, 1, 'car', '#3a4a5a'); K.streetLamp(-125.2, Y, 34.9, 0, 1);
  { const y = groundY(-46.6, -126.4); K.streetLamp(-46.6, y, -126.4, 1, 0); } floodlight(K, 83.3, groundY(83.3, 124.6), 124.6, -PI / 2 - 0.3);      // forest road and lake road
  // ---- north: the forest road gate
  { const gy = groundY(-41, -124.5); for (const x of [-44.2, -37.6]) { St.box(x - 0.1, gy - 0.2, -124.6, x + 0.1, gy + 1.3, -124.4, '#d07a1e'); w.B(x - 0.15, gy, -124.65, x + 0.15, gy + 1.3, -124.35, 'metal', { visible: false }); }
    St.tube([[-44.2, gy + 1.0, -124.5], [-40.9, gy + 0.7, -124.5], [-37.6, gy + 1.0, -124.5]], 0.025, '#3c4340', 4);
    K.sign('林道 灰沢線', -45.6, gy + 1.5, -123, 's', 1.4, 0.5, { bg: '#f2f0e6', fg: '#1f5a36', sub: '一般車両通行禁止　森林管理署' }); St.bar([-45.6, gy, -123], [-45.6, gy + 1.8, -123], 0.06, RAILC);
    for (let i = 0; i < 5; i++) K.b('bark').cyl(-36.4, gy + 0.3 + (i > 2 ? 0.5 : 0), -121 + (i > 2 ? (i - 3) * 0.6 + 0.3 : i * 0.6), 0.28, 4.4, '#8a6a4a', { seg: 8, axis: 'x' });
    w.B(-36.4, gy, -121.3, -32, gy + 1.1, -119.5, 'wood', { visible: false }); K.cov(-36.4, -121.3, -32, -119.5, true); w.lootAt('crate', -46.03, gy, -118.95, 0.3); }
}

// ============================================================ management office (west abutment, y 36)
function admin(w, K) {
  const Y = CREST, x0 = -104, x1 = -84, z0 = 18, z1 = 30, F2 = Y + 3.6, TOP = Y + 7.2, MAT = 'dm_plaster', o = { color: '#d6d0bf' };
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
  K.lamp(-93, Y + 2.58, z1 + 1.3, 0.16, '#ffe2b0', Y); Object.assign(w.dmLamps[w.dmLamps.length - 1], { 8: 0.26, 9: 0.55 });
  for (let i = 0; i < 3; i++) { St.cyl(-103 + i * 1.2, Y, z1 + 3.4, 0.05, 7.5, '#d5d8d2', { seg: 6 }); }
  C.box(-103.6, Y, z1 + 3.0, -99.8, Y + 0.3, z1 + 3.8, '#b5b2a6');
  for (const x of [x0 + 0.5, x1 - 0.5]) St.tube([[x, TOP + 0.2, z0 - 0.22], [x, Y + 0.1, z0 - 0.22]], 0.06, '#8a8f8c', 6);
  facadeStains(K, x0 - 0.152, z0 - 0.152, x1 + 0.152, z1 + 0.152, TOP - 0.12, 2.6); facadeStains(K, x0 - 0.152, z0 - 0.152, x1 + 0.152, z1 + 0.152, Y + 3.45, 1.2, { k: 0.4, gap: 0.45 }); for (const [a, b, n] of [[[x0, z0 - 0.152], [x1, z0 - 0.152], [0, -1]], [[x0, z1 + 0.152], [-94.1, z1 + 0.152], [0, 1]], [[-91.9, z1 + 0.152], [x1, z1 + 0.152], [0, 1]], [[x0 - 0.152, z0], [x0 - 0.152, z1], [-1, 0]], [[x1 + 0.152, z0], [x1 + 0.152, z1], [1, 0]]]) K.stain(5, a, b, Y, 0.7, n, { k: 0.7 });
  // roof: lattice mast with a parabolic dish, level-gauge telemetry antenna, AC units
  const mx = -99, mz = 22.5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) St.bar([mx + sx * 0.6, TOP + 0.3, mz + sz * 0.6], [mx + sx * 0.2, TOP + 9, mz + sz * 0.2], 0.07, '#b03a2a');
  for (let y = 0; y < 8.5; y += 1.4) { const a = 0.6 - (0.4 * y) / 8.7, b = 0.6 - (0.4 * (y + 1.4)) / 8.7; for (const [sx, sz, tx, tz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) St.bar([mx + sx * a, TOP + 0.3 + y, mz + sz * a], [mx + tx * b, TOP + 1.7 + y, mz + tz * b], 0.04, y % 2.8 < 1.4 ? '#b03a2a' : '#e6e6de'); }
  St.cyl(mx + 0.5, TOP + 6.4, mz, 0.9, 0.25, '#e6e6de', { seg: 14, axis: 'x', rTop: 0.25 }); St.cyl(mx, TOP + 9, mz, 0.02, 2.2, '#8a8f8c', { seg: 4 });
  w.C(mx, TOP + 0.3, mz, 1.3, 2.4, 1.3, 'metal', { visible: false });
  St.box(-90, TOP + 0.3, 21, -87.6, TOP + 1.3, 22.6, '#9aa09c'); w.B(-90, TOP + 0.3, 21, -87.6, TOP + 1.3, 22.6, 'metal', { visible: false });
  K.finish1(x0 + 0.15, z0 + 0.15, x1 - 0.15, z1 - 0.15, Y, 3.35, { floor: 'ptile', fcol: '#e6e2d6', holes: [HS] }); K.finish1(x0 + 0.15, z0 + 0.15, x1 - 0.15, z1 - 0.15, F2, 3.6, { floor: 'ptile', fcol: '#d8dccf', holes: [HS], e: 0.006 });
  // ---- ground floor: lobby (east) with the dam model, office (west)
  (w.rooms ||= []).push({ x0: -96.4, z0: z0 + 0.2, x1: x1 - 0.2, z1: z1 - 0.2, y0: Y, h: 3.35 }, { x0: x0 + 0.2, z0: z0 + 0.2, x1: -96.6, z1: z1 - 0.2, y0: Y, h: 3.35 });
  w.wall('z', -96.5, z0 + 0.15, z1 - 0.15, Y, 3.35, 0.2, MAT, [{ at: 27, w: 1.2, y0: 0, y1: 2.1 }], o);
  w.stairs(-85.4, 19.15, 'w', 1.6, 3.6, Y, 'dm_conc');
  K.rail([[-85.4, Y, 20.0], [-90.2, F2, 20.0]], { collide: false, color: RAILC });
  w.B(-92.6, Y, 23.2, -88.2, Y + 1.05, 24.0, 'wood'); K.cov(-92.6, 23.2, -88.2, 24, true);                               // reception counter
  w.B(-95.6, Y, 26.4, -93.2, Y + 0.8, 28.6, 'wood'); damModel(K, -95.4, 26.6, -93.4, 28.4, Y + 0.8);
  K.sign('灰沢ダム 立体模型 1/125', -94.4, Y + 0.52, 28.61, 's', 1.2, 0.2, { bg: '#d9d2bd', fg: '#26221a', off: 0.01 });
  K.sign('灰沢ダム 諸元', -84.17, Y + 1.8, 23.2, 'w', 2.2, 1.3, { bg: '#1d2a3a', sub: '重力式コンクリート　堤高 46.0m　堤頂長 140.0m' });
  K.sign('受付', -90.4, Y + 2.5, 23.6, 's', 0.8, 0.3, { bg: '#1d2a3a' }); K.sign('見学の方は記帳してください', -90.4, Y + 1.3, 24.02, 's', 1.6, 0.3, { bg: '#f2f0e6', fg: '#1d2a3a', off: 0.01 });
  w.B(-84.84, Y, 28.1, -84.16, Y + 1.83, 29.1, 'dm_steel', { surface: 'metal', color: '#a8332a' }); vendor(new At(K, -84.84, Y, 28.6, -Math.PI / 2), mulberry32(2286)); K.sign('お飲みもの', -84.945, Y + 1.735, 28.6, 'w', 0.86, 0.13, { bg: '#a9a493', fg: '#7a2018', off: 0.004 });   // vending machine
  w.C(-88.4, Y, 28.9, 2.2, 0.45, 0.6, 'wood');
  for (const [x, z] of [[-102, 21.4], [-99.2, 21.4], [-102, 25.6], [-99.2, 25.6]]) { w.C(x, Y, z, 1.5, 0.74, 0.8, 'wood'); K.cov(x - 0.75, z - 0.4, x + 0.75, z + 0.4, true); }
  w.C(-103.4, Y, 28.6, 0.7, 1.9, 2.2, 'metal', { color: '#4d5a66' }); K.sign('業務予定表', -100.6, Y + 1.9, z0 + 0.17, 's', 2.4, 1.0, { bg: '#f2f0e6', fg: '#1d2a3a', sub: '放流時はサイレンを吹鳴すること' });
  w.lootAt('computer', -102, Y + 0.74, 21.4); terminal(new At(K, -101.5, Y + 0.745, 21.35, -0.1)); w.lootAt('filing', -97.2, Y, 19); w.lootAt('jacket', -99.2, Y + 0.74, 25.6); w.lootAt('filing', -103.3, Y, 24.4, PI / 2); w.lootAt('jacket', -88.4, Y + 0.45, 28.9, PI); w.lootAt('medcase', -86.4, Y, 22.4); w.lootAt('crate', -95.6, Y, 19.2, 0.2);
  // ---- upper floor: corridor (north), 操作室 (yellow card, west), document room (east)
  w.wall('x', 20.4, -92, x1 - 0.15, F2, 3.35, 0.2, MAT, [{ at: -91.2, w: 1.0, y0: 0, y1: 2.1 }], o);
  (w.rooms ||= []).push({ x0: x0 + 0.2, z0: z0 + 0.2, x1: -90.5, z1: 20.3, y0: F2, h: 3.35 }, { x0: -91.9, z0: 20.5, x1: x1 - 0.2, z1: z1 - 0.2, y0: F2, h: 3.35 }, { x0: x0 + 0.2, z0: 20.5, x1: -92.1, z1: z1 - 0.2, y0: F2, h: 3.35 });
  addLockedRoom(w, {
    id: 'dm_ops', name: '管理事務所 操作室', key: 'kc_dm_ops',
    x0: x0 + 0.15, z0: 20.4, x1: -92, z1: z1 - 0.15, y0: F2, h: 3.35, t: 0.2, mat: MAT, walls: 'ne', roof: false, floor: false,
    door: { side: 'n', at: -98, w: 1.1, h: 2.1, color: '#cfc6a6' },
    loot: [
      { type: 'safe', x: -103.2, z: 29, rot: PI / 2 }, { type: 'weaponbox', x: -93.2, z: 26, rot: -PI / 2 }, { type: 'military', x: -93.38, z: 22.2, rot: PI / 2 },
      { type: 'computer', x: -99.5, y: F2 + 1.0, z: 28.8, rot: PI }, { type: 'filing', x: -103.3, z: 22 , rot: PI / 2 }, { type: 'crate', table: 'lk_cache', x: -94.97, z: 28.9, rot: PI }, { type: 'medcase', table: 'lk_cache', x: -101.4, z: 21.2 }, { type: 'jacket', x: -96.4, y: F2 + 0.85, z: 28.9, rot: PI },
    ],
    props: () => {
      w.B(-101.6, F2, 28.4, -95.4, F2 + 0.85, 29.5, 'dm_steel', { surface: 'metal', color: '#9da294' }); So.box(-101.6, F2 + 0.85, 28.3, -95.4, F2 + 1.0, 29.5, '#2c3331', 'b');
      consoleTop(new At(K, -98.5, F2 + 1.0, 28.9, Math.PI), 6.2, 1.2, mulberry32(9829)); deskFront(new At(K, -98.5, F2, 28.4, Math.PI), 6.2, 0.85);
      K.sign('ゲート操作卓', -98.5, F2 + 2.55, z1 - 0.32, 'n', 2.0, 0.32, { bg: '#1d2a3a' }); K.sign('貯水位 EL.426.0m', -103.83, F2 + 2.2, 26, 'e', 1.8, 0.5, { bg: '#10202a', fg: '#7fe0a0' });
      w.C(-98.5, F2, 24.2, 2.6, 0.74, 1.2, 'wood');
    },
  });
  K.sign('操作室', -98, F2 + 2.4, 20.28, 'n', 0.9, 0.3, { bg: '#1d2a3a' }); K.sign('資料室', -91.2, F2 + 2.4, 20.28, 'n', 0.9, 0.3, { bg: '#1d2a3a' });
  for (let i = 0; i < 3; i++) w.C(-90.6 + i * 2.2, F2, 26.6, 0.6, 2.0, 4.2, 'metal', { color: '#59635c' });
  w.C(-85, F2, 21.4, 1.4, 0.74, 0.8, 'wood'); w.lootAt('filing', -88.4, F2, 21); w.lootAt('filing', -84.8, F2, 28.6, -PI / 2); w.lootAt('computer', -85.45, F2 + 0.74, 21.4); terminal(new At(K, -84.9, F2 + 0.745, 21.35, 0.1), true); w.lootAt('jacket', -102.86, F2, 19.01, 0);
  w.C(-101.5, F2, 18.75, 2.0, 0.45, 0.5, 'wood');
  // ---- back wall: gas, meters, outdoor units, rain pipes
  { const E = (z) => new At(K, x1 + 0.09, Y, z, PI / 2); gasBottles(E(27.2)); w.B(x1, Y, 26.4, x1 + 0.55, Y + 1.2, 28, 'metal', { visible: false }); K.cov(x1, 26.4, x1 + 0.55, 28, true); meter(E(24.9), 7.0); for (const [z, h] of [[22.6, 2.5], [20.2, 6.0]]) { airUnit(E(z), h); w.B(x1, Y, z - 0.5, x1 + 0.6, Y + 0.85, z + 0.5, 'metal', { visible: false }); } for (const z of [z0 + 0.35, z1 - 0.35]) rainPipe(E(z), 7.0); }
  // ---- outside: parking, garage, monument, weather station, the crest gate
  car(w, K, -80, Y, 32.6, 1, 'patrol'); car(w, K, -74.5, Y, 32.4, 1, 'car', '#7a7a72'); car(w, K, -106.5, Y, 33.2, 1, 'kei', '#d8d8d0');
  for (let x = -83; x <= -71; x += 3) So.box(x - 0.06, Y + 0.012, 30.8, x + 0.06, Y + 0.02, 35.2, '#d8d8d0', 'b');
  // garage (open to the road), with the snow plough truck gone and a boat trailer left
  const gx0 = -118, gx1 = -106, gz0 = 47, gz1 = 55;
  const go = { color: '#c3c3ba' }; w.wall('x', gz1, gx0, gx1, Y, 3.6, 0.25, 'dm_plaster', [], go); w.wall('z', gx0, gz0, gz1, Y, 3.6, 0.25, 'dm_plaster', [], go); w.wall('z', gx1, gz0, gz1, Y, 3.6, 0.25, 'dm_plaster', [{ at: 50, w: 1.6, y0: 1.2, y1: 2.4 }], go);
  for (const [a, b, n] of [[[gx1 + 0.14, gz1], [gx1 + 0.14, gz0], [1, 0]], [[gx0, gz1 + 0.14], [gx1, gz1 + 0.14], [0, 1]]]) { K.stain(0, a, b, Y + 3.6, 3.4, n, { k: 0.75 }); K.stain(2, a, b, Y + 3.6, 2.2, n, { k: 0.6, off: 0.02, gap: 0.3 }); }
  for (const x of [gx0 + 4, gx0 + 8]) w.B(x - 0.15, Y, gz0 - 0.15, x + 0.15, Y + 3.6, gz0 + 0.15, 'dm_conc', o);
  w.B(gx0 - 0.4, Y + 3.6, gz0 - 0.8, gx1 + 0.4, Y + 3.85, gz1 + 0.4, 'dm_conc', { color: '#8d8f8a' }); (w.rooms ||= []).push({ x0: gx0, z0: gz0, x1: gx1, z1: gz1, y0: Y, h: 3.6 });
  K.finish1(gx0, gz0 - 0.6, gx1, gz1, Y, 3.6, { floor: 'conc', fcol: '#a9a79c', uvs: 0.25, ceil: null, e: 0.02 });
  K.sign('車庫', gx0 + 6, Y + 3.3, gz0 - 0.82, 'n', 1.2, 0.36, { bg: '#1d2a3a' });
  car(w, K, -115.8, Y, 51.2, 0, 'kei', '#e6e6de', { old: false }); w.C(-111.5, Y, 53.6, 3.0, 0.9, 0.8, 'wood'); K.cov(-113, 53.2, -110, 54, true);
  for (const [x, z, c] of [[-107.2, 53.8, '#b02a1e'], [-108.1, 54.0, '#3d5a7a']]) { K.drum(x, Y, z, c); w.C(x, Y, z, 0.6, 0.9, 0.6, 'metal', { visible: false }); }
  w.lootAt('toolbox', -111.66, Y + 0.9, 53.6, 0); w.lootAt('crate', -108.5, Y, 49, 0.3); w.lootAt('jacket', -117.4, Y, 54.2, PI);
  // monument + information board + weather station (百葉箱)
  K.inst.rock.push([-78, Y + 0.7, 49.5, 1.5, 1.6, 0.8, 0.3]); C.box(-79.6, Y, 48.5, -76.4, Y + 0.35, 50.5, '#b5b2a6'); w.B(-79.6, Y, 48.5, -76.4, Y + 1.9, 50.5, 'concrete', { visible: false }); K.cov(-79.6, 48.5, -76.4, 50.5, false);
  K.sign('灰沢ダム', -78, Y + 1.25, 48.72, 'n', 1.5, 0.6, { bg: '#2c2f2c', fg: '#d8c890', sub: '昭和四十三年十月 竣工', off: 0.02 });
  K.sign('殉職者慰霊碑 → 50m', -83, Y + 1.2, 46, 'n', 1.4, 0.4, { bg: '#f2f0e6', fg: '#1d2a3a' }); St.bar([-83, Y, 46], [-83, Y + 1.5, 46], 0.06, RAILC); w.B(-83.06, Y, 45.94, -82.94, Y + 1.5, 46.06, 'metal', { visible: false, noNav: true });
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
  for (const [x, z, bag] of [[-88, 46.6, 1], [-90.6, 54, 0], [-106, 40.6, 1], [-112, 39.2, 0]]) roadBlock(w, K, x, Y, z, 0, { bag });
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
  K.sign('公衆便所', 87, Y + 2.55, 34.16, 's', 1.2, 0.3, { bg: '#2a4a8a', fg: '#ffffff' }); w.lootAt('jacket', 84.6, Y, 30.6); w.lootAt('medcase', 87.7, Y, 31.3, 0);
  // bus shelter + stop sign, phone box
  w.B(74, Y, 46.6, 78, Y + 2.3, 46.75, 'metal', { color: '#6f7a74' }); w.B(74, Y + 2.3, 44.9, 78, Y + 2.4, 46.9, 'metal', { color: '#59635c' }); for (const x of [74.1, 77.9]) St.bar([x, Y, 45], [x, Y + 2.3, 45], 0.08, DARK);
  w.C(76, Y, 46.2, 3.0, 0.42, 0.45, 'wood'); K.cov(74, 46.6, 78, 46.8, false);
  St.bar([79.2, Y, 45.2], [79.2, Y + 2.4, 45.2], 0.07, RAILC); K.sign('灰沢ダム', 79.2, Y + 2.1, 45.2, 'w', 0.6, 0.6, { bg: '#e6e2d4', fg: '#1d2a3a', sub: '町営バス　1日3便' });
  phoneBox(new At(K, 89.1, Y, 46.5, -PI / 2)); w.B(88.6, Y, 46, 89.6, Y + 2.3, 47, 'metal', { visible: false }); K.cov(88.6, 46, 89.6, 47, false);
  car(w, K, 86, Y, 37.2, 1, 'car', '#5a2a2a'); car(w, K, 76.4, Y, 33.6, 0, 'kei', '#e6e6de');
  for (const [x, z, bag] of [[73.6, 39, 0], [81, 41.6, 1]]) roadBlock(w, K, x, Y, z, PI / 2, { bag });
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
  C.obox(cx + nx * hill * 4.5, y - 5, cz + nz * hill * 4.5, 0.7, H + 5, L, yaw, '#aaa89c');
  for (let i = 0; i < 8; i++) { const t = ((i + 0.5) / 8 - 0.5) * L, x = cx + ux * t, z = cz + uz * t; turned(w, x, y + H, z, yaw, 9.6, 0.7, L / 8, 'concrete', { visible: false, noNav: true }); turned(w, x + nx * hill * 4.5, y - 5, z + nz * hill * 4.5, yaw, 0.7, H + 5, L / 8, 'concrete', { visible: false }); }
  for (let t = 1; t < L; t += 3.5) {
    const px = a[0] + ux * t - nx * hill * 4.4, pz = a[1] + uz * t - nz * hill * 4.4, py = groundY(px, pz);
    C.obox(px, py - 2, pz, 0.6, y + H - py + 2, 0.6, yaw, '#b5b2a6'); w.B(px - 0.35, py - 2, pz - 0.35, px + 0.35, y + H, pz + 0.35, 'concrete', { visible: false, noNav: true });
    C.obox(px, y + H - 0.6, pz, 0.6, 0.6, 1.6, yaw, '#aaa89c');
  }
  // rubble that came down on the roof and through the far end
  for (const [t, s, k] of [[4, 0.5, 1.1], [9, -0.2, 0.8], [15, 0.4, 1.4], [20, 0.1, 0.9]]) K.inst.rock.push([a[0] + ux * t + nx * hill * (2 + s), y + H + 0.9, a[1] + uz * t + nz * hill * (2 + s), k, k * 0.7, k * 1.1, t]);
  for (const [t, s, k] of [[19, 1.5, 0.9], [20.5, 0.2, 0.7], [21.5, 2.4, 1.2]]) { const px = a[0] + ux * t + nx * hill * s, pz = a[1] + uz * t + nz * hill * s; K.inst.rock.push([px, groundY(px, pz) + k * 0.3, pz, k, k * 0.8, k, t]); }
  // the hillside the road runs into: crags and fallen blocks, a wood above them (between the planted trees and the distant ones the slope was bare)
  { const Rr = mulberry32(5207), at = (x, z) => farY(x, z), steep = (x, z) => Math.hypot(at(x + 2, z) - at(x - 2, z), at(x, z + 2) - at(x, z - 2)) / 4;
    for (let i = 0, n = 0; i < 600 && n < 52; i++) { const px = 128 + Rr() * 30, pz = -134 + Rr() * 46, s = steep(px, pz); if (s < 0.75 || roadDist(px, pz) < 3) continue; const q = 0.6 + Rr() ** 2.2 * 2.9, gy = at(px, pz); n++; K.inst.rock.push([px, gy + q * 0.02, pz, q * (1 + Rr() * 0.6), q * (0.6 + Rr() * 0.5), q, Rr() * 6.28]); }
    for (const [px, pz, q] of [[134.6, -107.4, 1.5], [135.6, -110.2, 2.3], [134.9, -113.2, 1.4], [137.6, -108.2, 2.9], [138.4, -112.4, 2.6], [140.6, -110.3, 3.4], [143.4, -108.0, 2.8], [143.8, -112.8, 3.0], [133.6, -111.6, 0.7], [133.2, -108.9, 0.55], [136.6, -114.8, 1.7], [136.2, -105.4, 1.9]]) K.inst.rock.push([px, at(px, pz) + q * 0.12, pz, q * (1 + Rr() * 0.3), q * (0.62 + Rr() * 0.3), q * (0.9 + Rr() * 0.3), Rr() * 6.28]);      // the slide that closed the road
    for (let i = 0, L = []; i < 700 && L.length < 74; i++) { const px = 131 + Rr() * 29, pz = -140 + Rr() * 56; if (roadDist(px, pz) < 4 || (Math.abs(px) < 134 && canopyG(px, pz) > 0.2) || Math.abs(pz + 111) < 4.5 || steep(px, pz) > 2.2 || L.some(([a, b]) => Math.hypot(a - px, b - pz) < 2.7)) continue; L.push([px, pz]); const leaf = Rr() < 0.22; K.inst.cedar.push({ x: px, y: at(px, pz) - 0.35, z: pz, h: leaf ? 8 + Rr() * 4 : 11 + Rr() * 9, w: 0.9 + Rr() * 0.3, yaw: Rr() * 6.28, kind: leaf ? 4 : Rr() < 0.5 ? 0 : 1 }); } }
  K.sign('灰沢覆道', a[0] - ux * 0.3, y + H + 0.3, a[1] - uz * 0.3, yaw + PI, 2.2, 0.5, { bg: '#3a3f3c', fg: '#e8e4d6', sub: '延長 24m' });
  K.sign('落石のため通行注意', a[0] - ux * 2 - nx * hill * 4.6, y + 1.6, a[1] - uz * 2 - nz * hill * 4.6, yaw + PI, 1.6, 0.5, { bg: '#e8c020', fg: '#1a1a1a' });
  car(w, K, 116.5, groundY(116.5, -99), -99.2, 1, 'car', '#6a5a4a', { wreck: true });
  w.lootAt('crate', 124, groundY(124, -103.4), -103.4, 0.5); w.lootAt('jacket', 119.6, groundY(119.6, -104.6), -104.6);
}

// ============================================================ staff housing terrace (y 14): two blocks + the old branch school
function danchi(w, K, { x0, z0, name, open, locked, seed }) {
  const Y = 14, FH = 2.8, NF = 3, x1 = x0 + 24, z1 = z0 + 8, MAT = 'dm_plaster', col = '#d3cab2', o = { color: col }, WH = FH - 0.22;
  const St = K.b('steel'), C = K.b('conc'), R = mulberry32(seed), TOP = Y + NF * FH;
  for (let f = 0; f < NF; f++) {
    const y = Y + f * FH;
    if (f === 0) w.B(x0, y - 0.3, z0 - 1.4, x1, y + 0.04, z1 + 1.1, 'floor', { collide: false });
    else w.B(x0 - 0.1, y - 0.22, z0 - 1.4, x1 + 0.1, y, z1 + 1.1, MAT, { color: '#b9b5a8' });
    if (f > 0) w.B(x0, y, z0 - 1.4, x1, y + 1.1, z0 - 1.28, MAT, o);
    w.B(x0, y, z1 + 0.98, x1, y + 0.44, z1 + 1.1, MAT, o); w.B(x0, y + 0.44, z1 + 1.0, x1, y + 1.06, z1 + 1.08, 'metal', { visible: false, noBullet: true });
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
          door: { side: 'n', at: a + 1.3, w: 0.95, h: 2.05, color: '#a9c2b4' },
          loot: [{ type: 'safe', x: b - 0.8, z: z1 - 0.8, rot: -PI / 2 }, { type: 'jacket', x: a + 0.63, y: y + 0.42, z: z1 - 2.76, rot: 0 }, { type: 'filing', x: b - 0.7, z: z0 + 1.2, rot: -PI / 2 }, { type: 'crate', table: 'lk_cache', x: a + 3, z: z1 - 0.9, rot: PI }, { type: 'weaponbox', x: a + 3.2, z: z0 + 3.4 }, { type: 'medcase', x: a + 0.7, z: z0 + 0.7 }],
          props: () => { { const T = K.b('tatami'), F = K.b('plank'), e = y + 0.006; void T; F.uvs = 0.5; mats(K, a + 0.1, z0 + 3.6, b - 0.1, z1 - 0.1, e); F.quad([a + 0.1, e, z0 + 3.6], [b - 0.1, e, z0 + 3.6], [b - 0.1, e, z0 + 0.1], [a + 0.1, e, z0 + 0.1], '#b8a68c'); K.prop('Television_01', b - 0.6, y + 0.01, z1 - 2.1, -PI / 2 - 0.2, { s: 0.95 }); ITEMS.shelfWood.f(new At(K, a + 0.12, y, z0 + 3.2, PI / 2), mulberry32(Math.round(a * 7 + z0 * 3 + y * 11))); w.B(a + 0.12, y, z0 + 2.6, a + 0.7, y + 1.95, z0 + 3.85, 'wood', { visible: false }); K.prop('cardboard_box_01', a + 4.6, y, z0 + 0.8, 0.4, { s: 1.2 }); K.prop('cardboard_box_01', a + 4.62, y + 0.41, z0 + 0.82, 1.1, { s: 1.1 }); }
          w.C(a + 0.9, y, z1 - 2.4, 1.2, 0.4, 2.0, 'tarp'); w.C(a + 4.4, y, z0 + 5.4, 1.6, 0.36, 0.9, 'wood'); w.C(b - 0.5, y, z0 + 4.4, 0.5, 1.8, 1.6, 'wood'); K.sign('所長', a + 1.3, y + 1.6, z0 - 0.12, 'n', 0.3, 0.14, { bg: '#f2f0e6', fg: '#1d2a3a', off: 0.012 }); },
        });
        (w.rooms ||= []).push({ x0: a + 0.1, z0: z0 + 0.1, x1: b - 0.1, z1: z1 - 0.1, y0: y, h: WH });
        continue;
      }
      w.wall('x', z0, a + 0.1, b - 0.1, y, WH, 0.2, MAT, [door, kw], o);
      w.wall('x', z1, a + 0.1, b - 0.1, y, WH, 0.2, MAT, [sd, sw], o);
      if (!isOpen) {
        w.B(a + 0.825, y, z0 - 0.06, a + 1.775, y + 2.05, z0 + 0.06, 'dm_steel', { surface: 'metal', color: '#5d6a72' }); 
        R(); continue;
      }
      // open flat: tatami in the rooms, boards in the kitchen; door ajar, a partition, what was left behind
      { const T = K.b('tatami'), F = K.b('plank'), e = y + (f ? 0.006 : 0.046); void T; F.uvs = 0.5; mats(K, a + 0.1, z0 + 4, b - 0.1, z1 - 0.1, e); F.quad([a + 0.1, e, z0 + 3.9], [b - 0.1, e, z0 + 3.9], [b - 0.1, e, z0 + 0.1], [a + 0.1, e, z0 + 0.1], '#b8a68c'); }
      St.box(a + 1.78, y, z0 - 0.9, a + 1.83, y + 2.05, z0, '#5d6a72');
      w.B(a + 2.6, y, z0 + 3.9, b - 0.1, y + WH, z0 + 4.0, MAT, o);
      w.C(a + 4.2, y, z0 + 0.4, 3.0, 0.85, 0.6, 'metal', { visible: false });
      const kinds = ['jacket', 'crate', 'toolbox', 'medcase', 'toolbox', 'jacket'];
      w.lootAt(kinds[Math.floor(R() * kinds.length)], a + 4.8, y, z0 + 2.4, R() * 3); w.lootAt(kinds[Math.floor(R() * kinds.length)], a + 0.9, y, z1 - 0.85, PI + (R() - 0.5) * 0.5);
      if (R() < 0.5) w.lootAt('jacket', a + 4.2, y + 0.85, z0 + 0.5);
      (w.rooms ||= []).push({ x0: a + 0.1, z0: z0 + 0.1, x1: b - 0.1, z1: z1 - 0.1, y0: y, h: WH });
    }
    w.B(x1 - 0.1, y, z0, x1 + 0.1, y + WH, z1 + 1.1, MAT, o);
    // balcony clutter: laundry poles, AC units
    for (let i = 0; i < 4; i++) { const a = x0 + i * 6; St.bar([a + 0.4, y + 1.9, z1 + 0.8], [a + 5.6, y + 1.9, z1 + 0.8], 0.03, '#b9bdb8'); }
  }
  // roof, parapet, water tank, TV aerials
  w.B(x0 - 0.3, TOP - 0.22, z0 - 1.6, x1 + 0.3, TOP + 0.1, z1 + 1.3, MAT, { color: '#8d8f8a' });
  for (const [a, b, c, d] of [[x0 - 0.3, z0 - 1.6, x1 + 0.3, z0 - 1.45], [x0 - 0.3, z1 + 1.15, x1 + 0.3, z1 + 1.3]]) C.box(a, TOP + 0.1, b, c, TOP + 0.45, d, col);
  St.cyl(x0 + 5, TOP + 1.0, z0 + 4, 1.0, 1.6, '#d6d8cf', { seg: 14 }); for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) St.bar([x0 + 5 + dx, TOP + 0.1, z0 + 4 + dz], [x0 + 5 + dx, TOP + 1.0, z0 + 4 + dz], 0.07, RAILC);
  for (const x of [x0 + 11, x0 + 19]) { St.bar([x, TOP + 0.1, z0 + 2], [x, TOP + 2.4, z0 + 2], 0.03, RAILC); for (let k = 0; k < 4; k++) St.bar([x - 0.4 + k * 0.05, TOP + 1.6 + k * 0.2, z0 + 2], [x + 0.4 - k * 0.05, TOP + 1.6 + k * 0.2, z0 + 2], 0.015, RAILC); }
  danchiFace(w, K, { x0, z0, x1, z1, Y, FH, NF, TOP, name, open, locked, seed, col });
  for (let f = 0; f < NF; f++) { const y = Y + f * FH; if (f) K.stain(1, [x0, z0 - 1.402], [x1, z0 - 1.402], y + 1.1, 1.0, [0, -1], { k: 0.55, gap: 0.3 }); K.stain(f ? 0 : 1, [x0, z1 + 1.102], [x1, z1 + 1.102], y + 0.44, 0.42, [0, 1], { k: 0.55, gap: 0.3 }); K.stain(0, [x0 - 0.1, z0 - 1.6], [x1 + 0.1, z0 - 1.6], y + FH - 0.02, 0.22, [0, -1], { k: 0.7, gap: 0.2 }); }
  K.stain(0, [x0 - 0.102, z0], [x0 - 0.102, z1 + 1.1], TOP - 0.2, 4.2, [-1, 0], { k: 0.6, gap: 0.1 }); K.stain(2, [x0 - 0.102, z0], [x0 - 0.102, z1 + 1.1], TOP - 0.2, 2.4, [-1, 0], { k: 0.5, gap: 0.4, off: 0.018 }); K.stain(4, [x0 - 0.102, z0], [x0 - 0.102, z1 + 1.1], Y, 1.0, [-1, 0], { k: 0.8 });
  K.stain(0, [x1 + 3.602, z0 - 1.4], [x1 + 3.602, z0 + 3.8], TOP - 0.1, 4.2, [1, 0], { k: 0.6, gap: 0.1 }); K.stain(5, [x1 + 3.602, z0 - 1.4], [x1 + 3.602, z0 + 3.8], Y, 1.0, [1, 0], { k: 0.8 });
  for (let f = 0; f < NF; f++) for (let i = 0; i < 4; i++) { const a = x0 + i * 6, y = Y + f * FH; if ((i + f) % 2) K.prop('exterior_aircon_unit', a + 5.3, y + 0.1, z1 + 0.62, 0, { s: 0.95 }); if (R() < 0.3) K.prop('plastic_crate_02', a + 3.4 + R(), y + 0.02, z1 + 0.6, R() * 3); if (f === 0 || R() < 0.5) St.box(a + 2.2, y + 0.55, z0 - 0.2, a + 2.46, y + 0.86, z0 - 0.1, '#b9bdb6'); }
  // rain pipes at the corners
  for (const x of [x0 - 0.2, x1 + 0.2]) St.tube([[x, TOP, z1 + 1.2], [x, Y + 0.1, z1 + 1.2]], 0.05, '#8a8f8c', 5);
  // stair tower (east end): two flights per storey, landings on the gallery side
  const tx0 = x1 + 0.1, tx1 = x1 + 3.4;
  for (let f = 0; f < NF; f++) w.wall('z', tx1 + 0.1, z0 - 1.4, z0 + 3.8, Y + f * FH, f === NF - 1 ? FH + 0.1 : FH, 0.2, MAT, [{ at: z0 + 2.6, w: 1.3, y0: f === NF - 1 ? 0.95 : 1.95, y1: f === NF - 1 ? 1.95 : 2.65 }], o);
  w.B(tx0, Y, z0 + 3.6, tx1 + 0.2, TOP + 0.1, z0 + 3.8, MAT, o);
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
  const x0 = -100, x1 = -76, z0 = -46, z1 = -36.6, H = 3.2, MAT = 'dm_siding', o = { color: '#7a6250' };
  w.B(x0, Y - 0.3, z0, x1, Y + 0.04, z1, 'dm_plank', { collide: false, color: '#b9a48a' });
  const win = (at, wd = 2.4) => ({ at, w: wd, y0: 0.9, y1: 2.3 });
  const WN = [win(-96), win(-90), win(-84), win(-79, 1.8)], WS = [win(-96.6, 3), win(-92.6, 3), win(-88.6, 3), win(-84.6, 3), win(-80.6, 3), win(-77.4, 1.4)], WW = [{ at: -44.9, w: 1.4, y0: 0, y1: 2.1 }], WE = [{ at: -44.9, w: 1.4, y0: 0, y1: 2.1 }, win(-40.5, 1.8)];
  w.wall('x', z0, x0 - 0.1, x1 + 0.1, Y, H, 0.2, MAT, WN, o); w.wall('x', z1, x0 - 0.1, x1 + 0.1, Y, H, 0.2, MAT, WS, o); w.wall('z', x0, z0 + 0.1, z1 - 0.1, Y, H, 0.2, MAT, WW, o); w.wall('z', x1, z0 + 0.1, z1 - 0.1, Y, H, 0.2, MAT, WE, o);
  w.wall('x', z0 + 2.2, x0 + 0.1, x1 - 0.1, Y, H, 0.16, 'dm_plaster', [{ at: -97.6, w: 1.2, y0: 0, y1: 2.05 }, { at: -89.6, w: 1.2, y0: 0, y1: 2.05 }, { at: -81.6, w: 1.2, y0: 0, y1: 2.05 }, win(-93.6, 2), win(-85.6, 2)], { color: '#ded6c0' });
  for (const x of [-92, -84]) { w.B(x - 0.08, Y, z0 + 2.28, x + 0.08, Y + H, z1 - 0.1, 'dm_plaster', { color: '#ded6c0' }); }
  w.B(x0 - 0.3, Y + H, z0 - 0.3, x1 + 0.3, Y + H + 0.15, z1 + 0.3, 'wood');
  K.gable(x0, z0, x1, z1, Y + H + 0.15, 2.3, 'x', '#8a5a4a', '#9a8468', 0.8);
  (w.rooms ||= []).push({ x0, z0, x1, z1: z0 + 2.1, y0: Y, h: H }, { x0, z0: z0 + 2.3, x1: -92.1, z1, y0: Y, h: H }, { x0: -91.9, z0: z0 + 2.3, x1: -84.1, z1, y0: Y, h: H }, { x0: -83.9, z0: z0 + 2.3, x1, z1, y0: Y, h: H });
  K.sign('灰沢小学校 灰沢分校', x0 - 0.12, Y + 2.55, -44.9, 'w', 1.9, 0.36, { bg: '#6a5238', fg: '#f0e8d0' });
  K.sign('保健室', -81.6, Y + 2.4, z0 + 2.1, 'n', 0.8, 0.26, { bg: '#f2f0e6', fg: '#1d2a3a' }); K.sign('1・2・3年', -97.6, Y + 2.4, z0 + 2.1, 'n', 0.9, 0.26, { bg: '#f2f0e6', fg: '#1d2a3a' }); K.sign('4・5・6年', -89.6, Y + 2.4, z0 + 2.1, 'n', 0.9, 0.26, { bg: '#f2f0e6', fg: '#1d2a3a' });
  w.lootAt('medcase', -76.5, Y, -42.9, -PI / 2); w.lootAt('medcase', -82.6, Y, -37.1, PI); w.lootAt('jacket', -79.2, Y, -37.1, PI); w.lootAt('filing', -93.2, Y, -37.1, PI); w.lootAt('jacket', -86, Y, -45.4); w.lootAt('crate', -88.4, Y, -43.1, 0); w.lootAt('toolbox', -78, Y, -45.3);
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
  car(w, K, -70, Y, -52, 0, 'car', '#7a7a72'); car(w, K, -66.5, Y, -45, 0, 'kei', '#e6e6de'); car(w, K, -72.4, Y, -59, 1, 'car', '#5a6a5a', { wreck: true });
  St.tube([[-68, Y, -36.4], [-68, Y + 2.2, -36.4], [-65, Y + 2.2, -36.4], [-65, Y, -36.4]], 0.05, '#b03a2a', 6); for (const x of [-67.2, -65.8]) St.bar([x, Y + 2.2, -36.4], [x, Y + 0.5, -36.4], 0.02, '#3c4340');   // swing
  So.box(-67.6, Y + 0.45, -36.6, -66.8, Y + 0.5, -36.2, '#8a6a4a'); So.box(-66.2, Y + 0.45, -36.6, -65.4, Y + 0.5, -36.2, '#8a6a4a');
  K.rail([[-62.4, Y, -82], [-62.4, Y, -36]], { color: RAILC }); K.rail([[-62.4, Y, -32.8], [-62.4, Y, -31], [-100, Y, -31]], { color: RAILC });
  K.streetLamp(-78, Y, -66.5, 0, 1); K.streetLamp(-75.5, Y, -50, -1, 0); K.streetLamp(-64, Y, -37, -1, 0); K.streetLamp(-106.5, Y, -68, 1, 0);
  K.sign('県企業局 灰沢職員宿舎', -106.4, Y + 1.4, -83.2, 'n', 2.2, 0.5, { bg: '#f2f0e6', fg: '#1d2a3a' }); for (const x of [-107.3, -105.5]) St.bar([x, Y, -83.2], [x, Y + 1.7, -83.2], 0.06, RAILC);
  K.sign('ゴミ集積所', -76.5, Y + 1.5, -82.9, 's', 1.0, 0.3, { bg: '#f2f0e6', fg: '#1d2a3a' }); w.B(-78, Y, -83.6, -75, Y + 1.2, -83.0, 'dm_mossy'); w.B(-78, Y, -83, -77.85, Y + 1.2, -81.6, 'dm_mossy'); w.B(-75.15, Y, -83, -75, Y + 1.2, -81.6, 'dm_mossy'); w.lootAt('jacket', -76.18, Y, -82.3, 0);
  w.lootAt('crate', -70, Y, -64.8, 0.2); w.lootAt('toolbox', -67, Y, -70); w.lootAt('jacket', -72.4, Y, -81.21, PI);
  // stairs down to the materials yard
  const st = STAIRS[2]; treads(K, st);
  { const [a, b] = st.pts, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = dz / L, nz = -dx / L; for (const s of [-1, 1]) K.rail([[a[0] + nx * s * (st.w + 0.05), a[2], a[1] + nz * s * (st.w + 0.05)], [b[0] + nx * s * (st.w + 0.05), b[2], b[1] + nz * s * (st.w + 0.05)]], { collide: false, step: 2.2, color: RAILC }); }
  K.sign('資材置き場・発電所 ↓', -62.6, Y + 1.5, -35, 'w', 1.6, 0.4, { bg: '#2a5a3a', fg: '#ffffff' });
}

// ============================================================ shrine above the west road (y 20)
function shrine(w, K) {
  const Y = 20, St = K.b('steel'), C = K.b('mossy'), W = K.b('wood'), RED = '#e8683f';
  const st = STAIRS[1], R = mulberry32(4201), { yaw } = stoneSteps(K, st, R);
  const [a, b] = st.pts, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = uz, nz = -ux;
  const gate = (x, y, z, s, name) => { torii(K, x, y, z, nx, nz, s, R, name); for (const k of [-1, 1]) w.C(x + nx * k * 1.55 * s, y, z + nz * k * 1.55 * s, 0.34, 3, 0.34, 'wood', { visible: false, noNav: true }); };
  gate(a[0] - ux * 0.8, a[2], a[1] - uz * 0.8, 1.06, '灰沢神社'); gate(b[0] + ux * 1.2, Y, b[1] + uz * 1.2, 0.92);
  namePost(K, a[0] - ux * 0.8 - nx * 2.6, a[2], a[1] - uz * 0.8 - nz * 2.6, yaw + PI, '灰沢神社', R);
  for (const s of [-1, 1]) K.rail([[a[0] + nx * s * (st.w + 0.1), a[2], a[1] + nz * s * (st.w + 0.1)], [b[0] + nx * s * (st.w + 0.1), b[2], b[1] + nz * s * (st.w + 0.1)]], { collide: false, step: 2.4, color: '#7d7a70', h: 0.9, rails: [0.9] });
  // stone lanterns + guardian dogs along the approach
  const lantern = (x, z) => { stoneLantern(K, x, Y, z, R); w.C(x, Y, z, 0.6, 1.9, 0.6, 'concrete', { visible: false }); K.lamp(x, Y + 1.56, z, 0.12, '#ffcf8a', null); Object.assign(w.dmLamps[w.dmLamps.length - 1], { 7: 9, 8: 0.32, 9: -0.03 }); };
  lantern(-95.4, -114.6); lantern(-89.6, -114.6);
  komainu(K, -95.2, Y, -117.5, 0.22, R, false); komainu(K, -89.8, Y, -117.5, -0.22, R, true); for (const x of [-95.2, -89.8]) w.C(x, Y, -117.5, 0.9, 1.4, 1, 'concrete', { visible: false });
  // worship hall (dam-shrine.js); the boxes here are what you walk on and what stops a bullet
  const hx0 = -95, hx1 = -90, hz0 = -124.4, hz1 = -120, F = Y + 0.7, inv = { visible: false };
  shrineHall(K, -92.5, Y, -122.2, 0.7, 2.5, 2.2, R);
  w.B(hx0 - 0.5, Y, hz0 - 0.5, hx1 + 0.5, F, hz1 + 0.9, 'wood', inv); for (let i = 0; i < 3; i++) w.B(hx0 + 0.8, Y, hz1 + 0.9 + i * 0.3, hx1 - 0.8, F - 0.23 * (i + 1), hz1 + 1.2 + i * 0.3, 'wood', inv);
  w.B(hx0 - 0.08, F, hz0 - 0.08, hx1 + 0.08, F + 2.6, hz0 + 0.08, 'wood', inv); w.B(hx0 - 0.08, F, hz0, hx0 + 0.08, F + 2.6, hz1, 'wood', inv); w.B(hx1 - 0.08, F, hz0, hx1 + 0.08, F + 2.6, hz1, 'wood', inv);
  w.B(hx0, F, hz1 - 0.08, -93.7, F + 2.6, hz1 + 0.08, 'wood', inv); w.B(-91.3, F, hz1 - 0.08, hx1, F + 2.6, hz1 + 0.08, 'wood', inv); w.B(-93.7, F + 2.2, hz1 - 0.08, -91.3, F + 2.6, hz1 + 0.08, 'wood', inv);
  w.B(hx0 - 0.9, F + 2.62, hz0 - 0.6, hx1 + 0.9, F + 3.3, hz1 + 1.4, 'wood', inv); for (const x of [-94.45, -90.55]) w.C(x, Y, hz1 + 1.55, 0.24, 3, 0.24, 'wood', { visible: false, noNav: true }); w.B(-93.2, F, hz1 + 0.2, -91.8, F + 0.56, hz1 + 0.74, 'wood', inv);
  (w.rooms ||= []).push({ x0: hx0, z0: hz0, x1: hx1, z1: hz1, y0: F, h: 2.6, lantern: true });
  w.C(-92.5, F, hz0 + 0.6, 1.6, 0.9, 0.7, 'wood', { as: 'altar' }); w.lootAt('safe', -94.2, F, hz0 + 0.7); w.lootAt('jacket', hx1 - 0.6, F, hz1 - 0.8, -PI / 2); w.lootAt('crate', -90.8, F, hz0 + 1.6, 0.4); w.lootAt('medcase', -94.3, F, hz1 - 0.7, PI);
  K.cov(hx0 - 0.5, hz0 - 0.5, hx1 + 0.5, hz1 + 0.9, false);
  // the sacred cedar with its rope, the ema rack, a hand-washing basin
  K.inst.cedar.push({ x: -85.6, y: Y - 0.15, z: -111.2, h: 35, w: 1, yaw: 1.1, kind: 3 }); w.C(-85.6, Y - 1, -111.2, 1.3, 12, 1.3, 'wood', { visible: false });
  for (const ph of [0, PI]) { const L = []; for (let i = 0; i <= 96; i++) { const t = (i / 96) * PI * 2, th = i * 0.55 + ph; L.push([-85.6 + Math.cos(t) * (0.84 + Math.cos(th) * 0.03), Y + 1.56 + Math.sin(th) * 0.03 - 0.05 * Math.cos(t), -111.2 + Math.sin(t) * (0.84 + Math.cos(th) * 0.03)]); } W.tube(L, 0.036, ph ? '#c4b27e' : '#ab9862', 5); } for (let i = 0; i < 6; i++) { const an = i * 1.05; K.b('solid').box(-85.6 + Math.cos(an) * 0.9 - 0.06, Y + 1.15, -111.2 + Math.sin(an) * 0.9 - 0.02, -85.6 + Math.cos(an) * 0.9 + 0.06, Y + 1.5, -111.2 + Math.sin(an) * 0.9 + 0.02, '#f2f0e6'); }
  K.sign('御神木', -86.9, Y + 0.9, -110, 0.6 + PI, 0.3, 0.8, { bg: '#8a6a4a', fg: '#f0e8d0' });
  emaRack(K, -98.4, Y, -119, 0.12, R); w.B(-99.6, Y, -119.1, -97.2, Y + 1.9, -118.9, 'wood', inv);
  C.box(-87.6, Y, -118.6, -86.2, Y + 0.6, -117.6, '#8a897c'); K.b('solid').box(-87.45, Y + 0.56, -118.45, -86.35, Y + 0.58, -117.75, '#27302c', 'b'); w.B(-87.6, Y, -118.6, -86.2, Y + 0.6, -117.6, 'concrete', { visible: false });
  K.rail([[-83.4, Y, -108], [-83.4, Y, -124.6], [-100.6, Y, -124.6]], { color: '#7d7a70', h: 0.9, rails: [0.9, 0.45] });
  w.lootAt('jacket', -98.4, Y, -118.4); w.lootAt('crate', -86, Y, -122.6, 0.5);
}

// ============================================================ materials yard on the west bank (y 0.6)
function yard(w, K) {
  const Y = 0.6, St = K.b('steel'), C = K.b('conc'), G = K.b('gravel');
  // site office (prefab), enterable
  K.bld({ x0: -50, z0: -60, x1: -43, z1: -56.4, y0: Y, h: 2.6, finish: 'ptile', finishColor: '#c9c3b2', color: '#c9cdc6', t: 0.16, mat: 'paint', doors: { e: [{ at: -58.6, w: 1.0, h: 2.0 }] }, wins: { n: [{ at: -48, w: 1.6 }, { at: -45, w: 1.6 }], s: [{ at: -46.5, w: 1.6 }] }, roofColor: '#9aa09c', slabMat: 'paint' });
  prefab(K, -50, -60, -43, -56.4, Y, 2.6, { n: [[-48, 1.6, 0.9, 2.0], [-45, 1.6, 0.9, 2.0]], s: [[-46.5, 1.6, 0.9, 2.0]], e: [[-58.6, 1.0, 0, 2.05]] });
  airUnit(new At(K, -46.5, Y, -60.12, PI), 2.2); w.B(-46.95, Y, -60.65, -46.05, Y + 0.7, -60.1, 'metal', { visible: false }); gasBottles(new At(K, -43.8, Y, -60.14, PI), 2); w.B(-44.3, Y, -60.6, -43.3, Y + 1.2, -60.1, 'metal', { visible: false }); rainPipe(new At(K, -49.85, Y, -60.13, PI), 2.5); meter(new At(K, -50.12, Y, -57.4, -PI / 2), 1.5);
  { const t = new At(K, -49.0, Y, -60.6, 0.1); t.cyl('solid', 0, 0, 0, 0.3, 0.62, '#3f6a4a', { seg: 16 }); t.cyl('solid', 0, 0.62, 0, 0.315, 0.05, '#4a7a56', { seg: 16 }); t.shade(0, 0, 0.6, 0.6, 0.6, 0.14); }
  K.sign('灰沢ダム堆砂対策工事 現場事務所', -46.5, Y + 2.4, -56.3, 's', 3.2, 0.36, { bg: '#f2f0e6', fg: '#1d2a3a' }); K.sign('安全第一', -42.9, Y + 2.3, -57.4, 'e', 1.2, 0.36, { bg: '#f2f0e6', fg: '#1f5a36' });
  w.C(-48.6, Y, -59.4, 1.6, 0.74, 0.8, 'wood'); w.C(-44, Y, -57, 0.6, 1.8, 0.9, 'metal', { color: '#4d5a66' });
  w.lootAt('computer', -48.6, Y + 0.74, -59.4); w.lootAt('filing', -49.5, Y, -57, PI); w.lootAt('jacket', -45.4, Y, -59.4); K.cov(-50, -60, -43, -56.4, false);
  // containers, precast blocks, pipe stacks, aggregate heaps, tetrapods
  w.B(-51, Y, -52, -45, Y + 2.6, -49.6, 'container', { color: '#7a4a3a' }); w.B(-51, Y, -49.2, -45, Y + 2.6, -46.8, 'container', { color: '#3a5a6a' }); w.B(-50.4, Y + 2.6, -51, -44.4, Y + 5.2, -48.6, 'container', { color: '#5a6a4a' });
  containerTrim(K, -51, Y, -52, -45, Y + 2.6, -49.6, '#7a4a3a', 'HSZU 214087'); containerTrim(K, -51, Y, -49.2, -45, Y + 2.6, -46.8, '#3a5a6a', 'HSZU 305516'); containerTrim(K, -50.4, Y + 2.6, -51, -44.4, Y + 5.2, -48.6, '#5a6a4a', 'KRGU 118290');
  K.cov(-51, -52, -45, -46.8, false);
  channels(new At(K, -38.7, Y, -66, 0), 4, 3, 2); w.B(-40, Y, -68, -37.4, Y + 1.4, -64, 'concrete', { visible: false }); w.B(-39.4, Y + 1.4, -68, -38, Y + 2.1, -64, 'concrete', { visible: false });
  K.cov(-40, -68, -37.4, -64, false);
  for (let i = 0; i < 5; i++) { const lvl = i > 2 ? 1 : 0, z = -40 + (lvl ? (i - 3) * 0.9 + 0.45 : i * 0.9); openPipe(K, -50.5 + (i % 2) * 0.12, -44.5 + (i % 2) * 0.12, Y + 0.52 + lvl * 0.78, z, 0.42, i === 4 ? '#7c6a56' : '#6e7f76'); }
  for (const x of [-49.4, -45.6]) { K.b('plank').box(x - 0.09, Y, -40.7, x + 0.09, Y + 0.1, -37.5, '#8d7a5e'); for (const z of [-40.62, -37.58]) K.b('plank').box(x - 0.12, Y + 0.1, z - 0.1, x + 0.12, Y + 0.24, z + 0.1, '#7d6b50'); }
  w.B(-50.5, Y, -40.5, -44.5, Y + 1.6, -37.7, 'metal', { visible: false }); K.cov(-50.5, -40.5, -44.5, -37.7, false);
  for (const [x, z, r, h] of []) { G.cyl(x, Y - 0.1, z, r, h, c, { rTop: 0.3, seg: 12, caps: false }); w.C(x, Y, z, r * 0.9, h * 0.6, r * 0.9, 'concrete', { visible: false, surface: 'dirt' }); K.cov(x - r * 0.5, z - r * 0.5, x + r * 0.5, z + r * 0.5, false); }
  for (const [x, z, rot] of [[-26.5, -62, 0], [-25.4, -59.6, 1], [-26.8, -57.2, 2.1], [-25.2, -54.8, 0.4], [-26.6, -52.2, 1.7], [-25.8, -64.6, 2.6]]) { tetrapod(K, x, groundY(x, z) - 0.06, z, rot); w.C(x, groundY(x, z), z, 1.5, 1.2, 1.5, 'concrete', { visible: false }); K.cov(x - 0.75, z - 0.75, x + 0.75, z + 0.75, true); }
  K.sign('消波ブロック 仮置場', -28.4, Y + 1.3, -58, 'w', 1.5, 0.36, { bg: '#f2f0e6', fg: '#1d2a3a' }); St.bar([-28.4, Y, -58], [-28.4, Y + 1.6, -58], 0.06, RAILC);
  // excavator with its bucket in the big heap; it stands askew, so the collision is a row of small boxes (t = towards the boom, q = to the left)
  const ex = -41, ez = -34.4, ya = -0.806, sx = Math.sin(ya), cx = Math.cos(ya), dg = (t, q, h, y0, y1) => w.B(ex + sx * t + cx * q - h, Y + y0, ez + cx * t - sx * q - h, ex + sx * t + cx * q + h, Y + y1, ez + cx * t - sx * q + h, 'metal', { visible: false });
  { const Rp = mulberry32(77); for (let i = 0; i < 5; i++) for (const q of [-0.78, 0.78]) { const t = -4.6 + i * 1.56; if (t > 2.2) continue; const px = ex + sx * t + cx * q, pz = ez + cx * t - sx * q, k = 0.8 + Rp() * 0.35; K.b('steel').obox(px, Y - 0.01, pz, 1.52, 0.034 + Rp() * 0.008, 1.5, ya + (Rp() - 0.5) * 0.03, [0.2 * k, 0.15 * k, 0.12 * k]); } }
  digger(K, ex, Y + 0.025, ez, ya); for (const q of [-0.78, 0, 0.78]) { dg(-1.45, q, 0.56, 0, 1.9); dg(-0.55, q, 0.56, 0, 1.85); dg(0.35, q, 0.52, 0, q > 0.5 ? 2.8 : 1.65); dg(1.3, q, 0.5, 0, 0.82); } dg(5.3, -0.12, 0.5, 0.9, 2.15); K.cov(ex - 1.7, ez - 1.6, ex + 1.7, ez + 1.6, false);
  // fence + gate along the valley road, lamps, drums, loot
  K.rail([[-36.8, Y, -70], [-36.8, Y, -48]], { h: 1.8, rails: [1.8, 0.9, 0.1], step: 2.75, mesh: true, color: RAILC }); K.rail([[-36.8, Y, -43], [-36.8, Y, -19]], { h: 1.8, rails: [1.8, 0.9, 0.1], step: 3, mesh: true, color: RAILC });
  K.sign('工事関係者以外 立入禁止', -36.76, Y + 1.3, -49.375, 'e', 1.6, 0.5, { bg: '#f2f0e6', fg: '#b02a1e', off: 0.06 });
  // stout gate posts and the two leaves, swung into the yard and left open
  for (const [z, s] of [[-48, -1], [-43, 1]]) { St.box(-36.89, Y, z - 0.09, -36.71, Y + 2.0, z + 0.09, '#5d6663'); K.rail([[-36.9, Y, z], [-39.1, Y, z + s * 1.1]], { h: 1.75, rails: [1.75, 0.9, 0.15], step: 1.25, mesh: true, collide: false, color: RAILC }); turned(w, -38, Y, z + s * 0.55, Math.atan2(s * 1.1, 2.2), 2.46, 1.75, 0.1, 'metal', { visible: false, noBullet: true }); }
  for (const [x, z, c] of [[-43.2, -53.2, '#3d5a7a'], [-42.4, -53.6, '#3d5a7a'], [-42.9, -52.4, '#b02a1e']]) { K.drum(x, Y, z, c); w.C(x, Y, z, 0.6, 0.9, 0.6, 'metal', { visible: false }); }
  K.streetLamp(-37.6, Y, -51.6, -1, 0); K.streetLamp(-51, Y, -33, 1, 0); K.streetLamp(-44, Y, -64, 0, 1);
  w.lootAt('crate', -44, Y, -44, 0.3); w.lootAt('toolbox', -39, Y, -36.6); w.lootAt('crate', -48, Y, -66, 0.6); w.lootAt('weaponbox', -46.2, Y, -53.2, PI / 2); w.lootAt('toolbox', -38, Y, -62.6);
  w.lootAt('military', -47.65, Y + 2.6, -51.29, PI);
  const st = STAIRS[2]; void st;
  buildRuts(K);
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
  w.C(-30, Y, -1, 2.4, 1.1, 1.3, 'wood'); K.cov(-31.2, -1.65, -28.8, -0.35, true); w.lootAt('crate', -30, Y + 1.1, -1); w.lootAt('toolbox', -22.7, Y, 7.6, PI - 0.3);
  for (const [x, z, bag] of [[-24, 3, 1], [-21.6, -1.8, 0]]) roadBlock(w, K, x, Y, z, 0, { bag, tint: '#a5ab9f' });
  K.streetLamp(-33, Y, 5, 1, 0); K.streetLamp(33, Y, 5, -1, 0);
  // east apron: water-quality hut, seepage weir, pipe rack
  K.bld({ x0: 28, z0: -3, x1: 32, z1: 1, y0: Y, h: 2.6, color: '#c9c2ad', t: 0.2, doors: { w: [{ at: -1, w: 1.0 }] }, wins: { n: [{ at: 30, w: 1.2 }] }, roofColor: '#8d8f8a' });
  K.sign('漏水量観測室', 27.88, Y + 2.3, -1, 'w', 1.2, 0.3, { bg: '#1d2a3a' }); w.C(31.3, Y, -1.8, 0.8, 0.8, 1.6, 'wood'); w.lootAt('computer', 31.3, Y + 0.8, -1.8); w.lootAt('jacket', 30.6, Y, 0.3, PI); w.lootAt('medcase', 28.6, Y, -2.4); K.cov(28, -3, 32, 1, false);
  C.box(19, Y - 0.2, 3.2, 23, Y + 0.3, 3.5, '#a9a79b'); C.box(19, Y - 0.2, 5.5, 23, Y + 0.3, 5.8, '#a9a79b'); So.box(19.1, Y + 0.14, 3.5, 22.9, Y + 0.16, 5.5, '#2c3a36', 'b'); St.box(20.9, Y - 0.1, 3.5, 21.0, Y + 0.34, 5.5, '#8a8f8c');
  for (const z of [-2, -2.5]) St.tube([[16, Y + 0.5, z], [26.5, Y + 0.5, z]], 0.12, z < -2.2 ? '#6e8a6a' : '#3d5a7a', 8); for (let x = 17; x < 27; x += 3) St.box(x - 0.06, Y, -2.7, x + 0.06, Y + 0.4, -1.8, RAILC);
  w.B(16, Y, -2.7, 26.5, Y + 0.65, -1.8, 'metal', { visible: false }); K.cov(16, -2.7, 26.5, -1.8, true);
  w.lootAt('crate', 33.5, Y, 6.4, 0.5); w.lootAt('toolbox', 18, Y, 7.2);
  for (const [x, z, bag] of [[22, -6.5, 0], [26.4, 6.2, 1]]) roadBlock(w, K, x, groundY(x, z), z, 0, { bag, tint: '#a5ab9f' });
}

// ============================================================ reservoir: boathouse + floating pier (west shore), the drowned old road (east shore)
function lakeSide(w, K) {
  const St = K.b('steel'), W = K.b('wood'), C = K.b('mossy'), Y = 32.2;
  // boathouse (key): timber shed, big doors to the slipway (shut), a side door
  const x0 = -88, x1 = -80, z0 = 78, z1 = 86;
  addLockedRoom(w, {
    id: 'dm_boat', name: '貯水池 艇庫', key: 'key_dm_boat',
    x0, z0, x1, z1, y0: Y, h: 3.0, t: 0.2, mat: 'dm_cedar',
    door: { side: 'n', at: -85.4, w: 1.0, h: 2.05, color: '#93aa9c' },
    loot: [{ type: 'toolbox', x: -87.3, y: Y + 0.85, z: 84.6 }, { type: 'crate', table: 'lk_cache', x: -80.9, z: 79 }, { type: 'jacket', x: -87.4, z: 80 }, { type: 'weaponbox', x: -83.6, z: 85.2, rot: PI }, { type: 'medcase', x: -80.8, z: 85.2, rot: PI }, { type: 'crate', x: -86.8, z: 78.9, rot: 0.3 }],
    props: () => {
      w.C(-87.4, Y, 84.6, 0.8, 0.85, 2.2, 'wood');
      boatTrailer(K, -84, Y, 81.4, PI / 2); boat(K, -84, Y + 0.44, 81.4, PI / 2, 'patrol', '巡視艇 はいさわ'); w.B(-86.6, Y, 80.45, -81.5, Y + 1.5, 82.35, 'paint', { visible: false });
      K.finish1(x0 + 0.1, z0 + 0.1, x1 - 0.1, z1 - 0.1, Y, 3.0, { floor: 'conc', fcol: '#a9a79c', uvs: 0.25, ceil: null });
    },
  });
  (w.rooms ||= []).push({ x0, z0, x1, z1, y0: Y, h: 3.0 });
  K.gable(x0, z0, x1, z1, Y + 3.25, 1.6, 'z', '#5c7a8a', '#8a6a4a', 0.6);
  St.box(x1 + 0.11, Y, 79.6, x1 + 0.16, Y + 2.6, 84.4, '#6d7a82'); for (const z of [79.6, 82, 84.4]) St.box(x1 + 0.1, Y, z - 0.05, x1 + 0.2, Y + 2.6, z + 0.05, DARK);
  K.sign('艇庫', -85.4, Y + 2.4, z0 - 0.12, 'n', 0.8, 0.3, { bg: '#1d2a3a' }); K.sign('灰沢湖 巡視基地', x1 + 0.18, Y + 2.85, 82, 'e', 2.4, 0.34, { bg: '#f2f0e6', fg: '#1d2a3a' });
  K.lamp(-85.4, Y + 2.7, z0 - 0.45, 0.12, '#ffe2b0', Y, [0, -1]); K.cov(x0, z0, x1, z1, false);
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
  for (let x = -69; x < -57; x += 2.4) for (const z of [pz0 - 0.12, pz1 + 0.12]) { const s = z < 88 ? 1 : -1, c = Math.round(x) % 3 ? '#2f4a63' : '#5a6468', B = K.b('solid'); B.cyl(x, PY - 0.42, z + s * 0.06, 0.25, 0.86, c, { seg: 16, axis: 'x' }); for (const u of [0.02, 0.28, 0.55, 0.81]) B.cyl(x + u, PY - 0.42, z + s * 0.06, 0.262, 0.03, '#26394b', { seg: 16, axis: 'x' }); for (const u of [0.18, 0.68]) St.bar([x + u, PY - 0.02, z - s * 0.02], [x + u, PY - 0.4, z - s * 0.21], 0.02, '#6a5a48', 0.05); }
  K.rail([[-76.5, Y, pz1], [-71.4, Y, pz1]], { color: RAILC }); K.rail([[-69.9, PY, pz1], [-58, PY, pz1]], { color: RAILC, h: 0.95, rails: [0.95, 0.5] });
  for (const [x, z] of [[-55.9, 85], [-55.9, 92.2], [-60, pz0 + 0.2]]) { St.cyl(x, PY, z, 0.09, 0.4, DARK, { seg: 6 }); }
  // a moored skiff at the head
  { const bx = -54.55, bz = 84.7; boat(K, bx, LAKE - 0.09, bz, 0.05, 'skiff'); St.tube([[bx - 0.6, LAKE + 0.32, bz + 1.2], [bx - 0.95, LAKE + 0.24, bz + 0.8], [-55.9, PY + 0.3, 85]], 0.015, '#c9c2a0', 4); }
  for (const [x, z, y] of [[-71.6, 87.6, Y - 0.6], [-57.9, 92.42, LAKE + 0.3]]) { St.bar([x, y, z], [x, y + 1.75, z], 0.07, '#c9cdc6'); St.box(x - 0.3, y + 1.62, z - 0.03, x + 0.3, y + 1.8, z + 0.02, '#b02a1e'); }
  K.sign('灰沢湖 桟橋', -76.4, Y + 1.5, pz0 - 0.1, 'n', 1.2, 0.36, { bg: '#f2f0e6', fg: '#1d2a3a', sub: '関係者以外使用禁止' }); St.bar([-76.4, Y, pz0 - 0.1], [-76.4, Y + 1.8, pz0 - 0.1], 0.06, RAILC);
  w.lootAt('crate', -59.5, PY, 88.2, 0.2); w.lootAt('jacket', -77.37, Y, 88.74, 0); w.lootAt('toolbox', -79.4, Y, 77.2);
  w.C(-77.5, Y, 79, 1.4, 0.9, 1.4, 'wood'); K.cov(-78.2, 78.3, -76.8, 79.7, true); K.streetLamp(-78.6, Y, 86.6, 1, 0);
  // debris boom (網場): a string of weathered orange floats sagging towards the dam, driftwood caught behind it
  { const So = K.b('solid'), L = 74, P = (t) => [lerp(-66, 63, t), LAKE + 0.03, lerp(98, 86, t) - 27 * 4 * t * (1 - t)], Rn = mulberry32(515); let prev = null;
    for (let i = 0; i <= L; i++) { const p = P(i / L), wet = groundY(p[0], p[2]) < LAKE - 0.25 && !(p[0] > -58.8 && p[0] < -54.9); if (prev && wet) { const ux = p[0] - prev[0], uz = p[2] - prev[2], l = Math.hypot(ux, uz), q = (k) => [prev[0] + ux * k, LAKE + 0.03 + Math.sin(i * 1.7 + k) * 0.015, prev[2] + uz * k]; { const c = Rn() < 0.12 ? '#8a6a52' : Rn() < 0.5 ? '#c25f1f' : '#a9521e'; So.tube([q(0.19), q(0.69)], 0.17, c, 12); for (const [f, g] of [[0.19, -1], [0.69, 1]]) { const ring = (o, r) => { const m = q(f + (g * o) / l), v = []; for (let k = 0; k < 12; k++) { const an = (k / 12) * PI * 2; v.push([m[0] - (uz / l) * Math.cos(an) * r, m[1] + Math.sin(an) * r, m[2] + (ux / l) * Math.cos(an) * r]); } return v; }, A = ring(0, 0.17), B2 = ring(0.045, 0.15), C2 = ring(0.075, 0.09), E2 = ring(0.08, 0.001); for (const [p0, p1] of [[A, B2], [B2, C2], [C2, E2]]) for (let k = 0; k < 12; k++) { const n = (k + 1) % 12; if (g > 0) So.quad(p0[k], p0[n], p1[n], p1[k], c); else So.quad(p0[n], p0[k], p1[k], p1[n], c); } } } So.tube([q(0), q(0.16)], 0.025, '#23211d', 4); So.tube([q(0.72), q(1)], 0.025, '#23211d', 4); void l; } prev = wet ? p : null; }
    for (let i = 0; i < 46; i++) { const p = P(0.08 + Rn() * 0.5), z = p[2] + 0.5 + Rn() * Rn() * 5, x = p[0] + (Rn() - 0.5) * 3, a = Rn() * 3.14, l = 0.4 + Rn() * 1.5, r = 0.03 + Rn() * 0.09; if (groundY(x, z) > LAKE - 0.3) continue; K.b('bark').tube([[x - Math.cos(a) * l, LAKE + 0.01, z - Math.sin(a) * l], [x, LAKE + 0.03 + Rn() * 0.03, z + (Rn() - 0.5) * 0.12], [x + Math.cos(a) * l, LAKE + 0.01, z + Math.sin(a) * l]], r, '#8d7f6c', 6); } }
  // level staff on the shore (量水標)
  for (let i = 0; i < 2; i++) { const x = -70.5 - i * 3.2, y = groundY(x, 76); St.box(x - 0.07, y - 0.5, 75.96, x + 0.07, y + 2.2, 76.04, '#e6e6de'); for (let k = 0; k < 8; k++) K.b('solid').box(x - 0.075, y + k * 0.3, 75.95, x + 0.075, y + k * 0.3 + 0.1, 76.05, k % 5 === 0 ? '#b02a1e' : '#1a1a1a'); }

  // ---- the old road on the east shore: below the high-water line, bared by the drawdown
  const R = mulberry32(57), old = ROADS.lakeE.pts;
  // kerb stones (駒止) on the lake side, half of them gone
  for (const p of along(old, 3, -(ROADS.lakeE.w + 0.3), 14, 96)) { if (R() < 0.35) continue; const y = groundY(p[0], p[1]); kerbStone(new At(K, p[0], y, p[1], Math.atan2(p[2], p[3])), R()); w.B(p[0] - 0.25, y - 0.2, p[1] - 0.25, p[0] + 0.25, y + 0.55, p[1] + 0.25, 'concrete', { visible: false, noNav: true }); }
  // leaning utility poles, a bus stop, a drowned house's foundations and its gate posts
  for (const [x, z, lx, lz] of [[76.6, 70, 0.8, 0.3], [76.6, 96, -0.4, 0.9], [77.4, 118, 1.1, -0.2]]) { const y = groundY(x, z); oldPole(K, x, y, z, lx, lz); w.B(x - 0.15, y - 0.5, z - 0.15, x + 0.15, y + 3, z + 0.15, 'wood', { visible: false, noNav: true }); }
  { const x = 81.6, z = 92, y = groundY(x, z); St.bar([x, y - 0.2, z], [x + 0.15, y + 2.3, z], 0.06, '#8a6a4a'); K.sign('灰沢村役場前', x + 0.15, y + 2.0, z, 'w', 0.6, 0.6, { bg: '#b9a98a', fg: '#4a3a2a', sub: '村営バス' }); }
  const ruin = (cx, cz, wd, dp) => { const y = Math.min(groundY(cx - wd / 2, cz - dp / 2), groundY(cx + wd / 2, cz + dp / 2), groundY(cx, cz)); if (y < LAKE - 1.5) return; for (const [a, b, c, d] of [[cx - wd / 2, cz - dp / 2, cx + wd / 2, cz - dp / 2 + 0.3], [cx - wd / 2, cz + dp / 2 - 0.3, cx + wd / 2, cz + dp / 2], [cx - wd / 2, cz - dp / 2, cx - wd / 2 + 0.3, cz + dp / 2], [cx + wd / 2 - 0.3, cz - dp / 2, cx + wd / 2, cz + dp / 2]]) w.B(a, y - 0.6, b, c, y + 0.55 + R() * 0.3, d, 'dm_plaster', { color: '#9d998c' }); K.cov(cx - wd / 2, cz - dp / 2, cx + wd / 2, cz + dp / 2, true); };
  ruin(73.5, 84, 6, 5); ruin(73, 108, 7, 5.4); ruin(74.5, 60.5, 5, 4);
  for (const z of [102.6, 104.4]) { const y = groundY(76.4, z); K.b('plaster').box(76.2, y - 0.3, z - 0.2, 76.6, y + 1.3, z + 0.2, '#a29e91'); K.b('plaster').box(76.15, y + 1.3, z - 0.25, 76.65, y + 1.38, z + 0.25, '#b9b5a8'); K.b('steel').box(76.6, y + 0.95, z - 0.06, 76.615, y + 1.15, z + 0.06, '#3c4340'); for (const v of [0.35, 0.95]) K.b('steel').box(76.36, y + v, z + (z < 103 ? 0.2 : -0.24), 76.44, y + v + 0.05, z + (z < 103 ? 0.24 : -0.2), '#7a4a34'); }
  w.lootAt('crate', 72.4, groundY(72.4, 84) + 0.02, 84, PI / 2); w.lootAt('jacket', 73, groundY(73, 108), 108); w.lootAt('safe', 74.4, groundY(74.4, 60.8) + 0.02, 60.8, PI);
  // dead trees standing in the shallows (both shores)
  const Bk = K.b('bark');
  for (let i = 0; i < 46; i++) {
    const east = i % 2 === 0, z = 50 + R() * 120, x = (east ? 1 : -1) * (58 + R() * 16), y = groundY(x, z);
    if (y > LAKE - 0.3 || y < LAKE - 7) continue;
    const h = LAKE - y + 3 + R() * 5, lx = (R() - 0.5) * 0.8, lz = (R() - 0.5) * 0.8;
    Bk.cyl(x, y - 0.3, z, 0.2 + R() * 0.1, h, '#b0a898', { rTop: 0.05, seg: 6, caps: false }); w.B(x - 0.17, y - 0.3, z - 0.17, x + 0.17, y + h * 0.7, z + 0.17, 'wood', { visible: false, noNav: true });
    for (let k = 0; k < 3; k++) { const an = R() * 6.3, hy = y + h * (0.55 + k * 0.13); Bk.bar([x, hy, z], [x + Math.cos(an) * (1.2 - k * 0.3) + lx, hy + 0.7, z + Math.sin(an) * (1.2 - k * 0.3) + lz], 0.07, '#b0a898'); }
  }
  // the south end: where the road goes under
  { const x = 80.5, z = 124, y = groundY(x, z); barricades(w, K, x - 3.2, y, z, 2, { down: 1 }); barricades(w, K, x + 2.6, y, z, 1);
    K.sign('旧県道 この先水没', x + 3.6, y + 1.6, z + 0.25, 'n', 2.0, 0.5, { bg: '#f2f0e6', fg: '#b02a1e', sub: '渇水期のみ通行可' }); for (const dx of [2.7, 4.5]) St.bar([x + dx, y, z + 0.25], [x + dx, y + 1.9, z + 0.25], 0.06, RAILC); }
}

// ============================================================ nature
const nature = () => {
  const n = createNoise2D(88), n2 = createNoise2D(301);
  const pads = Object.values(PADS);
  const inPad = (x, z, m) => pads.some((p) => x > p[0] - m && x < p[2] + m && z > p[1] - m && z < p[3] + m);
  const blocked = (x, z, m = 1) => {
    if (x < -121 && x > -136 && Math.abs(z - 40) < 8.6) return true;      // tunnel mouth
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
  return { blocked, ground, n, n2 };
};

/** Cedars (positions, collision) and the far forest: before the ground is built, which is painted by the canopy. */
export function plantTrees(w, K) {
  K.region = 'nature';
  const R = mulberry32(4471), { blocked, ground, n, n2 } = nature();
  // ---- the plantation: rows 3.3 m apart, slightly turned out of the axes, thinned a little by noise
  const T = K.inst.cedar, first = T.length, ca = Math.cos(0.21), sa = Math.sin(0.21), P = 3.3;
  for (let gz = -200; gz <= 200; gz += P) for (let gx = -200; gx <= 200; gx += P) {
    const px = gx + (R() - 0.5) * 1.5, pz = gz + (R() - 0.5) * 1.5, u = R(), u2 = R(), u3 = R(), x = px * ca - pz * sa, z = px * sa + pz * ca;
    if (Math.abs(x) > 158 || Math.abs(z) > 158) continue;
    const h = ground(x, z);
    if (u > 0.9 + n(x * 0.02, z * 0.02) * 0.22 || blocked(x, z, 1.0)) continue;
    if (z > DAM.z1 - 2 && h < HWL + 1.0) continue;                                                // reservoir + bare band
    if (h < 2.6 && z < 14) { if (Math.abs(x - riverX(z)) < 15 || u2 < 0.75) continue; }           // valley floor: only a few
    slopeAt(x, z, _s); if (_s.s > 1.3) continue;
    const big = n2(x * 0.03, z * 0.03) * 0.5 + 0.5, ht = lerp(15, 23, big) * (0.88 + u3 * 0.24);
    T.push({ x, y: h - 0.05, z, h: ht, w: 0.92 + u2 * 0.3, yaw: u * 6.283, kind: u3 < 0.5 ? 0 : 1 });
  }
  // a few landmark trees in the open
  for (const [x, z, ht] of [[-109, 26, 17], [-76, 24, 15], [-112, 58, 19], [88, 26.5, 14], [-64, -86, 18], [-106, -50, 16], [-21, -30, 13], [10, -92, 15], [62, -50, 14], [-53, -76, 15], [96, -50, 16], [112, -70, 17]]) T.push({ x, y: ground(x, z) - 0.05, z, h: ht, w: 1.2, yaw: x, kind: 2 });
  // trees on the rim of a clearing (few neighbours, or all of them on one side) kept their branches down to the ground
  const cell = new Map(), key = (x, z) => Math.floor(x / 8) * 1000 + Math.floor(z / 8);
  for (let i = first; i < T.length; i++) { const t = T[i], k = key(t.x, t.z); (cell.get(k) || cell.set(k, []).get(k)).push(t); }
  K.trees = [];
  for (let i = first; i < T.length; i++) {
    const t = T[i]; let c = 0, sx = 0, sz = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of cell.get(key(t.x + a * 8, t.z + b * 8)) || []) { const dx = o.x - t.x, dz = o.z - t.z, d = Math.hypot(dx, dz); if (d > 0.01 && d < 8) { c++; sx += dx / d; sz += dz / d; } }
    if (t.kind < 2 && (c < 7 || Math.hypot(sx, sz) / c > 0.42)) { t.kind = 2; t.h *= 0.82 + ((t.yaw * 7.3) % 1) * 0.24; const q = (t.yaw * 31.7) % 1, near = t.y < 9 || c < 3; if (q < (near ? 0.42 : 0.2)) { t.kind = q < 0.2 && !near ? 4 : (t.yaw * 53.1) % 1 < 0.55 ? 4 : 5; t.h = t.kind === 4 ? 8.5 + ((t.yaw * 11.9) % 1) * 5 : 5.5 + ((t.yaw * 11.9) % 1) * 3.4; t.w = 0.85 + ((t.yaw * 23.3) % 1) * 0.35; } }      // where light comes in, oaks, cherries and maples have seeded themselves
    if (Math.abs(t.x) < HALF + 3 && Math.abs(t.z) < HALF + 3) { const r = 0.13 + t.h * 0.0035, b = w.B(t.x - r, t.y - 1, t.z - r, t.x + r, t.y + 7, t.z + r, 'wood', { visible: false, noNav: true }); void b; K.trees.push(t.x, t.z); }   // nav: DamRuntime.fixNav blocks the cell under each stem
  }
  const trees = T.length;
  // ---- the far forest (impostors only). Trees nobody can see from inside the zone (behind a ridge) are left out.
  const FS = 10, FN = 105, fh = new Float32Array(FN * FN); for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) fh[j * FN + i] = farY((i - 52) * FS, (j - 52) * FS);
  const hAt = (x, z) => { const fx = clamp(x / FS + 52, 0, FN - 1.001), fz = clamp(z / FS + 52, 0, FN - 1.001), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = j * FN + i; return (fh[k] * (1 - a) + fh[k + 1] * a) * (1 - b) + (fh[k + FN] * (1 - a) + fh[k + FN + 1] * a) * b; };
  const EYES = [[0, 44, 40], [-110, 44, 30], [108, 48, -20], [0, 8, -60], [82, 42, 90], [-80, 40, 100], [-92, 24, -114], [-60, 44, 40], [60, 44, 40]];
  const seen = (x, y, z) => EYES.some(([ex, ey, ez]) => { const d = Math.hypot(x - ex, z - ez), n = Math.ceil(d / 12); for (let k = 1; k < n; k++) { const f = k / n; if (hAt(lerp(ex, x, f), lerp(ez, z, f)) > lerp(ey, y, f) + 3) return false; } return true; });
  for (const [g, r0, r1, hs] of [[4.6, 158, 260, 1], [6.4, 260, 480, 1.18]]) for (let gz = -r1; gz <= r1; gz += g) for (let gx = -r1; gx <= r1; gx += g) {
    if (Math.max(Math.abs(gx), Math.abs(gz)) < r0) continue;
    const x = gx + (R() - 0.5) * g * 0.7, z = gz + (R() - 0.5) * g * 0.7, u = R(), u2 = R(), u3 = R();
    if (u > 0.93) continue;
    const h = farY(x, z);
    if (z > 40 && h < HWL + 1) continue;
    if (z < 0 && h < 4 && (Math.abs(x - riverX(z)) < 16 || u2 < 0.8)) continue;
    if (Math.abs(z - 41) < 6 && x < -150) continue; if (roadDist(x, z) < 3) continue;
    // not one plantation: slides and rock faces without trees, cut-over blocks with rows of young cedars, broadleaved woods (bare, grey-brown, broad crowns)
    const Z = wild(x, z); if (Z.bare > 0.5 && u2 < 0.4 + Z.bare * 0.75) continue; const young = Z.cut > 0.5, leaf = !young && Z.leaf > 0.42 + u2 * 0.16;
    let ht = lerp(14, 25, n2(x * 0.03, z * 0.03) * 0.5 + 0.5) * (0.74 + u3 * 0.42 + (u3 > 0.93 ? 0.35 : 0)) * hs; if (young) { if (u > 0.55) continue; ht = 2.6 + u3 * 2.4; } if (leaf) ht *= 0.62;
    if (!seen(x, h + ht, z)) continue;
    K.inst.lod.push({ x, y: h - 0.3, z, h: ht, w: leaf ? 0.95 + u2 * 0.35 : (1 + u2 * 0.4) * hs, yaw: u * 6.7, kind: leaf ? 4 : young ? 2 : u3 < 0.5 ? 0 : 1 });
  }
  w.dmStats = { trees, far: K.inst.lod.length };
}

/** Boulders (after the buildings). */
export function scatterNature(w, K) {
  K.region = 'nature';
  const R = mulberry32(4472), { blocked, ground } = nature();
  // ---- boulders: river bed, hillsides, the bare shore
  const rock = (x, z, k, collide) => { const h = ground(x, z), sx = k * (0.8 + R() * 0.5), sy = k * (0.55 + R() * 0.35), sz = k * (0.8 + R() * 0.5); K.inst.rock.push([x, h + sy * 0.25, z, sx, sy, sz, R() * 6.3]); if (collide && k > 0.9) { w.B(x - sx * 0.62, h - 0.5, z - sz * 0.62, x + sx * 0.62, h + sy * 0.95, z + sz * 0.62, 'concrete', { visible: false }); K.cov(x - sx * 0.62, z - sz * 0.62, x + sx * 0.62, z + sz * 0.62, sy < 1.5); } };
  for (let i = 0; i < 150; i++) { const z = -18 - R() * 150, x = riverX(z) + (R() - 0.5) * 22; if (x > -24 && x < 2.6 && z > -48.5 && z < -39.5) continue; if (x > -6.5 && z < -53 && z > -77) continue; const h = ground(x, z); if (h > RIVER_Y - 0.25) { rock(x, z, 0.35 + R() * R() * 1.5, z > -128); continue; } if (R() < 0.7) continue;
    const k = 0.45 + R() * R() * 0.95, sy = k * (0.7 + R() * 0.3), top = RIVER_Y + 0.05 + R() * 0.3 * k, sx = k * (0.8 + R() * 0.5), sz = k * (0.8 + R() * 0.5); K.inst.rock.push([x, top - sy * 0.6, z, sx, sy, sz, R() * 6.3]); if (z > -128) w.B(x - sx * 0.55, h - 0.3, z - sz * 0.55, x + sx * 0.55, top, z + sz * 0.55, 'concrete', { visible: false }); }      // in the water only those that break the surface
  for (let i = 0; i < 260; i++) { const x = (R() - 0.5) * 300, z = (R() - 0.5) * 300; if (blocked(x, z, 2)) continue; const h = ground(x, z); if (z > DAM.z1 && h < LAKE - 0.5) continue; if (z < DAM.z0 && h < RIVER_Y + 0.1) continue; slopeAt(x, z, _s); if (_s.s < 0.35 && R() < 0.7) continue; rock(x, z, 0.4 + R() * R() * 1.8, Math.abs(x) < HALF && Math.abs(z) < HALF); }
  for (let i = 0; i < 130; i++) { const z = 46 + R() * 110, side = R() < 0.5 ? -1 : 1, x = side * (56 + R() * 30), h = ground(x, z); if (h < LAKE - 1 || h > HWL + 0.6 || blocked(x, z, 1.5)) continue; rock(x, z, 0.3 + R() * 0.9, true); }
  // ---- what forestry leaves behind: old stumps, thinnings left lying across the slope (mossy)
  const clear = (x, z, m) => !(K.trees || []).some((v, i, a) => i % 2 === 0 && Math.abs(v - x) < m && Math.abs(a[i + 1] - z) < m);
  for (let i = 0, n = 0; i < 700 && n < 90; i++) { const x = (R() - 0.5) * 264, z = (R() - 0.5) * 264; if (canopyG(x, z) < 0.45 || blocked(x, z, 1.4) || !clear(x, z, 1.1)) continue; slopeAt(x, z, _s); if (_s.s > 0.95) continue; const h = ground(x, z), k = 0.32 + R() * 0.28, t = 0.22 + R() * 0.2; K.inst.stump.push([x, h + t * 0.7, z, k, t, k * (0.85 + R() * 0.3), R() * 6.3, 0, 0.95]); w.B(x - k * 0.6, h - 0.4, z - k * 0.6, x + k * 0.6, h + t * 1.5, z + k * 0.6, 'wood', { visible: false, noNav: t < 0.3 }); n++; }
  for (let i = 0, n = 0; i < 5000 && n < 40; i++) {
    const x = (R() - 0.5) * 258, z = (R() - 0.5) * 258; if (canopyG(x, z) < 0.5 || blocked(x, z, 3.6)) continue; slopeAt(x, z, _s); if (_s.s > 0.9 || _s.s < 0.12) continue; const L = 1.2 + R() * 1.3, yaw = Math.atan2(-_s.x, -_s.z) + (R() - 0.5) * 0.3, ux = Math.cos(yaw), uz = -Math.sin(yaw), r = 0.17 + R() * 0.1;
    let ok = true; for (let q = -1; q <= 1; q += 0.5) if (!clear(x + ux * L * q, z + uz * L * q, 0.42)) { ok = false; break; } if (!ok) continue; const ya = ground(x - ux * L, z - uz * L), yb = ground(x + ux * L, z + uz * L), h = Math.max(ground(x, z), (ya + yb) / 2); if (Math.abs(ya - yb) > 0.9) continue;
    K.inst.log.push([x, h + r * 0.15, z, L, r, r * 1.05, yaw, 0, 0.9]); for (let q = -0.8; q <= 0.81; q += 0.4) w.C(x + ux * L * q, h - 0.2, z + uz * L * q, 0.5, r * 1.6 + 0.2, 0.5, 'wood', { visible: false, noNav: true }); n++;
  }
  w.dmStats.rocks = K.inst.rock.length; w.dmStats.stumps = K.inst.stump.length; w.dmStats.logs = K.inst.log.length;
}
