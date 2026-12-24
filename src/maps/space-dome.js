// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: the second living dome, left while it was being printed (round (0, 97)), and the blast walls of the landing pads.
// How such walls are made: two thin shells with a zigzag web between them, filled with loose soil, laid in lifts of 40 cm; the ends of a
// sector are stepped back so that the next one can be tied in; steel portals stand in the openings. (NASA 3D-Printed Habitat Challenge, Mars Dune Alpha.)
// ============================================================
import { clamp, lerp } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { groundH as gy, BERM, bermTop } from './space-terrain.js';
import { stairs } from './space-base.js';
import { tank, bags } from './space-shell.js';
import { numeral } from './space-hgr.js';
import { bolt } from './space-craft.js';
import { bend } from './space-pipe.js';
import { container } from './space-yard.js';
import { barrier } from './space-gate.js';
import { cone, hazard } from './space-front.js';

const PI = Math.PI, HID = { visible: false }, NONAV = { visible: false, noNav: true }, ORANGE = '#c8601c', YEL = '#d9a21c', ST = '#5d646a', GR = '#8b9197', RAWC = '#f0eee8', SOIL = [0.30, 0.292, 0.275];
const solid = (w, x, y0, z, yaw, lx, h, lz, mat = 'metal') => { const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), a = lx * c + lz * s, b = lx * s + lz * c; w.B(x - a / 2, y0, z - b / 2, x + a / 2, y0 + h, z + b / 2, mat, HID); };

export const SITE = { x: 0, z: 97, r: 14, h: 11.4 };
const { x: CX, z: CZ, r: R, h: HT } = SITE, T = 0.62, SH = 0.13, CO = 28, HC = HT / CO, NS = 144, DA = PI * 2 / NS;
// sectors: direction, half width (rad), finished lifts. The ends step down one lift every 0.62 m.
const LIFTS = [[-0.85, 0.50, 23], [-1.85, 0.42, 18], [-2.85, 0.42, 13], [0.16, 0.34, 19], [0.98, 0.34, 11], [1.80, 0.40, 5], [2.55, 0.30, 4]], GATE = [4, 9];      // portal: segments either side of north and south, lifts
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), P = (a, r, y) => [CX + Math.sin(a) * r, y, CZ - Math.cos(a) * r];
const liftsAt = (a) => { let n = 4; for (const [c, h, m] of LIFTS) n = Math.max(n, m - Math.max(0, Math.ceil((Math.abs(wrap(a - c)) - h) * R / 0.62 - 0.01))); return n; };
const rad = (y) => R * Math.sqrt(Math.max(0, 1 - (y / HT) ** 2)), slope = (y) => { const a = rad(y) / (R * R), b = y / (HT * HT), l = Math.hypot(a, b); return [a / l, b / l]; }, lean = (y) => -Math.atan2(slope(y)[1], slope(y)[0]);
/** Something fixed to the wall: local +z = out of the shell (inside: into the room), upright along the curve. */
const onWall = (K, a, y, out, fn, inside = false) => { const r = rad(y) + (inside ? -T - out : out), p = P(a, r, y); K.at(p[0], p[1], p[2], inside ? -a : PI - a, fn, inside ? -lean(y) : lean(y)); };

export function printedDome(w, K) {
  const g = mulberry32(97), L = Array.from({ length: NS }, (_, k) => liftsAt((k + 0.5) * DA)), gate = (k, c) => c < GATE[1] && [0, NS / 2].some((m) => { const d = ((k - m + NS * 1.5) % NS) - NS / 2; return d >= -GATE[0] && d < GATE[0]; });
  const S = [0]; for (let c = 1; c <= CO; c++) S.push(S[c - 1] + Math.hypot(HC, rad(c * HC) - rad((c - 1) * HC)));
  const tone = Array.from({ length: CO + 1 }, () => 0.93 + g() * 0.09), batch = (k) => { const a = (k + 0.5) * DA; let b = 0, m = -1; LIFTS.forEach(([c, h, n], i) => { const q = n - Math.max(0, Math.abs(wrap(a - c)) - h) * R / 0.62; if (q > m) { m = q; b = i; } }); return [1.0, 0.94, 1.03, 0.97, 1.05, 0.95, 1.02][b]; };
  const wob = Array.from({ length: CO + 1 }, () => (g() - 0.5) * 0.022), rr = (a, c) => rad(c * HC) + (c ? wob[c] + 0.012 * Math.sin(a * 23 + c * 0.7) : 0), n3 = (a, y, s) => { const [q, b] = slope(y); return [Math.sin(a) * q * s, b * s, -Math.cos(a) * q * s]; };
  const shade = (k, c) => { const y = c * HC, d = clamp((1.1 - y) / 1.1, 0, 1), top = clamp(1 - (L[k] - c) / 3, 0, 1), t = tone[Math.min(CO, c)] * batch(k) * (1 - 0.14 * top); return [t * lerp(1, 0.90, d), t * lerp(0.995, 0.88, d), t * lerp(0.98, 0.84, d)]; };
  for (let k = 0; k < NS; k++) {
    const a = k * DA, b = a + DA, lo = L[k], up = lo * HC, U = (q) => q * R / 3, V = (c) => S[c] / 3;
    for (let c = 0; c < lo; c++) { if (gate(k, c)) continue; const y0 = c ? c * HC : -0.3, y1 = (c + 1) * HC, col = shade(k, c), v0 = c ? V(c) : -0.1, v1 = V(c + 1);
      K.quad('printed', P(b, rr(b, c), y0), P(a, rr(a, c), y0), P(a, rr(a, c + 1), y1), P(b, rr(b, c + 1), y1), col, [[-U(b), v0], [-U(a), v0], [-U(a), v1], [-U(b), v1]], [n3(b, y0, 1), n3(a, y0, 1), n3(a, y1, 1), n3(b, y1, 1)]);
      K.quad('printed', P(a, rr(a, c) - T, y0), P(b, rr(b, c) - T, y0), P(b, rr(b, c + 1) - T, y1), P(a, rr(a, c + 1) - T, y1), col, [[U(a) + 0.4, v0], [U(b) + 0.4, v0], [U(b) + 0.4, v1], [U(a) + 0.4, v1]], [n3(a, y0, -1), n3(b, y0, -1), n3(b, y1, -1), n3(a, y1, -1)]); }
    // open top: two shells, the zigzag web, loose soil a hand's breadth below
    const ra = rr(a, lo), rb = rr(b, lo), f = shade(k, lo - 1), strip = (oa, ob, y, m, col) => K.quad(m, P(b, rb - oa, y), P(a, ra - oa, y), P(a, ra - ob, y), P(b, rb - ob, y), col, null, [0, 1, 0]); strip(0, SH, up, 'printed', f); strip(T - SH, T, up, 'printed', f); strip(SH, T - SH, up - 0.11, 'pad', SOIL);
    K.quad('printed', P(b, rb - SH, up - 0.12), P(a, ra - SH, up - 0.12), P(a, ra - SH, up), P(b, rb - SH, up), f, null, n3((a + b) / 2, 0, -1)); K.quad('printed', P(a, ra - T + SH, up - 0.12), P(b, rb - T + SH, up - 0.12), P(b, rb - T + SH, up), P(a, ra - T + SH, up), f, null, n3((a + b) / 2, 0, 1));
    { const m = (a + b) / 2, rm = (ra + rb) / 2; K.bar('printed', P(a, ra - SH + 0.03, up - 0.055), P(m, rm - T + SH - 0.03, up - 0.055), 0.10, f, 0.10); K.bar('printed', P(m, rm - T + SH - 0.03, up - 0.055), P(b, rb - SH + 0.03, up - 0.055), 0.10, f, 0.10); if (k % 3 === 1) { const p = P(m, rm - T + SH * 0.5, up - 0.1), h = 0.30 + 0.12 * ((k * 7) % 5) / 5; K.cyl('dark', p[0], p[1], p[2], 0.011, h, { col: '#4a3a26', seg: 6 }); } }
    // stepped ends
    for (const [q, s, n] of [[a, -1, (k + NS - 1) % NS], [b, 1, (k + 1) % NS]]) for (let c = L[n]; c < lo; c++) { const y0 = c * HC, y1 = y0 + HC, r0 = rr(q, c), r1 = rr(q, c + 1), e = (o0, o1, m, col, back = 0) => { const A = q - s * back / R, F = [P(A, r0 - o1, y0 - 0.02), P(A, r0 - o0, y0 - 0.02), P(A, r1 - o0, y1), P(A, r1 - o1, y1)]; if (s > 0) K.quad(m, F[1], F[0], F[3], F[2], col); else K.quad(m, ...F, col); }; e(0, SH, 'printed', RAWC); e(T - SH, T, 'printed', RAWC); e(SH, T - SH, 'pad', SOIL, 0.07);
      if (c === L[n]) { const Aw = DA * (0.72 + 0.26 * Math.sin(k * 3.7)) * s, m = q + Aw * 0.45, z = q + Aw, ym = y0 + HC * 0.40, V3 = (a_, r_, y_) => P(a_, r_, y_), rm = rr(m, c), rz = rr(z, c), cc = shade(k, c), nn = n3(q, y1, 1), pts = [[q, r0, y0], [z, rz, y0], [m, (rm + rr(m, c + 1)) / 2, ym], [q, r1, y1]].map(([a_, r_, y_]) => [V3(a_, r_ + 0.004, y_ - 0.01), V3(a_, r_ - T, y_ - 0.01)]), [A0, Z0, M0, B0] = pts, tri2 = (p, r, t, n_) => { if (s > 0) K.tri('printed', p, t, r, cc, null, n_); else K.tri('printed', p, r, t, cc, null, n_); };
        tri2(A0[0], M0[0], Z0[0], nn); tri2(A0[0], B0[0], M0[0], nn); tri2(A0[1], Z0[1], M0[1], nn.map((v) => -v)); tri2(A0[1], M0[1], B0[1], nn.map((v) => -v)); for (const [p, r] of [[B0, M0], [M0, Z0]]) { if (s > 0) K.quad('printed', p[0], r[0], r[1], p[1], cc, null, [0, 1, 0]); else K.quad('printed', r[0], p[0], p[1], r[1], cc, null, [0, 1, 0]); } } }
  }
  // collision: three tiers for each pair of segments
  for (let k = 0; k < NS; k += 2) { const m = (k + 1) * DA, top = Math.max(L[k], L[k + 1]) * HC, open = gate(k, 0) && gate(k + 1, 0); for (const [ya, yb] of [[0, 3.6], [3.6, 6.4], [6.4, 9.4]]) { if (top <= ya + 0.2) continue; const lo = open && ya === 0 ? GATE[1] * HC : ya, hi = Math.min(yb, top); if (hi - lo < 0.12) continue; const q = P(m, rad((ya + Math.min(yb, top)) / 2) - T / 2, 0); w.B(q[0] - 0.66, lo - (lo ? 0 : 0.3), q[2] - 0.66, q[0] + 0.66, hi, q[2] + 0.66, 'concrete', HID); } }
  portals(K); marks(K, L); floor(K, g); robot(w, K, L); scaffold(w, K); goods(w, K);
}

/** Steel frames cast into the two openings. */
function portals(K) {
  const W = 2.42, H = GATE[1] * HC, f = 0.25, zf = 0.40, zb = -0.58, A = [[-W, 0], [-W, 2.75], [-1.55, H], [1.55, H], [W, 2.75], [W, 0]], O = [[-W - f, 0], [-W - f, 2.75], [-W - f, H + f], [W + f, H + f], [W + f, 2.75], [W + f, 0]];
  for (const s of [1, -1]) K.at(CX, 0, CZ + s * (R - T / 2), s > 0 ? 0 : PI, () => {
    for (let i = 1; i < 6; i++) { const a = A[i - 1], b = A[i], p = O[i - 1], q = O[i], z = (v, d) => [v[0], v[1], d]; K.quad('paint', z(a, zf), z(a, zb), z(b, zb), z(b, zf), i === 1 || i === 5 ? '#6b7176' : ST); K.quad('paint', z(a, zf), z(b, zf), z(q, zf), z(p, zf), YEL); K.quad('paint', z(b, zb), z(a, zb), z(p, zb), z(q, zb), YEL); K.quad('paint', z(p, zf), z(q, zf), z(q, zf - 0.14), z(p, zf - 0.14), '#a87c16'); K.quad('paint', z(q, zb), z(p, zb), z(p, zb + 0.14), z(q, zb + 0.14), '#a87c16'); }
    for (const x of [-W - f, W + f - 0.24]) { hazard(K, x + 0.02, x + 0.22, 0.10, 1.90, zf + 0.004); }
    const fi = K.fine; K.fine = fi || 1; for (const z of [zf, zb]) { const n = [0, 0, Math.sign(z)]; for (let y = 2.05; y < H; y += 0.34) for (const x of [-W - f * 0.5, W + f * 0.5]) bolt(K, [x, y, z], n, 0.022, 0.018, '#8a9095'); for (let x = -1.7; x <= 1.71; x += 0.34) bolt(K, [x, H + f * 0.5, z], n, 0.022, 0.018, '#8a9095'); } K.fine = fi;
    for (const x of [-W + 0.02, W - 0.02]) for (const z of [-0.35, 0.2]) K.bar('paint', [x, 0, z], [x, 2.75, z], 0.05, '#4a5056', 0.10); K.box('steel', -W, -0.05, zb, W, 0.035, zf, { col: '#7d8388', bev: 0.01, step: 1.2 });
    K.cyl('steel', -1.2, H + f + 0.02, zf - 0.10, 0.05, 0.05, { col: '#9aa0a5', seg: 14 }); K.torus('steel', -1.2, H + f + 0.13, zf - 0.10, 0.06, 0.014, { seg: 16, rs: 6, col: '#9aa0a5' }); K.torus('steel', 1.2, H + f + 0.13, zf - 0.10, 0.06, 0.014, { seg: 16, rs: 6, col: '#9aa0a5' }); K.cyl('steel', 1.2, H + f + 0.02, zf - 0.10, 0.05, 0.05, { col: '#9aa0a5', seg: 14 });
    // strip lamp under the head of the frame
    K.box('paint', -0.75, H - 0.085, -0.17, 0.75, H - 0.005, 0.0, { col: '#3b4147', bev: 0.012 }); K.box('glow', -0.70, H - 0.092, -0.145, 0.70, H - 0.086, -0.025, { col: [3.0, 2.8, 2.3], bev: 0 }); K.lamp(0, H - 0.16, -0.08, 20, '#fff0d8', { dir: [0, -1, 0], len: [0.7, 0], r: 11, day: true });
  });
  // board over each portal
  for (const [a, t, sub] of [[0, '第二居住ドーム 造形現場', 'HABITAT DOME 2 — PRINT SITE'], [PI, '第二居住ドーム 造形現場', 'HABITAT DOME 2 — PRINT SITE']]) onWall(K, a, GATE[1] * HC + 1.0, 0.07, () => { for (const x of [-1.4, 1.4]) K.box('steel', x - 0.03, -0.30, -0.42, x + 0.03, 0.30, 0.0, { col: '#7d8388', bev: 0.004 }); K.box('paint', -1.75, -0.33, 0, 1.75, 0.33, 0.03, { col: '#9aa0a5', bev: 0.008 }); K.sign(t, 0, 0, 0.032, 0, 3.4, 0.60, { sub, bg: '#dfe2e2' }); });
}

/** Lift numbers, dates and survey targets; the temperature wires of the print. */
function marks(K, L) {
  const at = (a) => L[Math.floor(((a / (PI * 2)) % 1 + 1) % 1 * NS)] * HC;
  for (const [a, y, t, h] of [[-0.62, 1.35, '02', 0.62], [-1.62, 1.35, '03', 0.62], [-2.60, 1.35, '04', 0.62], [0.42, 1.35, '01', 0.62], [1.12, 1.30, '05', 0.62], [-0.98, 5.6, 'L14', 0.42], [-1.30, 3.3, 'L8', 0.36], [0.52, 5.2, 'L13', 0.42]]) if (y + h * 0.7 < at(a)) onWall(K, a, y, 0.012, () => numeral(K, t, 0, 0, 0, 0, h, '#d8d4ca'));
  for (const [a, y, t] of [[-0.40, 2.1, '08'], [-1.15, 2.1, '09'], [-2.15, 1.9, '10'], [2.9, 1.9, '11']]) if (y + 0.4 < at(a)) onWall(K, a, y, 0.012, () => numeral(K, t, 0, 0, 0, 0, 0.46, '#8a3a1c'), true);
  for (const a of [-0.72, -1.72, -2.48, 0.34, 1.08]) { const top = at(a), n = 12, Q = []; for (let i = 0; i <= n; i++) { const y = lerp(0.9, top - 0.05, i / n); Q.push(P(a + 0.004 * Math.sin(i * 2.1), rad(y) + 0.018, y)); } K.tube('dark', Q, 0.009, { col: '#22252a', seg: 5 }); onWall(K, a, 0.85, 0.0, () => { K.box('paint', -0.11, -0.15, 0, 0.11, 0.15, 0.09, { col: '#d9dcd8', bev: 0.012 }); K.box('dark', -0.07, 0.02, 0.09, 0.07, 0.10, 0.094, { col: '#1c2024', bev: 0 }); K.box('paint', -0.07, -0.10, 0.09, 0.07, -0.03, 0.093, { col: '#b8b09c', bev: 0 }); }); for (let y = 1.6; y < top - 0.3; y += 1.63) onWall(K, a + 0.012, y, 0.004, () => { K.box('paint', -0.05, -0.05, 0, 0.05, 0.05, 0.004, { col: '#e6e4de', bev: 0 }); K.tri('dark', [0, 0, 0.0055], [0.05, 0.05, 0.0055], [-0.05, 0.05, 0.0055], '#16181a'); K.tri('dark', [0, 0, 0.0055], [-0.05, -0.05, 0.0055], [0.05, -0.05, 0.0055], '#16181a'); }); }
}

/** Compacted soil; sintered pavers laid from the west as far as the last shift got. */
function floor(K, g) {
  for (let k = 0; k < 48; k++) { const a = k / 48 * PI * 2, b = (k + 1) / 48 * PI * 2; for (let j = 0; j < 4; j++) { const r0 = j * 3.38, r1 = (j + 1) * 3.38, t = 0.92 + g() * 0.05, c = [t, t * 0.985, t * 0.96]; if (j) K.quad('pad', P(a, r0, 0.012), P(b, r0, 0.012), P(b, r1, 0.012), P(a, r1, 0.012), c); else K.tri('pad', [CX, 0.012, CZ], P(b, r1, 0.012), P(a, r1, 0.012), c); } }
  const C = 1.2, n = 11, laid = (i, j) => { const x = i * C, z = j * C; if ([[x, z], [x + C, z], [x, z + C], [x + C, z + C]].some(([p, q]) => Math.hypot(p, q) > 13.25)) return false; return x + C / 2 + (z + C / 2) * 0.55 < 3.3 + ((i * 7 + j * 13) % 5) * 0.55 - (j > 4 ? 1.5 : 0); };
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { if (!laid(i, j)) continue; const x = CX + i * C, z = CZ + j * C, t = 0.94 + ((i * 31 + j * 17) & 7) * 0.012; K.face('pave', [x, 0.04, z + C], [C, 0, 0], [0, 0, -C], { col: [t, t, t], step: C }); for (const [p, q, e] of [[1, 0, [[x + C, z + C], [x + C, z]]], [-1, 0, [[x, z], [x, z + C]]], [0, 1, [[x, z + C], [x + C, z + C]]], [0, -1, [[x + C, z], [x, z]]]]) if (!laid(i + p, j + q)) K.quad('pave', [e[0][0], 0, e[0][1]], [e[1][0], 0, e[1][1]], [e[1][0], 0.04, e[1][1]], [e[0][0], 0.04, e[0][1]], '#b4b1aa'); }
  // string line along the open edge, single pavers waiting, stamped prints
  const s0 = [CX + 9.6, CZ - 8.4], s1 = [CX + 1.4, CZ + 6.6]; for (const [x, z] of [s0, s1]) { K.cyl('steel', x, 0, z, 0.012, 0.34, { col: '#9aa0a5', seg: 7 }); K.box('paint', x - 0.03, 0.26, z - 0.03, x + 0.03, 0.31, z + 0.03, { col: ORANGE, bev: 0.004 }); } K.tube('paint', [[s0[0], 0.24, s0[1]], [(s0[0] + s1[0]) / 2, 0.225, (s0[1] + s1[1]) / 2], [s1[0], 0.24, s1[1]]], 0.0035, { col: '#f0d23a', seg: 4 });
  for (const [x, z, q] of [[5.9, -2.6, 0.3], [6.2, -1.1, -0.5], [4.5, 1.8, 0.9]]) K.at(CX + x, 0, CZ + z, q, () => K.box('pave', -0.29, 0.012, -0.29, 0.29, 0.075, 0.29, { col: '#e2dfd8', bev: 0.008 }));
}

/** The printing robot: slewing ring, lattice mast with its machine house, boom over the lift that was being laid, material hose. */
function robot(w, K, L) {
  const an = -1.86, top = L[Math.floor(((an / (PI * 2)) % 1 + 1) % 1 * NS)] * HC, tip = rad(top) - T / 2, YB = 0.85;
  K.cyl('conc', CX, -0.2, CZ, 1.9, 0.42, { col: '#d6d3cb', seg: 40, bev: 0.05 }); K.cyl('paint', CX, 0.22, CZ, 1.55, 0.34, { col: ST, seg: 36, bev: 0.03 }); K.cyl('steel', CX, 0.56, CZ, 1.34, 0.29, { col: '#aeb4b8', seg: 40, bev: 0.02 }); for (let k = 0; k < 24; k++) { const a = k / 24 * PI * 2; bolt(K, [CX + Math.sin(a) * 1.44, 0.56, CZ + Math.cos(a) * 1.44], [0, 1, 0], 0.032, 0.026, '#9aa0a5'); }
  w.B(CX - 1.5, 0, CZ - 1.5, CX + 1.5, YB, CZ + 1.5, 'metal', HID); w.B(CX - 0.8, YB, CZ - 0.8, CX + 0.8, 11, CZ + 0.8, 'metal', HID);
  K.at(CX, YB, CZ, PI - an, () => { const Sx = 0.72, H = 11.6, N = 12;
    for (let i = 0; i < N; i++) { const y0 = i * H / N, y1 = (i + 1) * H / N, C = [[-Sx, -Sx], [Sx, -Sx], [Sx, Sx], [-Sx, Sx]]; for (let k = 0; k < 4; k++) { const [a, b] = C[k], [c, d] = C[(k + 1) % 4]; K.bar('paint', [a, y0, b], [a, y1, b], 0.12, ORANGE); K.bar('paint', [a, y1, b], [c, y1, d], 0.07, ORANGE); K.bar('paint', i % 2 ? [a, y0, b] : [c, y0, d], i % 2 ? [c, y1, d] : [a, y1, b], 0.06, ORANGE); if (i % 3 === 2) K.box('paint', a - 0.10, y1 - 0.10, b - 0.10, a + 0.10, y1 + 0.10, b + 0.10, { col: '#a84e16', bev: 0.012 }); } }
    for (let y = 0.4; y < 7.0; y += 0.3) K.cyl('paint', 0, y, -Sx - 0.13, 0.012, 0.42, { axis: 'x', col: YEL, seg: 6 }); for (const s of [-0.21, 0.21]) K.tube('paint', [[s, 0.2, -Sx - 0.13], [s, 7.4, -Sx - 0.13]], 0.018, { col: YEL, seg: 7 });
    // machine house and counterweight
    K.box('paint', -1.0, 7.2, -1.0, 1.0, 8.5, 1.0, { col: '#d4d8da', bev: 0.07 }); for (const s of [-1, 1]) K.face('panel', s > 0 ? [1.003, 7.32, 0.55] : [-1.003, 7.32, -0.55], [0, 0, s > 0 ? -1.1 : 1.1], [0, 1.05, 0], { uv: (u, v) => [0.75 + u * 0.25, 0.5 + v * 0.25], step: 2 }); K.box('dark', -0.78, 7.62, 1.0, 0.78, 8.28, 1.03, { col: '#101418', bev: 0.02 }); K.box('paint', -0.85, 7.5, 0.99, 0.85, 7.56, 1.07, { col: '#8b9197', bev: 0.01 }); numeral(K, '2', 0.0, 7.42, 1.006, 0, 0.16, '#22262a', { mat: 'paint' });
    K.box('paint', -0.75, 7.5, -3.4, 0.75, 8.9, -2.1, { col: '#7d8389', bev: 0.05 }); hazard(K, -0.75, 0.75, 7.55, 7.79, -2.098); for (const s of [-0.55, 0.55]) { K.bar('paint', [s, 7.7, -2.1], [s, 7.7, -1.0], 0.12, ORANGE); K.bar('paint', [s, 8.8, -2.1], [s * 0.6, 8.3, -1.0], 0.07, ORANGE); }
    // boom
    const B0 = [0, 8.0, 1.0], B1 = [0, top - YB + 1.75, tip - 0.35], Q = (t, dx, dy) => [dx * lerp(1, 0.5, t), lerp(B0[1], B1[1], t) + dy * lerp(1, 0.5, t), lerp(B0[2], B1[2], t)], M = 9; for (let i = 0; i < M; i++) { const a = i / M, b = (i + 1) / M; for (const [dx, dy] of [[-0.5, 0], [0.5, 0], [0, 0.75]]) K.bar('paint', Q(a, dx, dy), Q(b, dx, dy), 0.085, '#d4d8da'); K.bar('paint', Q(b, -0.5, 0), Q(b, 0.5, 0), 0.05, GR); K.bar('paint', Q(b, -0.5, 0), Q(b, 0, 0.75), 0.04, GR); K.bar('paint', Q(b, 0.5, 0), Q(b, 0, 0.75), 0.04, GR); K.bar('paint', Q(a, -0.5, 0), Q(b, 0, 0.75), 0.04, GR); K.bar('paint', Q(a, 0.5, 0), Q(b, 0, 0.75), 0.04, GR); K.bar('paint', i % 2 ? Q(a, -0.5, 0) : Q(a, 0.5, 0), i % 2 ? Q(b, 0.5, 0) : Q(b, -0.5, 0), 0.04, GR); }
    K.tube('dark', [[0.2, 11.5, 0.3], [0.15, 11.2, tip * 0.45], [0.1, B1[1] + 0.35, B1[2] - 0.3]], 0.016, { col: '#2b2e31', seg: 6 }); K.tube('dark', [[-0.2, 11.5, 0.3], [-0.15, 11.2, tip * 0.45], [-0.1, B1[1] + 0.35, B1[2] - 0.3]], 0.016, { col: '#2b2e31', seg: 6 }); for (const s of [-0.2, 0.2]) K.cyl('steel', s - 0.03, 11.55, 0.0, 0.17, 0.06, { axis: 'x', col: '#8a9095', seg: 20 });
    // head: carriage, extruder with its motor, trowels, nozzle a finger above the last lift
    const y = top - YB, z = tip; K.box('paint', -0.42, y + 1.55, z - 0.50, 0.42, y + 1.95, z + 0.34, { col: YEL, bev: 0.03 }); hazard(K, -0.42, 0.42, y + 1.60, y + 1.72, z + 0.345, 0.12); K.cyl('paint', 0, y + 1.95, z, 0.17, 0.42, { col: '#3b4147', seg: 22, bev: 0.02 }); for (let k = 0; k < 12; k++) { const a = k / 12 * PI * 2; K.box('paint', Math.cos(a) * 0.17 - 0.008, y + 2.0, z + Math.sin(a) * 0.17 - 0.008, Math.cos(a) * 0.17 + 0.008, y + 2.32, z + Math.sin(a) * 0.17 + 0.008, { col: '#2f353a', bev: 0 }); }
    K.lathe('steel', [[0.0, 0.05], [0.055, 0.05], [0.065, 0.10], [0.095, 0.24], [0.14, 0.34], [0.14, 1.52], [0.17, 1.56]], 0, y, z, { seg: 24, col: '#b4b9bd', crease: 0.4 }); for (const v of [0.55, 1.05]) K.torus('steel', 0, y + v, z, 0.145, 0.016, { seg: 24, rs: 6, col: '#8a9095' }); for (const s of [-1, 1]) { K.quad('steel', [s * 0.10, y + 0.02, z - 0.13], [s * 0.10, y + 0.02, z + 0.13], [s * 0.13, y + 0.26, z + 0.10], [s * 0.13, y + 0.26, z - 0.10], '#8d8578'); K.quad('steel', [s * 0.10, y + 0.02, z + 0.13], [s * 0.10, y + 0.02, z - 0.13], [s * 0.13, y + 0.26, z - 0.10], [s * 0.13, y + 0.26, z + 0.10], '#8d8578'); } K.box('dark', 0.16, y + 0.55, z - 0.10, 0.34, y + 0.80, z + 0.10, { col: '#22262a', bev: 0.012 }); K.cyl('glass', 0.25, y + 0.50, z, 0.05, 0.05, { col: '#203040', seg: 14 });
    // hose: from the hopper up the mast and along the boom, corrugated
    const hose = bend([[0.62, 0.3, 0.98], [0.78, 3.4, 0.98], [0.78, 6.9, 0.98], [0.62, 8.7, 2.2], Q(0.35, 0.34, 0.95), Q(0.72, 0.34, 1.0), [0.26, y + 2.65, z - 0.5], [0.05, y + 2.45, z]], 0.5, 5); K.tube('dark', hose, 0.075, { col: '#2a2d30', seg: 10 }); });
  // rubble that fell from the nozzle when it stopped
  { const p = P(an + 0.02, tip - 0.6, 0); for (let k = 0; k < 9; k++) { const s = 0.05 + 0.10 * ((k * 37) % 10) / 10; K.at(p[0] + Math.sin(k * 2.4) * 0.5, 0.02, p[2] + Math.cos(k * 1.7) * 0.5, k, () => K.box('printed', -s, 0, -s * 0.8, s, s * 1.1, s * 0.7, { col: '#dcd9d2', bev: s * 0.25 })); } }
}

/** Two-deck scaffold inside the west wall, with a stair. */
function scaffold(w, K) {
  const sx = CX - 9.2, sz = CZ + 3.5, TB = '#b9bec2', zs = [0, 1, 2, 3].map((i) => sz - 4.5 + i * 3);
  for (const z of zs) for (const e of [0, 1.7]) { K.cyl('paint', sx + e, 0.02, z, 0.024, 5.75, { col: TB, seg: 10, bev: 0 }); K.box('steel', sx + e - 0.08, 0.012, z - 0.08, sx + e + 0.08, 0.022, z + 0.08, { col: '#8a9095', bev: 0 }); K.cyl('steel', sx + e, 0.02, z, 0.017, 0.22, { col: '#c3c8cb', seg: 8 }); K.cyl('steel', sx + e, 0.13, z, 0.045, 0.02, { col: '#8a9095', seg: 6 }); for (const y of [2.28, 4.53]) K.box('steel', sx + e - 0.04, y - 0.04, z - 0.04, sx + e + 0.04, y + 0.04, z + 0.04, { col: '#8a9095', bev: 0.008 }); }
  for (const z of zs) for (const y of [2.28, 4.53]) K.bar('paint', [sx, y, z], [sx + 1.7, y, z], 0.045, TB);
  for (const y of [2.35, 4.6]) { for (let i = 0; i < 6; i++) { const x0 = sx - 0.08 + i * 0.312; K.box(i % 3 === 1 ? 'grate' : 'steel', x0, y - 0.045, sz - 4.6, x0 + 0.30, y, sz + 4.6, { bev: i % 3 === 1 ? 0 : 0.006, col: i % 3 === 1 ? '#b0b4b8' : '#8f959a', step: 3 }); } w.B(sx - 0.1, y - 0.08, sz - 4.6, sx + 1.8, y, sz + 4.6, 'metal', NONAV); for (const e of [0, 1.7]) { for (const h of [y + 0.5, y + 1.02]) K.tube('paint', [[sx + e, h, sz - 4.6], [sx + e, h, sz + 4.6]], 0.021, { col: YEL, seg: 8 }); K.box('paint', sx + e - 0.012, y, sz - 4.6, sx + e + 0.012, y + 0.14, sz + 4.6, { col: YEL, bev: 0 }); } for (const e of [0, 1.7]) for (let i = 0; i < 3; i++) if ((i + (e ? 1 : 0)) % 2 === 0) K.bar('paint', [sx + e, y - 2.2, zs[i]], [sx + e, y - 0.1, zs[i + 1]], 0.03, TB); }
  stairs(w, K, sx + 2.6, sz + 3.6, 'n', 1.0, 0, 2.35); K.box('grate', sx + 1.8, 2.30, sz - 1.6, sx + 3.1, 2.35, sz + 0.45, { bev: 0, col: '#b0b4b8' }); w.B(sx + 1.8, 2.27, sz - 1.6, sx + 3.1, 2.35, sz + 0.45, 'metal', NONAV);
  K.box('paint', sx + 0.35, 2.35, sz - 3.2, sx + 0.85, 2.62, sz - 2.85, { col: '#a8322a', bev: 0.012 }); K.tube('steel', [[sx + 0.42, 2.62, sz - 3.02], [sx + 0.45, 2.71, sz - 3.02], [sx + 0.75, 2.71, sz - 3.02], [sx + 0.78, 2.62, sz - 3.02]], 0.009, { col: '#9aa0a5', seg: 6 }); K.lathe('paint', [[0.13, 0], [0.15, 0.30], [0.155, 0.30], [0.155, 0.31], [0.14, 0.31]], sx + 1.2, 2.35, sz + 1.4, { seg: 20, col: '#3b4147' });
}

/** What the crew left: hopper with the last batch, pallets of blocks, bags, work lights, trailer and silo outside. */
function goods(w, K) {
  K.at(CX + 6.8, 0, CZ + 5.6, 0.6, () => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { K.bar('paint', [a * 1.15, 0.02, b * 1.15], [a * 0.95, 2.05, b * 0.95], 0.11, YEL); K.box('paint', a * 1.15 - 0.13, 0.0, b * 1.15 - 0.13, a * 1.15 + 0.13, 0.025, b * 1.15 + 0.13, { col: '#a87c16', bev: 0.004 }); } for (const s of [-1, 1]) { K.bar('paint', [s * 1.13, 0.25, -1.13], [s * 0.97, 1.9, 0.97], 0.05, '#a87c16'); K.bar('paint', [-1.13, 0.25, s * 1.13], [0.97, 1.9, s * 0.97], 0.05, '#a87c16'); }
    const q = (r, y) => [[-r, y, -r], [r, y, -r], [r, y, r], [-r, y, r]], A = q(0.30, 1.25), B = q(1.30, 2.75), C = q(1.30, 3.05); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; K.quad('paint', A[j], A[i], B[i], B[j], '#b7bdc0'); K.quad('paint', B[j], B[i], C[i], C[j], '#b7bdc0'); K.quad('paint', A[i], A[j], B[j], B[i], '#6d7378'); K.quad('paint', B[i], B[j], C[j], C[i], '#6d7378'); K.bar('paint', C[i], C[j], 0.07, '#8b9197'); K.bar('paint', B[i], B[j], 0.05, '#8b9197'); K.bar('paint', A[i], B[i], 0.05, '#9aa0a5'); }
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const F = (u, v) => { const x = lerp(-1.24, 1.24, u / 7), z = lerp(-1.24, 1.24, v / 7), d = Math.hypot(x + 0.25, z - 0.1); return [x, 2.62 + 0.42 * Math.exp(-d * d * 1.6) + 0.02 * Math.sin(u * 5 + v * 3), z]; }; K.quad('pad', F(i, j + 1), F(i + 1, j + 1), F(i + 1, j), F(i, j), SOIL); }
    K.cyl('paint', 0, 0.55, 0, 0.27, 0.70, { col: ST, seg: 22, bev: 0.03 }); K.cyl('paint', 0.27, 0.78, 0, 0.13, 0.42, { axis: 'x', col: '#3f6f9a', seg: 18, bev: 0.02 }); K.sign('造形材 3 号配合', 0, 2.9, 1.305, 0, 1.3, 0.24, { bg: '#e9e7e0' }); });
  w.B(CX + 5.4, 0, CZ + 4.2, CX + 8.2, 3.0, CZ + 7.0, 'metal', HID);
  K.tube('dark', bend([[CX + 6.4, 0.62, CZ + 5.2], [CX + 5.4, 0.12, CZ + 4.2], [CX + 3.6, 0.11, CZ + 1.4], [CX + 2.3, 0.11, CZ + 1.9], [CX + 1.2, 0.4, CZ + 1.2], [CX + 0.95, 1.2, CZ + 0.55]], 0.5, 5), 0.075, { col: '#2a2d30', seg: 10 });
  K.sphere('pad', CX + 8.4, -0.16, CZ + 3.4, 1.15, { seg: 24, rings: 10, t0: 0, t1: PI / 2, sy: 0.52, col: [0.96, 0.945, 0.92] }); K.at(CX + 7.6, 0.10, CZ + 3.0, 0.8, () => { K.tube('paint', [[0, 0.30, 0], [0.18, 1.35, -0.42]], 0.016, { col: '#a08a5a', seg: 8 }); K.box('steel', -0.13, 0.0, -0.02, 0.13, 0.32, 0.012, { col: '#8a9095', bev: 0.005 }); }, 0.12);
  for (const [px, pz, q, n] of [[5.2, -5.4, 0.1, 3], [7.4, -3.4, 0.25, 2], [-4.2, -7.2, -0.3, 3], [-5.6, 8.2, 0.4, 2], [3.6, 8.9, 0, 3]]) { K.at(CX + px, 0, CZ + pz, q, () => { for (const s of [-0.48, 0, 0.48]) K.box('paint', -0.75, 0.0, s - 0.05, 0.75, 0.10, s + 0.05, { col: '#6d7479', bev: 0.006 }); K.box('paint', -0.75, 0.10, -0.55, 0.75, 0.13, 0.55, { col: GR, bev: 0.006 }); for (let l = 0; l < n; l++) for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { if (l === n - 1 && a === 2 && b === (n & 1)) continue; const j = ((a * 5 + b * 3 + l * 7) % 5 - 2) * 0.006, t = 0.93 + ((a + b * 2 + l * 3) % 4) * 0.02; K.box('printed', -0.72 + a * 0.49 + j, 0.14 + l * 0.33, -0.52 + b * 0.53 - j, -0.26 + a * 0.49 + j, 0.45 + l * 0.33, -0.02 + b * 0.53 - j, { col: [t, t * 0.99, t * 0.97], bev: 0.022 }); } for (const x of [-0.35, 0.35]) K.box('paint', x - 0.016, 0.13, -0.545, x + 0.016, 0.14 + n * 0.33, -0.54, { col: '#2a4e7a', bev: 0 }); }); solid(w, CX + px, 0, CZ + pz, q, 1.5, 0.14 + n * 0.33, 1.1, 'concrete'); }
  bags(w, K, [[CX + 9.5, CZ - 1.5, CX + 9.5, CZ + 2.5, 3]]);
  tripod(w, K, CX + 3.2, 0, CZ - 8.8, -0.55); tripod(w, K, CX - 6.6, 0, CZ - 3.2, 2.2, { col: '#ffe9c4' }); tripod(w, K, CX + 2.6, 0, CZ + 10.3, 2.7, { on: false });
  for (const [x, z, q, d] of [[-3.4, -15.4, 0.2], [3.3, -15.7, 1.1], [3.7, 15.6, 0.4, true]]) cone(K, CX + x, gy(CX + x, CZ + z), CZ + z, q, d);
  barrier(w, K, CX + 4.6, CZ - 15.2, 0.5, { L: 2.4 });
  tank(K, CX + 18.5, 0.4, CZ - 6, PI / 2, 5.2, 1.0, '#c9cdd0'); w.B(CX + 17.4, 0, CZ - 8.8, CX + 19.6, 2.6, CZ - 3.4, 'metal', HID); container(w, K, CX - 19.5, gy(CX - 19.5, CZ - 6), CZ - 6, 0.0, '#c8601c', '造形制御');
}

/** Battery work light on three legs, two square LED heads towards local +z. */
export function tripod(w, K, x, y, z, yaw, { h = 2.6, I = 34, col = '#fff0d8', r = 15, down = 0.30, on = true } = {}) {
  K.at(x, y, z, yaw, () => { const BK = '#2b2f33';
    for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2 + PI / 2, c = Math.cos(a), s = Math.sin(a); K.bar('paint', [c * 0.05, 1.02, s * 0.05], [c * 0.62, 0.03, s * 0.62], 0.026, BK); K.bar('paint', [c * 0.03, 0.50, s * 0.03], [c * 0.35, 0.49, s * 0.35], 0.018, BK); K.cyl('dark', c * 0.62, 0.0, s * 0.62, 0.032, 0.03, { col: '#17191b', seg: 10 }); }
    K.cyl('paint', 0, 0.44, 0, 0.026, 1.14, { col: BK, seg: 12 }); K.cyl('paint', 0, 0.98, 0, 0.042, 0.09, { col: '#a8322a', seg: 12 }); K.cyl('steel', 0, 1.58, 0, 0.018, h - 1.58, { col: '#b4b9bd', seg: 10 }); K.cyl('paint', 0, 1.54, 0, 0.036, 0.07, { col: BK, seg: 12 }); K.box('paint', -0.40, h - 0.02, -0.02, 0.40, h + 0.02, 0.02, { col: BK, bev: 0.004 });
    for (const s of [-0.25, 0.25]) { for (const e of [-0.19, 0.19]) K.bar('paint', [s + e, h, 0], [s + e, h + 0.19, 0], 0.016, BK); K.at(s, h + 0.19, 0, 0, () => { K.box('paint', -0.175, -0.13, -0.04, 0.175, 0.13, 0.045, { col: YEL, bev: 0.018 }); for (let k = -4; k <= 4; k++) K.box('paint', k * 0.036 - 0.004, -0.11, -0.085, k * 0.036 + 0.004, 0.11, -0.04, { col: '#3b4147', bev: 0 }); K.box(on ? 'glow' : 'dark', -0.15, -0.105, 0.045, 0.15, 0.105, 0.050, { col: on ? [3.4, 3.15, 2.6] : '#1a1d20', bev: 0 }); }, down); }
    K.box('paint', 0.18, 0, -0.52, 0.56, 0.26, -0.24, { col: '#3b4147', bev: 0.02 }); K.box('paint', 0.22, 0.26, -0.46, 0.52, 0.275, -0.30, { col: YEL, bev: 0.004 }); K.tube('dark', bend([[0.36, 0.20, -0.24], [0.30, 0.05, -0.10], [0.05, 0.03, 0.10], [0.02, 0.45, 0.03], [0.03, 1.5, 0.03]], 0.08, 3), 0.010, { col: '#1b1d20', seg: 6 }); });
  const dx = Math.sin(yaw), dz = Math.cos(yaw); if (on) K.lamp(x + dx * 0.15, y + h + 0.18, z + dz * 0.15, I, col, { dir: [dx * Math.cos(down), -Math.sin(down), dz * Math.cos(down)], r, day: true }); w.B(x - 0.25, y, z - 0.25, x + 0.25, y + h + 0.3, z + 0.25, 'metal', NONAV);
}

/** Blast wall on the bank round a landing pad: printed body with a rounded cap, joints every few metres, scorched towards the pad. */
export function blastWall(w, K, B) {
  const Pd = B.p, R0 = Pd.r + BERM.r - 0.5, th = 1.34, n = Math.max(8, Math.round((B.b - B.a) * R0 / 0.62)), top = (q) => bermTop(B, clamp(q, B.a, B.b)) + 0.10, at = (q, o, y) => [Pd.x + Math.cos(q) * (R0 + o), y, Pd.z + Math.sin(q) * (R0 + o)];
  // section: offset from the front edge, height, normal (out of the pad centre, up)
  const sec = (h) => { const A = [[0, -0.35, -1, 0.06], [0.03, h * 0.35, -1, 0.06], [0.07, h - 0.17, -1, 0.10]], C = [0.07 + 0.17, h - 0.17]; for (let i = 1; i <= 4; i++) { const a = i / 4 * PI / 2; A.push([C[0] - Math.cos(a) * 0.17, C[1] + Math.sin(a) * 0.17, -Math.cos(a), Math.sin(a)]); } for (let i = 0; i <= 4; i++) { const a = PI / 2 - i / 4 * PI / 2; A.push([th - 0.17 + Math.cos(a) * 0.17, h - 0.17 + Math.sin(a) * 0.17, Math.cos(a), Math.sin(a)]); } A.push([th, h - 0.8, 1, 0.02]); return A; };
  const soot = (q, y, h) => { const s = 0.5 + 0.5 * Math.sin(q * 31 + 2.2 * Math.sin(q * 13)) * Math.sin(q * 7.3 + 1), k = 0.42 * s * clamp(1.15 - y / h, 0.15, 1); return [0.97 * (1 - k), 0.96 * (1 - k * 1.03), 0.93 * (1 - k * 1.06)]; };
  const G = K._g('printed'), id = []; for (let i = 0; i <= n; i++) { const q = lerp(B.a, B.b, i / n), h = top(q), Q = sec(h), c = Math.cos(q), s = Math.sin(q); let v = 0; id.push(Q.map((p, j) => { if (j) v += Math.hypot(p[0] - Q[j - 1][0], p[1] - Q[j - 1][1]); const l = Math.hypot(p[2], p[3]); return K._v(G, at(q, p[0], p[1]), [c * p[2] / l, p[3] / l, s * p[2] / l], q * R0 / 3, v / 3, j < 4 ? soot(q, p[1], h) : [0.95, 0.94, 0.91]); })); }
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < id[0].length; j++) { const a = id[i][j], b = id[i + 1][j], c = id[i + 1][j + 1], d = id[i][j + 1]; G.idx(a, b, c); G.idx(a, c, d); }
  for (const q of [B.a, B.b]) { const Q = sec(top(q)), o = at(q, th / 2, 0.1), s = q === B.a ? 1 : -1; for (let j = 0; j < Q.length; j++) { const A = Q[j], C = Q[(j + 1) % Q.length], a = at(q, A[0], A[1]), b = at(q, C[0], C[1]); if (s > 0) K.tri('printed', o, a, b, '#efece5'); else K.tri('printed', o, b, a, '#efece5'); } }
  // joints between the sections, lifting sockets, height marks
  const m = Math.round((B.b - B.a) * R0 / 2.6); for (let i = 1; i < m; i++) { const q = lerp(B.a, B.b, i / m), Q = sec(top(q)), d = 0.016 / R0; for (let j = 0; j + 2 < Q.length; j++) { const A = Q[j], C = Q[j + 1], e = 0.004, f = (t, p) => at(t, p[0] + p[2] * e, p[1] + p[3] * e); K.quad('dark', f(q - d, A), f(q + d, A), f(q + d, C), f(q - d, C), '#1d1f21'); } }
  for (let i = 0; i < m; i++) for (const e of [0.25, 0.75]) { const q = lerp(B.a, B.b, (i + e) / m), h = top(q); if (h < 1.5) continue; const p = at(q, 0.045, h * 0.70); K.at(p[0], p[1], p[2], -q - PI / 2, () => { K.cyl('dark', 0, 0, -0.01, 0.055, 0.016, { axis: 'z', col: '#1b1d1f', seg: 14, bev: 0 }); K.torus('steel', 0, 0, 0.004, 0.058, 0.008, { axis: 'z', seg: 16, rs: 5, col: '#7d8388' }); }); }
  for (let i = 0; i < n; i++) { const q = lerp(B.a, B.b, (i + 0.5) / n), p = at(q, th / 2, 0); w.B(p[0] - 0.60, -0.3, p[2] - 0.60, p[0] + 0.60, top(q), p[2] + 0.60, 'concrete', HID); }
}
