// ============================================================
// GREYZONE — treating oneself, first person: what both hands do while a medicine is being used (the weapon hangs out of sight).
//   band / kit / surg  a bandage wound round the left forearm, pulled tight, its end pressed down
//   stim               an auto-injector driven into the forearm and held there
//   pain               tablets shaken out of a bottle into the palm and taken
//   face               a nasal spray / gel pouch brought to the face
// View space (camera at the origin, -Z forward). Wrist positions, finger direction, palm direction.
//   medHands(med, L)            → { R, L, rf, lf, squeeze } holds + finger sets
//   medSolve(arm, root, dt, k)  arm IK for these poses: the body bows over the forearm, k = how much
//   medProps(med, R, L, k)      what the hands hold, and the bandage itself
// ============================================================
import * as THREE from 'three';
import { clamp } from './utils.js';
import { sample, seg, smooth } from './motion.js';
import { newHold, handQ } from './arm-rig.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, _s = [];
const at = (T, t, H) => { sample(T, t, _s); H.p.set(_s[0], _s[1], _s[2]); H.q.set(_s[3], _s[4], _s[5], _s[6]).normalize(); return H; };
const keys = (K, left) => { let p = null; return K.map((k) => { const q = handQ(...k.slice(4, 10), left); if (p && p.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); p = q.clone(); return [k[0], k[1], k[2], k[3], q.x, q.y, q.z, q.w]; }); };
/** Where the axis of something held in the fist runs, in the hand's own space; tip: needle end of the injector below the palm centre. */
const PEN = { x: -0.030, z: -0.058, tip: 0.078 };
const _g = new V3(), _g2 = new V3(), _g3 = new V3();
/** Right hand round an object: its centre, its axis (thumb side), the direction of the fingers. */
function clasp(c, ax, f, H) { _g.copy(ax).normalize(); _g2.copy(f).addScaledVector(_g, -f.dot(_g)).normalize(); _g3.crossVectors(_g, _g2); handQ(_g2.x, _g2.y, _g2.z, _g3.x, _g3.y, _g3.z, false, H.q); H.p.copy(c).sub(_g3.set(PEN.x, 0, PEN.z).applyQuaternion(H.q)); return H; }
const held = (K) => { let p = null; return K.map((k) => { const h = clasp(new V3(k[1], k[2], k[3]), new V3(k[4], k[5], k[6]), new V3(k[7], k[8], k[9]), newHold()), q = h.q; if (p && p.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); p = q.clone(); return [k[0], h.p.x, h.p.y, h.p.z, q.x, q.y, q.z, q.w]; }); };
const LOW_L = [-0.22, -0.52, -0.24, 0.45, 0.25, -0.85, 0.75, 0.40, 0.50], LOW_R = [0.26, -0.50, -0.24, -0.35, 0.35, -0.86, -0.80, -0.30, 0.20];
// left forearm laid across the picture, inside up; where the needle goes in: a hand's breadth above the wrist
const ARM = [0.100, -0.052, -0.400, 0.955, 0.170, -0.235, -0.10, 0.66, 0.74], SPOT = 0.118;
const K = {
  arm: keys([[0, ...LOW_L], [0.13, ...ARM], [0.90, ...ARM], [1, ...LOW_L]], true),
  // palm up under the bottle, then to the mouth
  cup: keys([[0, ...LOW_L], [0.15, -0.075, -0.150, -0.370, 0.86, 0.12, -0.49, -0.05, 0.97, 0.22], [0.50, -0.075, -0.146, -0.370, 0.86, 0.12, -0.49, -0.05, 0.97, 0.22], [0.66, -0.085, -0.120, -0.175, 0.93, 0.28, -0.22, -0.18, 0.72, 0.67], [0.80, -0.085, -0.112, -0.160, 0.92, 0.34, -0.16, -0.22, 0.62, 0.75], [1, ...LOW_L]], true),
  // bottle turned over above the palm, shaken twice (what is held: centre, axis toward the thumb, fingers)
  tip: held([[0, 0.24, -0.46, -0.30, -0.20, 0.95, 0.20, -0.60, 0, -0.80], [0.14, 0.065, -0.020, -0.360, -0.30, 0.90, 0.20, -0.80, -0.20, -0.55], [0.24, 0.020, 0.020, -0.360, -0.34, -0.90, -0.10, -0.86, 0.30, -0.42], [0.28, 0.022, 0.034, -0.358, -0.30, -0.92, -0.10, -0.86, 0.26, -0.42], [0.32, 0.018, 0.014, -0.362, -0.34, -0.90, -0.10, -0.86, 0.30, -0.42], [0.36, 0.022, 0.030, -0.358, -0.30, -0.92, -0.10, -0.86, 0.26, -0.42], [0.45, 0.075, 0.000, -0.360, -0.30, 0.85, 0.25, -0.80, -0.20, -0.55], [0.60, 0.24, -0.46, -0.30, -0.20, 0.95, 0.20, -0.60, 0, -0.80], [1, 0.24, -0.46, -0.30, -0.20, 0.95, 0.20, -0.60, 0, -0.80]]),
  face: held([[0, 0.22, -0.46, -0.30, -0.20, 0.95, 0.20, -0.60, 0, -0.80], [0.24, 0.055, -0.115, -0.250, -0.30, 0.72, 0.62, -0.80, -0.50, 0.10], [0.34, 0.030, -0.080, -0.205, -0.34, 0.56, 0.75, -0.76, -0.60, 0.10], [0.72, 0.028, -0.077, -0.200, -0.34, 0.55, 0.76, -0.76, -0.60, 0.10], [0.86, 0.075, -0.130, -0.270, -0.25, 0.80, 0.50, -0.75, -0.40, -0.20], [1, 0.22, -0.46, -0.30, -0.20, 0.95, 0.20, -0.60, 0, -0.80]]),
  low: keys([[0, ...LOW_R]], false), lowL: keys([[0, ...LOW_L]], true),
};
const O = { R: newHold(), L: newHold(), rf: 'pinch', lf: 'relaxed', squeeze: 0 }, LO = newHold();
const _v = new V3(), _u = new V3(), _w = new V3(), _c = new V3(), _f = new V3(), _p = new V3(), _a = new V3(), UP = new V3(0, 1, 0);
const _b = new V3(), JAR = { thumb: [0.10, 0.35, 0.22, 0.45, 0.35], index: [0.04, 0.90, 1.12, 0.70], middle: [0.0, 0.95, 1.18, 0.75], ring: [-0.03, 1.0, 1.20, 0.75], pinky: [-0.08, 1.05, 1.18, 0.72] };      // round something thicker than a handle
const CUP = { index: [0.05, 0.22, 0.28, 0.2], middle: [0, 0.24, 0.30, 0.2], ring: [-0.05, 0.28, 0.32, 0.2], pinky: [-0.12, 0.34, 0.34, 0.2], thumb: [0.05, 0.10, 0.10, 0.15, 0.10] };

// Thumb and index finger closed on the roll (full, and wound down to its core), the other fingers held off the band. ROLL_C: the
// middle between the two pads in the hand's own space.
const FULL = [0.57, 0.36, -0.02, 0.03, 0, 0.60, 0.78, 0.27], CORE = [0.55, 0.29, 0.04, 0, 0, 0.75, 0.75, 0.32], ROLL_C = new V3(-0.066, 0.031, -0.100);
const ROLLF = { thumb: [0, 0, 0, 0, 0], index: [0.02, 0, 0, 0], middle: [0.03, 0.46, 0.52, 0.30], ring: [-0.05, 0.40, 0.46, 0.28], pinky: [-0.15, 0.36, 0.42, 0.26] };
const thinness = (W) => 1 - 0.42 * W.p * Math.min(1, W.n / 4);

/** Is the weapon still out of the way? It is on its way back up while the hands leave. */
export const medOn = (m) => !!m && !(m.dur && m.dur - m.t < Math.min(0.22, m.dur * 0.2));
/** 0..1 of the gesture: the way in takes a fixed share, the way out at most 0.45 s. */
const clock = (m) => { const k = clamp(m.t / Math.max(0.3, m.dur), 0, 1), e = Math.min(0.12, 0.45 / m.dur); return k < 1 - e ? k / (1 - e) * 0.9 : 0.9 + (k - 1 + e) / e * 0.1; };
/** Frame of the forearm (view space): _c a point z metres behind the wrist, _v toward the elbow, _u up, _w = away from the eye. */
function forearm(L, z) {
  if (L && L.wrist.lengthSq() > 0) { _v.copy(L.elbow).sub(L.wrist).normalize(); _c.copy(L.wrist); } else { _v.set(-ARM[3], -ARM[4], -ARM[5]).normalize(); _c.copy(O.L.p); }
  _u.copy(UP).addScaledVector(_v, -UP.dot(_v)).normalize(); _w.crossVectors(_v, _u); return _c.addScaledVector(_v, z);
}
/** How the winding goes: { p: 0..1 wound, th: angle of the roll, n: turns } */
const wind = { p: 0, th: 0, n: 1 };
function winding(m, q) {
  const T = m.dur * 0.62, n = Math.max(1, Math.min(7, Math.round(T * 1.6))), p = clamp((q - 0.17) / 0.61, 0, 1), e = p < 0.9 ? p : 0.9 + 0.1 * smooth((p - 0.9) / 0.1), th = -0.95 + (TAU * n + 0.55) * e;
  wind.p = p; wind.n = n; wind.th = th + 0.28 * Math.sin(th + 0.4); return wind;      // slower where it can be seen, quick underneath
}

/** med: { t, dur, kind }; L: the left arm (its last solved forearm guides the other hand). */
export function medHands(med, L = null, s = null, bob = 0) {
  const q = clock(med); O.squeeze = 0; O.lf = 'relaxed'; const t = s?.t || med.t, mv = s ? clamp(s.move, 0, 1.4) * (s.grounded ? 1 : 0.3) : 0;
  _b.set(0.0065 * Math.sin(bob) * mv, -0.0080 * Math.abs(Math.cos(bob)) * mv + 0.0016 * Math.sin(t * 1.5), 0.0010 * Math.sin(t * 1.5 + 0.8));      // steps and breath
  if (med.kind === 'pain') { at(K.cup, q, O.L).p.add(_b); at(K.tip, q, O.R).p.add(_b); O.lf = CUP; O.rf = JAR; return O; }
  if (med.kind === 'face') { at(K.lowL, 0, O.L); at(K.face, q, O.R).p.add(_b); O.rf = JAR; O.squeeze = 1.6 * (seg(q, 0.38, 0.46) - seg(q, 0.50, 0.56) + seg(q, 0.58, 0.64) - seg(q, 0.68, 0.74)); return O; }
  at(K.arm, q, O.L).p.add(_b);
  if (med.kind === 'stim') {
    // over the spot, driven in, held while it empties, out
    const hit = seg(q, 0.29, 0.335), out = seg(q, 0.74, 0.82), on = hit - out, m = seg(q, 0.02, 0.22) - seg(q, 0.86, 1);
    O.L.p.y -= 0.006 * (seg(q, 0.315, 0.345) - seg(q, 0.36, 0.46)); O.L.p.z -= 0.003 * hit * (1 - out);
    forearm(null, SPOT); _p.copy(_u).multiplyScalar(0.88).addScaledVector(_w, -0.38).addScaledVector(_v, -0.12).normalize();      // axis of the injector: from the skin up through the fist
    _c.addScaledVector(_p, 0.040 + PEN.tip + 0.052 * (1 - on) * (1 - 0.35 * seg(q, 0.22, 0.28)) - 0.006 * on); clasp(_c, _p, _f.set(-0.62, 0.12, -0.75), O.R);
    const lo = at(K.low, 0, LO); O.R.p.lerp(lo.p, 1 - m); O.R.q.slerp(lo.q, 1 - m); O.rf = 'hammer'; O.squeeze = 1; return O;
  }
  // bandage: over the top, away, underneath and back, drifting toward the elbow; then pulled tight and pressed down
  const W = winding(med, q), pull = seg(q, 0.785, 0.83) - seg(q, 0.845, 0.875), press = seg(q, 0.845, 0.875), m = seg(q, 0.03, 0.15) - seg(q, 0.91, 1);
  O.L.p.addScaledVector(UP, 0.0035 * Math.sin(W.th) * (W.p > 0 && W.p < 1 ? 1 : 0) + 0.010 * pull);
  forearm(L, BAND.z0 + 0.5 * BAND.w + BAND.pitch * W.n * W.p);
  const r = 0.070 + 0.042 * pull - 0.016 * press, co = Math.cos(W.th), si = Math.sin(W.th);
  _p.copy(_u).multiplyScalar(co).addScaledVector(_w, si);      // out from the forearm
  _c.addScaledVector(_p, r); _f.set(-0.74, -0.16, -0.62).addScaledVector(_p, -0.34 * (1 - 0.3 * Math.max(0, -co)));
  _a.copy(_p).multiplyScalar(-0.75).add(_u.set(-0.32, -0.42, 0.10)); handQ(_f.x, _f.y, _f.z, _a.x, _a.y, _a.z, false, O.R.q);
  O.R.p.copy(_c).sub(_a.copy(ROLL_C).applyQuaternion(O.R.q));
  const g = clamp((1 - thinness(W)) / 0.42, 0, 1); for (let i = 0; i < 8; i++) (i < 5 ? ROLLF.thumb : ROLLF.index)[i < 5 ? i : i - 4] = FULL[i] + (CORE[i] - FULL[i]) * g;
  const lo = at(K.low, 0, LO); O.R.p.lerp(lo.p, 1 - m); O.R.q.slerp(lo.q, 1 - m); O.rf = ROLLF;
  return O;
}

// the body bowed over the arm: shoulders come up and forward, the left elbow lifts out to the side
const SHIFT = { r: new V3(0.03, 0.12, -0.17), l: new V3(-0.02, 0.18, -0.23) }, POLE = { r: new V3(0.55, -1, 0.15), l: new V3(-0.75, 0.10, -0.65) }, _o = { swivel: true, dt: 0, shift: new V3(), pole: new V3(), free: 0 };
export function medSolve(A, root, dt, k, kind) {
  const s = A.left ? 'l' : 'r', b = k * (kind === 'face' || kind === 'pain' ? (A.left ? 0 : 0.5) : 1);
  _o.dt = dt; _o.free = b; _o.shift.copy(SHIFT[s]).multiplyScalar(b); _o.pole.copy(A.pole).lerp(POLE[s].clone().normalize(), b); A.solve(root, _o);
}

// ------------------------------------------------------------------ props
const BAND = { w: 0.040, pitch: 0.0098, z0: 0.072, turns: 8.2, seg: 44 };
let P = null;
const std = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
/** Surface of revolution round Y from [radius, y] pairs. */
const lathe = (pts, m, n = 24) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), m);

/** One long band wound round the sleeve as it really is: radius taken from the arm model, a little more with every layer. */
function bandGeometry(L) {
  const S = L.sleeve, k = S.skeleton.bones.indexOf(L.bone.forearm), inv = S.skeleton.boneInverses[k], pos = S.geometry.attributes.position, NA = 24, NZ = 14, z0 = 0.05, dz = 0.012, R = new Float32Array(NA * NZ), v = new V3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(S.bindMatrix).applyMatrix4(inv); const j = Math.round((v.z - z0) / dz); if (j < 0 || j >= NZ) continue; const a = ((Math.round(Math.atan2(v.y, v.x) / TAU * NA) % NA) + NA) % NA, n = j * NA + a; R[n] = Math.max(R[n], Math.hypot(v.x, v.y)); }
  for (let j = 0; j < NZ; j++) { let last = 0; for (let t = 0; t < 2; t++) for (let a = 0; a < NA; a++) { const n = j * NA + a; if (R[n] > 0) last = R[n]; else R[n] = last; } }
  // cloth under tension bridges the hollows: keep the high spots, smooth the rest
  const Q = new Float32Array(R.length); for (let j = 0; j < NZ; j++) for (let a = 0; a < NA; a++) { let s = 0, w = 0, m = 0; for (let y = -1; y <= 1; y++) for (let x = -2; x <= 2; x++) { const g = R[clamp(j + y, 0, NZ - 1) * NA + (a + x + NA) % NA], f = 1 / (1 + x * x + y * y); s += g * f; w += f; m = Math.max(m, g * (1 - 0.02 * (x * x + y * y))); } Q[j * NA + a] = 0.45 * s / w + 0.55 * m; }
  const rad = (ph, z) => { const a = ((ph / TAU * NA) % NA + NA) % NA, j = clamp((z - z0) / dz, 0, NZ - 1.001), a0 = Math.floor(a), j0 = Math.floor(j), fa = a - a0, fj = j - j0, g = (x, y) => Q[y * NA + x % NA]; return (g(a0, j0) * (1 - fa) + g(a0 + 1, j0) * fa) * (1 - fj) + (g(a0, j0 + 1) * (1 - fa) + g(a0 + 1, j0 + 1) * fa) * fj; };
  const X = [[-0.5, -0.0012], [-0.47, 0.0010], [-0.17, 0.0007], [0.17, 0.0007], [0.47, 0.0010], [0.5, -0.0012]], n = Math.round(BAND.turns * BAND.seg), P0 = [], I = [];
  for (let i = 0; i <= n; i++) { const s = i / BAND.seg * TAU, ph = -s, z = BAND.z0 + BAND.w / 2 + BAND.pitch * i / BAND.seg; for (const [x, h] of X) { const zz = z + x * BAND.w, r = rad(ph, zz) + 0.0014 + 0.0008 * Math.min(4, i / BAND.seg) + h; P0.push(r * Math.cos(ph), r * Math.sin(ph), zz); } if (i < n) for (let x = 0; x < X.length - 1; x++) { const a = i * X.length + x, b = a + X.length; I.push(a, a + 1, b, a + 1, b + 1, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setIndex(I); g.computeVertexNormals(); g.userData = { per: (X.length - 1) * 6, n, row: X.length, rad };
  return g;
}
function build(L) {
  const cloth = std('#c2bcad', 0.96), core = std('#a59d8b', 1), olive = std('#4b573f', 0.55), amber = std('#c47f22', 0.45), steel = std('#c3c7cb', 0.3, 0.8), white = std('#cbc8bf', 0.62), chalk = std('#a9a7a0', 0.9), brown = std('#a8561c', 0.3), dark = std('#23272a', 0.6);
  const roll = new THREE.Group(), rb = lathe([[0.003, -0.0205], [0.0175, -0.0205], [0.0182, -0.019], [0.0182, 0.019], [0.0175, 0.0205], [0.003, 0.0205]], cloth), rc = lathe([[0, -0.0212], [0.0042, -0.0212], [0.0042, 0.0212], [0, 0.0212]], core, 12); roll.add(rb, rc);
  const pen = new THREE.Group(); pen.add(lathe([[0, -0.066], [0.0085, -0.066], [0.0105, -0.060], [0.0126, -0.050], [0.0126, 0.046], [0.0118, 0.049], [0, 0.049]], olive), lathe([[0.0128, -0.030], [0.0131, -0.029], [0.0131, 0.018], [0.0128, 0.019]], white), lathe([[0, 0.049], [0.0098, 0.049], [0.0098, 0.062], [0.0086, 0.065], [0, 0.065]], amber), lathe([[0, -0.078], [0.0009, -0.076], [0.0009, -0.066]], steel, 8));
  const jar = new THREE.Group(); jar.add(lathe([[0, -0.036], [0.0180, -0.036], [0.0198, -0.033], [0.0198, 0.046], [0.0188, 0.051], [0.0140, 0.057], [0.0140, 0.068], [0.0120, 0.068], [0.0120, 0.054]], brown), lathe([[0.0200, -0.026], [0.0201, -0.025], [0.0201, 0.040], [0.0200, 0.041]], white));
  const spray = new THREE.Group(); spray.add(lathe([[0, -0.036], [0.0165, -0.036], [0.0180, -0.033], [0.0180, 0.034], [0.0150, 0.042], [0.0135, 0.045]], white), lathe([[0.0135, 0.045], [0.0135, 0.052], [0.0070, 0.057], [0.0045, 0.080], [0, 0.082]], dark));
  const pills = new THREE.Group(); for (const [x, z] of [[0.004, -0.006], [-0.006, 0.004]]) { const o = new THREE.Mesh(new THREE.CapsuleGeometry(0.0033, 0.006, 4, 10), chalk); o.position.set(0, x, z); o.rotation.x = x * 200; pills.add(o); }
  const band = new THREE.Mesh(bandGeometry(L), cloth), tail = new THREE.Mesh(new THREE.BufferGeometry(), cloth);      // tail: the stretch between arm and roll, seen from both sides
  const g = tail.geometry, n = 5, I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3));
  for (let i = 0; i < n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); const b = n * 2 + a; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } g.setIndex(I);
  P = { roll, pen, jar, spray, pills, band, tail, s: null, s0: 0, t: 0, rad: band.geometry.userData.rad, all: [roll, pen, jar, spray, pills, band, tail] };
  for (const o of P.all) { o.visible = false; o.traverse((m) => { m.frustumCulled = false; }); }
}
const put = (o, to, p, y = 1) => { if (o.parent !== to) to.add(o); o.visible = true; o.position.set(p.x, 0, p.z); o.scale.y = y; };

/** Show what is in the hands. Call after both arms are solved. k < 0.3 or no med = everything put away. */
export function medProps(med, R, L, k = 1) {
  if (!med || k < 0.3) { if (P) { for (const o of P.all) o.visible = false; P.s = null; } return; }
  if (!P) build(L);
  if (med.t < P.t - 0.05) P.s = null; P.t = med.t;
  for (const o of P.all) o.visible = false;
  const q = clock(med);
  if (med.kind === 'stim') { put(P.pen, R.hand, PEN); return; }
  if (med.kind === 'face') { put(P.spray, R.hand, PEN); return; }
  if (med.kind === 'pain') {
    if (q < 0.62) put(P.jar, R.hand, PEN);
    if (q > 0.27 && q < 0.80) {      // two tablets: out of the mouth of the bottle, down into the palm, gone at the lips
      const f = seg(q, 0.27, 0.33), pl = P.pills; if (pl.parent !== L.hand) L.hand.add(pl); pl.visible = true; pl.position.set(-0.024, 0.002, -0.066);
      if (f < 1) { R.hand.updateWorldMatrix(true, false); L.hand.updateWorldMatrix(true, false); _p.set(PEN.x, 0.070, PEN.z); L.hand.worldToLocal(R.hand.localToWorld(_p)); pl.position.lerp(_p, 1 - f * f); }
    }
    return;
  }
  const W = winding(med, q); if (q < 0.10) { P.s = null; }
  const fb = L.bone.forearm; for (const o of [P.band, P.tail]) if (o.parent !== fb) fb.add(o);
  if (q < 0.875) {      // the roll sits between thumb and finger, getting thinner
    if (P.roll.parent !== R.hand) R.hand.add(P.roll); P.roll.visible = true; R.updateWorldMatrix(true, true);
    const a = R.bone.thumb3.localToWorld(_a.set(0, -0.009, -0.016)), b = R.bone.index3.localToWorld(_p.set(0, -0.009, -0.014)); R.hand.worldToLocal(a.add(b).multiplyScalar(0.5)); P.roll.position.copy(a);
    const thin = thinness(W); P.roll.scale.set(thin, 1, thin);
    fb.updateWorldMatrix(true, false); _v.set(0, 0, 1).transformDirection(fb.matrixWorld); _m.copy(R.hand.matrixWorld).invert(); _v.transformDirection(_m); P.roll.quaternion.setFromUnitVectors(UP, _v);
  }
  if (W.p <= 0) return;
  // how far round is it: the point where the band leaves the arm, tangent to it, behind the roll
  const c = fb.worldToLocal(R.hand.localToWorld(_c.copy(P.roll.position))), rr = Math.hypot(c.x, c.y), ph = Math.atan2(c.y, c.x), G = P.band.geometry.userData, zs = (s) => BAND.z0 + BAND.w / 2 + BAND.pitch * s / TAU;
  const lay = Math.acos(clamp(P.rad(ph, c.z) / Math.max(rr, 0.05), 0, 0.98)), raw = -ph - lay;
  if (P.s == null) { P.s0 = P.s = ((raw % TAU) + TAU) % TAU; }
  else if (q < 0.845) { let d = (raw - P.s) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; P.s = Math.max(P.s, P.s + d); }
  const i0 = Math.floor(P.s0 / TAU * BAND.seg), i1 = Math.min(G.n, Math.max(i0 + 1, Math.ceil(P.s / TAU * BAND.seg)));
  P.band.visible = true; P.band.geometry.setDrawRange(i0 * G.per, (i1 - i0) * G.per);
  if (q < 0.86) {
    P.tail.visible = true; const B = P.band.geometry.attributes.position, T = P.tail.geometry.attributes.position, N = P.tail.geometry.attributes.normal, e = i1 * G.row, r2 = 0.0165 * P.roll.scale.x, sag = 0.004 * (1 - seg(q, 0.78, 0.82));
    _f.fromBufferAttribute(B, e + 2); _w.set(_f.x, _f.y, 0).normalize();      // the band is tangent to the arm where it leaves it: that radius is its outer side. It runs to the outer side of the roll, over the tip of the index finger
    _v.copy(c).addScaledVector(_w, r2 * 0.9).sub(_f); fb.worldToLocal(R.bone.index3.localToWorld(_a.set(0, 0, -0.018))).sub(_f);      // where that finger is along the band, and how far it stands out of it
    const fi = clamp(_a.dot(_v) / _v.lengthSq(), 0, 1), out = clamp(_a.addScaledVector(_v, -fi).dot(_w) + 0.0120, 0, 0.024);
    for (let i = 0; i < 5; i++) { const f = i / 4, h = out * Math.max(0, 1 - ((f - fi) / 0.6) ** 2) * Math.min(1, 4 * f) - sag * 4 * f * (1 - f); for (let x = 0; x < 2; x++) { _p.fromBufferAttribute(B, e + (x ? G.row - 2 : 1)); _a.set(c.x, c.y, c.z + (x - 0.5) * BAND.w).addScaledVector(_w, r2 * 0.9); _p.lerp(_a, f).addScaledVector(_w, h); for (const o of [0, 10]) { T.setXYZ(o + i * 2 + x, _p.x, _p.y, _p.z); N.setXYZ(o + i * 2 + x, _w.x * (o ? -1 : 1), _w.y * (o ? -1 : 1), 0); } } }
    T.needsUpdate = N.needsUpdate = true;
  }
}
const _m = new THREE.Matrix4();
