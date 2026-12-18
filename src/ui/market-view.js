// ============================================================
// GREYZONE — 相場 view: which trader pays most per category / for the items you own,
// plus the daily market trend tag. Opened from the trader tab (traders-ui.js).
// ============================================================
import { TRADERS, TRADER, traderSellValue, tradersFor } from '../traders.js';
import { ITEMS, def } from '../items.js';
import { newItem, itemValue } from '../inventory.js';
import { FILTERS } from '../stash-sort.js';
import { stashGrids } from '../stash-box.js';
import { marketTagHTML, marketPanelHTML } from '../market.js';
import { unsellable } from '../keycase.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');

const head = () => TRADERS.map((t) => `<th style="color:${t.color}">${esc(t.short)}</th>`).join('');

function categoryTable(p) {
  const rows = FILTERS.filter((f) => f[3] && !['box', 'key'].includes(f[0])).map(([k, jp, , types]) => {
    const avg = TRADERS.map(() => ({ s: 0, n: 0 }));
    for (const [id, d] of Object.entries(ITEMS)) {
      if (!types.includes(d.type) || d.noTrade || d.noSell || d.retired || !(d.price > 0)) continue;
      let it; try { it = newItem(id); } catch (e) { continue; }
      const base = itemValue(it);
      if (!base) continue;
      TRADERS.forEach((t, i) => { avg[i].s += traderSellValue(it, t.id, p) / base; avg[i].n++; });
    }
    const r = avg.map((a) => (a.n ? a.s / a.n : 0)), best = Math.max(...r);
    return `<tr><th class="mk-rl">${esc(jp)}</th>${r.map((v) => `<td class="${v === best && v > 0 ? 'mk-best' : ''}">${v ? Math.round(v * 100) + '%' : '—'}</td>`).join('')}</tr>`;
  });
  return `<table class="mkv-t"><thead><tr><th>種類</th>${head()}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function ownedTable(p) {
  const by = new Map();
  for (const g of stashGrids(p)) for (const it of g.items) {
    if (unsellable(it) || ['box', 'cash'].includes(def(it)?.type)) continue;
    const e = by.get(it.id) || { id: it.id, n: 0, v: TRADERS.map(() => 0) };
    e.n += def(it).stack ? it.count || 1 : 1;
    TRADERS.forEach((t, i) => { e.v[i] += traderSellValue(it, t.id, p); });
    by.set(it.id, e);
  }
  const list = [...by.values()].sort((a, b) => Math.max(...b.v) - Math.max(...a.v)).slice(0, 60);
  if (!list.length) return '<div class="mkv-none">倉庫に売れる物がない</div>';
  const rows = list.map((e) => {
    const best = Math.max(...e.v);
    return `<tr><th class="mk-rl">${esc(ITEMS[e.id].short || ITEMS[e.id].name)}<small>×${fmt(e.n)}</small></th>${e.v.map((v) => `<td class="${v === best && v > 0 ? 'mk-best' : ''}">${v ? '₵' + fmt(v) : '—'}</td>`).join('')}<td>${marketTagHTML(e.id, { compact: true }) || '<span class="mkv-dim">—</span>'}</td></tr>`;
  });
  return `<table class="mkv-t"><thead><tr><th>所持品（合計額）</th>${head()}<th>相場</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

export function openMarketView(profile, sfx) {
  document.querySelector('.mkv-wrap')?.remove();
  const wrap = document.createElement('div');
  wrap.className = 'gz-modal-wrap mkv-wrap';
  wrap.innerHTML = `<div class="gz-modal mkv">
    <div class="gz-modal-title">相場<em>MARKET · 誰がいくらで買うか</em></div>
    <div class="mkv-body">
      ${marketPanelHTML()}
      <div class="mkv-h">種類別の平均買取率<em>基準価値に対する割合 · 緑が最高</em></div>${categoryTable(profile)}
      <div class="mkv-h">あなたの倉庫の品<em>商人ごとの買取額（緑が最高値）</em></div>${ownedTable(profile)}
    </div>
    <div class="gz-modal-btns"><button class="gz-btn" data-mkv-close>閉じる / CLOSE</button></div></div>`;
  const done = () => { window.removeEventListener('keydown', onKey, true); wrap.remove(); };
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
  wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-mkv-close]')) done(); });
  window.addEventListener('keydown', onKey, true);
  document.body.appendChild(wrap);
  sfx?.('uiClick');
}
