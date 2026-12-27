// ============================================================
// GREYZONE — ランクマッチ. Switched on / off in the sortie dialog (normal sorties and boss raids; no scav run).
// The entry fee is taken when the raid starts (and saved, so closing the page does not bring it back); the result pays points.
// State: profile.season.rk { n, rp, best, games, wins } — with a new season half of the points stay (at most KEEP_MAX).
// ============================================================
import { ensureSeason } from './seasons.js';

const KEY = 'greyzone_ranked', KEEP_MAX = 2000;
export const RANKS = [
  { jp: 'ブロンズ', min: 0, fee: 0, color: '#c08a5a' }, { jp: 'シルバー', min: 300, fee: 15, color: '#b9c2c9' }, { jp: 'ゴールド', min: 800, fee: 25, color: '#e2b955' },
  { jp: 'プラチナ', min: 1500, fee: 35, color: '#7fd0c4' }, { jp: 'ダイヤ', min: 2500, fee: 45, color: '#8fb4f0' }, { jp: '灰王', min: 4000, fee: 60, color: '#f06a52' }];
const TIER = { normal: 1, kimitsu: 1.25, gokuhi: 1.5, zetsumitsu: 1.8 };

export const rankedOn = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
export const setRankedOn = (v) => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* */ } };

/** Rank of a number of points: { jp, fee, color, i, name ('ゴールド II'), next (points of the next step, null at the top), from }. */
export function rankOf(rp) {
  let i = RANKS.length - 1; while (i > 0 && rp < RANKS[i].min) i--;
  const R = RANKS[i], N = RANKS[i + 1]; if (!N) return { ...R, i, name: R.jp, from: R.min, next: null };
  const w = (N.min - R.min) / 3, d = Math.min(2, Math.floor((rp - R.min) / w));
  return { ...R, i, name: `${R.jp} ${['III', 'II', 'I'][d]}`, from: Math.ceil(R.min + w * d), next: Math.ceil(R.min + w * (d + 1)) };
}
export function ranked(profile) {
  const s = ensureSeason(profile), n = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0); let k = s.rk;
  if (!k || typeof k !== 'object') k = s.rk = { n: s.n, rp: 0, best: 0, games: 0, wins: 0 };
  k.rp = n(k.rp); k.best = n(k.best); k.games = n(k.games); k.wins = n(k.wins);
  if (k.n !== s.n) { k.rp = k.best = Math.min(KEEP_MAX, Math.floor(k.rp / 2)); k.n = s.n; k.games = k.wins = 0; }
  return k;
}
/** Points a raid pays, before the entry fee. */
export function rankedRows({ survived, kills = 0, boss = 0, value = 0, tier = 'normal' }) {
  const half = survived ? 1 : 0.5, m = TIER[tier] || 1;
  const rows = [survived && ['脱出', 30], ['撃破', Math.round(Math.min(45, kills * 3) * half)], ['ボス', Math.round(Math.min(45, boss * 15) * half)], survived && ['持ち帰り', Math.min(30, Math.floor(Math.max(0, value) / 200000))]].filter((r) => r && r[1] > 0);
  const sum = rows.reduce((a, r) => a + r[1], 0), bonus = Math.round(sum * (m - 1)); if (bonus) rows.push(['作戦難度', bonus]);
  return { rows, sum: sum + bonus };
}

let run = null;
/** Raid start (after metaRaidStart). `on` = chosen in the dialog and allowed for this raid. */
export function rankedStart(game, on) {
  run = null; if (!on) return false;
  const k = ranked(game.profile), before = k.rp, fee = Math.min(before, rankOf(before).fee);
  k.rp -= fee; k.games++; run = { before, fee, boss: ensureSeason(game.profile).stats.boss };
  game.profile.save(); return true;
}
/** Raid end (after metaRaidEnd). null when it was not a ranked match. */
export function rankedEnd(game, status, value, tier) {
  if (!run) return null;
  const r = run, k = ranked(game.profile), survived = status === 'survived'; run = null;
  const { rows, sum } = rankedRows({ survived, kills: game.player?.kills || 0, boss: Math.max(0, ensureSeason(game.profile).stats.boss - r.boss), value, tier });
  k.rp += sum; if (survived) k.wins++; k.best = Math.max(k.best, k.rp);
  if (r.fee) rows.push(['参加費', -r.fee]);
  const a = rankOf(r.before), b = rankOf(k.rp);
  return { rows, before: r.before, after: k.rp, delta: k.rp - r.before, rank: b, move: Math.sign(b.i - a.i) };
}
