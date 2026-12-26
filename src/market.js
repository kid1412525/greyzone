// ============================================================
// Market fluctuation (相場の変動).
// Trader prices for loot (materials / valuables) drift every day.
// Fully deterministic from the local date: every player sees the same
// market on the same day. Smooth value-noise per item + per category,
// plus occasional one-day category events (高騰 spike / 暴落 crash).
// Weapons, ammo, armor, meds etc. are NOT affected.
//   sell price : x mult  (via marketSellDelta → inventory.js sellValue)
//   buy  price : x (1 + (mult-1)/2)  — dampened so it can't be farmed
// ============================================================
import { ITEMS } from './items.js';

export const MARKET_CATS = {
  tools: ['工具・資材', 'TOOLS'],
  elec: ['電子部品', 'ELECTRONICS'],
  valu: ['貴重品', 'VALUABLES'],
  intel: ['機密・情報', 'INTEL'],
  energy: ['燃料・電源', 'ENERGY'],
  medtech: ['医療機器', 'MED-TECH'],
  house: ['日用品', 'HOUSEHOLD'],
};
const CAT_OF = {
  l_bolts: 'tools', l_tape: 'tools', l_tools: 'tools',
  l_wire: 'elec', l_fuse: 'elec', l_circuit: 'elec', l_lens: 'elec', l_gpu: 'elec', l_radio: 'elec',
  l_chain: 'valu', l_watch: 'valu', l_diamond: 'valu', l_whiskey: 'valu', l_cig: 'valu',
  l_docs: 'intel', l_hdd: 'intel', l_cmdkey: 'intel', l_optic: 'intel',
  l_battery: 'energy', l_fuel: 'energy',
  l_scanner: 'medtech',
  l_matches: 'house', l_candle: 'house', l_soap: 'house', l_coffee: 'house', l_tea: 'house',
  l_pliers: 'tools', l_drill: 'tools',
  l_plug: 'energy', l_powerbank: 'energy',
  l_cord: 'elec', l_ram: 'elec', l_tube: 'elec', l_motor: 'elec', l_satphone: 'elec', l_thermal: 'elec',
  l_ssd: 'intel', l_map: 'intel', l_laptop: 'intel', l_ledger: 'intel', l_chip: 'intel',
  l_lighter: 'valu', l_sake: 'valu', l_ring: 'valu', l_rolex: 'valu', l_goldbar: 'valu', l_coins: 'valu', l_egg: 'valu',
  l_ampoule: 'medtech', l_defib: 'medtech', l_vaccine: 'medtech',
};
const SWING = 0.3;        // normal daily range ±30%
const DAY_MS = 86400000;

// ---------------------------------------------------------- deterministic noise
function hs(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rnd(a, b) {
  let x = (a ^ Math.imul(b | 0, 0x9e3779b1)) >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
/** smooth value noise in -1..1, `period` days per knot */
function vnoise(seed, day, period) {
  const x = day / period, i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  return (rnd(seed, i) * (1 - s) + rnd(seed, i + 1) * s) * 2 - 1;
}

// ---------------------------------------------------------- date
// override is kept on globalThis so every module instance (HMR) sees the same fake date
/** Fake the market date (tests / debug): Date, 'YYYY-MM-DD' or null for today. */
export function setMarketDate(d) { globalThis.__gzMarketDate = d == null ? null : new Date(typeof d === 'string' ? `${d}T12:00:00` : d); }
export function marketDay(date = globalThis.__gzMarketDate || new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}
const dayLabel = (day) => { const d = new Date(day * DAY_MS); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };

export function marketCat(id) {
  const d = ITEMS[id];
  if (!d || d.type !== 'loot') return null;
  return CAT_OF[id] || ((d.price0 ?? d.price) >= 40000 ? 'valu' : 'tools');
}

/** Category events of a day: [{cat, kind:'spike'|'crash', amt}] */
export function marketEvents(day = marketDay()) {
  const out = [], cats = Object.keys(MARKET_CATS);
  const r = rnd(0x5eed, day);
  if (r < 0.3) out.push({ cat: cats[Math.floor(rnd(0xca7, day) * cats.length)], kind: 'spike', amt: 0.35 + rnd(0xa11, day) * 0.2 });
  if (rnd(0xc0de, day) < 0.12) {
    const c = cats[Math.floor(rnd(0xd0e, day) * cats.length)];
    if (!out.some((e) => e.cat === c)) out.push({ cat: c, kind: 'crash', amt: -(0.2 + rnd(0xb22, day) * 0.12) });
  }
  return out;
}

const _cache = new Map();
/** Sell-price multiplier of item `id` on `day` (1 for non-market items). */
export function marketMult(id, day = marketDay()) {
  const cat = marketCat(id);
  if (!cat) return 1;
  const key = id + '|' + day;
  let m = _cache.get(key);
  if (m != null) return m;
  const ih = hs(id), ch = hs('cat:' + cat);
  // slow per-item trend (bias drifts every ~3 weeks) + medium item wobble + category wave
  const trend = vnoise(ih ^ 0x7e1d, day, 23) * 0.14;
  const item = vnoise(ih, day, 3) * 0.16;
  const catW = vnoise(ch, day, 7) * 0.12;
  const jit = (rnd(ih ^ 0x1717, day) * 2 - 1) * 0.03;
  m = 1 + Math.max(-SWING, Math.min(SWING, trend + item + catW + jit));
  for (const e of marketEvents(day)) if (e.cat === cat) m = e.kind === 'spike' ? Math.max(m, 1) + e.amt : Math.min(m, 1) + e.amt;
  m = Math.round(Math.max(0.5, Math.min(1.75, m)) * 1000) / 1000;
  if (_cache.size > 4000) _cache.clear();
  _cache.set(key, m);
  return m;
}

/** {mult, pct (vs base), chg (% vs yesterday), dir, event} */
export function marketInfo(id, day = marketDay()) {
  const mult = marketMult(id, day), prev = marketMult(id, day - 1);
  const chg = (mult / prev - 1) * 100;
  const cat = marketCat(id);
  return { mult, pct: Math.round((mult - 1) * 100), chg: Math.round(chg), dir: chg > 0.5 ? 'up' : chg < -0.5 ? 'down' : 'flat', cat, event: marketEvents(day).find((e) => e.cat === cat) || null };
}

// ---------------------------------------------------------- price hooks
/** Extra trader value from market swings for an instance (incl. container contents). */
export function marketSellDelta(it, day = marketDay()) {
  if (!it) return 0;
  let v = 0;
  const d = ITEMS[it.id];
  if (d && d.type === 'loot') { const m = marketMult(it.id, day); if (m !== 1) v += d.price * (d.stack ? it.count : 1) * (m - 1); }
  if (it.grid) for (const c of it.grid.items) v += marketSellDelta(c, day);
  return v;
}

let _defId = null;
const idOfDef = (d) => {
  if (!d) return undefined;
  if (!_defId) { _defId = new Map(); for (const [id, x] of Object.entries(ITEMS)) { _defId.set(x, id); _defId.set('n:' + x.name, id); } }
  return _defId.get(d) || _defId.get('n:' + d.name);   // name fallback: def objects from another module instance (HMR)
};
/** Buy-price multiplier for an item def (trader catalog): 3/4 of the swing, loot only. */
export function marketBuyMult(d) {
  const id = d && idOfDef(d);
  if (!id || d.type !== 'loot') return 1;
  return 1 + (marketMult(id) - 1) * 0.75;   // 3/4 of the swing: keeps buy > sell even at LL4 + price spikes
}

// ---------------------------------------------------------- UI helpers
/** Small trend tag: ▲ +12% (vs base) — for loot only, '' otherwise. Accepts an id, def or instance. */
export function marketTagHTML(x, opts = {}) {
  const id = typeof x === 'string' ? x : x?.id || idOfDef(x);
  if (!marketCat(id)) return '';
  const I = marketInfo(id);
  const arrow = I.dir === 'up' ? '▲' : I.dir === 'down' ? '▼' : '■';
  const cls = I.pct > 2 ? 'mk-up' : I.pct < -2 ? 'mk-down' : 'mk-flat';
  const ev = I.event ? `<i class="mk-ev mk-ev-${I.event.kind}">${I.event.kind === 'spike' ? '高騰' : '暴落'}</i>` : '';
  const title = `今日の相場: 基準比 ${I.pct >= 0 ? '+' : ''}${I.pct}% ・ 前日比 ${I.chg >= 0 ? '+' : ''}${I.chg}%`;
  return `<span class="mk-tag ${cls}${opts.compact ? ' mk-compact' : ''}" title="${title}">${arrow}${I.pct >= 0 ? '+' : ''}${I.pct}%${ev}</span>`;
}

function spark(id, day) {
  const pts = [];
  for (let i = 0; i < 8; i++) pts.push(marketMult(id, day - 7 + i));
  const lo = Math.min(...pts, 0.95), hi = Math.max(...pts, 1.05);
  const xy = pts.map((m, i) => `${(i * 46 / 7).toFixed(1)},${(14 - (m - lo) / (hi - lo) * 12 - 1).toFixed(1)}`).join(' ');
  const base = (14 - (1 - lo) / (hi - lo) * 12 - 1).toFixed(1);
  return `<svg class="mk-spark" viewBox="0 0 46 14" width="46" height="14"><line x1="0" x2="46" y1="${base}" y2="${base}"/><polyline points="${xy}"/></svg>`;
}

/** 今日の相場 panel (top movers + events). */
export function marketPanelHTML(day = marketDay()) {
  const ids = Object.keys(ITEMS).filter((id) => marketCat(id) && !ITEMS[id].noTrade && !ITEMS[id].retired);
  const infos = ids.map((id) => ({ id, ...marketInfo(id, day) }));
  const up = infos.filter((i) => i.pct > 0).sort((a, b) => b.pct - a.pct).slice(0, 4);
  const down = infos.filter((i) => i.pct < 0).sort((a, b) => a.pct - b.pct).slice(0, 3);
  const row = (i) => `<div class="mk-row ${i.pct >= 0 ? 'mk-up' : 'mk-down'}" title="${ITEMS[i.id].name}: 基準 ₵${ITEMS[i.id].price.toLocaleString()} → 買取 ×${i.mult.toFixed(2)}">
      <b>${ITEMS[i.id].short || ITEMS[i.id].name}</b>${spark(i.id, day)}<span>${i.pct >= 0 ? '+' : ''}${i.pct}%</span><small>${i.dir === 'up' ? '▲' : i.dir === 'down' ? '▼' : '■'}${i.chg >= 0 ? '+' : ''}${i.chg}</small></div>`;
  const evs = marketEvents(day).map((e) => `<div class="mk-event mk-event-${e.kind}"><i>${e.kind === 'spike' ? '高騰' : '暴落'}</i>${MARKET_CATS[e.cat][0]}<em>${MARKET_CATS[e.cat][1]}</em><span>${e.kind === 'spike' ? '+' : ''}${Math.round(e.amt * 100)}%</span></div>`).join('');
  return `<div class="mk-panel" data-market>
    <div class="mk-head"><b>今日の相場</b><em>MARKET ${dayLabel(day)}</em><span>素材・貴重品の買取価格は毎日変動する</span></div>
    ${evs}
    <div class="mk-cols"><div>${up.map(row).join('') || '<div class="mk-none">値上がりなし</div>'}</div><div>${down.map(row).join('') || '<div class="mk-none">値下がりなし</div>'}</div></div>
  </div>`;
}

/** Insert the panel into the trader tab (next to the trader id card). */
export function mountMarketPanel(root) {
  const host = root?.querySelector('.gz-trader-id');
  if (!host || root.querySelector('[data-market]')) return;
  host.insertAdjacentHTML('afterend', marketPanelHTML());
}
