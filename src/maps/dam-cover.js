// ============================================================
// GREYZONE — 灰沢ダム: something to hide behind on the long sight lines.
//  Galleries (every 8–12 m, on alternate sides: about 0.9 m stay free to walk), river banks, road bridge, upper east road, the plaza before the
//  power station. Everything here has a reason to stand where it stands: flood defence, road works, a checkpoint, what the river brought down.
//  Called after the buildings and before the plants are laid out, so that grass keeps clear of it.
// ============================================================
import { mulberry32 } from '../noise.js';
import { At, sandbags } from './dam-items.js';
import { groundY, riverX, GAL_LO, GAL_UP } from './dam-terrain.js';

const PI = Math.PI;

export function layCover(w, K) {
  const R = mulberry32(8812), was = K.region;
  const box = (x, z, hx, hz, y0, h, mat = 'concrete', surface) => { w.B(x - hx, y0, z - hz, x + hx, y0 + h, z + hz, mat, { visible: false, ...(surface ? { surface } : {}) }); K.cov(x - hx, z - hz, x + hx, z + hz, h < 1.35); };

  // ---- inspection galleries: 2 m wide, z 32…34. side −1 = river side (over the gutter), +1 = lake side
  const bags = (x, y, side, rows = 6) => { const zc = side < 0 ? 32.56 : 33.44; sandbags(new At(K, x, y, zc, PI / 2), 1.05, rows, R); box(x + 0.17, zc, 0.21, 0.52, y, rows * 0.142, 'concrete', 'dirt'); };
  const cases = (x, y, side) => {      // stacked core boxes from the boring survey: long flat wooden trays with rope handles
    const zc = side < 0 ? 32.52 : 33.46, W = K.b('plank'); for (let i = 0; i < 6; i++) { const q = (R() - 0.5) * 0.05, a = PI / 2 + (R() - 0.5) * 0.05, c = ['#8d7552', '#7c6748', '#99815c'][i % 3]; W.obox(x + q, y + 0.02 + i * 0.165, zc, 0.98, 0.15, 0.5, a, c); W.obox(x + q, y + 0.165 + i * 0.165, zc, 0.94, 0.012, 0.46, a, '#4c3e2a'); for (const s of [-1, 1]) K.b('solid').tube([[x + q - 0.09, y + 0.12 + i * 0.165, zc + s * 0.5], [x + q, y + 0.05 + i * 0.165, zc + s * 0.535], [x + q + 0.09, y + 0.12 + i * 0.165, zc + s * 0.5]], 0.009, '#b3a77f', 4); }
    new At(K, x, y, zc, 0).shade(0, 0, 0.62, 1.1, 0.7); box(x, zc, 0.27, 0.5, y, 1.02, 'wood'); };
  K.region = 'vol:gu'; bags(1.6, GAL_UP, -1); cases(13.6, GAL_UP, 1); bags(-21.2, GAL_UP, -1, 7);
  K.region = 'vol:gl'; cases(-13.8, GAL_LO, -1); bags(15.4, GAL_LO, -1); bags(-7.4, GAL_LO, 1); K.region = was;

  // ---- outside: barriers, and boulders the floods have left along the river
  const barrier = (x, z, yaw, tint = '#a9b4c0') => { const y = groundY(x, z) - 0.02, c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)); K.prop('concrete_road_barrier_02', x, y, z, yaw, { s: 1, tint }); { const A = new At(K, x, y + 0.02, z, yaw); A.shade(0, 0, 1.75, 0.66, 0.85, 0.09, 0.03); A.shade(0, 0, 2.1, 1.05, 0.6, 0.34, 0.034); } box(x, z, 0.785 * c + 0.225 * s, 0.785 * s + 0.225 * c, y, 1.1); };
  const rocks = (x, z, k = 1) => { const y = groundY(x, z), L = [[0, 0, 1.15, 0.95, 0.95], [1.15, 0.25, 0.62, 0.5, 0.66], [-0.95, 0.45, 0.5, 0.36, 0.55], [0.5, -0.85, 0.4, 0.28, 0.42]]; for (const [a, b, sx, sy, sz] of L) K.boulder(x + a * k, groundY(x + a * k, z + b * k) + sy * k * 0.32, z + b * k, sx * k, sy * k, sz * k, R() * 6.28); w.B(x - 0.95 * k, y - 0.3, z - 0.75 * k, x + 0.95 * k, y + 1.05 * k, z + 0.75 * k, 'concrete', { visible: false }); K.cov(x - 0.95 * k, z - 0.75 * k, x + 0.95 * k, z + 0.75 * k, true); };
  const drift = (x, z, yaw) => {      // a trunk the flood has laid down, its root plate towards the current
    const y = groundY(x, z), A = new At(K, x, y, z, yaw), P = []; for (let i = 0; i <= 8; i++) P.push([-1.9 + i * 0.5, 0.42 + Math.sin(i * 1.3) * 0.05, Math.sin(i * 0.7) * 0.1]); for (let i = 0; i < 8; i++) A.tube('bark', [P[i], P[i + 1]], 0.4 - i * 0.022, '#8f857a', 12); for (let i = 0; i < 11; i++) { const a = i / 11 * PI * 2, l = 0.45 + R() * 0.55; A.tube('bark', [[-1.85, 0.45, 0], [-2.0, 0.45 + Math.sin(a) * l * 0.6, Math.cos(a) * l * 0.6], [-2.1 - R() * 0.25, Math.max(0.02, 0.45 + Math.sin(a + 0.25) * l), Math.cos(a + 0.25) * l]], 0.075 - R() * 0.03, '#7b7066', 6); } for (const [i, s] of [[3, 1], [5, -1], [6, 1]]) A.tube('bark', [P[i], [P[i][0] + 0.3, 0.75, s * 0.4], [P[i][0] + 0.5, 0.9 + R() * 0.3, s * 0.7]], 0.06, '#8a8076', 6); A.shade(0, 0, 4.4, 1.2, 0.62);
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)); w.B(x - 1.9 * c - 0.4 * s, y - 0.2, z - 1.9 * s - 0.4 * c, x + 1.9 * c + 0.4 * s, y + 0.85, z + 1.9 * s + 0.4 * c, 'wood', { visible: false }); K.cov(x - 1.9 * c - 0.4 * s, z - 1.9 * s - 0.4 * c, x + 1.9 * c + 0.4 * s, z + 1.9 * s + 0.4 * c, true); };
  barrier(-15.4, -45.4, PI / 2 + 0.12); barrier(-10.4, -42.6, PI / 2 - 0.05); barrier(-5.4, -45.4, PI / 2 + 0.06);                     // bridge: a chicane
  barrier(7.6, -50.2, 0.35); barrier(9.2, -50.8, 0.3); barrier(23.4, -46.8, -0.25); barrier(21.7, -47.1, -0.1);                                                               // before the station
  barrier(106.2, -41.6, 0.08); barrier(109.9, -53.4, -0.1); barrier(106.4, -79.0, 0.12);                                                                                   // upper east road: one lane, then the other
  for (const [z, s, k] of [[-57, -1, 1], [-68, 1, 0.9], [-83, -1, 1.1], [-97, 1, 1], [-31, 1, 0.95], [-110, -1, 0.9]]) rocks(riverX(z) + s * 10.6, z, k);
  drift(riverX(-76) + 10.8, -76, 1.25); drift(riverX(-103) - 11, -103, 1.8); drift(riverX(-33) - 11.4, -33, 1.45);
}
