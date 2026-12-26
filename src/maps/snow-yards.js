// ============================================================
// GREYZONE — 北方研究施設: thick snow at five more places (正門 · 検疫テント · 第一倉庫 · 宿舎 · 構内道路), as before 本館 (src/maps/near-yards.js).
//   snowWork(w)   while the map is built: one lamp in or over each door, one big shape beside the way
//   lessSnow(x, z)   how much the painted layer (src/ash.js) steps back where the thick one lies
//   snowYards(w)  w.settle
// Trodden and driven ways are grey and packed, the snow beside them is deep, with a bank between. Off in 画質「低」 and on phones.
// ============================================================
import { blanket, blanketH, clods, Field } from './blanket.js';
import { townLights } from './town-models.js';
import { power, lantern, cords } from './near-yards.js';
import { caps, crown, icicles } from './blanket.js';
import { lying } from './blanket-yards.js';

const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const GATE = [-17, 86, 18, 109.4], TENTS = [-88, 56.5, -57.4, 86.5], STORE = [-92, -27.82, -50.5, -8], DORM = [-96, -85.72, -58, -62], ROAD = [-63.5, -13, -33, 30];
/** What the plough pushed together: as high as it looks, one can lie behind it. x, z, half sizes, height */
export const PILES = [[-54.2, 24.4, 2.9, 1.8, 1.30], [-85.4, -14.0, 3.0, 1.8, 1.25]];
const ALL = [GATE, TENTS, STORE, DORM, ROAD], CANVAS = [[-69.5, 62.5, -62.5, 67.5], [-69.5, 79.5, -62.5, 84.5], [-86.5, 62.5, -79.5, 67.5], [-86.5, 79.5, -79.5, 84.5]];
export const lessSnow = (x, z) => { let k = 0; for (const r of ALL) if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) k = Math.max(k, Math.min(1, Math.min(x - r[0], r[2] - x, r[3] - z, r === STORE || r === DORM ? 9 : z - r[1]) / 2.5)); return 0.42 * k; };

export function snowWork(w) {
  if (!w.props.on) return; const L = townLights(w), G = (x, z) => w.traces.ground?.(x, z) || 0;
  power(w, [5.95, G(5.95, 97.3), 97.3, 0.1], [5.7, G(5.7, 98.6), 98.6], [4.2, 104]);      // 守衛所: a lamp on a tripod, with its generator
  lantern(w, -76.75, G(-76.4, 71.2) + 0.722, 71.25, 9, 11);      // 検疫テント: a lantern on the table where names were taken
  /* 第一倉庫: no lamp. A sheet of the roof has come down behind the gate (src/maps/facility.js), the sky stands in the hole */ L.day(-77.4, 4.6, -31.8, 15, 17, true);
  L.spot(-74, 2.55, -86.9, 11, 14); w.B(-74.3, 2.66, -87.0, -73.7, 2.72, -86.8, 'tlamp', { collide: false }); w.B(-74.02, 2.72, -86.92, -73.98, 3.4, -86.88, 'paint', { collide: false, color: '#3c4143' });      // 宿舎: the hall
  L.spot(-61.7, 2.1, 3.0, 5, 9); w.B(-61.76, 2.12, 2.94, -61.64, 2.24, 3.06, 'tlamp', { collide: false }); w.B(-61.71, 2.24, 2.99, -61.69, 2.56, 3.01, 'paint', { collide: false, color: '#1c1d1e' });      // the open container by the road
  for (const [x, z, rx, rz, h] of PILES) w.late(() => { w.phys.addBox(x - rx * 0.52, 0, z - rz * 0.52, x + rx * 0.52, h * 0.85, z + rz * 0.52, 'dirt').pile = 1; });      // (they stand on level ground)
  w.solid('miltruck', -70.4, G(-70.4, -15.5), -15.5, Math.PI / 2, { snow: 0.95 });      // never unloaded
}

/** walls: [axis, where, from, to, side the snow lies on] · banks: [axis, where, from, to, how high] · clear(x, z, F) → 0 … 1 */
function yard(w, R, { tracks, walls = [], banks = [], inside = [], clear, rim = R, step = 0.27, k = 1 }) {
  const F = new Field(w); tracks(F); F.things(...R);
  blanket(w, { x0: R[0], z0: R[1], x1: R[2], z1: R[3], step, kind: 'snow', depth: (x, z) => {
    for (const r of inside) if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return -1; const q = F.near(x, z); if (q <= 0) return -0.02;
    let d = k * (0.15 + 0.045 * (F.n(x, z, 4.6) - 0.42)) + 0.012 * (F.n(x, z, 0.9, 1) - 0.5); { const u = x * 0.80 + z * 0.60, v = z * 0.80 - x * 0.60, r = F.n(u, v * 0.30, 0.62, 21) * 0.65 + F.n(u, v * 0.42, 1.5, 22) * 0.55; d += 0.016 * (sm(0.42, 0.66, r) - 0.45); } for (const [px, pz, rx, rz, ph] of PILES) { const e = Math.hypot((x - px) / rx, (z - pz) / rz) + 0.22 * (F.n(x, z, 0.8, 41) - 0.5); if (e < 1.25) d = Math.max(d, ph * (1 - sm(0.12, 1.16, e)) * (0.90 + 0.22 * F.n(x, z, 0.9, 42))); }
    if (clear) d -= 0.18 * clear(x, z, F);
    for (const [ax, f, a, b, h] of banks) { const u = ax === 'x' ? x : z, v = (ax === 'x' ? z : x) - f; if (Math.abs(v) < 2 && u > a && u < b) d += h * (0.12 + 0.26 * F.n(u, f, 2.1, 31)) * Math.exp(-(((v - 0.5 * (F.n(u, f, 1.4, 32) - 0.5)) / 0.62) ** 2)) * sm(0, 1.6, Math.min(u - a, b - u)); }
    for (const [ax, f, a, b, s] of walls) { const u = ax === 'x' ? x : z, v = ((ax === 'x' ? z : x) - f) * s; if (v > -0.05 && v < 4 && u > a - 0.3 && u < b + 0.3) d += (0.20 + 0.30 * F.n(u, f, 2.3, 3)) * Math.exp(-((Math.max(0, v) / (0.7 + 0.6 * F.n(u, f + 3, 3.1, 4))) ** 1.35)) * sm(-0.3, 0.8, Math.min(u - a, b - u)); }
    if (q < 1.6) d += 0.18 * Math.exp(-q / 0.34) * (0.6 + 0.8 * F.n(x, z, 0.7, 8)); d -= 0.26 * (1 - sm(0, 3.2, Math.min(x - rim[0], z - rim[1], rim[2] - x, rim[3] - z))); return F.driven(x, z, d); } });
  const C = [], h = (i, n) => w.hash(i, n, 43 + R[0]); banks.forEach(([ax, f, a, b], j) => { for (let i = 0; i < (b - a) * 1.6; i++) { const u = a + (b - a) * h(i, 2 + j * 7), v = f + (h(i, 5 + j) - 0.5) * 2.2, x = ax === 'x' ? u : v, z = ax === 'x' ? v : u; if (F.near(x, z) > 0.2) C.push([x, blanketH(w.blankets, x, z) + w.traces.ground(x, z), z, 0.02 + 0.055 * h(i, 3) ** 2, h(i, 4) < 0.3 ? 0.6 : 0]); } }); clods(w, 'snow', C); return F;
}

export function snowYards(w) {
  if (!w.props.on) return;
  // 正門: the road was kept open to the last; what the plough pushed aside stayed
  yard(w, GATE, { rim: [GATE[0], GATE[1], GATE[2], 999], banks: [['z', -5.4, 86, 109, 1], ['z', 5.35, 86, 94.6, 1], ['z', 5.5, 106.4, 109.4, 0.8]], walls: [['x', 99.36, 6.4, 11.6, -1], ['z', 11.62, 99.4, 104.6, 1], ['x', 104.64, 6.4, 11.6, 1]], inside: [[6.35, 99.35, 11.65, 104.65]],
    clear: (x, z, F) => sm(5.3, 3.9, Math.abs(x) + 0.7 * (F.n(x, z, 1.1, 30) - 0.5)),
    tracks: (F) => F.wheels([[-1.5, 116], [-1.6, 104], [-1.9, 94], [-1.8, 80]], { gauge: 1.9, wd: 0.55, k: 1, ridge: 0.03, bed: 0.008 }).wheels([[2.1, 116], [2.0, 104], [2.2, 92], [2.0, 80]], { gauge: 1.8, wd: 0.5, k: 0.8, ridge: 0.025, bed: 0.012, old: 0.25 }).feet([[5.9, 103], [4.6, 102.6], [3.4, 99], [3.4, 90], [3.2, 80]], { wd: 1.1, k: 0.9, bed: 0.055 }).feet([[5.9, 103], [4.6, 104.4], [3.6, 108], [3.0, 116]], { wd: 0.9, k: 0.85, bed: 0.055 }).feet([[4.6, 101], [5.0, 98.4], [5.2, 96.6], [6.0, 96.5], [6.7, 97.2]], { wd: 1.7, k: 1, bed: 0.03 }) });
  // 検疫テント: a ring trodden from door to door
  yard(w, TENTS, { inside: CANVAS, walls: CANVAS.flatMap((r) => [['x', r[3], r[0], r[0] + 2.6, 1], ['x', r[3], r[2] - 2.6, r[2], 1], ['x', r[1], r[0], r[2], -1], ['z', r[0], r[1], r[3], -1], ['z', r[2], r[1], r[3], 1]]), clear: (x, z, F) => 0.75 * sm(5.2, 2.6, Math.hypot(x + 75.4, (z - 71.2) * 1.3) + 1.6 * (F.n(x, z, 1.7, 30) - 0.5)),
    tracks: (F) => F.wheels([[-72.4, 52], [-73.2, 60], [-74.6, 66], [-76.6, 69.4]], { gauge: 1.5, wd: 0.45, k: 0.95, ridge: 0.05, bed: 0.012 }).feet([[-83, 66.8], [-82.8, 69.2], [-78, 70.2], [-72, 70.0], [-67, 69.6], [-66, 66.8]], { wd: 1.3, k: 0.95, bed: 0.055 }).feet([[-74.4, 72], [-75.6, 77], [-75.4, 88]], { wd: 1.3, k: 0.9, bed: 0.055 }).feet([[-83, 85.6], [-78, 86.0], [-70, 86.0], [-66, 85.4]], { wd: 1.0, k: 0.85, bed: 0.055 }).feet([[-71, 71.4], [-67.4, 74.4], [-57, 75.0]], { wd: 1.1, k: 0.85, bed: 0.055 }) });
  // 第一倉庫: the lorries' way to the gate
  yard(w, STORE, { rim: [STORE[0], -999, STORE[2], STORE[3]], walls: [['x', -27.84, -92, -83.4, 1], ['x', -27.84, -76.6, -71, 1], ['x', -27.84, -69, -63.9, 1], ['z', -63.86, -34, -27.9, 1]], banks: [['x', -19.6, -92, -73.6, 1], ['x', -19.6, -67.4, -50.5, 1]], clear: (x, z, F) => Math.max(sm(4.0, 2.7, Math.abs(z + 23) + 0.8 * (F.n(x, z, 1.1, 30) - 0.5)), 1.3 * sm(4.4, 2.6, Math.abs(x + 80) + 1.2 * (F.n(x, z, 1.3, 33) - 0.5)) * sm(-20, -23, z)),      // … and into the gate
    tracks: (F) => F.wheels([[-46, -22.4], [-62, -22.4], [-72, -22.8], [-78, -25.2], [-80, -29], [-80, -34]], { gauge: 1.9, wd: 0.55, k: 1, ridge: 0.05, bed: 0.010 }).wheels([[-46, -24.4], [-70, -24.4], [-94, -23.6]], { gauge: 1.8, wd: 0.5, k: 0.85, ridge: 0.035, bed: 0.014, old: 0.3 }).feet([[-70, -28], [-69.6, -25.6], [-66, -20.6], [-60, -17], [-50, -13]], { wd: 1.0, k: 0.9, bed: 0.055 }).feet([[-70, -28], [-71.4, -25.6], [-78, -25.4]], { wd: 0.9, k: 0.8, bed: 0.055 }) });
  // 宿舎: one way to the door, one along the wall
  yard(w, DORM, { rim: [DORM[0], -999, DORM[2], DORM[3]], walls: [['x', -85.77, -92.2, -83.8, 1], ['x', -85.77, -75.9, -74.9, 1], ['x', -85.77, -73.1, -67.8, 1], ['z', -67.82, -91, -85.8, 1]],
    tracks: (F) => F.feet([[-74, -86], [-74.2, -82.6], [-73.2, -77], [-73.4, -70], [-74, -58]], { wd: 1.5, k: 0.97, bed: 0.055 }).feet([[-74.3, -83.6], [-76.6, -83.5], [-78.0, -84.4], [-79.6, -85.2]], { wd: 1.15, k: 0.95, bed: 0.055 }).feet([[-74.2, -84.5], [-71.2, -84.7]], { wd: 1.5, k: 0.95, bed: 0.055 }).feet([[-74.4, -81.6], [-80, -79.4], [-88, -80.4], [-98, -80]], { wd: 0.8, k: 0.8, bed: 0.055 }).feet([[-73.2, -78], [-68, -73], [-60, -68], [-54, -65]], { wd: 1.1, k: 0.88, bed: 0.055 }) });
  // 構内道路: ploughed, driven, snowed on again
  yard(w, ROAD, { step: 0.3, banks: [['z', -50.7, -13, 30, 0.9], ['z', -43.2, -13, 0.5, 0.9], ['z', -43.2, 8, 30, 0.9]], clear: (x, z, F) => sm(4.0, 2.7, Math.abs(x + 47) + 0.8 * (F.n(x, z, 1.1, 30) - 0.5)),
    tracks: (F) => F.wheels([[-48.4, 42], [-48.3, 20], [-48.4, 0], [-48.6, -20]], { gauge: 1.9, wd: 0.55, k: 1, ridge: 0.035, bed: 0.008 }).wheels([[-45.5, 42], [-45.4, 16], [-45.4, -20]], { gauge: 1.8, wd: 0.5, k: 0.85, ridge: 0.03, bed: 0.014, old: 0.3 }).wheels([[-48, 14], [-50.6, 8], [-55, 5.4]], { gauge: 1.6, wd: 0.42, k: 0.8, ridge: 0.05, bed: 0.02, old: 0.2 }).feet([[-46, 12], [-41, 8], [-34, 9.6], [-28, 10]], { wd: 1.2, k: 0.9, bed: 0.055 }).feet([[-50, 9], [-55, 8.2], [-60, 5.2]], { wd: 0.9, k: 0.85, bed: 0.055 }) });
  // roof edges, steps, what stands about
  const L = [[-92.18, -86.7, -67.82, -85.76, 7.11, 0.30], [-91.95, -84.52, -84, -84.40, 4.69, 0.05], [-91.9, -85.9, -84.1, -84.5, 3.69, 0.09]]; { const n = Math.ceil(3.7 / 0.24), x = -84 + n * 0.32; for (let i = 0; i < n; i++) if (i > 0) L.push([x - (i + 1) * 0.32 + 0.01, -85.76, x - i * 0.32 - 0.02, -84.63, 3.7 * (i + 1) / n - 0.004, 0.035 + 0.03 * w.hash(i, 7)]); }
  crown(w, 'snow', ALL.flatMap((R) => lying(w, R, /^(pallet|load_|barrier|sandbags|drum|cratestack|longtable|board|gascyl|cratemil)/)), { h: (m) => (m === 'longtable' ? 0.03 : /drum|gascyl/.test(m) ? 0.06 : 0.085) });
  caps(w, 'snow', L); cords(w); icicles(w, [[-92.15, -85.75, -67.85, -85.75, 7.12, 0.42]]);
}
