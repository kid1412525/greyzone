// ============================================================
// GREYZONE — 灰沢ダム: the relief model in the lobby of the office (1 : 125).
// Cut from the same ground the map stands on, turned so that visitors look up the valley at the dam: flocked woods, painted
// roads, resin water, white plaster for everything that was built. Somebody has planned a fight on it: pins and thread.
// ============================================================
import { groundY, roadDist, canopyG, riverX, RIVER_Y, LAKE, HWL, DAM } from './dam-terrain.js';
import { mulberry32 } from '../noise.js';

const S = 1 / 125, V = S * 0.95, LOW = -2, ZC = -27.5, rgb = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Model on a base whose top is the rectangle x0…x1, z0…z1 at height y. */
export function damModel(K, x0, z0, x1, z1, y) {
  const was = K.region, R = mulberry32(125); K.region = 'in:model'; const B = K.b('solid'), W = K.b('plank'), G = K.b('glass'), St = K.b('steel'), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, Y0 = y + 0.02;
  const E = (X, Y, Z) => [cx - X * S, Y0 + (Y - LOW) * V, cz - (Z - ZC) * S], bx = (X0, Ya, Z0, X1, Yb, Z1, c, b = B) => { const p = E(X0, Ya, Z0), q = E(X1, Yb, Z1); b.box(Math.min(p[0], q[0]), p[1], Math.min(p[2], q[2]), Math.max(p[0], q[0]), q[1], Math.max(p[2], q[2]), c); };
  // ---- relief: 2 cm grid
  const nx = Math.round((x1 - x0) / 0.02), nz = Math.round((z1 - z0) / 0.02), P = [], C = [], c = { wood: rgb('#3c5a34'), wood2: rgb('#6b8244'), grass: rgb('#939a5e'), bare: rgb('#b3a486'), rock: rgb('#a19a8a'), road: rgb('#d2ccba'), gravel: rgb('#b9b2a0') };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const mx = x0 + (i / nx) * (x1 - x0), mz = z0 + (j / nz) * (z1 - z0), X = (cx - mx) / S, Z = ZC - (mz - cz) / S, h = Math.max(LOW + 0.3, groundY(X, Z)), e = Math.max(Math.abs(groundY(X + 2, Z) - groundY(X - 2, Z)), Math.abs(groundY(X, Z + 2) - groundY(X, Z - 2))) / 4, cv = canopyG(X, Z), rd = roadDist(X, Z), t = R();
    let col = e > 1.05 ? c.rock : c.grass, up = 0; if (Z > DAM.z1 && h > LAKE - 1 && h < HWL) col = c.bare; else if (Math.abs(X - riverX(Z)) < 14 && h < 1.2 && Z < 12) col = c.gravel; else if (cv > 0.22 && rd > 1.2) { col = mix(c.wood, c.wood2, t * t); up = (0.7 + 2.2 * R()) * Math.min(1, cv * 1.6); } if (rd < 0.4) col = c.road;
    P.push([mx, Y0 + (h - LOW + up) * V, mz]); C.push(col.map((v) => v * (0.88 + 0.2 * R())));
  }
  const at = (i, j) => P[Math.min(nz, Math.max(0, j)) * (nx + 1) + Math.min(nx, Math.max(0, i))], N = P.map((_, k) => { const i = k % (nx + 1), j = Math.floor(k / (nx + 1)), a = at(i - 1, j), b = at(i + 1, j), d = at(i, j - 1), f = at(i, j + 1), gx = (b[1] - a[1]) / (b[0] - a[0]), gz = (f[1] - d[1]) / (f[2] - d[2]), l = Math.hypot(gx, 1, gz); return [-gx / l, 1 / l, -gz / l]; });
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i, q = [k, k + nx + 1, k + nx + 2, k + 1]; for (const m of [0, 1, 2, 0, 2, 3]) { const v = q[m]; B._v(P[v], ...N[v], C[v], [0, 0]); } }
  // cut edges: plaster, with the layers it was built up from
  const edge = (a, b, n) => { const f = Y0 - 0.02, k = 0.04; for (let v = f; v < Math.max(a[1], b[1]); v += k) { const ta = Math.min(a[1], v + k), tb = Math.min(b[1], v + k); if (ta <= v && tb <= v) break; const c2 = Math.round((v - f) / k) % 2 ? '#d5cfbf' : '#c6bfad'; B.quad([a[0] + n[0], v, a[2] + n[1]], [b[0] + n[0], v, b[2] + n[1]], [b[0] + n[0], Math.max(v, tb), b[2] + n[1]], [a[0] + n[0], Math.max(v, ta), a[2] + n[1]], c2); } };
  for (let i = 0; i < nx; i++) { edge(at(i, nz), at(i + 1, nz), [0, 0]); edge(at(i + 1, 0), at(i, 0), [0, 0]); } for (let j = 0; j < nz; j++) { edge(at(0, j), at(0, j + 1), [0, 0]); edge(at(nx, j + 1), at(nx, j), [0, 0]); }
  // ---- water: cast resin
  const sheet = (Y, Z0, Z1, col) => { const a = E(125, Y, Z0), b = E(-125, Y, Z1); G.quad([Math.min(a[0], b[0]), a[1], Math.max(a[2], b[2])], [Math.max(a[0], b[0]), a[1], Math.max(a[2], b[2])], [Math.max(a[0], b[0]), a[1], Math.min(a[2], b[2])], [Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2])], col); }; sheet(LAKE + 0.4, DAM.z1 - 1, 85, '#1f4a52'); for (let z = -146; z < 8; z += 6) { const Y = RIVER_Y + 0.5, a = riverX(z), b = riverX(z + 6), p = E(a + 9, Y, z), q = E(a - 9, Y, z), r = E(b - 9, Y, z + 6), t = E(b + 9, Y, z + 6); G.quad(p, q, r, t, '#3a6a6c'); }
  // ---- the dam, white plaster: section drawn once, pulled along the crest; gate piers, gates, spillway, stilling basin
  const w = '#dedcd2', sec = [[44, -2], [44, 36.4], [36, 36.4], [36, 33], [10, 2], [10, -2]]; for (let i = 1; i < sec.length; i++) { const [za, ya] = sec[i - 1], [zb, yb] = sec[i]; B.quad(E(-70, ya, za), E(70, ya, za), E(70, yb, zb), E(-70, yb, zb), i === 4 ? '#d3d1c6' : w); }
  for (let k = 0; k < 5; k++) { const f = (k + 1) / 6, Z = 36 - 26 * f, Y = 33 - 31 * f; bx(-70, Y, Z - 0.15, 70, Y + 0.35, Z + 0.15, '#b9b7ab'); } B.quad(E(-14, 30.6, 34), E(14, 30.6, 34), E(14, 1.4, 9.6), E(-14, 1.4, 9.6), '#c2c0b5'); for (const X of [-14.6, -5, 4.2, 13.8]) { bx(X, 24, 31, X + 0.9, 43, 41, w); } for (const X of [-13.7, -4.1, 5.1]) bx(X, 29, 35.6, X + 8.7, 36.6, 36.4, '#a4452e'); bx(-15.5, 43, 34, 15.5, 44.6, 41, w); bx(-15.5, 44.6, 36, -9, 48, 40, '#c9c7bc'); for (const X of [-15, 14]) bx(X, -1, -16, X + 1, 6, 11, w);
  for (const X of [33, -33]) bx(X - 4, 36, 30, X + 4, 40.4, 36, w); for (const s of [-1, 1]) bx(-70, 36.4, s > 0 ? 43.4 : 36, 70, 37.6, s > 0 ? 44 : 36.6, w);
  // ---- everything else that was built
  const hs = [[24, 0, -78, 48, 13.5, -52, '#8b9a92'], [48, 0, -78, 56.2, 9, -52, '#8b9a92'], [-104, 36, 18, -84, 44, 30, '#97938a'], [84, 36, 30, 90, 39, 34, '#97938a'], [-104, 14, -78, -80, 22.6, -70, '#a39e92'], [-104, 14, -62, -80, 22.6, -54, '#a39e92'], [-100, 14, -46, -76, 19, -36.6, '#6e6a62'], [-96, 20.6, -124, -88, 25, -118, '#5d5a55'], [99, 36, -70, 104, 40, -62, '#8b9a92'], [57, 0, -101, 65, 3.4, -94.5, '#8b9a92'], [-88, 32, 78, -80, 36, 85, '#7c6a58'], [-50, 1, -60, -43, 4, -56.4, '#a9aea8'], [28, 2, -3, 32, 5, 1, '#97938a']];
  for (const [a, ya, z, b, yb, zz, roof] of hs) { const X0 = Math.max(-124, a), X1 = Math.min(124, b); bx(X0, ya - 1, z, X1, yb, zz, '#e6e3d9'); bx(X0 - 0.5, yb, z - 0.5, X1 + 0.5, yb + 0.7, zz + 0.5, roof); }
  bx(-22, 0.2, -46.7, 1, 1.3, -41.3, w); bx(48.8, 35.2, 44, 51.2, 36.6, 56, w); { const p = E(50, 12, 58); B.cyl(p[0], p[1], p[2], 3.6 * S, 34 * V, w, { seg: 18 }); B.cyl(p[0], p[1] + 34 * V, p[2], 4.2 * S, 1.2 * V, '#97938a', { seg: 18 }); } B.tube([E(99, 37, -66), E(84, 24, -66), E(66, 6, -66), E(56, 2, -66)], 1.5 * S, '#b2553a', 8); for (let i = 0; i < 6; i++) { const p = E(38 + i * 4, 0, -108 - (i % 2) * 8); St.bar(p, [p[0], p[1] + 9 * V, p[2]], 0.003, '#8d938f'); }
  // ---- frame, four posts of the lost acrylic cover, its last splinters
  for (const [a, b, d, e] of [[x0 - 0.035, z0 - 0.035, x1 + 0.035, z0], [x0 - 0.035, z1, x1 + 0.035, z1 + 0.035], [x0 - 0.035, z0, x0, z1], [x1, z0, x1 + 0.035, z1]]) W.box(a, y - 0.01, b, d, y + 0.06, e, '#6d5236');
  const top = y + 0.82; for (const x of [x0 - 0.018, x1 + 0.018]) for (const z of [z0 - 0.018, z1 + 0.018]) St.box(x - 0.011, y + 0.05, z - 0.011, x + 0.011, top, z + 0.011, '#a7aba4'); for (const z of [z0 - 0.018, z1 + 0.018]) St.box(x0 - 0.03, top, z - 0.011, x1 + 0.03, top + 0.02, z + 0.011, '#a7aba4'); for (const x of [x0 - 0.018, x1 + 0.018]) St.box(x - 0.011, top, z0 - 0.03, x + 0.011, top + 0.02, z1 + 0.03, '#a7aba4');
  for (const [x, z, a, h] of [[x0, z1 + 0.018, 0.16, 0.24], [x1, z1 + 0.018, -0.22, 0.15], [x1, z0 - 0.018, -0.3, 0.34], [x0, z0 - 0.018, 0.2, 0.42]]) { G.tri([x, y + 0.06, z], [x + a, y + 0.06, z], [x, y + 0.06 + h, z], '#9fb0b0'); G.tri([x, top, z], [x + a * 0.6, top, z], [x, top - h * 0.5, z], '#9fb0b0'); }
  for (let i = 0; i < 16; i++) { const X = (R() - 0.5) * 210, Z = ZC + (R() - 0.5) * 190, p = E(X, Math.max(groundY(X, Z), Z > 44 ? LAKE : -1) + 3, Z), s = 0.015 + R() * 0.045, a = R() * 6; G.tri(p, [p[0] + Math.cos(a) * s, p[1] + 0.006, p[2] + Math.sin(a) * s], [p[0] + Math.cos(a + 0.9) * s * 0.8, p[1] - 0.004, p[2] + Math.sin(a + 0.9) * s * 0.8], '#b4c4c2'); }
  // ---- the plan somebody made on it: pins, flags, red thread
  const pins = [[-40, -44, 'r'], [-6, -44, 'b'], [30, -46, 'r'], [60, -97, 'r'], [-88, -34, 'b'], [-60, 40, 'r'], [6, 40, 'b'], [80, 34, 'r'], [-118, -20, 'b'], [-40, -120, 'b']], tip = pins.map(([X, Z, k], i) => { const p = E(X, groundY(X, Z), Z), h = 0.09 + (i % 3) * 0.02, q = [p[0], p[1] + h, p[2]], col = k === 'r' ? '#c22a1c' : '#2a55a8'; St.bar(p, q, 0.0024, '#c9ccc6'); B.cyl(q[0], q[1] - 0.003, q[2], 0.0055, 0.009, col, { seg: 8 }); if (i % 2) B.quad([q[0], q[1] - 0.034, q[2]], [q[0] + 0.045, q[1] - 0.03, q[2] + 0.006], [q[0] + 0.045, q[1] - 0.006, q[2] + 0.006], [q[0], q[1] - 0.004, q[2]], col); return q; });
  for (const [a, b] of [[8, 4], [4, 0], [9, 0], [0, 1], [1, 2], [2, 3], [5, 6], [6, 7]]) { const p = tip[a], q = tip[b], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.012, (p[2] + q[2]) / 2]; B.tube([p, m, q], 0.0012, a > 7 || b > 3 ? '#2a55a8' : '#b8261a', 4); }
  K.region = was;
}
