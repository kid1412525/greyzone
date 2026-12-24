// Save repair: item footprints can change between versions (e.g. legendary loot became 2×3 / 3×3).
// Re-validate every grid of the profile on load; items that no longer fit where they were saved
// are re-placed in the same grid, else moved to the stash, else to the hideout mailbox. Nothing is lost.
import { mailPush, MAIL_SRC } from './base.js';

MAIL_SRC.fix ??= ['整理', 'REARRANGED'];

function repairGrid(g, overflow) {
  if (!g?.items) return 0;
  const items = [...g.items];
  g.items = [];
  const bad = [];
  for (const it of items) {
    if (g.fits(it, it.x, it.y, it.rot)) g.items.push(it);
    else bad.push(it);
  }
  for (const it of bad) {
    it.rot = false;
    if (!g.autoAdd(it)) overflow.push(it);
  }
  for (const it of g.items) if (it.grid) repairGrid(it.grid, overflow);   // bags/rigs stored inside
  return bad.length;
}

/** Returns the number of items that had to move. */
export function repairProfileGrids(p) {
  let moved = 0;
  const overflow = [];
  const eq = p.equip || {};
  for (const g of [p.pockets, p.secure, p.keys, eq.rig?.grid, eq.backpack?.grid, p.stash, ...(p.boxes || []).map((b) => b?.grid)]) moved += repairGrid(g, overflow);
  for (const it of overflow) {
    if (p.stash?.autoAdd(it)) continue;
    mailPush(p, it, 'fix');
  }
  return moved;
}
