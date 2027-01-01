// ============================================================
// GREYZONE — 画面の共通部品: 倍率、演出量、金額、鍵の表示、線画の印。色と文字は theme.css。
// 新しい外観は body.u-new の下だけ。prefs.uiNew を切ると従来の画面に戻る。
// ============================================================
import './theme.css';
import { prefs, setPref } from '../settings.js';

export const UI_SCALES = [0.8, 0.9, 1, 1.1, 1.25, 1.5];
export const FX_LEVELS = [['off', 'オフ'], ['lite', '軽量'], ['std', '標準'], ['rich', '豪華']];
export const uiNew = () => prefs.uiNew !== false;
/** 新しい画面の倍率。従来の画面では 1。 */
export const uiZoom = () => (uiNew() ? +prefs.uiScale || 1 : 1);
/** Tab と戦闘中の表示は、大きい倍率でも重ならない大きさまでにする。 */
const fit = (w, h) => (typeof innerWidth === 'number' ? Math.min(uiZoom(), Math.max(1, Math.min(innerWidth / w, innerHeight / h))) : 1);
export const tabZoom = () => fit(1230, 640), hudZoom = () => fit(1080, 620);
/** el の中の 1px が画面の何 px か(zoom を含む)。 */
export function zoomOf(el) { const w = el?.offsetWidth; return w ? el.getBoundingClientRect().width / w || 1 : uiZoom(); }
/** 画面の遷移の長さ(ms)。 */
export const fxMs = () => ({ off: 0, lite: 90, std: 200, rich: 320 }[prefs.fxLevel] ?? 200);

const subs = new Set();
/** 設定が変わった時に呼ぶ。戻り値で外す。 */
export const onTheme = (f) => { subs.add(f); return () => subs.delete(f); };
export function applyTheme() {
  const b = document.body, h = document.documentElement; if (!b) return;
  b.classList.toggle('u-new', uiNew()); h.style.setProperty('--u-z', uiZoom()); fitZoom();
  for (const [k] of FX_LEVELS) b.classList.toggle('u-fx-' + k, prefs.fxLevel === k);
  h.style.setProperty('--u-t', fxMs() + 'ms');
  for (const f of subs) try { f(); } catch (e) { console.error(e); }
}
function fitZoom() { const s = document.documentElement.style; s.setProperty('--u-zt', tabZoom()); s.setProperty('--u-zh', hudZoom()); }
export function setTheme(k, v) { setPref(k, v); applyTheme(); }

// ---------------------------------------------------------------- 金額
const cut = (v, d) => (Math.floor(v * 10 ** d + 1e-6) / 10 ** d).toLocaleString('ja-JP');
/** 正確な金額 ₵1,234,567 */
export const money = (n) => `${n < 0 ? '−' : ''}₵${Math.abs(Math.round(n || 0)).toLocaleString('ja-JP')}`;
/** 短い金額 ₵123.4万 / ₵1.23億(切り捨て。足りるように見せない) */
export function moneyShort(n) {
  const a = Math.abs(Math.round(n || 0)), s = n < 0 ? '−' : '';
  return a >= 1e8 ? `${s}₵${cut(a / 1e8, 2)}億` : a >= 1e4 ? `${s}₵${cut(a / 1e4, a >= 1e6 ? 0 : 1)}万` : `${s}₵${a.toLocaleString('ja-JP')}`;
}
/** 足りない額の短い表示。切り上げ(切り捨てた「今の値」と足すと条件に届く)。
 * 表記の決まり: 所持金と支払う額・収支の式は全桁(money)。評価の額(装備価値・売値・購入額・回収)は万表記(moneyShort)で、正確な値は説明に出す。 */
export function moneyNeed(n) {
  const a = Math.max(0, Math.round(n || 0)); if (a < 1e4) return money(a);
  const [unit, step, u] = a >= 1e8 ? [1e8, 100, '億'] : [1e4, a >= 1e6 ? 1 : 10, '万'];
  return `₵${(Math.ceil(a / unit * step - 1e-6) / step).toLocaleString('ja-JP')}${u}`;
}
/** 装備価値の鍵: 条件・今の値・不足を万表記で。 */
export const lockGear = (need, have, what = '装備価値') => lockHTML(`${what} ${moneyShort(need)} が必要`, `現在 ${moneyShort(have)}・あと ${moneyNeed(need - have)}`);
/** 短い表示 + 正確な値の説明 */
export const priceHTML = (n, cls = '') => `<span class="u-price ${cls}" title="${money(n)}">${moneyShort(n)}</span>`;
export const signed = (n) => (n > 0 ? '+' : '') + money(n);

// ---------------------------------------------------------------- 線画
const I = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10M10 20v-6h4v6"/>',
  gear: '<path d="M8 3 4.5 6v6l2 1.5V21h11v-7.5l2-1.5V6L16 3c-.6 1.8-2 2.8-4 2.8S8.6 4.8 8 3Z"/><path d="M6.5 14h11M10 14v3.5h4V14"/>',
  stash: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  prep: '<path d="M9 4h6v3H9zM6 5.5H5V21h14V5.5h-1"/><path d="m8.5 13.5 2.3 2.3 4.7-4.8"/>',
  trader: '<path d="M4 9.5 5.5 4h13L20 9.5M4 9.5a2.6 2.6 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.6 2.6 0 0 0 5.3 0M5.5 12v8h13v-8"/><path d="M10 20v-5h4v5"/>',
  tasks: '<path d="M6 3.5h9l3.5 3.5v13.5h-12.5z"/><path d="M9 9h6M9 12.5h6M9 16h3.5"/>',
  base: '<path d="M3 20.5V10l6-4v14.5M9 20.5V11h12v9.5H3"/><path d="M12.5 14.5h1.5M16.5 14.5H18M12.5 17.5h1.5M16.5 17.5H18"/>',
  chara: '<circle cx="12" cy="7.5" r="3.7"/><path d="M4.5 21c.5-5 3.4-7.5 7.5-7.5s7 2.5 7.5 7.5"/>',
  coll: '<path d="M4 4.5h6.5c1 0 1.5.6 1.5 1.5v14c0-1-.5-1.5-1.5-1.5H4zM20 4.5h-6.5c-1 0-1.5.6-1.5 1.5v14c0-1 .5-1.5 1.5-1.5H20z"/>',
  record: '<path d="M4 20V4M4 20h16"/><path d="m7 15 4-4.5 3 2.5 5-6"/>',
  duel: '<path d="m4 4 10.5 10.5M20 4 9.5 14.5M14 17l3-3 3.5 3.5-3 3zM10 17l-3-3-3.5 3.5 3 3z"/>',
  range: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>',
  ranking: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5.5H3.5C3.5 9 5 10.5 7.2 10.7M17 5.5h3.5c0 3.5-1.5 5-3.7 5.2M12 14v3.5M8 20.5h8M9.5 17.5h5"/>',
  story: '<path d="M4 5.5h16v11H13l-4 3.5v-3.5H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  settings: '<circle cx="12" cy="12" r="3.1"/><path d="M10.2 2.8h3.6l.5 2.5 2 1.1 2.4-.8 1.8 3.1-1.9 1.700v2.400l1.900 1.700-1.800 3.100-2.400-.8-2 1.100-.5 2.500h-3.600l-.5-2.500-2-1.100-2.400.8-1.800-3.100 1.900-1.700v-2.400L3.500 8.700l1.800-3.100 2.400.8 2-1.100z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="1"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>', warn: '<path d="M12 3.5 21.5 20h-19zM12 10v4.5M12 17.2v.3"/>', x: '<path d="m5.5 5.5 13 13M18.5 5.5l-13 13"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.5l3.5 2"/>', pin: '<path d="M12 21.5c4.5-5 6.5-8 6.5-11a6.5 6.5 0 0 0-13 0c0 3 2 6 6.5 11Z"/><circle cx="12" cy="10.3" r="2.3"/>',
  gift: '<path d="M4 10h16v10.5H4zM3 6.5h18V10H3zM12 6.5v14M12 6.5C10 2 5.5 3 7 6.5M12 6.5c2-4.5 6.5-3.5 5 0"/>',
  turn: '<path d="M4 12a8 3.5 0 1 0 8-3.5"/><path d="m14.5 5.5-3 3 3 3"/>', zoom: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M7.5 10.5h6M10.5 7.5v6"/>',
  gun: '<path d="M2.5 9h14l1.5-1.5h3.5V11H16l-1.5 2H11l-1.5 4.5H6L7.5 13H2.5z"/>', back: '<path d="m10 5-7 7 7 7M3 12h18"/>',
  skull: '<path d="M5 11a7 7 0 0 1 14 0c0 2.5-1 4-2.5 5v3.5h-9V16C6 15 5 13.5 5 11Z"/><circle cx="9.3" cy="11.5" r="1.4"/><circle cx="14.7" cy="11.5" r="1.4"/><path d="M12 15v1.5"/>',
  team: '<circle cx="8.5" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.4"/><path d="M2.5 20c.3-4 2.6-6 6-6s5.7 2 6 6M15 14.3c3.5-.5 6 1.5 6.5 5.2"/>',
  event: '<path d="M4 5.5h16v15H4zM4 10h16M8 3v4M16 3v4"/>', ammo: '<path d="M7 21V9.5C7 6 8.5 4 9.5 3c1 1 2.5 3 2.5 6.5V21zM7 17h5M15 21v-8c0-2.5 1-4 1.8-4.7.8.7 1.7 2.2 1.7 4.7v8z"/>',
  mask: '<path d="M4 7c5-2 11-2 16 0 0 6-2.5 12-8 13.5C6.5 19 4 13 4 7Z"/><path d="M7.5 11c1.2-1 2.3-1 3.3 0M13.2 11c1.2-1 2.3-1 3.3 0"/>', coin: '<circle cx="12" cy="12" r="8.5"/><path d="M15 9a3.7 3.7 0 1 0 0 6M12 6.5v11"/>',
};
export const icon = (n, cls = '') => `<svg class="u-ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;

// ---------------------------------------------------------------- 鍵
/** 使えない理由: 鍵の絵 + 条件 + 今の値。赤い文字だけにしない。 */
export const lockHTML = (need, now = '') => `<span class="u-lock">${icon('lock')}<span><b>${need}</b>${now ? `<small>${now}</small>` : ''}</span></span>`;
/** レベル不足 / 金額不足 の決まった文。 */
export const lockLevel = (need, lv) => lockHTML(`レベル ${need} で解放`, `現在 レベル ${lv}・あと ${need - lv}`);
export const lockMoney = (need, have, what = '資金') => lockHTML(`${what} ${money(need)} が必要`, `現在 ${money(have)}・不足 ${money(need - have)}`);

if (typeof window !== 'undefined') window.addEventListener('resize', fitZoom);
applyTheme(); if (typeof document !== 'undefined' && !document.body) document.addEventListener('DOMContentLoaded', applyTheme, { once: true });
