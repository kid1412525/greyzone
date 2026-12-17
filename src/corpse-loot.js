// ============================================================
// Corpse loot laid out like the player's own inventory:
//   L.grid    — 装備 GEAR: weapon / armor / helmet / rig / backpack (visible the moment it opens)
//   rig.grid  — リグの中身 (searched)
//   bag.grid  — バッグの中身 (searched)
//   L.pockets — ポケット (searched): whatever doesn't fit elsewhere
// Pure data; the inventory UI renders every grid from lootGrids().
// ============================================================
import { Grid } from './inventory.js';
import { def } from './items.js';

const GEAR_TYPES = new Set(['weapon', 'melee', 'armor', 'helmet', 'rig', 'backpack']);
const SUPPLY = new Set(['ammo', 'med', 'throwable']);
const GEAR_W = 8;

/** Put `it` into a grid, growing it downwards if it is a growable grid (gear / pockets). */
function addGrow(g, it, maxH = 12) {
  if (g.autoAdd(it)) return true;
  while (g.h < maxH) { g.h++; if (g.autoAdd(it)) return true; }
  return false;
}

/** Trim a growable grid to the rows actually used (min 1). */
function trim(g, min = 1) {
  let h = min;
  for (const o of g.items) { const d = def(o); h = Math.max(h, o.y + (o.rot ? d.w : d.h)); }
  g.h = h;
}

export const isCorpse = (L) => !!L?.pockets;

/** Every grid of a loot target, in display / search order: [{ key, title, en, grid, owner? }]. */
export function lootGrids(L) {
  if (!L?.grid) return [];
  if (!isCorpse(L)) return [{ key: 'loot', grid: L.grid }];
  const out = [{ key: 'loot', title: '装備', en: 'GEAR', grid: L.grid }];
  for (const t of ['rig', 'backpack']) {
    const o = L.grid.items.find((i) => def(i).type === t && i.grid);
    if (o) out.push({ key: t === 'rig' ? 'loot-rig' : 'loot-bag', title: t === 'rig' ? 'リグの中身' : 'バッグの中身', en: t === 'rig' ? 'RIG' : 'BACKPACK', grid: o.grid, owner: o });
  }
  out.push({ key: 'loot-pk', title: 'ポケット', en: 'POCKETS', grid: L.pockets });
  return out;
}

/** Is `g` one of the loot target's grids? */
export const isLootGrid = (L, g) => !!g && lootGrids(L).some((x) => x.grid === g);

/** Grids to try (in order) when putting `it` into the loot target. */
export function lootTargets(L, it) {
  const gs = lootGrids(L);
  if (!isCorpse(L)) return gs.map((x) => x.grid);
  const by = (k) => gs.find((x) => x.key === k)?.grid;
  const t = def(it).type;
  const order = GEAR_TYPES.has(t) ? ['loot', 'loot-bag', 'loot-pk']
    : SUPPLY.has(t) ? ['loot-rig', 'loot-pk', 'loot-bag']
      : ['loot-bag', 'loot-pk', 'loot-rig'];
  return order.map(by).filter(Boolean);
}

/** Stow a freshly generated item into a corpse (never fails: gear / pockets grow). */
export function corpseStow(L, it) {
  if (!isCorpse(L)) return L.grid.autoAdd(it) || addGrow(L.grid, it, 20);
  for (const g of lootTargets(L, it)) {
    if (g === L.grid || g === L.pockets) { if (addGrow(g, it)) { if (g === L.grid) L.revealed.add(it.uid); return true; } }
    else if (g.autoAdd(it)) return true;
  }
  return addGrow(L.pockets, it, 20);
}

/**
 * Build a corpse loot object. gear = [weapon, armor, helmet, rig, backpack, ...] (nulls skipped),
 * items = everything else (ammo, meds, valuables) — sorted into rig / bag / pockets.
 */
export function makeCorpse({ name, pos, bot, gear = [], items = [] }) {
  const L = { kind: 'corpse', name, pos, bot, grid: new Grid(GEAR_W, 2), pockets: new Grid(5, 1), revealed: new Set() };
  for (const g of gear) if (g) { addGrow(L.grid, g, 20); L.revealed.add(g.uid); }
  for (const it of items) if (it) corpseStow(L, it);
  finishCorpse(L);
  return L;
}

/** Tidy grid heights after stowing (call again after adding more loot). */
export function finishCorpse(L) {
  if (!isCorpse(L)) return;
  trim(L.grid, 2);
  trim(L.pockets, 1);
}
