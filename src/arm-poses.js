// ============================================================
// GREYZONE — how the first-person hands hold things (see arm-rig.js).
// POSES: rules for seating a hand on an object, written in the object's space (guns / blades: -Z forward, +Y up).
//   axis  the held bar's direction toward the INDEX finger · palm  direction from the bar to the palm · r  its radius
//   tilt  how diagonally it crosses the palm (rad; 0.3 = fist, 0.9 = lying along the hand) · f  finger set
//   thumb  which way the end of the thumb lies · thumbOn  what its ball presses on: { on: finger, k: phalanx } or { at: point from the grip's middle }
//   press / share  how deep, and how much of the palm, gives under the handle · bend  weight of 'every joint is bent' · wrist  weight of a comfortable wrist (all: fitting tool only)
// FINGERS: named finger sets, absolute flexion in rad: [spread, knuckle, middle, end], thumb [spread, twist, base, knuckle, end].
// arm-grips.js holds the same poses seated on the real models (tools/grip-fit.mjs).
// ============================================================

export const FINGERS = {
  relaxed: { thumb: [0.02, 0.06, 0.02, 0.28, 0.22], index: [0.07, 0.36, 0.52, 0.28], middle: [0.01, 0.55, 0.74, 0.40], ring: [-0.05, 0.74, 0.90, 0.50], pinky: [-0.11, 0.90, 0.94, 0.52] },      // an empty hand closes deeper toward the little finger
  open: { thumb: [-0.18, 0, -0.18, 0.10, 0.08], index: [0.16, 0.10, 0.22, 0.14], middle: [0.02, 0.14, 0.26, 0.16], ring: [-0.12, 0.20, 0.30, 0.18], pinky: [-0.26, 0.24, 0.30, 0.20] },
  // round a forend or the wrist of a stock: every joint bent
  wrap: { thumb: [0.10, -0.15, 0.05, 0.28, 0.24], index: [0.06, 0.66, 0.95, 0.52], middle: [0.01, 0.78, 1.05, 0.58], ring: [-0.05, 0.90, 1.08, 0.60], pinky: [-0.11, 1.0, 1.02, 0.58] },
  // about to close round something
  reach: { thumb: [-0.10, 0, -0.10, 0.18, 0.14], index: [0.10, 0.36, 0.52, 0.26], middle: [0.02, 0.42, 0.58, 0.30], ring: [-0.08, 0.48, 0.60, 0.32], pinky: [-0.18, 0.52, 0.58, 0.32] },
  fist: { thumb: [0.25, 0.45, 0.42, 0.55, 0.50], index: [0.02, 1.38, 1.55, 0.95], middle: [0.0, 1.42, 1.58, 0.95], ring: [-0.02, 1.46, 1.55, 0.95], pinky: [-0.05, 1.50, 1.50, 0.90] },
  // a guard fist: loose, ready to parry
  guard: { thumb: [0.15, 0.30, 0.22, 0.44, 0.34], index: [0.05, 0.62, 0.84, 0.44], middle: [0.0, 0.84, 1.06, 0.56], ring: [-0.04, 1.02, 1.18, 0.64], pinky: [-0.09, 1.16, 1.18, 0.64] },
  // thumb and index pads together (bolt knob, charging handle, pin, shell)
  pinch: { thumb: [0.10, 0.30, 0.28, 0.34, 0.26], index: [0.02, 0.72, 0.82, 0.36], middle: [0.0, 0.80, 0.92, 0.42], ring: [-0.03, 0.92, 1.0, 0.5], pinky: [-0.08, 1.0, 1.0, 0.5] },
  // round the knob of a bolt
  knob: { thumb: [0.25, 0.30, 0.20, 0.55, 0.45], index: [0.03, 0.95, 1.15, 0.55], middle: [0, 1.02, 1.20, 0.60], ring: [-0.03, 1.10, 1.25, 0.60], pinky: [-0.07, 1.18, 1.20, 0.60] },
  // hooked over an edge (slide, charging handle)
  hook: { thumb: [0.05, 0.1, 0.10, 0.25, 0.20], index: [0.02, 0.55, 1.05, 0.62], middle: [0.0, 0.60, 1.12, 0.66], ring: [-0.03, 0.72, 1.12, 0.66], pinky: [-0.08, 0.82, 1.08, 0.62] },
  // right index laid along the frame, off the trigger
  indexed: { index: [0.10, 0.16, 0.22, 0.10] },
  // right thumb on the magazine release
  release: { thumb: [-0.12, 0.25, 0.05, 0.10, 0.05] },
  // flat hand: palm on a spine or a pommel
  // under a knife that has just been let go: fingers together and a little hooked, ready to shut on the handle
  catch: { thumb: [0.02, 0.10, 0.02, 0.24, 0.20], index: [0.02, 0.36, 0.58, 0.34], middle: [0.0, 0.40, 0.64, 0.38], ring: [-0.05, 0.46, 0.66, 0.40], pinky: [-0.11, 0.52, 0.64, 0.38] },
  // laid on a shoulder to hold it: the grip deepens towards the little finger
  hold: { thumb: [0.36, 0.10, 0.12, 0.34, 0.30], index: [0.03, 0.40, 0.56, 0.32], middle: [0.0, 0.52, 0.66, 0.38], ring: [-0.05, 0.64, 0.74, 0.42], pinky: [-0.10, 0.76, 0.80, 0.46] },
  cap: { thumb: [0.30, 0.10, 0.10, 0.36, 0.30], index: [0.08, 0.56, 0.66, 0.34], middle: [0.0, 0.62, 0.72, 0.38], ring: [-0.08, 0.68, 0.74, 0.40], pinky: [-0.18, 0.72, 0.70, 0.38] },      // palm on a pommel, fingers laid over the other fist
  press: { thumb: [-0.10, 0, -0.05, 0.12, 0.10], index: [0.05, 0.16, 0.20, 0.10], middle: [0.0, 0.18, 0.20, 0.10], ring: [-0.05, 0.20, 0.22, 0.12], pinky: [-0.12, 0.24, 0.24, 0.14] },
  // index finger through a karambit's ring, the rest open while the blade runs round it
  // 揚羽: the thumb presses one handle flat on the forefinger, its tail along the palm; the other three lie open beside the plane the loose handle flies in (fitted against that plane; the knife rolls over in the hand for it, melee-blows.js PINCH)
  flip: { thumb: [0.387, 0.353, 0.165, 0.423, 0.413], index: [-0.071, 0.12, 0.75, 0.40], middle: [-0.045, 0.36, 0.78, 0.48], ring: [0.0, 0.56, 0.95, 0.55], pinky: [0.07, 0.76, 1.10, 0.60] },
  // the others let go and close together, the forefinger a little behind: never one finger alone hooked over the handles
  flipOut: { thumb: [0.387, 0.353, 0.165, 0.423, 0.413], index: [-0.071, 0.02, 0.10, 0.08], middle: [-0.045, -0.22, 0.52, 0.34], ring: [0.0, -0.28, 0.62, 0.38], pinky: [0.07, -0.30, 0.72, 0.42] },      // out of the way of the handle that flies round: each finger only while it goes past (melee-motion.js: _part)
  flipGo: { thumb: [0.387, 0.353, 0.165, 0.423, 0.413], index: [-0.05, 0.25, 0.55, 0.32], middle: [-0.03, 0.62, 0.82, 0.48], ring: [0, 0.80, 0.98, 0.55], pinky: [0.04, 0.98, 1.05, 0.55] },
  flipIn: { thumb: [0.35, 0.33, 0.07, 0.61, 0.24], index: [0.02, 0.62, 0.62, 0.42], middle: [-0.02, 0.95, 0.95, 0.55], ring: [-0.05, 1.08, 1.02, 0.55], pinky: [-0.09, 1.18, 1.00, 0.45] },
  ring: { thumb: [-0.10, 0, -0.05, 0.15, 0.10], index: [0.02, 0.62, 0.95, 0.50], middle: [0.02, 0.42, 0.55, 0.30], ring: [-0.04, 0.40, 0.50, 0.28], pinky: [-0.12, 0.38, 0.46, 0.26] },
  // handle spinning on the index finger
  // 朧月: a closed fist, only the index laid out through the ring; the claw runs round outside the knuckles (goes with `clear` of the set: worked out together, nothing passes through anything)
  orbit: { thumb: [0.30, 0.30, 0.30, 0.70, 0.60], index: [0.25, 1.10, 0.60, 0.30], middle: [0.02, 1.62, 1.85, 1.15], ring: [-0.04, 1.66, 1.85, 1.15], pinky: [-0.10, 1.68, 1.80, 1.10] },
  twirl: { thumb: [-0.05, 0.1, 0.0, 0.25, 0.20], index: [0.02, 0.70, 1.05, 0.60], middle: [0.02, 0.62, 0.70, 0.36], ring: [-0.04, 0.60, 0.62, 0.32], pinky: [-0.12, 0.56, 0.56, 0.30] },
  // round a grenade
  ball: { thumb: [-0.02, 0.35, 0.05, 0.35, 0.30], index: [0.10, 0.62, 0.72, 0.40], middle: [0.01, 0.68, 0.78, 0.44], ring: [-0.08, 0.78, 0.82, 0.46], pinky: [-0.18, 0.86, 0.80, 0.44] },
  // power grip: fingers lean together, thumb across them
  hammer: { thumb: [0.55, -0.45, 0.15, 0.50, 0.40], index: [-0.06, 1.15, 1.35, 0.85], middle: [-0.01, 1.20, 1.42, 0.90], ring: [0.04, 1.28, 1.42, 0.90], pinky: [0.09, 1.36, 1.38, 0.85] },
};

const R = Math.PI / 180;
export const POSES = {
  // ---- guns, right hand: pistol grips lean back (top forward), the web of the hand high on the back strap
  r_rifle: { axis: [0, Math.cos(20 * R), -Math.sin(20 * R)], palm: [1, 0, -0.20], r: 0.016, tilt: 0.54, deep: 0.006, thumbOn: { at: [-0.0155, 0.024, -0.030] }, f: 'hammer' },
  r_pistol: { axis: [0, Math.cos(22 * R), -Math.sin(22 * R)], palm: [1, 0, 0.42], r: 0.015, tilt: 0.50, deep: 0.012, thumbOn: { at: [-0.0150, 0.047, -0.050], w: 0.10 }, f: 'hammer' },
  r_stock: { axis: [0, 0.35, -1], palm: [0.98, 0.15, 0], r: 0.017, tilt: 0.80, wrist: 0.7, thumbOn: { at: [-0.017, 0.008, -0.022], w: 0.06 }, bend: 1, f: 'wrap' },   // wrist of a sporting stock
  r_bolt: { axis: [0.2, 0.1, 1], palm: [0.4, 1, 0.1], r: 0.010, tilt: 0.7, deep: -0.045, f: 'pinch' },
  // ---- guns, left hand
  // the gun rests in the palm: hand right under it and a little to the far side, fingers up the right flank, thumb forward along the left one. The forend runs
  // from the web of the thumb to the heel of the hand, so the wrist lies below and behind it and the elbow hangs under the gun
  l_handguard: { axis: [0, 0, -1], palm: [-0.26, -0.97, 0], r: 0.026, tilt: 0.85, thumb: [0.10, 0.62, -0.80], bend: 1, f: 'wrap' },
  l_pump: { axis: [0, 0, -1], palm: [-0.26, -0.97, 0], r: 0.025, tilt: 0.82, thumb: [0.10, 0.62, -0.80], bend: 1, f: 'wrap' },
  l_foregrip: { axis: [0, 1, 0], palm: [-0.92, 0, 0.42], r: 0.016, tilt: 0.52, f: 'hammer' },
  l_pistol_support: { axis: [0, Math.cos(16 * R), -Math.sin(16 * R)], palm: [-1, 0, 0.20], r: 0.024, tilt: 0.62, thumbOn: { at: [-0.0155, 0.046, -0.072], w: 0.10 }, f: 'hammer' },
  l_mag: { axis: [0, 1, -0.05], palm: [-0.88, -0.10, 0.35], r: 0.016, tilt: 0.42, thumb: [0.10, 0.75, -0.45], bend: 0.8, f: 'wrap' },      // round it like a tin: thumb up along the near side, fingers over the front to the far side
  // a drum seen end-on (52-59 mm radius, 73-91 mm deep): its lower near rim in the palm, fingers round the front face, thumb hooked on the rear one
  l_drum: { axis: [-0.80, 0.60, 0], palm: [-0.60, -0.80, 0], r: 0.030, tilt: 0.16, thumbOn: { at: [0.010, 0.020, 0.045] }, bend: 1, f: 'reach' },
  l_mag_top: { axis: [0, 0, 1], palm: [-0.35, 1, 0], r: 0.016, tilt: -0.10, f: 'wrap' },
  l_cylinder: { axis: [0, 0, -1], palm: [-0.75, -0.65, 0], r: 0.018, tilt: 0.7, f: 'reach' },
  l_charge: { axis: [0, 0, 1], palm: [-1, -0.10, 0], r: 0.012, tilt: -0.40, deep: -0.040, f: 'hook' },
  l_rack: { axis: [0, 0, 1], palm: [-0.45, 1, 0], r: 0.016, tilt: -0.40, deep: -0.024, f: 'hook' },
  l_shell: { axis: [0, 0, -1], palm: [-0.30, -1, 0], r: 0.012, tilt: 1.05, deep: -0.050, f: 'pinch' },
  // ---- blades: -Z tip, -Y edge. Forward grips have the index next to the guard, reverse grips the little finger. The handle runs
  // from the root of the index finger to the heel of the hand (tilt ~0.7-1.0): only so can the point be laid in line with the forearm
  r_hammer: { axis: [0, 0, -1], palm: [1, 0.10, 0], r: 0.0145, tilt: 0.72, thumbOn: { on: 'middle', k: 1 }, f: 'hammer' },
  r_saber: { axis: [0, 0, -1], palm: [1, 0.05, 0], r: 0.0145, tilt: 0.84, thumbOn: { on: 'index', k: 2 }, f: 'hammer' },
  r_reverse: { axis: [0, 0, 1], palm: [-1, 0.05, 0], r: 0.0145, tilt: 0.34, thumbOn: { on: 'index', k: 1 }, f: 'hammer' },
  r_haft: { axis: [0, 0, -1], palm: [1, 0.05, 0], r: 0.0150, tilt: 0.74, thumbOn: { on: 'middle', k: 1 }, f: 'hammer' },
  l_haft: { axis: [0, 0, -1], palm: [-1, 0.05, 0], r: 0.0160, tilt: 0.46, thumbOn: { on: 'index', k: 1 }, f: 'hammer' },
  r_ring: { axis: [0, 0, 1], palm: [-1, 0, 0], r: 0.0140, tilt: 0.30, thumbOn: { on: 'middle', k: 1 }, f: 'hammer' },
  // ---- throwables: a grenade in the palm (its axis up), a throwing knife between thumb and finger (blade back, along +Z)
  r_throw: { axis: [0, 1, 0], palm: [1, 0, 0.2], r: 0.036, tilt: 0.45, f: 'ball' },
  r_pinch: { axis: [0, 0, 1], palm: [1, 0, 0], r: 0.004, lift: 0.030, tilt: 1.2, deep: -0.050, f: 'pinch' },
};
