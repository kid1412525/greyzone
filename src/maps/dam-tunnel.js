// ============================================================
// GREYZONE — 灰沢ダム: east mouth of the prefectural road tunnel (the western exit).
//  The crest road leaves the map here. Portal of 1967: a face wall between two wing walls, an arch ring of dressed blocks, pilasters,
//  coping and a name plate. The hill around it is cut in dam-terrain.js (westCut), which also leaves the opening free of ground.
//  Behind the face a lining runs 11 m into the hill and goes dark: nothing in there has a shadow of its own, so the depth is painted
//  into the vertex colours. The people who take you out wait inside with a small truck and a hand lamp.
// ============================================================
import * as THREE from 'three';
import { mulberry32 } from '../noise.js';
import { lerp } from '../utils.js';
import { CREST, TUNNEL } from './dam-terrain.js';
import { parkVehicle } from './dam-cars.js';
import { At } from './dam-items.js';

const PI = Math.PI, _c = new THREE.Color(), rgb = (h) => { _c.set(h); return [_c.r, _c.g, _c.b]; }, mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

export function tunnel(w, K) {
  const R = mulberry32(67), X = TUNNEL.x, Z = TUNNEL.z, W = TUNNEL.w, Y = CREST, TOP = TUNNEL.top, r = 3.35, sp = Y + 2.35, LEN = TUNNEL.len;
  const C = K.b('mossy'), S = K.b('stone'), D = K.b('conc'), St = K.b('steel'), A = K.b('road'), WALL = '#d2d4cd', LIP = '#c0c2bb', STONE = rgb('#b4b0a2');
  const east = (B, x, z0, y0, z1, y1, col) => B.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], col);

  // ---- face wall around the opening
  east(C, X, Z - W, Y - 0.4, Z - r, TOP, WALL); east(C, X, Z + r, Y - 0.4, Z + W, TOP, WALL);
  const N = 22, at = (a, q) => [Z + Math.cos(a) * q, sp + Math.sin(a) * q];
  for (let i = 0; i < N; i++) { const [za, ya] = at(PI * (1 - i / N), r), [zb, yb] = at(PI * (1 - (i + 1) / N), r); C.quad([X, yb, zb], [X, ya, za], [X, TOP, za], [X, TOP, zb], WALL); }
  // arch ring: fifteen blocks and a keystone, every one a little out of line
  const ann = (B, a0, a1, q0, q1, x0, x1, col) => {
    const P = (x, a, q) => { const [z, y] = at(a, q); return [x, y, z]; };
    B.quad(P(x1, a1, q0), P(x1, a1, q1), P(x1, a0, q1), P(x1, a0, q0), col); B.quad(P(x0, a0, q1), P(x1, a0, q1), P(x1, a1, q1), P(x0, a1, q1), mul(col, 0.9)); B.quad(P(x0, a1, q0), P(x1, a1, q0), P(x1, a0, q0), P(x0, a0, q0), mul(col, 0.7));
  };
  ann(D, 0, PI, r + 0.02, r + 0.03, X, X + 0.05, rgb('#23231f'));
  for (let i = 0; i < 17; i++) { const key = i === 8, g = 0.0032, a0 = (i / 17) * PI + g, a1 = ((i + 1) / 17) * PI - g, k = 0.86 + R() * 0.26; for (let q = 0; q < 2; q++) ann(S, lerp(a0, a1, q / 2), lerp(a0, a1, (q + 1) / 2), r - 0.02, r + (key ? 0.9 : 0.6 + (R() < 0.3 ? 0.03 : 0)), X, X + (key ? 0.3 : 0.17 + R() * 0.02), mul(STONE, key ? 1.08 : k)); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const y0 = Y - 0.35 + i * 0.54, wd = i % 2 ? 0.6 : 0.86, a = Z + s * (r - 0.02), b = Z + s * (r + wd); S.box(X, y0 + 0.012, Math.min(a, b), X + 0.17 + R() * 0.02, y0 + 0.528, Math.max(a, b), mul(STONE, 0.84 + R() * 0.26), 'wb'); }
  // pilasters, cornice, coping with a raised middle; a slab closes the gap to the bench behind
  for (const s of [-1, 1]) { const z = Z + s * 5.25; C.box(X, Y - 0.4, z - 0.42, X + 0.24, TOP - 0.86, z + 0.42, '#dadbd4', 'wb'); C.box(X, Y - 0.4, z - 0.5, X + 0.34, Y + 0.5, z + 0.5, LIP, 'wb'); C.box(X, TOP - 1.12, z - 0.5, X + 0.31, TOP - 0.86, z + 0.5, LIP, 'w'); }
  C.box(X, TOP - 0.86, Z - W, X + 0.36, TOP - 0.62, Z + W, '#dadbd4', 'w'); C.box(X, TOP - 0.62, Z - W, X + 0.2, TOP, Z + W, WALL, 'wb'); C.box(X - 0.6, TOP, Z - W - 0.95, X + 0.28, TOP + 0.24, Z + W + 0.95, LIP); C.box(X - 0.5, TOP + 0.24, Z - 1.9, X + 0.18, TOP + 0.72, Z + 1.9, WALL, 'b'); C.box(X - 0.56, TOP + 0.72, Z - 2.0, X + 0.24, TOP + 0.86, Z + 2.0, LIP);
  D.box(X - 3.0, TOP - 0.5, Z - W - 0.95, X - 0.55, TOP + 0.02, Z + W + 0.95, '#8d8a7e');
  // name plate
  S.box(X, 43.02, Z - 1.72, X + 0.07, 44.3, Z + 1.72, mul(STONE, 1.1), 'w'); K.sign('灰沢隧道', X + 0.05, 43.66, Z, 'e', 3.16, 1.02, { bg: '#2b2d2b', fg: '#cfc7a6', sub: '昭和四十二年十一月竣工　延長 三一〇米' });
  // rain from the coping, lime out of the joints, damp from the ground
  const n = [1, 0], P = (z) => [X + 0.012, z];
  K.stain(0, P(Z - W), P(Z + W), TOP - 0.86, 2.6, n, { k: 0.85, gap: 0.12 }); for (const s of [-1, 1]) { const a = Z + s * (r + 0.9), b = Z + s * W, z0 = Math.min(a, b), z1 = Math.max(a, b); K.stain(0, P(z0), P(z1), TOP - 1.1, 6.5, n, { k: 0.8, gap: 0.1 }); K.stain(4, P(z0), P(z1), Y, 1.6, n, { k: 0.75, col: '#23271a' }); }
  for (const [z, y, h] of [[Z - 2.6, 45.2, 2.1], [Z + 3.3, 45.6, 3.0], [Z + 0.6, 42.9, 0.7], [Z - 4.4, 42.4, 2.6]]) K.stain(1, P(z - 0.35), P(z + 0.35), y, h, n, { col: '#c9c4b4', k: 0.62, off: 0.02 });
  (K.ivy ||= []).push([X + 0.03, Z - W, X + 0.03, Z - 4.1, Y, 4.6, 1, 0, 0.95], [X + 0.03, Z + 2.2, X + 0.03, Z + W, TOP - 3.2, 3.2, 1, 0, 0.8], [X + 0.03, Z - W, X + 0.03, Z - 2.8, TOP - 2.4, 2.4, 1, 0, 0.6]);

  // ---- lining: vertical walls and a half circle, rings of 1.2 m formwork; `dim` is the light that finds its way in
  const dim = (x) => 0.012 + 0.62 * Math.exp((x - X) / 2.7), xs = [X + 0.17, X - 0.25, X - 0.8]; for (let x = X - 1.6; x > X - LEN; x -= 1.0) xs.push(x); xs.push(X - LEN);
  const sec = [[r, Y - 0.05, -1, 0], [r, Y + 1.2, -1, 0]]; for (let i = 0; i <= 20; i++) { const a = (i / 20) * PI; sec.push([Math.cos(a) * r, sp + Math.sin(a) * r, -Math.cos(a), -Math.sin(a)]); } sec.push([-r, Y + 1.2, 1, 0], [-r, Y - 0.05, 1, 0]);
  const L = rgb('#8f8b7e'), len = [0]; for (let i = 1; i < sec.length; i++) len.push(len[i - 1] + Math.hypot(sec[i][0] - sec[i - 1][0], sec[i][1] - sec[i - 1][1]));
  const put = (i, j, k) => { const [z, y, nz, ny] = sec[i], x = xs[j], up = 0.62 + 0.38 * (1 - Math.min(1, (y - Y) / 5.7)); C._v([x, y, Z + z], 0, ny, nz, mul(L, dim(x) * up * k), [x * 0.25, len[i] * 0.25]); };
  for (let j = 0; j + 1 < xs.length; j++) for (let i = 0; i + 1 < sec.length; i++) { const k = 0.9 + 0.2 * ((j * 7) % 5) / 4; put(i + 1, j + 1, k); put(i + 1, j, k); put(i, j, k); put(i + 1, j + 1, k); put(i, j, k); put(i, j + 1, k); }
  for (let j = 2; j < xs.length - 1; j++) for (let i = 1; i + 1 < sec.length - 1; i++) { const [z0, y0] = sec[i], [z1, y1] = sec[i + 1], q = 0.996; D.bar([xs[j], sp + (y0 - sp) * (i > 1 ? q : 1), Z + z0 * q], [xs[j], sp + (y1 - sp) * q, Z + z1 * q], 0.03, mul(L, dim(xs[j]) * 0.32), 0.02); }
  K.glow(X - LEN - 0.1, Y - 0.1, Z - r, X - LEN, sp + r, Z + r, '#000000', 0);
  // carriageway, kerbs with a drain behind them, dead lamps and their cable along the haunch
  const road = rgb('#9a9a98'), HW = 3.35;
  for (let j = 0; j + 1 < xs.length; j++) { const x0 = Math.min(xs[j], -132), x1 = Math.min(xs[j + 1], -132); if (x0 - x1 < 0.01) continue; const V = (x, z) => A._v([x, Y + 0.085, Z + z], 0, 1, 0, mul(road, dim(x) * 1.1), [x * 0.12, z * 0.12], [z, HW, x, 0]); for (const [a, b] of [[-HW, 0], [0, HW]]) { V(x1, a); V(x1, b); V(x0, b); V(x1, a); V(x0, b); V(x0, a); } }
  for (const s of [-1, 1]) for (let j = 1; j + 1 < xs.length; j++) { const a = Z + s * (r - 0.62), b = Z + s * r; D.box(xs[j + 1] + 0.01, Y, Math.min(a, b), xs[j], Y + 0.27, Math.max(a, b), mul(rgb('#a09d92'), dim((xs[j] + xs[j + 1]) / 2)), 'bw'); }
  for (let i = 0; i < 4; i++) { const x = X - 1.6 - i * 2.5, k = dim(x), a = 0.78, [z, y] = at(a, r - 0.09); St.box(x - 0.32, y - 0.07, z - 0.12, x + 0.32, y + 0.05, z + 0.05, mul(rgb('#9aa09a'), k)); }
  { const [z, y] = at(0.66, r - 0.05); for (let j = 1; j + 1 < xs.length; j++) St.bar([xs[j], y, z], [xs[j + 1], y, z], 0.05, mul(rgb('#4a4e4c'), dim(xs[j]))); }

  // ---- wing walls down the sides of the cut
  const cut = (x) => Y + Math.min(11, Math.max(0, -122 - x) * 1.5), top = (x) => Math.min(TOP, Math.max(Y + 0.8, cut(x) + 0.42)), wx = [X, -129.4, -127.6, -125.8, -124, -122.1];
  for (const s of [-1, 1]) {
    const zf = Z + s * W, zb = zf + s * 0.95, m = [0, -s];
    for (let i = 0; i + 1 < wx.length; i++) {
      const x0 = wx[i], x1 = wx[i + 1], t0 = top(x0), t1 = top(x1), y0 = Y - 0.4;
      if (s < 0) C.quad([x0, y0, zf], [x1, y0, zf], [x1, t1, zf], [x0, t0, zf], WALL); else C.quad([x1, y0, zf], [x0, y0, zf], [x0, t0, zf], [x1, t1, zf], WALL);
      C.bar([x0 - 0.02, t0 + 0.06, (zf + zb) / 2], [x1 + 0.02, t1 + 0.06, (zf + zb) / 2], 1.08, LIP, 0.16);
      w.B(x0, Y - 0.5, Math.min(zf, zb), x1, (t0 + t1) / 2, Math.max(zf, zb), 'concrete', { visible: false, noNav: false });
      K.stain(0, [x0, zf + m[1] * 0.012], [x1, zf + m[1] * 0.012], Math.min(t0, t1), Math.min(4.5, Math.min(t0, t1) - Y), m, { k: 0.75, gap: 0.2 }); K.stain(5, [x0, zf + m[1] * 0.012], [x1, zf + m[1] * 0.012], Y, 1.1, m, { k: 0.7, col: '#23271a' });
      for (let y = Y + 0.7; y < Math.min(t0, t1) - 0.7; y += 1.9) { const x = (x0 + x1) / 2 + ((y * 7) % 1.3) - 0.6; St.cyl(x, y, s < 0 ? zf - 0.02 : zf - 0.07, 0.045, 0.09, '#6a7074', { axis: 'z', seg: 8, caps: false }); D.cyl(x, y, s < 0 ? zf + 0.03 : zf - 0.032, 0.038, 0.002, '#070707', { axis: 'z', seg: 8 }); K.stain(0, [x - 0.13, zf + m[1] * 0.014], [x + 0.13, zf + m[1] * 0.014], y - 0.03, 1.0, m, { k: 0.75, off: 0.016, col: '#25261c' }); }
    }
    const xe = wx[wx.length - 1], te = top(xe); east(C, xe, Math.min(zf, zb), Y - 0.4, Math.max(zf, zb), te, WALL);
    K.ivy.push([X, zf + m[1] * 0.03, -126, zf + m[1] * 0.03, Y, 3.4, m[0], m[1], s < 0 ? 0.85 : 0.6], [X, zf + m[1] * 0.03, -127, zf + m[1] * 0.03, TOP - 2.6, 2.6, m[0], m[1], 0.7]);
    // gutter with loose lids along the foot
    for (let x = X + 0.3; x < -122.4; x += 0.62) { const lost = R() < 0.14, z0 = zf + m[1] * 0.75, z1 = zf + m[1] * 0.2; D.box(x, Y - 0.1, Math.min(z0, z1), x + 0.6, Y + (lost ? 0.012 : 0.06 + R() * 0.02), Math.max(z0, z1), lost ? '#26251f' : mul(rgb('#aaa79b'), 0.82 + R() * 0.3), 'b'); }
  }
  // what stops people and bullets
  for (const s of [-1, 1]) { const a = Z + s * W, b = Z + s * r; w.B(X - 1, Y - 0.5, Math.min(a, b), X, TOP + 0.24, Math.max(a, b), 'concrete', { visible: false }); w.B(X - 1, sp + 1.6, Math.min(b, Z + s * 1.9), X, TOP, Math.max(b, Z + s * 1.9), 'concrete', { visible: false, noNav: true }); }
  w.B(X - 1, sp + r * 0.9, Z - 1.9, X, TOP, Z + 1.9, 'concrete', { visible: false, noNav: true });

  // ---- the lift out: a small truck with its nose towards the light, a lamp on the kerb
  parkVehicle(w, K, X - 4.6, Y + 0.05, Z + 0.75, 3, 'kei', '#5d665f', { old: false });
  { const x = X - 4.6 + 1.64, z = Z + 0.75; for (const s of [-1, 1]) { K.glow(x, Y + 0.6, z + s * 0.655 - 0.045, x + 0.014, Y + 0.655, z + s * 0.655 + 0.035, '#ff9a1e', 6); K.glow(x, Y + 0.69, z + s * 0.62 - 0.085, x + 0.014, Y + 0.835, z + s * 0.62 + 0.085, '#ffdca0', 2.6); }
    const fx = X + 2.6, fz = Z - 1.55; St.cyl(fx - 0.16, Y + 0.07, fz, 0.016, 0.26, '#a8281e', { axis: 'x', seg: 8 }); K.glow(fx + 0.1, Y + 0.05, fz - 0.02, fx + 0.16, Y + 0.095, fz + 0.02, '#ff5a3a', 9); const F = new At(K, fx + 0.2, Y, fz, 0); F.pool(0, 0.075, 0, 2.6, '#ff3a1e', 0.55); F.halo(0, 0.1, 0, 0.42, '#ff5a34', 0.9); }
  (w.dmLamps ||= []).push([X - 4.1, Y + 1.0, Z - 2.0, 22, '#ffb46a', null, null, 6.2]); K.glow(X - 4.22, Y + 0.33, Z - 2.88, X - 4.1, Y + 0.52, Z - 2.76, '#ffc27a', 3.2); St.box(X - 4.25, Y + 0.27, Z - 2.91, X - 4.07, Y + 0.33, Z - 2.73, '#2c302e'); St.box(X - 4.25, Y + 0.52, Z - 2.91, X - 4.07, Y + 0.56, Z - 2.73, '#2c302e');
}

/** Road-works trestle: two folding frames and a striped board. (x, z) = middle, yaw = where the board looks (0 = +z). */
export function trestle(K, x, y, z, yaw, { wd = 1.2, fallen = false } = {}) {
  const St = K.b('steel'), cs = Math.cos(yaw), sn = Math.sin(yaw), P = (u, v, n) => { if (fallen) { const t = v; v = 0.05 + n * 0.12 + (n > 0 ? 0.03 : 0); n = t - 0.4; } return [x + u * cs + n * sn, y + v, z - u * sn + n * cs]; };
  for (const u of [-wd / 2 + 0.06, wd / 2 - 0.06]) { St.tube([P(u, 0, 0.26), P(u, 0.8, 0.03)], 0.014, '#c9962a', 6); St.tube([P(u, 0, -0.26), P(u, 0.8, -0.03)], 0.014, '#c9962a', 6); }
  for (const v of [0.8, 0.22]) St.tube([P(-wd / 2 + 0.06, v, v > 0.5 ? 0.03 : 0.2), P(wd / 2 - 0.06, v, v > 0.5 ? 0.03 : 0.2)], 0.014, '#c9962a', 6);
  const f = (v) => 0.03 + (0.8 - v) * 0.29 + 0.02, n = 7, pw = wd / n, y0 = 0.5, y1 = 0.7, sk = 0.1;      // slanted black and yellow bars
  for (let i = 0; i < n; i++) { const a = -wd / 2 + i * pw, b = a + pw, L = (u) => Math.max(-wd / 2, Math.min(wd / 2, u)); for (const [n0, back] of [[0, false], [-0.012, true]]) { const q = [P(L(a - sk / 2), y0, f(y0) + n0), P(L(b - sk / 2), y0, f(y0) + n0), P(L(b + sk / 2), y1, f(y1) + n0), P(L(a + sk / 2), y1, f(y1) + n0)]; if (back !== fallen) q.reverse(); St.quad(q[0], q[1], q[2], q[3], back ? '#8a8d86' : i % 2 ? '#1c1c1a' : '#d2a21e'); } }
}

/** Battery floodlight on a tripod, looking along yaw (0 = +z). It burns when the street lamps do. */
export function floodlight(K, x, y, z, yaw, h = 1.9) {
  const St = K.b('steel'), P = (u, v, n) => [x + u * Math.cos(yaw) + n * Math.sin(yaw), y + v, z - u * Math.sin(yaw) + n * Math.cos(yaw)];
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.5; St.tube([P(Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52), P(Math.cos(a) * 0.04, 0.98, Math.sin(a) * 0.04)], 0.013, '#b98a1e', 6); St.tube([P(Math.cos(a) * 0.3, 0.42, Math.sin(a) * 0.3), P(0, 0.5, 0)], 0.008, '#8a6a1e', 5); }
  St.tube([P(0, 0.4, 0), P(0, h - 0.12, 0)], 0.019, '#a9adaa', 6); St.bar(P(-0.2, h - 0.12, 0), P(0.2, h - 0.12, 0), 0.03, '#2b2d2c'); for (const u of [-0.2, 0.2]) St.bar(P(u, h - 0.12, 0), P(u, h + 0.06, 0), 0.02, '#2b2d2c');
  St.bar(P(-0.18, h, -0.02), P(0.18, h, -0.02), 0.09, '#c9962a', 0.24); K.lamp(...P(0, h, 0.09), 0.07, '#ffe9c8', y);
  St.box(x - 0.17, y, z - 0.6, x + 0.17, y + 0.24, z - 0.36, '#3a4a3a'); St.tube([P(0, 0.4, 0), P(0.12, 0.05, -0.2), [x, y + 0.12, z - 0.4]], 0.008, '#1a1a1a', 5);
}
