// ============================================================
// GREYZONE — people: how a dead body comes to rest. When the trunk is down (or cannot stay up any longer) a lying pose is built from
// the pose of that moment: on the back, on the side, half or wholly on the front, every limb laid out ON the ground, step or slope
// under it, bent only the ways a limb bends, against no wall. The body then falls into it (gravity for the height, a soft pull for
// the rest) and is held for good: nothing stays in the air, nothing moves again.
//   points: see ragdoll.js · angles: 0 = towards the feet, 90 = straight out from the trunk, 180 = over the head
// ============================================================
import { clamp, sm } from './rig.js';
const D = Math.PI / 180, rnd = (a, b) => a + Math.random() * (b - a), mix = (a, b, k) => a + (b - a) * k, wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), RUN = 0.62, NB = 16;
const HAND = 0.030, near = (a, lo, hi) => { const m = (lo + hi) / 2; return clamp(m + wrap(a - m), lo, hi); };

/** Second bone of a limb: at least m away from the direction of the first. */
const bent = (a, b, m, way = 1) => (Math.abs(b - a) >= m ? b : a + (Math.abs(b - a) > 0.06 ? Math.sign(b - a) : way) * m);

export class Rest {
  constructor(d) {
    this.d = d; const { x } = d, X = (i) => [x[i * 3], x[i * 3 + 1], x[i * 3 + 2]], mid = (a, b) => [(x[a * 3] + x[b * 3]) / 2, (x[a * 3 + 1] + x[b * 3 + 1]) / 2, (x[a * 3 + 2] + x[b * 3 + 2]) / 2];
    this.t = 0; this.y0 = Math.max(x[1], x[4]) + 0.30; this.v = new Float32Array(NB * 3); for (let i = 0; i < NB * 3; i++) this.v[i] = clamp((x[i] - d.o[i]) * 480, -4, 4);
    const h = mid(0, 1), s = mid(2, 3); let ux = s[0] - h[0], uz = s[2] - h[2]; const l = Math.hypot(ux, uz), lean = sm((l - 0.05) / 0.2); if (lean < 1) { ux = mix(d.tip[0] * 0.3, ux, lean); uz = mix(d.tip[1] * 0.3, uz, lean); } const n = Math.hypot(ux, uz) || 1; ux /= n; uz /= n;
    this.u = [ux, uz]; this.w = [uz, -ux];   // along the trunk, and across it
    // the way the front looks now decides on which side the body lies: roll +90 on the back, -90 on the front
    const a = X(0), b = X(1), c = X(2), e = X(3), L = [a[0] - b[0] + c[0] - e[0], a[1] - b[1] + c[1] - e[1], a[2] - b[2] + c[2] - e[2]], up = [s[0] - h[0], s[1] - h[1], s[2] - h[2]], F = [L[1] * up[2] - L[2] * up[1], L[2] * up[0] - L[0] * up[2], L[0] * up[1] - L[1] * up[0]];
    const fl = Math.hypot(...F) || 1, tilt = clamp(up[1] / (Math.hypot(...up) || 1), -1, 1); let fy = F[1] / fl, fw = (F[0] * this.w[0] + F[2] * this.w[1]) / fl; const fu = (F[0] * ux + F[2] * uz) / fl; fy -= fu * tilt * 1.0;   // a trunk that still leans: where the front will look once it is flat
    let roll = Math.atan2(fy, Math.abs(fw)) / D; this.s = fw < 0 ? -1 : 1; const want = d.want, side = d.packT > 0.14 || d.pose.bulk ? 0.6 : 1; if (Math.abs(fw) < 0.15) this.s = d.side;
    const pk = d.packT > 0.14, wide = want === 'side' ? [-70, pk ? 66 : 12] : [pk ? -52 : -44, pk ? 46 : 0];   // nobody stays balanced on the edge of the shoulders: without a pack the trunk rolls on to the back or half to the front, a pack holds it half on the back
    if (roll > wide[1]) { this.kind = 'back'; roll = d.packT > 0.14 ? rnd(74, 90) : rnd(80, 90); } else if (roll < wide[0]) { this.kind = 'front'; roll = Math.random() < 0.38 && side === 1 ? -rnd(48, 62) : -rnd(76, 90); } else { this.kind = 'side'; roll = roll > (pk ? -8 : 90) ? clamp(roll, 34, 54) : clamp(roll, -62, -46); } if (pk && this.kind === 'front' && Math.random() < 0.55) { this.kind = 'side'; roll = -rnd(50, 62); }   // the weight of a pack draws the trunk to one side
    this.roll = roll; this.hipRoll = clamp(roll + (this.kind === 'side' ? (roll > 0 ? rnd(-14, 10) : rnd(-16, 10)) : rnd(0, 16)), -90, 90);
    const B = d.bones, len = (i) => B[i][2]; this.L = { arm: [len(6), len(8)], leg: [len(10), len(12)], foot: len(14), hip: len(0) / 2, sho: len(1) / 2, trunk: d.trunkLen, head: d.headLen };
    this.T = new Float32Array(NB * 3); this.G = new Float32Array(NB); this.dice = Array.from({ length: 24 }, () => Math.random()); this.belly = this.kind === 'back' && Math.random() < 0.30 ? (Math.random() < 0.5 ? 0 : 1) : -1; this.neck = rnd(-0.45, 0.45); this.behind = [];
    // the place: where the whole body has to move least, clear of walls
    let cx = h[0], cz = h[2]; this.flat(cx, cz); this.slide = 0; if (this.even === null) { const q = this.down((h[0] + s[0]) / 2, (h[2] + s[2]) / 2); if (q) { this.slide = q[2]; const e = this.u[0] * q[0] + this.u[1] * q[1]; if (Math.abs(e) > 0.35) { const k = 0.5 * Math.sign(e); let a = this.u[0] + q[0] * k, b = this.u[1] + q[1] * k; const l = Math.hypot(a, b) || 1; a /= l; b /= l; this.u = [a, b]; this.w = [b, -a]; } cx += q[0] * q[2]; cz += q[1] * q[2]; } } this.build(cx, cz); for (let k = 0; k < 2; k++) { let mx = 0, mz = 0, m = 0; for (let i = 0; i < NB; i++) { const q = 1 / d.im[i] * (i > 8 && i < 13 ? 1.5 : 1); mx += (x[i * 3] + this.v[i * 3] * 0.07 - this.T[i * 3]) * q; mz += (x[i * 3 + 2] + this.v[i * 3 + 2] * 0.07 - this.T[i * 3 + 2]) * q; m += q; } mx /= m; mz /= m; const q = Math.min(1, 0.34 / (Math.hypot(mx, mz) || 1)); cx += mx * q; cz += mz * q; this.build(cx, cz); }
    if (d.w.wall) for (let k = 0; k < 5; k++) { const p = this.push(); if (!p) break; cx += p[0]; cz += p[1]; this.build(cx, cz); }
  }
  /** How far the pose reaches into a wall, seen from the middle of the body as it is now. */
  push() {
    const { d, T } = this, x = d.x, A = d.va, B = d.vb; A.set((x[0] + x[3] + x[6] + x[9]) / 4, (x[1] + x[4] + x[7] + x[10]) / 4 + 0.05, (x[2] + x[5] + x[8] + x[11]) / 4); let px = 0, pz = 0;
    for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) { const f = d.w.wall(A, B.set(T[i * 3], Math.max(T[i * 3 + 1], this.G[i] + 0.12), T[i * 3 + 2]), i < 5 ? 0.11 : i > 12 ? 0.03 : 0.06); if (!f) continue; const X0 = f.x - T[i * 3], Z0 = f.z - T[i * 3 + 2]; if (Math.abs(X0) > Math.abs(px)) px = X0; if (Math.abs(Z0) > Math.abs(pz)) pz = Z0; } const l = Math.hypot(px, pz); return l > 0.015 ? [px * 1.05, pz * 1.05] : null;
  }
  /** Stairs and slopes: [x, z, metres] downhill if the weight of the body hangs over the edge of a step; it slides one or two steps. Not over the edge of a roof. */
  down(X, Z) { const g0 = this.gy(X, Z); let best = null, bd = 0.11; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, sx = Math.sin(a), sz = Math.cos(a), g1 = g0 - this.gy(X + sx * 0.42, Z + sz * 0.42), g2 = g0 - this.gy(X + sx * 0.9, Z + sz * 0.9); if (g1 > bd && g1 < 0.60 && g2 >= g1 - 0.02 && g2 < 1.1) { bd = g1; best = [sx, sz, Math.min(0.62, rnd(1.1, 1.9) * g1 + 0.08)]; } } return best; }
  gy(X, Z, y = this.y0) { if (this.even !== null) return this.even; const k = Math.round(X * 40) * 8192 + Math.round(Z * 40), M = this.mem; let g = M.get(k); if (g === undefined) M.set(k, g = this.d.floor(X, Z, y)); return g; }
  /** Flat all around? Then one height will do. */
  flat(cx, cz) { this.mem = new Map(); this.even = null; const { u, w, d } = this; let lo = 9, hi = -9; const see = (g) => { lo = Math.min(lo, g); hi = Math.max(hi, g); }; for (let i = 0; i < NB; i++) see(d.g[i]); for (const [p, q] of [[0, 0], [0.55, 0], [1.0, 0], [-0.45, 0.15], [-0.9, -0.15], [0.45, 0.5], [0.45, -0.5], [-0.4, 0.5], [-0.4, -0.5]]) see(this.gy(cx + u[0] * p + w[0] * q, cz + u[1] * p + w[1] * q)); if (hi - lo < 0.025) this.even = (hi + lo) / 2; }
  put(i, X, Y, Z) { const T = this.T, a = i * 3; T[a] = X; T[a + 1] = Y; T[a + 2] = Z; }
  /** One bone from A in the direction [dx, dz] of the ground plane, lying on the ground: the height follows, then the reach. */
  lay(A, i, L, dx, dz, r, lift = 0, steep = 0.93) {
    const T = this.T, x = T[A * 3], y = T[A * 3 + 1], z = T[A * 3 + 2]; let run = L * 0.95, Y = 0, g = 0; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    for (let k = 0; k < 3; k++) { g = this.gy(x + dx * run, z + dz * run, y + 0.35); Y = Math.max(g + r + lift, y - L * steep); if (this.even === null && i !== 4) for (const s of [0.35, 0.7]) { const q = this.gy(x + dx * run * s, z + dz * run * s, y + 0.35) + r * 0.7; Y = Math.max(Y, Math.min((q - y * (1 - s)) / s, g + 0.22)); } Y = Math.min(Y, y + L * steep); run = Math.sqrt(Math.max(0.01, L * L - (Y - y) ** 2)); }
    this.G[i] = g; this.put(i, x + dx * run, Y, z + dz * run);
  }
  /** Direction of an angle of the ground plane: out = which way 90 degrees points (-1 / 1 across the trunk). */
  dir(a, out) { const c = -Math.cos(a), s = Math.sin(a) * out; return [this.u[0] * c + this.w[0] * s, this.u[1] * c + this.w[1] * s]; }
  /** The same the other way round: the angle a bone has now, and how much of it lies in the plane. */
  now(a, b, out) { const x = this.d.x, X0 = x[b * 3] - x[a * 3], Y0 = x[b * 3 + 1] - x[a * 3 + 1], Z0 = x[b * 3 + 2] - x[a * 3 + 2], p = X0 * this.u[0] + Z0 * this.u[1], q = (X0 * this.w[0] + Z0 * this.w[1]) * out, l = Math.hypot(p, q); return [Math.atan2(q, -p), sm((l / (Math.hypot(l, Y0) || 1) - 0.25) / 0.5)]; }
  /** Current angle, held within [lo, hi]; what hangs down has no direction and takes the die. */
  pick(a, b, out, lo, hi, die) { const [c, k] = this.now(a, b, out), z = mix(lo, hi, 0.12 + 0.76 * this.dice[die]); return mix(z, near(c, lo, hi), k); }
  build(cx, cz) {
    const { d, u, w, T, G, L, kind, dice } = this, r = d.baseR, side = this.s, pack = kind === 'back' ? d.packT : kind === 'side' && this.roll > 0 ? d.packT * 0.55 * Math.sin(this.roll * D) : 0;
    // trunk: L.y = how much of the width stands upright
    const beam = (ia, ib, X, Z, half, roll, rad, lift) => { const c = Math.cos(roll * D), sn = Math.sin(roll * D), y0 = this.gy(X, Z), q = side; // left = up x front
      const fx = w[0] * c * q, fy = sn, fz = w[1] * c * q; const lx = -u[1] * fy, ly = u[1] * fx - u[0] * fz, lz = u[0] * fy; void y0; const X0 = lx * half, Z0 = lz * half, H = Math.abs(ly) * half * 0.94;
      const gy = Math.max(this.gy(X + X0, Z + Z0), this.gy(X - X0, Z - Z0)), Y = gy + rad + lift + H; this.put(ia, X + X0, Y + ly * half, Z + Z0); this.put(ib, X - X0, Y - ly * half, Z - Z0); G[ia] = this.gy(X + X0, Z + Z0); G[ib] = this.gy(X - X0, Z - Z0); return Y; };
    const hy = beam(0, 1, cx, cz, L.hip, this.hipRoll, r[0], pack * 0.12); let run = L.trunk * 0.98, sy = 0; for (let k = 0; k < 3; k++) { sy = beam(2, 3, cx + u[0] * run, cz + u[1] * run, L.sho, this.roll, r[2], pack * 0.62); if (sy < hy - L.trunk * 0.75) { const e = hy - L.trunk * 0.75 - sy; T[7] += e; T[10] += e; sy += e; } run = Math.sqrt(Math.max(0.04, L.trunk ** 2 - Math.min(sy - hy, L.trunk * 0.85) ** 2)); }
    { const mx = (T[0] + T[3]) * 0.26 + (T[6] + T[9]) * 0.24, mz = (T[2] + T[5]) * 0.26 + (T[8] + T[11]) * 0.24, c = kind === 'side' ? 0.05 * (dice[0] - 0.7) : 0, g = this.gy(mx, mz); G[15] = g; this.put(15, mx + w[0] * side * c, Math.max(g + r[15] * (kind === 'side' ? 1.2 : 0.95) + pack * 0.4, (hy + sy) / 2 - 0.03), mz + w[1] * side * c); }
    // head: hangs from the neck until it lies on something
    { const m = [(T[6] + T[9]) / 2, sy, (T[8] + T[11]) / 2], k = this.neck, dx = u[0] + w[0] * (kind === 'side' ? side * 0.25 : k), dz = u[1] + w[1] * (kind === 'side' ? side * 0.25 : k); this.put(5, ...m); this.lay(5, 4, L.head, dx, dz, r[4], 0, kind === 'side' ? (this.roll > 0 ? 0.74 : 0.58) : kind === 'front' && this.roll > -66 ? 0.5 : kind === 'back' ? 0.56 : 0.72); }   // the neck gives only so far: on the side the head lies on the arm
    for (const s of [0, 1]) this.arm(s, sy); for (const s of [0, 1]) this.leg(s);
  }
  /** out: across the trunk, the way this limb goes. On the side both arms and both legs go to the front. */
  arm(s, sy) {
    const { T, L, kind, side: _, dice, d } = this, S = 2 + s, E = 5 + s, H = 7 + s, r = d.baseR, q = 1 + s * 4; void _; const out0 = Math.sign((T[S * 3] - T[(5 - S) * 3]) * this.w[0] + (T[S * 3 + 2] - T[(5 - S) * 3 + 2]) * this.w[1]) || 1;
    if (kind === 'side') {
      const under = T[S * 3 + 1] < T[(5 - S) * 3 + 1], x = d.x, e0 = (x[E * 3] - x[S * 3]) * this.w[0] + (x[E * 3 + 2] - x[S * 3 + 2]) * this.w[1], h0 = (x[H * 3] - x[S * 3]) * this.w[0] + (x[H * 3 + 2] - x[S * 3 + 2]) * this.w[1], back = (this.behind[s] ??= (e0 * 0.6 + h0) * this.s < -0.10), o = back ? -this.s : this.s; let a, b;   // an arm that is behind the back stays there
      if (back) { a = this.pick(S, E, o, 10 * D, (under ? 62 : 48) * D, q); b = a + near(this.pick(E, H, o, a - 30 * D, a + 25 * D, q + 1) - a, -30 * D, 25 * D); } else if (under) { a = this.pick(S, E, o, 55 * D, 150 * D, q); b = a + near(this.pick(E, H, o, a - 20 * D, a + 95 * D, q + 1) - a, -20 * D, 95 * D); } else { a = this.pick(S, E, o, 18 * D, 105 * D, q); b = a + near(this.pick(E, H, o, a - 10 * D, a + 80 * D, q + 1) - a, -10 * D, 80 * D); }
      b = bent(a, b, (back ? 20 : mix(27, 50, dice[q + 2])) * D, back ? -1 : 1);
      this.lay(S, E, L.arm[0], ...this.dir(a, o), r[5] + (under ? 0 : 0.01), 0, under ? 0.93 : 0.84); this.lay(E, H, L.arm[1], ...this.dir(b, o), HAND); return;
    }
    // half on the front: the arm below lies back along the trunk or out, the upper one falls to the front
    if (kind === 'back' && this.belly === s) { this.lay(S, E, L.arm[0], ...this.dir(mix(22, 48, dice[q]) * D, out0), r[5]); const g = this.gy(T[45], T[47]), X = mix(T[45], (T[0] + T[3]) / 2, 0.25) + (T[S * 3] - T[(5 - S) * 3]) * 0.12, Z = mix(T[47], (T[2] + T[5]) / 2, 0.25) + (T[S * 3 + 2] - T[(5 - S) * 3 + 2]) * 0.12, Y = T[46] + 0.125, e = E * 3, dx = X - T[e], dy = Y - T[e + 1], dz = Z - T[e + 2], l = Math.hypot(dx, dy, dz) || 1, k = L.arm[1] / l; this.G[H] = g; this.put(H, T[e] + dx * k, T[e + 1] + dy * k, T[e + 2] + dz * k); return; }
    const a = this.pick(S, E, out0, 14 * D, (kind === 'back' ? 125 : 150) * D, q), k = sm((a / D - 14) / 70), k2 = sm((a / D - 95) / 55), lo = mix(mix(-6, -72, k), -20, k2) * D, hi = mix(mix(30, 98, k), 84, k2) * D; let b = a + near(this.pick(E, H, out0, a + lo, a + hi, q + 1) - a, lo, hi);
    b = bent(a, b, mix(27, 50, dice[q + 2]) * D);   // no arm lies there like a stick
    this.lay(S, E, L.arm[0], ...this.dir(a, out0), r[5]); for (let n = 0; n < 6; n++) { this.lay(E, H, L.arm[1], ...this.dir(b, out0), HAND); const X0 = T[H * 3] - T[45], Z0 = T[H * 3 + 2] - T[47], al = X0 * this.u[0] + Z0 * this.u[1], ac = (X0 * this.w[0] + Z0 * this.w[1]) * out0, hd = Math.hypot(T[H * 3] - T[12], T[H * 3 + 2] - T[14]); if ((Math.abs(al) < 0.40 && ac < 0.21)) b += 9 * D; else if (hd < 0.17) b -= 9 * D; else break; }
  }
  leg(s) {
    const { T, L, kind, dice, d } = this, A = s, K = 9 + s, F = 11 + s, E = 13 + s, r = d.baseR, q = 9 + s * 4, out = Math.sign((T[A * 3] - T[(1 - A) * 3]) * this.w[0] + (T[A * 3 + 2] - T[(1 - A) * 3 + 2]) * this.w[1]) || 1; let a, b, o = out, tx, tz, ty;
    if (kind === 'side' || this.roll > -66 && kind === 'front') {
      o = this.s; const under = T[A * 3 + 1] < T[(1 - A) * 3 + 1], half = kind === 'front', lo = under ? (half ? -14 : -8) : (half ? 38 : 26), hi = under ? (half ? 12 : 48) : 84; a = this.pick(A, K, o, lo * D, hi * D, q); const m = (under ? (half ? 26 : 78) : 100) * D; b = a - clamp(near(a - this.pick(K, F, o, a - m, a - 4 * D, q + 1), 4 * D, m), 4 * D, m);
      this.lay(A, K, L.leg[0], ...this.dir(a, o), r[9], 0, 0.9); this.lay(K, F, L.leg[1], ...this.dir(b, o), r[11]); const p = this.dir(b + 62 * D, o); tx = p[0]; tz = p[1]; ty = 0.0;
    } else {
      const frog = dice[q + 2] < 0.36 && (dice[17] < 0.5 ? 0 : 1) === s, back = kind === 'back'; a = this.pick(A, K, out, (frog ? 34 : 2) * D, (frog ? 78 : 30) * D, q); const lo = (back && !frog ? -30 : -8) * D, hi = a + (frog ? 46 : 14) * D; b = a - near(a - this.pick(K, F, out, a - hi, a - lo, q + 1), lo, hi);
      b = bent(a, b, (dice[18] < 0.5 ? 0 : 1) === s ? mix(20, 34, dice[19]) * D : 9 * D, -1);   // one knee always gives
      this.lay(A, K, L.leg[0], ...this.dir(a, out), r[9]); this.lay(K, F, L.leg[1], ...this.dir(b, out), r[11] + (back ? 0 : 0.012));
      if (back) { const p = this.dir(b + 78 * D, out), g = this.dir(b, out); tx = p[0] * 0.8 + g[0] * 0.3; tz = p[1] * 0.8 + g[1] * 0.3; ty = 0.75 + 0.5 * dice[q + 3]; } else { const k = dice[q + 3] < 0.7 ? 58 : -50, p = this.dir(b + k * D, out); tx = p[0]; tz = p[1]; ty = -0.12; }
    }
    { const f = F * 3, l = Math.hypot(tx, ty, tz), k = L.foot / l, X = T[f] + tx * k, Z = T[f + 2] + tz * k, g = this.gy(X, Z, T[f + 1] + 0.3), Y = Math.max(g + r[13], T[f + 1] + ty * k), h2 = Math.sqrt(Math.max(1e-4, L.foot ** 2 - Math.min(L.foot * 0.95, Math.abs(Y - T[f + 1])) ** 2)), n = Math.hypot(tx, tz) || 1; this.G[E] = g; this.put(E, T[f] + tx / n * h2, Y, T[f + 2] + tz / n * h2); }
  }
  /** 1/480 s. */
  step(h) {
    const { d, v, T } = this, { x, o } = d, t = (this.t += h), W = 5 + 9.5 * sm(t / 0.20), g = d.gravity, X0 = this.x0 ||= new Float32Array(NB * 3); for (let i = 0; i < NB * 3; i++) X0[i] = x[i];
    for (let i = 0; i < NB; i++) { const a = i * 3; for (const c of [0, 2]) { v[a + c] += (W * W * (T[a + c] - x[a + c]) - 2 * W * v[a + c]) * h; x[a + c] += v[a + c] * h; } const e = x[a + 1] - T[a + 1]; if (e > 0) v[a + 1] = Math.max(v[a + 1] - g * h * (1 + (i > 4 && i < 9 ? 1.6 : i > 8 && i < 15 ? 1.0 : 0.5) * sm(t / 0.12)), -4.2); else v[a + 1] += (W * W * -e - 2 * W * v[a + 1]) * h; const y = x[a + 1] + v[a + 1] * h; x[a + 1] = e > 0 && y < T[a + 1] ? T[a + 1] : y; }
    const pull = sm((t - 0.26 - this.slide * 0.4) / 0.34); for (let k = 0; k < 3; k++) { for (const [a, b, L] of d.bones) { if (a > 15) continue; const A = a * 3, C = b * 3, X = x[C] - x[A], Y = x[C + 1] - x[A + 1], Z = x[C + 2] - x[A + 2], l = Math.sqrt(X * X + Y * Y + Z * Z) || 1e-5, e = (l - L) / l * (1 - pull), s = d.im[a] + d.im[b], p = e * d.im[a] / s, q = e * d.im[b] / s; x[A] += X * p; x[A + 1] += Y * p; x[A + 2] += Z * p; x[C] -= X * q; x[C + 1] -= Y * q; x[C + 2] -= Z * q; } for (let i = 0; i < NB; i++) { const y = Math.min(d.g[i] + d.baseR[i], T[i * 3 + 1]); if (x[i * 3 + 1] < y) x[i * 3 + 1] = Math.min(y, X0[i * 3 + 1] + 1.6 * h); } }
    for (let i = 4; i < 15; i++) { const a = i * 3 + 1, y = Math.max(T[a], X0[a]); if (x[a] > y) x[a] = y; }   // no limb swings up any more
    for (const i of [0, 1, 2, 3, 15]) { const a = i * 3 + 1, y = X0[a] + 0.35 * h; if (x[a] > y) x[a] = y; }   // nor does the trunk rise again: it may only roll over slowly
    if (pull > 0) { const q = pull * pull * 0.10 + (t > 0.58 + this.slide * 0.4 ? 0.2 : 0); for (let i = 0; i < NB * 3; i++) x[i] += (T[i] - x[i]) * q; }
    let far = 0; for (let i = 0; i < NB; i++) { const a = i * 3; let l = 0; for (let c = 0; c < 3; c++) l += (x[a + c] - X0[a + c]) ** 2; l = Math.sqrt(l); const m = (t < 0.2 ? 8 : 5.5) * h; if (l > m) for (let c = 0; c < 3; c++) x[a + c] = X0[a + c] + (x[a + c] - X0[a + c]) * m / l; far = Math.max(far, Math.abs(x[a] - T[a]) + Math.abs(x[a + 1] - T[a + 1]) + Math.abs(x[a + 2] - T[a + 2])); }   // nothing is thrown into its place
    for (let i = 5; i < 15; i++) { const a = i * 3 + 1, up = 0.9 * h; if (x[a] > X0[a] + up) x[a] = X0[a] + up; }   // a leg that ends one step higher is drawn up, not thrown
    for (let i = 0; i < NB * 3; i++) { const q = clamp((x[i] - X0[i]) / h, -5, 5); v[i] += (q - v[i]) * 0.5; o[i] = X0[i]; } return t > RUN && far < 0.006 || t > 1.1 + this.slide * 0.5;
  }
}
