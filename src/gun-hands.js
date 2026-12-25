// ============================================================
// GREYZONE — both hands on a gun: where they hold it, and what they do during reloads, bolt work, inspects.
// Holds are in gun space (-Z muzzle, +Y up); the fitted ones come from arm-grips.js, missing ones fall back to POSES.
// The gun and the magazine are moved by weapons.js reloadPose(); the hands here ride on them, on the same timeline.
// ============================================================
import * as THREE from 'three';
import { clamp, damp } from './utils.js';
import { ITEMS } from './items.js';
import { holdOf, onto, newHold, handQ } from './arm-rig.js';
import { POSES } from './arm-poses.js';
import { GRIPS } from './arm-grips.js';
import { sharedGeometry } from './weapon-models.js';
import { revolverLeft, brassFall } from './revolver-motion.js';
import { medHands, medProps, medSolve } from './med-hands.js';
/** Long guns are held side on: the left shoulder comes forward, the elbow hangs under the gun and the forearm rises beside it. (added to SHOULDER.l) */
const SUPPORT = new THREE.Vector3(0.05, 0.09, -0.20), WIDE = new THREE.Vector3(-0.13, 0.00, -0.10);      // WIDE: hand far back on a deep hand guard — the elbow goes out, the forearm comes in from the lower left
const OUTER = new Set(['battle_m7', 'rifle']);
const DRUM_REST = new Set(['pdw', 'smg_vector']);      // the off hand has no room beside a drum on these: it carries the drum itself

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _sm = (t) => t * t * (3 - 2 * t);
const seg = (m, a, b) => _sm(clamp((m - a) / (b - a), 0, 1));
const sm01 = (t) => _sm(clamp(t, 0, 1));
const PISTOLS = new Set(['pistol', 'revolver']);

// hand rest [x, y, z] on the handguard per kind, when the model has no fitted hold
const LHAND_AT = { smg: [0, 0.05, -0.215], pdw: [0, 0.05, -0.132], rifle: [0, 0.05, -0.31], battle: [0, 0.052, -0.35], lmg: [0, 0.05, -0.335],
  shotgun: [0, 0.035, -0.31], autoshot: [0, 0.05, -0.32], dmr: [0, 0.05, -0.375], sniper: [0, 0.045, -0.375] };
// where the off hand works the action of an empty gun: a knob on the left side of the receiver [x (found on the model), y, z]
const CHARGE = {};

/** Fitted hold (arm-grips.js) as THREE objects, or null. */
const _cache = new Map();
export function fitted(key) {
  if (_cache.has(key)) return _cache.get(key);
  const g = GRIPS[key], h = g ? { p: V(...g.p), q: new THREE.Quaternion(...g.q), f: g.f, i: g.i } : null;
  _cache.set(key, h);
  return h;
}
/** Fitting tool: forget the holds read so far. */
export const clearFitted = () => _cache.clear();
/** Hold for a pose rule at a point (with its finger set). */
export function ruleHold(pose, at, left) {
  const h = holdOf(POSES[pose], left); h.p.add(at); h.f = POSES[pose].f;
  return h;
}

// short fore-ends: the whole hand stays on the body, clear of the muzzle
const LHAND_Z = { battle_fal: -0.32, smg_vector: [0, -0.012, -0.158] };
/** Centre of the support hand on the current gun: rule fallback and the fitting tool both start here. */
export function leftRest(vm) {
  const G = vm.gun, k = vm.kind;
  if (PISTOLS.has(k)) return { pose: 'l_pistol_support', at: V(0, -0.040, k === 'revolver' ? 0.036 : 0.028) };
  if (G.pump && !G.gripHand) return { pose: 'l_pump', at: G.pump.position.clone() };
  if (G.gripHand) return { pose: 'l_foregrip', at: G.gripHand.clone() };
  if (k === 'pdw') return { pose: 'l_pistol_support', at: V(0, G.pgTop.y - 0.046, G.pgTop.z + 0.004) };      // no room in front: both hands round the grip, like a pistol
  const b = G.lhand ? G.lhand.toArray() : (LHAND_AT[k] || [0, 0.05, -0.33]).slice();
  const m = ITEMS[vm.item?.id]?.glb; if (m in LHAND_Z) { if (LHAND_Z[m].length) b.splice(0, 3, ...LHAND_Z[m]); else b[2] = LHAND_Z[m]; }
  return { pose: 'l_handguard', at: V(...b) };
}
/** Where and how the left hand takes the magazine whose bounds (own space) are bb: rule fallback and the fitting tool. */
export function magRest(bb, top, pistol, mod) {
  const c = bb.getCenter(V(0, 0, 0)), sz = bb.getSize(V(0, 0, 0)), R = sz.x / 2;
  if (top) return { pose: 'l_mag_top', at: V(c.x, bb.max.y - 0.018, c.z + sz.z * 0.22) };
  if (mod && sz.x > 0.085) return { pose: 'l_drum', at: V(c.x - 0.60 * (R - 0.030), bb.min.y + R - 0.80 * (R - 0.030), c.z) };
  return { pose: 'l_mag', at: V(c.x, pistol ? bb.min.y + 0.030 : Math.min(c.y, bb.min.y + 0.075), c.z) };
}
/** Name of the fitted hold for a magazine that was put on gun model `variant`. */
export const magKey = (variant, m) => variant + '+' + (m.mesh || m.model);
/** Middle of the pistol grip (gun space). */
export function gripCentre(vm) {
  const G = vm.gun, k = vm.kind;
  if (PISTOLS.has(k)) return V(0, -0.028, k === 'revolver' ? 0.04 : 0.03);
  return V(G.pgTop.x, G.pgTop.y - 0.0325, G.pgTop.z + 0.01);
}

const _h = newHold(), _h2 = newHold(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
const POUCH = V(-0.15, -0.50, -0.30), POUCH_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.95, 0.25, 0.5));   // the belt, in view space

/** Work out every hold of the gun just built. vm.armR / vm.armL are Arm instances. */
export function dressGun(vm) {
  const G = vm.gun, k = vm.kind, item = ITEMS[vm.item?.id], variant = item?.glb || k, pistol = PISTOLS.has(k), H = {};
  G.group.add(vm.armR, vm.armL);
  vm.armR.visible = vm.armL.visible = true; vm.armR.fresh = vm.armL.fresh = true;
  // right hand: the gun's own grip, or a grip mod mounted at its pivot
  const pg = G.pgModel && fitted('r:' + G.pgModel);
  H.r = pg ? { ...onto(pg, G.pgTop), f: pg.f } : (!G.pgModel && fitted('r:' + variant)) || ruleHold(pistol ? 'r_pistol' : 'r_rifle', gripCentre(vm), false);
  const off = (pg || (!G.pgModel && fitted('r:' + variant)))?.i; H.offTrigger = off ? { index: off } : 'indexed';
  H.stock = ['shotgun', 'rifle_mini14', 'shotgun_db', 'dmr_m1a', 'rifle_44carb', 'sniper_r700', 'sniper_sav110'].includes(variant) && !pg;
  // left hand: relative to the pump / foregrip it holds, else fixed on the gun
  const L = leftRest(vm);
  const fl = G.gripHand && !pistol ? fitted('l:' + G.gripModel) : fitted('l:' + variant);
  H.wide = OUTER.has(variant) && !(G.gripHand && !pistol);
  H.lAnchor = G.pump ? G.pump : null; H.lAt = G.gripHand && !pistol ? G.gripHand.clone() : V(0, 0, 0); if (G.pump && G.gripHand) H.lAt.sub(G.pump.position);
  if (fl) H.l = { ...onto(fl, H.lAt), f: fl.f };
  else { H.l = ruleHold(L.pose, G.pump ? H.lAt : L.at, true); }
  // magazine: held where its middle is, in the magazine group's space (it moves and tips)
  H.mag = null;
  if (G.mag?.children.length && k !== 'shotgun' && k !== 'revolver') {
    vm.root.updateMatrixWorld(true);
    const bb = new THREE.Box3(), b1 = new THREE.Box3(), inv = G.mag.matrixWorld.clone().invert();
    G.mag.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); b1.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(inv, o.matrixWorld)); bb.union(b1); } });
    if (isFinite(bb.min.x)) {
      H.magBox = bb; H.fat = clamp(-bb.min.x - 0.016, 0, 0.05);      // a drum or a box of belt stands out to the left: the hand swings that much wider round it
      const f = G.magMod ? fitted('m:' + magKey(variant, G.magMod)) || fitted('m:' + G.magMod.mesh) : fitted('m:' + variant), M = magRest(bb, G.topMag, pistol, G.magMod);
      H.mag = f ? { ...f } : ruleHold(M.pose, M.at, true);
      if (G.magMod?.model === 'drum' && DRUM_REST.has(k === 'pdw' ? k : variant) && !G.gripHand) { H.l = H.mag; H.lAnchor = G.mag; H.lTurns = true; }
    }
  }
  // bolt knob: the farthest point of the bolt from its axis
  H.knob = null;
  if (G.bolt) {
    const inv = _m.copy(G.bolt.matrixWorld).invert(); let best = 0; const p = V(0, 0, 0);
    vm.root.updateMatrixWorld(true); inv.copy(G.bolt.matrixWorld).invert();
    G.bolt.traverse((o) => {
      const a = o.isMesh && o.geometry.attributes.position; if (!a) return;
      const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < a.count; i += 3) { p.fromBufferAttribute(a, i).applyMatrix4(m); const d = Math.hypot(p.x, p.y); if (d > best) { best = d; H.knob = p.clone(); } }
    });
    if (H.knob) H.knob.multiplyScalar((best - 0.008) / best);
  }
  const ch = (G.chargeAt || CHARGE[variant] || CHARGE[k] || [-0.030, 0.052, (G.mag ? G.mag.position.z : -0.1) + 0.02]).slice();
  if (!pistol && !G.bolt && !G.pump && !G.chg && H.mag) G.chg = chargeHandle(G, ch);
  H.lid = !pistol && !!H.mag && ch[0] > 0.015;      // the handle is on the far side (a belt gun): the off hand shuts the feed cover instead of reaching through the gun
  H.charge = H.lid ? ruleHold('l_rack', V(-0.004, skinTop(G, ch[2] + 0.03) - 0.004, ch[2] + 0.03), true) : ruleHold('l_charge', V(...ch), true);
  if (H.lid) H.charge.q.premultiply(_q.setFromAxisAngle(_v.set(0, 0, 1), -0.42));      // (the forearm comes in from the side, not straight down)
  if (H.fat > 0.004 && !H.lid) {      // round a drum: the hand turns on the handle until the forearm comes in from the side, over it
    _q.setFromAxisAngle(_v.set(0, 0, 1), -0.62 * Math.min(1, H.fat / 0.03)); _v.set(...ch);
    H.charge.p.sub(_v).applyQuaternion(_q).add(_v); H.charge.q.premultiply(_q);
  }
  H.slide = pistol ? ruleHold('l_rack', V(0, (G.sightY || 0.08) - 0.018, 0.030), true) : null;      // over the serrations at the back: the rest of the slide stays in sight
  H.shell = ruleHold('l_shell', V(0, 0.004, (G.mag ? -0.10 : -0.1)), true);
  vm.hold = H; vm._lhK = 0; vm._lhM = -1; vm._lhV ||= newHold(); vm._lhF ||= newHold();
}

/** Height of the gun's skin over its middle line at z (gun space). */
function skinTop(G, z) {
  G.group.updateMatrixWorld(true); const a = G.group.localToWorld(V(-0.004, 0.22, z)), b = G.group.localToWorld(V(-0.004, 0, z)).sub(a), far = b.length(), L = []; _ray.set(a, b.normalize()); _ray.far = far; _ray.near = 0;
  G.group.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh && m.visible && !m.material?.isSpriteMaterial) L.push(m); }); const h = _ray.intersectObjects(L, false)[0];
  return h ? 0.22 * (1 - h.distance / far) : 0.085;
}
// the knob of the charging handle on the left of the receiver: the off hand really pulls it
let KNOB = null; const _ray = new THREE.Raycaster();
function chargeHandle(G, ch) {
  if (!KNOB) {
    const g = new THREE.LatheGeometry([[0, 0], [0.0042, 0], [0.0042, 0.0085], [0.0052, 0.0095], [0.0058, 0.0120], [0.0058, 0.0190], [0.0048, 0.0208], [0, 0.0212]].map(([r, y]) => new THREE.Vector2(r, y)), 20); g.rotateZ(Math.PI / 2);      // out to the left (-X)
    sharedGeometry.add(g); KNOB = [g, new THREE.MeshStandardMaterial({ color: '#1b1d1f', roughness: 0.46, metalness: 0.72 })];
  }
  // it stands on the skin of the receiver, wherever that is on this gun
  G.group.updateMatrixWorld(true); const a = G.group.localToWorld(V(-0.12, ch[1], ch[2])), b = G.group.localToWorld(V(0, ch[1], ch[2])).sub(a), far = b.length(); _ray.set(a, b.normalize()); _ray.far = far; _ray.near = 0;
  const L = []; G.group.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh && m.visible && !m.material?.isSpriteMaterial) L.push(m); }); const h = _ray.intersectObjects(L, false)[0]; ch[0] = h ? -0.12 + h.distance / far * 0.12 : -0.024;
  const o = new THREE.Mesh(...KNOB); o.position.set(ch[0] + 0.001, ch[1], ch[2]); ch[0] -= 0.010; o.userData.z = ch[2]; o.name = 'charge'; G.group.add(o); return o;
}

/** Called last in ViewModel.update: both hands for this frame. */
export function updateGunHands(vm, s) {
  const H = vm.hold, G = vm.gun, R = vm.armR, L = vm.armL; if (!H) return;
  const dt = s.dt, m = s.reload, pistol = PISTOLS.has(vm.kind), dm = dt * 60;
  vm.root.updateMatrixWorld(true);
  // ---- right hand on the grip; trigger finger only on the trigger when the gun is up
  const br = G.bolt ? vm._boltReach || 0 : 0;
  const off = clamp(Math.max(vm.sprint * 1.2 * (1 - vm.ads), m >= 0 ? seg(m, 0, 0.06) - seg(m, 0.93, 1) : 0, s.inspect >= 0 ? 1 : 0, vm.medK || 0, vm.drop, s.pump >= 0 && !G.bolt ? 0.6 : 0), 0, 1);
  R.begin(H.r, H.r.f).mix(null, 0, H.offTrigger, off);
  if (H.stock && vm.ads > 0.01) R.nudge(0.03 * vm.ads, -0.11 * vm.ads, 0.03 * vm.ads);      // held at the wrist of the stock, it would sit right in front of the eye
  const rel = vm._rhRel || 0;
  if (rel > 0.001 && pistol) R.mix(null, 0, 'release', rel);      // (long guns: the button is on the far side, under the trigger finger)
  if (br > 0.001 && H.knob) {
    _v.copy(H.knob).applyQuaternion(G.bolt.quaternion).add(G.bolt.position);
    const b = H.boltHold || (H.boltHold = holdOf(POSES.r_bolt, false));
    R.mix(onto(b, _v, _q.copy(G.bolt.quaternion).slerp(_q0, 0.35), _h), br, 'pinch', br);
  }
  // treating: both hands leave the gun (it hangs), view space → gun space
  const med = s.med && s.med.dur ? (vm._med = s.med) : (vm.medK || 0) > 0.02 ? vm._med : null, mk = med ? sm01(vm.medK || 0) : 0, MH = med ? medHands(med, L, s, vm.bob) : null;
  const inGun = (h) => { _m.copy(G.group.matrixWorld).invert().multiply(vm.root.matrixWorld); _h2.p.copy(h.p).applyMatrix4(_m); _h2.q.setFromRotationMatrix(_m).multiply(h.q); return _h2; };
  if (MH) R.mix(inGun(MH.R), mk, MH.rf, mk);
  R.end(dt, { trigger: vm.trigK || 0, squeeze: vm.kickZ > 0.01 ? 1 : MH ? MH.squeeze : 0 });
  // ---- left hand
  const rest = H.lAnchor ? onto(H.l, H.lAnchor.position, H.lTurns ? H.lAnchor.quaternion : null, _h) : _h.p.copy(H.l.p) && _h.q.copy(H.l.q) && _h;
  if (m < 0 && vm.recoil) { rest.p.z += vm.recoil.handZ; rest.p.y += vm.recoil.handY; }      // the fore-end jumps in the support hand, the hand follows
  L.begin(rest, H.l.f);
  const on = (hold, grp, out = _h2) => onto(hold, grp.position, grp.quaternion, out);
  const pouch = () => { _m.copy(G.group.matrixWorld).invert().multiply(vm.root.matrixWorld); _h2.p.copy(POUCH).applyMatrix4(_m); _h2.q.setFromRotationMatrix(_m).multiply(POUCH_Q); return _h2; };
  let rate = 26, round = null, pulled = 0, load = 0;
  if (m >= 0 && s.reloadPhase != null) {                       // tube: shell from the belt, thumbed into the port
    const k = vm.tubeK, down = seg(m, 0, 0.30) - seg(m, 0.42, 0.72), up = seg(m, 0.42, 0.74);
    const port = seg(m, 0.0, 0.12) - seg(m, 0.97, 1) * 0;
    L.mix(H.shell, k * port, 'pinch').nudge(0, -0.05 * (1 - up) * k, 0.03 * (1 - up) * k).mix(pouch(), down * k, 'pinch');
    const push = seg(m, 0.78, 0.92) - seg(m, 0.94, 1); L.nudge(0, 0.016 * push * k, -0.022 * push * k);
    round = m > 0.30 && m < 0.90 ? 'shell' : null;
  } else if (m >= 0 && vm.kind === 'revolver') {
    [round, load] = revolverLeft(vm, m, L, H, { rest, pouch, ruleHold });
  } else if (m >= 0 && H.mag) {
    const empty = !!s.reloadEmpty, magH = on(H.mag, G.mag), fat = H.fat || 0;
    if (pistol) {
      L.mix(pouch(), seg(m, 0.10, 0.34), 'reach');                                           // the old magazine drops free
      if (m > 0.385) L.mix(on(H.mag, G.mag), 1, H.mag.f, 1);
    } else {
      const k = seg(m, 0.005, 0.105);
      L.mix(magH, k, 'reach', seg(m, 0.0, 0.05)).mix(null, 0, H.mag.f, seg(m, 0.075, 0.125));
      const a = Math.sin(Math.PI * k) * (m < 0.2 ? 1 : 0); L.nudge((-0.020 - 1.3 * fat) * a, (-0.030 - 0.7 * fat) * a, 0);        // round the magazine well
    }
    if (m > 0.62) {
      const back = seg(m, 0.645, 0.76), a = Math.sin(Math.PI * back);
      const work = pistol ? H.slide : H.charge;
      L.mix(null, 0, 'open', (seg(m, 0.622, 0.65) - seg(m, 0.70, 0.76)) * 0.8);
      if (empty && work && !G.bolt) {      // (a bolt is worked by the right hand: the left goes straight back to the fore-end)
        const go = seg(m, 0.65, 0.752), tug = seg(m, 0.77, 0.83) * (1 - seg(m, 0.85, 0.858)), pull = pistol ? 0.036 : H.lid ? 0 : 0.075, home = seg(m, 0.872, 0.975), b = Math.sin(Math.PI * go) * (go < 1 ? 1 : 0), c = Math.sin(Math.PI * home) * (home < 1 ? 1 : 0);
        _v.set(0, H.lid ? 0.045 * (1 - seg(m, 0.752, 0.79)) : 0, pull * tug); pulled = pull * tug;      // (the cover: from above, a push down)
        if (pistol) _v.z = (vm.slideHold || 0) + (vm.slideTug || 0) + 0.010 * tug; L.mix(onto(work, _v, null, _h2), go, 'hook', seg(m, 0.72, 0.765)).nudge((-0.045 - 1.3 * fat) * b, -0.01 * b, 0);
        L.mix(null, 0, 'open', seg(m, 0.848, 0.856) - seg(m, 0.90, 0.95));                    // let go: it flies home
        L.mix(rest, home, H.l.f, seg(m, 0.92, 0.985)).nudge((-0.035 - 1.3 * fat) * c, -0.030 * c, 0);
      } else L.mix(rest, back, H.l.f, seg(m, 0.70, 0.78)).nudge((-0.030 - 1.3 * fat) * a, -0.028 * a, 0);
    }
    rate = 40;
  } else if (vm.inspMag > 0.001 && H.mag) L.mix(on(H.mag, G.mag), vm.inspMag, H.mag.f);
  // reload broken off (a medicine, a shot from a tube gun): the hand comes back from where it was
  const lm = vm._lhM ?? -1; vm._lhM = m;
  if (m < 0 && lm > 0.02 && lm < 0.95) { vm._lhK = 1; vm._lhF.p.copy(vm._lhV.p); vm._lhF.q.copy(vm._lhV.q); }
  if (vm._lhK > 0.01) { vm._lhK = m >= 0 ? 0 : damp(vm._lhK, 0, 13, dt); L.mix(inGun(vm._lhF), sm01(vm._lhK)); }
  if (m >= 0) { _m.copy(vm.root.matrixWorld).invert().multiply(G.group.matrixWorld); vm._lhV.p.copy(L.at.p).applyMatrix4(_m); vm._lhV.q.setFromRotationMatrix(_m).multiply(L.at.q); }
  if (MH) L.mix(inGun(MH.L), mk, MH.lf, mk);
  L.end(dt, { rate, squeeze: vm.kickZ > 0.01 ? 0.7 : 0 });
  if (vm.kind === 'revolver' && m > 0.15 && m < 0.66) {      // where the pads of thumb and index are, seen from the hand
    L.updateWorldMatrix(true, true); const a = L.bone.thumb3.localToWorld(_v.set(0, -0.008, -0.018)), b = L.bone.index3.localToWorld(_v2.set(0, -0.008, -0.015));
    if (!G.rev || m > 0.42 && m < 0.66) (vm._pinchAt ||= new THREE.Vector3()).copy(G.group.worldToLocal(a.add(b).multiplyScalar(0.5))).sub(L.at.p).applyQuaternion(_q.copy(L.at.q).invert());
  }
  carry(vm, L, round); if (G.rev) brassFall(vm, dt);
  if (G.chg) G.chg.position.z = G.chg.userData.z + pulled;
  vm.slideTug = pistol ? pulled * 0.14 : G.chg && G.slide ? pulled : 0;
  if (MH) { medSolve(R, vm.root, dt, mk, med.kind); medSolve(L, vm.root, dt, mk, med.kind); } else { R.solve(vm.root, { swivel: true, dt }); L.solve(vm.root, { swivel: true, dt, shift: load ? load : vm.kind === 'pistol' || vm.kind === 'revolver' ? undefined : vm.hold.wide ? WIDE : SUPPORT }); }
  medProps(med, R, L, mk);
}
const _q0 = new THREE.Quaternion();

/** What the off hand brings from the belt between thumb and finger: a shotgun shell / a single revolver round (the speedloader sits on the axis of the cylinder: revolver-motion.js). */
let ROUNDS = null;
function carry(vm, L, what) {
  if (!what) { if (vm._round) vm._round.visible = false; return; }
  if (!ROUNDS) {
    const M = (o) => new THREE.MeshStandardMaterial(o), hull = M({ color: '#7d1f18', roughness: 0.55 }), brass = M({ color: '#b98f45', metalness: 0.9, roughness: 0.32 }), lead = M({ color: '#6d6a66', metalness: 0.5, roughness: 0.6 });
    const cyl = (g, r, l, z, m, x = 0, y = 0) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 16), m); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); g.add(c); };
    const shell = new THREE.Group(); cyl(shell, 0.0098, 0.046, -0.010, hull); cyl(shell, 0.0101, 0.015, 0.020, brass); cyl(shell, 0.0112, 0.0016, 0.028, brass);
    const single = new THREE.Group(); cyl(single, 0.0058, 0.031, 0, brass); cyl(single, 0.0065, 0.0015, 0.0155, brass); cyl(single, 0.0054, 0.008, -0.019, lead);
    ROUNDS = { shell, single };
  }
  const g = ROUNDS[what]; if (vm._round && vm._round !== g) vm._round.visible = false;
  if (g.parent !== vm.gun.group) vm.gun.group.add(g);
  vm._round = g; g.visible = true;
  // between the pads of thumb and index
  L.updateWorldMatrix(true, true);
  const a = L.bone.thumb3.localToWorld(_v.set(0, -0.008, -0.018)), b = L.bone.index3.localToWorld(_v2.set(0, -0.008, -0.015));
  g.position.copy(vm.gun.group.worldToLocal(a.add(b).multiplyScalar(0.5)));
  g.quaternion.copy(what === 'single' && vm._roundQ ? vm._roundQ : _q0);
}
