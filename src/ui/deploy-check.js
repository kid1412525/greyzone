// ============================================================
// GREYZONE — pre-deploy check ("出撃前の確認").
// Warns about worn armor / helmet / armored rig and about items still
// lying in the secure pouch (金庫). Resolves true (deploy) or false (back).
// Nothing to report → resolves true without showing a dialog.
// ============================================================
import { rarityColor } from '../rarity.js';
import { def } from '../items.js';
import { SLOT_LABEL, itemValue } from '../inventory.js';
import { capOf, repairQuote } from '../repair.js';
import { fmt, esc } from './inventory-ui.js';
import { itemIcon } from './icons.js';

/** Equipped protection a repair would improve (a cap lowered by old repairs alone does not count). */
export function wornGear(p) {
  return ['armor', 'helmet', 'rig'].map((slot) => ({ slot, item: p.equip[slot] }))
    .filter((r) => r.item && repairQuote(r.item))
    .map((r) => ({ ...r, dur: Math.max(0, Math.floor(r.item.dur)), cap: Math.round(capOf(r.item)) }));
}

export function deployCheck(p, { sfx = () => {}, scav = false } = {}) {
  const worn = scav ? [] : wornGear(p);   // scav runs leave the own armor at home, the pouch comes along
  const safe = [...(p.secure?.items || [])];
  if (!worn.length && !safe.length) return Promise.resolve(true);
  const row = (item, small, right, cls = '') => {
    const d = def(item);
    return `<div class="iz-row dc-row ${cls}" style="--tint:${rarityColor(d)}"><i class="iz-ico">${itemIcon(item)}</i>
      <span class="iz-name"><small>${esc(small)}</small><b>${esc(d.name)}${item.count > 1 ? ` ×${item.count}` : ''}</b></span>${right}</div>`;
  };
  const wornHTML = worn.length ? `<div class="dc-h">防具の耐久が削れている<em>WORN ARMOR</em></div><div class="iz-list">${worn.map((r) => {
    const pct = Math.min(100, Math.floor(r.dur / r.cap * 100));
    return row(r.item, SLOT_LABEL[r.slot] || r.slot, `<span class="dc-dur"><i><u style="width:${pct}%"></u></i><b>${r.dur} / ${r.cap}</b></span>`, pct < 40 ? 'dc-bad' : '');
  }).join('')}</div>` : '';
  const safeHTML = safe.length ? `<div class="dc-h">金庫（セキュアポーチ）に物が入っている<em>SECURE POUCH</em></div><div class="iz-list">${safe.map((it) => row(it, '金庫の中', `<span class="iz-val">価値 ₵ ${fmt(itemValue(it))}</span>`)).join('')}</div>` : '';
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gz-modal-wrap';
    wrap.innerHTML = `<div class="gz-modal iz-modal dc-modal">
      <div class="gz-modal-title">出撃前の確認<em>CHECK</em></div>
      <div class="dc-body">${wornHTML}${safeHTML}</div>
      <div class="gz-modal-btns">
        <button class="gz-btn" data-a="cancel">戻る / BACK</button>
        <button class="gz-btn gz-btn-primary" data-a="ok">このまま出撃 / DEPLOY</button>
      </div></div>`;
    const done = (v) => { window.removeEventListener('keydown', onKey, true); wrap.remove(); sfx('uiClick'); resolve(v); };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(false); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); done(document.activeElement?.dataset?.a !== 'cancel'); }
    };
    wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    wrap.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a) done(a === 'ok'); else if (e.target === wrap) done(false);
    });
    window.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    wrap.querySelector('[data-a="ok"]').focus();
  });
}
