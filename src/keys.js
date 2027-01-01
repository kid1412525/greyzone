// ============================================================
// GREYZONE — keys & keycards (item type 'key').
// Registers key items, their loot-table entries and the special
// loot tables used inside locked rooms. Imported for side effects
// (by doors.js / main.js) before any profile is loaded.
// ============================================================
import { ITEMS, LOOT_TABLES, TYPE_LABEL } from './items.js';

/**
 * Key item fields (besides the usual item fields):
 *   uses      — how many times it can unlock a door before it breaks
 *   card      — true for keycards (reader + beep instead of a lock)
 *   opens     — locked-room id it opens (see doors.js room defs)
 *   opensName — player-facing room name, area — map area it is in
 *   buyMul    — trader markup (keys are expensive to buy)
 *   map       — map id the key belongs to: full drop rate there, 1/3 on other maps (high-rate.js mapKeyFactor)
 *   tier      — keycards only: 1 下位 / 2 中位 / 3 上位 of that map's card ladder
 * Card ladder of 旧第七物流区画: kc_white (変電所 制御室) → kc_yellow (機密保管庫) → kc_red (サーバー室).
 */
export const KEY_ITEMS = {
  key_whs: {
    name: '倉庫管理室の鍵', short: '管理室', type: 'key', map: 'outskirts', w: 1, h: 1, uses: 250, price: 210000, buyMul: 2.4,
    opens: 'whs_office', opensName: '倉庫管理室', area: '中央倉庫', color: '#b8954a',
    desc: '中央倉庫の南西角にある管理室の鍵。金庫と武器ケースが残されているという。',
  },
  key_gas: {
    name: '給油所 裏倉庫の鍵', short: '給油所', type: 'key', map: 'outskirts', w: 1, h: 1, uses: 250, price: 140000, buyMul: 2.4,
    opens: 'gas_store', opensName: '給油所 裏倉庫', area: '給油所', color: '#9a9a8c',
    desc: '給油所の売店西側にある裏倉庫の鍵。店主が医薬品と物資を溜め込んでいた。',
  },
  key_gar: {
    name: '第5ガレージのシャッター鍵', short: '車庫5', type: 'key', map: 'outskirts', w: 1, h: 1, uses: 200, price: 180000, buyMul: 2.4,
    opens: 'gar5', opensName: '第5ガレージ', area: 'ガレージ街', color: '#7d8a96',
    desc: 'ガレージ街の東端、閉ざされた第5ガレージのシャッターを開ける。密売人の隠し場所らしい。',
  },
  key_arm: {
    name: '駐屯地 武器庫の鍵', short: '武器庫', type: 'key', map: 'outskirts', w: 1, h: 1, uses: 120, price: 625000, buyMul: 2.2,
    opens: 'armory', opensName: '駐屯地 武器庫', area: '軍駐屯地', color: '#6b7a4a',
    desc: '軍駐屯地の東側に建つ武器庫の重い扉の鍵。番兵がうろついている。',
  },
  kc_white: {
    name: '変電所制御室カード〈白〉', short: 'KC白', type: 'key', card: true, map: 'outskirts', tier: 1, w: 1, h: 1, uses: 200, price: 175000, buyMul: 2.2,
    opens: 'sub_ctrl', opensName: '第七変電所 制御室', area: '変電所', color: '#d6d8d2',
    desc: '東の第七変電所にある制御室の認証カード。保安員の金庫と制御盤の部品が残る。上位カードが紛れていることもあるという。',
  },
  kc_yellow: {
    name: '保管庫キーカード〈黄〉', short: 'KC黄', type: 'key', card: true, map: 'outskirts', tier: 2, w: 1, h: 1, uses: 200, price: 1200000, buyMul: 2.2,
    opens: 'office_vault', opensName: '事務所別棟 機密保管庫', area: '事務所棟', color: '#d8b830',
    desc: '事務所棟の北にある別棟保管庫のカードリーダーに対応する。高級金庫と機密データが眠る。',
  },
  kc_red: {
    name: 'サーバー室キーカード〈赤〉', short: 'KC赤', type: 'key', card: true, map: 'outskirts', tier: 3, w: 1, h: 1, uses: 100, price: 3100000, noTrade: true, buyMul: 2.2,
    opens: 'server', opensName: '無線局 サーバー室', area: '無線塔', color: '#c03030',
    desc: '無線塔の東にある通信局サーバー室を開く最上級カード。闇市の「夜鷹」で買える。区域で最も価値ある物資が保管されている。',
  },
};

// Special tables for containers placed inside locked rooms ([itemId, weight, [min,max]?]).
export const KEY_LOOT_TABLES = {
  lk_safe: { name: '高級金庫', gw: 3, gh: 3, rolls: [2, 4], redBox: { kimitsu: 0.25, gokuhi: 0.35 }, ghost: [['l_diamond', 0.06]], items: [['cash', 10, [30000, 150000]], ['l_watch', 5], ['l_chain', 4], ['l_docs', 5], ['l_hdd', 4], ['l_gpu', 1], ['l_paint', 0.2], ['l_statue', 0.14], ['l_scroll', 0.24], ['kc_yellow', 0.28], ['kc_red', 0.15]] },
  lk_weapons: { name: '武器庫ラック', gw: 5, gh: 3, rolls: [2, 4], items: [['w_kr556', 3], ['w_mr762', 2], ['w_br762', 2], ['w_lm556', 1.5], ['w_lr84', 1], ['w_m7', 0.15], ['w_kb', 0.1], ['a_47fmj', 1.5, [30, 60]], ['a_47ap', 0.8, [20, 50]], ['w_sa12', 2], ['w_rx9', 2], ['w_fal', 2], ['w_trg42', 1], ['w_vector', 1], ['w_m1014', 1], ['w_44carb', 1], ['w_hk416', 0.12], ['w_mpx', 0.12], ['w_usas', 0.12], ['w_mk20', 0.1], ['w_ssg08', 0.1], ['w_raitei', 0.12], ['w_mrad', 0.08], ['md_supp556', 1.5], ['md_supp762', 1], ['md_4x', 2], ['md_6x', 1], ['md_lpvo6', 1], ['md_12x', 0.6], ['md_combo', 1], ['a_556ap', 4, [30, 60]], ['a_762ap', 3, [20, 40]], ['a_84ap', 1.5, [10, 20]], ['a_11ap', 1, [10, 20]], ['a_9ap', 2, [30, 60]], ['a_556tr', 2, [30, 60]], ['a_84tr', 1, [10, 20]], ['a_84tr', 0.5, [5, 10]], ['a_11sc', 1, [10, 20]], ['a_9ss', 1.5, [30, 60]], ['a_12sabot', 1.5, [10, 20]]] },
  lk_military: { name: '精鋭部隊の物資箱', gw: 5, gh: 4, rolls: [3, 6], items: [['bp_carbon', 0.5], ['ar_scout', 0.8], ['ar_samurai', 0.6], ['ar_asura', 0.12], ['hm_fast', 1], ['hm_maska', 0.4], ['ar_plate', 2], ['ar_heavy', 1], ['hm_ball', 2], ['hm_heavy', 1], ['rig_tac', 2], ['bp_tac', 2], ['bp_large', 1], ['l_radio', 3], ['m_surg', 2], ['m_kit', 3], ['a_556ap', 3, [30, 60]], ['a_762ap', 3, [20, 40]], ['md_8x', 1], ['md_12x', 0.6], ['md_16x', 0.4], ['md_th13', 0.25], ['md_th28', 0.15], ['md_drum556', 1], ['ar_assault', 1], ['ar_elite', 0.6], ['ar_fortress', 0.3], ['rig_assault', 1.5], ['bp_raid', 1.5], ['bp_frame', 0.6], ['a_556m', 1, [20, 40]], ['a_762m', 0.8, [10, 30]], ['a_68fmj', 0.5, [10, 25]], ['a_68g', 0.12, [5, 15]], ['a_84g', 0.1, [4, 10]], ['a_68hyb', 0.04, [5, 10]], ['a_84hyb', 0.03, [3, 8]], ['a_47ap', 0.5, [20, 40]], ['a_47g', 0.12, [10, 25]], ['a_47hyb', 0.04, [8, 20]], ['a_9g', 0.2, [15, 30]], ['a_556g', 0.2, [15, 30]], ['a_762g', 0.15, [10, 20]], ['a_11g', 0.12, [8, 16]], ['a_12apz', 0.15, [6, 12]], ['w_m7', 0.06], ['ar_crimson', 0.012], ['hm_crimson', 0.015], ['rig_crimson', 0.015]] },
  lk_server: { name: 'サーバーラック', gw: 3, gh: 3, rolls: [2, 4], items: [['l_gpu', 2.5], ['l_hdd', 6], ['l_circuit', 6], ['l_docs', 2], ['l_lens', 2]] },
  lk_cache: { name: '隠し物資', gw: 4, gh: 4, rolls: [3, 5], items: [['m_kit', 3], ['m_surg', 1.5], ['m_surg2', 0.5], ['m_surg', 0.8], ['m_pain', 1], ['m_pain3', 0.2], ['m_band', 1], ['m_band3', 0.2], ['m_kit3', 0.1], ['m_gel', 0.6], ['m_clear', 0.7], ['m_pain', 3], ['m_gel', 1], ['m_clear', 1.5], ['m_stim2', 0.5], ['m_clear2', 0.3], ['a_556ap', 2, [20, 40]], ['a_9ap', 2, [20, 40]], ['a_12slug', 2, [10, 20]], ['l_whiskey', 2], ['l_cig', 3], ['cash', 3, [5000, 30000]], ['l_fuel', 2], ['l_battery', 1.5], ['l_tools', 2]] },
};

/**
 * Register a safe table derived from 高級金庫 (lk_safe) for a keycard room: same contents without lk_safe's own keycards,
 * plus `cards` ([[id, weight]] — e.g. the next card up of that map's ladder). `redMul` scales the 至宝 entries,
 * `over` overrides table fields (name, rolls, redBox, gw, gh). Call after collectibles.js has loaded (doors.js / map files).
 */
export function deriveSafeTable(id, { cards = [], redMul = 1, cash = null, ...over } = {}) {
  if (LOOT_TABLES[id]) return LOOT_TABLES[id];
  const base = LOOT_TABLES.lk_safe;
  const items = base.items.filter((e) => ITEMS[e[0]]?.type !== 'key').map((e) => {
    const d = ITEMS[e[0]], red = d && d.type !== 'cash' && ((d.price0 ?? d.price) >= 1000000 || d.rarity === 5);
    if (e[0] === 'cash' && cash) return ['cash', e[1], cash];
    return red && redMul !== 1 ? [e[0], e[1] * redMul, ...e.slice(2)] : e.slice();
  });
  for (const c of cards) if (ITEMS[c[0]]) items.push(c);
  return (LOOT_TABLES[id] = { ...base, redBox: { ...base.redBox }, ghost: base.ghost?.map(([i, w]) => [i, w * redMul]), ...over, items });
}
/** 最高機密金庫 (lk_vault): the safes of the top-tier (赤カード) rooms — more rolls, more cash, twice the 至宝 share. */
export const ensureVaultTable = () => deriveSafeTable('lk_vault', { name: '最高機密金庫', gw: 4, gh: 4, rolls: [3, 5], redMul: 2, cash: [80000, 300000], redBox: { kimitsu: 0.38, gokuhi: 0.5 } });

// Where keys turn up in ordinary loot (bot bodies roll the jacket table too).
const KEY_DROPS = {
  jacket: [['key_gas', 0.5], ['key_whs', 0.4], ['key_gar', 0.4], ['key_arm', 0.12], ['kc_yellow', 0.015], ['kc_white', 0.1]],
  filing: [['key_whs', 0.8], ['key_gas', 0.6], ['key_gar', 0.5], ['kc_yellow', 0.06], ['kc_white', 0.25]],
  safe: [['kc_yellow', 0.2], ['key_arm', 0.6], ['kc_red', 0.05], ['kc_white', 0.2]],   // keycards are rare (₵1.2M / ₵3.1M)
  computer: [['kc_red', 0.025], ['kc_yellow', 0.05], ['kc_white', 0.07]],
  toolbox: [['kc_white', 0.05]],
  military: [['key_arm', 0.5]],
};

// ---- registration (idempotent) ----
for (const [id, d] of Object.entries(KEY_ITEMS)) if (!ITEMS[id]) ITEMS[id] = d;
for (const [id, t] of Object.entries(KEY_LOOT_TABLES)) if (!LOOT_TABLES[id]) LOOT_TABLES[id] = t;
for (const [table, list] of Object.entries(KEY_DROPS)) {
  const t = LOOT_TABLES[table];
  if (!t) continue;
  for (const e of list) if (!t.items.some((x) => x[0] === e[0])) t.items.push(e);
}
if (!TYPE_LABEL.key) TYPE_LABEL.key = '鍵';

/** Small label for a key's tooltip "opens" row, e.g. 「倉庫管理室（中央倉庫）」. */
export const keyOpensText = (d) => (d.opensName ? `${d.opensName}${d.area ? `（${d.area}）` : ''}` : '—');

/** SVG icon (50x50 viewBox) for keys and keycards. */
export function keyIconSVG(d) {
  const col = d.color || '#b8954a';
  const body = d.card
    ? `<rect x="5" y="11" width="40" height="28" rx="3" fill="${col}"/>
       <rect x="5" y="16" width="40" height="5" fill="rgba(0,0,0,0.55)"/>
       <rect x="9" y="25" width="10" height="8" rx="1" fill="#d8c88a" stroke="rgba(0,0,0,0.4)" stroke-width="0.8"/>
       <path d="M11 27 h6 M11 29 h6 M11 31 h6" stroke="rgba(0,0,0,0.35)" stroke-width="0.6"/>
       <path d="M24 27 h16 M24 31 h11" stroke="rgba(0,0,0,0.45)" stroke-width="1.6"/>`
    : `<circle cx="15" cy="25" r="10" fill="${col}"/><circle cx="15" cy="25" r="4" fill="rgba(0,0,0,0.6)"/>
       <path d="M24 22.5 h21 v5 h-21 z" fill="${col}"/>
       <path d="M33 27.5 v5 h3 v-5 M39 27.5 v7 h3 v-7" fill="${col}"/>
       <path d="M25 23.5 h19" stroke="rgba(0,0,0,0.3)" stroke-width="1"/>`;
  return `<svg class="gz-svg" viewBox="0 0 50 50" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}
