// Where people hold a weapon. Metres in the space of the weapon model (muzzle towards -z, y up). guns.mjs takes the places from the named
// points of the model (pgrip, lhand or pump, stock, sight_anchor, muzzle, mag); this table fills in what a model does not have and corrects
// single models. After a change, or when a file in public/models/weapons changes: node tools/chars/guns.mjs IMAGE_DIR (see README).
//   grip   middle of the right palm        fore   middle of the left palm (long weapons)      butt    end of the stock on the shoulder
//   sight  height and place of the eye line muzzle end of the barrel (flash, ragdoll)          tilt    how far the right hand is turned (rad)
/** By kind (the file name up to "_"): used where the model has no such point. */
export const KIND = {
  pistol: { long: false, grip: [0, -0.028, 0.03], butt: [0, 0, 0.05], tilt: 0.28 }, revolver: { long: false, grip: [0, -0.028, 0.04], butt: [0, 0, 0.05], tilt: 0.28 },
  smg: { fore: [0, 0.05, -0.24] }, pdw: { fore: [0, 0.05, -0.19] }, rifle: { fore: [0, 0.05, -0.30] }, battle: { fore: [0, 0.05, -0.33] }, lmg: { fore: [0, 0.05, -0.33] }, shotgun: { fore: [0, 0.05, -0.33] }, autoshot: { fore: [0, 0.05, -0.32] }, dmr: { fore: [0, 0.05, -0.34] }, sniper: { fore: [0, 0.05, -0.34] },
};
/** By model (file name without .glb): wins over everything else. Example: rifle_hk416: { fore: [0, 0.045, -0.28] } */
export const MODEL = {};
