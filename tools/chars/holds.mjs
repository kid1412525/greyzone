// Where people hold a weapon. Metres in the space of the weapon model (muzzle towards -z, y up). guns.mjs measures it on the model itself
// (gunshape.mjs: end and height of the stock, thickness of the handguard, magazine) and at its named points (pgrip, pump, sight_anchor,
// muzzle, mag); this table fills in what cannot be measured and corrects single models. After a change: node tools/chars/guns.mjs holds
//   grip   middle of the right palm            fore   middle of the handguard under the left palm      fr      half width and half height of it
//   butt   end of the stock on the shoulder    pad    half height of that end                          comb    top of the stock under the cheek
//   sight  height and place of the eye line    muzzle end of the barrel (flash, falling weapon)        tilt    how far the right hand is turned (rad)
/** By kind (the file name up to "_"). */
export const KIND = {
  pistol: { long: false, grip: [0, -0.021, 0.014], butt: [0, 0, 0.05], tilt: 0.28 }, revolver: { long: false, grip: [0, -0.022, 0.026], butt: [0, 0, 0.05], tilt: 0.28 },
};
/** By model (file name without .glb): wins over everything else. Example: rifle_hk416: { fore: [0, 0.045, -0.28] } */
export const MODEL = {};
