// ============================================================
// GREYZONE — 旧第七物流区画 (outskirts) build kit.
// Helpers used by src/maps/outskirts.js on top of World.B / wall / shell:
//   • extra (non-box) geometry merged into a few meshes per material: cylinders, sloped beams,
//     gable roofs, rotated boxes (visual only — collision is always World.B boxes)
//   • instanced props (drums, tyres, bushes, rocks, grass)
//   • chain-link fences, steel stairs, catwalks with railings, signs (one atlas), grime decals
//   • vehicles built from axis-aligned boxes + round wheels
// Everything ends up in a fixed, small number of draw calls; nothing is added at runtime.
// ============================================================
import * as THREE from 'three';
import { canvasTexture } from '../utils.js';
import { registerSurface } from '../surfaces.js';
import { terrainH } from '../terrain.js';

const PI = Math.PI;
export const hexc = (h) => { if (Array.isArray(h)) return h; const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const D = (at, w = 1.4, h = 2.3) => ({ at, w, y0: 0, y1: h });
export const WIN = (at, w = 1.8, y0 = 1.0, y1 = 2.3) => ({ at, w, y0, y1 });

// ------------------------------------------------------------ materials (stored on world.M, shared across rebuilds)
function mats(w) {
  const M = w.M;
  if (M.ofence) return M;
  const chain = canvasTexture(128, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    c.strokeStyle = 'rgba(150,156,154,1)'; c.lineWidth = 3;
    for (let i = -W; i < W * 2; i += 16) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke();
      c.beginPath(); c.moveTo(i, H); c.lineTo(i + H, 0); c.stroke();
    }
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(120,70,40,${Math.random() * 0.5})`; c.fillRect(Math.random() * W, Math.random() * H, 3, 3); }
  });
  const gravel = canvasTexture(256, (c, W, H) => {
    c.fillStyle = '#c4c2bb'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 3200; i++) { const v = 105 + Math.random() * 140; c.fillStyle = `rgba(${v},${v - 2},${v - 8},${0.25 + Math.random() * 0.45})`; c.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1 + Math.random() * 3); }
    for (let i = 0; i < 10; i++) { c.fillStyle = `rgba(70,60,45,${Math.random() * 0.1})`; c.beginPath(); c.arc(Math.random() * W, Math.random() * H, 14 + Math.random() * 40, 0, 7); c.fill(); }
  });
  const grass = canvasTexture(64, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const x = 4 + Math.random() * (W - 8), h = H * (0.45 + Math.random() * 0.55), lean = (Math.random() - 0.5) * 14;
      const g = 175 + Math.random() * 70;
      c.strokeStyle = `rgb(${g * 0.95},${g},${g * 0.8})`; c.lineWidth = 2 + Math.random() * 1.8;
      c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + lean * 0.3, H - h * 0.6, x + lean, H - h); c.stroke();
    }
  }, { repeat: 1 });
  grass.wrapS = grass.wrapT = THREE.ClampToEdgeWrapping;
  grass.generateMipmaps = false; grass.minFilter = THREE.LinearFilter;   // no mips: transparent texels would bleed black into the blades
  // grime decals: 2x2 atlas (blotch, drips, tyre tracks, cracks)
  const grime = canvasTexture(512, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    const h = W / 2;
    // 0: blotch (oil / damp patch)
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * 7, r = Math.random() * h * 0.26, x = h / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r, rr = 18 + Math.random() * 54;
      const g = c.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, `rgba(18,15,12,${0.1 + Math.random() * 0.2})`); g.addColorStop(1, 'rgba(18,15,12,0)');
      c.fillStyle = g; c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    // 1: drips running down from the top edge
    for (let i = 0; i < 44; i++) {
      const x = h + 6 + Math.random() * (h - 12), len = h * (0.25 + Math.random() * 0.7), wd = 2 + Math.random() * 9;
      const g = c.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, `rgba(26,20,14,${0.25 + Math.random() * 0.35})`); g.addColorStop(1, 'rgba(26,20,14,0)');
      c.fillStyle = g; c.fillRect(x, 0, wd, len);
    }
    // 2: tyre tracks (two soft bands along y)
    for (const bx of [h * 0.25, h * 0.75]) for (let i = 0; i < 70; i++) {
      c.fillStyle = `rgba(20,18,15,${0.05 + Math.random() * 0.13})`;
      c.fillRect(bx - 16 + Math.random() * 20, h + Math.random() * h, 8 + Math.random() * 8, 8 + Math.random() * 46);
    }
    // 3: cracks + patch
    c.strokeStyle = 'rgba(14,12,10,0.75)';
    for (let i = 0; i < 7; i++) {
      let x = h + h * 0.5, y = h + h * 0.5; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); c.moveTo(x, y);
      const a0 = Math.random() * 7;
      for (let k = 0; k < 9; k++) { const a = a0 + (Math.random() - 0.5) * 1.3; x += Math.cos(a) * 16; y += Math.sin(a) * 16; c.lineTo(x, y); }
      c.stroke();
    }
    const g = c.createRadialGradient(h * 1.5, h * 1.5, 0, h * 1.5, h * 1.5, h * 0.4);
    g.addColorStop(0, 'rgba(20,18,14,0.22)'); g.addColorStop(1, 'rgba(20,18,14,0)');
    c.fillStyle = g; c.fillRect(h, h, h, h);
  }, { repeat: 1 });
  grime.wrapS = grime.wrapT = THREE.ClampToEdgeWrapping;

  M.ofence = new THREE.MeshStandardMaterial({ map: chain, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 });
  M.ogravel = new THREE.MeshStandardMaterial({ vertexColors: true, map: gravel, roughness: 1 });
  registerSurface(M.ogravel, 'gravel', { uvm: 4 });
  M.ometal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.45 });
  M.omatte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  M.oroof = new THREE.MeshStandardMaterial({ vertexColors: true, map: M.container.map, roughness: 0.72, metalness: 0.3, side: THREE.DoubleSide });
  registerSurface(M.oroof, 'container', { tint: 1.0 });
  M.ograss = new THREE.MeshStandardMaterial({ map: grass, alphaTest: 0.5, roughness: 1 });
  M.ogrime = new THREE.MeshBasicMaterial({ map: grime, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  M.oglass = new THREE.MeshStandardMaterial({ color: '#1c2428', roughness: 0.12, metalness: 0.85 });
  M.olampOff = new THREE.MeshStandardMaterial({ color: '#d8d6c8', emissive: new THREE.Color('#fff0d0'), emissiveIntensity: 0.25, roughness: 0.4 });
  M.oredlamp = new THREE.MeshStandardMaterial({ color: '#3a1010', emissive: new THREE.Color('#ff2a18'), emissiveIntensity: 1.4 });
  return M;
}

// ------------------------------------------------------------ kit
export function makeKit(w) {
  const M = mats(w);
  const low = w.quality && w.quality.pbr === false;
  const K = { low };
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), nrm = new THREE.Matrix3(), m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion(), sc = new THREE.Vector3(), eu = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);

  // ---- merged extra geometry (visual only)
  const bins = new Map();
  const bin = (mat, x, z) => {
    const k = `${mat}|${x < 0 ? 0 : 1}${z < 0 ? 0 : 1}`;
    let b = bins.get(k);
    if (!b) { b = { mat, p: [], n: [], u: [], c: [] }; bins.set(k, b); }
    return b;
  };
  const GEO = {
    box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
    cyl6: new THREE.CylinderGeometry(1, 1, 1, 6).toNonIndexed(),
    cyl10: new THREE.CylinderGeometry(1, 1, 1, 10).toNonIndexed(),
    cyl20: new THREE.CylinderGeometry(1, 1, 1, 20).toNonIndexed(),
    cone8: new THREE.ConeGeometry(1, 1, 8).toNonIndexed(),
    cone20: new THREE.ConeGeometry(1, 1, 20).toNonIndexed(),
    dome: new THREE.SphereGeometry(1, 14, 5, 0, PI * 2, 0, PI / 2).toNonIndexed(),
    ico: new THREE.IcosahedronGeometry(1, 0),
  };
  K.GEO = GEO;
  /** Add `geo` transformed by matrix `m` to the merged mesh of material `mat` with vertex colour `col`. */
  const addGeo = (mat, geo, m, col) => {
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
    v.setFromMatrixPosition(m);
    const b = bin(mat, v.x, v.z);
    nrm.getNormalMatrix(m);
    const c = hexc(col || '#ffffff');
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); b.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nrm).normalize(); b.n.push(v.x, v.y, v.z);
      if (U) b.u.push(U.getX(i), U.getY(i)); else b.u.push(0, 0);
      b.c.push(c[0], c[1], c[2]);
    }
  };
  K.addGeo = addGeo;
  /** Generic: geometry at (x,y,z) with scale and euler rotation. */
  K.mesh = (mat, geo, x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) => {
    m4.compose(v2.set(x, y, z), q4.setFromEuler(eu.set(rx, ry, rz)), sc.set(sx, sy, sz));
    addGeo(mat, typeof geo === 'string' ? GEO[geo] : geo, m4, col);
  };
  /** Rotated box (visual). */
  K.rbox = (mat, cx, cy, cz, sx, sy, sz, ry, col, rx = 0, rz = 0) => K.mesh(mat, 'box', cx, cy, cz, sx, sy, sz, col, rx, ry, rz);
  const between = (geo, mat, ax, ay, az, bx, by, bz, sx, sz, col) => {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return;
    q4.setFromUnitVectors(UP, v.set(dx / len, dy / len, dz / len));
    m4.compose(v2.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), q4, sc.set(sx, len, sz));
    addGeo(mat, GEO[geo], m4, col);
  };
  /** Cylinder between two points. */
  K.cyl = (mat, ax, ay, az, bx, by, bz, r, col, seg = 6) => between(seg >= 20 ? 'cyl20' : seg >= 10 ? 'cyl10' : 'cyl6', mat, ax, ay, az, bx, by, bz, r, r, col);
  /** Square beam between two points. */
  K.beam = (mat, ax, ay, az, bx, by, bz, t, col, t2 = t) => between('box', mat, ax, ay, az, bx, by, bz, t, t2, col);
  /** Raw quad (a,b,c,d counter-clockwise seen from the front), world-scale UVs. */
  K.quad = (mat, a, b, c, d, col, uvs = 0.4) => {
    const bn = bin(mat, a[0], a[2]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const cc = hexc(col || '#ffffff'), ul = Math.hypot(ux, uy, uz) || 1, wl = Math.hypot(wx, wy, wz) || 1;
    const uv = (p) => [((p[0] - a[0]) * ux + (p[1] - a[1]) * uy + (p[2] - a[2]) * uz) / ul * uvs, ((p[0] - a[0]) * wx + (p[1] - a[1]) * wy + (p[2] - a[2]) * wz) / wl * uvs];
    for (const p of [a, b, c, a, c, d]) { bn.p.push(p[0], p[1], p[2]); bn.n.push(nx, ny, nz); const t = uv(p); bn.u.push(t[0], t[1]); bn.c.push(cc[0], cc[1], cc[2]); }
  };
  K.tri = (mat, a, b, c, col) => {
    const bn = bin(mat, a[0], a[2]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const cc = hexc(col || '#ffffff');
    for (const p of [a, b, c]) { bn.p.push(p[0], p[1], p[2]); bn.n.push(nx, ny, nz); bn.u.push((p[0] + p[2]) * 0.4, p[1] * 0.4); bn.c.push(cc[0], cc[1], cc[2]); }
  };

  /**
   * Gable roof cap over the rectangle (sits on a flat shell roof at height y). ridge: 'x' | 'z'.
   * Sloped sheets + gable triangles are visual; two stepped invisible boxes stop bullets / grenades.
   */
  K.gable = (x0, z0, x1, z1, y, rise, ridge = 'x', col = '#8b8f8a', wallCol = col, over = 0.6, RM = 'oroof') => {
    const ax0 = x0 - over, ax1 = x1 + over, az0 = z0 - over, az1 = z1 + over;
    if (ridge === 'x') {
      const zc = (z0 + z1) / 2, yr = y + rise, e = y - over * rise / ((z1 - z0) / 2);
      K.quad(RM, [ax0, e, az0], [ax0, yr, zc], [ax1, yr, zc], [ax1, e, az0], col);
      K.quad(RM, [ax1, e, az1], [ax1, yr, zc], [ax0, yr, zc], [ax0, e, az1], col);
      K.tri(RM, [x0, y, z0], [x0, y, z1], [x0, yr, zc], wallCol); K.tri(RM, [x1, y, z1], [x1, y, z0], [x1, yr, zc], wallCol);
      K.beam('ometal', ax0, yr + 0.03, zc, ax1, yr + 0.03, zc, 0.3, '#5c605c', 0.08);
      const hw = (z1 - z0) / 2;
      w.B(x0, y, zc - hw * 0.62, x1, y + rise * 0.36, zc + hw * 0.62, 'metal', { visible: false });
      w.B(x0, y + rise * 0.36, zc - hw * 0.28, x1, y + rise * 0.7, zc + hw * 0.28, 'metal', { visible: false });
    } else {
      const xc = (x0 + x1) / 2, yr = y + rise, e = y - over * rise / ((x1 - x0) / 2);
      K.quad(RM, [ax0, e, az1], [xc, yr, az1], [xc, yr, az0], [ax0, e, az0], col);
      K.quad(RM, [ax1, e, az0], [xc, yr, az0], [xc, yr, az1], [ax1, e, az1], col);
      K.tri(RM, [x1, y, z0], [x0, y, z0], [xc, yr, z0], wallCol); K.tri(RM, [x0, y, z1], [x1, y, z1], [xc, yr, z1], wallCol);
      K.beam('ometal', xc, yr + 0.03, az0, xc, yr + 0.03, az1, 0.3, '#5c605c', 0.08);
      const hw = (x1 - x0) / 2;
      w.B(xc - hw * 0.62, y, z0, xc + hw * 0.62, y + rise * 0.36, z1, 'metal', { visible: false });
      w.B(xc - hw * 0.28, y + rise * 0.36, z0, xc + hw * 0.28, y + rise * 0.7, z1, 'metal', { visible: false });
    }
  };

  // ---- instanced props
  const inst = { drum: [], tyre: [], bush: [], rock: [], grass: [] };
  K.inst = inst;
  /** Oil drum (0.9 m) with collision. */
  K.drum = (x, z, col = '#2a4a6a', y = null, lying = 0) => {
    const gy = y ?? terrainH(x, z);
    inst.drum.push([x, gy, z, col, lying]);
    if (lying) { const hx = lying === 1 ? 0.45 : 0.3, hz = lying === 1 ? 0.3 : 0.45; w.B(x - hx, gy, z - hz, x + hx, gy + 0.6, z + hz, 'metal', { visible: false }); }
    else w.B(x - 0.27, gy, z - 0.27, x + 0.27, gy + 0.9, z + 0.27, 'metal', { visible: false });
  };
  /** Stack of n tyres. */
  K.tyres = (x, z, n = 3, y = 0) => {
    for (let i = 0; i < n; i++) inst.tyre.push([x + (i % 2) * 0.04, y + i * 0.24, z]);
    w.B(x - 0.36, y, z - 0.36, x + 0.36, y + n * 0.24, z + 0.36, 'wood', { visible: false, surface: 'dirt' });
  };
  K.bush = (x, z, s = 1, col = null) => inst.bush.push([x, terrainH(x, z), z, s, col]);
  K.rock = (x, z, s, R, collide = true) => {
    const y = terrainH(x, z);
    const sx = s * (0.8 + R() * 0.6), sy = s * (0.5 + R() * 0.5), sz = s * (0.8 + R() * 0.6);
    inst.rock.push([x, y + sy * 0.35, z, sx, sy, sz, R() * 6]);
    if (collide) { const hx = Math.min(sx, sz) * 0.72; w.B(x - hx, y - 0.6, z - hx, x + hx, y + sy * 1.15, z + hx, 'concrete', { visible: false }); }
  };
  K.grass = (x, z, s = 1) => inst.grass.push([x, terrainH(x, z), z, s]);

  // ---- box helpers
  /** Shell like World.shell but with tinted walls. opts: { t, mat, color, uvs, ops, roof, floor, roofMat, roofColor, floorMat, roofT, lamps } */
  K.shell = (x0, z0, x1, z1, y0, h, { t = 0.3, mat = 'concrete', color, uvs, ops = {}, roof = true, floor = true, roofMat, roofColor, floorMat = 'floor', roofT = 0.3, lamps = true, over = 0.3 } = {}) => {
    const o = {}; if (color) o.color = color; if (uvs) o.uvs = uvs;
    w.wall('x', z0, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops.n || [], o);
    w.wall('x', z1, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops.s || [], o);
    w.wall('z', x0, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops.w || [], o);
    w.wall('z', x1, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops.e || [], o);
    if (floor) w.B(x0, y0 - 0.02, z0, x1, y0 + 0.04, z1, floorMat, { collide: y0 > 0.1 });
    if (roof) w.B(x0 - over, y0 + h, z0 - over, x1 + over, y0 + h + roofT, z1 + over, roofMat || mat, roofColor ? { color: roofColor } : (roofMat ? {} : o));
    if (roof && lamps) (w.rooms ||= []).push({ x0, z0, x1, z1, y0, h });
  };
  /** Door/window trim: a painted frame around an opening on the outside face. side: n|s|e|w of the wall line. */
  K.frame = (axis, fixed, at, wd, y0, y1, out, col = '#3a3d3c', t = 0.12, d = 0.08) => {
    const f0 = fixed + out * 0.16, f1 = fixed + out * (0.16 + d), o = { color: col, collide: false };
    const seg = (a0, a1, ya, yb) => (axis === 'x' ? w.B(a0, ya, f0, a1, yb, f1, 'paint', o) : w.B(f0, ya, a0, f1, yb, a1, 'paint', o));
    seg(at - wd / 2 - t, at - wd / 2, y0, y1 + t); seg(at + wd / 2, at + wd / 2 + t, y0, y1 + t); seg(at - wd / 2, at + wd / 2, y1, y1 + t);
  };
  /** Chain-link fence along an axis with gaps [{at,w}]. Blocks movement, not bullets or sight. */
  K.fence = (axis, fixed, a0, a1, gaps = [], H = 2.5, wire = true) => {
    const sorted = gaps.map((g) => [g.at - g.w / 2, g.at + g.w / 2]).sort((p, q) => p[0] - q[0]);
    const seg = (s0, s1) => {
      if (s1 - s0 < 0.05) return;
      if (axis === 'x') {
        w.B(s0, 0, fixed - 0.03, s1, H, fixed + 0.03, 'ofence', { noBullet: true, uvs: 0.5, surface: 'metal' });
        w.B(s0, H - 0.05, fixed - 0.04, s1, H + 0.03, fixed + 0.04, 'paint', { collide: false, color: '#6a6e6c' });
        if (wire) for (const y of [H + 0.2, H + 0.36]) w.B(s0, y, fixed - 0.015, s1, y + 0.025, fixed + 0.015, 'rust', { collide: false });
      } else {
        w.B(fixed - 0.03, 0, s0, fixed + 0.03, H, s1, 'ofence', { noBullet: true, uvs: 0.5, surface: 'metal' });
        w.B(fixed - 0.04, H - 0.05, s0, fixed + 0.04, H + 0.03, s1, 'paint', { collide: false, color: '#6a6e6c' });
        if (wire) for (const y of [H + 0.2, H + 0.36]) w.B(fixed - 0.015, y, s0, fixed + 0.015, y + 0.025, s1, 'rust', { collide: false });
      }
      const n = Math.max(1, Math.round((s1 - s0) / 3));
      for (let i = 0; i <= n; i++) {
        const a = s0 + ((s1 - s0) * i) / n;
        if (axis === 'x') w.C(a, 0, fixed, 0.1, H + (wire ? 0.42 : 0.05), 0.1, 'paint', { color: '#6a6e6c', collide: false });
        else w.C(fixed, 0, a, 0.1, H + (wire ? 0.42 : 0.05), 0.1, 'paint', { color: '#6a6e6c', collide: false });
      }
    };
    let cur = a0;
    for (const [g0, g1] of sorted) { seg(cur, g0); cur = g1; }
    seg(cur, a1);
  };
  /** Railing along an axis at floor height y (visual bars + thin collider that bullets ignore). */
  K.rail = (axis, fixed, a0, a1, y, col = '#b8962a', h = 1.05) => {
    if (a1 - a0 < 0.1) return;
    const o = { color: col, collide: false };
    const bar = (ya, yb) => (axis === 'x' ? w.B(a0, ya, fixed - 0.025, a1, yb, fixed + 0.025, 'paint', o) : w.B(fixed - 0.025, ya, a0, fixed + 0.025, yb, a1, 'paint', o));
    bar(y + h - 0.05, y + h); bar(y + h * 0.5 - 0.02, y + h * 0.5 + 0.02); bar(y, y + 0.1);
    const n = Math.max(1, Math.round((a1 - a0) / 1.6));
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      if (axis === 'x') w.B(a - 0.025, y, fixed - 0.025, a + 0.025, y + h, fixed + 0.025, 'paint', o); else w.B(fixed - 0.025, y, a - 0.025, fixed + 0.025, y + h, a + 0.025, 'paint', o);
    }
    if (axis === 'x') w.B(a0, y, fixed - 0.04, a1, y + h, fixed + 0.04, 'metal', { visible: false, noBullet: true });
    else w.B(fixed - 0.04, y, a0, fixed + 0.04, y + h, a1, 'metal', { visible: false, noBullet: true });
  };
  /** Steel grating deck (catwalk / landing). rails: string of sides 'nsew' that get a full railing. */
  K.deck = (x0, z0, x1, z1, y, rails = '', col = '#3c403e', railCol) => {
    w.B(x0, y - 0.08, z0, x1, y, z1, 'paint', { color: col, surface: 'metal' });
    if (rails.includes('n')) K.rail('x', z0 + 0.04, x0, x1, y, railCol);
    if (rails.includes('s')) K.rail('x', z1 - 0.04, x0, x1, y, railCol);
    if (rails.includes('w')) K.rail('z', x0 + 0.04, z0, z1, y, railCol);
    if (rails.includes('e')) K.rail('z', x1 - 0.04, z0, z1, y, railCol);
  };
  /**
   * Open steel stairs climbing in `dir` from the bottom edge centre (x,z): thin treads (walkable),
   * sloped stringers and hand rails (visual) with stepped thin rail colliders. Returns the run length.
   * o: { rails: 'lr' (left/right seen climbing), col, railCol, posts }
   */
  K.stair = (x, z, dir, wd, y0, y1, o = {}) => {
    const rise = y1 - y0, n = Math.ceil(rise / 0.24), sr = rise / n, run = o.run ?? 0.3, len = n * run;
    const col = o.col || '#3c403e', railCol = o.railCol || '#b8962a', rails = o.rails ?? 'nsew';
    const [fx, fz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[dir];
    const lx = -fz, lz = fx;   // perpendicular
    const sideName = (s) => (lx * s > 0.5 ? 'e' : lx * s < -0.5 ? 'w' : lz * s > 0.5 ? 's' : 'n');
    const P = (d, s) => [x + fx * d + lx * s, z + fz * d + lz * s];
    for (let i = 0; i < n; i++) {
      const top = y0 + (i + 1) * sr;
      const [ax, az] = P(i * run, -wd / 2), [bx, bz] = P((i + 1) * run + 0.02, wd / 2);
      w.B(ax, top - 0.05, az, bx, top, bz, 'paint', { color: col, surface: 'metal' });
      for (const s of [-1, 1]) {
        if (!rails.includes(sideName(s))) continue;
        const [cx, cz] = P(i * run, s * (wd / 2 - 0.04)), [dx, dz] = P((i + 1) * run, s * (wd / 2 + 0.04));
        w.B(cx, top - 0.05, cz, dx, top + 1.05, dz, 'metal', { visible: false, noBullet: true });
      }
    }
    for (const s of [-1, 1]) {
      const [ax, az] = P(0, s * wd / 2), [bx, bz] = P(len, s * wd / 2);
      K.beam('ometal', ax, y0 - 0.1, az, bx, y1 - 0.1, bz, 0.06, col, 0.22);
      if (!rails.includes(sideName(s))) continue;
      K.beam('ometal', ax, y0 + 1.0, az, bx, y1 + 1.0, bz, 0.05, railCol);
      K.beam('ometal', ax, y0 + 0.5, az, bx, y1 + 0.5, bz, 0.04, railCol);
      const np = Math.max(1, Math.round(len / 1.5));
      for (let i = 0; i <= np; i++) { const t = i / np; K.beam('ometal', ax + (bx - ax) * t, y0 + rise * t - 0.05, az + (bz - az) * t, ax + (bx - ax) * t, y0 + rise * t + 1.0, az + (bz - az) * t, 0.05, railCol); }
    }
    return len;
  };
  /** Solid concrete steps (World.stairs) — kept for docks / porches. */
  K.steps = (x, z, dir, wd, rise, y0 = 0, mat = 'concrete') => w.stairs(x, z, dir, wd, rise, y0, mat);

  // ---- signs: one atlas texture, one merged mesh
  const signs = [], signIx = new Map();
  const STYLES = {
    plate: ['#d8d4c4', '#1e1e1e', '#a8322a'], blue: ['#1d3f6a', '#e8e6dc', '#e8e6dc'], warn: ['#d8b020', '#141414', '#141414'],
    red: ['#9a2a22', '#f0ece0', '#f0ece0'], green: ['#2c5a3a', '#f0ece0', '#f0ece0'], dark: ['#23262a', '#d9a441', '#d9a441'], white: ['#e8e6de', '#22354a', '#22354a'],
  };
  /** Sign plate. face: direction the sign faces ('n' = towards -z, 's' +z, 'e' +x, 'w' -x). */
  K.sign = (text, x, y, z, face, wd = 2.4, style = 'plate', sub = '') => {
    const key = `${style}|${text}|${sub}`;
    if (!signIx.has(key)) { if (signIx.size >= 32) return; signIx.set(key, signIx.size); }
    signs.push({ i: signIx.get(key), x, y, z, face, wd });
  };
  // ---- grime decals
  const decals = [];
  /** Ground decal. kind: 0 blotch, 1 drips, 2 tyre tracks, 3 cracks. */
  K.stain = (kind, cx, cz, sx, sz, rot = 0, y = 0.045, alpha = 1) => decals.push({ kind, g: 1, cx, cz, sx, sz, rot, y, alpha });
  /** Wall streak (drips from y1 down to y0) on a wall face. axis 'x': wall runs along x at z=fixed; out = ±1 side. */
  K.streak = (axis, fixed, a0, a1, y0, y1, out, alpha = 1) => decals.push({ kind: 1, g: 0, axis, fixed: fixed + out * 0.012, a0, a1, y0, y1, out, alpha });

  // ---- finalize: build meshes
  K.finalize = () => {
    for (const b of bins.values()) {
      if (!b.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, M[b.mat]);
      mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'ok-' + b.mat;
      w.objects.add(mesh);
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), e = new THREE.Euler();
    if (inst.drum.length) {
      const geo = new THREE.CylinderGeometry(0.29, 0.29, 0.9, 12); geo.translate(0, 0.45, 0);
      const mat = M._odrum || (M._odrum = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.45 }));
      const im = new THREE.InstancedMesh(geo, mat, inst.drum.length);
      inst.drum.forEach(([x, y, z, col, lying], i) => {
        if (lying) { e.set(lying === 1 ? 0 : PI / 2, 0, lying === 1 ? PI / 2 : 0); p.set(x + (lying === 1 ? 0.45 : 0), y + 0.29, z - (lying === 1 ? 0 : 0.45)); } else { e.set(0, 0, 0); p.set(x, y, z); }
        m.compose(p, q.setFromEuler(e), s.set(1, 1, 1)); im.setMatrixAt(i, m); im.setColorAt(i, c.set(col));
      });
      im.castShadow = im.receiveShadow = true; im.name = 'ok-drums'; w.objects.add(im);
    }
    if (inst.tyre.length) {
      const geo = new THREE.TorusGeometry(0.27, 0.11, 6, 12); geo.rotateX(PI / 2); geo.translate(0, 0.12, 0);
      const mat = M._otyre || (M._otyre = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.95 }));
      const im = new THREE.InstancedMesh(geo, mat, inst.tyre.length);
      inst.tyre.forEach(([x, y, z], i) => { m.makeTranslation(x, y, z); im.setMatrixAt(i, m); });
      im.castShadow = im.receiveShadow = true; im.name = 'ok-tyres'; w.objects.add(im);
    }
    if (inst.bush.length) {
      const geo = new THREE.IcosahedronGeometry(1, 1);
      const mat = M._obush || (M._obush = new THREE.MeshStandardMaterial({ color: '#6a7458', roughness: 1, flatShading: true }));
      const im = new THREE.InstancedMesh(geo, mat, inst.bush.length);
      let k = 7;
      const rr = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
      inst.bush.forEach(([x, y, z, sz, col], i) => {
        p.set(x, y + sz * 0.42, z); e.set(rr() * 0.4, rr() * 6, rr() * 0.4);
        m.compose(p, q.setFromEuler(e), s.set(sz * (0.9 + rr() * 0.5), sz * (0.6 + rr() * 0.3), sz * (0.9 + rr() * 0.5))); im.setMatrixAt(i, m);
        if (col) c.set(col); else c.setHSL(0.2 + rr() * 0.1, 0.22 + rr() * 0.14, 0.13 + rr() * 0.09);
        im.setColorAt(i, c);
      });
      im.castShadow = true; im.receiveShadow = true; im.name = 'ok-bushes'; w.objects.add(im);
    }
    if (inst.rock.length) {
      const geo = new THREE.DodecahedronGeometry(1, 0);
      const mat = M._rock || (M._rock = new THREE.MeshStandardMaterial({ color: '#77746a', roughness: 0.95, flatShading: true, map: M.concrete?.map || null }));
      registerSurface(mat, 'concrete', { tint: 1.3 });
      const im = new THREE.InstancedMesh(geo, mat, inst.rock.length);
      inst.rock.forEach(([x, y, z, sx, sy, sz, ry], i) => { m.compose(p.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), s.set(sx, sy, sz)); im.setMatrixAt(i, m); });
      im.castShadow = im.receiveShadow = true; im.name = 'ok-rocks'; w.objects.add(im);
    }
    if (inst.grass.length) {
      const a = new THREE.PlaneGeometry(1.1, 0.7); a.translate(0, 0.35, 0);
      const b = a.clone(); b.rotateY(PI / 2);
      const P = [], N = [], U = [];
      // both windings, all normals up: a DoubleSide material would flip the normal on back faces and shade them black
      for (const g of [a.toNonIndexed(), b.toNonIndexed()]) {
        const gp = g.attributes.position.array, gu = g.attributes.uv.array, n = g.attributes.position.count;
        for (let i = 0; i < n; i++) { P.push(gp[i * 3], gp[i * 3 + 1], gp[i * 3 + 2]); U.push(gu[i * 2], gu[i * 2 + 1]); N.push(0, 1, 0); }
        for (let t = 0; t < n; t += 3) for (const i of [t, t + 2, t + 1]) { P.push(gp[i * 3], gp[i * 3 + 1], gp[i * 3 + 2]); U.push(gu[i * 2], gu[i * 2 + 1]); N.push(0, 1, 0); }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      const im = new THREE.InstancedMesh(geo, M.ograss, inst.grass.length);
      let k = 11;
      const rr = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
      inst.grass.forEach(([x, y, z, sz], i) => {
        m.compose(p.set(x, y - 0.03, z), q.setFromEuler(e.set(0, rr() * 6, 0)), s.set(sz, sz * (0.8 + rr() * 0.6), sz)); im.setMatrixAt(i, m);
        im.setColorAt(i, c.setHSL(0.13 + rr() * 0.1, 0.3 + rr() * 0.2, 0.13 + rr() * 0.09));
      });
      im.castShadow = false; im.receiveShadow = true; im.name = 'ok-grass'; w.objects.add(im);
    }
    // signs
    if (signs.length) {
      const CW = 512, CH = 128, COLS = 2, ROWS = 16;
      const tex = canvasTexture(64, (cx) => {
        for (const [key, i] of signIx) {
          const [style, text, sub] = key.split('|');
          const [bg, fg, ac] = STYLES[style] || STYLES.plate;
          const x0 = (i % COLS) * CW, y0 = Math.floor(i / COLS) * CH;
          cx.fillStyle = bg; cx.fillRect(x0, y0, CW, CH);
          cx.strokeStyle = ac; cx.lineWidth = 6; cx.strokeRect(x0 + 6, y0 + 6, CW - 12, CH - 12);
          for (let k = 0; k < 26; k++) { cx.fillStyle = `rgba(60,40,24,${Math.random() * 0.16})`; cx.fillRect(x0 + Math.random() * CW, y0 + Math.random() * CH, 4 + Math.random() * 40, 2 + Math.random() * 16); }
          cx.fillStyle = fg; cx.textAlign = 'center'; cx.textBaseline = 'middle';
          cx.font = `bold ${sub ? 54 : 66}px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif`;
          cx.fillText(text, x0 + CW / 2, y0 + (sub ? CH * 0.4 : CH * 0.53), CW - 40);
          if (sub) { cx.font = 'bold 24px "Bahnschrift", "Hiragino Kaku Gothic ProN", sans-serif'; cx.fillStyle = ac; cx.fillText(sub, x0 + CW / 2, y0 + CH * 0.78, CW - 40); }
        }
      }, { w: CW * COLS, h: CH * ROWS });
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      const P = [], N = [], U = [];
      for (const sg of signs) {
        const hw = sg.wd / 2, hh = sg.wd / 8;
        const [nx, nz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[sg.face];
        const rx = nz, rz = -nx;   // right vector seen from the front
        const u0 = (sg.i % COLS) / COLS, u1 = u0 + 1 / COLS, v1 = 1 - Math.floor(sg.i / COLS) / ROWS, v0 = v1 - 1 / ROWS;
        const c0 = [sg.x - rx * hw, sg.y - hh, sg.z - rz * hw], c1 = [sg.x + rx * hw, sg.y - hh, sg.z + rz * hw], c2 = [sg.x + rx * hw, sg.y + hh, sg.z + rz * hw], c3 = [sg.x - rx * hw, sg.y + hh, sg.z - rz * hw];
        const push = (pt, u, vv) => { P.push(pt[0], pt[1], pt[2]); N.push(nx, 0, nz); U.push(u, vv); };
        push(c0, u0, v0); push(c1, u1, v0); push(c2, u1, v1); push(c0, u0, v0); push(c2, u1, v1); push(c3, u0, v1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0.1 }));
      mesh.receiveShadow = true; mesh.name = 'ok-signs'; w.objects.add(mesh);
    }
    // decals
    if (decals.length) {
      const P = [], U = [], C = [];
      for (const d of decals) {
        const u0 = (d.kind % 2) * 0.5, v1 = 1 - Math.floor(d.kind / 2) * 0.5, u1 = u0 + 0.5, v0 = v1 - 0.5;
        let c0, c1, c2, c3;
        if (d.g) {
          const cs = Math.cos(d.rot), sn = Math.sin(d.rot), hx = d.sx / 2, hz = d.sz / 2;
          const pt = (lx, lz) => [d.cx + lx * cs - lz * sn, d.y, d.cz + lx * sn + lz * cs];
          c0 = pt(-hx, hz); c1 = pt(hx, hz); c2 = pt(hx, -hz); c3 = pt(-hx, -hz);
        } else if (d.axis === 'x') { c0 = [d.a0, d.y0, d.fixed]; c1 = [d.a1, d.y0, d.fixed]; c2 = [d.a1, d.y1, d.fixed]; c3 = [d.a0, d.y1, d.fixed]; }
        else { c0 = [d.fixed, d.y0, d.a0]; c1 = [d.fixed, d.y0, d.a1]; c2 = [d.fixed, d.y1, d.a1]; c3 = [d.fixed, d.y1, d.a0]; }
        const push = (pt, u, vv) => { P.push(pt[0], pt[1], pt[2]); U.push(u, vv); C.push(1, 1, 1, d.alpha); };
        push(c0, u0, v0); push(c1, u1, v0); push(c2, u1, v1); push(c0, u0, v0); push(c2, u1, v1); push(c3, u0, v1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
      const mesh = new THREE.Mesh(geo, M.ogrime);
      mesh.name = 'ok-grime'; mesh.renderOrder = 1; w.objects.add(mesh);
    }
  };

  // ---- small props (boxes)
  /** Wooden pallet stack (n pallets) with optional wrapped load of height `load`. */
  K.pallet = (x, z, n = 1, load = 0, loadCol = '#8a8474', y = 0) => {
    for (let j = 0; j < n; j++) {
      w.B(x - 0.6, y + j * 0.15, z - 0.5, x + 0.6, y + j * 0.15 + 0.045, z + 0.5, 'wood', { collide: false });
      w.B(x - 0.58, y + j * 0.15 + 0.045, z - 0.46, x + 0.58, y + j * 0.15 + 0.13, z + 0.46, 'wood', { collide: false });
    }
    if (load) w.B(x - 0.55, y + n * 0.15, z - 0.45, x + 0.55, y + n * 0.15 + load, z + 0.45, 'paint', { color: loadCol, collide: false });
    w.B(x - 0.6, y, z - 0.5, x + 0.6, y + n * 0.15 + load, z + 0.5, 'wood', { visible: false });
  };
  /** Wooden crate with metal bands. */
  K.crate = (x, z, s = 1.1, y = 0, band = '#3d4436') => {
    w.B(x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2, 'wood');
    for (const by of [0.1, s - 0.18]) w.B(x - s / 2 - 0.012, y + by, z - s / 2 - 0.012, x + s / 2 + 0.012, y + by + 0.07, z + s / 2 + 0.012, 'paint', { color: band, collide: false });
  };
  /** Dumpster (1.9 × 1.3 m). along: 'x' | 'z'. */
  K.dumpster = (x, z, along = 'x', col = '#2f5a3a') => {
    const hx = along === 'x' ? 0.95 : 0.6, hz = along === 'x' ? 0.6 : 0.95;
    w.B(x - hx, 0.12, z - hz, x + hx, 1.25, z + hz, 'paint', { color: col });
    w.B(x - hx - 0.04, 1.25, z - hz - 0.04, x + hx + 0.04, 1.33, z + hz + 0.04, 'paint', { color: '#1c1e1f', collide: false });
    w.B(x - hx, 0, z - hz, x + hx, 0.12, z + hz, 'paint', { color: '#151617', collide: false });
  };
  /** Yellow/black bollard. */
  K.bollard = (x, z, h = 1.0) => {
    w.C(x, 0, z, 0.22, h, 0.22, 'paint', { color: '#c8a020' });
    w.C(x, h * 0.45, z, 0.235, 0.16, 0.235, 'paint', { color: '#151515', collide: false });
  };
  /** Jersey barrier (3 m). */
  K.jersey = (x, z, along = 'x', stripe = false) => {
    const P = (a0, y0, b0, a1, y1, b1, mat, o) => (along === 'x' ? w.B(x + a0, y0, z + b0, x + a1, y1, z + b1, mat, o) : w.B(x + b0, y0, z + a0, x + b1, y1, z + a1, mat, o));
    P(-1.5, 0, -0.33, 1.5, 0.3, 0.33, 'concrete'); P(-1.5, 0.3, -0.21, 1.5, 0.72, 0.21, 'concrete'); P(-1.5, 0.72, -0.12, 1.5, 1.07, 0.12, 'concrete');
    if (stripe) P(-1.2, 0.42, -0.216, 1.2, 0.56, 0.216, 'paint', { color: '#b8902a', collide: false });
  };
  /** Sandbag wall segment (4 courses, 1.12 m). */
  K.bags = (x0, z0, x1, z1, courses = 4) => {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), T = 0.46;
    for (let k = 0; k < courses; k++) {
      const y0 = k * 0.28, t = T - k * 0.045, e = (k % 2) * 0.1;
      if (alongX) w.B(Math.min(x0, x1) + e, y0, z0 - t, Math.max(x0, x1) - e, y0 + 0.28, z0 + t, 'sandbag', { uvs: 0.6 });
      else w.B(x0 - t, y0, Math.min(z0, z1) + e, x0 + t, y0 + 0.28, Math.max(z0, z1) - e, 'sandbag', { uvs: 0.6 });
    }
  };
  /** HESCO-style basket wall (1.06 m cells). */
  K.hesco = (x0, z0, x1, z1, tall = false) => {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), h = tall ? 2.12 : 1.37;
    const a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1), a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1), f = alongX ? z0 : x0;
    const n = Math.max(1, Math.round((a1 - a0) / 1.06)), L = a1 - a0, c = L / n;
    w.M.hesco ||= w.M.sandbag;   // cover.js installs the real basket material before the batches are flushed
    const mat = 'hesco';
    for (let i = 0; i < n; i++) {
      const a = a0 + i * c;
      const cell = (ya, yb) => {
        if (alongX) w.B(a + 0.012, ya, f - 0.518, a + c - 0.012, yb - 0.01, f + 0.518, mat, { surface: 'dirt', uvs: 1, collide: false });
        else w.B(f - 0.518, ya, a + 0.012, f + 0.518, yb - 0.01, a + c - 0.012, mat, { surface: 'dirt', uvs: 1, collide: false });
      };
      cell(0, Math.min(h, 1.37)); if (tall) cell(1.06, h);
    }
    if (alongX) w.B(a0, 0, f - 0.53, a0 + L, h, f + 0.53, mat, { visible: false, surface: 'dirt' });
    else w.B(f - 0.53, 0, a0, f + 0.53, h, a0 + L, mat, { visible: false, surface: 'dirt' });
  };
  /** Utility pole with cross-arm; returns the wire attachment points [[x,y,z]...]. */
  K.pole = (x, z, along = 'x', h = 8.5) => {
    const y = terrainH(x, z);
    K.cyl('ometal', x, y, z, x, y + h, z, 0.13, '#4a4238', 6);
    const ax = along === 'x' ? 0 : 1.1, az = along === 'x' ? 1.1 : 0;
    K.beam('ometal', x - ax, y + h - 0.6, z - az, x + ax, y + h - 0.6, z + az, 0.1, '#3c3830');
    K.beam('ometal', x - ax * 0.7, y + h - 1.3, z - az * 0.7, x + ax * 0.7, y + h - 1.3, z + az * 0.7, 0.08, '#3c3830');
    for (const s of [-1, 0, 1]) K.cyl('ometal', x + ax * s * 0.9, y + h - 0.55, z + az * s * 0.9, x + ax * s * 0.9, y + h - 0.35, z + az * s * 0.9, 0.05, '#8a8f8c', 6);
    K.mesh('ometal', 'cyl10', x + (along === 'x' ? 0 : 0.25), y + h - 2.1, z + (along === 'x' ? 0.25 : 0), 0.2, 0.7, 0.2, '#6a6e6c');
    w.B(x - 0.13, y, z - 0.13, x + 0.13, y + h, z + 0.13, 'wood', { visible: false });
    return [-1, 0, 1].map((s) => [x + ax * s * 0.9, y + h - 0.35, z + az * s * 0.9]);
  };
  /** Sagging cable between two points (4 straight pieces). */
  K.cable = (a, b, sag = 0.7, r = 0.02, col = '#141516') => {
    let px = a[0], py = a[1], pz = a[2];
    for (let i = 1; i <= 4; i++) {
      const t = i / 4, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t);
      K.beam('ometal', px, py, pz, x, y, z, r * 2, col);
      px = x; py = y; pz = z;
    }
  };
  /** Line of poles joined by three cables. pts: [[x,z],...] */
  K.powerline = (pts, along) => {
    let prev = null;
    pts.forEach(([x, z], i) => {
      const al = along || (i < pts.length - 1 ? (Math.abs(pts[i + 1][0] - x) > Math.abs(pts[i + 1][1] - z) ? 'x' : 'z') : (Math.abs(pts[i - 1][0] - x) > Math.abs(pts[i - 1][1] - z) ? 'x' : 'z'));
      const at = K.pole(x, z, al);
      if (prev) for (let k = 0; k < 3; k++) K.cable(prev[k], at[k], 0.9);
      prev = at;
    });
  };
  /** Flood-light mast (unlit prop) — h metres. */
  K.mast = (x, z, h = 9, yaw = 0) => {
    K.cyl('ometal', x, 0, z, x, h, z, 0.11, '#55595a', 6);
    K.rbox('ometal', x, h + 0.1, z, 1.6, 0.12, 0.12, yaw, '#3a3d3e');
    for (const s of [-0.55, 0.55]) K.rbox('ometal', x + Math.cos(yaw) * s, h + 0.32, z - Math.sin(yaw) * s, 0.5, 0.34, 0.2, yaw, '#2a2c2d');
    w.C(x, 0, z, 0.5, 0.35, 0.5, 'concrete');
    w.B(x - 0.11, 0.35, z - 0.11, x + 0.11, h, z + 0.11, 'metal', { visible: false });
  };

  // ---- vehicles (axis-aligned, q = quarter turns; local +z is the front)
  const VCOL = ['#5a6a5a', '#6a5a4a', '#3a4a5a', '#7a7a72', '#5a2a2a', '#2f3a2f', '#8a8a80', '#34506a', '#6a6a3a'];
  K.veh = (x, z, q, kind, o = {}) => {
    q &= 3;
    const R = w.rnd;
    const tr = (lx, lz) => { const c = [[lx, lz], [-lz, lx], [-lx, -lz], [lz, -lx]][q]; return [x + c[0], z + c[1]]; };
    const part = (lx0, y0, lz0, lx1, y1, lz1, mat, po) => { const [ax, az] = tr(lx0, lz0), [bx, bz] = tr(lx1, lz1); return w.B(ax, y0, az, bx, y1, bz, mat, po); };
    const wreck = !!o.wreck;
    const col = o.color || (wreck ? ['#5a3a2a', '#4a3226', '#3a3430'][Math.floor(R() * 3)] : VCOL[Math.floor(R() * VCOL.length)]);
    const body = wreck ? 'rust' : 'paint';
    const bo = wreck ? {} : { color: col };
    const glass = { color: wreck ? '#0e0f10' : '#1c2226', collide: false };
    const wheel = (lx, lz, r = 0.34, wd = 0.24) => {
      if (wreck && R() < 0.35) return;
      const [cx, cz] = tr(lx, lz);
      if (q % 2 === 0) K.cyl('ometal', cx - wd / 2, r, cz, cx + wd / 2, r, cz, r, '#141516', 10); else K.cyl('ometal', cx, r, cz - wd / 2, cx, r, cz + wd / 2, r, '#141516', 10);
      if (q % 2 === 0) K.cyl('ometal', cx - wd / 2 - 0.01, r, cz, cx + wd / 2 + 0.01, r, cz, r * 0.5, '#6a6c6a', 6); else K.cyl('ometal', cx, r, cz - wd / 2 - 0.01, cx, r, cz + wd / 2 + 0.01, r * 0.5, '#6a6c6a', 6);
    };
    const nc = { collide: false };
    if (kind === 'car') {
      part(-0.9, 0.32, -2.2, 0.9, 0.98, 2.2, body, bo);
      part(-0.84, 0.98, -1.25, 0.84, 1.46, 0.75, body, bo);
      part(-0.85, 1.04, 0.75, 0.85, 1.4, 0.78, 'paint', glass); part(-0.85, 1.04, -1.28, 0.85, 1.4, -1.25, 'paint', glass);
      part(-0.86, 1.06, -1.15, -0.84, 1.4, 0.65, 'paint', glass); part(0.84, 1.06, -1.15, 0.86, 1.4, 0.65, 'paint', glass);
      part(-0.92, 0.3, 2.2, 0.92, 0.55, 2.3, 'paint', { color: '#1c1d1e', collide: false }); part(-0.92, 0.3, -2.3, 0.92, 0.55, -2.2, 'paint', { color: '#1c1d1e', collide: false });
      for (const s of [-1, 1]) { part(s * 0.62 - 0.16, 0.66, 2.2, s * 0.62 + 0.16, 0.82, 2.22, 'paint', { color: wreck ? '#2a2a28' : '#d8d6c0', collide: false }); part(s * 0.62 - 0.16, 0.66, -2.22, s * 0.62 + 0.16, 0.82, -2.2, 'paint', { color: wreck ? '#2a2a28' : '#8a2a22', collide: false }); }
      for (const [wx, wz] of [[-0.86, -1.4], [0.86, -1.4], [-0.86, 1.4], [0.86, 1.4]]) wheel(wx, wz);
    } else if (kind === 'pickup') {
      part(-0.95, 0.4, -2.6, 0.95, 1.0, 2.6, body, bo);
      part(-0.9, 1.0, 0.1, 0.9, 1.7, 1.5, body, bo);
      part(-0.91, 1.12, 1.5, 0.91, 1.62, 1.53, 'paint', glass); part(-0.92, 1.14, 0.25, -0.9, 1.6, 1.4, 'paint', glass); part(0.9, 1.14, 0.25, 0.92, 1.6, 1.4, 'paint', glass);
      part(-0.95, 1.0, -2.6, -0.87, 1.4, 0.1, body, bo); part(0.87, 1.0, -2.6, 0.95, 1.4, 0.1, body, bo); part(-0.95, 1.0, -2.6, 0.95, 1.4, -2.52, body, bo);
      part(-0.97, 0.36, 2.6, 0.97, 0.62, 2.72, 'paint', { color: '#1c1d1e', collide: false });
      for (const [wx, wz] of [[-0.9, -1.6], [0.9, -1.6], [-0.9, 1.6], [0.9, 1.6]]) wheel(wx, wz, 0.4, 0.28);
    } else if (kind === 'van') {
      part(-1.0, 0.38, -2.6, 1.0, 2.25, 1.7, body, wreck ? {} : { color: o.color || '#c8c8c0' });
      part(-1.0, 0.38, 1.7, 1.0, 1.35, 2.6, body, wreck ? {} : { color: o.color || '#c8c8c0' });
      part(-0.96, 1.35, 1.7, 0.96, 2.1, 2.2, 'paint', { color: wreck ? '#0e0f10' : '#1c2226' });
      part(-1.02, 0.34, 2.6, 1.02, 0.62, 2.7, 'paint', { color: '#1c1d1e', collide: false });
      part(-1.01, 1.0, -2.0, -1.0, 1.2, 1.2, 'paint', { color: o.stripe || '#8a2a22', collide: false }); part(1.0, 1.0, -2.0, 1.01, 1.2, 1.2, 'paint', { color: o.stripe || '#8a2a22', collide: false });
      for (const [wx, wz] of [[-0.95, -1.7], [0.95, -1.7], [-0.95, 1.7], [0.95, 1.7]]) wheel(wx, wz, 0.38, 0.26);
    } else if (kind === 'truck') {          // military cargo truck with a tarp
      part(-1.2, 0.75, 1.6, 1.2, 2.9, 4.0, 'paint', { color: o.color || '#4a5a3a' });
      part(-1.21, 1.9, 4.0, 1.21, 2.7, 4.03, 'paint', glass); part(-1.22, 1.95, 2.2, -1.2, 2.7, 3.6, 'paint', glass); part(1.2, 1.95, 2.2, 1.22, 2.7, 3.6, 'paint', glass);
      part(-1.15, 0.75, 4.0, 1.15, 1.6, 4.5, 'paint', { color: o.color || '#4a5a3a' });
      part(-1.25, 1.05, -4.5, 1.25, 1.3, 1.5, 'rust');
      part(-1.25, 1.3, -4.5, 1.25, 3.3, 1.5, 'tarp');
      part(-0.5, 0.45, -4.3, 0.5, 1.05, 4.2, 'paint', { color: '#1a1b1c' });
      for (const wz of [-3.4, -2.1, 3.0]) for (const wx of [-1.08, 1.08]) wheel(wx, wz, 0.52, 0.34);
    } else if (kind === 'boxtruck') {
      part(-1.15, 0.7, 2.6, 1.15, 2.6, 4.4, 'paint', { color: col });
      part(-1.16, 1.7, 4.4, 1.16, 2.45, 4.43, 'paint', glass); part(-1.17, 1.75, 2.9, -1.15, 2.4, 4.1, 'paint', glass); part(1.15, 1.75, 2.9, 1.17, 2.4, 4.1, 'paint', glass);
      part(-1.25, 1.0, -4.4, 1.25, 3.5, 2.45, 'container', { color: o.box || '#c9c7bc', uvs: 0.4 });
      part(-0.5, 0.45, -4.2, 0.5, 1.0, 4.2, 'paint', { color: '#1a1b1c' });
      part(-1.2, 0.5, 4.4, 1.2, 0.8, 4.55, 'paint', { color: '#1c1d1e', collide: false });
      for (const wz of [-3.2, 3.4]) for (const wx of [-1.05, 1.05]) wheel(wx, wz, 0.48, 0.32);
    } else if (kind === 'trailer') {        // semi-trailer on its landing legs (crawl space underneath)
      part(-1.28, 1.25, -6.2, 1.28, 4.0, 6.2, 'container', { color: o.color || '#b9b7ae', uvs: 0.4 });
      part(-1.1, 1.05, -6.0, 1.1, 1.25, 6.0, 'paint', { color: '#1a1b1c', collide: false });
      for (const s of [-0.8, 0.8]) part(s - 0.08, 0, 3.6, s + 0.08, 1.25, 3.76, 'paint', { color: '#2a2c2d' });
      part(-1.2, 0.3, -5.6, 1.2, 1.25, -3.0, 'paint', { color: '#1a1b1c' });
      for (const wz of [-5.0, -3.7]) for (const wx of [-1.08, 1.08]) wheel(wx, wz, 0.5, 0.36);
      part(-1.28, 1.25, -6.26, 1.28, 4.0, -6.2, 'paint', { color: '#6a6c6a', collide: false });
    } else if (kind === 'tanker') {
      part(-1.15, 0.7, 3.2, 1.15, 2.6, 5.0, 'paint', { color: col });
      part(-1.16, 1.7, 5.0, 1.16, 2.45, 5.03, 'paint', glass);
      part(-0.5, 0.45, -4.6, 0.5, 1.0, 4.8, 'paint', { color: '#1a1b1c' });
      const [ax, az] = tr(0, -4.7), [bx, bz] = tr(0, 2.9);
      K.cyl('ometal', ax, 2.2, az, bx, 2.2, bz, 1.2, o.tank || '#b8b4a6', 20);
      part(-1.2, 1.0, -4.7, 1.2, 3.4, 2.9, 'metal', { visible: false });
      part(-0.25, 3.38, -3.5, 0.25, 3.5, 1.8, 'paint', { color: '#5a5c5a', collide: false });
      for (const wz of [-3.8, -2.6, 3.9]) for (const wx of [-1.05, 1.05]) wheel(wx, wz, 0.5, 0.34);
    } else if (kind === 'apc') {
      part(-1.4, 0.55, -3.3, 1.4, 1.5, 3.0, 'paint', { color: '#3e4a34' });
      part(-1.25, 1.5, -3.1, 1.25, 2.15, 2.2, 'paint', { color: '#3e4a34' });
      part(-1.3, 0.75, 3.0, 1.3, 1.3, 3.5, 'paint', { color: '#374230' });
      part(-0.75, 2.15, -0.9, 0.75, 2.7, 0.7, 'paint', { color: '#36402e' });
      const [ax, az] = tr(0, 0.7), [bx, bz] = tr(0, 3.1);
      K.cyl('ometal', ax, 2.45, az, bx, 2.45, bz, 0.07, '#1c1e1c', 6);
      part(-1.26, 1.75, 2.2, 1.26, 2.0, 2.23, 'paint', glass);
      for (const wz of [-2.4, -0.9, 0.6, 2.1]) for (const wx of [-1.3, 1.3]) wheel(wx, wz, 0.56, 0.36);
    } else if (kind === 'forklift') {
      part(-0.6, 0.25, -1.2, 0.6, 1.15, 0.9, 'paint', { color: '#d0a020' });
      part(-0.6, 0.25, -1.45, 0.6, 1.0, -1.2, 'paint', { color: '#2a2c2d' });
      for (const [sx, sz] of [[-0.52, -0.9], [0.52, -0.9], [-0.52, 0.5], [0.52, 0.5]]) part(sx - 0.04, 1.15, sz - 0.04, sx + 0.04, 2.15, sz + 0.04, 'paint', { color: '#222', collide: false });
      part(-0.6, 2.15, -1.0, 0.6, 2.22, 0.6, 'paint', { color: '#222', collide: false });
      part(-0.5, 0, 0.95, -0.38, 2.7, 1.07, 'paint', { color: '#333' }); part(0.38, 0, 0.95, 0.5, 2.7, 1.07, 'paint', { color: '#333' });
      part(-0.45, 0.08, 1.07, -0.3, 0.14, 2.1, 'paint', { color: '#444', collide: false }); part(0.3, 0.08, 1.07, 0.45, 0.14, 2.1, 'paint', { color: '#444', collide: false });
      for (const [wx, wz] of [[-0.55, -0.8], [0.55, -0.8], [-0.55, 0.5], [0.55, 0.5]]) wheel(wx, wz, 0.3, 0.22);
    } else if (kind === 'bus') {
      part(-1.25, 0.45, -5.5, 1.25, 3.0, 5.5, body, wreck ? {} : { color: col });
      part(-1.27, 1.55, -5.0, -1.25, 2.4, 4.6, 'paint', glass); part(1.25, 1.55, -5.0, 1.27, 2.4, 4.6, 'paint', glass);
      part(-1.15, 1.4, 5.5, 1.15, 2.5, 5.53, 'paint', glass);
      for (const wz of [-3.6, 3.6]) for (const wx of [-1.12, 1.12]) wheel(wx, wz, 0.5, 0.32);
    }
  };

  return K;
}
