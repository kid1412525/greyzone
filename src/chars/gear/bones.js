// Bones of the equipment: added behind the 68 of the person (src/chars/rig.js) in a table of their own, so that nothing of the person changes.
//   cap plates   three to a side, round the shoulder joint; they follow 20 / 40 / 60 % of what the upper arm turns against the chest and open like a fan
//   sack         a pack hangs 60 % on the chest and 40 % on the waist: its upper edge stays at the shoulders, its lower edge at the small of the back
//                (low: packs with a frame or a load below rest lower down, where the hips take part)
//   nape         the lower plates of a neck guard fold up by 40 / 75 / 110 % — of the lean, or of how deep the head has sunk between the shoulders of what the head leans back
//   throat       the throat guard: half head, half chest
import * as THREE from 'three';
import { B, N } from '/src/chars/rig.js';
export const X = { capL: N, capR: N + 3, sack: N + 6, nape1: N + 7, nape2: N + 8, throat: N + 9 }, ALL = N + 10;
export const FOLLOW = { cap: [0.20, 0.40, 0.60], sack: { bp_onikuma: [0.60, 0.60], bp_assault: [0.60, 0.70] }, low: { bp_onikuma: [0.95, 0.6], bp_large: [0.98, 0.5], bp_frame: [0.98, 0.5], bp_goutetsu: [1.00, 0.4] }, nape: [0.75, 1.10] };
const ROWS = Math.ceil(ALL / 5), V3 = THREE.Vector3, Q4 = THREE.Quaternion, ONE = new V3(1, 1, 1), M4 = THREE.Matrix4;
class Table extends THREE.Skeleton {
  constructor(m) { super([], []); this.boneMatrices = m; } init() { /* own matrices */ } calculateInverses() { /* - */ } pose() { /* - */ } update() { if (this.boneTexture) this.boneTexture.needsUpdate = true; }
  computeBoneTexture() { const t = new THREE.DataTexture(this.boneMatrices, 20, ROWS, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; this.boneTexture = t; return this; }
}
/** Turning of b against a as axis × angle. */
const turn = (a, b) => { const q = a.clone().invert().multiply(b); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const s = Math.hypot(q.x, q.y, q.z), k = s < 1e-6 ? 2 : 2 * Math.atan2(s, q.w) / s; return new V3(q.x * k, q.y * k, q.z * k); };
const rot = (v) => { const a = v.length(); return a < 1e-6 ? new Q4() : new Q4().setFromAxisAngle(v.clone().multiplyScalar(1 / a), a); };
export class GearBones {
  constructor(rig, { pack = '', back = -0.15, hinge = [0, 1.632, -0.126] } = {}) { this.rig = rig; this.m = new Float32Array(ROWS * 80); this.skeleton = new Table(this.m); this.pack = pack; this.back = back; this.hinge = new V3(...hinge); this.update(); }
  put(i, q, p, rest) { new M4().compose(p, q, ONE).multiply(new M4().makeTranslation(-rest.x, -rest.y, -rest.z)).toArray(this.m, i * 16); }
  /** Where bone i takes a place of the rest pose. */
  at(i, v) { return v.clone().applyMatrix4(new M4().fromArray(this.m, i * 16)); }
  update() {
    const { D, P, b, m } = this.rig; this.m.set(m.subarray(0, N * 16)); const chest = D[B.spine2];
    for (const [c, u, s, o] of [[B.lClav, B.lUp, B.lUpSw, X.capL], [B.rClav, B.rUp, B.rUpSw, X.capR]]) { const base = chest.clone().slerp(D[c], 0.5); FOLLOW.cap.forEach((k, n) => this.put(o + n, base.clone().slerp(D[s], k), P[u], b[u])); }
    {
      const w = FOLLOW.sack[this.pack] || [0.60, 0.60], waist = D[B.spine].clone().slerp(D[B.spine1], 0.5), t = turn(waist, chest), q = waist.clone().multiply(rot(new V3(t.x * w[0], t.y * w[1], t.z * w[1]))).multiply(chest.clone().invert().multiply(D[B.bag]));
      const hi = new V3(0, 1.34, this.back), [ly, lh] = FOLLOW.low[this.pack] || [1.06, 0], lo = new V3(0, ly, this.back), mid = hi.clone().add(lo).multiplyScalar(0.5), a = this.at(B.spine2, hi), c = this.at(B.spine1, lo).lerp(this.at(B.spine, lo), 0.5).lerp(this.at(B.pelvis, lo), lh), e = a.clone().add(c).multiplyScalar(0.5); const g = P[B.bag].clone().sub(this.at(B.spine2, b[B.bag].clone())).multiplyScalar(0.7); e.add(g);
      // it lies against the back with its upper and its lower edge, and rides on the back where that is bent between them
      const line = a.clone().sub(c).normalize(), rest = new V3(0, 1, 0).applyQuaternion(q); q.premultiply(new Q4().setFromUnitVectors(rest, rest.clone().lerp(line, 0.85).normalize())); const out = new V3(0, 0, -1).applyQuaternion(q), hump = this.at(B.spine1, mid).sub(a.clone().add(c).multiplyScalar(0.5)).dot(out); e.addScaledVector(out, Math.max(0, hump) * 0.6); this.put(X.sack, q, e, mid);
    }
    let fold = 0; { const h = D[B.head], t = turn(h, chest), low = new V3(0, 1.475, -0.135), sunk = Math.max(0, low.y - this.at(B.head, low).applyMatrix4(new M4().fromArray(this.m, B.spine2 * 16).invert()).y), x = Math.max(-0.1, Math.min(1.05, Math.max(t.x * 0.6, sunk / 0.165))), p = this.at(B.head, this.hinge); fold = sunk; FOLLOW.nape.forEach((k, n) => this.put(X.nape1 + n, h.clone().multiply(rot(new V3(x * k, 0, 0))), p.clone().add(new V3(0, 0.020, -0.030).multiplyScalar(Math.max(0, x) * k).add(new V3(0, 0.45 * Math.max(0, sunk - 0.02), 0)).applyQuaternion(h)), this.hinge)); const th = new V3(0, 1.50, 0.02); this.put(X.throat, h.clone().slerp(chest, 0.6), this.at(B.neck, th).lerp(this.at(B.spine2, th), 0.5), th); }
    this.skeleton.update(); this.lean = fold;
  }
}
