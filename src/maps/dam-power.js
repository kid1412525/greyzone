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
import { solid as turned } from './turned.js';
import { print, shade } from './dam-finish.js';
import { stencil, plate, staff } from './dam-letters.js';
import * as THREE from 'three';
import { lerp } from '../utils.js';
import { addLockedRoom } from '../doors.js';
import { CREST, BASE, PH, BRIDGE, RIVER_Y, groundY, riverX } from './dam-terrain.js';
import { mulberry32 } from '../noise.js';
import { At, terminal, consoleTop, mimicBoard, deskFront, sandbags } from './dam-items.js';
import { generator, turbine, inletValve, oilUnit, boltRing, wheel, runner, pumpSet, oilTanks, shaft, coils, lathe, mainTransformer, switchBay } from './dam-machines.js';
import { Builder } from './dam-kit.js';
import { steelStock } from './dam-yard.js';

import { parkVehicle, boat } from './dam-cars.js';

const PI = Math.PI;
/** Steel plates over a hole in the floor: seams, lifting slots, screws; plate `open` has been taken off and shows black water. */
function floorPlates(K, x0, z0, x1, z1, y, nx, nz, seed, open = -1) {
  const S = K.b('steel'), D = K.b('solid'), R = mulberry32(seed), W = (x1 - x0) / nx, L = (z1 - z0) / nz; D.box(x0 - 0.05, y - 0.003, z0 - 0.05, x1 + 0.05, y + 0.004, z1 + 0.05, '#15191a', 'b');
  for (const [a, b, c, d] of [[x0 - 0.05, z0 - 0.05, x1 + 0.05, z0], [x0 - 0.05, z1, x1 + 0.05, z1 + 0.05], [x0 - 0.05, z0, x0, z1], [x1, z0, x1 + 0.05, z1]]) S.box(a, y, b, c, y + 0.014, d, '#565d59');
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = x0 + i * W + 0.008, b = z0 + j * L + 0.008, c = a + W - 0.016, d = b + L - 0.016; if (j * nx + i === open) { K.b('glass').quad([a, y + 0.006, d], [c, y + 0.006, d], [c, y + 0.006, b], [a, y + 0.006, b], '#0b1212'); S.box(a + 0.1, y + 0.004, b, a + 0.14, y + 0.012, b + 0.32, '#6e746e'); continue; }
    S.box(a, y, b, c, y + 0.012 + R() * 0.004, d, ['#646c67', '#6e756f', '#5b635f'][Math.floor(R() * 3)]); for (const u of [0.2, 0.8]) { const m = a + (c - a) * u; D.box(m - 0.05, y + 0.0155, (b + d) / 2 - 0.012, m + 0.05, y + 0.0172, (b + d) / 2 + 0.012, '#121514'); } for (const u of [a + 0.05, c - 0.05]) for (const v of [b + 0.05, d - 0.05]) S.cyl(u, y + 0.014, v, 0.012, 0.004, '#8e948e', { seg: 7 });
  }
}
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

/** What hangs on the outside of the hall: sills and hoods of the tall windows, string course, louvres, downpipes, conduits, safety board, ladder, roof ventilators. */
function facade(K) {
  const { x0, z0, x1, z1 } = PH, HH = 10, CO = '#cbc7b8', GR = '#7d847f', W = new At(K, x0 - 0.25, 0, 0, -PI / 2), N = new At(K, 0, 0, z0 - 0.25, PI), S = new At(K, 0, 0, z1 + 0.25, 0); void x1;
  const win = (A, u, a, b, n) => { A.box('conc', u - 1.5, 4.42, 0, u + 1.5, 4.58, 0.17, CO); A.box('conc', u - 1.44, 8.62, 0, u + 1.44, 8.75, 0.14, CO); for (const s of [-1, 1]) A.box('conc', u + s * 1.37 - 0.07, 4.58, 0, u + s * 1.37 + 0.07, 8.62, 0.055, CO); K.stain(0, a, b, 4.42, 1.5, n, { k: 0.75, gap: 0.1, off: 0.008 }); K.stain(2, a, b, 4.42, 0.8, n, { k: 0.6, gap: 0.3, off: 0.014 }); };
  for (const z of [-65.5, -71.5]) win(W, z, [x0 - 0.25, z - 1.4], [x0 - 0.25, z + 1.4], [-1, 0]);
  for (const x of [30, 36, 42]) win(N, -x, [x - 1.4, z0 - 0.25], [x + 1.4, z0 - 0.25], [0, -1]);
  for (const x of [33, 39, 44.4]) win(S, x, [x - 1.4, z1 + 0.25], [x + 1.4, z1 + 0.25], [0, 1]);
  for (const [A, a, b] of [[W, z0 - 0.2, -60.1], [W, -54.9, z1 + 0.2], [N, -48, -x0 + 0.2], [S, x0 - 0.2, 48]]) { A.box('conc', a, 3.86, 0, b, 4.0, 0.07, CO); A.box('conc', a, 9.05, 0, b, 9.15, 0.06, CO); }
  const louvre = (A, u, y, w, h) => { A.box('steel', u - w / 2 - 0.06, y - 0.06, 0, u + w / 2 + 0.06, y + h + 0.06, 0.05, GR); A.box('solid', u - w / 2, y, 0.05, u + w / 2, y + h, 0.052, '#0d0f0f'); for (let v = y + 0.05; v < y + h; v += 0.1) A.bar('steel', [u - w / 2, v, 0.075], [u + w / 2, v, 0.075], 0.07, '#949b95', 0.022); for (const s of [-1, 0, 1]) A.box('steel', u + s * w / 2 - 0.02, y, 0.05, u + s * w / 2 + 0.02, y + h, 0.115, GR); A.box('conc', u - w / 2 - 0.12, y - 0.13, 0, u + w / 2 + 0.12, y - 0.06, 0.12, CO); };
  louvre(W, -65.5, 1.7, 1.9, 1.3); louvre(S, 33, 1.7, 1.9, 1.3); louvre(S, 44.4, 1.7, 1.5, 1.3); louvre(N, -30, 1.7, 1.9, 1.3); louvre(N, -42, 1.7, 1.5, 1.3);
  const drain = (A, u) => { A.tube('steel', [[u, HH - 0.8, 0.1], [u, 0.42, 0.1], [u, 0.24, 0.26]], 0.055, '#6c736f', 8); A.box('steel', u - 0.15, HH - 1.0, 0.01, u + 0.15, HH - 0.72, 0.24, '#646b67'); for (const y of [1.2, 3.2, 5.4, 7.6]) A.box('steel', u - 0.1, y, 0, u + 0.1, y + 0.045, 0.165, '#4c524e'); };
  drain(W, -68.0); drain(W, -61.95); drain(S, 36.55); drain(S, 30.55); drain(N, -33.55); drain(N, -39.55);
  const conduit = (A, a, b, y, L) => { A.tube('steel', [[a, y, 0.045], [b, y, 0.045]], 0.021, '#8b928d', 6); for (const u of L) { A.box('steel', u - 0.11, y - 0.12, 0, u + 0.11, y + 0.14, 0.11, GR); A.tube('steel', [[u, y - 0.1, 0.045], [u, 1.0, 0.045]], 0.018, '#8b928d', 6); A.box('steel', u - 0.16, 0.95, 0, u + 0.16, 1.45, 0.14, '#6f7772'); A.box('solid', u - 0.05, 1.28, 0.14, u + 0.05, 1.36, 0.143, '#d8b01e'); } };
  conduit(W, -74.2, -62.2, 3.5, [-73.9, -63.3]); conduit(S, 29.2, 47, 3.5, [35.3, 41.2]); conduit(N, -46.6, -27.6, 3.5, [-34.6]);
  // safety board: white, green cross between the two words
  for (const [A, u, f] of [[W, -71.4, 'w'], [S, 39, 's']]) { A.box('steel', u - 1.75, 2.5, 0, u + 1.75, 3.24, 0.04, '#dedbcf'); for (const [q, t] of [[-1.05, '安 全'], [1.05, '第 一']]) { const p = A.p(u + q, 2.87, 0.045); K.sign(t, p[0], p[1], p[2], f, 1.2, 0.56, { bg: '#dedbcf', fg: '#1d6a3e', off: 0.004 }); } A.box('solid', u - 0.09, 2.6, 0.04, u + 0.09, 3.14, 0.048, '#1d7a46'); A.box('solid', u - 0.27, 2.78, 0.04, u + 0.27, 2.96, 0.048, '#1d7a46'); const b = [A.p(u - 1.7, 2.5, 0), A.p(u + 1.7, 2.5, 0)]; K.stain(4, [b[0][0], b[0][2]], [b[1][0], b[1][2]], 2.5, 0.7, f === 'w' ? [-1, 0] : [0, 1], { k: 0.6, gap: 0.3 }); }
  // caged ladder to the roof beside the shutter
  { const A = W.sub(-53.75, 0, 0); for (const s of [-0.22, 0.22]) A.bar('steel', [s, 0.5, 0.2], [s, HH + 1.0, 0.2], 0.05, '#8a7a3a', 0.02); for (let y = 0.7; y < HH + 0.9; y += 0.3) A.bar('steel', [-0.22, y, 0.2], [0.22, y, 0.2], 0.022, '#8f8a6a'); for (const y of [0.9, 3.2, 5.6, 8.0, 9.7]) for (const s of [-0.22, 0.22]) A.bar('steel', [s, y, 0], [s, y, 0.2], 0.03, GR);
    const C = (k) => { const a = (k / 8) * PI; return [-Math.cos(a) * 0.36, 0.2 + Math.sin(a) * 0.62]; }; for (let y = 2.7; y < HH + 0.9; y += 1.05) A.tube('steel', Array.from({ length: 9 }, (_, k) => { const q = C(k); return [q[0], y, q[1]]; }), 0.014, '#8a7a3a', 5); for (const k of [1, 2.7, 4, 5.3, 7]) { const q = C(k); A.bar('steel', [q[0], 2.7, q[1]], [q[0], HH + 0.85, q[1]], 0.03, '#8a7a3a', 0.008); } }
  // lamp bracket over the shutter, ventilators on the ridge, gutter along the eaves
  W.tube('steel', [[-57.5, 5.7, 0], [-57.5, 5.86, 0.14], [-57.5, 5.8, 0.27], [-57.5, 5.6, 0.27]], 0.02, '#59615b', 6); W.cyl('steel', -57.5, 5.47, 0.27, 0.26, 0.05, '#3c4a42', { seg: 14 }); W.cyl('steel', -57.5, 5.52, 0.27, 0.13, 0.1, '#3c4a42', { seg: 14 });
  for (const z of [z0 + 5, (z0 + z1) / 2, z1 - 5]) { const A = new At(K, (x0 + 48) / 2, HH + 2.42, z, 0); A.box('steel', -0.5, 0, -0.5, 0.5, 0.36, 0.5, '#76807b'); A.cyl('steel', 0, 0.36, 0, 0.36, 0.44, '#8a938e', { seg: 16 }); A.cyl('steel', 0, 0.8, 0, 0.5, 0.07, '#7a847f', { seg: 16 }); A.cyl('steel', 0, 0.87, 0, 0.3, 0.09, '#7a847f', { seg: 16 }); }
  W.box('steel', z0 - 0.6, HH - 0.02, 0.32, z1 + 0.6, HH + 0.1, 0.46, '#5f6864');
}

// ============================================================ powerhouse
function powerhouse(w, K, rt) {
  const { x0, z0, x1, z1 } = PH, XA = 48, HH = 10, FG = 4.5, AH = 8.1;
  const C = K.b('conc'), St = K.b('steel'), So = K.b('solid');
  const o = { color: '#d2ccba' }, MAT = 'dm_plaster';
  const HA = { x0: 25.2, z0: -77, x1: 26.8, z1: -70.8 }, HB = { x0: 45, z0: -59.5, x1: 46.6, z1: -53.3 };   // basement stair wells
  const HM = { x0: 53.4, z0: -67.6, x1: 55.8, z1: -61.5 };                                                    // mezzanine stair well

  // ---- floors
  slab(w, x0, z0, x1, z1, -0.35, 0, [HA, HB], 'floor');
  slab(w, XA, z0, x1, z1, FG - 0.3, FG, [HM], 'floor');
  rt.navMasks.push({ x0: HA.x0 - 0.3, z0: HA.z0, x1: HA.x1 + 0.3, z1: HA.z1 - 0.6 }, { x0: HB.x0 - 0.3, z0: HB.z0 + 0.6, x1: HB.x1 + 0.3, z1: HB.z1 });

  K.finish1(x0 + 0.25, z0 + 0.25, XA - 0.25, z1 - 0.25, 0, 0, { floor: 'epoxy', fcol: '#7f9484', uvs: 0.2, ceil: null, holes: [HA, HB], e: 0.003 }); K.finish1(XA + 0.25, z0 + 0.25, x1 - 0.2, z1 - 0.25, 0, FG - 0.3, { floor: 'epoxy', fcol: '#8f968c', uvs: 0.2, holes: [HM], e: 0.003 }); K.finish1(XA + 0.25, z0 + 0.25, x1 - 0.2, z1 - 0.25, FG, AH - FG, { floor: 'ptile', fcol: '#d5d3c2', holes: [HM], e: 0.006 });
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
  { const Pl = K.b('plaster'), Sk = K.b('skylight'), Rf = K.b('roof'), at = (s, k, o) => [36 + s * 12 * (1 - k), HH + 2.6 * k + o, 0], q = (B, s, k0, k1, za, zb, o, c, up) => { const a = at(s, k0, o), b = at(s, k1, o), V = [[a[0], a[1], za], [b[0], b[1], za], [b[0], b[1], zb], [a[0], a[1], zb]]; if ((s > 0) !== !!up) V.reverse(); B.quad(...V, c); };
    for (const s of [-1, 1]) for (let z = z0 + 0.35; z < z1 - 0.4; z += 4.9) {      // k = 0 eaves … 1 ridge
      const e = Math.min(z + 4.9, z1 - 0.35), a = z + 1.95, b = Math.min(a + 1.0, e), sk = e - z > 3.5; q(Pl, s, 0.02, 0.24, z, e, -0.16, '#b7b09c'); q(Pl, s, 0.86, 0.995, z, e, -0.16, '#b7b09c');
      if (!sk) { q(Pl, s, 0.24, 0.86, z, e, -0.16, '#b7b09c'); continue; } q(Pl, s, 0.24, 0.86, z, a, -0.16, '#b7b09c'); q(Pl, s, 0.24, 0.86, b, e, -0.16, '#b7b09c'); q(Sk, s, 0.24, 0.86, a, b, -0.15, '#dfe8e4'); q(Rf, s, 0.24, 0.86, a, b, 0.02, '#cfdad2', true);
      for (let i = 1; i < 6; i++) { const k = 0.24 + 0.62 * i / 6, p = at(s, k, -0.18); St.bar([p[0], p[1], a], [p[0], p[1], b], 0.03, '#59625c', 0.05); }
    } }
  w.B(x0, HH, z0, XA, HH + 0.2, z1, 'metal', { visible: false, noNav: true });
  for (let z = z0 + 3.2; z < z1 - 1; z += 4.9) {
    St.bar([x0 + 0.3, HH - 0.1, z], [XA - 0.3, HH - 0.1, z], 0.14, STEEL);
    St.bar([x0 + 0.3, HH - 0.1, z], [36, HH + 2.4, z], 0.12, STEEL); St.bar([XA - 0.3, HH - 0.1, z], [36, HH + 2.4, z], 0.12, STEEL);
    for (const k of [0.25, 0.5, 0.75]) { const x = lerp(x0, XA, k), y = HH + 2.4 * (1 - Math.abs(k - 0.5) * 2); St.bar([x, HH - 0.1, z], [x, y, z], 0.07, STEEL); }
  }
  // rain marks: under the cornice, down the pilasters, splash zone above the plinth
  for (const [a, b, n] of [[[x0 - 0.252, z0], [x0 - 0.252, z1], [-1, 0]], [[x0, z0 - 0.252], [x1 + 0.2, z0 - 0.252], [0, -1]], [[x0, z1 + 0.252], [x1 + 0.2, z1 + 0.252], [0, 1]]]) { K.stain(0, a, b, HH - 0.7, 3.4, n, { k: 0.6, gap: 0.15 }); K.stain(2, a, b, HH - 0.7, 1.8, n, { k: 0.5, gap: 0.4, off: 0.018 }); K.stain(4, a, b, 1.0, 0.9, n, { k: 0.6, gap: 0.2 }); }
  K.stain(0, [x1 + 0.202, z0], [x1 + 0.202, z1], AH, 3.2, [1, 0], { k: 0.6, gap: 0.15 });
  for (const [z, s] of [[-54.3, 1], [-70.2, 0.9]]) K.prop('exterior_aircon_unit', x0 - 0.75, 0, z, -PI / 2, { s: 1.15 * s }); K.prop('power_box_01', x0 - 0.42, 0.7, -52.9, -PI / 2, {}); K.prop('utility_box_01', x0 - 0.45, 0.4, -73.4, -PI / 2, {});
  // half-raised roller shutter of the loading door
  w.B(x0 - 0.12, 3.1, -59.8, x0 + 0.12, 4.6, -55.2, 'metal', { color: '#6d756f' });
  for (const z of [-59.85, -55.15]) St.box(x0 - 0.2, 0, z - 0.06, x0 + 0.2, 4.6, z + 0.06, DARK);
  C.box(x0 - 3.2, 0, -60.5, x0 - 0.25, 0.06, -54.5, '#b9b6aa');             // apron
  facade(K); K.sign('灰沢発電所', x0 - 0.26, 7.5, -57.5, 'w', 7.2, 1.3, { bg: '#e6e2d4', fg: '#1d2a3a', sub: '出力 12,400 kW　昭和43年竣工' });
  K.sign('関係者以外立入禁止', x0 - 0.26, 1.7, -61.4, 'w', 1.5, 0.5, { bg: '#f2f0e6', fg: '#b02a1e' });
  K.sign('頭上注意', x0 + 0.27, 5.2, -57.5, 'e', 1.6, 0.5, { style: 'stripe', bg: '#e8c020', fg: '#1a1a1a' });
  K.lamp(x0 - 0.5, 5.4, -57.5, 0.2, '#ffe2b0', 0, [-1, 0]); K.lamp(27.5, 2.7, z1 + 0.45, 0.13, '#ffe2b0', 0, [0, 1]); K.lamp(45.5, 2.7, z0 - 0.45, 0.13, '#ffe2b0', 0, [0, -1]);
  // downpipes + cable ladder on the west face
  for (const z of [z0 + 0.6, z1 - 0.6]) St.tube([[x0 - 0.32, HH - 0.2, z], [x0 - 0.32, 0.1, z]], 0.07, '#6c736f', 6);
  St.box(x0 - 0.3, 0.4, -75.2, x0 - 0.26, HH - 0.6, -74.8, '#8a8f8c');

  // ---- generator hall
  (w.rooms ||= []).push({ x0: x0 + 0.3, z0: z0 + 0.3, x1: XA - 0.3, z1: z1 - 0.3, y0: 0, h: 6.2 });
  const UNITS = [[30.5, -65, '1'], [40.5, -65, '2']];
  for (const [ux, uz, no] of UNITS) {
    generator(K, ux, uz, no, mulberry32(700 + ux));
    w.C(ux, 0, uz, 4.5, 1.84, 4.5, 'metal', { visible: false }); w.C(ux, 1.84, uz, 1.8, 1.6, 1.8, 'metal', { visible: false });
    K.sign(`${no}号発電機`, ux, 1.2, uz + 2.53, 's', 0.9, 0.36, { bg: '#e6e2d4', fg: '#1d2a3a', sub: '6,200 kW　300 rpm' });
    // yellow safety line + governor cabinet + oil pressure unit
    for (const [ax, az, bx, bz] of [[-3.4, -3.4, 3.4, -3.3], [-3.4, 3.3, 3.4, 3.4], [-3.4, -3.4, -3.3, 3.4], [3.3, -3.4, 3.4, 3.4]]) So.box(ux + ax, 0.004, uz + az, ux + bx, 0.012, uz + bz, '#c8a81e', 'b');
    w.C(ux - 1.6, 0, uz - 4.6, 1.6, 1.9, 0.7, 'metal', { color: '#59665e' });
    K.glow(ux - 2.07, 1.52, uz - 4.24, ux - 2.03, 1.56, uz - 4.22, '#40ff70', 1.4); K.glow(ux - 1.87, 1.52, uz - 4.24, ux - 1.83, 1.56, uz - 4.22, '#ff4030', 1.4);
    oilUnit(K, ux + 1.4, uz - 4.6); w.C(ux + 1.4, 0, uz - 4.6, 0.9, 1.5, 0.9, 'metal', { visible: false });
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
  // high-bay lamps under the trusses
  for (const x of [30.5, 41.5]) for (const z of [-73.4, -65, -56.4]) { K.prop('hanging_industrial_lamp', x, 7.6, z, 0, { s: 1.5 }); St.bar([x, 8.6, z], [x, HH - 0.1, z], 0.025, '#2a2e2c'); K.glow(x - 0.16, 7.66, z - 0.16, x + 0.16, 7.69, z + 0.16, '#fff0d4', 2.6); K.ilamp(x, 7.3, z, 86, '#fff0dc', [x0 - 5, z0 - 2, XA + 1, z1 + 2, -0.6, 12]); }
  // laydown area: rotor cover on timbers, tool boards, lockers, drums
  St.cyl(34.5, 0.35, -56.6, 1.5, 0.5, '#66776c', { seg: 40 }); St.cyl(34.5, 0.8, -56.6, 1.56, 0.06, '#51605a', { seg: 40 }); boltRing(St, 34.5, 0.86, -56.6, 1.44, 24); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.5; St.tube([[34.5 + Math.cos(a) * 1.1, 0.86, -56.6 + Math.sin(a) * 1.1], [34.5 + Math.cos(a) * 1.05, 0.98, -56.6 + Math.sin(a) * 1.05], [34.5 + Math.cos(a) * 1.0, 0.86, -56.6 + Math.sin(a) * 1.0]], 0.02, '#8a8f88', 6); } w.C(34.5, 0, -56.6, 3.0, 0.85, 3.0, 'metal', { visible: false });
  for (const dz of [-0.9, 0.9]) w.B(33.1, 0, -56.6 + dz - 0.12, 35.9, 0.35, -56.6 + dz + 0.12, 'wood', { collide: false });
  K.cov(33, -58.1, 36, -55.1, true);
  w.C(39.5, 0, -52.75, 3.0, 1.9, 0.5, 'metal', { color: '#4d5a66' });                              // lockers (south wall)
  w.C(31, 0, -77.45, 2.4, 0.9, 0.7, 'wood'); w.C(36.5, 0, -77.4, 3.2, 2.0, 0.6, 'metal', { color: '#59665e' });   // bench + panel (north wall)
  K.sign('整理整頓', 31, 2.3, z0 + 0.27, 's', 1.6, 0.45, { bg: '#f2f0e6', fg: '#1f5a36' }); K.sign('安全第一', 36, 3.1, z1 - 0.27, 'n', 2.4, 0.6, { bg: '#1f6a42', fg: '#f0eee2' });
  for (const [x, z, c] of [[42.2, -76.6, '#3d5a7a'], [43.2, -76.8, '#3d5a7a'], [42.7, -75.8, '#7a3d32']]) { K.drum(x, 0, z, c); w.C(x, 0, z, 0.6, 0.9, 0.6, 'metal', { visible: false }); }
  w.C(26, 0, -66.5, 1.2, 1.1, 2.4, 'wood'); K.cov(25.4, -67.7, 26.6, -65.3, true);                  // crated spare
  // floor hatch (checker plate) over the turbine pit + railings round the stair wells
  floorPlates(K, 34.2, -70.6, 37, -68.4, 0.004, 3, 1, 7);
  K.rail([[HA.x1, 0, HA.z1], [HA.x1, 0, HA.z0 + 0.1]], { color: RAILC }); K.rail([[HB.x0, 0, HB.z0], [HB.x0, 0, HB.z1 - 0.1]], { color: RAILC }); K.rail([[HB.x1, 0, HB.z0], [HB.x1, 0, HB.z1 - 0.1]], { color: RAILC });
  K.sign('地下 水車室', HA.x1 + 0.1, 1.5, HA.z1 + 0.6, 'e', 1.3, 0.4, { bg: '#1d2a3a' }); K.sign('地下 水車室', HB.x0 - 0.1, 1.5, HB.z0 - 0.6, 'w', 1.3, 0.4, { bg: '#1d2a3a' }); for (const [x, z] of [[HA.x1 + 0.09, HA.z1 + 0.6], [HB.x0 - 0.09, HB.z0 - 0.6]]) for (const q of [-0.5, 0.5]) St.bar([x, 0, z + q], [x, 1.72, z + q], 0.035, '#8a8f8c');
  w.lootAt('toolbox', 31, 0.9, -77.4); w.lootAt('toolbox', 34.5, 0.85, -56.6); w.lootAt('crate', 46, 0, -74.5, 0.4); w.lootAt('jacket', 39.5, 1.9, -52.8, PI); w.lootAt('crate', 26.2, 0, -62.5, PI / 2);
  w.lootAt('weaponbox', 44.2, 0, -62.2, PI / 2); w.lootAt('medcase', 25.2, 0, -53.6, PI / 2);

  // overhaul in progress: the shaft on its cradles, new stator coils; a firing position behind the shutter
  shaft(new At(K, 31.5, 0, -54.0, 0)); w.C(31.5, 0, -54.0, 3.4, 0.9, 0.9, 'metal', { visible: false }); K.cov(29.8, -54.5, 33.2, -53.5, true);
  { const A = new At(K, 38.3, 0, -55.6, 0.06), R = mulberry32(431), wav = (u, v) => 0.012 + 0.014 * Math.max(0, Math.sin(u * 5.1 + v * 2.3)) * (0.4 + 0.6 * R()), n = 10, m = 7, G = []; for (let i = 0; i <= n; i++) { G.push([]); for (let j = 0; j <= m; j++) { const u = (i / n - 0.5) * 2.7, v = (j / m - 0.5) * 1.7; G[i].push([u + (R() - 0.5) * 0.04, i % n && j % m ? wav(u, v) : 0.006, v + (R() - 0.5) * 0.04]); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const t = 0.8 + R() * 0.35; A.quad('cloth', [G[i][j + 1], G[i + 1][j + 1], G[i + 1][j], G[i][j]], [0.035 * t, 0.085 * t, 0.2 * t]); }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { if (i === 5 && j) continue; const x = -1.1 + i * 0.17, z = -0.55 + j * 0.24; A.cyl('steel', x, 0.02, z, 0.042, 0.05, '#8d8f86', { seg: 6 }); A.cyl('steel', x, 0.07, z, 0.026, 0.2, i % 4 ? '#a3a59b' : '#8a6a4c', { seg: 9 }); } for (let i = 0; i < 9; i++) { const x = -1.1 + i * 0.17; A.cyl('steel', x, 0.02, 0.0, 0.05, 0.034, '#9a9c92', { seg: 6 }); A.cyl('solid', x, 0.055, 0.0, 0.026, 0.001, '#15150f', { seg: 9 }); }
    for (let i = 0; i < 5; i++) { const z = 0.2 + i * 0.11, l = 0.6 - i * 0.075; A.bar('steel', [-1.1, 0.03, z], [-1.1 + l, 0.03, z], 0.034 - i * 0.003, '#a6a9a2', 0.014); for (const x of [-1.1, -1.1 + l]) A.cyl('steel', x, 0.022, z, 0.045 - i * 0.004, 0.018, '#a6a9a2', { seg: 10 }); } A.bar('steel', [-0.1, 0.05, 0.3], [0.5, 0.05, 0.42], 0.03, '#7a5c3a'); A.box('steel', 0.46, 0.0, 0.32, 0.62, 0.1, 0.54, '#4a4e4c');
    lathe(A.sub(0.85, 0.02, -0.25), 'steel', [[0.2, 0], [0.31, 0], [0.31, 0.12], [0.2, 0.12], [0.2, 0]], '#b3a27a', 28); lathe(A.sub(0.85, 0.02, 0.4), 'steel', [[0.17, 0], [0.24, 0], [0.24, 0.07], [0.17, 0.07], [0.17, 0]], '#9a9c92', 28); A.flat('formB', 0.35, 0.03, -0.1, 0.22, 0.4); A.flat('formA', 0.2, 0.032, 0.0, 0.22, -0.2); A.shade(0, 0, 2.7, 1.7, 0.4);
    for (const s of [-1, 1]) St.tube([[40.5, 4.7, CZ], [40.5 + s * 0.35, 3.75, CZ + 0.1], [40.5 + s * 0.42, 2.9, CZ + 0.12]], 0.016, '#8a7a3a', 6); St.tube([[40.08, 2.92, CZ + 0.12], [40.2, 2.8, CZ + 0.12], [40.8, 2.8, CZ + 0.12], [40.92, 2.92, CZ + 0.12]], 0.022, '#6a6e6a', 7); }
  coils(new At(K, 42.7, 0, -54.9, 0.12)); w.C(42.7, 0, -54.9, 1.9, 0.6, 1.1, 'wood', { visible: false });
  { const R = mulberry32(5172); sandbags(new At(K, 29.4, 0, -57.4, PI / 2), 3.0, 6, R, { gapAt: 0.2 }); w.B(29.1, 0, -58.9, 29.75, 0.9, -55.9, 'cloth', { visible: false, surface: 'dirt' }); K.cov(29.1, -58.9, 29.75, -55.9, true); sandbags(new At(K, 43.2, 0, -59.6, 0), 2.3, 5, R); w.B(42.05, 0, -59.6, 44.35, 0.76, -59.2, 'cloth', { visible: false, surface: 'dirt' }); K.cov(42.05, -59.6, 44.35, -59.2, true);
    new At(K, 30.4, 0, -57.0, 0).flat('casings', 0, 0.004, 0, 1.2, 1); new At(K, 43.0, 0, -58.6, 0).flat('casings', 0, 0.004, 0, 1.0, 2.2); }
  // worn walkway lines from the shutter past the machines
  { const R = mulberry32(944); for (const z of [-60.75, -61.75]) for (let x = 24.6; x < 47.2;) { const l = 0.5 + R() * 1.6; if (R() > 0.12) So.box(x, 0.004, z - 0.045, Math.min(47.2, x + l), 0.0065, z + 0.045, R() < 0.5 ? '#c9b65e' : '#b8a75a', 'b'); x += l + 0.02 + R() * 0.12; } }
  // ---- basement (turbine floor, y −4.5): walls stand 1 m inside the footprint
  const BW = '#a9a79b', bo = { color: BW };
  w.B(x0, BASE - 0.3, z0, 25.2, -0.35, z1, 'dm_mossy', bo); w.B(54.8, BASE - 0.3, z0, x1, -0.35, z1, 'dm_mossy', bo);
  w.B(25.2, BASE - 0.3, z0, 54.8, -0.35, -77, 'dm_mossy', bo); w.B(25.2, BASE - 0.3, -53, 54.8, -0.35, z1, 'dm_mossy', bo);
  w.B(25.2, BASE - 0.3, -77, 54.8, BASE + 0.02, -53, 'floor', { color: '#8f8d84' }); K.finish1(25.2, -77, 54.8, -53, BASE, 4.15, { floor: 'conc', fcol: '#9aa096', uvs: 0.2, ceil: 'conc', ccol: '#c9c6ba', holes: [HA, HB], e: 0.024 });
  w.stairs(26, -75.28, 's', 1.6, -BASE, BASE, 'dm_conc', 0.235); w.stairs(45.8, -55.03, 'n', 1.6, -BASE, BASE, 'dm_conc', 0.235);      // steep, so that 1.7 m stay free between the lowest step and the wall: the way back up starts there
  K.rail([[26.8, BASE, -75.28], [26.8, 0, -70.8]], { collide: false, color: RAILC }); K.rail([[45, BASE, -55.03], [45, 0, -59.4]], { collide: false, color: RAILC });
  (w.rooms ||= []).push({ x0: 25.2, z0: -77, x1: 54.8, z1: -53, y0: BASE, h: 4.1, lamps: [] });
  for (const [ux, uz, no] of UNITS) {
    turbine(K, ux, BASE, uz, no);
    w.C(ux, BASE, uz, 3.6, 2.0, 3.6, 'metal', { visible: false });
    St.tube([...Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * PI / 2; return [ux + 5.0 + Math.cos(a) * 1.15, BASE - 0.3 + Math.sin(a) * 1.15, uz + 1.25]; }), [ux + 0.4, BASE + 0.85, uz + 1.25]], 0.72, '#8c9a92', 32); { const q = ux + 6.15; for (const [r, y1] of [[1.12, 0.16], [0.98, 0.24]]) C.cyl(q, BASE, uz + 1.25, r, y1, '#a9a79b', { seg: 32 }); St.cyl(q, BASE + 0.24, uz + 1.25, 0.86, 0.06, '#66736c', { seg: 32 }); shade(K, q, BASE + 0.031, uz + 1.25, 1.7, 1.7, 0, 0.6, 0.3); w.B(q - 0.8, BASE, uz + 0.4, q + 0.8, BASE + 1.5, uz + 2.1, 'metal', { visible: false }); } for (const q of [2.2, 4.1]) { St.cyl(ux + q, BASE + 0.85, uz + 1.25, 0.9, 0.1, '#66736c', { seg: 32, axis: 'x' }); boltRing(St, ux + q - 0.03, BASE + 0.85, uz + 1.25, 0.82, 20, { axis: 'x', h: 0.16 }); }
    St.cyl(ux + 3.0, BASE + 0.85, uz + 1.25, 0.86, 0.5, '#3d5a7a', { seg: 32, axis: 'x' }); St.cyl(ux + 3.25, BASE + 1.6, uz + 1.25, 0.2, 0.3, '#3d5a7a', { seg: 18 }); St.cyl(ux + 3.25, BASE + 1.9, uz + 1.25, 0.05, 0.6, DARK, { seg: 10 }); wheel(new At(K, ux + 3.25, BASE + 2.5, uz + 1.25, 0), 0, 0, 0, 0.34, '#a8321f', { flat: true, t: 0.018 });
    w.B(ux + 1.8, BASE, uz + 0.4, ux + 5.2, BASE + 1.7, uz + 2.1, 'metal', { visible: false });
    K.sign(`${no}号水車`, ux, BASE + 2.2, uz - 2.3, 'n', 1.2, 0.4, { bg: '#e6e2d4', fg: '#1d2a3a', sub: '立軸フランシス' });
    K.cov(ux - 1.8, uz - 1.8, ux + 1.8, uz + 1.8, false);
  }
  const LIT = new Map([['35.5|-65', 34], ['50.5|-57', 24], ['29.5|-57', 24], ['41.5|-72.5', 22]]), WARM = new Set(['50.5|-57', '41.5|-72.5']);
  for (const x of [29.5, 35.5, 41.5, 50.5]) for (const z of [-72.5, -65, -57]) { const y = -1.12, on = LIT.has(x + '|' + z); St.box(x - 0.64, y, z - 0.1, x + 0.64, y + 0.075, z + 0.1, '#b4b9b1'); for (const q of [-0.5, 0.5]) St.box(x + q - 0.008, y + 0.075, z - 0.008, x + q + 0.008, -0.35, z + 0.008, '#8a8f8c'); for (const q of [-0.045, 0.045]) if (on) K.glow(x - 0.59, y - 0.035, z + q - 0.016, x + 0.59, y - 0.004, z + q + 0.016, WARM.has(x + '|' + z) ? '#ffe4c4' : '#f0f8f2', 2.6); else So.tube([[x - 0.59, y - 0.02, z + q], [x + 0.59, y - 0.02, z + q]], 0.016, '#8d9088', 7); if (on) K.ilamp(x, y, z, LIT.get(x + '|' + z), WARM.has(x + '|' + z) ? '#ffdcb8' : '#e6f0ea', [x0, z0, x1, z1, BASE - 1, 0.2], 0.3); }
  // the frame that carries the machine hall: beams with haunches on four columns, their feet battered; numbers on the columns, the water-level boards by the sump
  { const cc = '#a9a79b', T = -0.36, d = 0.56, bx = [37.3, 48.2], bz = [-69.7, -59.2], haunch = (x, z, X, s, w, l, h, T) => { const f = X ? (u, v, q) => [x + s * u, v, z + q] : (u, v, q) => [x + q, v, z + s * u], a = f(0.45, T - d - h, -w), b = f(0.45, T - d - h, w), e = f(0.45 + l, T - d, w), g = f(0.45 + l, T - d, -w), t0 = f(0.45, T - d, -w), t1 = f(0.45, T - d, w), k = X !== (s > 0); C.quad(...(k ? [a, b, e, g] : [b, a, g, e]), cc); C.tri(...(k ? [a, g, t0] : [a, t0, g]), cc); C.tri(...(k ? [b, t1, e] : [b, e, t1]), cc); };
    for (const z of bz) C.box(25.2, T - d, z - 0.3, 54.8, T, z + 0.3, cc); for (const x of bx) C.box(x - 0.26, T - d + 0.1, -77, x + 0.26, T, -53, cc);
    for (const [i, x] of bx.entries()) for (const [j, z] of bz.entries()) {
      const r = 0.45, b = 0.07, F = [[-r + b, -r], [r - b, -r], [r, -r + b], [r, r - b], [r - b, r], [-r + b, r], [-r, r - b], [-r, -r + b]], y0 = BASE + 0.4, e = 0.24; w.B(x - r, BASE, z - r, x + r, T, z + r, 'dm_conc', { visible: false }); w.B(x - r - e, BASE, z - r - e, x + r + e, BASE + 0.3, z + r + e, 'dm_conc', { visible: false }); K.cov(x - r, z - r, x + r, z + r, false);
      for (let q = 0; q < 8; q++) { const [a0, c0] = F[q], [a1, c1] = F[(q + 1) % 8], o = (v) => v + Math.sign(v) * e; C.quad([x + a1, y0, z + c1], [x + a0, y0, z + c0], [x + a0, T - d + 0.02, z + c0], [x + a1, T - d + 0.02, z + c1], cc); C.quad([x + o(a1), BASE, z + o(c1)], [x + o(a0), BASE, z + o(c0)], [x + a0, y0, z + c0], [x + a1, y0, z + c1], cc); }
      for (const s of [-1, 1]) { haunch(x, z, true, s, 0.3, 0.5, 0.3, T); haunch(x, z, false, s, 0.26, 0.42, 0.26, T + 0.1); }
      const no = `B-${j * 2 + i + 1}`; for (const yaw of [0, PI]) stencil(K, no, x, BASE + 1.95, z + (yaw ? -r : r), yaw, 0.3, { seed: i + j * 3, rot: 0.01 }); staff(K, x + (i ? r : -r), BASE + 0.42, z - 0.2, i ? PI / 2 : -PI / 2, 2); plate(K, 'eRun', x + (i ? r : -r), BASE + 1.72, z + 0.14, i ? PI / 2 : -PI / 2, 0.52, 0.02); plate(K, 'eStop', x + (i ? r : -r), BASE + 0.78, z + 0.13, i ? PI / 2 : -PI / 2, 0.52, -0.015); shade(K, x, BASE + 0.032, z, 1.3, 1.3, 0, 0.6, 0.3);
    }
    print(K, 'wFire', 41.6, BASE + 2.5, -77, 0, 1.7, { off: 0.014, col: '#d0604a' }); print(K, 'wPath', 54.8, BASE + 1.9, -60.6, -PI / 2, 1.3, { off: 0.014, col: '#c9c7bb' }); staff(K, 25.2, BASE + 0.03, -55.0, PI / 2, 2); plate(K, 'eAlarm', 25.2, BASE + 0.5, -55.62, PI / 2, 0.8, 0.018); plate(K, 'eMain', 25.2, BASE + 1.62, -55.6, PI / 2, 0.8, -0.03); plate(K, 'eFlood', 25.2, BASE + 1.3, -55.66, PI / 2, 0.8, 0.014); }
  // drainage channels under gratings, safety lines round the turbines, hatch marks at the stairs
  { const Gt = K.b('galst'), R = mulberry32(1207), chan = (x0, z0, x1, z1) => { So.box(x0, BASE + 0.0245, z0, x1, BASE + 0.0255, z1, '#0c0e0d', 'b'); const X = x1 - x0 > z1 - z0, L = X ? x1 - x0 : z1 - z0; for (let u = 0; u < L - 0.02;) { const l = Math.min(0.98, L - u), miss = R() < 0.06; if (!miss) { const b = (p, q, r, s, y) => (X ? Gt.box(x0 + p, BASE + 0.026, z0 + r, x0 + q, BASE + y, z0 + s, '#7d8782') : Gt.box(x0 + r, BASE + 0.026, z0 + p, x0 + s, BASE + y, z0 + q, '#7d8782')), W = X ? z1 - z0 : x1 - x0; for (let k = 0; k < 9; k++) b(u + 0.01, u + l - 0.01, (k / 8) * (W - 0.012), (k / 8) * (W - 0.012) + 0.012, 0.034); for (let k = 0; k <= 4; k++) b(u + 0.01 + (k / 4) * (l - 0.032), u + 0.022 + (k / 4) * (l - 0.032), 0, W, 0.033); } u += l; } };
    chan(27.4, -61.45, 49.2, -61.15); chan(28.4, -70.95, 53.6, -70.65); chan(49.2, -61.45, 49.5, -53.2); chan(27.1, -61.4, 27.4, -56.6);
    for (const [ux, uz] of UNITS) for (const [a, b, c, d] of [[-2.5, -2.6, 6.0, -2.5], [-2.5, 2.7, 6.0, 2.8], [-2.6, -2.6, -2.5, 2.8], [6.0, -2.6, 6.1, 2.8]]) { const X = c - a > d - b; for (let u = 0, L = X ? c - a : d - b; u < L;) { const l = 0.4 + R() * 1.3; if (R() > 0.14) { const e = Math.min(L, u + l); So.box(X ? ux + a + u : ux + a, BASE + 0.0245, X ? uz + b : uz + b + u, X ? ux + a + e : ux + c, BASE + 0.0262, X ? uz + d : uz + b + e, R() < 0.5 ? '#b89c34' : '#a48c36', 'b'); } u += l + R() * 0.1; } } }
  // drainage sump, cable trays, wall pipes, seepage
  floorPlates(K, 27.6, -56.4, 30.2, -54.2, BASE + 0.021, 3, 2, 31, 4); K.b('steel').obox(29.3, BASE + 0.022, -57.35, 0.84, 0.018, 1.06, 0.35, '#68706b'); for (const [a, b, c] of [[28.72, 28.9, '#23262a'], [29.02, 28.6, '#7a4a2a']]) So.tube([[a, BASE - 0.02, -54.8], [a, BASE + 0.3, -54.75], [a + 0.02, BASE + 0.42, -54.4], [b, BASE + 0.36, -54.05], [b, BASE + 0.06, -53.7], [b + 0.7, BASE + 0.05, -53.4]], 0.045, c, 8);
  K.rail([[27.5, BASE, -56.5], [30.3, BASE, -56.5], [30.3, BASE, -54.1]], { color: RAILC, h: 1.0, rails: [1.0, 0.5] });
  St.cyl(31.4, BASE, -55, 0.4, 1.1, '#3d5a7a', { seg: 10 }); w.C(31.4, BASE, -55, 0.8, 1.1, 0.8, 'metal', { visible: false }); St.tube([[31.4, BASE + 0.9, -55], [31.4, BASE + 0.9, -53.3], [31.4, -0.5, -53.3]], 0.09, '#3d5a7a', 6);
  for (const z of [-76.6, -53.4]) { St.box(27, -1.0, z - 0.25, 54, -0.94, z + 0.25, '#8a8f8c'); for (let x = 28; x < 54; x += 3) St.bar([x, -0.94, z], [x, -0.35, z], 0.04, '#8a8f8c'); St.tube([[27, -0.9, z], [54, -0.9, z]], 0.06, '#222', 5); }
  St.tube([[54.6, BASE + 2.6, -76], [54.6, BASE + 2.6, -54]], 0.14, '#6e8a6a', 8); St.tube([[54.5, BASE + 3.1, -76], [54.5, BASE + 3.1, -54]], 0.08, '#a06a3a', 6);
  w.C(50, BASE, -74.5, 2.2, 1.9, 0.8, 'metal', { color: '#59665e' }); w.C(52.6, BASE, -74.5, 1.4, 1.2, 0.8, 'metal', { color: '#6a6f6a' });
  w.C(36, BASE, -75.8, 2.0, 0.8, 0.9, 'wood'); K.cov(35, -76.3, 37, -75.3, true);
  // cooling-water pumps with their header on the south wall, governor oil set, spare runner
  { const c = '#4a7a92'; for (let i = 0; i < 3; i++) { const x = 34.4 + i * 2.9; pumpSet(new At(K, x, BASE, -54.7, 0), String(i + 1), i === 2 ? '#6d7f86' : c, 2.5); w.C(x, BASE, -54.7, 2.0, 1.15, 0.75, 'metal', { visible: false }); K.cov(x - 1, -55.1, x + 1, -54.3, true); }
    St.tube([[33.4, BASE + 2.5, -54.94], [44.2, BASE + 2.5, -54.94]], 0.13, c, 16); for (const x of [34.0, 37.7, 40.9, 44.1]) { St.cyl(x, BASE + 2.5, -54.94, 0.2, 0.05, '#5d6b70', { axis: 'x', seg: 18 }); St.bar([x + 0.2, BASE + 2.64, -54.94], [x + 0.2, -0.4, -54.94], 0.03, '#8a8f8c'); } St.tube([[44.2, BASE + 2.5, -54.94], [44.6, BASE + 2.5, -54.94], [44.6, BASE + 2.5, -61.5], [42.6, BASE + 2.5, -61.5], [42.6, BASE + 1.2, -63.4]], 0.1, c, 14); K.sign('冷却水ポンプ', 38.6, BASE + 2.9, -53.32, 'n', 1.4, 0.34, { bg: '#1d2a3a' });
    oilTanks(new At(K, 51.4, BASE, -66.2, -PI / 2)); w.C(51.4, BASE, -66.2, 1.2, 2.3, 4.3, 'metal', { visible: false }); K.cov(50.8, -68.4, 52, -64, false);
    runner(new At(K, 43.9, BASE, -73.4, 0.3)); w.C(43.9, BASE, -73.4, 2.1, 1.5, 2.1, 'metal', { visible: false }); K.cov(42.8, -74.5, 45, -72.3, true);
    { const R = mulberry32(77); sandbags(new At(K, 34.0, BASE, -69.6, 0.0), 2.6, 5, R); w.B(32.7, BASE, -69.6, 35.3, BASE + 0.76, -69.2, 'cloth', { visible: false, surface: 'dirt' }); K.cov(32.7, -69.6, 35.3, -69.2, true); new At(K, 34.2, BASE, -70.4, 0).flat('casings', 0, 0.024, 0, 1.1, 1); } }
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
  K.lamp(51.5, 2.6, z0 - 0.45, 0.13, '#ffe2b0', 0, [0, -1]);
  // ground floor: switchgear line-up (north), corridor, stairs, tool store (south)
  (w.rooms ||= []).push({ x0: XA + 0.3, z0: z0 + 0.3, x1: x1 - 0.3, z1: -60.2, y0: 0, h: FG - 0.3 }, { x0: XA + 0.3, z0: -59.8, x1: x1 - 0.3, z1: z1 - 0.3, y0: 0, h: FG - 0.3 });
  for (let i = 0; i < 5; i++) { w.C(49.2 + i * 1.05, 0, -72.2, 1.0, 2.2, 0.9, 'metal', { color: i % 2 ? '#5d6a62' : '#56625b' }); K.glow(48.93 + i * 1.05, 1.71, -71.74, 48.97 + i * 1.05, 1.75, -71.72, i === 3 ? '#ff4030' : '#40ff70', 1.4); }
  K.cov(48.7, -72.7, 53.9, -71.7, false);
  K.sign('6.6kV 高圧配電盤', 51.3, 2.5, -71.73, 's', 2.4, 0.4, { bg: '#1d2a3a' }); K.sign('高電圧', 48.27, 1.7, -68.4, 'e', 0.8, 0.6, { style: 'danger', bg: '#f2f0e6', fg: '#1a1a1a', sub: '感電注意' });
  w.C(54.9, 0, -76, 1.2, 1.4, 2.6, 'metal', { color: '#3f4a45' }); K.sign('蓄電池', 54.28, 1.0, -76, 'w', 0.8, 0.3, { bg: '#1d2a3a' });
  w.stairs(54.6, HM.z1, 'n', 2.0, FG, 0, 'dm_conc');
  K.rail([[HM.x0, FG, HM.z0], [HM.x0, FG, HM.z1], [HM.x1 - 0.1, FG, HM.z1]], { color: RAILC });
  K.rail([[53.6, 0, HM.z1], [53.6, FG, HM.z0]], { collide: false, color: RAILC });
  addLockedRoom(w, {
    id: 'dm_tool', name: '発電所 工具庫', key: 'key_dm_tool',
    x0: XA + 0.25, z0: -60, x1: x1 - 0.2, z1: z1 - 0.25, y0: 0, h: FG - 0.3, t: 0.25, mat: MAT, walls: 'n', roof: false, floor: false,
    door: { side: 'n', at: 50.6, w: 1.2, h: 2.1, color: '#b4c4b6' },
    loot: [
      { type: 'toolbox', x: 49.2, y: 0.9, z: -53.1, rot: PI }, { type: 'toolbox', x: 50.94, y: 0.9, z: -53.04, rot: PI }, { type: 'weaponbox', x: 54.6, z: -57.6, rot: PI / 2 },
      { type: 'crate', table: 'lk_cache', x: 54.4, z: -54 }, { type: 'jacket', x: 52.8, z: -55.4, rot: 0 }, { type: 'crate', x: 52.6, z: -58.6, rot: 0.2 },
    ],
    props: () => {
      w.C(50.2, 0, -53.05, 3.4, 0.9, 0.8, 'wood'); w.C(48.75, 0, -57.2, 0.6, 2.0, 2.4, 'metal', { color: '#4d5a66' });
      K.sign('工具庫', 50.6, 2.45, -60.14, 'n', 1.0, 0.32, { bg: '#1d2a3a' }); K.sign('持出簿に記入のこと', 52.4, 1.6, z1 - 0.52, 'n', 1.4, 0.36, { bg: '#f2f0e6', fg: '#1d2a3a' });
    },
  });
  w.lootAt('filing', 48.8, 0, -77.2); w.lootAt('jacket', 54.9, 1.4, -76); w.lootAt('toolbox', 49, 0, -61, -2.84);

  // mezzanine: control room (north), gallery over the hall, break room (south)
  w.wall('x', -70, XA + 0.25, x1 - 0.2, FG, AH - FG, 0.2, MAT, [{ at: 54.6, w: 1.2, y0: 0, y1: 2.1 }, { at: 50.6, w: 2.4, y0: 1.0, y1: 2.2 }], o);
  w.wall('x', -60, XA + 0.25, x1 - 0.2, FG, AH - FG, 0.2, MAT, [{ at: 50.4, w: 1.2, y0: 0, y1: 2.1 }], o);
  (w.rooms ||= []).push({ x0: XA + 0.3, z0: z0 + 0.3, x1: x1 - 0.3, z1: -70.1, y0: FG, h: AH - FG }, { x0: XA + 0.3, z0: -69.9, x1: x1 - 0.3, z1: -60.1, y0: FG, h: AH - FG }, { x0: XA + 0.3, z0: -59.9, x1: x1 - 0.3, z1: z1 - 0.3, y0: FG, h: AH - FG });
  // control desk under the hall windows, mimic board, the station-service switchboard
  w.B(48.5, FG, -77, 49.5, FG + 0.85, -71, 'dm_steel', { surface: 'metal', color: '#9da294' }); So.box(48.5, FG + 0.85, -77, 49.6, FG + 1.0, -71, '#2c3331', 'b');
  consoleTop(new At(K, 49.05, FG + 1.0, -74, PI / 2), 6, 1.1, mulberry32(4915)); deskFront(new At(K, 49.5, FG, -74, PI / 2), 6, 0.85);
  w.B(51.2, FG, -77.72, 55.6, FG + 2.2, -77.3, 'dm_steel', { surface: 'metal', color: '#8f9688' });
  mimicBoard(new At(K, 53.4, FG, -77.3, 0), mulberry32(531)); K.sign('系統監視盤', 53.95, FG + 2.03, -77.29, 's', 1.7, 0.2, { bg: '#1d2a3a' }); K.sign('所内電源盤', 51.75, FG + 1.86, -77.29, 's', 0.86, 0.24, { bg: '#b02a1e', fg: '#ffffff' });
  w.dmPower = { x: 52, y: FG + 1.0, z: -77.2, nz: 1, iz: -77.282 };
  w.C(53.4, FG, -72.4, 1.8, 0.75, 0.9, 'wood'); w.C(55.3, FG, -74.4, 0.5, 1.8, 1.6, 'metal', { color: '#4d5a66' });
  K.sign('中央制御室', 54.6, FG + 2.4, -69.88, 's', 1.2, 0.32, { bg: '#1d2a3a' }); K.sign('運転日誌', 55.02, FG + 1.5, -74.4, 'w', 0.6, 0.25, { bg: '#f2f0e6', fg: '#1d2a3a' });
  w.lootAt('computer', 53.95, FG + 0.75, -72.45); terminal(new At(K, 53.4, FG + 0.755, -72.5, 0.12), true); w.lootAt('filing', 55.3, FG, -71, PI); w.lootAt('jacket', 49.08, FG + 1.0, -73.5); w.lootAt('safe', 55.2, FG, -76.4, -PI / 2);
  // gallery: bench, coat rack; break room: table, cot, fridge
  w.C(48.62, FG, -63.2, 0.5, 0.45, 2.4, 'wood'); w.lootAt('jacket', 48.62, FG + 0.45, -63.2, PI / 2);
  w.C(52, FG, -56, 1.8, 0.75, 1.0, 'wood'); w.C(55.2, FG, -53.4, 0.9, 0.5, 2.0, 'wood', { color: '#7a8a8a' }); w.C(48.8, FG, -52.8, 0.7, 1.7, 0.7, 'metal', { color: '#d8d8d0' });
  K.sign('休憩室', 50.4, FG + 2.4, -60.12, 'n', 1.0, 0.32, { bg: '#1d2a3a' });
  w.lootAt('medcase', 55.2, FG + 0.5, -53.4); w.lootAt('jacket', 52, FG + 0.75, -56); w.lootAt('crate', 54.8, FG, -58.8, 0.2);

  // ---- outside: thrust block where the penstock enters, hillside retaining wall behind the annex
  w.B(x1 + 0.2, 0, -69.4, 60.6, 3.6, -60.6, MAT, o);
  C.box(x1 + 0.2, 3.6, -69.4, 59.4, 4.4, -60.6, WALL);
  K.cov(56.2, -69.4, 60.6, -60.6, false);
  // station yard: parked truck, pole transformer, stacked stop logs, drums
  parkVehicle(w, K, 12, 0, -72, 0, 'truck', '#5b6b52'); parkVehicle(w, K, 19.5, 0, -56.5, 1, 'van', '#e2e0d6');
  steelStock(new At(K, 10, 0, -83.35, 0)); w.B(7, 0, -84.05, 13, 0.8, -82.65, 'metal', { visible: false });
  K.cov(7, -84, 13, -82.6, true);
  w.C(20.5, 0, -80.5, 2.4, 1.3, 1.2, 'wood'); K.cov(19.3, -81.1, 21.7, -79.9, true);
  w.lootAt('crate', 20.5, 1.3, -80.5); w.lootAt('toolbox', 13.6, 0, -66.5); w.lootAt('jacket', 20.5, 0, -55.26, PI / 2);
  K.streetLamp(21, 0, -49.5, 0, -1); K.streetLamp(8, 0, -79, 1, 0); K.streetLamp(22.4, 0, -84.5, -1, 0);
  K.sign('灰沢発電所　構内徐行', 15.2, 1.6, -48.6, 's', 2.4, 0.6, { bg: '#f2f0e6', fg: '#1d2a3a' }); St.bar([14.2, 0, -48.6], [14.2, 1.9, -48.6], 0.07, '#8a8f8c'); St.bar([16.2, 0, -48.6], [16.2, 1.9, -48.6], 0.07, '#8a8f8c');
}

// ============================================================ tailrace outfall + work boat
function tailrace(w, K, rt) {
  const C = K.b('mossy'), St = K.b('steel'), M = K.M; void rt;
  // bank wall along the river (x −5.4) with the two draft-tube mouths
  const X = -5.2, Z0 = -76, Z1 = -54;
  w.B(X - 0.5, -3, Z0, X + 0.5, 0.3, Z1, 'dm_mossy', { color: '#a9a79b' });
  for (const z of [-63, -59]) {
    K.b('solid').box(X - 0.56, -2.3, z - 1.3, X - 0.5, -0.4, z + 1.3, '#0c1110', 'b');
    C.box(X - 0.7, -0.4, z - 1.6, X - 0.5, -0.1, z + 1.6, '#a9a79b'); for (const s of [-1, 1]) C.box(X - 0.7, -2.4, z + s * 1.45 - 0.15, X - 0.5, -0.4, z + s * 1.45 + 0.15, '#a9a79b');
    K.b('flow').quad([X - 0.58, -0.5, z - 1.2], [X - 0.58, -0.5, z + 1.2], [X - 2.6, RIVER_Y + 0.03, z + 1.6], [X - 2.6, RIVER_Y + 0.03, z - 1.6], '#ffffff', [[-1.2, 0], [1.2, 0], [1.6, 2.2], [-1.6, 2.2]]);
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

  // the work boat lies at the ladder; only the discharge carries it over the shallows (DamRuntime moves the group)
  const B = new Builder(false); boat({ b: () => B }, 0, 0, 0, 0, 'work'); 
  const mesh = B.build(M.steel), G = new THREE.Group();
  G.add(mesh); G.position.set(-9.2, -2.15, -69.3); G.rotation.set(0.05, 0.16, 0.24); w.objects.add(G);
  w.dmBoat = { G, dry: -0.8, wet: -0.27, tilt: 0.02 };
}

// ============================================================ road bridge (a four-cell box culvert: the deck itself is terrain)
function bridge(w, K) {
  const { x0, x1, z0, z1, y } = BRIDGE, C = K.b('mossy'), So = K.b('solid'), A = K.b('road'), hz = (z1 - z0) / 2 - 0.5, U = (v, x) => [v, hz + 0.3, x, 1]; A.uvs = 0.12;
  const HX0 = -23.02, HX1 = 2.02, HZ0 = -48.02, HZ1 = -39.98;   // the hole left in the ground mesh (1 m cells near the eye, 2 m cells further off)
  // four open cells: the river runs through and the daylight of the far side shows below the deck
  const n = 4, cw = 3.75, X0 = -19, XE = X0 + n * cw, W2 = 0.35, IN = '#5c5b53', OUT = '#a9a79b', TOP = 0.15;
  C.box(HX0, TOP, HZ0, HX1, y - 0.04, HZ1, OUT); C.box(HX0, -2.6, HZ0, X0 + W2, TOP, HZ1, OUT); C.box(XE - W2, -2.6, HZ0, HX1, TOP, HZ1, OUT);
  for (let i = 0; i <= n; i++) { const x = X0 + i * cw; w.B(i ? x - W2 : HX0, -2.6, HZ0 - (i % n ? W2 : 0), i < n ? x + W2 : HX1, TOP, HZ1 + (i % n ? W2 : 0), 'concrete', { visible: false, noNav: true }); if (i > 0 && i < n) { C.box(x - W2, -2.6, HZ0, x + W2, TOP, HZ1, IN); for (const z of [HZ0, HZ1]) C.cyl(x, -2.6, z, W2, TOP + 2.6, OUT, { seg: 14, caps: false }); }
    if (i < n) { C.quad([x + W2 + 0.006, -2.6, HZ1], [x + W2 + 0.006, -2.6, HZ0], [x + W2 + 0.006, TOP, HZ0], [x + W2 + 0.006, TOP, HZ1], IN); C.quad([x + cw - W2 - 0.006, -2.6, HZ0], [x + cw - W2 - 0.006, -2.6, HZ1], [x + cw - W2 - 0.006, TOP, HZ1], [x + cw - W2 - 0.006, TOP, HZ0], IN); C.quad([x + W2, TOP - 0.006, HZ0], [x + cw - W2, TOP - 0.006, HZ0], [x + cw - W2, TOP - 0.006, HZ1], [x + W2, TOP - 0.006, HZ1], '#4c4b45'); } }
  A.quad([x0 - 1, y + 0.005, z1 - 0.5], [x1 + 1, y + 0.005, z1 - 0.5], [x1 + 1, y + 0.005, z0 + 0.5], [x0 - 1, y + 0.005, z0 + 0.5], '#9a9a98', null, [U(hz, x0), U(hz, x1), U(-hz, x1), U(-hz, x0)]);
  So.quad([HX0, -2.58, HZ1 + 0.4], [HX1, -2.58, HZ1 + 0.4], [HX1, -2.58, HZ0 - 0.4], [HX0, -2.58, HZ0 - 0.4], '#0c1110');
  for (const z of [z0, z1]) { const s = z === z0 ? -1 : 1; C.box(x0 - 1, y, Math.min(z, z - s * 0.5), x1 + 1, y + 0.25, Math.max(z, z - s * 0.5), '#b5b2a6'); }
  for (const z of [z0 + 0.25, z1 - 0.25]) K.rail([[x0 - 1, y + 0.25, z], [x1 + 1, y + 0.25, z]], { h: 0.85, rails: [0.85, 0.45], step: 2.3, color: '#b9bdb8', t: 0.07 });
  K.sign('灰沢橋', x0 - 1.02, y + 0.75, z1 - 0.25, 'w', 0.9, 0.35, { bg: '#3a3f3c', fg: '#e8e4d6' }); K.sign('はいさわばし', x1 + 1.02, y + 0.75, z0 + 0.25, 'e', 0.9, 0.35, { bg: '#3a3f3c', fg: '#e8e4d6' });
  K.sign('重量制限 14t', x1 + 4, 2.1, z0 - 0.6, 'e', 0.9, 0.9, { bg: '#f2f0e6', fg: '#b02a1e' }); K.b('steel').bar([x1 + 4, groundY(x1 + 4, z0 - 0.6), z0 - 0.6], [x1 + 4, 2.5, z0 - 0.6], 0.07, '#8a8f8c');
}

// ============================================================ penstock, inspection stair, valve house, surge tank
function penstock(w, K) {
  const C = K.b('conc'), St = K.b('steel');
  const XB = 58, XT = 98, slope = (x) => Math.max(0, Math.min(1, (x - XB) / (XT - XB))) * CREST, PIPE = '#aeb0a4', k = CREST / (XT - XB), len = Math.hypot(1, k);
  for (const z of [-63, -67]) {
    St.tube([[104, CREST + 1.25, z], [XT + 0.6, CREST + 1.25, z], [XB + 1.2, slope(XB + 1.2) + 1.35, z], [56.4, 1.3, z]], 1.0, PIPE, 36);
    for (let x = XB + 2.2; x < XT; x += 1.55) St.tube([[x - 0.05 / len, slope(x) + 1.35 - 0.05 * k / len, z], [x + 0.05 / len, slope(x) + 1.35 + 0.05 * k / len, z]], 1.022, '#8d9086', 36);   // riveted plate joints
    for (let x = XB + 4; x < XT - 1; x += 6) St.tube([[x - 0.12 / len, slope(x) + 1.35 - 0.12 * k / len, z], [x + 0.12 / len, slope(x) + 1.35 + 0.12 * k / len, z]], 1.09, '#6c6f66', 36);   // stiffener rings
    for (const x of [XB + 13, XB + 27]) St.tube([[x - 0.4 / len, slope(x) + 1.35 - 0.4 * k / len, z], [x + 0.4 / len, slope(x) + 1.35 + 0.4 * k / len, z]], 1.16, '#4a4540', 36);          // expansion joints
  }
  // masonry revetments on both sides of the pipe trench
  for (const [z, s] of [[-69.9, 1], [-60.2, -1]]) for (let x = XB + 1; x < XT - 1; x += 2) { const Q = K.b('stone'), b0 = slope(x) - 0.4, b1 = slope(x + 2) - 0.4, h = 1.5; const F = [[x, b0, z], [x + 2, b1, z], [x + 2, b1 + h, z - s * 0.35], [x, b0 + h, z - s * 0.35]]; if (s > 0) Q.quad(...F, '#d0cdc2'); else Q.quad(F[1], F[0], F[3], F[2], '#d0cdc2'); C.quad(...(s > 0 ? [[x, b0 + h, z - 0.35], [x + 2, b1 + h, z - 0.35], [x + 2, b1 + h, z - 0.8], [x, b0 + h, z - 0.8]] : [[x, b0 + h, z + 0.8], [x + 2, b1 + h, z + 0.8], [x + 2, b1 + h, z + 0.35], [x, b0 + h, z + 0.35]]), '#aaa79a'); }
  // saddles + anchor blocks, the pipes' collision as 1 m steps
  for (let x = XB + 4; x < XT - 2; x += 6) { const big = Math.round((x - XB - 4) / 6) % 3 === 1; C.box(x - (big ? 1.3 : 0.45), slope(x - 1.5) - 0.6, -68.7, x + (big ? 1.3 : 0.45), slope(x) + (big ? 1.3 : 0.75), -61.3, '#b5b2a6'); w.B(x - (big ? 1.3 : 0.45), slope(x - 1.5) - 0.6, -68.7, x + (big ? 1.3 : 0.45), slope(x) + (big ? 1.3 : 0.75), -61.3, 'concrete', { visible: false, noNav: true }); }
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
    inletValve(K, 100.6, Y, z, { h: 1.25, r: 1.0 });
    w.B(vx0 + 0.2, Y, z - 1.15, 103.0, Y + 2.4, z + 1.15, 'metal', { visible: false });
  }
  K.sign('バルブ室', 104.2, Y + 2.7, -61.6, 'e', 1.1, 0.34, { bg: '#1d2a3a' }); K.sign('入口弁 開度', 103.8, Y + 1.7, -64.4, 'w', 0.9, 0.3, { bg: '#f2f0e6', fg: '#1d2a3a' });
  w.lootAt('toolbox', 102.42, Y, -68.34, PI); w.lootAt('jacket', 103.36, Y, -64.84, PI); w.lootAt('crate', 99.4, Y, -60.72, -2.94);
  K.lamp(104.3, Y + 2.9, -61.6, 0.13, '#ffe2b0', Y); K.cov(vx0, vz0, vx1, vz1, false);
  // ---- surge tank + its ladder cage, fence along the terrace edge
  const tx = 101.4, tz = -74.2;
  St.cyl(tx, Y, tz, 2.3, 11, '#9aa39d', { seg: 40 }); St.cyl(tx, Y + 11, tz, 2.45, 0.25, '#7d8782', { seg: 40 }); for (const y of [3, 6, 9]) St.cyl(tx, Y + y, tz, 2.34, 0.12, '#7d8782', { seg: 40 });
  w.C(tx, Y, tz, 4.1, 11.2, 4.1, 'metal', { visible: false }); K.cov(tx - 2.1, tz - 2.1, tx + 2.1, tz + 2.1, false);
  for (const s of [-0.25, 0.25]) St.bar([tx + 2.4, Y, tz + s], [tx + 2.4, Y + 11.6, tz + s], 0.05, '#8a8f8c'); for (let y = 0.4; y < 11.3; y += 0.35) St.bar([tx + 2.4, Y + y, tz - 0.25], [tx + 2.4, Y + y, tz + 0.25], 0.03, '#8a8f8c');
  K.sign('サージタンク', tx + 2.32, Y + 2.2, tz + 1.2, 0.5, 1.4, 0.36, { bg: '#f2f0e6', fg: '#1d2a3a' });
  K.rail([[98.2, Y, -76], [98.2, Y, -68.4]], { color: '#8a8f8c' }); K.rail([[98.2, Y, -61.6], [98.2, Y, -59.2]], { color: '#8a8f8c' }); K.rail([[98.2, Y, -56.8], [98.2, Y, -52.5]], { color: '#8a8f8c' });
  w.lootAt('crate', 101.81, Y, -57, 0.6); w.C(100.5, Y, -54.6, 2.0, 1.0, 1.2, 'wood'); K.cov(99.5, -55.2, 101.5, -54, true);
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
  for (const [z, s] of [[-102.8, -1], [-97.2, 1]]) { K.rail([[FX0, 0, z], [FX0 + 2.4, 0, z + s * 1.2]], { h: 2.2, rails: [2.2, 1.1, 0.15], step: 1.3, mesh: true, collide: false, color: '#8a8f8c' }); turned(w, FX0 + 1.2, 0, z + s * 0.6, -Math.atan2(s * 1.2, 2.4), 2.68, 2.2, 0.12, 'metal', { visible: false, noBullet: true }); }
  for (const [x, z, f] of [[FX0 - 0.03, -94.6, 'w'], [FX0 - 0.03, -110, 'w'], [38, FZ1 + 0.03, 's'], [58, FZ1 + 0.03, 's'], [48, FZ0 - 0.03, 'n'], [FX1 + 0.03, -105, 'e']]) K.sign('高電圧', x, 1.5, z, f, 0.9, 0.7, { style: 'danger', bg: '#f2f0e6', fg: '#1a1a1a', sub: '立入禁止　66,000V', off: 0.06 });
  K.sign('灰沢開閉所', FX0 - 0.03, 1.5, -104.4, 'w', 1.6, 0.45, { bg: '#f2f0e6', fg: '#1d2a3a', off: 0.06 });

  // main transformers on bunded plinths, a fire wall between them
  for (const [tx, no] of [[35, '1'], [47, '2']]) {
    const tz = -110.5;
    C.box(tx - 3, 0, tz - 2.6, tx + 3, 0.3, tz + 2.6, '#b5b2a6', 'b');
    mainTransformer(new At(K, tx, 0.3, tz, 0)); w.B(tx - 3, 0, tz - 2.6, tx + 3, 0.3, tz + 2.6, 'concrete', { visible: false }); for (const [a, b, c, d] of [[-3, -2.6, 3, -2.45], [-3, 2.45, 3, 2.6], [-3, -2.45, -2.85, 2.45], [2.85, -2.45, 3, 2.45]]) C.box(tx + a, 0.3, tz + b, tx + c, 0.42, tz + d, '#a9a698', 'b');      // kerb of the oil pit
    w.B(tx - 1.8, 0, tz - 2.0, tx + 1.8, 3.25, tz + 2.0, 'metal', { visible: false }); K.cov(tx - 1.8, tz - 2, tx + 1.8, tz + 2, false);
    K.sign(`${no}号主変圧器`, tx, 1.62, tz + 2.03, 's', 1.4, 0.4, { bg: '#f2f0e6', fg: '#1d2a3a', sub: '6.6/66kV　7,500kVA' });
    (w.dmHum ||= []).push({ x: tx, y: 2, z: tz, v: 1 });
    // leads up to the bus
    for (let i = -1; i <= 1; i++) St.tube([[tx + i * 1.0, 4.76, tz - 0.8], [tx + i * 1.0, 5.6, tz - 2.2], [tx + i * 1.6, 7.9, tz - 3.6]], 0.03, '#2a2a2a', 4);
  }
  w.B(40.7, 0, -114, 41.3, 5.2, -107, 'dm_conc', { color: WALL }); K.cov(40.7, -114, 41.3, -107, false);
  { const So = K.b('solid'); C.box(40.62, 5.2, -114.08, 41.38, 5.31, -106.92, '#aeab9d', 'b');      // fire wall: coping, lift joints, holes of the form ties, rain streaks, conduit with a lamp, extinguisher box
    for (const [x, s] of [[40.7, -1], [41.3, 1]]) {
      const e = [Math.min(x, x + s * 0.004), Math.max(x, x + s * 0.004)]; for (const y of [1.74, 3.5]) So.box(e[0], y - 0.009, -114, e[1], y + 0.009, -107, '#55534a'); for (const z of [-112.25, -110.5, -108.75]) So.box(e[0], 0, z - 0.006, e[1], 5.2, z + 0.006, '#605e54');
      for (let i = 0; i < 8; i++) for (const y of [0.42, 1.3, 2.18, 3.06, 3.94, 4.76]) So.cyl(s > 0 ? x : x - 0.003, y, -113.56 + i * 0.875, 0.021, 0.003, '#46443c', { axis: 'x', seg: 8 });
      K.stain(0, [x + s * 0.008, -114], [x + s * 0.008, -107], 5.2, 4.2, [s, 0], { k: 0.8 }); K.stain(2, [x + s * 0.009, -112.6], [x + s * 0.009, -109.4], 5.2, 3.2, [s, 0], { k: 0.6 });
      print(K, 'wFire', x, 3.72, -110.5, s * PI / 2, 2.7, { off: 0.024, col: '#d8d4c6' }); K.sign('防火壁', x, 2.6, -110.5, s > 0 ? 'e' : 'w', 1.1, 0.34, { bg: '#f2f0e6', fg: '#b02a1e', sub: '変圧器間　火気厳禁', off: 0.02 });
    }
    St.tube([[41.335, 0, -107.5], [41.335, 4.3, -107.5], [41.335, 4.55, -107.75], [41.335, 4.55, -110.4]], 0.02, '#8a8f8c', 7); for (const y of [0.8, 2.2, 3.6]) St.box(41.3, y - 0.02, -107.55, 41.36, y + 0.02, -107.45, '#7d837f'); St.box(41.3, 4.42, -110.68, 41.42, 4.68, -110.4, '#8b908b'); So.cyl(41.42, 4.55, -110.54, 0.075, 0.09, '#d9d8c8', { axis: 'x', seg: 12 });
    So.box(41.3, 0.85, -108.4, 41.52, 1.62, -107.9, '#a5281d'); So.box(41.52, 0.9, -108.35, 41.526, 1.57, -107.95, '#c23a2b'); St.box(41.526, 1.2, -107.99, 41.545, 1.28, -107.96, '#c9ccc8'); }
  // gantries: two portal frames (line side z −114.2, station side z −96.5)
  const gantry = (x0, x1, z, h) => {
    for (const x of [x0, x1]) { for (const s of [-1, 1]) St.bar([x + s * 0.9, 0, z], [x + s * 0.15, h, z], 0.14, GAL); for (let y = 1.2; y < h - 0.5; y += 1.6) { const a = 0.9 - (0.75 * y) / h, b = 0.9 - (0.75 * (y + 1.6)) / h; St.bar([x - a, y, z], [x + b, Math.min(h, y + 1.6), z], 0.06, GAL); } w.B(x - 0.95, 0, z - 0.15, x + 0.95, 3, z + 0.15, 'metal', { visible: false, noNav: true, noBullet: true }); for (const s of [-1, 1]) for (const [a, b] of [[0, 1.5], [1.5, 3]]) { const m = x + s * (0.9 - 0.75 * (a + b) / 2 / h); w.B(m - 0.1, a, z - 0.08, m + 0.1, b, z + 0.08, 'metal', { visible: false, noNav: true }); } }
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
  for (const [bx, no] of [[35, '61'], [47, '62']]) {
    const z = -102.8; switchBay(new At(K, bx, 0, z, 0), no); w.B(bx - 2, 0, z - 0.42, bx + 2, 2.2, z + 0.42, 'metal', { visible: false }); w.B(bx - 0.45, 0, z + 0.4, bx + 0.45, 1.8, z + 0.82, 'metal', { visible: false }); K.cov(bx - 2, z - 0.4, bx + 2, z + 0.4, false); for (const s of [-2.1, 2.1]) w.B(bx + s - 0.12, 0, z + 3.28, bx + s + 0.12, 2.5, z + 3.52, 'metal', { visible: false, noNav: true });
    for (let i = -1; i <= 1; i++) St.tube([[bx + i * 1.6, 4.72, z], [bx + i * 1.6, 7.5, z + 0.2]], 0.025, '#2a2a2a', 5); w.C(bx + 2.6, 0, z, 0.7, 1.5, 0.5, 'metal', { color: '#75807a' });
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
    door: { side: 'w', at: -97.6, w: 1.1, h: 2.1, color: '#9fb2c4' },
    loot: [
      { type: 'toolbox', x: 58.2, y: 0.85, z: -95.3, rot: PI }, { type: 'filing', x: 64.3, z: -95.2, rot: -PI / 2 }, { type: 'computer', x: 60.2, y: 0.85, z: -95.2, rot: PI },
      { type: 'crate', table: 'lk_cache', x: 63.8, z: -100.1 }, { type: 'jacket', x: 62.6, y: 0, z: -95.3, rot: PI }, { type: 'medcase', x: 58, z: -100.3 }, { type: 'weaponbox', x: 61.4, z: -100.3 },
    ],
    props: () => {
      K.finish1(rx0 + 0.15, rz0 + 0.15, rx1 - 0.15, rz1 - 0.15, 0, 3.1, { floor: 'epoxy', fcol: '#8f968c', uvs: 0.2 });
      w.C(59.2, 0, -95.15, 3.4, 0.85, 0.7, 'wood');
      for (let i = 0; i < 4; i++) { w.C(59.4 + i * 0.95, 0, -98, 0.9, 2.1, 0.6, 'metal', { color: '#56625b' }); K.glow(59.13 + i * 0.95, 1.61, -97.69, 59.17 + i * 0.95, 1.65, -97.68, i === 1 ? '#ffb020' : '#40ff70', 1.4); }
      K.sign('保護継電器盤', 60.8, 2.4, -97.68, 's', 2.2, 0.34, { bg: '#1d2a3a' });
    },
  });
  (w.rooms ||= []).push({ x0: rx0, z0: rz0, x1: rx1, z1: rz1, y0: 0, h: 3.1 });
  K.sign('継電器室', rx0 - 0.17, 2.45, -97.6, 'w', 1.0, 0.32, { bg: '#1d2a3a' });
  C.box(rx0 - 0.5, 3.35, rz0 - 0.5, rx1 + 0.5, 3.5, rz1 + 0.5, '#8d8f8a'); St.box(63, 3.5, -99.6, 64.4, 4.3, -98.4, '#8a8f8c');
  K.lamp(rx0 - 0.45, 2.75, -97.6, 0.12, '#ffe2b0', 0, [-1, 0]); K.cov(rx0, rz0, rx1, rz1, false);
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
