// 展示一覧 (collection room list): every displayable item, with "今すぐ飾れる" items floated to the top.
// Shared by the collection room side panel (hideout3d.js) and the 記録 → コレクション tab (record-ui.js).
// Derived live from shelfList(P) so new red items appear automatically. Pure HTML; hosts wire the clicks:
//   [data-sl-only] filter toggle, [data-sl-open="id"] row, [data-sl-dep="id"] 飾る button.
import './shelf-list.css';
import { shelfList, shelfSummary, SHELF_MAX, SHELF_GROUPS } from '../collection.js';
import { RARITY, rarityOf } from '../rarity.js';
import { itemIcon } from './icons.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let only = false;   // 「飾れる物だけ」 filter (shared by both hosts)
export const shelfOnly = () => only;
export const setShelfOnly = (v) => { only = !!v; };

/** Same rule as CollectionHall.depositPlan: copies that would go in now (0 = can't). */
export function shelfPlanN(st) {
  if (st.max) return 0;
  if (st.firNeeded ? st.haveFir < 1 : st.have < 1) return 0;
  return Math.min(st.toNext, st.have);
}

/** { key, label, n } — key: now | max | none | fir | need */
export function shelfStatus(st) {
  const n = shelfPlanN(st);
  if (st.max) return { key: 'max', label: '最大', n: 0 };
  if (n > 0) return { key: 'now', label: '今すぐ飾れる', n };
  if (st.firNeeded && st.have > 0) return { key: 'fir', label: '持ち帰り品が必要', n: 0 };
  if (st.have === 0 && st.n === 0) return { key: 'none', label: '未入手', n: 0 };
  return { key: 'need', label: `あと ${st.toNext}個`, n: 0 };
}

/** Rows sorted: depositable-now first, then room order. */
export function shelfRows(P) {
  const rows = shelfList(P).map((st, i) => ({ st, i, s: shelfStatus(st) }));
  rows.sort((a, b) => (b.s.key === 'now') - (a.s.key === 'now') || a.i - b.i);
  return rows;
}
/** How many items can be deposited right now (for badges). */
export const shelfNowCount = (P) => { try { return shelfList(P).filter((st) => shelfPlanN(st) > 0).length; } catch { return 0; } };

function rowHTML({ st, s }, withBtn) {
  const col = RARITY[rarityOf(st.id)]?.color || '#e8323c';
  let icon = ''; try { icon = itemIcon(st.id); } catch (e) { /* */ }
  const pips = Array.from({ length: SHELF_MAX }, (_, i) => `<i class="${i < st.lv ? 'on' : ''}"></i>`).join('');
  const grp = SHELF_GROUPS.find((g) => g.key === st.group)?.jp || '';
  let need = '';
  if (st.max) need = '豪華展示 完成';
  else if (s.key === 'now') need = s.n < st.toNext ? `${s.n}個入る ・ Lvアップまであと ${st.toNext - s.n}個` : `${s.n}個でLv${st.lv + 1}`;
  else if (s.key === 'fir') need = '1個目は出撃で持ち帰った物が必要';
  else need = `次のLvまで ${st.toNext}個`;
  return `<div class="gz-sl-row gz-slr-${s.key}" style="--tint:${col}" data-sl-open="${esc(st.id)}" role="button" tabindex="0">
    <i class="gz-sl-ico">${icon}</i>
    <div class="gz-sl-main"><b>${esc(st.d?.name || st.id)}</b>
      <div class="gz-sl-sub"><span class="gz-sl-pips" title="展示 Lv${st.lv}/${SHELF_MAX}">${pips}</span><span class="gz-sl-lv">Lv${st.lv}/${SHELF_MAX}</span><span class="gz-sl-grp">${esc(grp)}</span></div>
      <div class="gz-sl-need">${esc(need)}</div></div>
    <div class="gz-sl-side"><span class="gz-sl-badge">${s.key === 'now' ? `<u></u>${s.label}<small>${s.n}個</small>` : s.label}</span>
      <span class="gz-sl-have">倉庫 ${st.have}個${st.haveFir ? `（持ち帰り ${st.haveFir}）` : ''}</span>
      ${withBtn && s.key === 'now' ? `<button type="button" class="gz-sl-dep" data-sl-dep="${esc(st.id)}">飾る</button>` : ''}</div>
  </div>`;
}

/** Header (now-count + progress + filter) and the rows. opts.deposit: show 飾る buttons. */
export function shelfListHTML(P, opts = {}) {
  const rows = shelfRows(P), sum = shelfSummary(P);
  const nNow = rows.filter((r) => r.s.key === 'now').length;
  const shown = only ? rows.filter((r) => r.s.key === 'now') : rows;
  const body = shown.map((r) => rowHTML(r, !!opts.deposit)).join('') ||
    `<div class="gz-sl-empty">${only ? '今すぐ飾れる物はない。出撃で赤アイテムを持ち帰ろう' : '飾れる物がない'}</div>`;
  return `<div class="gz-sl${opts.compact ? ' gz-sl-compact' : ''}">
    <div class="gz-sl-head">
      <div class="gz-sl-now${nNow ? ' on' : ''}"><span>今すぐ飾れる</span><b>${nNow}<small>種</small></b></div>
      <div class="gz-sl-prog"><span>展示 ${sum.shown}/${sum.total} ・ 合計Lv ${sum.levels}/${sum.maxLevels}</span>
        <div class="gz-sl-bar"><i style="width:${Math.round(sum.levels / Math.max(1, sum.maxLevels) * 100)}%"></i></div></div>
      <button type="button" class="gz-sl-only${only ? ' on' : ''}" data-sl-only aria-pressed="${only}">飾れる物だけ</button>
    </div>
    <div class="gz-sl-rows">${body}</div></div>`;
}
