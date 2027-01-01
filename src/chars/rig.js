// ============================================================
// GREYZONE — people: skeleton, motion clips and small solvers.
// Every bone is at rest in the model space of the A-pose (identity rotation), so rotations can be written down directly:
// D = rotation of a bone in model space, L = relative to its parent, P = joint position. +z is forward, +x the left hand.
// ============================================================
import * as THREE from 'three';
import { DATA } from './assets.js';

export const B = { pelvis: 0, spine: 1, spine1: 2, spine2: 3, neck: 4, head: 5, lClav: 6, lUp: 7, lFore: 8, lHand: 9, rClav: 10, rUp: 11, rFore: 12, rHand: 13, lThigh: 14, lCalf: 15, lFoot: 16, lToe: 17, rThigh: 18, rCalf: 19, rFoot: 20, rToe: 21, lForeTw: 22, rForeTw: 23, lUpSw: 24, rUpSw: 25, gun: 26, mag: 27, skFL: 28, skFR: 29, skBL: 30, skBR: 31, cape1: 32, cape2: 33, coatL: 34, coatR: 35, bag: 36, lF: 37, rF: 52, cyl: 67 };   // lF, rF: first of 15 finger bones (thumb, index … little finger, three joints each)
export const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20, 8, 12, 6, 10, -1, 26, 0, 0, 0, 0, 3, 32, 0, 0, 3]; for (const [f, h] of [[B.lF, B.lHand], [B.rF, B.rHand]]) for (let k = 0; k < 15; k++) PARENT[f + k] = k % 3 ? f + k - 1 : h;
PARENT[67] = 26; export const N = 68, BODY = 22;
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
export const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _q = new Q4(), _m = new THREE.Matrix4();
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const ROWS = Math.ceil(N / 5);   // five matrices in a row of the bone texture
class RigSkeleton extends THREE.Skeleton {
  constructor(m) { super([], []); this.boneMatrices = m; }
  init() { /* the matrices belong to the rig */ } calculateInverses() { /* - */ } pose() { /* - */ }
  update() { if (this.boneTexture) this.boneTexture.needsUpdate = true; }
  computeBoneTexture() { const t = new THREE.DataTexture(this.boneMatrices, 20, ROWS, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; this.boneTexture = t; return this; }
}

export class Rig {
  /** shape: how broad this person is (see broad()); the rest pose stays the same. */
  constructor(bind = DATA.J.bind, shape = null) {
    const base = DATA.J.bind, n = bind.length / 3, hand = (i) => (i >= B.rF ? B.rHand : B.lHand), at = (a, i) => new V3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
    const b = this.b = Array.from({ length: N }, (_, i) => (i < n ? at(bind, i) : i < B.lF ? new V3() : at(base, i).sub(at(base, hand(i))).add(at(bind, hand(i))))), y = b[B.pelvis].y;
    b[B.skFL].set(0.10, y + 0.06, 0.07); b[B.skFR].set(-0.10, y + 0.06, 0.07); b[B.skBL].set(0.10, y + 0.06, -0.10); b[B.skBR].set(-0.10, y + 0.06, -0.10); b[B.coatL].set(0.165, y + 0.06, -0.01); b[B.coatR].set(-0.165, y + 0.06, -0.01); b[B.gun].set(0, 3, 0); b[B.mag].set(0, 3, 0); b[B.cyl].set(0, 3, 0); b[B.cape1].set(0, 1.40, -0.12); b[B.cape2].set(0, 1.02, -0.17); b[B.bag].copy(b[B.spine2]).add(_a.set(0, 0.12, -0.10));
    this.off = PARENT.map((p, i) => (p < 0 ? b[i].clone() : b[i].clone().sub(b[p]))); this.L = PARENT.map(() => new Q4()); this.D = PARENT.map(() => new Q4()); this.P = b.map((q) => q.clone()); this.S = null; if (shape) this.broad(shape);
    this.m = new Float32Array(ROWS * 80); this.skeleton = new RigSkeleton(this.m); this.len = {}; for (const s of ['l', 'r']) { const d = (p, q) => b[B[s + p]].distanceTo(b[B[s + q]]); this.len[s] = { up: d('Up', 'Fore'), fore: d('Fore', 'Hand'), thigh: d('Thigh', 'Calf'), calf: d('Calf', 'Foot') }; } this.matrices();
  }
  /** Build of a person: wide = shoulders (1 = as modelled), chest / belly / hips = [across, front to back], arm, leg, neck = girth. Bones keep their length, so motions and grips stay as they are. */
  broad({ wide = 1, chest = [1, 1], belly = [1, 1], hips = [1, 1], arm = 1, leg = 1, neck = 1 }) {
    const S = this.S = PARENT.map(() => null), { off, b } = this, box = (i, x, z) => { S[i] = [x, 1, z, 0, 0, 0]; }, tube = (i, k, j) => { const d = b[j].clone().sub(b[i]).normalize(), q = k - 1; S[i] = [1 + q * (1 - d.x * d.x), 1 + q * (1 - d.y * d.y), 1 + q * (1 - d.z * d.z), -q * d.x * d.y, -q * d.x * d.z, -q * d.y * d.z]; };
    box(B.pelvis, ...hips); box(B.spine, ...belly.map((v, k) => (v + hips[k]) / 2)); box(B.spine1, ...belly); box(B.spine2, ...chest); box(B.neck, neck, neck); for (const c of ['skFL', 'skFR', 'skBL', 'skBR', 'coatL', 'coatR']) box(B[c], ...hips); box(B.cape1, chest[0], 1); box(B.cape2, chest[0], 1);
    for (const s of ['l', 'r']) { off[B[s + 'Clav']].x *= wide; off[B[s + 'Up']].x *= wide; off[B[s + 'Thigh']].x *= hips[0]; box(B[s + 'Clav'], chest[0], (1 + chest[1]) / 2); tube(B[s + 'UpSw'], arm, B[s + 'Fore']); tube(B[s + 'Up'], arm, B[s + 'Fore']); tube(B[s + 'Fore'], (1 + arm) / 2, B[s + 'Hand']); S[B[s + 'ForeTw']] = S[B[s + 'Fore']]; tube(B[s + 'Thigh'], leg, B[s + 'Calf']); tube(B[s + 'Calf'], (1 + leg) / 2, B[s + 'Foot']); }
    for (const c of ['skFL', 'skFR', 'skBL', 'skBR', 'coatL', 'coatR']) off[B[c]].multiply(_a.set(hips[0], 1, hips[1])); off[B.cape1].z *= chest[1]; off[B.bag].z *= chest[1]; this.shape = { wide, chest, belly, hips, arm, leg, neck };
  }
  /** Positions and rotations of bones a..e from their parents. */
  fk(a = 0, e = BODY) { const { D, L, P, off } = this; for (let i = a; i < e; i++) { const p = PARENT[i]; if (p < 0) { D[i].copy(L[i]); continue; } D[i].copy(D[p]).multiply(L[i]); P[i].copy(off[i]).applyQuaternion(D[p]).add(P[p]); } return this; }
  /** One bone, from its parent. */
  one(i) { const p = PARENT[i]; this.D[i].copy(this.D[p]).multiply(this.L[i]); this.P[i].copy(this.off[i]).applyQuaternion(this.D[p]).add(this.P[p]); }
  /** Two-segment limb so that its end reaches T; pole = direction in which the elbow / knee points. Bones i, i + 1 and the end i + 2. */
  limb(i, T, pole, l1, l2, stretch = 0.996) {
    const { P, D, b } = this, S = P[i], to = _a.copy(T).sub(S); let d = to.length(); const max = (l1 + l2) * stretch; if (d > max) { to.multiplyScalar(max / d); d = max; } d = Math.max(d, Math.abs(l1 - l2) + 0.02, 0.06); const u = _b.copy(to).normalize(), c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), h = l1 * Math.sqrt(1 - c * c), w = _c.copy(pole).addScaledVector(u, -pole.dot(u)); if (w.lengthSq() < 1e-6) w.set(0, 0, 1).addScaledVector(u, -u.z); w.normalize();
    P[i + 1].copy(S).addScaledVector(u, l1 * c).addScaledVector(w, h); P[i + 2].copy(S).addScaledVector(u, d); this.aim(i, _d.copy(P[i + 1]).sub(S), w); this.aim(i + 1, _d.copy(P[i + 2]).sub(P[i + 1]), w);
  }
  /** Turns bone i so that its rest direction points along dir and its rest bend side towards side. */
  aim(i, dir, side) { const R = (this.rest ||= new Map()); let r = R.get(i); if (!r) { const y = this.b[i + 1].clone().sub(this.b[i]).normalize(), s = (i >= B.lThigh ? new V3(0, 0, 1) : new V3(0, 0, -1)); s.addScaledVector(y, -s.dot(y)).normalize(); r = basis(new Q4(), y, s).invert(); R.set(i, r); } const y = _y.copy(dir).normalize(), s = _s.copy(side).addScaledVector(y, -side.dot(y)).normalize(); basis(this.D[i], y, s).multiply(r); }
  /** Cylinder of a revolver: swung out to the left on its crane by a (0 = closed, it is one with the weapon). */
  crane() { const { P, D } = this, a = this.swing || 0; D[B.cyl].copy(D[B.gun]); P[B.cyl].copy(P[B.gun]); if (a < 1e-3) return; const q = _q.setFromAxisAngle(Z, a), c = _a.set(-0.005, 0.024, 0), o = _b.copy(c).applyQuaternion(q); P[B.cyl].add(c.sub(o).applyQuaternion(D[B.gun])); D[B.cyl].multiply(q); }
  matrices() {
    this.crane();
    const { P, D, b, m, S } = this; for (let i = 0; i < N; i++) {
      const q = D[i], p = P[i], r = b[i], k = S && S[i], x = q.x, y = q.y, z = q.z, w = q.w, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2, o = i * 16;
      let a0 = 1 - yy - zz, a1 = xy + wz, a2 = xz - wy, b0 = xy - wz, b1 = 1 - xx - zz, b2 = yz + wx, c0 = xz + wy, c1 = yz - wx, c2 = 1 - xx - yy;
      if (k) { const e0 = k[0], e1 = k[1], e2 = k[2], f0 = k[3], f1 = k[4], f2 = k[5], A0 = a0, A1 = a1, A2 = a2, B0 = b0, B1 = b1, B2 = b2; a0 = A0 * e0 + B0 * f0 + c0 * f1; a1 = A1 * e0 + B1 * f0 + c1 * f1; a2 = A2 * e0 + B2 * f0 + c2 * f1; b0 = A0 * f0 + B0 * e1 + c0 * f2; b1 = A1 * f0 + B1 * e1 + c1 * f2; b2 = A2 * f0 + B2 * e1 + c2 * f2; c0 = A0 * f1 + B0 * f2 + c0 * e2; c1 = A1 * f1 + B1 * f2 + c1 * e2; c2 = A2 * f1 + B2 * f2 + c2 * e2; }
      m[o] = a0; m[o + 1] = a1; m[o + 2] = a2; m[o + 3] = 0; m[o + 4] = b0; m[o + 5] = b1; m[o + 6] = b2; m[o + 7] = 0; m[o + 8] = c0; m[o + 9] = c1; m[o + 10] = c2; m[o + 11] = 0; m[o + 12] = p.x - (a0 * r.x + b0 * r.y + c0 * r.z); m[o + 13] = p.y - (a1 * r.x + b1 * r.y + c1 * r.z); m[o + 14] = p.z - (a2 * r.x + b2 * r.y + c2 * r.z); m[o + 15] = 1;
    }
  }
}
const _y = new V3(), _s = new V3(), _z = new V3();
/** Rotation whose y axis is y and whose z axis lies on the side of s (both unit, orthogonal). */
export function basis(q, y, s) { _z.crossVectors(y, s); _m.makeBasis(_z, y, s); return q.setFromRotationMatrix(_m); }
/** Shortest rotation of a on b, as a new or given quaternion. */
export const between = (a, b, q = new Q4()) => q.setFromUnitVectors(a, b);
export const axisQ = (ax, a, q = new Q4()) => q.setFromAxisAngle(ax, a);

// ---------------------------------------------------------------- clips
const clips = new Map();
export class Clip {
  constructor(name) { const c = DATA.J.clips[name], b = DATA.bin.get('clips'); this.name = name; this.n = c.n; this.dur = c.dur; this.loop = !!c.loop; this.v = c.v; this.q = new Int16Array(b, c.q, c.n * BODY * 4); this.p = new Float32Array(b, c.p, c.n * 3); }
  /** Pose at u (0..1 of the clip) into L (22 quaternions) and pos; w < 1 blends over what is there. */
  sample(u, L, pos, w = 1) {
    const n = this.n; let f = this.loop ? (u - Math.floor(u)) * n : clamp(u, 0, 1) * (n - 1); const i0 = Math.min(n - 1, Math.floor(f)), i1 = this.loop ? (i0 + 1) % n : Math.min(n - 1, i0 + 1), t = f - i0, q = this.q, A = i0 * BODY * 4, C = i1 * BODY * 4;
    for (let b = 0; b < BODY; b++) { const a = A + b * 4, c = C + b * 4; let x = lerp(q[a], q[c], t), y = lerp(q[a + 1], q[c + 1], t), z = lerp(q[a + 2], q[c + 2], t), k = lerp(q[a + 3], q[c + 3], t); if (this.loop && q[a] * q[c] + q[a + 1] * q[c + 1] + q[a + 2] * q[c + 2] + q[a + 3] * q[c + 3] < 0) { x = q[a]; y = q[a + 1]; z = q[a + 2]; k = q[a + 3]; } const o = L[b]; if (w >= 1) o.set(x, y, z, k).normalize(); else { _q.set(x, y, z, k).normalize(); if (o.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); o.set(lerp(o.x, _q.x, w), lerp(o.y, _q.y, w), lerp(o.z, _q.z, w), lerp(o.w, _q.w, w)).normalize(); } }
    const p = this.p; _a.set(lerp(p[i0 * 3], p[i1 * 3], t), lerp(p[i0 * 3 + 1], p[i1 * 3 + 1], t), lerp(p[i0 * 3 + 2], p[i1 * 3 + 2], t)); if (w >= 1) pos.copy(_a); else pos.lerp(_a, w);
  }
  /** Which foot carries the body, per frame (0..1, smoothed): from the speed of the toes over the ground. */
  stance() {
    if (this.st) return this.st; const n = this.n, r = new Rig(), F = [[], []], p = new V3(); for (let f = 0; f < n; f++) { this.sample(f / n, r.L, p); r.P[0].copy(p); r.fk(); F[0].push([r.P[B.lToe].clone(), r.P[B.lFoot].clone()]); F[1].push([r.P[B.rToe].clone(), r.P[B.rFoot].clone()]); }
    this.st = F.map((T) => { const v = T.map((q, f) => { const a = T[(f + 1) % n], c = T[(f + n - 1) % n], k = n / this.dur / 2, s = (j) => Math.hypot((a[j].x - c[j].x) * k, (a[j].z - c[j].z) * k + this.v); return Math.min(s(0), s(1) + 0.15) < 0.30 + this.v * 0.10 && T[f][0].y < 0.045 ? 1 : 0; }); return v.map((_, f) => (v[(f + n - 1) % n] + v[f] * 2 + v[(f + 1) % n]) / 4); }); return this.st;
  }
}
export const clip = (n) => { let c = clips.get(n); if (!c) clips.set(n, c = new Clip(n)); return c; };
