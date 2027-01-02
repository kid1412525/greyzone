// ============================================================
// GREYZONE — wet floors: puddles, damp film, and what they mirror (all maps).
//
//   wetSheets(list)   areas of water laid on any floor. A sheet darkens the floor under it and writes how wet it is into the alpha channel of
//                     the world picture (1 = dry … 0 = standing water). Everything drawn later (blood, dust, litter) covers it again.
//   WetPass           composer pass after AO: finds what each wet pixel mirrors by following the reflected ray through the picture and its depth;
//                     what is outside the picture comes from a room probe. The mirror image is stretched towards the viewer (rough film more than
//                     deep water), broken by slow waves and by drops, and added with the alpha written by the sheets.
//   Probes            small all-round pictures of the rooms (octahedral, one layer of an array texture per room), taken a face per frame.
//                     Also used by map materials for local reflections (space-mat.js).
//
// Map side:  world.wet = [{ x0, z0, x1, z1, y, k, … }]   (see wetSheets)      world.probes = new Probes(…)      world.drip = 0 … 1
// ============================================================
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// ------------------------------------------------------------------ one noise picture for water and dirt
let noiseT = null;
/** Tileable, 256²: r = broad patches, g = finer patches, ba = slope of a rippled surface (0.5 = level). */
export function wetNoise() {
  if (noiseT) return noiseT; const N = 256; let sd = 20261; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const lat = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R(); return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), q = (i, j) => a[((j % n + n) % n) * n + (i % n + n) % n]; return (q(X, Y) * (1 - u) + q(X + 1, Y) * u) * (1 - v) + (q(X, Y + 1) * (1 - u) + q(X + 1, Y + 1) * u) * v; }; };
  const field = (cells, oct, gain) => { const L = Array.from({ length: oct }, (_, i) => lat(cells << i)), F = new Float32Array(N * N); let lo = 1e9, hi = -1e9; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, a = 1; for (let o = 0; o < oct; o++) { s += L[o](x / N * (cells << o), y / N * (cells << o)) * a; a *= gain; } F[y * N + x] = s; lo = Math.min(lo, s); hi = Math.max(hi, s); } for (let i = 0; i < F.length; i++) F[i] = (F[i] - lo) / (hi - lo); return F; };
  const A = field(4, 6, 0.55), B = field(7, 5, 0.6), H = field(9, 3, 0.42), d = new Uint8Array(N * N * 4), at = (x, y) => H[((y + N) % N) * N + (x + N) % N], c8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; d[i * 4] = c8(A[i]); d[i * 4 + 1] = c8(B[i]); d[i * 4 + 2] = c8(0.5 + (at(x + 1, y) - at(x - 1, y)) * 5.5); d[i * 4 + 3] = c8(0.5 + (at(x, y + 1) - at(x, y - 1)) * 5.5); }
  const t = noiseT = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ------------------------------------------------------------------ sheets of water
/** How wet a place is, before thresholds: below 0.3 dry, 0.3 – 0.62 damp film, above 0.86 standing water. */
export const WET_GLSL = `
float wetField(sampler2D t, vec2 p, float k, float seed) {
  float n = texture2D(t, p / 12.7 + seed).r * 0.52 + texture2D(t, vec2(p.y, -p.x) / 4.3 + seed * 1.7).g * 0.32 + texture2D(t, p / 1.13 + 0.37).r * 0.16;
  return k + (n - 0.5) * 2.1;
}`;
let sheetM = null;
function sheetMaterial() {
  if (sheetM) return sheetM;
  return sheetM = new THREE.ShaderMaterial({ name: 'wet-sheet', uniforms: { tN: { value: wetNoise() } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor,
    vertexShader: 'attribute vec4 aB, aE, aK, aF; varying vec3 vW; varying vec4 vB, vE, vK, vF; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vB = aB; vE = aE; vK = aK; vF = aF; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D tN; varying vec3 vW; varying vec4 vB, vE, vK, vF;${WET_GLSL}
      void main() {
        vec4 e = vec4(vW.xz - vB.xy, vB.zw - vW.xz) / max(vE, vec4(0.001)); float m = clamp(min(min(e.x, e.y), min(e.z, e.w)), 0.0, 1.0);      // distance to the four sides, each with its own soft width
        float w; if (vF.x > 2.5) {      // one puddle in a hollow: round in the large, its shore frayed by the grain of the ground; deepest in the middle
          vec2 q = (vW.xz - 0.5 * (vB.xy + vB.zw)) / (0.5 * (vB.zw - vB.xy)); vec2 b1 = texture2D(tN, vW.xz / 7.1 + vK.y).rg - 0.5, b2 = texture2D(tN, vW.zx / 2.3 + vK.y * 1.7).gr - 0.5; float n = texture2D(tN, vW.xz / 0.83 + 0.13).r - 0.5, n3 = texture2D(tN, vW.zx / 0.31).g - 0.5;      // bays and tongues: the plan itself is bent, in the large and in the small; well inside the sheet, or its straight edge would show
          q *= 1.50; q += (b1 * 0.95 + b2 * 0.42) * min(vF.w, 1.4); float r = length(q) + (n * 0.16 + n3 * 0.05), half_ = 0.5 * min(vB.z - vB.x, vB.w - vB.y) / 1.5, sh = (0.80 + 0.45 * (vK.x - 0.5) - r) * half_;      // metres from the shore, > 0 in the water
          w = sh > 0.0 ? 0.64 + sh * 2.6 : 0.64 + sh * (1.15 + 0.5 * n); w = min(w, 1.2) - 2.0 * smoothstep(0.90, 1.0, max(abs(vW.x - 0.5 * (vB.x + vB.z)) / (0.5 * (vB.z - vB.x)), abs(vW.z - 0.5 * (vB.y + vB.w)) / (0.5 * (vB.w - vB.y))));      // water · a hand or two of soaked ground · fading to dry
         
        } else if (vF.x > 0.0) {      // a corridor: the water stands along the gutter or the lower wall and lies in long tongues the way it runs
          vec2 q = vF.x < 1.5 ? vW.xz : vW.zx; float n = texture2D(tN, vec2(q.x / 11.3, q.y / 2.9) + vK.y).r * 0.55 + texture2D(tN, vec2(q.x / 2.9, q.y / 1.1) + vK.y * 1.7).g * 0.33 + texture2D(tN, q / 0.9 + 0.37).r * 0.12; w = vK.x + (n - 0.5) * vF.w + 0.5 * (1.0 - smoothstep(0.0, vF.z, abs(q.y - vF.y)));
        } else w = wetField(tN, vW.xz, vK.x, vK.y); w -= (1.0 - m) * (1.0 - m) * 1.5; if (w < 0.24) discard;
        float film = smoothstep(0.28, 0.50, w), pool = smoothstep(0.60, 0.80, w), rim = smoothstep(0.24, 0.32, w) * (1.0 - smoothstep(0.32, 0.46, w));
        vec3 c = mix(vec3(1.0), mix(vec3(0.60, 0.585, 0.56), vec3(0.44, 0.425, 0.39), pool), film) * (1.0 - 0.10 * rim);
        if (vF.x > 2.5) { float soak = smoothstep(0.24, 0.60, w); c = mix(vec3(1.0), mix(vec3(0.46, 0.45, 0.43), vec3(0.26, 0.26, 0.25), pool), soak); film *= 0.75; }      // clear water over dirt: dark, the damp shore much lighter
        gl_FragColor = vec4(mix(vec3(1.0), c, vK.z), 1.0 - (0.34 * film + 0.66 * pool) * vK.w);
      }` });
}
/**
 * One mesh for a list of wet areas.
 *  { x0, z0, x1, z1, y }   rectangle on a floor at height y
 *  k      how much of it is under water: 0.2 a few damp patches · 0.45 patches and puddles · 0.7 mostly puddles · 1.4 flooded
 *  edge   soft width of the borders in metres: a number or [west, north, east, south]; 0 where the water meets a wall
 *  dark   0 … 1 how much the floor darkens · shine 0 … 1 strength of the mirror image · seed shifts the pattern
 *  flow   [1 = along x | 2 = along z, where it collects (the other coordinate), how far it reaches from there, how uneven 0 … 2]: a corridor with a fall to one side
 *         [3, 0, 1, how frayed]: a single puddle that fills the rectangle as an ellipse
 *  h(x,z) height function for uneven ground (the sheet then follows it on a 1 m grid)
 */
export function wetSheets(list, order = 2.2) {
  const P = [], B = [], E = [], K = [], Q = [], I = []; list.forEach((r, n) => {
    const ed = Array.isArray(r.edge) ? r.edge : Array(4).fill(r.edge ?? 1.2), nx = r.h ? Math.max(1, Math.ceil(r.x1 - r.x0)) : 1, nz = r.h ? Math.max(1, Math.ceil(r.z1 - r.z0)) : 1, b = P.length / 3;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = r.x0 + (r.x1 - r.x0) * i / nx, z = r.z0 + (r.z1 - r.z0) * j / nz; P.push(x, (r.h ? r.h(x, z) : r.y) + (r.lift ?? 0.004), z); B.push(r.x0, r.z0, r.x1, r.z1); E.push(...ed); K.push(r.k ?? 0.45, r.seed ?? n * 0.173, r.dark ?? 1, r.shine ?? 1); Q.push(...(r.flow || [0, 0, 1, 0])); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i, c = a + nx + 1; I.push(a, c, a + 1, a + 1, c, c + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4)); g.setAttribute('aF', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, sheetMaterial()); m.name = 'wet'; m.renderOrder = order; m.castShadow = m.receiveShadow = false; m.userData.noStatic = true; return m;
}

// ------------------------------------------------------------------ room probes
export const OCT_GLSL = `
vec2 octUV(vec3 d) { d /= abs(d.x) + abs(d.y) + abs(d.z); vec2 p = d.xz; if (d.y < 0.0) p = (1.0 - abs(p.yx)) * vec2(p.x >= 0.0 ? 1.0 : -1.0, p.y >= 0.0 ? 1.0 : -1.0); return p * 0.5 + 0.5; }
vec3 boxDir(vec3 p, vec3 r, vec3 b0, vec3 b1, vec3 c) { vec3 q = (mix(b0, b1, step(vec3(0.0), r)) - p) / (r + vec3(1e-5) * (step(vec3(0.0), r) * 2.0 - 1.0)); return p + r * max(0.0, min(q.x, min(q.y, q.z))) - c; }`;
/** Passes that look at the pictures of the rooms. A map that is left takes its pictures out of them: otherwise the next draw would send them to the GPU again, for good. */
export const probeUsers = new Set();
/** Pictures of the rooms. list: { p: [x, y, z] camera, b0, b1: box of the room, near?, id? } */
export class Probes {
  constructor(list, { size = 192, face = 128, far = 260 } = {}) {
    this.list = list; this.size = size; this.queue = []; this.step = 0; this.done = 0; this.face = face;
    this.rt = new THREE.WebGLArrayRenderTarget(size, size, Math.max(1, list.length), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const d = new Float32Array(Math.max(1, list.length) * 4 * 4); list.forEach((q, i) => { d.set([...q.b0, q.gain ?? 1], i * 16); d.set([...q.b1, 0], i * 16 + 4); d.set([...q.p, 0], i * 16 + 8); });
    this.box = new THREE.DataTexture(d, 4, Math.max(1, list.length), THREE.RGBAFormat, THREE.FloatType); this.box.needsUpdate = true;
    this.cubeRT = new THREE.WebGLCubeRenderTarget(face, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.CubeCamera(0.06, far, this.cubeRT);
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: this.cubeRT.texture } }, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform samplerCube t; varying vec2 vUv; bool bad(vec3 c) { return any(equal(floatBitsToUint(c) & uvec3(0x7f800000u), uvec3(0x7f800000u))); } void main(){ vec2 p = vUv * 2.0 - 1.0; vec3 d = vec3(p.x, 1.0 - abs(p.x) - abs(p.y), p.y); if (d.y < 0.0) d.xz = (1.0 - abs(d.zx)) * vec2(d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0); d = normalize(d); vec3 c = textureLod(t, d, 0.0).rgb; if (bad(c)) c = textureLod(t, normalize(d + vec3(0.021, -0.017, 0.019)), 0.0).rgb; if (bad(c)) c = vec3(0.0); gl_FragColor = vec4(clamp(c, vec3(0.0), vec3(24.0)), 1.0); }' }));
  }
  get texture() { return this.rt.texture; }
  /** Ask for new pictures (all, or those a test picks). They are taken a face per frame, the nearest room first. */
  refresh(pick = null) { this.list.forEach((q, i) => { if ((!pick || pick(q, i)) && !this.queue.includes(i)) this.queue.push(i); }); }
  /** One small step (a sixth of a room). before(q) / after(): the map shows what can be seen from there. */
  update(renderer, scene, eye, before, after, faces = 1) {
    if (!this.queue.length) return false; const Q = this.queue;
    if (!this.step && Q.length > 1) { let b = 0, bd = 1e9; Q.forEach((i, n) => { const p = this.list[i].p, d = Math.hypot(p[0] - eye.x, (p[1] - eye.y) * 2, p[2] - eye.z); if (d < bd) { bd = d; b = n; } }); if (b) { const i = Q[b]; Q.splice(b, 1); Q.unshift(i); } }
    const i = Q[0], q = this.list[i], C = this.cam, prev = renderer.getRenderTarget(), pf = renderer.getActiveCubeFace(), sm = renderer.shadowMap.autoUpdate, tm = renderer.toneMapping, ac = renderer.autoClear;
    if (C.coordinateSystem !== renderer.coordinateSystem) { C.coordinateSystem = renderer.coordinateSystem; C.updateCoordinateSystem(); }
    C.position.set(...q.p); C.updateMatrixWorld(true); renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true; before?.(q); const mw = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false;
    for (let n = 0; n < faces && this.step < 6; n++) { this.cubeRT.texture.generateMipmaps = this.step === 5; renderer.setRenderTarget(this.cubeRT, this.step); renderer.render(scene, C.children[this.step]); this.step++; }
    scene.matrixWorldAutoUpdate = mw; after?.(q);
    if (this.step >= 6) { this.rt.texture.generateMipmaps = Q.length === 1 || this.done % 4 === 3; renderer.setRenderTarget(this.rt, i); this.quad.render(renderer); this.step = 0; Q.shift(); q.ok = true; q.n = (q.n || 0) + 1; this.done++; }
    renderer.setRenderTarget(prev, pf); renderer.shadowMap.autoUpdate = sm; renderer.toneMapping = tm; renderer.autoClear = ac; return true;
  }
  /** Layer of the smallest box round a point, -1 = none. */
  at(x, y, z) { let b = -1, v = 1e30; this.list.forEach((q, i) => { if (!q.ok || x < q.b0[0] || y < q.b0[1] || z < q.b0[2] || x > q.b1[0] || y > q.b1[1] || z > q.b1[2]) return; const s = (q.b1[0] - q.b0[0]) * (q.b1[1] - q.b0[1]) * (q.b1[2] - q.b0[2]); if (s < v) { v = s; b = i; } }); return b; }
  dispose() { for (const U of probeUsers) if (U.tB.value === this.box || U.tP.value === this.texture) { U.tP.value = blankArray(); U.tB.value = blankBox(); } this.rt.dispose(); this.box.dispose(); this.cubeRT.dispose(); this.quad.material.dispose(); this.quad.dispose(); }
}

// ------------------------------------------------------------------ the pass
const VSQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', NB = 6;
const TRACE = `
  uniform sampler2D tC, tN; uniform highp sampler2D tD; uniform highp sampler2DArray tP; uniform highp sampler2D tB; uniform vec2 uFull, uSc; uniform mat4 uVP, uInv; uniform vec3 uEye, uSky; uniform vec2 uNF; uniform float uFocal, uT, uDrip, uRain, uGain, uSeed, uLod; uniform int uBox[${NB}]; uniform int uOut;
  varying vec2 vUv;${OCT_GLSL}
  float lin(float d) { return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  vec2 rings(vec2 p, float cell, float rad, float rate) {      // a drop falls into each cell now and then: slope of its waves
    vec2 c = floor(p / cell), q = p - (c + 0.5) * cell; float s = h21(c), t = uT * rate * (0.7 + 0.6 * s) + s * 17.0, n = floor(t), f = t - n; vec2 o = (vec2(h21(c + n * 0.71), h21(c.yx + n * 1.37)) - 0.5) * (cell - rad * 2.0); q -= o; float d = length(q) + 1e-4, r = f * rad * 1.6, x = (d - r) / (rad * 0.11);
    return q / d * sin(x * 3.0) * exp(-x * x * 0.55) * exp(-f * 3.2) * step(d, rad);
  }
  vec3 probe(vec3 p, vec3 r, float lod, out float dist) {
    int lay = -1; float best = 1e30; vec3 B0, B1, C; float g = 1.0; dist = 30.0;
    for (int i = 0; i < ${NB}; i++) { int l = uBox[i]; if (l < 0) break; vec4 a = texelFetch(tB, ivec2(0, l), 0); vec3 b = texelFetch(tB, ivec2(1, l), 0).xyz; if (any(lessThan(p, a.xyz)) || any(greaterThan(p, b))) continue; vec3 s = b - a.xyz; float v = s.x * s.y * s.z; if (v < best) { best = v; lay = l; B0 = a.xyz; B1 = b; g = a.w; } }
    if (lay < 0) { if (uOut < 0) return uSky * smoothstep(-0.05, 0.4, r.y); return textureLod(tP, vec3(octUV(r), float(uOut)), lod).rgb; }
    C = texelFetch(tB, ivec2(2, lay), 0).xyz; vec3 d = boxDir(p, r, B0, B1, C); dist = distance(p, C + d); return textureLod(tP, vec3(octUV(d), float(lay)), lod).rgb * g;
  }
  uniform float uWater;
  void main() {
    gl_FragColor = vec4(0.0, 0.0, 0.0, -1.0); ivec2 q = ivec2((gl_FragCoord.xy - 0.5) * uSc), qb = q; float a = 1.0;
    for (int i = 0; i < 4; i++) { ivec2 o = q + ivec2(i & 1, i >> 1); float v = texelFetch(tC, o, 0).a; if (v < a) { a = v; qb = o; } }      // the wettest of the four pixels under this one
    float wet = 1.0 - a; if (wet < 0.02) return; float d0 = texelFetch(tD, qb, 0).r; if (d0 >= 1.0) return;
    vec2 uv0 = (vec2(qb) + 0.5) / uFull; vec4 h = uInv * vec4(vec3(uv0, d0) * 2.0 - 1.0, 1.0); vec3 P = h.xyz / h.w, V = P - uEye; float D = length(V); V /= D; if (V.y > -0.004) return;
    // the surface: slow waves on deep water, the uneven floor under a thin film, drops. What is too fine for a pixel becomes blur.
    float pool = smoothstep(0.34, 0.95, wet), foot = D / uFocal / max(0.05, -V.y), k1 = 1.0 - smoothstep(0.05, 0.30, foot), k2 = 1.0 - smoothstep(0.018, 0.10, foot);
    vec2 g1 = texture2D(tN, P.xz / 2.9 + uT * vec2(0.0031, 0.0017)).ba + texture2D(tN, P.zx / 1.7 - uT * vec2(0.0023, 0.0037)).ba - 1.0, g2 = texture2D(tN, P.xz / 0.61 + vec2(0.2, uT * 0.006)).ba - 0.5; float A1 = mix(0.020, 0.017, pool), A2 = mix(0.034, 0.021, pool), calm = 1.0 - 0.72 * pool * uWater; A1 *= calm; A2 *= calm;      // a puddle in a yard lies still
    vec2 g = g1 * A1 * k1 + g2 * A2 * k2; float lost = A1 * (1.0 - k1) * 0.5 + A2 * (1.0 - k2) * 0.5;
    if (uDrip > 0.0 && D < 14.0) { vec2 c = floor(P.xz / 2.3); if (h21(c + 3.1) < uDrip) g += rings(P.xz, 2.3, 0.42, 0.33) * 0.085 * pool; } if (uRain > 0.0 && D < 12.0) g += (rings(P.xz, 0.37, 0.11, 1.5) + rings(P.zx + 0.19, 0.29, 0.10, 1.9)) * 0.07 * pool * uRain;
    vec3 N = normalize(vec3(-g.x, 1.0, -g.y)), R = reflect(V, N); R.y = max(R.y, 0.012); R = normalize(R);
    float c0 = clamp(-dot(V, N), 0.0, 1.0), F = 0.02 + 0.98 * pow(1.0 - c0, 5.0); float f0 = mix(0.20, 0.055, smoothstep(0.012, 0.09, dot(uSky, vec3(0.33)))); F = mix(F, f0 + (1.0 - f0) * pow(1.0 - c0, 3.1), pool * uWater);      // (after dark the eye opens up: lamps and lanterns stand in the water, not in the asphalt)
    F *= mix(0.55, 1.0, pool) * smoothstep(0.02, 0.30, wet) / max(wet, 0.30);      // (the composite multiplies by wet again)
    float rough = mix(0.085, 0.0035, pool) + lost * 1.5;
    // follow the ray through the picture
    vec3 col = vec3(0.0); float got = 0.0, hd = 0.0;
    #if STEPS > 0
    { vec3 S = P + vec3(0.0, 0.01, 0.0); float L = 46.0; vec4 a0 = uVP * vec4(S, 1.0), a1 = uVP * vec4(S + R * L, 1.0); if (a1.w < 0.12) { float t = (a0.w - 0.12) / (a0.w - a1.w); a1 = mix(a0, a1, t); }
      vec3 s0 = vec3(a0.xy / a0.w * 0.5 + 0.5, 1.0 / a0.w), s1 = vec3(a1.xy / a1.w * 0.5 + 0.5, 1.0 / a1.w), sd = s1 - s0; float tm = 1.0;      // cut where it leaves the picture
      if (s1.x < 0.0) tm = min(tm, -s0.x / sd.x); if (s1.x > 1.0) tm = min(tm, (1.0 - s0.x) / sd.x); if (s1.y < 0.0) tm = min(tm, -s0.y / sd.y); if (s1.y > 1.0) tm = min(tm, (1.0 - s0.y) / sd.y); sd *= tm;
      float len = length(sd.xy * uFull); if (len > 3.0) { float t0 = 2.5 / len, pt = t0, j = ign(gl_FragCoord.xy + uSeed), pw = 1.0 / s0.z; bool hit = false; float th = 0.0; vec2 bh = vec2(-1.0); int nb = 0;
        for (int i = 0; i < STEPS; i++) { float f = (float(i) + 0.35 + j * 0.65) / float(STEPS), t = t0 + (1.0 - t0) * f * (0.35 + 0.65 * f); vec3 s = s0 + sd * t; float w = 1.0 / s.z, zs = lin(textureLod(tD, s.xy, 0.0).r); th = 0.10 + abs(w - pw) * 1.6 + zs * 0.012; if (w > zs + 0.05) { if (nb == 0) bh = (s0 + sd * pt).xy; nb += w - zs > 0.9 ? 3 : 1; } else if (nb < 3) nb = 0; if (w > zs + 0.02 && w - zs < th) { hit = true; float lo = pt, hi = t; for (int b = 0; b < 5; b++) { float m = (lo + hi) * 0.5; vec3 v = s0 + sd * m; if (1.0 / v.z > lin(textureLod(tD, v.xy, 0.0).r) + 0.015) hi = m; else lo = m; } if (uWater > 0.5) { vec3 v = s0 + sd * hi; if (1.0 / v.z - lin(textureLod(tD, v.xy, 0.0).r) > 0.05 + abs(w - pw) * 0.12) { hit = false; pt = t; pw = w; continue; } }      /* it only passed behind something thin (a tube under a canopy): go on, or the thing stands in the water as a tall block */ pt = hi; break; } pt = t; pw = w; }
        vec3 s = s0 + sd * (hit ? pt : 1.0); if (!hit && tm >= 1.0 && textureLod(tD, s.xy, 0.0).r >= 1.0) hit = true; if (nb >= 3 && bh.x >= 0.0 && (!hit || textureLod(tD, s.xy, 0.0).r >= 1.0)) { hit = true; s = vec3(bh, max(s.z, 0.02)); }      // it went in through a door or under a roof and nobody saw it again: what was last seen in there, not the sky
             // ran off into the open sky inside the picture
        if (hit) { vec2 e = smoothstep(vec2(0.0), vec2(0.035, 0.05), min(s.xy, 1.0 - s.xy)); got = e.x * e.y; col = min(textureLod(tC, s.xy, 0.0).rgb, vec3(mix(14.0, 3.0, uWater))); hd = abs(1.0 / s.z - a0.w) / max(0.15, abs(dot(R, normalize(vec3(uVP[0][3], uVP[1][3], uVP[2][3]))))); hd = min(hd, 60.0); } } }
    #endif
    if (got < 0.999) { float pd; vec3 pc = min(probe(P + vec3(0.0, 0.05, 0.0), R, clamp(log2(rough * uLod), 0.0, 5.0), pd), vec3(14.0)); col = mix(pc, col, got); hd = mix(pd, hd, got); }
    if (any(isnan(col)) || any(isinf(col))) col = vec3(0.0);
    if (uWater > 0.5) { float lb = max(col.r, max(col.g, col.b)); if (lb > 0.42) {      // a lamp in a yard's puddle: never brighter than about half of itself, and every little wave cuts it into short dashes
      float cut = smoothstep(0.40, 0.60, texture2D(tN, P.xz / 0.83 + uT * vec2(0.004, 0.0022)).b * 0.6 + texture2D(tN, P.zx / 0.27 - uT * vec2(0.003, 0.005)).a * 0.4), hot = smoothstep(0.42, 1.1, lb); col *= (0.42 + (lb - 0.42) / (1.0 + 2.6 * (lb - 0.42))) / lb * mix(1.0, 0.16 + 0.84 * cut, hot); } }
    gl_FragColor = vec4(col * F * uGain, clamp(2.0 * rough * hd / (hd + D) * uFocal, 0.0, 60.0) * (0.02 > c0 ? 0.6 : 1.0) + 0.001);
  }`;
// blur along the picture's vertical (rough water smears lights towards the viewer), then a little sideways; also spreads the result into dry neighbours, so that no dark line follows an edge
const BLUR = `
  uniform sampler2D t; uniform vec2 uPx; uniform float uK, uMax; varying vec2 vUv;
  void main() {
    vec4 c = textureLod(t, vUv, 0.0); float s = c.a >= 0.0 ? c.a : max(max(textureLod(t, vUv + uPx, 0.0).a, textureLod(t, vUv - uPx, 0.0).a), max(textureLod(t, vUv + uPx * 2.0, 0.0).a, textureLod(t, vUv - uPx * 2.0, 0.0).a)); if (s < 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, -1.0); return; }
    float sg = clamp(s * uK, 0.6, uMax), st = max(1.0, sg * 2.2 / float(TAPS)), W = 0.0; vec3 A = vec3(0.0);
    for (int i = -TAPS; i <= TAPS; i++) { float o = float(i) * st; vec4 v = textureLod(t, vUv + uPx * o, 0.0); if (v.a < 0.0) continue; float w = exp(-0.5 * o * o / (sg * sg)); A += v.rgb * w; W += w; }
    gl_FragColor = W > 0.0 ? vec4(A / W, s) : vec4(0.0, 0.0, 0.0, -1.0);
  }`;
const full = (uniforms, fragmentShader, defines = {}, o = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, defines, vertexShader: VSQ, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, ...o }));
const target = () => { const r = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }); return r; };
const _m = new THREE.Matrix4(), _s = new THREE.Sphere(), _f = new THREE.Frustum(), _b = new THREE.Box3(), _v = new THREE.Vector3();
let blankArr = null; const blankArray = () => { if (!blankArr) { blankArr = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); blankArr.needsUpdate = true; } return blankArr; };
let blank1 = null; const blankBox = () => { if (!blank1) { blank1 = new THREE.DataTexture(new Float32Array(16), 4, 1, THREE.RGBAFormat, THREE.FloatType); blank1.needsUpdate = true; } return blank1; };

/** level: 0 off · 1 probes only (phones, low) · 2 short rays · 3 long rays. */
export class WetPass extends Pass {
  constructor(game, worldPass) {
    super(); this.game = game; this.worldPass = worldPass; this.needsSwap = false; this.level = 2; this.off = false; this.A = target(); this.B = target(); this.w = this.h = 4;
    const v2 = () => new THREE.Vector2();
    this.U = { tC: { value: null }, tN: { value: wetNoise() }, tD: { value: null }, tP: { value: blankArray() }, tB: { value: blankBox() }, uFull: { value: v2() }, uSc: { value: v2() }, uVP: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uSky: { value: new THREE.Color(0.2, 0.22, 0.25) }, uNF: { value: v2() }, uFocal: { value: 500 }, uT: { value: 0 }, uDrip: { value: 0 }, uRain: { value: 0 }, uGain: { value: 1.45 }, uSeed: { value: 0 }, uLod: { value: 60 }, uWater: { value: 0 }, uBox: { value: new Array(NB).fill(-1) }, uOut: { value: -1 } };
    probeUsers.add(this.U);
    this.trace = [0, 22, 40, 11].map((n) => full(this.U, TRACE, { STEPS: n }));
    this.blurV = full({ t: { value: this.A.texture }, uPx: { value: v2() }, uK: { value: 1 }, uMax: { value: 26 } }, BLUR, { TAPS: 7 }); this.blurL = full(this.blurV.material.uniforms, BLUR, { TAPS: 4 }); this.blurH = full({ t: { value: this.B.texture }, uPx: { value: v2() }, uK: { value: 0.22 }, uMax: { value: 7 } }, BLUR, { TAPS: 3 });
    this.over = full({ t: { value: this.A.texture } }, 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(max(texture2D(t, vUv).rgb, vec3(0.0)), 1.0); }', {}, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneMinusDstAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  }
  setSize(w, h) { this.w = w; this.h = h; const k = this.level === 1 || this.lite ? 3 : 2; this.A.setSize(Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k))); this.B.setSize(this.A.width, this.A.height); }
  setLevel(l) { if (l === this.level) return; this.level = l; this.setSize(this.w, this.h); }
  /** Is any wet area in view? */
  seen(cam) { const L = this.game.world?.wetMeshes; if (!L?.length) return false; _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const m of L) { if (!m.visible || !m.parent) continue; const rs = m.userData.rects; if (!rs) { _s.copy(m.geometry.boundingSphere); if (_f.intersectsSphere(_s)) return true; continue; } for (const r of rs) { _b.min.set(r.x0, r.y - 0.1, r.z0); _b.max.set(r.x1, r.y + 0.1, r.z1); if (_f.intersectsBox(_b) && _b.distanceToPoint(_v.setFromMatrixPosition(cam.matrixWorld)) < 90) return true; } } return false; }
  render(renderer, writeBuffer, readBuffer) {
    const g = this.game, W = g.world, tgt = this.worldPass.target, cam = g.camera; if (!this.level || this.off || !W || !tgt?.depthTexture || !this.seen(cam)) return;
    const lite = this.level === 2 && !!W.damp; if (lite !== !!this.lite) { this.lite = lite; this.setSize(this.w, this.h); }      // 画質「中」 on the maps with a sky: a third of the picture's size, short rays
    const U = this.U, pr = W.probes, ac = renderer.autoClear, H = this.A.height; renderer.autoClear = false; U.tC.value = readBuffer.texture; U.tD.value = tgt.depthTexture; U.uFull.value.set(readBuffer.width, readBuffer.height); U.uSc.value.set(readBuffer.width / this.A.width, readBuffer.height / this.A.height); U.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.uInv.value.copy(U.uVP.value).invert(); U.uEye.value.setFromMatrixPosition(cam.matrixWorld); U.uNF.value.set(cam.near, cam.far); U.uFocal.value = H * 0.5 * cam.projectionMatrix.elements[5]; U.uT.value = (g.time || 0) % 3600; U.uDrip.value = W.drip || 0; U.uWater.value = W.damp ? 1 : 0;      /* standing water under a sky: seen from standing height, too, it shows the house and not only the bottom */ U.uRain.value = g.weather?.cur?.rain ? 1 : 0;
    if (pr) { U.tP.value = pr.texture; U.tB.value = pr.box; const e = U.uEye.value, L = pr.near ||= []; L.length = 0; pr.list.forEach((q, i) => { if (!q.ok || q.out) return; L.push([Math.hypot(Math.max(q.b0[0] - e.x, 0, e.x - q.b1[0]), Math.max(q.b0[1] - e.y, 0, e.y - q.b1[1]) * 2, Math.max(q.b0[2] - e.z, 0, e.z - q.b1[2])), i]); }); L.sort((a, b) => a[0] - b[0]); for (let i = 0; i < NB; i++) U.uBox.value[i] = L[i] ? L[i][1] : -1; const o = pr.list.findIndex((q) => q.out && q.ok); U.uOut.value = o; U.uLod.value = pr.size * 0.5; } else { U.tP.value = blankArray(); U.tB.value = blankBox(); U.uBox.value.fill(-1); U.uOut.value = -1; }
    const fog = g.scene.fog; if (fog) U.uSky.value.copy(fog.color);
    // water is only ever seen below the horizon: leave the rest of the picture alone (the margin is for the blur and a tilted head)
    _v.set(0, 0, -1).transformDirection(cam.matrixWorld); _v.y = 0; const fl = _v.length(); let top = 1;
    if (fl > 0.05) { const m = _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, x = _v.x / fl, z = _v.z / fl, cw = m[3] * x + m[11] * z; if (cw > 0.05) top = Math.min(1, (m[1] * x + m[9] * z) / cw * 0.5 + 0.5 + 0.10 + Math.abs(cam.matrixWorld.elements[1]) * 1.2); }
    if (top <= 0) { renderer.autoClear = ac; return; }
    const out = this.renderToScreen ? null : readBuffer, cut = [this.A, this.B, out]; for (const t of cut) if (t && top < 1) { t.scissor.set(0, 0, t.width, Math.ceil(t.height * top)); t.scissorTest = true; }
    renderer.setRenderTarget(this.A); this.trace[lite ? 3 : this.level - 1].render(renderer);
    const v = this.blurV.material.uniforms, h = this.blurH.material.uniforms; v.uPx.value.set(0, 1 / H); h.uPx.value.set(1 / this.A.width, 0); renderer.setRenderTarget(this.B); (lite ? this.blurL : this.blurV).render(renderer); renderer.setRenderTarget(this.A); this.blurH.render(renderer);
    renderer.setRenderTarget(out); this.over.render(renderer); renderer.autoClear = ac; if (top < 1) for (const t of cut) if (t) { t.scissor.set(0, 0, t.width, t.height); t.scissorTest = false; }
  }
  dispose() { probeUsers.delete(this.U); this.A.dispose(); this.B.dispose(); for (const q of [...this.trace, this.blurV, this.blurL, this.blurH, this.over]) { q.material.dispose(); q.dispose(); } }
}
/** Put the sheets of a map into its scene (call when the map is built). */
export function addWet(world, list) { if (!list?.length) return null; const m = wetSheets(list); m.userData.rects = list.map((r) => ({ x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, y: r.h ? r.h((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2) : r.y })); world.objects.add(m); (world.wetMeshes ||= []).push(m); return m; }
