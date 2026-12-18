// ============================================================
// GREYZONE — map 1: 旧第七物流区画 (LOGISTICS ZONE 7), 330 m square.
// Hills, earth berms and a dry ravine with warehouse clusters, a container yard, a garrison,
// a radio tower and a freight station. Mostly outdoor, mid-to-long-range fights.
//
// buildOutskirts(world) is called from World.buildLayout (world.js). Geometry goes through
// World.B / wall / shell (merged batches + physics boxes) and the kit in outskirts-kit.js
// (merged non-box meshes, instanced props, fences, steel stairs, signs, decals).
// Points other systems rely on keep their coordinates: exfils (main.js / extract-rules.js),
// locked rooms (doors.js), boss spots and the office roof perch (bosses.js, boss-roster.js),
// the generator (-100,-96), the boss-raid cache (16,-26) and the street-lamp spots (weather.js).
// ============================================================
import * as THREE from 'three';
import { mulberry32 } from '../noise.js';
import { terrainH, onTerrain, HILLS, BERMS } from '../terrain.js';
import { addLockedRoom, ZONE7_LOCKED_ROOMS } from '../doors.js';
import { makeKit, D, WIN } from './outskirts-kit.js';
import { containerYard, garrison, checkpoint, railYard, fuelTanks, radioTower, ravine, nature } from './outskirts-b.js';

const HALF = 165;
const PI = Math.PI;
const SPAWN_NAMES = ['南東の林道', '北西の廃線', '東の外周道路', '南の駐車帯', '北の検問手前', '西の貨物ヤード裏', '東フェンス沿い', '東の給油所裏', '南の資材置場', '西の外周道路', '北西の排水路', '北東の砂利道'];

// ------------------------------------------------------------ ground tint (vertex colours of the terrain mesh)
// rect zones: [x0, z0, x1, z1, colour, strength]; paths: [points, halfWidth, colour, strength]
const ZONES = [
  [-140, -16, -68, 58, '#77766f', 0.75],     // container yard: grey gravel
  [-168, 103, -22, 123, '#5d564b', 0.85],    // rail ballast
  [-136, -136, -88, -88, '#84775c', 0.7],    // garrison: bare earth
  [0, 90, 40, 138, '#6b6a62', 0.7],          // tank farm
  [98, -34, 122, -10, '#7d7c74', 0.75],      // substation gravel
  [-36, -26, 46, 36, '#6f6c62', 0.6],        // central warehouse surroundings
  [110, 125, 148, 152, '#74726a', 0.6],      // radio tower compound
  [88, 92, 122, 126, '#6a6860', 0.6],        // gas station
  [92, 16, 130, 52, '#6c6a61', 0.65],        // garage street
  [-88, 86, -50, 106, '#6a675d', 0.6],       // goods shed
  [-88, -38, -48, -20, '#706d62', 0.6],      // storage row
  [8, -56, 44, -34, '#6f6b60', 0.6],         // B棟
  [76, -100, 108, -62, '#6e6b62', 0.5],      // office
];
const PATHS = [
  [[[-112, -88], [-112, -48]], 2.6, '#8a7c60', 0.85],
  [[[-88, -112], [-60, -118], [-6, -120]], 2.4, '#857860', 0.8],
  [[[-69, 2], [-48, -4], [-35, 0]], 2.2, '#857860', 0.8],
  [[[128, 64], [126, 100], [124, 126]], 2.4, '#857860', 0.8],
  [[[22, 64], [22, 92]], 2.6, '#7c7566', 0.8],
  [[[104, -56], [112, -36], [97, -22], [100, 16]], 2.2, '#857860', 0.75],
  [[[-69, 64], [-69, 88]], 2.6, '#7c7566', 0.8],
  [[[120, -64], [126, -96], [127, -116]], 1.8, '#857860', 0.8],
  [[[40, -38], [44, -20], [34, -8]], 2.0, '#857860', 0.7],
  [[[-52, -24], [-40, -10], [-34, -2]], 2.0, '#857860', 0.7],
  [[[-147, 122], [-150, 140], [-146, 152]], 1.8, '#857860', 0.7],
  [[[146, 146], [158, 158]], 1.8, '#857860', 0.8],
  [[[-130, -136], [-130, -158]], 2.2, '#857860', 0.8],
  [[[-104, -16], [-104, -40]], 2.6, '#7c7566', 0.8],
  [[[145, -116], [158, -112]], 1.8, '#857860', 0.8],
];
const _zc = ZONES.map((z) => new THREE.Color(z[4])), _pc = PATHS.map((p) => new THREE.Color(p[2]));
const sm = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Tint the base ground colour `c` (THREE.Color, in place) at (x, z): worn yards, gravel, dirt tracks. */
export function groundTint(x, z, c) {
  for (let i = 0; i < ZONES.length; i++) {
    const Z = ZONES[i];
    const d = Math.min(x - Z[0], Z[2] - x, z - Z[1], Z[3] - z);
    if (d > -3) c.lerp(_zc[i], Z[5] * sm((d + 3) / 5));
  }
  for (let i = 0; i < PATHS.length; i++) {
    const [pts, hw, , k] = PATHS[i];
    let best = 1e9;
    for (let j = 1; j < pts.length; j++) {
      const ax = pts[j - 1][0], az = pts[j - 1][1], dx = pts[j][0] - ax, dz = pts[j][1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d < best) best = d;
    }
    if (best < hw + 2) c.lerp(_pc[i], k * sm(1 - (best - hw * 0.4) / (hw * 0.6 + 2)));
  }
  return c;
}

// rectangles kept free of random scatter / foliage (paved or hand-dressed areas)
export const PAVED = [
  [-6, -HALF, 6, HALF], [-HALF, 55, HALF, 65], [-HALF, -49, -5, -39], [5, -65, HALF, -55],
  [-36, -26, 46, 36], [78, -100, 108, -64], [92, 16, 130, 52], [88, 64, 122, 126], [-140, -16, -68, 58],
  [-136, -136, -88, -86], [-170, 102, -22, 140], [0, 90, 40, 138], [110, 125, 148, 152], [98, -34, 122, -10],
  [-88, 86, -50, 106], [-88, -40, -48, -20], [8, -56, 44, -34], [-12, -165, 16, -130],
];
const inPaved = (x, z, m = 0) => PAVED.some((r) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m);

// ============================================================ build
export function buildOutskirts(w) {
  const K = makeKit(w);
  K.inPaved = inPaved;
  roads(w, K);
  perimeter(w, K);
  warehouse(w, K);
  office(w, K);
  shedB(w, K);
  storageRow(w, K);
  substation(w, K);
  containerYard(w, K);
  garrison(w, K);
  checkpoint(w, K);
  garages(w, K);
  gasStation(w, K);
  railYard(w, K);
  fuelTanks(w, K);
  radioTower(w, K);
  for (const r of ZONE7_LOCKED_ROOMS) addLockedRoom(w, r);   // keys & locked rooms (doors.js)
  lockedRoomDressing(w, K);
  ravine(w, K);
  fields(w, K);
  utilities(w, K);
  scatter(w, K);
  nature(w, K);
  K.finalize();

  w.extracts = [
    { name: '北検問所', x: 0, z: -162, r: 4.5 },
    { name: '西フェンスの破れ目', x: -163, z: -42, r: 3.5 },
    { name: '貨物線路の踏切', x: -163, z: 116, r: 4.5 },
    { name: '無線塔下の抜け道', x: 162, z: 160, r: 3.5 },
  ];
  w.playerSpawns = [
    { x: 150, z: -150, yaw: PI * 0.75 }, { x: -150, z: 150, yaw: -PI * 0.25 }, { x: 155, z: 40, yaw: PI / 2 },
    { x: -40, z: 158, yaw: 0 }, { x: 60, z: -155, yaw: PI }, { x: -158, z: 70, yaw: -PI / 2 },
    { x: 158, z: -85, yaw: PI / 2 }, { x: 158, z: 95, yaw: PI / 2 }, { x: 85, z: 158, yaw: 0 },
    { x: -158, z: 5, yaw: -PI / 2 }, { x: -50, z: -158, yaw: PI }, { x: 115, z: -158, yaw: PI },
  ];
  for (const [i, s] of w.playerSpawns.entries()) s.name = SPAWN_NAMES[i] || `地点${i + 1}`;
  w.pois.push(
    { x: -2, z: 6 }, { x: -20, z: 30 }, { x: 20, z: -18 }, { x: 92, z: -70 }, { x: 78, z: -104 }, { x: -104, z: 22 }, { x: -90, z: 0 }, { x: -120, z: 45 },
    { x: -112, z: -112 }, { x: -100, z: -112 }, { x: 0, z: -140 }, { x: 108, z: 34 }, { x: 104, z: 90 }, { x: 115, z: 112 }, { x: -90, z: 110 }, { x: -69, z: 96 },
    { x: 26, z: 100 }, { x: 44, z: 135 }, { x: 124, z: 134 }, { x: 50, z: 50 }, { x: -40, z: -60 }, { x: 40, z: -60 }, { x: 0, z: 70 }, { x: 140, z: -20 },
    { x: 26, z: -45 }, { x: -68, z: -37 }, { x: 96, z: -22 }, { x: -140, z: 134 }, { x: -36, z: -112 },
  );
}

// ------------------------------------------------------------ roads
function roads(w, K) {
  const R = mulberry32(311);
  const A = (x0, z0, x1, z1) => w.B(x0, 0, z0, x1, 0.03, z1, 'asphalt', { collide: false, uvs: 0.12 });
  const G = (x0, z0, x1, z1, col = '#8f8a7c') => w.B(x0, 0, z0, x1, 0.018, z1, 'ogravel', { collide: false, color: col });
  const L = (x0, z0, x1, z1, col = '#c8c090') => w.B(x0, 0.03, z0, x1, 0.036, z1, 'paint', { collide: false, color: col });
  // main roads (same footprints as before; the north-south road now stops at the warehouse aprons)
  A(-5, -HALF, 5, -24); A(-5, 34, 5, 56); A(-5, 64, 5, HALF);
  A(-HALF, 56, HALF, 64);
  A(-HALF, -48, -5, -40);
  A(5, -64, HALF, -56);
  // gravel shoulders
  for (const [z0, z1] of [[-HALF, -64], [-56, -24], [34, 56], [64, HALF]]) { G(5, z0, 6.3, z1); if (!(z0 < -40 && z1 > -48)) G(-6.3, z0, -5, z1); }
  G(-6.3, -HALF, -5, -48); G(-6.3, -40, -5, -24);
  G(-HALF, 54.7, -5, 56); G(5, 54.7, HALF, 56); G(-HALF, 64, -5, 65.3); G(5, 64, HALF, 65.3);
  G(-HALF, -49.3, -6.3, -48); G(-HALF, -40, -6.3, -38.7); G(6.3, -65.3, HALF, -64); G(6.3, -56, HALF, -54.7);
  // centre dashes (worn: some missing) + faded edge lines
  for (let z = -HALF + 4; z < HALF; z += 9) { if ((z > -28 && z < 34) || R() < 0.22) continue; L(-0.12, z, 0.12, z + 4); }
  for (let x = -HALF + 4; x < HALF; x += 9) if (R() > 0.2) L(x, 59.88, x + 4, 60.12);
  for (let x = -HALF + 4; x < -8; x += 9) if (R() > 0.3) L(x, -44.1, x + 4, -43.9);
  for (let x = 9; x < HALF; x += 9) if (R() > 0.3) L(x, -60.1, x + 4, -59.9);
  for (let x = -HALF + 2; x < HALF - 12; x += 14) { if (R() < 0.6) L(x, 56.35, x + 8 + R() * 5, 56.47, '#a8a490'); if (R() < 0.6) L(x, 63.53, x + 8 + R() * 5, 63.65, '#a8a490'); }
  // junction stop lines + a zebra crossing
  L(-4.6, 53.2, -0.3, 53.6, '#b8b4a0'); L(0.3, 66.4, 4.6, 66.8, '#b8b4a0'); L(-4.6, -38.2, -0.3, -37.8, '#b8b4a0'); L(0.3, -66.6, 4.6, -66.2, '#b8b4a0');
  for (let i = 0; i < 7; i++) L(-4.4 + i * 1.3, 47, -3.8 + i * 1.3, 50, '#b0ac98');
  // wear: tyre tracks, cracks and damp patches
  for (let i = 0; i < 46; i++) {
    const k = R();
    if (k < 0.3) { const z = -150 + R() * 300; if (z > -26 && z < 36) continue; K.stain(2, (R() - 0.5) * 5, z, 2.6, 9 + R() * 8, (R() - 0.5) * 0.12, 0.045, 0.7); }
    else if (k < 0.55) K.stain(2, -150 + R() * 300, 60 + (R() - 0.5) * 4, 2.6, 9 + R() * 8, PI / 2 + (R() - 0.5) * 0.12, 0.045, 0.7);
    else if (k < 0.8) { const onNS = R() < 0.5, a = -150 + R() * 300; if (onNS && a > -26 && a < 36) continue; K.stain(3, onNS ? (R() - 0.5) * 6 : a, onNS ? a : 60 + (R() - 0.5) * 5, 4 + R() * 3, 4 + R() * 3, R() * 6, 0.045, 0.85); }
    else { const a = 10 + R() * 150; K.stain(R() < 0.5 ? 3 : 0, a, -60 + (R() - 0.5) * 5, 4 + R() * 3, 4 + R() * 3, R() * 6, 0.045, 0.8); }
  }
  for (let i = 0; i < 12; i++) K.stain(0, -150 + R() * 140, -44 + (R() - 0.5) * 5, 3 + R() * 4, 3 + R() * 4, R() * 6, 0.045, 0.7);
}

// ------------------------------------------------------------ perimeter wall
function perimeter(w, K) {
  const R = mulberry32(912);
  const h = 3.4, t = 0.35;
  const panelGap = (axis, fixed, a0, a1, gaps) => {
    const ops = gaps.map((g) => ({ at: g.at, w: g.w, y0: 0, y1: 99 }));
    w.wall(axis, fixed, a0, a1, 0, h, t, 'concreteDark', ops);
    for (let a = a0; a < a1; a += 6) {
      if (gaps.some((g) => Math.abs(a - g.at) < g.w / 2 + 0.3)) continue;
      if (axis === 'x') w.C(a, 0, fixed, 0.5, h + 0.3, 0.5, 'concrete'); else w.C(fixed, 0, a, 0.5, h + 0.3, 0.5, 'concrete');
    }
    // razor wire on top (two strands on angled brackets) — split at the gaps
    let cur = a0;
    const wire = (s0, s1) => {
      if (s1 - s0 < 1) return;
      for (const [dy, off] of [[0.28, 0.12], [0.5, 0.22]]) {
        const inward = fixed > 0 ? -off : off;
        if (axis === 'x') w.B(s0, h + dy, fixed + inward - 0.02, s1, h + dy + 0.035, fixed + inward + 0.02, 'rust', { collide: false });
        else w.B(fixed + inward - 0.02, h + dy, s0, fixed + inward + 0.02, h + dy + 0.035, s1, 'rust', { collide: false });
      }
    };
    for (const g of gaps.slice().sort((p, q) => p.at - q.at)) { wire(cur, g.at - g.w / 2); cur = g.at + g.w / 2; }
    wire(cur, a1);
    // grime streaks + the odd warning plate on the inner face
    const out = fixed > 0 ? -1 : 1;
    for (let a = a0 + 5; a < a1 - 5; a += 7 + R() * 9) {
      if (gaps.some((g) => Math.abs(a - g.at) < g.w / 2 + 3)) continue;
      K.streak(axis, fixed + out * t / 2, a - 1.5 - R() * 2, a + 1.5 + R() * 2, h - 1.6 - R() * 1.4, h, out, 0.55 + R() * 0.4);
    }
  };
  panelGap('x', -HALF, -HALF, HALF, [{ at: 0, w: 10 }]);      // north (checkpoint)
  panelGap('x', HALF, -HALF, HALF, []);
  panelGap('z', -HALF, -HALF, HALF, [{ at: -42, w: 2.4 }, { at: 116, w: 8 }]); // west (breach + rail)
  panelGap('z', HALF, -HALF, HALF, [{ at: 160, w: 2.4 }]);
  // block the gaps beyond (outside walls so the player cannot leave)
  w.B(-6, 0, -HALF - 14, 6, 4, -HALF - 13, 'concreteDark');
  w.B(-HALF - 14, 0, -48, -HALF - 13, 4, -36, 'concreteDark');
  w.B(-HALF - 14, 0, 108, -HALF - 13, 4, 124, 'concreteDark');
  w.B(HALF + 13, 0, 152, HALF + 14, 4, 168, 'concreteDark');
  for (const [x0, z0, x1, z1] of [[-6, -HALF - 14, -5, -HALF], [5, -HALF - 14, 6, -HALF], [-HALF - 14, -44, -HALF, -43], [-HALF - 14, -41, -HALF, -40], [-HALF - 14, 111, -HALF, 112], [-HALF - 14, 120, -HALF, 121], [HALF, 158, HALF + 14, 159], [HALF, 161, HALF + 14, 162]]) {
    w.B(x0, 0, z0, x1, 4, z1, 'concreteDark');
  }
  // warning plates (inner faces)
  for (const x of [-120, -60, 60, 120]) { K.sign('立入禁止', x, 2.3, -HALF + 0.2, 's', 2.0, 'red', 'RESTRICTED AREA'); K.sign('立入禁止', x, 2.3, HALF - 0.2, 'n', 2.0, 'red', 'RESTRICTED AREA'); }
  for (const z of [-110, 0, 60]) { K.sign('第七物流区画', -HALF + 0.2, 2.3, z, 'e', 2.4, 'white', 'LOGISTICS ZONE 7'); K.sign('第七物流区画', HALF - 0.2, 2.3, z + 20, 'w', 2.4, 'white', 'LOGISTICS ZONE 7'); }
  // west breach: the fallen panel and rubble beside the hole
  K.rbox('omatte', -162.2, 0.35, -45.6, 2.6, 0.3, 3.2, 0.25, '#6a6a66', 0.22, 0.1);
  w.B(-163.4, 0, -47.2, -161.0, 0.55, -44.2, 'concrete', { visible: false });
  for (let i = 0; i < 9; i++) K.rbox('omatte', -163.5 + R() * 3.5, 0.12 + R() * 0.1, -40.2 + R() * 2.4 + (R() < 0.5 ? 0 : -6.5), 0.3 + R() * 0.5, 0.2 + R() * 0.2, 0.3 + R() * 0.5, R() * 3, '#74726c', R() * 0.4, R() * 0.4);
  // SE gap: bent sheet-metal leaf
  K.rbox('ometal', 163.6, 1.2, 157.6, 0.06, 2.4, 1.6, 0.5, '#6b5a4a');
}

// ------------------------------------------------------------ central warehouse (A棟)
function warehouse(w, K) {
  const x0 = -33, x1 = 29, z0 = -10, z1 = 22, h = 9.5, TOP = h + 0.3;
  const WC = '#9fb0b0', WD = '#4f6468', FR = '#2c3032';
  const big = (at, wd = 7, hh = 4.6) => ({ at, w: wd, y0: 0, y1: hh });
  const hi = (at) => ({ at, w: 3, y0: 6.6, y1: 8.4 });
  const opsN = [big(-2, 9), big(-20), big(14), D(-29), D(24)], opsS = [big(-2, 9), D(-22), D(20)], opsW = [D(0)], opsE = [big(6, 8)];
  K.shell(x0, z0, x1, z1, 0, h, {
    mat: 'container', color: WC, uvs: 0.4, t: 0.3, roofMat: 'metal',
    ops: { n: [...opsN, hi(-26), hi(-11), hi(6), hi(22)], s: [...opsS, hi(-12), hi(8), hi(25)], w: [...opsW, hi(12), hi(-6)], e: [...opsE, hi(-4), hi(16)] },
  });
  // concrete plinth + dark eave band (visual trim, broken at the doors)
  const trim = { collide: false };
  w.wall('x', z0, x0 - 0.21, x1 + 0.21, 0, 1.1, 0.42, 'concrete', opsN, trim); w.wall('x', z1, x0 - 0.21, x1 + 0.21, 0, 1.1, 0.42, 'concrete', opsS, trim);
  w.wall('z', x0, z0, z1, 0, 1.1, 0.42, 'concrete', opsW, trim); w.wall('z', x1, z0, z1, 0, 1.1, 0.42, 'concrete', opsE, trim);
  const band = { collide: false, color: WD, uvs: 0.4 };
  w.wall('x', z0, x0 - 0.19, x1 + 0.19, 8.75, 0.75, 0.38, 'container', [], band); w.wall('x', z1, x0 - 0.19, x1 + 0.19, 8.75, 0.75, 0.38, 'container', [], band);
  w.wall('z', x0, z0, z1, 8.75, 0.75, 0.38, 'container', [], band); w.wall('z', x1, z0, z1, 8.75, 0.75, 0.38, 'container', [], band);
  for (const o of opsN) K.frame('x', z0, o.at, o.w, 0, o.y1, -1, FR, o.w > 3 ? 0.25 : 0.1);
  for (const o of opsS) K.frame('x', z1, o.at, o.w, 0, o.y1, 1, FR, o.w > 3 ? 0.25 : 0.1);
  K.frame('z', x0, 0, 1.4, 0, 2.3, -1, FR, 0.1); K.frame('z', x1, 6, 8, 0, 4.6, 1, FR, 0.25);
  // roller shutters: north-west bay almost shut (crawl gap), north-east bay half open
  w.B(-23.5, 1.25, z0 - 0.06, -16.5, 4.6, z0 + 0.06, 'metal'); w.B(10.5, 2.7, z0 - 0.06, 17.5, 4.6, z0 + 0.06, 'metal');
  w.B(-6.5, 3.9, z1 - 0.06, 2.5, 4.6, z1 + 0.06, 'metal');
  // door canopies + bollards
  for (const at of [-2, 14]) {
    w.B(at - 5.2, 4.95, z0 - 3.2, at + 5.2, 5.13, z0 - 0.15, 'paint', { color: '#3b4244' });
    for (const s of [-4.6, 4.6]) K.beam('ometal', at + s, 6.6, z0 - 0.2, at + s, 5.13, z0 - 3.0, 0.07, '#3b4244');
  }
  for (const [bx, bz] of [[-6.9, -10.9], [2.9, -10.9], [10.1, -10.9], [17.9, -10.9], [-6.9, 22.9], [2.9, 22.9]]) K.bollard(bx, bz);
  K.sign('第七物流 中央倉庫', -2, 7.5, z0 - 0.2, 'n', 7, 'blue', 'ZONE 7 CENTRAL WAREHOUSE — A'); K.sign('第七物流 中央倉庫', -2, 7.6, z1 + 0.2, 's', 7, 'blue', 'ZONE 7 CENTRAL WAREHOUSE — A');
  K.sign('搬入口 2', 14, 5.5, z0 - 3.25, 'n', 2.4, 'warn'); K.sign('搬入口 1', -2, 5.5, z0 - 3.25, 'n', 2.4, 'warn'); K.sign('搬入口 3', -20, 5.2, z0 - 0.2, 'n', 2.4, 'warn');
  // grime
  for (const [a, b] of [[-31, -25], [-14, -8], [4, 9], [19, 27]]) { K.streak('x', z0 - 0.155, a, b, 5.0, 8.75, -1, 0.8); K.streak('x', z1 + 0.155, a + 2, b + 3, 4.6, 8.75, 1, 0.8); }
  for (const [a, b] of [[-8, -2], [8, 14], [15, 21]]) { K.streak('z', x0 - 0.155, a, b, 5.2, 8.75, -1, 0.8); }
  // downpipes
  for (const [px, pz] of [[x0 - 0.3, z0 - 0.3], [x1 + 0.3, z0 - 0.3], [x0 - 0.3, z1 + 0.3], [x1 + 0.3, z1 + 0.3], [-2 - 9, z0 - 0.3], [9, z1 + 0.3]]) K.cyl('ometal', px, 0, pz, px, h, pz, 0.08, '#566', 6);

  // ---- aprons
  const A = (ax0, az0, ax1, az1) => w.B(ax0, 0, az0, ax1, 0.03, az1, 'asphalt', { collide: false, uvs: 0.12 });
  A(-33, -24, -5, -10.3); A(5, -24, 29, -10.3); A(-5, -24, 5, -10.3); A(-33, 22.3, 29, 34);
  w.B(29.3, 0, -8, 44, 0.035, 20, 'concrete', { collide: false });
  for (const x of [-27, -23.5, -16.5, -13, 7, 10.5, 17.5, 21]) w.B(x - 0.06, 0.03, -23, x + 0.06, 0.036, -11, 'paint', { collide: false, color: '#b8b090' });
  for (let i = 0; i < 6; i++) w.B(-31 + i * 4.5, 0.03, 26.5, -30.88 + i * 4.5, 0.036, 33.5, 'paint', { collide: false, color: '#a8a490' });
  K.stain(0, -18, -16, 6, 5, 0.4); K.stain(0, 16, -18, 5, 7, 1.2); K.stain(2, -2, -17, 2.8, 12, 0); K.stain(0, 10, 28, 7, 5, 2); K.stain(3, -22, 29, 6, 6, 1); K.stain(2, -2, 28, 2.8, 11, 0.05);
  K.veh(-20, -17.3, 2, 'trailer', { color: '#b0b4b0' });           // backed onto the shut bay
  K.veh(22.5, -18.5, 1, 'boxtruck', { color: '#3a4a5a' });
  K.veh(-14, 28.5, 1, 'forklift');
  for (const [px, pz, n, ld] of [[9, 26.5, 1, 1.1], [10.4, 26.5, 2, 0.8], [9, 28, 3, 0], [12, 28.2, 1, 1.3], [14, 26.6, 4, 0]]) K.pallet(px, pz, n, ld, ld > 1 ? '#7a8088' : '#9a8f78');
  w.lootAt('crate', 10.6, 0.45, 28.1);
  K.pallet(10.6, 28.1, 3, 0);
  K.dumpster(26, 24, 'x'); K.dumpster(23.6, 24, 'x', '#34506a');
  for (const [dx, dz, c] of [[-30, 24, '#2a4a6a'], [-30.7, 24.3, '#6a2a2a'], [-30.2, 25, '#555']]) K.drum(dx, dz, c);
  K.tyres(-27.5, 23.6, 4);

  // ---- roof: parapet, skylights, plant
  const PP = (ax0, az0, ax1, az1) => w.B(ax0, TOP, az0, ax1, TOP + 0.6, az1, 'container', { color: WD, uvs: 0.4 });
  PP(x0 - 0.3, z0 - 0.3, x1 + 0.3, z0 - 0.05); PP(x0 - 0.3, z1 + 0.05, x1 + 0.3, z1 + 0.3);
  PP(x0 - 0.3, z0 - 0.05, x0 - 0.05, 16.7); PP(x0 - 0.3, 19.5, x0 - 0.05, z1 + 0.05);
  PP(x1 + 0.05, z0 - 0.05, x1 + 0.3, 1.0); PP(x1 + 0.05, 3.0, x1 + 0.3, z1 + 0.05);
  for (const sx of [-24, -10, 6, 20]) for (const sz of [0, 12]) {
    w.B(sx - 2, TOP, sz - 0.8, sx + 2, TOP + 0.45, sz + 0.8, 'paint', { color: '#8a979a' });
    w.B(sx - 1.85, TOP + 0.45, sz - 0.65, sx + 1.85, TOP + 0.5, sz + 0.65, 'oglass', { collide: false });
  }
  for (const [ux, uz, uw, ud, uh] of [[-28, -6, 2.6, 1.5, 1.7], [10, -6.5, 2.2, 1.4, 1.5], [23, 17, 2.4, 1.4, 1.6], [-3, 6, 1.6, 1.6, 1.2]]) {
    w.C(ux, TOP, uz, uw, uh, ud, 'metal');
    w.C(ux, TOP + uh, uz, uw * 0.6, 0.12, ud * 0.6, 'paint', { color: '#2a2c2d', collide: false });
    K.cyl('ometal', ux + uw / 2, TOP + 0.3, uz, ux + uw / 2 + 2.5, TOP + 0.3, uz, 0.12, '#7a8082', 6);
  }
  for (const [vx, vz] of [[-16, 17], [0, -6], [16, 6], [-30, 9]]) { K.cyl('ometal', vx, TOP, vz, vx, TOP + 1.0, vz, 0.22, '#8a9092', 10); K.mesh('ometal', 'cone8', vx, TOP + 1.15, vz, 0.42, 0.35, 0.42, '#6a7072'); w.C(vx, TOP, vz, 0.44, 1.0, 0.44, 'metal', { visible: false }); }
  w.lootAt('toolbox', 23, TOP, 15.4, 0.3);

  // ---- roof access 1: steel stairs on the west wall
  const sx = -34.15;
  K.stair(sx, 2.5, 's', 1.6, 0, 4.9, { rails: 'w' });
  K.deck(-34.95, 8.8, -33.35, 10.4, 4.9, 'w');
  K.stair(sx, 10.4, 's', 1.6, 4.9, TOP, { rails: 'w' });
  K.deck(-34.95, 16.7, -33.3, 19.5, TOP, 'ws');
  for (const [px, pz, ph] of [[-34.85, 8.9, 4.82], [-34.85, 10.3, 4.82], [-34.85, 16.8, TOP - 0.08], [-34.85, 19.4, TOP - 0.08]]) w.C(px, 0, pz, 0.14, ph, 0.14, 'paint', { color: '#3c403e' });
  // ---- east lean-to (covered dock) + roof access 2
  w.B(29.15, 5.0, -6, 41, 5.2, 18, 'metal');
  w.B(29.15, 4.7, 17.75, 41, 5.0, 18, 'paint', { color: WD, collide: false }); w.B(29.15, 4.7, -6, 41, 5.0, -5.75, 'paint', { color: WD, collide: false }); w.B(40.75, 4.7, -6, 41, 5.0, 18, 'paint', { color: WD, collide: false });
  for (const pz of [-5.6, 2.2, 10, 17.6]) { w.C(40.6, 0, pz, 0.3, 5.0, 0.3, 'paint', { color: '#3b4244' }); w.C(40.6, 0, pz, 0.5, 0.8, 0.5, 'concrete'); }
  for (const pz of [-5.6, 6, 17.6]) K.beam('ometal', 29.3, 4.85, pz, 40.6, 4.85, pz, 0.14, '#3b4244', 0.3);
  K.stair(41.9, 18, 'n', 1.6, 0, 5.2);
  K.deck(41, 9.8, 42.7, 11.4, 5.2, 'ne');
  for (const pz of [9.9, 11.3]) w.C(42.6, 0, pz, 0.14, 5.12, 0.14, 'paint', { color: '#3c403e' });
  K.stair(30.15, -5, 's', 1.6, 5.2, TOP, { rails: 'e' });
  K.deck(29.3, 1.0, 30.95, 3.0, TOP, 'es');
  for (const pz of [1.1, 2.9]) w.C(30.85, 5.2, pz, 0.12, TOP - 5.28, 0.12, 'paint', { color: '#3c403e' });
  K.veh(36, 9, 2, 'truck');
  for (const [px, pz, n, ld] of [[31.5, -4, 2, 1.0], [33, -4.2, 1, 1.4], [38.5, -3.5, 3, 0.6], [31.2, 15.6, 4, 0], [32.8, 16, 1, 1.2]]) K.pallet(px, pz, n, ld);
  K.crate(39.2, 15.6, 1.2); K.crate(39.2, 14.3, 1.0);
  w.lootAt('crate', 37.8, 0, 16.4, 0.3);
  K.sign('荷捌き場', 35, 4.85, 18.05, 's', 2.6, 'warn', 'LOADING');

  // ---- interior
  const rack = (rx, rz, len, col = '#2f5a8a') => {
    for (let i = 0; i <= len + 0.01; i += len / Math.round(len / 2.7)) { w.C(rx + i, 0, rz - 0.55, 0.1, 4.4, 0.1, 'paint', { color: col }); w.C(rx + i, 0, rz + 0.55, 0.1, 4.4, 0.1, 'paint', { color: col }); }
    for (const y of [0.15, 1.6, 3.0, 4.3]) w.B(rx, y, rz - 0.6, rx + len, y + 0.08, rz + 0.6, 'paint', { color: y < 0.5 ? '#c07020' : '#d08a2a', collide: true });
    w.B(rx, 0, rz - 0.6, rx + len, 1.6, rz + 0.6, 'wood', { visible: false, noBullet: true });   // bots can't path through racks
    for (let i = 0.4; i < len - 0.8; i += 1.4) for (const y of [0.23, 1.68, 3.08]) {
      const r = w.rnd();
      if (r < 0.5) w.C(rx + i + 0.5, y, rz, 1.0 + w.rnd() * 0.3, 0.6 + w.rnd() * 0.6, 0.9, 'wood', { collide: false });
      else if (r < 0.72) w.C(rx + i + 0.5, y, rz, 0.9, 0.5 + w.rnd() * 0.5, 0.8, 'paint', { collide: false, color: ['#a08660', '#8a7a5e', '#6f7a84', '#8c5a48'][Math.floor(w.rnd() * 4)] });
    }
  };
  for (const rz of [-5, 1, 7]) rack(-28, rz, 18);
  rack(6, 4, 16); rack(6, 10, 16); rack(6, -2, 8.1, '#3a6a4a');
  w.lootAt('crate', -23, 1.68, -5); w.lootAt('crate', 10, 1.68, 4); w.lootAt('toolbox', -14, 1.68, 7);
  w.lootAt('crate', -12.5, 0, 9.2, 0.2); w.lootAt('weaponbox', -19, 0, 8.7, 0.1);
  // steel columns + roof trusses
  for (const cxn of [-8.5, 4.5]) for (const czn of [-3, 6, 15]) { w.C(cxn, 0, czn, 0.34, h, 0.34, 'paint', { color: '#6a3c30' }); w.C(cxn, 0, czn, 0.6, 0.25, 0.6, 'concrete', { collide: false }); }
  for (const tx of [-24, -8.5, 4.5, 20]) {
    w.B(tx - 0.1, 8.5, z0 + 0.15, tx + 0.1, 8.66, z1 - 0.15, 'paint', { color: '#5a4038', collide: false });
    w.B(tx - 0.1, 9.3, z0 + 0.15, tx + 0.1, 9.46, z1 - 0.15, 'paint', { color: '#5a4038', collide: false });
    for (let tz = z0 + 2; tz < z1 - 1; tz += 4) { K.beam('ometal', tx, 8.6, tz, tx, 9.4, tz + 2, 0.08, '#5a4038'); K.beam('ometal', tx, 9.4, tz + 2, tx, 8.6, tz + 4, 0.08, '#5a4038'); }
  }
  // mezzanine office (north-east corner)
  const mx0 = 17, mz0 = -9, mx1 = 28.7, mz1 = 0, my = 3.6;
  for (const [px, pz] of [[mx0, mz1], [mx0 + 5.5, mz1], [mx0, mz0 + 4], [mx1 - 0.2, mz1]]) w.C(px, 0, pz, 0.3, my - 0.25, 0.3, 'paint', { color: '#555' });
  w.B(mx0, my - 0.25, mz0, mx1, my, mz1, 'concrete');
  w.shell(mx0 + 0.2, mz0 + 0.2, mx1, mz1 - 3, my, 2.7, { mat: 'concrete', t: 0.15, floor: false, ops: { s: [{ at: mx0 + 2.5, w: 1.1, y0: 0, y1: 2.1 }, { at: mx0 + 7, w: 2.5, y0: 1.0, y1: 2.0 }], w: [{ at: mz0 + 3, w: 2, y0: 1, y1: 2 }] } });
  K.rail('x', mz1 - 0.04, mx0, 25.75, my); K.rail('x', mz1 - 0.04, 27.45, mx1 - 0.15, my); K.rail('z', mx0 + 0.04, -1.0, mz1, my);
  K.stair(26.6, 4.5, 'n', 1.6, 0, my);
  w.lootAt('filing', mx0 + 2.0, my, mz0 + 0.75); w.lootAt('computer', mx0 + 6.2, my + 0.75, mz0 + 0.95);
  w.C(mx0 + 6.2, my, mz0 + 1.0, 1.8, 0.75, 0.8, 'wood');
  w.lootAt('safe', mx1 - 1.0, my, mz0 + 4.5);
  w.C(mx1 - 1.2, my, mz0 + 0.8, 1.6, 1.9, 0.5, 'paint', { color: '#4a5560' });
  K.sign('事務室', mx0 + 2.5, my + 2.4, mz1 - 2.9, 's', 1.2, 'white');
  // catwalk loop at +5.0 m: mezzanine → north wall → west wall → roof of the (locked) management office
  const cy = 5.0;
  K.stair(mx0, -1.8, 'w', 1.5, my, cy, { rails: 'ns' });
  K.deck(13.6, -9.85, 15.2, -1.05, cy, 's'); K.rail('z', 13.64, -8.35, -1.05, cy); K.rail('z', 15.16, -9.85, -2.55, cy);
  K.deck(-31.35, -9.85, 13.6, -8.35, cy, 's');
  K.deck(-32.85, -9.85, -31.35, 11.7, cy, ''); K.rail('z', -31.39, -8.35, 11.7, cy);
  K.stair(-32.1, 13.8, 'n', 1.5, 3.45, cy, { rails: 'e' });
  for (let hx = -28; hx < 13; hx += 6.5) K.beam('ometal', hx, cy, -8.4, hx, h, -8.4, 0.05, '#3c403e');
  for (let hz = -4; hz < 11; hz += 5) K.beam('ometal', -31.4, cy, hz, -31.4, h, hz, 0.05, '#3c403e');
  K.rail('x', 13.94, -31.3, -26.7, 3.45); K.rail('z', -24.94, 13.9, 22.0, 3.45);
  K.crate(-26, 13.2, 1.2); K.crate(-26, 13.2, 1.2, 1.2); K.crate(-27.3, 13.2, 1.2); K.crate(-28.5, 13.25, 0.6);
  w.lootAt('toolbox', -32.2, cy, 4, PI / 2);
  w.C(-28, 3.45, 20.5, 1.4, 0.9, 1.0, 'wood'); w.C(-30.5, 3.45, 17, 1.1, 1.1, 1.1, 'wood');
  // break room (south-east corner)
  w.wall('x', 15, 17, 29, 0, 3.0, 0.2, 'concrete', [D(22, 1.2, 2.2)]);
  w.wall('z', 17, 15.1, 22, 0, 3.0, 0.2, 'concrete', [WIN(18.5, 2.2, 1.0, 2.1)]);
  w.B(16.9, 3.0, 14.9, 29, 3.16, 22, 'concrete');
  (w.rooms ||= []).push({ x0: 17, z0: 15, x1: 29, z1: 22, y0: 0, h: 3 });
  w.C(25, 0, 18.5, 2.2, 0.75, 1.0, 'wood'); w.C(25, 0, 17.4, 1.8, 0.45, 0.4, 'paint', { color: '#5a4a3a' }); w.C(25, 0, 19.6, 1.8, 0.45, 0.4, 'paint', { color: '#5a4a3a' });
  w.B(28.3, 0, 15.3, 28.8, 1.9, 18.2, 'paint', { color: '#4a5a6a' });   // lockers
  for (let i = 0; i < 5; i++) w.B(28.28, 0.05, 15.36 + i * 0.57, 28.3, 1.85, 15.36 + i * 0.57 + 0.5, 'paint', { color: '#3c4a58', collide: false });
  w.lootAt('jacket', 27.6, 0, 19.4, 0.6); w.lootAt('medcase', 28.3, 0, 21.2, PI / 2);
  K.sign('休憩室', 22, 2.6, 14.88, 'n', 1.2, 'white');
  for (const [bx, bz, s] of [[19, 3.4, 16.5], [20.4, 3.4, 16.8], [18.6, 3.4, 18.2]]) w.C(bx, 3.16, s, 1.0, 0.7, 1.0, 'wood', { collide: false });
  // floor dressing
  w.container(9, 17, 'x', 6.1, '#22508a');
  w.B(3.6, 0, -9.6, 9.4, 0.9, -8.7, 'wood'); w.B(3.6, 0.9, -9.6, 9.4, 0.94, -8.7, 'paint', { color: '#3a3d3c', collide: false });
  for (const [px, pz, n, ld] of [[-14, -8.4, 1, 1.2], [-12.6, -8.4, 2, 0.9], [-30.5, -6.5, 1, 1.4], [-30.5, -5, 3, 0], [21, -7.5, 1, 1.1], [22.4, -7.4, 2, 0.7], [-3, 19.5, 1, 1.3], [-22.5, 11, 2, 0.8]]) K.pallet(px, pz, n, ld, ['#8a8474', '#7a8088', '#9a7a5a'][Math.floor(w.rnd() * 3)]);
  K.crate(19.5, -5.2, 1.2); K.crate(-9.5, 19.6, 1.1); K.crate(-9.5, 19.6, 0.9, 1.1);
  K.veh(1.5, -5.5, 3, 'forklift');
  for (const [dx, dz, c] of [[-31.8, 1.8, '#2a4a6a'], [-31.8, 2.5, '#3a4a2a'], [27.8, 12.4, '#6a2a2a']]) K.drum(dx, dz, c);
  // lane markings + stains on the slab
  for (const lx of [-9.2, 5.2]) w.B(lx - 0.06, 0.04, z0 + 0.4, lx + 0.06, 0.046, z1 - 0.4, 'paint', { collide: false, color: '#c8a020' });
  K.stain(0, -2, 4, 6, 7, 0.5, 0.05, 0.8); K.stain(2, -2, 10, 2.6, 12, 0, 0.05, 0.6); K.stain(0, -18, 12, 5, 4, 1, 0.05, 0.7); K.stain(0, 14, 13, 4, 4, 2, 0.05, 0.7);
  w.pois.push({ x: -3, z: 12 }, { x: 15, z: 13 });
}

// ------------------------------------------------------------ office block (管理棟) — roof perch of the sniper boss
function office(w, K) {
  const cx = 92, cz = -88, wd = 26, dp = 16, h1 = 3.4;
  const x0 = cx - wd / 2, x1 = cx + wd / 2, z0 = cz - dp / 2, z1 = cz + dp / 2;
  const win = (at) => ({ at, w: 1.8, y0: 1.0, y1: 2.3 });
  const dS = D(cx + 0.5, 2.0), dN = D(cx + 9.5, 2.0), dE = D(cz + 3.5, 2.0);   // 2 m double doors on nav-cell centres: bots can path through
  const gS = [dS, win(cx - 8), win(cx - 4), win(cx + 4), win(cx + 8)], gN = [dN, win(cx - 9), win(cx - 3), win(cx + 3)];
  w.shell(x0, z0, x1, z1, 0, h1 + 0.3, { mat: 'brick', roof: false, t: 0.35, ops: { s: gS, n: gN, w: [win(cz)], e: [dE, win(cz - 3)] } });
  // interior walls GF: corridor along z, rooms both sides
  w.wall('z', cx - 5, z0, z1 - 4.5, 0, h1, 0.15, 'concrete', [{ at: cz + 1.5, w: 2.0, y1: 2.2 }]);   // south of the stair flight so the door is not blocked
  w.wall('z', cx + 5, z0, z1 - 4.5, 0, h1, 0.15, 'concrete', [{ at: cz + 1.5, w: 2.0, y1: 2.2 }]);
  w.wall('x', z1 - 4.5, x0, cx - 2, 0, h1, 0.15, 'concrete', [{ at: cx - 8.5, w: 2.0, y1: 2.2 }]);
  // slab with stairwell hole
  const sy = h1, st = 0.3;
  const hx0 = cx - 4.5, hx1 = cx - 2.2, hz1 = z0 + 8.4, hz0 = hz1 - Math.ceil((sy + st) / 0.24) * 0.32 - 0.05;
  w.B(x0, sy, z0, hx0, sy + st, z1, 'concrete'); w.B(hx1, sy, z0, x1, sy + st, z1, 'concrete');
  w.B(hx0, sy, z0, hx1, sy + st, hz0, 'concrete'); w.B(hx0, sy, hz1, hx1, sy + st, z1, 'concrete');
  w.stairs((hx0 + hx1) / 2, hz1 + 0.05, 'n', hx1 - hx0, sy + st);
  (w.rooms ||= []).push({ x0, z0, x1, z1, y0: 0, h: h1 });
  // second floor
  const y2 = sy + st;
  const uS = [win(cx - 8), win(cx - 4), win(cx + 4), win(cx + 8)], uN = [win(cx - 9), win(cx - 3), win(cx + 3), win(cx + 9)];
  w.shell(x0, z0, x1, z1, y2, 3.2, { mat: 'brick', floor: false, t: 0.35, roofMat: 'concreteDark', ops: { s: uS, n: uN, w: [win(cz - 3), win(cz + 3)], e: [win(cz)] } });
  w.wall('z', cx + 3, z0, z1, y2, 3.2, 0.15, 'concrete', [{ at: cz - 4, w: 1.1, y1: 2.2 }, { at: cz + 4, w: 1.1, y1: 2.2 }]);
  w.wall('x', cz, cx + 3, x1, y2, 3.2, 0.15, 'concrete', []);
  K.rail('x', hz1 + 0.1, hx0, hx1, y2, '#5a5e60'); K.rail('z', hx0 - 0.02, hz0, hz1, y2, '#5a5e60'); K.rail('z', hx1 + 0.02, hz0, hz1, y2, '#5a5e60');   // around the stairwell; the head of the flight (north) stays open
  // exterior trim: concrete plinth, floor band, cornice, window sills
  const trim = { collide: false };
  w.wall('x', z1, x0 - 0.22, x1 + 0.22, 0, 0.7, 0.44, 'concrete', [dS], trim); w.wall('x', z0, x0 - 0.22, x1 + 0.22, 0, 0.7, 0.44, 'concrete', [dN], trim);
  w.wall('z', x0, z0, z1, 0, 0.7, 0.44, 'concrete', [], trim); w.wall('z', x1, z0, z1, 0, 0.7, 0.44, 'concrete', [dE], trim);
  for (const yy of [sy - 0.05, 6.85]) {
    w.B(x0 - 0.24, yy, z0 - 0.24, x1 + 0.24, yy + 0.3, z0 - 0.17, 'concrete', trim); w.B(x0 - 0.24, yy, z1 + 0.17, x1 + 0.24, yy + 0.3, z1 + 0.24, 'concrete', trim);
    w.B(x0 - 0.24, yy, z0 - 0.17, x0 - 0.17, yy + 0.3, z1 + 0.17, 'concrete', trim); w.B(x1 + 0.17, yy, z0 - 0.17, x1 + 0.24, yy + 0.3, z1 + 0.17, 'concrete', trim);
  }
  const sill = (axis, fixed, at, y, out) => (axis === 'x' ? w.B(at - 1.0, y - 0.08, fixed + out * 0.17, at + 1.0, y, fixed + out * 0.3, 'concrete', trim) : w.B(fixed + out * 0.17, y - 0.08, at - 1.0, fixed + out * 0.3, y, at + 1.0, 'concrete', trim));
  for (const o of gS) if (o.y0) sill('x', z1, o.at, 1.0, 1); for (const o of gN) if (o.y0) sill('x', z0, o.at, 1.0, -1);
  for (const o of uS) sill('x', z1, o.at, y2 + 1.0, 1); for (const o of uN) sill('x', z0, o.at, y2 + 1.0, -1);
  for (const o of gS) if (o.y0) K.streak('x', z1 + 0.18, o.at - 0.9, o.at + 0.9, 0.1, 0.92, 1, 0.7);
  for (const o of uS) K.streak('x', z1 + 0.18, o.at - 0.9, o.at + 0.9, y2 - 1.2, y2 + 0.92, 1, 0.7);
  for (const o of uN) K.streak('x', z0 - 0.18, o.at - 0.9, o.at + 0.9, y2 - 1.2, y2 + 0.95, -1, 0.7);
  // entrance porch (south)
  w.B(cx - 2.6, 2.75, z1 + 0.17, cx + 2.6, 2.95, z1 + 2.6, 'concrete');
  for (const s of [-2.3, 2.3]) w.C(cx + s, 0, z1 + 2.3, 0.25, 2.75, 0.25, 'concrete');
  w.B(cx - 2.6, 0, z1 + 0.2, cx + 2.6, 0.06, z1 + 2.6, 'concrete', trim);
  K.sign('第七物流 管理棟', cx, 3.25, z1 + 2.62, 's', 4.2, 'blue', 'ADMINISTRATION');
  // wall units, pipes
  for (const [ax, ay] of [[cx - 6, 2.7], [cx + 6, y2 + 2.5], [cx + 10, 2.7]]) { w.B(ax - 0.5, ay, z0 - 0.62, ax + 0.5, ay + 0.6, z0 - 0.18, 'paint', { color: '#b8b8ae', collide: false }); K.cyl('ometal', ax + 0.3, 0, z0 - 0.24, ax + 0.3, ay, z0 - 0.24, 0.03, '#444', 6); }
  for (const [px, pz] of [[x0 - 0.26, z0 - 0.26], [x1 + 0.26, z1 + 0.26], [x0 - 0.26, z1 + 0.26]]) K.cyl('ometal', px, 0, pz, px, 7.0, pz, 0.07, '#4a4e50', 6);
  // furniture + loot (ground floor)
  const desk = (x, y, z) => w.C(x, y, z, 1.6, 0.75, 0.8, 'wood');
  desk(cx - 9, 0, cz - 4); w.lootAt('computer', cx - 9.4, 0.75, cz - 4.1);
  desk(cx + 8, 0, cz - 4); w.lootAt('jacket', cx + 9, 0.75, cz - 4);
  w.lootAt('filing', x0 + 0.7, 0, cz + 2, PI / 2);
  w.lootAt('medcase', cx + 10.5, 0, z1 - 1.2);
  w.B(cx - 12.6, 0, cz - 7.6, cx - 6.5, 1.9, cz - 7.2, 'paint', { color: '#5a5a55' });   // shelving
  w.C(cx + 4.5, 0, z1 - 1.0, 2.6, 0.45, 0.8, 'paint', { color: '#4a3a34' }); w.C(cx + 4.5, 0.45, z1 - 0.72, 2.6, 0.45, 0.24, 'paint', { color: '#4a3a34', collide: false });   // lobby sofa
  w.C(cx + 3.6, 0, cz - 6.6, 0.9, 1.1, 0.6, 'paint', { color: '#8a2a22' });   // vending machine
  w.C(cx - 11.2, 0, z1 - 2, 2.2, 0.75, 1.0, 'wood'); w.C(cx + 9, 0, cz + 1.5, 1.2, 1.2, 0.5, 'paint', { color: '#6a6a66' });
  // second floor
  desk(cx + 7, y2, cz - 5); w.lootAt('computer', cx + 6.6, y2 + 0.75, cz - 5);
  w.lootAt('safe', x1 - 1, y2, z0 + 1, 0);
  w.lootAt('filing', cx + 4, y2, z1 - 0.7);
  desk(cx - 9, y2, cz + 4); w.lootAt('computer', cx - 9.2, y2 + 0.75, cz + 4);
  w.lootAt('jacket', cx - 2, y2, cz - 6.8);
  desk(cx - 9, y2, cz - 4); desk(cx - 5, y2, cz + 4); desk(cx + 8, y2, cz + 5);
  w.B(cx - 12.6, y2, cz - 0.4, cx - 7, y2 + 1.3, cz - 0.2, 'paint', { color: '#6a6e72' });   // cubicle partition
  w.B(cx + 3.3, y2, z0 + 0.4, cx + 3.7, y2 + 1.9, z0 + 3.0, 'paint', { color: '#5a5a55' });
  // parking lot
  w.B(x0 - 1, 0, z1 + 0.5, x1 + 2, 0.03, -64, 'asphalt', { collide: false, uvs: 0.12 });
  for (let i = 0; i <= 8; i++) w.B(x0 + 1 + i * 3, 0.03, z1 + 4, x0 + 1.1 + i * 3, 0.036, z1 + 9.5, 'paint', { collide: false, color: '#b0ac98' });
  K.veh(cx - 6, cz + 14.8, 0, 'car'); K.veh(cx + 3, cz + 15, 0, 'car', { wreck: true }); K.veh(cx + 12.2, cz + 14.4, 2, 'van');
  K.stain(0, cx + 3, cz + 15, 5, 6, 0.3); K.stain(0, cx - 9, cz + 20, 4, 4, 1.3); K.stain(3, cx + 8, cz + 21, 6, 6, 2.2);
  K.dumpster(x0 - 2.2, cz + 2, 'z'); K.dumpster(x0 - 2.2, cz + 4.3, 'z', '#5a4a3a');
  // fire-escape stairs to the roof (east side) + rooftop plant
  const fe = z0 + w.stairs(x1 + 1.1, z0, 's', 1.6, y2 + 3.5, 0, 'metal');
  w.B(x1 + 0.3, y2 + 3.2, fe, x1 + 1.9, y2 + 3.5, fe + 2, 'metal');
  K.rail('z', x1 + 1.86, z0, fe + 2, y2 + 3.5, '#7a2a1a'); K.rail('x', fe + 1.96, x1 + 0.3, x1 + 1.9, y2 + 3.5, '#7a2a1a');
  const RY = y2 + 3.5;   // 7.2 (ROOF_Y in bosses.js)
  w.C(cx - 4, RY, cz + 2, 2.4, 1.1, 1.6, 'metal'); w.C(cx + 6, RY, cz - 3, 1.6, 0.9, 1.6, 'metal');
  w.C(cx - 9, RY, cz - 4.5, 1.2, 0.7, 1.2, 'concreteDark');
  K.mesh('ometal', 'cyl10', cx + 1, RY + 1.0, cz + 4.5, 0.9, 1.6, 0.9, '#8a8f8c'); w.C(cx + 1, RY, cz + 4.5, 1.5, 1.8, 1.5, 'metal', { visible: false });
  for (const s of [-0.6, 0.6]) w.C(cx + 1 + s, RY, cz + 4.5, 0.12, 0.25, 1.4, 'paint', { color: '#3a3d3c', collide: false });
  K.cyl('ometal', cx - 10.5, RY, cz + 5.5, cx - 10.5, RY + 4.5, cz + 5.5, 0.05, '#55595a', 6); K.beam('ometal', cx - 11.2, RY + 3.9, cz + 5.5, cx - 9.8, RY + 3.9, cz + 5.5, 0.04, '#55595a'); K.beam('ometal', cx - 11.0, RY + 3.3, cz + 5.5, cx - 10.0, RY + 3.3, cz + 5.5, 0.04, '#55595a');
  // low parapet (outside the boss's perch ring), open where the fire escape lands
  const PP = (ax0, az0, ax1, az1) => w.B(ax0, RY, az0, ax1, RY + 0.42, az1, 'concrete');
  PP(x0 - 0.3, z0 - 0.3, x1 + 0.3, z0 - 0.08); PP(x0 - 0.3, z1 + 0.08, x1 + 0.3, z1 + 0.3); PP(x0 - 0.3, z0 - 0.08, x0 - 0.08, z1 + 0.08);
  PP(x1 + 0.08, z0 - 0.08, x1 + 0.3, fe); PP(x1 + 0.08, fe + 2, x1 + 0.3, z1 + 0.08);
  w.pois.push({ x: cx, z: cz + 12 }, { x: cx - 16, z: cz });
}

// ------------------------------------------------------------ B棟 (small transit shed north of the centre)
function shedB(w, K) {
  const x0 = 12, x1 = 40, z0 = -52, z1 = -38, h = 5.5, C1 = '#93604c', C2 = '#5a3a30';
  const opsN = [{ at: 26, w: 6, y0: 0, y1: 4.2 }], opsS = [{ at: 20, w: 6, y0: 0, y1: 4.2 }, D(35)], opsE = [D(-45)], opsW = [D(-46)];
  const hi = (at) => ({ at, w: 2.4, y0: 3.6, y1: 4.8 });
  K.shell(x0, z0, x1, z1, 0, h, { mat: 'container', color: C1, uvs: 0.4, t: 0.25, roofMat: 'metal', over: 0.15, ops: { n: [...opsN, hi(16), hi(36)], s: [...opsS, hi(28)], e: opsE, w: opsW } });
  K.gable(x0 - 0.12, z0 - 0.12, x1 + 0.12, z1 + 0.12, h + 0.3, 2.3, 'x', '#6f7474', C1, 0.7);
  const trim = { collide: false };
  w.wall('x', z0, x0 - 0.18, x1 + 0.18, 0, 0.9, 0.36, 'concrete', opsN, trim); w.wall('x', z1, x0 - 0.18, x1 + 0.18, 0, 0.9, 0.36, 'concrete', opsS, trim);
  w.wall('z', x0, z0, z1, 0, 0.9, 0.36, 'concrete', opsW, trim); w.wall('z', x1, z0, z1, 0, 0.9, 0.36, 'concrete', opsE, trim);
  K.frame('x', z0, 26, 6, 0, 4.2, -1, C2, 0.22); K.frame('x', z1, 20, 6, 0, 4.2, 1, C2, 0.22);
  w.B(17, 3.0, z1 - 0.05, 23, 4.2, z1 + 0.05, 'metal');   // half-raised shutter
  w.B(21, 0, -56, 31, 0.03, z0 - 0.2, 'asphalt', { collide: false, uvs: 0.12 });
  K.sign('B棟 仮置場', 26, 4.9, z0 - 0.17, 'n', 3.6, 'plate', 'TRANSIT SHED B'); K.sign('B棟 仮置場', 20, 4.9, z1 + 0.17, 's', 3.6, 'plate', 'TRANSIT SHED B');
  K.streak('x', z1 + 0.14, 26, 33, 2.2, h, 1, 0.9); K.streak('x', z0 - 0.14, 13, 20, 2.0, h, -1, 0.9); K.streak('z', x1 + 0.14, -51, -46.5, 2.0, h, 1, 0.8);
  // interior: storage bays along the north wall, a parked van, crate stacks
  for (const bx of [15, 33.5]) {
    w.B(bx - 2.6, 0, z0 + 0.4, bx + 2.6, 0.8, z0 + 1.4, 'paint', { color: '#4a5a4a' });
    w.B(bx - 2.6, 0.8, z0 + 0.3, bx + 2.6, 2.4, z0 + 0.45, 'paint', { color: '#3f4d3f' });
    for (const ex of [bx - 2.6, bx + 2.5]) w.B(ex, 0.8, z0 + 0.45, ex + 0.1, 2.4, z0 + 1.4, 'paint', { color: '#2f3a2f' });
    for (const sy of [1.6, 2.35]) w.B(bx - 2.5, sy, z0 + 0.45, bx + 2.5, sy + 0.05, z0 + 1.4, 'paint', { color: '#2f3a2f' });
  }
  K.veh(34.5, -43.5, 1, 'van', { wreck: true });
  for (const [px, pz, n, ld] of [[14, -40, 2, 0.9], [15.4, -40, 1, 1.3], [14.2, -44.5, 3, 0], [28, -41, 1, 1.2], [38, -50, 2, 0.6]]) K.pallet(px, pz, n, ld);
  K.crate(24, -49, 1.2); K.crate(25.3, -49.2, 1.0); K.crate(24.2, -49, 0.9, 1.2);
  for (const [dx, dz, c] of [[38.6, -39.2, '#6a2a2a'], [38.7, -40, '#555'], [37.9, -39.3, '#2a4a6a']]) K.drum(dx, dz, c);
  w.lootAt('crate', 15, 0.8, z0 + 0.95); w.lootAt('toolbox', 33.5, 1.65, z0 + 0.95); w.lootAt('jacket', 26.6, 0, -40.2, 0.5); w.lootAt('crate', 30.5, 0, -50.6, 0.2);
  K.stain(0, 26, -45, 7, 6, 0.7, 0.05, 0.8); K.stain(2, 26, -54, 2.6, 6, 0, 0.045, 0.7);
  // outside: stacked pallets, a trailer left on the apron
  K.veh(8.5, -46, 0, 'pickup', { wreck: true });
  K.tyres(41, -39, 3); K.tyres(41.8, -39.4, 2);
  K.dumpster(42, -48, 'z', '#5a4a3a');
}

// ------------------------------------------------------------ C棟 貸倉庫 (storage units between the yard and the garrison)
function storageRow(w, K) {
  const z0 = -34, z1 = -24, h = 3.6, TOP = h + 0.3;
  const cols = ['#a8552a', '#35607a', '#a8552a', '#6f7a54'];
  for (let i = 0; i < 4; i++) {
    const x0 = -84 + i * 8, x1 = x0 + 8;
    const open = i === 0 || i === 2, half = i === 1;
    const n = open || half ? [{ at: x0 + 4, w: 5.2, y0: 0, y1: 2.9 }] : [];
    const s = i === 0 ? [D(x0 + 2)] : i === 2 ? [WIN(x0 + 4, 1.6, 1.4, 2.2)] : [];
    K.shell(x0, z0, x1, z1, 0, h, { mat: 'concrete', color: i % 2 ? '#a39d90' : '#958f84', t: 0.3, roofMat: 'concreteDark', ops: { n, s } });
    w.B(x0, 2.75, z1 + 0.15, x1, 3.1, z1 + 0.18, 'paint', { color: cols[i], collide: false }); w.B(i === 0 ? x0 + 2.8 : x0, 0, z1 + 0.15, x1, 0.5, z1 + 0.2, 'concreteDark', { collide: false });   // colour band + plinth on the blind side
    K.sign(`貸倉庫 C-${i + 1}`, x0 + 6.4, 2.2, z1 + 0.17, 's', 1.6, i % 2 ? 'white' : 'plate');
    // shutter boxes / doors
    w.B(x0 + 1.3, 2.9, z0 - 0.32, x0 + 6.7, 3.25, z0 - 0.1, 'paint', { color: '#2c3032', collide: false });
    if (half) w.B(x0 + 1.4, 1.3, z0 - 0.05, x0 + 6.6, 2.9, z0 + 0.05, 'container', { color: cols[i], uvs: 0.6 });
    if (!open && !half) w.B(x0 + 1.4, 0, z0 - 0.2, x0 + 6.6, 2.9, z0 - 0.12, 'container', { color: cols[i], uvs: 0.6, collide: false });
    if (open) w.B(x0 + 1.4, 2.5, z0 - 0.05, x0 + 6.6, 2.9, z0 + 0.05, 'container', { color: cols[i], uvs: 0.6 });
    K.sign(`貸倉庫 C-${i + 1}`, x0 + 4, 3.45, z0 - 0.34, 'n', 2.2, i % 2 ? 'white' : 'plate');
    K.streak('x', z0 - 0.16, x0 + 0.4, x0 + 1.3, 1.0, h, -1, 0.8); K.streak('x', z1 + 0.16, x0 + 2, x0 + 6, 1.2, h, 1, 0.9);
  }
  w.B(-84.4, 0, -40, -51.6, 0.03, z0 - 0.2, 'asphalt', { collide: false, uvs: 0.12 });
  K.stain(0, -72, -37, 5, 4, 0.2); K.stain(2, -64, -37, 2.6, 6, PI / 2); K.stain(3, -80, -37.5, 5, 4, 1);
  // unit 1: through-route with shelves; unit 2: junk behind a half shutter; unit 3: workshop
  w.B(-83.6, 0, -33, -83.0, 1.2, -27, 'paint', { color: '#5a5a55' }); w.lootAt('toolbox', -83.3, 1.2, -30, PI / 2);
  K.crate(-77.5, -26, 1.1); K.pallet(-78, -32.4, 2, 0.8);
  K.crate(-73.5, -26.2, 1.2); K.crate(-72.2, -26, 1.0); K.crate(-73.4, -26.2, 0.9, 1.2); w.lootAt('crate', -70, 0, -26, 0.2); K.tyres(-75.2, -31.5, 4);
  w.C(-62.5, 0, -25, 4, 0.9, 0.8, 'wood'); w.lootAt('toolbox', -63.5, 0.9, -25); w.lootAt('filing', -67.3, 0, -26, PI / 2);
  K.veh(-64, -30, 0, 'car', { wreck: true });
  for (const [dx, dz, c] of [[-61, -32.8, '#3a4a2a'], [-60.5, -33.3, '#2a4a6a']]) K.drum(dx, dz, c);
  // roof access (east end) + roof clutter
  K.stair(-51.05, -24.5, 'n', 1.3, 0, TOP, { rails: 'e' });
  K.deck(-51.7, -31.6, -50.4, -29.6, TOP, 'en');
  for (const pz of [-31.5, -30]) w.C(-50.5, 0, pz, 0.12, TOP - 0.08, 0.12, 'paint', { color: '#3c403e' });
  for (const [ux, uz] of [[-80, -29], [-66, -27], [-57, -31]]) { w.C(ux, TOP, uz, 1.4, 0.8, 1.0, 'metal'); }
  w.B(-76, TOP, -33.9, -70, TOP + 0.9, -33.7, 'paint', { color: '#6a6e6c' });   // billboard frame used as cover
  w.B(-84.3, TOP, -34.3, -84.1, TOP + 0.35, -23.7, 'concrete'); w.B(-84.3, TOP, -23.9, -52.4, TOP + 0.35, -23.7, 'concrete');
  w.lootAt('jacket', -72, TOP, -27.5, 1.1);
  K.dumpster(-49.5, -27.5, 'z'); K.pallet(-86, -30, 4, 0); K.pallet(-86.2, -28.6, 2, 0.9);
}

// ------------------------------------------------------------ substation (east field)
function substation(w, K) {
  const x0 = 100, x1 = 120, z0 = -32, z1 = -12;
  K.fence('x', z0, x0, x1, [{ at: 115, w: 1.8 }]); K.fence('x', z1, x0, x1, [{ at: 104, w: 2.2 }]);
  K.fence('z', x0, z0, z1, [{ at: -22, w: 3.4 }]); K.fence('z', x1, z0, z1, []);
  // open gate leaves at the west gate
  w.B(x0 - 1.7, 0, -23.75, x0, 2.3, -23.69, 'ofence', { noBullet: true, uvs: 0.5, surface: 'metal' }); w.B(x0 - 1.7, 0, -20.31, x0, 2.3, -20.25, 'ofence', { noBullet: true, uvs: 0.5, surface: 'metal' });
  w.B(x0, 0, z0, x1, 0.02, z1, 'ogravel', { collide: false, color: '#9a9890' });
  const tf = (tx, tz) => {
    w.C(tx, 0, tz, 3.2, 0.3, 2.4, 'concrete');
    w.C(tx, 0.3, tz, 2.2, 2.3, 1.5, 'paint', { color: '#5f6f66' });
    for (const s of [-1, 1]) { w.C(tx, 0.5, tz + s * 1.0, 1.9, 1.8, 0.4, 'paint', { color: '#4a5850' }); for (let i = -3; i <= 3; i++) w.C(tx + i * 0.27, 0.5, tz + s * 1.0, 0.03, 1.8, 0.46, 'paint', { color: '#2f3a34', collide: false }); }
    K.mesh('ometal', 'cyl10', tx + 0.5, 3.0, tz, 0.32, 0.8, 0.32, '#5f6f66');
    for (const s of [-0.7, 0, 0.7]) { K.cyl('ometal', tx + s, 2.6, tz, tx + s, 3.5, tz, 0.07, '#8a5a40', 6); K.mesh('ometal', 'cyl10', tx + s, 3.2, tz, 0.13, 0.1, 0.13, '#8a5a40'); }
  };
  tf(106, -28.5); tf(113, -28.5);
  // gantry frames + busbars
  for (const gz of [-24, -20.5]) {
    for (const gx of [103.5, 116.5]) { K.cyl('ometal', gx, 0, gz, gx, 7.5, gz, 0.14, '#7a8082', 6); w.C(gx, 0, gz, 0.6, 0.5, 0.6, 'concrete'); w.B(gx - 0.14, 0.5, gz - 0.14, gx + 0.14, 7.5, gz + 0.14, 'metal', { visible: false }); }
    K.beam('ometal', 103.5, 7.4, gz, 116.5, 7.4, gz, 0.22, '#7a8082');
    K.beam('ometal', 103.5, 6.2, gz, 116.5, 6.2, gz, 0.1, '#7a8082');
    for (let gx = 105; gx <= 115; gx += 2.5) { K.beam('ometal', gx, 6.2, gz, gx + 1.25, 7.4, gz, 0.05, '#7a8082'); K.beam('ometal', gx + 1.25, 7.4, gz, gx + 2.5 > 116 ? 116.5 : gx + 2.5, 6.2, gz, 0.05, '#7a8082'); }
    for (const gx of [106, 110, 114]) { K.cyl('ometal', gx, 5.3, gz, gx, 6.2, gz, 0.07, '#8a5a40', 6); }
  }
  for (const gx of [106, 110, 114]) { K.cable([gx, 5.3, -24], [gx, 5.3, -20.5], 0.25); K.cable([gx, 5.3, -24], [(gx > 110 ? 113 : 106) + (gx - 110) * 0.1, 3.5, -28.5], 0.3); }
  // switchgear cabinets (cover) + control hut
  for (const [sx, sz] of [[103, -14.5], [104.4, -14.5], [105.8, -14.5], [109.5, -16]]) { w.C(sx, 0, sz, 1.2, 1.9, 0.8, 'paint', { color: '#7d8580' }); w.C(sx, 1.9, sz, 1.3, 0.06, 0.9, 'paint', { color: '#2c2f30', collide: false }); }
  K.shell(113, -18.5, 118.5, -13.5, 0, 2.8, { mat: 'concrete', t: 0.22, ops: { w: [D(-15.5, 2.0, 2.15)], n: [WIN(116, 1.6, 1.1, 2.0)] } });
  w.C(117.6, 0, -14.3, 1.0, 0.75, 0.8, 'wood'); w.lootAt('toolbox', 117.6, 0.75, -14.3); w.lootAt('filing', 113.7, 0, -14.2);
  w.C(115.5, 0, -18.1, 2.4, 1.8, 0.4, 'paint', { color: '#5a6068' });
  K.sign('高電圧 危険', x0 - 0.06, 1.7, -27, 'w', 1.8, 'warn', 'HIGH VOLTAGE'); K.sign('高電圧 危険', 110, 1.7, z1 + 0.06, 's', 1.8, 'warn', 'HIGH VOLTAGE'); K.sign('第七変電所', 113.5, 2.4, -18.64, 'n', 1.8, 'white');
  // feeder line to the road
  const p1 = K.pole(110, -36, 'x'), p2 = K.pole(110, -52, 'x');
  for (let k = 0; k < 3; k++) { K.cable(p1[k], p2[k], 0.6); K.cable([106 + k * 4, 6.2, -24], p1[k], 0.5); }
  K.stain(0, 109, -24, 6, 5, 0.4, 0.03, 0.8);
}

// ------------------------------------------------------------ garage street
function garages(w, K) {
  const cx = 108, cz = 22, TOP = 3.7;
  for (let i = 0; i < 4; i++) {
    const x0 = cx - 13 + i * 6.6, z0 = cz - 4;
    w.shell(x0, z0, x0 + 6.3, z0 + 8.5, 0, 3.4, { mat: 'brick', t: 0.3, roofMat: 'concreteDark', ops: { s: [{ at: x0 + 3.15, w: 5.0, y0: 0, y1: 2.9 }] } });
    w.C(x0 + 1.0, 0, z0 + 1.0, 1.6, 0.9, 0.6, 'wood');
    if (i % 2 === 0) w.lootAt('toolbox', x0 + 1.0, 0.9, z0 + 1.0); else w.lootAt('crate', x0 + 5, 0, z0 + 1.2);
    if (i === 1) K.veh(x0 + 3.2, z0 + 4.5, 1, 'car');
    if (i === 3) w.lootAt('filing', x0 + 5.6, 0, z0 + 6);
    // shutter housing, half-raised shutters, number plates, shelves
    w.B(x0 + 0.5, 2.9, z0 + 8.6, x0 + 5.8, 3.25, z0 + 8.85, 'paint', { color: '#2c3032', collide: false });
    if (i === 0 || i === 2) w.B(x0 + 0.65, 2.2, z0 + 8.45, x0 + 5.65, 2.9, z0 + 8.55, 'container', { color: ['#7a8478', '#6a5a4a', '#58707a', '#7a8478'][i], uvs: 0.6 });
    K.sign(`車庫 ${i + 1}`, x0 + 3.15, 3.08, z0 + 8.87, 's', 1.4, 'white');
    w.B(x0 + 0.2, 1.3, z0 + 3, x0 + 0.6, 1.36, z0 + 7.5, 'wood', { collide: false }); w.B(x0 + 0.2, 1.9, z0 + 3, x0 + 0.6, 1.96, z0 + 7.5, 'wood', { collide: false });
    K.streak('x', z0 + 8.67, x0 + 0.2, x0 + 1.0, 0.6, 3.4, 1, 0.8); K.streak('x', z0 - 0.17, x0 + 1, x0 + 5, 1.0, 3.4, -1, 0.9);
    if (i === 0) { K.tyres(x0 + 5.4, z0 + 1, 4); K.tyres(x0 + 5.5, z0 + 1.9, 3); }
    if (i === 2) { K.drum(x0 + 5.5, z0 + 0.9, '#6a2a2a'); K.drum(x0 + 4.8, z0 + 0.8, '#2a4a6a'); w.C(x0 + 3.2, 0, z0 + 4, 1.6, 0.5, 3.4, 'paint', { color: '#3a3d3c' }); }
  }
  // forecourt
  w.B(93, 0, 26.8, 129.5, 0.03, 38, 'asphalt', { collide: false, uvs: 0.12 });
  K.stain(0, 98, 30, 5, 5, 0.5); K.stain(0, 111, 29, 6, 4, 1.6); K.stain(0, 124, 31, 5, 6, 2.4); K.stain(2, 105, 33, 2.6, 14, PI / 2); K.stain(3, 118, 34, 6, 5, 0.8);
  K.veh(118, 31.5, 3, 'pickup');
  K.veh(99.5, 34, 1, 'car', { wreck: true });
  for (const s of [-1.2, 1.2]) w.C(99.5 + s, 0, 34.9, 0.4, 0.3, 0.4, 'concrete', { collide: false });
  K.tyres(94.2, 28.5, 5); K.tyres(95, 28.2, 3); K.tyres(128.6, 28, 4);
  for (const [dx, dz, c] of [[127.5, 34.5, '#2a4a6a'], [128.2, 34.8, '#6a2a2a'], [127.8, 35.5, '#555']]) K.drum(dx, dz, c);
  K.dumpster(92.6, 23, 'z', '#5a4a3a');
  // roof access at the west end + roof clutter (low cover)
  K.stair(93.9, 26.5, 'n', 1.3, 0, TOP, { rails: 'w' });
  K.deck(93.25, 20.0, 94.7, 21.7, TOP, 'wn');
  for (const pz of [20.1, 21.6]) w.C(93.35, 0, pz, 0.12, TOP - 0.08, 0.12, 'paint', { color: '#3c403e' });
  for (const [ux, uz, uw, uh] of [[99, 20, 1.6, 0.9], [106, 24.5, 1.2, 0.7], [112.5, 19.5, 2.0, 1.0], [119, 23.5, 1.4, 0.8], [125, 20.5, 1.6, 0.9]]) w.C(ux, TOP, uz, uw, uh, 1.1, ux > 110 ? 'metal' : 'wood');
  for (const vx of [102.5, 109, 116]) { K.cyl('ometal', vx, TOP, 25.5, vx, TOP + 0.9, 25.5, 0.15, '#8a9092', 6); K.mesh('ometal', 'cone8', vx, TOP + 1.0, 25.5, 0.3, 0.25, 0.3, '#6a7072'); }
  w.B(94.7, TOP, 17.7, 128, TOP + 0.3, 17.9, 'concrete');   // rear kerb
  // open-front workshop
  const wx0 = 98, wx1 = 112, wz0 = 42, wz1 = 50;
  w.wall('x', wz1, wx0, wx1, 0, 3.6, 0.3, 'brick', []); w.wall('z', wx1, wz0 + 3, wz1, 0, 3.6, 0.3, 'brick', []); w.wall('z', wx0, wz0 + 5, wz1, 0, 3.6, 0.3, 'brick', [WIN(47.5, 1.6, 1.2, 2.2)]);
  for (const px of [wx0, 105, wx1]) w.C(px, 0, wz0 + 0.2, 0.3, 3.6, 0.3, 'paint', { color: '#3b4244' });
  w.B(wx0 - 0.4, 3.6, wz0 - 0.6, wx1 + 0.4, 3.8, wz1 + 0.3, 'metal');
  K.gable(wx0 - 0.4, wz0 - 0.6, wx1 + 0.4, wz1 + 0.3, 3.8, 1.1, 'x', '#6a6f6c', '#7a5040', 0.3);
  w.B(wx0, 0, wz0, wx1, 0.04, wz1, 'floor', { collide: false });
  K.veh(102, 46, 0, 'car', { wreck: true });
  w.C(108.5, 0, 49.3, 4.5, 0.9, 0.8, 'wood'); w.lootAt('toolbox', 107.4, 0.9, 49.3); w.lootAt('crate', 110.8, 0, 47.2, PI / 2);
  w.B(106.4, 1.3, 49.6, 110.6, 2.4, 49.82, 'wood', { collide: false });
  K.tyres(99, 49, 4); K.tyres(99.9, 49.1, 2); K.drum(111, 44.2, '#3a4a2a'); K.drum(110.3, 44.6, '#555');
  w.C(105.5, 0, 45, 0.9, 1.1, 0.6, 'paint', { color: '#8a2a22' });   // tool trolley
  K.sign('整備工場', 105, 3.2, wz0 - 0.62, 'n', 3.2, 'plate', 'AUTO REPAIR'); K.stain(0, 102, 46, 6, 6, 0.3, 0.05); K.stain(0, 108, 45, 4, 4, 1.2, 0.05);
  w.pois.push({ x: cx, z: cz + 10 }, { x: 105, z: 40 });
}

// ------------------------------------------------------------ gas station
function gasStation(w, K) {
  const cx = 104, cz = 104;
  // forecourt + access lane from the south road
  w.B(90, 0, 94, 121, 0.03, 113.7, 'asphalt', { collide: false, uvs: 0.12 }); w.B(100, 0, 65.3, 108, 0.03, 94, 'asphalt', { collide: false, uvs: 0.12 });
  for (let z = 68; z < 92; z += 8) w.B(103.9, 0.03, z, 104.1, 0.036, z + 3.5, 'paint', { collide: false, color: '#b8b090' });
  // canopy
  for (const [x, z] of [[cx - 8, cz - 4], [cx + 8, cz - 4], [cx - 8, cz + 4], [cx + 8, cz + 4]]) { w.C(x, 0, z, 0.5, 5, 0.5, 'concrete'); w.C(x, 0, z, 0.9, 0.5, 0.9, 'paint', { color: '#c8a020', collide: false }); }
  w.B(cx - 11, 5, cz - 6, cx + 11, 5.7, cz + 6, 'paint', { color: '#e0e0d8' });
  const fas = { color: '#b02a2a', collide: false };
  w.B(cx - 11.06, 5.12, cz - 6.06, cx + 11.06, 5.58, cz - 5.94, 'paint', fas); w.B(cx - 11.06, 5.12, cz + 5.94, cx + 11.06, 5.58, cz + 6.06, 'paint', fas);
  w.B(cx - 11.06, 5.12, cz - 6, cx - 10.94, 5.58, cz + 6, 'paint', fas); w.B(cx + 10.94, 5.12, cz - 6, cx + 11.06, 5.58, cz + 6, 'paint', fas);
  for (const lx of [-6, 0, 6]) for (const lz of [-3, 3]) w.B(cx + lx - 0.6, 4.94, cz + lz - 0.2, cx + lx + 0.6, 5.0, cz + lz + 0.2, 'olampOff', { collide: false });
  K.sign('給油所', cx, 5.35, cz - 6.08, 'n', 3.4, 'red', 'ZONE 7 FUEL'); K.sign('給油所', cx, 5.35, cz + 6.08, 's', 3.4, 'red', 'ZONE 7 FUEL');
  // pump islands
  for (const x of [-4, 4]) {
    w.C(cx + x, 0, cz, 1.4, 0.2, 3.6, 'concrete');
    for (const dz of [-0.9, 0.9]) {
      w.C(cx + x, 0.2, cz + dz, 0.7, 1.6, 0.5, 'paint', { color: '#c8c8c0' });
      w.C(cx + x, 1.25, cz + dz, 0.72, 0.4, 0.52, 'paint', { color: '#b02a2a', collide: false });
      w.C(cx + x, 0.9, cz + dz, 0.74, 0.3, 0.3, 'paint', { color: '#151617', collide: false });
      K.cable([cx + x + 0.36, 1.5, cz + dz], [cx + x + 0.42, 0.7, cz + dz + 0.25], 0.35, 0.02);
    }
    K.bollard(cx + x, cz - 2.2, 0.9); K.bollard(cx + x, cz + 2.2, 0.9);
  }
  K.stain(0, cx - 4, cz + 1, 5, 6, 0.3); K.stain(0, cx + 5, cz - 1, 5, 5, 1.4); K.stain(2, cx, cz - 9, 2.6, 10, PI / 2 + 0.2); K.stain(3, cx + 9, cz - 8, 6, 5, 0.5);
  // shop
  const sx0 = cx - 7, sz0 = cz + 10, sx1 = cx + 7, sz1 = cz + 19;
  w.shell(sx0, sz0, sx1, sz1, 0, 3.4, { mat: 'concrete', t: 0.25, ops: { n: [{ at: cx + 0.5, w: 2.0, y0: 0, y1: 2.3 }, { at: cx - 4, w: 3, y0: 0.8, y1: 2.4 }, { at: cx + 4.5, w: 3, y0: 0.8, y1: 2.4 }], e: [{ at: sz0 + 6, w: 1, y0: 0, y1: 2.2 }] } });
  w.B(sx0 - 0.5, 2.55, sz0 - 1.6, sx1 + 0.5, 2.7, sz0 - 0.12, 'paint', { color: '#b02a2a' });   // awning
  w.B(sx0 - 0.3, 3.7, sz0 - 0.4, sx1 + 0.3, 4.5, sz0 - 0.2, 'paint', { color: '#e0e0d8' });
  K.sign('売店 — 営業終了', cx, 4.1, sz0 - 0.42, 'n', 3.2, 'white', 'SHOP CLOSED');
  w.C(cx, 0, sz0 + 4, 5, 1.0, 0.8, 'paint', { color: '#7a6a4a' });
  for (const x of [-4.5, 4.5]) w.C(cx + x, 0, sz1 - 1.2, 3.5, 1.8, 0.6, 'paint', { color: '#5a5a55' });
  for (const x of [-4.2, 0.3, 4.2]) { w.C(cx + x, 0, sz0 + 6.3, 2.6, 1.35, 0.5, 'paint', { color: '#6a6a62' }); for (const sy of [0.45, 0.9]) w.C(cx + x, sy, sz0 + 6.3, 2.7, 0.04, 0.62, 'paint', { color: '#c8c4b4', collide: false }); }
  w.C(sx0 + 0.7, 0, sz0 + 2.2, 0.8, 1.9, 2.2, 'paint', { color: '#d8d8d0' });   // fridge
  w.lootAt('jacket', cx + 1.5, 1.0, sz0 + 4); w.lootAt('medcase', cx - 5.5, 0, sz1 - 2.4); w.lootAt('filing', sx1 - 0.6, 0, sz0 + 3.4, PI / 2);   // clear of the east side door
  w.C(cx + 3, 3.7, sz0 + 5, 1.6, 0.8, 1.2, 'metal');
  K.streak('x', sz1 + 0.14, sx0 + 1, sx0 + 6, 0.8, 3.4, 1, 0.9); K.streak('z', sx1 + 0.14, sz0 + 1, sz0 + 4.5, 1.0, 3.4, 1, 0.8);
  // price totem
  for (const s of [-0.9, 0.9]) w.C(89 + s, 0, 95.5, 0.22, 6.5, 0.22, 'paint', { color: '#d8d8d0' });
  w.B(87.9, 3.4, 95.38, 90.1, 6.5, 95.62, 'paint', { color: '#e0e0d8' }); w.B(87.9, 5.7, 95.36, 90.1, 6.5, 95.64, 'paint', { color: '#b02a2a', collide: false });
  K.sign('給油所', 89, 6.1, 95.34, 'n', 2.0, 'red'); K.sign('レギュラー 売切', 89, 5.0, 95.36, 'n', 2.0, 'white'); K.sign('軽油 売切', 89, 4.2, 95.36, 'n', 2.0, 'white');
  K.sign('給油所', 89, 6.1, 95.66, 's', 2.0, 'red'); K.sign('レギュラー 売切', 89, 5.0, 95.64, 's', 2.0, 'white');
  // vehicles + yard
  K.veh(cx - 6.2, cz - 0.5, 0, 'car');
  K.veh(118.2, 102, 2, 'tanker', { wreck: true });
  K.veh(cx + 2, cz - 12.5, 1, 'pickup', { wreck: true });
  K.dumpster(115.6, 121, 'z'); K.dumpster(115.6, 118.6, 'z', '#34506a');
  K.fence('x', 124.5, 97.2, 111, [], 1.9, false); K.fence('z', 111, 123.2, 124.5, [], 1.9, false);
  for (const [gx, gz] of [[99, 123.8], [100, 123.8], [101, 123.8]]) { K.mesh('ometal', 'cyl10', gx, 0.75, gz, 0.28, 1.5, 0.28, '#b8a080'); w.C(gx, 0, gz, 0.5, 1.5, 0.5, 'metal', { visible: false }); }
  K.tyres(92.5, 112, 3); K.drum(93.6, 113.2, '#6a2a2a'); K.pallet(96, 112.5, 3, 0);
  w.pois.push({ x: cx, z: cz }, { x: cx, z: cz + 14 });
}

// ------------------------------------------------------------ dressing around the locked rooms built by doors.js
function lockedRoomDressing(w, K) {
  // vault annex north of the office: bars on the roof edge, vent, path
  w.C(86, 3.25, -102, 1.4, 0.7, 1.0, 'metal'); K.streak('x', -98.8, 83, 89, 1.2, 3.0, 1, 0.8); K.streak('z', 90.2, -104.5, -103, 0.8, 3.0, 1, 0.7);
  K.bollard(91.2, -100.6, 0.8); K.bollard(91.2, -103.4, 0.8);
  // armory: stacked ammo crates outside
  K.crate(-98.6, -117, 0.9, 0, '#3d4436'); K.crate(-98.6, -118, 0.9, 0, '#3d4436'); K.crate(-98.6, -117.5, 0.8, 0.9, '#3d4436');
  // server room: cooling units + cable tray
  w.C(143.2, 0, 133, 1.2, 1.5, 2.2, 'metal'); w.C(143.2, 0, 136.5, 1.2, 1.5, 2.2, 'metal');
  for (const sz of [133, 136.5]) w.C(143.2, 1.5, sz, 0.9, 0.08, 0.9, 'paint', { color: '#222', collide: false });
  K.streak('x', 130.8, 134, 141, 1.0, 3.2, -1, 0.8);
  // gas station store: crates by the door
  K.crate(95.6, 123.2, 0.9); K.pallet(90.4, 120.6, 2, 0.6);
}

// ------------------------------------------------------------ open fields: hand-placed landmarks and cover
function fields(w, K) {
  const R = mulberry32(4471);
  // ruined brick house (north-west field)
  const ruin = (x0, z0, x1, z1, hs, gaps) => {
    const seg = (axis, fixed, a0, a1, hh) => { if (a1 - a0 < 0.2) return; if (axis === 'x') w.B(a0, 0, fixed - 0.17, a1, hh, fixed + 0.17, 'brick'); else w.B(fixed - 0.17, 0, a0, fixed + 0.17, hh, a1, 'brick'); };
    const run = (axis, fixed, a0, a1, k) => {
      let a = a0, i = 0;
      while (a < a1 - 0.1) { const len = Math.min(a1 - a, 1.2 + R() * 1.8); const g = gaps[k]?.some((gp) => a + len > gp[0] && a < gp[1]); if (!g) seg(axis, fixed, a, a + len, hs[(i + k) % hs.length] * (0.7 + R() * 0.5)); a += len; i++; }
    };
    run('x', z0, x0, x1, 0); run('x', z1, x0, x1, 1); run('z', x0, z0, z1, 2); run('z', x1, z0, z1, 3);
    w.B(x0, 0, z0, x1, 0.05, z1, 'floor', { collide: false });
    for (let i = 0; i < 14; i++) K.rbox('omatte', x0 + R() * (x1 - x0), 0.1 + R() * 0.12, z0 + R() * (z1 - z0), 0.3 + R() * 0.7, 0.15 + R() * 0.25, 0.3 + R() * 0.6, R() * 3, R() < 0.5 ? '#7a4a38' : '#74726c', R() * 0.3, R() * 0.3);
  };
  ruin(-41, -125, -31, -117, [2.8, 1.4, 3.2, 0.9, 2.2], { 0: [[-37, -35.4]], 1: [[-39.5, -38]], 3: [[-122, -120.6]] });
  w.wall('x', -121, -41, -36.5, 0, 1.6, 0.25, 'brick', []);
  w.lootAt('jacket', -33, 0.05, -123.6, 0.8); w.C(-39.6, 0, -118.2, 1.4, 0.7, 0.8, 'wood'); K.bush(-42.5, -119, 1.3); K.bush(-30, -124.5, 1.1); K.bush(-36, -126.5, 1.4);
  // elevated water tank (landmark, north-west)
  const wx = -26, wz = -72;
  for (const [dx, dz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) { K.cyl('ometal', wx + dx, 0, wz + dz, wx + dx * 0.85, 11, wz + dz * 0.85, 0.12, '#6a5a4a', 6); w.C(wx + dx, 0, wz + dz, 0.6, 0.5, 0.6, 'concrete'); w.B(wx + dx - 0.15, 0.5, wz + dz - 0.15, wx + dx + 0.15, 4, wz + dz + 0.15, 'metal', { visible: false }); }
  for (const y of [3.5, 7.2]) for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
    const k0 = 1.8 * (1 - 0.15 * (y - 3.6) / 11), k1 = 1.8 * (1 - 0.15 * y / 11);
    K.beam('ometal', wx + a[0] * k1, y, wz + a[1] * k1, wx + b[0] * k1, y, wz + b[1] * k1, 0.07, '#6a5a4a');
    K.beam('ometal', wx + a[0] * k0, y - 3.5, wz + a[1] * k0, wx + b[0] * k1, y, wz + b[1] * k1, 0.05, '#6a5a4a');
  }
  K.mesh('ometal', 'cyl20', wx, 12.6, wz, 3.0, 3.4, 3.0, '#8a8676'); K.mesh('ometal', 'cone20', wx, 14.9, wz, 3.15, 1.2, 3.15, '#6f6a5c');
  K.mesh('ometal', 'cyl20', wx, 11.0, wz, 3.08, 0.2, 3.08, '#5a564a'); K.cyl('ometal', wx, 0, wz, wx, 11, wz, 0.16, '#55504a', 6);
  w.B(wx - 0.2, 0, wz - 0.2, wx + 0.2, 4, wz + 0.2, 'metal', { visible: false });
  K.sign('第七物流', wx, 12.6, wz + 3.02, 's', 3.2, 'white');
  // concrete pipe stacks (cover along the south road and the east field)
  const pipes = (x, z, along, n = 3) => {
    const len = 2.6;
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * 1.5;
      const px = along === 'x' ? x : x + o, pz = along === 'x' ? z + o : z;
      if (along === 'x') { K.cyl('omatte', px - len / 2, 0.7, pz, px + len / 2, 0.7, pz, 0.7, '#8c8a82', 10); K.cyl('omatte', px - len / 2 - 0.01, 0.7, pz, px + len / 2 + 0.01, 0.7, pz, 0.55, '#1c1c1a', 10); }
      else { K.cyl('omatte', px, 0.7, pz - len / 2, px, 0.7, pz + len / 2, 0.7, '#8c8a82', 10); K.cyl('omatte', px, 0.7, pz - len / 2 - 0.01, px, 0.7, pz + len / 2 + 0.01, 0.55, '#1c1c1a', 10); }
    }
    if (n > 2) { if (along === 'x') K.cyl('omatte', x - len / 2, 1.9, z, x + len / 2, 1.9, z, 0.7, '#86847c', 10); else K.cyl('omatte', x, 1.9, z - len / 2, x, 1.9, z + len / 2, 0.7, '#86847c', 10); }
    const hw = (n * 1.5) / 2 - 0.1;
    if (along === 'x') { w.B(x - len / 2, 0, z - hw, x + len / 2, 1.35, z + hw, 'concrete', { visible: false }); if (n > 2) w.B(x - len / 2, 1.35, z - 0.6, x + len / 2, 2.5, z + 0.6, 'concrete', { visible: false }); }
    else { w.B(x - hw, 0, z - len / 2, x + hw, 1.35, z + len / 2, 'concrete', { visible: false }); if (n > 2) w.B(x - 0.6, 1.35, z - len / 2, x + 0.6, 2.5, z + len / 2, 'concrete', { visible: false }); }
  };
  pipes(36, 74, 'x'); pipes(-28, 46, 'z', 2); pipes(84, 8, 'x'); pipes(-136, 84, 'z'); pipes(66, -72, 'x', 2); pipes(134, 14, 'z', 2); pipes(-22, -98, 'x');
  // dry-stone field walls with gaps
  const stone = (x0, z0, x1, z1) => {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    let a = alongX ? x0 : z0; const end = alongX ? x1 : z1, f = alongX ? z0 : x0;
    while (a < end - 0.5) {
      const len = Math.min(end - a, 2 + R() * 3), hh = 0.85 + R() * 0.35;
      if (R() > 0.16) { if (alongX) w.B(a, 0, f - 0.28, a + len - 0.08, hh, f + 0.28, 'concreteDark', { uvs: 0.5 }); else w.B(f - 0.28, 0, a, f + 0.28, hh, a + len - 0.08, 'concreteDark', { uvs: 0.5 }); }
      a += len;
    }
  };
  stone(84, -44, 104, -44); stone(74, 10, 74, 30); stone(-30, 100, -12, 100); stone(-64, -62, -64, -52); stone(112, 70, 132, 70); stone(60, 120, 60, 136); stone(-140, -64, -120, -64); stone(40, -128, 40, -112);
  // billboard by the junction + bus shelter on the south road
  for (const s of [-2.4, 2.4]) { w.C(-24 + s, 0, 49, 0.25, 6.5, 0.25, 'paint', { color: '#4a4e50' }); }
  w.B(-27.4, 3.2, 48.88, -20.6, 6.5, 49.12, 'paint', { color: '#c9c7bc' });
  K.sign('第七物流区画', -24, 5.3, 49.14, 's', 6, 'blue', 'LOGISTICS ZONE 7 — 2 km'); K.sign('閉鎖中', -24, 4.0, 49.15, 's', 3, 'red', 'CLOSED'); K.streak('x', 49.13, -27, -21, 3.2, 6.4, 1, 0.7);
  w.B(50, 0, 67.6, 54.2, 0.08, 69.6, 'concrete', { collide: false });
  w.wall('x', 69.6, 50, 54.2, 0, 2.3, 0.1, 'paint', [], { color: '#5a6a74' }); w.wall('z', 50, 67.9, 69.6, 0, 2.3, 0.1, 'paint', [], { color: '#5a6a74' }); w.wall('z', 54.2, 67.9, 69.6, 0, 2.3, 0.1, 'paint', [], { color: '#5a6a74' });
  w.B(49.8, 2.3, 67.3, 54.4, 2.4, 69.8, 'paint', { color: '#3a4248' }); w.C(52.1, 0, 69.1, 3.2, 0.45, 0.5, 'wood');
  K.sign('第七物流前', 52.1, 2.0, 69.52, 'n', 1.6, 'white', 'BUS STOP');
  w.lootAt('jacket', 51.2, 0.45, 69.1, 0.2);
  // burnt-out convoy on the east road + a jack-knifed trailer in the west field
  K.veh(66, -58, 1, 'bus', { wreck: true }); K.veh(78.5, -61.6, 3, 'car', { wreck: true }); K.veh(48, -58.2, 1, 'pickup', { wreck: true });
  K.veh(-98, -43, 1, 'boxtruck', { color: '#5a2a2a' }); K.veh(-134, -45.6, 3, 'car', { wreck: true });
  K.veh(-52, 60.2, 1, 'van', { wreck: true }); K.veh(-30, 58, 3, 'car', { wreck: true }); K.veh(76, 61.6, 1, 'car', { wreck: true }); K.veh(140, 58.2, 3, 'boxtruck', { color: '#6a6a3a' });
  K.veh(2.2, 96, 0, 'car', { wreck: true }); K.veh(-2.2, 132, 2, 'pickup', { wreck: true }); K.veh(-2, -84, 2, 'van', { wreck: true });
  K.veh(-44, 34, 0, 'trailer', { color: '#8a7a5a' });
  // paid exfil: the smuggler's truck actually stands there now
  K.veh(161.2, -116.5, 0, 'truck', { color: '#3a3f44' });
  for (const [cxx, czz] of [[158.6, -120], [158.4, -118.6]]) K.crate(cxx, czz, 0.9);
  // late pickup: painted landing box + chevrons
  for (const [a, b, c, d] of [[55.5, 155.5, 64.5, 155.7], [55.5, 164.0, 64.5, 164.2], [55.5, 155.5, 55.7, 164.2], [64.3, 155.5, 64.5, 164.2]]) w.B(a, 0.005, b, c, 0.02, d, 'paint', { collide: false, color: '#c8a020' });
  // powered freight gate (visual on the north wall) + hazard posts
  w.B(-134, 0, -164.74, -126, 3.0, -164.6, 'container', { color: '#4a5258', uvs: 0.5, collide: false });
  for (let i = 0; i < 8; i++) w.B(-134 + i, 0.2, -164.59, -133.5 + i, 0.5, -164.57, 'paint', { color: i % 2 ? '#151515' : '#c8a020', collide: false });
  w.C(-125.2, 0, -164.3, 0.6, 1.4, 0.5, 'paint', { color: '#5a6068' }); w.B(-134.3, 0, -164.9, -134, 3.3, -164.5, 'paint', { color: '#2c3032', collide: false }); w.B(-126, 0, -164.9, -125.7, 3.3, -164.5, 'paint', { color: '#2c3032', collide: false });
  K.sign('電動搬入ゲート', -130, 3.2, -164.55, 's', 3.2, 'warn', 'POWERED FREIGHT GATE');
}

// ------------------------------------------------------------ utility poles and cables
function utilities(w, K) {
  K.powerline([-152, -122, -92, -62, -32, 12, 42, 72, 96, 124, 152].map((x) => [x, 67]), 'x');
  K.powerline([-145, -120, -94, -68, -31].map((z) => [-8, z]), 'z');
  K.powerline([39, 84, 112, 140].map((z) => [-8.2, z]), 'z');
  K.powerline([24, 52, 80, 108, 136].map((x) => [x, -66.8]), 'x');
  // flood-light masts at the big yards (props; the extract floodlights come from weather.js)
  K.mast(-36, -22, 9, 0.6); K.mast(32, 30, 9, 2.4); K.mast(44, -8, 8, 1.2);
}

// ------------------------------------------------------------ random small scatter (seeded: same every raid)
function scatter(w, K) {
  const R = w.rnd;
  const free = (x, z, r) => { for (const b of w.phys.near(x, z, r)) if (b.y1 > 0.1) return false; return true; };
  let placed = 0;
  for (let i = 0; i < 500 && placed < 64; i++) {
    const x = (R() * 2 - 1) * (HALF - 8), z = (R() * 2 - 1) * (HALF - 8);
    if (!free(x, z, 3) || onTerrain(x, z, 3) || inPaved(x, z, 2)) continue;
    const k = R();
    if (k < 0.22) K.jersey(x, z, R() < 0.5 ? 'x' : 'z', R() < 0.4);
    else if (k < 0.42) { const n = 1 + Math.floor(R() * 3); for (let j = 0; j < n; j++) K.drum(x + (j % 2) * 0.62, z + Math.floor(j / 2) * 0.62 + (j === 2 ? 0.1 : 0), ['#2a4a6a', '#6a2a2a', '#3a4a2a', '#555'][Math.floor(R() * 4)], null, j === 2 && R() < 0.5 ? 1 : 0); }
    else if (k < 0.6) K.pallet(x, z, 1 + Math.floor(R() * 4), R() < 0.4 ? 0.6 + R() * 0.6 : 0);
    else if (k < 0.72) K.veh(x, z, Math.floor(R() * 4), R() < 0.7 ? 'car' : R() < 0.5 ? 'van' : 'pickup', { wreck: R() < 0.7 });
    else if (k < 0.86) { K.crate(x, z, 1.1 + R() * 0.2); if (R() < 0.5) w.lootAt('crate', x + 1.0, 0, z); if (R() < 0.4) K.crate(x + 0.2, z + 1.25, 0.9); }
    else { K.tyres(x, z, 2 + Math.floor(R() * 4)); if (R() < 0.6) K.tyres(x + 0.8, z + 0.2, 1 + Math.floor(R() * 3)); }
    placed++;
  }
}

export { HILLS, BERMS, terrainH };
