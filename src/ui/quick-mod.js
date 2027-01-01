// ============================================================
// GREYZONE — 簡易改造 (quick modding window).
// A window over the inventory: the weapon picture with its part slots around it (left) and a
// fixed side panel (right). Each slot card says what is mounted (× removes it) or how many
// fitting parts you carry. The side panel lists every carried part that fits, by slot, with its
// stat change — one click mounts / swaps; clicking a slot narrows the list to that slot (plus
// buyable parts in the hideout). Hovering a row previews the change on the stat bars below.
// 「詳細」 opens the full gunsmith.
// Sandbox (射撃場の武器庫, src/ui/range-armory.js): every part that fits is offered for free and
// detached parts simply vanish — the range restores the profile on exit.
// Opened from the item context menu 「改造」 (inventory-ui.js).
// ============================================================
import { purchase } from '../econ-funds.js';
import { takeTop } from '../mag-mix.js';
import { ITEMS, def } from '../items.js';
import { MOD_SLOTS, MOD_SLOT_LABEL, MOD_SLOT_EN, modFits, wstats, attachMod, detachMod } from '../mods.js';
import { rarityOf, rarityColor } from '../rarity.js';
import { newItem } from '../inventory.js';
import { itemIcon } from './icons.js';
import { thumbAnchors } from './weapon-thumbs.js';
import { toast } from './inventory-ui.js';
import { STATS, stats5 } from '../weapon-stats.js';
import { barHTML, setHTML } from './stat-bar.js';
import { bestOffer, recordTrade } from '../traders.js';
import './quick-mod.css';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');

// Slot cards sit around the picture, on the side where the part really is (the side view has the muzzle on the
// left): stock / pistol grip right, foregrip / barrel / muzzle left, sight / tactical above, magazine below.
// Each card's leader line ends on the slot's anchor point from the 3D model (thumbAnchors); DEF_A is the fallback.
const SIDE = { stock: 'R', pgrip: 'R', muzzle: 'L', barrel: 'L', grip: 'L', sight: 'T', tactical: 'T', mag: 'B' };
const ORDER = ['muzzle', 'barrel', 'grip', 'stock', 'pgrip', 'sight', 'tactical', 'mag'];   // tie-break inside a side
const DEF_A = { sight: [0.4, 0.2], muzzle: [0.97, 0.38], barrel: [0.85, 0.4], tactical: [0.78, 0.5], grip: [0.7, 0.6], pgrip: [0.35, 0.65], mag: [0.5, 0.75], stock: [0.1, 0.45] };
const CARD_W = 126, CARD_H = 46, GAP = 8, EDGE = 8;

/** Slots this weapon can take (noMods excluded). */
const slotsFor = (w) => MOD_SLOTS.filter((s) => !(def(w).noMods || []).includes(s));
/** Does any part exist for this slot / weapon? (slots nothing can fit are hidden) */
const anyFits = (w, s) => !!w.mods?.[s] || Object.values(ITEMS).some((md) => md.type === 'mod' && md.slot === s && !md.retired && modFits(w, md));

/** Spread 1-D positions (sorted by ideal) so neighbours are `gap` apart, inside [lo, hi]. Also used by gunsmith.js. */
export function spread(items, gap, lo, hi) {
  items.sort((a, b) => a.p - b.p);
  const n = items.length;
  for (let i = 0; i < n; i++) items[i].q = Math.max(items[i].p, i ? items[i - 1].q + gap : lo);
  for (let i = n - 1; i >= 0; i--) items[i].q = Math.min(items[i].q, i < n - 1 ? items[i + 1].q - gap : hi);
  for (let i = 0; i < n; i++) items[i].q = Math.max(items[i].q, i ? items[i - 1].q + gap : lo);
}

/** Pixel layout of the stage: picture rect + card centre / anchor point per slot. */
function layout(w, slots, W, H) {
  const d = def(w), cw = Math.max(1, d.w || 2), ch = Math.max(1, d.h || 1);
  const bx0 = EDGE + CARD_W + 26, bx1 = W - EDGE - CARD_W - 26, by0 = CARD_H + 22, by1 = H - CARD_H - 22;
  const bw = bx1 - bx0, bh = by1 - by0, k = Math.min(bw / cw, bh / ch);
  const gw = cw * k, gh = ch * k, gx = bx0 + (bw - gw) / 2, gy = by0 + (bh - gh) / 2;
  let A = null;
  try { A = thumbAnchors(w); } catch { /* fallback table */ }
  const pos = {};
  const anchor = (s) => { const a = A?.[s] || DEF_A[s]; return [gx + a[0] * gw, gy + a[1] * gh]; };
  for (const side of ['L', 'R']) {
    const g = slots.filter((s) => SIDE[s] === side).map((s) => ({ s, p: anchor(s)[1] + ORDER.indexOf(s) * 0.01 }));
    spread(g, CARD_H + GAP, CARD_H / 2 + EDGE, H - CARD_H / 2 - EDGE);
    for (const o of g) pos[o.s] = { x: side === 'L' ? EDGE + CARD_W / 2 : W - EDGE - CARD_W / 2, y: o.q };
  }
  for (const side of ['T', 'B']) {
    const g = slots.filter((s) => SIDE[s] === side).map((s) => ({ s, p: anchor(s)[0] }));
    spread(g, CARD_W + GAP, bx0 - 10 + CARD_W / 2, bx1 + 10 - CARD_W / 2);
    for (const o of g) pos[o.s] = { x: o.q, y: side === 'T' ? CARD_H / 2 + EDGE : H - CARD_H / 2 - EDGE };
  }
  for (const s of slots) { const [ax, ay] = anchor(s); pos[s].ax = ax; pos[s].ay = ay; }
  return { gx, gy, gw, gh, pos };
}

/** opts: { sandbox, onBack(), onClose() } — sandbox = range armory (all parts free, see header). */
export function openQuickMod(inv, w, opts = {}) {
  closeQuickMod(inv);
  if (!w || def(w)?.type !== 'weapon') return;
  inv.hideTip?.(); inv.hideMenu?.();
  const sb = !!opts.sandbox;
  const el = document.createElement('div');
  el.className = `gz-qm-wrap${sb ? ' gz-qm-sb' : ''}`;
  el.innerHTML = `<div class="gz-qm">
    <div class="gz-qm-h"><b data-qm-name></b><em>${sb ? 'RANGE ARMORY · 全パーツ自由' : 'QUICK MODDING'}</em>
      ${sb ? (opts.onBack ? '<button class="gz-qm-btn" data-qm-reselect title="武器庫の一覧に戻る">◂ 武器を選び直す</button>' : '') : '<button class="gz-qm-btn" data-qm-full title="改造画面（3Dプレビュー・スキン）を開く">詳細<em>FULL</em> ▸</button>'}
      <button class="gz-qm-btn gz-qm-strip" data-qm-strip title="付いているアタッチメントを一度に全部外す">すべて外す<em>STRIP</em></button>
      <button class="gz-qm-x" data-qm-close title="閉じる（Esc）">✕</button></div>
    <div class="gz-qm-body"><div class="gz-qm-stage" data-qm-stage></div><div class="gz-qm-side" data-qm-side></div></div>
    <div class="gz-qm-stats" data-qm-stats></div>
    <div class="gz-qm-f">${sb ? '部位を選んでパーツをクリックで装着（所持していなくても可・射撃場を出ると元に戻る） ・ 枠の × で取り外し ・ カーソルを合わせると下の性能に変化を表示 ・ Esc で閉じて試射' : '右の一覧をクリックで装着・交換 ・ 枠の × で取り外し ・ 枠をクリックでその部位だけ表示 ・ カーソルを合わせると下の性能に変化を表示 ・ Esc で閉じる'}</div>
  </div>`;
  const st = { inv, w, el, slot: null, sandbox: sb, onBack: opts.onBack || null, onClose: opts.onClose || null, onChange: opts.onChange || null };
  inv._qm = st;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.addEventListener('click', (e) => onClick(st, e));
  el.addEventListener('mouseover', (e) => {
    const o = e.target.closest('[data-qm-pv]');
    const sl = o?.dataset.qmMslot || st.slot;
    renderStats(st, o && sl ? { slot: sl, id: o.matches('[data-qm-detach]') ? null : o.dataset.qmPv || null } : null);
  });
  st.onKey = (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (st.slot) { st.slot = null; render(st); } else userClose(st);
  };
  window.addEventListener('keydown', st.onKey, true);
  document.body.appendChild(el);
  render(st);
  inv.sfx?.('uiClick');
}

/** Closed by the player (✕ / Esc): the sandbox also closes the inventory behind it (back to shooting). */
function userClose(st) { closeQuickMod(st.inv); st.onClose?.(); }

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
  el.querySelector('[data-qm-strip]').disabled = !MOD_SLOTS.some((s) => w.mods?.[s]);
  const stage = el.querySelector('[data-qm-stage]');
  const slots = slotsFor(w).filter((s) => anyFits(w, s));
  const have = Object.fromEntries(slots.map((s) => { const c = candidates(st, s); return [s, st.sandbox ? c.all.length : c.owned.reduce((n, o) => n + o.n, 0)]; }));
  const W = stage.clientWidth || 770, H = stage.clientHeight || 396;
  const L = layout(w, slots, W, H);
  const lines = slots.map((s) => {
    const p = L.pos[s], on = !!w.mods?.[s];
    const sx = p.x + (p.ax >= p.x ? 1 : -1) * 0, ex = p.ax, ey = p.ay;
    // leave the card from the edge facing the anchor
    const horiz = SIDE[s] === 'L' || SIDE[s] === 'R';
    const x0 = horiz ? p.x + (SIDE[s] === 'L' ? CARD_W / 2 : -CARD_W / 2) : sx;
    const y0 = horiz ? p.y : p.y + (SIDE[s] === 'T' ? CARD_H / 2 : -CARD_H / 2);
    return `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" class="${on ? 'on' : ''}${st.slot === s ? ' sel' : ''}"/><circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="3" class="${on ? 'on' : ''}${st.slot === s ? ' sel' : ''}"/>`;
  }).join('');
  const cards = slots.map((s) => {
    const m = w.mods?.[s], p = L.pos[s], n = have[s];
    const cls = `${m ? ' on' : n ? ' has' : ' none'}${st.slot === s ? ' sel' : ''}`;
    const tag = m ? `<span class="gz-qm-rm" data-qm-detach-slot="${s}" title="${esc(def(m).name)} を外す">×</span>` : '';
    return `<button class="gz-qm-slot${cls}" data-qm-slot="${s}" style="left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px"${!m && n ? ` title="付けられるパーツを ${n} 個持っている"` : ''}>
      <span class="gz-qm-ico">${m ? itemIcon(m) : '<i>＋</i>'}</span>
      <span class="gz-qm-sl">${MOD_SLOT_LABEL[s]}<em>${MOD_SLOT_EN[s]}</em></span>
      <b>${m ? esc(def(m).short || def(m).name) : n ? (st.sandbox ? `全${n}種` : `所持 ${n}個`) : '候補なし'}</b>${tag}</button>`;
  }).join('');
  stage.innerHTML = `<svg class="gz-qm-lines" viewBox="0 0 ${W} ${H}">${lines}</svg>
    <div class="gz-qm-gun" style="left:${L.gx.toFixed(1)}px;top:${L.gy.toFixed(1)}px;width:${L.gw.toFixed(1)}px;height:${L.gh.toFixed(1)}px">${itemIcon(w)}</div>
    ${cards}`;
  const side = el.querySelector('[data-qm-side]');
  const top = side.scrollTop;
  side.innerHTML = st.slot ? slotHTML(st) : overviewHTML(st);
  side.scrollTop = st.slot === st._lastSlot ? top : 0;
  st._lastSlot = st.slot;
  renderStats(st);
}

/** Parts for `slot`: the mounted one, carried / stashed ones that fit, buyable ones (hideout only). */
function candidates(st, slot = st.slot) {
  const { inv, w } = st, cur = w.mods?.[slot] || null;
  if (st.sandbox) {   // range armory: every part that fits, rarest first
    const all = Object.keys(ITEMS).filter((id) => { const md = ITEMS[id]; return md.type === 'mod' && md.slot === slot && !md.retired && modFits(w, md); })
      .sort((a, b) => rarityOf(b) - rarityOf(a) || (ITEMS[b].price || 0) - (ITEMS[a].price || 0));
    return { cur, owned: [], buy: [], all };
  }
  const owned = [], seen = new Set(cur ? [cur.id] : []);
  for (const g of inv.ammoSources()) for (const m of g.items) {
    const md = def(m);
    if (md.type !== 'mod' || md.slot !== slot || !modFits(w, m) || (inv.uidMap?.get(m.uid)?.hidden && inv.mode === 'raid')) continue;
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

/** Compact stat change of putting `id` (null = nothing) in `slot`: the three biggest moves + magazine. */
function deltaHTML(w, slot, id) {
  const swap = { ...w, mods: { ...(w.mods || {}), [slot]: id ? { id } : null } };
  const a = stats5(wstats(w)), b = stats5(wstats(swap));
  const parts = STATS.map((S) => [S, b[S.k] - a[S.k]]).filter(([, v]) => v).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 3)
    .map(([S, v]) => `<i class="${v > 0 ? 'up' : 'dn'}">${S.jp.split(' / ')[0]} ${v > 0 ? '+' : '−'}${Math.abs(v)}</i>`);
  const bl0 = wstats(w).balance, bl1 = wstats(swap).balance;
  if (typeof bl0 === 'number' && typeof bl1 === 'number' && Math.round(bl1) !== Math.round(bl0)) {
    const v = Math.round(bl1) - Math.round(bl0);
    parts.push(`<i class="${v > 0 ? 'up' : 'dn'}">重心安定性 ${v > 0 ? '+' : '−'}${Math.abs(v)}</i>`);
  }
  const m0 = wstats(w).mag, m1 = wstats(swap).mag;
  if (m1 !== m0) parts.push(`<i class="${m1 > m0 ? 'up' : 'dn'}">装弾数 ${m1 > m0 ? '+' : '−'}${Math.abs(m1 - m0)}</i>`);
  return `<span class="gz-qm-dl">${parts.join('') || '<i>性能の変化なし</i>'}</span>`;
}

const row = (attrs, id, name, sub, right = '', cls = '', delta = '') => `<button class="gz-qm-opt ${cls}" ${attrs} data-qm-pv="${id || ''}"><span class="gz-qm-oi">${id ? itemIcon(id) : ''}</span><span class="gz-qm-on">${esc(name)}<em>${sub}</em>${delta}</span><b>${right}</b></button>`;

/** Side panel with no slot selected: every carried part that fits, by slot (one click mounts). */
function overviewHTML(st) {
  const { w, inv } = st;
  if (st.sandbox) {   // range armory: pick a part slot first (lists are long)
    let h = '<div class="gz-qm-ph">部位を選ぶ<em>SELECT A SLOT</em></div>';
    for (const s of slotsFor(w).filter((x) => anyFits(w, x))) {
      const { cur, all } = candidates(st, s);
      h += `<button class="gz-qm-opt" data-qm-slot="${s}"><span class="gz-qm-oi">${cur ? itemIcon(cur) : ''}</span><span class="gz-qm-on">${MOD_SLOT_LABEL[s]}<em>${cur ? `装着中：${esc(def(cur).name)}` : '空き'}</em></span><b>${all.length}種 ▸</b></button>`;
    }
    return h;
  }
  let h = '<div class="gz-qm-ph">付けられるパーツ<em>PARTS YOU HAVE</em></div>';
  let any = false;
  for (const s of slotsFor(w).filter((x) => anyFits(w, x))) {
    const { cur, owned } = candidates(st, s);
    if (!owned.length) continue;
    any = true;
    h += `<div class="gz-qm-psub">${MOD_SLOT_LABEL[s]}<em>${MOD_SLOT_EN[s]}</em>${cur ? `<small>装着中：${esc(def(cur).short || def(cur).name)}</small>` : ''}</div>`;
    for (const o of owned) h += row(`data-qm-mount="${o.item.uid}" data-qm-mslot="${s}"`, o.id, def(o.id).name, cur ? '交換 SWAP' : '装着 ATTACH', `×${o.n}`, '', deltaHTML(w, s, o.id));
  }
  if (!any) h += `<div class="gz-qm-none">この武器に付けられるパーツを${inv.mode === 'raid' ? '持っていない' : '倉庫・装備に持っていない'}。${inv.mode === 'stash' ? '<br>左の枠をクリックすると、購入してそのまま付けられるパーツが出る。' : ''}</div>`;
  return h;
}

/** Side panel for one slot: detach / carried parts / buy & attach (hideout). */
function slotHTML(st) {
  const { slot, inv, w } = st, { cur, owned, buy } = candidates(st);
  const money = inv.profile?.money || 0;
  let h = `<div class="gz-qm-ph">${MOD_SLOT_LABEL[slot]}<em>${MOD_SLOT_EN[slot]}</em><button class="gz-qm-back" data-qm-back>← 一覧</button></div>`;
  if (cur) h += row('data-qm-detach', cur.id, `${def(cur).name} を外す`, '取り外す DETACH', '', 'danger', deltaHTML(w, slot, null));
  if (st.sandbox) {
    const { all } = candidates(st);
    for (const id of all) {
      if (cur && cur.id === id) continue;
      h += row(`data-qm-free="${id}"`, id, ITEMS[id].name, cur ? '交換 SWAP' : '装着 ATTACH', `<i class="gz-qm-rar" style="background:${rarityColor(id)}"></i>`, '', deltaHTML(w, slot, id));
    }
    if (!all.length) h += '<div class="gz-qm-none">この部位に付けられるパーツはない</div>';
    return h;
  }
  for (const o of owned) h += row(`data-qm-mount="${o.item.uid}"`, o.id, def(o.id).name, cur ? '交換（所持）SWAP' : '装着（所持）ATTACH', `×${o.n}`, '', deltaHTML(w, slot, o.id));
  if (!cur && !owned.length && !buy.length) h += '<div class="gz-qm-none">この部位に付けられるパーツを持っていない</div>';
  if (buy.length) {
    h += '<div class="gz-qm-psub">購入して装着<em>BUY &amp; ATTACH</em></div>';
    for (const b of buy.slice(0, 12)) {
      h += b.locked
        ? `<div class="gz-qm-opt off" data-qm-pv="${b.id}"><span class="gz-qm-oi">${itemIcon(b.id)}</span><span class="gz-qm-on">${esc(ITEMS[b.id].name)}<em>${esc(b.locked)} で解放</em></span></div>`
        : row(`data-qm-buy="${b.id}"`, b.id, ITEMS[b.id].name, '購入 BUY', `₵ ${fmt(b.price)}`, b.price > money ? 'poor' : '', deltaHTML(w, slot, b.id));
    }
  }
  return h;
}

const QM = { fill: '', gain: 'up', loss: 'dn' };   // class names of this screen's bars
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
      <i class="gz-qm-bar">${barHTML(a, b, QM)}</i>
      <b>${b > 100 ? `<u class="gz-over">${b}</u>` : b}${dv ? ` <small class="${dv > 0 ? 'up' : 'dn'}">${dv > 0 ? '▲+' : '▼−'}${Math.abs(dv)}</small>` : ''}</b></div>`;
  }).join('') + ((typeof ws.balance === 'number') ? (() => {
    const a = Math.round(ws.balance), b = typeof wn?.balance === 'number' ? Math.round(wn.balance) : a, dv = b - a;
    return `<div class="gz-qm-st"><span>重心安定性<em>BALANCE</em></span>
      <i class="gz-qm-bar">${barHTML(a, b, QM)}</i>
      <b>${b > 100 ? `<u class="gz-over">${b}</u>` : b}${dv ? ` <small class="${dv > 0 ? 'up' : 'dn'}">${dv > 0 ? '▲+' : '▼−'}${Math.abs(dv)}</small>` : ''}</b></div>`;
  })() : '') + `<div class="gz-qm-st"><span>装弾数<em>MAG</em></span><i></i><b>${wn ? wn.mag : ws.mag}${wn && wn.mag !== ws.mag ? ` <small class="${wn.mag > ws.mag ? 'up' : 'dn'}">${wn.mag > ws.mag ? '▲+' : '▼−'}${Math.abs(wn.mag - ws.mag)}</small>` : ''}</b></div>` + setHTML(w, wn && { ...w, mods: { ...(w.mods || {}), [pv.slot]: pv.id ? { id: pv.id } : null } });
}

function onClick(st, e) {
  const { inv, w } = st, t = e.target;
  if (t.closest('[data-qm-close]') || t === st.el) { userClose(st); return; }
  if (t.closest('[data-qm-full]')) { closeQuickMod(inv); inv.openGunsmith(w); return; }
  if (t.closest('[data-qm-reselect]')) { closeQuickMod(inv); st.onBack?.(); return; }
  if (t.closest('[data-qm-strip]')) {
    if (st.sandbox) { for (const s of MOD_SLOTS) if (w.mods?.[s]) detachMod(w, s); inv.sfx?.('mag_out'); } else inv.stripMods(w);
    done(st); return;
  }
  const rm = t.closest('[data-qm-detach-slot]');
  if (rm) { if (st.sandbox) detachMod(w, rm.dataset.qmDetachSlot); else inv.unmountMod(w, rm.dataset.qmDetachSlot); inv.sfx?.('mag_in'); done(st, st.slot); return; }
  const fr = t.closest('[data-qm-free]');
  if (fr && st.sandbox && st.slot) {   // range armory: mount a fresh copy, the old part just goes away
    attachMod(w, newItem(fr.dataset.qmFree));
    const cap = wstats(w).mag; if ((w.loaded || 0) > cap) takeTop(w, w.loaded - cap);
    inv.sfx?.('mag_in'); done(st, st.slot); return;
  }
  if (t.closest('[data-qm-back]')) { st.slot = null; inv.sfx?.('uiClick'); render(st); return; }
  const sl = t.closest('[data-qm-slot]');
  if (sl) { st.slot = st.slot === sl.dataset.qmSlot ? null : sl.dataset.qmSlot; inv.sfx?.('uiClick'); render(st); return; }
  const slot = st.slot;
  if (slot && t.closest('[data-qm-detach]')) {
    if (st.sandbox) detachMod(w, slot); else inv.unmountMod(w, slot);
    inv.sfx?.('mag_in'); done(st, st.sandbox ? slot : null); return;
  }
  const mt = t.closest('[data-qm-mount]');
  if (mt) {
    let m = null, from = null;
    // take the grid we found it in (inv.locate() misses stash boxes / items on other stash tabs)
    for (const g of inv.ammoSources()) { m = g.items.find((x) => x.uid === mt.dataset.qmMount); if (m) { from = { grid: g }; break; } }
    if (m && from && inv.mountMod(w, m, from)) { inv.sfx?.('mag_in'); done(st); }
    return;
  }
  const by = t.closest('[data-qm-buy]');
  if (slot && by) { if (buyAndMount(st, by.dataset.qmBuy)) done(st); }
}

function done(st, keep = null) {
  st.slot = keep;
  st.onChange?.();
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
  purchase(p, { id, cost: price, tid: o.tid });
  inv.sfx?.('buy');
  toast(`${d.name} を購入して装着  −₵ ${fmt(price)}`, 'good');
  return true;
}
