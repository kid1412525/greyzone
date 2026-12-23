// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: the pressurised base (rooms, dome, corridors, basement) and its outer shells.
// Plan, levels and room list: docs/map-space-design.md. All coordinates are inner wall faces; walls are 0.3 m thick.
// ============================================================
import { clamp, lerp } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { B1Y, B1, TRENCH, groundH } from './space-terrain.js';
import { buildShell } from './space-shell.js';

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
  Z('ncor', '北連絡通路'); corridor(K, -2, -34, 2, -17, { band: [1.36, 0.10, '#2f5688'], noWall: 'ns', noFace: 'ns', noCh: 'ns', ops: { w: [win(-22, 1.6), win(-29, 1.6)], e: [win(-22, 1.6), win(-29, 1.6)] } });
  Z('scor', '南連絡通路'); corridor(K, -2, 17, 2, 30, { band: [1.36, 0.10, '#c39a26'], noWall: 'ns', noFace: 'ns', noCh: 'ns', ops: { w: [win(22, 1.6)], e: [win(22, 1.6)] } });
  Z('ecor', '東連絡通路'); corridor(K, 17, -2, 24, 2, { noWall: 'we', noFace: 'we', noCh: 'we' });

  // ---- habitat
  K.region('hab');
  Z('spine', '居住棟 中央通路'); corridor(K, -66, -2, -17, 2, { band: [1.36, 0.10, '#b9622c'], noWall: 'we', noFace: 'we', noCh: 'we', ops: { n: [door(-26), door(-38), door(-50), win(-60, 1.8)], s: [door(-27, 3, 2.45), door(-42.5, 2), door(-56.5, 2)] } });
  Z('crewA', '乗員区画 A'); K.room({ x0: -30, z0: -16, x1: -22, z1: -2.3, h: 3.1, noWall: 's', ops: { s: [door(-26)], n: [win(-26, 2.2, 1.1, 1.1)] }, style: { band: [1.36, 0.10, '#b9622c'], mods: [6, 0, 5, 6, 0], floor: 'vinyl', floorTint: [0.60, 0.55, 0.47], tint: WARM, ribs: false } }); K.strips(-30, -16, -22, -2.3, 3.1, { along: 'z', lines: [0.5], I: 2.5, col: '#ffe9cc' });
  Z('crewB', '乗員区画 B'); K.room({ x0: -42, z0: -16, x1: -34, z1: -2.3, h: 3.1, noWall: 's', ops: { s: [door(-38)], n: [win(-38, 2.2, 1.1, 1.1)] }, style: { band: [1.36, 0.10, '#b9622c'], mods: [6, 0, 5, 6, 0], floor: 'vinyl', floorTint: [0.60, 0.55, 0.47], tint: WARM, ribs: false } }); K.strips(-42, -16, -34, -2.3, 3.1, { along: 'z', lines: [0.5], I: 2.5, col: '#ffe9cc' });
  Z('gym', '運動室'); K.room({ x0: -54, z0: -16, x1: -46, z1: -2.3, h: 3.1, noWall: 's', ops: { s: [door(-50)], n: [win(-50, 2.2, 1.1, 1.1)] }, style: { band: [1.36, 0.10, '#b9622c'], mods: [0, 3, 6, 0, 2], floor: 'vinyl', floorTint: [0.20, 0.23, 0.26], tint: COOL, ribs: false } }); K.strips(-54, -16, -46, -2.3, 3.1, { along: 'z', lines: [0.3, 0.7], I: 2.0 });
  Z('galley', '食堂'); K.room({ x0: -34, z0: 2.3, x1: -20, z1: 15, h: 3.5, noWall: 'n', ops: { n: [door(-27, 3, 2.45)], s: [door(-27, 2.2)], e: [win(9, 3.0, 0.9, 1.5)], w: [] }, style: { band: [1.36, 0.10, '#b9622c'], mods: [0, 5, 0, 2, 5], floor: 'vinyl', floorTint: [0.60, 0.55, 0.46], tint: WARM } }); K.strips(-34, 2.3, -20, 15, 3.5, { along: 'x', lines: [0.28, 0.72], I: 2.9, col: '#ffe6c4' });
  Z('med', '医務室'); K.room({ x0: -48, z0: 2.3, x1: -37, z1: 13, h: 3.2, noWall: 'n', ops: { n: [door(-42.5, 2)], s: [door(-42.5, 1.3, 2.2)] }, style: { band: [1.36, 0.10, '#3f8f93'], mods: [0, 5, 3, 1, 0], floor: 'vinyl', floorTint: [0.50, 0.61, 0.62], tint: [0.98, 1.0, 1.01] } }); K.strips(-48, 2.3, -37, 13, 3.2, { along: 'x', lines: [0.3, 0.7], I: 3.0, col: '#eef6ff' });
  K.room({ x0: -47, z0: 13.3, x1: -38, z1: 18, h: 2.9, noWall: 'n', ops: { n: [door(-42.5, 1.3, 2.2)] }, style: { band: [1.36, 0.10, '#3f8f93'], mods: [5, 1, 5, 3], floor: 'vinyl', floorTint: [0.50, 0.61, 0.62], tint: [0.98, 1.0, 1.01], ribs: false } }); K.strips(-47, 13.3, -38, 18, 2.9, { along: 'x', lines: [0.5], I: 2.4, col: '#eef6ff', em: false });
  Z('shop', '整備室'); K.room({ x0: -62, z0: 2.3, x1: -51, z1: 13, h: 3.4, noWall: 'n', ops: { n: [door(-56.5, 2)] }, style: { band: [1.36, 0.10, '#c39a26'], mods: [1, 7, 3, 4, 1], tint: GREYW } }); K.strips(-62, 2.3, -51, 13, 3.4, { along: 'x', lines: [0.3, 0.7], I: 2.6, col: '#fff0da' });
  Z('link', '南西連絡路', { light: 0.6 }); corridor(K, -29, 15.3, -25, 44, { band: [1.36, 0.10, '#b9622c'], noWall: 'n', ops: { n: [door(-27, 2.2)], e: [{ at: 42, w: 3.4, h: 2.45, kind: 'open', half: true }], w: [win(24, 1.8), win(34, 1.8)] }, I: 1.9 });
  corridor(K, -24.7, 40, -20.3, 44, { noWall: 'we', ops: { w: [{ at: 42, w: 3.4, h: 2.45, kind: 'open', half: true }], e: [door(42)] }, I: 1.9 });

  // ---- science wing (aux grid: dark until the reactor runs)
  K.region('sci');
  Z('sci', '研究棟 通路', { power: 'aux' }); corridor(K, 24.3, -2, 58, 2, { band: [1.36, 0.10, '#4a7f55'], h: 3.4, ops: { w: [door(0, 3, 2.45)], n: [door(33, 3, 2.45), door(47, 2)], s: [door(33, 2), door(49.5, 2)], e: [door(0, 2)] } });
  Z('hydro', '水耕農場', { power: 'aux' }); K.room({ x0: 24.3, z0: -17, x1: 41, z1: -2.3, h: 4.2, noWall: 's', ops: { s: [door(33, 3, 2.45)], w: [win(-10, 3.0, 1.0, 1.7)] }, style: { band: [1.36, 0.10, '#4a7f55'], mods: [0, 2, 4, 0], tint: WARM } });
  w.wall('x', -2.15, 24, 41.3, 3.6, 0.95, 0.3, 'metal', [], { visible: false });   // the hydroponics hall is taller than the corridor it shares this wall with
  Z('lab', '試料分析室', { power: 'aux' }); K.room({ x0: 41.3, z0: -17, x1: 58, z1: -2.3, h: 3.4, noWall: 's', ops: { s: [door(47, 2)], n: [door(45, 2)], e: [door(-13.5, 1.3, 2.2)] }, style: { band: [1.36, 0.10, '#4a7f55'], mods: [1, 7, 5, 0, 1], floor: 'vinyl', floorTint: [0.52, 0.56, 0.60], tint: COOL } }); K.strips(41.3, -17, 58, -2.3, 3.4, { along: 'x', lines: [0.25, 0.75], I: 3.0, col: '#eef6ff' });
  K.room({ x0: 58.3, z0: -17, x1: 64, z1: -10, h: 2.9, noWall: 'w', ops: { w: [door(-13.5, 1.3, 2.2)] }, style: { mods: [5, 1, 3], tint: GREYW, ribs: false } }); K.strips(58.3, -17, 64, -10, 2.9, { along: 'z', lines: [0.5], I: 2.2, col: '#eef6ff', em: false });
  Z('clean', '電子工作室', { power: 'aux' }); K.room({ x0: 24.3, z0: 2.3, x1: 41, z1: 17, h: 3.4, noWall: 'n', ops: { n: [door(33, 2)], w: [win(10, 3.0, 1.0, 1.4)] }, style: { band: [1.36, 0.10, '#4a7f55'], mods: [1, 7, 0, 5, 7], floor: 'vinyl', floorTint: [0.58, 0.60, 0.62], tint: COOL } }); K.strips(24.3, 2.3, 41, 17, 3.4, { along: 'x', lines: [0.25, 0.75], I: 3.0, col: '#f3f7ff' });
  Z('nlink', '格納庫連絡路', { power: 'aux' }); corridor(K, 43, -28.7, 47, -17.3, { band: [1.36, 0.10, '#4a7f55'], noWall: 's', ops: { s: [door(45, 2)], n: [door(45, 2)] } });

  // ---- operations
  K.region('ops');
  Z('ops1', '管制棟 1階'); const o1 = { h: 4.0, roof: false };
  K.room({ x0: -6, z0: -58, x1: 6, z1: -34.3, ...o1, ops: { s: [door(0, 3, 2.5)], n: [door(0, 2)], w: [door(-40, 1.8), door(-52, 1.8)], e: [door(-40, 1.8), { at: -52, w: 4.0, h: 2.7, kind: 'open', half: true }] }, style: { band: [1.36, 0.10, '#2f5688'], mods: [0, 0, 3, 2], tint: WARM } }); K.strips(-6, -58, 6, -34.3, 4.0, { along: 'z', lines: [0.25, 0.75], I: 3.4 });
  K.room({ x0: -16, z0: -46, x1: -6.3, z1: -34.3, ...o1, noWall: 'e', ops: { e: [door(-40, 1.8)] }, style: { band: [1.36, 0.10, '#2f5688'], mods: [5, 1, 5, 3], floor: 'vinyl', floorTint: [0.46, 0.50, 0.55], tint: GREYW } }); K.strips(-16, -46, -6.3, -34.3, 4.0, { along: 'x', lines: [0.3, 0.7], I: 2.8 });
  K.room({ x0: -16, z0: -58, x1: -6.3, z1: -46.3, ...o1, noWall: 'es', ops: { e: [door(-52, 1.8)], w: [win(-52, 3, 1.0, 1.6)] }, style: { band: [1.36, 0.10, '#2f5688'], mods: [0, 6, 0, 6], floor: 'fabric', floorTint: [0.085, 0.115, 0.165], tint: WARM } }); K.strips(-16, -58, -6.3, -46.3, 4.0, { along: 'x', lines: [0.3, 0.7], I: 2.8, col: '#ffeacb' });
  K.room({ x0: 6.3, z0: -46, x1: 16, z1: -34.3, ...o1, noWall: 'w', ops: { w: [door(-40, 1.8)] }, style: { band: [1.36, 0.10, '#2f5688'], mods: [7, 4, 1, 7], tint: COOL } }); K.strips(6.3, -46, 16, -34.3, 4.0, { along: 'x', lines: [0.5], I: 2.4, col: '#dfeeff' });
  K.room({ x0: 6.3, z0: -58, x1: 16, z1: -46.3, ...o1, noWall: 'ws', ceiling: false, ops: { w: [{ at: -52, w: 4.0, h: 2.7, kind: 'open', half: true }], e: [door(-48.3, 2)] }, style: { mods: [0, 2, 3], tint: GREYW, ch: 0.001, ribs: false } });
  Z('ops2', '管制棟 2階'); const o2 = { y0: F2, h: 4.0, t: 0.3 };
  K.room({ x0: -16, z0: -58, x1: 16, z1: -44, ...o2, floorFace: false, ops: { n: [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5].map((x) => win(x, 3.1, 0.95, 2.1)), w: [win(-54, 3.1, 0.95, 2.1), win(-48.5, 3.1, 0.95, 2.1)], e: [win(-54, 3.1, 0.95, 2.1)], s: [door(-9, 1.3, 2.2), door(2, 2)] }, style: { mods: [0, 7, 0, 4], tint: GREYW, ribStep: 5 } });
  K.strips(-16, -58, 16, -44, F2 + 4.0, { along: 'x', lines: [0.35, 0.78], I: 3.6, col: '#e9f2ff', every: 3.2 });
  K.room({ x0: -16, z0: -43.7, x1: -4, z1: -34.3, ...o2, noWall: 'n', ops: { n: [door(-9, 1.3, 2.2)], w: [win(-39, 3.0, 0.95, 1.7)] }, style: { mods: [0, 5, 6, 0], floor: 'fabric', floorTint: [0.085, 0.10, 0.125], tint: WARM } }); K.strips(-16, -43.7, -4, -34.3, F2 + 4.0, { along: 'x', lines: [0.5], I: 3.0, col: '#ffe9cc', em: false });
  K.room({ x0: -3.7, z0: -43.7, x1: 16, z1: -34.3, ...o2, noWall: 'nw', ops: { n: [door(2, 2)], s: [win(3, 3.1, 0.95, 1.7), win(8, 3.1, 0.95, 1.7)] }, style: { mods: [5, 0, 6, 2], floor: 'fabric', floorTint: [0.085, 0.115, 0.165], tint: WARM } }); K.strips(-3.7, -43.7, 16, -34.3, F2 + 4.0, { along: 'x', lines: [0.3, 0.7], I: 2.6, col: '#ffe9cc' });
  // 2F slab with the stairwell cut out (flight along the north wall, climbing east)
  { const y = F2, S = { visible: false }, H = { x0: 9.6, x1: 13.72, z0: -58, z1: -55.4 }; for (const [a, b, c, d] of [[-16.3, -58.3, H.x0, -34], [H.x0, H.z1, H.x1, -34], [H.x1, -58.3, 16.3, -34]]) w.B(a, y - 0.4, b, c, y, d, 'metal', S);
    const F = (a, b, c, d) => K.face('floor', [a, y + 0.012, d], [c - a, 0, 0], [0, 0, b - d], { col: '#aeb4ba' }); F(-16, -58, H.x0, -44); F(H.x0, H.z1, H.x1, -44); F(H.x1, -58, 16, -44);
    K.use('ops1'); const U = (a, b, c, d) => K.face('ceil', [a, 4.0, b], [c - a, 0, 0], [0, 0, d - b], {}); U(6.3, -58, H.x0, -46.3); U(H.x0, H.z1, H.x1, -46.3); U(H.x1, -58, 16, -46.3); const e = '#5c6b7a'; K.quad('paint', [H.x1, 4.0, H.z1], [H.x0, 4.0, H.z1], [H.x0, y, H.z1], [H.x1, y, H.z1], e, null, [0, 0, -1]); K.quad('paint', [H.x0, 4.0, H.z1], [H.x0, 4.0, H.z0], [H.x0, y, H.z0], [H.x0, y, H.z1], e, null, [1, 0, 0]); K.quad('paint', [H.x1, 4.0, H.z0], [H.x1, 4.0, H.z1], [H.x1, y, H.z1], [H.x1, y, H.z0], e, null, [-1, 0, 0]);
    stairs(w, K, 7.6, -56.72, 'e', 2.4, 0, y); for (const [x, z] of [[8, -53], [12, -53], [8, -49], [12.6, -49]]) { K.glow(x - 0.9, 3.95, z - 0.07, x + 0.9, 3.97, z + 0.07, '#fff3e2'); K.lamp(x, 3.88, z, 2.6, '#fff3e2', { dir: [0, -1, 0], len: [1.5, 0] }); } K.lamp(9, 3.6, -52, 0.5, '#ff3a1c', { em: true });
    K.use('ops2'); railing(w, K, [[H.x1 - 0.05, H.z1], [H.x0, H.z1], [H.x0, H.z0]], y); }
  w.B(-16.3, RF - 0.4, -58.3, 16.3, RF, -34, 'metal', { visible: false });

  // ---- power building
  K.region('pow');
  Z('rctl', '動力制御室', { power: 'aux' }); K.room({ x0: -20, z0: 30.3, x1: 20, z1: 37.7, h: 4.2, ops: { n: [door(0, 3, 2.45)], s: [door(-15, 2), door(15, 2), win(-8, 3.1, 0.9, 2.0), win(-4, 3.1, 0.9, 2.0), win(0, 3.1, 0.9, 2.0), win(4, 3.1, 0.9, 2.0), win(8, 3.1, 0.9, 2.0)] }, style: { band: [1.36, 0.10, '#c39a26'], mods: [7, 4, 3, 7, 1], tint: GREYW } }); K.strips(-20, 30.3, 20, 37.7, 4.2, { along: 'x', lines: [0.5], I: 3.2 });
  Z('hall', '原子炉ホール', { power: 'aux', light: 0.7 }); reactorHall(w, K, rt);
  Z('life', '生命維持区画', { power: 'aux', light: 0.6 });
  K.room({ x0: -46, z0: 41, x1: -18.3, z1: 61, y0: B1Y, h: 4.9, noWall: 'e', ops: { e: [{ at: 50, w: 4, h: 3.0, kind: 'open', half: true }] }, roof: false, ceiling: false, style: { mods: [4, 2, 4, 3, 7], tint: [0.70, 0.72, 0.74], ch: 0.001, ribStep: 4.6, floorTint: [0.85, 0.85, 0.86] } });
  Z('tunnel', '地下搬送路', { power: 'aux', light: 0.6 });
  K.room({ x0: 18.3, z0: 50, x1: 47.7, z1: 55, y0: B1Y, h: 4.2, noWall: 'we', ops: { w: [{ at: 52.5, w: 4.2, h: 3.0, kind: 'open', half: true }], e: [door(52.5, 3.6, 2.9)] }, style: { wall: 'conc', floor: 'slab', ceil: 'conc', tint: [0.92, 0.92, 0.93], ch: 0.9, ribStep: 3, floorTint: [0.95, 0.95, 0.95] } }); K.strips(18.3, 50, 47.7, 55, B1Y + 4.2, { along: 'x', lines: [0.5], I: 6.5, every: 6, w: 0.22, gap: 3.4 });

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

// ------------------------------------------------------------ reactor hall (pit + ring + hall above) — props in space-props.js
function reactorHall(w, K, rt) {
  const X0 = -20, X1 = 20, Z0 = 38, Z1 = 66, H = 10, S = { visible: false }, P = { x0: -11, x1: 11, z0: 42, z1: 62 };
  K.room({ x0: X0, z0: Z0, x1: X1, z1: Z1, h: H, noWall: 'n', floorFace: false, ops: { n: [door(-15, 2), door(15, 2), ...[-8, -4, 0, 4, 8].map((x) => win(x, 3.1, 0.9, 2.0, { kind: 'open', y: 0.9 }))], w: [door(42)], s: [door(0, 2)] }, style: { wall: 'conc', tint: [1.0, 1.0, 1.01], ch: 1.8, ribStep: 5, ribCol: '#7a828a', skirt: true } });
  w.wall('x', 37.85, X0 - 0.3, X1 + 0.3, 4.3, H - 4.0, 0.3, 'metal', [], S);   // above the control room's roof
  // ring floor at level 0 around the pit, two stairwells
  const W1 = { x0: -18, x1: -15.4, z0: 46, z1: 54.4 }, W2 = { x0: 15.4, x1: 18, z0: 49.6, z1: 58 };
  const slabs = [[X0 - 0.3, Z0 - 0.3, X1 + 0.3, P.z0], [X0 - 0.3, P.z1, X1 + 0.3, Z1 + 0.3], [X0 - 0.3, P.z0, W1.x0, P.z1], [W1.x0, P.z0, W1.x1, W1.z0], [W1.x0, W1.z1, W1.x1, P.z1], [W1.x1, P.z0, P.x0, P.z1], [P.x1, P.z0, W2.x0, P.z1], [W2.x0, P.z0, W2.x1, W2.z0], [W2.x0, W2.z1, W2.x1, P.z1], [W2.x1, P.z0, X1 + 0.3, P.z1]];
  for (const [a, b, c, d] of slabs) { w.B(a, -0.4, b, c, 0, d, 'metal', S); const x0 = Math.max(a, X0), x1 = Math.min(c, X1), z0 = Math.max(b, Z0), z1 = Math.min(d, Z1); K.face('floor', [x0, 0.012, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], { col: '#aab0b6' }); K.face('ceil', [x0, -0.4, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], { col: '#8d939a' }); }
  const lip = (x0, z0, x1, z1, inside) => { for (const [a, b, n] of [[[x0, z0], [x1, z0], [0, 0, 1]], [[x1, z0], [x1, z1], [-1, 0, 0]], [[x1, z1], [x0, z1], [0, 0, -1]], [[x0, z1], [x0, z0], [1, 0, 0]]]) K.quad('paint', [a[0], -0.4, a[1]], [b[0], -0.4, b[1]], [b[0], 0.012, b[1]], [a[0], 0.012, a[1]], '#d6a51e', null, n); void inside; };
  lip(P.x0, P.z0, P.x1, P.z1); lip(W1.x0, W1.z0, W1.x1, W1.z1); lip(W2.x0, W2.z0, W2.x1, W2.z1);
  railing(w, K, [[P.x0, P.z0], [P.x1, P.z0], [P.x1, P.z1], [P.x0, P.z1], [P.x0, P.z0]], 0); railing(w, K, [[W1.x0, W1.z0], [W1.x0, W1.z1], [W1.x1, W1.z1], [W1.x1, W1.z0]], 0); railing(w, K, [[W2.x0, W2.z0], [W2.x0, W2.z1], [W2.x1, W2.z1], [W2.x1, W2.z0]], 0);
  // basement level
  K.room({ x0: -18, z0: 38, x1: 18, z1: 66, y0: B1Y, h: 5.6, roof: false, ceiling: false, ops: { w: [{ at: 50, w: 4, h: 3.0, kind: 'open', half: true }], e: [{ at: 52.5, w: 4.2, h: 3.0, kind: 'open', half: true }] }, style: { wall: 'conc', floor: 'slab', tint: [0.94, 0.94, 0.95], ch: 0.001, ribs: false, floorTint: [1.0, 1.0, 1.0] } });
  stairs(w, K, -16.7, 54.2, 'n', 2.4, B1Y, 0); stairs(w, K, 16.7, 57.8, 'n', 2.4, B1Y, 0);
  for (const [x, z] of [[-12, 46], [-12, 58], [12, 46], [12, 58], [0, 41], [0, 63.6]]) { K.glow(x - 0.9, 9.62, z - 0.16, x + 0.9, 9.66, z + 0.16, '#f4f7ff', { k: 2.6 }); K.box('paint', x - 1.0, 9.66, z - 0.24, x + 1.0, 9.8, z + 0.24, { col: '#555b62' }); K.lamp(x, 9.5, z, 78, '#f4f7ff', { dir: [0, -1, 0], r: 34 }); }
  for (const [x, z] of [[-12.5, 41], [12.5, 41], [-12.5, 63.4], [12.5, 63.4]]) { K.box('paint', x - 0.25, 4.4, z - 0.2, x + 0.25, 4.75, z + 0.2, { col: '#d9a21c', bev: 0.03 }); K.glow(x - 0.2, 4.385, z - 0.15, x + 0.2, 4.4, z + 0.15, '#dfeaff', { em: true, k: 2.4 }); K.bar('paint', [x, 4.75, z], [x, 9.4, z], 0.03, '#4a5057'); K.lamp(x, 4.2, z, 7, '#cfe0ff', { em: true, dir: [0, -1, 0], r: 18 }); }
  for (const [x, z] of [[-9.5, 44], [9.5, 60]]) { K.glow(x - 0.3, -0.9, z - 0.05, x + 0.3, -0.86, z + 0.05, '#dfeaff', { em: true, k: 2.0 }); K.lamp(x, -1.0, z, 3.4, '#cfe0ff', { em: true, r: 13 }); }
  for (const x of [-19.8, 19.8]) for (const z of [44, 52, 60]) { K.glow(x - 0.06, 2.6, z - 0.14, x + 0.06, 2.72, z + 0.14, '#ff3418', { em: true }); K.lamp(x * 0.97, 2.6, z, 1.5, '#ff3a1c', { em: true, r: 14 }); }
  for (const [x, z] of [[-16.5, 42], [16.5, 62], [-15, 62], [15, 42], [-5, 40], [5, 64]]) { K.glow(x - 0.5, -0.46, z - 0.06, x + 0.5, -0.43, z + 0.06, '#fff0d8'); K.lamp(x, -0.55, z, 9, '#fff0d8', { dir: [0, -1, 0], r: 15 }); }
  void rt;
}

// ------------------------------------------------------------ basement ceilings, earth cover, open cutting to the mine
function basement(w, K, rt) {
  const S = { visible: false }; K.region('b1');
  // life-support hall: beams + ceiling
  K.use('life'); const Y = B1Y + 4.9; K.face('conc', [-46, Y, 41], [27.7, 0, 0], [0, 0, 20], { col: '#ffffff', step: 1.6 }); for (let i = 0; i < 6; i++) { const x = -44 + i * 5; K.box('conc', x - 0.28, Y - 0.55, 41, x + 0.28, Y + 0.02, 61, { bev: 0.04, col: '#f2f2f2', step: 1.6 }); }
  for (let i = 0; i < 5; i++) for (const z of [45.5, 51, 56.5]) { const x = -41.5 + i * 5; K.box('paint', x - 0.75, Y - 0.32, z - 0.17, x + 0.75, Y - 0.2, z + 0.17, { col: '#565c63', bev: 0.015 }); K.glow(x - 0.68, Y - 0.335, z - 0.11, x + 0.68, Y - 0.318, z + 0.11, '#f2f6ff', { k: 2.6 }); for (const e of [-0.6, 0.6]) K.bar('paint', [x + e, Y - 0.2, z], [x + e, Y, z], 0.02, '#565c63'); K.lamp(x, Y - 0.4, z, 8.5, '#f2f6ff', { dir: [0, -1, 0], len: [1.2, 0], r: 13 }); if ((i + (z === 51 ? 1 : 0)) % 2 === 0 && z !== 51) { K.glow(x - 0.1, Y - 0.62, 41.02, x + 0.1, Y - 0.46, 41.1, '#ff3418', { em: true, k: 2.6 }); K.lamp(x, Y - 0.7, z, 0.9, '#ff3a1c', { em: true, r: 10 }); } if (z === 51 && i % 2 === 0) K.lamp(x, Y - 0.5, z, 2.6, '#cfe0ff', { em: true, r: 12 }); }
  w.B(-46.4, Y, 40.6, -18, 0, 61.4, 'concrete', S); w.B(17.9, B1Y + 4.2, 48.9, 54, 0, 56.1, 'concrete', S);
  // cutting: floor, retaining walls, coping, portal
  K.out(); K.region('xcut'); const T = TRENCH, floorY = (x) => Math.min(B1Y, Math.max(groundH(x, T.z0 + 0.5), groundH(x, T.z1 - 0.5), groundH(x, (T.z0 + T.z1) / 2)));
  for (let x = T.x0; x < T.x1 + 1.5; x += 1) for (let z = T.z0 - 0.6; z < T.z1 + 0.6; z += 1.64) { const h = (a, b) => Math.min(B1Y, groundH(a, b)) + 0.015; K.quad('pad', [x, h(x, z + 1.64), z + 1.64], [x + 1, h(x + 1, z + 1.64), z + 1.64], [x + 1, h(x + 1, z), z], [x, h(x, z), z], '#7d7a74'); }
  for (const [z, s] of [[T.z0, 1], [T.z1, -1]]) for (let x = T.x0; x < T.x1 + 0.5; x += 1) { const top = (q) => groundH(q, z - s * 0.9) + 0.28, a = top(x), b = top(x + 1), y0 = B1Y - 0.3, P = (q, y, k) => [q, y, z + s * k]; if (Math.max(a, b) < B1Y + 0.5) continue;
    const f = s > 0 ? [P(x, y0, 0), P(x + 1, y0, 0), P(x + 1, b, 0), P(x, a, 0)] : [P(x + 1, y0, 0), P(x, y0, 0), P(x, a, 0), P(x + 1, b, 0)]; K.quad('printed', ...f, '#e2e0da'); const c = [P(x, a, 0.06), P(x + 1, b, 0.06), P(x + 1, b, -1.35), P(x, a, -1.35)]; if (s > 0) K.quad('pad', ...c, '#8f8c86'); else K.quad('pad', c[1], c[0], c[3], c[2], '#8f8c86'); const g = [P(x, a - 0.22, 0.06), P(x + 1, b - 0.22, 0.06), P(x + 1, b, 0.06), P(x, a, 0.06)]; if (s > 0) K.quad('pad', ...g, '#8f8c86'); else K.quad('pad', g[1], g[0], g[3], g[2], '#8f8c86'); const o = [P(x + 1, b - 0.6, -1.35), P(x, a - 0.6, -1.35), P(x, a, -1.35), P(x + 1, b, -1.35)]; if (s > 0) K.quad('pad', ...o, '#8f8c86'); else K.quad('pad', o[1], o[0], o[3], o[2], '#8f8c86');
    w.B(x, B1Y - 1, z - s * 0.02, x + 1, Math.max(a, b), z - s * 1.35, 'concrete', S); if (x % 3 === 0) { K.box('printed', x - 0.18, y0, z - 0.02 * s, x + 0.18, a - 0.24, z + s * 0.22, { bev: 0.03, col: '#cfcdc7', step: 3 }); } }
  for (const [z, s] of [[T.z0, 1], [T.z1, -1]]) { const P = []; for (let x = T.x0; x <= T.x1 - 3; x += 2) P.push([x, z - s * 0.3]); railRun(w, K, P, (x) => groundH(x, z - s * 0.9) + 0.28); }
  // portal
  { const x = T.x0, z0 = T.z0, z1 = T.z1, zc = 52.5, y0 = B1Y, dw = 3.6, dh = 2.9, F = (a, b, c, d) => K.face('printed', [x, b, c === undefined ? 0 : d], [0, 0, c - d], [0, a - b, 0], { col: '#e2e0da', step: 3 }); F(0.7, y0 - 0.3, z0, zc - dw / 2); F(0.7, y0 - 0.3, zc + dw / 2, z1); F(0.7, y0 + dh, zc - dw / 2, zc + dw / 2); K.face('pad', [x - 1.4, 0.7, z1 + 0.2], [1.46, 0, 0], [0, 0, z0 - z1 - 0.4], { col: '#8f8c86' }); K.box('pad', x - 1.4, -0.3, z0 - 0.2, x + 0.08, 0.7, z1 + 0.2, { col: '#8f8c86', bev: 0.03, step: 3 }); w.B(x - 1.4, -0.3, z0 - 0.2, x, 0.7, z1 + 0.2, 'concrete', S); w.wall('z', x - 0.15, z0, z1, y0, 6, 0.3, 'concrete', [{ at: zc, w: dw, y0: 0, y1: dh }], S);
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
