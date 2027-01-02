// What the 追加条件 of a running boss raid forbid (set by src/boss-raid.js, asked by player.js / player-down.js). No imports: everybody may read it.
export const BR = { noDown: false, kits: Infinity };
export const kitsLeft = () => BR.kits;
export const kitUsed = () => { if (BR.kits !== Infinity) BR.kits--; };
export const rulesReset = () => { BR.noDown = false; BR.kits = Infinity; };

// 討伐タイムの条件の版。A map whose line-up changes gets a new number: times made before stay in the save under the old key, new ones start afresh.
export const BR_RULES = { launch: 2, dam: 2, metro: 2, harbor: 2, facility: 2 };      // launch 2: 「零時」 joined 天ノ岬射場 (野分・鳶 became 2 of 3) · dam 2: 「木霊」 joined 灰沢ダム (堰守・熊蜂 became 2 of 3) · metro 2: 「幻灯」 joined 霧ヶ崎旧市街 (土竜・不知火 became 2 of 3) · harbor 2: 「大錨」 joined 灰浦港 (鱶・夜光 became 2 of 3) · facility 2: 「雪崩」 joined 北方研究施設 (鈴蘭・雷鳥 became 2 of 3)
/** Key of a map in profile.bossRaid.best / bestBy / best3 / sea.t: 'outskirts', but 'launch@2'. */
export const brKey = (map) => (BR_RULES[map] ? `${map}@${BR_RULES[map]}` : map);
/** The map behind such a key for the online ranking; null = a time made under older rules (kept in the save, not sent). */
export const brMapOf = (key) => { const map = String(key).split('@')[0]; return brKey(map) === key ? map : null; };
