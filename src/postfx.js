// ============================================================
// GREYZONE — lighting & post-processing (光と影 / 色味 / 被写界深度).
//
// Owns:
//   - the in-raid EffectComposer chain (buildComposer) :
//       world RenderPass → [thermal (thermal.js, lazy @1)] → GTAO (world only) → battle effects (fx/puffs.js) → world DOF
//       → viewmodel RenderPass → bloom → OutputPass → grade → [NVG (weather.js)] → FXAA | SMAA
//     AO and DOF only ever see the world: the viewmodel is drawn after them with a cleared depth.
//   - graphics presets + per-option overrides (settings.js prefs gfxAO / gfxShadow / gfxDOF / gfxGrain)
//   - the sun shadow fit (tight ortho box around the player, texel-snapped, per-quality size/bias)
//   - the outdoor HDRI environment (public/hdri, CC0 Poly Haven) with RoomEnvironment fallback
//   - dofRender(): shallow depth of field for the menu 3D views (gunsmith, hideout room)
//
// Hooks (small) in shared files:
//   main.js     setupPost() → buildComposer(game); game.gfx = new Gfx(game); gfx.update(dt) before composer.render
//   weather.js  env intensity per map / indoors; NVG pass inserted before the AA pass
//   gunsmith.js / hideout3d.js   renderer.render(...) → dofRender(...) (falls back to a plain render)
// ============================================================
import { touchMode } from './touch-mode.js';
import * as THREE from 'three';
import { GunPass } from './gun-look.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { prefs } from './settings.js';
import { FXPass } from './fx/puffs.js';

// ------------------------------------------------------------------ presets
// ao: 0 off / 1 half-res (8 samples) / 2 full-res (16 samples)
// shadow: off | low | medium | high ; aa: fxaa | smaa
export const GFX_PRESETS = {
  low: { ao: 0, shadow: 'low', dof: false, grain: true, aa: 'fxaa' },
  medium: { ao: 1, shadow: 'medium', dof: true, grain: true, aa: 'fxaa' },
  high: { ao: 2, shadow: 'high', dof: true, grain: true, aa: 'smaa' },
};
// Wide soft shadows (overcast): the samples follow the plane of the receiver, or the ground would shade itself.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/, (m) => `vec3 sdx = dFdx( shadowCoord.xyz ), sdy = dFdy( shadowCoord.xyz ); float sdet = sdx.x * sdy.y - sdx.y * sdy.x;
				vec2 sgr = abs( sdet ) > 1e-12 ? vec2( sdy.y * sdx.z - sdx.y * sdy.z, sdx.x * sdy.z - sdy.x * sdx.z ) / sdet : vec2( 0.0 ); sgr = clamp( sgr, vec2( - 1.2 ), vec2( 1.2 ) );
				${m.replace(/vogelDiskSample\( (\d), 5, phi \) \* radius, shadowCoord\.z/g, 'vogelDiskSample( $1, 5, phi ) * radius, shadowCoord.z + min( 0.0, dot( sgr, vogelDiskSample( $1, 5, phi ) * radius ) )')}`);
// extent = half size of the ortho shadow box (m); radius = PCF softness (texels)
export const SHADOW_Q = {
  off: null,
  low: { size: 1024, extent: 46, radius: 1.5, ahead: 0.3 },
  medium: { size: 2048, extent: 40, radius: 2.5, ahead: 0.38 },
  high: { size: 4096, extent: 36, radius: 3.5, ahead: 0.42 },
};
export const GFX_LABEL = { off: 'オフ', low: '低', medium: '中', high: '高', on: 'オン', auto: '自動' };

/** The effective graphics config: quality preset + individual overrides from settings.js prefs. */
export function gfxConfig(quality) {
  const p = { ...(GFX_PRESETS[quality] || GFX_PRESETS.medium) };
  const ao = prefs.gfxAO, sh = prefs.gfxShadow, dof = prefs.gfxDOF, gr = prefs.gfxGrain;
  if (touchMode) {   // タッチ端末: 「自動」は軽め (AO なし・影は低・被写界深度なし・グレインなし) — 個別に選べば上書きできる
    if (ao === 'auto') p.ao = 0;
    if (sh === 'auto') p.shadow = 'low';
    if (dof === 'auto') p.dof = false;
    if (gr === 'auto') p.grain = false;
  }
  if (ao === 'off') p.ao = 0; else if (ao === 'on') p.ao = quality === 'high' ? 2 : 1;
  if (sh in SHADOW_Q) p.shadow = sh;
  if (dof === 'on' || dof === 'off') p.dof = dof === 'on';
  if (gr === 'on' || gr === 'off') p.grain = gr === 'on';
  return p;
}

// ------------------------------------------------------------------ grade
// Filmic finishing on the tone-mapped image (after OutputPass). The HUD is DOM, so it is never graded.
// uHurt / uDark / uDesat are driven by other systems (hud, throwables, med-fx, range-ui) — keep the names.
export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uHurt: { value: 0 }, uDark: { value: 0 }, uGrain: { value: 0.035 }, uDesat: { value: 0 },
    uAspect: { value: 16 / 9 }, uVig: { value: 0.38 }, uCA: { value: 1 }, uSplit: { value: 1 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uHurt, uDark, uGrain, uDesat, uAspect, uVig, uCA, uSplit; varying vec2 vUv;
    float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main(){
      vec2 c = vUv - 0.5;
      vec2 q = c * vec2(uAspect, 1.0);
      float d = length(q) / length(vec2(uAspect, 1.0) * 0.5);     // 0 centre .. 1 corner
      // chromatic aberration: only towards the edges (and stronger when hurt)
      float ca = (0.0022 * uCA * smoothstep(0.35, 1.0, d) + 0.004 * uHurt * d) ;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv - c * ca).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv + c * ca).b;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // slightly desaturated, film-like
      col = mix(vec3(l), col, 0.84 - uDesat * 0.7);
      // split toning: cool shadows, warm highlights
      float sh = 1.0 - smoothstep(0.0, 0.45, l), hi = smoothstep(0.5, 1.0, l);
      col += uSplit * (sh * vec3(-0.012, 0.0, 0.022) + hi * vec3(0.03, 0.012, -0.02));
      // gentle S-curve with a soft toe (blacks stay a touch lifted, like print film)
      col = clamp(col, 0.0, 1.0);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.28);
      col = col * 0.975 + 0.012;
      // mild optical vignette
      col *= mix(1.0, smoothstep(1.25, 0.35, d), uVig);
      col = mix(col, vec3(0.35, 0.0, 0.0) + col * 0.3, uHurt * smoothstep(0.2, 0.75, length(c)));
      // fine, luminance-weighted film grain (strongest in the mid-tones)
      float g = h12(vUv * vec2(1931.0, 1087.0) + fract(uTime * 7.31) * 97.0) + h12(vUv * vec2(917.0, 1501.0) - fract(uTime * 3.17) * 53.0) - 1.0;
      float lm = dot(col, vec3(0.333));
      col += g * uGrain * (0.45 + 1.6 * lm * (1.0 - lm));
      col *= 1.0 - uDark;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

// ------------------------------------------------------------------ passes
/** Main world render pass that remembers which target (and depth texture) it drew into. */
class WorldRenderPass extends RenderPass {
  render(renderer, writeBuffer, readBuffer, dt, mask) {
    this.target = this.renderToScreen ? null : readBuffer;
    super.render(renderer, writeBuffer, readBuffer, dt, mask);
  }
}

/** Viewmodel pass: binds its target first, then clears depth (RenderPass clears whatever was bound before). */
class ViewRenderPass extends RenderPass {
  render(renderer, writeBuffer, readBuffer) {
    const ac = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = ac;
  }
}

const AOBlendShader = {
  uniforms: { tDiffuse: { value: null }, intensity: { value: 1 }, tDepth: { value: null }, cameraNear: { value: 0.05 }, cameraFar: { value: 1200 }, uFade: { value: new THREE.Vector2(24, 70) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    #include <packing>
    uniform float intensity, cameraNear, cameraFar; uniform sampler2D tDiffuse; uniform highp sampler2D tDepth; uniform vec2 uFade; varying vec2 vUv;
    void main(){
      float ao = texture2D(tDiffuse, vUv).r;
      float z = -perspectiveDepthToViewZ(texture2D(tDepth, vUv).r, cameraNear, cameraFar);
      float k = intensity * (1.0 - smoothstep(uFade.x, uFade.y, z));   // fade out where fog takes over
      ao = mix(1.0, ao, k);
      gl_FragColor = vec4(vec3(ao), 1.0);
    }`,
};

/** GTAO on the world depth only (normals reconstructed from depth, no extra scene render). */
class WorldAOPass extends GTAOPass {
  constructor(scene, camera, w, h, worldPass, depthTexture) {
    super(scene, camera, w, h, { depthTexture });
    this.worldPass = worldPass;
    this.res = 1;
    this.fullW = w; this.fullH = h;
    const m = this.blendMaterial;
    this.blendMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(AOBlendShader.uniforms), vertexShader: AOBlendShader.vertexShader, fragmentShader: AOBlendShader.fragmentShader,
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending,
      blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendEquation: THREE.AddEquation,
      blendSrcAlpha: THREE.DstAlphaFactor, blendDstAlpha: THREE.ZeroFactor, blendEquationAlpha: THREE.AddEquation,
    });
    m.dispose();
    this.copyQuad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv); }',
    }));
  }
  setResolution(res) { if (res !== this.res) { this.res = res; this.setSize(this.fullW, this.fullH); } }
  setSize(w, h) {
    this.fullW = w; this.fullH = h;
    super.setSize(Math.max(1, Math.round(w * this.res)), Math.max(1, Math.round(h * this.res)));
  }
  useDepth(dt) {
    if (this.depthTexture === dt) return;
    this.depthTexture = dt;
    this.gtaoMaterial.uniforms.tDepth.value = dt;
    this.pdMaterial.uniforms.tDepth.value = dt;
    this.depthRenderMaterial.uniforms.tDepth.value = dt;
  }
  render(renderer, writeBuffer, readBuffer, dt, mask) {
    const tgt = this.worldPass.target;
    // no world depth, or writing into the target that owns it (feedback loop) → pass through
    if (!tgt || !tgt.depthTexture || writeBuffer === tgt) {
      this.copyQuad.material.uniforms.tDiffuse.value = readBuffer.texture;
      renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
      this.copyQuad.render(renderer);
      return;
    }
    this.useDepth(tgt.depthTexture);
    const u = this.blendMaterial.uniforms;
    u.tDepth.value = tgt.depthTexture; u.cameraNear.value = this.camera.near; u.cameraFar.value = this.camera.far;
    super.render(renderer, writeBuffer, readBuffer, dt, mask);
  }
}

// Depth-of-field gather (golden-angle disc). Far field blurs behind uFocus over uRange metres,
// near field by uNearK, plus an optional screen-periphery term (ADS).
const DOF_FS = `
  #include <packing>
  uniform sampler2D tColor; uniform highp sampler2D tDepth; uniform vec2 uPx;
  uniform float uNear, uFar, uFocus, uRange, uNearK, uMaxBlur, uPeriph, uAspect, uOrtho;
  varying vec2 vUv;
  float cocAt(vec2 uv){
    float dz = texture2D(tDepth, uv).r;
    float c = 0.0;
    if (dz < 1.0) {
      float z = -perspectiveDepthToViewZ(dz, uNear, uFar);
      float dd = z - uFocus;
      c = dd > 0.0 ? dd / uRange : -dd / uRange * uNearK;
    } else c = uFocus < 1e4 ? 1.0 : 0.0;   // sky / empty background
    vec2 q = (uv - 0.5) * vec2(uAspect, 1.0);
    c = max(c, smoothstep(0.5, 1.0, length(q)) * uPeriph);
    return clamp(c, 0.0, 1.0);
  }
  void main(){
    vec4 base = texture2D(tColor, vUv);
    float c0 = cocAt(vUv);
    float r = c0 * uMaxBlur;
    if (r < 0.35) { gl_FragColor = base; DOF_OUT return; }
    vec4 acc = base; float wsum = 1.0;
    for (int i = 0; i < 28; i++) {
      float fi = float(i) + 0.5;
      float rr = sqrt(fi / 28.0);
      float a = fi * 2.39996323;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * rr * r * uPx;
      float cs = cocAt(uv);
      // sharp (in-focus) samples must not bleed into the blurred background
      float w = clamp((cs * uMaxBlur - rr * r * 0.6 + 0.5), 0.0, 1.0);
      acc += texture2D(tColor, uv) * w; wsum += w;
    }
    gl_FragColor = acc / wsum;
    DOF_OUT
  }`;
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
function dofMaterial(toScreen) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: null }, tDepth: { value: null }, uPx: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
      uNear: { value: 0.05 }, uFar: { value: 1200 }, uFocus: { value: 1e5 }, uRange: { value: 5 }, uNearK: { value: 0 },
      uMaxBlur: { value: 0 }, uPeriph: { value: 0 }, uAspect: { value: 16 / 9 }, uOrtho: { value: 0 },
    },
    vertexShader: VS,
    // menus render straight to the canvas: tone-map + sRGB here, like a direct renderer.render would
    fragmentShader: DOF_FS.replace(/DOF_OUT/g, toScreen ? '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n' : ''),
    depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: !!toScreen,
  });
}

/** World-only DOF (ADS periphery / inspect / killcam). Renders into its own target, copies back (no swap). */
class WorldDOFPass extends Pass {
  constructor(worldPass) {
    super();
    this.worldPass = worldPass;
    this.needsSwap = false;
    this.enabled = false;
    this.mat = dofMaterial(false);
    this.quad = new FullScreenQuad(this.mat);
    this.copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null } }, vertexShader: VS, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv); }' }));
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.cam = null;
    this.params = { focus: 1e5, range: 5, nearK: 0, blur: 0, periph: 0 };
  }
  setSize(w, h) { this.rt.setSize(w, h); }
  render(renderer, writeBuffer, readBuffer) {
    const tgt = this.worldPass.target;
    if (!tgt || !tgt.depthTexture || !this.cam) return;
    const u = this.mat.uniforms, P = this.params, cam = this.cam;
    u.tColor.value = readBuffer.texture; u.tDepth.value = tgt.depthTexture;
    u.uPx.value.set(1 / readBuffer.width, 1 / readBuffer.height);
    u.uNear.value = cam.near; u.uFar.value = cam.far; u.uAspect.value = readBuffer.width / Math.max(1, readBuffer.height);
    u.uFocus.value = P.focus; u.uRange.value = Math.max(0.05, P.range); u.uNearK.value = P.nearK;
    u.uMaxBlur.value = P.blur * readBuffer.height / 720; u.uPeriph.value = P.periph;
    renderer.setRenderTarget(this.rt); this.quad.render(renderer);
    this.copy.material.uniforms.tDiffuse.value = this.rt.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer); this.copy.render(renderer);
  }
}

// ------------------------------------------------------------------ composer
/**
 * Build the in-raid composer. Sets game.composer / bloom / grade / viewPass (names other modules use)
 * plus game.post = { world, ao, dof, view, bloom, output, grade, fxaa, smaa }.
 */
export function buildComposer(game) {
  const r = game.renderer;
  const comp = new EffectComposer(r);
  // both ping-pong targets carry a depth texture so the world depth can be sampled by AO / DOF
  for (const rt of [comp.renderTarget1, comp.renderTarget2]) {
    const dt = new THREE.DepthTexture(rt.width, rt.height);
    dt.type = THREE.UnsignedIntType;
    rt.depthTexture = dt;
  }
  const world = new WorldRenderPass(game.scene, game.camera);
  comp.addPass(world);
  const sz = r.getDrawingBufferSize(new THREE.Vector2());
  const ao = new WorldAOPass(game.scene, game.camera, sz.x, sz.y, world, comp.renderTarget2.depthTexture);
  ao.output = GTAOPass.OUTPUT.Default;
  ao.blendIntensity = 0.72;
  ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.0, distanceFallOff: 1.0, samples: 16 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  ao.enabled = false;
  comp.addPass(ao);
  const fx = new FXPass(game, world);   // smoke, fire, sparks, marks (src/fx/puffs.js)
  comp.addPass(fx);
  const dof = new WorldDOFPass(world);
  dof.cam = game.camera;
  comp.addPass(dof);
  const vp = new GunPass(game.viewScene, game.viewCam, () => (smaa.enabled ? 4 : 0), () => (dof.enabled ? dof.params.periph : 0), () => (game.weather?.cur?.rain ? 1 - game.weather.indoorK : 0), () => game.player?.adsK || 0, () => game.vm?.frame);      // 「高」 draws the hands and guns with 4 samples per pixel
  vp.clear = false; vp.clearDepth = true;
  comp.addPass(vp);
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.35, 0.4, 1.0);
  const hp = bloom.materialHighPassFilter;
  hp.fragmentShader = hp.fragmentShader.replace(
    'gl_FragColor = mix( outputColor, texel, alpha );',
    'vec4 cl = mix( outputColor, texel, alpha ); float m = max(max(cl.r, cl.g), cl.b); if (isnan(cl.r + cl.g + cl.b + cl.a) || isinf(m)) cl = vec4(0.0); gl_FragColor = vec4(cl.rgb * min(1.0, 5.0 / max(m, 1e-4)), cl.a);');
  hp.needsUpdate = true;
  bloom.enabled = !!game.quality?.bloom;
  comp.addPass(bloom);
  const output = new OutputPass();
  comp.addPass(output);
  const grade = new ShaderPass(GradeShader);
  comp.addPass(grade);
  const fxaa = new FXAAPass();
  comp.addPass(fxaa);
  const smaa = new SMAAPass();
  smaa.enabled = false;
  comp.addPass(smaa);
  game.composer = comp;
  game.bloom = bloom;
  game.grade = grade;
  game.viewPass = vp;
  game.post = { world, ao, fx, dof, view: vp, bloom, output, grade, fxaa, smaa };
  return comp;
}

// ------------------------------------------------------------------ environment (HDRI)
const HDRI_URL = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'hdri/abandoned_slipway_1k.hdr';   // CC0, Poly Haven "Abandoned Slipway" (overcast, desolate)
const HDRI_MEAN = 0.6;   // normalised mean radiance: sky ≈ 1.2, ground ≈ 0.2 (RoomEnvironment averages ≈ 0.93 but is uniform)

/** Load the outdoor HDRI → PMREM, swap it in for scene/viewScene. Keeps the RoomEnvironment map as fallback. */
export function loadHDRI(game) {
  const r = game.renderer;
  return new HDRLoader().setDataType(THREE.FloatType).loadAsync(HDRI_URL).then((tex) => {
    const { width: w, height: h, data: d } = tex.image;
    let s = 0, sw = 0;
    for (let y = 0; y < h; y++) {
      const c = Math.cos((0.5 - (y + 0.5) / h) * Math.PI);
      for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; s += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) * c; sw += c; }
    }
    // azimuth of its bright side (src/weather.js turns it towards the sun of the map)
    { let ax = 0, az = 0; for (let y = 0; y < h / 2; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, l = (d[i] + d[i + 1] + d[i + 2]) ** 2, a = ((x + 0.5) / w - 0.5) * 2 * Math.PI; ax += Math.cos(a) * l; az += Math.sin(a) * l; } game.envAz = Math.atan2(ax, az); }
    const k = HDRI_MEAN / Math.max(1e-4, s / sw);
    for (let i = 0; i < d.length; i += 4) { d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(r);
    const env = pm.fromEquirectangular(tex).texture;
    pm.dispose(); tex.dispose();
    game.envFallback = game.scene.environment;
    game.envHDRI = env;
    if (game.scene.environment === game.envFallback) game.scene.environment = env;
    if (game.viewScene && game.viewScene.environment === game.envFallback) game.viewScene.environment = env;
    game.scene.environmentRotation?.set(0, 1.1, 0); game.weather?.turnEnv?.();
    return env;
  }).catch((e) => { console.warn('[postfx] HDRI unavailable, keeping RoomEnvironment', e?.message || e); return null; });
}

// ------------------------------------------------------------------ menu DOF (gunsmith / hideout room)
const menuState = new WeakMap();
/**
 * Render scene → canvas with a shallow depth of field. Returns false (caller should do a plain
 * renderer.render) when DOF is disabled in the graphics settings.
 * o: { focus (m), range (m), nearK (0..1), blur (px @720p), samples (MSAA) }
 */
export function dofRender(renderer, scene, cam, o = {}) {
  if (!menuDOFEnabled()) return false;
  let S = menuState.get(renderer);
  const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (!S) {
    const dt = new THREE.DepthTexture(sz.x, sz.y); dt.type = THREE.UnsignedIntType;
    const rt = new THREE.WebGLRenderTarget(sz.x, sz.y, { type: THREE.HalfFloatType, samples: o.samples ?? 0, depthTexture: dt });
    const mat = dofMaterial(true);
    S = { rt, mat, quad: new FullScreenQuad(mat) };
    menuState.set(renderer, S);
  }
  if (S.rt.width !== sz.x || S.rt.height !== sz.y) S.rt.setSize(sz.x, sz.y);
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(S.rt);
  renderer.clear();
  renderer.render(scene, cam);
  const u = S.mat.uniforms;
  u.tColor.value = S.rt.texture; u.tDepth.value = S.rt.depthTexture;
  u.uPx.value.set(1 / sz.x, 1 / sz.y);
  u.uNear.value = cam.near; u.uFar.value = cam.far; u.uAspect.value = sz.x / Math.max(1, sz.y);
  u.uFocus.value = o.focus ?? 3; u.uRange.value = Math.max(0.02, o.range ?? 2); u.uNearK.value = o.nearK ?? 0.4;
  u.uMaxBlur.value = (o.blur ?? 4) * sz.y / 720; u.uPeriph.value = 0;
  renderer.setRenderTarget(null);
  S.quad.render(renderer);
  renderer.setRenderTarget(prev);
  return true;
}
let menuDofOn = true;
const menuDOFEnabled = () => menuDofOn;

// ------------------------------------------------------------------ Gfx controller
const _v = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Vector3();

export class Gfx {
  constructor(game) {
    this.game = game;
    this.cfg = null;
    this.sunRef = null; this.sunKey = '';
    this.dofK = 0;
    this.focusZ = 20;
    game.gfx = this;
    this.apply();
    loadHDRI(game).then(() => game.warmGuns?.());
  }

  /** Re-read preset + overrides and reconfigure passes, shadows and grade. Safe to call any time. */
  apply() {
    const g = this.game, P = g.post;
    const cfg = this.cfg = gfxConfig(g.settings?.quality || 'medium');
    menuDofOn = cfg.dof;
    if (P) {
      P.ao.enabled = cfg.ao > 0;
      if (cfg.ao) {
        P.ao.setResolution(cfg.ao === 2 ? 1 : 0.5);
        P.ao.updateGtaoMaterial({ samples: cfg.ao === 2 ? 16 : 8 });
        P.ao.updatePdMaterial({ samples: cfg.ao === 2 ? 12 : 8 });
      }
      P.fxaa.enabled = cfg.aa !== 'smaa';
      P.smaa.enabled = cfg.aa === 'smaa';
      if (!cfg.dof) P.dof.enabled = false;
      P.fx.half = g.settings?.quality !== 'high'; if (g.effects) g.effects.low = g.settings?.quality === 'low' || !!touchMode;
      const u = P.grade.uniforms;
      u.uGrain.value = cfg.grain ? 0.03 : 0;
    }
    this.sunKey = '';   // force shadow re-config
    this.applyShadow(); g.warmGuns?.();
  }

  applyShadow() {
    const g = this.game, sun = g.world?.sun;
    if (!sun) return;
    const key = this.cfg.shadow;
    if (sun === this.sunRef && key === this.sunKey) return;
    this.sunRef = sun; this.sunKey = key;
    const Q = SHADOW_Q[key];
    g.vm?.lit?.quality(!Q || touchMode ? 0 : Q.size >= 4096 ? 2048 : Q.size >= 2048 ? 1024 : 0);   // hands and weapon: a small shadow map of their own
    if (!Q) { sun.castShadow = false; return; }
    sun.castShadow = true;
    const sh = sun.shadow;
    if (sh.mapSize.x !== Q.size) { sh.mapSize.set(Q.size, Q.size); sh.map?.dispose(); sh.map = null; }
    const e = Q.extent;
    Object.assign(sh.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 240 });
    sh.camera.updateProjectionMatrix();
    const texel = (2 * e) / Q.size;
    sh.radius = Q.radius; this.radius0 = Q.radius;
    sh.bias = -0.00012;              // ≈ 2.9 cm of the 240 m depth range
    sh.normalBias = texel * 1.6;     // world units: ~1.5 texels along the normal kills acne without peter-panning
    sh.needsUpdate = true;
    this.texel = texel; this.extent = e; this.ahead = Q.ahead;
  }

  /** Tight, texel-snapped sun shadow box centred a bit ahead of the camera. */
  fitSun() {
    const g = this.game, W = g.world, sun = W?.sun;
    if (!sun || !sun.castShadow || !this.texel) return;
    const cam = g.camera, dir = W.sunDir;
    cam.getWorldDirection(_v); _v.y = 0;
    if (_v.lengthSq() < 1e-6) _v.set(0, 0, -1);
    _v.normalize();
    _c.copy(cam.position).addScaledVector(_v, this.extent * this.ahead);
    // light basis exactly like Matrix4.lookAt(eye = target + dir, target, up)
    _x.crossVectors(_up, dir); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize();
    _y.crossVectors(dir, _x).normalize();
    const t = this.texel;
    const px = Math.round(_c.dot(_x) / t) * t, py = Math.round(_c.dot(_y) / t) * t, pz = _c.dot(dir);
    _c.copy(_x).multiplyScalar(px).addScaledVector(_y, py).addScaledVector(dir, pz);
    sun.target.position.copy(_c);
    sun.position.copy(_c).addScaledVector(dir, 110);
    sun.target.updateMatrixWorld();
  }

  /** Per frame (main.js loop, after world.update, before composer.render). */
  update(dt) {
    const g = this.game, P = g.post;
    if (!P) return;
    this.applyShadow();
    if (g.world?.sun && this.radius0) g.world.sun.shadow.radius = this.radius0 * ({ overcast: 3.6, rain: 4, fog: 4 }[g.weather?.opts?.weather] ?? 1);   // clouds blur the edges
    this.fitSun();
    P.grade.uniforms.uAspect.value = window.innerWidth / Math.max(1, window.innerHeight);
    // thermal sight active → no AO (thermal pass replaces the colour, AO would just smear it)
    const thermal = g.composer.passes.some((p) => p.enabled && p.hotMats);
    P.ao.enabled = this.cfg.ao > 0 && !thermal; if (g.effects) g.effects.hot = thermal;
    // ---- world DOF: only ADS periphery / inspect / killcam, never in hip-fire gameplay
    let want = 0;
    const D = P.dof.params;
    const pl = g.player;
    if (this.cfg.dof && (g.state === 'raid' || g.state === 'dying') && pl) {
      const K = g.killcam;
      if (g.state === 'dying' && K?.on && K.target?.pos) {
        const tp = K.target.pos;
        const f = g.camera.position.distanceTo(_v.set(tp.x, tp.y + 1.2, tp.z));
        this.focusZ += (f - this.focusZ) * Math.min(1, dt * 6);
        Object.assign(D, { focus: this.focusZ, range: Math.max(3, this.focusZ * 0.6), nearK: 0.5, blur: 4.5, periph: 0 });
        want = 1;
      } else if (pl.inspect && g.vm?.root?.visible) {
        Object.assign(D, { focus: 0.6, range: 7, nearK: 0, blur: 5, periph: 0 });
        want = 1;
      } else if ((pl.adsK || 0) > 0.05 && g.vm?.root?.visible && !pl.dead) {
        const lens = !!(g.hud?.el?.scope && g.hud.el.scope.style.display === 'block');   // looking through a scope overlay: the lens image must stay sharp
        Object.assign(D, { focus: 1e5, range: 5, nearK: 0, blur: lens ? 0 : 2, periph: lens ? 0 : 1 });
        want = lens ? 0 : pl.adsK;
      }
    }
    this.dofK += (want - this.dofK) * Math.min(1, dt * 8);
    if (want === 0 && this.dofK < 0.02) this.dofK = 0;
    P.dof.enabled = this.dofK > 0;
    D.blur *= this.dofK; D.periph *= Math.min(1, this.dofK);
  }

  /** Enabled composer passes (for the report / debug). */
  describe() {
    const names = new Map([['world', 'RenderPass(world)'], ['ao', 'GTAO'], ['dof', 'WorldDOF'], ['view', 'RenderPass(viewmodel)'], ['bloom', 'UnrealBloom'], ['output', 'OutputPass'], ['grade', 'Grade'], ['fxaa', 'FXAA'], ['smaa', 'SMAA']]);
    const P = this.game.post, rev = new Map(Object.entries(P).map(([k, v]) => [v, k]));
    return this.game.composer.passes.map((p) => {
      const k = rev.get(p);
      const n = k ? names.get(k) : p.hotMats ? 'Thermal' : p.material?.uniforms?.uGain && p.material.uniforms.uAspect ? 'NVG' : p.constructor.name;
      return `${n}${p.enabled ? '' : '(off)'}`;
    });
  }
}
