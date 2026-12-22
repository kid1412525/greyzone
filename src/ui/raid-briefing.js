// ============================================================
// GREYZONE — 出撃前ブリーフィング (map-select.js の作戦区域パネル下)。
// game.raidPlan = { cond:{key,time,weather}, bosses:{[mapId]: {ids:[…], intel:{id:{show,conf}}}} } を
// マップ選択時に先にロールし、Game.startRaid (main.js) / BossDirector.onRaidStart (bosses.js) が同じ値を使う。
// 表示はすべて MAPS / MAP_ORDER / BOSSES から導出（新マップも自動で出る）。
// ============================================================
import { MAPS } from '../maps/index.js';
import { BOSSES, rollBossIds } from '../bosses.js';
import { KINDS } from '../bots.js';
import { ITEMS } from '../items.js';
import { ammoLv, armorLv } from '../combat.js';
import { RAID_TIERS } from '../high-rate.js';
import { rarityOf } from '../rarity.js';
import { stashGrids } from '../stash-box.js';
import { BOUNTY_CHANCE } from '../bounty.js';
import { TIMES, WEATHERS, conditionIcon, resolveOpts } from '../weather.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const WRONG_INTEL = 0.12;   // 目撃情報が外れる確率

const TIME_FX = { day: '視界良好', dusk: '薄暗い・視界やや狭い', night: '視界が狭い・NVG推奨' };
const WX_FX = { clear: '見通し良好・遠距離向き', overcast: '標準的な視界', rain: '足音が消える・視界やや悪い', fog: '視界が大きく狭い' };

// ------------------------------------------------------------ pre-roll (truthful plan)
const condKey = (o) => `${o?.time}|${o?.weather}`;
export function ensurePlan(game, mapId) {
  if (!game) return null;
  const plan = game.raidPlan || (game.raidPlan = { cond: null, bosses: {} });
  if (game.raidOpts && plan.cond?.key !== condKey(game.raidOpts)) {
    plan.cond = { key: condKey(game.raidOpts), ...resolveOpts(game.raidOpts) };
  }
  if (mapId && MAPS[mapId] && !plan.bosses[mapId]) {
    const ids = rollBossIds(mapId), intel = {};
    for (const d of Object.values(BOSSES)) {
      if ((d.map || 'outskirts') !== mapId) continue;
      const spawns = ids.includes(d.id), wrong = Math.random() < WRONG_INTEL, shows = wrong ? !spawns : spawns;
      intel[d.id] = { show: shows, conf: Math.random() < (wrong ? 0.3 : 0.75) ? 'high' : 'mid' };
    }
    plan.bosses[mapId] = { ids, intel };
  }
  return plan;
}
/** Weather opts for startRaid: the pre-rolled conditions when the picker value is unchanged. */
export function plannedWeatherOpts(game) {
  const c = game.raidPlan?.cond;
  return c && game.raidOpts && c.key === condKey(game.raidOpts) ? { time: c.time, weather: c.weather } : game.raidOpts;
}

// ------------------------------------------------------------ enemy threat → ammo level
function threatMix(threat) {
  const g = 0.15, d = Math.min(0.75, Math.max(0.15, 1.1 - 0.2 * threat));
  return [['drifter', d], ['guard', g], ['mercenary', Math.max(0.1, 1 - d - g)]];
}
/** weighted armor-level distribution of regular enemies on a map at a raid tier → { rec, lo, hi, mode } */
export function armorThreat(mapId, tierId = 'normal') {
  const T = RAID_TIERS[tierId] || RAID_TIERS.normal, hist = new Map();
  for (const [kind, kw] of threatMix(MAPS[mapId]?.threat || 2)) {
    const list = KINDS[kind]?.armor; if (!list) continue;
    const ws = list.map(([id, w]) => (id ? w * (T.mult ? T.mult[rarityOf(id)] : 1) : w * T.nullK));
    const tot = ws.reduce((a, b) => a + b, 0);
    list.forEach(([id], i) => { const lv = id ? armorLv(id) : 0; hist.set(lv, (hist.get(lv) || 0) + kw * ws[i] / tot); });
  }
  const lv = [...hist.keys()].sort((a, b) => a - b), tot = [...hist.values()].reduce((a, b) => a + b, 0);
  let acc = 0, p70 = 0, mode = 0, mw = 0;
  for (const l of lv) { acc += hist.get(l) / tot; if (!p70 && acc >= 0.7) p70 = l; if (hist.get(l) > mw) { mw = hist.get(l); mode = l; } }
  const present = lv.filter((l) => hist.get(l) / tot >= 0.04);
  return { rec: Math.max(2, Math.min(5, p70 + 1)), lo: Math.max(1, present[0] || 1), hi: present[present.length - 1] || 1, mode };
}

function ammoAdvice(game, mapId, tierId) {
  const P = game?.profile, w = P?.equip?.primary || P?.equip?.secondary;
  if (!w) return { none: '武器なし' };
  const cal = ITEMS[w.id]?.caliber; if (!cal) return { none: '—' };
  const th = armorThreat(mapId, tierId);
  const pool = Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'ammo' && ITEMS[k].caliber === cal);
  if (!pool.length) return { none: '—' };
  const maxLv = Math.max(...pool.map(ammoLv)), target = Math.min(th.rec, maxLv);
  const ok = pool.filter((k) => ammoLv(k) >= target).sort((a, b) => ammoLv(a) - ammoLv(b) || ITEMS[b].dmg - ITEMS[a].dmg);
  const best = ok[0];
  const count = (grids, set) => { let n = 0; for (const g of grids) for (const it of g?.items || []) if (set.includes(it.id)) n += it.count || 0; return n; };
  const loaded = !!(w.ammoType && ammoLv(w.ammoType) >= target);
  const carried = count(P.carryGrids(), ok), stash = count(stashGrids(P), ok);
  let state = 'no', label = '未所持';
  if (loaded) { state = 'ok'; label = '装填中'; } else if (carried) { state = 'ok'; label = `所持 ${carried}`; } else if (stash) { state = 'mid'; label = `倉庫 ${stash}`; }
  return { target, best: ITEMS[best].name, state,   // the full name already says the calibre (「9x19: 9 SS」 read like a typo)
    label, th, capped: target < th.rec, lvOf: ammoLv(best) };
}

// ------------------------------------------------------------ HTML
export function briefingHTML(game, mapId, tierId = 'normal') {
  const m = MAPS[mapId]; if (!m) return '';
  const plan = ensurePlan(game, mapId), c = plan?.cond;
  // 条件
  const cond = c ? `<div class="gz-bf-row" title="この作戦で実際に適用される時間帯・天候（出撃時に確定済み）"><i>${conditionIcon(c.time)}</i><b>${TIMES[c.time].label}</b><span>${TIME_FX[c.time]}</span></div>
    <div class="gz-bf-row"><i>${conditionIcon(c.weather)}</i><b>${WEATHERS[c.weather].label}</b><span>${WX_FX[c.weather]}</span></div>` : '<div class="gz-bf-row"><span>—</span></div>';
  // 推奨弾
  const A = ammoAdvice(game, mapId, tierId);
  let ammo;
  if (A.none) ammo = `<div class="gz-bf-row"><span>${A.none}</span></div>`;
  else {
    const t = A.th;
    ammo = `<div class="gz-bf-row" title="${esc(`敵の装甲 Lv${t.lo}〜${t.hi}（最多 Lv${t.mode}）。弾Lv＞装甲Lv=全ダメージ / 同Lv=部分 / 下回る=装甲が壊れるまで防がれる。${A.capped ? `この口径の最高弾は Lv${A.lvOf}。` : ''}`)}"><b class="gz-bf-lv">推奨 Lv${A.target}以上</b><span title="${esc(A.best)}">${esc(A.best)}</span></div>
      <div class="gz-bf-row"><span class="gz-bf-chip ${A.state}">${A.label}</span><span class="gz-bf-dim">敵装甲 Lv${t.lo}–${t.hi}</span></div>`;
  }
  // ボス
  const B = plan?.bosses?.[mapId], defs = Object.values(BOSSES).filter((d) => (d.map || 'outskirts') === mapId);
  const boss = !defs.length ? '<div class="gz-bf-row"><span>ボスなし</span></div>' : defs.map((d) => {
    const it = B?.intel?.[d.id];
    const txt = it?.show ? `目撃情報あり<em class="${it.conf}">信頼度 ${it.conf === 'high' ? '高' : '中'}</em>` : '目撃情報なし';
    return `<div class="gz-bf-row gz-bf-boss${it?.show ? ' on' : ''}" title="情報は外れることもある（信頼度が低いほど誤報の可能性）"><b>${esc(d.title || d.id)}</b><span>${esc(d.area || '')}</span><u>${txt}</u></div>`;
  }).join('');
  // 傾向
  const th = m.threat || 1;
  const trend = `<div class="gz-bf-row"><b>${esc(m.style)}</b></div>
    <div class="gz-bf-row"><span class="gz-bf-bar" title="危険度 ${th}/5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= th ? 'on' : ''}"></i>`).join('')}</span><span class="gz-bf-dim">推奨 Lv.${m.level}</span></div>`;
  return `<div class="gz-bf" data-bf>
    <div class="gz-bf-c"><h4>天候・時間帯</h4>${cond}</div>
    <div class="gz-bf-c"><h4>推奨弾</h4>${ammo}</div>
    <div class="gz-bf-c gz-bf-cb"><h4>ボス目撃情報</h4>${boss}${bountyHTML(tierId)}</div>
    <div class="gz-bf-c"><h4>敵の傾向</h4>${trend}</div>
  </div>`;
}
// 賞金首 (src/bounty.js): rolled at populate time by that module, so only the chance is shown.
const bountyHTML = (tierId) => `<div class="gz-bf-row gz-bf-boss" title="傭兵の賞金首は出撃後に抽選される。倒すと認識票を落とす"><b>賞金首</b><span>傭兵の首領</span><u>出現率 ${Math.round((BOUNTY_CHANCE[tierId] ?? BOUNTY_CHANCE.normal) * 100)}%</u></div>`;
