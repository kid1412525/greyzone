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
  crestW: { w: 3.6, m: 7, pts: [[-70, 40, 36], [-96, 40, 36], [-132, 40, 36], [-176, 42, 37]] },
  west: { w: 3.3, m: 7, pts: [[-110, 36, 36], [-117, 22, 35.2], [-120, 2, 31.5], [-120, -26, 26.3], [-118, -54, 21], [-115, -78, 16.4], [-110, -92, 14], [-98, -99, 12], [-80, -102, 8.4], [-62, -105, 4.6], [-46, -104, 1.6], [-38, -98, 0.4]] },
  valleyW: { w: 2.7, m: 4, pts: [[-38, -98, 0.4], [-34, -70, 0.3], [-31, -46, 0.9], [-29, -20, 1.0], [-27, 0, 1.8], [-26, 8, 2]] },
  north: { w: 3, m: 5, pts: [[-46, -104, 1.6], [-42, -118, 0.8], [-40, -150, 0.4], [-36, -178, 0.2]] },
  bridgeW: { w: 2.7, m: 3, pts: [[-31, -44, 0.9], [-21, -44, 0.9]] },
  bridgeE: { w: 2.7, m: 3, pts: [[0, -44, 0.9], [16, -46, 0.3]] },
  valleyE: { w: 2.7, m: 4, pts: [[16, -46, 0.3], [19, -30, 0.6], [22, -8, 1.4], [24, 6, 2]] },
  yardE: { w: 2.7, m: 4, pts: [[16, -46, 0.3], [14, -64, 0], [15, -84, 0], [19, -100, 0]] },
  east: { w: 3.2, m: 7, pts: [[70, 40, 36], [84, 40, 36], [98, 30, 36.2], [106, 10, 36.6], [109, -20, 36.6], [108, -46, 36.2], [108, -64, 36], [110, -84, 36.4], [118, -102, 37], [133, -110, 37.5], [176, -114, 38]] },
  lakeE: { w: 1.8, m: 4, pts: [[86, 46, 36], [82, 58, 34.8], [79, 80, 33.8], [79, 104, 33.4], [80, 122, 33.2], [82, 150, 33.2], [84, 178, 33.5]] },   // the old prefectural road: below high water, bared by the drawdown
  lakeW: { w: 1.8, m: 4, pts: [[-92, 60, 36], [-86, 70, 34], [-82, 84, 32.4], [-80, 104, 32.6], [-82, 120, 32.8], [-84, 134, 33]] },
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
};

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

function stamped(x, z) {
  let h = natural(x, z);
  for (const p of Object.values(PADS)) {
    const [x0, z0, x1, z1, y, m] = p;
    if (x < x0 - m || x > x1 + m || z < z0 - m || z > z1 + m) continue;
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
    h = lerp(h, y, 1 - smooth(d / m));
  }
  // penstock corridor: one plane from the powerhouse wall up to the valve-house terrace
  if (x > 52 && x < 104 && z > -76 && z < -50) {
    const d = Math.max(-72 - z, 0, z + 55), y = clamp((x - 58) / 40, 0, 1) * 36;
    h = lerp(h, y, 1 - smooth(d / 5));
  }
  for (const r of Object.values(ROADS)) {
    if (x < r.bb[0] || x > r.bb[2] || z < r.bb[1] || z > r.bb[3]) continue;
    const s = segInfo(r.pts, x, z), d = s.d - r.w;
    if (d < r.m) h = lerp(h, s.y, 1 - smooth(d / r.m));
  }
  for (const st of STAIRS) {
    if (x < st.bb[0] || x > st.bb[2] || z < st.bb[1] || z > st.bb[3]) continue;
    const s = segInfo(st.pts, x, z), d = s.d - st.w;
    if (d < 2.5) h = lerp(h, s.y, 1 - smooth(d / 2.5));
  }
  // hard-edged structures
  if (x >= DAM.x0 - 2 && x <= DAM.x1 + 2 && z >= DAM.z0 && z <= DAM.z1) h = CREST;
  if (x >= BASIN.x0 && x <= BASIN.x1 && z >= BASIN.z0 && z <= BASIN.z1) h = BED;
  if (x >= BRIDGE.x0 && x <= BRIDGE.x1 && z >= BRIDGE.z0 && z <= BRIDGE.z1) h = BRIDGE.y;
  if (x >= BASIN.x0 - 1.2 && x <= BASIN.x1 + 1.2 && z >= BASIN.z0 - 1.6 && z < BASIN.z0) h = 0.6;   // end sill of the stilling basin (a weir you can cross)
  return h;
}

// ------------------------------------------------------------ grids
let V = null, P = null;
/** Inside the dam body (below the downstream face, where the concrete stands proud of the valley)? */
export const inDamBody = (x, z) => z > DAM.toeZ && z < DAM.z0 && x > DAM.x0 && x < DAM.x1 && V[gi(x, z)] < faceY(z) - 0.2;
const gi = (x, z) => (Math.round(clamp(z, -EXT, EXT)) + EXT) * N + Math.round(clamp(x, -EXT, EXT)) + EXT;

export function ensureGrids() {
  if (V) return;
  V = new Float32Array(N * N); P = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) V[j * N + i] = stamped(i - EXT, j - EXT);
  P.set(V);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i - EXT, z = j - EXT, k = j * N + i;
    if (z > DAM.toeZ && z < DAM.z0 && x > DAM.x0 && x < DAM.x1 && V[k] < faceY(z) - 0.2) P[k] = Math.min(V[k], 0);   // dam body: galleries / shafts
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
/** Visible ground far outside the 1 m grids (backdrop mountains). */
export const farY = (x, z) => (Math.abs(x) <= EXT - 4 && Math.abs(z) <= EXT - 4 ? sample(V, x, z) : stamped(x, z));
/** Visible ground. */
export function groundY(x, z) { return sample(V, x, z); }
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
const INNER = 136, STEP = 2, CHUNK = 34;   // 2 m cells inside ±136 (8 × 8 chunks), 8 m cells outside
const cA = new THREE.Color(), cB = new THREE.Color();
const C = (h) => new THREE.Color(h);
const COL = {
  forest: C('#868a66'), moss: C('#5c9644'), dry: C('#a39670'), dark: C('#566048'), gravel: C('#b4b0a4'), mud: C('#8a7a62'),
  bare: C('#b7a98c'), rock: C('#a8a49c'), rockDark: C('#7d7b76'), far: C('#55664a'), farDark: C('#3f4d3b'),
};

/** Vertex colour + layer weights (rock, gravel) of the ground at (x, z). */
function shade(x, z, h, slope, col, mix) {
  const a = n2(x * 0.05, z * 0.05) * 0.5 + 0.5, b = n1(x * 0.21, z * 0.21) * 0.5 + 0.5, c = n3(x * 0.011, z * 0.011) * 0.5 + 0.5;
  col.copy(COL.forest).lerp(COL.moss, clamp(a * 1.25 - 0.1, 0, 1) * 0.9).lerp(COL.dry, clamp(c - 0.55, 0, 1) * 0.9).lerp(COL.dark, b * 0.3);
  let rock = smooth((slope - 0.92 + (b - 0.5) * 0.35) / 0.3), gravel = 0;
  const rd = roadDist(x, z);
  // valley floor: gravel yards + river bars
  const dr = Math.abs(x - riverX(z));
  if (z < 12 && h < 3.2) { gravel = Math.max(gravel, smooth((3.2 - h) / 1.6) * (0.55 + b * 0.45)); if (h < 0.2) col.lerp(COL.mud, 0.35); }
  if (z < -12 && dr < 12) gravel = Math.max(gravel, 1 - smooth((dr - 7) / 5));
  // reservoir: bare band between the water line and the high-water mark, silt below
  if (z > 40 && h < HWL + 0.6) {
    const k = 1 - smooth((h - HWL + 0.4) / 1.0);
    col.lerp(COL.bare, k * 0.85); rock = Math.max(rock, k * (0.35 + slope * 0.5)); gravel = Math.max(gravel, k * 0.6 * (1 - rock));
    if (h < LAKE) col.multiplyScalar(lerp(1, 0.55, smooth((LAKE - h) / 2)));
  }
  if (rd < 1.2) { gravel = Math.max(gravel, 1 - smooth(rd / 1.2)); }          // road shoulders
  for (const key of ['admin', 'plazaE', 'valve', 'housing', 'boat', 'power', 'switchyard', 'yardW', 'toeW', 'toeE']) { const p = PADS[key]; if (x > p[0] && x < p[2] && z > p[1] && z < p[3]) gravel = Math.max(gravel, 0.75 + b * 0.25); }
  const k = (0.86 + b * 0.2) * 1.0;
  col.multiplyScalar(k);
  mix[0] = rock; mix[1] = gravel * (1 - rock);
}

function gridMesh(x0, z0, nx, nz, step, hf, mat, opts = {}) {
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array(pos.length), uv = new Float32Array((nx + 1) * (nz + 1) * 2), mix = new Float32Array(uv.length);
  const m = [0, 0];
  let k = 0;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k++) {
    const x = x0 + i * step, z = z0 + j * step, h = hf(x, z);
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
    uv[k * 2] = x / 8; uv[k * 2 + 1] = -z / 8;
    const e = step, sx = (hf(x + e, z) - hf(x - e, z)) / (2 * e), sz = (hf(x, z + e) - hf(x, z - e)) / (2 * e);
    if (opts.far) { cA.copy(COL.far).lerp(COL.farDark, n2(x * 0.02, z * 0.02) * 0.5 + 0.5).multiplyScalar(0.8 + (n1(x * 0.07, z * 0.07) * 0.5 + 0.5) * 0.35); m[0] = smooth((Math.hypot(sx, sz) - 1.25) / 0.4) * 0.8; m[1] = 0; if (z > 40 && h < HWL + 0.6) cA.lerp(COL.bare, 0.7); }
    else shade(x, z, h, Math.hypot(sx, sz), cA, m);
    col[k * 3] = cA.r; col[k * 3 + 1] = cA.g; col[k * 3 + 2] = cA.b;
    mix[k * 2] = m[0]; mix[k * 2 + 1] = m[1];
  }
  const idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (opts.skip && opts.skip(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step)) continue;
    const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1;
    if ((i + j) & 1) idx.push(a, d, b, b, d, e); else idx.push(a, d, e, a, e, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aMix', new THREE.BufferAttribute(mix, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.castShadow = !!opts.cast;
  return mesh;
}

/** Ground meshes: 8 × 8 chunks of 2 m cells inside, one coarse apron outside (mountains, far shore). */
export function buildGround(w, K) {
  ensureGrids();
  // inner edge heights are interpolated from the 8 m lattice so the coarse apron meets it without cracks
  const edge = (x, z) => {
    if (Math.abs(x) >= INNER) { const z0 = Math.floor(z / 8) * 8; return lerp(groundY(x, z0), groundY(x, z0 + 8), (z - z0) / 8); }
    if (Math.abs(z) >= INNER) { const x0 = Math.floor(x / 8) * 8; return lerp(groundY(x0, z), groundY(x0 + 8, z), (x - x0) / 8); }
    return groundY(x, z);
  };
  // cells hidden by the dam body / spillway / powerhouse are left out
  const skip = (x, z) => (z > DAM.toeZ + 1 && z < DAM.z1 && x > DAM.x0 && x < DAM.x1 && groundY(x, z) < faceY(Math.min(z, DAM.z0)) - 0.6) || (x > DAM.x0 && x < DAM.x1 && z > DAM.z0 && z < DAM.z1)
    || (x > BASIN.x0 && x < BASIN.x1 && z > BASIN.z0 && z < BASIN.z1 + 1)
    || (x > PH.x0 && x < PH.x1 && z > PH.z0 && z < PH.z1) || (x > BRIDGE.x0 - 1 && x < BRIDGE.x1 + 1 && z > BRIDGE.z0 - 1 && z < BRIDGE.z1 + 1);
  const n = CHUNK / STEP;
  for (let cz = -INNER; cz < INNER; cz += CHUNK) for (let cx = -INNER; cx < INNER; cx += CHUNK) {
    w.objects.add(gridMesh(cx, cz, n, n, STEP, edge, K.M.ground, { skip, cast: true }));
  }
  const FAR = 520, fs = 8, fn = (FAR * 2) / fs;
  const farH = (x, z) => (Math.abs(x) <= EXT - 4 && Math.abs(z) <= EXT - 4 ? groundY(x, z) : stamped(x, z));
  w.objects.add(gridMesh(-FAR, -FAR, fn, fn, fs, farH, K.M.groundFar, { far: true, skip: (x, z) => Math.abs(x) < INNER && Math.abs(z) < INNER }));
}

/** Water: reservoir, river ribbon, stilling basin. Returns the materials that need a time uniform. */
export function buildWater(w, K) {
  const M = K.M;
  // reservoir
  const lg = new THREE.PlaneGeometry(1100, 560, 1, 1); lg.rotateX(-Math.PI / 2);
  const lake = new THREE.Mesh(lg, M.lake); lake.position.set(0, LAKE, 39.6 + 280); lake.renderOrder = 1; w.objects.add(lake);
  // river: a ribbon that follows the thalweg (the banks clip it)
  const pos = [], uv = [], idx = [];
  let v = 0, k = 0;
  for (let z = BASIN.z0; z >= -520; z -= (z > -140 ? 4 : 24)) {
    const x = riverX(z), hw = z > -20 ? 14 : 11;
    pos.push(x - hw, RIVER_Y, z, x + hw, RIVER_Y, z); uv.push(0, v, 1, v); v += (z > -140 ? 4 : 24) / 12;
    if (k) idx.push(k - 2, k, k - 1, k - 1, k, k + 1);
    k += 2;
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  rg.setIndex(idx); rg.computeVertexNormals();
  const river = new THREE.Mesh(rg, M.river); river.renderOrder = 1; river.receiveShadow = true; w.objects.add(river);
  // stilling basin
  const bg = new THREE.PlaneGeometry(BASIN.x1 - BASIN.x0, BASIN.z1 - BASIN.z0, 1, 1); bg.rotateX(-Math.PI / 2);
  const basin = new THREE.Mesh(bg, M.river); basin.position.set(0, BASIN_Y, (BASIN.z0 + BASIN.z1) / 2); basin.renderOrder = 1; w.objects.add(basin);
}

export { mulberry32 };
