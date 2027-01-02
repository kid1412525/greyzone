// ============================================================
// GREYZONE — the screen of the 討伐工房 (src/boss-forge.js). Opened from the boss raid box of the deploy dialog and from the workbench.
// ============================================================
import { ITEMS } from '../items.js';
import { SKINS, skinSwatch } from '../skins.js';
import { DECOR_BY_ID, DECOR_SLOTS } from '../hideout-decor.js';
import { FORGE, forgeState, forge, nameOf, needName, have } from '../boss-forge.js';
import { itemIcon } from './icons.js';
import { ICON as DECOR_ICON } from './decor-ui.js';
import { esc, toast, uiConfirm, BIG_SPEND, isRare } from './inventory-ui.js';

const GROUPS = [['part', '専用パーツ', 'PARTS', '完成品は受取ボックスに届く · 何度でも作れる'], ['item', '専用武器', 'WEAPONS', '完成品は受取ボックスに届く · 同じ塗装も使えるようになる'], ['skin', '専用の塗装', 'FINISHES', 'すべての銃に塗れる'], ['decor', '拠点の飾り', 'HIDEOUT', '作ると拠点に置かれる']];
const pic = (r) => (r.part ? `<i class="gun">${itemIcon({ id: r.part })}</i>` : r.item ? `<i class="gun">${itemIcon({ id: r.item, skin: ITEMS[r.item].skin })}</i>` : r.skin ? `<i class="sw" style="background-image:url(${skinSwatch(r.skin)})"></i>` : `<i class="de">${DECOR_ICON?.[r.decor] || ''}</i>`);
const text = (r) => (r.item || r.part ? ITEMS[r.item || r.part].desc : r.skin ? SKINS[r.skin].desc : `${DECOR_BY_ID[r.decor].blurb}（${DECOR_SLOTS[DECOR_BY_ID[r.decor].slot].jp}）`);

export function openForge(game, hideout = game?.hideout) {
  const p = game?.profile || hideout?.profile; if (!p) return;
  const w = document.createElement('div'); w.className = 'gz-modal-wrap gz-forge-wrap';
  const card = (r) => { const s = forgeState(p, r);
    return `<article class="gz-forge-c${s.own ? ' own' : s.ok ? ' ok' : ''}">${pic(r)}<div><b>${esc(nameOf(r))}</b><p>${esc(text(r))}</p>
      ${r.cost ? `<p>製作費 ₵${r.cost.toLocaleString('ja-JP')}</p>` : ''}
      <ul>${s.need.map((n) => `<li class="${n.have >= n.n ? 'y' : 'n'}">${n.id === 'relic' ? '' : `<i>${itemIcon({ id: n.id })}</i>`}<span>${esc(needName(n.id))}</span><u>${Math.min(n.have, 99)} / ${n.n}</u></li>`).join('')}</ul></div>
      <button class="gz-btn${s.ok ? ' gz-btn-primary' : ''}" data-fg="${r.id}" ${s.ok ? '' : 'disabled'}>${s.own ? '製作済み' : s.ok ? '製作する' : s.short ? '資金不足' : '素材不足'}</button></article>`; };
  const draw = () => { const top = w.querySelector('.gz-forge-b')?.scrollTop || 0;
    w.innerHTML = `<div class="gz-modal gz-forge"><div class="gz-modal-title">討伐工房<em>BOSS FORGE</em><span>討伐章 <b>${have(p, 'l_bossmedal')}</b> · ボスの遺品 <b>${have(p, 'relic')}</b></span></div>
      <p class="gz-forge-n">討伐章はボスレイドの報酬ケースに必ず入っている。遺品はボスの体と、追加条件 +50% 以上の報酬ケースから出る。倉庫に入れた物だけが使われ、部品の付いた銃は使われない。</p>
      <div class="gz-forge-b">${GROUPS.map(([k, jp, en, note]) => `<h4>${jp}<em>${en}</em><small>${note}</small></h4><div class="gz-forge-g ${k}">${FORGE.filter((r) => r[k]).map(card).join('')}</div>`).join('')}</div>
      <div class="gz-modal-btns"><button class="gz-btn" data-a="close">閉じる / CLOSE</button></div></div>`;
    w.querySelector('.gz-forge-b').scrollTop = top; };
  const close = () => { window.removeEventListener('keydown', key, true); w.remove(); }, key = (e) => { if (e.key === 'Escape' && w === [...document.querySelectorAll('.gz-modal-wrap')].pop()) { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
  w.addEventListener('pointerdown', (e) => e.stopPropagation());
  w.addEventListener('click', async (e) => {
    e.stopPropagation(); if (e.target === w || e.target.closest('[data-a="close"]')) { close(); return; }
    const b = e.target.closest('[data-fg]'); if (!b) return; const r = FORGE.find((x) => x.id === b.dataset.fg);
    if (!await uiConfirm(`「${nameOf(r)}」を製作しますか？`, { title: '討伐工房', titleEn: 'BOSS FORGE', ok: '製作する', safe: (r.cost || 0) >= BIG_SPEND || r.need.some(([id]) => id === 'relic' || isRare(id)), sub: `${r.cost ? `製作費 ₵${r.cost.toLocaleString('ja-JP')}。` : ''}使う物：${r.need.map(([id, n]) => `${needName(id)} ×${n}`).join('、')}${r.need.some(([id]) => id === 'relic') ? '（どれでもよい遺品は、製作で指定されない物を先に、安い順に使う）' : ''}` })) return;
    const o = forge(p, r.id); if (!o.ok) { toast(o.why, 'warn'); return; }
    hideout?.sfx?.('buy'); toast(r.item || r.part ? `「${nameOf(r)}」が完成した — 受取ボックスに届いている` : `「${nameOf(r)}」が完成した`, 'good'); hideout?.onInvChange?.(); draw();
  });
  window.addEventListener('keydown', key, true); draw(); document.body.appendChild(w);
}
