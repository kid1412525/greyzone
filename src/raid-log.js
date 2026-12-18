// GREYZONE — 持ち帰り履歴 (extraction log): what each raid brought home, newest first.
// Written by Game.endRaid (main.js), shown in the 記録 tab (ui/hideout.js → raidLogHTML).
// Stored as plain JSON on the profile (profile.raidLog), capped to the last MAX raids.
import { ITEMS } from './items.js';
import { itemValue, serializeItem, SLOTS } from './inventory.js';

const MAX = 50;          // raids kept
const MAX_ITEMS = 80;    // item rows kept per raid (highest value first)
const MAX_SNAPS = 30;    // raids that keep the full layout snapshot (detail view)

/** Own value of an item, without the contents of its grid (bags / rigs are listed separately). */
const ownValue = (it) => itemValue(it) - (it.grid ? it.grid.items.reduce((s, c) => s + itemValue(c), 0) : 0);

export function ensureRaidLog(P) {
  if (!Array.isArray(P.raidLog)) P.raidLog = [];
  return P.raidLog;
}

/**
 * Record one finished raid.
 * kept: the found-in-raid items the player actually brought out (flattened: bag contents included).
 */
export function recordRaid(P, { status, map, extractName, killedBy, kills, time, profit, kept, scav = false, tier = 'normal' }) {
  // full layout as brought out (equipment + grids, positions kept) for the detail view; fir = found-in-raid uids
  let snap = null;
  try {
    const equip = {};
    for (const s of SLOTS) if (P.equip[s]) equip[s] = serializeItem(P.equip[s]);
    snap = { equip, pockets: P.pockets.toJSON(), secure: P.secure.toJSON(), fir: (kept || []).map((it) => it.uid) };
  } catch (e) { snap = null; }
  // ダイヤ持ち帰り (achievements.js 'diamonds'): counted once per item brought home
  const dia = (kept || []).filter((it) => it?.id === 'l_diamond').length;
  if (dia) { P.stats = P.stats || {}; P.stats.diamonds = (P.stats.diamonds || 0) + dia; }
  const log = ensureRaidLog(P);
  const by = new Map();
  for (const it of kept || []) {
    const d = ITEMS[it?.id];
    if (!d) continue;
    const row = by.get(it.id) || { id: it.id, n: 0, v: 0 };
    row.n += d.stack ? (it.count || 0) : 1;
    row.v += Math.max(0, ownValue(it));
    by.set(it.id, row);
  }
  const items = [...by.values()].sort((a, b) => b.v - a.v).slice(0, MAX_ITEMS);
  log.unshift({
    at: Date.now(), status, map, scav: !!scav, tier: tier !== 'normal' ? tier : undefined,
    extract: extractName || null, killedBy: killedBy || null,
    kills: kills || 0, time: Math.round(time || 0), profit: Math.round(profit || 0),
    value: items.reduce((s, r) => s + r.v, 0), items, snap,
  });
  if (log.length > MAX) log.length = MAX;
  for (let i = MAX_SNAPS; i < log.length; i++) delete log[i].snap;
}
