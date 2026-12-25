// ============================================================
// GREYZONE — 灰沢ダム: inside the buildings.
//  Room = one entry of world.rooms: finds the real wall faces and openings from the boxes that were built, covers them with a finish
//  (dam-finish.js), hangs the lamps, keeps a plan of what stands where and puts furniture (dam-items.js) into the free places.
//  What happened in each room is written down in dam-stories.js. Everything here goes into regions "in:…" (no cast shadows,
//  hidden beyond ~45 m); only solid pieces add a collision box.
// ============================================================
import { mulberry32 } from '../noise.js';
import { finRect, finBox, print, shade, halo, LAID, lampLight } from './dam-finish.js';
import { At, ITEMS, rubble } from './dam-items.js';
import { gap } from './dam-portals.js';

const PI = Math.PI, YAW = { n: 0, s: PI, w: PI / 2, e: -PI / 2 };
const LOOT = { crate: [0.9, 0.62], toolbox: [0.55, 0.3], medcase: [0.6, 0.4], weaponbox: [1.3, 0.5], jacket: [0.7, 0.5], safe: [0.7, 0.65], computer: [0.3, 0.5], filing: [0.55, 0.6], military: [1.1, 0.6] };
const PROP = { cardboard_box_01: [0.5, 0.4, 0.5], plastic_monobloc_chair_01: [0.6, 0.85, 0.6], metal_stool_02: [0.4, 0.5, 0.4], television_02: [0.6, 0.5, 0.5], Television_01: [0.5, 0.5, 0.5], hand_truck: [0.6, 1.4, 0.7], wooden_ladder: [0.6, 2.4, 0.5], lifebuoy: [0.7, 0.7, 0.2], metal_trash_can: [0.5, 0.7, 0.5], wooden_bookshelf_worn: [1.37, 2.06, 0.58], worn_metal_rack: [0.92, 1.9, 0.6], small_wooden_table_01: [0.8, 0.53, 0.5] };
let recs = [], loot = [], doors = [];

export class Room {
  constructor(w, K, r, seed) {
    Object.assign(this, { w, K, r, R: mulberry32(seed), occ: [], lamps: [], top: r.y0 + r.h }); const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; this.cx = cx; this.cz = cz;
    this.near = recs.filter((b) => b.x1 > r.x0 - 0.7 && b.x0 < r.x1 + 0.7 && b.z1 > r.z0 - 0.7 && b.z0 < r.z1 + 0.7 && b.y1 > r.y0 - 0.12 && b.y0 < this.top + 0.1);
    let fy = -99; for (const b of this.near) if (b.y1 > r.y0 - 0.12 && b.y1 < r.y0 + 0.12 && b.x0 < cx && b.x1 > cx && b.z0 < cz && b.z1 > cz) fy = Math.max(fy, b.y1); this.fy = (fy < -90 ? r.y0 : fy) + 0.006;
    this.f = {}; for (const s of 'wens') this.f[s] = this.face(s); const at = (s, d) => this.f[s]?.f ?? d; this.x0 = at('w', r.x0); this.x1 = at('e', r.x1); this.z0 = at('n', r.z0); this.z1 = at('s', r.z1);
    for (const s of 'wens') { const f = this.f[s]; if (!f) continue; const X = f.X; f.u0 = X ? this.x0 : this.z0; f.u1 = X ? this.x1 : this.z1; f.ops = this.holes(f); if (f.ops.reduce((a, q) => a + (q[1] - q[0]) * (q[3] - q[2]), 0) > (f.u1 - f.u0) * r.h * 0.82) this.f[s] = null; }
    this.plan(); this.cy = this.top - 0.02; this.dim = 0.4 * Math.min(1.5, 0.7 + ((this.x1 - this.x0) * (this.z1 - this.z0)) / 110);
  }
  /** The wall on one side: position of its inner face and the boxes it is made of. */
  face(s) {
    const r = this.r, X = s === 'n' || s === 's', n = s === 'w' || s === 'n' ? 1 : -1, base = { w: r.x0, e: r.x1, n: r.z0, s: r.z1 }[s], a0 = X ? r.x0 : r.z0, a1 = X ? r.x1 : r.z1, G = new Map();
    for (const b of this.near) { const lo = X ? b.z0 : b.x0, hi = X ? b.z1 : b.x1, u0 = Math.max(a0, X ? b.x0 : b.z0), u1 = Math.min(a1, X ? b.x1 : b.z1), v0 = Math.max(r.y0, b.y0), v1 = Math.min(this.top, b.y1), q = n > 0 ? hi : lo, k = n > 0 ? lo : hi; if (Math.abs(q - base) > 0.42 || (k - base) * n > -0.015 || u1 - u0 < 0.08 || v1 - v0 < 0.12) continue; const g = Math.round(q * 50); (G.get(g) || G.set(g, { f: q, A: 0, L: [] }).get(g)).L.push([u0, u1, v0, v1]); G.get(g).A += (u1 - u0) * (v1 - v0); }
    let best = null; for (const g of G.values()) if (!best || g.A > best.A) best = g; return best && best.A > 0.15 * (a1 - a0) * r.h ? { s, X, n, f: best.f, L: best.L } : null;
  }
  /** Openings of a wall as [u0, u1, v0, v1] (grid cells no box covers). */
  holes(f) {
    const uniq = (a, lo, hi) => [...new Set([lo, hi, ...a.filter((v) => v > lo + 0.02 && v < hi - 0.02).map((v) => Math.round(v * 200) / 200)])].sort((p, q) => p - q), U = uniq(f.L.flatMap((q) => [q[0], q[1]]), f.u0, f.u1), V = uniq(f.L.flatMap((q) => [q[2], q[3]]), this.fy, this.top), out = [];
    for (let i = 1; i < U.length; i++) for (let j = 1; j < V.length; j++) { const u = (U[i] + U[i - 1]) / 2, v = (V[j] + V[j - 1]) / 2; if (!f.L.some((q) => u > q[0] && u < q[1] && v > q[2] && v < q[3])) out.push([U[i - 1], U[i], V[j - 1], V[j]]); } return out;
  }
  /** Where one can look out of the room: openings of the walls, a whole side without a wall, holes in floor and ceiling (for dam-portals.js). */
  gaps() {
    const r = this.r, G = [], y0 = r.y0 - 0.1, y1 = this.top + 0.1; for (const s of 'wens') { const f = this.f[s], X = s === 'n' || s === 's', a = X ? 'z' : 'x', u = X ? 'x' : 'z', q = f ? f.ops : null; if (q && q.length <= 12) for (const [u0, u1, v0, v1] of q) G.push(gap(a, f.f, u, u0, u1, 'y', v0, v1)); else if (q) G.push(gap(a, f.f, u, Math.min(...q.map((e) => e[0])), Math.max(...q.map((e) => e[1])), 'y', Math.min(...q.map((e) => e[2])), Math.max(...q.map((e) => e[3])))); else G.push(gap(a, { w: r.x0, e: r.x1, n: r.z0, s: r.z1 }[s], u, X ? r.x0 : r.z0, X ? r.x1 : r.z1, 'y', y0, y1)); }
    const flat = (at, L) => { const cut = (v, lo, hi) => [...new Set([lo, hi, ...v.filter((e) => e > lo + 0.03 && e < hi - 0.03)])].sort((p, q) => p - q), X = cut(L.flatMap((b) => [b.x0, b.x1]), r.x0, r.x1), Z = cut(L.flatMap((b) => [b.z0, b.z1]), r.z0, r.z1), H = []; for (let i = 1; i < X.length; i++) for (let j = 1; j < Z.length; j++) { const x = (X[i] + X[i - 1]) / 2, z = (Z[j] + Z[j - 1]) / 2; if (!L.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) H.push([X[i - 1], X[i], Z[j - 1], Z[j]]); }
      if (!H.length) return; if (H.length <= 8) for (const [a, b, c, d] of H) G.push(gap('y', at, 'x', a, b, 'z', c, d)); else G.push(gap('y', at, 'x', Math.min(...H.map((e) => e[0])), Math.max(...H.map((e) => e[1])), 'z', Math.min(...H.map((e) => e[2])), Math.max(...H.map((e) => e[3])))); };
    const over = recs.filter((b) => b.x1 > r.x0 && b.x0 < r.x1 && b.z1 > r.z0 && b.z0 < r.z1); flat(this.top, over.filter((b) => b.y1 > this.top - 0.3 && b.y0 < this.top + 0.7 && b.y0 > r.y0 + 1.7)); flat(r.y0, over.filter((b) => b.y1 > r.y0 - 0.5 && b.y1 < r.y0 + 0.2)); return G;
  }
  /** Note everything that already stands in the room. */
  plan() {
    const r = this.r, i = 0.06, wall = (b) => (b.x1 < this.x0 + 0.03 || b.x0 > this.x1 - 0.03 || b.z1 < this.z0 + 0.03 || b.z0 > this.z1 - 0.03);
    for (const b of this.near) { if (b.y1 < this.fy + 0.05 || b.y0 > this.fy + 2.1 || wall(b) || b.x1 < r.x0 + i || b.x0 > r.x1 - i || b.z1 < r.z0 + i || b.z0 > r.z1 - i) continue; this.occ.push({ x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, y0: b.y0, y1: b.y1, box: 1 }); }
    const inR = (x, y, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && y > r.y0 - 0.2 && y < r.y0 + 2.4;
    for (const p of this.K.props) if (inR(p.x, p.y, p.z)) { const [a, h, d] = PROP[p.n] || [0.5, 0.6, 0.5], s = p.s || 1, q = Math.abs(Math.sin(p.yaw)) > 0.7, X = ((q ? d : a) * s) / 2, Z = ((q ? a : d) * s) / 2; this.occ.push({ x0: p.x - X, z0: p.z - Z, x1: p.x + X, z1: p.z + Z, y0: p.y, y1: p.y + h * s }); }
    for (const l of loot) if (inR(l.x, l.y, l.z)) { const [a, d] = LOOT[l.type] || [0.7, 0.6], m = Math.max(a, d) / 2 + 0.05, sx = Math.sin(l.rot || 0), cz = Math.cos(l.rot || 0); this.occ.push({ x0: l.x - m + Math.min(0, sx * 0.6), z0: l.z - m + Math.min(0, cz * 0.6), x1: l.x + m + Math.max(0, sx * 0.6), z1: l.z + m + Math.max(0, cz * 0.6), y0: r.y0, y1: r.y0 + 2.4, loot: 1 }); }
    const P = this.K.sp; for (let i = 0; i < P.length; i += 18) { const X = [P[i], P[i + 3], P[i + 6]], Y = [P[i + 1], P[i + 7]], Z = [P[i + 2], P[i + 5], P[i + 8]], x = Math.min(...X), z = Math.min(...Z), x1 = Math.max(...X), z1 = Math.max(...Z), y = Math.min(...Y); if (inR((x + x1) / 2, y + 0.2, (z + z1) / 2)) this.occ.push({ x0: x - 0.05, z0: z - 0.05, x1: x1 + 0.05, z1: z1 + 0.05, y0: y, y1: Math.max(...Y), sign: 1 }); }   // boards on the walls
    for (const d of doors) { const X = d.axis === 'x', m = 1.05, a = [d.a - 0.2, d.b + 0.2], q = X ? { x0: a[0], x1: a[1], z0: d.fixed - m, z1: d.fixed + m } : { z0: a[0], z1: a[1], x0: d.fixed - m, x1: d.fixed + m }; if (d.y1 < r.y0 || d.y0 > r.y0 + 1 || q.x1 < r.x0 || q.x0 > r.x1 || q.z1 < r.z0 || q.z0 > r.z1) continue; this.occ.push({ ...q, y0: r.y0, y1: r.y0 + 2.1, door: 1 }); }
  }
  free(x0, z0, x1, z1, y0, y1, pass) { return x0 > this.x0 - 0.02 && x1 < this.x1 + 0.02 && z0 > this.z0 - 0.02 && z1 < this.z1 + 0.02 && !this.occ.some((b) => (!pass || !b.loot) && b.x1 > x0 + 0.01 && b.x0 < x1 - 0.01 && b.z1 > z0 + 0.01 && b.z0 < z1 - 0.01 && b.y1 > y0 && b.y0 < y1); }
  at(x, z, yaw = 0, y = this.fy) { return new At(this.K, x, y, z, yaw); }
  /** Local frame at a wall: u = coordinate along it, h = height above the floor. */
  wallAt(s, u, h = 0) { const f = this.f[s]; return f.X ? this.at(u, f.f, YAW[s], this.fy + h) : this.at(f.f, u, YAW[s], this.fy + h); }
  /** Put an item of ITEMS at a free piece of wall. side: letters to try; at: wanted coordinate along the wall; o goes to the item. Returns its frame or null. */
  put(name, o = {}) {
    const I = ITEMS[name], { side = 'nswe', at = null, h: hy = I.y0 || 0, w = I.w, d = I.d } = o, C = []; if (!I) { console.warn('[dam-rooms]', name); return null; }
    for (const s of side) { const f = this.f[s]; if (!f) continue; for (let u = f.u0 + w / 2 + 0.05; u <= f.u1 - w / 2 - 0.05; u += 0.11) { const v0 = this.fy + hy, v1 = v0 + I.h; if (v1 > this.cy + 0.02 || f.ops.some((q) => q[1] > u - w / 2 && q[0] < u + w / 2 && q[3] > v0 + 0.02 && q[2] < v1 - 0.04)) continue; const g = (e) => (f.X ? [u - w / 2, f.n > 0 ? f.f : f.f - e, u + w / 2, f.n > 0 ? f.f + e : f.f] : [f.n > 0 ? f.f : f.f - e, u - w / 2, f.n > 0 ? f.f + e : f.f, u + w / 2]); if (!this.free(...g(d), v0, v1)) continue; if (d > 0.3 && !hy && !this.free(...g(d + (I.front || 0.72)), v0, v0 + 1.6, true)) continue; C.push([s, u, g(d), at == null ? this.R() : Math.abs(u - at) + side.indexOf(s) * 40]); } }
    if (!C.length) return null; C.sort((a, b) => a[3] - b[3]); const [s, u, q] = C[0], A = this.wallAt(s, u, hy), v0 = this.fy + hy; this.occ.push({ x0: q[0], z0: q[1], x1: q[2], z1: q[3], y0: v0, y1: v0 + I.h });
    if (I.solid && o.solid !== false) this.w.B(q[0], v0, q[1], q[2], v0 + I.h, q[3], I.solid, { visible: false }); if (!hy && d > 0.2) A.shade(0, d / 2, w, d, 0.62); I.f(A, this.R, o); return A;
  }
  /** Free place on the floor for w × d, nearest to (x, z). Reserves it. Returns the frame at its middle. */
  spot(x, z, w, d, { yaw = 0, h = 0.5, solid = null, max = 9, m = 0.03 } = {}) {
    const q = Math.abs(Math.sin(yaw)) > 0.7, X = (q ? d : w) / 2 + m, Z = (q ? w : d) / 2 + m; let best = null, bd = max * max; for (let i = -24; i <= 24; i++) for (let j = -24; j <= 24; j++) { const a = x + i * 0.2, b = z + j * 0.2, e = i * i * 0.04 + j * j * 0.04; if (e < bd && this.free(a - X, b - Z, a + X, b + Z, this.fy, this.fy + h)) { bd = e; best = [a, b]; } } if (!best) return null;
    this.occ.push({ x0: best[0] - X, z0: best[1] - Z, x1: best[0] + X, z1: best[1] + Z, y0: this.fy, y1: this.fy + h }); if (solid) this.w.B(best[0] - X + m, this.fy, best[1] - Z + m, best[0] + X - m, this.fy + h, best[1] + Z - m, solid, { visible: false }); return this.at(best[0], best[1], yaw);
  }
  // ---------------- surfaces
  /** Cover the walls. spec: { wall: [kind, colour], dado: [kind, colour, height], line: colour, skirt: colour, cap } */
  walls({ wall, dado, line, skirt, cap, sides = 'nswe', o = {} }) {
    const K = this.K, [dk, dc, dh = 0] = dado || [], yb = this.fy - 0.004, yd = Math.min(yb + dh, this.cy), S = K.b('solid'), P = K.b('plank'); P.uvs = 0.6;
    for (const s of sides) {
      const f = this.f[s]; if (!f) continue; const ax = f.X ? 'x' : 'z', q = f.f + f.n * 0.006, off = [(f.f * 0.37) % 1, 0]; if (dado) finRect(K, dk, ax, q, f.u0, f.u1, yb, yd, f.n, dc, { ops: f.ops, ao: [0.45, 0, 0.32], off, ...o.dado }); if (wall) finRect(K, wall[0], ax, q, f.u0, f.u1, yd, this.cy + 0.01, f.n, wall[1], { ops: f.ops, ao: [dado ? 0 : 0.42, 0.26, 0.32], off, ...o.wall });
      const strip = (B, v0, v1, t, c) => { for (const [a, b] of this.runs(f, (v0 + v1) / 2)) { const e = [Math.min(f.f, f.f + f.n * t), Math.max(f.f, f.f + f.n * t)]; if (f.X) B.box(a, v0, e[0], b, v1, e[1], c); else B.box(e[0], v0, a, e[1], v1, b, c); } };
      if (skirt) strip(S, yb, yb + 0.09, 0.014, skirt); if (line) strip(S, yd - 0.022, yd + 0.022, 0.0085, line); if (cap) strip(P, yd - 0.03, yd + 0.025, 0.026, cap);
    }
  }
  /** Solid stretches of a wall at height v. */
  runs(f, v) { let L = [[f.u0, f.u1]]; for (const q of f.ops) if (v > q[2] && v < q[3]) L = L.flatMap(([a, b]) => (q[1] <= a || q[0] >= b ? [[a, b]] : [[a, q[0]], [q[1], b]])).filter(([a, b]) => b - a > 0.02); return L; }
  /** Ceiling lining, hung `drop` below the slab; holes [x0, x1, z0, z1] are left open (broken edges, laths and the slab show). */
  ceil([kind, color], { drop = 0.02, holes = [], stairs = [], turn = false } = {}) {
    this.cy = this.top - drop; this.ceilHoles = holes; finRect(this.K, kind, 'y', this.cy, this.x0, this.x1, this.z0, this.z1, -1, color, { ops: [...holes, ...stairs], ao: [0, 0, 0.36], turn });
    const P = this.K.b('plank'), R = this.R; P.uvs = 0.6; for (const [a, b, c, d] of holes) { finBox(this.K, 'soot', (a + b) / 2, this.top - 0.03, (c + d) / 2, b - a + 0.5, 0.02, d - c + 0.5, '#5a544a', 0, R); for (let x = Math.ceil(a / 0.45) * 0.45; x < b; x += 0.45) P.box(x - 0.02, this.cy + 0.01, c - 0.2, x + 0.02, this.cy + 0.055, d + 0.2, '#8a6a48'); for (let i = 0; i < 5; i++) { const q = i % 4, X = q < 2, w = Math.min(0.34 + R() * 0.5, (X ? b - a : d - c) * 0.8), l = 0.26 + R() * 0.34, t = 0.55 + R() * 0.8, u = (X ? a : c) + w / 2 + R() * ((X ? b - a : d - c) - w), A = X ? this.at(u, q ? d : c, q ? Math.PI : 0, this.cy) : this.at(q === 2 ? a : b, u, q === 2 ? Math.PI / 2 : -Math.PI / 2, this.cy), y = -Math.sin(t) * l, z = Math.cos(t) * l, k = 0.6 + R() * 0.4, L = [[-w / 2, 0, 0], [w / 2, 0, 0], [w * 0.44, y * k, z * k], [w * 0.05, y, z], [-w * 0.46, y * (1.4 - k), z * (1.4 - k)]]; for (const [e, f, g] of [[0, 1, 2], [0, 2, 3], [0, 3, 4]]) { A.quad('plaster', [L[e], L[f], L[g], L[g]], color); A.quad('plaster', [L[g], L[f], L[e], L[e]], '#8a8274'); } } { const A = this.at((a + b) / 2, (c + d) / 2, 0.4, this.top - 0.03); A.tube('solid', [[-0.2, 0, 0.1], [-0.16, -0.3, 0.12], [0.02, -0.62, 0.05], [0.04, -0.86, 0.08]], 0.007, '#1a1a18', 4); A.tube('solid', [[0.24, 0, -0.1], [0.2, -0.42, -0.06], [0.27, -0.6, -0.02]], 0.006, '#7a2a20', 4); } rubble(this.at((a + b) / 2, (c + d) / 2), 0, 0, Math.max(b - a, d - c) * 0.55, 16, R, kind, color); }
  }
  floor([kind, color], { x0 = this.x0, x1 = this.x1, z0 = this.z0, z1 = this.z1, ops = [], lift = 0.002, turn = false } = {}) { finRect(this.K, kind, 'y', this.fy + lift, x0, x1, z0, z1, 1, color, { ops, ao: [0, 0, 0.42], turn, doors: doors.filter((d) => d.y0 < this.fy + 1 && d.y1 > this.fy + 1).map((d) => (d.axis === 'x' ? [(d.a + d.b) / 2, d.fixed] : [d.fixed, (d.a + d.b) / 2])).filter(([a, b]) => a > x0 - 0.8 && a < x1 + 0.8 && b > z0 - 0.8 && b < z1 + 0.8) }); }
  // ---------------- light
  /** Hang a lamp. type: twin, single, louver, ring, bulb, cage, lantern, spot. off: broken. own: does not need the grid. */
  lamp(type, x = this.cx, z = this.cz, { yaw = this.x1 - this.x0 >= this.z1 - this.z0 ? 0 : PI / 2, off = false, flk = false, col, pow = 1, y = null, own = false, dir = 0 } = {}) {
    const K = this.K, c = this.cy, A = this.at(x, z, yaw, y ?? c), L = (dy, s, o = {}) => this.lamps.push({ x, y: (y ?? c) + dy, z, s: s || [0, 0, 0], yaw, pow: off ? 0 : pow * this.dim, flk, own, drop: 0.35, decay: 1.15, ...o }), W = '#e4e6e0', dark = '#7c807c';
    if (type === 'twin' || type === 'single') { const n = type === 'twin' ? [-0.075, 0.075] : [0], hang = c - this.fy > 2.75 ? 0.24 : 0.03, w = type === 'twin' ? 0.15 : 0.06; A.box('steel', -0.63, -hang - 0.02, -w, 0.63, -hang + 0.03, w, W); if (hang > 0.1) for (const s of [-0.42, 0.42]) A.box('steel', s - 0.01, -hang, -0.01, s + 0.01, 0, 0.01, '#8a8f8c'); for (const s of [-0.61, 0.61]) A.box('steel', s - 0.018, -hang - 0.065, -w, s + 0.018, -hang - 0.02, w, W); n.forEach((q, i) => { const [px, , pz] = A.p(0, 0, q), dead = off || (type === 'twin' && i && this.R() < 0.25); if (dead) A.box('solid', -0.59, -hang - 0.058, q - 0.014, 0.59, -hang - 0.03, q + 0.014, dark); else this.lamps.push({ x: px, y: c - hang - 0.044, z: pz, yaw, s: [2.14, 0.55, 0.055], pow: i ? 0 : pow * this.dim, flk, own, drop: 0.35, decay: 1.15, col: col || '#f3f0e2', glow: col || '#fbf7ea' }); }); }
    else if (type === 'louver') { A.box('steel', -0.62, -0.05, -0.31, 0.62, 0.01, 0.31, W); if (off) A.box('solid', -0.58, -0.052, -0.27, 0.58, -0.049, 0.27, '#4a4d4c'); else L(-0.052, [2.1, 0.1, 0.98], { col: col || '#eef3f6', glow: '#dfe6e8' }); for (let i = 0; i < 9; i++) A.box('steel', -0.6 + i * 0.145, -0.085, -0.29, -0.592 + i * 0.145, -0.05, 0.29, '#c9ccc6'); for (const q of [-0.29, 0, 0.282]) A.box('steel', -0.6, -0.085, q, 0.6, -0.05, q + 0.008, '#c9ccc6'); }
    else if (type === 'ring') { const h = -0.62; A.tube('solid', [[0, 0, 0], [0.01, h + 0.12, 0]], 0.006, '#3a3630', 4); for (const [a, b, e, f] of [[-0.22, -0.22, 0.22, -0.2], [-0.22, 0.2, 0.22, 0.22], [-0.22, -0.22, -0.2, 0.22], [0.2, -0.22, 0.22, 0.22]]) A.box('plank', a, h, b, e, h + 0.13, f, '#a07c50'); A.box('card', -0.21, h + 0.115, -0.21, 0.21, h + 0.125, 0.21, '#e6dfc8'); for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * PI, b = ((i + 0.98) / 10) * 2 * PI, r = 0.15, B = A.sub((Math.cos(a) + Math.cos(b)) * r / 2, h + 0.03, (Math.sin(a) + Math.sin(b)) * r / 2, -(a + b) / 2 + PI / 2); if (off) B.box('solid', -0.05, 0, -0.014, 0.05, 0.028, 0.014, dark); else B.glow(-0.05, 0, -0.014, 0.05, 0.028, 0.014, '#fff2d8', 1.7); } A.tube('solid', [[0.02, h, 0], [0.02, h - 0.42, 0]], 0.003, '#c8b88a', 3); L(h, null, { drop: 0.12, col: col || '#ffe9c4' }); }
    else if (type === 'bulb') { const h = -0.45; A.tube('solid', [[0, 0, 0], [0.008, h, 0.004]], 0.005, '#2a2824', 4); A.cyl('solid', 0.008, h - 0.05, 0, 0.018, 0.055, '#2a2824', { seg: 8 }); A.cyl('steel', 0.008, h - 0.02, 0, 0.13, 0.05, '#5d6a62', { seg: 14, rTop: 0.02 }); if (off) A.cyl('glass', 0.008, h - 0.13, 0, 0.03, 0.08, '#8a8f8a', { seg: 8 }); else A.glow(-0.018, h - 0.115, -0.026, 0.034, h - 0.055, 0.026, '#ffd9a0', 2.4); L(h - 0.1, null, { drop: 0.12, col: col || '#ffbf74', pow: off ? 0 : pow * this.dim * 0.9 }); }
    else if (type === 'cage') { A.cyl('steel', 0, -0.03, 0, 0.11, 0.03, '#6d7a72', { seg: 14 }); if (!off) A.glow(-0.05, -0.12, -0.05, 0.05, -0.035, 0.05, col || '#ffe0ac', 1.9); else A.cyl('glass', 0, -0.13, 0, 0.055, 0.1, '#6a6f6a', { seg: 10 }); for (let i = 0; i < 6; i++) { const a = i * PI / 3, p = [Math.cos(a) * 0.09, Math.sin(a) * 0.09]; A.tube('steel', [[p[0], -0.03, p[1]], [p[0], -0.13, p[1]], [p[0] * 0.3, -0.165, p[1] * 0.3]], 0.005, '#8a8f8c', 4); } L(-0.1, null, { drop: 0.35, col: col || '#ffd59a' }); }
    else if (type === 'lantern') { A.cyl('steel', 0, 0, 0, 0.075, 0.05, '#4a5a4a', { seg: 12 }); A.glow(-0.032, 0.06, -0.032, 0.032, 0.17, 0.032, col || '#ffcf8a', 2.6, true); A.cyl('steel', 0, 0.19, 0, 0.07, 0.035, '#4a5a4a', { seg: 12, rTop: 0.03 }); for (const s of [-0.06, 0.06]) A.tube('steel', [[s, 0.05, 0], [s, 0.19, 0]], 0.005, '#8a8f8c', 4); A.tube('steel', [[-0.05, 0.22, 0], [-0.03, 0.32, 0], [0.03, 0.32, 0], [0.05, 0.22, 0]], 0.005, '#8a8f8c', 4); A.pool(0, 0.003, 0, 0.9, '#ffb45a', 0.5); L(0.14, null, { drop: -0.34, col: col || '#ffb668', pow: pow * 0.3, own: true, decay: 1.3 }); }
    else if (type === 'spot') { for (let i = 0; i < 3; i++) { const a = i * 2.1; A.tube('steel', [[Math.cos(a) * 0.34, 0.01, Math.sin(a) * 0.34], [0, 0.55, 0]], 0.012, '#c8a020', 5); } A.tube('steel', [[0, 0.5, 0], [0, 1.45, 0]], 0.014, '#c8a020', 5); const B = A.sub(0, 1.5, 0, dir - yaw); B.box('solid', -0.14, -0.09, -0.07, 0.14, 0.1, 0.03, '#c8a020'); if (off) B.box('glass', -0.12, -0.07, 0.03, 0.12, 0.08, 0.034, '#8a8f8a'); else B.glow(-0.12, -0.07, 0.031, 0.12, 0.08, 0.036, '#fff0cc', 3, true); A.tube('solid', [[0, 1.4, 0], [0.1, 0.6, 0.05], [0.22, 0.02, 0.2], [0.9, 0.01, 0.5]], 0.007, '#1c1c1a', 4); A.shade(0, 0, 0.5, 0.5, 0.35); this.lamps.push({ x: x + Math.sin(dir) * 0.5, y: this.fy + 1.6, z: z + Math.cos(dir) * 0.5, s: [0, 0, 0], yaw, pow: off ? 0 : pow * 0.5, flk, own: true, drop: 0, col: col || '#ffe2b0', decay: 1.2 }); }
    return A;
  }
  /** Same lamp on a grid of nx × nz. bad: share of broken ones. */
  grid(type, nx, nz, o = {}) { const W = this.x1 - this.x0, D = this.z1 - this.z0; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = this.x0 + ((i + 0.5) * W) / nx, z = this.z0 + ((j + 0.5) * D) / nz; if (o.skip && x > o.skip[0] && x < o.skip[1] && z > o.skip[2] && z < o.skip[3]) continue; const bad = this.R() < (o.bad || 0); this.lamp(type, x, z, { ...o, off: bad, flk: !bad && this.R() < (o.flk || 0) }); } }
  /** Contact shadows of everything built from boxes (and the dark under tables). */
  ground() { for (const b of this.occ) if (b.box && b.y0 < this.fy + 0.12 && b.y1 > this.fy + 0.12) { const w = b.x1 - b.x0, d = b.z1 - b.z0; if (w * d > 0.03 && w * d < 14) { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; shade(this.K, x, this.fy + 0.004, z, w, d, 0, 0.72, 0.15); if (w * d > 0.45) shade(this.K, x, this.fy + 0.0035, z, w, d, 0, 0.3, 0.5); } } }
}

/** Build everything. stories: { "x,z,y" (rounded corner of the room): (room) => {} }. */
export function dressRooms(w, K, stories, pre) {
  recs = w.recs; doors = w.doorways || []; loot = w.loot; const was = K.region; let i = 0, n = 0; pre?.(w, K);
  for (const r of w.rooms || []) {
    const key = `${Math.round(r.x0)},${Math.round(r.z0)},${Math.round(r.y0)}`, S = stories[key]; i++; K.region = 'in:' + Math.floor(r.x0 / 26) + ':' + Math.floor(r.z0 / 22) + ':' + (r.y0 > 45 ? 2 : r.y0 > 38 ? 1 : 0); const p = new Room(w, K, r, 1000 + i * 17); r.gaps = key === '-95,-124,21' ? null : p.gaps();      // that shed has slits under its eaves which no box tells of: there everything is drawn
    LAID.list = [];
    if (S) { S(p); if (p.lamps.length || p.noLamp) r.lamps = p.lamps; n++; } p.ground(); if (r.y0 > 35 || (r.y0 > -0.5 && !(r.z0 > 12 && r.z1 < 37 && Math.abs(r.x0) < 40))) lampLight(LAID.list, p.lamps); LAID.list = null;
  }
  K.region = was; recs = []; return n;
}
void halo; void print;
