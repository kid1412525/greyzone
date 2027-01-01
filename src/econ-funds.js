// ============================================================
// GREYZONE — 現金を動かすのはここだけ。profile.money を他の所で直接増減しない（tools/economy/test/t-e4-funds.mjs が見張る）。
// kind はリザルトの収支と記録に使う分類。
// ============================================================
import { recordTrade } from './traders.js';
import { ITEMS } from './items.js';
import { rarityOf } from './rarity.js';
import { newEcon } from './econ-save.js';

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
  notePurchase(p, id, n);
  if (tid) recordTrade(p, tid, cost);
}
/** 売った代金。商人の取引額にも積む。 */
export function sale(p, price, tid = null) {
  earn(p, price, 'sell');
  if (tid) recordTrade(p, tid, price, 'sell');
}

// ---- 1日の購入上限。全商人・全ての買い方で同じ枠。拾った品は数えない。
export const RED_GUNS = ['w_m7', 'w_mrad', 'w_kb'];
export const RED_GUN_DAY = 2;                 // 銃ごと
export const AMMO_DAY = { lv5: 300, lv6: 120 };   // 金の弾・赤の弾（口径をまたいだ合計）
const dayNo = (t) => { const d = new Date(t); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
const ammoKind = (id) => (ITEMS[id]?.type !== 'ammo' ? null : rarityOf(id) === 4 ? 'lv5' : rarityOf(id) === 5 ? 'lv6' : null);
const limited = (id) => RED_GUNS.includes(id) || !!ammoKind(id);
/** 今日の枠。時計を戻しても（最後に見た日より前は同じ日とみなすので）戻らない。 */
function bucket(p, now) {
  const e = (p.econ ||= newEcon(now));
  const day = dayNo(now);
  if (!e.buy || day > e.buy.day) e.buy = { day, guns: {}, lv5: 0, lv6: 0 };
  return e.buy;
}
/** あと何個（発）買えるか。上限の無い品は Infinity。何も変えずに調べる。 */
export function buyRoom(p, id, now = Date.now()) {
  if (!p || !limited(id)) return Infinity;
  const b = p.econ?.buy, used = b && dayNo(now) <= b.day ? b : null, k = ammoKind(id);
  return Math.max(0, k ? AMMO_DAY[k] - (used?.[k] || 0) : RED_GUN_DAY - (used?.guns[id] || 0));
}
export function notePurchase(p, id, n, now = Date.now()) {
  if (!limited(id) || !(n > 0)) return;
  const b = bucket(p, now), k = ammoKind(id);
  if (k) b[k] += n; else b.guns[id] = (b.guns[id] || 0) + n;
}
export const limitText = (id) => (RED_GUNS.includes(id) ? `この銃の購入は1日${RED_GUN_DAY}本まで` : `この弾の購入は1日${AMMO_DAY[ammoKind(id)]}発まで`) + '（日付が変わると戻る）';
