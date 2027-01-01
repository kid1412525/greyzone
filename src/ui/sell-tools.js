// ============================================================
// GREYZONE — sell tools for the hideout stash (売値表示 / まとめて売る).
//  * price labels on stash tiles (short ₵ format, toggle saved in localStorage)
//  * bulk sell: every sellable item of the stash filter chip's category shown right now
// Hooked from stash-tools.js (sellToolsHTML in the toolbar, markSellUI after markStash,
// handleSellClick in the click handler). Logic only; styles at the end of ui.css.
// ============================================================
import { isMasterDone } from './master-ui.js';
import { earn } from '../econ-funds.js';
import { uiConfirm, toast } from './inventory-ui.js';
import { sellOffer, TRADER, recordTrade } from '../traders.js';
import { unsellable } from '../keycase.js';
import { itemMatches, FILTERS } from '../stash-sort.js';
import { def } from '../items.js';
import { uiNew, moneyShort } from './theme.js';
import { shownStashGrid } from './stash-tabs.js';
import { manageButtonsHTML, selBarHTML } from './stash-manage.js';   // 統合・選択・一括移動・比較・印
import { sellWarnIn } from '../collection.js';   // 図鑑未登録 / まだ飾っていない品は確認に明記

const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');
/** 1234 → 1.2k · 35000 → 35k · 1200000 → 1.2M */
export function shortYen(n) {
  n = Math.round(n || 0);
  if (n < 1000) return String(n);
  if (uiNew()) return moneyShort(n).slice(1);   // 新しい画面は 万・億
  if (n < 1e4) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  if (n < 1e6) return `${Math.round(n / 1000)}k`;
  return `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0).replace(/\.0$/, '')}M`;
}

const KEY = 'gz_sellprice';
const priceOn = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } };
const setPriceOn = (v) => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* ignore */ } };
const catName = (k) => FILTERS.find((f) => f[0] === k)?.[1] || k;
const sfState = (ui) => (ui.sf ||= { cat: 'all', q: '', mode: 'type', undo: null, focus: false });

/** Toolbar row (empty outside the hideout). */
export function sellToolsHTML(ui) {
  if (ui.mode !== 'stash' || !ui.profile) return '';
  if (ui.sel?.size) return selBarHTML(ui);
  return `<div class="gz-sell-row">
    <button class="gz-sf-chip${priceOn() ? ' gz-on' : ''}" data-sell-price title="倉庫のアイテムに売値（₵）を表示する">売値表示<em>${priceOn() ? 'ON' : 'OFF'}</em></button>
    <button class="gz-sell-bulk" data-sell-bulk disabled title="上の種類チップで選んだ種類をまとめて売る（中身入りの鞄・装備中・お気に入り・ロック中は対象外）">まとめて売る</button>
    ${manageButtonsHTML(ui)}
  </div>`;
}

/** Items the bulk sell would take: top-level, sellable, not box/cash, bags only when empty. */
export function bulkCandidates(ui) {
  const s = sfState(ui);
  if (s.cat === 'all' || s.cat === 'master') return [];   // MASTER CUSTOM はまとめ売りしない
  return shownStashGrid(ui).items.filter((it) => {
    const d = def(it);
    return d && itemMatches(it, s.cat, (s.q || '').trim()) && !unsellable(it) && !it.fav && d.type !== 'box' && d.type !== 'cash' && !isMasterDone(it) && !(it.grid && it.grid.items.length);
  });
}

const offerOf = (ui, it) => sellOffer(it.loaded ? { ...it, loaded: 0 } : it, ui.profile, ui.sellTo);   // loaded rounds are not sold: they go back to the stash (same as a single sale)

/** After every stash mark: price labels on tiles + bulk button text. */
export function markSellUI(ui) {
  const root = ui.root;
  if (!root || ui.mode !== 'stash' || !ui.profile) return;
  const gridEl = root.querySelector('[data-grid="stash"]');
  if (gridEl) {
    const on = priceOn();
    gridEl.querySelectorAll('.gz-sellp').forEach((e) => e.remove());
    if (on) gridEl.querySelectorAll('.gz-item[data-uid]').forEach((el) => {
      const it = ui.uidMap.get(el.dataset.uid)?.item;
      if (!it || unsellable(it)) return;
      const t = def(it)?.type;
      if (t === 'box' || t === 'cash') return;
      const v = offerOf(ui, it)?.price || 0;
      const up = el.querySelector('.gz-ibadge') && def(it).w * def(it).h <= 2;   // small tile with a count / uses badge → price goes one line up, so they don't overlap
      if (uiNew() && up) return;   // 小さいマスは個数か金額のどちらかだけ(金額は選ぶ・重ねると出る)
      if (v > 0) el.insertAdjacentHTML('beforeend', `<div class="gz-sellp${up ? ' gz-sellp-up' : ''}" title="売却額 ₵ ${fmt(v)}">₵${shortYen(v)}</div>`);
    });
  }
  const btn = root.querySelector('[data-sell-bulk]');
  if (btn) {
    const s = sfState(ui);
    if (s.cat === 'all' || s.cat === 'master') { btn.disabled = true; btn.innerHTML = 'まとめて売る<em>種類を選択</em>'; return; }
    const list = bulkCandidates(ui), total = list.reduce((a, it) => a + (offerOf(ui, it)?.price || 0), 0);
    btn.disabled = !list.length;
    btn.innerHTML = list.length ? `${catName(s.cat)}をまとめて売る<em>${list.length}点 · ₵ ${fmt(total)}</em>` : `${catName(s.cat)}をまとめて売る<em>対象なし</em>`;
  }
}

async function bulkSell(ui) {
  const s = sfState(ui), list = bulkCandidates(ui);
  if (!list.length) return;
  const rows = list.map((it) => ({ it, o: offerOf(ui, it) }));
  const total = rows.reduce((a, r) => a + r.o.price, 0);
  const top = rows.slice().sort((a, b) => b.o.price - a.o.price).slice(0, 3).map((r) => `${def(r.it).short || def(r.it).name}${r.it.count > 1 ? '×' + r.it.count : ''} ₵${fmt(r.o.price)}`).join(' / ');
  const W = sellWarnIn(ui.profile, list);
  const nl = (L) => `${L.slice(0, 4).map((x) => x.d.short || x.d.name).join('・')}${L.length > 4 ? ` ほか${L.length - 4}種` : ''}`;
  const unTxt = (W.dex.length ? `【注意】図鑑に未登録の品を含みます：${nl(W.dex)}。` : '') + (W.shelf.length ? `【注意】まだコレクションに飾っていない品を含みます：${nl(W.shelf)}。` : '');
  const ok = await uiConfirm(`${catName(s.cat)} ${list.length}点 を売却します（合計 ₵ ${fmt(total)}）`, {
    title: W.any ? 'まとめて売却 — コレクション未登録あり' : 'まとめて売却', titleEn: 'BULK SELL', ok: `売却 +₵ ${fmt(total)}`, danger: true,
    sub: `${unTxt}${ui.sellTo && TRADER[ui.sellTo] ? TRADER[ui.sellTo].short + 'に売却' : '各アイテム最高値の商人に売却'}。主な品: ${top}。この操作は取り消せません。`,
  });
  if (!ok) return;
  const g = shownStashGrid(ui), per = {};
  let sold = 0, gain = 0;
  for (const { it } of rows) {
    if (!g.has(it) || unsellable(it)) continue;   // moved or locked meanwhile
    ui.sellUnload(it);
    const o = sellOffer(it, ui.profile, ui.sellTo);   // no room for the rounds → they are sold with the gun
    g.remove(it);
    earn(ui.profile, o.price, 'sell'); gain += o.price; sold++;
    per[o.tid] = (per[o.tid] || 0) + o.price;
    try { ui.opts.onSell?.(it, o.price); } catch (e) { console.error(e); }
  }
  for (const [tid, v] of Object.entries(per)) recordTrade(ui.profile, tid, v, 'sell');
  ui.sfx('sell');
  toast(`${catName(s.cat)} ${sold}点 を売却  +₵ ${fmt(gain)}`, 'good');
  ui.changed();
}

/** Click delegation. Returns true when handled. */
export function handleSellClick(e, ui) {
  const t = e.target.closest('[data-sell-price], [data-sell-bulk]');
  if (!t || t.disabled || !ui.root.contains(t)) return false;
  if (t.hasAttribute('data-sell-price')) {
    setPriceOn(!priceOn());
    t.classList.toggle('gz-on', priceOn());
    t.querySelector('em').textContent = priceOn() ? 'ON' : 'OFF';
    ui.sfx('uiClick');
    markSellUI(ui);
    return true;
  }
  ui.sfx('uiClick');
  bulkSell(ui);
  return true;
}
