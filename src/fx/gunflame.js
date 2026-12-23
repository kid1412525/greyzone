// ============================================================
// GREYZONE — muzzle flame of the gun in the player's hands (view scene, weapons.js).
// A long flame along the barrel (turns about its axis to face the eye) and a burst seen end-on; pictures of real shots
// (flash.webp), a new pair for every round, gone after two or three frames. Suppressed guns have none.
// ============================================================
import * as THREE from 'three';
import { fxTexture } from './puffs.js';
import { flameOf } from '../effects.js';
import { rand } from '../utils.js';

const VS = `
  uniform vec4 uA; uniform float uRoll; varying vec2 vUv;           // uA: length, width, 1 = seen end-on, distance ahead of the muzzle
  void main() {
    vUv = position.xy + vec2(0.0, 0.5); vec3 o = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, d = normalize((modelViewMatrix * vec4(0.0, 0.0, -1.0, 0.0)).xyz); vec3 p;
    if (uA.z < 0.5) { vec3 s = cross(d, o); float l = length(s); s = l > 1e-5 ? s / l : vec3(1.0, 0.0, 0.0); p = o + d * position.x * uA.x + s * position.y * uA.y; }
    else { vec2 q = vec2(position.x - 0.5, position.y); float c = cos(uRoll), e = sin(uRoll); p = o + d * uA.w + vec3(q.x * c - q.y * e, q.x * e + q.y * c, 0.0) * uA.x; }
    gl_Position = projectionMatrix * vec4(p, 1.0);
  }`;
const FS = 'uniform sampler2D t; uniform vec3 uCell; varying vec2 vUv; void main() { vec2 a = (uCell.xy + clamp(vUv, 0.01, 0.99)) * 0.25; a.y = a.y - 0.5 * uCell.y + 0.75; gl_FragColor = vec4(texture2D(t, a).rgb * vec3(1.0, 0.76, 0.47) * uCell.z, 1.0); }';

export class GunFlame {
  constructor() {
    this.group = new THREE.Group(); this.group.visible = false; this.t = 0; this.dur = 0.045; this.k = 1; this.warm = 4; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.q = [0, 1].map((end) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { t: { value: fxTexture('flash', true) }, uA: { value: new THREE.Vector4(0.4, 0.4, end, 0.05) }, uRoll: { value: 0 }, uCell: { value: new THREE.Vector3() } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); m.frustumCulled = false; m.renderOrder = 5; this.group.add(m); return m; });
  }
  /** f: 0.55 … 1, smaller and dimmer for fast guns. */
  fire(cls, f = 1) {
    const F = flameOf(cls), [side, end] = this.q, cell = (m, r, k) => { const c = Math.floor(rand(r[0], r[1] + 1)); m.material.uniforms.uCell.value.set(c % 4, Math.floor(c / 4), k); m.userData.k = k; }, L = F[2] * rand(0.8, 1.2) * (0.6 + 0.4 * f) * (F[2] > 0.6 ? 0.62 : 0.8); this.t = this.dur = f < 1 ? 0.034 : 0.046; this.group.visible = true;
    cell(side, F[0], (F[2] > 0.6 ? 4.5 : 9) * F[3] * f); cell(end, F[1], (F[2] > 0.6 ? 3.6 : 8) * F[3] * f); side.material.uniforms.uA.value.set(L, L * rand(0.8, 1), 0, 0); end.material.uniforms.uA.value.set(L * rand(0.7, 1), 0, 1, 0.04); end.material.uniforms.uRoll.value = rand(0, 6.283);
  }
  update(dt) {
    if (this.warm > 0) { this.warm--; this.group.visible = this.warm > 0; for (const m of this.q) m.material.uniforms.uCell.value.z = 0; }      // drawn black for a few frames: its shader exists before the first shot
    if (this.t <= 0) return; this.t -= dt; if (this.t <= 0) { this.group.visible = false; return; }
    const q = this.t / this.dur; for (const m of this.q) m.material.uniforms.uCell.value.z = m.userData.k * (0.35 + 0.65 * q);
  }
}
