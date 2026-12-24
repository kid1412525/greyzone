// Runtime skeleton shared by the build tools and the game (src/chars/rig.js B / PARENT: same order).
export const SC = 0.975;   // Rocketbox people are 1.81 m tall, the game's 1.77 m
export const NAMES = ['pelvis', 'spine', 'spine1', 'spine2', 'neck', 'head', 'lClav', 'lUp', 'lFore', 'lHand', 'rClav', 'rUp', 'rFore', 'rHand', 'lThigh', 'lCalf', 'lFoot', 'lToe', 'rThigh', 'rCalf', 'rFoot', 'rToe',
  'lForeTw', 'rForeTw', 'lUpSw', 'rUpSw', 'gun', 'mag', 'skFL', 'skFR', 'skBL', 'skBR', 'cape1', 'cape2', 'coatL', 'coatR', 'bag', ...['l', 'r'].flatMap((s) => ['T', '1', '2', '3', '4'].flatMap((f) => [0, 1, 2].map((j) => s + 'F' + f + j)))];   // fingers: thumb, index … little finger, three joints each
export const ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));
/** Rocketbox bone -> runtime bone (faces ride on the head). */
export function boneId(n) {
  n = n.replace('Bip01_', '').replace('Bip01', 'Pelvis');
  const M = { Pelvis: 0, Spine: 1, Spine1: 2, Spine2: 3, Neck: 4, Head: 5, L_Clavicle: 6, L_UpperArm: 7, L_Forearm: 8, L_Hand: 9, R_Clavicle: 10, R_UpperArm: 11, R_Forearm: 12, R_Hand: 13, L_Thigh: 14, L_Calf: 15, L_Foot: 16, L_Toe0: 17, R_Thigh: 18, R_Calf: 19, R_Foot: 20, R_Toe0: 21 };
  if (n in M) return M[n]; const f = /^([LR])_Finger(\d)(\d?)$/.exec(n); if (f) return ID[`${f[1].toLowerCase()}F${f[2] === '0' ? 'T' : f[2]}${f[3] || 0}`]; return 5;
}
