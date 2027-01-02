// ============================================================
// GREYZONE — 新しいホーム(と、キャラの鑑賞)。拠点を背景に、中央へ3Dの自分。左に実装備、右に受取・追跡依頼・イベントと次の出撃。
// 歩く必要はない。拠点を歩く「部屋を見る」も残す。人物の描画は home-actor.js。
// ============================================================
import { masterNameHTML } from './master-ui.js';
import './home.css';
import { shortBoxHTML } from './restock-ui.js';
import { handleRestock } from './loadout-bar.js';
import { icon, moneyShort, money, lockHTML, setTheme, lockGear, moneyNeed } from './theme.js';
import { esc } from './inventory-ui.js';
import { itemIcon } from './icons.js';
import { def } from '../items.js';
import { SLOT_LABEL } from '../inventory.js';
import { rarityColor, rarityOf } from '../rarity.js';
import { wstats } from '../mods.js';
import { capOf } from '../repair.js';
import { prefs } from '../settings.js';
import { TASKS, TASK, taskStatus, activeTasks, objLabel, objProgress, objN } from '../tasks.js';
import { goalsReadyCount } from '../goals.js';
import { achNewCount } from '../achievements.js';
import { ensureBase, fundPending } from '../base.js';
import { marketEvents, MARKET_CATS } from '../market.js';
import { currentOps, doneThisWeek, nextResetMs } from '../weekly-ops.js';
import { seasonInfo, seasonNo } from '../seasons.js';
import { ensureTickets, TICKET } from '../tickets.js';
import { MAPS, MAP_ORDER, mapMeta } from '../maps/index.js';
import { RAID_TIERS, RAID_TIER_ORDER } from '../high-rate.js';
import { playerLevel } from '../progress.js';
import { lastMap, saveMap, raidTier, setRaidTier } from './map-select.js';
import { lightName } from './home-actor.js';

const esc2 = (s) => esc(s || ''), actor = (h) => h.game?.room3d?.actor || null, left = (ms) => { const t = Math.max(0, ms - Date.now()), d = Math.floor(t / 864e5), hr = Math.floor(t / 36e5) % 24; return d ? `あと${d}日${hr}時間` : `あと${hr}時間${Math.floor(t / 6e4) % 60}分`; };
const SLOTS = ['primary', 'secondary', 'helmet', 'armor', 'rig', 'backpack'];
export const mapPic = (id) => `${(import.meta.env && import.meta.env.BASE_URL) || '/'}ui/maps/${id}.webp`;

// ---------------------------------------------------------------- 人物の道具
export const stageToolsHTML = () => `<button class="u-btn sm" data-st="turn" title="左右に回す。人物の上をドラッグでも回せる">${icon('turn')}回す</button><button class="u-btn sm" data-st="zoom" title="顔と装備に寄る。ホイールでも変えられる">${icon('zoom')}寄る</button><button class="u-btn sm" data-st="aim" title="銃を構える・下ろす">${icon('gun')}構える</button>`;
/** [data-stage] の上での回転・拡大と、道具のボタン。h.root に1度だけ付ける。 */
export function bindStage(h, sig) {
  let d = null; const A = () => actor(h);
  h.root.addEventListener('pointerdown', (e) => { const s = e.target.closest('[data-stage]'); if (!s || e.target.closest('button') || e.button > 0 || !A()) return; d = { x: e.clientX, y0: A().yawWant, id: e.pointerId }; A().moving = true; }, sig);
  window.addEventListener('pointermove', (e) => { const a = A(); if (!a) return; a.point(e); if (d && d.id === e.pointerId) a.yawWant = d.y0 + (e.clientX - d.x) * 0.009; }, sig);
  const up = () => { if (d && A()) A().moving = false; d = null; }; window.addEventListener('pointerup', up, sig); window.addEventListener('pointercancel', up, sig); window.addEventListener('blur', up, sig);
  h.root.addEventListener('wheel', (e) => { if (!e.target.closest('[data-stage]') || !A()) return; e.preventDefault(); A().zoomWant = Math.min(1, Math.max(0, A().zoomWant - e.deltaY * 0.0016)); mark(h); }, { ...sig, passive: false });
}
const mark = (h) => { const a = actor(h); for (const b of h.root.querySelectorAll('[data-st]')) b.classList.toggle('on', !!a && ((b.dataset.st === 'zoom' && a.zoomWant > 0.5) || (b.dataset.st === 'aim' && a.aim))); };
function stageClick(h, k) {
  const a = actor(h); if (!a) return; a.calm = 0;
  if (k === 'turn') a.yawWant += Math.PI / 2; else if (k === 'zoom') a.zoomWant = a.zoomWant > 0.5 ? 0 : 1; else if (k === 'aim') { a.aim = !a.aim; } else if (k === 'front') { a.yawWant = 0.16; a.zoomWant = 0; a.aim = false; }
  mark(h);
}

// ---------------------------------------------------------------- 左: 実装備
function equipRow(p, s) {
  const it = p.equip[s], d = it && def(it); let note = '未装備', bad = false;
  if (it) { if (d.type === 'weapon') { const w = wstats(it); note = `装填 ${it.loaded || 0}/${w.mag}`; bad = !it.loaded; } else if (d.maxDur) { const c = capOf(it); note = `Lv${rarityOf(d) + 1}　耐久 ${Math.round(it.dur)}/${Math.round(c)}`; bad = it.dur / c < 0.4; } else note = `${it.grid?.items.length || 0}点 / ${d.pouches ? d.pouches.length + 'ポーチ' : (d.gw * d.gh) + 'マス'}`; }
  return `<button class="hm-eq${it ? '' : ' none'}" data-go="gear" style="--tint:${it ? rarityColor(it) : 'transparent'}"><i>${it ? itemIcon(it) : ''}</i><span><small>${SLOT_LABEL[s]}</small><b>${it ? esc(d.short || d.name) : '—'}${it && d.type === 'weapon' ? masterNameHTML(it) : ''}</b><em class="${bad ? 'bad' : ''}">${note}</em></span></button>`;
}
const gearBox = (p) => `<section class="u-panel hm-gear"><h3 class="u-h2">${icon('gear')}装備中<small title="装備価値 ${money(p.entryValue())}（出撃の条件に使う額）">装備価値 ${moneyShort(p.entryValue())}</small></h3>${shortBoxHTML(p)}<div class="hm-eqs u-scroll">${SLOTS.map((s) => equipRow(p, s)).join('')}</div><div class="hm-two"><button class="u-btn sm" data-go="gear">装備を変える</button><button class="u-btn sm" data-go="prep">不足品を確認</button></div></section>`;

// ---------------------------------------------------------------- 右: 受取・依頼・イベント
function rewards(p) {
  const B = ensureBase(p), L = [], f = fundPending(p), t = TASKS.filter((x) => taskStatus(p, x) === 'ready').length, g = goalsReadyCount(p), m = B.mail?.length || 0, a = achNewCount(p);
  if (t) L.push(['依頼の報酬', `${t}件`, 'tasks']); if (g) L.push(['日替わり・週替わり', `${g}件`, 'tasks']); if (f > 0) L.push(['資金端末', moneyShort(f), 'base']); if (m) L.push(['届いた品', `${m}件`, 'base']); if (a) L.push(['新しい実績', `${a}件`, 'record']);
  return `<section class="u-panel hm-rw"><h3 class="u-h2">${icon('gift')}受け取れる報酬${L.length ? '' : '<small>なし</small>'}</h3>${L.map(([n, v, go]) => `<button class="hm-row hot" data-go="${go}"><span>${n}</span><b class="u-num">${v}</b></button>`).join('')}</section>`;
}
/** 追跡する依頼(最大3件)。選んでいなければ、終わりに近い進行中の依頼。 */
export function tracked(p) {
  const act = activeTasks(p), pin = (prefs.trackTasks || []).map((id) => TASK[id]).filter((t) => t && act.includes(t)).slice(0, 3); if (pin.length) return pin;
  const k = (t) => t.obj.reduce((s, o, i) => s + objProgress(p, t, i) / objN(o), 0) / t.obj.length; return act.slice().sort((a, b) => k(b) - k(a)).slice(0, 3);
}
/** いま進める目標1つ。 */
export function nextObj(p, t) { const i = t.obj.findIndex((o, j) => objProgress(p, t, j) < objN(o)); if (i < 0) return null; const o = t.obj[i]; return { label: objLabel(o), v: objProgress(p, t, i), n: objN(o) }; }
function tasksBox(p) {
  const L = tracked(p), open = TASKS.filter((t) => taskStatus(p, t) === 'available').length;
  return `<section class="u-panel hm-tk"><h3 class="u-h2">${icon('tasks')}追跡中の依頼<small>${open ? `受注可 ${open}` : ''}</small></h3>${L.length ? L.map((t) => { const o = nextObj(p, t); return `<button class="hm-task" data-go="tasks"><b>${esc(t.title)}</b>${o ? `<span>${esc(o.label)}<i class="u-num">${o.v.toLocaleString('ja-JP')}/${o.n.toLocaleString('ja-JP')}</i></span><div><i style="width:${Math.round(o.v / o.n * 100)}%"></i></div>` : '<span class="ok">達成。報告すると報酬を受け取れる</span>'}</button>`; }).join('') : `<button class="hm-row" data-go="tasks"><span>進行中の依頼はない</span><b>依頼を選ぶ</b></button>`}</section>`;
}
function eventsBox(p) {
  const L = [], ops = currentOps(), done = ops.filter((o) => doneThisWeek(p, o)).length, S = seasonInfo(), T = p.econ ? ensureTickets(p) : null;
  for (const e of marketEvents()) L.push([`相場: ${MARKET_CATS[e.cat]?.jp || MARKET_CATS[e.cat]?.name || MARKET_CATS[e.cat]?.[0] || e.cat}${e.amt > 0 ? '高騰' : '下落'}`, `${e.amt > 0 ? '+' : '−'}${Math.round(Math.abs(e.amt) * 100)}%`, 'trader', e.amt > 0 ? 'good' : 'warn']);
  L.push([`今週の特殊作戦 ${done}/${ops.length}`, left(nextResetMs()), 'sortie', '']); if (T) for (const [k, v] of Object.entries(TICKET)) if (T[k] > 0) L.push([v.name, `${T[k]}枚`, 'sortie', '']); L.push([`シーズン${seasonNo(S.n)}「${S.jp}」`, left(S.end), 'record', '']);
  return `<section class="u-panel hm-ev"><h3 class="u-h2">${icon('event')}開催中</h3>${L.map(([n, v, go, c]) => `<button class="hm-row" data-go="${go}"><span>${esc2(n)}</span><b class="u-num ${c}">${v}</b></button>`).join('')}</section>`;
}

// ---------------------------------------------------------------- 右下: 次の出撃
function sortieBox(p) {
  const id = lastMap(), m = mapMeta(id), i = MAP_ORDER.indexOf(id), n = MAP_ORDER.length, v = p.entryValue(), cur = raidTier(p), lv = playerLevel(p), next = RAID_TIER_ORDER.find((t) => RAID_TIERS[t].min > v);
  return `<section class="hm-go" style="--pic:url(${mapPic(id)})"><div class="hm-map"><button data-hm-map="${MAP_ORDER[(i + n - 1) % n]}" aria-label="前のマップ">‹</button><div><small>次の出撃</small><b>${esc(m.name)}</b><span>${Math.round(m.time / 60)}分・推奨Lv ${m.level}${lv < m.level ? '(下回っている)' : ''}</span></div><button data-hm-map="${MAP_ORDER[(i + 1) % n]}" aria-label="次のマップ">›</button></div>
    <div class="hm-tiers">${RAID_TIER_ORDER.map((t) => { const T = RAID_TIERS[t], lk = T.min > v; return `<button class="${t === cur ? 'on' : ''}${lk ? ' lock' : ''}" data-hm-tier="${t}" ${lk ? `title="装備価値 ${money(T.min)} が必要。現在 ${money(v)}・不足 ${money(T.min - v)}"` : ''}>${lk ? icon('lock') : ''}${T.jp}</button>`; }).join('')}</div>
    ${next ? `<p class="hm-need">${icon('lock')}${RAID_TIERS[next].jp}: 装備価値があと <b class="u-num" title="${money(RAID_TIERS[next].min - v)}">${moneyNeed(RAID_TIERS[next].min - v)}</b></p>` : ''}
    <button class="u-btn pri big hm-sortie" data-deploy title="マップ・難度を選んで出撃する"><b>出撃</b><small>${esc(m.name)}・${RAID_TIERS[cur].jp}</small></button></section>`;
}

export function mountHome(h, body) {
  const p = h.profile, draw = () => { const sc = [...body.querySelectorAll('.u-scroll')].map((e) => e.scrollTop); body.innerHTML = `<div class="hm">${gearBox(p)}<div class="hm-stage" data-stage></div><div class="hm-tools">${stageToolsHTML()}<button class="u-btn sm" data-hm-room title="拠点の中を歩く">${icon('base')}拠点を歩く</button></div><div class="hm-side"><div class="hm-info u-scroll">${rewards(p)}${tasksBox(p)}${eventsBox(p)}</div>${sortieBox(p)}</div></div>`; [...body.querySelectorAll('.u-scroll')].forEach((e, i) => { e.scrollTop = sc[i] || 0; }); mark(h); };
  h._home = draw; draw();
}

// ---------------------------------------------------------------- キャラ(いまは標準の1人だけ)
export function mountChara(h, body) {
  const p = h.profile, draw = () => { body.innerHTML = `<div class="hm ch"><section class="u-panel ch-list"><h2 class="u-h1">キャラ</h2><button class="ch-card on"><span>${icon('chara')}</span><div><b>標準隊員</b><small>使用中</small></div></button><div class="ch-more">${lockHTML('ほかの人物は準備中', '見た目の確認が済んだ人物から追加する')}</div></section><div class="hm-stage" data-stage></div><div class="hm-tools">${stageToolsHTML()}<button class="u-btn sm" data-st="front">正面に戻す</button></div>
    <section class="u-panel ch-info"><h3 class="u-h2">標準隊員</h3><p class="u-sub">炭色の戦闘服に、金の腕章。身に付けた頭・防具・リグ・バッグ・銃がそのまま映る。</p><p class="u-sub">見た目による能力や当たり判定の差はない。</p><dl><dt>照明</dt><dd>${lightName()}の光(実際の時刻)</dd><dt>装備価値</dt><dd class="u-num" title="${money(p.entryValue())}">${moneyShort(p.entryValue())}</dd></dl>
    <div class="ch-set"><span>人物の動き</span><div class="u-seg"><button class="${prefs.homeFx ? 'on' : ''}" data-hm-fx="1">オン</button><button class="${prefs.homeFx ? '' : 'on'}" data-hm-fx="0">オフ</button></div></div><p class="u-sub">オフにすると、呼吸・視線・しぐさを止めて負荷を下げる。</p><button class="u-btn" data-go="gear">${icon('gear')}装備を変える</button></section></div>`; mark(h); };
  h._home = draw; draw();
}

/** ホームとキャラのボタン。処理したら true。 */
export function homeClick(h, e) {
  const t = e.target.closest('[data-st], [data-go], [data-hm-map], [data-hm-tier], [data-hm-room], [data-hm-fx], [data-rs]'); if (!t) return false; if (h.mode !== 'menu') return true; const d = t.dataset; h.sfx('uiClick');
  if (d.rs) handleRestock({ profile: h.profile, sfx: (n) => h.sfx(n), changed: () => { h.onInvChange(); h._home?.(); } }, d.rs);
  else if (d.st) stageClick(h, d.st); else if (d.go === 'sortie') h.deploy(); else if (d.go) h.setTab(d.go);
  else if (d.hmMap) { if (MAPS[d.hmMap]) saveMap(d.hmMap); h._home?.(); } else if (d.hmTier) { if (!t.classList.contains('lock')) { setRaidTier(d.hmTier); h._home?.(); } else { const box = t.closest('.hm-go').querySelector('.hm-need'), T = RAID_TIERS[d.hmTier]; if (box) { box.className = 'hm-need full'; box.innerHTML = lockGear(T.min, h.profile.entryValue(), `${T.jp}は装備価値`); } } }
  else if ('hmRoom' in d) h.game.room3d?.setView?.(true); else if (d.hmFx) { setTheme('homeFx', d.hmFx === '1'); const a = actor(h); if (a) a.calm = 0; h._home?.(); }
  return true;
}
