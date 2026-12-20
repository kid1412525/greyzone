// Weapon attachments: compatibility, attach/detach, and effective weapon stats.
import { ITEMS, def } from './items.js';
import { zoomSource, liveZoom, SCOPE_K } from './optics.js';   // variable-magnification optics
import { weaponBase, weaponId, spreadToStab } from './weapon-stats.js';   // 5 player-facing stats + ballistics

export const MOD_SLOTS = ['sight', 'muzzle', 'barrel', 'grip', 'pgrip', 'mag', 'stock', 'tactical'];
export const MOD_SLOT_LABEL = { sight: 'サイト', muzzle: 'マズル', barrel: 'バレル', grip: 'フォアグリップ', pgrip: 'グリップ', mag: 'マガジン', stock: 'ストック', tactical: 'タクティカル' };
export const MOD_SLOT_EN = { sight: 'SIGHT', muzzle: 'MUZZLE', barrel: 'BARREL', grip: 'FOREGRIP', pgrip: 'PISTOL GRIP', mag: 'MAGAZINE', stock: 'STOCK', tactical: 'TACTICAL' };

/** Can mod (instance or def) be mounted on weapon (instance or def)? */
export function modFits(weapon, mod) {
  const w = typeof weapon === 'string' ? ITEMS[weapon] : (weapon.type ? weapon : def(weapon));
  const m = typeof mod === 'string' ? ITEMS[mod] : (mod.type ? mod : def(mod));
  if (!w || !m || w.type !== 'weapon' || m.type !== 'mod') return false;
  if (w.noMods && w.noMods.includes(m.slot)) return false;
  if (w.ownMods && w.ownMods.includes(m.slot) && !m.only) return false;   // slots that only take this gun's dedicated parts
  if (m.fits && !m.fits.includes(w.cls)) return false;
  if (m.caliber && m.caliber !== w.caliber) return false;
  if (m.calibers && !m.calibers.includes(w.caliber)) return false;   // multi-caliber suppressors
  if (m.only && !m.only.includes(weaponId(typeof weapon === 'string' ? weapon : weapon.type ? w : weapon.id))) return false;   // weapon-specific parts (barrels)
  return true;
}

export const modsOf = (w) => (w && w.mods) || {};
export const modCount = (w) => Object.values(modsOf(w)).filter(Boolean).length;

/** Mount mod on weapon instance. Returns the mod it replaced (or null). */
export function attachMod(w, mod) {
  const m = def(mod);
  if (!w.mods) w.mods = {};
  const old = w.mods[m.slot] || null;
  w.mods[m.slot] = mod;
  mod.rot = false;
  return old;
}

/** Remove the mod in slot. Returns it (or null). Excess rounds above the new capacity are reported in .excess */
export function detachMod(w, slot) {
  const old = w.mods?.[slot] || null;
  if (!old) return null;
  w.mods[slot] = null;
  const cap = wstats(w).mag;
  if ((w.loaded || 0) > cap) { old.excess = w.loaded - cap; w.loaded = cap; }
  return old;
}

/** Effective stats of a weapon instance with its attachments applied. Non-weapons return their def. */
export function wstats(w) {
  const d = def(w);
  if (!d || d.type !== 'weapon') return d;
  const mods = modsOf(w);
  const B = weaponBase(d);
  const s = { ...d, _wid: weaponId(w), suppressed: false, sightModel: null, hip: 1, noiseMul: 1, laser: false, light: false,
    dmgMul: B.dmgMul, falloff: B.range, vel: B.vel, minK: B.minK, zero: B.zero, stability: B.stability, hipK: B.hipK, balance: B.balance, barrelModel: null,
    recoilV: d.recoil, recoilH: d.recoil, holdAdd: 0, bipod: false, spread0: d.spread };   // コントロール = 縦反動 (V) + 横反動 (H)
  for (const slot of MOD_SLOTS) {
    const it = mods[slot];
    if (!it) continue;
    const m = def(it);
    if (!m) continue;
    if (m.recoil) { s.recoilV *= m.recoil; s.recoilH *= m.recoil; }
    if (m.recoilV) s.recoilV *= m.recoilV;
    if (m.recoilH) s.recoilH *= m.recoilH;
    if (m.holdAdd) s.holdAdd += m.holdAdd;
    if (m.bipod) s.bipod = true;
    if (m.spread) { s.spread *= m.spread; s.stability += spreadToStab(m.spread); }   // accuracy parts also steady the aim
    if (m.stability) s.stability += m.stability;
    if (m.balance) s.balance = Math.max(0, Math.min(100, s.balance + m.balance));
    if (m.dmgMul) s.dmgMul *= m.dmgMul;
    if (m.rangeMul) s.falloff *= m.rangeMul;
    if (m.velMul) s.vel *= m.velMul;
    if (slot === 'barrel') s.barrelModel = m.model;
    if (m.ergo) s.ergo = (s.ergo || 50) + m.ergo;
    if (m.magAdd) s.mag += m.magAdd;
    if (m.adsZoom) s.adsZoom = m.adsZoom;
    if (m.scope !== undefined) s.scope = m.scope;
    if (m.suppressed) s.suppressed = true;
    if (m.noiseMul) s.noiseMul *= m.noiseMul;   // suppressor variants: how far the shot carries
    if (m.hip) s.hip *= m.hip;
    if (m.laser) s.laser = true;
    if (m.light) s.light = true;
    if (slot === 'sight') s.sightModel = m.model;
  }
  s.stability = Math.max(0, Math.min(100, s.stability));
  s.recoil = s.recoilV * 0.6 + s.recoilH * 0.4;   // combined (legacy readers)
  const vz = zoomSource(w);   // variable optic: live magnification drives ADS zoom (optics.js)
  if (vz) { s.zoomRange = vz.d.zoomRange; s.zoom = liveZoom(w, vz); s.adsZoom = s.scope ? s.zoom / SCOPE_K : s.zoom; }
  return s;
}
