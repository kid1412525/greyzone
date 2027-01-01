// ============================================================
// GREYZONE — お金の計算の窓口。値段は src/econ-table.js（docs/economy/prices.csv から自動生成）だけを見る。
// ITEMS[id].price は抽選の重み・色・探索時間などに使う「古い値」で、お金の計算には使わない。
// 3つの額を混ぜない: 基準価値 ref（参加条件・保険・総資産） / 店頭価格 shop（払う額） / 基準買取 sell（入る額）
// ============================================================
import { ECON_TABLE } from './econ-table.js';
import { ITEMS } from './items.js';
import { marketMult, marketCat } from './market.js';
import { roundsOf } from './mag-mix.js';

const fallback = new Map();
/** [ref, shop, sell, color, fixed]。表にない品（後から足した品）は古い値から控えめに作る。表に足すこと。 */
export function priceRow(id) {
  const r = ECON_TABLE[id];
  if (r) return r;
  let f = fallback.get(id);
  if (!f) {
    const d = ITEMS[id];
    const p = d ? +d.price || 0 : 0;
    f = [p, d && !d.noTrade && !d.bossOnly && p ? p : null, p && d.type !== 'melee' ? Math.floor(p * 0.4) : null, null, 0];
    fallback.set(id, f);
  }
  return f;
}
export const inTable = (id) => !!ECON_TABLE[id];
export const refPrice = (id) => priceRow(id)[0] || 0;
export const shopPrice = (id) => priceRow(id)[1];
export const sellBase = (id) => priceRow(id)[2];
/** 換金できない品（近接武器・収納ボックスなど） */
export const noCash = (id) => !!ECON_TABLE[id] && ECON_TABLE[id][2] == null;
/** 鍵の使用回数を表の値にする（新しく手に入る鍵だけ短くなる。持っている鍵の残りはそのまま） */
export function tuneKey(id) {
  const d = ITEMS[id], n = ECON_TABLE[id]?.[5];
  if (d && n && d.uses !== n) d.uses = n;
}
export const applyKeyUses = () => { for (const id in ECON_TABLE) tuneKey(id); };
export const isFixed = (id) => !!priceRow(id)[4];
/** 表示の色を上書きする番号（今の色と違う品だけ使う） */
export const tableColor = (id) => priceRow(id)[3];

const isRedLoot = (id) => ITEMS[id]?.type === 'loot' && priceRow(id)[3] === 5;
/** 相場の倍率。素材・貴重品だけが動き、赤い戦利品・鍵・固定品は動かない。 */
export function market(id, day) {
  if (isFixed(id) || isRedLoot(id) || !marketCat(id)) return 1;
  return marketMult(id, day);
}

/** 耐久・残り回数による状態の係数（1を超えない） */
export function condition(it, forSale = false) {
  const d = ITEMS[it.id];
  if (!d) return 0;
  let k = 1;
  const dur = forSale && it.kd !== undefined ? Math.min(it.dur, it.kd) : it.dur;
  if (it.dur !== undefined && d.maxDur) k *= 0.35 + 0.65 * Math.max(0, Math.min(1, dur / d.maxDur));
  if (d.uses > 1 && (d.type === 'med' || d.type === 'key' || d.type === 'repairkit' || d.type === 'tool')) k *= Math.max(0, Math.min(1, (it.uses ?? d.uses) / d.uses));
  return k;
}
const countOf = (it) => (ITEMS[it.id]?.stack ? it.count || 0 : 1);

/** 基準価値（中身・装着部品・装填弾を含む） */
export function refValue(it) {
  const d = ITEMS[it?.id];
  if (!d || it.loan || d.loanOnly) return 0;   // 貸し出し装備は価値なし
  if (d.type === 'cash') return it.count || 0;
  let v = refPrice(it.id) * countOf(it) * condition(it);
  if (d.type === 'weapon' && it.loaded && it.ammoType) for (const r of roundsOf(it)) v += refPrice(r.id) * r.n;
  if (it.grid) for (const c of it.grid.items) v += refValue(c);
  if (it.mods) for (const m of Object.values(it.mods)) if (m) v += refValue(m);
  return Math.round(v);
}

/**
 * 売って入る額（端数のまま）。coef(id) は商人の係数。固定品はどこで売っても基準買取そのもの。
 * 呼ぶ側が最後に1回だけ切り捨てる。
 */
export function sellRaw(it, coef = () => 1, day) {
  const d = ITEMS[it?.id];
  if (!d || it.loan || d.loanOnly) return 0;   // 貸し出し装備は価値なし
  if (d.type === 'cash') return it.count || 0;
  const one = (id) => (isFixed(id) ? sellBase(id) || 0 : (sellBase(id) || 0) * market(id, day) * coef(id));
  let v = one(it.id) * countOf(it) * (isFixed(it.id) ? 1 : condition(it, true));
  if (d.type === 'weapon' && it.loaded && it.ammoType) for (const r of roundsOf(it)) v += one(r.id) * r.n;
  if (it.grid) for (const c of it.grid.items) v += sellRaw(c, coef, day);
  if (it.mods) for (const m of Object.values(it.mods)) if (m) v += sellRaw(m, coef, day);
  return v;
}
/** 浮動小数の誤差で1₵ずれないようにしてから切り捨て・切り上げ */
export const floorYen = (v) => Math.floor(v + 1e-6);
export const ceilYen = (v) => Math.ceil(v - 1e-6);
export const sellAmount = (it, coef, day) => floorYen(sellRaw(it, coef, day));

/** 店で払う額（1個・1発）。非売は Infinity。 */
export function buyAmount(id, discount = 0, day) {
  const p = shopPrice(id);
  if (p == null) return Infinity;
  return Math.max(1, ceilYen(p * market(id, day) * (1 - discount)));
}

/** 商人の買取係数。得意な品 1.00、ほか 0.90、信頼度で最大 +0.06。鍵は 1.00 まで。 */
export function traderCoef(specialist, ll, type) {
  const k = (specialist ? 1 : 0.9) + (Math.max(1, Math.min(4, ll)) - 1) * 0.02;
  return type === 'key' ? Math.min(1, k) : Math.round(k * 100) / 100;
}
