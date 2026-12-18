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

/** Weight of a loot entry for the current raid (unchanged outside high-rate raids). */
export function rateWeight(id, w) {
  if (!on || !id || typeof id !== 'string') return w;
  return w * MULT[rarityOf(id)];
}
