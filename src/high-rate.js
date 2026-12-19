// ============================================================
// GREYZONE — ハイレートマッチ (high-rate raid).
// Rolled at raid start (main.js startRaid). While it is on, every weighted loot pick —
// containers / bodies (inventory.js generateLoot) and bot gear (bots.js wpick) — weights
// each entry by its rarity tier, so rare+ items come up noticeably more often.
// ============================================================
import { rarityOf } from './rarity.js';

export const HIGH_RATE_CHANCE = 0.15;              // share of normal raids that are high-rate
const MULT = [0.55, 0.9, 1.7, 2.6, 3.2, 3.2];      // weight × per tier: 一般 / 良品 / 希少 / 極希少 / 伝説 / 至宝

let on = false;
export const highRate = () => on;
export function setHighRate(v) { on = !!v; }

// ---- 作戦難度 (raid tier): ノーマル / 機密 / 極秘 — chosen in the map select (ui/map-select.js).
// Higher tiers roll rarer loot and better-equipped enemies (bots.js wpick: fewer "no armor / no helmet"
// rolls, rarer gear). Bosses get more HP (bosses.js TIER_HP: 機密 ×1.5 / 極秘 ×2, escorts ×1.2 / ×1.4). Entry needs a minimum gear value (GEAR).
export const RAID_TIERS = {
  normal: { id: 'normal', jp: 'ノーマル', en: 'NORMAL', min: 0, mult: null, nullK: 1 },
  kimitsu: { id: 'kimitsu', jp: '機密', en: 'CLASSIFIED', min: 750000, mult: [0.55, 0.9, 1.7, 2.6, 3.2, 3.2], nullK: 0.4 },   // ≈ high-rate
  gokuhi: { id: 'gokuhi', jp: '極秘', en: 'TOP SECRET', min: 2500000, mult: [0.3, 0.8, 2.9, 6.8, 10, 10], nullK: 0.12 },     // ≈ twice that
};
export const RAID_TIER_ORDER = ['normal', 'kimitsu', 'gokuhi'];
let tier = 'normal';
export const raidTier = () => tier;
export const raidTierDef = (t = tier) => RAID_TIERS[t] || RAID_TIERS.normal;
export function setRaidTier(t) { tier = RAID_TIERS[t] ? t : 'normal'; }

/** Weight of a loot / gear entry for the current raid (high-rate and raid tier multiply; null = "nothing" entries). */
export function rateWeight(id, w) {
  const T = RAID_TIERS[tier];
  if (!id || typeof id !== 'string') return id == null ? w * T.nullK : w;
  const r = rarityOf(id);
  if (T.mult) w *= T.mult[r];
  if (on) w *= MULT[r];
  return w;
}
