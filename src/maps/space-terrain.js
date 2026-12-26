// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: the lunar surface.
//  • spaceHeight(x, z): height profile used by physics, nav, bullets and the ground mesh (1 m grid, bilinear):
//    rolling mare + a power-law crater field + the ice-mine crater + the antenna hill + the rim ridge,
//    flattened under buildings, pads and roads; the basement and the mine cutting are hard-edged pits.
//  • Ground mesh in culled chunks, distant massifs, boulders (instanced, two LODs swapped by distance),
//    pebbles generated around the camera, wheel / boot tracks draped on the ground.
//  • SpaceSky: black sky, Milky Way (NASA star map), stars, the Earth (NASA EPIC photo) and the sun.
// ============================================================
import { strips, oval } from './turned.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createNoise2D, mulberry32 } from '../noise.js';
import { clamp, lerp, glowTexture } from '../utils.js';
import { spaceMats, tex } from './space-mat.js';

export const SP_HALF = 130;
export const B1Y = -6;                                             // basement floor
const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
export const inR = (r, x, z, m = 0) => x >= r.x0 - m && x < r.x1 + m && z >= r.z0 - m && z < r.z1 + m;
export const MINE = { x: 92, z: 56, R: 34, floor: 17, depth: 7.5 };
/** … its cut face in the north-east (angle of the middle, half width; x = cos, z = sin) and the haul road down the wall (angle and radius, top → floor). */
export const FACE = { a: -0.84, w: 0.56, r: 20.35, bench: -4.12, top: -1.8 };
export const RAMP = { a0: 1.217, a1: 2.86, r0: 34.4, r1: 18.2, w: 2.5 };
export const rampXZ = (t) => { const a = lerp(RAMP.a0, RAMP.a1, t), r = lerp(RAMP.r0, RAMP.r1, t); return [MINE.x + Math.cos(a) * r, MINE.z + Math.sin(a) * r]; };
export const HILL = { x: -96, z: -86, R: 36, top: 12, h: 9 };
export const PADS = [{ x: -44, z: -92, r: 15 }, { x: 4, z: -98, r: 13 }, { x: 52, z: -98, r: 13 }];
/** Basement footprint: reactor hall, life-support hall, haulage tunnel. */
export const B1 = [R(-18, 38, 18, 66), R(-46, 41, -18, 61), R(18, 49, 54, 56)];
export const TRENCH = R(54, 49, 71, 56);                           // open cutting from the tunnel portal into the mine
export const inB1 = (x, z) => B1.some((r) => inR(r, x, z));

/** Compacted roads: [half width, points…]. */
export const ROADS = [
  [3.2, [0, -62], [0, -74], [-20, -84], [-31, -88]], [3.2, [0, -74], [2, -86]], [3.2, [0, -74], [26, -80], [42, -92]],
  [3.0, [43, -66], [43, -78], [44, -86]], [2.6, [-31, -88], [-60, -80], [-80, -74]],
  [2.6, [-71, 0], [-85, 6.5], [-94, 18.6], [-104, 21.4], [-114, 18.8], [-134, 18.6]], [2.6, [-94, 18.6], [-93, 32], [-82, 56]],
  [3.0, [0, 72], [0, 82]], [3.0, [0, 78], [-14, 104], [-20, 134]], [3.0, [0, 76], [30, 84], [58, 96], [92, 98], ...[0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1].map(rampXZ), [77, 57]],
  [2.6, [84, 10], [104, 10], [122, 16]], [2.6, [62, -50], [80, -46], [92, -40], [110, -41], [127, -40.5]],
  [2.4, [0, -70], [-12, -68.5], [-21.5, -60], [-23.5, -46], [-24.5, -30], [-25, -23]], [2.4, [58, -72], [66, -66], [69, -50], [70, -30], [69.5, -15]],      // service lanes round the wings
];
/** Places kept clear of rocks: oxygen posts, stores and cover along the roads. */
export const KEEP = [[-34, -76, 4], [-86, 20, 3.5], [60, 76, 3.5], [84, -52, 3.5], [55.6, 22, 3.5], [-92, -10, 5], [-84.5, 12.5, 3], [-100, 6, 3.5], [-90.5, 1.8, 3], [131, -34, 5.5], [120, -47.5, 5], [124, -35, 2.5], [111.5, -36.4, 3], [126.5, -46, 3]];
/** Flattened ground: rect / circle → target height, margin, strength. */
const FLAT = [
  { r: R(-76, -21, 86, 21), h: 0, m: 9 }, { r: R(-26, -66, 70, -18), h: 0, m: 8 }, { r: R(31, -78.4, 55.4, -66), h: 0, m: 4 }, { r: R(-52, 18, 56, 72), h: 0, m: 7 },
  ...PADS.map((p) => ({ c: [p.x, p.z, p.r + 2.5], h: 0.0, m: 10 })), { c: [0, 97, 19], h: 0, m: 8 },
  { r: R(-114, 58, -50, 116), h: 0, m: 10, k: 0.72 }, { c: [HILL.x, HILL.z, HILL.top], h: HILL.h, m: 5 }, { r: R(84, -92, 112, -44), h: 0.0, m: 8, k: 0.7 },
  { c: [-104, 10, 9], h: 0, m: 6, k: 0.6 }, { c: [125, -39, 11], h: 0.3, m: 9, k: 0.85 }, { c: [-121, 18.6, 11.5], h: 0.2, m: 8 }, { c: [-17.6, 121.1, 11.5], h: -0.8, m: 8 },
];

const nz = createNoise2D(1969), nz2 = createNoise2D(4711);
/** Blast berms around the landing pads: [pad, a0, a1] (angles, x = cos, z = sin). Crest at pad radius + BERM.r. */
export const BERM = { r: 2.9, h: 1.75 };
export const BERMS = PADS.flatMap((p, i) => [[0.35, 1.35], [2.35, 3.45], [4.3, 5.3]].map(([a, b]) => ({ p, a: a + i * 0.7, b: b + i * 0.7 })));
export const bermTop = (B, a) => BERM.h * Math.min(1, Math.min(a - B.a, B.b - a) * 5 + 0.3);
function bermH(x, z) {
  let h = 0; for (const B of BERMS) { const dx = x - B.p.x, dz = z - B.p.z, r = Math.hypot(dx, dz) - B.p.r - BERM.r; if (r < 0.55 || r > 5.5) continue; let a = Math.atan2(dz, dx); while (a < B.a - 0.4) a += Math.PI * 2; if (a > B.b + 0.35) continue; const e = a < B.a ? 1 - (B.a - a) / 0.3 : a > B.b ? 1 - (a - B.b) / 0.3 : 1; if (e <= 0) continue; const t = Math.max(0, bermTop(B, Math.min(B.b, Math.max(B.a, a))) - 0.20); h = Math.max(h, t * smooth(e) * (r < 0.35 ? 1 : 1 - smooth((r - 0.35) / 4.4)) + nz2(x * 0.6, z * 0.6) * 0.07 * (r > 0.5 ? 1 : 0)); } return h; }
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const flatDist = (f, x, z) => (f.c ? Math.hypot(x - f.c[0], z - f.c[1]) - f.c[2] : Math.hypot(Math.max(f.r.x0 - x, 0, x - f.r.x1), Math.max(f.r.z0 - z, 0, z - f.r.z1)));

// ---- crater field (power law), kept off the built-up ground
export const CRATERS = (() => {
  const g = mulberry32(17), all = [], out = [];
  // three sizes, the big ones first: the small ones land on top of them (and on their rims) as they do up there
  for (const [n, a, b, q] of [[90, 9, 20, 1.5], [420, 4, 9, 1.6], [900, 1.9, 4, 1.4]]) for (let i = 0; i < n; i++) all.push({ r: lerp(a, b, Math.pow(g(), q)), x: (g() * 2 - 1) * 158, z: (g() * 2 - 1) * 158, age: Math.pow(g(), 0.8), big: a });
  for (const { r, x, z, age, big } of all) {
    if (FLAT.some((f) => flatDist(f, x, z) < r * 1.05)) continue;
    if (Math.hypot(x - MINE.x, z - MINE.z) < MINE.R + r * 0.8) continue;
    if (out.some((c) => { const d = Math.hypot(c.x - x, c.z - z); return c.big === big ? d < Math.max(c.r, r) * 1.15 : d < c.r * 1.3 && d > c.r * 0.45 && g() < 0.5; })) continue;
    out.push({ x, z, r, big, d: r * lerp(0.36, 0.15, age), rim: r * lerp(0.115, 0.03, age), age });
  }
  return out;
})();
/** Bowl with a raised lip: steep inside, falling off as a power outside. t = distance / radius. */
const bowl = (c, t) => { const w = 0.05 + 0.10 * c.age, k = clamp((t - 1 + w) / (2 * w), 0, 1), e = k * k * (3 - 2 * k), inn = -c.d + (c.d + c.rim) * Math.min(1, t * t * (0.55 + 0.45 * t)), out = t < 1 ? c.rim : c.rim * Math.pow(t, -3.2) * clamp((2.1 - t) / 0.5, 0, 1); return inn * (1 - e) + out * e; };
const CC = 16, cgrid = new Map();
for (const c of CRATERS) for (let i = Math.floor((c.x - c.r * 2.1) / CC); i <= Math.floor((c.x + c.r * 2.1) / CC); i++) for (let j = Math.floor((c.z - c.r * 2.1) / CC); j <= Math.floor((c.z + c.r * 2.1) / CC); j++) { const k = i * 1000 + j; if (!cgrid.has(k)) cgrid.set(k, []); cgrid.get(k).push(c); }

function roadDist(x, z) {
  let best = 1e9;
  for (const [w, ...P] of ROADS) for (let i = 1; i < P.length; i++) {
    const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - w);
  }
  return best;
}
const rolling = (x, z) => nz(x * 0.0105, z * 0.0105) * 1.3 + nz(x * 0.031 + 7, z * 0.031) * 0.5;
/** Height on the haul road (t = 0 rim … 1 floor) and in the cut: floor, lower face, bench, upper face, old slope. */
export const rampY = (t) => lerp(0.6, -MINE.depth, lerp(t, smooth(t), 0.35));
const faceH = (r, w) => (r < 23 ? lerp(-MINE.depth, FACE.bench, smooth((r - FACE.r - 0.15) / 1.0)) : r < 25.8 ? lerp(FACE.bench + 0.04, FACE.top, smooth((r - 24.7) / 1.0)) : lerp(FACE.top, 0.9, smooth((r - 25.8) / (w - 25.8))));
/** The roads go on beyond the gates: cuttings through the rim ridge, then open ground. */
export const PASS = { w: [[-122, 19], [-152, 21], [-214, 40], [-330, 52]], s: [[-18, 122], [-25, 152], [-58, 214], [-70, 330]] };
const passD = (x, z, P) => { let b = 1e9; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], dx = P[i][0] - ax, dz = P[i][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
/** Large craters of the plain around the site, the only thing out there that says how far one can see. */
const FAR = (() => { const g = mulberry32(4471), out = []; for (let i = 0; i < 400 && out.length < 74; i++) { const a = g() * 6.283, D = 176 + 520 * Math.pow(g(), 1.25), r = D * lerp(0.05, 0.13, Math.pow(g(), 1.6)), x = Math.sin(a) * D, z = Math.cos(a) * D, age = g(); if (passD(x, z, PASS.w) < r * 1.3 + 7 || passD(x, z, PASS.s) < r * 1.3 + 7 || out.some((c) => Math.hypot(c.x - x, c.z - z) < Math.max(c.r, r) * 0.9)) continue; out.push({ x, z, r, d: r * lerp(0.34, 0.15, age), rim: r * lerp(0.13, 0.03, age), age, q: (r * 2.2) ** 2 }); } return out; })();
/** Natural surface everywhere (also far outside the site). */
function surf(x, z) {
  let h = rolling(x, z) + nz2(x * 0.085, z * 0.085 + 3) * 0.13;
  const cs = cgrid.get(Math.floor(x / CC) * 1000 + Math.floor(z / CC));
  if (cs) for (const c of cs) { const t = Math.hypot(x - c.x, z - c.z) / c.r; if (t > 2.1) continue; h += bowl(c, t); }
  const far = Math.hypot(x, z);
  if (far > 150) for (const c of FAR) { const q = (x - c.x) ** 2 + (z - c.z) ** 2; if (q > c.q) continue; const t = Math.sqrt(q) / c.r; h += bowl(c, t); }
  // rim ridge around the site; gaps where the roads leave
  const d = Math.max(Math.abs(x), Math.abs(z)) + nz(x * 0.02, z * 0.02 + 40) * 9;
  const gate = Math.max(1 - smooth((passD(x, z, PASS.w) - 7) / 15), 1 - smooth((passD(x, z, PASS.s) - 7) / 15));
  h += smooth((d - 116) / 28) * (1 - smooth((d - 152) / 70)) * (7.5 + nz2(x * 0.018, z * 0.018) * 4.5) * (1 - gate);
  // antenna hill
  { const t = Math.hypot(x - HILL.x, z - HILL.z) / HILL.R; if (t < 1) h = lerp(h, HILL.h + rolling(x, z) * 0.3, smooth((1 - t) / 0.62)); }
  // ice mine: flat floor, terraced wall, raised rim
  { const r = Math.hypot(x - MINE.x, z - MINE.z), w = MINE.R + nz(x * 0.05, z * 0.05 + 9) * 1.6;
    if (r < w * 1.7) { const t = clamp((r - MINE.floor) / (w - MINE.floor), 0, 1), wall = smooth(t) + Math.sin(t * Math.PI * 4) * 0.028 * Math.sin(t * Math.PI); const inn = lerp(-MINE.depth + nz2(x * 0.12, z * 0.12) * 0.18, 0.9, wall); const a = Math.atan2(z - MINE.z, x - MINE.x), S = smooth((FACE.w + 0.16 - Math.abs(Math.atan2(Math.sin(a - FACE.a), Math.cos(a - FACE.a)))) / 0.16), cut = S > 0 ? lerp(inn, faceH(r, w) + nz2(x * 0.3, z * 0.3) * 0.07, S) : inn;
      h = r < w ? lerp(cut, h * 0.3 + 0.9, smooth((r - w + 3) / 3)) : h + (0.9 - h * 0.7) * Math.exp(-(((r - w) / 6) ** 2));
      const q = (a - RAMP.a0) / (RAMP.a1 - RAMP.a0); if (q > -0.08 && q < 1.08) { const c = clamp(q, 0, 1), d = (r - lerp(RAMP.r0, RAMP.r1, c)) * 0.945; h = lerp(h, rampY(c), (1 - smooth((Math.abs(d) - RAMP.w) / 2.4)) * smooth((q + 0.08) / 0.08) * smooth((1.08 - q) / 0.08)); h += 0.5 * Math.exp(-(((d + RAMP.w + 0.9) / 0.7) ** 2)) * smooth(q / 0.06) * smooth((0.95 - q) / 0.07) * (0.8 + 0.3 * nz2(x * 0.5, z * 0.5)); } } }
  // distant massifs (smooth, rounded, a few hundred metres high once scaled by perspective)
  if (far > 240) for (const [a, dist, rad, ht, sq] of MASSIFS) { const mx = Math.sin(a) * dist, mz = -Math.cos(a) * dist, ca = Math.cos(a), sa = Math.sin(a), ux = (x - mx) * ca + (z - mz) * sa, uz = -(x - mx) * sa + (z - mz) * ca, q = Math.hypot(ux / sq, uz) / rad; if (q < 1) h += ht * smooth(1 - q) * (0.88 + 0.16 * nz(x * 0.006 + a, z * 0.006) + 0.05 * nz2(x * 0.021, z * 0.021)); }
  return h;
}
const MASSIFS = [[0.15, 760, 330, 128, 1.7], [0.95, 640, 230, 70, 1.5], [1.75, 820, 350, 150, 1.3], [2.5, 700, 260, 62, 1.8], [3.35, 880, 300, 58, 1.9], [4.05, 900, 330, 46, 1.6], [4.75, 700, 270, 96, 1.6], [5.45, 780, 320, 140, 1.4], [5.95, 560, 170, 44, 1.5]];

const HULLS = [[92, -65, 0.42, 11.5, true], [105.5, -72, 0.95 + Math.PI, 9, false]];      // = HALF_A, HALF_B of space-wreck.js
/** Furrow ploughed by the cargo ship (space-wreck.js): [x, z, depth, half width], from the first touch to the engine half; soil pushed up in front of the nose. */
const GOUGE = [[136, -112, 0, 1.4], [128, -102, 0.75, 2.6], [120.5, -92, 0.35, 2.2], [114, -83.2, 1.0, 3.2], [109.8, -77.6, 0.75, 3.5], [104.5, -70.4, 0, 3.4]], PUSHED = [84.2, -61.6, 0.85, 3.4];
function gouge(x, z) {
  if (x < 78 || z > -54) return [0, 0]; let h = 0, k = 0, bd = 1e9;
  for (let i = 1; i < GOUGE.length; i++) { const [ax, az, ad, aw] = GOUGE[i - 1], [bx, bz, b, bw] = GOUGE[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d >= bd) continue; bd = d; const D = lerp(ad, b, t), W = lerp(aw, bw, t) * (1 + 0.14 * nz2(x * 0.35, z * 0.35)), q = d / W; h = q < 1 ? -D * (1 - q * q) ** 1.3 : 0; h += D * 0.62 * Math.exp(-(((d - W - 0.55) / 0.95) ** 2)) * (0.75 + 0.5 * nz2(x * 0.42 + 5, z * 0.42)); k = Math.min(1, D * 1.6) * (1 - smooth((d - W - 1.2) / 3.5)); }
  for (const [hx, hz, yaw, L, open] of HULLS) {      // soil shouldered aside by the two halves lies against their flanks (not in front of the cargo door, not in the tear)
    const dx = x - hx, dz = z - hz, c = Math.cos(yaw), n = Math.sin(yaw), u = dx * c - dz * n, v = dx * n + dz * c, a = Math.abs(v); if (a < 1.9 || a > 6 || Math.abs(u) > L / 2 + 1 || (open && v > 0)) continue;
    const e = smooth((L / 2 + 0.6 - Math.abs(u)) / 2.2) * (0.62 + 0.75 * nz2(x * 0.55 + 9, z * 0.55)), b = 0.62 * Math.exp(-(((a - 2.55) / (a < 2.55 ? 0.8 : 1.25)) ** 2)) * e; h += b; k = Math.max(k, Math.min(1, b * 2.4)); }
  { const d = Math.hypot(x - PUSHED[0], z - PUSHED[1]) / PUSHED[3]; if (d < 1) { h += PUSHED[2] * smooth(1 - d) * (0.8 + 0.4 * nz2(x * 0.5, z * 0.5)); k = Math.max(k, smooth(1.4 - d * 1.4)); } } return [h, k];
}
// ---- 1 m grid
const G0 = -150, GN = 301;
let GRID = null, GRADED = null;
function buildGrid() {
  GRID = new Float32Array(GN * GN); GRADED = new Float32Array(GN * GN);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = G0 + i, z = G0 + j; let h = surf(x, z), gr = 0;
    const rd = roadDist(x, z); if (rd < 3.5) { const k = 1 - smooth(rd / 3.5); h = lerp(h, rolling(x, z) * 0.75 + (Math.hypot(x - HILL.x, z - HILL.z) < HILL.R ? h - rolling(x, z) * 0.75 : 0), Math.hypot(x - MINE.x, z - MINE.z) < MINE.R + 2 ? 0 : k * 0.9); gr = k; }
    for (const f of FLAT) { const d = flatDist(f, x, z); if (d < f.m) { const k = (1 - smooth(d / f.m)) * (f.k ?? 1); h = lerp(h, f.h, k); if (!f.k) gr = Math.max(gr, k); } }
    if (rd > -0.6 && rd < 2.4 && Math.hypot(x - MINE.x, z - MINE.z) > MINE.R + 2 && !PADS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 2.5)) h += 0.15 * Math.exp(-(((rd - 0.75) / 0.6) ** 2)) * clamp(0.65 + 0.9 * nz2(x * 0.21 + 3, z * 0.21), 0, 1.4);      // soil the blade pushed aside
    { const [q, k] = gouge(x, z); h += q; gr *= 1 - k; }
    { const b = bermH(x, z); if (b > 0) { h = Math.max(h, h * 0.4 + b); gr = Math.min(gr, 0.25); } }
    GRID[j * GN + i] = h; GRADED[j * GN + i] = gr;
  }
}
const sample = (A, x, z) => { const u = clamp(x - G0, 0, GN - 1.001), v = clamp(z - G0, 0, GN - 1.001), i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * GN + i; return (A[k] * (1 - fu) + A[k + 1] * fu) * (1 - fv) + (A[k + GN] * (1 - fu) + A[k + GN + 1] * fu) * fv; };
/** Visible ground surface (no basement / cutting). */
export function groundH(x, z) { if (!GRID) buildGrid(); return Math.abs(x) < 150 && Math.abs(z) < 150 ? sample(GRID, x, z) : surf(x, z); }
// the visible mesh: cells of STEP, CH cells a chunk, the diagonal turns from cell to cell
const STEP = 1.25, E = 146.25, CH = 39;
/** Height of the drawn triangles (groundH is the smooth surface: up to a few cm off): for what has to lie flush on them. */
export function meshH(x, z) {
  const u = (x + E) / STEP, v = (z + E) / STEP, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= E * 2 / STEP || j >= E * 2 / STEP) return groundH(x, z);
  const fu = u - i, fv = v - j, H = (a, b) => groundH(-E + (i + a) * STEP, -E + (j + b) * STEP), a = H(0, 0), b = H(1, 0), d = H(0, 1), q = H(1, 1);
  if ((i % CH + j % CH) & 1) return fu + fv < 1 ? a + (b - a) * fu + (d - a) * fv : q + (d - q) * (1 - fu) + (b - q) * (1 - fv);
  return fv > fu ? a + (d - a) * fv + (q - d) * fu : a + (b - a) * fu + (q - b) * fv;
}
/** Albedo of plain ground (rolled: gr 0 … 1). */
export const groundTone = (x, z, gr) => (0.205 + nz(x * 0.008 + 3, z * 0.008) * 0.017 - gr * 0.018) * (0.9 + 0.12 * nz2(x * 0.02, z * 0.02));
/** How levelled / rolled the ground is (0 … 1). */
export const gradedAt = (x, z) => { if (!GRID) buildGrid(); return Math.abs(x) < 149 && Math.abs(z) < 149 ? sample(GRADED, x, z) : 0; };
/** Physics height (terrain.js profile). */
export function spaceHeight(x, z) {
  if (inB1(x, z)) return B1Y;
  if (inR(TRENCH, x, z)) return Math.min(B1Y, groundH(x, z));
  return groundH(x, z);
}
spaceHeight.maxH = 14;

// ------------------------------------------------------------------ meshes
/** cut(x, z): true where the ground mesh must be left out (floors, pits). */
export function buildGround(w, M, cut) {
  if (!GRID) buildGrid();
  const N = Math.round(E * 2 / STEP), e = 0.6;
  const c = new THREE.Color();
  const make = (nx, nzn, at, skip, holder) => {
    const vc = (nx + 1) * (nzn + 1), pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3), mix = new Float32Array(vc * 3), l0 = new Uint8Array(vc * 4), l1 = new Uint8Array(vc * 4), idx = [];
    for (let j = 0; j <= nzn; j++) for (let i = 0; i <= nx; i++) {
      const k = j * (nx + 1) + i, [x, z, ee, dn = 0] = at(i, j), h = groundH(x, z) - dn; pos.set([x, h, z], k * 3);
      const dx = groundH(x + ee, z) - groundH(x - ee, z), dz = groundH(x, z + ee) - groundH(x, z - ee), l = Math.hypot(dx, 2 * ee, dz); nor.set([-dx / l, 2 * ee / l, -dz / l], k * 3);
      const far = Math.hypot(x, z), hi = smooth((far - 250) / 260) * smooth((h - 6) / 26), gr = Math.abs(x) < 149 && Math.abs(z) < 149 ? sample(GRADED, x, z) : 0;
      // albedo: dark mare, bright highlands, fresh ejecta around young craters, rolled roads slightly darker
      let a = 0.205 + nz(x * 0.008 + 3, z * 0.008) * 0.017, ej = 0;
      const cs = cgrid.get(Math.floor(x / CC) * 1000 + Math.floor(z / CC)); if (cs) for (const q of cs) if (q.age < 0.4) { const t = Math.hypot(x - q.x, z - q.z) / q.r; ej = Math.max(ej, Math.exp(-(((t - 0.9) / 0.6) ** 2)) * (1 - q.age / 0.4)); }
      const m = Math.hypot(x - MINE.x, z - MINE.z); if (m < MINE.R + 3) ej = Math.max(ej, 0.55 * (1 - smooth((m - MINE.R + 4) / 7)));
      { const k = gouge(x, z)[1]; if (k > 0) ej = Math.max(ej, k * 0.6); }
      a += ej * 0.05 - gr * 0.018; for (const p of PADS) { const q = Math.hypot(x - p.x, z - p.z) - p.r; if (q > -1 && q < 16) { const an = Math.atan2(z - p.z, x - p.x); a += 0.05 * Math.exp(-q / 6) * (0.6 + 0.4 * Math.sin(an * 11 + nz(an * 2, 1) * 4)); } }
      c.setRGB(lerp(a, 0.25, hi), lerp(a * 0.972, 0.24, hi), lerp(a * 0.915, 0.22, hi)); const pt = 0.9 + 0.12 * nz2(x * 0.02, z * 0.02); col.set([c.r * pt, c.g * pt, c.b * pt], k * 3);
      mix.set([w._foot ? w._foot(x, z) : 0, gr, 1 - smooth((roadDist(x, z) + 0.7) / 1.3)], k * 3); l1[k * 4 + 3] = 255;
    }
    for (let j = 0; j < nzn; j++) for (let i = 0; i < nx; i++) { const [x, z] = at(i + 0.5, j + 0.5); if (skip(x, z)) continue; const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, q = d + 1; if ((i + j) & 1) idx.push(a, d, b, b, d, q); else idx.push(a, d, q, a, q, b); }
    if (!idx.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMix', new THREE.BufferAttribute(mix, 3)); g.setAttribute('aL0', new THREE.BufferAttribute(l0, 4, true)); g.setAttribute('aL1', new THREE.BufferAttribute(l1, 4, true)); g.setIndex(idx);
    const me = new THREE.Mesh(g, M.ground); me.receiveShadow = true; me.castShadow = holder.cast; me.name = 'sp-ground'; w.objects.add(me); return me;
  };
  for (let cj = 0; cj * CH < N; cj++) for (let ci = 0; ci * CH < N; ci++) make(CH, CH, (i, j) => { const x = -E + (ci * CH + i) * STEP, z = -E + (cj * CH + j) * STEP; return [x, z, lerp(e, 2.6, smooth((Math.max(Math.abs(x), Math.abs(z)) - 104) / 28))]; }, cut, { cast: true });
  // beyond the site: rings of growing cells out to the massifs (square to round over 18 rings: any quicker and the rings fold back at the corners, which leaves holes)
  const A = 192, RR = 35, rad = (j) => (j ? 147.6 * Math.pow(1080 / 147.6, (j - 1) / (RR - 1)) : 143.5);   // ring 0 is tucked under the fine grid (which ends at 146.25): its long chords used to hang above the dips there, and one looked out below them
  for (let s = 0; s < 4; s++) make(A / 4, RR, (i, j) => { const a = -((s * A / 4 + i) / A) * Math.PI * 2,   /* counter-clockwise: the triangles have to face up like those of the grid */ sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), k = smooth((j - 1) / 18), r = rad(j) * lerp(sq, 1, k); return [Math.sin(a) * r, -Math.cos(a) * r, 1 + j * 0.45, j ? 0 : 4]; }, () => false, { cast: false });
}

// ------------------------------------------------------------------ rocks
/** Swept ground in the mine: the haul road, the face and the working floor in front of it. */
const inPit = (x, z, s) => { const dx = x - MINE.x, dz = z - MINE.z, r = Math.hypot(dx, dz); if (r > 38) return false; const a = Math.atan2(dz, dx), q = (a - RAMP.a0) / (RAMP.a1 - RAMP.a0); if (q > -0.12 && q < 1.1 && Math.abs(r - lerp(RAMP.r0, RAMP.r1, clamp(q, 0, 1))) < RAMP.w + 1.4 + s) return true; return s > 0.3 && (r < 17 || (Math.abs(Math.atan2(Math.sin(a - FACE.a), Math.cos(a - FACE.a))) < FACE.w + 0.1 && r < 28)); };
const ROCK_H = [0.82, 0.68, 0.42, 1.2, 0.71];   // height of each model at unit half extent (rocks.py)
const ROCK_TOP = [1.60, 1.04, 0.62, 1.20, 0.72], ROCK_HX = [0.98, 1.0, 0.69, 0.94, 1.0], ROCK_HZ = [1.0, 0.77, 1.0, 1.0, 0.54];   // measured on the models: top, half extents
export function placeRocks(w, blocked) {
  const g = mulberry32(88), out = [], big = [];
  const push = (x, z, s, k = Math.floor(g() * 5)) => {
    if (blocked(x, z, s) || inPit(x, z, s)) return false;
    let lo = 1e9; for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) lo = Math.min(lo, groundH(x + p * s, z + q * s)); const h = Math.min(groundH(x, z), lo + (s > 1 ? s * 0.12 : -0.06)), sink = s * lerp(0.10, 0.34, g()), r = { x, y: h - sink * ROCK_H[k], z, s, k, ry: g() * 6.283, tx: (g() - 0.5) * 0.5, tz: (g() - 0.5) * 0.5, sy: lerp(0.75, 1.15, g()) }; out.push(r); if (s > 0.42) big.push(r); return true;
  };
  for (const c of CRATERS) { if (c.r < 3 || c.age > 0.75) continue; const n = Math.round(c.r * (1.5 - c.age) * 1.7); for (let i = 0; i < n; i++) { const a = g() * 6.283, d = c.r * lerp(0.75, 1.9, Math.pow(g(), 1.5)); push(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, Math.min(2.6, 0.16 * Math.pow(1 - g(), -0.62) * (0.7 + c.r * 0.05))); } }
  for (let i = 0; i < 30; i++) { const a = g() * 6.283, d = MINE.R * lerp(0.94, 1.35, g()); push(MINE.x + Math.cos(a) * d, MINE.z + Math.sin(a) * d, 0.25 * Math.pow(1 - g(), -0.6)); }
  for (let i = 0; i < 900; i++) push((g() * 2 - 1) * 140, (g() * 2 - 1) * 140, Math.min(3.0, 0.13 * Math.pow(1 - g(), -0.6)));
  for (const [x, z, s, k] of [[-70, -44, 3.0, 0], [-66.5, -41.8, 1.7, 1], [-73.5, -47, 1.3, 3], [30, 112, 2.7, 1], [33.6, 109.5, 1.6, 0], [118, -14, 2.8, 0], [115, -10.6, 1.5, 4], [-122, 60, 2.6, 3], [72, 112, 2.9, 0], [-36, 78, 2.2, 1], [-30, 84, 1.4, 4], [80, -112, 2.5, 3], [-14, -120, 2.4, 0]]) push(x, z, s, k);
  // collision: layers that narrow towards the top; large boulders are cut into strips along their turned outline
  for (const r of big) {
    const H = ROCK_TOP[r.k] * r.s * r.sy, hx = ROCK_HX[r.k] * r.s, hz = ROCK_HZ[r.k] * r.s, L = r.s > 0.9 ? [[-0.2, 0.42, 0.90], [0.42, 0.72, 0.76], [0.72, 0.92, 0.48]] : [[-0.4, 0.60, 0.82], [0.60, 0.90, 0.52]];
    for (const [a, b, k] of L) { if (r.s <= 0.9 && a > 0 && H * 0.3 < 0.25) continue; const lo = r.y + Math.max(-0.4, a * H), hi = r.y + b * H, tilt = (b + Math.max(0, a)) * 0.5 * H, x = r.x - r.tz * tilt * Math.cos(r.ry), z = r.z + r.tz * tilt * Math.sin(r.ry) + r.tx * tilt; strips(oval(x, z, r.ry, hx * k, hz * k, 12), r.s > 0.9 ? 0.75 : 9, (x0, z0, x1, z1) => w.phys.addBox(x0, lo, z0, x1, hi, z1, 'concrete'), 6); }
  }
  return out;
}

let rockP = null;
export function loadRocks() {
  if (rockP) return rockP;
  const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
  return (rockP = new GLTFLoader().loadAsync(base + 'models/space/rocks.glb').then((g) => {
    const o = {}; g.scene.updateMatrixWorld(true);
    g.scene.traverse((m) => { if (!m.isMesh) return; const q = m.geometry; q.applyMatrix4(m.matrixWorld); const n = q.attributes.position.count, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4); for (let i = 0; i < n; i++) b[i * 4 + 3] = 255; q.setAttribute('aL0', new THREE.BufferAttribute(a, 4, true)); q.setAttribute('aL1', new THREE.BufferAttribute(b, 4, true)); o[m.name] = q; });
    return o;
  }).catch((e) => { console.warn('[space] rocks', e?.message || e); return null; }));
}

/** A plain lump of 80 triangles, sitting on y = 0, height h: pebbles, and small rocks too far away to tell apart. */
function lump(h, seed) {
  const G = new THREE.IcosahedronGeometry(1, 1), P = G.attributes.position, g = mulberry32(seed), at = new Map(), pos = [], idx = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 500)).join(); if (!at.has(k)) { at.set(k, pos.length / 3); const f = 0.74 + g() * 0.40; pos.push(P.getX(i) * f, (P.getY(i) * f * 0.5 + 0.5) * h, P.getZ(i) * f); } idx.push(at.get(k)); }
  const q = new THREE.BufferGeometry(), n = pos.length / 3, b = new Uint8Array(n * 4); for (let i = 0; i < n; i++) b[i * 4 + 3] = 255; q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(0.5), 2)); q.setAttribute('aL0', new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true)); q.setAttribute('aL1', new THREE.BufferAttribute(b, 4, true)); G.dispose(); return q;
}

/** Boulders + pebbles. LOD a within 30 m of the camera; pebbles only exist around the camera. */
export class RockField {
  constructor(w, list, M, low) {
    this.list = list; this.w = w; this.low = low; this.meshes = null; this.last = new THREE.Vector3(1e9, 0, 0); this.lastP = new THREE.Vector3(1e9, 0, 0);
    this.group = new THREE.Group(); w.objects.add(this.group);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (const r of list) { q.setFromEuler(e.set(r.tx, r.ry, r.tz)); r.m = new THREE.Matrix4().compose(p.set(r.x, r.y, r.z), q, s.set(r.s, r.s * r.sy, r.s)); }
    loadRocks().then((G) => { if (!G) return; this.meshes = [];
      for (let k = 0; k < 5; k++) { const own = list.filter((r) => r.k === k); this.meshes[k] = ['a', 'b', 'c'].map((l) => { const im = new THREE.InstancedMesh(l === 'c' ? lump(ROCK_TOP[k], k + 3) : G[`rock${k}_${l}`], M.rocks[k], Math.max(1, own.length)); im.count = 0; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.name = 'sp-rocks'; this.group.add(im); return im; }); this.meshes[k].own = own; }
      if (w.iceSpots) for (let k = 0; k < 5; k++) { const own = w.iceSpots.filter((r) => r.k === k); if (!own.length) continue; const im = new THREE.InstancedMesh(G[`rock${k}_${low ? 'b' : 'a'}`], M.iceRocks[k], own.length); own.forEach((r, i) => im.setMatrixAt(i, m.compose(p.set(r.x, r.y, r.z), q.setFromEuler(e.set(r.tx, r.ry, r.tz)), s.set(r.s, r.s * r.sy, r.s)))); im.castShadow = im.receiveShadow = true; im.name = 'sp-ice'; im.computeBoundingSphere(); this.group.add(im); }
      this.peb = []; const n = low ? 260 : 900;
      for (let k = 0; k < 2; k++) { const im = new THREE.InstancedMesh(lump(k ? 0.9 : 1.2, 40 + k), M.pebble, n); im.count = 0; im.castShadow = !low; im.receiveShadow = true; im.frustumCulled = false; im.name = 'sp-pebbles'; this.group.add(im); this.peb.push(im); }
      this.last.set(1e9, 0, 0); this.fill(null); });
  }
  /** cam null: everything in the low LOD (static shadow pass / first frame). */
  fill(cam) {
    const R2 = 30 * 30;
    for (const S of this.meshes) { let a = 0, b = 0, c = 0; for (const r of S.own) { const d = cam ? (r.x - cam.x) ** 2 + (r.z - cam.z) ** 2 : 1e4; if (d < R2 * (1 + r.s)) S[0].setMatrixAt(a++, r.m); else if (d < 1700 + 9000 * r.s * r.s) S[1].setMatrixAt(b++, r.m); else S[2].setMatrixAt(c++, r.m); } S[0].count = a; S[1].count = b; S[2].count = c; for (const m of S) m.instanceMatrix.needsUpdate = true; }
  }
  update(cam, blocked) {
    if (!this.meshes) return;
    if (cam.distanceToSquared(this.last) > 9) { this.last.copy(cam); this.fill(cam); }
    if (cam.distanceToSquared(this.lastP) > 0.8) {   // pebbles: hashed 2 m cells, shrinking to nothing at the edge of the disc
      this.lastP.copy(cam); const RAD = this.low ? 13 : 22, C = this.low ? 2.6 : 1.7, n = [0, 0], max = this.peb[0].instanceMatrix.count, m = _m, q = _q, e = _e, p = _p, s = _s;
      for (let i = Math.floor((cam.x - RAD) / C); i <= Math.floor((cam.x + RAD) / C); i++) for (let j = Math.floor((cam.z - RAD) / C); j <= Math.floor((cam.z + RAD) / C); j++) {
        let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; const r = (b) => ((h >>> b) & 255) / 255;
        for (let t = 0; t < 2; t++) {
          const x = (i + r(t * 8)) * C, z = (j + r(8 + t * 8)) * C, d = Math.hypot(x - cam.x, z - cam.z) / RAD; if (d > 1 || blocked(x, z, 0.1)) continue;
          const u = r(16 - t * 5), sz = (0.018 + 0.085 * u * u * u) * (1 - smooth((d - 0.72) / 0.28)); if (sz < 0.008) continue; const k = (h >> (4 + t)) & 1; if (n[k] >= max) continue;
          q.setFromEuler(e.set(r(3) * 6, r(11) * 6, 0)); m.compose(p.set(x, groundH(x, z) - sz * 0.25, z), q, s.set(sz, sz * 0.8, sz)); this.peb[k].setMatrixAt(n[k]++, m);
        }
      }
      for (let k = 0; k < 2; k++) { this.peb[k].count = n[k]; this.peb[k].instanceMatrix.needsUpdate = true; }
    }
  }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** Footpaths between doors, stations and places of work. */
export const WALKS = [[[0, -65], [2, -68], [3.4, -72], [1, -80], [2, -88]], [[3.6, -66.4], [1.4, -66], [-6, -70], [-7.4, -71.4]], [[-73.6, 0], [-76, 2.4], [-84, 9], [-97, 11.2]], [[-73.4, 1.4], [-73.8, 3.0]], [[0, 73], [0.6, 80], [-0.2, 84.5]], [[1.4, 73.2], [3.6, 73.0]], [[65, 0], [66, 1.5], [68.4, 1.6], [71, 1.7]], [[-91, -78], [-88, -81], [-87, -84]], [[-90, -90], [-94, -93], [-99, -91]], [[88, -58], [92, -61], [96.5, -62.5], [101, -60.4]], [[92, -61], [90, -66], [93, -71]], [[-100.6, 13.2], [-104, 15.4], [-107.6, 13], [-108, 8.6], [-105, 5.8], [-101, 7]], [[-101, 7], [-99.4, 8.2]], [[14.4, 97], [18, 96], [21, 92]], [[90, 55.5], [93, 50], [97, 49.8]], [[88, 60], [86, 65.4]], [[-44, -76], [-44, -80]], [[36, -68], [30, -72], [31, -75]], [[-22, 24], [-14, 24.4], [-9, 27]], [[-60, 72], [-66, 76], [-62, 80]], [[-1.2, -65.4], [-9, -64], [-17, -68], [-27, -73]], [[1.6, -65.6], [12, -63], [22, -66], [31, -70]], [[-8, -66], [-13, -61], [-18.4, -58]], [[-73.8, -1], [-74, -8], [-66, -14], [-58, -16]], [[1, 74], [9, 78], [16, 86]], [[-1, 74.4], [-9, 76], [-15, 71]], [[66, -1], [72, -8], [80, -10]]];
/** Strip of tracks draped on the ground. kind 'track' (wheel plates) | 'walk' (boot prints). */
export function trackStrip(w, M, kind, pts, wd, opt = {}) {
  const tile = opt.tile ?? (kind === 'track' ? 0.62 : 2.6), P = [], step = 0.45;
  for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / step)); for (let k = i === 1 ? 0 : 1; k <= n; k++) P.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]); }
  for (let s = 0; s < 6; s++) for (let i = 1; i < P.length - 1; i++) { P[i][0] = (P[i - 1][0] + P[i][0] * 2 + P[i + 1][0]) / 4; P[i][1] = (P[i - 1][1] + P[i][1] * 2 + P[i + 1][1]) / 4; }
  const Q = ((w._strips ||= {})[kind] ||= { pos: [], uv: [], nor: [], col: [], idx: [], l1: [] }), { pos, uv, nor, col, idx, l1 } = Q, base = pos.length / 3; let v = 0;
  P.forEach(([x, z], i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz_ = (b[0] - a[0]) / l; if (i) v += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]) / tile;
    const end = Math.min(1, Math.min(i, P.length - 1 - i) / 4), W = [-1, -0.62, 0, 0.62, 1];
    for (const q of W) { const px = x + nx * wd * 0.5 * q, pz = z + nz_ * wd * 0.5 * q; pos.push(px, meshH(px, pz) + 0.014, pz); uv.push(q * 0.5 + 0.5, v); nor.push(0, 1, 0); const al = (Math.abs(q) > 0.9 ? 0 : 1) * end * (opt.a ?? 1); col.push(0.72, 0.70, 0.655, al); l1.push(0, 0, 0, 255); }
    if (i) for (let q = 0; q < 4; q++) { const o = base + (i - 1) * 5 + q; idx.push(o, o + 1, o + 5, o + 1, o + 6, o + 5); }
  });
}
function finishStrips(w, M) {
  for (const [kind, { pos, uv, nor, col, idx, l1 }] of Object.entries(w._strips || {})) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('aL0', new THREE.BufferAttribute(new Uint8Array(l1.length), 4, true)); g.setAttribute('aL1', new THREE.BufferAttribute(new Uint8Array(l1), 4, true)); g.setIndex(idx);
  const m = new THREE.Mesh(g, M[kind]); m.renderOrder = 1; m.name = 'sp-track'; w.objects.add(m); }
  w._strips = null;
}

// ------------------------------------------------------------------ sky
/** Wheel and boot tracks: every road twice in each direction, side trips, footpaths between doors, stations and places of work. */
export function buildTracks(w, M) {
  const side = (P, o) => P.map(([x, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - (b[1] - a[1]) / l * o, z + (b[0] - a[0]) / l * o]; });
  const wander = (P, k) => { const o = []; let s = 0; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], dx = P[i][0] - ax, dz = P[i][1] - az, L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / 5)); for (let j = i === 1 ? 0 : 1; j <= n; j++) { const q = nz2(s * 0.05 + k * 7, k) * 1.7 * k; o.push([ax + dx * j / n - dz / L * q, az + dz * j / n + dx / L * q]); s += L / n; } } return o; };
  const wheels = (P, o, gauge = 1.12, wd = 0.40) => { for (const s of [-1, 1]) trackStrip(w, M, 'track', side(P, o + s * gauge), wd); };
  for (const [, ...P] of ROADS) { wheels(P, 0.55); wheels(P, -0.75, 1.12, 0.38); wheels(wander(P, 1.0), 0.1, 0.95, 0.34); wheels(wander(P, 1.3), 0, 1.2, 0.44); }
  for (const P of [[[-90, 6], [-97, 12], [-103, 19], [-112, 23]], [[-92, 30], [-97, 38], [-99, 41]], [[44, -72], [62, -74], [78, -66], [88, -58]], [[42, -92], [40, -78], [43, -67], [44, -54]], [[-60, -80], [-66, -90], [-62, -99], [-52, -104]], [[100, 74], [98, 64], [95, 58], [88, 60], [84, 54], [88, 47], [96, 50]], [[71, 52.5], [78, 52], [85, 50]], [[58, 40], [66, 37], [70, 33], [66.5, 26], [64, 16]], [[-82, 56], [-84, 66], [-98, 70], [-110, 72]], [[-82, 56], [-78, 76], [-86, 81], [-108, 84]], [[-78, 76], [-74, 98], [-90, 104], [-109, 106]], [[27, 84], [27, 78]], [[-30, -64], [-18, -66], [-8, -72], [6, -76], [20, -76]], [[-26, -74], [-14, -73], [-4, -66.5], [8, -69]], [[-36, -52], [-28, -58], [-20, -70], [-24, -80]], [[18, -62], [12, -70], [2, -78]], [[12, 74], [6, 80], [-6, 84], [-16, 80]], [[-96, 24], [-84, 26], [-76, 14]], [[86, 14], [80, 24], [66, 28]], [[-60, 4], [-78, 8], [-80, 22], [-70, 34]], [[0, -78], [8.6, -78.5], [14, -76]]]) wheels(P, 0);
  for (const P of WALKS) trackStrip(w, M, 'walk', P, 0.62);
  finishStrips(w, M);
}

export class SpaceSky {
  constructor(w) {
    const G = this.group = new THREE.Group(); w.objects.add(G); this.w = w;
    const milky = new THREE.Mesh(new THREE.SphereGeometry(1050, 48, 24), new THREE.MeshBasicMaterial({ map: tex('milky', 'c', { aniso: 4 }), side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, color: 0x000000 }));
    milky.rotation.set(0.9, 2.2, 0.5); milky.renderOrder = -20; milky.frustumCulled = false; G.add(milky); this.milky = milky;
    // stars: fixed brightness (no air, no twinkle), realistic magnitude and colour spread
    const g = mulberry32(5), n = 3600, pos = new Float32Array(n * 3), dat = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const y = g() * 2 - 1, a = g() * 6.283, r = Math.sqrt(1 - y * y); pos.set([Math.cos(a) * r * 1000, y * 1000, Math.sin(a) * r * 1000], i * 3); const mag = Math.pow(g(), 5.5), t = g(); dat.set([t < 0.2 ? 0.75 : 1, t < 0.2 ? 0.85 : t > 0.85 ? 0.82 : 0.96, t < 0.2 ? 1 : t > 0.85 ? 0.62 : 0.95, 0.10 + 2.6 * mag], i * 4); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('aD', new THREE.BufferAttribute(dat, 4));
    this.stars = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 }, uPx: { value: 1 } },
      vertexShader: 'attribute vec4 aD; uniform float uPx; varying vec4 vD; void main(){ vD = aD; gl_PointSize = uPx * (1.5 + 1.5 * smoothstep(0.5, 2.4, aD.a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uK; varying vec4 vD; void main(){ vec2 d = gl_PointCoord - 0.5; float a = exp(-dot(d, d) * 14.0); gl_FragColor = vec4(vD.rgb * vD.a * uK * a, 1.0); }' }));
    this.stars.renderOrder = -19; this.stars.frustumCulled = false; G.add(this.stars);
    // the Earth: photo disc, lit by the site's sun, thin blue limb
    this.earthDir = new THREE.Vector3(-0.50, 0.50, 0.70).normalize();
    const er = 62; this.earth = new THREE.Mesh(new THREE.PlaneGeometry(er * 2.3, er * 2.3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { tE: { value: tex('earth', 'c', { aniso: 4 }) }, uS: { value: new THREE.Vector3(0, 0, 1) }, uK: { value: 1.5 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tE; uniform vec3 uS; uniform float uK; varying vec2 vUv;
        void main(){ vec2 p = (vUv - 0.5) * 2.3; float r = length(p); vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r * r)));
          float l = dot(n, uS), day = smoothstep(-0.10, 0.26, l), lim = smoothstep(1.0, 0.988, r);
          vec3 e = texture2D(tE, clamp(p * 0.5 + 0.5, 0.0, 1.0)).rgb; e = pow(e, vec3(0.92)) * 1.35 * day;
          e += vec3(0.16, 0.34, 0.75) * pow(1.0 - n.z, 3.0) * day * 0.55;
          float at = exp(-max(0.0, r - 1.0) * 46.0) * (1.0 - lim) * smoothstep(-0.25, 0.45, dot(normalize(vec3(p, 0.0)), uS) + 0.2);
          vec3 c = e * lim + vec3(0.20, 0.42, 0.95) * at * 0.8; gl_FragColor = vec4(c * uK, max(lim, at));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }));
    this.earth.renderOrder = -18; this.earth.frustumCulled = false; G.add(this.earth); this.earth.position.copy(this.earthDir).multiplyScalar(900);
    // the sun: a small, blinding disc with a visor glare (hidden behind anything solid)
    const spr = (c, s, o = 1) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: o })); q.scale.setScalar(s); q.renderOrder = -17; G.add(q); return q; };
    this.sunCore = spr(new THREE.Color(60, 58, 54), 34); this.sunHalo = spr(new THREE.Color(1.0, 0.95, 0.86), 300, 0.5); { const h = document.createElement('canvas'); h.width = h.height = 256; const c = h.getContext('2d'), I = c.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const r = Math.min(1, Math.hypot(x - 127.5, y - 127.5) / 127.5), v = 255 * Math.pow(1 - r, 3.2) * (0.25 + 0.75 * Math.exp(-r * 6)), k = (y * 256 + x) * 4; I.data[k] = I.data[k + 1] = I.data[k + 2] = v; I.data[k + 3] = 255; } c.putImageData(I, 0, 0); this.sunHalo.material.map = new THREE.CanvasTexture(h); }
    const fl = document.createElement('canvas'); fl.width = fl.height = 256; { const c = fl.getContext('2d'); c.translate(128, 128); for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); const gr = c.createLinearGradient(-128, 0, 128, 0); gr.addColorStop(0, 'rgba(255,250,240,0)'); gr.addColorStop(0.5, 'rgba(255,250,240,0.34)'); gr.addColorStop(0.5 - 0.2, 'rgba(255,250,240,0.05)'); gr.addColorStop(0.5 + 0.2, 'rgba(255,250,240,0.05)'); gr.addColorStop(1, 'rgba(255,250,240,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(-128, 0); c.lineTo(0, -1.6); c.lineTo(128, 0); c.lineTo(0, 1.6); c.fill(); } }
    this.sunFlare = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fl), color: new THREE.Color(1.5, 1.45, 1.35), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false })); this.sunFlare.scale.setScalar(300); this.sunFlare.renderOrder = 20; G.add(this.sunFlare);
    this.vis = 0; this.visT = 0;
  }
  /** o: { sunDir, sun (0/1 disc visible), stars, milky } */
  set(o) {
    this.sunHidden = false; this.sunDir = o.sunDir.clone().normalize(); for (const s of [this.sunCore, this.sunHalo, this.sunFlare]) { s.position.copy(this.sunDir).multiplyScalar(940); s.visible = !!o.sun; }
    this.stars.material.uniforms.uK.value = o.stars; this.milky.material.color.setScalar(o.milky); this.earth.material.uniforms.uK.value = o.earth ?? 1.5;
    // sun direction in the disc's own frame (x right, y up, z towards us)
    const z = this.earthDir.clone().negate(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), l = o.earthSun || this.sunDir; this.earth.material.uniforms.uS.value.set(l.dot(x), l.dot(y), l.dot(z)).normalize();
    this.earth.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }
  update(dt, g) {
    const cam = g.camera; this.group.position.copy(cam.position); this.stars.material.uniforms.uPx.value = g.renderer.getPixelRatio() * Math.max(1, window.innerHeight / 900);
    if (!this.sunFlare.visible && !this.sunCore.visible) return;
    this.visT -= dt; if (this.visT <= 0) { this.visT = 0.08; const d = this.sunDir, h = g.phys.raycast(cam.position.x, cam.position.y, cam.position.z, d.x, d.y, d.z, 160); this.want = h && !(h.box?.mat === 'glass') ? 0 : 1; this.sunHidden = !this.want; }
    this.vis += ((this.want ?? 0) - this.vis) * Math.min(1, dt * 9); cam.getWorldDirection(_p); const f = Math.max(0, _p.dot(this.sunDir)); this.sunFlare.material.opacity = this.vis * (0.25 + 0.75 * Math.pow(f, 6)); this.sunHalo.material.opacity = 0.62 * this.vis;
  }
}
