// ============================================================
// GREYZONE — 日替わり / 週替わり依頼 (daily & weekly objectives) and the
// shared goal statistics that achievements (src/achievements.js) read.
//
// State: profile.goals (persisted by Profile.toJSON, normalised here):
//   { v, s:{counters}, ach:{id:ts}, title, daily:{key,list,rerolls}, weekly:{key,list}, retro }
// Objectives are generated deterministically from the local date (daily: calendar
// day, reset at local midnight; weekly: ISO week starting Monday 00:00).
// Raid events arrive from src/tasks.js (raidStart / raidKill / raidEnd) and the
// progress.js 'search' / 'med' events.
// ============================================================
import { grantHigh } from './tickets.js';
import { earn, spend } from './econ-funds.js';
import { ITEMS } from './items.js';
import { newItem, itemValue, addAllOrNone } from './inventory.js';
import { addXP, playerLevel, notify, on, emit } from './progress.js';
import { MAPS, MAP_ORDER } from './maps/index.js';

// ------------------------------------------------------------ clock (fakeable for tests)
let clockOffset = 0;
/** Shift the goals clock (ms) — used by headless tests to fake a date change. */
export function setGoalsClock(offsetMs = 0) { clockOffset = +offsetMs || 0; }
export const goalsNow = () => Date.now() + clockOffset;

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Local date of the Monday starting the week that contains d. */
function mondayOf(d) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
}
export function periodKeys(t = goalsNow()) {
  const d = new Date(t);
  return { daily: dayKey(d), weekly: 'W' + dayKey(mondayOf(d)) };
}
/** ms until the next reset of each period. */
export function resetIn(t = goalsNow()) {
  const d = new Date(t);
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  const mon = mondayOf(d); mon.setDate(mon.getDate() + 7);
  return { daily: midnight - t, weekly: mon.getTime() - t };
}

// ------------------------------------------------------------ seeded rng
function hashStr(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
  let a = hashStr(String(seed));
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
function shuffled(r, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ------------------------------------------------------------ labels
const CLS = { pistol: '拳銃', smg: '短機関銃', rifle: 'ライフル', shotgun: '散弾銃', dmr: '狙撃銃' };
const KIND = { drifter: '流民', mercenary: '傭兵' };
export const BOSS_KINDS = { boss: '隊長「鉄壁」', b_goutetsu: '轟鉄', b_misago: '鶚', b_onikuma: '鬼熊', b_kongo: '金剛', b_hisame: '氷雨', b_oboro: '朧' };   // + src/boss-roster.js
const mapName = (id) => MAPS[id]?.name || id;
const yen = (n) => `₵${Math.round(n).toLocaleString('en-US')}`;
export const LONG_RANGE = 60;   // metres for a "long range" kill

// ------------------------------------------------------------ objective templates
// Each: group (so a set mixes different kinds of play), tag, label(o), gen(r, L) → params, k (difficulty
// for rewards), hit(o, ev) → progress amount for an event.
//   events: { type:'kill', kind, boss, cls, head, melee, throw, dist, map } · { type:'extract', map, night, loot, time }
//           { type:'search' } · { type:'med' } · { type:'dailyClaim' }
const T = {
  // -------- daily
  kill: { group: 'combat', tag: '撃破', label: (o) => `敵を ${o.n} 人倒す`, gen: (r, L) => ({ n: ri(r, 4, 6) + Math.min(3, Math.floor(L / 8)) }), k: (o) => o.n / 5, hit: (o, e) => e.type === 'kill' ? 1 : 0 },
  killKind: { group: 'combat', tag: '撃破', label: (o) => `${KIND[o.kind]}を ${o.n} 人倒す`,
    gen: (r) => (r() < 0.6 ? { kind: 'drifter', n: ri(r, 4, 6) } : { kind: 'mercenary', n: ri(r, 2, 3) }), k: (o) => (o.kind === 'mercenary' ? o.n / 2 : o.n / 5),
    hit: (o, e) => e.type === 'kill' && e.kind === o.kind ? 1 : 0 },
  killCls: { group: 'combat', tag: '撃破', label: (o) => `${CLS[o.cls]}で敵を ${o.n} 人倒す`, gen: (r) => ({ cls: pick(r, Object.keys(CLS)), n: ri(r, 2, 4) }), k: (o) => o.n / 2.6,
    hit: (o, e) => e.type === 'kill' && e.cls === o.cls ? 1 : 0 },
  head: { group: 'combat', tag: '精密', label: (o) => `ヘッドショットで ${o.n} 人倒す`, gen: (r) => ({ n: ri(r, 2, 4) }), k: (o) => o.n / 2.4, hit: (o, e) => e.type === 'kill' && e.head ? 1 : 0 },
  long: { group: 'combat', tag: '遠距離', label: (o) => `${LONG_RANGE}m 以上離れた敵を ${o.n} 人倒す`, gen: (r) => ({ n: ri(r, 1, 2) }), k: (o) => o.n / 1.2,
    hit: (o, e) => e.type === 'kill' && e.dist >= LONG_RANGE ? 1 : 0 },
  melee: { group: 'special', tag: '近接', label: (o) => `近接武器で ${o.n} 人倒す`, gen: (r) => ({ n: ri(r, 1, 2) }), k: (o) => o.n * 0.9, hit: (o, e) => e.type === 'kill' && e.melee ? 1 : 0 },
  throwK: { group: 'special', tag: '投擲', label: (o) => `投擲物（手榴弾・投げナイフ）で ${o.n} 人倒す`, gen: () => ({ n: 1 }), k: () => 1.1, hit: (o, e) => e.type === 'kill' && e.throw ? 1 : 0 },
  extractMap: { group: 'extract', tag: '脱出', label: (o) => `「${mapName(o.map)}」から脱出する`,
    gen: (r, L) => { const ok = MAP_ORDER.filter((id) => (MAPS[id]?.level || 1) <= Math.max(1, L)); return { map: pick(r, ok.length ? ok : [MAP_ORDER[0]]), n: 1 }; },
    k: (o) => 0.8 + ((MAPS[o.map]?.level || 1) > 1 ? 0.3 : 0), hit: (o, e) => e.type === 'extract' && e.map === o.map ? 1 : 0 },
  extractLoot: { group: 'extract', tag: '回収', label: (o) => `発見物 ${yen(o.v)} 以上を持ち帰って脱出する`,
    gen: (r, L) => ({ v: (ri(r, 3, 7) + Math.min(6, Math.floor(L / 5))) * 10000, n: 1 }), k: (o) => 0.7 + o.v / 100000, hit: (o, e) => e.type === 'extract' && e.loot >= o.v ? 1 : 0 },
  night: { group: 'extract', tag: '夜戦', label: () => '夜間の作戦から脱出する', gen: () => ({ n: 1 }), k: () => 1.2, hit: (o, e) => e.type === 'extract' && e.night ? 1 : 0 },
  search: { group: 'scav', tag: '捜索', label: (o) => `コンテナ・死体から物資を ${o.n} 点発見する`, gen: (r) => ({ n: ri(r, 3, 6) * 5 }), k: (o) => o.n / 22, hit: (o, e) => e.type === 'search' ? 1 : 0 },
  meds: { group: 'scav', tag: '治療', label: (o) => `作戦中に医薬品を ${o.n} 回使用する`, gen: (r) => ({ n: ri(r, 2, 4) }), k: (o) => o.n / 3.2, hit: (o, e) => e.type === 'med' ? 1 : 0 },
  // -------- weekly
  wKill: { group: 'combat', tag: '撃破', label: (o) => `敵を ${o.n} 人倒す`, gen: (r, L) => ({ n: ri(r, 5, 7) * 5 + Math.min(10, L) }), k: (o) => o.n / 30, hit: (o, e) => e.type === 'kill' ? 1 : 0 },
  wHead: { group: 'combat', tag: '精密', label: (o) => `ヘッドショットで ${o.n} 人倒す`, gen: (r) => ({ n: ri(r, 10, 14) }), k: (o) => o.n / 11, hit: (o, e) => e.type === 'kill' && e.head ? 1 : 0 },
  wMelee: { group: 'combat', tag: '近接', label: (o) => `近接武器で ${o.n} 人倒す`, gen: (r) => ({ n: ri(r, 4, 6) }), k: (o) => o.n / 4.5, hit: (o, e) => e.type === 'kill' && e.melee ? 1 : 0 },
  wBoss: { group: 'boss', tag: 'ボス', label: () => 'ボスを 1 体撃破する', gen: () => ({ n: 1 }), k: () => 1.4, hit: (o, e) => e.type === 'kill' && e.boss ? 1 : 0 },
  wExtract: { group: 'extract', tag: '脱出', label: (o) => `作戦から ${o.n} 回生還する`, gen: (r) => ({ n: ri(r, 4, 6) }), k: (o) => o.n / 5, hit: (o, e) => e.type === 'extract' ? 1 : 0 },
  wLoot: { group: 'extract', tag: '回収', label: (o) => `発見物を合計 ${yen(o.n)} 分持ち帰る`, gen: (r, L) => ({ n: (ri(r, 6, 10) + Math.min(10, Math.floor(L / 3))) * 50000 }), k: (o) => o.n / 450000,
    hit: (o, e) => e.type === 'extract' ? Math.max(0, Math.round(e.loot || 0)) : 0, money: true },
  wNight: { group: 'extract', tag: '夜戦', label: (o) => `夜間の作戦から ${o.n} 回脱出する`, gen: () => ({ n: 2 }), k: () => 1.1, hit: (o, e) => e.type === 'extract' && e.night ? 1 : 0 },
  wSearch: { group: 'misc', tag: '捜索', label: (o) => `物資を ${o.n} 点発見する`, gen: (r) => ({ n: ri(r, 10, 15) * 10 }), k: (o) => o.n / 120, hit: (o, e) => e.type === 'search' ? 1 : 0 },
  wDaily: { group: 'misc', tag: '日課', label: (o) => `日替わり依頼を ${o.n} 件達成する`, gen: () => ({ n: 6 }), k: () => 1.1, hit: (o, e) => e.type === 'dailyClaim' ? 1 : 0 },
};
const DAILY_T = ['kill', 'killKind', 'killCls', 'head', 'long', 'melee', 'throwK', 'extractMap', 'extractLoot', 'night', 'search', 'meds'];
const WEEKLY_T = ['wKill', 'wHead', 'wMelee', 'wBoss', 'wExtract', 'wLoot', 'wNight', 'wSearch', 'wDaily'];
export const TEMPLATES = T;

const ITEM_POOL_D = [['m_band', 2], ['m_kit', 1], ['m_pain', 1], ['a_9fmj', 60], ['a_556fmj', 60], ['a_12buck', 20], ['t_frag', 1], ['t_knife', 3]];
const ITEM_POOL_W = [['m_surg', 1], ['a_556ap', 60], ['a_762ap', 40], ['t_frag', 3], ['md_4x', 1], ['m_kit', 3]];

function makeObj(tk, r, L, id, weekly) {
  const t = T[tk];
  const o = { id, t: tk, p: 0, claimed: false, ...t.gen(r, L) };
  const k = Math.max(0.6, Math.min(2.2, t.k(o)));
  const lv = 1 + Math.min(1, L * 0.03);
  const round = (v, s) => Math.max(s, Math.round(v / s) * s);
  o.rw = weekly   // 週間 10〜25万、日替わり 1〜4万
    ? { money: Math.max(100000, Math.min(250000, round(110000 * k * lv, 5000))), xp: round(2600 * k * lv, 50), items: [] }
    : { money: Math.max(10000, Math.min(40000, round(18000 * k * lv, 500))), xp: round(420 * k * lv, 10), items: [] };
  const pool = (weekly ? ITEM_POOL_W : ITEM_POOL_D).filter(([iid]) => ITEMS[iid]);
  const roll = r();
  if (pool.length && (weekly || roll < 0.55)) o.rw.items.push(pool[Math.floor(r() * pool.length)]);
  return o;
}

/** Deterministic set for a period key: 3 dailies (different groups) or 3 weeklies. */
export function generate(kind, key, L = 1) {
  const weekly = kind === 'weekly';
  const r = rng(`gz-${kind}-${key}`);
  const pool = shuffled(r, weekly ? WEEKLY_T : DAILY_T);
  const used = new Set(), out = [];
  for (const tk of pool) {
    if (out.length >= 3) break;
    if (used.has(T[tk].group)) continue;
    used.add(T[tk].group);
    out.push(makeObj(tk, r, L, `${weekly ? 'w' : 'd'}${out.length}`, weekly));
  }
  return out;
}

// ------------------------------------------------------------ state
const STAT_KEYS = ['kills', 'head', 'melee', 'throw', 'boss', 'long', 'search', 'meds', 'extracts', 'night', 'streak', 'bestStreak', 'raidKillsMax', 'lootOut', 'daily', 'weekly'];

/** Normalise / create profile.goals (safe for old saves); rolls periods over when the date changed. */
export function ensureGoals(profile) {
  if (!profile) return null;
  let g = profile.goals;
  if (!g || typeof g !== 'object') g = profile.goals = {};
  g.v = 1;
  if (!g.s || typeof g.s !== 'object') g.s = {};
  for (const k of STAT_KEYS) if (!Number.isFinite(g.s[k])) g.s[k] = 0;
  if (!g.s.bossBy || typeof g.s.bossBy !== 'object') g.s.bossBy = {};
  if (!g.s.maps || typeof g.s.maps !== 'object') g.s.maps = {};
  if (!g.ach || typeof g.ach !== 'object') g.ach = {};
  if (typeof g.title !== 'string') g.title = null;
  if (!Array.isArray(g.seen)) g.seen = [];
  rollPeriods(profile, g);
  return g;
}

function validList(list) { return Array.isArray(list) && list.every((o) => o && T[o.t] && Number.isFinite(o.n)); }

function rollPeriods(profile, g) {
  const keys = periodKeys();
  const L = playerLevel(profile);
  for (const kind of ['daily', 'weekly']) {
    const cur = g[kind];
    if (cur && cur.key === keys[kind] && validList(cur.list)) continue;
    if (cur && validList(cur.list)) autoClaimLeftovers(profile, cur.list, kind);
    g[kind] = { key: keys[kind], list: generate(kind, keys[kind], L), rerolls: 0 };
    if (cur) notify(kind === 'daily' ? '日替わり依頼が更新された  DAILY RESET' : '週替わり依頼が更新された  WEEKLY RESET', 'task');
  }
}

/** Completed but unclaimed objectives are paid out when their period ends (items only if they fit). */
function autoClaimLeftovers(profile, list, kind) {
  let money = 0, xp = 0;
  for (const o of list) {
    if (o.claimed || o.p < o.n) continue;
    o.claimed = true;
    money += o.rw.money || 0; xp += o.rw.xp || 0;
    for (const it of rewardItems(o)) profile.stash?.autoAdd?.(it);
    countClaim(profile, kind, false);
  }
  if (money || xp) {
    earn(profile, money, 'reward'); addXP(profile, xp, 'goal');
    notify(`未受取の${kind === 'daily' ? '日替わり' : '週替わり'}報酬を自動受領  +${yen(money)} · +${xp} XP`, 'good');
  }
}

// ------------------------------------------------------------ queries
export const goalLabel = (o) => T[o.t]?.label(o) || '目標';
export const goalTag = (o) => T[o.t]?.tag || '目標';
export const goalIsMoney = (o) => !!T[o.t]?.money;
export const goalDone = (o) => o.p >= o.n;
export function goalLists(profile) { const g = ensureGoals(profile); return { daily: g.daily.list, weekly: g.weekly.list }; }
/** Ready-to-claim count (badge on the 依頼 tab). */
export function goalsReadyCount(profile) {
  const g = ensureGoals(profile);
  return [...g.daily.list, ...g.weekly.list].filter((o) => goalDone(o) && !o.claimed).length;
}
export const rerollCost = (profile) => [0, 3000, 6000, 10000][Math.min(3, ensureGoals(profile).daily.rerolls || 0)];   // 初回は無料

// ------------------------------------------------------------ actions
function rewardItems(o) {
  const out = [];
  for (const [id, n] of o.rw?.items || []) {
    const d = ITEMS[id];
    if (!d) continue;
    if (d.stack) { let left = n; while (left > 0) { const c = Math.min(d.stack, left); out.push(newItem(id, { count: c })); left -= c; } }
    else for (let k = 0; k < n; k++) out.push(newItem(id));
  }
  return out;
}

function countClaim(profile, kind, live = true) {
  const g = profile.goals;
  g.s[kind === 'daily' ? 'daily' : 'weekly']++;
  if (kind === 'daily' && live) bump(profile, { type: 'dailyClaim' }, ['weekly']);
}

/** Claim a finished objective. Returns { ok, reason? }. */
export function claimGoal(profile, kind, id) {
  const g = ensureGoals(profile);
  const o = g[kind]?.list.find((x) => x.id === id);
  if (!o || o.claimed) return { ok: false, reason: '受け取れない' };
  if (!goalDone(o)) return { ok: false, reason: '目標が未達成' };
  if (!addAllOrNone(profile.stash, rewardItems(o))) return { ok: false, reason: '倉庫に空きがない' };
  o.claimed = true;
  earn(profile, o.rw.money || 0, 'reward');
  addXP(profile, o.rw.xp || 0, 'goal');
  countClaim(profile, kind);
  if (kind === 'weekly' && g.weekly.list.every((x) => x.claimed)) grantHigh(profile, g.weekly.key);   // 上級チケット
  emit('goalclaim', kind, o);
  return { ok: true, obj: o };
}

/** Swap one unfinished daily for a different template (costs money, rising per reroll). */
export function rerollDaily(profile, id) {
  const g = ensureGoals(profile);
  const list = g.daily.list, i = list.findIndex((x) => x.id === id);
  if (i < 0 || list[i].claimed || goalDone(list[i])) return { ok: false, reason: '達成済みの依頼は交換できない' };
  const cost = rerollCost(profile);
  if (profile.money < cost) return { ok: false, reason: `資金が足りない（${yen(cost)}）` };
  const r = rng(`gz-daily-${g.daily.key}-r${g.daily.rerolls}`);
  const taken = new Set(list.map((o) => o.t));
  const cand = shuffled(r, DAILY_T.filter((tk) => !taken.has(tk)));
  if (!cand.length) return { ok: false, reason: '交換候補がない' };
  spend(profile, cost, 'reroll');
  g.daily.rerolls++;
  list[i] = makeObj(cand[0], r, playerLevel(profile), `d${i}r${g.daily.rerolls}`, false);
  return { ok: true, cost, obj: list[i] };
}

// ------------------------------------------------------------ progress
let R = null;   // per-raid { kills, changed }
let gameRef = null;
export const goalsGame = () => gameRef;
export function setGoalsGame(game) { gameRef = game; }

/** Apply an event to the current daily / weekly objectives. */
export function bump(profile, ev, kinds = ['daily', 'weekly']) {
  const g = ensureGoals(profile);
  for (const kind of kinds) {
    for (const o of g[kind].list) {
      if (o.claimed || o.p >= o.n) continue;
      const amt = T[o.t].hit(o, ev);
      if (!amt) continue;
      o.p = Math.min(o.n, o.p + amt);
      const name = kind === 'daily' ? '日替わり' : '週替わり';
      if (o.p >= o.n) notify(`${name}依頼 達成：${goalLabel(o)} — 拠点で報酬を受け取れる`, 'task');
      else if (!T[o.t].money && (o.n <= 10 || o.p % 5 === 0)) notify(`${name} ${goalTag(o)} ${o.p}/${o.n}`, 'task');
      if (R) R.changed = true;
    }
  }
  emit('goalprogress', profile, ev);
}

export function goalsRaidStart(game) {
  gameRef = game;
  ensureGoals(game.profile);
  R = { kills: 0, changed: true, t0: Date.now() };
}

export function goalsKill(game, bot, part, info) {
  const profile = game.profile, g = ensureGoals(profile), s = g.s;
  const pl = game.player;
  const dist = pl && bot?.pos ? Math.hypot(pl.pos.x - bot.pos.x, pl.pos.z - bot.pos.z) : 0;
  const boss = !!(bot?.K?.boss || BOSS_KINDS[bot?.kind]);
  const ev = { type: 'kill', kind: bot?.kind, boss, cls: info.cls, head: part === 'head', melee: info.melee, throw: info.throw, dist, map: game.world?.mapId || 'outskirts' };
  s.head += ev.head ? 1 : 0;
  s.melee += ev.melee ? 1 : 0;
  s.throw += ev.throw ? 1 : 0;
  s.long += dist >= LONG_RANGE ? 1 : 0;
  if (boss) { s.boss++; s.bossBy[bot.kind] = (s.bossBy[bot.kind] || 0) + 1; }
  if (R) { R.kills++; s.raidKillsMax = Math.max(s.raidKillsMax, R.kills); }
  bump(profile, ev);
}

on('search', (p) => { if (p && R) { ensureGoals(p).s.search++; bump(p, { type: 'search' }); } });
on('med', (p) => { if (p && R) { ensureGoals(p).s.meds++; bump(p, { type: 'med' }); } });

/** Raid end (called from tasks.raidEnd). Returns a summary for the result screen. */
export function goalsRaidEnd(game, status, kept = [], extra = {}) {
  const profile = game.profile, g = ensureGoals(profile), s = g.s;
  const survived = status === 'survived';
  if (R) R.ending = true;   // profile.stats already include this raid's kills
  const map = game.world?.mapId || 'outskirts';
  const loot = kept.filter((it) => !kept.some((o) => o.grid && o.grid.items.includes(it))).reduce((a, it) => a + (itemValue(it) || 0), 0);
  if (survived) {
    s.extracts++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak);
    s.maps[map] = (s.maps[map] || 0) + 1;
    const night = !!(game.weather?.isNight);
    if (night) s.night++;
    s.lootOut += loot;
    bump(profile, { type: 'extract', map, night, loot, time: game.raidT || 0, via: extra.extractName });
  } else s.streak = 0;
  const lists = [...g.daily.list.map((o) => ({ ...o, kind: 'daily' })), ...g.weekly.list.map((o) => ({ ...o, kind: 'weekly' }))];
  const out = { loot, goals: lists, kills: R?.kills || 0, since: R?.t0 || Date.now() };
  R = null;
  return out;
}

export const goalsInRaid = () => !!R && !R.ending;
export const goalsChanged = () => { if (R?.changed) { R.changed = false; return true; } return false; };
