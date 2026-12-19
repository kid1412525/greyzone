// ============================================================
// GREYZONE — container rules (rigs / backpacks).
//  * Rig compartments: a rig def may list `pouches: [[x,y,w,h], ...]` inside its gw×gh box.
//    The rig keeps ONE Grid (it.grid) whose `parts` are those pouches; an item must lie
//    entirely inside a single pouch (see Grid.fits in inventory.js).
//  * Storage footprint: a stored backpack takes 2×2 (rarity common..rare) or 3×3 (epic+);
//    a stored rig takes 2×1.
//  * Nesting: no bag-in-bag. Backpacks only in the stash / loot containers; rigs also inside
//    a backpack, but only when empty.
// Pure data rules — no DOM. Imported by inventory.js (keep this free of inventory.js imports).
// ============================================================
import { ITEMS } from './items.js';
import { rarityOf } from './rarity.js';
import { isKeyLike, CASE_REFUSE, CASE_NEST } from './keycase.js';   // key cases: keys only, 1 cell each
import { boxAccepts, boxAcceptOf, boxRefuse, BOX_PLACE } from './stash-box.js';   // stash boxes: stash only, one category inside

/** Footprint of a bag / rig while stored in a grid (null for other types). */
export function containerFootprint(d) {
  if (!d) return null;
  if (d.type === 'backpack') { const s = rarityOf(d) >= 3 ? 3 : 2; return { w: s, h: s }; }
  if (d.type === 'rig') return { w: 2, h: 1 };
  return null;
}
// Keep defs consistent with the rule even if prices / rarity rules change later.
for (const d of Object.values(ITEMS)) {
  const f = containerFootprint(d);
  if (f) { d.w = f.w; d.h = f.h; }
}

/** Compartments of a container def as [{x,y,w,h}] (null = one open compartment). */
export function pouchesOf(d) {
  return d?.pouches ? d.pouches.map(([x, y, w, h]) => ({ x, y, w, h })) : null;
}

/** Usable cells of a container def. */
export function capCells(d) {
  return d?.pouches ? d.pouches.reduce((s, p) => s + p[2] * p[3], 0) : (d?.gw || 0) * (d?.gh || 0);
}

/** Short layout text, e.g. "2×2 ×2 ・ 1×4 ×4". */
export function pouchSummary(d) {
  if (!d?.pouches) return `${d?.gw}×${d?.gh}`;
  const m = new Map();
  for (const [, , w, h] of d.pouches) { const k = `${Math.min(w, h)}×${Math.max(w, h)}`; m.set(k, (m.get(k) || 0) + 1); }
  return [...m].sort((a, b) => b[0].localeCompare(a[0])).map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)).join(' ・ ');
}

/**
 * May item `it` be stored in a grid of kind `where`?
 * where: 'stash' | 'loot' | 'backpack' | 'rig' | 'pockets' | 'secure'
 */
export function nestAllowed(where, it) {
  const t = ITEMS[it?.id]?.type;
  if (where === 'case') return t !== 'case' && isKeyLike(it);   // key case: keys / keycards only
  const bx = boxAcceptOf(where);
  if (bx) return boxAccepts(bx, it);                              // stash box: its category only, no boxes
  if (t === 'box') return where === 'stash';                      // boxes live in the stash only (never raid gear)
  if (where === 'secure' && GEAR.has(t)) return false;           // secure pouch: no weapons / armor / helmets / rigs / bags
  if (t === 'backpack') return where === 'stash' || where === 'loot';
  if (t === 'rig') return where === 'stash' || where === 'loot' || (where === 'backpack' && !it.grid?.items.length);
  return true;
}

const GEAR = new Set(['weapon', 'armor', 'helmet', 'rig', 'backpack', 'mod']);   // attachments (mod) can't be smuggled out either

/** Player-facing reason for a refused nesting (null when allowed). */
export function nestReason(where, it) {
  if (nestAllowed(where, it)) return null;
  const t = ITEMS[it?.id]?.type;
  if (where === 'case') return t === 'case' ? CASE_NEST : CASE_REFUSE;
  if (boxAcceptOf(where)) return boxRefuse(boxAcceptOf(where), it);
  if (t === 'box') return BOX_PLACE;
  if (where === 'secure' && GEAR.has(t)) return 'セキュアポーチには武器・アタッチメント・防具・リグ・バッグは入れられない';
  if (t === 'backpack') return 'バックパックは倉庫にしか収納できない（バッグの中にバッグは不可）';
  if (where === 'backpack') return '中身の入ったリグはバックパックに入れられない（空にしてから）';
  return 'リグは倉庫かバックパック（空の場合）にのみ収納できる';
}
