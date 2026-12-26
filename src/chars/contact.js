// GREYZONE — people: the shade under shoes and lying bodies. Lamps without shadows and the open sky leave none, and without it people seem to hover. One draw call for everybody.
import * as THREE from 'three';
import { B } from './rig.js';
const MAX = 96, V3 = THREE.Vector3, _m = new THREE.Matrix4(), _p = new V3(), _q = new V3(), _r = new V3(), _s = new V3(), _y = new V3(0, 1, 0), _z = new V3();
export class Contact {
  constructor(group) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); this.k = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); this.k.setUsage(THREE.DynamicDrawUsage); g.setAttribute('k', this.k);
    const m = this.m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute float k; varying vec3 v; void main() { v = vec3(position.xz, k); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 v; void main() { float d = 1.0 - min(1.0, dot(v.xy, v.xy)); gl_FragColor = vec4(0.0, 0.0, 0.0, v.z * d * d); }' }), MAX);
    m.name = 'contact'; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.userData.noLV = true; m.renderOrder = -1; m.count = 0; group.add(m);
  }
  /** x, y, z: middle on the ground; dx, dz: direction of the long side; a: half length, b: half width; k: darkness 0..1. */
  put(x, y, z, dx, dz, a, b, k) { if (this.n >= MAX || k < 0.02) return; const l = Math.hypot(dx, dz) || 1; _z.set(dx / l, 0, dz / l); _r.crossVectors(_y, _z); _m.makeBasis(_r.multiplyScalar(b), _s.copy(_y), _z.multiplyScalar(a)); _m.setPosition(x, y + 0.012, z); this.m.setMatrixAt(this.n, _m); this.k.array[this.n++] = k; }
  /** Once per frame, after everybody has been posed. */
  frame(bots, camera, low) {
    this.n = 0; if (!low) for (const b of bots) {
      const v = b.v; if (!v || b.rank > 23 || !b.m.root.visible) continue; const d = camera.position.distanceTo(b.pos), f = Math.min(1, (62 - d) / 16); if (f <= 0) continue; const s = b.m.root.scale.x;
      if (v.rag) { for (const [i, a, w, k] of [[0, 0.40, 0.26, 0.55], [3, 0.42, 0.30, 0.60], [5, 0.20, 0.17, 0.5]]) { v.world(i, _p); v.world(i === 5 ? 3 : i ? 0 : 3, _q); const g = (v.rag.g?.[i === 5 ? 4 : i ? 2 : 0] ?? 0) * s + (b.fell?.y ?? b.pos.y), h = _p.y - g; this.put(_p.x, g, _p.z, _q.x - _p.x, _q.z - _p.z, a * s, w * s, k * f * Math.max(0, 1 - Math.max(0, h - 0.16) / 0.5)); } continue; }
      const F = [B.lFoot, B.rFoot].map((i, n) => { const p = v.world(i, n ? _q : _p); return [p.x, p.y - 0.105 * s, p.z]; }), T = [B.lToe, B.rToe].map((i) => { const p = v.world(i, _s); return [p.x, p.z]; }), lo = Math.min(F[0][1], F[1][1]);
      for (let i = 0; i < 2; i++) { const [x, y, z] = F[i], lift = y - lo, dx = T[i][0] - x, dz = T[i][1] - z, l = Math.hypot(dx, dz) || 1, step = lift < 0.24 && b.vel.lengthSq() < 0.05; this.put(x + dx / l * 0.055, step ? y : lo, z + dz / l * 0.055, dx, dz, 0.215 * s, 0.115 * s, 0.72 * f * (step ? 1 : Math.max(0, 1 - lift / 0.16))); }
      this.put((F[0][0] + F[1][0]) / 2, lo, (F[0][2] + F[1][2]) / 2, F[1][0] - F[0][0], F[1][2] - F[0][2], 0.50 * s, 0.40 * s, 0.34 * f);
    }
    this.m.count = this.n; if (this.n) { this.m.instanceMatrix.needsUpdate = true; this.k.needsUpdate = true; }
  }
  dispose() { this.m.geometry.dispose(); this.m.material.dispose(); this.m.removeFromParent(); }
}
