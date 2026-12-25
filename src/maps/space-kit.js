// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: construction kit.
//  • Geometry: chamfered boxes, tubes, lathes, tori, subdivided panels… merged into one mesh per material and
//    region. Everything carries its lighting zone, so the lamps of a room can be baked into the vertices.
//  • Interiors: room() = panelled walls (atlas modules), ribs, light strips, floor and ceiling around the openings
//    + the matching collision walls; hatch frames; windows.
//  • Signs (one lettering atlas), animated-looking screens (one atlas), lamps.
//  • bake(): direct light of the lamps with shadows from the collision boxes (+ bounce when `gi`), see tools/space/bake.mjs.
// Collision always comes from World.B() / World.wall() boxes, never from this geometry.
// ============================================================
import * as THREE from 'three';
import { canvasTexture, clamp, lerp } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { hullShell } from './space-hull.js';
import { TILE, ZONES } from './space-mat.js';

const PI = Math.PI, RAW = new Set(['glow', 'glowE', 'beacon', 'blink', 'pulse', 'd:lamp', 'algae', 'pool', 'shade']);   // self-lit: no baked light, no shadows
export const GO = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic","Meiryo",sans-serif';
const EN = '"Helvetica Neue","Bahnschrift","Arial Narrow",Arial,sans-serif';
const _c = new THREE.Color();
export const rgb = (c) => (Array.isArray(c) ? c : (_c.set(c), [_c.r, _c.g, _c.b]));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(a[0], a[1], a[2]) || 1, norm = (a) => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; };
const mixv = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE = [1, 1, 1];

/** Growing typed arrays: position, normal (i8), uv, colour (linear), zone, optional slide, index. */
class Geo {
  constructor(mat) { this.mat = mat; this.n = 0; this.m = 0; this.cap = 2048; this.P = new Float32Array(this.cap * 3); this.N = new Int8Array(this.cap * 4); this.U = new Float32Array(this.cap * 2); this.C = new Float32Array(this.cap * 3); this.Z = new Uint8Array(this.cap); this.Q = new Uint8Array(this.cap); this.S = null; this.I = new Uint32Array(4096); }
  grow() { this.cap *= 2; for (const [k, s] of [['P', 3], ['N', 4], ['U', 2], ['C', 3], ['Z', 1], ['Q', 1], ['S', 4]]) { if (!this[k]) continue; const a = new this[k].constructor(this.cap * s); a.set(this[k]); this[k] = a; } }
  idx(a, b, c) { if (this.m + 3 > this.I.length) { const q = new Uint32Array(this.I.length * 2); q.set(this.I); this.I = q; } this.I[this.m++] = a; this.I[this.m++] = b; this.I[this.m++] = c; }
}

/** Regions with a layer of fine parts (K.fine = 1: bolts, cables, drawn within 24 m · 2: things behind windows, within 46 m). */
const FINE = /^(x?hangar|veh|land|shuttle|xhab|xops|xsci|xlock)/;
export class SpaceKit {
  constructor(w, M) {
    this.w = w; this.M = M; this.geos = new Map(); this.reg = 'x'; this.zone = 0; this.T = null; this.stack = [];
    this.lamps = []; this.zones = [{ name: '屋外', power: null, air: false, rects: [] }]; this.signs = []; this.sg = { p: [], n: [], u: [], z: [], e: [] }; this.sc = { p: [], n: [], u: [], z: [], e: [] };
    this.rnd = mulberry32(2077);
  }

  // ---------------------------------------------------------------- state
  /** Declare a lighting / pressure zone and make it current. rects: [x0, z0, x1, z1, y0, y1]. power: 'main' | 'aux' | null (always on). */
  defZone(id, name, o = {}) { const i = this.zones.length; if (i >= ZONES) console.warn('[space] too many zones'); this.zones.push({ id, name, power: o.power === undefined ? 'main' : o.power, air: o.air !== false, g: o.g ?? (o.air !== false), rects: o.rects || [], light: o.light ?? 0.9, open: !!o.open }); this.zone = i; return i; }
  use(id) { this.zone = this.zones.findIndex((z) => z.id === id); if (this.zone < 0) { console.warn('[space] zone?', id); this.zone = 0; } return this; }
  out() { this.zone = 0; return this; }
  region(r) { this.reg = r; return this; }
  /** Build fn(far) twice under its own region: in detail (seen within 46 m) and coarse (beyond that, without collision, lamps, signs, fine parts). */
  lod(reg, fn) { const r = this.reg; this.reg = reg; if (this.low) { fn(false); this.reg = r; return this; } this.tag = 'n'; fn(false); this.tag = 'l'; this.mute = this.low = true; fn(true); this.tag = null; this.mute = this.low = false; this.reg = r; return this; }
  /** Run fn with everything placed at (x, y, z), turned by yaw (and optionally pitch / roll). */
  at(x, y, z, yaw, fn, pitch = 0, roll = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), new THREE.Vector3(1, 1, 1));
    this.stack.push(this.T); this.T = this.T ? this.T.clone().multiply(m) : m; fn(this); this.T = this.stack.pop(); return this;
  }
  _g(mat) { if (this.slide && !mat.startsWith('d:')) mat = 'd:' + mat; if (this.tag === 'l' && this.fine) return new Geo(mat); const k = mat + '|' + (this.slide ? 'parts' : this.tag === 'l' ? this.reg + '|l' : this.fine && FINE.test(this.reg) ? this.reg + '|' + this.fine : this.tag ? this.reg + '|n' : this.reg); let g = this.geos.get(k); if (!g) { g = new Geo(mat); this.geos.set(k, g); } return g; }
  _xf(p) { const e = this.T.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]]; }
  _xn(n) { const e = this.T.elements; return [e[0] * n[0] + e[4] * n[1] + e[8] * n[2], e[1] * n[0] + e[5] * n[1] + e[9] * n[2], e[2] * n[0] + e[6] * n[1] + e[10] * n[2]]; }
  /** Append a vertex, returns its index. */
  _v(g, p, n, u, v, c) {
    if (this.T) { p = this._xf(p); n = this._xn(n); } if (g.n === g.cap) g.grow(); const i = g.n++, a = i * 3, b = i * 4; g.P[a] = p[0]; g.P[a + 1] = p[1]; g.P[a + 2] = p[2]; g.N[b] = Math.round(n[0] * 127); g.N[b + 1] = Math.round(n[1] * 127); g.N[b + 2] = Math.round(n[2] * 127); g.U[i * 2] = u; g.U[i * 2 + 1] = v; g.C[a] = c[0]; g.C[a + 1] = c[1]; g.C[a + 2] = c[2]; g.Z[i] = this.zone; g.Q[i] = this._sm ? 1 : 0;
    if (this.slide) { g.S ||= new Float32Array(g.cap * 4); g.S.set(this.slide, b); } return i;
  }

  // ---------------------------------------------------------------- primitives
  /** Triangle, counter-clockwise from the front. ns: one normal or three; uv: three [u, v] (default: planar, metres / tile). */
  tri(mat, a, b, c, col = WHITE, uv = null, ns = null) {
    const g = this._g(mat); col = rgb(col); let na, nb, nc; if (ns && Array.isArray(ns[0])) [na, nb, nc] = ns; else na = nb = nc = ns || norm(cross(sub(b, a), sub(c, a)));
    if (!uv) uv = [this._planar(mat, a, na), this._planar(mat, b, na), this._planar(mat, c, na)];
    g.idx(this._v(g, a, na, uv[0][0], uv[0][1], col), this._v(g, b, nb, uv[1][0], uv[1][1], col), this._v(g, c, nc, uv[2][0], uv[2][1], col));
  }
  _planar(mat, p, n) { const t = TILE[mat.replace('d:', '')] || 1, ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]); return ay >= ax && ay >= az ? [p[0] / t, -p[2] / t] : ax >= az ? [-p[2] * Math.sign(n[0] || 1) / t, p[1] / t] : [p[0] * Math.sign(n[2] || 1) / t, p[1] / t]; }
  quad(mat, a, b, c, d, col = WHITE, uv = null, ns = null) {
    const g = this._g(mat), n4 = ns && Array.isArray(ns[0]); col = rgb(col); let n = ns; if (!ns) { n = cross(sub(b, a), sub(c, a)); if (n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 1e-14) n = cross(sub(c, a), sub(d, a)); n = norm(n); } const q = n4 ? n[0] : n; if (!uv) uv = [this._planar(mat, a, q), this._planar(mat, b, q), this._planar(mat, c, q), this._planar(mat, d, q)];
    const A = this._v(g, a, n4 ? ns[0] : n, uv[0][0], uv[0][1], col), B = this._v(g, b, n4 ? ns[1] : n, uv[1][0], uv[1][1], col), D = this._v(g, c, n4 ? ns[2] : n, uv[2][0], uv[2][1], col), E = this._v(g, d, n4 ? ns[3] : n, uv[3][0], uv[3][1], col); g.idx(A, B, D); g.idx(A, D, E);
  }
  /** Subdivided parallelogram: origin o (bottom left seen from the front), edge vectors ex (right) and ey (up). uv = [u0, v0, u1, v1] or null (planar). step: max cell size (m) for the baked light. */
  face(mat, o, ex, ey, { uv = null, col = WHITE, step = 1.0, tint = null } = {}) {
    const nu = Math.max(1, Math.ceil(len(ex) / step - 0.01)), nv = Math.max(1, Math.ceil(len(ey) / step - 0.01)), n = norm(cross(ex, ey)); col = rgb(col);
    const P = (i, j) => add(add(o, ex, i / nu), ey, j / nv), Q = (i, j) => (uv ? [lerp(uv[0], uv[2], i / nu), lerp(uv[1], uv[3], j / nv)] : this._planar(mat, P(i, j), n));
    const g = this._g(mat), first = g.n; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = Q(i, j); this._v(g, P(i, j), n, u[0], u[1], tint ? tint(i / nu, j / nv, col) : col); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = first + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1; g.idx(a, b, c); g.idx(a, c, d); }
  }
  /** Box with chamfered edges (bev, m). skip: faces to leave out: n s e w t b. */
  box(mat, x0, y0, z0, x1, y1, z1, { bev = 0.02, col = WHITE, skip = '', step = 1.6 } = {}) {
    if (mat === 'grate' && !skip) { if (Math.abs(y1 - y0) > 0.012) this.box('steel', x0, y0, z0, x1, y1, z1, { bev: 0, col, skip: 'tb', step }); skip = 'nsew'; }   // banding bar round the open field
    if (x1 < x0) [x0, x1] = [x1, x0]; if (y1 < y0) [y0, y1] = [y1, y0]; if (z1 < z0) [z0, z1] = [z1, z0];
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; if (this.low || Math.min(dx, dy, dz) < 0.022 || Math.max(dx, dy, dz) < 0.11) bev = 0; col = rgb(col); const b = Math.min(bev, (x1 - x0) * 0.49, (y1 - y0) * 0.49, (z1 - z0) * 0.49), F = (o, ex, ey) => this.face(mat, o, ex, ey, { col, step });
    const X0 = x0 + b, X1 = x1 - b, Y0 = y0 + b, Y1 = y1 - b, Z0 = z0 + b, Z1 = z1 - b, has = (f) => !skip.includes(f);
    if (has('s')) F([X0, Y0, z1], [X1 - X0, 0, 0], [0, Y1 - Y0, 0]); if (has('n')) F([X1, Y0, z0], [X0 - X1, 0, 0], [0, Y1 - Y0, 0]);
    if (has('e')) F([x1, Y0, Z1], [0, 0, Z0 - Z1], [0, Y1 - Y0, 0]); if (has('w')) F([x0, Y0, Z0], [0, 0, Z1 - Z0], [0, Y1 - Y0, 0]);
    if (has('t')) F([X0, y1, Z1], [X1 - X0, 0, 0], [0, 0, Z0 - Z1]); if (has('b')) F([X0, y0, Z0], [X1 - X0, 0, 0], [0, 0, Z1 - Z0]);
    if (b < 0.002) return;
    const q = (a, bb, c, d) => this.quad(mat, a, bb, c, d, col), v = !has('b');
    // vertical edges
    if (has('s') && has('e')) q([X1, Y0, z1], [x1, Y0, Z1], [x1, Y1, Z1], [X1, Y1, z1]); if (has('s') && has('w')) q([x0, Y0, Z1], [X0, Y0, z1], [X0, Y1, z1], [x0, Y1, Z1]);
    if (has('n') && has('e')) q([x1, Y0, Z0], [X1, Y0, z0], [X1, Y1, z0], [x1, Y1, Z0]); if (has('n') && has('w')) q([X0, Y0, z0], [x0, Y0, Z0], [x0, Y1, Z0], [X0, Y1, z0]);
    if (has('t')) {
      if (has('s')) q([X0, Y1, z1], [X1, Y1, z1], [X1, y1, Z1], [X0, y1, Z1]); if (has('n')) q([X1, Y1, z0], [X0, Y1, z0], [X0, y1, Z0], [X1, y1, Z0]);
      if (has('e')) q([x1, Y1, Z1], [x1, Y1, Z0], [X1, y1, Z0], [X1, y1, Z1]); if (has('w')) q([x0, Y1, Z0], [x0, Y1, Z1], [X0, y1, Z1], [X0, y1, Z0]);
      const t = (a, bb, c) => this.tri(mat, a, bb, c, col); if (has('s') && has('e')) t([X1, Y1, z1], [x1, Y1, Z1], [X1, y1, Z1]); if (has('s') && has('w')) t([x0, Y1, Z1], [X0, Y1, z1], [X0, y1, Z1]); if (has('n') && has('e')) t([x1, Y1, Z0], [X1, Y1, z0], [X1, y1, Z0]); if (has('n') && has('w')) t([X0, Y1, z0], [x0, Y1, Z0], [X0, y1, Z0]);
    }
    if (!v) {
      if (has('s')) q([X1, Y0, z1], [X0, Y0, z1], [X0, y0, Z1], [X1, y0, Z1]); if (has('n')) q([X0, Y0, z0], [X1, Y0, z0], [X1, y0, Z0], [X0, y0, Z0]);
      if (has('e')) q([x1, Y0, Z0], [x1, Y0, Z1], [X1, y0, Z1], [X1, y0, Z0]); if (has('w')) q([x0, Y0, Z1], [x0, Y0, Z0], [X0, y0, Z0], [X0, y0, Z1]);
    }
  }
  /** Centred box: (cx, y0, cz) base centre. */
  cbox(mat, cx, y0, cz, w, h, d, o) { this.box(mat, cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2, o); }
  /** Surface of revolution. prof: [[r, t]…] along the axis from (x, y, z); smooth normals except at creases (> `crease` rad). a0..a1: sweep. */
  lathe(mat, prof, x, y, z, { seg = 16, axis = 'y', col = WHITE, a0 = 0, a1 = PI * 2, crease = 0.6, flip = false, uvs = null } = {}) {
    if (this.low && seg > 8) seg = Math.max(8, Math.round(seg * (this.tag ? 0.42 : 0.6))); col = rgb(col); const S = [], tl = TILE[mat] || 1; for (let i = 1; i < prof.length; i++) { const dr = prof[i][0] - prof[i - 1][0], dt = prof[i][1] - prof[i - 1][1], l = Math.hypot(dr, dt) || 1; S.push([dt / l, -dr / l, l]); }
    const P = (r, t, a) => { const c = Math.cos(a) * r, s = Math.sin(a) * r; return axis === 'y' ? [x + c, y + t, z - s] : axis === 'x' ? [x + t, y + c, z + s] : [x + c, y + s, z + t]; }, N = (q, a) => { const c = Math.cos(a) * q[0], s = Math.sin(a) * q[0], k = flip ? -1 : 1; return axis === 'y' ? [c * k, q[1] * k, -s * k] : axis === 'x' ? [q[1] * k, c * k, s * k] : [c * k, s * k, q[1] * k]; };
    const R = Math.max(...prof.map((p) => p[0])); seg = this._seg(seg, R); let v0 = 0;
    for (let i = 0; i < S.length; i++) {
      const q = S[i], sm = (o) => { if (!o) return q; const d = clamp(o[0] * q[0] + o[1] * q[1], -1, 1); if (Math.acos(d) > crease) return q; const l = Math.hypot(o[0] + q[0], o[1] + q[1]) || 1; return [(o[0] + q[0]) / l, (o[1] + q[1]) / l]; };
      const n0 = sm(S[i - 1]), n1 = sm(S[i + 1]), [r0, t0] = prof[i], [r1, t1] = prof[i + 1], v1 = v0 + q[2] / tl;
      const g = this._g(mat), V = []; for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg, ua = uvs ? uvs * k / seg : a * R / tl; V.push([this._v(g, P(r0, t0, a), N(n0, a), ua, v0, col), this._v(g, P(r1, t1, a), N(n1, a), ua, v1, col)]); }
      for (let k = 0; k < seg; k++) { const A = V[k][0], D = V[k][1], B = V[k + 1][0], C = V[k + 1][1]; if (r0 > 1e-5) { if (flip) g.idx(A, C, B); else g.idx(A, B, C); } if (r1 > 1e-5) { if (flip) g.idx(A, D, C); else g.idx(A, C, D); } }
      v0 = v1;
    }
  }
  /** Facets that are worth drawing for a radius. */
  _seg(seg, r) { const c = r < 0.02 ? 6 : r < 0.05 ? 8 : r < 0.12 ? 12 : r < 0.3 ? 18 : 64; return Math.max(5, Math.min(seg, this.low ? Math.ceil(c * 0.5) : c)); }
  /** Cylinder / cone with chamfered rims. */
  cyl(mat, x, y, z, r, h, { r2 = r, seg = 16, axis = 'y', col = WHITE, bev = 0.01, caps = true } = {}) {
    const b = r < 0.06 || this.low ? 0 : Math.min(bev, r * 0.4, h * 0.4), P = []; if (caps) P.push([0, 0]); if (caps && b > 0.001) P.push([r - b, 0], [r, b]); else P.push([r, 0]); if (caps && b > 0.001) P.push([r2, h - b], [r2 - b, h]); else P.push([r2, h]); if (caps) P.push([0, h]);
    this.lathe(mat, P, x, y, z, { seg, axis, col });
  }
  sphere(mat, x, y, z, r, { seg = 16, rings = 10, col = WHITE, t0 = 0, t1 = PI, sy = 1 } = {}) { const P = []; for (let i = 0; i <= rings; i++) { const t = PI - lerp(t0, t1, i / rings); P.push([Math.max(0, Math.sin(t) * r), Math.cos(t) * r * sy]); } this.lathe(mat, P, x, y, z, { seg, col, crease: 2 }); }
  torus(mat, x, y, z, R, r, { axis = 'y', seg = 32, rs = 8, col = WHITE, a0 = 0, a1 = PI * 2 } = {}) {
    col = rgb(col); const P = (a, b) => { const q = R + Math.cos(b) * r, c = Math.cos(a) * q, s = Math.sin(a) * q, t = Math.sin(b) * r; return axis === 'y' ? [x + c, y + t, z - s] : axis === 'x' ? [x + t, y + c, z + s] : [x + c, y + s, z + t]; }, N = (a, b) => { const c = Math.cos(b), s = Math.sin(b); return axis === 'y' ? [Math.cos(a) * c, s, -Math.sin(a) * c] : axis === 'x' ? [s, Math.cos(a) * c, Math.sin(a) * c] : [Math.cos(a) * c, Math.sin(a) * c, s]; }, tl = TILE[mat] || 1;
    seg = this._seg(seg, R); rs = this.low ? 4 : r < 0.02 ? 4 : r < 0.05 ? Math.min(rs, 6) : rs; const g = this._g(mat), f = g.n; for (let i = 0; i <= seg; i++) for (let j = 0; j <= rs; j++) { const a = lerp(a0, a1, i / seg), b = j / rs * PI * 2; this._v(g, P(a, b), N(a, b), a * R / tl, b * r / tl, col); }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rs; j++) { const A = f + i * (rs + 1) + j, B = A + rs + 1; g.idx(A, B, B + 1); g.idx(A, B + 1, A + 1); }
  }
  /** Tube through points (rounded joints). */
  tube(mat, pts, r, { seg = 8, col = WHITE, caps = true } = {}) {
    seg = this._seg(seg, r * 1.5); col = rgb(col); const n = pts.length, tl = TILE[mat] || 1, g = this._g(mat), dirs = pts.map((p, i) => norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]))); let up = Math.abs(dirs[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], L = 0; const rings = [];
    pts.forEach((p, i) => { const d = dirs[i]; let u = norm(cross(d, up)); up = norm(cross(u, d)); const v = up, k = i && i < n - 1 ? 1 / Math.max(0.5, Math.sqrt((1 + dot(norm(sub(p, pts[i - 1])), norm(sub(pts[i + 1], p)))) / 2)) : 1; if (i) L += len(sub(p, pts[i - 1])); const ring = []; for (let s = 0; s <= seg; s++) { const a = s / seg * PI * 2, c = Math.cos(a), q = Math.sin(a), nn = [u[0] * c + v[0] * q, u[1] * c + v[1] * q, u[2] * c + v[2] * q], w = add(p, nn, r * k); ring.push([w, this._v(g, w, nn, a * r / tl, L / tl, col)]); } rings.push(ring); });
    for (let i = 1; i < n; i++) for (let s = 0; s < seg; s++) { const A = rings[i - 1][s][1], B = rings[i - 1][s + 1][1], C = rings[i][s + 1][1], D = rings[i][s][1]; g.idx(A, D, C); g.idx(A, C, B); }
    if (caps) for (const [e, d] of [[0, -1], [n - 1, 1]]) for (let s = 0; s < seg; s++) { const nn = [dirs[e][0] * d, dirs[e][1] * d, dirs[e][2] * d], a = rings[e][s][0], b = rings[e][s + 1][0]; if (d < 0) this.tri(mat, pts[e], a, b, col, null, nn); else this.tri(mat, pts[e], b, a, col, null, nn); }
  }
  /** Square bar between two points. */
  bar(mat, a, b, t, col = WHITE, t2 = t) {
    const d = norm(sub(b, a)), up = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], u = norm(cross(d, up)), v = cross(u, d), c = (p, i, j) => add(add(p, u, i * t / 2), v, j * t2 / 2), S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [p, q] = S[i], [r, s] = S[(i + 1) % 4]; this.quad(mat, c(a, p, q), c(b, p, q), c(b, r, s), c(a, r, s), col); } this.quad(mat, c(a, -1, -1), c(a, 1, -1), c(a, 1, 1), c(a, -1, 1), col); this.quad(mat, c(b, -1, 1), c(b, 1, 1), c(b, 1, -1), c(b, -1, -1), col);
  }
  /** Extruded polygon (convex, points counter-clockwise in the x/y plane of the local frame), thickness along +z. */
  /** Convex polygon [[x, y]…] (counter-clockwise) extruded along z; axis 'x': polygon [[z, y]…] extruded along x from z0 to z1. */
  prism(mat, poly, z0, z1, col = WHITE, axis = 'z') { if (axis === 'x') return this.at(0, 0, 0, -PI / 2, () => this.prism(mat, poly, -z1, -z0, col)); const n = poly.length; for (let i = 1; i < n - 1; i++) { this.tri(mat, [...poly[0], z1], [...poly[i], z1], [...poly[i + 1], z1], col); this.tri(mat, [...poly[0], z0], [...poly[i + 1], z0], [...poly[i], z0], col); } for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; this.quad(mat, [...a, z0], [...b, z0], [...b, z1], [...a, z1], col); } }

  // ---------------------------------------------------------------- stains
  /** Picture from the stain atlas (space-mat.js STAIN) on a floor: size w × l, turned by rot; or on a wall: o.wall = yaw of its normal. */
  stain(id, x, y, z, w, l, rot = 0, o = {}) { if (this.mute) return this;
    const u0 = (id % 4) / 4, v0 = 1 - (Math.floor(id / 4) + 1) / 4, e = 0.003, uv = [[u0 + e, v0 + e], [u0 + 0.25 - e, v0 + e], [u0 + 0.25 - e, v0 + 0.25 - e], [u0 + e, v0 + 0.25 - e]], c = o.a === undefined ? 1 : o.a, col = [1, 1, 1];
    const f = () => { const n = Math.max(1, Math.ceil(Math.max(w, l) / 1.6)); void n; this.quad('stain', [-w / 2, -l / 2, 0], [w / 2, -l / 2, 0], [w / 2, l / 2, 0], [-w / 2, l / 2, 0], col, uv, [0, 0, 1]); }; void c;
    if (o.wall !== undefined) this.at(x, y, z, o.wall, () => this.at(0, 0, 0.006, 0, f, 0, rot)); else this.at(x, y + 0.017, z, rot, f, -PI / 2); return this;
  }

  // ---------------------------------------------------------------- lamps
  /** Light source for the bake. dir: emission direction (null = all round), size: [w, l] for soft light. I ≈ brightness of a white wall 1 m away. */
  lamp(x, y, z, I, col = '#fff4e4', o = {}) { if (this.mute) return; let p = [x, y, z], d = o.dir || null; if (this.T) { p = this._xf(p); if (d) d = this._xn(d); } const L = { p, I, c: rgb(col), d, zone: this.zone, em: !!o.em, r: o.r ?? 12, len: o.len || null }; this.lamps.push(L); if (o.day && !this.zone) this.lamps.push({ ...L, em: true, I: I * 1.6 }); }   // o.day: outdoor lamp that burns by day too
  /** Glowing slab (fixture). k: brightness multiplier. em: emergency (on when the zone has no power). on: independent of the grid. */
  glow(x0, y0, z0, x1, y1, z1, col, { k = 2.2, em = false, on = false, bev = 0 } = {}) { const c = rgb(col); this.box(on ? 'beacon' : em ? 'glowE' : 'glow', x0, y0, z0, x1, y1, z1, { bev, col: [c[0] * k, c[1] * k, c[2] * k], step: 99 }); }

  // ---------------------------------------------------------------- signs & screens
  /** Lettered plate. style: { bg ('none': only the letters), fg, sub, icon }. Placed at the local origin facing +z when inside at(); otherwise pass x, y, z, yaw. */
  sign(text, x, y, z, yaw, w, h, { sub = '', bg = '#e9e7e0', fg = '#1a1c1f', accent = null, lit = 0, plain = false } = {}) { if (this.mute) return this;
    if (!(w > 0.01 && h > 0.01)) { (this.badSigns ||= []).push(text); return; }   // one empty plate would spoil the whole atlas
    const key = [text, sub, bg, fg, accent, plain, Math.round(w / h * 4)].join('|'); let i = this.signs.findIndex((s) => s.key === key); if (i < 0) { i = this.signs.length; this.signs.push({ key, text, sub, bg, fg, accent, plain, ar: w / h }); }
    const S = this.sg, c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b) => [x + a * c, y + b, z - a * s], q = [P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2)], n = [s, 0, c];
    for (const [k, u, v] of [[0, 0, 0], [1, 1, 0], [2, 1, 1], [0, 0, 0], [2, 1, 1], [3, 0, 1]]) { const p = this.T ? this._xf(q[k]) : q[k], nn = this.T ? this._xn(n) : n; S.p.push(...p); S.n.push(...nn); S.u.push(i + u * 0.5 + (v ? 0.25 : 0), v, i); S.z.push(this.zone); }
  }
  /** Lettering painted on a lying cylinder of radius R (axis = local x through y0 = 0, z0 = 0): the plate follows the skin. side = 1 (+z) or -1 (-z), y = height of its middle. */
  signRound(text, x, y, side, w, h, R, o = {}) { if (this.mute) return this; const S = this.sg, n0 = S.z.length; this.sign(text, x, 0, 0, side > 0 ? 0 : PI, w, h, o); if (S.z.length === n0) return this;
    const id = S.u[n0 * 3 + 2]; S.p.length = S.n.length = S.u.length = n0 * 3; S.z.length = n0; const N = 6, a0 = Math.asin(clamp(y / R, -1, 1)), pt = (u, v) => { const a = a0 + (v - 0.5) * h / R; return [[x + side * (u - 0.5) * w, Math.sin(a) * R, side * Math.cos(a) * R], [0, Math.sin(a), side * Math.cos(a)]]; };
    for (let k = 0; k < N; k++) for (const [u, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const v = (k + j) / N, [p, n] = pt(u, v); S.p.push(...(this.T ? this._xf(p) : p)); S.n.push(...(this.T ? this._xn(n) : n)); S.u.push(id + u * 0.5, v, id); S.z.push(this.zone); } return this;
  }
  /** Screen from the atlas (id 0..15), facing yaw. */
  screen(id, x, y, z, yaw, w, h, { tilt = 0, frame = 0.03, col = '#24272b' } = {}) { if (this.mute) return this;
    this.at(x, y, z, yaw, () => { if (frame) this.box('paint', -w / 2 - frame, -h / 2 - frame, -0.05, w / 2 + frame, h / 2 + frame, 0, { bev: 0.008, col }); const S = this.sc, q = [[-w / 2, -h / 2, 0.004], [w / 2, -h / 2, 0.004], [w / 2, h / 2, 0.004], [-w / 2, h / 2, 0.004]], u0 = (id % 4) / 4, v0 = 1 - (Math.floor(id / 4) + 1) / 4, e = 0.004;
      for (const [k, u, v] of [[0, e, e], [1, 0.25 - e, e], [2, 0.25 - e, 0.25 - e], [0, e, e], [2, 0.25 - e, 0.25 - e], [3, e, 0.25 - e]]) { S.p.push(...this._xf(q[k])); S.n.push(...this._xn([0, 0, 1])); S.u.push(u0 + u, v0 + v); S.z.push(this.zone); } }, tilt);
  }

  // ---------------------------------------------------------------- interiors
  /**
   * Panelled room. Inner faces at x0..x1 / z0..z1, floor y0, height h.
   * ops: { n, s, e, w: [{ at, w, h = 2.4, y = 0, kind: 'door' | 'open' | 'win' | 'none' }] }
   * style: { mods: wall-atlas modules to draw from, tint, ribs, strip, floorTint, ceil, ch (chamfer), gut (floor gutter glow) }
   */
  room(d) {
    const { x0, z0, x1, z1, h = 3.2, y0 = 0, ops = {}, t = 0.3 } = d, S = { mods: [0, 0, 1, 3, 5, 7, 2, 4], tint: WHITE, ribs: true, ribCol: '#8f959b', ch: 0.55, step: 1.0, floorTint: WHITE, ceilTint: WHITE, wall: 'wall', floor: 'floor', ceil: 'ceil', ...d.style }, W = this.w, R = mulberry32((Math.round(x0 * 31 + z0 * 17 + y0 * 7) >>> 0) + 5);
    const ch = Math.min(S.ch, h * 0.35), hv = h - ch, sides = { n: { a0: x0, a1: x1, p: (a, y, off = 0) => [a, y, z0 + off], r: 1 }, s: { a0: x1, a1: x0, p: (a, y, off = 0) => [a, y, z1 - off], r: -1 }, w: { a0: z1, a1: z0, p: (a, y, off = 0) => [x0 + off, y, a], r: -1 }, e: { a0: z0, a1: z1, p: (a, y, off = 0) => [x1 - off, y, a], r: 1 } };
    if (d.zoneRect !== false && this.zone) this.zones[this.zone].rects.push([x0 - t, z0 - t, x1 + t, z1 + t, y0 - 0.3, y0 + h]);
    if (d.shell) { const z = this.zone; this.zone = 0; this.hull({ x0, z0, x1, z1, y0: y0 - 0.35, floor: y0, y1: y0 + h + 0.32, ops, ...d.shell }); this.zone = z; }
    // collision walls (thickness outwards), invisible
    if (d.collide !== false) {
      const cw = (axis, fixed, a0, a1, L) => W.wall(axis, fixed, a0, a1, y0, h + (d.roofT ?? 0.3), t, 'metal', (L || []).filter((o) => o.kind !== 'none').map((o) => ({ at: o.at, w: o.w, y0: o.y || 0, y1: (o.y || 0) + (o.h || 2.4) })), { visible: false, surface: 'metal' });
      const skip = d.noWall || '';
      if (!skip.includes('n')) cw('x', z0 - t / 2, x0 - t, x1 + t, ops.n); if (!skip.includes('s')) cw('x', z1 + t / 2, x0 - t, x1 + t, ops.s); if (!skip.includes('w')) cw('z', x0 - t / 2, z0, z1, ops.w); if (!skip.includes('e')) cw('z', x1 + t / 2, z0, z1, ops.e);
      if (d.roof !== false) W.B(x0 - t, y0 + h, z0 - t, x1 + t, y0 + h + (d.roofT ?? 0.3), z1 + t, 'metal', { visible: false });
      for (const s of 'nsew') for (const o of ops[s] || []) if (o.kind === 'win') (W.windows ||= []).push(s === 'n' || s === 's' ? { axis: 'x', fixed: s === 'n' ? z0 - t / 2 : z1 + t / 2, a: o.at - o.w / 2, b: o.at + o.w / 2, y0: y0 + o.y, y1: y0 + o.y + o.h, zone: this.zone, side: s, ext: !o.inner } : { axis: 'z', fixed: s === 'w' ? x0 - t / 2 : x1 + t / 2, a: o.at - o.w / 2, b: o.at + o.w / 2, y0: y0 + o.y, y1: y0 + o.y + o.h, zone: this.zone, side: s, ext: !o.inner });
    }
    const F = S.sec ? this.section(d, S, sides) : null;      // vaulted, tubular, flat or open roof: space-sect.js
    // walls
    if (!F) for (const s of 'nsew') {
      if ((d.noFace || '').includes(s)) continue; const D = sides[s], dirn = Math.sign(D.a1 - D.a0), L = Math.abs(D.a1 - D.a0), O = (ops[s] || []).map((o) => { const c = (o.at - D.a0) * dirn; return { ...o, u0: c - o.w / 2, u1: c + o.w / 2, y: o.y || 0, h: o.h || 2.4 }; }).sort((a, b) => a.u0 - b.u0), A = (u) => D.a0 + dirn * u;
      const panel = (u0, u1, yb, yt, mod) => { if (u1 - u0 < 0.02 || yt - yb < 0.02) return; const o = D.p(A(u0), y0 + yb), e = D.p(A(u1), y0 + yb), up = [0, yt - yb, 0], m = mod / 8, k = 0.002; const full = u1 - u0 > 0.9 ? 1 : (u1 - u0) / 1.2; const sh = 0.93 + R() * 0.1; this.face(S.wall, o, sub(e, o), up, { uv: S.wall === 'wall' ? [m + k, yb / hv, m + full / 8 - k, yt / hv] : null, col: [S.tint[0] * sh, S.tint[1] * sh, S.tint[2] * sh], step: S.step }); };
      const run = (u0, u1) => { const l = u1 - u0; if (l < 0.02) return; const n = Math.max(1, Math.round(l / 1.2)); for (let i = 0; i < n; i++) panel(u0 + l * i / n, u0 + l * (i + 1) / n, 0, hv, l / n < 0.75 ? 0 : S.mods[Math.floor(R() * S.mods.length)]); };
      let cur = 0;
      for (const o of O) { run(cur, o.u0); const top = Math.min(o.y + o.h, hv); if (o.y > 0.02) { const n = Math.max(1, Math.round(o.w / 1.2)); for (let i = 0; i < n; i++) panel(lerp(o.u0, o.u1, i / n), lerp(o.u0, o.u1, (i + 1) / n), 0, o.y, 0); } if (top < hv - 0.01) { const n = Math.max(1, Math.round(o.w / 1.2)); for (let i = 0; i < n; i++) panel(lerp(o.u0, o.u1, i / n), lerp(o.u0, o.u1, (i + 1) / n), top, hv, 0); } this._opening(D, A, o, y0, t, s, d); cur = o.u1; }
      run(cur, L);
      if (S.band) { const [by, bh, bc] = S.band; let c2 = 0; const bd = (u0, u1) => { if (u1 - u0 > 0.1) { const a = D.p(A(u0), y0 + by, 0.006), b = D.p(A(u1), y0 + by, 0.006), nn = Math.max(1, Math.ceil((u1 - u0) / 1.6)); for (let i = 0; i < nn; i++) { const q = (t, h2) => { const v = add(a, sub(b, a), t); return [v[0], v[1] + h2, v[2]]; }; this.quad('paint', q(i / nn, 0), q((i + 1) / nn, 0), q((i + 1) / nn, bh), q(i / nn, bh), bc); } } }; for (const o of O) if (o.y < by + bh && o.y + o.h > by) { bd(c2, o.u0 - 0.17); c2 = o.u1 + 0.17; } bd(c2, L); }
      // skirting + gutter
      if (S.skirt !== false) { cur = 0; const sk = (u0, u1) => { if (u1 - u0 < 0.05) return; const a = D.p(A(u0), y0), b = D.p(A(u1), y0), n = norm(cross(sub(b, a), [0, 1, 0])), q = (p, off, y) => [p[0] + n[0] * off, y0 + y, p[2] + n[2] * off]; this.quad('paint', q(a, 0.045, 0), q(b, 0.045, 0), q(b, 0.045, 0.11), q(a, 0.045, 0.11), '#3b4046'); this.quad('paint', q(a, 0.045, 0.11), q(b, 0.045, 0.11), q(b, 0.0, 0.15), q(a, 0.0, 0.15), '#3b4046'); }; for (const o of O) if (o.y < 0.05) { sk(cur, o.u0); cur = o.u1; } sk(cur, L); }
      // chamfer to the ceiling with a light strip
      if (ch > 0.02 && !(d.noCh || '').includes(s)) { const a = D.p(A(0), y0 + hv), b = D.p(A(L), y0 + hv), inn = (p) => { const n = norm(cross(sub(b, a), [0, 1, 0])); return [p[0] + n[0] * ch, p[1] + ch, p[2] + n[2] * ch]; }, ex = sub(b, a), ey = sub(inn(a), a), cut = ch * 1.0; const ca = add(a, norm(ex), 0), e2 = ex; void ca; void cut;
        // mitre the ends so neighbouring chamfers meet
        const nu = Math.max(1, Math.ceil(L / S.step)), n = norm(cross(e2, ey)), el = norm(e2), P = (i, j) => { const k = j * ch, u = clamp(i / nu * L, k, L - k); return add(add(a, el, u), ey, j); }; for (let i = 0; i < nu; i++) { const q = [P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1)]; if (len(sub(q[1], q[0])) < 1e-4) continue; this.quad(S.ceil, q[0], q[1], q[2], q[3], S.ceilTint, q.map((p, k) => [dot(sub(p, a), el) / 2.4, (k > 1 ? 0.33 : 0.02) * 1.0 + 0.0]), n); }
      }
    }
    // battery-fed guide lights near the floor (rooms that start without power)
    if (this.zone && this.zones[this.zone].power === 'aux' && d.guide !== false) for (const s of 'nsew') { const D = sides[s], dirn = Math.sign(D.a1 - D.a0), L = Math.abs(D.a1 - D.a0), n = Math.max(1, Math.round(L / 3.8)), yaw = { n: 0, s: PI, w: PI / 2, e: -PI / 2 }[s]; for (let i = 0; i < n; i++) { const u = L * (i + 0.5) / n, at = D.a0 + dirn * u; if ((ops[s] || []).some((o) => Math.abs(o.at - at) < o.w / 2 + 0.4 && (o.y || 0) < 0.4)) continue; const p = D.p(at, y0 + 0.22, 0); this.at(p[0], p[1], p[2], yaw, () => { this.box('paint', -0.34, -0.035, 0, 0.34, 0.035, 0.055, { col: '#33383d', bev: 0.01 }); this.glow(-0.3, -0.016, 0.055, 0.3, 0.016, 0.059, '#cfe6ff', { em: true, k: 1.7 }); this.lamp(0, 0.12, 0.35, d.guide ?? 0.85, '#cfe2ff', { em: true, r: d.guide ? 5 : 8 }); }); } }
    // ceiling, floor
    if (d.ceiling !== false && !F) { const cx = ch > 0.02 ? ch : 0; this.face(S.ceil, [x1 - cx, y0 + h, z1 - cx].map((v, i) => (i === 0 ? x0 + cx : i === 2 ? z0 + cx : v)), [x1 - x0 - 2 * cx, 0, 0], [0, 0, z1 - z0 - 2 * cx], { col: S.ceilTint, step: S.step }); }
    if (d.floorFace !== false) this.face(S.floor, [x0, y0 + 0.012, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], { col: S.floorTint, step: S.step });
    // ribs: frames across the room every ~2.4 m (long axis)
    if (S.ribs && !F) {
      const alongX = x1 - x0 >= z1 - z0, L = alongX ? x1 - x0 : z1 - z0, B = alongX ? z1 - z0 : x1 - x0, n = Math.max(1, Math.round(L / (S.ribStep || 2.4))), hitOp = (s, a) => (ops[s] || []).some((o) => Math.abs(o.at - a) < o.w / 2 + 0.16 && (o.y || 0) < hv);
      for (let i = 0; i <= n; i++) { const a = (alongX ? x0 : z0) + L * i / n, w2 = 0.07, dp = 0.07, edge = i === 0 || i === n; if (edge) continue;
        const F = (q, y, k) => (alongX ? [a + k, y, q] : [q, y, a + k]), lo = alongX ? z0 : x0, hi = alongX ? z1 : x1, prof = [[lo, y0 + 0.12], [lo, y0 + hv], [lo + ch, y0 + h], [hi - ch, y0 + h], [hi, y0 + hv], [hi, y0 + 0.12]], inn = [[lo + dp, y0 + 0.12], [lo + dp, y0 + hv - dp * 0.4], [lo + ch + dp * 0.4, y0 + h - dp], [hi - ch - dp * 0.4, y0 + h - dp], [hi - dp, y0 + hv - dp * 0.4], [hi - dp, y0 + 0.12]];
        for (let k = 0; k < 5; k++) { if ((k === 0 && hitOp(alongX ? 'n' : 'w', a)) || (k === 4 && hitOp(alongX ? 's' : 'e', a))) continue; const [o0, o1, i0, i1] = [prof[k], prof[k + 1], inn[k], inn[k + 1]], c = S.ribCol, seg = Math.max(1, Math.ceil(Math.hypot(i1[0] - i0[0], i1[1] - i0[1]) / 1.4));
          for (let m = 0; m < seg; m++) { const mix2 = (p, q, t2) => [lerp(p[0], q[0], t2), lerp(p[1], q[1], t2)], a0 = mix2(i0, i1, m / seg), a1 = mix2(i0, i1, (m + 1) / seg), b0 = mix2(o0, o1, m / seg), b1 = mix2(o0, o1, (m + 1) / seg), bv = 0.02; const Q = (p, q2, r, s2) => { const n2 = norm(cross(sub(q2, p), sub(r, p))); const ctr = F((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2, 0), rc = F((lo + hi) / 2, y0 + h / 2, 0); void ctr; void rc; this.quad('paint', p, q2, r, s2, c, null, n2); };
            if (alongX) { Q(F(a0[0], a0[1], -w2 + bv), F(a0[0], a0[1], w2 - bv), F(a1[0], a1[1], w2 - bv), F(a1[0], a1[1], -w2 + bv)); Q(F(a0[0], a0[1], w2 - bv), F(b0[0], b0[1], w2), F(b1[0], b1[1], w2), F(a1[0], a1[1], w2 - bv)); Q(F(b0[0], b0[1], -w2), F(a0[0], a0[1], -w2 + bv), F(a1[0], a1[1], -w2 + bv), F(b1[0], b1[1], -w2)); }
            else { Q(F(a0[0], a0[1], w2 - bv), F(a0[0], a0[1], -w2 + bv), F(a1[0], a1[1], -w2 + bv), F(a1[0], a1[1], w2 - bv)); Q(F(b0[0], b0[1], w2), F(a0[0], a0[1], w2 - bv), F(a1[0], a1[1], w2 - bv), F(b1[0], b1[1], w2)); Q(F(a0[0], a0[1], -w2 + bv), F(b0[0], b0[1], -w2), F(b1[0], b1[1], -w2), F(a1[0], a1[1], -w2 + bv)); } }
        } }
    }
    return F || this;
  }

  /**
   * Outer shell of a box module, faces outwards. x0..z1 = inner faces of the walls (as in room()), y1 = top.
   * ops as in room(); sides: which sides to build; ch: chamfer to the roof; mat; bands: [y, height, colour]… stripes.
   */
  hull(d) { return hullShell(this, d); }   // space-hull.js
  /** Frame of an opening seen from outside: raised collar + reveal back to the wall centre. */
  _outFrame(S, o, d) {
    const win = o.kind === 'win', col = o.ocol || (win ? '#c9cdd0' : '#8a9097'), M = 'paint', f = win ? 0.13 : 0.2, out = win ? 0.09 : 0.14, dep = o.odep ?? 0.2, q = (u, y, k) => add(S.p(u, y), S.n, k), a = o.u0, b = o.u1, y0 = o.y, y1 = o.y + o.h, low = o.y > (d.floor ?? 0) + 0.05, yb = low ? y0 - f : y0;
    const ring = [[a, y0], [b, y0], [b, y1], [a, y1]], outr = [[a - f, yb], [b + f, yb], [b + f, y1 + f], [a - f, y1 + f]], c = 0.035;
    for (let i = low ? 0 : 1; i < 4; i++) { const [p, r] = [ring[i], ring[(i + 1) % 4]], [P, R] = [outr[i], outr[(i + 1) % 4]], io = (t, s) => [t[0] + Math.sign(s[0] - t[0]) * 0, t[1]]; void io;
      const oc = (e) => [e[0] + (e[0] < a ? c : e[0] > b ? -c : 0), e[1] + (e[1] < y0 - 0.01 ? c : e[1] > y1 ? -c : 0)], Pi = oc(P), Ri = oc(R);
      this.quad(M, q(Pi[0], Pi[1], out), q(Ri[0], Ri[1], out), q(r[0], r[1], out), q(p[0], p[1], out), col);          // face
      this.quad(M, q(P[0], P[1], 0), q(R[0], R[1], 0), q(Ri[0], Ri[1], out), q(Pi[0], Pi[1], out), col);              // outer slope
      this.quad(M, q(p[0], p[1], out), q(r[0], r[1], out), q(r[0], r[1], -dep), q(p[0], p[1], -dep), win ? '#5d646a' : '#6f767c'); }   // reveal
    if (!low) this.quad('paint', q(a, y0 + 0.012, 0.0), q(a, y0 + 0.012, -dep), q(b, y0 + 0.012, -dep), q(b, y0 + 0.012, 0.0), '#6f767c');
  }

  /** Reveal (the wall thickness) and trim of an opening. */
  _opening(D, A, o, y0, t, side, d) {
    if (o.kind === 'none' && !o.trim) return; const col = o.col || (o.kind === 'win' ? '#7d848a' : '#5c6b7a'), a = D.p(A(o.u0), y0 + o.y), b = D.p(A(o.u1), y0 + o.y), n = norm(cross(sub(b, a), [0, 1, 0])), ex = norm(sub(b, a)), H = o.h, dep = o.half ? t / 2 : t, q = (p, off, y, along = 0) => [p[0] - n[0] * off + ex[0] * along, p[1] + y, p[2] - n[2] * off + ex[2] * along], M = 'paint';
    // reveal
    this.quad(M, q(a, dep, 0), q(a, dep, H), q(a, 0, H), q(a, 0, 0), col); this.quad(M, q(b, 0, 0), q(b, 0, H), q(b, dep, H), q(b, dep, 0), col); this.quad(M, q(a, dep, H), q(b, dep, H), q(b, 0, H), q(a, 0, H), col); if (o.y > 0.02) this.quad(M, q(a, 0, 0), q(b, 0, 0), q(b, dep, 0), q(a, dep, 0), col); else this.quad('floor', q(a, 0, 0.012), q(b, 0, 0.012), q(b, dep, 0.012), q(a, dep, 0.012), '#8a8d90');
    // trim: raised frame with chamfered inner edge
    const fw = o.kind === 'win' ? 0.10 : 0.16, fd = o.kind === 'win' ? 0.035 : 0.06, seg = (p0, p1, out0, out1) => { this.quad(M, add(p0, n, fd), add(p1, n, fd), add(out1, n, fd), add(out0, n, fd), col); this.quad(M, p0, p1, add(p1, n, fd), add(p0, n, fd), col); this.quad(M, add(out0, n, fd), add(out1, n, fd), out1, out0, col); };
    const TL = q(a, 0, H), TR = q(b, 0, H), BL = q(a, 0, 0), BR = q(b, 0, 0), oTL = q(a, 0, H + fw, -fw), oTR = q(b, 0, H + fw, fw), oBL = q(a, 0, o.y > 0.02 ? -fw : 0, -fw), oBR = q(b, 0, o.y > 0.02 ? -fw : 0, fw);
    seg(TL, TR, oTL, oTR); seg(BL, TL, oBL, oTL); seg(TR, BR, oTR, oBR); if (o.y > 0.02) seg(BR, BL, oBR, oBL);
    void side; void d;
  }

  /** Straight ceiling light strips of a room: n lines, with lamps for the bake. */
  strips(x0, z0, x1, z1, y, { along = 'x', lines = [0.5], every = 2.4, I = 3.0, col = '#fff3e2', w = 0.14, em = true, k = 2.4, gap = 0.5, emI = 0.5 } = {}) { if (this.mute) return this;
    const L = along === 'x' ? x1 - x0 : z1 - z0, B = along === 'x' ? z1 - z0 : x1 - x0, n = Math.max(1, Math.round(L / every)), rd = mulberry32(Math.round(Math.abs(x0 * 13 + z0 * 7)) + 5), many = n * lines.length >= 6;
    lines.forEach((f, li) => { for (let i = 0; i < n; i++) { const dead = many && rd() < 0.19, a0 = L * i / n + gap / 2, a1 = L * (i + 1) / n - gap / 2, b = B * f, c = (a0 + a1) / 2, P = (a, q) => (along === 'x' ? [x0 + a, z0 + q] : [x0 + q, z0 + a]), [ax, az] = P(a0, b - w / 2), [bx, bz] = P(a1, b + w / 2); this.box('paint', Math.min(ax, bx) - 0.03, y - 0.03, Math.min(az, bz) - 0.03, Math.max(ax, bx) + 0.03, y + 0.02, Math.max(az, bz) + 0.03, { col: '#6b7076', bev: 0.012 }); this.glow(Math.min(ax, bx), y - 0.045, Math.min(az, bz), Math.max(ax, bx), y - 0.028, Math.max(az, bz), dead ? '#8f9499' : col, { k: dead ? 0.12 : k }); const [lx, lz] = P(c, b); if (!dead) this.lamp(lx, y - 0.08, lz, I * 1.14, col, { dir: [0, -1, 0], len: along === 'x' ? [(a1 - a0) * 0.8, 0] : [0, (a1 - a0) * 0.8] });
      if (em && (i + li) % 2 === 0 && li === 0) { const [ex, ez] = P(a1 + gap / 2, b); this.glow(ex - 0.09, y - 0.09, ez - 0.05, ex + 0.09, y - 0.02, ez + 0.05, '#ff3418', { em: true, k: 2.6, bev: 0.01 }); this.lamp(ex, y - 0.16, ez, emI, '#ff3a1c', { em: true, r: 9 }); } } });
  }

  // ---------------------------------------------------------------- bake
  /** Fill aL0 (powered) / aL1 (emergency) of every indoor vertex from the lamps. occ: physics for shadow rays (null = none). */
  bake(occ = null, { samples = 2, amb = 0.045 } = {}) {
    this.occl = occ?.occlusion?.() || null;
    // first bounce: what the lamps of a zone throw on its floor comes back from below (ceilings most, floors least)
    this.bounce = this.zones.map((zn, z) => { if (!z || zn.open) return null; const A = zn.id === 'dome' ? 950 : Math.max(12, zn.rects.reduce((a, r) => a + (r[2] - r[0]) * (r[3] - r[1]), 0)), s = [0, 0, 0, 0, 0, 0]; for (const l of this.lamps) if (l.zone === z) { const k = l.I * (l.em ? 0.24 : 0.32) / A, q = l.em ? 3 : 0; for (let c = 0; c < 3; c++) s[q + c] += k * l.c[c]; } const m = Math.max(s[0], s[1], s[2]); if (m > 0.30) for (let c = 0; c < 3; c++) s[c] *= 0.30 / m; return s; });
    // … and right under each lamp the lit floor shines back: a soft second lamp lying there
    const second = []; if (occ) for (const l of this.lamps) { if (!l.zone || this.zones[l.zone].open || l.r < 4 || (l.d && l.d[1] > -0.5)) continue; const h = occ.raycast(l.p[0], l.p[1] - 0.15, l.p[2], 0, -1, 0, 10), t = h ? h.t + 0.15 : 0; if (t < 1.2) continue; second.push({ p: [l.p[0], l.p[1] - t + 0.12, l.p[2]], I: l.I * 0.30, c: [l.c[0] * 0.98, l.c[1] * 0.95, l.c[2] * 0.88], d: [0, 1, 0], zone: l.zone, em: l.em, r: Math.min(l.r, 4 + t * 1.6), len: null, soft: t * t * 0.22 }); }
    const byZone = this.zones.map((zn, z) => [...this.lamps.filter((l) => l.zone === z || (zn.links || []).includes(l.zone)), ...second.filter((l) => l.zone === z)]); let rays = 0;
    // lamps that matter in a cell of 3 m, and what they see from a cell of 0.375 m: small things (bolts, pipes, rails) share their shadow rays
    const NEAR = new Map(), VIS = new Map(), cell = (z, px, py, pz) => { const cx = Math.floor((px + 160) / 3), cy = Math.floor((py + 12) / 3), cz = Math.floor((pz + 160) / 3), k = ((z * 128 + cx) * 64 + cy) * 128 + cz; let L = NEAR.get(k); if (!L) { L = []; const x = cx * 3 - 158.5, y = cy * 3 - 10.5, q = cz * 3 - 158.5; for (const l of byZone[z]) { const d = Math.max(0, Math.hypot(l.p[0] - x, l.p[1] - y, l.p[2] - q) - 2.6 - (l.len ? (Math.abs(l.len[0]) + Math.abs(l.len[1])) / 2 : 0)); if (d < l.r && l.I / (d * d + 0.35) * (1 - d * d / (l.r * l.r)) ** 2 > 0.0035) L.push(l); } NEAR.set(k, L); } return L; };
    for (const [gk, g] of this.geos) {
      const n = g.n, L0 = new Uint8Array(n * 4), L1 = new Uint8Array(n * 4), seen = new Map(), lit = !RAW.has(g.mat);
      for (let i = 0; i < n; i++) {
        const z = g.Z[i], px = g.P[i * 3], py = g.P[i * 3 + 1], pz = g.P[i * 3 + 2], nx = g.N[i * 4] / 127, ny = g.N[i * 4 + 1] / 127, nz = g.N[i * 4 + 2] / 127; L0[i * 4 + 3] = z; if (!z || this.zones[z].open) L1[i * 4 + 3] = 255; else if (this.zones[z].id === 'dome') L1[i * 4 + 3] = 105; if (!lit) continue; let r;
        if (!z) { let near = null; for (const l of byZone[0]) { const dx = l.p[0] - px, dy = l.p[1] - py, dz = l.p[2] - pz; if (dx * dx + dy * dy + dz * dz < l.r * l.r) (near ||= []).push(l); } if (!near) continue; r = this._light(near, px, py, pz, nx, ny, nz, near.length < 9 && !gk.startsWith('iceface|mine_face') ? occ : null, 1, 0); if (g.mat === 'film') { const a = [...r], b = this._light(near, px, py, pz, -nx, -ny, -nz, null, 1, 0); r = a.map((v, c) => Math.max(v, b[c] * 0.85)); } rays++; }
        else { const key = ((((Math.round((px + 160) * 40) * 4096 + Math.round((py + 12) * 40)) * 32768 + Math.round((pz + 160) * 40)) * 11 + Math.round(nx * 5) + 5) * 11 + Math.round(ny * 5) + 5) * 11 + Math.round(nz * 5) + 5; r = seen.get(key); if (r === undefined) { const L = cell(z, px, py, pz); let v = null; if (g.Q[i]) { const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), dir = ay >= ax && ay >= az ? (ny > 0 ? 0 : 1) : ax >= az ? (nx > 0 ? 2 : 3) : nz > 0 ? 4 : 5, vk = (((Math.floor((px + 160) / 0.375) * 256 + Math.floor((py + 12) / 0.375)) * 1024 + Math.floor((pz + 160) / 0.375)) * 6 + dir) * 64 + z; v = VIS.get(vk); if (!v) VIS.set(vk, v = new Uint8Array(L.length)); } r = this._light(L, px, py, pz, nx, ny, nz, occ, samples, this.zones[z].open ? 0 : amb * this.zones[z].light, this.bounce[z], v); rays++; seen.set(key, r = [r[0], r[1], r[2], r[3], r[4], r[5]]); } }
        const q = i * 4; L0[q] = r[0]; L0[q + 1] = r[1]; L0[q + 2] = r[2]; if (!z || !this.zones[z].open) { L1[q] = r[3]; L1[q + 1] = r[4]; L1[q + 2] = r[5]; }   // outdoors: the lamps that also burn by day
      }
      g.L0 = L0; g.L1 = L1;
    }
    this.baked = rays; return this;
  }
  /** Light pools of the outdoor lamps on the terrain meshes. */
  bakeGround(root, occ) {
    const L = this.lamps.filter((l) => !l.zone), b = new THREE.Box3(), c = new THREE.Vector3(); let n = 0;
    for (const m of root.children) { if (m.name !== 'sp-ground') continue; m.geometry.computeBoundingBox(); b.copy(m.geometry.boundingBox); const N = L.filter((l) => b.distanceToPoint(c.set(...l.p)) < l.r); if (!N.length) continue; const P = m.geometry.attributes.position, Q = m.geometry.attributes.normal, A = m.geometry.attributes.aL0, E = m.geometry.attributes.aL1;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), near = N.filter((l) => (l.p[0] - x) ** 2 + (l.p[1] - y) ** 2 + (l.p[2] - z) ** 2 < l.r * l.r); if (!near.length) continue; const r = this._light(near, x, y, z, Q.getX(i), Q.getY(i), Q.getZ(i), occ, 1, 0); A.array.set([r[0], r[1], r[2]], i * 4); if (E) E.array.set([r[3], r[4], r[5]], i * 4); n++; } A.needsUpdate = true; if (E) E.needsUpdate = true; }
    return n;
  }
  _light(L, px, py, pz, nx, ny, nz, occ, ns, amb, bn = null, vis = null) {
    const sees = this.occl || (occ && ((...r) => !!occ.raycast(...r.slice(0, 7))));
    const up = 0.78 + 0.22 * ny; let a0 = amb * 1.6 * up, a1 = a0, a2 = a0, b0 = amb * 1.35 * up, b1 = amb * 1.46 * up, b2 = amb * 1.66 * up; if (bn) { const k = 0.64 - 0.36 * ny; a0 += bn[0] * k; a1 += bn[1] * k; a2 += bn[2] * k; b0 += bn[3] * k; b1 += bn[4] * k; b2 += bn[5] * k; } const ox = px + nx * 0.07, oy = py + ny * 0.07, oz = pz + nz * 0.07;
    for (let j = 0; j < L.length; j++) {
      const l = L[j], lp = l.p, ex = lp[0] - ox, ey = lp[1] - oy, ez = lp[2] - oz, dc = ex * ex + ey * ey + ez * ez, reach = l.r + (l.len ? Math.abs(l.len[0]) + Math.abs(l.len[1]) : 0); if (dc > reach * reach) continue;
      const S = l.len && dc < 20 ? Math.max(1, ns) : 1, gain = l.I * (l.em ? 0.55 : 0.74), r2 = l.r * l.r; let e = 0;
      for (let s = 0; s < S; s++) {
        const f = l.len && S > 1 ? (s + 0.5) / S - 0.5 : 0; let dx = ex + (l.len ? l.len[0] * f : 0), dy = ey, dz = ez + (l.len ? l.len[1] * f : 0); const d2 = dx * dx + dy * dy + dz * dz; if (d2 > r2) continue; const d = Math.sqrt(d2) || 1e-3; dx /= d; dy /= d; dz /= d;
        let c = (dx * nx + dy * ny + dz * nz) * 0.86 + 0.14; if (c <= 0) continue; if (l.d) { const q = -(dx * l.d[0] + dy * l.d[1] + dz * l.d[2]); if (q <= -0.15) continue; c *= Math.min(1, (q + 0.15) * 0.95 + 0.1); } const w = 1 - d2 / r2, k = c * w * w / (d2 + 0.35 + (l.soft || 0));
        if (occ && d > 0.4 && !l.soft) { if (k * gain < 0.006) { e += k * 0.5; continue; } if (vis) { if (!vis[j]) vis[j] = sees(ox, oy, oz, dx, dy, dz, d - 0.25) ? 2 : 1; if (vis[j] === 2) continue; } else if (sees(ox, oy, oz, dx, dy, dz, d - 0.25)) continue; }   // faint lamps: no shadow ray
        e += k;
      }
      if (!e) continue; e = e / S * gain; if (l.em) { b0 += e * l.c[0]; b1 += e * l.c[1]; b2 += e * l.c[2]; } else { a0 += e * l.c[0]; a1 += e * l.c[1]; a2 += e * l.c[2]; }
    }
    const R = _R6; R[0] = q8(a0); R[1] = q8(a1); R[2] = q8(a2); R[3] = q8(b0); R[4] = q8(b1); R[5] = q8(b2); return R;
  }

  // ---------------------------------------------------------------- output
  /** Soft shade on the floor round and under everything that stands on it (space-props.js solid): the baked light is too coarse for it. */
  contact(list) {
    const reg = this.reg, zone = this.zone, uv = [0.02, 0.5, 0.5, 0.98];
    for (const f of list) {
      if (!f.zone || this.zones[f.zone].open || f.h < 0.12) continue; const ow = Math.min(0.42, 0.14 + f.h * 0.22), X = [-f.lx / 2 - ow, -f.lx / 2 + 0.03, f.lx / 2 - 0.03, f.lx / 2 + ow], Z = [-f.lz / 2 - ow, -f.lz / 2 + 0.03, f.lz / 2 - 0.03, f.lz / 2 + ow]; if (X[1] >= X[2] || Z[1] >= Z[2]) continue;
      this.reg = f.reg; this.zone = f.zone; this.at(f.x, f.y + 0.0155, f.z, f.yaw, () => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) this.quad('shade', [X[i], 0, Z[j + 1]], [X[i + 1], 0, Z[j + 1]], [X[i + 1], 0, Z[j]], [X[i], 0, Z[j]], [1, 1, 1], [[uv[i], uv[j + 1]], [uv[i + 1], uv[j + 1]], [uv[i + 1], uv[j]], [uv[i], uv[j]]], [0, 1, 0]); });
    }
    this.reg = reg; this.zone = zone; return this;
  }
  finish() {
    const w = this.w; if (!this.baked) this.bake(null);
    let tris = 0, verts = 0; for (const [k, g] of this.geos) {
      if (!g.m) continue; const n = g.n, b = new THREE.BufferGeometry(), raw = RAW.has(g.mat) || g.mat === 'stain' || g.mat === 'blood' || g.mat === 'mark', A = (a, s, norm) => new THREE.BufferAttribute(a.slice(0, n * s), s, norm); tris += g.m / 3; verts += n;
      b.setAttribute('position', A(g.P, 3)); b.setAttribute('normal', A(g.N, 4, true)); b.setAttribute('uv', A(g.U, 2)); b.setAttribute('aL0', new THREE.BufferAttribute(g.L0, 4, true)); b.setAttribute('aL1', new THREE.BufferAttribute(g.L1, 4, true)); if (g.S) b.setAttribute('aSlide', A(g.S, 4));
      if (raw) b.setAttribute('color', A(g.C, 3)); else { const c = new Uint8Array(n * 4), up = g.mat.endsWith('iceface') ? 1 : 0; for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) c[i * 4 + q] = Math.min(255, Math.round(Math.sqrt(Math.max(0, g.C[i * 3 + q] + up) * 0.5) * 255)); c[i * 4 + 3] = 255; } b.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); }   // sqrt(colour / 2), decoded in the shader (space-mat.js patchLit)
      b.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(g.I.subarray(0, g.m)) : g.I.slice(0, g.m), 1)); b.computeBoundingSphere();
      const m = new THREE.Mesh(b, this.M[g.mat]); m.name = 'sp:' + k; if (g.S) { m.customDepthMaterial = this.M._partDepth; m.frustumCulled = false; } const lit = !RAW.has(g.mat) && g.mat !== 'glass'; m.castShadow = lit && g.mat !== 'leaf' && g.mat !== 'salad'; m.receiveShadow = lit; if (g.mat === 'glass') m.renderOrder = 3; if (g.mat === 'stain' || g.mat === 'blood' || g.mat === 'mark') { m.castShadow = false; m.renderOrder = g.mat === 'mark' ? 1.5 : 2; } if (g.mat === 'shade') m.renderOrder = 1.8; if (g.mat === 'grate') { m.renderOrder = 2.5; m.customDepthMaterial = this.M._grateDepth; } if (g.S) m.castShadow = k.includes('hull'); { const [, rg, fl] = k.split('|'); if (fl) { const lod = fl === 'n' || fl === 'l', d = fl === '1' ? 24 : 46; if (!lod) m.castShadow = false; b.computeBoundingBox(); let bx = b.boundingBox.clone(); if (lod) { this.lodBox ||= {}; bx = this.lodBox[rg] ? this.lodBox[rg].union(bx) : (this.lodBox[rg] = bx); } (this.furn ||= []).push({ m, b: bx, reg: rg, near: d, far: d, min: fl === 'l' }); } else this.sortOut(m, g.mat, rg); } w.objects.add(m);
    }
    this.geos = new Map();   // the builder arrays are not needed any more
    this._signs(); this._screens(); this.stats = { meshes: w.objects.children.filter((o) => o.name.startsWith('sp:')).length, tris: Math.round(tris), verts };
    return this;
  }
  _attrs(b, S) { const n = S.z.length, a = new Uint8Array(n * 4), c = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4 + 3] = S.z[i]; c[i * 4 + 3] = S.z[i] ? 0 : 255; if (S.z[i]) { const l = this._light(this.lamps.filter((q) => q.zone === S.z[i]), S.p[i * 3], S.p[i * 3 + 1], S.p[i * 3 + 2], S.n[i * 3], S.n[i * 3 + 1], S.n[i * 3 + 2], null, 1, 0.06, this.bounce?.[S.z[i]]); for (let k = 0; k < 3; k++) { a[i * 4 + k] = l[k]; c[i * 4 + k] = l[k + 3]; } } else { const x = S.p[i * 3], y = S.p[i * 3 + 1], z = S.p[i * 3 + 2], near = this.lamps.filter((l) => !l.zone && (l.p[0] - x) ** 2 + (l.p[1] - y) ** 2 + (l.p[2] - z) ** 2 < l.r * l.r); if (near.length) { const l = this._light(near, x, y, z, S.n[i * 3], S.n[i * 3 + 1], S.n[i * 3 + 2], null, 1, 0); for (let k = 0; k < 3; k++) { a[i * 4 + k] = l[k]; c[i * 4 + k] = l[k + 3]; } } } } b.setAttribute('aL0', new THREE.BufferAttribute(a, 4, true)); b.setAttribute('aL1', new THREE.BufferAttribute(c, 4, true)); }
  _signs() {
    const S = this.sg; if (!S.p.length) return; const N = this.signs.length, CW = 512, W = 2048, cols = W / CW; let x = 0, y = 0, rowH = 0; const place = this.signs.map((s) => { const h = clamp(Math.round(CW / s.ar / 16) * 16, 48, 512); if (x + CW > W) { x = 0; y += rowH; rowH = 0; } const r = { x, y, w: CW, h }; x += CW; rowH = Math.max(rowH, h); return r; }); const H = Math.pow(2, Math.ceil(Math.log2(Math.max(256, y + rowH)))); void N; void cols;
    const tx = canvasTexture(W, (c) => { c.fillStyle = '#888'; c.fillRect(0, 0, W, H); const Rr = mulberry32(9);
      this.signs.forEach((s, i) => { const r = place[i], cx = r.x + r.w / 2; c.save(); c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip(); if (s.bg === 'none') c.clearRect(r.x, r.y, r.w, r.h); else { c.fillStyle = s.bg; c.fillRect(r.x, r.y, r.w, r.h); } if (s.accent) { if (s.accent === 'hazard') { for (let q = -r.h; q < r.w + r.h; q += 40) { c.fillStyle = '#17181a'; c.beginPath(); c.moveTo(r.x + q, r.y); c.lineTo(r.x + q + 20, r.y); c.lineTo(r.x + q + 20 - r.h * 0.6, r.y + r.h); c.lineTo(r.x + q - r.h * 0.6, r.y + r.h); c.fill(); } c.fillStyle = s.bg; if (s.text) c.fillRect(r.x + 26, r.y + r.h * 0.16, r.w - 52, r.h * 0.68); } else { c.fillStyle = s.accent; c.fillRect(r.x, r.y, r.w * 0.045, r.h); } }
        c.fillStyle = s.fg; c.textBaseline = 'middle'; c.textAlign = s.plain ? 'left' : 'center'; const lines = s.text.split('\n'), tH = s.sub ? r.h * 0.60 : r.h * 0.86, fs = Math.min(tH / lines.length * 0.80, 150); lines.forEach((l, k) => { c.font = `700 ${fs}px ${GO}`; c.fillText(l, s.plain ? r.x + r.w * 0.05 : cx, r.y + (s.sub ? r.h * 0.05 : r.h * 0.07) + tH * (k + 0.5) / lines.length + fs * 0.03, r.w * 0.86); });
        if (s.sub) { const f2 = Math.min(r.h * 0.19, 44); c.font = `600 ${f2}px ${EN}`; c.globalAlpha = 0.85; c.fillText(s.sub, s.plain ? r.x + r.w * 0.05 : cx, r.y + r.h * 0.79, r.w * 0.86); c.globalAlpha = 1; }
        if (s.bg === 'none') { c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; for (let q = 0; q < 150; q++) { const l = 2 + Rr() * Rr() * 44, x = r.x + Rr() * r.w, y = r.y + Rr() * r.h; c.save(); c.translate(x, y); c.rotate((Rr() - 0.5) * 0.7); c.fillRect(-l / 2, 0, l, 0.8 + Rr() * 2.2); c.restore(); } c.restore(); return; }      // stencilled straight on the skin, scratched off here and there
        for (let q = 0; q < 9; q++) { c.fillStyle = `rgba(70,64,56,${Rr() * 0.10})`; c.fillRect(r.x + Rr() * r.w, r.y + Rr() * r.h, 4 + Rr() * 60, 1 + Rr() * 3); } c.restore(); }); }, { w: W, h: H });
    tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; tx.anisotropy = 12; const n = S.z.length, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const id = S.u[i * 3 + 2], r = place[id], f = S.u[i * 3] - id, u = f >= 0.5 ? 1 : 0, v = S.u[i * 3 + 1], m = 1.5; uv[i * 2] = (r.x + (u ? r.w - m : m)) / W; uv[i * 2 + 1] = 1 - (r.y + r.h - m - v * (r.h - 2 * m)) / H; }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(S.n, 3)); b.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); this._attrs(b, S);
    if (!this.M.sign) this.M.sign = this.M._patch(new THREE.MeshStandardMaterial({ map: tx, vertexColors: true, alphaTest: 0.42, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); else { this.M.sign.map?.dispose(); this.M.sign.map = tx; this.M.sign.needsUpdate = true; } const m = new THREE.Mesh(b, this.M.sign); m.receiveShadow = true; m.name = 'sp:signs'; this.w.objects.add(m);
  }
  _screens() {
    const S = this.sc; if (!S.p.length) return; const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(S.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(S.u, 2)); b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(S.z.length * 3).fill(1), 3)); this._attrs(b, S);
    if (!this.M.screen) { this.M.screen = this.M._glow(); this.M.screen.map = screenAtlas(); this.M.screen.color.setScalar(1.35); } const m = new THREE.Mesh(b, this.M.screen); m.name = 'sp:screens'; this.w.objects.add(m);
  }
}
/** What the lamps of a zone send to a point in the air (fx/gun-light.js), in the units of bake(). pw: power of the zone 0…1, phys: for shadow rays, out: airLight(). */
SpaceKit.prototype.lightAt = function lightAt(x, y, z, zone, pw, phys, out) {
  const by = this.byZone ||= this.zones.map((zn, i) => this.lamps.filter((l) => l.zone === i || (zn.links || []).includes(l.zone))), Z = this.zones[zone], B = this.bounce?.[zone], kE = 1 - pw * 0.85, am = zone && !Z.open ? 0.035 * Z.light : 0, S = [];
  out.d.set(0, 0, 0); out.c.setRGB(0, 0, 0); out.a.setRGB(am * (1.6 * pw + 1.35 * kE), am * (1.6 * pw + 1.46 * kE), am * (1.6 * pw + 1.66 * kE)); if (B) { out.a.r += 0.64 * (B[0] * pw + B[3] * kE); out.a.g += 0.64 * (B[1] * pw + B[4] * kE); out.a.b += 0.64 * (B[2] * pw + B[5] * kE); }
  for (const l of by[zone]) { const q = l.day ? 1 : l.em ? kE : pw; if (q < 0.03) continue; const dx = l.p[0] - x, dy = l.p[1] - y, dz = l.p[2] - z, d2 = dx * dx + dy * dy + dz * dz, r2 = l.r * l.r; if (d2 >= r2) continue; const d = Math.sqrt(d2) || 1e-3; let c = 1; if (l.d) { const s = -(dx * l.d[0] + dy * l.d[1] + dz * l.d[2]) / d; if (s <= -0.15) continue; c = Math.min(1, (s + 0.15) * 0.95 + 0.1); } const w = 1 - d2 / r2, e = q * l.I * (l.em ? 0.55 : 0.74) * c * w * w / (d2 + 0.35); if (e > 0.004) S.push([e, dx / d, dy / d, dz / d, d, l.c]); }
  S.sort((p, q) => q[0] - p[0]); let sum = 0, rays = 0; for (const [e, dx, dy, dz, d, c] of S) { if (rays >= 7) break; rays++; if (d > 0.5 && phys?.raycast(x, y, z, dx, dy, dz, d - 0.3)) continue; out.d.x += dx * e; out.d.y += dy * e; out.d.z += dz * e; out.c.r += c[0] * e; out.c.g += c[1] * e; out.c.b += c[2] * e; sum += e; }
  if (sum > 0) { out.d.multiplyScalar(1 / sum); const k = Math.min(1, out.d.length()); out.a.r += out.c.r * (1 - k) * 0.5; out.a.g += out.c.g * (1 - k) * 0.5; out.a.b += out.c.b * (1 - k) * 0.5; out.c.multiplyScalar(k); } return out;
};
/** The lamps of a zone spread over its floor, walls and ceiling: what falls on a thing somewhere in that room. */
SpaceKit.prototype.meanLight = function meanLight(zone, pw, out) {
  const Z = this.zones[zone], kE = 1 - pw * 0.85, A = Math.max(20, Z.rects.reduce((a, r) => { const w = r[2] - r[0], d = r[3] - r[1], h = Math.max(2.4, (r[5] ?? 3) - (r[4] ?? 0)); return a + 1.4 * w * d + (w + d) * h; }, 0)); out.setRGB(0, 0, 0); if (!zone || Z.open) return out;
  for (const l of this.lamps) if (l.zone === zone && l.I > 0.9) { const k = l.I * (l.em ? 0.55 * kE : 0.74 * pw) * (l.d ? 2.6 : 4.2) / A; out.r += l.c[0] * k; out.g += l.c[1] * k; out.b += l.c[2] * k; } const m = Math.max(out.r, out.g, out.b); if (m > 1.1) out.multiplyScalar(1.1 / m); return out;
};
const THIN = { tube: (a) => a[2] <= 0.0125, torus: (a) => a[5] <= 0.0095, bar: (a) => a[3] <= 0.014 };
// ---- small things are marked while they are built: their vertices share shadow rays in bake()
for (const [m, small] of [['lathe', (a) => a[1].reduce((q, p) => Math.max(q, p[0]), 0) < 0.34], ['torus', (a) => a[5] < 0.1], ['tube', (a) => a[2] < 0.13], ['bar', (a) => a[3] < 0.25], ['box', (a) => { const d = [Math.abs(a[4] - a[1]), Math.abs(a[5] - a[2]), Math.abs(a[6] - a[3])].sort((p, q) => q - p); return d[0] < 0.7 || d[1] < 0.16; }]]) {
  const f = SpaceKit.prototype[m]; SpaceKit.prototype[m] = function (...a) { const thin = !this.fine && THIN[m]?.(a), old = this.fine; if (thin) this.fine = 1; if (this._sm || !small(a)) f.apply(this, a); else { this._sm = 1; f.apply(this, a); this._sm = 0; } this.fine = old; return undefined; };
}
// ---- what is not worth drawing: furniture of wings behind closed doors or far away (walls, floors and lamps always stay: windows never look through a building)
const INNER = { hab: 1, ops: 1, sci: 1, b1: 1, pow: 1, locks: 1, core: 1 }, FAR = { dome: 85, domelow: 30, hangar: 75 }, IN = { dome: 26, domelow: 22, hangar: 12 }, FURN = new Set(['paint', 'steel', 'dark', 'fabric', 'leaf', 'salad', 'foil', 'grate', 'algae', 'screens', 'pic', 'moonmap', 'panel', 'pool']), _bx = new THREE.Box3();
SpaceKit.prototype.sortOut = function sortOut(m, mat, reg) {
  const inn = INNER[reg], far = FAR[reg]; if ((!inn && !far) || !(FURN.has(mat) || mat === 'props')) return; if (inn) m.castShadow = false;   // no sun in there
  m.geometry.computeBoundingBox(); (this.furn ||= []).push({ m, b: m.geometry.boundingBox.clone(), reg, near: inn ? 13 : IN[reg], far: far || 34 });
};
SpaceKit.prototype.cull = function cull(p, inside, boxes, here) {
  for (const f of this.furn || []) { if (f.m.userData.hold) continue; const d = f.b.distanceToPoint(p), v = f.min ? d >= f.far : d < (inside && here !== f.reg && !(here === 'dome' && f.reg === 'domelow') ? f.near : f.far); if (f.m.visible !== v) f.m.visible = v; }
  for (const c of boxes || []) if (c.model) { const q = c.model.position, v = Math.hypot(q.x - p.x, q.z - p.z) < (inside ? 34 : 62) && Math.abs(q.y - p.y) < (inside ? 9 : 40); if (c.model.visible !== v) c.model.visible = v; }
}; void _bx;
const _R6 = [0, 0, 0, 0, 0, 0], q8 = (v) => Math.min(255, Math.round(Math.sqrt(v >= 4 ? 1 : v * 0.25) * 255));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** 4 x 4 user-interface pictures (512 px each). */
function screenAtlas() {
  const N = 512, R = mulberry32(404), t = canvasTexture(N * 4, (c) => {
    const cell = (i, fn) => { c.save(); c.translate((i % 4) * N, Math.floor(i / 4) * N); c.beginPath(); c.rect(0, 0, N, N); c.clip(); c.fillStyle = '#04080c'; c.fillRect(0, 0, N, N); fn(); c.fillStyle = 'rgba(255,255,255,0.025)'; for (let y = 0; y < N; y += 4) c.fillRect(0, y, N, 1); c.restore(); };
    const T = (s, x, y, f = 24, col = '#8fd0ff', al = 'left', wt = 600) => { c.fillStyle = col; c.font = `${wt} ${f}px ${GO}`; c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); }, head = (s, e, col = '#1f7fc4') => { c.fillStyle = col; c.fillRect(0, 0, N, 58); T(s, 18, 40, 30, '#f2f8ff'); c.font = `600 18px ${EN}`; c.textAlign = 'right'; c.fillText(e, N - 16, 38); }, grid = (x, y, w, h, col = 'rgba(90,160,200,0.22)', n = 8) => { c.strokeStyle = col; c.lineWidth = 1; for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(x + w * i / n, y); c.lineTo(x + w * i / n, y + h); c.moveTo(x, y + h * i / n); c.lineTo(x + w, y + h * i / n); c.stroke(); } }, plot = (x, y, w, h, col, k = 1) => { c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); let v = 0.5; for (let i = 0; i <= 90; i++) { v = clamp(v + (R() - 0.5) * 0.16 * k, 0.06, 0.94); c[i ? 'lineTo' : 'moveTo'](x + w * i / 90, y + h * (1 - v)); } c.stroke(); }, bar = (x, y, w, f, col) => { c.fillStyle = 'rgba(120,160,190,0.2)'; c.fillRect(x, y, w, 16); c.fillStyle = col; c.fillRect(x, y, w * f, 16); };
    cell(0, () => { head('生命維持', 'LIFE SUPPORT'); [['酸素分圧', 0.82, '21.1 kPa'], ['二酸化炭素', 0.24, '0.31 kPa'], ['気圧', 0.9, '98.4 kPa'], ['湿度', 0.46, '44 %'], ['水回収率', 0.93, '93.6 %']].forEach(([a, f, v], i) => { T(a, 24, 112 + i * 62, 24); T(v, N - 24, 112 + i * 62, 24, '#e6f4ff', 'right'); bar(24, 124 + i * 62, N - 48, f, f > 0.9 ? '#7fd89a' : '#46b2f0'); }); grid(24, 420, N - 48, 74); plot(24, 420, N - 48, 74, '#7fd89a', 0.6); });
    cell(1, () => { head('周辺監視', 'PERIMETER', '#2d7a4e'); const x = 256, y = 285; c.strokeStyle = 'rgba(110,230,150,0.45)'; c.lineWidth = 2; for (const r of [60, 120, 180, 205]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(x - 205, y); c.lineTo(x + 205, y); c.moveTo(x, y - 205); c.lineTo(x, y + 205); c.stroke(); const g = c.createConicGradient ? c.createConicGradient(-0.6, x, y) : null; if (g) { g.addColorStop(0, 'rgba(110,230,150,0)'); g.addColorStop(0.17, 'rgba(110,230,150,0.55)'); g.addColorStop(0.172, 'rgba(110,230,150,0)'); g.addColorStop(1, 'rgba(110,230,150,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 205, 0, 7); c.fill(); } for (let i = 0; i < 9; i++) { const a = R() * 7, r = 40 + R() * 150; c.fillStyle = i < 3 ? '#ff6a4a' : '#9ff0b8'; c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 5, 0, 7); c.fill(); } });
    cell(2, () => { head('原子炉 出力', 'REACTOR', '#a86a12'); grid(24, 90, N - 48, 190); plot(24, 90, N - 48, 190, '#ffb030', 0.7); plot(24, 120, N - 48, 150, '#ff6a3a', 0.5); [['炉心温度', '812 ℃'], ['冷却材流量', '46 kg/s'], ['制御棒', '72 %'], ['発電量', '4.8 MW']].forEach(([a, v], i) => { T(a, 24, 335 + i * 46, 26, '#ffce8a'); T(v, N - 24, 335 + i * 46, 28, '#fff0d8', 'right'); }); });
    cell(3, () => { c.fillStyle = '#2a0604'; c.fillRect(0, 0, N, N); c.fillStyle = '#ff3a20'; c.beginPath(); c.moveTo(256, 90); c.lineTo(380, 300); c.lineTo(132, 300); c.fill(); T('!', 256, 282, 150, '#2a0604', 'center', 900); T('主電源 喪失', 256, 380, 54, '#ff7a60', 'center', 800); T('MAIN BUS UNDERVOLT', 256, 424, 26, '#ff9a80', 'center'); T('非常系で運転中', 256, 474, 28, '#ffc0b0', 'center'); });
    cell(4, () => { head('着陸管制', 'LANDING CONTROL'); [['第1着陸場', '係留中', '#ffce60'], ['第2着陸場', '連絡艇', '#7fd89a'], ['第3着陸場', '閉鎖', '#ff7a60']].forEach(([a, b, col], i) => { const y = 84 + i * 140; c.strokeStyle = 'rgba(140,200,240,0.35)'; c.lineWidth = 2; c.strokeRect(20, y, N - 40, 124); c.strokeStyle = col; c.beginPath(); c.arc(84, y + 62, 40, 0, 7); c.stroke(); c.beginPath(); c.moveTo(60, y + 62); c.lineTo(108, y + 62); c.moveTo(84, y + 38); c.lineTo(84, y + 86); c.stroke(); T(a, 150, y + 52, 32, '#e6f4ff'); T(b, 150, y + 94, 28, col); }); });
    cell(5, () => { head('軌道', 'ORBIT'); c.fillStyle = '#3a4148'; c.beginPath(); c.arc(256, 290, 74, 0, 7); c.fill(); c.strokeStyle = '#46b2f0'; c.lineWidth = 3; c.beginPath(); c.ellipse(256, 290, 190, 104, -0.35, 0, 7); c.stroke(); c.strokeStyle = 'rgba(255,190,80,0.9)'; c.setLineDash([10, 8]); c.beginPath(); c.ellipse(256, 290, 130, 150, 0.7, 0, 7); c.stroke(); c.setLineDash([]); c.fillStyle = '#fff'; c.beginPath(); c.arc(424, 220, 8, 0, 7); c.fill(); T('中継船 AN-3', 330, 190, 22, '#e6f4ff'); T('近月点 102 km', 20, 484, 24); T('速度 1.63 km/s', 300, 484, 24); });
    cell(6, () => { head('保守記録', 'MAINT LOG', '#4a5560'); const L = ['第7隔壁 気密試験 合格', '酸素ステーション03 補充', '第3着陸場 着陸灯 不点', '搬送路 粉塵濃度 上昇', '研究棟 S4 隔壁閉鎖', '原子炉 自動停止', '通信 途絶', '— 記録終了 —']; L.forEach((s, i) => { T(`${String(3 + i * 2).padStart(2, '0')}:${String(11 + i * 5).padStart(2, '0')}`, 20, 104 + i * 50, 22, '#7f8c98'); T(s, 104, 104 + i * 50, 24, i > 4 ? '#ff9a80' : '#c8dcea'); }); });
    cell(7, () => { head('地震計', 'SEISMOGRAPH', '#5a4a8a'); for (let k = 0; k < 4; k++) { grid(20, 78 + k * 106, N - 40, 90, 'rgba(160,140,230,0.18)', 10); c.strokeStyle = '#b8a4ff'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 200; i++) { const a = Math.exp(-(((i - 70 - k * 22) / 24) ** 2)) * 38 + 3; c[i ? 'lineTo' : 'moveTo'](20 + (N - 40) * i / 200, 123 + k * 106 + (R() - 0.5) * 2 * a); } c.stroke(); } });
    cell(8, () => { head('マスドライバー', 'MASS DRIVER', '#1f7fc4'); for (let i = 0; i < 16; i++) { c.fillStyle = i < 5 ? '#46b2f0' : 'rgba(70,178,240,0.18)'; c.fillRect(24 + i * 29, 110, 22, 90); } T('蓄電 31 %', 24, 250, 34, '#e6f4ff'); T('投入電力 不足', 24, 296, 30, '#ff9a80'); T('射出速度 2.38 km/s', 24, 370, 28); T('軌道投入窓 開', 24, 416, 28, '#7fd89a'); T('カプセル 1 / 1', 24, 462, 28); });
    cell(9, () => { head('水耕農場', 'HYDROPONICS', '#2d7a4e'); ['レタス', 'トマト', 'じゃがいも', '大豆', '藻類槽'].forEach((s, i) => { T(s, 24, 112 + i * 78, 28, '#bfe8c8'); bar(200, 92 + i * 78, 280, 0.35 + R() * 0.6, ['#7fd89a', '#ff8a60', '#e0c060', '#a8d070', '#50c0a0'][i]); T(`${Math.round(40 + R() * 55)} 日目`, 200, 142 + i * 78, 22, '#8fb8a0'); }); });
    cell(10, () => { head('地球 通信', 'EARTH LINK'); const g = c.createRadialGradient(240, 270, 20, 256, 290, 150); g.addColorStop(0, '#9ad0ff'); g.addColorStop(0.5, '#2a6ab8'); g.addColorStop(1, '#081830'); c.fillStyle = g; c.beginPath(); c.arc(256, 280, 140, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 26; i++) { const a = R() * 7, r = R() * 120; c.beginPath(); c.ellipse(256 + Math.cos(a) * r, 280 + Math.sin(a) * r, 10 + R() * 34, 3 + R() * 8, R() * 3, 0, 7); c.fill(); } T('応答なし', 256, 474, 40, '#ff9a80', 'center', 800); });
    cell(11, () => { head('試料分析', 'SPECTRUM', '#5a4a8a'); grid(24, 80, N - 48, 260); c.fillStyle = 'rgba(180,150,255,0.85)'; for (let i = 0; i < 70; i++) { const h = Math.pow(R(), 3) * 230 + (i === 24 || i === 47 ? 180 : 0); c.fillRect(28 + i * 6.6, 340 - Math.min(250, h), 4, Math.min(250, h)); } T('ヘリウム3 濃度 異常値', 24, 400, 30, '#e8dcff'); T('試料 MC-0417', 24, 446, 26, '#b8a4ff'); });
    cell(12, () => { head('扉・隔壁', 'BULKHEADS', '#4a5560'); c.strokeStyle = '#8fd0ff'; c.lineWidth = 4; const B = (x, y, w, h, on) => { c.strokeStyle = on ? '#7fd89a' : '#ff7a60'; c.strokeRect(x, y, w, h); }; c.beginPath(); c.strokeStyle = '#8fd0ff'; c.arc(250, 270, 52, 0, 7); c.stroke(); B(210, 96, 84, 110, 1); B(40, 236, 150, 64, 1); B(312, 226, 110, 84, 0); B(204, 336, 96, 120, 0); B(330, 100, 120, 90, 1); B(436, 246, 60, 44, 0); });
    cell(13, () => { head('暖房・換気', 'HVAC'); for (let i = 0; i < 6; i++) { c.strokeStyle = 'rgba(140,200,240,0.4)'; c.strokeRect(20 + (i % 3) * 160, 84 + Math.floor(i / 3) * 200, 148, 180); T(`${19 + Math.round(R() * 5)}℃`, 94 + (i % 3) * 160, 190 + Math.floor(i / 3) * 200, 44, '#e6f4ff', 'center'); T(['中央', '居住', '研究', '管制', '動力', '地下'][i], 94 + (i % 3) * 160, 240 + Math.floor(i / 3) * 200, 26, '#8fd0ff', 'center'); } });
    cell(14, () => { head('医療', 'MEDICAL', '#b03a4a'); for (let k = 0; k < 3; k++) { c.strokeStyle = ['#7fffa0', '#ffd060', '#60c8ff'][k]; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 160; i++) { const p = i % 40, v = k === 0 ? (p === 18 ? -52 : p === 20 ? 30 : p > 26 && p < 33 ? -9 : 0) : Math.sin(i * 0.16 + k) * 20; c[i ? 'lineTo' : 'moveTo'](20 + i * 2.95, 150 + k * 120 + v); } c.stroke(); } T('72', N - 24, 130, 64, '#7fffa0', 'right', 800); });
    cell(15, () => { head('作業予定', 'SCHEDULE', '#4a5560'); for (let i = 0; i < 7; i++) { T(['月', '火', '水', '木', '金', '土', '日'][i], 34, 116 + i * 56, 26); let x = 80; while (x < 470) { const w = 30 + R() * 110; c.fillStyle = ['#2f6fa8', '#a8702f', '#3f8a5a', '#6a5a9a', '#444c54'][Math.floor(R() * 5)]; c.fillRect(x, 92 + i * 56, Math.min(w, 480 - x) - 4, 34); x += w; } } });
  }, { w: N * 4, h: N * 4 });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t;
}
