// ============================================================
// GREYZONE — 倉庫整理: お気に入り・売却ロック・同じ品の統合・すべて選択・一括移動・比較。
// 印は品そのもの (it.fav / it.locked) に持たせるので、古いセーブはそのまま読める。
// 売却・廃棄を止める側は keycase.js の unsellable / hasLock。
// ============================================================
import { toast, esc, fmt } from './inventory-ui.js';
import { def } from '../items.js';
import { SLOTS, SLOT_LABEL, itemValue } from '../inventory.js';
import { itemIcon } from './icons.js';
import { uiZoom } from './theme.js';
import { mergeStacks, matchState } from '../stash-sort.js';
import { shownStashGrid, stashBoxes } from './stash-tabs.js';
import { unsellable } from '../keycase.js';
import { sellOffer } from '../traders.js';
import { wstats } from '../mods.js';
import { STATS_ALL, stats5 } from '../weapon-stats.js';
import { rarityOf, rarityColor } from '../rarity.js';
import { capCells } from '../container-rules.js';

const LOCK_SVG = '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M3 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="1" y="6" width="10" height="7" fill="currentColor"/></svg>';
const name = (it) => def(it).short || def(it).name;

/** マスの左下の印。 */
export const markHTML = (it) => (it.fav || it.locked ? `<div class="gz-imark">${it.fav ? '<b title="お気に入り">★</b>' : ''}${it.locked ? `<i title="売却ロック">${LOCK_SVG}</i>` : ''}</div>` : '');

/** 全部に付いていれば外し、そうでなければ全部に付ける。 */
export function toggleMark(ui, items, key) {
  const on = !items.every((it) => it[key]);
  for (const it of items) { if (on) it[key] = true; else delete it[key]; }
  const label = key === 'fav' ? 'お気に入り' : '売却ロック';
  toast(`${items.length > 1 ? `${items.length} 点` : name(items[0])} の${label}を${on ? '付けた' : '外した'}`, 'good');
  ui.sfx('uiClick');
  ui.changed();
}

export const manageButtonsHTML = () => `<button class="gz-mg" data-mg="merge" title="端数になった同じ品（弾など）を1つの山にまとめる">統合</button>
    <button class="gz-mg" data-mg="all" title="表示中（種類・検索で絞った分）をすべて選択する。Ctrl+クリック／Ctrl+ドラッグでも選べる">全選択</button>
    <button class="gz-mg" data-mg="marks" title="お気に入り（★）と売却ロックをまとめて設定する">★ ロック設定</button>`;

/** 選択中はツール行がこの帯に変わる。 */
export function selBarHTML(ui) {
  const n = ui.sel.size;
  return `<div class="gz-sell-row gz-selbar">
    <b>${n}点 選択中</b>
    <button class="gz-mg gz-mg-hi" data-mg="move">一括移動</button>
    <button class="gz-mg" data-mg="menu" title="まとめて売却など（右クリックと同じ）">売却…</button>
    <button class="gz-mg" data-mg="fav">★</button>
    <button class="gz-mg" data-mg="lock">ロック</button>
    <button class="gz-mg" data-mg="cmp" ${n === 2 ? '' : 'disabled'} title="2点を選ぶと比較できる">比較</button>
    <button class="gz-mg" data-mg="clear">解除</button>
  </div>`;
}

/** 選んだ品をまとめて dest へ。入らない分は元の場所に残る（消えない）。 */
export function moveSelected(ui, items, dest) {
  let n = 0, left = 0;
  for (const it of items) {
    const from = ui.locate(it);
    if (!from?.grid || from.grid === dest.grid || it.grid === dest.grid) continue;
    if (ui.moveTo(it, from, () => ui.atomicAdd(dest.grid, it))) n++; else left++;
  }
  ui.sel?.clear();
  if (n) ui.sfx('itemDrop');
  toast(left ? `${dest.label}へ ${n}点 ・ 入らない ${left}点は元の場所に残した` : `${dest.label}へ ${n}点 移した`, left ? 'warn' : 'good');
  ui.changed();
  return { n, left };
}

function moveMenu(ui, x, y) {
  const items = ui.selItems(), p = ui.profile;
  const dests = [{ label: '倉庫', grid: p.stash },
    ...stashBoxes(p).map((b) => ({ label: def(b).short || def(b).name, grid: b.grid })),
    ...(p.equip.backpack ? [{ label: 'バックパック', grid: p.equip.backpack.grid }] : []),
    ...(p.equip.rig ? [{ label: 'リグ', grid: p.equip.rig.grid }] : []),
    { label: 'ポケット', grid: p.pockets }, { label: 'セキュアポーチ', grid: p.secure }];
  ui.hideMenu(); ui.hideTip();
  const m = document.createElement('div');
  m.className = 'gz-menu';
  m.innerHTML = `<div class="gz-menu-head">${items.length} 点の移動先</div>${dests.map((d, i) => `<button class="gz-menu-item" data-mi="${i}"><span>${esc(d.label)}へ</span><b></b></button>`).join('')}`;
  ui.layer.appendChild(m);
  ui.menu = m;
  ui.menuEntries = dests.map((d) => ({ fn: () => moveSelected(ui, items, d) }));
  const r = m.getBoundingClientRect(), Z = uiZoom();
  m.style.transform = `translate(${Math.min(x, window.innerWidth - r.width - 6) / Z}px, ${Math.min(y, window.innerHeight - r.height - 6) / Z}px)`;
}

/** ツール行のクリック。処理したら true。 */
export function handleManageClick(e, ui) {
  const t = e.target.closest('[data-mg]');
  if (!t || t.disabled || !ui.root.contains(t)) return false;
  const act = t.dataset.mg, r = t.getBoundingClientRect();
  if (act === 'merge') {
    const n = mergeStacks(shownStashGrid(ui));
    if (ui.sf) ui.sf.undo = null;
    ui.sfx(n ? 'zip' : 'uiClick');
    toast(n ? `同じ品をまとめた（${n}マス分の山が空いた）` : 'まとめられる端数はない', n ? 'good' : 'info');
    if (n) ui.changed();
  } else if (act === 'all') {
    const s = ui.sf || {};
    ui.sel = new Set(shownStashGrid(ui).items.filter((it) => matchState(it, s.cat || 'all', (s.q || '').trim()) === 'hit').map((it) => it.uid));
    ui.sfx('uiClick'); ui.render();
    if (!ui.sel.size) toast('選べる品がない', 'info');
  } else if (act === 'marks') openMarkScreen(ui);
  else if (act === 'move') moveMenu(ui, r.left, r.bottom + 4);
  else if (act === 'menu') ui.showSelMenu(r.left, r.bottom + 4);
  else if (act === 'fav' || act === 'lock') toggleMark(ui, ui.selItems(), act === 'fav' ? 'fav' : 'locked');
  else if (act === 'cmp') openCompare(ui, ui.selItems());
  else if (act === 'clear') ui.clearSel();
  return true;
}

// ------------------------------------------------------------ 窓
const open = new Set();
export function closeManage() { for (const close of [...open]) close(); }

function modal(title, en, body) {
  closeManage();
  const wrap = document.createElement('div');
  wrap.className = 'gz-modal-wrap';
  wrap.innerHTML = `<div class="gz-modal gz-mgm"><div class="gz-modal-title">${title}<em>${en}</em></div>${body}<div class="gz-modal-btns"><button class="gz-btn gz-btn-primary" data-x>閉じる</button></div></div>`;
  const close = () => { window.removeEventListener('keydown', onKey, true); open.delete(close); wrap.remove(); };
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
  wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-x]')) close(); });
  window.addEventListener('keydown', onKey, true);
  document.body.appendChild(wrap);
  open.add(close);
  return wrap;
}

/** 持っている品の一覧（装備・持ち物・倉庫・収納箱、バッグやケースの中身も）。 */
export function ownedItems(p) {
  const out = [];
  const walk = (g, where) => { for (const it of g?.items || []) { out.push({ it, where }); if (it.grid) walk(it.grid, `${name(it)}の中`); } };
  for (const s of SLOTS) { const it = p.equip[s]; if (it) { out.push({ it, where: `装備・${SLOT_LABEL[s]}` }); walk(it.grid, `${name(it)}の中`); } }
  walk(p.pockets, 'ポケット'); walk(p.secure, 'セキュアポーチ'); walk(p.keys, '鍵ポーチ');
  walk(p.stash, '倉庫');
  for (const b of stashBoxes(p)) walk(b.grid, name(b));
  return out;
}

export function openMarkScreen(ui) {
  const list = ownedItems(ui.profile);
  let q = '', only = false;
  const wrap = modal('お気に入り・売却ロック', 'FAVORITE / LOCK', `<div class="gz-mk-head">
      <input type="text" data-mk-q placeholder="名前で検索" spellcheck="false" autocomplete="off">
      <button class="gz-mg" data-mk-only>印の付いた品だけ</button>
    </div>
    <div class="gz-mk-note">★ お気に入り: 並べ替えで先頭。まとめ売り・工房の素材から外す ／ ロック: 売却・廃棄・納品・素材に使えない（出撃で倒れれば失う）</div>
    <div class="gz-mk-list"></div>`);
  const box = wrap.querySelector('.gz-mk-list');
  const draw = () => {
    const rows = list.map((r, i) => ({ ...r, i })).filter((r) => (!only || r.it.fav || r.it.locked) && (!q || `${def(r.it).name} ${def(r.it).short || ''}`.toLowerCase().includes(q.toLowerCase())));
    const top = box.scrollTop;
    box.innerHTML = rows.map(({ it, where, i }) => `<div class="gz-mk-row" style="--tint:${rarityColor(def(it))}">
      <span class="gz-mk-ico">${itemIcon(it)}</span><span class="gz-mk-n"><b>${esc(def(it).name)}${def(it).stack ? ` ×${fmt(it.count)}` : ''}</b><small>${esc(where)}</small></span>
      <button class="gz-mk-t${it.fav ? ' on' : ''}" data-mk="fav:${i}" aria-pressed="${!!it.fav}" title="お気に入り">★</button>
      <button class="gz-mk-t${it.locked ? ' on' : ''}" data-mk="locked:${i}" aria-pressed="${!!it.locked}" title="売却ロック">${LOCK_SVG}</button>
    </div>`).join('') || '<div class="gz-mk-none">該当する品がない</div>';
    box.scrollTop = top;
  };
  wrap.querySelector('[data-mk-q]').addEventListener('input', (e) => { q = e.target.value.trim(); draw(); });
  wrap.addEventListener('click', (e) => {
    const o = e.target.closest('[data-mk-only]');
    if (o) { only = !only; o.classList.toggle('gz-mg-hi', only); draw(); return; }
    const b = e.target.closest('[data-mk]');
    if (!b) return;
    const [key, i] = b.dataset.mk.split(':'), it = list[+i].it;
    if (it[key]) delete it[key]; else it[key] = true;
    ui.sfx('uiClick'); draw(); ui.changed();
  });
  draw();
}

/** 比較の行: [項目, 数値(大きいほど良い・無ければ null), 表示]。 */
export function compareRows(ui, it) {
  const d = def(it), area = d.w * d.h, rows = [];
  const add = (k, v, text = fmt(v)) => rows.push([k, v, text]);
  add('レア度', rarityOf(it), `Lv${rarityOf(it) + 1}`);
  add('大きさ', null, `${d.w}×${d.h}`);
  add('価値', itemValue(it), `₵${fmt(itemValue(it))}`);
  add('1マス単価', itemValue(it) / area, `₵${fmt(itemValue(it) / area)}`);
  const sell = unsellable(it) ? null : sellOffer(it.loaded ? { ...it, loaded: 0 } : it, ui.profile, ui.sellTo)?.price || 0;
  add('売値', sell, sell == null ? (it.locked ? 'ロック中' : '売却不可') : `₵${fmt(sell)}`);
  if (d.type === 'weapon') {
    const w = wstats(it), s = stats5(w);
    for (const S of STATS_ALL) add(S.jp, s[S.k]);
    add('発射速度', w.rpm, `${w.rpm} rpm`);
    add('装弾数', w.mag);
  }
  if (d.type === 'armor' || d.type === 'helmet' || (d.type === 'rig' && d.armorClass)) { add('防具Lv', d.armorClass || 0); add('耐久度', it.dur ?? d.maxDur, `${Math.round(it.dur ?? d.maxDur)} / ${d.maxDur}`); }
  if (d.type === 'rig' || d.type === 'backpack') add('容量', capCells(d), `${capCells(d)}マス`);
  if (d.type === 'ammo') { add('ダメージ', d.dmg * (d.pellets || 1)); add('貫通', d.pen || 0); add('数量', it.count); }
  if ((d.type === 'med' || d.type === 'key' || d.type === 'repairkit') && d.uses > 1) add('残り回数', it.uses ?? d.uses, `${Math.round(it.uses ?? d.uses)} / ${d.uses}`);
  return rows;
}

export function openCompare(ui, items) {
  const [a, b] = items;
  if (!a || !b) return;
  const A = compareRows(ui, a), B = compareRows(ui, b);
  const keys = [...new Set([...A, ...B].map((r) => r[0]))];
  const head = (it) => `<th style="--tint:${rarityColor(def(it))}"><span class="gz-mk-ico">${itemIcon(it)}</span><b>${esc(def(it).name)}</b></th>`;
  const cell = (r, o) => (r ? `<td class="${r[1] != null && o && o[1] != null && r[1] > o[1] ? 'up' : ''}">${esc(r[2])}</td>` : '<td>—</td>');
  ui.hideTip();
  modal('比較', 'COMPARE', `<div class="gz-cmp"><table><thead><tr><th></th>${head(a)}${head(b)}</tr></thead><tbody>${keys.map((k) => {
    const x = A.find((r) => r[0] === k), y = B.find((r) => r[0] === k);
    return `<tr><th>${esc(k)}</th>${cell(x, y)}${cell(y, x)}</tr>`;
  }).join('')}</tbody></table></div>`);
}
