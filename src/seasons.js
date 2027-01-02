// ============================================================
// GREYZONE — シーズン (seasons) and the offline leaderboard.
// Seasons are fixed 28-day windows of real (local) time counted from
// SEASON_EPOCH; the season number is derived from the date. During a
// season the raid results feed a season score. The leaderboard pits the
// player against 50 simulated rival operators whose scores grow
// deterministically over the season (seeded by the season number).
// When a season ends the player chooses — never automatically —
//   WIPE:     fresh start (stash / money / level / hideout / traders / mastery),
//             cosmetics kept (skins, knife finishes, achievements, titles),
//             wipe rewards (title, exclusive skin, a permanent veteran star);
//   CONTINUE: keep everything, rank rewards only.
// A full backup of the profile JSON is written to localStorage before a wipe.
// State: profile.season (plain JSON, normalised by ensureSeason).
// ============================================================
import { earn } from './econ-funds.js';
import { Profile } from './inventory.js';
import { ensureGoals, BOSS_KINDS } from './goals.js';
import { addTitleSource } from './achievements.js';
import { ensureMastery, masteryKill, masteryHit, setMasteryBonus, checkMasterySkins, bindMasteryGame } from './mastery.js';

export const SEASON_DAYS = 28;
const DAY = 86400000;
const SEASON_MS = SEASON_DAYS * DAY;
/** Season 1 starts on Monday 2026-01-05 00:00 local time. */
const EPOCH = () => new Date(2026, 0, 5).getTime();
export const RIVAL_COUNT = 50;
export const MAX_STARS = 5;
const BACKUP_INDEX = 'greyzone_backups';
const BACKUP_KEEP = 3;

// ------------------------------------------------------------ clock (fakeable for tests)
let clockOffset = 0;
export function setSeasonClock(offsetMs = 0) { clockOffset = +offsetMs || 0; }
export const seasonNow = () => Date.now() + clockOffset;

/** Season number for a time (1-based; derived from the date only). */
export const seasonIndex = (t = seasonNow()) => Math.floor((t - EPOCH()) / SEASON_MS) + 1;
// local-date arithmetic so DST shifts don't move the boundary off midnight
const dayStart = (n) => { const d = new Date(EPOCH()); d.setDate(d.getDate() + (n - 1) * SEASON_DAYS); return d.getTime(); };
export const seasonStart = (n) => dayStart(n);
export const seasonEnd = (n) => dayStart(n + 1);

/** The number on the screen. Season 13 of the calendar above is the first one the game was played in, so it is shown as season 1; saves and the server keep the calendar number. */
export const seasonNo = (n) => Math.max(1, n - 12);

const NAMES = [
  ['灰燼', 'ASHFALL'], ['鉄雨', 'IRON RAIN'], ['静寂', 'SILENCE'], ['凍原', 'FROSTLINE'], ['赤錆', 'RUSTBLOOM'], ['残光', 'AFTERGLOW'],
  ['深霧', 'DEEP FOG'], ['黒潮', 'BLACK TIDE'], ['断層', 'FAULTLINE'], ['落雷', 'THUNDERFALL'], ['廃都', 'HOLLOW CITY'], ['渇水', 'DROUGHT'],
  ['夜明け前', 'PRE-DAWN'], ['砂塵', 'DUSTWALL'],
];
const WIPE_SKINS = ['s_ashfall', 's_tideline', 's_verdigris', 's_nightglass'];
export function seasonInfo(n = seasonIndex()) {
  const [jp, en] = NAMES[(((n - 1) % NAMES.length) + NAMES.length) % NAMES.length];
  return { n, jp, en, start: seasonStart(n), end: seasonEnd(n), wipeSkin: WIPE_SKINS[((n % WIPE_SKINS.length) + WIPE_SKINS.length) % WIPE_SKINS.length] };
}
/** Elapsed fraction of season n at time t (0..1). */
export const seasonFrac = (n, t = seasonNow()) => Math.max(0, Math.min(1, (t - seasonStart(n)) / (seasonEnd(n) - seasonStart(n))));

// ------------------------------------------------------------ state
const STAT0 = () => ({ raids: 0, extracts: 0, deaths: 0, kills: 0, boss: 0, heads: 0, net: 0, bestHaul: 0, masteryUps: 0 });
export function ensureSeason(profile) {
  if (!profile) return null;
  let s = profile.season;
  if (!s || typeof s !== 'object') s = profile.season = {};
  if (!Number.isFinite(s.n)) { s.n = seasonIndex(); s.start = seasonStart(s.n); }
  if (!s.stats || typeof s.stats !== 'object') s.stats = STAT0();
  const z = STAT0();
  for (const k of Object.keys(z)) if (!Number.isFinite(s.stats[k])) s.stats[k] = z[k];
  if (!Array.isArray(s.history)) s.history = [];
  if (!Array.isArray(s.titles)) s.titles = [];
  if (!Number.isFinite(s.stars)) s.stars = 0;
  if (!Number.isFinite(s.wipes)) s.wipes = 0;
  if (s.pending && typeof s.pending !== 'object') s.pending = null;
  if (!Number.isFinite(s.lastRank)) s.lastRank = 0;
  return s;
}

/**
 * Advance profile.season to the current season. A season that had raids becomes
 * `pending` (the player decides WIPE / CONTINUE later — nothing is reset here).
 * Returns true if the state changed.
 */
export function rollSeason(profile) {
  const s = ensureSeason(profile), cur = seasonIndex();
  if (s.n === cur) return false;
  if (s.n < cur && s.stats.raids > 0) {
    if (s.pending) resolveContinue(profile, { auto: true });   // an older undecided season: keep everything, pay rank rewards
    s.pending = finalSummary(profile, s.n, s.stats);
  }
  s.n = cur; s.start = seasonStart(cur); s.stats = STAT0(); s.lastRank = 0;
  return true;
}

// ------------------------------------------------------------ score
/** Achievements unlocked within season n. */
function seasonAchs(profile, n) {
  const g = ensureGoals(profile), a = seasonStart(n), b = seasonEnd(n);
  return Object.values(g.ach || {}).filter((t) => t >= a && t < b).length;
}
export function scoreBreakdown(profile, n = null, stats = null) {
  const s = ensureSeason(profile);
  n = n ?? s.n; stats = stats ?? s.stats;
  const rate = stats.raids ? stats.extracts / stats.raids : 0;
  const achs = seasonAchs(profile, n);
  const rows = [
    ['net', '純利益', 'NET PROFIT', `₵${fmtN(Math.max(0, stats.net))}`, Math.floor(Math.max(0, stats.net) / 2000)],
    ['extracts', '脱出', 'EXTRACTIONS', `${stats.extracts} 回`, stats.extracts * 120],
    ['kills', '撃破', 'KILLS', `${stats.kills} 人`, stats.kills * 25],
    ['boss', 'ボス撃破', 'BOSS KILLS', `${stats.boss} 体`, stats.boss * 400],
    ['heads', 'ヘッドショット撃破', 'HEADSHOT KILLS', `${stats.heads} 人`, stats.heads * 10],
    ['haul', '最高収益（1出撃）', 'BEST HAUL', `₵${fmtN(stats.bestHaul)}`, Math.min(1500, Math.floor(Math.max(0, stats.bestHaul) / 1000))],
    ['rate', '生還率', 'SURVIVAL RATE', `${(rate * 100).toFixed(0)}% <small>(${stats.extracts}/${stats.raids})</small>`, Math.round(rate * 1500 * Math.min(1, stats.raids / 10))],
    ['achs', '実績解除', 'ACHIEVEMENTS', `${achs} 件`, achs * 150],
    ['mastery', '熟練度上昇', 'MASTERY', `${stats.masteryUps} Lv`, stats.masteryUps * 40],
  ].map(([k, jp, en, v, pts]) => ({ k, jp, en, v, pts }));
  return { rows, total: rows.reduce((a, r) => a + r.pts, 0) };
}
export const seasonScore = (profile) => scoreBreakdown(profile).total;
const fmtN = (n) => Math.round(n || 0).toLocaleString('en-US');

// ------------------------------------------------------------ rivals (deterministic)
function hashStr(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
  let a = hashStr(String(seed));
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const CALL_EN = ['KESTREL', 'MOTH', 'ANVIL', 'SABLE', 'CINDER', 'VESPER', 'OSPREY', 'LANTERN', 'BRAMBLE', 'TALON', 'GRANITE', 'HALCYON', 'MARROW', 'QUILL',
  'RAZORBILL', 'SLATE', 'THISTLE', 'WARDEN', 'ZEPHYR', 'NETTLE', 'FLINT', 'HERON', 'JACKDAW', 'LYNX', 'MAGPIE', 'NOMAD', 'PIKE', 'RAMPART', 'SPARROW', 'TINDER',
  'UMBER', 'WILLOW', 'BASALT', 'CORVID', 'DRIFT', 'EMBER', 'FATHOM', 'GRIST', 'HOLLOW', 'IBEX', 'JUNIPER', 'KNOLL', 'LOCUST', 'MIRE', 'OAKEN', 'PALLID',
  'RUNNEL', 'SHRIKE', 'TUNDRA', 'VANTAGE', 'WRAITH', 'YARROW'];
const CALL_A = ['灰', '鉄', '黒', '白', '赤', '蒼', '影', '霧', '雷', '砂', '氷', '錆', '夜', '朽', '鋼', '煤'];
const CALL_B = ['牙', '刃', '爪', '眼', '翼', '狼', '鬼', '砲', '針', '鴉', '隼', '蛇', '狐', '熊', '鷲', '燕'];
const STYLE = [['速攻', 'RUSHER'], ['堅実', 'STEADY'], ['追い込み', 'LATE PUSH'], ['気まぐれ', 'CASUAL']];

const RIVALS = {};
/** 50 rival operators for season n: { id, call, jp, F (final score), p (pace), d (late start), w (daily activity weights) } */
export function rivalsFor(n) {
  if (RIVALS[n]) return RIVALS[n];
  const r = rng(`gz-season-${n}`);
  const names = CALL_EN.slice();
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const out = [];
  for (let i = 0; i < RIVAL_COUNT; i++) {
    const F = Math.round(900 * Math.pow(35, Math.pow(r(), 1.1)));           // final score 900 .. ~31,500 (median ≈ 4,700)
    const style = r();
    const p = style < 0.25 ? 0.45 + r() * 0.3 : style < 0.6 ? 0.85 + r() * 0.3 : style < 0.85 ? 1.4 + r() * 0.6 : 0.8 + r() * 0.6;   // <1 fast starter, >1 slow
    const d = r() < 0.2 ? r() * 0.3 : 0;                                       // some join the season late
    const w = Array.from({ length: SEASON_DAYS }, () => (r() < 0.25 ? 0 : 0.3 + r()));   // daily activity (bursts)
    const sum = w.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    const cum = w.map((x) => (acc += x / sum));
    out.push({ id: i, call: `${names[i % names.length]}-${String(10 + Math.floor(r() * 90))}`, jp: CALL_A[Math.floor(r() * CALL_A.length)] + CALL_B[Math.floor(r() * CALL_B.length)],
      F, p, d, cum, style: STYLE[style < 0.25 ? 0 : style < 0.6 ? 1 : style < 0.85 ? 2 : 3] });
  }
  return (RIVALS[n] = out);
}
/** Rival score at elapsed fraction f (monotonic in f). */
export function rivalScore(rv, f) {
  const x = rv.d >= 1 ? 0 : Math.max(0, Math.min(1, (f - rv.d) / (1 - rv.d)));
  if (x <= 0) return 0;
  const day = Math.min(SEASON_DAYS - 1, Math.floor(x * SEASON_DAYS));
  const prev = day ? rv.cum[day - 1] : 0;
  const steps = prev + (rv.cum[day] - prev) * (x * SEASON_DAYS - day);   // cumulative daily activity
  return Math.round(rv.F * (0.8 * Math.pow(x, rv.p) + 0.2 * steps));
}

/** Leaderboard rows (51 incl. the player) sorted by score; player row has you:true. */
export function leaderboard(profile, { n = null, f = null, score = null } = {}) {
  const s = ensureSeason(profile);
  n = n ?? s.n;
  f = f ?? seasonFrac(n);
  score = score ?? seasonScore(profile);
  const rows = rivalsFor(n).map((rv) => ({ call: rv.call, jp: rv.jp, style: rv.style, score: rivalScore(rv, f), you: false }));
  rows.push({ call: 'GZ-07', jp: 'あなた', style: null, score, you: true });
  rows.sort((a, b) => b.score - a.score || (a.you ? -1 : b.you ? 1 : 0));   // ties go to the player
  rows.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}
export const playerRank = (profile, opts) => leaderboard(profile, opts).find((r) => r.you).rank;

// ------------------------------------------------------------ rewards
/** Rank reward tiers (out of 51). */
export const RANK_TIERS = [
  { max: 1, jp: '覇者', en: 'CHAMPION', tier: 3, money: 1000000 },
  { max: 5, jp: '精鋭', en: 'ELITE', tier: 3, money: 500000 },
  { max: 10, jp: '上位', en: 'VANGUARD', tier: 2, money: 300000 },
  { max: 25, jp: '奮闘', en: 'CONTENDER', tier: 1, money: 150000 },
  { max: Infinity, jp: '参加', en: 'PARTICIPANT', tier: 0, money: 50000 },
];
export const rankTier = (rank) => RANK_TIERS.find((t) => rank <= t.max);
export function rankRewardOf(n, rank) {
  const t = rankTier(rank);
  return { money: t.money, title: t.tier ? { id: `s${n}_rank`, jp: `第${seasonNo(n)}シーズン ${t.jp}`, en: `S${seasonNo(n)} ${t.en}`, tier: t.tier } : null, tierName: t.jp };
}
export function wipeRewardOf(n, stars) {
  const si = seasonInfo(n);
  return { title: { id: `s${n}_wipe`, jp: `第${seasonNo(n)}シーズン 開拓者`, en: `S${seasonNo(n)} PATHFINDER`, tier: 2 }, skin: si.wipeSkin, star: Math.min(MAX_STARS, stars + 1) };
}
/** Permanent veteran bonus per star (wipes): mastery XP +5%, starting funds +₵25,000. */
export const starBonus = (stars) => ({ masteryXP: 0.05 * stars, money: 25000 * stars });
setMasteryBonus((p) => 1 + starBonus(p?.season?.stars || 0).masteryXP);

// season titles join the achievement titles (src/achievements.js)
addTitleSource((p) => (p?.season?.titles || []).filter((t) => t && t.id && t.jp));

function finalSummary(profile, n, stats) {
  const b = scoreBreakdown(profile, n, stats);
  const rank = leaderboard(profile, { n, f: 1, score: b.total }).find((r) => r.you).rank;
  const si = seasonInfo(n);
  return { n, jp: si.jp, en: si.en, score: b.total, rank, of: RIVAL_COUNT + 1, stats: { ...stats }, rows: b.rows.map((r) => ({ jp: r.jp, v: r.v, pts: r.pts })), at: seasonNow() };
}

function addTitle(s, t) { if (t && !s.titles.some((x) => x.id === t.id)) s.titles.push(t); }

/** CONTINUE: keep everything, pay rank rewards. */
export function resolveContinue(profile, { auto = false } = {}) {
  const s = ensureSeason(profile), P = s.pending;
  if (!P) return null;
  const rw = rankRewardOf(P.n, P.rank);
  earn(profile, rw.money, 'reward');
  addTitle(s, rw.title);
  s.history.unshift({ n: P.n, jp: P.jp, en: P.en, score: P.score, rank: P.rank, of: P.of, choice: auto ? 'auto' : 'continue', money: rw.money, title: rw.title?.jp || null, at: seasonNow() });
  s.pending = null;
  return rw;
}

/**
 * Pure: build the wiped profile from `old` (old is not modified).
 * Resets stash / money / level & skills / hideout / traders / mastery / stats;
 * keeps skins, knife finishes, achievements & titles, MASTER CUSTOM record, kit preferences, season history.
 */
export function wipeProfile(old) {
  const src = JSON.parse(JSON.stringify(old.toJSON ? old.toJSON() : old));
  const os = src.season || {};
  const P = os.pending;
  const fresh = Profile.starter();
  // cosmetics
  fresh.skins = Array.isArray(src.skins) ? [...src.skins] : [];
  fresh.melee.skins = src.melee?.skins && typeof src.melee.skins === 'object' ? { ...src.melee.skins } : {};
  fresh.goals = src.goals && typeof src.goals === 'object' ? src.goals : null;   // achievements, titles, objective counters
  fresh.master = src.master && typeof src.master === 'object' ? src.master : null;   // MASTER CUSTOM の完成履歴と報酬は永続 (src/master-record.js)
  fresh.kit = src.kit && typeof src.kit === 'object' ? src.kit : null;
  // season state carries over (history, titles, stars, the running season)
  fresh.season = os;
  const s = ensureSeason(fresh);
  if (P) {
    const rr = rankRewardOf(P.n, P.rank), wr = wipeRewardOf(P.n, s.stars);
    addTitle(s, rr.title); addTitle(s, wr.title);
    if (!fresh.skins.includes(wr.skin)) fresh.skins.push(wr.skin);
    s.stars = wr.star; s.wipes++;
    earn(fresh, rr.money, 'reward');
    s.history.unshift({ n: P.n, jp: P.jp, en: P.en, score: P.score, rank: P.rank, of: P.of, choice: 'wipe', money: rr.money, title: wr.title.jp, skin: wr.skin, star: s.stars, at: seasonNow() });
    s.pending = null;
  }
  earn(fresh, starBonus(s.stars).money, 'reward');
  return fresh;
}

// ------------------------------------------------------------ backups
export function listBackups() {
  try { const a = JSON.parse(localStorage.getItem(BACKUP_INDEX) || '[]'); return Array.isArray(a) ? a.filter((b) => b && b.key) : []; } catch (e) { return []; }
}
/** Write a full profile backup to localStorage. Returns { key, json } or throws. */
export function backupProfile(profile, label = 'wipe') {
  const json = JSON.stringify(profile.toJSON());
  const key = `greyzone_backup_${label}_${seasonNow()}`;
  let list = listBackups();
  const write = () => { localStorage.setItem(key, json); if (localStorage.getItem(key) !== json) throw new Error('backup verify failed'); };
  try { write(); } catch (e) {
    for (const b of list) localStorage.removeItem(b.key);   // quota: drop older backups and retry once
    list = [];
    write();
  }
  list.unshift({ key, at: seasonNow(), label, n: profile.season?.n || 0, bytes: json.length });
  for (const b of list.slice(BACKUP_KEEP)) localStorage.removeItem(b.key);
  localStorage.setItem(BACKUP_INDEX, JSON.stringify(list.slice(0, BACKUP_KEEP)));
  return { key, json };
}
export const readBackup = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };

/** Offer a backup JSON as a file download. */
export function downloadJSON(json, name) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.style.display = 'none';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** WIPE for real: backup (must succeed) → swap game.profile → save. Returns the backup key. */
export function applyWipe(game, { backupKey = null } = {}) {
  const old = game.profile;
  const bk = backupKey && readBackup(backupKey) ? { key: backupKey } : backupProfile(old, `S${old.season?.pending?.n || ensureSeason(old).n}`);
  const fresh = wipeProfile(old);
  game.profile = fresh;
  fresh.save();
  return bk.key;
}
/** Restore a backup into the game (current profile is backed up first). */
export function restoreBackup(game, key) {
  const json = readBackup(key);
  if (!json) return false;
  const p = Profile.fromJSON(JSON.parse(json));
  backupProfile(game.profile, 'prerestore');
  game.profile = p;
  p.save();
  return true;
}

// ------------------------------------------------------------ raid hooks (tiny calls from main.js)
let R = null;
export function metaRaidStart(game) {
  const p = game.profile;
  bindMasteryGame(game);
  rollSeason(p);
  ensureMastery(p);
  R = { heads: 0, boss0: p.stats?.bossKills || 0, bossLegacy: 0, ups0: p.mastery.ups };
}
export function metaKill(game, bot, attacker, part) {
  if (attacker !== game.player || game.rangeMode) return;
  const boss = !!(bot?.K?.boss || BOSS_KINDS[bot?.kind]);
  if (R) { if (part === 'head') R.heads++; if (BOSS_KINDS[bot?.kind] && !bot?.K?.boss) R.bossLegacy++; }
  masteryKill(game, bot, part, boss);
}
export function metaHit(game, ent, part, res) { masteryHit(game, ent, part, res); }

/** Raid finished (after endRaid updated profile.stats). Returns a summary for the result screen. */
export function metaRaidEnd(game, status, profit) {
  const p = game.profile;
  if (game.rangeMode) return null;
  rollSeason(p);
  const s = ensureSeason(p), st = s.stats;
  const before = seasonScore(p), rank0 = playerRank(p);
  const r = R || { heads: 0, boss0: p.stats?.bossKills || 0, bossLegacy: 0, ups0: ensureMastery(p).ups };
  st.raids++;
  if (status === 'survived') st.extracts++; else st.deaths++;
  st.kills += game.player?.kills || 0;
  st.heads += r.heads;
  st.boss += Math.max(0, (p.stats?.bossKills || 0) - r.boss0) + r.bossLegacy;
  st.net += profit || 0;
  st.bestHaul = Math.max(st.bestHaul, profit || 0);
  st.masteryUps += Math.max(0, ensureMastery(p).ups - r.ups0);
  checkMasterySkins(p);
  R = null;
  const after = seasonScore(p), rank = playerRank(p);
  return { n: s.n, before, after, gain: after - before, rank0, rank };
}

// headless tests (?test): expose the live module instance (HMR may load fresh copies under ?t= URLs)
if (typeof window !== 'undefined' && /[?&]test\b/.test(window.location?.search || '')) {
  import('./mastery.js').then((M) => { window.gzSeasons = { setSeasonClock, seasonIndex, seasonEnd, seasonNow, seasonScore, playerRank, ensureSeason, rollSeason, metaRaidStart, metaRaidEnd, wipeProfile, applyWipe, listBackups, restoreBackup, leaderboard, M }; });
}
