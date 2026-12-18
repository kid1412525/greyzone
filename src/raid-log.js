// GREYZONE — 持ち帰り履歴 (extraction log): what each raid brought home, newest first.
// Written by Game.endRaid (main.js), shown in the 記録 tab (ui/hideout.js → raidLogHTML).
// Stored as plain JSON on the profile (profile.raidLog), capped to the last MAX raids.
import { ITEMS } from './items.js';
import { itemValue } from './inventory.js';

const MAX = 50;          // raids kept
const MAX_ITEMS = 80;    // item rows kept per raid (highest value first)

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
export function recordRaid(P, { status, map, extractName, killedBy, kills, time, profit, kept, scav = false }) {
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
    at: Date.now(), status, map, scav: !!scav,
    extract: extractName || null, killedBy: killedBy || null,
    kills: kills || 0, time: Math.round(time || 0), profit: Math.round(profit || 0),
    value: items.reduce((s, r) => s + r.v, 0), items,
  });
  if (log.length > MAX) log.length = MAX;
}
