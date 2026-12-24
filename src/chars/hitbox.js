// GREYZONE — people: the simple shapes of the hit test follow the bones of the visible body (parts unchanged, see bot-hit.js; sizes grow and shrink with the build of the person, see Rig.broad).
import * as THREE from 'three';
import { B } from './rig.js';
const V3 = THREE.Vector3, _y = new V3(), _z = new V3(), _x = new V3(), _m = new THREE.Matrix4(), UP = new V3(0, 1, 0);
/** Takes the shapes out of the scene and makes every group a direct child, so that each can be placed on its own. */
export function flatten(m) { const p = m.px; p.removeFromParent(); for (const o of [m.torso, m.head, m.arms, m.armR, m.armL, ...m.legs.flatMap((l) => [l.thigh, l.shin])]) if (o) p.add(o); m.body.rotation.set(0, 0, 0); }
/** Group o: its y axis runs from a to b (or down when neg), z towards f. */
function along(o, at, y, f) { _z.copy(f).addScaledVector(y, -f.dot(y)).normalize(); _x.crossVectors(y, _z); o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, y, _z)); o.position.copy(at); }
const f = new V3(), a = new V3(), d = new V3();
export function followBones(m, R) {
  if (R.shape && m.built !== R.shape) { m.built = R.shape; const { chest, belly, arm, leg } = R.shape; m.torso.scale.set((chest[0] + belly[0]) / 2, 1, (chest[1] + belly[1]) / 2); for (const o of [m.arms, m.armR, m.armL]) o?.scale.set(arm, 1, arm); for (const l of m.legs) { l.thigh.scale.set(leg, 1, leg); l.shin.scale.set((1 + leg) / 2, 1, (1 + leg) / 2); } }
  const { P, D } = R, r = m.root, p = m.px; p.position.copy(r.position); p.quaternion.copy(r.quaternion); p.scale.copy(r.scale);
  f.set(0, 0, 1).applyQuaternion(D[B.spine2]); d.copy(P[B.neck]).sub(P[0]).normalize(); a.copy(P[0]).addScaledVector(d, 0.03); along(m.torso, a, d, f);
  m.arms.position.copy(a).addScaledVector(d, 0.5); m.arms.quaternion.copy(m.torso.quaternion); f.set(0, 0.095, 0.012).applyQuaternion(D[B.head]); m.head.position.copy(P[B.head]).add(f); m.head.quaternion.copy(D[B.head]);
  m.legs.forEach((l, i) => { const t = i ? B.rThigh : B.lThigh; f.set(0, 0, 1).applyQuaternion(D[t]); d.copy(P[t]).sub(P[t + 1]).normalize(); along(l.thigh, a.copy(P[t]).addScaledVector(d, 0.02), d, f); d.copy(P[t + 1]).sub(P[t + 2]).normalize(); f.set(0, 0, 1).applyQuaternion(D[t + 1]); along(l.shin, P[t + 1], d, f); });
  for (const [o, u] of [[m.armR, B.rUp], [m.armL, B.lUp]]) if (o) { d.copy(P[u + 2]).sub(P[u]).normalize(); a.copy(P[u]).add(P[u + 2]).multiplyScalar(0.5); a.lerp(P[u + 1], 0.45); along(o, a, d, Math.abs(d.y) > 0.95 ? f.set(0, 0, 1) : UP); }
}
