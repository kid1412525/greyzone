// Armor / helmet / armored-rig repair (hideout, right-click → 修理).
// Each repair costs money in proportion to the missing durability and permanently lowers the item's
// maximum durability a little (it.cap), so a heavily used vest is eventually worth replacing.
import { refPrice } from './economy.js';
import { spend } from './econ-funds.js';
import { ITEMS } from './items.js';
import { baseLevel } from './base.js';   // 修理台 (repair bench) level

const def = (it) => ITEMS[it?.id] || {};
const CAP_LOSS = 0.1;      // share of the repaired points lost from the cap
const MIN_CAP = 0.3;       // never below 30% of the original maximum

export const repairable = (it) => { const d = def(it); return !!d.maxDur && (d.type === 'armor' || d.type === 'helmet' || d.type === 'rig') && it.dur !== undefined; };
/** Current maximum durability of an item (lowered by repairs). */
export const capOf = (it) => Math.min(def(it).maxDur || 0, it?.cap ?? def(it).maxDur ?? 0);

/** What a repair would do: { cost, to, loss } or null when nothing to repair. */
const BENCH = [null, { cost: 0.45, loss: 0.10 }, { cost: 0.40, loss: 0.06 }, { cost: 0.36, loss: 0.03 }, { cost: 0.33, loss: 0.015 }, { cost: 0.30, loss: 0 }];   // cost: 新品額×消耗率に掛ける割合   // 修理台 Lv1..5
/** 修理台 level of a profile (0 = not built: no lobby repair). */
export const benchLv = (profile) => (profile ? baseLevel(profile, 'repair') : 1);
export function repairQuote(it, lv = 1) {
  if (!repairable(it) || !BENCH[lv]) return null;
  const d = def(it), cap = capOf(it), missing = cap - it.dur;
  if (missing < 0.5) return null;
  const loss = Math.min(Math.ceil(missing * BENCH[lv].loss), Math.max(0, cap - Math.ceil(d.maxDur * MIN_CAP)));
  const to = cap - loss;
  const cost = Math.max(100, Math.ceil((refPrice(it.id) || 10000) / d.maxDur * missing * BENCH[lv].cost / 10) * 10);
  return { cost, to, loss, cap };
}

/** Repair in place. Returns the quote on success, or { error } (not enough money / nothing to do). */
export function repairItem(profile, it) {
  const lv = benchLv(profile);
  if (!lv) return { error: '拠点に修理台がない（拠点 → 修理台 を建設）' };
  const q = repairQuote(it, lv);
  if (!q) return { error: '修理の必要はない' };
  if ((profile.money || 0) < q.cost) return { error: `資金が足りない（₵${q.cost.toLocaleString()} 必要）` };
  spend(profile, q.cost, 'repair');
  if (it.kd !== undefined && it.dur <= it.kd) delete it.kd;   // 跡より深く傷んでいれば、修理代が直す分を全部含む
  it.cap = q.to;
  it.dur = q.to;
  return q;
}

/** Every repairable item the player has equipped (body armor, helmet, rig). */
export function equippedRepairs(profile) {
  const eq = profile.equip || {};
  return ['armor', 'helmet', 'rig'].map((s) => eq[s]).filter((it) => it && repairQuote(it, benchLv(profile) || 1));
}

// ---- field repair kits (items.js rk_armor / rk_helmet): it.uses = points left
const KIT_CAP_LOSS = 0.18;   // worse than a trader repair (CAP_LOSS)
/** Can this kit repair this item? (armor kit: body armor + armored rigs, helmet kit: helmets) */
export function kitFits(kit, it) {
  const k = def(kit).kit, t = def(it).type;
  if (!k || !repairable(it)) return false;
  return k === 'helmet' ? t === 'helmet' : (t === 'armor' || t === 'rig');
}
/** What a kit repair would do: { pts, to, loss } or null. */
export function kitQuote(kit, it) {
  if (!kitFits(kit, it)) return null;
  const d = def(it), cap = capOf(it), missing = cap - it.dur, left = kit.uses ?? def(kit).uses ?? 0;
  if (missing < 0.5 || left < 1) return null;
  const pts = Math.min(missing, left);
  const loss = Math.min(Math.ceil(pts * KIT_CAP_LOSS), Math.max(0, cap - Math.ceil(d.maxDur * MIN_CAP)));
  const to = Math.min(cap - loss, it.dur + pts);
  return { pts: Math.ceil(pts), to, loss, cap };
}
/** Apply a kit to an item. Returns the quote, or null. The caller removes the kit when kit.uses hits 0. */
export function kitRepair(kit, it) {
  const q = kitQuote(kit, it);
  if (!q) return null;
  kit.uses = Math.max(0, (kit.uses ?? def(kit).uses) - q.pts);
  it.kd = Math.min(it.kd ?? it.dur, it.dur);   // キットで直した跡: 売値は直す前の耐久で数える
  if (q.loss) it.cap = q.cap - q.loss;
  it.dur = q.to;
  return q;
}
