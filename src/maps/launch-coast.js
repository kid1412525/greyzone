// ============================================================
// GREYZONE — 天ノ岬射場: the land and the sea round the base.
//   armour()  tetrapods tipped over the revetment in four rows, with breaks where one can climb out of the water (and the boat can lie)
//   groves()  pines that stand in stands: old ones in the middle, young ones and scrub at the rim; outside the fence and in the corners nobody uses
//   isles()   headlands and islands out at sea (the ridges on land are in launch-ground.js)
// ============================================================
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { registerSurface } from '../surfaces.js';
import { weatherSurface } from '../surface-fx.js';
import { launchHeight, isHard, shoreX, QUAY } from './launch-ground.js';

const BOAT_Z = -46, GAPS = [-108, -76, BOAT_Z, -14, 18, 46, 112];      // breaks in the armour, 6 m wide (the boat's: 14)
const open = (z) => GAPS.some((g) => Math.abs(z - g) < (g === BOAT_Z ? 8 : 3.2)) || (z > QUAY.z0 - 2.5 && z < QUAY.z1 + 2.5);
let GEO = null, MAT = null;
/** Four blunt cones that meet in a point, 2.3 m across; the edge of every foot is broken. */
function tetra() {
  if (GEO) return GEO; const p = [], n = [], u = [], c = [], V = (x, y, z) => new THREE.Vector3(x, y, z), D = [V(0, 1, 0), ...[0, 1, 2].map((i) => V(Math.cos(i * 2.0944) * 0.943, -0.333, Math.sin(i * 2.0944) * 0.943))], S = 12;
  for (const d of D) {
    const a = V(Math.abs(d.y) < 0.9 ? 0 : 1, Math.abs(d.y) < 0.9 ? 1 : 0, 0).cross(d).normalize(), b = d.clone().cross(a), prof = [[0.05, 0.50], [0.62, 0.425], [1.10, 0.355], [1.17, 0.30], [1.17, 0]];
    for (let j = 1; j < prof.length; j++) for (let i = 0; i < S; i++) {
      const P = (k, m) => { const t = (k / S) * Math.PI * 2, [h, r] = prof[m]; return d.clone().multiplyScalar(h).addScaledVector(a, Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r); }, q = [P(i, j - 1), P(i + 1, j - 1), P(i + 1, j), P(i, j)], m = (k) => { const t = (k / S) * Math.PI * 2; return j === 4 ? d.clone() : a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)).addScaledVector(d, j === 3 ? 0.9 : 0.15).normalize(); }, N = [m(i), m(i + 1), m(i + 1), m(i)];
      for (const k of j === 4 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) { p.push(q[k].x, q[k].y, q[k].z); n.push(N[k].x, N[k].y, N[k].z); u.push((i + (k === 1 || k === 2 ? 1 : 0)) / S * 0.7, prof[j - (k < 2 ? 1 : 0)][0] * 0.3); const g = j === 3 ? 1.12 : 0.62 + 0.38 * Math.min(1, prof[j - (k < 2 ? 1 : 0)][0] / 0.6); c.push(g, g, g); }
    }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return GEO = mergeVertices(g, 1e-4);
}
export function armour(w) {
  const L = [], h = (a, b, c = 0) => w.hash(a, b, c);
  for (let z = -123; z < 124; z += 1.95) { if (open(z)) continue;
    for (let r = 0; r < 4; r++) { const k = h(z, r, 3), q = h(r, z, 4), zz = z + (r % 2) * 0.95 + (k - 0.5) * 0.5, d = 1.25 + r * 1.55 + (q - 0.5) * 0.5, x = shoreX(zz) + d, s = 0.92 + q * 0.22; L.push([x, -d * 0.42 + 0.52 * s + (r === 0 ? 0.05 : k * 0.22), zz, s, k, q]); w.B(x - 0.78, -3.2, zz - 0.98, x + 0.78, -d * 0.42 + 0.95 * s, zz + 0.98, 'concrete', { visible: false }); } }
  if (!w.props.on) { for (const [x, y, z] of L) if (h(x, z) > 0.5) w.C(x, y - 0.6, z, 1.5, 1.3, 1.5, 'concrete', { collide: false }); return; }
  if (!MAT) { MAT = new THREE.MeshStandardMaterial({ vertexColors: true, map: w.M.slab.map.clone(), roughness: 0.95 }); registerSurface(MAT, 'slab', { uvm: 1, rough: 1.5, tint: [2.0, 1.97, 1.86] }); weatherSurface(MAT, 'prim'); }
  const m = new THREE.Matrix4(), e = new THREE.Euler(), Q = new THREE.Quaternion(), c = new THREE.Color(), B = new Map(); for (const t of L) { const k = Math.floor((t[2] + 130) / 44); if (!B.has(k)) B.set(k, []); B.get(k).push(t); }
  for (const T of B.values()) { const im = new THREE.InstancedMesh(tetra(), MAT, T.length); T.forEach(([x, y, z, s, k, q], i) => { Q.setFromEuler(e.set((k > 0.55 ? Math.PI : 0) + (k - 0.5) * 0.7, q * 6.28, (q - 0.5) * 0.7)); m.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, m); const wet = Math.max(0, Math.min(1, (y + 0.9) / 0.9)); c.setRGB(0.30 + 0.34 * wet + k * 0.10, 0.31 + 0.33 * wet + k * 0.095, 0.27 + 0.31 * wet + k * 0.085); im.setColorAt(i, c); }); im.castShadow = im.receiveShadow = true; im.name = 'tetrapods'; im.computeBoundingSphere(); w.objects.add(im); }
}

/** Stands of pine. keep = [[x, z, r]…] places that stay clear (spawns, exits). */
export function groves(w, keep) {
  if (!w.props.on) return; const H = (a, b, c = 0) => w.hash(a, b, c), kinds = ['fir_c', 'fir_a', 'fir_b'], roads = (x, z) => (z > 22 && z < 46) || (x > -53 && x < -31) || (x > 74 && x < 90) || (x < -94 && x > -108 && z > 100);
  const put = (x, z, s, k, a) => w.props.add(kinds[k], x, launchHeight(x, z) - 0.12, z, a, { s });
  let n = 0;
  const stand = (cx, cz, R, cnt, seed, inside) => {
    for (let i = 0; i < cnt; i++) { const q = Math.sqrt((i + 0.5) / cnt), a = i * 2.39996 + H(seed, 3) * 6, r = q * R * (0.85 + H(seed, i, 5) * 0.3), x = cx + Math.cos(a) * r * 1.25, z = cz + Math.sin(a) * r, k = H(seed, i, 6), s = (1.08 - q * 0.52) * (0.80 + k * 0.42);
      if (x > 104 || keep.some(([u, v, d]) => Math.hypot(x - u, z - v) < d)) continue;
      if (inside) { if (isHard(x, z) || launchHeight(x, z) !== 0 || Math.abs(x) > 120 || Math.abs(z) > 120 || w.phys.near(x, z, 1.6).length || (w.rooms || []).some((o) => x > o.x0 - 3 && x < o.x1 + 3 && z > o.z0 - 3 && z < o.z1 + 3)) continue; w.C(x, 0, z, 0.42 * s + 0.08, 5, 0.42 * s + 0.08, 'wood', { visible: false }); }
      else if (Math.max(Math.abs(x), Math.abs(z)) < 129 || roads(x, z)) continue;
      put(x, z, s, Math.floor(k * 3), k * 40); n++;
      if (q > 0.55 || k > 0.7) for (let j = 0; j < 2; j++) { const b = H(i, j, seed), px = x + Math.cos(b * 6.3) * (1.2 + b * 1.6), pz = z + Math.sin(b * 6.3) * (1.2 + b * 1.6); if (inside && (isHard(px, pz) || w.phys.near(px, pz, 0.9).length)) continue; w.props.add(b > 0.5 ? 'bush_a' : 'bush_b', px, launchHeight(px, pz) - 0.10, pz, b * 9, { s: 0.55 + b * 0.7 }); } }
  };
  // behind the fence: a broken belt, stand by stand
  for (let i = 0; i < 24; i++) { const s = i % 3, t = -138 + Math.floor(i / 3) * 34 + H(i, 51) * 12, o = 139 + H(i, 52) * 9, [x, z] = s === 0 ? [-o, t] : s === 1 ? [t, -o] : [t, o]; stand(x, z, 7 + H(i, 53) * 4, 17 + Math.floor(H(i, 54) * 9), 200 + i, false); }
  for (const [x, z, R, c, s] of [[-110, 110, 9, 11, 1], [-112, 62, 5, 5, 2], [-76, 112, 7, 7, 3], [-112, -40, 6, 6, 4], [-84, -108, 8, 8, 5], [34, 112, 8, 8, 6], [80, 112, 7, 7, 7], [-16, 108, 6, 5, 8], [-66, -72, 5, 5, 9], [24, -114, 6, 6, 10], [60, -117, 5, 5, 11]]) stand(x, z, R, c, s, true);
  // low scrub in one piece between them: it carries the green where the tufts of the grass field have faded
  for (let i = 0; i < 130; i++) { const s = i % 3, t = -150 + H(i, 61) * 255, o = 127.5 + H(i, 62) * 12, [x, z] = s === 0 ? [-o, t] : s === 1 ? [t, -o] : [t, o]; if (x > 104 || roads(x, z)) continue; w.props.add(H(i, 63) > 0.5 ? 'bush_a' : 'bush_b', x, launchHeight(x, z) - 0.12, z, i, { s: 0.7 + H(i, 64) * 0.9 }); }
  return n;
}
