// ============================================================
// GREYZONE — trader tab UI (商人の選択・信頼度・カタログ).
// Trader selector (portrait cards with LL badge) + the selected trader's
// loyalty panel and catalog, and the "sell to" switch for the stash.
// Data / prices live in src/traders.js.
// ============================================================
import { purchase, buyRoom, limitText } from '../econ-funds.js';
import { ITEMS } from '../items.js';
import { newItem } from '../inventory.js';
import { rarityColor, rarityOf, ammoLv, RARITY } from '../rarity.js';
import './traders-polish.css';
import { itemIcon } from './icons.js';
import { fmt, esc, toast } from './inventory-ui.js';
import { marketTagHTML, mountMarketPanel } from '../market.js';
import { openMarketView } from './market-view.js';
import { TRADERS, TRADER, MAX_LL, stockOf, offerFor, bestOffer, loyalty, loyaltyInfo, recordTrade, ensureTraders } from '../traders.js';
import { keyStats, buyCount } from './hideout.js';
import { autoInstallBoxes, stashGrids } from '../stash-box.js';

const CATS = [
  ['weapon', '武器', 'WEAPONS', (d) => d.type === 'weapon'],
  ['melee', '近接', 'MELEE', (d) => d.type === 'melee'],
  ['ammo', '弾薬', 'AMMUNITION', (d) => d.type === 'ammo'],
  ['armor', '防具', 'PROTECTION', (d) => d.type === 'armor' || d.type === 'helmet'],
  ['armrig', '防弾リグ', 'ARMORED RIGS', (d) => d.type === 'rig' && !!d.armorClass],
  ['backpack', 'バッグ・リグ', 'BAGS / RIGS', (d) => d.type === 'backpack' || (d.type === 'rig' && !d.armorClass)],
  ['mod', 'アタッチメント', 'ATTACHMENTS', (d) => d.type === 'mod'],
  ['med', '医薬品', 'MEDICAL', (d) => d.type === 'med'],
  ['material', '素材', 'MATERIALS', (d) => d.type === 'loot'],
  ['key', '鍵', 'KEYS', (d) => d.type === 'key' || d.type === 'case'],
  ['throwable', '投擲', 'THROWABLES', (d) => d.type === 'throwable'],
  ['box', '倉庫拡張', 'STORAGE', (d) => d.type === 'box'],   // stash boxes (stash-box.js)
];
const catOf = (d) => CATS.find((c) => c[3](d))?.[0] || 'other';
/** Keys and keycards one has, wherever they lie (stash, boxes, pouches, key cases, what is worn): id → how many. */
function ownedKeys(p) {
  const n = new Map();
  const walk = (it) => { if (!it) return; if (ITEMS[it.id]?.type === 'key') n.set(it.id, (n.get(it.id) || 0) + 1); for (const c of it.grid?.items || []) walk(c); };
  for (const g of [...stashGrids(p), p.keys, p.pockets, p.secure]) for (const it of g?.items || []) walk(it);
  Object.values(p.equip || {}).forEach(walk);
  return n;
}
const KEY_FILTERS = [['all', 'すべて'], ['none', '未所持'], ['have', '所持']];

// ------------------------------------------------------------ portraits (inline SVG, original art)
const FACE = {
  haisagi: { bg: '#2a2f2a', jacket: '#4a5040', skin: '#c8a07a', extra: `
    <path d="M19 22 C19 11 45 11 45 22 L47 23 L17 23 Z" fill="#5d625a"/><rect x="14" y="22" width="22" height="3" rx="1.5" fill="#4a4e47"/>
    <path d="M22 31 C23 41 41 41 42 31 C40 36 24 36 22 31 Z" fill="#9a9a92"/><path d="M27 33 h10" stroke="#6d6c66" stroke-width="1.4"/>
    <path d="M18 27 C16 16 48 16 46 27" fill="none" stroke="#1d201c" stroke-width="2"/><rect x="15" y="25" width="5" height="8" rx="2" fill="#1d201c"/><path d="M17 33 C18 38 22 39 25 38" stroke="#1d201c" stroke-width="1.3" fill="none"/>
    <path d="M26 27 h4 M34 27 h4" stroke="#2a2420" stroke-width="1.6" stroke-linecap="round"/>` },
  iwatsubame: { bg: '#30291f', jacket: '#6b4f30', skin: '#b98a63', extra: `
    <path d="M20 22 C20 12 44 12 44 22 Z" fill="#3b3227"/>
    <rect x="19" y="18" width="26" height="3" fill="#2a241c"/><circle cx="27" cy="19.5" r="4.2" fill="#24201a" stroke="#c08a42" stroke-width="1.4"/><circle cx="37" cy="19.5" r="4.2" fill="#24201a" stroke="#c08a42" stroke-width="1.4"/>
    <circle cx="26" cy="18.5" r="1.2" fill="#e6c27a" opacity=".7"/><circle cx="36" cy="18.5" r="1.2" fill="#e6c27a" opacity=".7"/>
    <path d="M26 28 h4 M34 28 h4" stroke="#2a2018" stroke-width="1.6" stroke-linecap="round"/><path d="M27 33.5 C30 32 34 32 37 33.5" stroke="#3b2a1c" stroke-width="2" fill="none"/>
    <path d="M14 47 C22 41 42 41 50 47 L50 52 C42 47 22 47 14 52 Z" fill="#a0442e"/>` },
  shirakaba: { bg: '#262c2b', jacket: '#d4d2c8', skin: '#e0bc98', extra: `
    <path d="M20 21 C20 11 44 11 44 21 L44 23 L20 23 Z" fill="#ecebe4"/><path d="M30 14.5 h4 v2.5 h2.5 v4 h-2.5 v2.5 h-4 v-2.5 h-2.5 v-4 h2.5 Z" fill="#5f9a6a"/>
    <circle cx="27.5" cy="27" r="3.4" fill="none" stroke="#3a3c3a" stroke-width="1.2"/><circle cx="36.5" cy="27" r="3.4" fill="none" stroke="#3a3c3a" stroke-width="1.2"/><path d="M31 27 h2" stroke="#3a3c3a" stroke-width="1.2"/>
    <path d="M22 31 Q32 29 42 31 L41 37 Q32 42 23 37 Z" fill="#9cc3c7"/><path d="M22 32 L18 29 M42 32 L46 29" stroke="#9cc3c7" stroke-width="1"/>
    <path d="M27 50 L32 56 L37 50" stroke="#5f9a6a" stroke-width="2" fill="none"/>` },
  karasu: { bg: '#1e2226', jacket: '#2c3138', skin: '#a98b70', extra: `
    <path d="M15 34 C13 12 51 12 49 34 L45 34 C45 20 19 20 19 34 Z" fill="#272b31"/>
    <path d="M25 26.5 l5 1 M34 27.5 l5 -1" stroke="#1a1612" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M26 34 C29 37 35 37 39 33" stroke="#3b2a22" stroke-width="1.6" fill="none"/><rect x="33" y="34" width="2" height="2" fill="#e8c35a"/>
    <path d="M38 23 L41 31" stroke="#7a5a4a" stroke-width="1.1"/>
    <path d="M24 47 C28 52 36 52 40 47" stroke="#4a515a" stroke-width="2" fill="none"/>` },
  yotaka: { bg: '#1d1a26', jacket: '#2a2436', skin: '#2a2436', extra: `
    <path d="M13 40 C10 10 54 10 51 40 L45 44 L19 44 Z" fill="#231e2e"/>
    <path d="M21 24 Q32 19 43 24 L43 36 Q32 42 21 36 Z" fill="#0e0c13"/>
    <ellipse cx="27.5" cy="28.5" rx="2.6" ry="1.4" fill="#b896ff"/><ellipse cx="36.5" cy="28.5" rx="2.6" ry="1.4" fill="#b896ff"/>
    <ellipse cx="27.5" cy="28.5" rx="5" ry="3" fill="#8a6ad0" opacity=".25"/><ellipse cx="36.5" cy="28.5" rx="5" ry="3" fill="#8a6ad0" opacity=".25"/>
    <path d="M32 46 L30 52 L32 58 L34 52 Z" fill="#8a6ad0" opacity=".7"/>` },
};
export function portraitSVG(tid) {
  const f = FACE[tid] || FACE.haisagi, t = TRADER[tid];
  return `<svg class="tr-portrait" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="trg-${tid}" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${t?.color || '#888'}" stop-opacity=".35"/><stop offset="1" stop-color="${f.bg}"/></radialGradient></defs>
    <rect width="64" height="64" fill="url(#trg-${tid})"/>
    <path d="M4 64 C6 49 18 44 32 44 C46 44 58 49 60 64 Z" fill="${f.jacket}"/>
    <rect x="27" y="35" width="10" height="10" fill="${f.skin}" opacity=".85"/>
    <ellipse cx="32" cy="27" rx="11" ry="13" fill="${f.skin}"/>
    ${f.extra}
  </svg>`;
}

const pips = (ll) => `<span class="tr-pips">${Array.from({ length: MAX_LL }, (_, i) => `<i class="${i < ll ? 'on' : ''}"></i>`).join('')}</span>`;
const pct = (v) => `${Math.round(v * 1000) / 10}%`;

// ------------------------------------------------------------ mount / render
/** Build the trader tab into `body` (called by Hideout.setTab('trader')). */
export function mountTraderTab(h, body) {
  const p = h.profile;
  ensureTraders(p);
  if (!TRADER[h.trader]) h.trader = TRADERS[0].id;
  if (!h.sellTo) h.sellTo = 'best';
  body.innerHTML = `<div class="gz-trader tr-root" data-tr-root>
    <section class="gz-panel gz-cat">
      <header class="gz-ph"><span class="gz-ph-jp">商人</span><span class="gz-ph-en">TRADERS</span><span class="gz-ph-extra">信頼度 LL1–4 · 取引するほど品揃え・価格が良くなる</span></header>
      <div class="gz-pb">
        <div class="tr-cards" data-tr-cards></div>
        <div class="gz-trader-id tr-detail" data-tr-detail></div>
        <div class="gz-cat-tabs" data-tr-tabs></div>
        <div class="gz-cat-list" data-tr-list></div>
      </div>
    </section>
    <div class="tr-right">
      <div class="tr-sellto" data-tr-sellto></div>
      <div class="gz-trader-stash" data-inv></div>
    </div>
  </div>`;
  const root = body.querySelector('[data-tr-root]');
  root.addEventListener('click', (e) => onClick(h, e), { signal: h.ac?.signal });
  renderAll(h);
  h.invTrader.root = body.querySelector('[data-inv]');
  h.invTrader.sellTo = h.sellTo === 'cur' ? h.trader : null;
  h.invTrader.open({ profile: p, mode: 'stash', view: 'trader' });
}

/** Open the 商人 tab with trader `tid` selected (the 3D room's trader characters call this). */
export function openTrader(h, tid) {
  if (!h || h.mode !== 'menu' || !TRADER[tid]) return false;
  h.trader = tid;
  if (h.invTrader) h.invTrader.sellTo = h.sellTo === 'cur' ? tid : null;
  h.setTab('trader', true);
  const list = h.root.querySelector('[data-tr-list]'); if (list) list.scrollTop = 0;
  return true;
}

function renderAll(h) {
  renderCards(h);
  renderDetail(h);
  renderCatalog(h);
  renderSellTo(h);
}

/** Refresh after money / stash / loyalty changes (keeps scroll). */
export function refreshTraderTab(h) {
  if (!h.root.querySelector('[data-tr-root]')) return;
  renderCards(h);
  renderDetail(h);
  renderCatalog(h);
  renderSellTo(h);
}

function renderCards(h) {
  const el = h.root.querySelector('[data-tr-cards]');
  if (!el) return;
  const p = h.profile;
  el.innerHTML = TRADERS.map((t) => {
    const I = loyaltyInfo(p, t.id);
    return `<button class="tr-card${h.trader === t.id ? ' gz-active' : ''}" data-tr-pick="${t.id}" style="--tc:${t.color}" title="${esc(t.name)} — ${esc(t.role)}">
      <div class="tr-card-pic">${portraitSVG(t.id)}<b class="tr-ll">LL${I.ll}</b></div>
      <div class="tr-card-n"><b>${esc(t.short)}</b><em>${t.en}</em>
      <div class="tr-bar"><i style="width:${Math.round((I.max ? 1 : I.frac) * 100)}%"></i></div></div>
    </button>`;
  }).join('');
}

function renderDetail(h) {
  const el = h.root.querySelector('[data-tr-detail]');
  if (!el) return;
  const p = h.profile, t = TRADER[h.trader], I = loyaltyInfo(p, t.id);
  const reqs = I.max ? `<div class="tr-max">最高信頼度に到達 <em>MAX LOYALTY</em></div>` : I.reqs.map((r) => `<div class="tr-req${r.ok ? ' ok' : ''}">
      <span>${r.jp}<em>${r.en}</em></span><div class="tr-bar"><i style="width:${Math.round(r.frac * 100)}%"></i></div>
      <b>${r.money ? `₵ ${fmt(r.have)} / ${fmt(r.need)}` : `${r.have} / ${r.need}`}</b></div>`).join('');
  const nx = I.next;
  const unl = nx ? nx.unlocks : [];
  const unlockHTML = nx ? `<div class="tr-next"><span>LL${nx.ll} で解放<em>NEXT</em></span>
      <div class="tr-next-items">${unl.slice(0, 10).map((id) => `<i style="--tint:${rarityColor(ITEMS[id])}" title="${esc(ITEMS[id].name)}">${itemIcon(ITEMS[id])}</i>`).join('')}${unl.length > 10 ? `<small>+${unl.length - 10}</small>` : ''}${unl.length ? '' : '<small>新商品なし</small>'}</div>
      <small class="tr-next-perk">割引 −${pct(nx.discount)} · 買取 +${pct(nx.sellBonus)}</small></div>` : '';
  el.innerHTML = `<div class="tr-detail-pic" style="--tc:${t.color}">${portraitSVG(t.id)}</div>
    <div class="tr-detail-main">
      <div class="tr-detail-h"><b>${esc(t.name)}</b><em class="gz-ph-en">${t.en}</em><span class="tr-badge">LL${I.ll}</span>${pips(I.ll)}</div>
      <span class="tr-blurb">${esc(t.blurb)}</span>
      <span class="tr-role">取扱 <b>${esc(t.role)}</b></span>
      <div class="tr-perks"><span title="${esc(t.role)}">割引 <b>${I.discount ? `−${pct(I.discount)}` : '—'}</b></span><span>買取 <b>+${pct(I.sellBonus)}</b></span>${t.markup > 1 ? `<span class="tr-warn">闇市 ×${t.markup}</span>` : ''}<span title="累計 買 ₵ ${fmt(I.bought)} / 売 ₵ ${fmt(I.sold)}">累計 <b>₵ ${fmt(I.bought + I.sold)}</b></span></div>
    </div>
    <div class="tr-loyal"><div class="tr-loyal-h">信頼度<em>LOYALTY</em>${I.max ? '' : `<small>→ LL${I.ll + 1}</small>`}</div>${reqs}${unlockHTML}</div>`;
}

function renderCatalog(h) {
  const tabsEl = h.root.querySelector('[data-tr-tabs]');
  const listEl = h.root.querySelector('[data-tr-list]');
  if (!tabsEl || !listEl) return;
  const p = h.profile, tid = h.trader, money = p.money;
  const ids = stockOf(tid);
  const cats = CATS.filter((c) => ids.some((id) => c[3](ITEMS[id])));
  if (h.cat !== 'all' && !cats.some((c) => c[0] === h.cat)) h.cat = 'all';
  tabsEl.innerHTML = [['all', 'すべて', 'ALL'], ...cats].map(([k, jp, en]) =>
    `<button class="gz-cat-tab${h.cat === k ? ' gz-active' : ''}" data-tr-cat="${k}">${jp}<em>${en}</em></button>`).join('');
  const scroll = listEl.scrollTop;
  const have = ownedKeys(p);
  const keep = (id) => { if (h.cat !== 'key' || !h.keyFilter || h.keyFilter === 'all') return true; return ITEMS[id].type === 'key' && (have.has(id) === (h.keyFilter === 'have')); };
  const bar = h.cat !== 'key' ? '' : `<div class="tr-keyf">${KEY_FILTERS.map(([k, jp]) => {
    const keys = ids.filter((id) => ITEMS[id].type === 'key'), c = k === 'all' ? keys.length : keys.filter((id) => have.has(id) === (k === 'have')).length;
    return `<button class="gz-cat-tab${(h.keyFilter || 'all') === k ? ' gz-active' : ''}" data-tr-keyf="${k}">${jp}<em>${c}</em></button>`;
  }).join('')}</div>`;
  listEl.innerHTML = bar + (cats.filter(([k]) => h.cat === 'all' || h.cat === k).map(([k, jp, en]) => {
    const isA = (id) => ITEMS[id].type === 'ammo';
    const rowOf = (id) => {   // ammo: per caliber, Lv1 → Lv5 top to bottom
      const d = ITEMS[id], o = offerFor(tid, id, p), n = buyCount(d), price = o.unit * n;
      const best = bestOffer(id, p);
      const alt = best && !best.locked && best.tid !== tid && best.unit < o.unit ? `<small class="tr-alt" title="${esc(TRADER[best.tid].name)}の方が安い">最安 ${esc(TRADER[best.tid].short)} ₵ ${fmt(best.unit * n)}</small>` : '';
      const owned = d.type === 'melee' && p.melee.owned.includes(id);
      const btn = o.lockLv ? `<button class="gz-btn" disabled title="プレイヤーレベル${o.minLv}で解放">Lv.${o.minLv} 解放</button>`
        : o.lockLL ? `<button class="gz-btn tr-llbtn" disabled title="${esc(TRADER[tid].short)}の信頼度 LL${o.needLL} で解放">LL${o.needLL} 解放</button>`
        : owned ? '<button class="gz-btn" disabled>所持済 OWNED</button>'
        : `<button class="gz-btn" data-tr-buy-btn="${id}">購入 BUY</button>`;
      return `<div class="gz-cat-row tr-row${price > money ? ' gz-poor' : ''}${o.locked ? ' gz-cat-locked' : ''}" data-tr-buy="${id}" data-price="${price}" style="--tint:${rarityColor(d)};border-left:4px solid ${rarityColor(d)}">
        <div class="gz-cat-icon">${itemIcon(d)}${o.needLL > 1 ? `<b class="tr-row-ll">LL${o.needLL}</b>` : ''}</div>
        <div class="gz-cat-name"><b>${d.type === 'ammo' ? `<i class="tr-lv" style="background:${rarityColor(d)}">Lv${ammoLv(d)}</i>` : ''}${esc(d.name)}${n > 1 ? ` <small style="color:var(--gz-dim)">×${n}</small>` : ''}</b><span>${d.type !== 'key' ? '' : have.has(id) ? `<i class="tr-own">所持 ×${have.get(id)}</i>` : '<i class="tr-own tr-none">未所持</i>'}${keyStats(d)}</span></div>
        <div class="gz-cat-price">${marketTagHTML(id, { compact: true })}₵ ${fmt(price)}${n > 1 ? `<small>₵ ${fmt(o.unit)} / 発</small>` : `<small>${d.w}×${d.h}</small>`}${alt}</div>
        ${btn}
      </div>`;
    };
    const list = ids.filter((id) => catOf(ITEMS[id]) === k && keep(id));
    if (!list.length) return '';
    let rows;
    if (k === 'ammo') rows = list.sort((a, b) => String(ITEMS[a].caliber).localeCompare(String(ITEMS[b].caliber)) || rarityOf(a) - rarityOf(b)).map(rowOf).join('');   // ammo: per caliber, Lv1 → Lv5
    else {   // rarity groups, low → high; price-sorted inside a group (locked items stay in their tier)
      const unitP = (id) => offerFor(tid, id, p).unit * buyCount(ITEMS[id]);
      const tiers = [...new Set(list.map((id) => rarityOf(id)))].sort((x, y) => x - y);
      rows = tiers.map((t) => {
        const R = RARITY[t], g = list.filter((id) => rarityOf(id) === t).sort((x, y) => unitP(x) - unitP(y));
        return `<div class="tr-rar" style="--rc:${R.color}"><i></i><b>${R.name}</b><em>${R.en}</em><span>${g.length}</span></div>${g.map(rowOf).join('')}`;
      }).join('');
    }
    return `<div class="gz-cat-group"><h4>${jp}<em>${en}</em></h4>${rows}</div>`;
  }).join('') || `<div class="tr-empty">${bar ? '該当する鍵はない' : '取扱商品なし'}</div>`);
  listEl.scrollTop = scroll;
  // market panel (loot prices) belongs with the fence
  const host = h.root.querySelector('.tr-root');
  host?.querySelector('[data-market]')?.remove();
  if (TRADER[tid].fence) mountMarketPanel(host);
}

function renderSellTo(h) {
  const el = h.root.querySelector('[data-tr-sellto]');
  if (!el) return;
  const t = TRADER[h.trader];
  el.innerHTML = `<span class="tr-st-l">売却先<em>SELL TO</em></span>
    <button class="${h.sellTo !== 'cur' ? 'gz-active' : ''}" data-tr-sellto-set="best" title="最高値の商人に売る">最高値<em>BEST</em></button>
    <button class="${h.sellTo === 'cur' ? 'gz-active' : ''}" data-tr-sellto-set="cur" title="${esc(t.short)}に売る">${esc(t.short)}<em>THIS</em></button>
    <button class="tr-mkbtn" data-tr-mk>相場<em>MARKET</em></button>
    <small title="右クリックで商人ごとの買取額を比較">右クリックで比較</small>`;
}

// ------------------------------------------------------------ actions
function onClick(h, e) {
  const t = e.target;
  const pick = t.closest('[data-tr-pick]');
  if (pick) {
    if (pick.dataset.trPick !== h.trader) { h.trader = pick.dataset.trPick; h.sfx('uiClick'); h.invTrader.sellTo = h.sellTo === 'cur' ? h.trader : null; h.root.querySelector('[data-tr-list]').scrollTop = 0; renderAll(h); }
    return;
  }
  const cat = t.closest('[data-tr-cat]');
  if (cat) { h.sfx('uiClick'); h.cat = cat.dataset.trCat; renderCatalog(h); return; }
  const kf = t.closest('[data-tr-keyf]');
  if (kf) { h.sfx('uiClick'); h.keyFilter = kf.dataset.trKeyf; renderCatalog(h); return; }
  if (t.closest('[data-tr-mk]')) { openMarketView(h.profile, (n) => h.sfx(n)); return; }
  const st = t.closest('[data-tr-sellto-set]');
  if (st) { h.sfx('uiClick'); h.sellTo = st.dataset.trSelltoSet; h.invTrader.sellTo = h.sellTo === 'cur' ? h.trader : null; renderSellTo(h); return; }
  const buy = t.closest('[data-tr-buy]');
  if (buy) traderBuy(h, buy.dataset.trBuy, h.trader);
}

/** Buy `id` from trader `tid` (default: the selected trader if it stocks the item, else the best offer). */
export function traderBuy(h, id, tid = null) {
  const d = ITEMS[id], p = h.profile;
  if (!d || !p) return false;
  const o = tid && stockOf(tid).includes(id) ? offerFor(tid, id, p) : bestOffer(id, p);
  if (!o) { toast('この品を扱う商人はいない', 'warn'); h.sfx('uiClick'); return false; }
  const n = buyCount(d), price = o.unit * n;
  if (o.lockLv) { toast(`レベル${o.minLv}で購入可能になる`, 'warn'); h.sfx('uiClick'); return false; }
  if (o.lockLL) { toast(`${TRADER[o.tid].name} の信頼度 LL${o.needLL} で購入可能になる`, 'warn'); h.sfx('uiClick'); return false; }
  if (p.money < price) { toast('資金が足りない', 'warn'); h.sfx('uiClick'); return false; }
  if (buyRoom(p, id) < n) { toast(limitText(id), 'warn'); h.sfx('uiClick'); return false; }
  if (d.type === 'melee') {   // melee weapons are unlocks, not stash items
    if (p.melee.owned.includes(id)) { toast('すでに所持している', 'warn'); return false; }
    purchase(p, { id, cost: price, tid: o.tid }); p.melee.owned.push(id); p.melee.sel = id;
    h.sfx('buy');
    toast(`${d.name} を入手・装備  −₵ ${fmt(price)}（${TRADER[o.tid].short}）`, 'good');
    h.invTrader.refresh(); h.onInvChange();
    return true;
  }
  const it = newItem(id, { count: n });
  if (d.type === 'weapon') it.loaded = 0;
  const grid = p.stash;
  const snap = grid.items.filter((x) => x.id === it.id).map((x) => [x, x.count]);
  if (!grid.autoAdd(it)) {
    for (const [x, c] of snap) x.count = c;
    toast('倉庫に空きがない', 'warn');
    h.sfx('uiClick');
    return false;
  }
  purchase(p, { id, n, cost: price, tid: o.tid });
  h.sfx('buy');
  const inst = d.type === 'box' && autoInstallBoxes(p) > 0;   // boxes go straight into a free install slot
  toast(`${d.name}${n > 1 ? ` ×${n}` : ''} を購入  −₵ ${fmt(price)}（${TRADER[o.tid].short}）${d.type === 'box' ? (inst ? ' — 設置スロットに設置した' : ' — スロットが満杯のため倉庫へ') : ''}`, 'good');
  if (d.type === 'ammo') { h.invTrader.profile ??= p; h.invTrader.mode ??= 'stash'; h.invTrader.autoReloadFor(id); }   // bought ammo → reload equipped guns of that caliber
  h.invTrader.refresh();
  h.onInvChange();
  return true;
}

export { loyalty };
