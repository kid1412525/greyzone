// ============================================================
// GREYZONE — stash sort & filter (倉庫の並べ替え・フィルター).
//  * sortStash(grid, mode): re-pack the stash tightly. Items keep their uid / contents; only
//    x / y / rot change. Tries the requested order first, then plain largest-first; if
//    neither fits everything, the original layout is kept untouched (never loses items).
//  * Undo: one level, positions are snapshotted before each sort.
//  * Filter categories + name search for highlighting (also looks inside stored bags / rigs).
// Pure logic — no DOM.
// ============================================================
import { def } from './items.js';
import { sizeOf, itemValue, sameMark } from './inventory.js';
import { rarityOf } from './rarity.js';
import { isMasterLive, masterStateOf } from './master-custom.js';
import { modFits } from './mods.js';

export const SORT_MODES = {
  type: ['種類', 'TYPE'],
  rarity: ['レア度', 'RARITY'],
  value: ['価値', 'VALUE'],
  cell: ['マス単価', 'PER SLOT'],
};

const TYPE_ORDER = ['weapon', 'mod', 'ammo', 'throwable', 'armor', 'helmet', 'rig', 'backpack', 'med', 'key', 'case', 'box', 'loot', 'cash'];   // box = stash box (stash-box.js)
const typeRank = (t) => { const i = TYPE_ORDER.indexOf(t); return i < 0 ? TYPE_ORDER.length : i; };
const area = (it) => { const d = def(it); return d.w * d.h; };
const tie = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : (b.count || 1) - (a.count || 1));

const perCell = (it) => itemValue(it) / area(it);

const COMPARE = {
  cell: (a, b) => perCell(b) - perCell(a) || itemValue(b) - itemValue(a) || tie(a, b),
  type: (a, b) => typeRank(def(a).type) - typeRank(def(b).type) || rarityOf(b) - rarityOf(a) || area(b) - area(a) || tie(a, b),
  rarity: (a, b) => rarityOf(b) - rarityOf(a) || itemValue(b) - itemValue(a) || area(b) - area(a) || tie(a, b),
  value: (a, b) => itemValue(b) - itemValue(a) || area(b) - area(a) || tie(a, b),
  size: (a, b) => area(b) - area(a) || Math.max(def(b).w, def(b).h) - Math.max(def(a).w, def(a).h) || tie(a, b),
};

/**
 * 同じ品の統合: 端数の山を先の山へ寄せ、空になった山を消す。印（お気に入り・ロック）が違う山は混ぜない。
 * 合計の個数は変わらない。減った山の数を返す。
 */
export function mergeStacks(grid) {
  const order = [...grid.items].sort((a, b) => a.y - b.y || a.x - b.x);
  let removed = 0;
  for (let i = 0; i < order.length; i++) {
    const head = order[i], d = def(head);
    if (!d.stack || !grid.items.includes(head)) continue;
    for (let j = order.length - 1; j > i && head.count < d.stack; j--) {
      const o = order[j];
      if (o.id !== head.id || !sameMark(o, head) || !grid.items.includes(o)) continue;
      const n = Math.min(d.stack - head.count, o.count);
      head.count += n; o.count -= n;
      if (o.count <= 0) { grid.remove(o); removed++; }
    }
  }
  return removed;
}

/** Rows actually used (lowest occupied row + 1). */
export function usedRows(grid) {
  let r = 0;
  for (const it of grid.items) r = Math.max(r, it.y + sizeOf(it).h);
  return r;
}

const snapshot = (grid) => grid.items.map((it) => [it, it.x, it.y, it.rot]);
const restore = (grid, snap) => { grid.items = snap.map(([it, x, y, rot]) => { it.x = x; it.y = y; it.rot = rot; return it; }); };

/**
 * First-fit pack of `order` into grid dimensions. Scans row-major and, at each cell, tries the
 * landscape orientation first (keeps rows short). Mutates x/y/rot; returns true if all fit.
 */
function pack(grid, order) {
  grid.items = [];
  const W = grid.w, H = grid.h;
  const occ = new Uint8Array(W * H);
  const free = (x, y, w, h) => {
    if (x + w > W || y + h > H) return false;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (occ[j * W + i]) return false;
    return true;
  };
  let cursor = 0;   // first row that may still have a hole
  for (const it of order) {
    const d = def(it);
    const rots = d.w === d.h ? [false] : d.w >= d.h ? [false, true] : [true, false];
    let done = false;
    for (let y = cursor; y < H && !done; y++) {
      for (let x = 0; x < W && !done; x++) {
        if (occ[y * W + x]) continue;
        for (const rot of rots) {
          const w = rot ? d.h : d.w, h = rot ? d.w : d.h;
          if (!free(x, y, w, h)) continue;
          for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) occ[j * W + i] = 1;
          it.x = x; it.y = y; it.rot = rot;
          grid.items.push(it);
          done = true;
          break;
        }
      }
    }
    if (!done) return false;
    while (cursor < H && occ.subarray(cursor * W, cursor * W + W).every(Boolean)) cursor++;
  }
  return true;
}

/**
 * Sort + pack the grid. Returns { ok, before, after, undo } — `undo` is a snapshot for undoSort().
 * Group modes (type) keep the groups together but sort largest-first inside each group;
 * if that doesn't fit, a global largest-first pass is used; failing that nothing changes.
 */
export function sortStash(grid, mode = 'type') {
  const before = usedRows(grid);
  const snap = snapshot(grid);
  const items = [...grid.items];
  const base = COMPARE[mode] || COMPARE.type;
  const cmp = (a, b) => !!b.fav - !!a.fav || base(a, b);   // お気に入りは先頭
  const tries = [[...items].sort(cmp), [...items].sort(COMPARE.size)];
  let best = null;
  for (const order of tries) {
    if (!pack(grid, order)) continue;
    const rows = usedRows(grid);
    // keep the requested order unless largest-first saves 2+ rows
    if (!best) best = { pos: snapshot(grid), rows };
    else if (rows + 1 < best.rows) best = { pos: snapshot(grid), rows };
  }
  if (!best) { restore(grid, snap); return { ok: false, before, after: before, undo: null }; }
  restore(grid, best.pos);
  return { ok: true, before, after: best.rows, undo: snap.map(([it, x, y, rot]) => ({ uid: it.uid, x, y, rot })) };
}

/**
 * Put items back where they were before the last sort. Items added since are re-placed after;
 * items gone since are ignored. If anything would collide, the current layout is kept.
 */
export function undoSort(grid, undo) {
  if (!undo) return false;
  const snap = snapshot(grid);
  const byUid = new Map(grid.items.map((it) => [it.uid, it]));
  grid.items = [];
  for (const u of undo) {
    const it = byUid.get(u.uid);
    if (!it) continue;
    byUid.delete(u.uid);
    if (!grid.place(it, u.x, u.y, u.rot)) { restore(grid, snap); return false; }
  }
  for (const it of byUid.values()) {
    const s = grid.findSpot(it);
    if (!s || !grid.place(it, s.x, s.y, s.rot)) { restore(grid, snap); return false; }
  }
  return true;
}

// ------------------------------------------------------------ filter / search
export const FILTERS = [
  ['all', '全て', 'ALL', null],
  ['fav', '★', 'FAVORITE', null],
  ['weapon', '武器', 'WPN', ['weapon']],
  ['ammo', '弾薬', 'AMMO', ['ammo']],
  ['gear', '装具', 'GEAR', ['armor', 'helmet', 'rig', 'backpack', 'repairkit']],
  ['med', '医薬', 'MED', ['med']],
  ['loot', '戦利品', 'LOOT', ['loot', 'cash']],
  ['key', '鍵', 'KEY', ['key', 'case', 'tool']],   // tool = lockpicks
  ['mod', 'パーツ', 'MOD', ['mod']],
  ['throw', '投擲', 'THR', ['throwable']],
  ['box', '収納箱', 'BOX', ['box']],   // stash boxes (stash-box.js)
  ['master', 'マスター', 'MASTER CUSTOM', ['weapon']],   // 完成品だけ（公開後に出る）
];
const FILTER_TYPES = Object.fromEntries(FILTERS.map((f) => [f[0], f[3]]));

const norm = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/\s+/g, '');

/** Does a single item (not its contents) match filter `cat` and query `q`? */
export function itemMatches(it, cat = 'all', q = '') {
  const d = def(it);
  if (!d) return false;
  const types = FILTER_TYPES[cat];
  if (types && !types.includes(d.type)) return false;
  if (cat === 'fav' && !it.fav) return false;
  if (cat === 'master' && !(isMasterLive() && masterStateOf(it, modFits).done)) return false;
  if (q) {
    const n = norm(q);
    if (!norm(d.name).includes(n) && !norm(d.short).includes(n) && !norm(it.id).includes(n)) return false;
  }
  return true;
}

/**
 * Match state of a stash item: 'hit' (it matches), 'inner' (something stored inside it or
 * mounted on it matches), or null.
 */
export function matchState(it, cat, q) {
  if (itemMatches(it, cat, q)) return 'hit';
  const kids = [...(it.grid?.items || []), ...Object.values(it.mods || {}).filter(Boolean)];
  for (const k of kids) if (matchState(k, cat, q)) return 'inner';
  return null;
}
