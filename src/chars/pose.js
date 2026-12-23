// ============================================================
// GREYZONE — people: how a body moves.
//   legs     motion-captured walking / running cycles, turned towards the direction of travel, played at the speed the
//            body really has; feet that carry weight are held in place in the world, standing people take real steps
//   torso    follows the legs when relaxed, the target when aiming
//   weapon   lies in the shoulder (or in the hands), both hands are brought to their grips
// Input per frame: see Pose.step(). Everything is computed in the model space of the person (metres, +z forward, +x left).
// ============================================================
import * as THREE from 'three';
import { DATA } from './assets.js';
import { Rig, B, X, Y, Z, clip, clamp, lerp, sm, damp, wrap, basis, axisQ, between } from './rig.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, PI = Math.PI;
const LOCO = ['walk1', 'walk2', 'walk3', 'run1', 'run2', 'run3'];
const _p = new V3(), _q = new Q4(), _q2 = new Q4(), _q3 = new Q4(), _v = new V3(), _w = new V3(), _u = new V3(), _t = new V3(), _pole = new V3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const euler = (q, yaw, pitch, roll = 0) => q.setFromEuler(_e.set(pitch, yaw, roll));   // pitch > 0 leans / looks down
const HALF = axisQ(Y, PI);   // gun space (barrel -z) -> model space
/** Generic long gun, replaced by the numbers of the real one (weapons in chars.json). */
export const GUN = { long: true, grip: new V3(0, -0.018, 0.049), fore: new V3(0, 0.05, -0.30), near: -0.17, butt: new V3(0, 0.03, 0.27), sight: new V3(0, 0.125, -0.07), muzzle: new V3(0, 0.058, -0.67), tilt: 0.30 };

export class Pose {
  constructor(rig = new Rig()) {
    this.rig = rig; this.low = new Rig(); this.pp = new V3(); this.ip = new V3(); this.IL = rig.L.map(() => new Q4());
    this.mk = 0; this.a = 0; this.back = false; this.ph = Math.random(); this.sp = 0; this.cr = 0; this.aim = 0; this.pitch = 0; this.run = 0; this.idleT = Math.random() * 40; this.idle = Math.random() < 0.5 ? 'idle1' : 'idle2'; this.blade = 0; this.hip = 0.873; this.own = habits();
    this.F = [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, on: false, t: 1, fx: 0, fz: 0, fy: 0, tx: 0, tz: 0, ty: 0, dur: 0.3, ox: 0, oz: 0, lock: false, lx: 0, lz: 0, g: 0, gp: 0, out: new V3(), rot: new Q4() })); this.fresh = true; this.bulk = 0; this.kick = 0; this.kickV = 0; this.flinch = new V3(); this.flV = new V3(); this.yawV = 0; this.lastYaw = 0; this.kneel = 0; this.gunP = new V3(); this.gunQ = new Q4(); this.head = { yaw: 0, pitch: 0 }; this.foreZ = null;
  }
  /** s: x y z yaw scale · vx vz (world m/s) · crouch 0..1 · aim 0..1 · pitch (up +) · lookYaw lookPitch (head when relaxed) · gun (see GUN) · ground(x, z) -> height (near people) · reload -1 | 0..1 · seat: clip name for scripted poses */
  step(dt, s) {
    const R = this.rig, { D, P, L } = R, sc = s.scale || 1, cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), vlx = (s.vx * cy - s.vz * sy) / sc, vlz = (s.vx * sy + s.vz * cy) / sc, sp = Math.hypot(vlx, vlz), G = s.gun || GUN;
    const toM = (o, x, z) => { const dx = (x - s.x) / sc, dz = (z - s.z) / sc; o.x = dx * cy - dz * sy; o.z = dx * sy + dz * cy; return o; }, wx = (x, z) => s.x + sc * (x * cy + z * sy), wz = (x, z) => s.z + sc * (-x * sy + z * cy);
    const yv = clamp(wrap(s.yaw - this.lastYaw) / Math.max(dt, 1e-3), -8, 8); this.lastYaw = s.yaw; this.yawV = damp(this.yawV, yv, 10, dt);
    this.mk = damp(this.mk, sp > 0.22 ? 1 : 0, sp > 0.22 ? 9 : 7, dt); if (this.mk < 0.003) this.mk = 0; this.sp = damp(this.sp, sp, 12, dt); this.cr = damp(this.cr, s.crouch || 0, 9, dt); this.aim = damp(this.aim, s.aim ?? 0, s.aim > this.aim ? 9 : 5, dt); this.pitch = damp(this.pitch, s.pitch || 0, 14, dt);
    const mk = sm(this.mk), cr = this.cr, aim = sm(this.aim), run = this.run = damp(this.run, clamp((sp - 2.9) / 1.0, 0, 1) * (1 - aim), 7, dt), kneel = this.kneel = damp(this.kneel, cr > 0.6 && sp < 0.15 ? 1 : 0, 5, dt), K = sm(kneel);

    // ---- travel direction: walk forwards or backwards, legs turned by what is left
    if (sp > 0.2) { const a = Math.atan2(vlx, vlz); if (this.back ? Math.abs(a) < 1.25 : Math.abs(a) > 1.95) this.back = !this.back; const t = this.back ? wrap(a - PI) : a; this.a += wrap(t - this.a) * (1 - Math.exp(-11 * dt)); this.a = wrap(this.a); } else this.a = damp(this.a, 0, 5, dt);
    const a = this.a, low = this.low, v = Math.max(0.35, this.sp); let i = 0; while (i < LOCO.length - 2 && clip(LOCO[i + 1]).v < v) i++; const c0 = clip(LOCO[i]), c1 = clip(LOCO[i + 1]), w = clamp((v - c0.v) / (c1.v - c0.v), 0, 1), stride = lerp(c0.v * c0.dur, c1.v * c1.dur, w) * (1 - 0.12 * cr);
    const lowG = s.g < 6 ? 1 : 0, air = this.air = damp(this.air || 0, Math.abs(s.vy || 0) > 1.6 ? 1 : 0, 7, dt); this.float = damp(this.float || 0, lowG * mk, 3, dt);   // on the moon: long, floating steps
    this.ph += dt * this.sp / (stride * (1 + 0.42 * this.float)) * (this.back ? -1 : 1); this.ph -= Math.floor(this.ph); const ph = this.ph; c0.sample(ph, low.L, this.pp); if (w > 0.001) c1.sample(ph, low.L, this.pp, w); low.P[0].copy(this.pp); low.D[0].copy(low.L[0]); low.fk(B.lThigh, B.rToe + 1); const st = [0, 1].map((k) => { const S0 = c0.stance()[k], S1 = c1.stance()[k], g = (S, n) => S[Math.floor(ph * n) % n]; return lerp(g(S0, c0.n), g(S1, c1.n), w); });
    // ---- standing: small shifts of a real person
    this.idleT += dt; const id = clip(s.pose || this.idle); id.sample(this.idleT / id.dur, this.IL, this.ip); const IP = this.ip, IL = this.IL; if (s.over) { const c = clip(s.over.name), u = s.over.t / c.dur, k = sm(s.over.t / 0.45) * sm((c.dur - s.over.t) / 0.45); if (k > 0.001) c.sample(Math.min(u, 0.999), IL, IP, k); }

    // ---- feet
    const bl = this.blade = damp(this.blade, G.long ? lerp(0.10, 0.30, aim) : lerp(0.05, 0.12, aim), 5, dt), F = this.F, bk = this.bulk, O = this.own, calm = (1 - aim) * (1 - K) * (1 - mk) * (1 - bk), want = [[lerp(0.105 * O.wide, 0.115, aim) + 0.02 * K + 0.035 * bk, lerp(0.03 + O.step, 0.15, aim) + 0.13 * K, lerp(O.toeL, 0.10, aim)], [-lerp(0.105 * O.wide, 0.135, aim) - 0.035 * bk, lerp(-0.02 - O.step, -0.15, aim) - 0.20 * K, -lerp(O.toeR, 0.42, aim) * (1 - K * 0.8)]];
    if (this.fresh || Math.hypot(F[0].x - s.x, F[0].z - s.z) > 1.7 * sc) { this.fresh = false; F.forEach((f, k) => { const [x, z, y] = want[k]; f.x = wx(x, z); f.z = wz(x, z); f.yaw = s.yaw + y; f.t = 1; f.on = true; f.lock = false; f.ox = f.oz = 0; }); }   // new, or put somewhere else
    for (let k = 0; k < 2; k++) {
      const f = F[k], ank = low.P[k ? B.rFoot : B.lFoot], rot = low.D[k ? B.rFoot : B.lFoot], other = F[1 - k], ca = Math.cos(a), sa = Math.sin(a), lx = ank.x * (1 - 0.10 * cr) + (k ? -0.034 : 0.034) * bk, lz = ank.z, ax = lx * ca + lz * sa, az = -lx * sa + lz * ca;   // the path of the foot turns with the travel direction
      // moving: hold a loaded foot where it is on the ground
      const X0 = wx(ax, az), Z0 = wz(ax, az); if (mk > 0.35 && st[k] > 0.6) { if (!f.lock) { f.lock = true; f.lx = X0 + f.ox; f.lz = Z0 + f.oz; } const ex = f.lx - X0, ez = f.lz - Z0, e = Math.hypot(ex, ez); if (e > 0.20 * sc) f.lock = false; else { f.ox = ex; f.oz = ez; } } else f.lock = false; if (!f.lock) { const q = Math.exp(-13 * dt); f.ox *= q; f.oz *= q; }
      const mx = X0 + f.ox, mz = Z0 + f.oz;
      // standing: planted until the body has turned or moved away, then one step
      if (mk > 0.5) { f.x = mx; f.z = mz; f.yaw = s.yaw + a * 0.6 + (k ? -0.12 : 0.12); f.t = 1; } else {
        const [x, z, y] = want[k], dx = wx(x, z), dz = wz(x, z), dy = s.yaw + y, err = Math.hypot(dx - f.x, dz - f.z) / sc + Math.abs(wrap(dy - f.yaw)) * 0.20;
        if (f.t < 1) { f.t = Math.min(1, f.t + dt / f.dur); if (f.t < 0.6) { f.tx = lerp(f.tx, dx, 0.2); f.tz = lerp(f.tz, dz, 0.2); f.ty += wrap(dy - f.ty) * 0.2; } const q = sm(f.t); f.x = lerp(f.fx, f.tx, q); f.z = lerp(f.fz, f.tz, q); f.yaw = f.fy + wrap(f.ty - f.fy) * q; } else if (other.t >= 1 && err > (mk > 0.05 ? 0.10 : 0.15) && err >= 0.7 * (Math.hypot(wx(...want[1 - k]) - other.x, wz(...want[1 - k]) - other.z))) { f.t = 0; f.fx = f.x; f.fz = f.z; f.fy = f.yaw; f.tx = dx; f.tz = dz; f.ty = dy; f.dur = clamp(0.36 - err * 0.18 - Math.abs(this.yawV) * 0.03, 0.2, 0.34); }
      }
      toM(_p, lerp(f.x, mx, mk), lerp(f.z, mz, mk)); const lift = f.t < 1 ? Math.sin(f.t * PI) * clamp(Math.hypot(f.tx - f.fx, f.tz - f.fz) * 0.35, 0.035, 0.09) : 0;
      if (s.ground) { const h = clamp((s.ground(lerp(f.x, mx, mk), lerp(f.z, mz, mk)) - s.y) / sc, -0.45, 0.45); f.g = damp(f.g, h, 16, dt); } else f.g = damp(f.g, 0, 8, dt);
      const rk = k ? K : 0; f.out.set(_p.x, lerp(R.b[B.lFoot].y + lift, ank.y * (1 + 0.5 * this.float), mk) + rk * 0.055 + f.g, _p.z); euler(_q, wrap(f.yaw - s.yaw), rk * 0.95 + (lift ? 0.25 * Math.sin(f.t * PI) : 0)); euler(_q2, a * 0.62, 0).multiply(rot); f.rot.copy(_q).slerp(_q2, mk);
    }

    if (air > 0.01) F.forEach((f, k) => { _v.set(k ? -0.13 : 0.12, this.hip - (k ? 0.62 : 0.56), k ? -0.20 : 0.10); f.out.lerp(_v, air); f.rot.slerp(axisQ(X, k ? 0.75 : 0.35, _q3), air); f.lock = false; });

    // ---- pelvis
    const drop = lerp(lerp(0.345, 0.43, K), 0.30, mk) * cr + 0.030 * aim + 0.02 * mk * aim, gmin = Math.min(F[0].g, F[1].g), cx = (F[0].out.x + F[1].out.x) / 2, cz = (F[0].out.z + F[1].out.z) / 2; euler(_q, a * 0.42, 0).multiply(low.L[0]); euler(_q2, (wrap(F[0].yaw - s.yaw) + wrap(F[1].yaw - s.yaw)) * 0.40 - bl * 0.55, 0.05 * K, O.side * 1.7 * calm).multiply(IL[0]); D[0].copy(_q2).slerp(_q, mk); const ca = Math.cos(a), sa = Math.sin(a);
    P[0].set(lerp(cx + IP.x * 0.6 * (1 - aim) + O.side * calm, this.pp.x * ca + this.pp.z * sa, mk), lerp(IP.y, this.pp.y + this.float * 0.055 * Math.abs(Math.sin(ph * 2 * PI + 0.6)), mk) - drop * (1 - air) - Math.abs(O.side) * 0.35 * calm + gmin * 0.85 * (1 - air), lerp(cz + 0.012 - 0.03 * K, -this.pp.x * sa + this.pp.z * ca - 0.02 * cr, mk));

    { const q = this.flinch; P[0].x -= q.z * 0.10; P[0].z += q.x * 0.10; P[0].y -= Math.hypot(q.x, q.z) * 0.13; }   // a hit goes through the knees too

    // ---- torso: chest direction, the spine shares the way from the pelvis
    const FL = this.flinch, fv = this.flV; for (const q of ['x', 'y', 'z']) { fv[q] += (-FL[q] * 190 - fv[q] * 17) * dt; FL[q] += fv[q] * dt; } this.kickV += (-this.kick * 420 - this.kickV * 30) * dt; this.kick += this.kickV * dt;
    for (let j = 1; j <= 5; j++) { L[j].copy(IL[j]); if (mk > 0.001) L[j].slerp(low.L[j], mk); } R.fk(1, 6); const relaxed = _q3.copy(D[3]), swayYaw = Math.atan2(2 * (relaxed.w * relaxed.y + relaxed.x * relaxed.z), 1 - 2 * (relaxed.y * relaxed.y + relaxed.z * relaxed.z)); euler(_q, -swayYaw * 0.75, 0); relaxed.premultiply(_q); euler(_q2, G.long ? 0.06 : 0, 0.03 + O.lean + cr * 0.20 + run * 0.10 + (s.alert || 0) * 0.07, -O.side * 2.3 * calm); relaxed.premultiply(_q2); if (s.act?.type === 'throw') { const t = s.act.t / s.act.dur; relaxed.premultiply(euler(_q, (-0.62 * sm(t / 0.3) + 1.0 * sm((t - 0.32) / 0.28)) * sm((1 - t) / 0.3), 0.16 * sm((t - 0.35) / 0.2) * sm((1 - t) / 0.3))); }   // body turns into the throw
    const chest = euler(_q, -(G.long ? 0.44 : 0.10) + FL.y, 0.10 + cr * 0.10 + mk * 0.05 - this.pitch * 0.55 + FL.x - this.kick * 0.20, FL.z); chest.slerp(relaxed, 1 - lerp(0.12, 0.90, aim)); for (let j = 1; j <= 3; j++) { D[j].copy(D[0]).slerp(chest, [0.32, 0.68, 1][j - 1]); P[j].copy(R.off[j]).applyQuaternion(D[j - 1]).add(P[j - 1]); }
    // ---- head: looks around when relaxed, cheek on the stock when aiming
    const H = this.head; H.yaw = damp(H.yaw, clamp(s.lookYaw || 0, -1.25, 1.25), 6, dt); H.pitch = damp(H.pitch, s.lookPitch || 0, 6, dt); euler(_q2, H.yaw + O.turn, -H.pitch - 0.02, O.tilt).multiply(_q3.copy(L[4]).multiply(L[5]).slerp(_u4, 0.35)); euler(_q3, 0, -this.pitch + 0.05, G.long ? -0.17 : -0.03); const face = _q2.slerp(_q3, aim); D[4].copy(D[3]).slerp(face, 0.45); if (aim > 0) D[4].premultiply(axisQ(X, 0.14 * aim, _q3)); P[4].copy(R.off[4]).applyQuaternion(D[3]).add(P[3]); D[5].copy(face); P[5].copy(R.off[5]).applyQuaternion(D[4]).add(P[4]);
    // ---- shoulders
    const port = run * (1 - aim); axisQ(Z, lerp(0.03, 0.09, aim), L[B.lClav]).multiply(axisQ(Y, -lerp(0.16, 0.36, aim), _q3)); axisQ(Z, -lerp(0.02, 0.13, aim), L[B.rClav]).multiply(axisQ(Y, lerp(0.10, 0.20, aim), _q3)); if (!s.free) { R.one(B.lClav); R.one(B.rClav); R.one(B.lUp); R.one(B.rUp); this.hold(dt, s, G, aim, port, K); } else { for (const j of [6, 7, 8, 9, 10, 11, 12, 13]) L[j].copy(IL[j]).slerp(low.L[j], mk); R.fk(6, 14); }
    this.twist('l'); this.twist('r');

    // ---- legs
    for (let k = 0; k < 2; k++) { const f = F[k], t = k ? B.rThigh : B.lThigh, q = k ? R.len.r : R.len.l; P[t].copy(R.off[t]).applyQuaternion(D[0]).add(P[0]); const out = k ? -1 : 1, py = lerp(wrap(f.yaw - s.yaw) * 0.65, a * 0.5, mk); _pole.set(out * (0.10 + 0.25 * cr * (1 - K)) + (k ? -0.10 : 0.05) * K, k ? -0.45 * K : 0, 1).applyQuaternion(axisQ(Y, py, _q3)); R.limb(t, f.out, _pole, q.thigh, q.calf); D[t + 2].copy(f.rot); L[t + 3].identity().slerp(low.L[t + 3], mk); if (k && K > 0) L[t + 3].slerp(axisQ(X, -0.85, _q3), K); R.one(t + 3); }
    this.cloth(dt, s); R.matrices();
  }
  /** Weapon and arms. */
  hold(dt, s, G, aim, port, K) {
    const R = this.rig, { D, P } = R, Hd = DATA.J.hands, gq = this.gunQ, gp = this.gunP; void K;
    // aiming: the sight line passes through the eye, the butt sits in the shoulder
    const f = _v.set(0, Math.sin(this.pitch), Math.cos(this.pitch)), up = _u.set(0, Math.cos(this.pitch), -Math.sin(this.pitch)), eye = _w.set(-0.031, 0.0965, 0.084).applyQuaternion(D[5]).add(P[5]), sh = _t.set(-0.022, 0.012, 0.062).applyQuaternion(D[3]).add(P[B.rUp]), A = this._ap ||= new V3(), Aq = this._aq ||= new Q4();
    if (G.long) { const k = sh.clone().sub(eye).addScaledVector(up, G.sight.y).dot(f) + G.butt.z; A.copy(eye).addScaledVector(up, -G.sight.y).addScaledVector(f, k); } else A.copy(eye).addScaledVector(f, 0.42).addScaledVector(up, -G.sight.y - 0.01).setX(eye.x * 0.5);
    if (this.bulk) A.addScaledVector(up, (G.long ? -0.150 : -0.06) * this.bulk).addScaledVector(f, (G.long ? 0.115 : 0.05) * this.bulk).addScaledVector(X, (G.long ? -0.055 : 0) * this.bulk);   // space suit: the helmet leaves no room for the cheek, the weapon is held in front of the chest
    const FL = this.flinch; euler(Aq, 0, -this.pitch); A.addScaledVector(f, -this.kick * 0.070 - Math.hypot(FL.x, FL.z) * 0.10).addScaledVector(up, this.kick * 0.012 - Math.hypot(FL.x, FL.z) * 0.22); Aq.multiply(axisQ(X, -this.kick * 0.12 - FL.x * 0.5, _q3)).multiply(axisQ(Y, FL.y * 0.8 - FL.z * 0.4, _q3)); Aq.multiply(HALF);
    // relaxed: muzzle low across the body · running: across the chest
    const lowP = this._lp ||= new V3(), lowQ = this._lq ||= new Q4(); const O = this.own; if (G.long) { euler(lowQ, lerp(0.62 + O.gunYaw, 1.02, port), lerp(0.66 + O.gunDip, -0.52, port), lerp(-0.30 + O.gunRoll, 0.10, port)).premultiply(D[3]); _w.set(0, 0, 1).applyQuaternion(lowQ); _t.set(lerp(-0.012, 0.05, port), lerp(-0.075 + O.gunLow, -0.21, port), lerp(0.075, 0.10, port)).applyQuaternion(D[3]).add(P[B.rUp]); lowP.copy(_t).addScaledVector(_w, G.butt.z); } else { euler(lowQ, 0.12 + O.gunYaw * 0.8, 0.95 + O.gunDip * 0.8, 0).premultiply(D[3]); lowP.set(-0.045, -0.13 + O.gunLow * 1.3, 0.30).applyQuaternion(D[3]).add(P[3]); } lowQ.multiply(HALF);
    if (this.bulk) lowP.addScaledVector(_t.set(0, -0.02, 1).applyQuaternion(D[3]), 0.105 * this.bulk); gp.copy(lowP).lerp(A, aim); gq.copy(lowQ).slerp(Aq, aim); const rl = s.reload ?? -1, act = s.act, wk = this.wk = damp(this.wk || 0, act?.type === 'work' ? 1 : 0, 7, dt), rk = this.rk = damp(this.rk || 0, rl >= 0 ? 1 : 0, 9, dt);
    if (rk > 0.002) { gq.multiply(euler(_q, -0.10 * rk, 0.20 * rk, -0.42 * rk)); gp.addScaledVector(f, -0.05 * rk).addScaledVector(up, -0.055 * rk); }   // weapon tilted and pulled in while the magazine is changed
    if (wk > 0.002) { euler(_q, 0.95, 1.02, 0.25).premultiply(D[3]).multiply(HALF); gq.slerp(_q, wk); _t.set(-0.02, -0.07, 0.215).applyQuaternion(D[3]).add(P[3]); gp.lerp(_t, wk); }   // hangs on the sling, hands free
    D[B.gun].copy(gq); P[B.gun].copy(gp); D[B.mag].copy(gq); P[B.mag].copy(gp);
    // right hand on the grip: palm to the left, fingers forward
    this.grab('r', Hd.r, G, _p.copy(G.grip), _v.set(-0.995, 0, -0.10).normalize(), _w.set(0, Math.cos(G.tilt), -Math.sin(G.tilt)), 0.030, 1);
    if (act?.type === 'throw' || wk > 0.002) { const t = act?.type === 'throw' ? act.t / act.dur : 0, T0 = this.T, key = this._k1 ||= new V3(), w = act?.type === 'throw' ? sm(t / 0.18) * sm((1 - t) / 0.22) : wk; if (act?.type === 'throw') path(key, t, THROW); else key.set(-0.09 + 0.05 * Math.sin(this.idleT * 3.1), 0.86 - 0.33 * this.cr + 0.04 * Math.sin(this.idleT * 4.3), 0.42 + 0.05 * Math.cos(this.idleT * 2.7)); T0.lerp(key, w); this.HQ.slerp(euler(_q, 0, act?.type === 'throw' ? -1.2 : -0.9, 0).multiply(axisQ(Z, -0.5, _q2)), w); this.reach('r', T0, act?.type === 'throw' ? 0.6 : 0); }
    // left hand under the handguard, as far out as the arm reaches
    const Lh = this.grab.bind(this, 'l', Hd.l, G); if (G.long) { const reach = (R.len.l.up + R.len.l.fore) * 0.985; let z = G.fore.z; for (let n = 0; n < 5; n++) { this.handAt('l', Hd.l, _p.set(G.fore.x, G.fore.y, z), LP, LC, 0.040); if (this.T.distanceTo(P[B.lUp]) <= reach || z > G.near) break; z += 0.045; } this.foreZ = damp(this.foreZ ?? z, z, 10, dt); Lh(_p.set(G.fore.x, G.fore.y, this.foreZ), LP, LC, 0.040, 1); } else Lh(_p.set(G.grip.x + 0.012, G.grip.y - 0.012, G.grip.z - 0.018), PP, PC, 0.052, 1);
    if (rk > 0.002 && rl >= 0) {   // left hand: magazine out, down to the pouch, new one in, slap
      const m = G.mag || G.grip, T0 = this.T, key = (this._k2 ||= new V3()), at = (x, y, z) => new V3(x, y, z).applyQuaternion(gq).add(gp), pouch = _t.set(0.15, 0.13, 0.15).applyQuaternion(D[0]).add(P[0]), y0 = G.long ? -0.085 : -0.105, z0 = m.z, pts = [[0, T0.clone()], [0.13, at(0.05, y0, z0)], [0.20, at(0.05, y0, z0)], [0.30, at(0.06, y0 - 0.15, z0 + 0.03)], [0.42, pouch.clone()], [0.50, pouch.clone()], [0.61, at(0.05, y0 - 0.12, z0 + 0.02)], [0.68, at(0.05, y0, z0)], [0.76, at(0.05, y0, z0)], [0.84, at(0.055, 0.075, z0 + 0.09)], [1, T0.clone()]]; path(key, rl, pts); T0.lerp(key, 1); this.reach('l', T0, 0);
      const gone = rl > 0.20 && rl < 0.68; if (gone) { if (rl > 0.36 && rl < 0.47) P[B.mag].set(0, -30, 0); else P[B.mag].copy(gp).add(T0).sub(at(0.05, y0, z0)); }
    } else if (wk > 0.002) { const T0 = this.T; _c1.set(0.12 + 0.05 * Math.cos(this.idleT * 2.9), 0.84 - 0.33 * this.cr + 0.04 * Math.cos(this.idleT * 3.7), 0.40 + 0.06 * Math.sin(this.idleT * 2.3)); T0.lerp(_c1, wk); this.HQ.slerp(euler(_q, 0, -0.9, 0).multiply(axisQ(Z, 0.5, _q2)), wk); this.reach('l', T0, 0); }
  }
  /** Rotation and wrist position of a hand whose palm centre lies on a point of the gun. palm / across: directions in gun space (across = little finger -> index). */
  handAt(side, H, at, palm, across, gap) { const Q = this.gunQ, T = (this.T ||= new V3()), HQ = (this.HQ ||= new Q4()), b = (H.q ||= basis(new Q4(), new V3(...H.across), new V3(...H.palm)).invert()), c = _c1.copy(across).addScaledVector(palm, -across.dot(palm)).normalize(); basis(HQ, c, palm).multiply(b).premultiply(Q); T.copy(at).applyQuaternion(Q).add(this.gunP); gap += 0.012 * this.bulk; _c1.fromArray(H.along).multiplyScalar(0.078).addScaledVector(_c2.fromArray(H.palm), gap).applyQuaternion(HQ); T.sub(_c1); return side; }
  grab(side, H, G, at, palm, across, gap) {
    this.handAt(side, H, at, palm, across, gap); const R = this.rig, l = side === 'l', i = l ? B.lUp : B.rUp, q = l ? R.len.l : R.len.r; const pole = _pole.set(l ? 0.42 : -0.62, -1, l ? -0.05 : -0.30).applyQuaternion(axisQ(Y, l ? -0.2 : -0.25, _q3)); R.limb(i, this.T, pole, q.up, q.fore); R.D[i + 2].copy(this.HQ);
  }
  /** Arm to the wrist position T with the hand turned as HQ. */
  reach(side, T, up) { const R = this.rig, l = side === 'l', i = l ? B.lUp : B.rUp, q = l ? R.len.l : R.len.r; _pole.set(l ? 0.5 : -0.75, -1 + up, -0.25); R.limb(i, T, _pole, q.up, q.fore); R.D[i + 2].copy(this.HQ); }
  /** Helper bones: forearm skin turns with the hand, the shoulder does not turn with the upper arm. */
  twist(s) {
    const R = this.rig, { D, P, b } = R, F = B[s + 'Fore'], H = B[s + 'Hand'], T = B[s + 'ForeTw'], Up = B[s + 'Up'], W = B[s + 'UpSw'], C = B[s + 'Clav'], ax = (R['ax' + s] ||= b[H].clone().sub(b[F]).normalize()), q = _q.copy(D[F]).invert().multiply(D[H]), k = q.x * ax.x + q.y * ax.y + q.z * ax.z, l = Math.hypot(k, q.w) || 1; let g = 2 * Math.atan2(k / l, q.w / l); if (g > PI) g -= 2 * PI; if (g < -PI) g += 2 * PI; D[T].copy(D[F]).multiply(axisQ(ax, g * 0.7, _q2)); P[T].copy(P[F]);
    const u = (R['up' + s] ||= b[F].clone().sub(b[Up]).normalize()), from = _v.copy(u).applyQuaternion(D[C]), to = _w.copy(P[F]).sub(P[Up]).normalize(); D[W].copy(between(from, to, _q)).multiply(D[C]); P[W].copy(P[Up]);
  }
  /** Coat tails and capes: hang down, are pushed by the thighs, lag behind the movement. */
  cloth(dt, s) {
    const R = this.rig, { D, P } = R, S = (this.sk ||= [0, 1, 2, 3, 4, 5].map(() => ({ x: 0, vx: 0, y: 0, vy: 0, z: 0, vz: 0 }))), th = (k) => { _v.set(0, -1, 0).applyQuaternion(D[k ? B.rThigh : B.lThigh]); return _v; }, back = clamp(this.sp * 0.10 * (this.back ? -1 : 1), -0.3, 0.5);
    [[B.skFL, 0, 1], [B.skFR, 1, 1], [B.skBL, 0, -1], [B.skBR, 1, -1]].forEach(([i, k, f], n) => { const d = th(k), push = Math.atan2(d.z, -d.y), side = Math.asin(clamp(d.x, -1, 1)), q = S[n], tx = f > 0 ? Math.max(push * 0.92, -0.05) : Math.min(push * 0.75, 0.05) - back * 0.35, tz = side * 0.7; q.vx += ((tx - q.x) * 130 - q.vx * 15) * dt; q.x += q.vx * dt; if (f > 0) q.x = Math.max(q.x, push * 0.85); q.vz += ((tz - q.z) * 130 - q.vz * 15) * dt; q.z += q.vz * dt; euler(_q, 0, -q.x); _q.premultiply(axisQ(Z, q.z, _q2)); const y = Math.atan2(2 * (D[0].w * D[0].y + D[0].x * D[0].z), 1 - 2 * (D[0].y * D[0].y + D[0].z * D[0].z)); D[i].copy(_q).multiply(axisQ(Y, y, _q2)); P[i].copy(R.off[i]).applyQuaternion(D[0]).add(P[0]); });
    // front of an open coat: pushed a little by a walking leg, swings aside like a door when the thigh comes up (kneeling, running)
    const py = Math.atan2(2 * (D[0].w * D[0].y + D[0].x * D[0].z), 1 - 2 * (D[0].y * D[0].y + D[0].z * D[0].z)); for (let k = 0; k < 2; k++) { const d = th(k), i = k ? B.coatR : B.coatL, o = k ? -1 : 1, push = Math.max(0, Math.atan2(d.z, -d.y)), u = sm((push - 0.45) / 0.5), q = S[4 + k], T = { x: lerp(push * 0.55, 0.16, u) - back * 0.12, y: o * (lerp(0.06 + 0.45 * push, 1.05, u) + Math.max(0, back) * 0.5), z: o * lerp(0.02, 0.06, u) + Math.asin(clamp(d.x, -1, 1)) * 0.4 }; for (const e of ['x', 'y', 'z']) { const v = 'v' + e; q[v] += ((T[e] - q[e]) * 150 - q[v] * 17) * dt; q[e] += q[v] * dt; } euler(_q, py + q.y, -q.x).multiply(axisQ(Z, q.z, _q2)); D[i].copy(_q); P[i].copy(R.off[i]).applyQuaternion(D[0]).add(P[0]); }
    const c = (this.cp ||= { x: 0, v: 0 }), tx = clamp(back * 1.2 + this.cr * 0.1, -0.1, 0.8); c.v += ((tx - c.x) * 60 - c.v * 9) * dt; c.x += c.v * dt; P[B.cape1].copy(R.off[B.cape1]).applyQuaternion(D[3]).add(P[3]); D[B.cape1].copy(D[3]).slerp(euler(_q, Math.atan2(2 * (D[3].w * D[3].y + D[3].x * D[3].z), 1 - 2 * (D[3].y * D[3].y + D[3].z * D[3].z)), c.x * 0.5), 0.6); P[B.cape2].copy(R.off[B.cape2]).applyQuaternion(D[B.cape1]).add(P[B.cape1]); D[B.cape2].copy(D[B.cape1]).multiply(axisQ(X, c.x * 0.6, _q)); void s;
  }
  clothDead(dt) { const R = this.rig, { D, P } = R; [[B.skFL, B.lThigh], [B.skFR, B.rThigh], [B.skBL, B.lThigh], [B.skBR, B.rThigh], [B.coatL, B.lThigh], [B.coatR, B.rThigh]].forEach(([i, t]) => { D[i].copy(D[0]).slerp(D[t], 0.75); P[i].copy(R.off[i]).applyQuaternion(D[0]).add(P[0]); }); D[B.cape1].copy(D[3]); P[B.cape1].copy(R.off[B.cape1]).applyQuaternion(D[3]).add(P[3]); D[B.cape2].copy(D[3]).slerp(D[0], 0.5); P[B.cape2].copy(R.off[B.cape2]).applyQuaternion(D[B.cape1]).add(P[B.cape1]); void dt; }
  shot(k = 1) { this.kickV += 13 * k; }
  /** Hit by a bullet travelling along (x, z) in model space. */
  hit(x, z, k = 1) { this.flV.x += z * 12 * k; this.flV.z += -x * 12 * k; this.flV.y += (Math.random() - 0.5) * 13 * k; }
}
/** How one person stands: width of the feet, one foot forward, toes, weight on one leg (metres to the left), bend of the back, head, and where the weapon hangs. */
function habits() { const r = (a, b) => a + Math.random() * (b - a), side = Math.random() < 0.3 ? 0 : r(0.022, 0.048) * (Math.random() < 0.5 ? 1 : -1), dip = r(-0.42, 0.34); return { wide: r(0.8, 1.45), step: r(-0.075, 0.075), toeL: r(0.02, 0.42), toeR: r(0.05, 0.46), side, lean: r(-0.035, 0.06), turn: r(-0.12, 0.12), tilt: r(-0.05, 0.05), gunDip: dip, gunYaw: r(-0.16, 0.14) - dip * 0.35, gunRoll: r(-0.18, 0.16), gunLow: dip < -0.15 ? r(-0.13, -0.07) : r(-0.055, 0.015) }; }
/** Smooth way through timed points [[t, V3] …]. */
function path(o, t, K) { let i = 0; while (i < K.length - 2 && K[i + 1][0] < t) i++; return o.lerpVectors(K[i][1], K[i + 1][1], sm((t - K[i][0]) / (K[i + 1][0] - K[i][0]))); }
const THROW = [[0, new V3(-0.25, 1.15, 0.30)], [0.32, new V3(-0.42, 1.62, -0.22)], [0.52, new V3(-0.22, 1.86, 0.28)], [0.66, new V3(-0.04, 1.42, 0.52)], [0.82, new V3(0.04, 1.05, 0.38)], [1, new V3(-0.15, 1.1, 0.35)]];
const _u4 = new Q4(), _c1 = new V3(), _c2 = new V3(), LP = new V3(0.62, 0.78, 0.05).normalize(), LC = new V3(-0.549, 0.480, -0.677).normalize(), PP = new V3(0.95, 0.05, 0.20).normalize(), PC = new V3(0, 0.94, -0.34).normalize();
