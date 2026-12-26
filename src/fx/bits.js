// ============================================================
// GREYZONE — battle effects: small solid things that fly, bounce and come to rest — chips of concrete, wood splinters,
// glass, metal flakes, clods, and spent cases (real sizes: 9×19, 5.56×45, 7.62×51, 8.6×70, 12 gauge).
// One instanced mesh per shape, lit by the world like everything else.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rand } from '../utils.js';

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _ax = new THREE.Vector3(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);

/** Broken piece: a low icosahedron with its corners pushed in and out, flattened, flat shaded. */
function shard(seed, fx, fy, fz) {
  let a = seed * 9301 + 49297; const R = () => ((a = (a * 9301 + 49297) % 233280) / 233280); const g = new THREE.IcosahedronGeometry(0.5, 0), P = g.attributes.position, K = new Map();
  for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`; if (!K.has(k)) K.set(k, [0.6 + 0.65 * R(), 0.6 + 0.65 * R(), 0.6 + 0.65 * R()]); const v = K.get(k); P.setXYZ(i, P.getX(i) * v[0] * fx, P.getY(i) * v[1] * fy, P.getZ(i) * v[2] * fz); }
  g.computeVertexNormals(); g.deleteAttribute('uv'); return g;
}
const paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
/** Bottle-neck / straight case, axis = y, unit: metres. L length, b body radius, n neck radius, s shoulder start, e end of shoulder (shares of L). */
function brass(L, b, n, s, e, open = 0) {      // open: how clearly the mouth stands open (a long case seen from afar is taken for a round with its bullet otherwise)
  const rim = L * 0.03, v = (x, y) => new THREE.Vector2(x, y - L / 2), pts = [v(0, 0.0004), v(b * 0.42, 0), v(b * 0.5, 0.0003), v(b * 0.98, 0), v(b * 1.02, rim * 0.5), v(b * 1.02, rim), v(b * 0.86, rim * 1.5), v(b * 0.88, rim * 2.4), v(b, rim * 3.2)]; if (s < 1) pts.push(v(b * 0.97, L * s), v(n, L * e)); pts.push(v(n, L), v(n * (0.88 + 0.03 * open), L)); const out = new THREE.LatheGeometry(pts, 12), inn = new THREE.LatheGeometry(open ? [v(n * 0.91, L), v(n * 0.89, L - 0.0012), v(n * 0.86, L * 0.90), v(0, L * 0.89)] : [v(n * 0.88, L), v(n * 0.86, L * 0.72), v(0, L * 0.7)], 12);
  return mergeGeometries([paint(out.toNonIndexed(), '#ffffff'), paint(inn.toNonIndexed(), open ? '#060505' : '#1c1712')]);
}
function hull() {
  const L = 0.062, r = 0.0102, v = (x, y) => new THREE.Vector2(x, y - L / 2); return mergeGeometries([paint(new THREE.LatheGeometry([v(0, 0.0005), v(r * 0.3, 0), v(r * 1.08, 0), v(r * 1.08, 0.0016), v(r, 0.0022), v(r * 1.01, 0.016), v(r * 0.985, 0.0162)], 14).toNonIndexed(), '#c8a45a'), paint(new THREE.LatheGeometry([v(r * 0.985, 0.0162), v(r * 0.985, L * 0.97), v(r * 1.05, L), v(r * 0.86, L), v(r * 0.82, L * 0.6), v(0, L * 0.58)], 14).toNonIndexed(), '#8e1712')]);
}

const SHAPES = {
  chip: { geo: () => mergeGeometries([shard(3, 1, 0.55, 0.8)]), max: 220, mat: { roughness: 0.95, metalness: 0, flatShading: true } },
  sliver: { geo: () => mergeGeometries([shard(11, 0.16, 0.10, 1.25)]), max: 120, mat: { roughness: 0.9, metalness: 0, flatShading: true } },
  flake: { geo: () => mergeGeometries([shard(23, 0.9, 0.06, 0.55)]), max: 60, mat: { roughness: 0.42, metalness: 0.8, flatShading: true } },
  glass: { geo: () => mergeGeometries([shard(31, 1, 0.07, 0.62)]), max: 160, mat: { roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.5, flatShading: true } },
  c9: { geo: () => brass(0.0192, 0.0049, 0.0048, 1, 1), max: 40, brass: true }, c556: { geo: () => brass(0.0447, 0.0048, 0.0032, 0.78, 0.865), max: 48, brass: true }, c762: { geo: () => brass(0.0512, 0.0060, 0.0044, 0.76, 0.86), max: 36, brass: true }, c84: { geo: () => brass(0.0692, 0.0075, 0.0049, 0.785, 0.835, 1), max: 24, brass: true, rough: 0.36, tint: '#cb9c55' }, c12: { geo: hull, max: 24, brass: true },
};
/** A spent case glints, it does not shine: whatever the sun does on it stays under a white wall in the sun, so no halo grows round it. */
const calm = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '{ float hi = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); outgoingLight *= 0.75 / max(0.75, hi); }\n#include <opaque_fragment>'); };
export const CASE_OF = { '9x19': 'c9', '11m': 'c9', '5.56': 'c556', '6.8': 'c762', '7.62': 'c762', '8.4': 'c84', '12g': 'c12' };
const CASE_K = { '11m': 1.45, '6.8': 0.98 };

export class Bits {
  constructor(scene, audio) { this.scene = scene; this.audio = audio; this.S = {}; this.grav = 9.8; for (const k in SHAPES) this.shape(k); }   // all at once: their shaders are ready before the first shot
  shape(k) {
    let s = this.S[k]; if (s) return s; const D = SHAPES[k], g = D.geo(), mat = D.brass ? new THREE.MeshStandardMaterial({ color: D.tint || '#d9b266', vertexColors: true, metalness: k === 'c12' ? 0.25 : 0.95, roughness: D.rough || (k === 'c12' ? 0.5 : 0.27) }) : new THREE.MeshStandardMaterial({ color: '#ffffff', ...D.mat }); if (D.brass) mat.onBeforeCompile = calm;
    const m = new THREE.InstancedMesh(g, mat, D.max); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (!D.brass) m.setColorAt(0, _c.set(1, 1, 1)); this.scene.add(m); return (this.S[k] = { m, L: [], i: 0, max: D.max, brass: !!D.brass, dirty: false });
  }
  /** Throw one piece. size: scale (chips: metres across; cases: 1), gy: floor below it. */
  toss(k, x, y, z, vx, vy, vz, size, col, gy, life = 4) {
    const S = this.shape(k), o = { x, y, z, vx, vy, vz, size, q: new THREE.Quaternion().setFromAxisAngle(_ax.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), rand(0, 6.28)), ax: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), w: rand(8, 34), g: this.grav, gy, t: 0, life, rest: false, n: 0, k };
    let i; if (S.L.length < S.max) { i = S.L.length; S.L.push(o); S.m.count = S.L.length; } else { i = S.i; S.i = (S.i + 1) % S.max; S.L[i] = o; } if (!S.brass) { S.m.setColorAt(i, _c.setRGB(col[0], col[1], col[2])); S.m.instanceColor.needsUpdate = true; } S.dirty = true; return o;
  }
  casing(pos, vel, caliber) { const k = CASE_OF[caliber] || 'c556', o = this.toss(k, pos.x, pos.y, pos.z, vel.x, vel.y, vel.z, CASE_K[caliber] || 1, null, -1e4, 40); o.w = rand(14, 30); o.case = true; o.hide = 0.026; return o; }      // the flame is out before the case is
  clear() { for (const k in this.S) { const S = this.S[k]; S.L.length = 0; S.i = 0; S.m.count = 0; } }

  update(dt, phys) {
    for (const k in this.S) {
      const S = this.S[k], L = S.L; let live = false;
      for (let i = 0; i < L.length; i++) {
        const o = L[i]; if (o.gone) continue; o.t += dt; if (o.t > o.life + 0.6) { o.gone = true; S.m.setMatrixAt(i, _m.makeScale(0, 0, 0)); live = true; continue; } if (o.rest && o.t < o.life) continue; live = true;
        if (!o.rest) {
          o.vy -= o.g * dt; if (o.g > 3) { const d = Math.exp(-(o.case ? 0.15 : 0.6) * dt); o.vx *= d; o.vz *= d; } o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; _q.setFromAxisAngle(o.ax, o.w * dt); o.q.premultiply(_q); if (o.case && phys && o.vy < 0) { o.gy = phys.groundAt(o.x, o.z, 0.01, o.y + 0.06, 0.1); if (this.skin) o.gy = this.skin(o.x, o.z, o.gy); }
          const r = o.case ? (k === 'c12' ? 0.0105 : 0.0055) * o.size : o.size * 0.22;
          if (o.vy < 0 && o.y < o.gy + r) {
            o.y = o.gy + r; const v = -o.vy; o.n++; if (o.case && o.n === 1 && v > 1) this.audio?.sfx('casing', { pos: { x: o.x, y: o.y, z: o.z }, shell: k === 'c12', rifle: k !== 'c12' && k !== 'c9' }); o.vy = v * (o.case ? 0.36 : 0.26); const j = (o.case ? 0.7 : 0.25) * Math.min(1, v * 0.3); o.vx = o.vx * 0.55 + rand(-j, j); o.vz = o.vz * 0.55 + rand(-j, j); o.w *= 0.6; o.ax.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
            if (o.vy < 0.45) { if (o.case) { _ax.set(0, 1, 0).applyQuaternion(o.q); _ax.y = 0; if (_ax.lengthSq() < 1e-4) _ax.set(1, 0, 0); o.q.setFromUnitVectors(UP, _ax.normalize()); } else { o.q.setFromAxisAngle(UP, rand(0, 6.28)); } o.rest = true; }
          }
        }
        const s = o.t < o.hide ? 0 : o.size * (o.t > o.life ? Math.max(0, 1 - (o.t - o.life) / 0.6) : 1); S.m.setMatrixAt(i, _m.compose(_p.set(o.x, o.y, o.z), o.q, _s.setScalar(s)));
      }
      if (live || S.dirty) { S.m.instanceMatrix.needsUpdate = true; S.dirty = false; }
    }
  }
}
