// ============================================================
// GREYZONE — 灰沢ダム: terrain (height field, ground meshes, water).
//  • The valley is one height field sampled on a 1 m grid (bilinear lookups: terrainH is called for
//    every character every frame and every 0.8 m along each bullet, so it has to be cheap).
//  • Two grids: V = what you see (hillsides, cut roads, terraces), P = what physics walks on.
//    They differ only where there is space *below* the surface: the dam body (galleries, shafts) and
//    the powerhouse basement. There P is low and boxes close the top (see dam.js header).
//  • Shaping = a natural V-valley (river, floor, side slopes, noise) + "stamps" that cut/fill pads,
//    roads (polylines with a height per point) and stair strips into it.
// North (−z) is downstream, the reservoir is south (+z). The dam axis runs along x at z 36…44.
// ============================================================
import * as THREE from 'three';
import { createNoise2D, mulberry32 } from '../noise.js';
import { clamp, lerp } from '../utils.js';

export const HALF = 130;
export const CREST = 36;          // dam crest road
export const LAKE = 31;           // reservoir surface (drawn down 3 m below normal high water at 34)
export const HWL = 34;            // normal high-water line (bare band on the shores below it)
export const TOE = 2;             // aprons at the foot of the dam
export const GAL_LO = 4, GAL_UP = 20;   // inspection galleries (floor levels)
export const RIVER_Y = -0.6, BASIN_Y = -0.5, BED = -1.6;
export const BASE = -4.5;         // powerhouse basement (turbine floor)
export const DAM = { x0: -70, x1: 70, z0: 36, z1: 44, toeZ: 10, faceTop: 33, run: 26 };
export const SPILL = { x0: -14, x1: 14, sill: 30, drop: 2.5 };   // spillway bays; chute lies `drop` below the face
export const BASIN = { x0: -14, z0: -16, x1: 14, z1: 10.5 };
export const PH = { x0: 24, z0: -78, x1: 56, z1: -52, h: 13 };   // powerhouse (ground floor y 0)
export const BRIDGE = { x0: -22, x1: 1, z0: -46.7, z1: -41.3, y: 0.9 };   // road bridge over the river (the deck is terrain so bots can cross)
export const EXT = 180;           // half-extent of the 1 m grids
const N = EXT * 2 + 1;

/** Height of the downstream face at z (valid for z ≤ 36). */
export const faceY = (z) => clamp((z - DAM.toeZ) * (DAM.faceTop / DAM.run), 0, DAM.faceTop);
/** z of the downstream face at height y. */
export const faceZ = (y) => (y >= DAM.faceTop ? DAM.z0 : DAM.toeZ + (y / DAM.faceTop) * DAM.run);

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const n1 = createNoise2D(9031), n2 = createNoise2D(517), n3 = createNoise2D(77);
const fbm = (x, z) => n1(x, z) * 0.55 + n1(x * 2.1 + 7, z * 2.1) * 0.28 + n1(x * 4.3, z * 4.3 + 3) * 0.17;

/** River centre line (x) at z — the thalweg of the valley. */
export function riverX(z) {
  if (z >= 0) return 0;
  return -8 * smooth(-z / 50) + 5 * Math.sin(z * 0.03) * smooth((-z - 20) / 40);
}

// ------------------------------------------------------------ layout: roads, pads, stairs (shared with the builders + the tactical map)
/** Roads: [x, z, y] centre-line points, w = half width of the flat strip, m = blend margin into the hillside. */
export const ROADS = {
  crestW: { w: 3.6, m: 7, pts: [[-70, 40, 36], [-96, 40, 36], [-128.4, 40, 36]] },      // ends in the mouth of the tunnel (TUNNEL)
  west: { w: 3.3, m: 7, pts: [[-110, 36, 36], [-117, 22, 35.2], [-120, 2, 31.5], [-120, -26, 26.3], [-118, -54, 21], [-115, -78, 16.4], [-110, -92, 14], [-98, -99, 12], [-80, -102, 8.4], [-62, -105, 4.6], [-46, -104, 1.6], [-38, -98, 0.4]] },
  valleyW: { w: 2.7, m: 4, pts: [[-38, -98, 0.4], [-34, -70, 0.3], [-31, -46, 0.9], [-29, -20, 1.0], [-27, 0, 1.8], [-26, 8, 2]] },
  north: { w: 3, m: 5, pts: [[-46, -104, 1.6], [-42, -118, 0.8], [-40, -150, 0.4], [-36, -178, 0.2]] },
  bridgeW: { w: 2.7, m: 3, pts: [[-31, -44, 0.9], [-21, -44, 0.9]] },
  bridgeE: { w: 2.7, m: 3, pts: [[0, -44, 0.9], [16, -46, 0.3]] },
  valleyE: { w: 2.7, m: 4, pts: [[16, -46, 0.3], [19, -30, 0.6], [22, -8, 1.4], [24, 6, 2]] },
  yardE: { w: 2.7, m: 4, pts: [[16, -46, 0.3], [14, -64, 0], [15, -84, 0], [19, -100, 0]] },
  east: { w: 3.2, m: 7, pts: [[70, 40, 36], [84, 40, 36], [98, 30, 36.2], [106, 10, 36.6], [109, -20, 36.6], [108, -46, 36.2], [108, -64, 36], [110, -84, 36.4], [118, -102, 37], [133, -110, 37.5], [176, -114, 38]] },
  lakeE: { w: 1.8, m: 4, pts: [[86, 46, 36], [82, 58, 34.8], [79, 80, 33.8], [79, 104, 33.4], [80, 122, 33.2], [82, 150, 33.2], [84, 178, 33.5]] },   // the old prefectural road: below high water, bared by the drawdown
  lakeW: { w: 1.8, m: 4, pts: [[-92, 60, 36], [-88, 67.5, 34], [-85.6, 74, 32.2], [-82, 84, 32.2], [-80, 104, 32.6], [-82, 120, 32.8], [-84, 134, 33]] },
  housing: { w: 2.2, m: 4, pts: [[-110, -92, 14], [-105, -84.5, 14], [-92, -82.2, 14]] },
};
/** Stair strips: walked as ramps (exempt from the slope limit, forced open in the nav grid); drawn as steps. */
export const STAIRS = [
  { name: '鉄管路の階段', w: 1.0, pts: [[58, -58, 0], [98, -58, 36]] },
  { name: '神社の石段', w: 1.6, pts: [[-101, -101, 12.2], [-94, -110, 20]] },
  { name: '宿舎下の階段', w: 1.2, pts: [[-63, -34, 14], [-51, -16, 1.2]] },
];
/** Flat pads: [x0, z0, x1, z1, y, margin]. */
export const PADS = {
  admin: [-122, 14, -70, 62, 36, 9],
  plazaE: [70, 28, 92, 52, 36, 8],
  valve: [98, -76, 116, -52, 36, 7],
  housing: [-108, -84, -62, -30, 14, 6],
  shrine: [-101, -125, -83, -107, 20, 5],
  power: [2, -86, 58, -46, 0, 7],
  switchyard: [22, -122, 74, -88, 0, 8],
  yardW: [-52, -72, -24, -14, 0.6, 6],
  toeW: [-36, -4, -15.2, 8, 2, 5],
  toeE: [15.2, -4, 36, 8, 2, 5],
  portalW: [-22.5, 10.5, -17.5, 13.5, 4, 2.5],
  portalE: [17.5, 10.5, 22.5, 13.5, 4, 2.5],
  boat: [-90, 76, -73, 92, 32.2, 4],
  ruinA: [70.6, 81.6, 76.4, 86.4, 33.9, 3], ruinB: [69.6, 105.4, 76.4, 110.6, 33.3, 3], ruinC: [72.2, 58.6, 76.8, 62.4, 35.7, 3],   // floors of the drowned village
};

/** East mouth of the prefectural road tunnel (dam-tunnel.js): x = its face, w = half width between the wing walls, top = coping, len = depth of the lining. */
export const TUNNEL = { x: -131.5, z: 40, w: 6.05, top: 47.4, len: 11 };

/** Aggregate heaps of the materials yard: [x, z, radius, height] — part of the ground (angle of repose ≈ 34°). */
export const HEAPS = [[-46, -29.6, 4.2, 2.5], [-39.2, -25.4, 3.3, 1.9], [-47.4, -21.6, 3.1, 1.8], [-42.6, -21, 2.6, 1.3], [-33, -36, 2.4, 1.2]];

/** Ground floors: the ground is cut 4 cm below them, whatever the roads next door do. [x0, z0, x1, z1, floor level] */
export const FLOORS = [[-104.3, 17.7, -83.7, 30.3, 36], [-118.2, 46.4, -105.8, 55.2, 36], [83.6, 29.6, 90.4, 34.4, 36], [98.2, -70.4, 104.3, -59.6, 36], [-104.3, -79.6, -76.3, -68.7, 14], [-104.3, -63.6, -76.3, -52.7, 14], [-100.3, -46.3, -75.7, -36.3, 14], [-50.3, -60.3, -42.7, -56.1, 0.6], [-88.3, 77.7, -79.7, 86.3, 32.2]];

function segInfo(pts, x, z) {   // nearest point on a polyline → { d, y }
  let bd = Infinity, by = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1);
    const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
    if (d < bd) { bd = d; by = lerp(a[2], b[2], t); }
  }
  return { d: bd, y: by };
}
const bbox = (pts, pad) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } return [x0 - pad, z0 - pad, x1 + pad, z1 + pad]; };
for (const r of Object.values(ROADS)) r.bb = bbox(r.pts, r.w + r.m + 1);
for (const s of STAIRS) s.bb = bbox(s.pts, s.w + 4);

/** Distance to the nearest road centre line (minus its half width): < 0 on the carriageway. */
export function roadDist(x, z) {
  let best = 1e9;
  for (const r of Object.values(ROADS)) {
    if (x < r.bb[0] || x > r.bb[2] || z < r.bb[1] || z > r.bb[3]) continue;
    const d = segInfo(r.pts, x, z).d - r.w; if (d < best) best = d;
  }
  return best;
}
/** On a stair strip (with a little side tolerance)? */
export function onStairs(x, z, pad = 0.35) {
  for (const s of STAIRS) {
    if (x < s.bb[0] || x > s.bb[2] || z < s.bb[1] || z > s.bb[3]) continue;
    if (segInfo(s.pts, x, z).d < s.w + pad) return true;
  }
  return false;
}

// ------------------------------------------------------------ natural valley
function natural(x, z) {
  const xr = riverX(z), dx = x - xr;
  const dn = smooth((10 - z) / 50);                       // 0 at the dam → 1 downstream
  const up = smooth((z - 44) / 60);                       // 0 at the dam → 1 up the reservoir
  const wf = dx > 0 ? 26 + 40 * dn + 10 * up : 26 + 28 * dn + 10 * up;   // half width of the valley floor
  const d = Math.abs(dx) - wf;
  let h = z > 44 ? 6 : 1.2 * smooth((z + 20) / 30);        // floor: reservoir silt / river terrace
  if (d > 0) {
    const side = 62 * (1 - Math.exp(-d * 0.9 / 62)) + Math.max(0, d - 70) * 0.45;
    const k = Math.min(1, side / 40);
    h += side + fbm(x * 0.012, z * 0.012) * 9 * k + n2(x * 0.045, z * 0.045) * 2.2 * k
      - Math.abs(n3(x * 0.02 + 40, z * 0.011)) * 5 * k;    // gullies
    h += n2(x * 0.16 + 9, z * 0.16) * 0.35 * Math.min(1, side / 4);
  } else h += n2(x * 0.09, z * 0.09) * 0.18;
  if (z < -12) {                                          // river channel
    const dr = Math.abs(dx);
    h -= 2.3 * (1 - smooth((dr - 4.5) / 4.5)) * smooth((-12 - z) / 6);
  }
  return h;
}

/** West of the office yard the hill is cut back in two benches, the road runs through the lower one into the tunnel. h = height so far, nat = untouched slope. */
function westCut(x, z, h, nat) {
  const d = -122 - x, k = smooth((z - 8) / 8) * smooth((70 - z) / 8); if (d <= 0 || k <= 0) return h;
  if (x >= -132 && Math.abs(z - TUNNEL.z) < TUNNEL.w + 0.9) return CREST;
  const cut = CREST + (d < 7.3 ? d * 1.5 : d < 12.6 ? 11 + (d - 7.3) * 0.05 : 11.27 + (d - 12.6) * 1.12) + (d > 1 ? n2(x * 0.21, z * 0.21) * 0.3 : 0);
  return lerp(h, Math.min(nat, cut), k);
}

const ST = { rd: 0, nat: 0 };   // by-products of the last stamped() call: distance to the road edge, natural height
function stamped(x, z) {
  let h = natural(x, z); ST.nat = h; ST.rd = 99;
  for (const p of Object.values(PADS)) {
    const [x0, z0, x1, z1, y, m] = p;
    if (x < x0 - m || x > x1 + m || z < z0 - m || z > z1 + m) continue;
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
    h = lerp(h, y, 1 - smooth(d / m));
  }
  if (x > -52 && x < -28 && z > -41 && z < -17) for (const [hx, hz, r, hh] of HEAPS) { const d = Math.hypot(x - hx, z - hz) / r; if (d < 1) h += hh * Math.pow(1 - d, 0.92) * (1 - 0.18 * Math.exp(-d * d * 30)) + (d < 0.95 ? n2(x * 0.9, z * 0.9) * 0.08 : 0); }
  // penstock corridor: one plane from the powerhouse wall up to the valve-house terrace
  if (x > 52 && x < 104 && z > -76 && z < -50) {
    const d = Math.max(-72 - z, 0, z + 55), y = clamp((x - 58) / 40, 0, 1) * 36;
    h = lerp(h, y, 1 - smooth(d / 5));
  }
  for (const r of Object.values(ROADS)) {
    if (x < r.bb[0] || x > r.bb[2] || z < r.bb[1] || z > r.bb[3]) continue;
    const s = segInfo(r.pts, x, z), d = s.d - r.w; if (d < ST.rd) ST.rd = d;
    if (d < r.m) h = lerp(h, s.y, 1 - smooth(d / r.m));
  }
  for (const st of STAIRS) {
    if (x < st.bb[0] || x > st.bb[2] || z < st.bb[1] || z > st.bb[3]) continue;
    const s = segInfo(st.pts, x, z), d = s.d - st.w;
    if (d < 2.5) h = lerp(h, s.y, 1 - smooth(d / 2.5));
  }
  // between the housing terrace and the road below it only a sliver of the hill was left, sharp as a pyramid: worn down to a wooded bank
  if (x > -108 && x < -72 && z > -97.5 && z < -83) { const b = lerp(12.3 - (x + 98) * 0.2, 14, smooth((z + 97) / 11)); if (h > b) h = lerp(h, b + (h - b) * 0.2, smooth((x + 107) / 4) * smooth((-72 - x) / 7) * smooth((z + 97.5) / 2.5) * smooth((-83 - z) / 2)); }
  if (x < -122 && z > 8 && z < 70) h = westCut(x, z, h, ST.nat);
  for (const f of FLOORS) if (x > f[0] && x < f[2] && z > f[1] && z < f[3]) h = Math.min(h, f[4] - 0.04);
  // hard-edged structures
  if (x >= DAM.x0 - 2 && x <= DAM.x1 + 2 && z >= DAM.z0 && z <= DAM.z1) h = CREST;
  if (x >= BASIN.x0 && x <= BASIN.x1 && z >= BASIN.z0 && z <= BASIN.z1) h = BED;
  if (x >= BRIDGE.x0 && x <= BRIDGE.x1 && z >= BRIDGE.z0 && z <= BRIDGE.z1) h = BRIDGE.y;
  if (x >= BASIN.x0 - 1.2 && x <= BASIN.x1 + 1.2 && z >= BASIN.z0 - 1.6 && z < BASIN.z0) h = 0.6;   // end sill of the stilling basin (a weir you can cross)
  return h;
}

// ------------------------------------------------------------ grids
let V = null, P = null, RD = null, CUT = null;
/** Canopy cover 0…1 (dam-village.js plantTrees) on the same 1 m grid. */
export const canopy = { g: null };
/** Inside the dam body (below the downstream face, where the concrete stands proud of the valley)? */
export const inDamBody = (x, z) => z > DAM.toeZ && z < DAM.z0 && x > DAM.x0 && x < DAM.x1 && V[gi(x, z)] < faceY(z) - 0.2;
const gi = (x, z) => (Math.round(clamp(z, -EXT, EXT)) + EXT) * N + Math.round(clamp(x, -EXT, EXT)) + EXT;

export function ensureGrids() {
  if (V) return;
  V = new Float32Array(N * N); P = new Float32Array(N * N); RD = new Float32Array(N * N); CUT = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; V[k] = stamped(i - EXT, j - EXT); RD[k] = ST.rd; CUT[k] = V[k] - ST.nat; }
  P.set(V);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i - EXT, z = j - EXT, k = j * N + i;
    if (z > DAM.toeZ && z < DAM.z0 && x > DAM.x0 && x < DAM.x1 && V[k] < faceY(z) - 0.2) P[k] = Math.min(V[k], 0);   // dam body: galleries / shafts
    if (z >= DAM.toeZ && z < DAM.z0 && x >= SPILL.x0 && x <= SPILL.x1) P[k] = Math.min(P[k], BED - 0.4);              // the chute's own boxes are its floor
    if (x < TUNNEL.x && x > TUNNEL.x - TUNNEL.len && Math.abs(z - TUNNEL.z) < 3.5) P[k] = CREST;                    // shots fly into the tunnel
    if (x > PH.x0 && x < PH.x1 && z > PH.z0 && z < PH.z1) P[k] = BASE;                                             // powerhouse basement
  }
}
const sample = (G, x, z) => {
  const fx = clamp(x + EXT, 0, N - 1.001), fz = clamp(z + EXT, 0, N - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i;
  return (G[k] * (1 - u) + G[k + 1] * u) * (1 - v) + (G[k + N] * (1 - u) + G[k + N + 1] * u) * v;
};
/** Physics ground (registered with terrain.js). */
export function damHeight(x, z) { if (!P) ensureGrids(); return sample(P, x, z); }
damHeight.maxH = 150;
/** Visible ground far outside the 1 m grids (backdrop mountains): the 8 m lattice of the far mesh, ±528 m. */
const FN = 133, FO = 528; let FG = null;
const farGrid = () => { if (!FG) { ensureGrids(); FG = new Float32Array(FN * FN); for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) { const x = i * 8 - FO, z = j * 8 - FO; FG[j * FN + i] = Math.abs(x) <= EXT - 4 && Math.abs(z) <= EXT - 4 ? sample(V, x, z) : spurs(x, z, stamped(x, z)); } } return FG; };
/** Two wooded spurs, one from each shore, that overlap seen from the dam. */
function spurs(x, z, h) {
  if (z < 190) return h; const q = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, n = Math.sin(x * 0.043 + z * 0.021) * 0.5 + Math.sin(x * 0.017 - z * 0.05 + 1.7) * 0.5, f = (top, dz, w) => top * Math.max(0, 1 - (dz / w) ** 2);
  const a = LAKE - 6 + f(78 * q((66 + n * 16 - x) / 190), z - 285 - x * 0.22 + n * 8, 76), b = LAKE - 6 + f(104 * q((x + 74 + n * 18) / 210), z - 388 + x * 0.18 + n * 9, 92); return Math.max(h, a, b);
}
export function farY(x, z) {
  if (Math.abs(x) <= 136 && Math.abs(z) <= 136) return sample(V, x, z);
  const G = farGrid(), fx = clamp((x + FO) / 8, 0, FN - 1.001), fz = clamp((z + FO) / 8, 0, FN - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * FN + i; return (G[k] * (1 - u) + G[k + 1] * u) * (1 - v) + (G[k + FN] * (1 - u) + G[k + FN + 1] * u) * v;
}
/** Visible ground. */
export function groundY(x, z) { return sample(V, x, z); }
/** Road-edge distance and canopy cover from the grids (fast, 1 m resolution). */
export const roadDistG = (x, z) => RD[gi(x, z)], cutG = (x, z) => CUT[gi(x, z)], canopyG = (x, z) => (canopy.g && Math.abs(x) < EXT && Math.abs(z) < EXT ? canopy.g[gi(x, z)] : 0);
/** Spread the crowns of the planted trees over the grid. */
export function buildCanopy(trees) {
  const g = canopy.g = new Float32Array(N * N);
  for (const t of trees) { const r = 3.4, i0 = Math.max(0, Math.ceil(t.x - r + EXT)), i1 = Math.min(N - 1, Math.floor(t.x + r + EXT)), j0 = Math.max(0, Math.ceil(t.z - r + EXT)), j1 = Math.min(N - 1, Math.floor(t.z + r + EXT)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(i - EXT - t.x, j - EXT - t.z) / r; if (d < 1) g[j * N + i] += (1 - d * d) * 0.42; } }
  for (let k = 0; k < g.length; k++) g[k] = Math.min(1, g[k]);
}
/** Slope (rise per metre) and uphill direction of the physics ground. */
export function slopeAt(x, z, out) {
  const e = 0.6, hx = (sample(P, x + e, z) - sample(P, x - e, z)) / (2 * e), hz = (sample(P, x, z + e) - sample(P, x, z - e)) / (2 * e);
  out.x = hx; out.z = hz; out.s = Math.hypot(hx, hz);
  return out;
}
/** Deep reservoir water (no wading). */
export const inLake = (x, z) => z > DAM.z1 && sample(P, x, z) < LAKE - 1.15;
/** Level the ground nav evaluates a cell at; null = never walkable. */
export function navLevel(x, z) {
  if (x > PH.x0 && x < PH.x1 && z > PH.z0 && z < PH.z1) return 0;
  return sample(P, x, z);
}

// ------------------------------------------------------------ meshes
const INNER = 136, CHUNK = 34;   // 1 m cells inside ±136 (8 × 8 chunks; every second vertex only from a distance and for shadows), 8 m cells outside
const cA = new THREE.Color();

/** What covers the mountains outside the zone: bare = slide or rock face, cut = felled block, leaf = broadleaved wood (0..1 each). */
export function wild(x, z) {
  const r = Math.max(Math.abs(x), Math.abs(z)), on = smooth((r - 150) / 14), a = n2(x * 0.0078 + 5, z * 0.0078), b = n3(x * 0.021, z * 0.021 + 8), c = n1(x * 0.0115 + 40, z * 0.0115), w = n2(x * 0.045, z * 0.045 + 3);
  // slides follow the fall line: a head that is wider than the track below it
  const bare = Math.max(smooth((b * 0.75 + w * 0.3 + a * 0.35 - 0.62) / 0.12), 0) * (x < -120 ? smooth((Math.abs(z - 42) - 60) / 30) : 1), gx = Math.floor((x * 0.93 + z * 0.37) / 74), gz = Math.floor((z * 0.93 - x * 0.37) / 96), h = Math.sin(gx * 127.1 + gz * 311.7) * 43758.5453, cut = h - Math.floor(h) > 0.9 ? 1 : 0;
  return { bare: bare * on, cut: cut * on * (1 - bare), leaf: smooth((c * 0.8 + w * 0.28 + 0.12) / 0.5) * on };
}

const g1 = createNoise2D(61), g2 = createNoise2D(62), g3 = createNoise2D(63);
/** Where growth closes up and where the soil shows, 0…1 (dam-under.js plants by it, the ground takes its tone from it). */
export const thick = (x, z) => clamp(0.5 + g1(x * 0.043 + 20, z * 0.043) * 0.75 + g2(x * 0.16, z * 0.16 + 60) * 0.45 + g3(x * 0.5, z * 0.5) * 0.22, 0, 1);
/** Layer weights of the ground at (x, z): A = litter, grass, gravel, cobble; B = moss, shore, rock, wet; S = sprayed mortar on cuts, block masonry on fills (dam-ground.js) + tint. */
function shade(x, z, h, slope, far, A, B, S, col) {
  const a = n2(x * 0.05, z * 0.05) * 0.5 + 0.5, b = n1(x * 0.21, z * 0.21) * 0.5 + 0.5, c = n3(x * 0.017, z * 0.017) * 0.5 + 0.5;
  const rd = far ? roadDist(x, z) : roadDistG(x, z), cut = far ? 0 : cutG(x, z), cv = far ? 0.9 : canopyG(x, z), dr = Math.abs(x - riverX(z));
  let litter = smooth(cv * 1.7 - 0.25 + (b - 0.5) * 0.3), gravel = 0, cobble = 0, shore = 0, moss = 0, wet = 0;
  let rock = smooth((slope - 1.0 + (b - 0.5) * 0.4 - litter * 0.25) / 0.35);
  // open ground: grass, thinner on cut slopes; bare soil shows on steep cuts
  let grass = (1 - litter) * clamp(1.05 - smooth((slope - 0.55) / 0.5) * 0.65 - smooth((-cut - 2) / 4) * 0.25 + (a - 0.5) * 0.5, 0, 1);
  // valley floor: gravel yards, river bars
  if (z < 12 && h < 3.2) { gravel = Math.max(gravel, smooth((2.6 - h) / 1.6) * (0.35 + b * 0.55)); }
  if (z < -12 && dr < 15) { cobble = 1 - smooth((dr - 7.5 + (b - 0.5) * 5) / 4); wet = 1 - smooth((h + 0.45) / 0.5); }
  if (z < 12 && z > -20 && dr < 20) moss = 0.6;
  // reservoir: the bare band between the water line and the high-water mark, silt below
  if (z > 40 && h < HWL + 0.8) {
    const k = 1 - smooth((h - HWL + 0.3 + (b - 0.5) * 0.8) / 0.7); shore = k; litter *= 1 - k; grass *= 1 - k; rock = Math.max(rock * (1 - k * 0.3), k * smooth((slope - 0.7) / 0.5) * 0.9); wet = Math.max(wet, 1 - smooth((h - LAKE - 0.05) / 0.4));
  }
  for (const key of ['admin', 'plazaE', 'valve', 'housing', 'boat', 'power', 'switchyard', 'yardW', 'toeW', 'toeE']) { const p = PADS[key]; const e = Math.min(x - p[0], p[2] - x, z - p[1], p[3] - z) + (far ? 0 : (a - 0.5) * 3.2 + n2(x * 0.7, z * 0.7) * 0.5 - 0.4); if (e > -0.5) gravel = Math.max(gravel, (key === 'housing' ? 0.25 : 0.8) * smooth((e + 0.5) / 2) + (b - 0.5) * 0.4); }
  if (rd < 1.6) gravel = Math.max(gravel, (1 - smooth(rd / 1.4)) * 0.85);          // road shoulders
  moss = Math.max(moss, litter * smooth((a - 0.5) * 3) * 0.75, onStairs(x, z, 2) ? 0.55 : 0, far ? 0 : smooth((-cut - 3) / 5) * 0.35);
  if (dr < 26 && z < 0) moss = Math.max(moss, 0.35 * a);
  moss *= (1 - gravel * 0.8) * (1 - shore);
  gravel = clamp(gravel, 0, 1) * (1 - cobble); grass *= 1 - gravel * 0.55;
  // slopes made by people: cuts are sprayed with mortar, the edge of a fill is a wall of blocks
  const made = far || (z > 44 && h < HWL + 1) || dr < 9 ? 0 : smooth((slope - 0.82) / 0.3); S[0] = made * smooth((-cut - 0.35) / 0.7); S[1] = made * smooth((cut - 0.3) / 0.6); { const m = Math.max(S[0], S[1]); rock *= 1 - m; litter *= 1 - m * 0.9; grass *= 1 - m; moss *= 1 - m * 0.55; }
  if (far) { const Z = wild(x, z); if (Z.bare > 0) { litter *= 1 - Z.bare; grass = Math.max(grass * (1 - Z.bare), Z.bare * 0.22 * b); moss *= 1 - Z.bare; rock = Math.max(rock, Z.bare * smooth((slope - 0.42 + (b - 0.5) * 0.5) / 0.3)); gravel = Math.max(gravel, Z.bare * 0.35 * (1 - b)); } if (Z.cut > 0) { litter *= 1 - 0.75 * Z.cut; grass = Math.max(grass, 0.6 * Z.cut); } }
  { let yard = 0; for (const key of ['admin', 'plazaE', 'valve', 'boat', 'power', 'switchyard', 'yardW', 'toeW', 'toeE']) { const p = PADS[key]; if (x > p[0] && x < p[2] && z > p[1] && z < p[3]) yard = 1; } const t = far ? 0.62 : thick(x, z), v = smooth((t - 0.4) / 0.2); S[2] = (yard ? smooth((t - 0.62) / 0.2) * 0.35 : lerp(0.12, 1, v)) * (1 - smooth((cv - 0.35) / 0.4)) * smooth((rd + 0.1) / 0.5) * (1 - smooth((slope - 1.1) / 0.4)) * (1 - shore * 0.9) * (1 - cobble) * (far ? 0.7 : 1); S[3] = clamp(n2(x * 0.03 + 40, z * 0.03) * 0.5 + 0.5, 0, 1); }      // how much grass stands here, how dry it is
  A[0] = litter; A[1] = grass; A[2] = gravel; A[3] = cobble; B[0] = moss; B[1] = shore; B[2] = rock; B[3] = wet;
  const k = (0.88 + b * 0.24) * (1 - 0.42 * litter); col.setRGB(k * (0.98 + c * 0.06), k, k * (1.03 - c * 0.08));   // little sky light gets under a closed canopy
}

function gridMesh(x0, z0, n, step, hf, mat, { far = false, skip = null, lod = false } = {}) {
  const nv = (n + 1) * (n + 1), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Uint8Array(nv * 3), wa = new Uint8Array(nv * 4), wb = new Uint8Array(nv * 4), ws = new Uint8Array(nv * 4), A = [0, 0, 0, 0], B = [0, 0, 0, 0], S = [0, 0, 0, 0];
  const m = n + 3, H = new Float32Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) H[j * m + i] = hf(x0 + (i - 1) * step, z0 + (j - 1) * step);
  let k = 0;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) {
    const x = x0 + i * step, z = z0 + j * step, q = (j + 1) * m + i + 1, h = H[q], sx = (H[q + 1] - H[q - 1]) / (2 * step), sz = (H[q + m] - H[q - m]) / (2 * step), l = Math.hypot(sx, 1, sz);
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z; nor[k * 3] = -sx / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = -sz / l;
    shade(x, z, h, Math.hypot(sx, sz), far, A, B, S, cA);
    if (!far) { const e = Math.max(Math.abs(H[q + 1] - h), Math.abs(h - H[q - 1]), Math.abs(H[q + m] - h), Math.abs(h - H[q - m])) / step, t = smooth((e - 1.25) / 0.7), v = smooth((e - 0.65) / 0.5), cut = cutG(x, z); if (v > 0) { const a0 = v * smooth((-cut - 0.35) / 0.7), a1 = v * smooth((cut - 0.3) / 0.6); S[0] = Math.max(S[0], a0); S[1] = Math.max(S[1], a1); const m = Math.max(a0, a1, t); B[2] = Math.max(B[2], t * (1 - Math.max(S[0], S[1]))); A[0] *= 1 - m; A[1] *= 1 - m * 0.85; A[2] *= 1 - m * 0.8; B[0] *= 1 - m * 0.5; } }
    col[k * 3] = clamp(cA.r, 0, 1.25) * 204; col[k * 3 + 1] = clamp(cA.g, 0, 1.25) * 204; col[k * 3 + 2] = clamp(cA.b, 0, 1.25) * 204;
    for (let q = 0; q < 4; q++) { wa[k * 4 + q] = clamp(A[q], 0, 1) * 255; wb[k * 4 + q] = clamp(B[q], 0, 1) * 255; ws[k * 4 + q] = clamp(S[q], 0, 1) * 255; }
  }
  const idx = [], cells = (s) => { for (let j = 0; j < n; j += s) for (let i = 0; i < n; i += s) {
    if (skip && skip(x0 + (i + s / 2) * step, z0 + (j + s / 2) * step)) continue;
    const a = j * (n + 1) + i, b = a + s, d = a + s * (n + 1), e = d + s;
    if (((i + j) / s) & 1) idx.push(a, d, b, b, d, e); else idx.push(a, d, e, a, e, b);
  } };
  cells(1); const fine = idx.length; if (lod) cells(2); const coarse = idx.length - fine;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.setAttribute('aA', new THREE.BufferAttribute(wa, 4, true)); g.setAttribute('aB', new THREE.BufferAttribute(wb, 4, true)); g.setAttribute('aS', new THREE.BufferAttribute(ws, 4, true));
  g.setIndex(idx); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.castShadow = lod;
  if (lod) {
    const c = g.boundingSphere.center, r = g.boundingSphere.radius; g.setDrawRange(0, fine);
    mesh.onBeforeRender = (ren, sc, cam) => { const near = cam.position.distanceTo(c) - r < 42 * Math.max(1, 0.72 / Math.tan((cam.fov || 72) * Math.PI / 360)); g.setDrawRange(near ? 0 : fine, near ? fine : coarse); };
    mesh.onBeforeShadow = () => g.setDrawRange(fine, coarse); mesh.onAfterShadow = () => g.setDrawRange(0, fine);
  }
  return mesh;
}

/** Ground meshes: 8 × 8 chunks of 1 m cells inside, one coarse apron outside (mountains, far shore). */
export function buildGround(w, K) {
  ensureGrids();
  // chunk borders lie on the 2 m lattice (both levels of detail meet without cracks); the outer edge on the 8 m lattice of the apron
  const edge = (x, z) => {
    if (Math.abs(x) >= INNER) { const z0 = Math.floor(z / 8) * 8; return lerp(groundY(x, z0), groundY(x, z0 + 8), (z - z0) / 8); }
    if (Math.abs(z) >= INNER) { const x0 = Math.floor(x / 8) * 8; return lerp(groundY(x0, z), groundY(x0 + 8, z), (x - x0) / 8); }
    if ((x + INNER) % CHUNK === 0 && (z & 1)) return (groundY(x, z - 1) + groundY(x, z + 1)) / 2;
    if ((z + INNER) % CHUNK === 0 && (x & 1)) return (groundY(x - 1, z) + groundY(x + 1, z)) / 2;
    return groundY(x, z);
  };
  // cells hidden by the dam body / spillway / powerhouse are left out
  const skip = (x, z) => (x > -134 && x < -132 && Math.abs(z - TUNNEL.z) < 4) || (z > DAM.toeZ + 1 && z < DAM.z1 && x > DAM.x0 && x < DAM.x1 && groundY(x, z) < faceY(Math.min(z, DAM.z0)) - 0.6) || (x > DAM.x0 && x < DAM.x1 && z > DAM.z0 && z < DAM.z1)
    || (x > BASIN.x0 && x < BASIN.x1 && z > BASIN.z0 && z < BASIN.z1 + 1)
    || (x > PH.x0 && x < PH.x1 && z > PH.z0 && z < PH.z1) || (x > BRIDGE.x0 - 1 && x < BRIDGE.x1 + 1 && z > BRIDGE.z0 - 1 && z < BRIDGE.z1 + 1);
  for (let cz = -INNER; cz < INNER; cz += CHUNK) for (let cx = -INNER; cx < INNER; cx += CHUNK) w.objects.add(gridMesh(cx, cz, CHUNK, 1, edge, K.M.ground, { skip, lod: true }));
  const FAR = 520, fs = 8;
  const G = farGrid(), farH = (x, z) => G[((z + FO) / 8) * FN + (x + FO) / 8];
  w.objects.add(gridMesh(-FAR, -FAR, (FAR * 2) / fs, fs, farH, K.M.ground, { far: true, skip: (x, z) => Math.abs(x) < INNER && Math.abs(z) < INNER }));
}

export { mulberry32 };
