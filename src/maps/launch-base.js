// ============================================================
// GREYZONE — 天ノ岬射場: roads, assembly building with clean-room annex, launch control, magazines, antenna hill, fire station,
// power house, press stand, unloading quay, crawler, gate and fences (called from launch.js).
// ============================================================
import * as THREE from 'three';
import { addLockedRoom } from '../doors.js';
import { launchHeight, topH, retain, lids, shoreX, HILL, IGLOO_X, QUAY, LN_HALF, isHard } from './launch-ground.js';
import { bulkhead } from './launch-pad.js';
import { firing, serverRoom, foyer, canteen, fallen, table, place, sheetOf, office, directorRoom } from './launch-rooms.js';

const PI = Math.PI, NC = { collide: false }, WH = '#c9c9c2', GY = '#7e8785', CONT = ['#7a3b2e', '#2f5d7a', '#3d6b4a', '#9a9a92', '#6a6d70', '#8a4a2a'];

export function buildBase(w, K, T, rt) {
  roads(w, K, T); assembly(w, K, T, rt); annex(w, K, T); control(w, K, T); crawler(w, K, T); magazines(w, K, T); antennaHill(w, K, T);
  fireStation(w, K, T); powerHouse(w, K, T); press(w, K, T); quay(w, K, T); gate(w, K, T); yards(w, K, T); perimeter(w, K, T);
}

// ------------------------------------------------------------ roads, crawlerway
function roads(w, K, T) {
  const A = (x0, z0, x1, z1) => w.B(x0, -0.03, z0, x1, 0.012, z1, 'asphalt', { ...NC, uvs: 0.12 }), line = (x0, z0, x1, z1, c = '#a7a493') => w.B(x0, 0.013, z0, x1, 0.017, z1, 'paint', { ...NC, color: c });
  A(-126, 30, 106, 38); A(-46, -84, -38, 30); A(-46, 38, -38, 126); A(12, -104, 106, -98); A(100, -98, 106, 30); A(100, 38, 106, 66); A(12, -98, 18, -84);
  for (let x = -122; x < 104; x += 8) if ((x < -48 || x > -38)) line(x, 33.92, x + 4, 34.08); for (let z = -80; z < 122; z += 8) if (z < 26 || z > 40) if (z < -36 || z > -10) line(-42.08, z, -41.92, z + 4);
  for (let x = 16; x < 100; x += 8) line(x, -101.08, x + 4, -100.92); for (const z of [30.3, 37.6]) { line(-125, z, -47, z + 0.12); line(-37, z, 99, z + 0.12); }
  for (const z of [28.4, 39.1]) line(-45.6, z, -42.4, z + 0.45); for (let i = 0; i < 6; i++) { line(-45.4 + i * 1.3, 26.0, -44.7 + i * 1.3, 27.8); line(-36.2, 30.8 + i * 1.2, -34.0, 31.5 + i * 1.2); }
  // crawlerway: two beds of river gravel between concrete kerbs; the slabs of the ramp have joints of their own
  const G = (x0, z0, x1, z1) => w.B(x0, -0.03, z0, x1, 0.02, z1, 'ln_grit', { ...NC, color: '#5e594f', uvs: 0.25 });
  for (const [z0, z1] of [[-29.5, -24.2], [-19.8, -14.5]]) { G(-60, z0, -16, z1); K.sheet('ln_grit', [[-16, 0.03, z1], [24, 5.03, z1], [24, 5.03, z0], [-16, 0.03, z0]], '#5e594f', 1, 0); }
  for (const z of [-30, -24, -20, -14]) { w.B(-60, -0.05, z - 0.14, -16, 0.10, z + 0.14, 'concrete', { noNav: true, collide: false }); K.sheet('concrete', [[-16, 0.10, z + 0.14], [24, 5.10, z + 0.14], [24, 5.10, z - 0.14], [-16, 0.10, z - 0.14]], '#ffffff', 1, 0); }
  if (w.traces.on) for (let i = 0; i < 9; i++) w.traces.floor('gravel', -56 + i * 8 + w.hash(i, 3) * 4, -21 + (w.hash(i, 5) - 0.5) * 15, 4, 4, i, { a: 0.8 });
}

// ------------------------------------------------------------ vehicle assembly building
export const AB = { x0: -104, z0: -46, x1: -60, z1: 2, h: 40, mid: -84, f2: 5.25 };
function assembly(w, K, T, rt) {
  const { x0, z0, x1, z1, h, mid, f2 } = AB, t = 0.4, lo = 12, wall = (ax, f, a0, a1, y0, hh, ops, c, m = 'hb_corr') => w.wall(ax, f, a0, a1, y0, hh, t, m, ops, { color: c });
  // shell: concrete foot, light cladding with a grey band at the doors and a dark crown
  const D = { n: [{ at: -66.5, w: 2.4, y0: 0, y1: 2.5 }, { at: -94.5, w: 2.4, y0: 0, y1: 2.5 }], s: [{ at: -66.5, w: 2.4, y0: 0, y1: 2.5 }, { at: -94.5, w: 2.2, y0: 0, y1: 2.5 }], w: [{ at: -12.5, w: 2.4, y0: 0, y1: 2.5 }, { at: -38, w: 6, y0: 1.6, y1: 3.4 }, { at: -28, w: 6, y0: 1.6, y1: 3.4 }, ...[-40, -32, -24, -14, -6].map((a) => ({ at: a, w: 3.2, y0: f2 + 1.1, y1: f2 + 2.6 }))], e: [{ at: -22, w: 14, y0: 0, y1: 11 }] };
  wall('x', z0, x0 - t / 2, x1 + t / 2, 0, lo, D.n, WH); wall('x', z1, x0 - t / 2, x1 + t / 2, 0, lo, D.s, WH); wall('z', x0, z0 + t / 2, z1 - t / 2, 0, lo, D.w, WH); wall('z', x1, z0 + t / 2, z1 - t / 2, 0, lo, D.e, WH);
  wall('x', z0, x0 - t / 2, x1 + t / 2, lo, h - lo, [], WH); wall('x', z1, x0 - t / 2, x1 + t / 2, lo, h - lo, [], WH); wall('z', x0, z0 + t / 2, z1 - t / 2, lo, h - lo, [], WH); wall('z', x1, z0 + t / 2, -29, lo, h - lo, [], WH); wall('z', x1, -15, z1 - t / 2, lo, h - lo, [], WH); wall('z', x1, -29, -15, 36, h - 36, [], WH);
  // sliding leaves: three storeys of them down, the lowest stuck at 11 m
  for (let i = 0; i < 3; i++) { const y0 = 11 + i * 8.4, y1 = i === 2 ? 36.2 : y0 + 8.7, d = 0.25 + i * 0.28; w.B(x1 - d - 0.2, y0, -29.4, x1 - d, y1, -14.6, 'hb_corr', { color: '#8a9391' }); w._free = true; for (let z = -29; z < -14.8; z += 2.35) K.bar([x1 - d + 0.08, y0, z], [x1 - d + 0.08, y1, z], 0.18, '#5e6765'); for (const y of [y0 + 0.15, y1 - 0.2]) K.bar([x1 - d + 0.1, y, -29.4], [x1 - d + 0.1, y, -14.6], 0.26, '#5e6765'); w._free = false; }
  T.hazard(x1 - 0.5, -29, x1 - 0.24, -15, 0.02); w.B(x1 - 0.48, 10.9, -29, x1 - 0.2, 11.15, -15, 'paint', { ...NC, color: '#a88f36' });
  for (const z of [-29.4, -14.6]) { w.C(x1 + 0.5, 0, z, 0.9, 11.4, 0.7, 'hb_hull', { color: '#6a7370' }); w.C(x1 + 0.5, 11.4, z, 0.7, 25, 0.6, 'hb_hull', { color: '#6a7370' }); }
  w.B(x1 + 0.1, 36, -30, x1 + 1.1, 37, -14, 'hb_hull', { ...NC, color: '#6a7370' });
  // skin: foot, bands, corner posts, crown, letters
  const band = (y0, y1, c, m = 'paint', o = 0.06) => { const q = t / 2, B = (a, b, d, e) => w.B(a, y0, b, d, y1, e, m, { ...NC, color: c }); B(x0 - q - o, z0 - q - o, x1 + q + o, z0 - q); B(x0 - q - o, z1 + q, x1 + q + o, z1 + q + o); B(x0 - q - o, z0 - q, x0 - q, z1 + q); };
  band(12, 12.35, '#5f6866'); band(24, 24.35, '#5f6866'); band(33, 36.4, '#56707c', 'hb_corr', 0.05); band(39.4, 40.6, '#5f6866', 'paint', 0.12);
  w.B(x1 + 0.2, 33, z0 - 0.2, x1 + 0.26, 36.4, -30, 'hb_corr', { ...NC, color: '#56707c' }); w.B(x1 + 0.2, 33, -14, x1 + 0.26, 36.4, z1 + 0.2, 'hb_corr', { ...NC, color: '#56707c' }); w.B(x1 + 0.2, 39.4, z0 - 0.3, x1 + 0.34, 40.6, z1 + 0.3, 'paint', { ...NC, color: '#5f6866' });
  K.sign('鵲', -60, 29, 1 - 9, 'e', 7.2, 6.2, { bg: '#c3c3bb', fg: '#23282b', off: 0.24 }); K.sign('第一組立棟', -60, 9.6, -37.5, 'e', 9.0, 1.7, { bg: '#c3c3bb', fg: '#2c4250', off: 0.23 }); K.sign('天ノ岬射場', -82, 30, 2, 's', 24, 5.0, { bg: '#c3c3bb', fg: '#2c4250', off: 0.23 });
  w.B(x0 - 0.3, h, z0 - 0.3, x1 + 0.3, h + 0.4, z1 + 0.3, 'concreteDark'); for (const [x, z] of [[-96, -36], [-80, -10], [-68, -36]]) w.C(x, h + 0.4, z, 5, 2.2, 4, 'hb_corr', { ...NC, color: '#8b918e' });
  w.B(x0, -0.02, z0, x1, 0.04, z1, 'slab', NC);
  // steel frame inside
  const col = '#5c6d70'; w._free = true;
  for (const z of [-45.4, -38, -30.4, -13.6, -6, 1.4]) { for (const x of [x1 - 0.62, mid + 0.4]) { if (x < mid + 1 && z > -40 && z < 0) { } w.C(x, 0, z, 0.55, h, 0.7, 'hb_hull', { ...NC, color: col }); } K.bar([mid, 37.2, z], [x1, 37.2, z], 0.5, col); for (let i = 0; i < 6; i++) { const a = mid + i * 4, b = a + 4; K.bar([a, 37.2, z], [(a + b) / 2, 39.6, z], 0.18, col); K.bar([(a + b) / 2, 39.6, z], [b, 37.2, z], 0.18, col); } }
  for (const y of [12, 20, 28]) for (const x of [x1 - 0.6, mid + 0.4]) K.bar([x, y, z0], [x, y, z1], 0.34, col);
  w._free = false; for (const z of [-45.4, -38, -30.4, -13.6, -6, 1.4]) { w.C(x1 - 0.62, 0, z, 0.55, 12, 0.7, 'metal', { visible: false }); w.C(mid + 0.4, 0, z, 0.55, 12, 0.7, 'metal', { visible: false }); }
  // travelling crane
  w._free = true; for (const x of [x1 - 1.2, mid + 1.0]) K.bar([x, 32.6, z0 + 0.4], [x, 32.6, z1 - 0.4], 0.5, '#6a6f6b'); for (const z of [-20, -17.6]) w.B(mid + 1, 33, z - 0.35, x1 - 1.2, 34.4, z + 0.35, 'hb_hull', { ...NC, color: '#a8892f' }); w.B(-74, 34.4, -20.6, -70.5, 36, -17, 'hb_hull', { ...NC, color: '#a8892f' }); for (const s of [-0.3, 0.3]) K.bar([-72.2 + s, 34.4, -18.8], [-72.2 + s * 0.5, 16.2, -18.8], 0.05, '#1c1c1c'); w.C(-72.2, 15.2, -18.8, 0.8, 1.0, 0.5, 'hb_hull', { ...NC, color: '#a8892f' }); K.rod([-72.2, 15.3, -18.8], [-72.2, 14.6, -18.8], 0.09, 0.05, '#4a4a48'); w._free = false;

  // ---- west block: shops below, offices above
  const P = (z, y, ops) => w.wall('z', mid, z0 + 0.2, z1 - 0.2, y, ops.h, 0.3, 'hb_wall', ops.o, { color: '#b9bbb2' });
  P(0, 0, { h: 5, o: [{ at: -34.5, w: 4, y0: 0, y1: 3.6 }, { at: -10.5, w: 3, y0: 0, y1: 2.8 }] }); P(0, f2, { h: 5, o: [{ at: -33.5, w: 2, y0: 0, y1: 2.3 }, { at: -8.5, w: 2, y0: 0, y1: 2.3 }, { at: -41, w: 4, y0: 1, y1: 2.5 }, { at: -27, w: 4, y0: 1, y1: 2.5 }, { at: -15, w: 4, y0: 1, y1: 2.5 }] });
  const room = (d) => T.room({ x0: x0 + 0.2, x1: mid - 0.15, mat: 'hb_wall', color: '#b9bbb2', over: 0, t: 0.24, ...d });
  const hole = [-102.6, -11.6, -100.4, -3.6];
  room({ z0: z0 + 0.2, z1: -22, h: 5, walls: 's', doors: { s: [{ at: -93.5, w: 2.4, h: 2.6 }] }, style: 'unit_c', dead: 0.25 }); room({ z0: -22, z1: z1 - 0.2, h: 5, walls: '', style: 'goods', hole, dead: 0.3 });
  room({ z0: z0 + 0.2, z1: -20, y0: f2, h: 4.75, walls: 's', doors: { s: [{ at: -90.5, w: 2, h: 2.3 }] }, style: 'open', dead: 0.12 }); room({ z0: -20, z1: z1 - 0.2, y0: f2, h: 4.75, walls: '', style: 'site', floorHole: hole });
  T.steel(-101.5, -3.8, 'n', 1.8, f2, 0, { run: 0.33 }); T.rail2(-100.3, -11.5, -100.3, -3.7, f2); T.rail2(-102.6, -3.6, -100.3, -3.6, f2);
  // machine shop
  const M = (n, x, z, q, o, y = 0) => w.solid(n, x, y, z, q * PI / 2, o);
  M('workbench', -100, -45.0, 0); M('workbench', -97.2, -45.0, 0); M('drillpress', -94.6 + 4, -45.1, 0); M('toolchest', -88.4, -45.1, 0); M('gascyl', -86.4, -45.3, 0); M('welder', -86.0, -43.6, 3); M('toolcart', -95.4, -38.4, 1); M('bandsaw', -103.1, -40.6, 1);
  if (w.props.on) { M('workbench', -90.4, -27.8, 0); M('workbench', -88.3, -27.8, 0); M('toolchest', -92.2, -27.7, 0); M('pbox', -101.4, -34.0, 1); M('pbox', -101.4, -32.6, 1); M('compressor', -103.0, -29.2, 1); M('gascyl', -86.6, -36.8, 3); M('gascyl', -86.6, -36.3, 3); w.props.add('cables', -91.6, 0.02, -36.4, 0.8); M('handtruck', -86.2, -31.0, 3); for (const x of [-100, -93, -88]) w.props.add('matroll', x, 0.02, -24.4, 1.57); }
  for (const x of [-98, -91]) { w.C(x, 0, -28.9, 0.45, 5, 0.45, 'hb_hull', { color: '#5c6d70' }); T.hazard(x - 0.36, -29.26, x + 0.36, -28.54, 0.045, 0.2); }
  w.C(-95, 0, -33.4, 5.0, 0.55, 2.4, 'hb_hull', { color: '#7d6a3c' }); K.rod([-97.6, 2.0, -33.4], [-92.4, 2.0, -33.4], 1.25, 1.25, '#b7b4a8', { seg: 56 }); for (const x of [-97.2, -92.8]) K.rod([x - 0.12, 2.0, -33.4], [x + 0.12, 2.0, -33.4], 1.36, 1.36, '#6b6a62', { seg: 56 }); w.B(-97.6, 0.5, -34.6, -92.4, 3.2, -32.2, 'metal', { visible: false }); K.rod([-92.4, 2.0, -33.4], [-91.0, 2.0, -33.4], 0.5, 1.0, '#6d5140');      // an upper-stage engine section on its cradle
  w.lootAt('toolbox', -93.4, 0, -45.1, 0); w.lootAt('toolbox', -85.4, 0, -40.6, -PI / 2); w.lootAt('crate', -102.8, 0, -24.6, PI / 2); w.lootAt('weaponbox', -86.0, 0, -24.0, PI);
  // stores
  T.rack(-98.6, -21, -87.4, -19.9, 4.0, 3); T.rack(-97.6, -14.6, -89.6, -13.5, 4.0, 5); T.rack(-97.6, -8.2, -89.6, -7.1, 4.0, 8); w.lootAt('crate', -86.0, 0, -4.2, -PI / 2); w.lootAt('crate', -96.5, 0, 0.9, PI); w.lootAt('medcase', -86.0, 0, -16.6, -PI / 2);
  // drawing office and section office upstairs
  for (const [x, z] of [[-100, -42], [-96.4, -42], [-100, -36.8], [-96.4, -36.8], [-91.4, -39.6]]) { w.model('desk', x, f2, z, 0, () => w.C(x, f2, z, 1.6, 0.75, 0.8, 'wood')); if (w.props.has('chair')) w.props.add('chair', x, f2, z - 0.85, w.hash(x, z) * 0.8 - 0.4 + 0); }
  if (w.props.on) { const F = (n, x, z, q, oo) => M(n, x, z, q, oo, f2);      // the drawing office as it was left: bays behind screens, plan chests, shelves
    for (const [x, z] of [[-91.4, -44], [-87.6, -44], [-87.6, -39.6], [-91.4, -35.2], [-87.6, -35.2], [-100, -31.6], [-96.4, -31.6]]) { F('desk', x, z, 0); w.props.add('chair', x + 0.1, f2, z - 0.85, w.hash(x, z) - 0.5); if (w.hash(z, x) > 0.4) w.props.add(['deskset_a', 'deskset_b', 'deskset_c'][Math.floor(w.hash(x, z, 3) * 3)], x, f2 + 0.75, z, 0); }
    for (const z of [-40.8, -36.4, -33.0]) for (let i = 0; i < 4; i++) if (w.hash(z, i) > 0.15) F('partition', -101.6 + i * 1.22, z, 0); for (const z of [-42, -40.8, -37]) F('partition', -93.6, z, 1); for (let i = 0; i < 5; i++) F(i % 2 ? 'bookshelf_b' : 'bookshelf_a', -103.3 + 0.1, -45.0 + 0 + i * 0.95 + 0.4, 1); F('copier', -86.2, -29.6, 3); F('vending', -85.0, -26.2, 3); F('archive', -90.6, -25.6, 0); F('archive', -96.0, -25.6, 0); for (const [x, z] of [[-90.0, -31.0], [-102.8, -22.0]]) w.props.add('deadplant', x, f2, z, 1);
    for (const z of [-28.4, -23.0]) for (const x of [-99.6, -97.0, -93.6]) draft(w, K, x, f2, z);
    for (const [x, z] of [[-96, -17.6], [-92.6, -17.6], [-89.2, -17.6]]) { F('desk', x, z, 2); w.props.add('chair', x, f2, z + 0.85, PI + w.hash(x, z) * 0.6); w.props.add('deskset_b', x, f2 + 0.75, z, PI); } for (let i = 0; i < 6; i++) w.props.add('foldchair', -94.4 + (i % 3) * 1.6, f2, i < 3 ? -10.6 : -6.2, (i < 3 ? 0 : PI) + w.hash(i, 9) - 0.5); F('bookshelf_a', -98.6, -19.6, 0); F('sofa', -86.0, -14.0, 3); }
  w.lootAt('computer', -100, f2 + 0.75, -42, 0); w.lootAt('computer', -96.4, f2 + 0.75, -36.8, 0); w.lootAt('filing', -103.3, f2, -28.6, PI / 2); w.lootAt('filing', -103.3, f2, -27.6, PI / 2); w.lootAt('jacket', -88, f2, -23.2, 0.7);
  { const t = table(w, K, -92, f2 + 0.04, -8.4, 3.4, 1.1, 1); for (let i = 0; i < 9; i++) sheetOf(K, -92 + (w.hash(i, 1) - 0.5) * 0.7, t + 0.002 + i * 0.001, -9.6 + w.hash(i, 2) * 2.4, w.hash(i, 3) * 6, w.hash(i, 4)); } w.lootAt('safe', -86.0 + 0.9, f2, -1.4, -PI / 2); w.lootAt('filing', -95.4, f2, 1.1, PI); w.lootAt('medcase', -92, f2 + 0.78, -8.8, 0.3);

  office(w, K, T, f2);
  // ---- high bay: galleries, work platforms round the second core stage
  T.deck(mid + 0.15, -26, mid + 2.6, z1 - 0.3, f2); T.rail2(mid + 2.5, -26, mid + 2.5, z1 - 0.4, f2); T.rail2(mid + 0.2, z1 - 0.4, mid + 2.5, z1 - 0.4, f2); w._free = true; for (let z = -24; z < 1; z += 4) K.bar([mid + 0.2, f2 - 1.6, z], [mid + 2.5, f2 - 0.2, z], 0.14, col); w._free = false;
  const cx = -72, cz = -36, r = 2.6, X0 = mid + 0.15, X1 = x1 - 0.95;
  for (const [y, g] of [[f2, 3.3], [f2 + 5.5, 3.3], [f2 + 11, 3.3], [f2 + 16.5, 3.3]]) {
    const well = y === f2 ? [-63.9, -34.4, -62.1, -26.9] : y === f2 + 5.5 ? [-82.4, -35.7, -80.8, -28.1] : null;      // where the stairs come up
    for (const q of T.minus([X0, z0 + 0.3, X1, -26], [cx - g, cz - g, cx + g, cz + g])) { const c = well && [Math.max(q[0], well[0]), Math.max(q[1], well[1]), Math.min(q[2], well[2]), Math.min(q[3], well[3])]; T.deck(...q, y, { hole: c && c[2] > c[0] && c[3] > c[1] ? c : null, col: '#767b75' }); } if (well) { T.rail2(well[0], well[1], well[0], well[3], y); T.rail2(well[2], well[1], well[2], well[3], y); T.rail2(well[0], well[3], well[2], well[3], y); } w._free = true;
    for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2, b = (i + 1) / 24 * PI * 2, q = (e, R) => [cx + Math.cos(e) * R, y, cz + Math.sin(e) * R], sq = (e) => { const c = Math.cos(e), s = Math.sin(e), k = g / Math.max(Math.abs(c), Math.abs(s)); return [cx + c * k, y, cz + s * k]; }; K.quad(q(a, 2.95), sq(a), sq(b), q(b, 2.95), '#767b75'); K.quad(q(a, 2.95), q(b, 2.95), sq(b), sq(a), '#4e524e'); }
    for (const z of [z0 + 1, -40, -31.6, -26.2]) K.bar([X0, y - 0.36, z], [X1, y - 0.36, z], 0.3, '#50595a'); for (const x of [mid + 4, -76, -68, x1 - 2]) K.bar([x, y - 0.34, z0 + 0.4], [x, y - 0.34, -26], 0.26, '#50595a'); w._free = false;
    if (y < 11) { T.rail2(X0 + (y === f2 ? 2.4 : 0), -26.1, X1, -26.1, y); for (const [a, b, c, d] of [[cx - 3.4, cz - 3.4, cx + 3.4, cz - 3.4], [cx - 3.4, cz + 3.4, cx + 3.4, cz + 3.4], [cx - 3.4, cz - 3.4, cx - 3.4, cz + 3.4], [cx + 3.4, cz - 3.4, cx + 3.4, cz + 3.4]]) T.rail2(a, b, c, d, y); T.rail2(X1, z0 + 0.4, X1, -26.1, y); T.hazard(X0 + 2.6, -26.5, X1, -26.25, y + 0.005); }
    else { w._free = true; K.bar([X0, y + 1.05, -26.1], [X1, y + 1.05, -26.1], 0.06, '#a88a34'); K.bar([X0, y + 0.55, -26.1], [X1, y + 0.55, -26.1], 0.06, '#a88a34'); for (let i = 0; i <= 12; i++) { const x = X0 + (X1 - X0) * i / 12; K.bar([x, y - 0.05, -26.1], [x, y + 1.05, -26.1], 0.055, '#a88a34'); } w._free = false; }
  }
  for (const [x, z] of [[-80, -27], [-64.4, -27], [-80, -45], [-64.4, -45]]) { w.C(x, 0, z, 0.4, f2 + 16.3, 0.4, 'hb_hull', { color: '#50595a' }); }
  T.steel(-63.0, -26.9, 'n', 1.5, f2, 0, { run: 0.33 }); T.steel(-81.6, -28.2, 'n', 1.4, 5.5, f2, { run: 0.32 });
  // stairwells through the decks
  rt.navMasks.push([-65, -36, -61, -26]);
  // stage on its stand
  w.C(cx, 0, cz, 5.2, 0.9, 5.2, 'hb_hull', { color: '#a8892f' }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.bar([cx + a * 2.4, 0.9, cz + b * 2.4], [cx + a * 1.7, 2.4, cz + b * 1.7], 0.36, '#a8892f');
  w._free = true; const SG = { seg: 72 }; K.rod([cx, 2.3, cz], [cx, 4.4, cz], r, r, '#a5a39a', SG); K.rod([cx, 4.4, cz], [cx, 25.6, cz], r, r, '#a67a49', SG); for (const y of [4.4, 11, 18.6, 25.4]) K.rod([cx, y, cz], [cx, y + 0.2, cz], r + 0.03, r + 0.03, '#5b4a38', SG); for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; K.bar([cx + Math.cos(a) * (r + 0.01), 2.5, cz + Math.sin(a) * (r + 0.01)], [cx + Math.cos(a) * (r + 0.01), 4.3, cz + Math.sin(a) * (r + 0.01)], 0.07, '#b1afa5'); } K.rod([cx, 25.6, cz], [cx, 26.6, cz], r, 1.7, '#8b8d87', SG); K.rod([cx, 1.0, cz], [cx, 2.3, cz], 1.1, 0.5, '#4d4640'); w._free = false; w.disc(cx, cz, r, 2.3, 23);
  w.lootAt('toolbox', -78.6, f2, -44.8, 0); w.lootAt('crate', -66, f2, -44.9, 0); w.lootAt('military', -76.0, f2 + 5.5, -45.0, 0); w.lootAt('toolbox', -66.4, f2 + 5.5, -27.6, PI);
  // floor of the south cell: a fairing half on a trolley, the transporter that brought it, test racks
  fairing(w, K, T, -71.6, -6.4); w.vehicle(-79.4, -17.6, 0, 'forklift'); M('hoist', -63.4, -7, 0); T.crate(-81.4, 0.2, 1.2); T.crate(-81.6, -1.3, 1.0, 0.9); M('srvrack', -62.0, -1.2, 3); M('srvrack', -62.0, -2.1, 3); w.lootAt('computer', -62.4, 0, -4.6, -PI / 2); w.lootAt('crate', -78.4, 0, 1.0, PI);
  for (const z of [-28.6, -15.4]) T.hazard(-83, z, -60.8, z + 0.24, 0.045); T.hazard(-83, -26.4, -65.2, -26.16, 0.045);
  w.rooms.push({ x0: mid + 0.15, z0: z0 + 0.2, x1: x1 - 0.2, z1: z1 - 0.2, y0: 0, h: h - 0.2, style: 'highbay', base: 0.04 });
  // paint on the walls and the floor: bay numbers a storey high, the parking lines of the stages
  T.mark('5', x1 - 0.32, 9, -13, 'w', 7, '#a9aca6', 9); T.mark('4', x1 - 0.32, 9, -36, 'w', 7, '#a9aca6', 9); T.mark('頭上注意', mid + 0.16, 4.25, -20, 'e', 0.7, '#c9a53a', 3.2); T.mark('搬入路　駐車禁止', mid + 0.16, 2.2, -16.4, 'e', 0.5, '#c9a53a', 3.4); T.markF('5号機', -72, 0.05, -13.4, 0, -1, 1.7, '#c9c4b2', 6); T.markF('立入禁止', -72, 0.05, -24.9, 0, -1, 1.1, '#b9a03a', 5);
  // what still burns in there: two high lamps, sodium lamps under the first platform, tubes at the shop doors
  for (const [x, z] of [[-72, -9], [-66, -22]]) { w._free = true; K.bar([mid, 37.2, z], [x1, 37.2, z], 0.2, '#5c6d70'); K.rod([x, 24, z], [x, 37.2, z], 0.03, 0.03, '#2b2c2d'); K.rod([x, 23.4, z], [x, 24, z], 0.34, 0.12, '#4a4e4b'); w.B(x - 0.2, 23.36, z - 0.2, x + 0.2, 23.42, z + 0.2, w.props.on ? 'tlamp' : 'paint', { ...NC, color: '#eee' }); w._free = false; T.L.spot(x, 23, z, 46, 30, true); }
  for (const [x, z] of [[-78, -42], [-66, -31], [-78, -29]]) bulkhead(w, K, T, x, f2 - 0.55, z, 0, 0, 4.5, 12); for (const z of [-34.5, -10.5]) bulkhead(w, K, T, mid + 0.15, 4.0, z, 1, 0, 3.6, 11); for (const x of [-78, -66]) bulkhead(w, K, T, x, f2 + 5.1, -45.7, 0, 1, 3.4, 11);
}
/** Drawing board on its stand: tilted top with a sheet pinned to it, the parallel bar, a stool in front (the draughtsman stood on the south side). */
function draft(w, K, x, y, z) {
  const Q = (u0, u1, t0, t1, d, c) => { const P = (u, t) => [x + u, y + 0.82 + t * 0.62 + d, z + 0.36 - t * 0.78]; K.quad(P(u0, t0), P(u1, t0), P(u1, t1), P(u0, t1), c); if (!d) K.quad(P(u0, t1), P(u1, t1), P(u1, t0), P(u0, t0), '#4b4640'); };
  w._free = true; Q(-0.75, 0.75, 0, 1, 0, '#8f9a8c'); Q(-0.62, 0.62, 0.10, 0.92, 0.004, '#cfcabb'); for (const [a, b, c, d] of [[-0.58, 0.58, 0.13, 0.137], [-0.58, 0.58, 0.882, 0.889], [-0.45, 0.30, 0.40, 0.408], [-0.45, 0.30, 0.62, 0.628], [-0.45, -0.442, 0.40, 0.628], [0.292, 0.30, 0.40, 0.628], [0.30, 0.42, 0.51, 0.518], [0.2, 0.55, 0.17, 0.28]]) Q(a, b, c, d, 0.007, d - c > 0.1 && b - a > 0.3 ? '#a9a596' : '#3f5a78');
  const h = 0.25 + w.hash(x, z) * 0.4; Q(-0.76, 0.76, h, h + 0.05, 0.016, '#b5b7b2'); for (const s of [-0.6, 0.6]) { K.bar([x + s, y, z + 0.02], [x + s, y + 1.08, z + 0.02], 0.06, '#4a5052'); K.bar([x + s, y + 0.03, z - 0.38], [x + s, y + 0.03, z + 0.38], 0.06, '#4a5052'); } K.bar([x - 0.6, y + 0.34, z + 0.02], [x + 0.6, y + 0.34, z + 0.02], 0.04, '#4a5052'); w._free = false;
  w.B(x - 0.75, y, z - 0.4, x + 0.75, y + 1.2, z + 0.36, 'wood', { visible: false }); w.props.add('stool', x + w.hash(z, x) * 0.5 - 0.25, y, z + 0.85, w.hash(x, z, 2) * 6);
}
/** Half of a payload fairing, open side down, on a yellow trolley. */
function fairing(w, K, T, x, z) {
  const L = 11, r = 2.3, n = 72, m = 64, R = (t) => r * (t < 0.6 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.6) / 0.42) ** 2))), WL = 0.075; w._free = true;
  const F = K.rf['solid#'] ||= { p: [], u: [], c: [], n: [] }, at = (t, a, k = 0) => { const q = Math.max(0.02, R(t) - k); return [x - L / 2 + t * L, 1.25 + Math.sin(a) * q, z + Math.cos(a) * q]; }, nor = (t, a, s) => { const d = (R(Math.min(1, t + 0.004)) - R(Math.max(0, t - 0.004))) / (0.008 * L), l = Math.hypot(d, 1); return [-d / l * s, Math.sin(a) / l * s, Math.cos(a) / l * s]; };
  const quad = (t0, t1, a0, a1, k, s, col) => { for (const [t, a] of s > 0 ? [[t0, a0], [t1, a1], [t1, a0], [t0, a0], [t0, a1], [t1, a1]] : [[t0, a0], [t1, a0], [t1, a1], [t0, a0], [t1, a1], [t0, a1]]) { const p = at(t, a, k), c = col(t, a); F.p.push(...p); F.n.push(...nor(t, a, s)); F.u.push(p[0] / 4, p[1] / 4); F.c.push(c, c * 0.985, c * 0.93); } };
  const out = (t, a) => 0.46 * (1 - 0.18 * Math.max(0, w.hash(Math.floor(t * 11), Math.floor(a * 5), 3) - 0.4)) * (0.72 + 0.28 * Math.min(1, Math.sin(a) * 2.2)), inn = (t, a) => 0.115 + 0.05 * w.hash(Math.floor(t * 16), Math.floor(a / PI * 12), 7);
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const t0 = i / m, t1 = (i + 1) / m, a0 = j / n * PI, a1 = (j + 1) / n * PI; quad(t0, t1, a0, a1, 0, 1, out); quad(t0, t1, a0, a1, WL, -1, inn); }
  // the wall seen at its edges: honeycomb between two skins
  for (let j = 0; j < n; j++) { const a0 = j / n * PI, a1 = (j + 1) / n * PI; K.quad(at(0, a0), at(0, a1), at(0, a1, WL), at(0, a0, WL), j % 2 ? '#8b8371' : '#7b7463'); } for (let i = 0; i < m; i++) for (const a of [0, PI]) K.quad(at(i / m, a), at((i + 1) / m, a), at((i + 1) / m, a, WL), at(i / m, a, WL), '#8b8371');
  // acoustic blankets: quilted pads in rows, each held by its studs; dark seams; one hangs loose
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const t0 = 0.015 + i * 0.088, t1 = t0 + 0.080, a0 = (0.03 + j * 0.105) * PI, a1 = a0 + 0.094 * PI; if (t1 > 0.86 || w.hash(i, j, 17) < 0.07) continue; const c = 0.30 + 0.10 * w.hash(i, j, 19), sub = 4; for (let u = 0; u < sub; u++) for (let v = 0; v < sub; v++) { const e = (q) => q === 0 || q === sub, k = (p, q) => WL + (e(p) || e(q) ? 0.012 : 0.062), T0 = (p) => t0 + (t1 - t0) * p / sub, A0 = (q) => a0 + (a1 - a0) * q / sub, P = (p, q) => at(T0(p), A0(q), k(p, q)); K.quad(P(u, v), P(u + 1, v), P(u + 1, v + 1), P(u, v + 1), `rgb(${[1, 0.97, 0.88].map((g) => Math.round(255 * Math.sqrt(c) * g * (0.92 + 0.12 * ((u + v) % 2)))).join(',')})`); } if (w.props.on) for (const [p, q] of [[1, 1], [3, 1], [1, 3], [3, 3]]) { const A = at(t0 + (t1 - t0) * p / 4, a0 + (a1 - a0) * q / 4, WL + 0.055), B = at(t0 + (t1 - t0) * p / 4, a0 + (a1 - a0) * q / 4, WL + 0.074); K.rod(A, B, 0.022, 0.022, '#8d8f86', { seg: 6 }); } }
  for (const t of [0.006, 0.3, 0.6, 0.84]) for (let j = 0; j < 36; j++) K.bar(at(t, j / 36 * PI, 0.13), at(t, (j + 1) / 36 * PI, 0.13), t < 0.01 ? 0.09 : 0.06, '#77786f'); for (const a of [0.008, 0.992]) for (let i = 0; i < 26; i++) K.bar(at(i / 26 * 0.98, a * PI, 0.06), at((i + 1) / 26 * 0.98, a * PI, 0.06), 0.10, '#8d8c80'); for (const a of [0.02, 0.98]) for (let i = 0; i < 34; i++) K.rod(at(0.01 + i * 0.026, a * PI, -0.012), at(0.01 + i * 0.026, a * PI, 0.02), 0.02, 0.02, '#4c4d49', { seg: 6 });
  // cradle: two side beams on cross members, a saddle strip under the shell; four swivel wheels, each right below its post
  const Y1 = '#8f7428'; for (const s of [-1, 1]) { K.bar([x - L / 2 - 0.2, 1.04, z + s * 2.24], [x + L / 2 - 0.8, 1.04, z + s * 2.24], 0.24, Y1); K.bar([x - L / 2, 1.18, z + s * 2.24], [x + L / 2 - 1.6, 1.18, z + s * 2.24], 0.10, '#2a2a27'); } for (let i = 0; i < 5; i++) { const a = x - L / 2 + 0.3 + i * 2.35; K.bar([a, 0.92, z - 2.24], [a, 0.92, z + 2.24], 0.18, Y1); if (i % 2 === 0) for (const s of [-1, 1]) { const q = z + s * 2.24; K.bar([a, 0.56, q], [a, 0.94, q], 0.18, Y1); K.bar([a - 0.18, 0.55, q], [a + 0.18, 0.55, q], 0.05, '#3a3c39'); for (const e of [-1, 1]) K.bar([a + 0.05, 0.54, q + e * 0.09], [a + 0.05, 0.20, q + e * 0.09], 0.035, '#3a3c39'); K.rod([a + 0.05, 0.20, q - 0.065], [a + 0.05, 0.20, q + 0.065], 0.20, 0.20, '#191a1a', { seg: 24 }); K.rod([a + 0.05, 0.20, q - 0.11], [a + 0.05, 0.20, q + 0.11], 0.05, 0.05, '#8d8f86', { seg: 12 }); } }
  // the light of this cell: two work lamps on tripods, one at the side, one that shines into the shell
  for (const [a, b, h, tx, tz, p] of [[x + 5.6, z + 5.2, 2.5, x, z, 22], [x + 7.4, z - 1.6, 1.9, x + 2, z, 15]]) { const d = Math.hypot(tx - a, tz - b), u = (tx - a) / d, v = (tz - b) / d; for (let i = 0; i < 3; i++) { const g = i * 2.094 + 0.5; K.rod([a, h * 0.62, b], [a + Math.cos(g) * 0.55, 0.02, b + Math.sin(g) * 0.55], 0.016, 0.016, '#b08a2a', { seg: 8 }); } K.rod([a, h * 0.4, b], [a, h, b], 0.022, 0.022, '#8d8f86', { seg: 8 }); for (const e of [-0.26, 0.26]) { const cx = a - v * e, cz = b + u * e; K.rod([cx - u * 0.07, h + 0.06, cz - v * 0.07], [cx + u * 0.07, h + 0.03, cz + v * 0.07], 0.13, 0.19, '#b08a2a', { seg: 18 }); if (w.props.on) K.rod([cx + u * 0.071, h + 0.03, cz + v * 0.071], [cx + u * 0.078, h + 0.03, cz + v * 0.078], 0.165, 0.165, '#ffffff', { seg: 18, mat: 'ttube#t' }); } K.bar([a - v * -0.3, h - 0.02, b + u * -0.3], [a - v * 0.3, h - 0.02, b + u * 0.3], 0.04, '#3a3c39'); w.C(a, 0, b, 0.3, h, 0.3, 'metal', { visible: false }); T.L.spot(a + u * 0.45, h + 0.1, b + v * 0.45, p, 15); }
  for (const s of [-1, 1]) T.stencil(s > 0 ? '衝撃注意' : '鵲 五号 覆い', (u, v) => { const t = s > 0 ? 0.22 + u * 0.16 : 0.42 - u * 0.24, a = s > 0 ? (0.16 + v * 0.10) * PI : PI - (0.16 + v * 0.10) * PI; return [...at(t, a, -0.012), ...nor(t, a, 1)]; }, '#8a3226', 6, 3);
  w._free = false; w.B(x - L / 2 - 0.2, 0, z - 2.3, x + L / 2 - 0.6, 1.4, z + 2.3, 'metal', { visible: false }); w.B(x - L / 2, 1.4, z - 2.1, x + L / 2 - 2, 2.6, z + 2.1, 'metal', { visible: false }); w.B(x - L / 2, 2.6, z - 1.5, x + L / 2 - 3.4, 3.4, z + 1.5, 'metal', { visible: false });
}

// ------------------------------------------------------------ clean-room annex (blue card)
function annex(w, K, T) {
  const x0 = -104, x1 = -74, z0 = 2.2, z1 = 24, h = 5.4;
  T.room({ x0, z0, x1, z1, h, mat: 'hb_wall', color: '#c6c5bc', walls: 'swe', doors: { s: [{ at: -80.5, w: 2.2, h: 2.5 }], e: [{ at: 12.5, w: 4, h: 3.6 }] }, wins: { s: [{ at: -86.5, w: 4, y0: 1.1, y1: 2.8 }], w: [{ at: 6.5, w: 3, y0: 1.2, y1: 2.6 }] }, style: 'lobby', slabColor: '#62635f' });
  w.B(x0 - 0.3, h + 0.25, z1, x1 + 0.3, h + 0.85, z1 + 0.3, 'concrete'); w.B(x1, h + 0.25, z0, x1 + 0.3, h + 0.85, z1, 'concrete'); w.B(x0 - 0.3, h + 0.25, z0, x0, h + 0.85, z1, 'concrete');
  K.sign('衛星整備棟', -80.5, 3.4, z1 + 0.15, 's', 4.0, 0.7, { bg: '#2c4250' }); T.L.wall(-80.5, 2.95, z1 + 0.15, 0, 1, 5, 14);
  w.C(-80.5, 2.7, z1 + 1.1, 3.6, 0.16, 2.0, 'concrete');
  addLockedRoom(w, {
    id: 'ln_clean', name: '衛星整備棟 クリーンルーム', key: 'kc_ln_clean', x0: -103.8, z0: 11, x1: -89, z1: 23.8, y0: 0, h: h - 0.02, t: 0.2, walls: 'ne', roof: false, floor: false, mat: 'hb_wall',
    door: { side: 'e', at: 17.5, w: 1.6, h: 2.3, color: '#9fb0b4' },
    loot: [{ type: 'medcase', table: 'lk_cache', x: -102.9, z: 13.2, rot: PI / 2 }, { type: 'medcase', table: 'lk_cache', x: -102.9, z: 14.6, rot: PI / 2 }, { type: 'crate', table: 'lk_cache', x: -102.6, z: 22.6, rot: PI / 2 }, { type: 'weaponbox', x: -98.4, z: 23.1, rot: PI }, { type: 'safe', x: -89.9, z: 22.9, rot: -PI / 2 }, { type: 'computer', x: -94.6, y: 0.9, z: 11.9 }],
    props: () => satellite(w, K, T, -97, 17.4),
  });
  w.rooms.push({ x0: -103.8, z0: 11.1, x1: -89.1, z1: 23.8, y0: 0, h, style: 'lab', base: 0.04 });
  const M = (n, x, z, q, o) => w.solid(n, x, 0, z, q * PI / 2, o);
  for (let i = 0; i < 4; i++) M('locker', -102.9 + i * 0.95, 2.95, 0); M('bench', -101, 6.2, 0); M('counter', -84.4, 8.2, 0); M('counter', -83.4, 8.2, 0); M('shelf', -88.1, 14.2, 1); M('shelf', -88.1, 21.4, 1); w.lootAt('jacket', -98.8, 0, 8.8, 0.8); w.lootAt('filing', -87.2, 0, 2.8, 0); w.lootAt('computer', -84.2, 1.05, 8.2, PI); w.lootAt('toolbox', -75, 0, 21.8, -PI / 2); w.lootAt('crate', -75.2, 0, 4.2, -PI / 2);
}
function satellite(w, K, T, x, z) {
  w.C(x, 0, z, 2.4, 0.5, 2.4, 'hb_hull', { color: '#b7b9b2' }); K.rod([x, 0.5, z], [x, 0.9, z], 0.8, 0.6, '#8b8d87'); w.C(x, 0.9, z, 1.9, 2.2, 1.9, 'paint', { color: '#a37b32', surface: 'metal' });
  w._free = true; for (let i = 0; i < 26; i++) { const a = w.hash(i, 1), b = w.hash(i, 2), s = i % 4, u = (a - 0.5) * 1.8, y = 1 + b * 2, q = 0.956, P = (e, f) => [[x + e, f, z + q], [x + q, f, z - e], [x - e, f, z - q], [x - q, f, z + e]][s]; K.quad(P(u - 0.2, y - 0.1), P(u + 0.15, y - 0.14), P(u + 0.22, y + 0.12), P(u - 0.12, y + 0.16), ['#b98d3c', '#8a6526', '#c79c4c'][i % 3]); }      // creased gold foil
  K.rod([x, 3.1, z], [x, 3.6, z], 0.12, 0.12, '#c5c5bd'); K.rod([x, 3.6, z], [x, 4.0, z], 0.2, 1.1, '#c9c8c0'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) w.B(x + s * (1.02 + i * 0.07), 1.0, z - 0.8, x + s * (1.06 + i * 0.07), 3.0, z + 0.8, 'paint', { ...NC, color: '#1d2a44' }); w._free = false;
  w.C(x - 0.0, 0, z - 5.4, 6.4, 0.9, 0.8, 'paint', { color: '#b9bcb6' }); for (const [a, b] of [[x - 2.6, z + 2.6], [x + 2.6, z + 2.6]]) { K.bar([a, 0, b], [a, 3.4, b], 0.09, '#8b8d87'); w.B(a - 0.3, 3.3, b - 0.1, a + 0.3, 3.6, b + 0.1, 'paint', { ...NC, color: '#4a4e4b' }); }
  T.L.spot(x, 4.9, z, 5, 9);
}

// ------------------------------------------------------------ launch control (yellow card upstairs)
function control(w, K, T) {
  const x0 = -96, x1 = -52, z0 = 56, z1 = 84, h1 = 4.4, f2 = 4.65, h2 = 5, c = '#bdbbb0', hole = [-57, 75.2, -54.6, 82.4];
  const o = { mat: 'hb_wall', color: c, over: 0, t: 0.3 };
  // ground floor: servers, canteen, lobby
  T.room({ ...o, x0, z0, x1: -74, z1: 70, h: h1, walls: 'nwse', doors: { e: [{ at: 63.5, w: 2, h: 2.3 }], s: [{ at: -88.5, w: 2, h: 2.3 }] }, wins: { w: [{ at: 60, w: 2.4, y0: 1.6, y1: 2.5 }] }, style: 'ln_server', dead: 0.6 });
  T.room({ ...o, x0, z0: 70, x1: -74, z1, h: h1, walls: 'wse', doors: { e: [{ at: 77.5, w: 2, h: 2.3 }], w: [{ at: 80.5, w: 2, h: 2.3 }] }, wins: { s: [{ at: -90, w: 4, y0: 1, y1: 2.6 }, { at: -82, w: 4, y0: 1, y1: 2.6 }] }, style: 'ln_canteen', dead: 0.45 });
  T.room({ ...o, x0: -74, z0, x1, z1, h: h1, walls: 'nse', doors: { e: [{ at: 62.5, w: 3, h: 2.6 }], n: [{ at: -66.5, w: 2, h: 2.4 }], s: [{ at: -66.5, w: 2, h: 2.4 }] }, wins: { e: [{ at: 70, w: 5, y0: 0.9, y1: 3 }, { at: 78, w: 5, y0: 0.9, y1: 3 }], n: [{ at: -58, w: 4, y0: 1, y1: 2.8 }] }, style: 'ln_foyer', hole, dead: 0.45 });
  // upper floor: firing room, landing
  T.room({ ...o, x0, z0, x1: -66, z1, y0: f2, h: h2, walls: 'wse', doors: { e: [{ at: 74.5, w: 2.4, h: 2.4 }] }, style: 'firing', dead: 0.45 });
  T.room({ ...o, x0: -66, z0: 68, x1, z1, y0: f2, h: h2, walls: 'se', wins: { e: [{ at: 71, w: 3.4, y0: 1, y1: 2.6 }, { at: 78, w: 5, y0: 1, y1: 2.6 }] }, style: 'office', floorHole: hole });
  w.wall('x', z0, x0 - 0.15, -66.15, f2, 1.0, 0.3, 'hb_wall', [], { color: c }); w.wall('x', z0, x0 - 0.15, -66.15, f2 + 4.0, 1.0, 0.3, 'hb_wall', [], { color: c });
  // the great window looks up towards the mound: panes leaning outwards between deep fins
  w._free = true; w.M.lnGlass ||= new THREE.MeshStandardMaterial({ color: '#53646a', roughness: 0.12, metalness: 0.4, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
  { const g = new THREE.BufferGeometry(), p = []; for (let i = 0; i < 10; i++) { if (i === 3 || i === 7) continue; const a = x0 + 0.2 + i * 2.97, b = a + 2.87, A = [a, f2 + 1, z0], B = [b, f2 + 1, z0], C = [b, f2 + 4, z0 - 1.1], D = [a, f2 + 4, z0 - 1.1]; for (const v of [A, C, B, A, D, C]) p.push(...v); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, w.M.lnGlass); m.name = 'glass'; w.objects.add(m); }
  for (let i = 0; i <= 10; i++) { const a = x0 + 0.12 + i * 2.97; K.quad([a - 0.07, f2 + 1, z0 + 0.1], [a - 0.07, f2 + 1, z0 - 0.2], [a - 0.07, f2 + 4, z0 - 1.35], [a - 0.07, f2 + 4, z0 + 0.1], '#8f908a'); K.quad([a + 0.07, f2 + 1, z0 + 0.1], [a + 0.07, f2 + 4, z0 + 0.1], [a + 0.07, f2 + 4, z0 - 1.35], [a + 0.07, f2 + 1, z0 - 0.2], '#8f908a'); K.quad([a - 0.07, f2 + 1, z0 - 0.2], [a + 0.07, f2 + 1, z0 - 0.2], [a + 0.07, f2 + 4, z0 - 1.35], [a - 0.07, f2 + 4, z0 - 1.35], '#a3a49d'); }
  w._free = false; w.B(x0 - 0.15, f2 + 1, z0 - 0.06, -66.15, f2 + 4, z0 + 0.06, 'metal', { visible: false, noBullet: true }); w.B(x0 - 0.3, f2 + 4, z0 - 1.6, -65.8, f2 + 4.3, z0, 'concrete'); w.B(x0 - 0.1, f2 + 0.9, z0 - 0.35, -66, f2 + 1.0, z0, 'concrete', NC);
  w.B(x0 - 0.4, f2 + h2 + 0.25, z0 - 0.4, x1 + 0.4, f2 + h2 + 0.45, z1 + 0.4, 'concreteDark'); for (const [a, b, d, e] of [[x0 - 0.4, z0 - 0.4, x1 + 0.4, z0 - 0.1], [x0 - 0.4, z1 + 0.1, x1 + 0.4, z1 + 0.4], [x0 - 0.4, z0 - 0.1, x0 - 0.1, z1 + 0.1], [x1 + 0.1, z0 - 0.1, x1 + 0.4, z1 + 0.1]]) w.B(a, f2 + h2 + 0.45, b, d, f2 + h2 + 1.1, e, 'concrete');
  w.C(-90, f2 + h2 + 0.45, 78, 5, 2.4, 4, 'hb_corr', { color: '#8b918e' }); K.rod([-58, f2 + h2 + 0.45, 80], [-58, f2 + h2 + 11, 80], 0.14, 0.06, '#8d918b'); for (let i = 0; i < 3; i++) K.bar([-59, f2 + h2 + 6 + i * 1.7, 80], [-57, f2 + h2 + 6 + i * 1.7, 80], 0.06, '#8d918b');
  T.steel(-55.8, 82.2, 'n', 2.0, f2, 0, { run: 0.33 }); T.rail2(-57, 75.3, -57, 82.4, f2); T.rail2(-57, 82.4, -54.6, 82.4, f2);
  w.B(-54.6, f2 - 0.27, 75.2, -52.1, f2, 82.4, 'concreteDark', {});
  // porch and name
  w.C(-50.4, 3.0, 62.5, 3.4, 0.2, 5, 'concrete'); for (const z of [60.3, 64.7]) w.C(-49, 0, z, 0.3, 3, 0.3, 'concrete'); K.sign('発射管制棟', x1 + 0.15, 7.0, 74.5, 'e', 7.4, 1.3, { bg: '#b9b7ac', fg: '#2c4250' }); T.L.wall(x1 + 0.15, 2.85, 62.5, 1, 0, 5, 14);
  w.C(-66.5, 2.8, z0 - 1.0, 3.4, 0.16, 2.0, 'concrete'); w.C(-66.5, 2.8, z1 + 1.0, 3.4, 0.16, 2.0, 'concrete'); T.L.wall(-66.5, 2.6, z1 + 0.15, 0, 1, 4, 12);

  firing(w, K, T, { x0, f2, h2 });
  // range director's room
  addLockedRoom(w, {
    id: 'ln_director', name: '発射管制棟 射場長室', key: 'kc_ln_dir', x0: -66, z0: 56, x1: -52, z1: 68, y0: f2, h: h2, t: 0.3, walls: 'nsew', mat: 'hb_wall', roof: false,
    door: { side: 's', at: -61.5, w: 1.3, h: 2.2, color: '#5b4632' },
    loot: [{ type: 'safe', table: 'lk_safe', x: -65.1, z: 57.0, rot: PI / 2 }, { type: 'weaponbox', table: 'lk_weapons', x: -57.4, z: 57.0, rot: 0 }, { type: 'military', table: 'lk_military', x: -53.0, z: 63.4, rot: -PI / 2 }, { type: 'filing', x: -65.2, z: 61.4, rot: PI / 2 }, { type: 'crate', table: 'lk_cache', x: -53.2, z: 66.6, rot: -PI / 2 }],
    props: () => { w.model('bigdesk', -59, f2, 60.4, 0, () => w.C(-59, f2, 60.4, 1.9, 0.78, 1, 'wood')); if (w.props.has('bosschair')) w.props.add('bosschair', -59, f2, 58.9, 0.2); K.sign('射場長室', -61.5, f2 + 2.7, 68.15, 's', 1.7, 0.34, { bg: '#4a3a28' }); },
  });
  w.B(-66.3, f2 + h2, 55.7, -51.7, f2 + h2 + 0.25, 68, 'concreteDark'); w.rooms.push({ x0: -65.8, z0: 56.2, x1: -52.2, z1: 67.8, y0: f2, h: h2, style: 'chief', base: 0.04, dead: 0.1, sheet: [[-65.8, 56.2, -52.2, 67.8]] });
  directorRoom(w, K, T, f2);
  // ground floor furniture
  const M = (n, x, z, q, oo) => w.solid(n, x, 0, z, q * PI / 2, oo);
  for (const z of [59.2, 62.2, 65.2]) for (let i = 0; i < 7; i++) M(w.props.has('rack42') ? 'rack42' : 'srvrack', -92.6 + i * 1.0, z, 0); if (!w.props.on) for (const z of [59.2, 62.2, 65.2]) w.C(-89.6, 0, z, 7, 2, 0.8, 'paint', { color: '#33393c' });
  w.lootAt('computer', -80.2, 0, 57.2, 0); w.lootAt('filing', -75.0, 0, 57.8, -PI / 2); w.lootAt('toolbox', -94.6, 0, 69.0, PI / 2);
  serverRoom(w, K, T); canteen(w, K, T); w.lootAt('medcase', -95.0, 0, 71.6, PI / 2); w.lootAt('crate', -75.2, 0, 72, -PI / 2); w.lootAt('jacket', -79.4, 0, 74.4, 0.4);
  // entrance hall: the site's model of the rocket behind ropes, a screen wall with the flights, rows of waiting seats
  { const x = -66.4, z = 64.2; w.C(x, 0, z, 2.6, 0.5, 2.6, 'board', { color: '#5a4634' }); w.C(x, 0.5, z, 2.4, 0.06, 2.4, 'paint', { color: '#23282b' }); w._free = true; const h = (a, b, r0, r1, c) => K.rod([x, a, z], [x, b, z], r0, r1, c); h(0.56, 0.66, 0.10, 0.14, '#4d4640'); h(0.66, 2.3, 0.16, 0.16, '#a87a45'); h(2.3, 2.48, 0.162, 0.162, '#d0cec5'); h(2.48, 2.86, 0.16, 0.16, '#a87a45'); h(2.86, 3.2, 0.172, 0.172, '#d3d1c8'); h(3.2, 3.42, 0.172, 0.11, '#d3d1c8'); h(3.42, 3.55, 0.11, 0.01, '#d3d1c8'); for (const s of [-1, 1]) { K.rod([x + s * 0.25, 0.62, z], [x + s * 0.25, 1.55, z], 0.08, 0.08, '#d3d1c8'); K.rod([x + s * 0.25, 1.55, z], [x + s * 0.25, 1.72, z], 0.08, 0.01, '#d3d1c8'); } w._free = false; w.B(x - 0.35, 0.56, z - 0.2, x + 0.35, 3.5, z + 0.2, 'metal', { visible: false }); T.mark('鵲 四号機 縮尺 1/16', x, 0.27, z + 1.3, 's', 0.2, '#d8d4c6', 1.9); T.mark('鵲 四号機 縮尺 1/16', x + 1.3, 0.27, z, 'e', 0.2, '#d8d4c6', 1.9);
    if (w.props.on) { for (const [a, b] of [[-1.9, -1.9], [1.9, -1.9], [1.9, 1.9], [-1.9, 1.9], [0, 1.9], [1.9, 0]]) w.props.add('ropepost', x + a, 0, z + b, 0); for (let i = 0; i < 3; i++) M('noticeboard', -73.0, 62.0 + 4.4 + i * 1.4, 1); for (const z of [75.2, 76.8, 78.4]) for (let i = 0; i < 4; i++) M('stnseat', -71.6 + i * 1.15, z, 0); M('vending', -72.9, 82.0, 1); M('vending_b', -72.9, 80.9, 1); M('partition', -66.8, 80.4, 0); M('cigrack', -53.0, 66.4, 3); w.props.add('deadplant', -53.0, 0, 60.0, 2); w.props.add('deadplant', -53.0, 0, 65.0, 1); M('sofa', -57.6, 57.0, 0); M('lowtable', -57.6, 58.4, 0); }
    for (const [a, b] of [[-66.4, 70.2], [-58.6, 70.2], [-66.4, 58.4], [-58.6, 64.6]]) if (a !== -66.4 || b > 60) { w.C(a, 0, b, 0.55, 4.4, 0.55, 'hb_wall', { color: '#bdbbb0' }); } }
  if (w.props.on) { M('kitchen', -93.6, 70.75, 0); M('fridge', -92.0 + 0.2, 70.9, 0); M('vending', -78.4, 70.8, 0); M('vending_b', -77.4, 70.8, 0); M('trashcan', -75.0, 83.0, 0); for (let i = 0; i < 8; i++) M('counter', -92.6 + i * 0.92, 73.0, 0); w._free = true; w.B(-93.1, 2.55, 72.6, -85.6, 3.0, 73.3, 'hb_corr', { ...NC, color: '#a9aca6' }); for (const x of [-93, -89.4, -85.7]) K.bar([x, 3.0, 72.95], [x, 4.1, 72.95], 0.05, '#5b605c'); w._free = false; T.mark('食器返却口', -88.9, 2.77, 73.38, 's', 0.26, '#8a3a2c', 1.8); }
  foyer(w, K, T);
  // the board of past flights stands across the hall and hides the waiting seats from the door
  { w.C(-70.4, 0, 72.4, 5.6, 2.7, 0.28, 'board', { color: '#54483a' }); T.mark('天ノ岬射場のあゆみ', -70.4, 2.35, 72.25, 'n', 0.3, '#d8d4c6', 4.2); w.C(-57.0, 0, 73.9, 0.28, 2.7, 0.01 + 0.27, 'board', { color: '#54483a' });
    if (w.props.on) for (let i = 0; i < 6; i++) w.props.add('frame', -72.6 + i * 0.88, 1.6, 72.25, PI); if (w.props.on) for (let i = 0; i < 5; i++) w.props.add('frame', -72.2 + i * 0.9, 1.6, 72.55, 0); }
  // range director: the long table where the count was stopped
  { const g = f2; { const t = table(w, K, -59.3, g + 0.04, 64.4, 4.6, 1.15, 0, '#6b4a30'); if (w.props.on) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = -61.1 + i * 1.2, k = w.hash(i, s, 9); if (k < 0.45) for (let q = 0; q < 1 + k * 6; q++) sheetOf(K, x + (w.hash(q, i) - 0.5) * 0.2, t + 0.002 + q * 0.0015, 64.4 + s * (0.32 + w.hash(q, s) * 0.1), (s < 0 ? PI : 0) + (w.hash(q, i, s) - 0.5) * 0.7, w.hash(q, k)); else if (k > 0.62) place(w, K, x, t, 64.4 + s * 0.34, 0, s, 0.31 + (k - 0.62) * 0.2); } fallen(w, K, T, -55.6, g + 0.045, 63.6, 1.1, 7, 31); } if (w.props.on) { for (let i = 0; i < 4; i++) for (const s of [-1, 1]) w.props.add('chair', -61.1 + i * 1.2, g, 64.4 + s * 0.95, (s < 0 ? 0 : PI) + (w.hash(i, s, 4) - 0.5) * 0.8); w.props.add('deskset_c', -59.2, g + 0.78, 64.4, 0.3); T.L.spot(-59.3, g + 3.9, 64.4, 4.5, 11); } }
  if (w.props.on) { const F = (n, x, z, q, oo) => w.solid(n, x, f2, z, q * PI / 2, oo); F('sofa', -64.6, 64.8, 1); F('lowtable', -63.0, 64.8, 1); F('bookshelf_a', -61.9, 56.6, 0); F('bookshelf_b', -60.8, 56.6, 0); F('bookshelf_a', -56.0, 56.6, 0); F('bookshelf_b', -54.9, 56.6, 0); w.props.add('deadplant', -52.8, f2, 57.0, 1); for (let i = 0; i < 4; i++) w.props.add('frame', -52.17, f2 + 1.75, 59.2 + i * 0.9, -PI / 2); w.props.add('stool', -58.6, f2, 62.4, 0.4); w.props.add('stool', -59.8, f2, 62.3, 1); F('copier', -53.0, 70.2, 3); F('vending', -65.2, 82.8, 2); F('sofa', -61.6, 83.0, 2); F('cooler', -65.4, 81.4, 1); for (const [x, z] of [[-60.4, 73.2], [-60.4, 76.6]]) { F('desk', x, z, 1); w.props.add('deskset_a', x, f2 + 0.75, z, PI / 2); w.props.add('chair', x + 0.9, f2, z, -PI / 2); } F('bookshelf_b', -57.6, 68.7, 0); F('archive', -55.0, 68.9, 0); }
  M('counter', -62.2, 71.2, 1); M('counter', -62.2, 72.1, 1); M('counter', -62.2, 73.0, 1); M('bench', -70, 83.2, 2); M('bench', -61.4, 83.2, 2); w.lootAt('filing', -73.36, 0, 69.2, PI / 2); w.lootAt('jacket', -53.4, 0, 67.6, 2);
}

// ------------------------------------------------------------ the crawler, left halfway between the building and the mound
function crawler(w, K, T) {
  const x = -34, z = -22, Y = 5.4, yel = '#9a7d2c', gr = '#6d736f';
  w.B(x - 9, 3.7, z - 6.6, x + 9, Y, z + 6.6, 'hb_hull', { color: '#8c918b' }); w.B(x - 9.3, Y, z - 6.9, x + 9.3, Y + 0.12, z + 6.9, 'hb_deck', { color: '#6a6e69' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = x + sx * 6.2, cz = z + sz * 4.75; w.C(cx, 2.2, cz, 2.6, 1.5, 2.2, 'hb_hull', { color: gr }); K.rod([cx, 2.9, cz - 1.4], [cx, 2.9, cz + 1.4], 0.5, 0.5, '#4b4f4c');
    for (const d of [-1.05, 1.05]) { const tz = cz + d; w.B(cx - 2.6, 0.25, tz - 0.5, cx + 2.6, 1.9, tz + 0.5, 'hb_hull', { color: yel }); w._free = true; for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2, L = 2.35, q = (e) => { const c = Math.cos(e), s = Math.sin(e); return [cx + Math.sign(c) * L * Math.min(1, Math.abs(c) * 1.4) + c * 0.75, 1.03 + s * 1.0]; }, [px, py] = q(a), [nx, ny] = q(a + PI / 10); K.quad([px, py, tz - 0.62], [nx, ny, tz - 0.62], [nx, ny, tz + 0.62], [px, py, tz + 0.62], i % 2 ? '#3c3a35' : '#4a463f'); K.quad([px, py, tz + 0.62], [nx, ny, tz + 0.62], [nx, ny, tz - 0.62], [px, py, tz - 0.62], '#2e2c29'); } for (let i = 0; i < 5; i++) K.rod([cx - 2.1 + i * 1.05, 0.62, tz - 0.56], [cx - 2.1 + i * 1.05, 0.62, tz + 0.56], 0.36, 0.36, '#55534c'); w._free = false; w.B(cx - 3.1, 0, tz - 0.62, cx + 3.1, 2.03, tz + 0.62, 'metal', { visible: false }); }
  }
  w._free = true; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) K.bar([x - 9 + i * 3, 3.75, z + s * 6.7], [x - 9 + i * 3, Y, z + s * 6.7], 0.16, '#5b605c'); w._free = false;
  for (const s of [-1, 1]) { const ax = x + s * 9.9, az = z + s * 5.4; w.C(ax, 3.3, az, 1.6, 2.1, 2.0, 'hb_corr', { color: '#a9aba4' }); w.B(ax + s * 0.8, 4.2, az - 0.8, ax + s * 0.84, 5.1, az + 0.8, 'paint', { ...NC, color: '#23292c' }); }
  const r = [[x - 9.2, z - 6.8, x + 9.2, z - 6.8], [x + 9.2, z - 6.8, x + 9.2, z + 6.8], [x - 9.2, z + 6.8, x + 9.2, z + 6.8], [x - 9.2, z - 6.8, x - 9.2, z - 1.1], [x - 9.2, z + 1.1, x - 9.2, z + 6.8]]; for (const q of r) T.rail2(...q, Y + 0.12);
  bulkhead(w, K, T, x - 9.3, 4.7, z + 2.2, -1, 0, 6, 14); bulkhead(w, K, T, x - 3.5, 3.5, z, 0, 0, 5, 12);
  T.steel(x - 9.3 - 7.9, z, 'e', 1.8, Y + 0.12, 0, { run: 0.34 });
  w.C(x + 3, Y + 0.12, z - 3.4, 4.6, 2.3, 3, 'hb_corr', { color: '#7e8785' }); for (let i = 0; i < 3; i++) K.rod([x + 1.6 + i * 1.3, Y + 2.4, z - 3.4], [x + 1.6 + i * 1.3, Y + 3.3, z - 3.4], 0.14, 0.14, '#4a3f36'); w.C(x - 4, Y + 0.12, z + 3.6, 3, 1.2, 2, 'hb_hull', { color: gr });
  w.lootAt('toolbox', x + 4, Y + 0.12, z + 4.8, PI); w.lootAt('crate', x - 6, Y + 0.12, z - 5.4, 0); K.sign('重量物運搬車 第二号', x, 4.6, z + 6.62, 's', 6, 0.8, { bg: '#8c918b', fg: '#23282b' }); K.sign('重量物運搬車 第二号', x, 4.6, z - 6.62, 'n', 6, 0.8, { bg: '#8c918b', fg: '#23282b' });
}

// ------------------------------------------------------------ powder magazines under turf
function magazines(w, K, T) {
  IGLOO_X.forEach((x, i) => {
    const H = 3.8; retain(w, { x0: x - 4, z0: -110, x1: x + 4, z1: -98 }, -0.1, 'concrete', {}, [['s', x - 4, x + 4]], 0.5);
    T.room({ x0: x - 3.9, z0: -109.9, x1: x + 3.9, z1: -97.9, h: H, mat: 'concrete', t: 0.2, walls: 'nwes', slab: false, floor: false, doors: { s: [{ at: x + 0.5, w: 3, h: 2.9 }] }, style: i === 1 ? 'armory' : 'stock' });
    // head wall and wings holding back the turf
    w.B(x - 4.6, -0.1, -98.6, x - 4, 5.0, -97.8, 'concrete'); w.B(x + 4, -0.1, -98.6, x + 4.6, 5.0, -97.8, 'concrete'); w.B(x - 4.6, H, -98.6, x + 4.6, 5.0, -97.8, 'concrete'); for (const s of [-1, 1]) T.slopeWall('x', -98.4, -97.9, x + s * 4.6, x + s * 13.6, -0.1, 4.9, 0.5);
    T.railG('x', -98.2, x - 4.5, x + 4.5, () => 5.0); K.sign(['第一火薬庫', '第二火薬庫', '第三火薬庫'][i], x + 0.5, 4.4, -97.8, 's', 3.6, 0.7, { bg: '#7a2a22' }); T.L.wall(x + 0.5, 3.35, -97.8, 0, 1, 4.5, 13);
    // the leaf of the blast door, slid aside
    w.B(x - 3.5, 0, -97.66, x - 1.3, 3.0, -97.44, 'hb_hull', { color: '#6d6a4c' }); for (const y of [0.5, 1.5, 2.5]) w.B(x - 3.5, y, -97.46, x - 1.3, y + 0.14, -97.38, 'hb_hull', { ...NC, color: '#57553e' }); K.bar([x - 3.7, 3.12, -97.55], [x + 2.4, 3.12, -97.55], 0.14, '#4c4f4c');
    // earth-filled traverse in front
    if (w.props.has('hesco_tall')) for (let k = 0; k < 6; k++) w.model('hesco_tall', x - 2.6 + k * 1.14, 0, -88.4, 0, () => w.C(x - 2.6 + k * 1.14, 0, -88.4, 1.14, 2.1, 1.14, 'sandbag')); else w.B(x - 3.2, 0, -89, x + 3.7, 2.1, -87.8, 'sandbag');
    if (i !== 1) { for (const [dx, dz] of [[-2.1, -107.5], [-2.1, -103.6]]) { const X = x + dx; w.C(X, 0, dz, 2.5, 0.4, 2.4, 'hb_hull', { color: '#8c7a35' }); w._free = true; K.rod([X, 0.4, dz], [X, 2.5, dz], 1.15, 1.15, '#c2c1b8'); K.rod([X, 2.5, dz], [X, 2.62, dz], 1.2, 1.2, '#6a6a62'); K.rod([X, 0.4, dz], [X, 0.55, dz], 1.2, 1.2, '#6a6a62'); w._free = false; w.disc(X, dz, 1.15, 0.4, 2.2); } w.lootAt('crate', x + 3.0, 0, -108.4, -PI / 2); w.lootAt('military', x + 2.9, 0, -105.4, -PI / 2); }
    else { w.lootAt('weaponbox', x - 2.9, 0, -108.2, PI / 2); w.lootAt('military', x - 2.9, 0, -104.8, PI / 2); w.lootAt('weaponbox', x + 3.1, 0, -106.4, -PI / 2); T.crate(x + 2.8, -102.2, 1.1); T.crate(x + 2.9, -103.4, 1.0, 0.8); w.lootAt('jacket', x - 1.6, 0, -101.4, 1); }
  });
}

// ------------------------------------------------------------ antenna hill
function antennaHill(w, K, T) {
  const Y = 3, x = -98, z = -103; T.room({ x0: -111, z0: -99, x1: -103, z1: -93, y0: Y, h: 3.1, mat: 'hb_wall', color: '#b4b3a8', doors: { e: [{ at: -95.5, w: 2, h: 2.2 }] }, wins: { s: [{ at: -107, w: 3, y0: 1, y1: 2.1 }], n: [{ at: -108, w: 1.6, y0: 1, y1: 2.1 }] }, style: 'relay', floorMat: 'floor' });
  K.sign('追尾局', -102.85, Y + 2.65, -95.5, 'e', 1.8, 0.4, { bg: '#2c4250' });
  // dish on its pedestal, turned to where the rocket would have gone
  K.rod([x, Y, z], [x, Y + 4.6, z], 1.5, 1.1, '#b5b5ac'); w.disc(x, z, 1.45, Y, 4.6); w.C(x, Y - 0.1, z, 4.6, 0.4, 4.6, 'concrete'); w._free = true;
  const dir = new THREE.Vector3(0.78, 0.45, 0.42).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), c = new THREE.Vector3(x, Y + 6.4, z).addScaledVector(dir, 0.9), P = (r, a, d = 0) => { const v = new THREE.Vector3(Math.cos(a) * r, r * r / 14 + d, Math.sin(a) * r).applyQuaternion(q).add(c); return [v.x, v.y, v.z]; };
  const R = [0, 1.2, 2.4, 3.6, 4.8, 5.8], n = 32; for (let i = 0; i < 5; i++) for (let j = 0; j < n; j++) { const a = j / n * PI * 2, b = (j + 1) / n * PI * 2; K.quad(P(R[i], a), P(R[i + 1], a), P(R[i + 1], b), P(R[i], b), j % 4 === 0 ? '#b0b1aa' : '#c0c1ba'); K.quad(P(R[i], a, -0.06), P(R[i], b, -0.06), P(R[i + 1], b, -0.06), P(R[i + 1], a, -0.06), '#7f827c'); }
  for (let j = 0; j < 12; j++) { const a = j / 12 * PI * 2; K.bar(P(1.0, a, -0.9), P(5.4, a, -0.12), 0.1, '#8d9089'); K.bar(P(3.2, a, -0.12), P(1.0, a, -0.9), 0.08, '#8d9089'); } for (const a of [0.4, 2.5, 4.6]) K.bar(P(4.6, a), P(0, 0, 4.2), 0.09, '#8d9089'); { const e = P(0, 0, 3.9), f = P(0, 0, 4.7); K.rod(e, f, 0.35, 0.22, '#a5a69f'); } K.bar([x, Y + 4.6, z], P(0, 0, -1.0), 1.3, '#9a9b94'); w._free = false;
  w.lootAt('computer', -110.2, Y, -98.2, PI / 2); w.lootAt('filing', -106.4, Y, -98.4, 0); w.lootAt('toolbox', -93, Y, -95, -0.7); for (let i = 0; i < 3; i++) w.solid('srvrack', -110.4, Y, -96.3 + i * 0.95, PI / 2); T.lampPost(-101.6, -93.2, 6, Y);
}

// ------------------------------------------------------------ fire station, power house
function fireStation(w, K, T) {
  const x0 = -36, x1 = -12, z0 = 44, z1 = 60;
  T.room({ x0, z0, x1, z1, h: 5.2, mat: 'hb_corr', color: '#b8b2a6', floorMat: 'slab', doors: { n: [{ at: -31.5, w: 4.6, h: 4 }, { at: -24, w: 4.6, h: 4 }, { at: -16.5, w: 4.6, h: 4 }], s: [{ at: -14.5, w: 2, h: 2.3 }] }, wins: { w: [{ at: 52, w: 4, y0: 1.4, y1: 2.8 }], s: [{ at: -26, w: 5, y0: 1.4, y1: 2.8 }] }, style: 'garage_a', dead: 0.25 });
  K.gable(x0, z0, x1, z1, 5.45, 2.0, 'x', '#5d6462', '#b8b2a6', 0.4, 'corr'); K.sign('消防・救難', -20.25, 2.7, z0 - 0.15, 'n', 2.5, 0.6, { bg: '#7a2a22' });
  for (const [x, up] of [[-31.5, 1.0], [-16.5, 3.1]]) w.B(x - 2.3, up, z0 + 0.2, x + 2.3, 4.1, z0 + 0.3, 'hb_corr', { color: '#8f3c32' }); w.B(-26.3, 3.6, z0 + 0.2, -21.7, 4.1, z0 + 0.3, 'hb_corr', { color: '#8f3c32' });
  w.model('boxtruck', -31.5, 0, 52, PI, () => { w.C(-31.5, 0.4, 52, 2.4, 2.7, 7.6, 'paint', { color: '#8a2f28' }); }, { tint: '#8a2f28' });
  const M = (n, x, z, q, o) => w.solid(n, x, 0, z, q * PI / 2, o); for (let i = 0; i < 5; i++) M('locker', -27.2 + i * 0.95, 59.4, 2); M('compressor', -20.4, 58.8, 2); M('shelf', -12.7, 52, 3); w.lootAt('medcase', -19.0, 0, 59.2, PI); w.lootAt('crate', -12.9, 0, 47.4, -PI / 2); w.lootAt('jacket', -23.8, 0, 57.4, 0.6); w.lootAt('toolbox', -35.2, 0, 57.8, PI / 2);
  T.L.wall(-24, 4.2, z0 - 0.15, 0, -1, 6, 15);
}
function powerHouse(w, K, T) {
  const x0 = 2, x1 = 28, z0 = 44, z1 = 60; T.room({ x0, z0, x1, z1, h: 5.4, mat: 'hb_wall', color: '#aeaca0', doors: { n: [{ at: 8.5, w: 3, h: 3 }], s: [{ at: 22.5, w: 2, h: 2.3 }], e: [{ at: 48.5, w: 2, h: 2.3 }] }, wins: { n: [{ at: 15, w: 3, y0: 2.4, y1: 3.8 }, { at: 21, w: 3, y0: 2.4, y1: 3.8 }], s: [{ at: 8, w: 3, y0: 2.4, y1: 3.8 }, { at: 14, w: 3, y0: 2.4, y1: 3.8 }] }, style: 'plant' });
  for (const [a, b, c, d] of [[x0 - 0.3, z0 - 0.3, x1 + 0.3, z0], [x0 - 0.3, z1, x1 + 0.3, z1 + 0.3], [x0 - 0.3, z0, x0, z1], [x1, z0, x1 + 0.3, z1]]) w.B(a, 5.65, b, c, 6.2, d, 'concrete');
  K.sign('第二発電棟', 8.5, 4.35, z0 - 0.15, 'n', 3.4, 0.6, { bg: '#2f4a3a' }); T.L.wall(8.5, 3.15, z0 - 0.15, 0, -1, 5, 14);
  for (const z of [49.6, 54.8]) { w.C(15, 0, z, 6, 0.3, 2.6, 'concrete'); if (w.props.has('genset')) w.look('genset', () => w.C(15, 0.3, z, 4.6, 2.4, 1.8, 'metal'), (put) => put('genset', 15, 0.3, z, 0)); else w.C(15, 0.3, z, 4.6, 2.4, 1.8, 'metal'); T.pipe([[13.4, 2.7, z], [13.4, 7.4, z]], 0.2, '#6a4a38'); }
  for (let i = 0; i < 6; i++) w.solid('powerpanel', 22 + i * 0.95 - 0.5, 0, 44.55, 0); w.solid('toolchest', 3.0, 0, 52, PI / 2); T.drum(3, 57, '#6a4a2a'); T.drum(3.7, 57.6, '#3a5a6a'); w.lootAt('toolbox', 3.0, 0, 48.8, PI / 2); w.lootAt('crate', 26.8, 0, 58.8, PI); w.lootAt('filing', 27.3, 0, 52.4, -PI / 2);
  // substation yard to the east
  for (const x of [34, 39]) w.solid('transformer', x, 0, 52, 0); if (!w.props.on) for (const x of [34, 39]) w.C(x, 0, 52, 2, 2.4, 2, 'metal'); for (const x of [32, 41]) { K.bar([x, 0, 56], [x, 6, 56], 0.2, '#8d918b'); K.bar([x, 0, 48], [x, 6, 48], 0.2, '#8d918b'); K.bar([x, 6, 47.5], [x, 6, 56.5], 0.18, '#8d918b'); } w._free = true; for (const z of [48, 52, 56]) { K.bar([32, 6.1, z], [41, 6.1, z], 0.05, '#1c1c1c'); for (const x of [34, 39]) K.rod([x, 5.1, z], [x, 6.0, z], 0.07, 0.07, '#6a4a3a'); } w._free = false;
}

// ------------------------------------------------------------ press stand with the count-down clock
function press(w, K, T) {
  const x0 = 6, x1 = 36; for (let i = 0; i < 6; i++) { w.B(x0, i ? i * 0.6 - 0.16 : 0, 86 + i * 2, x1, (i + 1) * 0.6, 88 + i * 2, 'concrete', {}); if (i < 5) for (const [a, b] of [[x0 + 0.6, 19.4], [22.6, x1 - 0.6]]) { w.B(a, (i + 1) * 0.6 + 0.4, 87.2 + i * 2, b, (i + 1) * 0.6 + 0.46, 87.6 + i * 2, 'wood', { noNav: true, color: '#a8987a' }); w._free = true; for (let q = a + 0.3; q < b; q += 2.4) K.bar([q, (i + 1) * 0.6, 87.4 + i * 2], [q, (i + 1) * 0.6 + 0.4, 87.4 + i * 2], 0.07, '#565b56'); w._free = false; } w.B(20, i * 0.6, 86 + i * 2 - 0.4, 22, i * 0.6 + 0.3, 86 + i * 2, 'concrete', {}); }
  for (let x = x0; x <= x1; x += 5) w.B(x - 0.15, 0, 88, x + 0.15, 0.45, 97.9, 'hb_hull', { ...NC, color: '#4f5450' }); T.rail2(x0, 97.9, x1, 97.9, 3.6); for (const x of [x0, x1]) for (let i = 0; i < 6; i++) T.rail2(x, 86 + i * 2, x, 88 + i * 2, (i + 1) * 0.6);
  w.B(x0, 0, 97.8, x1, 3.2, 98, 'hb_corr', { color: '#7e8785' });
  // clock: black board on two posts, amber figures, stopped nine seconds before
  for (const x of [15.4, 26.6]) { w.C(x, 0, 73, 0.4, 5.4, 0.4, 'hb_hull', { color: '#5f6460' }); w.C(x, -0.1, 73, 1.2, 0.45, 1.2, 'concrete'); } w.B(14.6, 2.6, 72.8, 27.4, 5.8, 73.2, 'paint', { color: '#17191a', surface: 'metal' }); w.B(14.4, 5.8, 72.6, 27.6, 5.95, 73.7, 'paint', { ...NC, color: '#4a4e4b' });
  digits(K, '-00:00:09', 15.2, 26.8, 3.5, 5.3, 73.215, w); K.sign('打上げまで', 21, 3.05, 73.2, 's', 3.6, 0.5, { bg: '#17191a', fg: '#b9b4a2', off: 0.02 }); w.C(21, 0, 73, 10, 0.5, 0.5, 'concrete');
  // press cabins and a tripod nobody came back for
  T.stack(44.5, 92, 'z', 6.06, 1, 3); T.stack(48.4, 92, 'z', 6.06, 1, 1); T.room({ x0: 52, z0: 86, x1: 60, z1: 94, h: 2.8, mat: 'hb_corr', color: '#b7b9b2', t: 0.16, doors: { n: [{ at: 54.5, w: 1.4, h: 2.1 }] }, wins: { n: [{ at: 58, w: 2, y0: 1, y1: 2 }], e: [{ at: 90, w: 3, y0: 1, y1: 2 }] }, style: 'booth' }); K.sign('報道受付', 54.5, 2.5, 85.92, 'n', 1.6, 0.36, { bg: '#2c4250' });
  T.table(56, 92.4, 2.4, 0.9); w.lootAt('computer', 56.1, 0.8, 92.42, PI); w.lootAt('jacket', 59, 0, 88.4, 1); w.lootAt('filing', 52.8, 0, 90.6, PI / 2); w.lootAt('crate', 35, 0, 100.2, PI); w.lootAt('medcase', 8.0, 3.6, 97.0, PI); T.lampPost(3.4, 84, 7); T.lampPost(39.4, 84, 7);
}
/** Seven-segment figures standing a hair in front of a board (facing south); half of the lamps still glow. */
function digits(K, text, x0, x1, y0, y1, z, w) {
  const S = { 0: 'abcdef', 9: 'abcdfg', '-': 'g' }, n = text.length, cw = (x1 - x0) / n, h = y1 - y0, t = 0.16;
  [...text].forEach((ch, i) => { const a = x0 + i * cw + cw * 0.14, b = a + cw * 0.72, m = (y0 + y1) / 2, L = { a: [a, y1 - t, b, y1], d: [a, y0, b, y0 + t], g: [a, m - t / 2, b, m + t / 2], f: [a, m, a + t, y1], b: [b - t, m, b, y1], e: [a, y0, a + t, m], c: [b - t, y0, b, m] };
    if (ch === ':') { for (const y of [y0 + h * 0.3, y0 + h * 0.66]) K.glowBox((a + b) / 2 - 0.1, y, z, (a + b) / 2 + 0.1, y + 0.2, z + 0.02, '#8a4a12'); return; } for (const s of 'abcdefg') { const on = (S[ch] || '').includes(s), q = L[s]; if (on && w.hash(i, s.charCodeAt(0)) > 0.08) K.glowBox(q[0], q[1], z, q[2], q[3], z + 0.02, '#94501a'); else w.B(q[0], q[1], z - 0.005, q[2], q[3], z + 0.008, 'paint', { ...NC, color: '#2a2724' }); } });
}

// ------------------------------------------------------------ unloading quay: stages came by sea
function quay(w, K, T) {
  const Q = QUAY; w.B(Q.x1 - 0.6, -3.2, Q.z0, Q.x1, 0.0, Q.z1, 'concrete'); w.B(112, -3.2, Q.z0 - 0.6, Q.x1, 0, Q.z0, 'concrete'); w.B(112, -3.2, Q.z1, Q.x1, 0, Q.z1 + 0.6, 'concrete'); w.B(Q.x1 - 0.5, 0, Q.z0, Q.x1, 0.32, Q.z1, 'concrete', { noNav: true }); T.hazard(Q.x1 - 0.5, Q.z0, Q.x1 - 0.02, Q.z1, 0.322);
  for (const z of [70, 78, 86, 98]) T.bollard(Q.x1 - 1.3, z); for (let z = 69; z < 101; z += 5) K.tyre(Q.x1 + 0.12, -0.9, z, 0.5, 0.16);
  // barge with a transport container on it, aground beside the quay
  const bx = 124.4; w.B(bx - 5.8, -3, 68, bx + 5.8, 0.5, 98, 'hb_hull', { color: '#5a4640' }); w.B(bx - 5.9, 0.5, 67.9, bx + 5.9, 0.62, 98.1, 'hb_deck', { color: '#6b655c' }); w.B(bx - 3.2, 0.62, 72, bx + 3.2, 6.6, 94, 'hb_corr', { color: '#b7b9b2' }); w._free = true; for (let z = 72.4; z < 94; z += 3.6) w.B(bx - 3.35, 0.62, z, bx + 3.35, 6.75, z + 0.24, 'hb_hull', { ...NC, color: '#7e8785' }); w._free = false; K.sign('鵲 五号 第一段', bx - 3.2, 4, 83, 'w', 9, 1.6, { bg: '#b7b9b2', fg: '#2c4250', off: 0.17 });
  w.B(Q.x1 - 0.2, 0.36, 95.2, bx - 5.7, 0.6, 97.0, 'hb_deck', { color: '#74786f' });
  // rail-mounted jib crane, spreader beam, stacks
  const x = 104, z = 74; w.C(x, 0, z, 4.4, 0.5, 4.4, 'concrete'); K.rod([x, 0.5, z], [x, 9, z], 1.0, 0.8, '#a8892f'); w.disc(x, z, 1.0, 0.5, 8.5); w._free = true; w.C(x, 9, z, 3.4, 2.6, 3.0, 'hb_corr', { ...NC, color: '#a8892f' }); for (const s of [-0.7, 0.7]) { K.bar([x + 1, 9.6, z + s], [x + 17, 17, z + s * 0.4], 0.24, '#a8892f'); K.bar([x + 1, 11.2, z + s], [x + 17, 17.3, z + s * 0.4], 0.16, '#a8892f'); } for (let i = 0; i < 8; i++) { const t = i / 8, u = (i + 1) / 8, P = (k, b) => [x + 1 + 16 * k, (b ? 11.2 : 9.6) + (b ? 6.1 : 7.4) * k, z + 0.7 * (1 - 0.6 * k)]; K.bar(P(t, i % 2), P(u, (i + 1) % 2), 0.1, '#a8892f'); const M = (p) => [p[0], p[1], 2 * z - p[2]]; K.bar(M(P(t, i % 2)), M(P(u, (i + 1) % 2)), 0.1, '#a8892f'); } K.bar([x - 1, 11.6, z], [x - 2.4, 14.6, z], 0.2, '#a8892f'); K.bar([x - 2.4, 14.6, z], [x + 17, 17.2, z], 0.05, '#1c1c1c'); K.bar([x + 16.8, 17, z], [x + 16.8, 8, z], 0.05, '#1c1c1c'); K.bar([x + 16.8, 8, z - 3], [x + 16.8, 8, z + 3], 0.24, '#a8892f'); w._free = false;
  T.stack(99, 88, 'z', 12.19, 2, 2); T.stack(102, 90, 'z', 6.06, 1, 4); w.container(109, 70.6, 'x', 6.06, '#6a6d70', 0, true); K.sign('揚陸岸壁　関係者以外立入禁止', 98, 1.6, 66.6, 'n', 5, 0.7, { bg: '#b8b6ac', fg: '#7a2a22' }); for (const a of [96.2, 99.8]) K.bar([a, 0, 66.65], [a, 2, 66.65], 0.09, '#5c605b');
  w.lootAt('crate', 107.4, 0.06, 70.6, PI / 2); w.lootAt('crate', 101.6, 0, 82.4, PI); w.lootAt('toolbox', 106.8, 0, 76.4, 0.4); w.lootAt('military', 115.6, 0, 100.4, PI); w.lootAt('jacket', 110, 0, 82, 0.9); T.lampPost(110, 67.2, 8); T.lampPost(97.4, 100.6, 7);
}

// ------------------------------------------------------------ gate, yards, fence
function gate(w, K, T) {
  T.room({ x0: -119, z0: 22, x1: -112, z1: 28, h: 3, mat: 'hb_wall', color: '#bdbbb0', t: 0.24, doors: { e: [{ at: 25.5, w: 1.6, h: 2.2 }] }, wins: { s: [{ at: -115.5, w: 3.4, y0: 1, y1: 2.2 }], w: [{ at: 25, w: 2, y0: 1, y1: 2.2 }] }, style: 'guard' }); K.sign('守衛所', -115.5, 2.62, 28.12, 's', 1.8, 0.4, { bg: '#2c4250' }); w.lootAt('filing', -118.4, 0, 23.2, PI / 2); w.lootAt('jacket', -113.6, 0, 23.4, 0.6); w.lootAt('weaponbox', -116.6, 0, 22.7, 0);
  // name stone
  w.B(-112, 0, 41, -100, 1.9, 41.8, 'concrete'); K.sign('天ノ岬射場', -106, 1.05, 41, 'n', 8.6, 1.1, { bg: '#8f8d84', fg: '#23282b', off: 0.02 }); w.C(-118.6, 0, 40.4, 0.5, 2.6, 0.5, 'concrete'); w.C(-118.6, 0, 29.4, 0.5, 2.6, 0.5, 'concrete'); w._free = true; K.bar([-118.6, 1.1, 40.2], [-118.6, 4.8, 36.2], 0.12, '#b8b0a0'); w._free = false;
  for (const [x, z, q] of [[-110, 31.6, 1], [-110, 36.2, 1], [-104, 33.8, 1]]) if (w.props.has('barrier')) w.model('barrier', x, 0, z, PI / 2, () => w.C(x, 0, z, 0.45, 1.05, 3, 'concrete')); else w.C(x, 0, z, 0.45, 1.05, 3, 'concrete');
  w.vehicle(-98, 26.4, PI / 2, 'truck'); T.lampPost(-110.4, 40, 7);
}
function yards(w, K, T) {
  const C = (x, z, a, l, k, n = 1) => T.stack(x, z, a, l, n, k); C(-50, -6, 'z', 12.19, 0); C(-50, 14, 'z', 6.06, 2, 2); C(-52.8, 14.4, 'z', 6.06, 4); C(-64, -58, 'x', 12.19, 1, 2); C(-80, -60, 'x', 12.19, 3); C(-94, -56.6, 'x', 6.06, 5); w.container(-107.6, -30, 'z', 12.19, '#6a6d70', 0, true); w.lootAt('crate', -107.6, 0.06, -33.6, 0);
  C(26, -84, 'z', 6.06, 0); C(34, -90, 'x', 12.19, 4); C(68, -110, 'x', 12.19, 2); C(-20, 72, 'x', 12.19, 3); C(-20, 75, 'x', 6.06, 1); C(74, 70, 'z', 12.19, 5); C(-70, 104, 'x', 12.19, 2, 2); C(-86, 106, 'z', 6.06, 0);
  // a stage carrier and other traffic that stopped where it was
  w.vehicle(-49.4, 44, 0, 'van'); w.vehicle(-49.6, 50, 0, 'car'); w.vehicle(30, 40.6, PI / 2, 'car'); w.vehicle(60, 34.4, PI / 2, 'truck'); w.vehicle(20, -94, 0, 'van'); w.vehicle(102.6, -20, 0, 'truck'); w.vehicle(-42, 88, 0, 'apc');
  if (w.props.has('trailer')) w.model('trailer', 68, 0, -101, PI / 2, () => w.C(68, 0.4, -101, 12.4, 3.2, 2.5, 'metal'), { tint: '#8b918e' }); if (w.props.has('bus')) w.model('bus', 44, 0, 78, PI / 2, () => w.C(44, 0.3, 78, 11, 2.7, 2.5, 'metal'), { tint: '#8fa3a6' });
  // cover on the long open stretches: concrete blocks, pipe spools, cable drums
  const block = (x, z, q = 0, y = 0) => (w.props.has('barrier') ? w.model('barrier', x, y, z, q ? PI / 2 : 0, () => w.C(x, y, z, q ? 0.45 : 3, 1.05, q ? 3 : 0.45, 'concrete')) : w.C(x, y, z, q ? 0.45 : 3, 1.05, q ? 3 : 0.45, 'concrete'));
  for (const [x, z, q] of [[-20, 22, 0], [-16.6, 22, 0], [4, 24, 1], [22, 28, 0], [48, 26, 0], [70, 27, 0], [96, -8, 1], [96, -30, 1], [98, -58, 1], [-44, -92, 0], [14, -110, 0], [44, -112, 0], [90, -108, 0], [-60, 34, 1], [-80, 44, 0], [-20, 96, 1], [-10, 84, 0], [66, 84, 1], [72, 104, 0], [84, 96, 1], [-60, 112, 0], [-104, 70, 1], [-108, 0, 0], [-112, -60, 0], [-84, -80, 0]]) block(x, z, q);
  for (const [x, z, q] of [[30, -14.4, 1], [30, -29.6, 1], [70, -24, 1], [74, -4, 0], [34, 2, 0], [72, -30, 0], [40, -46, 1]]) block(x, z, q, 5);
  for (const [x, z] of [[-8, -46], [-2, 6], [8, 14], [-24, 6], [16, -72], [36, -76], [70, -76], [-70, 40]]) { if (w.props.has('pipestack')) w.solid('pipestack', x, 0, z, 0); else w.C(x, 0, z, 3, 1.1, 1.4, 'metal'); }
  for (const [x, z] of [[-6, -50], [40, -80], [66, 60], [-30, 100]]) { if (w.props.has('spool')) w.look('spool', () => w.C(x, 0, z, 1.5, 1.4, 1.5, 'wood'), (put) => put('spool', x, 0, z, w.hash(x, z) * 6)); else w.C(x, 0, z, 1.5, 1.4, 1.5, 'wood'); }
  for (const [x, z] of [[-14, -40], [-12.8, -40.4], [-13.4, -39], [36, 25.4], [37.2, 26], [72, 66], [-56, -56], [-55, -55]]) T.drum(x, z, ['#5a6a4a', '#6a4a2a', '#3a5a6a'][Math.floor(w.hash(x, z) * 3)]);
  for (const [x, z] of [[-48, 28], [-20, 28.6], [12, 28.6], [44, 28.6], [76, 28.6], [-48.4, -40], [-48.4, 66], [-48.4, 98], [98.4, -36], [98.4, -92], [40, -96.4], [-80, 28.6]]) T.lampPost(x, z, 8);
  for (const [x, z] of [[-20, -33.6], [-20, -10.6], [-54, -33.6], [-54, -10.6]]) T.lampPost(x, z, 8, 0, true);      // along the crawlerway: always lit
  w.lootAt('toolbox', -12.2, 0, -37.6, 0.5); w.lootAt('crate', -62.4, 0, -55.6, 0); w.lootAt('crate', 23.5, 0, -84, PI / 2); w.lootAt('jacket', 66, 0, 73, 0.3); w.lootAt('medcase', 76.4, 0, 68, PI / 2); w.lootAt('crate', -83.8, 0, 106, PI / 2); w.lootAt('toolbox', 34, 0, -92.2, PI); w.lootAt('jacket', -19, 0, 77.4, 0.2);
}
function perimeter(w, K, T) {
  const H = LN_HALF, wall = (a, b, c, d) => w.B(a, 0, b, c, 2.7, d, 'metal', { visible: false, noBullet: true });
  const run = (ax, f, a0, a1) => { if (ax === 'x') wall(a0, f - 0.05, a1, f + 0.05); else wall(f - 0.05, a0, f + 0.05, a1); if (w.props.on) K.mesh(ax, f, a0, a1, 2.5); else { for (let a = a0; a < a1; a += 4) K.bar(ax === 'x' ? [a, 0, f] : [f, 0, a], ax === 'x' ? [a, 2.6, f] : [f, 2.6, a], 0.08, '#6a6e70'); K.quad(...[[a0, 0.1], [a1, 0.1], [a1, 2.5], [a0, 2.5]].map(([a, y]) => (ax === 'x' ? [a, y, f] : [f, y, a])), '#4a4f52'); } };
  run('z', -H - 0.6, -H - 0.6, -72.6); run('z', -H - 0.6, -71.4, 28); wall(-H - 0.65, -72.6, -H - 0.55, -71.4); run('z', -H - 0.6, 40, H + 0.6); run('x', -H - 0.6, -H - 0.6, 78); run('x', -H - 0.6, 86, shoreX(-H) + 8); run('x', H + 0.6, -H - 0.6, -104.4); run('x', H + 0.6, -97.6, -46); wall(-104.4, H + 0.55, -97.6, H + 0.65); run('x', H + 0.6, -38, shoreX(H) + 8);
  // the tear in the west fence: the wire is cut along a post and rolled back on both sides
  w._free = true; for (const [z, q] of [[-72.6, -1], [-71.4, 1]]) { K.bar([-H - 0.6, 0, z], [-H - 0.6, 2.5, z], 0.07, '#6a6e70'); for (let i = 0; i < 7; i++) { const y = 0.12 + i * 0.27, k = 0.42 - Math.abs(i - 3) * 0.05; K.bar([-H - 0.6, y, z], [-H - 0.6 + k * 0.8, y + 0.05, z + q * k * 0.35], 0.012, '#7b8082'); K.bar([-H - 0.6 + k * 0.8, y + 0.05, z + q * k * 0.35], [-H - 0.6 + k * 0.5, y + 0.09, z + q * k * 0.9], 0.012, '#7b8082'); } } w._free = false;
  // the electric gate in the south-west: a sliding leaf on a rail, its motor and a lamp
  for (const x of [-104.4, -97.6]) w.C(x, 0, H + 0.6, 0.36, 2.9, 0.36, 'concrete'); w._free = true; for (const y of [0.18, 1.3, 2.4]) K.bar([-104.2, y, H + 0.42], [-97.8, y, H + 0.42], 0.09, '#a8892e'); for (let x = -104.1; x < -97.7; x += 0.32) K.bar([x, 0.18, H + 0.42], [x, 2.4, H + 0.42], 0.03, '#8d9291'); w._free = false; w.C(-96.6, 0, H - 0.1, 0.6, 1.1, 0.5, 'paint', { color: '#5a6468' }); K.sign('電動通用門', -101, 1.75, H + 0.36, 'n', 1.9, 0.5, { bg: '#7a5a14' });
  if (!w.props.on) return; let n = 0; const kinds = ['fir_a', 'fir_b', 'fir_c', 'fir_a'];      // wind-break of pines behind the fence
  for (let i = 0; i < 16; i++) { const a = w.hash(i, 7), b = w.hash(i, 13), s = i % 3, t = -150 + a * 290, o = H + 6 + b * b * 34, [x, z] = s === 0 ? [-o, t] : s === 1 ? [t, -o] : [t, o]; if (x > 100 || (s === 0 && Math.abs(z - 34) < 9) || (s === 1 && Math.abs(x - 82) < 7) || (s === 2 && Math.abs(x + 42) < 8)) continue; w.props.add(kinds[i % 4], x, launchHeight(x, z) - 0.15, z, a * 40, { s: 0.75 + b * 0.5 }); n++; }
  const free = (x, z) => !(isHard(x, z) || launchHeight(x, z) !== 0 || Math.abs(x) > 121 || Math.abs(z) > 121 || (z > 27.6 && z < 40.4) || (x > -49 && x < -35) || (x > 97 && x < 109) || (z < -95 && z > -107 && x > 8) || (w.rooms || []).some((r) => x > r.x0 - 2 && x < r.x1 + 2 && z > r.z0 - 2 && z < r.z1 + 2) || w.phys.near(x, z, 1.4).length);
  // thickets: a big bush with smaller ones pressed against it, dead ones at the rim; tall dry grass in drifts along fence, gutter and shore
  for (let i = 0; i < 34; i++) { const x = -118 + w.hash(i, 21) * 222, z = -118 + w.hash(i, 23) * 236, n = 2 + Math.floor(w.hash(i, 27) * 5); for (let k = 0; k < n; k++) { const a = w.hash(i, k, 29) * 6.28, d = k ? 0.7 + w.hash(i, k, 31) * 2.4 : 0, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (free(px, pz)) w.props.add(w.hash(i, k, 33) > 0.4 ? 'bush_a' : 'bush_b', px, -0.06, pz, a * 3, { s: k ? 0.4 + w.hash(i, k, 35) * 0.5 : 0.9 + w.hash(i, 25) * 0.55 }); } }
  // … and a belt of them where nobody mows: behind the beach, along the fence, round the foot of the mound; low scrub in front, the bush behind
  for (let i = 0; i < 74; i++) { const q = i % 5, t = w.hash(i, 61), [x, z] = q < 2 ? [106 - w.hash(i, 63) * 7, -118 + t * 168] : q === 2 ? [-119 + w.hash(i, 63) * 4, -116 + t * 232] : q === 3 ? [-116 + t * 210, w.hash(i, 65) > 0.5 ? 116 + w.hash(i, 63) * 4 : -120 + w.hash(i, 63) * 4] : [t > 0.5 ? 14 + (t - 0.5) * 150 : 6 - w.hash(i, 63) * 3, t > 0.5 ? 23.6 + w.hash(i, 63) * 3 : -8 + t * 60], n = 3 + Math.floor(w.hash(i, 67) * 4); for (let k = 0; k < n; k++) { const a = w.hash(i, k, 69) * 6.28, d = k * 0.8 + 0.2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d * 1.8; if (!free(px, pz)) continue; if (k === 0 && i % 2) w.props.add(w.hash(i, k, 71) > 0.55 ? 'bush_a' : 'bush_b', px, -0.10, pz, a * 3, { s: 0.34 + w.hash(i, k, 73) * 0.5 }); else for (let j = 0; j < 3; j++) (w.tufts ||= []).push([px + (w.hash(i, k, j) - 0.5) * 1.6, 0, pz + (w.hash(j, i, k) - 0.5) * 1.6, 0.8 + w.hash(i, k, 73) * 0.7]); } }
  // blown sand and rot over the edges of concrete and asphalt: no border on a coast stays a ruled line
  { const soft = (x, z) => !isHard(x, z), E = (x, z, dx, dz) => { const y = launchHeight(x, z) + 0.022; if (Math.abs(y - 0.022) > 0.01) return; const r = 0.4 + w.hash(x, z, 81) * 2.0, l = 1.6 + w.hash(z, x, 82) * 1.4, a = 0.45 + w.hash(x, z, 83) * 0.5, tx = -dz, tz = dx, c = w.hash(x, z, 84) > 0.35 ? '#7a705c' : '#4c4a36'; for (const [q, o, col] of [[a, -r, c], [a * 0.8, 1.1, '#3f3d2e']]) for (const e of [-1, 1]) T.film([[x, y, z], [x + tx * l * e, y, z + tz * l * e], [x + tx * l * 0.45 * e + dx * o * 0.8, y, z + tz * l * 0.45 * e + dz * o * 0.8], [x + dx * o, y, z + dz * o]], col, [q, 0, 0, 0]); };
    for (let z = -118; z < 118; z += 2) for (let x = -118; x < 110; x += 2) { const h = isHard(x + 1, z + 1); if (h !== isHard(x + 3, z + 1)) E(x + 2, z + 1, h ? 1 : -1, 0); if (h !== isHard(x + 1, z + 3)) E(x + 1, z + 2, 0, h ? 1 : -1); } void soft;
    for (const [ax, f, a0, a1, d] of [['x', 30, -118, 94, -1], ['x', 38, -118, -100, 1], ['x', 38, 34, 84, 1], ['z', -46, -82, 28, -1], ['z', -38, -82, -14, 1], ['z', -38, 66, 118, 1], ['z', -46, 92, 118, -1], ['z', 100, -96, 28, -1], ['z', 106, -96, 28, 1], ['x', -104, 14, 98, -1]]) for (let a = a0; a < a1; a += 1.7) { const [x, z] = ax === 'x' ? [a, f] : [f, a]; if (!isHard(x + (ax === 'x' ? 0 : d * 1.2), z + (ax === 'x' ? d * 1.2 : 0))) E(x, z, ax === 'x' ? 0 : d, ax === 'x' ? d : 0); } }
  const tuft = (x, z, s) => { if (free(x, z)) (w.tufts ||= []).push([x, launchHeight(x, z), z, s]); };
  for (let i = 0; i < 70; i++) { const s = i % 4, t = -118 + w.hash(i, 41) * 236, [x, z] = s === 0 ? [-120.5, t] : s === 1 ? [t, -120.5] : s === 2 ? [t, 120] : [-118 + w.hash(i, 45) * 222, -118 + w.hash(i, 47) * 236], n = 4 + Math.floor(w.hash(i, 43) * 8); for (let k = 0; k < n; k++) tuft(x + (w.hash(i, k, 49) - 0.5) * (s < 3 ? 2.4 : 3.4), z + (w.hash(i, k, 51) - 0.5) * (s < 3 ? 6 : 3.4), 0.5 + w.hash(i, k, 53) * 0.75); }
}
