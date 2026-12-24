// Terrain height inside the zone: a few hills and a dry creek (ravine) in the open areas.
// One function shared by the ground mesh, physics (ground, bullets, line of sight), props and the map.
import { createNoise2D } from './noise.js';

const N = createNoise2D(4242);

// [x, z, radius, height]
export const HILLS = [
  [55, -15, 22, 4.6],
  [-50, -86, 22, 4.0],
  [60, 92, 17, 3.2],
  [-58, 20, 15, 2.8],
  [147, -22, 14, 3.0],
];
// earth berms (low ridges that break the long sight lines of the open fields): [x0, z0, x1, z1, halfWidth, height]
export const BERMS = [
  [22, -88, 52, -108, 5.5, 1.9],     // NE field (between B棟 and the office)
  [-70, -142, -40, -138, 5, 1.7],    // NW field
  [50, 24, 78, 36, 5, 1.8],          // east of the central warehouse
  [-48, 74, -14, 86, 5, 1.6],        // south-west field
  [36, 146, 78, 150, 5, 1.7],        // south edge
  [138, 72, 150, 90, 4.5, 1.6],      // east edge
  [-150, -8, -146, -30, 4.5, 1.6],   // west edge
  [60, -128, 95, -135, 5, 1.8],      // north of the office
];
// ravine polyline + half width + depth; water surface sits below 0
export const RAVINE = { pts: [[128, -150], [138, -128], [134, -104], [142, -80]], w: 7, depth: 2.4 };
export const WATER_Y = -1.65;

// Map-specific height profile (multi-map support). null = the hills/creek above (旧第七物流区画).
let PROFILE = null;
export let TERRAIN_PROFILE = 'outskirts';
/** Switch the height function used by terrainH / physics / bullets. fn(x, z) → height, or null for the default map. */
let PROFILE_MAX = null;   // profile.maxH: highest ground of a map with real relief (灰沢ダム) — rayTerrain's early-out ceiling
export function setTerrainProfile(id = 'outskirts', fn = null) { TERRAIN_PROFILE = id; PROFILE = fn; PROFILE_MAX = fn?.maxH ?? null; }

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Distance from (x,z) to the ravine centre line and position along it (0..1). */
function ravineDist(x, z) {
  const P = RAVINE.pts;
  let best = Infinity, along = 0, total = 0, acc = 0;
  const lens = [];
  for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); lens.push(l); total += l; }
  for (let i = 1; i < P.length; i++) {
    const [ax, az] = P[i - 1], [bx, bz] = P[i];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < best) { best = d; along = (acc + lens[i - 1] * t) / total; }
    acc += lens[i - 1];
  }
  return { d: best, along };
}

// quick reject bounds
const RB = (() => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of RAVINE.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const m = RAVINE.w + 1;
  return { x0: x0 - m, x1: x1 + m, z0: z0 - m, z1: z1 + m };
})();

/** Distance from (x,z) to berm segment B. */
function bermDist(B, x, z) {
  const dx = B[2] - B[0], dz = B[3] - B[1], l2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((x - B[0]) * dx + (z - B[1]) * dz) / l2));
  return Math.hypot(x - (B[0] + dx * t), z - (B[1] + dz * t));
}
const BB = BERMS.map((B) => [Math.min(B[0], B[2]) - B[4], Math.max(B[0], B[2]) + B[4], Math.min(B[1], B[3]) - B[4], Math.max(B[1], B[3]) + B[4]]);

export const TERRAIN_MAX = Math.max(...HILLS.map((h) => h[3])) * 1.15;

/** Ground height at (x, z). 0 = the flat base level the buildings stand on. */
export function terrainH(x, z) {
  if (PROFILE) return PROFILE(x, z);
  let h = 0;
  for (let i = 0; i < HILLS.length; i++) {
    const H = HILLS[i];
    const dx = x - H[0], dz = z - H[1];
    const r2 = H[2] * H[2], d2 = dx * dx + dz * dz;
    if (d2 >= r2) continue;
    const k = smooth(1 - Math.sqrt(d2) / H[2]);
    h += H[3] * k * (0.9 + 0.2 * (N(x * 0.07 + i * 13, z * 0.07) * 0.5 + 0.5));
  }
  for (let i = 0; i < BERMS.length; i++) {
    const b = BB[i];
    if (x <= b[0] || x >= b[1] || z <= b[2] || z >= b[3]) continue;
    const B = BERMS[i], d = bermDist(B, x, z);
    if (d < B[4]) h += B[5] * smooth(1 - d / B[4]) * (0.85 + 0.3 * (N(x * 0.11 + i * 7, z * 0.11) * 0.5 + 0.5));
  }
  if (x > RB.x0 && x < RB.x1 && z > RB.z0 && z < RB.z1) {
    const { d, along } = ravineDist(x, z);
    if (d < RAVINE.w) {
      const ends = smooth(Math.min(along, 1 - along) / 0.08);   // shallow out at both ends
      h -= RAVINE.depth * smooth(1 - d / RAVINE.w) * ends;
    }
  }
  return h;
}

/** Is (x,z) on any terrain feature (or near it)? */
export function onTerrain(x, z, pad = 2) {
  if (PROFILE) return false;
  for (const H of HILLS) if (Math.hypot(x - H[0], z - H[1]) < H[2] + pad) return true;
  for (let i = 0; i < BERMS.length; i++) {
    const b = BB[i];
    if (x > b[0] - pad && x < b[1] + pad && z > b[2] - pad && z < b[3] + pad && bermDist(BERMS[i], x, z) < BERMS[i][4] + pad) return true;
  }
  if (x > RB.x0 - pad && x < RB.x1 + pad && z > RB.z0 - pad && z < RB.z1 + pad && ravineDist(x, z).d < RAVINE.w + pad) return true;
  return false;
}

/** In the creek water? (shallow: slows movement) */
export function inWater(x, y, z) {
  if (PROFILE) return false;
  return y < WATER_Y + 0.1 && terrainH(x, z) < WATER_Y;
}

/** Ray vs terrain (including the flat base). Returns t or null. */
export function rayTerrain(ox, oy, oz, dx, dy, dz, maxT) {
  if (oy < terrainH(ox, oz) - 0.05) return null;          // started underground (e.g. inside a pit edge) → ignore
  const TMAX = PROFILE_MAX ?? TERRAIN_MAX;
  if (dy >= 0 && oy > TMAX) return null;
  // quick flat-ground answer when far from all features
  const step = 0.8;
  let prevT = 0;
  for (let t = step; t <= maxT + step; t += step) {
    const tt = Math.min(t, maxT);
    const y = oy + dy * tt;
    if (dy >= 0 && y > TMAX) return null;
    const x = ox + dx * tt, z = oz + dz * tt;
    if (y < terrainH(x, z)) {
      let a = prevT, b = tt;
      for (let i = 0; i < 8; i++) {
        const m = (a + b) / 2;
        if (oy + dy * m < terrainH(ox + dx * m, oz + dz * m)) b = m; else a = m;
      }
      return b;
    }
    prevT = tt;
    if (tt >= maxT) break;
  }
  return null;
}

/** Approximate surface normal. */
export function terrainNormal(x, z) {
  const e = 0.5;
  const hx = terrainH(x + e, z) - terrainH(x - e, z), hz = terrainH(x, z + e) - terrainH(x, z - e);
  const nx = -hx, ny = 2 * e, nz = -hz, l = Math.hypot(nx, ny, nz);
  return [nx / l, ny / l, nz / l];
}
