// ============================================================
// GREYZONE — 供給の調整（docs/economy/plan.md 7章・14章）。数はここだけ。
// 箱の抽選回数を難度ごとに掛け、赤い銃の自然供給を前の約6割にし、死体の金目の物を減らす。
// 鍵の部屋は鍵ごとに中身を合わせる（tools/economy/room-k.mjs で測って決めた値）。
// ============================================================
/** 抽選回数の倍率。box: 普通の箱・鍵の部屋、air: 空中補給と輸送車 */
import { TUNE } from './room-tune.js';
export const SUPPLY = {
  normal: { box: 0.6, air: 0.5, corpseDrop: 0.3 },
  kimitsu: { box: 0.55, air: 0.5, corpseDrop: 0.3 },
  gokuhi: { box: 0.85, air: 0.85, corpseDrop: 0 },
  zetsumitsu: { box: 0.9, air: 0.85, corpseDrop: 0.15 },
};
export const AIR_TABLES = new Set(['airdrop', 'convoy']);
const RED_GUNS = new Set(['w_m7', 'w_mrad', 'w_kb']);
export const RED_GUN_KEEP = 0.6;   // 変更前の自然供給に対する割合
const LOW_TABLES = new Set(['toolbox', 'weaponbox']);   // もともと箱の目安に届かないので減らさない
export const tableK = (name, tier) => (LOW_TABLES.has(name) ? 1 : (SUPPLY[tier] || SUPPLY.normal)[AIR_TABLES.has(name) ? 'air' : 'box'] * (PART_PAYS[name] || 1));
/** 工具箱と武器ケースに足す青・紫の部品の数（平均）。端数は確率で1つ増える。 */
export const PART_ADD = { toolbox: 1.1, weaponbox: 2 };
/** 足した分を引く箱（書類棚と軍用物資箱の抽選回数の倍率） */
export const PART_PAYS = { filing: 0.6, military: 0.6 };
/** 赤い銃の重みの倍率。回数が減った分を戻して、生成数が前の 0.6 倍になるようにする。 */
export function redGunK(id, name, tier) {
  if (!RED_GUNS.has(id)) return 1;
  return RED_GUN_KEEP / tableK(name, tier);
}

/** 箱の表の鍵の重みの倍率。鍵の売上の割合（目標10〜20%）を、買取の上限を変えずに合わせる。上着の追加鍵（12.5%）は変えない。 */
export const KEY_WEIGHT = { normal: 1.7, kimitsu: 1.7, gokuhi: 1.2, zetsumitsu: 1 };

/** 回数の端数は確率で切り上げる。k が 1 の時は乱数を使わない。 */
export function scaleRolls(n, k, rnd) {
  if (k === 1) return n;
  const v = n * k, f = Math.floor(v);
  return f + (rnd() < v - f ? 1 : 0);
}

// 鍵の部屋の中身。倍率と上乗せの数は tools/economy/keys-tune.mjs が難度ごとに合わせて src/room-tune.js に書く。
/** 上乗せの品の組（部屋の個性）。w は重み、3番目は現金の額の幅。hi は極秘・絶密で使う組。ダイヤ・鍵・500万以上の品は入れない。 */
const G = (items, hi, top) => ({ items, hi: hi || items, top: top || hi || items });   // top = 絶密: 1枠あたりの値が高い品
export const THEMES = {
  garage: G([['l_plug', 3], ['l_tools', 3], ['l_fuel', 3], ['l_battery', 2], ['l_ecu', 2], ['l_carbatt', 2], ['l_turbo', 1.2], ['l_catalyst', 0.8]], [['l_tools', 1], ['l_fuel', 1], ['l_ecu', 2], ['l_carbatt', 2], ['l_turbo', 3], ['l_catalyst', 3]]),
  toolshed: G([['l_pliers', 3], ['l_circuit', 3], ['l_drill', 2], ['l_motor', 2], ['l_carbide', 3], ['l_plc', 2], ['l_servo', 1], ['l_caliper', 0.8]], [['l_motor', 1], ['l_carbide', 2], ['l_plc', 3], ['l_servo', 3], ['l_caliper', 3]]),
  boat: G([['l_vhf', 4], ['l_radio', 3], ['l_lens', 3], ['l_sonar', 2], ['l_satphone', 1.5], ['l_chrono', 0.7], ['l_gyro', 0.5]], [['l_vhf', 1], ['l_sonar', 2], ['l_satphone', 2], ['l_chrono', 3], ['l_gyro', 3]], [['l_chrono', 2], ['l_coins', 3], ['l_gyro', 2], ['l_sonar', 1]]),
  armory: G([['l_docs', 3], ['l_hdd', 3], ['l_ledger', 2], ['l_cmdkey', 1], ['l_optic', 1], ['cash', 4, [30000, 80000]]], [['l_docs', 2], ['l_cmdkey', 2], ['l_optic', 2], ['l_thermal', 2]]),
  office: G([['l_hdd', 3], ['l_docs', 2], ['l_ssd', 2], ['l_ledger', 2], ['cash', 3, [20000, 60000]]], [['l_docs', 2], ['l_chip', 2], ['l_gpu', 3], ['l_goldbar', 1]], [['l_coins', 3], ['l_goldbar', 3], ['l_gpu', 2], ['l_chip', 1]]),
  instrument: G([['l_circuit', 3], ['l_lens', 3], ['l_ssd', 2], ['l_chip', 1]], [['l_chip', 3], ['l_thermal', 2], ['l_gpu', 2]]),
  medical: G([['l_ampoule', 3], ['l_scanner', 1], ['l_defib', 2]], [['l_scanner', 2], ['l_vaccine', 3]]),
  luxury: G([['l_ring', 3], ['l_watch', 1], ['l_chain', 3], ['cash', 3, [20000, 80000]]], [['l_rolex', 2], ['l_goldbar', 2], ['l_coins', 2], ['l_watch', 2]], [['l_coins', 4], ['l_goldbar', 3], ['l_rolex', 1]]),
  lunar: G([['l_moonice', 2], ['l_moonrock', 2], ['l_he3', 0.5]], [['l_he3', 3], ['l_moonrock', 1], ['l_visor', 1]]),
};
export const ROOM_THEME = {
  key_whs: 'office', key_gar: 'garage', key_gas: 'garage', key_arm: 'armory', kc_white: 'instrument', kc_yellow: 'luxury', kc_red: 'office',
  kc_fac_bio: 'medical', kc_fac_srv: 'office', key_fac_arc: 'office', kc_fac_dir: 'luxury', kc_met_sig: 'instrument', key_met_pawn: 'luxury', kc_met_suite: 'luxury', kc_met_ops: 'instrument',
  kc_hb_cold: 'medical', kc_hb_bond: 'luxury', kc_hb_capt: 'boat', kc_dm_gauge: 'instrument', key_dm_tool: 'toolshed', kc_dm_relay: 'instrument', kc_dm_ops: 'instrument', key_dm_203: 'luxury', key_dm_boat: 'boat',
  kc_sp_med: 'medical', kc_sp_cmd: 'office', kc_sp_vault: 'lunar', kc_ln_bunker: 'office', kc_ln_clean: 'instrument', kc_ln_dir: 'office',
};
/** 鍵の部屋: { 鍵id: [格下げ, 回数の倍率（この2つは数か難度4つ分）, 上乗せの数（入れ物1個あたり、難度4つ分）] }。格下げ 1 = 金庫類を書類棚などの普通の箱にする。 */
export const ROOM = TUNE;
export const roomKOf = (key, tier) => { const r = ROOM[key]; return r ? [Array.isArray(r[0]) ? r[0][tier] ?? 0 : r[0], Array.isArray(r[1]) ? r[1][tier] ?? 1 : r[1]] : [0, 1]; };
export const roomBonusOf = (key, tier) => { const q = ROOM[key]?.[2]?.[tier], t = THEMES[ROOM_THEME[key]]; return q > 0 && t ? { items: tier >= 3 ? t.top : tier === 2 ? t.hi : t.items, q } : null; };
export const DOWNGRADE = { safe: 'filing', lk_safe: 'filing', lk_vault: 'filing', lk_server: 'computer', lk_military: 'military', lk_weapons: 'weaponbox', sp_safe: 'sp_filing', sp_safe2: 'sp_filing', sp_sample: 'sp_medcase', lk_fac_safe1: 'filing', lk_fac_safe2: 'filing', lk_met_safe1: 'filing', lk_met_safe2: 'filing' };

/** 鍵の部屋にある入れ物なら、その鍵の id */
export function roomKeyOf(rooms, p) {
  const y = p.y || 0;
  return (rooms || []).find((r) => p.x > r.rect.x0 - 0.1 && p.x < r.rect.x1 + 0.1 && p.z > r.rect.z0 - 0.1 && p.z < r.rect.z1 + 0.1 && y > r.y0 - 0.5 && y < r.y0 + 2.6)?.key || null;
}
