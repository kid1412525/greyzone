// Rocketbox avatar (FBX) -> welded triangles per material, split into connected pieces.
// Every avatar of the library has the same skeleton in the same rest pose, so pieces of different avatars fit together.
import * as THREE from 'three';
import { loadFBX } from './fbx.mjs';
export function readAvatar(file) {
  const g = loadFBX(file); g.updateMatrixWorld(true); let mesh = null; g.traverse((o) => { if (o.isSkinnedMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  const G = mesh.geometry, A = G.attributes, mats = [].concat(mesh.material).map((m) => m.name), n = A.position.count, bones = mesh.skeleton.bones.map((b) => b.name), mat = new Uint8Array(n / 3); for (const q of G.groups) for (let i = q.start / 3; i < (q.start + q.count) / 3; i++) mat[i] = q.materialIndex;
  // weld identical corners (position, normal, uv, material)
  const key = new Map(), idx = new Uint32Array(n), src = []; for (let i = 0; i < n; i++) { const p = A.position, m = A.normal, u = A.uv, k = [p.getX(i).toFixed(3), p.getY(i).toFixed(3), p.getZ(i).toFixed(3), m.getX(i).toFixed(2), m.getY(i).toFixed(2), m.getZ(i).toFixed(2), u.getX(i).toFixed(4), u.getY(i).toFixed(4), mat[(i / 3) | 0]].join(); let v = key.get(k); if (v === undefined) { v = src.length; src.push(i); key.set(k, v); } idx[i] = v; }
  const V = src.length, pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), uv = new Float32Array(V * 2), si = new Uint16Array(V * 4), sw = new Float32Array(V * 4);
  src.forEach((i, v) => { for (let k = 0; k < 3; k++) { pos[v * 3 + k] = A.position.array[i * 3 + k] / 100; nor[v * 3 + k] = A.normal.array[i * 3 + k]; } uv[v * 2] = A.uv.array[i * 2]; uv[v * 2 + 1] = A.uv.array[i * 2 + 1]; for (let k = 0; k < 4; k++) { si[v * 4 + k] = A.skinIndex.array[i * 4 + k]; sw[v * 4 + k] = A.skinWeight.array[i * 4 + k]; } });
  // connected pieces: union by welded position, per material
  const par = new Int32Array(V).map((_, i) => i), find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, un = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; }, at = new Map();
  const vm = new Uint8Array(V); for (let t = 0; t < n / 3; t++) for (let k = 0; k < 3; k++) vm[idx[t * 3 + k]] = mat[t];
  for (let v = 0; v < V; v++) { const k = [pos[v * 3].toFixed(4), pos[v * 3 + 1].toFixed(4), pos[v * 3 + 2].toFixed(4), vm[v]].join(); const o = at.get(k); if (o === undefined) at.set(k, v); else un(v, o); }
  for (let t = 0; t < n / 3; t++) { un(idx[t * 3], idx[t * 3 + 1]); un(idx[t * 3], idx[t * 3 + 2]); }
  const pieces = new Map(); for (let t = 0; t < n / 3; t++) { const r = find(idx[t * 3]); let p = pieces.get(r); if (!p) pieces.set(r, p = { mat: mats[mat[t]], tris: [], lo: [9, 9, 9], hi: [-9, -9, -9], bones: {} }); p.tris.push(t); for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; for (let q = 0; q < 3; q++) { p.lo[q] = Math.min(p.lo[q], pos[v * 3 + q]); p.hi[q] = Math.max(p.hi[q], pos[v * 3 + q]); } for (let q = 0; q < 4; q++) if (sw[v * 4 + q] > 0.3) { const b = bones[si[v * 4 + q]]; p.bones[b] = (p.bones[b] || 0) + 1; } } }
  const world = new Map(); const w = new THREE.Vector3(), q = new THREE.Quaternion(); g.traverse((o) => { if (o.isBone) { o.getWorldPosition(w); o.getWorldQuaternion(q); world.set(o.name, { p: w.toArray().map((v) => v / 100), q: q.toArray(), parent: o.parent?.isBone ? o.parent.name : null }); } });
  return { mats, bones, V, pos, nor, uv, si, sw, idx, tris: n / 3, mat, pieces: [...pieces.values()].sort((a, b) => b.tris.length - a.tris.length), world };
}
