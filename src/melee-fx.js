// Signature effects for the purchasable melee weapons: swing trails + idle particles on the
// first-person viewmodel, and themed impact bursts in the world.
import * as THREE from 'three';
import { glowTexture } from './utils.js';
import { PUFF, WISPY } from './fx/puffs.js';
import { registerSfx } from './audio.js';

// 揚羽: steel against its stops. Stand-ins under the final names; recordings registered before this (audio.js) win.
const clink = (f, d, g, n = 1) => ({ prio: 3, reverb: 0.05, gain: 0.8, vary: 0.07, fn(v, t, p) { for (let i = 0; i < n; i++) { const s = t + i * 0.038, k = i ? 0.55 : 1; v.nb(s, { type: 'highpass', f: 5200 * p, a: 0.0004, d: 0.010, g: 0.40 * g * k }); v.tone(s, { type: 'triangle', f: f * p, f2: f * 0.985 * p, a: 0.0004, d, g: 0.20 * g * k }); v.tone(s, { f: f * 2.76 * p, f2: f * 2.72 * p, a: 0.0003, d: d * 0.6, g: 0.11 * g * k }); v.tone(s, { f: f * 5.40 * p, f2: f * 5.3 * p, a: 0.0002, d: d * 0.3, g: 0.05 * g * k }); } } });
registerSfx('balisong_open', clink(2350, 0.075, 1, 2)); registerSfx('balisong_flip', clink(2900, 0.050, 0.8)); registerSfx('balisong_close', clink(1750, 0.060, 1.1, 2));

const rnd = (a, b) => a + Math.random() * (b - a);

/**
 * Per-model look. trail = swing ribbon colour, glow = accent/edge glow colour (viewmodel),
 * idle = particle style around the blade, hit = world impact style.
 */
export const MELEE_FX = {
  karambit: { name: '紅爪', trail: '#ff1e3c', glow: '#ff2a44', glowK: 1.5, idle: 'mote', rate: 1.6, hit: 'crimson' },
  tanto: { name: '紫電', trail: '#a46bff', glow: '#9b5cff', glowK: 1.6, idle: 'spark', rate: 9, hit: 'arc' },
  bowie: { name: '金鷲', trail: '#ffc24a', glow: '#ffbe40', glowK: 1.5, idle: 'glint', rate: 0.6, hit: 'gold' },
  machete: { name: '旋風', trail: '#9cf4ff', glow: '#7ff0ff', glowK: 1.35, idle: 'wind', rate: 6, hit: 'gust' },
  tomahawk: { name: '烈火', trail: '#ff7a24', glow: '#ff6a1a', glowK: 1.7, idle: 'ember', rate: 8, hit: 'quake', root: 0.62 },
  hotblade: { name: '灼熱', trail: '#ff6a14', cool: '#4a0602', glow: '#ff6a1a', glowK: 1.9, idle: 'ember', rate: 14, hit: 'burn' },
  sledge: { name: '鬼哭', trail: '#ff2a12', glow: '#ff4a14', glowK: 1.35, idle: 'ember', rate: 4, hit: 'quake', root: 0.72 },
  balisong: { name: '鱗粉', trail: '#9aa6ff', glow: '#8f9cff', glowK: 1.2, rate: 0, hit: 'scales' },      // 揚羽: no glow of its own; a pinch of dust off a wing where it bites
  // boss trophies keyed by their item `motion` (they share a model kind with a buyable blade)
  tsurara: { name: '氷華', trail: '#c4ecff', glow: '#9fe4ff', glowK: 1.4, idle: 'frost', rate: 3, hit: 'shatter' },
  oboro: { name: '朧月', soft: 0.55, trail: '#d2d3dc', glow: '#a98cff', glowK: 1.5, idle: 'haze', rate: 1.6, hit: 'crescent' },
};

/** Blades without a signature: only the air they cut. */
const PLAIN = { trail: '#dfe7ea', rate: 0, soft: 0.6 };

/** MELEE_FX key for an item def: boss blades use their own `motion` entry, everything else its model kind. */
export const meleeFxKey = (def) => (def?.motion && MELEE_FX[def.motion] ? def.motion : def?.model);

const SAMPLES = 40, FINE = 3;            // poses kept, and points drawn between two of them
// across the surface the blade sweeps, from the point (0) to the root (1): [place, how much light]. The point runs fastest, so it is brightest there.
// a thin line drawn by the point, not a sheet: a third of the way in there is nothing left
const ACROSS = [[0, 0], [0.010, 0.70], [0.028, 1], [0.060, 0.48], [0.11, 0.22], [0.18, 0.09], [0.28, 0.03], [0.40, 0]];
const LIFE = 0.058, MAXTURN = Math.PI * 1.25;   // seconds (four pictures); never more than so far round
const MAXP = 90;

/** Viewmodel-space trail ribbon + idle particles for the held melee weapon. */
export class MeleeViewFX {
  constructor(scene) {
    this.scene = scene;
    // trail: a ribbon behind the outer part of the blade
    const n = SAMPLES * FINE, m = ACROSS.length, g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * m * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * m * 3), 3));
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k; idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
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
    this.points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.0075, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.points.frustumCulled = false; this.points.renderOrder = 6;
    scene.add(this.points);
    this.parts = [];
    this.acc = 0;
    this.cfg = null;
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._c = new THREE.Color();
  }

  /** gun = built model (with .muzzle at the blade tip) or null. */
  setWeapon(gun, kind) {
    this.cfg = gun ? MELEE_FX[kind] || PLAIN : null;
    this.gun = gun;
    this.samples.length = 0; this.parts.length = 0; this.cutK = 0;
    if (gun && this.cfg && !gun.tipBase) {
      gun.tipBase = new THREE.Object3D();
      gun.tipBase.position.copy(gun.muzzle.position).multiplyScalar(this.cfg.root || 0.22);
      gun.group.add(gun.tipBase);
    }
    this.trail.visible = this.points.visible = !!this.cfg;
    this.color = this.cfg ? new THREE.Color(this.cfg.trail) : null;
    if (this.color) {                                    // a hint of the weapon's colour, no neon; red-hot steel keeps its own and cools along the way
      const c = this.color, C = this.cfg; this.tail = C.cool ? new THREE.Color(C.cool) : c.clone();
      if (!C.cool) for (const x of [c, this.tail]) { const l = 0.3 * x.r + 0.59 * x.g + 0.11 * x.b; x.lerp(new THREE.Color(l, l, l), x === c ? 0.72 : 0.45); }
    }
    this.flush();
  }

  flush() {
    this.trailGeo.setDrawRange(0, 0);
    this.pGeo.setDrawRange(0, 0);
  }

  /** cutting: the fast part of a swing (melee-motion.js) — only that draws the ribbon. path: poses of the weapon since the last
   *  frame, newest last (blades turning on a finger ring cover more than a right angle per frame). */
  update(dt, s, cutting = 0, path = null) {
    const C = this.cfg;
    if (!C || !this.gun) return;
    this.gun.group.updateWorldMatrix(true, true);
    const tip = this.gun.muzzle.getWorldPosition(this._a), base = this.gun.tipBase.getWorldPosition(this._b);
    const swinging = s.swing >= 0, inspecting = s.inspect >= 0;
    // ---- trail
    const Q = this.samples; for (const q of Q) q.age += dt;
    // the jolt of a hit bends the path: older points settle into a clean arc
    for (const f of ['a', 'b']) { let p = Q[0]?.[f].clone(); for (let i = 1; i < Q.length - 1; i++) { const c = Q[i][f], o = c.clone(), n = Q[i + 1][f]; c.set(o.x * 0.5 + (p.x + n.x) * 0.25, o.y * 0.5 + (p.y + n.y) * 0.25, o.z * 0.5 + (p.z + n.z) * 0.25); p = o; } }
    this.cutK = cutting ? 1 : (this.cutK || 0) * Math.exp(-dt * 50);      // past the cut it thins out over two or three pictures, still tied to the blade
    if (this.cutK > 0.05) {
      const s = this.cutK, add = (a, b, age) => { const d = a.clone().sub(b).normalize(), o = Q[0]; Q.unshift({ a, b, d, age, s, turn: o ? o.turn + o.d.angleTo(d) : 0 }); };
      const n = path?.length || 0, M = this.gun.group.parent?.matrixWorld;
      for (let i = 0; i < n - 1; i++) { const P = path[i], at = (v) => v.clone().applyQuaternion(P.q).add(P.p).applyMatrix4(M); add(at(this.gun.muzzle.position), at(this.gun.tipBase.position), dt * (1 - (i + 1) / n)); }
      add(tip.clone(), base.clone(), 0);
    }
    while (Q.length > SAMPLES || (Q.length && (Q[Q.length - 1].age > LIFE || Q[0].turn - Q[Q.length - 1].turn > MAXTURN))) Q.pop();
    this.ribbon(Q);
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

  /** The surface the blade has just swept: full width from the root to the point, dense at the blade, gone four pictures behind it. */
  ribbon(Q) {
    const n = Q.length, m = ACROSS.length; if (n < 2) { this.trailGeo.setDrawRange(0, 0); return; }
    const P = this.trailGeo.attributes.position.array, K = this.trailGeo.attributes.color.array, c = this.color, d = this.tail, rows = (n - 1) * FINE + 1;
    const cr = (f, i, t) => { const p0 = Q[Math.max(i - 1, 0)][f], p1 = Q[i][f], p2 = Q[Math.min(i + 1, n - 1)][f], p3 = Q[Math.min(i + 2, n - 1)][f], t2 = t * t, t3 = t2 * t, v = f === 'a' ? this._a : this._b; return v.set(0, 0, 0).addScaledVector(p0, -0.5 * t + t2 - 0.5 * t3).addScaledVector(p1, 1 - 2.5 * t2 + 1.5 * t3).addScaledVector(p2, 0.5 * t + 2 * t2 - 1.5 * t3).addScaledVector(p3, -0.5 * t2 + 0.5 * t3); };
    const env = Math.min(1, (this.scene.environmentIntensity ?? 0.55) / 0.55), power = (this.cfg.soft || 1) * (this.cfg.cool ? 0.62 : 0.16 + 0.22 * env);      // steel only shows what light there is
    for (let r = 0; r < rows; r++) {
      const i = Math.min(n - 1, Math.floor(r / FINE)), t = r / FINE - i, i2 = Math.min(i + 1, n - 1), a = cr('a', i, t), b = cr('b', i, t), age = Q[i].age + (Q[i2].age - Q[i].age) * t, u = r / (rows - 1);
      const f = power * (Q[i].s + (Q[i2].s - Q[i].s) * t) * Math.max(0, 1 - age / LIFE) ** 1.3 * (1 - u) ** 0.7 * (r ? 1 : 0.35), h = Math.min(1, u * 1.5);
      for (let k = 0; k < m; k++) {
        const [w, light] = ACROSS[k], o = (r * m + k) * 3, x = w * (1 - 0.25 * u); P[o] = a.x + (b.x - a.x) * x; P[o + 1] = a.y + (b.y - a.y) * x; P[o + 2] = a.z + (b.z - a.z) * x;
        const e = f * light; K[o] = (c.r + (d.r - c.r) * h) * e; K[o + 1] = (c.g + (d.g - c.g) * h) * e; K[o + 2] = (c.b + (d.b - c.b) * h) * e;
      }
    }
    this.trailGeo.attributes.position.needsUpdate = this.trailGeo.attributes.color.needsUpdate = true;
    this.trailGeo.setDrawRange(0, (rows - 1) * (m - 1) * 6);
  }

  spawn(type, tip, base) {
    if (this.parts.length >= MAXP) return;
    const t = Math.random();
    const p = new THREE.Vector3().lerpVectors(base, tip, type === 'glint' ? 1 : t);
    const c = new THREE.Color(this.cfg.glow);
    const P = { p, v: new THREE.Vector3(), c, t: 0, life: 0.8, g: 0, drag: 1.5, flick: false };
    if (type === 'ember') { P.v.set(rnd(-0.03, 0.03), rnd(0.05, 0.14), rnd(-0.03, 0.03)); P.life = rnd(0.5, 1.1); P.g = 0.04; P.flick = true; c.multiplyScalar(rnd(1.4, 2.4)); }
    else if (type === 'spark') { P.v.set(rnd(-0.25, 0.25), rnd(-0.1, 0.25), rnd(-0.25, 0.25)); P.life = rnd(0.08, 0.22); P.drag = 6; P.flick = true; c.lerp(new THREE.Color('#ffffff'), Math.random() * 0.5).multiplyScalar(2.4); }
    else if (type === 'mote') { P.v.set(rnd(-0.02, 0.02), rnd(-0.015, 0.03), rnd(-0.02, 0.02)); P.life = rnd(0.3, 0.5); c.multiplyScalar(rnd(0.5, 0.9)); }
    else if (type === 'glint') { P.v.set(0, 0, 0); P.life = 0.10; c.lerp(new THREE.Color('#ffffff'), 0.35).multiplyScalar(1.5); }      // short: it stays in the air where the point was
    else if (type === 'frost') { P.v.set(rnd(-0.012, 0.012), rnd(-0.02, 0.004), rnd(-0.012, 0.012)); P.life = rnd(0.7, 1.3); P.g = -0.03; P.drag = 2; P.flick = Math.random() < 0.4; c.lerp(new THREE.Color('#ffffff'), rnd(0.25, 0.7)).multiplyScalar(rnd(0.35, 0.9)); }
    else if (type === 'haze') { P.v.set(rnd(-0.03, 0.03), rnd(-0.004, 0.018), rnd(-0.03, 0.03)); P.life = rnd(0.35, 0.6); P.drag = 0.8; c.multiplyScalar(rnd(0.4, 0.8)); }
    else if (type === 'wind') { P.v.set(rnd(-0.12, -0.04), rnd(-0.01, 0.03), rnd(0.02, 0.08)); P.life = rnd(0.35, 0.7); P.drag = 0.6; c.multiplyScalar(rnd(0.6, 1.2)); }
    this.parts.push(P);
  }
}

/** The hammer's head on the ground: a ring of dust running outward, chips thrown up. k = 0..1 */
export function groundSlamFX(effects, x, y, z, k, surface = 'concrete') {
  const N = effects?.norm; if (!N) return;
  const c = surface === 'metal' ? [0.40, 0.40, 0.41] : surface === 'concrete' ? [0.52, 0.50, 0.47] : [0.42, 0.35, 0.27], n = Math.round(14 + 22 * k);
  for (let i = 0; i < n; i++) { const a = (i / n + rnd(-0.02, 0.02)) * Math.PI * 2, v = rnd(1.6, 3.2) * (0.6 + 0.6 * k); N.spawn(x + Math.cos(a) * 0.08, y + 0.03, z + Math.sin(a) * 0.08, Math.cos(a) * v, rnd(0.10, 0.55), Math.sin(a) * v, ...c, 0.55, rnd(0.45, 0.95), 0.07, 0.42, 0.2, 3.4); }
  for (let i = 0; i < n * 0.6; i++) N.spawn(x, y + 0.02, z, rnd(-1.6, 1.6), rnd(1.2, 3.6) * (0.5 + 0.6 * k), rnd(-1.6, 1.6), c[0] * 0.55, c[1] * 0.55, c[2] * 0.55, 1, rnd(0.35, 0.75), 0.028, 0.02, 11, 0.5);
}

const _lp = new THREE.Vector3(), _bk = new THREE.Vector3(), _sd = new THREE.Vector3();
const ink = { crimson: [0.42, 1.3, 1.6], arc: [0.34, 6, 25], gold: [0.62, 8.2, 2.6], quake: [0.70, 5.4, 1.2], crescent: [0.26, 9, 27], burn: [1.15, 4.6, 0.7], scales: [0.22, 11.5, 22] };      // [strength, green, blue] of the sparks (red = 13)
/**
 * What the special blades throw where they bite: a handful of thin, fast sparks that fall and are gone within a quarter of a second (effects.spark),
 * chips of ice, a breath of cold or smoke. p = the point, dir = the way the blow went. Returns a camera-shake amount the caller may apply.
 */
export function meleeImpactFX(effects, p, dir, kind, heavy) {
  const C = MELEE_FX[kind]; if (!C || !effects?.spark) return 0;
  const n = heavy ? 11 : 6, back = _bk.set(-(dir?.x || 0), 0, -(dir?.z || 0)); if (back.lengthSq() < 1e-6) back.z = 1; back.normalize(); const side = _sd.set(back.z, 0, -back.x), P = effects.puffs;
  const fly = (count, wide, v0, v1, life0, life1, o = {}) => {      // out of the wound, round the way back; o.lean = the way the edge tore
    const [k, g, b] = ink[C.hit]; effects.frame(back);
    for (let i = 0; i < count * 1.5; i++) { const d = effects.cone(back, wide); if (o.lean) d.addScaledVector(side, o.lean * rnd(0.3, 1.1)); if (o.off) d.addScaledVector(back, -o.off * d.dot(back)); d.y += o.up || 0; d.normalize(); effects.spark(p, d, rnd(v0, v1), { k: k * rnd(0.36, 0.78), g, b, s: rnd(0.0030, 0.0054), s1: 0.0024, grow: 0.010, near: 0.3, life: rnd(life0, life1) }); }
  };
  const wisp = (count, c, a, s1, life, up) => { for (let i = 0; i < count; i++) P?.emit({ kind: PUFF, f0: WISPY, f1: rnd(0, 16), fps: 18, x: p.x + rnd(-0.03, 0.03), y: p.y + rnd(-0.03, 0.03), z: p.z + rnd(-0.03, 0.03), vx: back.x * 0.3 + rnd(-0.25, 0.25), vy: up + rnd(-0.1, 0.1), vz: back.z * 0.3 + rnd(-0.25, 0.25), s0: 0.03, s1: s1 * rnd(0.7, 1.2), ease: 3, r: c[0], g: c[1], b: c[2], a, life: life * rnd(0.8, 1.2), drag: 2.5, soft: 0.05, fin: 0, fout: 0.1, near: 0.25 }); };
  switch (C.hit) {
    case 'crimson': fly(n, 0.55, 2.5, 6, 0.08, 0.18, { lean: 0.9 }); break;                                    // claw: torn out to the right
    case 'scales': fly(4, 0.62, 1.2, 3.2, 0.14, 0.30, { up: 0.5 }); break;
    case 'arc': fly(n, 0.95, 2, 6.5, 0.04, 0.12); break;                                                       // a crackle, over at once
    case 'gold': fly(n, 0.75, 2, 5.5, 0.12, 0.25, { up: 0.35 }); break;
    case 'gust': wisp(heavy ? 3 : 2, [0.62, 0.64, 0.62], 0.12, 0.34, 0.20, 0.1); break;                        // only the air it moved
    case 'quake': if (kind === 'sledge') {      // blunt: the clothes give off their dust in a ring round the head, hardly a spark
      effects.frame(back); for (let i = 0, N = heavy ? 14 : 9; i < N; i++) { const a = i / N * 6.283 + rnd(-0.2, 0.2), v = rnd(1.8, 3.4), x = Math.cos(a) * v, y = Math.sin(a) * v; P?.emit({ kind: PUFF, f0: WISPY, f1: rnd(0, 16), fps: 16, x: p.x + back.x * 0.06, y: p.y, z: p.z + back.z * 0.06, vx: side.x * x + back.x * 0.6, vy: y, vz: side.z * x + back.z * 0.6, s0: 0.05, s1: rnd(0.20, 0.34), ease: 4, r: 0.40, g: 0.37, b: 0.33, a: 0.5, life: rnd(0.25, 0.45), drag: 6, soft: 0.05, fin: 0, fout: 0.12, near: 0.25 }); }
      fly(3, 0.98, 2.5, 5, 0.08, 0.16); break;
    }
    fly(n + 2, 0.98, 2.5, 7, 0.10, 0.25, { up: 0.15 }); if (heavy) wisp(3, [0.44, 0.40, 0.36], 0.22, 0.42, 0.34, 0.15); break;
    case 'shatter': {                                                                                          // chips of ice and a thin breath of cold
      effects.frame(back); const gy = effects.floorAt ? effects.floorAt(p.x + back.x * 0.3, p.y, p.z + back.z * 0.3) : -1e4;
      for (let i = 0; i < n + 12; i++) { const d = effects.cone(back, 0.9), v = rnd(1.2, 4.6), g = rnd(0.8, 1.15); effects.bits?.toss('glass', p.x, p.y, p.z, d.x * v, d.y * v + rnd(0.2, 1.4), d.z * v, rnd(0.005, 0.020), [0.70 * g, 0.86 * g, 0.98 * g], gy, rnd(8, 20)); }
      wisp(2, [0.70, 0.80, 0.86], 0.20, 0.26, 0.34, -0.15); break;
    }
    case 'crescent': fly(n, 0.45, 2, 5, 0.08, 0.16, { lean: -0.8, up: 0.2 }); break;
    case 'burn': fly(heavy ? 8 : 5, 0.95, 0.9, 3.0, 0.10, 0.22, { up: 0.2, lean: 1.6, off: 0.85 }); fly(2, 0.98, 0.8, 1.8, 0.22, 0.36, { up: 0.7, lean: 0.8, off: 0.85 }); wisp(2, [0.30, 0.28, 0.27], 0.22, 0.30, 0.45, 0.55); break;      // molten spatter and a curl of smoke
  }
  // a touch of its colour on whatever is close; held off the surface, or the light would paint the whole body
  if (C.hit !== 'gust' && C.hit !== 'shatter') effects.flashLight?.(_lp.copy(p).addScaledVector(back, 0.30).setY(p.y + 0.10), (heavy ? 0.25 : 0.13) * (C.hit === 'burn' ? 1.3 : 1), 0.034, C.glow);
  return C.hit === 'quake' ? (heavy ? 0.28 : 0.1) : heavy ? 0.06 : 0;
}
