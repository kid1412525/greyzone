// ============================================================
// GREYZONE — open a stored container's grid (key case / bag / rig) in a small
// floating window inside the inventory UI (ダブルクリック or 右クリック →「開く」).
// The window lives inside the InventoryUI root and registers its grid via
// ui.gridHTML('open', grid), so drag & drop, tooltips, F-move and context menus
// work on its contents exactly like any other grid.
// ============================================================
import { zoomOf } from './theme.js';
import { def } from '../items.js';
import { capCells } from '../container-rules.js';
import { isKeyLike } from '../keycase.js';
import { BOX_ACCEPT, usedCells } from '../stash-box.js';   // stash boxes 倉庫拡張ボックス
import { sortStash } from '../stash-sort.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KIND_EN = { case: 'KEY CASE', backpack: 'BACKPACK', rig: 'RIG', box: 'STORAGE BOX' };

/** Can this uidMap entry be opened (a container stored in a grid, not equipped / hidden)? */
export const canOpenInfo = (info) => !!(info && !info.hidden && info.grid && info.item?.grid);

/** Open `it`'s grid in the floating window. */
export function openContainer(ui, it) {
  if (!it?.grid) return;
  const prev = ui._cwin;
  ui._cwin = { item: it, x: prev?.x, y: prev?.y };
  ui.hideMenu?.();
  ui.hideTip?.();
  ui.sfx?.('zip');
  ui.render();
}

export function closeContainer(ui) {
  if (!ui._cwin) return false;
  ui._cwin = null;
  ui.render();
  return true;
}

/** Is the opened container still somewhere the player can reach right now? */
function reachable(ui, it) {
  const p = ui.profile;
  const roots = [p.pockets, p.secure, p.equip.rig?.grid, p.equip.backpack?.grid, ui.loot?.grid];
  if (ui.mode !== 'raid') roots.push(p.stash);
  const walk = (g, depth) => !!g && g.items.some((o) => o === it || (depth < 2 && o.grid && walk(o.grid, depth + 1)));
  return roots.some((g) => walk(g, 0));
}

/** Carried key-case grids (pockets, rig, backpack, secure + nested), for quick-moving keys. */
export function carriedCaseGrids(p) {
  const out = [];
  const walk = (g) => { if (!g) return; for (const o of g.items) if (o.grid) { if (o.grid.unit) out.push(o.grid); else walk(o.grid); } };
  for (const g of [p.pockets, p.equip.rig?.grid, p.equip.backpack?.grid, p.secure]) walk(g);
  return out;
}

/** Quick-move helper: a key-like item goes into the first carried case with room. */
export function stowKeyInCase(ui, it, from) {
  if (!isKeyLike(it)) return false;
  for (const g of carriedCaseGrids(ui.profile)) {
    if (g === from.grid) continue;
    if (ui.moveTo(it, from, () => ui.atomicAdd(g, it))) return true;
  }
  return false;
}

/** Called at the end of InventoryUI.render(): (re)builds the floating window. */
export function renderCaseWin(ui) {
  const w = ui._cwin;
  if (!w) return;
  const it = w.item;
  if (!it?.grid || !reachable(ui, it)) { ui._cwin = null; return; }
  const d = def(it), g = it.grid, isCase = !!g.unit, isBox = d.type === 'box';
  const cap = isCase ? g.w * g.h : capCells(d);
  const el = document.createElement('div');
  el.className = `gz-cwin${isCase ? ' gz-cwin-case' : ''}${isBox ? ` gz-cwin-box gz-cwin-box-${d.look || 'bulk'}` : ''}`;
  el.style.setProperty('--cell', `${ui.cell}px`);
  el.innerHTML = `<div class="gz-cwin-h" data-cwin-drag>
      <b>${esc(d.name)}</b><em>${KIND_EN[d.type] || 'CONTAINER'}</em>
      <span class="gz-cwin-n">${isBox ? `${usedCells(g)}/${cap}マス` : `${g.items.length}/${cap}`}</span>${isBox ? '<button class="gz-cwin-sort" data-cwin-sort title="中身を種類順に詰めて並べ替える">整理<em>SORT</em></button>' : ''}
      <button class="gz-cwin-x" data-cwin-close title="閉じる (Esc)">✕</button></div>
    <div class="gz-cwin-b">${ui.gridHTML('open', g)}</div>
    <div class="gz-cwin-f">${isCase ? '鍵・キーカードはどんな大きさでも <b>1枠</b> ・ ここへドラッグで収納' : isBox ? `収納対象：<b>${esc((BOX_ACCEPT[d.accept] || BOX_ACCEPT.any)[0])}</b> ・ 倉庫の品を Ctrl+クリックで収納／取り出し` : 'ここへドラッグで収納 ・ Esc / ✕ で閉じる'}</div>`;
  ui.root.appendChild(el);
  // position: last spot the player left it, else centred a bit above the middle
  const r = el.getBoundingClientRect();
  const x = w.x ?? (window.innerWidth - r.width) / 2, y = w.y ?? Math.max(60, (window.innerHeight - r.height) / 2 - 40);
  const place = (px, py) => {
    w.x = Math.max(4, Math.min(window.innerWidth - r.width - 4, px));
    w.y = Math.max(4, Math.min(window.innerHeight - r.height - 4, py));
    const Z = zoomOf(el); el.style.transform = `translate(${w.x / Z}px, ${w.y / Z}px)`;
  };
  place(x, y);
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-cwin-close]')) { e.stopPropagation(); closeContainer(ui); return; }
    if (e.target.closest('[data-cwin-sort]')) {   // stash box: re-pack its contents (sizes / contents untouched)
      e.stopPropagation();
      const r = sortStash(g, 'type');
      ui.sfx?.(r.ok ? 'zip' : 'uiClick');
      if (r.ok) ui.changed?.(); else ui.render();
    }
  });
  el.querySelector('[data-cwin-drag]').addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('[data-cwin-close], [data-cwin-sort]')) return;
    e.preventDefault();
    const sx = e.clientX - w.x, sy = e.clientY - w.y;
    const mv = (ev) => place(ev.clientX - sx, ev.clientY - sy);
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  });
}
