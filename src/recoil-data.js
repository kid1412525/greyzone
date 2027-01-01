// 銃ごとの撃ち止め後の戻り方と、固定の反動パターン。データだけ（計算は recoil-core.js）。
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
/** 単発で撃っているか。mode: 今の射撃モード（省くと銃の定義で見る = auto を持たない銃） */
export const isSingleShot = (d, mode) => (mode ? mode !== 'auto' : !d.modes?.includes('auto'));
/** wstats の戻り方。表に無い銃（後から足した銃）も動く。 */
export const recoilOf = (d) => AIM_RECOIL[d._wid] || (isHandCycled(d) ? ANY_HAND : isSingleShot(d) ? ANY_TAP : ANY_AUTO);

// ---------------- 固定の反動パターン ----------------
// 横の形（右が＋）。loop: 最後まで行ったら繰り返す位置。繰り返す部分は左右の和が 0 に近い（長い弾倉でも流れ続けない）。
const shape = (pts, loop = 0) => ({ pts, loop });
const mirror = (s) => shape(s.pts.map((x) => -x), s.loop);
const wave = (len, amp = 0.8) => shape(Array.from({ length: len }, (_, i) => Math.round(amp * Math.sin(2 * Math.PI * (i + 0.5) / len) * 100) / 100));
const UP = shape([0, 0.4, 0, -0.4]);
const RIGHT = shape([0.6, 0.8, 1, 1, 0.9, 0.8, 0.6, 0.4, 0.5, -0.5, 0.3, -0.3], 8);
const LATE_LEFT = shape([0, -0.2, -0.4, -0.6, -0.8, -1, -1, -1, 0.4, -0.4], 8);
const RLR = shape([0, 0.1, 0.25, 0.4, 0.5, 0.5, 0.4, 0.2, -0.1, -0.35, -0.5, -0.5, -0.3, -0.05, 0.2, 0.4, 0.5, 0.4, 0.2, 0], 8);
const R_BACK = shape([0.4, 0.8, 1, 0.8, 0.4, 0, -0.4, -0.8, -1, -0.8, -0.4, 0]);
const R_THEN_L = shape([0.6, 1, 1, 1, 0.8, 0.4, 0, -0.5, -0.8, -0.8, -0.5, 0.5, 0.8, 0.8, 0.5, -0.5], 8);
const R_UP = shape([0.4, 0.8, 0.8, 0.5, 0.2, -0.2], 4);
const L_UP = mirror(R_UP);
const UP_R = shape([0, 0, 0.1, 0, 0.2, 0.5, 0.8, 1, 1, 0.8, 0.4, -0.4], 10);
const JITTER = shape([0.9, -0.9, 0.8, -0.8, 1, -1]);
const S_CURVE = wave(12), SLOW = wave(24, 1), L_THEN_R = mirror(wave(16));
// 縦の形（平均 1）
const PV = { flat: shape([1]), soft: shape([1, 1.05, 1, 0.95]), hard: shape([1.1, 0.92, 1.06, 0.92]) };

/** h: 横の乱れの幅（度）, bend: 形どおりに横へ曲がる大きさ（度。連射できる銃は20発、他は5発の間の最大）,
 *  first: 初弾（上限は recoil-core.js の FIRST_CAP）, peak: 山, sustain: 落ち着き, ramp: 山までの発数。
 *  弾倉全体の縦の合計は変えないので、peak と sustain は 1 の近くに置く（離すと短い連射と長い連射の強さがずれる） */
const P = (h, bend, ph, first = 1.1, peak = 1.04, sustain = 1, ramp = 4, pv = PV.flat) => ({ h, bend, ph, first, peak, sustain, ramp, pv });

export const PATTERN = {
  w_px9: P(0.095, 0.15, mirror(RIGHT), 1.05, 1, 1, 3), w_vk5: P(0.079, 0.3, S_CURVE, 1.1, 1.04, 0.96, 4, PV.soft),
  w_kr556: P(0.18, 0.3, RLR, 1.25, 1.06, 0.97, 4, PV.soft), w_s12: P(0.188, 0.04, UP, 1, 1, 1),
  w_mr762: P(0.235, 0.35, RIGHT, 1.1, 1.02, 1, 3), w_rv11: P(0.232, 0.3, RIGHT, 1.1, 1, 1, 3),
  w_rx9: P(0.219, 0.45, R_BACK, 1.1, 1.1, 1.01, 4, PV.hard), w_br762: P(0.343, 0.5, R_THEN_L, 1.35, 1.08, 0.98, 5, PV.hard),
  w_m7: P(0.147, 0.3, R_UP, 1.3, 1.06, 0.95, 4, PV.soft), w_lr84: P(0.15, 0.04, UP, 1, 1, 1),
  w_lm556: P(0.206, 0.5, SLOW, 1.4, 1.03, 0.97, 8, PV.soft), w_sa12: P(0.328, 0.45, RIGHT, 1.05, 1.04, 1, 3, PV.hard),
  w_vector: P(0.077, 0.1, JITTER, 1, 1, 0.97), w_mpx: P(0.046, 0.12, mirror(RIGHT), 1.05, 1.02, 0.96),
  w_g36c: P(0.223, 0.45, LATE_LEFT, 1.15, 1.08, 0.99, 4, PV.soft), w_hk416: P(0.083, 0.25, UP_R, 1.15, 1.04, 0.96),
  w_m1014: P(0.212, 0.3, mirror(RIGHT), 1.05, 1.02, 1, 3), w_usas: P(0.25, 0.4, R_THEN_L, 1.1, 1.06, 0.98, 3, PV.hard),
  w_m1a: P(0.345, 0.45, R_THEN_L, 1.15, 1.04, 1, 3, PV.hard), w_fal: P(0.474, 0.5, RIGHT, 1.4, 1.1, 1, 5, PV.hard),
  w_mk20: P(0.121, 0.08, UP, 1.1, 1, 0.99, 3), w_deagle: P(0.328, 0.4, RIGHT, 1.1, 1, 1, 3),
  w_44carb: P(0.139, 0.25, mirror(RIGHT), 1.1, 1, 1, 3), w_raitei: P(0.09, 0.05, UP, 1.05, 1, 1, 3),
  w_t5000: P(0.194, 0.4, RIGHT, 1, 1, 1), w_trg42: P(0.145, 0.04, UP, 1, 1, 1),
  w_ssg08: P(0.104, 0.03, UP, 1, 1, 1), w_mrad: P(0.102, 0.03, UP, 1, 1, 1),
  w_kb: P(0.044, 0.15, RIGHT, 1.05, 1.02, 0.97, 4, PV.soft), w_rasetsu: P(0.122, 0.3, L_UP, 1.1, 1.04, 0.95, 3),
  w_hakko: P(0.12, 0.15, RIGHT, 1.05, 1, 1, 3), w_yoiyami: P(0.03, 0.1, RIGHT, 1, 1, 0.96),
  w_kongo: P(0.19, 0.25, mirror(RIGHT), 1.1, 1.04, 0.96, 3, PV.soft), w_hisame: P(0.203, 0.35, RIGHT, 1.1, 1.02, 1, 3),
  w_oboro: P(0.045, 0.2, L_THEN_R, 1, 1.02, 0.96, 4, PV.soft),
};
const ANY_PATTERN = P(0.15, 0.2, RLR, 1.15, 1.04, 0.98);
/** 表に無い銃（後から足した銃）も動く。 */
export const patternOf = (id) => PATTERN[id] || ANY_PATTERN;

// ---------------- アタッチメントの反動軽減（段階2後半） ----------------
// 部品の倍率 [縦, 横]。表に無い部品（専用パーツ・バレルなど）は定義の値のまま。敵は部品を使わない。
const PART_RECOIL = {
  md_comp: [0.938, 0.938], md_flash: [0.956, 0.956], md_stubby: [0.971, 0.943], md_hstop: [0.96, 0.96],
  md_stk_fixed: [0.943, 0.943], md_stk_adj: [0.943, 0.943], md_stk_heavy: [0.893, 0.948], md_stk_pistol: [0.943, 0.943],
  md_stk_skel: [1, 1.05], md_stk_fold: [1.3, 1.3], md_stk_cqb: [0.927, 0.966], md_stk_cheek: [0.914, 0.914],
  md_stk_pad: [0.892, 0.949], md_stk_sniper: [0.747, 0.876], md_supp9: [0.907, 0.907], md_supp556: [0.858, 0.858],
  md_supp762: [0.78, 0.78], md_brake: [0.938, 0.938], md_vgrip: [0.949, 0.977], md_agrip: [0.958, 0.92],
  md_fg_basic: [0.949, 0.977], md_fg_half: [0.948, 0.935], md_fg_heavy: [0.892, 0.949], md_fg_bipod: [0.892, 0.949],
  md_pg_rubber: [0.976, 0.954], md_pg_heavy: [0.958, 0.981], md_pg_thumb: [0.964, 0.931], md_supp68: [0.78, 0.78],
  md_supp84: [0.78, 0.78], md_fg_vstab: [0.835, 0.922], md_fg_balance: [0.835, 0.922], md_fg_hip: [0.937, 0.88],
  md_supp_c9: [0.938, 0.938], md_supp_h9: [0.907, 0.907], md_supp_c556: [0.907, 0.907], md_supp_h556: [0.78, 0.78],
  md_supp_c762: [0.907, 0.907], md_supp_h762: [0.78, 0.78], md_supp_h84: [0.78, 0.78], md_supp_multi: [0.858, 0.858],
  md_supp_ti9: [0.78, 0.78], md_supp_ti556: [0.78, 0.78], md_supp_ti762: [0.78, 0.78], md_supp_ti68: [0.78, 0.78],
};
export const partRecoil = (id, d) => PART_RECOIL[id] || [(d.recoil || 1) * (d.recoilV || 1), (d.recoil || 1) * (d.recoilH || 1)];
/** 通常部品の倍率の下限（専用パーツには掛けない） */
export const PART_FLOOR = { red: 0.25, other: 0.3 };
/** 通常部品の効きの指数（無い銃は 1）: 部位の少ない銃と赤を目安の範囲に合わせる */
export const CUSTOM = {
  w_m7: 1.3, w_mrad: 1.3, w_hakko: 1.3, w_yoiyami: 1.5, w_kb: 2.8, w_rasetsu: 2.5,      // 赤（専用品なしの通常フルを元の25〜40%へ）
  w_vk5: 1.15, w_rx9: 1.15, w_vector: 1.15, w_mpx: 1.15, w_oboro: 1.15,
  w_px9: 1.5, w_s12: 1.5, w_sa12: 1.5, w_m1014: 1.5, w_usas: 1.5, w_kongo: 1.5,         // 部位の少ない拳銃・散弾銃
  w_deagle: 1.8, w_rv11: 1.8, w_raitei: 1.8,
};

// ---------------- 移動中のばらけ ----------------
/** 移動中の腰だめの広がり（倍率）。小さいほど走り撃ちに向く */
export const MOVE = {
  w_px9: 1.22, w_vk5: 1.2, w_kr556: 1.3, w_s12: 1.3, w_mr762: 1.6, w_rv11: 1.4, w_rx9: 1.3,
  w_br762: 1.45, w_m7: 1.25, w_lr84: 2, w_lm556: 1.7, w_sa12: 1.35, w_vector: 1.2, w_mpx: 1.15,
  w_g36c: 1.28, w_hk416: 1.22, w_m1014: 1.3, w_usas: 1.45, w_m1a: 1.7, w_fal: 1.5, w_mk20: 1.5,
  w_deagle: 1.45, w_44carb: 1.3, w_raitei: 1.25, w_t5000: 2.1, w_trg42: 2, w_ssg08: 1.9, w_mrad: 1.8,
  w_kb: 1.1, w_rasetsu: 1.3, w_hakko: 1.8, w_yoiyami: 1.1, w_kongo: 1.4, w_hisame: 2, w_oboro: 1.12,
};
export const moveSpreadOf = (id) => MOVE[id] ?? 1.3;
/** 移動しながら覗いた時に足すばらけ（rad）: (倍率 − 1) × これ。狙撃銃で約4mrad、短機関銃で1mrad以下 */
export const MOVE_ADS = 0.004;
