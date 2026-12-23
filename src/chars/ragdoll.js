// ============================================================
// GREYZONE — people: falling. Joints become points held together by distances; for the first moments the muscles still
// hold the last pose (in the legs less than in the trunk), then the body gives way in the direction of the hit.
// Works in the model space of the place where the person stood. world: { x, y, z, yaw, scale, ground(x, z, y), wall(a, b) }
// ============================================================
import * as THREE from 'three';
import { B, X, Y, clamp, damp, axisQ, basis, between } from './rig.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
// points: 0 hipL 1 hipR 2 shoulderL 3 shoulderR 4 head 5 elbowL 6 elbowR 7 handL 8 handR 9 kneeL 10 kneeR 11 footL 12 footR
const J = [B.lThigh, B.rThigh, B.lUp, B.rUp, B.head, B.lFore, B.rFore, B.lHand, B.rHand, B.lCalf, B.rCalf, B.lFoot, B.rFoot], RAD = [0.105, 0.105, 0.085, 0.085, 0.10, 0.05, 0.05, 0.035, 0.035, 0.06, 0.06, 0.05, 0.05], MASS = [3, 3, 3, 3, 1.6, 0.8, 0.8, 0.5, 0.5, 1.6, 1.6, 0.8, 0.8];
const LINKS = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3, 0.7], [1, 2, 0.7], [2, 4], [3, 4], [2, 5], [3, 6], [5, 7], [6, 8], [0, 9], [1, 10], [9, 11], [10, 12]], FAR = [[4, 0, 0.62], [4, 1, 0.62], [7, 2, 0.22], [8, 3, 0.22], [11, 0, 0.34], [12, 1, 0.34], [9, 10, 0.13], [11, 12, 0.12], [9, 2, 0.30], [10, 3, 0.30], [5, 0, 0.18], [6, 1, 0.18], [7, 4, 0.16], [8, 4, 0.16]];
const OPEN = [[9, 2, 0.74], [10, 3, 0.70], [11, 0, 0.60], [12, 1, 0.68], [4, 9, 0.95], [4, 10, 0.95]];
const HC = new V3(0, 0.105, 0.012), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _q = new Q4(), _x = new V3();
export class Ragdoll {
  /** push: { x, y, z } velocity (m/s, model space) given to the hit part · part: hit part · vel: movement of the person (model space) */
  constructor(pose, world, push, part, vel) {
    this.pose = pose; const R = this.R = pose.rig; this.w = world; this.p = J.map((j) => (j === B.head ? HC.clone().applyQuaternion(R.D[B.head]).add(R.P[B.head]) : R.P[j].clone())); this.o = this.p.map((p) => p.clone()); this.t = 0; this.still = 0; this.done = false; this.gravity = world.gravity || 9.8;
    const rest = (a) => (a === 4 ? HC.clone().add(R.b[B.head]) : R.b[J[a]]); this.links = LINKS.map(([a, b, k = 1]) => [a, b, rest(a).distanceTo(rest(b)), k]);
    const head = part === 'head', leg = part === 'legL' || part === 'legR', r = Math.random(); this.kind = head ? 'limp' : leg ? 'knees' : r < 0.32 ? 'knees' : r < 0.80 ? 'thrown' : 'limp'; this.tone = this.kind === 'limp' ? 0.10 : this.kind === 'knees' ? 0.55 : 0.34;
    const hit = { head: [4], thorax: [2, 3], stomach: [0, 1], armL: [5, 2], armR: [6, 3], legL: [9], legR: [10] }[part] || [2, 3], k = this.kind === 'thrown' ? 1.7 : this.kind === 'knees' ? 0.25 : 0.8, dt = 1 / 60; this.p.forEach((p, i) => { const f = hit.includes(i) ? 1 : i === 4 ? 0.8 : i < 4 ? 0.62 : i < 9 ? 0.5 : 0.06; this.o[i].x -= (vel.x + push.x * k * f) * dt; this.o[i].y -= (vel.y + push.y * k * f) * dt; this.o[i].z -= (vel.z + push.z * k * f) * dt; });
    this.shape = this.p.map((p) => p.clone().sub(this.p[0].clone().add(this.p[1]).multiplyScalar(0.5))); this.side = Math.random() < 0.5 ? 1 : -1; this.g = this.p.map(() => 0); this.gt = 0; this.gun = { p: R.P[B.gun].clone(), q: R.D[B.gun].clone(), v: new V3(vel.x, 0, vel.z), w: (Math.random() - 0.5) * 6, flat: null }; this.held = Math.random() < 0.35 ? 0.35 : 0.12; this.acc = 0; this.first = true;
  }
  step(dt) {
    if (this.done) return; this.acc += Math.min(dt, 0.05); let n = 0; while (this.acc >= 1 / 60 && n++ < 3) { this.acc -= 1 / 60; this.sim(1 / 60); } this.write(dt);
  }
  sim(h) {
    const { p, o, w } = this, t = (this.t += h), tone = t < this.tone ? (1 - t / this.tone) ** 1.5 : 0, G = this.gravity * h * h; let mv = 0;
    // muscles: hold the pose around the hips; legs give way first
    if (tone > 0) { const c = _a.copy(p[0]).add(p[1]).multiplyScalar(0.5), k = tone * 0.30; for (let i = 2; i < 13; i++) { const s = this.kind === 'knees' && i >= 9 ? 0 : i >= 9 ? 0.35 : 1; if (!s) continue; const T = _b.copy(this.shape[i]).add(c); p[i].addScaledVector(T.sub(p[i]), k * s); } if (this.kind === 'knees') { p[9].z += tone * 0.004; p[10].z += tone * 0.004; } else if (this.kind === 'thrown') { const L = _b.set(0, 0, 0); void L; } }
    for (let i = 0; i < 13; i++) { const P = p[i], O = o[i], vx = (P.x - O.x) * 0.992, vy = (P.y - O.y) * 0.996, vz = (P.z - O.z) * 0.992; O.copy(P); P.x += vx; P.y += vy - G; P.z += vz; mv = Math.max(mv, Math.abs(vx) + Math.abs(vy) + Math.abs(vz)); }
    // heights of the ground under every point: refreshed a few times per second
    if ((this.gt -= h) <= 0) { this.gt = 0.05; const cy = Math.cos(w.yaw), sy = Math.sin(w.yaw), s = w.scale || 1; for (let i = 0; i < 13; i++) { const X0 = w.x + s * (p[i].x * cy + p[i].z * sy), Z0 = w.z + s * (-p[i].x * sy + p[i].z * cy); this.g[i] = (w.ground(X0, Z0, w.y + Math.max(0.1, p[i].y * s)) - w.y) / s; } }
    const front = _x.copy(p[0]).sub(p[1]).cross(_b.copy(p[2]).add(p[3]).sub(p[0]).sub(p[1])).normalize();   // forward direction of the trunk
    for (let it = 0; it < 7; it++) {
      for (const [a, b, d, k] of this.links) { _a.copy(p[b]).sub(p[a]); const l = _a.length() || 1e-4, e = (l - d) / l * k, ma = MASS[b] / (MASS[a] + MASS[b]); p[a].addScaledVector(_a, e * ma); p[b].addScaledVector(_a, -e * (1 - ma)); }
      for (const [a, b, d] of FAR) { _a.copy(p[b]).sub(p[a]); const l = _a.length() || 1e-4; if (l < d) { const e = (l - d) / l * 0.5; p[a].addScaledVector(_a, e); p[b].addScaledVector(_a, -e); } }
      if (t > 0.35) { const k = Math.min(1, (t - 0.35) / 0.9) * 0.05; for (const [a, b, d] of OPEN) { _a.copy(p[b]).sub(p[a]); const l = _a.length() || 1e-4; if (l < d) { const e = (l - d) / l * k; p[a].addScaledVector(_a, e); p[b].addScaledVector(_a, -e); } } }   // a body lying down stretches out, it does not stay folded
      // knees bend forwards, elbows backwards
      for (const [a, m, b, s] of [[0, 9, 11, 1], [1, 10, 12, 1], [2, 5, 7, -1], [3, 6, 8, -1]]) { _a.copy(p[a]).add(p[b]).multiplyScalar(0.5); const e = _b.copy(p[m]).sub(_a).dot(front) * s; if (e < 0.015) { const q = (0.015 - e) * 0.5 * s; p[m].addScaledVector(front, q); p[a].addScaledVector(front, -q * 0.35); p[b].addScaledVector(front, -q * 0.35); } }
      for (let i = 0; i < 13; i++) { const y = this.g[i] + RAD[i]; if (p[i].y < y) { p[i].y = y; o[i].y = Math.max(o[i].y, y - 0.002); const f = i > 10 ? 0.55 : 0.38; o[i].x += (p[i].x - o[i].x) * f; o[i].z += (p[i].z - o[i].z) * f; } }
    }
    if (w.wall) for (const i of [0, 2, 3, 4]) { const f = w.wall(o[i], p[i], RAD[i]); if (f) { p[i].copy(f); o[i].lerp(f, 0.7); } }
    this.still = mv < 0.0035 ? this.still + h : 0; if (this.still > 0.35 || t > 5) this.done = true;
    // the weapon slips out of the hands
    const g = this.gun, lay = (this.g[7] + this.g[8]) / 2 + 0.035; if (t <= this.held) {   // still in the right hand: moves and turns with the forearm
      const n = _a.copy(p[8]).sub(p[6]).normalize(); if (this.hp) { between(this.hd, n, _q); g.p.sub(this.hp).applyQuaternion(_q).add(p[8]); g.q.premultiply(_q); g.v.copy(p[8]).sub(this.hp).multiplyScalar(1 / h).clampLength(0, 3.5); if (g.p.y < lay) g.p.y = lay; } else { this.hp = new V3(); this.hd = new V3(); } this.hp.copy(p[8]); this.hd.copy(n);
    } else { g.v.y -= this.gravity * h; g.p.addScaledVector(g.v, h); const y = lay; if (g.p.y < y) { g.p.y = y; g.v.set(g.v.x * 0.6, 0, g.v.z * 0.6); if (!g.flat) { const f = _a.set(0, 0, -1).applyQuaternion(g.q).setY(0).normalize(), q = new Q4(), up = _b.set(0, 1, 0), side = _c.crossVectors(up, f); void side; basis(q, f, up); g.flat = q.multiply(basis(new Q4(), new V3(0, 0, -1), new V3(this.side, 0, 0)).invert()); } } if (g.flat) g.q.slerp(g.flat, 1 - Math.exp(-14 * h)); else g.q.premultiply(axisQ(X, g.w * h, _q)); }
  }
  /** Bones from the points. */
  write(dt) {
    const R = this.R, { P, D, b } = R, p = this.p, hip = P[0].copy(p[0]).add(p[1]).multiplyScalar(0.5), sh = _d.copy(p[2]).add(p[3]).multiplyScalar(0.5), up = _a.copy(sh).sub(hip).normalize(), frame = (o, l, r) => { const x = _b.copy(l).sub(r); x.addScaledVector(up, -x.dot(up)).normalize(); return basis(o, up, _c.crossVectors(x, up)); }; frame(D[0], p[0], p[1]); const chest = frame(_q, p[2], p[3]), rest = (this.lean ||= Math.atan2(-0.025, 0.52)); void rest;
    const C = (this.cq ||= new Q4()).copy(chest); for (let j = 1; j <= 3; j++) { D[j].copy(D[0]).slerp(C, [0.35, 0.7, 1][j - 1]); P[j].copy(R.off[j]).applyQuaternion(D[j - 1]).add(P[j - 1]); }
    // keep the shoulders where their points are
    const e = _b.copy(R.off[6]).add(R.off[7]).add(_c.copy(R.off[10]).add(R.off[11])).multiplyScalar(0.5).applyQuaternion(D[3]).add(P[3]).sub(sh); for (let j = 1; j <= 3; j++) P[j].addScaledVector(e, -[0.3, 0.65, 1][j - 1]);
    P[4].copy(R.off[4]).applyQuaternion(D[3]).add(P[3]); const n = _a.copy(p[4]).sub(P[4]).normalize(), f = _b.set(0, 0, 1).applyQuaternion(C); f.addScaledVector(n, -f.dot(n)).normalize(); basis(D[5], n, f); D[4].copy(C).slerp(D[5], 0.5); P[5].copy(R.off[5]).applyQuaternion(D[4]).add(P[4]);
    for (const [c, u, s, q, h] of [[6, 7, 2, 5, 7], [10, 11, 3, 6, 8]]) { P[c].copy(R.off[c]).applyQuaternion(D[3]).add(P[3]); D[c].copy(D[3]); P[u].copy(p[s]); P[u + 1].copy(p[q]); P[u + 2].copy(p[h]); const back = _c.set(0, 0, -1).applyQuaternion(C), bend = _x.copy(p[q]).sub(_d.copy(p[s]).add(p[h]).multiplyScalar(0.5)); if (bend.lengthSq() > 0.0009) back.lerp(bend.normalize(), 0.8); R.aim(u, _a.copy(p[q]).sub(p[s]), back); R.aim(u + 1, _a.copy(p[h]).sub(p[q]), back); D[u + 2].copy(D[u + 1]); }
    for (const [t, a, k, h] of [[14, 0, 9, 11], [18, 1, 10, 12]]) { P[t].copy(p[a]); P[t + 1].copy(p[k]); P[t + 2].copy(p[h]); const fr = _c.set(0, 0, 1).applyQuaternion(D[0]), bend = _x.copy(p[k]).sub(_d.copy(p[a]).add(p[h]).multiplyScalar(0.5)); if (bend.lengthSq() > 0.0009) fr.lerp(bend.normalize(), 0.8); R.aim(t, _a.copy(p[k]).sub(p[a]), fr); R.aim(t + 1, _a.copy(p[h]).sub(p[k]), fr); const down = clamp((P[t + 2].y - this.g[h] - 0.05) * 3, 0, 1); (this.ft ||= [0, 0])[a] = damp(this.ft[a], 0.45 + 0.25 * down, 5, dt); D[t + 2].copy(D[t + 1]).multiply(axisQ(X, this.ft[a], _q)); P[t + 3].copy(R.off[t + 3]).applyQuaternion(D[t + 2]).add(P[t + 2]); if (P[t + 3].y < this.g[h] + 0.02) { const q = axisQ(X, 0, _q); void q; } D[t + 3].copy(D[t + 2]); }
    P[B.gun].copy(this.gun.p); D[B.gun].copy(this.gun.q); P[B.mag].copy(this.gun.p); D[B.mag].copy(this.gun.q); this.pose.twist('l'); this.pose.twist('r'); this.pose.sp = 0; this.pose.clothDead(dt); R.matrices(); void Y;
  }
}
