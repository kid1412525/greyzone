// ============================================================
// GREYZONE — 予算別の装備。予算ごとに「一式をすべて買った場合の価格」が予算内に収まる構成のうち、一番高い物を選ぶ。
// 形は src/loadouts.js の装備セットと同じ。買って着けるのも applyLoadout（倉庫の物は無料、値段は商人のまま）。ここは何も変えない。
// ============================================================
import { KITS } from './kits.js';
import { applyLoadout } from './loadouts.js';
import { Profile } from './inventory.js';

export const BUDGETS = [100000, 300000, 500000, 1000000];

const W = (id, ammoType, loaded, mods = {}) => ({ id, ammoType, loaded, mods });
const I = (id, n = 1) => ({ id, n, x: 0, y: 0, rot: false });
// 装備チケットの構成に足りない価格帯と、低いレベルで部品が買えない分を補う
const EXTRA = [
  { id: 'b_pistol', name: '拳銃装備', equip: { secondary: W('w_px9', 'a_9fmj', 15), armor: { id: 'ar_inner' }, rig: { id: 'rig_belt' }, backpack: { id: 'bp_waist' } }, rig: [I('a_9fmj', 45), I('m_band', 2)], pockets: [I('m_kit', 1)] },
  { id: 'b_rifle', name: '小銃の基本', equip: { primary: W('w_kr556', 'a_556fmj', 30, { sight: 'md_holo' }), secondary: W('w_px9', 'a_9fmj', 15), helmet: { id: 'hm_ball' }, armor: { id: 'ar_patrol' }, rig: { id: 'rig_chest' }, backpack: { id: 'bp_sling' } }, rig: [I('a_556fmj', 60), I('a_556fmj', 60), I('m_band', 2)], pockets: [I('m_kit', 1), I('m_pain', 1)] },
];
export const BUDGET_SETS = [...EXTRA, ...KITS];

/** 何も持っていないとして全部買う値段。レベル・信頼度・1日の上限で揃わない構成は null。 */
function fullPrice(base, set) {
  const q = applyLoadout(base, set, { dry: true });
  return q.skipped.length ? null : q.cost;
}

/** 予算ごとの構成: [{ budget, lo, price }]（揃う構成がなければ lo は null） */
export function budgetPlans(p) {
  // 下見用の複製（所持金は足りる前提の値）。本物のプロフィールには触らない
  const base = Profile.fromJSON({ ...JSON.parse(JSON.stringify(p.toJSON())), money: 1e12 });
  for (const s of Object.keys(base.equip)) base.equip[s] = null;
  base.stash.items = []; base.pockets.items = []; base.boxes = [];
  const priced = BUDGET_SETS.map((set) => ({ set, price: fullPrice(base, set) })).filter((x) => x.price != null);
  return BUDGETS.map((budget) => {
    const best = priced.filter((x) => x.price <= budget).sort((a, b) => b.price - a.price)[0];
    const lo = best ? { ...best.set, id: `budget_${budget}`, name: `予算${budget / 10000}万の装備`, set: best.set.name, melee: p.melee?.sel || null } : null;
    return { budget, lo, price: best?.price ?? 0 };
  });
}
export const budgetLoadout = (p, id) => budgetPlans(p).find((x) => x.lo?.id === id)?.lo || null;
