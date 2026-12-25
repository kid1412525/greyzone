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
    hull: mk(hull, 0.62, 0.35), wall: mk(wall, 0.92, 0), corr: mk(corr, 0.6, 0.4), deck: mk(deck, 0.7, 0.3), roof: mk(corr.clone(), 0.75, 0.15),
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  // photo surfaces and weathering at medium quality and up (the canvases above stay for low quality)
  registerSurface(MATS.hull, 'steel_paint', { tint: 1.5, metal: 0.25 }); registerSurface(MATS.deck, 'steel_paint', { tint: 1.35, metal: 0.25 }); registerSurface(MATS.wall, 'plaster', { tint: 1.35 }); registerSurface(MATS.corr, 'container', { tint: 1.0, metal: 0.2 });
  registerSurface(MATS.roof, 'slate_roof', { tint: 2.1, metal: 0.1 }); weatherSurface(MATS.roof, 'sheet');
  weatherSurface(MATS.hull, 'sheet'); weatherSurface(MATS.deck, 'paint'); weatherSurface(MATS.wall, 'wall'); weatherSurface(MATS.corr, 'siding'); weatherSurface(MATS.solid, 'paint');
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
    const col = this._rgb(color);
    const P = (a, rr, t) => { const cs = Math.cos(a) * rr, sn = Math.sin(a) * rr; return axis === 'y' ? [x + cs, y + t, z + sn] : axis === 'x' ? [x + t, y + cs, z + sn] : [x + cs, y + sn, z + t]; };
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * PI * 2, a1 = ((i + 1) / seg) * PI * 2;
      const b0 = P(a0, r, 0), b1 = P(a1, r, 0), t0 = P(a0, rTop, h), t1 = P(a1, rTop, h);
      // smooth-ish shading: per-face normals are fine for the low segment counts used here
      if (rTop > 0.001) this.quad(b0, t0, t1, b1, col); else this.tri(b0, t0, b1, col);
      if (caps) { if (rTop > 0.001) this.tri(P(0, 0, h), t1, t0, col); this.tri(P(0, 0, 0), b0, b1, col); }
    }
  }

  /** Solid ramp between two heights over a rect: `axis` = direction of the slope ('x' or 'z'), yA at the low coordinate. */
  wedge(x0, z0, x1, z1, yBase, yA, yB, axis, color, sideColor = color) {
    const a = axis === 'z' ? [[x0, yA, z0], [x1, yA, z0], [x1, yB, z1], [x0, yB, z1]] : [[x0, yA, z0], [x0, yA, z1], [x1, yB, z1], [x1, yB, z0]];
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
    if (this.w.props.on && !this.w._ghost) {
      const X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over, X = axis === 'x', m = X ? (z0 + z1) / 2 : (x0 + x1) / 2, a0 = X ? X0 : Z0, a1 = X ? X1 : Z1, P = (a, h, b) => (X ? [a, h, b] : [b, h, a]);
      for (const [b, s] of [[X ? Z0 : X0, -1], [X ? Z1 : X1, 1]]) {                       // two slopes with a 5 cm edge and their underside
        const L = [P(a0, y, b), P(a1, y, b), P(a1, y + rise, m), P(a0, y + rise, m)], dn = (q) => [q[0], q[1] - 0.05, q[2]], out = (s > 0) === X;
        this.sheet('roof', out ? L : [...L].reverse(), color, X ? 1 : 0, X ? 0 : 1); this.sheet('roof', (out ? [...L].reverse() : L).map(dn), '#5c5a54', X ? 1 : 0, X ? 0 : 1);
        this.bar(P(a0, y - 0.03, b), P(a1, y - 0.03, b), 0.1, '#6a6c6a');
        for (const a of [a0, a1]) this.bar(P(a, y - 0.02, b), P(a, y + rise - 0.02, m), 0.09, '#5a5a56');
      }
      this.bar(P(a0 - 0.02, y + rise + 0.02, m), P(a1 + 0.02, y + rise + 0.02, m), 0.2, '#5e605e');
      for (const [a, s] of [[X ? x0 : z0, -1], [X ? x1 : z1, 1]]) { const T = [P(a, y, X ? z0 : x0), P(a, y, X ? z1 : x1), P(a, y + rise, m)], n = new THREE.Vector3().subVectors(new THREE.Vector3(...T[1]), new THREE.Vector3(...T[0])).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...T[2]), new THREE.Vector3(...T[0]))); this.sheet(endMat, (X ? n.x : n.z) * s > 0 ? T : [T[0], T[2], T[1]], endColor, X ? 0 : 1, X ? 1 : 0); }
      return;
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
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); if (len < 1e-4) return;
    d.normalize();
    const up = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(d, up).normalize().multiplyScalar(t / 2), v = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(t / 2);
    const c = (p, su, sv) => [p[0] + u.x * su + v.x * sv, p[1] + u.y * su + v.y * sv, p[2] + u.z * su + v.z * sv];
    const col = this._rgb(color), S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [s0, t0] = S[i], [s1, t1] = S[(i + 1) % 4]; this.quad(c(a, s0, t0), c(b, s0, t0), c(b, s1, t1), c(a, s1, t1), col); }
  }

  /** Wave-dissipating concrete block (tetrapod-ish): four stubby legs. */
  tetrapod(x, y, z, s, rot, color = '#8d8c86') {
    const legs = [[0, 1, 0], [0.94, -0.33, 0], [-0.47, -0.33, 0.82], [-0.47, -0.33, -0.82]];
    const cr = Math.cos(rot), sr = Math.sin(rot), col = this._rgb(color);
    for (const [lx, ly, lz] of legs) {
      const dx = lx * cr - lz * sr, dz = lx * sr + lz * cr;
      this.bar([x, y + s * 0.45, z], [x + dx * s, y + s * 0.45 + ly * s, z + dz * s], s * 0.55, col);
    }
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

  finish() {
    const w = this.w; this.wires?.build(4);
    for (const [k, R] of Object.entries(this.rf)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(R.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(R.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(R.c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.M[k]); m.castShadow = m.receiveShadow = true; w.objects.add(m); }
    if (this.p.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      const m = new THREE.Mesh(g, this.M.solid); m.castShadow = m.receiveShadow = true; w.objects.add(m);
    }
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
