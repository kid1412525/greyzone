// ============================================================
// GREYZONE — light in the air: the soft glow round lamps where it is damp or dusty (all maps).
// The light a point lamp scatters towards the eye along a line of sight has a closed form, so there is nothing to march and nothing to flicker.
//   world.haze = (eye, out) => k      fills out with { p: [x, y, z], c: [r, g, b], I, d: [x, y, z] | null, r } — the lamps that burn near the eye —
//                                     and returns how thick the air is (0 = clear); asked four times a second. Up to 10 lamps count.
// Drawn at half size into the smoke layer (puffs.js FXPass), before the smoke.
// ============================================================
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const N = 10, v4 = () => Array.from({ length: N }, () => new THREE.Vector4());
export class Haze {
  constructor() {
    this.on = true; this.t = 0; this.list = []; this.k = 0; this.n = 0; this.last = 0; this.cur = new Map();
    this.U = { tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uN: { value: 0 }, uP: { value: v4() }, uC: { value: v4() }, uD: { value: v4() } };
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.U, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform highp sampler2D tDepth; uniform mat4 uInv; uniform vec3 uEye; uniform int uN; uniform vec4 uP[${N}], uC[${N}], uD[${N}]; varying vec2 vUv;
      void main() {
        float z = texture2D(tDepth, vUv).r; vec4 h = uInv * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); vec3 r = h.xyz / h.w - uEye; float T = length(r); r /= T; T = min(T, 60.0); vec3 s = vec3(0.0);
        for (int i = 0; i < ${N}; i++) { if (i >= uN) break; vec3 o = uEye - uP[i].xyz; float b = dot(o, r), q2 = max(0.0, dot(o, o) - b * b), w = 1.0 - q2 / (uC[i].w * uC[i].w); if (w <= 0.0) continue; float q = sqrt(q2 + 0.030), A = (atan((T + b) / q) - atan(b / q)) / q;
          if (uD[i].w > 0.5) { float f = 0.0, tc = clamp(-b, 0.0, T); for (int j = -1; j <= 1; j++) { vec3 v = o + r * clamp(tc + float(j) * (q * 1.1 + 0.15), 0.0, T); f += clamp(dot(v, uD[i].xyz) / (length(v) + 0.05) * 1.15 + 0.12, 0.0, 1.0); } A *= f / 3.0; }
          s += uC[i].rgb * A * w * w; }
        gl_FragColor = vec4(s, 0.0);
      }` }));
  }
  /** Choose the lamps, let them come and go softly. Returns true when there is something to draw. */
  prepare(game, cam, depth) {
    const W = game.world; if (!this.on || !W?.haze) { this.cur.clear(); return false; } const now = game.time || 0, dt = Math.min(0.1, Math.max(0, now - this.last)); this.last = now; const e = this.U.uEye.value.setFromMatrixPosition(cam.matrixWorld);
    this.t -= dt; if (this.t <= 0 || !this.cur.size) { this.t = 0.25; const L = this.list; L.length = 0; this.k = W.haze(e, L) || 0; for (const l of L) l.w_ = l.I / ((l.p[0] - e.x) ** 2 + (l.p[1] - e.y) ** 2 + (l.p[2] - e.z) ** 2 + 6); L.sort((a, b) => b.w_ - a.w_); if (L.length > N - 2) L.length = N - 2; }
    for (const l of this.list) if (!this.cur.has(l.key ?? l) && this.cur.size < N) this.cur.set(l.key ?? l, { l, a: 0 }); let n = 0; const f = 1 - Math.exp(-dt * 5);
    for (const [k, c] of this.cur) { const now_ = this.list.find((l) => (l.key ?? l) === k); if (now_) c.l = now_; c.a += ((now_ ? this.k * now_.I : 0) - c.a) * f; if (!now_ && c.a < 1e-4) { this.cur.delete(k); continue; } const { p, c: q, d, r } = c.l; this.U.uP.value[n].set(p[0], p[1], p[2], 0); this.U.uC.value[n].set(q[0] * c.a, q[1] * c.a, q[2] * c.a, r || 10); if (d) this.U.uD.value[n].set(d[0], d[1], d[2], 1); else this.U.uD.value[n].set(0, 0, 0, 0); n++; }
    this.U.uN.value = this.n = n; if (!n) return false; this.U.tDepth.value = depth; this.U.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); return true;
  }
  render(renderer) { this.quad.render(renderer); }
  dispose() { this.quad.material.dispose(); this.quad.dispose(); }
}
