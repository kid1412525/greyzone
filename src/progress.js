// ============================================================
// GREYZONE — player progression: experience / level and skills.
// State lives in profile.progress (persisted by Profile.toJSON).
// Skills improve slowly by use and give small, capped bonuses that
// gameplay code reads through skillMult(profile, key).
// ============================================================

export const MAX_LEVEL = 60;
export const SKILL_MAX_PTS = 1000;   // points for a maxed skill (Lv.30) — same total as the old Lv.10 cap, so saves keep their progress
export const SKILL_MAX_LV = 30;
const SKILL_LV_PTS = SKILL_MAX_PTS / SKILL_MAX_LV;
const skillLv = (pts) => Math.min(SKILL_MAX_LV, Math.floor(pts / SKILL_LV_PTS + 1e-9));

/** Skill table: effect `max` is the bonus at full skill. */
export const SKILLS = {
  endurance: { jp: '持久力', en: 'ENDURANCE', icon: '走', train: '全力疾走で上昇', effect: (f) => `スタミナ消費 −${pct(0.2 * f)}` },
  strength: { jp: '筋力', en: 'STRENGTH', icon: '力', train: '重い荷物を背負っての移動・近接攻撃で上昇', effect: (f) => `近接ダメージ +${pct(0.15 * f)}` },
  recoil: { jp: '反動制御', en: 'RECOIL CONTROL', icon: '反', train: '射撃で上昇', effect: (f) => `反動 −${pct(0.15 * f)}` },
  firstaid: { jp: '応急処置', en: 'FIRST AID', icon: '医', train: '医薬品の使用で上昇', effect: (f) => `医薬品の使用時間 −${pct(0.2 * f)}` },
  stealth: { jp: '隠密', en: 'STEALTH', icon: '隠', train: 'しゃがみ移動・不意打ちで上昇', effect: (f) => `足音 −${pct(0.2 * f)} · 不意打ち +${pct(0.15 * f)}` },
  search: { jp: '探索', en: 'SEARCH', icon: '探', train: 'コンテナや死体の捜索で上昇', effect: (f) => `捜索時間 −${pct(0.2 * f)}` },
};

function pct(v) { return `${(v * 100).toFixed(v * 100 < 10 ? 1 : 0)}%`; }

// ------------------------------------------------------------ notify / events
let notifyFn = null;
/** UI layer registers how to show messages (toast). */
export function setNotify(fn) { notifyFn = fn; }
export function notify(msg, kind = 'info') { try { notifyFn?.(msg, kind); } catch (e) { /* ui optional */ } }

const listeners = {};
export function on(evt, fn) { (listeners[evt] || (listeners[evt] = [])).push(fn); }
export function emit(evt, ...args) { for (const fn of listeners[evt] || []) { try { fn(...args); } catch (e) { console.error(e); } } }

// ------------------------------------------------------------ state
/** Normalize (and create) profile.progress; safe for old saves. */
export function ensureProgress(profile) {
  if (!profile) return null;
  let p = profile.progress;
  if (!p || typeof p !== 'object') p = profile.progress = {};
  if (!Number.isFinite(p.xp) || p.xp < 0) p.xp = 0;
  if (!p.skills || typeof p.skills !== 'object') p.skills = {};
  for (const k of Object.keys(SKILLS)) if (!Number.isFinite(p.skills[k])) p.skills[k] = 0;
  if (!p.tasks || typeof p.tasks !== 'object') p.tasks = {};
  const t = p.tasks;
  if (!t.active || typeof t.active !== 'object') t.active = {};
  if (!Array.isArray(t.done)) t.done = [];
  if (!Array.isArray(t.seen)) t.seen = [];
  return p;
}

// ------------------------------------------------------------ experience / level
/** XP needed to go from level L to L+1. */
export const xpStep = (L) => 800 + 400 * (L - 1);

export function levelInfo(xp) {
  let L = 1, base = 0;
  while (L < MAX_LEVEL && xp >= base + xpStep(L)) { base += xpStep(L); L++; }
  const need = L >= MAX_LEVEL ? 0 : xpStep(L);
  const cur = xp - base;
  return { level: L, cur, need, frac: need ? Math.min(1, cur / need) : 1, total: xp };
}

export const playerLevel = (profile) => levelInfo(ensureProgress(profile)?.xp || 0).level;

/** Add experience; announces level-ups. Returns the amount added. */
export function addXP(profile, n, reason = '') {
  const p = ensureProgress(profile);
  n = Math.max(0, Math.round(n || 0));
  if (!p || !n) return 0;
  const before = levelInfo(p.xp).level;
  p.xp += n;
  const after = levelInfo(p.xp).level;
  if (after > before) {
    notify(`レベルアップ！ Lv.${after}  LEVEL UP`, 'level');
    emit('levelup', after, before);
  }
  emit('xp', n, reason);
  return n;
}

// ------------------------------------------------------------ skills
export function skillFrac(profile, key) {
  const v = profile?.progress?.skills?.[key];
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v / SKILL_MAX_PTS)) : 0;
}

export function skillInfo(profile, key) {
  const pts = ensureProgress(profile)?.skills[key] || 0;
  const level = skillLv(pts);
  return { key, ...SKILLS[key], pts, level, frac: Math.min(1, pts / SKILL_MAX_PTS), sub: level >= SKILL_MAX_LV ? 1 : Math.max(0, (pts - level * SKILL_LV_PTS) / SKILL_LV_PTS) };
}

/** Train a skill by `amt` points (diminishing returns towards the cap). */
export function skillUse(profile, key, amt) {
  const p = ensureProgress(profile);
  if (!p || !(key in SKILLS) || !(amt > 0)) return;
  const v = p.skills[key];
  if (v >= SKILL_MAX_PTS) return;
  const f = v / SKILL_MAX_PTS;
  const nv = Math.min(SKILL_MAX_PTS, v + amt * (1 - 0.6 * f));
  p.skills[key] = nv;
  const lv0 = skillLv(v), lv1 = skillLv(nv);
  if (lv1 > lv0) notify(`スキル上昇：${SKILLS[key].jp} Lv.${lv1}`, 'level');
}

/**
 * Gameplay multiplier from skills (1 = no effect).
 *  stamina   — sprint stamina drain        (endurance, −20%)
 *  meleeDmg  — melee damage               (strength, +15%)
 *  recoil    — weapon recoil              (recoil, −15%)
 *  medTime   — med use time               (firstaid, −20%)
 *  noise     — footstep noise radius      (stealth, −20%)
 *  sneakDmg  — sneak / backstab damage    (stealth, +15%)
 *  searchTime— container search time      (search, −20%)
 */
export function skillMult(profile, key) {
  if (!profile) return 1;
  switch (key) {
    case 'stamina': return 1 - 0.2 * skillFrac(profile, 'endurance');
    case 'meleeDmg': return 1 + 0.15 * skillFrac(profile, 'strength');
    case 'recoil': return 1 - 0.15 * skillFrac(profile, 'recoil');
    case 'medTime': return 1 - 0.2 * skillFrac(profile, 'firstaid');
    case 'noise': return 1 - 0.2 * skillFrac(profile, 'stealth');
    case 'sneakDmg': return 1 + 0.15 * skillFrac(profile, 'stealth');
    case 'searchTime': return 1 - 0.2 * skillFrac(profile, 'search');
    default: return 1;
  }
}

// ------------------------------------------------------------ gameplay tracking hooks (tiny calls from shared code)
export const raidXP = { total: 0, parts: {}, mul: 1 };   // mul: raid XP multiplier (scav runs, src/scav.js)
export function resetRaidXP() { raidXP.total = 0; raidXP.parts = {}; }
/** XP earned during a raid (also tallied for the result screen). */
export function raidAddXP(profile, n, kind) {
  const got = addXP(profile, (n || 0) * (raidXP.mul ?? 1), kind);
  raidXP.total += got;
  raidXP.parts[kind] = (raidXP.parts[kind] || 0) + got;
  return got;
}

/** A shot was fired by the player. */
export function trackShot(profile) { skillUse(profile, 'recoil', 0.22); }

/** A med item finished being used. */
export function trackMed(profile, item) {
  skillUse(profile, 'firstaid', 6);
  raidAddXP(profile, 15, 'meds');
  emit('med', profile, item);
}

/** One item revealed while searching a container / body. */
export function trackSearch(profile) {
  skillUse(profile, 'search', 1.4);
  raidAddXP(profile, 4, 'loot');
  emit('search', profile);
}

/** Melee strike landed; sneak = target unaware or struck from behind. */
export function trackMeleeHit(profile, sneak) {
  skillUse(profile, 'strength', 1.5);
  if (sneak) skillUse(profile, 'stealth', 3);
}
