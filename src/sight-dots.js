// ============================================================
// GREYZONE — the luminous point on a front sight (照星の明点), two more beside the notch of a pistol.
// A model may bring its own (material `trit`). For one that does not, the face that looks at the eye is found once per loaded model and a small disc is laid on it.
// ============================================================
import * as THREE from 'three';

const R = 0.0009, LOW = 0.0014, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), ray = new THREE.Ray(), hit = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

/** Triangles (gun space) of the parts in `nodes` that a line straight ahead at one of `xs`, y0…y1, z0…z1 can meet. */
function near(group, nodes, xs, y0, y1, z0, z1) {
  const out = []; group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert();
  for (const n of nodes) n?.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return; const P = o.geometry.attributes.position, I = o.geometry.index, N = I ? I.count : P.count; m.multiplyMatrices(inv, o.matrixWorld);
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const B = o.geometry.boundingBox.clone().applyMatrix4(m); if (B.max.y < y0 || B.min.y > y1 || B.max.z < z0 || B.min.z > z1) return;
    const V = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) a.fromBufferAttribute(P, i).applyMatrix4(m).toArray(V, i * 3);
    for (let i = 0; i < N; i += 3) {
      const p = 3 * (I ? I.getX(i) : i), q = 3 * (I ? I.getX(i + 1) : i + 1), r = 3 * (I ? I.getX(i + 2) : i + 2);
      if (Math.max(V[p + 1], V[q + 1], V[r + 1]) < y0 || Math.min(V[p + 1], V[q + 1], V[r + 1]) > y1 || Math.max(V[p + 2], V[q + 2], V[r + 2]) < z0 || Math.min(V[p + 2], V[q + 2], V[r + 2]) > z1) continue;
      const lo = Math.min(V[p], V[q], V[r]), hi = Math.max(V[p], V[q], V[r]); if (xs.some((x) => lo <= x + R && hi >= x - R)) out.push([V.slice(p, p + 3), V.slice(q, q + 3), V.slice(r, r + 3), o]);
    }
  });
  return out;
}
/** First surface met from (x, y, z) straight ahead: [z, mesh]. */
function look(T, x, y, z) {
  let best = null; ray.origin.set(x, y, z); ray.direction.set(0, 0, -1);
  for (const [p, q, r, o] of T) if (ray.intersectTriangle(a.fromArray(p), b.fromArray(q), c.fromArray(r), true, hit) && (!best || hit.z > best[0])) best = [hit.z, o];
  return best;
}
/** A disc fits at (x, y) when the face there is even enough (it may lean back like a ramp): [x, y, z, slope, mesh, radius]. */
function spot(T, x, y, z, r) {
  const k = 0.7 * r, C = look(T, x, y, z), U = look(T, x, y + k, z), D = look(T, x, y - k, z), W = look(T, x - k, y, z), E = look(T, x + k, y, z); if (!C || !U || !D || !W || !E) return null;
  const s = (U[0] - D[0]) / (2 * k); return Math.abs(s) > 2 || Math.abs(W[0] - E[0]) > 0.0003 || Math.abs(U[0] + D[0] - 2 * C[0]) > 0.0003 ? null : [x, y, Math.max(C[0], (U[0] + D[0]) / 2, W[0], E[0]) + 0.00006, s, C[1], r];
}

function find(G, pistol, low) {
  const y = G.sightY, z = G.sightZ - 0.06, out = [], parts = [G.sight, G.slide, G.barrel, G.body];
  const T = near(G.group, parts, [0], y - 0.006, y + 0.002, -2, z); let tip = null; for (let h = y + 0.0015; h > y - 0.0025 && tip === null; h -= 0.0001) if (look(T, 0.0001, h, z)) tip = h;
  if (tip === null) return out; const f = spot(T, 0, tip - low, z, R * Math.min(1.1, Math.max(0.5, (z + (pistol ? 0.45 : 0.19) - (look(T, 0, tip - LOW, z)?.[0] ?? z - 0.3)) / 0.52))); if (f) out.push(f); else return out;
  if (pistol) { const S = near(G.group, parts, [-0.0048, 0.0048], y - 0.005, y, G.sightZ - 0.02, G.sightZ + 0.02), p = [-0.0048, 0.0048].map((x) => spot(S, x, y - 0.0025, G.sightZ + 0.03, R)); if (p[0] && p[1]) out.push(...p); }
  return out;
}

export function sightDots(G, src, mat, pistol, low = LOW) {
  let own = false; G.group.traverse((o) => { own ||= o.material === mat; }); if (own) return;
  const L = (src.userData.dots ||= find(G, pistol, low).map(([x, y, z, s, o, r]) => [x, y, z, s, r, G.slide && inside(o, G.slide) ? 'slide' : G.sight && inside(o, G.sight) ? 'sight' : G.barrel && inside(o, G.barrel) ? 'barrel' : 'group']));
  for (const [x, y, z, s, r, n] of L) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(r, 14), mat), to = G[n]; d.position.set(x, y, z); d.quaternion.setFromUnitVectors(Z, a.set(0, -s, 1).normalize());
    to.updateWorldMatrix(true, false); d.applyMatrix4(m.copy(to.matrixWorld).invert().multiply(G.group.matrixWorld)); d.name = 'sight_dot'; to.add(d);
  }
}
const inside = (o, p) => { for (; o; o = o.parent) if (o === p) return true; return false; };
