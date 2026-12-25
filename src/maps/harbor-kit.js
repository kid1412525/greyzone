// ============================================================
// GREYZONE — 灰浦港: art kit (src/maps/harbor.js builds the layout with it).
//  • Tintable surface materials (hull plate, plaster, corrugated sheet, deck plate) registered
//    into World.M so World.B / wall() can use them (vertex colours = per-box tint).
//  • One merged, vertex-coloured mesh for every non-box detail (cylinders, cones, sloped quads,
//    wedges, gable roofs, tetrapods…) and one sign atlas mesh (Japanese lettering) → 2 draw calls.
// Nothing here adds collision: collision stays with World.B() boxes in the map files.
// ============================================================
import { Wires } from './wires.js';
import { registerSurface } from '../surfaces.js';
import { weatherSurface } from '../surface-fx.js';
import * as THREE from 'three';
import { canvasTexture } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { chainMat } from './outskirts-kit.js';

const GO = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic","Meiryo",sans-serif';
const PI = Math.PI;
const SIGN_COLS = 3, SIGN_ROWS = 14;   // sign atlas: 42 unique signs

let MATS = null;
function kitMats() {
  if (MATS) return MATS;
  const R = mulberry32(8821);
  const hull = canvasTexture(256, (c, W, H) => {   // riveted steel plates, rust weeping from the seams
    c.fillStyle = '#d9d9d6'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${R() < 0.5 ? '40,36,30' : '255,255,250'},${R() * 0.07})`; c.fillRect(R() * W, R() * H, 2 + R() * 7, 2 + R() * 7); }
    c.strokeStyle = 'rgba(30,26,22,0.45)'; c.lineWidth = 2;
    for (let i = 0; i <= 2; i++) { c.beginPath(); c.moveTo(0, (i * H) / 2); c.lineTo(W, (i * H) / 2); c.stroke(); }
    for (let r = 0; r < 2; r++) for (let i = 0; i < 2; i++) { const x = (i + (r ? 0.5 : 0)) * W / 2; c.beginPath(); c.moveTo(x, (r * H) / 2); c.lineTo(x, ((r + 1) * H) / 2); c.stroke(); }
    for (let i = 0; i < 46; i++) { const x = R() * W, y = (Math.floor(R() * 2) * H) / 2 + 2; const g = c.createLinearGradient(0, y, 0, y + 30 + R() * 70); g.addColorStop(0, `rgba(120,62,28,${0.2 + R() * 0.3})`); g.addColorStop(1, 'rgba(120,62,28,0)'); c.fillStyle = g; c.fillRect(x, y, 2 + R() * 7, 100); }
    for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(96,48,22,${R() * 0.25})`; c.beginPath(); c.arc(R() * W, R() * H, 3 + R() * 14, 0, 7); c.fill(); }
  });
  const wall = canvasTexture(256, (c, W, H) => {   // weathered mortar / plaster
    c.fillStyle = '#d6d3cc'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(${R() < 0.5 ? '50,46,40' : '255,252,244'},${R() * 0.07})`; c.fillRect(R() * W, R() * H, 1 + R() * 5, 1 + R() * 5); }
    for (let i = 0; i < 22; i++) { const x = R() * W; const g = c.createLinearGradient(0, 0, 0, H * (0.4 + R() * 0.6)); g.addColorStop(0, `rgba(52,46,36,${0.1 + R() * 0.16})`); g.addColorStop(1, 'rgba(52,46,36,0)'); c.fillStyle = g; c.fillRect(x, 0, 3 + R() * 12, H); }
    for (let i = 0; i < 5; i++) { c.strokeStyle = `rgba(40,36,30,${0.18 + R() * 0.2})`; c.lineWidth = 1; c.beginPath(); let x = R() * W, y = R() * H; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - 0.5) * 30; y += R() * 26; c.lineTo(x, y); } c.stroke(); }
  });
  const corr = canvasTexture(256, (c, W, H) => {   // corrugated sheet
    for (let x = 0; x < W; x++) { const v = 150 + 70 * Math.sin((x / W) * PI * 2 * 16); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x, 0, 1, H); }
    for (let i = 0; i < 60; i++) { const x = R() * W, y = R() * H; const g = c.createLinearGradient(0, y, 0, y + 20 + R() * 90); g.addColorStop(0, `rgba(118,60,26,${0.15 + R() * 0.3})`); g.addColorStop(1, 'rgba(118,60,26,0)'); c.fillStyle = g; c.fillRect(x, y, 2 + R() * 10, 110); }
    c.fillStyle = 'rgba(20,18,16,0.35)'; for (let y = 0; y < H; y += H / 2) c.fillRect(0, y, W, 2);
  });
  const deck = canvasTexture(256, (c, W, H) => {   // painted deck plate, worn to the primer
    c.fillStyle = '#c9c9c4'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 2200; i++) { c.fillStyle = `rgba(${R() < 0.6 ? '40,30,24' : '250,250,244'},${R() * 0.09})`; c.fillRect(R() * W, R() * H, 1 + R() * 4, 1 + R() * 4); }
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(110,54,24,${R() * 0.3})`; c.beginPath(); c.ellipse(R() * W, R() * H, 4 + R() * 26, 3 + R() * 12, R() * 3, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(30,28,24,0.4)'; c.lineWidth = 2; c.strokeRect(0, 0, W, H);
  });
  const mk = (map, rough, metal) => new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: rough, metalness: metal });
  MATS = {
    hull: mk(hull, 0.62, 0.35), wall: mk(wall, 0.92, 0), corr: mk(corr, 0.6, 0.4), deck: mk(deck, 0.7, 0.3), roof: mk(corr.clone(), 0.75, 0.15), rock: mk(wall.clone(), 0.85, 0),
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  // photo surfaces and weathering at medium quality and up (the canvases above stay for low quality)
  registerSurface(MATS.hull, 'steel_paint', { tint: 1.5, metal: 0.25 }); registerSurface(MATS.deck, 'steel_paint', { tint: 1.35, metal: 0.25 }); registerSurface(MATS.wall, 'plaster', { tint: 1.35 }); registerSurface(MATS.corr, 'container', { tint: 1.0, metal: 0.2 });
  registerSurface(MATS.roof, 'slate_roof', { tint: 2.1, metal: 0.1 }); weatherSurface(MATS.roof, 'sheet');
  weatherSurface(MATS.hull, 'sheet'); weatherSurface(MATS.deck, 'paint'); weatherSurface(MATS.wall, 'wall'); weatherSurface(MATS.corr, 'siding'); weatherSurface(MATS.solid, 'prim');   // round and slanted pieces: no streaks (they are laid out in metres along a flat wall)
  registerSurface(MATS.rock, 'concrete_dark', { tint: [3.0, 3.7, 4.7] }); weatherSurface(MATS.rock, 'prim');
  return MATS;
}

export class HarborKit {
  constructor(w) {
    this.w = w;
    const M = kitMats();
    Object.assign(w.M, { hb_hull: M.hull, hb_wall: M.wall, hb_corr: M.corr, hb_deck: M.deck });
    this.M = M;
    this.rf = {};                              // roofs and gable ends: triangles with UVs, by material
    this.wires = w.props.on ? new Wires(w) : null;
    this.p = []; this.n = []; this.c = [];      // merged solid detail
    this.gp = []; this.gc = [];                // self-lit detail (lamps)
    this.sp = []; this.su = []; this.sn = [];  // sign quads
    this.signs = [];                           // { text, bg, fg, sub, cell }
    this._col = new THREE.Color();
  }

  _rgb(color) { const c = this._col.set(color); return [c.r, c.g, c.b]; }

  /** Triangle (flat normal). */
  tri(a, b, c, color) {
    if (this.w._ghost) return;   // a Blender model is drawn instead (World.look)
    const col = Array.isArray(color) ? color : this._rgb(color);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); }
  }
  quad(a, b, c, d, color) { const col = Array.isArray(color) ? color : this._rgb(color); this.tri(a, b, c, col); this.tri(a, c, d, col); }

  /** Cylinder / cone / frustum along `axis` starting at (x, y, z) (base centre). */
  cyl(x, y, z, r, h, color, { rTop = r, seg = 10, axis = 'y', caps = true } = {}) {
    if (Math.min(r, rTop || r) >= 0.05) { const A = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[axis]; this.w.note([x, y, z], [x + A[0] * h, y + A[1] * h, z + A[2] * h], (r + rTop) / 2); }
    const col = this._rgb(color);
    if (this.w.props.on) { this._sub = true; const o = [x, y, z], A = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[axis]; this.rod(o, o.map((v, i) => v + A[i] * h), r, rTop, color, { seg, caps }); this._sub = false; return; }
    const P = (a, rr, t) => { const cs = Math.cos(a) * rr, sn = Math.sin(a) * rr; return axis === 'y' ? [x + cs, y + t, z + sn] : axis === 'x' ? [x + t, y + cs, z + sn] : [x + cs, y + sn, z + t]; };
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * PI * 2, a1 = ((i + 1) / seg) * PI * 2;
      const b0 = P(a0, r, 0), b1 = P(a1, r, 0), t0 = P(a0, rTop, h), t1 = P(a1, rTop, h);
      // smooth-ish shading: per-face normals are fine for the low segment counts used here
      if (rTop > 0.001) this.quad(b0, t0, t1, b1, col); else this.tri(b0, t0, b1, col);
      if (caps) { if (rTop > 0.001) this.tri(P(0, 0, h), t1, t0, col); this.tri(P(0, 0, 0), b0, b1, col); }
    }
  }

  /** Round bar / cone between two points with smooth shading. color: '#hex' or (y) => '#hex' (what the water and the weather did at that height); mat: draw it in a photo surface (key of kitMats, UVs in metres / 4). */
  rod(a, b, ra, rb, color, { seg = 10, caps = true, mat = null, rings = 1 } = {}) {
    if (this.w._ghost) return;
    if (!this._sub && Math.min(ra, rb) >= 0.05) this.w.note(a, b, (ra + rb) / 2, mat?.startsWith('rock') ? 'concrete' : 'metal');
    const R = Math.max(ra, rb), n = Math.max(seg, R > 3 ? 64 : R > 1 ? 32 : R > 0.4 ? 20 : R > 0.15 ? 14 : R > 0.06 ? 8 : 6), D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...D) || 1, d = D.map((v) => v / L);
    const h = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u0 = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]], ul = Math.hypot(...u0), u = u0.map((v) => v / ul), v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const sl = (ra - rb) / L, nl = Math.hypot(1, sl), fn = typeof color === 'function' ? color : null, flat = fn ? null : [...this._rgb(color)], col = (y) => flat || [...this._rgb(fn(y))];
    if (!mat && R < 0.05 && this.w.props.on) mat = 'solid#t';      // thin things throw no shadow worth drawing
    const F = mat ? (this.rf[mat.includes('#') ? mat : mat + '#'] ||= { p: [], u: [], c: [], n: [] }) : { p: this.p, c: this.c, n: this.n };
    const at = (i, t, rr) => { const q = (i / n) * PI * 2, cs = Math.cos(q), sn = Math.sin(q); return { p: [0, 1, 2].map((k) => a[k] + D[k] * t + (u[k] * cs + v[k] * sn) * rr), n: [0, 1, 2].map((k) => (u[k] * cs + v[k] * sn + d[k] * sl) / nl), uv: [q * R / 4, L * t / 4] }; };
    const push = (q, nn, uv) => { F.p.push(...q.p); F.n.push(...(nn || q.n)); F.c.push(...col(q.p[1])); if (F.u) F.u.push(...(uv || q.uv)); };
    for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) {
      const t0 = k / rings, t1 = (k + 1) / rings, r0 = ra + (rb - ra) * t0, r1 = ra + (rb - ra) * t1, A = at(i, t0, r0), B = at(i + 1, t0, r0), C = at(i + 1, t1, r1), E = at(i, t1, r1);
      push(A); push(B); push(C); if (r1 > 0.001) { push(A); push(C); push(E); }
    }
    if (caps) for (const [t, rr, s] of [[0, ra, -1], [1, rb, 1]]) if (rr > 0.001) { const N = d.map((q) => q * s), O = { p: [0, 1, 2].map((k) => a[k] + D[k] * t) }; for (let i = 0; i < n; i++) { const A = at(i, t, rr), B = at(i + 1, t, rr), w2 = (q) => [(q.p[0] + q.p[1] * 0.3) / 4, (q.p[2] + q.p[1] * 0.7) / 4]; push(O, N, w2(O)); if (s > 0) { push(A, N, w2(A)); push(B, N, w2(B)); } else { push(B, N, w2(B)); push(A, N, w2(A)); } } }
  }

  /** Boulder: a ball cut by random planes, weed and wet at the foot, barnacles at the tide line, dry on top. y = the ground it sits in. */
  rock(x, y, z, s, seed, detail = 4) {
    if (this.w._ghost) return;
    const R = mulberry32((seed * 7919 + 13) | 0), N = Array.from({ length: 13 }, () => { const u = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - u * u); return [q * Math.cos(a), u, q * Math.sin(a), 0.62 + R() * 0.34]; }), sc = [s * (0.95 + R() * 0.4), s * (0.62 + R() * 0.3), s * (0.85 + R() * 0.3)], rot = R() * 6.283, cr = Math.cos(rot), sr = Math.sin(rot);
    const G = new THREE.IcosahedronGeometry(1, detail).attributes.position, n = G.count, P = [], K = [], nn = new Map(), F = this.rf['rock#'] ||= { p: [], u: [], c: [], n: [] }, h3 = (a, b, c) => { const v = Math.sin(a * 12.99 + b * 78.23 + c * 37.72 + seed) * 43758.55; return v - Math.floor(v); };
    for (let i = 0; i < n; i++) { const d = [G.getX(i), G.getY(i), G.getZ(i)]; let r = 1.1; for (const q of N) { const t = d[0] * q[0] + d[1] * q[1] + d[2] * q[2]; if (t > 0.05) r = Math.min(r, q[3] / t); } const k = d.map((v) => Math.round(v * 500)); r *= 1 + (h3(...k) - 0.5) * 0.05; const X = d[0] * r * sc[0], Z = d[2] * r * sc[2]; P.push([x + X * cr - Z * sr, y + d[1] * r * sc[1] + s * 0.18, z + X * sr + Z * cr]); K.push(k.join()); }
    for (let i = 0; i < n; i += 3) { const [a, b, c] = [P[i], P[i + 1], P[i + 2]], u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (let k = 0; k < 3; k++) { const e = nn.get(K[i + k]) || [0, 0, 0]; e[0] += m[0]; e[1] += m[1]; e[2] += m[2]; nn.set(K[i + k], e); } }
    const tone = 0.85 + R() * 0.35, dry = [0.42 * tone, 0.405 * tone, 0.37 * tone], top = s * (0.35 + R() * 0.5);
    for (let i = 0; i < n; i += 3) { const T = [0, 1, 2].map((k) => { const e = nn.get(K[i + k]), l = Math.hypot(...e) || 1; return e.map((v) => v / l); }), ax = [0, 1, 2].reduce((m, k) => (Math.abs(T[0][k]) > Math.abs(T[0][m]) ? k : m), 0);
      for (let k = 0; k < 3; k++) { const p = P[i + k], h = p[1] - y + (h3(Math.round(p[0] * 9), 1, Math.round(p[2] * 9)) - 0.5) * 0.12 * s, t = h / top; F.p.push(...p); F.n.push(...T[k]); F.u.push((ax === 0 ? p[2] : p[0]) / 3, (ax === 1 ? p[2] : p[1]) / 3); F.c.push(...(t < 0.35 ? [0.12, 0.135, 0.085] : t < 0.62 ? [0.22, 0.225, 0.165] : t < 0.80 ? [0.50, 0.49, 0.45] : dry)); } }
  }

  /** Chain-link fence along z or x: posts with a base plate, rails, mesh with a frayed gap, three strands of barbed wire on raked arms. */
  mesh(axis, fixed, a0, a1, h = 2.5) {
    const w = this.w, X = axis === 'x', q = (a, y, o = 0) => (X ? [a, y, fixed + o] : [fixed + o, y, a]); w.M.fence0 ||= chainMat();
    const box = (s, e, y0, y1, t, m, o) => (X ? w.B(s, y0, fixed - t, e, y1, fixed + t, m, o) : w.B(fixed - t, y0, s, fixed + t, y1, e, m, o));
    box(a0, a1, 0.06, h, 0.004, 'fence0', { collide: false, uvs: 0.5 }); box(a0, a1, -0.05, 0.05, 0.09, 'concrete', { collide: false, color: '#9a978d' });
    for (let a = a0; a <= a1 + 0.01; a += 3) { this.rod(q(a, 0), q(a, h + 0.05), 0.03, 0.03, '#82867f', { seg: 8 }); this.rod(q(a, h + 0.05), q(a, h + 0.42, -0.34), 0.018, 0.018, '#767a74', { seg: 6 }); if (Math.round((a - a0) / 3) % 4 === 0) this.rod(q(a, h * 0.8), q(a + 1.1, 0.02), 0.022, 0.022, '#7b7f79', { seg: 6 }); }
    for (const y of [h, 0.10]) this.rod(q(a0, y), q(a1, y), 0.02, 0.02, '#7f837d', { seg: 6 });
    for (const [y, o] of [[0.16, -0.11], [0.28, -0.22], [0.40, -0.33]]) this.wires?.add(q(a0, h + 0.02 + y, o), q(a1, h + 0.02 + y, o), 0, 0.004, '#5c4a3e');
  }

  /** Tyre hung on its side against a wall (axis across = z). */
  tyre(x, y, z, R = 0.42, r = 0.13) {
    if (this.w._ghost) return;
    const n = 14, m = 6, at = (i, j) => { const a = (i / n) * PI * 2, b = (j / m) * PI * 2, k = R - r + Math.cos(b) * r; return [[x + Math.cos(a) * k, y + Math.sin(a) * k, z + Math.sin(b) * r * 0.85], [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]]; }, c = this._rgb('#26272a');
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) for (const [p, q] of [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1)]) { this.p.push(...p); this.n.push(...q); this.c.push(...c); }
  }

  /** Solid ramp between two heights over a rect: `axis` = direction of the slope ('x' or 'z'), yA at the low coordinate. mat: [top, sides] photo surfaces (keys of kitMats or world.M). */
  wedge(x0, z0, x1, z1, yBase, yA, yB, axis, color, sideColor = color, mat = null, tide = null) {
    const a = axis === 'z' ? [[x0, yA, z0], [x1, yA, z0], [x1, yB, z1], [x0, yB, z1]] : [[x0, yA, z0], [x0, yA, z1], [x1, yB, z1], [x1, yB, z0]];
    if (mat && this.w.props.on) {
      const X = axis === 'x', cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, face = (m, P, col, out) => { const u = P[1].map((v, k) => v - P[0][k]), v = P[2].map((q, k) => q - P[0][k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], f = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0; const L = Math.abs(out[0]) > 0.5 ? [0, 1] : [1, 0]; this.sheet(m, f ? P : [...P].reverse(), col, ...(out[1] ? [X ? 0 : 1, X ? 1 : 0] : L)); };
      if (tide) { const n = 14, P = (t, k) => (X ? [x0 + (x1 - x0) * t, yA + (yB - yA) * t, k ? z1 : z0] : [k ? x1 : x0, yA + (yB - yA) * t, z0 + (z1 - z0) * t]); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; face(mat[0], [P(t0, 0), P(t0, 1), P(t1, 1), P(t1, 0)], tide(yA + (yB - yA) * (t0 + t1) / 2), [0, 1, 0]); } }   // weed below the tide line
      else face(mat[0], a, color, [0, 1, 0]);
      for (let i = 0; i < 4; i++) { const p = a[i], q = a[(i + 1) % 4], P = [p, q, [q[0], yBase, q[2]], [p[0], yBase, p[2]]].filter((v, k) => !(k === 2 && q[1] - yBase < 0.03) && !(k === 3 && p[1] - yBase < 0.03)); if (P.length < 3) continue; face(mat[1], P, sideColor, [Math.sign(Math.round((p[0] + q[0]) / 2 * 100 - cx * 100)), 0, Math.sign(Math.round((p[2] + q[2]) / 2 * 100 - cz * 100))]); }
      return;
    }
    this.quad(a[0], a[3], a[2], a[1], color);
    const base = a.map((v) => [v[0], yBase, v[2]]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(a[i], a[j], base[j], base[i], sideColor); }
  }

  /** Flat polygon with UVs in metres / 4: a = first corner, u = direction of the texture's x axis. */
  sheet(mat, pts, color, ux, uz) {
    if (this.w._ghost) return;
    const R = this.rf[mat] ||= { p: [], u: [], c: [] }, col = this._rgb(color), o = pts[0], n = new THREE.Vector3().subVectors(new THREE.Vector3(...pts[1]), new THREE.Vector3(...o)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...pts[2]), new THREE.Vector3(...o))).normalize(), U = new THREE.Vector3(ux, 0, uz), V = new THREE.Vector3().crossVectors(n, U);
    for (let i = 1; i < pts.length - 1; i++) for (const q of [o, pts[i], pts[i + 1]]) { R.p.push(...q); R.u.push((q[0] * ux + q[2] * uz) / 4, (q[0] * V.x + q[1] * V.y + q[2] * V.z) / 4); R.c.push(col[0], col[1], col[2]); }
  }

  /** Gable roof (visual). ridge along `axis`. */
  gable(x0, z0, x1, z1, y, rise, axis, color, endColor = '#5a5248', over = 0.4, endMat = 'wall') {
    this.w.slope?.(x0 - over, z0 - over, x1 + over, z1 + over, y, rise, axis, endMat === 'corr' ? 'metal' : 'concrete', over);
    if (this.w.props.on && !this.w._ghost) {
      this.w._free = true;   // its edges are part of the slope
      const X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over, X = axis === 'x', m = X ? (z0 + z1) / 2 : (x0 + x1) / 2, a0 = X ? X0 : Z0, a1 = X ? X1 : Z1, P = (a, h, b) => (X ? [a, h, b] : [b, h, a]);
      for (const [b, s] of [[X ? Z0 : X0, -1], [X ? Z1 : X1, 1]]) {                       // two slopes with a 5 cm edge and their underside
        const L = [P(a0, y, b), P(a1, y, b), P(a1, y + rise, m), P(a0, y + rise, m)], dn = (q) => [q[0], q[1] - 0.05, q[2]], out = (s > 0) === X;
        this.sheet('roof', out ? L : [...L].reverse(), color, X ? 1 : 0, X ? 0 : 1); this.sheet('roof', (out ? [...L].reverse() : L).map(dn), '#5c5a54', X ? 1 : 0, X ? 0 : 1);
        this.bar(P(a0, y - 0.03, b), P(a1, y - 0.03, b), 0.1, '#6a6c6a');
        for (const a of [a0, a1]) this.bar(P(a, y - 0.02, b), P(a, y + rise - 0.02, m), 0.09, '#5a5a56');
      }
      this.bar(P(a0 - 0.02, y + rise + 0.02, m), P(a1 + 0.02, y + rise + 0.02, m), 0.2, '#5e605e');
      for (const [a, s] of [[X ? x0 : z0, -1], [X ? x1 : z1, 1]]) { const T = [P(a, y, X ? z0 : x0), P(a, y, X ? z1 : x1), P(a, y + rise, m)], n = new THREE.Vector3().subVectors(new THREE.Vector3(...T[1]), new THREE.Vector3(...T[0])).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...T[2]), new THREE.Vector3(...T[0]))); this.sheet(endMat, (X ? n.x : n.z) * s > 0 ? T : [T[0], T[2], T[1]], endColor, X ? 0 : 1, X ? 1 : 0); }
      this.w._free = false; return;
    }
    const X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over;
    if (axis === 'x') {
      const zm = (z0 + z1) / 2;
      this.quad([X0, y, Z0], [X0, y + rise, zm], [X1, y + rise, zm], [X1, y, Z0], color);
      this.quad([X0, y + rise, zm], [X0, y, Z1], [X1, y, Z1], [X1, y + rise, zm], color);
      this.tri([x0, y, z0], [x0, y, z1], [x0, y + rise, zm], endColor); this.tri([x1, y, z0], [x1, y + rise, zm], [x1, y, z1], endColor);
    } else {
      const xm = (x0 + x1) / 2;
      this.quad([X0, y, Z0], [xm, y + rise, Z0], [xm, y + rise, Z1], [X0, y, Z1], color);
      this.quad([xm, y + rise, Z0], [X1, y, Z0], [X1, y, Z1], [xm, y + rise, Z1], color);
      this.tri([x0, y, z0], [xm, y + rise, z0], [x1, y, z0], endColor); this.tri([x0, y, z1], [x1, y, z1], [xm, y + rise, z1], endColor);
    }
  }

  /** Straight bar between two points (square section) — crane lattice, derrick booms, masts, cables. */
  bar(a, b, t, color) {
    if (this.wires && t <= 0.05 && color === '#1c1c1c') { if (!this.w._ghost) this.wires.add(a, b, 0, Math.max(0.012, t / 2), '#17181a'); return; }   // ropes and cables: src/maps/wires.js
    if (t >= 0.07) this.w.note(a, b, t / 2);
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); if (len < 1e-4) return;
    d.normalize();
    const up = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(d, up).normalize().multiplyScalar(t / 2), v = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(t / 2);
    const c = (p, su, sv) => [p[0] + u.x * su + v.x * sv, p[1] + u.y * su + v.y * sv, p[2] + u.z * su + v.z * sv];
    const col = this._rgb(color), S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const keep = t <= 0.06 && this.w.props.on && !this.w._ghost ? [this.p, this.n, this.c] : null; if (keep) { const F = this.rf['solid#t'] ||= { p: [], u: [], c: [], n: [] }; this.p = F.p; this.n = F.n; this.c = F.c; }
    for (let i = 0; i < 4; i++) { const [s0, t0] = S[i], [s1, t1] = S[(i + 1) % 4]; this.quad(c(a, s0, t0), c(b, s0, t0), c(b, s1, t1), c(a, s1, t1), col); }
    if (keep) [this.p, this.n, this.c] = keep;
  }

  /** Wave-dissipating concrete block (tetrapod-ish): four stubby legs. */
  tetrapod(x, y, z, s, rot, color = '#8d8c86') {
    const hit = (px, py, pz, r) => this.w.B(px - r, py - r, pz - r, px + r, py + r, pz + r, 'concrete', { visible: false, noNav: true });
    const legs = [[0, 1, 0], [0.94, -0.33, 0], [-0.47, -0.33, 0.82], [-0.47, -0.33, -0.82]];
    hit(x, y + s * 0.4, z, s * 0.42); for (const [lx, ly, lz] of legs) hit(x + (lx * Math.cos(rot) - lz * Math.sin(rot)) * s * 0.72, y + s * (0.45 + ly * 0.72), z + (lx * Math.sin(rot) + lz * Math.cos(rot)) * s * 0.72, s * 0.29);
    this.w.B(x - s * 0.85, y - 2.2, z - s * 0.85, x + s * 0.85, y + s * 0.4, z + s * 0.85, 'concrete', { visible: false, noNav: true, noBullet: true });   // nobody crawls under the arms or drops into the gaps between two blocks
    this.w._free = true;
    if (this.w.props.on) {   // round tapering legs; weed below the tide line, bleached and streaked above
      const low = y < -1.9, c0 = this.w.hash(x, z), top = ['#bdbab0', '#a9a69c', '#c9c5b8'][Math.floor(c0 * 3)], C = (yy) => (yy < -2.0 ? '#33392c' : yy < -1.45 ? '#4c5140' : yy < -0.9 ? '#87857a' : top), cy = y + s * 0.45, tilt = (c0 - 0.5) * 0.5, ct = Math.cos(tilt), st = Math.sin(tilt);
      for (const [lx, ly, lz] of legs) { const Y = ly * ct - lz * st, Z = ly * st + lz * ct, dx = lx * Math.cos(rot) - Z * Math.sin(rot), dz = lx * Math.sin(rot) + Z * Math.cos(rot); this.rod([x, cy, z], [x + dx * s * 1.05, cy + Y * s * 1.05, z + dz * s * 1.05], s * 0.40, s * 0.27, C, { seg: low ? 7 : 9, rings: low ? 1 : 2, mat: 'rock#t' }); }
      this.w._free = false; this.rock(x, y - 1.55, z, s * 1.12, Math.floor(c0 * 9973), 1); return;      // the rubble the blocks were dropped on: fills what cannot be entered
    }
    const cr = Math.cos(rot), sr = Math.sin(rot), col = this._rgb(color);
    for (const [lx, ly, lz] of legs) {
      const dx = lx * cr - lz * sr, dz = lx * sr + lz * cr;
      this.bar([x, y + s * 0.45, z], [x + dx * s, y + s * 0.45 + ly * s, z + dz * s], s * 0.55, col);
    }
    this.w._free = false;
  }

  /** Self-lit box (lamp lens, beacon). */
  glowBox(x0, y0, z0, x1, y1, z1, color) {
    if (this.w._ghost) return;
    const col = this._rgb(color); col[0] *= 2.2; col[1] *= 2.2; col[2] *= 2.2;
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    for (const f of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) for (const k of [0, 1, 2, 0, 2, 3]) { const p = v[f[k]]; this.gp.push(p[0], p[1], p[2]); this.gc.push(col[0], col[1], col[2]); }
  }

  /** Lettered board on a vertical face. face = direction it looks ('n','s','e','w'); (x,y,z) = centre. */
  sign(text, x, y, z, face, wd, h, { bg = '#1d2a3a', fg = '#e8e4d6', sub = '', off = 0.03 } = {}) {
    const key = `${text}|${bg}|${fg}|${sub}`;
    let cell = this.signs.findIndex((s) => s.key === key);
    if (cell < 0) { cell = this.signs.length; this.signs.push({ key, text, bg, fg, sub }); if (cell >= SIGN_COLS * SIGN_ROWS) console.warn('[harbor-kit] sign atlas full:', text); }
    const col = cell % SIGN_COLS, row = Math.floor(cell / SIGN_COLS), u0 = col / SIGN_COLS, u1 = u0 + 1 / SIGN_COLS, v1 = 1 - row / SIGN_ROWS, v0 = v1 - 1 / SIGN_ROWS;
    const N = { n: [0, 0, -1], s: [0, 0, 1], e: [1, 0, 0], w: [-1, 0, 0] }[face];
    const px = x + N[0] * off, pz = z + N[2] * off, hw = wd / 2, hh = h / 2;
    // right vector as seen from the front
    const rx = face === 's' ? 1 : face === 'n' ? -1 : 0, rz = face === 'e' ? -1 : face === 'w' ? 1 : 0;
    const V = [[px - rx * hw, y - hh, pz - rz * hw, u0, v0], [px + rx * hw, y - hh, pz + rz * hw, u1, v0], [px + rx * hw, y + hh, pz + rz * hw, u1, v1], [px - rx * hw, y + hh, pz - rz * hw, u0, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { const q = V[k]; this.sp.push(q[0], q[1], q[2]); this.su.push(q[3], q[4]); this.sn.push(N[0], N[1], N[2]); }
  }

  /** Large ones: a mesh per 100 m square, so that what stands behind the camera costs nothing (画質「低」: a single mesh). */
  chunks(R, mat, cast = true) {
    const P = R.p, N = this.w.props.on && P.length > 90000 ? 100 : 1e6, C = new Map();
    for (let i = 0; i < P.length; i += 9) { const k = Math.floor((P[i] + P[i + 3] + P[i + 6]) / 3 / N) + ',' + Math.floor((P[i + 2] + P[i + 5] + P[i + 8]) / 3 / N); let L = C.get(k); if (!L) C.set(k, L = []); L.push(i / 9); }
    for (const L of C.values()) {
      const g = new THREE.BufferGeometry(), put = (name, A, n) => { if (!A) return; const O = new Float32Array(L.length * 3 * n); let q = 0; for (const t of L) for (let e = t * 3 * n, z = e + 3 * n; e < z; e++) O[q++] = A[e]; g.setAttribute(name, new THREE.BufferAttribute(O, n)); };
      put('position', P, 3); if (mat !== this.M.solid) put('uv', R.u, 2); put('color', R.c, 3); put('normal', R.n, 3); if (!R.n) g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; this.w.objects.add(m);
    }
  }

  finish() {
    const w = this.w; this.wires?.build(4);
    for (const [k, R] of Object.entries(this.rf)) { const [key, o] = k.split('#'); this.chunks(R, this.M[key] || w.M[key], o !== 't'); }
    if (this.p.length) this.chunks({ p: this.p, n: this.n, c: this.c }, this.M.solid);
    if (this.gp.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.gp, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.gc, 3));
      w.objects.add(new THREE.Mesh(g, this.M.glow));
    }
    if (this.sp.length) {
      const list = this.signs;
      const tex = canvasTexture(1024, (c, W, H) => {
        c.fillStyle = '#222'; c.fillRect(0, 0, W, H);
        const cw = W / SIGN_COLS, ch = H / SIGN_ROWS, R = mulberry32(31);
        list.forEach((s, i) => {
          const x = (i % SIGN_COLS) * cw, y = Math.floor(i / SIGN_COLS) * ch;
          c.fillStyle = s.bg; c.fillRect(x, y, cw, ch);
          c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 3; c.strokeRect(x + 4, y + 4, cw - 8, ch - 8);
          c.fillStyle = s.fg; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.font = `bold ${Math.round(ch * (s.sub ? 0.5 : 0.62))}px ${GO}`; c.fillText(s.text, x + cw / 2, y + ch * (s.sub ? 0.4 : 0.54), cw - 30);
          if (s.sub) { c.font = `600 ${Math.round(ch * 0.2)}px "Bahnschrift","Helvetica Neue",Arial,sans-serif`; c.fillText(s.sub, x + cw / 2, y + ch * 0.8, cw - 30); }
          for (let k = 0; k < 7; k++) { c.fillStyle = `rgba(96,52,24,${R() * 0.22})`; c.fillRect(x + R() * cw, y, 3 + R() * 14, ch * (0.3 + R() * 0.7)); }
        });
      }, { w: 1536, h: 1024 });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.sp, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.sn, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.su, 2));
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, emissiveMap: tex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.12 }));
      m.receiveShadow = true; w.objects.add(m);
    }
  }
}
