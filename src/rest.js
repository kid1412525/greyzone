// Things lying about: how something comes to rest on a floor (three points touch, the weight between them) and the soft shadow where it touches.
import * as THREE from 'three';

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** Triangles of everything visible in `o`, in the space of its parent: [x, y, z] × 3 per triangle. */
function trianglesOf(o) {
  o.updateWorldMatrix(true, true); const inv = o.parent ? o.parent.matrixWorld.clone().invert() : new THREE.Matrix4(), L = [], m = new THREE.Matrix4(); let n = 0;
  o.traverseVisible((q) => { const g = q.isMesh && q.geometry, p = g?.attributes.position; if (!p) return; const k = g.index ? g.index.count : p.count; L.push([q, g, p, k]); n += k; });
  const T = new Float32Array(n * 3); let i = 0;
  for (const [q, g, p, k] of L) { m.multiplyMatrices(inv, q.matrixWorld); const V = new Float32Array(p.count * 3); for (let j = 0; j < p.count; j++) { _v.fromBufferAttribute(p, j).applyMatrix4(m); V[j * 3] = _v.x; V[j * 3 + 1] = _v.y; V[j * 3 + 2] = _v.z; }
    for (let j = 0; j < k; j++) { const s = (g.index ? g.index.getX(j) : j) * 3; T[i++] = V[s]; T[i++] = V[s + 1]; T[i++] = V[s + 2]; } }
  return T;
}

const cross = (ax, az, bx, bz, px, pz) => (bx - ax) * (pz - az) - (bz - az) * (px - ax);
/** Normal of the plane a body stands on when it is put down as it is: the face of its lower hull below the centre of its weight. */
function footing(T) {
  let W = 0, cx = 0, cz = 0;
  for (let i = 0; i < T.length; i += 9) { _a.set(T[i + 3] - T[i], T[i + 4] - T[i + 1], T[i + 5] - T[i + 2]); _b.set(T[i + 6] - T[i], T[i + 7] - T[i + 1], T[i + 8] - T[i + 2]); const w = _a.cross(_b).length(); W += w; cx += w * (T[i] + T[i + 3] + T[i + 6]) / 3; cz += w * (T[i + 2] + T[i + 5] + T[i + 8]) / 3; }
  if (!W) return null; cx /= W; cz /= W;
  // a triangle around the centre, far away and high up; the point furthest below its plane takes the place of one corner until nothing is below
  let F = [0, 1, 2].map((k) => [cx + Math.cos(k * 2.0944) * 50, 50, cz + Math.sin(k * 2.0944) * 50]); const n = new THREE.Vector3();
  for (let it = 0; it < 48; it++) {
    n.crossVectors(_a.set(F[2][0] - F[0][0], F[2][1] - F[0][1], F[2][2] - F[0][2]), _b.set(F[1][0] - F[0][0], F[1][1] - F[0][1], F[1][2] - F[0][2])); if (n.y < 0) n.negate(); if (n.y < 1e-12) return null; n.normalize();
    const d = n.x * F[0][0] + n.y * F[0][1] + n.z * F[0][2]; let low = -2e-5, j = -1; for (let i = 0; i < T.length; i += 3) { const e = n.x * T[i] + n.y * T[i + 1] + n.z * T[i + 2] - d; if (e < low) { low = e; j = i; } }
    if (j < 0) break; const p = [T[j], T[j + 1], T[j + 2]]; let ok = false;
    for (let k = 0; k < 3; k++) { const A = F[(k + 1) % 3], B = F[(k + 2) % 3], s1 = cross(A[0], A[2], B[0], B[2], cx, cz), s2 = cross(B[0], B[2], p[0], p[2], cx, cz), s3 = cross(p[0], p[2], A[0], A[2], cx, cz); if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) { F = [p, A, B]; ok = true; break; } }
    if (!ok) break;
  }
  return F.some((f) => f[1] > 40) ? null : n;
}

/** Lays `o` (a child of `holder`) down at y = 0; tip: it may roll onto the points that carry it. Returns its triangles as it lies. */
export function layDown(holder, o, tip = true) {
  let T = trianglesOf(o); const n = tip && footing(T);
  if (n && n.y > 0.5) { const w = new THREE.Group(); w.quaternion.setFromUnitVectors(n, UP); holder.add(w); w.add(o); o = w; T = trianglesOf(o); }
  let y = Infinity; for (let i = 1; i < T.length; i += 3) if (T[i] < y) y = T[i]; if (!isFinite(y)) return T;
  y += 0.0008; o.position.y -= y; for (let i = 1; i < T.length; i += 3) T[i] -= y; return T;
}

const CELL = 0.008, PAD = 0.13;
const blur = (A, w, h, r) => { const B = new Float32Array(A.length), k = 1 / (2 * r + 1); for (let pass = 0; pass < 2; pass++) {
  for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x < w; x++) { if (x + r < w) s += A[y * w + x + r]; if (x - r - 1 >= 0) s -= A[y * w + x - r - 1]; if (x >= 0) B[y * w + x] = s * k; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += B[(y + r) * w + x]; if (y - r - 1 >= 0) s -= B[(y - r - 1) * w + x]; if (y >= 0) A[y * w + x] = s * k; } } } return A; };
/** Soft shadow on the floor under something at rest (triangles from layDown): dark and narrow where it touches, wide and faint where it is held up. */
export function contactShadow(T, strength = 1) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.length; i += 3) { if (T[i + 1] > 0.3) continue; x0 = Math.min(x0, T[i]); x1 = Math.max(x1, T[i]); z0 = Math.min(z0, T[i + 2]); z1 = Math.max(z1, T[i + 2]); }
  if (!(x1 > x0)) return null; x0 -= PAD; x1 += PAD; z0 -= PAD; z1 += PAD; const cell = Math.max(CELL, (x1 - x0) / 220, (z1 - z0) / 220), w = Math.ceil((x1 - x0) / cell), h = Math.ceil((z1 - z0) / cell), H = new Float32Array(w * h).fill(9);
  for (let i = 0; i < T.length; i += 9) {
    if (Math.min(T[i + 1], T[i + 4], T[i + 7]) > 0.3) continue;
    const e = Math.max(Math.abs(T[i] - T[i + 3]), Math.abs(T[i] - T[i + 6]), Math.abs(T[i + 3] - T[i + 6]), Math.abs(T[i + 2] - T[i + 5]), Math.abs(T[i + 2] - T[i + 8]), Math.abs(T[i + 5] - T[i + 8])), n = Math.max(1, Math.ceil(e / cell));
    for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const u = a / n, v = b / n, s = 1 - u - v, x = Math.floor((T[i] * s + T[i + 3] * u + T[i + 6] * v - x0) / cell), z = Math.floor((T[i + 2] * s + T[i + 5] * u + T[i + 8] * v - z0) / cell), y = T[i + 1] * s + T[i + 4] * u + T[i + 7] * v, j = z * w + x; if (y < H[j]) H[j] = y; }
  }
  const lay = (f, r) => blur(H.map((y) => (y > 8 ? 0 : Math.exp(-Math.max(0, y) / f))), w, h, Math.max(1, Math.round(r / cell))), A = lay(0.007, 0.007), B = lay(0.03, 0.02), C = lay(0.1, 0.05), D = new Uint8Array(w * h * 4);
  for (let j = 0; j < w * h; j++) D[j * 4 + 3] = Math.round(255 * strength * (1 - (1 - 0.7 * A[j]) * (1 - 0.5 * B[j]) * (1 - 0.35 * C[j])));
  const map = new THREE.DataTexture(D, w, h); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * cell, h * cell).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map, color: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.position.set(x0 + w * cell / 2, 0.003, z0 + h * cell / 2); m.renderOrder = 1; m.userData.contact = true; return m;
}
export function dropShadow(m) { m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); }

/** Height and slope of the floor for something about 0.4 m across at (x, z); at: highest y to look from. */
export function floorPlane(effects, x, at, z, r = 0.2) {
  const f = (a, b) => effects.floorAt(x + a, at, z + b, 2), c = f(0, 0), ok = (h) => Math.abs(h - c) < 0.08 + r * 0.7, d = (p, q) => (ok(p) && ok(q) ? (p - q) / (2 * r) : ok(p) ? (p - c) / r : ok(q) ? (c - q) / r : 0);
  const xp = f(r, 0), xm = f(-r, 0), zp = f(0, r), zm = f(0, -r), sx = d(xp, xm), sz = d(zp, zm); let y = c; if ([xp, xm, zp, zm].every(ok)) y = Math.max(c, (xp + xm + zp + zm) / 4);
  return { y, n: new THREE.Vector3(-sx, 1, -sz).normalize() };
}
