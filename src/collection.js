// ============================================================
// GREYZONE — コレクション (collection): display only, no rewards.
//   • アイテム図鑑 — every item ever brought home (extracted / scav haul / melee unlocks)
//   • ボス討伐     — kills per boss and difficulty (ノーマル / 機密 / 極秘): count, first kill, fastest kill
//   • 持ち帰りの記録 — standout raids: best profit, most value carried out, most kills, rarest item
// Shown on the collection shelves of the 3D hideout room (src/hideout3d.js) and in the 記録 tab.
//
// Everything listed here is derived from ITEMS / BOSSES / MAP_ORDER at call time, so items,
// bosses and maps added later join the collection automatically (new item types fall into
// 「その他」 until a category claims them). Retired items (items.js `retired`) leave the lists.
//
// State: profile.coll = {
//   items: { itemId: firstAt },
//   boss:  { bossId: { normal|kimitsu|gokuhi: { n, first, best } } },   // best = fastest kill (s since raid start)
//   rec:   { haul, value, kills: { v, at, map }, rare: { id, at, map } },
//   maps:  { mapId: { ext, best } },                                    // extractions / best profit per map
// }
// Written by Game.endRaid (main.js → collectRaid) and the boss kill (bosses.js → collectBossKill).
// ============================================================
import { refPrice } from './economy.js';
import { ITEMS } from './items.js';
import { rarityOf } from './rarity.js';
import { BOSSES } from './bosses.js';
import { KINDS } from './bots.js';
import { MAP_ORDER } from './maps/index.js';
import { stashGrids } from './stash-box.js';

/** Item-compendium categories (by item type). Unknown future types land in 'other'. */
export const COLL_CATS = [
  { key: 'weapon', jp: '武器', en: 'WEAPONS', types: ['weapon'] },
  { key: 'melee', jp: '近接武器', en: 'MELEE', types: ['melee'] },
  { key: 'armor', jp: '防具', en: 'ARMOR', types: ['armor', 'helmet'] },
  { key: 'gear', jp: 'リグ・バッグ', en: 'RIGS & BAGS', types: ['rig', 'backpack'] },
  { key: 'mod', jp: 'アタッチメント', en: 'ATTACHMENTS', types: ['mod'] },
  { key: 'ammo', jp: '弾薬', en: 'AMMO', types: ['ammo'] },
  { key: 'med', jp: '医薬品', en: 'MEDICAL', types: ['med', 'repairkit'] },
  { key: 'throw', jp: '投擲物', en: 'THROWABLES', types: ['throwable'] },
  { key: 'key', jp: '鍵・カード', en: 'KEYS', types: ['key'] },
  { key: 'tool', jp: '道具', en: 'TOOLS', types: ['tool'] },
  { key: 'loot', jp: '戦利品', en: 'VALUABLES', types: ['loot'] },
  { key: 'other', jp: 'その他', en: 'OTHER', types: [] },
];
const CAT_OF_TYPE = Object.fromEntries(COLL_CATS.flatMap((c) => c.types.map((t) => [t, c.key])));
const NOT_ITEMS = new Set(['cash', 'meleehit', 'box']);   // money, internal melee hit defs and hideout storage boxes (stash-box.js) are not collectibles

/** Difficulties a boss can be downed at (same keys as high-rate.js RAID_TIERS). */
export const COLL_TIERS = [
  { key: 'normal', jp: 'ノーマル', en: 'NORMAL', color: '#9fb08c' },
  { key: 'kimitsu', jp: '機密', en: 'CLASSIFIED', color: '#d8b030' },
  { key: 'gokuhi', jp: '極秘', en: 'TOP SECRET', color: '#e0443c' },
];
const TIER_KEYS = new Set(COLL_TIERS.map((t) => t.key));

const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});

// ------------------------------------------------------------ state
export function ensureCollection(P) {
  if (!P) return { items: {}, boss: {}, rec: {}, maps: {} };
  const c = obj(P.coll);
  c.items = obj(c.items); c.boss = obj(c.boss); c.rec = obj(c.rec); c.maps = obj(c.maps);
  P.coll = c;
  if (!c.seeded) seed(P, c);
  return c;
}

/** One-time pass for saves made before the collection existed: raid log, melee unlocks, boss stats. */
function seed(P, c) {
  c.seeded = 1;
  const log = Array.isArray(P.raidLog) ? P.raidLog : [];
  for (let i = log.length - 1; i >= 0; i--) {   // oldest first so first-seen times stay in order
    const r = log[i] || {};
    for (const row of r.items || []) if (ITEMS[row.id] && !c.items[row.id]) c.items[row.id] = r.at || 1;
    noteRecords(c, { at: r.at, map: r.map, profit: r.profit, value: r.value, kills: r.kills, ids: (r.items || []).map((x) => x.id), status: r.status });
  }
  for (const id of P.melee?.owned || []) if (ITEMS[id] && !c.items[id]) c.items[id] = 1;
  const s = P.stats || {};
  if ((s.bestHaul || 0) > (c.rec.haul?.v || 0)) c.rec.haul = { v: s.bestHaul, at: null, map: null };
  for (const [id, n] of Object.entries(s.bossKillsBy || {})) {
    if (!BOSSES[id] || !(n > 0)) continue;
    const b = (c.boss[id] = obj(c.boss[id])), e = (b.normal = obj(b.normal));
    e.n = Math.max(e.n | 0, n | 0);
  }
}

function noteRecords(c, { at, map, profit = 0, value = 0, kills = 0, ids = [], status }) {
  const R = c.rec, when = at || Date.now();
  if (profit > (R.haul?.v || 0)) R.haul = { v: Math.round(profit), at: when, map: map || null };
  if (value > (R.value?.v || 0)) R.value = { v: Math.round(value), at: when, map: map || null };
  if (kills > (R.kills?.v || 0)) R.kills = { v: kills | 0, at: when, map: map || null };
  for (const id of ids) if (ITEMS[id] && rareBeats(id, R.rare?.id)) R.rare = { id, at: when, map: map || null };
  if (map && status === 'survived') {
    const m = (c.maps[map] = obj(c.maps[map]));
    m.ext = (m.ext | 0) + 1;
    m.best = Math.max(m.best || 0, Math.round(profit) || 0);
  }
}
/** Is item `a` a rarer haul than item `b`? (rarity first, then unit value) */
function rareBeats(a, b) {
  if (!b || !ITEMS[b]) return true;
  const ra = rarityOf(a), rb = rarityOf(b);
  if (ra !== rb) return ra > rb;
  return (+ITEMS[a].price || 0) > (+ITEMS[b].price || 0);
}

// ------------------------------------------------------------ writers
/**
 * A raid ended (main.js endRaid, right after recordRaid). kept = found-in-raid items brought home
 * (flattened, bag contents included); value = what those items are worth.
 */
export function collectRaid(P, { status, map, profit = 0, kept = [], kills = 0 } = {}) {
  const c = ensureCollection(P), now = Date.now();
  const ids = [], fresh = [];
  let value = 0;
  for (const it of kept || []) {
    const d = ITEMS[it?.id];
    if (!d) continue;
    ids.push(it.id);
    if (!c.items[it.id]) { c.items[it.id] = now; fresh.push(it.id); }
    value += refPrice(it.id) * (d.stack ? it.count || 1 : 1);
  }
  noteRecords(c, { at: now, map, profit, value, kills, ids, status });
  lastNews = { fresh, shown: [...new Set(ids)].filter(isDisplayable) };
  return c;
}

let lastNews = { fresh: [], shown: [] };
/** 直近の帰還の通知: { fresh: 図鑑に新規登録した id, shown: 持ち帰った展示可能品 id }。読むと消える（結果画面用） */
export function takeRaidNews() { const n = lastNews; lastNews = { fresh: [], shown: [] }; return n; }

/** Mark items as collected outside a raid end (melee unlocks from boss trophies…). */
export function collectItems(P, ids) {
  const c = ensureCollection(P), now = Date.now();
  for (const id of ids || []) if (ITEMS[id] && !c.items[id]) c.items[id] = now;
}

/** The player downed a boss (bosses.js). tier = difficulty it was spawned at, t = seconds since raid start. */
export function collectBossKill(P, bossId, tier = 'normal', t = 0) {
  if (!bossId) return;
  const c = ensureCollection(P);
  const k = tier === 'zetsumitsu' ? 'gokuhi' : TIER_KEYS.has(tier) ? tier : 'normal';   // 絶密 kills count in the 極秘 column
  const b = (c.boss[bossId] = obj(c.boss[bossId])), e = (b[k] = obj(b[k]));
  e.n = (e.n | 0) + 1;
  if (!e.first) e.first = Date.now();
  if (t > 0 && (!e.best || t < e.best)) e.best = Math.round(t * 10) / 10;
}

// ------------------------------------------------------------ queries (all derived live)
export const collCatOf = (d) => CAT_OF_TYPE[d?.type] || 'other';
export const isCollectible = (id) => { const d = ITEMS[id]; return !!d && !d.retired && !d.dropped && !NOT_ITEMS.has(d.type); };
export const hasItem = (P, id) => !!ensureCollection(P).items[id] || (ITEMS[id]?.type === 'melee' && (P?.melee?.owned || []).includes(id));

/** Every collectible item: [{ id, d, cat, r, got, at }] sorted by category → rarity → name. */
export function collectionItems(P) {
  const c = ensureCollection(P);
  const order = Object.fromEntries(COLL_CATS.map((k, i) => [k.key, i]));
  const out = [];
  for (const [id, d] of Object.entries(ITEMS)) {
    if (!isCollectible(id)) continue;
    out.push({ id, d, cat: collCatOf(d), r: rarityOf(id), got: hasItem(P, id), at: c.items[id] || null });
  }
  return out.sort((a, b) => order[a.cat] - order[b.cat] || a.r - b.r || String(a.d.name).localeCompare(String(b.d.name), 'ja'));
}

/** Completion of the item compendium: { got, total, pct, cats: [{ ...cat, got, total, pct }], rar: [{ r, got, total }] } */
export function itemCompletion(P) {
  const list = collectionItems(P);
  const cats = COLL_CATS.map((k) => {
    const xs = list.filter((x) => x.cat === k.key);
    const got = xs.filter((x) => x.got).length;
    return { ...k, got, total: xs.length, pct: xs.length ? got / xs.length : 0 };
  }).filter((k) => k.total > 0);
  const rar = [0, 1, 2, 3, 4, 5].map((r) => { const xs = list.filter((x) => x.r === r); return { r, got: xs.filter((x) => x.got).length, total: xs.length }; });
  const got = list.filter((x) => x.got).length;
  return { got, total: list.length, pct: list.length ? got / list.length : 0, cats, rar };
}

/** Every boss: [{ id, def, name, title, map, tiers: { normal|kimitsu|gokuhi: { n, first, best } }, total }] */
export function bossCollection(P) {
  const c = ensureCollection(P);
  return Object.values(BOSSES).map((def) => {
    const rec = obj(c.boss[def.id]);
    const tiers = Object.fromEntries(COLL_TIERS.map((t) => [t.key, { n: rec[t.key]?.n | 0, first: rec[t.key]?.first || null, best: rec[t.key]?.best || null }]));
    return { id: def.id, def, name: bossName(def), title: def.title || '', map: def.map, tiers, total: COLL_TIERS.reduce((s, t) => s + tiers[t.key].n, 0) };
  });
}
/** Short boss name from its bot kind (bots.js KINDS: 指揮官「轟鉄」 → 轟鉄). */
function bossName(def) {
  const n = KINDS[def?.kind]?.name || '';
  return n.replace(/^.*「(.+)」$/, '$1') || def?.title || def?.id || '?';
}

/** Boss completion: bosses downed at each difficulty. { total, tiers: { key: count of bosses downed at that tier }, any } */
export function bossCompletion(P) {
  const list = bossCollection(P);
  const tiers = Object.fromEntries(COLL_TIERS.map((t) => [t.key, list.filter((b) => b.tiers[t.key].n > 0).length]));
  return { total: list.length, any: list.filter((b) => b.total > 0).length, tiers, slots: list.length * COLL_TIERS.length, filled: COLL_TIERS.reduce((s, t) => s + tiers[t.key], 0) };
}

/** Extraction records: { haul, value, kills, rare, maps: [{ id, ext, best }] } (map list follows MAP_ORDER). */
export function extractRecords(P) {
  const c = ensureCollection(P);
  return { ...c.rec, maps: MAP_ORDER.map((id) => ({ id, ext: c.maps[id]?.ext | 0, best: c.maps[id]?.best || 0 })) };
}

/** Count of brought-home items at a rarity or above (achievements). */
export const collectedAtLeast = (P, r) => collectionItems(P).filter((x) => x.got && x.r >= r).length;

// ============================================================ コレクションルーム (display shelf)
// Red (至宝, rarity 5) valuables and keycards can be put on display in the collection room (DISPLAY_TYPES:
// red weapons / armor / bags / attachments are not displayable — user's choice).
// Each display levels up Lv1 → Lv3 by depositing copies: Lv1 needs 1, Lv2 2 more, Lv3 3 more (6 in all).
// The FIRST copy must be found in raid (it.fir, set by tasks.js when brought home); later copies may
// be bought. Deposited items are consumed (never returned). Display only — no rewards.
// State: profile.coll.shelf = { itemId: { n, at, lvAt: [t1, t2, t3] } }   (n = copies deposited)
export const SHELF_STEPS = [1, 2, 3];            // copies needed to reach Lv1 / Lv2 / Lv3
export const SHELF_MAX = SHELF_STEPS.length;
const SHELF_CUM = SHELF_STEPS.reduce((a, n) => [...a, a[a.length - 1] + n], [0]);   // [0, 1, 3, 6]
const SHELF_GROUPS = [   // display order in the room (unknown types → 'other', last)
  { key: 'loot', jp: '至宝', types: ['loot'] },
  { key: 'key', jp: 'カード', types: ['key'] },
  { key: 'other', jp: 'その他', types: [] },
];
const GROUP_OF_TYPE = Object.fromEntries(SHELF_GROUPS.flatMap((g) => g.types.map((t) => [t, g.key])));
export { SHELF_GROUPS };

/** Item types that can go on display (red valuables incl. コレクション品 src/collectibles.js, red keycards). */
export const DISPLAY_TYPES = new Set(['loot', 'key']);
/** Can this item go on display? Red (rarity 5), a displayable type, not retired. */
export const isDisplayable = (id) => { const d = ITEMS[id]; return !!d && !d.retired && DISPLAY_TYPES.has(d.type) && rarityOf(id) === 5; };
export const shelfLevelOf = (n) => { let lv = 0; while (lv < SHELF_MAX && n >= SHELF_CUM[lv + 1]) lv++; return lv; };

function shelfRec(P) { const c = ensureCollection(P); c.shelf = obj(c.shelf); return c.shelf; }

/** Copies of `id` at hand, the stash first (stash + storage boxes), then what is carried (rig, pockets, backpack, secure pouch — never the 鍵ポーチ); bag contents included:
 *  [{ it, grid, fir, units, why, carry }] (why = reason it can't be used, carry = not in the stash) */
export function shelfCandidates(P, id) {
  const out = [];
  const walk = (g, carry) => {
    for (const it of g?.items || []) {
      if (it.id === id) {
        const d = ITEMS[id];
        const why = it.locked ? 'ロック中' : it.grid && it.grid.items.length ? '中身を空にしてから' : '';
        out.push({ it, grid: g, fir: !!it.fir, units: d.stack ? it.count || 0 : 1, why, carry });
      }
      if (it.grid) walk(it.grid, carry);
    }
  };
  for (const g of stashGrids(P)) walk(g, false);
  for (const g of P.carryGrids?.() || []) if (g !== P.keys) walk(g, true);   // 鍵ポーチの鍵は使うために入れてあるので飾らない
  return out;
}

/** Which copy goes on display next. The first must be found in raid; later ones use bought copies first, so found-in-raid items stay for task hand-ins. */
const nextCopy = (pool, first) => (first ? pool.find((x) => x.fir && x.units > 0) : pool.find((x) => !x.fir && x.units > 0) || pool.find((x) => x.units > 0));
/** Where the next n copies would come from, for the question before they are used up: 「倉庫から 2個、持ち物から 1個」 */
export function shelfSource(P, id, n) {
  const pool = shelfCandidates(P, id).filter((c) => !c.why), had = shelfRec(P)[id]?.n | 0; let s = 0, k = 0;
  for (let i = 0; i < n; i++) { const c = nextCopy(pool, had + i === 0); if (!c) break; c.units--; if (c.carry) k++; else s++; }
  return [s && `倉庫から ${s}個`, k && `持ち物から ${k}個`].filter(Boolean).join('、');
}

/** State of one display: { id, d, group, n, lv, max, toNext, firNeeded, have, haveFir, haveCarry, at, lvAt } */
export function shelfState(P, id) {
  const r = shelfRec(P)[id] || {};
  const n = r.n | 0, lv = shelfLevelOf(n), cand = shelfCandidates(P, id).filter((c) => !c.why);
  return {
    id, d: ITEMS[id], group: GROUP_OF_TYPE[ITEMS[id]?.type] || 'other', n, lv, max: lv >= SHELF_MAX,
    toNext: lv >= SHELF_MAX ? 0 : SHELF_CUM[lv + 1] - n,   // copies still needed for the next level
    firNeeded: n === 0,                                    // the first copy must be found in raid
    have: cand.reduce((s, c) => s + c.units, 0), haveFir: cand.filter((c) => c.fir).reduce((s, c) => s + c.units, 0), haveCarry: cand.filter((c) => c.carry).reduce((s, c) => s + c.units, 0),
    at: r.at || null, lvAt: Array.isArray(r.lvAt) ? r.lvAt : [],
  };
}

/** Displayable items among `items` (bag contents included) that are not on display yet (n = 0) — selling asks first. → [shelfState] */
export function unshelvedIn(P, items) {
  const out = [], seen = new Set(), shelf = shelfRec(P);
  const walk = (it) => {
    if (!it) return;
    if (!seen.has(it.id) && isDisplayable(it.id) && !((shelf[it.id]?.n | 0) > 0)) { seen.add(it.id); out.push(shelfState(P, it.id)); }
    for (const x of it.grid?.items || []) walk(x);
  };
  for (const it of items || []) walk(it);
  return out;
}

/** What selling `items` would pass up: shelf = displayable (red コレクション品 / keycards) but not on display yet.
 *  dex (アイテム図鑑 not registered yet) is always empty: selling no longer asks about the 図鑑 (user's choice —
 *  only the red collection pieces are worth a warning). → { shelf, dex: [], any } */
export function sellWarnIn(P, items) {
  const shelf = unshelvedIn(P, items), dex = [];
  return { shelf, dex, any: shelf.length > 0 };
}

/** Every displayable item with its state, in room order (group → price high → name). Derived live from ITEMS. */
export function shelfList(P) {
  const order = Object.fromEntries(SHELF_GROUPS.map((g, i) => [g.key, i]));
  return Object.keys(ITEMS).filter(isDisplayable).map((id) => shelfState(P, id))
    .sort((a, b) => order[a.group] - order[b.group] || (+b.d.price || 0) - (+a.d.price || 0) || String(a.d.name).localeCompare(String(b.d.name), 'ja'));
}

/** Room totals: { total, shown (Lv1+), levels: sum of levels, maxLevels, byLv: [lv0, lv1, lv2, lv3] } */
export function shelfSummary(P) {
  const L = shelfList(P), byLv = [0, 0, 0, 0];
  for (const s of L) byLv[s.lv]++;
  return { total: L.length, shown: L.length - byLv[0], levels: L.reduce((t, s) => t + s.lv, 0), maxLevels: L.length * SHELF_MAX, byLv };
}

/**
 * Put copies of `id` on display (consumed from the stash, then from what is carried). count = how many copies to deposit (default:
 * as many as the next level needs). Returns { ok, added, lv, lvUp, reason }.
 * Rules: the first copy ever must be found in raid; weapons give their attachments back to the stash
 * (fails if they don't fit); bags/rigs must be empty.
 */
export function shelfDeposit(P, id, count = 0) {
  if (!isDisplayable(id)) return { ok: false, reason: 'このアイテムは飾れない' };
  const shelf = shelfRec(P), r = (shelf[id] = obj(shelf[id]));
  const before = shelfLevelOf(r.n | 0);
  if (before >= SHELF_MAX) return { ok: false, reason: 'すでに最大レベル' };
  let want = count > 0 ? count : SHELF_CUM[before + 1] - (r.n | 0);
  let added = 0;
  const now = Date.now();
  const pool = shelfCandidates(P, id).filter((c) => !c.why);
  while (want > 0 && (r.n | 0) < SHELF_CUM[SHELF_MAX]) {
    const c = nextCopy(pool, (r.n | 0) === 0);
    if (!c) break;
    if (!takeOne(P, c)) return { ok: added > 0, added, lv: shelfLevelOf(r.n | 0), lvUp: shelfLevelOf(r.n | 0) > before, reason: 'アタッチメントを倉庫に戻す空きがない' };
    r.n = (r.n | 0) + 1; added++; want--;
    if (!r.at) r.at = now;
    const lv = shelfLevelOf(r.n);
    r.lvAt = Array.isArray(r.lvAt) ? r.lvAt : [];
    if (lv > 0 && !r.lvAt[lv - 1]) r.lvAt[lv - 1] = now;
  }
  const lv = shelfLevelOf(r.n | 0);
  if (!added) {
    if (!r.n) delete shelf[id];
    const any = pool.some((x) => x.units > 0);
    return { ok: false, added: 0, lv, lvUp: false, reason: (r.n | 0) === 0 && any ? '1個目は出撃で持ち帰った物（未使用の持ち帰り品）が必要' : '倉庫にも持ち物にもこのアイテムがない' };
  }
  return { ok: true, added, lv, lvUp: lv > before, reason: '' };
}

/** Remove one unit of a candidate from where it lies. Weapons hand their attachments back to the stash first. */
function takeOne(P, c) {
  const { it, grid } = c;
  if (it.mods && Object.values(it.mods).some(Boolean)) {
    const mods = Object.values(it.mods).filter(Boolean);
    const placed = [];
    for (const m of mods) { if (P.stash.autoAdd(m)) placed.push(m); else { for (const p of placed) P.stash.remove(p); return false; } }
    it.mods = {};
  }
  if (ITEMS[it.id]?.stack && (it.count || 0) > 1) { it.count--; c.units--; return true; }
  grid.remove(it); c.units = 0;
  return true;
}

/** 倉庫か持ち物のこの1個を飾る（アイテムのコンテキストメニュー用）。can: 飾れない理由 or ''。 */
export function shelfItemCheck(P, it) {
  if (!it || !isDisplayable(it.id)) return 'このアイテムは飾れない';
  const st = shelfState(P, it.id);
  if (st.max) return '最大レベル';
  const c = shelfCandidates(P, it.id).find((x) => x.it === it);
  if (!c) return P.keys?.items.includes(it) ? '鍵ポーチの中の物は飾れない' : '倉庫にも持ち物にもない';
  if (c.why) return c.why;
  if (st.firNeeded && !it.fir) return '1個目は出撃で持ち帰った物が必要';
  return '';
}
export function shelfDepositItem(P, it) {
  const why = shelfItemCheck(P, it);
  if (why) return { ok: false, reason: why };
  const id = it.id, shelf = shelfRec(P), r = (shelf[id] = obj(shelf[id]));
  const before = shelfLevelOf(r.n | 0), now = Date.now();
  const c = shelfCandidates(P, id).find((x) => x.it === it);
  if (!takeOne(P, c)) { if (!r.n) delete shelf[id]; return { ok: false, reason: 'アタッチメントを倉庫に戻す空きがない' }; }
  r.n = (r.n | 0) + 1;
  if (!r.at) r.at = now;
  const lv = shelfLevelOf(r.n);
  r.lvAt = Array.isArray(r.lvAt) ? r.lvAt : [];
  if (lv > 0 && !r.lvAt[lv - 1]) r.lvAt[lv - 1] = now;
  return { ok: true, added: 1, lv, lvUp: lv > before, reason: '' };
}
