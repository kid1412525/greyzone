// ============================================================
// GREYZONE — 射撃場の武器庫 (RANGE ARMORY).
// Opened from the 「武器庫」 terminal on the range's firing line (src/range.js).
// Every weapon — locked, boss-only and red (M7 …) included — can be taken out and built with
// every attachment that fits, for free. The range restores the profile on exit
// (src/ui/range-ui.js), so nothing taken here is kept.
//   1. weapon list (class tabs + name search) → click equips a fresh, loaded copy
//      (primary / sidearm slot by the weapon's slot) and turns infinite ammo on;
//   2. the build opens in the quick-modding window in sandbox mode (src/ui/quick-mod.js):
//      all parts free; 「武器を選び直す」 comes back here. Closing either window resumes shooting.
// ============================================================
import { CALIBERS, ITEMS } from '../items.js';
import { newItem } from '../inventory.js';
import { wstats } from '../mods.js';
import { rarityOf, rarityColor, RARITY } from '../rarity.js';
import { itemIcon } from './icons.js';
import { toast } from './inventory-ui.js';
import { openQuickMod, closeQuickMod } from './quick-mod.js';
import { ammoList } from '../range.js';
import './range-armory.css';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CLS = { rifle: 'アサルト', smg: 'SMG', dmr: 'DMR・狙撃', sniper: '狙撃', shotgun: 'ショットガン', lmg: '機関銃', pistol: 'ハンドガン' };
let tab = 'all', query = '';

const weapons = () => Object.keys(ITEMS).filter((id) => { const d = ITEMS[id]; return d.type === 'weapon' && !d.retired; })
  .sort((a, b) => rarityOf(b) - rarityOf(a) || (ITEMS[b].price || 0) - (ITEMS[a].price || 0));

export function openRangeArmory(game) {
  if (!game?.rangeMode || game.state !== 'raid') return;
  const inv = game.inv;
  if (!inv.isOpen) game.toggleInventory();   // the inventory owns the cursor / pauses the controls
  closeQuickMod(inv);
  closeRangeArmory(inv);
  const el = document.createElement('div');
  el.className = 'gz-ra-wrap';
  const classes = [...new Set(weapons().map((id) => ITEMS[id].cls))];
  el.innerHTML = `<div class="gz-ra">
    <div class="gz-ra-h"><b>射撃場の武器庫</b><em>RANGE ARMORY</em>
      <span>未解放・ボス限定を含む全武器を、全アタッチメントで自由に組んで試射できる（射撃場を出ると元の装備に戻る）</span>
      <button class="gz-qm-x" data-ra-close title="閉じる（Esc）">✕</button></div>
    <div class="gz-ra-bar">
      <div class="gz-ra-tabs">${[['all', '全て'], ...classes.map((c) => [c, CLS[c] || c])].map(([k, l]) => `<button data-ra-tab="${k}"${k === tab ? ' class="on"' : ''}>${esc(l)}</button>`).join('')}</div>
      <input class="gz-ra-q" data-ra-q placeholder="名前で検索" value="${esc(query)}">
    </div>
    <div class="gz-ra-list" data-ra-list></div>
    <div class="gz-ra-f">武器をクリックで装備（無限弾薬 ON）→ そのまま改造画面へ ・ Esc で閉じて試射</div>
  </div>`;
  const st = { game, inv, el, close: () => closeRangeArmory(inv) };
  inv._ra = st;   // InventoryUI.close() closes the armory too
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-ra-close]') || t === el) { closeRangeArmory(inv); inv.close(); return; }
    const tb = t.closest('[data-ra-tab]');
    if (tb) { tab = tb.dataset.raTab; el.querySelectorAll('[data-ra-tab]').forEach((b) => b.classList.toggle('on', b === tb)); renderList(st); inv.sfx?.('uiClick'); return; }
    const w = t.closest('[data-ra-w]');
    if (w) equip(st, w.dataset.raW);
  });
  el.querySelector('[data-ra-q]').addEventListener('input', (e) => { query = e.target.value.trim(); renderList(st); });
  st.onKey = (e) => {
    if (e.key !== 'Escape') { if (e.target.matches?.('input')) e.stopImmediatePropagation(); return; }   // searching for a gun: 「i」 must not close the inventory behind
    e.preventDefault(); e.stopImmediatePropagation();
    closeRangeArmory(inv); inv.close();
  };
  window.addEventListener('keydown', st.onKey, true);
  document.body.appendChild(el);
  renderList(st);
  inv.sfx?.('uiClick');
}

export function closeRangeArmory(inv) {
  const st = inv?._ra;
  if (!st) return;
  window.removeEventListener('keydown', st.onKey, true);
  st.el.remove();
  inv._ra = null;
}

function renderList(st) {
  const P = st.game.profile, cur = new Set([P.equip.primary?.id, P.equip.secondary?.id]);
  const q = query.toLowerCase();
  const ids = weapons().filter((id) => (tab === 'all' || ITEMS[id].cls === tab) && (!q || `${ITEMS[id].name} ${ITEMS[id].short || ''}`.toLowerCase().includes(q)));
  st.el.querySelector('[data-ra-list]').innerHTML = ids.map((id) => {
    const d = ITEMS[id], r = rarityOf(id), s = wstats({ id });
    const tags = [d.bossOnly ? '<i class="boss">ボス限定</i>' : '', d.minLv ? `<i>Lv.${d.minLv}</i>` : '', cur.has(id) ? '<i class="eq">装備中</i>' : ''].join('');
    return `<button class="gz-ra-w" data-ra-w="${id}" style="--rc:${rarityColor(id)}">
      <span class="gz-ra-ic">${itemIcon(id)}</span>
      <span class="gz-ra-n"><b>${esc(d.name)}</b><em>${esc(CLS[d.cls] || d.cls)} · ${esc(RARITY[r].name)} · ${esc(CALIBERS[d.caliber] || d.caliber || '')} · 装弾 ${s.mag || d.mag || 0}</em>${tags ? `<span class="gz-ra-tags">${tags}</span>` : ''}</span></button>`;
  }).join('') || '<div class="gz-ra-none">該当する武器がない</div>';
}

/** Equip a fresh loaded copy, infinite ammo on, then build it in the sandbox modding window. */
function equip(st, id) {
  const { game, inv } = st, P = game.profile, d = ITEMS[id];
  if (!d) return;
  const slot = d.slot === 'secondary' ? 'secondary' : 'primary';
  const it = newItem(id);   // default ammo of its calibre (the 弾種切替 terminal cycles through the rest)
  if (!it.ammoType && d.caliber) it.ammoType = ammoList(d.caliber)[0] || null;
  delete it.under; it.loaded = wstats(it).mag || d.mag || 0;
  P.equip[slot] = it;
  const rt = game.world?.rt;
  if (rt && !rt.inf) { rt.inf = true; rt.renderHUD?.(); }
  game.player.slot = slot;
  const rebase = () => { game.startUids?.add(it.uid); game.startValue = P.carriedValue(); };   // free range gear is not "profit"
  rebase();
  inv.changed?.();   // game.onInvChange → the new gun goes into the hands
  inv.sfx?.('mag_in');
  toast(`${d.name} を装備（無限弾薬 ON）— 好きなパーツを付けて試射`, 'good');
  closeRangeArmory(inv);
  openQuickMod(inv, it, { sandbox: true, onBack: () => openRangeArmory(game), onClose: () => inv.close(), onChange: rebase });
}
