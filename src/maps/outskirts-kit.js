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
import { weatherPlate } from './lettering.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture, haloTexture } from '../utils.js';
import { registerSurface } from '../surfaces.js';
import { weatherSurface } from '../surface-fx.js';
import { grassWanted } from '../grass-field.js';
import { terrainH } from '../terrain.js';
import { floorOf } from './interior.js';
import { Wires } from './wires.js';

const PI = Math.PI;
export const hexc = (h) => { if (Array.isArray(h)) return h; const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const D = (at, w = 1.4, h = 2.3) => ({ at, w, y0: 0, y1: h });
export const WIN = (at, w = 1.8, y0 = 1.0, y1 = 2.3) => ({ at, w, y0, y1 });

// ------------------------------------------------------------ materials (stored on world.M, shared across rebuilds)
// chain link: 56 mm mesh, 8 x 8 diamonds per 0.45 m tile (boxes with uvs 0.5)
export function chainMat() {
  const chain = canvasTexture(512, (c, W, H) => {
    c.clearRect(0, 0, W, H); const st = W / 8;
    for (const [lw, col] of [[6.5, 'rgb(62,66,64)'], [3.2, 'rgb(142,149,146)'], [1.2, 'rgb(186,192,188)']]) {
      c.strokeStyle = col; c.lineWidth = lw;
      for (let i = -W; i < W * 2; i += st) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); c.beginPath(); c.moveTo(i, H); c.lineTo(i + H, 0); c.stroke(); }
    }
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(112,66,38,${Math.random() * 0.45})`; c.beginPath(); c.arc(Math.random() * W, Math.random() * H, 4 + Math.random() * 16, 0, 7); c.fill(); }
    c.globalCompositeOperation = 'source-over';
  }, { repeat: 1 });
  chain.repeat.set(2 / 0.45, 2 / 0.45); chain.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: chain, transparent: true, alphaTest: 0.05, depthWrite: false, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 });   // blended, so distant mesh thins out instead of vanishing or flickering
}
function mats(w) {
  const M = w.M;
  if (M.ofence) return M;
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
    // 0: oil / damp stains — ragged noise islands with a darker core and stray drops (no soft round blob: that reads as a shadow)
    const n2 = (() => { const G = new Float32Array(4096).map(() => Math.random()), at = (x, y) => G[((y & 63) << 6) | (x & 63)]; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; })();
    const fb = (x, y) => n2(x, y) * 0.5 + n2(x * 2.1 + 9, y * 2.1) * 0.27 + n2(x * 4.3, y * 4.3 + 5) * 0.15 + n2(x * 9, y * 9) * 0.08, st = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const im = c.getImageData(0, 0, h, h), px = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) {
      const dx = x / h - 0.5, dy = y / h - 0.5, r = Math.hypot(dx, dy) * 2, f = fb(x / h * 5, y / h * 5) - r * 0.42, q = (y * h + x) * 4;
      px[q] = 20; px[q + 1] = 17; px[q + 2] = 13; px[q + 3] = 255 * Math.min(0.72, st(0.20, 0.30, f) * 0.20 + st(0.31, 0.37, f) * 0.26 + st(0.42, 0.56, f) * 0.22) * st(1, 0.86, r) * (0.75 + 0.5 * n2(x / h * 40, y / h * 40));
    }
    c.putImageData(im, 0, 0);
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, r = h * (0.2 + 0.26 * Math.random()); c.fillStyle = `rgba(18,15,12,${0.2 + Math.random() * 0.3})`; c.beginPath(); c.ellipse(h / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 0.6 + Math.random() ** 3 * 5, 0.6 + Math.random() ** 3 * 4, a, 0, 7); c.fill(); }
    // 1: drips running down from the top edge
    for (let i = 0; i < 44; i++) {
      const x = h + 6 + Math.random() * (h - 12), len = h * (0.25 + Math.random() * 0.7), wd = 2 + Math.random() * 9;
      const g = c.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, `rgba(26,20,14,${0.25 + Math.random() * 0.35})`); g.addColorStop(1, 'rgba(26,20,14,0)');
      c.fillStyle = g; c.fillRect(x, 0, wd, len);
    }
    // 2: tyre tracks (two worn bands along y: a rubbed film, in it the slanting lugs where they held; fading in and out)
    for (const bx of [h * 0.25, h * 0.75]) for (let y = 0; y < h; y += 2) { const e = Math.min(1, y / (h * 0.24), (h - y) / (h * 0.24)), wb = Math.sin(y * 0.02) * 1.5; for (let k = 0; k < 12; k++) {
      const f = Math.max(0, fb(bx / 30 + k * 0.5, y / 46) * 1.7 - 0.55) * e, u = Math.abs(k - 5.5) / 6, lug = ((y + (k < 6 ? k : 11 - k) * 3.1) % 11) < 6 ? 1 : 0.42;
      c.fillStyle = `rgba(18,16,14,${(0.26 * f * lug * (1 - u * u * 0.5)).toFixed(3)})`; c.fillRect(bx - 17 + k * 2.9 + wb, h + y, 3.0, 2.1);
    } }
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

  M.ofence = chainMat();
  M.ogravel = new THREE.MeshStandardMaterial({ vertexColors: true, map: gravel, roughness: 1 });
  registerSurface(M.ogravel, 'gravel', { uvm: 4 }); weatherSurface(M.ogravel, 'stone');
  M.ometal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.45 });
  M.omatte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  M.oroof = new THREE.MeshStandardMaterial({ vertexColors: true, map: M.container.map, roughness: 0.72, metalness: 0.3, side: THREE.DoubleSide });
  registerSurface(M.oroof, 'container', { tint: 1.0 }); weatherSurface(M.oroof, 'sheet');
  weatherSurface(M.ometal, 'paint'); weatherSurface(M.omatte, 'paint');
  M.ograss = new THREE.MeshStandardMaterial({ map: grass, alphaTest: 0.5, roughness: 1 });
  M.ogrime = new THREE.MeshBasicMaterial({ map: grime, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  M.oglass = new THREE.MeshStandardMaterial({ color: '#1c2428', roughness: 0.12, metalness: 0.85 });
  M.olampOff = new THREE.MeshStandardMaterial({ color: '#d8d6c8', emissive: new THREE.Color('#fff0d0'), emissiveIntensity: w.props.on ? 1.7 : 0.25, roughness: 0.4 }); (w.powerMats ||= []).push(M.olampOff); M.olampN = M.olampOff.clone(); (w.nightMats ||= []).push(M.olampN);   // street lamps and masts: on a light switch, dark by day
  M.obulb = new THREE.MeshStandardMaterial({ color: '#fff2d8', emissive: new THREE.Color('#ffdba2'), emissiveIntensity: 5, roughness: 0.3 }); w.powerMats.push(M.obulb);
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
    cyl6: new THREE.CylinderGeometry(1, 1, 1, 8).toNonIndexed(),
    cyl10: new THREE.CylinderGeometry(1, 1, 1, 18).toNonIndexed(),
    cyl20: new THREE.CylinderGeometry(1, 1, 1, 48).toNonIndexed(),
    cone8: new THREE.ConeGeometry(1, 1, 14).toNonIndexed(),
    cone20: new THREE.ConeGeometry(1, 1, 48).toNonIndexed(),
    dome: new THREE.SphereGeometry(1, 28, 8, 0, PI * 2, 0, PI / 2).toNonIndexed(),
    ico: new THREE.IcosahedronGeometry(1, 0),
    ball: new THREE.SphereGeometry(1, 20, 12).toNonIndexed(),
    wheel: mergeGeometries([new THREE.TorusGeometry(1, 0.085, 7, 26).rotateX(PI / 2), new THREE.BoxGeometry(1.95, 0.07, 0.11), new THREE.BoxGeometry(0.11, 0.07, 1.95), new THREE.CylinderGeometry(0.2, 0.2, 0.22, 10)]).toNonIndexed(),
    hume: mergeGeometries([[0.555, -1.3], [0.70, -1.3], [0.70, 0.95], [0.785, 1.0], [0.785, 1.3], [0.64, 1.3], [0.64, 1.16], [0.555, 1.14], [0.555, -1.3]].map((p, i, L) => (i ? new THREE.LatheGeometry([new THREE.Vector2(...L[i - 1]), new THREE.Vector2(...p)], 30) : null)).filter(Boolean)).toNonIndexed(),
  };
  K.GEO = GEO;
  /** Add `geo` transformed by matrix `m` to the merged mesh of material `mat` with vertex colour `col`. */
  const addGeo = (mat, geo, m, col) => {
    if (w._ghost) return;   // a Blender model stands in (World.look)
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
  K.cyl = (mat, ax, ay, az, bx, by, bz, r, col, seg = 6) => { if (r >= 0.05) w.note([ax, ay, az], [bx, by, bz], r); return between(seg >= 20 ? 'cyl20' : seg >= 10 ? 'cyl10' : 'cyl6', mat, ax, ay, az, bx, by, bz, r, r, col); };
  /** Square beam between two points. */
  K.beam = (mat, ax, ay, az, bx, by, bz, t, col, t2 = t) => { if (Math.min(t, t2) >= 0.07) w.note([ax, ay, az], [bx, by, bz], Math.min(t, t2) / 2); return between('box', mat, ax, ay, az, bx, by, bz, t, t2, col); };
  /** Raw quad (a,b,c,d counter-clockwise seen from the front), world-scale UVs. */
  K.quad = (mat, a, b, c, d, col, uvs = 0.4) => {
    if (w._ghost) return;
    const bn = bin(mat, a[0], a[2]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const cc = hexc(col || '#ffffff'), ul = Math.hypot(ux, uy, uz) || 1, wl = Math.hypot(wx, wy, wz) || 1;
    const uv = (p) => [((p[0] - a[0]) * ux + (p[1] - a[1]) * uy + (p[2] - a[2]) * uz) / ul * uvs, ((p[0] - a[0]) * wx + (p[1] - a[1]) * wy + (p[2] - a[2]) * wz) / wl * uvs];
    for (const p of [a, b, c, a, c, d]) { bn.p.push(p[0], p[1], p[2]); bn.n.push(nx, ny, nz); const t = uv(p); bn.u.push(t[0], t[1]); bn.c.push(cc[0], cc[1], cc[2]); }
  };
  K.tri = (mat, a, b, c, col) => {
    if (w._ghost) return;
    const bn = bin(mat, a[0], a[2]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const cc = hexc(col || '#ffffff');
    for (const p of [a, b, c]) { bn.p.push(p[0], p[1], p[2]); bn.n.push(nx, ny, nz); bn.u.push((p[0] + p[2]) * 0.4, p[1] * 0.4); bn.c.push(cc[0], cc[1], cc[2]); }
  };

  /**
   * Gable roof cap over the rectangle (sits on a flat shell roof at height y). ridge: 'x' | 'z'.
   * Sloped sheets + gable triangles are visual; the body of the roof is stepped boxes (World.slope).
   */
  K.gable = (x0, z0, x1, z1, y, rise, ridge = 'x', col = '#8b8f8a', wallCol = col, over = 0.6, RM = 'oroof') => {
    const ax0 = x0 - over, ax1 = x1 + over, az0 = z0 - over, az1 = z1 + over;
    if (ridge === 'x') {
      const zc = (z0 + z1) / 2, yr = y + rise, e = y - over * rise / ((z1 - z0) / 2);
      K.quad(RM, [ax0, e, az0], [ax0, yr, zc], [ax1, yr, zc], [ax1, e, az0], col);
      K.quad(RM, [ax1, e, az1], [ax1, yr, zc], [ax0, yr, zc], [ax0, e, az1], col);
      K.tri(RM, [x0, y, z0], [x0, y, z1], [x0, yr, zc], wallCol); K.tri(RM, [x1, y, z1], [x1, y, z0], [x1, yr, zc], wallCol);
      K.beam('ometal', ax0, yr + 0.03, zc, ax1, yr + 0.03, zc, 0.3, '#5c605c', 0.08);
      w.slope(x0, z0, x1, z1, y, rise, 'x', 'metal');
    } else {
      const xc = (x0 + x1) / 2, yr = y + rise, e = y - over * rise / ((x1 - x0) / 2);
      K.quad(RM, [ax0, e, az1], [xc, yr, az1], [xc, yr, az0], [ax0, e, az0], col);
      K.quad(RM, [ax1, e, az0], [xc, yr, az0], [xc, yr, az1], [ax1, e, az1], col);
      K.tri(RM, [x1, y, z0], [x0, y, z0], [xc, yr, z0], wallCol); K.tri(RM, [x0, y, z1], [x1, y, z1], [xc, yr, z1], wallCol);
      K.beam('ometal', xc, yr + 0.03, az0, xc, yr + 0.03, az1, 0.3, '#5c605c', 0.08);
      w.slope(x0, z0, x1, z1, y, rise, 'z', 'metal');
    }
  };

  // ---- instanced props
  const inst = { drum: [], tyre: [], bush: [], rock: [], grass: [] };
  K.inst = inst;
  /** Oil drum (0.9 m) with collision. */
  K.drum = (x, z, col = '#2a4a6a', y = null, lying = 0) => {
    const gy = y ?? terrainH(x, z);
    const lie = lying === 1 ? { rz: Math.PI / 2, pre: [0, -0.445, 0] } : lying ? { rx: Math.PI / 2, pre: [0, -0.445, 0] } : {};
    w.look('drum', () => { if (!w._ghost) inst.drum.push([x, gy, z, col, lying]); }, (place) => place('drum', x, gy + (lying ? 0.29 : 0), z, lying ? 0 : w.hash(x, z) * 6.283, { tint: col, ...lie }));
    if (lying) { const hx = lying === 1 ? 0.45 : 0.3, hz = lying === 1 ? 0.3 : 0.45; w.B(x - hx, gy, z - hz, x + hx, gy + 0.6, z + hz, 'metal', { visible: false }); }
    else w.B(x - 0.27, gy, z - 0.27, x + 0.27, gy + 0.9, z + 0.27, 'metal', { visible: false });
  };
  /** Stack of n tyres. */
  K.tyres = (x, z, n = 3, y = 0) => {
    w.look('tyre', () => { if (!w._ghost) for (let i = 0; i < n; i++) inst.tyre.push([x + (i % 2) * 0.04, y + i * 0.24, z]); },
      (place) => { for (let i = 0; i < n; i++) place('tyre', x + (w.hash(x, i) - 0.5) * 0.09, y + i * 0.205, z + (w.hash(i, z) - 0.5) * 0.09, w.hash(x, z, i) * 6.283); });
    w.B(x - 0.36, y, z - 0.36, x + 0.36, y + n * 0.24, z + 0.36, 'wood', { visible: false, surface: 'dirt' });
  };
  K.bush = (x, z, s = 1, col = null) => inst.bush.push([x, terrainH(x, z), z, s, col]);
  K.rock = (x, z, s, R, collide = true) => {
    const y = terrainH(x, z);
    const sx = s * (0.8 + R() * 0.6), sy = s * (0.5 + R() * 0.5), sz = s * (0.8 + R() * 0.6);
    const ry = R() * 6, rk = 'rock_' + 'abc'[Math.floor(w.hash(x, z) * 3)];
    w.look(rk, () => { if (!w._ghost) inst.rock.push([x, y + sy * 0.35, z, sx, sy, sz, ry]); }, (place) => place(rk, x, y - sy * 0.22, z, ry, { s: [sx, sy * 1.1, sz] }));
    if (collide) { const hx = Math.min(sx, sz) * 0.72; const n0 = w.phys.boxes.length; w.B(x - hx, y - 0.6, z - hx, x + hx, y + sy * 1.15, z + hx, 'concrete', { visible: false }); if (w.props.has(rk)) w.hull(rk, x, z, w.phys.boxes.slice(n0)); }
  };
  K.grass = (x, z, s = 1) => inst.grass.push([x, terrainH(x, z), z, s]);

  // ---- box helpers
  /** Shell like World.shell but with tinted walls. opts: { t, mat, color, uvs, ops, roof, floor, roofMat, roofColor, floorMat, roofT, lamps } */
  K.shell = (x0, z0, x1, z1, y0, h, { t = 0.3, mat = 'concrete', color, uvs, ops = {}, roof = true, floor = true, roofMat, roofColor, floorMat = mat === 'brick' ? 'floor' : 'slab', roofT = 0.3, lamps = true, over = 0.3, style = null, sheet = false, holes = null } = {}) => {
    const o = {}; if (color) o.color = color; if (uvs) o.uvs = uvs;
    w.wall('x', z0, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops.n || [], o);
    w.wall('x', z1, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops.s || [], o);
    w.wall('z', x0, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops.w || [], o);
    w.wall('z', x1, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops.e || [], o);
    const fl = style && floorOf(w, style); if (floor) w.B(x0, y0 - 0.02, z0, x1, y0 + 0.04, z1, fl ? fl[0] : floorMat, { collide: y0 > 0.1, ...(fl ? fl[1] : {}) });
    const ro = roofColor ? { color: roofColor } : (roofMat ? {} : o), cut = holes && w.props.on;
    if (roof) w.B(x0 - over, y0 + h, z0 - over, x1 + over, y0 + h + roofT, z1 + over, roofMat || mat, cut ? { ...ro, visible: false } : ro);
    if (roof && cut) {                                                   // the slab as drawn: open under its skylights (K.skylight); the collider above stays whole
      const Z = [z0 - over, ...[...new Set(holes.flatMap((q) => [q[1], q[3]]))].sort((a, b) => a - b), z1 + over], e = 0.002;
      for (let i = 1; i < Z.length; i++) { let x = x0 - over; for (const q of [...holes.filter((q) => q[1] < Z[i] - 0.01 && q[3] > Z[i - 1] + 0.01).sort((a, b) => a[0] - b[0]), [x1 + over]]) { w.B(x, y0 + h, Z[i - 1] - (i > 1 ? e : 0), q[0], y0 + h + roofT, Z[i] + (i < Z.length - 1 ? e : 0), roofMat || mat, { ...ro, collide: false }); x = q[2]; } }
    }
    if (roof && lamps) (w.rooms ||= []).push({ x0, z0, x1, z1, y0, h, over, roofT, style, ...(sheet ? { sheet: [[x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05]] } : {}) });
  };
  /** Skylight over a hole of K.shell: kerb, bars and glazing. The sky's own colour shows from inside, and the light volume (src/light-volume.js) lets the light in. */
  K.skylight = (x0, z0, x1, z1, y, h, col) => {
    if (!w.props.on) return false;
    const t = 0.15, c = { color: col, collide: false }, b = { color: '#4a5254', collide: false }, yb = y - 0.31;
    w.B(x0, y, z0, x1, y + h, z1, 'paint', { color: col, visible: false });
    w.B(x0, yb, z0, x1, y + h, z0 + t, 'paint', c); w.B(x0, yb, z1 - t, x1, y + h, z1, 'paint', c); w.B(x0, yb, z0 + t, x0 + t, y + h, z1 - t, 'paint', c); w.B(x1 - t, yb, z0 + t, x1, y + h, z1 - t, 'paint', c);
    for (let i = 1; i < 5; i++) { const x = x0 + (x1 - x0) * i / 5; w.B(x - 0.022, y + h - 0.05, z0 + t, x + 0.022, y + h + 0.045, z1 - t, 'paint', b); } w.B(x0 + t, y + h - 0.045, (z0 + z1) / 2 - 0.018, x1 - t, y + h + 0.04, (z0 + z1) / 2 + 0.018, 'paint', b);
    sky.push([x0 + t, z0 + t, x1 - t, z1 - t, y + h]); return true;
  };
  const sky = [];
  /** Concrete pipe, 2.6 m, with a wall thickness and a socket. false = keep the old cylinders. */
  K.hume = (x, y, z, along, i = 0) => {
    if (!w.props.on) return false;
    const f = w.hash(x, z, i) < 0.5 ? 1 : -1, c = ['#c6c2b4', '#b6b4a9', '#cdc7b6', '#a9a79c'][Math.floor(w.hash(z, x, i) * 4)], X = along === 'x';
    K.mesh('concrete', 'hume', x, y, z, 1, 1, 1, c, X ? w.hash(x, i) * 6 : f * PI / 2, 0, X ? f * PI / 2 : 0);
    if (y < 1) for (const s of [-0.95, 0.75]) for (const e of [-1, 1]) K.rbox('omatte', x + (X ? s : e * 0.40), 0.055, z + (X ? e * 0.40 : s), X ? 0.12 : 0.22, 0.11, X ? 0.22 : 0.12, 0, '#6b5b45', X ? e * -0.3 : 0, X ? 0 : e * 0.3);   // wedges
    return true;
  };
  /** Its colliders: a round flies through the bore. */
  K.humeRing = (x, y, z, along) => { for (const [a, b, c, d] of [[-0.42, 0.54, 0.42, 0.7], [-0.42, -0.7, 0.42, -0.54], [-0.7, -0.42, -0.54, 0.42], [0.54, -0.42, 0.7, 0.42], [-0.6, 0.36, -0.36, 0.6], [0.36, 0.36, 0.6, 0.6], [-0.6, -0.6, -0.36, -0.36], [0.36, -0.6, 0.6, -0.36]]) { if (along === 'x') w.B(x - 1.3, y + b, z + a, x + 1.3, y + d, z + c, 'concrete', { visible: false, noNav: true }); else w.B(x + a, y + b, z - 1.3, x + c, y + d, z + 1.3, 'concrete', { visible: false, noNav: true }); } };
  /** What makes a pipe a pipe: bolted flanges every few metres, weld seams between them, saddles on the ground (looks only). */
  K.pipeFit = (ax, az, bx, bz, y, r, col, saddle = 1) => {
    if (!w.props.on) return;
    const X = az === bz, L = X ? bx - ax : bz - az, n = Math.max(1, Math.round(Math.abs(L) / 3)), at = (d) => (X ? [ax + d, az] : [ax, az + d]), dk = '#4c4f4c';
    const ring = (d, rr, th, c) => { const [x, z] = at(d), q = th / 2; K.cyl('ometal', X ? x - q : x, y, X ? z : z - q, X ? x + q : x, y, X ? z : z + q, rr, c, 10); };
    for (let i = 0; i <= n; i++) {
      const d = Math.sign(L) * Math.min(Math.abs(L) - 0.06, Math.max(0.06, Math.abs(L) * i / n)); ring(d - 0.032, r * 1.55, 0.045, col); ring(d + 0.032, r * 1.55, 0.045, col);
      for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * PI * 2, [x, z] = at(d), u = Math.cos(a) * r * 1.30, v1 = Math.sin(a) * r * 1.30; K.mesh('ometal', 'box', X ? x : x + u, y + v1, X ? z + u : z, X ? 0.17 : 0.026, 0.026, X ? 0.026 : 0.17, dk); }
      if (i < n) { const m = L * (i + 0.5) / n; ring(m, r * 1.03, 0.028, dk); if (saddle) { const [x, z] = at(m + 0.35), hh = y - r + 0.05; K.mesh('concrete', 'box', x, hh / 2, z, X ? 0.26 : r * 3.2, hh, X ? r * 3.2 : 0.26, '#a8a598'); ring(m + 0.35, r * 1.05, 0.06, dk); } }
    }
  };
  K.elbow = (x, y, z, r, col) => { if (!w.props.on) return; K.mesh('ometal', 'ball', x, y, z, r * 1.04, r * 1.04, r * 1.04, col); for (const [dy, dz] of [[-0.22, 0], [0, -0.22]]) K.cyl('ometal', x, y + dy - (dy ? 0.03 : 0), z + dz - (dz ? 0.03 : 0), x, y + dy + (dy ? 0.03 : 0), z + dz + (dz ? 0.03 : 0), r * 1.5, col, 10); };
  /** Gate valve on a pipe along 'x' / 'z' (centre line at y). */
  K.valve = (x, y, z, axis, r, body = '#4f5f55', wheel = '#8f2d24') => {
    if (!w.props.on) return false;
    const X = axis === 'x', seg = (o, th, rr, c) => K.cyl('ometal', X ? x + o - th / 2 : x, y, X ? z : z + o - th / 2, X ? x + o + th / 2 : x, y, X ? z : z + o + th / 2, rr, c, 10), H = y + r * 1.2;
    seg(0, 0.34, r * 1.3, body); K.mesh('ometal', 'ball', x, y, z, r * 1.45, r * 1.5, r * 1.45, body); seg(-0.2, 0.05, r * 1.65, body); seg(0.2, 0.05, r * 1.65, body);
    K.cyl('ometal', x, H, z, x, H + 0.16, z, r * 0.85, body, 10); K.cyl('ometal', x, H + 0.16, z, x, H + 0.20, z, r * 1.2, body, 10);
    for (const s of [-1, 1]) K.beam('ometal', x + (X ? 0 : s * r * 0.8), H + 0.2, z + (X ? s * r * 0.8 : 0), x + (X ? 0 : s * 0.05), H + 0.46, z + (X ? s * 0.05 : 0), 0.03, body);
    K.cyl('ometal', x, H + 0.2, z, x, H + 0.62, z, 0.018, '#8b8d88', 6); K.mesh('ometal', 'wheel', x, H + 0.49, z, 0.21, 0.21, 0.21, wheel); return true;
  };
  /** The water pump of the pump house, pump barrel at (x, z), delivery pipe to the wall at zw: base, motor, flanges, valve, gauge. */
  K.pumpSet = (x, z, zw) => {
    if (!w.props.on) return;
    const g = '#46604f', m = '#5a6a63'; K.mesh('concrete', 'box', x, 0.09, z, 1.12, 0.10, 1.12, '#a5a294');
    K.cyl('ometal', x, 0.14, z, x, 0.20, z, 0.52, '#3d4a43', 20); K.cyl('ometal', x, 1.06, z, x, 1.13, z, 0.50, g, 20); for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; K.mesh('ometal', 'box', x + Math.cos(a) * 0.46, 1.15, z + Math.sin(a) * 0.46, 0.035, 0.05, 0.035, '#3a3d3a'); }
    K.cyl('ometal', x, 1.13, z, x, 1.24, z, 0.30, g, 10); K.cyl('ometal', x, 1.24, z, x, 1.66, z, 0.215, m, 10); for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2; K.mesh('ometal', 'box', x + Math.cos(a) * 0.225, 1.45, z + Math.sin(a) * 0.225, 0.05, 0.34, 0.012, m, 0, -a, 0); } K.cyl('ometal', x, 1.66, z, x, 1.74, z, 0.235, m, 10); K.mesh('ometal', 'box', x + 0.24, 1.44, z, 0.12, 0.16, 0.16, m);
    K.pipeFit(x, zw, x, z - 0.46, 0.9, 0.12, '#7a5a40', 0); K.valve(x, 0.9, (z + zw) / 2 - 0.15, 'z', 0.12); K.cyl('ometal', x, 1.0, z - 0.95, x, 1.18, z - 0.95, 0.014, '#8b8d88', 6); K.cyl('ometal', x - 0.02, 1.24, z - 0.95, x + 0.025, 1.24, z - 0.95, 0.07, '#d9d6c8', 10); K.cyl('ometal', x - 0.026, 1.24, z - 0.95, x + 0.02, 1.24, z - 0.95, 0.078, '#3a3d3a', 10);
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
        w.B(s0, 0, fixed - 0.03, s1, H, fixed + 0.03, 'ofence', { noBullet: true, uvs: 0.5, surface: 'metal', visible: false }); K.quad('ofence', [s0, 0, fixed], [s1, 0, fixed], [s1, H, fixed], [s0, H, fixed], '#ffffff', 0.5);
        w.B(s0, H - 0.05, fixed - 0.04, s1, H + 0.03, fixed + 0.04, 'paint', { collide: false, color: '#6a6e6c' });
        if (wire) for (const y of [H + 0.2, H + 0.36]) w.B(s0, y, fixed - 0.015, s1, y + 0.025, fixed + 0.015, 'rust', { collide: false });
      } else {
        w.B(fixed - 0.03, 0, s0, fixed + 0.03, H, s1, 'ofence', { noBullet: true, uvs: 0.5, surface: 'metal', visible: false }); K.quad('ofence', [fixed, 0, s1], [fixed, 0, s0], [fixed, H, s0], [fixed, H, s1], '#ffffff', 0.5);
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
  /** What carries a flat roof slab (looks only, nothing below head height): kind 'steel' = I-beams + purlins, 'soffit' = panel joints, 'wood' = poles. y = underside. */
  K.canopy = (x0, z0, x1, z1, y, kind = 'steel', col = '#8b928e') => {
    if (!w.props.on) return;
    const lx = x1 - x0 >= z1 - z0, a0 = lx ? x0 : z0, a1 = lx ? x1 : z1, b0 = lx ? z0 : x0, b1 = lx ? z1 : x1, nc = { color: col, collide: false };
    const seg = (a, b, c, d, ya, yb, mat = 'paint') => (lx ? w.B(a, ya, c, b, yb, d, mat, nc) : w.B(c, ya, a, d, yb, b, mat, nc));   // a-b along, c-d across
    if (kind === 'soffit') {
      for (let a = a0 + 1.2; a < a1 - 0.3; a += 1.2) seg(a - 0.006, a + 0.006, b0 + 0.1, b1 - 0.1, y - 0.004, y + 0.01);
      for (const t of [0.25, 0.5, 0.75]) { const b = b0 + (b1 - b0) * t; seg(a0 + 0.1, a1 - 0.1, b - 0.006, b + 0.006, y - 0.004, y + 0.01); }
      return;
    }
    const wood = kind === 'wood', mat = wood ? 'wood' : 'paint', H = wood ? 0.11 : 0.22;
    if (wood) delete nc.color; else w.B(x0 + 0.02, y - 0.012, z0 + 0.02, x1 - 0.02, y + 0.004, z1 - 0.02, 'paint', { color: '#9ba09b', collide: false, uvs: 0.33 });   // painted roof sheets
    for (const t of [0.1, 0.9]) { const b = b0 + (b1 - b0) * t; if (wood) seg(a0 + 0.05, a1 - 0.05, b - 0.04, b + 0.04, y - H, y, mat); else { seg(a0 + 0.05, a1 - 0.05, b - 0.012, b + 0.012, y - H, y); for (const e of [0, H - 0.018]) seg(a0 + 0.05, a1 - 0.05, b - 0.055, b + 0.055, y - H + e, y - H + e + 0.018); } }
    const n = Math.max(2, Math.round((a1 - a0) / 1.25));
    for (let i = 0; i <= n; i++) { const a = a0 + 0.08 + (a1 - a0 - 0.16) * i / n; seg(a - 0.025, a + 0.025, b0 + 0.04, b1 - 0.04, y - 0.10, y, mat); }
    if (!wood) for (const b of [b0, b1]) seg(a0 - 0.02, a1 + 0.02, b - 0.05, b + 0.05, y - 0.07, y + 0.05);   // gutters
  };
  /** Pallet racking (looks only, colliders come from the caller): braced uprights, box beams, plank decks. levels = tops of the decks. */
  K.rackLook = (x0, z0, x1, z1, levels, H, col, bay = 2.7) => {
    const n = Math.max(1, Math.round((x1 - x0) / bay)), st = (x1 - x0 - 0.09) / n, u = { color: col, collide: false }, or = { color: '#a35c2c', collide: false }, sg = { color: '#6f7472', collide: false };
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * st, xm = x + 0.045;
      for (const z of [z0 + 0.04, z1 - 0.04]) { w.B(x, 0.04, z - 0.04, x + 0.09, H, z + 0.04, 'paint', u); w.B(x - 0.035, 0.04, z - 0.075, x + 0.125, 0.056, z + 0.075, 'paint', sg); }
      for (let y = 0.25, k = 0; y < H - 0.5; y += 0.95, k++) { w.B(xm - 0.015, y, z0 + 0.08, xm + 0.015, y + 0.03, z1 - 0.08, 'paint', u); if (y + 0.98 < H) K.beam('ometal', xm, y + 0.03, k % 2 ? z0 + 0.08 : z1 - 0.08, xm, y + 0.95, k % 2 ? z1 - 0.08 : z0 + 0.08, 0.028, col); }
    }
    for (const y of levels) {
      for (const z of [z0, z1 - 0.045]) { w.B(x0, y - 0.11, z, x1, y + 0.012, z + 0.045, 'paint', or); for (let i = 0; i < n; i++) { const a = x0 + (i + 0.5) * st, f = z < (z0 + z1) / 2 ? z - 0.002 : z + 0.045; w.B(a - 0.08, y - 0.075, f, a + 0.08, y - 0.025, f + 0.002, 'paint', { color: '#c9c5b4', collide: false }); } }
      for (let i = 0; i < 4; i++) { const d = (z1 - z0 - 0.09) / 4; w.B(x0 + 0.03, y - 0.03, z0 + 0.05 + i * d, x1 - 0.03, y, z0 + 0.045 + (i + 1) * d - 0.02, 'wood', { collide: false }); }
    }
  };
  /** Goods on a rack deck (looks only): a pallet with its load, or loose things. k = 0…1 chooses. */
  K.rackLoad = (k, x, y, z, wd, h, d = 0.9) => {
    const L = ['load_boxes', 'load_wrap', 'shipcrate', 'load_mix', 'load_sacks', 'load_wrap_b', 'load_mix', 'load_wrap'], n = L[Math.floor(k * L.length)]; if (!w.props.has(n)) return;
    w.fit('pallet', 0, x, y, z, Math.max(1.05, wd), 0.13, d + 0.08, 'wood', { collide: false }); w.fit(n, w.hash(x, z, y) < 0.5 ? 0 : 2, x, y + 0.13, z, wd, h, d, 'wood', { collide: false });
  };
  K.rackSmall = (x, y, z) => {
    const k = w.hash(x, z, y * 3), j = (i) => (w.hash(x + i, z, y) - 0.5) * 0.2, A = (n, a, b, h, r, o) => { if (w.props.has(n)) w.props.add(n, x + a, y + h, z + b, r, o); };
    if (k < 0.16) { A('tyre', -0.3, 0, 0, 1); A('tyre', -0.29, 0.02, 0.2, 2); A('tyre', 0.36, 0.05, 0, 0.4); }
    else if (k < 0.34) { A('tote', -0.36, j(1), 0, 0.05); A('tote', 0.12, j(2), 0, -0.04); A('tote', -0.12, j(3), 0.41, 0.12); }
    else if (k < 0.54) { A('carton', -0.38, j(1), 0, j(4)); A('carton', 0.06, j(2), 0, 1.5 + j(5)); A('carton', -0.2, j(3), 0.33, 0.3); A('carton', 0.5, 0.1, 0, 0.2); }
    else if (k < 0.68) { A('waterpack', -0.3, 0.2, 0, 0.05); A('waterpack', -0.32, -0.08, 0, 0); A('waterpack', 0.38, 0.1, 0, -0.1); A('waterpack', -0.3, 0.05, 0.32, 0.1); }
    else if (k < 0.80) { A('blankets', -0.35, 0.05, 0, 0); A('blankets', 0.26, 0, 0, 0.1); A('blankets', -0.34, 0.03, 0.42, 0.05); }
    else if (k < 0.90) A('boxes_open', -0.1, -0.15, 0, 0.2);
  };
  /** Overhead travelling crane (looks only): runways along z at xa / xb on brackets of the columns (cx = [xa side, xb side], cz = their z), girder top at yt, bridge at zc, hoist at xh. */
  K.crane = (xa, xb, z0, z1, yt, zc, xh, cx, cz) => {
    if (!w.props.has('crane_beam')) return;
    const yR = yt - 0.60, g = { color: '#8d6a2c', collide: false }, dk = '#4f3a30';
    for (const [x, c] of [[xa, cx[0]], [xb, cx[1]]]) {
      w.B(x - 0.13, yR - 0.44, z0, x + 0.13, yR - 0.42, z1, 'paint', g); w.B(x - 0.01, yR - 0.42, z0, x + 0.01, yR - 0.07, z1, 'paint', g); w.B(x - 0.13, yR - 0.07, z0, x + 0.13, yR - 0.05, z1, 'paint', g); w.B(x - 0.03, yR - 0.05, z0, x + 0.03, yR, z1, 'paint', { color: '#6a6d6a', collide: false });
      for (let z = z0 + 0.6; z < z1; z += 1.5) w.B(x - 0.12, yR - 0.42, z - 0.006, x + 0.12, yR - 0.07, z + 0.006, 'paint', g);
      for (const z of cz) { w.B(Math.min(x, c) - 0.1, yR - 0.58, z - 0.10, Math.max(x, c) + 0.1, yR - 0.44, z + 0.10, 'paint', { color: dk, collide: false }); K.beam('ometal', c, yR - 1.25, z, x, yR - 0.55, z, 0.09, dk); }
      for (const z of [z0 + 0.1, z1 - 0.1]) w.B(x - 0.1, yR, z - 0.08, x + 0.1, yR + 0.32, z + 0.08, 'paint', { color: '#a35c2c', collide: false });
    }
    w.props.add('crane_beam', (xa + xb) / 2, yt, zc, 0, { s: [(xb - xa) / 10, 1, 1] }); w.props.add('crane_end', xa, yt, zc, 0); w.props.add('crane_end', xb, yt, zc, PI); w.props.add('crane_hoist', xh, yt, zc, 0);
  };
  /** Light steel trusses under the roof of a shed (looks only): spans the short side, one every `step` metres. h = underside of the roof. */
  K.trusses = (x0, z0, x1, z1, h, step = 5.6, col = '#5a4038') => {
    if (!w.props.on) return;
    const n = Math.max(2, Math.round((x1 - x0) / step)), nc = { color: col, collide: false }, D = 0.62;
    for (let i = 0; i <= n; i++) {
      const x = Math.min(x1 - 0.22, Math.max(x0 + 0.22, x0 + (x1 - x0) * i / n)); for (const y of [h - 0.09, h - D]) w.B(x - 0.055, y, z0 + 0.13, x + 0.055, y + 0.09, z1 - 0.13, 'paint', nc);
      const m = Math.max(2, Math.round((z1 - z0) / 2.4)) * 2, L = (z1 - z0 - 0.3) / m; for (let k = 0; k < m; k++) K.beam('ometal', x, k % 2 ? h - 0.06 : h - D + 0.05, z0 + 0.15 + k * L, x, k % 2 ? h - D + 0.05 : h - 0.06, z0 + 0.15 + (k + 1) * L, 0.05, col);
      for (const z of [z0 + 0.16, z1 - 0.16]) w.B(x - 0.09, 0, z - 0.05, x + 0.09, h, z + 0.05, 'paint', nc);                                                 // posts against the walls
    }
    for (let z = z0 + 1.2; z < z1 - 0.6; z += 1.7) w.B(x0 + 0.13, h - 0.10, z - 0.03, x1 - 0.13, h - 0.005, z + 0.03, 'paint', nc);                            // purlins
  };
  /** Base plate and knee braces of a steel post (all below 0.03 m or above 2.3 m). h = height of the slab it carries; dirs = 'nsew' sides with a brace. */
  K.foot = (x, z, h, dirs = '', col = '#565d5b', y = 0) => {
    if (!w.props.on) return;
    w.B(x - 0.2, y, z - 0.2, x + 0.2, y + 0.022, z + 0.2, 'paint', { color: col, collide: false });
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.cyl('ometal', x + sx * 0.155, y + 0.02, z + sz * 0.155, x + sx * 0.155, y + 0.055, z + sz * 0.155, 0.016, '#6a6e6b', 6);
    for (const d of dirs) { const [dx, dz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[d]; K.beam('ometal', x, h - 0.62, z, x + dx * 0.6, h - 0.05, z + dz * 0.6, 0.055, col); }
  };
  /** Steel grating deck (catwalk / landing). rails: string of sides 'nsew' that get a full railing. */
  K.deck = (x0, z0, x1, z1, y, rails = '', col = '#565d5b', railCol) => {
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
    const col = o.col || '#565d5b', railCol = o.railCol || '#b8962a', rails = o.rails ?? 'nsew';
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
    if (!signIx.has(key)) { if (signIx.size >= (w.props.on ? 64 : 32)) return; signIx.set(key, signIx.size); }
    signs.push({ i: signIx.get(key), x, y, z, face, wd });
  };
  // ---- grime decals
  const decals = [];
  /** Ground decal. kind: 0 blotch, 1 drips, 2 tyre tracks, 3 cracks. */
  K.stain = (kind, cx, cz, sx, sz, rot = 0, y = 0.045, alpha = 1) => {
    if (w._ghost) return;
    if (kind === 3 && w.traces?.on) { const h = w.hash(cx, cz); return w.traces.floor('crack_' + 'abcd'[Math.floor(h * 4)], cx, cz, sx, sz * 0.5, rot, { y: y - 0.01, a: Math.min(1, alpha * 1.1), flip: h * 8 % 1 < 0.5 }); }   // photo cracks (traces.js)
    decals.push({ kind, g: 1, cx, cz, sx, sz, rot, y, alpha });
  };
  /** Wall streak (drips from y1 down to y0) on a wall face. axis 'x': wall runs along x at z=fixed; out = ±1 side. */
  K.streak = (axis, fixed, a0, a1, y0, y1, out, alpha = 1) => {
    if (w._ghost) return;
    if (w.traces?.on) return w.traces.leak(axis, fixed, a0, a1, y0, y1, out, alpha * 0.85);
    decals.push({ kind: 1, g: 0, axis, fixed: fixed + out * 0.012, a0, a1, y0, y1, out, alpha });
  };

  // ---- finalize: build meshes
  K.finalize = () => {
    wires.build();
    if (sky.length) {                                                    // glazing of the skylights: dark glass from above, the colour of the sky from below
      const plane = (q, y, up) => new THREE.PlaneGeometry(q[2] - q[0], q[3] - q[1]).rotateX(up ? -PI / 2 : PI / 2).translate((q[0] + q[2]) / 2, y, (q[1] + q[3]) / 2), tex = canvasTexture(128, (c, W, H) => {
        c.fillStyle = '#e9e8e0'; c.fillRect(0, 0, W, H); for (let i = 0; i < W; i += 4) { c.fillStyle = i % 8 ? 'rgba(255,255,255,0.35)' : 'rgba(90,96,92,0.22)'; c.fillRect(i, 0, 2, H); }
        for (let i = 0; i < 46; i++) { const a = w.hash(i, 1.3), b = w.hash(i, 2.9), r0 = 4 + 16 * w.hash(i, 4.1), g = c.createRadialGradient(a * W, b * H, 0, a * W, b * H, r0); g.addColorStop(0, `rgba(74,68,48,${0.10 + 0.28 * w.hash(i, 5.3)})`); g.addColorStop(1, 'rgba(74,68,48,0)'); c.fillStyle = g; c.fillRect(a * W - r0, b * H - r0, 2 * r0, 2 * r0); }
        for (const [x, y, ww, h] of [[0, 0, W, 9], [0, H - 9, W, 9], [0, 0, 6, H], [W - 6, 0, 6, H]]) { c.fillStyle = 'rgba(52,50,38,0.42)'; c.fillRect(x, y, ww, h); }
      });
      const top = new THREE.Mesh(mergeGeometries(sky.map((q) => plane(q, q[4] + 0.03, true))), M.oglass), mat = new THREE.MeshBasicMaterial({ map: tex }), low = new THREE.Mesh(mergeGeometries(sky.map((q) => plane(q, q[4] + 0.02, false))), mat);
      top.receiveShadow = true; for (const m of [top, low]) { m.userData.noLV = true; w.objects.add(m); } low.onBeforeRender = (r, scene) => { if (scene.fog) mat.color.copy(scene.fog.color).multiplyScalar(1.45); };
    }
    for (const b of bins.values()) {
      if (!b.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, M[b.mat]);
      mesh.castShadow = b.mat !== 'ofence'; mesh.receiveShadow = true; mesh.name = 'ok-' + b.mat;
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
    if (inst.bush.length && w.props.has('bush_a') && w.props.has('bush_b')) {
      for (const [x, y, z, sz] of inst.bush) { const h = w.hash(x, z), t = 0.72 + 0.34 * w.hash(z, x), d = w.hash(x, z, 3), k = sz * (0.95 + 0.35 * h); w.props.add(h < 0.55 ? 'bush_a' : 'bush_b', x, y - 0.04, z, h * 12.6, { s: [k, sz * (0.80 + 0.28 * w.hash(x, z, 2)), k * (0.92 + 0.16 * d)], tint: [t * (0.96 + 0.16 * d), t, t * (0.92 - 0.24 * d)] }); }
    } else if (inst.bush.length) {
      const mat = M._obush || (M._obush = leafMaterial()), im = new THREE.InstancedMesh(leafGeometry(), mat, inst.bush.length);
      let k = 7;
      const rr = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
      inst.bush.forEach(([x, y, z, sz, col], i) => {
        p.set(x, y - 0.06, z); e.set((rr() - 0.5) * 0.16, rr() * 6.28, (rr() - 0.5) * 0.16);
        m.compose(p, q.setFromEuler(e), s.set(sz * (0.95 + rr() * 0.45), sz * (0.9 + rr() * 0.4), sz * (0.95 + rr() * 0.45))); im.setMatrixAt(i, m);
        if (col) c.set(col).lerp(_white, 0.5); else c.setHSL(0.16 + rr() * 0.09, 0.10 + rr() * 0.14, 0.62 + rr() * 0.22);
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
    if (inst.grass.length && grassWanted(w.quality)) w.tufts = inst.grass.map(([x, y, z, s]) => [x, y, z, s]);   // photo clumps (src/grass-field.js)
    else if (inst.grass.length) {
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
      const nice = w.props.on, CW = nice ? 768 : 512, CH = CW / 4, COLS = 2, ROWS = nice ? Math.max(16, Math.ceil(signIx.size / 2)) : 16, k_ = CH / 128;
      const tex = canvasTexture(64, (cx) => {
        for (const [key, i] of signIx) {
          const [style, text, sub] = key.split('|');
          const [bg, fg, ac] = STYLES[style] || STYLES.plate;
          const x0 = (i % COLS) * CW, y0 = Math.floor(i / COLS) * CH;
          cx.fillStyle = bg; cx.fillRect(x0, y0, CW, CH);
          cx.strokeStyle = ac; cx.lineWidth = 6 * k_; cx.strokeRect(x0 + 6 * k_, y0 + 6 * k_, CW - 12 * k_, CH - 12 * k_);
          if (!nice) for (let k = 0; k < 26; k++) { cx.fillStyle = `rgba(60,40,24,${Math.random() * 0.16})`; cx.fillRect(x0 + Math.random() * CW, y0 + Math.random() * CH, 4 + Math.random() * 40, 2 + Math.random() * 16); }
          cx.fillStyle = fg; cx.textAlign = 'center'; cx.textBaseline = 'middle';
          cx.font = `bold ${(sub ? 54 : 66) * k_}px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif`;
          cx.fillText(text, x0 + CW / 2, y0 + (sub ? CH * 0.4 : CH * 0.53), CW - 40 * k_);
          if (sub) { cx.font = `bold ${24 * k_}px "Bahnschrift", "Hiragino Kaku Gothic ProN", sans-serif`; cx.fillStyle = ac; cx.fillText(sub, x0 + CW / 2, y0 + CH * 0.78, CW - 40 * k_); }
          if (nice) weatherPlate(cx, x0, y0, CW, CH, (q) => w.hash(i * 3.7 + q, q * 1.9 - i), { rust: 0.45 + 0.75 * w.hash(i, 8.8) });
        }
      }, { w: CW * COLS, h: CH * ROWS });
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      const P = [], N = [], U = [];
      for (const sg of signs) {
        const hw = sg.wd / 2, hh = sg.wd / 8;
        const [nx, nz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[sg.face];
        const rx = nz, rz = -nx;   // right vector seen from the front
        const u0 = (sg.i % COLS) / COLS, u1 = u0 + 1 / COLS, v1 = 1 - Math.floor(sg.i / COLS) / ROWS, v0 = v1 - 1 / ROWS;
        const a = nice ? (w.hash(sg.x, sg.z) - 0.5) * (sg.wd < 2.6 ? 0.034 : 0.008) : 0, ca = Math.cos(a), sa = Math.sin(a), pt_ = (u, v) => { const lx = u * hw * ca - v * hh * sa; return [sg.x + rx * lx, sg.y + u * hw * sa + v * hh * ca, sg.z + rz * lx]; };   // no plate hangs quite straight
        const c0 = pt_(-1, -1), c1 = pt_(1, -1), c2 = pt_(1, 1), c3 = pt_(-1, 1);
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
    w.look(load ? ['pallet', 'load_wrap'] : 'pallet', () => {
    for (let j = 0; j < n; j++) {
      w.B(x - 0.6, y + j * 0.15, z - 0.5, x + 0.6, y + j * 0.15 + 0.045, z + 0.5, 'wood', { collide: false });
      w.B(x - 0.58, y + j * 0.15 + 0.045, z - 0.46, x + 0.58, y + j * 0.15 + 0.13, z + 0.46, 'wood', { collide: false });
    }
    if (load) w.B(x - 0.55, y + n * 0.15, z - 0.45, x + 0.55, y + n * 0.15 + load, z + 0.45, 'paint', { color: loadCol, collide: false });
    }, (place) => {
      for (let j = 0; j < n; j++) place('pallet', x + (w.hash(x, j) - 0.5) * 0.04, y + j * 0.15, z + (w.hash(j, z) - 0.5) * 0.04, (w.hash(x, z, j) - 0.5) * 0.08 + (j % 2 ? PI : 0));
      if (load) place(load > 0.95 && w.hash(x, z) < 0.5 ? 'load_wrap' : 'load_wrap', x, y + n * 0.15, z, w.hash(z, x) < 0.5 ? 0 : PI, { s: [1, load / 0.75, 1] });
    });
    w.B(x - 0.6, y, z - 0.5, x + 0.6, y + n * 0.15 + load, z + 0.5, 'wood', { visible: false });
  };
  /** Wooden crate with metal bands. */
  K.crate = (x, z, s = 1.1, y = 0, band = '#3d4436') => { w.model(w.hash(x, z, y) < 0.35 ? 'shipcrate_mil' : 'shipcrate', x, y, z, Math.floor(w.hash(z, x, y) * 4) * PI / 2, () => {
    w.B(x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2, 'wood');
    for (const by of [0.1, s - 0.18]) w.B(x - s / 2 - 0.012, y + by, z - s / 2 - 0.012, x + s / 2 + 0.012, y + by + 0.07, z + s / 2 + 0.012, 'paint', { color: band, collide: false });
  }, { s: s / 1.2 }); };
  /** Dumpster (1.9 × 1.3 m). along: 'x' | 'z'. */
  K.dumpster = (x, z, along = 'x', col = '#2f5a3a') => {
    const hx = along === 'x' ? 0.95 : 0.6, hz = along === 'x' ? 0.6 : 0.95;
    w.model('dumpster', x, 0, z, along === 'x' ? 0 : PI / 2, () => {
    w.B(x - hx, 0.12, z - hz, x + hx, 1.25, z + hz, 'paint', { color: col });
    w.B(x - hx - 0.04, 1.25, z - hz - 0.04, x + hx + 0.04, 1.33, z + hz + 0.04, 'paint', { color: '#1c1e1f', collide: false });
    w.B(x - hx, 0, z - hz, x + hx, 0.12, z + hz, 'paint', { color: '#151617', collide: false });
    }, { tint: col });
  };
  /** Yellow/black bollard. */
  K.bollard = (x, z, h = 1.0) => { w.model('bollard', x, 0, z, w.hash(x, z) * 6.28, () => {
    w.C(x, 0, z, 0.22, h, 0.22, 'paint', { color: '#c8a020' });
    w.C(x, h * 0.45, z, 0.235, 0.16, 0.235, 'paint', { color: '#151515', collide: false });
  }, { s: [1, h, 1] }); };
  /** Jersey barrier (3 m). */
  K.jersey = (x, z, along = 'x', stripe = false) => { w.model(stripe && w.props.has('barrier_s') ? 'barrier_s' : 'barrier', x, 0, z, (along === 'x' ? 0 : PI / 2) + (w.hash(x, z) < 0.5 ? PI : 0), () => {
    const P = (a0, y0, b0, a1, y1, b1, mat, o) => (along === 'x' ? w.B(x + a0, y0, z + b0, x + a1, y1, z + b1, mat, o) : w.B(x + b0, y0, z + a0, x + b1, y1, z + a1, mat, o));
    P(-1.5, 0, -0.33, 1.5, 0.3, 0.33, 'concrete'); P(-1.5, 0.3, -0.21, 1.5, 0.72, 0.21, 'concrete'); P(-1.5, 0.72, -0.12, 1.5, 1.07, 0.12, 'concrete');
    if (stripe) P(-1.2, 0.42, -0.216, 1.2, 0.56, 0.216, 'paint', { color: '#b8902a', collide: false });
  }); };
  /** Sandbag wall segment (4 courses, 1.12 m). */
  K.bags = (x0, z0, x1, z1, courses = 4) => {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), T = 0.46;
    w.look(['sandbags_a', 'sandbags_b'], () => {
    for (let k = 0; k < courses; k++) {
      const y0 = k * 0.28, t = T - k * 0.045, e = (k % 2) * 0.1;
      if (alongX) w.B(Math.min(x0, x1) + e, y0, z0 - t, Math.max(x0, x1) - e, y0 + 0.28, z0 + t, 'sandbag', { uvs: 0.6 });
      else w.B(x0 - t, y0, Math.min(z0, z1) + e, x0 + t, y0 + 0.28, Math.max(z0, z1) - e, 'sandbag', { uvs: 0.6 });
    }
    }, (place) => {
      const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0), m = Math.max(1, Math.round(len / 1.2)), k = len / (m * 1.2);
      for (let i = 0; i < m; i++) { const q = -len / 2 + (i + 0.5) * 1.2 * k; place(w.hash(x0 + i, z0) < 0.5 ? 'sandbags_a' : 'sandbags_b', (x0 + x1) / 2 + (alongX ? q : 0), 0, (z0 + z1) / 2 + (alongX ? 0 : q), (alongX ? 0 : PI / 2) + (i % 2 ? PI : 0), { s: [k, courses / 4, 1] }); }
    });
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
      w.model(tall ? 'hesco_tall' : 'hesco', alongX ? a + c / 2 : f, 0, alongX ? f : a + c / 2, i * PI / 2, () => { cell(0, Math.min(h, 1.37)); if (tall) cell(1.06, h); }, { s: alongX === (i % 2 === 0) ? [c / 1.06, 1, 1] : [1, 1, c / 1.06] });
    }
    if (alongX) w.B(a0, 0, f - 0.53, a0 + L, h, f + 0.53, mat, { visible: false, surface: 'dirt' });
    else w.B(f - 0.53, 0, a0, f + 0.53, h, a0 + L, mat, { visible: false, surface: 'dirt' });
  };
  /** Utility pole with cross-arm; returns the wire attachment points [[x,y,z]...]. */
  K.pole = (x, z, along = 'x', h = 8.5) => {
    const y = terrainH(x, z), ax = along === 'x' ? 0 : 1.1, az = along === 'x' ? 1.1 : 0;
    w.model(w.hash(x, z) < 0.3 ? 'pole_t' : 'pole', x, y, z, along === 'x' ? PI / 2 : 0, () => {
    K.cyl('ometal', x, y, z, x, y + h, z, 0.13, '#4a4238', 6);
    K.beam('ometal', x - ax, y + h - 0.6, z - az, x + ax, y + h - 0.6, z + az, 0.1, '#3c3830');
    K.beam('ometal', x - ax * 0.7, y + h - 1.3, z - az * 0.7, x + ax * 0.7, y + h - 1.3, z + az * 0.7, 0.08, '#3c3830');
    for (const s of [-1, 0, 1]) K.cyl('ometal', x + ax * s * 0.9, y + h - 0.55, z + az * s * 0.9, x + ax * s * 0.9, y + h - 0.35, z + az * s * 0.9, 0.05, '#8a8f8c', 6);
    K.mesh('ometal', 'cyl10', x + (along === 'x' ? 0 : 0.25), y + h - 2.1, z + (along === 'x' ? 0.25 : 0), 0.2, 0.7, 0.2, '#6a6e6c');
    }, { s: [1, h / 8.5, 1] });
    w.B(x - 0.13, y, z - 0.13, x + 0.13, y + h, z + 0.13, 'wood', { visible: false });
    return [-1, 0, 1].map((s) => [x + ax * s * 0.9, y + h - 0.35, z + az * s * 0.9]);
  };
  /** Makeshift lighting: a cord sagging from hook to hook ([x, y, z]) with bulbs in wire cages. on(i): does bulb i still burn? */
  K.festoon = (pts, { step = 2.6, sag = 0.035, on = () => true, p = 1.3, r = 7.5 } = {}) => {
    if (!w.props.on) return; let i = 0;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), s = L * sag, n = Math.max(1, Math.round(L / step)); K.cable(a, b, s, 0.008, '#7a3a1a');
      for (const h of [a, b]) K.cyl('ometal', h[0], h[1] + 0.05, h[2], h[0], h[1] - 0.03, h[2], 0.014, '#4d5152', 6);
      for (let j = 0; j < n; j++, i++) {
        const t = (j + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - s * 4 * t * (1 - t), z = a[2] + (b[2] - a[2]) * t, lit = on(i);
        K.cyl('ometal', x, y + 0.006, z, x, y - 0.075, z, 0.019, '#1b1c1d', 8); if (lit !== null) K.mesh(lit ? 'obulb' : 'ometal', 'ball', x, y - 0.115, z, 0.031, 0.040, 0.031, lit ? '#ffffff' : '#77776e');
        for (let q = 0; q < 4; q++) { const c = Math.cos(q * PI / 2) * 0.048, d = Math.sin(q * PI / 2) * 0.048; K.beam('ometal', x + c * 0.45, y - 0.065, z + d * 0.45, x + c, y - 0.115, z + d, 0.004, '#8d918f'); K.beam('ometal', x + c, y - 0.115, z + d, x + c * 0.3, y - 0.175, z + d * 0.3, 0.004, '#8d918f'); }
        if (lit) (w.lampSpots ||= []).push([x, y - 0.12, z, p, r, false]);
      }
    }
  };
  /** Soft halo around a lamp, shown after dark only. weather.js drives its opacity (0..1), so the strength is in the colour; haloTexture stays soft where a plain gradient turns into a hard-edged ball. */
  K.halo = (x, y, z, s = 1.6, col = '#ffd9a0') => {
    if (!w.props.on) return; const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(col).multiplyScalar(2.2), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); o.position.set(x, y, z); o.scale.setScalar(s * 2.6); o.visible = false; w.objects.add(o); (w.nightGlows ||= []).push(o);
  };
  /** Street lamp on an arm from an existing pole at (x, z), reaching (dx, dz) out. Looks only. */
  K.lampArm = (x, z, dx, dz, h = 6.2, p = 7, r = 17) => {
    if (!w.props.on) return; const X = x + dx, Z = z + dz, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, yaw = Math.atan2(-uz, ux);
    K.beam('ometal', x, h - 0.45, z, X - ux * 0.25, h + 0.06, Z - uz * 0.25, 0.05, '#5b605f'); K.rbox('ometal', X, h + 0.05, Z, 0.62, 0.12, 0.24, yaw, '#6b706e'); K.rbox('olampN', X, h - 0.022, Z, 0.44, 0.03, 0.17, yaw, '#ffffff');
    (w.lampSpots ||= []).push([X, h - 0.15, Z, p, r, true, 1, Math.min(46, Math.max(9, h * 2.5 + 1)), 0, true]); K.halo(X, h - 0.05, Z, 1.1);
  };
  /** Red obstruction light; its glow shows after dark. */
  K.beacon = (x, y, z, s = 1.5, col = '#ff3020') => {
    K.cyl('ometal', x, y - 0.12, z, x, y, z, 0.05, '#3a3c3d', 8); K.mesh('oredlamp', 'cyl10', x, y + 0.06, z, 0.055, 0.12, 0.055, '#ffffff'); if (!w.props.on) return;
    const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(col).multiplyScalar(4), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); o.position.set(x, y + 0.06, z); o.scale.setScalar(s * 1.6); o.visible = false; w.objects.add(o); (w.nightGlows ||= []).push(o);
  };
  /** Barrier boom in red and white bands (looks only). */
  K.boom = (x0, y0, z0, x1, y1, z1, t = 0.09) => { const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(1, Math.round(L / 0.5)), p = (k) => [x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, z0 + (z1 - z0) * k / n]; for (let i = 0; i < n; i++) K.beam('ometal', ...p(i), ...p(i + 1), t, i % 2 ? '#c4c0b2' : '#9a3326'); };
  /** Porcelain insulator with sheds between two points. */
  K.insul = (a, b, r = 0.115, col = '#6b3a26') => { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.round(L / 0.095)), p = (k) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k); K.cyl('ometal', ...a, ...b, r * 0.42, col, 10); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, h = 0.012 / L; K.cyl('ometal', ...p(k - h), ...p(k + h), i % 2 ? r * 0.82 : r, col, 10); } for (const k of [0, 1]) K.cyl('ometal', ...p(k - 0.035 / L), ...p(k + 0.035 / L), r * 0.6, '#84898a', 10); };
  /** Cord lying on the floor along points [[x, z], …] (height y), with a loose curve in it. */
  K.cord = (pts, y = 0.052, r = 0.011, col = '#a34a1c') => { if (!w.props.on) return; const P = []; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], L = Math.hypot(c - a, d - b), n = Math.max(2, Math.ceil(L / 0.35)), h = w.hash(a, d) * 6; for (let k = i > 1 ? 1 : 0; k <= n; k++) { const t = k / n, s = Math.sin(t * PI) * 0.16 * Math.sin(t * L * 1.7 + h); P.push([a + (c - a) * t - (d - b) / L * s, b + (d - b) * t + (c - a) / L * s]); } } for (let i = 1; i < P.length; i++) K.cyl('ometal', P[i - 1][0], y, P[i - 1][1], P[i][0], y, P[i][1], r, col, 6); };
  /** Sagging cable between two points (src/maps/wires.js). */
  const wires = new Wires(w); K.cable = (a, b, sag = 0.7, r = 0.02, col = '#141516') => wires.add(a, b, sag, r, col);
  /** Housing of a flat canopy lamp (1.2 x 0.4 m lens whose underside is at height y): rim and louvre bars. */
  K.lampBody = (x, y, z) => {
    if (!w.props.on) return; const o = { collide: false, color: '#747a78' };
    for (const s of [-1, 1]) { w.B(x - 0.65, y - 0.018, z + s * 0.225 - 0.022, x + 0.65, y + 0.06, z + s * 0.225 + 0.022, 'paint', o); w.B(x + s * 0.63 - 0.022, y - 0.018, z - 0.21, x + s * 0.63 + 0.022, y + 0.06, z + 0.21, 'paint', o); }
    for (let i = -2; i <= 2; i++) w.B(x + i * 0.2 - 0.004, y - 0.012, z - 0.2, x + i * 0.2 + 0.004, y, z + 0.2, 'paint', o); w.B(x - 0.61, y - 0.010, z - 0.004, x + 0.61, y, z + 0.004, 'paint', o);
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
  K.mast = (x, z, h = 9, yaw = 0, lit = 0) => {
    if (lit && w.props.on) {
      const c = Math.cos(yaw), s = -Math.sin(yaw); (w.lampSpots ||= []).push([x, h - 0.1, z, lit, 24, true, 1, Math.min(46, Math.max(9, h * 2.5 + 1)), 0, true]);
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, yaw, 0, 'YXZ')));   // the lamps look to +z, turned down by 0.55
      for (const q of [-0.52, 0.52]) { const at = (d) => [x + c * q + Math.sin(yaw) * (0.03 + 0.853 * d), 9.37 * h / 9 - 0.523 * d, z + s * q + Math.cos(yaw) * (0.03 + 0.853 * d)]; K.mesh('olampN', 'box', ...at(0.092), 0.40, 0.30, 0.012, '#ffffff', e.x, e.y, e.z); K.halo(...at(0.17), 1.25); } }   // glowing lens; the halo sits in front of it, clear of the cooling fins
    w.model('mast', x, 0, z, yaw, () => {
    K.cyl('ometal', x, 0, z, x, h, z, 0.11, '#55595a', 6);
    K.rbox('ometal', x, h + 0.1, z, 1.6, 0.12, 0.12, yaw, '#3a3d3e');
    for (const s of [-0.55, 0.55]) K.rbox('ometal', x + Math.cos(yaw) * s, h + 0.32, z - Math.sin(yaw) * s, 0.5, 0.34, 0.2, yaw, '#2a2c2d');
    }, { s: [1, h / 9, 1] });
    w.C(x, 0, z, 0.5, 0.35, 0.5, 'concrete');
    w.B(x - 0.11, 0.35, z - 0.11, x + 0.11, h, z + 0.11, 'metal', { visible: false });
  };

  // ---- vehicles (axis-aligned, q = quarter turns; local +z is the front)
  const VMODEL = { car: 'car', pickup: 'pickup', van: 'van', truck: 'miltruck', boxtruck: 'boxtruck', trailer: 'trailer', tanker: 'tanker', apc: 'apc', forklift: 'forklift', bus: 'bus', wreck_car: 'car_wreck', wreck_van: 'van_wreck', wreck_pickup: 'pickup_wreck', wreck_bus: 'bus_wreck', wreck_tanker: 'tanker', wreck_boxtruck: 'boxtruck', wreck_truck: 'miltruck' };
  const VCOL = ['#5a6a5a', '#6a5a4a', '#3a4a5a', '#7a7a72', '#5a2a2a', '#2f3a2f', '#8a8a80', '#34506a', '#6a6a3a'];
  K.veh = (x, z, q, kind, o = {}) => {
    q &= 3;
    const name = VMODEL[(o.wreck ? 'wreck_' : '') + kind];
    if (o.wreck && !w._ghost && w.traces?.on) { const L = { car: 5.4, pickup: 6, van: 6, bus: 11, tanker: 11 }[kind] || 6, h = w.hash(x, z); w.traces.floor('soot', x, z, 3.7, L, -q * PI / 2, { a: 0.42 + 0.35 * h }); w.traces.floor('glass', x + (h - 0.5) * 2.4, z + (w.hash(z, x) - 0.5) * 2.4, 1.8, 1.8, h * 6, { a: 0.9 }); }   // burnt ground, broken glass
    if (!w._ghost && name && w.props.has(name)) {   // Blender vehicle; the boxes below still build the colliders (and draw the same random numbers)
      const col0 = o.box || o.tank || o.color || (kind === 'van' ? '#c8c8c0' : null); let tint = col0;
      return w.look(name, () => { const r0 = w.rnd; w.rnd = () => { const v = r0(); if (tint == null && !o.wreck) tint = VCOL[Math.floor(v * VCOL.length)]; return v; }; try { K.veh(x, z, q, kind, o); } finally { w.rnd = r0; } },
        (place) => o.hd ? o.hd(w, x, z, -q * PI / 2, '#8b8d84') : place(o.wreck && kind === 'car' && w.hash(x, z) < 0.5 ? 'car_wreck_b' : name, x, 0, z, -q * PI / 2, { tint: o.wreck && !/_wreck/.test(name) && kind !== 'truck' ? '#6b5a4a' : o.wreck && kind !== 'truck' ? ['#ffffff', '#b9bdc0', '#8f8d8a', '#c9a58c'][Math.floor(w.hash(z, x) * 4)] : o.wreck || kind === 'truck' || kind === 'apc' || kind === 'forklift' ? null : tint || (kind === 'van' ? '#c8c8c0' : kind === 'trailer' ? '#b9b7ae' : kind === 'boxtruck' ? '#c9c7bc' : null) }));
    }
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

// ------------------------------------------------------------ bushes without models (low quality, phones): cards of drawn leaves
const _white = new THREE.Color('#ffffff');
/** 14 leaf cards around a stem, about 2 m wide and 1.2 m high; normals point away from the middle, so the bush is shaded as one round mass. */
function leafGeometry() {
  const pos = [], nor = [], uv = [], idx = []; let k = 11; const r = () => ((k = (k * 16807) % 2147483647) / 2147483647), v = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Euler();
  for (let i = 0; i < 14; i++) {
    const top = i >= 9, a = i * 2.39996 + r() * 0.5, d = top ? 0.18 + 0.16 * r() : 0.40 + 0.16 * r(), W = top ? 0.62 : 0.70, H = top ? 0.58 : 0.66, y = top ? 0.74 : 0.42, u0 = i % 2 * 0.5, fl = r() < 0.5, o = pos.length / 3;
    e.set(top ? -0.75 - 0.5 * r() : -0.30 - 0.25 * r(), a, (r() - 0.5) * 0.5, 'YXZ');
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(sx * W, sy * H, 0).applyEuler(e).add(n.set(Math.sin(a) * d, y, Math.cos(a) * d)); v.y = Math.max(v.y, -0.02); pos.push(v.x, v.y, v.z);
      n.set(v.x, v.y - 0.05, v.z).normalize(); n.y = n.y * 0.7 + 0.45; n.normalize(); nor.push(n.x, n.y, n.z); uv.push(u0 + ((sx > 0) !== fl ? 0.5 : 0), sy > 0 ? 1 : 0);
    }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function leafMaterial() {
  const S = 256, cv = document.createElement('canvas'); cv.width = S * 2; cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true }); let k = 5; const r = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  for (let v = 0; v < 2; v++) {                                          // two sprays: twigs from the foot, leaves from dark (behind) to light (in front)
    const cx = S * (v + 0.5), by = S * 0.99, tips = []; g.lineCap = 'round'; g.strokeStyle = '#3a3024';
    for (let i = 0; i < 11; i++) { const a = -PI / 2 + (i - 5) * 0.24 + (r() - 0.5) * 0.2, L = S * (0.50 + 0.42 * r()) * (1 - 0.05 * Math.abs(i - 5)), X = cx + Math.cos(a) * L * 0.62, Y = by + Math.sin(a) * L; g.lineWidth = 2.6; g.beginPath(); g.moveTo(cx + (i - 5) * 2, by); g.quadraticCurveTo(cx + Math.cos(a) * L * 0.2, by - L * 0.55, X, Y); g.stroke(); tips.push([X, Y, L]); }
    for (let i = 0; i < 520; i++) {
      const t = i / 520, [X, Y, L] = tips[Math.floor(r() * tips.length)], f = 0.30 + 0.70 * Math.sqrt(r()), x = cx + (X - cx) * f + (r() - 0.5) * 46, y = Math.max(13, by + (Y - by) * f + (r() - 0.5) * 40); if (x < v * S + 13 || x > (v + 1) * S - 13) continue;
      const l = 8 + 5 * r(), wd = l * (0.32 + 0.14 * r()), hue = 66 + 34 * r(), li = 15 + 21 * t + 9 * r();
      g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `hsl(${hue} ${20 + 16 * r()}% ${li}%)`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * 0.1, -wd * 1.7, l, 0); g.quadraticCurveTo(-l * 0.1, wd * 1.7, -l, 0); g.fill();
      if (t > 0.5) { g.strokeStyle = `hsl(${hue} 18% ${li + 9}%)`; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-l * 0.9, 0); g.lineTo(l * 0.8, 0); g.stroke(); } g.restore();
    }
  }
  const d = g.getImageData(0, 0, S * 2, S), px = new Uint8Array(d.data.length);      // clear pixels keep a leaf colour: no dark rims in the mip levels
  for (let y = 0; y < S; y++) for (let x = 0; x < S * 2; x++) { const i = (y * S * 2 + x) * 4, o = ((S - 1 - y) * S * 2 + x) * 4, a = d.data[i + 3]; if (a < 24) { px[o] = 66; px[o + 1] = 72; px[o + 2] = 44; px[o + 3] = 0; } else { px[o] = d.data[i]; px[o + 1] = d.data[i + 1]; px[o + 2] = d.data[i + 2]; px[o + 3] = a; } }
  const t = new THREE.DataTexture(px, S * 2, S); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.95 }); mat.name = 'leaves';
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); };
  return mat;
}
