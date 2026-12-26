// The body has 100 HP. Every number of health, damage and healing that is shown goes through here.
// Inside (combat.js, items.js, bosses …) a body is still 447 points: saved medical kits, mastery and all fights stay exactly as they were tuned.
export const BODY = { head: 10, thorax: 19, stomach: 15, armL: 13, armR: 13, legL: 15, legR: 15 };   // = 100
export const HP_K = 100 / 447;
// 2026-12-26, for player-against-player: every bullet does a quarter less. The enemy's HP went down with it, and the bosses' a little further.
export const GUN_DMG = 0.75, FOE_HP = 0.75, BOSS_HP = 0.85;
/** Damage, healing: one decimal below 20, whole numbers above. */
export function hpn(x) { const v = (x || 0) * HP_K; return v >= 20 ? Math.round(v) : Math.round(v * 10) / 10; }
/** Contents of a kit: whole, 1 as long as something is left, never above a full one. */
export const hpPool = (x, full = Infinity) => (x > 0 ? Math.max(1, Math.round(Math.min(x, full) * HP_K)) : 0);
/** HP of one part { hp, max } on the scale of 100. */
export const partHp = (p, q) => Math.max(0, q.hp / q.max) * BODY[p];
