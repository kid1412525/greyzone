// ============================================================
// GREYZONE — 新しい外枠: 左の一覧、上の帯(レベル・経験値・資金・設定)、従来の画面への切替。hideout.js の renderShell から呼ぶ。
// ============================================================
import './shell.css';
import { icon, uiNew, setTheme, moneyShort, money } from './theme.js';
import { lastMap, raidTier } from './map-select.js';
import { mapMeta } from '../maps/index.js';
import { RAID_TIERS } from '../high-rate.js';
import { esc, toast } from './inventory-ui.js';
import { levelInfo, ensureProgress } from '../progress.js';
import { TASKS, taskStatus } from '../tasks.js';
import { goalsReadyCount } from '../goals.js';
import { achNewCount, checkAchievements, currentTitle } from '../achievements.js';
import { ensureBase, fundPending } from '../base.js';
import { onlineReady } from '../online/rank.js';
import { openRoom } from './duel-ui.js';
import { enterRange } from './range-ui.js';
import { roomLeave } from '../hideout3d.js';

/** [id, 名前, 印, tab か動作] */
const MAIN = [['home', 'ホーム'], ['gear', '装備'], ['loadout', '倉庫', 'stash'], ['trader', '商人'], ['tasks', '依頼'], ['base', '拠点'], ['chara', 'キャラ'], ['coll', '図鑑'], ['record', '記録']];
const MORE = [['duel', '対戦'], ['range', '射撃場'], ['training', '訓練', 'chara'], ['ranking', 'ランキング'], ['story', 'ストーリー']];
const ACT = new Set(['duel', 'range', 'story', 'training']);
/** 前の画面の枠をそのまま使うタブ。幅が足りない時は全体を縮めて欠けを防ぐ。 */
export const OWN = new Set(['home', 'gear', 'chara']);
const LEGACY_W = 1190;

export const shellHTML = (h, result) => {
  const on = onlineReady(), b = ([id, jp, ic]) => `<button ${ACT.has(id) ? `data-act="${id}"` : `data-tab="${id}"`} title="${jp}">${icon(ic || id)}<b>${jp}</b><i class="u-nav-n" data-badge="${id}" hidden></i></button>`;
  return `<div class="gz-hideout u-shell${result ? ' gz-hd-result' : ''}">
    <header class="gz-hd-header u-top">
      <div class="u-logo"><b>GREY<i>ZONE</i></b></div>
      <div class="u-who" data-u-who></div>
      <div class="gz-hd-right">
        <div class="u-fund gear" title="装備価値"><span>装備価値</span><b data-gear></b></div>
        <div class="gz-money u-fund" data-money-box><span>資金</span><b data-money></b></div>
        ${result ? '' : `<button class="u-btn pri u-top-go" data-deploy title="マップ・難度を選んで出撃する"><b>出撃</b><small data-go-dest></small></button>
        <button class="u-btn sm" data-act="old" title="これまでの画面に戻す(設定でも変えられる)">従来の画面</button>
        <button class="u-icb" data-tab="settings" title="設定">${icon('settings')}</button><button class="u-icb" data-act="menu" title="メインメニュー">${icon('menu')}</button>`}
      </div>
    </header>
    ${result ? '' : `<nav class="u-nav" aria-label="画面の一覧">${MAIN.map(b).join('')}<hr>${MORE.filter(([id]) => on || (id !== 'duel' && id !== 'ranking')).map(b).join('')}</nav>`}
    <main class="gz-hd-body" data-body></main>
    <footer class="gz-hd-foot"><span></span><span data-foot></span></footer>
  </div>`;
};

/** 依頼の数を種類で分ける。 */
export function taskCounts(p) {
  let open = 0, ready = 0; for (const t of TASKS) { const s = taskStatus(p, t); if (s === 'available') open++; else if (s === 'ready') ready++; }
  return { open, ready: ready + goalsReadyCount(p) };
}
export function updateShell(h) {
  const p = h.profile, root = h.root, who = root.querySelector('[data-u-who]'); if (!p || !who) return; checkAchievements(p);
  const L = levelInfo(ensureProgress(p).xp), t = currentTitle(p);
  who.innerHTML = `<b class="u-num">Lv ${L.level}</b><div class="u-xp" title="経験値 ${L.cur.toLocaleString('ja-JP')} / ${(L.need || 0).toLocaleString('ja-JP')}"><div><i style="width:${Math.round(L.frac * 100)}%"></i></div><small class="u-num">${L.need ? `経験値 ${L.cur.toLocaleString('ja-JP')} / ${L.need.toLocaleString('ja-JP')}` : '最大レベル'}</small></div>${t ? `<span class="u-title">${esc(t.jp || '')}</span>` : ''}`;
  const g = root.querySelector('[data-gear]'); if (g) { const v = p.entryValue(); g.textContent = moneyShort(v); g.parentElement.title = `装備価値 ${money(v)}（出撃の条件に使う額。身に付けた6点の本体と部品）`; }
  const dest = root.querySelector('[data-go-dest]'); if (dest) dest.textContent = `${mapMeta(lastMap()).name}・${RAID_TIERS[raidTier(p)].jp}`;
  const B = ensureBase(p), c = taskCounts(p), set = (k, txt, hot) => { const e = root.querySelector(`[data-badge="${k}"]`); if (!e) return; e.hidden = !txt; e.textContent = txt || ''; e.classList.toggle('hot', !!hot); };
  set('tasks', String(c.ready || c.open || ''), c.ready); set('base', fundPending(p) > 0 || B.mail?.length ? '!' : '', true); const a = achNewCount(p); set('record', a ? String(a) : '', false);
}

/** 従来の画面 ⇄ 新しい画面。部屋の明かりの数が変わるので部屋も作り直す。 */
export function switchUI(h, on) {
  const go = on ? 'home' : ({ home: 'loadout', gear: 'loadout', chara: 'loadout', coll: 'record' }[h.tab] || h.tab); setTheme('uiNew', on); roomLeave(); h.tab = go; h.show();
  toast(on ? '新しい画面に切り替えた' : '従来の画面に切り替えた。上の「新しい画面」か設定で戻せる', 'info');
}
export function shellClick(h, e) {
  const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return false; if (h.busy || h.mode !== 'menu') return true; const g = h.game; h.sfx('uiClick');
  if (a === 'old' || a === 'new') switchUI(h, a === 'new');
  else if (a === 'menu') { try { if (g.tutorial?.lobby?.el) g.tutorial.lobby.finish(); } catch (err) { /* 案内は無くてもよい */ } g.titleMenu?.show('menu'); }
  else if (a === 'duel') openRoom(h); else if (a === 'range') enterRange(g); else if (a === 'training') g.tutorial?.openTraining();
  else if (a === 'story') { g.titleMenu?.show('menu'); g.titleMenu?.choose?.('story'); }
  else return false;
  return true;
}
/** 前の画面から使い回すタブは、幅が足りなければ全体を縮める(倍率を上げても欠けない)。 */
export function fitBody(h) {
  const b = h.root.querySelector('[data-body]'), s = h.root.querySelector('.u-shell'); if (!b || !s) return; const own = OWN.has(h.tab) || h.mode !== 'menu'; s.dataset.page = h.mode === 'menu' ? h.tab : 'result'; b.classList.toggle('own', own);
  b.style.zoom = ''; s.classList.toggle('w-s', b.clientWidth < 1000); s.classList.toggle('h-s', b.clientHeight < 560); s.classList.toggle('h-xs', b.clientHeight < 440); if (own) return; const w = b.clientWidth; if (w && w < LEGACY_W) b.style.zoom = (w / LEGACY_W).toFixed(4);
}
/** 従来の画面の上の帯に置く「新しい画面」。 */
export function mountNewButton(h) {
  const r = h.root.querySelector('.gz-hd-right'); if (uiNew() || !r || r.querySelector('[data-act=new]')) return; const b = document.createElement('button'); b.className = 'gz-tm-btn-menu'; b.dataset.act = 'new'; b.innerHTML = '新しい画面<em>NEW UI</em>'; r.insertBefore(b, r.firstChild);
}
