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
  uSunD: { value: new THREE.Vector3(0, 1, 0) },
  uCratN: { value: null }, uCratT: { value: null }, uRegN: { value: null }, uMacN: { value: null }, uFootN: { value: null },
};

/** Moving parts (doors, shutters): one texel each — r = how far it is open (0..1), gba = colour of its status lamp. */
export const PARTS = 128;
const partData = new Float32Array(PARTS * 4);
U.uParts = { value: new THREE.DataTexture(partData, PARTS, 1, THREE.RGBAFormat, THREE.FloatType) }; U.uParts.value.needsUpdate = true;
export function setPart(i, k, col = null) { const q = i * 4; if (partData[q] === k && !col) return; partData[q] = k; if (col) { partData[q + 1] = col[0]; partData[q + 2] = col[1]; partData[q + 3] = col[2]; } U.uParts.value.needsUpdate = true; }

// ------------------------------------------------------------------ textures
const cache = new Map();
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
  image(name).then((i) => { if (!i) return; t.dispose(); t.image = i; t.needsUpdate = true; });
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
  image(name).then((img) => { if (img) jobs.push({ rt, img, mode, scale }); });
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
    for (const k of ['uCratN', 'uCratT', 'uRegN', 'uMacN', 'uFootN']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMix; varying vec3 vMix;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix = aMix;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMix; uniform sampler2D uCratN, uCratT, uRegN, uMacN, uFootN;
      vec2 spN(sampler2D t, vec2 uv) { return texture2D(t, uv).xy * 2.0 - 1.0; }`)
      .replace('#include <map_fragment>', `
      vec2 P = vec2(vWP.x, -vWP.z); vec2 Q = vec2(P.x * 0.829 - P.y * 0.559, P.x * 0.559 + P.y * 0.829);
      float gd = length(vViewPosition); float graded = vMix.y;
      float tn = texture2D(uCratT, P / 26.0).r, tb = texture2D(uCratT, Q / 97.0 + 0.31).r;
      diffuseColor.rgb = vec3(1.0) * (0.70 + 0.60 * mix(tn, 0.5, graded * 0.75)) * (0.80 + 0.40 * tb);`)
      .replace('#include <normal_fragment_maps>', `
      { vec3 Nw = normalize(vWN);
        vec2 g = spN(uCratN, P / 26.0) * mix(0.78, 0.14, graded);
        g += spN(uCratN, Q / 83.0 + 0.17) * mix(0.55, 0.10, graded) * smoothstep(8.0, 60.0, gd);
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
    diffuseColor.rgb *= mix(0.45, 1.0, rao) * mix(vec3(1.0), vec3(0.80, 0.79, 0.77), up * 0.7);`);
};

// ------------------------------------------------------------------ the material set (built once, kept for rebuilds)
let M = null;
/** tile: metres per texture repeat (kit geometry divides its UVs by it). */
export const TILE = { wall: 9.6, floor: 2.4, ceil: 2.4, hull: 4.8, printed: 3.0, quilt: 1.8, foil: 1.2, solar: 1.2, paint: 2.4, steel: 1.2, dark: 1.2, fabric: 0.8, ground: 1, rock: 1, pad: 4, ice: 1.4, algae: 1.6, leaf: 1 };

export function spaceMats(quality) {
  if (M) return M;
  const low = quality?.pbr === false;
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
    quilt: set('quilt', 2, 1, { metalness: 0 }),
    foil: set('foil', 2, 1, { color: '#ffffff' }),
    solar: set('solar', 0, 0.03 * 1024 / 1.2, {}, { aniso: 16 }),
    paint: std({ roughness: 0.46, metalness: 0.08 }),       // painted metal / plastic, vertex-coloured
    steel: std({ roughness: 0.36, metalness: 0.88 }),
    dark: std({ roughness: 0.72, metalness: 0.05 }),
    fabric: std({ roughness: 0.95, metalness: 0, normalMap: normalTex('mac_n', 2), normalScale: new THREE.Vector2(0.5, 0.5) }),
    ground: std({ roughness: 1, metalness: 0, vertexColors: true }),
    pad: std({ roughness: 0.92, metalness: 0, map: tex('reg_c', 'c', {}), normalMap: normalTex('mac_n', 2), normalScale: new THREE.Vector2(0.35, 0.35) }),
    ice: std({ roughness: 0.16, metalness: 0, normalMap: normalTex('mac_n', 2), normalScale: new THREE.Vector2(0.4, 0.4) }),
  };
  const matte = (lo) => (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, ${lo.toFixed(2)});`); }, MATTE = { hull: 0.62, floor: 0.5, ceil: 0.55, wall: 0.42 };
  for (const [k, m] of Object.entries(M)) if (k !== 'ground') { const q = MATTE[k]; patchLit(m, q ? '_m' + q : '', q ? matte(q) : null); }
  patchLit(M.ground, low ? '_gl' : '_g', groundExtra(low));
  // ground / track decals share the ground reflectance
  const decal = (n) => { const m = std({ map: tex(n + '_c', 'c', { aniso: 12 }), normalMap: normalTex(n + '_n', 2, 1, { aniso: 12 }), roughness: 1, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, normalScale: new THREE.Vector2(1.15, 1.15) }); return patchLit(m, '_dec', moonBRDF); };
  M.track = decal('track'); M.walk = decal('walk');
  M.rocks = [0, 1, 2, 3, 4].map((i) => patchLit(std({ normalMap: normalTex(`rock${i}_n`, 3, 1), roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.3, 1.3), vertexColors: false, color: new THREE.Color(0.27, 0.262, 0.245) }), '_rock', rockExtra));
  M.pebble = patchLit(std({ roughness: 1, metalness: 0, vertexColors: false, color: new THREE.Color(0.25, 0.243, 0.23) }), '_peb', moonBRDF);
  // self-lit parts: colour = vertex colour, scaled by the power of their zone (emergency parts light up when it is off)
  const glow = (emerg) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => { sh.uniforms.uPow = U.uPow; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aL0; varying float vZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = aL0.a;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vZ; uniform float uPow[${ZONES}];`).replace('#include <opaque_fragment>', `{ float pw = uPow[int(vZ * 255.0 + 0.5)]; outgoingLight *= ${emerg ? 'mix(1.0, 0.05, pw)' : 'mix(0.012, 1.0, pw)'}; }\n#include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'sp_glow' + (emerg ? 'e' : ''); return m; };
  M.glow = glow(false); M.glowE = glow(true); M.algae = glow(false); M.algae.map = algaeTex(); M.algae.color.setScalar(1.0); M._glow = () => glow(false); M._patch = (m) => patchLit(m, '_sg');
  M.beacon = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });   // always on
  M.glass = new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, envMapIntensity: 0.8 });   // clean pane: adds its reflections, never veils the black sky
  M.visor = new THREE.MeshStandardMaterial({ color: '#c08a2a', roughness: 0.08, metalness: 1.0, envMapIntensity: 1.6 });
  // prop models: one atlas for solid things, one with cut-outs for plants
  M.props = patchLit(std({ map: tex('props_c', 'c', { aniso: 8 }), normalMap: normalTex('props_n', 2, 1, { aniso: 8 }), aoMap: tex('props_o', 'o'), roughnessMap: tex('props_o', 'o'), metalnessMap: tex('props_o', 'o'), roughness: 1, metalness: 1 }), '_props');
  M.plants = patchLit(std({ map: tex('plants_c', 'c', { aniso: 4 }), normalMap: normalTex('plants_n', 2, 1, {}), roughness: 0.72, metalness: 0, alphaTest: 0.42, side: THREE.DoubleSide }), '_plants', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * spSunK * 0.10 * pow(saturate(dot(-geometryNormal, directionalLights[0].direction)), 1.0);`); });
  M._plantDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex('plants_c', 'c', { aniso: 4 }), alphaTest: 0.42 });
  M.leaf = patchLit(std({ roughness: 0.7, metalness: 0, side: THREE.DoubleSide }), '_leaf');
  // the same surfaces for sliding parts (geometry with aSlide): doors and shutters of the whole base are two or three draw calls
  for (const k of ['paint', 'dark', 'steel', 'hull']) { const m = M[k].clone(); M['d:' + k] = patchLit(m, '_part', partExtra); }
  M['d:lamp'] = new THREE.MeshBasicMaterial({ toneMapped: false }); M['d:lamp'].onBeforeCompile = (sh) => { partExtra(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('transformed += aSlide.xyz * spPart.r;', 'vLamp = spPart.gba;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('#include <opaque_fragment>', 'outgoingLight = vLamp;\n#include <opaque_fragment>'); };
  M['d:lamp'].customProgramCacheKey = () => 'sp_plamp';
  M._partDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); M._partDepth.onBeforeCompile = partExtra; M._partDepth.customProgramCacheKey = () => 'sp_pdepth';
  M.grate = patchLit(new THREE.MeshStandardMaterial({ map: grateTex(), alphaTest: 0.45, vertexColors: true, roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide }), '_grate');
  return M;
}

/** Lit algae culture: green, brighter in the middle, bubbles. */
function algaeTex() { const t = canvasTexture(256, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2f9a3a'); g.addColorStop(0.5, '#1f7a2c'); g.addColorStop(1, '#14561f'); c.fillStyle = g; c.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { const x = (i * 97.3) % W, y = (i * 53.9 + (i * i) % 41) % H, r = 0.6 + (i * 7 % 10) * 0.22; c.fillStyle = `rgba(190,255,190,${0.10 + (i % 7) * 0.05})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }, { w: 256, h: 512 }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function grateTex() {
  return canvasTexture(128, (c, W, H) => {
    c.clearRect(0, 0, W, H); c.fillStyle = '#9a9c9e';
    for (let i = 0; i < 8; i++) c.fillRect(i * 16, 0, 5, H);
    c.fillStyle = '#7c7e80'; for (let j = 0; j < 2; j++) c.fillRect(0, j * 64, W, 6);
  });
}
