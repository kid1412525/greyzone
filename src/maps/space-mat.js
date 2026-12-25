// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: textures, materials and shaders.
//  • Lazy texture loader (public/textures/space/*.webp, 6.9 MB, only fetched for this map). Normal maps are
//    decoded on the GPU: from a grey height map or from two grey images side by side (X | Y [| AO]).
//  • Lighting model shared by every static surface of the map (patchLit):
//      sun      near: the engine's shadow map · far: one static shadow map of the whole site (StaticSun),
//               so the hard, long lunar shadows reach the horizon
//      outdoors ambient = light bounced off the ground, almost nothing from the black sky
//      indoors  lamps are baked into the vertices (aL0 = lamps on, aL1 = emergency lights), scaled per power zone
//  • Regolith (ground, rocks): flat Lommel–Seeliger reflectance with an opposition surge instead of Lambert.
// ============================================================
import '../light-loop.js';   // changes the light chunk that is read below
import * as THREE from 'three';
import { OCT_GLSL, wetNoise } from '../fx/wet.js';
import { GRIME_GLSL } from '../fx/grime.js';
import { fxTexture } from '../fx/puffs.js';
import { canvasTexture } from '../utils.js';

const ROOT = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'textures/space/';
export const ZONES = 40;

/** Uniforms shared by all materials of the map (updated by the runtime). */
export const U = {
  uPow: { value: new Float32Array(ZONES).fill(1) },            // lamp power per zone (0 = emergency lights only)
  uOutSky: { value: new THREE.Color(0.012, 0.014, 0.02) },     // outdoor ambient from above / from the ground
  uOutGnd: { value: new THREE.Color(0.16, 0.152, 0.138) },
  uEnvK: { value: new THREE.Vector2(0.5, 0.5) },               // reflection strength outdoors / indoors
  uSS: { value: null }, uSSM: { value: new THREE.Matrix4() }, uSSP: { value: new THREE.Vector4(0, 0.0004, 26, 38) }, uSSN: { value: 0.08 },
  uSunD: { value: new THREE.Vector3(0, 1, 0) }, uT: { value: 0 }, uHaze: { value: 0 }, uRelief: { value: 1 },   // haze of the charged-dust weather · strength of the painted-on ground relief (less with a low sun)
  uCratN: { value: null }, uCratT: { value: null }, uRegN: { value: null }, uMacN: { value: null }, uFootN: { value: null },
};

/** Moving parts (doors, shutters): one texel each — r = how far it is open (0..1), gba = colour of its status lamp. */
export const PARTS = 128;
const partData = new Float32Array(PARTS * 4);
U.uParts = { value: new THREE.DataTexture(partData, PARTS, 1, THREE.RGBAFormat, THREE.FloatType) }; U.uParts.value.needsUpdate = true;
export function setPart(i, k, col = null) { const q = i * 4; if (partData[q] === k && !col) return; partData[q] = k; if (col) { partData[q + 1] = col[0]; partData[q + 2] = col[1]; partData[q + 3] = col[2]; } U.uParts.value.needsUpdate = true; }

// ------------------------------------------------------------------ textures
const cache = new Map();
let LOW = false;   // quality 低 / phones: pictures above 512 px at half size (a quarter of the memory)
const half = (i) => { if (!LOW || i.width < 1024) return i; const c = document.createElement('canvas'); c.width = i.width >> 1; c.height = i.height >> 1; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); return c; };
let jobs = [], loading = 0, readyCbs = [];
const px = (r, g, b, srgb) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
const PLACE = { c: () => px(150, 150, 148, true), e: () => px(0, 0, 0, true), g: () => px(128, 128, 128), o: () => px(255, 150, 0), n: () => px(128, 128, 255) };

function image(file) {
  loading++;
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => { console.warn('[space] texture missing', file); res(null); }; i.src = ROOT + file + '.webp'; })
    .then((i) => { loading--; if (!loading) { const l = readyCbs; readyCbs = []; setTimeout(() => l.forEach((f) => f()), 0); } return i; });
}
function setup(t, o) { t.wrapS = THREE.RepeatWrapping; t.wrapT = o.clampT ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = o.aniso ?? 8; return t; }

/** Colour / data texture that swaps its image in when it arrives. kind: 'c' sRGB colour, 'g' grey data, 'o' AO-roughness-metal. */
export function tex(name, kind = 'c', o = {}) {
  const k = name + ':' + kind; if (cache.has(k)) return cache.get(k);
  const ph = PLACE[kind](), t = new THREE.Texture(ph.image); t.isDataTexture = false;
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d'), d = ph.image.data; g.fillStyle = `rgb(${d[0]},${d[1]},${d[2]})`; g.fillRect(0, 0, 1, 1);
  t.image = cv; if (kind === 'c' || kind === 'e') t.colorSpace = THREE.SRGBColorSpace; setup(t, o); t.needsUpdate = true; cache.set(k, t);
  image(name).then((i) => { if (!i) return; t.dispose(); t.image = half(i); t.needsUpdate = true; });
  return t;
}

const NORMAL_FS = `
  uniform sampler2D tSrc; uniform vec2 uPx; uniform float uMode, uScale; varying vec2 vUv;
  float h(vec2 o){ return texture2D(tSrc, vUv + o * uPx).r; }
  void main(){
    if (uMode < 0.5) {   // height -> normal (Scharr)
      float a = h(vec2(-1,-1)), b = h(vec2(0,-1)), c = h(vec2(1,-1)), d = h(vec2(-1,0)), f = h(vec2(1,0)), g = h(vec2(-1,1)), i = h(vec2(0,1)), j = h(vec2(1,1));
      vec2 s = vec2((c - a) * 3.0 + (f - d) * 10.0 + (j - g) * 3.0, (g - a) * 3.0 + (i - b) * 10.0 + (j - c) * 3.0) / 32.0 * uScale;
      gl_FragColor = vec4(normalize(vec3(-s, 1.0)) * 0.5 + 0.5, 1.0);
    } else {
      float n = uMode;   // 2 or 3 images side by side
      vec2 xy = vec2(texture2D(tSrc, vec2(vUv.x / n, vUv.y)).r, texture2D(tSrc, vec2((vUv.x + 1.0) / n, vUv.y)).r) * 2.0 - 1.0;
      float ao = n > 2.5 ? texture2D(tSrc, vec2((vUv.x + 2.0) / n, vUv.y)).r : 1.0;
      gl_FragColor = vec4(vec3(xy, sqrt(max(0.02, 1.0 - dot(xy, xy)))) * 0.5 + 0.5, ao);
    }
  }`;
let quad = null;
function runJob(r, j) {
  if (!quad) {
    const m = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uMode: { value: 0 }, uScale: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: NORMAL_FS, depthTest: false, depthWrite: false, toneMapped: false });
    quad = { m, s: new THREE.Scene(), c: new THREE.Camera() }; const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; quad.s.add(q);
  }
  const src = new THREE.Texture(j.img); src.generateMipmaps = false; src.minFilter = src.magFilter = j.mode ? THREE.NearestFilter : THREE.LinearFilter; src.wrapS = src.wrapT = THREE.RepeatWrapping; src.needsUpdate = true;
  const n = Math.max(1, j.mode), w = Math.round(j.img.width / n), h = j.img.height, u = quad.m.uniforms;
  u.tSrc.value = src; u.uPx.value.set(1 / w, 1 / h); u.uMode.value = j.mode; u.uScale.value = j.scale;
  const rt = j.rt; rt.setSize(w, h);
  const prev = r.getRenderTarget(), ac = r.autoClear; r.setRenderTarget(rt); r.render(quad.s, quad.c); r.setRenderTarget(prev); r.autoClear = ac;
  src.dispose();
}
/** Normal map (render-target texture; flat until decoded). mode 0: height map, metres * px/m = `scale`; 2: X | Y; 3: X | Y | AO. */
export function normalTex(name, mode = 0, scale = 1, o = {}) {
  const k = name + ':n'; if (cache.has(k)) return cache.get(k);
  const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  setup(rt.texture, o); rt.texture.name = name; cache.set(k, rt.texture);
  jobs.push({ rt, flat: true });
  image(name).then((img) => { if (img) jobs.push({ rt, img: half(img), mode, scale: LOW && !mode && img.width >= 1024 ? scale / 2 : scale }); });
  return rt.texture;
}
/** Decode whatever arrived (call once per frame while the map is up; cheap when idle). */
export function pumpTextures(r) {
  if (!jobs.length || !r) return;
  const l = jobs; jobs = [];
  for (const j of l) {
    if (j.flat) { const p = r.getRenderTarget(), c = new THREE.Color(), a = r.getClearAlpha(); r.getClearColor(c); r.setRenderTarget(j.rt); r.setClearColor(new THREE.Color().setRGB(0.5, 0.5, 1, THREE.LinearSRGBColorSpace), 1); r.clear(true, false, false); r.setClearColor(c, a); r.setRenderTarget(p); } else runJob(r, j);
  }
}
// ------------------------------------------------------------------ light bounced off the sunlit ground and hulls
// A volume of probes over the site (tools/space/bounce.mjs): mean radiance and its direction per light state. The sky is black, so this is
// all the fill light outdoors: shaded walls glow towards the lit ground, alleys sink into the dark, the ground brightens beside a white hull.
const VN = 133, VL = 11, vol3 = (d, n, l) => { const t = new THREE.Data3DTexture(d, n, n, l); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
U.uVol = { value: vol3(new Uint8Array([128, 128, 128, 0]), 1, 1) }; U.uVolC = { value: new THREE.Vector4(0, 0, 0, 0) }; U.uVolR = { value: 1 }; let volPx = null, volWait = false, volSt = 0;
function volFill() { const d = new Uint8Array(VN * VN * VL * 4), W = VN * VL; for (let c = 0; c < 4; c++) for (let j = 0; j < VN; j++) for (let k = 0; k < VL; k++) for (let i = 0; i < VN; i++) d[((k * VN + j) * VN + i) * 4 + (c ? c - 1 : 3)] = volPx[((volSt * 4 + c) * VN + j) * W + k * VN + i]; U.uVol.value.dispose(); U.uVol.value = vol3(d, VN, VL); U.uVolC.value.w = 1; { const l = []; for (let j = 8; j < VN - 8; j += 3) for (let i = 8; i < VN - 8; i += 3) { const v = d[((5 * VN + j) * VN + i) * 4 + 3] / 255; l.push(v * v * 0.12); } l.sort((a, b) => a - b); volRef = l[Math.floor(l.length * 0.6)]; volSet(); } }
/** state: 0 day, 1 low sun, 2 earthlight · col: colour × strength of the light · k: how much of the bounce to keep. */
let volRef = 0; const volSet = () => { const c = U.uVolC.value; U.uVolR.value = Math.max(1e-4, volRef * (c.x + c.y + c.z) / 3); };
export function setBounce(state, col, I, k) {
  const c = U.uVolC.value; c.set(col.r * I * k, col.g * 0.975 * I * k, col.b * 0.93 * I * k, c.w); volSet(); if (state === volSt && (volPx || volWait)) return; volSt = state; if (volPx) { volFill(); return; } if (volWait) return; volWait = true;
  image('bounce').then((i) => { if (!i) return; const cv = document.createElement('canvas'); cv.width = i.width; cv.height = i.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, i.width, i.height).data, p = new Uint8Array(i.width * i.height); for (let q = 0; q < p.length; q++) p[q] = d[q * 4]; volPx = p; volFill(); });
}
export const texturesReady = () => (loading ? new Promise((res) => readyCbs.push(res)) : Promise.resolve());

// ------------------------------------------------------------------ one static shadow map for the whole site
export class StaticSun {
  constructor() { this.rt = null; this.key = ''; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 2); this.mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); }

  /** Render the depth of everything static once. `half`: site half extent, `hide`: objects to leave out. */
  render(renderer, scene, dir, half, size, hide = []) {
    if (!this.rt || this.rt.width !== size) {
      this.rt?.dispose(); this.rt?.depthTexture?.dispose();
      const dt = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
      this.rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: dt, generateMipmaps: false, format: THREE.RedFormat });
    }
    const c = this.cam, d = dir.clone().normalize(), up = Math.abs(d.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    c.position.copy(d).multiplyScalar(400); c.up.copy(up); c.lookAt(0, 0, 0); c.updateMatrixWorld();
    // fit the box: site footprint, heights -9 .. 34
    const b = new THREE.Box3(), v = new THREE.Vector3(), inv = c.matrixWorldInverse.copy(c.matrixWorld).invert();
    for (const x of [-half, half]) for (const z of [-half, half]) for (const y of [-9, 34]) b.expandByPoint(v.set(x, y, z).applyMatrix4(inv));
    c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; c.near = -b.max.z - 60; c.far = -b.min.z + 20; c.updateProjectionMatrix();
    const vis = [], off = (o) => { if (o.visible) { vis.push(o); o.visible = false; } };
    for (const o of hide) o && off(o);
    scene.traverse((o) => { if (o.isSprite || o.isPoints || o.isLine) off(o); else if (o.isMesh && (!o.castShadow || o.userData.noStatic)) { if (o.visible) { vis.push(o); o.layers.disable(0); } } });
    const pm = scene.overrideMaterial, bg = scene.background, sm = renderer.shadowMap.autoUpdate, prev = renderer.getRenderTarget();
    scene.overrideMaterial = this.mat; scene.background = null; renderer.shadowMap.autoUpdate = false;
    const nu = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(prev);
    scene.overrideMaterial = pm; scene.background = bg; renderer.shadowMap.autoUpdate = sm; renderer.shadowMap.needsUpdate = nu;
    for (const o of vis) { o.visible = true; o.layers.enable(0); }
    const B = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    U.uSSM.value.copy(B).multiply(c.projectionMatrix).multiply(inv);
    U.uSS.value = this.rt.depthTexture;
    const range = c.far - c.near, texel = (c.right - c.left) / size;
    U.uSSP.value.set(1 / size, Math.max(0.05, texel * 1.4) / range, 24, 36); U.uSSN.value = texel * 1.6; this.range = range;
    U.uSSB.value = 100 / range;   // the engine's own shadow box reaches 110 m towards the sun (postfx.js fitSun)
  }
  off() { U.uSSP.value.x = 0; }
  dispose() { this.off(); this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = null; U.uSS.value = null; }
}
U.uSSB = { value: 0.05 };
U.uIceL = { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) };   // lamps that glint in the ice of the mine (position, strength): baked light has no highlights
// local reflections: pictures of the rooms (src/fx/wet.js Probes). uPrbZ per zone: layer above / below a height, that height
U.uPrb = { value: (() => { const t = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); t.needsUpdate = true; return t; })() }; U.uPrbB = { value: (() => { const t = new THREE.DataTexture(new Float32Array(16), 4, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; })() }; U.uPrbZ = { value: Array.from({ length: ZONES }, () => new THREE.Vector3(-1, -1, -1e4)) };
// dirt per zone (src/fx/grime.js): floor height, flood line above it, soot, leaks
U.tGr = { value: null }; U.uGr = { value: Array.from({ length: ZONES }, () => new THREE.Vector4(0, 0, 0, 0)) };

// ------------------------------------------------------------------ shader patches
const C = THREE.ShaderChunk;
const SUN_KEY = 'getDirectionalLightInfo( directionalLight, directLight );';
const PARS_V = `
attribute vec4 aL0; attribute vec4 aL1; varying vec4 vL0; varying vec4 vL1; varying vec3 vWP; varying vec3 vWN;`;
const MAIN_V = `
vL0 = vec4(aL0.rgb * aL0.rgb, aL0.a); vL1 = vec4(aL1.rgb * aL1.rgb, aL1.a);`;
const WP_V = `
{ vec4 wpos = vec4(transformed, 1.0); vec3 wn = objectNormal;
#ifdef USE_INSTANCING
  wpos = instanceMatrix * wpos; wn = mat3(instanceMatrix) * wn;
#endif
  vWP = (modelMatrix * wpos).xyz; vWN = normalize(mat3(modelMatrix) * wn); }`;
const PARS_F = `
varying vec4 vL0; varying vec4 vL1; varying vec3 vWP; varying vec3 vWN;
uniform float uPow[${ZONES}]; uniform vec3 uOutSky, uOutGnd; uniform vec2 uEnvK; uniform highp sampler2D uSS; uniform mat4 uSSM; uniform vec4 uSSP; uniform float uSSN, uSSB;
uniform highp sampler3D uVol; uniform vec4 uVolC; uniform float uVolR; uniform highp sampler2DArray uPrb; uniform highp sampler2D uPrbB; uniform vec3 uPrbZ[${ZONES}]; uniform sampler2D tGr; uniform vec4 uGr[${ZONES}];${OCT_GLSL}${GRIME_GLSL}
vec3 spProbe(float lay, vec3 p, vec3 r, float rough) { int l = int(lay + 0.5); return textureLod(uPrb, vec3(octUV(boxDir(p, r, texelFetch(uPrbB, ivec2(0, l), 0).xyz, texelFetch(uPrbB, ivec2(1, l), 0).xyz, texelFetch(uPrbB, ivec2(2, l), 0).xyz)), lay), rough * (1.7 - 0.7 * rough) * 6.0).rgb; }
vec3 spBounce(vec3 n) {
  vec3 q = vWP + vWN * 0.9; vec4 s = texture(uVol, vec3((q.xz + 132.0) * 0.5 + 0.5, 4.5 + 2.0 * asinh((q.y - 0.5) * 0.5)) / vec3(133.0, 133.0, 11.0));
  return uVolC.rgb * s.a * s.a * 0.12 * max(0.14, 1.0 + dot(s.rgb * 4.0 - 2.0, n));
}
/** Regolith outdoors: kicked and blown up the foot of everything that stands on the ground, a film on ledges. */
void spDust(inout vec3 c, inout float ro, inout float me) {
  if (vL1.a < 0.08 || vWP.y > 3.4 || vWP.y < -1.0) return; float s = abs(vWN.x) > abs(vWN.z) ? vWP.z : vWP.x, a = texture2D(tGr, vec2(s / 7.3, 0.31)).r, b = texture2D(tGr, vec2(s / 1.9, vWP.y / 1.3)).g, d = texture2D(tGr, vWP.xz / 0.9 + vWP.y / 1.1).r;
  float up = smoothstep(0.55, 0.95, vWN.y), h = 0.55 + 3.3 * a * a, k = (1.0 - smoothstep(0.0, h, vWP.y - (b - 0.5) * 0.55)) * (0.62 + 0.50 * d) * (1.0 - 0.5 * up); k = max(k, up * 0.55 * smoothstep(0.35, 0.65, d + 0.12) * step(vWP.y, 2.6)); k = max(k, 0.30 * (1.0 - up) * smoothstep(2.4, 0.2, vWP.y) * (0.55 + 0.9 * b)); k = clamp(k, 0.0, 0.90) * smoothstep(0.08, 0.28, vL1.a);
  c = mix(c, vec3(0.226, 0.219, 0.205) * (0.85 + 0.3 * d), k); ro = mix(ro, 0.97, k); me *= 1.0 - k;
}
float spSun(float dist, vec3 wn) {
  if (uSSP.x <= 0.0) return 1.0;
  vec3 c = (uSSM * vec4(vWP + wn * uSSN, 1.0)).xyz;
  if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float k = smoothstep(uSSP.z, uSSP.w, dist);
  float z = c.z - mix(uSSB, uSSP.y, k);          // close up only far-away occluders count: the engine's shadow map does the rest
  vec2 p = c.xy / uSSP.x - 0.5, f = fract(p), b = (floor(p) + 0.5) * uSSP.x; float t = uSSP.x;
  vec4 s = vec4(step(z, texture2D(uSS, b).r), step(z, texture2D(uSS, b + vec2(t, 0.0)).r), step(z, texture2D(uSS, b + vec2(0.0, t)).r), step(z, texture2D(uSS, b + vec2(t, t)).r));
  return mix(mix(s.x, s.y, f.x), mix(s.z, s.w, f.x), f.y);
}`;
const LIGHTS_BEGIN = C.lights_fragment_begin.replace(SUN_KEY, SUN_KEY + '\n\t\tdirectLight.color *= spSunK;');
if (!C.lights_fragment_begin.includes(SUN_KEY)) console.warn('[space] three.js light chunk changed: no static shadows');
const LIT_F = `
float spDist = length(vViewPosition); float spSunK = spSun(spDist, vWN);
${LIGHTS_BEGIN}`;
const AMB_F = `
#include <lights_fragment_maps>
{ // outdoors: ground bounce; indoors: baked lamps
  float outK = vL1.a; float pw = uPow[int(vL0.a * 255.0 + 0.5)];
  vec3 wn2 = inverseTransformDirection(normal, viewMatrix);
  vec3 ambO = mix(uOutGnd, uOutSky, 0.5 + 0.5 * wn2.y); float site = uVolC.w * (1.0 - smoothstep(125.0, 131.0, max(abs(vWP.x), abs(vWP.z)))) * outK;
  if (site > 0.0) ambO = mix(ambO, spBounce(wn2) + uOutSky, site);
  vec3 amb = ambO * outK + (vL0.rgb * pw + vL1.rgb * (1.0 - pw * 0.85)) * 4.0;
  irradiance = amb * PI; iblIrradiance = vec3(0.0);
  float lum = dot(amb, vec3(0.3333)); float open_ = site > 0.0 ? clamp(dot(ambO, vec3(0.3333)) / max(1e-4, uVolR), 0.10, 1.35) : 1.0; vec3 pz = uPrbZ[int(vL0.a * 255.0 + 0.5)]; float lay = vWP.y < pz.z ? pz.y : pz.x;
  if (lay >= 0.0 && outK < 0.5) radiance = spProbe(lay, vWP + vWN * 0.02, inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix), material.roughness);
  else radiance *= mix(uEnvK.y * min(1.0, 0.06 + lum * 1.5), uEnvK.x * open_, outK);
}`;

/** Vertex part of the moving parts: aSlide = travel (m) when fully open + part index. */
const PART_V = '#include <common>\nattribute vec4 aSlide; uniform highp sampler2D uParts;';
const PART_M = '#include <begin_vertex>\nvec4 spPart = texelFetch(uParts, ivec2(int(aSlide.w + 0.5), 0), 0); transformed += aSlide.xyz * spPart.r;';
const partExtra = (sh) => { sh.uniforms.uParts = U.uParts; sh.vertexShader = sh.vertexShader.replace('#include <common>', PART_V).replace('#include <begin_vertex>', PART_M); };

/** Give a MeshStandardMaterial the lighting model above. extra(sh) may patch further. */
const COL8 = `#include <color_vertex>
#ifdef USE_COLOR_ALPHA
  vColor = vec4(2.0 * color.rgb * color.rgb, 1.0);   // 8-bit sqrt(colour / 2), see SpaceKit.finish()
#endif`;
export function patchLit(mat, key = '', extra = null) {
  mat.defines = { ...mat.defines, ...(mat.userData.dust ? { SP_DUST: 1 } : {}), GR_CONC: mat.userData.conc ? '1.0' : '0.0', ...(mat.userData.wear ? { GR_WEAR: Number(mat.userData.wear).toFixed(2) } : {}) };
  mat.onBeforeCompile = (sh) => {
    if (!mat.transparent || mat.userData.col8) sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', COL8);   // (track decals carry a real alpha)
    for (const k of ['uPow', 'uOutSky', 'uOutGnd', 'uVol', 'uVolC', 'uVolR', 'uPrb', 'uPrbB', 'uPrbZ', 'tGr', 'uGr', 'uEnvK', 'uSS', 'uSSM', 'uSSP', 'uSSN', 'uSSB']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + PARS_V).replace('#include <begin_vertex>', '#include <begin_vertex>' + MAIN_V).replace('#include <project_vertex>', '#include <project_vertex>' + WP_V);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + PARS_F).replace('#include <normal_fragment_begin>', '{ vec4 gF = uGr[int(vL0.a * 255.0 + 0.5)];\n#ifdef GR_WEAR\n if (gF.z > 0.01) grWear(tGr, vWP, vWN, gF, GR_WEAR, length(vViewPosition), diffuseColor.rgb, roughnessFactor, metalnessFactor);\n#endif\n if (gF.y > 0.0) grFlood(tGr, vWP, vWN, gF, GR_CONC, diffuseColor.rgb, roughnessFactor, metalnessFactor); }\n#ifdef SP_DUST\n spDust(diffuseColor.rgb, roughnessFactor, metalnessFactor);\n#endif\n#include <normal_fragment_begin>').replace('#include <lights_fragment_begin>', LIT_F).replace('#include <lights_fragment_maps>', AMB_F);
    extra?.(sh); if (!sh.fragmentShader.includes('spCap')) sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float spCap = max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.g); if (spCap > 0.9) reflectedLight.directSpecular *= (0.9 + 1.5 * (1.0 - exp(-(spCap - 0.9) / 1.5))) / spCap; }');   // the sun mirrored in a waxed floor: bright, but not a white-out
  };
  mat.shadowSide = THREE.DoubleSide;   // thin shells: the sunlit side must cast too, or light leaks along the ceilings
  mat.customProgramCacheKey = () => 'sp_lit' + key;
  return mat;
}

// regolith reflectance: flat towards the limb, bright with the sun behind you
const MOON_PARS = `
void RE_Direct_Moon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  float mu0 = saturate( dot( geometryNormal, directLight.direction ) ); float mu = saturate( dot( geometryNormal, geometryViewDir ) );
  float cg = dot( directLight.direction, geometryViewDir );
  // far hills: one pixel covers slopes of every kind, so the edge of the light is a gradient there and not a cut
  float farK = smoothstep( 90.0, 260.0, length( geometryPosition ) );
  float ls = ( 2.0 + 0.6 * farK ) * mu0 / ( mu0 + mu + mix( 0.08, 0.34, farK ) );
  float phase = 0.74 + 0.40 * pow( 0.5 + 0.5 * cg, 3.0 ) + 0.42 * exp( ( cg - 1.0 ) * 26.0 );
  reflectedLight.directDiffuse += directLight.color * mix( mu0, ls, 0.5 ) * phase * BRDF_Lambert( material.diffuseContribution );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Moon`;
const moonBRDF = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + MOON_PARS); };

/** Ground shader: everything from world position. aMix = (footprints, graded / rolled, fresh ejecta). */
function groundExtra(low) {
  return (sh) => {
    moonBRDF(sh);
    for (const k of ['uCratN', 'uCratT', 'uRegN', 'uMacN', 'uFootN', 'uRelief']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMix; varying vec3 vMix;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix = aMix;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMix; uniform float uRelief; uniform sampler2D uCratN, uCratT, uRegN, uMacN, uFootN;
      vec2 spN(sampler2D t, vec2 uv) { return texture2D(t, uv).xy * 2.0 - 1.0; }
      vec2 spQ(sampler2D t, vec2 uv) { vec2 g = spN(t, uv); return vec2(0.829 * g.x + 0.559 * g.y, -0.559 * g.x + 0.829 * g.y); }      // read in the turned frame Q, back in P
      // one clean bowl per cell (it stays inside its cell, so one look-up is enough): xy = slope, z = floor tone, w = fresh ejecta
      vec4 spPit(vec2 p, float c, float share, float seed) {
        vec2 id = floor(p / c), h = fract(sin(vec2(dot(id, vec2(127.1, 311.7)) + seed, dot(id, vec2(269.5, 183.3)) + seed)) * 43758.5453), k = fract(h * 57.31 + h.yx * 13.7);
        if (k.x > share) return vec4(0.0);
        float r = c * mix(0.075, 0.27, k.y * k.y), old = fract(k.x * 91.7 + h.y), m = r * 1.75 / c; vec2 d = p - (id + mix(vec2(m), vec2(1.0 - m), h)) * c; float l = length(d) + 1e-4; d /= l;
        float a = atan(d.y, d.x), t = l / (r * (1.0 + 0.055 * sin(a * 2.0 + h.x * 40.0) + 0.035 * sin(a * 5.0 + h.y * 40.0))); if (t > 1.75) return vec4(0.0);
        float w = mix(0.05, 0.17, old), inn = 1.0 - smoothstep(1.0 - w, 1.0 + w, t), s = mix(0.62, 0.24, old) * inn * t * (0.35 + 0.65 * t) - mix(0.26, 0.07, old) * (1.0 - inn) * pow(max(t, 0.5), -4.0) * (1.0 - smoothstep(1.35, 1.75, t));
        return vec4(-d * s, inn * (1.0 - t * t), (1.0 - old) * (1.0 - smoothstep(0.95, 1.7, t)) * (1.0 - 0.6 * inn));
      }
      vec4 spPits(vec2 P, vec2 Q, float gd) {
        vec4 a = spPit(P + 3.7, 9.3, 0.62, 1.7), b = spPit(Q + 1.3, 6.1, 0.50, 9.1); b.xy = vec2(0.829 * b.x + 0.559 * b.y, -0.559 * b.x + 0.829 * b.y); a += b * (1.0 - smoothstep(110.0, 190.0, gd));
        a += spPit(P + 0.9, 2.9, 0.55, 4.3) * (1.0 - smoothstep(45.0, 85.0, gd));
        if (gd < 34.0) { b = spPit(Q, 1.23, 0.60, 6.7); b.xy = vec2(0.829 * b.x + 0.559 * b.y, -0.559 * b.x + 0.829 * b.y); a += b * (1.0 - smoothstep(16.0, 34.0, gd)); }
        return a;
      }`)
      .replace('#include <map_fragment>', `
      vec2 P = vec2(vWP.x, -vWP.z); vec2 Q = vec2(P.x * 0.829 - P.y * 0.559, P.x * 0.559 + P.y * 0.829);
      float gd = length(vViewPosition); float graded = vMix.y; vec4 pit = spPits(P, Q, gd) * (1.0 - smoothstep(0.25, 0.75, graded)) * (1.0 - 0.9 * vMix.z) * (1.0 - 0.7 * vMix.x);
      float tn = texture2D(uCratT, P / 26.0).r, tb = texture2D(uCratT, Q / 97.0 + 0.31).r;
      diffuseColor.rgb = vec3(1.0) * (0.70 + 0.60 * mix(tn, 0.5, graded * 0.75)) * (0.80 + 0.40 * tb) * (1.0 - 0.15 * vMix.x) * (1.0 - 0.10 * pit.z + 0.16 * pit.w) * (1.0 - 0.24 * smoothstep(0.1, 0.9, vMix.z + (tn - 0.5) * 0.5) * smoothstep(0.0, 0.3, vMix.z));`)
      .replace('#include <normal_fragment_maps>', `
      { vec3 Nw = normalize(vWN);
        float tz = texture2D(uCratT, P / 61.0 + 0.37).r; float br = 0.45 + 1.1 * smoothstep(0.32, 0.68, mix(tb, tz, 0.5));
        vec2 g = (spN(uCratN, P / 26.0) * (0.55 + 0.45 * br) + spQ(uCratN, Q / 71.0 + 0.61) * 0.35) * mix(0.34, 0.16, graded) * (1.0 - 0.75 * vMix.z) * uRelief;
        g += spQ(uCratN, Q / 113.0 + 0.17) * mix(0.26, 0.08, graded) * smoothstep(8.0, 60.0, gd) * uRelief;
        g += spN(uCratN, P / 7.3 + 0.23) * mix(0.15, 0.10, graded) * (1.0 - 0.8 * vMix.z) * (1.0 - smoothstep(16.0, 46.0, gd)) * uRelief;      // hand-sized to metre-sized pits
        g += spQ(uRegN, Q / 3.1) * mix(0.22, 0.32, graded) * (1.0 - 0.5 * smoothstep(20.0, 90.0, gd));
        g *= mix(0.42, 1.0, smoothstep(0.03, 0.34, abs(dot(Nw, normalize(cameraPosition - vWP)))));      // seen flat, the pits would shrink to ripples
        g += pit.xy * mix(1.0, uRelief, 0.5);
        ${low ? '' : `float nr = 1.0 - smoothstep(3.0, 11.0, gd);
        if (nr > 0.0) g += spN(uMacN, P / 0.62) * 0.55 * nr;
        float fp = vMix.x * (1.0 - smoothstep(30.0, 60.0, gd));
        if (fp > 0.01) { vec2 f1 = spN(uFootN, vec2(P.x / 1.55, P.y / 3.1)), f2 = spN(uFootN, vec2(Q.y / 1.55, Q.x / 3.1) + 0.43); f2 = vec2(f2.y, f2.x); f2 = vec2(0.829 * f2.x + 0.559 * f2.y, -0.559 * f2.x + 0.829 * f2.y); g = mix(g, g * 0.35 + (length(f1) > length(f2) ? f1 : f2) * 1.05, fp); }`}
        normal = normalize((viewMatrix * vec4(normalize(vec3(Nw.x + g.x, Nw.y, Nw.z - g.y)), 0.0)).xyz); }`);
  };
}
/** Rocks: normal + AO sheet, regolith dust on the upward faces. */
const rockExtra = (sh) => {
  moonBRDF(sh);
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
    float rao = texture2D(normalMap, vNormalMapUv).a; float up = smoothstep(0.35, 0.95, vWN.y);
    float rmot = texture2D(uCratT, vWP.xz / 3.1 + vWP.y * 0.23).r * 0.6 + texture2D(uCratT, vWP.zy / 1.3).r * 0.4;
    diffuseColor.rgb *= mix(0.45, 1.0, rao) * mix(vec3(1.0), vec3(0.80, 0.79, 0.77), up * 0.7) * (0.62 + 0.76 * rmot);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { float nr = 1.0 - smoothstep(7.0, 26.0, length(vViewPosition)); if (nr > 0.0) { vec3 w = abs(vWN); w /= w.x + w.y + w.z;   // grain and pits close up (three planes)
      vec2 a = texture2D(uMacN, vWP.zy / 0.75).xy * 2.0 - 1.0, b = texture2D(uMacN, vWP.xz / 0.75).xy * 2.0 - 1.0, c = texture2D(uMacN, vWP.xy / 0.75).xy * 2.0 - 1.0;
      vec3 d = vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z; normal = normalize(normal + (viewMatrix * vec4(d, 0.0)).xyz * 0.75 * nr); } }`)
    .replace('#include <common>', '#include <common>\nuniform sampler2D uMacN, uCratT;'); sh.uniforms.uMacN = U.uMacN; sh.uniforms.uCratT = U.uCratT;
};

/** Scanned concrete: every form (or floor slab) is another piece of the scan, then the dirt of its zone. */
/** Waxed floors: the shine is walked off in lanes and patches, dirt sits in the dull parts (lamps mirror in the rest, see spProbe). */
const floorExtra = (lo, hi) => (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  if (vWN.y > 0.9) { vec2 q = vWP.xz; float a = texture2D(tGr, q * 0.083).r, b = texture2D(tGr, q * 0.31 + 0.37).r, c = texture2D(tGr, q * vec2(1.3, 1.7)).g, s = smoothstep(0.28, 0.72, a * 0.55 + b * 0.45); roughnessFactor = clamp(mix(${lo.toFixed(2)}, ${hi.toFixed(2)}, s) + (c - 0.5) * 0.16 + (roughnessFactor - 0.55) * 0.6, 0.16, 0.95); diffuseColor.rgb *= mix(1.03, 0.90, s * (0.4 + 0.6 * c)); }`); };
const concExtra = (nx, ny, turn, wall) => (sh) => {
  const R = (chunk, v, rep = 'textureGrad') => C[chunk].replace(new RegExp(`texture2D\\( (\\w+), ${v} \\)`, 'g'), `${rep}( $1, spS.xy, spDx, spDy )`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `vec4 spS = grShuffle(vMapUv, vec2(${nx}.0, ${ny}.0), ${turn}); vec2 spDx = dFdx(vMapUv), spDy = dFdy(vMapUv);\n` + R('map_fragment', 'vMapUv')).replace('#include <roughnessmap_fragment>', R('roughnessmap_fragment', 'vRoughnessMapUv')).replace('#include <metalnessmap_fragment>', R('metalnessmap_fragment', 'vMetalnessMapUv') + `
    { vec4 gF = uGr[int(vL0.a * 255.0 + 0.5)]; ${wall ? 'grWall(tGr, vWP, vWN, gF, length(vViewPosition), diffuseColor.rgb, roughnessFactor);' : `vec2 q = vWP.xz; float a = texture2D(tGr, q / 8.3 + 0.2).r, b = texture2D(tGr, q.yx / 2.7).g, e = min(min(spS.x, 1.0 - spS.x), min(spS.y, 1.0 - spS.y)) * 4.5; diffuseColor.rgb *= (0.66 + 0.68 * a) * (0.80 + 0.40 * b) * (0.90 + 0.20 * grHash(floor(vMapUv) + 0.5)) * mix(0.30, 1.0, smoothstep(0.004, 0.011, e)) * mix(0.80, 1.0, smoothstep(0.0, 0.14, e)); float nr = 1.0 - smoothstep(1.5, 5.0, length(vViewPosition)); diffuseColor.rgb *= 1.0 + nr * (texture2D(tGr, q / 0.19).g - 0.5) * 0.24;`} }`)
    .replace('#include <normal_fragment_maps>', C.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'grNormal(textureGrad( normalMap, spS.xy, spDx, spDy ).xyz * 2.0 - 1.0, spS);')).replace('#include <aomap_fragment>', R('aomap_fragment', 'vAoMapUv'));
};
/** Dirty ice: the scanned rock surface, bluish and glossy where it is freshly broken, regolith on top and in the hollows. */
const iceExtra = (sh) => {
  sh.uniforms.uCratT = U.uCratT; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uCratT; float iceD;').replace('#include <map_fragment>', `
    float iao = texture2D(normalMap, vNormalMapUv).a, up = smoothstep(0.30, 0.85, vWN.y), mo = texture2D(uCratT, vWP.xz / 1.9 + vWP.y * 0.31).r * 0.55 + texture2D(uCratT, vWP.zy / 0.8).r * 0.45;
    iceD = clamp(up * 0.75 + (1.0 - iao) * 0.8 + (mo - 0.5) * 2.2, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb * (0.72 + 0.5 * mo), vec3(0.175, 0.168, 0.155), iceD) * mix(0.5, 1.0, iao);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.97, iceD);');
};

/** Dirty ice in regolith, laid out in the world: vertex colour = [how icy, weight of the bands, tone] (space-mine.js). */
const iceFaceExtra = (sh) => {
  sh.uniforms.uMacN = U.uMacN; sh.uniforms.uIceL = U.uIceL;
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uMacN; uniform vec4 uIceL[4]; float icK, icV;
vec4 icTri(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z; }
float icBand(float y, float c, float h) { return 1.0 - smoothstep(h - 0.05, h + 0.05, abs(y - c)); }`)
    .replace('#include <color_fragment>', `
    { vec3 w = abs(normalize(vWN)); w = w * w; w /= w.x + w.y + w.z; float al = dot(vWP.xz, vec2(0.745, 0.667)), y = vWP.y + 7.5;
      float n1 = texture2D(tGr, vec2(al / 23.0, y / 19.0)).r, n2 = texture2D(tGr, vec2(al / 5.3 + 0.3, y / 4.1)).r; vec4 a = icTri(tGr, vWP / 1.25, w), b = icTri(tGr, vWP / 0.37 + 0.4, w);
      float yy = y + (n1 - 0.5) * 1.7 + (n2 - 0.5) * 0.55, L1 = smoothstep(0.28, 0.52, texture2D(tGr, vec2(al / 14.0 + 0.7, 0.13)).r), L2 = smoothstep(0.36, 0.58, texture2D(tGr, vec2(al / 9.0 + 0.1, 0.57)).r);
      float bands = max(max(icBand(yy, 0.95, 0.40) * L1, icBand(yy, 2.62, 0.24) * L2), max(icBand(yy, 1.86, 0.08), max(icBand(yy, 4.55, 0.17) * L1, icBand(yy, 5.25, 0.07))));
      vec3 vc = vColor.rgb - 1.0; float k = vc.g * bands + vc.r;   // (stored one higher, so that it may be negative: SpaceKit.finish)
      k = smoothstep(0.28, 0.72, k + (a.g - 0.5) * 0.85 + (b.r - 0.5) * 0.45); k *= 1.0 - 0.80 * smoothstep(0.55, 0.92, vWN.y) * smoothstep(0.30, 0.62, a.r + 0.12);
      float cr = abs(a.r - 0.5), cr2 = abs(b.g - 0.5); icV = smoothstep(0.46, 0.80, a.g * 0.6 + n2 * 0.5); icK = k;
      vec3 reg = vec3(0.118, 0.112, 0.102) * (0.66 + 0.68 * a.r) * (0.80 + 0.40 * b.g), ice = mix(vec3(0.150, 0.178, 0.196), vec3(0.36, 0.46, 0.52), icV) * mix(0.52, 1.0, smoothstep(0.0, 0.035, cr)) * mix(0.80, 1.0, smoothstep(0.0, 0.05, cr2));
      ice += vec3(0.16, 0.18, 0.19) * (1.0 - smoothstep(0.0, 0.012, abs(a.g - 0.56))) * icV;
      diffuseColor.rgb = mix(reg, ice, k) * vc.b; }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.97, mix(0.52, 0.17, icV), icK);')
    .replace('#include <normal_fragment_maps>', `
    { vec3 w = abs(vWN); w /= w.x + w.y + w.z; float nr = 1.0 - smoothstep(9.0, 34.0, length(vViewPosition)); vec3 d = vec3(0.0);
      for (int i = 0; i < 2; i++) { float s = i == 0 ? 0.62 : 2.3, m = i == 0 ? mix(0.80, 0.30, icK) * nr : mix(0.55, 0.42, icK); vec2 a = texture2D(uMacN, vWP.zy / s).xy * 2.0 - 1.0, b = texture2D(uMacN, vWP.xz / s).xy * 2.0 - 1.0, c = texture2D(uMacN, vWP.xy / s).xy * 2.0 - 1.0; d += (vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z) * m; }
      normal = normalize(normal + (viewMatrix * vec4(d, 0.0)).xyz); }`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    { vec3 N = inverseTransformDirection(normal, viewMatrix), V = normalize(cameraPosition - vWP); float a2 = max(0.0012, pow(material.roughness, 4.0));   // glints of the towers
      for (int i = 0; i < 4; i++) if (uIceL[i].w > 0.0) { vec3 q = uIceL[i].xyz - vWP; float dd = dot(q, q); vec3 L = q / sqrt(dd), H = normalize(L + V); float nl = saturate(dot(N, L)), nh = saturate(dot(N, H)), f = nh * nh * (a2 - 1.0) + 1.0; reflectedLight.directSpecular += vec3(1.0, 0.96, 0.90) * min(6.0, nl * (0.04 + 0.5 * pow(1.0 - saturate(dot(V, H)), 5.0)) * a2 / (3.14159 * f * f * max(0.12, dot(N, V))) * uIceL[i].w / dd * 0.9) * icK * smoothstep(0.02, 0.12, max(vL1.r, vL0.r * uPow[0])); }
      // light that gets into the ice comes out again round the edges
      reflectedLight.indirectDiffuse += vec3(0.10, 0.17, 0.20) * icK * icV * (vL1.rgb + vL0.rgb * uPow[0]) * pow(1.0 - saturate(dot(N, V)), 2.0) * 2.2; }`);
};
/** Film (sun shade, tents): what falls on the far side shines through; straight against the sun its disc shows as a soft spot. */
const filmExtra = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { vec3 L = directionalLights[0].direction; float t = saturate(-dot(geometryNormal, L)), f = saturate(-dot(geometryViewDir, L)); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * spSunK * t * (0.052 + 0.07 * pow(f, 5.0) + 0.55 * pow(f, 220.0)); }`); };

// ------------------------------------------------------------------ the material set (built once, kept for rebuilds)
let M = null;
/** tile: metres per texture repeat (kit geometry divides its UVs by it). */
export const TILE = { wall: 9.6, floor: 2.4, ceil: 2.4, hull: 4.8, printed: 3.0, conc: 3.6, slab: 4.5, vinyl: 3.6, soil: 1.5, quilt: 1.8, foil: 1.2, solar: 1.2, paint: 2.4, steel: 1.2, dark: 1.2, fabric: 0.8, ground: 1, rock: 1, pad: 4, ice: 1.4, algae: 2.63, leaf: 1, mark: 1.6, comp: 2.4, deck: 1.2, perf: 0.6, felt: 1.2, ply: 1.2, rub: 1.2, pave: 4.8, panel: 3.6, film: 1, iceface: 1 };

export function spaceMats(quality) {
  if (M) return M;
  const low = LOW = quality?.pbr === false;
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const set = (name, mode, scale, o = {}, t = {}) => {
    const orm = tex(name + '_o', 'o', t);
    return std({ map: tex(name + '_c', 'c', t), normalMap: normalTex(mode ? name + '_n' : name + '_h', mode, scale, t), aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, ...o });
  };
  U.uCratN.value = normalTex('crat_n', 2, 1, { aniso: 12 }); U.uCratT.value = tex('crat_t', 'g', { aniso: 8 });
  U.uRegN.value = normalTex('reg_n', 2, 1, { aniso: 12 }); U.uMacN.value = normalTex('mac_n', 2); U.uFootN.value = normalTex('foot_n', 2, 1, { aniso: 12 });
  M = {
    wall: set('wall', 0, 0.06 * 4096 / 9.6, {}, { clampT: true, aniso: 12 }),
    floor: set('floor', 0, 0.03 * 1024 / 2.4, {}, { aniso: 12 }),
    ceil: set('ceil', 0, 0.06 * 1024 / 2.4),
    hull: set('hull', 0, 0.06 * 2048 / 4.8, {}, { aniso: 12 }),
    printed: set('printed', 2, 1, { metalness: 0 }, { aniso: 12 }),
    conc: set('conc', 2, 1, { metalness: 0 }, { aniso: 12 }), slab: set('slab', 2, 1, { metalness: 0 }, { aniso: 12 }), vinyl: set('vinyl', 2, 1, { metalness: 0 }, { aniso: 12 }),
    quilt: set('quilt', 2, 1, { metalness: 0 }),
    foil: set('foil', 2, 1, { color: '#ffffff' }),
    solar: set('solar', 0, 0.03 * 1024 / 1.2, { roughness: 0.62 }, { aniso: 16 }),
    // linings of single rooms (tools/space/textures.py): white composite bays · trapezoid deck · peg board · ribbed felt · bamboo · rubber
    comp: set('comp', 0, 0.04 * 1024 / 2.4, {}, { aniso: 12 }), deck: set('deck', 0, 0.12 * 1024 / 1.2), perf: set('perf', 0, 0.03 * 1024 / 0.6, {}, { aniso: 12 }), felt: set('felt', 0, 0.03 * 1024 / 1.2), ply: set('ply', 0, 0.02 * 1024 / 1.2), rub: set('rub', 0, 0.02 * 1024 / 1.2, {}, { aniso: 12 }), pave: set('pave', 0, 0.03 * 2048 / 4.8, { metalness: 0 }, { aniso: 16 }),   // sintered regolith blocks: pads, apron, paths

    panel: set('panel', 0, 0.035 * 2048 / 3.6, { emissive: new THREE.Color(1, 1, 1), emissiveMap: tex('panel_e', 'e', { aniso: 12 }), emissiveIntensity: 1.35 }, { aniso: 12 }),   // instrument panels (tools/space/panels.py): what is lit there runs on batteries
    paint: std({ roughness: 0.54, metalness: 0.06 }),       // painted metal / plastic, vertex-coloured
    steel: std({ roughness: 0.36, metalness: 0.88 }),
    dark: std({ roughness: 0.72, metalness: 0.05 }),
    fabric: std({ roughness: 0.95, metalness: 0, normalMap: normalTex('mac_n', 2), normalScale: new THREE.Vector2(0.5, 0.5) }),
    soil: std({ map: tex('soil_c', 'c', {}), normalMap: normalTex('soil_n', 2, 1, {}), roughness: 0.96, metalness: 0 }),
    ground: std({ roughness: 1, metalness: 0, vertexColors: true }),
    pad: std({ roughness: 0.92, metalness: 0, map: tex('reg_c', 'c', {}), normalMap: normalTex('mac_n', 2), normalScale: new THREE.Vector2(0.35, 0.35), color: new THREE.Color().setRGB(0.873, 0.906, 0.903) }),   // vertex colour 1 = the tone of the terrain
    ice: std({ roughness: 0.16, metalness: 0, normalMap: normalTex('mac_n', 2), normalScale: new THREE.Vector2(0.4, 0.4) }),
  };
  const matte = (lo) => (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, ${lo.toFixed(2)});`); }, MATTE = { panel: 0.30, hull: 0.40, ceil: 0.55, wall: 0.42, slab: 0.62, comp: 0.40, rub: 0.7, felt: 0.85 }, WAX = { floor: [0.24, 0.60], vinyl: [0.22, 0.52], ply: [0.28, 0.56] };
  for (const k of ['paint', 'steel', 'dark', 'hull', 'printed', 'conc', 'panel', 'rub']) if (M[k]) M[k].userData.dust = true;
  U.tGr.value = wetNoise(); M.conc.userData.conc = M.slab.userData.conc = true; M.paint.userData.wear = M.steel.userData.wear = M.dark.userData.wear = true;
  for (const [k, m] of Object.entries(M)) if (k !== 'ground') { const q = MATTE[k], cx = k === 'conc' ? concExtra(4, 2, false, true) : k === 'slab' ? concExtra(1, 1, true, false) : WAX[k] ? floorExtra(...WAX[k]) : null; patchLit(m, (q ? '_m' + q : '') + (cx ? '_' + k : ''), cx ? (sh) => { if (q) matte(q)(sh); cx(sh); } : q ? matte(q) : null); }
  M.hull.metalness = 0.42;   // (dull anodised sheet: as bare metal it mirrored the black sky and every wall became a chessboard from afar)
  M.hull.color.setRGB(0.90, 0.915, 0.935); M.quilt.color.setScalar(0.86);   // two decades of dust: full white blew out in the low sun
  patchLit(M.ground, low ? '_gl' : '_g', groundExtra(low));
  // wheel and boot tracks: they only re-light the ground under them (framebuffer × 2 × colour), so its tone, shadows and dust stay as they are
  const decal = (n) => new THREE.ShaderMaterial({ uniforms: { tC: { value: tex(n + '_c', 'c', { aniso: 12 }) }, tN: { value: normalTex(n + '_n', 2, 1, { aniso: 12 }) }, uSunD: U.uSunD, uHaze: U.uHaze }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'attribute vec4 color; varying vec2 vUv; varying vec3 vW; varying float vA; void main(){ vUv = uv; vA = color.a; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D tC, tN; uniform vec3 uSunD; uniform float uHaze; varying vec2 vUv; varying vec3 vW; varying float vA;
      void main(){ vec3 dx = dFdx(vW), dy = dFdy(vW); vec2 ux = dFdx(vUv), uy = dFdy(vUv); vec3 N = normalize(cross(dx, dy)); if (N.y < 0.0) N = -N;
        float det = sign(ux.x * uy.y - ux.y * uy.x); vec3 T = normalize(dx * uy.y - dy * ux.y) * det, B = normalize(dy * ux.x - dx * uy.x) * det;
        vec2 n = (texture2D(tN, vUv).xy * 2.0 - 1.0) * 1.9; vec3 M = normalize(N + T * n.x + B * n.y);
        float a = max(0.0, dot(N, uSunD)), b = max(0.0, dot(M, uSunD)), r = (b + 0.07) / (a + 0.07);
        float tone = clamp(texture2D(tC, vUv).g / 0.215, 0.6, 1.4), k = clamp(r * mix(1.0, tone, 0.75), 0.22, 1.95), d = distance(cameraPosition, vW);
        k = mix(1.0, k, vA * exp(-uHaze * uHaze * d * d) * (1.0 - smoothstep(70.0, 130.0, d))); gl_FragColor = vec4(vec3(k * 0.5), 1.0); }` });
  M.track = decal('track'); M.walk = decal('walk');
  M.rocks = [0, 1, 2, 3, 4].map((i) => patchLit(std({ normalMap: normalTex(`rock${i}_n`, 3, 1), roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.3, 1.3), vertexColors: false, color: new THREE.Color(0.235, 0.229, 0.215) }), '_rock', rockExtra));
  M.iceRocks = [0, 1, 2, 3, 4].map((i) => patchLit(std({ normalMap: normalTex(`rock${i}_n`, 3, 1), roughness: 0.42, metalness: 0, normalScale: new THREE.Vector2(1.1, 1.1), vertexColors: false, color: new THREE.Color(0.46, 0.56, 0.63) }), '_ice', iceExtra));
  M.iceface = patchLit(std({ roughness: 1, metalness: 0 }), '_iceface', iceFaceExtra);
  M.film = patchLit(std({ roughness: 0.46, metalness: 0, side: THREE.DoubleSide, normalMap: normalTex('foil_n', 2), normalScale: new THREE.Vector2(0.5, 0.5) }), '_film', filmExtra);
  M.pebble = patchLit(std({ roughness: 1, metalness: 0, vertexColors: false, color: new THREE.Color(0.25, 0.243, 0.23) }), '_peb', moonBRDF);
  // self-lit parts: colour = vertex colour, scaled by the power of their zone (emergency parts light up when it is off)
  const glow = (emerg) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => { sh.uniforms.uPow = U.uPow; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aL0; varying float vZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = aL0.a;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vZ; uniform float uPow[${ZONES}];`).replace('#include <opaque_fragment>', `{ float pw = uPow[int(vZ * 255.0 + 0.5)]; outgoingLight *= ${emerg ? 'mix(1.0, 0.05, pw)' : 'mix(0.012, 1.0, pw)'}; }\n#include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'sp_glow' + (emerg ? 'e' : ''); return m; };
  M.glow = glow(false); M.glowE = glow(true); M.algae = glow(false); M.algae.map = algaeTex(); M.algae.color.setScalar(1.0); bubbles(M.algae); M._glow = () => glow(false); M._patch = (m) => patchLit(m, '_sg');
  M.pool = poolMaterial();
  M.beacon = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });   // always on
  // blink: warning and guide lights, each cluster on its own beat · pulse: waves of light running up the mass driver
  const timed = (key, pars, expr, base) => { const m = base || new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), old = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { old?.call(m, sh, r); sh.uniforms.uT = U.uT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; uniform float uT;' + pars).replace('#include <opaque_fragment>', expr + '\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'sp_' + key; return m; };
  M.blink = timed('blink', '', '{ float s = fract(uT * 0.62 + fract(sin(dot(floor(vTp.xz / 5.0), vec2(12.9898, 78.233))) * 43758.5453)); outgoingLight *= 0.05 + 0.95 * smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.30, 0.46, s)); }');
  M.pulse = timed('pulse', '', '{ float s = 0.5 + 0.5 * cos(6.28318 * (vTp.x / 44.0 - uT * 0.62)); outgoingLight *= 0.30 + 1.55 * pow(s, 12.0); }', glow(false));
  M.glass = new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, envMapIntensity: 1.7 });   // adds its reflections and a film of dust and wiping marks (thicker towards the sill), never veils the black sky
  M.glass.onBeforeCompile = (sh) => { sh.uniforms.tGr = U.tGr; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp; varying vec3 vGn;').replace('#include <project_vertex>', '#include <project_vertex>\nvGp = (modelMatrix * vec4(transformed, 1.0)).xyz; vGn = mat3(modelMatrix) * objectNormal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp; varying vec3 vGn; uniform sampler2D tGr;').replace('#include <map_fragment>', `
      { vec2 q = abs(vGn.y) > 0.75 ? vGp.xz : vec2(abs(vGn.x) > abs(vGn.z) ? vGp.z : vGp.x, vGp.y); float a = texture2D(tGr, q / 1.7).r, b = texture2D(tGr, vec2(q.x * 0.8 + q.y * 0.35, q.y * 0.25) / 0.9).g, c = texture2D(tGr, q / 0.34).r, s = smoothstep(0.42, 0.80, a * 0.55 + b * 0.45);
        diffuseColor.rgb = vec3(1.0, 0.98, 0.94) * (0.012 + 0.070 * s * (0.5 + c)) * (1.0 + 3.5 * pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.0)); }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = 0.05;'); };
  M.glass.customProgramCacheKey = () => 'sp_glass';
  M.visor = new THREE.MeshStandardMaterial({ color: '#c08a2a', roughness: 0.08, metalness: 1.0, envMapIntensity: 1.6 });
  // prop models: one atlas for solid things, one with cut-outs for plants
  const worn = (k, o) => { const m = std(o); m.userData.wear = k; return m; };
  M.props = patchLit(worn(0.7, { map: tex('props_c', 'c', { aniso: 8 }), normalMap: normalTex('props_n', 2, 1, { aniso: 8 }), aoMap: tex('props_o', 'o'), roughnessMap: tex('props_o', 'o'), metalnessMap: tex('props_o', 'o'), roughness: 1, metalness: 1 }), '_props');
  M.plants = patchLit(std({ map: tex('plants_c', 'c', { aniso: 4 }), normalMap: normalTex('plants_n', 2, 1, {}), roughness: 0.72, metalness: 0, alphaTest: 0.42, side: THREE.DoubleSide }), '_plants', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * spSunK * 0.10 * pow(saturate(dot(-geometryNormal, directionalLights[0].direction)), 1.0);`); });
  M._plantDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex('plants_c', 'c', { aniso: 4 }), alphaTest: 0.42 });
  // stains, dust, tracks, floor markings: one picture atlas, laid just above the surfaces
  M.stain = patchLit(std({ map: stainTex(), roughness: 0.94, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), '_stain');
  M.blood = patchLit(std({ map: fxTexture('marks_c', true), roughness: 0.42, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), '_stain');      // dried blood: the pictures of the battle marks (src/fx/marks.js)
  M.shade = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false, map: canvasTexture(64, (c, W) => { const d = c.createImageData(W, W); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const u = Math.max(0, Math.abs((x + 0.5) / W - 0.5) * 2), v = Math.max(0, Math.abs((y + 0.5) / W - 0.5) * 2), t = Math.max(0, 1 - Math.hypot(u, v)); d.data[(y * W + x) * 4 + 3] = 255 * t * t * (1.6 - 0.6 * t); } c.putImageData(d, 0, 0); }) });      // contact shade (SpaceKit.contact)
  M.salad = patchLit(std({ map: tex('leaves_c', 'c', { clamp: true }), alphaTest: 0.42, roughness: 0.62, metalness: 0, side: THREE.DoubleSide }), '_leaf');   // painted leaves with an outline
  M.leaf = patchLit(std({ roughness: 0.7, metalness: 0, side: THREE.DoubleSide }), '_leaf');
  M.moonmap = patchLit(std({ map: tex('moonmap_c', 'c', { aniso: 8 }), roughness: 0.62, metalness: 0 }), '_moonmap');      // NASA / GSFC / Arizona State University: LROC colour mosaic (globe in the arrivals hall)
  M.pic = patchLit(std({ map: tex('pics_c', 'c', { aniso: 8, clampT: true }), roughness: 0.58, metalness: 0 }), '_pic');      // photographs, notices, charts (tools/space/pics.py)
  // the same surfaces for sliding parts (geometry with aSlide): doors and shutters of the whole base are two or three draw calls
  for (const k of ['paint', 'dark', 'steel', 'hull']) { const m = M[k].clone(); M['d:' + k] = patchLit(m, '_part', partExtra); }
  M['d:lamp'] = new THREE.MeshBasicMaterial({ toneMapped: false }); M['d:lamp'].onBeforeCompile = (sh) => { partExtra(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('transformed += aSlide.xyz * spPart.r;', 'vLamp = spPart.gba;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('#include <opaque_fragment>', 'outgoingLight = vLamp;\n#include <opaque_fragment>'); };
  M['d:lamp'].customProgramCacheKey = () => 'sp_plamp';
  M._partDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); M._partDepth.onBeforeCompile = partExtra; M._partDepth.customProgramCacheKey = () => 'sp_pdepth';
  M.grate = patchLit(std({ roughness: 0.46, metalness: 0.62, side: THREE.DoubleSide, transparent: true }), '_grate', grateExtra); M.grate.userData.col8 = true;
  M._grateDepth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); M._grateDepth.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', 'if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;'); };   // lets half of the light through
  M.mark = patchLit(std({ map: wearTex(), roughness: 0.7, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), '_mark');   // paint on the floor, walked thin
  return M;
}

/** 4 x 4 stains: 0 dust patch, 1 dusty boot prints, 2 oil, 3 scorch, 4 leak streak, 5 crack, 6 scratches, 7 tyre marks, 8 spill, 9 drag marks, 10 arrow, 11 hazard band, 12 bullet holes, 13 soot fan, 14 dust along an edge, 15 dashes. */
/** 4 x 4 pictures of pics_c.webp. */
export const PICS = { earthrise: 0, marble: 1, japan: 2, nebula: 3, child: 4, evac: 5, safety: 6, roster: 7, calendar: 8, emblem: 9, exercise: 10, rocks: 11, forest: 12, lake: 13, letter: 14, crops: 15 };
export const STAIN = { dust: 0, boots: 1, oil: 2, scorch: 3, leak: 4, crack: 5, scratch: 6, tyre: 7, spill: 8, drag: 9, arrow: 10, hazard: 11, holes: 12, soot: 13, edge: 14, dash: 15 };
function stainTex() {
  const N = 256; let sd = 77; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), t = canvasTexture(N * 4, (c) => {
    c.clearRect(0, 0, N * 4, N * 4); const cell = (i, f) => { c.save(); c.translate((i % 4) * N, Math.floor(i / 4) * N); c.beginPath(); c.rect(1, 1, N - 2, N - 2); c.clip(); f(); c.restore(); }, blob = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.55, `rgba(${col},${a * 0.6})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, D = '112,107,98', K = '14,13,12';
    cell(0, () => { for (let i = 0; i < 46; i++) { const a = R() * 7, r = Math.pow(R(), 0.8) * 78; blob(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.8, 14 + R() * 34, D, 0.16 + R() * 0.12); } for (let i = 0; i < 700; i++) { const a = R() * 7, r = Math.pow(R(), 0.6) * 112; c.fillStyle = `rgba(${R() < 0.6 ? '92,88,80' : '150,145,134'},${0.2 + R() * 0.5})`; c.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 1 + R(), 1 + R()); } });
    cell(1, () => { for (let k = 0; k < 6; k++) { const s = k % 2 ? 1 : -1, x = 128 + s * 34 + (R() - 0.5) * 12, y = 20 + k * 42, a = (R() - 0.5) * 0.3 + s * 0.12; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = `rgba(${D},${0.5 - k * 0.05})`; c.beginPath(); c.ellipse(0, -9, 10.5, 16, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, 16, 8, 9, 0, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,0.85)'; for (let q = -23; q < 26; q += 5) c.fillRect(-12, q, 24, 1.9); c.restore(); } });
    cell(2, () => { for (let i = 0; i < 9; i++) blob(128 + (R() - 0.5) * 70, 128 + (R() - 0.5) * 60, 26 + R() * 44, '18,15,12', 0.5); for (let i = 0; i < 26; i++) blob(128 + (R() - 0.5) * 210, 128 + (R() - 0.5) * 200, 2 + R() * 6, '16,13,10', 0.8); });
    cell(3, () => { const q = (a) => 60 + 15 * Math.sin(a * 2 + 1) + 10 * Math.sin(a * 3 + 4) + 7 * Math.sin(a * 5 + 2), at = (a, r, w, al, col = K) => blob(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, w, col, al); for (let k = 0; k < 170; k++) { const a = R() * 6.283; at(a, Math.sqrt(R()) * q(a), 15 + R() * 22, 0.06 + R() * 0.05); } for (let k = 0; k < 40; k++) { const a = R() * 6.283, l = q(a) * (1.05 + R() * 0.6); for (let i = 0; i < 10; i++) { const t = i / 9; at(a, q(a) * 0.5 * (1 - t) + l * t, (1 - t) * 12 + 2.5, 0.055 * (1 - t) + 0.012); } } for (let i = 0; i < 300; i++) { const a = R() * 6.283, r = q(a) * (0.7 + R() * 0.95); c.fillStyle = `rgba(12,11,10,${0.12 + R() * 0.3})`; c.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 1 + R() * 1.4, 1 + R() * 1.4); } at(0.4, 10, 30, 0.34, '104,98,90'); });
    cell(4, () => { for (let k = 0; k < 9; k++) { const x = 60 + R() * 136, w = 3 + R() * 9, h = 90 + R() * 150, g = c.createLinearGradient(0, 6, 0, h); g.addColorStop(0, 'rgba(52,38,26,0.62)'); g.addColorStop(0.3, 'rgba(66,50,36,0.34)'); g.addColorStop(1, 'rgba(66,50,36,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - w, 6); c.lineTo(x + w, 6); c.lineTo(x + w * 0.3, h); c.lineTo(x - w * 0.3, h); c.fill(); } });
    cell(5, () => { c.strokeStyle = 'rgba(8,8,8,0.85)'; const go = (x, y, a, l, w) => { if (l < 6) return; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); const n = 5; for (let i = 0; i < n; i++) { a += (R() - 0.5) * 0.7; x += Math.cos(a) * l / n; y += Math.sin(a) * l / n; c.lineTo(x, y); if (R() < 0.45) { const s = [x, y]; c.stroke(); go(x, y, a + (R() < 0.5 ? 0.8 : -0.8), l * 0.5, w * 0.6); c.lineWidth = w; c.beginPath(); c.moveTo(...s); } } c.stroke(); }; for (let k = 0; k < 4; k++) go(128, 128, k * 1.6 + R(), 112, 2.6); });
    cell(6, () => { for (let k = 0; k < 60; k++) { const x = R() * 256, y = 60 + R() * 136, l = 20 + R() * 90; c.strokeStyle = `rgba(${R() < 0.5 ? '30,30,32' : '205,208,210'},${0.18 + R() * 0.4})`; c.lineWidth = 0.6 + R() * 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + (R() - 0.5) * 26); c.stroke(); } });
    cell(7, () => { for (const x of [58, 198]) for (let y = 0; y < 256; y += 9) { const e = Math.min(1, y / 70, (256 - y) / 70); c.fillStyle = `rgba(34,32,30,${(0.10 + R() * 0.16) * e})`; c.fillRect(x - 20, y, 17, 6); c.fillRect(x + 3, y + 3, 17, 6); } });
    cell(8, () => { const P = (k, o) => { c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.2832, r = k * (70 + Math.sin(a * 2 + 0.6) * 15 + Math.sin(a * 3 + 2.1) * 11 + Math.sin(a * 7 + o) * 4 + Math.sin(a * 13 + o * 2) * 2); c[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.78); } c.fill(); }; for (let k = 0; k < 9; k++) { c.fillStyle = `rgba(16,19,21,${k < 2 ? 0.10 : 0.052})`; P(1.06 - k * 0.022, 0.4); } for (let k = 0; k < 14; k++) { const a = R() * 6.28, r = 82 + R() * 34, q = 1.5 + R() * 5; c.fillStyle = 'rgba(16,19,21,0.34)'; c.beginPath(); c.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.8, q, q * 0.8, 0, 0, 7); c.fill(); } });
    cell(9, () => { for (const x of [70, 180]) for (let k = 0; k < 16; k++) { c.strokeStyle = `rgba(34,33,32,${0.05 + R() * 0.12})`; c.lineWidth = 1 + R() * 5; c.beginPath(); c.moveTo(x + (R() - 0.5) * 24, 0); c.bezierCurveTo(x + (R() - 0.5) * 30, 80, x + 10 + (R() - 0.5) * 30, 170, x + 16 + (R() - 0.5) * 24, 256); c.stroke(); } c.globalCompositeOperation = 'destination-in'; const q = c.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.35, 'rgba(0,0,0,1)'); q.addColorStop(0.7, 'rgba(0,0,0,0.8)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(0, 0, 256, 256); c.globalCompositeOperation = 'source-over'; });
    cell(10, () => { c.fillStyle = 'rgba(214,160,30,0.92)'; c.beginPath(); c.moveTo(128, 20); c.lineTo(216, 120); c.lineTo(160, 120); c.lineTo(160, 236); c.lineTo(96, 236); c.lineTo(96, 120); c.lineTo(40, 120); c.fill(); });
    cell(11, () => { c.fillStyle = 'rgba(214,160,30,0.94)'; c.fillRect(0, 88, 256, 80); c.fillStyle = 'rgba(20,20,20,0.94)'; for (let x = -80; x < 330; x += 64) { c.beginPath(); c.moveTo(x, 168); c.lineTo(x + 32, 168); c.lineTo(x + 92, 88); c.lineTo(x + 60, 88); c.fill(); } });
    cell(12, () => { for (let k = 0; k < 9; k++) { const x = 40 + R() * 176, y = 40 + R() * 176; blob(x, y, 15, '50,50,52', 0.55); c.fillStyle = 'rgba(6,6,7,0.95)'; c.beginPath(); c.arc(x, y, 4 + R() * 2, 0, 7); c.fill(); c.strokeStyle = 'rgba(200,204,206,0.6)'; c.lineWidth = 1.2; c.stroke(); } });
    cell(13, () => { for (let k = 0; k < 70; k++) { const a = -1.57 + (R() - 0.5) * 1.5, l = 60 + R() * 150; c.strokeStyle = `rgba(${K},${0.05 + R() * 0.09})`; c.lineWidth = 6 + R() * 18; c.beginPath(); c.moveTo(128, 240); c.lineTo(128 + Math.cos(a) * l, 240 + Math.sin(a) * l); c.stroke(); } });
    cell(14, () => { const g = c.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, `rgba(${D},0.78)`); g.addColorStop(0.25, `rgba(${D},0.42)`); g.addColorStop(0.7, `rgba(${D},0.08)`); g.addColorStop(1, `rgba(${D},0)`); c.fillStyle = g; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { const y = 256 - Math.pow(R(), 2.2) * 230; c.fillStyle = `rgba(${R() < 0.6 ? '84,80,73' : '156,150,139'},${0.2 + R() * 0.5})`; c.fillRect(R() * 256, y, 1 + R(), 1 + R()); } });
    cell(15, () => { c.fillStyle = 'rgba(232,229,221,0.9)'; for (let y = 8; y < 256; y += 64) c.fillRect(112, y, 32, 38); });
    // worn paint on the markings
    c.globalCompositeOperation = 'destination-out'; for (const i of [10, 11, 15]) { c.save(); c.translate((i % 4) * N, Math.floor(i / 4) * N); for (let k = 0; k < 260; k++) { c.fillStyle = `rgba(0,0,0,${0.2 + R() * 0.7})`; c.fillRect(R() * 256, R() * 256, 1 + R() * 7, 1 + R() * 3); } c.restore(); } c.globalCompositeOperation = 'source-over';
  }, { w: N * 4, h: N * 4 }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t;
}
/** Shielding pool of the reactor under its glass floor: the view ray is bent at the surface and followed to the walls, the vessel or the
 *  storage racks on the bottom, whose spent fuel lights the water (dim while the plant is down, it never goes out). One flat quad. */
export const POOL = { x: 0, z: 52, a: 5.4, h: 5.4, r: 2.42, y: -6.06 };
function poolMaterial() {
  const f = (v) => v.toFixed(3);
  return new THREE.ShaderMaterial({ uniforms: { uPow: U.uPow, uT: U.uT }, toneMapped: false,
    vertexShader: 'attribute vec4 aL0; varying vec3 vW; varying float vZ; void main(){ vZ = aL0.a; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uPow[${ZONES}]; uniform float uT; varying vec3 vW; varying float vZ;
      const float A = ${f(POOL.a)}, H = ${f(POOL.h)}, RV = ${f(POOL.r)}; const vec3 BL = vec3(0.045, 0.34, 1.0), AB = vec3(0.42, 0.075, 0.028);
      float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float ln(float x, float w) { float f = abs(fract(x) - 0.5); return smoothstep(0.5 - w, 0.5 - w * 0.4, f); }
      float glo(vec3 h) { float d = h.y + H, k = max(abs(h.x), abs(h.z)); return (0.25 + 0.75 * smoothstep(1.6, 3.6, k)) / (1.0 + d * d * 0.62); }
      void main() {
        float pw = uPow[int(vZ * 255.0 + 0.5)], K = mix(0.50, 1.45, pw), t = uT; vec3 V = normalize(vW - cameraPosition); vec2 p = vW.xz - vec2(${f(POOL.x)}, ${f(POOL.z)});
        vec2 g = 0.013 * vec2(sin(p.x * 2.3 + t * 0.7 + sin(p.y * 1.9 + t * 0.5)), sin(p.y * 2.1 - t * 0.6 + sin(p.x * 2.2 - t * 0.45))) + 0.006 * vec2(sin(p.x * 6.1 - p.y * 4.3 + t * 1.5), sin(p.y * 6.7 + p.x * 3.9 - t * 1.3));
        vec3 N = normalize(vec3(g.x, 1.0, g.y)); float c = clamp(-dot(V, N), 0.03, 1.0), F = 0.02 + 0.98 * pow(1.0 - c, 5.0); vec3 D = refract(V, N, 0.7519), o = vec3(p.x, 0.0, p.y);
        float tx = ((D.x > 0.0 ? A : -A) - p.x) / (abs(D.x) < 1e-4 ? 1e-4 : D.x), tz = ((D.z > 0.0 ? A : -A) - p.y) / (abs(D.z) < 1e-4 ? 1e-4 : D.z), ty = -H / min(D.y, -1e-3), tm = min(ty, min(tx, tz)); int kd = tm == ty ? 0 : tm == tx ? 1 : 2;
        float a = dot(D.xz, D.xz), b = dot(p, D.xz), q = dot(p, p) - RV * RV, ds = b * b - a * q; if (ds > 0.0 && a > 1e-6) { float tc = (-b - sqrt(ds)) / a; if (tc > 0.0 && tc < tm) { tm = tc; kd = 3; } }
        vec3 h = o + D * tm; float e = glo(h), px = length(fwidth(h)) ; vec3 col;
        float ca = 0.72 + 0.56 * pow(abs(sin(h.x * 2.1 + h.z * 1.7 + h.y * 1.3 + t * 0.6 + 1.6 * sin(h.z * 1.9 - t * 0.4 + h.y))), 3.0);      // moving light on the walls
        if (kd == 0) {      // racks: square cells, the freshest elements glow hardest
          vec2 m = abs(h.xz); float k = max(m.x, m.y), inR = step(RV + 0.55, k) * step(k, A - 0.42), gap = step(0.10, min(abs(m.x - 0.0), abs(m.y - 0.0))); vec2 cc = h.xz / 0.30, id = floor(cc), f = abs(fract(cc) - 0.5); float cell = 1.0 - smoothstep(0.34, 0.41, max(f.x, f.y)), hs = h21(id + 3.0), hot = 0.16 + 0.55 * step(0.30, hs) * hs + 3.4 * pow(hs, 7.0), fine = 0.62 + 0.38 * smoothstep(0.30, 0.10, length(fract(cc * 4.0) - 0.5)); hot *= hs < 0.16 ? 0.10 : 1.0;
          col = inR * gap > 0.5 ? BL * hot * cell * mix(fine, 0.8, smoothstep(0.02, 0.10, px)) * 1.5 + BL * (1.0 - cell) * 0.10 + vec3(0.02, 0.10, 0.16) * hot * cell : BL * 0.16;
        } else if (kd == 3) {      // the vessel going down: rings of plate, welds, a skirt
          float an = atan(h.z, h.x); float w = max(ln(h.y / 1.35 + 0.2, 0.012 + px), ln(an * 1.9099 + step(0.5, fract(h.y / 2.7)) * 0.5, 0.012 + px)); vec3 n = vec3(cos(an), 0.0, sin(an)); col = vec3(0.34, 0.44, 0.50) * (BL * e * 2.6 * ca * (0.75 + 0.25 * abs(n.x)) + 0.004) * (1.0 - 0.45 * w);
        } else {      // steel lining
          float u = kd == 1 ? h.z : h.x, w = max(ln(u / 1.35, 0.010 + px), ln(h.y / 1.2 + 0.3, 0.012 + px)), shd = 0.92 + 0.12 * h21(vec2(floor(u / 1.35 + 0.5), floor(h.y / 1.2 + 0.8))); col = vec3(0.42, 0.50, 0.54) * shd * (BL * e * 2.4 * ca + 0.004) * (1.0 - 0.5 * w); float ld = step(abs(u - 3.9), 0.19) * max(step(0.155, abs(u - 3.9)), step(fract(h.y / 0.30), 0.14)); if (kd == 1) col = mix(col, vec3(0.6, 0.68, 0.72) * BL * e * 3.2, ld * 0.8);
        }
        vec3 sc = vec3(0.0); float st = tm / 7.0; for (int i = 0; i < 7; i++) { float s = (float(i) + 0.5) * st; sc += glo(o + D * s) * exp(-s * AB); } col = (col * exp(-tm * AB) + sc * st * BL * 0.34) * K;
        vec3 R = reflect(V, N); R.y = max(R.y, 0.03); vec2 h1 = p + R.xz / R.y * 5.9, h2 = p + R.xz / R.y * 14.6; float free = step(4.7, max(abs(h1.x), abs(h1.y))) * step(abs(h1.x), 11.0) * step(abs(h1.y), 10.0) * (1.0 - step(abs(h1.x), 1.0) * step(h1.y, 0.0)); vec2 l = vec2(abs(mod(h2.x, 10.0) - 5.0), h2.y - 9.0 * floor(h2.y / 9.0 + 0.5)); float gl = smoothstep(0.75, 0.30, length(l)) * step(abs(h2.x), 18.0) * step(abs(h2.y), 13.0) * free;
        gl_FragColor = vec4(clamp(mix(col, vec3(0.10, 0.108, 0.115) * (0.06 + pw * (0.35 + 0.65 * free)) + vec3(16.0, 15.0, 13.4) * gl * pw, F), 0.0, 24.0), 1.0); }` });
}
/** Air bubbled through the culture: small bright beads wobbling upwards. */
function bubbles(m) {
  const old = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { old.call(m, sh, r); sh.uniforms.uT = U.uT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBu; varying vec3 vBn, vBp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBu = uv; vBn = mat3(modelMatrix) * normal; vBp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBu; varying vec3 vBn, vBp; uniform float uT; float bh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('{ float pw = uPow', '{ float a = 0.0; for (int k = 0; k < 2; k++) { float fk = float(k); vec2 q = vec2(vBu.x * (15.0 + 7.0 * fk), vBu.y * (15.0 + 9.0 * fk)); float col = floor(q.x), h0 = bh(vec2(col, fk)); q.y -= uT * (1.1 + 1.5 * h0) + h0 * 40.0; vec2 c = floor(q), f = fract(q) - 0.5; float h = bh(c + fk * 7.0), rd = 0.05 + 0.12 * fract(h * 57.0) * fract(h * 57.0); f.x += 0.22 * sin(uT * 2.3 + h * 40.0) * 0.6; if (h < 0.34) a += smoothstep(rd, rd * 0.45, length(f)) * (0.35 + 0.65 * smoothstep(0.02, 0.10, vBu.y)); } outgoingLight += vec3(0.20, 0.32, 0.17) * a * min(1.0, vColor.g * 1.4); vec2 bq = normalize(cameraPosition.xz - vBp.xz); float bc = abs(dot(normalize(vBn.xz), bq)); outgoingLight *= 0.30 + 0.62 * bc; outgoingLight += vColor.rgb * vec3(0.62, 0.95, 0.50) * (0.55 * smoothstep(0.972, 0.998, bc) + 0.20 * pow(bc, 9.0)) * smoothstep(0.0, 0.06, vBu.y); }\n{ float pw = uPow').replace('mix(0.012, 1.0, pw)', 'mix(0.10, 1.0, pw)'); };
  m.customProgramCacheKey = () => 'sp_algae';
}
/** Lit algae culture, one picture per tube: bright under the lamp at the top, murky at the bottom, streams of bubbles, a froth line. */
function algaeTex() {
  let sd = 41; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), t = canvasTexture(256, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); for (const [k, q] of [[0, '#a9cf8e'], [0.025, '#7fb067'], [0.05, '#548f45'], [0.4, '#386f33'], [0.78, '#244f26'], [1, '#132e16']]) g.addColorStop(k, q); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { const x = R() * W, y = R() * H, r = 18 + R() * 46, q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, R() < 0.5 ? 'rgba(12,60,20,0.16)' : 'rgba(130,230,120,0.10)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; for (const o of [0, -W, W]) { c.save(); c.translate(o, 0); c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); } }
    for (let s = 0; s < 9; s++) { const x0 = R() * W; for (let i = 0; i < 60; i++) { const y = R() * H, x = (x0 + Math.sin(y * 0.035 + s) * 5 + (R() - 0.5) * 9 + W) % W, r = 0.7 + R() * 1.9 * (1.3 - y / H); c.fillStyle = `rgba(205,255,196,${0.14 + R() * 0.34})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = 'rgba(6,40,12,0.22)'; c.beginPath(); c.arc(x + r * 0.5, y + r * 0.6, r * 0.7, 0, 7); c.fill(); } }
    for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(225,255,215,${0.25 + R() * 0.4})`; c.beginPath(); c.arc(R() * W, Math.pow(R(), 2) * 16, 0.8 + R() * 2.4, 0, 7); c.fill(); }
    for (const [x, w, a] of [[70, 9, 0.22], [84, 3, 0.16], [205, 5, 0.12]]) { const q = c.createLinearGradient(x - w, 0, x + w, 0); q.addColorStop(0, 'rgba(240,255,240,0)'); q.addColorStop(0.5, `rgba(240,255,240,${a})`); q.addColorStop(1, 'rgba(240,255,240,0)'); c.fillStyle = q; c.fillRect(x - w, 0, w * 2, H); }
  }, { w: 256, h: 1024 }); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t;
}
/** Open steel grating seen in depth: flat bars on edge every 34 mm (30 mm high), a cross rod every 100 mm; on upright faces welded wire mesh.
 *  Coverage is averaged over the pixel, so it neither flickers nor disappears far away. */
const grateExtra = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    float gLum; float gPulse(float x, float p, float w, float f) { f = max(f, 1e-5); float a = (x - 0.5 * f) / p, b = (x + 0.5 * f) / p, k = min(w / p, 1.0); return clamp(((floor(b) - floor(a)) * k + min(fract(b), k) - min(fract(a), k)) * p / f, 0.0, 1.0); }`)
    .replace('#include <map_fragment>', `
    { vec3 gx = dFdx(vWP), gy = dFdy(vWP), gN = normalize(cross(gx, gy)), gd = normalize(vWP - cameraPosition); if (dot(gN, gd) > 0.0) gN = -gN; float al;
      if (abs(gN.y) > 0.4) { if (!gl_FrontFacing) discard;
        vec2 s = gd.xz / max(-dot(gd, gN), 0.012), f = vec2(length(vec2(gx.x, gy.x)), length(vec2(gx.z, gy.z))); const float H = 0.030, B = 0.034, T = 0.0052; float x = vWP.x + T * 0.5, e = abs(s.x) * H, sh0 = max(s.x, 0.0) * H;
        float tp = gPulse(x, B, T, f.x), bar = gPulse(x + sh0, B, T + e, f.x), rod = gPulse(vWP.z + 0.003 + max(s.y, 0.0) * 0.006, 0.10, 0.006 + abs(s.y) * 0.006, f.y);
        float m = mod(x + sh0, B), dp = clamp(s.x > 0.0 ? 1.0 - m / max(e, 1e-5) : (m - T) / max(e, 1e-5), 0.0, 1.0), side = mix(mix(0.58, 0.16, dp), 0.34, smoothstep(0.25, 0.8, f.x / B));
        al = 1.0 - (1.0 - bar) * (1.0 - rod); gLum = (tp + max(bar - tp, 0.0) * side + rod * (1.0 - bar) * 0.8) / max(al, 1e-3);
      } else { vec2 q = abs(gN.x) > abs(gN.z) ? vWP.zy : vWP.xy; vec4 g2 = abs(gN.x) > abs(gN.z) ? vec4(gx.zy, gy.zy) : vec4(gx.xy, gy.xy); vec2 f = vec2(length(g2.xz), length(g2.yw));
        float wx = gPulse(q.x, 0.05, 0.0038, f.x), wy = gPulse(q.y, 0.05, 0.0038, f.y); al = 1.0 - (1.0 - wx) * (1.0 - wy); gLum = 0.95; }
      if (al < 0.004) discard; diffuseColor.a = al; }`)
    .replace('#include <opaque_fragment>', 'outgoingLight *= gLum;\n#include <opaque_fragment>');
};
/** Alpha of floor paint after years of boots: chips, rubbed lanes, scratches. Tiles. */
function wearTex() {
  const N = 512; let sd = 1231; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), t = canvasTexture(N, (c) => {
    c.fillStyle = 'rgba(255,255,255,0.86)'; c.fillRect(0, 0, N, N); c.globalCompositeOperation = 'destination-out';
    const wrap = (x, y, r, f) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) if (x + ox > -r && x + ox < N + r && y + oy > -r && y + oy < N + r) { c.save(); c.translate(x + ox, y + oy); f(); c.restore(); } };
    for (let i = 0; i < 26; i++) { const r = 40 + R() * 90, a = 0.10 + R() * 0.22; wrap(R() * N, R() * N, r, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); }); }
    for (let i = 0; i < 2600; i++) { const w = 0.6 + Math.pow(R(), 5) * 9, a = 0.25 + R() * 0.7, h = w * (0.5 + R()), q = R() * 6.28; wrap(R() * N, R() * N, 12, () => { c.rotate(q); c.fillStyle = `rgba(0,0,0,${a})`; c.beginPath(); c.ellipse(0, 0, w, h, 0, 0, 7); c.fill(); }); }
    for (let i = 0; i < 150; i++) { const l = 12 + R() * 80, q = R() * 6.28, a = 0.2 + R() * 0.5, w = 0.5 + R() * 1.5; wrap(R() * N, R() * N, l, () => { c.rotate(q); c.fillStyle = `rgba(0,0,0,${a})`; c.fillRect(-l / 2, 0, l, w); }); }
    c.globalCompositeOperation = 'source-over';
  }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; return t;
}
