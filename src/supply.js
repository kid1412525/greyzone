// ============================================================
// GREYZONE — 供給の調整（docs/economy/plan.md 7章・14章）。数はここだけ。
// 箱の抽選回数を難度ごとに掛け、赤い銃の自然供給を前の約6割にし、死体の金目の物を減らす。
// 鍵の部屋は鍵ごとに中身を合わせる（tools/economy/room-k.mjs で測って決めた値）。
// ============================================================
/** 抽選回数の倍率。box: 普通の箱・鍵の部屋、air: 空中補給と輸送車 */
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

/** 鍵の部屋: { 鍵id: [格下げ, 回数の倍率] }。格下げ 1 = 金庫類を書類棚などの普通の箱にする。 */
export const ROOM = { key_whs: [0,0.63], key_gar: [0,0.87], key_gas: [0,0.56], kc_white: [0,0.3], kc_yellow: [0,0.69], kc_fac_bio: [0,0.5], kc_fac_srv: [1,1], key_fac_arc: [0,0.35], kc_met_sig: [0,0.24], key_met_pawn: [1,1], kc_met_ops: [0,0.47], kc_hb_cold: [0,0.69], kc_hb_bond: [0,0.68], kc_hb_capt: [0,1.46], kc_dm_gauge: [0,2.99], key_dm_tool: [0,1.18], kc_dm_ops: [0,1.29], key_dm_203: [0,0.51], key_dm_boat: [0,1.21], kc_sp_med: [0,0.4], kc_sp_vault: [0,0.4], kc_ln_bunker: [0,1.54], kc_ln_clean: [0,0.68] };
/** 鍵の部屋の上乗せ: 部屋の入れ物1個ごとに確率 p で小さい高価な品を1個足す。武器庫は銃と防具ばかりで、かばんの容量と死亡を考えると普通の箱と稼ぎが変わらないため（docs/economy/plan.md 15章）。ダイヤ・鍵・至宝は入れない。 */
export const ROOM_BONUS = { key_arm: { p: 0.155, items: [['l_docs', 3], ['l_hdd', 3], ['l_ledger', 2], ['cash', 4, [30000, 80000]]] } };
export const DOWNGRADE = { safe: 'filing', lk_safe: 'filing', lk_vault: 'filing', lk_server: 'computer', lk_military: 'military', lk_weapons: 'weaponbox', sp_safe: 'sp_filing', sp_safe2: 'sp_filing', sp_sample: 'sp_medcase', lk_fac_safe1: 'filing', lk_fac_safe2: 'filing', lk_met_safe1: 'filing', lk_met_safe2: 'filing' };

/** 鍵の部屋にある入れ物なら、その鍵の id */
export function roomKeyOf(rooms, p) {
  const y = p.y || 0;
  return (rooms || []).find((r) => p.x > r.rect.x0 - 0.1 && p.x < r.rect.x1 + 0.1 && p.z > r.rect.z0 - 0.1 && p.z < r.rect.z1 + 0.1 && y > r.y0 - 0.5 && y < r.y0 + 2.6)?.key || null;
}
