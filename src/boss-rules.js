// What the 追加条件 of a running boss raid forbid (set by src/boss-raid.js, asked by player.js / player-down.js). No imports: everybody may read it.
export const BR = { noDown: false, kits: Infinity };
export const kitsLeft = () => BR.kits;
export const kitUsed = () => { if (BR.kits !== Infinity) BR.kits--; };
export const rulesReset = () => { BR.noDown = false; BR.kits = Infinity; };
