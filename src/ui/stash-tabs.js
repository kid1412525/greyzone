// ============================================================
// GREYZONE — stash tab rail (倉庫タブ): a narrow column of square tabs on the left edge of
// the 倉庫 STASH panel. Tab 1 = the main stash, then one tab per storage box (stash-box.js)
// lying in the stash. Clicking a tab shows that grid in the big stash area (same cell size);
// the grid is registered under the usual 'stash' key so drag & drop, tooltips, search /
// filter / sort (stash-tools.js) all work on whatever is shown. Dropping an item on a tab
// stores it into that box (or back into the main stash) with the normal nesting rules.
// State: ui._sbTab = uid of the shown box (null = main stash), kept across re-renders.
// ============================================================
import { def } from '../items.js';
import { uiNew, moneyShort } from './theme.js';
import { itemIcon } from './icons.js';
import { BOX_ACCEPT, isBox, usedCells, installedBoxes, boxSlots, slotsAt, BOX_SLOTS, installBox, uninstallBox } from '../stash-box.js';
import { closeContainer } from './case-view.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');
/** Installed boxes (設置スロット, profile.boxes) in slot order. */
export const stashBoxes = (p) => installedBoxes(p);

/** The box currently shown (null = main stash). Falls back to the main stash if it's gone. */
export function shownBox(ui) {
  if (!ui?._sbTab || ui.mode !== 'stash') return null;
  const b = stashBoxes(ui.profile).find((o) => o.uid === ui._sbTab);
  if (!b) ui._sbTab = null;
  return b || null;
}

/** Grid shown in the stash area (box grid or the main stash). */
export const shownStashGrid = (ui) => shownBox(ui)?.grid || ui.profile.stash;

/** Is `g` the grid of a box stored in the stash? */
export const isStashBoxGrid = (p, g) => !!g && stashBoxes(p).some((o) => o.grid === g);

/** Extra cell-widths the rail takes (for InventoryUI.computeCell). */
export const railCells = (ui) => (ui?.mode === 'stash' ? 1.1 : 0);

/** Switch the stash area to a box (or null → main stash). */
export function showStashTab(ui, box) {
  const uid = box && isBox(box) ? box.uid : null;
  if (ui._sbTab === uid) return false;
  ui._sbTab = uid;
  if (ui.sf) ui.sf.undo = null;   // undo snapshot belongs to the grid that was sorted
  if (uid && ui._cwin?.item?.uid === uid) ui._cwin = null;   // same box open in the popup → close it
  ui.hideMenu?.();
  ui.hideTip?.();
  ui.sfx?.('zip');
  ui.render();
  return true;
}

const MAIN_ICON = `<svg class="gz-svg" viewBox="0 0 50 50" xmlns="http://www.w3.org/2000/svg">
  <rect x="7" y="6" width="36" height="38" rx="2" fill="none" stroke="currentColor" stroke-width="3"/>
  <path d="M7 19 h36 M7 31.5 h36" stroke="currentColor" stroke-width="3"/>
  <rect x="12" y="11" width="9" height="6" fill="currentColor" opacity="0.7"/><rect x="24" y="12.5" width="14" height="4.5" fill="currentColor" opacity="0.45"/>
  <rect x="12" y="23" width="16" height="6.5" fill="currentColor" opacity="0.55"/><rect x="31" y="24" width="7" height="5.5" fill="currentColor" opacity="0.7"/>
  <rect x="12" y="35.5" width="11" height="6" fill="currentColor" opacity="0.6"/><rect x="26" y="35.5" width="12" height="6" fill="currentColor" opacity="0.4"/>
</svg>`;

function tabHTML({ uid, icon, short, tip, frac, on, main }) {
  return `<button class="gz-sbt${on ? ' gz-on' : ''}${main ? ' gz-sbt-main' : ''}" data-sbtab="${uid}" title="${esc(tip)}">
    <span class="gz-sbt-ico">${icon}</span><b>${esc(short)}</b>
    <i class="gz-sbt-fill${frac >= 0.999 ? ' gz-full' : ''}"><i style="width:${Math.round(Math.min(1, frac) * 100)}%"></i></i></button>`;
}

/** The whole 倉庫 STASH panel (rail + header + tools + grid). `panel` / `toolsHTML` come from InventoryUI. */
export function stashPanelHTML(ui, panel, toolsHTML) {
  const p = ui.profile, boxes = ui.mode === 'stash' ? stashBoxes(p) : [], box = shownBox(ui);
  const g = box ? box.grid : p.stash;
  const stashCells = p.stash.w * p.stash.h;
  const stashUsed = p.stash.items.reduce((s, it) => { const d = def(it); return s + (it.rot ? d.h * d.w : d.w * d.h); }, 0);
  let rail = '';
  if (ui.mode === 'stash') {
    const tabs = [tabHTML({ uid: '', icon: MAIN_ICON, short: '倉庫', tip: `倉庫 STASH — ${stashUsed} / ${stashCells}マス`, frac: stashUsed / stashCells, on: !box, main: true })];
    for (const b of boxes) {
      const d = def(b), cap = d.gw * d.gh, u = usedCells(b.grid);
      tabs.push(tabHTML({ uid: b.uid, icon: itemIcon(b), short: d.short || d.name, tip: `${d.name} — ${u} / ${cap}マス（${(BOX_ACCEPT[d.accept] || BOX_ACCEPT.any)[0]}）・右クリックで取り外し`, frac: u / cap, on: box === b }));
    }
    const slots = boxSlots(p), lv = p.base?.lv?.stash || 0;
    for (let i = boxes.length; i < slots; i++) tabs.push(`<div class="gz-sbt gz-sbt-empty" data-sbslot="${i}" title="空きスロット — 倉庫の拡張ボックスをここへドラッグ（またはダブルクリック）で設置"><span class="gz-sbt-ico">＋</span><b>空き</b></div>`);
    for (let i = slots; i < BOX_SLOTS[BOX_SLOTS.length - 1]; i++) {
      const need = BOX_SLOTS.findIndex((n) => n > i);
      tabs.push(`<div class="gz-sbt gz-sbt-lock" title="倉庫レベル ${need + 1} で解放"><span class="gz-sbt-ico">🔒</span><b>Lv${need + 1}</b></div>`);
    }
    rail = `<nav class="gz-sbt-rail" data-scroll="sbtrail">${tabs.join('')}</nav>`;
  }
  let head = '';
  if (box) {
    const d = def(box), cap = d.gw * d.gh, u = usedCells(box.grid);
    head = `<div class="gz-sbt-head">
      <span class="gz-sbt-hico">${itemIcon(box)}</span>
      <div class="gz-sbt-ht"><b>${esc(d.name)}</b><em>${esc(d.en || 'STORAGE BOX')}</em></div>
      <div class="gz-sbt-hm"><span>収納対象<em>ACCEPTS</em></span><b>${esc((BOX_ACCEPT[d.accept] || BOX_ACCEPT.any)[0])}</b></div>
      <div class="gz-sbt-hm"><span>使用<em>USED</em></span><b>${u} / ${cap}マス</b></div>
      <button class="gz-sbt-back" data-sbtab="" title="倉庫に戻る">倉庫へ<em>BACK</em></button>
    </div>`;
  }
  head = '';   // layout stays identical to the main stash: box info lives in the panel header line instead
  const body = `<div class="gz-sbt-wrap">${rail}<div class="gz-sbt-body" style="--mainw:${p.stash.w}">${head}${toolsHTML}<div class="gz-scroll" data-scroll="stash${box ? '-' + box.uid : ''}">${ui.gridHTML('stash', g)}</div></div></div>`;
  const extra = box
    ? `${esc((BOX_ACCEPT[def(box).accept] || BOX_ACCEPT.any)[0])} · ${usedCells(box.grid)} / ${def(box).gw * def(box).gh}マス · ₵ ${fmt(g.value())}`
    : uiNew() ? `<span title="倉庫の品の購入額の合計 ₵ ${fmt(p.stash.value())}">${p.stash.items.length}点・購入額 ${moneyShort(p.stash.value())}</span>` : `${p.stash.items.length} ITEMS · ₵ ${fmt(p.stash.value())}`;
  return panel(box ? `倉庫 — ${esc(def(box).short)}` : '倉庫', box ? 'STASH · BOX' : 'STASH', body, { extra, cls: `gz-panel-stash${rail ? ' gz-has-rail' : ''}` });
}

/** Root click delegation: tab clicks. Returns true when handled. */
export function handleStashTabClick(e, ui) {
  const t = e.target.closest('[data-sbtab]');
  if (!t || !ui.root.contains(t)) return false;
  const uid = t.dataset.sbtab;
  const box = uid ? stashBoxes(ui.profile).find((o) => o.uid === uid) : null;
  if (!showStashTab(ui, box)) ui.sfx?.('uiClick');
  return true;
}

/** Drag target for a tab under the pointer ({kind:'into'} like dropping on a bag), else null. */
export function stashTabTarget(ui, el, it) {
  if (isBox(it) && el.closest?.('.gz-sbt-rail')) {   // a box dragged onto the rail → install it
    const s = el.closest('.gz-sbt') || el.closest('.gz-sbt-rail');
    const inst = installedBoxes(ui.profile);
    if (inst.includes(it)) return { kind: 'noop', valid: true, rect: s.getBoundingClientRect(), label: '' };
    return { kind: 'install', valid: inst.length < boxSlots(ui.profile), rect: s.getBoundingClientRect(), label: inst.length < boxSlots(ui.profile) ? '設置 INSTALL' : 'スロットが満杯' };
  }
  const t = el.closest('[data-sbtab]');
  if (!t || !t.closest('.gz-sbt-rail')) return null;
  const p = ui.profile, uid = t.dataset.sbtab;
  const rect = t.getBoundingClientRect();
  const box = uid ? stashBoxes(p).find((o) => o.uid === uid) : null;
  const grid = box ? box.grid : p.stash;
  const from = ui.drag?.from;
  if (it === box || from?.grid === grid) return { kind: 'noop', valid: true, rect, label: '' };
  const ok = ui.allowedIn(grid, it) && ui.canAdd(grid, it);
  return { kind: 'into', target: box || { grid }, valid: ok, rect, label: box ? `${def(box).short}へ INTO BOX` : '倉庫へ TO STASH' };
}

/** Double-click on a box in the stash: install it into a free slot and show it. Returns true when handled. */
export function openBoxTab(ui, it, toast) {
  const p = ui.profile;
  if (ui.mode !== 'stash' || !isBox(it)) return false;
  if (installedBoxes(p).includes(it)) { showStashTab(ui, it); return true; }
  if (!p.stash.items.includes(it)) return false;
  if (installedBoxes(p).length >= boxSlots(p)) { toast?.(`設置スロットが満杯（${boxSlots(p)}枠）— 倉庫レベルを上げると増える`, 'warn'); ui.sfx?.('uiClick'); return true; }
  if (ui._cwin) closeContainer(ui);
  p.stash.remove(it);
  if (!installBox(p, it)) { p.stash.items.push(it); return true; }
  toast?.(`${def(it).name} を設置した`, 'good');
  ui._sbTab = null; showStashTab(ui, it); ui.changed?.();
  return true;
}

/** Take an installed box out of its slot (contents stay inside). */
export function removeBoxFromSlot(ui, box, toast) {
  const p = ui.profile;
  if (!uninstallBox(p, box)) { toast?.('倉庫に空きがないため取り外せない', 'warn'); return false; }
  if (ui._sbTab === box.uid) ui._sbTab = null;
  ui.sfx?.('zip'); toast?.(`${def(box).name} を取り外して倉庫へ移した`, 'info');
  ui.changed?.(); ui.render();
  return true;
}
