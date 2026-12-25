// ============================================================
// GREYZONE — 灰沢ダム: furniture, machines and boulders.
//  Scanned CC0 models (Poly Haven, see textures/CREDITS.txt), decimated and packed into one binary + one atlas
//  (tools/blender/dam_props*.py). The builders only note what stands where (K.prop); when the data has arrived everything
//  is merged into one mesh per 24 m cell, small things and big things apart, so a whole building costs a few draw calls.
//  Boulders are instanced and take the ground's own rock / moss layers (dam-ground.js).
// ============================================================
import { shade, buildBuckets } from './dam-finish.js';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../noise.js';

const ROOT = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'models/dam/';
let DATA = null, dataP = null, MAT = null;
export const propsReady = () => !!DATA;
export function loadProps() {
  dataP ||= Promise.all([fetch(ROOT + 'props.json').then((r) => r.json()), fetch(ROOT + 'props.bin').then((r) => r.arrayBuffer())]).then(([meta, buf]) => {
    const h = new Uint32Array(buf, 0, 4); let o = 16; const pos = new Int16Array(buf, o, h[0] / 2); o += h[0]; const nor = new Int8Array(buf, o, h[1]); o += h[1]; const uv = new Uint16Array(buf, o, h[2] / 2); o += h[2]; const idx = new Uint16Array(buf, o, h[3] / 2);
    return (DATA = { meta, pos, nor, uv, idx });
  });
  return dataP;
}
function material() {
  if (MAT) return MAT; const L = new THREE.TextureLoader(), t = (n, srgb) => { const x = L.load(ROOT + n); x.flipY = false; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; }, arm = t('props_arm.webp');
  MAT = new THREE.MeshStandardMaterial({ map: t('props_color.webp', true), normalMap: t('props_normal.webp'), roughnessMap: arm, metalnessMap: arm, aoMap: arm, vertexColors: true, roughness: 1, metalness: 1, aoMapIntensity: 0.9 }); MAT.normalScale.set(1, -1);
  MAT.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = max(roughnessFactor, 0.44);').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 2.0; diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), diffuseColor.rgb, vColor.a);'); }; MAT.customProgramCacheKey = () => 'dm_props'; return MAT;      // everything here is old and dusty: no mirror-like patches
}

/** Merge the noted props. list: [{ n, x, y, z, yaw, s, tint, gain (0…2), sat, rx, rz }] → THREE.Group. */
export function buildProps(list, group) {
  const D = DATA; if (!D) return []; const cells = new Map(), c = new THREE.Color(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Matrix4();
  for (const p of list) { const m = D.meta[p.n]; if (!m || !m.tex) { console.warn('[dam-props] unknown', p.n); continue; } const big = Math.max(...(p.fit || m.s)) * (p.s || 1) > 1.5, k = `${Math.floor(p.x / 24)}:${Math.floor(p.z / 24)}:${Math.floor(p.y / 12)}:${big ? 1 : 0}`; (cells.get(k) || cells.set(k, []).get(k)).push(p); }
  const out = [];
  for (const [key, L] of cells) {
    let nv = 0, ni = 0; for (const p of L) { nv += D.meta[p.n].n; ni += D.meta[p.n].k; }
    const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new Uint16Array(nv * 2), C = new Uint8Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0;
    for (const p of L) {
      const m = D.meta[p.n], s = (p.s || 1) * m.q / 32767, f = p.fit ? p.fit.map((v, a) => v / m.s[p.yaw && Math.abs(Math.sin(p.yaw)) > 0.7 && a !== 1 ? 2 - a : a]) : null, fx = f ? (p.yaw && Math.abs(Math.sin(p.yaw)) > 0.7 ? f[2] : f[0]) : 1, fy = f ? f[1] : 1, fz = f ? (p.yaw && Math.abs(Math.sin(p.yaw)) > 0.7 ? f[0] : f[2]) : 1; E.set(p.rx || 0, p.yaw || 0, p.rz || 0); Q.makeRotationFromEuler(E); const e = Q.elements; c.set(p.tint || '#ffffff'); const gn = 127.5 * (p.gain || 1), r = Math.min(255, c.r * gn), g = Math.min(255, c.g * gn), b = Math.min(255, c.b * gn);
      for (let k = 0; k < m.n; k++) { const a = (m.v + k) * 4, x = D.pos[a] * s * fx, y = D.pos[a + 1] * s * fy, z = D.pos[a + 2] * s * fz, nx = D.nor[a], ny = D.nor[a + 1], nz = D.nor[a + 2], w = v + k; P[w * 3] = p.x + e[0] * x + e[4] * y + e[8] * z; P[w * 3 + 1] = p.y + e[1] * x + e[5] * y + e[9] * z; P[w * 3 + 2] = p.z + e[2] * x + e[6] * y + e[10] * z; N[w * 4] = e[0] * nx + e[4] * ny + e[8] * nz; N[w * 4 + 1] = e[1] * nx + e[5] * ny + e[9] * nz; N[w * 4 + 2] = e[2] * nx + e[6] * ny + e[10] * nz; U[w * 2] = D.uv[(m.v + k) * 2]; U[w * 2 + 1] = D.uv[(m.v + k) * 2 + 1]; C[w * 4] = r; C[w * 4 + 1] = g; C[w * 4 + 2] = b; C[w * 4 + 3] = (p.sat ?? 1) * 255; }
      for (let k = 0; k < m.k; k++) I[i + k] = D.idx[m.i + k] + v; v += m.n; i += m.k;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material()); m.castShadow = m.receiveShadow = true; m.userData.range = key.endsWith(':1') ? 130 : 48; group.add(m); out.push(m);
  }
  return out;
}

/** Contact shadows under the props that stand on something level. */
export function propShades(K, group) {
  const D = DATA, B = { buckets: new Map(), region: '', bucket: K.bucket }; if (!D) return [];
  for (const p of K.props) { const m = D.meta[p.n]; if (!m || p.rx || p.rz || /lamp|lifebuoy|power_box|ladder/.test(p.n)) continue; const s = p.s || 1, [w, , d] = p.fit || m.s; B.region = `in:p${Math.floor(p.x / 26)}:${Math.floor(p.z / 26)}`; shade(B, p.x, p.y + 0.005, p.z, w * s * 0.94, d * s * 0.94, p.fit ? 0 : p.yaw, 0.55, 0.09); }
  const out = buildBuckets(B); for (const m of out) { m.geometry.computeBoundingBox(); group.add(m); } return out;
}

const PLAIN = new THREE.MeshBasicMaterial();      // what only throws a shadow never shows its material
/**
 * The scanned rocks are cut down to 460 triangles, every texture island for itself: gaps along the seams, large flat faces. A closed skin is laid over them:
 * an even ball of 1,000 points, each drawn in to where its ray last meets the scan, faces softened a little, then small bumps and ledges. g is in −1…1.
 */
function wrap(g, seed) {
  const p = g.attributes.position.array, id = g.index.array, T = []; for (let i = 0; i < id.length; i += 3) { const [a, b, c] = [id[i] * 3, id[i + 1] * 3, id[i + 2] * 3], A = [p[a], p[a + 1], p[a + 2]], U = [p[b] - A[0], p[b + 1] - A[1], p[b + 2] - A[2]], V = [p[c] - A[0], p[c + 1] - A[1], p[c + 2] - A[2]], m = [0, 1, 2].map((e) => A[e] + (U[e] + V[e]) / 3), ml = Math.hypot(...m) || 1, R = Math.max(Math.hypot(...m.map((e, h) => e - A[h])), Math.hypot(...m.map((e, h) => e - A[h] - U[h])), Math.hypot(...m.map((e, h) => e - A[h] - V[h]))) * 1.05; T.push(...A, ...U, ...V, m[0] / ml, m[1] / ml, m[2] / ml, R < ml ? Math.sqrt(1 - (R / ml) ** 2) : -1); } const F = Float64Array.from(T);      // + a cone round the triangle: most are passed over at once
  const q = mergeVertices(new THREE.IcosahedronGeometry(1, 9).deleteAttribute('normal').deleteAttribute('uv'), 1e-4), Q = q.attributes.position.array, n = Q.length / 3, r = new Float32Array(n), I = q.index.array, nb = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { nb[I[i + k]].add(I[i + (k + 1) % 3]); nb[I[i + (k + 1) % 3]].add(I[i + k]); }
  for (let i = 0; i < n; i++) { const x = Q[i * 3], y = Q[i * 3 + 1], z = Q[i * 3 + 2]; let best = 0;
    for (let t = 0; t < F.length; t += 13) { if (x * F[t + 9] + y * F[t + 10] + z * F[t + 11] < F[t + 12]) continue;
      const ux = F[t + 3], uy = F[t + 4], uz = F[t + 5], vx = F[t + 6], vy = F[t + 7], vz = F[t + 8], hx = y * vz - z * vy, hy = z * vx - x * vz, hz = x * vy - y * vx, d = ux * hx + uy * hy + uz * hz; if (d > -1e-9 && d < 1e-9) continue; const f = 1 / d, sx = -F[t], sy = -F[t + 1], sz = -F[t + 2], u = (sx * hx + sy * hy + sz * hz) * f; if (u < -0.02 || u > 1.02) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (x * qx + y * qy + z * qz) * f; if (v < -0.02 || u + v > 1.02) continue; const l = (vx * qx + vy * qy + vz * qz) * f; if (l > best) best = l; } r[i] = best; }
  const mean = (i, all) => { let s = 0, c = 0; for (const j of nb[i]) if (all || r[j] > 0) { s += r[j]; c++; } return c ? s / c : 0; }; for (let k = 0; k < 6; k++) for (let i = 0; i < n; i++) if (!(r[i] > 0)) r[i] = mean(i, false); for (let i = 0; i < n; i++) if (!(r[i] > 0)) r[i] = 0.6;
  const r2 = r.map((v, i) => v * 0.55 + mean(i, true) * 0.45), s = seed * 7.3, w = (x, y, z) => Math.sin(x * 5.1 + s + 1.7 * Math.sin(y * 4.3 + s)) * Math.sin(y * 6.7 - s + 1.3 * Math.sin(z * 5.9)) * Math.sin(z * 5.3 + s * 2 + 1.5 * Math.sin(x * 4.7));
  for (let i = 0; i < n; i++) { const R = r2[i], x = Q[i * 3] * R, y = Q[i * 3 + 1] * R, z = Q[i * 3 + 2] * R, h = w(x, y, z) * 0.06 + w(x * 2.7 + 3, y * 2.7, z * 2.7) * 0.03, l = Math.abs(((y * 2.6 + x * 0.7 + s) % 1 + 1) % 1 - 0.5), k = 1 + h - 0.028 * Math.max(0, 1 - l * 7); Q[i * 3] = x * k; Q[i * 3 + 1] = y * k; Q[i * 3 + 2] = z * k; }
  q.computeVertexNormals(); return q;
}
/** Boulders: rocks = [[x, y, z, sx, sy, sz, yaw, wet, moss]] (centre + half extents) → one InstancedMesh per shape and area. */
export function buildRocks(rocks, mat, group, kind = /^(rock_moss_set|boulder)/) {
  const D = DATA; if (!D || !rocks.length) return null; const names = Object.keys(D.meta).filter((n) => kind.test(n)); if (!names.length) return null; const O = new THREE.Object3D(), R = mulberry32(5), geo = {}, col = new THREE.Color(), lists = new Map();
  const shape = (n) => (geo[n] ||= (() => { const m = D.meta[n], P = new Float32Array(m.n * 3), N = new Float32Array(m.n * 3), k = m.q / 32767; for (let i = 0; i < m.n; i++) for (let a = 0; a < 3; a++) { P[i * 3 + a] = (D.pos[(m.v + i) * 4 + a] * k - (a === 1 ? m.s[1] / 2 : 0)) / (m.s[a] / 2); N[i * 3 + a] = D.nor[(m.v + i) * 4 + a] * m.s[a]; } for (let i = 0; i < m.n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let a = 0; a < 3; a++) N[i * 3 + a] /= l; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(D.idx.slice(m.i, m.i + m.k), 1)); return n.startsWith('rock_moss') ? wrap(g, names.indexOf(n) + 1) : g; })());
  // every rock in two forms: the scan close by, a coarse one (corners of a 5 × 5 × 5 lattice) further off and in shadows; picked rock by rock for the view
  const coarse = (g) => { const p = g.attributes.position.array, id = g.index.array, n = 5, key = new Map(), of = [], P = [], C = []; for (let i = 0; i < p.length; i += 3) { const k = [0, 1, 2].map((a) => Math.min(n - 1, Math.max(0, Math.floor((p[i + a] * 0.5 + 0.5) * n)))).join(); let c = key.get(k); if (c == null) { c = C.length; key.set(k, c); C.push(0); P.push(0, 0, 0); } of.push(c); C[c]++; for (let a = 0; a < 3; a++) P[c * 3 + a] += p[i + a]; } for (let c = 0; c < C.length; c++) for (let a = 0; a < 3; a++) P[c * 3 + a] /= C[c]; const I = [], seen = new Set(); for (let i = 0; i < id.length; i += 3) { const [a, b, c] = [of[id[i]], of[id[i + 1]], of[id[i + 2]]]; if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); I.push(a, b, c); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); return q; };
  for (const r of rocks) { const n = names[Math.floor(R() * names.length)]; (lists.get(n) || lists.set(n, []).get(n)).push(r); }
  const sets = [];
  for (const [n, L] of lists) {
    const g = shape(n), low = coarse(g), M = new Float32Array(L.length * 16), Q = new Float32Array(L.length * 3), S = L.map(([x, y, z, sx, sy, sz, rot, wet = 0, moss = 0.75], i) => { O.position.set(x, y, z); O.rotation.set((R() - 0.5) * 0.3, rot, (R() - 0.5) * 0.3); O.scale.set(sx, sy, sz); O.updateMatrix(); O.matrix.toArray(M, i * 16); col.setRGB(0.8 + R() * 0.45, moss * (0.5 + R() * 0.7), wet).toArray(Q, i * 3); return new THREE.Sphere(new THREE.Vector3(x, y, z), Math.max(sx, sy, sz) * 0.62); });
    const mk = (geo, shadow) => { const m = new THREE.InstancedMesh(geo, mat, L.length); m.setColorAt(0, col); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.count = m.n = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = shadow; if (shadow) { m.onBeforeShadow = () => { m.count = m.n; }; m.onAfterShadow = () => { m.count = 0; }; } group.add(m); return m; };
    sets.push({ M, Q, S, near: mk(g, false), far: mk(low, false), shade: mk(low, true) }); sets[sets.length - 1].shade.material = PLAIN;
  }
  const fr = new THREE.Frustum(), fs = new THREE.Frustum(), m4 = new THREE.Matrix4(), put = (m, q, i) => { m.instanceMatrix.array.set(q.M.subarray(i * 16, i * 16 + 16), m.n * 16); m.instanceColor.array.set(q.Q.subarray(i * 3, i * 3 + 3), m.n * 3); m.n++; };
  return { sets, update(camera, sun, V = null) {
    const c = camera.position, zoom = Math.max(1, 0.7265 / Math.tan((camera.fov * Math.PI) / 360)), sh = sun?.castShadow && sun.shadow.camera; fr.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); if (sh) fs.setFromProjectionMatrix(m4.multiplyMatrices(sh.projectionMatrix, sh.matrixWorldInverse));
    for (const q of sets) {
      q.near.n = q.far.n = q.shade.n = 0;
      q.S.forEach((s, i) => { const d = c.distanceTo(s.center) / zoom - s.radius; if (d < 150 * Math.min(1, s.radius * 1.6) + 20 && fr.intersectsSphere(s) && (!V || V.sees(s.center.x, s.center.y, s.center.z, s.radius))) put(d < 11 + s.radius * 9 ? q.near : q.far, q, i); if (sh && d < 60 && s.radius > 0.3 && fs.intersectsSphere(s)) put(q.shade, q, i); });
      for (const m of [q.near, q.far, q.shade]) { if (m !== q.shade) m.count = m.n; m.visible = m.n > 0; if (m.n) for (const [a, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.n * w); a.needsUpdate = true; } }
    }
  } };
}
