import { TEST_SAVE } from '../econ-save.js';
// ============================================================
// GREYZONE — online ranking (the server side is docs/online/setup.sql).
// Nothing is sent until the player has chosen a name. An entry belongs to a random id + secret kept in this browser; no mail address, no account.
// ============================================================
import { ONLINE } from './config.js';
import { ensureSeason, seasonScore } from '../seasons.js';
import { netWorth } from '../stash-box.js';
import { ranked } from '../ranked.js';
import { brMapOf } from '../boss-rules.js';

const KEY = 'greyzone_online_v1';
export const KINDS = [['asset', '総資産', '₵'], ['rank', 'ランク', 'RP'], ['cash', '現金', '₵'], ['score', 'シーズン', 'pt'], ['best', '最高収益', '₵'], ['kills', '撃破', '人'], ['boss', 'ボス', '体'], ['hunt', '討伐タイム', ''], ['extracts', '脱出', '回']];

const conf = () => (typeof window !== 'undefined' && window.gzOnlineTest) || ONLINE;     // window.gzOnlineTest: a local stand-in server (tests)
export const onlineReady = () => !!(conf().url && conf().key);

export function me() { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o?.id && o.secret && o.name ? o : null; } catch (e) { return null; } }
const keep = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* private window: the entry lasts until the tab closes */ } };
const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const uuid = () => { const h = hex(16); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20)}`; };

/** Trimmed name, or null when it cannot be used (2–12 characters, letters / digits / kana / kanji and - _ ・). */
export function cleanName(s) {
  s = String(s || '').normalize('NFKC').trim().replace(/\s+/g, ' ');
  const n = [...s].length;
  return n >= 2 && n <= 12 && /^[\p{L}\p{N}\p{M}ー・_\- ]+$/u.test(s) ? s : null;
}

const WHY = { name: 'その名前は使えない', season: '端末の日付がずれている', range: '記録の値が範囲を外れている', soon: '送信の間隔が短すぎる', owner: 'この端末の登録と一致しない' };
async function rpc(fn, args) {
  const C = conf(), stop = new AbortController(), t = setTimeout(() => stop.abort(), 9000);
  try {
    const r = await fetch(`${C.url.replace(/\/+$/, '')}/rest/v1/rpc/${fn}`, { method: 'POST', signal: stop.signal, headers: { apikey: C.key, 'Content-Type': 'application/json', ...(C.key.startsWith('ey') ? { Authorization: `Bearer ${C.key}` } : {}) }, body: JSON.stringify(args) });
    const o = await r.json().catch(() => null);
    if (r.status === 404 && (o?.code === 'PGRST202' || !o)) throw Object.assign(new Error('サーバーの準備がまだ終わっていない'), { old: true });
    if (!r.ok) throw new Error(WHY[/^gz:(\w+)/.exec(o?.message || '')?.[1]] || `サーバーが応答しない（${r.status}）`);
    return o;
  } catch (e) { throw e.name === 'AbortError' || e instanceof TypeError ? new Error('ランキングのサーバーにつながらない') : e; } finally { clearTimeout(t); }
}

/** Send the running season of `profile`. Resolves false when the player has not joined. */
export async function submit(profile, who = me()) {
  if (!onlineReady() || !who || !profile) return false;
  const s = ensureSeason(profile), t = s.stats, n = (v) => Math.max(0, Math.round(v || 0));
  const a = { p_id: who.id, p_secret: who.secret, p_name: who.name, p_season: s.n, p_score: n(seasonScore(profile)), p_raids: n(t.raids), p_extracts: n(t.extracts), p_kills: n(t.kills), p_boss: n(t.boss), p_best: n(t.bestHaul), p_net: n(t.net) };
  try { await rpc('gz_submit', { ...a, p_rank: ranked(profile).rp, p_asset: n(netWorth(profile)), p_cash: n(profile.money) }); }
  catch (e) { if (!e.old) throw e; await rpc('gz_submit', a); }   // the server still has the first setup.sql
  await sendHunts(profile, who, s.n);
  return true;
}
/** The boss-raid times of the season that the server does not have yet: profile.bossRaid.sea = { n, t: { 'map/tier': [tenths, pay, sent] } } (written by src/boss-raid.js).
 *  'map' is the key of boss-rules.js ('launch@2'): the server gets the plain name, and only times made under the present line-up. */
async function sendHunts(profile, who, n) {
  const L = profile.bossRaid?.sea; if (L?.n !== n) return;
  for (const [k, v] of Object.entries(L.t || {})) {
    if (v[2] === who.id) continue; const [mk, tier] = k.split('/'), map = brMapOf(mk); if (!map) continue;
    try { await rpc('gz_hunt_put', { p_id: who.id, p_secret: who.secret, p_season: n, p_map: map, p_tier: tier, p_t: v[0], p_pay: v[1] }); v[2] = who.id; } catch (e) { if (e.old) return; console.info('[online]', e.message); }
  }
}
export const hunts = (season, map, tier) => rpc('gz_hunts', { p_season: season, p_map: map, p_tier: tier, p_id: me()?.id || null });
/** Join (or change the name). Kept only when the server took it. */
export async function join(profile, name) {
  const ok = cleanName(name); if (!ok) throw new Error('名前は2〜12文字。記号は - _ ・ だけ使える');
  const old = me(), who = { id: old?.id || uuid(), secret: old?.secret || hex(24), name: ok };
  await submit(profile, who); keep(who); return who;
}
/** Take the own entry off the ranking and forget it. */
export async function leave() { const w = me(); if (w) await rpc('gz_leave', { p_id: w.id, p_secret: w.secret }); try { localStorage.removeItem(KEY); } catch (e) { /* */ } }
/** Rows of a table: [{ rank, name, value, you }], best first; the own row is added when it lies further down. */
export const NEW_KINDS = ['asset', 'rank', 'cash', 'hunt'];   // need the second / third version of setup.sql
export const top = (season, kind) => rpc(NEW_KINDS.includes(kind) ? 'gz_board' : 'gz_top', { p_season: season, p_kind: kind, p_id: me()?.id || null });
/** After a raid: send quietly (a missing connection must never disturb the result screen). */
export function afterRaid(game) { if (TEST_SAVE || !onlineReady() || !me() || game.rangeMode) return;   // テスト用セーブは順位に送らない
  submit(game.profile).catch((e) => console.info('[online]', e.message)); }
