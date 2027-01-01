// ============================================================
// GREYZONE — 鍵ポーチ (profile.keys): keys / keycards only, never lost on death.
// One Grid cut into sections of the same size, stacked from top to bottom: one per map that has keys, then 共通. A key lies in the section
// of its own map; 共通 takes every key (overflow, and key-like loot that belongs to no map). The inventory screen shows one section at a time.
// profile.keys: w, h = the whole grid · lv = size bought (index in KEY_SIZES) · parts = [{ x, y, w, h, map }].
// ============================================================
import { ITEMS } from './items.js';
import { Grid } from './inventory.js';

/** Size of ONE section, in the order you buy them (the first is free). They grow sideways, so a section never needs scrolling; a save with the old
 *  tall sizes (6×4, 6×6, 6×8) is laid out again by loadKeys. */
export const KEY_SIZES = [{ w: 4, h: 2, cost: 0 }, { w: 5, h: 2, cost: 600000 }, { w: 5, h: 3, cost: 1500000 }, { w: 8, h: 3, cost: 4000000 }, { w: 9, h: 4, cost: 12000000 }, { w: 10, h: 5, cost: 30000000 }];
export const KEY_ANY = 'any';
const ORDER = ['outskirts', 'facility', 'metro', 'harbor', 'dam', 'space', 'launch'];

/** Sections, top to bottom: the maps that have keys (a new map appears by itself), then 共通. */
export function keySections() {
  const have = new Set(); for (const d of Object.values(ITEMS)) if (d.type === 'key' && d.map) have.add(d.map);
  return [...ORDER.filter((m) => have.has(m)), ...[...have].filter((m) => !ORDER.includes(m)), KEY_ANY];
}
/** Section a key belongs to. */
export const keySection = (g, it) => { const m = ITEMS[it?.id]?.map; return m && g?.parts?.some((q) => q.map === m) ? m : KEY_ANY; };
const rule = (g) => (it, x, y) => { const q = g.parts.find((p) => y >= p.y && y < p.y + p.h); return !!q && (q.map === KEY_ANY || q.map === ITEMS[it.id]?.map); };

function layout(g, lv) {
  const { w, h } = KEY_SIZES[lv], maps = keySections();
  g.lv = lv; g.w = w; g.h = h * maps.length; g.parts = maps.map((map, i) => ({ x: 0, y: i * h, w, h, map })); g.rule = rule(g);
}
/** Lay the pouch out at size `lv`; every key keeps its cell within its section where that is possible, the others get a new one. Returns what did not fit. */
export function resizeKeys(g, lv) {
  const old = g.parts, items = g.items.map((it) => { const q = old?.find((p) => it.y >= p.y && it.y < p.y + p.h); return [it, q?.map, it.x, q ? it.y - q.y : 0]; });
  g.items = []; layout(g, lv); const rest = [], left = [];
  for (const [it, map, x, y] of items) { const q = map && g.parts.find((p) => p.map === map); it.rot = false; if (!(q && y < q.h && g.place(it, x, q.y + y, false))) rest.push(it); }
  for (const it of rest) if (!g.autoAdd(it)) left.push(it);
  return left;
}
/** The pouch of a save. Older ones are a single grid (4×2 … 6×4): the size that was bought becomes the size of every section. */
export function loadKeys(o) {
  const g = new Grid(4, 2); if (!o?.w) { layout(g, 0); return g; }
  const src = Grid.fromJSON(o); g.items = src.items;
  if (Array.isArray(o.sec) && KEY_SIZES[o.lv]) { const { h } = KEY_SIZES[o.lv]; g.parts = o.sec.map((map, i) => ({ x: 0, y: i * h, w: o.w, h, map })); g.left = resizeKeys(g, o.lv); return g; }
  let lv = 0; KEY_SIZES.forEach((s, i) => { if (s.w * s.h <= o.w * o.h) lv = i; });
  g.left = resizeKeys(g, lv); return g;
}
export const saveKeys = (g) => ({ ...g.toJSON(), lv: g.lv, sec: g.parts?.map((q) => q.map) });
export const keysNext = (p) => (p.keys ? KEY_SIZES[(p.keys.lv || 0) + 1] || null : null);
