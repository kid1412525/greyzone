// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: everything outdoors.
//   着陸場 1–3 + landers · マスドライバー · 太陽光発電所 · 建設中の印刷ドーム · 精製プラント · 採掘クレーター ·
//   墜落した輸送船 · 通信アンテナの丘 · 旧着陸地点「かささぎ」 · light masts, service lines
// NASA models (dish, rovers, suits …) are placed by space-models.js.
// ============================================================
import { container } from './space-cont.js';
import { buildMine } from './space-mine.js';
import { clamp, lerp } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { PADS, MINE, HILL, B1Y, groundH, BERMS, ROADS, KEEP } from './space-terrain.js';
import { stairs, railing, railRun } from './space-base.js';
import { tank, pipe, hvac, mast, bags } from './space-shell.js';
import { lander, landerBody } from './space-lander.js';
import { WRECK, wreck } from './space-wreck.js';
import { landingPad, fuelPost, mast2 } from './space-pads.js';
import { SITE, printedDome, blastWall } from './space-dome.js';
import { DRV, trackY, massDriver } from './space-rail.js';
export { DRV, trackY, SITE };
import { roadGate, waySign, blocks, pipeStack, barrier, passes } from './space-gate.js';
export { lander, landerBody };

const PI = Math.PI, HID = { visible: false }, WHITE = '#dcdfe0', ORANGE = '#c8601c', YEL = '#d9a21c', DK = '#2e3338', GR = '#8b9197', ST = '#5d646a';
const gy = groundH;

export function buildYard(w, K, rt) {
  K.out();
  K.region('pads'); pads(w, K, rt);
  K.region('driver'); massDriver(w, K, rt);
  K.region('solar'); solarFarm(w, K);
  K.region('site'); printedDome(w, K);
  K.region('plant'); refinery(w, K);
  K.region('mine'); buildMine(w, K);
  K.lod('wreck', (far) => wreck(w, K, far));
  K.region('old'); oldSite(w, K);
  K.region('masts'); masts(w, K);
  K.region('way'); waypoints(w, K); K.region('exits'); exits(w, K); K.lod('shuttle', () => lander(w, K, PADS[0].x, 0.03, PADS[0].z, 2.2, { lit: true, solid: false, name: '最終便' })); K.out();
}
/** Collision box around a local footprint turned by yaw (only right angles keep their shape; others use the bounds). */
const solid = (w, x, y0, z, yaw, lx, h, lz, mat = 'metal') => { const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), a = lx * c + lz * s, b = lx * s + lz * c; w.B(x - a / 2, y0, z - b / 2, x + a / 2, y0 + h, z + b / 2, mat, HID); };
/** Row of small boxes along a diagonal wall. */
const wallRun = (w, x0, z0, x1, z1, y0, y1, t, mat = 'concrete') => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / t)); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = lerp(x0, x1, k), z = lerp(z0, z1, k), h = t * 0.62; w.B(x - h, y0, z - h, x + h, y1, z + h, mat, HID); } };

// ------------------------------------------------------------ landing pads
function pads(w, K, rt) {
  PADS.forEach((P, i) => {
    landingPad(w, K, P, i);
    for (const B of BERMS) if (B.p === P) blastWall(w, K, B);   // printed wall in front of the bank (space-dome.js)
    const a = 5.9 + i * 0.7, fx = P.x + Math.cos(a) * (P.r + 2.2), fz = P.z + Math.sin(a) * (P.r + 2.2); fuelPost(w, K, fx, gy(fx, fz), fz, Math.atan2(P.x - fx, P.z - fz)); });
  K.lod('land1', (far) => lander(w, K, PADS[1].x, 0.03, PADS[1].z, 0.5, { lit: true, solid: !far })); K.lod('land2', (far) => lander(w, K, PADS[2].x + 2.2, -0.35, PADS[2].z - 0.8, 2.4, { pitch: 0.17, roll: -0.15, wrecked: true, solid: !far })); void rt;
}


/** Three-bay control desk, front towards local +z; ids = screen pictures. */
export function console3(w, K, x, y, z, yaw, ids = [0, 1, 2], o = {}) {
  const W = o.w || 0.95 * ids.length; K.at(x, y, z, yaw, () => { K.box('paint', -W / 2, 0, -0.42, W / 2, 0.68, 0.18, { col: o.col || '#b4babe', bev: 0.025, step: 1 }); K.quad('paint', [-W / 2, 0.70, 0.42], [W / 2, 0.70, 0.42], [W / 2, 0.86, -0.12], [-W / 2, 0.86, -0.12], '#4a5158'); K.box('paint', -W / 2, 0.64, 0.10, W / 2, 0.70, 0.43, { col: '#8b9197', bev: 0.01 }); K.box('paint', -W / 2, 0.62, -0.42, W / 2, 1.42, -0.12, { col: o.col || '#b4babe', bev: 0.03, step: 1 });
    ids.forEach((id, i) => { const cx = -W / 2 + W * (i + 0.5) / ids.length, sw = W / ids.length * 0.80; K.screen(id, cx, 1.14, -0.105, 0, sw, sw * 0.58, { tilt: -0.05, frame: 0.025 }); for (let k = 0; k < 9; k++) for (let j = 0; j < 3; j++) { const px = cx - sw * 0.42 + k * sw * 0.105, pz = 0.34 - j * 0.12, py = 0.70 + (0.42 - pz) / 0.54 * 0.16; K.box('paint', px - 0.022, py, pz - 0.018, px + 0.022, py + 0.016, pz + 0.018, { col: ['#d9dcdd', '#2b2f33', '#c8601c', '#2f7a4e', '#d9dcdd'][(k * 7 + j * 3 + i) % 5], bev: 0.003 }); } });
    for (const s of [-1, 1]) K.box('paint', s * W / 2 - 0.03, 0, -0.44, s * W / 2 + 0.03, 1.46, 0.45, { col: '#6d7479', bev: 0.012 }); }); solid(w, x, y, z, yaw, W, 1.42, 0.86); }

// ------------------------------------------------------------ solar farm
const SUN_YAW = Math.atan2(0.60, -0.67);   // (sin, cos): the panels face the sun of the day
function solarFarm(w, K) {
  const g = mulberry32(5); for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) { const x = -107 + c * 8.4 + (r % 2) * 1.6, z = 64 + r * 11.2; if (g() < 0.10) continue; const y = gy(x, z), dead = g() < 0.12, L = 6.4, H = 3.1, tilt = dead ? 0.15 + g() * 0.2 : 0.86, yaw = SUN_YAW + (dead ? (g() - 0.5) * 0.9 : 0);
    K.cyl('paint', x, y - 0.3, z, 0.16, 2.35, { col: GR, seg: 14 }); K.box('printed', x - 0.7, y - 0.3, z - 0.7, x + 0.7, y + 0.28, z + 0.7, { col: '#e6e4de', bev: 0.05 }); K.box('paint', x - 0.35, y + 0.28, z + 0.32, x + 0.35, y + 0.95, z + 0.62, { col: '#aeb4b8', bev: 0.03 }); w.B(x - 0.7, y - 0.3, z - 0.7, x + 0.7, y + 0.3, z + 0.7, 'concrete', HID); w.B(x - 0.17, y, z - 0.17, x + 0.17, y + 2.1, z + 0.17, 'metal', HID);
    K.at(x, y + 2.05, z, yaw, () => { for (let k = 0; k < 4; k++) { const a = -L / 2 + k * L / 4 + 0.03, b = a + L / 4 - 0.06; K.face('solar', [a, -H / 2, 0.05], [b - a, 0, 0], [0, H, 0], { step: 4, col: dead && k === 2 ? '#777777' : '#ffffff' }); K.quad('paint', [b, -H / 2, 0.01], [a, -H / 2, 0.01], [a, H / 2, 0.01], [b, H / 2, 0.01], '#b8bcbf'); for (const [p, q] of [[[a, -H / 2, 0.03], [b, -H / 2, 0.03]], [[a, H / 2, 0.03], [b, H / 2, 0.03]], [[a, -H / 2, 0.03], [a, H / 2, 0.03]], [[b, -H / 2, 0.03], [b, H / 2, 0.03]]]) K.bar('paint', p, q, 0.06, '#c9cdd0'); } K.bar('paint', [-L / 2, 0, -0.1], [L / 2, 0, -0.1], 0.14, GR); for (const s of [-1.9, 1.9]) K.bar('paint', [s, -H / 2 + 0.2, -0.06], [s, H / 2 - 0.2, -0.06], 0.09, GR); K.cyl('paint', 0, -0.25, -0.16, 0.2, 0.5, { col: ST, seg: 14 }); }, -(PI / 2 - tilt) * 0.55);
    const cx = Math.abs(Math.cos(yaw)), sx = Math.abs(Math.sin(yaw)); for (let k = 0; k < 6; k++) { const u = (k + 0.5) / 6 * L - L / 2, px = x + Math.cos(yaw) * u, pz = z - Math.sin(yaw) * u; w.B(px - 0.55, y + (dead ? 1.5 : 0.95), pz - 0.55, px + 0.55, y + (dead ? 2.6 : 3.2), pz + 0.55, 'metal', HID); } void cx; void sx; }
  // combiner cabinets, battery containers, cable runs
  for (const [x, z] of [[-58, 70], [-58, 92]]) { const y = gy(x, z); container(w, K, x, y, z, PI / 2, '#c9cdd0', '蓄電池'); }
  for (let r = 0; r < 5; r++) { const z = 66 + r * 11.2, P = []; for (let x = -108; x <= -60; x += 4) P.push([x, gy(x, z) + 0.05, z + Math.sin(x) * 0.12]); K.tube('dark', P, 0.045, { col: '#1f2225', seg: 5 }); K.tube('dark', P.map(([a, b, c]) => [a, b, c + 0.18]), 0.035, { col: '#7a3414', seg: 5 }); } }
export { container };
// ------------------------------------------------------------ refinery (ice → water → oxygen / hydrogen), x 28..53, z 22..45
function refinery(w, K) {
  const sph = (x, z, r, t) => { const y = 1.5 + r; K.sphere('paint', x, y, z, r, { seg: 32, rings: 18, col: '#dfe2e2' }); K.torus('paint', x, y, z, r + 0.03, 0.09, { seg: 40, rs: 6, col: GR }); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2, c = Math.cos(a), s = Math.sin(a); K.bar('paint', [x + c * r * 0.98, y + 0.1, z + s * r * 0.98], [x + c * r * 1.1, -0.2, z + s * r * 1.1], 0.16, '#c3c8cb'); const b = (k + 1) / 8 * PI * 2; K.bar('paint', [x + c * r * 1.08, 0.5, z + s * r * 1.08], [x + Math.cos(b) * r * 1.02, y - 0.6, z + Math.sin(b) * r * 1.02], 0.05, GR); K.cyl('printed', x + c * r * 1.1, -0.3, z + s * r * 1.1, 0.32, 0.45, { col: '#e6e4de', seg: 10 }); } K.cyl('paint', x, y + r - 0.08, z, 0.45, 0.35, { col: '#aeb4b8', seg: 18 }); K.tube('paint', [[x, y + r + 0.2, z], [x, y + r + 0.6, z], [x + 1.2, y + r + 0.6, z], [x + r + 0.6, y + 0.6, z], [x + r + 0.6, 0.6, z]], 0.09, { col: '#a7adb2', seg: 8 }); K.sign(t, x, y + 0.55, z - r * 0.985, PI, 1.7, 0.75, { bg: '#27507e', fg: '#f2f4f4' }); K.sign(t, x, y + 0.55, z + r * 0.985, 0, 1.7, 0.75, { bg: '#27507e', fg: '#f2f4f4' }); w.B(x - r * 0.72, y - r, z - r * 0.72, x + r * 0.72, y + r, z + r * 0.72, 'metal', HID); w.B(x - r, y - r * 0.6, z - r * 0.5, x + r, y + r * 0.6, z + r * 0.5, 'metal', HID); w.B(x - r * 0.5, y - r * 0.6, z - r, x + r * 0.5, y + r * 0.6, z + r, 'metal', HID); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; w.B(x + Math.cos(a) * r * 1.08 - 0.12, 0, z + Math.sin(a) * r * 1.08 - 0.12, x + Math.cos(a) * r * 1.08 + 0.12, 2.0, z + Math.sin(a) * r * 1.08 + 0.12, 'metal', HID); } };
  sph(31.5, 27.5, 2.6, '液体酸素'); sph(31.5, 35.2, 2.6, '液体酸素'); sph(31.5, 42.4, 2.1, '液体水素');
  // columns on a common skid + two decks reached by stairs
  K.box('printed', 37.4, -0.3, 25.6, 47.4, 0.25, 30.4, { col: '#e6e4de', bev: 0.05, step: 4 }); w.B(37.4, -0.3, 25.6, 47.4, 0.25, 30.4, 'concrete', HID);
  for (const [x, r, h, c] of [[39.4, 0.95, 9.2, '#d4d8da'], [42.4, 0.75, 11.2, '#c3c8cb'], [45.2, 1.1, 7.4, '#d9dcdd']]) { const z = 28; K.lathe('paint', [[0, 0], [r * 0.75, 0], [r * 0.75, 0.4], [r, 0.7], [r, h - 0.7], [r * 0.8, h - 0.25], [r * 0.4, h], [0, h]], x, 0.25, z, { seg: 26, col: c, crease: 0.5 }); for (let y = 1.6; y < h - 0.6; y += 1.45) K.torus('steel', x, 0.25 + y, z, r + 0.02, 0.045, { seg: 26, rs: 5, col: '#8a9095' }); K.tube('paint', [[x, h + 0.2, z], [x, h + 0.7, z], [x + 0.9, h + 0.7, z + 0.4], [x + 0.9, 3.4, z + 0.4]], 0.08, { col: '#b7a26a', seg: 8 }); w.B(x - r * 0.85, 0, z - r * 0.85, x + r * 0.85, h, z + r * 0.85, 'metal', HID); }
  const deck = (y, x0, z0, x1, z1, rails) => { K.box('grate', x0, y - 0.05, z0, x1, y, z1, { bev: 0, col: '#b0b4b8' }); for (const z of [z0 + 0.05, z1 - 0.05]) K.bar('paint', [x0, y - 0.14, z], [x1, y - 0.14, z], 0.14, GR); w.B(x0, y - 0.1, z0, x1, y, z1, 'metal', { visible: false, noNav: true }); for (const r of rails) railing(w, K, r, y); for (const x of [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1]) for (const z of [z0 + 0.1, z1 - 0.1]) { K.bar('paint', [x, 0, z], [x, y - 0.1, z], 0.1, GR); w.B(x - 0.06, 0, z - 0.06, x + 0.06, y - 0.1, z + 0.06, 'metal', HID); } };
  deck(3.6, 37.2, 29.4, 48.6, 31.2, [[[37.2, 29.4], [37.2, 31.2], [46.2, 31.2]], [[48.6, 31.2], [48.6, 29.4], [37.2, 29.4]]]); stairs(w, K, 47.4, 31.2 + 4.8, 'n', 1.4, 0, 3.6);
  // furnace house with the hopper, glowing slit, conveyor from the pit side
  K.box('hull', 41.5, -0.3, 37.4, 50.5, 4.6, 43.8, { bev: 0.12, step: 4 }); w.B(41.5, 0, 37.4, 50.5, 4.6, 43.8, 'metal', HID); for (let x = 42.6; x < 50; x += 1.8) K.box('paint', x - 0.07, 0, 37.32, x + 0.07, 4.5, 37.42, { col: GR, bev: 0.02, step: 3 }); K.box('dark', 43.2, 1.0, 37.30, 48.2, 1.9, 37.44, { col: '#141210', bev: 0.02 }); K.defZone('plant', '精製プラント', { power: 'aux', air: false, g: false, open: true }); K.glow(43.4, 1.25, 37.27, 48.0, 1.62, 37.30, '#ff7a24', { k: 3.4 }); K.lamp(45.7, 1.4, 36.9, 16, '#ff8a3c', { r: 11 }); K.out(); K.sign('月面氷 精製棟', 46, 3.3, 37.36, PI, 4.2, 0.85, { sub: 'ICE REFINERY', bg: '#dfe2e2' });
  hvac(K, 44, 4.6, 40.6, 0, 3, 1.6, 1.0); K.cyl('paint', 48.6, 4.6, 41.5, 0.42, 3.6, { col: '#aeb4b8', seg: 20 }); K.torus('dark', 48.6, 8.2, 41.5, 0.43, 0.06, { seg: 20, rs: 6, col: '#3a2a20' }); { const q = (r, y) => [[52.6 - r, y, 40.6 - r], [52.6 + r, y, 40.6 - r], [52.6 + r, y, 40.6 + r], [52.6 - r, y, 40.6 + r]], A = q(0.5, 2.0), B = q(1.6, 4.2); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; K.quad('paint', A[j], A[i], B[i], B[j], YEL); K.quad('paint', A[i], A[j], B[j], B[i], '#8a6a1a'); K.bar('paint', [A[i][0], 0, A[i][2]], B[i], 0.13, GR); } K.quad('fabric', [51.2, 3.9, 42], [54, 3.9, 42], [54, 3.9, 39.2], [51.2, 3.9, 39.2], [0.16, 0.155, 0.145]); w.B(51.1, 0, 39.1, 54.1, 4.2, 42.1, 'metal', HID); K.bar('paint', [52.2, 1.6, 40.6], [50.4, 2.4, 40.6], 0.5, ST, 0.4); }
  conveyor(w, K, 68, gy(68, 42) + 0.6, 42, 53.2, 5.0, 40.9);
  // pipe rack between tanks, columns and the power building
  for (const z of [24.4, 33.4]) { for (const x of [35.4, 40, 44.6, 49.2]) { K.bar('paint', [x, 0, z - 0.7], [x, 3.0, z - 0.7], 0.14, GR); K.bar('paint', [x, 0, z + 0.7], [x, 3.0, z + 0.7], 0.14, GR); K.bar('paint', [x, 3.0, z - 0.9], [x, 3.0, z + 0.9], 0.14, GR); w.B(x - 0.1, 0, z - 0.8, x + 0.1, 3.0, z - 0.6, 'metal', HID); w.B(x - 0.1, 0, z + 0.6, x + 0.1, 3.0, z + 0.8, 'metal', HID); } [['#a7adb2', 0.13], ['#c8b27c', 0.10], ['#7d94aa', 0.08], ['#a7adb2', 0.10], [ORANGE, 0.05]].forEach(([c, r], i) => pipe(K, [[34.2, 3.08 + r, z - 0.7 + i * 0.34], [50.4, 3.08 + r, z - 0.7 + i * 0.34]], r, c, { every: 3.2 })); }
  pipe(K, [[34.2, 3.2, 33.0], [22.6, 3.2, 33.0], [22.6, 1.2, 33.0], [21.4, 1.2, 33.0]], 0.14, '#a7adb2'); pipe(K, [[34.2, 3.2, 33.7], [22.0, 3.2, 33.7], [22.0, 0.8, 33.7], [21.4, 0.8, 33.7]], 0.10, '#c8b27c'); for (const x of [27.5]) { K.bar('paint', [x, 0, 33.35], [x, 3.05, 33.35], 0.16, GR); K.bar('paint', [x, 3.05, 32.8], [x, 3.05, 33.9], 0.12, GR); w.B(x - 0.1, 0, 33.25, x + 0.1, 3.0, 33.45, 'metal', HID); }
  for (const [x, z, q] of [[37.2, 34.8, 0.2], [38.6, 35.3, 1.1]]) { tank(K, x, 0, z, q, 1.9, 0.36, '#b9c4ce'); solid(w, x, 0, z, q, 1.9, 0.95, 0.9); } container(w, K, 36.5, 0, 40.2, PI / 2, '#d9dcdd', '電解装置'); }
function conveyor(w, K, x0, y0, z0, x1, y1, z1) { const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.ceil(L / 1.6), dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), sx = -dz / l * 0.45, sz = dx / l * 0.45, P = (t, s, h) => [x0 + dx * t + sx * s, lerp(y0, y1, t) + h, z0 + dz * t + sz * s]; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; K.quad('dark', P(a, -0.8, 0.14), P(b, -0.8, 0.14), P(b, 0.8, 0.14), P(a, 0.8, 0.14), '#26282a'); K.quad('dark', P(a, 0.8, 0.13), P(b, 0.8, 0.13), P(b, -0.8, 0.13), P(a, -0.8, 0.13), '#26282a'); for (const s of [-1, 1]) { K.bar('paint', P(a, s, 0.1), P(b, s, 0.1), 0.1, YEL, 0.16); K.bar('paint', P(a, s, -0.5), P(b, s, -0.5), 0.07, GR); K.bar('paint', i % 2 ? P(a, s, -0.5) : P(a, s, 0.1), i % 2 ? P(b, s, 0.1) : P(b, s, -0.5), 0.05, GR); } K.bar('steel', P(a, -1, 0.06), P(a, 1, 0.06), 0.07, '#9aa0a5'); if (i % 4 === 2) { const q = P(a, 0, -0.5), g = gy(q[0], q[2]) - 0.3; if (q[1] - g > 0.6) for (const s of [-1, 1]) K.bar('paint', P(a, s, -0.5), [P(a, s * 1.5, 0)[0], g, P(a, s * 1.5, 0)[2]], 0.12, GR); } const m = P((a + b) / 2, 0, 0); w.B(m[0] - 0.7, m[1] - 0.5, m[2] - 0.6, m[0] + 0.7, m[1] + 0.2, m[2] + 0.6, 'metal', { visible: false, noNav: m[1] - 0.5 - gy(m[0], m[2]) > 1.8 }); } }

// ------------------------------------------------------------ ice mine
/** Dirty ice breaking out of the wall and the floor of the crater, clear of everything that stands there (drawn by RockField). */
// ------------------------------------------------------------ the wreck of cargo ship 「第三便」, broken in two
export { WRECK };

// ------------------------------------------------------------ first landing site (the probe itself: space-models.js)
export const OLD = { x: -104, z: 10 };
function oldSite(w, K) {
  const { x: X, z: Z } = OLD, y = gy(X, Z); for (let k = 0; k < 14; k++) { const a = k / 14 * PI * 2, b = (k + 1) / 14 * PI * 2, r = 7.4, p = (q) => [X + Math.cos(q) * r, gy(X + Math.cos(q) * r, Z + Math.sin(q) * r), Z + Math.sin(q) * r], A = p(a), B = p(b); if (k === 3 || k === 10) continue; const lean = Math.sin(k * 5.3) * 0.05; K.bar('steel', [A[0], A[1] - 0.25, A[2]], [A[0] + lean, A[1] + 0.86, A[2] + lean * 0.6], 0.022, '#a9afb3'); for (const [e, c] of [[0.70, '#c8601c'], [0.77, '#e6e4dc'], [0.84, '#c8601c']]) K.cyl('paint', A[0] + lean, A[1] + e - 0.035, A[2] + lean * 0.6, 0.019, 0.07, { col: c, seg: 8, bev: 0 }); if (k !== 2 && k !== 9) for (const h of [0.42, 0.72]) K.tube('steel', [[A[0], A[1] + h, A[2]], [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + h - 0.035, (A[2] + B[2]) / 2], [B[0], B[1] + h, B[2]]], 0.0045, { col: '#b9bec2', seg: 4 }); }
  K.at(X + 5.2, gy(X + 5.2, Z - 2.8), Z - 2.8, -1.1, () => { K.box('printed', -0.8, -0.2, -0.3, 0.8, 0.9, 0.3, { col: '#dad7d0', bev: 0.05 }); K.sign('探査機「かささぎ」着陸地点', 0, 0.62, 0.305, 0, 1.36, 0.3, { sub: 'KASASAGI LANDING SITE — FIRST LIGHT ON MARE CINERIS', bg: '#c8b88a', fg: '#2a241a' }); }); w.B(X + 4.7, y - 0.2, Z - 3.6, X + 5.7, y + 0.9, Z - 2.0, 'concrete', HID); }

// ------------------------------------------------------------ light masts along the roads (light pools are baked into ground and hulls)
export const MASTS = [[-8, -70, 2.6], [-26, -78, 2.2], [30, -76, 3.0], [56.8, -73.6, -1.7], [-78, -5.5, 0.4], [-94, 0, 1.0], [6.5, 77, 3.0], [-20, 96, -1.4], [34, 79, 2.6], [70, 92, 2.8], [90, 14, 0.2], [57, 30, -1.6], [18, 24, -2.4], [-38, 25, 0.4], [-14, 24, 2.2], [66, -40, -1.2], [82, 38, 0.8], [100, 74, -2.4], [124, -35, 2.4]];
function masts(w, K) { for (const [x, z, yaw] of MASTS) mast2(w, K, x, gy(x, z), z, yaw); }

// ------------------------------------------------------------ what leads across the open ground: marker posts with a lamp along the outer roads, stores to hide behind, the relay hut in the east
function waypoints(w, K) {
  for (const [hw, ...P] of ROADS) { let left = 6, side = 1; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], dx = P[i][0] - ax, dz = P[i][1] - az, L = Math.hypot(dx, dz); while (left < L) { const k = left / L, x = ax + dx * k - dz / L * side * (hw + 0.75), z = az + dz * k + dx / L * side * (hw + 0.75); left += 13; side = -side;
    if ((x > -78 && x < 88 && z > -68 && z < 74) || Math.hypot(x, z - 97) < 18 || PADS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 3) || Math.hypot(x - MINE.x, z - MINE.z) < 44 || KEEP.some((q) => Math.hypot(x - q[0], z - q[1]) < q[2])) continue;
    const y = gy(x, z), lean = Math.sin(x * 7.3 + z) * 0.05; K.at(x, y, z, x * 3.1, () => { K.lathe('paint', [[0, 0], [0.16, 0], [0.15, 0.05], [0.05, 0.09]].reverse(), 0, -0.01, 0, { seg: 12, col: '#6d7276' }); K.cyl('paint', 0, 0.06, 0, 0.024, 1.22, { col: '#d5d6d2', seg: 8 }); K.cyl('paint', 0, 0.86, 0, 0.0275, 0.20, { col: '#b9552a', seg: 8, bev: 0 }); K.cyl('paint', 0, 1.27, 0, 0.034, 0.05, { col: '#2b2f33', seg: 10 }); K.cyl('beacon', 0, 1.32, 0, 0.022, 0.035, { col: [2.6, 1.5, 0.35], seg: 10, bev: 0 }); }, lean); } left -= L; } }
  // west: survey stores between the oxygen post and the antenna hill
  container(w, K, -92, gy(-92, -10), -10, 0.45, '#c9cdd0', '測量機材'); blocks(w, K, -84.5, 12.5, 0.9, 3, 11); blocks(w, K, -83.0, 14.0, 0.8, 1, 12); pipeStack(w, K, -100, 6, 1.25); barrier(w, K, -90.5, 1.8, 0.35);
  // east: relay hut at the end of the road, its mast, a barrier line in front
  container(w, K, 131, gy(131, -34), -34, -0.5, '#c79a2a', '東 中継小屋', { lit: true }); blocks(w, K, 126.5, -46, 0.4, 3, 13); blocks(w, K, 128.4, -45.2, 0.3, 2, 14); barrier(w, K, 110.4, -36.5, 0.08); barrier(w, K, 113.2, -36.3, 0.02);
}

// ------------------------------------------------------------ ways out: road gates, rescue beacon, smuggler's hopper, old ventilation shaft
function exits(w, K) {
  { const x = -116.4, z = 24.2, y = gy(x, z); K.at(x, y, z, 0.7, () => { K.box('printed', -0.3, -0.2, -0.3, 0.3, 0.12, 0.3, { col: '#dad7d0', bev: 0.03 }); K.cyl('steel', 0, 0.1, 0, 0.022, 2.3, { col: '#c3c8cb', seg: 8 }); K.bar('steel', [0, 2.36, 0], [1.15, 2.36, 0], 0.022, '#c3c8cb'); for (let k = 0; k < 8; k++) { const f = (q) => 0.05 * Math.sin(q * 5.2) , a = k / 8 * 1.12, b = (k + 1) / 8 * 1.12; for (const e of [1, -1]) { const q = [[a, 1.62, f(a)], [b, 1.62, f(b)], [b, 2.35, f(b) * 0.4], [a, 2.35, f(a) * 0.4]]; if (e > 0) K.quad('fabric', ...q, k % 8 < 3 ? '#b9552a' : '#c9c5ba'); else K.quad('fabric', q[1], q[0], q[3], q[2], k % 8 < 3 ? '#a34a24' : '#b7b3a8'); } } }); w.B(x - 0.2, y, z - 0.2, x + 0.2, y + 2.3, z + 0.2, 'metal', HID); }
  K.region('gatew'); roadGate(w, K, -125, 18.6, PI / 2, { name: '西門 — 月面車ルート', sub: 'WEST GATE — ROVER ROUTE', booth: 1 }); K.region('gates'); roadGate(w, K, -18.4, 125, PI - 0.2, { name: '南門 — 輸送路', sub: 'SOUTH GATE — HAUL ROAD', booth: -1, lit: false, broken: true, chicane: [[-2.3, 10.4, 0.06], [2.4, 14.0, -0.1]] });
  passes(K);
  // stores beside the two roads
  K.region('gatew'); waySign(w, K, -113.8, 13.0, -PI / 2 + 0.2, [['運用棟', 'OPERATIONS', 'u'], ['格納庫・離着陸場', 'HANGAR / PADS', 'l'], ['太陽光発電区', 'SOLAR FIELD', 'r']]); blocks(w, K, -107.4, 27.2, 0.12, 3, 1); blocks(w, K, -105.2, 27.8, -0.06, 2, 2); blocks(w, K, -106.6, 29.4, 1.52, 3, 3); pipeStack(w, K, -100.8, 28.2, 0.18); K.region('gates'); waySign(w, K, -9.6, 108.6, 0.15, [['印刷ドーム', 'PRINTED DOME', 'u'], ['採掘坑・精錬所', 'MINE / REFINERY', 'r'], ['太陽光発電区', 'SOLAR FIELD', 'l']]); blocks(w, K, -7.8, 113.6, 0.3, 3, 4); blocks(w, K, -5.9, 114.4, 0.42, 1, 5); pipeStack(w, K, -8.2, 117.2, 0.36, { rows: 3 }); K.region('gatew'); for (const [a, b, r] of [[-99.8, 25.4, 0.12], [-97.0, 25.2, 0.05]]) barrier(w, K, a, b, r); K.region('exits');
  { const x = 122, z = 104, y = gy(x, z); K.at(x + 1.8, gy(x + 1.8, z - 1.4), z - 1.4, 0.4, () => { for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2; K.bar('paint', [0, 1.9, 0], [Math.cos(a) * 1.0, -0.1, Math.sin(a) * 1.0], 0.07, ORANGE); K.cyl('steel', Math.cos(a) * 1.0, -0.12, Math.sin(a) * 1.0, 0.13, 0.05, { col: GR, seg: 12 }); } K.cyl('paint', 0, 1.7, 0, 0.22, 0.5, { col: '#e4e6e6', seg: 18, bev: 0.03 }); K.cyl('paint', 0, 2.2, 0, 0.04, 1.3, { col: GR, seg: 8 }); K.sphere('blink', 0, 3.6, 0, 0.13, { seg: 12, rings: 8, col: [0.5, 3.6, 1.1] }); K.box('foil', -0.3, 0.2, -0.22, 0.3, 0.62, 0.22, { col: '#e0a340', bev: 0.02 }); K.sign('救難信号', 0, 1.95, 0.225, 0, 0.42, 0.14, { bg: '#c8601c', fg: '#f4efe6' }); }); K.lamp(x + 1.8, y + 3.6, z - 1.4, 7, '#7dffa0', { r: 12 }); w.B(x + 1.3, y, z - 1.9, x + 2.3, y + 2.2, z - 0.9, 'metal', HID); }
  { const x = 116, z = -86.4, y = gy(x, z); K.at(x, y, z, 2.4, () => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { K.bar('paint', [a * 0.8, 1.05, b * 0.7], [a * 1.75, 0.1, b * 1.55], 0.09, '#c3c8cb'); K.lathe('paint', [[0, 0], [0.26, 0], [0.32, 0.07], [0.06, 0.11], [0, 0.11]], a * 1.75, 0.0, b * 1.55, { seg: 16, col: '#c9a14a', crease: 0.8 }); K.sphere('foil', a * 0.72, 0.98, b * 0.98, 0.36, { seg: 16, rings: 10, col: '#e0a340' }); } K.box('grate', -1.1, 1.1, -0.9, 1.1, 1.16, 0.9, { bev: 0, col: '#aeb2b6' }); for (const e of [-0.9, 0.9]) K.bar('paint', [-1.1, 1.08, e], [1.1, 1.08, e], 0.09, GR); K.lathe('steel', [[0.46, 0], [0.34, 0.3], [0.16, 0.62]], 0, 0.38, 0, { seg: 20, col: '#6d6a66', crease: 2 }); K.box('fabric', -0.35, 1.5, -0.3, 0.35, 1.62, 0.3, { col: '#4a3a30', bev: 0.04 }); K.box('fabric', -0.35, 1.6, -0.36, 0.35, 2.3, -0.24, { col: '#4a3a30', bev: 0.04 }); K.box('paint', -0.3, 1.16, -0.28, 0.3, 1.5, 0.28, { col: ST, bev: 0.02 }); K.tube('paint', [[-0.45, 1.16, 0.8], [-0.45, 2.2, 0.7], [0.45, 2.2, 0.7], [0.45, 1.16, 0.8]], 0.035, { col: ORANGE, seg: 8 }); K.box('dark', -0.26, 1.95, 0.6, 0.26, 2.2, 0.7, { col: '#101418', bev: 0.02 }); K.box('paint', 0.5, 1.16, -0.85, 1.05, 1.6, -0.35, { col: '#6a5a3a', bev: 0.03 }); K.sphere('blink', 0, 2.36, -0.3, 0.05, { seg: 8, rings: 5, col: [3.4, 1.6, 0.2] }); }); w.B(x - 1.1, y, z - 1.1, x + 1.1, y + 1.5, z + 1.1, 'metal', HID); K.lamp(x, y + 2.4, z, 2.4, '#ffc070', { r: 7 }); bags(w, K, [[x - 4.2, z - 2, x - 4.2, z + 2.2, 3]]); }
  { const x = 118.4, z = 30, y = gy(x, z); K.box('printed', x - 1.5, y - 0.6, z - 1.7, x + 1.5, y + 1.5, z + 1.7, { col: '#dad7d0', bev: 0.08, step: 2 }); K.at(x - 1.5, y, z, -PI / 2, () => { K.box('paint', -0.8, 0.12, 0, 0.8, 1.34, 0.08, { col: DK, bev: 0.02 }); K.box('dark', -0.66, 0.22, 0.08, 0.66, 1.24, 0.085, { col: '#050506', bev: 0 }); for (let k = 0; k < 4; k++) K.bar('steel', [-0.62 + k * 0.17, 0.24, 0.11], [-0.62 + k * 0.17, 1.22, 0.11], 0.03, GR); K.at(0.62, 0.7, 0.12, 0.9, () => { for (let k = 0; k < 4; k++) K.bar('steel', [-0.05 + k * 0.17, -0.48, 0], [-0.05 + k * 0.17, 0.5, 0], 0.03, GR); K.bar('steel', [-0.08, 0.5, 0], [0.5, 0.5, 0], 0.04, GR); K.bar('steel', [-0.08, -0.48, 0], [0.5, -0.48, 0], 0.04, GR); }); K.sign('旧坑道 換気口', 0, 1.42, 0.085, 0, 1.3, 0.16, { bg: '#d9b32c', fg: '#17181a' }); }); for (const [a, h] of [[-0.6, 1.1], [0.6, 1.1]]) { K.cyl('paint', x + 0.5, y + 1.5, z + a, 0.3, h, { col: '#aeb4b8', seg: 18 }); K.lathe('paint', [[0.42, 0], [0.46, 0.1], [0.2, 0.32], [0, 0.34]], x + 0.5, y + 1.5 + h, z + a, { seg: 18, col: GR }); } w.B(x - 1.5, y - 0.6, z - 1.7, x + 1.5, y + 1.5, z + 1.7, 'concrete', HID); K.lamp(x - 2.2, y + 1.6, z, 1.6, '#cfe0ff', { r: 6 }); }
}
