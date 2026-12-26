// ============================================================
// GREYZONE — first-person melee animation player (近接武器の動き).
// The hand leads and the weapon follows it. Every weapon has its own clips (melee-sets.js): draw, guard, run, fidget, light
// combo, heavy, inspect. A clip is a set of tracks over 0..1:
//   w   grip frame in view space: [t, x, y, z, blade dir, edge dir]          l   off hand: [t, x, y, z, finger dir, palm dir]
//   la  how firmly the off hand is on the weapon (0..1), on = which hold      rs / ls  hands sliding along the haft (m)
//   sp  weapon turning in the hand: [t, about x, about z, dx, dy, dz]          rf / lf  finger sets from a time on
//   fold  butterfly knife: [t, blade on the held handle, loose handle on the blade] (0 open … π shut; past the ends = against the stop, hard)
//   air / airK  the weapon let go of: its own path [t, x, y, z, blade dir, edge dir], and how far it is out of the hand (0..1)
//   cam camera turn (pitch, yaw, roll; picture only)                          body  shoulder shift       trail [from, to]
// Changing clip never jumps: what the pose was minus what it should be is carried over and bled off by a critically damped
// spring, so combos, cancels and button mashing flow. The wrist has limits; when a pose asks for more the hand gives.
// Contact is at the frame player.js deals the damage: progress 0.34 (light), 0.357 (third hit on), 0.526 (heavy), 0.589 (chop).
// ============================================================
import { GLOW } from './blade-finish.js';
import * as THREE from 'three';
import { clamp, damp } from './utils.js';
import { sample, seg, smooth, runStep } from './motion.js';
import { WRIST, SHOULDER, holdOf, onto, newHold, handQ } from './arm-rig.js';
import { POSES, FINGERS } from './arm-poses.js';
import { fitted } from './gun-hands.js';
import { SETS } from './melee-sets.js';
import { medHands, medProps, medSolve, medOn, medCam } from './med-hands.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const _x = new V3(), _y = new V3(), _z = new V3(), _m = new THREE.Matrix4(), _v = new V3(), _v2 = new V3(), _v3 = new V3(), _q = new Q4(), _q2 = new Q4(), _q3 = new Q4(), _e = new THREE.Euler(), _s = [];
const PALM = { l: new V3(0.018, 0, -0.062), r: new V3(-0.018, 0, -0.062) };

/** Orientation from blade and edge directions (weapon -Z / -Y). */
export function bladeQ(bx, by, bz, ex, ey, ez, out = new Q4()) {
  _z.set(-bx, -by, -bz).normalize(); _y.set(-ex, -ey, -ez); _y.addScaledVector(_z, -_y.dot(_z)).normalize(); _x.crossVectors(_y, _z);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/** Edge direction that leaves the wrist relaxed for a hand at p with the blade along b: away from the forearm. */
export function easyEdge(p, b) {
  const S = SHOULDER.r, w = p.clone().sub(S), d = Math.min(w.length(), 0.59), dir = w.normalize(), a = (0.0149 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, 0.0961 - a * a));
  const pole = new V3(0.55, -1, 0.15).normalize(); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const f = dir.clone().multiplyScalar(a - d).addScaledVector(pole, h).normalize();
  return f.addScaledVector(b, -f.dot(b)).negate().normalize();
}
/** Orientation of one w key. */
export const compileKey = (k) => bladeQ(...k.slice(4, 7), ...(k.length < 10 ? easyEdge(new V3(k[1], k[2], k[3]), new V3(k[4], k[5], k[6]).normalize()).toArray() : k.slice(7, 10)));
export const sampleAt = (K, t) => sample(K, t, []);
/** Direction keys → [t, x, y, z, qx, qy, qz, qw], neighbouring quaternions on the same side. Edge left out = relaxed wrist. */
export function compile(keys, hand) {
  if (!keys) return null;
  const out = []; let p = null;
  for (const k of keys) {
    const q = hand ? handQ(...k.slice(4, 10), hand === 'l') : compileKey(k), pos = new V3(k[1], k[2], k[3]);
    if (hand) pos.sub(_v.copy(PALM[hand]).applyQuaternion(q));
    if (p && p.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    p = q.clone(); out.push([k[0], pos.x, pos.y, pos.z, q.x, q.y, q.z, q.w]);
  }
  return out;
}
const _done = new Map();
/** Compiled copy of a weapon's clips. */
export function motionSet(name) {
  if (_done.has(name)) return _done.get(name);
  const S = SETS[name] || SETS.knife, C = { ...S };
  const clip = (c) => c && { ...c, w: compile(c.w), l: compile(c.l, 'l'), air: compile(c.air) };
  for (const n of ['idle', 'run', 'draw', 'heavy', 'inspect', 'fidget']) C[n] = clip(S[n]);
  C.light = S.light.map(clip); C.alt = clip(S.alt);
  _done.set(name, C);
  return C;
}
/** Tuning tools: drop the compiled copies after editing SETS. */
export const recompile = () => _done.clear();

export const at = (K, t, H) => { sample(K, t, _s); H.p.set(_s[0], _s[1], _s[2]); H.q.set(_s[3], _s[4], _s[5], _s[6]).normalize(); return H; };
const named = (E, t, dflt) => { let r = dflt; if (E) for (const [a, n] of E) if (t >= a) r = n; return r; };

/** Leftover of the previous pose, dying away without a jump in place or speed. */
const WIDE = [-0.10, -0.12, -0.16, 0.12, 0.10];      // the thumb out of the way of a handle that is on its way in
export class Carry {
  constructor() { this.p = new V3(); this.pv = new V3(); this.r = new V3(); this.rv = new V3(); this.lastP = new V3(); this.lastQ = new Q4(); this.vp = new V3(); this.vr = new V3(); this.y = 30; this.on = false; }
  /** target jumped: remember the difference to what was shown. T = seconds to settle. */
  start(H, T) {
    if (!this.on) return;
    this.y = 5.6 / T; this.p.copy(this.lastP).sub(H.p); this.pv.copy(this.vp).multiplyScalar(0.55).clampLength(0, 2.2);
    _q.copy(this.lastQ).multiply(_q2.copy(H.q).invert()); toRot(_q, this.r); this.rv.copy(this.vr).multiplyScalar(0.45).clampLength(0, 9);
  }
  apply(H, dt) {
    const e = Math.exp(-this.y * dt);
    for (const [x, v] of [[this.p, this.pv], [this.r, this.rv]]) { _v.copy(x).multiplyScalar(this.y).add(v); _v2.copy(_v).multiplyScalar(dt); x.add(_v2).multiplyScalar(e); v.addScaledVector(_v2, -this.y).multiplyScalar(e); }
    H.p.add(this.p); const a = this.r.length(); if (a > 1e-5) H.q.premultiply(_q.setFromAxisAngle(_v.copy(this.r).multiplyScalar(1 / a), a));
    if (this.on && dt > 0) {
      this.vp.lerp(_v.copy(H.p).sub(this.lastP).multiplyScalar(1 / dt), 0.6);
      _q.copy(H.q).multiply(_q2.copy(this.lastQ).invert()); this.vr.lerp(toRot(_q, _v).multiplyScalar(1 / dt), 0.6);
    }
    this.lastP.copy(H.p); this.lastQ.copy(H.q); this.on = true;
    return H;
  }
}
function toRot(q, out) {
  const s = q.w < 0 ? -1 : 1, w = clamp(q.w * s, -1, 1), a = 2 * Math.acos(w), k = Math.sqrt(Math.max(0, 1 - w * w));
  return k < 1e-6 ? out.set(0, 0, 0) : out.set(q.x, q.y, q.z).multiplyScalar(s * a / k);
}
/** Where the skin of the thing that was stabbed runs through the blade: what lies beyond is not drawn. Far away while nothing is stabbed. */
const SKIN = new THREE.Plane(new V3(0, 0, 1), 1e6), OPEN = [SKIN];
const SMEAR = [];
const FEEL = { push: 0.006, freq: 62, die: 16 };
const lerpH = (A, B, k) => { A.p.lerp(B.p, k); A.q.slerp(B.q, k); return A; };

const open = (o) => { if (o.isMesh) for (const m of [o.material].flat()) if (!m.isShaderMaterial) m.clippingPlanes = OPEN; };
export class MeleeRig {
  constructor(vm, def) {
    this.vm = vm; this.def = def; this.snapT = 9; this.snapAx = new V3(); this.landed = -1; this.gun = vm.gun; this.holder = vm.holder; this.R = vm.armR; this.L = vm.armL;
    this.set = motionSet(def.motion || def.model);
    this.t = 0; this.id = 'draw'; this.swings = 0; this.k0 = -1; this.trail = 0; this.lower = 0; this.fidgetIn = this._next(); this.la = 0; this.rs = 0; this.ls = 0; this.hitT = -1;
    this.G = newHold(); this.H = newHold(); this.F = newHold(); this.tmp = newHold(); this.W = newHold();
    this.cG = new Carry(); this.cL = new Carry(); this.give = new Q4(); this.shift = new V3(); this.shiftL = new V3(); this.camT = [0, 0, 0]; this.runK = 0;
    this.sp = [0, 0, 0, 0, 0]; this.spOff = [0, 0, 0, 0, 0];
    const key = 'b:' + (def.motion || def.model);
    this.grip = fitted(key) || fitted('b:' + def.model) || { ...holdOf({ ...POSES[this.set.grip || 'r_hammer'], ...(this.set.gripRule || {}) }), f: POSES[this.set.grip || 'r_hammer'].f };
    if (this.set.fingers && typeof this.grip.f === 'object') this.grip = { ...this.grip, f: { ...this.grip.f, ...this.set.fingers } };      // corrected by eye on top of the fitted hold: the last joints of the thumb go round the handle instead of lying off it
    if (this.set.gripRoll) { const q = new Q4().setFromAxisAngle(new V3(0, 0, 1), this.set.gripRoll); this.grip = { ...this.grip, p: this.grip.p.clone().applyQuaternion(q), q: q.multiply(this.grip.q) }; }      // the hand set round the haft, so that its fingers close on the side one sees
    this.offs = {};
    for (const [n, o] of Object.entries(this.set.off || {})) {
      const f = fitted(`${key}:${n}`);
      if (f) this.offs[n] = f;
      else if (o.pose) { const h = holdOf({ ...POSES[o.pose], ...o }, true); h.p.add(_v.set(...(o.at || [0, 0, 0]))); this.offs[n] = { p: h.p, q: h.q, f: o.f || POSES[o.pose].f }; }
      else { const q = handQ(...o.hand.slice(3), true); this.offs[n] = { p: new V3(...o.hand.slice(0, 3)).sub(_v.copy(PALM.l).applyQuaternion(q)), q, f: o.f || 'press' }; }
    }
    this.fold = vm.gun.fold || null; this.fo = [0, 0]; this.foOff = [0, 0]; this.foV = [0, 0]; this.foAt = [0, 0]; this.foB = [null, null]; this.airK = 0; this.A = newHold(); this.A2 = newHold(); this.lt = { a: 0.6, v: 0, p: new V3(), u: new V3(), g: new V3(0, -9.8, 0), on: false };
    this.pivot = new V3(...(this.set.pivot || [0, 0, 0]));
    SKIN.constant = 1e6; this.inK = -1; this.gun.group.traverse(open);
    if (this.R) { this.holder.add(this.R, this.L); this.R.visible = this.L.visible = true; this.R.fresh = this.L.fresh = true; this.R.swivel = this.L.swivel = null; }
  }
  /** The surfaces were changed for finer ones while the weapon was in hand (weapons.js sharpenBlade). */
  dressed(L) { L.forEach(open); for (const g of this.smear || []) g.removeFromParent(); this.smear = null; }
  _next() { const f = this.set?.fidget?.every || [8, 14]; return f[0] + Math.random() * (f[1] - f[0]); }

  /** The swing met something: freeze for a few hundredths, then catch up; hard things throw the blade back. */
  contact(what, heavy) {
    const S = this.set, h = heavy ? 1.35 : 1, hard = what === 'flesh' ? 1 : 1.15;
    this.hitDir ||= new V3(); this.hitDir.copy(this.cG.vp); const hv = this.hitDir.length(); if (hv > 0.2) this.hitDir.multiplyScalar(1 / hv); else this.hitDir.set(0, 0, -1); this.hitHard = what === 'flesh' ? 0 : 1; this.hitQ = heavy ? 1.35 : 1;
    this.inK = what === 'flesh' && this.stabs ? 0 : -1; this.hitT = 0; this.hitStop = (S.stop || 0.035) * h * hard; this.hitBack = what === 'wall' ? 0.05 : what === 'armor' ? 0.028 : 0;
    this.jolt = (heavy ? 1 : 0.55) * (what === 'flesh' ? 0.7 : 1); this.punch = (S.punch || 1) * Math.PI / 180 * (heavy ? 1.3 : 1) * hard;
  }

  /** The clip of the blow (alt: the opener of every second time round the combo) and the progress at which it lands (player.js). */
  _clip(s) { const S = this.set; return s.heavy ? S.heavy : !s.combo && (s.round || 0) % 2 && S.alt ? S.alt : S.light[(s.combo || 0) % S.light.length]; }
  _hit(s) { return this._clip(s).k || (s.heavy ? (this.def.chop ? 0.589 : 0.526) : (s.combo || 0) >= 2 ? 0.357 : 0.34); }

  /** The fist shuts hard round the blow: from two frames before it lands to four after (60 fps), 0..1. */
  _clench(s) { const f = (s.swing - this._hit(s)) * (this.dur || 0.5) * 60; return smooth(clamp((f + 5) / 3, 0, 1)) * (1 - smooth(clamp((f - 4) / 6, 0, 1))); }

  /** Which clip runs, and how far (0..1). */
  _state(s) {
    const S = this.set, dt = s.dt;
    if (s.swing >= 0) {
      if (this.k0 < 0 || s.swing < this.k0 - 0.02) { this.swings++; this.hitT = -1; this.t = 9; }      // (an attack out of the draw ends the draw)
      const dur = this.k0 >= 0 && s.swing > this.k0 && dt > 0 ? dt / (s.swing - this.k0) : this.dur || 0.5; this.dur = clamp(dur, 0.2, 2); this.k0 = s.swing;
      const c = this._clip(s); let k = clamp(s.swing, 0, 1); this.stabs = c.stab;
      if (this.hitT >= 0) {                              // it met something: held where it struck (told from the clock of the blow, not from the frame rate), then it catches up
        const at = this._hit(s), D = this.dur, h = this.hitStop, t = this.hitT = Math.max(0, (k - at) * D), soft = !this.hitBack, held = (u) => (soft ? 0.008 + 0.28 * u : 0.003) / D - this.hitBack * smooth(u / h);      // flesh gives way slowly, hard things throw it back
        k = t < h ? at + held(t) : k - (h / D - held(h)) * (1 - smooth(clamp((t - h) / 0.17, 0, 1)));
      }
      else {                                             // every blow stands still for about a frame as it lands, hit or miss
        const at = this._hit(s), h = 0.020 / this.dur, d = k - at; if (d > 0) k -= Math.min(d, h) * 0.85 * (1 - smooth(clamp((d - h) / (0.11 / this.dur), 0, 1)));
        if (d >= 0 && this.landed !== this.swings) { this.landed = this.swings; this.snapT = 0; this.snapAx.copy(this.cG.vr); const w = this.snapAx.length(); if (w > 0.5) this.snapAx.multiplyScalar(-1 / w); else this.snapAx.set(1, 0, 0); }
      }
      return ['s' + this.swings, c, clamp(k, 0, 1)];
    }
    this.k0 = -1;
    if (s.inspect >= 0 && S.inspect) { this.t = 9; return ['i', S.inspect, s.inspect]; }
    if (this.t < 1 && S.draw) { this.t += dt / (S.draw.dur || 0.6); if (this.t < 1) return ['draw', S.draw, this.t]; }
    const calm = s.move < 0.2 && this.vm.sprint < 0.05 && !s.switching && !(s.stance?.crawl > 0.1);
    if (S.fidget) {
      if (this.fk >= 0) { this.fk += dt / S.fidget.dur; if (this.fk < 1 && calm) return ['f', S.fidget, this.fk]; this.fk = -1; this.fidgetIn = this._next(); }
      else if (calm && (this.fidgetIn -= dt) <= 0) this.fk = 0;
    }
    return ['idle', S.idle, 0];
  }

  update(s) {
    const vm = this.vm, S = this.set, dt = s.dt, [id, clip, k] = this._state(s), idle = S.idle, G = at(clip.w, k, this.G), F = this.F;
    const swing = s.swing >= 0, still = id === 'idle';
    this.seen = swing ? k : -1;                          // how far the blow on the screen is (it stands still for a moment as it lands)
    at(clip.l || idle.l, clip.l ? k : 0, F);
    if (swing && !clip.own) {      // the elbow leads: hand first, the blade a moment behind it, whipping up to it by the hit and running on past it
      const h = this._hit(s), d = 0.036 * seg(k, h - 0.24, h - 0.11) * (1 - seg(k, h - 0.075, h - 0.004)) - 0.022 * seg(k, h + 0.03, h + 0.09) * (1 - seg(k, h + 0.16, h + 0.30));
      if (d > 0.0005 || d < -0.0005) { sample(clip.w, clamp(k - d, 0, 1), _s); G.q.set(_s[3], _s[4], _s[5], _s[6]).normalize(); }
    }
    if (swing && clip.miss) {      // nothing stopped it: the weight carries on down past where it would have bitten
      const h = this._hit(s); this.missK = this.hitT >= 0 ? 0 : k > h + 0.004 ? 1 : 0; if (this.missK) { sample(clip.miss, k, _s); G.p.x += _s[0]; G.p.y += _s[1]; G.p.z += _s[2]; G.q.premultiply(_q.setFromAxisAngle(_v.set(1, 0, 0), _s[3])); }
    }
    if (clip.tw) {      // the wrist's own turn (rad, in the weapon's frame: x flick · y yaw · z roll): hand and weapon swing about the wrist joint
      sample(clip.tw, k, _s); _q.setFromEuler(_e.set(_s[0], _s[1], _s[2])); onto(this.grip, G.p, G.q, this.tmp); _v.copy(WRIST).applyQuaternion(this.tmp.q).add(this.tmp.p);
      _q2.copy(G.q).multiply(_q).multiply(_q3.copy(G.q).invert()); G.p.sub(_v).applyQuaternion(_q2).add(_v); G.q.premultiply(_q2).normalize();
    }
    // ---- guard → run
    this.runK = damp(this.runK, still ? clamp(vm.sprint, 0, 1) : 0, 9, dt);
    if (this.runK > 0.001 && S.run) { const r = smooth(this.runK); const h = at(S.run.w, 0, this.tmp); h.p.y += 0.014; lerpH(G, h, r); lerpH(F, at(S.run.l || idle.l, 0, this.tmp), r); }
    if (swing && S.coil && s.heavy) {      // the wind-up never stands still: it creeps on, further from where it will land, until it is let go
      const h = this._hit(s), c = S.coil * smooth(clamp(k / (h * 0.74), 0, 1)) * (1 - smooth(clamp((k - h * 0.74) / (h * 0.16), 0, 1)));
      if (c > 0.0005) { const T = at(clip.w, h, this.tmp); _q.copy(G.q).multiply(_q2.copy(T.q).invert()); toRot(_q, _v); const a = _v.length(); if (a > 0.05) G.q.premultiply(_q.setFromAxisAngle(_v.multiplyScalar(1 / a), a * c)); G.p.addScaledVector(_v2.copy(G.p).sub(T.p), c); }
    }
    const tr = clip.trail; this.trail = tr && k >= tr[0] && k <= tr[1] ? 1 : 0;
    // ---- carry over from the clip before
    if (id !== this.id) {
      const T = swing ? Math.min(0.13, 0.26 * (this.dur || 0.5)) : id === 'draw' ? 0.05 : id === 'idle' ? S.settle || 0.34 : 0.24;
      this.cG.start(G, T); this.cL.start(F, swing ? 0.16 : 0.36);
      const now = clip.sp ? sample(clip.sp, k, []) : [0, 0, 0, 0, 0]; for (let i = 0; i < 5; i++) { let d = this.sp[i] - now[i]; if (i < 2) d = Math.atan2(Math.sin(d), Math.cos(d)); this.spOff[i] = d; }
      this.id = id;
    }
    this.cG.apply(G, dt); this.cL.apply(F, dt);
    // ---- breath, steps, look lag, lean, crawl, weapon lowered (vault)
    const b = S.breathe || {}, q = swing ? 0.35 : 1, br = b.rate || 1.35, run = smooth(this.runK), mv = s.move * (s.grounded ? 1 : 0.2) * (1 - run * (1 - (S.runBob || 1))), ph = vm.bob, st = b.steps || 1;
    this.lower = damp(this.lower, (s.switching && id !== 'draw') || medOn(s.med) ? 1 : 0, 12, dt);
    this.medK = damp(this.medK || 0, medOn(s.med) ? 1 : 0, 9, dt); if (s.med && s.med.dur) this.med = s.med; const mh = this.medK > 0.02 && this.med ? medHands(this.med, this.vm.armL, s, vm.bob) : null; this.mh = mh;
    const c = s.stance ? s.stance.crawl : 0, dp = s.stance ? s.stance.dip : 0, low = this.lower;
    const stp = runStep(ph);
    const ox = vm.swayX * 1.1 + Math.sin(s.t * br * 0.5) * 0.0050 * q + Math.sin(ph) * (0.017 + 0.013 * run) * mv * st * q + s.lean * 0.012 + c * 0.03;
    const oy = vm.swayY * 1.1 + Math.sin(s.t * br) * 0.0074 * (b.amp || 1) * q - (Math.abs(Math.cos(ph)) * 0.016 * (1 - run) - (0.016 * stp.arc - 0.026 * stp.land) * run) * mv * st * q - low * 0.36 - c * 0.05 - dp * 0.12;
    const oz = Math.sin(s.t * br + 0.8) * 0.0016 * q + Math.sin(ph) * 0.030 * run * mv + low * 0.05 + c * 0.04;
    _e.set(Math.sin(s.t * br + 0.6) * 0.022 * q - low * 0.6 - c * 0.12 - dp * 0.25 + (Math.cos(ph * 2) * 0.022 * (1 - run) - (0.085 * stp.land - 0.03 * stp.arc) * run) * mv * q, vm.swayX * 1.6 + Math.sin(ph) * 0.05 * run * mv + c * 0.2, -vm.swayX * 1.8 + Math.sin(ph + 0.35 * run) * (0.040 + 0.042 * run) * mv * q - s.lean * 0.1 + c * 0.35 + dp * 0.15);
    _q2.setFromEuler(_e); G.q.premultiply(_q2); G.p.x += ox; G.p.y += oy; G.p.z += oz;
    F.p.x += ox * 0.8 - Math.sin(ph) * 0.008 * mv; F.p.y += oy * 0.9; F.p.z += oz * 0.6 - Math.sin(ph) * 0.05 * run * mv; F.p.y += Math.max(0, -Math.sin(ph - 0.35)) * 0.105 * run * mv; F.p.x += Math.max(0, -Math.sin(ph - 0.35)) * 0.03 * run * mv; F.q.premultiply(_q.set(0, 0, 0, 1).slerp(_q2, 0.7));
    if (this.snapT < 0.4) {                              // the wrist folds back as the weight arrives, then lets go
      this.snapT += dt; const a = (this.hitT >= 0 ? 0.20 : 0.11) * (s.heavy ? 1.2 : 1) * (this.set.weight || 1) * smooth(clamp(this.snapT / 0.035, 0, 1)) * Math.exp(-Math.max(0, this.snapT - 0.035) * 13); G.q.premultiply(_q.setFromAxisAngle(this.snapAx, a));
    }
    if (this.hitT >= 0 && this.hitT < 0.7) this._feel(G);
    if (this.fold) this._recoil(G, dt);
    // ---- weapon turning in the hand, hands sliding on the haft
    const P = clip.sp ? sample(clip.sp, k, this.sp) : this.sp.fill(0), f = Math.exp(-(swing ? 26 : 14) * dt);
    for (let i = 0; i < 5; i++) { this.spOff[i] *= f; P[i] += this.spOff[i]; }
    if (this.fold) this._fold(clip, k, id, dt, swing);
    if (clip.air) { at(clip.air, k, this.A); this.airK = clamp(sample(clip.airK, k, _s)[0], 0, 1); } else this.airK = 0;
    const slide = (key, now) => (clip[key] ? sample(clip[key], k, _s)[0] : idle[key] ? sample(idle[key], 0, _s)[0] : 0);
    this.rs = damp(this.rs, slide('rs'), swing ? 60 : 16, dt); this.ls = damp(this.ls, slide('ls'), swing ? 60 : 16, dt);
    const on = clip.la ? sample(clip.la, k, _s)[0] : still || !clip.l ? (idle.la ? idle.la[0][1] : 0) : 0;
    this.la = this.la + clamp(on - this.la, -dt * 9, dt * 11);
    if (clip.body) { sample(clip.body, k, _s); _v.set(_s[0], _s[1], _s[2]); } else _v.set(0, 0, 0);
    this.shift.lerp(_v, 1 - Math.exp(-(clip.own ? 60 : 18) * dt));
    if (clip.bodyL) { sample(clip.bodyL, k, _s); this.shiftL.lerp(_v.set(_s[0], _s[1], _s[2]), 1 - Math.exp(-60 * dt)); } else this.shiftL.set(this.shift.x, this.shift.y, this.shift.z * -0.5);      // the body turns: one shoulder forward, the other back — unless a two-handed blow says otherwise
    this._pose(s, G, F, P, clip, k, still && this.runK > 0.4 && S.run?.lf ? S.run : still || !clip.l ? idle : clip);
    // ---- camera, trail, glow
    if (clip.cam) sample(clip.cam, k, this.camT); else this.camT.fill(0);
    if (this.mh) { const c = medCam(this.med, this.mc ||= [0, 0, 0]); for (let i = 0; i < 3; i++) this.camT[i] += c[i] * this.medK; }
    const cr = 1 - Math.exp(-24 * dt), J = this.hitT >= 0 && this.hitT < 0.4 ? this.punch * smooth(clamp(this.hitT / 0.022, 0, 1)) * Math.exp(-Math.max(0, this.hitT - 0.022) * 11) : 0, C = this.camS ||= vm.cam.clone();      // the blow is felt in the neck: sharp, then it swims back
    C.x += (this.camT[0] - C.x) * cr; C.y += (this.camT[1] - C.y) * cr; C.z += (this.camT[2] - C.z) * cr; vm.cam.set(C.x - J, C.y + J * 0.25, C.z + J * 0.55);
    this._glow(s, id, k, clip);
  }

  /** Which way the edge runs across the picture as it lands (x right, y up; a thrust: next to nothing) — what it flings goes the same way. */
  stroke(s) {
    const c = this._clip(s), h = this._hit(s), L = 0.20, a = at(c.w, Math.max(0, h - 0.03), this.tmp); _v.set(0, 0, -L).applyQuaternion(a.q).add(a.p); const x = _v.x, y = _v.y, z = _v.z;
    const b = at(c.w, h, this.tmp); _v.set(0, 0, -L).applyQuaternion(b.q).add(b.p); const dx = _v.x - x, dy = _v.y - y, n = Math.hypot(dx, dy, _v.z - z) || 1, k = (this.set.feel?.fling ?? 1) / n;
    return [dx * k, dy * k];
  }

  /** Where the blow that lands now meets its target, on the screen (-1..1 both ways): the edge a third of the way in, for a thrust the place where the blade goes through the skin. */
  bite(s) {
    const c = this._clip(s), h = this._hit(s), G = at(c.w, h, this.F2 ||= newHold()), air = this.airK, cam = this.vm.lens; if (!cam || !this.gun.tipBase) return null; this.airK = 0;
    const W = this._held(G, c.sp ? sample(c.sp, h, []) : [0, 0, 0, 0, 0], this.F3 ||= newHold()); this.airK = air;
    const p = this.gun.muzzle.position.clone().lerp(this.gun.tipBase.position, this.def.chop ? 0 : c.stab ? 0.42 : 0.3).applyQuaternion(W.q).add(W.p).applyMatrix4(this.vm.root.matrixWorld).project(cam); return [clamp(p.x, -0.5, 0.5), clamp(p.y, -0.6, 0.5)];
  }
  /** A thrust goes in: within two frames more than a third of the blade is behind the skin, stays there while the hand holds, and comes out through the same place. */
  _skin(dt) {
    if (this.inK < 0) return; const t = this.inK += dt, g = this.gun, a = _v.copy(g.muzzle.position).applyMatrix4(g.group.matrixWorld), b = _v2.copy(g.tipBase.position).applyMatrix4(g.group.matrixWorld);
    if (t < 0.085) { const f = 0.20 + 0.26 * smooth(clamp(t / 0.034, 0, 1)), d = _v3.copy(b).sub(a); a.addScaledVector(d, f); d.normalize().multiplyScalar(0.7); d.z += 0.3; SKIN.setFromNormalAndCoplanarPoint(d.normalize(), a); }
    else if (t > 0.40 || SKIN.distanceToPoint(a) > 0) { this.inK = -1; SKIN.constant = 1e6; }
  }

  /** What the weapon does in the thing it struck (melee-sets.js: feel): it is carried on a little, stands there, comes loose in its own way — and every weight has its own tremble. */
  _feel(G) {
    const B = this.set.feel || FEEL, t = this.hitT, h = this.hitStop, q = this.hitQ, soft = this.hitHard ? 0.25 : 1, off = h * (B.stay || 1);
    const hold = smooth(clamp(t / Math.max(0.018, h * 0.7), 0, 1)) * (1 - smooth(clamp((t - off) / 0.11, 0, 1))), free = smooth(clamp((t - off * 0.85) / 0.05, 0, 1)) * Math.exp(-Math.max(0, t - off * 0.85 - 0.05) * (B.back || 11));
    G.p.addScaledVector(this.hitDir, (B.push || 0) * hold * q * soft); G.p.y -= (B.sink || 0) * hold * q * soft;
    if (B.pull) G.p.addScaledVector(_v.set(0, 0, 1).applyQuaternion(G.q), B.pull * free * q);      // drawn out along its own length
    const lever = (B.lever || 0) * free * q, twist = (B.twist || 0) * (0.35 * hold + free) * q;
    if (lever || twist) G.q.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), lever)).multiply(_q2.setFromAxisAngle(_v.set(0, 0, 1), twist));
    const j = this.jolt * (B.amp ?? 1) * Math.exp(-t * (B.die || 16)) * Math.sin(t * (B.freq || 62)), J = B.dir || [0.4, 0.5, 0.6];
    G.p.x += j * 0.010 * J[0]; G.p.y += j * 0.010 * J[1]; G.p.z += j * 0.010 * J[2]; G.q.premultiply(_q.setFromAxisAngle(_v.set(0.6, 0.3, 1).normalize(), j * (B.rock ?? 0.03)));
  }

  /** Butterfly knife: the fingers do the work. A new hold is taken up one finger after another — each lets go, reaches and shuts, the little one first (on the way back the forefinger first) —
   *  and the three that are free open before the loose handle comes by and shut behind it, again from the little finger up. */
  _fingers(R, rf, clip, k, dt) {
    const N = this.fg ||= { now: rf, t: 99, from: null, o: [0, 0, 0] }, T = R.tgt; if (rf !== N.now) { N.now = rf; N.t = 0; N.from = Object.fromEntries(Object.entries(R.cur).map(([d, a]) => [d, a.slice()])); }
    N.t += dt * 60; const n = 60 * (clip.dur || this.dur || 0.5);
    if (rf && clip.fold) for (let j = 0; j < 3; j++) {      // j: middle, ring, little finger
      let o = 0; const ahead = 4 + 0.6 * j, after = 4.5 - 1.5 * j; for (let f = -after; f <= ahead; f += 1) {
        const a = clamp(sample(clip.fold, clamp(k + f / n, 0, 1), _s)[1], 0, Math.PI), b = clamp(sample(clip.fold, clamp(k + (f - 1) / n, 0, 1), _s)[1], 0, Math.PI), c = (1 - smooth(clamp((Math.min(a, b) - 0.35) / 0.75, 0, 1))) * smooth(clamp((Math.abs(a - b) * 60 - 4) / 6, 0, 1)); if (c > o) o = c;
      }
      const d = ['middle', 'ring', 'pinky'][j]; T[d][1] -= 0.44 * o; T[d][2] -= 0.36 * o; if (!j) { T.index[2] -= 0.12 * o; T.thumb[3] += 0.08 * o; }
    }
    if (N.t < 14 && N.from) for (const [d, a, b] of [['pinky', 0, 6], ['ring', 1.6, 4.4], ['middle', 3.2, 2.8], ['index', 5.0, 0], ['thumb', 3.6, 7.0]]) {
      const w = smooth(clamp((N.t - (rf ? a : b)) / 5, 0, 1)), up = Math.sin(Math.PI * w) * (d === 'thumb' ? 0.16 : 0.5); T[d].forEach((x, i, A) => { A[i] = N.from[d][i] + (x - N.from[d][i]) * w; }); if (d === 'thumb') T[d][3] -= up; else { T[d][1] -= up; T[d][2] -= 0.7 * up; }
    }
  }

  /** A handle comes into the hand: clip.take = { from, at, f: [[finger, frames after it lies in the palm]] }. From `from` on the fingers named stand open round the place where it will lie;
   *  at `at` it is there, and they shut on it one after the other. */
  _take(R, clip, k) {
    const { from, at: seat, f, wide = 0.8 } = clip.take, n = 60 * (clip.dur || this.dur || 0.5), u = (k - seat) * n, T = R.tgt, g = this.grip.f; if (k < from || u > 12) return false;
    const v = smooth(clamp((k - from) * n / 5, 0, 1));
    for (const [d, late] of f) {
      const w = smooth(clamp((u - late) / 2.6, 0, 1)), th = d === 'thumb', A = T[d], G = g[d];
      for (let i = 0; i < A.length; i++) { const open = th ? G[i] + (WIDE[i] - G[i]) * wide : Math.max(i ? 0.12 : -0.3, G[i] - [0, 0.86, 0.72, 0.30][i]); A[i] = u < 0 ? A[i] + (open - A[i]) * v : open + (A[i] - open) * w; }
    }
    return true;
  }

  /** Butterfly knife: the hand feels the loose handle. The wrist runs against its swing, dips as it comes home, and gives under a knife caught out of the air. */
  _recoil(G, dt) {
    const R = this.rc ||= { a: 0, v: 0, y: 0, vy: 0, air: 0 }; if (dt <= 0) return;
    const caught = R.air > 0.5 && this.airK <= 0.5; R.air = this.airK; if (caught) R.vy -= 0.62;
    if (this.clk) { R.v += clamp(this.clk, -60, 60) * 0.045; this.clk = 0; }
    const want = -clamp(this.foV[1] * 0.0056, -0.165, 0.165) * (1 - this.airK), n = 3, d = Math.min(dt, 0.034) / n;
    for (let i = 0; i < n; i++) { R.v += ((want - R.a) * 900 - 26 * R.v) * d; R.a += R.v * d; R.vy += (-R.y * 420 - 24 * R.vy) * d; R.y += R.vy * d; }
    G.p.y += R.y;
    if (Math.abs(R.a) > 1e-4) {      // about the wrist joint, hand and knife together
      onto(this.grip, G.p, G.q, this.tmp); _v.copy(WRIST).applyQuaternion(this.tmp.q).add(this.tmp.p); _v2.set(1, 0, 0).applyQuaternion(G.q); _q2.setFromAxisAngle(_v2, clamp(R.a, -0.24, 0.24));
      G.p.sub(_v).applyQuaternion(_q2).add(_v); G.q.premultiply(_q2);
    }
  }

  /** Hands on the frame G (view space), weapon in the hand. */
  _pose(s, G, F, P, clip, k, offClip) {
    const gun = this.gun, R = this.R, L = this.L, H = this.H, dt = s.dt, W = this.W;
    if (R) {
      onto(this.grip, G.p, G.q, H);
      if (this.rs) H.p.add(_v.set(0, 0, this.rs).applyQuaternion(G.q));
      R.begin(H, this.grip.f); const rf = named(clip.rf, k, null); if (rf) R.mix(null, 0, rf, 1); if (this.fold) this._fingers(R, rf, clip, k, dt); const tk = clip.take && this._take(R, clip, k);
      const mk = this.mh ? smooth(this.medK) : 0; if (mk) R.mix(this.mh.R, mk, this.mh.rf, mk);      // a medicine in the hand: before end(), which moves the fingers
      const swinging = s.swing >= 0; const w0 = this.handQ0 ||= new Q4().copy(H.q), wx = dt > 0 ? toRot(_q.copy(w0).invert().multiply(H.q), _v).x / dt : 0; w0.copy(H.q);
      R.end(dt, { squeeze: mk ? this.mh.squeeze * mk : swinging && !rf ? 1 : 0, rate: tk ? 90 : rf ? 48 : 30, clench: swinging && !rf ? this._clench(s) : 0, ripple: tk ? 0 : this.fold && !(clip.air && swinging) ? 0.3 : 1, drag: rf && !tk ? clamp(wx, -16, 16) : 0 });      // (a hand that lets the knife play does not clench)
      if (this.mh) { medSolve(R, this.vm.root, dt, mk, this.med.kind); this.give.identity(); }
      else R.solve(this.vm.root, { swivel: true, dt, give: this.give, shift: this.shift, free: clip.free ? sample(clip.free, k, _s)[0] : 0 });
      if (this.give.w < 0.99999) {                    // the wrist gives: hand and weapon turn about it
        _v.copy(WRIST).applyQuaternion(H.q).add(H.p);
        _q.copy(H.q).invert(); H.q.multiply(this.give); H.p.copy(_v).sub(_v2.copy(WRIST).applyQuaternion(H.q));
        _q2.copy(H.q).multiply(_q);                    // the same turn in view space
        G.p.sub(_v).applyQuaternion(_q2).add(_v); G.q.premultiply(_q2);
        R.at.p.copy(H.p); R.at.q.copy(H.q); R.hand.matrix.compose(H.p, H.q, _v.set(1, 1, 1)); R.hand.matrixWorldNeedsUpdate = true;
      }
    }
    this._held(G, P, W);
    // in-between poses for the ribbon while the blade runs round (the sub-frame arc)
    const L0 = this.last || (this.last = { p: new V3(), q: new Q4(), sp: [0, 0, 0, 0, 0], on: false }), turn = Math.max(Math.abs(P[0] - L0.sp[0]), L0.q.angleTo(G.q) * 1.5);
    this.path = null;
    this.trailN = this.trail ? 3 : Math.max(0, (this.trailN || 0) - 1);
    if (this.trailN && L0.on && turn > 0.3 && turn < 9) {
      const n = Math.min(12, Math.ceil(turn / 0.3)); this.path = [];
      for (let i = 1; i <= n; i++) { const t = i / n, g = this.tmp; g.p.lerpVectors(L0.p, G.p, t); g.q.slerpQuaternions(L0.q, G.q, t); this.path.push(this._held(g, P.map((x, j) => L0.sp[j] + (x - L0.sp[j]) * t), newHold())); }
    }
    L0.p.copy(G.p); L0.q.copy(G.q); for (let i = 0; i < 5; i++) L0.sp[i] = P[i]; L0.on = true;
    gun.group.position.copy(W.p); gun.group.quaternion.copy(W.q);
    if (this.inK >= 0) { gun.group.updateWorldMatrix(true, false); this._skin(dt); }
    if (this.fold) this._latch(dt);
    if (L) {
      const idle = this.set.idle, name = clip.on || idle.on, o = name && this.offs[name];
      L.begin(F, named(offClip.lf, k, idle.lf ? idle.lf[0][1] : 'guard'));
      if (o && this.la > 0.001) {
        const h = this.tmp; h.p.copy(o.p); h.q.copy(o.q); h.p.z += this.ls; onto(h, G.p, G.q, h);
        const w = smooth(this.la); L.mix(h, w, o.f, seg(this.la, 0.55, 1));
      }
      if (this.mh) { const mk = smooth(this.medK); L.mix(this.mh.L, mk, this.mh.lf, mk); }
      L.end(dt, { rate: 26, squeeze: s.swing >= 0 && this.la > 0.5 ? 1 : 0, clench: s.swing >= 0 && this.la > 0.5 ? this._clench(s) : 0, loose: (1 - this.la) * (1 - this.medK) * (s.swing >= 0 ? 0.3 : 1) });
      L.visible = L.at.p.y > -0.62; if (L.visible) if (this.mh) medSolve(L, this.vm.root, dt, smooth(this.medK), this.med.kind); else L.solve(this.vm.root, { swivel: true, dt, shift: clip.own ? this.shiftL : this.shift });
      medProps(this.mh ? this.med : null, R, L, smooth(this.medK));
    }
  }

  /** Weapon in the grip frame G with its own turn P about the pivot (ring, guard) → W. */
  _held(G, P, W) {
    if (this.airK > 0) { this.A2.p.copy(G.p); this.A2.q.copy(G.q); G = lerpH(this.A2, this.A, this.airK); }
    _q.setFromAxisAngle(_v.set(1, 0, 0), P[0]).multiply(_q2.setFromAxisAngle(_v.set(0, 0, 1), P[1]));
    const clr = this.set.clear; if (clr) {      // on the ring: once it is loose the knife rides out on the finger and leans away, clear of palm and cuff
      const k = smooth(clamp((Math.abs(Math.atan2(Math.sin(P[0]), Math.cos(P[0]))) - (clr.axis ? 0.05 : 0.25)) / (clr.axis ? 0.45 : 0.75), 0, 1)); if (k > 0) if (clr.axis) _q.premultiply(_q2.identity().slerp(_q3.setFromUnitVectors(_v.set(1, 0, 0), _v2.set(...clr.axis).normalize()), k)); else _q.multiply(_q2.setFromAxisAngle(_v.set(0, 1, 0), clr[1] * k));
      _v.copy(this.pivot).sub(_v2.copy(this.pivot).applyQuaternion(_q)); if (clr.axis) _v.addScaledVector(_v2.set(...clr.out), k); else _v.x += clr[0] * k;
    } else _v.copy(this.pivot).sub(_v2.copy(this.pivot).applyQuaternion(_q));
    _v.x += P[2]; _v.y += P[3]; _v.z += P[4];
    const rg = this.set.regrip; if (rg && P[1]) { const k = clamp(Math.abs(P[1]) / 0.75, 0, 1); _q2.identity().slerp(_q3.set(...rg.q), k); _v.applyQuaternion(_q2).addScaledVector(_v2.set(...rg.p), k); _q.premultiply(_q2); }      // out of the palm and between thumb and forefinger
    W.p.copy(G.p).add(_v.applyQuaternion(G.q)); W.q.copy(G.q).multiply(_q);
    return W;
  }

  /** Butterfly knife: blade and loose handle on their pins — what the clip says, what is left over from the clip before, and the rattle when one of them runs against its stop. */
  _fold(clip, k, id, dt, swing) {
    const T = clip.fold ? sample(clip.fold, k, this.ft ||= []) : (this.ft = [0, 0]), O = this.foOff, S = this.fo, J = [this.fold.blade, this.fold.bite], f = Math.exp(-(swing ? 24 : 15) * dt);
    const fresh = this.foId === undefined;      // the first frame puts the folded knife in the hand: nothing has struck anything yet
    if (id !== this.foId) { if (this.foId !== undefined) for (let i = 0; i < 2; i++) O[i] = S[i] - clamp(T[i], 0, Math.PI); this.foId = id; }
    for (let i = 0; i < 2; i++) {
      O[i] = Math.abs(O[i] * f) < 0.02 ? 0 : O[i] * f - Math.sign(O[i]) * Math.min(Math.abs(O[i] * f), 1.6 * dt); let a = clamp(T[i] + O[i], 0, Math.PI); const v = dt > 0 && !fresh ? (a - S[i]) / dt : 0, stop = a <= 0.004 ? 0 : a >= Math.PI - 0.004 ? 1 : -1;
      if (stop >= 0 && this.foAt[i] !== stop) { const u = Math.min(60, Math.max(Math.abs(v), Math.abs(this.foV[i]))); if (u > 3) { this.foB[i] = [0, Math.min(0.26, 0.05 + u * 0.005)]; this._clack(i, stop, u); } this.foAt[i] = stop; }
      else if (stop < 0 && Math.min(a, Math.PI - a) > 0.10) this.foAt[i] = -1;
      S[i] = a; this.foV[i] = v; const B = this.foB[i]; if (B && stop >= 0) { B[0] += dt; const b = B[1] * Math.exp(-13 * B[0]) * Math.abs(Math.sin(31 * B[0])); a += stop ? -b : b; if (B[0] > 0.4) this.foB[i] = null; }
      J[i].rotation.x = a;
    }
    this._smear(dt);
  }
  /** The handle that flies round leaves a thin smear behind it: three faint copies between this frame and the one before. The one that is held never does. */
  _smear(dt) {
    const J = this.fold.bite, v = this.foV[1], on = dt > 0 && Math.abs(v) > 11; if (!this.smear) {
      if (!on) return; const latch = this.fold.latch, at = latch.parent; latch.removeFromParent(); this.smear = [0.13, 0.085, 0.045].map((o, i) => { const g = J.clone(true), m = SMEAR[i] ||= new THREE.MeshStandardMaterial({ color: '#59606a', metalness: 0.55, roughness: 0.5, transparent: true, opacity: o, depthWrite: false }); g.traverse((x) => { if (x.isMesh) { x.material = m; x.castShadow = x.receiveShadow = false; x.renderOrder = 2; } }); J.parent.add(g); return g; }); at.add(latch);
    }
    for (let i = 0; i < 3; i++) { const g = this.smear[i], a = J.rotation.x - v / 60 * (i + 1) * 0.36; g.visible = on && a > 0 && a < Math.PI; g.rotation.x = a; }
  }
  /** Steel on steel: the sound comes from the picture, so it is always on time. */
  _clack(i, stop, u) { if (i) this.clk = (stop ? 1 : -1) * u; this.vm.sfx?.(i ? (stop && this.fo[0] > 3 ? 'balisong_close' : 'balisong_flip') : stop ? 'balisong_close' : 'balisong_open', { volume: Math.min(0.75, 0.25 + u * 0.012), pitch: 0.96 + Math.random() * 0.08 }); }
  /** The latch swings from the tail of the loose handle by its own weight. */
  _latch(dt) {
    const L = this.lt, J = this.fold.latch, h = J.parent; h.updateWorldMatrix(true, false); _v.copy(J.position).applyMatrix4(h.matrixWorld);
    if (L.on && dt > 0) {
      const inv = 1 / dt; _v2.copy(_v).sub(L.p).multiplyScalar(inv); L.p.copy(_v); const ax = (_v2.x - L.u.x) * inv, ay = (_v2.y - L.u.y) * inv, az = (_v2.z - L.u.z) * inv; L.u.copy(_v2);
      L.g.lerp(_v2.set(-ax * 0.5, -9.8 - ay * 0.5, -az * 0.5).clampLength(0, 55), 0.55); _v2.copy(L.g).applyQuaternion(h.getWorldQuaternion(_q).invert()); const g = Math.hypot(_v2.y, _v2.z), to = Math.atan2(-_v2.y, _v2.z), n = 3, d = Math.min(dt, 0.034) / n;
      for (let i = 0; i < n; i++) { L.v += (g / 0.016 * Math.sin(to - L.a) - 9 * L.v) * d; L.a += L.v * d; if (Math.abs(L.a) > 1.85) { L.a = Math.sign(L.a) * 1.85; L.v *= -0.3; } }
    } else { L.p.copy(_v); L.u.set(0, 0, 0); L.on = true; }
    J.rotation.x = L.a;
  }

  /** Glowing accents breathe, flare on the swing and in the inspect. */
  _glow(s, id, k, clip) {
    const g = this.gun; if (!g.glow) return;
    const k0 = g.glowK || 1.9; let f = k0 + 0.3 * k0 * Math.sin(s.t * 3.1) + (s.swing >= 0 ? 0.45 * k0 : 0);
    if (clip.glow) f *= sample(clip.glow, k, _s)[0];
    g.glow.color.set(g.glowHex || '#ff6a1a').multiplyScalar(f); GLOW.value.copy(g.glow.color).multiplyScalar(0.5);      // and what it throws on the steel beside it (blade-finish.js)
    if (g.glowLight) g.glowLight.intensity = (g.glowLight.k ?? 1) * (0.18 + 0.10 * f) * (1 - 0.90 * Math.min(1, (this.vm.root.parent?.environmentIntensity ?? 0) / 0.40));      // full in the dark, drowned by daylight
  }

  /** Weapon switched: this one drops out of sight with its own arms (0.24 s). Returns the ghost the view model keeps for that time. */
  stow() {
    const G0 = newHold(), F0 = newHold(); G0.p.copy(this.cG.lastP); G0.q.copy(this.cG.lastQ); F0.p.copy(this.cL.lastP); F0.q.copy(this.cL.lastQ);
    let t = 0; const zero = [0, 0, 0, 0, 0], tw = this.set.stowSpin || 0, shut = this.fold && { fold: this.set.stowFold }, way = this.set.stow || [0.05, -0.42, 0.7];      // stow: [right, down, tipping forward (rad)] — a claw goes down to the hip as it hangs, it does not spin
    return {
      holder: this.holder,
      away: (s) => {
        t += s.dt / 0.24; if (t >= 1) return false;
        const e = t * t * (1.6 - 0.6 * t); this.G.p.copy(G0.p); this.G.q.copy(G0.q); this.F.p.copy(F0.p); this.F.q.copy(F0.q);
        this.G.p.y += way[1] * e; this.G.p.x += way[0] * e; this.G.p.z += 0.08 * e; this.F.p.y -= 0.34 * e; this.G.q.premultiply(_q.setFromAxisAngle(_v.set(1, 0, 0), -way[2] * e));
        zero[0] = tw * smooth(t); if (shut?.fold) this._fold(shut, t, 'stow', s.dt, false);
        this._pose({ ...s, swing: -1 }, this.G, this.F, zero, this.set.idle, 0, this.set.idle);
        return true;
      },
    };
  }
}
