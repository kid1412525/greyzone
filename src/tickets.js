// ============================================================
// GREYZONE — 無料出撃チケットと貸し出し装備（経済アップデート E10、docs/economy/plan.md 9章）。
// 状態は profile.econ.ticket。貸した品には loan を付け、出撃が終わったら全部取り上げる（売る道が無い）。
// 自分の装備は別に預かって、終わったら戻す（読み込み直しても戻る）。
// ============================================================
import { Grid, SLOTS, newItem, serializeItem, deserializeItem } from './inventory.js';
import { ITEMS } from './items.js';
import { attachMod } from './mods.js';
import { saveKey } from './econ-save.js';
import { ensureIns } from './insurance.js';
import { mailPush } from './base.js';

export const TICKET = {
  low: { name: '初級チケット', tier: 'normal', cap: 5 },
  mid: { name: '中級チケット', tier: 'kimitsu', cap: 3 },
  high: { name: '上級チケット', tier: 'gokuhi', cap: 2 },
};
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
/** 週間依頼を全部終えた週に1枚。満杯なら受け取り待ち。 */
export function grantHigh(p, week) {
  const t = ensureTickets(p);
  if (!t || t.weeks.includes(week)) return false;
  t.weeks = [...t.weeks.slice(-7), week];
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
const tag = (it, id) => { it.loan = id; for (const m of Object.values(it.mods || {})) if (m) tag(m, id); for (const x of it.grid?.items || []) tag(x, id); };

export function makeLoanKit(kind, loanId) {
  const K = KITS[kind], equip = {}, pockets = new Grid(5, 1);
  for (const s of SLOTS) {
    if (!K[s]) continue;
    const [id, ...mods] = K[s], d = ITEMS[id];
    const it = newItem(id, d.type === 'weapon' ? { loaded: d.mag, ammoType: s === 'secondary' ? 'a_9fmj' : K.use[0][0] } : undefined);
    for (const m of mods) attachMod(it, newItem(m));
    equip[s] = it;
  }
  const grids = () => [equip.rig?.grid, pockets, equip.backpack?.grid].filter(Boolean);
  for (const [id, n] of K.use) {
    const d = ITEMS[id], stacks = d.stack ? [] : Array.from({ length: n }, () => newItem(id));
    if (d.stack) for (let left = n; left > 0; left -= d.stack) stacks.push(newItem(id, { count: Math.min(d.stack, left) }));
    for (const it of stacks) grids().some((g) => g.autoAdd(it));
  }
  for (const it of [...Object.values(equip), ...pockets.items]) tag(it, loanId);
  return { equip, pockets };
}

/** 貸した品を grid から取り除く。中に入れた自分の拾い物は out に移す。 */
function stripGrid(g, out) {
  if (!g) return;
  for (const it of [...g.items]) {
    if (it.grid) stripGrid(it.grid, out);
    if (it.loan) { for (const x of [...(it.grid?.items || [])]) { it.grid.remove(x); out.push(x); } g.remove(it); } else stripMods(it);
  }
}
const stripMods = (it) => { for (const [k, m] of Object.entries(it.mods || {})) if (m?.loan) delete it.mods[k]; };

/** 積み重ねを分けたり弾倉から抜いたりすると印が消えるので、貸した数と同じだけ同じ品を引く。 */
function takeBack(kind, items) {
  const K = KITS[kind], owe = new Map();
  for (const [id, n] of K.use) if (ITEMS[id].stack) owe.set(id, n);
  for (const s of ['primary', 'secondary']) if (K[s]) { const a = s === 'secondary' ? 'a_9fmj' : K.use[0][0]; owe.set(a, (owe.get(a) || 0) + ITEMS[K[s][0]].mag); }
  return items.filter((it) => {
    const n = owe.get(it.id);
    if (!n) return true;
    const cut = Math.min(n, it.count || 1); owe.set(it.id, n - cut); it.count = (it.count || 1) - cut;
    return it.count > 0;
  });
}

const holdOf = (p) => { const equip = {}; for (const s of SLOTS) equip[s] = serializeItem(p.equip[s]); return { equip, pockets: p.pockets.toJSON(), secure: p.secure.toJSON(), policy: ensureIns(p).policy ?? null }; };
const clearHold = () => { try { localStorage.removeItem(HOLD_KEY); } catch (e) { /* */ } };

/** 自分の装備を預けて貸し出し装備に替える。書けなければ false。 */
export function beginTicket(game, kind) {
  const p = game.profile;
  if (!(ensureTickets(p)?.[kind] > 0)) return false;
  try { p.save(); localStorage.setItem(HOLD_KEY, JSON.stringify(holdOf(p))); } catch (e) { console.error(e); return false; }
  const held = { equip: { ...p.equip }, pockets: p.pockets, policy: ensureIns(p).policy ?? null };
  const id = `loan-${Date.now().toString(36)}`, kit = makeLoanKit(kind, id);
  for (const s of SLOTS) p.equip[s] = kit.equip[s] || null;
  p.pockets = kit.pockets;
  ensureIns(p).policy = null;   // 貸した品は保険の対象外
  game.ticketRun = { kind, tier: TICKET[kind].tier, held, id };
  return true;
}

/** 出撃の終わり（または中止）。貸した品を全部取り上げ、拾った品は倉庫へ、自分の装備を戻す。 */
export function settleTicket(game) {
  const run = game.ticketRun, p = game.profile;
  if (!run) return null;
  const found = [], worn = [];
  for (const s of SLOTS) {
    const it = p.equip[s];
    if (!it) continue;
    if (it.grid) stripGrid(it.grid, found);
    if (it.loan) { for (const x of [...(it.grid?.items || [])]) { it.grid.remove(x); found.push(x); } } else { stripMods(it); worn.push(it); }
    p.equip[s] = null;
  }
  stripGrid(p.pockets, found); found.push(...p.pockets.items);
  stripGrid(p.secure, found); stripGrid(p.keys, found);
  for (const s of SLOTS) p.equip[s] = run.held.equip[s] || null;
  p.pockets = run.held.pockets;
  ensureIns(p).policy = run.held.policy;
  let mailed = 0;
  const keep = takeBack(run.kind, [...worn, ...found]);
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
