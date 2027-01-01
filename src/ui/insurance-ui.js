// ============================================================
// GREYZONE — pre-deploy insurance dialog ("保険加入").
// Resolves true (deploy, fee charged & policy stored) or false.
// ============================================================
import { rarityColor } from '../rarity.js';
import { def } from '../items.js';
import { SLOT_LABEL } from '../inventory.js';
import { ensureIns, insTerms, insTermsFor, insurableSlots, buyPolicy } from '../insurance.js';
import { fmt, esc, toast } from './inventory-ui.js';
import { itemIcon } from './icons.js';

export function insuranceDialog(p, { sfx = () => {}, sub = '', reserve = 0 } = {}) {   // reserve: 出撃開始時に引かれるほかの費用（残しておく）
  const ins = ensureIns(p);
  const rows = insurableSlots(p);
  if (!rows.length) { ins.policy = null; return Promise.resolve(true); }
  const T = insTerms(p);
  const sel = new Set(rows.filter((r) => ins.auto[r.slot]).map((r) => r.slot));
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gz-modal-wrap';
    wrap.innerHTML = `<div class="gz-modal iz-modal">
      <div class="gz-modal-title">出撃準備 — 保険加入<em>INSURANCE</em></div>
      <div class="iz-terms"><span>保険料 <b>${+(T.fee * 100).toFixed(1)}%</b></span><span>返却率 <b>${Math.round(T.chance * 100)}%</b></span><span>返却 <b>${T.delay ? `${T.delay}出撃後` : '即時'}</b></span>
        <button class="gz-btn iz-all" data-iz-all>全部保険 / ALL</button></div>
      <div class="iz-list">${rows.map((r) => {
        const d = def(r.item);
        return `<label class="iz-row" data-iz-row="${r.slot}" style="--tint:${rarityColor(d)}">
          <input type="checkbox" data-iz="${r.slot}" ${sel.has(r.slot) ? 'checked' : ''}><span class="iz-box"></span>
          <i class="iz-ico">${itemIcon(r.item)}</i>
          <span class="iz-name"><small>${esc(SLOT_LABEL[r.slot] || r.slot)}</small><b>${esc(d.name)}</b>${(M => (M.master ? `<small class="gz-mc-title">MASTER CUSTOM: 保険料 ${M.fee * 100}%・返却率 ${Math.round(M.chance * 100)}%・${M.delay}出撃後</small>` : ''))(insTermsFor(p, r.item))}</span>
          <span class="iz-val">価値 ₵ ${fmt(r.value)}</span>
          <span class="iz-fee">₵ ${fmt(r.fee)}</span></label>`;
      }).join('')}</div>
      <div class="gz-modal-sub iz-note">死亡・行方不明で失った保険品は、確率で拠点の受取ボックスへ戻る（脱出できた時、自分で捨てた物は戻らない）。装着アタッチメントも一緒に戻るが、装填弾とバッグ／リグの中身は戻らない。保険は今回の出撃のみ有効。${sub ? `<br>${esc(sub)}` : ''}</div>
      <div class="iz-total"><span>保険料合計<em>TOTAL</em></span><b data-iz-total></b><small data-iz-money></small></div>
      <div class="gz-modal-btns">
        <button class="gz-btn" data-a="cancel">取消 / CANCEL</button>
        <button class="gz-btn gz-btn-primary" data-a="ok"></button>
      </div></div>`;
    const okBtn = wrap.querySelector('[data-a="ok"]');
    const total = () => rows.filter((r) => sel.has(r.slot)).reduce((s, r) => s + r.fee, 0);
    const update = () => {
      const t = total();
      wrap.querySelector('[data-iz-total]').textContent = `₵ ${fmt(t)}`;
      const short = t + reserve - p.money;
      wrap.querySelector('[data-iz-money]').textContent = `資金 ₵ ${fmt(p.money)}${reserve ? ` ・ 出撃開始時の費用 ₵ ${fmt(reserve)}` : ''}${t && short > 0 ? ` ・ ₵ ${fmt(short)} 足りない` : ` ・ 出撃後 ₵ ${fmt(p.money - t - reserve)}`}`;
      wrap.querySelector('.iz-total').classList.toggle('iz-poor', !!t && short > 0);
      okBtn.textContent = t ? `出撃 / DEPLOY  −₵ ${fmt(t)}` : '保険なしで出撃 / DEPLOY';
      wrap.querySelectorAll('[data-iz-row]').forEach((el) => el.classList.toggle('iz-on', sel.has(el.dataset.izRow)));
      wrap.querySelector('[data-iz-all]').textContent = sel.size === rows.length ? '全部解除 / NONE' : '全部保険 / ALL';
    };
    const done = (v) => { window.removeEventListener('keydown', onKey, true); wrap.remove(); resolve(v); };
    const confirm = () => {
      if (total() && total() + reserve > p.money) { toast(`資金が ₵ ${fmt(total() + reserve - p.money)} 足りない。保険を減らす`, 'warn'); sfx('uiClick'); return; }
      const fee = buyPolicy(p, [...sel]);
      if (fee < 0) { toast('資金が足りない', 'warn'); sfx('uiClick'); return; }
      if (fee > 0) { sfx('buy'); toast(`${sel.size} 点に保険をかけた  −₵ ${fmt(fee)}`, 'good'); }
      done(true);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(false); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); confirm(); }
    };
    wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    wrap.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-iz]');
      if (!cb) return;
      if (cb.checked) sel.add(cb.dataset.iz); else sel.delete(cb.dataset.iz);
      sfx('uiClick'); update();
    });
    wrap.addEventListener('click', (e) => {
      if (e.target.closest('[data-iz-all]')) {
        const all = sel.size !== rows.length;
        sel.clear(); if (all) rows.forEach((r) => sel.add(r.slot));
        wrap.querySelectorAll('[data-iz]').forEach((cb) => { cb.checked = sel.has(cb.dataset.iz); });
        sfx('uiClick'); update(); return;
      }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'ok') confirm();
      else if (a === 'cancel' || e.target === wrap) { sfx('uiClick'); done(false); }
    });
    window.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    update();
    okBtn.focus();
  });
}
