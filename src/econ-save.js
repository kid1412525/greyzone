// ============================================================
// GREYZONE — 経済のセーブ項目（profile.econ）と、テスト用セーブ。inventory.js から読むので他を import しない。
// econ = { v, startAt, move, buy, ticket, open, cut, dia, sum }
// ============================================================

/** `?testsave`（と開発用の `?max`）で開いた時は、本番と別の名前で保存する。開発用の配布・大型クーポンはここだけ。 */
export const TEST_SAVE = typeof location !== 'undefined' && /[?&](testsave|max)\b/.test(String(location.search || ''));
export const saveKey = (k, test = TEST_SAVE) => (test ? k.replace(/^greyzone_/, 'greyzone_test_') : k);

/** 鍵の回数を短くする前の表。`key10` より古いセーブの移行はこの回数を上限にする（新しい回数で切り詰めない）。 */
export const OLD_KEY_USES = { key_whs: 250, key_gas: 250, key_gar: 200, key_arm: 120, kc_white: 200, kc_yellow: 200, kc_red: 100, key_met_pawn: 150, kc_met_sig: 160, kc_met_ops: 120, kc_met_suite: 100, kc_hb_cold: 200, kc_hb_bond: 160, kc_hb_capt: 100, kc_fac_srv: 160, kc_fac_bio: 120, kc_fac_dir: 100, key_fac_arc: 150, kc_dm_relay: 200, kc_dm_ops: 160, kc_dm_gauge: 100, key_dm_boat: 150, key_dm_203: 150, key_dm_tool: 150, kc_sp_med: 200, kc_sp_vault: 160, kc_sp_cmd: 100 };

/** ノーマルの装備と弾薬・医療品をそろえる目安（資金の確認・緊急支給が使う） */
export const KIT_COST = 250000;

export const newEcon = (now = Date.now()) => ({ v: 1, startAt: now });

// ---- 出撃の印: 出撃を確定した時に保存し、正しく終われば消す。起動時に残っていたら「途中終了」。
export function openRaid(profile, info) {
  const e = (profile.econ ||= newEcon());
  e.open = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, at: Date.now(), ...info };
  return e.open;
}
export function closeRaid(profile) {
  const e = profile.econ;
  if (!e?.open) return null;
  const o = e.open; delete e.open; e.cut = 0;
  return o;
}
/** 途中で閉じられた出撃を1回だけ数える。装備は失わない。参加費とチケットは戻さない。 */
export function recoverOpen(profile) {
  const e = profile.econ;
  if (!e?.open) return null;
  const o = e.open; delete e.open;
  e.cut = (e.cut || 0) + 1;
  profile.stats.raids = (profile.stats.raids || 0) + 1;
  profile.stats.cut = (profile.stats.cut || 0) + 1;
  return { ...o, streak: e.cut };
}
