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
import * as THREE from 'three';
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
const PLACE = { c: () => px(150, 150, 148, true), g: () => px(128, 128, 128), o: () => px(255, 150, 0), n: () => px(128, 128, 255) };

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
  t.image = cv; if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace; setup(t, o); t.needsUpdate = true; cache.set(k, t);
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
  vec3 amb = mix(uOutGnd, uOutSky, 0.5 + 0.5 * wn2.y) * outK + (vL0.rgb * pw + vL1.rgb * (1.0 - pw * 0.85)) * 4.0;
  irradiance = amb * PI; iblIrradiance = vec3(0.0);
  float lum = dot(amb, vec3(0.3333)); radiance *= mix(uEnvK.y * min(1.0, 0.06 + lum * 1.5), uEnvK.x, outK);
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
  mat.onBeforeCompile = (sh) => {
    if (!mat.transparent) sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', COL8);   // (track decals carry a real alpha)
    for (const k of ['uPow', 'uOutSky', 'uOutGnd', 'uEnvK', 'uSS', 'uSSM', 'uSSP', 'uSSN', 'uSSB']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + PARS_V).replace('#include <begin_vertex>', '#include <begin_vertex>' + MAIN_V).replace('#include <project_vertex>', '#include <project_vertex>' + WP_V);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + PARS_F).replace('#include <lights_fragment_begin>', LIT_F).replace('#include <lights_fragment_maps>', AMB_F);
    extra?.(sh);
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
  float ls = 2.0 * mu0 / ( mu0 + mu + 0.08 );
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
      vec2 spN(sampler2D t, vec2 uv) { return texture2D(t, uv).xy * 2.0 - 1.0; }`)
      .replace('#include <map_fragment>', `
      vec2 P = vec2(vWP.x, -vWP.z); vec2 Q = vec2(P.x * 0.829 - P.y * 0.559, P.x * 0.559 + P.y * 0.829);
      float gd = length(vViewPosition); float graded = vMix.y;
      float tn = texture2D(uCratT, P / 26.0).r, tb = texture2D(uCratT, Q / 97.0 + 0.31).r;
      diffuseColor.rgb = vec3(1.0) * (0.70 + 0.60 * mix(tn, 0.5, graded * 0.75)) * (0.80 + 0.40 * tb);`)
      .replace('#include <normal_fragment_maps>', `
      { vec3 Nw = normalize(vWN);
        float tz = texture2D(uCratT, P / 61.0 + 0.37).r; float br = 0.45 + 1.1 * smoothstep(0.32, 0.68, mix(tb, tz, 0.5));
        vec2 g = (spN(uCratN, P / 26.0) * br + spN(uCratN, Q / 17.0 + 0.61) * (1.25 - br) * 0.8) * mix(0.78, 0.14, graded) * uRelief;
        g += spN(uCratN, Q / 83.0 + 0.17) * mix(0.55, 0.10, graded) * smoothstep(8.0, 60.0, gd) * uRelief;
        g += spN(uRegN, Q / 3.1) * mix(0.62, 0.40, graded) * (1.0 - 0.5 * smoothstep(20.0, 90.0, gd));
        ${low ? '' : `float nr = 1.0 - smoothstep(3.0, 11.0, gd);
        if (nr > 0.0) g += spN(uMacN, P / 0.62) * 0.55 * nr;
        float fp = vMix.x * (1.0 - smoothstep(30.0, 60.0, gd));
        if (fp > 0.01) { vec2 f1 = spN(uFootN, vec2(P.x / 1.55, P.y / 3.1)), f2 = spN(uFootN, vec2(Q.y / 1.55, Q.x / 3.1) + 0.43); f2 = vec2(f2.y, f2.x); g = mix(g, g * 0.35 + (length(f1) > length(f2) ? f1 : f2) * 1.05, fp); }`}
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

/** Dirty ice: the scanned rock surface, bluish and glossy where it is freshly broken, regolith on top and in the hollows. */
const iceExtra = (sh) => {
  sh.uniforms.uCratT = U.uCratT; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uCratT; float iceD;').replace('#include <map_fragment>', `
    float iao = texture2D(normalMap, vNormalMapUv).a, up = smoothstep(0.30, 0.85, vWN.y), mo = texture2D(uCratT, vWP.xz / 1.9 + vWP.y * 0.31).r * 0.55 + texture2D(uCratT, vWP.zy / 0.8).r * 0.45;
    iceD = clamp(up * 0.75 + (1.0 - iao) * 0.8 + (mo - 0.5) * 2.2, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb * (0.72 + 0.5 * mo), vec3(0.175, 0.168, 0.155), iceD) * mix(0.5, 1.0, iao);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.97, iceD);');
};

// ------------------------------------------------------------------ the material set (built once, kept for rebuilds)
let M = null;
/** tile: metres per texture repeat (kit geometry divides its UVs by it). */
export const TILE = { wall: 9.6, floor: 2.4, ceil: 2.4, hull: 4.8, printed: 3.0, conc: 4.8, slab: 6, vinyl: 3.6, soil: 1.5, quilt: 1.8, foil: 1.2, solar: 1.2, paint: 2.4, steel: 1.2, dark: 1.2, fabric: 0.8, ground: 1, rock: 1, pad: 4, ice: 1.4, algae: 2.63, leaf: 1 };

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
    solar: set('solar', 0, 0.03 * 1024 / 1.2, {}, { aniso: 16 }),
    paint: std({ roughness: 0.54, metalness: 0.06 }),       // painted metal / plastic, vertex-coloured
    steel: std({ roughness: 0.36, metalness: 0.88 }),
    dark: std({ roughness: 0.72, metalness: 0.05 }),
    fabric: std({ roughness: 0.95, metalness: 0, normalMap: normalTex('mac_n', 2), normalScale: new THREE.Vector2(0.5, 0.5) }),
    soil: std({ map: tex('soil_c', 'c', {}), normalMap: normalTex('soil_n', 2, 1, {}), roughness: 0.96, metalness: 0 }),
    ground: std({ roughness: 1, metalness: 0, vertexColors: true }),
    pad: std({ roughness: 0.92, metalness: 0, map: tex('reg_c', 'c', {}), normalMap: normalTex('mac_n', 2), normalScale: new THREE.Vector2(0.35, 0.35) }),
    ice: std({ roughness: 0.16, metalness: 0, normalMap: normalTex('mac_n', 2), normalScale: new THREE.Vector2(0.4, 0.4) }),
  };
  const matte = (lo) => (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, ${lo.toFixed(2)});`); }, MATTE = { hull: 0.62, floor: 0.7, ceil: 0.55, wall: 0.42, slab: 0.62, vinyl: 0.5 };
  for (const [k, m] of Object.entries(M)) if (k !== 'ground') { const q = MATTE[k]; patchLit(m, q ? '_m' + q : '', q ? matte(q) : null); }
  M.hull.color.setRGB(0.80, 0.80, 0.79); M.quilt.color.setScalar(0.86);   // two decades of dust: full white blew out in the low sun
  patchLit(M.ground, low ? '_gl' : '_g', groundExtra(low));
  // wheel and boot tracks: they only re-light the ground under them (framebuffer × 2 × colour), so its tone, shadows and dust stay as they are
  const decal = (n) => new THREE.ShaderMaterial({ uniforms: { tC: { value: tex(n + '_c', 'c', { aniso: 12 }) }, tN: { value: normalTex(n + '_n', 2, 1, { aniso: 12 }) }, uSunD: U.uSunD, uHaze: U.uHaze }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'attribute vec4 color; varying vec2 vUv; varying vec3 vW; varying float vA; void main(){ vUv = uv; vA = color.a; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D tC, tN; uniform vec3 uSunD; uniform float uHaze; varying vec2 vUv; varying vec3 vW; varying float vA;
      void main(){ vec3 dx = dFdx(vW), dy = dFdy(vW); vec2 ux = dFdx(vUv), uy = dFdy(vUv); vec3 N = normalize(cross(dx, dy)); if (N.y < 0.0) N = -N;
        float det = sign(ux.x * uy.y - ux.y * uy.x); vec3 T = normalize(dx * uy.y - dy * ux.y) * det, B = normalize(dy * ux.x - dx * uy.x) * det;
        vec2 n = (texture2D(tN, vUv).xy * 2.0 - 1.0) * 1.25; vec3 M = normalize(N + T * n.x + B * n.y);
        float a = max(0.0, dot(N, uSunD)), b = max(0.0, dot(M, uSunD)), r = (b + 0.07) / (a + 0.07);
        float tone = clamp(texture2D(tC, vUv).g / 0.215, 0.6, 1.4), k = clamp(r * mix(1.0, tone, 0.75), 0.22, 1.95), d = distance(cameraPosition, vW);
        k = mix(1.0, k, vA * exp(-uHaze * uHaze * d * d) * (1.0 - smoothstep(70.0, 130.0, d))); gl_FragColor = vec4(vec3(k * 0.5), 1.0); }` });
  M.track = decal('track'); M.walk = decal('walk');
  M.rocks = [0, 1, 2, 3, 4].map((i) => patchLit(std({ normalMap: normalTex(`rock${i}_n`, 3, 1), roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.3, 1.3), vertexColors: false, color: new THREE.Color(0.235, 0.229, 0.215) }), '_rock', rockExtra));
  M.iceRocks = [0, 1, 2, 3, 4].map((i) => patchLit(std({ normalMap: normalTex(`rock${i}_n`, 3, 1), roughness: 0.42, metalness: 0, normalScale: new THREE.Vector2(1.1, 1.1), vertexColors: false, color: new THREE.Color(0.46, 0.56, 0.63) }), '_ice', iceExtra));
  M.pebble = patchLit(std({ roughness: 1, metalness: 0, vertexColors: false, color: new THREE.Color(0.25, 0.243, 0.23) }), '_peb', moonBRDF);
  // self-lit parts: colour = vertex colour, scaled by the power of their zone (emergency parts light up when it is off)
  const glow = (emerg) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => { sh.uniforms.uPow = U.uPow; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aL0; varying float vZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = aL0.a;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vZ; uniform float uPow[${ZONES}];`).replace('#include <opaque_fragment>', `{ float pw = uPow[int(vZ * 255.0 + 0.5)]; outgoingLight *= ${emerg ? 'mix(1.0, 0.05, pw)' : 'mix(0.012, 1.0, pw)'}; }\n#include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'sp_glow' + (emerg ? 'e' : ''); return m; };
  M.glow = glow(false); M.glowE = glow(true); M.algae = glow(false); M.algae.map = algaeTex(); M.algae.color.setScalar(1.0); bubbles(M.algae); M._glow = () => glow(false); M._patch = (m) => patchLit(m, '_sg');
  M.beacon = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });   // always on
  // blink: warning and guide lights, each cluster on its own beat · pulse: waves of light running up the mass driver
  const timed = (key, pars, expr, base) => { const m = base || new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), old = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { old?.call(m, sh, r); sh.uniforms.uT = U.uT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; uniform float uT;' + pars).replace('#include <opaque_fragment>', expr + '\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'sp_' + key; return m; };
  M.blink = timed('blink', '', '{ float s = fract(uT * 0.62 + fract(sin(dot(floor(vTp.xz / 5.0), vec2(12.9898, 78.233))) * 43758.5453)); outgoingLight *= 0.05 + 0.95 * smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.30, 0.46, s)); }');
  M.pulse = timed('pulse', '', '{ float s = 0.5 + 0.5 * cos(6.28318 * (vTp.x / 44.0 - uT * 0.62)); outgoingLight *= 0.30 + 1.55 * pow(s, 12.0); }', glow(false));
  M.glass = new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, envMapIntensity: 0.8 });   // clean pane: adds its reflections, never veils the black sky
  M.visor = new THREE.MeshStandardMaterial({ color: '#c08a2a', roughness: 0.08, metalness: 1.0, envMapIntensity: 1.6 });
  // prop models: one atlas for solid things, one with cut-outs for plants
  M.props = patchLit(std({ map: tex('props_c', 'c', { aniso: 8 }), normalMap: normalTex('props_n', 2, 1, { aniso: 8 }), aoMap: tex('props_o', 'o'), roughnessMap: tex('props_o', 'o'), metalnessMap: tex('props_o', 'o'), roughness: 1, metalness: 1 }), '_props');
  M.plants = patchLit(std({ map: tex('plants_c', 'c', { aniso: 4 }), normalMap: normalTex('plants_n', 2, 1, {}), roughness: 0.72, metalness: 0, alphaTest: 0.42, side: THREE.DoubleSide }), '_plants', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * spSunK * 0.10 * pow(saturate(dot(-geometryNormal, directionalLights[0].direction)), 1.0);`); });
  M._plantDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex('plants_c', 'c', { aniso: 4 }), alphaTest: 0.42 });
  // stains, dust, tracks, floor markings: one picture atlas, laid just above the surfaces
  M.stain = patchLit(std({ map: stainTex(), roughness: 0.94, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), '_stain');
  M.leaf = patchLit(std({ roughness: 0.7, metalness: 0, side: THREE.DoubleSide }), '_leaf');
  // the same surfaces for sliding parts (geometry with aSlide): doors and shutters of the whole base are two or three draw calls
  for (const k of ['paint', 'dark', 'steel', 'hull']) { const m = M[k].clone(); M['d:' + k] = patchLit(m, '_part', partExtra); }
  M['d:lamp'] = new THREE.MeshBasicMaterial({ toneMapped: false }); M['d:lamp'].onBeforeCompile = (sh) => { partExtra(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('transformed += aSlide.xyz * spPart.r;', 'vLamp = spPart.gba;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('#include <opaque_fragment>', 'outgoingLight = vLamp;\n#include <opaque_fragment>'); };
  M['d:lamp'].customProgramCacheKey = () => 'sp_plamp';
  M._partDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); M._partDepth.onBeforeCompile = partExtra; M._partDepth.customProgramCacheKey = () => 'sp_pdepth';
  M.grate = patchLit(new THREE.MeshStandardMaterial({ map: grateTex(), alphaTest: 0.45, vertexColors: true, roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide }), '_grate');
  return M;
}

/** 4 x 4 stains: 0 dust patch, 1 dusty boot prints, 2 oil, 3 scorch, 4 leak streak, 5 crack, 6 scratches, 7 tyre marks, 8 spill, 9 drag marks, 10 arrow, 11 hazard band, 12 bullet holes, 13 soot fan, 14 dust along an edge, 15 dashes. */
export const STAIN = { dust: 0, boots: 1, oil: 2, scorch: 3, leak: 4, crack: 5, scratch: 6, tyre: 7, spill: 8, drag: 9, arrow: 10, hazard: 11, holes: 12, soot: 13, edge: 14, dash: 15 };
function stainTex() {
  const N = 256; let sd = 77; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), t = canvasTexture(N * 4, (c) => {
    c.clearRect(0, 0, N * 4, N * 4); const cell = (i, f) => { c.save(); c.translate((i % 4) * N, Math.floor(i / 4) * N); c.beginPath(); c.rect(1, 1, N - 2, N - 2); c.clip(); f(); c.restore(); }, blob = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.55, `rgba(${col},${a * 0.6})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, D = '112,107,98', K = '14,13,12';
    cell(0, () => { for (let i = 0; i < 46; i++) { const a = R() * 7, r = Math.pow(R(), 0.8) * 78; blob(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.8, 14 + R() * 34, D, 0.16 + R() * 0.12); } for (let i = 0; i < 700; i++) { const a = R() * 7, r = Math.pow(R(), 0.6) * 112; c.fillStyle = `rgba(${R() < 0.6 ? '92,88,80' : '150,145,134'},${0.2 + R() * 0.5})`; c.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 1 + R(), 1 + R()); } });
    cell(1, () => { for (let k = 0; k < 6; k++) { const s = k % 2 ? 1 : -1, x = 128 + s * 34 + (R() - 0.5) * 12, y = 20 + k * 42, a = (R() - 0.5) * 0.3 + s * 0.12; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = `rgba(${D},${0.5 - k * 0.05})`; c.beginPath(); c.ellipse(0, -9, 10.5, 16, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, 16, 8, 9, 0, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,0.85)'; for (let q = -23; q < 26; q += 5) c.fillRect(-12, q, 24, 1.9); c.restore(); } });
    cell(2, () => { for (let i = 0; i < 9; i++) blob(128 + (R() - 0.5) * 70, 128 + (R() - 0.5) * 60, 26 + R() * 44, '18,15,12', 0.5); for (let i = 0; i < 26; i++) blob(128 + (R() - 0.5) * 210, 128 + (R() - 0.5) * 200, 2 + R() * 6, '16,13,10', 0.8); });
    cell(3, () => { for (let k = 0; k < 90; k++) { const a = R() * 7, l = 50 + R() * 74; c.strokeStyle = `rgba(${K},${0.05 + R() * 0.13})`; c.lineWidth = 3 + R() * 12; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.cos(a) * l, 128 + Math.sin(a) * l); c.stroke(); } blob(128, 128, 96, K, 0.75); blob(128, 128, 44, '70,64,56', 0.5); });
    cell(4, () => { for (let k = 0; k < 9; k++) { const x = 60 + R() * 136, w = 3 + R() * 9, h = 90 + R() * 150, g = c.createLinearGradient(0, 6, 0, h); g.addColorStop(0, 'rgba(52,38,26,0.62)'); g.addColorStop(0.3, 'rgba(66,50,36,0.34)'); g.addColorStop(1, 'rgba(66,50,36,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - w, 6); c.lineTo(x + w, 6); c.lineTo(x + w * 0.3, h); c.lineTo(x - w * 0.3, h); c.fill(); } });
    cell(5, () => { c.strokeStyle = 'rgba(8,8,8,0.85)'; const go = (x, y, a, l, w) => { if (l < 6) return; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); const n = 5; for (let i = 0; i < n; i++) { a += (R() - 0.5) * 0.7; x += Math.cos(a) * l / n; y += Math.sin(a) * l / n; c.lineTo(x, y); if (R() < 0.45) { const s = [x, y]; c.stroke(); go(x, y, a + (R() < 0.5 ? 0.8 : -0.8), l * 0.5, w * 0.6); c.lineWidth = w; c.beginPath(); c.moveTo(...s); } } c.stroke(); }; for (let k = 0; k < 4; k++) go(128, 128, k * 1.6 + R(), 112, 2.6); });
    cell(6, () => { for (let k = 0; k < 60; k++) { const x = R() * 256, y = 60 + R() * 136, l = 20 + R() * 90; c.strokeStyle = `rgba(${R() < 0.5 ? '30,30,32' : '205,208,210'},${0.18 + R() * 0.4})`; c.lineWidth = 0.6 + R() * 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + (R() - 0.5) * 26); c.stroke(); } });
    cell(7, () => { for (const x of [58, 198]) for (let y = 0; y < 256; y += 9) { const e = Math.min(1, y / 70, (256 - y) / 70); c.fillStyle = `rgba(34,32,30,${(0.10 + R() * 0.16) * e})`; c.fillRect(x - 20, y, 17, 6); c.fillRect(x + 3, y + 3, 17, 6); } });
    cell(8, () => { c.fillStyle = 'rgba(120,150,150,0.34)'; c.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.2832, r = 74 + Math.sin(a * 3) * 18 + Math.sin(a * 7) * 9; c[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.75); } c.fill(); c.strokeStyle = 'rgba(210,235,235,0.35)'; c.lineWidth = 3; c.stroke(); });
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
/** Air bubbled through the culture: small bright beads wobbling upwards. */
function bubbles(m) {
  const old = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { old.call(m, sh, r); sh.uniforms.uT = U.uT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBu = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBu; uniform float uT; float bh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('{ float pw = uPow', '{ float a = 0.0; for (int k = 0; k < 2; k++) { float fk = float(k); vec2 q = vec2(vBu.x * (15.0 + 7.0 * fk), vBu.y * (15.0 + 9.0 * fk)); float col = floor(q.x), h0 = bh(vec2(col, fk)); q.y -= uT * (1.1 + 1.5 * h0) + h0 * 40.0; vec2 c = floor(q), f = fract(q) - 0.5; float h = bh(c + fk * 7.0), rd = 0.05 + 0.12 * fract(h * 57.0) * fract(h * 57.0); f.x += 0.22 * sin(uT * 2.3 + h * 40.0) * 0.6; if (h < 0.34) a += smoothstep(rd, rd * 0.45, length(f)) * (0.35 + 0.65 * smoothstep(0.02, 0.10, vBu.y)); } outgoingLight += vec3(0.20, 0.32, 0.17) * a; }\n{ float pw = uPow').replace('mix(0.012, 1.0, pw)', 'mix(0.10, 1.0, pw)'); };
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
function grateTex() {
  return canvasTexture(128, (c, W, H) => {
    c.clearRect(0, 0, W, H); c.fillStyle = '#9a9c9e';
    for (let i = 0; i < 8; i++) c.fillRect(i * 16, 0, 5, H);
    c.fillStyle = '#7c7e80'; for (let j = 0; j < 2; j++) c.fillRect(0, j * 64, W, 6);
  });
}
