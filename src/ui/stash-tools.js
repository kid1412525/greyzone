// ============================================================
// GREYZONE — stash toolbar: sort (種類 / レア度 / 価値) + one-level undo, category chips that
// dim non-matching items, and a name search that highlights matches (bags / rigs whose
// contents match get a dashed marker). Logic in src/stash-sort.js.
// Hooked from InventoryUI: stashToolsHTML() in the stash panel, applyStashView() after render,
// handleStashToolsClick() in the root click handler.
// ============================================================
import { toast } from './inventory-ui.js';
import { stowIntoBoxes } from '../stash-box.js';
import { isMasterLive } from '../master-custom.js';
import { sortStash, undoSort, usedRows, matchState, FILTERS, SORT_MODES } from '../stash-sort.js';
import { shownStashGrid } from './stash-tabs.js';   // main stash or the stash box shown via the tab rail
import { sellToolsHTML, markSellUI, handleSellClick } from './sell-tools.js';   // 売値表示 / まとめて売る
import { handleManageClick } from './stash-manage.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const stateOf = (ui) => (ui.sf ||= { cat: 'all', q: '', mode: 'type', undo: null, focus: false });

const say = (m, k) => toast(m, k);

export function stashToolsHTML(ui) {
  const s = stateOf(ui);
  const sortBtns = Object.entries(SORT_MODES).map(([k, [jp, en]]) => `<button class="gz-sf-sb${s.mode === k ? ' gz-on' : ''}" data-sf-sort="${k}" title="${jp}順に並べ替えて詰める（大きい物から隙間なく）">${jp}<em>${en}</em></button>`).join('');
  const chips = FILTERS.filter(([k]) => k !== 'master' || isMasterLive()).map(([k, jp, en]) => `<button class="gz-sf-chip${s.cat === k ? ' gz-on' : ''}" data-sf-cat="${k}" title="${en}">${jp}</button>`).join('');
  return `<div class="gz-sf">
    <div class="gz-sf-row">
      <span class="gz-sf-l">整理<em>SORT</em></span>${sortBtns}
      <button class="gz-sf-undo" data-sf-undo ${s.undo ? '' : 'disabled'} title="直前の並べ替えを元に戻す">↶<em>UNDO</em></button>
      <label class="gz-sf-q${s.q ? ' gz-on' : ''}"><i>⌕</i><input type="text" data-sf-q placeholder="名前で検索" value="${esc(s.q)}" spellcheck="false" autocomplete="off"><b data-sf-clear title="クリア">✕</b></label>
    </div>
    <div class="gz-sf-chips">${chips}<span class="gz-sf-n" data-sf-n></span></div>
    ${sellToolsHTML(ui)}
  </div>`;
}

/** Dim / highlight stash tiles for the current filter + search (no re-render needed). */
export function markStash(ui) {
  const s = stateOf(ui), root = ui.root;
  const gridEl = root?.querySelector('[data-grid="stash"]');
  if (!gridEl) return;
  const active = s.cat !== 'all' || !!s.q;
  let hits = 0, inner = 0;
  gridEl.querySelectorAll('.gz-item[data-uid]').forEach((el) => {
    const info = ui.uidMap.get(el.dataset.uid);
    const st = active && info ? matchState(info.item, s.cat, s.q.trim()) : null;
    el.classList.toggle('gz-sf-dim', active && !st);
    el.classList.toggle('gz-sf-hit', active && !!s.q.trim() && st === 'hit');
    el.classList.toggle('gz-sf-inner', active && st === 'inner');
    if (st === 'hit') hits++; else if (st === 'inner') inner++;
  });
  gridEl.classList.toggle('gz-sf-active', active);
  const n = root.querySelector('[data-sf-n]');
  if (n) n.textContent = active ? `一致 ${hits}${inner ? ` ＋中身 ${inner}` : ''}` : `${usedRows(shownStashGrid(ui))}/${shownStashGrid(ui).h}行`;
  root.querySelector('.gz-sf-q')?.classList.toggle('gz-on', !!s.q);
  markSellUI(ui);
}

/** Post-render: bind the search box (recreated on each render) and re-apply the marks. */
export function applyStashView(ui) {
  const s = stateOf(ui);
  const inp = ui.root?.querySelector('[data-sf-q]');
  if (inp) {
    inp.addEventListener('input', () => { s.q = inp.value; markStash(ui); });
    inp.addEventListener('focus', () => { s.focus = true; });
    inp.addEventListener('blur', () => { s.focus = false; });
    // typing must not trigger inventory / game hotkeys (F quick-move, R rotate, Space ...)
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (inp.value) { inp.value = ''; s.q = ''; markStash(ui); } else inp.blur(); return; }
      if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
      e.stopPropagation();
    });
    inp.addEventListener('pointerdown', (e) => e.stopPropagation());
    if (s.focus) { inp.focus(); const n = inp.value.length; inp.setSelectionRange(n, n); }
  }
  markStash(ui);
}

/** Root click delegation. Returns true when the click was handled. */
export function handleStashToolsClick(e, ui) {
  if (handleSellClick(e, ui) || handleManageClick(e, ui)) return true;
  const t = e.target.closest('[data-sf-sort], [data-sf-undo], [data-sf-cat], [data-sf-clear]');
  if (!t || t.disabled || !ui.root.contains(t)) return false;
  const s = stateOf(ui), p = ui.profile;
  if (t.dataset.sfCat) {
    s.cat = t.dataset.sfCat;
    ui.root.querySelectorAll('[data-sf-cat]').forEach((b) => b.classList.toggle('gz-on', b.dataset.sfCat === s.cat));
    ui.sfx('uiClick');
    markStash(ui);
    return true;
  }
  if (t.hasAttribute('data-sf-clear')) {
    s.q = '';
    const inp = ui.root.querySelector('[data-sf-q]');
    if (inp) inp.value = '';
    markStash(ui);
    return true;
  }
  if (t.dataset.sfSort) {
    s.mode = t.dataset.sfSort;
    const stowed = shownStashGrid(ui) === ui.profile.stash ? stowIntoBoxes(ui) : 0;   // matching items → their sub-storage box first
    const r = sortStash(shownStashGrid(ui), s.mode);
    if (stowed) { if (!r.ok) { ui.changed(); say(`${stowed} 点をボックスに収納した（倉庫の並べ替えはできなかった）`, 'warn'); return true; } }
    if (!r.ok) { say('倉庫が詰まっていて並べ替えできない — 配置はそのまま', 'warn'); return true; }
    s.undo = r.undo;
    ui.sfx('zip');
    say(`並べ替え：${SORT_MODES[s.mode][0]}順  使用 ${r.before}行 → ${r.after}行${stowed ? ` ・ ${stowed} 点をボックスに収納` : ''}`, 'good');
    ui.changed();
    return true;
  }
  if (t.hasAttribute('data-sf-undo')) {
    if (undoSort(shownStashGrid(ui), s.undo)) { s.undo = null; ui.sfx('itemDrop'); say('並べ替えを元に戻した', 'info'); ui.changed(); }
    else { s.undo = null; say('倉庫が変わったため元に戻せない', 'warn'); ui.render(); }
    return true;
  }
  return false;
}
