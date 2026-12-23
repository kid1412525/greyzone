// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: light and "weather" of an airless world.
// weather.js calls world.wx (this object) after its own preset: apply() replaces sky, fog, sun and exposure,
// ambient() keeps the lights of moving things (bots, loot, the gun) in step with where the camera is.
// The four weather slots become lunar conditions; times of day are sun heights (night = earthlight).
// ============================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { damp, lerp } from '../utils.js';
import { U, StaticSun, pumpTextures } from './space-mat.js';

export const SPACE_TIMES = { day: { label: '太陽高度 高', en: 'HIGH SUN' }, dusk: { label: '太陽高度 低', en: 'LOW SUN' }, night: { label: '月の夜（地球照）', en: 'EARTHLIGHT' } };
export const SPACE_WEATHERS = { clear: { label: '快晴', en: 'CLEAR' }, overcast: { label: '静穏', en: 'CALM' }, rain: { label: '微小隕石群', en: 'METEOROIDS' }, fog: { label: '帯電ダスト', en: 'CHARGED DUST' } };

const LOOK = {
  day: { dir: [0.60, 0.43, -0.67], sun: '#fff4e6', sunI: 6.2, gnd: [0.27, 0.256, 0.232], sky: [0.030, 0.034, 0.042], stars: 0.30, milky: 0.045, exposure: 1.0, vm: 1, light: 1, vis: 1.1, hemi: 0.95, env: 0.75 },
  dusk: { dir: [-0.84, 0.155, -0.52], sun: '#fff0dc', sunI: 4.4, gnd: [0.135, 0.127, 0.114], sky: [0.024, 0.028, 0.036], stars: 0.55, milky: 0.10, exposure: 1.08, vm: 0.85, light: 0.85, vis: 0.95, hemi: 0.6, env: 0.45 },
  night: { dir: null, sun: '#b4cdff', sunI: 1.75, gnd: [0.046, 0.055, 0.076], sky: [0.020, 0.027, 0.045], stars: 1.25, milky: 0.10, exposure: 1.18, vm: 0.34, light: 0.55, vis: 0.62, hemi: 0.34, env: 0.12 },
};

export class SpaceWx {
  constructor(w, sky) { this.w = w; this.skyObj = sky; this.sun = new StaticSun(); this.dirty = true; this.inK = 0; this.zoneL = 0.6; }

  names(o) { return [SPACE_TIMES[o.time], SPACE_WEATHERS[o.weather]]; }

  /** After weather.js apply(): the look of this map. */
  apply(wt, o) {
    const g = wt.game, sc = g.scene, L = LOOK[o.time] || LOOK.day, dust = o.weather === 'fog' ? 1 : o.weather === 'rain' ? 0.12 : 0;
    this.o = o; this.L = L; this.dust = dust;
    if (this.w.sky) this.w.sky.visible = false;
    const night = !L.dir, dir = night ? this.skyObj.earthDir : new THREE.Vector3(...L.dir).normalize();
    sc.background = new THREE.Color(0x000000);
    if (sc.fog) { sc.fog.color.setRGB(...(dust > 0.5 ? (night ? [0.02, 0.024, 0.034] : o.time === 'dusk' ? [0.13, 0.12, 0.105] : [0.20, 0.19, 0.17]) : [0, 0, 0])); sc.fog.density = dust > 0.5 ? 0.0105 : 0; }
    this.w.sun.color.set(L.sun); this.w.sun.intensity = L.sunI * (dust > 0.5 ? 0.72 : 1); this.w.sunDir.copy(dir);
    U.uRelief.value = o.time === 'dusk' ? 0.58 : 1; U.uHaze.value = dust > 0.5 ? 0.0105 : 0; if (g.bloom) { g.bloom.threshold = 2.0; g.bloom.strength = 0.27; }   // sunlit white hulls stay crisp, only lamps glow
    U.uSunD.value.copy(dir); U.uOutGnd.value.setRGB(...L.gnd); U.uOutSky.value.setRGB(...L.sky); if (dust > 0.5) { U.uOutSky.value.multiplyScalar(5); }
    this.skyObj.set({ sunDir: dir, sun: !night, stars: L.stars * (1 - dust * 0.8), milky: L.milky * (1 - dust * 0.85), earth: night ? 1.25 : 1.25, earthSun: night ? new THREE.Vector3(0.35, 0.2, -1).normalize() : null });
    g.renderer.toneMappingExposure = L.exposure;
    Object.assign(wt.cur, { exposure: L.exposure, hemi: L.hemi, light: L.light, vm: L.vm, vis: L.vis * (dust > 0.5 ? 0.6 : 1), rain: false, fog: dust > 0.5 });
    wt.setVMLight(L.vm); wt.setWet?.(false); wt.stars.visible = wt.moon.visible = false; wt.rain.visible = wt.splash.visible = false; if (wt.windowMesh) wt.windowMesh.visible = false; wt.setLamps(0);
    this.dirty = true;
  }

  /** Lights for moving objects: follow the brightness of the zone the camera is in (rt.zoneLight 0..1, rt.inside). */
  ambient(wt, dt) {
    const g = wt.game, L = this.L, rt = this.w.rt, hemi = wt.findHemi(); if (!L || !hemi) return;
    this.inK = damp(this.inK, rt?.inside ? 1 : 0, 5, dt); this.zoneL = damp(this.zoneL, rt?.zoneLight ?? 0.6, 4, dt);
    const k = this.inK, z = this.zoneL, fl = rt?.flareK || 0; this.w.sun.intensity = L.sunI * (this.dust > 0.5 ? 0.72 : 1) * (1 + 0.45 * fl); this.skyObj.stars.material.uniforms.uK.value = L.stars * (1 - this.dust * 0.8) * (1 - 0.85 * fl);
    hemi.color.setRGB(lerp(0.10, 1.0, k), lerp(0.115, lerp(0.42, 0.98, z), k), lerp(0.15, lerp(0.30, 0.94, z), k)); hemi.groundColor.setRGB(lerp(0.72, 0.55, k), lerp(0.68, 0.53, k), lerp(0.61, 0.50, k));
    hemi.intensity = lerp(L.hemi, lerp(0.16, 1.35, z), k);
    g.scene.environmentIntensity = lerp(L.env, lerp(0.05, 0.62, z), k); U.uEnvK.value.set(L.env, 0.9);
    wt.setVMLight(lerp(L.vm, lerp(0.32, 0.92, z), k));
    this.envs(g, k > 0.5);
  }

  /** Reflection maps: black sky over sunlit ground outdoors, a lit room indoors (same size: no shader rebuilds). */
  envs(g, inside) {
    if (!this.envOut) {
      const pm = new THREE.PMREMGenerator(g.renderer), s = new THREE.Scene(), q = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: {}, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 v; void main(){ vec3 d = normalize(v); float g = smoothstep(0.03, -0.06, d.y); vec3 c = mix(vec3(0.004, 0.005, 0.008), vec3(0.62, 0.59, 0.53) * (0.7 + 0.3 * smoothstep(-1.0, 0.0, d.y)), g); vec3 e = normalize(vec3(-0.50, 0.50, 0.70)); c += vec3(0.5, 0.7, 1.2) * smoothstep(0.992, 0.996, dot(d, e)); vec3 s = normalize(vec3(0.60, 0.43, -0.67)); c += vec3(14.0) * smoothstep(0.985, 0.995, dot(d, s)); gl_FragColor = vec4(c, 1.0); }' }));
      s.add(q); this.envOut = pm.fromScene(s, 0.01).texture; this.envIn = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); this.prev = { s: g.scene.environment, v: g.viewScene?.environment };
    }
    const e = inside ? this.envIn : this.envOut; if (g.scene.environment !== e) { g.scene.environment = e; if (g.viewScene) g.viewScene.environment = e; }
  }

  /** Per frame, before the scene is drawn. */
  update(dt, g) {
    U.uT.value = g.time % 3000;
    pumpTextures(g.renderer); this.skyObj.update(dt, g);
    if (this.dirty && (this.w.rocks?.meshes || (this.waitT = (this.waitT || 0) + dt) > 2.5)) {
      this.dirty = false; const rk = this.w.rocks; if (rk?.meshes) { rk.fill(null); for (const p of rk.peb) p.visible = false; }
      const hide = [...this.w.objects.children.filter((o) => o.name?.endsWith('|shuttle')), this.skyObj.group, g.containers?.group, ...g.bots.bots.map((b) => b.m.root)];
      this.sun.render(g.renderer, g.scene, this.w.sunDir, 146, this.w.quality?.pbr === false ? 2048 : 4096, hide);
      if (rk?.meshes) { for (const p of rk.peb) p.visible = true; rk.last.set(1e9, 0, 0); }
    }
  }
  /** Leaving the map: give the scene its own reflections back. */
  dispose(g) { this.sun.dispose(); if (g?.bloom) { g.bloom.threshold = 1.0; g.bloom.strength = 0.35; } if (this.prev && g) { if (this.prev.s) g.scene.environment = g.envHDRI || this.prev.s; if (g.viewScene) g.viewScene.environment = g.envHDRI || this.prev.v; } this.envOut?.dispose(); this.envIn?.dispose(); this.envOut = null; }
}
