// ============================================================
// GREYZONE — 実績 (achievements) and 称号 (titles).
// Achievements are evaluated from persistent statistics (profile.stats,
// profile.progress, profile.base, profile.goals.s …) — never from one-off
// events — so they can also be granted retroactively for old saves.
// State: profile.goals.ach = { id: unlockTime }, profile.goals.title = achievement id
// whose title is equipped. Rewards: titles, money, melee skins (src/skins.js a_*).
// ============================================================
import { ensureProgress, playerLevel, on, notify } from './progress.js';
import { TASKS } from './tasks.js';
import { FACILITIES } from './base.js';
import { ITEMS } from './items.js';
import { MAP_ORDER } from './maps/index.js';
import { ensureGoals, goalsInRaid, goalsGame, BOSS_KINDS } from './goals.js';

export const CATS = {
  combat: ['戦闘', 'COMBAT'],
  melee: ['近接', 'MELEE'],
  boss: ['ボス討伐', 'BOSS'],
  survival: ['生存', 'SURVIVAL'],
  economy: ['経済', 'ECONOMY'],
  explore: ['探索', 'EXPLORATION'],
  hideout: ['拠点・成長', 'HIDEOUT'],
  collect: ['収集', 'COLLECTION'],
};

// ------------------------------------------------------------ values (all cumulative / monotonic)
const st = (p) => p.stats || {};
const raidKills = () => (goalsInRaid() ? goalsGame()?.player?.kills || 0 : 0);   // kills not yet folded into profile.stats
const V = {
  kills: (p) => (st(p).kills || 0) + raidKills(),
  head: (p, g) => g.s.head,
  long: (p, g) => g.s.long,
  throw: (p, g) => g.s.throw,
  raidKills: (p, g) => g.s.raidKillsMax,
  melee: (p, g) => g.s.melee,
  boss: (p, g) => Math.max(g.s.boss, st(p).bossKills || 0),
  bossKinds: (p, g) => Object.keys(BOSS_KINDS).filter((k) => g.s.bossBy[k] > 0).length,
  bKongo: (p, g) => g.s.bossBy.b_kongo || 0,   // more bosses (src/boss-roster.js)
  bHisame: (p, g) => g.s.bossBy.b_hisame || 0,
  bOboro: (p, g) => g.s.bossBy.b_oboro || 0,
  bossRaid: (p) => p.bossRaid?.clears || 0,   // ボスレイド (src/boss-raid.js)
  bossRaidFast: (p) => (Object.values(p.bossRaid?.best || {}).some((t) => t > 0 && t <= 600) ? 1 : 0),
  survived: (p, g) => Math.max(st(p).survived || 0, g.s.extracts),
  streak: (p, g) => g.s.bestStreak,
  night: (p, g) => g.s.night,
  meds: (p, g) => g.s.meds,
  haul: (p) => Math.max(0, st(p).bestHaul || 0),
  money: (p) => p.money || 0,
  diamonds: (p) => st(p).diamonds || 0,   // ダイヤモンド「紅涙」持ち帰り数 (src/raid-log.js)
  search: (p, g) => g.s.search,
  maps: (p, g) => MAP_ORDER.filter((id) => g.s.maps[id] > 0).length,
  level: (p) => playerLevel(p),
  tasks: (p) => ensureProgress(p).tasks.done.filter((id) => TASKS.some((t) => t.id === id)).length,
  base: (p) => { const lv = p.base?.lv || {}; return FACILITIES.reduce((s, f) => s + Math.min(f.levels.length, lv[f.id] | 0), 0); },
  daily: (p, g) => g.s.daily,
  weekly: (p, g) => g.s.weekly,
  meleeOwned: (p) => (p.melee?.owned || []).filter((id) => ITEMS[id]).length,
  skins: (p) => (p.skins || []).length,
  achs: (p, g) => Object.keys(g.ach).filter((id) => ACH_BY[id] && id !== 'meta').length,
};

// ------------------------------------------------------------ definitions
// tier 1..3 (bronze / silver / gold); reward: { title:[jp,en], money, skin }
const A = (id, cat, tier, name, en, desc, v, need, reward = {}) => ({ id, cat, tier, name, en, desc, v, need, reward });
export const ACHIEVEMENTS = [
  // combat
  A('kill1', 'combat', 1, '初陣', 'FIRST BLOOD', '敵を通算 10 人倒す', 'kills', 10, { money: 20000 }),
  A('kill2', 'combat', 2, '灰域の狩人', 'HUNTER', '敵を通算 100 人倒す', 'kills', 100, { title: ['灰域の狩人', 'HUNTER'] }),
  A('kill3', 'combat', 3, '殲滅者', 'ANNIHILATOR', '敵を通算 500 人倒す', 'kills', 500, { title: ['殲滅者', 'ANNIHILATOR'], money: 250000 }),
  A('head1', 'combat', 1, '照準調整', 'ZEROED IN', 'ヘッドショットで 10 人倒す', 'head', 10, { money: 25000 }),
  A('head2', 'combat', 2, '精密射手', 'MARKSMAN', 'ヘッドショットで 50 人倒す', 'head', 50, { title: ['精密射手', 'MARKSMAN'] }),
  A('head3', 'combat', 3, '眉間の死神', 'REAPER', 'ヘッドショットで 200 人倒す', 'head', 200, { title: ['眉間の死神', 'REAPER'], money: 200000 }),
  A('long', 'combat', 2, '鷹の目', 'HAWKEYE', '60m 以上離れた敵を 10 人倒す', 'long', 10, { title: ['鷹の目', 'HAWKEYE'] }),
  A('throw', 'combat', 2, '擲弾兵', 'GRENADIER', '投擲物（手榴弾・投げナイフ）で 5 人倒す', 'throw', 5, { title: ['擲弾兵', 'GRENADIER'] }),
  A('rampage', 'combat', 3, '一騎当千', 'ONE-MAN ARMY', '1 回の出撃で 8 人倒す', 'raidKills', 8, { title: ['一騎当千', 'ONE-MAN ARMY'], money: 80000 }),
  // melee
  A('mel1', 'melee', 1, '刃の洗礼', 'FIRST CUT', '近接武器で敵を 1 人倒す', 'melee', 1, { money: 15000 }),
  A('mel2', 'melee', 2, '刃の使い手', 'BLADESMAN', '近接武器で敵を 10 人倒す', 'melee', 10, { skin: 'a_ember', title: ['刃の使い手', 'BLADESMAN'] }),
  A('mel3', 'melee', 3, '刃の亡霊', 'BLADE PHANTOM', '近接武器で敵を 50 人倒す', 'melee', 50, { skin: 'a_hex', title: ['刃の亡霊', 'BLADE PHANTOM'] }),
  // boss
  A('boss1', 'boss', 1, '首級', 'HEADHUNTER', 'ボスを 1 体撃破する', 'boss', 1, { title: ['首狩り', 'HEADHUNTER'], money: 50000 }),
  A('boss2', 'boss', 2, '猛獣狩り', 'BIG GAME', 'ボスを通算 5 体撃破する', 'boss', 5, { money: 150000 }),
  A('boss3', 'boss', 3, '四将討伐', 'WARLORD SLAYER', '4 種類のボス（鉄壁・剛鉄・鶚・鬼熊）をすべて撃破する', 'bossKinds', 4, { title: ['討伐者', 'WARLORD SLAYER'], money: 300000 }),
  A('bossKng', 'boss', 2, '不壊を砕く', 'JUGGERNAUT DOWN', '重装兵「金剛」を撃破する', 'bKongo', 1, { money: 120000 }),
  A('bossHsm', 'boss', 2, '雪原の赤い点', 'LASER SNUFFED', '狙撃手「氷雨」を撃破する', 'bHisame', 1, { money: 120000 }),
  A('bossObr', 'boss', 2, '狩人狩り', 'HUNT THE HUNTER', '狩人「朧」を撃破する', 'bOboro', 1, { title: ['狩人狩り', 'HUNTER HUNTER'], money: 120000 }),
  A('boss4', 'boss', 3, '七将討伐', 'SEVEN WARLORDS', '7 種類のボスをすべて撃破する', 'bossKinds', 7, { title: ['七将殺し', 'WARLORD BANE'], money: 500000 }),
  A('braid1', 'boss', 2, '首領討伐戦', 'BOSS RAIDER', 'ボスレイドを達成する（全ボス撃破）', 'bossRaid', 1, { title: ['討伐隊長', 'RAID LEADER'], money: 150000 }),
  A('braid2', 'boss', 3, '電撃討伐', 'BLITZ', 'ボスレイドを討伐タイム 10:00 以内で達成する', 'bossRaidFast', 1, { title: ['電撃の首狩り', 'BLITZ RAIDER'], money: 300000 }),
  // survival
  A('surv1', 'survival', 1, '生還者', 'SURVIVOR', '作戦から 1 回生還する', 'survived', 1, { money: 10000 }),
  A('surv2', 'survival', 2, '帰還の常連', 'REGULAR', '作戦から通算 10 回生還する', 'survived', 10, { title: ['帰還者', 'RETURNER'] }),
  A('surv3', 'survival', 3, '不死身', 'UNKILLABLE', '作戦から通算 50 回生還する', 'survived', 50, { title: ['不死身', 'UNKILLABLE'], money: 200000 }),
  A('streak', 'survival', 2, '連続生還', 'ON A ROLL', '5 回連続で作戦から生還する', 'streak', 5, { skin: 'a_veteran' }),
  A('night1', 'survival', 1, '夜を往く', 'NIGHTWALKER', '夜間の作戦から脱出する', 'night', 1, { money: 20000 }),
  A('night2', 'survival', 2, '夜の住人', 'CREATURE OF NIGHT', '夜間の作戦から 10 回脱出する', 'night', 10, { title: ['夜の住人', 'NIGHT DWELLER'] }),
  A('meds', 'survival', 1, '野戦衛生', 'FIELD MEDIC', '作戦中に医薬品を 25 回使用する', 'meds', 25, { title: ['野戦衛生兵', 'FIELD MEDIC'] }),
  // economy
  A('haul1', 'economy', 1, '黒字', 'IN THE BLACK', '1 回の出撃で ₵100,000 の収益を上げる', 'haul', 100000, { money: 20000 }),
  A('haul2', 'economy', 2, '運び屋', 'SMUGGLER', '1 回の出撃で ₵500,000 の収益を上げる', 'haul', 500000, { title: ['運び屋', 'SMUGGLER'] }),
  A('haul3', 'economy', 3, '一攫千金', 'JACKPOT', '1 回の出撃で ₵2,000,000 の収益を上げる', 'haul', 2000000, { title: ['一攫千金', 'JACKPOT'] }),
  A('dia1', 'economy', 2, '紅涙', 'RED TEAR', 'ダイヤモンド「紅涙」を持ち帰る', 'diamonds', 1, { title: ['紅涙の主', 'RED TEAR'], money: 300000 }),
  A('dia2', 'economy', 3, '宝石王', 'GEM KING', 'ダイヤモンド「紅涙」を通算 5 個持ち帰る', 'diamonds', 5, { title: ['宝石王', 'GEM KING'], money: 1000000 }),
  A('rich', 'economy', 2, '資産家', 'TYCOON', '資金 ₵1,000,000 を保有する', 'money', 1000000, { title: ['資産家', 'TYCOON'] }),
  // exploration
  A('search1', 'explore', 1, '漁り屋', 'SCAVENGER', 'コンテナ・死体から物資を 100 点発見する', 'search', 100, { money: 20000 }),
  A('search2', 'explore', 2, '物資の嗅覚', 'BLOODHOUND', 'コンテナ・死体から物資を 1,000 点発見する', 'search', 1000, { title: ['探索者', 'PATHFINDER'] }),
  A('maps', 'explore', 2, '全域踏破', 'CARTOGRAPHER', 'すべての作戦区域から 1 回以上脱出する', 'maps', () => MAP_ORDER.length, { title: ['踏破者', 'CARTOGRAPHER'], money: 60000 }),
  // hideout / progression
  A('lv1', 'hideout', 1, '一人前', 'SEASONED', 'レベル 10 に到達する', 'level', 10, { money: 50000 }),
  A('lv2', 'hideout', 2, '歴戦の兵', 'VETERAN', 'レベル 30 に到達する', 'level', 30, { title: ['歴戦の兵', 'VETERAN'] }),
  A('task1', 'hideout', 1, '頼れる請負人', 'RELIABLE', '依頼を 5 件完了する', 'tasks', 5, { money: 40000 }),
  A('task2', 'hideout', 3, '完遂', 'CONTRACTOR', 'すべての依頼を完了する', 'tasks', () => TASKS.length, { title: ['請負人', 'CONTRACTOR'], money: 150000 }),
  A('base', 'hideout', 2, '拠点整備', 'ENGINEER', '拠点施設を合計 8 段階強化する', 'base', () => Math.min(8, FACILITIES.reduce((s, f) => s + f.levels.length, 0)), { title: ['工兵', 'ENGINEER'] }),
  A('daily', 'hideout', 1, '日課', 'ROUTINE', '日替わり依頼を 10 件達成する', 'daily', 10, { money: 30000 }),
  A('weekly', 'hideout', 2, '勤勉', 'DILIGENT', '週替わり依頼を 5 件達成する', 'weekly', 5, { title: ['勤勉', 'DILIGENT'] }),
  // collection
  A('melcol', 'collect', 2, '刃物蒐集家', 'COLLECTOR', '近接武器を 4 種類所持する', 'meleeOwned', 4, { title: ['蒐集家', 'COLLECTOR'] }),
  A('skins', 'collect', 1, '着せ替え', 'FASHIONISTA', 'スキンを 3 種類所持する', 'skins', 3, { money: 30000 }),
  A('meta', 'collect', 3, '灰域の覇者', 'LORD OF THE GREYZONE', 'ほかの実績を 30 個解除する', 'achs', 30, { title: ['灰域の覇者', 'LORD OF THE GREYZONE'], skin: 'a_aurora' }),
];
export const ACH_BY = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
export const TIER = { 1: ['銅', 'BRONZE', '#b0784a'], 2: ['銀', 'SILVER', '#b9c2c9'], 3: ['金', 'GOLD', '#e2b955'] };

// ------------------------------------------------------------ queries
export const achNeed = (a) => (typeof a.need === 'function' ? a.need() : a.need);
export function achValue(profile, a) {
  const g = ensureGoals(profile);
  try { return Math.max(0, V[a.v](profile, g) || 0); } catch (e) { return 0; }
}
export const achUnlocked = (profile, id) => !!ensureGoals(profile).ach[id];
export const achCount = (profile) => ACHIEVEMENTS.filter((a) => achUnlocked(profile, a.id)).length;

/** Titles the player owns: [{ id, jp, en, tier }] */
export function ownedTitles(profile) {
  return ACHIEVEMENTS.filter((a) => a.reward.title && achUnlocked(profile, a.id)).map((a) => ({ id: a.id, jp: a.reward.title[0], en: a.reward.title[1], tier: a.tier })).concat(extraTitles(profile));
}
// other title sources (season rewards, src/seasons.js): fn(profile) → [{ id, jp, en, tier }]
const TITLE_SOURCES = [];
export function addTitleSource(fn) { TITLE_SOURCES.push(fn); }
function extraTitles(profile) { return TITLE_SOURCES.flatMap((fn) => { try { return fn(profile) || []; } catch (e) { return []; } }); }
/** Equipped title or null. */
export function currentTitle(profile) {
  if (!profile) return null;
  const g = ensureGoals(profile), a = ACH_BY[g.title];
  if (!a && g.title) return extraTitles(profile).find((t) => t.id === g.title) || null;
  return a && a.reward.title && g.ach[a.id] ? { id: a.id, jp: a.reward.title[0], en: a.reward.title[1], tier: a.tier } : null;
}
export function equipTitle(profile, id) {
  const g = ensureGoals(profile);
  if (id && !(ACH_BY[id]?.reward.title && g.ach[id]) && !extraTitles(profile).some((t) => t.id === id)) return false;
  g.title = id || null;
  return true;
}
/** Achievements unlocked but not yet viewed in the 実績 list. */
export const achNewCount = (profile) => { const g = ensureGoals(profile); return Object.keys(g.ach).filter((id) => ACH_BY[id] && !g.seen.includes(id)).length; };
export function markAchSeen(profile) { const g = ensureGoals(profile); for (const id of Object.keys(g.ach)) if (!g.seen.includes(id)) g.seen.push(id); }

// ------------------------------------------------------------ unlock
let onUnlock = null;
/** UI registers the popup: fn(list, { retro }) */
export function setAchievementPopup(fn) { onUnlock = fn; }

function grant(profile, a) {
  const g = profile.goals;
  g.ach[a.id] = Date.now();
  const r = a.reward;
  if (r.money) profile.money += r.money;
  if (r.skin && !(profile.skins || []).includes(r.skin)) profile.skins = [...(profile.skins || []), r.skin];
  if (r.title && !g.title) g.title = a.id;   // first title is equipped automatically
}

/** Seed counters that existing saves already tracked elsewhere (one-time). */
function retroSeed(profile, g) {
  const s = st(profile);
  g.s.extracts = Math.max(g.s.extracts, s.survived || 0);
  g.s.boss = Math.max(g.s.boss, s.bossKills || 0);
  const BY = { cmd: 'b_goutetsu', snp: 'b_misago', brt: 'b_onikuma', kng: 'b_kongo', hsm: 'b_hisame', obr: 'b_oboro' };
  for (const [k, n] of Object.entries(s.bossKillsBy || {})) if (BY[k]) g.s.bossBy[BY[k]] = Math.max(g.s.bossBy[BY[k]] || 0, n);
}

/**
 * Evaluate every achievement; grants newly met ones (rewards included).
 * The first call for a profile is the retroactive pass for existing saves.
 * Returns the list of newly unlocked definitions.
 */
export function checkAchievements(profile, { silent = false } = {}) {
  if (!profile) return [];
  const g = ensureGoals(profile);
  const retro = !g.retro;
  if (retro) retroSeed(profile, g);
  const got = [];
  // two passes so the meta achievement can follow the others in the same check
  for (let pass = 0; pass < 2; pass++) {
    for (const a of ACHIEVEMENTS) {
      if (g.ach[a.id]) continue;
      if (achValue(profile, a) >= achNeed(a)) { grant(profile, a); got.push(a); }
    }
  }
  if (retro) g.retro = true;
  if (got.length && !silent) {
    try { onUnlock?.(got, { retro }); } catch (e) { console.error(e); }
    if (!onUnlock) for (const a of got) notify(`実績解除：${a.name}`, 'level');
  }
  return got;
}

// achievements that can complete mid-raid pop up immediately
on('goalprogress', (profile) => { if (profile) checkAchievements(profile); });
