// ============================================================
// GREYZONE — 簡易改造 (quick modding window).
// A small window over the inventory: the weapon picture in the middle, its part slots around
// it joined by lines, and the five stats underneath. Clicking a slot lists the owned parts
// that fit (plus buyable ones in the hideout); a click mounts / swaps / detaches straight away
// (no draft). Hovering a candidate previews the stat change. 「詳細」 opens the full gunsmith.
// Opened from the item context menu 「改造」 (inventory-ui.js).
// ============================================================
import { ITEMS, def } from '../items.js';
import { MOD_SLOTS, MOD_SLOT_LABEL, MOD_SLOT_EN, modFits, wstats, attachMod } from '../mods.js';
import { newItem } from '../inventory.js';
import { itemIcon } from './icons.js';
import { toast } from './inventory-ui.js';
import { STATS, stats5 } from '../weapon-stats.js';
import { bestOffer, recordTrade } from '../traders.js';
import './quick-mod.css';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');

// slot positions around the weapon (percent of the stage)
const POS = {
  sight: [24, 9], muzzle: [86, 30], barrel: [62, 9], tactical: [86, 72],
  grip: [62, 91], mag: [40, 91], pgrip: [18, 91], stock: [8, 50],
};
const W_BOX = { l: 24, t: 28, w: 54, h: 46 };   // weapon picture area (percent)

/** Slots this weapon can take (noMods excluded). */
const slotsFor = (w) => MOD_SLOTS.filter((s) => !(def(w).noMods || []).includes(s));

export function openQuickMod(inv, w) {
  closeQuickMod(inv);
  if (!w || def(w)?.type !== 'weapon') return;
  inv.hideTip?.(); inv.hideMenu?.();
  const el = document.createElement('div');
  el.className = 'gz-qm-wrap';
  el.innerHTML = `<div class="gz-qm">
    <div class="gz-qm-h"><b data-qm-name></b><em>QUICK MODDING</em>
      <button class="gz-qm-btn" data-qm-full title="改造画面（3Dプレビュー・スキン）を開く">詳細<em>FULL</em> ▸</button>
      <button class="gz-qm-x" data-qm-close title="閉じる（Esc）">✕</button></div>
    <div class="gz-qm-stage" data-qm-stage></div>
    <div class="gz-qm-stats" data-qm-stats></div>
    <div class="gz-qm-f">枠をクリックでパーツを選択 ・ 候補にカーソルで性能の変化を表示 ・ Esc で閉じる</div>
  </div>`;
  const st = { inv, w, el, slot: null };
  inv._qm = st;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.addEventListener('click', (e) => onClick(st, e));
  el.addEventListener('mouseover', (e) => {
    const o = e.target.closest('[data-qm-pv]');
    renderStats(st, o ? { slot: st.slot, id: o.dataset.qmPv || null } : null);
  });
  st.onKey = (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (st.slot) { st.slot = null; render(st); } else closeQuickMod(inv);
  };
  window.addEventListener('keydown', st.onKey, true);
  document.body.appendChild(el);
  render(st);
  inv.sfx?.('uiClick');
}

export function closeQuickMod(inv) {
  const st = inv?._qm;
  if (!st) return;
  window.removeEventListener('keydown', st.onKey, true);
  st.el.remove();
  inv._qm = null;
}

function render(st) {
  const { w, el } = st, d = def(w);
  el.querySelector('[data-qm-name]').textContent = d.name;
  const stage = el.querySelector('[data-qm-stage]');
  const cx = W_BOX.l + W_BOX.w / 2, cy = W_BOX.t + W_BOX.h / 2;
  const slots = slotsFor(w);
  const lines = slots.map((s) => {
    const [x, y] = POS[s];
    const on = !!w.mods?.[s];
    // end the line at the weapon box edge
    const ex = Math.max(W_BOX.l, Math.min(W_BOX.l + W_BOX.w, x)), ey = Math.max(W_BOX.t, Math.min(W_BOX.t + W_BOX.h, y));
    return `<line x1="${x}" y1="${y}" x2="${(ex + cx) / 2}" y2="${(ey + cy) / 2}" class="${on ? 'on' : ''}${st.slot === s ? ' sel' : ''}"/>`;
  }).join('');
  const cards = slots.map((s) => {
    const m = w.mods?.[s], [x, y] = POS[s];
    return `<button class="gz-qm-slot${m ? ' on' : ''}${st.slot === s ? ' sel' : ''}" data-qm-slot="${s}" style="left:${x}%;top:${y}%">
      <span class="gz-qm-ico">${m ? itemIcon(m) : '<i>＋</i>'}</span>
      <span class="gz-qm-sl">${MOD_SLOT_LABEL[s]}<em>${MOD_SLOT_EN[s]}</em></span>
      <b>${m ? esc(def(m).short || def(m).name) : '空き'}</b></button>`;
  }).join('');
  stage.innerHTML = `<svg class="gz-qm-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>
    <div class="gz-qm-gun" style="left:${W_BOX.l}%;top:${W_BOX.t}%;width:${W_BOX.w}%;height:${W_BOX.h}%">${itemIcon(w)}</div>
    ${cards}${st.slot ? pickHTML(st) : ''}`;
  renderStats(st);
}

/** Candidate list for the selected slot. */
function candidates(st) {
  const { inv, w, slot } = st, cur = w.mods?.[slot] || null;
  const owned = [], seen = new Set(cur ? [cur.id] : []);
  for (const g of inv.ammoSources()) for (const m of g.items) {
    const md = def(m);
    if (md.type !== 'mod' || md.slot !== slot || !modFits(w, m) || inv.uidMap?.get(m.uid)?.hidden) continue;
    const o = owned.find((x) => x.id === m.id);
    if (o) { o.n++; continue; }
    if (seen.has(m.id)) continue;
    owned.push({ id: m.id, item: m, n: 1 });
  }
  const buy = [];
  if (inv.mode === 'stash') {
    for (const [id, md] of Object.entries(ITEMS)) {
      if (md.type !== 'mod' || md.slot !== slot || !modFits(w, md) || seen.has(id) || owned.some((o) => o.id === id)) continue;
      const of = bestOffer(id, inv.profile);
      if (!of) continue;
      buy.push({ id, price: of.unit, locked: of.locked ? of.label : null });
    }
    buy.sort((a, b) => !!a.locked - !!b.locked || a.price - b.price);
  }
  return { cur, owned, buy };
}

function pickHTML(st) {
  const { slot, inv } = st, { cur, owned, buy } = candidates(st);
  const [x, y] = POS[slot];
  const money = inv.profile?.money || 0;
  const row = (attrs, id, name, sub, right = '', cls = '') => `<button class="gz-qm-opt ${cls}" ${attrs} data-qm-pv="${id || ''}"><span class="gz-qm-oi">${id ? itemIcon(id) : ''}</span><span class="gz-qm-on">${esc(name)}<em>${sub}</em></span><b>${right}</b></button>`;
  let h = `<div class="gz-qm-pick" style="${x > 50 ? `right:${100 - x + 6}%` : `left:${x + 6}%`};${y > 50 ? `bottom:${100 - y - 4}%` : `top:${Math.max(2, y - 4)}%`}">
    <div class="gz-qm-ph">${MOD_SLOT_LABEL[slot]}<em>${MOD_SLOT_EN[slot]}</em></div>`;
  if (cur) h += row('data-qm-detach', '', `${def(cur).name} を外す`, '取り外す DETACH', '', 'danger');
  for (const o of owned) h += row(`data-qm-mount="${o.item.uid}"`, o.id, def(o.id).name, cur ? '交換（所持）SWAP' : '装着（所持）ATTACH', `×${o.n}`);
  if (!cur && !owned.length && !buy.length) h += '<div class="gz-qm-none">対応パーツがない</div>';
  if (buy.length) {
    h += '<div class="gz-qm-psub">購入して装着 BUY &amp; ATTACH</div>';
    for (const b of buy.slice(0, 12)) {
      h += b.locked
        ? `<div class="gz-qm-opt off" data-qm-pv="${b.id}"><span class="gz-qm-oi">${itemIcon(b.id)}</span><span class="gz-qm-on">${esc(ITEMS[b.id].name)}<em>${esc(b.locked)} で解放</em></span></div>`
        : row(`data-qm-buy="${b.id}"`, b.id, ITEMS[b.id].name, '購入 BUY', `₵ ${fmt(b.price)}`, b.price > money ? 'poor' : '');
    }
  }
  return h + '</div>';
}

/** 5 stats with bars; `pv` = { slot, id } previews a part (id null = detached). */
function renderStats(st, pv = null) {
  const { w, el } = st;
  const now = stats5(wstats(w));
  let nx = null;
  if (pv && pv.slot) nx = stats5(wstats({ ...w, mods: { ...(w.mods || {}), [pv.slot]: pv.id ? { id: pv.id } : null } }));
  const ws = wstats(w), wn = nx ? wstats({ ...w, mods: { ...(w.mods || {}), [pv.slot]: pv.id ? { id: pv.id } : null } }) : null;
  el.querySelector('[data-qm-stats]').innerHTML = STATS.map((S) => {
    const a = now[S.k], b = nx ? nx[S.k] : a, dv = b - a;
    return `<div class="gz-qm-st"><span>${S.jp}<em>${S.en.split(' / ')[0]}</em></span>
      <i class="gz-qm-bar"><i style="width:${Math.min(a, b)}%"></i>${dv ? `<i class="${dv > 0 ? 'up' : 'dn'}" style="left:${Math.min(a, b)}%;width:${Math.abs(dv)}%"></i>` : ''}</i>
      <b>${b}${dv ? ` <small class="${dv > 0 ? 'up' : 'dn'}">${dv > 0 ? '▲+' : '▼−'}${Math.abs(dv)}</small>` : ''}</b></div>`;
  }).join('') + `<div class="gz-qm-st"><span>装弾数<em>MAG</em></span><i></i><b>${wn ? wn.mag : ws.mag}${wn && wn.mag !== ws.mag ? ` <small class="${wn.mag > ws.mag ? 'up' : 'dn'}">${wn.mag > ws.mag ? '▲+' : '▼−'}${Math.abs(wn.mag - ws.mag)}</small>` : ''}</b></div>`;
}

function onClick(st, e) {
  const { inv, w } = st, t = e.target;
  if (t.closest('[data-qm-close]') || t === st.el) { closeQuickMod(inv); return; }
  if (t.closest('[data-qm-full]')) { closeQuickMod(inv); inv.openGunsmith(w); return; }
  const sl = t.closest('[data-qm-slot]');
  if (sl) { st.slot = st.slot === sl.dataset.qmSlot ? null : sl.dataset.qmSlot; inv.sfx?.('uiClick'); render(st); return; }
  const slot = st.slot;
  if (!slot) return;
  if (t.closest('[data-qm-detach]')) {
    inv.unmountMod(w, slot); inv.sfx?.('mag_in'); done(st); return;
  }
  const mt = t.closest('[data-qm-mount]');
  if (mt) {
    let m = null, from = null;
    for (const g of inv.ammoSources()) { m = g.items.find((x) => x.uid === mt.dataset.qmMount); if (m) { from = inv.locate(m); break; } }
    if (m && from && inv.mountMod(w, m, from)) { inv.sfx?.('mag_in'); done(st); }
    return;
  }
  const by = t.closest('[data-qm-buy]');
  if (by) { if (buyAndMount(st, by.dataset.qmBuy)) done(st); }
}

function done(st) {
  st.slot = null;
  st.inv.changed?.();
  if (!document.body.contains(st.el)) return;
  render(st);
}

/** Buy a part and mount it straight away (hideout only). Mirrors Gunsmith.buyAndMount. */
function buyAndMount(st, id) {
  const { inv, w } = st, p = inv.profile, d = ITEMS[id];
  if (inv.mode !== 'stash' || !p || !d) return false;
  const o = bestOffer(id, p), price = o?.unit ?? Infinity;
  if (!o || o.locked) { toast(`${o?.label || '非売品'} で購入可能になる`, 'warn'); inv.sfx?.('uiClick'); return false; }
  if (p.money < price) { toast('資金が足りない', 'warn'); inv.sfx?.('uiClick'); return false; }
  const m = newItem(id);
  let ok = false;
  if (p.stash.autoAdd(m)) {
    ok = inv.mountMod(w, m, { grid: p.stash });
    if (!ok) p.stash.remove(m);
  } else {
    const old = attachMod(w, m);
    if (old && !inv.stowItem(old, null)) { w.mods[d.slot] = old; toast('倉庫に空きがない', 'warn'); return false; }
    ok = true;
  }
  if (!ok) return false;
  p.money -= price; recordTrade(p, o.tid, price);
  inv.sfx?.('buy');
  toast(`${d.name} を購入して装着  −₵ ${fmt(price)}`, 'good');
  return true;
}
