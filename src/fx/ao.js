// ============================================================
// GREYZONE — shade where little light gets in (all maps), worked out from the depth picture at half size.
//   two reaches: creases and contacts (0.55 m) and whole corners, under tables, behind crates (2.4 m)
//   1 distance at half size → 2 how far the horizon is closed, in a few directions per pixel → 3 4×4 smoothing that stops at edges → 4 times the picture
// Method: horizon-based visibility after Jimenez et al. 2016 (GTAO). About six times cheaper than the pass of three.js it replaces.
// The alpha of the picture (how wet a floor is, see wet.js) is left alone.
// ============================================================
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VSQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LIN = 'uniform vec2 uNF; float lin(float d){ return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }';
const BOX = 'uniform vec4 uBox; bool off(vec2 p) { return any(lessThan(p, uBox.xy)) || any(greaterThanEqual(p, uBox.zw)); }';
// the distance at half size: from the picture the first step made, or (DIRECT, for the small part the hands cover) straight from the depth
const HALF = `
  #ifdef DIRECT
    ivec2 zMax() { return (textureSize(tD, 0) + 1) / 2 - 1; }
    float zAt(ivec2 q) { q = min(q * 2, textureSize(tD, 0) - 1); float d = off(vec2(q)) ? 1.0 : texelFetch(tD, q, 0).r; return d >= 1.0 ? 1.0e6 : lin(d); }
  #else
    ivec2 zMax() { return textureSize(tZ, 0) - 1; }
    float zAt(ivec2 q) { return texelFetch(tZ, q, 0).r; }
  #endif`;
const DEPTH = `uniform highp sampler2D tD; ${LIN} ${BOX}
  void main(){ ivec2 p = min(ivec2(gl_FragCoord.xy) * 2, textureSize(tD, 0) - 1); float d = off(vec2(p)) ? 1.0 : texelFetch(tD, p, 0).r; gl_FragColor = vec4(d >= 1.0 ? 1.0e6 : lin(d), 0.0, 0.0, 1.0); }`;
const SHADE = `uniform highp sampler2D tZ, tD; ${LIN} ${BOX} ${HALF}
  uniform vec2 uFull, uInv, uR; uniform float uFocal, uFar;
  const float HP = 1.5707963; ivec2 mx, lo, hi;
  float Z(ivec2 p) { return zAt(clamp(p, ivec2(0), mx)); }
  vec3 at(ivec2 p, float z) { return vec3(((vec2(p) * 2.0 + 0.5) / uFull * 2.0 - 1.0) * uInv * z, -z); }
  float side(ivec2 p, vec3 P, vec3 V, vec2 dir, float px, float R, float jit, float low, int n) {
    float h = low;
    for (int j = 0; j < n; j++) {
      float s = pow((float(j) + jit) / float(n), 1.6) * px + 1.0; ivec2 q = p + ivec2(floor(dir * s + 0.5)); if (any(lessThan(q, lo)) || any(greaterThan(q, hi))) break;
      float z = zAt(q); vec3 d = at(q, z) - P; float l = length(d), w = clamp(1.62 - 1.62 * length(vec3(d.xy, d.z * 1.4)) / R, 0.0, 1.0);
      if (w > 0.0) h = max(h, mix(low, dot(d, V) / max(l, 1.0e-4), w));
    }
    return h;
  }
  float slice(ivec2 p, vec3 P, vec3 N, vec3 V, float phi, float px, float R, float jit, int n) {
    vec2 dir = vec2(cos(phi), sin(phi)); vec3 D = vec3(dir, 0.0), O = D - dot(D, V) * V, A = normalize(cross(O, V)), Q = N - A * dot(N, A); float L = length(Q), cn = clamp(dot(Q, V) / max(L, 1.0e-4), 0.0, 1.0), g = sign(dot(O, Q)) * acos(cn), sn = sin(g);
    float h1 = acos(clamp(side(p, P, V, dir, px, R, jit, cos(g + HP), n), -1.0, 1.0)), h0 = -acos(clamp(side(p, P, V, -dir, px, R, jit, cos(g - HP), n), -1.0, 1.0));
    return mix(L, 1.0, 0.05) * (2.0 * cn + 2.0 * (h0 + h1) * sn - cos(2.0 * h0 - g) - cos(2.0 * h1 - g)) * 0.25;
  }
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy); mx = zMax(); lo = max(ivec2(uBox.xy) / 2 - 3, ivec2(0)); hi = min(ivec2(uBox.zw) / 2 + 3, mx); float z = Z(p); if (z > uFar) { gl_FragColor = vec4(1.0); return; }
    vec3 P = at(p, z), V = normalize(-P); ivec2 X = ivec2(1, 0), Y = ivec2(0, 1);
    float l = Z(p - X), r = Z(p + X), b = Z(p - Y), t = Z(p + Y), l2 = Z(p - X * 2), r2 = Z(p + X * 2), b2 = Z(p - Y * 2), t2 = Z(p + Y * 2);
    // (1/z is linear on the screen: the neighbour that continues the surface best gives its slope)
    float iz = 1.0 / z; bool L = abs(2.0 / l - 1.0 / l2 - iz) < abs(2.0 / r - 1.0 / r2 - iz), B = abs(2.0 / b - 1.0 / b2 - iz) < abs(2.0 / t - 1.0 / t2 - iz);
    vec3 dx = L ? P - at(p - X, l) : at(p + X, r) - P, dy = B ? P - at(p - Y, b) : at(p + Y, t) - P, N = normalize(cross(dx, dy)); if (dot(N, V) < 0.0) N = -N;
    int i = (p.x & 3) + (p.y & 3) * 4; int[16] M = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); float n1 = (float(M[i]) + 0.5) / 16.0, n2 = fract(n1 * 7.0 + 0.37); vec2 a = vec2(1.0);
    float px = min(uR.x * uFocal / z, float(mx.y) * 0.3); if (px > 1.4) { float R = px * z / uFocal, s = 0.0; for (int k = 0; k < NEAR; k++) s += slice(p, P, N, V, (float(k) + n1) / float(NEAR) * 3.14159265, px, R, n2, NEAR_STEPS); a.x = clamp(s / float(NEAR), 0.0, 1.0); }
    #if WIDE > 0
      px = min(uR.y * uFocal / z, float(mx.y) * 0.45); if (px > 2.0) { float R = px * z / uFocal, s = 0.0; for (int k = 0; k < WIDE; k++) s += slice(p, P, N, V, (float(k) + fract(n1 + 0.5)) / float(WIDE) * 3.14159265, px, R, n2, WIDE_STEPS); a.y = clamp(s / float(WIDE), 0.0, 1.0); }
    #endif
    gl_FragColor = vec4(a, 0.0, 1.0);
  }`;
// the 4×4 pattern of directions averages out exactly; neighbours count as far as they lie in the same plane
const SMOOTH = `uniform highp sampler2D tZ; uniform sampler2D tA; uniform float uFar; uniform vec2 uTol;
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy), mx = textureSize(tZ, 0) - 1; float z = texelFetch(tZ, p, 0).r; if (z > uFar) { gl_FragColor = vec4(1.0); return; }
    float l = texelFetch(tZ, clamp(p - ivec2(1, 0), ivec2(0), mx), 0).r, r = texelFetch(tZ, clamp(p + ivec2(1, 0), ivec2(0), mx), 0).r, b = texelFetch(tZ, clamp(p - ivec2(0, 1), ivec2(0), mx), 0).r, t = texelFetch(tZ, clamp(p + ivec2(0, 1), ivec2(0), mx), 0).r;
    vec2 g = vec2(abs(z - l) < abs(r - z) ? z - l : r - z, abs(z - b) < abs(t - z) ? z - b : t - z); vec3 S = vec3(0.0);
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { ivec2 q = clamp(p + ivec2(x, y), ivec2(0), mx); float e = abs(texelFetch(tZ, q, 0).r - z - g.x * float(x) - g.y * float(y)), w = exp(-e / (uTol.x * z + uTol.y)) + 1.0e-4; S += vec3(texelFetch(tA, q, 0).rg, 1.0) * w; }
    gl_FragColor = vec4(S.xy / S.z, 0.0, 1.0);
  }`;
const APPLY = `uniform sampler2D tC, tA; uniform highp sampler2D tD, tZ; uniform vec2 uK; uniform vec4 uFade; ${LIN} ${BOX} ${HALF}
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy), mx = zMax();
    #ifdef OVER
      vec4 c = vec4(1.0);
    #else
      vec4 c = texelFetch(tC, p, 0);
    #endif
    if (off(vec2(p))) { gl_FragColor = c; return; } float d = texelFetch(tD, p, 0).r; if (d >= 1.0) { gl_FragColor = c; return; }
    float z = lin(d), W = 0.0; ivec2 o = p / 2; vec2 f = vec2(p - o * 2) * 0.5, S = vec2(0.0);
    #ifdef OVER      // (smoothing and enlarging in one go: the 4×4 pattern, each neighbour as far as it lies at the same distance)
    for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++) { ivec2 q = clamp(o + ivec2(x, y), ivec2(0), mx); float w = 1.0 / (0.012 + abs(zAt(q) - z) / z); S += texelFetch(tA, q, 0).rg * w; W += w; }
    #else
    for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { ivec2 q = min(o + ivec2(x, y), mx); float w = (x == 0 ? 1.0 - f.x : f.x) * (y == 0 ? 1.0 - f.y : f.y); if (w == 0.0) continue; w *= 1.0 / (0.004 + abs(texelFetch(tZ, q, 0).r - z) / z); S += texelFetch(tA, q, 0).rg * w; W += w; }
    #endif
    vec2 a = S / max(W, 1.0e-5), k = uK * (1.0 - smoothstep(uFade.xz, uFade.yw, vec2(z))); float m = max(c.r, max(c.g, c.b)), v = (k.x > 1.0 ? pow(a.x, k.x) : mix(1.0, a.x, k.x)) * mix(1.0, a.y, k.y);   // (near above 1: the shade of the very contact, deeper than the light alone would have it)
    #ifdef OVER
      gl_FragColor = vec4(v, v, v, 1.0);
    #else
      gl_FragColor = vec4(c.rgb * mix(v, 1.0, smoothstep(1.5, 5.0, m)), c.a);
    #endif
    // a lamp does not get darker in its corner
  }`;
const mat = (uniforms, fragmentShader, defines = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, defines, vertexShader: VSQ, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }));
const target = (o) => new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false, ...o });

/** level: 0 near reach only · 1 medium (short steps) · 2 high. near / wide = strength of the two reaches (reach = [m, m]). worldPass.target = the picture and depth to read.
 *  A second one with a reach of a few centimetres works on the hands and what they hold (postfx.js): dark where the fingers close round the grip. */
export class AOPass extends Pass {
  constructor(camera, worldPass, { reach = [0.55, 2.4], near = 1.0, wide = 0.85, tol = [0.008, 0.012], over = false } = {}) {
    super(); this.over = over; this.camera = camera; this.worldPass = worldPass; this.level = 2; this.near = near; this.wide = wide; this.fade = 1;
    this.Z = target({ format: THREE.RedFormat, type: THREE.FloatType }); this.A = target({ format: THREE.RGFormat, type: THREE.HalfFloatType }); this.B = target({ format: THREE.RGFormat, type: THREE.HalfFloatType });
    const U = this.U = { tD: { value: null }, tC: { value: null }, tZ: { value: this.Z.texture }, tA: { value: this.A.texture }, uNF: { value: new THREE.Vector2() }, uFull: { value: new THREE.Vector2(4, 4) }, uInv: { value: new THREE.Vector2(1, 1) }, uR: { value: new THREE.Vector2(...reach) }, uTol: { value: new THREE.Vector2(...tol) }, uFocal: { value: 500 }, uFar: { value: 160 }, uK: { value: new THREE.Vector2() }, uFade: { value: new THREE.Vector4(30, 80, 50, 150) }, uBox: { value: new THREE.Vector4() } };
    this.depth = mat(U, DEPTH); this.shade = [[1, 4, 0, 1], [2, 4, 1, 3], [2, 6, 2, 4]].map(([a, b, c, d]) => mat(U, SHADE, { NEAR: a, NEAR_STEPS: b, WIDE: c, WIDE_STEPS: d, ...(over && { DIRECT: 1 }) })); this.smooth = mat(U, SMOOTH); this.apply = mat({ ...U, tA: { value: this.B.texture } }, APPLY); this.copy = mat(U, 'uniform sampler2D tC; void main(){ gl_FragColor = texelFetch(tC, ivec2(gl_FragCoord.xy), 0); }');
  }
  /** over: multiply straight into the picture, only where something is held, instead of copying all of it (needs a depth of its own) */
  _over(read, b) { if (!this.mul) { this.mul = mat({ ...this.U, tA: { value: this.A.texture } }, APPLY, { OVER: 1, DIRECT: 1 }); Object.assign(this.mul.material, { blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); }
    const o = read.scissorTest, q = read.scissor.clone(); read.scissorTest = !!b; if (b) read.scissor.set(...b); return () => { read.scissorTest = o; read.scissor.copy(q); }; }
  setLevel(l) { this.level = l; }
  setSize(w, h) { this.U.uFull.value.set(w, h); for (const t of [this.Z, this.A, this.B]) t.setSize(Math.max(1, Math.ceil(w / 2)), Math.max(1, Math.ceil(h / 2))); }
  render(renderer, writeBuffer, readBuffer) {
    const tgt = this.worldPass.target, U = this.U, cam = this.camera, ac = renderer.autoClear, to = this.renderToScreen ? null : writeBuffer; renderer.autoClear = false; U.tC.value = readBuffer.texture; this.needsSwap = true;
    if (this.over && !tgt?.depthTexture) { this.needsSwap = false; renderer.autoClear = ac; return; }      // (nothing held in sight)
    if (!tgt?.depthTexture || writeBuffer === tgt) { renderer.setRenderTarget(to); this.copy.render(renderer); renderer.autoClear = ac; return; }   // (no depth, or it belongs to the target we would draw into)
    const b = this.worldPass.box; if (b) U.uBox.value.set(b[0], b[1], b[0] + b[2], b[1] + b[3]); else U.uBox.value.set(0, 0, 1e6, 1e6);      // box: the part of the picture whose depth is of this frame
    U.tD.value = tgt.depthTexture; U.uNF.value.set(cam.near, cam.far); const e = cam.projectionMatrix.elements; U.uInv.value.set(1 / e[0], 1 / e[5]); U.uFocal.value = e[5] * this.Z.height * 0.5; U.uK.value.set(this.near * this.fade, this.wide * this.fade);
    for (const t of [this.Z, this.A, this.B]) { t.scissorTest = !!b; if (b) { const x = Math.max(0, (b[0] >> 1) - 3), y = Math.max(0, (b[1] >> 1) - 3); t.scissor.set(x, y, Math.min(t.width - x, (b[2] >> 1) + 7), Math.min(t.height - y, (b[3] >> 1) + 7)); } else t.scissor.set(0, 0, t.width, t.height); }      // (work only where something is held)
    const mul = this.over && to && tgt !== readBuffer; if (!mul) { renderer.setRenderTarget(this.Z); this.depth.render(renderer); } renderer.setRenderTarget(this.A); this.shade[this.level].render(renderer); if (mul) { const back = this._over(readBuffer, b); renderer.setRenderTarget(readBuffer); this.mul.render(renderer); back(); this.needsSwap = false; } else { renderer.setRenderTarget(this.B); this.smooth.render(renderer); renderer.setRenderTarget(to); this.apply.render(renderer); }
    renderer.autoClear = ac;
  }
  dispose() { for (const t of [this.Z, this.A, this.B]) t.dispose(); for (const q of [this.depth, ...this.shade, this.smooth, this.apply, this.copy, this.mul]) if (q) { q.material.dispose(); q.dispose(); } }
}
