// ============================================================
// GREYZONE — 北方研究施設: dressing kit (visual-only batched props).
// Everything here is merged / instanced so the whole map adds only a handful of draw calls:
//  • cyl()    merged cylinders (pipes, drums, gas bottles, poles)       → 1 mesh
//  • drift()  instanced snow mounds (low, walk-through soft snow)        → 1 mesh
//  • rubble() instanced concrete chunks (≤ 0.35 m, visual)               → 1 mesh
//  • sign()   Japanese signage drawn into ONE canvas atlas               → 1 mesh
//  • glow()   additive light points (emergency lamps / floodlights)      → 2 Points (no real lights)
// Collision is always added separately by the caller (World.B) where a prop is solid.
// ============================================================
import { MOTOR_YARD } from './blanket-yards.js';
import { HONKAN } from './near-yards.js';
import * as THREE from 'three';
import { canvasTexture, glowTexture } from '../utils.js';
import { driftMesh } from './facility-dress.js';
import { mulberry32 } from '../noise.js';

const FONT_JP = '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif';
const SIGN_STYLE = {
  room: { bg: '#e4e2d6', fg: '#1c2226', bar: '#3a5a78' },
  warn: { bg: '#d8b020', fg: '#16140c', bar: '#16140c' },
  red: { bg: '#a02a22', fg: '#f2ece0', bar: '#f2ece0' },
  green: { bg: '#1f6a44', fg: '#eef4ea', bar: '#eef4ea' },
  blue: { bg: '#24466e', fg: '#e8eef4', bar: '#e8eef4' },
  dark: { bg: '#1e2428', fg: '#e6e2d6', bar: '#c8a020' },
};
const FACE = { n: [0, 0, -1, Math.PI], s: [0, 0, 1, 0], e: [1, 0, 0, Math.PI / 2], w: [-1, 0, 0, -Math.PI / 2] };

let SHARED = null;
function shared(M) {
  if (!SHARED) {
    SHARED = {
      cylMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.4 }),
      rubbleMat: new THREE.MeshStandardMaterial({ color: '#8b8a84', roughness: 1, flatShading: true }),
      glowTex: glowTexture(),
    };
  }
  return SHARED;
}

export function makeDress(w, M) {
  const S = shared(M);
  const R = mulberry32(60413);
  const cyls = { p: [], n: [], c: [] };
  const drifts = [], chunks = [], signs = [], glowA = [], glowP = [];
  const unit = new Map();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  const n3 = new THREE.Matrix3(), tv = new THREE.Vector3();

  const D = {
    rnd: R,
    /** Cylinder with its base centre at (x,y,z), extending `len` along axis ('y' up, 'x' east, 'z' south). */
    cyl(x, y, z, r, len, color = '#7a7f80', axis = 'y', seg = 10) {
      if (w._ghost) return;   // a Blender model stands in (World.look)
      if (r >= 0.05 && r < 0.6 && len > 0.45) w.note([x, y, z], [x + (axis === 'x' ? len : 0), y + (axis === 'y' ? len : 0), z + (axis === 'z' ? len : 0)], r);
      let g = unit.get(seg);
      if (!g) { g = new THREE.CylinderGeometry(1, 1, 1, seg).toNonIndexed(); g.translate(0, 0.5, 0); unit.set(seg, g); }
      e.set(axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? -Math.PI / 2 : 0);
      q.setFromEuler(e); v.set(x, y, z); s.set(r, len, r);
      m4.compose(v, q, s); n3.getNormalMatrix(m4);
      col.set(color);
      const P = g.attributes.position, N = g.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        tv.fromBufferAttribute(P, i).applyMatrix4(m4); cyls.p.push(tv.x, tv.y, tv.z);
        tv.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); cyls.n.push(tv.x, tv.y, tv.z);
        cyls.c.push(col.r, col.g, col.b);
      }
    },
    /** Soft snow mound (visual; keep h ≤ 0.5). */
    drift(x, y, z, sx, sz, h = 0.3, rot = R() * 3) { if (w.props.on && x > MOTOR_YARD[0] && x < MOTOR_YARD[2] && z > 36.2 && z < MOTOR_YARD[3]) return; if (w.props.on && y < 0.1 && x > HONKAN[0] + 1.5 && x < HONKAN[2] - 1.5 && z > HONKAN[1] && z < HONKAN[3] - 1.5) return;      // the yard before the main building lies under one blanket (near-yards.js)
      drifts.push([x, y, z, sx, h, sz, rot]); (w.mounds ||= []).push([x, y - 0.02, z, sx, h, sz, Math.cos(rot), Math.sin(rot)]); },
    /** Wind-blown drift along a wall: a row of overlapping mounds. axis 'x' | 'z'. */
    driftLine(axis, fixed, a0, a1, y = 0, depth = 1.6, h = 0.4) {
      for (let a = a0; a < a1; a += 1.6 + R() * 1.6) {
        const l = 1.6 + R() * 2.2, d = depth * (0.6 + R() * 0.7), hh = h * (0.5 + R() * 0.8);
        if (axis === 'x') D.drift(a, y, fixed, l, d, hh, 0); else D.drift(fixed, y, a, d, l, hh, 0);
      }
    },
    /** n small concrete chunks scattered within radius r. */
    rubble(x, y, z, r, n = 8, size = 0.22) {
      for (let i = 0; i < n; i++) {
        const a = R() * 6.283, d = Math.sqrt(R()) * r, k = size * (0.45 + R() * 0.9);
        chunks.push([x + Math.cos(a) * d, [y, k * 0.35], z + Math.sin(a) * d, k * (0.8 + R() * 0.8), k * (0.5 + R() * 0.5), k * (0.8 + R() * 0.8), R() * 6, R() * 6]);
      }
    },
    /** Sign plate. face: direction the plate faces ('n' = −z, 's' = +z, 'e' = +x, 'w' = −x). Height = wd / 4. */
    sign(jp, sub, x, y, z, face, wd = 1.2, style = 'room') { signs.push({ jp, sub, x, y, z, face, wd, style }); },
    /** Additive light point. power = true → only visible once the emergency power is on. */
    glow(x, y, z, color, power = false) { col.set(color); (power ? glowP : glowA).push(x, y, z, col.r, col.g, col.b); },

    /** Build the merged meshes. Returns { glowPower } (THREE.Points, toggled by the map runtime). */
    finish() {
      if (cyls.p.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(cyls.p, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(cyls.n, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(cyls.c, 3));
        const mesh = new THREE.Mesh(g, S.cylMat); mesh.castShadow = mesh.receiveShadow = true; w.objects.add(mesh);
      }
      if (drifts.length && w.props.on) w.objects.add(driftMesh(w, drifts, M.snowI.map)); else if (drifts.length) {
        const g = new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2);
        const im = new THREE.InstancedMesh(g, M.snowI, drifts.length);
        drifts.forEach(([x, y, z, sx, h, sz, rot], i) => { q.setFromEuler(e.set(0, rot, 0)); m4.compose(v.set(x, y - 0.02, z), q, s.set(sx, h, sz)); im.setMatrixAt(i, m4); });
        im.receiveShadow = true; im.castShadow = false; w.objects.add(im);
      }
      if (chunks.length) {
        const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), S.rubbleMat, chunks.length);
        chunks.forEach(([x, [y0, up], z, sx, sy, sz, ry, rx], i) => { const y = w.phys.groundAt(x, z, 0.02, y0, 0.3) + up;   // each piece lies on what is below it, not in the air beside the heap
          q.setFromEuler(e.set(rx, ry, 0)); m4.compose(v.set(x, y, z), q, s.set(sx, sy, sz)); im.setMatrixAt(i, m4); });
        im.castShadow = false; im.receiveShadow = true; w.objects.add(im);
      }
      if (signs.length) buildSigns();
      const pts = (arr, size) => {
        if (!arr.length) return null;
        const g = new THREE.BufferGeometry(), n = arr.length / 6, P = new Float32Array(n * 3), C = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { P.set(arr.slice(i * 6, i * 6 + 3), i * 3); C.set(arr.slice(i * 6 + 3, i * 6 + 6), i * 3); }
        g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
        const p = new THREE.Points(g, new THREE.PointsMaterial({ map: S.glowTex, size, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }));
        w.objects.add(p);
        return p;
      };
      pts(glowA, 1.5);
      return { glowPower: pts(glowP, 4.5) };
    },
  };

  function buildSigns() {
    // one atlas: unique (text, style) cells of 512×128 px on a 2048² canvas (4 × 16 = 64 signs)
    const CW = 512, CH = 128, COLS = 4, ROWS = 16;
    const cells = new Map();
    for (const g of signs) { const k = g.style + '|' + g.jp + '|' + (g.sub || ''); if (!cells.has(k) && cells.size < COLS * ROWS) cells.set(k, { ...g, i: cells.size }); g.k = k; }
    const tex = canvasTexture(2048, (c) => {
      c.fillStyle = '#222'; c.fillRect(0, 0, 2048, 2048);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const g of cells.values()) {
        const st = SIGN_STYLE[g.style] || SIGN_STYLE.room, x0 = (g.i % COLS) * CW, y0 = Math.floor(g.i / COLS) * CH;
        c.fillStyle = st.bg; c.fillRect(x0, y0, CW, CH);
        c.fillStyle = st.bar; c.fillRect(x0, y0, CW, 8); c.fillRect(x0, y0 + CH - 8, CW, 8);
        c.fillStyle = st.fg;
        c.font = `bold ${g.sub ? 58 : 70}px ${FONT_JP}`; c.fillText(g.jp, x0 + CW / 2, y0 + (g.sub ? 52 : 66), CW - 36);
        if (g.sub) { c.font = '600 24px "Bahnschrift", "Helvetica Neue", sans-serif'; c.fillText(g.sub, x0 + CW / 2, y0 + 100, CW - 36); }
        // grime
        for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(40,34,26,${Math.random() * 0.14})`; c.fillRect(x0 + Math.random() * CW, y0 + Math.random() * CH, 4 + Math.random() * 40, 2 + Math.random() * 16); }
        c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 3; c.strokeRect(x0 + 1.5, y0 + 1.5, CW - 3, CH - 3);
      }
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const P = [], N = [], U = [], I = [];
    signs.forEach((g) => {
      const cell = cells.get(g.k); if (!cell) return;
      const [nx, , nz] = FACE[g.face] || FACE.s, hw = g.wd / 2, hh = g.wd / 8;
      const rx = nz, rz = -nx;                          // plate's right vector (seen from the front)
      const cx = g.x + nx * 0.015, cz = g.z + nz * 0.015, b = P.length / 3;
      const u0 = (cell.i % COLS) / COLS, u1 = u0 + 1 / COLS, v1 = 1 - Math.floor(cell.i / COLS) / ROWS, v0 = v1 - 1 / ROWS;
      for (const [sx, sy, uu, vv] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) {
        P.push(cx + rx * hw * sx, g.y + hh * sy, cz + rz * hw * sx); N.push(nx, 0, nz); U.push(uu, vv);
      }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    geo.setIndex(I);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.22, roughness: 0.75, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; w.objects.add(mesh);
  }

  return D;
}
