// ============================================================
// GREYZONE — hideout facilities ("拠点"): upgradeable stations
// paid with money + barter loot from the stash, real-time build
// timers, a workbench crafting queue, a fund terminal that
// accrues credits over real time, and a mailbox that collects
// workbench output / medbay supplies / insurance returns.
// Pure logic (no DOM). All state lives in profile.base (plain JSON).
// ============================================================
import { earn, spend } from './econ-funds.js';
import { ITEMS, def } from './items.js';
import { newStacks, serializeItem, deserializeItem } from './inventory.js';
import { stashGrids } from './stash-box.js';
import { hasLock } from './keycase.js';

const now = () => Date.now();
const MIN = 60000;

/**
 * Facility definitions. Each level: { money, items:[[id,n]], req:{fac:lv}, time (seconds), eff (effect text) }.
 */
export const FACILITIES = [
  {
    id: 'gen', name: '発電機', en: 'GENERATOR', glyph: 'gen',
    desc: '拠点の電源。多くの施設はこれがなければ動かない。',
    levels: [
      { money: 25000, items: [['l_wire', 1], ['l_fuse', 1]], req: {}, time: 20, eff: '電力供給開始 — 作業台・資金端末・通信室が建設可能に' },
      { money: 90000, items: [['l_fuse', 2], ['l_wire', 2], ['l_battery', 1]], req: {}, time: 120, eff: '高出力化 — 上位施設（Lv2）が建設可能に' },
      { money: 220000, items: [['l_fuel', 2], ['l_circuit', 2], ['l_battery', 1]], req: { bench: 1 }, time: 300, eff: '安定化電源 — 製作時間 −25%・資金端末の生産 +25%' },
      { money: 450000, items: [['l_fuel', 3], ['l_circuit', 3], ['l_motor', 1]], req: { bench: 2 }, time: 900, eff: '大容量発電 — 製作時間 −35%・資金端末の生産 +40%' },
      { money: 900000, items: [['l_powerbank', 2], ['l_circuit', 4], ['l_chip', 1]], req: { bench: 3 }, time: 1800, eff: '独立電源網 — 製作時間 −45%・資金端末の生産 +60%' },
    ],
  },
  {
    id: 'stash', name: '倉庫拡張', en: 'STORAGE', glyph: 'stash',
    desc: '倉庫の棚を増設し、保管スペースを広げる。',
    levels: [
      { money: 300000, items: [['l_bolts', 2], ['l_tape', 1]], req: {}, time: 30, eff: '倉庫 10×75（+30行）' },
      { money: 1000000, items: [['l_bolts', 4], ['l_tape', 2], ['l_tools', 1]], req: { gen: 1 }, time: 180, eff: '倉庫 10×115（+40行）' },
      { money: 3000000, items: [['l_tools', 2], ['l_tape', 3], ['l_battery', 1]], req: { gen: 2 }, time: 480, eff: '倉庫 10×170（+55行）' },
      { money: 8000000, items: [['l_tools', 3], ['l_tape', 4], ['l_drill', 1]], req: { gen: 3 }, time: 900, eff: '倉庫 10×230（+60行）' },
      { money: 20000000, items: [['l_tools', 4], ['l_motor', 2], ['l_cord', 2]], req: { gen: 4 }, time: 1800, eff: '倉庫 10×300（+70行）' },
    ],
  },
  {
    id: 'med', name: '医務室', en: 'MEDBAY', glyph: 'med',
    desc: '簡易の医療設備。出撃のたびに医薬品を受取ボックスへ支給する。',
    levels: [
      { money: 35000, items: [['l_tape', 1], ['m_band', 2]], req: {}, time: 30, eff: '出撃ごとに 包帯×1 を支給' },
      { money: 120000, items: [['m_kit', 1], ['l_circuit', 1], ['l_tape', 2]], req: { gen: 1 }, time: 180, eff: '支給：包帯＋鎮痛剤 · 作業台で外科キットが製作可能に' },
      { money: 280000, items: [['l_scanner', 1], ['l_circuit', 2]], req: { gen: 2 }, time: 420, eff: '支給：応急キット＋包帯＋鎮痛剤' },
      { money: 600000, items: [['l_scanner', 1], ['l_ampoule', 2], ['l_circuit', 2]], req: { gen: 3 }, time: 900, eff: '支給：応急キット＋包帯×2＋鎮痛剤＋糖質ジェル' },
      { money: 1200000, items: [['l_defib', 1], ['l_ampoule', 2], ['l_scanner', 1]], req: { gen: 4 }, time: 1800, eff: '支給：外科キット＋応急キット＋包帯×2＋鎮痛剤' },
    ],
  },
  {
    id: 'bench', name: '作業台', en: 'WORKBENCH', glyph: 'bench',
    desc: 'ガラクタから弾薬・医薬品・アタッチメントを製作する。製作は実時間で進む。',
    levels: [
      { money: 50000, items: [['l_tools', 1], ['l_bolts', 2]], req: { gen: 1 }, time: 40, eff: '基本弾薬・包帯を製作' },
      { money: 160000, items: [['l_tools', 2], ['l_wire', 2], ['l_circuit', 1]], req: { gen: 2 }, time: 240, eff: '徹甲弾・医薬品・サプレッサーを製作' },
      { money: 350000, items: [['l_tools', 3], ['l_hdd', 1], ['l_circuit', 2]], req: { gen: 2, med: 1 }, time: 480, eff: '光学機器・狙撃用徹甲弾を製作' },
      { money: 750000, items: [['l_tools', 3], ['l_motor', 1], ['l_drill', 1], ['l_circuit', 3]], req: { gen: 3 }, time: 1200, eff: '紫（極希少）の弾薬を製作' },
      { money: 1600000, items: [['l_tools', 4], ['l_ssd', 2], ['l_chip', 1], ['l_motor', 2]], req: { gen: 3 }, time: 2400, eff: '金（伝説）の弾薬を製作' },
    ],
  },
  {
    id: 'fund', name: '資金端末', en: 'FUND TERMINAL', glyph: 'fund',
    desc: '闇市場の自動取引端末。出撃中も放置中も実時間で資金を稼ぐ（上限あり）。',
    levels: [
      { money: 90000, items: [['l_circuit', 2], ['l_wire', 2], ['l_hdd', 1]], req: { gen: 1 }, time: 60, eff: '₵50/分 を生産（日に最大 ₵100,000）' },
      { money: 240000, items: [['l_hdd', 2], ['l_circuit', 3]], req: { gen: 2 }, time: 300, eff: '₵100/分 を生産（日に最大 ₵100,000）' },
      { money: 500000, items: [['l_gpu', 1], ['l_hdd', 2]], req: { gen: 3 }, time: 600, eff: '₵200/分 を生産（日に最大 ₵100,000 に早く届く）' },
      { money: 1000000, items: [['l_gpu', 2], ['l_ssd', 2]], req: { gen: 4 }, time: 1200, eff: '₵350/分 を生産（日に最大 ₵100,000 に早く届く）' },
      { money: 2000000, items: [['l_gpu', 3], ['l_chip', 1], ['l_ram', 2]], req: { gen: 5 }, time: 2400, eff: '₵500/分 を生産（日に最大 ₵100,000 に早く届く）' },
    ],
  },
  {
    id: 'intel', name: '通信室', en: 'COMMS ROOM', glyph: 'intel',
    desc: '保険業者との回線。保険の条件が良くなる。',
    levels: [
      { money: 70000, items: [['l_radio', 1], ['l_wire', 2]], req: { gen: 1 }, time: 60, eff: '保険返却が即時に · 返却率 42%' },
      { money: 220000, items: [['l_docs', 1], ['l_circuit', 2], ['l_radio', 1]], req: { gen: 2 }, time: 300, eff: '返却率 55% · 保険料 7.8%' },
      { money: 350000, items: [['l_radio', 2], ['l_docs', 1], ['l_circuit', 2]], req: { gen: 2 }, time: 600, eff: '返却率 60% · 保険料 6.5%' },
      { money: 700000, items: [['l_satphone', 1], ['l_circuit', 3]], req: { gen: 3 }, time: 1200, eff: '返却率 65% · 保険料 5.2%' },
      { money: 1300000, items: [['l_satphone', 1], ['l_chip', 1], ['l_ledger', 2]], req: { gen: 4 }, time: 2400, eff: '返却率 70% · 保険料 3.9%' },
    ],
  },
  {
    id: 'repair', name: '修理台', en: 'REPAIR BENCH', glyph: 'repair',
    desc: 'ボディアーマー・ヘルメットを拠点で修理する台。修理キットはマッチ中専用、拠点での修理はここで行う。',
    levels: [
      { money: 45000, items: [['l_tools', 1], ['l_bolts', 2]], req: { gen: 1 }, time: 40, eff: '倉庫で防具を修理できる（修理で最大耐久 −10%）' },
      { money: 140000, items: [['l_tools', 2], ['l_tape', 2], ['l_wire', 1]], req: { gen: 2 }, time: 240, eff: '修理費 −30% · 最大耐久の減少 −6%' },
      { money: 320000, items: [['l_tools', 3], ['l_circuit', 2]], req: { gen: 2, bench: 2 }, time: 480, eff: '修理費 −50% · 最大耐久の減少 −3%' },
      { money: 600000, items: [['l_tools', 3], ['l_drill', 1], ['l_circuit', 2]], req: { gen: 3, bench: 3 }, time: 900, eff: '修理費 −60% · 最大耐久の減少 −1.5%' },
      { money: 1100000, items: [['l_tools', 4], ['l_motor', 1], ['l_pliers', 2]], req: { gen: 3, bench: 4 }, time: 1800, eff: '修理費 −70% · 最大耐久が減らない' },
    ],
  },
  {
    id: 'gym', name: 'トレーニング室', en: 'GYM', glyph: 'gym',
    desc: '筋力を鍛える設備。重いアーマー・ヘルメット・バックパックによる移動速度低下を受けにくくなる。',
    levels: [
      { money: 60000, items: [['l_bolts', 3], ['l_tape', 1]], req: {}, time: 60, eff: '装備による移動速度低下 −20%' },
      { money: 180000, items: [['l_bolts', 4], ['l_battery', 1], ['l_tape', 2]], req: { gen: 1 }, time: 300, eff: '装備による移動速度低下 −40%' },
      { money: 420000, items: [['l_tools', 2], ['l_battery', 2], ['l_fuel', 1]], req: { gen: 2 }, time: 600, eff: '装備による移動速度低下 −60%' },
      { money: 600000, items: [['l_tools', 2], ['l_battery', 2], ['l_motor', 1]], req: { gen: 3 }, time: 900, eff: '装備による移動速度低下 −70%' },
      { money: 1100000, items: [['l_tools', 3], ['l_motor', 2], ['l_powerbank', 2]], req: { gen: 4 }, time: 1800, eff: '装備による移動速度低下 −80%' },
    ],
  },
];
export const FAC = Object.fromEntries(FACILITIES.map((f) => [f.id, f]));
/** トレーニング室: share of gear movement penalties that is ignored. */
export const gymRelief = (p) => [0, 0.2, 0.4, 0.6, 0.7, 0.8][baseLevel(p, 'gym')] || 0;

/** Workbench recipes. lv = workbench level required; req = extra facility requirements. time in minutes. */
export const RECIPES = [
  { id: 'r_9fmj', lv: 1, out: ['a_9fmj', 60], items: [['l_bolts', 1], ['l_fuse', 1]], time: 3 },
  { id: 'r_band', lv: 1, out: ['m_band', 2], items: [['l_tape', 1]], time: 2 },
  { id: 'r_556', lv: 1, out: ['a_556fmj', 60], items: [['l_bolts', 2], ['l_wire', 1]], time: 4 },
  { id: 'r_slug', lv: 1, out: ['a_12slug', 20], items: [['l_bolts', 1], ['l_wire', 1]], time: 3 },
  { id: 'r_kit', lv: 2, out: ['m_kit', 1], items: [['m_band', 2], ['l_tape', 1]], req: { med: 1 }, time: 5 },
  { id: 'r_556ap', lv: 2, out: ['a_556ap', 60], items: [['l_bolts', 3], ['l_fuse', 2], ['l_tools', 1]], time: 8 },
  { id: 'r_762ap', lv: 2, out: ['a_762ap', 40], items: [['l_bolts', 3], ['l_circuit', 1], ['l_tools', 1]], time: 8 },
  { id: 'r_supp9', lv: 2, out: ['md_supp9', 1], items: [['l_tools', 1], ['l_tape', 1], ['l_bolts', 2]], time: 10 },
  { id: 'r_surg', lv: 2, out: ['m_surg', 1], items: [['m_kit', 1], ['l_tape', 2], ['l_tools', 1]], req: { med: 2 }, time: 10 },
  { id: 'r_84ap', lv: 3, out: ['a_84ap', 30], items: [['l_bolts', 4], ['l_circuit', 2], ['l_tools', 1]], time: 12 },
  { id: 'r_4x', lv: 3, out: ['md_4x', 1], items: [['l_lens', 1], ['l_tools', 1], ['l_circuit', 1]], time: 12 },
  { id: 'r_supp556', lv: 3, out: ['md_supp556', 1], items: [['l_tools', 2], ['l_tape', 2], ['l_bolts', 2]], time: 15 },
  { id: 'r_8x', lv: 3, out: ['md_8x', 1], items: [['l_lens', 2], ['l_circuit', 2]], time: 15 },
  { id: 'r_47fmj', lv: 3, out: ['a_47fmj', 60], items: [['l_bolts', 3], ['l_fuse', 2], ['l_tools', 1]], time: 12 },
  // Lv4 — 紫（極希少）弾薬: long jobs (30–45 min)
  { id: 'r_9ss', lv: 4, out: ['a_9ss', 40], items: [['l_bolts', 3], ['l_fuse', 2], ['l_tools', 1]], time: 30 },
  { id: 'r_12sabot', lv: 4, out: ['a_12sabot', 40], items: [['l_bolts', 3], ['l_tube', 1], ['l_tools', 1]], time: 30 },
  { id: 'r_11sc', lv: 4, out: ['a_11sc', 40], items: [['l_bolts', 3], ['l_wire', 2], ['l_tools', 1]], time: 35 },
  { id: 'r_556m', lv: 4, out: ['a_556m', 40], items: [['l_bolts', 4], ['l_circuit', 1], ['l_tools', 1]], time: 40 },
  { id: 'r_762m', lv: 4, out: ['a_762m', 40], items: [['l_bolts', 4], ['l_circuit', 2], ['l_tools', 1]], time: 45 },
  { id: 'r_68fmj', lv: 4, out: ['a_68fmj', 40], items: [['l_bolts', 4], ['l_circuit', 2], ['l_fuse', 2]], time: 45 },
  { id: 'r_47ap', lv: 4, out: ['a_47ap', 40], items: [['l_bolts', 4], ['l_circuit', 1], ['l_fuse', 2]], time: 35 },
  // Lv5 — 金（伝説）弾薬: about an hour or more
  { id: 'r_9g', lv: 5, out: ['a_9g', 40], items: [['l_bolts', 5], ['l_circuit', 2], ['l_tools', 1]], time: 50 },
  { id: 'r_556g', lv: 5, out: ['a_556g', 40], items: [['l_bolts', 5], ['l_circuit', 2], ['l_tools', 1]], time: 55 },
  { id: 'r_762g', lv: 5, out: ['a_762g', 30], items: [['l_bolts', 5], ['l_circuit', 2], ['l_tools', 1]], time: 60 },
  { id: 'r_11g', lv: 5, out: ['a_11g', 30], items: [['l_bolts', 5], ['l_circuit', 2], ['l_tools', 1]], time: 50 },
  { id: 'r_12apz', lv: 5, out: ['a_12apz', 30], items: [['l_bolts', 5], ['l_circuit', 2], ['l_tools', 1]], time: 50 },
  { id: 'r_84g', lv: 5, out: ['a_84g', 20], items: [['l_bolts', 5], ['l_circuit', 2], ['l_tools', 1]], time: 70 },
  { id: 'r_68g', lv: 5, out: ['a_68g', 30], items: [['l_bolts', 5], ['l_circuit', 2], ['l_tools', 1]], time: 60 },
  { id: 'r_47g', lv: 5, out: ['a_47g', 30], items: [['l_bolts', 5], ['l_circuit', 2], ['l_tools', 1]], time: 55 },
  { id: 'r_68hyb', lv: 5, out: ['a_68hyb', 15], items: [['l_bolts', 6], ['l_circuit', 3], ['l_ram', 1], ['l_tools', 1]], time: 60 },
  { id: 'r_84hyb', lv: 5, out: ['a_84hyb', 10], items: [['l_bolts', 6], ['l_circuit', 3], ['l_ssd', 1], ['l_tools', 2]], time: 90 },
  { id: 'r_47hyb', lv: 5, out: ['a_47hyb', 15], items: [['l_bolts', 6], ['l_circuit', 3], ['l_ram', 1], ['l_tools', 1]], time: 60 },
];
export const RECIPE = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

const STASH_ROWS = [45, 75, 115, 170, 230, 300];   // ×2.5 (was 18/30/46/68); saves grow on load (stash-box-gift.js)
export const FUND_DAY_CAP = 100000;        // 全部の補正を足した1日の最大
export const FUND_BANK_CAP = FUND_DAY_CAP * 3;   // 受け取らずに貯められる分
const FUND = [null, { rate: 50 }, { rate: 100 }, { rate: 200 }, { rate: 350 }, { rate: 500 }];
const MED_SUPPLY = [[], [['m_band', 1]], [['m_band', 1], ['m_pain', 1]], [['m_kit', 1], ['m_band', 1], ['m_pain', 1]],
  [['m_kit', 1], ['m_band', 2], ['m_pain', 1], ['m_gel', 1]], [['m_surg', 1], ['m_kit', 1], ['m_band', 2], ['m_pain', 1]]];
const MAIL_CAP = 60;

// ------------------------------------------------------------ state
/** Normalise profile.base (old saves / new profiles have none). */
export function ensureBase(p) {
  let b = p.base;
  if (!b || typeof b !== 'object') b = p.base = {};
  if (!b.lv || typeof b.lv !== 'object') b.lv = {};
  for (const f of FACILITIES) b.lv[f.id] = Math.max(0, Math.min(f.levels.length, b.lv[f.id] | 0));
  if (b.build && !FAC[b.build.id]) b.build = null;
  if (b.craft && !RECIPE[b.craft.rid]) b.craft = null;
  b.build ??= null;
  b.craft ??= null;
  if (!Array.isArray(b.mail)) b.mail = [];
  b.fundBank = +b.fundBank || 0;
  b.fundT = +b.fundT || 0;
  const t = now();   // device clock set back: carry on from now instead of waiting for (or paying back) the difference
  for (const j of [b.build, b.craft]) if (j && j.start > t + 5000) { j.until -= j.start - t; j.start = t; }
  if (b.fundT > t) b.fundT = t;
  return b;
}

/** Finish timers that ran out (build / craft). Returns true if anything changed. */
export function syncBase(p) {
  const b = ensureBase(p);
  let changed = false;
  const t = now();
  if (b.build && t >= b.build.until) {
    const { id, lv } = b.build;
    b.build = null;
    if (id === 'fund') { b.fundBank = fundPending(p); b.fundT = t; }
    b.lv[id] = Math.max(b.lv[id], lv);
    if (id === 'fund' && !b.fundT) b.fundT = t;
    changed = true;
  }
  if (b.craft && t >= b.craft.until) {
    const r = RECIPE[b.craft.rid];
    b.craft = null;
    for (const it of newStacks(r.out[0], r.out[1])) mailPush(p, it, 'bench');   // ×2 of something that doesn't stack = two items
    changed = true;
  }
  applyStash(p);
  return changed;
}

/** Current level of a facility (0 = not built). */
export function baseLevel(p, id) {
  const b = ensureBase(p);
  if (b.build && now() >= b.build.until) syncBase(p);
  return b.lv[id] || 0;
}

/** Grow the stash grid to the storage facility's height (never shrinks; items keep their cells). */
export function applyStash(p) {
  const want = STASH_ROWS[p.base?.lv?.stash || 0] || 18;
  if (p.stash && p.stash.h < want) p.stash.h = want;
}
export const stashRowsAt = (lv) => STASH_ROWS[lv] || 18;

// ------------------------------------------------------------ stash materials
/** Walk every item in the stash and the installed storage boxes (including the contents of stored backpacks/rigs). */
function stashItems(p, fn) {
  const walk = (g) => { for (const it of [...g.items]) { fn(it, g); if (it.grid) walk(it.grid); } };
  for (const g of stashGrids(p)) walk(g);
}
const usable = (it) => { const d = def(it); return !hasLock(it) && !(d.type === 'med' && d.uses > 1 && it.uses < d.uses); };

/** How many of `id` the player has in the stash (stack counts; partially used meds don't count). */
export function haveCount(p, id) {
  let n = 0;
  stashItems(p, (it) => { if (it.id === id && usable(it)) n += def(it).stack ? it.count : 1; });
  return n;
}

function takeFromStash(p, id, n) {
  const pass = (pred) => stashItems(p, (it, g) => {
    if (n <= 0 || it.id !== id || !usable(it) || !pred(g)) return;
    if (def(it).stack) { const k = Math.min(n, it.count); it.count -= k; n -= k; if (it.count <= 0) g.remove(it); }
    else { g.remove(it); n--; }
  });
  pass((g) => g === p.stash);     // loose stash items first,
  pass(() => true);               // then the contents of stored containers
  return n <= 0;
}

/** Can the player pay the money + item list? */
export function canPay(p, money, items) {
  if (p.money < money) return false;
  return items.every(([id, n]) => haveCount(p, id) >= n);
}
function pay(p, money, items) {
  spend(p, money, 'base');
  for (const [id, n] of items) takeFromStash(p, id, n);
}

// ------------------------------------------------------------ building
/** Requirement check for the next level of facility `id`. */
export function nextLevelInfo(p, id) {
  const f = FAC[id];
  const b = ensureBase(p);
  const cur = baseLevel(p, id);
  const L = f.levels[cur];
  if (!L) return { max: true, cur };
  const req = Object.entries(L.req || {}).map(([fid, lv]) => ({ id: fid, lv, ok: baseLevel(p, fid) >= lv }));
  const items = L.items.map(([iid, n]) => ({ id: iid, n, have: haveCount(p, iid) }));
  const moneyOk = p.money >= L.money;
  const reqOk = req.every((r) => r.ok);
  const itemsOk = items.every((r) => r.have >= r.n);
  const busy = !!b.build;
  return { cur, next: cur + 1, L, req, items, moneyOk, reqOk, itemsOk, busy, ok: moneyOk && reqOk && itemsOk && !busy };
}

/** Start building the next level. Returns { ok, why }. */
export function startBuild(p, id) {
  const info = nextLevelInfo(p, id);
  if (info.max) return { ok: false, why: '最大レベル' };
  if (info.busy) return { ok: false, why: '別の施設を建設中' };
  if (!info.reqOk) return { ok: false, why: '前提施設が足りない' };
  if (!info.moneyOk) return { ok: false, why: '資金が足りない' };
  if (!info.itemsOk) return { ok: false, why: '素材が足りない' };
  pay(p, info.L.money, info.L.items);
  const t = now();
  p.base.build = { id, lv: info.next, start: t, until: t + info.L.time * 1000 };
  return { ok: true };
}

// ------------------------------------------------------------ workbench
export function craftMult(p) { return [1, 1, 1, 0.75, 0.65, 0.55][baseLevel(p, 'gen')] || 1; }
export function recipeInfo(p, r) {
  const lvOk = baseLevel(p, 'bench') >= r.lv;
  const req = Object.entries(r.req || {}).map(([fid, lv]) => ({ id: fid, lv, ok: baseLevel(p, fid) >= lv }));
  const items = r.items.map(([iid, n]) => ({ id: iid, n, have: haveCount(p, iid) }));
  const busy = !!ensureBase(p).craft;
  const ok = lvOk && req.every((x) => x.ok) && items.every((x) => x.have >= x.n) && !busy;
  return { lvOk, req, items, busy, ok, mins: r.time * craftMult(p) };
}
export function startCraft(p, rid) {
  const r = RECIPE[rid];
  if (!r) return { ok: false, why: '不明なレシピ' };
  const info = recipeInfo(p, r);
  if (info.busy) return { ok: false, why: '作業台は使用中' };
  if (!info.ok) return { ok: false, why: '条件・素材が足りない' };
  pay(p, 0, r.items);
  const t = now();
  p.base.craft = { rid, start: t, until: t + info.mins * MIN };
  return { ok: true };
}

// ------------------------------------------------------------ fund terminal
export function fundSpec(p, lv = baseLevel(p, 'fund')) {
  const s = FUND[lv];
  if (!s) return null;
  const k = [1, 1, 1, 1.25, 1.4, 1.6][baseLevel(p, 'gen')] || 1;
  return { rate: s.rate * k, cap: FUND_BANK_CAP };
}
const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
/** fundT から今までに発生した分を日ごとに数える。{ sum, day, made }（made = 今の日に発生済みの額） */
function accrue(b, s, t) {
  let sum = b.fundBank || 0, day = b.fundDay || null, made = b.fundMade || 0, from = b.fundT;
  if (!s || !from || t <= from) return { sum, day, made };
  from = Math.max(from, t - 40 * 86400000);   // 長く開かなくても数えるのは直近だけ
  while (from < t) {
    const d = new Date(from), next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(), to = Math.min(t, next), key = dayKey(from);
    if (day !== key) { day = key; made = 0; }
    const add = Math.min(s.rate * (to - from) / MIN, Math.max(0, FUND_DAY_CAP - made), Math.max(0, FUND_BANK_CAP - sum));
    sum += add; made += add; from = to;
  }
  return { sum, day, made };
}
/** Credits waiting in the terminal right now. */
export function fundPending(p) {
  const b = ensureBase(p);
  return Math.floor(accrue(b, fundSpec(p, b.lv.fund), now()).sum + 1e-6);
}
/** 貯まった分を fundBank に移す（施設の段階を変える前・受け取る前） */
export function bankFund(p) {
  const b = ensureBase(p), t = now(), a = accrue(b, fundSpec(p, b.lv.fund), t);
  b.fundBank = a.sum; b.fundDay = a.day; b.fundMade = a.made; b.fundT = Math.max(t, b.fundT || 0);   // 時計を戻しても数え直さない
}
export function collectFund(p) {
  bankFund(p);
  const b = p.base, n = Math.floor(b.fundBank + 1e-6);
  b.fundBank -= n;
  earn(p, n, 'terminal');
  return n;
}

// ------------------------------------------------------------ mailbox
export const MAIL_SRC = { ins: ['保険返却', 'INSURANCE'], bench: ['作業台', 'WORKBENCH'], med: ['医務室', 'MEDBAY'] };
/** Queue an item instance into the mailbox. */
export function mailPush(p, item, src) {
  const b = ensureBase(p);
  b.mail.push({ item: serializeItem(item), src, t: now() });
  // keep the save bounded: only the free medbay supplies pile up by themselves — nothing the player paid for or earned is dropped
  while (b.mail.length > MAIL_CAP) {
    const i = b.mail.findIndex((m) => m.src === 'med');
    if (i < 0) break;
    b.mail.splice(i, 1);
  }
}
/** Move mailbox entry #i into the stash. Returns true on success. */
export function claimMail(p, i) {
  const b = ensureBase(p);
  const m = b.mail[i];
  if (!m) return false;
  const it = deserializeItem(m.item);
  if (!it) { b.mail.splice(i, 1); return true; }
  const snap = p.stash.items.filter((o) => o.id === it.id).map((o) => [o, o.count]);
  if (!p.stash.autoAdd(it)) { for (const [o, c] of snap) o.count = c; return false; }
  b.mail.splice(i, 1);
  return true;
}
export function claimAllMail(p) {
  const b = ensureBase(p);
  let got = 0, left = 0;
  for (let i = 0; i < b.mail.length;) { if (claimMail(p, i)) got++; else { i++; left++; } }
  return { got, left };
}

// ------------------------------------------------------------ raid end
/** Medbay supplies — called once per finished raid. Returns the item ids delivered. */
export function medbayAfterRaid(p) {
  const lv = baseLevel(p, 'med');
  const out = [];
  for (const [id, n] of MED_SUPPLY[lv] || []) { for (const it of newStacks(id, n)) mailPush(p, it, 'med'); out.push(id); }
  return out;
}

/** Debug / test helper: fast-forward every base timer by `ms`. */
export function skipTime(p, ms) {
  const b = ensureBase(p);
  if (b.build) b.build.until -= ms;
  if (b.craft) b.craft.until -= ms;
  if (b.fundT) b.fundT -= ms;
  return syncBase(p);
}

export { ITEMS };
