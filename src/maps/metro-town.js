// ============================================================
// GREYZONE — 霧ヶ崎旧市街: street level (called from src/maps/metro.js buildMetro).
// Streets and pavements, station plaza, the landmark buildings, infill shop rows and alleys,
// row houses, the Inari shrine corner, the footbridge, the multi-storey car park, backdrop
// blocks, utility poles + wires and street clutter. Underground lives in metro.js.
// Door rule: doors meant for bots are 2 m wide and centred on x.5 / z.5 (the 1 m nav grid).
// ============================================================
import { townWork, townMarks } from './town-work.js';
import { pools } from './pools.js';
import { alleyWork, townLamps } from './near-yards.js';
import { lanterns } from './alley-dress.js';
import { townTrees } from './town-tree.js';
import { drifts } from './drifts.js';
import * as THREE from 'three';
import { mulberry32 } from '../noise.js';
import { Marks } from './marks.js';
import { townLights } from './town-models.js';
import { gutter, flush } from './harbor-work.js';
import { tavernRail } from './tavern-paper.js';
import { addLockedRoom } from '../doors.js';
import { FH, D, WIN, rectMinus, spans } from './metro-props.js';
import { M_HALF, UGR, RAMP, CRATER, COLLAPSE, metroHeight, inR } from './metro.js';

const PI = Math.PI, NC = { collide: false };
const PLASTER = ['#c9c2b0', '#b8b2a4', '#a9aaa0', '#c4b8a0', '#9fa39a', '#b5a894', '#d0cabc', '#a89c8a'];
const WOODS = ['#6a5644', '#5a4a3c', '#7a6650', '#4a4036', '#6f5a42'];

export function buildTown(w, K, rocks) {
  streets(w, K);
  plaza(w, K);
  buildings(w, K);
  carPark(w, K);
  infill(w, K);
  rowHouses(w, K);
  shrine(w, K);
  footbridge(w, K);
  perimeter(w, K);
  utilities(w, K);
  scatter(w, K, rocks);
  if (w.props.on) { townWork(w); alleyWork(w); townLamps(w); w.settle = () => { lanterns(w); townTrees(w); townMarks(w); pools(w).done(); drifts(w, { kind: 'silt', h: [0.015, 0.07], wd: [0.25, 0.9], gaps: 0.48, wind: [0.4, 0.5], tall: 0.7, ds: 1.1 }); }; }
}

/** Generic exterior clutter on an enterable building: downpipes, condensers, meters, streaks. */
function dress(K, d, sides = 'nsew', seed = 1) {
  const R = mulberry32(seed * 311 + 5), n = d.floors || 1, fh = d.fh || FH, h = n * fh;
  for (const side of sides) {
    const hz = side === 'n' || side === 's', a0 = hz ? d.x0 : d.z0, a1 = hz ? d.x1 : d.z1;
    const fx = { n: d.z0 - 0.15, s: d.z1 + 0.15, w: d.x0 - 0.15, e: d.x1 + 0.15 }[side];
    K.pipe(side, fx, a0 + 0.25, 0, h + (d.roof === 'gable' ? -0.1 : 0.9), '#6f6d64');
    for (let L = 1; L < n; L++) for (let a = a0 + 4; a < a1 - 1.5; a += 3.6) if (R() < 0.32) K.acUnit(side, fx, a, L * fh + 0.2, false);
    for (let a = a0 + 2; a < a1 - 2; a += 5 + R() * 4) { K.fd('g_rust', side, fx, a, h - 0.9, 0.9, 2.6); if (R() < 0.5) K.fd('g_moss', side, fx, a + 1, 0.3, 2.4, 0.6); }
  }
}

// ------------------------------------------------------------ streets: pavements, markings, grime
function streets(w, K) {
  const G = K.g, Rn = mulberry32(4242);
  const pave = (x0, z0, x1, z1, c = '#b4b0a4') => w.B(x0, 0, z0, x1, 0.1, z1, 'mpave', { color: c, uvs: 0.5 });
  const worn = { '#d4d2c6': '#a3a197', '#d8d6cc': '#a09e94', '#c8b040': '#93823c' };   // eleven years of traffic and weather
  const line = (x0, z0, x1, z1, c = '#d4d2c6') => w.B(x0, 0.004, z0, x1, 0.011, z1, 'mline', { collide: false, color: (w.props.on && worn[c]) || c });
  // avenue pavements (raised, solid) with kerb stones
  pave(-90, -10, -66, -8); pave(-56, -10, 90, -8); pave(-90, 8, 90, 10);
  for (const [a, b] of [[-90, -66], [-56, 90]]) w.B(a, 0, -8.16, b, 0.13, -8, 'mplaster', { collide: false, color: '#8a887e' });
  w.B(-90, 0, 8, 90, 0.13, 8.16, 'mplaster', { collide: false, color: '#8a887e' });
  // avenue markings: double centre line, lane dashes, crossings, stop lines
  const avGaps = [[CRATER.x0 - 2, CRATER.x1 + 2]], cross = [-0.5, 60.5]; if (w.props.on) avGaps.push([-6, 5], [55, 66]);      // the centre line ends at the stop lines
  for (const [a, b] of spans(-88, 88, avGaps)) { line(a, -0.24, b, -0.1, '#c8b040'); line(a, 0.1, b, 0.24, '#c8b040'); }
  for (let x = -88; x < 86; x += 7) for (const z of [-4, 4]) { if (x > CRATER.x0 - 5 && x < CRATER.x1 + 2) continue; if (z < 0 && x > COLLAPSE.x0 - 4 && x < COLLAPSE.x1 + 1) continue; if (Rn() < 0.12 || (w.props.on && cross.some((c) => x < c + 5.2 && x + 3.2 > c - 5.2))) continue; line(x, z - 0.08, x + 3.2, z + 0.08); }
  for (const cx of cross) { if (w.props.on) for (let z = -7.35; z < 7.2; z += 0.98) line(cx - 2, z, cx + 2, z + 0.47, '#d8d6cc'); else for (let i = -3; i <= 3; i++) line(cx + i * 1.0 - 0.28, -7.4, cx + i * 1.0 + 0.28, 7.4, '#d8d6cc'); line(cx - 5.2, -7.6, cx - 4.8, -0.4); line(cx + 4.8, 0.4, cx + 5.2, 7.6); }
  // side streets: gutters with gratings, edge lines, 止まれ
  const zSpans = { w: spans(-76, 60, [[-72, -66], [-10, 10], [50, 56]]), e: spans(-90, 60, [[-72, -66], [-10, 10], [50, 56]]) };
  for (const [xa, xb, key] of [[-54, -48, 'w'], [50, 56, 'e']]) for (const [a, b] of zSpans[key]) {
    for (const gx of [xa + 0.25, xb - 0.25]) { w.B(gx - 0.25, 0, a, gx + 0.25, 0.018, b, 'mplaster', { collide: false, color: '#9a978c', uvs: 0.5 }); for (let z = a + 3; z < b; z += 9) G.dec('g_grate', gx, 0.02, z, 'u', 0.44, 0.8, { rot: PI / 2 }); }
    line(xa + 0.75, a, xa + 0.87, b); line(xb - 0.87, a, xb - 0.75, b);
  }
  for (const [za, zb] of [[-72, -66], [50, 56]]) for (const [a, b] of spans(-90, 90, [[-54, -48], [50, 56]])) {
    for (const gz of [za + 0.25, zb - 0.25]) { w.B(a, 0, gz - 0.25, b, 0.018, gz + 0.25, 'mplaster', { collide: false, color: '#9a978c', uvs: 0.5 }); for (let x = a + 4; x < b; x += 11) G.dec('g_grate', x, 0.02, gz, 'u', 0.8, 0.4); }
    line(a, za + 0.75, b, za + 0.87); line(a, zb - 0.87, b, zb - 0.75);
  }
  for (const [x, z, rot] of [[-49.5, -13.5, PI], [-52.5, 13.5, 0], [54.5, -13.5, PI], [51.5, 13.5, 0], [-52.5, -62.5, 0], [51.5, -62.5, 0], [-49.5, 46.5, PI], [54.5, 46.5, PI]]) {
    G.dec('g_tomare', x, 0.004, z, 'u', 1.5, 3.0, { rot });
    const s = rot ? 1 : -1; line(x - 1.4, z + s * 2.1, x + 1.4, z + s * 2.45);
  }
  // manholes, cracks, stains, puddles on the carriageways
  for (const [x, z] of [[-20, 3], [14, -5], [66, 2], [-78, -3], [-51, -34], [-51, 28], [53, -44], [53, 34], [-22, -69], [30, -69], [-10, 53], [44, 53], [72, 53], [-70, 53]]) K.manhole(x, z);
  const roads = [[-90, -8, 90, 8], [-54, -76, -48, 60], [50, -90, 56, 60], [-90, -72, 90, -66], [-90, 50, 90, 56]];
  const holeish = (x, z) => [RAMP, CRATER, COLLAPSE, UGR.SA, UGR.SB, UGR.SD].some((r) => inR({ x0: r.x0 - 2.5, z0: r.z0 - 2.5, x1: r.x1 + 2.5, z1: r.z1 + 2.5 }, x, z));
  for (let i = 0; i < 90; i++) {
    const r = roads[i % roads.length], x = r[0] + 2 + Rn() * (r[2] - r[0] - 4), z = r[1] + 1.5 + Rn() * (r[3] - r[1] - 3);
    if (holeish(x, z)) continue;
    const k = Rn();
    if (k < 0.45) K.crack(x, z, 2.4 + Rn() * 2.4, 0, Rn() * 6); else if (k < 0.85) K.stain(x, z, 2 + Rn() * 3, 0, Rn() * 6); else K.litter(x, z, 1.4 + Rn(), 0, Rn() * 6);
  }
  for (let i = 0; i < 22; i++) {
    const r = roads[i % roads.length], x = r[0] + 2 + Rn() * (r[2] - r[0] - 4), edge = Rn() < 0.5, z = edge ? r[1] + 0.9 + Rn() * 0.8 : r[3] - 0.9 - Rn() * 0.8;
    if (holeish(x, z) || (i % roads.length > 0 && i % roads.length < 3)) continue;
    G.puddle(x, 0.006, z, 1.2 + Rn() * 1.6, 0.5 + Rn() * 0.5, i);
  }
  for (const [x, z, s] of [[-51.6, -22, 1.6], [-50, 34, 1.3], [53.8, -30, 1.5], [52, 22, 1.2], [-52, -58, 1.4]]) G.puddle(x, 0.006, z, s * 0.6, s, 3);
}

/** Subway entrance at street level: canopy on four posts with the station sign at both ends. */
function entrance(w, K, r, dir) {
  const zA = dir === 'n' ? r.z0 - 1.0 : r.z0 - 0.4, zB = dir === 'n' ? r.z1 + 0.4 : r.z1 + 1.0;
  for (const [x, z] of [[r.x0 - 0.4, zA + 0.5], [r.x1 + 0.4, zA + 0.5], [r.x0 - 0.4, zB - 0.5], [r.x1 + 0.4, zB - 0.5]]) w.C(x, 0, z, 0.2, 2.9, 0.2, 'paint', { color: '#3a4a50', noNav: true });
  w.B(r.x0 - 0.8, 2.9, zA, r.x1 + 0.8, 3.08, zB, 'paint', { color: '#31505c', surface: 'metal' });
  w.B(r.x0 - 0.86, 2.82, zA - 0.06, r.x1 + 0.86, 2.9, zB + 0.06, 'paint', { collide: false, color: '#22343c' });
  for (const [z, f] of [[zA, 'n'], [zB, 's']]) {
    const s = f === 'n' ? -1 : 1;
    w.B(r.x0 - 0.7, 3.08, z - s * 0.2, r.x1 + 0.7, 3.95, z, 'paint', { color: '#1e2a30', surface: 'metal' });
    K.g.dec('st_big', (r.x0 + r.x1) / 2, 3.52, z, f, Math.min(3.4, r.x1 - r.x0 + 1.0));
  }
  K.lamp((r.x0 + r.x1) / 2, 2.82, (zA + zB) / 2, true, 'off');
}

// ------------------------------------------------------------ station plaza (street, above the ticket hall)
function plaza(w, K) {
  const G = K.g;
  for (const q of rectMinus({ x0: -26, z0: -44, x1: 26, z1: -10 }, [UGR.SA])) w.B(q.x0, 0, q.z0, q.x1, 0.04, q.z1, 'mtile', { collide: false, uvs: 0.25 });
  for (const [a, b, c, d] of [[-26, -44, 26, -43.4], [-26, -10.6, 26, -10], [-26, -44, -25.4, -10], [25.4, -44, 26, -10]]) w.B(a, 0, b, c, 0.05, d, 'mpave', { collide: false, color: '#6f6c64', uvs: 0.5 });
  for (const x of [-13, 13]) w.B(x - 0.3, 0, -43.4, x + 0.3, 0.046, -10.6, 'mpave', { collide: false, color: '#77746c', uvs: 0.5 });
  entrance(w, K, UGR.SA, 'n'); entrance(w, K, UGR.SB, 's'); entrance(w, K, UGR.SD, 's');
  // planters (two with trees), benches
  for (const [x, z, tree] of [[-16, -30, 0], [16, -30, 0], [-16, -40, 1], [16, -40, 1], [-8, -14, 0], [8, -14, 0]]) {
    w.C(x, 0, z, 3.2, 0.7, 1.4, 'concrete'); w.C(x, 0.7, z, 3.0, 0.06, 1.2, 'paint', { color: '#3a3226', collide: false });
    if (tree) K.tree(x, z, 6.5, 'leaf', x); else if (w.props.has('bush_a') && w.props.has('bush_b')) for (const [d, n, k] of [[-0.86, 'bush_b', 0.60], [0.08, 'bush_a', 0.56], [0.95, 'bush_b', 0.50]]) w.props.add(n, x + d, 0.72, z, x * 1.7 + d * 5, { s: k * (0.9 + 0.3 * w.hash(x, d)), tint: '#a39a68' }); else for (let i = 0; i < 4; i++) G.inst('blob', x - 1.1 + i * 0.75, 0.95, z + (i % 2 ? 0.15 : -0.15), 0.9, 0.7 + (i % 3) * 0.15, 0.9, ['#3a5230', '#4a5a2a', '#34482c'][i % 3], i);
  }
  for (const [x, z] of [[-16, -28.4], [16, -28.4], [-8, -15.6], [8, -15.6]]) { w.C(x, 0, z, 2.2, 0.44, 0.5, 'wood', { noNav: true }); }
  // bus shelter + stop
  w.B(-23, 0, -12.95, -15, 0.5, -12.85, 'paint', { color: '#4a5560' }); G.glass(-23, 0.5, -12.92, -15, 2.5, -12.88); w.B(-23, 0.5, -12.93, -15, 2.5, -12.87, 'paint', { visible: false, surface: 'glass' });
  for (const x of [-23, -19, -15]) w.C(x, 0, -12.9, 0.12, 2.6, 0.12, 'paint', { color: '#4a5560', noNav: true });
  w.B(-23.3, 2.6, -14.6, -14.7, 2.74, -12.6, 'paint', { color: '#5a6a70', surface: 'metal' });
  w.C(-19, 0, -13.5, 5, 0.44, 0.45, 'wood', { noNav: true }); K.busStop(-13.6, -14.2, 'n'); G.dec('p_ad1', -21, 1.55, -12.95, 'n', 1.6);
  // tobacco kiosk + vending machines
  K.counter(18, -22, 22, -19, 0, '#7a3a2a'); w.B(17.8, 2.4, -22.2, 22.2, 2.58, -18.8, 'paint', { color: '#a84a3a', surface: 'metal' });
  for (const [x, z] of [[18, -22], [22, -22], [18, -19], [22, -19]]) w.C(x, 0, z, 0.12, 2.4, 0.12, 'metal', NC);
  w.B(18, 1.05, -22, 22, 2.4, -21.9, 'mshutter', { color: '#a09a88', surface: 'metal' }); K.fascia('f_tabako', 's', -18.8, 20, 2.14, 2.0);
  K.vending(21.45, -22.4, 'n', 'vm_tabako'); K.vending(18.7, -22.4, 'n', 'vm_red');
  w.lootAt('crate', 20, 0, -23.0, 0.2);
  // clock post, notice board, phone booth, post box, bike parking
  G.inst('cyl', -6, 0, -42, 0.22, 4.2, 0.22, '#3a4a50'); w.C(-6, 0, -42, 0.26, 4.2, 0.26, 'metal', { visible: false, noNav: true });
  w.C(-6, 4.2, -42, 0.9, 0.9, 0.3, 'paint', { color: '#2a3438', collide: false }); G.dec2('st_clock', -6, 4.65, -42, 'x', 0.76, 0.76, 0.3);
  for (const x of [5.2, 8.8]) w.C(x, 0, -24.6, 0.12, 2.4, 0.12, 'wood', { noNav: true });
  w.B(5.2, 0.9, -24.66, 8.8, 2.3, -24.54, 'wood'); w.B(5.0, 2.3, -24.8, 9.0, 2.42, -24.4, 'paint', { collide: false, color: '#3a3a36' });
  G.dec('p_evac', 6.0, 1.6, -24.54, 's', 0.9); G.dec('p_matsuri', 7.1, 1.6, -24.54, 's', 0.9); G.dec('st_notice', 8.2, 1.6, -24.54, 's', 0.9); G.dec('p_nobike', 6.4, 1.6, -24.66, 'n', 0.7); G.dec('p_fire', 8.1, 1.6, -24.66, 'n', 0.4);
  K.phoneBooth(23.2, -41.2); K.mailbox(-27.6, -27.4);
  K.bikes(24.3, -32.5, 8, 'z', 3); G.dec('g_bike', 22.9, 0.045, -32.5, 'u', 2.6, undefined, { rot: PI / 2 });
  K.roadSign('p_nobike', -24.6, -11.6, 's', 1.6, 0.5);
  // evacuation desk under a tarp (left behind when the district was sealed)
  for (const [x, z] of [[-16, -24], [-10, -24], [-16, -20.4], [-10, -20.4]]) { G.inst('cyl', x, 0, z, 0.09, 2.5, 0.09, '#b8b8b0'); w.C(x, 0, z, 0.12, 2.5, 0.12, 'metal', { visible: false, noNav: true }); }
  w.B(-16.3, 2.5, -24.3, -9.7, 2.56, -20.1, 'tarp'); w.B(-16.3, 2.3, -24.3, -9.7, 2.5, -24.24, 'tarp', NC); w.B(-16.3, 2.3, -20.16, -9.7, 2.5, -20.1, 'tarp', NC);
  K.table(-13, 0, -22.9, 3.4, 0.8); K.table(-14.6, 0, -21.1, 1.6, 0.7); w.lootAt('medcase', -12.2, 0.72, -22.9, 0.3); w.lootAt('jacket', -14.6, 0.72, -21.1, 0.9);
  K.cardboard(-10.6, -21.2, 0, 4); K.aboard('p_evac', -11.5, -19.4, 'x'); K.litter(-13, -19, 2.2); K.litter(4, -18, 2);
  // station pylon sign on the avenue side
  G.inst('cyl', -3.5, 0, -11.2, 0.2, 5.2, 0.2, '#3a4a50'); w.C(-3.5, 0, -11.2, 0.24, 5.2, 0.24, 'metal', { visible: false, noNav: true });
  w.C(-3.5, 4.2, -11.2, 1.1, 1.1, 0.24, 'paint', { collide: false, color: '#1e2a30' }); G.dec2('st_big', -3.5, 4.75, -11.2, 'x', 1.0, 0.25, 0.24);
  G.inst('cyl', -3.5, 4.28, -11.07, 0.62, 0.02, 0.62, '#2a8a6a', 0, PI / 2); G.inst('cyl', -3.5, 4.28, -11.33, 0.62, 0.02, 0.62, '#2a8a6a', 0, -PI / 2);

  // police box (over the staff rooms)
  K.building({
    x0: -41, z0: -25, x1: -31, z1: -16, floors: 1, mat: 'mplaster', color: '#d6d4ca', trim: '#2a3a5a', doors: [{ side: 'e', at: -20.5, w: 2.0 }],
    wins: { n: false, w: false, s: [WIN(-36, 2.4, 0.9, 2.2)], e: [WIN(-23.4, 1.4, 0.9, 2.2)] }, roofProps: false, lit: [0],
    inside: () => {
      K.desk(-36, 0, -21.6, true); w.lootAt('weaponbox', -40.2, 0, -18.0, PI / 2); w.lootAt('filing', -37.0, 0, -24.4); w.lootAt('jacket', -33, 0, -17.2, 0.6);
      K.lockers(-40.4, 0, -24.3, 3, true, '#3a4a5a'); K.fd('p_evac', 'e', -40.85, -21, 1.6, 0.8); K.fd('st_route', 's', -24.85, -34, 1.7, 1.8);
    },
  });
  K.fascia('f_koban', 'e', -30.85, -20.5, 2.86, 3.0); K.awning('e', -30.85, -22.2, -18.8, 2.36, 1.0, '#2a3a5a');
  G.inst('cyl', -30.5, 3.5, -20.5, 0.34, 0.3, 0.34, '#c8201c'); w.B(-30.9, 3.4, -20.56, -30.45, 3.48, -20.44, 'metal', NC);
  K.fd('p_evac', 'e', -30.85, -17.4, 1.5, 0.7); K.bikes(-29.6, -23.9, 2, 'z', 9); K.fd('p_hinan', 's', -15.85, -38, 2.4, 1.6);
  dress(K, { x0: -41, z0: -25, x1: -31, z1: -16, floors: 1 }, 'nsw', 3);
  // convenience store
  K.building({
    x0: -46, z0: -42, x1: -30, z1: -30, floors: 1, fh: 3.6, mat: 'mplaster', color: '#dcd8cc', trim: '#1a6a3a', doors: [{ side: 'e', at: -36.5, w: 2.2 }, { side: 's', at: -34.5, w: 2.0 }],
    wins: { e: [WIN(-32.4, 2.6, 0.4, 2.6), WIN(-40, 2.8, 0.4, 2.6)], n: false, w: false, s: [WIN(-41, 3.0, 0.4, 2.6)] }, lit: [0], flk: 0,
    inside: () => {
      for (const z of [-39.5, -36.5, -33.5]) K.shelf(-44.5, z, 6.6, 0, 1.6, 0.8);
      K.counter(-34, -41.4, -31, -40.4, 0, '#6a6e72'); w.B(-45.8, 0, -41.8, -45.1, 2.0, -31, 'paint', { color: '#c8ccd0' }); for (let z = -41; z < -31.5; z += 1.5) G.glass(-45.1, 0.3, z, -45.06, 1.9, z + 1.3);
      w.lootAt('crate', -45.0, 0, -30.6); w.lootAt('medcase', -32.0, 1.0, -40.9); w.lootAt('computer', -33.2, 1.0, -40.9);
      K.litter(-38, -34.8, 2.2); K.litter(-34, -38, 1.8); K.stain(-40, -38, 2);
    },
  });
  K.fascia('f_conbini', 'e', -29.85, -36, 3.12, 7.6); K.fascia('f_conbini', 's', -29.85, -38.4, 3.12, 6.4);
  K.vending(-43.0, -29.45, 's', 'vm_red'); K.vending(-44.1, -29.45, 's', 'vm_blue'); K.bin(-29.5, -34.6, '#4a5a6a'); K.aboard('p_onigiri', -28.9, -39, 'z');
  K.acUnit('n', -42.15, -40, 0.05, true); K.acUnit('n', -42.15, -38.8, 0.05, true); K.trash(-44, -42.9, 5, 2);
  dress(K, { x0: -46, z0: -42, x1: -30, z1: -30, floors: 1, fh: 3.6 }, 'nw', 4);
}

// ------------------------------------------------------------ landmark buildings
function buildings(w, K) {
  const G = K.g;
  // ---- N1 mixed-use block (3F + roof)
  const N1 = {
    x0: -46, z0: -62, x1: -30, z1: -46, floors: 3, mat: 'mplaster', color: '#b8b2a4', doors: [{ side: 's', at: -38.5, w: 2.0 }, { side: 'e', at: -54.5, w: 2.0 }], stairs: { sx: -45.85, sz: -48.0, toRoof: true },
    balconies: [{ side: 'e', L: 1, a0: -61, a1: -57, doors: [-59], laundry: true }, { side: 'e', L: 2, a0: -61, a1: -57, doors: [-59] }],
    inside: (L, y) => {
      w.wall('z', -38, -61.85, -52.6, y, FH - 0.3, 0.2, 'mplaster', [D(-57, 1.6)], { color: '#9a958a' });
      if (L === 0) { K.counter(-36, -61.4, -31, -60.4, 0); w.lootAt('jacket', -33, 1.0, -61, 0.5); w.lootAt('crate', -31.2, 0, -50.0, 0.3); w.lootAt('filing', -37.6, 0, -61.3); K.fd('f_fudo', 's', -61.85, -33.5, 2.2, 3.0); K.shelf(-45.6, -61.4, 5, 0, 1.8, 0.5); }
      if (L === 1) { K.desk(-34, y, -56.4); K.desk(-34, y, -50); w.lootAt('computer', -34.5, y + 0.75, -56.5); w.lootAt('filing', -30.8, y, -61.3, -PI / 2); w.lootAt('jacket', -42, y, -58, 1.4); K.sofa(-41.5, y, -55.5, false, '#4a4a3a'); }
      if (L === 2) { K.desk(-34, y, -54, true); w.lootAt('safe', -31.0, y, -61.2, -PI / 2); w.lootAt('filing', -37.6, y, -61.3); w.lootAt('computer', -33.8, y + 0.75, -53.4, -PI / 2); w.lootAt('jacket', -42.5, y, -60.5, 0.2); K.bed(-43, y, -56, false); }
    },
  };
  K.building(N1); dress(K, N1, 'nsw', 5);
  K.fascia('f_fudo', 's', -45.85, -41.5, 2.9, 3.4); K.fascia('f_mahjong', 's', -45.85, -34, 6.3, 2.8); K.sideSign('v_karaoke', 'e', -29.85, -47.2, 6.2, 0.62); K.sideSign('v_mahjong', 'e', -29.85, -51, 4.4, 0.55);
  K.awning('s', -45.85, -40, -37, 2.45, 0.9, '#5a5a58'); K.bikes(-33.2, -45.2, 4, 'x', 11); K.trash(-44.6, -45.2, 4, 5);

  // ---- N2 row shops (2F, tiled gable roofs): pawn shop (locked vault) + diner
  const PAWN = {
    x0: -24, z0: -62, x1: 0, z1: -48, floors: 2, mat: 'msiding', color: '#6a5644', trim: '#3a3028', roof: 'gable', ridge: 'x', shut: 0.5,
    doors: [{ side: 's', at: -13.5, w: 2.6 }, { side: 's', at: -6.5, w: 2.0 }, { side: 'n', at: -8.5, w: 2.0 }],
    wins: { s: [WIN(-20, 3, 0.6, 2.3), WIN(-10, 1.8, 0.6, 2.3)], n: [], w: false, e: false }, stairs: { sx: -2.95, sz: -49.8 },
    inside: (L, y) => {
      if (L === 0) {
        K.counter(-22, -52.6, -16, -51.8, 0, '#5a4a3a'); K.shelf(-23.5, -49, 6, 0, 1.8, 0.6, '#6a5a48');
        for (const [a, b] of [[-21.8, -20.72], [-19.92, -19], [-18.8, -17.5], [-17.3, -16]]) G.glass(a, 1.05, -52.5, b, 1.45, -51.9);   // a gap for the jacket on the counter
        w.lootAt('jacket', -18, 1.0, -52.2, 0.3); w.lootAt('filing', -13.0, 0, -55.4, PI); w.lootAt('crate', -11.4, 0, -61.0);
        K.fd('f_pawn', 'n', -55.9, -19, 2.75, 2.6);
      }
      if (L === 1) { K.tatami(-23.6, -61.6, -4, -50.4, y); K.table(-18, y, -56, 1.3, 0.9, 0.36); K.bed(-21, y, -52, true, '#b8b09a'); w.C(-12, y, -61.2, 1.8, 1.5, 0.6, 'wood'); w.lootAt('jacket', -18, y + 0.36, -56, 0.9); w.lootAt('crate', -23.0, y, -61.0); w.lootAt('medcase', -8.0, y, -61.2); }
    },
  };
  K.building(PAWN); dress(K, PAWN, 'n', 6);
  addLockedRoom(w, {
    id: 'met_pawn', name: '質屋 金庫室', key: 'key_met_pawn',
    x0: -24, z0: -62, x1: -14, z1: -56, y0: 0, h: FH - 0.3, t: 0.2, walls: 'se', roof: false, floor: false, mat: 'brick',
    door: { side: 's', at: -19, w: 1.1, h: 2.1, color: '#5a5048' },
    loot: [
      { type: 'safe', table: 'lk_met_safe1', x: -23.2, z: -61.2, rot: PI / 2 }, { type: 'safe', x: -21.8, z: -61.3 },
      { type: 'weaponbox', table: 'lk_weapons', x: -16.0, z: -61.3 }, { type: 'filing', x: -14.6, z: -59.0, rot: -PI / 2 },
      { type: 'crate', table: 'lk_cache', x: -23.4, z: -57.4, rot: PI / 2 },
    ],
    props: () => { K.shelf(-20.6, -61.4, 3.6, 0, 1.8, 0.5, '#4a4642'); },
  });
  K.fascia('f_pawn', 's', -47.85, -16, 2.95, 4.2); K.sideSign('v_pawn', 's', -47.85, -23.4, 4.6, 0.6); K.awning('s', -47.85, -23.4, -11.6, 2.5, 1.0, '#1d2c4a');
  K.noren('n_sake', 's', -47.85, -6.5, 2.2, 1.7); K.fd('g_teikyu', 's', -47.85, -10, 1.75, 0.5, 0.38); K.pots(-21, -47.2, 4, 'x', 2); K.meter('s', -47.85, -3.8);
  const DINER = {
    x0: 0.3, z0: -62, x1: 24, z1: -48, floors: 2, mat: 'mplaster', color: '#cfc4ac', trim: '#5a2a1a', roof: 'gable', ridge: 'x', shut: 0.4,
    doors: [{ side: 's', at: 8.5, w: 2.2 }, { side: 'e', at: -52.5, w: 2.0 }], wins: { s: [WIN(14, 3.2, 0.8, 2.3), WIN(20, 3.2, 0.8, 2.3)], w: false },
    stairs: { sx: 0.45, sz: -49.8 }, lit: [0], flk: 0,
    inside: (L, y) => {
      if (L === 0) {
        K.counter(10, -58, 21, -57, 0, '#7a6a52'); for (let x = 11; x <= 20; x += 1.5) K.stool(x, 0, -56.3);
        for (const [x, z] of [[8, -53], [13, -53], [18, -53]]) { K.table(x, 0, z, 1.6, 1.0); K.stool(x - 0.5, 0, z + 0.85, '#3a3a3a'); K.stool(x + 0.5, 0, z - 0.85, '#3a3a3a'); }
        w.B(10, 0, -61.7, 22, 0.9, -61, 'metal'); w.B(10, 1.5, -61.8, 22, 1.56, -61.3, 'metal', NC);
        w.lootAt('crate', 22.8, 0, -60.2); w.lootAt('jacket', 13, 0.74, -53, 2.2); w.lootAt('toolbox', 11.0, 0.9, -61.3);
        K.fd('p_beer', 'e', 0.45, -56, 1.6, 0.8); K.fd('p_matsuri', 'e', 0.45, -58, 1.6, 0.8);
      }
      if (L === 1) { w.wall('x', -55, 4, 23.85, y, FH - 0.3, 0.2, 'mplaster', [D(12.5, 2.0)], { color: '#a89c88' }); K.tatami(4.2, -61.6, 23.6, -55.2, y); K.table(14, y, -58.5, 1.4, 0.9, 0.36); w.lootAt('jacket', 18, y, -59, 0.4); w.lootAt('filing', 23.3, y, -50.5, -PI / 2); w.lootAt('medcase', 6.0, y, -61.2); }
    },
  };
  K.building(DINER); dress(K, DINER, 'ne', 7);
  K.fascia('f_diner', 's', -47.85, 8.5, 2.95, 4.2); K.awning('s', -47.85, 5.6, 22.6, 2.5, 1.1, '#7a3a2a'); K.lantern(6.6, 2.05, -47.3, 0.34, true, 0.24); K.lantern(10.4, 2.05, -47.3, 0.34, false, 0.24);
  K.aboard('p_beer', 11.6, -46.6, 'x'); K.crates(22.6, -47.3, 3, 2); K.crates(23.2, -47.3, 2, 3); K.sideSign('v_sake', 's', -47.85, 23.2, 4.6, 0.55);

  // ---- N3 hotel (4F + roof) with the basement stair to the station link corridor
  const HOTEL = {
    x0: 30, z0: -48, x1: 46, z1: -24, floors: 4, mat: 'brick', trim: '#4a3a30', groundHoles: [UGR.SH],
    doors: [{ side: 'w', at: -36.5, w: 2.6 }, { side: 's', at: 40.5, w: 2.0 }, { side: 'e', at: -42.5, w: 2.0 }],
    stairs: { sx: 43.05, sz: -26.8, toRoof: true }, lit: [0], lampDx: 2, lampDz: -5, shut: 0.35,
    balconies: [{ side: 'w', L: 1, a0: -46, a1: -40, doors: [-43] }, { side: 'w', L: 2, a0: -46, a1: -40, doors: [-43] }, { side: 's', L: 2, a0: 32, a1: 38, doors: [35] }],
    roofKit: (y) => {
      w.B(30.5, y + 1.0, -46.5, 30.75, y + 3.5, -37.5, 'paint', { color: '#2a1a1c', surface: 'metal' });      // roof billboard towards the plaza
      for (const z of [-46, -42, -38]) w.B(30.75, y, z - 0.05, 31.9, y + 0.1, z + 0.05, 'metal', NC);
      K.fd('f_hotel', 'w', 30.5, -42, y + 2.25, 8.4, 1.9); K.roofSet(40, -46, 44.5, -40, y, 21, null);
    },
    inside: (L, y) => {
      if (L === 0) {
        K.counter(32, -46.2, 38, -45.2, 0, '#5a3a2a'); w.B(31.6, 0, -47.8, 38.4, 2.2, -47.5, 'wood'); if (w.props.has('keyrack')) { for (const x of [33.6, 35.0]) w.props.add('keyrack', x, 1.02, -47.39, 0); w.props.add('frontset', 36.75, 1.05, -45.72, 0.04); w.props.add('frontset', 32.9, 1.05, -45.72, 0, { s: [0.7, 1, 1] }); w.solid('chair', 34.2, 0.012, -46.75, 0, {}, true); } K.fd('f_hotel', 's', -47.5, 35, 2.5, 3.2);
        K.sofa(40.2, 0, -40.2, true); K.sofa(38.2, 0, -31, false); K.table(40.2, 0, -38.9, 1.2, 0.6, 0.4);
        w.lootAt('computer', 35, 1.0, -45.7, PI); w.lootAt('filing', 30.8, 0, -47.0, PI / 2); w.lootAt('jacket', 40.2, 0.42, -40.2, 0.3);
        K.fd('st_exC', 'e', 30.15, -31, 2.5, 2.2); K.fd('p_evac', 'w', 45.85, -38, 1.6, 0.8); K.pots(44.6, -45.6, 2, 'z', 4);
        return;
      }
      if (L === 3) {
        // 4F north half = 特別室 (locked, top-tier keycard of this map): one big suite behind a card door
        addLockedRoom(w, {
          id: 'met_suite', name: '特別室', key: 'kc_met_suite',
          x0: 30.2, z0: -48, x1: 45.8, z1: -38, y0: y, h: FH - 0.3, t: 0.2, walls: 's', roof: false, floor: false, mat: 'mplaster',
          door: { side: 's', at: 39.5, w: 1.2, h: 2.2, color: '#4a3020' },
          loot: [
            { type: 'safe', table: 'lk_vault', x: 45.1, z: -39.4, rot: -PI / 2 }, { type: 'safe', table: 'lk_vault', x: 45.1, z: -47.1, rot: -PI / 2 },
            { type: 'military', table: 'lk_military', x: 37.6, z: -47.3 }, { type: 'weaponbox', table: 'lk_weapons', x: 41.0, z: -47.4 },
            { type: 'computer', table: 'lk_server', x: 30.9, y: y + 0.75, z: -41.4, rot: PI / 2 }, { type: 'filing', table: 'lk_server', x: 30.8, z: -39.2, rot: PI / 2 },
            { type: 'medcase', x: 43.2, z: -47.3 }, { type: 'jacket', x: 35.4, z: -43.4, rot: 0.4 },
          ],
          props: () => {
            w.B(30.2, y + 0.03, -47.8, 45.8, y + 0.045, -38.1, 'mcarpet', { collide: false });   // carpet (clear of the boards under it: at their height it shimmered)
            K.bed(33, y, -45.9, true, '#e8e0d0'); w.C(35.3, y, -47.3, 0.6, 0.55, 0.5, 'wood', { noNav: true }); w.C(44.9, y, -43, 0.6, 1.9, 1.6, 'wood');
            K.desk(30.9, y, -41.4, true); K.sofa(38.4, y, -43.6, true, '#3a2a40'); K.table(38.4, y, -42.3, 1.2, 0.6, 0.4);
            K.lamp(38, (L + 1) * FH - 0.3, -43, false, 'on');
          },
        });
        K.fd('f_hotel', 's', -37.9, 35, y + 2.0, 2.4);
        return;
      }
      w.wall('x', -38, 30.15, 42.6, y, FH - 0.3, 0.2, 'mplaster', [D(33, 1.3), D(39.5, 1.3)], { color: '#b8a888' });
      w.wall('z', 36, -47.85, -38, y, FH - 0.3, 0.2, 'mplaster', [], { color: '#b8a888' });
      K.bed(33, y, -45.9, true); K.bed(40.5, y, -45.9, true); w.C(35.3, y, -47.3, 0.6, 0.55, 0.5, 'wood', { noNav: true }); w.C(44.9, y, -43, 0.6, 1.9, 1.6, 'wood');
      const lt = [['jacket', 33, -42.4], ['crate', 44.6, -46.8], ['filing', 30.8, -39.2], ['medcase', 38.8, -47.2]];
      const [t1, ax, az] = lt[L % 4];
      w.lootAt(t1, ax, y, az, 0.4);
      if (L === 2) w.lootAt('weaponbox', 41.0, y, -36.5, 0.2);
    },
  };
  K.building(HOTEL); dress(K, HOTEL, 'ne', 8);
  K.fascia('f_hotel', 'w', 29.85, -36.5, 3.05, 4.2); K.awning('w', 29.85, -38.4, -34.6, 2.5, 1.6, '#3a1418'); K.sideSign('v_hotel', 'w', 29.85, -25.2, 8.6, 0.9);
  for (const z of [-38.3, -34.7]) { G.inst('cyl', 28.35, 0, z, 0.1, 2.5, 0.1, '#b08a3a'); w.C(28.35, 0, z, 0.12, 2.5, 0.12, 'metal', { visible: false, noNav: true }); }
  K.pots(29.2, -39.4, 2, 'z', 5); K.pots(29.2, -33.2, 2, 'z', 6);

  // ---- E1 maintenance office (2F) with the service stair down to the substation
  const MAINT = {
    x0: 62, z0: -34, x1: 86, z1: -14, floors: 2, mat: 'mplaster', color: '#a6aaa0', trim: '#3a4a40',
    doors: [{ side: 'w', at: -26.5, w: 2.0 }, { side: 's', at: 72, w: 3.4, h: 3.0 }, { side: 'n', at: 70.5, w: 2.0 }],
    stairs: { sx: 62.15, sz: -16.3 }, groundHoles: [UGR.SC], lit: [0], flk: 0, lampDx: -4,
    inside: (L, y) => {
      if (L === 0) {
        w.C(72, 0, -24.6, 5, 0.9, 2.0, 'metal'); w.lootAt('toolbox', 70.5, 0.9, -24.6); w.lootAt('toolbox', 85.4, 0, -32.6, -PI / 2);
        K.shelf(74, -33.4, 8, 0, 2.2, 0.8, '#3a4a5a'); w.lootAt('crate', 84.6, 0, -30.2); w.lootAt('jacket', 84.6, 0, -16.0, 0.4);
        for (let x = 77.4; x < 82.6; x += 0.7) w.B(x, 0.012, -28.9, x + 0.35, 0.02, -28.3, 'paint', { collide: false, color: '#c8a020' });   // stripes at the stair head
        K.fd('st_sub', 'w', 85.85, -24, 2.3, 1.6); K.fd('p_danger', 'n', -14.15, 80, 1.8, 1.2); K.drum(66.2, -33, 0, '#6a5a2a'); K.drum(67.1, -32.8, 0, '#2a4a6a');
        for (let i = 0; i < 3; i++) G.inst('cyl', 66.4 + i * 0.5, 0.25 + (i === 1 ? 0.42 : 0), -19.4, 0.44, 5, 0.44, '#4a4640', PI / 2, PI / 2);   // spare rails / pipes
        w.B(66.4, 0, -19.63, 72.4, 0.48, -19.17, 'metal', { visible: false, noNav: true }); w.B(66.9, 0.45, -19.6, 71.9, 0.88, -19.2, 'metal', { visible: false, noNav: true });
      }
      if (L === 1) {
        K.desk(68, y, -30); K.desk(68, y, -24.5); K.desk(80, y, -26, true); K.lockers(84.2, y, -14.42, 3, true, undefined, true);
        w.lootAt('computer', 67.6, y + 0.75, -30.1); w.lootAt('filing', 73.4, y, -33.4); w.lootAt('jacket', 66.4, y, -27.2, 0.6);
        K.fd('st_route', 's', -33.85, 80, y + 1.8, 3.0);
        // east half = 保線指令室 (locked, mid-tier keycard of this map): its west wall + card door come from addLockedRoom
        addLockedRoom(w, {
          id: 'met_ops', name: '保線指令室', key: 'kc_met_ops',
          x0: 74, z0: -34, x1: 86, z1: -14, y0: y, h: FH - 0.3, t: 0.2, walls: 'w', roof: false, floor: false, mat: 'mplaster',
          door: { side: 'w', at: -24.5, w: 1.2, h: 2.2, color: '#5a4a30' },
          loot: [
            { type: 'safe', table: 'lk_met_safe2', x: 85.3, z: -20.0, rot: -PI / 2 }, { type: 'safe', x: 85.3, z: -21.3, rot: -PI / 2 },
            { type: 'computer', table: 'lk_server', x: 80.0, y: y + 0.75, z: -26.4, rot: PI / 2 }, { type: 'filing', table: 'lk_server', x: 85.4, z: -33.2, rot: -PI / 2 },
            { type: 'filing', x: 74.6, z: -33.4 }, { type: 'military', table: 'lk_military', x: 77.4, z: -14.7, rot: PI },
            { type: 'weaponbox', table: 'lk_weapons', x: 85.3, z: -28.4, rot: PI / 2 }, { type: 'crate', table: 'lk_cache', x: 74.6, z: -17.4, rot: PI / 2 },
            { type: 'jacket', x: 80, y: y + 0.75, z: -25.4, rot: 0.6 },
          ],
          props: () => {
            w.B(77, y, -33.75, 83, y + 0.9, -32.9, 'paint', { color: '#3a3f44' });   // dispatcher's console under the track diagram
            for (let i = 0; i < 8; i++) w.B(77.3 + i * 0.7, y + 0.9, -33.5, 77.6 + i * 0.7, y + 0.96, -33.2, i % 3 ? 'mlampRed' : 'mlampOn', { collide: false });
            K.lamp(80, y + FH - 0.3, -22, false, 'on');
          },
        });
      }
    },
  };
  K.building(MAINT); dress(K, MAINT, 'nse', 9);
  K.fascia('f_maint', 'w', 61.85, -22, 4.6, 4.4); K.fascia('f_maint', 's', -13.85, 80, 2.9, 4.0);
  w.B(70.3, 3.0, -13.85, 73.7, 3.3, -13.6, 'paint', { collide: false, color: '#3a4a40' });

  // ---- NW temple + cemetery
  const TEMPLE = {
    x0: -84, z0: -62, x1: -70, z1: -50, floors: 1, fh: 4.2, mat: 'msiding', color: '#6a4e38', trim: '#2a2019', roof: 'gable', ridge: 'x', rise: 3.2, roofColor: '#5a6064',
    doors: [{ side: 's', at: -77, w: 3.0, h: 2.6 }], wins: { n: false, e: false, w: false, s: [] },
    inside: () => {
      w.C(-77, 0, -60, 4, 1.0, 1.4, 'wood'); w.C(-77, 1.0, -60.2, 1.4, 1.5, 0.9, 'paint', { color: '#a8863a' }); w.C(-77, 2.5, -60.2, 0.7, 0.6, 0.6, 'paint', { collide: false, color: '#b8963a' });
      for (const x of [-79.2, -74.8]) { G.inst('cyl', x, 0, -59.8, 0.16, 1.9, 0.16, '#b8963a'); }
      w.lootAt('jacket', -78.6, 1.0, -59.7, 0.1); w.lootAt('crate', -83.2, 0, -51.0); w.lootAt('safe', -71.0, 0, -61.2, -PI / 2);
      K.tatami(-83.6, -58.4, -70.4, -50.6, 0);
    },
  };
  K.building(TEMPLE);
  w.B(-86.4, 4.2, -64.2, -67.6, 4.42, -47.6, 'paint', { color: '#3c3e3c', surface: 'wood' });   // wide lower eaves
  for (const [x, z] of [[-85.6, -48.4], [-68.4, -48.4], [-80, -48.4], [-74, -48.4]]) { G.inst('cyl', x, 0, z, 0.34, 4.2, 0.34, '#5a3a2a'); w.C(x, 0, z, 0.36, 4.2, 0.36, 'wood', { visible: false, noNav: true }); }
  w.B(-80.5, 0, -49.85, -73.5, 0.2, -48.2, 'concrete'); w.C(-79.6, 0.2, -49.0, 1.3, 0.62, 0.7, 'wood'); K.fascia('f_temple', 's', -49.85, -77, 3.2, 2.0);
  K.stoneLantern(-80.6, -46.9); K.stoneLantern(-73.4, -46.9);
  G.inst('cyl', -69.2, 0, -47.6, 1.0, 0.9, 1.0, '#4a4a46'); w.C(-69.2, 0, -47.6, 0.95, 0.9, 0.95, 'metal', { visible: false, noNav: true });   // incense urn
  K.tree(-87, -66, 9, 'pine', 1); K.tree(-66.5, -63.5, 8, 'pine', 2); K.tree(-64, -47.5, 7, 'pine', 3);
  // cemetery: family graves on plinths, wooden sotoba, stone wall with the temple gate
  {
    const R = mulberry32(88);
    for (let x = -86; x <= -62; x += 2.6) for (let z = -44; z <= -32; z += 3) {
      if ((Math.round(x * 10) * 7 + z) % 5 === 0) continue;
      if (x < -84.5 && z > -40 && z < -32.5) continue;   // keep the west gap (exfil) clear
      const hh = 1.0 + R() * 0.5;
      w.look('grave', () => {
      w.C(x, 0, z, 0.9, 0.16, 0.7, 'concrete', NC); w.C(x, 0.16, z, 0.66, 0.2, 0.5, 'concrete', NC);
      w.C(x, 0, z, 0.44, hh + 0.36, 0.34, 'concrete', { noNav: true });
      }, (put) => put('grave', x, -0.01, z, (w.hash(x, z, 1) - 0.5) * 0.06, { s: [1, (hh + 0.36) / 1.5, 1], rz: (w.hash(x, z, 2) - 0.5) * 0.05, rx: (w.hash(x, z, 3) - 0.5) * 0.05 }));
      if (R() < 0.45) for (let i = 0; i < 2 + Math.floor(R() * 2); i++) w.B(x - 0.4 + i * 0.14, 0, z - 0.42, x - 0.32 + i * 0.14, 1.7 + R() * 0.5, z - 0.4, 'wood', NC);
      if (R() < 0.3) G.inst('blob', x + 0.34, 0.3, z + 0.3, 0.3, 0.3, 0.3, R() < 0.5 ? '#c8a8b0' : '#d8d0a0', R() * 6);
    }
  }
  w.wall('x', -46, -88, -60, 0, 1.3, 0.4, 'concrete', [{ at: -77, w: 3, y0: 0, y1: 1.4 }]);
  w.wall('z', -60, -46, -30, 0, 1.3, 0.4, 'concrete', [{ at: -38, w: 3, y0: 0, y1: 1.4 }]);
  w.wall('x', -30, -86, -60, 0, 1.3, 0.4, 'concrete', [{ at: -72, w: 3, y0: 0, y1: 1.4 }]);
  for (const [x, z] of [[-78.8, -46], [-75.2, -46]]) { w.C(x, 0, z, 0.36, 3.2, 0.44, 'wood', { noNav: true }); }
  K.g.gable(-80.2, -47.1, -73.8, -44.9, 3.2, 0.8, 'x', '#5a6064'); w.B(-79.4, 2.9, -46.2, -74.6, 3.2, -45.8, 'wood', NC);
  for (let x = -86; x < -62; x += 5) { G.dec('g_moss', x, 0.3, -45.8, 's', 2.6, 0.6); G.dec('g_moss', x, 0.3, -30.2, 'n', 2.6, 0.6); }
  K.tree(-63, -38, 7.5, 'leaf', 5); K.tree(-84, -30.6, 7, 'bare', 6);

  // ---- W two-storey house (by the crater)
  const WH = {
    x0: -86, z0: -26, x1: -72, z1: -12, floors: 2, mat: 'msiding', color: '#7a6650', trim: '#3a3028', roof: 'gable', ridge: 'x', shut: 0.45,
    doors: [{ side: 'e', at: -16.5, w: 2.0 }, { side: 's', at: -80.5, w: 2.0 }], stairs: { sx: -85.85, sz: -13.8 },
    inside: (L, y) => {
      if (L === 0) { K.counter(-80, -25.6, -74, -24.8, 0); K.tatami(-82.6, -24.4, -72.4, -19, 0); K.table(-77.5, 0, -21.5, 1.3, 0.9, 0.36); w.lootAt('jacket', -78, 0, -19.6, 0.4); w.lootAt('medcase', -72.6, 0, -25.2, -PI / 2); w.C(-85.2, 0, -22, 0.7, 1.7, 1.6, 'wood'); }
      else { K.tatami(-82.6, -25.6, -72.4, -19.2, y); K.bed(-75.5, y, -22.5, false, '#b8b09a'); K.bed(-78, y, -22.5, false, '#a8a090'); w.lootAt('filing', -72.6, y, -25.2, -PI / 2); w.lootAt('crate', -80.6, y, -25.0); }
    },
  };
  K.building(WH); dress(K, WH, 'nw', 10);
  K.blockWall(-88, -10.9, -82.8, -10.9, 1.5); K.blockWall(-78.2, -10.9, -72.5, -10.9, 1.5);   // gap at the front door K.blockWall(-70.4, -27, -70.4, -18.2, 1.5); K.pots(-71.4, -14.4, 3, 'z', 7); K.bikes(-71, -21.4, 2, 'z', 12);
  K.fb('s', -11.85, -79, -74, 1.9, 1.94, 0.6, 0.64, 'metal', NC); for (const e of [-78.9, -74.13]) K.fb('s', -11.85, e, e + 0.03, 1.87, 1.9, 0, 0.66, 'metal', NC); K.fd('g_laundry', 's', -11.85, -76.5, 1.46, 2.2, 0.95, { out: 0.62 });

  // ---- S1 covered market (1F)
  const MARKET = {
    x0: -44, z0: 20, x1: -14, z1: 44, floors: 1, fh: 5.0, mat: 'mcorr', color: '#8a9a8a', trim: '#2a4a3a', roofProps: false,
    doors: [{ side: 'n', at: -30, w: 3.6, h: 3 }, { side: 'n', at: -20.5, w: 3.0, h: 3 }, { side: 's', at: -29, w: 3.2, h: 3 }, { side: 'e', at: 32.5, w: 2.4, h: 2.6 }, { side: 'w', at: 29.5, w: 2.4, h: 2.6 }],   // west door opens onto the aisle, not a stall
    wins: { n: [], s: [], e: [WIN(24, 2.4, 2.6, 4.2), WIN(40, 2.4, 2.6, 4.2)], w: [WIN(24, 2.4, 2.6, 4.2), WIN(40, 2.4, 2.6, 4.2)] }, lit: [0], flk: 0,
    inside: () => {
      const goods = [['#c85a2a', '#d8a020', '#6a8a3a'], ['#e8e8e0', '#9ab0c0', '#d8d8d0'], ['#8a3a2a', '#b85a4a', '#e0d0b0'], ['#6a4a2a', '#c8b080', '#3a3a3a']];
      const names = ['f_yao', 'f_kome', 'f_tabako', 'f_book'];
      let k = 0;
      for (let x = -40; x <= -18; x += 7) for (const z of [26, 33, 39]) {
        w.look(['stall', 'producebox'], () => {
        w.C(x, 0, z, 4.0, 0.95, 1.6, 'wood'); w.B(x - 2.2, 2.3, z - 1.1, x + 2.2, 2.36, z + 1.1, 'tarp', NC);
        for (const [dx, dz] of [[-2.1, -1], [2.1, -1], [-2.1, 1], [2.1, 1]]) w.C(x + dx, 0.95, z + dz, 0.06, 1.35, 0.06, 'metal', NC);
        const g = goods[k % 4];
        for (let i = 0; i < 5; i++) w.C(x - 1.5 + i * 0.75, 0.95, z + ((i + k) % 2 ? 0.3 : -0.3), 0.6, 0.18 + ((i * 7 + k) % 3) * 0.08, 0.5, 'paint', { collide: false, color: g[i % 3] });
        }, (put) => {
          put('stall', x, 0, z, z === 26 ? PI : 0);
          if (names[k % 4] === 'f_book' && z === 26 && w.props.has('bookbox')) { for (let i = 0; i < 12; i++) if (w.hash(i, k, 8) > 0.14) put('bookbox', x - 1.62 + (i % 6) * 0.65, 0.945, z + (i < 6 ? -0.42 : 0.30), i < 6 ? PI : 0); return; }
          for (let i = 0; i < 6; i++) { const px = x - 1.6 + i * 0.64, pz = z + ((i + k) % 2 ? 0.36 : -0.36); if (w.hash(px, pz) < 0.24 || [[-40, 26], [-26, 33], [-33, 39]].some(([a, b]) => Math.hypot(a - px, b - pz) < 0.85)) continue; put('producebox', px, 0.945, pz, (w.hash(px, pz, 1) - 0.5) * 0.3 + (w.hash(px, pz, 2) < 0.5 ? PI : 0)); }
        });
        if (z === 26) G.dec2(names[k % 4], x, 2.08, z - 1.1, 'x', 2.2, 0.5, 0.02);
        k++;
      }
      w.B(-43.6, 0, 42.6, -36, 1.0, 43.6, 'paint', { color: '#c8d0d4' }); w.B(-43.8, 0, 21, -43.2, 2.0, 25, 'paint', { color: '#b8c0c4' });
      w.lootAt('crate', -40, 0.95, 26, 0.2); w.lootAt('jacket', -26, 0.95, 33, 1.0); w.lootAt('crate', -19, 0, 42.6, 0.3); w.lootAt('medcase', -35.2, 0, 43.0, PI / 2);
      w.lootAt('toolbox', -33, 0.95, 39); w.lootAt('crate', -26, 0, 21.4, 0.2);
      for (let i = 0; i < 6; i++) K.litter(-42 + i * 5, 23 + ((i * 7) % 19), 2); K.stain(-30, 30, 3); K.stain(-22, 36.5, 2.6); G.puddle(-36.5, 0.05, 29.6, 1.2, 0.8);
      K.crates(-15, 26, 3, 5); K.crates(-15, 26.6, 2, 6); K.cardboard(-15.2, 38, 0, 3);
    },
  };
  const inMarket = (l) => l.x > MARKET.x0 && l.x < MARKET.x1 && l.z > MARKET.z0 && l.z < MARKET.z1 && l.y < 5;
  { const was = w.lampOff; w.lampOff = (l) => (inMarket(l) ? w.hash(l.x, l.z, 5) < 0.3 : was?.(l)); }   // most of the market is still lit: goods to look through
  { const LT = townLights(w); for (const [x, z] of [[-40, 26], [-26, 26], [-33, 33], [-19, 33], [-26, 39]]) { const y = 2.16; w.B(x - 0.006, y, z - 0.006, x + 0.006, 2.3, z + 0.006, 'paint', { collide: false, color: '#1c1d1e' }); if (w.props.on) { w.B(x - 0.03, y - 0.08, z - 0.03, x + 0.03, y, z + 0.03, 'tlamp', { collide: false }); LT.spot(x, y - 0.1, z, 1.9, 7.5); LT.halo(x, y - 0.04, z, 1.1, '#ffcf8c', 1.2); } } }
  K.building(MARKET); dress(K, MARKET, 'ew', 11);
  w.B(-40, 5.0, 28, -18, 5.9, 36, 'mcorr', { color: '#7a8a7a', surface: 'metal' }); w.B(-40.4, 5.9, 27.6, -17.6, 6.0, 36.4, 'mcorr', { color: '#6a7a6a', surface: 'metal' });   // roof monitor
  K.fascia('f_market', 'n', 19.85, -25.4, 4.0, 7.0); K.fascia('f_market', 's', 44.15, -29, 4.0, 8.0);
  K.awning('n', 19.85, -32.4, -18.6, 3.15, 1.2, '#2a5a4a'); K.awning('s', 44.15, -31.2, -26.8, 3.15, 1.2, '#2a5a4a');
  K.crates(-41, 45, 4, 1); K.crates(-40.4, 45, 3, 2); K.trash(-17, 45.2, 5, 3); K.bin(-45.2, 33.2, '#3a5a3a'); K.bin(-45.2, 34.2, '#3a4a6a'); K.cardboard(-45.3, 36, 0, 6);
  // ---- S2 apartments (3F + roof)
  const APT = {
    x0: 6, z0: 24, x1: 30, z1: 44, floors: 3, mat: 'mplaster', color: '#c2bcae', trim: '#5a5650',
    doors: [{ side: 'n', at: 12.5, w: 2.0 }, { side: 'e', at: 28.5, w: 2.0 }, { side: 'w', at: 33.5, w: 2.0 }, { side: 's', at: 22.5, w: 2.0 }],
    stairs: { sx: 6.15, sz: 41.8, toRoof: true }, shut: 0.35,
    balconies: [{ side: 's', L: 1, a0: 24.4, a1: 29.6, doors: [27], laundry: true }, { side: 's', L: 2, a0: 24.4, a1: 29.6, doors: [27], laundry: true }, { side: 'n', L: 2, a0: 19.4, a1: 26, doors: [21.4] }],
    inside: (L, y) => {
      w.wall('z', 18, 24.15, 43.85, y, FH - 0.3, 0.2, 'mplaster', [D(30.5, 2.0), D(39.5, 2.0)], { color: '#a8a090' });
      w.wall('x', 34, 18, 29.85, y, FH - 0.3, 0.2, 'mplaster', [D(24.5, 2.0)], { color: '#a8a090' });
      K.sofa(27, y, 26.2, true, '#6a5a4a'); K.table(21, y, 41.5, 1.6, 0.9); K.bed(28.6, y, 37.4, false);
      if (L > 0) K.tatami(18.4, 24.4, 24, 33.6, y);
      const L2 = [['jacket', 27, 26.2], ['crate', 29.0, 31.6], ['medcase', 20, 36.2]][L];
      w.lootAt(L2[0], L2[1], y + (L2[0] === 'jacket' ? 0.42 : 0), L2[2], 0.3);
      w.lootAt(L % 2 ? 'filing' : 'crate', 16, y, 24.8, PI);
      if (L === 2) w.lootAt('safe', 29.2, y, 35.0, -PI / 2);
      if (L === 0) { K.lockers(9, 0, 24.5, 4, true, '#7a7e7a'); K.fd('p_evac', 'e', 6.15, 29, 1.6, 0.8); K.bikes(10.5, 35, 2, 'x', 13); }
    },
  };
  K.building(APT); dress(K, APT, 'nsew', 12);
  K.fascia('f_apart', 'n', 23.85, 12.5, 2.75, 2.0); K.awning('n', 23.85, 11.2, 13.8, 2.42, 0.9, '#5a5650');

  // ---- arcade (1F)
  const ARC = {
    x0: 34, z0: 18, x1: 48, z1: 40, floors: 1, fh: 4.4, mat: 'mplaster', color: w.props.on ? '#66626a' : '#6a5a7a', trim: '#2a1a3a', doors: [{ side: 'w', at: 26.5, w: 3.0 }, { side: 'n', at: 44.5, w: 2.0 }],
    wins: { w: [WIN(34, 3, 0.4, 2.6)], n: [], s: false, e: false }, lit: [0], flk: 0,
    inside: () => {
      for (let z = 21; z <= 37; z += 4) for (const x of [38, 43]) {
        const c = ['#3a2a5a', '#5a2a3a', '#2a4a5a'][(z / 4 | 0) % 3];
        w.look('arccab', () => {
        w.C(x, 0, z, 0.9, 1.8, 0.9, 'paint', { color: c }); w.C(x, 1.05, z + 0.3, 0.8, 0.6, 0.34, 'paint', { collide: false, color: '#0a0c10' }); w.C(x, 0.85, z + 0.56, 0.86, 0.12, 0.3, 'paint', { collide: false, color: '#1a1a1e' });
        G.inst('cyl', x - 0.2, 0.97, z + 0.6, 0.05, 0.14, 0.05, '#c8201c');
        }, (put) => put('arccab', x, 0, z, 0, { tint: ['#6a5a9a', '#9a4a58', '#4a7a92'][(z / 4 | 0) % 3] }));
      }
      w.C(46.4, 0, 24, 1.4, 2.0, 1.4, 'paint', { color: '#c8206a' }); G.glass(45.72, 0.9, 23.32, 47.08, 1.9, 24.68);   // crane game
      K.counter(44, 38, 47.4, 39.4, 0, '#3a3a4a'); w.lootAt('computer', 46.4, 1.0, 38.6); w.lootAt('jacket', 40.5, 0, 33, 0.8); w.lootAt('crate', 47.2, 0, 19.6);
      K.litter(40.5, 28, 2.4); K.litter(37, 36, 1.6); K.fd('f_arcade', 'w', 47.85, 30, 3.3, 4.0);
    },
  };
  K.building(ARC); dress(K, ARC, 'se', 13);
  K.fascia('f_arcade', 'w', 33.85, 26.5, 3.55, 5.6); K.fascia('f_arcade', 'n', 17.85, 39.5, 3.4, 4.6); K.sideSign('v_game', 'w', 33.85, 19, 5.2, 0.7); K.awning('w', 33.85, 24.6, 28.4, 3.0, 1.2, '#c8206a');
  K.bikes(36.6, 16.6, 5, 'x', 14); K.vending(41.2, 17.4, 'n', 'vm_blue'); K.aboard('p_nobike', 39.6, 15.6, 'x');

  // ---- SE warehouse (1F, tall) with a mezzanine along the south wall
  const WARE = {
    x0: 60, z0: 18, x1: 86, z1: 44, floors: 1, fh: 6.5, mat: 'mcorr', color: '#7a8a9a', trim: '#2a3a4a', roofProps: false,
    doors: [{ side: 'w', at: 31, w: 4.5, h: 4.2 }, { side: 'n', at: 74.5, w: 2.0 }, { side: 'e', at: 30.5, w: 2.0 }], wins: { s: false, w: false, n: [], e: [] }, lit: [0],
    inside: () => {
      for (const z of [24, 30]) K.shelf(64, z, 18, 0, 3.2, 1.2, '#2f5a8a');
      w.B(62, 3.0, 39, 85.85, 3.2, 43.85, 'metal'); for (const x of [62.2, 70, 78, 85.6]) w.C(x, 0, 39.15, 0.16, 3.0, 0.16, 'metal', { noNav: true });
      w.stairs(62.3, 38.2, 'e', 1.4, 3.2, 0, 'metal'); K.rail(67.2, 38.97, 85.85, 39.03, 3.2); K.rail(62.0, 37.46, 66.8, 37.52, 3.2, 0.0); K.rail(66.8, 37.46, 66.86, 38.95, 3.2);
      for (const [x, z] of [[70, 41.6], [73, 41.6], [83, 21]]) { w.C(x, 0, z, 1.2, 0.14, 1.0, 'wood', NC); w.C(x, 0.14, z, 1.1, 1.0, 1.0, 'wood'); }
      if (w.props.on) {      // a wholesaler's: scale and goods by the stairs, chequer plate on the gallery, one lamp under it
        w.B(62, 3.2, 39, 85.85, 3.206, 43.85, 'paint', { collide: false, color: '#5a605f' }); for (let x = 63.5; x < 85; x += 1.5) w.B(x - 0.006, 3.2, 39, x + 0.006, 3.208, 43.85, 'paint', { collide: false, color: '#2f3433' });
        w.solid('platscale', 69.6, 0.04, 37.6, PI, { dye: 1, tint: '#8f8a78' }); for (const [n, x, z] of [['load_sacks', 72.2, 43.0], ['load_boxes', 80.4, 43.1], ['load_sacks', 82.0, 43.1]]) w.solid(n, x, 3.206, z, 0);
        const LT = townLights(w); for (const x of [66, 76, 83]) { w.B(x - 0.09, 2.86, 40.9, x + 0.09, 3.0, 41.1, 'paint', { collide: false, color: '#43484a' }); w.B(x - 0.07, 2.83, 40.93, x + 0.07, 2.86, 41.07, 'tlamp', { collide: false }); LT.spot(x, 2.75, 41, 2.0, 9); LT.halo(x, 2.8, 41, 1.0, '#ffcf8c', 1.2); }
      }
      w.lootAt('crate', 72, 1.55, 24.0); w.lootAt('weaponbox', 84, 3.2, 41.8);
      w.B(71.78, 1.50, 24.6, 72.82, 1.546, 25.24, 'wood', { collide: false }); w.late(() => w.phys.addBox(71.78, 1.44, 24.6, 72.82, 1.546, 25.24, 'wood', { noNav: true })); for (const x of [71.9, 72.66]) { w.B(x, 1.45, 24.6, x + 0.04, 1.50, 25.2, 'metal', { collide: false }); for (let i = 0; i < 6; i++) w.B(x, 1.02 + i * 0.075, 24.6 + i * 0.09, x + 0.04, 1.09 + i * 0.075, 24.72 + i * 0.09, 'metal', { collide: false }); }   // a tray on brackets in front of the rack: that crate stands on it (src/maps/loot-fix.js)
      w.lootAt('crate', 79, 0, 34.2, 0.2); w.lootAt('toolbox', 62.0, 0, 19.0); w.lootAt('military', 77, 3.2, 42.4); w.lootAt('crate', 66, 3.2, 42.6, 0.3);
      K.car(68, 0, 35, 'x', 'kei'); K.drum(84.6, 26, 0, '#2a4a6a'); K.drum(84.6, 27, 0, '#6a5a2a'); K.cardboard(81, 36.6, 0, 9); K.stain(72, 33, 3); K.stain(80, 28, 2.4);
    },
  };
  K.building(WARE);
  K.fascia('f_ware', 'w', 59.85, 37.4, 5.2, 5.0); K.fascia('f_ware', 'n', 17.85, 68, 5.0, 5.0); K.awning('w', 59.85, 28.6, 33.4, 4.4, 1.4, '#2a3a4a', 'mcorr');

  // ---- SW bathhouse (1F, big tiled roof, chimney)
  const BATH = {
    x0: -86, z0: 20, x1: -62, z1: 42, floors: 1, fh: 4.0, mat: 'mplaster', color: '#c8c0b0', trim: '#22305a', roof: 'gable', ridge: 'x', rise: 3.0,
    doors: [{ side: 'n', at: -74.5, w: 2.0 }, { side: 'e', at: 36.5, w: 2.0 }], wins: { n: [WIN(-81, 1.6, 2.0, 2.8), WIN(-68, 1.6, 2.0, 2.8)], s: false, w: false, e: [] }, lit: [0],
    inside: () => {
      w.wall('z', -74, 26, 41.85, 0, 3.7, 0.2, 'mwtile', [D(28.5, 2.0)], { color: '#b8c4c8' });
      for (const [x0, W] of [[-84, 10], [-72, 8]]) { w.B(x0, 0, 33, x0 + W, 0.54, 33.3, 'mwtile'); w.B(x0, 0, 40.6, x0 + W, 0.54, 40.9, 'mwtile'); w.B(x0, 0, 33, x0 + 0.3, 0.54, 40.9, 'mwtile'); w.B(x0 + W - 0.3, 0, 33, x0 + W, 0.54, 40.9, 'mwtile'); w.B(x0 + 0.3, 0.05, 33.3, x0 + W - 0.3, 0.1, 40.6, 'paint', { collide: false, color: '#4a6a7a' }); G.puddle(x0 + W / 2, 0.1, 37, W * 0.36, 2.6); }   // east tub stops short of the side door
      K.counter(-70, 21, -64, 22, 0, '#6a5a48'); K.lockers(-85.4, 0, 27, 10, true, '#7a6a52'); K.lockers(-73.4, 0, 31.6, 6, true, '#7a6a52');
      for (const x of [-81, -78, -69, -66]) K.stool(x, 0, 31.6, '#c8b070');
      w.lootAt('jacket', -80, 0, 28.6, 0.4); w.lootAt('medcase', -63, 0, 41.2, -PI / 2); w.lootAt('filing', -62.6, 0, 24.5, -PI / 2); w.lootAt('crate', -85.2, 0, 21.2);
      K.fd('p_ad1', 'n', 41.85, -79, 2.3, 3.4); K.fd('p_ad1', 'n', 41.85, -67, 2.3, 3.4);
    },
  };
  K.building(BATH); dress(K, BATH, 'sw', 14);
  K.fascia('f_sento', 'n', 19.85, -74.5, 3.2, 3.6); K.noren('n_yu', 'n', 19.85, -74.5, 2.25, 1.9); K.awning('n', 19.85, -77, -72, 2.5, 1.3, '#22305a');
  K.g.inst('cyl', -66, 0, 46.2, 1.5, 19, 1.5, '#8a8478'); K.g.inst('cyl', -66, 19, 46.2, 1.7, 0.5, 1.7, '#3a3a38'); w.C(-66, 0, 46.2, 1.4, 19, 1.4, 'concrete', { visible: false, noBullet: true }); w.late(() => w.disc(-66, 46.2, 0.7, 0, 19, 'concrete', { noNav: true }));   // chimney
  K.block({ x0: -73, z0: 43.2, x1: -68, z1: 48, h: 3.0, mat: 'mcorr', color: '#7a7468', faces: 'sw', roof: 'flat', seed: 51 });   // boiler shed
  K.vending(-79.5, 19.4, 'n', 'vm_blue'); K.bikes(-83, 18.6, 4, 'x', 15); K.pots(-70.6, 19.5, 3, 'x', 8); K.crates(-64.4, 18.9, 3, 9);
}

// ------------------------------------------------------------ NE multi-storey car park (2 decks + roof deck, stair + two ramps)
function carPark(w, K) {
  const G = K.g, x0 = 60, z0 = -64, x1 = 88, z1 = -40, fh = 3.2, LW = 1.4;
  const run = Math.ceil(fh / 0.24) * 0.32, sx = 61.0, sz = -41.2;
  const R1 = { x0: 66, x1: 78.8, z0: -62.9, z1: -59.7 }, R2 = { x0: 69.2, x1: 82, z0: -44.9, z1: -41.7 };
  const stairHole = (L) => ({ x0: sx + ((L - 1) % 2) * LW, x1: sx + ((L - 1) % 2 + 1) * LW, z0: sz - run, z1: sz });
  w.B(x0, 0, z0, x1, 0.03, z1, 'mplaster', { collide: false, color: '#6f6d66', uvs: 0.2 });
  for (const L of [1, 2]) {
    const y = L * fh;
    for (const r of rectMinus({ x0, z0, x1, z1 }, [stairHole(L), L === 1 ? R1 : R2])) { w.B(r.x0, y - 0.3, r.z0, r.x1, y, r.z1, 'concrete', { uvs: 0.2 }); w.B(r.x0, y, r.z0, r.x1, y + 0.012, r.z1, 'mplaster', { collide: false, color: '#6a6862', uvs: 0.2 }); }
    for (const [ax, f, a0, a1] of [['x', z0, x0, x1], ['x', z1, x0, x1], ['z', x0, z0, z1], ['z', x1, z0, z1]]) w.wall(ax, f, a0, a1, y, 1.05, 0.25, 'mplaster', [], { color: '#b4b0a2' });
    for (const [a, b, c, d] of [[x0 - 0.14, z0 - 0.14, x1 + 0.14, z0 - 0.125], [x0 - 0.14, z1 + 0.125, x1 + 0.14, z1 + 0.14], [x0 - 0.14, z0, x0 - 0.125, z1], [x1 + 0.125, z0, x1 + 0.14, z1]]) w.B(a, y + 0.3, b, c, y + 0.6, d, 'paint', { collide: false, color: '#1d4f9a' });
    // parking bays + arrows
    for (let x = 66; x <= 86; x += 2.6) w.B(x - 0.05, y + 0.014, -58, x + 0.05, y + 0.02, -52.6, 'paint', { collide: false, color: '#d4d2c6' });
    G.dec('g_arrow', 80, y + 0.016, -47.5, 'u', 0.9, 2.6, { rot: L === 1 ? -PI / 2 : PI / 2 });
  }
  for (const L of [0, 1]) for (let x = x0 + 0.3; x <= x1 - 0.2; x += 7.5) for (let z = z0 + 0.3; z <= z1 - 0.2; z += 7.5) { w.C(x, L * fh, z, 0.6, fh - 0.3, 0.6, 'concrete'); w.C(x, L * fh, z, 0.64, 1.0, 0.64, 'paint', { collide: false, color: '#c8a020' }); }
  // ramps: invisible 10 cm steps under a smooth concrete slope, with kerbs / rails at the deck openings
  const ramp = (r, yA, dirE) => {
    const n = 32, st = (r.x1 - r.x0) / n;
    for (let i = 1; i < n; i++) { const a = dirE ? r.x0 + i * st : r.x1 - (i + 1) * st; w.B(a, yA, r.z0, a + st, yA + i * 0.1, r.z1, 'concrete', { visible: false }); }
    const lo = dirE ? r.x0 : r.x1, hi = dirE ? r.x1 : r.x0;
    G.slope([lo, yA + 0.01, r.z1], [hi, yA + fh, r.z1], [hi, yA + fh, r.z0], [lo, yA + 0.01, r.z0], '#7a7870');
    for (const z of [r.z0, r.z1]) G.slope([lo, yA, z], [hi, yA, z], [hi, yA + fh, z], [lo, yA + 0.02, z], '#8a887e');
    G.slope([hi, yA, r.z0], [hi, yA, r.z1], [hi, yA + fh, r.z1], [hi, yA + fh, r.z0], '#8a887e');
    const yT = yA + fh;   // rails round the opening on the deck above (open at the top of the ramp)
    K.rail(r.x0, (r === R1 ? r.z1 : r.z0) - 0.05, r.x1, (r === R1 ? r.z1 : r.z0) + 0.05, yT); K.rail(lo - 0.05, r.z0, lo + 0.05, r.z1, yT);
    for (let i = 0; i < 6; i++) w.B(lo + (hi - lo) * (i / 6 + 0.04), yA + (fh * i) / 6 + 0.02, (r.z0 + r.z1) / 2 - 0.06, lo + (hi - lo) * (i / 6 + 0.11), yA + (fh * (i + 0.5)) / 6 + 0.06, (r.z0 + r.z1) / 2 + 0.06, 'paint', { collide: false, color: '#c8a020' });
  };
  ramp(R1, 0, true); ramp(R2, fh, false);
  // stairs (two alternating lanes) + rails
  for (let k = 0; k < 2; k++) { const cx = sx + (k % 2) * LW + LW / 2; if (k % 2 === 0) w.stairs(cx, sz, 'n', LW, fh, k * fh, 'concrete'); else w.stairs(cx, sz - run, 's', LW, fh, k * fh, 'concrete'); }
  for (let L = 0; L <= 2; L++) {
    const y = L * fh;
    if (L > 0) K.rail(sx + LW - 0.03, sz - run, sx + LW + 0.03, sz, y);
    K.rail(sx + 2 * LW, sz - run, sx + 2 * LW + 0.06, sz, y);
    if (L === 2) K.rail(sx + LW, sz - run - 0.03, sx + 2 * LW, sz - run + 0.03, y);
  }
  // vehicles + loot
  for (const L of [0, 1]) { const y = L * fh; K.car(70, y, -55.2, 'z'); K.car(75.4, y, -55.2, 'z', 'van'); K.car(84.4, y, -50, 'z'); }
  K.car(70, 0, -47, 'z', 'kei'); w.lootAt('crate', 86.6, 0, -62.6);
  w.lootAt('jacket', 70.4, fh + 0.96, -56.8, 0.2); w.lootAt('crate', 86.6, fh, -62.4); w.lootAt('toolbox', 64.5, fh, -62.8);
  K.car(74, 2 * fh, -50, 'x'); K.car(84, 2 * fh, -55, 'z', 'car', '#5a2a2a'); w.lootAt('military', 84, 2 * fh, -61.6);
  K.lamp(74, fh - 0.32, -52, false, 'flk'); K.lamp(74, 2 * fh - 0.32, -52, false, 'off'); K.lamp(82, fh - 0.32, -58, false, 'off');
  K.fd('f_parking', 'w', x0 - 0.125, -52, fh + 0.58, 6.4, undefined, { out: 0.016 }); K.fd('f_parking', 's', z1 + 0.125, 76, 2 * fh + 0.58, 6.4, undefined, { out: 0.016 });
  // pay booth + raised barrier arm on the street side
  w.C(58.4, 0, -58, 1.3, 2.3, 1.3, 'paint', { color: '#c8c4b4' }); w.C(58.4, 2.3, -58, 1.5, 0.1, 1.5, 'paint', { collide: false, color: '#1d4f9a' }); G.glass(57.74, 1.0, -58.5, 57.76, 2.0, -57.5);
  w.C(59.4, 0, -56.6, 0.3, 1.0, 0.3, 'paint', { color: '#d8a020', noNav: true }); G.inst('box', 59.4, 2.24, -55.56, 0.08, 0.1, 3.4, '#d8d4c8', 0, -0.9, 0);
  K.roadSign('p_nobike', 59.2, -41.2, 'w', 1.8, 0.5); K.stain(72, -50, 3, fh + 0.014); K.stain(80, -56, 2.6, 0.03); K.stain(66, -52, 3, 2 * fh + 0.014); G.puddle(78, 2 * fh + 0.012, -57, 1.8, 1.2);
  K.anchors.push([x0, 2 * fh + 0.8, z0], [x0, 2 * fh + 0.8, z1], [x1, 2 * fh + 0.8, z1]);
}

/** 酒処 かすみ, ground floor: a low boarded room under three beams. Everything hangs from a beam, stands on the bar, the floor or against a wall. */
/** 休業: the lattice doors pushed half shut, the notice beside them, the shop curtain taken in and stood in the corner. */
function closedUp(w) {
  const NC = { collide: false }, wd = (x0, y0, z0, x1, y1, z1, c = '#4a3220') => w.B(x0, y0, z0, x1, y1, z1, 'board', { ...NC, color: c, surface: 'wood' }), z = -52.24, T = 0.034;
  for (const [a, b] of [[31.68, 32.64], [34.36, 35.32]]) {
    wd(a, 0.05, z - T, a + 0.055, 2.12, z); wd(b - 0.055, 0.05, z - T, b, 2.12, z); wd(a, 2.05, z - T, b, 2.12, z); wd(a, 0.05, z - T, b, 0.50, z); wd(a + 0.05, 0.12, z - T - 0.004, b - 0.05, 0.43, z - T, '#5a3e28'); wd(a, 1.10, z - T, b, 1.135, z);
    for (let i = 1; i < 9; i++) { const x = a + 0.055 + (b - a - 0.11) * i / 9; wd(x - 0.006, 0.50, z - T, x + 0.006, 2.05, z - T + 0.014); }
    w.B(a + 0.05, 0.50, z - 0.014, b - 0.05, 2.05, z - 0.009, 'paint', { ...NC, color: '#8d9690', surface: 'glass' });
    w.late(() => w.phys.addBox(a, 0.04, z - T, b, 2.12, z, 'wood', { noNav: true }));
  }
  wd(31.55, 2.12, z - 0.075, 35.45, 2.19, z + 0.03, '#38261a'); wd(31.55, 0.040, z - 0.06, 32.5, 0.056, z + 0.02, '#38261a'); wd(34.5, 0.040, z - 0.06, 35.45, 0.056, z + 0.02, '#38261a');      // head and sill they run in
  // the curtain, rolled round its pole
  const G = [], q = new THREE.Vector3(37.60, 1.78, -52.22), p = new THREE.Vector3(37.34, 0.045, -52.52), d = q.clone().sub(p), L = d.length(), put = (g, c, y) => { g.translate(0, y, 0); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 })); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); m.position.copy(p); m.receiveShadow = true; m.name = 'noren rolled'; G.push(m); };
  put(new THREE.CylinderGeometry(0.014, 0.014, L, 8), '#6b4a2a', L / 2);
  { const g = new THREE.CylinderGeometry(0.052, 0.058, L - 0.34, 18, 14), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), t = Math.atan2(z, x), k = 1 + 0.10 * Math.sin(t * 3 + y * 7) + 0.07 * Math.sin(t * 5 - y * 11) - 0.16 * Math.exp(-(((Math.abs(y) - 0.42) / 0.035) ** 2)); a.setX(i, x * k); a.setZ(i, z * k); } g.computeVertexNormals(); put(g, '#1b2536', L / 2 + 0.02); }
  for (const y of [-0.42, 0.42]) put(new THREE.CylinderGeometry(0.053, 0.053, 0.022, 14), '#a89c80', L / 2 + 0.02 + y);
  for (const m of G) w.objects.add(m);
  // the notice, on the wall outside beside the door
  const c = document.createElement('canvas'); c.width = 256; c.height = 362; const g = c.getContext('2d'); g.fillStyle = '#d9d2bd'; g.fillRect(0, 0, 256, 362); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(110,88,54,${0.02 + 0.05 * w.hash(i, 3)})`; g.beginPath(); g.arc(w.hash(i, 1) * 256, w.hash(i, 2) * 362, 6 + 40 * w.hash(i, 4), 0, 7); g.fill(); }
  g.fillStyle = '#23201c'; g.textAlign = 'center'; g.textBaseline = 'middle'; const col = (s, x, y, px, st) => { g.font = `700 ${px}px "Hiragino Mincho ProN", "Noto Serif JP", serif`; [...s].forEach((k, i) => g.fillText(k, x, y + i * st)); }; col('お知らせ', 216, 46, 32, 36); col('避難指示により', 158, 40, 27, 32); col('当分のあいだ', 116, 40, 27, 32); col('休業いたします', 74, 40, 27, 32); col('店主', 30, 262, 25, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const mk = (x, y, z, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.297, 0.42), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); m.position.set(x, y, z); m.rotation.set(0, r, 0.02); m.receiveShadow = true; w.objects.add(m); };
  mk(35.0, 1.55, -51.835, 0); mk(34.86, 1.56, z - T - 0.008, PI);
  // the menu cards on the bar
  const c2 = document.createElement('canvas'); c2.width = 192; c2.height = 256; const m = c2.getContext('2d'); m.fillStyle = '#1b1a26'; m.fillRect(0, 0, 192, 256); m.strokeStyle = '#8c7440'; m.lineWidth = 3; m.strokeRect(9, 9, 174, 238); m.fillStyle = '#c9b685'; m.textAlign = 'center'; m.textBaseline = 'middle'; const line = (s, x, y, px, st) => { m.font = `600 ${px}px "Hiragino Mincho ProN", "Noto Serif JP", serif`; [...s].forEach((k, i) => m.fillText(k, x, y + i * st)); };
  line('お飲物', 158, 46, 27, 32); line('麦酒　五八〇', 118, 36, 19, 24); line('冷酒　六二〇', 90, 36, 19, 24); line('焼酎　四八〇', 62, 36, 19, 24); line('梅酒　四八〇', 34, 36, 19, 24);
  const t2 = new THREE.CanvasTexture(c2); t2.colorSpace = THREE.SRGBColorSpace; t2.anisotropy = 8; const cm = new THREE.MeshStandardMaterial({ map: t2, roughness: 0.55 });
  for (const x of [32.15, 35.08]) for (const s of [1, -1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.144, 0.19), cm), a = 0.25 + (s < 0 ? PI : 0), e = 0.0197; q.rotation.set(-0.17, a, 0, 'YXZ'); q.position.set(x + 0.18 + Math.sin(a) * e, 1.1515, -59.89 + Math.cos(a) * e); q.receiveShadow = true; w.objects.add(q); }
}
/** What stands on the floor and the counter sits in its own shade; dust everywhere but where people went. */
function shades(w) {
  const M = new Marks(w), Y = 0.047, dust = (x, z, a, b, r, k) => M.blob(x, Y, z, a, b, r, k, { film: [0.175, 0.158, 0.130], rag: 1 });
  M.floor(31.6, -59.72, 37.2, -59.25, Y + 0.002, [0.72, 0.72, 0, 0]); M.floor(31.6, -61.0, 37.2, -60.48, Y + 0.002, [0, 0, 0.7, 0.7]); M.floor(31.1, -60.5, 31.62, -59.7, Y + 0.002, [0, 0.7, 0.7, 0]);
  M.wall('x', -59.68, 31.6, 37.2, 0.62, 0.90, 1, 0, 0.62); M.wall('x', -59.68, 31.6, 37.2, 0.05, 0.42, 1, 0.5, 0);      // under the overhang, and the kicked foot of it
  for (const y of [0.2025, 0.112]) { const e = y > 0.2 ? 0.020 : 0.014; M.floor(31.58, -59.702, 37.22, -59.70 + e, y, [0.85, 0.85, 0.85, 0.85]); M.floor(31.58, -60.5 - e, 37.22, -60.498, y, [0.85, 0.85, 0.85, 0.85]); M.floor(31.6 - e, -60.5, 31.602, -59.7, y, [0.85, 0.85, 0.85, 0.85]); }      // the ledges lie in the shade of the top
  M.wall('x', -60.52, 31.6, 37.2, 0.62, 0.90, -1, 0, 0.62); M.wall('z', 31.58, -60.5, -59.7, 0.62, 0.90, -1, 0, 0.62);
  for (let x = 32.2; x <= 36.8; x += 1.15) M.blob(x, Y + 0.002, -58.9, 0.30, 0.30, 0, 0.6, { rag: 0.05 });
  for (const [x, z, a, b] of [[36.4, -55, 0.95, 0.75], [36.9, -53.15, 0.95, 0.75], [30.95, -56.2, 0.75, 0.95], [35.35, -55.35, 0.34, 0.34], [31.2, -63.63, 0.36, 0.30], [30.7, -63.62, 0.36, 0.30], [37.15, -63.63, 0.36, 0.30]]) M.blob(x, Y + 0.002, z, a, b, 0, 0.62, { rag: 0.05 });
  // walls meet the floor and the ceiling
  for (const [a, x0, x1, f, o] of [['x', 28.15, 37.85, -63.83, 1], ['z', -63.85, -52.15, 37.83, -1], ['z', -63.85, -58.3, 28.17, 1]]) { M.wall(a, f, x0, x1, 0.05, 0.40, o, 0.55, 0); M.wall(a, f, x0, x1, 2.5, 3.08, o, 0, 0.5); }
  M.floor(28.15, -63.85, 37.85, -63.2, Y + 0.001, [0.6, 0.6, 0, 0]); M.floor(37.2, -63.85, 37.85, -52.15, Y + 0.001, [0, 0.55, 0.55, 0]);
  // soot on the ceiling, fan-shaped from the grill
  M.blob(36.0, 3.088, -60.6, 2.6, 2.4, 0.3, 0.72, { rag: 0.7, up: -1 }); M.blob(34.0, 3.088, -61.4, 2.4, 1.8, 0, 0.42, { rag: 0.8, up: -1 });
  for (const [x, z, a, b, r, k] of [[36.9, -54.5, 1.05, 1.45, 0.1, 0.48], [30.6, -55.7, 1.0, 1.4, 0.1, 0.46]]) dust(x, z, a, b, r, k);
  for (const [x, a, k] of [[32.6, 1.1, 0.30], [35.0, 1.3, 0.26], [36.6, 0.8, 0.24]]) M.blob(x, 1.0525, -60.1, a, 0.42, 0, k, { film: [0.20, 0.18, 0.15], rag: 1 });
  for (const [x, z, a, b] of [[32.15, -59.86, 0.27, 0.15], [35.08, -59.86, 0.27, 0.15], [36.1, -60.15, 0.62, 0.34], [34.4, -60.1, 0.36, 0.26]]) M.blob(x, 1.0535, z, a, b, 0, 0.55, { rag: 0.05 });
  for (const [x, z] of [[33.10, -60.34], [33.50, -60.36], [33.88, -60.33]]) M.blob(x, 1.0555, z, 0.15, 0.12, 0, 0.5, { rag: 0.05 });
  M.spot('x', -59.68, 33.4, 0.55, 0.6, 0.35, 1, 0.35, { film: [0.03, 0.022, 0.016], rag: 1 }); M.spot('x', -59.68, 35.9, 0.5, 0.7, 0.4, 1, 0.4, { film: [0.03, 0.022, 0.016], rag: 1 });
  M.done();
}
function izakaya(w) {
  const P = (n, x, y, z, a = 0, o) => w.props.add(n, x, y, z, a, o), tr = w.traces, CEIL = 3.1, BEAM = 2.93, NC = { collide: false };
  for (const z of [-62.3, -59.62, -57.4, -54.6]) w.B(z < -58.4 ? 28.15 : 29.5, BEAM, z - 0.075, 37.85, CEIL + 0.02, z + 0.075, 'board', { ...NC, color: '#2a1a10', surface: 'wood' });
  tavernRail(w);                                                                         // the menu strips, the menu sheet and what is written on the blackboard: tavern-paper.js
  for (const [n, x, a] of [['chochin', 31.6, 0.12], ['chochin_b', 33.05, -0.3], ['chochin', 34.5, -0.1], ['chochin_b', 35.95, 0.5]]) { P(n, x, BEAM - 0.10, -57.4, a); w.B(x - 0.0075, BEAM - 0.11, -57.4075, x + 0.0075, BEAM, -57.396, 'metal', NC); }
  P('hood', 36.1, CEIL, -60.15);
  w.B(31.86, BEAM - 0.030, -59.545, 36.10, BEAM + 0.002, -59.515, 'board', { ...NC, color: '#8a6a3c', surface: 'wood' }); for (let x = 32.0; x < 36.1; x += 1.0) w.B(x - 0.012, BEAM - 0.034, -59.55, x + 0.012, BEAM + 0.055, -59.51, 'metal', NC);      // the rail the menu hangs from
  for (const [n, x, z, a] of [['counterset_a', 32.15, -59.86, 0], ['counterset_a', 35.08, -59.86, 0]]) P(n, x, 1.05, z, a);
  for (const [x, z, a] of [[33.10, -60.34, 0.2], [33.50, -60.36, -0.5], [33.88, -60.33, 1.1]]) P('dishes', x, 1.133, z, a, { rx: PI });      // washed and turned over
  w.B(32.90, 1.050, -60.47, 34.08, 1.054, -60.20, 'paint', { ...NC, color: '#b9b4a2', surface: 'cloth' });
  w.solid('tableup', 36.9, 0.04, -53.15, 0); w.solid('tableup', 30.95, 0.04, -56.2, PI / 2); w.solid('barchair', 35.35, 0.04, -55.35, -PI / 2, {}, true);
  w.late(() => w.phys.addBox(35.85, 0.72, -55.36, 36.95, 1.22, -54.64, 'wood', { noNav: true }));
  for (const [x, z, a, n] of [[31.2, -63.63, 0, 3], [30.7, -63.62, 0.03, 4], [37.15, -63.63, 0, 2]]) { for (let i = 0; i < n; i++) P(i < n - 1 ? 'beercase_e' : 'beercase', x, 0.04 + i * 0.235, z, a + (i % 2 ? 0.02 : -0.01)); w.late(() => w.phys.addBox(x - 0.24, 0, z - 0.19, x + 0.24, 0.04 + n * 0.235, z + 0.19, 'metal', { noNav: true })); }
  P('osusume', 28.178, 1.15, -60.6, PI / 2);
  closedUp(w); shades(w);
  if (!tr?.on) return;                                                                    // forty years of frying: black over the grill and under the ceiling, thinner with every metre
  const G = [0.55, 0.42, 0.28];
  tr.wall('soot', 'x', -63.822, 34.0, 37.8, 0.9, 3.1, 1, 0.8, { tint: G }); tr.wall('soot', 'z', 37.822, -63.7, -58.4, 0.7, 3.1, -1, 0.9, { tint: G }); tr.wall('leak_b', 'z', 37.822, -61.4, -59.4, 1.5, 3.1, -1, 0.75, { tint: G });
  tr.wall('leak_c', 'x', -63.822, 30.0, 31.9, 1.7, 3.1, 1, 0.6, { tint: G }); tr.wall('leak_a', 'z', 28.178, -63.6, -61.2, 1.5, 3.1, 1, 0.6, { tint: G }); tr.wall('leak_d', 'z', 37.822, -57.2, -54.9, 1.8, 3.1, -1, 0.55, { tint: G });
}

/** The drinking lane, both sides: the brick of the hotel patched with mortar, tin and boards, a grated gutter along it, lids of concrete along the other, meters, pipes, units. Nothing here stands further out than a hand below head height. */
function laneFaces(w, K) {
  const NC = { collide: false }, Z = -48.15, hs = (w.windows || []).filter((q) => q.axis === 'x' && Math.abs(q.fixed + 48) < 0.3 && q.y0 < 3.2).map((q) => ({ x0: q.a - 0.17, x1: q.b + 0.17, z0: q.y0 - 0.20, z1: q.y1 + 0.16 })), face = (x0, x1, y0, y1, d, mat, color, o) => { for (const q of rectMinus({ x0, x1, z0: y0, z1: y1 }, hs)) if (q.x1 - q.x0 > 0.03 && q.z1 - q.z0 > 0.03) w.B(q.x0, q.z0, Z - d, q.x1, q.z1, Z + 0.01, mat, { ...NC, color, ...o }); };
  face(32.9, 37.9, 0.34, 2.98, 0.022, 'mplaster', '#9a9384'); face(30.05, 32.9, 0.34, 2.98, 0.030, 'mcorr', '#8b8f8c', { surface: 'metal' }); face(37.9, 39.36, 0.34, 2.30, 0.034, 'msiding', '#8f7a60'); face(37.9, 39.36, 2.30, 2.98, 0.022, 'mplaster', '#8b8477'); face(41.7, 45.9, 0.34, 2.98, 0.022, 'mplaster', '#8f897c');
  face(32.86, 32.94, 0.34, 2.98, 0.05, 'board', '#5a4a38'); for (const x of [37.86, 39.32]) face(x, x + 0.07, 0.34, 2.33, 0.055, 'board', '#5a4a38'); face(37.9, 39.36, 2.28, 2.36, 0.06, 'board', '#5a4a38');
  if (!w.props.on) return;
  // the gutter under the hotel wall, lids along the other side, one of them gone
  gutter(w, 24.3, -48.42, 46.0, -48.42, 0.030, 0.24); flush(w);
  for (let x = 24.4, i = 0; x < 45.7; x += 0.605, i++) { const h = w.hash(i, 31), q = 70 + Math.floor(34 * h); if (x > 32.2 && x < 34.7) continue; if (h > 0.94) { w.B(x, 0.022, -51.66, x + 0.595, 0.0235, -51.30, 'paint', { ...NC, color: '#121210' }); continue; } const c = '#' + [q * 1.35, q * 1.32, q * 1.24].map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''); w.B(x, 0.015, -51.66 + 0.012 * (h - 0.5), x + 0.593, 0.034 + 0.005 * w.hash(i, 32), -51.30 + 0.012 * (h - 0.5), 'concrete', { ...NC, color: c }); for (const e of [x + 0.24]) w.B(e, 0.036, -51.50, e + 0.11, 0.0405, -51.465, 'paint', { ...NC, color: '#171714' }); }
  // patches where the road was opened for the pipes
  for (const [a, b, c, d, col] of [[34.3, -50.95, 36.6, -49.9, '#5f5e5c'], [28.2, -50.3, 30.9, -49.5, '#a19e97'], [41.2, -50.6, 42.4, -48.7, '#666462']]) w.B(a, 0.018, b, c, 0.0265, d, 'asphalt', { ...NC, color: col });
  // gas and light: meters, the pipes up to them, a unit over head height with its lagged line
  const S = -51.85, Bx = (x0, y0, z0, x1, y1, z1, color) => w.B(x0, y0, S + z0, x1, y1, S + z1, 'paint', { ...NC, color }), gas = (x, y) => { Bx(x - 0.125, y, 0.05, x + 0.125, y + 0.30, 0.20, '#8c8e86'); Bx(x - 0.135, y + 0.13, 0.045, x + 0.135, y + 0.15, 0.208, '#74766f'); Bx(x - 0.085, y + 0.185, 0.20, x + 0.085, y + 0.265, 0.209, '#2c2f2e'); Bx(x - 0.055, y + 0.210, 0.209, x + 0.030, y + 0.240, 0.2115, '#c9c6b6'); Bx(x - 0.07, y + 0.04, 0.20, x + 0.05, y + 0.10, 0.2045, '#b59a4a'); for (const s of [-0.075, 0.075]) { Bx(x + s - 0.018, y + 0.30, 0.10, x + s + 0.018, y + 0.44, 0.136, '#a39f92'); Bx(x + s - 0.026, y + 0.30, 0.092, x + s + 0.026, y + 0.33, 0.144, '#6b6a62'); } Bx(x - 0.093, 0.05, 0.02, x - 0.057, y + 0.44, 0.05, '#a39f92'); Bx(x - 0.093, y + 0.41, 0.02, x + 0.093, y + 0.446, 0.136, '#a39f92'); };
  gas(37.0, 1.22); gas(36.5, 1.22); K.pipe('s', S, 37.45, 0.05, 6.0, '#8a867a', 0.038); K.pipe('s', S, 35.62, 0.05, 2.9, '#6f6a5f', 0.022); K.pipe('s', S, 29.35, 0.05, 6.0, '#8a867a', 0.038); K.rod?.([35.62, 2.92, S + 0.03], [37.45, 2.92, S + 0.03], 0.022, 0.022, '#6f6a5f', { seg: 6 });
  K.acUnit('s', S, 36.75, 2.42, false); K.acUnit('n', Z, 38.55, 2.48, false); K.acUnit('n', Z, 33.9, 3.55, false); K.pipe('n', Z, 39.15, 0.05, 2.9, '#a8a392', 0.03); K.pipe('n', Z, 33.3, 0.3, 3.6, '#a8a392', 0.03); K.meter('n', Z, 32.3, 1.25);
  // the sign has lamps of its own, two swan necks; the sky comes down between the eaves on the dark side
  const L = townLights(w), P = pools(w); for (const x of [32.5, 34.5]) { w.B(x - 0.012, 3.50, S, x + 0.012, 3.53, S + 0.46, 'metal', NC); w.B(x - 0.07, 3.42, S + 0.38, x + 0.07, 3.50, S + 0.52, 'paint', { ...NC, color: '#2f3a36' }); w.B(x - 0.045, 3.395, S + 0.405, x + 0.045, 3.42, S + 0.495, 'tlamp', NC); L.halo(x, 3.38, S + 0.45, 0.8, '#ffcf8c', 1.0); P.wall('x', S + 0.09, x, 2.98, 1.15, 0.62, 1, 2.6, '#ffd7a0'); }
  L.spot(33.5, 3.30, S + 0.75, 5, 6); L.spot(39.2, 2.95, -50.0, 2.2, 8, false, true);      /* after dark the lantern behind one's back reaches both walls */ P.wall('z', 28.95, -51.4, 4.4, 0.8, 1.3, 1, 0.9, '#ff9a80'); L.day(37.6, 3.2, -50.4, 2.6, 7, true); L.day(30.6, 3.2, -50.2, 2.2, 7, true); P.wall('x', S, 36.6, 1.5, 2.0, 1.3, 1, 0.35, '#ff7a50');
}

// ------------------------------------------------------------ infill: shop rows, drinking alley, shotengai passage
function infill(w, K) {
  const G = K.g;
  // the paving is cut round the stairwells: laid over one, the stair looks walled off though it can be walked (A3, 2026-12-27)
  const alley = (x0, z0, x1, z1, c = '#7d7a70', m = 'mpave') => { for (const q of rectMinus({ x0, z0, x1, z1 }, [UGR.SB, UGR.SD])) w.B(q.x0, 0, q.z0, q.x1, 0.022, q.z1, m, { collide: false, color: c, ...(m === 'mpave' ? { uvs: 0.5 } : {}) }); };
  // ---- 飲み屋横丁 north of the hotel: izakaya (2F, enterable) + snack bars (solid)
  const IZA = {
    x0: 28, z0: -64, x1: 38, z1: -52, floors: 2, mat: 'msiding', color: '#665443', trim: '#2b231b', roof: 'gable', ridge: 'x', shut: 0.6,
    doors: [{ side: 's', at: 33.5, w: 2.0 }, { side: 'n', at: 35.5, w: 2.0 }], wins: { s: [WIN(30.4, 1.4, 1.0, 2.2)], n: [], w: false, e: false },
    stairs: { sx: 28.15, sz: -53.5, wood: '#4c3423' }, lit: [0], balconies: [{ side: 'n', L: 1, a0: 30.6, a1: 37, doors: [32.5], color: '#5a4a3a' }],
    inside: (L, y) => {
      if (L === 0) {
        K.counter(31.6, -60.5, 37.2, -59.7, 0, '#3a2a1e'); for (let x = 32.2; x <= 36.8; x += 1.15) K.stool(x, 0, -58.9);
        const bar = w.props.has('backbar') && !w._ghost, sz = bar ? -63.58 : -63.4;
        w.look('backbar', () => K.shelf(31.6, sz, 2.6, 0, 2.0, 0.5, '#3a2a1e'), (put) => put('backbar', 32.9, 0.04, sz, 0));
        w.look('tableup', () => { K.table(36.4, 0, -55, 1.2, 1.2); K.stool(35.4, 0, -55, '#3a3a3a'); K.stool(36.4, 0, -56, '#3a3a3a'); }, (put) => put('tableup', 36.4, 0.04, -55, 0.04));
        w.look('chochin', () => { for (const x of [32.4, 34.6, 36.6]) K.lantern(x, 2.5, -59.3, 0.3, false, 0.42); }, () => {});
        if (w.props.has('yakidai')) w.props.add('yakidai', 36.1, 1.05, -60.15, PI);          // the grill
        if (w.props.has('sakeshelf')) { if (bar) w.props.add('sakeshelf', 37.70, 1.45, -62.0, -PI / 2); else w.props.add('sakeshelf', 33.62, 1.12, -63.70, 0, { s: [0.92, 1, 1] }); }   // the kept bottles
        if (bar) izakaya(w);
        w.lootAt('jacket', 34.4, 1.0, -60.1, 0.4); w.lootAt('crate', 37.2, 0, -62.6, 0.2); K.fd('p_beer', 'w', 37.85, -57.4, w.props.on ? 1.86 : 1.6, 0.8);
      } else { K.tatami(31.2, -63.6, 37.6, -53, y); K.table(34.5, y, -60, 1.4, 0.9, 0.36); K.table(34.5, y, -56, 1.4, 0.9, 0.36); w.lootAt('medcase', 37.2, y, -63.2); w.lootAt('jacket', 34.5, y + 0.36, -56, 1.2); }
    },
  };
  K.building(IZA);
  K.fascia('f_izakaya', 's', -51.85, 33.5, 2.9, 3.4); if (!w.props.on) K.noren('n_sake', 's', -51.85, 33.5, 2.2, 1.8); K.sideSign('v_izakaya', 's', -51.85, 29, 4.4, 0.55);
  for (const x of [31.2, 32.0, 35.0, 35.8]) { K.lantern(x, 2.2, -51.5, 0.34, x === 32.0 || x === 35.0, 0.05); K.fb('s', -51.85, x - 0.012, x + 0.012, 2.46, 2.485, 0, 0.37, 'metal', NC); }
  if (w.props.has('beercase') && w.props.has('beercase_e')) for (const [x, z, n, full] of [[30.18, -51.52, 5, 1], [30.72, -51.50, 3, 0], [29.64, -51.55, 2, 1]]) {      // empties for the brewery's lorry, the top ones never taken in
    for (let i = 0; i < n; i++) { const top = i === n - 1, k = 0.80 + 0.26 * w.hash(i + n, x * 3); w.props.add(full && top ? 'beercase' : 'beercase_e', x + 0.03 * (w.hash(i, x) - 0.5), 0.022 + i * 0.235, z + 0.03 * (w.hash(x, i) - 0.5), (i % 2 ? PI : 0) + 0.11 * (w.hash(i, n) - 0.5), full && top ? { tint: [0.74 * k, 0.66 * k, 0.60 * k] } : { dye: 1, tint: [0.40 * k, 0.300 * k, 0.135 * k] }); }      /* eleven summers: the yellow has gone */ w.late(() => w.phys.addBox(x - 0.24, 0, z - 0.19, x + 0.24, 0.022 + n * 0.235, z + 0.19, 'metal', { noNav: true })); }
  else { K.crates(30.2, -51.5, 4, 11); K.crates(30.8, -51.5, 2, 12); }
  K.fascia('f_izakaya', 'n', -64.15, 33, 2.9, 3.0);
  K.block({ x0: 38.2, z0: -64, x1: 46, z1: -52, h: 6.6, mat: 'mplaster', color: '#a8949a', shops: 'sn', faces: 'nse', signs: ['f_snack', 'f_mahjong', 'f_kissa'], seed: 21, roof: 'flat' });
  for (const x of [40, 41.6, 43.2, 44.8]) K.lantern(x, 2.25, -51.55, 0.34, x === 43.2);
  K.aboard('p_beer', 44.6, -51.2, 'x'); K.trash(47.2, -50.6, 5, 7); K.acUnit('s', -52, 45.2, 0.05, true);
  // wires from wall to wall, each end on an iron with an insulator; the row of lanterns hangs between the first and the last of them
  const iron = (x, y, z, s) => { w.B(x - 0.02, y - 0.05, Math.min(z, z + s * 0.10), x + 0.02, y - 0.01, Math.max(z, z + s * 0.10), 'metal', { collide: false, color: '#5a5650' }); w.B(x - 0.05, y - 0.10, Math.min(z, z + s * 0.012), x + 0.05, y + 0.06, Math.max(z, z + s * 0.012), 'metal', { collide: false, color: '#4c4843' }); w.B(x - 0.026, y - 0.03, z + s * 0.10 - 0.026, x + 0.026, y + 0.05, z + s * 0.10 + 0.026, 'paint', { collide: false, color: '#c9c4b4' }); }, across = (x, y, x2, y2, sag) => { const zw = x > 40 ? -52.0 : -51.85;      /* the house after the tavern stands a hand further back */ iron(x, y, zw, 1); iron(x2, y2, -48.15, -1); K.g.wire(x, y, zw + 0.10, x2, y2, -48.25, sag); };
  across(30.45, 3.72, 30.45, 3.72, 0.12); across(33.0, 3.78, 33.6, 3.60, 0.25); across(37.4, 3.78, 37.9, 3.60, 0.25); across(41.8, 3.78, 42.4, 3.60, 0.25); across(45.75, 3.72, 45.75, 3.72, 0.12);
  for (let i = 0; i < 9; i++) K.lantern(31.0 + i * 1.8, 3.25 - Math.sin((i / 8) * PI) * 0.2, -50 + (i % 2 ? 0.05 : -0.05), 0.28, (w.props.on ? [1, 5] : [1, 4, 5]).includes(i));
  K.g.wire(30.45, 3.6, -50, 45.75, 3.6, -50, 0.25);
  alley(24, -52, 50, -48, '#8d8a84', 'asphalt'); laneFaces(w, K); alley(24, -66, 28, -52, '#74726a'); alley(46, -48, 50, -24, '#74726a'); if (!w.props.on) K.litter(36, -50, 2.4);
  G.puddle(47.6, 0.03, -40, 0.8, 1.6);
  K.acUnit('e', 46.15, -30, 0.05, true); K.acUnit('e', 46.15, -31.2, 0.05, true); K.bin(47, -27, '#3a4a6a'); K.cardboard(46.9, -45.4, 0, 2); K.drum(49.2, -46.6, 0, '#3a3a3a');

  // ---- avenue-front shops south of the hotel: ramen bar (enterable, 2 doors) + solid shops
  const RAMEN = {
    x0: 30, z0: -20, x1: 36, z1: -13, floors: 1, fh: 3.3, mat: 'mplaster', color: '#b89a84', trim: '#7a1a12', roofProps: false, lit: [0],
    doors: [{ side: 's', at: 33.5, w: 2.0 }, { side: 'n', at: 32.5, w: 2.0 }], wins: { s: [], n: [], w: [WIN(-16.5, 1.6, 1.0, 2.2)], e: false },
    inside: () => {
      K.counter(34.6, -19.4, 35.2, -14.6, 0, '#5a2a1a'); for (let z = -18.8; z <= -15; z += 1.2) K.stool(33.9, 0, z);
      w.B(35.3, 0, -19.6, 35.8, 0.9, -14.4, 'metal'); w.lootAt('jacket', 34.9, 1.0, -17, 1.4); w.lootAt('crate', 30.7, 0, -19.3, 0.2);
      K.fd('p_beer', 'e', 30.15, -18.6, 1.6, 0.7);
    },
  };
  K.building(RAMEN);
  K.fascia('f_ramen', 's', -12.85, 33.2, 2.85, 4.4); K.noren('n_ramen', 's', -12.85, 33.5, 2.2, 1.8); K.lantern(31.6, 2.0, -12.4, 0.34, false, 0.05); K.lantern(35.4, 2.0, -12.4, 0.34, true, 0.05); for (const x of [31.6, 35.4]) K.fb('s', -12.85, x - 0.012, x + 0.012, 2.26, 2.285, 0, 0.47, 'metal', NC);
  w.B(30.2, 3.3, -19.8, 35.8, 3.36, -13.2, 'mcorr', { collide: false, color: '#8a7a6a' }); K.acUnit('n', -20.15, 34.6, 0.05, true);
  K.block({ x0: 36.2, z0: -20, x1: 46, z1: -13, h: 3.7, mat: 'mplaster', color: '#b4b09c', shops: 's', faces: 'sne', signs: ['f_denki', 'f_clean', 'f_cycle'], seed: 22, roof: 'flat', bay: 3.3 });
  alley(30, -24, 46, -20, '#74726a'); K.trash(44.4, -22.9, 4, 8); K.bikes(38.6, -20.9, 3, 'x', 16); K.crates(30.6, -23.4, 3, 4); G.puddle(41, 0.03, -22, 1.4, 0.6); K.litter(35, -22, 1.8);

  // ---- avenue-front rows south of the avenue, either side of the A3 stair
  K.block({ x0: -46, z0: 11, x1: -33.5, z1: 15.5, h: 6.6, mat: 'msiding', color: '#5a4a3c', shops: 'n', faces: 'nsew', signs: ['f_yao', 'f_kome', 'f_tabako', 'f_book'], seed: 23, roof: 'gable', ridge: 'x' });
  K.block({ x0: -26.5, z0: 11, x1: -14, z1: 15.5, h: 6.2, mat: 'mplaster', color: '#b0a690', shops: 'n', faces: 'nsew', signs: ['f_kusuri', 'f_barber', 'f_kissa', 'f_clean'], seed: 24, roof: 'gable', ridge: 'x' });
  alley(-48, 15.5, -14, 20); alley(-48, 10, -46, 15.5, '#74726a'); alley(-33.5, 10, -26.5, 15.5, '#8a877c'); alley(-48, 20, -44, 50, '#74726a');
  K.acUnit('s', 15.5, -42, 0.05, true); K.acUnit('s', 15.5, -40.8, 0.05, true); K.crates(-37, 16.1, 3, 13); K.trash(-23.4, 16.2, 4, 9); K.bikes(-17, 16.3, 3, 'x', 17); K.cardboard(-44.6, 16.2, 0, 7);
  K.pots(-39.5, 10.6, 3, 'x', 10); K.aboard('p_beer', -20.4, 10.4, 'x'); K.vending(-34.3, 10.5, 'n', 'vm_red'); K.vending(-25.7, 10.5, 'n', 'vm_blue');
  G.puddle(-36, 0.03, 18, 1.5, 0.7); G.puddle(-18, 0.03, 17.6, 1.1, 0.6); K.litter(-30, 19, 2); K.stain(-40, 18, 2);

  // ---- 商店街 passage between the market and the apartments
  const KISSA = {
    x0: -11, z0: 22, x1: 3, z1: 31.5, floors: 2, mat: 'mplaster', color: '#b09a80', trim: '#4a2c1a', shut: 1, lit: [0], roofProps: true,
    doors: [{ side: 'n', at: -4.5, w: 2.0 }, { side: 's', at: -6.5, w: 2.0 }], wins: { n: [WIN(-8.6, 2.0, 0.9, 2.2), WIN(0, 2.4, 0.9, 2.2)], s: [WIN(0, 2.0, 0.9, 2.2)], e: false, w: false },
    inside: (L, y) => {
      if (L > 0) return;
      K.counter(-10.2, 26.4, -8.6, 30.6, 0, '#4a2c1a'); for (let z = 27; z <= 30.2; z += 1.05) K.stool(-7.8, 0, z, '#5a2a1a');
      for (const [x, z] of [[-1.5, 24.6], [1.2, 27.6]]) { K.table(x, 0, z, 1.0, 1.0); K.sofa(x, 0, z - 1.2, true, '#5a2a22'); }
      w.lootAt('jacket', -9.4, 1.0, 28, 1.5); w.lootAt('crate', 2.2, 0, 30.6, 0.2); w.lootAt('computer', -9.4, 1.0, 26.9, PI / 2);
      K.fd('p_ad2', 'w', 2.85, 25, 1.7, 1.4); K.litter(-3, 28, 2);
    },
  };
  K.building(KISSA);
  K.fascia('f_kissa', 'n', 21.85, -4.5, 2.9, 3.6); K.awning('n', 21.85, -6.6, -2.4, 2.45, 1.0, '#4a2c1a'); K.sideSign('v_kissa', 'n', 21.85, 2.4, 4.6, 0.55); K.aboard('p_ad2', -7.6, 21, 'x'); K.pots(-1, 21.3, 3, 'x', 11);
  K.block({ x0: -11, z0: 34.5, x1: 3, z1: 44, h: 6.8, mat: 'msiding', color: '#5f5244', shops: 'n', faces: 'nsew', signs: ['f_book', 'f_mahjong', 'f_snack', 'f_denki'], seed: 25, roof: 'gable', ridge: 'x' });
  // arcade roof over the passage + lanterns + banner
  w.B(-11.4, 3.5, 31.3, 3.4, 3.58, 34.7, 'mcorr', { color: '#b8b48a', surface: 'metal' });
  for (const x of [-11.2, -4, 3.2]) { w.B(x - 0.06, 0, 31.52, x + 0.06, 3.5, 31.64, 'metal', NC); w.B(x - 0.06, 0, 34.36, x + 0.06, 3.5, 34.48, 'metal', NC); w.B(x - 0.06, 3.3, 31.5, x + 0.06, 3.5, 34.5, 'metal', NC); }
  for (let i = 0; i < 7; i++) K.lantern(-10 + i * 2.1, 3.1, 33, 0.3, i === 5, 0.2);
  townLights(w).bulbs([-10.8, 3.45, 32.1], [3.0, 3.45, 32.1], 5, [1, 2], 1.6, 8, (...a) => K.g.wire(...a));
  w.B(-11.5, 3.6, 32.4, -11.3, 4.5, 33.6, 'paint', { collide: false, color: '#2a2a28' }); G.dec('f_market', -11.5, 4.05, 33, 'w', 1.1, 0.8); G.dec('f_market', 3.5, 4.05, 33, 'e', 1.1, 0.8); w.B(3.3, 3.6, 32.4, 3.5, 4.5, 33.6, 'paint', { collide: false, color: '#2a2a28' });
  alley(-14, 20, -11, 50); alley(3, 22, 6, 50); alley(-11, 31.5, 3, 34.5, '#8a877c'); alley(-14, 44, 30, 50, '#74726a');
  K.crates(-10.4, 32, 3, 14); K.cardboard(2.4, 34.1, 0, 5); K.bikes(4.3, 40, 3, 'z', 18); K.trash(-13.3, 42.4, 4, 10); K.acUnit('w', -11, 25, 0.05, true); K.acUnit('e', 3, 38, 0.05, true); K.bin(4.4, 27, '#3a5a3a');
  G.puddle(-12.4, 0.03, 30, 0.7, 1.6); G.puddle(4.6, 0.03, 34, 0.8, 1.4); K.litter(-5, 33, 2.2); K.litter(4.5, 46, 2);

  // ---- pharmacy / barber row by the A2 stair, tobacco shop by the bathhouse
  K.block({ x0: 22, z0: 11, x1: 30, z1: 20, h: 6.4, mat: 'mplaster', color: '#c0bcae', shops: 'nw', faces: 'nsew', signs: ['f_kusuri', 'f_barber', 'f_fudo'], seed: 26, roof: 'flat', bay: 4 });
  K.sideSign('v_kusuri', 'n', 11, 29.4, 4.6, 0.55); alley(6, 20, 34, 24, '#74726a'); alley(30, 10, 34, 50, '#74726a'); K.bikes(26, 21, 4, 'x', 19); K.trash(31, 43, 4, 11); K.crates(33.2, 41.4, 3, 15); G.puddle(32, 0.03, 30, 0.8, 2.0);
  // barber pole
  K.g.inst('cyl', 21.6, 1.0, 10.7, 0.2, 0.9, 0.2, '#e8e8e0'); K.g.inst('cyl', 21.6, 1.25, 10.7, 0.21, 0.14, 0.21, '#c8201c'); K.g.inst('cyl', 21.6, 1.55, 10.7, 0.21, 0.14, 0.21, '#1a3a8a'); w.B(21.5, 0, 10.6, 21.7, 1.0, 10.8, 'metal', { noNav: true });
  K.block({ x0: -58.5, z0: 21, x1: -55, z1: 33, h: 3.5, mat: 'msiding', color: '#6f5a42', shops: 'e', faces: 'nsew', signs: ['f_tabako', 'f_kome', 'f_cycle'], seed: 27, roof: 'gable', ridge: 'z', bay: 4 });
  K.vending(-54.6, 32.5, 'e', 'vm_tabako'); alley(-62, 20, -58.5, 44, '#74726a'); K.trash(-60.6, 21.4, 4, 12); K.acUnit('w', -58.5, 30, 0.05, true);

  // ---- loading yards: maintenance office (north side of the avenue) and warehouse (south side)
  K.fence(57.2, -12.6, 62, -12.6, 1.9, '#8a9088'); K.fence(76, -12.6, 88, -12.6, 1.9, '#8a9088');
  for (let i = 0; i < 4; i++) K.g.inst('cyl', 82 + (i % 2) * 1.5, 0.75, -11.4 + Math.floor(i / 2) * 0.05, 1.5, 1.0, 1.5, '#7a6a52', 0, PI / 2);
  w.B(80.9, 0, -11.9, 84.6, 1.5, -10.6, 'wood', { visible: false, noNav: true });
  K.fence(57.2, 12.4, 66, 12.4, 1.9, '#7a8a9a'); K.fence(72, 12.4, 88, 12.4, 1.9, '#7a8a9a'); K.fence(57.2, 12.4, 57.2, 17, 1.9, '#7a8a9a');
  for (const [x, z] of [[78, 15], [80.4, 15.2], [83, 14.8]]) { w.C(x, 0, z, 1.2, 0.14, 1.0, 'wood', NC); w.C(x, 0.14, z, 1.1, 0.9, 1.0, 'wood'); }
  K.car(64, 0, 15, 'x', 'van', '#c8c8c0'); K.drum(86.6, 14.4, 0, '#2a4a6a'); K.fd('p_keepout', 'n', 12.36, 80, 1.3, 1.3);
}

// ------------------------------------------------------------ outer rows: old houses (some enterable) and shop blocks
function rowHouses(w, K) {
  const G = K.g;
  let hi = 0;
  const interior = (x0, z0, x1, z1, y, far) => {    // furniture on the side away from the door (`far`: 'n' | 's')
    const zc = far === 'n' ? z0 + 2.2 : z1 - 2.2;
    K.tatami(x0 + 0.4, z0 + 0.4, x1 - 0.4, z1 - 0.4, y); K.table((x0 + x1) / 2 + 1, y, zc, 1.3, 0.9, 0.36);
    K.bed(x0 + 1.4, y, zc, false, '#b8b09a'); w.C(x1 - 0.6, y, zc, 0.6, 1.6, 1.6, 'wood');
  };
  const house = (x0, z0, x1, z1, h, enter, doorSide, doorAt, loot, o = {}) => {
    const front = z0 > 0 ? 'n' : 's', i = hi++;
    if (enter) {
      const d = { x0, z0, x1, z1, floors: 1, fh: 3.2, mat: i % 2 ? 'msiding' : 'mplaster', color: i % 2 ? WOODS[i % WOODS.length] : PLASTER[(i * 3) % PLASTER.length], trim: '#3a3028', roof: 'gable', shut: 0,
        doors: [{ side: doorSide, at: doorAt, w: 2.0 }, ...(o.back ? [{ side: o.back[0], at: o.back[1], w: 2.0 }] : [])],
        inside: () => { interior(x0, z0, x1, z1, 0, front === 'n' ? 's' : 'n'); loot(); } };
      K.building(d); dress(K, d, front === 'n' ? 'sew' : 'new', 30 + i);
      const fx = front === 'n' ? z0 - 0.15 : z1 + 0.15;
      if (doorSide === front) { K.awning(front, fx, doorAt - 1.4, doorAt + 1.4, 2.4, 0.9, '#4a4440', 'mcorr'); K.pots(doorAt + 2.2, fx + (front === 'n' ? -0.5 : 0.5), 3, 'x', i); K.meter(front, fx, x0 + 0.9); }
    } else {
      K.block({ x0, z0, x1, z1, h, mat: h > 9.5 ? 'mplaster' : i % 2 ? 'msiding' : 'mplaster', color: h > 9.5 ? PLASTER[(i * 5) % PLASTER.length] : i % 2 ? WOODS[(i + 2) % WOODS.length] : PLASTER[(i * 3 + 1) % PLASTER.length],
        shops: front, faces: 'nsew', roof: h > 9.5 ? 'flat' : 'gable', ridge: 'x', seed: 40 + i });
    }
  };
  house(-86, 60, -70, 72, 7, true, 'n', -77.5, () => { w.lootAt('crate', -85, 0, 71); w.lootAt('jacket', -74, 0, 64, 0.5); });
  house(-62, 60, -48, 74, 9.5, false);
  house(-40, 60, -26, 72, 6.4, true, 'n', -32.5, () => { w.lootAt('filing', -26.6, 0, 70.8, -PI / 2); w.lootAt('toolbox', -39.2, 0, 61.0); }, { back: ['s', -36.5] });
  house(-18, 60, -2, 74, 11, false);
  house(6, 60, 20, 72, 6.4, true, 'n', 13.5, () => { w.lootAt('crate', 19, 0, 71); w.lootAt('medcase', 7, 0, 71, PI / 2); }, { back: ['s', 10.5] });
  house(28, 60, 44, 76, 8, false);
  house(52, 60, 66, 72, 6.4, true, 'w', 66.5, () => { w.lootAt('jacket', 60, 0, 64, 0.2); w.lootAt('crate', 65, 0, 71); }, { back: ['n', 60.5] });
  house(72, 60, 88, 78, 12, false);
  house(-86, -88, -66, -76, 10, false);
  house(-58, -88, -44, -76, 6.4, true, 's', -50.5, () => { w.lootAt('crate', -57, 0, -87); w.lootAt('filing', -44.6, 0, -86.6, -PI / 2); });
  house(-38, -88, -26, -76, 9, false);
  house(-14, -88, 0, -76, 6.4, true, 's', -6.5, () => { w.lootAt('jacket', -4, 0, -84, 0.4); w.lootAt('toolbox', -13.2, 0, -87.2); });
  house(8, -88, 26, -76, 12, false);
  house(32, -88, 46, -76, 6.4, true, 's', 39.5, () => { w.lootAt('crate', 45, 0, -87); w.lootAt('medcase', 33, 0, -87, PI / 2); });
  K.block({ x0: 62, z0: -88, x1: 88, z1: -77, h: 8.4, mat: 'mplaster', color: PLASTER[4], shops: 's', faces: 'nsew', roof: 'flat', seed: 60 });
  // front gardens / yards: block walls, plants, bikes, a kei truck, washing
  K.blockWall(-88, 58.6, -80, 58.6, 1.3); K.blockWall(-75, 58.6, -70, 58.6, 1.3); K.pots(-72, 59.3, 4, 'x', 21); K.bikes(-66, 58.6, 3, 'x', 22);
  K.blockWall(-24, 58.6, -19, 58.6, 1.3); K.car(-22, 0, 66, 'z', 'kei'); K.blockWall(22, 58.2, 26.5, 58.2, 1.3); K.bikes(24, 60.6, 3, 'x', 23); K.pots(3, 59.2, 5, 'x', 24);
  K.blockWall(46, 58.6, 50, 58.6, 1.3); K.trash(46.6, 61, 5, 13); K.car(48, 0, 68, 'z', 'car'); K.blockWall(68, 59, 71, 59, 1.4);
  K.blockWall(-42, -74.6, -39, -74.6, 1.3); K.pots(-41, -75.3, 3, 'x', 25); K.bikes(-24, -75, 3, 'x', 24); K.blockWall(2, -74.6, 6, -74.6, 1.3); K.car(4, 0, -80, 'z', 'car'); K.trash(27.4, -75.2, 4, 14); K.pots(47.4, -75.2, 4, 'x', 26);
  K.blockWall(48, -88, 48, -77, 1.6); K.blockWall(-64.8, -88, -64.8, -77, 1.6); K.car(54, 0, -82, 'z', 'van'); K.bikes(60.6, -80, 3, 'z', 27);
  for (const [x, z, f] of [[-80, 73.2, 's'], [10, 73.2, 's'], [-52, -75, 's']]) { K.fb(f, z - 1.15, x - 1.6, x + 1.6, 1.95, 1.99, 0.9, 0.94, 'metal', NC); K.fd('g_laundry', f, z - 1.15, x, 1.5, 2.4, 0.95, { out: 0.92 }); for (const dx of [-1.6, 1.6]) { G.inst('cyl', x + dx, 0, z - 0.23, 0.06, 2.0, 0.06, '#9a9a94'); w.C(x + dx, 0, z - 0.23, 0.07, 1.95, 0.07, 'metal', { visible: false, noNav: true }); } }
  // back lots south of the south row
  K.fence(-70, 78, -48, 78, 1.8, '#8a8478'); K.fence(-26, 80, 28, 80, 1.8, '#7a8088'); K.tree(-66, 84, 7, 'leaf', 31); K.tree(22, 85, 6.5, 'bare', 32); K.tree(68, 84, 7, 'leaf', 33);
  K.car(-10, 0, 84, 'x', 'car'); K.drum(-30, 82, 0, '#6a2a2a'); K.cardboard(40, 84, 0, 8);
  // 駐輪場の電動ゲート (power exfil at x 30, z 86): bike racks and the gate posts
  for (const x of [24.5, 35.5]) { K.bikes(x, 84.2, 5, 'x', 28 + x); w.B(x - 1.6, 2.2, 83.3, x + 1.6, 2.28, 85.1, 'mcorr', { color: '#8a9088', surface: 'metal' }); for (const dx of [-1.5, 1.5]) w.C(x + dx, 0, 85, 0.08, 2.2, 0.08, 'metal', NC); }
  G.dec('g_bike', 30, 0.006, 82.4, 'u', 3.2); for (const x of [27, 33]) w.C(x, 0, 88.6, 0.3, 2.4, 0.3, 'paint', { color: '#d8a020', noNav: true });
  // 裏通りの闇タクシー (paid exfil at x 53, z 86)
  K.car(51.4, 0, 80.5, 'z', 'taxi'); K.cone(54.6, 82.4); K.cone(54.8, 79.2);
  if (w.props.on) { const LT = townLights(w); w.B(51.18, 1.452, 80.41, 51.62, 1.61, 80.59, 'tlamp', { collide: false }); LT.spot(51.4, 1.95, 80.5, 3.4, 13); LT.halo(51.4, 1.54, 80.5, 1.7, '#ffd9a0', 1.4); }   // still taking fares: the sign on its roof is lit
}

// ------------------------------------------------------------ Inari shrine corner (south of the avenue, by the apartments)
function shrine(w, K) {
  const G = K.g;
  w.B(4, 0, 11, 11, 0.03, 22, 'mpave', { collide: false, color: '#8a8a7e', uvs: 0.5 }); w.B(6.7, 0, 11, 8.3, 0.045, 18.4, 'mpave', { collide: false, color: '#c0bcae', uvs: 0.5 });
  K.torii(7.5, 11.8, 'z', 2.6, 3.3); K.torii(7.5, 14.6, 'z', 2.2, 2.7, '#a82a1a');
  K.blockWall(4, 13, 4, 22, 1.5); K.blockWall(4, 22, 11, 22, 1.5);
  for (let z = 12.4; z < 21.6; z += 0.9) { w.C(11, 0, z, 0.12, 1.0, 0.12, 'paint', { collide: false, color: '#a82a1a' }); }
  w.B(10.94, 0.78, 12, 11.06, 0.88, 22, 'paint', { color: '#a82a1a', surface: 'wood' }); w.B(10.94, 0, 12, 11.06, 0.78, 22, 'paint', { visible: false, surface: 'wood' });
  // hokora on a stone base, foxes, lanterns, offering box, sacred tree
  w.C(7.5, 0, 20, 2.2, 0.7, 2.0, 'concrete'); w.C(7.5, 0.7, 20.2, 1.3, 1.3, 1.2, 'paint', { color: '#8a2418', surface: 'wood' });
  w.C(7.5, 1.0, 19.58, 0.7, 0.8, 0.04, 'paint', { collide: false, color: '#2a1a14' }); G.gable(6.4, 19.2, 8.6, 21.2, 2.0, 0.7, 'z', '#5a6064'); w.B(6.5, 1.94, 19.3, 8.5, 2.02, 21.1, 'wood', NC);
  for (const x of [6.2, 8.8]) { w.C(x, 0, 18.3, 0.5, 0.55, 0.7, 'concrete', { noNav: true }); w.C(x, 0.55, 18.3, 0.26, 0.55, 0.5, 'paint', { collide: false, color: '#c8c4b8' }); w.C(x, 1.0, 18.1, 0.24, 0.3, 0.26, 'paint', { collide: false, color: '#c8c4b8' }); w.C(x, 0.92, 18.1, 0.25, 0.06, 0.27, 'paint', { collide: false, color: '#b8241c' }); }
  K.stoneLantern(5.6, 16.2); K.stoneLantern(9.4, 16.2); w.C(7.5, 0, 18.55, 0.9, 0.5, 0.45, 'wood', { noNav: true });
  K.tree(5.2, 20.6, 7.5, 'leaf', 9); w.C(5.2, 1.3, 20.6, 0.5, 0.08, 0.5, 'paint', { collide: false, color: '#d8d0b0' });
  for (const [x, c] of [[5.0, '#a82a1a'], [10.0, '#e8e4d8']]) { G.inst('cyl', x, 0, 12.6, 0.05, 3.0, 0.05, '#3a3a3a'); w.B(x + 0.03, 1.2, 12.58, x + 0.55, 2.9, 12.62, 'paint', { collide: false, color: c }); }
  w.lootAt('crate', 9.6, 0, 20.8, 0.4); w.lootAt('jacket', 5.4, 0, 18.6, 1.1); G.dec('g_moss', 7.5, 0.3, 19, 'n', 2.0, 0.5); K.litter(8.6, 14, 1.6);
}

// ------------------------------------------------------------ pedestrian bridge over the avenue (east of the collapse)
function footbridge(w, K) {
  const G = K.g, y = 4.6, xa = 45, xb = 47.4, col = '#8aa69a';
  w.B(xa, y - 0.25, -10.9, xb, y, 10.9, 'concrete', { uvs: 0.2 });
  w.B(xa - 0.1, y - 0.45, -10.9, xa, y - 0.05, 10.9, 'paint', { collide: false, color: col }); w.B(xb, y - 0.45, -10.9, xb + 0.1, y - 0.05, 10.9, 'paint', { collide: false, color: col });
  w.B(xb - 0.08, y, -10.9, xb, y + 1.1, 10.9, 'paint', { color: col, surface: 'metal' }); w.B(xa, y, -9.5, xa + 0.08, y + 1.1, 9.5, 'paint', { color: col, surface: 'metal' });
  for (const s of [-1, 1]) {
    w.B(xa, y, s * 10.9 - (s > 0 ? 0.08 : 0), xb, y + 1.1, s * 10.9 + (s > 0 ? 0 : 0.08), 'paint', { color: col, surface: 'metal' });
    w.stairs(38.6, s * 10.2, 'e', 1.4, y, 0, 'concrete');
    w.look('guardrail', () => {
      for (let i = 0; i < 5; i++) { const xs = 38.6 + i * 1.28, yb = (i + 1) * 0.96; w.B(xs, yb - 0.96, s * 10.9 - 0.03, xs + 1.28, yb + 1.0, s * 10.9 + 0.03, 'paint', { color: col, surface: 'metal' }); w.B(xs, yb - 0.3, s * 9.5 - 0.03, xs + 1.28, yb + 1.0, s * 9.5 + 0.03, 'paint', { color: col, surface: 'metal' }); }
    }, () => {   // sloping parapets of sheet steel with a hand rail, stiffeners and a stringer that covers the ends of the steps
      const a = Math.atan2(4.6, 6.4), len = Math.hypot(4.6, 6.4), at = (t, dy) => [38.6 + 6.4 * t, 4.6 * t + dy];
      for (const z of [10.9, 9.5]) {
        const zz = s * z, out = z > 10 ? s : -s; let [px, py] = at(0.5, 0.42); G.inst('box', px, py, zz, len, 1.02, 0.05, col, 0, 0, a);
        [px, py] = at(0.5, -0.10); G.inst('box', px, py, zz + out * 0.03, len + 0.1, 0.34, 0.04, '#6f8a7e', 0, 0, a);
        [px, py] = at(0.5, 1.10); G.inst('box', px, py, zz, len + 0.12, 0.05, 0.09, '#7c968a', 0, 0, a);
        for (let k = 0; k <= 5; k++) { const [x, y0] = at(k / 5, 0); G.inst('box', x, y0 + 0.5, zz + out * 0.04, 0.06, 1.12, 0.05, '#7c968a'); }
      }
    });
    for (const z of [8.7]) { w.C(46.2, 0, s * z, 0.5, y - 0.25, 0.5, 'concrete'); w.C(46.2, 0, s * z, 0.54, 1.0, 0.54, 'paint', { collide: false, color: '#c8a020' }); }
  }
  if (w.props.on) for (const [x, o, z1] of [[xa, -1, 9.5], [xb, 1, 10.9]]) {   // deck parapet: top rail and stiffeners
    w.B(x - 0.06, y + 1.08, -z1, x + 0.06, y + 1.14, z1, 'paint', { collide: false, color: '#7c968a' });
    for (let z = -z1 + 0.2; z < z1; z += 1.75) w.B(x + (o > 0 ? 0 : -0.05), y - 0.05, z - 0.03, x + (o > 0 ? 0.05 : 0), y + 1.08, z + 0.03, 'paint', { collide: false, color: '#7c968a' });
  }
  G.dec('p_hinan', xa - 0.1, y - 0.25, 3, 'w', 2.6, 0.38, { off: 0.01 }); G.dec('p_hinan', xb + 0.1, y - 0.25, -3, 'e', 2.6, 0.38, { off: 0.01 });
  G.dec('g_rust', xa - 0.1, y - 0.3, -5, 'w', 0.8, 0.5); G.dec('g_rust', xb + 0.1, y - 0.3, 5, 'e', 0.8, 0.5); K.litter(46.2, 2, 1.4, y); K.stain(46.2, -4, 1.8, y);
  K.anchors.push([xa, y + 1, -10.9], [xb, y + 1, 10.9]);
}

// ------------------------------------------------------------ perimeter: backdrop blocks + invisible walls
function perimeter(w, K) {
  const H = M_HALF, Rn = mulberry32(31337), G = K.g;
  const gaps = { n: [[-24, -16]], e: [[-4, 4]], s: [[-48, -40]], w: [[-40, -32]] };
  const inward = { n: 's', s: 'n', w: 'e', e: 'w' };
  const row = (side) => {
    let a = -H - 10;
    while (a < H + 10) {
      const len = 8 + Rn() * 10, b = Math.min(H + 10, a + len), h = 9 + Rn() * 14;
      const g = gaps[side].find(([g0, g1]) => b > g0 && a < g1);
      const segs = g ? [[a, g[0]], [g[1], b]] : [[a, b]];
      for (const [s0, s1] of segs) {
        if (s1 - s0 < 0.5) continue;
        const wood = h < 12 && Rn() < 0.4;
        const d = { h, mat: wood ? 'msiding' : Rn() < 0.25 ? 'brick' : 'mplaster', color: wood ? WOODS[Math.floor(Rn() * WOODS.length)] : PLASTER[Math.floor(Rn() * PLASTER.length)], faces: inward[side], far: true, roof: h < 13 ? 'gable' : 'flat', ridge: side === 'n' || side === 's' ? 'x' : 'z', seed: Math.round(s0 * 3 + h) };
        if (side === 'n') K.block({ ...d, x0: s0, z0: -H - 14, x1: s1, z1: -H - 1 });
        if (side === 's') K.block({ ...d, x0: s0, z0: H + 1, x1: s1, z1: H + 14 });
        if (side === 'w') K.block({ ...d, x0: -H - 14, z0: s0, x1: -H - 1, z1: s1 });
        if (side === 'e') K.block({ ...d, x0: H + 1, z0: s0, x1: H + 14, z1: s1 });
      }
      a = b + 0.02;
    }
    // gap: barricade + invisible blocker behind the extract
    for (const [g0, g1] of gaps[side]) {
      const blk = { visible: false, noBullet: true };
      if (side === 'n') { w.B(g0, 0, -H - 8, g1, 6, -H - 7, 'concrete', blk); w.B(g0, 0, -H - 5, g0 + 2, 1.1, -H - 4, 'concrete'); K.fence(g0 + 2.6, -H - 5.5, g1, -H - 5.5, 2.2); G.dec('p_keepout', g0 + 4.0, 1.4, -H - 5.46, 's', 1.4); }
      if (side === 's') { w.B(g0, 0, H + 7, g1, 6, H + 8, 'concrete', blk); w.B(g1 - 2, 0, H + 4, g1, 1.1, H + 5, 'concrete'); K.fence(g0, H + 5.5, g1 - 2.6, H + 5.5, 2.2); G.dec('p_keepout', g0 + 2.6, 1.4, H + 5.46, 'n', 1.4); }
      if (side === 'w') { w.B(-H - 8, 0, g0, -H - 7, 6, g1, 'concrete', blk); K.fence(-H - 5.5, g0, -H - 5.5, g1 - 2.4, 2.2); G.dec('p_keepout', -H - 5.46, 1.4, g0 + 2.6, 'e', 1.4); }
      if (side === 'e') { w.B(H + 7, 0, g0, H + 8, 6, g1, 'concrete', blk); for (const z of [-3, 3]) w.C(H + 4, 0, z, 0.6, 0.9, 2.2, 'concrete'); }
    }
  };
  for (const s of ['n', 's', 'e', 'w']) row(s);
  // distant slabs / stacks for the skyline in the fog
  for (const [x0, z0, x1, z1, h] of [[-70, -112, -34, -105, 30], [20, -113, 64, -106, 34], [104.5, -60, 112, -18, 28], [105, 30, 112, 70, 36], [-40, 105, 6, 112, 32], [48, 105.5, 84, 112, 26], [-112, -20, -105, 22, 30], [-112, 50, -105, 84, 24]]) {
    const ns = x1 - x0 > z1 - z0;
    K.block({ x0, z0, x1, z1, h, mat: 'mplaster', color: PLASTER[Math.round(Math.abs(x0)) % PLASTER.length], faces: ns ? (z0 < 0 ? 's' : 'n') : (x0 < 0 ? 'e' : 'w'), far: true, roof: 'flat', seed: Math.round(x0 + z0), bay: 3.6 });
  }
  G.inst('cyl', -108, 0, -84, 2.6, 44, 2.6, '#8a8680'); G.inst('cyl', -108, 38, -84, 2.9, 1.2, 2.9, '#a83a2a'); G.inst('cyl', 108, 0, 92, 0.6, 52, 0.6, '#7a7e80');
  for (let i = 0; i < 4; i++) w.B(105.6, 30 + i * 5, 91.9, 110.4, 30.3 + i * 5, 92.1, 'metal', NC);
}

// ------------------------------------------------------------ utility poles, tangled wires, street lights
function utilities(w, K) {
  const G = K.g;
  const nearest = (x, z, n, maxD = 17) => K.anchors.map((a) => ({ a, d: Math.hypot(a[0] - x, a[2] - z) })).filter((e) => e.d < maxD && e.d > 1.5).sort((p, q) => p.d - q.d).slice(0, n).map((e) => e.a);
  const drops = (p, n) => nearest(p.x, p.z, n).forEach((a, i) => K.drop(p, a[0], Math.min(a[1], p.h - 0.6), a[2], i));
  const chain = (list, mk) => { let prev = null; const out = []; list.forEach((v, i) => { const p = mk(v, i); if (prev) K.wires(prev, p, 0.9); prev = p; out.push(p); drops(p, 2 + (i % 2)); }); return out; };
  const west = chain([-62, -46, -32, -18, 16, 36, 46], (z, i) => K.pole(-54.6, z, { arm: 'x', trans: i % 3 === 1, lamp: i % 2 ? 'e' : null, lit: i === 3 || i === 5, sign: i === 2 ? ['p_fire', 'e'] : i === 4 ? ['p_nobike', 'e'] : null }));
  const east = chain([-84, -62, -46, -32, -18, 16, 30, 44], (z, i) => K.pole(56.6, z, { arm: 'x', trans: i % 3 === 2, lamp: i % 2 ? 'w' : null, lit: i === 1 || i === 5, sign: i === 3 ? ['p_fire', 'w'] : null }));
  const north = chain([-78, -62, -42, -24, -4, 14, 30, 47, 66, 82], (x, i) => K.pole(x, -73.4, { arm: 'z', trans: i % 4 === 1, lamp: i % 2 ? 's' : null, lit: i === 3 || i === 9, h: 8.6 }));
  const south = chain([-80, -64, -44, -22, -4, 24, 47, 70, 84], (x, i) => K.pole(x, 57.4, { arm: 'z', trans: i % 4 === 2, lamp: i % 2 ? 'n' : null, lit: i === 1 || i === 5 || i === 7, h: 8.6 }));
  K.wires(west[0], north[1], 0.6); K.wires(east[1], north[8], 0.6); K.wires(west[6], south[2], 0.6); K.wires(east[7], south[6], 0.6);
  // alley poles with transformers: the tangle of service drops over the back lanes
  for (const [x, z, arm] of [[27.4, -51.4, 'x'], [-29.2, -44, 'z'], [48.8, -22.6, 'z'], [58.4, -37, 'z'], [-13.3, 17.6, 'z'], [-12.8, 46, 'x'], [4.8, 45.6, 'x'], [31.4, 22.6, 'x'], [-60.6, 44.6, 'x'], [26.6, -21.6, 'x']]) {
    const p = K.pole(x, z, { arm, trans: true, h: 7.6 }); drops(p, 6);
    const q = [...west, ...east, ...north, ...south].map((o) => ({ o, d: Math.hypot(o.x - x, o.z - z) })).sort((a, b) => a.d - b.d)[0];
    if (q && q.d < 40) K.wires(p, q.o, 1.1);
  }
  // avenue street lights (slim steel columns, no wires)
  const LT = townLights(w);
  const light = (x, z, s) => {
    G.inst('cyl', x, 0, z, 0.2, 8.4, 0.2, '#5f6a66'); G.inst('cyl', x, 0, z, 0.34, 0.9, 0.34, '#4a5450'); w.C(x, 0, z, 0.24, 8.4, 0.24, 'metal', { visible: false, noNav: true });
    w.B(x - 0.05, 8.3, Math.min(z, z + s * 2.2), x + 0.05, 8.4, Math.max(z, z + s * 2.2), 'paint', { collide: false, color: '#5f6a66' }); w.C(x, 8.16, z + s * 2.0, 0.34, 0.14, 0.9, 'mlampOff', NC);
    if ([-50, -26, 26, -12, 62].includes(x)) LT.head(x, 8.16, z + s * 2.0, 0.26, 0.78, 9, 20);   // five of the fourteen still have power: pools of light with dark between them
  };
  for (const x of [-78, -50, -26, 2, 26, 52, 76]) light(x, -9.5, 1);
  for (const x of [-66, -40, -12, 12, 35, 62, 84]) light(x, 9.5, -1);
  // traffic lights at the crossings
  for (const [x, z, s] of [[-6.4, -9.2, 1], [5.4, 9.2, -1], [54.6, -9.2, 1], [66.4, 9.2, -1]]) {
    G.inst('cyl', x, 0, z, 0.16, 5.6, 0.16, '#5f6a66'); w.C(x, 0, z, 0.2, 5.6, 0.2, 'metal', { visible: false, noNav: true });
    w.B(x - 0.04, 5.3, Math.min(z, z + s * 3.6), x + 0.04, 5.38, Math.max(z, z + s * 3.6), 'metal', NC);
    w.look('signal', () => {
    w.C(x, 4.8, z + s * 3.4, 1.3, 0.46, 0.3, 'paint', { collide: false, color: '#22262a' });
    for (const [dx, c] of [[-0.42, '#12301a'], [0, '#3a3210'], [0.42, '#3a1210']]) w.C(x + dx, 4.88, z + s * 3.4 + (x > 0 ? 0.16 : -0.16) * 0 + 0.16, 0.26, 0.26, 0.02, 'paint', { collide: false, color: c });
    }, (put) => { put('signal', x, 5.06, z + s * 3.4, 0); put('signal', x, 5.06, z + s * 3.4 - 0.12, PI); });
  }
  K.mirror(-47.4, -65.2); K.mirror(49.4, 49.2); K.roadSign('p_tomare', -47.6, -11.4, 'n', 2.3); K.roadSign('p_tomare', 49.6, 11.4, 's', 2.3); K.roadSign('p_tomare', -54.4, 11.4, 's', 2.3); K.roadSign('p_tomare', 56.4, -11.4, 'n', 2.3);
  K.roadSign('p_hinan', 23.6, 9.3, 'w', 2.5, 1.3); K.roadSign('p_hinan', -44, -9.3, 'e', 2.5, 1.3);
}

// ------------------------------------------------------------ street clutter
function scatter(w, K, rocks) {
  const G = K.g, Rn = mulberry32(2718);
  // avenue: wrecks, bus, barricades, the sealed east end
  K.car(-30, 0, -3.4, 'x', 'bus'); K.car(-12, 0, 4.5, 'x'); K.car(10, 0, -4.5, 'x', 'van'); K.car(54, 0, 3.2, 'x'); K.car(74, 0, -4, 'x', 'car', '#e8e8e0');
  K.car(-80, 0, 5, 'x', 'van'); K.car(-44, 0, -5, 'x', 'taxi'); K.car(22, 0, 3.8, 'x', 'kei');
  w.B(72.6, 1.46, -4.3, 73.4, 1.6, -3.7, 'mlampRed', NC);   // patrol car beacon
  for (const [x, z, a] of [[-40, 0, false], [64, 0, false], [-74, -2, false], [0, 0.9, true]]) K.barrier(x, z, a);
  for (const z of [-6, -3, 3, 6]) K.barrier(84.5, z, false);
  K.aboard('p_keepout', 82.6, -1.2, 'z'); K.aboard('p_keepout', 82.6, 1.8, 'z'); for (const z of [-7, -4.5, 4.5, 7]) K.cone(81.6, z);
  K.g.wire(84.5, 1.0, -7.4, 84.5, 1.0, 7.4, 0.12);
  // side streets
  K.car(-51, 0, -30, 'z'); K.car(-51.6, 0, 40, 'z', 'van'); K.car(53, 0, -20, 'z', 'kei'); K.car(52.2, 0, 26, 'z'); K.car(-20, 0, -69.4, 'x'); K.car(30, 0, 53, 'x', 'van'); K.car(-60, 0, 53, 'x'); K.car(70, 0, -69, 'x', 'taxi');
  // collapsed avenue: barriers, tape, cones and warning boards round the hole; broken asphalt lip
  const C = COLLAPSE;
  for (let x = C.x0; x <= C.x1; x += 2.4) { w.C(x, 0, C.z0 - 0.5, 2.2, 0.9, 0.6, 'concrete'); w.C(x, 0, C.z1 + 0.5, 2.2, 0.9, 0.6, 'concrete'); }
  w.C(C.x0 - 0.5, 0, (C.z0 + C.z1) / 2, 0.6, 0.9, 4.4, 'concrete');
  for (const [x, z, f] of [[C.x0 + 2, C.z1 + 0.8, 's'], [C.x0 + 6, C.z0 - 0.8, 'n']]) G.dec('p_danger', x, 0.5, z + (f === 's' ? 0.012 : -0.012), f, 1.2, 0.7, { off: 0.004 });
  for (const [x, z] of [[C.x0 - 1.6, C.z0 - 1], [C.x0 - 1.6, C.z1 + 1], [C.x1 + 1.5, C.z0 - 0.2], [C.x1 + 1.5, C.z1 + 0.2]]) K.cone(x, z);
  for (let i = 0; i < 5; i++) G.inst('box', C.x0 + 0.5 + i * 1.6, -0.12, C.z0 + 0.5 + (i % 2) * 0.3, 1.4, 0.2, 1.0, '#4a4a48', Rn() * 6, 0.25 + Rn() * 0.2, Rn() * 0.3);
  for (let i = 0; i < 5; i++) G.inst('box', C.x0 + 1 + i * 1.5, -0.14, C.z1 - 0.5 - (i % 2) * 0.3, 1.3, 0.2, 1.0, '#4a4a48', Rn() * 6, -0.25 - Rn() * 0.2, Rn() * 0.3);
  for (let i = 0; i < 16; i++) rocks.push([C.x0 - 2 + Rn() * 12, 0.08, (Rn() < 0.5 ? C.z0 - 1.4 : C.z1 + 1.4) + (Rn() - 0.5) * 1.6, 0.14 + Rn() * 0.2]);
  K.crack(C.x0 - 3, -5, 4.5); K.crack(C.x1 + 3, -5, 4.5, 0, 2); K.crack(32, 0.5, 4, 0, 1);
  // street crater: fences and boards along the rim, debris fans out on the street
  K.fence(-67.4, -25.6, -63.6, -25.6, 1.3, '#a8a08a');   // what is left of the hoarding: the ramp head (x -63..-56) stays open
  G.dec('p_danger', -65.5, 0.8, -25.64, 'n', 1.4); G.inst('box', -60.5, 0.06, -26.4, 3.4, 0.08, 1.3, '#a8a08a', 0.3); G.inst('box', -57.6, 0.3, -25.2, 1.3, 0.08, 2.6, '#9a927c', 0.1, 0, 0.45); G.dec('p_keepout', -62.6, 0.8, 4.26, 's', 1.5);
  for (const [x, z] of [[-67.6, -20], [-67.6, -10], [-67.6, 0], [-54.4, -20], [-54.4, -10], [-54.4, 0]]) K.cone(x, z);
  for (let i = 0; i < 26; i++) rocks.push([-68 + Rn() * 14, 0.07, -27.5 + Rn() * 2 + (Rn() < 0.3 ? 31 : 0), 0.12 + Rn() * 0.22]);
  K.crack(-70, -6, 5); K.crack(-52, -14, 4, 0, 2); K.crack(-61, 6.4, 4.4, 0, 4);
  // vending machines, bins and bikes against walls
  K.vending(-47.3, -58, 'w', 'vm_red'); K.vending(59.44, 23.75, 'w', 'vm_blue'); K.vending(-23.55, -47.45, 's', 'vm_blue'); K.vending(47.2, -34.4, 'e', 'vm_red'); K.vending(62.55, -34.55, 'n', 'vm_red');
  K.bikes(-47.2, -34, 4, 'z', 31); K.bikes(57.2, -27, 3, 'z', 32); K.bikes(-56, 14.4, 4, 'x', 33); K.bikes(20.6, -47, 3, 'x', 34); K.bikes(57.3, 34.6, 4, 'z', 35);
  K.trash(-28.6, -52, 5, 21); K.trash(25.2, -60, 4, 22); K.trash(-47.2, -48, 4, 23); K.trash(57.2, -45, 5, 24); K.trash(-56.2, -28.4, 4, 25); K.trash(48.6, 44, 4, 26);
  K.crates(-25.2, -55, 3, 31); K.crates(25, -55.6, 4, 32); K.cardboard(-28.4, -34, 0, 11); K.cardboard(26.8, -40, 0, 12); K.bin(-27, -48.8, '#3a5a3a'); K.bin(27.2, -27.4, '#3a4a6a'); K.bin(49, 12, '#3a5a3a');
  // random small clutter in free spots (seeded: same every load)
  const free = (x, z, r) => { for (const b of w.phys.near(x, z, r)) if (b.y1 > 0.15 && b.y0 < 2) return false; return true; };
  const keep = [...w.rt.navMasks, RAMP, CRATER].map((r) => ({ x0: r.x0 - 2.5, z0: r.z0 - 2.5, x1: r.x1 + 2.5, z1: r.z1 + 2.5 }));
  const pts = [[53, 86, 6], [30, 86, 6], [-88, -58, 5], [10, -38, 7], [76, -20, 4], [-20, -88.5, 6], [88.5, 0, 7], [-44, 88.5, 6], [-88.5, -36, 6], [6, -42, 4]];
  let placed = 0;
  for (let i = 0; i < 900 && placed < 64; i++) {
    const x = (Rn() * 2 - 1) * (M_HALF - 4), z = (Rn() * 2 - 1) * (M_HALF - 4);
    if (metroHeight(x, z) !== 0 && !(Math.abs(z) < 8)) continue;
    if (keep.some((r) => inR(r, x, z)) || pts.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr)) continue;
    if (!free(x, z, 2.7)) continue;
    const k = Rn();
    if (k < 0.16) K.barrier(x, z, Rn() < 0.5);
    else if (k < 0.36) K.drum(x, z, 0, ['#2a4a6a', '#6a2a2a', '#3a4a2a', '#555'][Math.floor(Rn() * 4)]);
    else if (k < 0.52) K.bin(x, z, ['#3a5a3a', '#3a4a6a', '#5a5a58'][Math.floor(Rn() * 3)]);
    else if (k < 0.7) { w.C(x, 0, z, 1.2, 1.2, 1.2, 'wood'); if (Rn() < 0.4) w.lootAt('crate', x + 0.95, 0, z); }
    else if (k < 0.84) K.trash(x, z, 5, i);
    else if (k < 0.94) K.cardboard(x, z, 0, i);
    else { K.cone(x, z); K.cone(x + 0.7, z + 0.4); }
    placed++;
  }
}
