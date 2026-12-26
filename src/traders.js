// ============================================================
// GREYZONE — traders (商人) & loyalty (信頼度 LL1–4).
// Five traders, each selling a data-driven slice of ITEMS (by type /
// rarity / minLv, so items added later are covered automatically) and
// buying everything at their own rates. Loyalty per trader rises with
// player level + money traded with them (+ their tasks, if they give any)
// and unlocks more stock, a discount and better sell prices.
// State: profile.traders = { buy:{tid:₵}, sell:{tid:₵}, floor:{tid:LL} }
// `item.minLv` still applies as a minimum player level on top of loyalty.
// ============================================================
import { roundsOf } from './mag-mix.js';
import { ITEMS } from './items.js';
import { itemValue } from './inventory.js';
import { rarityOf } from './rarity.js';
import { marketBuyMult, marketSellDelta, marketCat } from './market.js';
import { playerLevel, ensureProgress, notify } from './progress.js';
import { TASKS } from './tasks.js';

// loyalty requirements per level (index = LL). tasks only count for traders that give tasks.
const REQ_STD = [null, { lv: 1, rep: 0, tasks: 0 }, { lv: 5, rep: 200000, tasks: 0 }, { lv: 12, rep: 800000, tasks: 2 }, { lv: 22, rep: 2500000, tasks: 4 }];
const REQ_BM = [null, { lv: 1, rep: 0, tasks: 0 }, { lv: 8, rep: 400000, tasks: 0 }, { lv: 18, rep: 1500000, tasks: 2 }, { lv: 30, rep: 5000000, tasks: 4 }];
export const MAX_LL = 4;
const DISCOUNT = [0, 0, 0.03, 0.06, 0.1];     // buy-price discount by LL
const SELL_BONUS = (ll) => (ll - 1) * 0.015;  // sell-rate bonus by LL
// 売値は表示額の 85〜95%（2026-12-26）: a trader's own base rate (0.45 … 0.68) places it inside the band, LL adds on top
const SELL_MIN = 0.85, SELL_MAX = 0.95, SELL_SPREAD = 0.07;

const TRADEABLE = (d) => !!d && !d.noTrade && !d.retired && d.price > 0 && d.type !== 'cash' && d.type !== 'meleehit';
const has = (arr, t) => arr.includes(t);
/** Rarity from the pre-物価調整 price (items.js price0): shop locks / stock / rates stay as they were. */
const baseRarity = (d) => rarityOf(d && d.price0 != null ? { ...d, price: d.price0 } : d);

/** Base loyalty tier of an item: from its player-level lock and its price/rarity. */
export function baseLL(d) {
  const m = d.minLv || 0;
  let ll = m >= 22 ? 4 : m >= 12 ? 3 : m >= 5 ? 2 : 1;
  const r = baseRarity(d);
  if (d.type === 'ammo') { if (r >= 3) ll = Math.max(ll, 2); }
  else if (d.type === 'key') ll = Math.max(ll, d.price >= 500000 ? 2 : 1);   // (key prices ×5)
  else if (r >= 4) ll = Math.max(ll, 3);
  else if (r >= 3) ll = Math.max(ll, 2);
  return ll;
}
/** Black-market premium goods: rare+ gear and level-locked stock (not loot / keys / melee). */
/** Commander-grade intel trophies (boss-only loot in the market's INTEL category) — black market LL4 exclusives. */
const bossIntel = (d) => d.type === 'loot' && !!d.bossOnly && !d.noTrade && marketCat(idOf(d)) === 'intel';
const premium = (d) => !d.bossOnly && !has(['loot', 'key', 'case', 'melee', 'box'], d.type) && (baseRarity(d) >= 3 || (d.minLv || 0) >= 12);

// ------------------------------------------------------------ roster
// sells(d) → bool · ll(d) → loyalty needed · rate(d) → sell rate (share of item value) at LL1
export const TRADERS = [
  {
    id: 'haisagi', name: '補給屋「灰鷺」', short: '灰鷺', en: 'QUARTERMASTER', role: '武器・近接武器・弾薬・投擲物・アタッチメント', giver: 'haisagi',
    blurb: '拠点の古株の補給担当。銃と弾が回れば文句はない。長い付き合いの客には倉庫の奥の箱を開けてくれる。',
    color: '#9aa39a', markup: 1,
    sells: (d) => has(['weapon', 'ammo', 'mod', 'throwable', 'melee'], d.type),
    rate: (d) => (has(['weapon', 'ammo', 'mod', 'throwable'], d.type) ? 0.6 : 0.5),
  },
  {
    id: 'iwatsubame', name: '装具屋「岩燕」', short: '岩燕', en: 'OUTFITTER', role: '防具・ヘルメット・リグ・バッグ・修理キット・工具',
    blurb: '元は登山用品の職人。プレートの継ぎ目一つまで自分で検品する。手入れの良い装備には色を付けて買い取る。',
    color: '#b08a5a', markup: 1,
    sells: (d) => has(['armor', 'helmet', 'rig', 'backpack', 'repairkit', 'tool'], d.type),
    rate: (d) => (has(['armor', 'helmet', 'rig', 'backpack', 'repairkit', 'tool'], d.type) ? 0.6 : 0.5),
  },
  {
    id: 'shirakaba', name: '衛生兵「白樺」', short: '白樺', en: 'FIELD MEDIC', role: '医薬品・医療機器', giver: 'shirakaba',
    blurb: '元野戦病院の衛生兵。薬は命の値段だと言って値切らせないが、信頼した相手には研究所由来の薬も回す。',
    color: '#d8d4c8', markup: 1,
    sells: (d) => d.type === 'med',
    rate: (d) => (d.type === 'med' || marketCat(idOf(d)) === 'medtech' ? 0.62 : 0.48),
  },
  {
    id: 'karasu', name: '故買屋「鴉」', short: '鴉', en: 'FENCE', role: '素材・ガラクタの売買', fence: true,
    blurb: '出所は聞かない。ガラクタも貴重品も一番高く買うのはこの男だ。素材の在庫も豊富だが、銃や防具には興味がない。',
    color: '#6f7a8a', markup: 1,
    sells: (d) => d.type === 'loot' && !d.bossOnly,
    rate: (d) => (d.type === 'loot' ? 0.68 : d.type === 'key' ? 0.58 : 0.52),
  },
  {
    id: 'yotaka', name: '情報屋「夜鷹」', short: '夜鷹', en: 'BLACK MARKET', role: '鍵・カード・闇市の高級品', giver: 'yotaka', blackMarket: true,
    blurb: '区画の噂と鍵を売る。顔を見た者はいない。上客と認めた相手にだけ、闇市の上物と指揮官級の戦利品を流す。',
    color: '#8a6ad0', markup: 1.3, req: REQ_BM, markupFor: (d) => (d.type === 'key' || d.type === 'case' ? 1 : 1.3),   // keys at the usual price, premium goods marked up
    sells: (d) => d.type === 'key' || d.type === 'case' || premium(d) || bossIntel(d),   // case = key case (keycase.js)
    ll: (d) => (d.type === 'key' || d.type === 'case' ? baseLL(d) : d.bossOnly ? 4 : 3),
    rate: (d) => (d.type !== 'loot' && baseRarity(d) >= 3 ? 0.66 : d.type === 'key' ? 0.62 : d.type === 'loot' && has(['intel', 'valu'], marketCat(idOf(d))) ? 0.6 : 0.45),
  },
];
export const TRADER = Object.fromEntries(TRADERS.map((t) => [t.id, t]));
const FALLBACK = 'karasu';   // tradeable items nobody else stocks end up at the fence

let _idOf = null;
function idOf(d) {
  if (!d) return undefined;
  if (!_idOf || _idOf.size < Object.keys(ITEMS).length) { _idOf = new Map(); for (const [id, x] of Object.entries(ITEMS)) _idOf.set(x, id); }
  return _idOf.get(d);
}
const reqOf = (t) => t.req || REQ_STD;

// ------------------------------------------------------------ assortment
/** Trader ids that stock item `id` (always ≥1 for tradeable items). */
export function tradersFor(id) {
  const d = ITEMS[id];
  if (!d) return [];
  if (d.card && d.noTrade && !d.retired) return ['yotaka'];      // top keycards: the black market sells them, nobody buys them back
  if (!TRADEABLE(d) || d.dropped) return [];      // dropped: middle-grade medicines, no longer stocked (owned ones still sell and work)
  if (d.type === 'box') return TRADER[d.vendor] ? [d.vendor] : ['iwatsubame'];   // stash boxes (stash-box.js): one themed trader each
  const out = TRADERS.filter((t) => t.sells(d)).map((t) => t.id);
  if (!out.length && TRADEABLE(d) && !d.bossOnly) out.push(FALLBACK);
  return out;
}
export const sellsItem = (tid, id) => tradersFor(id).includes(tid);
/** Loyalty level trader `tid` requires before selling `id`. */
export function itemLL(tid, id) {
  const t = TRADER[tid], d = ITEMS[id];
  if (!t || !d) return 99;
  return t.ll ? t.ll(d) : baseLL(d);
}
/** Ids stocked by a trader. */
export const stockOf = (tid) => Object.keys(ITEMS).filter((id) => sellsItem(tid, id));

// ------------------------------------------------------------ state
let _last = null;   // most recent profile (for UI helpers called without one, e.g. tooltips)
/** Normalise profile.traders (old saves: grant loyalty matching the player's level). */
export function ensureTraders(profile) {
  if (!profile) return null;
  _last = profile;
  let s = profile.traders;
  if (!s || typeof s !== 'object') s = profile.traders = {};
  for (const k of ['buy', 'sell', 'floor']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
  if (s.legacy) {   // save from before traders existed: keep everything the player could already buy
    delete s.legacy;
    const lv = playerLevel(profile), played = (profile.stats?.raids || 0) > 0;
    for (const t of TRADERS) {
      const R = reqOf(t);
      let f = 1;
      for (let k = 2; k <= MAX_LL; k++) if (R[k].lv <= lv) f = k;
      if (t.blackMarket) f = Math.min(f, 3);   // black-market LL4 must be earned
      else if (played) f = Math.max(f, 2);
      s.floor[t.id] = Math.max(s.floor[t.id] || 1, f);
    }
  }
  return s;
}
export const activeProfile = () => _last;

const tasksDone = (profile, t) => {
  if (!t.giver) return 0;
  const done = ensureProgress(profile)?.tasks?.done || [];
  return TASKS.filter((k) => k.giver === t.giver && done.includes(k.id)).length;
};
/** Money traded with a trader (bought + sold). */
export function repOf(profile, tid) {
  const s = ensureTraders(profile);
  return (s.buy[tid] || 0) + (s.sell[tid] || 0);
}
function earnedLL(profile, t) {
  const R = reqOf(t), lv = playerLevel(profile), rep = repOf(profile, t.id), tk = tasksDone(profile, t);
  let ll = 1;
  for (let k = 2; k <= MAX_LL; k++) {
    if (lv >= R[k].lv && rep >= R[k].rep && (!t.giver || tk >= R[k].tasks)) ll = k; else break;
  }
  return ll;
}
/** Current loyalty level (1–4) with trader `tid`. */
export function loyalty(profile, tid) {
  const t = TRADER[tid];
  if (!t || !profile) return 1;
  const s = ensureTraders(profile);
  return Math.max(s.floor[tid] || 1, earnedLL(profile, t));
}

/** Loyalty details for the UI: requirements of the next level and progress towards them. */
export function loyaltyInfo(profile, tid) {
  const t = TRADER[tid], ll = loyalty(profile, tid), R = reqOf(t);
  const lv = playerLevel(profile), rep = repOf(profile, tid), tk = tasksDone(profile, t);
  const s = ensureTraders(profile);
  const info = { ll, max: ll >= MAX_LL, discount: DISCOUNT[ll], sellBonus: SELL_BONUS(ll), rep, bought: s.buy[tid] || 0, sold: s.sell[tid] || 0, tasks: tk, reqs: [], next: null, frac: 1 };
  if (ll < MAX_LL) {
    const N = R[ll + 1];
    const reqs = [{ key: 'lv', jp: 'レベル', en: 'LEVEL', have: lv, need: N.lv }, { key: 'rep', jp: '取引額', en: 'TRADED', have: rep, need: N.rep, money: true }];
    if (t.giver && N.tasks) reqs.push({ key: 'tasks', jp: '依頼の完了', en: 'TASKS', have: tk, need: N.tasks });
    for (const r of reqs) { r.ok = r.have >= r.need; r.frac = r.need ? Math.min(1, r.have / r.need) : 1; }
    info.reqs = reqs;
    info.frac = reqs.reduce((a, r) => a + r.frac, 0) / reqs.length;
    info.next = { ll: ll + 1, discount: DISCOUNT[ll + 1], sellBonus: SELL_BONUS(ll + 1), unlocks: stockOf(tid).filter((id) => itemLL(tid, id) === ll + 1) };
  }
  return info;
}

/** Add traded money to a trader's tally; announces a loyalty level-up. Returns the new LL. */
export function recordTrade(profile, tid, amount, kind = 'buy') {
  if (!profile || !TRADER[tid] || !(amount > 0)) return loyalty(profile, tid);
  const s = ensureTraders(profile), before = loyalty(profile, tid);
  s[kind === 'sell' ? 'sell' : 'buy'][tid] = Math.round((s[kind === 'sell' ? 'sell' : 'buy'][tid] || 0) + amount);
  const after = loyalty(profile, tid);
  if (after > before) notify(`${TRADER[tid].name} の信頼度が LL${after} に上がった — 品揃えと価格が改善`, 'good');
  return after;
}

// ------------------------------------------------------------ buying
// 値上げ（2026-12-27）: shelf price at LL1, in ten-thousands of yen. Only what is paid changes: `price` (sale value,
// drop rates, colour, lock-picking difficulty) stays as it was.
const SHELF = Object.fromEntries(Object.entries({
  key_gas: 225, key_whs: 375, key_gar: 300, key_arm: 900, kc_white: 400, kc_yellow: 2000, kc_red: 5000,
  key_fac_arc: 350, kc_fac_srv: 650, kc_fac_bio: 1750, kc_fac_dir: 4000, key_met_pawn: 350, kc_met_sig: 450, kc_met_ops: 1750, kc_met_suite: 3750,
  kc_hb_cold: 250, kc_hb_bond: 1100, kc_hb_capt: 2100, key_dm_203: 200, kc_dm_ops: 950, kc_dm_gauge: 2100,
  kc_sp_med: 250, kc_sp_vault: 2250, kc_sp_cmd: 2650,
  key_dm_boat: 62.4, key_dm_tool: 79.2, kc_dm_relay: 187,
  lockpick: 3, lockpick_pro: 24, w_m7: 1000, w_kb: 850, w_mrad: 750,
}).map(([id, v]) => [id, v * 10000]));
/** Unit price (per round for ammo) at trader `tid` for this profile's loyalty. */
export function buyUnit(tid, id, profile = _last) {
  const t = TRADER[tid], d = ITEMS[id];
  if (!t || !d) return Infinity;
  const disc = DISCOUNT[profile ? loyalty(profile, tid) : 1];
  if (SHELF[id]) return Math.round(SHELF[id] * (1 - disc));
  return Math.max(1, Math.round(d.price * (d.buyMul || 1.2) * (t.markupFor ? t.markupFor(d) : t.markup) * marketBuyMult(d) * (1 - disc)));
}

/** One trader's offer for an item: { tid, id, unit, ll, needLL, minLv, lockLv, lockLL, locked, label } */
export function offerFor(tid, id, profile = _last) {
  const d = ITEMS[id], ll = profile ? loyalty(profile, tid) : 1, needLL = itemLL(tid, id);
  const minLv = d?.minLv || 0, lockLv = !!profile && minLv > playerLevel(profile), lockLL = needLL > ll;
  const label = lockLv ? `Lv.${minLv}` : lockLL ? `${TRADER[tid].short} LL${needLL}` : '';
  return { tid, id, unit: buyUnit(tid, id, profile), ll, needLL, minLv, lockLv, lockLL, locked: lockLv || lockLL, label };
}

/** Cheapest unlocked offer for `id`; if every trader still locks it, the easiest-to-unlock one (locked:true). null if nobody sells it. */
export function bestOffer(id, profile = _last) {
  const offers = tradersFor(id).map((tid) => offerFor(tid, id, profile));
  if (!offers.length) return null;
  const open = offers.filter((o) => !o.locked);
  if (open.length) return open.reduce((a, b) => (b.unit < a.unit ? b : a));
  return offers.reduce((a, b) => (b.needLL - b.ll < a.needLL - a.ll || (b.needLL - b.ll === a.needLL - a.ll && b.unit < a.unit) ? b : a));
}
/** True when no trader will sell `id` to this player right now. */
export function traderLocked(profile, id) { const o = bestOffer(id, profile); return !o || o.locked; }
/** Short lock label ("Lv.25" / "夜鷹 LL3" / "非売品") or '' when buyable. */
export function lockLabel(profile, id) { const o = bestOffer(id, profile); return !o ? '非売品' : o.label; }
/** Per-unit price of the best offer (Infinity if nobody sells it). */
export const bestUnit = (id, profile = _last) => bestOffer(id, profile)?.unit ?? Infinity;

// ------------------------------------------------------------ selling
const KEY_SELL_CAP = 0.8;   // 鍵・カードの売値は買値の8割まで
const rateOf = (t, d, ll) => (d.type === 'cash' ? 1 : Math.min(SELL_MAX, SELL_MIN + Math.max(0, t.rate(d) - 0.45) / 0.23 * SELL_SPREAD + SELL_BONUS(ll)));
function valueAt(it, t, ll) {
  const d = ITEMS[it?.id];
  if (!d) return 0;
  if (d.type === 'cash') return it.count || 0;
  let own = itemValue({ ...it, grid: null, mods: null, loaded: 0 });
  if (d.type === 'loot') own += marketSellDelta({ id: it.id, count: it.count });
  let v = own * rateOf(t, d, ll);
  if (d.type === 'key' && SHELF[it.id]) v = Math.min(v, SHELF[it.id] * KEY_SELL_CAP * (d.uses > 1 ? (it.uses ?? d.uses) / d.uses : 1));
  if (d.type === 'weapon' && it.loaded && it.ammoType) for (const r of roundsOf(it)) if (ITEMS[r.id]) v += ITEMS[r.id].price * r.n * rateOf(t, ITEMS[r.id], ll);
  if (it.mods) for (const m of Object.values(it.mods)) if (m) v += valueAt(m, t, ll);
  if (it.grid) for (const c of it.grid.items) v += valueAt(c, t, ll);
  return v;
}
/** What trader `tid` pays for an instance (contents, mods and loaded ammo included). */
export function traderSellValue(it, tid, profile = _last) {
  const t = TRADER[tid];
  return t ? Math.round(valueAt(it, t, profile ? loyalty(profile, tid) : 1)) : 0;
}
/** Every trader's bid for an instance, best first: [{tid, price}] */
export function sellOffers(it, profile = _last) {
  return TRADERS.map((t) => ({ tid: t.id, price: traderSellValue(it, t.id, profile) })).sort((a, b) => b.price - a.price);
}
/** Offer of the chosen trader (`tid`), or the best one when tid is null/'best'. */
export function sellOffer(it, profile = _last, tid = null) {
  if (tid && TRADER[tid]) return { tid, price: traderSellValue(it, tid, profile) };
  return sellOffers(it, profile)[0];
}
