// ============================================================
// GREYZONE — 灰沢ダム: the dam itself.
//  • Body: downstream face (stepped collision shell under one smooth, weathered face mesh), crest
//    road with parapets and lamps, upstream face with the drawdown ring.
//  • Spillway: three radial gates between portal piers, ogee + chute with training walls, stilling
//    basin with baffle blocks and an end sill, the hoist deck (y 43) with three rope hoists and the
//    gate control cabin (放流操作盤).
//  • Two towers standing on the downstream face: east = stair well, west = lift (needs station power).
//    Both stop at the crest (36), the upper gallery (20) and the lower gallery (4).
//  • Inspection galleries between the towers (z 32…34), two adits to the toe, the gauge room (red card).
//  • Intake tower in the reservoir with its footbridge.
// ============================================================
import { stencil, plate, staff } from './dam-letters.js';
import { addLockedRoom } from '../doors.js';
import { clamp, lerp } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { dressGallery, dressAdit } from './dam-gallery.js';
import { At, consoleTop } from './dam-items.js';
import { CREST, LAKE, HWL, TOE, GAL_LO, GAL_UP, BED, DAM, SPILL, BASIN, faceY, faceZ, groundY } from './dam-terrain.js';

const PI = Math.PI, pick4 = (R) => Math.floor(R() * 4);
export const TOWER_E = { x0: 29, x1: 37, z0: 30, z1: 36 };     // stair well
export const TOWER_W = { x0: -37, x1: -29, z0: 30, z1: 36 };   // lift
export const GAL = { x0: -29, x1: 29, z0: 32, z1: 34, h: 2.6 };
export const ADIT_X = 20;                                       // adits at x = ±20, from the lower gallery north to the toe
export const DECK = 43;                                         // hoist deck
export const LIFT = { x0: -35.5, x1: -32.5, z0: 31.5, z1: 34.5, stops: [GAL_LO, GAL_UP, CREST] };
export const GAUGE = { x0: -7, z0: 26, x1: 3, z1: 32 };         // 計測室 (red card), north of the lower gallery
export const INTAKE = { x: 48, z: 53.5, r: 3.6 };
const CONC = '#c9c6bc', CONC_D = '#aaa79c', GATE = '#9a5a44', STEEL = '#6f7d78', RAILC = '#8d9491';

/** Steel stair: invisible collision steps + open treads, stringers and handrails. dir = direction it climbs. */
export function steelStair(w, K, x, z, dir, wd, rise, y0, { color = STEEL, rails = true, run = 0.3 } = {}) {
  const steps = Math.ceil(rise / 0.22), sr = rise / steps, B = K.b('steel');
  const dx = dir === 'e' ? 1 : dir === 'w' ? -1 : 0, dz = dir === 's' ? 1 : dir === 'n' ? -1 : 0;
  const prev = w._tag; w._tag = 'stairs';
  for (let i = 0; i < steps; i++) {
    const a0 = i * run, a1 = (i + 1) * run, top = y0 + (i + 1) * sr;
    const bx0 = dx ? x + dx * a0 : x - wd / 2, bx1 = dx ? x + dx * a1 : x + wd / 2, bz0 = dz ? z + dz * a0 : z - wd / 2, bz1 = dz ? z + dz * a1 : z + wd / 2;
    w.B(bx0, top - 0.5, bz0, bx1, top, bz1, 'metal', { visible: false, noNav: true });
    B.box(Math.min(bx0, bx1), top - 0.04, Math.min(bz0, bz1), Math.max(bx0, bx1), top, Math.max(bz0, bz1), color);
  }
  w._tag = prev;
  const L = steps * run, ex = x + dx * L, ez = z + dz * L;
  for (const s of [-1, 1]) {
    const ox = dz ? s * wd / 2 : 0, oz = dx ? s * wd / 2 : 0;
    B.bar([x + ox, y0 - 0.1, z + oz], [ex + ox, y0 + rise - 0.1, ez + oz], 0.06, color, 0.22);
    if (rails) K.rail([[x + ox, y0, z + oz], [ex + ox, y0 + rise, ez + oz]], { step: 1.5, color: RAILC, collide: false });
  }
  return L;
}

/** Wire-rope gate hoist: two grooved drums on one shaft line, split gear case between them, motor with fan and brake behind. (cx, zc) = drum axis. */
function winch(K, cx, y, zc) {
  const S = K.b('steel'), D = K.b('solid'), G = '#5d7a6b', DK = '#3b4240', ROPE = '#4c4a43', Y = '#c8941c', ay = y + 0.98, cyl = (x, yy, z, r, l, c, o = {}) => S.cyl(x, yy, z, r, l, c, { axis: 'x', seg: 22, ...o });
  // bed: channel frame on grout pads, anchor bolts
  for (const z of [zc - 0.85, zc + 1.75]) { S.box(cx - 2.55, y + 0.04, z - 0.09, cx + 2.55, y + 0.09, z + 0.09, DK); S.box(cx - 2.55, y + 0.09, z - 0.02, cx + 2.55, y + 0.24, z + 0.02, DK); S.box(cx - 2.55, y + 0.24, z - 0.09, cx + 2.55, y + 0.29, z + 0.09, DK); for (let q = -2.3; q <= 2.31; q += 0.92) { D.box(cx + q - 0.12, y, z - 0.14, cx + q + 0.12, y + 0.045, z + 0.14, '#8f8c80'); S.cyl(cx + q, y + 0.09, z + 0.065, 0.016, 0.06, '#8d8f88', { seg: 6 }); } }
  for (const q of [-2.35, -0.85, 0.85, 2.35]) S.box(cx + q - 0.07, y + 0.1, zc - 0.85, cx + q + 0.07, y + 0.28, zc + 1.75, DK);
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? cx + 0.95 : cx - 2.2, L = 1.25; cyl(x0, ay, zc, 0.49, L, '#6b6f66'); for (const q of [x0 - 0.05, x0 + L]) cyl(q, ay, zc, 0.64, 0.05, G, { seg: 40 });
    { const xo = s > 0 ? x0 + L + 0.05 : x0 - 0.05, X = (d) => xo + s * d, P = (x, a, r) => [x, ay + Math.sin(a) * r, zc + Math.cos(a) * r], disc = (d, l) => (s > 0 ? xo + d : xo - d - l);      // the outer face: raised rim, ribs, holes, hub, grease
      for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2, b = ((i + 1.04) / 40) * PI * 2; S.bar(P(X(0.014), a, 0.612), P(X(0.014), b, 0.612), 0.052, '#6d8b7b', 0.03); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.3, h = a + PI / 6; S.bar(P(X(0.02), a, 0.16), P(X(0.02), a, 0.59), 0.036, '#64826f', 0.045); const q = P(0, h, 0.41); cyl(disc(0.0, 0.004), q[1], q[2], 0.088, 0.004, '#0e1110', { seg: 18 }); for (let k = 0; k < 18; k++) { const u = (k / 18) * PI * 2, v = ((k + 1.05) / 18) * PI * 2, e = (t) => [X(0.004), q[1] + Math.sin(t) * 0.092, q[2] + Math.cos(t) * 0.092]; S.bar(e(u), e(v), 0.013, '#7c9a88', 0.01); } }
      cyl(disc(0, 0.035), ay, zc, 0.185, 0.035, '#4a5f54', { seg: 28 }); for (let i = 0; i < 8; i++) { const q = P(0, (i / 8) * PI * 2 + 0.2, 0.148); cyl(disc(0.035, 0.018), q[1], q[2], 0.016, 0.018, '#a8aaa0', { seg: 6 }); } cyl(disc(0.035, 0.006), ay, zc, 0.112, 0.006, '#1c1a14', { seg: 20 }); }
    for (let i = 0; i < 15; i++) cyl(x0 + 0.03 + i * 0.081, ay, zc, 0.522, 0.052, i % 5 ? ROPE : '#5a574e', { seg: 18 });                                                  // rope laid in the grooves
    const gx = s > 0 ? x0 - 0.2 : x0 + L + 0.08; cyl(gx, ay, zc, 0.68, 0.1, '#7b7f78', { seg: 26 }); for (let i = 0; i < 30; i++) { const a = (i / 30) * PI * 2; S.bar([gx + 0.0, ay + Math.sin(a) * 0.705, zc + Math.cos(a) * 0.705], [gx + 0.1, ay + Math.sin(a) * 0.705, zc + Math.cos(a) * 0.705], 0.055, '#7b7f78', 0.05); }     // girth gear
    S.box(gx - 0.06, ay + 0.42, zc - 0.5, gx + 0.16, ay + 0.8, zc + 0.5, Y); S.box(gx - 0.06, ay + 0.1, zc + 0.5, gx + 0.16, ay + 0.62, zc + 0.8, Y);                                   // gear guard
    const bx = s > 0 ? x0 + L + 0.06 : x0 - 0.24; S.box(bx, y + 0.28, zc - 0.22, bx + 0.18, ay - 0.02, zc + 0.22, G); cyl(bx - 0.01, ay, zc, 0.19, 0.2, G, { seg: 16 }); cyl(bx - (s < 0 ? 0.05 : -0.18), ay, zc, 0.075, 0.07, '#9a9c94', { seg: 12 });     // pillow block
    for (const q of [0.3, 0.86]) { S.bar([x0 + q, ay, zc - 0.52], [x0 + q, y - 0.4, zc - 0.5], 0.03, ROPE); D.box(x0 + q - 0.12, y + 0.005, zc - 0.68, x0 + q + 0.12, y + 0.012, zc - 0.36, '#070808', 'b'); }
  }
  cyl(cx - 0.95, ay, zc, 0.085, 1.9, '#9a9c94', { seg: 14 });
  // gear case, split at the shaft line; cover bolts, breather, sight glass, name plate
  S.box(cx - 0.52, y + 0.28, zc - 0.42, cx + 0.52, ay, zc + 1.0, G); S.box(cx - 0.6, ay - 0.03, zc - 0.5, cx + 0.6, ay + 0.03, zc + 1.08, DK); S.box(cx - 0.48, ay + 0.03, zc - 0.36, cx + 0.48, ay + 0.42, zc + 0.92, G); cyl(cx - 0.48, ay + 0.42, zc + 0.02, 0.38, 0.96, G); cyl(cx - 0.48, ay + 0.34, zc + 0.6, 0.32, 0.96, G);
  for (const q of [-0.46, -0.15, 0.15, 0.46]) for (const z of [zc - 0.46, zc + 1.04]) S.cyl(cx + q, ay + 0.03, z, 0.022, 0.05, '#a3a59c', { seg: 6 }); S.box(cx - 0.2, ay + 0.78, zc - 0.12, cx + 0.2, ay + 0.83, zc + 0.16, DK); S.cyl(cx, ay + 0.83, zc + 0.02, 0.03, 0.1, '#b8a24a', { seg: 8 }); D.box(cx - 0.3, y + 0.5, zc - 0.432, cx - 0.12, y + 0.62, zc - 0.42, '#d8d2b0');
  // motor (finned), fan cover, terminal box; coupling with the thruster brake
  const mz = zc + 1.32, my = y + 0.72; cyl(cx + 0.55, my, mz, 0.27, 0.95, '#41607a', { seg: 20 }); for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2; S.bar([cx + 0.6, my + Math.sin(a) * 0.29, mz + Math.cos(a) * 0.29], [cx + 1.42, my + Math.sin(a) * 0.29, mz + Math.cos(a) * 0.29], 0.012, '#41607a', 0.05); } cyl(cx + 1.5, my, mz, 0.3, 0.2, '#2f4759', { seg: 20 }); cyl(cx + 1.7, my, mz, 0.2, 0.012, '#0d1012', { seg: 14 }); S.box(cx + 0.85, my + 0.27, mz - 0.13, cx + 1.15, my + 0.45, mz + 0.13, '#41607a'); S.box(cx + 0.62, y + 0.28, mz - 0.24, cx + 1.42, my - 0.22, mz + 0.24, DK);
  cyl(cx - 0.2, my, mz, 0.05, 0.8, '#9a9c94', { seg: 10 }); cyl(cx + 0.16, my, mz, 0.21, 0.13, '#8b3f22', { seg: 18 }); cyl(cx + 0.36, my, mz, 0.13, 0.14, DK, { seg: 14 }); S.box(cx - 0.3, y + 0.28, mz - 0.25, cx - 0.02, my + 0.28, mz + 0.25, G); S.box(cx + 0.14, y + 0.28, mz + 0.22, cx + 0.3, my + 0.34, mz + 0.29, Y); S.box(cx + 0.14, y + 0.28, mz - 0.29, cx + 0.3, my + 0.34, mz - 0.22, Y); S.box(cx + 0.14, my + 0.3, mz - 0.29, cx + 0.3, my + 0.37, mz + 0.29, Y); S.cyl(cx + 0.22, my + 0.37, mz + 0.12, 0.07, 0.3, DK, { seg: 10 });
  S.tube([[cx + 1.0, my + 0.36, mz + 0.13], [cx + 1.0, my + 0.36, mz + 0.42], [cx + 1.0, y + 0.03, mz + 0.42], [cx + 2.4, y + 0.03, mz + 0.42]], 0.022, '#1a1c1b', 6);
}

export function buildDamBody(w, K) {
  K.region = 'dam';
  const R = mulberry32(3611);
  const X = (x0, y0, z0, x1, y1, z1, o = {}) => w.B(x0, y0, z0, x1, y1, z1, 'concrete', { visible: false, ...o });
  const F = K.b('face'), Cn = K.b('conc'), Ms = K.b('mossy'), St = K.b('steel'), So = K.b('solid');
  const mu = (x, v) => [(x + 70) / 140, v];           // macro UV on the face
  const wallMu = (x, depth, H = 12) => [(x + 70) / 140, 1 - 0.235 * clamp(depth / H, 0, 1)];
  /** Vertical wall quad with the generic weathering strip. Points a→b along the top edge (front on the left-hand normal side). */
  const wallQ = (a, b, yTop, yBot, col = CONC, H = 12) => {
    F.quad([a[0], yBot, a[1]], [b[0], yBot, b[1]], [b[0], yTop, b[1]], [a[0], yTop, a[1]], col, null,
      [wallMu(a[0] + a[1], yTop - yBot, H), wallMu(b[0] + b[1], yTop - yBot, H), wallMu(b[0] + b[1], 0), wallMu(a[0] + a[1], 0)]);
  };

  // ============================================================ downstream face
  const sx0 = SPILL.x0 - 1.2, sx1 = SPILL.x1 + 1.2;   // outer faces of the training walls
  for (let i = 0; i < DAM.run; i++) {
    const z0 = DAM.toeZ + i, top = faceY(z0 + 0.5), lo = z0 <= 28 ? Math.min(-3.5, top - 3.2) : top - 3.2;      // solid down to the rock, so nobody can end up in a hollow behind the face
    const ranges = z0 + 0.5 >= TOWER_E.z0 ? [[DAM.x0, TOWER_W.x0], [TOWER_W.x1, sx0], [sx1, TOWER_E.x0], [TOWER_E.x1, DAM.x1]] : [[DAM.x0, sx0], [sx1, DAM.x1]];
    for (const [a, b] of ranges) {
      const ad = top > GAL_LO && lo < GAL_LO + 2.8 ? [-ADIT_X, ADIT_X].filter((c) => c > a && c < b) : []; let c = a;      // the two adits run through here: only what lies above their roof
      for (const q of ad) { X(c, lo, z0, q - 1.2, top, z0 + 1); if (top > GAL_LO + 2.8) X(q - 1.2, GAL_LO + 2.8, z0, q + 1.2, top, z0 + 1); c = q + 1.2; }
      X(c, lo, z0, b, top, z0 + 1);
    }
    const ct = Math.max(BED - 0.4, top - SPILL.drop);
    for (let q = 0; q < 4; q++) { const cq = Math.max(BED - 0.4, faceY(z0 + q * 0.25 + 0.125) - SPILL.drop); X(SPILL.x0, z0 < 25 ? Math.min(-3.5, cq - 3) : cq - 3, z0 + q * 0.25, SPILL.x1, cq, z0 + q * 0.25 + 0.25); }   // chute: quarter-metre steps, so what lands on it lies on the slope one sees
    for (const [a, b] of [[sx0, SPILL.x0], [SPILL.x1, sx1]]) X(a, z0 < 25 ? Math.min(-3.5, ct - 3) : ct - 3, z0, b, top + 1.4, z0 + 1);   // training walls
  }
  for (const q of [-ADIT_X, ADIT_X]) X(q - 1.2, -3.5, 13.3, q + 1.2, GAL_LO - 0.42, 31.5);            // under the adits; beside the gauge room; in front of the galleries
  for (const [a, b, z] of [[sx0, GAUGE.x0 - 0.45, 25], [GAUGE.x1 + 0.45, sx1, 25], [DAM.x0, TOWER_W.x0 - 0.6, 29], [TOWER_W.x1 + 0.6, -ADIT_X - 1.42, 29], [-ADIT_X + 1.42, sx0, 29], [sx1, ADIT_X - 1.42, 29], [ADIT_X + 1.42, TOWER_E.x0 - 0.6, 29], [TOWER_E.x1 + 0.6, DAM.x1, 29]]) X(a, -3.5, z, b, 12, 31.5);
  X(DAM.x0, 20, DAM.z0 - 0.5, DAM.x1, CREST, DAM.z0 + 0.02);            // vertical head of the face (keeps anything from being lifted onto the crest)
  // face mesh (weathering atlas: u along the crest, v up the slope)
  const vTop = 0.72 * (1 - 3 / 45), zT = DAM.z0, yT = DAM.faceTop;      // top 3 m are vertical
  for (const [a, b] of [[DAM.x0 - 4, sx0], [sx1, DAM.x1 + 4]]) {
    const cx = a < 0 ? -ADIT_X : ADIT_X, xs = [a, cx - 1.4, cx + 1.4, b], ys = [0, GAL_LO - 0.03, GAL_LO + 2.9, yT], fz = (y) => DAM.toeZ + (y / yT) * DAM.run, fv = (y) => (y / yT) * vTop;
    for (let i = 0; i < 3; i++) {
      const p = xs[i], q = xs[i + 1];
      for (let j = 0; j < 3; j++) { if (i === 1 && j === 1) continue; const u = ys[j], v = ys[j + 1]; F.quad([q, u, fz(u)], [p, u, fz(u)], [p, v, fz(v)], [q, v, fz(v)], CONC, null, [mu(q, fv(u)), mu(p, fv(u)), mu(p, fv(v)), mu(q, fv(v))]); }
      F.quad([q, yT, zT], [p, yT, zT], [p, CREST, zT], [q, CREST, zT], CONC, null, [mu(q, vTop), mu(p, vTop), mu(p, 0.72), mu(q, 0.72)]);
    }
    F.quad([b, -3, DAM.toeZ], [a, -3, DAM.toeZ], [a, 0, DAM.toeZ], [b, 0, DAM.toeZ], CONC_D);   // toe kerb down into the ground
  }
  // rain marks and seepage on the face: broad curtains from the foot of the crest wall, shorter ones from the lift joints, algae at the toe
  { const ln = DAM.run / DAM.faceTop, N = [0, -1], zAt = (y) => DAM.toeZ + y * ln;
    for (const [a, b] of [[DAM.x0, TOWER_W.x0], [TOWER_W.x1, sx0], [sx1, TOWER_E.x0], [TOWER_E.x1, DAM.x1]]) {
      K.stain(0, [a, DAM.z0], [b, DAM.z0], DAM.faceTop, 15, N, { col: '#191a16', k: 0.62, lean: ln, off: 0.05, gap: 0.12 }); K.stain(2, [a, DAM.z0], [b, DAM.z0], DAM.faceTop, 7, N, { col: '#12130f', k: 0.6, lean: ln, off: 0.07, gap: 0.25 }); K.stain(0, [a, DAM.z0 - 0.012], [b, DAM.z0 - 0.012], CREST, 3, N, { col: '#191a16', k: 0.6, off: 0.03, gap: 0.2 });
    }
    for (let i = 0; i < 26; i++) { const x = DAM.x0 + 4 + R() * 132, y = 6 + R() * 22, wd = 3 + R() * 7; if (x + wd > sx0 - 0.5 && x < sx1 + 0.5) continue; if (y > 25 && ((x + wd > TOWER_W.x0 && x < TOWER_W.x1) || (x + wd > TOWER_E.x0 && x < TOWER_E.x1))) continue; const white = R() < 0.45, w2 = Math.min(wd, DAM.x1 - x), open = y > GAL_LO && y < 13 && Math.abs(Math.abs(x + w2 / 2) - ADIT_X) < w2 / 2 + 1.2, st = (...q) => { if (!open) K.stain(...q); }; st(white ? 0 : 3, [x, zAt(y)], [x + w2, zAt(y)], y, 2 + R() * 4, N, { col: white ? '#c9c5b4' : '#1b1c18', k: white ? 0.5 : 0.7, lean: ln, off: 0.06 }); if (R() < 0.3) { const q = x + w2 * R(); st(7, [q, zAt(y)], [q + 0.6, zAt(y)], y, 3 + R() * 4, N, { col: '#5a2f16', k: 0.6, lean: ln, off: 0.08 }); } }
    for (const [a, b] of [[DAM.x0, -ADIT_X - 1.3], [1.3 - ADIT_X, sx0], [sx1, ADIT_X - 1.3], [ADIT_X + 1.3, DAM.x1]]) for (const kd of [4, 5]) K.stain(kd, [a, DAM.toeZ], [b, DAM.toeZ], 0, kd === 4 ? 4.5 : 2.6, N, { col: kd === 4 ? '#1d2417' : '#11150e', k: 0.75, lean: ln, off: 0.06 }); }
  // ============================================================ spillway: ogee, chute, training walls
  {
    const chY = (z) => Math.max(BED - 0.4, faceY(z) - SPILL.drop);
    // ogee crest (z 40 → 36) and the chute down to the basin floor
    const prof = [[40.2, SPILL.sill - 1.2], [39.4, SPILL.sill - 0.2], [38.6, SPILL.sill], [37.6, SPILL.sill - 0.25], [36.6, SPILL.sill - 0.9], [35.6, chY(35.6)], [10.4, chY(10.4)], [9.2, BED - 0.4]];
    let s = 0; const len = prof.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]) : 0), 0);
    for (let i = 1; i < prof.length; i++) {
      const [za, ya] = prof[i - 1], [zb, yb] = prof[i], l = Math.hypot(zb - za, yb - ya), va = 0.7 * (1 - s / len), vb = 0.7 * (1 - (s + l) / len);
      F.quad([SPILL.x1, yb, zb], [SPILL.x0, yb, zb], [SPILL.x0, ya, za], [SPILL.x1, ya, za], '#b5b3a8', null, [mu(SPILL.x1, vb), mu(SPILL.x0, vb), mu(SPILL.x0, va), mu(SPILL.x1, va)]);
      s += l;
    }
    // training walls (1.2 m thick, top 1.4 m above the face)
    for (const [a, b, inner] of [[sx0, SPILL.x0, SPILL.x0], [SPILL.x1, sx1, SPILL.x1]]) {
      const za = DAM.toeZ - 0.4, zb = 35.6, ta = 1.4, tb = faceY(zb) + 1.4;
      Cn.quad([a, tb, zb], [b, tb, zb], [b, ta, za], [a, ta, za], CONC);                                   // top
      const outer = a === sx0 ? a : b, sgn = a === sx0 ? -1 : 1;
      // inner side (towards the chute) and outer side, with the wall strip
      F.quad([inner, chY(za) - 0.8, za], [inner, chY(zb) - 2.6, zb], [inner, tb, zb], [inner, ta, za], CONC_D, null, [wallMu(za * 3, 4, 4), wallMu(zb * 3, 4, 4), wallMu(zb * 3, 0), wallMu(za * 3, 0)]);
      F.quad([outer, -1.4, za], [outer, faceY(zb) - 1.4, zb], [outer, tb, zb], [outer, ta, za], CONC, null, [wallMu(za * 3 + 9, 1.4, 4), wallMu(zb * 3 + 9, 1.4, 4), wallMu(zb * 3 + 9, 0), wallMu(za * 3 + 9, 0)]);
      Cn.quad([b, BED, za], [a, BED, za], [a, ta, za], [b, ta, za], CONC);                                 // toe end
      void sgn;
    }
  }
  // ============================================================ stilling basin
  {
    const { x0, x1, z0, z1 } = BASIN;
    for (const [a, b] of [[sx0, x0], [x1, sx1]]) { w.B(a, BED - 1, z0, b, TOE, DAM.toeZ, 'dm_mossy', { color: '#b9b7aa' }); }   // side walls
    Ms.box(sx0, BED - 1, z0 - 1.6, sx1, 0.62, z0, '#b0ae9f', 'b'); w.B(sx0, BED - 1, z0 - 1.6, sx1, 0.62, z0, 'concrete', { visible: false, noNav: true });                                                                    // end sill (terrain is raised to 0.6 under it: a crossing)
    for (let r = 0; r < 2; r++) for (let x = x0 + 2 + r * 1.6; x < x1 - 1.5; x += 3.2) w.B(x, BED, 2 - r * 6, x + 1.3, BED + 1.5, 3.4 - r * 6, 'dm_conc', { color: '#9c9a8c' });   // baffle blocks
    for (const [x, yaw] of [[x0, Math.PI / 2], [x1, -Math.PI / 2]]) { staff(K, x, -0.98, -9.2, yaw, 3, 0.2); plate(K, 'eTail', x, 0.92, -8.2, yaw, 1.2, 0.012); plate(K, 'eHigh', x, 1.6, -10.3, yaw, 1.2, -0.02); [-13.4, -4.6, 3.4].forEach((z, i) => stencil(K, (yaw > 0 ? 'L' : 'P') + '-' + (3 - i), x, 0.95, z, yaw, 0.62, { seed: i })); }      // staff gauges, water-level boards and block numbers on the inner faces
    for (const x of [x0 - 0.6, x1 + 0.6]) K.rail([[x, TOE, z0 + 0.1], [x, TOE, DAM.toeZ - 0.6]], { color: RAILC });
    K.sign('放流注意', x1 + 1.22, 1.3, -6, 'e', 1.6, 0.9, { bg: '#e8d83a', fg: '#1a1a1a', sub: 'サイレンが鳴ったら河原から離れること' });
    K.sign('放流注意', x0 - 1.22, 1.3, -6, 'w', 1.6, 0.9, { bg: '#e8d83a', fg: '#1a1a1a', sub: 'サイレンが鳴ったら河原から離れること' });
  }

  // ============================================================ crest: deck, parapets, lamps
  {
    const As = K.b('road'), Mk = K.b('mark'); As.uvs = 0.12; const U = (v, x) => [v, 3.05, x, 1];
    const bays = [[DAM.x0 - 2, SPILL.x0 - 1.2], [SPILL.x0 - 1.2, SPILL.x1 + 1.2], [SPILL.x1 + 1.2, DAM.x1 + 2]];
    for (const [a, b] of bays) {
      As.quad([a, CREST + 0.005, 42.8], [b, CREST + 0.005, 42.8], [b, CREST + 0.005, 37.2], [a, CREST + 0.005, 37.2], '#a4a4a0', null, [U(2.8, a), U(2.8, b), U(-2.8, b), U(-2.8, a)]);
      for (const [z0, z1] of [[36, 37.2], [42.8, 44]]) Cn.quad([a, CREST + 0.12, z1], [b, CREST + 0.12, z1], [b, CREST + 0.12, z0], [a, CREST + 0.12, z0], '#bdbab0');   // sidewalks
      Cn.quad([a, CREST, 37.2], [b, CREST, 37.2], [b, CREST + 0.12, 37.2], [a, CREST + 0.12, 37.2], '#a9a69c');
      Cn.quad([b, CREST, 42.8], [a, CREST, 42.8], [a, CREST + 0.12, 42.8], [b, CREST + 0.12, 42.8], '#a9a69c');
    }
    for (let x = -68; x < 70; x += 6) Mk.quad([x, CREST + 0.012, 40.06], [x + 2.6, CREST + 0.012, 40.06], [x + 2.6, CREST + 0.012, 39.94], [x, CREST + 0.012, 39.94], '#c4c0a8', null, [U(0.06, x), U(0.06, x + 2.6), U(-0.06, x + 2.6), U(-0.06, x)]);   // faded centre line
    X(DAM.x0 - 2, CREST - 0.3, DAM.z0, DAM.x1 + 2, CREST + 0.12, 37.2); X(DAM.x0 - 2, CREST - 0.3, 42.8, DAM.x1 + 2, CREST + 0.12, DAM.z1);
    Cn.box(SPILL.x0, CREST - 1, 36, SPILL.x1, CREST - 0.01, 44, CONC_D, 't');   // bridge deck over the gate bays
    // parapets: 0.85 m concrete + steel top rail, in 10 m panels; gaps at the tower doors, hoist stair and intake bridge
    const gapsN = [[-31.6, -30.2], [29.4, 30.8], [25.9, 27.3]], gapsS = [[INTAKE.x - 0.9, INTAKE.x + 0.9]];
    const parapet = (z0, z1, gaps, face) => {
      let x = DAM.x0;
      const segs = [];
      for (const g of gaps.slice().sort((p, q) => p[0] - q[0])) { segs.push([x, g[0]]); x = g[1]; }
      segs.push([x, DAM.x1]);
      for (const [a, b] of segs) {
        w.B(a, CREST, z0, b, CREST + 0.85, z1, 'dm_mossy', { visible: false });
        w.B(a, CREST + 0.85, z0 + 0.1, b, CREST + 1.12, z1 - 0.1, 'metal', { visible: false, noBullet: true });
        for (let p = a; p < b - 0.01; p += 10) {
          const q = Math.min(b, p + 10), t = 0.86 + R() * 0.2, col = [0.8 * t, 0.79 * t, 0.74 * t];
          Ms.box(p + 0.02, CREST, z0, q - 0.02, CREST + 0.85, z1, col, 'b');
          if (q < b - 0.01) Ms.box(q - 0.03, CREST, z0 + 0.03, q + 0.03, CREST + 0.86, z1 - 0.03, [0.16, 0.155, 0.145], 'b');      // joint filler: no daylight between two panels
          Ms.box(p - 0.02, CREST + 0.85, z0 - 0.04, q + 0.02, CREST + 0.95, z1 + 0.04, [col[0] * 0.92, col[1] * 0.92, col[2] * 0.9], 'b');
        }
        K.rail([[a + 0.1, CREST + 0.95, (z0 + z1) / 2], [b - 0.1, CREST + 0.95, (z0 + z1) / 2]], { h: 0.2, rails: [0.2], step: 2.5, color: RAILC, collide: false });
      }
      void face;
    };
    parapet(36, 36.35, gapsN, 'n'); parapet(43.65, 44, gapsS, 's');
    // street lamps every 20 m (alternating sides)
    let k = 0;
    for (let x = -64; x <= 64; x += 16, k++) {
      if (Math.abs(x) < 17) continue;
      const z = k % 2 ? 43.5 : 36.5, dz = k % 2 ? -1 : 1;
      K.streetLamp(x, CREST + 0.12, z, 0, dz);
    }
    // upstream face: bleached drawdown ring between the water and the high-water mark, dark wet band at the water line
    const ux0 = DAM.x0 - 4, ux1 = DAM.x1 + 4, zU = DAM.z1;
    const band = (y1, y0, col) => F.quad([ux0, y0, zU], [ux1, y0, zU], [ux1, y1, zU], [ux0, y1, zU], col, null, [wallMu(ux0, CREST - y0), wallMu(ux1, CREST - y0), wallMu(ux1, CREST - y1), wallMu(ux0, CREST - y1)]);
    band(CREST, HWL + 0.2, CONC); band(HWL + 0.2, LAKE + 0.5, '#e2dccb'); band(LAKE + 0.5, LAKE - 0.2, '#6d6a5c'); band(LAKE - 0.2, 4, '#4f5548');
    // name plate + water-level gauge board
    K.sign('灰沢ダム', -66, CREST + 1.5, 36.36, 's', 2.6, 0.8, { bg: '#3d3a34', fg: '#d8cfa8', sub: '昭和四十三年十月竣工　堤高 三六・〇米' });
    K.sign('貯水位', -40, CREST + 0.55, 43.64, 'n', 0.9, 0.5, { bg: '#f1eee2', fg: '#1b3a6a', sub: 'EL.431.0  常時満水位 -3.0m' });
    K.sign('立入禁止', 46, CREST + 0.55, 43.64, 'n', 1.0, 0.56, { bg: '#f1eee2', fg: '#1a1a1a', style: 'danger', sub: '取水塔 関係者以外立入禁止' });
  }

  // ============================================================ spillway piers, gates, hoist deck
  {
    const piers = [[SPILL.x0 - 1.2, SPILL.x0], [-6, -4], [4, 6], [SPILL.x1, SPILL.x1 + 1.2]];
    const deckZ0 = 35.4, deckZ1 = 44.6;
    for (const [a, b] of piers) {
      // below the road: pier body from the ogee to the bridge deck, nose towards the reservoir
      F.quad([a, 4, 45.2], [b, 4, 45.2], [b, CREST, 45.2], [a, CREST, 45.2], CONC, null, [wallMu(a, 12), wallMu(b, 12), wallMu(b, 0), wallMu(a, 0)]);
      for (const [x, sgn] of [[a, -1], [b, 1]]) {
        const p = sgn > 0 ? [[x, 33.4], [x, 45.2]] : [[x, 45.2], [x, 33.4]];
        wallQ(p[0], p[1], CREST, SPILL.sill - 3, CONC_D, 8);
      }
      F.quad([b, faceY(33.4) - 2.5, 33.4], [a, faceY(33.4) - 2.5, 33.4], [a, CREST, 33.4], [b, CREST, 33.4], CONC, null, [wallMu(b, 8), wallMu(a, 8), wallMu(a, 0), wallMu(b, 0)]);
      for (const [za, zb] of [[33.4, 35.6], [44.4, 45.2]]) F.quad([a, CREST, zb], [b, CREST, zb], [b, CREST, za], [a, CREST, za], CONC);
      X(a, 20, 33.4, b, CREST, 36); X(a, 20, 44, b, CREST + 0.9, 45.2);
      // above the road: two columns (road passes between them) + cross beam carrying the hoist deck
      for (const [z0, z1] of [[35.4, 37.1], [42.9, 44.6]]) w.B(a, CREST, z0, b, DECK - 0.5, z1, 'dm_conc', { color: CONC });
      w.B(a, DECK - 1.3, 37.1, b, DECK - 0.5, 42.9, 'dm_conc', { color: CONC });
    }
    w.B(SPILL.x0 - 2, DECK - 0.5, deckZ0, SPILL.x1 + 1.8, DECK, deckZ1, 'dm_conc', { color: '#bcb9ae' });   // hoist deck slab
    w.B(13.9, DECK - 0.3, 34.6, 15.9, DECK, deckZ0, 'metal', { color: STEEL });                              // stair landing
    // deck railing
    const dx0 = SPILL.x0 - 2, dx1 = SPILL.x1 + 1.8;
    K.rail([[dx0, DECK, deckZ0 + 0.06], [13.9, DECK, deckZ0 + 0.06]], { color: RAILC });
    K.rail([[13.9, DECK, 34.66], [13.9, DECK, deckZ0 + 0.06]], { color: RAILC }); K.rail([[13.9, DECK, 34.66], [15.9, DECK, 34.66]], { color: RAILC });
    K.rail([[dx1, DECK, deckZ0 + 0.6], [dx1, DECK, deckZ1 - 0.06], [dx0, DECK, deckZ1 - 0.06], [dx0, DECK, deckZ0 + 0.06]], { color: RAILC });
    // radial gates (skin plate = part of a cylinder about the trunnion axis), arms, hoist ropes
    const bayX = [[SPILL.x0, -6], [-4, 4], [6, SPILL.x1]];
    bayX.forEach(([a, b], bi) => {
      const ty = SPILL.sill + 3.2, tz = 34.6, rad = Math.hypot(3.2, 4);           // trunnion pin
      const a0 = Math.atan2(SPILL.sill + (bi === 1 ? 0.35 : 0.05) - ty, 38.6 - tz), a1 = a0 + 0.98, seg = 7;
      for (let i = 0; i < seg; i++) {
        const A = lerp(a0, a1, i / seg), B2 = lerp(a0, a1, (i + 1) / seg);
        const pa = [ty + Math.sin(A) * rad, tz + Math.cos(A) * rad], pb = [ty + Math.sin(B2) * rad, tz + Math.cos(B2) * rad];
        const t = 0.86 + R() * 0.2;
        St.quad([a + 0.06, pa[0], pa[1]], [b - 0.06, pa[0], pa[1]], [b - 0.06, pb[0], pb[1]], [a + 0.06, pb[0], pb[1]], [0.6 * t, 0.33 * t, 0.26 * t]);
        if (i % 2 === 0) St.bar([a + 0.1, pa[0], pa[1] - 0.2], [b - 0.1, pa[0], pa[1] - 0.2], 0.3, '#7a4636');   // horizontal girders (downstream side)
      }
      for (const x of [a + 0.5, b - 0.5]) {
        for (const A of [a0 + 0.12, a0 + 0.8]) St.bar([x, ty, tz], [x, ty + Math.sin(A) * (rad - 0.2), tz + Math.cos(A) * (rad - 0.2)], 0.28, '#7a4636');
        St.cyl(x - 0.3, ty, tz, 0.32, 0.6, '#4a4f4c', { axis: 'x', seg: 8 });
        Cn.box(x - 0.45, ty - 0.9, tz - 0.9, x + 0.45, ty + 0.5, tz - 0.2, CONC_D);
        // hoist rope: along the underside of the deck, over a sheave at its edge, down outside the parapet and back to the gate
        for (const [p, q] of [[[x, DECK - 0.5, 39.4], [x, DECK - 0.5, 44.8]], [[x, DECK - 0.74, 45.04], [x, CREST - 1.6, 45.04]], [[x, CREST - 1.84, 44.8], [x, ty + Math.sin(a1) * rad, tz + Math.cos(a1) * rad]]]) St.bar(p, q, 0.045, '#3a3d3b');
        for (const v of [DECK - 0.74, CREST - 1.6]) { St.cyl(x - 0.045, v, 44.8, 0.24, 0.09, '#5d6561', { axis: 'x', seg: 16 }); for (const s of [-0.09, 0.07]) St.box(x + s, v - 0.1, 44.46, x + s + 0.02, v + 0.34, 44.92, '#8b948f'); }
      }
      // hoist on the deck: drum, gearbox, motor, guard rail
      const cx = (a + b) / 2;
      winch(K, cx, DECK, 39.4);
      w.B(cx - 2.6, DECK, 38.4, cx + 2.6, DECK + 1.7, 41.4, 'metal', { visible: false });
      K.sign(`${bi + 1}号ゲート巻上機`, cx, DECK + 1.2, 38.68, 'n', 1.1, 0.34, { bg: '#e9e6da', fg: '#1b2a3a' });
      // gate bay water on the reservoir side is the lake plane; a stop-log slot shadow on the pier
    });
    // control cabin on the deck (放流操作盤 inside)
    const cx0 = -15.4, cx1 = -11.2, cz0 = 36.0, cz1 = 38.3;
    w.shell(cx0, cz0, cx1, cz1, DECK, 2.5, { t: 0.15, mat: 'paint', floor: false, ops: { s: [{ at: -14.3, w: 0.95, y1: 2.05 }, { at: -12.4, w: 1.2, y0: 1.0, y1: 1.9 }], e: [{ at: 37.1, w: 1.2, y0: 1.0, y1: 1.9 }] }, roofMat: 'metal' });
    w.B(cx0 + 0.3, DECK, cz0 + 0.2, cx0 + 2.3, DECK + 1.05, cz0 + 0.7, 'dm_steel', { surface: 'metal', color: '#6f7a74' });   // gate control desk
    consoleTop(new At(K, cx0 + 1.3, DECK + 1.05, cz0 + 0.45, 0), 2, 0.5, mulberry32(1538));
    K.sign('放流操作盤', cx0 + 1.3, DECK + 1.6, cz0 + 0.09, 's', 1.3, 0.4, { bg: '#b8241c', fg: '#ffffff', sub: '操作前にサイレン吹鳴を確認' });
    K.sign('巻上機室', -14.3, DECK + 2.25, cz1 + 0.09, 's', 0.9, 0.28, { bg: '#e9e6da', fg: '#1b2a3a' });
    w.dmGatePanel = { x: cx0 + 1.3, y: DECK + 1.0, z: cz0 + 0.75 };
    // siren + loudspeaker mast on the cabin roof
    St.cyl(-13.3, DECK + 2.8, 37.1, 0.06, 2.6, '#7a807c', { seg: 6 }); St.cyl(-13.3, DECK + 5.0, 37.1, 0.3, 0.5, '#c9c2a4', { rTop: 0.12, seg: 8, axis: 'z' }); St.cyl(-13.3, DECK + 5.0, 36.6, 0.12, 0.5, '#c9c2a4', { rTop: 0.3, seg: 8, axis: 'z' });
    // external steel stair, crest → deck (cantilevered on the downstream side, east of the spillway)
    w.B(25.8, CREST - 0.2, 34.7, 27.4, CREST, 36.0, 'metal', { color: STEEL });
    const L = steelStair(w, K, 25.8, 35.3, 'w', 1.2, DECK - CREST, CREST, { run: 0.31 });
    void L;
    K.rail([[27.4, CREST, 34.7], [27.4, CREST, 36.0]], { color: RAILC }); K.rail([[25.8, CREST, 34.7], [27.4, CREST, 34.7]], { color: RAILC });
    for (const x of [26.6, 22.5, 18.4]) St.bar([x, CREST - 0.2, 35.3], [x, faceY(33.2), 33.2], 0.12, '#59625d');   // brackets
  }

  // ============================================================ towers
  const tower = (T, lift) => {
    const { x0, x1, z0, z1 } = T, top = CREST + 3.6, t = 0.3;
    const galSide = lift ? 'e' : 'w', doorAt = lift ? -30.9 : 30.1;
    // walls run from the bottom of the shaft to the roof; only the part above the face is ever seen from outside
    for (const [ya, yb] of [[0, GAL_LO], [GAL_LO, GAL_UP], [GAL_UP, CREST], [CREST, top]]) {
      const gal = ya === GAL_LO || ya === GAL_UP ? [{ at: 33, w: 2, y0: 0, y1: 2.4 }] : [];
      w.wall('x', z0 + t / 2, x0, x1, ya, yb - ya, t, 'dm_conc', []);
      w.wall('x', z1 - t / 2, x0, x1, ya, yb - ya, t, 'dm_conc', ya === CREST ? [{ at: doorAt, w: 1.2, y0: 0, y1: 2.1 }, { at: lift ? -34 : 34, w: 1.4, y0: 1.1, y1: 2.2 }] : []);
      w.wall('z', x0 + t / 2, z0 + t, z1 - t, ya, yb - ya, t, 'dm_conc', galSide === 'w' ? gal : []);
      w.wall('z', x1 - t / 2, z0 + t, z1 - t, ya, yb - ya, t, 'dm_conc', galSide === 'e' ? gal : []);
    }
    w.B(x0 - 0.25, top, z0 - 0.25, x1 + 0.25, top + 0.3, z1 + 0.25, 'dm_conc', { color: CONC_D });
    w.B(x0 + t, GAL_LO - 0.4, z0 + t, x1 - t, GAL_LO, z1 - t, 'dm_conc', { color: '#7c7a72' });                                // shaft floor
    (w.rooms ||= []).push({ x0: x0 + t, z0: z0 + t, x1: x1 - t, z1: z1 - t, y0: CREST, h: 3.5 });
    K.sign(lift ? '昇降機室' : '監査廊入口', doorAt, CREST + 2.45, z1 + 0.02, 's', 1.2, 0.34, { bg: '#e9e6da', fg: '#1b2a3a', sub: lift ? 'ELEVATOR' : 'GALLERY ACCESS' });
    // weathering quads over the visible faces (north + sides, above the dam face)
    const yb = faceY(z0) - 0.3;
    F.quad([x1 + 0.01, yb, z0 - 0.01], [x0 - 0.01, yb, z0 - 0.01], [x0 - 0.01, top, z0 - 0.01], [x1 + 0.01, top, z0 - 0.01], CONC, null, [wallMu(x1, 12), wallMu(x0, 12), wallMu(x0, 0), wallMu(x1, 0)]);
    for (const [x, sgn] of [[x0 - 0.01, -1], [x1 + 0.01, 1]]) {
      const A = sgn > 0 ? [x, z0] : [x, z1], B2 = sgn > 0 ? [x, z1] : [x, z0];
      F.quad([A[0], faceY(A[1]) - 0.3, A[1]], [B2[0], faceY(B2[1]) - 0.3, B2[1]], [B2[0], top, B2[1]], [A[0], top, A[1]], CONC, null, [wallMu(A[1] * 4, 10), wallMu(B2[1] * 4, 10), wallMu(B2[1] * 4, 0), wallMu(A[1] * 4, 0)]);
    }
  };
  tower(TOWER_E, false); tower(TOWER_W, true);
  for (const T of [TOWER_E, TOWER_W]) { for (const [a, b, n] of [[[T.x0, T.z0 - 0.02], [T.x1, T.z0 - 0.02], [0, -1]]]) { K.stain(0, a, b, CREST + 3.2, 5, n, { k: 0.7 }); K.stain(2, a, b, CREST + 3.2, 3.2, n, { k: 0.6, off: 0.02, gap: 0.3 }); } }
  // ---- east tower: scissor stairs, 16 flights of 2 m between landings (west landings at 36, 32 … 4; east at 34 … 6)
  {
    const { x0, x1, z0, z1 } = TOWER_E, t = 0.3, lw = 1.5, fx0 = x0 + t + lw, fx1 = x1 - t - lw, nSteps = 11, run = (fx1 - fx0) / nSteps;
    const lanes = [[z0 + t, z0 + t + 1.55], [z1 - t - 1.55, z1 - t]];                    // A (north), B (south)
    w.B(fx0, GAL_LO, lanes[0][1], fx1, CREST + 1.0, lanes[1][0], 'dm_conc', { color: '#aeaba0' }); w.B(fx0 - 0.04, CREST + 0.9, lanes[0][1] - 0.04, fx1 + 0.04, CREST + 1.004, lanes[1][0] + 0.04, 'dm_conc', { color: '#8f8d84' });   // core wall between the lanes
    for (const [z, n] of [[lanes[0][1], -1], [lanes[1][0], 1]]) for (let k = n < 0 ? 0 : 1; k < 16; k += 2) {      // hand rail along the core, a worn edge on every step
      const yT = CREST - 2 * k, e = k % 2 === 0, ya = e ? yT : yT - 2, yb = e ? yT - 2 : yT, P = (u, h, o) => [fx0 + (fx1 - fx0) * u, ya + (yb - ya) * u + h, z + n * o], ln = lanes[k % 2];
      St.tube([P(-0.03, 0.88, 0.02), P(-0.02, 0.9, 0.075), P(1.02, 0.9, 0.075), P(1.03, 0.88, 0.02)], 0.021, '#7f8780', 8); for (let i = 0; i < 4; i++) St.tube([P(0.07 + i * 0.287, 0.885, 0.075), P(0.07 + i * 0.287, 0.84, 0.05), P(0.07 + i * 0.287, 0.84, 0.002)], 0.008, '#6b736d', 5);
      for (let i = 0; i < nSteps; i++) { const y = yT - (i + 1) * (2 / nSteps), x = e ? fx0 + (i + 1) * run : fx1 - (i + 1) * run; St.box(Math.min(x, x + (e ? -0.045 : 0.045)), y - 0.012, ln[0] + 0.04, Math.max(x, x + (e ? 0.004 : -0.004)), y + 0.004, ln[1] - 0.04, i % 5 === 3 ? '#8f8450' : '#9c8c48'); }
    }
    { const xw = x0 + t, xe = x1 - t; St.cyl(xw + 0.16, GAL_LO, z1 - t - 0.17, 0.057, CREST - GAL_LO - 0.3, '#5d7f90', { seg: 12 }); St.cyl(xw + 0.33, GAL_LO, z1 - t - 0.13, 0.03, CREST - GAL_LO - 0.3, '#8a8f88', { seg: 10 }); for (let y = GAL_LO + 1.1; y < CREST - 1; y += 2) { St.box(xw + 0.02, y, z1 - t - 0.25, xw + 0.4, y + 0.045, z1 - t - 0.225, '#6b736d'); St.box(xw + 0.02, y, z1 - t - 0.24, xw + 0.05, y + 0.045, z1 - t, '#6b736d'); } for (let y = GAL_LO + 2.6; y < CREST - 1; y += 4) St.cyl(xw + 0.16, y, z1 - t - 0.17, 0.085, 0.05, '#4d6c7b', { seg: 14 });      // drain and air pipe
      for (const z of [30.62, 30.98]) St.box(xe - 0.06, GAL_LO, z - 0.012, xe - 0.004, CREST + 2.6, z + 0.012, '#8b918b'); for (let y = GAL_LO + 0.3; y < CREST + 2.5; y += 0.4) St.box(xe - 0.052, y, 30.62, xe - 0.03, y + 0.022, 30.98, '#7f857f'); const So = K.b('solid'); [[30.68, 0.017], [30.74, 0.024], [30.81, 0.013], [30.86, 0.02], [30.92, 0.014]].forEach(([z, r], i) => { const L = []; for (let y = GAL_LO; y <= CREST + 2.7; y += 2) L.push([xe - 0.055 - r, y, z + Math.sin(y * 1.7 + i * 2.1) * 0.012]); So.tube(L, r, i === 2 ? '#6b6f6c' : '#1b1e1d', 6); }); }      // cable ladder
    const prev = w._tag; w._tag = 'stairs';
    for (let k = 0; k < 16; k++) {
      const yTop = CREST - 2 * k, east = k % 2 === 0, lane = lanes[k % 2];
      for (let i = 0; i < nSteps; i++) {
        const top = yTop - (i + 1) * (2 / nSteps) + 2 / nSteps, a = east ? fx0 + i * run : fx1 - (i + 1) * run;
        w.B(a, top - 2 / nSteps - 0.35, lane[0], a + run, top - 2 / nSteps, lane[1], 'dm_conc', { color: '#b3b0a5' });
      }
      // landing at the bottom of this flight
      const ly = yTop - 2, lx0 = east ? fx1 : x0 + t, lx1 = east ? x1 - t : fx0;
      if (k < 15) w.B(lx0, ly - 0.25, z0 + t, lx1, ly, z1 - t, 'dm_conc', { color: '#b3b0a5' });
    }
    w.B(x0 + t, CREST - 0.25, z0 + t, fx0, CREST, z1 - t, 'dm_conc', { color: '#b3b0a5' });   // top landing (crest door)
    w.B(fx0, CREST, lanes[1][0], fx0 + 0.08, CREST + 1.1, z1 - t, 'metal', { color: '#8d9491' });   // guard at the open well over lane B
    w._tag = prev;
    for (let y = GAL_LO; y < CREST; y += 4) { const Z = (v) => [x0, z0, x1, z1, v - 3.5, v + 4.5], c = y % 8 ? '#fff0d6' : '#ffe4bf'; K.ilamp(x0 + t + 0.62, y + 2.4, 33, y === GAL_LO ? 6.5 : 3.1, c, Z(y), 0); K.ilamp(x1 - t - 0.62, y + 4.3, 33, 2.6, c, Z(y + 2), 0); K.glow(x1 - t - 0.06, y + 4.2, 32.7, x1 - t - 0.02, y + 4.35, 33.3, c, 1.4); }      // a bulkhead lamp at every landing
    for (let y = GAL_LO; y < CREST; y += 4) K.glow(x0 + t + 0.02, y + 2.2, 32.7, x0 + t + 0.06, y + 2.35, 33.3, y % 8 ? '#fff0d6' : '#ffe4bf', 1.4);
    for (let k = 1; k < 16; k++) { const N = k % 2 === 0, y = CREST - 2 * k + 1.2, z = N ? z0 + t : z1 - t, n = N ? 1 : -1, e = (a, b) => [Math.min(z + n * a, z + n * b), Math.max(z + n * a, z + n * b)], b = e(0, 0.03), g = e(0.03, 0.1); K.ilamp(33, y, z + n * 0.46, 1.9, '#fff1da', [x0, z0, x1, z1, y - 3.2, y + 3.2], 0); St.box(32.8, y - 0.1, b[0], 33.2, y + 0.1, b[1], '#7d837f'); K.glow(32.85, y - 0.06, g[0], 33.15, y + 0.06, g[1], '#ffe0b0', 1.5); }      // and one half way down every flight: it lights the core wall
    for (let k = 0; k < 9; k++) { const y = CREST - 4 * k, gal = y === GAL_UP || y === GAL_LO, col = '#25323b'; if (k) stencil(K, `EL.${395 + y}`, x0 + t, y + 1.66, gal ? 31.14 : 31.5, PI / 2, gal ? 0.25 : 0.38, { seed: k, rot: 0.006 * (k % 3 - 1), col }); if (k < 8 && y > GAL_LO + 2) stencil(K, `EL.${393 + y}`, x1 - t, y - 0.34, 34.4, -PI / 2, 0.36, { seed: k + 3, col }); }      // painted on, like the numbers in the galleries
    for (let y = 8; y <= 32; y += 8) (w.rooms ||= []).push({ x0: x0 + t, z0: z0 + t, x1: x0 + t + lw, z1: z1 - t, y0: y, h: 3.6 });
  }
  // ---- west tower: lift shaft + lobbies (the car itself is run by the map runtime)
  {
    const { x0, x1, z0, z1 } = TOWER_W, t = 0.3;
    for (const y of [GAL_UP, CREST]) w.B(LIFT.x1, y - 0.25, z0 + t, x1 - t, y, z1 - t, 'dm_conc', { color: '#b3b0a5' });   // lobby floors
    w.B(x0 + t, GAL_LO, z0 + t, LIFT.x0 - 0.1, CREST + 3.3, z1 - t, 'dm_conc', { color: CONC_D });                          // machinery side (solid)
    for (const [a, b] of [[z0 + t, LIFT.z0 - 0.1], [LIFT.z1 + 0.1, z1 - t]]) w.B(LIFT.x0 - 0.1, GAL_LO, a, LIFT.x1, CREST + 3.3, b, 'dm_conc', { color: CONC_D });   // shaft side walls
    for (const y of LIFT.stops) {
      w.B(LIFT.x1 - 0.02, y + 2.2, LIFT.z0, LIFT.x1 + 0.12, y + (y === CREST ? 3.3 : 15.7), LIFT.z1, 'dm_conc', { color: CONC_D });    // shaft front above each door
      K.sign('昇降機', LIFT.x1 + 0.14, y + 2.38, 33, 'e', 0.9, 0.24, { bg: '#1d3a2a', fg: '#e8e4d6' });
      K.glow(LIFT.x1 + 0.13, y + 1.25, LIFT.z1 + 0.25, LIFT.x1 + 0.16, y + 1.33, LIFT.z1 + 0.33, '#ff4030', 1.2);
      St.box(LIFT.x1 + 0.02, y + 1.0, LIFT.z1 + 0.15, LIFT.x1 + 0.12, y + 1.5, LIFT.z1 + 0.45, '#4d5652');
    }
    (w.rooms ||= []).push({ x0: LIFT.x1, z0: z0 + t, x1: x1 - t, z1: z1 - t, y0: GAL_UP, h: 3 }, { x0: LIFT.x1, z0: z0 + t, x1: x1 - t, z1: z1 - t, y0: GAL_LO, h: 3 });
  }

  // ============================================================ galleries
  const gallery = (y, name) => {
    const { x0, x1, z0, z1, h } = GAL;
    const n = 12, L = (x1 - x0) / n, open = y === GAL_LO ? [[-ADIT_X - 1, -ADIT_X + 1], [GAUGE.x0 - 0.2, GAUGE.x1 + 0.2], [ADIT_X - 1, ADIT_X + 1]] : [], tone = () => { const t = 0.86 + R() * 0.12; return [0.72 * t, 0.72 * t, 0.69 * t]; };
    // north wall: everything except the exact openings of the adits and the gauge room
    { let c = x0; const seg = (a, b) => { for (let q = a; q < b - 0.01; q += L) w.B(q, y, z0 - 0.4, Math.min(b, q + L), y + h + 0.4, z0, 'dm_gal', { color: tone() }); }; for (const [p, q] of open) { seg(c, p); c = q; } seg(c, x1); }
    for (let i = 0; i < n; i++) {
      const a = x0 + i * L, b = a + L;
      w.B(a, y, z1, b, y + h + 0.4, z1 + 0.4, 'dm_gal', { color: tone() });
      w.B(a, y - 0.4, z0 - 0.4, b, y, z1 + 0.4, 'dm_conc', { visible: false }); w.B(a, y + h, z0, b, y + h + 0.4, z1, 'dm_conc', { visible: false });
    }
    // what one sees (vault, floor with gutter, pipes, lamps, traces of the people who were here): dam-gallery.js
    dressGallery(w, K, y, GAL, open, R);
    for (let x = x0 + 5; x < x1; x += 10) K.sign(`${name} ${Math.round(x - x0)}m`, x, y + 1.62, z0 + 0.02, 's', 0.7, 0.2, { bg: '#e9e6da', fg: '#1b2a3a' });
    K.sign('頭上注意', x0 + 1.2, y + 1.9, z0 + 0.02, 's', 0.6, 0.22, { bg: '#e8d83a', fg: '#1a1a1a' });
  };
  gallery(GAL_UP, '上段監査廊'); gallery(GAL_LO, '下段監査廊');
  w.lootAt('toolbox', -24, GAL_UP, 33.6, PI); w.lootAt('jacket', 10, GAL_UP, 33.7, PI); w.lootAt('crate', 23.9, GAL_UP, 33.42, PI); w.lootAt('medcase', -7.89, GAL_UP, 33.55, PI);
  w.lootAt('toolbox', 26, GAL_LO, 33.6, PI); w.lootAt('crate', -25.1, GAL_LO, 33.42, PI); w.lootAt('jacket', 14, GAL_LO, 33.7, PI);
  // ---- adits: lower gallery → toe portals
  for (const s of [-1, 1]) {
    const cx = s * ADIT_X, zp = 13.2, y = GAL_LO, h = 2.4;
    const gc = [0.64, 0.64, 0.61]; w.B(cx - 1.4, y, zp + 2.6, cx - 1, y + h + 0.4, GAL.z0 - 0.4, 'dm_gal', { color: gc }); w.B(cx + 1, y, zp + 2.6, cx + 1.4, y + h + 0.4, GAL.z0 - 0.4, 'dm_gal', { color: gc });
    w.B(cx - 1.4, y - 0.4, zp, cx + 1.4, y, GAL.z0 - 0.4, 'dm_conc', { color: '#9a988c' }); w.B(cx - 1, y + h, zp + 2.6, cx + 1, y + h + 0.4, GAL.z0 - 0.4, 'dm_gal', { color: gc });      // (the first 2.6 m are the portal frame: two walls in one plane flicker)
    w.B(cx - 1.4, y + 2.15, GAL.z0 - 0.4, cx + 1.4, y + GAL.h + 0.4, GAL.z0, 'dm_gal', { color: gc });   // lintel in the gallery wall
    // portal frame standing proud of the face
    w.B(cx - 1.9, y - 0.4, zp - 1.2, cx - 1, y + 3.2, zp + 2.6, 'dm_conc', { color: CONC }); w.B(cx + 1, y - 0.4, zp - 1.2, cx + 1.9, y + 3.2, zp + 2.6, 'dm_conc', { color: CONC });
    w.B(cx - 1.9, y + 2.4, zp - 1.2, cx + 1.9, y + 3.2, zp + 2.6, 'dm_conc', { color: CONC });
    K.sign('監査廊', cx, y + 2.8, zp - 1.22, 'n', 1.3, 0.4, { bg: '#3d3a34', fg: '#d8cfa8', sub: '下段監査廊 横坑' });
    K.sign('立入禁止', cx + 1.45, y + 1.5, zp - 1.22, 'n', 0.6, 0.6, { bg: '#f1eee2', fg: '#1a1a1a', style: 'danger' });
    dressAdit(w, K, cx, y, zp, GAL.z0 - 0.4, h, R);
    // steps from the portal sill down to the apron
    w.B(cx - 1.6, 1.5, 10, cx + 1.6, y + 0.03, zp + 0.05, 'dm_conc', { color: '#b0ada2' }); for (let i = 0; i < 5; i++) w.B(cx - 1.6, 1.5, 9.6 - i * 0.4, cx + 1.6, y + 0.03 - (i + 1) * 0.335, 10 - i * 0.4, 'dm_conc', { color: '#b0ada2' });
    for (const r of [cx - 1.45, cx + 1.45]) K.rail([[r, y + 0.03, zp - 1.25], [r, y + 0.03, 10], [r, TOE + 0.02, 7.6]], { collide: false, color: RAILC, step: 1.3 });
    { const G = new At(K, cx + 0.955, y + 0.02, 13.98, -PI / 2), g0 = '#5b675f', g1 = '#6f5a48'; for (const u of [-0.47, 0.43]) G.box('steel', u, 0.05, 0, u + 0.04, 2.2, 0.04, g0); for (const v of [0.05, 1.08, 2.16]) G.box('steel', -0.43, v, 0.004, 0.43, v + 0.04, 0.036, g0); for (let i = 1; i < 8; i++) G.tube('steel', [[-0.45 + i * 0.1125, 0.08, 0.02], [-0.45 + i * 0.1125, 2.18, 0.02]], 0.0085, i % 3 ? g0 : g1, 6); G.box('steel', 0.3, 0.98, -0.012, 0.45, 1.2, 0.052, '#4a534d'); for (const v of [0.3, 1.9]) G.tube('steel', [[-0.485, v, 0.02], [-0.485, v + 0.14, 0.02]], 0.022, g1, 8); }      // the bar gate stands open against the wall
  }
  // ---- gauge room (red card): the deepest room of the dam, north of the lower gallery
  addLockedRoom(w, {
    id: 'dm_gauge', name: '計測室', key: 'kc_dm_gauge',
    x0: GAUGE.x0, z0: GAUGE.z0, x1: GAUGE.x1, z1: GAUGE.z1 - 0.2, y0: GAL_LO, h: 2.6, t: 0.4, mat: 'dm_mossy', floor: true,
    door: { side: 's', at: -2, w: 1.2, h: 2.1, color: '#c08a78' },
    loot: [
      { type: 'safe', x: GAUGE.x0 + 0.9, z: GAUGE.z0 + 0.8, rot: PI / 2 }, { type: 'military', x: GAUGE.x1 - 1.2, z: GAUGE.z0 + 0.9 }, { type: 'weaponbox', x: GAUGE.x1 - 1.0, z: GAUGE.z0 + 3.2, rot: -PI / 2 },
      { type: 'computer', x: GAUGE.x0 + 3.2, y: GAL_LO + 0.8, z: GAUGE.z0 + 0.7 }, { type: 'crate', table: 'lk_cache', x: GAUGE.x0 + 1, z: GAUGE.z0 + 3.6 }, { type: 'medcase', table: 'lk_cache', x: GAUGE.x0 + 5.6, z: GAUGE.z0 + 0.7 },
    ],
    props: () => {
      w.B(GAUGE.x0 + 2.2, GAL_LO, GAUGE.z0 + 0.3, GAUGE.x0 + 4.4, GAL_LO + 0.8, GAUGE.z0 + 1.1, 'dm_steel', { surface: 'metal', color: '#6f7a74' });
      St.cyl(GAUGE.x0 + 5, GAL_LO + 0.12, GAUGE.z0 + 2.9, 0.2, 2.6, '#9aa19c', { seg: 20 }); St.cyl(GAUGE.x0 + 5, GAL_LO, GAUGE.z0 + 2.9, 0.34, 0.12, '#6d7672', { seg: 20 }); for (const h of [0.9, 1.8]) St.cyl(GAUGE.x0 + 5, GAL_LO + h, GAUGE.z0 + 2.9, 0.235, 0.05, '#7c8480', { seg: 20 });   // plumb-line casing
      K.finish1(GAUGE.x0 + 0.2, GAUGE.z0 + 0.2, GAUGE.x1 - 0.2, GAUGE.z1 - 0.4, GAL_LO, 2.6, { floor: 'conc', fcol: '#9d9b90', uvs: 0.25, ceil: 'conc', ccol: '#a9a79c' }); K.ilamp(GAUGE.x0 + 3.6, GAL_LO + 2.35, GAUGE.z0 + 2.7, 20, '#ffe8c4', [GAUGE.x0, GAUGE.z0, GAUGE.x1, GAUGE.z1 + 2, GAL_LO - 1, GAL_LO + 4]);
      St.box(-2.66, GAL_LO - 0.02, 31.5, -1.34, GAL_LO + 0.008, 32.04, '#5d625e', 't'); K.sign('プラムライン計測室', -2, GAL_LO + 2.35, GAUGE.z1 - 0.38, 'n', 1.4, 0.26, { bg: '#e9e6da', fg: '#1b2a3a' });
      K.glow(GAUGE.x0 + 3, GAL_LO + 2.5, GAUGE.z0 + 2.6, GAUGE.x0 + 4.2, GAL_LO + 2.56, GAUGE.z0 + 2.8, '#ffe0b0', 1.6);
    },
  });

  // ============================================================ intake tower + footbridge
  {
    const { x, z, r } = INTAKE, top = CREST + 0.3;
    Cn.cyl(x, 6, z, r, top - 6.3, CONC, { seg: 40 });
    St.cyl(x, top - 0.3, z, r + 0.5, 0.3, '#8a8f8c', { seg: 40 });
    w.B(x - r * 0.72, 8, z - r * 0.72, x + r * 0.72, top - 0.3, z + r * 0.72, 'concrete', { visible: false });
    w.B(x - r - 0.3, top - 0.3, z - r - 0.3, x + r + 0.3, top, z + r + 0.3, 'concrete', { visible: false });
    // machine house (gate hoist) on top
    w.shell(x - 2.2, z - 1.6, x + 2.2, z + 2.2, top, 2.7, { t: 0.2, mat: 'dm_conc', floor: false, ops: { n: [{ at: x, w: 1.0, y1: 2.05 }], s: [{ at: x, w: 1.6, y0: 1.0, y1: 1.9 }], e: [{ at: z + 0.3, w: 1.4, y0: 1.0, y1: 1.9 }], w: [{ at: z + 0.3, w: 1.4, y0: 1.0, y1: 1.9 }] }, roofMat: 'dm_conc' });
    w.C(x + 1.1, top, z + 1.2, 1.2, 1.3, 1.0, 'metal', { color: '#6f7a74' }); w.lootAt('toolbox', x - 1.4, top, z + 1.5, PI); w.lootAt('jacket', x + 1.1, top + 1.3, z + 1.2, PI);
    { const zg = DAM.z1 + 0.34, xg = x - 2.1; staff(K, xg, LAKE - 1, zg, 0, 6, 0.34); plate(K, 'eFull', xg - 1.02, HWL + 0.02, zg, 0, 1.4, 0.01); for (const y of [LAKE + 0.4, HWL - 0.6, CREST - 0.4]) for (const d of [-0.12, 0.12]) St.bar([xg + d, y, DAM.z1], [xg + d, y, zg + 0.002], 0.035, STEEL); for (const d of [-1.6, -0.45]) St.bar([xg + d, HWL + 0.02, DAM.z1], [xg + d, HWL + 0.02, zg + 0.002], 0.03, STEEL); } K.sign('取水塔', x, top + 2.4, z - 1.72, 'n', 1.0, 0.3, { bg: '#3d3a34', fg: '#d8cfa8' });
    const ring = []; for (let i = 0; i <= 16; i++) { const a = PI / 2 + 0.3 + (i / 16) * (PI * 2 - 0.6); ring.push([x + Math.cos(a) * (r + 0.4), top, z - Math.sin(a) * (r + 0.4)]); }
    K.rail(ring, { color: RAILC, collide: false, step: 1.5 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; if (Math.sin(a) < -0.85) continue; w.C(x + Math.cos(a) * (r + 0.4), top, z + Math.sin(a) * (r + 0.4), 0.9, 1.1, 0.9, 'metal', { visible: false, noBullet: true, noNav: true }); }
    // drawdown ring on the shaft
    Cn.cyl(x, LAKE - 0.3, z, r + 0.015, HWL - LAKE + 0.3, '#c9c5b6', { seg: 40, caps: false }); So.cyl(x, LAKE - 0.3, z, r + 0.022, 0.62, '#3c3f30', { seg: 40, caps: false });
    { const q = mulberry32(77); for (let y = LAKE + 0.42; y < HWL + 0.05; y += 0.16 + q() * 0.42) So.cyl(x, y, z, r + 0.02, 0.018 + q() * 0.05, ['#8d8a7c', '#a19e90', '#77766a', '#b3b0a2'][q() * 4 | 0], { seg: 40, caps: false }); }
    // footbridge from the crest (steel beams, grating, rails)
    const bz0 = DAM.z1, bz1 = z - r + 0.4;
    w.B(x - 0.8, top - 0.5, bz0, x + 0.8, top - 0.3 + 0.3, bz1, 'metal', { color: '#6a726d' });
    for (const s of [-0.8, 0.8]) { St.bar([x + s, top - 0.75, bz0], [x + s, top - 0.75, bz1], 0.14, STEEL, 0.5); K.rail([[x + s, top, bz0 - 0.3], [x + s, top, bz1]], { color: RAILC }); }
  }
}
