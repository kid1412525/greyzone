// ============================================================
// GREYZONE — 出撃準備の画面に出す、行き先の鍵と準備費の合計。何も支払わず、何も動かさない。
// ============================================================
import { ITEMS } from './items.js';
import { stashGrids } from './stash-box.js';
import { restockPlan, repairPlan } from './restock.js';
import { deployQuote } from './deploy-quote.js';

/** そのマップの鍵・カード。carried: 持って行く物（鍵ポーチ・身に付けた入れ物の中）、stored: 倉庫にだけある物、total: そのマップの種類数。 */
export function mapKeys(p, map) {
  const ids = Object.keys(ITEMS).filter((id) => ITEMS[id].type === 'key' && !ITEMS[id].retired && (ITEMS[id].map || 'outskirts') === map);
  const walk = (grids) => { const s = new Set(), go = (g) => { for (const it of g?.items || []) { s.add(it.id); if (it.grid) go(it.grid); } }; grids.forEach(go); return s; };
  const on = walk(p.carryGrids()), home = walk(stashGrids(p));
  return { total: ids.length, carried: ids.filter((id) => on.has(id)), stored: ids.filter((id) => !on.has(id) && home.has(id)) };
}

/** 弾・薬の補充 ＋ 着ている防具の修理 ＋ 出撃時の費用。supply は所持金が足りない分も含めた全額。 */
export function prepCost(p, { map, tier }) {
  const plan = restockPlan(p, { funds: 1e12 }), rep = repairPlan(p);
  const supply = plan.cost;
  const repair = rep.bench ? rep.rows.filter((r) => r.on).reduce((a, r) => a + r.q.cost, 0) : 0;
  const deploy = deployQuote(p, { mode: 'normal', map, tier }).total;
  const total = supply + repair + deploy, money = p.money || 0;
  return { supply, repair, deploy, total, money, after: money - total, noBench: !rep.bench && rep.rows.some((r) => r.on), unavailable: plan.skipped.length };
}
