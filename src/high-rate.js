// ============================================================
// GREYZONE — ハイレートマッチ (high-rate raid).
// Rolled at raid start (main.js startRaid). While it is on, every weighted loot pick —
// containers / bodies (inventory.js generateLoot) and bot gear (bots.js wpick) — weights
// each entry by its rarity tier, so rare+ items come up noticeably more often.
// ============================================================
import { rarityOf } from './rarity.js';
import { ITEMS } from './items.js';

export const HIGH_RATE_CHANCE = 0.15;              // share of normal raids that are high-rate
const MULT = [0.55, 0.9, 1.7, 2.6, 3.2, 3.2];      // weight × per tier: 一般 / 良品 / 希少 / 極希少 / 伝説 / 至宝

export const HIGH_RATE_BOSS = 0.25;                // … and of boss raids: there the reward case is richer too (boss-raid.js fillCache)

let on = false;
export const highRate = () => on;
export function setHighRate(v) { on = !!v; }

// ---- 作戦難度 (raid tier): ノーマル / 機密 / 極秘 — chosen in the map select (ui/map-select.js).
// Higher tiers roll rarer loot and better-equipped enemies (bots.js wpick: fewer "no armor / no helmet"
// rolls, rarer gear). Bosses get more HP (bosses.js TIER_HP: 機密 ×1.25 / 極秘 ×1.5, escorts ×1.2 / ×1.4). Entry needs a minimum gear value (GEAR).
export const RAID_TIERS = {
  normal: { id: 'normal', jp: 'ノーマル', en: 'NORMAL', min: 0, mult: null, nullK: 1 },
  kimitsu: { id: 'kimitsu', jp: '機密', en: 'CLASSIFIED', min: 300000, mult: [0.55, 0.9, 1.7, 2.6, 3.2, 3.2], nullK: 0.4 },   // ≈ high-rate
  gokuhi: { id: 'gokuhi', jp: '極秘', en: 'TOP SECRET', min: 750000, mult: [0.3, 0.8, 2.9, 6.8, 10, 10], nullK: 0.12 },     // ≈ twice that
  zetsumitsu: { id: 'zetsumitsu', jp: '絶密', en: 'BLACK OPS', min: 1500000, mult: [0.12, 0.5, 2.8, 9, 19, 19], nullK: 0.08 },   // every enemy in class 5–6 with gold rounds (asked for 2026-12-27)
};
export const RAID_TIER_ORDER = ['normal', 'kimitsu', 'gokuhi', 'zetsumitsu'];
export const BOSS_RAID_TIERS = RAID_TIER_ORDER;
let tier = 'normal';
export const raidTier = () => tier;
export const raidTierDef = (t = tier) => RAID_TIERS[t] || RAID_TIERS.normal;
export function setRaidTier(t) { tier = RAID_TIERS[t] ? t : 'normal'; }

// ---- マップ別カードキー: a key / keycard (item def `map: '<mapId>'`) drops at its full rate on its own map and at
// OFF_MAP_KEY of that rate on every other map (1 = no difference). Set at raid start (main.js startRaid), cleared at raid end.
export const OFF_MAP_KEY = 1;      // every key turns up on every map alike (asked for 2026-12-26; was a third)
const CARD_K = 1.8;      // keycards: more often than the tables say (asked for 2026-12-26: they ran out before the next one was found)
let curMap = null;
export const raidMap = () => curMap;
export function setRaidMap(id) { curMap = id || null; }
/** Blades that must not turn up as loot: the ones already unlocked, and one that has been laid out in this raid. */
let meleeSeen = new Set();
export const setMeleeSeen = (ids) => { meleeSeen = new Set(ids || []); };
export const sawMelee = (id) => meleeSeen.add(id);
export const meleeClaimed = (id) => meleeSeen.has(id);
/** 下読み（偵察情報）: fn の中で出た隠し刃は「出た」と記録しない。記録するのは箱を開けた時（src/loot.js prepare）。 */
export function keepMeleeSeen(fn) {
  const keep = meleeSeen; meleeSeen = new Set(keep);
  try { return fn(); } finally { meleeSeen = keep; }
}
/** Drop-weight factor of an item on the current raid map (1 unless it is another map's key). */
// どのマップの鍵がどれだけ出るか: the first map's keys lie in the common tables with far more weight than the others' (43 of 100 keys found
// were its own, with 7 of the 27). Weight by home map so each key is about as likely as any other; how many keys turn up stays the same.
export const HOME_K = { outskirts: 0.6, facility: 1.1, metro: 1.12, harbor: 1.17, dam: 1.9, space: 1.3, launch: 1.3 };
export function mapKeyFactor(id) {
  if (!curMap) return 1;
  const d = ITEMS[id];
  return d && d.type === 'key' && d.map && d.map !== curMap ? OFF_MAP_KEY : 1;
}

// ---- マップの難しさとレア度 (asked for 2026-12-27: the harder the map, the rarer the finds, only a little). Containers only (inventory.js):
// what enemies wear is left as it was. Steps follow the danger stars and the level of the map (maps/index.js).
export const MAP_STEP = { outskirts: 0, facility: 1, metro: 2, harbor: 3, dam: 3, space: 4, launch: 4 };
const STEP_K = [0, 0, 0.03, 0.05, 0.07, 0.08];     // per step, by rarity tier: 一般 / 良品 / 希少 / 極希少 / 伝説 / 至宝
export const mapRare = (id) => (id && typeof id === 'string' && ITEMS[id] && ITEMS[id].type !== 'melee' ? 1 + (MAP_STEP[curMap] || 0) * STEP_K[rarityOf(id)] : 1);

/** Weight of a loot / gear entry for the current raid (high-rate and raid tier multiply; null = "nothing" entries). */
export function rateWeight(id, w) {
  const T = RAID_TIERS[tier];
  if (!id || typeof id !== 'string') return id == null ? w * T.nullK : w;
  if (ITEMS[id]?.type === 'melee') return meleeSeen.has(id) ? 0 : w;   // a blade in a drawer (揚羽) is an unlock: rare in every tier, never a second time
  w *= mapKeyFactor(id);
  if (ITEMS[id]?.type === 'key') w *= HOME_K[ITEMS[id].map || 'outskirts'] ?? 1;
  if (ITEMS[id]?.card) w *= CARD_K;
  const r = rarityOf(id);
  if (T.mult) w *= T.mult[r];
  if (on) w *= MULT[r];
  return w;
}
