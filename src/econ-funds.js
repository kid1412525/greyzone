// ============================================================
// GREYZONE — 現金を動かすのはここだけ。profile.money を他の所で直接増減しない（tools/economy/test/t-e4-funds.mjs が見張る）。
// kind はリザルトの収支と記録に使う分類。
// ============================================================
import { recordTrade } from './traders.js';

const listeners = [];
/** (profile, 増減, kind) を受け取る（収支の記録 raid-ledger.js） */
export const onMoney = (fn) => listeners.push(fn);
function move(p, delta, kind) {
  if (!delta) return;
  if (!Number.isSafeInteger(Math.round(delta))) throw new Error(`金額がおかしい: ${delta}`);
  p.money = (p.money || 0) + Math.round(delta);
  for (const fn of listeners) fn(p, Math.round(delta), kind);
}
export const earn = (p, amount, kind = 'other') => move(p, amount || 0, kind);
export const spend = (p, amount, kind = 'other') => move(p, -(amount || 0), kind);

/** 品を渡した後に呼ぶ支払い。商人の取引額にも積む。 */
export function purchase(p, { id, n = 1, cost, tid = null }) {
  spend(p, cost, 'buy');
  if (tid) recordTrade(p, tid, cost);
}
/** 売った代金。商人の取引額にも積む。 */
export function sale(p, price, tid = null) {
  earn(p, price, 'sell');
  if (tid) recordTrade(p, tid, price, 'sell');
}
