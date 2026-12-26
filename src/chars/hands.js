// ============================================================
// GREYZONE — people: hands. Every finger has three joints (rig.js B.lF, B.rF). A hand is 16 angles:
//   index, middle, ring, little finger [base, middle, tip] · thumb [base, middle, tip] · swing of the thumb across the palm · a 17th, if there: index finger spread away from the others
// Hands that hold something are closed until the fingers touch it (grasp), so they fit any weapon.
// ============================================================
import * as THREE from 'three';
import { DATA } from './assets.js';
import { B, axisQ } from './rig.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, RAD = Math.PI / 180, _q = new Q4(), _v = new V3(), S = (...a) => Float32Array.from(a, (v) => v * RAD);
export const HAND = {
  fire: S(20, 34, 14, 58, 78, 42, 62, 80, 42, 66, 82, 42, 18, 22, 18, 34),        // pistol grip, finger on the trigger
  safe: S(2, 8, 6, 58, 78, 42, 62, 80, 42, 66, 82, 42, 18, 22, 18, 34),           // pistol grip, finger straight along the frame
  over: S(46, 48, 24, 48, 52, 26, 52, 54, 26, 54, 54, 26, 26, 24, 20, -22),           // over the firing hand of a pistol
  relax: S(14, 24, 14, 20, 30, 16, 26, 34, 18, 32, 38, 20, 6, 14, 12, 10),
  limp: S(16, 30, 16, 26, 38, 20, 34, 42, 22, 38, 46, 24, 4, 12, 14, 6),
  open: S(4, 10, 6, 4, 8, 6, 6, 10, 8, 8, 14, 10, -4, 4, 4, -4),
  fist: S(68, 92, 48, 72, 94, 48, 74, 94, 48, 76, 92, 48, 30, 40, 30, 44),
  pinch: S(44, 48, 26, 40, 46, 24, 36, 40, 22, 32, 36, 20, 14, 24, 16, 38),        // a magazine, a bandage
  pen: S(40, 44, 14, 46, 52, 18, 58, 68, 30, 64, 74, 32, 17, 0, 0, -8),           // a pen, a syringe: tips of thumb and index finger meet
  vial: S(36, 40, 16, 40, 44, 18, 52, 60, 28, 58, 66, 30, 26, 0, 0, -1),          // a small bottle
  board: S(8, 14, 8, 8, 14, 8, 10, 16, 8, 12, 18, 10, -12, -4, 46, 8),            // under a clipboard, the thumb on top of its edge
  two: S(3, 8, 5, 1, 8, 6, 60, 80, 40, 66, 84, 42, 3, 2, 43, -54),                // two fingers to the brim of a cap
  one: S(1, 5, 3, 66, 92, 46, 70, 94, 46, 74, 94, 46, -12, -1, 60, -55),           // the index finger up: one moment
  cloth: S(14, 20, 12, 12, 18, 12, 14, 20, 12, 18, 24, 14, 2, 10, 14, 6),         // flat on a cloth
};
const CLOSE = [4, 0, -4, -8].map((v) => v * RAD);   // fingers of a working hand lie side by side
/** Turns the finger bones of a hand (its own bone is already placed). */
export function fingers(R, side, a) {
  const { D, P, off } = R, H = (DATA.J.hands[side].v ||= { flex: DATA.J.hands[side].flex.map((e) => new V3(...e).normalize()), thumb: new V3(...DATA.J.hands[side].thumb).normalize(), swing: new V3(...DATA.J.hands[side].swing).normalize(), palm: new V3(...DATA.J.hands[side].palm).normalize() }), h = B[side + 'Hand'], f0 = B[side + 'F'];
  const joint = (i, p, ax, r) => { D[i].copy(D[p]).multiply(axisQ(ax, r, _q)); P[i].copy(off[i]).applyQuaternion(D[p]).add(P[p]); };
  D[f0].copy(D[h]).multiply(axisQ(H.swing, a[15], _q)).multiply(axisQ(H.thumb, a[12], _q)); P[f0].copy(off[f0]).applyQuaternion(D[h]).add(P[h]); joint(f0 + 1, f0, H.thumb, a[13]); joint(f0 + 2, f0 + 1, H.thumb, a[14]);
  for (let k = 0; k < 4; k++) { const i = f0 + 3 + k * 3; D[i].copy(D[h]).multiply(axisQ(H.palm, (k ? CLOSE[k] : CLOSE[0] + (a[16] || 0)) * (side === 'l' ? 1 : -1), _q)).multiply(axisQ(H.flex[k], a[k * 3], _q)); P[i].copy(off[i]).applyQuaternion(D[h]).add(P[h]); joint(i + 1, i, H.flex[k], a[k * 3 + 1]); joint(i + 2, i + 1, H.flex[k], a[k * 3 + 2]); }
}
/** Bar with rounded edges along the barrel: what a hand under the handguard feels. */
export const bar = (y, hw, hh, c = 0.009) => (p) => { const a = Math.abs(p.x) - hw + c, b = Math.abs(p.y - y) - hh + c; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - c; };
/**
 * Closes the hand until every finger lies on the surface. HQ, T: rotation and wrist of the hand in the space of the thing; sdf(point): distance to its surface.
 * R: any rig (only the lengths of the fingers are used). side thumb: it lies along the thing instead of going around it.
 */
export function grasp(R, side, HQ, T, sdf, along = false, r = 0.0085) {
  const h = B[side + 'Hand'], f0 = B[side + 'F'], D = R.D[h].clone(), P = R.P[h].clone(), a = new Float32Array(16), tip = new V3(); R.D[h].copy(HQ); R.P[h].copy(T);
  const end = (i, n) => (n < 2 ? tip.copy(R.P[i + 1]) : tip.copy(R.b[i]).sub(R.b[i - 1]).multiplyScalar(0.95).applyQuaternion(R.D[i]).add(R.P[i]));
  const free = (i, n) => { fingers(R, side, a); end(i, n); return sdf(tip) > r && sdf(_v.copy(R.P[i]).add(tip).multiplyScalar(0.5)) > r; };
  const bend = (i, n, k, max, from = 0) => { a[k] = from; for (let g = from; g <= max; g += 2) { a[k] = g * RAD; if (!free(i, n)) return; } };
  for (let f = 0; f < 4; f++) { const i = f0 + 3 + f * 3; bend(i, 0, f * 3, 88); bend(i + 1, 1, f * 3 + 1, 100); bend(i + 2, 2, f * 3 + 2, 62); a[f * 3 + 1] += 5 * RAD; a[f * 3 + 2] += 9 * RAD; }
  if (along) { bend(f0, 0, 12, 16, -28); bend(f0 + 1, 1, 13, 34, -6); bend(f0 + 2, 2, 14, 30, -4); R.D[h].copy(D); R.P[h].copy(P); return a; }
  a[12] = -6 * RAD; bend(f0, 0, 15, 52); bend(f0, 0, 12, 34, -6); bend(f0 + 1, 1, 13, 48); bend(f0 + 2, 2, 14, 46); R.D[h].copy(D); R.P[h].copy(P); return a;
}
export const mixHand = (o, a, b, t) => { for (let i = 0; i < 16; i++) o[i] = a[i] + (b[i] - a[i]) * t; if (o.length > 16) o[16] = (a[16] || 0) + ((b[16] || 0) - (a[16] || 0)) * t; return o; };
