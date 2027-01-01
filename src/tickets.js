// ============================================================
// GREYZONE — 無料出撃チケットと貸し出し装備（経済アップデート E10、docs/economy/plan.md 9章）。
// 状態は profile.econ.ticket。貸した品には loan を付け、出撃が終わったら全部取り上げる（売る道が無い）。
// 自分の装備は別に預かって、終わったら戻す（読み込み直しても戻る）。
// ============================================================
import { sellValue, Grid, SLOTS, newItem, newStacks, serializeItem, deserializeItem } from './inventory.js';
import { ITEMS } from './items.js';
import { attachMod } from './mods.js';
import { saveKey, KIT_COST } from './econ-save.js';
import { ensureIns } from './insurance.js';
import { mailPush } from './base.js';
import { roundsOf } from './mag-mix.js';

export const TICKET = {
  low: { name: '初級チケット', tier: 'normal', cap: 5 },
  mid: { name: '中級チケット', tier: 'kimitsu', cap: 3 },
  high: { name: '上級チケット', tier: 'gokuhi', cap: 2 },
};
/** その券で選べる難度（上限まで）。want が上限より上・未指定なら上限。 */
const TIER_ORDER = ['normal', 'kimitsu', 'gokuhi'];
export function ticketTier(kind, want) {
  const max = TIER_ORDER.indexOf(TICKET[kind].tier), i = TIER_ORDER.indexOf(want);
  return TIER_ORDER[i < 0 ? max : Math.min(i, max)];
}
const HOLD_KEY = saveKey('greyzone_ticket_hold');
const DAY = 86400000;
const dayNo = (t) => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };

export function ensureTickets(p) {
  const e = p.econ;
  if (!e) return null;
  return (e.ticket ||= { low: 0, mid: 0, high: 0, highWait: 0, lowDay: 0, midDay: 0, weeks: [] });
}
/** 日付が進んだ分を配る。起点の日が1日目。時計を戻しても増えない。増えたら true。 */
export function refreshTickets(p, now = Date.now()) {
  const t = ensureTickets(p);
  if (!t) return false;
  const d = dayNo(now) - dayNo(p.econ.startAt || now) + 1, before = t.low + t.mid + t.high;
  if (d > t.lowDay) { t.low = Math.min(TICKET.low.cap, t.low + (d - t.lowDay)); t.lowDay = d; }
  if (d > t.midDay) { t.mid = Math.min(TICKET.mid.cap, t.mid + Math.floor(d / 3) - Math.floor(t.midDay / 3)); t.midDay = d; }
  while (t.highWait > 0 && t.high < TICKET.high.cap) { t.high++; t.highWait--; }
  return t.low + t.mid + t.high !== before;
}
/** 緊急支給: 現金と倉庫の売値を足しても装備をそろえられず、初級チケットも無い時に、1日1枚。渡したら true。
 *  貸し出し装備なので売れない。拾った品は自分の物になる。 */
export function emergencyTicket(p, now = Date.now()) {
  const t = ensureTickets(p);
  if (!t || t.low > 0 || !(p.money < KIT_COST) || dayNo(now) <= (t.aidDay || 0)) return false;
  // 倉庫・箱・装備中・ポケット・金庫を全部数える（品を移して装備が無いふりをしても券は出ない）
  const worth = (it) => (it ? (sellValue(it) || 0) + (it.grid?.items || []).reduce((a, x) => a + worth(x), 0) : 0);
  const held = [...(p.stash?.items || []), ...(p.boxes || []), ...Object.values(p.equip || {}), ...(p.pockets?.items || []), ...(p.secure?.items || [])];
  if (p.money + held.reduce((a, it) => a + worth(it), 0) >= KIT_COST) return false;
  t.low = 1; t.aidDay = dayNo(now);
  return true;
}
/** 週間依頼を全部終えた週に1枚。満杯なら受け取り待ち。 */
export function grantHigh(p, week) {
  const t = ensureTickets(p);
  if (!t || t.weeks.includes(week)) return false;
  t.weeks = [...t.weeks.slice(-7), week];
  if (t.high < TICKET.high.cap) t.high++; else t.highWait++;
  return true;
}
/** 指定の実績（白金・紅）の解除ごとに上級を1枚。満杯なら受け取り待ち。 */
export function grantHighBonus(p) {
  const t = ensureTickets(p);
  if (!t) return false;
  if (t.high < TICKET.high.cap) t.high++; else t.highWait++;
  return true;
}
/** 出撃が確定した時だけ呼ぶ。 */
export function useTicket(p, kind) {
  const t = ensureTickets(p);
  if (!t || !(t[kind] > 0)) return false;
  t[kind]--;
  return true;
}

// ---------------------------------------------------------------- 貸し出し装備
const KITS = {
  low: { primary: ['w_vk5', 'md_reddot'], secondary: ['w_px9'], armor: ['ar_police'], helmet: ['hm_ball'], rig: ['rig_chest'], backpack: ['bp_tac'], use: [['a_9ap', 120], ['m_kit', 1], ['m_band', 2], ['m_pain', 1]] },
  mid: { primary: ['w_vector', 'md_holo', 'md_supp9'], secondary: ['w_px9'], armor: ['ar_samurai'], helmet: ['hm_fast'], rig: ['rig_spider'], backpack: ['bp_carbon'], use: [['a_9ss', 150], ['m_kit', 1], ['m_surg', 1], ['m_band', 2], ['m_pain', 1]] },
  high: { primary: ['w_hk416', 'md_lpvo6', 'md_supp556', 'md_mag556_40'], secondary: ['w_px9'], armor: ['ar_asura'], helmet: ['hm_maska'], rig: ['rig_spider'], backpack: ['bp_frame'], use: [['a_556m', 180], ['m_kit3', 1], ['m_surg2', 1], ['m_band3', 1], ['m_pain3', 1]] },
};
/** 貸した弾は別の ID にする。弾は分割・結合・抜き差しで印（loan）が落ちるので、ID で見分ける。
 *  列挙されない（図鑑・店・抽選の一覧には出ない）。 */
export function loanAmmo(base) {
  const id = 'loan_' + base, d = ITEMS[base];
  if (!ITEMS[id]) Object.defineProperty(ITEMS, id, { value: { ...d, name: `${d.name}（貸与）`, short: `${d.short || d.name}貸与`, noTrade: true, loanOnly: true, base }, enumerable: false, configurable: true });
  return id;
}
const SECOND_AMMO = 'a_9fmj';
// 保存データに貸し弾が残っていても読み込めるよう、起動時に登録しておく
for (const K of Object.values(KITS)) for (const [id] of [...K.use, [SECOND_AMMO]]) if (ITEMS[id]?.type === 'ammo') loanAmmo(id);
export const isLoan = (it) => !!it && (!!it.loan || !!ITEMS[it.id]?.loanOnly);
const tag = (it, id) => { it.loan = id; for (const m of Object.values(it.mods || {})) if (m) tag(m, id); for (const x of it.grid?.items || []) tag(x, id); };

export function makeLoanKit(kind, loanId) {
  const K = KITS[kind], equip = {}, pockets = new Grid(5, 1);
  for (const s of SLOTS) {
    if (!K[s]) continue;
    const [id, ...mods] = K[s], d = ITEMS[id];
    const it = newItem(id, d.type === 'weapon' ? { loaded: d.mag, ammoType: loanAmmo(s === 'secondary' ? SECOND_AMMO : K.use[0][0]) } : undefined);
    for (const m of mods) attachMod(it, newItem(m));
    equip[s] = it;
  }
  const grids = () => [equip.rig?.grid, pockets, equip.backpack?.grid].filter(Boolean);
  for (const [base, n] of K.use) {
    const id = ITEMS[base].type === 'ammo' ? loanAmmo(base) : base;
    const d = ITEMS[id], stacks = d.stack ? [] : Array.from({ length: n }, () => newItem(id));
    if (d.stack) for (let left = n; left > 0; left -= d.stack) stacks.push(newItem(id, { count: Math.min(d.stack, left) }));
    for (const it of stacks) grids().some((g) => g.autoAdd(it));
  }
  for (const it of [...Object.values(equip), ...pockets.items]) tag(it, loanId);
  return { equip, pockets };
}

/** 自分の品から、付いている貸し部品と、弾倉の貸し弾だけを抜く（自分の弾は残す）。 */
function clean(it) {
  for (const [k, m] of Object.entries(it.mods || {})) { if (isLoan(m)) delete it.mods[k]; else if (m) clean(m); }
  if (!it.ammoType) return;
  const all = roundsOf(it), own = all.filter((r) => !ITEMS[r.id]?.loanOnly);
  if (own.length !== all.length) {
    it.loaded = own.reduce((n, r) => n + r.n, 0);
    if (own.length > 1) it.under = own.slice(0, -1); else delete it.under;
    if (own.length) it.ammoType = own[own.length - 1].id;
  }
  if (ITEMS[it.ammoType]?.loanOnly) it.ammoType = ITEMS[it.ammoType].base;
}
/** 1つの品を仕分ける。貸し出しなら中身・付け足した自分の部品・自分の弾を out に取り出して false、自分の品なら掃除して true。 */
function sift(it, out) {
  if (isLoan(it)) {
    const mine = [...(it.grid?.items || [])];
    for (const x of mine) { it.grid.remove(x); if (sift(x, out)) out.push(x); }
    for (const m of Object.values(it.mods || {})) if (m && sift(m, out)) out.push(m);
    if (it.ammoType) for (const r of roundsOf(it)) if (!ITEMS[r.id]?.loanOnly) out.push(...newStacks(r.id, r.n));
    return false;
  }
  clean(it); stripGrid(it.grid, out);
  return true;
}
/** grid から貸した品を取り除く。 */
function stripGrid(g, out) {
  if (!g) return;
  for (const it of [...g.items]) if (!sift(it, out)) g.remove(it);
}

const holdOf = (p) => { const equip = {}; for (const s of SLOTS) equip[s] = serializeItem(p.equip[s]); return { equip, pockets: p.pockets.toJSON(), secure: p.secure.toJSON(), policy: ensureIns(p).policy ?? null }; };
const clearHold = () => { try { localStorage.removeItem(HOLD_KEY); } catch (e) { /* */ } };

/** 自分の装備を預けて貸し出し装備に替える。書けなければ false。 */
export function beginTicket(game, kind, want) {
  const p = game.profile;
  if (!(ensureTickets(p)?.[kind] > 0)) return false;
  try { if (p.save() === false) return false; localStorage.setItem(HOLD_KEY, JSON.stringify(holdOf(p))); } catch (e) { console.error(e); return false; }
  const held = { equip: { ...p.equip }, pockets: p.pockets, policy: ensureIns(p).policy ?? null };
  const id = `loan-${Date.now().toString(36)}`, kit = makeLoanKit(kind, id);
  for (const s of SLOTS) p.equip[s] = kit.equip[s] || null;
  p.pockets = kit.pockets;
  ensureIns(p).policy = null;   // 貸した品は保険の対象外
  game.ticketRun = { kind, tier: ticketTier(kind, want), held, id };
  return true;
}

/** 出撃の終わり（または中止）。貸した品を全部取り上げ、拾った品は倉庫へ、自分の装備を戻す。 */
export function settleTicket(game) {
  const run = game.ticketRun, p = game.profile;
  if (!run) return null;
  const found = [], worn = [];
  for (const s of SLOTS) {
    const it = p.equip[s];
    if (it && sift(it, found)) worn.push(it);
    p.equip[s] = null;
  }
  stripGrid(p.pockets, found); found.push(...p.pockets.items);
  stripGrid(p.secure, found); stripGrid(p.keys, found);
  for (const s of SLOTS) p.equip[s] = run.held.equip[s] || null;
  p.pockets = run.held.pockets;
  ensureIns(p).policy = run.held.policy;
  let mailed = 0;
  const keep = [...worn, ...found];
  for (const it of keep) { it.x = 0; it.y = 0; it.rot = false; if (!p.stash.autoAdd(it)) { mailPush(p, it, 'scav'); mailed++; } }
  game.ticketRun = null;
  p.save(); clearHold();
  return { moved: keep.length, mailed };
}

/** 起動時: 出撃の途中で閉じられた場合に自分の装備を戻す。チケットは戻さない。 */
export function ticketRecover(p) {
  try {
    const raw = localStorage.getItem(HOLD_KEY);
    if (!raw) return p;
    const h = JSON.parse(raw);
    for (const s of SLOTS) p.equip[s] = deserializeItem(h.equip?.[s]);
    p.pockets = Grid.fromJSON(h.pockets);
    const sec = Grid.fromJSON(h.secure); p.secure.items = sec.items;
    ensureIns(p).policy = h.policy ?? null;
    p.save(); clearHold();
  } catch (e) { console.error(e); }
  return p;
}
