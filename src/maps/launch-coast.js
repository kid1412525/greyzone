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
  if (GEO) return GEO; const p = [], n = [], u = [], c = [], V = (x, y, z) => new THREE.Vector3(x, y, z), D = [V(0, 1, 0), ...[0, 1, 2].map((i) => V(Math.cos(i * 2.0944) * 0.943, -0.333, Math.sin(i * 2.0944) * 0.943))], S = 9;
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
  if (!w.props.on) return; const H = (a, b, c = 0) => w.hash(a, b, c), kinds = ['fir_c', 'fir_a', 'fir_b'], W = wood(w), roads = (x, z) => (z > 22 && z < 46) || (x > -53 && x < -31) || (x > 74 && x < 90) || (x < -94 && x > -108 && z > 100);
  /* mostly the black pines of this coast, leaning away from the sea; broadleaved trees in the hollows, here and there a planted fir that stands above them */
  const put = (x, z, s, k, a, seed = 0) => { const q = H(x, z, 31), fir = H(seed, 9) > 0.80 ? 0.42 : 0.07; if (q < fir) w.props.add(kinds[k], x, launchHeight(x, z) - 0.12, z, a, { s: s * (0.8 + q) }); else { const leaf = H(seed, 8) > 0.55 ? 0.62 : 0.16, b = H(z, x, 32); W.add(b < leaf ? 3 + Math.floor(b / leaf * 1.999) : Math.floor(H(x, z, 33) * 2.999), x, launchHeight(x, z) - 0.1, z, a, s * (1.12 + H(x, z, 34) * 0.85), 0.03 + H(x, z, 35) * 0.13); } };
  let n = 0;
  const stand = (cx, cz, R, cnt, seed, inside) => {
    for (let i = 0; i < cnt; i++) { const q = Math.sqrt((i + 0.5) / cnt), a = i * 2.39996 + H(seed, 3) * 6, r = q * R * (0.85 + H(seed, i, 5) * 0.3), x = cx + Math.cos(a) * r * 1.25, z = cz + Math.sin(a) * r, k = H(seed, i, 6), s = (1.08 - q * 0.52) * (0.80 + k * 0.42);
      if (x > 104 || keep.some(([u, v, d]) => Math.hypot(x - u, z - v) < d)) continue;
      if (inside) { if (isHard(x, z) || launchHeight(x, z) !== 0 || Math.abs(x) > 120 || Math.abs(z) > 120 || w.phys.near(x, z, 1.6).length || (w.rooms || []).some((o) => x > o.x0 - 3 && x < o.x1 + 3 && z > o.z0 - 3 && z < o.z1 + 3)) continue; w.C(x, 0, z, 0.42 * s + 0.08, 5, 0.42 * s + 0.08, 'wood', { visible: false }); }
      else if (Math.max(Math.abs(x), Math.abs(z)) < 129 || roads(x, z)) continue;
      put(x, z, s, Math.floor(k * 3), k * 40, seed); n++;
      if (q > 0.55 || k > 0.7) for (let j = 0; j < 2; j++) { const b = H(i, j, seed), px = x + Math.cos(b * 6.3) * (1.2 + b * 1.6), pz = z + Math.sin(b * 6.3) * (1.2 + b * 1.6); if (inside && (isHard(px, pz) || w.phys.near(px, pz, 0.9).length)) continue; w.props.add(b > 0.5 ? 'bush_a' : 'bush_b', px, launchHeight(px, pz) - 0.10, pz, b * 9, { s: 0.55 + b * 0.7 }); } }
  };
  // behind the fence: a broken belt, stand by stand
  for (let i = 0; i < 24; i++) { const s = i % 3, t = -138 + Math.floor(i / 3) * 34 + H(i, 51) * 12, o = 139 + H(i, 52) * 9, [x, z] = s === 0 ? [-o, t] : s === 1 ? [t, -o] : [t, o]; stand(x, z, 7 + H(i, 53) * 4, 17 + Math.floor(H(i, 54) * 9), 200 + i, false); }
  for (const [x, z, R, c, s] of [[-110, 110, 9, 11, 1], [-112, 62, 5, 5, 2], [-76, 112, 7, 7, 3], [-112, -40, 6, 6, 4], [-84, -108, 8, 8, 5], [34, 112, 8, 8, 6], [80, 112, 7, 7, 7], [-16, 108, 6, 5, 8], [-66, -72, 5, 5, 9], [24, -114, 6, 6, 10], [60, -117, 5, 5, 11]]) stand(x, z, R, c, s, true);
  // low scrub in one piece between them: it carries the green where the tufts of the grass field have faded
  for (let i = 0; i < 130; i++) { const s = i % 3, t = -150 + H(i, 61) * 255, o = 127.5 + H(i, 62) * 12, [x, z] = s === 0 ? [-o, t] : s === 1 ? [t, -o] : [t, o]; if (x > 104 || roads(x, z)) continue; w.props.add(H(i, 63) > 0.5 ? 'bush_a' : 'bush_b', x, launchHeight(x, z) - 0.12, z, i, { s: 0.7 + H(i, 64) * 0.9 }); }
  // single trees and pairs between the stands, and a far edge of wood on the foothills: the belt has no straight front
  for (let i = 0; i < 110; i++) { const q = i % 3, t = -165 + H(i, 91) * 270, o = 150 + H(i, 92) ** 1.4 * 42, [x, z] = q === 0 ? [-o, t] : q === 1 ? [t, -o] : [t, o]; if (x > 104 || roads(x, z)) continue; put(x, z, 0.75 + H(i, 93) * 0.6, i % 3, i * 2.1, 300 + (i >> 3)); }
  W.done(); return n;
}

// ------------------------------------------------------------ trees of this coast, grown here
let WOOD = null;
/** One sheet: needles (left half), leaves (right, top), bark (right, bottom). Colour runs on under the cut-out edge, so no dark rims. */
function leafSheet() {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const col = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`;
  g.save(); g.beginPath(); g.rect(2, 2, 508, 508); g.clip();      // a fan of twigs seen from the side: tufts of needles standing up from every end
  for (let i = 0; i < 74; i++) { const t = i / 74, x = 50 + R() * 412, y = 420 - Math.sin((x - 20) / 472 * Math.PI) * 250 * (0.25 + 0.75 * R()) + 30, n = 46, l = 34 + R() * 34; g.strokeStyle = '#4a3c2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (256 - x) * 0.3, y + 46); g.stroke(); for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + (R() - 0.5) * 3.5, q = l * (0.6 + R() * 0.5); g.strokeStyle = col([38, 52, 26], [112, 128, 66], R() * (0.35 + 0.65 * t)); g.lineWidth = 2.0 + R() * 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.stroke(); } }
  g.restore(); g.save(); g.beginPath(); g.rect(514, 2, 508, 252); g.clip();
  for (let i = 0; i < 620; i++) { const u = R(), x = 540 + u * 456, y = 240 - Math.sin(u * Math.PI) * 205 * R() - 6, r = 7 + R() * 9, a = R() * 6.28; g.fillStyle = col([44, 60, 28], [128, 138, 70], R() * (i / 620)); g.beginPath(); g.ellipse(x, y, r, r * 0.52, a, 0, 6.29); g.fill(); }
  g.restore(); g.fillStyle = '#5a4c40'; g.fillRect(512, 256, 512, 256); for (let i = 0; i < 900; i++) { g.fillStyle = col([44, 36, 30], [132, 112, 94], R()); g.globalAlpha = 0.5; g.fillRect(512 + R() * 512, 256 + R() * 256, 3 + R() * 9, 8 + R() * 30); } g.globalAlpha = 1;
  const D = g.getImageData(0, 0, W, H).data, mips = []; for (let i = 0; i < D.length; i += 4) if (D[i + 3] < 90) { const k = (i / 4) % W < 512 ? [60, 74, 38] : [72, 86, 42]; D[i] = k[0]; D[i + 1] = k[1]; D[i + 2] = k[2]; }
  /* smaller sizes made by hand: coverage is kept, crowns do not go bald with the distance */
  let cur = { data: new Uint8Array(D.buffer.slice(0)), width: W, height: H }; mips.push(cur); while (cur.width > 1 || cur.height > 1) { const w = Math.max(1, cur.width >> 1), h = Math.max(1, cur.height >> 1), o = new Uint8Array(w * h * 4), sx = cur.width / w, sy = cur.height / h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) { let s = 0; for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) s += cur.data[((y * sy + b) * cur.width + x * sx + a) * 4 + k]; o[(y * w + x) * 4 + k] = Math.min(255, s / (sx * sy) * (k === 3 ? 1.13 : 1)); } cur = { data: o, width: w, height: h }; mips.push(cur); }
  const t = new THREE.DataTexture(mips[0].data, W, H); t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;      // row 0 of the data is v = 0
}
/** kind 0–2 black pine (umbrella, windswept, young cone), 3–4 broadleaf. Trunk and limbs as tubes, foliage in pads of crossing cards that are lit as one round mass. */
function tree(kind) {
  let sd = 31 + kind * 977; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, P = [], N = [], U = [], C = [], V = (x, y, z) => new THREE.Vector3(x, y, z), pine = kind < 3;
  const tri = (v, n, u, c) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(v[i].x, v[i].y, v[i].z); N.push(n[i].x, n[i].y, n[i].z); U.push(...u[i]); C.push(...c[i]); } };
  const tube = (pts, r0, r1, S) => { const ring = pts.map((p, i) => { const t = (pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)])).normalize(), a = V(1, 0, 0).cross(t).normalize(), b = t.clone().cross(a), r = r0 + (r1 - r0) * i / (pts.length - 1); return Array.from({ length: S + 1 }, (_, k) => { const q = k / S * 6.2832, n = a.clone().multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q)); return [p.clone().addScaledVector(n, r), n]; }); }), b = pine ? [0.86, 0.74, 0.66] : [0.80, 0.80, 0.76]; for (let i = 1; i < pts.length; i++) for (let k = 0; k < S; k++) { const q = [ring[i - 1][k], ring[i - 1][k + 1], ring[i][k + 1], ring[i][k]], u = (a, c) => [0.52 + 0.46 * (k + a) / S, 0.52 + 0.46 * ((i - 1 + c) % 2 === 0 ? 0 : 1)]; tri(q.map((e) => e[0]), q.map((e) => e[1]), [u(0, 0), u(1, 0), u(1, 1), u(0, 1)], [b, b, b, b]); } };
  const top = [6.6, 5.4, 4.2, 6.2, 4.8][kind], bend = [0.5, 1.5, 0.15, 0.4, 0.6][kind], T = Array.from({ length: 7 }, (_, i) => { const t = i / 6; return V(Math.sin(t * 2.6 + kind) * bend * t * 0.7 + t * t * bend, t * top, Math.cos(t * 3.1) * bend * 0.35 * t); }), at = (t) => { const k = Math.min(5.999, t * 6), i = Math.floor(k); return T[i].clone().lerp(T[i + 1], k - i); }; tube(T, pine ? 0.20 : 0.17, 0.05, 6);
  const mid = at(0.8);
  const pad = (c, rx, ry, n) => { for (let i = 0; i < n; i++) { const a = i * 2.39996 + R() * 0.6, q = Math.sqrt((i + 0.4) / n), o = V(Math.cos(a) * q * rx, (pine ? 0.12 : 0.9) * ry * (R() * 2 - 1) * (pine ? 1 : Math.sqrt(1 - q * q)) + (1 - q * q) * ry * 0.35, Math.sin(a) * q * rx), w = (pine ? 1.48 : 1.58) * (0.7 + R() * 0.55), h = w * (pine ? 0.72 : 0.62), ya = a + 1.57 + (R() - 0.5) * 1.1, X = V(Math.cos(ya), 0, Math.sin(ya)).multiplyScalar(w / 2), tilt = (R() - 0.35) * (pine ? 1.5 : 1.3), Y = V(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)).multiplyScalar(h), p = c.clone().add(o).addScaledVector(Y, -0.42), v = [p.clone().sub(X), p.clone().add(X), p.clone().add(X).add(Y), p.clone().sub(X).add(Y)];
      const nn = v.map((e) => e.clone().sub(c).multiply(V(1 / rx, 0.9 / ry, 1 / rx)).add(V(0, 0.55, 0)).addScaledVector(e.clone().sub(mid).normalize(), 0.5).normalize()), cc = v.map((e) => { const k = Math.max(0.34, Math.min(1.12, 0.74 + (e.y - c.y) / ry * 0.34)) * (0.86 + R() * 0.05); return [k, k, k]; }), f = R() > 0.5, u0 = pine ? 0.004 : 0.505, u1 = pine ? 0.496 : 0.995, v0 = pine ? 0.985 : 0.495, v1 = 0.006, L = f ? u0 : u1, Q = f ? u1 : u0; tri(v, nn, [[L, v0], [Q, v0], [Q, v1], [L, v1]], cc); } };
  if (pine) { const B = [8, 8, 9][kind]; for (let i = 0; i < B; i++) { const t = kind === 2 ? 0.28 + i / B * 0.66 : 0.52 + i / B * 0.44, p = at(t), a = i * 2.4 + kind, l = kind === 2 ? (1 - t) * 2.3 + 0.3 : (1.05 - (t - 0.5) * 0.9) * (1.5 + R() * 1.2) * (kind === 1 ? 1 + 0.5 * Math.cos(a) : 1), e = p.clone().add(V(Math.cos(a) * l, 0.15 + R() * 0.55, Math.sin(a) * l)), m = p.clone().lerp(e, 0.5).add(V(0, -0.12, 0)); tube([p, m, e], 0.065, 0.025, 4); pad(e, 0.85 + R() * 0.5, 0.42, 6); pad(m.add(V(0, 0.2, 0)), 0.6, 0.35, 2); } pad(at(1), kind === 2 ? 0.45 : 1.15, 0.55, 8); }
  else { for (let i = 0; i < 7; i++) { const p = at(0.36 + i * 0.075), a = i * 2.4 + kind, l = 1.0 + R() * 0.9, e = p.clone().add(V(Math.cos(a) * l, 0.6 + R() * 1.0, Math.sin(a) * l)); tube([p, p.clone().lerp(e, 0.5), e], 0.07, 0.03, 4); pad(e, 1.05 + R() * 0.35, 0.85, 9); } pad(at(1), 1.25, 1.0, 11); }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g;
}
function wood(w) {
  WOOD ||= { geo: [0, 1, 2, 3, 4].map(tree), mat: new THREE.MeshStandardMaterial({ map: leafSheet(), vertexColors: true, alphaTest: 0.40, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.25 }) };
  const L = [[], [], [], [], []], c = new THREE.Color(), m = new THREE.Matrix4(), Q = new THREE.Quaternion(), e = new THREE.Euler();
  return { add: (k, x, y, z, a, s, lean) => L[k].push([x, y, z, a, s, lean]), done() { L.forEach((all, k) => { const B = new Map(); for (const t of all) { const q = Math.max(Math.abs(t[0]), Math.abs(t[2])) < 124 ? 'i' : t[0] < -124 ? 'w' : t[2] < 0 ? 'n' : 's'; if (!B.has(q)) B.set(q, []); B.get(q).push(t); } for (const [q, T] of B) { const im = new THREE.InstancedMesh(WOOD.geo[k], WOOD.mat, T.length); T.forEach(([x, y, z, a, s, lean], i) => { const h = w.hash(x, z, 36), g = w.hash(z, x, 37); Q.setFromEuler(e.set(0, 0, lean * 0.9)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((g - 0.5) * 0.12, a, 0))); m.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(s * (0.88 + g * 0.3), s * (0.85 + h * 0.42), s * (0.88 + g * 0.3))); im.setMatrixAt(i, m); c.setRGB(1.30 + h * 0.60, 1.34 + g * 0.44, 1.10 + h * 0.36); im.setColorAt(i, c); }); im.castShadow = q === 'i'; im.receiveShadow = true; im.name = 'coast trees'; im.userData.noLV = true; im.computeBoundingSphere(); w.objects.add(im); } }); } };
}

/** Edges of roads and yards: gravel that wheels threw out, soil washed over the kerb; taller tufts in drifts out to where the carpet of grass has ended. */
export function verges(w, T) {
  if (!w.props.on) return; const H = (a, b, c = 0) => w.hash(a, b, c), S = [], flat = (x, z) => Math.abs(launchHeight(x, z)) < 0.01, road = [['x', 30, -118, 94, -1], ['x', 38, -118, 84, 1], ['z', -46, -82, 28, -1], ['z', -46, 40, 118, -1], ['z', -38, -82, -36, 1], ['z', -38, 40, 118, 1], ['z', 100, -96, 28, -1], ['z', 106, -96, 28, 1], ['x', -104, 14, 98, -1], ['x', -98, 14, 98, 1]];
  for (const [ax, f, a0, a1, d] of road) for (let a = a0; a < a1; a += 0.9) {
    const P = (o, t = 0) => (ax === 'x' ? [a + t, f + d * o] : [f + d * o, a + t]), [x, z] = P(1.2); if (isHard(x, z) || !flat(x, z) || H(x, z, 95) < 0.16) continue; const k = H(a, f, 96), l = 1.0 + k * 1.1, o0 = -0.25 - k * k * 1.5, o1 = 0.5 + H(f, a, 97) * 0.9, V = (o, t) => { const [u, v] = P(o, t); return [u, 0.024 + k * 0.004, v]; }, col = ['#8b8474', '#6f6755', '#5c5240', '#97907f'][Math.floor(H(a, d, 98) * 4)], al = 0.42 + k * 0.42;
    T.film([V(0.1, -l), V(0.1, 0), V(o0, 0), V(o0 * 0.5, -l * 0.6)], col, [0, al, 0, 0]); T.film([V(0.1, 0), V(0.1, l), V(o0 * 0.5, l * 0.6), V(o0, 0)], col, [al, 0, 0, 0]); T.film([V(0.1, -l), V(0.1, 0), V(o1, 0), V(o1 * 0.6, -l * 0.6)], col, [0, al, 0, 0]); T.film([V(0.1, 0), V(0.1, l), V(o1 * 0.6, l * 0.6), V(o1, 0)], col, [al, 0, 0, 0]);
    for (let i = 0; i < 3; i++) { const q = H(a, i, 99), r = H(i, a, f), [u, v] = P(-0.5 * q + 0.9 * r, (q - 0.5) * 1.4), s = 0.018 + q * q * 0.055; S.push([u, 0.01 + s * 0.3, v, s, q, r]); }
  }
  const g = new THREE.OctahedronGeometry(1, 0), m = new THREE.Matrix4(), e = new THREE.Euler(), Q = new THREE.Quaternion(), c = new THREE.Color(), B = new Map(); for (const t of S) { const k = `${Math.floor((t[0] + 130) / 90)}:${Math.floor((t[2] + 130) / 90)}`; if (!B.has(k)) B.set(k, []); B.get(k).push(t); }
  STONE ||= new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }); for (const L of B.values()) { const im = new THREE.InstancedMesh(g, STONE, L.length); L.forEach(([x, y, z, s, q, r], i) => { Q.setFromEuler(e.set(q * 6, r * 6, q * 3)); m.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(s * (1 + r * 0.6), s * 0.75, s)); im.setMatrixAt(i, m); const t = 0.17 + r * 0.20; im.setColorAt(i, c.setRGB(t * 1.06, t, t * 0.88)); }); im.receiveShadow = true; im.castShadow = false; im.name = 'verge stones'; im.userData.noLV = true; im.computeBoundingSphere(); w.objects.add(im); }
  for (let i = 0; i < 150; i++) { const x = -119 + H(i, 101) * 222, z = -119 + H(i, 102) * 238, n = 6 + Math.floor(H(i, 103) * 12), R = 1.6 + H(i, 104) * 3.4, big = 0.5 + H(i, 105) * 0.75, an = H(i, 106) * 3.14; for (let k = 0; k < n; k++) { const a = k * 2.4, q = Math.sqrt((k + 0.5) / n) * R, u = Math.cos(a) * q * 1.7, v = Math.sin(a) * q * 0.7, px = x + u * Math.cos(an) - v * Math.sin(an), pz = z + u * Math.sin(an) + v * Math.cos(an); if (isHard(px, pz) || !flat(px, pz) || Math.abs(px) > 120 || Math.abs(pz) > 120 || w.phys.near(px, pz, 0.5).length) continue; (w.tufts ||= []).push([px, 0, pz, big * (1.15 - q / R * 0.6) * (0.75 + H(i, k, 107) * 0.5)]); } }
}
let STONE = null;
