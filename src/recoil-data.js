// 銃ごとの撃ち止め後の戻り方。データだけ（計算は recoil-core.js）。
//   ret: 手で抑えなかった反動のうち、自動で戻る割合　omega: 戻りのばねの速さ（大きいほど速い）
//   delay: 戻り始めるまでの秒数（auto のある銃は recoverDelay() が撃つ間隔に合わせて延ばす。単発だけの銃はこのまま）
const auto = (ret, omega) => ({ ret, omega, delay: 0.1 });
const tap = (ret, omega) => ({ ret, omega, delay: 0.12 });    // 単発だけの半自動（狙撃銃・拳銃・リボルバー・散弾銃）
const hand = (ret, omega) => ({ ret, omega, delay: 0.25 });   // ボルト・ポンプ

export const AIM_RECOIL = {
  w_px9: tap(0.9, 16), w_vk5: auto(0.85, 16), w_kr556: auto(0.8, 13), w_s12: hand(0.85, 7), w_mr762: tap(0.85, 10),
  w_rv11: tap(0.85, 8.5), w_rx9: auto(0.75, 13), w_br762: auto(0.75, 10), w_m7: auto(0.85, 14), w_lr84: hand(0.92, 6.5),
  w_lm556: auto(0.7, 8), w_sa12: tap(0.75, 8), w_vector: auto(0.85, 18), w_mpx: auto(0.9, 18), w_g36c: auto(0.8, 13),
  w_hk416: auto(0.85, 15), w_m1014: tap(0.8, 9), w_usas: auto(0.75, 8), w_m1a: tap(0.8, 9), w_fal: auto(0.7, 9),
  w_mk20: tap(0.9, 12.5), w_deagle: tap(0.8, 8), w_44carb: tap(0.85, 11), w_raitei: tap(0.9, 11), w_t5000: hand(0.9, 5.8),
  w_trg42: hand(0.92, 6.3), w_ssg08: hand(0.95, 7.5), w_mrad: hand(0.95, 8.5), w_kb: auto(0.9, 20), w_rasetsu: auto(0.85, 11),
  w_hakko: tap(0.92, 9.5), w_yoiyami: auto(0.9, 20), w_kongo: auto(0.8, 9.5), w_hisame: tap(0.88, 8), w_oboro: auto(0.9, 18),
};
const ANY_AUTO = auto(0.8, 12), ANY_TAP = tap(0.85, 10), ANY_HAND = hand(0.9, 7);

/** 手で次の弾を送る銃（wstats / def） */
export const isHandCycled = (d) => !!d.modes?.some((m) => m === 'bolt' || m === 'pump');
/** auto を持たない銃（半自動・ボルト・ポンプ） */
export const isSingleShot = (d) => !d.modes?.includes('auto');
/** wstats の戻り方。表に無い銃（後から足した銃）も動く。 */
export const recoilOf = (d) => AIM_RECOIL[d._wid] || (isHandCycled(d) ? ANY_HAND : isSingleShot(d) ? ANY_TAP : ANY_AUTO);
