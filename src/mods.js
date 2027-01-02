// Weapon attachments: compatibility, attach/detach, and effective weapon stats.
import { takeTop } from './mag-mix.js';
import { ITEMS, def } from './items.js';
import { zoomSource, liveZoom, SCOPE_K } from './optics.js';   // variable-magnification optics
import { weaponBase, weaponId, spreadToStab, gradeOf } from './weapon-stats.js';   // 5 player-facing stats + ballistics
import { partRecoil, CUSTOM, PART_FLOOR } from './recoil-data.js';
import { rarityOf } from './rarity.js';
import { MASTER, isMasterLive, masterStateOf, setFor, applyStep } from './master-custom.js';   // MASTER CUSTOM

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

// ---------------- 至宝の専用パーツ (signature parts) ----------------
/** A top-tier part made for one gun only (M7 / 天穹 / 紅蜂 / 隼). Beats every ordinary part in its slot and counts past the usual ceiling of 100. */
export const isSignature = (m) => !!(m && m.only && (m.rarity === 'legendary' || m.rarity === 'mythic'));

/** 専用一式: bonuses that wake up when several signature parts of the same gun are mounted together (fields as on a part). */
export const SIGNATURE_SETS = {
  w_m7: { name: '六根', steps: [{ n: 3, rpmMul: 1.06, reloadMul: 0.9 }, { n: 5, dmgMul: 1.1, pierce: 0.1 }] },
  w_mrad: { name: '天網', steps: [{ n: 3, rpmMul: 1.15, reloadMul: 0.9 }, { n: 5, dmgMul: 1.1, pierce: 0.1 }] },
  w_kb: { name: '女王', steps: [{ n: 3, rpmMul: 1.08, reloadMul: 0.9 }, { n: 5, dmgMul: 1.18, pierce: 0.2 }] },
};
/** MASTER CUSTOM の達成状況（master-custom.js） */
export const masterState = (w) => masterStateOf(w, modFits);
/** { name, n, max, steps: [{ …, on }] } for weapon instance / id w, or null when the gun has no set. */
export function signatureSet(w) {
  const id = weaponId(typeof w === 'string' ? w : w?.id), S = setFor(id, SIGNATURE_SETS[id]);
  if (!S) return null;
  const own = Object.values(modsOf(typeof w === 'string' ? null : w)).filter((it) => it && isSignature(def(it)));
  const n = own.length, old = own.filter((it) => !def(it).added).length;
  const max = Object.values(ITEMS).filter((m) => m.type === 'mod' && isSignature(m) && m.only.includes(id)).length;
  const done = isMasterLive() && masterState(w).done;
  return { name: S.name, n, max, steps: S.steps.map((s) => { const a = applyStep(s, n, old, done); return { ...(a || s), on: !!a }; }) };
}
/** Wording of the special fields of a part or a set step: [text, …]. bolt = the gun is a bolt action. */
export function specialText(m, bolt = false) {
  const out = [], pc = (k) => `${k > 1 ? '+' : '−'}${Math.round(Math.abs(k - 1) * 100)}%`;
  if (m.dmgMul && m.dmgMul !== 1) out.push(`威力 ${pc(m.dmgMul)}`);
  if (m.rangeMul && m.rangeMul !== 1) out.push(`射程 ${pc(m.rangeMul)}`);
  if (m.rpmMul) out.push(bolt ? `ボルト操作 ${pc(m.rpmMul)}` : `連射速度 ${pc(m.rpmMul)}`);
  if (m.reloadMul) out.push(`装填時間 ${pc(m.reloadMul)}`);
  if (m.pierce) out.push(`同レベル防具への貫通 +${Math.round(m.pierce * 100)}%`);
  if (m.autoZero) out.push('弾道補正（弾の落ちを自動で補う）');
  return out;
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

/** Remove the mod in slot. Returns it (or null). Excess rounds above the new capacity are reported in .excess: [{ id, n }] (mag-mix.js) */
export function detachMod(w, slot) {
  const old = w.mods?.[slot] || null;
  if (!old) return null;
  w.mods[slot] = null;
  const cap = wstats(w).mag;
  if ((w.loaded || 0) > cap) old.excess = takeTop(w, w.loaded - cap);
  return old;
}

/** Effective stats of a weapon instance with its attachments applied. Non-weapons return their def. */
export function wstats(w) {
  const d = def(w);
  if (!d || d.type !== 'weapon') return d;
  const mods = modsOf(w);
  const B = weaponBase(d);
  const Q = gradeOf(d);      // 金 / 赤: hits harder with the same round
  const s = { ...d, _wid: weaponId(w), suppressed: false, sightModel: null, hip: 1, noiseMul: 1, laser: false, light: false,
    dmgMul: B.dmgMul * (Q?.dmg || 1), falloff: B.range, vel: B.vel, minK: B.minK, zero: B.zero, stability: B.stability, hipK: B.hipK, balance: B.balance, barrelModel: null,
    recoilV: d.recoil, recoilH: d.recoil, holdAdd: 0, bipod: false, spread0: d.spread, reloadMul: 1, pierce: Q?.pierce || 0, autoZero: false, sig: null };   // コントロール = 縦反動 (V) + 横反動 (H)
  const rc = [1, 1], rcSig = [1, 1];   // 反動の倍率: 通常の部品 / 専用パーツ [縦, 横]
  let rpmMul = 1, X = null;   // X: share of the signature parts (weapon-stats.js sigOf)
  const sig = (m) => (isSignature(m) ? (X ||= { n: 0, old: 0, recoilV: 1, recoilH: 1, hip: 1, dmg: 1, range: 1, vel: 1, ergo: 0, stability: 0, balance: 0 }) : null);
  for (const slot of MOD_SLOTS) {
    const it = mods[slot];
    if (!it) continue;
    const m = def(it);
    if (!m) continue;
    if (m.mcPart && !isMasterLive()) { if (m.magAdd) s.mag += m.magAdd; continue; }   // 伏せている間は性能なし。弾倉の数だけは残す（入っている弾を減らさない）
    const G = sig(m);
    if (G) {   // counted apart, added on top of the capped values below
      G.n++; if (!m.added) G.old++;
      G.recoilV *= partRecoil(it.id, m)[0]; G.recoilH *= partRecoil(it.id, m)[1]; G.hip *= m.hip || 1; G.range *= m.rangeMul || 1; G.vel *= m.velMul || 1;
      G.dmg *= m.dmgMul || 1; G.ergo += m.ergo || 0; G.stability += (m.stability || 0) + spreadToStab(m.spread); G.balance += m.balance || 0;
    }
    const R = partRecoil(it.id, m), M = G ? rcSig : rc;
    M[0] *= R[0]; M[1] *= R[1];
    if (m.holdAdd) s.holdAdd += m.holdAdd;
    if (m.bipod) s.bipod = true;
    if (m.spread) { s.spread *= m.spread; s.stability += spreadToStab(m.spread); }   // accuracy parts also steady the aim
    if (m.stability) s.stability += m.stability;
    if (m.balance && !G) s.balance = Math.max(0, Math.min(100, s.balance + m.balance));
    if (m.dmgMul) s.dmgMul *= m.dmgMul;
    if (m.rpmMul) rpmMul *= m.rpmMul;
    if (m.reloadMul) s.reloadMul *= m.reloadMul;
    if (m.pierce) s.pierce += m.pierce;
    if (m.autoZero) s.autoZero = true;
    if (m.rangeMul) s.falloff *= m.rangeMul;
    if (m.velMul) s.vel *= m.velMul;
    if (slot === 'barrel') s.barrelModel = m.model;
    if (m.ergo) s.ergo = (s.ergo || 50) + m.ergo;
    if (m.magAdd) s.mag = m.magTo?.[s._wid] ?? s.mag + m.magAdd;   // magTo: real capacity per gun (real-attachments.js)
    if (m.adsZoom) { s.adsZoom = m.adsZoom; if (m.scope === false) s.glassZoom = m.adsZoom; }   // glassZoom: prism sights magnify as written (main.js caps the rest at 1.6x)
    if (m.scope !== undefined) s.scope = m.scope;
    if (m.suppressed) s.suppressed = true;
    if (m.noiseMul) s.noiseMul *= m.noiseMul;   // suppressor variants: how far the shot carries
    if (m.hip) s.hip *= m.hip;
    if (m.laser) s.laser = true;
    if (m.light) s.light = true;
    if (slot === 'sight') s.sightModel = m.model;
  }
  // 通常の部品は銃ごとの指数と下限を通す。専用パーツの分はそのまま掛ける（専用一式の強さは変えない）
  const red = rarityOf(d) === 5, floor = red ? PART_FLOOR.red : PART_FLOOR.other, pow = CUSTOM[s._wid] || 1;
  const part = (k, i) => (k < 1 ? Math.max(floor, k ** pow) : k) * rcSig[i];
  s.recoilV = d.recoil * part(rc[0], 0); s.recoilH = d.recoil * part(rc[1], 1);
  if (X) {
    const set = setFor(s._wid, SIGNATURE_SETS[s._wid]), done = isMasterLive() && masterState(w).done;
    for (const step of set?.steps || []) {
      const b = applyStep(step, X.n, X.old, done);
      if (!b) continue;
      if (b.dmgMul) { s.dmgMul *= b.dmgMul; X.dmg *= b.dmgMul; }
      rpmMul *= b.rpmMul || 1; s.reloadMul *= b.reloadMul || 1; s.pierce += b.pierce || 0;
    }
    s.sig = X;
    // 完成: 部品の掛け算を捨てて、素の反動の 10% にする（照準器や二脚の分も重ねない）
    if (done) {
      s.master = true; s.recoilV = s.recoilH = d.recoil * 0.1;
      const k = MASTER[s._wid].doneDmg || 1; s.dmgMul *= k; X.dmg *= k;
    }
  }
  if (rpmMul !== 1) { s.rpm = Math.round(d.rpm * rpmMul); if (d.cycle) s.cycle = d.cycle / rpmMul; }
  s.stability = Math.max(0, Math.min(100, s.stability - (X?.stability || 0))) + (X?.stability || 0);
  s.balance += X?.balance || 0;
  s.recoil = s.recoilV * 0.6 + s.recoilH * 0.4;   // combined (legacy readers)
  const vz = zoomSource(w);   // variable optic: live magnification drives ADS zoom (optics.js)
  if (vz) { s.zoomRange = vz.d.zoomRange; s.zoom = liveZoom(w, vz); s.adsZoom = s.scope ? s.zoom / SCOPE_K : s.zoom; }
  return s;
}
