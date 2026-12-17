// ============================================================
// GREYZONE — rig-only supply rule + container nesting migration.
//  * In a raid the player reloads only from ammo in the RIG and uses only meds in the RIG
//    (hotkeys, quick-heal, inventory use). Ammo / meds in the backpack or pockets must be
//    moved into the rig first. Bots are unaffected (they never use these helpers).
//  * fixNesting(profile): old saves — bags inside bags / rigs (and non-empty rigs inside bags)
//    are moved out to the stash (else the hideout mailbox). Nothing is lost.
// ============================================================
import { def } from './items.js';
import { nestAllowed } from './container-rules.js';
import { mailPush, MAIL_SRC } from './base.js';

/** The rig-only rule applies while a raid is running (not in the hideout / shooting range). */
export const rigOnly = (game) => !game || game.state === 'raid' || game.state === 'dying';

/** Grids the player may draw ammo / meds from right now. */
export function supplyGrids(profile, game) {
  if (!rigOnly(game)) return profile.carryGrids();
  const r = profile.equip.rig?.grid;
  return r ? [r, profile.pockets] : [profile.pockets];   // rig + pockets = quick-access supplies
}

/** Ammo ids of `caliber` in the supply grids, most plentiful first. */
export function supplyAmmoTypes(profile, caliber, game) {
  const m = new Map();
  for (const g of supplyGrids(profile, game)) for (const it of g.items) {
    const d = def(it);
    if (d.type === 'ammo' && d.caliber === caliber) m.set(it.id, (m.get(it.id) || 0) + it.count);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
}

export function supplyAmmoCount(profile, ammoId, game) {
  let n = 0;
  for (const g of supplyGrids(profile, game)) for (const it of g.items) if (it.id === ammoId) n += it.count;
  return n;
}

/** Remove up to n rounds of ammoId from the supply grids. Returns number taken. */
export function takeSupplyAmmo(profile, ammoId, n, game) {
  let taken = 0;
  for (const g of supplyGrids(profile, game)) for (const it of [...g.items]) {
    if (it.id !== ammoId || taken >= n) continue;
    const k = Math.min(it.count, n - taken);
    it.count -= k; taken += k;
    if (it.count <= 0) g.remove(it);
  }
  return taken;
}

/** First usable med matching pred in the supply grids → {item, grid} | null. */
export function findSupplyMed(profile, pred, game) {
  for (const g of supplyGrids(profile, game)) for (const it of g.items) {
    const d = def(it);
    if (d.type === 'med' && pred(d, it)) return { item: it, grid: g };
  }
  return null;
}

/** Is `grid` a grid the player may use supplies from? */
export function isSupplyGrid(profile, grid, game) {
  return !rigOnly(game) || (!!grid && (grid === profile.equip.rig?.grid || grid === profile.pockets));
}

/** Names of carried non-rig places holding an item matching pred (e.g. ['バックパック']). */
export function outsideRig(profile, pred) {
  const places = [[profile.equip.backpack?.grid, 'バックパック'], [profile.secure, 'セキュアポーチ']];
  const out = [];
  for (const [g, name] of places) if (g && g.items.some((it) => pred(def(it), it))) out.push(name);
  return out;
}

const why = (profile, places, what) => `リグ・ポケットに${what}がない（${places.join('・')}の${what}はリグかポケットに移す必要あり）`;

/** Toast text when a reload finds no ammo in the rig but some elsewhere (null otherwise). */
export function noAmmoMsg(profile, caliber, game) {
  if (!rigOnly(game)) return null;
  const places = outsideRig(profile, (d) => d.type === 'ammo' && d.caliber === caliber);
  return places.length ? why(profile, places, '弾') : null;
}

/** Toast text when a med lookup finds nothing in the rig but something elsewhere (null otherwise). */
export function noMedMsg(profile, pred, game) {
  if (!rigOnly(game)) return null;
  const places = outsideRig(profile, (d, it) => d.type === 'med' && pred(d, it));
  return places.length ? why(profile, places, '医薬品') : null;
}

// ------------------------------------------------------------ save migration
MAIL_SRC.fix ??= ['整理', 'REARRANGED'];

/** Kind of a profile grid for the nesting rule. */
export function gridKind(profile, grid, lootGrid = null) {
  if (grid === profile.stash) return 'stash';
  if (grid === profile.pockets) return 'pockets';
  if (grid === profile.secure) return 'secure';
  if (grid && grid === profile.keys) return 'case';   // key pouch: keys / keycards only
  if (lootGrid && grid === lootGrid) return 'loot';
  return grid?.kind || 'loot';
}

/** Move bags / rigs that break the nesting rule out to the stash (else the mailbox). Returns count moved. */
export function fixNesting(p) {
  const out = [];
  const sweep = (g, kind) => {
    if (!g?.items) return;
    for (const it of [...g.items]) {
      if (it.grid) sweep(it.grid, it.grid.kind || def(it).type);   // inner bags first
      if (!nestAllowed(kind, it)) { g.remove(it); out.push(it); }
    }
  };
  sweep(p.stash, 'stash');
  sweep(p.pockets, 'pockets');
  sweep(p.secure, 'secure');
  for (const s of ['rig', 'backpack']) { const e = p.equip?.[s]; if (e?.grid) sweep(e.grid, e.grid.kind || s); }
  for (const it of out) {
    it.rot = false;
    if (!p.stash.autoAdd(it)) mailPush(p, it, 'fix');
  }
  return out.length;
}
