// ============================================================
// GREYZONE — melee choreography (one set per weapon; played by melee-motion.js, which explains the tracks).
// View space, metres: camera at the origin looking along -Z, +Y up. w = [t, x, y, z,  blade direction,  edge direction]
// (edge left out: whatever is relaxed for the wrist). l = [t, x, y, z,  finger direction,  palm direction].
// Damage lands at t = 0.34 (light 1-2), 0.357 (light 3-4), 0.526 (heavy) or 0.589 (heavy of the choppers): the fastest
// part of the cut has to sit there.
// ============================================================

import { BLOWS } from './melee-blows.js';

/** a planned blow (tools/melee-blows.mjs) with the off hand and whatever else goes with it */
const B = (w, n, o) => ({ own: true, ...BLOWS[w]?.[n], ...o });

// ---- off hand
const at = (t, P) => [t, ...P];
const GUARD = [-0.150, -0.262, -0.320, 0.35, 0.80, -0.45, 0.75, -0.30, 0.40];       // open hand before the chest, just under the picture
const PULLED = [-0.200, -0.270, -0.250, 0.35, 0.75, -0.40, 0.80, -0.30, 0.30];      // drawn back as the other arm goes out
const LOW = [-0.210, -0.400, -0.280, 0.30, 0.20, -0.92, 0.85, -0.45, 0.10];         // down, out of the picture
const BLADEHAND = [-0.190, -0.345, -0.330, 0.30, 0.72, -0.62, 0.80, -0.35, -0.45];  // 手刀: flat hand out in front
const AWAY = [-0.235, -0.345, -0.235, 0.30, 0.55, -0.60, 0.85, -0.35, 0.25];         // elbow driven back as the other arm goes out
const TAU = Math.PI * 2;

/** ends of a clip return to the weapon's own guard */
const guardOf = (S, t) => at(t, S.idle.w[0].slice(1));

/** Off hand through a blow: held at P, drawn back out of the way a moment after the other one goes (P = LOW: stays out of the picture). */
const L = (P, k) => (P === LOW ? [at(0, LOW), at(1, LOW)] : [at(0, P), at(0.12, P), at((k || 0.36) + 0.05, AWAY), at((k || 0.36) + 0.22, AWAY), at(1, P)]);

/** A weapon tossed up and caught again: from the pose A to the pose Z ([x, y, z, blade, edge]) in the time ta..tb, h high, turning over n times (− = backwards, away from the eye) about its balance c (m ahead of the origin), and far away from the eye at the top. */
const tossed = (A, Z, ta, tb, h, n, c, far = 0, m = 26) => Array.from({ length: m + 1 }, (_, i) => {
  const u = i / m, P = A.map((x, j) => x + (Z[j] - x) * u), l = Math.hypot(P[3], P[4], P[5]), b = [P[3] / l, P[4] / l, P[5] / l], d = P[6] * b[0] + P[7] * b[1] + P[8] * b[2], e0 = [P[6] - d * b[0], P[7] - d * b[1], P[8] - d * b[2]], k = Math.hypot(...e0), e = e0.map((x) => x / k), a = n * TAU * u, C = Math.cos(a), S = Math.sin(a);
  const B = b.map((x, j) => x * C + e[j] * S), E = e.map((x, j) => x * C - b[j] * S); return [ta + (tb - ta) * u, P[0] + b[0] * c - B[0] * c, P[1] + b[1] * c - B[1] * c + 4 * h * u * (1 - u), P[2] + b[2] * c - B[2] * c - 4 * far * u * (1 - u), ...B, ...E];
});
/** The same clip with pauses taken out: every [a, b] (progress) is shortened to the share k of itself. */
const shorten = (clip, cuts, k = 0.5) => {
  const total = 1 - cuts.reduce((s, [a, b]) => s + (b - a) * (1 - k), 0), T = (t) => { let d = 0; for (const [a, b] of cuts) d += Math.max(0, Math.min(t, b) - a) * (1 - k); return (t - d) / total; }, o = { ...clip, dur: clip.dur * total };
  for (const key of ['w', 'l', 'lf', 'sp', 'tw', 'fold', 'rf', 'cues', 'air', 'airK']) if (clip[key]) o[key] = clip[key].map((x) => [T(x[0]), ...x.slice(1)]);
  return o;
};

export const SETS = {};

// ------------------------------------------------------------ 戦闘ナイフ
// Army combatives. Thumb on the spine, short fast lines out of a tight guard, off hand always covering:
// outside cut, return cut on the same line, straight thrust. Heavy: palm on the pommel, driven in and turned.
{
  const I = BLOWS.knife.guard, G = (t) => at(t, I);
  const PLATE = [-0.68, 0.62, -0.39, -0.58, -0.77, -0.25], UPW = [0.070, -0.140, -0.412, ...PLATE], DOWNW = [0.070, -0.156, -0.412, ...PLATE], BACK = [-0.62, 0.62, -0.48, -0.66, -0.75, -0.08];      // palm up under the knife; the other face
  SETS.knife = {
    grip: 'r_saber', gripTilt: [-0.34, -0.22], weight: 0.8, stop: 0.028, feel: { push: 0.004, freq: 98, die: 30, amp: 0.7, rock: 0.02, pull: 0.006 }, punch: 0.7, stow: [0.08, -0.54, 1.35], settle: 0.15, breathe: { rate: 1.5, amp: 0.9 }, pivot: [0, 0.004, -0.09],
    off: { pommel: { hand: [0, 0.002, 0.070, -0.30, -0.95, 0, 0, 0, -1], f: 'press' } },
    idle: { w: [G(0)], l: [at(0, GUARD)], lf: [[0, 'guard']] },
    run: { w: [[0, 0.170, -0.120, -0.385, -0.45, 0.42, -0.79]], l: [[0, -0.18, -0.315, -0.34, 0.25, 0.55, -0.80, 0.90, -0.30, 0.20]], lf: [[0, 'guard']] },
    draw: { dur: 0.62, // chest rig, handle down: up and out across the body, then the point swings round to the front
      w: [[0, -0.020, -0.166, -0.360, -0.35, 0.90, 0.20], [0.176, 0.000, -0.139, -0.355, -0.45, 0.85, -0.10], [0.384, 0.175, -0.110, -0.385, 0.35, 0.80, -0.45], [0.592, 0.165, -0.115, -0.405, -0.171, 0.866, -0.470, 0.691, -0.235, -0.684], G(1)],
      l: [[0, -0.16, -0.36, -0.28, 0.35, 0.70, -0.5, 0.75, -0.30, 0.4], [0.5, -0.17, -0.27, -0.31, 0.35, 0.80, -0.45, 0.75, -0.30, 0.40], at(1, GUARD)] },
    light: [B('knife', 'L1', { l: L(GUARD, 0.36) }), B('knife', 'L2', { l: L(GUARD, 0.36) }), B('knife', 'L3', { l: L(GUARD, 0.38) })],      // 右上 → 左下, back along the line, and the point
    alt: B('knife', 'L1b', { l: L(GUARD, 0.36) }),
    heavy: B('knife', 'H', { lf: [[0, 'guard'], [0.30, 'hold'], [0.68, 'guard']], l: [at(0, GUARD), [0.18, -0.150, -0.160, -0.390, 0.32, 0.78, -0.54, 0.26, -0.54, -0.80], [0.38, -0.128, -0.128, -0.470, 0.40, 0.66, -0.64, 0.18, -0.62, -0.76], [0.460, -0.124, -0.126, -0.480, 0.40, 0.66, -0.64, 0.18, -0.62, -0.76], [0.500, -0.168, -0.210, -0.390, 0.36, 0.68, -0.64, 0.30, -0.55, -0.78], [0.545, -0.190, -0.330, -0.300, 0.34, 0.68, -0.65, 0.40, -0.50, -0.76], at(0.62, AWAY), at(0.80, AWAY), at(1, GUARD)] }),      // the off hand measures the distance while the knife is drawn back, and is torn back to the ribs as the point goes in: the two sides of the body turn against each other
    fidget: { every: [8, 14], dur: 1.0, w: [G(0), [0.3, 0.140, -0.128, -0.395, -0.547, 0.719, -0.428, 0.705, 0.121, -0.699], [0.6, 0.145, -0.120, -0.395, -0.191, 0.883, -0.429, 0.758, -0.145, -0.636], G(1)] },
    // a dip, and it goes up out of the hand, once over in the air, and drops handle first into the fingers; then the wrist rolls it from one face to the other
    inspect: { dur: 2.45, own: true, lf: [[0, 'guard'], [0.60, 'reach']], cues: [[0.165, 'knife_swing', { volume: 0.22, pitch: 1.7 }], [0.355, 'firemode', { volume: 0.26, pitch: 0.7 }]],
      w: [G(0), [0.09, 0.084, -0.186, -0.400, -0.40, 0.70, -0.59, 0.20, -0.62, -0.76], [0.150, ...UPW], [0.20, 0.070, -0.184, -0.415, ...PLATE], [0.26, 0.070, -0.216, -0.415, ...PLATE], [0.330, ...DOWNW], [0.375, 0.070, -0.198, -0.412, ...PLATE], [0.44, 0.076, -0.150, -0.400, -0.62, 0.66, -0.42, -0.30, -0.70, -0.64], [0.54, 0.080, -0.104, -0.372, -0.791, 0.500, -0.352, 0.548, 0.324, -0.771], [0.64, 0.082, -0.100, -0.372, -0.791, 0.500, -0.352, 0.548, 0.324, -0.771], [0.74, 0.084, -0.108, -0.374, ...BACK], [0.84, 0.086, -0.104, -0.376, ...BACK], G(1)],
      l: [at(0, GUARD), at(0.10, LOW), at(0.90, LOW), at(1, GUARD)],
      air: tossed(UPW, DOWNW, 0.150, 0.330, 0.21, -1, 0.05, 0.10), airK: [[0, 0], [0.150, 0], [0.156, 1], [0.324, 1], [0.330, 0], [1, 0]], rf: [[0, null], [0.146, 'catch'], [0.316, 'hammer'], [0.40, null]] },
  };
}

// ------------------------------------------------------------ 黒鉄 (タントー)
// Reverse grip, edge out, unhurried: the fist does the travelling and the blade hangs under it. 逆袈裟 rising from the hip,
// 突き下ろし, then a backhand 引き斬り. Heavy: both hands, plunged from above the shoulder, wrenched free.
{
  const I = BLOWS.tanto.guard, G = (t) => at(t, I);
  SETS.tanto = {
    grip: 'r_reverse', weight: 0.95, stop: 0.044, feel: { push: 0.010, sink: 0.008, twist: 0.20, pull: 0.014, stay: 1.5, freq: 58, die: 22, amp: 0.7, dir: [0.2, 1, 0.2], rock: 0.015 }, punch: 1.2, stow: [0.08, -0.38, 0.35], settle: 0.32, breathe: { rate: 1.05, amp: 0.8 }, pivot: [0, 0, 0],
    off: { cap: { hand: [-0.013, -0.022, 0.072, -0.50, -0.85, 0, 0, 0, -1], f: 'cap' } },
    idle: { w: [G(0)], l: [at(0, BLADEHAND)], lf: [[0, 'press']] },
    run: { w: [[0, 0.170, -0.078, -0.385, -0.85, -0.42, -0.20]], l: [[0, -0.19, -0.315, -0.34, 0.25, 0.50, -0.83, 0.90, -0.30, 0.20]], lf: [[0, 'guard']] },
    draw: { dur: 0.78, // from the left hip, slowly, the edge up; the wrist turns it over into the reverse grip
      w: [[0, -0.110, -0.191, -0.360, -0.86, -0.48, 0.18, -0.20, 0.00, -0.98], [0.16, -0.080, -0.139, -0.355, -0.92, -0.36, 0.14, -0.23, 0.21, -0.95], [0.4, 0.130, -0.110, -0.420, -0.99, 0.02, 0.14, -0.13, 0.19, -0.97], [0.576, 0.165, -0.095, -0.400, -0.90, -0.35, 0.05], G(1)],
      l: [[0, -0.13, -0.34, -0.26, 0.9, 0.1, -0.2, 0.1, 0.4, -0.9], [0.3, -0.16, -0.30, -0.28, 0.7, 0.3, -0.5, 0.4, 0.2, -0.8], at(1, BLADEHAND)], lf: [[0, 'guard'], [0.35, 'press']] },
    light: [B('tanto', 'L1', { l: L(BLADEHAND, 0.36) }), B('tanto', 'L2', { l: L(BLADEHAND, 0.36) }), B('tanto', 'L3', { l: L(BLADEHAND, 0.38) })],
    heavy: B('tanto', 'H', { l: L(BLADEHAND, 0.50) }),      // the other hand keeps the guard, low and out of the way: what one sees is the blade and the one it is meant for
    fidget: { every: [10, 17], dur: 1.5, w: [G(0), [0.25, 0.140, -0.110, -0.390, -0.92, -0.30, 0.10, 0.10, 0.55, -0.80], [0.55, 0.140, -0.108, -0.390, -0.93, -0.28, 0.10, -0.30, -0.10, -0.95], G(1)] },
    inspect: { dur: 3.6, lf: [[0, 'press'], [0.62, 'press']], cues: [[0.66, 'knife_swing', { volume: 0.2, pitch: 1.7 }]],   // level before the eyes, two fingers down the flat, one sharp shake (血振り)
      w: [G(0), [0.14, 0.140, -0.050, -0.380, -0.99, -0.12, 0.07, -0.14, 0.78, -0.61], [0.34, 0.145, -0.048, -0.380, -0.98, -0.12, 0.05, 0.05, 0.65, -0.75], [0.56, 0.140, -0.055, -0.375, -0.97, -0.12, 0.08, -0.10, 0.20, -0.97], [0.64, 0.150, -0.030, -0.360, -0.94, -0.30, -0.13, -0.08, 0.60, -0.80], [0.7, 0.190, -0.084, -0.392, -0.50, -0.76, -0.42, -0.27, 0.42, -0.87], [0.80, 0.186, -0.080, -0.396, -0.42, -0.80, -0.42, -0.27, 0.42, -0.87], G(1)],
      l: [at(0, BLADEHAND), [0.14, 0.055, -0.125, -0.394, 0.25, 0.80, -0.50, 0.15, 0.10, 0.95], [0.20, 0.050, -0.120, -0.394, 0.25, 0.80, -0.50, 0.15, 0.10, 0.95], [0.44, -0.110, -0.130, -0.399, 0.25, 0.80, -0.50, 0.15, 0.10, 0.95], at(0.62, PULLED), at(1, BLADEHAND)] },      // behind the flat, not through it
  };
}

// ------------------------------------------------------------ 荒鷲 (ボウイ)
// Duellist's big knife: long arcs from the shoulder, each one loaded by the backswing of the last (moulinet).
{
  const I = BLOWS.bowie.guard, G = (t) => at(t, I);
  SETS.bowie = {
    grip: 'r_hammer', weight: 1.0, stop: 0.045, coil: 0.045, feel: { push: 0.013, twist: -0.09, freq: 70, die: 18, rock: 0.035, dir: [0.7, 0.5, 0.3] }, punch: 1.3, stow: [0.08, -0.38, 1.05], settle: 0.33, breathe: { rate: 1.2, amp: 1.2 }, pivot: [0, 0, -0.058],
    off: {},
    idle: { w: [G(0)], l: [at(0, LOW)], lf: [[0, 'relaxed']] },
    run: { w: [[0, 0.175, -0.150, -0.385, -0.93, 0.10, -0.34]], l: [[0, -0.20, -0.315, -0.34, 0.25, 0.45, -0.85, 0.90, -0.30, 0.20]], lf: [[0, 'guard']] },
    draw: { dur: 0.70, // cross draw from the left hip, one wide arc up and over
      w: [[0, -0.120, -0.191, -0.360, -0.81, -0.51, 0.28, -0.55, 0.50, -0.67], [0.176, -0.060, -0.139, -0.355, -0.85, -0.10, -0.30], [0.275, 0.020, -0.082, -0.415, -0.62, 0.50, -0.60], [0.368, 0.110, -0.020, -0.450, -0.15, 0.86, -0.50, -0.49, -0.50, -0.71], [0.544, 0.180, -0.070, -0.405, 0.24, 0.90, -0.36], G(1)],
      l: [at(0, LOW), [0.25, -0.16, -0.33, -0.28, 0.7, 0.3, -0.5, 0.4, 0.2, -0.8], at(1, LOW)] },
    light: [B('bowie', 'L1', { l: L(LOW) }), B('bowie', 'L2', { l: L(LOW) }), B('bowie', 'L3', { l: L(LOW) })],
    heavy: B('bowie', 'H', { l: L(LOW) }),
    fidget: { every: [6, 11], dur: 1.3, w: [G(0), [0.20, 0.200, -0.160, -0.410, 0.25, 0.85, -0.45], [0.40, 0.200, -0.170, -0.430, 0.30, 0.45, -0.84], [0.62, 0.165, -0.180, -0.440, -0.45, 0.50, -0.74], G(1)] },
    inspect: { dur: 3.2, lf: [[0, 'relaxed']], cues: [[0.10, 'knife_swing', { volume: 0.22, pitch: 1.5 }], [0.20, 'knife_swing', { volume: 0.2, pitch: 1.6 }]],   // spun on the finger like a revolver, then both flats
      w: [G(0), [0.1, 0.115, -0.130, -0.410, -0.34, 0.74, -0.58, -0.80, -0.58, -0.10], [0.38, 0.110, -0.125, -0.410, -0.36, 0.74, -0.57, -0.80, -0.58, -0.12], [0.46, 0.080, -0.090, -0.400, -0.83, 0.53, -0.19, -0.45, -0.84, -0.30], [0.57, 0.080, -0.090, -0.400, -0.77, 0.62, -0.13, -0.55, -0.80, -0.22], [0.66, 0.090, -0.090, -0.395, -0.60, 0.78, -0.15, 0.55, 0.30, -0.78], [0.86, 0.090, -0.092, -0.395, -0.58, 0.79, -0.15, 0.60, 0.40, -0.70], G(1)],
      sp: [[0, 0, 0, 0, 0, 0], [0.08, 0, 0, 0, 0, 0], [0.36, -3 * TAU, 0, 0, 0, 0], [1, -3 * TAU, 0, 0, 0, 0]], rf: [[0, null], [0.08, 'twirl'], [0.35, null]] },
  };
}

// ------------------------------------------------------------ 野分 (マチェテ)
// Long and tip-heavy: mown from the hips, the off hand joining behind the grip as the weight builds. 薙ぎ, 返し, 両手の袈裟.
{
  const I = BLOWS.machete.guard, G = (t) => at(t, I);
  SETS.machete = {
    grip: 'r_hammer', gripTilt: [-0.28, -0.18], weight: 1.15, stop: 0.050, coil: 0.05, feel: { push: 0.007, twist: 0.17, pull: 0.012, stay: 1.35, back: 8, freq: 46, die: 13, amp: 1.1, rock: 0.045, dir: [0.9, 0.4, 0.2] }, punch: 1.8, stow: [0.34, 0.20, -1.5], settle: 0.42, breathe: { rate: 1.1, amp: 1.3 }, pivot: [0, 0, 0],
    off: { join: { pose: 'l_haft', at: [0, -0.004, 0.088], r: 0.020, tilt: 0.5 } },
    idle: { w: [G(0)], l: [at(0, LOW)], lf: [[0, 'relaxed']] },
    run: { w: [[0, 0.180, -0.146, -0.385, -0.55, -0.17, -0.82]], l: [[0, -0.20, -0.315, -0.34, 0.25, 0.45, -0.85, 0.90, -0.30, 0.20]], lf: [[0, 'guard']] },
    draw: { dur: 0.80, // over the right shoulder, from the back
      w: [[0, 0.219, -0.166, -0.360, 0.34, 0.77, 0.53, 0.18, 0.50, -0.84], [0.208, 0.259, 0.020, -0.355, 0.18, 0.82, 0.55, -0.13, 0.57, -0.81], [0.384, 0.250, 0.050, -0.440, -0.05, 0.95, -0.10], [0.576, 0.180, -0.172, -0.440, -0.19, 0.69, -0.70, -0.20, -0.72, -0.66], G(1)], l: [at(0, LOW), at(0.5, GUARD), at(1, LOW)] },
    light: [B('machete', 'L1', { l: L(LOW) }), B('machete', 'L2', { l: L(LOW) }), B('machete', 'L3', {
        l: [at(0, LOW), [0.12, 0.10, -0.08, -0.36, 0.5, 0.4, -0.7, 0.4, -0.7, -0.5], [0.8, -0.10, -0.30, -0.36, 0.4, 0.5, -0.7, 0.7, -0.5, -0.4], at(1, LOW)] })],
    alt: B('machete', 'L1b', { l: L(LOW) }),
    heavy: B('machete', 'H', {      // the left hand comes in from below for the sweep and is flung off to its own side as the arms go up
      l: [at(0, LOW), [0.22, 0.05, -0.27, -0.33, 0.6, 0.3, -0.6, 0.4, -0.5, -0.7], [0.54, -0.04, -0.20, -0.42, 0.5, 0.5, -0.6, 0.6, -0.5, -0.5], [0.66, -0.20, -0.30, -0.34, 0.3, 0.4, -0.8, 0.8, -0.5, -0.1], at(0.84, LOW), at(1, LOW)] }),
    fidget: { every: [9, 15], dur: 1.4, w: [G(0), [0.30, 0.215, -0.200, -0.370, 0.35, 0.80, 0.45], [0.42, 0.215, -0.207, -0.368, 0.37, 0.79, 0.48, 0.31, 0.38, -0.87], [0.60, 0.215, -0.198, -0.370, 0.34, 0.80, 0.45], G(1)] },
    inspect: { dur: 3.6, lf: [[0, 'relaxed'], [0.16, 'press'], [0.60, 'relaxed']], cues: [[0.60, 'knife_swing', { volume: 0.25, pitch: 0.9 }], [0.70, 'firemode', { volume: 0.25, pitch: 0.6 }]],   // palm down the flat, edge to the light, then laid on the shoulder
      w: [G(0), [0.16, 0.165, -0.085, -0.400, -0.95, 0.27, -0.14, -0.24, -0.94, -0.24], [0.36, 0.165, -0.080, -0.400, -0.96, 0.26, -0.09, -0.24, -0.95, -0.16], [0.52, 0.160, -0.115, -0.400, -0.92, 0.38, -0.09, 0.26, 0.42, -0.87], [0.68, 0.158, -0.118, -0.385, 0.34, 0.88, 0.33, -0.17, 0.40, -0.90], [0.71, 0.158, -0.128, -0.383, 0.36, 0.86, 0.36, -0.20, 0.42, -0.89], [0.84, 0.158, -0.124, -0.385, 0.34, 0.88, 0.33, -0.25, 0.42, -0.87], G(1)],
      l: [at(0, LOW), [0.16, 0.030, -0.120, -0.415, 0.10, 0.62, -0.75, 0.05, 0.60, 0.70], [0.40, -0.170, -0.085, -0.415, 0.10, 0.62, -0.75, 0.05, 0.60, 0.70], at(0.62, LOW), at(1, LOW)] },
  };
}

// ------------------------------------------------------------ 戦斧 (トマホーク)
// All in the wrist: it is always turning. 斜め割り, 鉤引き (the beard hooks and drags), 鶴嘴打ち (rolled half round, the back spike first). Heavy: one full
// twirl on the way up, then split.
{
  const I = BLOWS.tomahawk.guard, G = (t) => at(t, I);
  SETS.tomahawk = {
    grip: 'r_haft', gripTilt: [-0.22, -0.12], weight: 1.2, stop: 0.058, coil: 0.06, feel: { push: 0.004, lever: 0.24, pull: 0.030, stay: 1.7, back: 7, freq: 54, die: 15, amp: 1.2, rock: 0.03, dir: [0.2, 0.9, 0.5] }, punch: 2.2, stow: [0.34, 0.12, -1.4], settle: 0.40, breathe: { rate: 1.25, amp: 1.0 }, pivot: [0, 0, 0],
    off: { join: { pose: 'l_haft', at: [0, 0, 0.032], r: 0.0165, tilt: 0.5 } },
    idle: { w: [G(0)], l: [at(0, LOW)], lf: [[0, 'relaxed']] },
    run: { w: [[0, 0.195, -0.150, -0.370, -0.20, -0.34, -0.92]], l: [[0, -0.20, -0.315, -0.34, 0.25, 0.45, -0.85, 0.90, -0.30, 0.20]], lf: [[0, 'guard']] },
    draw: { dur: 0.72, // up out of the belt loop by the haft, the head swinging over last; caught short of the guard
      w: [[0, 0.215, -0.250, -0.345, -0.42, -0.40, -0.80], [0.18, 0.205, -0.196, -0.372, -0.62, 0.10, -0.77], [0.36, 0.190, -0.142, -0.404, -0.58, 0.64, -0.50], [0.52, 0.182, -0.128, -0.410, -0.10, 0.97, -0.22], [0.74, 0.176, -0.156, -0.413, -0.26, 0.85, -0.46], G(1)], l: [at(0, LOW), at(1, LOW)] },
    light: [B('tomahawk', 'L1', { l: L(LOW) }), B('tomahawk', 'L2', { l: L(LOW) }), B('tomahawk', 'L3', { l: L(LOW) })],
    heavy: B('tomahawk', 'H', { l: [at(0, LOW), at(0.30, LOW), [0.40, 0.00, -0.26, -0.36, 0.5, 0.5, -0.6, 0.6, -0.5, -0.5], [0.74, -0.06, -0.26, -0.38, 0.5, 0.5, -0.6, 0.6, -0.5, -0.5], at(0.88, LOW), at(1, LOW)] }),      // both hands: the right runs up the haft, the left takes the end of it
    fidget: { every: [6, 10], dur: 0.9, w: [G(0), [0.5, 0.180, -0.195, -0.400, -0.20, 0.88, -0.42], G(1)], sp: [[0, 0, 0, 0, 0, 0], [0.10, 0, 0, 0, 0, 0], [0.85, 0, TAU, 0, 0, 0], [1, 0, TAU, 0, 0, 0]], rf: [[0, null], [0.08, 'reach'], [0.85, null]] },
    inspect: { dur: 3.4, lf: [[0, 'relaxed'], [0.40, 'reach'], [0.7, 'relaxed']], cues: [[0.10, 'knife_swing', { volume: 0.22, pitch: 0.9 }], [0.22, 'knife_swing', { volume: 0.22, pitch: 0.95 }], [0.40, 'firemode', { volume: 0.25, pitch: 0.55 }]],   // two twirls, then the head comes up to the eye
      w: [G(0), [0.09, 0.160, -0.140, -0.400, -0.15, 0.88, -0.45], [0.34, 0.155, -0.130, -0.400, -0.15, 0.88, -0.45], [0.50, 0.110, -0.205, -0.360, -0.42, 0.88, -0.20, -0.75, -0.42, -0.50], [0.66, 0.110, -0.205, -0.360, -0.36, 0.91, -0.22, -0.87, -0.41, -0.28], [0.80, 0.110, -0.205, -0.360, -0.36, 0.90, -0.22, 0.60, 0.05, -0.80], G(1)],
      l: [at(0, LOW), at(0.36, LOW), [0.50, -0.090, -0.100, -0.430, 0.45, 0.55, -0.70, 0.70, -0.55, 0], [0.66, -0.085, -0.095, -0.430, 0.45, 0.55, -0.70, 0.70, -0.55, 0], at(0.80, LOW), at(1, LOW)],
      sp: [[0, 0, 0, 0, 0, 0], [0.07, 0, 0, 0, 0, 0], [0.34, 2 * TAU, 0, 0, 0, 0], [1, 2 * TAU, 0, 0, 0, 0]], rf: [[0, null], [0.07, 'twirl'], [0.33, null]] },
  };
}

// ------------------------------------------------------------ HX-9 (加熱刃)
// A cutting torch, not a sword: the edge is laid on, leaned into and dragged while it melts through — slow in the cut, a jerk
// when it comes free. Heavy: driven in point first, held there while it melts, ripped out sideways; the other hand never touches
// a hot blade — it comes up between the spatter and the face.
{
  const I = BLOWS.hotblade.guard, G = (t) => at(t, I);
  SETS.hotblade = {
    grip: 'r_saber', weight: 1.05, stop: 0.032, feel: { push: 0.017, sink: 0.004, stay: 2.4, back: 14, freq: 150, die: 9, amp: 0.22, rock: 0.02 }, punch: 0.9, stow: [0.08, -0.38, 1.05], settle: 0.20, breathe: { rate: 1.3, amp: 0.8 }, pivot: [0, 0, 0],
    idle: { w: [G(0)], l: [at(0, LOW)], lf: [[0, 'relaxed']] },
    run: { w: [[0, 0.185, -0.135, -0.375, 0.06, 0.40, -0.92, -0.92, 0.37, 0.10]], l: [[0, -0.19, -0.315, -0.34, 0.25, 0.50, -0.83, 0.90, -0.30, 0.20]], lf: [[0, 'guard']] },
    draw: { dur: 0.80, glow: [[0, 0.12], [0.45, 0.12], [0.60, 1.9], [0.75, 0.8], [1, 1]], // drawn cold, lit with a flick
      w: [[0, 0.200, -0.166, -0.360, 0.10, 0.75, -0.65], [0.24, 0.130, -0.156, -0.400, -0.55, 0.75, -0.35], [0.368, 0.120, -0.150, -0.400, -0.62, 0.70, -0.34], [0.464, 0.170, -0.160, -0.410, -0.05, 0.75, -0.66], G(1)], l: [at(0, LOW), at(1, LOW)] },
    light: [B('hotblade', 'L1', { l: L(LOW) }), B('hotblade', 'L2', { l: L(LOW) }), B('hotblade', 'L3', { l: L(LOW) })],
    heavy: B('hotblade', 'H', { glow: [[0, 1], [0.4, 1.3], [0.53, 2.3], [0.70, 2.0], [0.80, 1.4], [1, 1]],
      l: L(LOW), lf: [[0, 'relaxed']] }),
    fidget: { every: [9, 15], dur: 1.6, glow: [[0, 1], [0.4, 1.7], [0.6, 1.5], [1, 1]], w: [G(0), [0.35, 0.120, -0.150, -0.390, -0.45, 0.85, -0.28, 0.30, -0.10, -0.95], [0.65, 0.120, -0.148, -0.390, -0.45, 0.85, -0.28, 0.20, -0.20, -0.95], G(1)] },
    inspect: { dur: 3.6, lf: [[0, 'relaxed'], [0.18, 'open'], [0.7, 'relaxed']], glow: [[0, 1], [0.15, 0.15], [0.24, 0.12], [0.34, 2.6], [0.60, 1.8], [0.72, 2.4], [1, 1]], cues: [[0.14, 'firemode', { volume: 0.2, pitch: 0.6 }], [0.30, 'knife_swing', { volume: 0.25, pitch: 0.6 }]],   // switched off, lit again: the off hand feels the heat and shies away
      w: [G(0), [0.14, 0.095, -0.165, -0.380, -0.10, 0.98, -0.16, -0.85, -0.10, -0.50], [0.32, 0.095, -0.160, -0.380, -0.10, 0.98, -0.16, -0.80, -0.10, -0.60], [0.46, 0.090, -0.155, -0.380, -0.12, 0.98, -0.14, 0.80, 0.05, -0.60], [0.70, 0.088, -0.152, -0.378, -0.16, 0.97, -0.16, 0.86, 0.10, -0.50], [0.82, 0.095, -0.160, -0.380, -0.10, 0.98, -0.16, -0.70, -0.10, -0.70], G(1)],
      l: [at(0, LOW), [0.20, -0.130, -0.130, -0.390, 0.35, 0.85, -0.35, 0.90, -0.35, 0], [0.32, -0.085, -0.100, -0.385, 0.35, 0.85, -0.35, 0.90, -0.35, 0], [0.37, -0.165, -0.130, -0.360, 0.25, 0.88, -0.35, 0.90, -0.30, 0.2], [0.58, -0.120, -0.110, -0.385, 0.35, 0.85, -0.35, 0.90, -0.35, 0], at(0.78, LOW), at(1, LOW)] },
  };
}

// ------------------------------------------------------------ 鬼砕き (破城槌)
// Two hands from first to last; the upper one runs down the haft into every blow. 横殴り, 返し, 叩きつけ. Heavy: heaved onto the
// shoulder, hung there, brought down through the target into the floor — it kicks back up and has to be dragged home.
{
  const I = BLOWS.sledge.guard, G = (t) => at(t, I);
  SETS.sledge = {
    grip: 'r_haft', gripTilt: [-0.20, -0.10], gripRule: { r: 0.0160, tilt: 0.60 }, gripRoll: -Math.PI / 4, weight: 1.7, stop: 0.085, coil: 0.05, feel: { fling: 0.3, push: 0.030, sink: 0.006, lever: 0.10, stay: 1.2, back: 6, freq: 27, die: 8, amp: 1.5, rock: 0.05, dir: [0.5, 1, 0.5] }, punch: 3.0, runBob: 0.5, stow: [0.36, -0.10, -1.1], settle: 0.32, breathe: { rate: 0.95, amp: 1.5, steps: 1.3 }, pivot: [0, 0, -0.18],
    off: { haft: { pose: 'l_haft', at: [0, 0, 0.040] } },
    idle: { w: [G(0)], l: [[0, -0.05, -0.29, -0.34, 0.6, 0.4, -0.6, 0.5, 0.2, -0.8]], la: [[0, 1]], on: 'haft', rs: [[0, -0.165]], ls: [[0, 0]], lf: [[0, 'reach']] },
    run: { w: [[0, 0.085, -0.165, -0.355, 0.44, 0.83, 0.34]] },
    draw: { dur: 0.95, on: 'haft', la: [[0, 1], [1, 1]], rs: [[0, -0.20], [1, -0.165]], ls: [[0, 0], [1, 0]],
      w: [[0, -0.020, -0.191, -0.360, 0.70, -0.10, -0.70], [0.24, -0.030, -0.141, -0.360, 0.75, 0.30, -0.58], [0.496, 0.010, -0.144, -0.370, 0.50, 0.82, -0.28], [0.64, -0.010, -0.144, -0.370, 0.52, 0.72, -0.44], G(1)] },
    light: [B('sledge', 'L1'), B('sledge', 'L2'), B('sledge', 'L3')], heavy: B('sledge', 'H'),
    fidget: { every: [8, 13], dur: 1.6, on: 'haft', la: [[0, 1], [1, 1]], rs: [[0, -0.165], [0.4, -0.205], [0.7, -0.150], [1, -0.165]], ls: [[0, 0], [1, 0]], w: [G(0), [0.35, 0.010, -0.235, -0.360, 0.42, 0.82, -0.38], [0.60, 0.000, -0.262, -0.366, 0.55, 0.70, -0.45], G(1)] },
    inspect: { dur: 3.8, on: 'haft', la: [[0, 1], [1, 1]], rs: [[0, -0.165], [0.2, -0.27], [0.7, -0.27], [1, -0.165]], ls: [[0, 0], [0.04, 0], [0.24, -0.205], [0.68, -0.205], [0.94, 0], [1, 0]], lf: [[0, 'reach']], cues: [[0.20, 'knife_swing', { volume: 0.12, pitch: 0.5 }], [0.52, 'knife_swing', { volume: 0.12, pitch: 0.55 }]],   // heaved up to the eye in both hands and rolled over between them: the split, then the face
      w: [G(0), [0.22, 0.120, -0.318, -0.340, 0.05, 0.92, -0.38, -0.80, 0, -0.60], [0.42, 0.120, -0.313, -0.340, 0.02, 0.93, -0.37, -0.85, 0, -0.50], [0.60, 0.120, -0.322, -0.340, 0.05, 0.93, -0.36, 0.20, 0.20, -0.95], [0.72, 0.100, -0.315, -0.340, 0.10, 0.92, -0.38, -0.40, 0.10, -0.90], G(1)],
      l: [[0, -0.05, -0.29, -0.34, 0.6, 0.4, -0.6, 0.5, 0.2, -0.8], [0.30, -0.110, -0.050, -0.450, 0.40, 0.60, -0.70, 0.92, -0.20, -0.30], [0.43, -0.050, -0.010, -0.470, 0.40, 0.60, -0.70, 0.92, -0.20, -0.30], [0.47, -0.095, -0.020, -0.465, 0.40, 0.60, -0.70, 0.92, -0.20, -0.30], [0.52, -0.050, -0.010, -0.470, 0.40, 0.60, -0.70, 0.92, -0.20, -0.30], [0.62, -0.110, -0.060, -0.440, 0.40, 0.60, -0.70, 0.92, -0.20, -0.30], [0.80, 0.02, -0.33, -0.34, 0.6, 0.4, -0.6, 0.5, 0.2, -0.8], [1, -0.05, -0.29, -0.34, 0.6, 0.4, -0.6, 0.5, 0.2, -0.8]] },
  };
}

// ------------------------------------------------------------ 鴉爪 (カランビット)
// Index finger through the ring, claw out under the little finger. Hooks: 外鉤, 裂き下ろし, 巻き上げ out of a ring spin, and
// 輪撃ち — the claw let out on the ring, whipping forward past the knuckles. Heavy: hooked deep, then torn back to the hip.
{
  const I = BLOWS.karambit.guard, G = (t) => at(t, I);
  const FIST = [-0.170, -0.350, -0.310, 0.15, 0.80, -0.58, 0.95, 0, 0.10];
  SETS.karambit = {
    grip: 'r_ring', weight: 0.75, stop: 0.026, feel: { push: 0.009, twist: -0.20, pull: -0.018, back: 10, freq: 90, die: 32, amp: 0.4 }, punch: 0.6, settle: 0.18, breathe: { rate: 1.7, amp: 0.8 }, pivot: [0, -0.004, 0.055], clear: [0.006, -0.14], stow: [0.20, -0.36, 0.25],
    off: {},
    idle: { w: [G(0)], l: [at(0, FIST)], lf: [[0, 'fist']] },
    run: { w: [[0, 0.172, -0.072, -0.385, -0.82, -0.50, -0.15]], l: [[0, -0.18, -0.315, -0.34, 0.25, 0.55, -0.80, 0.90, -0.30, 0.20]], lf: [[0, 'guard']] },
    draw: { dur: 0.66, // two turns round the finger on the way up
      w: [[0, 0.210, -0.191, -0.360, -0.20, -0.95, 0.20], [0.32, 0.165, -0.130, -0.380, -0.40, -0.88, -0.20], [0.56, 0.140, -0.105, -0.395, -0.52, -0.80, -0.28], G(1)],
      l: [[0, -0.15, -0.34, -0.30, 0.25, 0.80, -0.55, 0.85, -0.20, 0.45], at(0.7, FIST), at(1, FIST)], sp: [[0, 2 * TAU, 0, 0, 0, 0], [0.55, 0.5 * TAU, 0, 0, 0, 0], [0.80, -0.20, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]], rf: [[0, 'ring'], [0.74, null]] },
    light: [B('karambit', 'L1', { l: L(FIST, 0.36) }), B('karambit', 'L2', { l: L(FIST, 0.36) }), B('karambit', 'L3', { l: L(FIST, 0.38) }), B('karambit', 'L4', { l: L(FIST, 0.38) })],
    heavy: B('karambit', 'H', { l: L(FIST, 0.55) }),
    fidget: { every: [6, 11], dur: 0.62, w: [G(0), [0.4, 0.145, -0.103, -0.392, -0.48, -0.82, -0.28, -0.55, 0.12, -0.82], G(1)], sp: [[0, 0, 0, 0, 0, 0], [0.04, 0.12, 0, 0, 0, 0], [0.82, -TAU - 0.10, 0, 0, 0, 0], [1, -TAU, 0, 0, 0, 0]], rf: [[0, 'ring'], [0.80, null]] },
    inspect: { dur: 3.2, cues: [[0.10, 'knife_swing', { volume: 0.2, pitch: 1.9 }], [0.24, 'knife_swing', { volume: 0.2, pitch: 2.0 }], [0.70, 'knife_swing', { volume: 0.2, pitch: 1.8 }]],   // spun flat out, stopped dead, both faces, tossed off the finger and caught by the ring
      w: [G(0), [0.09, 0.070, -0.075, -0.390, -0.41, -0.87, -0.26, -0.83, 0.48, -0.30], [0.42, 0.065, -0.070, -0.390, -0.39, -0.88, -0.28, -0.83, 0.46, -0.30], [0.54, 0.055, -0.060, -0.380, -0.80, -0.55, -0.10, -0.45, 0.70, -0.40], [0.66, 0.060, -0.080, -0.385, -0.44, -0.89, -0.13, -0.87, 0.46, -0.17], [0.72, 0.060, -0.100, -0.385, -0.42, -0.90, -0.11, -0.88, 0.44, -0.19], [0.86, 0.060, -0.095, -0.385, -0.43, -0.90, -0.13, -0.87, 0.44, -0.20], G(1)],
      l: [at(0, FIST), at(0.12, LOW), at(0.88, LOW), at(1, FIST)], sp: [[0, 0, 0, 0, 0, 0], [0.07, 0, 0, 0, 0, 0], [0.40, -4 * TAU, 0, 0, 0, 0], [0.70, -4 * TAU, 0, 0, 0, 0], [0.775, -4.5 * TAU, 0, -0.03, 0.085, 0], [0.85, -5 * TAU, 0, 0, 0, 0], [1, -5 * TAU, 0, 0, 0, 0]], rf: [[0, null], [0.06, 'ring'], [0.40, null], [0.69, 'ring'], [0.86, null]] },
  };
}

// ------------------------------------------------------------ 朧月 (鉤爪)
// The same claw, danced: slow circles from the shoulder, and the ring lets the blade run on after every cut like a moon round
// its planet. 三日月, 逆三日月, 満月 (a spinning disc pushed forward), 月輪. Heavy: covered by the other hand, gone — then one great arc.
{
  const I = BLOWS.oboro.guard, G = (t) => at(t, I);
  const OPEN = [-0.190, -0.370, -0.320, 0.30, 0.75, -0.58, 0.55, -0.55, -0.62];
  const FACE = [-0.128, -0.976, -0.174, -0.759, 0.209, -0.616], MID = FACE;      // the circle of the ring flat to the eye: in the guard, before the chest
  SETS.oboro = {
    grip: 'r_ring', weight: 0.7, stop: 0.026, feel: { push: 0.015, twist: 0.08, stay: 0.7, back: 16, freq: 60, die: 34, amp: 0.25, rock: 0.01 }, punch: 0.6, settle: 0.24, breathe: { rate: 0.9, amp: 1.8 }, pivot: [0, -0.013, 0.056], clear: { out: [0.0125, -0.0130, 0.0119], axis: [0.606, -0.355, 0.712] }, stow: [0.22, -0.52, 0.25],
    off: {},
    idle: { w: [G(0)], l: [at(0, OPEN)], lf: [[0, 'reach']] },
    run: { w: [[0, 0.140, -0.095, -0.420, -0.74, -0.62, 0.05]], l: [[0, -0.20, -0.315, -0.34, 0.25, 0.50, -0.83, 0.90, -0.30, 0.20]], lf: [[0, 'guard']] },
    draw: { dur: 0.80,      // comes up beside the hip already turning on the finger, and the fist shuts on it
      w: [[0, 0.127, -0.249, -0.380, ...FACE], [0.26, 0.067, -0.133, -0.440, ...FACE], [0.54, 0.077, -0.103, -0.440, ...FACE], G(1)], l: [[0, -0.12, -0.33, -0.36, 0.5, 0.4, -0.75, 0.1, 0.9, 0.4], at(0.6, OPEN), at(1, OPEN)],
      sp: [[0, 2 * TAU, 0, 0, 0, 0], [0.62, 0.20 * TAU, 0, 0, 0, 0], [0.76, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]], rf: [[0, 'orbit'], [0.75, null]] },
    light: [B('oboro', 'L1', { l: L(OPEN, 0.36) }), B('oboro', 'L2', { l: L(OPEN, 0.36) }), B('oboro', 'L3', { l: L(OPEN, 0.38) }), B('oboro', 'L4', { l: L(OPEN, 0.38) })],
    heavy: B('oboro', 'H', {
      l: [at(0, LOW), at(1, LOW)] }),
    fidget: { every: [4, 8], dur: 1.5, w: [G(0), [0.3, 0.157, -0.091, -0.412, ...FACE], [0.7, 0.153, -0.097, -0.412, ...FACE], G(1)], sp: [[0, 0, 0, 0, 0, 0], [0.10, 0, 0, 0, 0, 0], [0.20, -0.7, 0, 0, 0, 0], [0.80, -TAU + 0.3, 0, 0, 0, 0], [0.86, -TAU, 0, 0, 0, 0], [1, -TAU, 0, 0, 0, 0]], rf: [[0, null], [0.08, 'orbit'], [0.86, null]] },
    inspect: { dur: 3.8, lf: [[0, 'reach']], cues: [[0.08, 'knife_swing', { volume: 0.2, pitch: 2.1 }], [0.36, 'knife_swing', { volume: 0.2, pitch: 1.7 }], [0.74, 'knife_swing', { volume: 0.22, pitch: 2.2 }]],   // carried across in one long orbit and back, stopped dead, the flat rolled through the light from one side to the other, and set turning again
      w: [G(0), [0.10, 0.097, -0.111, -0.450, ...MID], [0.26, 0.057, -0.103, -0.456, ...MID], [0.43, 0.073, -0.109, -0.430, ...MID], [0.52, 0.082, -0.065, -0.394, -0.574, -0.816, -0.070, -0.185, 0.212, -0.960], [0.61, 0.083, -0.060, -0.397, -0.643, -0.756, -0.126, -0.489, 0.532, -0.692], [0.69, 0.082, -0.068, -0.403, -0.715, -0.687, -0.131, -0.639, 0.718, -0.275], [0.78, 0.093, -0.109, -0.445, ...MID], [0.92, 0.137, -0.109, -0.424, ...FACE], G(1)],
      l: [at(0, OPEN), at(0.10, LOW), at(0.90, LOW), at(1, OPEN)],
      sp: [[0, 0, 0, 0, 0, 0], [0.06, 0, 0, 0, 0, 0], [0.24, -2 * TAU, 0, 0, 0, 0], [0.42, 0, 0, 0, 0, 0], [0.72, 0, 0, 0, 0, 0], [0.92, 2 * TAU, 0, 0, 0, 0], [1, 2 * TAU, 0, 0, 0, 0]], rf: [[0, null], [0.05, 'orbit'], [0.42, null], [0.715, 'orbit'], [0.915, null]] },
  };
}

// ------------------------------------------------------------ 氷柱 (刺突刃)
// Fencing. The point never leaves the target; everything is a straight line and a quick way back. 直突き, 潜り突き (under the
// guard), 飛び込み with the hand turned over. Heavy: coiled at the ear, off hand sighting along the line, screwed home.
{
  const I = BLOWS.tsurara.guard, G = (t) => at(t, I);
  SETS.tsurara = {
    grip: 'r_saber', gripTilt: [-0.26, -0.14, -0.02], gripRule: { tilt: 0.80, r: 0.0125, bend: 1.2, thumbOn: { on: 'index', k: 1 } }, weight: 0.7, stop: 0.030, feel: { push: 0.012, pull: 0.026, stay: 1.3, back: 13, freq: 84, die: 24, amp: 0.6, dir: [0.1, 0.3, 1], rock: 0.012 }, punch: 0.8, stow: [0.08, -0.38, 1.05], settle: 0.16, breathe: { rate: 1.4, amp: 0.7 }, pivot: [0, 0, -0.05],
    off: {},
    idle: { w: [G(0)], l: [at(0, LOW)], lf: [[0, 'relaxed']] },
    run: { w: [[0, 0.185, -0.135, -0.375, -0.20, 0.05, -0.98]], l: [[0, -0.19, -0.315, -0.34, 0.25, 0.50, -0.83, 0.90, -0.30, 0.20]], lf: [[0, 'guard']] },
    draw: { dur: 0.58, w: [[0, 0.170, -0.166, -0.360, -0.10, 0.90, -0.40], [0.24, 0.095, -0.110, -0.390, -0.05, 0.99, -0.12], [0.40, 0.090, -0.105, -0.390, -0.06, 0.98, -0.18], [0.55, 0.098, -0.118, -0.408, -0.10, 0.87, -0.48], [0.74, 0.106, -0.134, -0.436, -0.19, 0.64, -0.74], G(1)], l: [at(0, LOW), at(1, LOW)] },   // a fencer's salute on the way up
    light: [B('tsurara', 'L1', { l: L(LOW) }), B('tsurara', 'L2', { l: L(LOW) }), B('tsurara', 'L3', { l: L(LOW) })],
    heavy: B('tsurara', 'H', { l: L(LOW) }),
    fidget: { every: [7, 12], dur: 0.9, w: [G(0), [0.25, 0.110, -0.135, -0.440, -0.15, 0.48, -0.86], [0.50, 0.108, -0.140, -0.445, -0.10, 0.28, -0.95], [0.75, 0.100, -0.142, -0.442, -0.34, 0.28, -0.90], G(1)] },   // a small ring drawn with the point
    inspect: { dur: 3.4, lf: [[0, 'relaxed']], cues: [[0.13, 'knife_swing', { volume: 0.18, pitch: 2.2 }], [0.63, 'knife_swing', { volume: 0.25, pitch: 1.9 }]],   // upright before the eyes, rolled edge to edge, then a snap to full reach
      w: [G(0), [0.13, 0.060, -0.168, -0.360, -0.02, 1.0, -0.06, -0.70, 0, -0.70], [0.28, 0.060, -0.168, -0.360, -0.02, 0.99, -0.12, -1.00, -0.03, -0.07], [0.44, 0.060, -0.168, -0.365, -0.02, 0.99, -0.14, 0.10, 0, -1.0], [0.56, 0.080, -0.170, -0.350, -0.05, 0.98, 0.10, -0.60, 0, -0.80], [0.66, 0.066, -0.098, -0.480, -0.30, 0.50, -0.81, -0.49, -0.81, -0.32], [0.82, 0.068, -0.100, -0.470, -0.34, 0.36, -0.87, -0.77, -0.64, -0.07], G(1)],
      l: [at(0, LOW), at(1, LOW)] },
  };
}

// ------------------------------------------------------------ 揚羽 (バタフライナイフ)
// Knuckles up, the short blade lying across in front, the two tails showing behind the little finger. Drawn shut: one flick throws the blade out of the held handle, the loose one
// follows it round and comes home under the fingers, and the knife turns once in the hand before the fist closes. The off hand stays loose and low: this is a one-handed knife.
{
  const I = BLOWS.balisong.guard, G = (t) => at(t, I), PI = Math.PI;
  const PINCH = [0, -0.75, -0.0071, -0.0187, 0.0034];      // the knife between the pads of thumb and forefinger (tools/melee-blows.mjs)
  const LOOSE = [-0.175, -0.345, -0.300, 0.35, 0.62, -0.68, 0.80, -0.40, 0.30];
  const TURN = (x, y, z) => [x, y, z, -0.046, 0.899, -0.436, -0.647, -0.359, -0.672];      // between the fist and the open hand: the forearm turns the way it can, thumb over the top (the short way round would wring the wrist)
  const FACE = [0.28, 0.83, -0.48, -0.90, 0.42, 0.14], PALM = [0.80, 0.42, -0.43, -0.42, 0.90, 0.10], SHOWN = [0.42, 0.84, -0.34, -0.86, 0.50, 0.10], UP = [0.86, 0.10, -0.50, -0.46, 0.30, -0.80];      // the open hand held up before the eyes; the open hand turned up like a tray
  SETS.balisong = {
    regrip: { p: [-0.0172, 0.0083, -0.0003], q: [-0.1210, 0.1009, 0.1076, 0.9816] },      // from the fist (arm-grips.js) to the pinch: the hold PINCH was measured from
    grip: 'r_hammer', weight: 0.6, stop: 0.024, feel: { push: 0.003, pull: 0.008, twist: 0.06, stay: 0.8, back: 18, freq: 118, die: 34, amp: 0.6, rock: 0.03 }, punch: 0.5, settle: 0.16, breathe: { rate: 1.75, amp: 0.8 }, pivot: [0, 0, 0.009], stow: [0.06, -0.54, 1.2], stowFold: [[0, 0, 0], [0.10, 0, 0], [0.42, 0, PI + 0.6], [0.78, PI + 0.5, PI + 0.6], [1, PI + 0.5, PI + 0.6]],
    off: {},
    idle: { w: [G(0)], l: [at(0, LOOSE)], lf: [[0, 'relaxed']] },
    run: { w: [[0, 0.176, -0.112, -0.388, -0.62, 0.62, -0.48]], l: [[0, -0.18, -0.315, -0.34, 0.25, 0.55, -0.80, 0.90, -0.30, 0.20]], lf: [[0, 'guard']] },
    // up from the hip pocket, shut, pinched by one handle · the wrist cocks and throws: blade and loose handle fly out round the pin, the wrist snaps back and the handle comes home · the fist closes from the middle finger down
    draw: { dur: 0.58,
      w: [[0, 0.205, -0.232, -0.352, -0.10, 0.80, -0.59, -0.35, -0.55, -0.76], [0.15, 0.176, -0.160, -0.382, -0.10, 0.88, -0.46, -0.60, -0.42, -0.68], [0.28, 0.146, -0.112, -0.410, 0.06, 0.86, -0.50, -0.84, -0.22, -0.48], [0.42, 0.132, -0.100, -0.405, 0.22, 0.84, -0.49, -0.92, 0.36, 0.10], [0.70, 0.128, -0.102, -0.402, 0.16, 0.86, -0.48, -0.94, 0.28, 0.14], [0.86, 0.142, -0.124, -0.410, -0.24, 0.80, -0.54, -0.80, -0.44, -0.30], G(1)],
      l: [[0, -0.18, -0.38, -0.28, 0.35, 0.60, -0.6, 0.80, -0.40, 0.3], at(0.6, LOOSE), at(1, LOOSE)],
      sp: [[0, 0.25, 0.40, ...PINCH.slice(2)], [0.36, 0.25, 0.40, ...PINCH.slice(2)], [0.48, ...PINCH], [0.80, ...PINCH], [0.92, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]], tw: [[0, 0, 0, 0], [0.07, 0.24, 0, 0], [0.16, 0.42, 0, -0.08], [0.27, -0.42, 0, 0.20], [0.36, -0.26, 0, 0.14], [0.46, 0.36, 0, -0.24], [0.56, 0.20, 0, -0.16], [0.66, -0.20, 0, 0.10], [0.79, 0.06, 0, 0], [1, 0, 0, 0]],
      fold: [[0, PI + 0.2, PI + 0.2], [0.24, PI + 0.2, PI + 0.2], [0.33, 2.2, 3.1], [0.43, -0.6, 2.8], [0.50, -0.6, 2.2], [0.60, -0.6, 1.1], [0.72, -0.6, -0.6], [1, -0.6, -0.6]], rf: [[0, 'flip'], [0.80, 'flipIn'], [0.88, null]] },
    light: [B('balisong', 'L1', { l: L(LOOSE, 0.36) }), B('balisong', 'L2', { l: L(LOOSE, 0.36) }), B('balisong', 'L3', { l: L(LOOSE, 0.38) })], alt: B('balisong', 'L1b', { l: L(LOOSE, 0.36) }),
    heavy: B('balisong', 'H', { l: L(LOOSE, 0.50) }),
    // nothing to do: out and back twice, the second time over a turned wrist
    fidget: { every: [4.5, 8], dur: 1.55, w: [G(0), [0.09, ...TURN(0.128, -0.106, -0.388)], [0.17, 0.112, -0.106, -0.372, ...FACE], [0.36, 0.106, -0.092, -0.366, 0.36, 0.80, -0.48, -0.86, 0.50, 0.16], [0.58, 0.104, -0.100, -0.366, 0.18, 0.86, -0.48, -0.93, 0.32, 0.18], [0.80, 0.112, -0.096, -0.372, ...FACE], [0.9, ...TURN(0.130, -0.102, -0.390)], G(1)],
      sp: [[0, 0, 0, 0, 0, 0], [0.13, 0, 0, 0, 0, 0], [0.20, ...PINCH], [0.82, ...PINCH], [0.90, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]],
      tw: [[0, 0, 0, 0], [0.13, 0, 0, 0], [0.19, -0.28, 0, 0.10], [0.258, 0.42, 0, -0.22], [0.32, 0.28, 0, -0.16], [0.395, -0.26, 0, 0.14], [0.465, -0.26, 0, -0.08], [0.54, 0.40, 0, 0.32], [0.62, 0.26, 0, 0.24], [0.71, -0.26, 0, -0.10], [0.81, 0.05, 0, 0], [1, 0, 0, 0]],
      fold: [[0, 0, 0], [0.24, 0, 0], [0.31, 0, 1.0], [0.37, 0, 1.9], [0.40, 0, 1.9], [0.49, 0, -0.5], [0.53, 0, -0.5], [0.60, 0, 1.2], [0.66, 0, 2.5], [0.69, 0, 2.5], [0.80, 0, -0.5], [1, 0, -0.5]], rf: [[0, null], [0.10, 'flipGo'], [0.15, 'flip'], [0.81, 'flipIn'], [0.87, null]] },
    // pinched by one handle, out and back twice before the open palm · the wrist turns over: blade and loose handle fold home, and the shut knife is held a moment to the light · thrown open again · one last turn, and the whole knife held still. The held handle never leaves thumb and forefinger
    inspect: shorten({ dur: 4.12, own: true, lf: [[0, 'relaxed']],
      cues: [[0.125, 'knife_swing', { volume: 0.16, pitch: 2.0 }], [0.232, 'knife_swing', { volume: 0.16, pitch: 2.1 }], [0.43, 'knife_swing', { volume: 0.14, pitch: 1.8 }], [0.567, 'knife_swing', { volume: 0.18, pitch: 1.9 }]],
      w: [G(0), [0.062, ...TURN(0.112, -0.094, -0.352)], [0.12, 0.074, -0.096, -0.306, ...PALM], [0.324, 0.070, -0.090, -0.306, ...PALM], [0.384, 0.100, -0.092, -0.312, ...FACE], [0.456, 0.104, -0.098, -0.310, ...FACE], [0.512, 0.094, -0.086, -0.300, 0.34, 0.80, -0.50, -0.86, 0.50, 0.12], [0.529, 0.086, -0.082, -0.292, 0.44, 0.70, -0.56, -0.80, 0.60, 0.10], [0.557, 0.100, -0.094, -0.306, ...FACE], [0.634, 0.100, -0.088, -0.308, ...FACE], [0.699, 0.080, -0.090, -0.310, ...FACE], [0.796, 0.074, -0.094, -0.306, ...SHOWN], [0.924, 0.074, -0.092, -0.306, ...SHOWN], [0.962, ...TURN(0.112, -0.092, -0.352)], G(1)],
      l: [at(0, LOOSE), at(0.15, LOW), at(0.822, LOW), at(1, LOOSE)],
      sp: [[0, 0, 0, 0, 0, 0], [0.069, 0, 0, 0, 0, 0], [0.1, ...PINCH], [0.924, ...PINCH], [0.965, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]],
      tw: [[0, 0, 0, 0], [0.064, 0, 0, 0], [0.092, -0.28, 0, 0.12], [0.122, 0.44, 0, -0.24], [0.15, 0.32, 0, -0.20], [0.187, -0.26, 0, 0.14], [0.211, -0.26, 0, -0.08], [0.239, 0.42, 0, 0.38], [0.267, 0.30, 0, 0.36], [0.306, -0.26, 0, -0.10], [0.344, 0.06, 0, 0], [0.39, 0, 0, 0], [0.405, 0.24, 0, 0.08], [0.427, -0.40, 0, 0.14], [0.451, -0.24, 0, 0.08], [0.475, 0.34, 0, -0.16], [0.497, 0.10, 0, 0], [0.513, -0.06, 0.12, -0.16], [0.532, -0.10, 0.26, -0.30], [0.548, 0.36, 0, -0.08], [0.566, -0.42, 0, 0.20], [0.58, -0.26, 0, 0.14], [0.597, 0.36, 0, -0.22], [0.613, 0.18, 0, -0.12], [0.631, -0.18, 0, 0.08], [0.656, 0, 0, 0], [0.699, 0, 0, 0], [0.709, -0.26, 0, 0.10], [0.736, 0.42, 0, -0.26], [0.758, 0.30, 0, -0.22], [0.794, -0.24, 0, 0.12], [0.822, 0, 0, 0], [1, 0, 0, 0]],
      fold: [[0, 0, 0], [0.116, 0, 0], [0.143, 0, 1.0], [0.166, 0, 2.0], [0.175, 0, 2.0], [0.207, 0, -0.5], [0.232, 0, -0.5], [0.259, 0, 1.2], [0.283, 0, 2.6], [0.295, 0, 2.6], [0.33, 0, -0.5], [0.418, 0, -0.5], [0.441, -0.2, 1.1], [0.458, -0.2, 2.4], [0.468, 0.2, 2.8], [0.489, 2.2, 3.1], [0.505, PI + 0.2, PI + 0.2], [0.558, PI + 0.2, PI + 0.2], [0.574, 2.2, 3.1], [0.593, -0.2, 2.8], [0.606, -0.2, 2.2], [0.623, -0.2, 1.1], [0.643, 0, -0.5], [0.728, 0, -0.5], [0.751, 0, 1.1], [0.771, 0, 2.2], [0.779, 0, 2.2], [0.814, 0, -0.5], [1, 0, -0.5]],
      rf: [[0, null], [0.069, 'flipGo'], [0.086, 'flip'], [0.924, 'flipIn'], [0.944, null]] }, [[0.645, 0.700], [0.826, 0.918]]),
  };
}

