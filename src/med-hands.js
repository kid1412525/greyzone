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
import { clamp, canvasTexture } from './utils.js';
import { sample, seg, smooth } from './motion.js';
import { newHold, handQ } from './arm-rig.js';
import { HAND } from './hand-light.js';
import { dressMed, slide } from './med-models.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, _s = [];
const at = (T, t, H) => { sample(T, t, _s); H.p.set(_s[0], _s[1], _s[2]); H.q.set(_s[3], _s[4], _s[5], _s[6]).normalize(); return H; };
const keys = (K, left) => { let p = null; return K.map((k) => { const q = handQ(...k.slice(4, 10), left); if (p && p.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); p = q.clone(); return [k[0], k[1], k[2], k[3], q.x, q.y, q.z, q.w]; }); };
/** Where the axis of something held in the fist runs, in the hand's own space; tip: needle end of the injector below the palm centre. */
const PEN = { x: -0.030, z: -0.058, up: 0.0175, tip: 0.0605 };      // up: the injector stands out of the fist, its button under the thumb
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
  cup: keys([[0, ...LOW_L], [0.15, -0.075, -0.150, -0.370, 0.86, 0.12, -0.49, -0.05, 0.97, 0.22], [0.50, -0.075, -0.146, -0.370, 0.86, 0.12, -0.49, -0.05, 0.97, 0.22], [0.62, -0.074, -0.186, -0.260, 0.86, 0.26, -0.44, -0.14, 0.92, 0.36], [0.70, -0.080, -0.166, -0.206, 0.88, 0.30, -0.36, -0.20, 0.84, 0.51], [0.76, -0.082, -0.148, -0.176, 0.88, 0.36, -0.30, -0.26, 0.76, 0.60], [0.81, -0.082, -0.151, -0.178, 0.88, 0.35, -0.31, -0.25, 0.77, 0.59], [0.88, -0.110, -0.260, -0.225, 0.74, 0.36, -0.56, 0.05, 0.86, 0.50], [1, ...LOW_L]], true),
  // bottle turned over above the palm, shaken twice (what is held: centre, axis toward the thumb, fingers)
  tip: held([[0, 0.24, -0.46, -0.30, -0.20, 0.95, 0.20, -0.60, 0, -0.80], [0.14, 0.065, -0.020, -0.360, -0.30, 0.90, 0.20, -0.80, -0.20, -0.55], [0.24, 0.020, 0.020, -0.360, -0.34, -0.90, -0.10, -0.86, 0.30, -0.42], [0.28, 0.022, 0.034, -0.358, -0.30, -0.92, -0.10, -0.86, 0.26, -0.42], [0.32, 0.018, 0.014, -0.362, -0.34, -0.90, -0.10, -0.86, 0.30, -0.42], [0.36, 0.022, 0.030, -0.358, -0.30, -0.92, -0.10, -0.86, 0.26, -0.42], [0.45, 0.075, 0.000, -0.360, -0.30, 0.85, 0.25, -0.80, -0.20, -0.55], [0.60, 0.24, -0.46, -0.30, -0.20, 0.95, 0.20, -0.60, 0, -0.80], [1, 0.24, -0.46, -0.30, -0.20, 0.95, 0.20, -0.60, 0, -0.80]]),
  face: held([[0, 0.22, -0.46, -0.30, -0.20, 0.95, 0.20, -0.60, 0, -0.80], [0.24, 0.055, -0.115, -0.250, -0.30, 0.72, 0.62, -0.80, -0.50, 0.10], [0.34, 0.030, -0.080, -0.205, -0.34, 0.56, 0.75, -0.76, -0.60, 0.10], [0.72, 0.028, -0.077, -0.200, -0.34, 0.55, 0.76, -0.76, -0.60, 0.10], [0.86, 0.075, -0.130, -0.270, -0.25, 0.80, 0.50, -0.75, -0.40, -0.20], [1, 0.22, -0.46, -0.30, -0.20, 0.95, 0.20, -0.60, 0, -0.80]]),
  low: keys([[0, ...LOW_R]], false), lowL: keys([[0, ...LOW_L]], true),
};
const O = { R: newHold(), L: newHold(), rf: 'pinch', lf: 'relaxed', squeeze: 0 }, LO = newHold();
const _v = new V3(), _u = new V3(), _w = new V3(), _c = new V3(), _f = new V3(), _p = new V3(), _a = new V3(), UP = new V3(0, 1, 0);
const _b = new V3(), JAR = { thumb: [0.10, 0.35, 0.22, 0.45, 0.35], index: [0.04, 0.90, 1.12, 0.70], middle: [0.0, 0.95, 1.18, 0.75], ring: [-0.03, 1.0, 1.20, 0.75], pinky: [-0.08, 1.05, 1.18, 0.72] };      // round something thicker than a handle
const CUP = { index: [-0.03, 0.46, 0.44, 0.26], middle: [0, 0.48, 0.48, 0.28], ring: [0.03, 0.52, 0.50, 0.30], pinky: [0.07, 0.58, 0.50, 0.30], thumb: [0.10, 0.20, 0.10, 0.25, 0.20] }, SIP = { index: [-0.06, 0.72, 0.66, 0.38], middle: [0, 0.72, 0.68, 0.38], ring: [0.05, 0.74, 0.68, 0.38], pinky: [0.11, 0.80, 0.66, 0.38], thumb: [0.34, 0.02, 0.05, 0.30, 0.25] }, CUPL = JSON.parse(JSON.stringify(CUP));      // closed enough to hold water

// Thumb and index finger closed on the roll (full, and wound down to its core), the other fingers held off the band. ROLL_C: the
// middle between the two pads in the hand's own space.
const FULL = [0.57, 0.36, -0.02, 0.03, 0, 0.60, 0.78, 0.27], CORE = [0.55, 0.29, 0.04, 0, 0, 0.75, 0.75, 0.32], ROLL_C = new V3(-0.066, 0.031, -0.100);
const ROLLF = { thumb: [0, 0, 0, 0, 0], index: [0.02, 0, 0, 0], middle: [0.03, 0.46, 0.52, 0.30], ring: [-0.05, 0.40, 0.46, 0.28], pinky: [-0.15, 0.36, 0.42, 0.26] };
const PAT = { thumb: [0.02, 0.05, 0.02, 0.16, 0.12], index: [0.05, 0.30, 0.34, 0.18], middle: [0.01, 0.34, 0.36, 0.20], ring: [-0.04, 0.38, 0.38, 0.22], pinky: [-0.10, 0.44, 0.38, 0.22] }, PATF = JSON.parse(JSON.stringify(PAT));      // palm and fingers laid round the forearm
const thinness = (W) => 1 - 0.42 * W.p * Math.min(1, W.n / 4);

/** The head goes along: up as the tablets go down, a nod over the arm, a twitch as the needle goes in. [pitch, yaw, roll] added to the picture only. */
export function medCam(m, out) {
  out[0] = out[1] = out[2] = 0; if (!m || !m.dur) return out; const q = clock(m);
  if (m.kind === 'pain') { const a = seg(q, 0.60, 0.76) - seg(q, 0.84, 0.97); out[0] = 0.105 * a; out[2] = -0.012 * a; }
  else if (m.kind === 'stim') { const hit = q - 0.325, j = hit > 0 ? Math.exp(-hit * 34) * Math.sin(Math.min(hit * 60, Math.PI)) : 0; out[0] = -0.030 * (seg(q, 0.08, 0.28) - seg(q, 0.80, 0.96)) - 0.016 * j; out[2] = 0.012 * j; }
  else if (m.kind !== 'face') { const a = seg(q, 0.05, 0.18) - seg(q, 0.88, 0.99); out[0] = -0.028 * a + 0.014 * (seg(q, 0.742, 0.782) - seg(q, 0.795, 0.82)) - 0.012 * (seg(q, 0.83, 0.855) - seg(q, 0.90, 0.93)); out[2] = 0.010 * a; }
  else out[0] = 0.05 * (seg(q, 0.24, 0.36) - seg(q, 0.74, 0.90));
  return out;
}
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
  const T = m.dur * 0.585, n = Math.max(1, Math.min(7, Math.round(T * 1.6))), p = clamp((q - 0.16) / 0.575, 0, 1), e = p < 0.9 ? p : 0.9 + 0.1 * smooth((p - 0.9) / 0.1), th = -0.95 + (TAU * n + 0.55) * e;
  wind.p = p; wind.n = n; wind.th = th + 0.28 * Math.sin(th + 0.4); return wind;      // slower where it can be seen, quick underneath
}

/** Fist round the injector, thumb up on its end; push = pressed down. */
const FIST = { index: [-0.06, 1.02, 1.22, 0.76], middle: [-0.01, 1.08, 1.28, 0.80], ring: [0.04, 1.14, 1.30, 0.82], pinky: [0.09, 1.22, 1.28, 0.80], thumb: [0, 0, 0, 0, 0] }, TH = { off: [0.02, -0.56, -0.20, 0.06, 0.50], on: [-0.10, -0.42, -0.40, 0.10, 1.10], push: [-0.08, -0.39, -0.40, 0.23, 1.10] };
function penFist(k, push) { for (let i = 0; i < 5; i++) { const a = TH.off[i] + (TH.on[i] - TH.off[i]) * k; FIST.thumb[i] = a + (TH.push[i] - a) * push; } return FIST; }

/** med: { t, dur, kind, id, left, of } (left, of: doses before this one, doses when new); L: the left arm (its last solved forearm guides the other hand). */
export function medHands(med, L = null, s = null, bob = 0) {
  const q = clock(med); O.squeeze = 0; O.lf = 'relaxed'; const t = s?.t || med.t, mv = s ? clamp(s.move, 0, 1.4) * (s.grounded ? 1 : 0.3) : 0;
  _b.set(0.0065 * Math.sin(bob) * mv, -0.0080 * Math.abs(Math.cos(bob)) * mv + 0.0016 * Math.sin(t * 1.5), 0.0010 * Math.sin(t * 1.5 + 0.8));      // steps and breath
  if (med.kind === 'pain') { at(K.cup, q, O.L).p.add(_b); at(K.tip, q, O.R).p.add(_b); const g = seg(q, 0.54, 0.70) - seg(q, 0.83, 0.93); for (const d in CUPL) for (let i = 0; i < CUPL[d].length; i++) CUPL[d][i] = CUP[d][i] + (SIP[d][i] - CUP[d][i]) * g; O.lf = CUPL; O.rf = JAR; return O; }      // drawn together as it goes up to the mouth
  if (med.kind === 'face') { at(K.lowL, 0, O.L); at(K.face, q, O.R).p.add(_b); O.rf = JAR; O.squeeze = 1.6 * (seg(q, 0.38, 0.46) - seg(q, 0.50, 0.56) + seg(q, 0.58, 0.64) - seg(q, 0.68, 0.74)); return O; }
  at(K.arm, q, O.L).p.add(_b);
  if (med.kind === 'stim') {
    // over the spot, driven in, held while it empties, out
    const hit = seg(q, 0.29, 0.335), out = seg(q, 0.74, 0.82), on = hit - out, m = seg(q, 0.02, 0.22) - seg(q, 0.86, 1);
    O.L.p.y -= 0.006 * (seg(q, 0.315, 0.345) - seg(q, 0.36, 0.46)); O.L.p.z -= 0.003 * hit * (1 - out);
    forearm(L, SPOT); _p.copy(_u).multiplyScalar(0.88).addScaledVector(_w, -0.38).addScaledVector(_v, -0.12).normalize();      // axis of the injector: from the skin up through the fist
    const kick = q > 0.350 && q < 0.42 ? Math.sin((q - 0.350) / 0.07 * Math.PI) * 0.0045 : 0;      // the spring goes off a moment after the thumb
    let r = 0.036; if (P && L) { _a.copy(_p).transformDirection(_m.copy(L.bone.forearm.matrixWorld).invert()); r = P.rad(P.ang = Math.atan2(_a.y, _a.x), SPOT); }      // the sleeve right there
    _c.addScaledVector(_p, r + PEN.tip + 0.052 * (1 - on) * (1 - 0.35 * seg(q, 0.22, 0.28)) - 0.0165 * on + kick); clasp(_c, _p, _f.set(-0.62, 0.12, -0.75), O.R);
    const lo = at(K.low, 0, LO); O.R.p.lerp(lo.p, 1 - m); O.R.q.slerp(lo.q, 1 - m); O.rf = penFist(seg(q, 0.12, 0.24), seg(q, 0.335, 0.352) - seg(q, 0.72, 0.76)); O.squeeze = 1; return O;
  }
  // bandage: over the top, away, underneath and back, drifting toward the elbow; then pulled tight and pressed down
  const W = winding(med, q), pull = seg(q, 0.742, 0.782) - seg(q, 0.795, 0.82), press = seg(q, 0.795, 0.82), m = seg(q, 0.03, 0.15) - seg(q, 0.93, 1);
  O.L.p.addScaledVector(UP, 0.0035 * Math.sin(W.th) * (W.p > 0 && W.p < 1 ? 1 : 0) + 0.010 * pull);
  forearm(L, BAND.z0 + 0.5 * BAND.w + BAND.pitch * W.n * W.p);
  const r = 0.070 + 0.042 * pull - 0.016 * press, co = Math.cos(W.th), si = Math.sin(W.th);
  _p.copy(_u).multiplyScalar(co).addScaledVector(_w, si);      // out from the forearm
  _c.addScaledVector(_p, r); _f.set(-0.74, -0.16, -0.62).addScaledVector(_p, -0.34 * (1 - 0.3 * Math.max(0, -co)));
  _a.copy(_p).multiplyScalar(-0.75).add(_u.set(-0.32, -0.42, 0.10)); handQ(_f.x, _f.y, _f.z, _a.x, _a.y, _a.z, false, O.R.q);
  O.R.p.copy(_c).sub(_a.copy(ROLL_C).applyQuaternion(O.R.q));
  const g = clamp((1 - thinness(W)) / 0.42, 0, 1); for (let i = 0; i < 8; i++) (i < 5 ? ROLLF.thumb : ROLLF.index)[i < 5 ? i : i - 4] = FULL[i] + (CORE[i] - FULL[i]) * g;
  O.rf = ROLLF;
  const flat = seg(q, 0.812, 0.848);      // the core is dropped, the palm comes down on the end and rubs it fast along the arm
  if (flat > 0) {
    forearm(L, BAND.z0 + 0.5 * BAND.w + BAND.pitch * W.n * 0.86 + 0.013 * Math.sin((q - 0.848) / 0.085 * TAU) * (seg(q, 0.848, 0.86) - seg(q, 0.918, 0.933)));
    _p.copy(_u).multiplyScalar(0.94).addScaledVector(_w, -0.34).normalize(); _c.addScaledVector(_p, 0.049 + 0.055 * (1 - seg(q, 0.822, 0.850)) + 0.05 * seg(q, 0.925, 0.95));
    _f.set(-0.50, 0.02, -0.86).addScaledVector(_p, 0.10); handQ(_f.x, _f.y, _f.z, -_p.x, -_p.y, -_p.z, false, LO.q); LO.p.copy(_c).sub(_a.set(-0.0185, 0.004, -0.070).applyQuaternion(LO.q));
    O.R.p.lerp(LO.p, flat); O.R.q.slerp(LO.q, flat); for (const d in PAT) for (let i = 0; i < PAT[d].length; i++) PATF[d][i] = ROLLF[d][i] + (PAT[d][i] - ROLLF[d][i]) * flat; O.rf = PATF; O.squeeze = 0;
    O.L.p.addScaledVector(_p, -0.007 * (seg(q, 0.835, 0.855) - seg(q, 0.915, 0.935)));
  }
  const lo = at(K.low, 0, LO); O.R.p.lerp(lo.p, 1 - m); O.R.q.slerp(lo.q, 1 - m);
  return O;
}

// the body bowed over the arm: shoulders come up and forward, the left elbow lifts out to the side
const SHIFT = { r: new V3(0.03, 0.12, -0.17), l: new V3(-0.02, 0.18, -0.23) }, POLE = { r: new V3(0.55, -1, 0.15), l: new V3(-0.75, 0.10, -0.65) }, _o = { swivel: true, dt: 0, shift: new V3(), pole: new V3(), free: 0 };
let view = null;      // the space the hands move in (medSolve comes before medProps)
export function medSolve(A, root, dt, k, kind) {
  view = root;
  const s = A.left ? 'l' : 'r', b = k * (kind === 'face' || kind === 'pain' ? (A.left ? 0 : 0.5) : 1);
  _o.dt = dt; _o.free = b; _o.shift.copy(SHIFT[s]).multiplyScalar(b); _o.pole.copy(A.pole).lerp(POLE[s].clone().normalize(), b); A.solve(root, _o);
}

// ------------------------------------------------------------------ props
const BAND = { w: 0.040, pitch: 0.0112, z0: 0.066, turns: 8.2, seg: 44 };
/** How far each is turned in the fist, so that its lettering looks at the eye (rad). */
const FACE = { pen: -0.60, jar: -1.10, spray: -1.49 };
/** The open kit rests on the raised knee, below the arm that is being bandaged (view space). */
const KNEE = { x: 0.120, y: -0.226, z: -0.450, down: 0.40, tip: 0.66, turn: -0.12 };
/** Cloth of the better dressings: [tint of the weave, colour of the two lines along the edges]. */
const CLOTH = { m_band2: [[0.50, 0.52, 0.47], '#7a5aa8'], m_band3: [[1, 0.985, 0.95], '#b98a2c'] };
let P = null;
/** Gauze: threads crossing, a firm edge on both sides, darker under it. u along the band, v across. → [colour, height] */
function gauze(tint = [1, 1, 1], line = null, bump = null) {
  if (typeof document === 'undefined') return {};
  const W = 256, H = 256, cell = 8, jit = Array.from({ length: 70 }, () => Math.random()), draw = (h) => (c) => {
    c.fillStyle = h ? '#3a3a3a' : `rgb(${168 * tint[0] | 0},${159 * tint[1] | 0},${140 * tint[2] | 0})`; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += cell) for (let x = 0; x < W; x += cell) {
      const over = ((x + y) / cell) % 2, j = jit[(x * 7 + y * 13) / cell % 70 | 0] * 16 - 8, a = (h ? 150 : 196) + j, b = a - (h ? 60 : 26);
      const col = (v) => (h ? `rgb(${v | 0},${v | 0},${v | 0})` : `rgb(${v * tint[0] | 0},${v * 0.965 * tint[1] | 0},${v * 0.885 * tint[2] | 0})`);
      c.fillStyle = col(over ? b : a); c.fillRect(x, y + 1, cell, cell - 3); c.fillStyle = col(over ? a : b); c.fillRect(x + 1, over ? y : y + 1, cell - 3, over ? cell : cell - 2);
    }
    for (const [y0, y1, d] of [[0, 14, 1], [H - 14, H, -1]]) { const g = c.createLinearGradient(0, d > 0 ? y0 : y1, 0, d > 0 ? y1 + 16 : y0 - 16); g.addColorStop(0, h ? 'rgba(20,20,20,0.9)' : 'rgba(70,60,46,0.75)'); g.addColorStop(0.35, h ? 'rgba(220,220,220,0.55)' : `rgba(${214 * tint[0] | 0},${207 * tint[1] | 0},${190 * tint[2] | 0},0.45)`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, d > 0 ? 0 : y0 - 16, W, 30); }
    if (line && !h) { c.globalAlpha = 0.82; c.fillStyle = line; c.fillRect(0, 20, W, 13); c.fillRect(0, H - 33, W, 13); c.globalAlpha = 1; }
  };
  const map = canvasTexture(W, draw(false)), bumpMap = bump || canvasTexture(W, draw(true), { srgb: false }); return { map, bumpMap, bumpScale: 1.6 };
}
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
  const X = [[-0.5, -0.0012], [-0.47, 0.0010], [-0.17, 0.0007], [0.17, 0.0007], [0.47, 0.0010], [0.5, -0.0012]], n = Math.round(BAND.turns * BAND.seg), P0 = [], I = [], UV = [];
  for (let i = 0; i <= n; i++) { const s = i / BAND.seg * TAU, ph = -s, z = BAND.z0 + BAND.w / 2 + BAND.pitch * i / BAND.seg; for (const [x, h] of X) { const zz = z + x * BAND.w, r = rad(ph, zz) + 0.0014 + 0.0010 * Math.min(5, i / BAND.seg) + h; P0.push(r * Math.cos(ph), r * Math.sin(ph), zz); UV.push(s * 0.046 / BAND.w, x + 0.5); } if (i < n) for (let x = 0; x < X.length - 1; x++) { const a = i * X.length + x, b = a + X.length; I.push(a, a + 1, b, a + 1, b + 1, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); g.userData = { per: (X.length - 1) * 6, n, row: X.length, rad };
  return g;
}
function build(L) {
  const cloth = Object.assign(std('#d9d4c8', 0.97), gauze()), core = std('#a59d8b', 1), olive = std('#4b573f', 0.55), amber = std('#c47f22', 0.45), steel = std('#c3c7cb', 0.3, 0.8), white = std('#cbc8bf', 0.62), chalk = std('#d6d2c6', 0.62), brown = std('#a8561c', 0.3), dark = std('#23272a', 0.6);
  const roll = new THREE.Group(), rb = lathe([[0.003, -0.0205], [0.0175, -0.0205], [0.0182, -0.019], [0.0182, 0.019], [0.0175, 0.0205], [0.003, 0.0205]], cloth), rc = lathe([[0, -0.0212], [0.0042, -0.0212], [0.0042, 0.0212], [0, 0.0212]], core, 12); roll.add(rb, rc);
  const pen = new THREE.Group(); pen.add(lathe([[0, -0.066], [0.0085, -0.066], [0.0105, -0.060], [0.0126, -0.050], [0.0126, 0.046], [0.0118, 0.049], [0, 0.049]], olive), lathe([[0.0128, -0.030], [0.0131, -0.029], [0.0131, 0.018], [0.0128, 0.019]], white), lathe([[0, -0.078], [0.0009, -0.076], [0.0009, -0.066]], steel, 8), lathe([[0.0127, -0.050], [0.0134, -0.049], [0.0134, -0.046], [0.0127, -0.045]], dark), lathe([[0.0127, 0.036], [0.0132, 0.037], [0.0132, 0.044], [0.0127, 0.045]], dark));
  const button = lathe([[0, 0.049], [0.0094, 0.049], [0.0094, 0.0595], [0.0088, 0.0615], [0.0060, 0.0625], [0, 0.0620]], amber); pen.add(button);
  const dent = new THREE.Mesh(new THREE.CircleGeometry(0.030, 28), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, depthWrite: false, opacity: 0, alphaMap: typeof document === 'undefined' ? null : canvasTexture(64, (c, w) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, w); const r = c.createRadialGradient(w / 2, w / 2, w * 0.14, w / 2, w / 2, w / 2); r.addColorStop(0, '#fff'); r.addColorStop(0.30, '#8a8a8a'); r.addColorStop(1, '#000'); c.fillStyle = r; c.fillRect(0, 0, w, w); }, { srgb: false }) }));
  dent.rotation.x = -Math.PI / 2; dent.position.y = -0.0600; dent.renderOrder = 3; pen.add(dent); pen.userData = { button, dent, keep: [dent] };
  const jar = new THREE.Group(); jar.add(lathe([[0, -0.036], [0.0180, -0.036], [0.0198, -0.033], [0.0198, 0.046], [0.0188, 0.051], [0.0140, 0.057], [0.0140, 0.068], [0.0120, 0.068], [0.0120, 0.054]], brown), lathe([[0.0200, -0.026], [0.0201, -0.025], [0.0201, 0.040], [0.0200, 0.041]], white));
  const spray = new THREE.Group(); spray.add(lathe([[0, -0.036], [0.0165, -0.036], [0.0180, -0.033], [0.0180, 0.034], [0.0150, 0.042], [0.0135, 0.045]], white), lathe([[0.0135, 0.045], [0.0135, 0.052], [0.0070, 0.057], [0.0045, 0.080], [0, 0.082]], dark));
  const pills = new THREE.Group(); for (const [x, z] of [[0.005, -0.008], [-0.007, 0.003], [0.004, 0.012]]) { const o = new THREE.Mesh(new THREE.CapsuleGeometry(0.0041, 0.0072, 5, 12), chalk); o.position.set(0, x, z); o.rotation.x = x * 200; pills.add(o); }
  const band = new THREE.Mesh(bandGeometry(L), cloth), tail = new THREE.Mesh(new THREE.BufferGeometry(), cloth);      // tail: the stretch between arm and roll, seen from both sides
  const g = tail.geometry, n = 5, I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3));
  { const uv = []; for (let q = 0; q < 2; q++) for (let i = 0; i < n; i++) uv.push(i * 0.35, 0.02, i * 0.35, 0.98); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
  for (let i = 0; i < n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); const b = n * 2 + a; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } g.setIndex(I);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 8, 4), std('#e4dfd2', 0.55)); strip.material.side = THREE.DoubleSide;
  const kit = new THREE.Group(); kit.rotation.set(KNEE.tip, KNEE.turn, 0);
  P = { cloth: { '': cloth }, kit, roll, pen, jar, spray, pills, band, tail, strip, s: null, s0: 0, t: 0, rad: band.geometry.userData.rad, all: [kit, roll, pen, jar, spray, pills, band, tail, strip] };
  for (const o of P.all) { o.visible = false; o.traverse((m) => { m.frustumCulled = false; }); }
}
const put = (o, to, p, y = 1) => { if (o.parent !== to) to.add(o); o.visible = true; o.position.set(p.x, 0, p.z); o.scale.y = y; };

/** Show what is in the hands. Call after both arms are solved. k < 0.3 or no med = everything put away. */
export function medProps(med, R, L, k = 1) {
  HAND.dent.value.w = 0; if (!med || k < 0.3) { if (P) { for (const o of P.all) o.visible = false; P.s = null; } return; }
  if (!P) build(L);
  if (med.t < P.t - 0.05) P.s = null; P.t = med.t;
  for (const o of P.all) o.visible = false;
  const q = clock(med);
  if (med.kind === 'stim') { put(P.pen, R.hand, PEN); P.pen.position.y = PEN.up; const u = P.pen.userData, on = seg(q, 0.315, 0.345) - seg(q, 0.74, 0.79), G = dressMed(P.pen, med.id, FACE.pen), push = -0.0062 * (seg(q, 0.335, 0.352) - seg(q, 0.72, 0.78) * 0.3); u.button.position.y = push;
    if (G) { const n = med.of || 1, gone = clamp(1 - (med.left ?? n) / n, 0, 1) + seg(q, 0.36, 0.70) / n; slide(G.button, push); slide(G.needle, 0.013 * (1 - seg(q, 0.300, 0.325))); slide(G.sleeve, 0.024 * (1 - Math.min(1, gone))); }      // the needle jumps out as it is driven in; the piston follows the dose down u.dent.material.opacity = 0.62 * on; u.dent.visible = on > 0.01;
    if (on > 0.01 && P.ang != null) { const S = L.sleeve, r = P.rad(P.ang, SPOT); _m.multiplyMatrices(S.skeleton.boneInverses[S.skeleton.bones.indexOf(L.bone.forearm)], S.bindMatrix).invert(); _p.set(Math.cos(P.ang) * r, Math.sin(P.ang) * r, SPOT).applyMatrix4(_m); HAND.dent.value.set(_p.x, _p.y, _p.z, 0.0105 * on); }      // the cloth goes in with it
    return; }
  if (med.kind === 'face') { put(P.spray, R.hand, PEN); const G = dressMed(P.spray, med.id, FACE.spray); if (G) slide(G.pump, -0.0040 * clamp(O.squeeze / 1.6, 0, 1)); return; }
  if (med.kind === 'pain') {
    if (q < 0.62) { put(P.jar, R.hand, PEN); dressMed(P.jar, med.id, FACE.jar); }
    if (q > 0.27 && q < 0.77) {      // two tablets: out of the mouth of the bottle, down into the palm, gone at the lips
      const f = seg(q, 0.27, 0.33), pl = P.pills; if (pl.parent !== L.hand) L.hand.add(pl); pl.visible = true; pl.position.set(-0.024, 0.002, -0.066);
      if (f < 1) { R.hand.updateWorldMatrix(true, false); L.hand.updateWorldMatrix(true, false); _p.set(PEN.x, 0.070, PEN.z); L.hand.worldToLocal(R.hand.localToWorld(_p)); pl.position.lerp(_p, 1 - f * f); }
    }
    return;
  }
  const W = winding(med, q); if (q < 0.10) { P.s = null; }
  const fb = L.bone.forearm; for (const o of [P.band, P.tail]) if (o.parent !== fb) fb.add(o);
  const cid = CLOTH[med.id] ? med.id : ''; if (!P.cloth[cid]) P.cloth[cid] = Object.assign(P.cloth[''].clone(), gauze(...CLOTH[cid], P.cloth[''].bumpMap)); P.band.material = P.tail.material = P.cloth[cid];
  if (med.kind !== 'band' && view && dressMed(P.kit, med.id)) { const up = seg(q, 0.0, 0.13) - seg(q, 0.89, 1); if (P.kit.parent !== view) view.add(P.kit); P.kit.visible = up > 0.01; P.kit.position.set(KNEE.x, KNEE.y - KNEE.down * (1 - up) + 0.4 * _b.y, KNEE.z); }
  if (q < 0.835) {      // the roll sits between thumb and finger, getting thinner
    if (P.roll.parent !== R.hand) R.hand.add(P.roll); P.roll.visible = true; R.updateWorldMatrix(true, true);
    const a = R.bone.thumb3.localToWorld(_a.set(0, -0.009, -0.016)), b = R.bone.index3.localToWorld(_p.set(0, -0.009, -0.014)); R.hand.worldToLocal(a.add(b).multiplyScalar(0.5)); P.roll.position.copy(a);
    const thin = thinness(W), G = dressMed(P.roll, med.kind === 'band' ? med.id : 'm_band'); P.roll.scale.set(thin, 1, thin); if (G?.core) G.core.scale.set(1 / thin, 1, 1 / thin);
    fb.updateWorldMatrix(true, false); _v.set(0, 0, 1).transformDirection(fb.matrixWorld); _m.copy(R.hand.matrixWorld).invert(); _v.transformDirection(_m); P.roll.quaternion.setFromUnitVectors(UP, _v);
  }
  if (W.p <= 0) return;
  // how far round is it: the point where the band leaves the arm, tangent to it, behind the roll
  const c = fb.worldToLocal(R.hand.localToWorld(_c.copy(P.roll.position))), rr = Math.hypot(c.x, c.y), ph = Math.atan2(c.y, c.x), G = P.band.geometry.userData, zs = (s) => BAND.z0 + BAND.w / 2 + BAND.pitch * s / TAU;
  const lay = Math.acos(clamp(P.rad(ph, c.z) / Math.max(rr, 0.05), 0, 0.98)), raw = -ph - lay;
  if (P.s == null) { P.s0 = P.s = ((raw % TAU) + TAU) % TAU; }
  else if (q < 0.80) { let d = (raw - P.s) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; P.s = Math.max(P.s, P.s + d); }
  const i0 = Math.floor(P.s0 / TAU * BAND.seg), i1 = Math.min(G.n, Math.max(i0 + 1, Math.ceil(P.s / TAU * BAND.seg)));
  P.band.visible = true; P.band.geometry.setDrawRange(i0 * G.per, (i1 - i0) * G.per);
  if (q > 0.835) tape(zs);
  if (q < 0.825) {
    P.tail.visible = true; const B = P.band.geometry.attributes.position, T = P.tail.geometry.attributes.position, N = P.tail.geometry.attributes.normal, e = i1 * G.row, r2 = 0.0165 * P.roll.scale.x, sag = 0.004 * (1 - seg(q, 0.74, 0.78));
    _f.fromBufferAttribute(B, e + 2); _w.set(_f.x, _f.y, 0).normalize();      // the band is tangent to the arm where it leaves it: that radius is its outer side. It runs to the outer side of the roll, over the tip of the index finger
    _v.copy(c).addScaledVector(_w, r2 * 0.9).sub(_f); fb.worldToLocal(R.bone.index3.localToWorld(_a.set(0, 0, -0.018))).sub(_f);      // where that finger is along the band, and how far it stands out of it
    const fi = clamp(_a.dot(_v) / _v.lengthSq(), 0, 1), out = clamp(_a.addScaledVector(_v, -fi).dot(_w) + 0.0120, 0, 0.024);
    for (let i = 0; i < 5; i++) { const f = i / 4, h = out * Math.max(0, 1 - ((f - fi) / 0.6) ** 2) * Math.min(1, 4 * f) - sag * 4 * f * (1 - f); for (let x = 0; x < 2; x++) { _p.fromBufferAttribute(B, e + (x ? G.row - 2 : 1)); _a.set(c.x, c.y, c.z + (x - 0.5) * BAND.w).addScaledVector(_w, r2 * 0.9); _p.lerp(_a, f).addScaledVector(_w, h); for (const o of [0, 10]) { T.setXYZ(o + i * 2 + x, _p.x, _p.y, _p.z); N.setXYZ(o + i * 2 + x, _w.x * (o ? -1 : 1), _w.y * (o ? -1 : 1), 0); } } }
    T.needsUpdate = N.needsUpdate = true;
  }
}
const _m = new THREE.Matrix4();
/** The strip of tape that holds the end of the bandage: laid over the last edge, following the arm. */
function tape(zs) {
  const o = P.strip, a = o.geometry.attributes.position, uv = o.geometry.attributes.uv, s = P.s, z0 = zs(s); if (o.parent !== P.band.parent) P.band.parent.add(o); o.visible = true; if (o.userData.s === s) return; o.userData.s = s;
  for (let i = 0; i < a.count; i++) { const u = uv.getX(i) - 0.5, v = uv.getY(i) - 0.5, ph = -(s + 0.10) - u * 0.86, z = z0 + v * 0.019 + u * 0.004, r = P.rad(ph, z) + 0.0014 + 0.0010 * Math.min(5, s / TAU + 1) + 0.0022; a.setXYZ(i, r * Math.cos(ph), r * Math.sin(ph), z); }
  a.needsUpdate = true; o.geometry.computeVertexNormals();
}
