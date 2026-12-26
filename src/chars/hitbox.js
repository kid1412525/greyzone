// GREYZONE — people: the simple shapes of the hit test follow the bones of the visible body (parts unchanged, see bot-hit.js; sizes grow and shrink with the build of the person, see Rig.broad).
import * as THREE from 'three';
import { B } from './rig.js';
const V3 = THREE.Vector3, _y = new V3(), _z = new V3(), _x = new V3(), _m = new THREE.Matrix4(), UP = new V3(0, 1, 0);
// An arm is an upper arm, a forearm and a hand, each on its own bone: one straight shape from shoulder to hand lay across the chest and the face of a man who aims.
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 6), SPH = new THREE.SphereGeometry(0.5, 6, 5), BALL = new THREE.SphereGeometry(0.5, 12, 10), M0 = new THREE.MeshBasicMaterial();
const ARM = [[0, 1, 0.115, 0, 0.02], [1, 2, 0.088, 0, 0]], HAND = 0.105;      // from joint, to joint, thickness (m), lengthened at either end (m)
// The trunk is more than a barrel: the hips, the line of the shoulders, the neck, and what is worn on chest and back (Rig.worn, measured on the clothes themselves: see Wear.hull).
const TRUNK = ['hips', 'yoke', 'neck'], SLAB = [[B.spine, 0.99, 1.13], [B.spine1, 1.13, 1.28], [B.spine2, 1.28, 1.42]], BOX = new THREE.BoxGeometry(1, 1, 1);   // the slices as in view.js
function limbs(m) {
  if (m.limbs) return; m.limbs = []; for (const o of [m.armR, m.armL]) if (o) o.userData.noHit = true;
  const add = (g, part, e) => { const o = new THREE.Mesh(g, M0); o.userData.arm = part; m.px.add(o); m.limbs.push({ o, ...e }); };
  for (const [part, u] of [['armR', B.rUp], ['armL', B.lUp]]) { for (const [i, j, w, e0, e1] of ARM) add(CYL, part, { a: u + i, b: u + j, w, e0, e1 }); add(SPH, part, { h: u + 2 }); }
  m.legs.forEach((l, i) => { for (const o of l.shin.children) if (o.geometry?.type === 'BoxGeometry' && Math.abs(o.position.y + 0.42) < 0.01) o.userData.noHit = true; add(BOX, i ? 'legR' : 'legL', { foot: i ? B.rFoot : B.lFoot, s: i ? -1 : 1 }); });   // the shoe turns with the foot, not with the shin
  if (m.head) { m.shell = new THREE.Mesh(CYL, M0); m.shell.visible = false; m.head.add(m.shell); }
  for (const t of TRUNK) add(t === 'hips' ? SPH : CYL, 'torso', { t }); SLAB.forEach((s, i) => add(CYL, 'torso', { t: 'slab', i })); add(BOX, 'torso', { t: 'pack' }); add(BOX, 'torso', { t: 'plate' });
}
/** Takes the shapes out of the scene and makes every group a direct child, so that each can be placed on its own. */
export function flatten(m) { const p = m.px; p.removeFromParent(); limbs(m); for (const o of [m.torso, m.head, m.arms, m.armR, m.armL, ...m.legs.flatMap((l) => [l.thigh, l.shin])]) if (o) p.add(o); m.body.rotation.set(0, 0, 0); }
/** Group o: its y axis runs from a to b (or down when neg), z towards f. */
function along(o, at, y, f) { _z.copy(f).addScaledVector(y, -f.dot(y)).normalize(); _x.crossVectors(y, _z); o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, y, _z)); o.position.copy(at); }
/** The head as large as what is worn on it: the upper half reaches to the edge of helmet, hood or skull; a helmet that is as wide at the jaw as above (steel pots, welding shields, space suits) gets a drum, a ball would miss its corners. */
function headgear(m, R) {
  const W = m.gear = R.worn, T = W?.top, J = W?.jaw; m.headN = m.head.children.length; if (!T || !m.shell) return; const z = R.b[B.head].z + 0.012, y = R.b[B.head].y + 0.095, sz = (T.f - T.b) * 1.14, F = m.skin;
  if (!m.cap) { m.cap = new THREE.Mesh(BALL, M0); m.head.add(m.cap); m.headN++; } for (const o of m.head.children) if (o !== m.cap && o !== m.shell && o !== F) o.traverse((q) => { q.userData.noHit = true; }); m._hit = null;   // helmets and caps of the simple figure are far wider than the ones that are drawn
  m.cap.scale.set(Math.min(0.135, T.x) * 2.26, Math.min(0.28, Math.max(0.12, (T.y - y - 0.05) * 2.24)), sz); m.cap.position.set(0, 0.05, (T.f + T.b) / 2 - z);   // as wide, as long and as high as the hair, cap, hood or helmet that is drawn
  if (F) { F.scale.set(Math.min(0.22, Math.max(J.x, T.x * 0.9) * 2.16), Math.min(0.26, Math.max(0.22, (T.y - y) * 2)), Math.min(0.24, (J.f - J.b) * 1.04)); F.position.z = Math.max(-0.02, Math.min(0.02, (J.f + J.b) / 2 - z)); }
  const on = (m.shell.visible = J.x > 0.108); if (on) { m.shell.scale.set(J.x * 2, J.h || 0.215, J.f - J.b); m.shell.position.set(0, -0.012, (J.f + J.b) / 2 - z); }
}
const SHOE = [0.137, 0.047, 0.052, 0.100, 0.104, 0.280], TOE_L = new THREE.Quaternion().setFromAxisAngle(UP, 0.235), TOE_R = new THREE.Quaternion().setFromAxisAngle(UP, -0.235);   // middle (x, y, z) and size of a shoe with its sole at rest (m), turned out like the feet
const THIGH = 0.085;   // radius of the plain thigh in bots.js
const ONE = { chest: [1, 1], hips: [1, 1], neck: 1 }, f = new V3(), a = new V3(), d = new V3();
export function followBones(m, R) {
  if (R.shape && m.built !== R.shape) { m.built = R.shape; const { chest, belly, arm, leg } = R.shape; m.torso.scale.set((chest[0] + belly[0]) / 2, 1, (chest[1] + belly[1]) / 2); m.arms.scale.set(arm, 1, arm); m.armW = arm; for (const l of m.legs) { l.thigh.scale.set(leg * 1.1, 1, leg * 1.1); l.shin.scale.set((1 + leg) / 2, 1, (1 + leg) / 2); } }
  if (m.gear !== R.worn || m.headN !== m.head.children.length) { headgear(m, R); const leg = R.shape?.leg || 1, k = R.worn?.thigh ? Math.min(1.25, Math.max(0.92, R.worn.thigh / THIGH)) * leg : leg * 1.06; for (const l of m.legs) l.thigh.scale.set(k, 1, k); }
  const { P, D } = R, r = m.root, p = m.px; p.position.copy(r.position); p.quaternion.copy(r.quaternion); p.scale.copy(r.scale);
  f.set(0, 0, 1).applyQuaternion(D[B.spine2]); d.copy(P[B.neck]).sub(P[0]).normalize(); a.copy(P[0]).addScaledVector(d, 0.03); along(m.torso, a, d, f);
  m.arms.position.copy(a).addScaledVector(d, 0.5); m.arms.quaternion.copy(m.torso.quaternion); f.set(0, 0.095, 0.012).applyQuaternion(D[B.head]); m.head.position.copy(P[B.head]).add(f); m.head.quaternion.copy(D[B.head]);
  m.legs.forEach((l, i) => { const t = i ? B.rThigh : B.lThigh; f.set(0, 0, 1).applyQuaternion(D[t]); d.copy(P[t]).sub(P[t + 1]).normalize(); along(l.thigh, a.copy(P[t]).addScaledVector(d, 0.02), d, f); d.copy(P[t + 1]).sub(P[t + 2]).normalize(); f.set(0, 0, 1).applyQuaternion(D[t + 1]); along(l.shin, P[t + 1], d, f); });
  const k = m.armW || 1, S = R.shape || ONE, W = R.worn; for (const l of m.limbs || []) {
    if (l.t) {
      const o = l.o; if (l.t === 'yoke') { d.copy(P[B.lUp]).sub(P[B.rUp]); const n = d.length() || 1e-3; d.multiplyScalar(1 / n); a.copy(P[B.lUp]).add(P[B.rUp]).multiplyScalar(0.5); along(o, a, d, UP); o.scale.set(0.165 * S.chest[1], n + 0.08, 0.165 * S.chest[1]); continue; }
      if (l.t === 'neck') { d.copy(P[B.head]).sub(P[B.neck]).normalize(); f.set(0, 0, 1).applyQuaternion(D[B.neck]); along(o, a.copy(P[B.neck]).addScaledVector(d, 0.005), d, f); o.scale.set(0.125 * S.neck, 0.13, 0.135 * S.neck); continue; }
      if (l.t === 'hips') { o.quaternion.copy(D[B.pelvis]); o.position.copy(P[B.pelvis]).add(d.set(0, 0.060, 0).applyQuaternion(D[B.pelvis])); o.scale.set(0.375 * S.hips[0], 0.30, 0.31 * S.hips[1]); continue; }
      if (l.t === 'slab') { const [i, y0, y1] = SLAB[l.i], q = W?.slabs?.[l.i] || [0.175, 0.13, -0.13], w = l.i === 2 ? S.chest : l.i ? S.belly || S.chest : S.hips, x = Math.min(0.26, q[0]) * w[0], z1 = q[1] * w[1], z0 = q[2] * w[1]; o.quaternion.copy(D[i]); o.position.copy(P[i]).add(d.set(0, (y0 + y1) / 2 - R.b[i].y, (z0 + z1) / 2 - R.b[i].z).applyQuaternion(D[i])); o.scale.set(x * 2.04, y1 - y0 + 0.02, (z1 - z0) * 1.04); continue; }
      if (l.t === 'plate') { const K = W?.plate; if (!(o.visible = !!K)) continue; const i = B.spine2, b = R.b[i]; o.quaternion.copy(D[i]); o.position.copy(P[i]).add(d.set(0, (K.y0 + K.y1) / 2 - b.y, (K.z0 + K.z1) / 2 - b.z).applyQuaternion(D[i])); o.scale.set(K.x * 2, K.y1 - K.y0, K.z1 - K.z0); continue; }   // the large shape of a boss (boss-shape.js)
      const K = W?.pack; if (!(o.visible = !!K)) continue; const i = B.bag, z = -0.12, b = R.b[i]; o.quaternion.copy(D[i]); o.position.copy(P[i]).add(d.set(0, (K.y0 + K.y1) / 2 - b.y, (K.z + z) / 2 - b.z).applyQuaternion(D[i])); o.scale.set(K.x * 1.9, K.y1 - K.y0, z - K.z); continue;
    }
    if (l.foot) { const i = l.foot, b = R.b[i]; l.o.position.copy(P[i]).add(d.set(l.s * SHOE[0] - b.x, SHOE[1] - b.y, SHOE[2] - b.z).applyQuaternion(D[i])); l.o.quaternion.copy(D[i]).multiply(l.s > 0 ? TOE_L : TOE_R); l.o.scale.set(SHOE[3], SHOE[4], SHOE[5]); continue; }
    if (l.h !== undefined) { const c = d.copy(P[l.h]).sub(P[l.h - 1]).normalize(); l.o.position.copy(P[l.h]).addScaledVector(c, 0.06); l.o.scale.setScalar(HAND); continue; }
    d.copy(P[l.b]).sub(P[l.a]); const n = d.length() || 1e-3; d.multiplyScalar(1 / n); a.copy(P[l.a]).addScaledVector(d, (n + l.e1 - l.e0) / 2); along(l.o, a, d, Math.abs(d.y) > 0.95 ? f.set(0, 0, 1) : UP); l.o.scale.set(l.w * k, n + l.e0 + l.e1, l.w * k);
  }
}
