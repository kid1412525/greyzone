// ============================================================
// GREYZONE — 灰沢ダム: the hydro station on the east bank of the valley floor.
//  • 灰沢発電所 (powerhouse, PH rect): generator hall (two vertical units, 20 t overhead crane),
//    annex (switchgear, tool store [key], stairs → control room on the mezzanine = station power),
//    turbine basement (y −4.5, two stairs through the floor).
//  • Tailrace outfall + the work boat (conditional extract), the road bridge over the river.
//  • Penstock: two steel pipes down the east hillside, the long inspection stair beside them,
//    valve house + surge tank on the terrace by the upper east road.
//  • 開閉所 (switchyard): transformers, breakers, gantries, relay house [blue card], pylon.
// Everything static goes into the kit's merged builders; collision = World.B boxes (mostly invisible).
// ============================================================
import * as THREE from 'three';
import { lerp } from '../utils.js';
import { addLockedRoom } from '../doors.js';
import { CREST, BASE, PH, BRIDGE, RIVER_Y, groundY, riverX } from './dam-terrain.js';
import { Builder } from './dam-kit.js';

const PI = Math.PI;
const WALL = '#cfcbbd', STEEL = '#7d8782', RAILC = '#c9a227', GREEN = '#7f9488', DARK = '#3c4340';

/** Floor slab x0…x1 × z0…z1 with rectangular holes (stair wells). */
export function slab(w, x0, z0, x1, z1, y0, y1, holes, mat, o) {
  const zs = [...new Set([z0, z1, ...holes.flatMap((h) => [h.z0, h.z1])])].filter((z) => z >= z0 && z <= z1).sort((a, b) => a - b);
  for (let i = 1; i < zs.length; i++) {
    const a = zs[i - 1], b = zs[i], zm = (a + b) / 2;
    const cut = holes.filter((h) => zm > h.z0 && zm < h.z1).sort((p, q) => p.x0 - q.x0);
    let cur = x0;
    for (const h of cut) { if (h.x0 - cur > 0.02) w.B(cur, y0, a, h.x0, y1, b, mat, o); cur = h.x1; }
    if (x1 - cur > 0.02) w.B(cur, y0, a, x1, y1, b, mat, o);
  }
}

export function buildPower(w, K, rt) {
  K.region = 'power';
  powerhouse(w, K, rt);
  tailrace(w, K, rt);
  bridge(w, K);
  penstock(w, K);
  K.region = 'switch';
  switchyard(w, K);
}

// ============================================================ powerhouse
function powerhouse(w, K, rt) {
  const { x0, z0, x1, z1 } = PH, XA = 48, HH = 10, FG = 4.5, AH = 8.1;
  const C = K.b('conc'), St = K.b('steel'), So = K.b('solid');
  const o = { color: WALL }, MAT = 'dm_conc';
  const HA = { x0: 25.2, z0: -77, x1: 26.8, z1: -70.8 }, HB = { x0: 45, z0: -59.5, x1: 46.6, z1: -53.3 };   // basement stair wells
  const HM = { x0: 53.4, z0: -67.6, x1: 55.8, z1: -61.5 };                                                    // mezzanine stair well

  // ---- floors
  slab(w, x0, z0, x1, z1, -0.35, 0, [HA, HB], 'floor');
  slab(w, XA, z0, x1, z1, FG - 0.3, FG, [HM], 'floor');
  rt.navMasks.push({ x0: HA.x0 - 0.3, z0: HA.z0, x1: HA.x1 + 0.3, z1: HA.z1 - 0.6 }, { x0: HB.x0 - 0.3, z0: HB.z0 + 0.6, x1: HB.x1 + 0.3, z1: HB.z1 });

  // ---- hall walls (x 24…48), 10 m to the eaves
  const hi = (at) => ({ at, w: 2.6, y0: 4.6, y1: 8.6 });
  w.wall('z', x0, z0, z1, 0, HH, 0.5, MAT, [{ at: -57.5, w: 4.6, y0: 0, y1: 4.6 }, hi(-65.5), hi(-71.5)], o);
  w.wall('x', z0, x0 - 0.25, XA + 0.25, 0, HH, 0.5, MAT, [{ at: 45.5, w: 1.4, y0: 0, y1: 2.3 }, hi(30), hi(36), hi(42)], o);
  w.wall('x', z1, x0 - 0.25, XA + 0.25, 0, HH, 0.5, MAT, [{ at: 27.5, w: 1.4, y0: 0, y1: 2.3 }, hi(33), hi(39), hi(44.4)], o);
  // hall ↔ annex wall: door below, control-room windows + open gallery above
  w.wall('z', XA, z0 + 0.25, z1 - 0.25, 0, FG, 0.5, MAT, [{ at: -64.5, w: 1.6, y0: 0, y1: 2.3 }], o);
  w.wall('z', XA, z0 + 0.25, -70, FG, AH - FG, 0.5, MAT, [{ at: -75.6, w: 2.4, y0: 1.0, y1: 2.4 }, { at: -72.4, w: 2.4, y0: 1.0, y1: 2.4 }], o);
  w.wall('z', XA, -60, z1 - 0.25, FG, AH - FG, 0.5, MAT, [{ at: -56, w: 2.4, y0: 1.0, y1: 2.4 }], o);
  w.B(XA - 0.25, FG, -70, XA + 0.25, FG + 1.1, -60, MAT, o);                 // gallery parapet
  w.B(XA - 0.25, AH, z0 + 0.25, XA + 0.25, HH, z1 - 0.25, MAT, o);
  // window bars of the tall hall windows
  const bars = (axis, fixed, at) => { for (let k = -1; k <= 1; k++) { const a = at + k * 0.65; if (axis === 'x') St.bar([a, 4.6, fixed], [a, 8.6, fixed], 0.05, DARK); else St.bar([fixed, 4.6, a], [fixed, 8.6, a], 0.05, DARK); } for (const y of [5.6, 6.6, 7.6]) { if (axis === 'x') St.bar([at - 1.3, y, fixed], [at + 1.3, y, fixed], 0.05, DARK); else St.bar([fixed, y, at - 1.3], [fixed, y, at + 1.3], 0.05, DARK); } };
  for (const a of [-65.5, -71.5]) bars('z', x0, a);
  for (const a of [30, 36, 42]) bars('x', z0, a);
  for (const a of [33, 39, 44.4]) bars('x', z1, a);
  // facade: plinth, pilasters between the bays, cornice
  for (const [a, b, c, d] of [[x0 - 0.33, z0 - 0.33, x0 - 0.25, z1 + 0.33], [x0 - 0.33, z0 - 0.33, XA, z0 - 0.25], [x0 - 0.33, z1 + 0.25, XA, z1 + 0.33]]) { C.box(a, HH - 0.7, b, c, HH + 0.05, d, '#bdb9ab'); }
  for (const [a, b, c, d] of [[x0 - 0.31, z0 - 0.31, x0 - 0.25, -59.9], [x0 - 0.31, -55.1, x0 - 0.25, z1 + 0.31], [x0 - 0.31, z0 - 0.31, 44.7, z0 - 0.25], [46.3, z0 - 0.31, XA, z0 - 0.25], [x0 - 0.31, z1 + 0.25, 26.7, z1 + 0.31], [28.3, z1 + 0.25, XA, z1 + 0.31]]) K.b('mossy').box(a, 0, b, c, 1.0, d, '#9d9b8f');
  for (const z of [z0 + 0.1, -74.6, -68.5, -62.5, -52.6, z1 - 0.1]) C.box(x0 - 0.45, 0, z - 0.35, x0 - 0.25, HH, z + 0.35, '#c6c2b4');
  for (const x of [27, 33, 39, 47.2]) C.box(x - 0.35, 0, z0 - 0.45, x + 0.35, HH, z0 - 0.25, '#c6c2b4');
  for (const x of [30, 36, 42, 47.2]) C.box(x - 0.35, 0, z1 + 0.25, x + 0.35, HH, z1 + 0.45, '#c6c2b4');
  // roof: gable sheet + trusses; a flat invisible lid keeps the rain / grenades out
  K.gable(x0, z0, XA, z1, HH, 2.6, 'z', '#7d8a86', WALL, 0.6);
  w.B(x0, HH, z0, XA, HH + 0.2, z1, 'metal', { visible: false, noNav: true });
  for (let z = z0 + 3.2; z < z1 - 1; z += 4.9) {
    St.bar([x0 + 0.3, HH - 0.1, z], [XA - 0.3, HH - 0.1, z], 0.14, STEEL);
    St.bar([x0 + 0.3, HH - 0.1, z], [36, HH + 2.4, z], 0.12, STEEL); St.bar([XA - 0.3, HH - 0.1, z], [36, HH + 2.4, z], 0.12, STEEL);
    for (const k of [0.25, 0.5, 0.75]) { const x = lerp(x0, XA, k), y = HH + 2.4 * (1 - Math.abs(k - 0.5) * 2); St.bar([x, HH - 0.1, z], [x, y, z], 0.07, STEEL); }
  }
  // half-raised roller shutter of the loading door
  w.B(x0 - 0.12, 3.1, -59.8, x0 + 0.12, 4.6, -55.2, 'metal', { color: '#6d756f' });
  for (const z of [-59.85, -55.15]) St.box(x0 - 0.2, 0, z - 0.06, x0 + 0.2, 4.6, z + 0.06, DARK);
  C.box(x0 - 3.2, 0, -60.5, x0 - 0.25, 0.06, -54.5, '#b9b6aa');             // apron
  K.sign('灰沢発電所', x0 - 0.26, 7.6, -65, 'w', 7.2, 1.3, { bg: '#e6e2d4', fg: '#1d2a3a', sub: '出力 12,400 kW　昭和43年竣工' });
  K.sign('関係者以外立入禁止', x0 - 0.26, 1.7, -61.4, 'w', 1.5, 0.5, { bg: '#f2f0e6', fg: '#b02a1e' });
  K.sign('頭上注意', x0 + 0.27, 5.2, -57.5, 'e', 1.6, 0.5, { style: 'stripe', bg: '#e8c020', fg: '#1a1a1a' });
  K.lamp(x0 - 0.5, 5.4, -57.5, 0.2, '#ffe2b0', 0); K.lamp(27.5, 2.7, z1 + 0.45, 0.13, '#ffe2b0', 0); K.lamp(45.5, 2.7, z0 - 0.45, 0.13, '#ffe2b0', 0);
  // downpipes + cable ladder on the west face
  for (const z of [z0 + 0.6, z1 - 0.6]) St.tube([[x0 - 0.32, HH - 0.2, z], [x0 - 0.32, 0.1, z]], 0.07, '#6c736f', 6);
  St.box(x0 - 0.3, 0.4, -75.2, x0 - 0.26, HH - 0.6, -74.8, '#8a8f8c');

  // ---- generator hall
  (w.rooms ||= []).push({ x0: x0 + 0.3, z0: z0 + 0.3, x1: XA - 0.3, z1: z1 - 0.3, y0: 0, h: 6.2 });
  const UNITS = [[30.5, -65, '1'], [40.5, -65, '2']];
  for (const [ux, uz, no] of UNITS) {
    C.cyl(ux, 0, uz, 3.0, 0.22, '#b5b2a6', { seg: 24 });
    St.cyl(ux, 0.22, uz, 2.5, 1.5, GREEN, { seg: 24 });
    St.cyl(ux, 1.72, uz, 2.62, 0.12, '#66776c', { seg: 24 });
    St.cyl(ux, 1.84, uz, 1.25, 0.5, GREEN, { seg: 16 });
    St.cyl(ux, 2.34, uz, 0.72, 1.0, '#c8a23a', { seg: 14 });
    St.cyl(ux, 3.34, uz, 0.3, 0.25, DARK, { seg: 10 });
    for (let k = 0; k < 12; k++) { const a = (k / 12) * PI * 2; St.box(ux + Math.cos(a) * 2.52 - 0.06, 0.4, uz + Math.sin(a) * 2.52 - 0.06, ux + Math.cos(a) * 2.52 + 0.06, 1.6, uz + Math.sin(a) * 2.52 + 0.06, '#66776c'); }
    w.C(ux, 0, uz, 4.5, 1.84, 4.5, 'metal', { visible: false }); w.C(ux, 1.84, uz, 1.8, 1.6, 1.8, 'metal', { visible: false });
    K.sign(`${no}号発電機`, ux, 1.15, uz + 2.53, 's', 1.3, 0.42, { bg: '#e6e2d4', fg: '#1d2a3a', sub: '6,200 kW　300 rpm' });
    // yellow safety line + governor cabinet + oil pressure unit
    for (const [ax, az, bx, bz] of [[-3.4, -3.4, 3.4, -3.3], [-3.4, 3.3, 3.4, 3.4], [-3.4, -3.4, -3.3, 3.4], [3.3, -3.4, 3.4, 3.4]]) So.box(ux + ax, 0.004, uz + az, ux + bx, 0.012, uz + bz, '#c8a81e', 'b');
    w.C(ux - 1.6, 0, uz - 4.6, 1.6, 1.9, 0.7, 'metal', { color: '#59665e' });
    K.glow(ux - 2.1, 1.5, uz - 4.24, ux - 2.0, 1.58, uz - 4.22, '#40ff70', 1.6); K.glow(ux - 1.9, 1.5, uz - 4.24, ux - 1.8, 1.58, uz - 4.22, '#ff4030', 1.6);
    St.cyl(ux + 1.4, 0, uz - 4.6, 0.45, 1.5, '#8a6a3a', { seg: 12 }); w.C(ux + 1.4, 0, uz - 4.6, 0.9, 1.5, 0.9, 'metal', { visible: false });
    St.tube([[ux + 1.4, 1.3, uz - 4.6], [ux + 1.4, 1.3, uz - 3.2], [ux + 1.4, 0.5, uz - 2.6]], 0.05, '#8a6a3a', 6);
    (w.dmHum ||= []).push({ x: ux, y: 1.5, z: uz, v: 0.8 });
    K.cov(ux - 2.25, uz - 2.25, ux + 2.25, uz + 2.25, false);
  }
  // overhead crane (20 t): runway beams on corbels, double-girder bridge, trolley, hook
  for (const x of [x0 + 0.55, XA - 0.55]) { St.box(x - 0.2, 7.6, z0 + 0.3, x + 0.2, 8.1, z1 - 0.3, '#8a8f8c'); for (let z = z0 + 2; z < z1; z += 4.4) C.box(x - 0.3, 7.0, z - 0.3, x + 0.3, 7.6, z + 0.3, WALL); }
  const CZ = -71.2;
  for (const dz of [-0.75, 0.45]) St.box(x0 + 0.5, 8.15, CZ + dz, XA - 0.5, 9.0, CZ + dz + 0.3, RAILC);
  for (const x of [x0 + 0.55, XA - 0.55]) St.box(x - 0.45, 8.1, CZ - 1.3, x + 0.45, 8.5, CZ + 1.3, '#a8881e');
  St.box(39.6, 9.0, CZ - 0.9, 41.4, 9.55, CZ + 0.9, '#5f6a63'); St.box(40.1, 8.4, CZ - 0.3, 40.9, 9.0, CZ + 0.3, DARK);
  St.bar([40.5, 8.4, CZ], [40.5, 5.6, CZ], 0.04, '#222'); St.box(40.3, 5.2, CZ - 0.2, 40.7, 5.6, CZ + 0.2, RAILC); St.tube([[40.5, 5.2, CZ], [40.5, 4.9, CZ], [40.62, 4.78, CZ], [40.5, 4.66, CZ], [40.38, 4.78, CZ]], 0.035, '#222', 5);
  K.sign('20t', 34, 8.58, CZ + 0.76, 's', 1.2, 0.6, { bg: '#c9a227', fg: '#1a1a1a' });
  St.tube([[XA - 0.6, 8.3, CZ], [XA - 0.6, 6.0, CZ + 2], [XA - 0.6, 6.2, -60]], 0.03, '#222', 5);   // festoon cable
  // laydown area: rotor cover on timbers, tool boards, lockers, drums
  St.cyl(34.5, 0.35, -56.6, 1.5, 0.5, '#66776c', { seg: 18 }); w.C(34.5, 0, -56.6, 3.0, 0.85, 3.0, 'metal', { visible: false });
  for (const dz of [-0.9, 0.9]) w.B(33.1, 0, -56.6 + dz - 0.12, 35.9, 0.35, -56.6 + dz + 0.12, 'wood', { collide: false });
  K.cov(33, -58.1, 36, -55.1, true);
  w.C(39.5, 0, -52.75, 3.0, 1.9, 0.5, 'metal', { color: '#4d5a66' });                              // lockers (south wall)
  w.C(31, 0, -77.45, 2.4, 0.9, 0.7, 'wood'); w.C(36.5, 0, -77.4, 3.2, 2.0, 0.6, 'metal', { color: '#59665e' });   // bench + panel (north wall)
  K.sign('整理整頓', 31, 2.3, z0 + 0.27, 's', 1.6, 0.45, { bg: '#f2f0e6', fg: '#1f5a36' }); K.sign('安全第一', 36, 3.6, z1 - 0.27, 'n', 2.4, 0.7, { bg: '#f2f0e6', fg: '#1f5a36' });
  for (const [x, z, c] of [[42.2, -76.6, '#3d5a7a'], [43.2, -76.8, '#3d5a7a'], [42.7, -75.8, '#7a3d32']]) { St.cyl(x, 0, z, 0.3, 0.9, c, { seg: 10 }); w.C(x, 0, z, 0.6, 0.9, 0.6, 'metal', { visible: false }); }
  w.C(26, 0, -66.5, 1.2, 1.1, 2.4, 'wood'); K.cov(25.4, -67.7, 26.6, -65.3, true);                  // crated spare
  // floor hatch (checker plate) over the turbine pit + railings round the stair wells
  So.box(34.2, 0.004, -70.6, 37, 0.02, -68.4, '#5a605c', 'b');
  K.rail([[HA.x1, 0, HA.z1], [HA.x1, 0, HA.z0 + 0.1]], { color: RAILC }); K.rail([[HB.x0, 0, HB.z0], [HB.x0, 0, HB.z1 - 0.1]], { color: RAILC }); K.rail([[HB.x1, 0, HB.z0], [HB.x1, 0, HB.z1 - 0.1]], { color: RAILC });
  K.sign('地下 水車室', HA.x1 + 0.1, 1.5, HA.z1 + 0.6, 'e', 1.3, 0.4, { bg: '#1d2a3a' }); K.sign('地下 水車室', HB.x0 - 0.1, 1.5, HB.z0 - 0.6, 'w', 1.3, 0.4, { bg: '#1d2a3a' });
  w.lootAt('toolbox', 31, 0.9, -77.4); w.lootAt('toolbox', 34.5, 0.85, -56.6); w.lootAt('crate', 46, 0, -74.5, 0.4); w.lootAt('jacket', 39.5, 1.9, -52.8); w.lootAt('crate', 26.2, 0, -62.5, PI / 2);
  w.lootAt('weaponbox', 44.2, 0, -62.2, PI / 2); w.lootAt('medcase', 25, 1.2, -55.4);

  // ---- basement (turbine floor, y −4.5): walls stand 1 m inside the footprint
  const BW = '#a9a79b', bo = { color: BW };
  w.B(x0, BASE - 0.3, z0, 25.2, -0.35, z1, 'dm_mossy', bo); w.B(54.8, BASE - 0.3, z0, x1, -0.35, z1, 'dm_mossy', bo);
  w.B(25.2, BASE - 0.3, z0, 54.8, -0.35, -77, 'dm_mossy', bo); w.B(25.2, BASE - 0.3, -53, 54.8, -0.35, z1, 'dm_mossy', bo);
  w.B(25.2, BASE - 0.3, -77, 54.8, BASE + 0.02, -53, 'floor', { color: '#8f8d84' });
  w.stairs(26, -76.9, 's', 1.6, -BASE, BASE, 'dm_conc'); w.stairs(45.8, -53.3, 'n', 1.6, -BASE, BASE, 'dm_conc');
  K.rail([[26.8, BASE, -76.9], [26.8, 0, -70.8]], { collide: false, color: RAILC }); K.rail([[45, BASE, -53.3], [45, 0, -59.4]], { collide: false, color: RAILC });
  (w.rooms ||= []).push({ x0: 25.2, z0: -77, x1: 54.8, z1: -53, y0: BASE, h: 4.1 });
  for (const [ux, uz, no] of UNITS) {
    St.cyl(ux, BASE, uz, 2.0, 1.5, '#5f6a63', { seg: 20 }); St.cyl(ux, BASE + 1.5, uz, 1.1, 0.5, '#5f6a63', { seg: 16 }); St.cyl(ux, BASE + 2.0, uz, 0.4, -BASE - 2.35, '#8a8f8c', { seg: 10 });
    for (let k = 0; k < 16; k++) { const a = (k / 16) * PI * 2; St.box(ux + Math.cos(a) * 2.02 - 0.05, BASE + 1.3, uz + Math.sin(a) * 2.02 - 0.05, ux + Math.cos(a) * 2.02 + 0.05, BASE + 1.56, uz + Math.sin(a) * 2.02 + 0.05, DARK); }
    w.C(ux, BASE, uz, 3.6, 2.0, 3.6, 'metal', { visible: false });
    St.tube([[ux + 5.4, BASE - 0.4, uz + 1.25], [ux + 4.6, BASE + 0.85, uz + 1.25], [ux + 0.4, BASE + 0.85, uz + 1.25]], 0.75, '#6e5a4a', 10);
    St.cyl(ux + 3.2, BASE + 0.85, uz + 1.25, 0.95, 0.3, '#3d5a7a', { seg: 14, axis: 'x' }); St.cyl(ux + 3.35, BASE + 1.8, uz + 1.25, 0.06, 0.7, DARK, { seg: 6 }); St.cyl(ux + 3.35, BASE + 2.5, uz + 1.25, 0.35, 0.05, '#b02a1e', { seg: 12 });
    w.B(ux + 1.8, BASE, uz + 0.4, ux + 5.2, BASE + 1.7, uz + 2.1, 'metal', { visible: false });
    K.sign(`${no}号水車`, ux, BASE + 2.2, uz - 2.3, 'n', 1.2, 0.4, { bg: '#e6e2d4', fg: '#1d2a3a', sub: '立軸フランシス' });
    K.cov(ux - 1.8, uz - 1.8, ux + 1.8, uz + 1.8, false);
  }
  // drainage sump, cable trays, wall pipes, seepage
  So.box(27.6, BASE + 0.021, -56.4, 30.2, BASE + 0.03, -54.2, '#1c2422', 'b'); K.rail([[27.5, BASE, -56.5], [30.3, BASE, -56.5], [30.3, BASE, -54.1]], { color: RAILC, h: 1.0, rails: [1.0, 0.5] });
  St.cyl(31.4, BASE, -55, 0.4, 1.1, '#3d5a7a', { seg: 10 }); w.C(31.4, BASE, -55, 0.8, 1.1, 0.8, 'metal', { visible: false }); St.tube([[31.4, BASE + 0.9, -55], [31.4, BASE + 0.9, -53.3], [31.4, -0.5, -53.3]], 0.09, '#3d5a7a', 6);
  for (const z of [-76.6, -53.4]) { St.box(27, -1.0, z - 0.25, 54, -0.94, z + 0.25, '#8a8f8c'); for (let x = 28; x < 54; x += 3) St.bar([x, -0.94, z], [x, -0.35, z], 0.04, '#8a8f8c'); St.tube([[27, -0.9, z], [54, -0.9, z]], 0.06, '#222', 5); }
  St.tube([[54.6, BASE + 2.6, -76], [54.6, BASE + 2.6, -54]], 0.14, '#6e8a6a', 8); St.tube([[54.5, BASE + 3.1, -76], [54.5, BASE + 3.1, -54]], 0.08, '#a06a3a', 6);
  w.C(50, BASE, -74.5, 2.2, 1.9, 0.8, 'metal', { color: '#59665e' }); w.C(52.6, BASE, -74.5, 1.4, 1.2, 0.8, 'metal', { color: '#6a6f6a' });
  w.C(36, BASE, -75.8, 2.0, 0.8, 0.9, 'wood'); K.cov(35, -76.3, 37, -75.3, true);
  K.sign('落水注意', 30.4, BASE + 1.5, -56.5, 'n', 0.9, 0.4, { style: 'stripe', bg: '#e8c020', fg: '#1a1a1a' });
  K.sign('排水ポンプ盤', 50, BASE + 2.3, -74.9, 's', 1.2, 0.35, { bg: '#1d2a3a' });
  w.lootAt('toolbox', 36, BASE + 0.8, -75.8); w.lootAt('crate', 52, BASE, -56, 0.3); w.lootAt('jacket', 52.6, BASE + 1.2, -74.5); w.lootAt('military', 48.6, BASE, -55.2, PI / 2); w.lootAt('medcase', 27.5, BASE, -60.5, PI / 2);

  // ---- annex (x 48…56): ground floor switchgear + tool store, mezzanine = control room, gallery, break room
  const hiA = (at) => ({ at, w: 2.4, y0: 5.5, y1: 6.9 });
  w.wall('z', x1, z0, z1, 0, AH, 0.4, MAT, [hiA(-74), hiA(-56.2)], o);
  w.wall('x', z0, XA + 0.25, x1 + 0.2, 0, FG, 0.5, MAT, [{ at: 51.5, w: 1.3, y0: 0, y1: 2.2 }], o);
  w.wall('x', z0, XA + 0.25, x1 + 0.2, FG, AH - FG, 0.5, MAT, [{ at: 52.4, w: 2.4, y0: 1.0, y1: 2.4 }], o);
  w.wall('x', z1, XA + 0.25, x1 + 0.2, 0, AH, 0.5, MAT, [hiA(52)], o);
  w.B(XA + 0.25, AH, z0 - 0.3, x1 + 0.3, AH + 0.3, z1 + 0.3, MAT, { color: '#8d8f8a' });
  for (const [a, b, c, d] of [[XA + 0.25, z0 - 0.3, x1 + 0.3, z0 - 0.1], [XA + 0.25, z1 + 0.1, x1 + 0.3, z1 + 0.3], [x1 + 0.1, z0 - 0.3, x1 + 0.3, z1 + 0.3]]) w.B(a, AH + 0.3, b, c, AH + 0.8, d, MAT, o);
  St.box(50, AH + 0.3, -74, 52, AH + 1.4, -72, '#8a8f8c'); St.box(53, AH + 0.3, -58, 54.4, AH + 1.1, -56.6, '#8a8f8c'); w.B(50, AH + 0.3, -74, 52, AH + 1.4, -72, 'metal', { visible: false });
  K.lamp(51.5, 2.6, z0 - 0.45, 0.13, '#ffe2b0', 0);
  // ground floor: switchgear line-up (north), corridor, stairs, tool store (south)
  (w.rooms ||= []).push({ x0: XA + 0.3, z0: z0 + 0.3, x1: x1 - 0.3, z1: -60.2, y0: 0, h: FG - 0.3 }, { x0: XA + 0.3, z0: -59.8, x1: x1 - 0.3, z1: z1 - 0.3, y0: 0, h: FG - 0.3 });
  for (let i = 0; i < 5; i++) { w.C(49.2 + i * 1.05, 0, -72.2, 1.0, 2.2, 0.9, 'metal', { color: i % 2 ? '#5d6a62' : '#56625b' }); K.glow(48.9 + i * 1.05, 1.7, -71.74, 49.0 + i * 1.05, 1.76, -71.72, i === 3 ? '#ff4030' : '#40ff70', 1.5); }
  K.cov(48.7, -72.7, 53.9, -71.7, false);
  K.sign('6.6kV 高圧配電盤', 51.3, 2.5, -71.73, 's', 2.4, 0.4, { bg: '#1d2a3a' }); K.sign('高電圧', 48.27, 1.7, -68.4, 'e', 0.8, 0.6, { style: 'danger', bg: '#f2f0e6', fg: '#1a1a1a', sub: '感電注意' });
  w.C(54.9, 0, -76, 1.2, 1.4, 2.6, 'metal', { color: '#3f4a45' }); K.sign('蓄電池', 54.28, 1.0, -76, 'w', 0.8, 0.3, { bg: '#1d2a3a' });
  w.stairs(54.6, HM.z1, 'n', 2.0, FG, 0, 'dm_conc');
  K.rail([[HM.x0, FG, HM.z0], [HM.x0, FG, HM.z1], [HM.x1 - 0.1, FG, HM.z1]], { color: RAILC });
  K.rail([[53.6, 0, HM.z1], [53.6, FG, HM.z0]], { collide: false, color: RAILC });
  addLockedRoom(w, {
    id: 'dm_tool', name: '発電所 工具庫', key: 'key_dm_tool',
    x0: XA + 0.25, z0: -60, x1: x1 - 0.2, z1: z1 - 0.25, y0: 0, h: FG - 0.3, t: 0.25, mat: MAT, walls: 'n', roof: false, floor: false,
    door: { side: 'n', at: 50.6, w: 1.2, h: 2.1, color: '#56605a' },
    loot: [
      { type: 'toolbox', x: 49.2, y: 0.9, z: -53.1 }, { type: 'toolbox', x: 51, y: 0.9, z: -53.1 }, { type: 'weaponbox', x: 54.6, z: -57.6, rot: PI / 2 },
      { type: 'crate', table: 'lk_cache', x: 54.4, z: -54 }, { type: 'jacket', x: 48.9, y: 1.6, z: -57.2 }, { type: 'crate', x: 52.6, z: -58.6, rot: 0.2 },
    ],
    props: () => {
      w.C(50.2, 0, -53.05, 3.4, 0.9, 0.8, 'wood'); w.C(48.75, 0, -57.2, 0.6, 2.0, 2.4, 'metal', { color: '#4d5a66' });
      K.sign('工具庫', 50.6, 2.45, -60.14, 'n', 1.0, 0.32, { bg: '#1d2a3a' }); K.sign('持出簿に記入のこと', 52.4, 1.6, z1 - 0.52, 'n', 1.4, 0.36, { bg: '#f2f0e6', fg: '#1d2a3a' });
    },
  });
  w.lootAt('filing', 48.8, 0, -77.2); w.lootAt('jacket', 54.9, 1.4, -76); w.lootAt('toolbox', 49, 0, -61, 0.3);

  // mezzanine: control room (north), gallery over the hall, break room (south)
  w.wall('x', -70, XA + 0.25, x1 - 0.2, FG, AH - FG, 0.2, MAT, [{ at: 54.6, w: 1.2, y0: 0, y1: 2.1 }, { at: 50.6, w: 2.4, y0: 1.0, y1: 2.2 }], o);
  w.wall('x', -60, XA + 0.25, x1 - 0.2, FG, AH - FG, 0.2, MAT, [{ at: 50.4, w: 1.2, y0: 0, y1: 2.1 }], o);
  (w.rooms ||= []).push({ x0: XA + 0.3, z0: z0 + 0.3, x1: x1 - 0.3, z1: -70.1, y0: FG, h: AH - FG }, { x0: XA + 0.3, z0: -69.9, x1: x1 - 0.3, z1: -60.1, y0: FG, h: AH - FG }, { x0: XA + 0.3, z0: -59.9, x1: x1 - 0.3, z1: z1 - 0.3, y0: FG, h: AH - FG });
  // control desk under the hall windows, mimic board, the station-service switchboard
  w.B(48.5, FG, -77, 49.5, FG + 0.85, -71, 'metal', { color: '#5d6a62' }); So.box(48.5, FG + 0.85, -77, 49.6, FG + 1.0, -71, '#2c3331', 'b');
  for (let i = 0; i < 9; i++) K.glow(48.8, FG + 1.0, -76.6 + i * 0.62, 48.95, FG + 1.012, -76.48 + i * 0.62, ['#40ff70', '#ffb020', '#40ff70', '#ff4030'][i % 4], 1.4);
  w.B(51.2, FG, -77.72, 55.6, FG + 2.2, -77.3, 'metal', { color: '#49544e' });
  K.sign('系統監視盤', 53.9, FG + 1.9, -77.28, 's', 2.6, 0.34, { bg: '#1d2a3a' });
  for (let i = 0; i < 14; i++) K.glow(53 + (i % 7) * 0.36, FG + 1.1 + Math.floor(i / 7) * 0.3, -77.29, 53.1 + (i % 7) * 0.36, FG + 1.16 + Math.floor(i / 7) * 0.3, -77.28, i % 5 === 2 ? '#ff4030' : '#40ff70', 1.4);
  K.sign('所内電源盤', 52, FG + 1.45, -77.28, 's', 0.9, 0.3, { bg: '#b02a1e', fg: '#ffffff' });
  w.dmPower = { x: 52, y: FG + 1.0, z: -77.2, nz: 1 };
  w.C(53.4, FG, -72.4, 1.8, 0.75, 0.9, 'wood'); w.C(55.3, FG, -74.4, 0.5, 1.8, 1.6, 'metal', { color: '#4d5a66' });
  K.sign('中央制御室', 54.6, FG + 2.4, -69.88, 's', 1.2, 0.32, { bg: '#1d2a3a' }); K.sign('運転日誌', 55.02, FG + 1.5, -74.4, 'w', 0.6, 0.25, { bg: '#f2f0e6', fg: '#1d2a3a' });
  w.lootAt('computer', 53.4, FG + 0.75, -72.4); w.lootAt('filing', 55.3, FG, -71); w.lootAt('jacket', 49, FG + 1.0, -73.5); w.lootAt('safe', 55.2, FG, -76.4, -PI / 2);
  // gallery: bench, coat rack; break room: table, cot, fridge
  w.C(50.4, FG, -60.6, 2.4, 0.45, 0.5, 'wood'); w.lootAt('jacket', 50.4, FG + 0.45, -60.6);
  w.C(52, FG, -56, 1.8, 0.75, 1.0, 'wood'); w.C(55.2, FG, -53.4, 0.9, 0.5, 2.0, 'wood', { color: '#7a8a8a' }); w.C(48.8, FG, -52.8, 0.7, 1.7, 0.7, 'metal', { color: '#d8d8d0' });
  K.sign('休憩室', 50.4, FG + 2.4, -60.12, 'n', 1.0, 0.32, { bg: '#1d2a3a' });
  w.lootAt('medcase', 55.2, FG + 0.5, -53.4); w.lootAt('jacket', 52, FG + 0.75, -56); w.lootAt('crate', 54.8, FG, -58.8, 0.2);

  // ---- outside: thrust block where the penstock enters, hillside retaining wall behind the annex
  w.B(x1 + 0.2, 0, -69.4, 60.6, 3.6, -60.6, MAT, o);
  C.box(x1 + 0.2, 3.6, -69.4, 59.4, 4.4, -60.6, WALL);
  K.cov(56.2, -69.4, 60.6, -60.6, false);
  // station yard: parked truck, pole transformer, stacked stop logs, drums
  w.vehicle(12, -72, 0, 'truck'); K.cov(10.7, -76.5, 13.3, -67.8, false);
  w.vehicle(19.5, -56.5, PI / 2, 'van'); K.cov(16.9, -57.5, 22.1, -55.5, false);
  for (let i = 0; i < 3; i++) w.B(7, i * 0.42, -84 + i * 0.1, 13, i * 0.42 + 0.4, -82.8 + i * 0.1, 'rust');
  K.cov(7, -84, 13, -82.6, true);
  w.C(20.5, 0, -80.5, 2.4, 1.3, 1.2, 'wood'); K.cov(19.3, -81.1, 21.7, -79.9, true);
  w.lootAt('crate', 20.5, 1.3, -80.5); w.lootAt('toolbox', 13.6, 0, -66.5); w.lootAt('jacket', 19.5, 0, -54.6);
  K.streetLamp(21, 0, -49.5, 0, -1); K.streetLamp(8, 0, -79, 1, 0); K.streetLamp(22.4, 0, -84.5, -1, 0);
  K.sign('灰沢発電所　構内徐行', 15.2, 1.6, -48.6, 's', 2.4, 0.6, { bg: '#f2f0e6', fg: '#1d2a3a' }); St.bar([14.2, 0, -48.6], [14.2, 1.9, -48.6], 0.07, '#8a8f8c'); St.bar([16.2, 0, -48.6], [16.2, 1.9, -48.6], 0.07, '#8a8f8c');
}

// ============================================================ tailrace outfall + work boat
function tailrace(w, K, rt) {
  const C = K.b('mossy'), St = K.b('steel'), M = K.M;
  // bank wall along the river (x −5.4) with the two draft-tube mouths
  const X = -5.2, Z0 = -76, Z1 = -54;
  w.B(X - 0.5, -3, Z0, X + 0.5, 0.3, Z1, 'dm_mossy', { color: '#a9a79b' });
  for (const z of [-63, -59]) {
    K.b('solid').box(X - 0.56, -2.3, z - 1.3, X - 0.5, -0.4, z + 1.3, '#0c1110', 'b');
    C.box(X - 0.7, -0.4, z - 1.6, X - 0.5, -0.1, z + 1.6, '#a9a79b'); for (const s of [-1, 1]) C.box(X - 0.7, -2.4, z + s * 1.45 - 0.15, X - 0.5, -0.4, z + s * 1.45 + 0.15, '#a9a79b');
    K.b('flow').quad([X - 0.58, -0.5, z - 1.2], [X - 0.58, -0.5, z + 1.2], [X - 2.6, RIVER_Y + 0.03, z + 1.6], [X - 2.6, RIVER_Y + 0.03, z - 1.6], '#ffffff', [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  K.rail([[X, 0.3, Z0], [X, 0.3, -70.2]], { color: RAILC }); K.rail([[X, 0.3, -67.4], [X, 0.3, Z1]], { color: RAILC });
  K.sign('放水口', X - 0.52, -0.05, -61, 'w', 1.6, 0.4, { bg: '#f2f0e6', fg: '#1d2a3a' });
  K.sign('急な増水に注意', X + 0.02, 1.35, -66.6, 'e', 1.6, 0.5, { style: 'danger', bg: '#f2f0e6', fg: '#1a1a1a', sub: 'サイレンが鳴ったら川から離れる' });
  St.bar([X, 0.3, -66.6], [X, 1.7, -66.6], 0.06, '#8a8f8c');
  // boat steps: a steel ladder down the wall + mooring bollards
  for (const s of [-0.3, 0.3]) St.bar([X - 0.56, -2.6, -68.8 + s], [X - 0.56, 1.2, -68.8 + s], 0.05, '#8a8f8c');
  for (let y = -2.4; y < 0.3; y += 0.3) St.bar([X - 0.56, y, -69.1], [X - 0.56, y, -68.5], 0.035, '#8a8f8c');
  for (const z of [-71.5, -66]) { St.cyl(X + 1.0, 0, z, 0.16, 0.5, DARK, { seg: 8 }); St.cyl(X + 1.0, 0.5, z, 0.22, 0.08, DARK, { seg: 8 }); }
  w.lootAt('crate', -1.2, 0, -72.5, 0.5); w.C(-1.4, 0, -64.4, 1.2, 0.9, 1.2, 'wood'); K.cov(-2, -65, -0.8, -63.8, true);

  // the work boat: sits on the river bed until the discharge lifts it (DamRuntime moves the group)
  const B = new Builder(false), hull = '#c9cdc6', L = 2.6, W = 0.95;
  B.box(-W, 0, -L, W, 0.55, L - 1.1, hull, 't'); B.box(-W + 0.08, 0.08, -L + 0.08, W - 0.08, 0.12, L - 1.1, '#8a8f8c', 'b');
  B.tri([-W, 0, L - 1.1], [0, 0.1, L], [-W, 0.55, L - 1.1], hull); B.tri([-W, 0.55, L - 1.1], [0, 0.1, L], [0, 0.62, L], hull);
  B.tri([W, 0, L - 1.1], [W, 0.55, L - 1.1], [0, 0.1, L], hull); B.tri([W, 0.55, L - 1.1], [0, 0.62, L], [0, 0.1, L], hull);
  B.tri([-W, 0, L - 1.1], [W, 0, L - 1.1], [0, 0.1, L], hull); B.tri([-W, 0.55, L - 1.1], [0, 0.62, L], [W, 0.55, L - 1.1], '#8a8f8c');
  for (const s of [-1, 1]) B.box(s * W - 0.05, 0.5, -L, s * W + 0.05, 0.6, L - 1.1, '#d06a1e');
  B.box(-W, 0.3, -0.9, W, 0.36, -0.5, '#8a6a4a'); B.box(-W, 0.3, 0.5, W, 0.36, 0.9, '#8a6a4a');
  B.box(-0.18, 0.35, -L - 0.25, 0.18, 0.95, -L, '#2c3331'); B.box(-0.05, -0.3, -L - 0.2, 0.05, 0.4, -L - 0.08, '#2c3331'); B.bar([0, 0.9, -L - 0.1], [0, 1.0, -L + 0.7], 0.04, '#2c3331');
  B.box(-0.5, 0.12, -2.0, 0.1, 0.42, -1.5, '#b02a1e');
  const mesh = B.build(M.steel), G = new THREE.Group();
  G.add(mesh); G.position.set(-9.2, -2.15, -69.3); G.rotation.set(0.05, 0.16, 0.24); w.objects.add(G);
  w.dmBoat = { G, dry: -2.15, wet: -0.42, tilt: 0.24 };
  // high water during the discharge: a second river surface, shown only then
  const pos = [], uv = [], idx = [];
  let v = 0, k = 0;
  for (let z = -16; z >= -300; z -= (z > -140 ? 4 : 20)) { const x = riverX(z), hw = 13.5; pos.push(x - hw, -0.18, z, x + hw, -0.18, z); uv.push(0, v, 1, v); v += (z > -140 ? 4 : 20) / 12; if (k) idx.push(k - 2, k, k - 1, k - 1, k, k + 1); k += 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const flood = new THREE.Mesh(g, M.river); flood.renderOrder = 1; flood.visible = false; w.objects.add(flood); rt.floodMesh = flood;
}

// ============================================================ road bridge (a four-cell box culvert: the deck itself is terrain)
function bridge(w, K) {
  const { x0, x1, z0, z1, y } = BRIDGE, C = K.b('mossy'), So = K.b('solid'), A = K.b('asphalt');
  const HX0 = -22, HX1 = 2, HZ0 = -48, HZ1 = -40;   // the hole left in the ground mesh (2 m cells)
  C.box(HX0, -2.6, HZ0, HX1, y - 0.04, HZ1, '#a9a79b');
  A.quad([x0 - 1, y + 0.005, z1 - 0.5], [x1 + 1, y + 0.005, z1 - 0.5], [x1 + 1, y + 0.005, z0 + 0.5], [x0 - 1, y + 0.005, z0 + 0.5], '#8c8c88');
  for (const z of [z0, z1]) { const s = z === z0 ? -1 : 1; C.box(x0 - 1, y, Math.min(z, z - s * 0.5), x1 + 1, y + 0.25, Math.max(z, z - s * 0.5), '#b5b2a6'); }
  const n = 4, cw = 3.75;
  for (let i = 0; i < n; i++) for (const [z, s] of [[HZ0, -1], [HZ1, 1]]) {
    const a = -19 + i * cw + 0.35, b = a + cw - 0.7, zz = z + s * 0.02;
    So.quad(s > 0 ? [a, -2.4, zz] : [b, -2.4, zz], s > 0 ? [b, -2.4, zz] : [a, -2.4, zz], s > 0 ? [b, 0.15, zz] : [a, 0.15, zz], s > 0 ? [a, 0.15, zz] : [b, 0.15, zz], '#0b0f0e');
  }
  for (const z of [z0 + 0.25, z1 - 0.25]) K.rail([[x0 - 1, y + 0.25, z], [x1 + 1, y + 0.25, z]], { h: 0.85, rails: [0.85, 0.45], step: 2.3, color: '#b9bdb8', t: 0.07 });
  K.sign('灰沢橋', x0 - 1.02, y + 0.75, z1 - 0.25, 'w', 0.9, 0.35, { bg: '#3a3f3c', fg: '#e8e4d6' }); K.sign('はいさわばし', x1 + 1.02, y + 0.75, z0 + 0.25, 'e', 0.9, 0.35, { bg: '#3a3f3c', fg: '#e8e4d6' });
  K.sign('重量制限 14t', x1 + 4, 2.1, z0 - 0.6, 'e', 0.9, 0.9, { bg: '#f2f0e6', fg: '#b02a1e' }); K.b('steel').bar([x1 + 4, groundY(x1 + 4, z0 - 0.6), z0 - 0.6], [x1 + 4, 2.5, z0 - 0.6], 0.07, '#8a8f8c');
}

// ============================================================ penstock, inspection stair, valve house, surge tank
function penstock(w, K) {
  const C = K.b('conc'), St = K.b('steel');
  const XB = 58, XT = 98, slope = (x) => Math.max(0, Math.min(1, (x - XB) / (XT - XB))) * CREST, PIPE = '#6e7f76', k = CREST / (XT - XB), len = Math.hypot(1, k);
  for (const z of [-63, -67]) {
    St.tube([[104, CREST + 1.25, z], [XT + 0.6, CREST + 1.25, z], [XB + 1.2, slope(XB + 1.2) + 1.35, z], [56.4, 1.3, z]], 1.0, PIPE, 14);
    for (let x = XB + 4; x < XT - 1; x += 6) St.tube([[x - 0.12 / len, slope(x) + 1.35 - 0.12 * k / len, z], [x + 0.12 / len, slope(x) + 1.35 + 0.12 * k / len, z]], 1.09, '#5f6f66', 14);   // stiffener rings
    for (const x of [XB + 13, XB + 27]) St.tube([[x - 0.4 / len, slope(x) + 1.35 - 0.4 * k / len, z], [x + 0.4 / len, slope(x) + 1.35 + 0.4 * k / len, z]], 1.16, '#4a5a52', 14);          // expansion joints
  }
  // saddles + anchor blocks, the pipes' collision as 1 m steps
  for (let x = XB + 4; x < XT - 2; x += 6) { const big = Math.round((x - XB - 4) / 6) % 3 === 1; C.box(x - (big ? 1.3 : 0.45), slope(x - 1.5) - 0.6, -68.7, x + (big ? 1.3 : 0.45), slope(x) + (big ? 1.3 : 0.75), -61.3, '#b5b2a6'); }
  for (let x = XB; x < XT; x += 1) w.B(x, slope(x) - 0.2, -68.1, x + 1, slope(x + 1) + 2.3, -61.9, 'metal', { visible: false, noNav: true });
  w.B(XT, CREST, -68.1, XT + 0.6, CREST + 2.3, -61.9, 'metal', { visible: false });
  // inspection stair (the walking surface is the terrain strip z −59…−57: these are its treads)
  const steps = Math.round(CREST / 0.2), run = (XT - XB) / steps;
  for (let i = 0; i < steps; i++) { const xa = XB + i * run, top = (i + 1) * 0.2; C.box(xa, top - 0.3, -59, xa + run, top, -57, i % 15 === 14 ? '#aaa79b' : '#bdbaae', 'b'); w.B(xa, top - 0.5, -59, xa + run, top, -57, 'concrete', { visible: false, noNav: true }); }
  K.rail([[XB, 0, -59.05], [XT, CREST, -59.05]], { collide: false, step: 2.2, color: '#8a8f8c' }); K.rail([[XB, 0, -56.95], [XT, CREST, -56.95]], { collide: false, step: 2.2, color: '#8a8f8c' });
  K.sign('鉄管路 巡視階段', XB - 0.6, 1.5, -58, 'w', 1.5, 0.45, { bg: '#f2f0e6', fg: '#1d2a3a', sub: '180段　足元注意' }); St.bar([XB - 0.6, 0, -58.8], [XB - 0.6, 1.8, -58.8], 0.06, '#8a8f8c');
  K.sign('水圧鉄管 φ2000', 74, slope(74) + 2.45, -63, 0, 2.0, 0.4, { bg: '#f2f0e6', fg: '#1d2a3a' });

  // ---- valve house (terrace y 36)
  const Y = CREST, vx0 = 98.6, vx1 = 104, vz0 = -70, vz1 = -60;
  K.bld({ x0: vx0, z0: vz0, x1: vx1, z1: vz1, y0: Y, h: 4.2, color: WALL, t: 0.35, doors: { e: [{ at: -61.6, w: 1.3 }], s: [{ at: 101.6, w: 1.3 }] }, wins: { e: [{ at: -66, w: 2.2, y0: 1.2, y1: 2.6 }], n: [{ at: 101.3, w: 2.0, y0: 1.2, y1: 2.6 }] }, roofColor: '#8d8f8a' });
  for (const z of [-63, -67]) {
    St.cyl(100.6 - 0.25, Y + 1.25, z, 1.3, 0.5, '#3d5a7a', { seg: 16, axis: 'x' });
    St.cyl(100.6, Y + 2.5, z, 0.08, 0.9, DARK, { seg: 6 }); St.cyl(100.6, Y + 3.4, z, 0.45, 0.06, '#b02a1e', { seg: 14 });
    w.B(vx0 + 0.2, Y, z - 1.15, 103.0, Y + 2.4, z + 1.15, 'metal', { visible: false });
  }
  K.sign('バルブ室', 104.2, Y + 2.7, -61.6, 'e', 1.1, 0.34, { bg: '#1d2a3a' }); K.sign('入口弁 開度', 103.8, Y + 1.7, -64.4, 'w', 0.9, 0.3, { bg: '#f2f0e6', fg: '#1d2a3a' });
  w.lootAt('toolbox', 103.2, Y, -68.9); w.lootAt('jacket', 103.3, Y, -64.9); w.lootAt('crate', 99.4, Y, -60.8, 0.2);
  K.lamp(104.3, Y + 2.9, -61.6, 0.13, '#ffe2b0', Y); K.cov(vx0, vz0, vx1, vz1, false);
  // ---- surge tank + its ladder cage, fence along the terrace edge
  const tx = 101.4, tz = -74.2;
  St.cyl(tx, Y, tz, 2.3, 11, '#9aa39d', { seg: 20 }); St.cyl(tx, Y + 11, tz, 2.45, 0.25, '#7d8782', { seg: 20 }); for (const y of [3, 6, 9]) St.cyl(tx, Y + y, tz, 2.34, 0.12, '#7d8782', { seg: 20 });
  w.C(tx, Y, tz, 4.1, 11.2, 4.1, 'metal', { visible: false }); K.cov(tx - 2.1, tz - 2.1, tx + 2.1, tz + 2.1, false);
  for (const s of [-0.25, 0.25]) St.bar([tx + 2.4, Y, tz + s], [tx + 2.4, Y + 11.6, tz + s], 0.05, '#8a8f8c'); for (let y = 0.4; y < 11.3; y += 0.35) St.bar([tx + 2.4, Y + y, tz - 0.25], [tx + 2.4, Y + y, tz + 0.25], 0.03, '#8a8f8c');
  K.sign('サージタンク', tx + 2.32, Y + 2.2, tz + 1.2, 0.5, 1.4, 0.36, { bg: '#f2f0e6', fg: '#1d2a3a' });
  K.rail([[98.2, Y, -76], [98.2, Y, -68.4]], { color: '#8a8f8c' }); K.rail([[98.2, Y, -61.6], [98.2, Y, -59.2]], { color: '#8a8f8c' }); K.rail([[98.2, Y, -56.8], [98.2, Y, -52.5]], { color: '#8a8f8c' });
  w.lootAt('crate', 103.5, Y, -56.5, 0.6); w.C(100.5, Y, -54.6, 2.0, 1.0, 1.2, 'wood'); K.cov(99.5, -55.2, 101.5, -54, true);
}

// ============================================================ switchyard
function switchyard(w, K) {
  const C = K.b('conc'), St = K.b('steel'), G = (x, z) => groundY(x, z);
  const FX0 = 26, FX1 = 70, FZ0 = -118, FZ1 = -92, GAL = '#aab0ac', POR = '#7a4a32';
  // fence (gate on the west side at the end of the yard road, wicket towards the powerhouse)
  const fence = (pts) => K.rail(pts, { h: 2.3, rails: [2.3, 1.2, 0.12], step: 2.75, mesh: true, color: '#8a8f8c', post: 0.07 });
  fence([[FX0, 0, -97.2], [FX0, 0, FZ1], [43.6, 0, FZ1]]); fence([[45.4, 0, FZ1], [FX1, 0, FZ1], [FX1, 0, FZ0], [FX0, 0, FZ0], [FX0, 0, -102.8]]);
  for (const z of [-102.8, -97.2]) St.box(FX0 - 0.09, 0, z - 0.09, FX0 + 0.09, 2.5, z + 0.09, DARK);
  // open gate leaves (swung inwards)
  for (const [z, s] of [[-102.8, -1], [-97.2, 1]]) { K.rail([[FX0, 0, z], [FX0 + 2.4, 0, z + s * 1.2]], { h: 2.2, rails: [2.2, 1.1, 0.15], step: 1.3, mesh: true, collide: false, color: '#8a8f8c' }); w.B(FX0, 0, z + (s > 0 ? 0 : -1.2), FX0 + 2.4, 2.2, z + (s > 0 ? 1.2 : 0), 'metal', { visible: false, noBullet: true }); }
  for (const [x, z, f] of [[FX0 - 0.03, -94.6, 'w'], [FX0 - 0.03, -110, 'w'], [38, FZ1 + 0.03, 's'], [58, FZ1 + 0.03, 's'], [48, FZ0 - 0.03, 'n'], [FX1 + 0.03, -105, 'e']]) K.sign('高電圧', x, 1.5, z, f, 0.9, 0.7, { style: 'danger', bg: '#f2f0e6', fg: '#1a1a1a', sub: '立入禁止　66,000V', off: 0.06 });
  K.sign('灰沢開閉所', FX0 - 0.03, 1.5, -104.4, 'w', 1.6, 0.45, { bg: '#f2f0e6', fg: '#1d2a3a', off: 0.06 });

  // main transformers on bunded plinths, a fire wall between them
  for (const [tx, no] of [[35, '1'], [47, '2']]) {
    const tz = -110.5;
    C.box(tx - 3, 0, tz - 2.6, tx + 3, 0.3, tz + 2.6, '#b5b2a6', 'b');
    St.box(tx - 1.7, 0.3, tz - 1.2, tx + 1.7, 3.1, tz + 1.2, '#75807a'); St.box(tx - 1.8, 3.1, tz - 1.3, tx + 1.8, 3.25, tz + 1.3, '#68736d');
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) St.box(tx - 1.5 + i * 0.36, 0.6, tz + s * 1.3 - (s > 0 ? 0 : 0.7), tx - 1.4 + i * 0.36, 2.8, tz + s * 1.3 + (s > 0 ? 0.7 : 0), '#68736d');
    St.cyl(tx - 1.4, 3.9, tz, 0.42, 2.8, '#75807a', { seg: 12, axis: 'x' }); for (const x of [-1.0, 1.0]) St.bar([tx + x, 3.25, tz], [tx + x, 3.6, tz], 0.1, '#68736d');
    for (let i = -1; i <= 1; i++) { St.cyl(tx + i * 1.0, 3.25, tz - 0.8, 0.16, 1.5, POR, { seg: 8, rTop: 0.09 }); for (let r = 0; r < 5; r++) St.cyl(tx + i * 1.0, 3.45 + r * 0.24, tz - 0.8, 0.24 - r * 0.02, 0.06, POR, { seg: 8 }); St.cyl(tx + i * 0.5, 3.25, tz + 0.85, 0.09, 0.6, POR, { seg: 6 }); }
    w.B(tx - 1.8, 0, tz - 2.0, tx + 1.8, 3.25, tz + 2.0, 'metal', { visible: false }); K.cov(tx - 1.8, tz - 2, tx + 1.8, tz + 2, false);
    K.sign(`${no}号主変圧器`, tx, 1.9, tz + 2.02, 's', 1.4, 0.4, { bg: '#f2f0e6', fg: '#1d2a3a', sub: '6.6/66kV　7,500kVA' });
    (w.dmHum ||= []).push({ x: tx, y: 2, z: tz, v: 1 });
    // leads up to the bus
    for (let i = -1; i <= 1; i++) St.tube([[tx + i * 1.0, 4.75, tz - 0.8], [tx + i * 1.0, 5.6, tz - 2.2], [tx + i * 1.6, 7.9, tz - 3.6]], 0.03, '#2a2a2a', 4);
  }
  w.B(40.7, 0, -114, 41.3, 5.2, -107, 'dm_conc', { color: WALL }); K.cov(40.7, -114, 41.3, -107, false);
  // gantries: two portal frames (line side z −114.2, station side z −96.5)
  const gantry = (x0, x1, z, h) => {
    for (const x of [x0, x1]) { for (const s of [-1, 1]) St.bar([x + s * 0.9, 0, z], [x + s * 0.15, h, z], 0.14, GAL); for (let y = 1.2; y < h - 0.5; y += 1.6) { const a = 0.9 - (0.75 * y) / h, b = 0.9 - (0.75 * (y + 1.6)) / h; St.bar([x - a, y, z], [x + b, Math.min(h, y + 1.6), z], 0.06, GAL); } w.B(x - 0.9, 0, z - 0.15, x + 0.9, 3, z + 0.15, 'metal', { visible: false, noNav: true }); }
    for (const dy of [0, 0.9]) for (const dz of [-0.3, 0.3]) St.bar([x0, h - dy, z + dz], [x1, h - dy, z + dz], 0.09, GAL);
    const n = Math.round((x1 - x0) / 1.2); for (let i = 0; i < n; i++) { const a = lerp(x0, x1, i / n), b = lerp(x0, x1, (i + 1) / n); for (const dz of [-0.3, 0.3]) St.bar([a, h - (i % 2 ? 0 : 0.9), z + dz], [b, h - (i % 2 ? 0.9 : 0), z + dz], 0.05, GAL); }
  };
  gantry(30, 52, -114.2, 9.5); gantry(30, 52, -96.5, 8);
  // strung bus between the gantries (three phases × two bays) + insulator strings
  for (const bx of [35, 47]) for (let i = -1; i <= 1; i++) {
    const x = bx + i * 1.6;
    St.tube([[x, 8.5, -114.2], [x, 7.6, -105.4], [x, 7.1, -96.5]], 0.03, '#2a2a2a', 4);
    for (const [z, y] of [[-114.2, 8.5], [-96.5, 7.1]]) for (let r = 0; r < 4; r++) St.cyl(x, y - 0.05 + r * 0.01, z + (z < -100 ? 0.25 + r * 0.16 : -0.25 - r * 0.16), 0.13, 0.05, POR, { seg: 6, axis: 'z' });
  }
  // circuit breakers + disconnectors on steel stands (row z −103)
  for (const bx of [35, 47]) for (let i = -1; i <= 1; i++) {
    const x = bx + i * 1.6, z = -102.8;
    St.box(x - 0.25, 0, z - 0.25, x + 0.25, 2.1, z + 0.25, GAL); St.cyl(x, 2.1, z, 0.2, 1.9, POR, { seg: 8 }); for (let r = 0; r < 6; r++) St.cyl(x, 2.25 + r * 0.28, z, 0.27, 0.07, POR, { seg: 8 }); St.cyl(x - 0.5, 3.95, z, 0.14, 1.0, '#8a8f8c', { seg: 8, axis: 'x' });
    St.tube([[x, 4.1, z], [x, 7.5, z + 0.2]], 0.025, '#2a2a2a', 4);
    for (const dz of [3.4]) { St.bar([x, 0, z + dz], [x, 2.6, z + dz], 0.16, GAL); St.cyl(x, 2.6, z + dz, 0.11, 1.2, POR, { seg: 6 }); }
    if (i === 0) { w.B(x - 2, 0, z - 0.3, x + 2, 2.2, z + 0.3, 'metal', { visible: false }); K.cov(x - 2, z - 0.3, x + 2, z + 0.3, false); St.box(x - 2.1, 1.0, z - 0.32, x + 2.1, 1.1, z - 0.22, GAL); w.C(x + 2.6, 0, z, 0.7, 1.5, 0.5, 'metal', { color: '#75807a' }); }
  }
  // cable trench covers, yard lamps
  for (let x = 30; x < 54; x += 1) K.b('solid').box(x + 0.03, 0.01, -100.4, x + 0.97, 0.05, -99.6, x % 5 === 0 ? '#6f736e' : '#8a8d86', 'b');
  for (let z = -99.6; z < -93; z += 1) K.b('solid').box(55.6, 0.01, z + 0.03, 56.4, 0.05, z + 0.97, '#8a8d86', 'b');
  K.streetLamp(27, 0, -93, 1, -1); K.streetLamp(69, 0, -117, -1, 1); K.streetLamp(27, 0, -117, 1, 1); K.streetLamp(54, 0, -106, -1, 0);

  // relay house (blue card)
  const rx0 = 57, rx1 = 65, rz0 = -101, rz1 = -94.5;
  addLockedRoom(w, {
    id: 'dm_relay', name: '継電器室', key: 'kc_dm_relay',
    x0: rx0, z0: rz0, x1: rx1, z1: rz1, y0: 0, h: 3.1, t: 0.3, mat: 'dm_conc',
    door: { side: 'w', at: -97.6, w: 1.1, h: 2.1, color: '#4a5a6a' },
    loot: [
      { type: 'toolbox', x: 58.2, y: 0.85, z: -95.3 }, { type: 'filing', x: 64.3, z: -95.2, rot: -PI / 2 }, { type: 'computer', x: 60.2, y: 0.85, z: -95.2 },
      { type: 'crate', table: 'lk_cache', x: 63.8, z: -100.1 }, { type: 'jacket', x: 62.6, y: 0, z: -95.3 }, { type: 'medcase', x: 58, z: -100.3 }, { type: 'weaponbox', x: 61.4, z: -100.3 },
    ],
    props: () => {
      w.C(59.2, 0, -95.15, 3.4, 0.85, 0.7, 'wood');
      for (let i = 0; i < 4; i++) { w.C(59.4 + i * 0.95, 0, -98, 0.9, 2.1, 0.6, 'metal', { color: '#56625b' }); K.glow(59.1 + i * 0.95, 1.6, -97.69, 59.2 + i * 0.95, 1.66, -97.68, i === 1 ? '#ffb020' : '#40ff70', 1.5); }
      K.sign('保護継電器盤', 60.8, 2.4, -97.68, 's', 2.2, 0.34, { bg: '#1d2a3a' });
    },
  });
  (w.rooms ||= []).push({ x0: rx0, z0: rz0, x1: rx1, z1: rz1, y0: 0, h: 3.1 });
  K.sign('継電器室', rx0 - 0.17, 2.45, -97.6, 'w', 1.0, 0.32, { bg: '#1d2a3a' });
  C.box(rx0 - 0.5, 3.35, rz0 - 0.5, rx1 + 0.5, 3.5, rz1 + 0.5, '#8d8f8a'); St.box(63, 3.5, -99.6, 64.4, 4.3, -98.4, '#8a8f8c');
  K.lamp(rx0 - 0.3, 2.75, -97.6, 0.12, '#ffe2b0', 0); K.cov(rx0, rz0, rx1, rz1, false);
  w.lootAt('crate', 66.5, 0, -112, 0.3); w.lootAt('toolbox', 30.2, 0, -94); w.C(64, 0, -112.6, 2.6, 1.2, 1.4, 'wood'); K.cov(62.7, -113.3, 65.3, -111.9, true);
  St.cyl(67, 0.55, -96, 0.55, 1.1, '#8a6a4a', { seg: 14, axis: 'x' }); w.C(67.5, 0, -96, 1.2, 1.1, 1.1, 'wood', { visible: false }); K.cov(66.9, -96.6, 68.1, -95.4, true);   // cable drum

  // lines: powerhouse wall → station gantry, line gantry → pylon → out of the valley
  for (const bx of [35, 47]) for (let i = -1; i <= 1; i++) St.tube([[bx + i * 1.6, 7.1, -96.5], [lerp(bx, 40, 0.5) + i * 1.2, 7.0, -87], [40 + (bx > 40 ? 3 : -3) + i * 0.6, 8.4, PH.z0 - 0.3]], 0.03, '#2a2a2a', 4);
  for (const x of [35.8, 37, 38.2, 41.8, 43, 44.2]) { St.cyl(x, 8.4, PH.z0 - 0.75, 0.1, 0.5, POR, { seg: 6, axis: 'z' }); }
  const px = 46, pz = -127.5, py = G(px, pz) - 0.3, PH2 = 26;
  const leg = (y) => lerp(3.2, 0.7, Math.min(1, y / 20));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { St.bar([px + sx * leg(0), py, pz + sz * leg(0)], [px + sx * leg(20), py + 20, pz + sz * leg(20)], 0.16, GAL); St.bar([px + sx * 0.7, py + 20, pz + sz * 0.7], [px + sx * 0.5, py + PH2, pz + sz * 0.5], 0.13, GAL); w.C(px + sx * 3.0, py, pz + sz * 3.0, 0.6, 2.5, 0.6, 'metal', { visible: false }); }
  for (let y = 0; y < 20; y += 4) { const a = leg(y), b = leg(y + 4); for (const [sx, sz, tx, tz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { St.bar([px + sx * a, py + y, pz + sz * a], [px + tx * b, py + y + 4, pz + tz * b], 0.07, GAL); St.bar([px + sx * b, py + y + 4, pz + sz * b], [px + tx * b, py + y + 4, pz + tz * b], 0.07, GAL); } }
  const arms = [[18, 5.2], [21.5, 4.2], [25, 3.2]];
  for (const [ay, aw] of arms) { for (const dz of [-0.4, 0.4]) St.bar([px - aw, py + ay, pz + dz], [px + aw, py + ay, pz + dz], 0.09, GAL); for (const s of [-1, 1]) { St.bar([px + s * aw, py + ay, pz], [px + s * 0.6, py + ay + 1.6, pz], 0.07, GAL); for (let r = 0; r < 5; r++) St.cyl(px + s * (aw - 0.2), py + ay - 0.25 - r * 0.2, pz, 0.14, 0.07, POR, { seg: 6 }); } }
  const FARX = 76, FARZ = -330, FARY = 96;
  for (let n = 0; n < arms.length; n++) for (const s of [-1, 1]) {
    const [ay, aw] = arms[n], a = [px + s * (aw - 0.2), py + ay - 1.3, pz];
    const bx = (s < 0 ? 35 : 47) + (n - 1) * 1.6;
    St.tube([[bx, 8.5, -114.2], [lerp(bx, a[0], 0.5), lerp(8.5, a[1], 0.5) - 1.2, lerp(-114.2, pz, 0.5)], a], 0.03, '#2a2a2a', 4);
    const pts = []; for (let k2 = 0; k2 <= 8; k2++) { const f = k2 / 8; pts.push([lerp(a[0], FARX + s * aw, f), lerp(a[1], FARY + ay - 18, f) - Math.sin(f * PI) * 9, lerp(pz, FARZ, f)]); }
    St.tube(pts, 0.04, '#2a2a2a', 4);
  }
  K.sign('灰沢線 No.1', px, py + 2.4, pz + 3.3, 's', 1.2, 0.4, { bg: '#f2f0e6', fg: '#1d2a3a', sub: '昇塔禁止' });
}
