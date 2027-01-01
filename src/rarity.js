// ============================================================
// GREYZONE — item rarity (レアリティ).
// Rarity is derived from item data (price + per-type rules) so items added
// later get a tier automatically. An explicit `rarity` field on an item def
// (0–4 or one of the tier keys below) overrides the derived value.
// Used by: loot search (reveal time scales by tier), item tiles (accent),
// tooltips (tier label), reveal sfx.
// ============================================================
import { ITEMS, applyEconTune } from './items.js';
import { ECON_TABLE } from './econ-table.js';

export const RARITY = [
  { key: 'common',    name: '一般',   en: 'COMMON',    color: '#9a9d92', search: 0.7 },
  { key: 'uncommon',  name: '良品',   en: 'UNCOMMON',  color: '#79b35e', search: 1.0 },
  { key: 'rare',      name: '希少',   en: 'RARE',      color: '#4f93d8', search: 1.6 },
  { key: 'epic',      name: '極希少', en: 'EPIC',      color: '#a873e0', search: 2.4 },
  { key: 'legendary', name: '伝説',   en: 'LEGENDARY', color: '#e8c03a', search: 3.4 },   // gold: ₵50,000+
  { key: 'mythic',    name: '至宝',   en: 'MYTHIC',    color: '#e8323c', search: 4.4 },   // rarity: 5, or price ≥ MYTHIC_PRICE
];

// Anything worth this much (per unit) is 至宝 / mythic.
export const MYTHIC_PRICE = 1000000;
// Price (₵, per unit) upper bounds for tiers 0..3; ₵50,000+ → legendary (gold).
// 灰 < 1万 · 緑 1〜2万 · 青 2〜3.5万 · 紫 3.5〜5万 · 金 5万〜 · 赤 100万〜
export const PRICE_TIERS = [10000, 20000, 35000, 50000];
// Ammo is priced per round: thresholds per round, capped at epic.
export const AMMO_TIERS = [150, 400, 1000];
// Keys / keycards are all expensive, so they get their own bands (≥ ₵1M is 至宝 as usual):
// 緑 〜10万 · 青 10〜20万 · 紫 20〜60万 · 金 60万〜 · 赤 100万〜
export const KEY_TIERS = [100000, 200000, 600000];

const MAX_SEARCH_S = 7.5;   // cap on one item's reveal time (before container / skill multipliers)
const SEARCH_SPEED = 3;   // every search (containers / bodies / safes / drops): 1.5× faster, then half of that again (player requests)

const resolve = (x) => (typeof x === 'string' ? ITEMS[x] : x && !x.type && x.id ? ITEMS[x.id] : x);
const tierBy = (v, bounds) => { let i = 0; while (i < bounds.length && v >= bounds[i]) i++; return i; };

// ---- gear keeps its ORIGINAL colours (player request): weapons / armor / helmets / backpacks / rigs use the
// rule from before the price-based tiers — an explicit `rarity` wins, else the old price bands below —
// on the pre-物価調整 price (price0). Their prices stay raised.
const LEGACY_TYPES = new Set(['weapon', 'armor', 'helmet', 'backpack', 'rig']);
const LEGACY_PRICE_TIERS = [12000, 30000, 70000, 150000];
function legacyTier(d) {
  const price = +(d.price0 != null ? d.price0 : d.price) || 0;
  if (price >= MYTHIC_PRICE) return 5;
  if (d.rarity != null) {
    const i = typeof d.rarity === 'number' ? d.rarity : RARITY.findIndex((r) => r.key === d.rarity || r.name === d.rarity);
    if (i >= 0) return Math.max(0, Math.min(RARITY.length - 1, i | 0));
  }
  if (d.bossOnly) return 4;
  let t = tierBy(price, LEGACY_PRICE_TIERS);
  if (d.armorClass >= 5) t = Math.max(t, 3);
  else if (d.armorClass >= 4) t = Math.max(t, 2);
  if (d.noTrade) t = Math.max(t, 2);
  return t;
}

/** Rarity tier index 0..5 for an item def, instance or id. */
export function rarityOf(x) {
  const d = resolve(x);
  if (!d) return 0;
  if (LEGACY_TYPES.has(d.type)) return legacyTier(d);
  if (d.medRank != null) return d.medRank;   // medicines: colour by grade, not by price (items.js)
  // 物価調整 raised gear prices only: the colour still comes from the pre-raise price (items.js price0)
  const price = +(d.price0 != null ? d.price0 : d.price) || 0;
  if (d.type !== 'cash' && price >= MYTHIC_PRICE) return 5;   // ₵1M+ is always 至宝 (red), whatever its listed tier
  if (d.type === 'cash' || d.type === 'meleehit') return 0;
  if (d.bossOnly) return 4;                                // boss trophies / boss gear
  const listed = d.rarity == null ? -1 : typeof d.rarity === 'number' ? d.rarity | 0 : RARITY.findIndex((r) => r.key === d.rarity || r.name === d.rarity);
  if (d.type === 'key') return 1 + tierBy(price, KEY_TIERS);   // price alone decides a key's colour
  if (d.type === 'ammo') return listed >= 0 ? Math.min(listed, RARITY.length - 1) : tierBy(price, AMMO_TIERS);   // ammo keeps its own (per-round) tiers
  let t = tierBy(price, PRICE_TIERS);                      // the price decides; the rules below and an explicit `rarity` can only raise it
  if (listed >= 0) t = Math.max(t, Math.min(RARITY.length - 1, listed));
  if (d.armorClass >= 5) t = Math.max(t, 3);               // high-tier protection
  else if (d.armorClass >= 4) t = Math.max(t, 2);
  if (d.noTrade && d.type !== 'melee') t = Math.max(t, 2); // not sold by traders
  return t;
}

/**
 * 画面に出す色の番号。抽選・探索時間などは rarityOf（値段を凍結した古い決まり）を使い、
 * 表示だけ値段の表の色を優先する品がある（今は SSD の紫だけ）。
 */
export function shownRarity(x) {
  const id = typeof x === 'string' ? x : x?.id, d = resolve(x);
  const key = id && ECON_TABLE[id] ? id : SHOWN_BY_NAME[d?.name];
  return key != null ? SHOWN[key] ?? rarityOf(x) : rarityOf(x);
}
const SHOWN = { l_ssd: ECON_TABLE.l_ssd?.[3] };
const SHOWN_BY_NAME = { ソリッドステートドライブ: 'l_ssd' };

applyEconTune(rarityOf);   // 経済調整 price pass (after rarity is defined, before anything reads prices)

export const rarityInfo = (x) => RARITY[shownRarity(x)];

/**
 * Reveal time (s) of one hidden item while searching.
 * base = size term (as before) × rarity multiplier, capped, then × container × skill multipliers.
 */
export function searchDuration(it, size, containerMult = 1, skill = 1) {
  const base = 0.4 + 0.25 * size.w * size.h;
  return Math.min(MAX_SEARCH_S, base * RARITY[rarityOf(it)].search) * containerMult * skill / SEARCH_SPEED;
}

/** Spinner period (s) for the searching cell: slower for rarer finds. */
export const raritySpinPeriod = (x) => [0.45, 0.5, 0.65, 0.8, 1.0, 1.2][rarityOf(x)];

/** Accent overlay for an item tile (empty for common). */
export function rarityAccentHTML(x) {
  const t = shownRarity(x);
  return t || isAmmo(x) ? `<i class="gz-rar gz-rar-${t}${isAmmo(x) ? ' gz-rar-ammo' : ''}" style="--rar:${tierColor(x)}"></i>` : '';
}

/** Tier label for tooltips. */
export function rarityTagHTML(x) {
  const t = shownRarity(x), r = RARITY[t];
  return `<b class="gz-rar-tag gz-rar-${t}" style="--rar:${tierColor(x)}">${isAmmo(x) ? `Lv${t + 1} ` : ''}${r.name}<em>${r.en}</em></b>`;
}

/** Sound cue when an item is revealed: every tier has its own, the higher the finer (audio.js reveal0 … reveal5); returns [name, opts]. */
export function rarityRevealSfx(x) {
  return ['reveal' + Math.max(0, Math.min(5, shownRarity(x))), {}];
}

/** Tile tint for an item = its rarity colour (requested: item colour follows rarity). */
export const AMMO_WHITE = '#ecebe3';
const isAmmo = (x) => resolve(x)?.type === 'ammo';
/** Tier colour; ammo uses white for Lv1 (white → green → blue → purple → orange). */
export const tierColor = (x) => { const t = shownRarity(x); return t === 0 && isAmmo(x) ? AMMO_WHITE : RARITY[t].color; };
/** Ammo level label: Lv1 … Lv5. */
export const ammoLv = (x) => rarityOf(x) + 1;
export const rarityColor = (x) => tierColor(x);

// ------------------------------------------------------------ size rule (requested by the player)
// Top-rarity (legendary) loot is bulky: it always occupies 2×3 or 3×3. Every other loot item
// must stay smaller than those footprints. Gear (weapons, bags, rigs, armor, helmets, melee),
// ammo and cash are exempt. Applied once at module load so items added later follow it too.
const SIZE_EXEMPT = new Set(['weapon', 'backpack', 'rig', 'armor', 'helmet', 'melee', 'ammo', 'cash']);
const isBig = (d) => (d.w >= 2 && d.h >= 3) || (d.w >= 3 && d.h >= 2);
export function applyRaritySizes() {
  for (const d of Object.values(ITEMS)) {
    if (!d || SIZE_EXEMPT.has(d.type) || d.keepSize) continue;
    const t = rarityOf(d);
    if (d.bulky) continue;   // paintings etc. keep their own big footprint
    if (false) {   // (old rule "every legendary is 2×3 / 3×3" removed: player wants e.g. the GPU back at 2 cells)
      if ((d.w === 3 && d.h === 3) || (d.w === 2 && d.h === 3) || (d.w === 3 && d.h === 2)) continue;
      const area = d.w * d.h;
      if (area >= 2) { d.w = 3; d.h = 3; } else { d.w = 2; d.h = 3; }
    } else if (isBig(d)) {
      // keep long thin shapes (1×N / N×1); squash anything 2×3-or-larger to 2×2
      d.w = Math.min(d.w, 2); d.h = Math.min(d.h, 2);
    }
  }
}
applyRaritySizes();
