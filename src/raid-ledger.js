// ============================================================
// GREYZONE — 出撃の収支の記録（経済アップデート E11、docs/economy/plan.md 10章）。
// 純益 = 新しく持ち帰った品の売値（未売却の評価） + 持ち帰った現金
//        − 失った装備の買い直し − 使った弾と薬 − 修理 − 保険料 − 参加費・雇用費
// 持ち込んだ品が戻っただけの分は数えない。品は個体ではなく「同じ品の数」で比べる（分けたり積んだりしても変わらない）。
// 結果画面の記録(settle)と出撃中の見込み(estimate)は同じ計算を通る。
// ============================================================
import { roundsOf } from './mag-mix.js';
import { ITEMS } from './items.js';
import { onMoney } from './econ-funds.js';
import { buyAmount, refValue, sellBase } from './economy.js';
import { sellValue, itemValue, SLOTS } from './inventory.js';

const KEEP = 50, DAYS = 120;
/** 出撃の前後に払ったお金の分類（次の記録に入れる） */
const COST_KINDS = { insurance: 'insurance', repair: 'repair', entry: 'entry', admission: 'admission', escort: 'escort', intel: 'intel', show: 'show', fee: 'fee', 'scav-skip': 'fee' };
/** 参加費の欄の内訳（fee はこの合計＋古い記録の分） */
const FEE_KEYS = ['entry', 'admission', 'escort', 'intel', 'show'];
onMoney((p, delta, kind) => {
  if (kind === 'sell' && delta > 0 && p.econ?.ledger?.[0]) p.econ.ledger[0].sold = (p.econ.ledger[0].sold || 0) + delta;   // 実売額: 直前の出撃のあとに実際に売った額
  if (kind === 'escort-share' && delta > 0 && p.econ) addShare(p, delta);
  const k = COST_KINDS[kind];
  if (!k || !p.econ || delta >= 0) return;
  const pend = (p.econ.pend ||= {});
  pend[k] = (pend[k] || 0) - delta;
});

/** 護衛が持ち帰ってくれた分け前（倉庫に入った品は売値）。次の記録の収入に入れる。 */
export function addShare(p, value) {
  if (!p.econ || !(value > 0)) return;
  const pend = (p.econ.pend ||= {});
  pend.share = (pend.share || 0) + Math.round(value);
}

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
  const stacked = new Set(), fresh = new Map(), own = [];   // fresh: 積めない新しい品 id → { n: 数, v: 売値, big: 大物の売値 }
  const walk = (it) => {
    const d = ITEMS[it.id];
    if (!d || d.type === 'cash' || it.loan || d.loanOnly) return;
    if (it.loaded > 0 && it.ammoType) for (const r of roundsOf(it)) if (!ITEMS[r.id]?.loanOnly) stacked.add(r.id);
    if (d.stack) stacked.add(it.id);
    else {
      const bare = { ...it, grid: null, mods: undefined, loaded: 0 };   // 部品・弾・中の品は下で別に数える（二重に数えない）
      if (startUids.has(it.uid)) own.push(bare);
      else {
        const f = fresh.get(it.id) || { n: 0, v: 0, big: 0 }, v = sellValue(bare);
        f.n += units([bare]).get(it.id) || 0;
        if ((sellBase(it.id) || 0) >= 5000000) f.big += v; else f.v += v;
        fresh.set(it.id, f);
      }
    }
    for (const m of Object.values(it.mods || {})) if (m) walk(m);
    it.grid?.items.forEach(walk);
  };
  endItems.forEach(walk);
  let foundValue = 0, big = 0;
  const kept = units(own);
  for (const [id, f] of fresh) {   // 持ち込んだ同じ品の代わりになった分は「拾った」に数えない
    const miss = lose ? Math.max(0, (start.get(id) || 0) - (kept.get(id) || 0)) : 0;
    const k = f.n > 0 ? Math.max(0, 1 - miss / f.n) : 1;
    foundValue += Math.round(f.v * k); big += Math.round(f.big * k);
  }
  for (const id of stacked) {   // 弾などは増えた数だけ
    const n = (end.get(id) || 0) - (start.get(id) || 0);
    if (n > 0) foundValue += sellValue({ id, count: Math.round(n) });
  }
  let lost = 0, used = 0;
  const split = {};
  if (lose) for (const [id, n] of start) {
    const miss = n - (end.get(id) || 0);
    if (miss <= 1e-9) continue;
    const v = Math.round(unitCost(id) * miss), t = ITEMS[id].type;
    if (SUPPLIES.has(t)) { used += v; split[t] = (split[t] || 0) + v; } else lost += v;
  }
  for (const k of FEE_KEYS) if (costs[k]) split[k] = costs[k];
  const share = costs.share || 0;
  if (share) split.share = share;
  const repair = costs.repair || 0, insurance = costs.insurance || 0, fee = FEE_KEYS.reduce((a, k) => a + (costs[k] || 0), costs.fee || 0);
  return { found: foundValue, big, cash: cashIn, lost, used, repair, insurance, fee, late, ...split, net: foundValue + big + cashIn + late + share - lost - used - repair - insurance - fee };
}

/**
 * 出撃中の見込み: いま脱出した場合(out)と、いま倒れた場合(dead)の記録を settle と同じ計算で作る。何も変えない。
 * items = いま持っている品(carried)、safeItems = 倒れても残る品(金庫と鍵ポーチ)、show = 生還した時に払う脱出演出の料金、late = 今回届く保険の品
 */
export function estimate({ start, startUids, items, safeItems, costs = {}, show = 0, late = 0, lose = true }) {
  const cashOf = (list) => { let n = 0; const w = (it) => { if (ITEMS[it.id]?.type === 'cash') n += it.count || 0; it.grid?.items.forEach(w); }; list.forEach(w); return n; };
  const one = (list, c) => settle({ start, end: units(list), startUids, endItems: list, cashIn: cashOf(list), lose, costs: c, late });
  return { out: one(items, show ? { ...costs, show: (costs.show || 0) + show } : costs), dead: one(safeItems, costs) };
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
