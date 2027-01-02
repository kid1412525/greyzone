// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: light and "weather" of an airless world.
// weather.js calls world.wx (this object) after its own preset: apply() replaces sky, fog, sun and exposure,
// ambient() keeps the lights of moving things (bots, loot, the gun) in step with where the camera is.
// The four weather slots become lunar conditions; times of day are sun heights (night = earthlight).
// ============================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { damp, lerp } from '../utils.js';
import { U, StaticSun, pumpTextures, setBounce, texturesReady } from './space-mat.js';
import { Probes } from '../fx/wet.js';
import { RoomEnv, GunLight } from '../fx/gun-light.js';
let PRB0 = null;      // the empty pictures the shaders start with: put back when the map is left

export const SPACE_TIMES = { day: { label: '太陽高度 高', en: 'HIGH SUN' }, dusk: { label: '太陽高度 低', en: 'LOW SUN' }, night: { label: '月の夜（地球照）', en: 'EARTHLIGHT' } };
export const SPACE_WEATHERS = { clear: { label: '快晴', en: 'CLEAR' }, overcast: { label: '静穏', en: 'CALM' }, rain: { label: '微小隕石群', en: 'METEOROIDS' }, fog: { label: '帯電ダスト', en: 'CHARGED DUST' } };

const LOOK = {
  day: { dir: [0.60, 0.43, -0.67], sun: '#fff4e6', sunI: 6.2, gnd: [0.27, 0.256, 0.232], sky: [0.030, 0.034, 0.042], stars: 0, milky: 0, exposure: 1.12, bounce: 1.9, flood: 0.16, vm: 1, light: 1, vis: 1.1, hemi: 0.95, env: 0.75 },
  dusk: { dir: [-0.84, 0.155, -0.52], sun: '#fff0dc', sunI: 4.4, gnd: [0.135, 0.127, 0.114], sky: [0.024, 0.028, 0.036], stars: 0.10, milky: 0.02, exposure: 1.15, bounce: 2.0, flood: 0.8, vm: 0.85, light: 0.85, vis: 0.95, hemi: 0.6, env: 0.45 },
  night: { dir: null, sun: '#cfdcf4', sunI: 1.75, gnd: [0.052, 0.056, 0.066], sky: [0.022, 0.026, 0.035], stars: 1.25, milky: 0.10, exposure: 1.18, bounce: 1.5, flood: 1, vm: 0.34, light: 0.55, vis: 0.62, hemi: 0.34, env: 0.12 },
};

/** Where the pictures of the rooms are taken (default: the middle of the largest room of a zone, 1.75 m up). split: the zone has a second room below that height. */
const EYE = { hall: { p: [-9.4, 2.6, 44.6], b0: [-20, 0, 38], b1: [20, 9.6, 66], split: -0.35, low: { p: [-8.6, -3.7, 60.6], b0: [-18, -6, 38], b1: [18, -0.25, 66] } }, life: { p: [-30, -3.8, 49.6] }, dome: { p: [0, 2.6, 8.4], b0: [-17, 0, -17], b1: [17, 12.6, 17] } };
/** One picture per indoor zone; only those with wet floors when `low`. */
export function roomProbes(w, K, low) {
  const L = [], add = (z, q, below) => { L.push({ ...q, zone: z, below }); }, wet = w.wet || [], hit = (b0, b1) => wet.some((r) => r.x0 < b1[0] && r.x1 > b0[0] && r.z0 < b1[2] && r.z1 > b0[2] && r.y > b0[1] - 0.4 && r.y < b1[1]);
  K.zones.forEach((Z, i) => {
    if (!i || Z.open || (!Z.rects.length && !EYE[Z.id])) return; const e = EYE[Z.id] || {}, R = Z.rects, big = R.reduce((a, r) => (!a || (r[2] - r[0]) * (r[3] - r[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? r : a), null);
    const b0 = e.b0 || [Math.min(...R.map((r) => r[0])) + 0.3, Math.min(...R.map((r) => r[4])) + 0.3, Math.min(...R.map((r) => r[1])) + 0.3], b1 = e.b1 || [Math.max(...R.map((r) => r[2])) - 0.3, Math.max(...R.map((r) => r[5])), Math.max(...R.map((r) => r[3])) - 0.3], p = e.p || [(big[0] + big[2]) / 2, big[4] + 0.3 + 1.75, (big[1] + big[3]) / 2];
    if (!low || hit(b0, b1)) add(i, { p, b0, b1, split: e.split }); if (e.low && (!low || hit(e.low.b0, e.low.b1))) add(i, { ...e.low, split: e.split }, true);
  });
  return new Probes(L, low ? { size: 96, face: 64 } : {});
}

const _c = new THREE.Color(), _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), PI = Math.PI;
export class SpaceWx {
  constructor(w, sky) { this.w = w; this.skyObj = sky; this.sun = new StaticSun(); this.dirty = true; this.inK = 0; this.zoneL = 0.6; }

  names(o) { return [SPACE_TIMES[o.time], SPACE_WEATHERS[o.weather]]; }

  /** After weather.js apply(): the look of this map. */
  apply(wt, o) {
    const g = wt.game, sc = g.scene, L = LOOK[o.time] || LOOK.day, dust = o.weather === 'fog' ? 1 : o.weather === 'rain' ? 0.12 : 0;
    this.o = o; this.L = L; this.dust = dust; if (this.w.rt) this.w.rt.outPow = Math.max(L.flood, dust > 0.5 ? 0.8 : 0);   // flood lights: nearly off in the sun
    if (this.w.sky) this.w.sky.visible = false;
    const night = !L.dir, dir = night ? this.skyObj.earthDir : new THREE.Vector3(...L.dir).normalize();
    sc.background = new THREE.Color(0x000000);
    if (sc.fog) { sc.fog.color.setRGB(...(dust > 0.5 ? (night ? [0.02, 0.024, 0.034] : o.time === 'dusk' ? [0.13, 0.12, 0.105] : [0.20, 0.19, 0.17]) : [0, 0, 0])); sc.fog.density = dust > 0.5 ? 0.0105 : 0; }
    this.w.sun.color.set(L.sun); this.w.sun.intensity = L.sunI * (dust > 0.5 ? 0.72 : 1); this.w.sunDir.copy(dir);
    U.uRelief.value = o.time === 'dusk' ? 0.58 : 1; U.uHaze.value = dust > 0.5 ? 0.0105 : 0; if (g.bloom) { g.bloom.threshold = 2.0; g.bloom.strength = 0.27; }   // sunlit white hulls stay crisp, only lamps glow
    U.uSunD.value.copy(dir); U.uOutGnd.value.setRGB(...L.gnd); U.uOutSky.value.setRGB(...L.sky); if (dust > 0.5) { U.uOutSky.value.multiplyScalar(5); }
    this.skyObj.set({ sunDir: dir, sun: !night, stars: L.stars * (1 - dust * 0.8), milky: L.milky * (1 - dust * 0.85), earth: night ? 1.25 : 1.25, earthSun: night ? new THREE.Vector3(0.35, 0.2, -1).normalize() : null });
    setBounce(night ? 2 : o.time === 'dusk' ? 1 : 0, this.w.sun.color, L.sunI * (dust > 0.5 ? 0.72 : 1), L.bounce); this.shade = 0;
    g.renderer.toneMappingExposure = L.exposure;
    Object.assign(wt.cur, { exposure: L.exposure, hemi: L.hemi, light: L.light, vm: L.vm, vis: L.vis * (dust > 0.5 ? 0.6 : 1), rain: false, fog: dust > 0.5 });
    wt.setVMLight(L.vm); wt.setWet?.(false); wt.stars.visible = wt.moon.visible = false; wt.rain.visible = wt.splash.visible = false; if (wt.windowMesh) wt.windowMesh.visible = false; wt.setLamps(0);
    this.dirty = true;
  }

  /** Lights for moving objects: follow the brightness of the zone the camera is in (rt.zoneLight 0..1, rt.inside). */
  ambient(wt, dt) {
    const g = wt.game, L = this.L, rt = this.w.rt, hemi = wt.findHemi(); if (!L || !hemi) return;
    this.inK = damp(this.inK, rt?.inside ? 1 : 0, 5, dt); this.zoneL = damp(this.zoneL, rt?.zoneLight ?? 0.6, 4, dt);
    const k = this.inK, fl = rt?.flareK || 0; this.w.sun.intensity = L.sunI * (this.dust > 0.5 ? 0.72 : 1) * (1 + 0.45 * fl); this.skyObj.stars.material.uniforms.uK.value = L.stars * (1 - this.dust * 0.8) * (1 - 0.85 * fl);
    g.scene.environmentIntensity = lerp(L.env, 1, k); U.uEnvK.value.set(L.env, 0.9);
    (this.gun ||= new GunLight()).update(dt, (o) => this.at(g, o), { env: lerp(L.env, 1.25, k), even: lerp(0.25, 0.55, k), k: 1.2 * lerp(1, wt.isNight ? 2.5 : 1, wt.nvgK || 0) });
    // what moves, and the loot (the building carries its own baked light): the room lights it through its picture, the lamps come from their side — half as strong as where the player stands, half as the average of the room
    const N = this.gun.cur, A = this.avg ||= new THREE.Color(), D = this.hd ||= new THREE.Vector3(0, 1, 0), K = rt?.K; if (K && rt.inside && !((this.avgT = (this.avgT || 0) - dt) > 0)) { this.avgT = 0.4; K.meanLight(rt.zone, U.uPow.value[rt.zone], this.mean ||= new THREE.Color()); } if (this.mean) A.lerp(this.mean, 1 - Math.exp(-dt * 3));
    const f = 1 - Math.exp(-dt * 2.5); this.hc ||= new THREE.Color(0.3, 0.3, 0.3); _c.copy(N.c).lerp(A, 0.5); this.hc.lerp(_c, f); D.lerp(_v.copy(N.d).multiplyScalar(0.7).add(_up), f); hemi.position.copy(D).lerp(_up, 1 - k).normalize(); const p = this.hc, e = N.a, H = L.hemi;
    hemi.color.setRGB(lerp(0.10 * H, PI * (p.r + 0.2 * e.r), k), lerp(0.115 * H, PI * (p.g + 0.2 * e.g), k), lerp(0.15 * H, PI * (p.b + 0.2 * e.b), k)); hemi.groundColor.setRGB(lerp(0.72 * H, PI * (p.r * 0.14 + 0.2 * e.r), k), lerp(0.68 * H, PI * (p.g * 0.14 + 0.2 * e.g), k), lerp(0.61 * H, PI * (p.b * 0.14 + 0.2 * e.b), k)); hemi.intensity = 1;
    this.airEven = k > 0.02 ? lerp(0.55 * L.env, 0.7 * (e.r + e.g + e.b) / 3, k) : undefined;      // smoke in a room is not brighter than its walls (weather.js)
    // the visor opens up in the shade (sun hidden behind something) and closes again in the light
    const dark = this.skyObj.sunHidden ? 1 : 0; this.shade = damp(this.shade || 0, dark * (1 - k), dark ? 1.1 : 2.6, dt); const ex = L.exposure * (1 + 0.55 * this.shade); wt.cur.exposure = ex; if (!(wt.nvgK > 0)) g.renderer.toneMappingExposure = ex;
    this.envs(g, k > 0.5, dt);
  }
  /** What falls on the player: the sun (or the earth) and the flood lights outside, the lamps of the room inside. */
  at(g, o) {
    const e = g.camera.position, rt = this.w.rt, K = rt?.K, z = rt?.zone || 0, L = this.L; if (!K) return; K.lightAt(e.x, e.y, e.z, z, z ? U.uPow.value[z] : rt.outPow || 0, g.phys, o); if (z && !K.zones[z].open) return;
    const s = this.w.sunDir, I = this.w.sun.intensity / Math.PI, c = this.w.sun.color; if (g.phys.raycast(e.x, e.y, e.z, s.x, s.y, s.z, 140)) return; const a = I * (c.r + c.g + c.b) / 3, b = (o.c.r + o.c.g + o.c.b) / 3, k = a / (a + b + 1e-4); o.d.multiplyScalar(1 - k).addScaledVector(s, k); o.c.r += c.r * I; o.c.g += c.g * I; o.c.b += c.b * I;
  }

  /** Reflection maps: black sky over sunlit ground outdoors, a lit room indoors (same size: no shader rebuilds). */
  envs(g, inside, dt) {
    if (!this.envOut) {
      const pm = new THREE.PMREMGenerator(g.renderer), s = new THREE.Scene(), q = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: {}, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 v; void main(){ vec3 d = normalize(v); float g = smoothstep(0.03, -0.06, d.y); vec3 c = mix(vec3(0.004, 0.005, 0.008), vec3(0.62, 0.59, 0.53) * (0.7 + 0.3 * smoothstep(-1.0, 0.0, d.y)), g); vec3 e = normalize(vec3(-0.50, 0.50, 0.70)); c += vec3(0.5, 0.7, 1.2) * smoothstep(0.992, 0.996, dot(d, e)); vec3 s = normalize(vec3(0.60, 0.43, -0.67)); c += vec3(14.0) * smoothstep(0.985, 0.995, dot(d, s)); gl_FragColor = vec4(c, 1.0); }' }));
      s.add(q); const ro = new RoomEnvironment(), a = pm.fromScene(s, 0.01), b = pm.fromScene(ro, 0.04); this.envRT = [a, b]; this.envOut = a.texture; this.envIn = b.texture; pm.dispose(); q.geometry.dispose(); q.material.dispose(); ro.dispose(); this.prev = { s: g.scene.environment, v: g.viewScene?.environment };
    }
    // the room itself, as soon as its picture has been taken; between rooms the last one stays
    const R = this.room ||= new RoomEnv(this.w.quality?.pbr === false ? 1.5 : 0.3), P = this.w.probes, p = g.camera.position; let l = inside && P ? P.at(p.x, p.y, p.z) : -1; if (inside && l < 0 && this.lay >= 0) l = this.lay; this.lay = l; R.update(g.renderer, dt, p, P, l, l >= 0 ? null : inside ? this.envIn : this.envOut);
    const e = R.src ? R.texture : inside ? this.envIn : this.envOut; if (g.scene.environment !== e) { g.scene.environment = e; if (g.viewScene) g.viewScene.environment = e; }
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
    this.probes(dt, g);
  }
  /** Pictures of the rooms for reflections: taken once everything is there, again where the lamps go on or off. */
  probes(dt, g) {
    const P = this.w.probes, K = this.w.kit; if (!P || !K || this.dirty) return; if (this.texOk === undefined) { this.texOk = false; texturesReady().then(() => { this.texOk = true; }); }
    if (!this.texOk || !this.w.rt?.K) return; const pw = U.uPow.value;
    if (!this.pw0) { this.pw0 = Float32Array.from(pw); this.pwT = 0; P.refresh(); } this.pwT += dt;
    if (this.pwT > 1.2) { this.pwT = 0; let any = false; for (let i = 0; i < pw.length; i++) if (Math.abs(pw[i] - this.pw0[i]) > 0.12) { this.pw0[i] = pw[i]; any = true; P.refresh((q) => q.zone === i); } void any; }
    // a picture costs as much as a frame: at once for the room we stand in, the others now and then
    if (P.queue.length) { const e = g.camera.position, here = P.list.some((q, i) => !q.ok && P.queue.includes(i) && e.x > q.b0[0] && e.y > q.b0[1] && e.z > q.b0[2] && e.x < q.b1[0] && e.y < q.b1[1] && e.z < q.b1[2]); this.prN = (this.prN || 0) + 1; if (this.prN % (here ? 2 : 4)) return; }
    const hide = []; if (P.update(g.renderer, g.scene, g.camera.position, (q) => { for (const b of g.bots?.bots || []) if (b.m?.root?.visible) { b.m.root.visible = false; hide.push(b.m.root); } K.cull({ x: q.p[0], y: q.p[1], z: q.p[2], set: 1 }, true, g.containers?.list, K.zones[q.zone].id); }, () => { for (const o of hide) o.visible = true; const rt = this.w.rt; K.cull(g.camera.position, rt.inside, g.containers?.list, K.zones[rt.zone || 0].id); }))
      P.list.forEach((q, i) => { if (!q.ok || q.set) return; q.set = true; const v = U.uPrbZ.value[q.zone]; if (q.below) v.y = i; else v.x = i; if (q.split !== undefined) v.z = q.split; PRB0 ||= [U.uPrb.value, U.uPrbB.value]; U.uPrb.value = P.texture; U.uPrbB.value = P.box; });
  }
  /** Leaving the map: give the scene its own reflections back. */
  dispose(g) { this.w.probes?.dispose(); this.w.probes = null; if (PRB0) [U.uPrb.value, U.uPrbB.value] = PRB0; for (const v of U.uPrbZ.value) v.set(-1, -1, -1e4); this.sun.dispose(); if (g?.bloom) { g.bloom.threshold = 1.0; g.bloom.strength = 0.35; } if (this.prev && g) { if (this.prev.s) g.scene.environment = g.envHDRI || this.prev.s; if (g.viewScene) g.viewScene.environment = g.envHDRI || this.prev.v; } this.gun?.restore(); this.gun = null; this.room?.dispose(); this.room = null; for (const t of this.envRT || []) t.dispose(); this.envRT = null; this.envOut = this.envIn = null; }
}
