// ============================================================
// GREYZONE — 天ノ岬射場: the floor of the launch pad and what stands on it.
//
// Sixty metres of concrete want a scale: every slab of its own pour, sealed joints, worn lines and numbers, grated drains, steel lids over the valve pits, the soot
// eleven launches have thrown out from under the launcher; and round its feet the things men work at: cabinets, valve stands, hose reels, bottles, risers.
// ============================================================
import { PAD_Y as Y, TRENCH } from './launch-ground.js';
import { lit } from './launch-flood.js';
import { flange, wheel, gauge, gutter } from './launch-rooms.js';

const PI = Math.PI, NC = { collide: false }, X0 = 24.4, X1 = 83.6, Z0 = -53.6, Z1 = 9.6;
const inT = (x, z, e = 0) => x > TRENCH.x0 - e && x < TRENCH.x1 + e && z < TRENCH.z1 + e + 0.6;      // the open trench (its parapet too)

export function padFloor(w, K, T) {
  const h = (a, b, c = 0) => w.hash(a, b, c), F = (x0, z0, x1, z1, col, al, y = 0.012) => T.film([[x0, Y + y, z0], [x1, Y + y, z0], [x1, Y + y, z1], [x0, Y + y, z1]], col, al);
  /** A tongue: full in the middle, nothing at both edges. */
  const soft = (x0, z0, x1, z1, wd, col, a, b, y, w1) => { const l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / l, nz = (x1 - x0) / l; for (const s of [-1, 1]) T.film([[x0, Y + y, z0], [x1, Y + y, z1], [x1 + nx * w1 * s, Y + y, z1 + nz * w1 * s], [x0 + nx * wd * s, Y + y, z0 + nz * wd * s]], col, [a, b, 0, 0]); };
  /** A strip between two points; al one number or the two ends. */
  const strip = (x0, z0, x1, z1, wd, col, al, y = 0.016, w1 = wd) => { const l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / l / 2, nz = (x1 - x0) / l / 2, [a, b] = Array.isArray(al) ? al : [al, al]; T.film([[x0 - nx * wd, Y + y, z0 - nz * wd], [x1 - nx * w1, Y + y, z1 - nz * w1], [x1 + nx * w1, Y + y, z1 + nz * w1], [x0 + nx * wd, Y + y, z0 + nz * wd]], col, [a, b, b, a]); };
  // --- slabs of six metres, each its own mix; two or three were broken out and cast again
  for (let i = 0; i < 10; i++) for (let j = 0; j < 11; j++) {
    const x = 24 + i * 6, z = -54 + j * 6; if (inT(x + 3, z + 3)) continue; const k = h(i, j, 3), a = Math.max(x, X0), b = Math.min(x + 6, X1), c = Math.max(z, Z0), d = Math.min(z + 6, Z1); if (d - c < 0.5) continue;
    F(a, c, b, d, k > 0.86 ? '#d9d3c4' : k > 0.6 ? '#8e8f8c' : k > 0.3 ? '#4d4a43' : '#5d625f', k > 0.86 ? 0.34 : 0.07 + h(j, i, 4) * 0.23);
    if (k > 0.86) for (const s of [0, 1]) strip(a + 0.6 + s * 4.6, c + 0.4, a + 0.6 + s * 4.6, d - 0.4, 0.04, '#6b655a', 0.4);
    // tyres, feet and brooms keep the middle clean: dirt gathers along the joints
    for (const [p, q, r, s, al] of [[a, c, b, c + 0.9, [1, 1, 0, 0]], [a, d - 0.9, b, d, [0, 0, 1, 1]], [a, c, a + 0.9, d, [1, 0, 0, 1]], [b - 0.9, c, b, d, [0, 1, 1, 0]]]) F(p, q, r, s, '#2b261f', al.map((v) => v * (0.16 + h(p, s, 6) * 0.26)), 0.013);
  }
  // --- joints: a dark sealant between two paler, ground-off edges; here and there it has come out and grass has moved in
  const joint = (ax, f) => { const [a0, a1] = ax === 'x' ? [X0, X1] : [Z0, Z1]; for (let a = a0; a < a1; a += 3) { const e = Math.min(a1, a + 3), m = (a + e) / 2, [x, z] = ax === 'x' ? [m, f] : [f, m]; if (inT(x, z, 0.3)) continue; const S = (wd, col, al, y, o = 0) => (ax === 'x' ? strip(a, f + o, e, f + o, wd, col, al, y) : strip(f + o, a, f + o, e, wd, col, al, y)); for (const s of [-1, 1]) S(0.05, '#a7a296', 0.20, 0.015, s * 0.055); S(0.055, '#14110e', 0.92, 0.017); if (h(m, f, 8) > 0.7) S(0.16, '#3d4028', 0.5, 0.018, 0.03); } };
  for (let x = 30; x < 84; x += 6) joint('z', x); for (let z = -48; z < 9; z += 6) joint('x', z);
  // cracks from corners of slabs
  for (let i = 0; i < 26; i++) { let x = 24 + Math.floor(h(i, 1, 9) * 10) * 6 + (h(i, 5) > 0.5 ? 0.1 : 5.9), z = -54 + Math.floor(h(i, 2, 9) * 10) * 6 + 0.1, a = h(i, 3, 9) * 1.3 + 0.2; for (let k = 0; k < 11; k++) { a += (h(i, k, 10) - 0.5) * 0.9; const u = x + Math.cos(a) * 0.42 * (i % 2 ? 1 : -1), v = z + Math.sin(a) * 0.42; if (inT(u, v, 0.8) || u < X0 || u > X1) break; strip(x, z, u, v, 0.035 - k * 0.002, '#15120f', 0.85, 0.017); x = u; z = v; } }

  // --- soot: thrown out from the flame hole between the feet of the launcher, long tongues over a ragged stain
  for (let i = 0; i < 150; i++) {
    const a = (i + h(i, 1, 21)) / 150 * PI * 2, c = Math.cos(a), s = Math.sin(a), r0 = 9 + h(i, 2, 21) * 5, lim = Math.min(c > 0 ? (X1 - 54) / c : (X0 - 54) / c, s > 0 ? (Z1 + 24) / s : (Z0 + 24) / s), r1 = Math.min(lim, 19 + h(i, 3, 21) ** 1.5 * 20), w0 = 0.5 + h(i, 4, 21) * 0.9, al = 0.34 + h(i, 5, 21) * 0.5;
    for (let k = 0; k < 6; k++) { const p = r0 + (r1 - r0) * k / 6, q = r0 + (r1 - r0) * (k + 1) / 6, x = 54 + c * (p + q) / 2, z = -24 + s * (p + q) / 2; if (inT(x, z, 0.9)) continue; const e = (t) => al * (1 - ((t - r0) / (r1 - r0)) ** 1.6); { const pale = i % 9 === 0, m = pale ? 0.4 : 1; soft(54 + c * p, -24 + s * p, 54 + c * q, -24 + s * q, w0 * (0.6 + p / 14), pale ? '#c9c2b2' : '#14100c', e(p) * m, e(q) * m, 0.019, w0 * (0.6 + q / 14)); } }
  }
  if (w.traces.on) for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2, r = 17 + h(i, 9, 21) * 4, x = 54 + Math.cos(a) * r, z = -24 + Math.sin(a) * r; if (!inT(x, z, 2.6) && z > Z0 + 2.6) w.traces.floor('soot', x, z, 5.5, 5.5, a, { y: Y + 0.02, a: 0.8 }); }

  // --- paint: broken into short runs so that every run is worn differently
  const line = (x0, z0, x1, z1, wd, col, wear = 0.3) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 0.7)); for (let i = 0; i < n; i++) { const p = (k) => [x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n], [a, b] = p(i), [c, d] = p(i + 1), g = h(a * 3, b * 3, 12); if (g < wear * 0.4 || inT((a + c) / 2, (b + d) / 2, 0.4)) continue; const e = 0.88 - wear * g; for (const s of [-0.26, 0.26]) { const q = h(a, b, s) > wear ? 1 : 0.55, ox = -(z1 - z0) / l * s * wd, oz = (x1 - x0) / l * s * wd; strip(a + ox, b + oz, c + ox, d + oz, wd * 0.5, col, e * q, 0.021); } } };
  const YL = '#b08a2a', WH = '#c2beb0', RD = '#8e3426';
  // keep-clear zone round the launcher: a yellow frame, black and yellow at the corners
  const B = [35.6, -41.6, 72.6, -2.2]; line(B[0], B[1], 48, B[1], 0.16, YL); line(60, B[1], B[2], B[1], 0.16, YL); line(B[0], B[3], B[2], B[3], 0.16, YL); line(B[0], B[1], B[0], B[3], 0.16, YL); line(B[2], B[1], B[2], B[3], 0.16, YL);
  for (const [x, z, sx, sz] of [[B[0], B[1], 1, 1], [B[2], B[1], -1, 1], [B[2], B[3], -1, -1], [B[0], B[3], 1, -1]]) for (let i = 0; i < 9; i++) if (h(i, x, z) > 0.12) { const a = 0.35 + i * 0.42; strip(x + sx * a, z + sz * 0.12, x + sx * (a - 0.34), z + sz * 0.62, 0.2, i % 2 ? '#1d1b17' : YL, 0.78, 0.02); strip(x + sx * 0.12, z + sz * a, x + sx * 0.62, z + sz * (a - 0.34), 0.2, i % 2 ? '#1d1b17' : YL, 0.78, 0.02); }
  // the way men walk: from the southern stair to the stair of the launcher and on to the north; zebra where it meets the road of the crane
  line(35.2, 9, 35.2, -9.4, 0.1, WH); line(33.6, 9, 33.6, -44, 0.1, WH); line(35.2, -9.4, 38.0, -9.4, 0.1, WH); for (let i = 0; i < 6; i++) line(33.75, -12.4 - i * 0.8, 35.05, -12.4 - i * 0.8, 0.42, WH, 0.5);
  // centre line of the crawlerway with its stations, crane circle, parking boxes
  line(24.6, -22, 35.4, -22, 0.12, RD); for (let i = 0; i < 6; i++) line(25.6 + i * 1.8, -22.5, 25.6 + i * 1.8, -21.5, 0.08, RD);
  const ring = (x, z, r, col) => { for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI, b = (i + 1) / 40 * 2 * PI; if (h(i, x, r) > 0.14) strip(x + Math.cos(a) * r, z + Math.sin(a) * r, x + Math.cos(b) * r, z + Math.sin(b) * r, 0.11, col, 0.5 + h(i, z) * 0.4, 0.021); } }; ring(77.6, -36, 3.2, YL); ring(77.6, -36, 0.5, YL); for (const [a, b] of [[1, 0], [0, 1]]) line(77.6 - a * 1.1, -36 - b * 1.1, 77.6 + a * 1.1, -36 + b * 1.1, 0.1, YL);
  for (let i = 0; i < 4; i++) line(44 + i * 3.4, 4.4, 44 + i * 3.4, 9.0, 0.1, WH); line(44, 4.4, 54.2, 4.4, 0.1, WH);
  // letters on the floor
  const M = (t, x, z, dx, dz, s, col, wd) => T.markF(t, x, Y + 0.012, z, dx, dz, s, col, wd);
  M('射点中心 22m', 30.6, -20.6, 1, 0, 0.7, RD, 4.2); M('打上時立入禁止', 54, -1.1, 0, -1, 0.95, YL, 7); M('打上時立入禁止', 73.9, -21, -1, 0, 0.95, YL, 7); M('打上時立入禁止', 34.3, -30, 1, 0, 0.62, YL, 4.6);
  M('4', 32, 3.6, 0, -1, 4.4, '#bdb8a8', 3.4); M('4', 80, -8, -1, 0, 4.4, '#bdb8a8', 3.4); M('クレーン定位置', 77.6, -31.8, 0, -1, 0.62, YL, 4); for (let i = 0; i < 3; i++) M(['作業車 1', '作業車 2', '作業車 3'][i], 45.7 + i * 3.4, 5.1, 0, -1, 0.4, WH, 2);

  // --- drains: a grated channel down both sides and across the south, rust-brown where the water leaves it
  for (const [ax, f, a, b] of [['z', 31.6, -40, 1], ['z', 75.2, -46, 1.2], ['x', 1.2, 31.8, 75]]) { gutter(w, K, T, ax, f, a, b, Y + 0.006, 0.4); const S = (o, al) => { for (let p = a; p < b; p += 3) { const e = Math.min(b, p + 3), k = 0.5 + h(p, f) * 0.6, q = o < 0 ? al.map((v) => v * k) : [al[1], al[0]].map((v) => v * k), m = Math.min(f, f + o), n = Math.max(f, f + o); if (ax === 'z') F(m, p, n, e, '#33271a', [q[0], q[1], q[1], q[0]], 0.0145); else F(p, m, e, n, '#33271a', [q[0], q[0], q[1], q[1]], 0.0145); } }; S(-1.5, [0, 0.55]); S(1.5, [0, 0.55]); }
  // --- pits: chequered lids in an angle frame, lifting eyes, a number; one lid lies beside its hole's grating
  const pit = (x, z, a, b, t, q = 0) => {
    w.B(x - a / 2 - 0.09, Y - 0.05, z - b / 2 - 0.09, x + a / 2 + 0.09, Y + 0.014, z + b / 2 + 0.09, 'hb_hull', { ...NC, color: '#55584f' }); const n = Math.max(1, Math.round(a / 0.8)); for (let i = 0; i < n; i++) { const u = x - a / 2 + (i + 0.5) * a / n; w.B(u - a / n / 2 + 0.012, Y, z - b / 2, u + a / n / 2 - 0.012, Y + 0.024, z + b / 2, 'hb_deck', { ...NC, color: i % 2 ? '#6d6f66' : '#7b7a6c' }); w._free = true; for (const s of [-1, 1]) K.rod([u - 0.06, Y + 0.03, z + s * b * 0.36], [u + 0.06, Y + 0.03, z + s * b * 0.36], 0.014, 0.014, '#2a2924', { seg: 6 }); w._free = false; }
    for (const [s, k] of [[-1, 0], [1, 1]]) F(x - a / 2 - 0.5, k ? z + b / 2 : z - b / 2 - 0.55, x + a / 2 + 0.5, k ? z + b / 2 + 0.55 : z - b / 2, '#2a2018', k ? [0.5, 0.5, 0, 0] : [0, 0, 0.5, 0.5], 0.0148); if (t) M(t, x, z - b / 2 - 0.5 - 0.0 * q, 0, -1, 0.34, YL, 1.5);
  };
  pit(36.8, 2.8, 2.4, 1.2, '弁ピット 1'); pit(66.4, 3.6, 1.6, 1.2, '弁ピット 2'); pit(28.0, -36.0 + 7, 1.6, 1.6, ''); pit(78.2, -26, 1.6, 2.2, ''); pit(39.0, -44.4, 2.4, 1.2, '弁ピット 3'); pit(64.0, -44.6, 2.4, 1.2, '弁ピット 4'); pit(80.6, -2, 1.2, 1.2, ''); pit(28.6, 6.8, 0.8, 0.8, ''); pit(57.4, -7.0, 1.6, 1.0, '');
  lit(K, () => furniture(w, K, T));
}

// ------------------------------------------------------------ things a man works at
/** Steel cabinet on a plinth: doors with seams, hinges, a turning handle, louvres, a row of lamps, a drip hood, conduits into the floor. */
function cabinet(w, K, T, x, z, face, wd, ht, col, label, lamps = 3) {
  const N = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[face], U = [N[1], -N[0]], D = 0.55, P = (u, y, o) => [x + U[0] * u + N[0] * o, Y + y, z + U[1] * u + N[1] * o], box = (u0, u1, y0, y1, o0, o1, m, c, o = NC) => { const a = P(u0, y0, o0), b = P(u1, y1, o1); w.B(Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2]), Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2]), m, { ...o, color: c }); };
  box(-wd / 2 - 0.1, wd / 2 + 0.1, -0.05, 0.16, -D / 2 - 0.1, D / 2 + 0.1, 'concrete', '#ffffff', {}); box(-wd / 2, wd / 2, 0.16, ht, -D / 2, D / 2, 'ln_hull', col, {}); box(-wd / 2 - 0.06, wd / 2 + 0.06, ht, ht + 0.05, -D / 2 - 0.05, D / 2 + 0.14, 'ln_hull', '#5b605b');
  const n = Math.max(1, Math.round(wd / 0.75)), q = wd / n, o = D / 2; w._free = true;
  for (let i = 0; i < n; i++) { const c = -wd / 2 + (i + 0.5) * q; box(c - q / 2 + 0.03, c + q / 2 - 0.03, 0.24, ht - 0.06, o, o + 0.022, 'ln_hull', col); for (const y of [0.45, ht - 0.35]) K.rod(P(c - q / 2 + 0.05, y, o + 0.03), P(c - q / 2 + 0.05, y + 0.12, o + 0.03), 0.014, 0.014, '#3a3d3a', { seg: 8 }); K.bar(P(c + q / 2 - 0.10, ht * 0.52, o + 0.045), P(c + q / 2 - 0.10, ht * 0.52 + 0.17, o + 0.045), 0.028, '#262826'); for (let k = 0; k < 5; k++) box(c - q * 0.28, c + q * 0.22, 0.34 + k * 0.05, 0.36 + k * 0.05, o + 0.022, o + 0.030, 'paint', '#1e201e'); if (i === 0) for (let k = 0; k < lamps; k++) K.rod(P(c - 0.16 + k * 0.13, ht - 0.24, o + 0.022), P(c - 0.16 + k * 0.13, ht - 0.24, o + 0.05), 0.026, 0.026, ['#7c1f16', '#2f6a3c', '#a88a2c'][k % 3], { seg: 12 }); else { box(c - 0.14, c + 0.12, ht - 0.42, ht - 0.18, o + 0.022, o + 0.034, 'paint', '#c0bcae'); gauge(w, K, ...P(c - 0.01, ht - 0.62, o + 0.04), N[0], N[1], 0.07, 0.2 + i * 0.2); } }
  for (let i = 0; i < 3; i++) K.rod(P(-wd / 2 + 0.14 + i * 0.11, 0, -D / 2 - 0.07), P(-wd / 2 + 0.14 + i * 0.11, ht * 0.62, -D / 2 - 0.07), 0.03, 0.03, '#6f736d', { seg: 10 }); w._free = false;
  if (label) { const a = P(0, ht * 0.40, o + 0.012); T.mark(label, a[0], a[1], a[2], face, 0.17, '#a9a598', wd * 0.8); }
  T.film([P(-wd / 2 - 0.5, 0.016, o), P(wd / 2 + 0.5, 0.016, o), P(wd / 2 + 0.6, 0.016, o + 0.8), P(-wd / 2 - 0.6, 0.016, o + 0.8)], '#1e1913', [0.5, 0.5, 0, 0]); T.film([P(-wd / 2, 0.24, o + 0.025), P(wd / 2, 0.24, o + 0.025), P(wd / 2, 0.75, o + 0.025), P(-wd / 2, 0.75, o + 0.025)], '#3a2718', [0.55, 0.55, 0, 0]);
}
/** Water cannon on a stand: riser, gate valve, swivel, the long barrel that looks at the launcher. */
function monitor(w, K, x, z, tx, tz) {
  const d = Math.hypot(tx - x, tz - z), a = (tx - x) / d, b = (tz - z) / d, R = '#8e3226'; w.C(x, Y - 0.05, z, 0.9, 0.25, 0.9, 'concrete'); w._free = true; K.rod([x, Y + 0.2, z], [x, Y + 1.25, z], 0.11, 0.11, R, { seg: 20 }); K.rod([x, Y + 1.2, z], [x, Y + 1.5, z], 0.17, 0.17, '#5d625e', { seg: 20 });
  K.rod([x, Y + 1.42, z], [x + a * 0.5, Y + 1.62, z + b * 0.5], 0.10, 0.10, R, { seg: 18 }); K.rod([x + a * 0.5, Y + 1.62, z + b * 0.5], [x + a * 1.5, Y + 2.08, z + b * 1.5], 0.085, 0.055, R, { seg: 18 }); K.rod([x + a * 1.46, Y + 2.06, z + b * 1.46], [x + a * 1.62, Y + 2.135, z + b * 1.62], 0.075, 0.085, '#a08a3a', { seg: 18 }); K.bar([x, Y + 1.5, z], [x - a * 0.55, Y + 1.35, z - b * 0.55], 0.035, '#2c2e2d'); K.bar([x - a * 0.55 - b * 0.2, Y + 1.35, z - b * 0.55 + a * 0.2], [x - a * 0.55 + b * 0.2, Y + 1.35, z - b * 0.55 - a * 0.2], 0.035, '#2c2e2d'); w._free = false; flange(w, K, x, Y + 0.62, z, 'y', 0.11); wheel(w, K, x + b * 0.34, Y + 0.95, z - a * 0.34, 0.15, '#a08a3a', 0.1); w._free = true; K.rod([x, Y + 0.9, z], [x + b * 0.34, Y + 0.9, z - a * 0.34], 0.04, 0.04, '#5d625e', { seg: 10 }); w._free = false; w.C(x, Y + 0.2, z, 0.3, 1.4, 0.3, 'metal', { visible: false });
}
/** Reel of fire hose on an A-frame. */
function reel(w, K, x, z, ax) {
  const P = (a, y, o) => (ax === 'x' ? [x + a, Y + y, z + o] : [x + o, Y + y, z + a]); w._free = true; for (const s of [-0.34, 0.34]) { K.bar(P(s, 0, -0.42), P(s, 0.8, 0), 0.06, '#7d3329'); K.bar(P(s, 0, 0.42), P(s, 0.8, 0), 0.06, '#7d3329'); K.bar(P(s, 0.05, -0.42), P(s, 0.05, 0.42), 0.05, '#7d3329'); K.rod(P(s * 0.82 - 0.012, 0.8, 0), P(s * 0.82 + 0.012, 0.8, 0), 0.5, 0.5, '#8e3a2c', { seg: 30 }); }
  K.rod(P(-0.26, 0.8, 0), P(0.26, 0.8, 0), 0.36, 0.36, '#3b3a33', { seg: 28 }); for (let i = 0; i < 6; i++) K.rod(P(-0.235 + i * 0.094 - 0.043, 0.8, 0), P(-0.235 + i * 0.094 + 0.043, 0.8, 0), 0.39, 0.39, i % 2 ? '#8a8069' : '#978c73', { seg: 28 }); w._free = false; const a = P(-0.4, 0, -0.5), b = P(0.4, 1.3, 0.5); w.B(Math.min(a[0], b[0]), Y, Math.min(a[2], b[2]), Math.max(a[0], b[0]), Y + 1.3, Math.max(a[2], b[2]), 'metal', { visible: false });
}
function furniture(w, K, T) {
  const has = (n) => w.props.on && w.props.has(n), U = 7.8, put = (n, x, z, r, sx, sy, sz, m = 'metal') => { if (has(n)) w.props.add(n, x, Y, z, r); w.C(x, Y, z, sx, sy, sz, m, { visible: !has(n) }); };
  // west flank, beside the stair: control cabinets under the ground crews' eyes, their cables up into the launcher
  cabinet(w, K, T, 38.6, -25.6, 'w', 2.2, 1.95, '#7c8a84', '推進薬供給 制御盤'); cabinet(w, K, T, 38.6, -28.4, 'w', 1.4, 1.7, '#8a8d84', '地上電源 440V'); cabinet(w, K, T, 38.6, -30.4, 'w', 0.75, 1.5, '#8d7a3c', '非常停止');
  w._free = true; for (let i = 0; i < 5; i++) { const z = -26.4 + i * 0.16; T.tube([[39.05, Y + 1.2, z], [39.3, Y + 1.5, z], [39.62, Y + 2.0, z], [39.7, Y + 2.7, z], [39.7, Y + 3.4, z]], 0.035, i % 3 ? '#202222' : '#5b3a26', 10); } w._free = false;
  // risers from the pits to the mains on the launcher's side; each a valve at the height of the chest, a drain, a gauge
  for (const [x, z, s, r, col] of [[46.8, -5.22, 1, 0.14, '#8f938d'], [48.0, -5.22, 1, 0.09, '#7a3a30'], [61.0, -5.22, 1, 0.14, '#8f938d'], [45.8, -38.78, -1, 0.14, '#8f938d'], [63.2, -38.78, -1, 0.09, '#7a3a30']]) {
    const o = z + s * 0.55; w.C(x, Y - 0.04, o, 0.6, 0.14, 0.6, 'concrete'); w._free = true; K.rod([x, Y + 0.1, o], [x, U + 0.35, o], r, r, col, { seg: 22 }); T.tube([[x, U + 0.3, o], [x, U + 0.6, o - s * 0.06], [x, U + 0.74, o - s * 0.22], [x, U + (r > 0.1 ? 0.75 : 1.1), z - s * 0.02]], r, col, 20); w._free = false;
    flange(w, K, x, Y + 0.75, o, 'y', r); flange(w, K, x, Y + 1.45, o, 'y', r); w._free = true; K.rod([x, Y + 0.8, o], [x, Y + 1.4, o], r * 1.35, r * 1.35, '#3f5f72', { seg: 24 }); K.rod([x, Y + 1.1, o], [x, Y + 1.1, o + s * 0.42], r * 0.7, r * 0.45, '#3f5f72', { seg: 18 }); for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI, b = (i + 1) / 16 * 2 * PI, q = 0.2; K.rod([x + Math.cos(a) * q, Y + 1.1 + Math.sin(a) * q, o + s * 0.5], [x + Math.cos(b) * q, Y + 1.1 + Math.sin(b) * q, o + s * 0.5], 0.016, 0.016, '#a03a2c', { seg: 8 }); if (i % 4 === 0) K.rod([x, Y + 1.1, o + s * 0.5], [x + Math.cos(a) * q, Y + 1.1 + Math.sin(a) * q, o + s * 0.5], 0.012, 0.012, '#a03a2c', { seg: 6 }); } K.rod([x, Y + 1.1, o + s * 0.38], [x, Y + 1.1, o + s * 0.53], 0.02, 0.02, '#a5a498', { seg: 8 }); w._free = false; gauge(w, K, x + r + 0.1, Y + 1.75, o, 0, s, 0.075, 0.1); w.C(x, Y, o, r * 2 + 0.1, U - Y, r * 2 + 0.1, 'metal', { visible: false });
    T.film([[x - 0.9, Y + 0.02, o - 0.9], [x + 0.9, Y + 0.02, o - 0.9], [x + 0.9, Y + 0.02, o + 0.9], [x - 0.9, Y + 0.02, o + 0.9]], '#2a1c12', 0.36);
  }
  // deluge cannons at the corners of the yellow frame, hose reels beside them
  for (const [x, z] of [[34.6, -0.8], [73.8, -1.0], [73.6, -43.0], [34.4, -42.8]]) monitor(w, K, x, z, 54, -24); reel(w, K, 36.4, -43.4, 'x'); reel(w, K, 71.6, 0.0, 'x');
  // hoses across the floor: from the reel to the launcher, from the ground-power set to its socket
  const lay = (P, r, col) => { const V = []; for (let i = 0; i < P.length - 1; i++) { const q = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]; for (let k = 0; k < 7; k++) { const t = k / 7; V.push([0, 1].map((j) => 0.5 * (2 * q[1][j] + (q[2][j] - q[0][j]) * t + (2 * q[0][j] - 5 * q[1][j] + 4 * q[2][j] - q[3][j]) * t * t + (3 * q[1][j] - q[0][j] - 3 * q[2][j] + q[3][j]) * t ** 3))); } } V.push(P[P.length - 1]); w._free = true; T.tube(V.map(([a, b]) => [a, Y + r + 0.012, b]), r, col, 10); w._free = false; for (let i = 0; i < V.length - 1; i++) { const [a, b] = V[i], [c, d] = V[i + 1], l = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / l * r * 2.1, nz = (c - a) / l * r * 2.1; T.film([[a - nx, Y + 0.022, b - nz], [c - nx, Y + 0.022, d - nz], [c + nx, Y + 0.022, d + nz], [a + nx, Y + 0.022, b + nz]], '#0c0a08', 0.5); } };
  lay([[36.6, -42.9], [37.9, -40.4], [36.9, -37.6], [38.6, -35.6], [40.4, -34.2]], 0.035, '#8a8069'); lay([[71.4, -0.6], [69.6, -2.4], [70.8, -4.8], [68.4, -5.4], [66.8, -7.0]], 0.035, '#8a8069');
  for (let i = 0; i < 3; i++) lay([[78.4 - i * 0.16, -12.4], [75.4, -12.2 - i * 0.17], [72.2, -13.6 - i * 0.2], [69.6, -13.2 - i * 0.16], [66.6, -13.4 - i * 0.18]], 0.045, i === 1 ? '#5a2f22' : '#1b1d1d');
  // east flank: the ground-power set, bottles in their cage, a tool cart; what the last shift left lying
  if (has('genset')) w.solid('genset', 79.6, Y, -12.4, PI / 2); else w.C(79.6, Y, -12.4, 1.4, 1.5, 2.6, 'metal'); cabinet(w, K, T, 70.6, -17.6, 'e', 1.5, 1.8, '#7c8a84', '機体電源 切替');
  for (let i = 0; i < 5; i++) if (has('gascyl')) w.props.add('gascyl', 70.45, Y, -21.0 - i * 0.3, i); w._free = true; for (const y of [0.45, 1.15]) for (const [a, b, c, d] of [[70.2, -20.75, 70.75, -20.75], [70.75, -20.75, 70.75, -22.45], [70.75, -22.45, 70.2, -22.45], [70.2, -22.45, 70.2, -20.75]]) K.bar([a, Y + y, b], [c, Y + y, d], 0.045, '#a08a3a'); for (const a of [70.2, 70.75]) for (const b of [-20.75, -22.45]) K.bar([a, Y, b], [a, Y + 1.35, b], 0.05, '#a08a3a'); w._free = false; w.B(70.15, Y, -22.5, 70.8, Y + 1.45, -20.7, 'metal', { visible: !has('gascyl') });
  put('toolchest', 37.4, -33.4, -PI / 2, 0.55, 1.0, 0.8); put('spool', 50.4, 2.9, 0.4, 1.4, 1.35, 1.4, 'wood'); put('pallet', 68.8, 5.6, 0.2, 1.2, 0.15, 1.0, 'wood'); if (has('cables')) { w.props.add('cables', 40.0, Y, -31.2, 0.7); w.props.add('cables', 71.4, Y, -15.4, 2.2); } if (has('jerrycan')) for (let i = 0; i < 3; i++) w.props.add('jerrycan', 78.2 + i * 0.32, Y, -14.9, 0.2 * i);
  for (const [x, z] of [[36.0, -41.0], [36.1, -2.8], [72.0, -40.9], [47.0, 0.4], [61.6, 0.6], [41.6, -45.9], [66.4, -46.2], [78.9, -28.6]]) if (has('cone')) w.props.add('cone', x, Y, z, w.hash(x, z) * 6);
  // foot of every post: anchor bolts have bled, grout is stained, a drip pan below the joints
  for (const x of [43, 65]) for (const z of [-35, -22, -9]) { for (const [a, b, c, d, al] of [[-2.6, -2.9, 2.6, -1.9, [0, 0, 0.7, 0.7]], [-2.6, 1.9, 2.6, 2.9, [0.7, 0.7, 0, 0]], [-2.7, -1.9, -1.8, 1.9, [0, 0.7, 0.7, 0]], [1.8, -1.9, 2.7, 1.9, [0.7, 0, 0, 0.7]]]) T.film([[x + a, Y + 0.018, z + b], [x + c, Y + 0.018, z + b], [x + c, Y + 0.018, z + d], [x + a, Y + 0.018, z + d]], '#241811', al); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const u = z - 1.15 + i * 0.77, X = x + s * 1.812; T.film([[X, Y + 0.5, u - 0.07], [X, Y + 0.5, u + 0.07], [X, Y + 0.05, u + 0.12], [X, Y + 0.05, u - 0.12]], '#5a2c14', [0.8, 0.8, 0.15, 0.15]); } }
}
