// GREYZONE — raid time of day & weather.
// Drives the scene's sky / fog / lights / exposure from presets, plus rain, lightning,
// lamps & lit windows at night, NVG post-processing, and gameplay modifiers
// (bot vision distance, footstep-noise masking).
//
// Hooks (kept tiny in shared files):
//   main.js   game.weather = new Weather(game); begin(game.raidOpts) in startRaid; end() on menu; update(dt) per frame
//   bots.js   perceive(): range *= game.weather.visionFactor(target, bot)
//   main.js   onNoise(): radius *= game.weather.noiseFactor(radius, src)
import { suitArms } from './suit-arm.js';
import * as THREE from 'three';
import { EYE, LV } from './light-volume.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { propParts, propMaterial } from './prop-models.js';
import { ITEMS, LOOT_TABLES } from './items.js';
import { terrainH } from './terrain.js';
import { clamp, lerp, damp, rand, glowTexture, haloTexture } from './utils.js';

// ------------------------------------------------------------------ presets
export const TIMES = {
  day: { label: '昼', en: 'DAY' },
  dusk: { label: '夕方', en: 'DUSK' },
  night: { label: '夜', en: 'NIGHT' },
};
export const WEATHERS = {
  clear: { label: '晴れ', en: 'CLEAR' },
  overcast: { label: '曇り', en: 'OVERCAST' },
  rain: { label: '雨', en: 'RAIN' },
  fog: { label: '濃霧', en: 'FOG' },
};
export const DEFAULT_OPTS = { time: 'day', weather: 'overcast' };   // == the original look of the game

/** How much of the open sky's light is left where a share r of it is seen: the curve of the light volume's shader. */
const skyLit = (r) => { const t = Math.max(0, Math.min(1, (r + 0.12) / 0.38)); return Math.max(0, r) ** 0.42 * t * t * (3 - 2 * t); };
// Base (overcast) look per time of day. Colors are sRGB hex; dirs are unnormalized.
// day/overcast reproduces the values that used to be hard-coded in world.js / main.js exactly.
const T = {
  day: {
    top: '#5f6b75', horizon: '#9aa3a8', fog: '#8a9399', bg: '#8d969c', density: 0.0072,
    hemiSky: '#b9c4cc', hemiGround: '#4a4640', hemi: 1.25, sun: '#ffe4c4', sunI: 1.9,
    sunDir: [0.5, 0.55, -0.7], skySun: [0.5, 0.25, -0.8], exposure: 1.05, env: 0.35, vm: 1,
    clearTop: '#3f6a92', clearHorizon: '#a6bccd', clearFog: '#9fb2c2',
    fogColor: '#9ca4a8', fogDensity: 0.034, light: 1,
  },
  dusk: {
    top: '#3a425a', horizon: '#b98263', fog: '#86695d', bg: '#86695d', density: 0.0082,
    hemiSky: '#c49c88', hemiGround: '#3b3029', hemi: 0.8, sun: '#ff9f5e', sunI: 1.6,
    sunDir: [-0.78, 0.17, -0.6], skySun: [-0.78, 0.07, -0.6], exposure: 1.0, env: 0.22, vm: 0.72,
    clearTop: '#2f4370', clearHorizon: '#e0905a', clearFog: '#a77c62',
    fogColor: '#8b7468', fogDensity: 0.03, light: 0.8,
  },
  night: {
    top: '#020409', horizon: '#0b1220', fog: '#070b13', bg: '#070b13', density: 0.0105,
    hemiSky: '#4a5f8e', hemiGround: '#0c0d12', hemi: 0.42, sun: '#a3b8e6', sunI: 0.38,
    sunDir: [-0.35, 0.75, 0.45], skySun: [0, -1, 0], exposure: 1.0, env: 0.05, vm: 0.16,
    clearTop: '#03060e', clearHorizon: '#0e1729', clearFog: '#0a0f1a',
    fogColor: '#1b222b', fogDensity: 0.036, light: 0.5,
  },
};
// ボスレイド: a red evening under a closed deck; a storm for the last half of the last boss.
const MOOD = {
  raid: { top: '#3a3036', horizon: '#a8735a', fog: '#6b5047', bg: '#6b5047', hemiSky: '#c9ab9c', hemiGround: '#3d302a', hemi: 1.3, sun: '#ff9a5c', sunI: 2.6, density: 0.0066, exposure: 1.2, env: 0.34 },
  storm: { top: '#2c2329', horizon: '#94533e', fog: '#5c423b', bg: '#5c423b', hemiSky: '#bd9a90', hemiGround: '#332725', hemi: 1.45, sun: '#ff7a44', sunI: 2.4, density: 0.0052, exposure: 1.32, env: 0.4 },
};
// Weather modifiers on top of the time-of-day base.
const W = {
  clear: { sun: 1.4, hemi: 0.9, dens: 0.6, exp: 1.0, vis: 1.05, stars: 1 },
  overcast: { sun: 0.34, hemi: 1.22, env: 1.35, dens: 1, exp: 1.02, vis: 1, stars: 0.3 },   // a closed deck: next to no shadows, form comes from the sky and the dark where things touch
  rain: { sun: 0.10, hemi: 0.84, env: 1.1, dens: 1.9, exp: 0.96, vis: 0.8, stars: 0, dark: 0.66 },
  fog: { sun: 0.12, hemi: 1.12, env: 1.2, dens: 1, exp: 1, vis: 0.55, stars: 0 },
};

// … as seen by a map with its own light model (world.ownLight)
const W_OWN = { ...W, overcast: { sun: 1, hemi: 1, dens: 1, exp: 1, vis: 1, stars: 0.3 }, rain: { sun: 0.35, hemi: 0.72, env: 0.8, dens: 1.9, exp: 0.96, vis: 0.8, stars: 0, dark: 0.66 }, fog: { sun: 0.45, hemi: 0.95, dens: 1, exp: 1, vis: 0.55, stars: 0 } };

const WIND = { clear: 0.9, overcast: 0.8, rain: 2.1, fog: 0.25 };   // m/s

const ICON = {
  day: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="3.2" fill="currentColor"/><g stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6L13 13M3 13l1.4-1.4M11.6 4.4L13 3"/></g></svg>',
  dusk: '<svg viewBox="0 0 16 16"><path d="M3.5 11a4.5 4.5 0 0 1 9 0z" fill="currentColor"/><path d="M1 13h14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><g stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M8 2.5v2M2.8 5.2l1.3 1.3M13.2 5.2l-1.3 1.3"/></g></svg>',
  night: '<svg viewBox="0 0 16 16"><path d="M10.5 1.8A6.3 6.3 0 1 0 14.2 11 5 5 0 0 1 10.5 1.8z" fill="currentColor"/></svg>',
  clear: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  overcast: '<svg viewBox="0 0 16 16"><path d="M4.5 13a3.2 3.2 0 0 1-.3-6.4A4.3 4.3 0 0 1 12.4 6 3.5 3.5 0 0 1 12 13z" fill="currentColor"/></svg>',
  rain: '<svg viewBox="0 0 16 16"><path d="M4.5 9a2.8 2.8 0 0 1-.2-5.6A3.8 3.8 0 0 1 11.6 3a3 3 0 0 1 .3 6z" fill="currentColor"/><g stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M5 11l-1 3M8.5 11l-1 3M12 11l-1 3"/></g></svg>',
  fog: '<svg viewBox="0 0 16 16"><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2 5h12M1 8h10M4 11h11M3 14h8"/></g></svg>',
  random: '<svg viewBox="0 0 16 16"><path d="M2 4h3l6 8h3M2 12h3l6-8h3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
};
export const conditionIcon = (k) => ICON[k] || '';

/** Resolve "random" choices. Random rolls are weighted so the classic look stays the most common. */
export function resolveOpts(o = {}) {
  const pickW = (tbl) => { let s = 0; for (const [, w] of tbl) s += w; let r = Math.random() * s; for (const [k, w] of tbl) { r -= w; if (r <= 0) return k; } return tbl[0][0]; };
  let time = o.time, weather = o.weather;
  if (time === 'random') time = pickW([['day', 4], ['dusk', 2], ['night', 3]]);
  if (weather === 'random') weather = pickW([['clear', 3], ['overcast', 4], ['rain', 2], ['fog', 1.5]]);
  if (!TIMES[time]) time = DEFAULT_OPTS.time;
  if (!WEATHERS[weather]) weather = DEFAULT_OPTS.weather;
  return { time, weather };
}

// ------------------------------------------------------------------ NVG item
// ITEMS.hm_nv2 (items.js) is a helmet with an integrated night-vision monocular (toggle with [O]).
// It's sold by the trader (armor category) and can rarely be found in military crates.
try { const mi = LOOT_TABLES.military?.items; if (ITEMS.hm_nv2 && mi && !mi.some((e) => e[0] === 'hm_nv2')) mi.push(['hm_nv2', 1]); } catch (e) { /* */ }

// ------------------------------------------------------------------ shaders
// Image intensifier: green phosphor, gain that follows the brightness of the whole picture (as the tube's own supply does), round
// halos of fixed size around lamps and muzzle flashes, sparkling noise in the dark, the edge of the eyepiece.
const NVGShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uOn: { value: 0 }, uGain: { value: 1.6 }, uAspect: { value: 1.7 }, uPx: { value: new THREE.Vector2(1 / 1280, 1 / 720) } },
  vertexShader: `uniform sampler2D tDiffuse; varying vec2 vUv; varying float vAvg;
    void main(){ vUv = uv; float s = 0.0; for (int i = 0; i < 9; i++) for (int j = 0; j < 7; j++) { vec3 c = texture2D(tDiffuse, vec2(0.12 + 0.095 * float(i), 0.10 + 0.13 * float(j))).rgb; s += min(0.55, dot(c * c, vec3(0.30, 0.59, 0.11))); } vAvg = s / 63.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uOn, uGain, uAspect; uniform vec2 uPx; varying vec2 vUv; varying float vAvg;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float L(vec2 u){ vec3 c = texture2D(tDiffuse, u).rgb; return dot(c * c, vec3(0.30, 0.59, 0.11)); }
    void main(){
      vec3 src = texture2D(tDiffuse, vUv).rgb; vec2 f = gl_FragCoord.xy, px = uPx * max(1.0, 1.0 / (720.0 * uPx.y));
      // the tube resolves a little less than the eye
      float l = L(vUv) * 0.46 + (L(vUv + px * vec2(0.9, 0.5)) + L(vUv + px * vec2(-0.5, 0.9)) + L(vUv + px * vec2(-0.9, -0.5)) + L(vUv + px * vec2(0.5, -0.9))) * 0.135;
      float halo = 0.0, rot = h(f + fract(uTime) * 61.0) * 6.283; for (int i = 0; i < 22; i++) { float a = float(i) * 2.39996 + rot, r = sqrt((float(i) + 0.5) / 22.0) * 21.0; halo += clamp(L(vUv + vec2(cos(a), sin(a)) * px * r) - 0.36, 0.0, 0.5); }
      float g = clamp(0.045 / (0.014 + vAvg), 0.3, 2.4); l = log(1.0 + (l * g + halo / 22.0 * 0.12) * uGain) / log(1.0 + uGain); l = min(l, 1.0); l *= 0.80 + 0.20 * l * l * l * l; l = mix(l, smoothstep(0.0, 1.0, l), 0.35);      // wide range squeezed into the phosphor's; only lamps reach its limit, lit smoke and walls keep their relief
      float n = h(f * 0.71 + fract(uTime * 7.13) * 917.0) + h(f * 0.37 + fract(uTime * 5.31) * 613.0) - 1.0; l += n * (0.035 + 0.075 * sqrt(max(l, 0.0))) * (1.1 - l); l += step(0.99955, h(floor(f * 0.5) + fract(uTime * 3.7) * 377.0)) * 0.35;
      l = clamp(l, 0.0, 1.0); vec3 c = mix(vec3(0.004, 0.016, 0.006), vec3(0.13, 0.56, 0.17), smoothstep(0.0, 0.52, l)); c = mix(c, vec3(0.52, 1.0, 0.50), smoothstep(0.42, 0.92, l)); c = mix(c, vec3(0.86, 1.0, 0.84), smoothstep(0.88, 1.0, l) * 0.8);
      float r = length((vUv - 0.5) * vec2(uAspect, 1.0)); c *= smoothstep(0.835, 0.775, r) * (1.0 - 0.42 * r * r); c += vec3(0.02, 0.07, 0.025) * smoothstep(0.03, 0.0, abs(r - 0.80)) * 0.35;
      gl_FragColor = vec4(mix(src, c, uOn), 1.0);
    }`,
};

const ROOF_N = 64, ROOF_C = 0.6;      // the highest thing over each 60 cm of ground around the camera (Weather.scanRoofs), wrapped like a tile
const RAIN_VS = `
  attribute vec3 aSeed; attribute float aEnd;
  uniform float uTime, uLen; uniform vec3 uCam, uBox, uVel; uniform highp sampler2D uRoof;
  varying float vA;
  void main(){
    vec3 p = aSeed * uBox + uVel * uTime;
    vec3 rel = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5;
    vec3 w = uCam + rel - uVel * uLen * aEnd;
    vA = (1.0 - aEnd * 0.85) * smoothstep(uBox.x * 0.5, uBox.x * 0.2, length(rel.xz)) * smoothstep(0.4, 2.0, length(rel));
    if (uCam.y + rel.y < texture2D(uRoof, (floor((uCam.xz + rel.xz) / ${ROOF_C.toFixed(2)}) + 0.5) / ${ROOF_N}.0).r) vA = 0.0;      // under a roof it is dry; the rain behind the window stays
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }`;
const RAIN_FS = `uniform vec3 uColor; uniform float uOpacity; varying float vA; void main(){ gl_FragColor = vec4(uColor, vA * uOpacity); }`;

const SPLASH_VS = `
  attribute float aBirth; uniform float uTime, uScale; varying float vK;
  void main(){
    float k = clamp((uTime - aBirth) / 0.28, 0.0, 1.0);
    vK = k;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = (k >= 1.0 ? 0.0 : (0.05 + 0.1 * k)) * uScale / max(-mv.z, 0.1);
    gl_Position = projectionMatrix * mv;
  }`;
const SPLASH_FS = `uniform vec3 uColor; uniform float uOpacity; varying float vK;
  void main(){ vec2 d = gl_PointCoord - 0.5; d.y *= 2.2; float r = length(d);
    float ring = smoothstep(0.5, 0.38, r) * smoothstep(0.18, 0.34, r);
    float a = (ring * 0.8 + smoothstep(0.5, 0.2, r) * 0.35) * (1.0 - vK) * uOpacity; if (a < 0.01) discard; gl_FragColor = vec4(uColor, a); }`;

const _c = new THREE.Color(), _c2 = new THREE.Color(), _v = new THREE.Vector3(), _air = new THREE.Color(), _amb = new THREE.Color(), _sunC = new THREE.Color(), _sunD = new THREE.Vector3(), _zero = new THREE.Vector3();
// environment (HDRI) intensity per map — the old town's narrow streets and the facility's snow glare differ
const MAP_ENV = { outskirts: 1, facility: 0.9, metro: 0.8, dam: 0.95, launch: 0.95 };
const col = (h) => new THREE.Color(h);

// ------------------------------------------------------------------ Weather
export class Weather {
  constructor(game) {
    this.game = game;
    this.opts = { ...DEFAULT_OPTS };
    this.active = false;
    this.nvgOn = false; this.nvgK = 0;
    this.lastShotT = -99;
    this.indoorK = 0; this.indoorT = 0;
    this.flashT = 0; this.flashA = 0; this.nextBolt = 20;
    this.cur = null;       // resolved numeric preset
    // remember when the player last fired (muzzle flashes give you away at night)
    const shot = game.onPlayerShot?.bind(game);
    if (shot) game.onPlayerShot = (...a) => { this.lastShotT = game.time; return shot(...a); };
    this.setupNVG();
    this.setupRain();
    this.setupSky();
    this.apply(DEFAULT_OPTS);
  }

  // -------------------------------------------------------------- public API
  /** Display names of the current [time, weather] (a map may rename them: world.wx, src/maps/space-env.js). */
  names() { return this.game.world?.wx?.names?.(this.opts) || [TIMES[this.opts.time], WEATHERS[this.opts.weather]]; }
  get label() { return this.names().map((n) => n.label).join('・'); }
  get isNight() { return this.opts.time === 'night'; }

  /** Called from startRaid. opts: {time, weather} with 'random' allowed. Returns the label. */
  begin(opts) {
    const o = this.mood ? { time: 'dusk', weather: 'overcast' } : resolveOpts({ ...DEFAULT_OPTS, ...(opts || {}) });   // mood: ボスレイド (src/boss-stage.js)
    this.active = true;
    this.nvgOn = false; this.nvgK = 0;
    this.lastShotT = -99; this.flashT = 0; this.flashA = 0;
    this.nextBolt = rand(6, 18);
    this.apply(o);
    this.mountHUD();
    this.updateHUD();
    if (this.hasNVG()) setTimeout(() => this.active && this.game.hud.toast(this.isNight ? '暗視装置を装備中 — [O] で暗視ゴーグルを切替' : '暗視装置 [O] で切替', 'info'), 3200);
    return this.label;
  }

  /** Back to menu: restore the classic look, stop rain audio. */
  end() {
    this.active = false; this.mood = null;
    this.nvgOn = false; this.nvgK = 0;
    this.nvgPass.enabled = false;
    this.apply(DEFAULT_OPTS);
    this.game.vm?.lit?.neutral();
    this.rainAudio(false);
    this.updateHUD();
    this.game.effects?.setLight(_air.set(1, 1, 1));   // shooting range / hideout
  }

  /** Bot vision range multiplier for spotting `target`. */
  visionFactor(target, bot) {
    const P = this.cur; if (!P) return 1;
    const g = this.game;
    let f = P.vis;
    if (target === g.player) {
      const darkness = 1 - P.light;                  // 0 by day .. 0.5 at night
      const wf = W[this.opts.weather].vis;
      if (darkness > 0.05) {
        // flashlight beam: visible from far away in the dark
        if (g.tac?.light) f = Math.max(f, Math.min(1.1, f * 2.4));
        // muzzle flashes
        if (g.time - this.lastShotT < 2) f = Math.max(f, 0.85 * wf);
        // standing under a lamp
        if (this.lampsOn) for (const l of this.lamps) if (Math.abs(l.x - target.pos.x) < 11 && Math.abs(l.z - target.pos.z) < 11) { f = Math.max(f, 0.85 * wf); break; }
      }
    }
    return f;
  }

  /** Noise radius multiplier (rain masks footsteps, fog/rain dampen a bit). */
  noiseFactor(radius, src) {
    if (!this.active) return 1;
    if (this.opts.weather === 'rain') return radius < 30 ? 0.55 : 0.85;
    return 1;
  }

  hasNVG() { const h = this.game.profile?.equip?.helmet; return !!(h && ITEMS[h.id]?.nvg); }

  // -------------------------------------------------------------- look
  apply(o) {
    const g = this.game, world = g.world, scene = g.scene;
    this.opts = { time: o.time, weather: o.weather };
    g.night = o.time === 'night';
    const t = { ...T[o.time], ...world.skyOver?.[o.time], ...world.skyOver?.[o.time + '/' + o.weather], ...(this.active && MOOD[this.mood]) }, w = (world.ownLight ? W_OWN : W)[o.weather], so = world.sunOver?.[o.time];   // a map may turn its sun: { day: { sunDir, skySun } }
    // colors
    let top = col(t.top), hor = col(t.horizon), fog = col(t.fog), bg = col(t.bg), dens = t.density * w.dens;
    if (o.weather === 'clear') { top = col(t.clearTop); hor = col(t.clearHorizon); fog = col(t.clearFog); bg = fog.clone(); }
    if (o.weather === 'rain') { for (const c of [top, hor, fog, bg]) c.multiplyScalar(w.dark); top.lerp(hor, 0.3); }
    if (o.weather === 'fog') { fog = col(t.fogColor); bg = fog.clone(); hor = fog.clone(); top = fog.clone().lerp(col(t.top), 0.35); dens = t.fogDensity; }
    scene.background = bg;
    if (scene.fog) { scene.fog.color.copy(fog); scene.fog.density = dens; }
    const su = world.sky?.material.uniforms;
    if (su) { su.uTop.value.copy(top); su.uHorizon.value.copy(hor); su.uSun.value.set(...(so?.skySun || t.skySun)).normalize(); if (su.uCover) su.uCover.value = { clear: 0, overcast: 1, rain: 0.8, fog: 0.4 }[o.weather] ?? 1; }
    // lights
    const hemi = this.findHemi();
    if (hemi) { hemi.color.set(t.hemiSky); hemi.groundColor.set(t.hemiGround); hemi.intensity = t.hemi * w.hemi; }
    const sun = world.sun;
    sun.color.set(t.sun); sun.intensity = t.sunI * w.sun;
    world.sunDir.set(...(so?.sunDir || t.sunDir)).normalize();
    { const k = g.lightVol?.enabled && !world.wx ? { overcast: 1, rain: 0.8, fog: 0.4 }[o.weather] || 0 : 0, K = LV.uLVKey.value, d = world.sunDir, l = Math.hypot(d.x, d.z) || 1;      // closed sky: the light comes from its bright half (src/light-volume.js), not from a sun with hard shadows
      K.set(d.x / l * 0.8, 0.6, d.z / l * 0.8, o.time === 'night' ? 0 : k); if (K.w && o.weather === 'overcast') { sun.intensity *= 2.0; if (hemi) hemi.intensity *= 1.8; } else if (K.w && o.weather === 'rain' && hemi) hemi.intensity *= 1.25;
      if (g.lightVol?.enabled && !world.wx && o.weather === 'clear' && o.time !== 'night') { sun.intensity *= 1.4; if (hemi) hemi.intensity *= 1.2; } }
    g.renderer.toneMappingExposure = t.exposure * w.exp;
    g.lightVol?.retime();
    this.envBase = t.env * (w.env ?? 1);
    EYE.K = world.wx || !g.lightVol?.enabled ? 1 : { day: 1.85, dusk: 1.5, night: 1 }[o.time] ?? 1;   // a map with its own light model keeps its own exposure
    this.skySun = so?.skySun || t.skySun; this.turnEnv();
    scene.environmentIntensity = this.envBase * this.mapEnv();
    this.cur = {
      sunW: w.sun, exposure: t.exposure * w.exp, hemi: hemi ? hemi.intensity : 1, sky: top.clone(), hor: hor.clone(), light: t.light, vm: t.vm * (o.weather === 'rain' ? 0.75 : 1),
      vis: t.light * w.vis, rain: o.weather === 'rain', fog: o.weather === 'fog',
    };
    // view-model lights follow the ambient level
    this.setVMLight(this.cur.vm);
    // wet ground
    this.setWet(this.cur.rain);
    // stars / moon
    const night = o.time === 'night';
    this.stars.visible = night && w.stars > 0;
    this.stars.material.uniforms.opacity.value = w.stars;
    this.moon.visible = night && o.weather !== 'fog' && o.weather !== 'rain';
    const mo = o.weather === 'clear' ? 1 : 0.35;
    this.moonHalo.material.opacity = mo; this.moonDisc.material.opacity = Math.min(1, mo * 1.6);
    // lamps & windows
    this.ensureWorldDecor();
    const lampK = night ? 1 : o.time === 'dusk' ? 0.45 : 0;
    this.setLamps(lampK);
    this.windowMesh && (this.windowMesh.visible = lampK > 0, this.windowMesh.material.opacity = night ? 0.9 : 0.4);
    // rain
    this.rain.visible = this.splash.visible = this.cur.rain;
    const rc = night ? _c.set('#5d6a80') : o.time === 'dusk' ? _c.set('#9a8f8a') : _c.set('#aab4be');
    this.rain.material.uniforms.uColor.value.copy(rc);
    this.splash.material.uniforms.uColor.value.copy(rc);
    this.rain.material.uniforms.uOpacity.value = night ? 0.5 : 0.32;
    world.wx?.apply(this, this.opts);   // maps without an atmosphere (宇宙基地) replace the whole look
    suitArms(this.active && !!world.wx);   // … and nobody works there in shirt sleeves
    if (this.active) this.rainAudio(this.cur.rain);
  }

  /** The bright side of the outdoor environment map (src/postfx.js) stands where the sun is behind the clouds. */
  turnEnv() {
    const g = this.game, s = this.skySun, R = g.scene.environmentRotation; if (R && g.world?.ownLight) R.y = 1.1; if (!s || !R || g.envAz == null || g.world?.wx || g.world?.ownLight || g.scene.environment !== g.envHDRI) return;
    R.y = Math.atan2(s[0], s[2]) - g.envAz;
  }

  /** The eye opens indoors: 1 outside … EYE.K deep inside a building (src/light-volume.js holds the other half). */
  updateEye(dt, cam) {
    const lv = this.game.lightVol, K = lv?.on ? EYE.K : 1, p = cam.position; let r = 1;
    if (K > 1) { cam.getWorldDirection(_v); const h = lv.skyAt(p.x, p.y, p.z), at = (s) => Math.min(h, lv.skyAt(p.x + _v.x * s, p.y, p.z + _v.z * s)); r = h * 0.25 + at(3) * 0.30 + at(8) * 0.45; }   // it takes in what lies ahead, too
    const t = Math.max(0, Math.min(1, (r - 0.11) / 0.48)), want = 1 - t * t * (3 - 2 * t);
    const jump = !this._eyeP || this._eyeK !== K || this._eyeP.distanceToSquared(p) > 9; this._eyeK = K; (this._eyeP ||= new THREE.Vector3()).copy(p);
    EYE.in.value = jump ? want : damp(EYE.in.value, want, want > EYE.in.value ? 1.7 : 2.8, dt);
    return this.eye = 1 + (K - 1) * EYE.in.value;
  }

  findHemi() {
    if (this._hemi && this._hemi.parent === this.game.scene) return this._hemi;
    this._hemi = this.game.scene.children.find((o) => o.isHemisphereLight) || null;
    return this._hemi;
  }

  setVMLight(k) { this._vmK = k; this.game.vm?.lit?.level(k); }   // the lights themselves: src/hand-light.js

  setWet(on) {
    const M = this.game.world.M; if (!M) return;
    if (!this._dry) this._dry = Object.fromEntries(['ground', 'asphalt', 'concrete', 'floor'].filter((k) => M[k]).map((k) => [k, { c: M[k].color.clone(), r: M[k].roughness }]));
    for (const [k, d] of Object.entries(this._dry)) {
      const m = M[k];
      m.color.copy(d.c);
      m.roughness = d.r;
      if (on && k !== 'floor') { m.color.multiplyScalar(k === 'asphalt' ? 0.6 : 0.7); m.roughness = k === 'asphalt' ? 0.55 : k === 'ground' ? 0.8 : 0.78; }
    }
  }

  // -------------------------------------------------------------- sky extras
  setupSky() {
    const n = 1400, pos = new Float32Array(n * 3), sz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = Math.random(), th = Math.random() * Math.PI * 2, y = 0.06 + u * 0.94;
      const r = Math.sqrt(1 - y * y);
      pos[i * 3] = Math.cos(th) * r * 800; pos[i * 3 + 1] = y * 800; pos[i * 3 + 2] = Math.sin(th) * r * 800;
      sz[i] = Math.random() < 0.08 ? 2.6 : rand(1.0, 1.8);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      uniforms: { opacity: { value: 1 }, uTime: { value: 0 } },
      vertexShader: 'attribute float aSize; uniform float uTime; varying float vT; void main(){ vT = 0.7 + 0.3 * sin(uTime * 2.0 + position.x * 0.37 + position.z * 0.11); gl_PointSize = aSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float opacity; varying float vT; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.1, length(d)); gl_FragColor = vec4(vec3(0.75, 0.82, 1.0) * vT * opacity * a, 1.0); }',
    });
    this.stars = new THREE.Points(geo, mat);
    this.stars.renderOrder = -9; this.stars.frustumCulled = false; this.stars.visible = false;
    this.game.scene.add(this.stars);
    const moonTex = glowTexture();
    this.moon = new THREE.Group();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, color: '#3a4c70', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    halo.scale.setScalar(160);
    const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, color: new THREE.Color('#e8eeff').multiplyScalar(1.6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    disc.scale.setScalar(34);
    this.moon.add(halo, disc);
    this.moonHalo = halo; this.moonDisc = disc;
    this.moon.renderOrder = -9; this.moon.visible = false;
    this.game.scene.add(this.moon);
  }

  // -------------------------------------------------------------- lamps & windows
  ensureWorldDecor() {
    const world = this.game.world;
    if (this._decorWorld === world) return;
    // world swapped (map select) — drop the previous decor
    for (const o of this._decor || []) o.parent?.remove(o);
    for (const o of this._decorOwn || []) o.dispose();
    this._decor = []; const own = this._decorOwn = [];      // what is made here (the lamp model's own shapes are shared: not in it)
    this._decorWorld = world;
    this.lamps = [];
    this.windowMesh = null;
    const scene = this.game.scene;
    // --- floodlights at extraction points + street lamps along the main roads
    const spots = [];
    for (const e of world.extracts || []) {
      if (e.y != null || e.noLamp) continue;   // underground / rooftop extracts (facility map) get no pole lamp
      const d = Math.hypot(e.x, e.z) || 1;
      spots.push(e.lamp ? { x: e.lamp[0], z: e.lamp[1], flood: true } : { x: e.x - (e.x / d) * 3.2, z: e.z - (e.z / d) * 3.2, flood: true });      // lamp: beside the way where the pole would stand in the middle of it
    }
    if ((world.extracts || []).some((e) => e.name === '北検問所')) spots.push({ x: 7, z: 48 }, { x: -7, z: 72 }, { x: 62, z: 53.5 });
    const poleMat = new THREE.MeshStandardMaterial({ color: '#3b3d3c', roughness: 0.7, metalness: 0.5 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#222', emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0, roughness: 0.4 });
    this.lampHeadMat = headMat;
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 5.2, 6), armGeo = new THREE.BoxGeometry(0.08, 0.08, 1.1), headGeo = new THREE.BoxGeometry(0.42, 0.14, 0.6); own.push(poleGeo, armGeo, headGeo);
    const glowMat = new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color('#ffcf90').multiplyScalar(3.4), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
    this.lampGlowMat = glowMat;
    for (const s of spots) {
      const y = terrainH(s.x, s.z);
      const g = new THREE.Group();
      g.position.set(s.x, y, s.z);
      // arm points towards the zone center
      g.rotation.y = Math.atan2(-s.x, -s.z);
      const pole = new THREE.Mesh(poleGeo, poleMat); pole.position.y = 2.6; pole.castShadow = true;
      const arm = new THREE.Mesh(armGeo, poleMat); arm.position.set(0, 5.1, 0.5);
      const head = new THREE.Mesh(headGeo, headMat); head.position.set(0, 5.0, 1.0);
      const glow = new THREE.Sprite(glowMat); glow.position.set(0, 4.85, 1.0); glow.scale.setScalar(3.6);
      g.add(pole, arm, head, glow);
      const parts = world.props?.has('slamp') && propParts('slamp');   // Blender lamp; the old head stays as the glowing lens
      if (parts) { for (const q of parts.values()) { const m = new THREE.Mesh(q.lods[0], propMaterial('slamp')); m.castShadow = m.receiveShadow = true; g.add(m); } pole.visible = arm.visible = false; head.scale.set(0.62, 0.06, 0.86); head.position.set(0, 4.95, 1.0); }
      scene.add(g); this._decor.push(g);
      try { world.phys?.addBox(s.x - 0.12, y, s.z - 0.12, s.x + 0.12, y + 5.2, s.z + 0.12, 'metal'); } catch (e) { /* */ }
      const wp = new THREE.Vector3(0, 4.8, 1.0).applyEuler(g.rotation).add(g.position);
      this.lamps.push({ x: wp.x, y: wp.y, z: wp.z, flood: !!s.flood, group: g, light: null });
    }
    // --- lit windows (recorded by World.wall)
    const wins = (world.windows || []).filter((w, i) => ((i * 2654435761) >>> 0) % 100 < 38);
    if (wins.length) {
      const tex = (() => {
        const c = document.createElement('canvas'); c.width = 32; c.height = 32;
        const x = c.getContext('2d');
        const gr = x.createRadialGradient(16, 18, 2, 16, 16, 20);
        gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(0.6, 'rgba(255,170,90,0.55)'); gr.addColorStop(1, 'rgba(200,120,60,0.15)');
        x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
      })();
      const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color('#ffc890').multiplyScalar(1.4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, wins.length);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tone = new THREE.Color();
      wins.forEach((w, i) => {
        const a = (w.a + w.b) / 2, yc = (w.y0 + w.y1) / 2;
        if (w.axis === 'x') { p.set(a, yc, w.fixed); q.identity(); } else { p.set(w.fixed, yc, a); q.setFromAxisAngle(up, Math.PI / 2); }
        sc.set(w.b - w.a - 0.05, w.y1 - w.y0 - 0.05, 1);
        m.compose(p, q, sc); mesh.setMatrixAt(i, m);
        // a furnished room with working lamps shows through the glass by itself: no glow of its own
        const inside = world.props?.on && (world.rooms || []).some((r) => !r.tent && yc > r.y0 && yc < r.y0 + r.h && [-0.7, 0.7].some((d) => { const wx = w.axis === 'x' ? a : w.fixed + d, wz = w.axis === 'x' ? w.fixed + d : a; return wx > r.x0 && wx < r.x1 && wz > r.z0 && wz < r.z1; }));
        mesh.setColorAt(i, tone.setScalar(inside ? 0.02 : 1));
      });
      mesh.frustumCulled = false;
      mesh.visible = false;
      own.push(tex, mesh.geometry, mesh);
      scene.add(mesh); this._decor.push(mesh);
      this.windowMesh = mesh;
    }
  }

  setLamps(k) {
    this.lampsOn = k > 0;
    const scene = this.game.scene;
    if (this.lampHeadMat) this.lampHeadMat.emissiveIntensity = k * 4;
    if (this.lampGlowMat) this.lampGlowMat.opacity = k;
    for (const m of this._decorWorld?.nightMats || []) m.emissiveIntensity = (m.userData.lit ??= m.emissiveIntensity) * k;       // signs and beacons that only show after dark
    for (const o of this._decorWorld?.nightGlows || []) { o.visible = k > 0; o.material.opacity = k; }
    for (const l of this.lamps) {
      l.group.children[3].visible = k > 0;
      if (k > 0 && !l.light) {
        l.light = new THREE.PointLight(l.flood ? '#ffe2b8' : '#ffc98a', 0, l.flood ? 30 : 24, 1.4);
        l.light.position.set(l.x, l.y - 0.3, l.z);
        scene.add(l.light);
      } else if (k <= 0 && l.light) { scene.remove(l.light); l.light.dispose?.(); l.light = null; }
      if (l.light) l.light.intensity = (l.flood ? 60 : 42) * k;
    }
  }

  // -------------------------------------------------------------- rain
  setupRain() {
    const N = 2800;
    const seed = new Float32Array(N * 2 * 3), end = new Float32Array(N * 2), pos = new Float32Array(N * 2 * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random(), b = Math.random(), c = Math.random();
      for (let j = 0; j < 2; j++) { const k = i * 2 + j; seed[k * 3] = a; seed[k * 3 + 1] = b; seed[k * 3 + 2] = c; end[k] = j; }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uTime: { value: 0 }, uLen: { value: 0.045 }, uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(34, 22, 34) }, uVel: { value: new THREE.Vector3(1.6, -17, 0.9) }, uColor: { value: new THREE.Color('#aab4be') }, uOpacity: { value: 0.32 }, uRoof: { value: this.roofTex = new THREE.DataTexture(new Float32Array(ROOF_N * ROOF_N).fill(1e4), ROOF_N, ROOF_N, THREE.RedFormat, THREE.FloatType) } },
      vertexShader: RAIN_VS, fragmentShader: RAIN_FS,
    });
    this.roofTex.wrapS = this.roofTex.wrapT = THREE.RepeatWrapping; this.roofTex.needsUpdate = true; this.roofKey = new Int32Array(ROOF_N * ROOF_N); this.roofAt = 0; this.roofWorld = null;
    this.rain = new THREE.LineSegments(geo, mat);
    this.rain.frustumCulled = false; this.rain.visible = false;
    this.game.scene.add(this.rain);
    // splashes
    const SN = 220;
    const sp = new Float32Array(SN * 3), sb = new Float32Array(SN).fill(-99);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage));
    sg.setAttribute('aBirth', new THREE.BufferAttribute(sb, 1).setUsage(THREE.DynamicDrawUsage));
    const smat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uTime: { value: 0 }, uScale: { value: 700 }, uColor: { value: new THREE.Color('#aab4be') }, uOpacity: { value: 0.55 } },
      vertexShader: SPLASH_VS, fragmentShader: SPLASH_FS,
    });
    this.splash = new THREE.Points(sg, smat);
    this.splash.frustumCulled = false; this.splash.visible = false;
    this.splashI = 0; this.splashAcc = 0; this.splashN = SN;
    this.game.scene.add(this.splash);
  }

  /** Heights of what catches the rain, a few cells per frame; a cell that has never been looked at counts as covered. */
  scanRoofs(cam) {
    const g = this.game, N = ROOF_N, A = this.roofTex.image.data, K = this.roofKey, cx = Math.floor(cam.position.x / ROOF_C), cz = Math.floor(cam.position.z / ROOF_C), top = cam.position.y + 60, md = (a) => ((a % N) + N) % N;
    if (this.roofWorld !== g.world) { this.roofWorld = g.world; K.fill(-1); A.fill(1e4); this.roofTex.needsUpdate = true; }
    let n = 0; for (let s = 0; s < N * N && n < 110; s++) {
      const q = this.roofAt = (this.roofAt + 1) % (N * N), i = cx - N / 2 + q % N, j = cz - N / 2 + Math.floor(q / N), k = md(j) * N + md(i), key = (i + 16384) * 32768 + j + 16384; if (K[k] === key) continue;
      const x = (i + 0.5) * ROOF_C, z = (j + 0.5) * ROOF_C, hit = g.phys.raycast(x, top, z, 0, -1, 0, 160); K[k] = key; A[k] = Math.max(hit ? top - hit.t : -1e3, terrainH(x, z)); n++;
    }
    if (n) this.roofTex.needsUpdate = true;
  }

  updateRain(dt, cam) {
    this.scanRoofs(cam);
    const g = this.game, ru = this.rain.material.uniforms;
    ru.uTime.value = g.time; ru.uCam.value.copy(cam.position);
    // under a roof? (indoorK, see update) fade the streaks and muffle the rain bed
    const night = this.isNight;
    ru.uOpacity.value = (night ? 0.5 : 0.32) * (1 - this.indoorK * 0.3);
    // splashes near the camera
    const su = this.splash.material.uniforms;
    su.uTime.value = g.time;
    su.uScale.value = window.innerHeight * 1.05;
    su.uOpacity.value = (night ? 0.35 : 0.5) * (1 - this.indoorK * 0.5);
    this.splashAcc += dt * 260;
    const pa = this.splash.geometry.attributes.position, ba = this.splash.geometry.attributes.aBirth;
    let n = 0;
    while (this.splashAcc >= 1 && n < 40) {
      this.splashAcc -= 1; n++;
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 13 + 0.6;
      const x = cam.position.x + Math.cos(a) * r, z = cam.position.z + Math.sin(a) * r;
      const top = cam.position.y + 18;
      const hit = g.phys.raycast(x, top, z, 0, -1, 0, 40);
      const y = hit ? top - hit.t : terrainH(x, z);
      const i = this.splashI = (this.splashI + 1) % this.splashN;
      pa.setXYZ(i, x, y + 0.03, z); ba.setX(i, g.time);
    }
    this.splashAcc = Math.min(this.splashAcc, 2);
    if (n) { pa.needsUpdate = true; ba.needsUpdate = true; }
    this.rainAudioLevel(this.indoorK);
  }

  // -------------------------------------------------------------- indoor / per-map ambient
  /** Environment-light multiplier per map (postfx.js HDRI is outdoor light: dense streets / interiors get less). */
  mapEnv() { return MAP_ENV[this.game.world?.mapId] ?? 1; }
  hemiIndoor() { return lerp(1, 0.74, this.indoorK * (1 - (this.game.lightVol?.on || 0))) * (1 - 0.5 * (this.blackK || 0) * this.indoorK); }   // blackK: 停電 (src/map-events.js)
  /** Roof over the camera → interiors are lit by the sun/lamps, not by the whole sky dome. */
  updateIndoor(dt, cam) {
    const g = this.game;
    this.indoorT -= dt;
    if (this.indoorT <= 0) {
      this.indoorT = 0.25;
      const p = cam.position, hit = g.phys.raycast(p.x, p.y + 0.3, p.z, 0, 1, 0, 25);
      this.indoor = !!(hit && hit.box && !hit.box.terrain);
    }
    this.indoorK = damp(this.indoorK, this.indoor ? 1 : 0, 4, dt);
    if (g.world.wx) { g.world.wx.ambient(this, dt); return; }
    g.scene.environmentIntensity = (this.envBase ?? 0.35) * this.mapEnv() * lerp(1, 0.42, this.indoorK) * (1 - 0.6 * (this.blackK || 0) * this.indoorK);
    if (!this.cur.rain) { const hemi = this.findHemi(); if (hemi) hemi.intensity = this.cur.hemi * this.hemiIndoor(); }
    const lv = g.lightVol?.on || 0; if (lv) g.scene.environmentIntensity *= lerp(1, 0.42, this.indoorK * (1 - lv)) / lerp(1, 0.42, this.indoorK);   // the light volume knows what is indoors, point by point
  }

  /** Light on smoke and dust: sky + scattered sun, 1 = day / overcast (the look the effect colours were made for). */
  updateAirLight() {
    const hemi = this.findHemi(), sun = this.game.world?.sun, fx = this.game.effects;
    if (!hemi || !sun || !fx?.setLight) return;
    const k = sun.intensity * 0.35 * (1 - this.indoorK * 0.9);
    const f = (h, s, day) => (h * hemi.intensity + s * k) / day;
    const r = f(hemi.color.r, sun.color.r, 1.27), g = f(hemi.color.g, sun.color.g, 1.2), b = f(hemi.color.b, sun.color.b, 1.12), m = (r + g + b) / 3;
    const o = (v) => Math.min(1.15, Math.max(0.02, (0.5 * v + 0.5 * m) ** 1.35));   // half the tint, a little darker than linear: night smoke stays a dim shape
    const lv = this.game.lightVol, cp = this.game.camera.position, mn = LV.uLVMin.value, sk = lv?.on ? 1 + (mn + (1 - mn) * skyLit(lv.skyAt(cp.x, cp.y - 0.3, cp.z)) - 1) * lv.on : 1, lk = lv?.on ? 1 / EYE.K : 1;
    fx.setLight(_air.setRGB(o(r), o(g), o(b)).multiplyScalar(sk));
    // battle effects (src/fx): what a white surface would send back from the sky and from the sun
    const sc = this.game.scene, env = this.game.world?.wx?.airEven ?? (sc.environment ? 0.55 * sk * (sc.environmentIntensity ?? 1) : 0), L = fx.lampAt?.(sc, this.game.camera.position), hi = hemi.intensity * sk / Math.PI, gc = hemi.groundColor || hemi.color, si = (sun.intensity / Math.PI) * (1 - this.indoorK * 0.94), am = (a, c) => (a * 0.65 + c * 0.35) * hi + env;
    const wx = this.opts?.weather, T0 = performance.now() * 0.001, gale = this.game.mapEvents?.blizzard?.k || 0, wd = (WIND[wx] ?? 0.8) * (1 + 0.3 * Math.sin(T0 * 0.37) + 0.18 * Math.sin(T0 * 1.31 + 1)) * (1 - this.indoorK * 0.94) * (this.game.world?.airless ? 0 : 1) + gale * 6; fx.rain = !!this.cur?.rain; fx.setWind(wd * 0.94, wd * 0.34); fx.world = this.game.world; fx.airless = fx.world?.airless || null;   // smoke drifts with the weather
    fx.setAir?.(_amb.setRGB(am(hemi.color.r, gc.r) + (L?.r || 0) * lk, am(hemi.color.g, gc.g) + (L?.g || 0) * lk, am(hemi.color.b, gc.b) + (L?.b || 0) * lk), _sunC.copy(sun.color).multiplyScalar(si), _sunD.copy(sun.position).sub(sun.target?.position || _zero).normalize());
  }

  // -------------------------------------------------------------- lightning
  updateLightning(dt) {
    const g = this.game;
    this.nextBolt -= dt;
    if (this.nextBolt <= 0) {
      this.nextBolt = rand(14, 38);
      this.flashT = 0.55;
      this.flashSeq = [rand(0.05, 0.1), rand(0.16, 0.26), rand(0.3, 0.42)];
      const dist = rand(0.4, 3.2);
      setTimeout(() => this.active && this.thunder(dist), dist * 1000);
    }
    let a = 0;
    if (this.flashT > 0) {
      this.flashT -= dt;
      const el = 0.55 - this.flashT;
      for (const s of this.flashSeq) if (el > s - 0.05 && el < s + 0.06) a = Math.max(a, 1 - Math.abs(el - s) / 0.06);
    }
    this.flashA = a;
    const hemi = this.findHemi(), P = this.cur;
    const boost = this.isNight ? 2.6 : this.opts.time === 'dusk' ? 1.6 : 0.9;
    if (hemi) hemi.intensity = (P.hemi + a * boost) * this.hemiIndoor();
    const su = g.world.sky?.material.uniforms;
    if (su) { su.uTop.value.copy(P.sky).lerp(_c2.set('#8e9ab8'), a * 0.5); su.uHorizon.value.copy(P.hor).lerp(_c2.set('#b6c0dc'), a * 0.6); }
  }

  // -------------------------------------------------------------- NVG
  setupNVG() {
    const g = this.game;
    this.nvgPass = new ShaderPass(NVGShader);
    this.nvgPass.enabled = false;
    // IR illuminator: lights the area in front of the goggles while NVG is on (always in the scene, intensity 0 when off → no shader recompiles)
    this.irLight = new THREE.PointLight('#ffffff', 0, 30, 1.25);
    this.irLight.castShadow = false;
    g.scene.add(this.irLight);
    const comp = g.composer;
    if (comp) {
      // right after the colour grade, before the anti-aliasing passes (postfx.js: FXAA | SMAA)
      const aa = g.post?.fxaa ? comp.passes.indexOf(g.post.fxaa) : -1;
      const idx = aa >= 0 ? aa : Math.max(0, comp.passes.length - 1);
      comp.insertPass(this.nvgPass, idx);
    }
  }

  toggleNVG(force) {
    const on = force ?? !this.nvgOn;
    if (on && !this.hasNVG()) return;
    this.nvgOn = on;
    this.nvgFlick = on ? 0.18 : 0;
    this.nvgSound(on);
    this.updateHUD();
  }

  updateNVG(dt) {
    const g = this.game;
    if (this.nvgOn && !this.hasNVG()) this.toggleNVG(false);
    this.nvgK = damp(this.nvgK, this.nvgOn ? 1 : 0, 14, dt);
    if (this.nvgK < 0.01 && !this.nvgOn) this.nvgK = 0;
    const u = this.nvgPass.uniforms;
    this.nvgPass.enabled = this.nvgK > 0;
    u.uTime.value = g.time % 50;
    u.uAspect.value = window.innerWidth / Math.max(1, window.innerHeight);
    u.uOn.value = this.nvgK;
    if (this.nvgFlick > 0) this.nvgFlick -= dt;
    // intensifier gain: strong in the dark, low by day (washes out)
    const P = this.cur;
    const base = this.isNight ? 1900 : this.opts.time === 'dusk' ? 420 : 110;      // gain of the tube (NVGShader)
    if (g.composer) u.uPx.value.set(1 / g.composer.renderTarget1.width, 1 / g.composer.renderTarget1.height);
    if (this.irLight) {   // IR illuminator rides just above the camera
      this.irLight.position.copy(g.camera.position); this.irLight.position.y += 0.15;
      this.irLight.intensity = (this.isNight ? 1.5 : this.opts.time === 'dusk' ? 0.7 : 0) * this.nvgK;
    }
    u.uGain.value = base * (this.nvgFlick > 0 ? 8 : 1);
    // amplify the scene before tone mapping for a cleaner image
    const amp = this.isNight ? 3.2 : this.opts.time === 'dusk' ? 1.6 : 1;
    const eye = this.updateEye(dt, g.camera);
    g.renderer.toneMappingExposure = P.exposure * lerp(1, amp, this.nvgK) * eye;
    this.setVMLight(P.vm / eye * lerp(1, this.isNight ? 2.5 : 1, this.nvgK) + (g.tac?.light && this.isNight ? 0.12 : 0) + (this.isNight && g.world?.roomLight?.hand ? g.world.roomLight.hand * EYE.in.value * (1 - this.nvgK) * (g.world.indoorLights?.power ?? 1) : 0));      // roomLight.hand: a lit room lights the hands too, or the floor between the arms stands out as a white lump
  }

  // -------------------------------------------------------------- per-frame
  update(dt) {
    const g = this.game;
    if (!this.active) return;
    const cam = g.camera;
    this.stars.position.copy(cam.position);
    this.stars.material.uniforms.uTime.value = g.time;
    if (this.moon.visible) this.moon.position.copy(cam.position).addScaledVector(_v.set(-0.35, 0.55, 0.45).normalize(), 700);
    this.updateIndoor(dt, cam);
    this.updateAirLight();
    if (this.cur.rain) { this.updateRain(dt, cam); this.updateLightning(dt); }
    if (g.state === 'raid' && g.controls && g.input.pressed('nvg')) {
      if (this.hasNVG()) this.toggleNVG(); else g.hud.toast('暗視装置がない — 暗視ヘルメットを装備すること', 'warn');
    }
    this.updateNVG(dt);
    g.vm?.lit?.update(dt, g);
    this.hudT = (this.hudT || 0) - dt;
    if (this.hudT <= 0) { this.hudT = 0.5; this.updateHUD(); }
  }

  // -------------------------------------------------------------- HUD
  mountHUD() {
    const root = this.game.hud?.root;
    if (!root || root.querySelector('.h-wx')) return;
    const timer = root.querySelector('.h-timer');
    const el = document.createElement('div');
    el.className = 'h-wx';
    (timer || root).appendChild(el);
  }

  updateHUD() {
    const el = this.game.hud?.root?.querySelector('.h-wx');
    if (!el) return;
    const o = this.opts, [tn, wn] = this.names();
    const html = `<span class="h-wx-i">${ICON[o.time]}</span><b>${tn.label}</b><span class="h-wx-i">${ICON[o.weather]}</span><b>${wn.label}</b>${this.hasNVG() ? `<i class="h-wx-nvg${this.nvgOn ? ' on' : ''}">NVG ${this.nvgOn ? 'ON' : 'OFF'}</i>` : ''}`;
    if (el._h !== html) { el._h = html; el.innerHTML = html; }
  }

  // -------------------------------------------------------------- audio (synth, uses the engine's context & buses)
  rainAudio(on) {
    const A = this.game.audio;
    if (!on && this._rainBed) { this._rainBed.stop(2.5); this._rainBed = null; }
    if (!on) {
      if (this._rain) {
        const r = this._rain, c = A.ctx;
        try { r.out.gain.setTargetAtTime(0, c.currentTime, 0.6); } catch (e) { /* */ }
        setTimeout(() => { try { r.srcs.forEach((s) => s.stop()); r.out.disconnect(); } catch (e) { /* */ } }, 3000);
        this._rain = null;
      }
      return;
    }
    if (this._rain || this._rainBed || !A?.ctx || !A.ambBus || !A.noiseBuf) return;
    this._rainBed = A.rec?.bed('rain') || null;   // recorded rain (audio-real.js); the synth below until the file is there
    if (this._rainBed) return;
    try {
      const c = A.ctx, t = c.currentTime;
      const out = c.createGain(); out.gain.value = 0; out.gain.setTargetAtTime(1, t, 1.2);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000;
      lp.connect(out); out.connect(A.ambBus);
      const srcs = [];
      const layer = (rate, type, f, q, gain, offs = 0) => {
        const s = c.createBufferSource(); s.buffer = A.noiseBuf; s.loop = true; s.playbackRate.value = rate;
        s.start(t, offs);
        const f1 = c.createBiquadFilter(); f1.type = type; f1.frequency.value = f; f1.Q.value = q;
        const g = c.createGain(); g.gain.value = gain;
        s.connect(f1); f1.connect(g); g.connect(lp); srcs.push(s);
        return g;
      };
      layer(1, 'highpass', 1400, 0.5, 0.11, 0.3);           // hiss of drops
      layer(0.77, 'bandpass', 3200, 0.6, 0.06, 1.1);         // patter
      const body = layer(0.5, 'lowpass', 420, 0.7, 0.16, 0.7);  // body / rumble
      // slow swells
      const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 0.05;
      lfo.connect(lg); lg.connect(body.gain); lfo.start(); srcs.push(lfo);
      this._rain = { out, lp, srcs };
    } catch (e) { console.warn('rain audio', e); }
  }

  rainAudioLevel(indoorK) {
    if (!this._rain && !this._rainBed && this.active && this.cur?.rain) this.rainAudio(true);
    if (this._rain && !this._rainBed && (this._rainChk = (this._rainChk || 0) + 1) % 60 === 0) { const b = this.game.audio.rec?.bed('rain'); if (b) { this.rainAudio(false); this._rainBed = b; } }   // recordings arrived: swap
    if (this._rainBed) { if ((this._rainTk = (this._rainTk || 0) + 1) % 6 === 0) this._rainBed.set(1, indoorK); return; }
    const r = this._rain; if (!r) return;
    const c = this.game.audio.ctx;
    // indoors: rain drums on the roof (darker, a bit quieter)
    const f = lerp(9000, 1100, indoorK);
    if (Math.abs((r._f || 0) - f) > 60) { r._f = f; try { r.lp.frequency.setTargetAtTime(f, c.currentTime, 0.2); } catch (e) { /* */ } }
  }

  thunder(dist) {
    const A = this.game.audio;
    if (!A?.ctx || !A.ambBus || !A.noiseBuf) return;
    if (A.rec?.thunder(dist)) return;
    try {
      const c = A.ctx, t = c.currentTime + 0.02;
      const near = clamp(1 - dist / 3.2, 0, 1);
      const out = c.createGain(); out.gain.value = 0.9 * (0.5 + near * 0.6); out.connect(A.ambBus);
      if (A.reverbIn) { const rs = c.createGain(); rs.gain.value = 0.4; out.connect(rs); rs.connect(A.reverbIn); }
      const burst = (t0, dur, f0, f1, g, rate = 1) => {
        const s = c.createBufferSource(); s.buffer = A.noiseBuf; s.loop = true; s.playbackRate.value = rate;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8;
        lp.frequency.setValueAtTime(f0, t0); lp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
        const e = c.createGain(); e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(g, t0 + 0.04 + (1 - near) * 0.25);
        e.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        s.connect(lp); lp.connect(e); e.connect(out);
        s.start(t0, Math.random()); s.stop(t0 + dur + 0.1);
      };
      if (near > 0.4) burst(t, 0.5, 6000, 500, 0.5 * near, 1.2);           // crack
      burst(t + 0.05, 4.5, 700 * (0.6 + near), 60, 0.9, 0.5);             // main roll
      for (let i = 0; i < 4; i++) burst(t + 0.4 + i * rand(0.4, 0.9), rand(1.2, 2.4), rand(250, 500), 50, rand(0.25, 0.55), 0.45);
      setTimeout(() => { try { out.disconnect(); } catch (e) { /* */ } }, 9000);
    } catch (e) { console.warn('thunder', e); }
  }

  nvgSound(on) {
    const A = this.game.audio;
    if (!A?.ctx) return;
    A.sfx?.(on ? 'nvg_on' : 'nvg_off');      // recorded (tools/audio/real.py)
    A.sfx?.('uiClick');
  }
}
