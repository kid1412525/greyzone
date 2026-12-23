// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: the pressurised base (rooms, dome, corridors, basement) and its outer shells.
// Plan, levels and room list: docs/map-space-design.md. All coordinates are inner wall faces; walls are 0.3 m thick.
// ============================================================
import { clamp, lerp } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { B1Y, B1, TRENCH, groundH } from './space-terrain.js';
import { buildShell } from './space-shell.js';
import { habStructure } from './space-hab.js';
import { opsStructure, opsCorridors } from './space-ops.js';
import { sciStructure } from './space-sci.js';
import { powStructure } from './space-pow.js';

const PI = Math.PI;
export const DOME = { r: 17.0, base: 2.7, cy: -6.2, R: 19.4 };       // geodesic cap: sphere centre height, radius
export const F2 = 4.4, RF = 8.8;                                     // operations building: 2F, roof
const door = (at, w = 1.8, h = 2.35, o = {}) => ({ at, w, h, kind: 'door', half: true, ...o });
const win = (at, w, y = 1.0, h = 1.25, o = {}) => ({ at, w, y, h, kind: 'win', ...o });

export function buildBase(w, K, rt) {
  structure(w, K, rt);
  dome(w, K, rt);
  basement(w, K, rt);
  breach(w, K, rt);
  buildShell(w, K, rt);
}

// ------------------------------------------------------------ rooms
function structure(w, K, rt) {
  const WARM = [1.0, 0.985, 0.955], COOL = [0.95, 0.985, 1.02], GREYW = [0.80, 0.81, 0.83];
  const Z = (id, name, o) => K.defZone(id, name, o), D = (axis, fixed, at, wd = 1.8, h = 2.35, o = {}) => rt.addDoor({ axis, fixed, at, w: wd, h, ...o });
  // ---- corridors around the dome
  K.region('core');
  opsCorridors(w, K);

  // ---- habitat (space-hab.js)
  habStructure(w, K); K.region('hab');
  Z('link', '南西連絡路', { light: 0.6 }); corridor(K, -29, 15.3, -25, 44, { band: [1.36, 0.10, '#b9622c'], noWall: 'n', ops: { n: [door(-27, 2.2)], e: [{ at: 42, w: 3.4, h: 2.45, kind: 'open', half: true }], w: [win(24, 1.8), win(34, 1.8)] }, I: 1.9 });
  corridor(K, -24.7, 40, -20.3, 44, { noWall: 'we', ops: { w: [{ at: 42, w: 3.4, h: 2.45, kind: 'open', half: true }], e: [door(42)] }, I: 1.9 });

  // ---- science wing (space-sci.js; aux grid: dark until the reactor runs)
  sciStructure(w, K);

  // ---- operations (space-ops.js)
  opsStructure(w, K);
  w.B(-16.3, RF - 0.4, -58.3, 16.3, RF, -34, 'metal', { visible: false });

  // ---- power building and its basement (space-pow.js)
  powStructure(w, K);

  // ---- airlocks: [id, name, rect, inner door, outer door]
  K.region('locks');
  const AL = [
    ['A1', '北エアロック', [-2, -63.6, 2, -58.3], ['x', -58.15, 0], ['x', -63.75, 0]], ['A2', '西エアロック', [-72, -2, -66.6, 2], ['z', -66.3, 0], ['z', -72.15, 0]],
    ['A3', '格納庫エアロック', [16.3, -50.3, 23.9, -46.3], ['z', 16.15, -48.3], ['z', 24.05, -48.3]], ['A3b', '格納庫南エアロック', [43, -34, 47, -29], ['x', -28.85, 45], ['x', -34.15, 45]],
    ['A4', '南エアロック', [-2, 66.6, 2, 71.6], ['x', 66.3, 0], ['x', 71.75, 0]], ['A5', '東エアロック', [58.3, -2, 63.5, 2], ['z', 58.15, 0], ['z', 63.65, 0]],
    ['A6', '緊急隔壁', [47.5, 2.3, 51.5, 6.3], ['x', 2.15, 49.5], ['x', 6.45, 49.5]], ['A8', '搬送路エアロック', [48, 50, 53.5, 55], ['z', 47.85, 52.5], ['z', 53.65, 52.5]],
  ];
  for (const [id, name, [x0, z0, x1, z1], inn, out] of AL) {
    const b1 = id === 'A8', y0 = b1 ? B1Y : 0, h = b1 ? 4.2 : 3.0, dw = b1 ? 3.6 : 2, dh = b1 ? 2.9 : 2.35; Z(id, name, { power: null, light: 0.8 });
    const ops = {}; for (const [axis, fixed, at] of [inn, out]) { const s = axis === 'x' ? (Math.abs(fixed - z0) < 1 ? 'n' : 's') : Math.abs(fixed - x0) < 1 ? 'w' : 'e'; (ops[s] ||= []).push(door(at, dw, dh, { half: true })); }
    const shared = { A1: 's', A2: 'e', A3: 'we', A3b: 's', A4: 'n', A5: 'w', A6: 'n', A8: 'w' }[id]; K.room({ x0, z0, x1, z1, y0, h, noWall: shared, ops, style: { mods: [0, 3, 2, 0], tint: [0.86, 0.87, 0.88], ch: 0.4, ribs: false, floorTint: [0.9, 0.9, 0.92] } });
    const ax = inn[0] === 'x' ? 'z' : 'x'; K.strips(x0, z0, x1, z1, y0 + h, { along: ax, lines: [0.5], I: 2.3, every: 5, col: '#f2f6ff', em: false });
    const a = rt.addDoor({ axis: inn[0], fixed: inn[1], at: inn[2], w: dw, h: dh, y0, lock: id, inner: true }), c = rt.addDoor({ axis: out[0], fixed: out[1], at: out[2], w: dw, h: dh, y0, lock: id, outer: true }); rt.addLock({ id, name, rect: { x0, z0, x1, z1 }, y0, inner: a, outer: c, zone: K.zone });
  }
  // ---- ordinary sliding doors
  D('x', -34.15, 0, 3, 2.5); D('x', 30.15, 0, 3, 2.45); D('z', 24.15, 0, 3, 2.45);
  for (const x of [-26, -38, -50]) D('x', -2.15, x); D('x', 2.15, -27, 3, 2.45); D('x', 2.15, -42.5, 2); D('x', 2.15, -56.5, 2); D('x', 15.15, -27, 2.2); D('z', -20.15, 42);
  D('x', -2.15, 33, 3, 2.45); D('x', -2.15, 47, 2); D('x', 2.15, 33, 2); D('x', -17.15, 45, 2);
  for (const z of [-40, -52]) D('z', -6.15, z); D('z', 6.15, -40); D('x', -43.85, 2, 2, 2.35, { y0: F2 }); for (const x of [-15, 15]) D('x', 37.85, x, 2);
}

/** Standard corridor: panelled, two light lines along the chamfers, handrails. */
function corridor(K, x0, z0, x1, z1, o = {}) {
  const ax = x1 - x0 >= z1 - z0, h = o.h || 3.2; K.room({ x0, z0, x1, z1, h, noWall: o.noWall, noFace: o.noFace, noCh: o.noCh, ops: o.ops, style: { mods: [0, 3, 1, 5, 2, 4, 0], ch: 0.62, band: o.band, ...o.style } });
  K.strips(x0, z0, x1, z1, h, { along: ax ? 'x' : 'z', lines: [0.5], I: o.I || 3.1, w: 0.18, every: 2.4 });
}

/** Steps with side stringers and hand rails; `dir` n/s/e/w climbs that way from (x, z). */
export function stairs(w, K, x, z, dir, wd, y0, y1) {
  const n = Math.ceil((y1 - y0) / 0.24), sr = (y1 - y0) / n, run = 0.32, d = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[dir], s = [-d[1], d[0]], tag = w._tag; w._tag = 'stairs';
  for (let i = 0; i < n; i++) { const a = i * run, b = (i + 1) * run, t = y0 + (i + 1) * sr, p = [x + d[0] * a - s[0] * wd / 2, z + d[1] * a - s[1] * wd / 2], q = [x + d[0] * b + s[0] * wd / 2, z + d[1] * b + s[1] * wd / 2], X0 = Math.min(p[0], q[0]), X1 = Math.max(p[0], q[0]), Z0 = Math.min(p[1], q[1]), Z1 = Math.max(p[1], q[1]); w.B(X0, Math.max(y0, t - 0.6), Z0, X1, t, Z1, 'metal', { visible: false }); K.box('grate', X0 + 0.04, t - 0.045, Z0, X1 - 0.04, t - 0.005, Z1, { bev: 0, col: '#c8cccf' }); const nose = dir === 'n' ? [X0, t - 0.05, Z1 - 0.03, X1, t, Z1 + 0.01] : dir === 's' ? [X0, t - 0.05, Z0 - 0.01, X1, t, Z0 + 0.03] : dir === 'e' ? [X0 - 0.01, t - 0.05, Z0, X0 + 0.03, t, Z1] : [X1 - 0.03, t - 0.05, Z0, X1 + 0.01, t, Z1]; K.box('paint', ...nose, { bev: 0.006, col: '#d6a51e' }); }
  w._tag = tag; const L = n * run; for (const e of [-1, 1]) { const o = [x + s[0] * wd / 2 * e, z + s[1] * wd / 2 * e], P = (a, y) => [o[0] + d[0] * a, y, o[1] + d[1] * a]; K.bar('paint', P(-0.1, y0 - 0.02), P(L, y1 - 0.12), 0.05, '#4a5058', 0.30); K.tube('paint', [P(0.05, y0 + 0.95), P(L, y1 + 0.95), P(L + 0.3, y1 + 0.95)], 0.022, { col: '#d6a51e', seg: 8 }); for (let k = 0; k <= 4; k++) { const a = L * k / 4; K.bar('paint', P(a, y0 + (y1 - y0) * k / 4), P(a, y0 + (y1 - y0) * k / 4 + 0.95), 0.035, '#5a6068'); } }
  return L;
}
/** Guard rail along points [x, z]… at floor height y (collides, no nav). */
export function railing(w, K, P, y, o = {}) {
  for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.4)); w.B(Math.min(ax, bx) - 0.04, y, Math.min(az, bz) - 0.04, Math.max(ax, bx) + 0.04, y + 1.05, Math.max(az, bz) + 0.04, 'metal', { visible: false, noBullet: true });
    for (let k = 0; k <= n; k++) { const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n); K.cyl('paint', x, y, z, 0.022, 1.04, { col: '#5a6068', seg: 8, bev: 0 }); K.cyl('steel', x, y, z, 0.05, 0.02, { seg: 8, bev: 0 }); } for (const [h, r, c] of [[1.05, 0.024, o.col || '#d6a51e'], [0.72, 0.014, '#6a7078'], [0.40, 0.014, '#6a7078']]) K.tube('paint', [[ax, y + h, az], [bx, y + h, bz]], r, { col: c, seg: 8 }); K.box('paint', Math.min(ax, bx) - 0.01, y, Math.min(az, bz) - 0.01, Math.max(ax, bx) + 0.01, y + 0.12, Math.max(az, bz) + 0.01, { bev: 0, col: '#5a6068' }); }
}

// ------------------------------------------------------------ basement ceilings, earth cover, open cutting to the mine
function basement(w, K, rt) {
  const S = { visible: false }; K.region('b1');
  // life-support hall: beams + ceiling
  K.use('life'); const Y = B1Y + 4.9; K.face('conc', [-46, Y, 41], [27.7, 0, 0], [0, 0, 20], { col: '#ffffff', step: 1.6 }); for (let i = 0; i < 6; i++) { const x = -44 + i * 5; K.box('conc', x - 0.28, Y - 0.55, 41, x + 0.28, Y + 0.02, 61, { bev: 0.04, col: '#f2f2f2', step: 1.6 }); }
  const LIT = ['1,45.5', '3,45.5', '0,51', '2,51', '4,51', '4,56.5']; for (let i = 0; i < 5; i++) for (const z of [45.5, 51, 56.5]) { const x = -41.5 + i * 5, on = LIT.includes(i + ',' + z); K.box('paint', x - 0.75, Y - 0.32, z - 0.17, x + 0.75, Y - 0.2, z + 0.17, { col: '#565c63', bev: 0.015 }); K.glow(x - 0.68, Y - 0.335, z - 0.11, x + 0.68, Y - 0.318, z + 0.11, on ? '#fff4e0' : '#8f9499', { k: on ? 2.6 : 0.12 }); for (const e of [-0.6, 0.6]) K.bar('paint', [x + e, Y - 0.2, z], [x + e, Y, z], 0.02, '#565c63'); if (on) K.lamp(x, Y - 0.4, z, 15, '#ffefd6', { dir: [0, -1, 0], len: [1.2, 0], r: 13 }); if ((i + (z === 51 ? 1 : 0)) % 2 === 0 && z !== 51) { K.glow(x - 0.1, Y - 0.62, 41.02, x + 0.1, Y - 0.46, 41.1, '#ff3418', { em: true, k: 2.6 }); K.lamp(x, Y - 0.7, z, 0.9, '#ff3a1c', { em: true, r: 10 }); } if (z === 51 && i % 2 === 0) K.lamp(x, Y - 0.5, z, 2.6, '#cfe0ff', { em: true, r: 12 }); }
  w.B(-46.4, Y, 40.6, -18, 0, 61.4, 'concrete', S); w.B(17.9, B1Y + 4.2, 48.9, 54, 0, 56.1, 'concrete', S);
  // cutting: floor, retaining walls, coping, portal
  K.out(); K.region('xcut'); const T = TRENCH, floorY = (x) => Math.min(B1Y, Math.max(groundH(x, T.z0 + 0.5), groundH(x, T.z1 - 0.5), groundH(x, (T.z0 + T.z1) / 2)));
  for (let x = T.x0; x < T.x1 + 1.5; x += 1) for (let z = T.z0 - 0.6; z < T.z1 + 0.6; z += 1.64) { const h = (a, b) => Math.min(B1Y, groundH(a, b)) + 0.015; K.quad('pad', [x, h(x, z + 1.64), z + 1.64], [x + 1, h(x + 1, z + 1.64), z + 1.64], [x + 1, h(x + 1, z), z], [x, h(x, z), z], [0.92, 0.92, 0.92]); }
  for (const [z, s] of [[T.z0, 1], [T.z1, -1]]) for (let x = T.x0; x < T.x1 + 0.5; x += 1) { const top = (q) => groundH(q, z - s * 0.9) + 0.28, a = top(x), b = top(x + 1), y0 = B1Y - 0.3, P = (q, y, k) => [q, y, z + s * k]; if (Math.max(a, b) < B1Y + 0.5) continue;
    const f = s > 0 ? [P(x, y0, 0), P(x + 1, y0, 0), P(x + 1, b, 0), P(x, a, 0)] : [P(x + 1, y0, 0), P(x, y0, 0), P(x, a, 0), P(x + 1, b, 0)]; K.quad('printed', ...f, '#e2e0da'); const c = [P(x, a, 0.06), P(x + 1, b, 0.06), P(x + 1, b, -1.35), P(x, a, -1.35)]; if (s > 0) K.quad('pad', ...c, [0.99, 0.99, 0.98]); else K.quad('pad', c[1], c[0], c[3], c[2], [0.99, 0.99, 0.98]); const g = [P(x, a - 0.22, 0.06), P(x + 1, b - 0.22, 0.06), P(x + 1, b, 0.06), P(x, a, 0.06)]; if (s > 0) K.quad('pad', ...g, [0.99, 0.99, 0.98]); else K.quad('pad', g[1], g[0], g[3], g[2], [0.99, 0.99, 0.98]); const o = [P(x + 1, b - 0.6, -1.35), P(x, a - 0.6, -1.35), P(x, a, -1.35), P(x + 1, b, -1.35)]; if (s > 0) K.quad('pad', ...o, [0.99, 0.99, 0.98]); else K.quad('pad', o[1], o[0], o[3], o[2], [0.99, 0.99, 0.98]);
    w.B(x, B1Y - 1, z - s * 0.02, x + 1, Math.max(a, b), z - s * 1.35, 'concrete', S); if (x % 3 === 0) { K.box('printed', x - 0.18, y0, z - 0.02 * s, x + 0.18, a - 0.24, z + s * 0.22, { bev: 0.03, col: '#cfcdc7', step: 3 }); } }
  for (const [z, s] of [[T.z0, 1], [T.z1, -1]]) { const P = []; for (let x = T.x0; x <= T.x1 - 3; x += 2) P.push([x, z - s * 0.3]); railRun(w, K, P, (x) => groundH(x, z - s * 0.9) + 0.28); }
  // portal
  { const x = T.x0, z0 = T.z0, z1 = T.z1, zc = 52.5, y0 = B1Y, dw = 3.6, dh = 2.9, F = (a, b, c, d) => K.face('printed', [x, b, c === undefined ? 0 : d], [0, 0, c - d], [0, a - b, 0], { col: '#e2e0da', step: 3 }); F(0.7, y0 - 0.3, z0, zc - dw / 2); F(0.7, y0 - 0.3, zc + dw / 2, z1); F(0.7, y0 + dh, zc - dw / 2, zc + dw / 2); K.face('pad', [x - 1.4, 0.7, z1 + 0.2], [1.46, 0, 0], [0, 0, z0 - z1 - 0.4], { col: [0.99, 0.99, 0.98] }); K.box('pad', x - 1.4, -0.3, z0 - 0.2, x + 0.08, 0.7, z1 + 0.2, { col: [0.99, 0.99, 0.98], bev: 0.03, step: 3 }); w.B(x - 1.4, -0.3, z0 - 0.2, x, 0.7, z1 + 0.2, 'concrete', S); w.wall('z', x - 0.15, z0, z1, y0, 6, 0.3, 'concrete', [{ at: zc, w: dw, y0: 0, y1: dh }], S);
    for (const s of [-1, 1]) K.box('paint', x - 0.02, y0, zc + s * (dw / 2 + 0.16) - 0.16, x + 0.22, y0 + dh + 0.32, zc + s * (dw / 2 + 0.16) + 0.16, { col: '#d9a21c', bev: 0.03 }); K.box('paint', x - 0.02, y0 + dh, zc - dw / 2 - 0.3, x + 0.22, y0 + dh + 0.32, zc + dw / 2 + 0.3, { col: '#d9a21c', bev: 0.03 }); for (const s of [-1, 1]) { K.box('paint', x, y0 + dh + 0.55, zc + s * 1.4 - 0.22, x + 0.3, y0 + dh + 0.8, zc + s * 1.4 + 0.22, { col: '#4a5057', bev: 0.02 }); K.box('beacon', x + 0.3, y0 + dh + 0.59, zc + s * 1.4 - 0.17, x + 0.31, y0 + dh + 0.76, zc + s * 1.4 + 0.17, { col: [3.2, 3.0, 2.5], bev: 0 }); K.lamp(x + 0.6, y0 + dh + 0.6, zc + s * 1.4, 12, '#fff2dc', { dir: [0.8, -0.6, 0], r: 15 }); } K.sign('地下搬送路', x + 0.012, y0 + dh + 1.35, zc, Math.PI / 2, 3.4, 0.72, { sub: 'HAULAGE TUNNEL', bg: '#d9b32c', fg: '#17181a' }); }
  void rt; void floorY;
}
/** Guard rail following a height function. */
export function railRun(w, K, P, yAt, col = '#d6a51e') { for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], a = yAt(ax, az), b = yAt(bx, bz); w.B(Math.min(ax, bx) - 0.04, Math.min(a, b), Math.min(az, bz) - 0.04, Math.max(ax, bx) + 0.04, Math.max(a, b) + 1.02, Math.max(az, bz) + 0.04, 'metal', { visible: false, noBullet: true }); K.cyl('paint', ax, a, az, 0.024, 1.03, { col: '#5a6068', seg: 8, bev: 0 }); if (i === P.length - 1) K.cyl('paint', bx, b, bz, 0.024, 1.03, { col: '#5a6068', seg: 8, bev: 0 }); for (const [h, r, c] of [[1.04, 0.024, col], [0.55, 0.014, '#6a7078']]) K.tube('paint', [[ax, a + h, az], [bx, b + h, bz]], r, { col: c, seg: 8 }); } }

// ------------------------------------------------------------ the breached laboratory: roof and south wall blown out, vacuum, no gravity plates
function breach(w, K, rt) {
  const x0 = 41.3, x1 = 58, z0 = 2.3, z1 = 17, h = 3.4, S = { visible: false }, g = mulberry32(88), Hx = 50, Hz = 14.2; K.region('sci'); K.defZone('breach', '気密喪失区画', { power: 'aux', air: false, g: false, light: 0.7 });
  const noHole = (x, z) => { const a = Math.atan2(z - Hz, x - Hx), r = 4.6 + Math.sin(a * 3 + 1) * 0.7 + Math.sin(a * 7) * 0.35 + Math.sin(a * 13 + 2) * 0.2; return Math.hypot((x - Hx) * 0.86, z - Hz) > r; };
  K.room({ x0, z0, x1, z1, h, noWall: 'ns', roof: false, ceiling: false, noFace: 's', ops: { n: [{ at: 49.5, w: 4.6, h: 3.4, kind: 'none' }], e: [{ at: 10, w: 2.6, y: 1.0, h: 1.4, kind: 'win', inner: true }] }, style: { mods: [1, 7, 5, 0, 1], tint: [0.8, 0.8, 0.8], ribs: false, ch: 0.001, floorTint: [0.75, 0.75, 0.75] } });
  // ceiling + roof with the hole (0.6 m cells, torn rim)
  const C = 0.6; for (let i = 0; i * C < x1 - x0; i++) for (let j = 0; j * C < z1 - z0; j++) { const a = x0 + i * C, b = Math.min(x1, a + C), c = z0 + j * C, d = Math.min(z1, c + C), P = [[a, c], [b, c], [b, d], [a, d]].filter(([x, z]) => noHole(x, z)); if (P.length < 3) continue; const D = (q) => { const e = Math.max(0, 1 - (Math.hypot((q[0] - Hx) * 0.86, q[1] - Hz) - 4.4) / 2.2); return e * e; }, y = (q, k) => k + D(q) * 0.5; const F = P.map((q) => [q[0], y(q, h), q[1]]), R = P.map((q) => [q[0], y(q, h + 0.36), q[1]]); for (let k = 1; k < P.length - 1; k++) { K.tri('ceil', F[0], F[k], F[k + 1], '#b9bcbe'); K.out(); K.tri('hull', R[0], R[k + 1], R[k], '#e6e4df'); K.use('breach'); } }
  for (let k = 0; k < 46; k++) { const a = k / 46 * PI * 2, a2 = (k + 1) / 46 * PI * 2, r = (q) => 4.6 + Math.sin(q * 3 + 1) * 0.7 + Math.sin(q * 7) * 0.35 + Math.sin(q * 13 + 2) * 0.2 + 0.25, P = (q, y, e) => [Hx + Math.cos(q) * (r(q) + e) / 0.86, y, Hz + Math.sin(q) * (r(q) + e)]; const A = P(a, 0, 0), B = P(a2, 0, 0); if (A[2] > z1 - 0.1 || B[2] > z1 - 0.1) continue; const l = 0.25 + g() * 0.75, q = [P(a, h + 0.45, 0.1), P(a2, h + 0.45, 0.1), P(a2, h + 0.4 + l * 0.9, -l * 0.55), P(a, h + 0.4 + l * (0.6 + g() * 0.6), -l * 0.5)]; K.quad('hull', ...q, '#c9c7c2'); K.quad('hull', q[3], q[2], q[1], q[0], '#8d8f91'); }
  // broken beams, hanging cables
  for (const x of [44, 47, 53, 56]) { const zE = x === 47 || x === 53 ? 9.6 : 16.8; K.box('paint', x - 0.08, h - 0.22, z0 + (x > 46 && x < 52 ? 4.2 : 0), x + 0.08, h - 0.02, zE, { col: '#8f959b', bev: 0.01 }); if (zE < 12) K.bar('paint', [x, h - 0.12, zE], [x + (g() - 0.5), h + 0.5, zE + 1.1], 0.14, '#8f959b'); }
  for (let i = 0; i < 9; i++) { const x = 45 + g() * 10, z = 8.5 + g() * 2, L = 0.6 + g() * 1.4; K.tube('dark', [[x, h, z], [x + 0.06, h - L * 0.5, z + 0.12], [x + (g() - 0.5) * 0.4, h - L, z + 0.3 + g() * 0.4]], 0.014, { col: ['#c8601c', '#26282b', '#2b5a8a'][i % 3], seg: 5 }); }
  // south wall: two torn stubs
  const stub = (a, b, tear) => { const n = Math.round(Math.abs(b - a) / 0.4), dir = Math.sign(b - a); for (let i = 0; i < n; i++) { const u = a + dir * i * 0.4, v = u + dir * 0.4, top = (q) => { const t = Math.abs(q - a) / Math.abs(b - a); return t < 0.55 ? h : h * (1 - (t - 0.55) / 0.45 * tear) * (0.9 + 0.2 * Math.sin(q * 9)); }, l = Math.min(u, v), r = Math.max(u, v), yl = clamp(top(l), 0.12, h), yr = clamp(top(r), 0.12, h); K.quad('wall', [r, 0, z1], [l, 0, z1], [l, yl, z1], [r, yr, z1], '#c9cbcc'); K.out(); K.quad('hull', [l, -0.35, z1 + 0.34], [r, -0.35, z1 + 0.34], [r, yr + 0.02, z1 + 0.34], [l, yl + 0.02, z1 + 0.34], '#ffffff'); K.quad('paint', [l, yl, z1], [r, yr, z1], [r, yr + 0.02, z1 + 0.34], [l, yl + 0.02, z1 + 0.34], '#6d7378', null, [0, 1, 0]); K.quad('paint', [l, yl + 0.02, z1 + 0.34], [r, yr + 0.02, z1 + 0.34], [r, yr, z1], [l, yl, z1], '#6d7378', null, [0, 1, 0]); K.use('breach'); } };
  stub(x0, 45.9, 0.9); stub(x1, 54.4, 0.95); w.B(x0 - 0.3, 0, z1, 44.6, h, z1 + 0.3, 'metal', S); w.B(55.5, 0, z1, x1 + 0.3, h, z1 + 0.3, 'metal', S);
  w.B(x0 - 0.3, h, z0 - 0.3, x1 + 0.3, h + 0.3, 8.8, 'metal', S); w.B(x0 - 0.3, h, 8.8, 45, h + 0.3, z1 + 0.3, 'metal', S); w.B(55.2, h, 8.8, x1 + 0.3, h + 0.3, z1 + 0.3, 'metal', S); w.wall('x', z0 - 0.15, x0 - 0.3, x1 + 0.3, 0, h + 0.3, 0.3, 'metal', [{ at: 49.5, w: 4.0, y0: 0, y1: 3.0 }], S);
  // vestibule seen from the lab
  K.hull({ x0: 47.5, x1: 51.5, z0: 2.3, z1: 6.3, y1: 3.3, ch: 0.3, sides: 'wse', ops: { s: [{ at: 49.5, w: 2, h: 2.35, kind: 'door' }] }, bands: [[2.55, 0.12, '#d9a21c']] });
  // outer wall east side
  K.out(); K.region('xsci'); K.hull({ x0, x1, z0: 2.2, z1: z1 + 0.19, y1: 3.76, sides: 'e', roof: false, ch: 0.02, ops: { e: [{ at: 0, w: 0.01, h: 0.1, kind: 'gap' }, { at: 10, w: 2.6, y: 1.0, h: 1.4, kind: 'win' }] }, bands: [[2.62, 0.16, '#27507e']] });
  for (const [x, z, I] of [[50, 13, 3.4], [46, 11, 1.8], [54, 11, 1.8]]) { K.use('breach'); K.lamp(x, 2.6, z, I, '#c9c2b4', { em: true, r: 12 }); } K.glow(41.42, 2.5, 5.2, 41.5, 2.62, 5.5, '#ff3418', { em: true }); K.lamp(41.8, 2.5, 5.4, 1.4, '#ff3a1c', { em: true, r: 9 }); K.strips(42, 3, 47, 6.4, h, { along: 'x', lines: [0.5], I: 1.8, em: false }); void rt;
}

// ------------------------------------------------------------ dome
function dome(w, K, rt) {
  K.region('dome'); K.defZone('dome', '中央ドーム', { power: 'main', light: 1.0, rects: [] }); const { r, base, cy, R } = DOME;
  // ring wall: panels between the four gates, steel sill above
  const N = 72, gate = (a) => [0, PI / 2, PI, -PI / 2].some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.128);
  for (let i = 0; i < N; i++) {
    const a0 = i / N * PI * 2, a1 = (i + 1) / N * PI * 2, am = (a0 + a1) / 2, P = (a, q, y) => [Math.sin(a) * q, y, -Math.cos(a) * q], open = gate(am);
    if (!open) { const m = [0, 3, 0, 2, 0, 5][i % 6] / 8; K.quad('wall', P(a0, r, 0), P(a1, r, 0), P(a1, r, base), P(a0, r, base), '#ffffff', [[m, 0], [m + 0.125, 0], [m + 0.125, 1], [m, 1]], [P(a0, -1, 0), P(a1, -1, 0), P(a1, -1, 0), P(a0, -1, 0)]); w.B(Math.sin(am) * (r + 0.35) - 0.72, 0, -Math.cos(am) * (r + 0.35) - 0.72, Math.sin(am) * (r + 0.35) + 0.72, base + 0.35, -Math.cos(am) * (r + 0.35) + 0.72, 'metal', { visible: false }); }
  }
  K.torus('paint', 0, base + 0.12, 0, r + 0.1, 0.24, { seg: 72, rs: 8, col: '#8f959b' }); geodesic(w, K, cy, R, base + 0.12);
  // floor disc
  for (let i = 0; i < 48; i++) for (let j = 0; j < 12; j++) { const a0 = i / 48 * PI * 2, a1 = (i + 1) / 48 * PI * 2, q0 = r * j / 12, q1 = r * (j + 1) / 12, P = (a, q) => [Math.sin(a) * q, 0.012, -Math.cos(a) * q]; if (j) K.quad('floor', P(a0, q0), P(a1, q0), P(a1, q1), P(a0, q1), '#c4c8cc', null, [0, 1, 0]); else K.tri('floor', [0, 0.012, 0], P(a1, q1), P(a0, q1), '#c4c8cc', null, [0, 1, 0]); }
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * PI * 2, x = Math.sin(a) * (r - 0.25), z = -Math.cos(a) * (r - 0.25); if (gate(a)) continue; K.at(x, base - 0.25, z, Math.atan2(-x, -z), () => { K.glow(-0.8, -0.05, 0, 0.8, 0.02, 0.05, '#fff1dc'); }); K.lamp(x * 0.97, base - 0.3, z * 0.97, 3.4, '#fff1dc', { dir: [-x / r * 0.7, -0.7, -z / r * 0.7], r: 15 }); if (i % 4 === 0) { K.lamp(x * 0.97, base - 0.5, z * 0.97, 1.4, '#ff3a1c', { em: true, r: 16 }); } }
  void rt;
}
/** Class I geodesic cap (icosahedron, frequency 5) above the plane y = cut: struts, hubs, glass. */
function geodesic(w, K, cy, R, cut) {
  const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]], F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  // put a vertex on top
  const nrm = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, top = nrm(V[0]), ax = nrm([top[2], 0, -top[0]]), ang = Math.acos(top[1]), rot = (v) => { const c = Math.cos(ang), s = Math.sin(ang), d = ax[0] * v[0] + ax[1] * v[1] + ax[2] * v[2], cr = [ax[1] * v[2] - ax[2] * v[1], ax[2] * v[0] - ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]]; return v.map((q, i) => q * c - cr[i] * s + ax[i] * d * (1 - c)); };
  let U = V.map((v) => rot(nrm(v))); if (U[0][1] < 0.999) U = V.map((v) => { const c = Math.cos(ang), s = -Math.sin(ang), n = nrm(v), d = ax[0] * n[0] + ax[1] * n[1] + ax[2] * n[2], cr = [ax[1] * n[2] - ax[2] * n[1], ax[2] * n[0] - ax[0] * n[2], ax[0] * n[1] - ax[1] * n[0]]; return n.map((q, i) => q * c - cr[i] * s + ax[i] * d * (1 - c)); });
  const f = 5, edges = new Map(), nodes = new Map(), key = (p) => p.map((q) => Math.round(q * 200)).join(), S = (v, rad = R) => { const n = nrm(v); return [n[0] * rad, n[1] * rad + cy, n[2] * rad]; }, tris = [];
  for (const [a, b, c] of F) { const P = (i, j) => { const k = f - i - j; return S([0, 1, 2].map((q) => U[a][q] * i / f + U[b][q] * j / f + U[c][q] * k / f)); }; for (let i = 0; i < f; i++) for (let j = 0; j < f - i; j++) { tris.push([P(i, j), P(i + 1, j), P(i, j + 1)]); if (j < f - i - 1) tris.push([P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]); } }
  const clip = (p, q) => { const k = (cut - p[1]) / (q[1] - p[1]); return [p[0] + (q[0] - p[0]) * k, cut, p[2] + (q[2] - p[2]) * k]; };
  for (const T of tris) {
    const poly = []; for (let i = 0; i < 3; i++) { const p = T[i], q = T[(i + 1) % 3]; if (p[1] >= cut) poly.push(p); if ((p[1] >= cut) !== (q[1] >= cut)) poly.push(clip(p, q)); if (p[1] >= cut || q[1] >= cut) { const A = p[1] >= cut ? p : clip(p, q), B = q[1] >= cut ? q : clip(p, q), k = [key(A), key(B)].sort().join('|'); edges.set(k, [A, B]); if (p[1] >= cut) nodes.set(key(p), p); } }
    if (poly.length < 3) continue; const c = [0, 0, 0]; for (const p of poly) for (let k = 0; k < 3; k++) c[k] += p[k] / poly.length; const n = nrm([c[0], c[1] - cy, c[2]]), e1 = [poly[1][0] - poly[0][0], poly[1][1] - poly[0][1], poly[1][2] - poly[0][2]], e2 = [poly[2][0] - poly[0][0], poly[2][1] - poly[0][1], poly[2][2] - poly[0][2]], cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) poly.reverse(); const fn = nrm(cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0 ? cr.map((q) => -q) : cr);
    for (let i = 1; i < poly.length - 1; i++) K.tri('glass', poly[0], poly[i], poly[i + 1], '#ffffff', null, fn);
  }
  for (const [a, b] of edges.values()) { K.bar('dark', a, b, 0.13, '#cfd1d1', 0.20); }
  for (const p of nodes.values()) { const n = nrm([p[0], p[1] - cy, p[2]]); K.tube('steel', [[p[0] - n[0] * 0.13, p[1] - n[1] * 0.13, p[2] - n[2] * 0.13], [p[0] + n[0] * 0.13, p[1] + n[1] * 0.13, p[2] + n[2] * 0.13]], 0.17, { seg: 12, col: '#b9bdc1' }); }
  // collision shell: rings of blocks where the glass is steep (nobody jumps onto the wall and drops in through it), 1.5 m columns above
  for (let y = cut - 0.1; y < 10.9; y += 1) { const r = Math.sqrt(R * R - (y + 0.5 - cy) ** 2), n = Math.round(PI * 2 * r / 1.3); for (let k = 0; k < n; k++) { const a = k / n * PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; w.phys.addBox(x - 0.72, y, z - 0.72, x + 0.72, y + 1, z + 0.72, 'glass', { noNav: true }); } }
  for (let x = -18; x < 18; x += 1.5) for (let z = -18; z < 18; z += 1.5) { const cx = x + 0.75, cz = z + 0.75, q = R * R - cx * cx - cz * cz; if (q <= 0) continue; const y = cy + Math.sqrt(q); if (y < cut || Math.hypot(cx, cz) > DOME.r + 0.4) continue; w.phys.addBox(x, y - 0.5, z, x + 1.5, y - 0.05, z + 1.5, 'glass', { noNav: true }); }
}
void clamp; void B1; void mulberry32;
