// ============================================================
// GREYZONE — weapon inspect ("武器を眺める").
// updateInspect(): player-side state machine (start / interrupt / progress).
// inspectPose():   viewmodel-side animation, layered on top of the normal pose.
// Guns: turn to show both sides, then a quick magazine check.
// Melee: a distinct flourish per blade (karambit ring spin, knife toss,
// tanto reverse-grip flip, bowie twirl, machete/tomahawk shoulder rest,
// hotblade raised vertical while the molten edge flares).
// ============================================================
import * as THREE from 'three';
import { clamp, damp } from './utils.js';

const DUR = { oboro: 3.4, tsurara: 3.0, knife: 2.6, karambit: 3.0, tanto: 2.7, bowie: 2.8, machete: 3.1, tomahawk: 3.1, hotblade: 3.3 };
const GUN_DUR = 3.6;
const NO_MAG = new Set(['shotgun', 'revolver']);

// sound cues: [progress, sfx, {opts}]
const CUES = {
  gun: [[0.05, 'firemode', { volume: 0.25, pitch: 0.8 }], [0.66, 'mag_out', { volume: 0.45 }], [0.79, 'mag_in', { volume: 0.5 }]],
  knife: [[0.16, 'knife_swing', { volume: 0.25, pitch: 1.7 }], [0.56, 'firemode', { volume: 0.3, pitch: 0.7 }]],
  karambit: [[0.14, 'knife_swing', { volume: 0.2, pitch: 1.9 }], [0.3, 'knife_swing', { volume: 0.2, pitch: 2.0 }], [0.68, 'knife_swing', { volume: 0.2, pitch: 1.8 }]],
  tanto: [[0.15, 'knife_swing', { volume: 0.2, pitch: 1.8 }], [0.62, 'knife_swing', { volume: 0.2, pitch: 1.7 }]],
  bowie: [[0.18, 'knife_swing', { volume: 0.22, pitch: 1.5 }]],
  machete: [[0.42, 'knife_swing', { volume: 0.25, pitch: 0.9 }], [0.6, 'firemode', { volume: 0.25, pitch: 0.6 }]],
  tomahawk: [[0.42, 'knife_swing', { volume: 0.25, pitch: 0.85 }], [0.6, 'firemode', { volume: 0.25, pitch: 0.55 }]],
  hotblade: [[0.1, 'knife_swing', { volume: 0.2, pitch: 0.7 }]],
  oboro: [[0.08, 'knife_swing', { volume: 0.2, pitch: 2.1 }], [0.38, 'knife_swing', { volume: 0.2, pitch: 1.7 }], [0.72, 'knife_swing', { volume: 0.22, pitch: 2.2 }]],
  tsurara: [[0.14, 'knife_swing', { volume: 0.18, pitch: 2.2 }], [0.66, 'knife_swing', { volume: 0.25, pitch: 1.9 }]],
};

/**
 * Player hook: call once per frame before vm.update. Returns progress 0..1 or -1.
 * ctx: { ads (bool, wants ADS this frame), sprint (bool) }
 */
export function updateInspect(P, dt, input, controls, ctx = {}) {
  const g = P.game, vm = g.vm;
  let I = P.inspect;
  const busy = !controls || P.dead || !vm.gun || P.reload || P.med || P.swing || P.switchT > 0 || P.vault || P.ammoMenu
    || ctx.ads || P.pumpT >= 0 || g.throwables?.busy;   // no inspect while a throwable is out
  if (I && (busy || vm.kind !== I.kind || input.pressed('fire') || input.down('ads') || input.pressed('reload'))) I = P.inspect = null;
  if (!I && controls && !busy && input.pressed('inspect')) {
    const melee = !!vm.gun.group.userData.melee;
    const mk = vm.mdef?.motion || vm.kind;   // boss blades have their own flourish (oboro / tsurara)
    const ck = melee ? (CUES[mk] ? mk : vm.mdef?.chop ? 'machete' : 'bowie') : 'gun';
    I = P.inspect = { t: 0, dur: melee ? DUR[mk] || DUR[ck] : GUN_DUR, kind: vm.kind, cue: 0, cues: CUES[ck] };
  }
  if (!I) return -1;
  I.t += dt;
  const k = I.t / I.dur;
  while (I.cue < I.cues.length && k >= I.cues[I.cue][0]) { const c = I.cues[I.cue++]; try { g.audio.sfx(c[1], c[2]); } catch (e) { /* */ } }
  if (k >= 1) { P.inspect = null; return -1; }
  return k;
}

// ---------------- keyframes ----------------
const ss = (t) => t * t * (3 - 2 * t);
const seg = (k, a, b) => ss(clamp((k - a) / (b - a), 0, 1));
/** Interpolate keyframes [[t, {x,y,z,rx,ry,rz}], ...] (missing fields = 0) with smoothstep. */
function track(keys, k) {
  const o = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  if (k <= keys[0][0]) return Object.assign(o, keys[0][1]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, A] = keys[i], [tb, B] = keys[i + 1];
    if (k <= tb) {
      const u = ss((k - ta) / (tb - ta));
      for (const f in o) o[f] = (A[f] || 0) + ((B[f] || 0) - (A[f] || 0)) * u;
      return o;
    }
  }
  return Object.assign(o, keys[keys.length - 1][1]);
}

const Z = {};
export const POSE = {   // exported for tuning: holder-space offsets per progress keyframe
  gun: [[0, Z], [0.1, { x: -0.05, y: 0.03, z: -0.01, ry: 0.45, rz: 0.15, rx: 0.05 }], [0.18, { x: -0.08, y: 0.06, z: -0.02, ry: 0.85, rz: 0.25, rx: 0.1 }],
    [0.36, { x: -0.08, y: 0.06, z: -0.02, ry: 0.95, rz: 0.28, rx: 0.12 }], [0.46, { x: -0.1, y: 0.06, z: -0.04, ry: -0.5, rz: 0.6, rx: 0.2 }],
    [0.58, { x: -0.1, y: 0.06, z: -0.04, ry: -0.55, rz: 0.65, rx: 0.18 }], [0.66, { x: -0.07, y: 0.05, z: -0.03, ry: 0.1, rz: -0.7, rx: 0.3 }],
    [0.84, { x: -0.07, y: 0.05, z: -0.03, ry: 0.08, rz: -0.72, rx: 0.32 }], [1, Z]],
  knife: [[0, Z], [0.12, { x: -0.07, y: 0.01, z: 0.0, rx: -0.15 }], [0.18, { x: -0.09, y: 0.06, z: -0.02, rx: 0.15 }], [0.5, { x: -0.09, y: 0.04, z: -0.02 }],
    [0.56, { x: -0.09, y: 0.015, z: -0.01, rx: -0.1 }], [0.66, { x: -0.1, y: 0.07, z: 0.0, ry: 0.9, rz: 0.4 }], [0.86, { x: -0.1, y: 0.075, z: 0.0, ry: 1.0, rz: 0.55 }], [1, Z]],
  karambit: [[0, Z], [0.1, { x: -0.09, y: 0.075, z: -0.02, rz: 0.15, rx: -0.1 }], [0.46, { x: -0.1, y: 0.08, z: -0.02, rz: 0.2, rx: -0.1 }],
    [0.56, { x: -0.1, y: 0.08, z: 0.0, ry: 0.7, rz: 0.4 }], [0.66, { x: -0.1, y: 0.075, z: -0.01, ry: 0.2, rz: 0.2, rx: -0.1 }], [0.88, { x: -0.09, y: 0.07, z: -0.02 }], [1, Z]],
  tanto: [[0, Z], [0.1, { x: -0.07, y: 0.05, z: 0.0 }], [0.32, { x: -0.09, y: 0.07, z: 0.0, rz: 0.35, ry: 0.3 }], [0.52, { x: -0.1, y: 0.08, z: 0.0, rz: 0.5, ry: 0.65 }],
    [0.7, { x: -0.08, y: 0.06, z: 0.0, rz: 0.1 }], [0.86, { x: -0.08, y: 0.06, z: 0.01, rz: -0.55, ry: -0.2, rx: 0.2 }], [1, Z]],
  bowie: [[0, Z], [0.12, { x: -0.09, y: 0.06, z: 0.0, rx: -0.1 }], [0.5, { x: -0.1, y: 0.065, z: 0.0, rx: -0.15 }],
    [0.62, { x: -0.11, y: 0.07, z: 0.02, ry: 0.95, rz: 0.35, rx: -0.2 }], [0.85, { x: -0.11, y: 0.07, z: 0.02, ry: 1.05, rz: 0.45, rx: -0.25 }], [1, Z]],
  machete: [[0, Z], [0.12, { x: -0.06, y: 0.02, z: 0.02, ry: 0.6, rz: 0.4 }], [0.32, { x: -0.07, y: 0.025, z: 0.02, ry: 0.75, rz: 0.5 }],
    [0.5, { x: -0.01, y: 0.06, z: 0.04, rx: 0.95, ry: -0.2, rz: -0.55 }], [0.6, { x: -0.01, y: 0.045, z: 0.04, rx: 0.9, ry: -0.2, rz: -0.55 }],
    [0.66, { x: -0.01, y: 0.06, z: 0.04, rx: 0.95, ry: -0.2, rz: -0.55 }], [0.84, { x: -0.01, y: 0.06, z: 0.04, rx: 0.93, ry: -0.18, rz: -0.52 }], [1, Z]],
  hotblade: [[0, Z], [0.14, { x: -0.13, y: 0.05, z: 0.06, rx: 1.15, ry: -0.6, rz: 0.5 }], [0.8, { x: -0.13, y: 0.055, z: 0.06, rx: 1.2, ry: 0.6, rz: 0.5 }], [1, Z]],
};
POSE.oboro = [[0, Z], [0.08, { x: -0.1, y: 0.08, z: -0.03, rz: 0.2, rx: -0.1 }], [0.62, { x: -0.11, y: 0.085, z: -0.03, rz: 0.25, rx: -0.12 }],
  [0.7, { x: -0.06, y: 0.06, z: -0.08, ry: 0.4, rz: 0.1 }], [0.9, { x: -0.06, y: 0.06, z: -0.07, ry: 0.35, rz: 0.1 }], [1, Z]];
POSE.tsurara = [[0, Z], [0.12, { x: -0.11, y: 0.05, z: 0.04, rx: 1.1, ry: -0.3, rz: 0.3 }], [0.6, { x: -0.11, y: 0.055, z: 0.04, rx: 1.15, ry: 0.3, rz: 0.3 }],
  [0.68, { x: -0.05, y: 0.02, z: -0.14, rx: 0.05, ry: 0.1 }], [0.76, { x: -0.05, y: 0.02, z: -0.13, rx: 0.05, ry: 0.1 }], [0.86, { x: -0.06, y: 0.03, z: -0.02, rx: 0.1 }], [1, Z]];
POSE.tomahawk = POSE.machete.map(([t, p]) => [t, p.rx > 0.5 ? { ...p, rx: p.rx - 0.3, y: p.y - 0.02 } : p]);   // keep the axe head in view

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

/** Local (gun-group) flourish: [axis, angle, pivot(local), extra holder-space offset {x,y,z}]. */
function flourish(kind, k) {
  switch (kind) {
    case 'karambit': {   // three ring spins, flip to show both faces, then a small toss off the finger and a catch
      const a = seg(k, 0.08, 0.4) * Math.PI * 6 + seg(k, 0.72, 0.9) * -Math.PI * 2;
      const f = clamp((k - 0.72) / 0.18, 0, 1), air = f > 0 && f < 1 ? 4 * f * (1 - f) : 0;
      return { axis: 'x', a, pivot: [0, -0.004, 0.055],   // no twist: the index finger stays through the ring (r_karambit_spin)
        off: { x: -0.005 * air, y: 0.07 * air, z: -0.02 * air } };
    }
    case 'oboro': {      // 朧月: two turns forward, two back, then a blurring triple spin presented toward the camera
      const a = seg(k, 0.06, 0.3) * Math.PI * 4 - seg(k, 0.34, 0.58) * Math.PI * 4 - seg(k, 0.68, 0.9) * Math.PI * 6;
      return { axis: 'x', a, pivot: [0, -0.004, 0.055] };
    }
    case 'tsurara':      // 氷柱: held point-up, the wrist rolls the needle blade edge to edge, then a snap thrust
      return { axis: 'z', a: seg(k, 0.14, 0.26) * 1.4 - seg(k, 0.3, 0.44) * 2.8 + seg(k, 0.48, 0.6) * 1.4, pivot: [0, 0, -0.05] };
    case 'knife': {      // toss up, two end-over-end flips, catch
      const f = clamp((k - 0.18) / 0.34, 0, 1);
      const air = f > 0 && f < 1 ? 4 * f * (1 - f) : 0;
      return { axis: 'x', a: -f * Math.PI * 4, pivot: [0, 0.004, -0.09], world: true, off: { x: -0.01 * air, y: 0.11 * air, z: -0.05 * air } };
    }
    case 'tanto':        // flip into reverse grip and back (rotation about the grip's cross axis)
      return { axis: 'x', a: seg(k, 0.1, 0.3) * Math.PI + seg(k, 0.52, 0.7) * Math.PI, pivot: [0, 0, 0] };
    case 'bowie':        // twirl around the blade axis, showing both faces
      return { axis: 'z', a: seg(k, 0.14, 0.5) * Math.PI * 2, pivot: [0, 0, -0.08] };
    default: return flourish('bowie', k);   // other blades: twirl
  }
}

/**
 * ViewModel hook (call after the base pose is built, before weapon switch / lean).
 * Mutates pos; returns [rx, ry, rz].
 */
export function inspectPose(vm, s, pos, rx, ry, rz) {
  const G = vm.gun;
  if (!G) return [rx, ry, rz];
  if (vm._ig !== G) { vm._ig = G; vm._igP = G.group.position.clone(); vm._igQ = G.group.quaternion.clone(); vm._iw = 0; vm._ik = -1; vm._iDirty = false; }
  const active = s.inspect >= 0;
  if (active) vm._ik = s.inspect;
  vm._iw = damp(vm._iw, active ? 1 : 0, active ? 30 : 14, s.dt);
  if (!active && vm._iw < 0.002) {
    vm._ispin = 0;
    if (vm._iDirty) { G.group.position.copy(vm._igP); G.group.quaternion.copy(vm._igQ); vm._iDirty = false; vm._ik = -1; }
    return [rx, ry, rz];
  }
  const k = vm._ik, w = vm._iw, kind = vm.kind;
  const melee = !!G.group.userData.melee;
  const heavy = melee && (kind === 'machete' || kind === 'tomahawk' || (!POSE[kind] && vm.mdef?.chop));   // shoulder rest
  const mk = vm.mdef?.motion || kind;
  const P = track(melee ? POSE[mk] || POSE[kind] || (heavy ? POSE.machete : POSE.bowie) : POSE.gun, k);
  pos.x += P.x * w; pos.y += P.y * w; pos.z += P.z * w;
  rx += P.rx * w; ry += P.ry * w; rz += P.rz * w;

  // local flourish (spins / toss) on the weapon group only — the hand stays put
  const F = melee && !heavy && kind !== 'hotblade' ? flourish(mk, k) : null;
  vm._ispin = F ? F.a * w : 0;   // karambit: weapons.js moves the hand behind the ring while this is large
  G.group.position.copy(vm._igP); G.group.quaternion.copy(vm._igQ);
  if (F) {
    const piv = _v.set(...F.pivot);
    _q.setFromAxisAngle(AX[F.axis], F.a * w);
    if (F.twist) _q.multiply(_q2.setFromAxisAngle(AX.z, F.twist * w));
    if (F.world) {   // rotate in holder space about the pivot's holder-space position
      const pw = _v2.copy(piv).applyQuaternion(vm._igQ).add(vm._igP);
      G.group.quaternion.premultiply(_q);
      G.group.position.sub(pw).applyQuaternion(_q).add(pw);
    } else {         // rotate in the weapon's local frame about a local pivot
      const before = _v2.copy(piv).applyQuaternion(vm._igQ);
      G.group.quaternion.multiply(_q);
      const after = piv.clone().applyQuaternion(G.group.quaternion);
      G.group.position.add(before).sub(after);
    }
    if (F.off) G.group.position.add(_v.set(F.off.x * w, F.off.y * w, F.off.z * w));
    vm._iDirty = true;
  }

  // gun: magazine check (drop the mag a little, left hand follows, seat it back)
  if (!melee && !NO_MAG.has(kind) && vm.magBase && G.mag) {
    const m = (seg(k, 0.64, 0.7) - seg(k, 0.76, 0.82)) * w;
    if (m > 0.001) {
      G.mag.position.set(vm.magBase.x - m * 0.01, vm.magBase.y - m * 0.07, vm.magBase.z + m * 0.015);
      vm.arms.left.position.copy(vm.arms.leftBase).add(_v.set(0.0, -m * 0.09, m * 0.04 + (vm.arms.leftBase.z < -0.05 ? m * 0.12 : 0)));
    }
  }
  // hotblade: the molten edge flares while it is held up
  if (G.glow) {
    const f = 1 + Math.sin(clamp(k, 0, 1) * Math.PI) * 0.75 * w + Math.sin(s.t * 23) * 0.06 * w;
    G.glow.color.multiplyScalar(f);
    if (G.glowLight) G.glowLight.intensity *= 1 + (f - 1) * 0.8;
  }
  return [rx, ry, rz];
}
