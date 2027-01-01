// ============================================================
// GREYZONE — 出撃の収支の記録（経済アップデート E11、docs/economy/plan.md 10章）。
// 純益 = 新しく持ち帰った品の売値（未売却の評価） + 持ち帰った現金
//        − 失った装備の買い直し − 使った弾と薬 − 修理 − 保険料 − 参加費・雇用費
// 持ち込んだ品が戻っただけの分は数えない。品は個体ではなく「同じ品の数」で比べる（分けたり積んだりしても変わらない）。
// ============================================================
import { roundsOf } from './mag-mix.js';
import { ITEMS } from './items.js';
import { onMoney } from './econ-funds.js';
import { buyAmount, refValue, sellBase } from './economy.js';
import { sellValue, itemValue, SLOTS } from './inventory.js';

const KEEP = 50, DAYS = 120;
/** 出撃の前後に払ったお金の分類（次の記録に入れる） */
const COST_KINDS = { insurance: 'insurance', repair: 'repair', fee: 'fee', escort: 'fee', 'escort-share': 'fee' };
onMoney((p, delta, kind) => {
  if (kind === 'sell' && delta > 0 && p.econ?.ledger?.[0]) p.econ.ledger[0].sold = (p.econ.ledger[0].sold || 0) + delta;   // 実売額: 直前の出撃のあとに実際に売った額
  const k = COST_KINDS[kind];
  if (!k || !p.econ || delta >= 0) return;
  const pend = (p.econ.pend ||= {});
  pend[k] = (pend[k] || 0) - delta;
});

const SUPPLIES = new Set(['ammo', 'med', 'throwable']);
/** 品の列を「id → 数」にする。弾倉の弾・部品・中の品も数える。薬は残り回数の割合。 */
export function units(items, out = new Map()) {
  const add = (id, n) => { if (n > 0) out.set(id, (out.get(id) || 0) + n); };
  for (const it of items) {
    const d = it && ITEMS[it.id];
    if (!d || d.type === 'cash' || it.loan || d.loanOnly) continue;
    if (d.stack) add(it.id, it.count || 0);
    else if (d.uses && it.uses !== undefined && d.type !== 'key') add(it.id, it.uses / d.uses);
    else add(it.id, 1);
    if (it.loaded > 0 && it.ammoType) for (const r of roundsOf(it)) if (!ITEMS[r.id]?.loanOnly) add(r.id, r.n);
    if (it.mods) units(Object.values(it.mods).filter(Boolean), out);
    if (it.grid) units(it.grid.items, out);
  }
  return out;
}
export const carried = (P) => [...SLOTS.map((s) => P.equip[s]).filter(Boolean), ...P.pockets.items, ...P.secure.items, ...(P.keys?.items || [])];
const unitCost = (id) => { const b = buyAmount(id); return Number.isFinite(b) ? b : refValue({ id, count: 1 }); };

/**
 * 出撃の前後から1件の収支を作る（純粋な計算）。
 * start / end = units()、startUids = 持ち込んだ品の uid、endItems = 持ち帰って残った品（平らに）、lose = 失った物を数えるか（貸し出し・略奪者は false）
 */
/** 品を買い直すのにかかる額（失った装備と同じ数え方） */
export const replaceCost = (items) => [...units(items)].reduce((a, [id, n]) => a + Math.round(unitCost(id) * n), 0);
export function settle({ start, end, startUids, endItems, cashIn = 0, lose = true, costs = {}, late = 0 }) {
  const found = new Map();
  let foundValue = 0, big = 0;
  const walk = (it) => {
    const d = ITEMS[it.id];
    if (!d || d.type === 'cash' || it.loan || d.loanOnly) return;
    if (d.stack) found.set(it.id, true);
    else if (!startUids.has(it.uid)) {
      const v = sellValue(it.grid ? { ...it, grid: null, mods: undefined, loaded: 0 } : it);
      if ((sellBase(it.id) || 0) >= 5000000) big += v; else foundValue += v;
    }
    for (const m of Object.values(it.mods || {})) if (m) walk(m);
    it.grid?.items.forEach(walk);
  };
  endItems.forEach(walk);
  for (const id of found.keys()) {   // 弾などは増えた数だけ
    const n = (end.get(id) || 0) - (start.get(id) || 0);
    if (n > 0) foundValue += sellValue({ id, count: Math.round(n) });
  }
  let lost = 0, used = 0;
  if (lose) for (const [id, n] of start) {
    const miss = n - (end.get(id) || 0);
    if (miss <= 1e-9) continue;
    const v = Math.round(unitCost(id) * miss);
    if (SUPPLIES.has(ITEMS[id].type)) used += v; else lost += v;
  }
  const repair = costs.repair || 0, insurance = costs.insurance || 0, fee = costs.fee || 0;
  return { found: foundValue, big, cash: cashIn, lost, used, repair, insurance, fee, late, net: foundValue + big + cashIn + late - lost - used - repair - insurance - fee };
}

export function ensureLedger(P) {
  const e = P.econ;
  if (!e) return null;
  e.ledger ||= []; e.sum ||= { n: 0, net: 0, out: 0 }; e.assets ||= [];
  return e;
}
/** 資産 = 現金 + 倉庫と装備の評価 */
export const assetsOf = (P) => Math.round((P.money || 0) + [...SLOTS.map((s) => P.equip[s]).filter(Boolean), ...P.stash.items, ...P.secure.items].reduce((a, it) => a + itemValue(it), 0));

export function addRecord(P, rec, now = Date.now()) {
  const e = ensureLedger(P);
  if (!e) return null;
  e.ledger.unshift(rec);
  e.ledger.length = Math.min(e.ledger.length, KEEP);
  e.sum.n++; e.sum.net += rec.net; if (rec.status === 'survived') e.sum.out++;
  const day = new Date(now).toISOString().slice(0, 10), point = [day, assetsOf(P)];
  if (e.assets.at(-1)?.[0] === day) e.assets[e.assets.length - 1] = point; else e.assets.push(point);
  if (e.assets.length > DAYS) e.assets.splice(0, e.assets.length - DAYS);
  return rec;
}
export function takeCosts(P) { const c = P.econ?.pend || {}; if (P.econ) delete P.econ.pend; return c; }

/** 直近 n 戦の平均と中央値（大物を除いた値も） */
export function stats(list) {
  const med = (a) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : Math.round((b[m - 1] + b[m]) / 2); };
  const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
  const all = list.map((r) => r.net), plain = list.map((r) => r.net - (r.big || 0));
  return { n: list.length, mean: avg(all), median: med(all), meanPlain: avg(plain), medianPlain: med(plain), survived: list.filter((r) => r.status === 'survived').length };
}
export const groupBy = (list, key) => { const m = new Map(); for (const r of list) { if (!m.has(r[key])) m.set(r[key], []); m.get(r[key]).push(r); } return [...m].map(([k, v]) => [k, stats(v)]); };
