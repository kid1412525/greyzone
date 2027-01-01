// 銃ごとの撃ち止め後の戻り方。データだけ（計算は recoil-core.js）。
//   ret: 手で抑えなかった反動のうち、自動で戻る割合　omega: 戻りのばねの速さ（大きいほど速い）
//   delay: 戻り始めるまでの最短の秒数（連射できる銃は recoverDelay() が撃つ間隔に合わせて延ばす）
const auto = (ret, omega) => ({ ret, omega, delay: 0.1 });
const hand = (ret, omega) => ({ ret, omega, delay: 0.25 });   // ボルト・ポンプ

export const AIM_RECOIL = {
  w_px9: auto(0.9, 16), w_vk5: auto(0.85, 16), w_kr556: auto(0.8, 13), w_s12: hand(0.85, 7), w_mr762: auto(0.85, 10),
  w_rv11: auto(0.85, 8.5), w_rx9: auto(0.75, 13), w_br762: auto(0.75, 10), w_m7: auto(0.85, 14), w_lr84: hand(0.92, 6.5),
  w_lm556: auto(0.7, 8), w_sa12: auto(0.75, 8), w_vector: auto(0.85, 18), w_mpx: auto(0.9, 18), w_g36c: auto(0.8, 13),
  w_hk416: auto(0.85, 15), w_m1014: auto(0.8, 9), w_usas: auto(0.75, 8), w_m1a: auto(0.8, 9), w_fal: auto(0.7, 9),
  w_mk20: auto(0.9, 12.5), w_deagle: auto(0.8, 8), w_44carb: auto(0.85, 11), w_raitei: auto(0.9, 11), w_t5000: hand(0.9, 5.8),
  w_trg42: hand(0.92, 6.3), w_ssg08: hand(0.95, 7.5), w_mrad: hand(0.95, 8.5), w_kb: auto(0.9, 20), w_rasetsu: auto(0.85, 11),
  w_hakko: auto(0.92, 9.5), w_yoiyami: auto(0.9, 20), w_kongo: auto(0.8, 9.5), w_hisame: auto(0.88, 8), w_oboro: auto(0.9, 18),
};
const ANY_AUTO = auto(0.8, 12), ANY_HAND = hand(0.9, 7);

/** 手で次の弾を送る銃（wstats / def） */
export const isHandCycled = (d) => !!d.modes?.some((m) => m === 'bolt' || m === 'pump');
/** wstats の戻り方。表に無い銃（後から足した銃）も動く。 */
export const recoilOf = (d) => AIM_RECOIL[d._wid] || (isHandCycled(d) ? ANY_HAND : ANY_AUTO);
