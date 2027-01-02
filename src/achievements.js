// ============================================================
// GREYZONE — 実績 (achievements) and 称号 (titles).
// Achievements are evaluated from persistent statistics (profile.stats,
// profile.progress, profile.base, profile.goals.s …) — never from one-off
// events — so they can also be granted retroactively for old saves.
// State: profile.goals.ach = { id: unlockTime }, profile.goals.title = achievement id
// whose title is equipped. Rewards: titles, money, melee skins (src/skins.js a_*).
// ============================================================
import { earn } from './econ-funds.js';
import { grantHighBonus } from './tickets.js';
import { ensureProgress, playerLevel, on, notify } from './progress.js';
import { TASKS } from './tasks.js';
import { FACILITIES } from './base.js';
import { ITEMS } from './items.js';
import { MAP_ORDER } from './maps/index.js';
import { ensureGoals, goalsInRaid, goalsGame, BOSS_KINDS } from './goals.js';
import { COLL_CATS, COLL_TIERS, isCollectible, collCatOf, itemCompletion, bossCompletion, collectedAtLeast, extractRecords } from './collection.js';
import { DECOR, DECOR_BY_ID } from './hideout-decor.js';   // 模様替え (decor shop)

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
  bKuroshio: (p, g) => g.s.bossBy.b_kuroshio || 0,   // 灰浦港 (src/maps/harbor.js)
  bYamanari: (p, g) => g.s.bossBy.b_yamanari || 0,   // 灰沢ダム (src/boss-yamanari.js)
  bSuzuran: (p, g) => g.s.bossBy.b_suzuran || 0,   // 北方研究施設 (src/boss-suzuran.js)
  bOrihime: (p, g) => g.s.bossBy.b_orihime || 0,   // 宇宙基地 (src/boss-orihime.js)
  bSekimori: (p, g) => g.s.bossBy.b_sekimori || 0,   // 灰沢ダム (src/boss-sekimori.js)
  bHakuen: (p, g) => g.s.bossBy.b_hakuen || 0,   // 天ノ岬射場 (src/boss-hakuen.js)
  bFuka: (p, g) => g.s.bossBy.b_fuka || 0,   // 灰浦港 (src/boss-fuka.js)
  bMogura: (p, g) => g.s.bossBy.b_mogura || 0,   // 霧ヶ崎旧市街 (src/boss-mogura.js)
  bRaicho: (p, g) => g.s.bossBy.b_raicho || 0,   // 北方研究施設 (src/boss-raicho.js)
  bYako: (p, g) => g.s.bossBy.b_yako || 0,   // 灰浦港 (src/boss-yako.js)
  bRashin: (p, g) => g.s.bossBy.b_rashin || 0,   // 宇宙基地 (src/boss-rashin.js)
  bTenbin: (p, g) => g.s.bossBy.b_tenbin || 0,   // 宇宙基地 (src/boss-tenbin.js)
  bShiranui: (p, g) => g.s.bossBy.b_shiranui || 0,   // 霧ヶ崎旧市街 (src/boss-shiranui.js)
  bGento: (p, g) => g.s.bossBy.b_gento || 0,   // 霧ヶ崎旧市街 (src/boss-gento.js)
  bIkari: (p, g) => g.s.bossBy.b_ikari || 0,   // 灰浦港 (src/boss-ikari.js)
  bNadare: (p, g) => g.s.bossBy.b_nadare || 0,   // 北方研究施設 (src/boss-nadare.js)
  bKumabachi: (p, g) => g.s.bossBy.b_kumabachi || 0,   // 灰沢ダム (src/boss-kumabachi.js)
  bKodama: (p, g) => g.s.bossBy.b_kodama || 0,   // 灰沢ダム (src/boss-kodama.js)
  bNowaki: (p, g) => g.s.bossBy.b_nowaki || 0,   // 天ノ岬射場 (src/boss-nowaki.js)
  bTobi: (p, g) => g.s.bossBy.b_tobi || 0,   // 天ノ岬射場 (src/boss-tobi.js)
  bReiji: (p, g) => g.s.bossBy.b_reiji || 0,   // 天ノ岬射場 (src/boss-reiji.js)
  bGesshoku: (p, g) => g.s.bossBy.b_gesshoku || 0,   // 宇宙基地 (src/maps/space.js)
  wops: (p) => p.stats?.wops?.clears | 0,   // 特殊作戦 clears (src/weekly-ops.js)
  bossRaid: (p) => p.bossRaid?.clears || 0,   // ボスレイド (src/boss-raid.js)
  bossRaidFast: (p) => ([p.bossRaid?.best, ...Object.values(p.bossRaid?.bestBy || {})].flatMap((b) => Object.values(b || {})).some((t) => t > 0 && t <= 600) ? 1 : 0),
  picks: (p) => st(p).picks || 0,   // ピッキング成功回数 (src/lockpick.js)
  convoy: (p) => st(p).convoyLoot || 0,   // 輸送車の積荷 (src/map-events.js)
  mapEv: (p) => st(p).mapEvents || 0,     // マップ内イベントの遭遇回数 (src/map-events.js)
  bounty: (p) => st(p).bounties || 0,   // 賞金首 kills (src/bounty.js)
  decor: (p) => (Array.isArray(p.decor?.owned) ? p.decor.owned.filter((id) => DECOR_BY_ID[id]).length : 0),   // 模様替え owned (src/hideout-decor.js)
  survived: (p, g) => Math.max(st(p).survived || 0, g.s.extracts),
  streak: (p, g) => g.s.bestStreak,
  night: (p, g) => g.s.night,
  meds: (p, g) => g.s.meds,
  haul: (p) => Math.max(0, st(p).bestHaul || 0),
  money: (p) => p.money || 0,
  sinkSpent: (p) => p.econ?.sink?.spent || 0,   // 任意の支出 (src/sinks.js)
  hunts: (p) => p.econ?.sink?.hunts || 0,   // 指名討伐 (src/sinks.js)
  sopClears: (p) => Object.values(p.econ?.sop || {}).reduce((a, r) => a + (r.clears || 0), 0),   // 特別作戦の生還回数 (src/special-op.js)
  donations: (p) => p.econ?.donate || 0,   // 復興事業 (src/prestige.js)
  plaques: (p) => (p.econ?.weekly || []).length,   // 週替わりの記念銘板
  diaFound: (p) => (p.econ?.dia?.first?.found || st(p).diamonds > 0 ? 1 : 0),   // ダイヤを初めて見つけた (src/diamond.js)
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
  cosme: (p) => (p.econ?.cosme?.own || []).length,   // 外観の購入 (src/cosme.js)
  achs: (p, g) => Object.keys(g.ach).filter((id) => ACH_BY[id] && id !== 'meta').length,
  // コレクション (src/collection.js) — all derived live, so new items / bosses / maps / categories are picked up
  collItems: (p) => cc(p).items.got,
  red: (p) => cc(p).red,
  bossFilled: (p) => cc(p).boss.filled,
  mapMin: (p, g) => {   // fewest extractions across every map (MAP_ORDER)
    const rec = extractRecords(p).maps;
    return MAP_ORDER.length ? Math.min(...MAP_ORDER.map((id) => Math.max(g.s.maps[id] | 0, rec.find((m) => m.id === id)?.ext | 0))) : 0;
  },
};

// collection numbers are expensive (sort over every item) → cached per profile until the collection changes
let ccKey = '', ccVal = null, ccP = null;
function cc(p) {
  const c = p.coll || {};
  const key = `${Object.keys(c.items || {}).length}|${JSON.stringify(c.boss || {})}|${(p.melee?.owned || []).length}`;
  if (ccP !== p || key !== ccKey) {
    ccP = p; ccKey = key;
    ccVal = { items: itemCompletion(p), boss: bossCompletion(p), red: collectedAtLeast(p, 5) };
  }
  return ccVal;
}

// ------------------------------------------------------------ definitions
// tier 1..5 (bronze / silver / gold / platinum / crimson); reward: { title:[jp,en], money, skin }
// v: key of V above, or fn(profile, goals); need: number or fn(profile) (so it can scale with future content).
// Levels of one series (レベル) are listed in SERIES below; everything else is a single-level track.
const A = (id, cat, tier, name, en, desc, v, need, reward = {}) => ({ id, cat, tier, name, en, desc, v, need, reward });
const BASE = [
  // combat
  A('kill1', 'combat', 1, '初陣', 'FIRST BLOOD', '敵を通算 10 人倒す', 'kills', 10, { money: 15000 }),
  A('kill2', 'combat', 2, '灰域の狩人', 'HUNTER', '敵を通算 100 人倒す', 'kills', 100, { title: ['灰域の狩人', 'HUNTER'] }),
  A('kill3', 'combat', 3, '殲滅者', 'ANNIHILATOR', '敵を通算 500 人倒す', 'kills', 500, { title: ['殲滅者', 'ANNIHILATOR'], money: 50000 }),
  A('head1', 'combat', 1, '照準調整', 'ZEROED IN', 'ヘッドショットで 10 人倒す', 'head', 10, { money: 15000 }),
  A('head2', 'combat', 2, '精密射手', 'MARKSMAN', 'ヘッドショットで 50 人倒す', 'head', 50, { title: ['精密射手', 'MARKSMAN'] }),
  A('head3', 'combat', 3, '眉間の死神', 'REAPER', 'ヘッドショットで 200 人倒す', 'head', 200, { title: ['眉間の死神', 'REAPER'], money: 45000 }),
  A('long', 'combat', 2, '鷹の目', 'HAWKEYE', '60m 以上離れた敵を 10 人倒す', 'long', 10, { title: ['鷹の目', 'HAWKEYE'] }),
  A('throw', 'combat', 2, '擲弾兵', 'GRENADIER', '投擲物（手榴弾・投げナイフ）で 5 人倒す', 'throw', 5, { title: ['擲弾兵', 'GRENADIER'] }),
  A('rampage', 'combat', 3, '一騎当千', 'ONE-MAN ARMY', '1 回の出撃で 8 人倒す', 'raidKills', 8, { title: ['一騎当千', 'ONE-MAN ARMY'], money: 30000 }),
  // melee
  A('mel1', 'melee', 1, '刃の洗礼', 'FIRST CUT', '近接武器で敵を 1 人倒す', 'melee', 1, { money: 10000 }),
  A('mel2', 'melee', 2, '刃の使い手', 'BLADESMAN', '近接武器で敵を 10 人倒す', 'melee', 10, { skin: 'a_ember', title: ['刃の使い手', 'BLADESMAN'] }),
  A('mel3', 'melee', 3, '刃の亡霊', 'BLADE PHANTOM', '近接武器で敵を 50 人倒す', 'melee', 50, { skin: 'a_hex', title: ['刃の亡霊', 'BLADE PHANTOM'] }),
  // boss
  A('boss1', 'boss', 1, '首級', 'HEADHUNTER', 'ボスを 1 体撃破する', 'boss', 1, { title: ['首狩り', 'HEADHUNTER'], money: 20000 }),
  A('boss2', 'boss', 2, '猛獣狩り', 'BIG GAME', 'ボスを通算 5 体撃破する', 'boss', 5, { money: 40000 }),
  A('boss3', 'boss', 3, '四将討伐', 'WARLORD SLAYER', '4 種類のボスを撃破する', 'bossKinds', 4, { title: ['討伐者', 'WARLORD SLAYER'], money: 55000 }),
  A('bossKng', 'boss', 2, '不壊を砕く', 'JUGGERNAUT DOWN', '重装兵「金剛」を撃破する', 'bKongo', 1, { money: 35000 }),
  A('bossHsm', 'boss', 2, '雪原の赤い点', 'LASER SNUFFED', '狙撃手「氷雨」を撃破する', 'bHisame', 1, { money: 35000 }),
  A('bossObr', 'boss', 2, '狩人狩り', 'HUNT THE HUNTER', '狩人「朧」を撃破する', 'bOboro', 1, { title: ['狩人狩り', 'HUNTER HUNTER'], money: 35000 }),
  A('bossKur', 'boss', 2, '黒潮を沈める', 'CAPTAIN OVERBOARD', '密輸船長「黒潮」を撃破する', 'bKuroshio', 1, { title: ['船長殺し', 'CAPTAIN OVERBOARD'], money: 35000 }),
  A('bossYmn', 'boss', 2, '山、鎮まる', 'MISFIRE', '発破師「山鳴」を撃破する', 'bYamanari', 1, { title: ['不発処理班', 'BOMB DISPOSAL'], money: 35000 }),
  A('bossGsk', 'boss', 2, '蝕の終わり', 'END OF THE ECLIPSE', '船外重装兵「月蝕」を撃破する', 'bGesshoku', 1, { title: ['蝕を終わらせた者', 'ECLIPSE BREAKER'], money: 40000 }),
  A('bossSzr', 'boss', 2, '調合終了', 'LAST PRESCRIPTION', '調合師「鈴蘭」を撃破する', 'bSuzuran', 1, { title: ['解毒済み', 'IMMUNE'], money: 35000 }),
  A('bossOri', 'boss', 2, '糸の切れた星', 'LOOSE THREAD', '整備主任「織女」を撃破する', 'bOrihime', 1, { title: ['星の修理工', 'STAR MECHANIC'], money: 35000 }),
  A('bossSkm', 'boss', 2, '渇水', 'THE GATES ARE SHUT', '水門番「堰守」を撃破する', 'bSekimori', 1, { title: ['水番', 'WATER WARDEN'], money: 35000 }),
  A('bossHkn', 'boss', 2, '残り九秒', 'T MINUS NINE', '推進薬技師「白炎」を撃破する', 'bHakuen', 1, { title: ['発射中止', 'LAUNCH SCRUBBED'], money: 35000 }),
  A('bossFka', 'boss', 2, '引き潮', 'EBB TIDE', '潜水夫「鱶」を撃破する', 'bFuka', 1, { title: ['素潜り名人', 'FREE DIVER'], money: 35000 }),
  A('bossMgr', 'boss', 2, '終点', 'END OF THE LINE', '保線班長「土竜」を撃破する', 'bMogura', 1, { title: ['もぐら叩き', 'WHACK-A-MOLE'], money: 35000 }),
  A('bossRai', 'boss', 2, '停電', 'BLACKOUT', '送電技師「雷鳥」を撃破する', 'bRaicho', 1, { title: ['絶縁体', 'INSULATED'], money: 35000 }),
  A('bossYak', 'boss', 2, '消灯', 'LIGHTS OUT', '灯台守「夜光」を撃破する', 'bYako', 1, { title: ['夜目が利く', 'NIGHT SIGHTED'], money: 35000 }),
  A('bossRsn', 'boss', 2, '消磁', 'DEGAUSSED', '磁場技師「羅針」を撃破する', 'bRashin', 1, { title: ['北を知る者', 'TRUE NORTH'], money: 35000 }),
  A('bossTnb', 'boss', 2, '釣り合い', 'OFF BALANCE', '重力技師「天秤」を撃破する', 'bTenbin', 1, { title: ['地に足のついた者', 'GROUNDED'], money: 35000 }),
  A('bossSrn', 'boss', 2, '鎮火', 'FIRE OUT', '火消し頭「不知火」を撃破する', 'bShiranui', 1, { title: ['鎮火報告', 'FIRE OUT'], money: 35000 }),
  A('bossKmb', 'boss', 2, '採蜜', 'HONEY HARVEST', '蜂飼い「熊蜂」を撃破する', 'bKumabachi', 1, { title: ['刺されない人', 'UNSTUNG'], money: 35000 }),
  A('bossKdm', 'boss', 2, '忍び足', 'NOT A SOUND', '漏水監視員「木霊」を撃破する', 'bKodama', 1, { title: ['聞こえない者', 'UNHEARD'], money: 35000 }),
  A('bossGnt', 'boss', 2, '終映', 'THE END', '映写技師「幻灯」を撃破する', 'bGento', 1, { title: ['影に騙されない者', 'SEES THROUGH'], money: 35000 }),
  A('bossIkr', 'boss', 2, '揚錨', 'ANCHOR AWEIGH', '荷役頭「大錨」を撃破する', 'bIkari', 1, { title: ['荷の下をくぐった者', 'UNDER THE LOAD'], money: 35000 }),
  A('bossNdr', 'boss', 2, '雪解け', 'THAW', '除雪隊長「雪崩」を撃破する', 'bNadare', 1, { title: ['埋もれない者', 'UNBURIED'], money: 35000 }),
  A('bossNwk', 'boss', 2, '快晴', 'CLEAR SKIES', '気象班長「野分」を撃破する', 'bNowaki', 1, { title: ['風を読む者', 'WEATHERPROOF'], money: 35000 }),
  A('bossTob', 'boss', 2, '回収完了', 'RECOVERED', '回収班長「鳶」を撃破する', 'bTobi', 1, { title: ['拾われない者', 'UNRECOVERABLE'], money: 35000 }),
  A('bossRej', 'boss', 2, '秒読み再開', 'COUNT RESUMED', '発射管制長「零時」を撃破する', 'bReiji', 1, { title: ['九秒の先', 'PAST ZERO'], money: 35000 }),
  A('boss4', 'boss', 3, '七将討伐', 'SEVEN WARLORDS', '7 種類のボスを撃破する', 'bossKinds', 7, { title: ['七将殺し', 'WARLORD BANE'], money: 70000 }),
  A('boss5', 'boss', 3, '討ち漏らしなし', 'NO WARLORD LEFT', 'すべての種類のボスを撃破する', 'bossKinds', () => Object.keys(BOSS_KINDS).length, { title: ['討ち漏らしなし', 'NO WARLORD LEFT'], money: 90000 }),   // a function: the other bosses sign up in BOSS_KINDS after this file has been read, and a new boss raises the goal
  A('braid1', 'boss', 2, '首領討伐戦', 'BOSS RAIDER', 'ボスレイドを達成する（全ボス撃破）', 'bossRaid', 1, { title: ['討伐隊長', 'RAID LEADER'], money: 40000 }),
  A('braid2', 'boss', 3, '電撃討伐', 'BLITZ', 'ボスレイドを討伐タイム 10:00 以内で達成する', 'bossRaidFast', 1, { title: ['電撃の首狩り', 'BLITZ RAIDER'], money: 55000 }),
  // 特殊作戦 (src/weekly-ops.js)
  A('wops1', 'combat', 1, '縛りの流儀', 'HANDICAP RUN', '特殊作戦で脱出に成功する', 'wops', 1, { money: 15000 }),
  A('wops2', 'combat', 2, '縛り上手', 'RULE BREAKER', '特殊作戦で通算 5 回脱出に成功する', 'wops', 5, { title: ['縛り上手', 'RULE BREAKER'], money: 30000 }),
  A('wops3', 'combat', 4, '特務の鬼', 'SPECIAL OPERATOR', '特殊作戦で通算 20 回脱出に成功する', 'wops', 20, { title: ['特務の鬼', 'SPECIAL OPERATOR'], money: 55000 }),
  // 賞金首 (src/bounty.js) — titles only
  A('bnty1', 'combat', 1, '賞金稼ぎ', 'BOUNTY HUNTER', '傭兵の賞金首を 1 人倒す', 'bounty', 1, { title: ['賞金稼ぎ', 'BOUNTY HUNTER'] }),
  A('bnty2', 'combat', 2, '首狩り屋', 'HEAD COLLECTOR', '傭兵の賞金首を通算 5 人倒す', 'bounty', 5, { title: ['首狩り屋', 'HEAD COLLECTOR'] }),
  A('bnty3', 'combat', 3, '札付き殺し', 'WANTED KILLER', '傭兵の賞金首を通算 20 人倒す', 'bounty', 20, { title: ['札付き殺し', 'WANTED KILLER'] }),
  A('bnty4', 'combat', 4, '首の相場師', 'BOUNTY BARON', '傭兵の賞金首を通算 50 人倒す', 'bounty', 50, { title: ['首の相場師', 'BOUNTY BARON'] }),
  // ピッキング (src/lockpick.js)
  A('pick1', 'explore', 1, '指先の心得', 'FIRST PICK', 'ピッキングで鍵付きの扉を 1 回開ける', 'picks', 1, { money: 10000 }),
  A('pick2', 'explore', 2, '錠前破り', 'LOCKSMITH', 'ピッキングで通算 10 回解錠する', 'picks', 10, { title: ['錠前破り', 'LOCKSMITH'] }),
  A('pick3', 'explore', 3, '音なき侵入者', 'SILENT ENTRY', 'ピッキングで通算 30 回解錠する', 'picks', 30, { title: ['音なき侵入者', 'SILENT ENTRY'], money: 40000 }),
  A('pick4', 'explore', 4, '開かずの扉の天敵', 'LOCK BANE', 'ピッキングで通算 100 回解錠する', 'picks', 100, { title: ['開かずの扉の天敵', 'LOCK BANE'] }),
  // マップ内イベント (src/map-events.js)
  A('cvy1', 'explore', 2, '積荷強奪', 'CONVOY RAID', '立ち往生した輸送車の積荷を奪う', 'convoy', 1, { title: ['輸送車襲撃者', 'CONVOY RAIDER'], money: 25000 }),
  A('cvy2', 'explore', 3, '輸送路の影', 'ROAD PHANTOM', '輸送車の積荷を通算 5 回奪う', 'convoy', 5, { money: 40000 }),
  A('cvy3', 'explore', 4, '輸送車泣かせ', 'CONVOY BANE', '輸送車の積荷を通算 15 回奪う', 'convoy', 15, { title: ['輸送車泣かせ', 'CONVOY BANE'] }),
  A('evt1', 'explore', 1, '異変の気配', 'SOMETHING WRONG', 'マップ内イベント（輸送車・停電・吹雪）に 3 回遭遇する', 'mapEv', 3, { money: 15000 }),
  A('evt2', 'explore', 3, '荒れ模様の常連', 'STORM CHASER', 'マップ内イベントに通算 25 回遭遇する', 'mapEv', 25, { title: ['荒れ模様の常連', 'STORM CHASER'] }),
  // survival
  A('surv1', 'survival', 1, '生還者', 'SURVIVOR', '作戦から 1 回生還する', 'survived', 1, { money: 10000 }),
  A('surv2', 'survival', 2, '帰還の常連', 'REGULAR', '作戦から通算 10 回生還する', 'survived', 10, { title: ['帰還者', 'RETURNER'] }),
  A('surv3', 'survival', 3, '不死身', 'UNKILLABLE', '作戦から通算 50 回生還する', 'survived', 50, { title: ['不死身', 'UNKILLABLE'], money: 45000 }),
  A('streak', 'survival', 2, '連続生還', 'ON A ROLL', '5 回連続で作戦から生還する', 'streak', 5, { skin: 'a_veteran' }),
  A('night1', 'survival', 1, '夜を往く', 'NIGHTWALKER', '夜間の作戦から脱出する', 'night', 1, { money: 15000 }),
  A('night2', 'survival', 2, '夜の住人', 'CREATURE OF NIGHT', '夜間の作戦から 10 回脱出する', 'night', 10, { title: ['夜の住人', 'NIGHT DWELLER'] }),
  A('meds', 'survival', 1, '野戦衛生', 'FIELD MEDIC', '作戦中に医薬品を 25 回使用する', 'meds', 25, { title: ['野戦衛生兵', 'FIELD MEDIC'] }),
  // economy
  A('haul1', 'economy', 1, '黒字', 'IN THE BLACK', '1 回の出撃で ₵100,000 の収益を上げる', 'haul', 100000, { money: 15000 }),
  A('haul2', 'economy', 2, '運び屋', 'SMUGGLER', '1 回の出撃で ₵500,000 の収益を上げる', 'haul', 500000, { title: ['運び屋', 'SMUGGLER'] }),
  A('haul3', 'economy', 3, '一攫千金', 'JACKPOT', '1 回の出撃で ₵2,000,000 の収益を上げる', 'haul', 2000000, { title: ['一攫千金', 'JACKPOT'] }),
  A('dia1', 'economy', 2, '紅涙', 'RED TEAR', 'ダイヤモンド「紅涙」を持ち帰る', 'diamonds', 1, { title: ['紅涙の主', 'RED TEAR'], money: 55000 }),
  A('dia2', 'economy', 3, '宝石王', 'GEM KING', 'ダイヤモンド「紅涙」を通算 5 個持ち帰る', 'diamonds', 5, { title: ['宝石王', 'GEM KING'], money: 100000 }),
  A('rich', 'economy', 2, '資産家', 'TYCOON', '資金 ₵1,000,000 を保有する', 'money', 1000000, { title: ['資産家', 'TYCOON'] }),
  A('sink1', 'economy', 1, '道楽', 'INDULGENCE', '有料の手配と刻印に通算 ₵1,000,000 使う', 'sinkSpent', 1000000, { title: ['道楽者', 'BIG SPENDER'] }),
  A('sink2', 'economy', 2, '大盤振る舞い', 'LAVISH', '有料の手配と刻印に通算 ₵10,000,000 使う', 'sinkSpent', 10000000, { title: ['大盤振る舞い', 'LAVISH'] }),
  A('sink3', 'economy', 3, '灰域の後援者', 'PATRON', '有料の手配と刻印に通算 ₵100,000,000 使う', 'sinkSpent', 100000000, { title: ['後援者', 'PATRON'] }),
  A('hunt1', 'economy', 1, '名指しの依頼', 'CONTRACT HUNTER', '指名討伐を 5 回手配する', 'hunts', 5, { title: ['指名屋', 'HUNTER'] }),
  A('sop1', 'economy', 3, '作戦通', 'OPERATOR', '特別作戦から通算 10 回生還する', 'sopClears', 10, { title: ['作戦通', 'OPERATOR'] }),
  A('donate1', 'economy', 3, '町を建て直す', 'REBUILDER', '復興事業に通算 15 口出資する', 'donations', 15, { title: ['再建者', 'REBUILDER'] }),
  A('plaque1', 'economy', 2, '銘板蒐集', 'PLAQUE COLLECTOR', '週替わりの記念銘板を 3 点手に入れる', 'plaques', 3, { title: ['銘板の主', 'CURATOR'] }),
  // exploration
  A('search1', 'explore', 1, '漁り屋', 'SCAVENGER', 'コンテナ・死体から物資を 100 点発見する', 'search', 100, { money: 15000 }),
  A('search2', 'explore', 2, '物資の嗅覚', 'BLOODHOUND', 'コンテナ・死体から物資を 1,000 点発見する', 'search', 1000, { title: ['探索者', 'PATHFINDER'] }),
  A('maps', 'explore', 2, '全域踏破', 'CARTOGRAPHER', 'すべての作戦区域から 1 回以上脱出する', 'maps', () => MAP_ORDER.length, { title: ['踏破者', 'CARTOGRAPHER'], money: 25000 }),
  // hideout / progression
  A('lv1', 'hideout', 1, '一人前', 'SEASONED', 'レベル 10 に到達する', 'level', 10, { money: 20000 }),
  A('lv2', 'hideout', 2, '歴戦の兵', 'VETERAN', 'レベル 30 に到達する', 'level', 30, { title: ['歴戦の兵', 'VETERAN'] }),
  A('task1', 'hideout', 1, '頼れる請負人', 'RELIABLE', '依頼を 5 件完了する', 'tasks', 5, { money: 20000 }),
  A('task2', 'hideout', 3, '完遂', 'CONTRACTOR', 'すべての依頼を完了する', 'tasks', () => TASKS.length, { title: ['請負人', 'CONTRACTOR'], money: 40000 }),
  A('base', 'hideout', 2, '拠点整備', 'ENGINEER', '拠点施設を合計 8 段階強化する', 'base', () => Math.min(8, FACILITIES.reduce((s, f) => s + f.levels.length, 0)), { title: ['工兵', 'ENGINEER'] }),
  A('daily', 'hideout', 1, '日課', 'ROUTINE', '日替わり依頼を 10 件達成する', 'daily', 10, { money: 15000 }),
  A('weekly', 'hideout', 2, '勤勉', 'DILIGENT', '週替わり依頼を 5 件達成する', 'weekly', 5, { title: ['勤勉', 'DILIGENT'] }),
  A('deco1', 'hideout', 1, '住めば都', 'MOVING IN', '模様替えの品を 1 点買う', 'decor', 1, { money: 15000 }),
  A('deco2', 'hideout', 2, '内装屋', 'DECORATOR', '模様替えの品を 5 点集める', 'decor', 5, { title: ['内装屋', 'DECORATOR'] }),
  A('deco3', 'hideout', 3, '隠れ家の美学', 'TASTEMAKER', '模様替えの品を 12 点集める', 'decor', 12, { title: ['隠れ家の美学', 'TASTEMAKER'], money: 50000 }),
  A('deco4', 'hideout', 4, '灰域の邸宅', 'GREY MANOR', '模様替えの品をすべて集める', 'decor', () => DECOR.length, { title: ['邸宅の主', 'LORD OF THE MANOR'], money: 100000 }),
  // collection
  A('melcol', 'collect', 2, '刃物蒐集家', 'COLLECTOR', '近接武器を 4 種類所持する', 'meleeOwned', 4, { title: ['蒐集家', 'COLLECTOR'] }),
  A('skins', 'collect', 1, '着せ替え', 'FASHIONISTA', 'スキンを 3 種類所持する', 'skins', 3, { money: 15000 }),
  A('cosme1', 'collect', 2, '身だしなみ', 'DRESSED UP', '武器の装い・撃破数カウンター・撃破演出・ネームプレートを合わせて 3 点そろえる', 'cosme', 3, { title: ['伊達者', 'DANDY'] }),
  A('cosme2', 'collect', 3, '灰域の洒落者', 'TRENDSETTER', '武器の装い・撃破数カウンター・撃破演出・ネームプレートを合わせて 12 点そろえる', 'cosme', 12, { title: ['洒落者', 'TRENDSETTER'] }),
  A('meta', 'collect', 3, '灰域の覇者', 'LORD OF THE GREYZONE', 'ほかの実績を 30 件解除する', 'achs', 30, { title: ['灰域の覇者', 'LORD OF THE GREYZONE'], skin: 'a_aurora' }),
];

// ---- higher levels for existing series + collection series (rewards: titles only — the collection is display-only)
const pctNeed = (x) => (p) => Math.max(1, Math.ceil(cc(p).items.total * x));
const EXTRA = [
  A('kill4', 'combat', 4, '殺戮の影', 'SHADOW OF CARNAGE', '敵を通算 1,500 人倒す', 'kills', 1500, { title: ['殺戮の影', 'SHADOW'] }),
  A('kill5', 'combat', 5, '灰域の死神', 'GREYZONE REAPER', '敵を通算 5,000 人倒す', 'kills', 5000, { title: ['灰域の死神', 'GREY REAPER'] }),
  A('head4', 'combat', 4, '百発百中', 'DEAD EYE', 'ヘッドショットで 500 人倒す', 'head', 500, { title: ['百発百中', 'DEAD EYE'] }),
  A('head5', 'combat', 5, '神射手', 'SHARPSHOOTER', 'ヘッドショットで 1,000 人倒す', 'head', 1000, { title: ['神射手', 'SHARPSHOOTER'] }),
  A('mel4', 'melee', 4, '刃の化身', 'BLADE INCARNATE', '近接武器で敵を 150 人倒す', 'melee', 150, { title: ['刃の化身', 'BLADE INCARNATE'] }),
  A('bk25', 'boss', 3, '首領狩り', 'BOSS HUNTER', 'ボスを通算 25 体撃破する', 'boss', 25, { title: ['首領狩り', 'BOSS HUNTER'] }),
  A('bk50', 'boss', 4, '怪物殺し', 'MONSTER SLAYER', 'ボスを通算 50 体撃破する', 'boss', 50, { title: ['怪物殺し', 'MONSTER SLAYER'] }),
  A('bk100', 'boss', 5, '首領の天敵', 'BOSS BANE', 'ボスを通算 100 体撃破する', 'boss', 100, { title: ['首領の天敵', 'BOSS BANE'] }),
  A('surv4', 'survival', 4, '百戦錬磨', 'BATTLE-HARDENED', '作戦から通算 150 回生還する', 'survived', 150, { title: ['百戦錬磨', 'BATTLE-HARDENED'] }),
  A('surv5', 'survival', 5, '生ける伝説', 'LIVING LEGEND', '作戦から通算 300 回生還する', 'survived', 300, { title: ['生ける伝説', 'LIVING LEGEND'] }),
  A('streak2', 'survival', 3, '不敗の足取り', 'UNBROKEN', '10 回連続で作戦から生還する', 'streak', 10, { title: ['不敗', 'UNBROKEN'] }),
  A('streak3', 'survival', 4, '灰域の幽霊', 'GHOST', '20 回連続で作戦から生還する', 'streak', 20, { title: ['灰域の幽霊', 'GHOST'] }),
  A('night3', 'survival', 3, '闇の王', 'LORD OF NIGHT', '夜間の作戦から 50 回脱出する', 'night', 50, { title: ['闇の王', 'LORD OF NIGHT'] }),
  A('haul4', 'economy', 4, '大富豪', 'MAGNATE', '1 回の出撃で ₵5,000,000 の収益を上げる', 'haul', 5000000, { title: ['大富豪', 'MAGNATE'] }),
  A('haul5', 'economy', 5, '王の身代金', "KING'S RANSOM", '1 回の出撃で ₵10,000,000 の収益を上げる', 'haul', 10000000, { title: ['王の身代金', "KING'S RANSOM"] }),
  A('dia0', 'economy', 1, '紅の光', 'CRIMSON GLINT', 'ダイヤモンド「紅涙」を初めて発見する', 'diaFound', 1, { title: ['紅の目撃者', 'CRIMSON WITNESS'] }),
  A('dia3', 'economy', 4, '宝石の主', 'GEMSTONE LORD', 'ダイヤモンド「紅涙」を通算 20 個持ち帰る', 'diamonds', 20, { title: ['宝石の主', 'GEMSTONE LORD'] }),
  A('search3', 'explore', 3, '拾得の達人', 'MASTER SCAVENGER', 'コンテナ・死体から物資を 3,000 点発見する', 'search', 3000, { title: ['拾得の達人', 'MASTER SCAVENGER'] }),
  A('search4', 'explore', 4, '灰域の掃除屋', 'SWEEPER', 'コンテナ・死体から物資を 10,000 点発見する', 'search', 10000, { title: ['灰域の掃除屋', 'SWEEPER'] }),
  A('mapx1', 'explore', 2, '区域の常連', 'LOCAL', 'すべての作戦区域から 3 回ずつ脱出する', 'mapMin', 3, { title: ['区域の常連', 'LOCAL'] }),
  A('mapx2', 'explore', 3, '区域の主', 'WARDEN', 'すべての作戦区域から 10 回ずつ脱出する', 'mapMin', 10, { title: ['区域の主', 'WARDEN'] }),
  A('mapx3', 'explore', 4, '灰域の支配者', 'OVERLORD', 'すべての作戦区域から 25 回ずつ脱出する', 'mapMin', 25, { title: ['灰域の支配者', 'OVERLORD'] }),
  A('lv3', 'hideout', 3, '灰域の古参', 'ELDER', 'レベル 50 に到達する', 'level', 50, { title: ['灰域の古参', 'ELDER'] }),
  // ---- コレクション: item compendium completion (need scales with the number of items)
  A('coll10', 'collect', 1, '図鑑の入口', 'FIRST PAGES', 'アイテム図鑑を 10% 埋める', 'collItems', pctNeed(0.1)),
  A('coll25', 'collect', 2, '記録係', 'ARCHIVIST', 'アイテム図鑑を 25% 埋める', 'collItems', pctNeed(0.25), { title: ['記録係', 'ARCHIVIST'] }),
  A('coll50', 'collect', 3, '図鑑の半ば', 'HALFWAY', 'アイテム図鑑を 50% 埋める', 'collItems', pctNeed(0.5), { title: ['蒐集の徒', 'COLLECTOR'] }),
  A('coll75', 'collect', 4, '博物の士', 'CURATOR', 'アイテム図鑑を 75% 埋める', 'collItems', pctNeed(0.75), { title: ['博物の士', 'CURATOR'] }),
  A('coll100', 'collect', 5, '全てを知る者', 'COMPLETIST', 'アイテム図鑑を 100% 埋める', 'collItems', pctNeed(1), { title: ['全てを知る者', 'COMPLETIST'] }),
  // red (rarity 5) items brought home
  A('red1', 'collect', 2, '赤を見た', 'SEEING RED', '赤（至宝）のアイテムを 1 種類持ち帰る', 'red', 1),
  A('red5', 'collect', 3, '赤の蒐集家', 'RED COLLECTOR', '赤（至宝）のアイテムを 5 種類持ち帰る', 'red', (p) => Math.min(5, Math.max(1, cc(p).items.rar[5].total)), { title: ['赤の蒐集家', 'RED COLLECTOR'] }),
  A('redall', 'collect', 5, '赤の全て', 'ALL THINGS RED', '赤（至宝）のアイテムをすべて持ち帰る', 'red', (p) => Math.max(1, cc(p).items.rar[5].total), { title: ['赤の全て', 'ALL THINGS RED'] }),
  // boss ledger: bosses downed at each difficulty above ノーマル (generated from COLL_TIERS), then all slots filled
  ...COLL_TIERS.slice(1).flatMap((t, i) => {
    const v = (p) => cc(p).boss.tiers[t.key] | 0, all = (p) => Math.max(1, cc(p).boss.total);
    return [
      A(`bt_${t.key}_1`, 'boss', Math.min(5, i + 2), `${t.jp}を暴く`, `${t.en} BREACH`, `ボスを「${t.jp}」難度で 1 種類撃破する`, v, 1),
      A(`bt_${t.key}_2`, 'boss', Math.min(5, i + 3), `${t.jp}の猛者`, `${t.en} VETERAN`, `3 種類のボスを「${t.jp}」難度で撃破する`, v, (p) => Math.min(3, all(p)), { title: [`${t.jp}の猛者`, `${t.en} VETERAN`] }),
      A(`bt_${t.key}_3`, 'boss', Math.min(5, i + 4), `${t.jp}の覇者`, `${t.en} CONQUEROR`, `すべてのボスを「${t.jp}」難度で撃破する`, v, all, { title: [`${t.jp}の覇者`, `${t.en} CONQUEROR`] }),
    ];
  }),
  A('bf25', 'boss', 2, '討伐帳を開く', 'OPEN LEDGER', 'ボス討伐の記録（ボス×難度）の 25% を埋める', 'bossFilled', (p) => Math.max(1, Math.ceil(cc(p).boss.slots * 0.25))),
  A('bf50', 'boss', 3, '討伐帳の半ば', 'HALF THE LEDGER', 'ボス討伐の記録（ボス×難度）の 50% を埋める', 'bossFilled', (p) => Math.max(1, Math.ceil(cc(p).boss.slots * 0.5)), { title: ['討伐帳の半ば', 'HALF LEDGER'] }),
  A('bf100', 'boss', 5, '討伐帳 完成', 'LEDGER COMPLETE', 'ボス討伐の記録（ボス×難度）をすべて埋める', 'bossFilled', (p) => Math.max(1, cc(p).boss.slots), { title: ['討伐帳の主', 'LEDGER LORD'] }),
  // per-category compendium completion — one per COLL_CATS entry that has items (new categories appear automatically)
  ...COLL_CATS.filter((c) => Object.keys(ITEMS).some((id) => isCollectible(id) && collCatOf(ITEMS[id]) === c.key)).map((c) => A(
    `cc_${c.key}`, 'collect', 3, `${c.jp}図鑑 完成`, `${c.en} COMPLETE`, `${c.jp}をすべて図鑑に登録する`,
    (p) => cc(p).items.cats.find((k) => k.key === c.key)?.got || 0,
    (p) => Math.max(1, cc(p).items.cats.find((k) => k.key === c.key)?.total || 1),
    { title: [`${c.jp}図鑑の主`, `${c.en} MASTER`] })),
];
export const ACHIEVEMENTS = [...BASE, ...EXTRA];
export const ACH_BY = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
export const TIER = { 1: ['銅', 'BRONZE', '#b0784a'], 2: ['銀', 'SILVER', '#b9c2c9'], 3: ['金', 'GOLD', '#e2b955'], 4: ['白金', 'PLATINUM', '#8fd9e6'], 5: ['紅', 'CRIMSON', '#e0443c'] };
export const TIER_MAX = 5;

// ------------------------------------------------------------ series (levels)
// A series is one track Lv.1 … Lv.N (ids in level order). Every other achievement is a single-level track.
// Generated achievements (collection series) declare their series by the id prefix in SERIES_AUTO.
const SERIES = [
  ['kills', '撃破数', 'KILLS', ['kill1', 'kill2', 'kill3', 'kill4', 'kill5']],
  ['head', 'ヘッドショット', 'HEADSHOTS', ['head1', 'head2', 'head3', 'head4', 'head5']],
  ['melee', '近接撃破', 'MELEE KILLS', ['mel1', 'mel2', 'mel3', 'mel4']],
  ['pick', 'ピッキング', 'LOCKPICKING', ['pick1', 'pick2', 'pick3', 'pick4']],
  ['wops', '特殊作戦', 'SPECIAL OPS', ['wops1', 'wops2', 'wops3']],
  ['bounty', '賞金首撃破', 'BOUNTIES', ['bnty1', 'bnty2', 'bnty3', 'bnty4']],
  ['convoy', '輸送車襲撃', 'CONVOY RAIDS', ['cvy1', 'cvy2', 'cvy3']],
  ['mapev', 'マップ内イベント遭遇', 'MAP EVENTS', ['evt1', 'evt2']],
  ['sink', '有料の手配', 'SERVICES', ['sink1', 'sink2', 'sink3']],
  ['decor', '模様替え', 'DECOR', ['deco1', 'deco2', 'deco3', 'deco4']],
  ['bosses', 'ボス撃破数', 'BOSS KILLS', ['boss1', 'boss2', 'bk25', 'bk50', 'bk100']],
  ['surv', '生還回数', 'EXTRACTIONS', ['surv1', 'surv2', 'surv3', 'surv4', 'surv5']],
  ['streak', '連続生還', 'STREAK', ['streak', 'streak2', 'streak3']],
  ['night', '夜間脱出', 'NIGHT RAIDS', ['night1', 'night2', 'night3']],
  ['haul', '1 回の収益', 'BEST HAUL', ['haul1', 'haul2', 'haul3', 'haul4', 'haul5']],
  ['dia', 'ダイヤ持ち帰り', 'DIAMONDS', ['dia1', 'dia2', 'dia3']],
  ['search', '物資の発見', 'SEARCHED', ['search1', 'search2', 'search3', 'search4']],
  ['mapx', '全区域の常連', 'EVERY ZONE', ['mapx1', 'mapx2', 'mapx3']],
  ['level', 'プレイヤーレベル', 'PLAYER LEVEL', ['lv1', 'lv2', 'lv3']],
  ['coll', 'アイテム図鑑', 'COMPENDIUM', ['coll10', 'coll25', 'coll50', 'coll75', 'coll100']],
  ['red', '赤の蒐集', 'RED ITEMS', ['red1', 'red5', 'redall']],
  ['bledger', '討伐帳', 'BOSS LEDGER', ['bf25', 'bf50', 'bf100']],
  ...COLL_TIERS.slice(1).map((t) => [`bt_${t.key}`, `${t.jp}の討伐`, `${t.en} KILLS`, [1, 2, 3].map((n) => `bt_${t.key}_${n}`)]),
];
/** tracks: [{ id, name, en, cat, levels: [achievement…] }] in display order (series sit at their first level's position). */
export const ACH_TRACKS = [];
{
  const seen = new Set();
  for (const [id, name, en, ids] of SERIES) {
    const levels = ids.map((i) => ACH_BY[i]).filter(Boolean);
    levels.forEach((a, i) => { a.series = id; a.lv = i + 1; a.lvMax = levels.length; });
    if (levels.length) { ACH_TRACKS.push({ id, name, en, cat: levels[0].cat, levels, first: ACHIEVEMENTS.indexOf(levels[0]) }); levels.forEach((a) => seen.add(a.id)); }
  }
  for (const a of ACHIEVEMENTS) if (!seen.has(a.id)) { a.series = a.id; a.lv = 1; a.lvMax = 1; ACH_TRACKS.push({ id: a.id, name: a.name, en: a.en, cat: a.cat, levels: [a], first: ACHIEVEMENTS.indexOf(a) }); }
  ACH_TRACKS.sort((x, y) => x.first - y.first);
}
/** Highest level reached in a track (0 = none). */
export const trackLevel = (profile, t) => t.levels.filter((a) => achUnlocked(profile, a.id)).length;

// ------------------------------------------------------------ queries
export const achNeed = (a, profile) => (typeof a.need === 'function' ? a.need(profile) : a.need);
export function achValue(profile, a) {
  const g = ensureGoals(profile);
  try { return Math.max(0, (typeof a.v === 'function' ? a.v : V[a.v])(profile, g) || 0); } catch (e) { return 0; }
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
  if (r.money) earn(profile, r.money, 'reward');
  if (r.skin && !(profile.skins || []).includes(r.skin)) profile.skins = [...(profile.skins || []), r.skin];
  if (r.title && !g.title) g.title = a.id;   // first title is equipped automatically
}

/** Seed counters that existing saves already tracked elsewhere (one-time). */
function retroSeed(profile, g) {
  const s = st(profile);
  g.s.extracts = Math.max(g.s.extracts, s.survived || 0);
  g.s.boss = Math.max(g.s.boss, s.bossKills || 0);
  const BY = { cmd: 'b_goutetsu', snp: 'b_misago', brt: 'b_onikuma', kng: 'b_kongo', hsm: 'b_hisame', obr: 'b_oboro', kur: 'b_kuroshio', ymn: 'b_yamanari', gsk: 'b_gesshoku', szr: 'b_suzuran', mgr: 'b_mogura', fka: 'b_fuka', hkn: 'b_hakuen', skm: 'b_sekimori', ori: 'b_orihime', tob: 'b_tobi', rej: 'b_reiji', nwk: 'b_nowaki', kmb: 'b_kumabachi', kdm: 'b_kodama', srn: 'b_shiranui', gnt: 'b_gento', ikr: 'b_ikari', ndr: 'b_nadare', tnb: 'b_tenbin', rsn: 'b_rashin', yak: 'b_yako', rai: 'b_raicho' };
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
      if (achValue(profile, a) >= achNeed(a, profile)) { grant(profile, a); got.push(a); }
    }
  }
  if (!retro) for (const a of got) if (a.tier >= 4) grantHighBonus(profile);   // 上級チケットの実績支給（白金・紅。過去の分は配らない）
  if (retro) g.retro = true;
  if (got.length && !silent) {
    try { onUnlock?.(got, { retro }); } catch (e) { console.error(e); }
    if (!onUnlock) for (const a of got) notify(`実績解除：${a.name}`, 'level');
  }
  return got;
}

// achievements that can complete mid-raid pop up immediately
on('goalprogress', (profile) => { if (profile) checkAchievements(profile); });
