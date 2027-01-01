// ============================================================
// GREYZONE — key cases (キーケース, item type 'case').
//  * A case is a small container that only accepts key-like items: every 'key' item
//    (keys + keycards) and loot flagged `keyLike: true` (e.g. the commander's auth key).
//  * Inside a case every item occupies exactly ONE cell regardless of its normal size
//    (legendary keycards are 2×3 elsewhere). The case's Grid carries `unit = true`;
//    Grid.fits / Grid.at in inventory.js honour it (see footprint()).
//  * Cases go anywhere a small item fits (stash, backpack, pockets, rig pouches, the
//    secure container) but never inside another case.
// Pure data — imported (for registration) by container-rules.js, so it is evaluated
// before any profile is loaded. Must not import inventory.js.
// ============================================================
import { ITEMS, LOOT_TABLES, TYPE_LABEL } from './items.js';
import { noCash } from './economy.js';

export const CASE_ITEMS = {
  kcase_holder: {
    name: 'カードホルダー', short: 'ホルダー', type: 'case', w: 1, h: 1, gw: 2, gh: 2, price: 38000, keepSize: true,
    color: '#7a6a48', look: 'holder',
    desc: '首から下げる樹脂製のカードホルダー。鍵やキーカードを4枚まで、かさばらずに持ち歩ける。',
  },
  kcase_ring: {
    name: '鍵束ケース', short: '鍵束', type: 'case', w: 2, h: 1, gw: 5, gh: 2, price: 96000, minLv: 6, keepSize: true,
    color: '#6c5a3c', look: 'ring',
    desc: '革張りの鍵束ケース。フックとカードスリットで鍵・キーカードを10個まで整理して収められる。',
  },
  kcase_secure: {
    name: '機密カードケース', short: '機密ケース', type: 'case', w: 2, h: 2, gw: 4, gh: 4, price: 420000, minLv: 18, keepSize: true,
    color: '#3d4a5a', look: 'secure',
    desc: '電磁シールド付きの硬質アルミケース。鍵・キーカード16個を収納できる。セキュアコンテナに入れておけば死亡しても失わない。',
  },
};

// Rare finds in offices, safes and military crates ([itemId, weight]).
const CASE_DROPS = {
  filing: [['kcase_holder', 0.35]],
  safe: [['kcase_holder', 0.5], ['kcase_ring', 0.25], ['kcase_secure', 0.05]],
  military: [['kcase_holder', 0.25], ['kcase_ring', 0.15], ['kcase_secure', 0.03]],
};

// ---- registration (idempotent) ----
for (const [id, d] of Object.entries(CASE_ITEMS)) if (!ITEMS[id]) ITEMS[id] = d;
// Key cases are retired (the key pouch replaced them): never sold, never found. The defs stay only so
// old saves load; retireKeyCases() (stash-box-gift.js) empties and refunds them on load.
for (const d of Object.values(CASE_ITEMS)) { d.retired = true; d.noTrade = true; }
void CASE_DROPS; void LOOT_TABLES;
if (!TYPE_LABEL.case) TYPE_LABEL.case = 'キーケース';
// key-like loot (stored 1×1 in a case)
if (ITEMS.l_cmdkey) ITEMS.l_cmdkey.keyLike = true;

const defOf = (x) => (typeof x === 'string' ? ITEMS[x] : x && !x.type && x.id ? ITEMS[x.id] : x);

/** May this item (def / instance / id) be stored in a key case? */
export function isKeyLike(x) {
  const d = defOf(x);
  return !!d && (d.type === 'key' || !!d.keyLike);
}

/** Is this item (def / instance / id) a key case? */
export const isCase = (x) => defOf(x)?.type === 'case';

/** Items traders refuse to buy (key cases: their contents would be sold with them). */
export const hasLock = (x) => !!x && (!!x.locked || Object.values(x.mods || {}).some(hasLock) || !!x.grid?.items?.some(hasLock));   // 売却ロック: 付いている部品・中身も守る
export const unsellable = (x) => { const d = defOf(x); return !!d && (hasLock(x) || !!d.noSell || !!x?.loan || !!d.loanOnly || noCash(x?.id ?? x) || ((d.type === 'case' || d.type === 'box') && !!x?.grid?.items?.length)); };   // key cases and 黒鉄 sell once emptied

export const CASE_REFUSE = '鍵ポーチには鍵・キーカードしか入らない';   // the key pouch uses the same rule (key cases are retired)
export const CASE_NEST = 'キーケースの中にキーケースは入れられない';

/** SVG icon (viewBox matches the outside footprint) for a key case. */
export function caseIconSVG(d) {
  const col = d.color || '#7a6a48';
  const W = 50 * (d.w || 1), H = 50 * (d.h || 1);
  let body;
  if (d.look === 'secure') {
    body = `<rect x="6" y="14" width="${W - 12}" height="${H - 22}" rx="6" fill="${col}"/>
      <rect x="6" y="14" width="${W - 12}" height="${H - 22}" rx="6" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
      <path d="M${W / 2 - 16} 14 v-6 h32 v6" fill="none" stroke="${col}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M8 ${H / 2 + 2} h${W - 16}" stroke="rgba(0,0,0,0.45)" stroke-width="2.5"/>
      <rect x="${W / 2 - 9}" y="${H / 2 - 6}" width="18" height="14" rx="2" fill="#c8b070"/>
      <circle cx="${W / 2}" cy="${H / 2 + 1}" r="2.6" fill="rgba(0,0,0,0.6)"/>
      <path d="M18 ${H - 18} h22 M18 ${H - 13} h14" stroke="rgba(255,255,255,0.25)" stroke-width="2"/>
      <rect x="${W - 34}" y="${H - 22}" width="18" height="10" rx="1.5" fill="#d8b830" opacity="0.85"/>`;
  } else if (d.look === 'ring') {
    body = `<rect x="4" y="9" width="${W - 8}" height="${H - 18}" rx="7" fill="${col}"/>
      <path d="M10 15 h${W - 20}" stroke="rgba(255,255,255,0.18)" stroke-width="1.5" stroke-dasharray="3 2"/>
      <path d="M10 ${H - 15} h${W - 20}" stroke="rgba(0,0,0,0.35)" stroke-width="1.5" stroke-dasharray="3 2"/>
      <circle cx="20" cy="${H / 2}" r="8" fill="none" stroke="#c8b070" stroke-width="2.6"/>
      <path d="M26 ${H / 2 - 2} h18 v4 h-18 z M36 ${H / 2 + 2} v4 h3 v-4" fill="#c8b070"/>
      <rect x="54" y="${H / 2 - 9}" width="32" height="18" rx="2" fill="#d8b830"/>
      <rect x="54" y="${H / 2 - 5}" width="32" height="4" fill="rgba(0,0,0,0.5)"/>`;
  } else {
    body = `<path d="M25 3 v8" stroke="#9a8a60" stroke-width="2"/>
      <rect x="8" y="10" width="34" height="36" rx="4" fill="${col}"/>
      <rect x="11" y="14" width="28" height="20" rx="2" fill="rgba(200,220,230,0.28)" stroke="rgba(255,255,255,0.35)" stroke-width="1"/>
      <rect x="14" y="18" width="22" height="13" rx="1.5" fill="#d8b830"/>
      <rect x="14" y="21" width="22" height="3" fill="rgba(0,0,0,0.5)"/>
      <path d="M14 39 h22" stroke="rgba(0,0,0,0.4)" stroke-width="2"/>
      <circle cx="25" cy="12.5" r="2" fill="#9a8a60"/>`;
  }
  return `<svg class="gz-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}
