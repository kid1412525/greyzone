// ============================================================
// GREYZONE — gear insurance ("保険").
// Before deploying the player may insure equipped weapons / armor /
// helmet / rig / backpack for a fee. After a failed raid (death, MIA)
// every insured item that did not come home is rolled against the return chance; returned items arrive in the base mailbox
// either after the next raid or immediately (comms room).
// Rules:
//  - Returned in the condition at deploy time, WITH attached weapon mods,
//    but WITHOUT loaded ammo and WITHOUT backpack/rig contents.
//  - Coverage is for one raid only (pay again each deploy).
//  - Items picked up during the raid are never insured.
//  - Extracted alive: whatever was dropped or swapped out stays in the raid (no claim).
// State: profile.insurance = { auto:{slot:bool}, policy, claims:[] } (plain JSON).
// ============================================================
import { spend } from './econ-funds.js';
import { def } from './items.js';
import { SLOTS, itemValue, serializeItem, deserializeItem } from './inventory.js';
import { baseLevel, mailPush, medbayAfterRaid, syncBase } from './base.js';
import { isMasterGun, masterBasis, MASTER_FEE, MASTER_CHANCE, MASTER_DELAY } from './master-loot.js';   // MASTER CUSTOM の完成品は別の条件（公開後だけ）

// Policies are only honoured within the browser session that bought them:
// a page reload mid-raid restores the pre-raid save (gear intact), so a stale
// policy must never pay out.
// (kept on globalThis so duplicate module instances — e.g. dev hot reload — agree on it)
const SESSION = (globalThis.__gzInsSession ??= Math.random().toString(36).slice(2));

const FEE = [0.13, 0.13, 0.13, 0.13, 0.13, 0.13];   // 保険料は固定
const CHANCE = [0.40, 0.42, 0.44, 0.46, 0.48, 0.50];
const DELAY = [1, 0, 0, 0, 0, 0];         // raids until the claim reaches the mailbox

export function ensureIns(p) {
  let s = p.insurance;
  if (!s || typeof s !== 'object') s = p.insurance = {};
  if (!s.auto || typeof s.auto !== 'object') s.auto = {};
  if (!Array.isArray(s.claims)) s.claims = [];
  s.policy ??= null;
  return s;
}

export function insTerms(p) {
  const lv = baseLevel(p, 'intel');
  return { fee: FEE[lv] ?? FEE[0], chance: CHANCE[lv] ?? CHANCE[0], delay: DELAY[lv] ?? 1 };
}

/** Insured snapshot of an equipped item: same item, no loaded ammo, empty container. */
function snapshot(it) {
  const o = serializeItem(it);
  if (o.loaded !== undefined) o.loaded = 0;
  if (o.grid) o.grid = { ...o.grid, items: [] };
  delete o.ins;
  return o;
}

/** Value covered by insurance (item + attached mods; no ammo, no container contents). */
export function insuredValue(it) {
  if (isMasterGun(it)) return masterBasis(it);
  const s = deserializeItem(snapshot(it));
  return s ? itemValue(s) : 0;
}
export function insFee(p, it) { return Math.max(100, Math.round(insuredValue(it) * insTermsFor(p, it).fee / 10) * 10); }
/** その品の条件。MASTER CUSTOM: 保険料20%・返還65%・2出撃後 */
export function insTermsFor(p, it) { const T = insTerms(p); return isMasterGun(it) ? { ...T, fee: MASTER_FEE, chance: MASTER_CHANCE, delay: MASTER_DELAY, master: true } : T; }

/** Insurable equipped slots for the deploy dialog. */
export function insurableSlots(p) {
  return SLOTS.filter((s) => p.equip[s]).map((s) => ({ slot: s, item: p.equip[s], fee: insFee(p, p.equip[s]), value: insuredValue(p.equip[s]) }));
}

/** 完成品の控えは部品を写しで持つ（出撃中に外した部品が控えから消えたり、戻って二重にならないように） */
function policyEntry(r) {
  const e = { uid: r.item.uid, slot: r.slot, snap: snapshot(r.item) };
  if (isMasterGun(r.item)) { e.master = true; e.snap = JSON.parse(JSON.stringify(e.snap)); }
  return e;
}

/** Buy coverage for `slots` (called at deploy). Returns the fee charged or -1 when funds are short. */
export function buyPolicy(p, slots) {
  const s = ensureIns(p);
  const rows = insurableSlots(p).filter((r) => slots.includes(r.slot));
  const total = rows.reduce((a, r) => a + r.fee, 0);
  for (const sl of SLOTS) if (p.equip[sl]) s.auto[sl] = slots.includes(sl);
  if (!rows.length) { s.policy = null; return 0; }
  if (p.money < total) return -1;
  spend(p, total, 'insurance');
  s.policy = { token: SESSION, t: Date.now(), items: rows.map((r) => policyEntry(r)) };
  return total;
}

/**
 * Settle the active policy after a raid. `carried` = items the player still owns
 * from the raid (after gear loss). Returns a summary for the result screen.
 */
export function settleInsurance(p, carried, status) {
  const s = ensureIns(p);
  const terms = insTerms(p);
  const out = { returned: [], lost: [], queued: [], arrived: [], late: [] };   // late = 今回手元に戻った品（収支の「保険の後着」）
  // 1) older claims tick down one raid and may arrive now
  for (const c of s.claims) c.left = (c.left | 0) - 1;
  for (const c of s.claims.filter((c) => c.left <= 0)) {
    const it = deserializeItem(c.item);
    if (it) { mailPush(p, it, 'ins'); out.arrived.push(it.id); out.late.push(it); }
  }
  s.claims = s.claims.filter((c) => c.left > 0);
  // 2) the policy for this raid
  const pol = s.policy;
  s.policy = null;
  if (!pol || pol.token !== SESSION || status === 'survived') return out;   // extracted: missing gear was thrown away on purpose
  const have = new Set(carried.map((it) => it.uid));
  for (const it of carried) for (const m of Object.values(it.mods || {})) if (m) have.add(m.uid);
  for (const e of pol.items) {
    if (have.has(e.uid)) continue;                           // came home: nothing to claim
    // 完成品: 手元に残った専用品（外して持ち帰った分）は返さない（複製を防ぐ）
    if (e.master) for (const [k, m] of Object.entries(e.snap.mods || {})) if (m && have.has(m.uid)) delete e.snap.mods[k];
    const it = deserializeItem(e.snap);
    if (!it) continue;
    const delay = e.master ? MASTER_DELAY : terms.delay;
    if (Math.random() < (e.master ? MASTER_CHANCE : terms.chance)) {
      if (delay <= 0) { mailPush(p, it, 'ins'); out.returned.push(it.id); out.late.push(it); }
      else { s.claims.push({ item: serializeItem(it), left: delay, slot: e.slot }); out.queued.push(it.id); }
    } else out.lost.push(it.id);
  }
  return out;
}

/** Single post-raid hook for base + insurance (called from Game.endRaid after gear loss). */
export function afterRaid(p, status, carried) {
  let ins = null, med = [];
  try { ins = settleInsurance(p, carried, status); } catch (e) { console.error(e); }
  try { med = medbayAfterRaid(p); syncBase(p); } catch (e) { console.error(e); }
  return { status, ins, med };
}

export const itemName = (id) => def(id)?.name || id;
