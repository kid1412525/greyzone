// ============================================================
// GREYZONE — how the gun stands in the picture (構図).
// The first-person scene has a camera of its own. A wide lens right behind a rifle makes its rear end huge and its muzzle tiny. So:
//   hip    the stock lies beside the shoulder, out of the picture; sight and receiver stand large in the lower right and the bore runs toward the crosshair
//   aim    the camera steps back along the line of sight and takes a longer lens: the sight stays as large as it was, its frame gets thinner
//          and the rear end of the gun covers less of the ground
//   work   reload, inspection, medkit, bolt, running, crawling: the place and the lens those motions were made for
// ============================================================
import * as THREE from 'three';
import { clamp, damp, lerp } from './utils.js';

export const FRAME = {
  work: { p: [0.15, -0.16, -0.34], r: [0, 0, 0], fov: 52 }, workP: { p: [0.135, -0.138, -0.385], r: [0, 0, 0], fov: 52 },      // …P: handguns, held further out so that both hands show
  hip: { p: [0.088, -0.157, -0.205], r: [0, 0.020, 0], fov: 51 }, hipP: { p: [0.135, -0.138, -0.385], r: [0, 0, 0], fov: 52 },
  aim: { fov: 30, dist: 0.225, peep: 0.13 }, aimP: { fov: 29, dist: 0.38 },      // dist: least distance from the eye to the sight; where the cheek lies further forward than that, the camera steps back
};
const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/** Where the gun goes before anything moves it, and the lens for it. vm: ViewModel, s: its state of this frame. */
export function frameGun(vm, s, pistol) {
  const W = pistol ? FRAME.workP : FRAME.work, H = pistol ? FRAME.hipP : FRAME.hip, A = pistol ? FRAME.aimP : FRAME.aim, G = vm.gun, F = vm.frame ||= { p: new THREE.Vector3(), rx: 0, ry: 0, rz: 0, fov: 52, back: 0, work: 0, base: 52 };
  const busy = Math.max(s.reload >= 0 && !(vm.hold?.ball && s.reload > (s.reloadEmpty ? 0.90 : 0.80)) ? 1 : 0, vm.tubeK || 0, vm.medK || 0, vm._iw || 0, vm.sprint || 0, s.stance ? Math.max(s.stance.crawl || 0, s.stance.dip || 0) : 0, G.bolt && s.pump >= 0 && !(vm.hold?.ball && s.pump > 0.84) ? 1 : 0);
  F.work = damp(F.work, Math.min(1, busy), 9, s.dt); const w = sm(F.work), k = vm.ads;
  F.p.set(lerp(H.p[0], W.p[0], w), lerp(H.p[1], W.p[1], w), lerp(H.p[2], W.p[2], w));
  F.rx = lerp(H.r[0], W.r[0], w) * (1 - k); F.ry = lerp(H.r[1], W.r[1], w) * (1 - k); F.rz = lerp(H.r[2], W.r[2], w) * (1 - k);
  F.base = lerp(H.fov, W.fov, w);
  if (G.comb && !vm.item?.mods?.sight && !vm.item?.mods?.stock) G.stock.visible = vm.ads < 0.55;
  const mod = !!vm.item?.mods?.sight, open = !mod && !pistol && !!G.sightDn, eye = open ? G.sightZ + A.peep : G.eyeZ ?? (pistol || mod ? 0.24 + (vm.kind === 'dmr' || vm.kind === 'sniper' ? 0.02 : 0) : (G.sightZ ?? -0.06) + 0.25), optic = mod || (!open && !!G.sight?.visible), D = Math.max(0.10, eye - ((mod ? G.railZ : G.sightZ) ?? -0.06)), back = Math.max(0, (open ? 0 : A.dist) - D);      // open sights of the remade guns: the eye comes close, so that the peep opens up and the rear of the receiver lies behind it
  F.p.lerp(_v.set(0, -G.sightY, -eye), k); F.back = back * k; F.fov = lerp(F.base, A.fov, k);
  if (optic) { F.focus = D + F.back + 0.03; F.beyond = D + F.back + 0.12; } else { F.focus = Math.max(0.3, (eye - G.muzzle.position.z) * 0.8) + F.back; F.beyond = 0; }      // through an optic the target is sharp and the front sight is not; with iron sights the front sight is what the eye rests on
  return F;
}
const _v = new THREE.Vector3();

/** Hand the lens to the camera of the first-person scene. F = null: neutral (blades, bare hands). */
export function setLens(cam, F, dt) {
  if (!cam) return; const L = cam.userData.lens ||= { fov: cam.fov, back: 0 };
  if (F) { L.fov = F.fov; L.back = F.back; } else { L.fov = damp(L.fov, 52, 12, dt); L.back = damp(L.back, 0, 12, dt); }
  if (Math.abs(cam.fov - L.fov) > 0.005 || Math.abs(cam.position.z - L.back) > 1e-5) { cam.fov = L.fov; cam.position.z = L.back; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
}
