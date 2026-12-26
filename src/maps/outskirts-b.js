// ============================================================
// GREYZONE — 旧第七物流区画: area builders, part B
// (container yard, garrison, north checkpoint, freight station, tank farm, radio tower,
//  the dry ravine and vegetation). Called from src/maps/outskirts.js.
// ============================================================
import * as THREE from 'three';
import { mulberry32 } from '../noise.js';
import { haloTexture } from '../utils.js';
import { terrainH, onTerrain, HILLS, BERMS, RAVINE, WATER_Y } from '../terrain.js';
import { D, WIN } from './outskirts-kit.js';
import { hillH } from '../world.js';
import { wagonLetters } from './lettering.js';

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
      w.look('shipcrate', () => {
      w.B(cx - 0.46, 0, z - 0.6, cx + 0.46, top, z + 0.6, 'wood');
      w.B(cx - 0.475, top - 0.14, z - 0.615, cx + 0.475, top - 0.07, z + 0.615, 'paint', { color: '#3d4436', collide: false });
      }, (place) => { for (let k = 0; k < 4 - j; k++) place(w.hash(cx, z, k) < 0.4 && w.props.has('shipcrate_mil') ? 'shipcrate_mil' : 'shipcrate', cx, k * 0.52, z, w.hash(k, cx) < 0.5 ? 0 : PI, { s: [0.92 / 1.2, 0.52 / 1.2, 1] }); });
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
  // box girders: flange plates, stiffener ribs, splice plates, rails and a walkway on top; legs: base plates, corner flanges, hazard bands (all visual)
  const vis = (c) => ({ color: c, collide: false }), DK = '#8f6c12';
  const girder = (ax0, ay0, az0, ax1, ay1, az1) => {
    const X = ax1 - ax0 > az1 - az0, a0 = X ? ax0 : az0, a1 = X ? ax1 : az1, b0 = X ? az0 : ax0, b1 = X ? az1 : ax1;
    const P = (s0, y0, t0, s1, y1, t1, c = YC) => (X ? w.B(s0, y0, t0, s1, y1, t1, 'paint', vis(c)) : w.B(t0, y0, s0, t1, y1, s1, 'paint', vis(c)));
    P(a0, ay0 - 0.05, b0 - 0.13, a1, ay0 + 0.02, b1 + 0.13); P(a0, ay1 - 0.02, b0 - 0.13, a1, ay1 + 0.05, b1 + 0.13);
    const n = Math.round((a1 - a0) / 3.1);
    for (let i = 0; i <= n; i++) { const s = a0 + ((a1 - a0) * i) / n; P(s - 0.03, ay0, b0 - 0.10, s + 0.03, ay1, b0); P(s - 0.03, ay0, b1, s + 0.03, ay1, b1 + 0.10); if (i % 4 === 2) { P(s - 0.55, ay0 + 0.15, b0 - 0.035, s + 0.55, ay1 - 0.15, b0, DK); P(s - 0.55, ay0 + 0.15, b1, s + 0.55, ay1 - 0.15, b1 + 0.035, DK); } }
    P(a0, ay1 + 0.05, (b0 + b1) / 2 - 0.05, a1, ay1 + 0.17, (b0 + b1) / 2 + 0.05, '#5b4636');                                                                  // crane rail
    if (b1 - b0 > 1.5) for (const t of [b0 + 0.06, b1 - 0.06]) { for (const h of [0.55, 1.05]) P(a0, ay1 + h, t - 0.02, a1, ay1 + h + 0.04, t + 0.02, '#a07c1a'); for (let i = 0; i <= n; i++) { const s = a0 + ((a1 - a0) * i) / n; P(s - 0.02, ay1, t - 0.02, s + 0.02, ay1 + 1.09, t + 0.02, '#a07c1a'); } }
  };
  girder(-137, 13, -13, -69, 14.5, -11); girder(-137, 13, 55, -69, 14.5, 57); girder(-137, 13, -11, -135, 14.5, 55); girder(-71, 13, -11, -69, 14.5, 55); girder(-103.7, 14.5, -12.5, -102.9, 15.6, 56.5); girder(-101.1, 14.5, -12.5, -100.3, 15.6, 56.5);
  for (const [x, z] of [[-136, -12], [-136, 56], [-70, -12], [-70, 56]]) {
    w.C(x, 0.6, z, 1.6, 0.06, 1.6, 'paint', vis(DK)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { w.C(x + sx * 0.62, 0.66, z + sz * 0.62, 0.10, 12.3, 0.10, 'paint', vis(YC)); w.C(x + sx * 0.68, 0.6, z + sz * 0.68, 0.09, 0.16, 0.09, 'paint', vis('#2a2826')); w.C(x + sx * 0.34, 0.6, z + sz * 0.72, 0.06, 0.6, 0.18, 'paint', vis(YC)); }
    for (let k = 0; k < 4; k++) w.C(x, 1.3 + k * 0.42, z, 1.225, 0.21, 1.225, 'paint', vis('#1c1b19'));
    for (let y = 4; y < 13; y += 2.6) { for (const s of [-1, 1]) { w.C(x + s * 0.63, y, z, 0.07, 0.12, 1.1, 'paint', vis(DK)); w.C(x, y, z + s * 0.63, 1.1, 0.12, 0.07, 'paint', vis(DK)); } }
  }
  for (const s of [-1, 1]) for (let x = -104.2; x < -99.6; x += 0.62) w.B(x, 16.3, 22 + s * 1.7 - 0.02, x + 0.03, 17.2, 22 + s * 1.7 + 0.02, 'paint', vis('#a07c1a'));
  K.cyl('ometal', -103.4, 16.75, 21.2, -100.6, 16.75, 21.2, 0.42, '#3b3e40', 20); K.cyl('ometal', -103.2, 16.6, 23.0, -101.8, 16.6, 23.0, 0.30, '#5a6a5e', 20); w.B(-101.5, 16.3, 22.6, -100.4, 17.0, 23.4, 'paint', vis('#4d5a50'));   // hoist drum, motor, gearbox
  // operator's cab: hung from the trolley, glazed all round and down to its floor on the load side, platform and ladder up to the bridge
  {
    const x0 = -107, x1 = -104.8, y0 = 11.9, y1 = 14.4, z0 = 20.7, z1 = 23.3, FR = '#7d5f12', G = (a, b, c, d, e, f) => w.B(a, b, c, d, e, f, 'oglass', { collide: false }), B = (a, b, c, d, e, f, k = FR) => w.B(a, b, c, d, e, f, 'paint', vis(k));
    for (const z of [z0 + 0.3, z1 - 0.3]) { B(-105.35, y1, z - 0.07, -105.15, 15.86, z + 0.07, DK); B(-105.35, 15.70, z - 0.07, -104.3, 15.86, z + 0.07, DK); }
    B(x0 - 0.12, y1, z0 - 0.12, x1 + 0.30, y1 + 0.07, z1 + 0.12); B(x0 - 0.05, y0 - 0.10, z0 - 0.05, x1 + 0.05, y0, z1 + 0.05, '#2b2c2c');
    G(x1, y0 + 0.12, z0 + 0.12, x1 + 0.012, y1 - 0.22, z1 - 0.12);                                                                       // front, down to the floor
    for (const z of [z0 + 0.06, (z0 + z1) / 2, z1 - 0.06]) B(x1, y0, z - 0.05, x1 + 0.035, y1, z + 0.05); for (const y of [y0 + 0.06, y0 + 1.0, y1 - 0.16]) B(x1, y - 0.05, z0, x1 + 0.035, y + 0.05, z1);
    for (const [z, d] of [[z0, -1], [z1, 1]]) { const q = (u, v) => [Math.min(z + d * u, z + d * v), Math.max(z + d * u, z + d * v)], [a, b] = q(0, 0.012), [c, e] = q(0, 0.03); G(x0 + (d > 0 ? 1.05 : 0.2), 12.75, a, x1 - 0.1, 14.05, b); for (const y of [12.7, 14.06]) B(x0 + 0.12, y, c, x1 - 0.04, y + 0.06, e); for (const x of [x0 + 0.12, x0 + 0.98, x1 - 0.1]) B(x, d > 0 && x < x0 + 1.1 ? y0 : 12.7, c, x + 0.06, 14.1, e); }
    B(x0 + 0.2, 12.95, z1, x0 + 0.98, 13.95, z1 + 0.012, '#11161a'); B(x0 + 0.86, 12.78, z1 + 0.02, x0 + 0.90, 13.0, z1 + 0.06, '#1d1e1f');                           // door
    B(x0, y0 - 0.08, z1, x1, y0 - 0.03, z1 + 0.85, '#4a4d4c'); for (const x of [x0 + 0.03, x1 - 0.03]) B(x - 0.02, y0 - 0.05, z1 + 0.80, x + 0.02, y0 + 1.05, z1 + 0.84, '#a07c1a'); for (const h of [0.5, 1.02]) B(x0, y0 + h, z1 + 0.80, x1, y0 + h + 0.035, z1 + 0.84, '#a07c1a');
    for (const s of [-0.2, 0.2]) B(x1 - 0.42 + s - 0.02, y0, z1 + 0.60, x1 - 0.42 + s + 0.02, 15.7, z1 + 0.64, '#2a2c2d'); for (let y = y0 + 0.3; y < 15.6; y += 0.32) B(x1 - 0.62, y, z1 + 0.605, x1 - 0.22, y + 0.03, z1 + 0.635, '#2a2c2d');
    B(x0 + 0.3, y1 + 0.07, z0 + 0.4, x0 + 1.1, y1 + 0.50, z0 + 1.2, '#8b8e8a'); for (const z of [z0 + 0.35, z1 - 0.35]) { B(x1 + 0.10, y1 - 0.30, z - 0.14, x1 + 0.28, y1 - 0.06, z + 0.14, '#1f2122'); B(x1 + 0.28, y1 - 0.27, z - 0.11, x1 + 0.29, y1 - 0.09, z + 0.11, '#c9ccc4'); }
  }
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
  w.fit('desk', 1, -76.7, 0.06, 41, 0.9, 0.75, 0.6, 'wood'); w.lootAt('computer', -76.7, 0.81, 41); w.lootAt('filing', -75.35, 0.06, 40.6); w.lootAt('jacket', -75.4, 0.06, 44.5, 0.4);
  K.stair(-77.95, 52.0, 'n', 1.3, 0, 2.6, { rails: 'w' });
  K.deck(-78.6, 47.2, -77.22, 48.7, 2.6, 'wn');
  for (const pz of [47.3, 48.6]) w.C(-78.5, 0, pz, 0.12, 2.52, 0.12, 'paint', { color: '#565d5b' });
  K.rail('z', -74.82, 46.1, 52.1, 2.6); K.rail('x', 52.06, -77.2, -74.8, 2.6); K.rail('z', -77.18, 48.7, 52.1, 2.6);
  w.fit('shipcrate', 0, -76, 2.6, 50.6, 1.0, 0.6, 0.8, 'wood');
  K.sign('ヤード事務所', -77.25, 2.0, 43.5, 'w', 2.2, 'white', 'YARD OFFICE');
  // yard furniture
  K.veh(-93.5, 31.5, 1, 'forklift'); K.veh(-118, 13.5, 1, 'trailer', { color: '#8a2d22' });
  K.mast(-137.6, 22, 10, 0); K.mast(-90, -11.8, 10, PI / 2, 12); K.mast(-118, 53.2, 10, PI / 2);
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
  const tent = (x, z, wd, dp) => { w.model('tent', x, 0, z, 0, () => {
    w.shell(x - wd / 2, z - dp / 2, x + wd / 2, z + dp / 2, 0, 1.9, { mat: 'tarp', roofMat: 'tarp', t: 0.06, ops: { s: [{ at: x, w: 1.6, y0: 0, y1: 1.9 }] }, floor: false, roofT: 0.06 });
    K.gable(x - wd / 2, z - dp / 2, x + wd / 2, z + dp / 2, 1.96, 1.2, 'x', '#59633f', '#59633f', 0.25, 'omatte');
    for (const s of [-1, 1]) for (const e of [-1, 1]) K.beam('ometal', x + s * wd / 2, 1.9, z + e * dp / 2, x + s * (wd / 2 + 0.9), 0, z + e * (dp / 2 + 0.9), 0.02, '#b8b090');
    }, { s: [wd / 7, 1, dp / 5] });
    if (w.props.has('tent')) { (w.rooms ||= []).push({ x0: x - wd / 2, z0: z - dp / 2, x1: x + wd / 2, z1: z + dp / 2, y0: 0, h: 2.72, tent: true }); for (const s of [-0.5, 0.5]) K.cyl('ometal', x + s, 2.68, z, x + s, 3.1, z, 0.006, '#1c1d1e', 6); }   // a batten lamp hung from the ridge pole
    w.B(x - wd / 2 + 0.3, 0, z - dp / 2 + 0.3, x + wd / 2 - 0.3, 0.03, z + dp / 2 - 0.3, 'wood', { collide: false });
  };
  tent(cx - 10, cz - 10, 7, 5); tent(cx + 8, cz - 10, 7, 5); tent(cx - 10, cz + 8, 7, 5);
  for (const [bx, bz] of [[-124.6, -120.6], [-119.4, -120.6], [-105.6, -120.6], [-124.6, -102.6]]) w.model('cot', bx, 0, bz, 0, () => { w.C(bx, 0, bz, 0.8, 0.42, 1.9, 'paint', { color: '#4c5238' }); w.C(bx, 0.42, bz - 0.7, 0.6, 0.1, 0.4, 'paint', { color: '#8a8670', collide: false }); });
  w.lootAt('military', cx - 11.5, 0, cz - 11.2); w.lootAt('medcase', cx - 8, 0, cz - 11.5);
  w.lootAt('military', cx + 8, 0, cz - 11.3); w.lootAt('weaponbox', cx - 10, 0, cz + 7, 0);
  w.lootAt('military', cx + 12.7, 0, cz + 9, PI / 2);
  // command bunker
  w.shell(cx + 3, cz + 3, cx + 14, cz + 13, 0, 2.8, { style: 'bunker', mat: 'concreteDark', t: 0.4, ops: { w: [{ at: cz + 7.5, w: 2.0, y0: 0, y1: 2.2 }], n: [{ at: cx + 10, w: 2, y0: 1.2, y1: 1.7 }] } });
  w.lootAt('safe', cx + 13, 0, cz + 12); w.lootAt('computer', cx + 5, 0.75, cz + 12.2); w.fit('desk', 2, cx + 5.5, 0, cz + 12.2, 2, 0.75, 0.9, 'wood');
  w.lootAt('weaponbox', cx + 12.4, 0, cz + 5, PI / 2);
  w.fit('workbench', 0, cx + 9, 0, cz + 3.9, 2.6, 0.9, 0.7, 'wood', undefined, { keepH: 1 }); w.fitB('locker', 1, cx + 3.5, 0, cz + 4, cx + 3.9, 1.8, cz + 6.4, 'paint', { color: '#4a5236' }, { rep: 1, tint: '#66704c' });
  for (let x = cx + 3; x < cx + 14; x += 0.62) w.B(x, 3.1, cz + 2.7, x + 0.56, 3.36, cz + 3.3, 'sandbag', { uvs: 0.6, collide: false });
  w.B(cx + 3, 3.1, cz + 2.7, cx + 14, 3.36, cz + 3.3, 'sandbag', { visible: false });
  K.streak('x', cz + 2.78, cx + 4, cx + 8, 0.6, 2.8, -1, 0.9); K.streak('z', cx + 2.78, cz + 4, cz + 6.8, 0.8, 2.8, -1, 0.8);
  K.sign('指揮所', cx + 2.78, 2.5, cz + 7.5, 'w', 1.2, 'dark');
  // comms mast beside the bunker
  K.cyl('ometal', -110.2, 0, -110.2, -110.2, 12, -110.2, 0.07, '#55595a', 6); w.C(-110.2, 0, -110.2, 0.5, 0.4, 0.5, 'concrete');
  for (const [gx, gz] of [[-113.5, -113.5], [-107, -113.2], [-110.2, -109.2]]) K.cyl('ometal', -110.2, 9, -110.2, gx, gz === -109.2 ? 2.85 : 0, gz, 0.012, '#222', 6);
  for (const y of [10.2, 11.2]) K.beam('ometal', -110.9, y, -110.2, -109.5, y, -110.2, 0.03, '#55595a');
  K.beacon(-110.2, 12.05, -110.2);
  // watchtower (north-east corner) — climbable
  const ty = 4.6;
  for (const [x, z] of [[-96.3, -132.8], [-92.7, -132.8], [-96.3, -129.2], [-92.7, -129.2]]) { w.C(x, 0, z, 0.24, ty - 0.08, 0.24, 'wood'); w.C(x, ty, z, 0.14, 2.3, 0.14, 'wood', { collide: false }); }
  for (const z of [-132.8, -129.2]) { K.beam('ometal', -96.3, 0.3, z, -92.7, 4.2, z, 0.08, '#6a5238'); K.beam('ometal', -92.7, 0.3, z, -96.3, 4.2, z, 0.08, '#6a5238'); }
  K.deck(-96.5, -133, -92.5, -129, ty, '', '#6a5238');
  w.B(-96.5, ty, -133, -92.5, ty + 1.05, -132.9, 'wood'); w.B(-92.6, ty, -133, -92.5, ty + 1.05, -129, 'wood'); w.B(-96.5, ty, -129.1, -92.5, ty + 1.05, -129, 'wood');
  w.B(-96.5, ty, -133, -96.4, ty + 1.05, -131.8, 'wood'); w.B(-96.5, ty, -130.6, -96.4, ty + 1.05, -129.1, 'wood');
  w.model('towerroof', -94.5, ty + 2.3, -131, PI, () => w.B(-97, ty + 2.3, -133.5, -92, ty + 2.4, -128.5, 'tarp'));
  K.stair(-102.5, -131.2, 'e', 1.2, 0, ty, { col: '#6a5238', railCol: '#6a5238' });
  w.lootAt('weaponbox', -93.3, ty, -131, PI / 2);
  // briefing shade between the tents
  for (const [x, z] of [[-116, -126], [-108, -126], [-116, -120], [-108, -120]]) w.C(x, 0, z, 0.14, 2.7, 0.14, 'wood');
  w.B(-116.4, 2.7, -126.4, -107.6, 2.76, -119.6, 'tarp'); K.canopy(-116.4, -126.4, -107.6, -119.6, 2.7, 'wood');
  K.festoon([[-116, 2.5, -123.2], [-108, 2.5, -123.0]], { on: (i) => i === 1, step: 2.7, p: 1.3 });
  w.fit('longtable', 0, -112, 0, -123, 2.6, 0.8, 1.2, 'wood'); if (!w.props.has('longtable')) w.C(-112, 0.8, -123, 1.4, 0.03, 0.9, 'paint', { color: '#c8c4a8', collide: false });
  K.crate(-115, -125, 0.9, 0, '#3d4436'); K.crate(-109, -125.2, 0.9, 0, '#3d4436');
  // motor pool, latrines, stores
  K.veh(-124, -95.2, 1, 'truck'); K.veh(cx + 30, cz + 8, 1, 'apc');
  for (const lz of [-110, -108.6]) { w.fit('latrine', 1, -131.6, 0, lz, 1.2, 2.3, 1.2, 'paint', { color: '#3a6b7a' }, { tint: '#4f93a6', keepH: 1 }); if (!w.props.has('latrine')) w.C(-131.6, 2.3, lz, 1.3, 0.08, 1.3, 'paint', { color: '#c8c8c0', collide: false }); }
  for (const [dx, dz, c] of [[-131.5, -93.4, '#3a4a2a'], [-130.8, -93.6, '#3a4a2a'], [-131.2, -94.2, '#6a2a2a'], [-130.4, -94.3, '#3a4a2a'], [-92.6, -107.4, '#3a4a2a']]) K.drum(dx, dz, c);
  K.crate(-92.4, -106.4, 1.0, 0, '#3d4436'); K.crate(-92.4, -105.3, 1.0, 0, '#3d4436'); K.crate(-92.4, -105.9, 0.9, 1.0, '#3d4436');
  K.bags(-108.2, -92.6, -105.4, -92.6); K.bags(-118.6, -92.6, -115.8, -92.6);
  K.cyl('ometal', -106.5, 0, -94.6, -106.5, 7.5, -94.6, 0.05, '#c8c8c0', 6); w.B(-106.45, 6.3, -94.63, -105.0, 7.3, -94.57, 'paint', { color: '#6b7a4a', collide: false });
  K.mast(-131.5, -131.5, 9, PI / 4); K.mast(-92.5, -92.5, 9, PI * 1.25, 11);
  // south gate: guard shack, raised boom, chicane
  w.shell(-119.6, -89, -117, -86.4, 0, 2.4, { mat: 'wood', t: 0.12, floor: false, ops: { e: [D(-87.7, 0.9, 2.0)], s: [WIN(-118.3, 1.2, 1.0, 1.9)] } });
  w.C(-116.2, 0, -89.2, 0.3, 1.2, 0.3, 'paint', { color: '#c8c8c0' }); K.boom(-116.2, 1.1, -89.2, -113.4, 4.8, -89.2);
  K.jersey(-114.4, -84, 'x', true); K.jersey(-110, -79.5, 'x', true);
  K.sign('第七駐屯地', -118.3, 2.75, -86.3, 's', 2.4, 'green', 'GARRISON 7 — HALT'); K.sign('第七駐屯地', -89.4, 2.0, -118, 'e', 2.4, 'green', 'GARRISON 7 — HALT');
  K.stain(0, -112, -100, 7, 6, 0.5, 0.025, 0.6); K.stain(2, -112, -96, 2.8, 12, 0, 0.025, 0.7); K.stain(2, -100, -112, 2.8, 14, PI / 2, 0.025, 0.7);
  w.botSpawns.push({ x: cx, z: cz, kind: 'boss' }, { x: cx + 4, z: cz - 3, kind: 'guard' }, { x: cx - 5, z: cz + 2, kind: 'guard' });
  w.pois.push({ x: cx, z: cz - 4 }, { x: -127, z: -113 }, { x: -112, z: -82 });
}

// ------------------------------------------------------------ north checkpoint (exfil 北検問所)
export function checkpoint(w, K) {
  const cx = 0, cz = -158;
  w.shell(cx + 7, cz + 1, cx + 11, cz + 5, 0, 2.7, { style: 'booth', mat: 'concrete', t: 0.2, ops: { w: [{ at: cz + 3, w: 1, y0: 0, y1: 2.1 }], s: [{ at: cx + 9, w: 2.4, y0: 1, y1: 2 }], n: [{ at: cx + 9, w: 2.4, y0: 1, y1: 2 }] } });
  w.lootAt('jacket', cx + 10, 0, cz + 4.4); w.lootAt('weaponbox', cx + 8.3, 0, cz + 1.7);
  w.fit('desk', 0, 9.6, 0, -156.4, 1.6, 0.75, 0.6, 'wood');
  // canopy over the lanes
  for (const px of [-6.5, 6.3, 12.2]) for (const pz of [-158.2, -149.8]) { w.C(px, 0, pz, 0.36, 5.2, 0.36, 'paint', { color: '#d8d8d0' }); w.C(px, 0, pz, 0.7, 0.6, 0.7, 'paint', { color: '#c8a020', collide: false }); }
  w.B(-7.6, 5.2, -159, 13, 5.75, -149, 'paint', { color: '#e0e0d8' }); K.canopy(-7.6, -159, 13, -149, 5.2, 'soffit', '#5d605c');
  const fas = { color: '#34506a', collide: false };
  w.B(-7.66, 5.3, -149.06, 13.06, 5.65, -148.94, 'paint', fas); w.B(-7.66, 5.3, -159.06, 13.06, 5.65, -158.94, 'paint', fas); w.B(-7.66, 5.3, -159, -7.54, 5.65, -149, 'paint', fas); w.B(12.94, 5.3, -159, 13.06, 5.65, -149, 'paint', fas);
  for (const lx of [-3, 3]) { w.B(lx - 0.6, 5.14, -154.3, lx + 0.6, 5.2, -153.7, 'olampN', { collide: false }); K.lampBody(lx, 5.14, -154); (w.lampSpots ||= []).push([lx, 5.0, -154, 3.0, 11, true, undefined, undefined, 0, true]); }
  K.sign('北検問所', 0, 5.47, -148.92, 's', 4.4, 'blue', 'NORTH CHECKPOINT'); K.sign('北検問所', 0, 5.47, -159.08, 'n', 4.4, 'blue', 'NORTH CHECKPOINT');
  // gate leaves folded back along the wall gap, raised boom, lane island
  w.B(-5.14, 0, -164.8, -5.0, 3.0, -160.4, 'container', { color: '#4a5258', uvs: 0.5 }); w.B(5.0, 0, -164.8, 5.14, 3.0, -160.4, 'container', { color: '#4a5258', uvs: 0.5 });
  w.C(-5.7, 0, -148.4, 0.32, 1.25, 0.32, 'paint', { color: '#d8d8d0' }); if (w.props.on) { K.boom(-5.7, 1.12, -148.4, -5.05, 1.72, -148.4); K.boom(-4.5, 0.07, -147.5, -1.6, 0.07, -146.5); K.cyl('ometal', -5.72, 1.12, -148.56, -5.72, 1.12, -148.22, 0.09, '#6b706c', 10); } else K.beam('ometal', -5.7, 1.15, -148.4, -3.0, 5.0, -148.4, 0.1, '#b02a2a');   // somebody drove through it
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
  for (const [x, z] of [[-4.3, -140], [-3.4, -139.2], [4.2, -134.5], [3.4, -133.6], [-1, -146]]) w.model(w.hash(x, z) < 0.3 ? 'cone_b' : 'cone', x, 0, z, w.hash(z, x) * 6.28, () => K.mesh('ometal', 'cone8', x, 0.3, z, 0.17, 0.6, 0.17, '#c85a1c'));
  // the road beyond the gate: the cutting came down on it
  if (w.props.on) { const a = (n, x, y, z, r, s, o) => w.props.has(n) && w.props.add(n, x, y, z, r, { s, ...o });
    a('soil', -2.4, -0.1, -175.6, 0.3, [2.6, 2.4, 2.2]); a('soil', 2.2, -0.1, -176.4, 1.4, [2.8, 2.9, 2.2]); a('soil', 0.2, -0.1, -173.4, 2.2, [1.9, 1.3, 1.6]); a('rubble', 3.0, 0, -173.0, 0.8, 1.4); a('rubble', -3.4, 0, -172.6, 2.6, 1.3);
    a('rock_a', -1.0, 0, -172.2, 0.6, 1.1); a('rock_b', 1.7, 0, -171.7, 2.0, 0.8); a('rock_c', 4.1, 0, -171.9, 1.0, 1.0); a('snag', -1.6, 1.0, -174.6, 0.7, 0.8, { rx: 1.25 }); a('chunk_a', 0.4, 0, -171.2, 1.1, 1); a('car_wreck', 1.5, 0.35, -173.9, 0.9, 1, { rx: -0.16, rz: 0.10 });
    a('sawhorse', -1.9, 0, -166.6, 0.06, 1); a('sawhorse', 0.4, 0, -166.8, -0.05, 1); K.sign('これより先 通行禁止', -0.75, 1.0, -166.45, 's', 1.9, 'red', 'ROAD CLOSED'); }
  K.stain(0, -2.5, -154, 5, 6, 0.4); K.stain(0, 3, -152, 4, 5, 1.8); K.stain(2, 2.5, -144, 2.6, 12, 0.05);
}

// ------------------------------------------------------------ freight station (exfil 貨物線路の踏切)
export function railYard(w, K) {
  const R = mulberry32(2203);
  const cx = -96, cz = 116;
  w.B(-HALF - 14, 0, 104.6, -24, 0.05, 121.4, 'ogravel', { collide: false, color: '#6b655b' });
  const track = (z, xa, xb) => { if (w.props.on) { const e = (x, s) => 1.75 + 0.85 * w.hash(Math.round(x * 3), z + s), n = Math.round((xb - xa) / 1.3), q = (xb - xa) / n;
      w.B(xa, 0.05, z - 1.36, xb, 0.122, z + 1.36, 'ogravel', { collide: false, color: '#77706a' });
      for (let i = 0; i < n; i++) { const a = xa + i * q, b = a + q, c = '#726b64'; K.quad('ogravel', [a, 0.046, z + e(a, 1)], [b, 0.046, z + e(b, 1)], [b, 0.122, z + 1.36], [a, 0.122, z + 1.36], c); K.quad('ogravel', [a, 0.122, z - 1.36], [b, 0.122, z - 1.36], [b, 0.046, z - e(b, 2)], [a, 0.046, z - e(a, 2)], c); } }   // ballast: the sleepers lie in it
    return w.look('track', () => {
    for (let x = xa + 0.3; x < xb - 0.3; x += K.low ? 1.3 : 0.85) w.B(x, 0.05, z - 1.25, x + 0.24, 0.14, z + 1.25, 'wood', { collide: false, uvs: 0.6 });
    for (const r of [-0.72, 0.72]) w.B(xa, 0.14, z + r - 0.04, xb, 0.28, z + r + 0.04, 'rust', { collide: false });
  }, (place) => { const n = Math.max(1, Math.round((xb - xa) / 5.1)), L = (xb - xa) / n; for (let i = 0; i < n; i++) place('track', xa + (i + 0.5) * L, 0, z, 0, { s: [L / 5.1, 1, 1] }); }); };
  track(113, -HALF - 14, -26); track(119, -HALF - 14, -26); track(107, -152, -40);
  // buffer stops
  for (const [bx, bz] of [[-26, 113], [-26, 119], [-40, 107], [-152.6, 107]]) w.model('bufferstop', bx + 0.4 * Math.sign(bx + 100), 0, bz, bx > -100 ? PI : 0, () => { w.C(bx + 0.4 * Math.sign(bx + 100), 0, bz, 0.7, 1.3, 2.4, 'rust'); w.C(bx + 0.4 * Math.sign(bx + 100), 0.95, bz, 0.78, 0.3, 2.6, 'paint', { color: '#b02a2a', collide: false }); });
  // rolling stock
  const WM = { box: 'wagon_box', boxopen: 'wagon_open', gondola: 'wagon_gondola', flat: 'wagon_flat', tank: 'wagon_tank', loco: 'loco' };
  const lettered = [], wagon = (x, z, kind, color) => {
    lettered.push([x, z, kind]);
    const turn = kind !== 'loco' && kind !== 'boxopen' && w.hash(x, z) < 0.5 ? PI : 0;
    w.look(WM[kind], () => wagonBox(x, z, kind, color), (place) => {
      place(WM[kind], x, 0, z, turn, { tint: kind === 'loco' ? color : '#' + new THREE.Color(color).lerp(new THREE.Color('#b4ab9c'), 0.5).getHexString() });
      if (kind !== 'loco') for (const bx of [-4.06, -3.74, 3.74, 4.06]) for (const s of [-1, 1]) {      // bogie springs: thick dark coils between two seats, not bright rings in the air
        const X = x + bx, Z = z + s * 1.02; K.cyl('ometal', X, 0.36, Z, X, 0.42, Z, 0.125, '#1d1e1f', 10); K.cyl('ometal', X, 0.75, Z, X, 0.80, Z, 0.125, '#1d1e1f', 10); K.cyl('ometal', X, 0.42, Z, X, 0.75, Z, 0.082, '#101112', 10); for (let i = 0; i < 4; i++) K.cyl('ometal', X, 0.445 + i * 0.078, Z, X, 0.490 + i * 0.078, Z, 0.112, '#33302d', 10);
      }
      if (kind === 'gondola') { const q = turn ? -1 : 1; w.C(x + q * 2.85, 1.0, z, 6.9, 0.15, 2.76, 'dirt', { visible: false, noNav: true }); w.C(x - q * 4.1, 1.0, z, 3.6, 0.60, 1.7, 'dirt', { visible: false, noNav: true }); }      // the ballast in it: low at one end, heaped at the other
      if (kind === 'flat') place(w.props.has('container40') ? 'container40' : WM[kind], x, 1.02, z, PI / 2, { tint: color, s: [1, 1, 1.006] });      // its load (collider: wagonBox)
      if (kind === 'boxopen') { place('shipcrate', x - 4.6, 1.02, z + 0.5, 0, { s: 0.75 }); place('shipcrate', x + 4.9, 1.02, z - 0.4, PI / 2, { s: 0.83 }); for (const s of [-1, 1]) place('shipcrate', x, 0, z + s * 2.06, 0, { s: [0.83, 0.42, 0.73] }); }
    });
  };
  const wagonBox = (x, z, kind, color) => {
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
  if (w.props.on) wagonLetters(w, lettered);
  if (w.props.has('wagon_gondola')) { const low = (x, z) => x + (w.hash(x, z) < 0.5 ? -2.8 : 2.8); w.lootAt('crate', low(-112, 113), 1.15, 112.7); w.lootAt('military', low(-70, 119), 1.15, 118.8, 0.2); }      // on the low end of the ballast, not under it
  else { w.lootAt('crate', cx - 17, 1.0, cz - 3); w.lootAt('military', cx + 25, 1.0, cz + 3, 0.2); }
  w.lootAt('crate', -124, 1.0, 119.6, 0.3);
  // level crossing at the west gap
  w.B(-161, 0.05, 104.6, -155, 0.27, 121.4, 'wood', { collide: false, uvs: 0.6 });
  for (const [gx, gz, s] of [[-154.4, 103.6, 1], [-161.6, 122.4, -1]]) {
    w.C(gx, 0, gz, 0.3, 1.25, 0.3, 'paint', { color: '#d8d8d0' }); K.boom(gx, 1.15, gz, gx, 5.2, gz + s * 2.6);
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
  K.canopy(cx - 18, cz + 6.6, cx + 18, cz + 12.4, 4.3, 'steel', '#6b8375'); w.B(cx - 18, 4.3, cz + 6.6, cx + 18, 4.42, cz + 12.4, 'metal'); w.B(cx - 18.05, 4.1, cz + 6.55, cx + 18.05, 4.3, cz + 6.65, 'paint', { color: '#3f5a4a', collide: false });
  for (const lx of [-12, -4, 4, 12]) { w.B(cx + lx - 0.6, 4.24, cz + 9.2, cx + lx + 0.6, 4.3, cz + 9.6, 'olampN', { collide: false }); K.lampBody(cx + lx, 4.24, cz + 9.4); (w.lampSpots ||= []).push([cx + lx, 4.1, cz + 9.4, 3.0, 10, true, undefined, undefined, 0, true]); }
  for (const bx of [-14, 2, 14]) { w.fit('bench', 2, cx + bx, 1.1, cz + 10.9, 2.2, 0.45, 0.5, 'wood'); if (!w.props.has('bench')) w.C(cx + bx, 1.55, cz + 11.1, 2.2, 0.4, 0.08, 'wood', { collide: false }); }
  K.crate(cx - 8, cz + 10, 1.0, 1.1); K.crate(cx - 6.9, cz + 10.2, 0.8, 1.1); K.pallet(cx + 8, cz + 9, 2, 0.9, '#8a8474', 1.1);
  K.sign('第七貨物駅', cx, 3.9, cz + 6.52, 'n', 4, 'white', 'ZONE 7 FREIGHT'); K.sign('第七貨物駅', cx - 16, 2.6, cz + 11.37, 'n', 2.2, 'blue');
  // station building on the platform (waiting room + freight office), porch stairs to the south
  const y0 = 1.1, bx0 = cx - 11, bx1 = cx + 11, bz0 = cz + 13, bz1 = cz + 21;
  w.B(bx0 - 1, 0, cz + 12, bx1 + 1, y0, bz1 + 1.5, 'concrete');
  const sN = [D(cx - 6), D(cx + 6), WIN(cx, 2.4), WIN(cx - 9.5, 1.4)], sS = [D(cx), WIN(cx - 6, 2.0), WIN(cx + 6, 2.0)];
  w.shell(bx0, bz0, bx1, bz1, y0, 3.4, { style: 'waiting', rooms: [{ x0: bx0, z0: bz0, x1: cx + 3, z1: bz1, style: 'waiting' }, { x0: cx + 3, z0: bz0, x1: bx1, z1: bz1, style: 'parcels' }], mat: 'brick', t: 0.3, roofMat: 'concreteDark', ops: { n: sN, s: sS, e: [WIN(cz + 17, 1.8)], w: [WIN(cz + 17, 1.8)] } });
  K.gable(bx0 - 0.3, bz0 - 0.3, bx1 + 0.3, bz1 + 0.3, y0 + 3.7, 1.9, 'x', '#5a4a42', '#7a4a3a', 0.5);
  w.wall('z', cx + 3, bz0, bz1, y0, 3.4, 0.15, 'concrete', [{ at: cz + 17, w: 1.1, y1: 2.2 }]);
  w.stairs(cx, bz1 + 1.5 + 5 * 0.32, 'n', 2.4, y0, 0);   // 5 steps rising north onto the porch
  K.rail('x', bz1 + 1.46, bx0 - 1, cx - 1.2, y0, '#3f5a4a'); K.rail('x', bz1 + 1.46, cx + 1.2, bx1 + 1, y0, '#3f5a4a'); K.rail('z', bx0 - 0.96, bz0, bz1 + 1.5, y0, '#3f5a4a'); K.rail('z', bx1 + 0.96, bz0, bz1 + 1.5, y0, '#3f5a4a');
  for (const bz of [bz0 + 0.6, bz1 - 0.6]) w.fit('bench', bz > cz + 17 ? 2 : 0, cx - 9.2, y0, bz, 2.6, 0.45, 0.5, 'wood');   // benches clear of the north door
  w.fit('counter', 3, cx - 1.5, y0, cz + 15, 0.8, 1.05, 3.0, 'paint', { color: '#5a4a3a' }, { rep: 1, tint: '#8e7d68' });   // ticket counter
  if (w.props.on) {   // its plain side and ends: boards like the walls, a worn top, a foot strip
    const X = cx - 1.5, Z = cz + 15, nc = (m, c) => [m, { collide: false, color: c }];
    w.B(X + 0.40, y0 + 0.10, Z - 1.5, X + 0.418, y0 + 0.98, Z + 1.5, ...nc('board', '#6f8a6a')); w.B(X + 0.40, y0 + 0.02, Z - 1.5, X + 0.424, y0 + 0.11, Z + 1.5, ...nc('paint', '#33363a')); w.B(X + 0.40, y0 + 0.93, Z - 1.5, X + 0.428, y0 + 0.99, Z + 1.5, ...nc('board', '#5a4632'));
    for (const s of [-1, 1]) w.B(X - 0.4, y0 + 0.10, Z + s * 1.5 - 0.009, X + 0.4, y0 + 0.98, Z + s * 1.5 + 0.009, ...nc('board', '#6f8a6a'));
    w.B(X - 0.43, y0 + 1.045, Z - 1.54, X + 0.45, y0 + 1.075, Z + 1.54, ...nc('board', '#7a5c3c'));
    for (const [n, a, d, yaw] of [['packages', -0.02, -0.75, 0.2], ['files', 0.05, 0.75, 1.9], ['clock', 9, 9, 0]]) if (n !== 'clock' && w.props.has(n)) w.props.add(n, X + a, y0 + 1.075, Z + d, PI / 2 + yaw);
  }
  w.fit('desk', 0, cx + 8, y0, bz0 + 0.8, 2.0, 0.75, 0.8, 'wood'); w.lootAt('computer', cx + 8.4, y0 + 0.75, bz0 + 0.8);
  w.fit('shelf', 3, cx + 10.4, y0, cz + 18.5, 0.6, 1.9, 2.4, 'paint', { color: '#5a5a55' }, { rep: 1 });
  w.lootAt('toolbox', cx + 9.5, y0, bz1 - 0.7); w.lootAt('filing', cx + 3.6, y0, cz + 19.5, PI / 2); w.lootAt('jacket', cx - 9.2, y0 + 0.45, bz1 - 0.6, 0.2);
  K.sign('待合室', cx - 6, y0 + 2.6, bz0 - 0.17, 'n', 1.2, 'white'); K.sign('貨物取扱所', cx + 6, y0 + 2.6, bz0 - 0.17, 'n', 1.6, 'white');
  K.streak('x', bz1 + 0.16, bx0 + 1, bx0 + 5, y0 + 0.6, y0 + 3.4, 1, 0.9); K.streak('x', bz1 + 0.16, cx + 3, cx + 9, y0 + 1.0, y0 + 3.4, 1, 0.8);
  // signal box (two storeys, west end) — overlooks the crossing
  const gx0 = -151, gx1 = -146, gz0 = 124, gz1 = 129;
  K.shell(gx0, gz0, gx1, gz1, 0, 2.8, { style: 'relayroom', mat: 'brick', t: 0.3, roofMat: 'concrete', over: 0.15, ops: { e: [D(126.5, 1.0, 2.1)], n: [WIN(-148.5, 1.2, 1.2, 2.0)] } });
  const uy = 3.1;
  K.shell(gx0, gz0, gx1, gz1, uy, 2.5, { style: 'signal', sheet: true, mat: 'paint', color: '#6f7f70', t: 0.15, floor: false, roofMat: 'metal', over: 0.4, ops: { n: [WIN(-148.5, 3.8, 0.9, 2.0)], s: [D(-146.8, 0.9, 2.0), WIN(-149.6, 1.6, 0.9, 2.0)], e: [WIN(126.5, 3.8, 0.9, 2.0)], w: [WIN(126.5, 3.8, 0.9, 2.0)] } });
  K.gable(gx0 - 0.4, gz0 - 0.4, gx1 + 0.4, gz1 + 0.4, uy + 2.8, 1.1, 'x', '#5a4a42', '#6f7f70', 0.3);
  K.stair(-151.5, 129.85, 'e', 1.2, 0, uy, { rails: 's' });
  K.deck(-147.6, 129.2, -146.0, 130.45, uy, 'se');
  for (const px of [-147.5, -146.1]) w.C(px, 0, 130.35, 0.12, uy - 0.08, 0.12, 'paint', { color: '#565d5b' });
  w.model('leverframe', -148.5, uy, 124.7, 0, () => {
    w.C(-148.5, uy, 124.7, 3.4, 0.8, 0.5, 'paint', { color: '#3a3d3c' });
    for (let i = 0; i < 8; i++) K.beam('ometal', -150 + i * 0.42, uy + 0.8, 124.7, -150 + i * 0.42, uy + 1.5, 124.9 + (i % 3) * 0.12, 0.04, i % 2 ? '#b02a2a' : '#22508a');
  });
  w.lootAt('filing', -150.4, uy, 128.3, PI / 2); w.lootAt('computer', -147.2, uy + 0.8, 124.75);
  w.lootAt('toolbox', -150.3, 0, 128.3); w.fit('ubox2', 1, -150.2, 0, 125, 1.0, 1.6, 1.2, 'paint', { color: '#5a6068' });
  K.sign('信号所', gx1 + 0.17, uy - 0.45, 126.5, 'e', 1.6, 'white', 'SIGNAL BOX');
  // goods shed north of the siding
  const sx0 = -84, sx1 = -54, sz0 = 90, sz1 = 102, sh = 6, GC = '#7c8c7c';
  const oW = [{ at: 96, w: 6, y0: 0, y1: 4.2 }], oS = [{ at: -74, w: 4, y0: 0, y1: 3.4 }, { at: -62, w: 4, y0: 0, y1: 3.4 }], oN = [D(-70)];
  const hi = (at) => ({ at, w: 2.4, y0: 4.0, y1: 5.2 });
  K.shell(sx0, sz0, sx1, sz1, 0, sh, { style: 'goods', mat: 'container', color: GC, uvs: 0.4, t: 0.25, roofMat: 'metal', over: 0.15, ops: { w: oW, e: oW, s: oS, n: [...oN, hi(-80), hi(-60)] } });
  K.gable(sx0 - 0.12, sz0 - 0.12, sx1 + 0.12, sz1 + 0.12, sh + 0.3, 2.6, 'x', '#6a6f6c', GC, 0.7); K.trusses(sx0, sz0, sx1, sz1, sh, 6, '#4c5a4c');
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
  w.fit('desk', 1, -83.2, 0, 100.2, 0.8, 0.75, 1.6, 'wood'); w.lootAt('filing', -83.3, 0, 98.6, PI / 2);
  w.lootAt('crate', -60.6, 0, 91.5, 0.1); w.lootAt('weaponbox', -76.5, 0, 93.9, 0); w.lootAt('crate', -57.8, 0.45, 93.2, 0.4);
  K.stain(0, -69, 96, 8, 6, 0.3, 0.05, 0.8); K.stain(2, -69, 96, 2.8, 20, PI / 2, 0.05, 0.6);
  // lineside: signals, sleeper stacks, rail piles
  for (const [px, pz] of [[-131, 110], [-48, 116]]) {
    K.cyl('ometal', px, 0, pz, px, 6, pz, 0.08, '#2a2c2d', 6); w.B(px - 0.08, 0, pz - 0.08, px + 0.08, 6, pz + 0.08, 'metal', { visible: false });
    w.B(px - 0.2, 4.9, pz - 0.12, px + 0.2, 6.0, pz + 0.12, 'paint', { color: '#151617', collide: false }); w.B(px - 0.09, 5.55, pz + 0.12, px + 0.09, 5.75, pz + 0.14, 'oredlamp', { collide: false });
    for (let y = 0.5; y < 4.8; y += 0.4) K.beam('ometal', px - 0.2, y, pz + 0.12, px + 0.2, y, pz + 0.12, 0.025, '#2a2c2d');
  }
  for (const [px, pz] of [[-100, 103.2], [-137, 103.4], [-46, 110]]) { for (let k = 0; k < 4; k++) w.B(px - 1.25, k * 0.3, pz - 0.6 + (k % 2) * 0.06, px + 1.25, k * 0.3 + 0.26, pz + 0.6, 'wood', { collide: false, uvs: 0.6 }); w.B(px - 1.25, 0, pz - 0.6, px + 1.25, 1.16, pz + 0.66, 'wood', { visible: false }); }
  for (let k = 0; k < 5; k++) w.B(-118, (k % 2) * 0.13, 102 + k * 0.085, -106, 0.13 + (k % 2) * 0.13, 102.1 + k * 0.085, 'rust', { collide: false });
  K.mast(-118, 129.5, 9, PI / 2, 10); K.mast(-74, 129.5, 9, PI / 2);
  w.pois.push({ x: cx + 10, z: cz + 28 }, { x: -44, z: 110 });
}

// ------------------------------------------------------------ tank farm
export function fuelTanks(w, K) {
  const tank = (x, z, r, h, col, label, { hole = 0.6, gauge = 2.2, cage = null } = {}) => {
    K.mesh('ometal', 'cyl20', x, h / 2, z, r, h, r, col);
    for (let y = 2.2; y < h - 0.5; y += 2.2) K.mesh('ometal', 'cyl20', x, y, z, r * 1.004, 0.05, r * 1.004, '#6f6f67');
    K.mesh('ometal', 'cyl20', x, h - 0.06, z, r * 1.02, 0.14, r * 1.02, '#5f5f58'); K.mesh('ometal', 'cyl20', x, 0.2, z, r * 1.04, 0.4, r * 1.04, '#77756c');
    K.mesh('ometal', 'cyl10', x, h + 0.35, z, 0.35, 0.7, 0.35, '#5a5c58'); w.C(x, h, z, 0.6, 0.8, 0.6, 'metal', { visible: false });
    const a = r * 0.924, b = r * 0.383, c = r * 0.707;
    w.B(x - a, 0, z - b, x + a, h, z + b, 'metal', { visible: false }); w.B(x - b, 0, z - a, x + b, h, z + a, 'metal', { visible: false }); w.B(x - c, 0, z - c, x + c, h, z + c, 'metal', { visible: false }); w.late(() => w.disc(x, z, r, 0, h, 'metal', { noNav: true }));
    if (label) K.sign(label, x, h * 0.62, z + r + 0.06, 's', 2.4, 'white');
    if (!w.props.on) return;
    // how such a tank is made (looks only): staggered plate seams, stiffening ring, anchor chairs, manhole, level gauge, foam line, vents
    const P = (t, d, y) => [x + Math.cos(t) * (r + d), y, z + Math.sin(t) * (r + d)], line = (t, d, y0, y1, th, cc, t2 = th) => K.beam('ometal', ...P(t, d, y0), ...P(t, d, y1), th, cc, t2), N = Math.round(r * 2.2);
    for (let k = 0, y = 0.4; y < h - 0.3; k++, y = 2.2 * k + 0.03) for (let i = 0; i < N; i++) { const t = (i + (k % 2) * 0.5 + 0.13 * w.hash(k, r)) / N * PI * 2; line(t, 0.004, y, Math.min(h, 2.2 * (k + 1)), 0.035, '#77776e', 0.014); }
    for (let i = 0; i < N * 2; i++) { const t = i / N * PI, q = P(t, 0.10, 0.4), v = P(t, 0.02, 0.4); K.beam('ometal', ...v, ...q, 0.16, '#6c6a61', 0.03); K.beam('ometal', ...P(t, 0.02, 0.62), ...P(t, 0.17, 0.42), 0.012, '#6c6a61', 0.10); K.cyl('ometal', q[0], 0.38, q[2], q[0], 0.52, q[2], 0.022, '#4a4a46', 6); }
    const ring = (y, d, th, cc, n = 40) => { for (let i = 0; i < n; i++) K.beam('ometal', ...P(i / n * PI * 2, d, y), ...P((i + 1) / n * PI * 2, d, y), th, cc, th); };
    ring(h - 0.75, 0.05, 0.07, '#6d6d65');
    { const t = hole, m = P(t, -0.05, 0.95), e = P(t, 0.24, 0.95), f = P(t, 0.29, 0.95); K.cyl('ometal', ...m, ...e, 0.33, col, 20); K.cyl('ometal', ...e, ...f, 0.42, '#84837a', 24); K.cyl('ometal', ...f, ...P(t, 0.33, 0.95), 0.42, '#77766d', 24); const ux = -Math.sin(t), uz = Math.cos(t);
      for (let i = 0; i < 14; i++) { const q = i / 14 * PI * 2, o = [ux * Math.cos(q) * 0.375, Math.sin(q) * 0.375, uz * Math.cos(q) * 0.375]; const A = P(t, 0.20, 0.95), B = P(t, 0.37, 0.95); K.cyl('ometal', A[0] + o[0], A[1] + o[1], A[2] + o[2], B[0] + o[0], B[1] + o[1], B[2] + o[2], 0.018, '#4f4e49', 6); }
      const s = 0.5, hx = f[0] + ux * s, hz = f[2] + uz * s; K.cyl('ometal', hx, 0.5, hz, hx, 1.62, hz, 0.03, '#5d5c55', 8); K.beam('ometal', hx, 1.60, hz, f[0], 1.60, f[2], 0.045, '#5d5c55'); K.cyl('ometal', f[0], 1.60, f[2], f[0], 1.36, f[2], 0.015, '#5d5c55', 6); K.beam('ometal', f[0] - ux * 0.12, 0.95, f[2] - uz * 0.12, f[0] + ux * 0.12, 0.95, f[2] + uz * 0.12, 0.03, '#4f4e49'); }
    { const t = gauge, ux = -Math.sin(t), uz = Math.cos(t); K.beam('ometal', ...P(t, 0.14, 0.9), ...P(t, 0.14, h - 0.5), 0.03, '#c9c6b6', 0.03); const u = (y, s) => { const p = P(t, 0.13, y); return [p[0] + ux * s, y, p[2] + uz * s]; };
      for (const s of [-0.14, 0.14]) K.beam('ometal', ...u(0.9, s), ...u(h - 0.5, s), 0.03, '#b9b5a4', 0.03); for (let y = 1.0; y < h - 0.6; y += 0.25) K.beam('ometal', ...u(y, -0.14), ...u(y, Math.round(y * 4) % 4 ? 0.02 : 0.14), 0.02, Math.round(y * 4) % 4 ? '#55534a' : '#8a2a22', 0.012);
      K.cyl('ometal', ...P(t, 0.18, h - 0.45), ...P(t, 0.18, h + 0.3), 0.03, '#6d6d65', 8); K.beam('ometal', ...P(t, 0.18, h + 0.3), ...P(t, -0.5, h + 0.3), 0.05, '#6d6d65'); for (let y = 1.4; y < h - 0.6; y += 1.8) K.beam('ometal', ...P(t, 0, y), ...P(t, 0.13, y), 0.03, '#6d6d65'); const f = h * (0.35 + 0.3 * w.hash(x, z)); K.beam('ometal', ...u(f, -0.17), ...u(f, 0.17), 0.09, '#a83a2c', 0.05); }
    for (const t of [gauge + 1.1, gauge + 3.0]) { K.cyl('ometal', ...P(t, 0.10, 0.5), ...P(t, 0.10, h - 0.35), 0.045, '#8a3128', 8); K.cyl('ometal', ...P(t, 0.12, h - 0.62), ...P(t, 0.12, h - 0.30), 0.10, '#8a3128', 12); K.beam('ometal', ...P(t, 0.12, h - 0.45), ...P(t, -0.05, h - 0.30), 0.12, '#8a3128'); for (let y = 1.2; y < h - 0.8; y += 1.7) K.beam('ometal', ...P(t, 0, y), ...P(t, 0.12, y), 0.05, '#6d6d65'); }
    if (cage != null) {                                                  // caged ladder on the outside
      const t = cage, ux = -Math.sin(t), uz = Math.cos(t), u = (d, y, s) => { const p = P(t, d, y); return [p[0] + ux * s, y, p[2] + uz * s]; };
      for (const s of [-0.22, 0.22]) { K.beam('ometal', ...u(0.2, 0.3, s), ...u(0.2, h + 1.0, s), 0.045, '#a8812c', 0.02); for (let y = 1; y < h; y += 2) K.beam('ometal', ...u(0, y, s), ...u(0.2, y, s), 0.035, '#a8812c'); } for (let y = 0.5; y < h + 0.1; y += 0.3) K.beam('ometal', ...u(0.2, y, -0.22), ...u(0.2, y, 0.22), 0.022, '#a8812c');
      const hoop = [[0.2, -0.22], [0.45, -0.36], [0.75, -0.30], [0.90, 0], [0.75, 0.30], [0.45, 0.36], [0.2, 0.22]]; for (let y = 2.4; y < h + 1.0; y += 0.95) for (let i = 1; i < hoop.length; i++) K.beam('ometal', ...u(hoop[i - 1][0], y, hoop[i - 1][1]), ...u(hoop[i][0], y, hoop[i][1]), 0.04, '#a8812c', 0.012); for (const [d, s] of hoop.slice(1, -1)) K.beam('ometal', ...u(d, 2.4, s), ...u(d, h + 0.95, s), 0.035, '#a8812c', 0.012);
    }
  };
  tank(12, 118, 6, 9, '#b9b6a8', 'T-1 軽油', { hole: 3.6, gauge: 2.6 }); tank(28, 114, 5, 9, '#a9aea2', 'T-2 重油', { hole: 0.4, gauge: 4.4, cage: 5.6 }); tank(28, 129, 4, 7, '#8a6a52', 'T-3', { hole: 0.5, gauge: 5.0, cage: 2.4 });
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
  for (const [px, pz, ph] of [[10.3, 125.6, 4.42], [11.7, 125.6, 4.42], [19, 125.6, ty - 0.08], [19, 121, ty - 0.08]]) w.C(px, 0, pz, 0.14, ph, 0.14, 'paint', { color: '#565d5b' });
  K.deck(16.5, 115.2, 24.5, 116.8, ty, 'ns');
  K.rail('x', 112.04, 9, 15, 9); K.rail('z', 6.04, 115, 121, 9); K.rail('z', 17.96, 117.2, 120.3, 9);
  K.rail('x', 109.04, 25.5, 30.5, 9); K.rail('z', 32.96, 111.5, 116.5, 9); K.rail('x', 118.96, 25.5, 30.5, 9);
  w.lootAt('toolbox', 29, 9, 113, 0.4);
  // pipework
  const pipe = (ax, az, bx, bz, y = 0.5, r = 0.2, col = '#7a5a40') => {
    K.cyl('ometal', ax, y, az, bx, y, bz, r, col, 10); K.pipeFit(ax, az, bx, bz, y, r, col);
    w.B(Math.min(ax, bx) - (ax === bx ? r : 0), 0, Math.min(az, bz) - (az === bz ? r : 0), Math.max(ax, bx) + (ax === bx ? r : 0), y + r, Math.max(az, bz) + (az === bz ? r : 0), 'metal', { visible: false });
  };
  pipe(17.6, 119.5, 23.4, 119.5); pipe(28, 118.8, 28, 125.2); pipe(6.2, 130.5, 24.2, 130.5, 0.45, 0.16, '#6a6e68');
  for (const [vx, vz] of [[20.5, 119.5], [28, 122], [15, 130.5]]) { if (K.valve(vx, vz === 130.5 ? 0.45 : 0.5, vz, vx === 28 ? 'z' : 'x', vz === 130.5 ? 0.16 : 0.2)) continue; K.mesh('ometal', 'cyl10', vx, 1.0, vz, 0.08, 0.6, 0.08, '#8a2a22'); K.mesh('ometal', 'cyl10', vx, 1.32, vz, 0.28, 0.05, 0.28, '#8a2a22'); }
  // overhead feed to the loading gantry
  for (const pz of [101.5, 108.5]) { for (const s of [-0.5, 0.5]) { w.C(15.5 + s, 0, pz, 0.16, 3.7, 0.16, 'paint', { color: '#565d5b' }); } K.beam('ometal', 14.6, 3.7, pz, 16.4, 3.7, pz, 0.14, '#565d5b'); }
  for (const s of [-0.25, 0.25]) { K.cyl('ometal', 15.5 + s, 3.95, 98.5, 15.5 + s, 3.95, 112.9, 0.14, s < 0 ? '#7a5a40' : '#6a6e68', 10); K.cyl('ometal', 15.5 + s, 3.95, 112.9, 15.5 + s, 1.0, 112.9, 0.14, s < 0 ? '#7a5a40' : '#6a6e68', 10); K.pipeFit(15.5 + s, 98.5, 15.5 + s, 112.9, 3.95, 0.14, s < 0 ? '#7a5a40' : '#6a6e68', 0); K.elbow(15.5 + s, 3.95, 112.9, 0.14, s < 0 ? '#7a5a40' : '#6a6e68'); }
  // loading gantry (mid-height deck) + a tanker left at the bay
  for (const [px, pz] of [[13.15, 93.15], [17.85, 93.15], [13.15, 98.85], [17.85, 98.85]]) w.C(px, 0, pz, 0.26, 5.6, 0.26, 'paint', { color: '#565d5b' });
  K.deck(13, 93, 18, 99, 3.4, 'nse'); K.rail('z', 13.04, 93, 95.3, 3.4); K.rail('z', 13.04, 96.7, 99, 3.4);
  K.stair(8.5, 96, 'e', 1.3, 0, 3.4);
  w.B(12.8, 5.6, 92.8, 18.2, 5.75, 99.2, 'metal'); K.canopy(12.8, 92.8, 18.2, 99.2, 5.6);
  for (const [px, pz, d] of [[13.15, 93.15, 'es'], [17.85, 93.15, 'ws'], [13.15, 98.85, 'en'], [17.85, 98.85, 'wn']]) { K.foot(px, pz, 3.32, d); K.foot(px, pz, 5.4, d, '#565d5b', 3.4); }
  for (const lz of [94.3, 97.7]) { w.B(14.9, 5.42, lz - 0.2, 16.1, 5.48, lz + 0.2, lz < 96 ? 'olampN' : 'paint', { collide: false, ...(lz < 96 ? {} : { color: '#8f928c' }) }); K.lampBody(15.5, 5.42, lz); if (lz < 96) (w.lampSpots ||= []).push([15.5, 5.3, lz, 2.8, 9.5, true, undefined, undefined, 0, true]); }
  K.beacon(28, 9.85, 114);
  for (const az of [94.5, 97.5]) { K.cyl('ometal', 17.6, 4.6, az, 20.6, 4.2, az, 0.09, '#6a6e68', 6); K.cyl('ometal', 20.6, 4.2, az, 20.9, 3.5, az, 0.09, '#1c1d1e', 6); }
  w.B(13.9, 5.8, 92.76, 17.1, 6.7, 92.84, 'paint', { color: '#c9c7bc', collide: false });
  K.sign('火気厳禁', 15.5, 6.25, 92.74, 'n', 3, 'red', 'NO OPEN FLAME'); K.sign('危険物 出荷場', 15.5, 4.45, 99.22, 's', 3, 'warn', 'FUEL LOADING BAY');
  K.veh(21.5, 96, 0, 'tanker', { color: '#5a6a5a' });
  w.lootAt('toolbox', 17, 3.4, 94.2, 0.5);
  // pump house
  K.shell(31, 96, 37, 101, 0, 3, { style: 'pumphouse', mat: 'concrete', t: 0.22, ops: { w: [D(98.5, 1.1, 2.15)], n: [WIN(34, 1.6, 1.1, 2.0)] } });
  K.mesh('ometal', 'cyl10', 35.5, 0.55, 99.6, 0.45, 1.1, 0.45, '#3f5a4a'); w.C(35.5, 0, 99.6, 0.9, 1.1, 0.9, 'metal', { visible: false }); K.cyl('ometal', 35.5, 0.9, 99.6, 35.5, 0.9, 96.3, 0.12, '#7a5a40', 10); K.pumpSet(35.5, 99.6, 96.12);
  w.fit('workbench', 2, 33.5, 0, 100.3, 2.2, 0.8, 0.7, 'wood', undefined, { keepH: 1 }); w.lootAt('toolbox', 33.2, 0.8, 100.3); w.lootAt('filing', 31.6, 0, 96.7, PI / 2);
  K.sign('ポンプ室', 30.86, 2.5, 98.5, 'w', 1.4, 'white'); K.streak('z', 30.88, 99.3, 100.8, 0.8, 3.0, -1, 0.8); K.streak('x', 101.12, 32, 36, 1.0, 3.0, 1, 0.9);
  w.lootAt('toolbox', 20, 0, 126);
  for (const [dx, dz, c] of [[5, 108, '#6a2a2a'], [5.7, 108.3, '#6a2a2a'], [5.2, 109, '#555'], [36, 133.5, '#2a4a6a'], [35.3, 134, '#6a2a2a'], [24, 103, '#3a4a2a']]) K.drum(dx, dz, c);
  w.fit('firebox', 1, 3.3, 0, 113, 0.5, 1.3, 0.9, 'paint', { color: '#b02a2a' }); w.fit('firebox', 3, 36.8, 0, 127, 0.5, 1.3, 0.9, 'paint', { color: '#b02a2a' });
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
  K.cyl('ometal', cx, 39.9, cz, cx, 40.02, cz, 0.42, RC, 10); K.cyl('ometal', cx, 40, cz, cx, 44, cz, 0.05, '#c8c8c0', 6);
  for (const [y, a] of [[20, 0.5], [24, 2.4], [29, 4.2]]) { K.mesh('ometal', 'cyl10', cx + Math.cos(a) * 1.6, y, cz + Math.sin(a) * 1.6, 0.7, 0.3, 0.7, '#d8d8d0', PI / 2, -a, 0); }
  for (const [y, dx] of [[33, 0.9], [36, -0.8]]) K.cyl('ometal', cx + dx, y, cz, cx + dx, y + 2.6, cz, 0.06, '#c8c8c0', 6);
  w.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color('#ff3020').multiplyScalar(4), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  w.beacon.position.set(cx, 44.3, cz); w.beacon.scale.setScalar(5); w.objects.add(w.beacon);
  // guy wires
  for (const [ax, az] of [[cx - 18, cz], [cx + 19.5, cz], [cx, cz - 18], [cx, cz + 18]]) { K.cable([cx + Math.sign(ax - cx) * 0.9, 30, cz + Math.sign(az - cz) * 0.9], [ax, 0.6, az], 0, 0.014, '#3a3c3d'); w.C(ax, 0, az, 1.0, 0.8, 1.0, 'concrete');
    if (w.props.on) {   // anchor plate with bolts, eye, turnbuckle
      const p = (t) => [ax + (cx + Math.sign(ax - cx) * 0.9 - ax) * t, 0.6 + 29.4 * t, az + (cz + Math.sign(az - cz) * 0.9 - az) * t], P0 = p(0.011), P1 = p(0.030), P2 = p(0.036);
      w.B(ax - 0.19, 0.8, az - 0.19, ax + 0.19, 0.825, az + 0.19, 'rust', { collide: false }); for (const [dx, dz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) K.cyl('ometal', ax + dx, 0.82, az + dz, ax + dx, 0.875, az + dz, 0.022, '#4c4f50', 6);
      K.cyl('ometal', ax, 0.80, az, ...P0, 0.045, '#5a5550', 8); K.cyl('ometal', ...P0, ...P1, 0.034, '#8d8f8c', 8); K.cyl('ometal', ...P1, ...P2, 0.026, '#4a4c4c', 6);
    } }
  // switchback stairs inside the tower: lane A (north) climbs east, lane B (south) climbs west
  const zA = 140.65, zB = 143.35, xw = 125.9, xe = 129.8;
  K.stair(xw, zA, 'e', 1.3, 0, 3); K.deck(xe, 140.0, 131.3, 144.0, 3, 'nse');
  K.stair(xe, zB, 'w', 1.3, 3, 6); K.deck(124.4, 140.0, xw, 144.0, 6, 'nsw');
  K.stair(xw, zA, 'e', 1.3, 6, 9); K.deck(xe, 140.0, 131.3, 144.0, 9, 'nse');
  K.stair(xe, zB, 'w', 1.3, 9, DY);
  // observation deck with the stairwell cut out
  const dk = (ax0, az0, ax1, az1) => w.B(ax0, DY - 0.1, az0, ax1, DY, az1, 'paint', { color: '#565d5b', surface: 'metal' });
  dk(123.5, 137.5, 132.5, 142.7); dk(123.5, 144.0, 132.5, 146.5); dk(123.5, 142.7, xw, 144.0); dk(xe, 142.7, 132.5, 144.0);
  K.rail('x', 137.54, 123.5, 132.5, DY); K.rail('x', 146.46, 123.5, 132.5, DY); K.rail('z', 123.54, 137.5, 146.5, DY); K.rail('z', 132.46, 137.5, 146.5, DY);
  K.rail('x', 142.66, xw, xe, DY); K.rail('z', xe + 0.04, 142.7, 144.0, DY);
  w.B(123.6, DY, 137.6, 127.5, DY + 1.1, 137.68, 'metal'); w.B(123.6, DY, 137.6, 123.68, DY + 1.1, 141, 'metal'); w.B(129, DY, 146.32, 132.4, DY + 1.1, 146.4, 'metal');
  w.C(131.3, DY, 138.6, 1.2, 1.3, 0.9, 'paint', { color: '#7d8580' }); w.C(124.6, DY, 145.4, 0.9, 0.7, 0.9, 'wood');
  K.mesh('ometal', 'cyl10', 132.9, DY + 1.6, 139.5, 0.6, 0.25, 0.6, '#d8d8d0', 0, 0, PI / 2); K.mesh('ometal', 'cyl10', 123.1, DY + 1.6, 145, 0.6, 0.25, 0.6, '#d8d8d0', 0, 0, PI / 2);
  for (const [px, pz, s] of [[132.46, 139.5, 1], [123.54, 145, -1]]) { K.cyl('ometal', px, DY, pz, px, DY + 1.85, pz, 0.045, RC, 8); K.beam('ometal', px, DY + 1.6, pz, px + s * 0.36, DY + 1.6, pz, 0.07, RC); }   // the dishes sit on posts at the railing
  w.lootAt('military', 130.9, DY, 145.3, 0.2);
  // hut
  w.shell(cx - 12, cz - 4, cx - 5, cz + 3, 0, 3, { style: 'relay', mat: 'concrete', t: 0.25, ops: { e: [{ at: cz, w: 1.2, y0: 0, y1: 2.2 }], n: [{ at: cx - 8.5, w: 2, y0: 1, y1: 2 }] } });
  w.lootAt('computer', cx - 11.2, 0.75, cz + 2.2); w.fit('desk', 2, cx - 10.5, 0, cz + 2.3, 2.4, 0.75, 0.8, 'wood');
  w.lootAt('filing', cx - 11.4, 0, cz - 3.3);
  w.fit('locker', 0, cx - 6.3, 0, cz - 3.2, 1.4, 1.9, 0.6, 'paint', { color: '#5a6068' }, { rep: 1, tint: '#8d959e' });
  K.mesh('ometal', 'dome', cx - 9, 3.9, cz - 1, 0.9, 0.5, 0.9, '#d8d8d0', PI * 0.8, 0.4, 0); K.cyl('ometal', cx - 9, 3.3, cz - 1, cx - 9, 3.9, cz - 1, 0.05, '#55595a', 6);
  w.fit('roofunit', 0, cx - 7, 3.3, cz + 1.5, 1.2, 0.7, 0.9, 'metal');
  K.cyl('ometal', cx - 5, 2.9, cz - 2, cx - 2.6, 2.9, cz - 2.4, 0.05, '#1c1d1e', 6);
  K.sign('第七無線中継所', cx - 4.86, 2.6, cz, 'e', 2.2, 'white', 'RELAY STATION 7'); K.streak('x', cz - 4.14, cx - 11.5, cx - 6, 0.8, 3.0, -1, 0.9); K.streak('z', cx - 12.14, cz - 3, cz + 2, 1.0, 3.0, -1, 0.8);
  // generator set + fuel drums north of the hut
  w.fit('roofunit', 0, 119.5, 0, 131.5, 2.4, 1.4, 1.2, 'paint', { color: '#b8862a' }, { tint: '#c79a45' }); if (w.props.on) { K.cyl('ometal', 120.2, 1.38, 131.5, 120.2, 2.05, 131.5, 0.055, '#3b3a37', 10); K.mesh('ometal', 'cone8', 120.2, 2.10, 131.5, 0.10, 0.08, 0.10, '#3b3a37'); } else w.C(119.5, 1.4, 131.5, 0.3, 0.7, 0.3, 'paint', { color: '#222', collide: false });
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
    const m = Math.max(Math.abs(x), Math.abs(z)); if (m < HALF + 5) continue; const sc = 0.8 + R() * 0.8, q = m > 226 ? (196 + 30 * w.hash(x, z, 9)) / m : 1;      // the ground ends at 230 m: what would stand beyond it closes the wood before that
    pts.push([x * q, z * q, sc]);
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
  // conifers: collision posts for the ones inside the wall, Blender firs (three shapes, now and then a dead one) …
  const gyOf = (x, z, inside) => (inside ? terrainH(x, z) : hillH(x, z) - 0.10);
  const FIR = ['fir_a', 'fir_b', 'fir_c'];
  if (!w._ghost && FIR.every((n) => w.props.has(n))) {
    for (const [x, z, sc, inside] of pts) {
      const gy = gyOf(x, z, inside), h = w.hash(x, z), n = h < 0.045 && w.props.has('snag') ? 'snag' : FIR[Math.floor(w.hash(z, x) * 3)], k = sc * (0.80 + 0.34 * w.hash(x, z, 3)) * (n === 'fir_b' ? 1.0 : 0.86), t = 0.62 + 0.42 * w.hash(x, z, 4);
      w.props.add(n, x, gy - 0.12, z, h * 6.283, { s: [k * (0.9 + 0.25 * w.hash(x, z, 5)), k, k * (0.9 + 0.25 * w.hash(x, z, 5))], tint: [t * 1.02, t, t * 0.92], far: 900, rx: (w.hash(x, z, 6) - 0.5) * 0.05, rz: (w.hash(x, z, 7) - 0.5) * 0.05 });
      if (inside) w.B(x - 0.3, gy - 0.5, z - 0.3, x + 0.3, gy + 4, z + 0.3, 'wood', { visible: false });
    }
    return;
  }
  // … or instanced cones: trunk + three-tier crown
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
    const gy = gyOf(x, z, inside);
    q.setFromAxisAngle(up, R() * 6);
    s.set(sc, sc * (0.9 + R() * 0.4), sc); v.set(x, gy - 0.2, z);
    m.compose(v, q, s); tI.setMatrixAt(i, m); cI.setMatrixAt(i, m);
    cI.setColorAt(i, col.setHSL(0.25 + R() * 0.07, 0.22 + R() * 0.12, 0.13 + R() * 0.08));
    if (inside) w.B(x - 0.3, gy - 0.5, z - 0.3, x + 0.3, gy + 4, z + 0.3, 'wood', { visible: false });
  });
  tI.castShadow = cI.castShadow = true; cI.receiveShadow = true;
  w.objects.add(tI, cI);
}
