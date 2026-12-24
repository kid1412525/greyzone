// ============================================================
// GREYZONE — 灰沢ダム: what stands in the way of a lamp.
//  The lamps under ground (and in the rooms) never move and neither do the columns, beams, stairs and machines round them. So the distance to whatever is
//  nearest in every direction is drawn once per lamp — a face per frame, before one gets there — and kept as one layer of an array texture
//  (octahedral, mean and variance of the distance). A material asks for one filtered value per lamp: soft shadows of the real shapes, no real-time
//  shadow map, no extra draw calls while playing.
//  LampShade.layer(e) → layer of a lamp or -1 while there is none · update() draws at most `faces` faces
// ============================================================
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const SHADE_GLSL = `
  uniform highp sampler2DArray tLs;
  vec2 lsOct(vec3 d) { d /= abs(d.x) + abs(d.y) + abs(d.z); vec2 p = d.xz; if (d.y < 0.0) p = (1.0 - abs(p.yx)) * vec2(p.x >= 0.0 ? 1.0 : -1.0, p.y >= 0.0 ? 1.0 : -1.0); return p * 0.5 + 0.5; }
  // l: from the surface to the lamp, r: its length. Chebyshev's bound on two moments, the light that leaks behind the first occluder cut off
  float lampVis(vec3 l, float r, float lay) { vec2 m = textureLod(tLs, vec3(lsOct(-l), lay), 0.0).rg; float d = r - 0.05 - r * 0.008 - m.x, v = max(m.y, 0.0012 + 0.00008 * r * r); return d <= 0.0 ? 1.0 : smoothstep(0.22, 1.0, v / (v + d * d)); }`;

const FACE = 192, SIZE = 192, NEAR = 0.07, FAR = 34;
export class LampShade {
  constructor(layers = 32) {
    this.n = layers; this.slot = new Array(layers).fill(null); this.job = null; this.age = 0;
    this.rt = new THREE.WebGLArrayRenderTarget(SIZE, SIZE, layers, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.cube = new THREE.WebGLCubeRenderTarget(FACE, { type: THREE.HalfFloatType, format: THREE.RGFormat, generateMipmaps: false, minFilter: THREE.LinearFilter }); this.cam = new THREE.CubeCamera(NEAR, FAR, this.cube);
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, fog: false, blending: THREE.NoBlending, uniforms: { uP: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec3 vP; void main(){ vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n p = modelMatrix * p; vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: 'uniform vec3 uP; varying vec3 vP; void main(){ float d = distance(vP, uP); gl_FragColor = vec4(d, 0.0, 0.0, 1.0); }' });
    // to the octahedral layer, averaged over a disc of directions: the lamps are tubes of a metre and shades of 20 cm, not points
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: this.cube.texture } }, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform samplerCube t; varying vec2 vUv; void main(){ vec2 p = vUv * 2.0 - 1.0; vec3 d = vec3(p.x, 1.0 - abs(p.x) - abs(p.y), p.y); if (d.y < 0.0) d.xz = (1.0 - abs(d.zx)) * vec2(d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0); d = normalize(d);
        vec3 a = normalize(abs(d.y) < 0.9 ? cross(d, vec3(0.0, 1.0, 0.0)) : cross(d, vec3(1.0, 0.0, 0.0))), b = cross(d, a); highp vec2 s = vec2(0.0); float W = 0.0; for (int i = 0; i < 40; i++) { float r = sqrt((float(i) + 0.5) / 40.0), f = float(i) * 2.399963, w = 1.0 - 0.5 * r; float q = textureLod(t, d + (a * cos(f) + b * sin(f)) * r * 0.08, 0.0).r; s += vec2(q, q * q) * w; W += w; } s /= W; gl_FragColor = vec4(s.x, max(0.0, s.y - s.x * s.x), 0.0, 1.0); }` }));
  }
  get texture() { return this.rt.texture; }
  layer(e) { const i = this.slot.findIndex((s) => s && s.e === e && s.ok); if (i >= 0) this.slot[i].used = ++this.age; return i; }
  /** Lamps that should have a picture, most important first. Returns true while something is being drawn. */
  update(renderer, scene, want, show, faces = 1) {
    if (!this.job) {
      const e = want.find((q) => !this.slot.some((s) => s && s.e === q)); if (!e) return false;
      let i = this.slot.indexOf(null); if (i < 0) { let b = Infinity; this.slot.forEach((s, k) => { if (!want.includes(s.e) && s.used < b) { b = s.used; i = k; } }); if (i < 0) return false; }
      this.slot[i] = { e, ok: false, used: ++this.age }; this.job = { i, e, f: 0 };
    }
    const J = this.job, C = this.cam, r = renderer, prev = r.getRenderTarget(), pf = r.getActiveCubeFace(), sm = r.shadowMap.autoUpdate, ac = r.autoClear, om = scene.overrideMaterial, bg = scene.background, cc = r.getClearColor(_c), ca = r.getClearAlpha();
    if (C.coordinateSystem !== r.coordinateSystem) { C.coordinateSystem = r.coordinateSystem; C.updateCoordinateSystem(); }
    { const nr = J.e.at === 1 ? 0.62 : 0.3; for (const c of C.children) if (c.near !== nr) { c.near = nr; c.updateProjectionMatrix(); } }      // the fitting itself (shade, cage, bracket) is not in its own picture
    C.position.set(J.e.x, J.e.y, J.e.z); C.updateMatrixWorld(true); this.mat.uniforms.uP.value.copy(C.position); const back = show(J.e), mw = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false; scene.overrideMaterial = this.mat; scene.background = null; r.shadowMap.autoUpdate = false; r.autoClear = true; r.setClearColor(0xffffff, 1);
    for (let n = 0; n < faces && J.f < 6; n++, J.f++) { r.setRenderTarget(this.cube, J.f); r.setClearColor(_far, 1); r.render(scene, C.children[J.f]); }
    scene.overrideMaterial = om; scene.background = bg; scene.matrixWorldAutoUpdate = mw; back();
    if (J.f >= 6) { r.setRenderTarget(this.rt, J.i); this.quad.render(r); this.slot[J.i].ok = true; this.job = null; }
    r.setRenderTarget(prev, pf); r.shadowMap.autoUpdate = sm; r.autoClear = ac; r.setClearColor(cc, ca); return true;
  }
  forget() { this.slot.fill(null); this.job = null; }
  dispose() { this.rt.dispose(); this.cube.dispose(); this.mat.dispose(); this.quad.material.dispose(); this.quad.dispose(); }
}
let _blank = null; export const blankShade = () => { if (!_blank) { _blank = new THREE.DataArrayTexture(new Uint8Array([255, 0, 0, 255]), 1, 1, 1); _blank.needsUpdate = true; } return _blank; };
const _c = new THREE.Color(), _far = new THREE.Color(FAR, FAR * FAR, 0);
