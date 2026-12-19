// ============================================================
// GREYZONE — gunsmith build presets (銃のカスタム構成の保存).
//  profile.gunPresets = [{ id, name, weaponId, mods: { slot: modItemId } }]
//  Pure logic, no DOM. planApply() builds a per-slot plan against an owned-parts pool; the
//  gunsmith turns that into its draft (so the normal 保存 flow moves / buys the parts).
// ============================================================
import { ITEMS, def } from './items.js';
import { MOD_SLOTS, modFits } from './mods.js';
import { weaponId } from './weapon-stats.js';

export const MAX_GUN_PRESETS = 20;

export function ensureGunPresets(p) {
  if (!Array.isArray(p.gunPresets)) p.gunPresets = [];
  return p.gunPresets;
}

/** Normalise loaded save data (drops junk, caps length). */
export function cleanGunPresets(a) {
  if (!Array.isArray(a)) return [];
  return a.filter((g) => g && typeof g === 'object' && typeof g.id === 'string' && typeof g.weaponId === 'string' && g.mods && typeof g.mods === 'object')
    .slice(0, MAX_GUN_PRESETS)
    .map((g) => ({ id: g.id, name: String(g.name || 'カスタム').slice(0, 20), weaponId: g.weaponId,
      mods: Object.fromEntries(Object.entries(g.mods).filter(([s, id]) => MOD_SLOTS.includes(s) && typeof id === 'string')) }));
}

export const presetsFor = (p, weapon) => ensureGunPresets(p).filter((g) => g.weaponId === weaponId(weapon));

/** Mods currently in `mods` ({slot: item}) as {slot: itemId}. */
export function modsToIds(mods) {
  const o = {};
  for (const s of MOD_SLOTS) { const m = mods?.[s]; if (m) o[s] = m.id; }
  return o;
}

export function defaultName(p, weapon) {
  const base = def(weapon)?.short || def(weapon)?.name || 'カスタム';
  const used = new Set(ensureGunPresets(p).map((g) => g.name));
  for (let i = 1; i < 100; i++) if (!used.has(`${base} カスタム${i}`)) return `${base} カスタム${i}`;
  return `${base} カスタム`;
}

/** Save (or overwrite when `id` given). Returns the preset or null when full / no weapon. */
export function saveGunPreset(p, weapon, mods, name, id) {
  const list = ensureGunPresets(p), wid = weaponId(weapon);
  if (!wid) return null;
  const nm = String(name || '').trim().slice(0, 20) || defaultName(p, weapon);
  const ex = id && list.find((g) => g.id === id);
  if (ex) { ex.mods = modsToIds(mods); ex.weaponId = wid; return ex; }
  if (list.length >= MAX_GUN_PRESETS) return null;
  const g = { id: 'gp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: nm, weaponId: wid, mods: modsToIds(mods) };
  list.push(g);
  return g;
}

export function renameGunPreset(p, id, name) {
  const g = ensureGunPresets(p).find((x) => x.id === id), nm = String(name || '').trim().slice(0, 20);
  if (!g || !nm) return false;
  g.name = nm; return true;
}

export function deleteGunPreset(p, id) {
  const l = ensureGunPresets(p), i = l.findIndex((x) => x.id === id);
  if (i < 0) return false;
  l.splice(i, 1); return true;
}

/**
 * Plan applying `preset` to `weapon`. `current` = {slot: item|null} (the draft), `pool` = owned
 * mod items (stash, boxes, carry) not hidden. Returns per slot:
 *   { slot, id, item|null, how: 'keep'|'owned'|'buy'|'missing'|'unfit'|'detach'|'empty' }
 */
export function planApply(weapon, preset, current, pool) {
  const used = new Set(), out = [];
  for (const s of MOD_SLOTS) if (current?.[s] && preset.mods[s] === current[s].id) used.add(current[s]);
  for (const s of MOD_SLOTS) {
    const id = preset.mods[s] || null, cur = current?.[s] || null;
    if (!id) { out.push({ slot: s, id: null, item: null, how: cur ? 'detach' : 'empty' }); continue; }
    if (!ITEMS[id] || !modFits(weapon, id)) { out.push({ slot: s, id, item: null, how: 'unfit' }); continue; }
    if (cur && cur.id === id) { out.push({ slot: s, id, item: cur, how: 'keep' }); continue; }
    const m = pool.find((x) => x.id === id && !used.has(x));
    if (m) { used.add(m); out.push({ slot: s, id, item: m, how: 'owned' }); continue; }
    out.push({ slot: s, id, item: null, how: 'buy' });   // caller decides buy / missing (trader lock, raid mode)
  }
  return out;
}
