// ============================================================
// GREYZONE — pre-deploy check ("出撃前の確認").
// Warns about worn armor / helmet / armored rig and about items still
// lying in the secure pouch (金庫). Worn pieces can be repaired right here, one by one
// or all together (same price and same loss of maximum durability as at the 修理台).
// Resolves true (deploy) or false (back).
// Nothing to report → resolves true without showing a dialog.
// ============================================================
import { rarityColor } from '../rarity.js';
import { def } from '../items.js';
import { SLOT_LABEL, itemValue } from '../inventory.js';
import { capOf, repairQuote, repairItem, benchLv } from '../repair.js';
import { fmt, esc } from './inventory-ui.js';
import { itemIcon } from './icons.js';

/** Equipped protection a repair would improve (a cap lowered by old repairs alone does not count, nor a scratch so small that the repair would take it from the maximum again). */
export function wornGear(p) {
  const lv = benchLv(p) || 1;
  return ['armor', 'helmet', 'rig'].map((slot) => ({ slot, item: p.equip[slot] }))
    .map((r) => ({ ...r, q: r.item ? repairQuote(r.item, lv) : null })).filter((r) => r.q && r.q.to > r.item.dur)
    .map((r) => ({ ...r, dur: Math.max(0, Math.floor(r.item.dur)), cap: Math.round(capOf(r.item)) }));
}

export function deployCheck(p, { sfx = () => {}, scav = false, onRepair = () => {} } = {}) {
  const first = scav ? [] : wornGear(p);   // scav runs leave the own armor at home, the pouch comes along
  const safe = [...(p.secure?.items || [])];
  if (!first.length && !safe.length) return Promise.resolve(true);
  const row = (item, small, right, cls = '') => {
    const d = def(item);
    return `<div class="iz-row dc-row ${cls}" style="--tint:${rarityColor(d)}"><i class="iz-ico">${itemIcon(item)}</i>
      <span class="iz-name"><small>${esc(small)}</small><b>${esc(d.name)}${item.count > 1 ? ` ×${item.count}` : ''}</b></span>${right}</div>`;
  };
  const fixed = new Map();   // slot → what the repair did, so the row stays and shows the result
  const wornHTML = () => {
    if (!first.length) return '';
    const worn = wornGear(p), lv = benchLv(p), money = p.money || 0, total = worn.reduce((a, r) => a + r.q.cost, 0);
    const rows = first.map(({ slot }) => {
      const r = worn.find((w) => w.slot === slot), f = fixed.get(slot);
      if (!r) return f ? row(f.item, SLOT_LABEL[slot] || slot, `<span class="dc-dur"><i><u style="width:100%"></u></i><b>${f.to} / ${f.to}</b></span><span class="dc-done">✔ 修理済み</span>`, 'dc-ok') : '';
      const pct = Math.min(100, Math.floor(r.dur / r.cap * 100));
      return row(r.item, SLOT_LABEL[slot] || slot, `<span class="dc-dur"><i><u style="width:${pct}%"></u></i><b>${r.dur} / ${r.cap}</b></span><button class="gz-btn dc-fix" data-fix="${slot}" title="修理後の耐久 ${r.q.to} / ${r.q.to}${r.q.loss ? `（最大 −${r.q.loss}）` : ''}" ${lv && money >= r.q.cost ? '' : 'disabled'}>修理 ₵ ${fmt(r.q.cost)}</button>`, pct < 40 ? 'dc-bad' : '');
    }).join('');
    const loss = worn.reduce((a, r) => a + r.q.loss, 0);
    const note = !lv ? '拠点に修理台を建てると、ここで修理できる' : money < total ? `資金が ₵ ${fmt(total - money)} 足りない` : loss ? `修理すると最大耐久が合計 ${loss} 減る` : '最大耐久は減らない';
    const all = worn.length ? `<div class="dc-all"><span class="${!lv || money < total ? 'dc-no' : ''}">${note}</span><button class="gz-btn gz-btn-primary" data-fix="all" ${lv && money >= total ? '' : 'disabled'}>まとめて修理 ₵ ${fmt(total)}</button></div>` : '<div class="dc-all"><span>防具はすべて直っている</span></div>';
    return `<div class="dc-h">${worn.length ? '防具の耐久が削れている' : '防具を修理した'}<em>${worn.length ? 'WORN ARMOR' : 'REPAIRED'}</em></div><div class="iz-list">${rows}</div>${all}`;
  };
  const safeHTML = safe.length ? `<div class="dc-h">金庫（セキュアポーチ）に物が入っている<em>SECURE POUCH</em></div><div class="iz-list">${safe.map((it) => row(it, '金庫の中', `<span class="iz-val">価値 ₵ ${fmt(itemValue(it))}</span>`)).join('')}</div>` : '';
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gz-modal-wrap';
    wrap.innerHTML = `<div class="gz-modal iz-modal dc-modal">
      <div class="gz-modal-title">出撃前の確認<em>CHECK</em></div>
      <div class="dc-body"><div data-worn>${wornHTML()}</div>${safeHTML}</div>
      <div class="gz-modal-btns">
        <button class="gz-btn" data-a="cancel">戻る / BACK</button>
        <button class="gz-btn gz-btn-primary" data-a="ok">このまま出撃 / DEPLOY</button>
      </div></div>`;
    const done = (v) => { window.removeEventListener('keydown', onKey, true); wrap.remove(); sfx('uiClick'); resolve(v); };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(false); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); if (document.activeElement?.dataset?.fix) { fix(document.activeElement.dataset.fix); return; } done(document.activeElement?.dataset?.a !== 'cancel'); }
    };
    const fix = (which) => {
      let n = 0;
      for (const r of wornGear(p)) { if (which !== 'all' && r.slot !== which) continue; const q = repairItem(p, r.item); if (!q.error) { fixed.set(r.slot, { item: r.item, to: q.to }); n++; } }
      if (!n) return;
      sfx('buy'); onRepair();
      wrap.querySelector('[data-worn]').innerHTML = wornHTML();
      const ok = wrap.querySelector('[data-a="ok"]'); if (!wornGear(p).length && !safe.length) ok.textContent = '出撃 / DEPLOY';
      ok.focus();
    };
    wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    wrap.addEventListener('click', (e) => {
      const f = e.target.closest('[data-fix]'); if (f) { if (!f.disabled) fix(f.dataset.fix); return; }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a) done(a === 'ok'); else if (e.target === wrap) done(false);
    });
    window.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    wrap.querySelector('[data-a="ok"]').focus();
  });
}
