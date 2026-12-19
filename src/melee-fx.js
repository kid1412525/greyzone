// Signature effects for the purchasable melee weapons: swing trails + idle particles on the
// first-person viewmodel, and themed impact bursts in the world.
import * as THREE from 'three';
import { glowTexture } from './utils.js';

const rnd = (a, b) => a + Math.random() * (b - a);

/**
 * Per-model look. trail = swing ribbon colour, glow = accent/edge glow colour (viewmodel),
 * idle = particle style around the blade, hit = world impact style.
 */
export const MELEE_FX = {
  karambit: { name: '紅爪', trail: '#ff1e3c', glow: '#ff2a44', glowK: 1.5, idle: 'mote', rate: 7, hit: 'crimson', life: 0.16 },
  tanto: { name: '紫電', trail: '#a46bff', glow: '#9b5cff', glowK: 1.6, idle: 'spark', rate: 9, hit: 'arc', life: 0.14 },
  bowie: { name: '金鷲', trail: '#ffc24a', glow: '#ffbe40', glowK: 1.5, idle: 'glint', rate: 4, hit: 'gold', life: 0.18 },
  machete: { name: '旋風', trail: '#9cf4ff', glow: '#7ff0ff', glowK: 1.35, idle: 'wind', rate: 6, hit: 'gust', life: 0.24 },
  tomahawk: { name: '烈火', trail: '#ff7a24', glow: '#ff6a1a', glowK: 1.7, idle: 'ember', rate: 8, hit: 'quake', life: 0.2 },
  hotblade: { name: '灼熱', trail: '#ff5a10', glow: '#ff6a1a', glowK: 1.9, idle: 'ember', rate: 14, hit: 'burn', life: 0.2 },
  sledge: { name: '鬼哭', trail: '#ff2a12', glow: '#ff3a1a', glowK: 1.4, idle: 'ember', rate: 4, hit: 'quake', life: 0.22 },
  // boss trophies keyed by their item `motion` (they share a model kind with a buyable blade)
  tsurara: { name: '氷華', trail: '#c4ecff', glow: '#9fe4ff', glowK: 1.4, idle: 'frost', rate: 9, hit: 'shatter', life: 0.13 },
  oboro: { name: '朧月', trail: '#b49cff', glow: '#a98cff', glowK: 1.5, idle: 'haze', rate: 6, hit: 'crescent', life: 0.2 },
};

/** MELEE_FX key for an item def: boss blades use their own `motion` entry, everything else its model kind. */
export const meleeFxKey = (def) => (def?.motion && MELEE_FX[def.motion] ? def.motion : def?.model);

const SAMPLES = 26;
const MAXP = 90;

/** Viewmodel-space trail ribbon + idle particles for the held melee weapon. */
export class MeleeViewFX {
  constructor(scene) {
    this.scene = scene;
    // trail: a strip of quads between the blade tip and a point down the blade
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SAMPLES * 2 * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SAMPLES * 2 * 3), 3));
    const idx = [];
    for (let i = 0; i < SAMPLES - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.trailGeo = g;
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.trail.frustumCulled = false; this.trail.renderOrder = 5;
    scene.add(this.trail);
    this.samples = [];
    // particles
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
    pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
    this.pGeo = pg;
    this.points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.012, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.points.frustumCulled = false; this.points.renderOrder = 6;
    scene.add(this.points);
    this.parts = [];
    this.acc = 0;
    this.cfg = null;
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._c = new THREE.Color();
  }

  /** gun = built model (with .muzzle at the blade tip) or null. */
  setWeapon(gun, kind) {
    this.cfg = gun ? MELEE_FX[kind] || null : null;
    this.gun = gun;
    this.samples.length = 0; this.parts.length = 0;
    if (gun && this.cfg && !gun.tipBase) {
      gun.tipBase = new THREE.Object3D();
      gun.tipBase.position.copy(gun.muzzle.position).multiplyScalar(0.42);
      gun.group.add(gun.tipBase);
    }
    this.trail.visible = this.points.visible = !!this.cfg;
    this.color = this.cfg ? new THREE.Color(this.cfg.trail) : null;
    this.flush();
  }

  flush() {
    this.trailGeo.setDrawRange(0, 0);
    this.pGeo.setDrawRange(0, 0);
  }

  update(dt, s) {
    const C = this.cfg;
    if (!C || !this.gun) return;
    this.gun.group.updateWorldMatrix(true, true);
    const tip = this.gun.muzzle.getWorldPosition(this._a), base = this.gun.tipBase.getWorldPosition(this._b);
    const swinging = s.swing >= 0, inspecting = s.inspect >= 0;
    // ---- trail
    for (const q of this.samples) q.age += dt;
    if (swinging) this.samples.unshift({ a: tip.clone(), b: base.clone(), age: 0 });
    while (this.samples.length > SAMPLES || (this.samples.length && this.samples[this.samples.length - 1].age > C.life)) this.samples.pop();
    const n = this.samples.length;
    if (n >= 2) {
      const P = this.trailGeo.attributes.position.array, K = this.trailGeo.attributes.color.array;
      for (let i = 0; i < n; i++) {
        const q = this.samples[i];
        const f = Math.max(0, 1 - q.age / C.life) * (1 - i / n);
        const hot = 1.6 * f * f;
        P.set([q.a.x, q.a.y, q.a.z], i * 6); P.set([q.b.x, q.b.y, q.b.z], i * 6 + 3);
        K.set([this.color.r * hot + 0.25 * f * f, this.color.g * hot + 0.25 * f * f, this.color.b * hot + 0.25 * f * f], i * 6);   // white-hot tip edge
        K.set([this.color.r * hot * 0.15, this.color.g * hot * 0.15, this.color.b * hot * 0.15], i * 6 + 3);
      }
      this.trailGeo.attributes.position.needsUpdate = true; this.trailGeo.attributes.color.needsUpdate = true;
      this.trailGeo.setDrawRange(0, (n - 1) * 6);
    } else this.trailGeo.setDrawRange(0, 0);
    // ---- idle particles
    this.acc += dt * C.rate * (swinging ? 3 : inspecting ? 2.5 : 1);
    while (this.acc >= 1) { this.acc -= 1; this.spawn(C.idle, tip, base); }
    const P = this.pGeo.attributes.position.array, K = this.pGeo.attributes.color.array;
    let w = 0;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.t += dt;
      if (p.t >= p.life) { this.parts.splice(i, 1); continue; }
      p.v.y += p.g * dt; p.v.multiplyScalar(Math.exp(-p.drag * dt));
      p.p.addScaledVector(p.v, dt);
      const k = 1 - p.t / p.life, a = p.flick ? (Math.random() < 0.5 ? 1 : 0.35) * k : k;
      P[w * 3] = p.p.x; P[w * 3 + 1] = p.p.y; P[w * 3 + 2] = p.p.z;
      K[w * 3] = p.c.r * a; K[w * 3 + 1] = p.c.g * a; K[w * 3 + 2] = p.c.b * a;
      if (++w >= MAXP) break;
    }
    this.pGeo.attributes.position.needsUpdate = true; this.pGeo.attributes.color.needsUpdate = true;
    this.pGeo.setDrawRange(0, w);
  }

  spawn(type, tip, base) {
    if (this.parts.length >= MAXP) return;
    const t = Math.random();
    const p = new THREE.Vector3().lerpVectors(base, tip, type === 'glint' ? 1 : t);
    const c = new THREE.Color(this.cfg.glow);
    const P = { p, v: new THREE.Vector3(), c, t: 0, life: 0.8, g: 0, drag: 1.5, flick: false };
    if (type === 'ember') { P.v.set(rnd(-0.03, 0.03), rnd(0.05, 0.14), rnd(-0.03, 0.03)); P.life = rnd(0.5, 1.1); P.g = 0.04; P.flick = true; c.multiplyScalar(rnd(1.4, 2.4)); }
    else if (type === 'spark') { P.v.set(rnd(-0.25, 0.25), rnd(-0.1, 0.25), rnd(-0.25, 0.25)); P.life = rnd(0.08, 0.22); P.drag = 6; P.flick = true; c.lerp(new THREE.Color('#ffffff'), Math.random() * 0.5).multiplyScalar(2.4); }
    else if (type === 'mote') { P.v.set(rnd(-0.02, 0.02), rnd(-0.015, 0.03), rnd(-0.02, 0.02)); P.life = rnd(0.7, 1.4); c.multiplyScalar(rnd(1.0, 1.8)); }
    else if (type === 'glint') { P.v.set(0, 0, 0); P.life = 0.22; c.lerp(new THREE.Color('#ffffff'), 0.5).multiplyScalar(3); }
    else if (type === 'frost') { P.v.set(rnd(-0.012, 0.012), rnd(-0.02, 0.004), rnd(-0.012, 0.012)); P.life = rnd(0.7, 1.3); P.g = -0.03; P.drag = 2; P.flick = Math.random() < 0.4; c.lerp(new THREE.Color('#ffffff'), rnd(0.25, 0.7)).multiplyScalar(rnd(1.2, 2.2)); }
    else if (type === 'haze') { P.v.set(rnd(-0.03, 0.03), rnd(-0.004, 0.018), rnd(-0.03, 0.03)); P.life = rnd(1.0, 1.8); P.drag = 0.8; if (Math.random() < 0.25) c.lerp(new THREE.Color('#ffffff'), 0.6); c.multiplyScalar(rnd(0.7, 1.5)); }
    else if (type === 'wind') { P.v.set(rnd(-0.12, -0.04), rnd(-0.01, 0.03), rnd(0.02, 0.08)); P.life = rnd(0.35, 0.7); P.drag = 0.6; c.multiplyScalar(rnd(0.6, 1.2)); }
    this.parts.push(P);
  }
}

/**
 * Themed world impact burst. effects = Effects instance (additive particle system `add.spawn`,
 * flashLight). Returns a camera-shake amount the caller may apply.
 */
export function meleeImpactFX(effects, p, dir, kind, heavy) {
  const C = MELEE_FX[kind];
  if (!C || !effects?.add) return 0;
  const A = effects.add;
  const col = new THREE.Color(C.glow);
  const R = col.r * 3, G = col.g * 3, B = col.b * 3;
  const n = heavy ? 26 : 16;
  const dx = -(dir?.x || 0), dz = -(dir?.z || 0);
  switch (C.hit) {
    case 'crimson':   // claw: two diagonal crimson slashes of sparks
      for (let i = 0; i < n; i++) { const k = rnd(-1, 1); A.spawn(p.x, p.y + k * 0.15, p.z, dx * 2 + k * 2.5, k * 2.5 + 0.5, dz * 2 - k * 1.5, R, G, B, 1, rnd(0.12, 0.3), 0.05, 0.01, 2, 3); }
      break;
    case 'arc':       // violet electric crackle
      for (let i = 0; i < n + 6; i++) A.spawn(p.x, p.y, p.z, rnd(-5, 5), rnd(-3, 5), rnd(-5, 5), R * 1.2, G * 1.2, B * 1.4, 1, rnd(0.05, 0.16), 0.04, 0.005, 0, 8);
      break;
    case 'gold':      // bright gold spark fountain
      for (let i = 0; i < n; i++) A.spawn(p.x, p.y, p.z, dx * 2 + rnd(-2.5, 2.5), rnd(1, 4), dz * 2 + rnd(-2.5, 2.5), R, G, B, 1, rnd(0.25, 0.55), 0.035, 0.01, 9, 1.5);
      break;
    case 'gust':      // pale swirling wind ring
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; A.spawn(p.x, p.y, p.z, Math.cos(a) * 3, rnd(-0.3, 0.6), Math.sin(a) * 3, R * 0.7, G * 0.7, B * 0.7, 0.8, rnd(0.25, 0.45), 0.06, 0.16, 0, 4); }
      break;
    case 'quake':     // axe chop: horizontal shockwave + embers
      for (let i = 0; i < n + 8; i++) { const a = (i / (n + 8)) * Math.PI * 2; A.spawn(p.x, p.y - 0.1, p.z, Math.cos(a) * (heavy ? 5 : 3), 0.2, Math.sin(a) * (heavy ? 5 : 3), R, G * 0.9, B * 0.8, 1, rnd(0.2, 0.35), 0.07, 0.02, 0, 5); }
      for (let i = 0; i < 10; i++) A.spawn(p.x, p.y, p.z, rnd(-1.5, 1.5), rnd(1, 3.5), rnd(-1.5, 1.5), R * 1.2, G, B * 0.5, 1, rnd(0.4, 0.8), 0.03, 0.01, 6, 1);
      break;
    case 'shatter':   // 氷柱: ice shards bursting out and falling, plus a cold mist puff
      for (let i = 0; i < n + 4; i++) { const w = Math.random() < 0.35 ? 1.3 : 1; A.spawn(p.x, p.y, p.z, dx * 1.5 + rnd(-3.5, 3.5), rnd(-1, 3.5), dz * 1.5 + rnd(-3.5, 3.5), R * 0.8 * w, G * 0.9 * w, B * w, 1, rnd(0.25, 0.55), 0.03, 0.006, 9, 2); }
      for (let i = 0; i < 6; i++) A.spawn(p.x, p.y, p.z, rnd(-0.6, 0.6), rnd(-0.2, 0.5), rnd(-0.6, 0.6), R * 0.25, G * 0.3, B * 0.35, 0.6, rnd(0.35, 0.6), 0.05, 0.2, -0.3, 3);
      break;
    case 'crescent': { // 朧月: a tilted crescent of moonlight sparks across the cut, a few blood-dark motes
      const sx = dz, sz = -dx, m = n + 10;
      for (let i = 0; i < m; i++) {
        const a = -1.25 + 2.5 * (i / (m - 1)), c = Math.cos(a), sn = Math.sin(a), r = 0.2 * (1 - 0.25 * Math.abs(a));
        const ox = (sx * sn + dx * (c - 0.6)) * r, oy = sn * r * 0.7, oz = (sz * sn + dz * (c - 0.6)) * r;
        A.spawn(p.x + ox, p.y + oy, p.z + oz, ox * 6 + dx, oy * 6 + 0.2, oz * 6 + dz, R, G, B, 1, rnd(0.14, 0.26), 0.04, 0.008, 0, 6);
      }
      for (let i = 0; i < 6; i++) A.spawn(p.x, p.y, p.z, rnd(-1.5, 1.5), rnd(-0.5, 1.5), rnd(-1.5, 1.5), 1.6, 0.15, 0.35, 1, rnd(0.2, 0.4), 0.03, 0.01, 5, 2);
      break;
    }
    case 'burn':      // molten splash: flame puff + rising embers
      for (let i = 0; i < n; i++) A.spawn(p.x, p.y, p.z, rnd(-1.2, 1.2), rnd(0.5, 2.5), rnd(-1.2, 1.2), 4, 1.6, 0.4, 1, rnd(0.2, 0.5), 0.08, 0.02, -1, 2);
      for (let i = 0; i < 12; i++) A.spawn(p.x, p.y, p.z, rnd(-2, 2), rnd(1, 4), rnd(-2, 2), 4, 2.2, 0.6, 1, rnd(0.5, 1.0), 0.025, 0.01, 4, 1);
      break;
  }
  effects.flashLight?.(p, heavy ? 14 : 8, 0.08, C.glow);
  return C.hit === 'quake' ? (heavy ? 0.28 : 0.1) : heavy ? 0.06 : 0;
}
