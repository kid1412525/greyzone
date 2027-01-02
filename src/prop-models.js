// ============================================================
// GREYZONE — Blender props (world objects, vehicles, containers, plants).
//
//   public/models/props/<pack>.glb   (tools/blender/props_*.py)
// Every pack is one atlas = one material. Its models are drawn through a single THREE.BatchedMesh per world:
// one draw call per pack, frustum culling and level of detail per object.
//
//   World.model(name, x, y, z, yaw, legacy, opts)   (world.js)
// places a model instead of the code-built look. `legacy` is the old builder code: it always runs — colliders,
// loot, random numbers stay exactly the same — but draws nothing when the model is there. While the packs are
// still loading, when a file is missing and in 画質「低」 the old look is drawn, so nothing ever goes missing.
//
// Node names: "car" (level 0), "car__1" (level 1) … · "safe.door" = moving part whose node origin is its hinge.
// Texture channels: colour · normal · R = tint mask, G = roughness, B = metalness · optional emission.
// Per object: tint colour (only where the mask says "paint") and snow cover (up-facing sides).
// ============================================================
import * as THREE from 'three';
import { ASH, ASH_GLSL } from './ash.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { touchMode } from './touch-mode.js';
import { lightVolumeShader, fewLights } from './light-volume.js';

export const PACKS = ['loot', 'coat', 'server', 'yard', 'goods', 'cars', 'trucks', 'plants', 'rail', 'indoor', 'site', 'dress', 'rooms', 'lab', 'town', 'loot_sp', 'trade', 'tavern', 'lift'];      // (a model that comes twice: the later pack has it)
const LODS = [[/^(fir|snag|pine|tree)/, 22, 58], [/^bush/, 15, 40], [/^hesco/, 7, 20], [/^container.*_open/, 64, 150], [/^container/, 15, 52], [/^(curtain|bicycle)/, 5, 13], [/^(stool|chair|foldchair|blind)/, 24, 64], [/^pallet/, 18, 50]];   // metres at which levels 1 / 2 take over (others: by size)
const ROOT = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'models/props/';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _v4 = new THREE.Vector4();
const packs = new Map();        // pack → { name, mat, models: Map(model → { parts: Map(part → { lods: [geometry], pivot }) }) }
const where = new Map();        // model → pack
let gen = 0, started = false;

/** Bumps whenever a pack arrives: a world built earlier is rebuilt at the next raid start (main.js). */
export const propGen = () => gen;
/** Low quality / phones keep the light code-built look. */
export const propsWanted = (q) => !touchMode && !(q && q.pbr === false) && !/[?&]noprops\b/.test(globalThis.location?.search || '');

// ------------------------------------------------------------------ shader
export const PROP_UNIFORMS = { uPropNoise: { value: null }, uPropDetail: { value: null }, uPropWet: { value: 0 }, uPropTime: { value: 0 } };
function noiseTexture() {
  const S = 128, d = new Uint8Array(S * S * 4);
  let s = 1; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const L = [4, 8, 16, 32, 64].map((n) => ({ n, v: Float32Array.from({ length: n * n * 2 }, R) }));
  const smp = (l, k, x, y) => { const X = x * l.n / S, Y = y * l.n / S, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, q = (a, b) => l.v[(((b + l.n) % l.n) * l.n + ((a + l.n) % l.n)) * 2 + k], u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - w) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * w; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4; let a = 0, b = 0, w = 0, m = 1;
    for (const l of L) { a += smp(l, 0, x, y) * m; b += smp(l, 1, x, y) * m; w += m; m *= 0.62; }
    d[i] = a / w * 255; d[i + 1] = b / w * 255; d[i + 2] = R() * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/** Close-up detail for things whose baked texels are centimetres wide (coaches, wagons, containers): R height of pits and chips · G colour · BA two independent wobbles that fray the soft edges of rust and paint. Tiles every 0.7 m. */
function detailTexture() {
  const S = 256, d = new Uint8Array(S * S * 4); let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), acc = [0, 1, 2, 3].map(() => new Float32Array(S * S));
  const G = [[8, 0.5, 0.7, 0.3, 0.3], [20, 0.7, 0.8, 0.8, 0.8], [48, 1.0, 1.0, 1.0, 1.0], [100, 1.0, 0.8, 0.9, 0.9], [200, 0.8, 0.7, 0.5, 0.5]];
  for (const [n, ...w] of G) for (let c = 0; c < 4; c++) {
    const v = Float32Array.from({ length: n * n }, R), A = acc[c], k = w[c];
    for (let y = 0; y < S; y++) { const Y = y * n / S, j = Math.floor(Y), g = Y - j, q = g * g * (3 - 2 * g), r0 = j * n, r1 = ((j + 1) % n) * n; for (let x = 0; x < S; x++) { const X = x * n / S, i = Math.floor(X), f = X - i, u = f * f * (3 - 2 * f), i1 = (i + 1) % n; A[y * S + x] += k * ((v[r0 + i] * (1 - u) + v[r0 + i1] * u) * (1 - q) + (v[r1 + i] * (1 - u) + v[r1 + i1] * u) * q); } }
  }
  for (let c = 0; c < 4; c++) { const A = acc[c]; let m = 0, e = 0; for (const v of A) m += v; m /= A.length; for (const v of A) e += (v - m) ** 2; e = Math.sqrt(e / A.length); for (let i = 0; i < A.length; i++) { let t = (A[i] - m) / e; if (c === 0) t = Math.max(-1.9, Math.min(0.55, t)) + 0.35; d[i * 4 + c] = Math.max(0, Math.min(255, 127.5 + t * 52)); } }   // height: flat skin with pits
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** The shared tiling noise (also used by src/surface-fx.js). */
export const propNoise = () => (PROP_UNIFORMS.uPropNoise.value ||= noiseTexture());

/** Drum ribs, the ledges of plank crates, bulging wire baskets and wound cable: snow on every fold of the sides turned them into zebra stripes. */
const RIDGED = /^(spool|hesco|drum|shipcrate)/;
/** Tint mask, snow on top, wetness and a fine grain that hides the texel size up close. sway: plants move in the wind. */
/** How rough each pack may look up close (the detail below suits weathered steel, concrete and boards, not desks and lockers). */
const COARSE = { rail: 0.45, yard: 0.75, trucks: 0.28, lift: 0.35, goods: 0.7, cars: 0.14, site: 0.35, loot: 0.12, loot_sp: 0.12, indoor: 0.10, dress: 0.10 };
/** How much of the soft edge between paint and rust is broken up into crisp chips and scabs (steel things; the bake is too coarse for them). */
/** Eleven years on: [how much of the colour is left, how much ash lies on top] (maps with world.ash). What can be searched stays clean and coloured: it reads against the rest. */
const AGE = { loot: [1, 0.30], loot_sp: [1, 0], plants: [0.95, 0.10], goods: [0.62, 1], dress: [0.66, 0.9], rooms: [0.85, 0.8], lab: [0.88, 0.7], town: [0.85, 0.85], indoor: [0.68, 1], cars: [0.80, 1], trucks: [0.82, 1], lift: [0.86, 0.8], rail: [0.9, 1], yard: [0.80, 1], site: [0.80, 1] };
const SCAB = { rail: 1, yard: 0.9, trucks: 0.7, lift: 0.5, cars: 0.5, site: 0.5, goods: 0.3 };
export function patchPropMaterial(mat, { sway = false, coarse = 0.3, scab = 0, age = [1, 1] } = {}) {   // sway = plants: wind, tint everywhere, soft two-sided normals
  propNoise(); PROP_UNIFORMS.uPropDetail.value ||= detailTexture();
  mat.onBeforeCompile = (sh) => {
    lightVolumeShader(sh); fewLights(sh);
    Object.assign(sh.uniforms, PROP_UNIFORMS, { uPropCoarse: { value: coarse }, uPropScab: { value: scab }, uPropAge: { value: new THREE.Vector2(...age) } }, ASH);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uPropTime; varying vec4 vProp; varying vec3 vPropN; varying vec3 vPropP;`)
      .replace('#include <color_vertex>', `
        #if defined( USE_BATCHING_COLOR )
          vColor = vec4( 1.0 ); vProp = getBatchingColor( getIndirectIndex( gl_DrawID ) );
        #elif defined( USE_INSTANCING_COLOR )
          vColor = vec4( 1.0 ); vProp = vec4( instanceColor.rgb, 0.0 );
        #else
          vProp = vec4( 1.0, 1.0, 1.0, 0.0 );
        #endif`)
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n vPropN = inverseTransformDirection( transformedNormal, viewMatrix );')
      .replace('#include <begin_vertex>', `#include <begin_vertex>${sway ? `
        { mat4 bm_ = mat4( 1.0 );
          #ifdef USE_BATCHING
            bm_ = batchingMatrix;
          #endif
          vec3 o_ = bm_[3].xyz; float h_ = max( transformed.y, 0.0 ); float ph_ = dot( o_.xz, vec2( 0.13, 0.17 ) );
          float w_ = sin( uPropTime * 0.9 + ph_ ) * 0.6 + sin( uPropTime * 2.3 + ph_ * 3.1 + transformed.x * 0.7 ) * 0.25;
          transformed.xz += vec2( 0.8, 0.45 ) * w_ * h_ * h_ * 0.0016 + vec2( sin( uPropTime * 3.7 + transformed.x * 5.0 + transformed.y * 3.0 + ph_ ), cos( uPropTime * 3.1 + transformed.z * 5.0 + ph_ ) ) * 0.006 * min( h_, 2.0 ); }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q_ = vec4( transformed, 1.0 );
          #ifdef USE_BATCHING
            q_ = batchingMatrix * q_;
          #endif
          #ifdef USE_INSTANCING
            q_ = instanceMatrix * q_;
          #endif
          vPropP = ( modelMatrix * q_ ).xyz; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uPropNoise, uPropDetail; uniform float uPropWet, uPropCoarse, uPropScab; varying vec4 vProp; varying vec3 vPropN; varying vec3 vPropP; float pSnow = 0.0; float pWet = 0.0; float pDk = 0.0; float pRust = 0.0; vec4 pDt = vec4( 0.5 ); uniform vec2 uPropAge;' + ASH_GLSL)
      .replace('#include <map_fragment>', `${sway ? '#include <map_fragment>' : `
        #ifdef USE_MAP
        { // metres per baked texel → how much help the surface needs up close
          vec3 px_ = dFdx( vPropP ), py_ = dFdy( vPropP ); vec2 ux_ = dFdx( vMapUv ), uy_ = dFdy( vMapUv );
          pDk = uPropCoarse * smoothstep( 0.0035, 0.013, ( length( px_ ) + length( py_ ) ) / max( ( length( ux_ ) + length( uy_ ) ) * float( textureSize( map, 0 ).x ), 1e-5 ) );
          vec3 an_ = abs( vPropN ); vec2 dp_, dx_, dy_;
          if ( an_.y > an_.x && an_.y > an_.z ) { dp_ = vPropP.xz; dx_ = px_.xz; dy_ = py_.xz; } else if ( an_.x > an_.z ) { dp_ = vPropP.zy; dx_ = px_.zy; dy_ = py_.zy; } else { dp_ = vPropP.xy; dx_ = px_.xy; dy_ = py_.xy; }
          if ( pDk > 0.004 && vViewPosition.z < 45.0 ) pDt = textureGrad( uPropDetail, dp_ * 1.43, dx_ * 1.43, dy_ * 1.43 );
          diffuseColor *= textureGrad( map, vMapUv + ( pDt.ba - 0.5 ) * pDk * 1.6 / float( textureSize( map, 0 ).x ), ux_, uy_ );
          diffuseColor.rgb *= 1.0 + pDk * ( ( pDt.g - 0.5 ) * 0.38 + min( 0.0, pDt.r - 0.42 ) * 0.6 );
        }
        #endif`}
        { float tm_ = ${sway ? '1.0' : '0.0'};
          #ifdef USE_ROUGHNESSMAP
            tm_ = texture2D( roughnessMap, vRoughnessMapUv ).r;
          #endif${sway ? '' : `
          if ( uPropScab > 0.0 && tm_ > 0.02 && tm_ < 0.985 && pDk > 0.004 && vViewPosition.z < 45.0 ) {   // red channel = how much paint is left: cut its soft edge with the detail noise, take the mixed colour apart again
            float k_ = 1.0 - tm_, kk_ = smoothstep( 0.40, 0.60, k_ + ( pDt.g - 0.5 ) * 0.95 + ( pDt.r - 0.5 ) * 0.30 ), f_ = uPropScab * smoothstep( 45.0, 28.0, vViewPosition.z ) * smoothstep( 0.0, 0.10, k_ );
            vec3 c_ = diffuseColor.rgb, rc_ = mix( vec3( 0.036, 0.019, 0.012 ), vec3( 0.185, 0.074, 0.028 ), clamp( pDt.b * 1.7 - 0.35, 0.0, 1.0 ) ), pc_ = min( c_ / max( tm_, 0.35 ), vec3( 0.67 ) ) * mix( vec3( 1.0 ), vec3( 0.66, 0.52, 0.42 ), k_ * 0.9 );   // bare paint is 0.67 grey in the sets (the tint comes on top), stained around the rust
            float l_ = dot( c_, vec3( 0.3333 ) ), pale_ = smoothstep( 0.10, 0.22, l_ - ( 0.67 - 0.63 * k_ ) );                  // brighter than worn paint can be: lettering, keeps its white
            f_ *= 1.0 - pale_; diffuseColor.rgb = mix( c_ * mix( vec3( 1.0 ), vProp.rgb, tm_ ), mix( pc_ * vProp.rgb, rc_, kk_ ), f_ ); tm_ = 0.0; pRust = kk_ * f_;   // tinted here: the paint only, not the rust
          }`}
          float pSnA = vProp.a > 1.5 ? vProp.a - 2.0 : vProp.a; if ( vProp.a > 1.5 ) { diffuseColor.rgb = vec3( dot( diffuseColor.rgb, vec3( 0.34, 0.42, 0.24 ) ) * 2.4 ) * vProp.rgb; tm_ = 0.0; }      /* dyed as a whole, its own colour gone */
          diffuseColor.rgb *= mix( vec3( 1.0 ), vProp.rgb, tm_ );
          vec3 gr_ = texture2D( uPropNoise, vMapUv * 26.0 ).rgb;
          diffuseColor.rgb *= 0.90 + 0.20 * gr_.r;
          vec2 sa_ = vPropP.xz * 0.55 + vPropP.y * 0.11, sb_ = vPropP.xz * 3.1; vec4 sg_ = vec4( dFdx( sa_ ), dFdy( sa_ ) ), sh_ = vec4( dFdx( sb_ ), dFdy( sb_ ) );
          if ( pSnA > 0.0 ) {
            vec3 wn_ = normalize( vPropN ); float ns_ = textureGrad( uPropNoise, sa_, sg_.xy, sg_.zw ).r * 0.65 + textureGrad( uPropNoise, sb_, sh_.xy, sh_.zw ).g * 0.35;
            pSnow = pSnA * smoothstep( 0.42, 0.74, wn_.y + ( ns_ - 0.5 ) * 0.9 );
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.84, 0.89 ) * ( 0.94 + 0.12 * gr_.g ), pSnow );
          }
          pWet = uPropWet * ( 1.0 - pSnow ); diffuseColor.rgb *= 1.0 - 0.34 * pWet;
          float g_; vec2 k_ = ashAt( vPropP, normalize( vPropN ).y, g_ ) * uPropAge.y * ( 1.0 - pSnow ); if ( pSnA < 0.0 ) k_ *= smoothstep( 0.84, 0.95, normalize( vPropN ).y );      // ridged sides: only what lies flat keeps it
          if ( uAshA.w > 0.0 ) diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.30, 0.55, 0.15 ) ) ), diffuseColor.rgb, uPropAge.x );                      // sun and dust took the colour out
          if ( k_.x + k_.y > 0.0 ) { vec3 c_ = ashColor() * ( 0.72 + 0.56 * g_ ) * ( 1.0 - 0.45 * uPropWet ); diffuseColor.rgb = mix( mix( diffuseColor.rgb, c_, k_.y * 0.72 ), c_, k_.x ); pSnow = max( pSnow, max( k_.x, k_.y * 0.6 ) ); } }`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp( mix( roughnessFactor, 0.90, pRust * 0.8 ) + pDk * ( 0.5 - pDt.r ) * 0.22, 0.05, 1.0 ); roughnessFactor = mix( roughnessFactor, 0.94, pSnow ); roughnessFactor *= 1.0 - 0.45 * pWet;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor *= ( 1.0 - pSnow ) * ( 1.0 - pRust );')
      .replace('#include <normal_fragment_begin>', sway ? THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0') : '#include <normal_fragment_begin>')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${sway ? '' : `
 { vec3 sx_ = dFdx( - vViewPosition ), sy_ = dFdy( - vViewPosition ), r1_ = cross( sy_, normal ), r2_ = cross( normal, sx_ ); float de_ = dot( sx_, r1_ ); float hh_ = pDt.r * pDk + pRust * 0.22; vec3 gr_ = sign( de_ ) * ( dFdx( hh_ ) * r1_ + dFdy( hh_ ) * r2_ ); normal = normalize( max( abs( de_ ), 1e-9 ) * normal - 0.0032 * ( 1.0 - 0.92 * metalnessFactor ) * gr_ ); }`}
 normal = normalize( mix( normal, nonPerturbedNormal, pSnow * 0.8 ) );`);
  };
  mat.customProgramCacheKey = () => 'gzprop' + (sway ? 'S' : '');
  return mat;
}

// ------------------------------------------------------------------ loading
function register(name, scene) {
  const P = { name, mat: null, models: new Map() };
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const full = o.userData.name || o.name, m = /^(.*?)(?:__(\d))?$/.exec(full), [model, part = 'body'] = m[1].split('.'), lod = +(m[2] || 0);
    if (!P.mat) {
      const s = o.material; P.mat = s;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) if (s[k]) s[k].anisotropy = 4;
      s.side = THREE.FrontSide;
      if (name === 'plants') { s.alphaTest = 0.42; s.transparent = false; s.side = THREE.DoubleSide; s.metalness = 0; s.roughness = 0.9; s.normalScale.set(0.6, 0.6); }
      s.name = 'prop-' + name; patchPropMaterial(s, { sway: name === 'plants', coarse: COARSE[name], scab: SCAB[name] || 0, age: AGE[name] || AGE.goods });
    }
    // packed files (tools/blender/pack-props.mjs) store quantised positions and the hinge in extras.pivot: back to metres, relative to the hinge
    const pv = o.userData.pivot, piv = pv ? new THREE.Vector3(...pv) : o.position.clone(), src = o.geometry.attributes.position, P3 = new Float32Array(src.count * 3);
    for (let i = 0; i < src.count; i++) { _p.fromBufferAttribute(src, i).applyMatrix4(o.matrixWorld).sub(piv); P3[i * 3] = _p.x; P3[i * 3 + 1] = _p.y; P3[i * 3 + 2] = _p.z; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P3, 3));
    for (const k of ['normal', 'uv']) g.setAttribute(k, o.geometry.attributes[k]);
    g.setIndex(o.geometry.index); g.computeBoundingBox(); g.computeBoundingSphere();
    let M = P.models.get(model); if (!M) P.models.set(model, (M = { parts: new Map() }));
    let q = M.parts.get(part); if (!q) M.parts.set(part, (q = { lods: [], pivot: piv }));
    q.lods[lod] = g;
  });
  for (const k of P.models.keys()) if (!(PACKS.indexOf(where.get(k)) > PACKS.indexOf(name))) where.set(k, name);      // whichever file arrives first
  packs.set(name, P);
}

const loads = {};
/** Resolves when a pack has arrived (or failed); null while nothing was started. */
export const propPack = (p) => loads[p] || null;
/** Resolves when every pack has arrived or failed. */
export const propsReady = () => Promise.all(Object.values(loads));
const lost = new Set();
export const propsMissing = () => lost.size;
/** 取れなかったまとまりだけを取り直す。 */
export function retryProps() {
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const p of [...lost]) { lost.delete(p); loads[p] = L.loadAsync(ROOT + p + '.glb').then((g) => { register(p, g.scene); gen++; }).catch((e) => { lost.add(p); console.warn('[props]', p, e?.message || e); }); }
}
/** Start loading every pack (idempotent; called once from main.js). */
export function preloadProps(q) {
  if (started || !propsWanted(q)) return;
  started = true;
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const p of PACKS) loads[p] = L.loadAsync(ROOT + p + '.glb').then((g) => { register(p, g.scene); gen++; }).catch((e) => { lost.add(p); console.warn('[props] keeping the built-in look for', p, e?.message || e); });
}

/** Parts of a model: Map(part → { lods, pivot }) or null while it isn't there. */
export const propParts = (model) => packs.get(where.get(model))?.models.get(model)?.parts || null;
export const propMaterial = (model) => packs.get(where.get(model))?.mat || null;
export const hasProp = (model) => where.has(model);
/** Bounds of a whole model: { min, max } (metres, all parts closed). */
export function propBox(model) {
  const M = packs.get(where.get(model))?.models.get(model); if (!M) return null;
  if (!M.box) { M.box = new THREE.Box3(); for (const q of M.parts.values()) M.box.union(q.lods[0].boundingBox.clone().translate(q.pivot)); if (model === 'longtable') M.box.max.y = 0.702; }   // height of a table = its top, not that of the cup on it: things put down there touch it
  return M.box;
}

// ------------------------------------------------------------------ one draw command per shape
// Browsers split a multi-draw into one command per object, and five thousand props cost more there than all their triangles. The objects of one shape are
// drawn as one instanced command instead: the index texture of the BatchedMesh begins with one entry per command (top bit set, then where its objects
// start), the objects follow. The patched chunk reads this and three's own layout; without WEBGL_multi_draw everything stays as three.js does it.
const PICK = 'return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );', TOP = 0x80000000, PATCHED = THREE.ShaderChunk.batching_pars_vertex.includes(PICK);
if (PATCHED) THREE.ShaderChunk.batching_pars_vertex = THREE.ShaderChunk.batching_pars_vertex.replace(PICK, `uint v = texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r;
		if ( v >= 2147483648u ) { int k = int( v - 2147483648u ) + gl_InstanceID; v = texelFetch( batchingIdTexture, ivec2( k % size, k / size ), 0 ).r; }
		return float( v );`);
const _hook = new WeakMap(), _fr = new THREE.Frustum();
function canGroup(renderer) {
  const gl = renderer.getContext(); let ok = _hook.get(gl); if (ok != null) return ok && PropBatch.grouped;
  const e = gl.getExtension('WEBGL_multi_draw'); ok = false;
  if (PATCHED && e?.multiDrawElementsInstancedWEBGL) {   // three.js calls the plain form; lists of ours carry their instance counts
    const plain = e.multiDrawElementsWEBGL;
    e.multiDrawElementsWEBGL = function (mode, counts, co, type, starts, so, n) {
      const I = counts.inst; if (!I) return plain.call(e, mode, counts, co, type, starts, so, n);
      let extra = 0; for (let i = 0; i < n; i++) extra += counts[i] * (I[i] - 1); renderer.info.render.triangles += extra / 3;
      return e.multiDrawElementsInstancedWEBGL(mode, counts, co, type, starts, so, I, 0, n);
    };
    ok = e.multiDrawElementsWEBGL !== plain;
  }
  _hook.set(gl, ok); return ok && PropBatch.grouped;
}

// ------------------------------------------------------------------ batching

/** All models of one world. add() while the map is built, then build() once; update() keeps the detail levels current. */
export class PropBatch {
  constructor(quality) { this.on = propsWanted(quality); this.items = []; this.meshes = []; this.live = null; this.cur = 0; this.near = quality?.lod ?? 1; }
  has(model) { return this.on && where.has(model); }

  /** o: { tint, dye (tint the whole thing, mask or not), snow 0…1, s (scale or [x,y,z]), rx, rz, pre (shift before turning), part, far (m) } → item (its .id is valid after build()) */
  add(model, x, y, z, yaw = 0, o = {}) {
    const parts = o.part ? [o.part] : null, P = propParts(model); if (!P) return null;
    const s = o.s == null ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s];
    let first = null;
    for (const [name, q] of P) {
      if (parts && !parts.includes(name)) continue;
      const m = new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, yaw, o.rz || 0, 'YXZ')), _s.set(...s));
      if (o.pre) m.multiply(_m.makeTranslation(...o.pre));
      if (q.pivot.lengthSq() > 0 && !o.part) m.multiply(_m.makeTranslation(q.pivot.x, q.pivot.y, q.pivot.z));
      const it = { model, part: name, pack: where.get(model), q, m, tint: o.tint, dye: o.dye, snow: RIDGED.test(model) ? -1 : o.snow || 0, far: o.far || 0, id: -1, mesh: null, lod12: LODS.find((l) => l[0].test(model)) };
      this.items.push(it); first ||= it;
    }
    return first;
  }

  /** Create the meshes under `parent`. extra = spare instances for later (loot extras). */
  build(parent, extra = 0) {
    const by = new Map();
    for (const it of this.items) { if (!by.has(it.pack)) by.set(it.pack, []); by.get(it.pack).push(it); }
    for (const [pack, list] of by) {
      const P = packs.get(pack), geos = new Set();
      const src = extra ? [...P.models.values()].flatMap((m) => [...m.parts.values()]) : list.map((i) => i.q);
      for (const q of src) for (const g of q.lods) geos.add(g);
      let nv = 0, ni = 0; for (const g of geos) { nv += g.attributes.position.count; ni += g.index.count; }
      const b = new THREE.BatchedMesh(list.length + extra + geos.size, nv, ni, P.mat);   // + geos.size: the entries of _list
      b.sortObjects = false; b.castShadow = b.receiveShadow = true; b.name = 'props-' + pack;
      const ids = new Map(), geo = new Map(), bytes = nv > 65535 ? 4 : 2; for (const g of geos) { const id = b.addGeometry(g), R = b.getGeometryRangeAt(id); ids.set(g, id); geo.set(g, { start: R.start * bytes, count: R.count, n: 0, base: 0, at: -1 }); }
      const M = { b, ids, geo, items: [], pack, rev: 0, lists: [0, 1].map(() => this._newList(b)), tmp: [], order: [] };
      b.userData.props = M; this.meshes.push(M);
      const P0 = THREE.BatchedMesh.prototype, own = [b._indirectTexture, b._multiDrawStarts, b._multiDrawCounts]; M.own = own[0];
      const plain = (fn, a) => { [b._indirectTexture, b._multiDrawStarts, b._multiDrawCounts] = own; fn.apply(b, a); };
      b.onBeforeRender = (...a) => { if (canGroup(a[0])) this._list(M, a[2], 0); else plain(P0.onBeforeRender, a); };
      b.onBeforeShadow = (...a) => { this._shade(); if (canGroup(a[0])) this._list(M, a[3], 1); else plain(P0.onBeforeShadow, a); };
      for (const it of list) this._put(M, it);
      parent.add(b);
    }
    this.items = [];
    return this;
  }

  _put(M, it) {
    const g0 = it.q.lods[0], id = M.b.addInstance(M.ids.get(g0)); it.id = id; it.mesh = M.b; it.lod = 0; it.vis = true; it.geo = M.geo.get(g0); it.dark = false; M.rev++;
    M.b.setMatrixAt(id, it.m);
    if (Array.isArray(it.tint)) _c.setRGB(...it.tint); else if (it.tint != null) _c.set(it.tint); else _c.setRGB(1, 1, 1);
    M.b.setColorAt(id, _v4.set(_c.r, _c.g, _c.b, it.snow + (it.dye ? 2 : 0)));
    const bs = g0.boundingSphere, sc = it.m.getMaxScaleOnAxis(); _p.copy(bs.center).applyMatrix4(it.m);
    it.x = _p.x; it.y = _p.y; it.z = _p.z; it.r = bs.radius * sc; it.cull = it.far || Math.max(55, it.r * 170);
    if (!it.far && it.r < 1.6 && this.w?.rooms?.some((r) => !r.tent && it.x > r.x0 && it.x < r.x1 && it.z > r.z0 && it.z < r.z1 && it.y > r.y0 - 0.3 && it.y < r.y0 + r.h + 0.5)) it.cull = Math.min(it.cull, Math.max(38, it.r * 80));   // indoors: walls hide it from afar
    const ld = it.lod12; it.l1 = ld ? ld[1] : Math.max(9, Math.min(45, it.r * 13)); it.l2 = ld ? ld[2] : Math.max(26, Math.min(130, it.r * 42));
    M.items.push(it);
  }
  /** One part at a world matrix (loot containers: their lids and doors move). Before build() it is queued, afterwards it takes a spare instance. */
  put(model, part, matrix, o = {}) {
    const q = propParts(model)?.get(part); if (!q || !this.on) return null;
    const it = { pack: where.get(model), q, m: matrix.clone(), tint: o.tint, dye: o.dye, snow: RIDGED.test(model) ? -1 : o.snow || 0, far: o.far || 0, id: -1, mesh: null };
    const M = this.meshes.find((m) => m.pack === it.pack);
    if (!M) { this.items.push(it); return it; }
    try { this._put(M, it); } catch (e) { return null; }   // out of spare instances
    return it;
  }
  remove(it) { if (!it?.mesh) return; const M = it.mesh.userData.props, i = M.items.indexOf(it); if (i >= 0) M.items.splice(i, 1); it.mesh.deleteInstance(it.id); it.mesh = null; M.rev++; }
  move(it, matrix) { if (!it?.mesh) return; it.m.copy(matrix); it.mesh.setMatrixAt(it.id, matrix); _p.copy(it.q.lods[0].boundingSphere.center).applyMatrix4(matrix); it.x = _p.x; it.y = _p.y; it.z = _p.z; it.dark = false; it.mesh.userData.props.rev++; }
  /** Swap the geometry of an instance (e.g. the searched jacket). */
  swap(it, q) { if (!it?.mesh || it.q === q) return; it.q = q; const M = it.mesh.userData.props, g = q.lods[Math.min(it.lod, q.lods.length - 1)]; it.mesh.setGeometryIdAt(it.id, M.ids.get(g)); it.geo = M.geo.get(g); M.rev++; }

  /** Furniture and goods that no sunbeam reaches — a roof or a wall is in the way of all eight corners — cannot throw a shadow anybody sees: whatever they would shade lies in the shade of the building already. Half of the triangles of the shadow pass inside a warehouse. Worked out once per direction of the sun. */
  _shade() {
    const w = this.w, d = w?.sunDir; if (!d || !w.phys || !w.rooms) return;
    const key = d.x * 7 + d.y * 3 + d.z; if (key === this.sunKey) return; this.sunKey = key;
    const ix = 1 / (d.x || 1e-9), iy = 1 / (d.y || 1e-9), iz = 1 / (d.z || 1e-9);
    const solid = w.phys.boxes.filter((b) => { if (b.noBullet || b.mat === 'glass') return false; const p = b.x1 - b.x0, q = b.z1 - b.z0, h = b.y1 - b.y0, t = Math.min(p, q), l = Math.max(p, q); return (t <= 0.36 && h >= 0.6 && l >= 1.2) || (h <= 0.6 && t >= 2 && l >= 5); });   // walls · roofs and storeys
    const hit = (b, x, y, z) => {   // from outside the box, towards the sun
      let a = (b.x0 - x) * ix, c = (b.x1 - x) * ix, n = Math.min(a, c), f = Math.max(a, c);
      a = (b.y0 - y) * iy; c = (b.y1 - y) * iy; n = Math.max(n, Math.min(a, c)); f = Math.min(f, Math.max(a, c));
      a = (b.z0 - z) * iz; c = (b.z1 - z) * iz; n = Math.max(n, Math.min(a, c)); f = Math.min(f, Math.max(a, c));
      return n > 0 && f > n;
    };
    let last = null; const dark = (x, y, z) => { if (last && hit(last, x, y, z)) return true; for (const b of solid) if (hit(b, x, y, z)) { last = b; return true; } return false; };
    const shaded = (it) => {
      if (!it.model || !w.rooms.some((r) => !r.tent && it.x > r.x0 && it.x < r.x1 && it.z > r.z0 && it.z < r.z1 && it.y > r.y0 - 0.3 && it.y < r.y0 + r.h)) return false;
      const B = it.q.lods[0].boundingBox; for (let i = 0; i < 8; i++) { _p.set(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z).applyMatrix4(it.m); if (!dark(_p.x, _p.y, _p.z)) return false; }
      return true;
    };
    for (const M of this.meshes) { for (const it of M.items) it.dark = shaded(it); M.rev++; }
  }

  _newList(b) { const t = b._indirectTexture, n = t.image.data.length, x = new THREE.DataTexture(new Uint32Array(n), t.image.width, t.image.height, t.format, t.type), counts = new Int32Array(n); counts.inst = new Int32Array(n); x.needsUpdate = true; return { tex: x, starts: new Int32Array(n), counts, n: 0, rev: -1, cam: null, key: new Float64Array(16) }; }
  /** What a camera (shadow = 1: the sun) sees of one pack, shape by shape. Built once per camera and frame: the pass for the ambient occlusion looks through the same camera again. */
  _list(M, cam, shadow) {
    const b = M.b, L = M.lists[shadow], K = L.key, e = _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(b.matrixWorld).elements;
    let same = L.rev === M.rev && L.cam === cam; for (let i = 0; i < 16 && same; i++) same = K[i] === e[i];
    if (!same) {
      K.set(e); L.rev = M.rev; L.cam = cam; const P = _fr.setFromProjectionMatrix(_m, cam.coordinateSystem, cam.reversedDepth).planes, T = M.tmp, O = M.order, D = L.tex.image.data, at = (this.stamp = (this.stamp || 0) + 1); let n = 0, g = 0, dirty = false;
      for (const it of M.items) {
        if (!it.vis || (shadow && (it.dark || (it.lod && it.r < (it.lod > 1 ? 0.9 : 0.4))))) continue;      // small things further off: nobody misses their shadow
        let i = 0; for (; i < 6; i++) { const p = P[i], q = p.normal; if (q.x * it.x + q.y * it.y + q.z * it.z + p.constant < -it.r) break; } if (i < 6) continue;
        const G = shadow && it.lod + 1 < it.q.lods.length ? M.geo.get(it.q.lods[it.lod + 1]) || it.geo : it.geo; if (shadow) it.sg = G; if (G.at !== at) { G.at = at; G.n = 0; O[g++] = G; } G.n++; T[n++] = it;
      }
      for (let i = 0, k = g; i < g; i++) { const G = O[i], v = TOP + k; L.starts[i] = G.start; L.counts[i] = G.count; L.counts.inst[i] = G.n; G.base = k; k += G.n; G.n = 0; if (D[i] !== v) { D[i] = v; dirty = true; } }
      for (let i = 0; i < n; i++) { const it = T[i], G = shadow ? it.sg : it.geo, k = G.base + G.n++; if (D[k] !== it.id) { D[k] = it.id; dirty = true; } }
      L.n = g; if (dirty) L.tex.needsUpdate = true;
    }
    b._indirectTexture = L.tex; b._multiDrawStarts = L.starts; b._multiDrawCounts = L.counts; b._multiDrawCount = L.n;
  }

  /** Levels of detail: a slice of the objects every frame. */
  update(cam, k = 1) {
    this.each?.(cam);
    const far = k * (0.5 + 0.5 * this.near); k *= this.near;      // 画質「中」 (main.js QUALITY): the coarser levels take over sooner
    for (const M of this.meshes) {
      const L = M.items, n = L.length; if (!n) continue;
      M.i ??= 0;
      for (let c = Math.min(n, Math.max(40, n >> 3)); c > 0; c--) {
        const it = L[M.i = (M.i + 1) % n], d = Math.hypot(it.x - cam.x, it.y - cam.y, it.z - cam.z) / k, h = it.lod;
        const vis = d * k < it.cull * far * (it.vis ? 1.05 : 1);
        if (vis !== it.vis) { it.vis = vis; M.b.setVisibleAt(it.id, vis); M.rev++; }
        if (!vis) continue;
        let l = d > it.l2 * (h >= 2 ? 0.92 : 1) ? 2 : d > it.l1 * (h >= 1 ? 0.92 : 1) ? 1 : 0; l = Math.min(l, it.q.lods.length - 1);
        if (l !== h) { it.lod = l; const g = it.q.lods[l]; M.b.setGeometryIdAt(it.id, M.ids.get(g)); it.geo = M.geo.get(g); M.rev++; }
      }
    }
  }
  /** Everything at once (raid start, teleport). */
  settle(cam, k = 1) { for (let i = 0; i < 9; i++) this.update(cam, k); }
  dispose() { for (const M of this.meshes) { M.b.parent?.remove(M.b); for (const L of M.lists) L.tex.dispose(); M.own.dispose(); M.b.dispose(); } this.meshes = []; }
}
PropBatch.grouped = !/[?&]nogroup\b/.test(globalThis.location?.search || '');   // ?nogroup: one command per object, for comparison
