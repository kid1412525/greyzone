// ============================================================
// GREYZONE — light on the gun, the hands and everything that moves: the place they are in, not a photo studio (all maps).
//   RoomEnv    one small filtered environment cube that changes softly from room to room (pictures of the rooms: wet.js Probes);
//              the walls stand at their true distance, so a lamp slides over the metal while one walks past it
//   GunLight   the lamp — or the sun — that counts most where the player stands: direction, colour and strength for the gun's own light
// The gun has a scene and a camera of its own: world directions are turned into the view every frame.
// ============================================================
import * as THREE from 'three';
import { OCT_GLSL } from './wet.js';

const SIZE = 256, LODS = 6;      // the layout of three.js' own filtered cubes: changing the source never rebuilds a shader
const ROUGH = Array.from({ length: LODS }, (_, l) => 1 - Math.sqrt(1 - l / (LODS - 1))), PICK = [0, 0.2, 1.1, 2.3, 3.3, 4.5];      // roughness of each level · where to read a 192² room picture for it
const VERT = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const blend = { side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

export class RoomEnv {
  /** step: how far one walks before the picture is worked out again. */
  constructor(step = 0.3) {
    this.step2 = step * step; this.rt = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false });
    for (let l = 0; l < LODS; l++) this.rt.texture.mipmaps.push({ width: SIZE >> l, height: SIZE >> l }); this.rt.texture.name = 'RoomEnv'; this.rt.texture.isPMREMTexture = true;
    this.cam = new THREE.CubeCamera(0.1, 20, this.rt); this.box = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5)); this.box.frustumCulled = false; this.age = new Float32Array(LODS).fill(1e3); this.lod = 0; this.src = null; this.lay = -1; this.eye = new THREE.Vector3(1e9, 0, 0); this.busy = 0;
    this.U = { tP: { value: null }, tB: { value: null }, uLay: { value: 0 }, uEye: { value: new THREE.Vector3() }, uA: { value: 1 }, uR: { value: 0 }, uLod: { value: 0 }, tO: { value: null } };
    this.room = new THREE.ShaderMaterial({ ...blend, uniforms: this.U, vertexShader: VERT, fragmentShader: `uniform highp sampler2DArray tP; uniform highp sampler2D tB; uniform float uLay, uA, uR, uLod; uniform vec3 uEye; varying vec3 vD;${OCT_GLSL}
      void main() {
        int k = int(uLay + 0.5); vec3 n = normalize(vD), b0 = texelFetch(tB, ivec2(0, k), 0).xyz, b1 = texelFetch(tB, ivec2(1, k), 0).xyz, c = texelFetch(tB, ivec2(2, k), 0).xyz, p = clamp(uEye, b0 + 0.05, b1 - 0.05), s = vec3(0.0); float g = texelFetch(tB, ivec2(0, k), 0).w;
        if (uR < 0.05) { gl_FragColor = vec4(min(textureLod(tP, vec3(octUV(boxDir(p, n, b0, b1, c)), uLay), 0.0).rgb, vec3(24.0)) * g, uA); return; }
        vec3 t = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), b = cross(n, t); float W = 0.0, a = uR * uR;
        for (int i = 0; i < 40; i++) { float u = (float(i) + 0.5) / 40.0, f = float(i) * 2.399963, c2 = (1.0 - u) / (1.0 + (a * a - 1.0) * u), sh = sqrt(max(0.0, 1.0 - c2)); vec3 h = t * (sh * cos(f)) + b * (sh * sin(f)) + n * sqrt(c2), l = 2.0 * dot(n, h) * h - n; float w = dot(n, l); if (w <= 0.0) continue; s += min(textureLod(tP, vec3(octUV(boxDir(p, l, b0, b1, c)), uLay), uLod).rgb, vec3(24.0)) * w; W += w; }
        s /= max(W, 0.001); if (any(equal(floatBitsToUint(s) & uvec3(0x7f800000u), uvec3(0x7f800000u)))) discard; gl_FragColor = vec4(s * g, uA);
      }` });
    this.copy = new THREE.ShaderMaterial({ ...blend, uniforms: this.U, vertexShader: VERT, fragmentShader: 'uniform samplerCube tO; uniform float uA, uLod; varying vec3 vD; void main(){ gl_FragColor = vec4(textureLod(tO, normalize(vD), uLod).rgb, uA); }' });
  }
  get texture() { return this.rt.texture; }
  /** One level per frame, mixed into what is there. probes + layer: a room · cube: a filtered environment (outdoors). */
  update(renderer, dt, eye, probes, lay, cube = null) {
    const src = lay >= 0 ? probes : cube; if (!src) return; const first = !this.src, jump = this.eye.distanceToSquared(eye) > 400;
    if (src !== this.src || lay !== this.lay || this.eye.distanceToSquared(eye) > this.step2 || (lay >= 0 && probes.list[lay].n !== this.n)) { this.src = src; this.lay = lay; this.n = lay >= 0 ? probes.list[lay].n : 0; this.eye.copy(eye); this.busy = 1.6; }
    for (let l = 0; l < LODS; l++) this.age[l] += dt; if (this.busy <= 0) return; this.busy -= dt;
    const U = this.U, ac = renderer.autoClear, tm = renderer.toneMapping; renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping; this.box.material = lay >= 0 ? this.room : this.copy; if (lay >= 0) { U.tP.value = probes.texture; U.tB.value = probes.box; U.uLay.value = lay; U.uEye.value.copy(eye); } else U.tO.value = cube;
    for (let n = 0; n < (first || jump ? LODS : 1); n++) { const l = this.lod; this.lod = (l + 1) % LODS; U.uA.value = first || jump ? 1 : 1 - Math.exp(-Math.min(0.5, this.age[l]) * 6); this.age[l] = 0; U.uR.value = ROUGH[l]; U.uLod.value = lay >= 0 ? Math.max(0, PICK[l] + Math.log2(probes.size / 192)) : l; const s = SIZE >> l; this.rt.viewport.set(0, 0, s, s); this.rt.scissor.set(0, 0, s, s); this.cam.activeMipmapLevel = l; this.cam.update(renderer, this.box); }
    this.rt.viewport.set(0, 0, SIZE, SIZE); this.rt.scissor.set(0, 0, SIZE, SIZE); renderer.autoClear = ac; renderer.toneMapping = tm;
  }
  dispose() { this.rt.dispose(); this.room.dispose(); this.copy.dispose(); this.box.geometry.dispose(); }
}

const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), PI = Math.PI;
/** out of world.lightAt: d = towards the light (length 0…1: how much of it comes from one side), c = its colour × strength, a = the even rest; both as "what a white surface sends back". */
export const airLight = () => ({ d: new THREE.Vector3(0, 1, 0), c: new THREE.Color(0, 0, 0), a: new THREE.Color(0, 0, 0) });
export class GunLight {
  constructor(game) { this.g = game; this.t = 0; this.want = airLight(); this.cur = airLight(); this.on = false; }
  find() { const vs = this.g.viewScene; this.hemi ||= vs.children.find((o) => o.isHemisphereLight); this.sun ||= vs.children.find((o) => o.isDirectionalLight); if (this.sun && !this.base) this.base = { c: this.sun.color.clone(), p: this.sun.position.clone(), hc: this.hemi.color.clone(), hg: this.hemi.groundColor.clone(), env: vs.environmentIntensity }; return !!this.base; }
  /** ask(out): fills in what falls on the player (asked eight times a second) · env: strength of the reflections · even: share of the even light that the environment does not bring. */
  update(dt, ask, { env = 1, even = 0.25, k = 1 } = {}) {
    if (!this.find()) return; const { want: w, cur: c, g } = this, vs = g.viewScene; this.t -= dt; if (this.t <= 0 || !this.on) { this.t = 0.125; ask(w); } const f = this.on ? 1 - Math.exp(-dt * 9) : 1; this.on = true; c.d.lerp(w.d, f); c.c.lerp(w.c, f); c.a.lerp(w.a, f);
    _q.copy(g.camera.quaternion).invert(); _v.copy(c.d); if (_v.lengthSq() < 1e-5) _v.set(0, 1, 0); this.sun.position.copy(_v.normalize().applyQuaternion(_q)).multiplyScalar(4); this.sun.color.copy(c.c); this.sun.intensity = PI * k;
    this.hemi.position.set(0, 1, 0).applyQuaternion(_q); this.hemi.color.copy(c.a); this.hemi.groundColor.copy(c.a).multiplyScalar(0.55); this.hemi.intensity = PI * even * k; vs.environmentIntensity = env * k; vs.environmentRotation.setFromQuaternion(_q);
  }
  /** Back to the studio light of the other maps. */
  restore() { if (!this.on || !this.base) return; this.on = false; const b = this.base; this.sun.color.copy(b.c); this.sun.position.copy(b.p); this.hemi.color.copy(b.hc); this.hemi.groundColor.copy(b.hg); this.hemi.position.set(0, 1, 0); this.g.viewScene.environmentRotation.set(0, 0, 0); this.g.viewScene.environmentIntensity = b.env; }
}
