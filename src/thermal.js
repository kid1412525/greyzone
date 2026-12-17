// ============================================================
// GREYZONE — thermal optics (サーマルスコープ).
// A sight def with `thermal: true` renders a white-hot thermal image while the player
// looks through it (scoped, adsK > 0.85), day or night.
//
// How: one post pass inserted right after the main RenderPass (so the scene depth
// buffer is still bound). It re-renders only the "hot" meshes (bots: alive = hot,
// corpses cool down over ~90 s) on HOT_LAYER into the same target with a NoBlending
// basic material that writes alpha = 4 + heat (HalfFloat target), depth-tested against
// the scene. Then a full-screen shader maps cold world luminance to a dark grey-blue
// band and the alpha-tagged pixels to orange → white with a soft heat halo, noise,
// a slow refresh bar and a "NUC" flash when the image changes.
// Extra heat sources: push objects into game.thermalTargets = [{ root, heat }].
// ============================================================
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { def } from './items.js';
import { damp } from './utils.js';

export const HOT_LAYER = 7;

const ThermalShader = {
  uniforms: { tDiffuse: { value: null }, uOn: { value: 0 }, uTime: { value: 0 }, uGain: { value: 2.5 }, uNuc: { value: 0 }, uPx: { value: new THREE.Vector2(1 / 1280, 1 / 720) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uOn, uTime, uGain, uNuc; uniform vec2 uPx; varying vec2 vUv;
    float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    float hotAt(vec2 uv){ float a = texture2D(tDiffuse, uv).a; return a > 3.5 ? clamp(a - 4.0, 0.0, 1.0) : 0.0; }
    vec3 pal(float v){
      vec3 c = mix(vec3(0.012,0.018,0.03), vec3(0.16,0.19,0.24), smoothstep(0.0, 0.34, v));
      c = mix(c, vec3(0.85,0.30,0.05), smoothstep(0.42, 0.66, v));
      c = mix(c, vec3(1.0,0.78,0.32), smoothstep(0.66, 0.84, v));
      return mix(c, vec3(1.0,0.98,0.92), smoothstep(0.84, 1.0, v));
    }
    void main(){
      vec4 s = texture2D(tDiffuse, vUv);
      if (uOn <= 0.001) { gl_FragColor = vec4(s.rgb, min(s.a, 1.0)); return; }
      // cold world: soft, compressed luminance (sensor blur)
      vec2 px = uPx * 1.5;
      vec3 b = (texture2D(tDiffuse, vUv + px).rgb + texture2D(tDiffuse, vUv - px).rgb
              + texture2D(tDiffuse, vUv + vec2(px.x, -px.y)).rgb + texture2D(tDiffuse, vUv + vec2(-px.x, px.y)).rgb) * 0.25;
      float l = dot(mix(s.rgb, b, 0.6), vec3(0.30, 0.59, 0.11));
      float v = 0.05 + 0.27 * (1.0 - exp(-l * uGain));
      // heat: tagged pixels + halo from nearby hot pixels
      float h = s.a > 3.5 ? clamp(s.a - 4.0, 0.0, 1.0) : 0.0;
      float glow = 0.0, nb = 0.0;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854;
        vec2 d = vec2(cos(a), sin(a));
        nb += step(0.001, hotAt(vUv + d * uPx * 2.0));
        glow += hotAt(vUv + d * uPx * 6.0) + hotAt(vUv + d * uPx * 13.0) * 0.6;
      }
      if (h > 0.0) v = 0.58 + 0.42 * h - (1.0 - nb / 8.0) * 0.16;   // edges read a little cooler (orange rim)
      else v += glow * 0.045;
      // sensor noise + slow refresh bar
      v += (h1(vUv * vec2(733.0, 411.0) + fract(uTime * 9.1)) - 0.5) * 0.045;
      v += 0.025 * smoothstep(0.03, 0.0, abs(fract(vUv.y - uTime * 0.23) - 0.5));
      vec3 c = pal(clamp(v, 0.0, 1.0));
      c = mix(c, vec3(0.22, 0.24, 0.27), uNuc);   // non-uniformity correction flash
      gl_FragColor = vec4(mix(s.rgb, c, uOn), 1.0);
    }`,
};

class ThermalPass extends Pass {
  constructor(game) {
    super();
    this.game = game;
    this.needsSwap = true;
    this.enabled = false;
    this.mat = new THREE.ShaderMaterial({ ...ThermalShader, uniforms: THREE.UniformsUtils.clone(ThermalShader.uniforms), depthTest: false, depthWrite: false });
    this.quad = new FullScreenQuad(this.mat);
    this.hotMats = new Map();
    this.liveAt = 0;
  }
  hotMat(h) {
    const k = Math.round(h * 20);
    let m = this.hotMats.get(k);
    if (!m) { m = new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.NoBlending, opacity: 4 + k / 20, fog: false, toneMapped: false }); this.hotMats.set(k, m); }
    return m;
  }
  render(renderer, writeBuffer, readBuffer) {
    const g = this.game;
    const live = g.state === 'raid' && performance.now() - this.liveAt < 600;
    if (live) this.renderHot(renderer, readBuffer);
    const u = this.mat.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    if (!live) u.uOn.value = 0;
    u.uPx.value.set(1 / readBuffer.width, 1 / readBuffer.height);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
    if (!live) this.enabled = false;
  }
  renderHot(renderer, rt) {
    const g = this.game, swaps = [];
    const add = (root, h) => {
      if (!root || h <= 0.02) return;
      const m = this.hotMat(h);
      root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { o.layers.enable(HOT_LAYER); swaps.push(o, o.material); o.material = m; } });
    };
    for (const b of g.bots?.bots || []) add(b.m?.root, heatOf(b, g));
    for (const t of g.thermalTargets || []) add(t.root, t.heat ?? 0.8);
    if (!swaps.length) return;
    const scene = g.scene, cam = g.camera;
    const bg = scene.background, ov = scene.overrideMaterial, mask = cam.layers.mask, ac = renderer.autoClear, sh = renderer.shadowMap.autoUpdate;
    try {
      scene.background = null; scene.overrideMaterial = null; cam.layers.set(HOT_LAYER);
      renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(rt);
      renderer.render(scene, cam);
    } finally {
      scene.background = bg; scene.overrideMaterial = ov; cam.layers.mask = mask;
      renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sh;
      for (let i = 0; i < swaps.length; i += 2) swaps[i].material = swaps[i + 1];
    }
  }
  dispose() { this.mat.dispose(); this.quad.dispose(); for (const m of this.hotMats.values()) m.dispose(); }
}

// alive = hot; corpses cool from ~0.85 to ~0.25 over 90 s (death time tracked here)
const diedAt = new WeakMap();
function heatOf(b, g) {
  if (b.alive) { diedAt.delete(b); return 1; }
  if (!diedAt.has(b)) diedAt.set(b, g.time);
  return 0.25 + 0.6 * Math.max(0, 1 - (g.time - diedAt.get(b)) / 90);
}

let pass = null, k = 0, nuc = 0, lastSrc = null;
/** Is weapon instance `it` currently fitted with a thermal sight? */
export const isThermal = (it) => !!(it?.mods?.sight && def(it.mods.sight)?.thermal) || !!(it && !it.mods?.sight && def(it)?.thermal);

/** Per-frame (from optics.js updateScopeZoom). scoped = looking through the optic; stepped = zoom changed this frame. */
export function updateThermal(g, it, scoped, dt, stepped = false) {
  const want = !!(scoped && g.state === 'raid' && isThermal(it));
  if (!pass && !want) return false;
  if (!pass) {
    if (!g.composer) return false;
    pass = new ThermalPass(g);
    g.composer.insertPass(pass, 1);   // right after the main RenderPass (its depth buffer is still bound)
  }
  const src = want ? it.mods?.sight?.id || it.id : null;
  if (want && src !== lastSrc) nuc = 1;   // power-up: non-uniformity-correction flash
  else if (want && stepped) nuc = Math.max(nuc, 0.55);   // re-focus flicker on a magnification step
  lastSrc = src;
  k = want ? 1 : damp(k, 0, 20, dt);
  if (!want && k < 0.02) k = 0;
  nuc = Math.max(0, nuc - dt * 3.2);
  pass.liveAt = performance.now();
  pass.enabled = k > 0;
  const u = pass.mat.uniforms;
  u.uOn.value = k;
  u.uTime.value = g.time % 100;
  u.uNuc.value = nuc * nuc * 0.8;
  const tod = g.weather?.opts?.time;
  u.uGain.value = tod === 'night' ? 14 : tod === 'dusk' ? 5 : 2.4;   // keep some cold structure visible at night
  return want;
}
