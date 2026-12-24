// Rocketbox animation FBX -> per frame: rotation of every runtime bone relative to the rest pose (model space, identity at rest) + pelvis position (m).
import * as THREE from 'three';
import { loadFBX } from './fbx.mjs';
export const BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L_Clavicle', 'L_UpperArm', 'L_Forearm', 'L_Hand', 'R_Clavicle', 'R_UpperArm', 'R_Forearm', 'R_Hand', 'L_Thigh', 'L_Calf', 'L_Foot', 'L_Toe0', 'R_Thigh', 'R_Calf', 'R_Foot', 'R_Toe0'];
export const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20];   // (clavicles hang on the chest here: steadier than the neck)
export function readClip(file, rest, fps = 30) {
  const g = loadFBX(file), clip = g.animations[0], mx = new THREE.AnimationMixer(g); const a = mx.clipAction(clip); a.play(); const obj = BONES.map((b) => g.getObjectByName('Bip01_' + b)); if (obj.some((o) => !o)) throw new Error('bones missing: ' + BONES.filter((_, i) => !obj[i]));
  const n = Math.max(2, Math.round(clip.duration * fps) + 1), D = new Float64Array(n * BONES.length * 4), P = new Float64Array(n * 3), J = new Float64Array(n * BONES.length * 3), q = new THREE.Quaternion(), r = new THREE.Quaternion(), v = new THREE.Vector3();
  const inv = BONES.map((b) => new THREE.Quaternion(...rest.get('Bip01_' + b).q).invert());
  for (let f = 0; f < n; f++) { mx.setTime(Math.min(clip.duration - 1e-4, f / fps)); g.updateMatrixWorld(true); obj.forEach((o, i) => { o.getWorldQuaternion(q); r.copy(q).multiply(inv[i]).normalize(); D.set([r.x, r.y, r.z, r.w], (f * BONES.length + i) * 4); o.getWorldPosition(v); J.set([v.x / 100, v.y / 100, v.z / 100], (f * BONES.length + i) * 3); }); P.set(J.subarray(f * BONES.length * 3, f * BONES.length * 3 + 3), f * 3); }
  return { n, fps, dur: clip.duration, D, P, J };
}
