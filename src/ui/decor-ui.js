// ============================================================
// GREYZONE — 拠点タブ「模様替え」: the decor shop (src/hideout-decor.js).
// Left: compact catalogue (category chips, cards with icon / price / state).
// Right: the 3D room itself — clicking a card shows that item in its slot
// (試し置き, not saved) and eases the camera to it (hideout3d.js hooks
// setDecorPreview / decorFocus). Buying asks first (uiConfirm) and places
// the item; owned items can be placed / removed freely. Cosmetic only.
// ============================================================
import { DECOR, DECOR_CATS, DECOR_SLOTS, DECOR_BY_ID, ensureDecor, decorOwned, decorIsOn, decorLockLv, buyDecor, equipDecor, unequipDecor } from '../hideout-decor.js';
import { fmt, esc, toast, uiConfirm, BIG_SPEND } from './inventory-ui.js';
import './decor-ui.css';

// ------------------------------------------------------------ icons (inline SVG, 48×48)
const S = (body) => `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const ICON = {
  garland: S('<path d="M3 12 Q13 24 24 12 Q35 24 45 12" stroke="#8a8f84" stroke-width="1.5"/>' + [[8, 17, '#ffd27a'], [14, 19.5, '#ff5a40'], [20, 17.5, '#5aff7a'], [28, 17.5, '#5a9aff'], [34, 19.5, '#ffd27a'], [40, 17, '#ff5a40']].map(([x, y, c]) => `<circle cx="${x}" cy="${y + 3}" r="2.6" fill="${c}"/>`).join('') + '<path d="M3 30 Q13 42 24 30 Q35 42 45 30" stroke="#8a8f84" stroke-width="1.5"/>' + [[10, 37, '#5a9aff'], [18, 38, '#ffd27a'], [30, 38, '#5aff7a'], [38, 37, '#ff5a40']].map(([x, y, c]) => `<circle cx="${x}" cy="${y + 2}" r="2.6" fill="${c}"/>`).join('')),
  lantern: S('<path d="M24 3v6" stroke="#8a8f84" stroke-width="1.5"/><rect x="18" y="8" width="12" height="4" rx="1" fill="#2a2420"/><ellipse cx="24" cy="24" rx="12" ry="13" fill="#e8442a"/><path d="M13 24h22M15 18h18M15 30h18" stroke="#7a1a10" stroke-width="1"/><rect x="18" y="36" width="12" height="4" rx="1" fill="#2a2420"/><path d="M24 40v6" stroke="#e8442a" stroke-width="2"/>'),
  neon: S('<rect x="3" y="11" width="42" height="26" rx="2" fill="#111116" stroke="#3a3a44"/><text x="24" y="30" text-anchor="middle" font-size="15" font-weight="900" fill="#ff5fb0" font-family="sans-serif">灰域</text><path d="M9 33h30" stroke="#4fe0ff" stroke-width="1.5"/>'),
  lamp: S('<path d="M17 8h14l5 12H12z" fill="#e8dcc0" stroke="#b8a888"/><circle cx="24" cy="21" r="2.5" fill="#ffd27a"/><path d="M24 20v22" stroke="#b08a40" stroke-width="2"/><ellipse cx="24" cy="43" rx="7" ry="2" fill="#2a2a2a"/>'),
  alert: S('<rect x="16" y="35" width="16" height="6" rx="1" fill="#2a2a2a"/><path d="M17 35a7 9 0 0 1 14 0z" fill="#ff3a20"/><path d="M8 24l6 3M40 24l-6 3M24 12v6M12 14l5 5M36 14l-5 5" stroke="#ff6a40" stroke-width="2"/>'),
  poster_recruit: S('<rect x="11" y="4" width="26" height="40" fill="#c9a24a"/><path d="M11 30l26-5v5l-26 5z" fill="#7a1a14"/><circle cx="24" cy="15" r="5" fill="#1e1c16"/><path d="M15 29q2-9 9-9t9 9z" fill="#1e1c16"/><path d="M14 39h20" stroke="#f2e6c4" stroke-width="2.5"/>'),
  poster_tour: S('<rect x="11" y="4" width="26" height="40" fill="#d0603a"/><rect x="11" y="4" width="26" height="14" fill="#3a2050"/><circle cx="28" cy="23" r="5" fill="#ffe2a0"/><path d="M11 32h4v-7h3v4h4v-8h4v6h3v-4h4v5h4v6H11z" fill="#1e1622"/><path d="M15 39h18" stroke="#ffe2a0" stroke-width="2.5"/>'),
  flag: S('<path d="M8 6v38" stroke="#b08a40" stroke-width="2"/><path d="M9 8h31l-4 9 4 9H9z" fill="#2f3524" stroke="#c8a050"/><circle cx="19" cy="17" r="5" stroke="#c8a050" stroke-width="1.5"/><path d="M27 15h8M27 19h6" stroke="#e8dcb0" stroke-width="1.6"/>'),
  opmap: S('<rect x="3" y="10" width="42" height="28" fill="#cfc6a6" stroke="#6a4b2d" stroke-width="2"/><path d="M36 10q-4 14 3 28" stroke="#4a7ab0" stroke-width="3"/><path d="M6 31q10-12 16-3t12-8" stroke="#3a3a3a" stroke-width="1.5"/><circle cx="16" cy="22" r="2.5" stroke="#a3241c" stroke-width="1.5"/><circle cx="28" cy="20" r="2.5" stroke="#a3241c" stroke-width="1.5"/>'),
  clock: S('<circle cx="24" cy="24" r="18" fill="#ece6d2" stroke="#1a1814" stroke-width="3"/><path d="M24 24V13M24 24l7 4" stroke="#1a1814" stroke-width="2.5"/><path d="M24 24l-6 9" stroke="#c0302a" stroke-width="1"/><circle cx="24" cy="24" r="1.6" fill="#1a1814"/>'),
  boar: S('<path d="M24 4l14 6v16q0 12-14 18Q10 38 10 26V10z" fill="#6a4b2d" stroke="#3a2a1c"/><ellipse cx="24" cy="22" rx="8" ry="9" fill="#4a3424"/><ellipse cx="24" cy="30" rx="4.5" ry="3.5" fill="#2a1c14"/><path d="M19 30q-3-1-3-5M29 30q3-1 3-5" stroke="#e6dcc4" stroke-width="1.8"/><circle cx="20.5" cy="20" r="1.3" fill="#000"/><circle cx="27.5" cy="20" r="1.3" fill="#000"/>'),
  rug_mil: S('<rect x="4" y="12" width="40" height="24" fill="#4a5236" stroke="#2e3422" stroke-width="2"/><rect x="9" y="16" width="30" height="16" stroke="#a89a6a" stroke-width="1.5"/>'),
  rug_persia: S('<rect x="4" y="12" width="40" height="24" fill="#7a1418" stroke="#1c2450" stroke-width="3"/><path d="M24 17l9 7-9 7-9-7z" fill="#1c2450"/><ellipse cx="24" cy="24" rx="3.5" ry="2.5" fill="#d0a050"/><path d="M3 14v20M45 14v20" stroke="#e6dcc4" stroke-dasharray="1 2" stroke-width="2"/>'),
  rug_bear: S('<ellipse cx="26" cy="24" rx="13" ry="8" fill="#4a3424"/><path d="M18 18l-5-8M18 30l-5 8M33 18l5-9M33 30l5 9" stroke="#4a3424" stroke-width="5"/><circle cx="10" cy="24" r="6" fill="#5a4030"/><path d="M5 22l-2 2 2 2" stroke="#e6dcc4" stroke-width="1.2"/><circle cx="9" cy="21.5" r="1" fill="#000"/>'),
  carpet: S('<path d="M19 44l3-40h4l3 40z" fill="#8a1016" stroke="#d0a050"/><circle cx="12" cy="34" r="2.5" fill="#b08a40"/><path d="M12 36v8M36 36v8" stroke="#b08a40" stroke-width="2"/><circle cx="36" cy="34" r="2.5" fill="#b08a40"/><path d="M12 35q12 6 0 0" stroke="#5a0a10"/>'),
  sofa: S('<rect x="6" y="16" width="36" height="14" rx="3" fill="#5a3020"/><rect x="3" y="22" width="8" height="14" rx="3" fill="#4a2618"/><rect x="37" y="22" width="8" height="14" rx="3" fill="#4a2618"/><rect x="10" y="27" width="28" height="9" fill="#6a3a26"/><path d="M24 27v9" stroke="#3a1a10"/><path d="M8 36v4M40 36v4" stroke="#6a4b2d" stroke-width="2"/>'),
  chester: S('<rect x="6" y="14" width="36" height="16" rx="3" fill="#1d3a2a"/>' + [12, 18, 24, 30, 36].map((x) => `<circle cx="${x}" cy="20" r="1.1" fill="#0e1e14"/><circle cx="${x - 3}" cy="25" r="1.1" fill="#0e1e14"/>`).join('') + '<rect x="2" y="21" width="9" height="15" rx="4" fill="#173022"/><rect x="37" y="21" width="9" height="15" rx="4" fill="#173022"/><rect x="10" y="28" width="28" height="8" fill="#22442f"/><path d="M4 36h40" stroke="#d8aa45" stroke-dasharray="1 2"/>'),
  armchair: S('<rect x="12" y="10" width="24" height="20" rx="3" fill="#8a6a2a"/><rect x="7" y="20" width="8" height="18" rx="3" fill="#5e4a1e"/><rect x="33" y="20" width="8" height="18" rx="3" fill="#5e4a1e"/><rect x="14" y="28" width="20" height="9" fill="#9a7a34"/><path d="M10 38v5M38 38v5" stroke="#6a4b2d" stroke-width="2"/>'),
  arcade: S('<path d="M13 4h22v40H13z" fill="#1a1622" stroke="#5a2a8a" stroke-width="2"/><rect x="15" y="6" width="18" height="5" fill="#a0205a"/><rect x="16" y="13" width="16" height="12" fill="#05060e" stroke="#2a2a3a"/><path d="M19 18h2M23 18h2M27 18h2M22 22h4" stroke="#7dff8a" stroke-width="1.6"/><rect x="14" y="27" width="20" height="5" fill="#26202e"/><circle cx="19" cy="29.5" r="1.5" fill="#e04040"/><circle cx="26" cy="29.5" r="1.3" fill="#3a8aff"/><circle cx="30" cy="29.5" r="1.3" fill="#ffd03a"/>'),
  jukebox: S('<path d="M10 44V22a14 14 0 0 1 28 0v22z" fill="#6a4b2d" stroke="#d8dce0"/><path d="M13 44V22a11 11 0 0 1 22 0v22" stroke="#ff7a3a" stroke-width="2"/><path d="M16 44V23a8 8 0 0 1 16 0v21" stroke="#ffd23a" stroke-width="1.5"/><rect x="18" y="20" width="12" height="7" fill="#1a1612"/><path d="M17 33h14M17 36h14M17 39h14" stroke="#d8dce0"/>'),
  plant: S('<path d="M17 32h14l-2 12H19z" fill="#9a5434"/><path d="M24 32V18M24 26l-9-8M24 24l9-9M24 30l-11-4M24 30l11-3" stroke="#2f6a32" stroke-width="2"/><ellipse cx="14" cy="16" rx="6" ry="3.5" fill="#3f8a3a" transform="rotate(-30 14 16)"/><ellipse cx="34" cy="13" rx="6" ry="3.5" fill="#2f6a32" transform="rotate(35 34 13)"/><ellipse cx="24" cy="11" rx="4" ry="6" fill="#4f8a3a"/><ellipse cx="12" cy="26" rx="5" ry="3" fill="#2f6a32"/><ellipse cx="36" cy="26" rx="5" ry="3" fill="#3f8a3a"/>'),
  fridge: S('<rect x="13" y="4" width="22" height="40" rx="4" fill="#d8d0b8" stroke="#a89f88"/><path d="M13 18h22" stroke="#7a7466" stroke-width="1.5"/><path d="M17 9v6M17 22v10" stroke="#9aa0a6" stroke-width="2.5"/><rect x="25" y="25" width="4" height="4" fill="#c0302a"/><rect x="28" y="31" width="4" height="4" fill="#2a6ab0"/>'),
  sandbag: S('<path d="M24 2v8" stroke="#3a3a3a" stroke-width="1.5"/><path d="M24 10l-6 5M24 10l6 5" stroke="#1a1a1a"/><rect x="16" y="14" width="16" height="30" rx="5" fill="#7a1a14"/><path d="M16 21h16M16 36h16" stroke="#d6d4c8" stroke-width="2.5"/>'),
  aquarium: S('<rect x="5" y="9" width="38" height="24" fill="#1e6a90" stroke="#111" stroke-width="2"/><rect x="5" y="9" width="38" height="3" fill="#bfe8ff"/><path d="M8 33q2-8 0-12M13 33q-1-6 1-9M37 33q2-8 0-11" stroke="#3a9a5a" stroke-width="1.6"/><path d="M19 20l5 3-5 3zM24 23a4 2.6 0 1 0 0-.1" fill="#ff7a2a"/><path d="M29 16l4 2-4 2zM33 18a3 2 0 1 0 0-.1" fill="#ffd23a"/><rect x="5" y="33" width="38" height="11" fill="#1a1612"/>'),
  heron: S('<rect x="14" y="38" width="20" height="6" fill="#d8d6d0"/><rect x="12" y="36" width="24" height="3" fill="#2a2a2c"/><path d="M22 36v-8M26 36v-8" stroke="#d8aa45" stroke-width="1.5"/><ellipse cx="24" cy="24" rx="6" ry="5" fill="#d8aa45" transform="rotate(-25 24 24)"/><path d="M27 21q4-6 1-10t-2-5" stroke="#d8aa45" stroke-width="3"/><path d="M26 6l12 2-12 1z" fill="#e8c060"/>'),
};
ICON.flag_hunt = ICON.flag.replace('#2f3524', '#7a1a16'); ICON.poster_hunt = ICON.poster_recruit; ICON.neon_hunt = ICON.neon.replace('灰域', '討伐').replace('#ff5fb0', '#ff5a40').replace('#4fe0ff', '#ffb040');

// ------------------------------------------------------------ mount
const room = (h) => h.game?.room3d || null;

/** Build the 模様替え view into `host` (re-callable: keeps the selection / category / scroll). */
export function mountDecor(host, h) {
  const p = h.profile;
  ensureDecor(p);
  if (!h.decorCat) h.decorCat = 'all';
  host.innerHTML = `<section class="gz-panel dc-shop">
      <header class="gz-ph"><span class="gz-ph-jp">模様替え</span><span class="gz-ph-en">DECOR</span><span class="gz-ph-extra" data-dc-sum></span></header>
      <div class="dc-cats" data-dc-cats></div>
      <div class="dc-list" data-dc-list></div>
    </section>
    <div class="dc-cap" data-dc-cap></div>`;

  const list = host.querySelector('[data-dc-list]');
  function render() {
    const s = ensureDecor(p);
    const known = s.owned.filter((id) => DECOR_BY_ID[id]);
    const onN = DECOR.filter((d) => decorIsOn(p, d.id)).length;
    host.querySelector('[data-dc-sum]').textContent = `所持 ${known.length} / ${DECOR.length} · 配置 ${onN} · 見た目だけの変更`;
    const cats = [['all', 'すべて'], ...DECOR_CATS.map(([k, jp]) => [k, jp]), ['own', '所持品']];
    host.querySelector('[data-dc-cats]').innerHTML = cats.map(([k, jp]) => `<button type="button" class="${h.decorCat === k ? 'on' : ''}" data-dc-cat="${k}">${jp}</button>`).join('');
    const scroll = list.scrollTop;
    const groups = h.decorCat === 'own' ? [['own', '所持品', DECOR.filter((d) => decorOwned(p, d.id))]]
      : DECOR_CATS.filter(([k]) => h.decorCat === 'all' || h.decorCat === k).map(([k, jp, en]) => [k, `${jp}<em>${en}</em>`, DECOR.filter((d) => d.cat === k)]);
    list.innerHTML = groups.map(([k, title, items]) => `<div class="dc-group"><h4>${title}</h4>${items.length ? items.map(card).join('') : '<div class="dc-empty">まだ何も持っていない</div>'}</div>`).join('');
    list.scrollTop = scroll;
    renderCap();
  }
  function card(d) {
    const own = decorOwned(p, d.id), on = own && decorIsOn(p, d.id), lock = own ? 0 : decorLockLv(p, d.id), poor = !own && p.money < d.price;
    let act;
    if (on) act = `<span class="dc-tag">配置中</span><button type="button" class="gz-btn" data-dc-off="${d.id}">外す</button>`;
    else if (own) act = `<button type="button" class="gz-btn gz-btn-primary" data-dc-on="${d.id}">配置</button>`;
    else if (d.forge) act = '<span class="dc-price">討伐工房で製作</span>';
    else if (lock) act = `<span class="dc-price">₵ ${fmt(d.price)}</span><button type="button" class="gz-btn" disabled>Lv${lock}で解放</button>`;
    else act = `<span class="dc-price${poor ? ' dc-poor' : ''}">₵ ${fmt(d.price)}</span><button type="button" class="gz-btn gz-btn-primary" data-dc-buy="${d.id}"${poor ? ' disabled title="資金が足りない"' : ''}>購入</button>`;
    const cls = `dc-card${on ? ' dc-on' : own ? ' dc-own' : ''}${lock ? ' dc-lock' : ''}${h.decorSel === d.id ? ' dc-sel' : ''}`;
    return `<div class="${cls}" data-dc-id="${d.id}" title="${esc(d.blurb)}">
      <div class="dc-ico">${ICON[d.id] || ''}</div>
      <div class="dc-info"><b>${esc(d.name)}</b><span>${esc(DECOR_SLOTS[d.slot]?.jp || '')} · ${esc(d.blurb)}</span></div>
      <div class="dc-act">${act}</div></div>`;
  }
  function renderCap() {
    const cap = host.querySelector('[data-dc-cap]'), d = DECOR_BY_ID[h.decorSel];
    if (!d) { cap.classList.remove('on'); cap.innerHTML = room(h) ? '' : '<small>3D表示がオフのためプレビューできない</small>'; cap.classList.toggle('on', !room(h)); return; }
    const own = decorOwned(p, d.id), on = own && decorIsOn(p, d.id);
    cap.classList.add('on');
    cap.innerHTML = `<b>${esc(d.name)}</b><em>${d.en} · ${esc(DECOR_SLOTS[d.slot]?.jp || '')}</em><span class="${on ? 'ok' : ''}">${on ? '配置中' : own ? '試し置き中 — 「配置」で確定' : '試し置き中 — 購入すると配置される'}</span>`;
  }
  /** Select (preview + camera) or deselect a card. */
  function select(id) {
    h.decorSel = id && DECOR_BY_ID[id] ? id : null;
    const R = room(h);
    if (R) {
      R.setDecorPreview(h.decorSel);
      R.decorFocus(h.decorSel ? DECOR_BY_ID[h.decorSel].slot : null, previewX(host));
    }
    for (const el of list.querySelectorAll('.dc-card')) {
      el.classList.toggle('dc-sel', el.dataset.dcId === h.decorSel);
      if (el.dataset.dcId === h.decorSel) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    renderCap();
  }
  const saved = () => { try { h.onInvChange(); } catch (e) { console.error(e); } room(h)?.decorRefresh(); render(); };

  let asking = false;
  host.addEventListener('click', async (e) => {
    const t = e.target;
    const cat = t.closest('[data-dc-cat]');
    if (cat) { h.sfx('uiClick'); h.decorCat = cat.dataset.dcCat; list.scrollTop = 0; render(); return; }
    const buy = t.closest('[data-dc-buy]');
    if (buy) {
      const d = DECOR_BY_ID[buy.dataset.dcBuy]; if (!d || asking) return;
      if (h.decorSel !== d.id) select(d.id);
      asking = true;
      let ok = false;
      try { ok = await uiConfirm(`「${d.name}」を購入しますか？`, { title: '模様替え', titleEn: 'DECOR', ok: `購入 ₵ ${fmt(d.price)}`, safe: d.price >= BIG_SPEND, sub: `${DECOR_SLOTS[d.slot]?.jp || ''}に配置される。見た目だけの変更で、能力への効果はない。` }); } finally { asking = false; }
      if (!ok || !host.isConnected) return;
      const r = buyDecor(p, d.id);
      if (!r.ok) { toast(r.why, 'warn'); h.sfx('uiClick'); render(); return; }
      h.sfx('buy');
      toast(`「${d.name}」を購入して配置した  −₵ ${fmt(d.price)}`, 'good');
      saved();
      return;
    }
    const on = t.closest('[data-dc-on]');
    if (on) {
      const d = DECOR_BY_ID[on.dataset.dcOn];
      if (d && equipDecor(p, d.id)) { h.sfx('uiClick'); toast(`「${d.name}」を配置した`, 'good'); if (h.decorSel !== d.id) select(d.id); saved(); }
      return;
    }
    const off = t.closest('[data-dc-off]');
    if (off) {
      const d = DECOR_BY_ID[off.dataset.dcOff];
      if (d && unequipDecor(p, d.id)) { h.sfx('uiClick'); toast(`「${d.name}」を外した`, 'info'); if (h.decorSel === d.id) { h.decorSel = null; room(h)?.setDecorPreview(null); } saved(); }
      return;
    }
    const c = t.closest('[data-dc-id]');
    if (c) { h.sfx('uiClick'); select(h.decorSel === c.dataset.dcId ? null : c.dataset.dcId); }
  });

  render();
  // re-entering with a selection: re-apply after hideout.setTab's roomFocus(tab) so the camera / preview stick
  if (h.decorSel) queueMicrotask(() => { if (host.isConnected && h.decorSel) select(h.decorSel); });
}

/** Leaving the shop (facilities sub-tab): drop the preview and give the camera back. */
export function leaveDecor(h) {
  h.decorSel = null;
  const R = room(h);
  if (R) { R.setDecorPreview(null); R.decorFocus(null); }
}

/** Where the preview item should sit on screen (NDC x): centre of the room area right of the shop panel. */
function previewX(host) {
  const panel = host.querySelector('.dc-shop'), W = innerWidth || 1;
  const right = panel ? panel.getBoundingClientRect().right : W * 0.45;
  return Math.max(0, Math.min(0.6, ((right + W) / 2 / W) * 2 - 1));
}
