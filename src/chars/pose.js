// ============================================================
// GREYZONE — people: how a body moves.
//   legs     motion-captured walking / running cycles, turned towards the direction of travel, played at the speed the
//            body really has; feet that carry weight are held in place in the world, standing people take real steps
//   torso    follows the legs when relaxed; when aiming it leans into the weapon
//   weapon   the end of the stock lies in the hollow of the right shoulder, the cheek comes down to it, hands and elbows follow;
//            relaxed it is carried in one of several ways (CARRY)
//   hands    close around whatever they hold (hands.js)
//   shots and hits run through the body part by part (react.js)
// Input per frame: see Pose.step(). Everything is computed in the model space of the person (metres, +z forward, +x left).
// ============================================================
import * as THREE from 'three';
import { DATA } from './assets.js';
import { Rig, B, X, Y, Z, clip, clamp, lerp, sm, damp, wrap, basis, axisQ, between } from './rig.js';
import { HAND, fingers, grasp, bar, mixHand } from './hands.js';
import { React } from './react.js';
import { JOINT } from './ragdoll.js';
import { atWork } from './work.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, PI = Math.PI;
const LOCO = ['walk1', 'walk2', 'walk3', 'run1', 'run2', 'run3'];
const _p = new V3(), _q = new Q4(), _q2 = new Q4(), _q3 = new Q4(), _q4 = new Q4(), _v = new V3(), _w = new V3(), _u = new V3(), _t = new V3(), _pole = new V3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const euler = (q, yaw, pitch, roll = 0) => q.setFromEuler(_e.set(pitch, yaw, roll));   // yaw > 0 left, pitch > 0 leans / looks down, roll > 0 tilts to the right
const HALF = axisQ(Y, PI), ONE = new Q4();   // gun space (barrel -z) -> model space
const yawOf = (q) => Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x));
/** Generic long gun, replaced by the numbers of the real one (holds in chars.json). */
export const GUN = { long: true, grip: new V3(0, -0.018, 0.049), fore: new V3(0, 0.055, -0.30), fr: [0.026, 0.032], near: -0.21, rear: [0.055, 0.026, 0.032], pad: 0.06, comb: 0.08, cheek: 0.017, guard: [-0.17, -0.45], butt: new V3(0, 0.015, 0.34), sight: new V3(0, 0.12, -0.07), muzzle: new V3(0, 0.058, -0.67), tilt: 0.30 };
const EYE = new V3(-0.031, 0.0965, 0.084), POCKET = new V3(-0.112, 1.378, 0.10);

/**
 * Ways to carry a long weapon when nothing happens. r: turned against the chest (left, muzzle down, roll) · at: end of the stock from the right shoulder joint (left, up, forward) ·
 * g: grip from the middle of the chest instead · left: what the left hand does (hold | free = hangs | top = lies on the weapon)
 */
const CARRY = {
  low: { r: [0.62, 0.66, -0.30], at: [-0.012, -0.075, 0.075], left: 'hold' },      // muzzle to the ground, ready
  port: { r: [1.02, -0.52, 0.10], at: [0.05, -0.21, 0.10], left: 'hold' },         // across the chest, muzzle up: running
  hang: { r: [0.42, 1.12, -0.42], at: [0.030, -0.045, 0.105], left: 'hold' },      // on the sling, muzzle down in front of the legs
  cradle: { r: [1.16, 0.40, -0.20], at: [-0.045, -0.120, 0.105], left: 'hold' },   // stock under the arm, across the belly
  side: { r: [0.16, 0.56, -0.12], g: [-0.300, -0.565, 0.060], left: 'free' },      // in one hand beside the leg
  over: { r: [2.85, -0.62, 2.95], g: [-0.170, -0.045, 0.265], left: 'free' },      // over the shoulder
  hang1: { r: [0.36, 1.17, -0.36], at: [0.018, -0.045, 0.100], left: 'free' },     // on the sling, the left arm hangs
  rest: { r: [1.06, 0.46, -0.22], at: [0.004, -0.120, 0.090], left: 'top' },       // on the sling across the belly, the left hand lies on it
};

export class Pose {
  constructor(rig = new Rig(), style = null) {
    this.rig = rig; this.low = new Rig(); this.pp = new V3(); this.ip = new V3(); this.IL = rig.L.map(() => new Q4());
    this.mk = 0; this.a = 0; this.back = false; this.ph = Math.random(); this.sp = 0; this.cr = 0; this.aim = 0; this.pitch = 0; this.run = 0; this.idleT = Math.random() * 40; this.idle = Math.random() < 0.5 ? 'idle1' : 'idle2'; this.blade = 0; this.hip = 0.873; this.own = habits(style);
    this.F = [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, on: false, t: 1, fx: 0, fz: 0, fy: 0, tx: 0, tz: 0, ty: 0, dur: 0.3, ox: 0, oz: 0, lock: false, lx: 0, lz: 0, g: 0, gp: 0, out: new V3(), rot: new Q4() })); this.fresh = true; this.bulk = 0; this.yawV = 0; this.lastYaw = 0; this.kneel = 0; this.gunP = new V3(); this.gunQ = new Q4(); this.head = { yaw: 0, pitch: 0, lead: 0 }; this.foreZ = null; this.lowered = 0; this.off = 0;
    this.re = new React(); this.sg = { t: 9, k: 0, x: 0, z: 0 }; this.lag = { y: 0, v: 0, w: null, x: 0, vx: 0 }; this.pack = { y: 0, v: 0, r: 0, vr: 0 }; this.pocket = POCKET.clone(); this.pull = 0; this.press = 0;
    this.H = ['l', 'r'].map((side) => ({ side, T: new V3(), Q: new Q4(), pole: new V3(), want: new Float32Array(16), a: Float32Array.from(HAND.relax), q: null }));
  }
  /** s: x y z yaw scale · vx vz (world m/s) · crouch 0..1 · aim 0..1 · pitch (up +) · goal: direction the person wants to look in (the body follows) · lookYaw lookPitch (head when relaxed) · gun (see GUN) · ground(x, z) -> height (near people) · reload -1 | 0..1 · pose: clip name for scripted poses */
  step(dt, s) {
    const R = this.rig, { D, P, L } = R, sc = s.scale || 1, cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), vlx = (s.vx * cy - s.vz * sy) / sc, vlz = (s.vx * sy + s.vz * cy) / sc, sp = Math.hypot(vlx, vlz), G = s.gun || GUN, E = this.re, O = this.own; this.gun = s.free ? null : G; E.step(dt); { const A = this.last ||= { dt: 0, P: JOINT.map(() => new V3()) }; A.dt = this.fresh ? 0 : dt; for (let i = 0; i < JOINT.length; i++) A.P[i].copy(P[JOINT[i]]); }   // falling takes over the speed of every limb
    const toM = (o, x, z) => { const dx = (x - s.x) / sc, dz = (z - s.z) / sc; o.x = dx * cy - dz * sy; o.z = dx * sy + dz * cy; return o; }, wx = (x, z) => s.x + sc * (x * cy + z * sy), wz = (x, z) => s.z + sc * (-x * sy + z * cy);
    const yv = clamp(wrap(s.yaw - this.lastYaw) / Math.max(dt, 1e-3), -10, 10); this.lastYaw = s.yaw; this.yawV = damp(this.yawV, yv, 10, dt);
    const halt = sp < 1 && sp < this.sp - 0.10, go = sp > (halt ? 0.85 : 0.22); this.mk = damp(this.mk, go ? 1 : 0, go ? 9 : halt ? 11 : 7, dt); if (this.mk < 0.003) this.mk = 0; this.sp = damp(this.sp, sp, 12, dt); this.cr = damp(this.cr, s.crouch || 0, 9, dt); this.aim = damp(this.aim, s.aim ?? 0, s.aim > this.aim ? 9 : 5, dt); this.pitch = damp(this.pitch, s.pitch || 0, 14, dt);
    this.vz = damp(this.vz ?? vlz, vlz, 4.2, dt); const push = clamp((vlz - this.vz) * 0.115, -0.17, 0.24);   // leans into a start, back when stopping
    const mk = sm(this.mk), cr = this.cr, aim = sm(this.aim), run = this.run = damp(this.run, clamp((sp - 2.9) / 1.0, 0, 1), 7, dt), kneel = this.kneel = damp(this.kneel, cr > 0.6 && sp < 0.15 ? 1 : 0, 5, dt), K = sm(kneel);
    // the eyes and the head turn first, then the chest, the body comes last
    const HE = this.head; HE.lead = damp(HE.lead, clamp(wrap((s.goal ?? s.yaw) - s.yaw), -1.05, 1.05), 20, dt); const lead = HE.lead; const rs = O.restless ? (1 - aim) * (1 - mk) * O.restless : 0, rt = this.idleT, SD = this.sideNow = damp(this.sideNow ?? O.side, O.side + (rs ? 0.040 * rs * dart(rt * 0.33, 3) : 0), 3.2, dt); HE.yaw = damp(HE.yaw, clamp((s.lookYaw || 0) + (rs ? 0.85 * rs * dart(rt * 0.62, 1) : 0), -1.25, 1.25), rs ? 9 : 6, dt); HE.pitch = damp(HE.pitch, (s.lookPitch || 0) + (rs ? 0.20 * rs * dart(rt * 0.45, 2) : 0), 6, dt);  this.lowered = damp(this.lowered, clamp(Math.abs(lead) * 1.1 - 0.25, 0, 1), 11, dt);

    // ---- travel direction: walk forwards or backwards, legs turned by what is left
    if (sp > 0.2) { const a = Math.atan2(vlx, vlz); if (this.back ? Math.abs(a) < 1.25 : Math.abs(a) > 1.95) this.back = !this.back; const t = this.back ? wrap(a - PI) : a; this.a += wrap(t - this.a) * (1 - Math.exp(-11 * dt)); this.a = wrap(this.a); } else this.a = damp(this.a, 0, 5, dt);
    const a = this.a, low = this.low, v = Math.max(0.35, this.sp); let i = 0; while (i < LOCO.length - 2 && clip(LOCO[i + 1]).v < v) i++; const c0 = clip(LOCO[i]), c1 = clip(LOCO[i + 1]), w = clamp((v - c0.v) / (c1.v - c0.v), 0, 1), stride = lerp(c0.v * c0.dur, c1.v * c1.dur, w) * (1 - 0.12 * cr);
    const KD = KNEE[O.kneel || 0], lowG = s.g < 6 ? 1 : 0, air = this.air = damp(this.air || 0, Math.abs(s.vy || 0) > 1.6 ? 1 : 0, 7, dt); this.float = damp(this.float || 0, lowG * mk, 3, dt);   // on the moon: long, floating steps
    this.ph += dt * this.sp / (stride * (1 + 0.42 * this.float) * (1 - clamp(push * 1.5, 0, 0.30)) * (1 - 0.20 * aim * (1 - run))) * (this.back ? -1 : 1); this.ph -= Math.floor(this.ph); const ph = this.ph; c0.sample(ph, low.L, this.pp); if (w > 0.001) c1.sample(ph, low.L, this.pp, w); low.P[0].copy(this.pp); low.D[0].copy(low.L[0]); low.fk(B.lThigh, B.rToe + 1); const st = [0, 1].map((k) => { const S0 = c0.stance()[k], S1 = c1.stance()[k], g = (S, n) => S[Math.floor(ph * n) % n]; return lerp(g(S0, c0.n), g(S1, c1.n), w); });
    const swing = Math.cos(2 * PI * ph) * mk * (this.back ? 0.6 : 1), hipYaw = -swing * lerp(0.070, 0.135, run), chestYaw = swing * lerp(0.110, 0.200, run) * (1 - 0.55 * aim);   // hips and shoulders turn against each other (the left foot is in front at 0)
    // ---- standing: small shifts of a real person
    this.idleT += dt; const id = clip(s.pose || this.idle); id.sample(this.idleT / id.dur, this.IL, this.ip); const IP = this.ip, IL = this.IL; if (s.over && !s.over.greet) { const c = clip(s.over.name), u = s.over.t / c.dur, k = sm(s.over.t / 0.45) * sm((c.dur - s.over.t) / 0.45) * (s.over.f ?? 1); if (k > 0.001) c.sample(Math.min(u, 0.999), IL, IP, k); }
    // a blow that is too strong to stand: the foot on that side goes half a step, comes back later
    const SG = this.sg; SG.t += dt; const sgo = SG.t < 1.3 ? sm(SG.t / 0.16) * (1 - sm((SG.t - 0.62) / 0.5)) : 0, sgf = SG.t < 0.72 && SG.t > 0.03 ? 1 : 0;

    // ---- feet
    const bl = this.blade = damp(this.blade, G.long ? lerp(0.10, 0.12 + (G.turned || 0.3) * 0.55, aim) : lerp(0.05, 0.10, aim), 5, dt), F = this.F, bk = this.bulk, calm = (1 - aim) * (1 - K) * (1 - mk) * (1 - bk), want = this._want ||= [[0, 0, 0], [0, 0, 0]];
    want[0][0] = lerp(0.105 * O.wide, 0.120, aim) + 0.02 * K + 0.035 * bk; want[0][1] = lerp(0.03 + O.step, 0.155, aim) + 0.13 * K; want[0][2] = lerp(O.toeL, 0.08, aim); want[1][0] = -lerp(0.105 * O.wide, 0.150, aim) - 0.035 * bk; want[1][1] = lerp(-0.02 - O.step, -0.175, aim) - 0.20 * K; want[1][2] = -lerp(O.toeR, 0.46, aim) * (1 - K * 0.8); if (K > 0 && O.kneel) for (let k = 0; k < 2; k++) { const T = KNEEL[O.kneel][k]; for (let q = 0; q < 3; q++) want[k][q] = lerp(want[k][q], T[q], K); } if (sgf) { want[SG.k][0] += SG.x; want[SG.k][1] += SG.z; }
    // weight on one leg: the other foot goes forward and turns out; hips and feet may point somewhere else than the face
    if (calm > 0.01) { const e = clamp(SD / 0.055, -1, 1) * calm, k = e > 0 ? 1 : 0, m = Math.abs(e), o = k ? -1 : 1, y = O.yaw * calm; want[k][0] += o * 0.020 * m; want[k][1] += O.fore * m; want[k][2] += o * 0.14 * m; if (y) { const cy = Math.cos(y), sy = Math.sin(y); for (const q of want) { const x = q[0]; q[0] = x * cy + q[1] * sy; q[1] = q[1] * cy - x * sy; q[2] += y; } } }
    if (this.fresh || Math.hypot(F[0].x - s.x, F[0].z - s.z) > 1.7 * sc) { this.fresh = false; this.lag.w = null; F.forEach((f, k) => { const [x, z, y] = want[k]; f.x = wx(x, z); f.z = wz(x, z); f.yaw = s.yaw + y; f.t = 1; f.on = true; f.lock = false; f.ox = f.oz = 0; }); }   // new, or put somewhere else
    for (let k = 0; k < 2; k++) {
      const f = F[k], ank = low.P[k ? B.rFoot : B.lFoot], rot = low.D[k ? B.rFoot : B.lFoot], other = F[1 - k], ca = Math.cos(a), sa = Math.sin(a), lx = ank.x * (1 - 0.10 * cr) + (k ? -0.034 : 0.034) * bk, lz = ank.z, ax = lx * ca + lz * sa, az = -lx * sa + lz * ca;   // the path of the foot turns with the travel direction
      // moving: hold a loaded foot where it is on the ground
      const X0 = wx(ax, az), Z0 = wz(ax, az); if (mk > 0.35 && st[k] > 0.6) { if (!f.lock) { f.lock = true; f.lx = X0 + f.ox; f.lz = Z0 + f.oz; } const ex = f.lx - X0, ez = f.lz - Z0, e = Math.hypot(ex, ez); if (e > 0.20 * sc) f.lock = false; else { f.ox = ex; f.oz = ez; } } else f.lock = false; if (!f.lock) { const q = Math.exp(-13 * dt); f.ox *= q; f.oz *= q; }
      const mx = X0 + f.ox, mz = Z0 + f.oz;
      // standing: planted until the body has turned or moved away, then one step
      if (mk > 0.5) { f.x = mx; f.z = mz; f.yaw = s.yaw + a * 0.6 + (k ? -0.12 : 0.12); f.t = 1; } else {
        const [x, z, y] = want[k], dx = wx(x, z), dz = wz(x, z), dy = s.yaw + y, err = Math.hypot(dx - f.x, dz - f.z) / sc + Math.abs(wrap(dy - f.yaw)) * 0.20, hurry = sgf && SG.k === k;
        if (f.t < 1) { f.t = Math.min(1, f.t + dt / f.dur); if (f.t < 0.6) { f.tx = lerp(f.tx, dx, 0.2); f.tz = lerp(f.tz, dz, 0.2); f.ty += wrap(dy - f.ty) * 0.2; } const q = sm(f.t); f.x = lerp(f.fx, f.tx, q); f.z = lerp(f.fz, f.tz, q); f.yaw = f.fy + wrap(f.ty - f.fy) * q; } else if ((other.t >= 1 || hurry) && err > (hurry ? 0.08 : mk > 0.05 ? 0.10 : 0.15) && (hurry || err >= 0.7 * (Math.hypot(wx(want[1 - k][0], want[1 - k][1]) - other.x, wz(want[1 - k][0], want[1 - k][1]) - other.z)))) { f.t = 0; f.fx = f.x; f.fz = f.z; f.fy = f.yaw; f.tx = dx; f.tz = dz; f.ty = dy; f.dur = hurry ? 0.17 : clamp(0.36 - err * 0.18 - Math.abs(this.yawV) * 0.03, 0.18, 0.34); }
      }
      toM(_p, lerp(f.x, mx, mk), lerp(f.z, mz, mk)); const lift = f.t < 1 ? Math.sin(f.t * PI) * clamp(Math.hypot(f.tx - f.fx, f.tz - f.fz) * 0.35, 0.035, 0.09) : 0;
      if (s.ground) { const h = clamp((s.ground(lerp(f.x, mx, mk), lerp(f.z, mz, mk)) - s.y) / sc, -0.45, 0.45); f.g = damp(f.g, h, 16, dt); } else f.g = damp(f.g, 0, 8, dt);
      const rk = K * KD[k]; f.out.set(_p.x, lerp(R.b[B.lFoot].y + lift, ank.y * (1 + 0.5 * this.float), mk) + rk * 0.055 + f.g, _p.z); euler(_q, wrap(f.yaw - s.yaw), rk * 0.95 + (lift ? 0.25 * Math.sin(f.t * PI) : 0)); euler(_q2, a * 0.62, 0).multiply(rot); f.rot.copy(_q).slerp(_q2, mk);
    }

    if (air > 0.01) F.forEach((f, k) => { _v.set(k ? -0.13 : 0.12, this.hip - (k ? 0.62 : 0.56), k ? -0.20 : 0.10); f.out.lerp(_v, air); f.rot.slerp(axisQ(X, k ? 0.75 : 0.35, _q3), air); f.lock = false; });

    // ---- pelvis
    const drop = lerp(lerp(0.345, O.kneel === 2 ? 0.405 : 0.43, K), 0.30, mk) * cr + 0.040 * aim * (1 - 0.5 * cr) + 0.02 * run + O.sink * calm + 0.20 * Math.abs(push) * (1 - cr), gmin = Math.min(F[0].g, F[1].g), cx = (F[0].out.x + F[1].out.x) / 2, cz = (F[0].out.z + F[1].out.z) / 2; euler(_q, a * 0.42 + hipYaw, 0.05 * run).multiply(low.L[0]); euler(_q2, (wrap(F[0].yaw - s.yaw) + wrap(F[1].yaw - s.yaw)) * 0.40 - bl * 0.55 * (O.kneel === 1 ? 1 - 1.5 * K : 1), 0.05 * K + 0.15 * aim, SD * 1.7 * calm).multiply(IL[0]); D[0].copy(_q2).slerp(_q, mk); if (E.pr) D[0].premultiply(axisQ(Z, E.pr, _q3)); const ca = Math.cos(a), sa = Math.sin(a);
    P[0].set(lerp(cx + IP.x * 0.6 * (1 - aim) + SD * calm, this.pp.x * ca + this.pp.z * sa, mk) + E.px + SG.x * sgo * 0.12, lerp(IP.y, this.pp.y + this.float * 0.055 * Math.abs(Math.sin(ph * 2 * PI + 0.6)), mk) - drop * (1 - air) - Math.abs(SD) * 0.35 * calm + gmin * 0.85 * (1 - air) + E.py * (1 - 0.5 * cr), lerp(cz + 0.012 - 0.03 * K + 0.004 * aim, -this.pp.x * sa + this.pp.z * ca - 0.02 * cr, mk) + E.pz + SG.z * sgo * 0.12);

    // ---- torso: the spine shares the way from the pelvis to the chest
    for (let j = 1; j <= 5; j++) { L[j].copy(IL[j]); if (mk > 0.001) L[j].slerp(low.L[j], mk); } R.fk(1, 6); const relaxed = _q3.copy(D[3]), swayYaw = yawOf(relaxed); euler(_q, -swayYaw * lerp(0.75, 1, mk) + chestYaw + lead * 0.30, 0); relaxed.premultiply(_q); euler(_q2, G.long ? 0.06 : 0, 0.03 + O.lean + (s.bow || 0) + (rs ? 0.045 * rs * dart(rt * 0.28, 4) : 0) + cr * 0.20 + run * 0.175 * (1 - 0.95 * sm((this.sp - 3) / 2)) + mk * (1 - run) * 0.035 + (s.alert || 0) * 0.07 + push, -SD * 2.3 * calm); relaxed.premultiply(_q2); if (s.act?.type === 'throw') { const t = s.act.t / s.act.dur; relaxed.premultiply(euler(_q, (-0.62 * sm(t / 0.3) + 1.0 * sm((t - 0.32) / 0.28)) * sm((1 - t) / 0.3), 0.16 * sm((t - 0.35) / 0.2) * sm((1 - t) / 0.3))); }   // body turns into the throw
    const br = Math.sin(this.idleT * 1.55), turned = G.long ? (G.turned ??= clamp(0.20 + (G.butt.z - G.near - 0.42) * 1.7, 0.20, 0.44)) : 0.045, chest = euler(_q, -turned + chestYaw + lead * 0.42, (G.long ? 0.275 : 0.19) + cr * 0.06 + mk * 0.03 + run * 0.06 - this.pitch * 0.5 + br * 0.006, 0); chest.slerp(relaxed, 1 - lerp(0.10, 0.93, aim) * (1 - run * 0.15)); if (aim < 0.001) chest.copy(relaxed);
    if (E.busy > 0) chest.premultiply(euler(_q2, E.cy, E.cp + E.curl * 0.85, E.cr)); for (let j = 1; j <= 3; j++) { D[j].copy(D[0]).slerp(chest, [0.42, 0.76, 1][j - 1]); P[j].copy(R.off[j]).applyQuaternion(D[j - 1]).add(P[j - 1]); }
    // the weapon and the pack are heavy: they follow the steps of the body a little later
    { const g = this.lag, y = P[3].y + s.y / sc; if (g.w === null || Math.abs(y - g.w) > 0.4) { g.w = y; g.wv = 0; this.pack.w = y; this.pack.v = 0; } const spring = (o, w, z, max) => { const n = Math.max(1, Math.ceil(dt * w * 1.5)), h = dt / n; for (let e = 0; e < n; e++) { const t = y - (y - o.p0) * (1 - (e + 1) / n); o.v += (w * w * (t - o.w) - 2 * z * w * (o.v - o.vb)) * h; o.w += o.v * h; } o.w = clamp(o.w, y - max, y + max); return o.w - y; }; const vb = clamp((s.vy || 0) / sc, -3, 3); g.vb = this.pack.vb = Math.abs(vb) > 1.6 ? vb : 0; g.p0 ??= y; if (Math.abs(g.p0 - y) > 0.4) g.p0 = y; this.pack.p0 = g.p0; g.v ??= 0; g.y = spring(g, 13, 0.55, 0.065) * (1 - 0.72 * aim); this.pack.y = spring(this.pack, 18, 0.30, 0.036); g.p0 = y; const vx = clamp(chestYaw - (g.cy ?? 0), -1, 1); g.cy = damp(g.cy ?? chestYaw, chestYaw, 9, dt); g.x = vx; }

    // ---- shoulders
    const hold = this.how(s, G, aim, run, mk), side1 = this.off, flat = G.flat ??= G.long ? clamp((0.108 - G.sight.y + G.butt.y) / 0.040, 0, 1) : 0, up = (G.long ? 0.44 + 0.17 * flat : 0.10) * aim, fw = (G.long ? 0.30 : 0.26) * aim; euler(_q, 0, 0); axisQ(Z, lerp(0.03, G.long ? 0.07 : 0.10, aim) + br * 0.008, L[B.lClav]).multiply(axisQ(Y, -lerp(0.16, G.long ? 0.40 : 0.28, aim) + E.ls * 6.5, _q3)); axisQ(Z, -(0.02 * (1 - aim) + up) - br * 0.008, L[B.rClav]).multiply(axisQ(Y, 0.10 * (1 - aim) + fw - E.rs * 6.5, _q3));
    if (!s.free) { if (side1 > 0.001) L[B.lClav].slerp(_q4.copy(IL[B.lClav]).slerp(low.L[B.lClav], mk), side1); R.one(B.lClav); R.one(B.rClav); R.one(B.lUp); R.one(B.rUp); this.weapon(dt, s, G, aim, run, hold); } else { for (const j of [6, 7, 8, 9, 10, 11, 12, 13]) L[j].copy(IL[j]).slerp(low.L[j], mk); R.fk(6, 14); this.headAt(s, G, 0); const hw = s.work ? atWork(this, dt, s) : s.hands; for (const h of this.H) { mixHand(h.a, h.a, hw?.[h.side] || HAND.relax, 1 - Math.exp(-12 * dt)); fingers(R, h.side, h.a); } }
    this.twist('l'); this.twist('r');

    // ---- legs
    for (let k = 0; k < 2; k++) { const f = F[k], t = k ? B.rThigh : B.lThigh, q = k ? R.len.r : R.len.l; P[t].copy(R.off[t]).applyQuaternion(D[0]).add(P[0]); const out = k ? -1 : 1, py = lerp(wrap(f.yaw - s.yaw) * 0.65, a * 0.5, mk); _pole.set(out * (0.10 + 0.25 * cr * (1 - K) + (O.kneel === 2 ? 0.38 : KD[k] ? 0.10 : 0.05) * K), O.kneel === 2 ? 0 : -0.45 * K * KD[k], 1).applyQuaternion(axisQ(Y, py, _q3)); R.limb(t, f.out, _pole, q.thigh, q.calf); D[t + 2].copy(f.rot); L[t + 3].identity().slerp(low.L[t + 3], mk); if (K > 0 && KD[k]) L[t + 3].slerp(axisQ(X, -0.85, _q3), K * KD[k]); R.one(t + 3); }
    D[B.bag].copy(D[3]).multiply(euler(_q, -this.lag.x * 0.45, -this.pack.y * 2.2, this.lag.x * 0.40)); P[B.bag].copy(R.off[B.bag]).applyQuaternion(D[3]).add(P[3]); P[B.bag].y += this.pack.y; this.cloth(dt, s); R.matrices();
  }
  /** Which way the weapon is carried now: { a, b, k } = from carry a to carry b. */
  how(s, G, aim, run, mk) { const O = this.own, h = this._how ||= { a: CARRY.low, b: CARRY.port, k: 0 }; h.a = CARRY[G.long ? (O.carry === 'over' && G.butt.z - G.muzzle.z < 0.80 ? 'hang1' : O.carry) : 'low'] || CARRY.low; h.one = !G.long && O.one; h.k = run * (h.a.left === 'free' ? 0 : 1); void aim; void mk; void s; return h; }
  /** Weapon in the shoulder: puts it there (A, Aq) and returns how far the eye is from the sights, seen along the barrel. */
  shoulder(G, face) {
    const R = this.rig, { D, P } = R, A = this._ap ||= new V3(), Aq = this._aq ||= new Q4(), f = this._f ||= new V3(), up = this._up ||= new V3(), E = this.re; f.set(0, Math.sin(this.pitch), Math.cos(this.pitch)); up.set(0, Math.cos(this.pitch), -Math.sin(this.pitch)); euler(Aq, 0, -this.pitch).multiply(HALF);
    const eye = _w.copy(EYE).applyQuaternion(face), ln = R.off[5].length(), base = _v.copy(R.off[4]).applyQuaternion(D[3]).add(P[3]);
    if (!G.long) {   // pistol: both arms forward, sights in front of the eye
      _u.set(-0.012, 0.050, 0.034).add(base).add(eye); A.copy(_u).setX(_u.x * 0.55).addScaledVector(f, 0.392 - 0.02 * this.cr).addScaledVector(up, -G.sight.y); this.need = null; } else {
      // hollow of the shoulder: carried half by the chest, half by the collar bone
      const k = this.pocket, a = _p.copy(k).sub(R.b[3]).applyQuaternion(D[3]).add(P[3]), b = _t.copy(k).sub(R.b[B.rClav]).applyQuaternion(D[B.rClav]).add(P[B.rClav]); a.lerp(b, 0.55 + 0.20 * (G.flat || 0)).addScaledVector(f, -0.006 - 0.020 * (G.flat || 0)).addScaledVector(X, 0.008 * (G.flat || 0)); const c = G.butt.y - G.pad * 0.28; _t.set(0, c, G.butt.z).applyQuaternion(Aq); A.copy(a).sub(_t);
      // what the neck has to do so that the eye comes to the sights; what it cannot do, weapon and collar take over
      const wide = clamp((G.cheek || 0) - 0.017, 0, 0.014) + (this.own.hood || 0), dx = A.x + 0.010 + wide - base.x - eye.x, dy = _u.copy(A).sub(base).sub(eye).dot(up) + G.sight.y, nx = clamp(dx, -0.035, 0.02 + wide), ny = clamp(dy, ln * (0.32 - 0.10 * (G.flat || 0)), ln), rx = dx - nx, ry = dy - ny, gx = clamp(-rx * 0.55, 0, 0.030), gy = clamp(-ry * 0.60, 0, 0.062 - 0.024 * (G.flat || 0)); A.x += gx; A.addScaledVector(up, gy); const N = this.need ||= new V3(), sx = clamp(rx + gx, -0.030, 0.026), s2 = clamp(ry + gy, -0.045 - 0.040 * (G.flat || 0), 0.012); N.set(nx, 0, 0).addScaledVector(up, ny).addScaledVector(f, Math.sqrt(Math.max(1e-6, ln * ln - nx * nx - ny * ny))); this.slide = (this.slide || new V3()).set(sx, 0, 0).addScaledVector(up, s2).addScaledVector(f, clamp(-(ry) * 0.25, 0, 0.018)); this.miss = [rx + gx - sx, ry + gy - s2, gx, gy];
    }
    if (this.bulk) A.addScaledVector(up, (G.long ? -0.150 : -0.06) * this.bulk).addScaledVector(f, (G.long ? 0.115 : 0.05) * this.bulk).addScaledVector(X, (G.long ? -0.055 : 0) * this.bulk);   // space suit: the helmet leaves no room for the cheek, the weapon is held in front of the chest
    void E; return A;
  }
  /** Head and neck: look around when relaxed, cheek on the stock when aiming. */
  headAt(s, G, aim) {
    const R = this.rig, { D, P, L } = R, H = this.head, O = this.own, E = this.re; const on = aim * (1 - this.lowered * 0.6) * (1 - clamp(Math.abs(E.hp) + Math.abs(E.hr) + E.curl * 0.6 + E.lh * 0.3, 0, 0.8)); _q2.copy(L[4]).multiply(L[5]).slerp(ONE, 0.35); _q2.premultiply(euler(_q, H.yaw + O.turn + H.lead * 0.62, -H.pitch - 0.02 - O.chin + (s.nod || 0), O.tilt + (s.tilt || 0))); const face = _q2; if (aim > 0) face.slerp(this.face, aim); if (this.rk > 0.002) face.premultiply(euler(_q3, 0, 0.30 * this.rk, 0)); if (E.busy > 0) face.premultiply(euler(_q3, E.hy, E.hp + E.nod, E.hr));
    P[4].copy(R.off[4]).applyQuaternion(D[3]).add(P[3]); D[4].copy(D[3]).slerp(face, 0.45); if (O.neck) D[4].premultiply(axisQ(X, O.neck * (1 - aim), _q3)); if (this.need && on > 0) { _v.copy(R.off[5]).normalize(); _w.copy(this.need).normalize(); between(_v, _w, _q3).multiply(axisQ(Y, -0.10, _q4)); D[4].slerp(_q3, on); P[4].addScaledVector(this.slide, on); } else if (aim > 0) D[4].premultiply(axisQ(X, 0.22 * aim, _q3)); D[5].copy(face); P[5].copy(R.off[5]).applyQuaternion(D[4]).add(P[4]);
  }
  /** Weapon, head and arms. */
  weapon(dt, s, G, aim, run, how) {
    const R = this.rig, { D, P, L } = R, gq = this.gunQ, gp = this.gunP, O = this.own, E = this.re, mk = sm(this.mk), HL = this.H[0], HR = this.H[1], Hd = DATA.J.hands;
    euler(this.face ||= new Q4(), G.long ? -0.10 : -0.03, -this.pitch + (G.long ? 0.20 + 0.13 * (G.flat || 0) : 0.10), G.long ? 0.20 : 0.05); const A = this.shoulder(G, this.face), Aq = this._aq, f = this._f, up = this._up;
    // where the butt is in the weapon: everything below turns the weapon around it
    const pivot = _p.set(0, G.butt.y, G.butt.z), low = this.lowered * 0.30, sway = 0.0035 * Math.sin(this.idleT * 0.9) + 0.0025 * Math.sin(this.idleT * 2.3 + 1); _t.copy(pivot).applyQuaternion(Aq).add(A); euler(_q, E.gy + E.swing + this.lag.x * 0.10 * mk + sway, -E.gu + E.drop + low - this.lag.y * 0.5 + sway * 0.8 + 0.004 * Math.sin(this.idleT * 1.55), 0); Aq.premultiply(_q); A.copy(pivot).applyQuaternion(Aq).negate().add(_t).addScaledVector(f, -E.gz).addScaledVector(up, -E.sink - this.lowered * 0.02); A.y += this.lag.y;
    // relaxed: one of the ways of carrying, sinking into every step
    const lowP = this._lp ||= new V3(), lowQ = this._lq ||= new Q4(), put = (c, P0, Q0) => { const b = c === CARRY.low, r = c.r; euler(Q0, r[0] + (b ? O.gunYaw : O.gunYaw * 0.4), r[1] + (b ? O.gunDip : O.gunDip * 0.35), r[2] + (b ? O.gunRoll : 0)).premultiply(D[3]).multiply(HALF); if (c.g) P0.set(c.g[0] + 0, c.g[1], c.g[2]).applyQuaternion(D[3]).add(P[3]).sub(_w.copy(G.grip).applyQuaternion(Q0)); else P0.set(c.at[0], c.at[1] + (b ? O.gunLow : 0), c.at[2] + this.press).applyQuaternion(D[3]).add(P[B.rUp]).sub(_w.set(0, 0, G.butt.z).applyQuaternion(Q0)); };
    if (G.long) { put(how.a, lowP, lowQ); if (how.k > 0.001) { put(how.b, _u, _q4); lowP.lerp(_u, how.k); lowQ.slerp(_q4, how.k); } } else { euler(lowQ, 0.12 + O.gunYaw * 0.8, 0.95 + O.gunDip * 0.8 - 0.75 * run, 0).premultiply(D[3]).multiply(HALF); lowP.set(-0.045, -0.13 + O.gunLow * 1.3 + 0.05 * run, 0.30 + this.press * 0.5).applyQuaternion(D[3]).add(P[3]); }
    { const bob = this.lag.y; lowP.y += bob * 1.0; lowQ.premultiply(euler(_q, -this.lag.x * 0.70 * mk + E.swing * 0.5 + E.gy, -bob * 1.6 + E.drop * 0.35 - E.gu, 0)); lowP.y -= E.sink * 0.6; }
    if (this.bulk) lowP.addScaledVector(_t.set(0, -0.02, 1).applyQuaternion(D[3]), 0.105 * this.bulk); gp.copy(lowP).lerp(A, aim); gq.copy(lowQ).slerp(Aq, aim); const rl = s.reload ?? -1, act = s.act, wk = this.wk = damp(this.wk || 0, act?.type === 'work' ? 1 : 0, 7, dt), rk = this.rk = damp(this.rk || 0, rl >= 0 ? 1 : 0, 9, dt);
    // one hand is enough for a pistol that is not needed: the arm hangs and swings with the steps
    const one = this.one = damp(this.one || 0, how.one && rl < 0 && act?.type !== 'throw' ? 1 : 0, 6, dt) * (1 - aim), arm = (h, l, k) => { const u = l ? B.lUp : B.rUp, c = l ? B.lClav : B.rClav; for (let j = u; j <= u + 2; j++) { L[j].copy(this.IL[j]).slerp(this.low.L[j], mk); R.one(j); } h.fT ||= new V3(); h.fQ ||= new Q4(); h.fp ||= new V3(); h.fT.copy(P[u + 2]); h.fQ.copy(D[u + 2]); h.fp.copy(P[u + 1]).addScaledVector(_v.copy(P[u]).add(P[u + 2]), -0.5).normalize(); void c; void k; };
    if (one > 0.001) { arm(HR, false, one); const Q = _q4; euler(Q, 0.05, 1.12 - 0.20 * mk * Math.sin(2 * PI * this.ph), 0).multiply(HALF); this.palmAt(HR, Hd.r, G.grip, RS, _w.set(0, Math.cos(G.tilt), -Math.sin(G.tilt)), 0.027, Q); _t.copy(HR.fT).sub(HR.T); _t.x -= 0.035; _t.z += 0.02; gp.lerp(_t, one); gq.slerp(Q, one); }
    if (rk > 0.002) { const n = (c, w) => Math.exp(-(((rl - c) / w) ** 2)) * (rl >= 0 ? 1 : 0), jolt = n(0.70, 0.028) + 0.6 * n(0.84, 0.03), tug = n(0.20, 0.03); if (G.long) { gq.multiply(euler(_q, -0.16 * rk, (0.33 + 0.10 * jolt - 0.09 * tug) * rk, -0.60 * rk)); gp.addScaledVector(f, -0.045 * rk).addScaledVector(up, (-0.135 + 0.022 * jolt - 0.018 * tug) * rk); } else { gq.multiply(euler(_q, 0.12 * rk, (0.42 + 0.12 * jolt - 0.10 * tug) * rk, -0.45 * rk)); gp.addScaledVector(f, -0.115 * rk).addScaledVector(up, (-0.105 + 0.025 * jolt - 0.018 * tug) * rk); } }   // weapon tilted and pulled in while the magazine is changed
    if (wk > 0.002) { euler(_q, 0.95, 1.02, 0.25).premultiply(D[3]).multiply(HALF); gq.slerp(_q, wk); _t.set(-0.02, -0.07, 0.215 + this.press).applyQuaternion(D[3]).add(P[3]); gp.lerp(_t, wk); }   // hangs on the sling, hands free
    D[B.gun].copy(gq); P[B.gun].copy(gp); D[B.mag].copy(gq); P[B.mag].copy(gp); this.headAt(s, G, aim * (1 - 0.85 * rk));

    // ---- right hand on the grip: palm to the left, fingers forward
    const WR = G.wrist === undefined ? (G.wrist = G.long && G.mag === null ? wrist(R, G) : null) : G.wrist, wr = WR ? 1 - aim * 0.55 : 0, tl = WR ? lerp(G.tilt, 1.15, wr) : G.tilt; this.palmAt(HR, Hd.r, G.grip, WR ? WR.palm : G.long ? RP : RS, _w.set(0, Math.cos(tl), -Math.sin(tl)), G.long ? 0.030 : 0.027, gq); HR.T.add(gp); HR.pole.set(lerp(-0.62, -0.58 - 0.42 * (G.flat || 0), aim), lerp(-1, -1 + 0.28 * (G.flat || 0), aim), lerp(-0.30, -0.35, aim)); if (one > 0) HR.pole.lerp(HR.fp, one); HR.want.set((aim > 0.6 && rl < 0) || (aim < 0.3 && how.a.g) ? HAND.fire : HAND.safe); if (WR && aim < 0.6) HR.want.set(WR.a);
    if (act?.type === 'throw' || wk > 0.002) { const t = act?.type === 'throw' ? act.t / act.dur : 0, key = this._k1 ||= new V3(), w = act?.type === 'throw' ? sm(t / 0.18) * sm((1 - t) / 0.22) : wk; if (act?.type === 'throw') path(key, t, THROW); else key.set(-0.09 + 0.05 * Math.sin(this.idleT * 3.1), 0.86 - 0.33 * this.cr + 0.04 * Math.sin(this.idleT * 4.3), 0.42 + 0.05 * Math.cos(this.idleT * 2.7)); HR.T.lerp(key, w); HR.Q.slerp(euler(_q, 0, act?.type === 'throw' ? -1.2 : -0.9, 0).multiply(axisQ(Z, -0.5, _q2)), w); _v.set(-0.75, act?.type === 'throw' ? -0.4 : -1, -0.25); HR.pole.lerp(_v, w); if (w > 0.4) HR.want.set(act?.type === 'throw' ? (t < 0.5 ? HAND.pinch : HAND.open) : HAND.pinch); }
    this.reach(HR, false);

    // ---- left hand: around the handguard as far out as the arm reaches, or over the right hand
    const free = this.off = damp(this.off, (how.one || (how.a.left === 'free' && G.long)) && aim < 0.5 && rl < 0 ? 1 : 0, 8, dt); if (G.long) {
      const reach = (R.len.l.up + R.len.l.fore) * 0.935, K = G.grab ||= hold(R, G), z1 = G.near; let z = G.fore.z; for (let n = 0; n < 5; n++) { this.palmAt(HL, Hd.l, _p.set(G.fore.x, G.fore.y, z), K.palm, K.across, K.gap[0], gq); HL.T.add(gp); if (HL.T.distanceTo(P[B.lUp]) <= reach || z >= z1) break; z = Math.min(z1, z + 0.035); } this.foreZ = damp(this.foreZ ?? z, z, 10, dt); { const u = G.near > G.fore.z + 0.004 ? clamp((this.foreZ - G.fore.z) / (G.near - G.fore.z), 0, 1) : 0; this.palmAt(HL, Hd.l, _p.set(G.fore.x, lerp(G.fore.y, G.rear[0], u), this.foreZ), K.palm, K.across, lerp(K.gap[0], K.gap[1], u), gq); HL.T.add(gp); mixHand(HL.want, K.a[0], K.a[1], u); } HL.pole.set(lerp(0.42, 0.80, aim), lerp(-1, -0.85, aim), lerp(-0.05, 0, aim)); } else { this.palmAt(HL, Hd.l, _p.set(G.grip.x + 0.012, G.grip.y - 0.012, G.grip.z - 0.018), PP, PC, 0.052, gq); HL.T.add(gp); HL.want.set(HAND.over); HL.pole.set(0.42, -1, -0.05); }
    const top = this.top = damp(this.top || 0, how.a.left === 'top' && G.long && aim < 0.5 && rl < 0 ? 1 - run : 0, 7, dt); if (top > 0.001) { const T = (this._tt ||= { T: new V3(), Q: new Q4() }); this.palmAt(T, Hd.l, _p.set(-0.004, Math.max(0.050, G.rear[0] + 0.028), Math.min(G.near + 0.075, -0.045)), TOPP, TOPC, 0.026, gq); T.T.add(gp); HL.T.lerp(T.T, top); HL.Q.slerp(T.Q, top); HL.pole.normalize().lerp(_v.set(0.75, -0.62, -0.10), top); if (top > 0.4) HL.want.set(HAND.relax); }
    if (free > 0.001) { arm(HL, true, free); HL.T.lerp(HL.fT, free); HL.Q.slerp(HL.fQ, free); HL.pole.normalize().lerp(HL.fp, free); if (free > 0.4) HL.want.set(HAND.relax); }
    if (E.lh > 0.01) { const w = Math.min(1, E.lh); _t.set(0.27, 0.02 - 0.10 * w, 0.24).applyQuaternion(D[3]).add(P[3]); HL.T.lerp(_t, w * 0.85); HL.Q.slerp(_q.copy(D[3]).multiply(euler(_q2, 0.2, -0.7, -0.5)), w * 0.7); _v.set(1, -0.8, -0.3); HL.pole.normalize().lerp(_v, w); if (w > 0.25) HL.want.set(HAND.open); }   // thrown off by a hit
    if (rk > 0.002 && rl >= 0) this.magazine(rl, G, gq, gp, HL); else if (wk > 0.002) { _c1.set(0.12 + 0.05 * Math.cos(this.idleT * 2.9), 0.84 - 0.33 * this.cr + 0.04 * Math.cos(this.idleT * 3.7), 0.40 + 0.06 * Math.sin(this.idleT * 2.3)); HL.T.lerp(_c1, wk); HL.Q.slerp(euler(_q, 0, -0.9, 0).multiply(axisQ(Z, 0.5, _q2)), wk); HL.pole.set(0.5, -1, -0.25); HL.want.set(HAND.pinch); }
    this.reach(HL, true); const q = 1 - Math.exp(-16 * dt); for (const h of this.H) { mixHand(h.a, h.a, h.want, q); fingers(R, h.side, h.a); }
  }
  /** Left hand while loading: magazine out, down to the pouch, a new one in, slap. */
  magazine(rl, G, gq, gp, HL) {
    const { D, P } = this.rig, m = G.mag || G.grip, key = (this._k2 ||= new V3()), T0 = HL.T, at = (x, y, z) => new V3(x, y, z).applyQuaternion(gq).add(gp), pouch = _t.set(0.15, 0.13, 0.15 + this.press).applyQuaternion(D[0]).add(P[0]), y0 = G.long ? -0.085 : -0.105, z0 = m.z, pts = [[0, T0.clone()], [0.13, at(0.05, y0, z0)], [0.20, at(0.05, y0, z0)], [0.30, at(0.06, y0 - 0.15, z0 + 0.03)], [0.42, pouch.clone()], [0.50, pouch.clone()], [0.61, at(0.05, y0 - 0.12, z0 + 0.02)], [0.68, at(0.05, y0, z0)], [0.76, at(0.05, y0, z0)], [0.84, at(0.055, 0.075, z0 + 0.09)], [1, T0.clone()]]; path(key, rl, pts); T0.copy(key); HL.pole.set(0.5, -1, -0.25); HL.want.set(rl > 0.08 && rl < 0.72 ? HAND.pinch : rl < 0.9 ? HAND.open : HL.want);
    const gone = rl > 0.20 && rl < 0.68; if (gone) { if (rl > 0.36 && rl < 0.47) P[B.mag].set(0, -30, 0); else P[B.mag].copy(gp).add(T0).sub(at(0.05, y0, z0)); }
  }
  /** Rotation and wrist of a hand whose palm centre is `gap` away from a point of the weapon; palm / across: directions in the weapon (across = little finger -> index). The weapon is turned by Q and lies at the origin. */
  palmAt(h, H, at, palm, across, gap, Q) { const b = (H.q ||= basis(new Q4(), new V3(...H.across), new V3(...H.palm)).invert()), c = _c1.copy(across).addScaledVector(palm, -across.dot(palm)).normalize(); basis(h.Q, c, palm).multiply(b).premultiply(Q); gap += 0.012 * this.bulk; _c1.fromArray(H.along).multiplyScalar(0.078).addScaledVector(_c2.fromArray(H.palm), gap).applyQuaternion(h.Q); h.T.copy(at).applyQuaternion(Q).sub(_c1); }
  /** Arm to the wrist position of a hand. */
  reach(h, l) { const R = this.rig, i = l ? B.lUp : B.rUp, q = l ? R.len.l : R.len.r; R.limb(i, h.T, h.pole, q.up, q.fore); R.D[i + 2].copy(h.Q); }
  /** Helper bones: forearm skin turns with the hand, the shoulder does not turn with the upper arm. */
  twist(s) {
    const R = this.rig, { D, P, b } = R, F = B[s + 'Fore'], H = B[s + 'Hand'], T = B[s + 'ForeTw'], Up = B[s + 'Up'], W = B[s + 'UpSw'], C = B[s + 'Clav'], ax = (R['ax' + s] ||= b[H].clone().sub(b[F]).normalize()), q = _q.copy(D[F]).invert().multiply(D[H]), k = q.x * ax.x + q.y * ax.y + q.z * ax.z, l = Math.hypot(k, q.w) || 1; let g = 2 * Math.atan2(k / l, q.w / l); if (g > PI) g -= 2 * PI; if (g < -PI) g += 2 * PI; D[T].copy(D[F]).multiply(axisQ(ax, g * 0.7, _q2)); P[T].copy(P[F]);
    const u = (R['up' + s] ||= b[F].clone().sub(b[Up]).normalize()), from = _v.copy(u).applyQuaternion(D[C]), to = _w.copy(P[F]).sub(P[Up]).normalize(); D[W].copy(between(from, to, _q)).multiply(D[C]); P[W].copy(P[Up]);
  }
  /** Coat tails and capes: hang down, are pushed by the thighs, lag behind the movement. */
  cloth(dt, s) {
    const R = this.rig, { D, P } = R, S = (this.sk ||= [0, 1, 2, 3, 4, 5].map(() => ({ x: 0, vx: 0, y: 0, vy: 0, z: 0, vz: 0 }))), th = (k) => { _v.set(0, -1, 0).applyQuaternion(D[k ? B.rThigh : B.lThigh]); return _v; }, back = clamp(this.sp * 0.10 * (this.back ? -1 : 1), -0.3, 0.5);
    [[B.skFL, 0, 1], [B.skFR, 1, 1], [B.skBL, 0, -1], [B.skBR, 1, -1]].forEach(([i, k, f], n) => { const d = th(k), push = Math.atan2(d.z, -d.y), side = Math.asin(clamp(d.x, -1, 1)), q = S[n], tx = f > 0 ? Math.max(push * 0.92, -0.05) : Math.min(push * 0.75, 0.05) - back * 0.35, tz = side * 0.7; q.vx += ((tx - q.x) * 130 - q.vx * 15) * dt; q.x += q.vx * dt; if (f > 0) q.x = Math.max(q.x, push * 0.85); q.vz += ((tz - q.z) * 130 - q.vz * 15) * dt; q.z += q.vz * dt; euler(_q, 0, -q.x); _q.premultiply(axisQ(Z, q.z, _q2)); D[i].copy(_q).multiply(axisQ(Y, yawOf(D[0]), _q2)); P[i].copy(R.off[i]).applyQuaternion(D[0]).add(P[0]); });
    // front of an open coat: pushed a little by a walking leg, swings aside like a door when the thigh comes up (kneeling, running)
    const py = yawOf(D[0]); for (let k = 0; k < 2; k++) { const d = th(k), i = k ? B.coatR : B.coatL, o = k ? -1 : 1, push = Math.max(0, Math.atan2(d.z, -d.y)), u = sm((push - 0.45) / 0.5), q = S[4 + k], T = { x: lerp(push * 0.55, 0.16, u) - back * 0.12, y: o * (lerp(0.06 + 0.45 * push, 1.05, u) + Math.max(0, back) * 0.5), z: o * lerp(0.02, 0.06, u) + Math.asin(clamp(d.x, -1, 1)) * 0.4 }; for (const e of ['x', 'y', 'z']) { const v = 'v' + e; q[v] += ((T[e] - q[e]) * 150 - q[v] * 17) * dt; q[e] += q[v] * dt; } euler(_q, py + q.y, -q.x).multiply(axisQ(Z, q.z, _q2)); D[i].copy(_q); P[i].copy(R.off[i]).applyQuaternion(D[0]).add(P[0]); }
    const c = (this.cp ||= { x: 0, v: 0 }), tx = clamp(back * 1.2 + this.cr * 0.1, -0.1, 0.8); c.v += ((tx - c.x) * 60 - c.v * 9) * dt; c.x += c.v * dt; P[B.cape1].copy(R.off[B.cape1]).applyQuaternion(D[3]).add(P[3]); D[B.cape1].copy(D[3]).slerp(euler(_q, yawOf(D[3]), c.x * 0.5), 0.6); P[B.cape2].copy(R.off[B.cape2]).applyQuaternion(D[B.cape1]).add(P[B.cape1]); D[B.cape2].copy(D[B.cape1]).multiply(axisQ(X, c.x * 0.6, _q)); void s;
  }
  /** Without a will of its own: skirts hang down, lie on the thigh that is under them and on the ground, never stand off. g0, g1: height of the ground under the hips. */
  clothDead(dt, g0 = -9, g1 = -9) { const R = this.rig, { D, P } = R, S = (this.dk ||= []), k = 1 - Math.exp(-15 * dt); [[B.skFL, B.lThigh, 0.30, g0], [B.skFR, B.rThigh, 0.30, g1], [B.skBL, B.lThigh, 0.75, g0], [B.skBR, B.rThigh, 0.75, g1], [B.coatL, B.lThigh, 0.35, g0], [B.coatR, B.rThigh, 0.35, g1]].forEach(([i, t, w, g], n) => {
      P[i].copy(R.off[i]).applyQuaternion(D[0]).add(P[0]); const th = _v.set(0, -1, 0).applyQuaternion(D[t]), tr = _w.set(0, -1, 0).applyQuaternion(D[0]), d = _u.copy(th).lerp(tr, 0.25).addScaledVector(Y, -w).normalize(), lo = clamp((g + 0.035 - P[i].y) / 0.46, -1, 0.05); if (d.y < lo) { const l = Math.hypot(d.x, d.z) || 1e-3, q = Math.sqrt(1 - lo * lo) / l; if (l < 0.05) d.addScaledVector(th, 0.5); d.set(d.x * q, lo, d.z * q).normalize(); }
      const a = d.dot(tr); if (a < 0.10) d.addScaledVector(tr, 0.10 - a).normalize(); const s = (S[n] ||= tr.clone()); s.lerp(d, k).normalize(); D[i].copy(between(tr, s, _q)).multiply(D[0]); }); D[B.cape1].copy(D[3]); P[B.cape1].copy(R.off[B.cape1]).applyQuaternion(D[3]).add(P[3]); D[B.cape2].copy(D[3]).slerp(D[0], 0.5); P[B.cape2].copy(R.off[B.cape2]).applyQuaternion(D[B.cape1]).add(P[B.cape1]); void dt; }
  /** One shot fired: k = strength of the recoil (1 = assault rifle). */
  shot(k = 1, gun = null) { this.re.shot(k, gun ? !!gun.long : true); }
  /** Hit by a bullet travelling along (x, z) in model space. part: hit part · side: metres to the left of the middle of the body · blocked: the armour held. */
  hit(x, z, k = 1, part = 'thorax', blocked = false, side = 0) { const l = Math.hypot(x, z) || 1, n = this.re.hit(part, x / l, z / l, k, side, blocked); if (n > 0 && this.mk < 0.4) { const G = this.sg; G.t = 0; G.x = x / l * n; G.z = z / l * n; G.k = Math.abs(x) > 0.45 * l ? (x > 0 ? 0 : 1) : z > 0 ? 0 : 1; } }
}
/** Left hand around the handguard of a weapon: from below on the left, fingers up the far side. Once per weapon. */
function hold(R, G) {
  const palm = LP.clone(), o = { palm, across: LC.clone(), gap: [], a: [] }; for (const [hw, hh] of [G.fr, [G.rear[1], G.rear[2]]]) { const c = Math.min(0.012, hw * 0.5), gap = (hw - c) * Math.abs(palm.x) + (hh - c) * Math.abs(palm.y) + c + 0.011, h = { T: new V3(), Q: new Q4() }; Pose.prototype.palmAt.call({ bulk: 0 }, h, DATA.J.hands.l, _p.set(0, 0, 0), palm, LC, gap, ONE); o.gap.push(gap); o.a.push(grasp(R, 'l', h.Q, h.T, bar(0, hw, hh, c), true)); } return o;
}
/** Right hand around the thin part of a stock that has no pistol grip: fingers close underneath, the thumb over the top. Once per weapon. */
function wrist(R, G) { const palm = RP.clone(), h = { T: new V3(), Q: new Q4() }; Pose.prototype.palmAt.call({ bulk: 0 }, h, DATA.J.hands.r, G.grip, palm, new V3(0, Math.cos(1.15), -Math.sin(1.15)), 0.030, ONE); return { palm, a: grasp(R, 'r', h.Q, h.T, bar(G.grip.y, 0.017, 0.022, 0.014)) }; }
/** Kneeling: which knee is down (left, right), and where the feet stand for the second and third way ([left, forward, turned] of the left and the right foot). 0 right knee (as measured), 1 left knee, 2 squatting on both feet, the right heel up. */
const KNEE = [[0, 1], [1, 0], [0, 0.36]], KNEEL = [null, [[0.110, -0.215, 0.10], [-0.150, 0.175, -0.30]], [[0.170, 0.105, 0.34], [-0.165, -0.085, -0.36]]];
/** Nervous people: holds a value for a while, then jumps to the next one. */
const dart = (t, n) => { const i = Math.floor(t), h = (k) => { const q = Math.sin(k * 91.7 + n * 47.3) * 43758.5; return (q - Math.floor(q)) * 2 - 1; }; return lerp(h(i - 1), h(i), sm((t - i) / 0.16)); };
/** How one person stands: width of the feet, one foot forward, toes, weight on one leg (metres to the left), bend of the back, head, and how the weapon is carried. style: what the outfit prescribes (wardrobe.js). */
function habits(style) { const r = (a, b) => a + Math.random() * (b - a), side = Math.random() < 0.3 ? 0 : r(0.022, 0.048) * (Math.random() < 0.5 ? 1 : -1), dip = r(-0.42, 0.34); return { wide: r(0.8, 1.45), step: r(-0.075, 0.075), toeL: r(0.02, 0.42), toeR: r(0.05, 0.46), side, lean: r(-0.035, 0.06), turn: r(-0.12, 0.12), tilt: r(-0.05, 0.05), chin: 0, neck: 0, gunDip: dip, gunYaw: r(-0.16, 0.14) - dip * 0.35, gunRoll: r(-0.18, 0.16), gunLow: dip < -0.15 ? r(-0.13, -0.07) : r(-0.055, 0.015), carry: 'low', one: false, yaw: r(-0.25, 0.25), fore: 0.085, sink: 0, ...style }; }
/** Smooth way through timed points [[t, V3] …]. */
function path(o, t, K) { let i = 0; while (i < K.length - 2 && K[i + 1][0] < t) i++; return o.lerpVectors(K[i][1], K[i + 1][1], sm((t - K[i][0]) / (K[i + 1][0] - K[i][0]))); }
const THROW = [[0, new V3(-0.25, 1.15, 0.30)], [0.32, new V3(-0.42, 1.62, -0.22)], [0.52, new V3(-0.22, 1.86, 0.28)], [0.66, new V3(-0.04, 1.42, 0.52)], [0.82, new V3(0.04, 1.05, 0.38)], [1, new V3(-0.15, 1.1, 0.35)]];
const _c1 = new V3(), _c2 = new V3(), RP = new V3(-0.93, 0, 0.36).normalize(), RS = new V3(-0.90, 0, 0.42).normalize(), LP = new V3(0.50, 0.86, 0.02).normalize(), LC = new V3(-0.44, 0.28, -0.80).normalize(), PP = new V3(0.95, 0.05, 0.20).normalize(), PC = new V3(0, 0.94, -0.34).normalize(), TOPP = new V3(0.16, -0.98, 0.10).normalize(), TOPC = new V3(-0.86, -0.12, 0.50).normalize();
