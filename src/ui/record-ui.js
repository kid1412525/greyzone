// ============================================================
// GREYZONE — 記録 tab (record-ui.js): sub-tabs 概要 / コレクション / 履歴 / 実績 / シーズン.
// 概要: service-record strip, 持ち帰りの記録, マップ別.  コレクション: item compendium progress, ボス別討伐.
// Everything is derived from ITEMS / BOSSES / MAP_ORDER / COLL_CATS / COLL_TIERS (src/collection.js), so
// new items, bosses, maps and categories show up here without touching this file.
// 履歴 = raidLogHTML (raid-log-ui.js), 実績 = mountAchievements (goals-ui.js), シーズン = mountSeason (season-ui.js).
// ============================================================
import { itemIcon } from './icons.js';
import { MASTER, isMasterLive } from '../master-custom.js';
import { MASTER_REWARDS, ALL_TITLE, masterCount, allMaster } from '../master-record.js';
import './record.css';
import { cosmeRecordHTML } from './cosme-ui.js';   // 外観の図鑑
import { netWorth } from '../stash-box.js';
import { ITEMS } from '../items.js';
import { RARITY, rarityOf } from '../rarity.js';
import { MAP_ORDER, mapMeta } from '../maps/index.js';
import { itemCompletion, bossCompletion, bossCollection, extractRecords, COLL_TIERS } from '../collection.js';
import { ensureGoals } from '../goals.js';
import { pickMastery, MASTERY_CAP } from '../lockpick.js';   // ピッキング熟練
import { ACHIEVEMENTS, achUnlocked, achNewCount } from '../achievements.js';
import { raidLogHTML } from './raid-log-ui.js';
import { diamondRecordHTML } from './diamond-fx.js';
import { fmt, esc, toast } from './inventory-ui.js';
import { lastMap } from './map-select.js';
import { weeklyRecordHTML } from '../weekly-ops.js';   // 特殊作戦の記録
import { SPECIAL_OPS, specialRecord } from '../special-op.js';
import { ownedWeekly, donated, DONATE_UNIT } from '../prestige.js';
import { shelfListHTML, shelfOnly, setShelfOnly, shelfNowCount } from './shelf-list.js';
import * as H3D from '../hideout3d.js';   // roomCollection(on) is optional → called defensively

const SUBS = [['overview', '概要', 'OVERVIEW'], ['coll', 'コレクション', 'COLLECTION'], ['log', '履歴', 'LOG'], ['ach', '実績', 'ACHIEVEMENTS'], ['season', 'シーズン', 'SEASON']];
let sub = 'overview';

const p2 = (n) => String(n).padStart(2, '0');
const day = (t) => { if (!t) return '—'; const d = new Date(t); return `${d.getFullYear()}/${p2(d.getMonth() + 1)}/${p2(d.getDate())}`; };
const mmss = (t) => (t > 0 ? `${Math.floor(t / 60)}:${p2(Math.floor(t % 60))}` : '—');
const pct = (x) => `${Math.round(x * 100)}%`;
const bar = (f, color = '') => `<div class="gz-rc-bar"><i style="width:${(Math.max(0, Math.min(1, f)) * 100).toFixed(1)}%${color ? `;background:${color}` : ''}"></i></div>`;
const mapName = (id) => (id ? mapMeta(id).name : '—');

// ---------------------------------------------------------------- 概要
function overviewHTML(p) {
  const s = p.stats || {};
  const raids = s.raids || 0, surv = s.survived || 0, kills = s.kills || 0, deaths = s.deaths || 0;
  const rate = raids ? surv / raids : 0;
  const net = netWorth(p);
  const profit = p.econ?.sum?.net || 0;
  const cell = (jp, en, val, sub = '', cls = '') => `<div class="gz-rc-cell ${cls}"><span>${jp}<em>${en}</em></span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const R = extractRecords(p);
  const rare = R.rare?.id && ITEMS[R.rare.id] ? R.rare : null;
  const rc = rare ? RARITY[rarityOf(rare.id)] : null;
  const rec = (jp, en, val, at, map, color = '') => `<div class="gz-rc-rec"><span>${jp}<em>${en}</em></span><b${color ? ` style="color:${color}"` : ''}>${val}</b><small>${at ? `${day(at)}${map ? ` · ${esc(mapName(map))}` : ''}` : '—'}</small></div>`;
  return `
    <div class="gz-rc-strip">
      ${cell('出撃', 'RAIDS', fmt(raids), `生還 ${fmt(surv)} · 死亡 ${fmt(deaths)} · イベント遭遇 ${fmt(s.mapEvents || 0)} · 輸送車強奪 ${fmt(s.convoyLoot || 0)}`)}
      ${cell('生還率', 'SURVIVAL', pct(rate), '', 'gz-hi')}
      ${cell('撃破', 'KILLS', fmt(kills), `K/D ${(kills / Math.max(1, deaths)).toFixed(2)} · ボス ${fmt(s.bossKills || 0)}`)}
      ${cell('累計純益（売値）', 'NET', `${profit >= 0 ? '+' : '−'}₵${fmt(Math.abs(profit))}`, '', profit >= 0 ? 'gz-hi' : '')}
      ${cell('総資産', 'NET WORTH', `₵${fmt(net)}`, `倉庫 ${p.stash.items.length} 点`, 'gz-hi')}
    </div>
    <section class="gz-rc-sec"><h4>持ち帰りの記録<em>BEST RAIDS</em></h4>
      <div class="gz-rc-recs">
        ${rec('最高収益', 'BEST PROFIT', R.haul ? `₵${fmt(R.haul.v)}` : '—', R.haul?.at, R.haul?.map)}
        ${rec('最大持ち出し価値', 'MOST CARRIED', R.value ? `₵${fmt(R.value.v)}` : '—', R.value?.at, R.value?.map)}
        ${rec('最多撃破', 'MOST KILLS', R.kills ? `${fmt(R.kills.v)} 人` : '—', R.kills?.at, R.kills?.map)}
        ${rec('最レア品', 'RAREST FIND', rare ? esc(ITEMS[rare.id].name) : '—', rare?.at, rare?.map, rc?.color)}
      </div>
    </section>
    <section class="gz-rc-sec"><h4>ピッキング<em>LOCKPICKING</em><span>成功するたびに所要時間が少し短くなる（最大−${Math.round(MASTERY_CAP * 100)}%）</span></h4>
      <div class="gz-rc-recs">
        <div class="gz-rc-rec"><span>解錠成功<em>PICKED</em></span><b>${fmt(s.picks || 0)} 回</b><small>失敗 ${fmt(s.pickFails || 0)} 回</small></div>
        <div class="gz-rc-rec"><span>熟練度<em>MASTERY</em></span><b>−${Math.round(pickMastery(p) * 100)}%</b><small>所要時間の短縮</small></div>
      </div>
    </section>
    ${weeklyRecordHTML(p)}
    <section class="gz-rc-sec"><h4>特別作戦と出資<em>SPECIAL / FUNDING</em><span>指名討伐 ${p.econ?.sink?.hunts || 0} 回 ・ 復興出資 ${donated(p)} 口（₵${(donated(p) * DONATE_UNIT).toLocaleString('ja-JP')}） ・ 記念銘板 ${ownedWeekly(p).length} 点</span></h4>
      <div class="gz-rc-table">${SPECIAL_OPS.map((o) => { const r = specialRecord(p, o.id); return `<div class="gz-rc-row" style="grid-template-columns:minmax(150px,2fr) 1fr 1fr 1fr"><b>${o.name}</b><span>生還 ${r.clears} 回</span><span>最短 ${r.best ? `${Math.floor(r.best / 60)}:${String(r.best % 60).padStart(2, '0')}` : '—'}</span><span>追加条件 ${r.hard} 回</span></div>`; }).join('')}${ownedWeekly(p).map((w) => `<div class="gz-rc-row" style="grid-template-columns:minmax(150px,2fr) 1fr"><b>${w.name}</b><span>第${w.serial}号</span></div>`).join('')}</div></section>
    <section class="gz-rc-sec"><h4>マップ別<em>BY MAP</em><span>脱出・最高収益は累計 / 生還率は直近の出撃</span></h4>${mapTableHTML(p)}</section>`;
}

function mapTableHTML(p) {
  const g = ensureGoals(p), log = p.raidLog || [];
  const rows = extractRecords(p).maps.map((m) => {
    const L = log.filter((r) => r.map === m.id), S = L.filter((r) => r.status === 'survived').length;
    const ext = Math.max(m.ext, g.s.maps?.[m.id] | 0);
    return `<div class="gz-rc-row"><b>${esc(mapName(m.id))}</b><span>${fmt(ext)}<small>回</small></span>
      <span>${L.length ? `${pct(S / L.length)}<small>${S}/${L.length}</small>` : '—'}</span>
      <span>${m.best ? `₵${fmt(m.best)}` : '—'}</span></div>`;
  });
  return `<div class="gz-rc-table gz-rc-maps"><div class="gz-rc-row gz-rc-th"><span>作戦区域</span><span>脱出</span><span>生還率</span><span>最高収益</span></div>${rows.join('')}</div>`;
}

// ---------------------------------------------------------------- コレクション
function collectionHTML(p) {
  const C = itemCompletion(p), B = bossCompletion(p);
  const cats = C.cats.map((k) => `<div class="gz-rc-cat${k.got >= k.total ? ' gz-full' : ''}"><span>${esc(k.jp)}</span><b>${k.got}<small>/${k.total}</small></b>${bar(k.pct)}</div>`).join('');
  const rar = C.rar.filter((r) => r.total > 0).map((r) => `<span class="gz-rc-rar" style="--c:${RARITY[r.r].color}" title="${RARITY[r.r].name} ${r.got}/${r.total}"><i></i>${RARITY[r.r].name}<b>${r.got}<small>/${r.total}</small></b></span>`).join('');
  const tiers = COLL_TIERS.map((t) => `<span class="gz-rc-bt" style="--c:${t.color}">${t.jp}<b>${B.tiers[t.key]}<small>/${B.total}</small></b></span>`).join('');
  return `
    <section class="gz-rc-sec gz-rc-collhero">
      <div class="gz-rc-big"><b>${pct(C.pct)}</b><span>アイテム図鑑<em>${C.got} / ${C.total}</em></span></div>
      <div class="gz-rc-herobar">${bar(C.pct, 'linear-gradient(90deg,#d9a441,#f0bf5c)')}<div class="gz-rc-rars">${rar}</div></div>
      <button class="gz-btn gz-btn-primary gz-rc-shelf" data-rec-coll>コレクションルームへ<em>COLLECTION ROOM</em></button>
    </section>
    ${diamondRecordHTML(p)}
    ${masterRecordHTML(p)}
    ${cosmeRecordHTML(p)}
    <section class="gz-rc-sec"><h4>展示一覧<em>DISPLAY LIST</em><span>緑の行 = 今すぐ飾れる ・ クリックでコレクションルームへ</span></h4><div data-rec-shelf>${shelfListHTML(p, { compact: true })}</div></section>
    <section class="gz-rc-sec"><h4>カテゴリ別<em>BY CATEGORY</em></h4><div class="gz-rc-cats">${cats}</div></section>
    <section class="gz-rc-sec"><h4>ボス討伐<em>BOSS LEDGER</em><span class="gz-rc-bts">${tiers}</span></h4>${bossTableHTML(p)}</section>`;
}

// MASTER CUSTOM の図鑑と完成履歴（公開後だけ）。銃を失っても残る
function masterRecordHTML(p) {
  if (!isMasterLive()) return '';
  const first = p.master?.first || {}, hist = p.master?.history || [], ids = Object.keys(MASTER);
  const cells = ids.map((id) => `<div class="gz-mc-cell${first[id] ? ' done' : ''}"><div class="gz-mc-ico">${itemIcon({ id, mods: {}, skin: first[id] ? MASTER_REWARDS[id].skin : undefined })}</div><b>${esc(ITEMS[id]?.short || ITEMS[id]?.name || id)}</b>${first[id] ? `称号「${esc(MASTER_REWARDS[id].title[0])}」<br>初完成 ${day(first[id])}` : '未完成'}</div>`).join('');
  const rows = hist.map((h) => `<div><span>${day(h.at)}</span><b>${esc(ITEMS[h.id]?.name || h.id)}</b><span>${h.from === 'boss' ? 'ボスから回収' : '自分で完成'}</span></div>`).join('');
  return `<section class="gz-rc-sec"><h4>MASTER CUSTOM 図鑑<em>${masterCount(p)} / ${ids.length}</em>${allMaster(p) ? `<span>特別称号「${ALL_TITLE[0]}」</span>` : ''}</h4><div class="gz-mc-rec">${cells}</div>
    <div class="gz-mc-hist">${rows || '<div><span>完成履歴はまだ無い</span></div>'}</div></section>`;
}

function bossTableHTML(p) {
  const order = (b) => { const i = MAP_ORDER.indexOf(b.map); return i < 0 ? 99 : i; };
  const list = bossCollection(p).sort((a, b) => order(a) - order(b));
  const cols = `grid-template-columns:minmax(120px,1.5fr) minmax(90px,1fr) repeat(${COLL_TIERS.length},minmax(64px,.9fr)) 84px 58px`;
  const head = `<div class="gz-rc-row gz-rc-th" style="${cols}"><span>ボス</span><span>区域</span>${COLL_TIERS.map((t) => `<span style="color:${t.color}">${t.jp}</span>`).join('')}<span>初討伐</span><span>最速</span></div>`;
  const rows = list.map((b) => {
    const firsts = COLL_TIERS.map((t) => b.tiers[t.key].first).filter(Boolean), bests = COLL_TIERS.map((t) => b.tiers[t.key].best).filter(Boolean);
    return `<div class="gz-rc-row${b.total ? '' : ' gz-none'}" style="${cols}"><b>${esc(b.name)}<small>${esc(b.title)}</small></b><span>${esc(mapName(b.map))}</span>
      ${COLL_TIERS.map((t) => { const e = b.tiers[t.key]; return e.n ? `<span class="gz-rc-kc" style="--c:${t.color}">×${fmt(e.n)}${e.best ? `<small>${mmss(e.best)}</small>` : ''}</span>` : '<span class="gz-rc-kc gz-0">—</span>'; }).join('')}
      <span>${firsts.length ? day(Math.min(...firsts)) : '—'}</span><span>${bests.length ? mmss(Math.min(...bests)) : '—'}</span></div>`;
  });
  return `<div class="gz-rc-table gz-rc-bosses">${head}${rows.join('') || '<div class="gz-rl-none">ボスの情報がない</div>'}</div>`;
}

// ---------------------------------------------------------------- shell
export const setRecordSub = (k) => { sub = k; };   // 左の一覧の「図鑑」(src/ui/shell.js)
export function recordHTML(p) {
  const total = ACHIEVEMENTS.length, n = ACHIEVEMENTS.filter((a) => achUnlocked(p, a.id)).length, nw = achNewCount(p);
  const nNow = shelfNowCount(p), badge = { ach: `${n}/${total}`, coll: nNow ? `飾れる ${nNow}` : '' };
  return `<div class="gz-record gz-rec2" data-rec>
    <div class="gz-rec-head"><b>作戦記録</b><em>SERVICE RECORD</em><span>OPERATOR // GZ-07 · ${esc(mapMeta(lastMap()).name)}</span></div>
    <div class="gz-seg gz-rc-subs">${SUBS.map(([k, jp, en]) => `<button class="${sub === k ? 'gz-active' : ''}" data-rec-sub="${k}">${jp}<em>${en}</em>${badge[k] ? `<i>${badge[k]}</i>` : ''}${k === 'ach' && nw ? `<span class="gz-rc-new">${nw}</span>` : ''}</button>`).join('')}</div>
    <div class="gz-rc-pane" data-pane="overview"${sub === 'overview' ? '' : ' hidden'}>${overviewHTML(p)}</div>
    <div class="gz-rc-pane" data-pane="coll"${sub === 'coll' ? '' : ' hidden'}>${collectionHTML(p)}</div>
    <div class="gz-rc-pane" data-pane="log"${sub === 'log' ? '' : ' hidden'}>${raidLogHTML(p)}
      <div class="gz-rec-note">死亡すると装備・ポケット・バックパックの中身はすべて失われる。セキュアポーチの中身だけは持ち帰れる。<br>脱出地点に到達し、作戦区域ごとの制限時間内に脱出すること。時間切れは行方不明（MIA）扱いとなる。</div></div>
    <div class="gz-rc-pane" data-pane="ach" data-rec-ach${sub === 'ach' ? '' : ' hidden'}></div>
    <div class="gz-rc-pane" data-pane="season" data-rec-season${sub === 'season' ? '' : ' hidden'}><div class="gz-record gz-rec-in"></div></div>
  </div>`;
}

/** Wire sub-tab switching and the shelf button (the panes themselves are plain HTML). */
export function mountRecord(body, hideout) {
  const root = body.querySelector('[data-rec]');
  if (!root) return;
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rec-sub]');
    if (b) {
      sub = b.dataset.recSub; hideout.sfx?.('uiClick');
      root.querySelectorAll('[data-rec-sub]').forEach((x) => x.classList.toggle('gz-active', x === b));
      root.querySelectorAll('[data-pane]').forEach((x) => { x.hidden = x.dataset.pane !== sub; });
      return;
    }
    if (e.target.closest('[data-sl-only]')) {
      hideout.sfx?.('uiClick'); setShelfOnly(!shelfOnly());
      const h = root.querySelector('[data-rec-shelf]'); if (h) h.innerHTML = shelfListHTML(hideout.profile, { compact: true });
      return;
    }
    const row = e.target.closest('[data-sl-open]');
    if (row) {
      hideout.sfx?.('uiClick');
      if (!H3D.roomCollectionOpen?.(row.dataset.slOpen)) toast('コレクションルームは部屋の 3D 表示がオフのときは使えない（設定）', 'info');
      return;
    }
    if (e.target.closest('[data-rec-coll]')) {
      hideout.sfx?.('uiClick');
      if (!H3D.roomCollection?.(true)) toast('コレクションルームは部屋の 3D 表示がオフのときは使えない（設定）', 'info');
    }
  });
}
