// Equipment slot picker: click a loadout slot → choose a replacement from the stash or buy one from the trader.
// Reuses the melee picker styling (.gz-mp-*). Mounted by InventoryUI.openEquipPick(slot).
import { purchase, buyRoom, limitText } from '../econ-funds.js';
import { CALIBERS, ITEMS, def } from '../items.js';
import { newItem, slotAccepts, SLOT_LABEL } from '../inventory.js';
import { itemIcon } from './icons.js';
import { playerLevel } from '../progress.js';
import { rarityOf, rarityTagHTML } from '../rarity.js';
import { wstats, modCount, MOD_SLOTS, MOD_SLOT_LABEL } from '../mods.js';
import { stats5 } from '../weapon-stats.js';   // five player-facing weapon stats
import { toast } from './inventory-ui.js';
import { rarityColor } from '../rarity.js';
import { stashGrids } from '../stash-box.js';   // items in stash boxes are listed too

const SLOT_EN = { primary: 'PRIMARY', secondary: 'SIDEARM', helmet: 'HEAD', armor: 'BODY ARMOR', rig: 'RIG', backpack: 'BACKPACK' };
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
import { bestOffer, recordTrade, tradersFor, TRADER } from '../traders.js';   // cheapest trader at current loyalty
const pct = (v) => `${Math.round(v * 100)}%`;

/** Short stat line for an item def (+ live state for an owned item). */
function statLine(d, it) {
  const s = [];
  const spd = (v) => (v ? `移動 ${v > 0 ? '+' : '−'}${pct(Math.abs(v))}` : '');
  switch (d.type) {
    case 'weapon': {
      const w = it ? wstats(it) : d;
      s.push(d.caliber ? `口径 ${CALIBERS[d.caliber] || d.caliber}` : '', w.rpm ? `${w.rpm} RPM` : '', w.mag ? `装弾 ${w.mag}` : '', '');
      { const st = stats5(wstats(it || { id: Object.keys(ITEMS).find((k) => ITEMS[k] === d), mods: {} })); if (st) s.push(`ダメージ/射程 ${st.power}`, `コントロール ${st.control}`, `操作速度 ${st.handling}`, `安定性 ${st.stability}`, `腰撃ち ${st.hip}`); }
      if (it) s.push(`装填 ${it.loaded || 0}/${w.mag || 0}`);   // attachments get their own chip row (modsHTML)
      break;
    }
    case 'armor': case 'helmet':
      s.push(`Lv${rarityOf(d) + 1}`, `耐久 ${it ? `${Math.round(it.dur ?? d.maxDur)}/${it.cap ?? d.maxDur}` : (d.maxDur ?? '—')}`, spd(d.speed));
      break;
    case 'rig': case 'backpack':
      s.push(d.armorClass ? `防弾リグ Lv${rarityOf(d) + 1}（アーマー未装着時に胸・腹を防護）` : '', d.pouches ? `容量 ${d.pouches.reduce((n, q) => n + q[2] * q[3], 0)}マス（${d.pouches.length}ポーチ）` : `容量 ${d.gw}×${d.gh}`, spd(d.speed));
      if (it?.grid?.items?.length) s.push(`中身 ${it.grid.items.length}点`);
      break;
  }
  s.push(`サイズ ${d.w}×${d.h}`);
  return s.filter(Boolean).join(' · ');
}

/** Attached parts of an owned weapon: count tag + one chip (icon + short name) per filled slot. */
function modsHTML(it) {
  const n = it && def(it)?.type === 'weapon' ? modCount(it) : 0;
  if (!n) return '';
  const chips = MOD_SLOTS.filter((s) => it.mods?.[s]).map((s) => {
    const m = it.mods[s], md = def(m);
    return `<span class="gz-ep-mod" title="${esc(MOD_SLOT_LABEL[s])}：${esc(md.name)}"><span class="gz-ep-mod-ico">${itemIcon(m)}</span>${esc(md.short || md.name)}</span>`;
  }).join('');
  return `<div class="gz-ep-mods"><span class="gz-ep-modn">⚙ アタッチメント ${n}</span>${chips}</div>`;
}

function row(d, it, btn, cls = '', id = null) {
  const mods = modsHTML(it);
  return `<div class="gz-mp-row gz-ep-row${cls}${mods ? ' gz-ep-modded' : ''}" style="--tint:${rarityColor(d)}">
    <div class="gz-mp-ico">${itemIcon(it || d)}${mods ? `<span class="gz-ep-badge">⚙${modCount(it)}</span>` : ''}</div>
    <div class="gz-mp-name"><b>${esc(d.name)} ${it || id ? rarityTagHTML(it || { id }) : ''}</b>${mods}<span>${esc(statLine(d, it))}</span>${d.desc ? `<small>${esc(d.desc)}</small>` : ''}</div>
    <div class="gz-mp-btn">${btn}</div></div>`;
}

/**
 * Open the picker for `slot`.
 * @param {import('./inventory-ui.js').InventoryUI} ui
 */
export function openEquipPick(ui, slot) {
  closeEquipPick(ui);
  const p = ui.profile;
  const el = document.createElement('div');
  el.className = 'gz-mp-wrap gz-ep-wrap';
  ui.equipPick = el;
  let tab = 'stash';

  const render = () => {
    const cur = p.equip[slot];
    const lv = playerLevel(p);
    const owned = stashGrids(p).flatMap((g) => g.items).filter((it) => slotAccepts(slot, it))   // + stash boxes (stash-box.js)
      .sort((a, b) => (def(b).price || 0) - (def(a).price || 0));
    const shop = Object.entries(ITEMS)
      .filter(([id, d]) => !d.noTrade && !d.bossOnly && d.price > 0 && tradersFor(id).length && slotAccepts(slot, { id }))
      .map(([id, d]) => [id, d, bestOffer(id, p)])
      .sort((a, b) => a[2].unit - b[2].unit);

    const curHTML = cur
      ? row(def(cur), cur, '<button data-ep-off>外して倉庫へ</button>', ' gz-cur')
      : `<div class="gz-ep-none">現在：未装備</div>`;
    let list;
    if (tab === 'stash') {
      list = owned.length
        ? owned.map((it) => row(def(it), it, `<button data-ep-eq="${it.uid}">装備</button>`)).join('')
        : '<div class="gz-ep-empty">倉庫にこの枠で使えるものがない — 「購入」タブから買える</div>';
    } else {
      list = shop.map(([id, d, o]) => {
        const price = o.unit, locked = o.locked;
        const btn = locked ? `<button disabled title="${esc(TRADER[o.tid].name)}">${esc(o.label)} 解放</button>`
          : `<button data-ep-buy="${id}" ${p.money < price ? 'disabled' : ''}>購入して装備<br><small>₵ ${fmt(price)} · ${esc(TRADER[o.tid].short)}</small></button>`;
        return row(d, null, btn, locked ? ' gz-locked' : '', id);
      }).join('');
    }
    el.innerHTML = `<div class="gz-mp gz-ep">
      <div class="gz-mp-h">${esc(SLOT_LABEL[slot] || slot)}<em>${SLOT_EN[slot] || ''} — 倉庫から選ぶ / 購入してそのまま装備</em><span class="gz-ep-money">₵ ${fmt(p.money)}</span><button data-ep-close>✕</button></div>
      <div class="gz-ep-cur">${curHTML}</div>
      <div class="gz-ep-tabs">
        <button class="${tab === 'stash' ? 'gz-active' : ''}" data-ep-tab="stash">倉庫から<em>FROM STASH · ${owned.length}</em></button>
        <button class="${tab === 'shop' ? 'gz-active' : ''}" data-ep-tab="shop">購入<em>BUY · ${shop.length}</em></button>
      </div>
      <div class="gz-mp-list">${list}</div></div>`;
  };

  /** Put the currently equipped item back into the stash. Returns false if there's no room. */
  const stowCurrent = () => {
    const cur = p.equip[slot];
    if (!cur) return true;
    p.equip[slot] = null;
    if (p.stash.autoAdd(cur)) return true;
    p.equip[slot] = cur;
    return false;
  };

  const after = (msg) => {
    ui.sfx(slot === 'backpack' || slot === 'rig' ? 'zip' : 'itemDrop');
    if (msg) toast(msg, 'good');
    ui.changed();
    render();
  };

  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('[data-ep-close]')) { closeEquipPick(ui); return; }
    const t = e.target.closest('[data-ep-tab]');
    if (t) { tab = t.dataset.epTab; ui.sfx('uiClick'); render(); return; }
    if (e.target.closest('[data-ep-off]')) {
      if (!stowCurrent()) { toast('倉庫に空きがない', 'warn'); return; }
      after('倉庫に戻した');
      return;
    }
    const eq = e.target.closest('[data-ep-eq]');
    if (eq) {
      const src = stashGrids(p).find((g) => g.items.some((o) => o.uid === eq.dataset.epEq));   // stash or a stash box
      const it = src?.items.find((o) => o.uid === eq.dataset.epEq);
      if (!it) return;
      src.remove(it);
      if (!stowCurrent()) { src.items.push(it); toast('倉庫に空きがない（入れ替え不可）', 'warn'); return; }
      p.equip[slot] = it; it.rot = false;
      after(`${def(it).name} を装備`);
      closeEquipPick(ui);
      return;
    }
    const b = e.target.closest('[data-ep-buy]');
    if (b && !b.disabled) {
      const id = b.dataset.epBuy, d = ITEMS[id], o = bestOffer(id, p), price = o?.unit ?? Infinity;
      if (!o || o.locked) { toast(o?.lockLv ? `レベル${d.minLv}で購入可能になる` : `${o ? TRADER[o.tid].name : '商人'} の信頼度が足りない`, 'warn'); return; }
      if (p.money < price) { toast('資金が足りない', 'warn'); return; }
      if (buyRoom(p, id) < 1) { toast(limitText(id), 'warn'); return; }
      if (!stowCurrent()) { toast('倉庫に空きがない（今の装備を戻せない）', 'warn'); return; }
      const it = newItem(id);
      if (d.type === 'weapon') it.loaded = 0;   // a bought gun arrives empty (same as the trader): ammo is bought and loaded separately
      purchase(p, { id, cost: price, tid: o.tid });
      p.equip[slot] = it; it.rot = false;
      ui.sfx('buy');
      after(`${d.name} を購入・装備  −₵ ${fmt(price)}${d.type === 'weapon' ? '（弾は入っていない）' : ''}`);
      closeEquipPick(ui);
    }
  });

  render();
  document.body.appendChild(el);
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeEquipPick(ui); } };
  window.addEventListener('keydown', onKey, true);
  el._off = () => window.removeEventListener('keydown', onKey, true);
}

export function closeEquipPick(ui) { ui.equipPick?._off?.(); ui.equipPick?.remove(); ui.equipPick = null; }
