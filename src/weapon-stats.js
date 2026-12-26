// ============================================================
// GREYZONE — the five player-facing weapon stats + ballistics.
//   ダメージ / 射程  damage multiplier, falloff start (m), muzzle velocity (m/s)
//   コントロール     recoil (vertical climb + horizontal drift)
//   操作速度         `ergo` (internal name kept for saves): ADS / sprint-to-fire / ADS move / reload
//   安定性           aim sway + shake (idle figure-8, breathing, movement wobble, visual recoil)
//   腰撃ち精度       hip-fire cone
//   重心安定性       `balance` (0..100): weight balance — viewmodel look-inertia (aim lag when flicking / turning) and
//                    how fast the aim settles back after a burst (recoil recovery). Separate from 安定性 (sway/shake).
// Weapon defaults live here (keyed by item id, class fallback) so items.js weapon entries stay untouched.
// ============================================================
import { ITEMS } from './items.js';
import { rarityOf } from './rarity.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 100 is the ceiling of what ordinary parts can reach. 至宝の専用パーツ (mods.js isSignature) count on top of it: `s.sig` holds their share
// (multipliers: recoilV / recoilH / hip / dmg / range / vel, points: ergo / stability / balance), so every one of them always takes full effect.
const sigOf = (s, k) => s?.sig?.[k] || 0;

// per-class defaults: falloff start (m), damage at 3× range, velocity (m/s), zero (m), stability, hip factor
const BAL = { pistol: 60, smg: 58, rifle: 50, shotgun: 44, dmr: 42 };   // class default 重心安定性
// per-weapon 重心安定性: heavy / long guns low, bullpup / compact / well-balanced guns high
const BAL_W = { w_lm556: 28, w_lr84: 34, w_hisame: 36, w_kongo: 34, w_rasetsu: 50, w_hakko: 48, w_yoiyami: 76, w_usas: 34, w_rv11: 52, w_rx9: 52, w_deagle: 42, w_bhawk: 46,
  w_m1a: 40, w_fal: 46, w_br762: 44, w_trg42: 38, w_t5000: 44, w_mrad: 48, w_ssg08: 44, w_r700: 44, w_sav110: 40, w_mk20: 52,
  w_kr556: 52, w_g36c: 60, w_hk416: 58, w_m7: 62, w_mpx: 66, w_vector: 70, w_kb: 74, w_oboro: 62, w_vk5: 60, w_44carb: 54, w_raitei: 56, w_mr762: 46 };
const CLS = {
  pistol: { range: 25, minK: 0.6, vel: 360, zero: 25, stability: 50, hipK: 0.9 },
  smg: { range: 32, minK: 0.6, vel: 400, zero: 50, stability: 60, hipK: 0.85 },
  rifle: { range: 70, minK: 0.7, vel: 880, zero: 100, stability: 56, hipK: 1 },
  shotgun: { range: 22, minK: 0.5, vel: 400, zero: 25, stability: 46, hipK: 1 },
  dmr: { range: 120, minK: 0.75, vel: 820, zero: 100, stability: 66, hipK: 2.6 },
};
// per-weapon overrides (stock barrel).
const BASE = {
  w_px9: { range: 25, vel: 360, stability: 50 },
  w_vk5: { range: 32, vel: 400, stability: 62 },
  w_kr556: { range: 70, vel: 880, stability: 58 },
  w_s12: { range: 22, vel: 400, stability: 48 },
  w_mr762: { range: 120, vel: 800, stability: 70 },
  w_rv11: { range: 35, vel: 440, stability: 40, hipK: 1 },
  w_rx9: { range: 20, vel: 360, stability: 40, hipK: 0.8 },
  w_br762: { range: 85, vel: 790, stability: 55, hipK: 1.15 },
  w_m7: { range: 100, vel: 915, stability: 80, hipK: 0.95 },   // legendary: best all-round
  w_lr84: { range: 160, vel: 900, stability: 72, hipK: 3 },
  w_lm556: { range: 65, vel: 880, stability: 42, hipK: 1.25 },
  w_sa12: { range: 16, vel: 400, stability: 46 },
  w_kongo: { range: 25, vel: 400, stability: 54 },
  w_hisame: { range: 168, vel: 910, stability: 78, hipK: 2.7 },
  w_oboro: { range: 34, vel: 300, stability: 76, hipK: 0.72 },
  w_rasetsu: { range: 32, vel: 440, stability: 70, hipK: 0.9 },   // 討伐工房
  w_hakko: { range: 186, vel: 940, stability: 84, hipK: 2.5 },
  w_yoiyami: { range: 44, vel: 330, stability: 86, hipK: 0.62 },
  // caliber × rarity roster
  w_g17: { range: 24, vel: 360, stability: 48 },
  w_vector: { range: 28, vel: 380, stability: 70, hipK: 0.75 },
  w_mpx: { range: 38, vel: 420, stability: 76, hipK: 0.75 },
  w_mini14: { range: 60, vel: 850, stability: 54 },
  w_g36c: { range: 58, vel: 840, stability: 54, hipK: 0.95 },
  w_hk416: { range: 85, vel: 900, stability: 74, hipK: 0.9 },
  w_dbl: { range: 20, vel: 400, stability: 44 },
  w_m1014: { range: 24, vel: 410, stability: 52 },
  w_usas: { range: 27, vel: 420, stability: 62 },
  w_r700: { range: 110, vel: 820, stability: 62, hipK: 3 },
  w_m1a: { range: 105, vel: 800, stability: 60, hipK: 2.4 },
  w_fal: { range: 85, vel: 820, stability: 52, hipK: 1.2 },
  w_mk20: { range: 140, vel: 870, stability: 80, hipK: 2.2 },
  w_bhawk: { range: 30, vel: 420, stability: 36, hipK: 1.05 },
  w_deagle: { range: 32, vel: 430, stability: 38, hipK: 1.1 },
  w_44carb: { range: 50, vel: 560, stability: 62 },
  w_raitei: { range: 42, vel: 470, stability: 62, hipK: 0.85 },
  w_sav110: { range: 130, vel: 860, stability: 58, hipK: 3.4 },
  w_t5000: { range: 145, vel: 880, stability: 66, hipK: 3.1 },
  w_trg42: { range: 155, vel: 895, stability: 70, hipK: 3 },
  w_ssg08: { range: 176, vel: 930, stability: 80, hipK: 2.7 },   // 金鵄: one exact, far-reaching shot (氷雨 has the rate of fire)
  w_mrad: { range: 190, vel: 950, stability: 82, hipK: 2.6 },
  w_kb: { dmgMul: 1.12, range: 48, vel: 715, stability: 78, hipK: 0.72 },   // 4.7x30mm PDW: flatter and longer-reaching than 9mm
};
// reference round per caliber for the damage score (so a 9mm and a .338 read differently)
const REF_DMG = { '9x19': 54, '5.56': 58, '7.62': 80, '6.8': 86, '12g': 120, '11m': 92, '8.4': 135, '4.7': 44 };

/**
 * What a gun of 金 / 赤 rarity does with the same round: damage, and what comes through armour of the round's own level (`pierce`).
 * Goes by the rarity of the item, so a new gun gets it by itself. Only for guns in the player's hands (mods.js wstats): bots fire by the raw def and stay as they were.
 */
export const GRADE = { 4: { dmg: 1.22, pierce: 0.12, name: '名銃' }, 5: { dmg: 1.4, pierce: 0.22, name: '至宝' } };
export const gradeOf = (d) => GRADE[rarityOf(d)] || null;
/** What that means in words ('' for ordinary guns): shown in the item card and the shop. */
export const gradeText = (d) => { const g = gradeOf(d); return g ? `威力 +${Math.round((g.dmg * weaponBase(d).dmgMul - 1) * 100)}% · 同Lv防具 +${Math.round(g.pierce * 100)}%` : ''; };

let _ids = null;
/** id of a weapon def / wstats object / instance. */
export function weaponId(w) {
  if (!w) return null;
  if (typeof w === 'string') return w;
  if (w.id && ITEMS[w.id]) return w.id;
  if (w._wid) return w._wid;
  if (!_ids) { _ids = new Map(); for (const k in ITEMS) _ids.set(ITEMS[k], k); }
  return _ids.get(w) || null;
}

/** Stock-barrel ballistics/handling of a weapon def. */
export function weaponBase(d) {
  const c = CLS[d?.cls] || CLS.rifle, o = BASE[weaponId(d)] || {};
  return { dmgMul: o.dmgMul ?? 1, range: o.range ?? c.range, vel: o.vel ?? c.vel, minK: o.minK ?? c.minK, zero: o.zero ?? c.zero, stability: o.stability ?? c.stability, hipK: o.hipK ?? c.hipK, balance: BAL_W[weaponId(d)] ?? BAL[d?.cls] ?? 50 };
}

/** Ballistics of a wstats() result or a raw def (bots). */
export function ballisticsOf(wdef) {
  if (!wdef) return { dmgMul: 1, range: 60, vel: 800, minK: 0.7, zero: 100 };
  if (wdef.vel && wdef.falloff) return { dmgMul: wdef.dmgMul ?? 1, range: wdef.falloff, vel: wdef.vel, minK: wdef.minK ?? 0.7, zero: wdef.zero ?? 100 };
  return weaponBase(wdef);
}

/** 飛んでいく弾の速さ (m/s)。金・赤の銃はとても速く、それ以外は目で追える程度に遅くする。 */
export function bulletSpeed(wdef, ammoId) {
  const d = ITEMS[wdef?.id] || wdef;
  return ballisticsOf(wdef).vel * (d && rarityOf(d) >= 4 ? 1.3 : 0.4) * (ITEMS[ammoId]?.subsonic ? 0.8 : 1);
}

/** Damage multiplier at distance (m): full up to the falloff start, linear down to minK at 3× range. */
export function falloffMul(wdef, dist) {
  const B = ballisticsOf(wdef);
  const k = dist <= B.range ? 1 : Math.max(B.minK, 1 - (1 - B.minK) * (dist - B.range) / (2 * B.range));
  return k * (B.dmgMul || 1);
}

// ---------------- the five stats (0..100) ----------------
export const STATS = [
  { k: 'power', jp: 'ダメージ / 射程', en: 'DAMAGE / RANGE' },
  { k: 'control', jp: 'コントロール', en: 'CONTROL' },
  { k: 'handling', jp: '操作速度', en: 'HANDLING' },
  { k: 'stability', jp: '安定性', en: 'STABILITY' },
  { k: 'hip', jp: '腰撃ち精度', en: 'HIP-FIRE' },
];
/** The five stats + 重心安定性 (balance) for panels that have room for a sixth row. */
export const STATS_ALL = [...STATS, { k: 'balance', jp: '重心安定性', en: 'BALANCE' }];

/** Hip-fire cone (rad): stock mechanical spread × class/weapon hip factor × hip mods (ADS accuracy parts don't help here). */
export const hipCone = (s) => (s.spread0 ?? s.spread ?? 0.01) * 3.4 * (s.hipK || 1) * (s.hip || 1);

/** Stats of a wstats() result: 0..100 for anything ordinary, past 100 with 至宝の専用パーツ (their gain is added to the capped value). */
export function stats5(s) {
  if (!s || s.type !== 'weapon') return null;
  const X = s.sig, ref = REF_DMG[s.caliber] || 60;
  const pow = (dmg, rng, vel, top) => 60 * clamp(ref * dmg / 140, 0, top) + 40 * clamp(rng / 170, 0, top) + 6 * clamp((vel - 800) / 300, -1, top);
  const dmg = s.dmgMul || 1, rng = s.falloff || 60, vel = s.vel || 800;
  const ctl = (r) => 100 - 55 * Math.log(r / 0.5), aim = (c) => 100 - 36 * Math.log(c / 0.006);   // −18% recoil ≈ +11
  const r = (v, over = 0) => Math.round(clamp(v, 0, 100) + over);
  if (!X) return { power: r(pow(dmg, rng, vel, 1)), control: r(ctl(s.recoil || 1)), handling: r(s.ergo ?? 50), stability: r(s.stability ?? 55), hip: r(aim(hipCone(s))), balance: r(s.balance ?? 50) };
  const p0 = [dmg / X.dmg, rng / X.range, vel / X.vel], c0 = (s.recoilV / X.recoilV) * 0.6 + (s.recoilH / X.recoilH) * 0.4;
  return {
    power: r(pow(...p0, 1), pow(dmg, rng, vel, 9) - pow(...p0, 9)),
    control: r(ctl(c0), ctl(s.recoil) - ctl(c0)),
    handling: r((s.ergo ?? 50) - X.ergo, X.ergo),
    stability: r((s.stability ?? 55) - X.stability, X.stability),
    hip: r(aim(hipCone(s) / X.hip), -36 * Math.log(X.hip)),
    balance: r((s.balance ?? 50) - X.balance, X.balance),
  };
}

/** Sub-label under a stat (raw numbers) for the gunsmith panel. */
export function statDetail(k, s) {
  switch (k) {
    case 'power': return `×${(s.dmgMul || 1).toFixed(2)} · ${Math.round(s.falloff || 0)}m · ${Math.round(s.vel || 0)}m/s`;
    case 'control': return `縦反動 ${((s.recoilV ?? s.recoil) || 0).toFixed(2)} · 横反動 ${((s.recoilH ?? s.recoil) || 0).toFixed(2)}`;
    case 'handling': return `構え ${Math.round(adsTimeOf(s) * 1000)}ms · 装填 ×${reloadMulOf(s).toFixed(2)}`;
    case 'stability': return `揺れ ×${swayMulOf(s).toFixed(2)} · 息止め ${breathHoldOf(s).toFixed(1)}s${s.bipod ? ' · 二脚' : ''}`;
    case 'balance': return `視点慣性 ×${lookInertiaOf(s).toFixed(2)} · 反動回復 ×${recoverMulOf(s).toFixed(2)}`;
    case 'hip': return `拡散 ${(hipCone(s) * 1000).toFixed(1)}`;
  }
  return '';
}

// ---------------- 操作速度 (ergo) effects ----------------
export const ergoK = (s) => clamp((s?.ergo ?? 60) / 60, 0.55, 1.5 + sigOf(s, 'ergo') / 60);
/** Rough time to reach ~95% ADS (for display). */
export const adsTimeOf = (s) => 3 / (12 * ergoK(s));
/** Delay before you can fire after sprinting (s). */
export const sprintFireDelay = (s) => Math.max(0.04, 0.42 - 0.3 * clamp((s?.ergo ?? 60) / 100, 0, 1 + sigOf(s, 'ergo') / 100));
/** Movement speed multiplier while aiming (was a flat 0.6). */
export const adsMoveMul = (s) => Math.min(0.86, 0.48 + 0.24 * clamp((s?.ergo ?? 60) / 100, 0, 1 + sigOf(s, 'ergo') / 100));
/** Reload time multiplier relative to the stock weapon (stock = 1). */
export function reloadMulOf(s) {
  const b = ITEMS[weaponId(s)];
  return clamp(1 - ((s?.ergo ?? 60) - (b?.ergo ?? s?.ergo ?? 60)) * 0.005, 0.8, 1.25) * (s?.reloadMul || 1);
}

// ---------------- 安定性 effects ----------------
/** Sway amplitude multiplier from stability (0 → 1.7, 100 → 0.4, 150 → 0.21, 200 → 0.13). */
export const swayMulOf = (s) => { const v = s?.stability ?? 55; return v > 100 ? 0.4 * (100 / v) ** 1.6 : 1.7 - 1.3 * clamp(v / 100, 0, 1); };
/** Hold-breath duration (s). */
export const breathHoldOf = (s) => 2.5 + 5.5 * clamp((s?.stability ?? 55) / 100, 0, 2) + (s?.holdAdd || 0);
/** Visual recoil (viewmodel kick / camera shake) multiplier. */
export const kickMulOf = (s) => { const v = s?.stability ?? 55; return v > 100 ? 0.65 * (100 / v) ** 0.8 : 1.35 - 0.7 * clamp(v / 100, 0, 1); };

/** Mod spread multiplier → 安定性 points. */
export const spreadToStab = (m) => (m && m !== 1 ? (1 - m) * 80 : 0);

// ---------------- 重心安定性 (balance) effects ----------------
/** Viewmodel look-inertia multiplier (aim lag when turning / flicking): 100 → 0.45, 0 → 1.6. */
export const lookInertiaOf = (s) => { const v = s?.balance ?? 50; return v > 100 ? 0.45 * (100 / v) ** 1.5 : 1.6 - 1.15 * clamp(v / 100, 0, 1); };
/** Speed at which the viewmodel springs back to centre after a flick (1/s). */
export const lookReturnOf = (s) => 6 + 6 * clamp((s?.balance ?? 50) / 100, 0, 1.6);
/** Recoil recovery speed multiplier (aim returns to the pre-burst point): 100 → 1.7, 0 → 0.6. */
export const recoverMulOf = (s) => 0.6 + 1.1 * clamp((s?.balance ?? 50) / 100, 0, 1.6);
