// ============================================================
// GREYZONE — 旧第七物流区画: ash that lies thick at four more places (北検問所 · 管理棟 · 給油所 · コンテナヤード), as before 車庫 (src/maps/near-yards.js), and the platform of 貨物駅.
//   ashWork(w)   while the map is built: one lamp in or over each door, one big shape beside the way
//   lessAsh(x, z)   how much the painted layer (src/ash.js) steps back where the thick one lies
//   ashYards(w)  w.settle
// Where wheels and feet go the paving shows; at walls, kerbs and in the lee of things ash lies a hand deep. Off in 画質「低」 and on phones.
// ============================================================
import { blanket, caps, Field } from './blanket.js';
import { tops } from './blanket-yards.js';
import { townLights } from './town-models.js';
import { power, lantern } from './near-yards.js';
import { cartons } from './cartons.js';

const NC = { collide: false }, sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const POST = [-14, -167, 20, -136], HALL = [76.5, -79.76, 107.5, -63], FUEL = [84, 84, 124, 113.7], BOXES = [-116, 8, -76.5, 46.5];
const ALL = [POST, HALL, FUEL, BOXES];
export const lessAsh = (x, z) => { let k = 0; for (const r of ALL) if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) k = Math.max(k, Math.min(1, Math.min(x - r[0], r[2] - x, r[3] - z, r === HALL ? 9 : z - r[1]) / 2)); return 0.28 * k; };

export function ashWork(w) {
  if (!w.props.on) return; const L = townLights(w), g = (x, z) => w.traces.ground?.(x, z) || 0;
  // 北検問所: one of the two tubes over the lanes never went out
  w.B(2.42, 5.105, -154.12, 3.58, 5.138, -153.88, 'tlamp', NC); L.day(3, 4.95, -154, 15, 17);
  // 管理棟: the hall behind the open door
  w.B(92.2, 2.80, -81.3, 92.8, 2.86, -81.1, 'tlamp', NC); w.B(92.48, 2.86, -81.22, 92.52, 3.7, -81.18, 'paint', { ...NC, color: '#3c4143' }); L.spot(92.5, 2.66, -81.2, 18, 17);
  // 給油所: the shop
  w.B(103.42, 4.905, 106.88, 104.58, 4.938, 107.12, 'tlamp', NC); L.day(104, 4.75, 107, 15, 17); L.day(104.5, 2.75, 115.6, 7, 11); w.B(104.2, 2.86, 115.5, 104.8, 2.92, 115.7, 'tlampD', NC); w.B(104.48, 2.92, 115.58, 104.52, 3.4, 115.62, 'paint', { ...NC, color: '#3c4143' });
  // … and by the door the lamp on a tripod they loaded by, with its generator
  power(w, [87.2, 0, -78.2, 0.2], [88.9, 0, -78.6], [92, -75]);
  // コンテナヤード: a lantern someone left on a load, and what was being loaded when the work stopped
  lantern(w, -91.6, g(-91.75, 37.95) + 0.95, 37.82, 13, 14); cartons(w, [{ x: -90.2, z: 38.0, y: g(-90.2, 38.0) + 0.15, nx: 2, ny: 4, nz: 2, q: 0, seed: 5, gone: 2 }, { x: -91.75, z: 37.95, y: g(-91.75, 37.95) + 0.15, nx: 2, ny: 2, nz: 2, q: 0, seed: 9, gone: 1 }]); for (const [x, z] of [[-90.2, 38.0], [-91.75, 37.95]]) w.solid('pallet', x, g(x, z), z, 0, {}, true);
  // 貨物駅: a tube over the platform
  w.B(-84.6, 4.205, 125.28, -83.4, 4.238, 125.52, 'tlamp', NC); L.day(-84, 4.05, 125.4, 15, 18);
}

/** walls: [axis, where, from, to, side the ash lies on] · clear(x, z, F) → 0 … 1 · roof: rectangles nothing fell into, only blown in from the sides · boxes: the same with one open end, at the greater x */
function yard(w, R, { tracks, walls = [], inside = [], roof = [], boxes = [], clear, rim = R, step = 0.26, k = 0 }) {
  const F = new Field(w); tracks(F); F.things(...R);
  return blanket(w, { x0: R[0], z0: R[1], x1: R[2], z1: R[3], step, kind: 'ash', depth: (x, z) => {
    for (const r of inside) if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return -1; const q = F.near(x, z); if (q <= 0) return -0.02;
    let d = 0.036 + k + 0.055 * (F.n(x, z, 3.6) - 0.46) + 0.020 * (F.n(x, z, 1.0, 1) - 0.5); d -= 0.060 * sm(0.50, 0.74, F.n(x, z, 5.4, 2)); if (clear) d -= 0.07 * clear(x, z, F);
    for (const r of roof) { const e = Math.min(x - r[0], r[2] - x, z - r[1], r[3] - z); if (e > -1) d -= 0.10 * sm(-1, 1.8, e + 1.2 * (F.n(x, z, 1.3, 27) - 0.5)); }
    for (const b of boxes) if (x > b[0] && x < b[2] && z > b[1] && z < b[3]) return b[2] - x > 2.2 ? -1 : F.driven(x, z, d - 0.03 - 0.12 * sm(0.2, 1.7, b[2] - x + 0.7 * (F.n(x, z, 0.9, 28) - 0.5)));
    for (const [ax, f, a, b, s] of walls) { const u = ax === 'x' ? x : z, v = ((ax === 'x' ? z : x) - f) * s; if (v > -0.05 && v < 3 && u > a - 0.3 && u < b + 0.3) d += (0.09 + 0.16 * F.n(u, f, 1.7, 3)) * Math.exp(-Math.max(0, v) / (0.34 + 0.3 * F.n(u, f, 2.9, 4))) * sm(-0.3, 0.7, Math.min(u - a, b - u)); }
    if (q < 1.3) d += 0.16 * Math.exp(-q / 0.30) * (0.4 + 1.1 * F.n(x, z, 0.6, 8)); d -= 0.10 * (1 - sm(0, 2.6, Math.min(x - rim[0], z - rim[1], rim[2] - x, rim[3] - z))); return F.driven(x, z, d); } });
}

export function ashYards(w) {
  if (!w.props.on) return;
  yard(w, POST, { roof: [[-7.6, -159, 13, -149]], inside: [[6.9, -157.1, 11.1, -152.9]], walls: [['x', -152.88, 6.9, 11.1, 1], ['z', 11.12, -157, -153, 1]], clear: (x, z, F) => sm(5.6, 3.6, Math.abs(x) + 0.9 * (F.n(x, z, 1.3, 30) - 0.5)),
    tracks: (F) => F.wheels([[-3.0, -130], [-3.0, -146], [-3.1, -160], [-2.0, -172]], { gauge: 1.8, wd: 0.5, k: 1, ridge: 0.018, bed: 0.002 }).wheels([[3.4, -130], [3.2, -142], [3.0, -160], [2, -172]], { gauge: 1.7, wd: 0.46, k: 0.85, ridge: 0.014, bed: 0.003 }).feet([[2.2, -134], [2.4, -146], [2.6, -158]], { wd: 1.2, k: 0.9, bed: 0.002 }).feet([[3.4, -147], [6.0, -152.4], [6.2, -155]], { wd: 0.9, k: 0.85, bed: 0.003 }) });
  yard(w, HALL, { rim: [HALL[0], -999, HALL[2], HALL[3]], walls: [['x', -79.72, 78.8, 91.2, 1], ['x', -79.72, 93.8, 105.2, 1]],
    tracks: (F) => F.wheels([[72, -66.4], [82, -66.6], [90, -68], [100, -68.4], [112, -67.6]], { gauge: 1.7, wd: 0.5, k: 1, ridge: 0.018, bed: 0.002 }).feet([[92.5, -80], [92.2, -76.4], [91.4, -71], [90.2, -62]], { wd: 1.5, k: 0.95, bed: 0.002 }).feet([[92.8, -78.6], [97, -75.8], [100.6, -70], [101, -62]], { wd: 0.8, k: 0.8, bed: 0.003 }) });
  yard(w, FUEL, { rim: [FUEL[0], FUEL[1], FUEL[2], 999], roof: [[93, 98, 115, 110]], walls: [['x', 113.86, 97, 103.4, -1], ['x', 113.86, 105.6, 111, -1]], clear: (x, z, F) => sm(5.2, 3.2, Math.abs(x - 104) + 0.9 * (F.n(x, z, 1.3, 30) - 0.5)),
    tracks: (F) => F.wheels([[103.0, 78], [102.6, 90], [101.8, 98], [104, 108], [112, 111.4], [128, 110]], { gauge: 1.7, wd: 0.5, k: 1, ridge: 0.018, bed: 0.002 }).wheels([[106.6, 78], [107.0, 90], [110.4, 97], [110.6, 107], [108, 112]], { gauge: 1.6, wd: 0.44, k: 0.85, ridge: 0.014, bed: 0.003 }).wheels([[82, 94], [92, 95.6], [100, 95], [110, 95.4], [126, 94]], { gauge: 1.8, wd: 0.5, k: 0.8, ridge: 0.014, bed: 0.003 }).feet([[104.5, 114], [104.3, 108], [104.6, 98], [104, 88]], { wd: 1.2, k: 0.9, bed: 0.002 }) });
  yard(w, BOXES, { step: 0.3, k: 0.026, boxes: [[-87.1, 24.7, -81, 27.3], [-93.1, 38.7, -87, 41.2]], walls: [['x', 38.78, -112, -100, -1], ['x', 38.78, -93, -87, -1], ['x', 27.22, -87, -81, 1], ['x', 24.78, -87, -81, -1], ['x', 17.2, -86.6, -74.4, 1], ['x', 7.24, -112, -106, 1]],
    tracks: (F) => F.wheels([[-93.4, 31.6], [-88, 31.4], [-82, 31.8], [-72, 32]], { gauge: 0.95, wd: 0.32, k: 1, ridge: 0.022, bed: 0.002 }).wheels([[-94, 31.4], [-98, 30], [-101, 24], [-101, 10], [-100, 0]], { gauge: 0.95, wd: 0.32, k: 0.9, ridge: 0.018, bed: 0.003 }).wheels([[-70, 21], [-84, 20.8], [-94, 20.6], [-120, 20.8]], { gauge: 1.9, wd: 0.5, k: 0.95, ridge: 0.018, bed: 0.002 }).wheels([[-70, 33.6], [-86, 33.4], [-104, 33.8], [-120, 33]], { gauge: 1.9, wd: 0.5, k: 0.8, ridge: 0.014, bed: 0.003, old: 0.2 }) });
  const L = []; for (const R of ALL) for (const [a, b, c, d, y, m] of tops(w, R, /^(pallet|load_|barrier|drum|crate|sandbags|tyres|cable_reel)/)) if (y > 0.25 && Math.min(c - a, d - b) > 0.25) { const e = /drum/.test(m) ? 0.16 * (c - a) : 0.02; L.push([a + e, b + e, c - e, d - e, y - 0.006, 0.026]); }; caps(w, 'ash', L);
}
