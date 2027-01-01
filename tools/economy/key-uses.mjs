// 鍵・カードの1回の開錠で減る回数（ゲーム本体は src/doors.js の UNLOCK_COST）と、実際に開けられる回数。
// 残りが1以上あれば開けられ、消費後0以下で消滅するので、端数は切り上げる（2027-01-01 の決定）。
export const UNLOCK = { normal: 1, kimitsu: 2, gokuhi: 4, zetsumitsu: 6 };
export const opensOf = (uses, tier) => Math.ceil(uses / UNLOCK[tier]);
