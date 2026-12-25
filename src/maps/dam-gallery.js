// ============================================================
// GREYZONE — 灰沢ダム: the inspection galleries (監査廊) and the adits.
//  Upper gallery (y 20): dry, fluorescent tubes along the crown, held for a while by somebody (sandbags, blanket, lantern).
//  Lower gallery (y 4): wet, orange bulkhead lamps on the wall, lime dripping from the joints; the grouting work against the leaks was
//  never finished (pump, hoses, packers in the wall, bags of cement).
//  Concrete and lamp light are done in the material (patchGallery / galLamps in dam-kit.js). Everything here is drawn only while the camera
//  is inside the dam (regions "vol:…").
// ============================================================
import { At, sandbags, sack, SACKC, cans, phone, mattress } from './dam-items.js';
import { GAL_ON } from './dam-kit.js';
import { boltRing, wheel, dial } from './dam-machines.js';
import { print } from './dam-finish.js';
import { stencil, plate, staff } from './dam-letters.js';
import { mulberry32 } from '../noise.js';

const PI = Math.PI, GREY = '#7d837e', DK = '#3d4441';

/** Grating over the gutter between a and b. */
function grate(S, a, b, y, z0, z1) { S.box(a, y - 0.03, z0, b, y + 0.006, z0 + 0.03, '#6d746f'); S.box(a, y - 0.03, z1 - 0.03, b, y + 0.006, z1, '#6d746f'); for (let x = a + 0.02; x < b; x += 0.055) S.box(x, y - 0.026, z0, x + 0.012, y + 0.004, z1, '#737a75'); }
/** Round pipe along x with a flange at every pour and a strap every `st` metres. */
function pipe(S, x0, x1, y, z, r, c, { st = 2.4, L = 4.8333, wall = 1, foot = false } = {}) {
  S.tube([[x0, y, z], [x1, y, z]], r, c, 14);
  for (let x = x0 + L * 0.5 + 0.7; x < x1; x += L) { for (const d of [-0.028, 0.004]) S.cyl(x + d, y, z, r * 1.55, 0.024, DK, { seg: 16, axis: 'x' }); boltRing(S, x - 0.04, y, z, r * 1.3, 8, { axis: 'x', s: 0.009, h: 0.08, c: '#8f948d' }); }
  for (let x = x0 + 0.4; x < x1; x += st) { const L2 = []; for (let i = 0; i <= 10; i++) { const a = -PI / 2 + (i / 10) * PI; L2.push([x, y + Math.sin(a) * (r + 0.006), z - wall * Math.cos(a) * (r + 0.006)]); } S.tube(L2, 0.009, '#9aa09a', 4); if (foot) S.box(x - 0.06, y - r - 0.13, z - 0.09, x + 0.06, y - r, z + 0.09, '#8f8d82'); else S.box(x - 0.02, y - r - 0.03, Math.min(z, z + wall * 0.1), x + 0.02, y + r + 0.03, Math.max(z, z + wall * 0.1) - 0.004, '#6d746f'); }
}
/** Bulkhead lamp with a wire guard on a wall (frame: z out of the wall). Returns the entry for indoor-lights.js. */
function bulkhead(A, on, R, pow = 0.5, warm = true) {
  A.tube('galst', [[0, 0, 0], [0, 0, 0.035]], 0.12, '#59645d', 28); A.tube('galst', [[0, 0, 0.035], [0, 0, 0.05]], 0.108, '#6a756d', 28); if (!on) A.tube('glass', [[0, 0, 0.05], [0, 0, 0.15]], 0.07, '#5d625c', 12);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI; A.tube('galst', [[Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.05], [Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0.15], [0, 0, 0.185], [-Math.cos(a) * 0.085, -Math.sin(a) * 0.085, 0.15], [-Math.cos(a) * 0.1, -Math.sin(a) * 0.1, 0.05]], 0.0045, '#7f867f', 4); }
  const p = A.p(0, 0, 0.1), q = A.p(0, 0, 0.52); return { out: [q[0] - p[0], q[2] - p[2]], x: p[0], y: p[1], z: p[2], yaw: A.yaw, s: on ? [0.2, 2.3, 0.16] : [0, 0, 0], glow: warm ? '#ffe8cc' : '#eef6ee', col: warm ? '#ffe4c6' : '#e6f0ea', pow: on ? pow : 0, drop: 0.12, decay: 1.45, flk: on && R() < 0.12 };
}

export function dressGallery(w, K, y, G, open, R) {
  const { x0, x1, z0, z1, h } = G, up = y > 12, n = 12, L = (x1 - x0) / n, zc = (z0 + z1) / 2, hw = (z1 - z0) / 2, ys = y + h - 0.82, was = K.region, rg = up ? 'vol:gu' : 'vol:gl', on = up ? GAL_ON.up : GAL_ON.lo;
  (K.vols ||= {})[rg] = up ? [-38, 15, 27.5, 38, 27, 37] : [-38, -2, -3, 38, 12, 37]; K.region = rg;
  const g = K.b('gal'), S = K.b('galst'), So = K.b('galso'), N = (x, h2) => new At(K, x, y + h2, z0, 0), Q = (x, h2) => new At(K, x, y + h2, z1, PI), clear = (x, m, ...L2) => !L2.some((q) => Math.abs(q - x) < m), isOpen = (x, m = 0) => open.some(([p, q]) => x > p - m && x < q + m), inst = up ? [-18, 6, 21] : [-12, 12], lootS = up ? [-24, 10, -8.05] : [26, 14];
  // ---- horseshoe vault with smooth normals, floor with a real gutter
  const SEG = 18, V = (k) => { const q = (k / SEG) * PI, c = Math.cos(q), s = Math.sin(q), l = Math.hypot(s / 0.82, c / hw); return [ys + s * 0.82, zc - c * hw, [0, -(s / 0.82) / l, (c / hw) / l]]; };
  for (let i = 0; i < n; i++) {
    const a = x0 + i * L, b = a + L, t = 0.93 + R() * 0.12, col = [0.72 * t, 0.72 * t, 0.69 * t]; let arc = 0.45;
    for (let k = 0; k < SEG; k++) { const [ya, za, na] = V(k), [yb, zb, nb] = V(k + 1), l = Math.hypot(yb - ya, zb - za) * 0.25, A = [a, ya, za], B = [b, ya, za], C = [b, yb, zb], D = [a, yb, zb], ua = a * 0.25, ub = b * 0.25; g.tri(A, B, C, col, [[ua, arc], [ub, arc], [ub, arc + l]], null, [na, na, nb]); g.tri(A, C, D, col, [[ua, arc], [ub, arc + l], [ua, arc + l]], null, [na, nb, nb]); arc += l; }
    const f = col.map((v) => v * 0.9), U = (x, z, d = 0.003) => [x, y + d, z]; g.quad(U(a, z1), U(b, z1), U(b, z0 + 0.3), U(a, z0 + 0.3), f); g.quad(U(a, z0 + 0.3), U(b, z0 + 0.3), U(b, z0 + 0.3, -0.18), U(a, z0 + 0.3, -0.18), f); g.quad([a, y - 0.18, z0 + 0.3], [b, y - 0.18, z0 + 0.3], [b, y - 0.18, z0 - 0.06], [a, y - 0.18, z0 - 0.06], f.map((v) => v * 0.55)); g.quad([b, y - 0.18, z0 - 0.002], [a, y - 0.18, z0 - 0.002], [a, y, z0 - 0.002], [b, y, z0 - 0.002], f.map((v) => v * 0.6));
    K.b('puddleIn').quad([a, y - 0.09, z0 + 0.3], [b, y - 0.09, z0 + 0.3], [b, y - 0.09, z0], [a, y - 0.09, z0], '#0c110e', [[0, 0], [0, 0], [0, 0], [0, 0]]);
  }
  for (const [p, q] of open) { const c = p < -10 || p > 10 ? [p, q] : [-2.75, -1.25]; grate(S, c[0], c[1], y, z0 - 0.02, z0 + 0.32); }
  for (let i = 0; i < 3; i++) { const x = x0 + 4 + R() * 48; grate(S, x, x + 1, y, z0, z0 + 0.32); }
  // ---- south wall: collecting pipe of the drain holes, service water, cable ladder
  pipe(S, x0, x1, y + 0.33, z1 - 0.17, 0.085, '#7a4f3a', { foot: true }); pipe(S, x0, x1, y + 1.3, z1 - 0.1, 0.034, '#4c7690', { st: 1.6 });
  for (const d of [0.03, 0.31]) S.box(x0, y + 1.72, z1 - d - 0.012, x1, y + 1.79, z1 - d + 0.012, GREY); for (let x = x0 + 0.15; x < x1; x += 0.33) S.box(x - 0.012, y + 1.725, z1 - 0.31, x + 0.012, y + 1.74, z1 - 0.03, GREY); for (let x = x0 + 0.7; x < x1; x += 1.45) { S.box(x - 0.02, y + 1.69, z1 - 0.34, x + 0.02, y + 1.72, z1, DK); S.bar([x, y + 1.7, z1 - 0.32], [x, y + 1.48, z1 - 0.01], 0.022, DK); }
  [[0.07, 0.022, '#1d1e1c'], [0.12, 0.016, '#2a2b28'], [0.165, 0.024, '#191a18'], [0.225, 0.014, '#5a5d58'], [0.265, 0.012, up ? '#8a5a2a' : '#9a3a22']].forEach(([d, r, c], j) => { const P = []; for (let x = x0; x <= x1 + 0.01; x += 0.725) P.push([x, y + 1.755 + r + (Math.round((x - x0) / 0.725) % 2 ? 0 : 0.004) + (R() - 0.5) * 0.01, z1 - d - (R() - 0.5) * 0.012]); if (j === 4) for (let i = 14; i < 17; i++) P[i][1] -= [0.1, 0.17, 0.09][i - 14]; So.tube(P, r, c, 6); });
  // risers from the drain holes: valve with a red lever, pressure dial, number
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * L + (R() - 0.5) * 1.2; if (!clear(x, 0.75, ...inst, ...lootS) || (!up && x > 3.6 && x < 10.4) || (up && x > -13.6 && x < -7.2)) continue; const A = Q(x, 0);
    A.tube('galst', [[0, 0.4, 0.17], [0, 0.98, 0.17], [0, 1.04, 0.12], [0, 1.05, 0]], 0.026, '#8a8f88', 10); A.tube('galst', [[0, 0.62, 0.17], [0, 0.74, 0.17]], 0.043, '#b0964a', 10); A.bar('galst', [0, 0.68, 0.21], [0.13, 0.7, 0.22], 0.012, '#a8321f', 0.026); A.tube('galst', [[0, 0.86, 0.17], [-0.09, 0.86, 0.17], [-0.09, 0.93, 0.17]], 0.012, '#8a8f88', 6); dial(A.sub(-0.09, 0.98, 0.15), 0, 0, 0, 0.05, 'gauge1', 'galst'); A.tube('galst', [[0, 1.05, 0], [0, 1.05, 0.02]], 0.06, '#6d746f', 12);
    A.box('galso', 0.06, 1.0, 0.002, 0.19, 1.07, 0.008, '#e0dcc6'); A.box('galso', 0.085, 1.022, 0.008, 0.165, 1.048, 0.0095, '#24262a');
  }
  // ---- north wall: hand rail, drain spouts into the gutter
  { let c = x0 + 0.3; const seg = (a, b) => { if (b - a < 0.8) return; S.tube([[a, y + 0.93, z0 + 0.1], [b, y + 0.93, z0 + 0.1]], 0.019, up ? '#a98f3a' : '#7d837e', 8); for (let x = a + 0.12; x < b; x += 1.5) { S.tube([[x, y + 0.915, z0 + 0.1], [x, y + 0.86, z0 + 0.06], [x, y + 0.86, z0]], 0.009, DK, 5); S.box(x - 0.03, y + 0.82, z0, x + 0.03, y + 0.9, z0 + 0.006, DK); } }; for (const [p, q] of open) { seg(c, p - 0.15); c = q + 0.15; } seg(c, x1 - 0.3); }
  for (let i = 0; i < n * 2; i++) { const x = x0 + (i + 0.5) * (L / 2) + (R() - 0.5) * 0.9; if (isOpen(x, 0.25)) continue; const A = N(x, 0), hh = 0.3 + R() * 0.35; A.tube('galso', [[0, hh, 0], [0, hh, 0.07], [0, hh - 0.05, 0.11], [0, 0.02, 0.12]], 0.027, '#8d9290', 9); A.tube('galso', [[0, hh, -0.01], [0, hh, 0.012]], 0.045, '#6a6f6c', 10); if (R() < (up ? 0.3 : 0.7)) A.tube('glass', [[0, 0.03, 0.12], [0.004, -0.09, 0.125]], 0.007, '#9fb0ac', 5); }
  // ---- lamps and their conduit
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * L, lit = !!on[i], a = x0 + i * L; let l;
    if (up) { const A = new At(K, x, y, 32.86, 0); for (const s of [-0.24, 0.24]) A.box('galst', s - 0.012, 2.47, -0.012, s + 0.012, 2.6, 0.012, GREY); A.box('galst', -0.34, 2.435, -0.05, 0.34, 2.475, 0.05, '#c6cac0'); for (const s of [-0.335, 0.315]) A.box('galst', s, 2.395, -0.03, s + 0.02, 2.44, 0.03, '#9da29a'); if (!lit) A.tube('galso', [[-0.31, 2.415, 0], [0.31, 2.415, 0]], 0.016, '#aeb2a8', 8); l = { x, y: y + 2.415, z: 32.86, yaw: 0, s: lit ? [1.12, 0.62, 0.058] : [0, 0, 0], glow: '#eef6ea', col: '#eff4e6', pow: lit ? 0.42 : 0, drop: 0.28, decay: 1.45, flk: lit && i === 5 }; }
    else { l = bulkhead(N(x, 1.98), lit, R, 0.56, i % 6 !== 3); }
    (w.rooms ||= []).push({ x0: a, z0, x1: a + L, z1, y0: y, h, lamps: [l] });
  }
  if (up) So.tube([[x0, y + 2.565, 32.72], [x1, y + 2.565, 32.72]], 0.012, '#6d716c', 6); else So.tube([[x0, y + 2.14, z0 + 0.1], [x1, y + 2.14, z0 + 0.1]], 0.012, '#4b4f4b', 6);
  // ---- lime from the joints: small stalactites, blobs under them
  for (let i = 1; i < n; i++) for (let k = 0; k < (up ? 2 : 6); k++) { const x = x0 + i * L + (R() - 0.5) * (up ? 0.06 : 0.35), q = 0.16 + R() * 0.68, a = q * PI, yy = ys + Math.sin(a) * 0.82, z = zc - Math.cos(a) * hw, l = 0.03 + R() * R() * (up ? 0.06 : 0.17); So.cyl(x, yy - l, z, 0.0015, l + 0.01, '#d9d6c6', { seg: 6, rTop: 0.008 + l * 0.07, caps: false }); if (R() < 0.6 && z > z0 + 0.4) So.cyl(x, y + 0.002, z, 0.03 + R() * 0.05, 0.012, '#bdb9a8', { seg: 9, rTop: 0.01 }); }
  // ---- numbers of the pours either side of every joint, the way out, chalk notes of the last crack survey, the boards the pump crew went by
  { const R2 = mulberry32(up ? 611 : 612); for (let i = 1; i < n; i++) { const x = x0 + i * L, v = y + 1.4 + (R2() - 0.5) * 0.05; for (const [s, k] of [[-1, i + 5], [1, i + 6]]) if (!isOpen(x + s * 0.36, 0.3)) stencil(K, String(k), x + s * (k > 9 ? 0.32 : 0.27), v, z0, 0, 0.2, { rot: (R2() - 0.5) * 0.03, seed: i }); }
    const say = (x, ...L2) => { let u = x; for (const [t, w] of L2) { if (t.length > 1) print(K, t, u + w / 2, y + 1.42, z0, 0, w, { off: 0.006, col: '#c9c7bb' }); else stencil(K, t, u + w / 2, y + 1.42, z0, 0, 0.26); u += w + 0.06; } };
    if (up) { say(22.4, ['wStair', 0.56], ['→', 0.2]); print(K, 'cA', -17.3, y + 1.22, z0, 0, 0.42, { off: 0.006, rot: 0.03 }); print(K, 'cC', 3.2, y + 1.3, z0, 0, 0.4, { off: 0.006, rot: -0.05 }); }
    else { say(-23.2, ['wAdit', 0.36], ['wOut', 0.36], ['→', 0.2]); say(21.4, ['←', 0.2], ['wAdit', 0.36], ['wOut', 0.36]); print(K, 'cB', -9.0, y + 1.3, z0, 0, 0.42, { off: 0.006, rot: 0.04 }); print(K, 'cD', 15.6, y + 1.34, z0, 0, 0.42, { off: 0.006, rot: -0.03 }); staff(K, 3.7, y + 0.02, z0, 0, 2, 0.11); plate(K, 'eRun', 4.08, y + 0.2, z0, 0, 0.5, 0.02); plate(K, 'eEvac', 4.09, y + 0.62, z0, 0, 0.5, -0.03); plate(K, 'eFlood', 4.12, y + 0.952, z0, 0, 0.56, 0.012); for (const [p, q] of [[-7.2, -2.74], [-1.26, 3.2]]) g.quad([p, y, z0 + 0.004], [q, y, z0 + 0.004], [q, ys, z0 + 0.004], [p, ys, z0 + 0.004], [0.68, 0.68, 0.65]); } }
  // ---- instruments: cabinets with a glazed door, cable up to the ladder
  for (const x of inst) { const A = Q(x, 0), c = '#8c988e'; w.C(x, y, z1 - 0.3, 0.6, 1.1, 0.4, 'metal', { visible: false }); A.box('galst', -0.3, 0.06, 0.02, 0.3, 1.1, 0.46, c); A.box('galst', -0.28, 0, 0.04, 0.28, 0.06, 0.43, DK); A.box('galst', -0.27, 0.1, 0.46, 0.27, 1.06, 0.475, '#96a298'); A.box('solid', -0.2, 0.62, 0.475, 0.2, 0.98, 0.478, '#141816'); dial(A, -0.09, 0.84, 0.476, 0.07, 'gauge1', 'galst'); dial(A, 0.1, 0.84, 0.476, 0.07, 'chart', 'galst'); for (let i = 0; i < 4; i++) A.box('galso', -0.16 + i * 0.09, 0.66, 0.478, -0.11 + i * 0.09, 0.7, 0.484, '#d8d2b8'); A.box('galst', 0.2, 0.42, 0.475, 0.225, 0.54, 0.5, '#c2c4ba'); A.box('galso', -0.2, 0.4, 0.475, 0.1, 0.5, 0.477, '#e6e2d0'); A.tube('galso', [[0.18, 1.1, 0.2], [0.18, 1.62, 0.2], [0.18, 1.72, 0.14]], 0.018, '#232522', 6); A.shade(0, 0.25, 0.7, 0.5, 0.65); A.glow(0.1, 0.71, 0.478, 0.13, 0.735, 0.486, '#40ff70', 1.3); }
  // ---- what happened here
  if (up) {      // someone slept and kept watch behind these sandbags
    const x = -10.4; { const A = new At(K, x + 1.9, y, 33.46, PI / 2); sandbags(A, 1.05, 5, R); w.B(x + 1.86, y, 32.94, x + 2.26, y + 0.72, 33.98, 'concrete', { visible: false, surface: 'dirt' }); }
    const A = Q(x, 0); { const M = new At(K, x - 0.9, y, 33.62, PI / 2); mattress(M, 0.62, 1.75, R, '#5c6650'); } A.shade(0, 0.4, 1.9, 0.7, 0.55); { const N2 = A.sub(1.35, 0, 0.38, 0.3); N2.cyl('galst', 0, 0, 0, 0.075, 0.05, '#4a5a4a', { seg: 14 }); N2.cyl('galst', 0, 0.19, 0, 0.07, 0.04, '#4a5a4a', { seg: 14, rTop: 0.03 }); for (const s of [-0.06, 0.06]) N2.tube('galst', [[s, 0.05, 0], [s, 0.19, 0]], 0.005, '#8a8f8c', 4); N2.tube('galst', [[-0.06, 0.2, 0], [-0.04, 0.3, 0], [0.04, 0.3, 0], [0.06, 0.2, 0]], 0.004, '#8a8f8c', 4); A.shade(1.35, 0.38, 0.2, 0.2, 0.6); } w.rooms.push({ x0: x - 1, z0, x1: x + 1, z1, y0: y, h, lamps: [{ x: x - 1.35, y: y + 0.12, z: 33.62, s: [0.06, 1.4, 0.06], glow: '#ffb45a', col: '#ff9a48', pow: 0.5, drop: -0.18, decay: 1.5, own: true, flk: false }] }); cans(A, -1.0, 0, 0.3, 6, 0.22, R); A.flat('casings', -1.55, 0, 0.75, 0.7, 0.6); A.flat('casings', -2.6, 0, 0.9, 0.5, 2.1); A.flat('papers', 0.9, 0, 0.85, 0.5, 1); N(x + 3.4, 1.35).print('bullets', 0, 0, 0.004, 0.8); Q(x - 4.5, 1.15).print('bullets', 0, 0, 0.004, 0.7); N(x - 0.4, 1.35).print('tally', 0, 0, 0.004, 0.42);
    const T = N(-14.5, 1.15); T.box('galst', -0.17, 0, 0, 0.17, 0.34, 0.13, '#b8a24a'); T.box('galso', -0.13, 0.04, 0.13, 0.13, 0.3, 0.134, '#22251f'); phone(T, 0, 0.36, 0.09, 0, '#22241f'); T.box('galst', -0.17, 0.34, 0, 0.17, 0.355, 0.2, '#8c7c3a'); K.sign('保安電話', -14.5, y + 1.86, z0 + 0.01, 's', 0.42, 0.13, { bg: '#e8e4d4', fg: '#1d3a2a', off: 0.004 });
  } else {      // grouting against the leaks, left as it was
    const x = 7, A = Q(x, 0); for (let i = 0; i < 9; i++) { const u = -1.9 + i * 0.47, v = i % 2 ? 0.62 : 1.06; A.tube('galst', [[u, v, -0.01], [u, v, 0.1]], 0.016, '#a8aaa0', 8); A.tube('galst', [[u, v, 0.1], [u, v, 0.14]], 0.026, '#b0964a', 6); A.bar('galst', [u, v + 0.02, 0.12], [u + 0.07, v + 0.05, 0.12], 0.008, '#a8321f'); const p = A.p(u, 0, 0); K.stain(2, [p[0] - 0.09, z1 - 0.006], [p[0] + 0.09, z1 - 0.006], y + v + 0.02, 0.55 + R() * 0.4, [0, -1], { col: '#aaa79b', k: 0.75 });
      for (let q = 0; q < 3; q++) { const du = (q - 1) * 0.022 + (R() - 0.5) * 0.014, len = 0.12 + R() * 0.42; A.tube('galso', [[u + du * 0.4, v - 0.01, 0.013], [u + du, v - len * 0.6, 0.007], [u + du * 1.2, v - len, 0.004]], 0.009 + R() * 0.006, q === 1 ? '#b3b0a3' : '#9f9c90', 6); } if (R() < 0.7) { const f = A.p(u, 0, 0.08 + R() * 0.05); K.b('galso').cyl(f[0], f[1], f[2], 0.05 + R() * 0.07, 0.014, '#a3a094', { seg: 9, rTop: 0.03 }); } }
    // pump with hopper on two wheels, hoses, cement
    A.box('galst', -0.42, 0.2, 0.1, 0.42, 0.26, 0.56, '#b5702a'); A.box('galst', -0.4, 0.26, 0.14, 0.02, 0.62, 0.52, '#4f7a58'); A.tube('galst', [[-0.19, 0.44, 0.52], [-0.19, 0.44, 0.6]], 0.13, DK, 14); { const p = A.p(0.22, 0.3, 0.33); K.b('galst').cyl(p[0], p[1], p[2], 0.09, 0.42, '#b9bcb2', { seg: 16, rTop: 0.24 }); K.b('galso').cyl(p[0], p[1] + 0.37, p[2], 0.2, 0.01, '#8f8d82', { seg: 14 }); } for (const u of [-0.3, 0.3]) A.tube('galso', [[u, 0.1, 0.05], [u, 0.1, 0.61]], 0.1, '#161715', 14); w.B(x - 0.46, y, z1 - 0.62, x + 0.46, y + 0.7, z1, 'metal', { visible: false }); A.shade(0, 0.34, 1.0, 0.6, 0.7);
    const coil = []; for (let i = 0; i <= 44; i++) { const a = i * 0.42; coil.push([-1.15 + Math.cos(a) * (0.24 + i * 0.001), 0.03 + (i / 44) * 0.1, 0.36 + Math.sin(a) * 0.2]); } A.tube('galso', coil, 0.021, '#1c1d1b', 6); A.tube('galso', [[-0.42, 0.42, 0.33], [-0.62, 0.3, 0.38], [-0.9, 0.06, 0.4], [-1.15, 0.12, 0.56]], 0.021, '#1c1d1b', 6); A.tube('galso', [[-1.38, 0.1, 0.36], [-1.6, 0.05, 0.3], [-1.72, 0.3, 0.16], [-1.66, 0.62, 0.15], [-1.43, 0.63, 0.15]], 0.018, '#7a2a1c', 6);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) { const p = A.p(1.1 + i * 0.5 + r * 0.25, r * 0.13, 0.33); sack(K, ...p, 0.56, 0.16, 0.38, A.yaw + (R() - 0.5) * 0.2, i === 1 ? '#b9ad8c' : SACKC[i % 5], R); } w.B(x - 2.5, y, z1 - 0.55, x - 0.85, y + 0.36, z1, 'concrete', { visible: false, surface: 'dirt' }); A.shade(1.6, 0.33, 1.6, 0.5, 0.7);
    A.cyl('galst', 0.72, 0, 0.42, 0.13, 0.27, '#8f958c', { seg: 16, rTop: 0.16 }); A.cyl('galso', 0.72, 0.2, 0.42, 0.14, 0.01, '#a19e92', { seg: 14 }); A.shade(0.72, 0.42, 0.34, 0.34, 0.6); K.sign('止水グラウト工 施工中', x, y + 1.5, z1 - 0.01, 'n', 0.9, 0.2, { bg: '#e8d83a', fg: '#1a1a1a', off: 0.004 });
    { const v = Q(-4.6, 0); wheel(v, 0, 0.98, 0.3, 0.19, '#a8321f', { m: 'galst' }); v.tube('galst', [[0, 0.98, 0], [0, 0.98, 0.3]], 0.03, '#8d9189', 8); v.tube('galst', [[0, 0.33, 0.17], [0, 0.98, 0.17], [0, 1.5, 0.17]], 0.06, '#7a4f3a', 12); v.tube('galst', [[0, 0.86, 0.17], [0, 1.1, 0.17]], 0.1, '#55615a', 14); for (const q of [0.84, 1.1]) v.tube('galst', [[0, q, 0.17], [0, q + 0.03, 0.17]], 0.125, DK, 14); v.tube('galst', [[0, 1.5, 0.17], [0, 1.5, 0]], 0.06, '#7a4f3a', 12); }
  }
  K.region = was;
}

/** Adit from the lower gallery to its portal: lamps on the east wall, drain along the west one. (cx = its middle, zp = portal) */
export function dressAdit(w, K, cx, y, zp, z1, h, R) {
  const was = K.region; K.region = 'vol:gl'; const g = K.b('gal'), S = K.b('galst'), So = K.b('galso'), col = [0.66, 0.66, 0.63], L = [];
  g.quad([cx - 1, y + 0.003, z1 + 0.4], [cx + 1, y + 0.003, z1 + 0.4], [cx + 1, y + 0.003, zp], [cx - 1, y + 0.003, zp], col);
  { const e = z1 + 0.4, YL = '#8c7a3c'; for (const s of [-1, 1]) { const a = cx + s; S.box(Math.min(a, a - s * 0.007), y + 0.004, e - 0.07, Math.max(a, a - s * 0.007), y + 2.15, e + 0.007, YL); S.box(Math.min(a, a + s * 0.07), y + 0.004, e, Math.max(a, a + s * 0.07), y + 2.22, e + 0.007, YL); } S.box(cx - 1, y + 2.15, e, cx + 1, y + 2.22, e + 0.007, YL); S.box(cx - 1, y + 2.143, e - 0.07, cx + 1, y + 2.15, e + 0.007, YL); }
  // haunches: the roof is not a flat lid
  for (const s of [-1, 1]) { const a = [cx + s, y + h - 0.42, zp + 2.6], b = [cx + s, y + h - 0.42, z1], c = [cx + s * 0.56, y + h - 0.004, z1], d = [cx + s * 0.56, y + h - 0.004, zp + 2.6]; if (s < 0) g.quad(b, a, d, c, col); else g.quad(a, b, c, d, col); }
  for (let z = zp + 3.4; z < z1 - 0.6; z += 4.6) { const lit = !(cx > 0 && z > 24 && z < 27); L.push(bulkhead(new At(K, cx + 1, y + 1.86, z, -PI / 2), lit, R, 0.3, z > zp + 13)); }
  So.tube([[cx + 0.95, y + 1.98, zp + 2.7], [cx + 0.95, y + 1.98, z1]], 0.011, '#4b4f4b', 6);
  S.tube([[cx - 0.86, y + 0.3, zp], [cx - 0.86, y + 0.3, z1 + 0.3]], 0.08, '#7a4f3a', 14); for (let z = zp + 1.4; z < z1; z += 2.4) { S.box(cx - 0.99, y + 0.05, z - 0.05, cx - 0.77, y + 0.22, z + 0.05, '#8f8d82'); S.box(cx - 0.97, y + 0.3, z - 0.02, cx - 0.76, y + 0.392, z + 0.02, '#8c928b'); } for (const z of [zp + 5, zp + 12]) { S.cyl(cx - 0.86, y + 0.3, z, 0.125, 0.06, DK, { seg: 16, axis: 'z' }); boltRing(S, cx - 0.86, y + 0.3, z - 0.02, 0.105, 8, { axis: 'z', s: 0.009, h: 0.1 }); }
  { const q = (t, z, w) => print(K, t, cx - 1, y + 1.5, z, PI / 2, w, { off: 0.006, col: '#c9c7bb' }); q('wAdit', zp + 6.24, 0.56); stencil(K, cx < 0 ? '1' : '2', cx - 1, y + 1.5, zp + 5.8, PI / 2, 0.22); q('wOut', z1 - 3.14, 0.56); stencil(K, '→', cx - 1, y + 1.5, z1 - 3.66, PI / 2, 0.29); plate(K, 'eFlood', cx - 1, y + 0.952, zp + 9.1, PI / 2, 0.62, -0.015); }
  K.b('puddleIn').quad([cx - 0.985, y + 0.008, z1], [cx - 0.72, y + 0.008, z1], [cx - 0.72, y + 0.008, zp + 0.2], [cx - 0.985, y + 0.008, zp + 0.2], '#0b0f0c', [[0, 0], [0, 0], [0, 0], [0, 0]]); So.box(cx - 0.725, y + 0.002, zp + 0.2, cx - 0.7, y + 0.02, z1, '#5c5a50', 'b');      // drain along the wall, its kerb
  for (const [a, b] of [[zp + 4, zp + 13]]) (w.rooms ||= []).push({ x0: cx - 1, z0: a, x1: cx + 1, z1: b, y0: y, h, lamps: L });
  K.region = was;
}
