// ============================================================
// GREYZONE — 武器の熟練度 (weapon mastery).
// Per weapon model (item id): XP from kills, headshots, damage dealt and
// reloads → levels 1..10 with small perks (reload / recoil / ADS speed)
// and cosmetic unlocks (mastery-only skins in src/skins.js, badges).
// State: profile.mastery = { w: { itemId: xp }, ups: n } (plain JSON,
// normalised lazily; persisted by Profile.toJSON).
// Gameplay code reads perks through masteryMult(profile, itemId, key).
// ============================================================
import { ITEMS } from './items.js';
import { notify } from './progress.js';
import { SKINS } from './skins.js';

export const MASTERY_MAX = 10;
/** XP needed to go from level L to L+1 (Lv.10 total ≈ 9,900 XP). */
export const masteryStep = (L) => 300 + 200 * (L - 1);
const XP = { kill: 100, headKill: 60, bossKill: 400, head: 8, dmgK: 0.4, reload: 6 };

/** Cosmetic unlocks: mastery-only weapon skins (src/skins.js m_*) — granted once, usable on every weapon. */
export const MASTERY_SKINS = [
  { skin: 'm_ironsight', lv: 5, n: 1, label: 'いずれかの武器で熟練度 Lv.5' },
  { skin: 'm_ghostline', lv: 8, n: 1, label: 'いずれかの武器で熟練度 Lv.8' },
  { skin: 'm_crown', lv: 10, n: 1, label: 'いずれかの武器で熟練度 Lv.10' },
  { skin: 'm_arsenal', lv: 10, n: 3, label: '3 種類の武器で熟練度 Lv.10' },
];
/** Badge tier for a level: 0 none, 1 bronze (Lv.5), 2 silver (Lv.8), 3 gold (Lv.10). */
export const badgeTier = (lv) => (lv >= 10 ? 3 : lv >= 8 ? 2 : lv >= 5 ? 1 : 0);
export const BADGE = { 1: ['銅', 'BRONZE'], 2: ['銀', 'SILVER'], 3: ['金', 'GOLD'] };

// ------------------------------------------------------------ state
let bonusFn = null;
/** seasons.js registers the permanent veteran XP bonus (multiplier ≥ 1). */
export function setMasteryBonus(fn) { bonusFn = fn; }

export function ensureMastery(profile) {
  if (!profile) return null;
  let m = profile.mastery;
  if (!m || typeof m !== 'object') m = profile.mastery = {};
  if (!m.w || typeof m.w !== 'object') m.w = {};
  for (const k of Object.keys(m.w)) if (!Number.isFinite(m.w[k]) || m.w[k] < 0) m.w[k] = 0;
  if (!Number.isFinite(m.ups)) m.ups = 0;   // lifetime level-ups (season score reads the delta)
  return m;
}

export function masteryLevelOf(xp) {
  let L = 1, base = 0;
  while (L < MASTERY_MAX && xp >= base + masteryStep(L)) { base += masteryStep(L); L++; }
  const need = L >= MASTERY_MAX ? 0 : masteryStep(L);
  return { level: L, cur: xp - base, need, frac: need ? Math.min(1, (xp - base) / need) : 1, xp };
}
export const isMasteryWeapon = (id) => ITEMS[id]?.type === 'weapon';
export function masteryInfo(profile, id) {
  const xp = profile?.mastery?.w?.[id] || 0;
  return { id, ...masteryLevelOf(xp) };
}
export const masteryLevel = (profile, id) => (isMasteryWeapon(id) ? masteryInfo(profile, id).level : 1);

// ------------------------------------------------------------ perks
/** Perk values at level L. reload: −3% every 2 levels; recoil: up to −5% at the top level; ADS speed: +1.5%/level. */
export function perksAt(L) {
  return { reload: 1 - 0.03 * Math.floor(L / 2), recoil: 1 - 0.05 * (L - 1) / (MASTERY_MAX - 1), ads: 1 + 0.015 * (L - 1) };
}
/** Gameplay multiplier for the given weapon (1 = no effect). key: reload | recoil | ads */
export function masteryMult(profile, id, key) {
  if (!profile || !isMasteryWeapon(id)) return 1;
  return perksAt(masteryLevel(profile, id))[key] ?? 1;
}
const pc = (v) => `${Math.round(Math.abs(v - 1) * 1000) / 10}%`;
export function perkText(L) {
  const p = perksAt(L);
  return `リロード −${pc(p.reload)} · 反動 −${pc(p.recoil)} · 構え +${pc(p.ads)}`;
}

// ------------------------------------------------------------ gain
let toastFn = null;
/** UI registers how a mastery level-up is shown (in-raid toast). */
export function setMasteryToast(fn) { toastFn = fn; }

/** Add mastery XP to a weapon model. Returns the new level if it went up, else 0. */
export function addMasteryXP(profile, id, n) {
  if (!profile || !isMasteryWeapon(id) || !(n > 0)) return 0;
  const m = ensureMastery(profile);
  const before = masteryLevelOf(m.w[id] || 0).level;
  m.w[id] = (m.w[id] || 0) + n * (bonusFn ? bonusFn(profile) : 1);
  const after = masteryLevelOf(m.w[id]).level;
  if (after <= before) return 0;
  m.ups += after - before;
  const d = ITEMS[id];
  const msg = `熟練度アップ：${d.short || d.name} Lv.${after} — ${perkText(after)}`;
  try { if (toastFn) toastFn(msg, 'level'); else notify(msg, 'level'); } catch (e) { /* ui optional */ }
  for (const u of checkMasterySkins(profile)) {
    try { (toastFn || notify)(`熟練度報酬：スキン「${u.name}」を解放した`, 'good'); } catch (e) { /* */ }
  }
  return after;
}

/** Grant mastery skins whose requirement is met. Returns the newly granted [{skin,name}]. */
export function checkMasterySkins(profile) {
  const m = ensureMastery(profile), out = [];
  const lv = Object.keys(m.w).filter(isMasteryWeapon).map((id) => masteryLevelOf(m.w[id]).level);
  for (const u of MASTERY_SKINS) {
    if ((profile.skins || []).includes(u.skin)) continue;
    if (lv.filter((l) => l >= u.lv).length >= u.n) { profile.skins = [...(profile.skins || []), u.skin]; out.push({ skin: u.skin, name: SKINS[u.skin]?.name || u.skin }); }
  }
  return out;
}

// ------------------------------------------------------------ raid hooks (called from seasons.js metaKill / metaHit, player.js reload)
const curGunId = (game) => {
  const P = game?.shot || game?.player, it = P?.item;
  if (!it || game.killSrc === 'throw' || P.slot === 'melee') return null;
  return isMasteryWeapon(it.id) ? it.id : null;
};
const live = (game) => game && game.state === 'raid' && !game.rangeMode;

export function masteryKill(game, bot, part, boss) {
  if (!live(game)) return;
  const id = curGunId(game);
  if (!id) return;
  addMasteryXP(game.profile, id, XP.kill + (part === 'head' ? XP.headKill : 0) + (boss ? XP.bossKill : 0));
}
export function masteryHit(game, ent, part, res) {
  if (!live(game) || !ent || ent === game.player || ent.faction === game.player?.faction) return;
  const id = curGunId(game);
  if (!id) return;
  addMasteryXP(game.profile, id, (res?.dmg || 0) * XP.dmgK + (part === 'head' ? XP.head : 0));
}
export function masteryReload(game, id) {
  if (!live(game)) return;
  addMasteryXP(game.profile, id, XP.reload);
}

/** [{ id, name, short, level, cur, need, frac, xp, tier }] for weapons with any XP, best first. */
export function masteryList(profile) {
  const m = ensureMastery(profile);
  return Object.keys(m.w).filter((id) => isMasteryWeapon(id) && m.w[id] > 0)
    .map((id) => { const i = masteryInfo(profile, id); return { ...i, name: ITEMS[id].name, short: ITEMS[id].short || ITEMS[id].name, tier: badgeTier(i.level) }; })
    .sort((a, b) => b.xp - a.xp);
}

// ------------------------------------------------------------ small UI snippets (tooltip / gunsmith; no UI imports here)
let G = null;
/** Bind the game so tooltips can read the live profile (seasons.js / season-ui.js). */
export function bindMasteryGame(game) { if (game) G = game; }
const badgeHTML = (t) => (t ? `<i class="gz-ms-badge gz-tier-${t}" title="熟練度バッジ ${BADGE[t][0]} ${BADGE[t][1]}">${BADGE[t][0]}</i>` : '');
/** Tooltip value: "Lv.4 ▮▮▯ · リロード −6% …" (null when not a gun / no game bound). */
export function masteryTipHTML(id, profile = G?.profile) {
  if (!profile || !isMasteryWeapon(id)) return null;
  const i = masteryInfo(profile, id);
  return `${badgeHTML(badgeTier(i.level))}Lv.${i.level}<small> ${i.need ? `${Math.floor(i.cur)}/${i.need} XP` : 'MAX'}</small>`;
}
/** Gunsmith side panel block. */
export function masteryPanelHTML(id, profile = G?.profile) {
  if (!profile || !isMasteryWeapon(id)) return '';
  const i = masteryInfo(profile, id), t = badgeTier(i.level);
  const next = i.level < MASTERY_MAX ? perkText(i.level + 1) : null;
  return `<div class="gz-gs-sec">熟練度<em>MASTERY</em></div>
    <div class="gz-ms-gs"><div class="gz-ms-gs-top">${badgeHTML(t)}<b>Lv.${i.level}</b><span>/ ${MASTERY_MAX}</span><small>${i.need ? `${Math.floor(i.cur)} / ${i.need} XP` : 'MAX'}</small></div>
      <div class="gz-meter"><i style="width:${(i.frac * 100).toFixed(1)}%"></i></div>
      <div class="gz-ms-gs-perk">${perkText(i.level)}</div>
      ${next ? `<div class="gz-ms-gs-next">次のレベル: ${next}</div>` : ''}
      <div class="gz-ms-gs-how">撃破・ヘッドショット・与ダメージ・リロードで上昇</div></div>`;
}
