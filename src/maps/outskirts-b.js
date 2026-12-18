// ============================================================
// GREYZONE — 旧第七物流区画: area builders, part B
// (container yard, garrison, north checkpoint, freight station, tank farm, radio tower,
//  the dry ravine and vegetation). Called from src/maps/outskirts.js.
// ============================================================
import * as THREE from 'three';
import { mulberry32 } from '../noise.js';
import { glowTexture } from '../utils.js';
import { terrainH, onTerrain, HILLS, BERMS, RAVINE, WATER_Y } from '../terrain.js';
import { D, WIN } from './outskirts-kit.js';

const HALF = 165;
const PI = Math.PI;

// ------------------------------------------------------------ container yard (boss「鬼熊」)
export function containerYard(w, K) {
  const R = mulberry32(1707);
  const CC = ['#8a2d22', '#22508a', '#2f6b3a', '#b0641e', '#6b6b6b', '#7a2f5a', '#3a6b7a', '#9a8a3a', '#b9b5a8'];
  const col = () => CC[Math.floor(R() * CC.length)];
  // [x, z, length, levels, open]
  const rows = [
    [-128, -6, 12.2, 2], [-128, -3.44, 12.2, 1], [-113.5, -6, 12.2, 1], [-99, -6, 6.1, 1, 1], [-86, -6, 12.2, 2],
    [-124, 6, 12.2, 3], [-109, 6, 6.1, 1, 1], [-82, 6, 12.2, 1],
    [-130, 16, 12.2, 2], [-80.5, 16, 12.2, 2],
    [-128, 26, 12.2, 1], [-84, 26, 6.1, 1, 1],
    [-127, 40, 12.2, 2], [-106, 40, 12.2, 1], [-90, 40, 6.1, 1, 1],
    [-124, 50, 12.2, 1], [-110, 50, 12.2, 2], [-92, 50, 12.2, 3],
  ];
  let openN = 0;
  for (const [x, z, len, lv, open] of rows) {
    w.container(x, z, 'x', len, col(), 0, !!open);
    if (open) { w.lootAt(openN++ === 1 ? 'weaponbox' : 'crate', x - len / 2 + 1.0, 0.06, z, R() * 0.4); K.stain(0, x + len / 2 + 1.5, z, 3, 3, R() * 6, 0.03, 0.7); }
    for (let k = 1; k < lv; k++) {
      const short = len > 7 && R() < 0.4;
      w.container(x + (short ? (R() < 0.5 ? -3.05 : 3.05) : (R() - 0.5) * 0.3), z, 'x', short ? 6.1 : len, col(), 2.6 * k);
    }
    // corner castings + door bars (visual detail on the east end of closed boxes)
    if (!open) for (const s of [-0.6, 0.6]) w.B(x + len / 2, 0.15, z + s - 0.03, x + len / 2 + 0.04, 2.45, z + s + 0.03, 'paint', { color: '#2a2c2d', collide: false });
  }
  // crate steps up to single-height container roofs (vertical positions inside the stacks)
  const climb = (x, z, dir) => {
    for (let j = 0; j < 4; j++) {
      const cx = x + dir * (0.5 + j * 0.95), top = 2.08 - j * 0.52;
      w.B(cx - 0.46, 0, z - 0.6, cx + 0.46, top, z + 0.6, 'wood');
      w.B(cx - 0.475, top - 0.14, z - 0.615, cx + 0.475, top - 0.07, z + 0.615, 'paint', { color: '#3d4436', collide: false });
    }
  };
  climb(-107.4, -6, 1); climb(-121.9, 26, 1); climb(-130.1, 50, -1);
  // gantry crane
  const YC = '#c89a1c';
  for (const [x, z] of [[-136, -12], [-136, 56], [-70, -12], [-70, 56]]) {
    w.C(x, 0, z, 1.2, 14, 1.2, 'paint', { color: YC }); w.C(x, 0, z, 2.0, 0.6, 2.0, 'concrete');
    for (const s of [-1, 1]) K.beam('ometal', x, 9.5, z, x + (x < -100 ? 4.5 : -4.5), 13.2, z, 0.28, YC);
    K.streak('z', x + 0.6, z - 0.6, z + 0.6, 6, 14, 1, 0.9); K.streak('x', z + 0.6, x - 0.6, x + 0.6, 5, 14, 1, 0.9);
  }
  w.B(-137, 13, -13, -69, 14.5, -11, 'paint', { color: YC }); w.B(-137, 13, 55, -69, 14.5, 57, 'paint', { color: YC });
  w.B(-137, 13, -11, -135, 14.5, 55, 'paint', { color: YC }); w.B(-71, 13, -11, -69, 14.5, 55, 'paint', { color: YC });
  w.B(-103.7, 14.5, -12.5, -102.9, 15.6, 56.5, 'paint', { color: YC }); w.B(-101.1, 14.5, -12.5, -100.3, 15.6, 56.5, 'paint', { color: YC });
  w.B(-104.4, 15.6, 20.2, -99.6, 16.3, 23.8, 'paint', { color: '#3a3d3e' });
  w.C(-105.9, 11.9, 22, 2.2, 2.5, 2.6, 'paint', { color: YC }); w.B(-107.02, 12.7, 20.9, -107.0, 13.9, 23.1, 'oglass', { collide: false }); w.B(-106.8, 12.7, 20.68, -105, 13.9, 20.7, 'oglass', { collide: false });
  for (const [dx, dz] of [[-2.6, -1], [2.6, -1], [-2.6, 1], [2.6, 1]]) K.cyl('ometal', -102 + dx, 9.85, 22 + dz, -102 + dx * 0.4, 15.6, 22 + dz * 0.6, 0.035, '#1a1b1c', 6);
  w.B(-105.2, 9.6, 20.7, -98.8, 9.85, 23.3, 'paint', { color: YC });
  w.container(-102, 22, 'x', 6.1, '#b0641e', 7.0);
  K.sign('第七物流 コンテナヤード', -104, 13.75, -13.03, 'n', 11, 'warn', 'ZONE 7 CONTAINER YARD'); K.sign('第七物流 コンテナヤード', -104, 13.75, 57.03, 's', 11, 'warn', 'ZONE 7 CONTAINER YARD');
  // ladder on the north-west leg (visual)
  for (let y = 0.8; y < 13; y += 0.4) K.beam('ometal', -135.38, y, -12.3, -135.38, y, -11.7, 0.03, '#2a2c2d');
  // fence (west + north), gates, south barriers
  K.fence('z', -139, -15, 53, [{ at: 10, w: 5 }, { at: 40, w: 2.4 }]);
  K.fence('x', -15, -139, -74, [{ at: -104, w: 7 }, { at: -126, w: 2 }]);
  w.B(-107.5, 0, -18.2, -107.44, 2.3, -15, 'ofence', { noBullet: true, uvs: 0.5, surface: 'metal' }); w.B(-100.56, 0, -18.2, -100.5, 2.3, -15, 'ofence', { noBullet: true, uvs: 0.5, surface: 'metal' });
  K.sign('コンテナヤード 北門', -109.6, 2.0, -15.06, 'n', 2.4, 'white', 'CY NORTH GATE'); K.sign('関係者以外立入禁止', -96.5, 1.8, -15.06, 'n', 2.4, 'red');
  for (const x of [-131, -127.6, -118, -114.6, -98, -84, -80.6]) K.jersey(x, 54.4, 'x', true);
  // yard office: open ground container + half-length upper box; its free roof half is a perch
  w.container(-76, 46, 'z', 12.2, '#c9c7bc', 0, true);
  w.container(-76, 43, 'z', 6.1, '#b8b4a6', 2.6);
  w.C(-76.7, 0.06, 41, 0.9, 0.75, 0.6, 'wood'); w.lootAt('computer', -76.7, 0.81, 41); w.lootAt('filing', -75.35, 0.06, 40.6); w.lootAt('jacket', -75.4, 0.06, 44.5, 0.4);
  K.stair(-77.95, 52.0, 'n', 1.3, 0, 2.6, { rails: 'w' });
  K.deck(-78.6, 47.2, -77.22, 48.7, 2.6, 'wn');
  for (const pz of [47.3, 48.6]) w.C(-78.5, 0, pz, 0.12, 2.52, 0.12, 'paint', { color: '#3c403e' });
  K.rail('z', -74.82, 46.1, 52.1, 2.6); K.rail('x', 52.06, -77.2, -74.8, 2.6); K.rail('z', -77.18, 48.7, 52.1, 2.6);
  w.C(-76, 2.6, 50.6, 1.0, 0.6, 0.8, 'wood');
  K.sign('ヤード事務所', -77.25, 2.0, 43.5, 'w', 2.2, 'white', 'YARD OFFICE');
  // yard furniture
  K.veh(-93.5, 31.5, 1, 'forklift'); K.veh(-118, 13.5, 1, 'trailer', { color: '#8a2d22' });
  K.mast(-137.6, 22, 10, 0); K.mast(-90, -11.8, 10, PI / 2); K.mast(-118, 53.2, 10, PI / 2);
  for (const [px, pz, n, ld] of [[-96, 16.5, 3, 0], [-97.4, 16.6, 1, 1.1], [-116, 30.5, 2, 0.8], [-100, 47, 4, 0], [-88, 13.5, 1, 1.2]]) K.pallet(px, pz, n, ld);
  for (const [dx, dz, c] of [[-135, 44, '#2a4a6a'], [-135.6, 44.5, '#6a2a2a'], [-134.9, 45.1, '#555'], [-72.5, 0, '#3a4a2a'], [-73.1, 0.6, '#2a4a6a']]) K.drum(dx, dz, c);
  K.tyres(-133, -10, 4); K.tyres(-132.2, -10.4, 2); K.dumpster(-80, -11.5, 'x');
  w.lootAt('toolbox', -134.4, 0, -10.6, 0.3);
  for (const [sx, sz, r] of [[-104, 22, 0.3], [-96, 8, 1.2], [-112, 34, 2.2], [-118, 0, 0.8], [-100, 34, 1.7], [-90, 20, 0.2]]) K.stain(sx % 3 ? 0 : 3, sx, sz, 6, 6, r, 0.03, 0.75);
  K.stain(2, -104, -8, 2.8, 14, 0, 0.03, 0.7); K.stain(2, -104, 30, 2.8, 16, 0.1, 0.03, 0.6); K.stain(2, -120, 20.5, 2.8, 18, PI / 2, 0.03, 0.6);
  w.pois.push({ x: -114.5, z: 8 }, { x: -96, z: 45 }, { x: -136, z: 32 });
}

// ------------------------------------------------------------ garrison (boss「金剛」, armory, generator of the powered gate)
export function garrison(w, K) {
  const cx = -112, cz = -112, x0 = -134, x1 = -90, z0 = -134, z1 = -90;
  // HESCO perimeter: gates south and east, a foot gap in the north wall
  K.hesco(x0, z0, -127, z0, true); K.hesco(-125, z0, x1, z0, true);
  K.hesco(x0, z0 + 0.55, x0, z1 - 0.55, false);
  K.hesco(x0, z1, -115.5, z1, false); K.hesco(-108.5, z1, x1, z1, false);
  K.hesco(x1, z0 + 0.55, x1, -115.5, true); K.hesco(x1, -108.5, x1, z1 - 0.55, false);
  for (const [a, b] of [[-132, -124], [-106, -98]]) for (let x = a; x < b; x += 0.62) w.B(x, 1.37, z1 - 0.3, x + 0.56, 1.6, z1 + 0.3, 'sandbag', { uvs: 0.6, collide: false });
  // tents (ridge tents: tarp walls + pitched tarp roof)
  const tent = (x, z, wd, dp) => {
    w.shell(x - wd / 2, z - dp / 2, x + wd / 2, z + dp / 2, 0, 1.9, { mat: 'tarp', roofMat: 'tarp', t: 0.06, ops: { s: [{ at: x, w: 1.6, y0: 0, y1: 1.9 }] }, floor: false, roofT: 0.06 });
    K.gable(x - wd / 2, z - dp / 2, x + wd / 2, z + dp / 2, 1.96, 1.2, 'x', '#59633f', '#59633f', 0.25, 'omatte');
    for (const s of [-1, 1]) for (const e of [-1, 1]) K.beam('ometal', x + s * wd / 2, 1.9, z + e * dp / 2, x + s * (wd / 2 + 0.9), 0, z + e * (dp / 2 + 0.9), 0.02, '#b8b090');
    w.B(x - wd / 2 + 0.3, 0, z - dp / 2 + 0.3, x + wd / 2 - 0.3, 0.03, z + dp / 2 - 0.3, 'wood', { collide: false });
  };
  tent(cx - 10, cz - 10, 7, 5); tent(cx + 8, cz - 10, 7, 5); tent(cx - 10, cz + 8, 7, 5);
  for (const [bx, bz] of [[-124.6, -120.6], [-119.4, -120.6], [-105.6, -120.6], [-124.6, -102.6]]) { w.C(bx, 0, bz, 0.8, 0.42, 1.9, 'paint', { color: '#4c5238' }); w.C(bx, 0.42, bz - 0.7, 0.6, 0.1, 0.4, 'paint', { color: '#8a8670', collide: false }); }
  w.lootAt('military', cx - 11.5, 0, cz - 11.2); w.lootAt('medcase', cx - 8, 0, cz - 11.5);
  w.lootAt('military', cx + 8, 0, cz - 11.3); w.lootAt('weaponbox', cx - 10, 0, cz + 7, 0);
  w.lootAt('military', cx + 12.7, 0, cz + 9, PI / 2);
  // command bunker
  w.shell(cx + 3, cz + 3, cx + 14, cz + 13, 0, 2.8, { mat: 'concreteDark', t: 0.4, ops: { w: [{ at: cz + 7.5, w: 2.0, y0: 0, y1: 2.2 }], n: [{ at: cx + 10, w: 2, y0: 1.2, y1: 1.7 }] } });
  w.lootAt('safe', cx + 13, 0, cz + 12); w.lootAt('computer', cx + 5, 0.75, cz + 12.2); w.C(cx + 5.5, 0, cz + 12.2, 2, 0.75, 0.9, 'wood');
  w.lootAt('weaponbox', cx + 12.4, 0, cz + 5, PI / 2);
  w.C(cx + 9, 0, cz + 3.9, 2.6, 0.9, 0.7, 'wood'); w.B(cx + 3.5, 0, cz + 4, cx + 3.9, 1.8, cz + 6.4, 'paint', { color: '#4a5236' });
  for (let x = cx + 3; x < cx + 14; x += 0.62) w.B(x, 3.1, cz + 2.7, x + 0.56, 3.36, cz + 3.3, 'sandbag', { uvs: 0.6, collide: false });
  w.B(cx + 3, 3.1, cz + 2.7, cx + 14, 3.36, cz + 3.3, 'sandbag', { visible: false });
  K.streak('x', cz + 2.78, cx + 4, cx + 8, 0.6, 2.8, -1, 0.9); K.streak('z', cx + 2.78, cz + 4, cz + 6.8, 0.8, 2.8, -1, 0.8);
  K.sign('指揮所', cx + 2.78, 2.5, cz + 7.5, 'w', 1.2, 'dark');
  // comms mast beside the bunker
  K.cyl('ometal', -110.2, 0, -110.2, -110.2, 12, -110.2, 0.07, '#55595a', 6); w.C(-110.2, 0, -110.2, 0.5, 0.4, 0.5, 'concrete');
  for (const [gx, gz] of [[-113.5, -113.5], [-107, -113.2], [-110.2, -109.2]]) K.cyl('ometal', -110.2, 9, -110.2, gx, gz === -109.2 ? 2.85 : 0, gz, 0.012, '#222', 6);
  for (const y of [10.2, 11.2]) K.beam('ometal', -110.9, y, -110.2, -109.5, y, -110.2, 0.03, '#55595a');
  // watchtower (north-east corner) — climbable
  const ty = 4.6;
  for (const [x, z] of [[-96.3, -132.8], [-92.7, -132.8], [-96.3, -129.2], [-92.7, -129.2]]) { w.C(x, 0, z, 0.24, ty - 0.08, 0.24, 'wood'); w.C(x, ty, z, 0.14, 2.3, 0.14, 'wood', { collide: false }); }
  for (const z of [-132.8, -129.2]) { K.beam('ometal', -96.3, 0.3, z, -92.7, 4.2, z, 0.08, '#6a5238'); K.beam('ometal', -92.7, 0.3, z, -96.3, 4.2, z, 0.08, '#6a5238'); }
  K.deck(-96.5, -133, -92.5, -129, ty, '', '#6a5238');
  w.B(-96.5, ty, -133, -92.5, ty + 1.05, -132.9, 'wood'); w.B(-92.6, ty, -133, -92.5, ty + 1.05, -129, 'wood'); w.B(-96.5, ty, -129.1, -92.5, ty + 1.05, -129, 'wood');
  w.B(-96.5, ty, -133, -96.4, ty + 1.05, -131.8, 'wood'); w.B(-96.5, ty, -130.6, -96.4, ty + 1.05, -129.1, 'wood');
  w.B(-97, ty + 2.3, -133.5, -92, ty + 2.4, -128.5, 'tarp');
  K.stair(-102.5, -131.2, 'e', 1.2, 0, ty, { col: '#6a5238', railCol: '#6a5238' });
  w.lootAt('weaponbox', -93.3, ty, -131, PI / 2);
  // briefing shade between the tents
  for (const [x, z] of [[-116, -126], [-108, -126], [-116, -120], [-108, -120]]) w.C(x, 0, z, 0.14, 2.7, 0.14, 'wood');
  w.B(-116.4, 2.7, -126.4, -107.6, 2.76, -119.6, 'tarp');
  w.C(-112, 0, -123, 2.6, 0.8, 1.2, 'wood'); w.C(-112, 0.8, -123, 1.4, 0.03, 0.9, 'paint', { color: '#c8c4a8', collide: false });
  K.crate(-115, -125, 0.9, 0, '#3d4436'); K.crate(-109, -125.2, 0.9, 0, '#3d4436');
  // motor pool, latrines, stores
  K.veh(-124, -95.2, 1, 'truck'); K.veh(cx + 30, cz + 8, 1, 'apc');
  for (const lz of [-110, -108.6]) { w.C(-131.6, 0, lz, 1.2, 2.3, 1.2, 'paint', { color: '#3a6b7a' }); w.C(-131.6, 2.3, lz, 1.3, 0.08, 1.3, 'paint', { color: '#c8c8c0', collide: false }); }
  for (const [dx, dz, c] of [[-131.5, -93.4, '#3a4a2a'], [-130.8, -93.6, '#3a4a2a'], [-131.2, -94.2, '#6a2a2a'], [-130.4, -94.3, '#3a4a2a'], [-92.6, -107.4, '#3a4a2a']]) K.drum(dx, dz, c);
  K.crate(-92.4, -106.4, 1.0, 0, '#3d4436'); K.crate(-92.4, -105.3, 1.0, 0, '#3d4436'); K.crate(-92.4, -105.9, 0.9, 1.0, '#3d4436');
  K.bags(-108.2, -92.6, -105.4, -92.6); K.bags(-118.6, -92.6, -115.8, -92.6);
  K.cyl('ometal', -106.5, 0, -94.6, -106.5, 7.5, -94.6, 0.05, '#c8c8c0', 6); w.B(-106.45, 6.3, -94.63, -105.0, 7.3, -94.57, 'paint', { color: '#6b7a4a', collide: false });
  K.mast(-131.5, -131.5, 9, PI / 4); K.mast(-92.5, -92.5, 9, PI * 1.25);
  // south gate: guard shack, raised boom, chicane
  w.shell(-119.6, -89, -117, -86.4, 0, 2.4, { mat: 'wood', t: 0.12, floor: false, ops: { e: [D(-87.7, 0.9, 2.0)], s: [WIN(-118.3, 1.2, 1.0, 1.9)] } });
  w.C(-116.2, 0, -89.2, 0.3, 1.2, 0.3, 'paint', { color: '#c8c8c0' }); K.beam('ometal', -116.2, 1.1, -89.2, -113.4, 4.8, -89.2, 0.1, '#b02a2a');
  K.jersey(-114.4, -84, 'x', true); K.jersey(-110, -79.5, 'x', true);
  K.sign('第七駐屯地', -118.3, 2.75, -86.3, 's', 2.4, 'green', 'GARRISON 7 — HALT'); K.sign('第七駐屯地', -89.4, 2.0, -118, 'e', 2.4, 'green', 'GARRISON 7 — HALT');
  K.stain(0, -112, -100, 7, 6, 0.5, 0.025, 0.6); K.stain(2, -112, -96, 2.8, 12, 0, 0.025, 0.7); K.stain(2, -100, -112, 2.8, 14, PI / 2, 0.025, 0.7);
  w.botSpawns.push({ x: cx, z: cz, kind: 'boss' }, { x: cx + 4, z: cz - 3, kind: 'guard' }, { x: cx - 5, z: cz + 2, kind: 'guard' });
  w.pois.push({ x: cx, z: cz - 4 }, { x: -127, z: -113 }, { x: -112, z: -82 });
}

// ------------------------------------------------------------ north checkpoint (exfil 北検問所)
export function checkpoint(w, K) {
  const cx = 0, cz = -158;
  w.shell(cx + 7, cz + 1, cx + 11, cz + 5, 0, 2.7, { mat: 'concrete', t: 0.2, ops: { w: [{ at: cz + 3, w: 1, y0: 0, y1: 2.1 }], s: [{ at: cx + 9, w: 2.4, y0: 1, y1: 2 }], n: [{ at: cx + 9, w: 2.4, y0: 1, y1: 2 }] } });
  w.lootAt('jacket', cx + 10, 0, cz + 4.4); w.lootAt('weaponbox', cx + 8.3, 0, cz + 1.7);
  w.C(9.6, 0, -156.4, 1.6, 0.75, 0.6, 'wood');
  // canopy over the lanes
  for (const px of [-6.5, 6.3, 12.2]) for (const pz of [-158.2, -149.8]) { w.C(px, 0, pz, 0.36, 5.2, 0.36, 'paint', { color: '#d8d8d0' }); w.C(px, 0, pz, 0.7, 0.6, 0.7, 'paint', { color: '#c8a020', collide: false }); }
  w.B(-7.6, 5.2, -159, 13, 5.75, -149, 'paint', { color: '#e0e0d8' });
  const fas = { color: '#34506a', collide: false };
  w.B(-7.66, 5.3, -149.06, 13.06, 5.65, -148.94, 'paint', fas); w.B(-7.66, 5.3, -159.06, 13.06, 5.65, -158.94, 'paint', fas); w.B(-7.66, 5.3, -159, -7.54, 5.65, -149, 'paint', fas); w.B(12.94, 5.3, -159, 13.06, 5.65, -149, 'paint', fas);
  for (const lx of [-3, 3]) w.B(lx - 0.6, 5.14, -154.3, lx + 0.6, 5.2, -153.7, 'olampOff', { collide: false });
  K.sign('北検問所', 0, 5.47, -148.92, 's', 4.4, 'blue', 'NORTH CHECKPOINT'); K.sign('北検問所', 0, 5.47, -159.08, 'n', 4.4, 'blue', 'NORTH CHECKPOINT');
  // gate leaves folded back along the wall gap, raised boom, lane island
  w.B(-5.14, 0, -164.8, -5.0, 3.0, -160.4, 'container', { color: '#4a5258', uvs: 0.5 }); w.B(5.0, 0, -164.8, 5.14, 3.0, -160.4, 'container', { color: '#4a5258', uvs: 0.5 });
  w.C(-5.7, 0, -148.4, 0.32, 1.25, 0.32, 'paint', { color: '#d8d8d0' }); K.beam('ometal', -5.7, 1.15, -148.4, -3.0, 5.0, -148.4, 0.1, '#b02a2a');
  w.B(-0.5, 0, -157, 0.5, 0.2, -151, 'concrete'); K.bollard(0, -150.6, 0.9); K.bollard(0, -157.4, 0.9);
  // defences + queue of abandoned vehicles (cover along the north road)
  K.jersey(-2.6, -143, 'x', true); K.jersey(2.6, -137, 'x', true); K.jersey(-10.5, -144.5, 'x'); K.jersey(9.6, -143, 'x');
  K.bags(-13, -148.6, -9.6, -148.6); K.bags(-13, -148.6, -13, -152); K.bags(-9.6, -148.6, -9.6, -152);
  K.hesco(13.5, -146.5, 18.8, -146.5, true);
  K.veh(15, -154.5, 0, 'pickup', { color: '#3e4a34' });
  K.veh(2.3, -121, 0, 'bus', { wreck: true }); K.veh(-2.2, -131.5, 2, 'car', { wreck: true }); K.veh(-2.4, -105, 2, 'boxtruck', { color: '#5a6a5a' }); K.veh(2.2, -95, 0, 'car', { wreck: true });
  K.mast(-14.5, -157, 8, 0.4);
  for (const s of [-0.6, 0.6]) w.C(5.8 + s, 0, -139.6, 0.1, 2.0, 0.1, 'paint', { color: '#4a4e50', collide: false });
  w.B(5.0, 1.2, -139.66, 6.6, 2.1, -139.54, 'paint', { color: '#c9c7bc' });
  K.sign('止まれ 検問中', 5.8, 1.65, -139.52, 's', 1.5, 'red', 'STOP — CHECKPOINT');
  for (const [x, z] of [[-4.3, -140], [-3.4, -139.2], [4.2, -134.5], [3.4, -133.6], [-1, -146]]) K.mesh('ometal', 'cone8', x, 0.3, z, 0.17, 0.6, 0.17, '#c85a1c');
  K.stain(0, -2.5, -154, 5, 6, 0.4); K.stain(0, 3, -152, 4, 5, 1.8); K.stain(2, 2.5, -144, 2.6, 12, 0.05);
}

// ------------------------------------------------------------ freight station (exfil 貨物線路の踏切)
export function railYard(w, K) {
  const R = mulberry32(2203);
  const cx = -96, cz = 116;
  w.B(-HALF - 14, 0, 104.6, -24, 0.05, 121.4, 'ogravel', { collide: false, color: '#6b655b' });
  const track = (z, xa, xb) => {
    for (let x = xa + 0.3; x < xb - 0.3; x += K.low ? 1.3 : 0.85) w.B(x, 0.05, z - 1.25, x + 0.24, 0.14, z + 1.25, 'wood', { collide: false, uvs: 0.6 });
    for (const r of [-0.72, 0.72]) w.B(xa, 0.14, z + r - 0.04, xb, 0.28, z + r + 0.04, 'rust', { collide: false });
  };
  track(113, -HALF - 14, -26); track(119, -HALF - 14, -26); track(107, -152, -40);
  // buffer stops
  for (const [bx, bz] of [[-26, 113], [-26, 119], [-40, 107], [-152.6, 107]]) { w.C(bx + 0.4 * Math.sign(bx + 100), 0, bz, 0.7, 1.3, 2.4, 'rust'); w.C(bx + 0.4 * Math.sign(bx + 100), 0.95, bz, 0.78, 0.3, 2.6, 'paint', { color: '#b02a2a', collide: false }); }
  // rolling stock
  const wagon = (x, z, kind, color) => {
    const L = kind === 'loco' ? 14 : 13, h2 = L / 2;
    w.B(x - h2 + 0.25, 0.72, z - 1.38, x + h2 - 0.25, 1.0, z + 1.38, 'paint', { color: '#232526' });
    for (const s of [-1, 1]) {
      const bx = x + s * (h2 - 2.6);
      w.B(bx - 1.5, 0.28, z - 1.1, bx + 1.5, 0.72, z + 1.1, 'paint', { color: '#1a1b1c' });
      for (const ax of [-0.9, 0.9]) for (const sz of [-0.72, 0.72]) K.cyl('ometal', bx + ax, 0.7, z + sz - 0.07, bx + ax, 0.7, z + sz + 0.07, 0.44, '#2a2422', 10);
      w.C(x + s * (h2 + 0.02), 0.72, z, 0.5, 0.26, 0.4, 'paint', { color: '#1a1b1c', collide: false });
    }
    if (kind === 'box') {
      w.B(x - h2, 1.0, z - 1.5, x + h2, 3.85, z + 1.5, 'container', { color, uvs: 0.4 });
      w.B(x - h2 - 0.05, 3.85, z - 1.56, x + h2 + 0.05, 3.98, z + 1.56, 'paint', { color: '#2e2a28' });
      for (const s of [-1, 1]) { w.B(x - 1.3, 1.1, z + s * 1.5, x + 1.3, 3.7, z + s * 1.56, 'paint', { color: '#2e2a28', collide: false }); w.B(x - 3.2, 3.7, z + s * 1.5, x + 3.2, 3.78, z + s * 1.58, 'paint', { color: '#1a1b1c', collide: false }); }
      K.streak('x', z + 1.51, x - h2 + 0.5, x - 1.6, 1.4, 3.85, 1, 0.9); K.streak('x', z - 1.51, x + 1.6, x + h2 - 0.5, 1.4, 3.85, -1, 0.9);
    } else if (kind === 'boxopen') {   // doors slid open on both sides: you can cut through or hold the inside
      const o = { color, uvs: 0.4 };
      for (const s of [-1, 1]) { w.B(x - h2, 1.0, z + s * 1.42, x - 1.4, 3.85, z + s * 1.5, 'container', o); w.B(x + 1.4, 1.0, z + s * 1.42, x + h2, 3.85, z + s * 1.5, 'container', o); w.B(x - 1.4, 3.3, z + s * 1.42, x + 1.4, 3.85, z + s * 1.5, 'container', o); w.B(x + 1.4, 1.1, z + s * 1.5, x + 4.1, 3.3, z + s * 1.57, 'paint', { color: '#2e2a28', collide: false }); }
      w.B(x - h2, 1.0, z - 1.42, x - h2 + 0.08, 3.85, z + 1.42, 'container', o); w.B(x + h2 - 0.08, 1.0, z - 1.42, x + h2, 3.85, z + 1.42, 'container', o);
      w.B(x - h2 - 0.05, 3.85, z - 1.56, x + h2 + 0.05, 3.98, z + 1.56, 'paint', { color: '#2e2a28' });
      w.B(x - h2 + 0.1, 1.0, z - 1.4, x + h2 - 0.1, 1.03, z + 1.4, 'wood', { collide: false });
      for (const s of [-1, 1]) w.B(x - 0.5, 0, z + s * 1.62, x + 0.5, 0.5, z + s * 2.5, 'wood');
      K.crate(x - 4.6, z + 0.5, 0.9, 1.0); K.crate(x + 4.9, z - 0.4, 1.0, 1.0);
    } else if (kind === 'gondola') {
      const o = { color };
      w.B(x - h2, 1.0, z - 1.5, x + h2, 2.35, z - 1.4, 'container', o); w.B(x - h2, 1.0, z + 1.4, x + h2, 2.35, z + 1.5, 'container', o);
      w.B(x - h2, 1.0, z - 1.4, x - h2 + 0.1, 2.35, z + 1.4, 'container', o); w.B(x + h2 - 0.1, 1.0, z - 1.4, x + h2, 2.35, z + 1.4, 'container', o);
      for (let rx = x - h2 + 1.6; rx < x + h2 - 1; rx += 1.6) for (const s of [-1, 1]) w.B(rx - 0.05, 1.0, z + s * 1.5, rx + 0.05, 2.35, z + s * 1.56, 'paint', { color: '#2e2a28', collide: false });
    } else if (kind === 'flat') {
      w.container(x, z, 'x', 12.2, color, 1.0);
      for (const s of [-1, 1]) for (const rx of [-5.8, 0, 5.8]) w.B(x + rx - 0.05, 1.0, z + s * 1.3, x + rx + 0.05, 1.9, z + s * 1.38, 'paint', { color: '#2e2a28', collide: false });
    } else if (kind === 'tank') {
      K.cyl('ometal', x - h2 + 0.5, 2.4, z, x + h2 - 0.5, 2.4, z, 1.35, color, 20);
      w.B(x - h2 + 0.5, 1.0, z - 1.3, x + h2 - 0.5, 3.7, z + 1.3, 'metal', { visible: false });
      K.mesh('ometal', 'cyl10', x, 3.9, z, 0.5, 0.5, 0.5, '#2e2a28'); w.B(x - 3, 3.72, z - 0.3, x + 3, 3.77, z + 0.3, 'paint', { color: '#2e2a28', collide: false });
      for (const rx of [-3.5, 3.5]) { w.B(x + rx - 0.12, 1.0, z - 1.36, x + rx + 0.12, 2.4, z + 1.36, 'paint', { color: '#232526', collide: false }); }
      for (let y = 1.2; y < 3.7; y += 0.36) K.beam('ometal', x - 0.3, y, z + 1.37, x + 0.3, y, z + 1.37, 0.03, '#2e2a28');
    } else if (kind === 'loco') {
      w.B(x - h2 + 0.5, 1.0, z - 1.1, x + 2.2, 3.3, z + 1.1, 'paint', { color });
      w.B(x + 2.2, 1.0, z - 1.42, x + 5.0, 4.05, z + 1.42, 'paint', { color });
      w.B(x + 5.0, 1.0, z - 1.1, x + h2 - 0.4, 2.7, z + 1.1, 'paint', { color });
      w.B(x + 2.1, 4.05, z - 1.5, x + 5.1, 4.15, z + 1.5, 'paint', { color: '#2e2a28', collide: false });
      for (const s of [-1, 1]) { w.B(x + 2.5, 2.7, z + s * 1.42, x + 4.7, 3.7, z + s * 1.44, 'oglass', { collide: false }); w.B(x - h2 + 0.5, 1.25, z + s * 1.1, x + h2 - 0.4, 1.5, z + s * 1.12, 'paint', { color: '#c8a020', collide: false }); K.rail('x', z + s * 1.34, x - h2 + 0.5, x + 2.1, 1.0, '#c8c8c0', 0.9); }
      w.B(x + 5.0, 2.8, z - 1.2, x + 5.02, 3.7, z + 1.2, 'oglass', { collide: false }); w.B(x + 2.18, 3.4, z - 1.0, x + 2.2, 3.8, z + 1.0, 'oglass', { collide: false });
      K.mesh('ometal', 'cyl10', x - 2.5, 3.55, z, 0.26, 0.5, 0.26, '#1a1b1c'); w.B(x - 5.5, 3.3, z - 0.7, x - 3.4, 3.42, z + 0.7, 'paint', { color: '#2e2a28', collide: false });
      K.streak('x', z + 1.11, x - h2 + 0.6, x + 2.1, 1.5, 3.3, 1, 0.9); K.streak('x', z - 1.11, x - h2 + 0.6, x + 2.1, 1.5, 3.3, -1, 0.9);
    }
  };
  wagon(-141, 113, 'loco', '#8a3a22'); wagon(-126, 113, 'box', '#5a3a2a'); wagon(-112, 113, 'gondola', '#3a4a5a');
  wagon(-85, 113, 'boxopen', '#5c4a34'); wagon(-71, 113, 'tank', '#6a6e68'); wagon(-57, 113, 'flat', '#22508a');
  wagon(-124, 119, 'boxopen', '#4a5a3a'); wagon(-98, 119, 'box', '#4a5a3a'); wagon(-70, 119, 'gondola', '#5a3a2a'); wagon(-40, 119, 'flat', '#8a2d22');
  wagon(-128, 107, 'tank', '#3d4144'); wagon(-114, 107, 'tank', '#8a7a52'); wagon(-64, 107, 'box', '#6a4a3a');
  w.lootAt('crate', cx - 17, 1.0, cz - 3); w.lootAt('military', cx + 25, 1.0, cz + 3, 0.2);
  w.lootAt('crate', -124, 1.0, 119.6, 0.3);
  // level crossing at the west gap
  w.B(-161, 0.05, 104.6, -155, 0.27, 121.4, 'wood', { collide: false, uvs: 0.6 });
  for (const [gx, gz, s] of [[-154.4, 103.6, 1], [-161.6, 122.4, -1]]) {
    w.C(gx, 0, gz, 0.3, 1.25, 0.3, 'paint', { color: '#d8d8d0' }); K.beam('ometal', gx, 1.15, gz, gx, 5.2, gz + s * 2.6, 0.1, '#b02a2a');
    K.cyl('ometal', gx, 0, gz - s * 1.2, gx, 3.6, gz - s * 1.2, 0.06, '#2a2c2d', 6);
    K.rbox('ometal', gx, 3.2, gz - s * 1.2, 1.4, 0.16, 0.04, PI / 2, '#d8d8d0', 0, 0.6); K.rbox('ometal', gx, 3.2, gz - s * 1.2, 1.4, 0.16, 0.04, PI / 2, '#d8d8d0', 0, -0.6);
    w.B(gx - 0.05, 2.3, gz - s * 1.2 - 0.3, gx + 0.05, 2.5, gz - s * 1.2 + 0.3, 'oredlamp', { collide: false });
  }
  K.sign('踏切注意', -154.2, 2.0, 103.9, 'e', 1.4, 'warn');
  // platform + canopy
  w.B(cx - 20, 0, cz + 7, cx + 20, 1.1, cz + 12, 'concrete');
  w.B(cx - 20, 1.1, cz + 7, cx + 20, 1.106, cz + 7.3, 'paint', { collide: false, color: '#c8a020' });
  w.stairs(cx - 21.6, cz + 9.5, 'e', 3, 1.1, 0); w.stairs(cx + 21.6, cz + 9.5, 'w', 3, 1.1, 0);
  for (let px = cx - 16; px <= cx + 16; px += 8) { w.C(px, 1.1, cz + 11.5, 0.22, 3.2, 0.22, 'paint', { color: '#3f5a4a' }); K.beam('ometal', px, 3.6, cz + 11.5, px, 4.25, cz + 7.2, 0.1, '#3f5a4a'); }
  w.B(cx - 18, 4.3, cz + 6.6, cx + 18, 4.42, cz + 12.4, 'metal'); w.B(cx - 18.05, 4.1, cz + 6.55, cx + 18.05, 4.3, cz + 6.65, 'paint', { color: '#3f5a4a', collide: false });
  for (const lx of [-12, -4, 4, 12]) w.B(cx + lx - 0.6, 4.24, cz + 9.2, cx + lx + 0.6, 4.3, cz + 9.6, 'olampOff', { collide: false });
  for (const bx of [-14, 2, 14]) { w.C(cx + bx, 1.1, cz + 10.9, 2.2, 0.45, 0.5, 'wood'); w.C(cx + bx, 1.55, cz + 11.1, 2.2, 0.4, 0.08, 'wood', { collide: false }); }
  K.crate(cx - 8, cz + 10, 1.0, 1.1); K.crate(cx - 6.9, cz + 10.2, 0.8, 1.1); K.pallet(cx + 8, cz + 9, 2, 0.9, '#8a8474', 1.1);
  K.sign('第七貨物駅', cx, 3.9, cz + 6.52, 'n', 4, 'white', 'ZONE 7 FREIGHT'); K.sign('第七貨物駅', cx - 14, 2.6, cz + 11.63, 'n', 2.2, 'blue');
  // station building on the platform (waiting room + freight office), porch stairs to the south
  const y0 = 1.1, bx0 = cx - 11, bx1 = cx + 11, bz0 = cz + 13, bz1 = cz + 21;
  w.B(bx0 - 1, 0, cz + 12, bx1 + 1, y0, bz1 + 1.5, 'concrete');
  const sN = [D(cx - 6), D(cx + 6), WIN(cx, 2.4), WIN(cx - 9.5, 1.4)], sS = [D(cx), WIN(cx - 6, 2.0), WIN(cx + 6, 2.0)];
  w.shell(bx0, bz0, bx1, bz1, y0, 3.4, { mat: 'brick', t: 0.3, roofMat: 'concreteDark', ops: { n: sN, s: sS, e: [WIN(cz + 17, 1.8)], w: [WIN(cz + 17, 1.8)] } });
  K.gable(bx0 - 0.3, bz0 - 0.3, bx1 + 0.3, bz1 + 0.3, y0 + 3.7, 1.9, 'x', '#5a4a42', '#7a4a3a', 0.5);
  w.wall('z', cx + 3, bz0, bz1, y0, 3.4, 0.15, 'concrete', [{ at: cz + 17, w: 1.1, y1: 2.2 }]);
  w.stairs(cx, bz1 + 1.5 + 5 * 0.32, 'n', 2.4, y0, 0);   // 5 steps rising north onto the porch
  K.rail('x', bz1 + 1.46, bx0 - 1, cx - 1.2, y0, '#3f5a4a'); K.rail('x', bz1 + 1.46, cx + 1.2, bx1 + 1, y0, '#3f5a4a'); K.rail('z', bx0 - 0.96, bz0, bz1 + 1.5, y0, '#3f5a4a'); K.rail('z', bx1 + 0.96, bz0, bz1 + 1.5, y0, '#3f5a4a');
  for (const bz of [bz0 + 0.6, bz1 - 0.6]) w.C(cx - 9.2, y0, bz, 2.6, 0.45, 0.5, 'wood');   // benches clear of the north door
  w.C(cx - 1.5, y0, cz + 15, 0.8, 1.05, 3.0, 'paint', { color: '#5a4a3a' });   // ticket counter
  w.C(cx + 8, y0, bz0 + 0.8, 2.0, 0.75, 0.8, 'wood'); w.lootAt('computer', cx + 8.4, y0 + 0.75, bz0 + 0.8);
  w.C(cx + 10.4, y0, cz + 18.5, 0.6, 1.9, 2.4, 'paint', { color: '#5a5a55' });
  w.lootAt('toolbox', cx + 9.5, y0, bz1 - 0.7); w.lootAt('filing', cx + 3.6, y0, cz + 19.5, PI / 2); w.lootAt('jacket', cx - 9.2, y0 + 0.45, bz1 - 0.6, 0.2);
  K.sign('待合室', cx - 6, y0 + 2.6, bz0 - 0.17, 'n', 1.2, 'white'); K.sign('貨物取扱所', cx + 6, y0 + 2.6, bz0 - 0.17, 'n', 1.6, 'white');
  K.streak('x', bz1 + 0.16, bx0 + 1, bx0 + 5, y0 + 0.6, y0 + 3.4, 1, 0.9); K.streak('x', bz1 + 0.16, cx + 3, cx + 9, y0 + 1.0, y0 + 3.4, 1, 0.8);
  // signal box (two storeys, west end) — overlooks the crossing
  const gx0 = -151, gx1 = -146, gz0 = 124, gz1 = 129;
  K.shell(gx0, gz0, gx1, gz1, 0, 2.8, { mat: 'brick', t: 0.3, roofMat: 'concrete', over: 0.15, ops: { e: [D(126.5, 1.0, 2.1)], n: [WIN(-148.5, 1.2, 1.2, 2.0)] } });
  const uy = 3.1;
  K.shell(gx0, gz0, gx1, gz1, uy, 2.5, { mat: 'paint', color: '#6f7f70', t: 0.15, floor: false, roofMat: 'metal', over: 0.4, ops: { n: [WIN(-148.5, 3.8, 0.9, 2.0)], s: [D(-146.8, 0.9, 2.0), WIN(-149.6, 1.6, 0.9, 2.0)], e: [WIN(126.5, 3.8, 0.9, 2.0)], w: [WIN(126.5, 3.8, 0.9, 2.0)] } });
  K.gable(gx0 - 0.4, gz0 - 0.4, gx1 + 0.4, gz1 + 0.4, uy + 2.8, 1.1, 'x', '#5a4a42', '#6f7f70', 0.3);
  K.stair(-151.5, 129.85, 'e', 1.2, 0, uy, { rails: 's' });
  K.deck(-147.6, 129.2, -146.0, 130.45, uy, 'se');
  for (const px of [-147.5, -146.1]) w.C(px, 0, 130.35, 0.12, uy - 0.08, 0.12, 'paint', { color: '#3c403e' });
  w.C(-148.5, uy, 124.7, 3.4, 0.8, 0.5, 'paint', { color: '#3a3d3c' });
  for (let i = 0; i < 8; i++) K.beam('ometal', -150 + i * 0.42, uy + 0.8, 124.7, -150 + i * 0.42, uy + 1.5, 124.9 + (i % 3) * 0.12, 0.04, i % 2 ? '#b02a2a' : '#22508a');
  w.lootAt('filing', -150.4, uy, 128.3, PI / 2); w.lootAt('computer', -147.2, uy + 0.8, 124.75);
  w.lootAt('toolbox', -150.3, 0, 128.3); w.C(-150.2, 0, 125, 1.0, 1.6, 1.2, 'paint', { color: '#5a6068' });
  K.sign('信号所', gx1 + 0.17, uy - 0.45, 126.5, 'e', 1.6, 'white', 'SIGNAL BOX');
  // goods shed north of the siding
  const sx0 = -84, sx1 = -54, sz0 = 90, sz1 = 102, sh = 6, GC = '#7c8c7c';
  const oW = [{ at: 96, w: 6, y0: 0, y1: 4.2 }], oS = [{ at: -74, w: 4, y0: 0, y1: 3.4 }, { at: -62, w: 4, y0: 0, y1: 3.4 }], oN = [D(-70)];
  const hi = (at) => ({ at, w: 2.4, y0: 4.0, y1: 5.2 });
  K.shell(sx0, sz0, sx1, sz1, 0, sh, { mat: 'container', color: GC, uvs: 0.4, t: 0.25, roofMat: 'metal', over: 0.15, ops: { w: oW, e: oW, s: oS, n: [...oN, hi(-80), hi(-60)] } });
  K.gable(sx0 - 0.12, sz0 - 0.12, sx1 + 0.12, sz1 + 0.12, sh + 0.3, 2.6, 'x', '#6a6f6c', GC, 0.7);
  const trim = { collide: false };
  w.wall('x', sz0, sx0 - 0.18, sx1 + 0.18, 0, 0.9, 0.36, 'concrete', oN, trim); w.wall('x', sz1, sx0 - 0.18, sx1 + 0.18, 0, 0.9, 0.36, 'concrete', oS, trim);
  w.wall('z', sx0, sz0, sz1, 0, 0.9, 0.36, 'concrete', oW, trim); w.wall('z', sx1, sz0, sz1, 0, 0.9, 0.36, 'concrete', oW, trim);
  K.frame('z', sx0, 96, 6, 0, 4.2, -1, '#3a4a40', 0.22); K.frame('z', sx1, 96, 6, 0, 4.2, 1, '#3a4a40', 0.22);
  w.B(sx0 - 0.4, 0, 102.2, sx1 + 0.4, 0.3, 104.4, 'concrete');
  K.sign('貨物上屋', sx0 - 0.17, 5.0, 96, 'w', 3.4, 'plate', 'GOODS SHED'); K.sign('貨物上屋', sx1 + 0.17, 5.0, 96, 'e', 3.4, 'plate', 'GOODS SHED');
  K.streak('x', sz0 - 0.14, -78, -72, 2.4, sh, -1, 0.9); K.streak('x', sz1 + 0.14, -70, -65, 3.5, sh, 1, 0.9); K.streak('x', sz0 - 0.14, -64, -57, 2.0, sh, -1, 0.8);
  w.container(-78.5, 92, 'x', 6.1, '#3a6b7a');
  for (const [px, pz, n, ld] of [[-58, 91.6, 2, 1.0], [-56.6, 91.6, 1, 1.4], [-58.2, 93.2, 3, 0], [-66, 100.6, 1, 1.2], [-80, 100.4, 2, 0.8], [-81.5, 100.4, 4, 0]]) K.pallet(px, pz, n, ld);
  K.crate(-64.5, 91.4, 1.2); K.crate(-63.2, 91.5, 1.0); K.crate(-64.4, 91.4, 1.0, 1.2); K.crate(-56, 100.6, 1.1);
  K.veh(-70, 99, 1, 'forklift');
  w.C(-83.2, 0, 100.2, 0.8, 0.75, 1.6, 'wood'); w.lootAt('filing', -83.3, 0, 98.6, PI / 2);
  w.lootAt('crate', -60.6, 0, 91.5, 0.1); w.lootAt('weaponbox', -76.5, 0, 93.9, 0); w.lootAt('crate', -57.8, 0.45, 93.2, 0.4);
  K.stain(0, -69, 96, 8, 6, 0.3, 0.05, 0.8); K.stain(2, -69, 96, 2.8, 20, PI / 2, 0.05, 0.6);
  // lineside: signals, sleeper stacks, rail piles
  for (const [px, pz] of [[-131, 110], [-48, 116]]) {
    K.cyl('ometal', px, 0, pz, px, 6, pz, 0.08, '#2a2c2d', 6); w.B(px - 0.08, 0, pz - 0.08, px + 0.08, 6, pz + 0.08, 'metal', { visible: false });
    w.B(px - 0.2, 4.9, pz - 0.12, px + 0.2, 6.0, pz + 0.12, 'paint', { color: '#151617', collide: false }); w.B(px - 0.09, 5.55, pz + 0.12, px + 0.09, 5.75, pz + 0.14, 'oredlamp', { collide: false });
    for (let y = 0.5; y < 4.8; y += 0.4) K.beam('ometal', px - 0.2, y, pz + 0.12, px + 0.2, y, pz + 0.12, 0.025, '#2a2c2d');
  }
  for (const [px, pz] of [[-100, 103.2], [-137, 103.4], [-46, 110]]) { for (let k = 0; k < 4; k++) w.B(px - 1.25, k * 0.3, pz - 0.6 + (k % 2) * 0.06, px + 1.25, k * 0.3 + 0.26, pz + 0.6, 'wood', { collide: false, uvs: 0.6 }); w.B(px - 1.25, 0, pz - 0.6, px + 1.25, 1.16, pz + 0.66, 'wood', { visible: false }); }
  for (let k = 0; k < 5; k++) w.B(-118, 0.02 + (k % 2) * 0.13, 102 + k * 0.17, -106, 0.15 + (k % 2) * 0.13, 102.1 + k * 0.17, 'rust', { collide: false });
  K.mast(-118, 129.5, 9, PI / 2); K.mast(-74, 129.5, 9, PI / 2);
  w.pois.push({ x: cx + 10, z: cz + 28 }, { x: -44, z: 110 });
}

// ------------------------------------------------------------ tank farm
export function fuelTanks(w, K) {
  const tank = (x, z, r, h, col, label) => {
    K.mesh('ometal', 'cyl20', x, h / 2, z, r, h, r, col);
    for (let y = 2.2; y < h - 0.5; y += 2.2) K.mesh('ometal', 'cyl20', x, y, z, r * 1.006, 0.1, r * 1.006, '#6a6a62');
    K.mesh('ometal', 'cyl20', x, h + 0.06, z, r * 1.02, 0.14, r * 1.02, '#5f5f58'); K.mesh('ometal', 'cyl20', x, 0.2, z, r * 1.04, 0.4, r * 1.04, '#77756c');
    K.mesh('ometal', 'cyl10', x, h + 0.45, z, 0.35, 0.7, 0.35, '#5a5c58'); w.C(x, h, z, 0.6, 0.8, 0.6, 'metal', { visible: false });
    const a = r * 0.924, b = r * 0.383, c = r * 0.707;
    w.B(x - a, 0, z - b, x + a, h, z + b, 'metal', { visible: false }); w.B(x - b, 0, z - a, x + b, h, z + a, 'metal', { visible: false }); w.B(x - c, 0, z - c, x + c, h, z + c, 'metal', { visible: false });
    if (label) K.sign(label, x, h * 0.62, z + r + 0.06, 's', 2.4, 'white');
  };
  tank(12, 118, 6, 9, '#b9b6a8', 'T-1 軽油'); tank(28, 114, 5, 9, '#a9aea2', 'T-2 重油'); tank(28, 129, 4, 7, '#8a6a52', 'T-3');
  // bund wall with step-over gaps
  const gap = (at, wd) => ({ at, w: wd, y0: 0, y1: 99 });
  w.wall('x', 105, 2, 38, 0, 0.9, 0.35, 'concrete', [gap(20, 3)]); w.wall('x', 136, 2, 38, 0, 0.9, 0.35, 'concrete', [gap(18, 3)]);
  w.wall('z', 2, 105, 136, 0, 0.9, 0.35, 'concrete', [gap(127.5, 2.4)]); w.wall('z', 38, 105, 136, 0, 0.9, 0.35, 'concrete', [gap(122, 2.4)]);
  K.streak('x', 104.8, 4, 16, 0.05, 0.9, -1, 0.8); K.streak('x', 104.8, 24, 36, 0.05, 0.9, -1, 0.8); K.streak('z', 38.2, 108, 118, 0.05, 0.9, 1, 0.8);
  // stairs to the top of T-1 and a bridge to T-2 (overlooks the south road; exposed)
  const ty = 9.05;
  K.stair(4.5, 125, 'e', 1.4, 0, 4.5); K.deck(10.2, 124.3, 11.8, 125.7, 4.5, 's');
  K.stair(11.8, 125, 'e', 1.4, 4.5, ty, { rails: 's' }); K.rail('x', 124.34, 13.6, 15.5, 6);
  K.deck(15.5, 120.5, 19.1, 124.3, ty, 'e'); K.deck(17.5, 124.3, 19.1, 125.7, ty, 'se'); K.rail('x', 124.26, 15.5, 17.5, ty);   // the landing starts where the flight ends (head room) K.rail('x', 120.54, 17.9, 19.1, ty);
  for (const [px, pz, ph] of [[10.3, 125.6, 4.42], [11.7, 125.6, 4.42], [19, 125.6, ty - 0.08], [19, 121, ty - 0.08]]) w.C(px, 0, pz, 0.14, ph, 0.14, 'paint', { color: '#3c403e' });
  K.deck(16.5, 115.2, 24.5, 116.8, ty, 'ns');
  K.rail('x', 112.04, 9, 15, 9); K.rail('z', 6.04, 115, 121, 9); K.rail('z', 17.96, 117.2, 120.3, 9);
  K.rail('x', 109.04, 25.5, 30.5, 9); K.rail('z', 32.96, 111.5, 116.5, 9); K.rail('x', 118.96, 25.5, 30.5, 9);
  w.lootAt('toolbox', 29, 9, 113, 0.4);
  // pipework
  const pipe = (ax, az, bx, bz, y = 0.5, r = 0.2, col = '#7a5a40') => {
    K.cyl('ometal', ax, y, az, bx, y, bz, r, col, 10);
    w.B(Math.min(ax, bx) - (ax === bx ? r : 0), 0, Math.min(az, bz) - (az === bz ? r : 0), Math.max(ax, bx) + (ax === bx ? r : 0), y + r, Math.max(az, bz) + (az === bz ? r : 0), 'metal', { visible: false });
  };
  pipe(17.6, 119.5, 23.4, 119.5); pipe(28, 118.8, 28, 125.2); pipe(6.2, 130.5, 24.2, 130.5, 0.45, 0.16, '#6a6e68');
  for (const [vx, vz] of [[20.5, 119.5], [28, 122], [15, 130.5]]) { K.mesh('ometal', 'cyl10', vx, 1.0, vz, 0.08, 0.6, 0.08, '#8a2a22'); K.mesh('ometal', 'cyl10', vx, 1.32, vz, 0.28, 0.05, 0.28, '#8a2a22'); }
  // overhead feed to the loading gantry
  for (const pz of [101.5, 108.5]) { for (const s of [-0.5, 0.5]) { w.C(15.5 + s, 0, pz, 0.16, 3.7, 0.16, 'paint', { color: '#3c403e' }); } K.beam('ometal', 14.6, 3.7, pz, 16.4, 3.7, pz, 0.14, '#3c403e'); }
  for (const s of [-0.25, 0.25]) { K.cyl('ometal', 15.5 + s, 3.95, 98.5, 15.5 + s, 3.95, 112.9, 0.14, s < 0 ? '#7a5a40' : '#6a6e68', 10); K.cyl('ometal', 15.5 + s, 3.95, 112.9, 15.5 + s, 1.0, 112.9, 0.14, s < 0 ? '#7a5a40' : '#6a6e68', 10); }
  // loading gantry (mid-height deck) + a tanker left at the bay
  for (const [px, pz] of [[13.15, 93.15], [17.85, 93.15], [13.15, 98.85], [17.85, 98.85]]) w.C(px, 0, pz, 0.26, 5.6, 0.26, 'paint', { color: '#3c403e' });
  K.deck(13, 93, 18, 99, 3.4, 'nse'); K.rail('z', 13.04, 93, 95.3, 3.4); K.rail('z', 13.04, 96.7, 99, 3.4);
  K.stair(8.5, 96, 'e', 1.3, 0, 3.4);
  w.B(12.8, 5.6, 92.8, 18.2, 5.75, 99.2, 'metal');
  for (const az of [94.5, 97.5]) { K.cyl('ometal', 17.6, 4.6, az, 20.6, 4.2, az, 0.09, '#6a6e68', 6); K.cyl('ometal', 20.6, 4.2, az, 20.9, 3.5, az, 0.09, '#1c1d1e', 6); }
  w.B(13.9, 5.8, 92.76, 17.1, 6.7, 92.84, 'paint', { color: '#c9c7bc', collide: false });
  K.sign('火気厳禁', 15.5, 6.25, 92.74, 'n', 3, 'red', 'NO OPEN FLAME'); K.sign('危険物 出荷場', 15.5, 4.45, 99.22, 's', 3, 'warn', 'FUEL LOADING BAY');
  K.veh(21.5, 96, 0, 'tanker', { color: '#5a6a5a' });
  w.lootAt('toolbox', 17, 3.4, 94.2, 0.5);
  // pump house
  K.shell(31, 96, 37, 101, 0, 3, { mat: 'concrete', t: 0.22, ops: { w: [D(98.5, 1.1, 2.15)], n: [WIN(34, 1.6, 1.1, 2.0)] } });
  K.mesh('ometal', 'cyl10', 35.5, 0.55, 99.6, 0.45, 1.1, 0.45, '#3f5a4a'); w.C(35.5, 0, 99.6, 0.9, 1.1, 0.9, 'metal', { visible: false }); K.cyl('ometal', 35.5, 0.9, 99.6, 35.5, 0.9, 96.3, 0.12, '#7a5a40', 6);
  w.C(33.5, 0, 100.3, 2.2, 0.8, 0.7, 'wood'); w.lootAt('toolbox', 33.2, 0.8, 100.3); w.lootAt('filing', 31.6, 0, 96.7, PI / 2);
  K.sign('ポンプ室', 30.86, 2.5, 98.5, 'w', 1.4, 'white'); K.streak('z', 30.88, 99.3, 100.8, 0.8, 3.0, -1, 0.8); K.streak('x', 101.12, 32, 36, 1.0, 3.0, 1, 0.9);
  w.lootAt('toolbox', 20, 0, 126);
  for (const [dx, dz, c] of [[5, 108, '#6a2a2a'], [5.7, 108.3, '#6a2a2a'], [5.2, 109, '#555'], [36, 133.5, '#2a4a6a'], [35.3, 134, '#6a2a2a'], [24, 103, '#3a4a2a']]) K.drum(dx, dz, c);
  w.C(3.3, 0, 113, 0.5, 1.3, 0.9, 'paint', { color: '#b02a2a' }); w.C(36.8, 0, 127, 0.5, 1.3, 0.9, 'paint', { color: '#b02a2a' });
  K.stain(0, 20, 110, 8, 7, 0.4, 0.03, 0.9); K.stain(0, 22, 124, 6, 6, 1.6, 0.03, 0.9); K.stain(0, 21.5, 96, 5, 9, 0, 0.03, 0.8); K.stain(0, 10, 128, 7, 5, 2.5, 0.03, 0.8);
}

// ------------------------------------------------------------ radio tower (climbable observation deck) + hut
export function radioTower(w, K) {
  const cx = 128, cz = 142, RC = '#9a3a2a', WCc = '#d8d4c8', DY = 12;
  const legs = [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]];
  for (const [dx, dz] of legs) {
    K.cyl('ometal', cx + dx, 0, cz + dz, cx + dx, 14, cz + dz, 0.15, RC, 6);
    w.C(cx + dx, 0, cz + dz, 0.9, 0.6, 0.9, 'concrete'); w.B(cx + dx - 0.15, 0.6, cz + dz - 0.15, cx + dx + 0.15, 14, cz + dz + 0.15, 'metal', { visible: false });
    K.cyl('ometal', cx + dx, 14, cz + dz, cx + dx * 0.12, 40, cz + dz * 0.12, 0.1, RC, 6);
  }
  // ring beams every 3 m, X-bracing on the north and south faces only (stairs land east/west)
  for (let y = 3; y <= 12; y += 3) for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) K.beam('ometal', cx + legs[a][0], y - 0.1, cz + legs[a][1], cx + legs[b][0], y - 0.1, cz + legs[b][1], 0.12, y % 6 ? RC : WCc);
  for (let y = 0; y < 12; y += 3) for (const dz of [-2.5, 2.5]) { K.beam('ometal', cx - 2.5, y, cz + dz, cx + 2.5, y + 3, cz + dz, 0.07, RC); K.beam('ometal', cx + 2.5, y, cz + dz, cx - 2.5, y + 3, cz + dz, 0.07, RC); }
  // upper mast: tapering lattice, antennas, beacon
  for (let y = 14; y < 40; y += 3.25) {
    const k0 = 1 - 0.88 * (y - 14) / 26, k1 = 1 - 0.88 * (y + 3.25 - 14) / 26, col = Math.floor((y - 14) / 6.5) % 2 ? WCc : RC;
    for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) {
      K.beam('ometal', cx + legs[a][0] * k0, y, cz + legs[a][1] * k0, cx + legs[b][0] * k0, y, cz + legs[b][1] * k0, 0.07, col);
      K.beam('ometal', cx + legs[a][0] * k0, y, cz + legs[a][1] * k0, cx + legs[b][0] * k1, y + 3.25, cz + legs[b][1] * k1, 0.05, col);
    }
  }
  K.cyl('ometal', cx, 40, cz, cx, 44, cz, 0.05, '#c8c8c0', 6);
  for (const [y, a] of [[20, 0.5], [24, 2.4], [29, 4.2]]) { K.mesh('ometal', 'cyl10', cx + Math.cos(a) * 1.6, y, cz + Math.sin(a) * 1.6, 0.7, 0.3, 0.7, '#d8d8d0', PI / 2, -a, 0); }
  for (const [y, dx] of [[33, 0.9], [36, -0.8]]) K.cyl('ometal', cx + dx, y, cz, cx + dx, y + 2.6, cz, 0.06, '#c8c8c0', 6);
  w.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ff3020', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  w.beacon.position.set(cx, 44.3, cz); w.beacon.scale.setScalar(3); w.objects.add(w.beacon);
  // guy wires
  for (const [ax, az] of [[cx - 18, cz], [cx + 19.5, cz], [cx, cz - 18], [cx, cz + 18]]) { K.cyl('ometal', cx + Math.sign(ax - cx) * 0.9, 30, cz + Math.sign(az - cz) * 0.9, ax, 0.6, az, 0.02, '#2a2c2d', 6); w.C(ax, 0, az, 1.0, 0.8, 1.0, 'concrete'); }
  // switchback stairs inside the tower: lane A (north) climbs east, lane B (south) climbs west
  const zA = 140.65, zB = 143.35, xw = 125.9, xe = 129.8;
  K.stair(xw, zA, 'e', 1.3, 0, 3); K.deck(xe, 140.0, 131.3, 144.0, 3, 'nse');
  K.stair(xe, zB, 'w', 1.3, 3, 6); K.deck(124.4, 140.0, xw, 144.0, 6, 'nsw');
  K.stair(xw, zA, 'e', 1.3, 6, 9); K.deck(xe, 140.0, 131.3, 144.0, 9, 'nse');
  K.stair(xe, zB, 'w', 1.3, 9, DY);
  // observation deck with the stairwell cut out
  const dk = (ax0, az0, ax1, az1) => w.B(ax0, DY - 0.1, az0, ax1, DY, az1, 'paint', { color: '#3c403e', surface: 'metal' });
  dk(123.5, 137.5, 132.5, 142.7); dk(123.5, 144.0, 132.5, 146.5); dk(123.5, 142.7, xw, 144.0); dk(xe, 142.7, 132.5, 144.0);
  K.rail('x', 137.54, 123.5, 132.5, DY); K.rail('x', 146.46, 123.5, 132.5, DY); K.rail('z', 123.54, 137.5, 146.5, DY); K.rail('z', 132.46, 137.5, 146.5, DY);
  K.rail('x', 142.66, xw, xe, DY); K.rail('z', xe + 0.04, 142.7, 144.0, DY);
  w.B(123.6, DY, 137.6, 127.5, DY + 1.1, 137.68, 'metal'); w.B(123.6, DY, 137.6, 123.68, DY + 1.1, 141, 'metal'); w.B(129, DY, 146.32, 132.4, DY + 1.1, 146.4, 'metal');
  w.C(131.3, DY, 138.6, 1.2, 1.3, 0.9, 'paint', { color: '#7d8580' }); w.C(124.6, DY, 145.4, 0.9, 0.7, 0.9, 'wood');
  K.mesh('ometal', 'cyl10', 132.9, DY + 1.6, 139.5, 0.6, 0.25, 0.6, '#d8d8d0', 0, 0, PI / 2); K.mesh('ometal', 'cyl10', 123.1, DY + 1.6, 145, 0.6, 0.25, 0.6, '#d8d8d0', 0, 0, PI / 2);
  w.lootAt('military', 130.9, DY, 145.3, 0.2);
  // hut
  w.shell(cx - 12, cz - 4, cx - 5, cz + 3, 0, 3, { mat: 'concrete', t: 0.25, ops: { e: [{ at: cz, w: 1.2, y0: 0, y1: 2.2 }], n: [{ at: cx - 8.5, w: 2, y0: 1, y1: 2 }] } });
  w.lootAt('computer', cx - 11.2, 0.75, cz + 2.2); w.C(cx - 10.5, 0, cz + 2.3, 2.4, 0.75, 0.8, 'wood');
  w.lootAt('filing', cx - 11.4, 0, cz - 3.3);
  w.C(cx - 6.3, 0, cz - 3.2, 1.4, 1.9, 0.6, 'paint', { color: '#5a6068' });
  K.mesh('ometal', 'dome', cx - 9, 3.9, cz - 1, 0.9, 0.5, 0.9, '#d8d8d0', PI * 0.8, 0.4, 0); K.cyl('ometal', cx - 9, 3.3, cz - 1, cx - 9, 3.9, cz - 1, 0.05, '#55595a', 6);
  w.C(cx - 7, 3.3, cz + 1.5, 1.2, 0.7, 0.9, 'metal');
  K.cyl('ometal', cx - 5, 2.9, cz - 2, cx - 2.6, 2.9, cz - 2.4, 0.05, '#1c1d1e', 6);
  K.sign('第七無線中継所', cx - 4.86, 2.6, cz, 'e', 2.2, 'white', 'RELAY STATION 7'); K.streak('x', cz - 4.14, cx - 11.5, cx - 6, 0.8, 3.0, -1, 0.9); K.streak('z', cx - 12.14, cz - 3, cz + 2, 1.0, 3.0, -1, 0.8);
  // generator set + fuel drums north of the hut
  w.C(119.5, 0, 131.5, 2.4, 1.4, 1.2, 'paint', { color: '#b8862a' }); w.C(119.5, 1.4, 131.5, 0.3, 0.7, 0.3, 'paint', { color: '#222', collide: false });
  for (const [dx, dz, c] of [[117.2, 131.2, '#6a2a2a'], [117.3, 132, '#6a2a2a'], [116.5, 131.6, '#555']]) K.drum(dx, dz, c);
  // compound fence
  K.fence('x', 127, 112, 146, [{ at: 124, w: 4 }]); K.fence('x', 150, 112, 146, [{ at: 138, w: 2 }]);
  K.fence('z', 112, 127, 150, [{ at: 140, w: 1.6 }]); K.fence('z', 146, 127, 150, [{ at: 144.5, w: 3 }]);
  w.B(122, 0, 123.6, 122.06, 2.3, 127, 'ofence', { noBullet: true, uvs: 0.5, surface: 'metal' });
  K.sign('無線塔 立入禁止', 118, 1.8, 126.94, 'n', 2.2, 'red', 'KEEP OUT'); K.sign('高所 転落注意', 125.4, 1.6, 139.3, 'w', 1.6, 'warn');
  K.stain(0, 128, 133, 6, 5, 0.6, 0.03, 0.7); K.stain(2, 124, 130, 2.6, 8, 0, 0.03, 0.7);
  w.pois.push({ x: cx - 4, z: cz - 9 });
}

// ------------------------------------------------------------ ravine, rocks, water, footbridge, culvert
export function ravine(w, K) {
  const R = mulberry32(777);
  for (const [hx, hz, hr] of HILLS) {
    const n = 4 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) { const a = R() * PI * 2, r = (0.15 + R() * 0.6) * hr; K.rock(hx + Math.cos(a) * r, hz + Math.sin(a) * r, 0.7 + R() * 1.1, R); }
  }
  for (const B of BERMS) for (let i = 0; i < 2; i++) { const t = 0.2 + R() * 0.6; K.rock(B[0] + (B[2] - B[0]) * t + (R() - 0.5) * 3, B[1] + (B[3] - B[1]) * t + (R() - 0.5) * 3, 0.5 + R() * 0.6, R); }
  const P = RAVINE.pts;
  for (let i = 1; i < P.length; i++) {
    const [ax, az] = P[i - 1], [bx, bz] = P[i];
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
    for (let k = 0; k < 5; k++) {
      const t = R(), side = R() < 0.5 ? -1 : 1, off = RAVINE.w * (0.55 + R() * 0.5);
      const x = ax + dx * t + (-dz / l) * side * off, z = az + dz * t + (dx / l) * side * off;
      if (Math.abs(z + 116) < 3.5) continue;   // keep the footbridge clear
      K.rock(x, z, 0.5 + R() * 0.9, R, k < 2);
    }
    for (let k = 0; k < 16; k++) {
      const t = R(), side = R() < 0.5 ? -1 : 1, off = RAVINE.w * (0.42 + R() * 0.75);
      const x = ax + dx * t + (-dz / l) * side * off, z = az + dz * t + (dx / l) * side * off;
      if (k % 4 === 0) K.bush(x, z, 0.7 + R() * 0.7); else K.grass(x, z, 1.2 + R() * 0.8);
    }
  }
  const waterMat = w.M._owater || (w.M._owater = new THREE.MeshStandardMaterial({ color: '#27322f', roughness: 0.32, metalness: 0.1, transparent: true, opacity: 0.86 }));
  for (let i = 1; i < P.length; i++) {
    const [ax, az] = P[i - 1], [bx, bz] = P[i];
    const l = Math.hypot(bx - ax, bz - az);
    const geo = new THREE.PlaneGeometry(RAVINE.w * 1.4, l + RAVINE.w * 1.2);
    geo.rotateX(-PI / 2);
    const m = new THREE.Mesh(geo, waterMat);
    m.position.set((ax + bx) / 2, WATER_Y, (az + bz) / 2);
    m.rotation.y = Math.atan2(bx - ax, bz - az);
    m.receiveShadow = true;
    w.objects.add(m);
  }
  // timber footbridge (z = -116): a second way across, with cover underneath
  w.B(127.5, 0.02, -116.9, 144.5, 0.16, -115.1, 'wood');
  for (let x = 127.7; x < 144.4; x += 0.42) w.B(x, 0.16, -116.95, x + 0.36, 0.2, -115.05, 'wood', { collide: false, uvs: 0.6 });
  K.rail('x', -116.86, 128.2, 143.8, 0.18, '#6a5238'); K.rail('x', -115.14, 128.2, 143.8, 0.18, '#6a5238');
  for (const px of [131.6, 136, 140.4]) for (const pz of [-116.7, -115.3]) w.B(px - 0.12, -2.8, pz - 0.12, px + 0.12, 0.02, pz + 0.12, 'wood');
  for (const px of [131.6, 140.4]) K.beam('ometal', px, -2.2, -116.7, px, -0.2, -115.3, 0.08, '#6a5238');
  // culvert mouth in the north wall (exfil 涸れ沢の排水管)
  w.B(124.8, 0, -164.83, 131.2, 2.5, -164.4, 'concrete');
  K.cyl('omatte', 128, 1.05, -164.6, 128, 1.05, -164.36, 1.05, '#8c8a82', 20); K.cyl('omatte', 128, 1.05, -164.5, 128, 1.05, -164.34, 0.86, '#0c0c0b', 20);
  for (const s of [-0.5, 0, 0.5]) K.beam('ometal', 128 + s, 0.2, -164.32, 128 + s, 1.9, -164.32, 0.05, '#5a4a3a');
  K.streak('x', -164.4, 126, 130, 0, 0.9, 1, 1); K.sign('排水路', 128, 2.8, -164.38, 's', 1.4, 'white', 'DRAIN');
}

// ------------------------------------------------------------ trees, bushes, grass
export function nature(w, K) {
  const R = mulberry32(99);
  const pts = [];
  for (let i = 0; i < 900; i++) {
    const a = R() * PI * 2, r = HALF + 6 + R() * 60;
    const x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r * 1.2;
    if (Math.max(Math.abs(x), Math.abs(z)) < HALF + 5) continue;
    pts.push([x, z, 0.8 + R() * 0.8]);
  }
  const clear = (x, z, r) => !w.phys.near(x, z, r).some((b) => b.y1 > 0.1) && !K.inPaved(x, z, 1.5);
  // copses on the hills
  for (const [hx, hz, hr] of HILLS) {
    for (let i = 0; i < 9; i++) {
      const a = R() * PI * 2, r = Math.sqrt(R()) * hr * 0.85;
      const x = hx + Math.cos(a) * r, z = hz + Math.sin(a) * r;
      if (!clear(x, z, 2.5)) continue;
      pts.push([x, z, 0.6 + R() * 0.5, true]);
      if (R() < 0.7) K.bush(x + 1.2 + R(), z + (R() - 0.5) * 2, 0.7 + R() * 0.6);
    }
  }
  // tree clumps + single trees in the fields
  for (let i = 0; i < 26; i++) {
    const cx = (R() * 2 - 1) * (HALF - 12), cz = (R() * 2 - 1) * (HALF - 12), n = 1 + Math.floor(R() * 4);
    for (let j = 0; j < n; j++) {
      const x = cx + (R() - 0.5) * 9, z = cz + (R() - 0.5) * 9;
      if (!clear(x, z, 4) || Math.abs(terrainH(x, z)) > 2.5 || terrainH(x, z) < -0.2) continue;
      pts.push([x, z, 0.7 + R() * 0.55, true]);
      if (R() < 0.6) K.bush(x + (R() - 0.5) * 4, z + (R() - 0.5) * 4, 0.7 + R() * 0.8);
    }
  }
  // tree line + undergrowth along the inside of the perimeter wall
  for (let i = 0; i < 150; i++) {
    const side = Math.floor(R() * 4), a = (R() * 2 - 1) * (HALF - 4), d = HALF - 2.5 - R() * 5;
    const x = side === 0 ? a : side === 1 ? a : side === 2 ? -d : d, z = side === 0 ? -d : side === 1 ? d : a;
    if (!clear(x, z, 2.2) || terrainH(x, z) < -0.2) continue;
    if (i % 4 === 0 && clear(x, z, 5)) pts.push([x, z, 0.6 + R() * 0.5, true]); else K.bush(x, z, 0.8 + R() * 0.9);
  }
  // bush thickets in the open (concealment, no collision)
  for (let i = 0; i < 60; i++) {
    const cx = (R() * 2 - 1) * (HALF - 10), cz = (R() * 2 - 1) * (HALF - 10), n = 2 + Math.floor(R() * 4);
    if (!clear(cx, cz, 3) || terrainH(cx, cz) < -0.2) continue;
    for (let j = 0; j < n; j++) { const x = cx + (R() - 0.5) * 5, z = cz + (R() - 0.5) * 5; if (clear(x, z, 1.2)) K.bush(x, z, 0.6 + R() * 0.9); }
  }
  // grass tufts
  const nG = K.low ? 700 : 2400;
  for (let i = 0; i < nG * 3 && K.inst.grass.length < nG; i++) {
    const x = (R() * 2 - 1) * (HALF - 2), z = (R() * 2 - 1) * (HALF - 2);
    if (K.inPaved(x, z, 0.5) || terrainH(x, z) < -0.4) continue;
    if (w.phys.near(x, z, 0.6).some((b) => b.y1 > 0.05 && b.y0 < 1)) continue;
    const n = 1 + Math.floor(R() * 3);
    for (let j = 0; j < n; j++) K.grass(x + (R() - 0.5) * 1.6, z + (R() - 0.5) * 1.6, 0.8 + R() * 0.9);
  }
  // instanced conifers: trunk + three-tier crown
  const trunk = new THREE.CylinderGeometry(0.13, 0.3, 4.4, 6); trunk.translate(0, 2.2, 0);
  const P = [], N = [];
  for (const [r, h, y] of [[2.4, 3.6, 4.2], [1.9, 3.2, 6.2], [1.25, 3.0, 8.2]]) {
    const c = new THREE.ConeGeometry(r, h, 7).toNonIndexed(); c.translate(0, y, 0);
    P.push(...c.attributes.position.array); N.push(...c.attributes.normal.array);
  }
  const crown = new THREE.BufferGeometry();
  crown.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); crown.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  const tM = w.M._otrunk || (w.M._otrunk = new THREE.MeshStandardMaterial({ color: '#3a2e24', roughness: 1 }));
  const cM = w.M._ocrown || (w.M._ocrown = new THREE.MeshStandardMaterial({ color: '#59684e', roughness: 1, flatShading: true }));
  const tI = new THREE.InstancedMesh(trunk, tM, pts.length), cI = new THREE.InstancedMesh(crown, cM, pts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  pts.forEach(([x, z, sc, inside], i) => {
    const gy = inside ? terrainH(x, z) : Math.max(0, (Math.max(Math.abs(x), Math.abs(z)) - HALF - 2) * 0.25);
    q.setFromAxisAngle(up, R() * 6);
    s.set(sc, sc * (0.9 + R() * 0.4), sc); v.set(x, gy - 0.2, z);
    m.compose(v, q, s); tI.setMatrixAt(i, m); cI.setMatrixAt(i, m);
    cI.setColorAt(i, col.setHSL(0.25 + R() * 0.07, 0.22 + R() * 0.12, 0.13 + R() * 0.08));
    if (inside) w.B(x - 0.3, gy - 0.5, z - 0.3, x + 0.3, gy + 4, z + 0.3, 'wood', { visible: false });
  });
  tI.castShadow = cI.castShadow = true; cI.receiveShadow = true;
  w.objects.add(tI, cI);
}
