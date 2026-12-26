// ============================================================
// GREYZONE — steady picture (ちらつき止め).
//
// Blades, leaves, wires and fences thinner than a pixel blink on and off as the camera moves: each frame hits or misses them by chance.
// This pass finds where each point of the world was in the frame before and lets thin, contrasty detail settle over a few frames.
// Even surfaces keep their full sharpness (nothing is blended there), and what the frame before shows is never taken outside the
// range of the colours around the pixel now, so nothing drags behind people that move. World only: hands, guns, smoke and sparks come later.
// ============================================================
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FS = `
uniform sampler2D tNow, tOld, tDepth; uniform vec2 uPx; uniform mat4 uBack; uniform float uKeep; varying vec2 vUv;
vec3 T(vec3 c){ return c / (1.0 + max(max(c.r, c.g), c.b)); }
float L(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 now(vec2 o){ return T(max(vec3(0.0), min(texture2D(tNow, vUv + o * uPx).rgb, vec3(2e3)))); }
// sharp (Catmull-Rom) look-up in five taps: the picture does not go soft while it is carried along
vec3 old(vec2 uv){
  vec2 p = uv / uPx, c = floor(p - 0.5) + 0.5, f = p - c, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2;
  vec2 a = (c - 1.0) * uPx, b = (c + w2 / w12) * uPx, d = (c + 2.0) * uPx;
  vec4 s = vec4(texture2D(tOld, vec2(b.x, a.y)).rgb, 1.0) * w12.x * w0.y + vec4(texture2D(tOld, vec2(a.x, b.y)).rgb, 1.0) * w0.x * w12.y + vec4(texture2D(tOld, b).rgb, 1.0) * w12.x * w12.y + vec4(texture2D(tOld, vec2(d.x, b.y)).rgb, 1.0) * w3.x * w12.y + vec4(texture2D(tOld, vec2(b.x, d.y)).rgb, 1.0) * w12.x * w3.y;
  return max(vec3(0.0), s.rgb / s.a);
}
void main(){
  vec3 c = now(vec2(0.0)), lo = c, hi = c, m = c, q = c * c; float near = texture2D(tDepth, vUv).r; vec2 at = vec2(0.0);
  // the four corners tell as much as all eight neighbours (same flicker, same sharpness, measured) and cost half: these look-ups are what the pass is made of
  for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 || i == 2 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0); vec3 s = now(o); lo = min(lo, s); hi = max(hi, s); m += s; q += s * s; float d = texture2D(tDepth, vUv + o * uPx).r; if (d < near) { near = d; at = o; } }
  m /= 5.0; vec3 sd = sqrt(max(vec3(0.0), q / 5.0 - m * m)); lo = max(lo, m - 1.6 * sd); hi = min(hi, m + 1.6 * sd);
  vec4 h = uBack * vec4((vUv + at * uPx) * 2.0 - 1.0, near * 2.0 - 1.0, 1.0); vec2 uv = h.xy / h.w * 0.5 + 0.5 - at * uPx;
  float k = uKeep * step(0.0, h.w); if (any(lessThan(uv, uPx)) || any(greaterThan(uv, 1.0 - uPx))) k = 0.0;
  k *= smoothstep(0.10, 0.34, (L(sd) * 2.0) / (L(m) + 0.02));                    // only where neighbouring pixels differ a lot
  gl_FragColor = vec4(k > 0.004 ? mix(c, clamp(old(uv), lo, hi), k) : c, texture2D(tNow, vUv).a);      // alpha says how wet the floor is (src/fx/wet.js): hand it on
}`;
const COPY = 'uniform sampler2D tOld; varying vec2 vUv; void main(){ vec4 c = texture2D(tOld, vUv); gl_FragColor = vec4(c.rgb / max(1e-3, 1.0 - max(max(c.r, c.g), c.b)), c.a); }';

const _m = new THREE.Matrix4();
export class SteadyPass extends Pass {
  constructor(cam, worldPass) {
    super(); this.needsSwap = false; this.cam = cam; this.world = worldPass; this.fresh = true; this.tau = 0.10;
    const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = new THREE.WebGLRenderTarget(4, 4, o);
    const base = { vertexShader: VS, depthTest: false, depthWrite: false, blending: THREE.NoBlending };
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ ...base, fragmentShader: FS, uniforms: { tNow: { value: null }, tOld: { value: null }, tDepth: { value: null }, uPx: { value: new THREE.Vector2() }, uBack: { value: new THREE.Matrix4() }, uKeep: { value: 0 } } }));
    this.copy = new FullScreenQuad(new THREE.ShaderMaterial({ ...base, fragmentShader: COPY, uniforms: { tOld: { value: null } } }));
    this.vp = new THREE.Matrix4(); this.last = new THREE.Vector3();
  }
  setSize(w, h) { this.a.setSize(w, h); this.b.setSize(w, h); this.fresh = true; }
  render(r, _w, rb, dt) {
    const D = this.world.target?.depthTexture; if (!D) { this.fresh = true; return; } const u = this.mix.material.uniforms, cam = this.cam, P = cam.matrixWorld.elements, d = Math.hypot(P[12] - this.last.x, P[13] - this.last.y, P[14] - this.last.z);
    const t = performance.now(); if (this.fresh || d > 2.5 || t - (this.at || 0) > 400) this.fresh = true; this.at = t; this.last.set(P[12], P[13], P[14]);      // jumped, or was switched off for a while: nothing to carry over
    u.uKeep.value = this.fresh ? 0 : Math.min(0.9, Math.max(0.5, Math.exp(-(dt || 1 / 60) / this.tau))); this.fresh = false;
    _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); u.uBack.value.copy(_m).invert().premultiply(this.vp); this.vp.copy(_m);
    u.tNow.value = rb.texture; u.tOld.value = this.a.texture; u.tDepth.value = D; u.uPx.value.set(1 / rb.width, 1 / rb.height);
    r.setRenderTarget(this.b); this.mix.render(r); this.copy.material.uniforms.tOld.value = this.b.texture; r.setRenderTarget(rb); this.copy.render(r);
    const s = this.a; this.a = this.b; this.b = s;
  }
}
