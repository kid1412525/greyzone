// ============================================================
// GREYZONE — weapon-specific barrels (mod slot 'barrel'). Merged into ITEMS by items.js.
// No barrel mod = the weapon's stock barrel (stock stats from weapon-stats.js).
// Fields: only (weapon ids), dmgMul, rangeMul (falloff start), velMul (muzzle velocity → flatter
// trajectory), ergo (操作速度), recoil (コントロール), stability (安定性 points), spread.
// model: barrel_short | barrel_long | barrel_match (3D meshes: weapons.js mountModMeshes, optional).
// Must not import items.js (circular).
// ============================================================

// archetypes
const SHORT = { dmgMul: 0.93, rangeMul: 0.75, velMul: 0.9, ergo: 8, recoil: 1.05, stability: -4, balance: 5, model: 'barrel_short', w: 2, h: 1, color: '#34373b' };
const LONG = { dmgMul: 1.06, rangeMul: 1.3, velMul: 1.08, ergo: -9, recoil: 0.92, stability: 4, balance: -6, model: 'barrel_long', w: 3, h: 1, color: '#2c2f32' };
const MATCH = { dmgMul: 1.03, rangeMul: 1.15, velMul: 1.05, spread: 0.85, ergo: -3, balance: -2, model: 'barrel_match', w: 3, h: 1, color: '#3b3a33' };
const FLUTED = { dmgMul: 1.0, rangeMul: 1.06, velMul: 1.02, spread: 0.94, ergo: 4, stability: 5, balance: 2, model: 'barrel_match', w: 3, h: 1, color: '#3d3c35' };

// ---- premium archetypes (金 / 赤): clearly better than SHORT/LONG/MATCH with little or no trade-off
const FORGED = { dmgMul: 1.05, rangeMul: 1.22, velMul: 1.07, spread: 0.9, recoil: 0.96, ergo: -2, stability: 3, balance: 0, model: 'barrel_match', w: 3, h: 1, color: '#4a463a' };   // 冷間鍛造
const CARBON = { dmgMul: 1.04, rangeMul: 1.28, velMul: 1.08, spread: 0.94, recoil: 0.94, ergo: 2, balance: 3, model: 'barrel_long', w: 3, h: 1, color: '#1e2124' };   // カーボン巻き軽量長銃身
const POLY = { dmgMul: 1.07, rangeMul: 1.2, velMul: 1.1, spread: 0.92, recoil: 0.95, ergo: -3, stability: 2, balance: -1, model: 'barrel_match', w: 3, h: 1, color: '#46433a' };   // ポリゴナルライフリング
const ULTRA = { dmgMul: 1.2, rangeMul: 1.7, velMul: 1.25, spread: 0.74, recoil: 0.8, pierce: 0.2, ergo: 9, stability: 8, balance: 10, model: 'barrel_match', w: 3, h: 1, color: '#3a2024', noTrade: true };   // 至宝: 超硬合金 + 全域最適化

const TWIN = { w_kongo: ['w_rasetsu'], w_hisame: ['w_byakuya'], w_oboro: ['w_gesshoku'] };      // 討伐工房: the same gun, the same barrels
const B = (wid, kind, name, short, price, minLv, desc, extra = {}) => ({ name, short, type: 'mod', slot: 'barrel', only: [wid, ...(TWIN[wid] || [])], keepSize: true, ...kind, price, ...(minLv ? { minLv } : {}), desc, ...extra });

export const BARREL_ITEMS = {
  // M17 pistol (stock 4.7")
  br_px9_s: B('w_px9', SHORT, 'M17 3.9インチ コンパクトバレル', 'M17 3.9"', 6000, 0, '短く軽い拳銃用バレル。抜き撃ちが速くなるが、弾速と射程は落ちる。', { w: 1 }),
  br_px9_l: B('w_px9', LONG, 'M17 5.3インチ 延長バレル', 'M17 5.3"', 9500, 4, 'スライドから突き出す延長バレル。初速が上がり中距離でも威力が落ちにくい。', { w: 2 }),
  br_px9_m: B('w_px9', MATCH, 'M17 4.7インチ 競技用バレル', 'M17 Match', 14000, 8, '精密加工された競技用バレル。集弾性と照準の安定性が向上する。', { w: 2 }),
  // MP5 (stock 8.9")
  br_vk5_s: B('w_vk5', SHORT, 'MP5 4.5インチ ショートバレル', 'MP5 4.5"', 9000, 0, '室内戦向けの短縮バレル。取り回しは抜群だが射程は短い。'),
  br_vk5_l: B('w_vk5', LONG, 'MP5 11インチ ロングバレル', 'MP5 11"', 14000, 5, '延長ハンドガード用のロングバレル。9mmでも中距離の威力を保つ。'),
  br_vk5_f: B('w_vk5', FLUTED, 'MP5 8.9インチ フルート軽量バレル', 'MP5 Fluted', 18000, 10, '溝切り加工で軽量化した標準長バレル。操作性と安定性を両立する。'),
  // M4A1 (stock 14.5")
  br_kr556_s: B('w_kr556', SHORT, 'M4A1 11.5インチ 短縮バレル', 'M4A1 11.5"', 14000, 0, 'CQB向けの短縮バレル。構えと取り回しが速くなるが、初速が落ち遠距離の威力が下がる。'),
  br_kr556_l: B('w_kr556', LONG, 'M4A1 18インチ ロングバレル', 'M4A1 18"', 22000, 6, '重いロングバレル。初速と有効射程が伸び、反動も抑えられるが取り回しは重い。'),
  br_kr556_m: B('w_kr556', MATCH, 'M4A1 16インチ 精密マッチバレル', 'M4A1 Match', 32000, 12, '精密射撃用のマッチグレードバレル。集弾性と安定性が大きく向上する。'),
  // M870 (stock 18.5")
  br_s12_s: B('w_s12', SHORT, 'M870 14インチ 短銃身', 'M870 14"', 7000, 0, '切り詰めた短銃身。室内で振り回しやすいが散弾の威力が早く落ちる。'),
  br_s12_l: B('w_s12', LONG, 'M870 26インチ ロングバレル', 'M870 26"', 11000, 4, '鳥撃ち用の長銃身。散弾が遠くまで威力を保つ。'),
  br_s12_m: B('w_s12', MATCH, 'M870 20インチ ライフルドバレル', 'M870 Rifled', 16000, 9, '施条を刻んだスラッグ用バレル。スラッグ弾の精度と射程が向上する。'),
  // M110 (stock 20")
  br_mr762_s: B('w_mr762', SHORT, 'M110 16インチ カービンバレル', 'M110 16"', 18000, 0, '短く軽いカービン長バレル。素早く構えられるが遠距離性能は落ちる。'),
  br_mr762_l: B('w_mr762', LONG, 'M110 22インチ ヘビーバレル', 'M110 22"', 28000, 8, '肉厚のヘビーバレル。初速・射程・反動制御が向上する。'),
  br_mr762_m: B('w_mr762', FLUTED, 'M110 20インチ フルート精密バレル', 'M110 Fluted', 42000, 14, '溝切り加工の精密バレル。軽さと精度、照準の安定性を兼ね備える。'),
  // M29 revolver (stock 6.5")
  br_rv11_s: B('w_rv11', SHORT, 'M29 4インチ 短銃身', 'M29 4"', 9000, 0, '携行向けの短銃身。抜き撃ちは速いが、マグナム弾の伸びは落ちる。', { w: 1 }),
  br_rv11_l: B('w_rv11', LONG, 'M29 8.4インチ ロングバレル', 'M29 8.4"', 15000, 6, '狩猟用のロングバレル。初速が上がり反動が穏やかになる。', { w: 2 }),
  // Micro UZI (stock 4.6")
  br_rx9_s: B('w_rx9', SHORT, 'マイクロUZI 3.5インチ 短縮バレル', 'UZI 3.5"', 8000, 0, 'さらに切り詰めた超短銃身。最速の取り回しと引き換えに射程が短い。', { w: 1 }),
  br_rx9_l: B('w_rx9', LONG, 'マイクロUZI 6インチ 延長バレル', 'UZI 6"', 12000, 5, '延長バレル。弾速と集弾性が上がり、少し離れた敵にも当てやすくなる。', { w: 2 }),
  // MK17 (stock 16")
  br_br762_s: B('w_br762', SHORT, 'MK17 13インチ CQCバレル', 'MK17 13"', 22000, 0, '近接戦闘向けの短縮バレル。7.62mmの取り回しを改善する。'),
  br_br762_l: B('w_br762', LONG, 'MK17 20インチ ロングバレル', 'MK17 20"', 34000, 10, '長距離向けのロングバレル。初速と射程が伸び、反動も抑えられる。'),
  br_br762_m: B('w_br762', MATCH, 'MK17 16インチ 精密マッチバレル', 'MK17 Match', 48000, 15, 'マッチグレードの標準長バレル。精度と安定性が向上する。'),
  // M7 (stock 16") — legendary
  br_m7_s: B('w_m7', SHORT, 'M7 13インチ 短縮バレル', 'M7 13"', 140000, 25, 'M7の短縮バレル。6.8mm高圧弾のまま取り回しを大きく改善する。'),
  br_m7_l: B('w_m7', LONG, 'M7 20インチ ロングバレル', 'M7 20"', 190000, 28, 'M7用のロングバレル。もとより高い初速がさらに伸び、遠距離でも威力が衰えない。'),
  br_m7_m: B('w_m7', MATCH, 'M7 16インチ 精密フルートバレル', 'M7 Match', 260000, 30, 'M7用の精密フルートバレル。精度・安定性・射程のすべてを底上げする。【高級品】'),
  // AWM (stock 26")
  br_lr84_s: B('w_lr84', SHORT, 'AWM 20インチ 短縮バレル', 'AWM 20"', 30000, 0, '狙撃銃の短縮バレル。取り回しは良くなるが初速と射程が落ちる。'),
  br_lr84_l: B('w_lr84', LONG, 'AWM 27インチ ヘビーバレル', 'AWM 27"', 48000, 12, '肉厚のヘビーバレル。超遠距離でも弾道が落ちにくい。'),
  br_lr84_m: B('w_lr84', FLUTED, 'AWM 26インチ フルート精密バレル', 'AWM Fluted', 70000, 18, '溝切り加工の精密バレル。軽量化と精度向上を両立する。'),
  // M249 (stock 18")
  br_lm556_s: B('w_lm556', SHORT, 'M249 14インチ 短銃身', 'M249 14"', 20000, 0, '空挺用の短銃身。重い機関銃を少しでも振り回しやすくする。'),
  br_lm556_l: B('w_lm556', LONG, 'M249 20.5インチ ヘビーバレル', 'M249 20.5"', 30000, 10, '連続射撃に耐える肉厚のヘビーバレル。射程と反動制御が向上する。'),
  // Saiga-12 (stock 19")
  br_sa12_s: B('w_sa12', SHORT, 'サイガ12 14インチ 短銃身', 'Saiga 14"', 10000, 0, '短く切り詰めた銃身。取り回しが良くなるが散弾がすぐ散る。'),
  br_sa12_l: B('w_sa12', LONG, 'サイガ12 22インチ ロングバレル', 'Saiga 22"', 15000, 6, '長銃身。散弾・スラッグが遠くまで威力を保つ。'),
  // boss guns
  br_kongo_s: B('w_kongo', SHORT, 'AA-12 13インチ 短縮バレル', 'AA-12 13"', 40000, 18, '「金剛」用の短縮バレル。重いフルオート散弾銃の取り回しを改善する。'),
  br_kongo_l: B('w_kongo', LONG, 'AA-12 18インチ ロングバレル', 'AA-12 18"', 52000, 20, '「金剛」用のロングバレル。散弾の威力が遠くまで続く。'),
  br_hisame_s: B('w_hisame', SHORT, 'MK22 20インチ 短縮バレル', 'MK22 20"', 60000, 20, '「氷雨」用の短縮バレル。取り回しを優先した構成。'),
  br_hisame_m: B('w_hisame', FLUTED, 'MK22 26インチ フルート精密バレル', 'MK22 Fluted', 95000, 24, '「氷雨」用の精密バレル。軽く、精度と安定性に優れる。'),
  br_oboro_s: B('w_oboro', SHORT, 'MP5SD 4.5インチ 短縮一体型バレル', 'MP5SD 4.5"', 30000, 15, '「朧」用の短縮一体型消音バレル。より小さく、より速く。'),
  br_oboro_l: B('w_oboro', LONG, 'MP5SD 8.9インチ 延長一体型バレル', 'MP5SD 8.9"', 38000, 18, '「朧」用の延長一体型消音バレル。亜音速でも弾道が安定する。'),
  // ---------------- 追加: 専用バレルがなかった武器 (短 / 長 / 精密) ----------------
  // Vector (stock 6.5")
  br_vector_s: B('w_vector', SHORT, 'Vector 5.5インチ 短縮バレル', 'Vector 5.5"', 20000, 8, 'ごく短い短縮バレル。抜き撃ちと取り回しが軽くなるが、弾速と射程は落ちる。'),
  br_vector_l: B('w_vector', LONG, 'Vector 8インチ ロングバレル', 'Vector 8"', 28000, 12, '延長バレル。初速が上がり、中距離でも威力が落ちにくい。'),
  br_vector_m: B('w_vector', MATCH, 'Vector 6.5インチ 精密バレル', 'Vector Match', 38000, 14, 'マッチグレードの標準長バレル。集弾性が向上する。'),
  // MPX (stock 8")
  br_mpx_s: B('w_mpx', SHORT, 'MPX 6インチ 短縮バレル', 'MPX 6"', 30000, 10, '室内戦向けに切り詰めたバレル。取り回しが良くなる。'),
  br_mpx_l: B('w_mpx', LONG, 'MPX 10インチ ロングバレル', 'MPX 10"', 42000, 14, '延長バレル。9mmでも中距離まで威力を保つ。'),
  br_mpx_f: B('w_mpx', FLUTED, 'MPX 8インチ フルート軽量バレル', 'MPX Fluted', 52000, 18, '溝切りで軽量化した標準長バレル。操作性と安定性を両立する。'),
  // G36C (stock 9")
  br_g36c_s: B('w_g36c', SHORT, 'G36C 7.5インチ 短縮バレル', 'G36C 7.5"', 9000, 0, 'さらに短い超コンパクトバレル。取り回しは抜群だが射程が短い。'),
  br_g36c_l: B('w_g36c', LONG, 'G36K 12.5インチ ロングバレル', 'G36K 12.5"', 15000, 4, '一回り長いバレル。初速が上がり、5.56mmの伸びが増す。'),
  br_g36c_m: B('w_g36c', MATCH, 'G36C 9インチ 精密バレル', 'G36C Match', 22000, 8, '精密加工バレル。集弾性と安定性が向上する。'),
  // HK416A5 (stock 14.5")
  br_hk416_s: B('w_hk416', SHORT, 'HK416 10.4インチ 短縮バレル', 'HK416 10.4"', 40000, 18, 'CQB向けの短縮バレル。構えが速く、取り回しが大きく向上する。'),
  br_hk416_l: B('w_hk416', LONG, 'HK416 16.5インチ ロングバレル', 'HK416 16.5"', 52000, 20, '延長バレル。初速と有効射程が伸び、反動も落ち着く。'),
  br_hk416_m: B('w_hk416', MATCH, 'HK416 14.5インチ 精密バレル', 'HK416 Match', 62000, 22, 'ハンマー鍛造の精密バレル。集弾性と安定性が高い。'),
  // M1014 (stock 18.5")
  br_m1014_s: B('w_m1014', SHORT, 'M1014 14インチ 短銃身', 'M1014 14"', 14000, 4, '切り詰めた短銃身。室内で振り回しやすいが散弾の威力が早く落ちる。'),
  br_m1014_l: B('w_m1014', LONG, 'M1014 22インチ ロングバレル', 'M1014 22"', 22000, 8, '長銃身。散弾が遠くまで威力を保つ。'),
  br_m1014_m: B('w_m1014', MATCH, 'M1014 20インチ ライフルドバレル', 'M1014 Rifled', 30000, 12, 'スラッグ用の施条バレル。スラッグ弾の精度と射程が向上する。'),
  // USAS-12 (stock 18")
  br_usas_s: B('w_usas', SHORT, 'USAS-12 14インチ 短銃身', 'USAS 14"', 38000, 12, '短縮銃身。重いフルオート散弾銃の取り回しを改善する。'),
  br_usas_l: B('w_usas', LONG, 'USAS-12 22インチ ロングバレル', 'USAS 22"', 54000, 16, '長銃身。散弾の威力が遠くまで続く。'),
  // M1A (stock 22")
  br_m1a_s: B('w_m1a', SHORT, 'M1A 18インチ スカウトバレル', 'M1A 18"', 20000, 4, '短く軽いスカウト銃身。構えが速くなるが遠距離は不利。'),
  br_m1a_l: B('w_m1a', LONG, 'M1A 25インチ ヘビーバレル', 'M1A 25"', 32000, 10, '肉厚の長銃身。初速・射程・反動制御が向上する。'),
  br_m1a_m: B('w_m1a', MATCH, 'M1A 22インチ 競技用バレル', 'M1A Match', 40000, 14, 'ナショナルマッチ仕様のバレル。精度と安定性が大きく向上する。'),
  // FAL (stock 21")
  br_fal_s: B('w_fal', SHORT, 'FAL 16.3インチ パラバレル', 'FAL 16.3"', 22000, 4, '空挺用の短縮バレル。取り回しが改善するが射程は落ちる。'),
  br_fal_l: B('w_fal', LONG, 'FAL 23インチ 重銃身', 'FAL 23"', 34000, 10, '分隊支援用の重銃身。初速と反動制御が向上する。'),
  br_fal_m: B('w_fal', FLUTED, 'FAL 21インチ フルート軽量バレル', 'FAL Fluted', 44000, 14, '溝切りの軽量バレル。軽さと安定性を兼ね備える。'),
  // MK20 SSR (stock 20")
  br_mk20_s: B('w_mk20', SHORT, 'MK20 16インチ 短縮バレル', 'MK20 16"', 70000, 20, 'マークスマンの近距離対応バレル。取り回しを優先した構成。'),
  br_mk20_l: B('w_mk20', LONG, 'MK20 24インチ ヘビーバレル', 'MK20 24"', 98000, 24, '肉厚のヘビーバレル。超遠距離でも弾道が落ちにくい。'),
  br_mk20_f: B('w_mk20', FLUTED, 'MK20 20インチ フルート精密バレル', 'MK20 Fluted', 125000, 26, '軽量化と精度を両立した精密バレル。'),
  // デザートイーグル (stock 6")
  br_deagle_l: B('w_deagle', LONG, 'DE 10インチ ロングバレル', 'DE 10"', 17000, 4, '延長バレル。マグナム弾の初速が上がり、反動も穏やかになる。', { w: 2 }),
  br_deagle_m: B('w_deagle', MATCH, 'DE 6インチ 精密バレル', 'DE Match', 24000, 8, '精密加工の標準長バレル。集弾性が向上する。', { w: 2 }),
  br_deagle_s: B('w_deagle', SHORT, 'DE 4.5インチ ショートバレル', 'DE 4.5"', 10000, 0, '携行向けの短銃身。抜き撃ちが速いが、弾速は落ちる。', { w: 1 }),
  // .44 マグナムカービン (stock 16.5")
  br_44carb_s: B('w_44carb', SHORT, '猟犬 12.5インチ 短縮バレル', '猟犬 12.5"', 26000, 6, '切り詰めた短銃身。藪の中でも振り回しやすい。'),
  br_44carb_l: B('w_44carb', LONG, '猟犬 20インチ ロングバレル', '猟犬 20"', 38000, 12, '狩猟用のロングバレル。初速が上がりマグナム弾の伸びが増す。'),
  br_44carb_m: B('w_44carb', MATCH, '猟犬 16.5インチ 精密バレル', '猟犬 Match', 46000, 16, '施条を磨いた精密バレル。集弾性が向上する。'),
  // 雷帝 revolver (stock 6.5")
  br_raitei_s: B('w_raitei', SHORT, '雷帝 4インチ 短銃身', '雷帝 4"', 16000, 6, '短銃身。抜き撃ちが速く、取り回しが軽い。', { w: 1 }),
  br_raitei_l: B('w_raitei', LONG, '雷帝 8.4インチ ロングバレル', '雷帝 8.4"', 26000, 12, '長銃身。初速と射程が伸び、反動が穏やかになる。', { w: 2 }),
  br_raitei_m: B('w_raitei', MATCH, '雷帝 6.5インチ 精密バレル', '雷帝 Match', 34000, 16, '精密バレル。集弾性が向上する。', { w: 2 }),
  // T-5000 (stock 24")
  br_t5000_s: B('w_t5000', SHORT, 'T-5000 20インチ 短縮バレル', 'T-5000 20"', 24000, 4, '短縮バレル。取り回しが軽くなるが射程は落ちる。'),
  br_t5000_l: B('w_t5000', LONG, 'T-5000 27インチ ヘビーバレル', 'T-5000 27"', 38000, 10, '肉厚のヘビーバレル。超遠距離で弾道が落ちにくい。'),
  br_t5000_f: B('w_t5000', FLUTED, 'T-5000 24インチ フルート精密バレル', 'T-5000 Fluted', 46000, 14, '溝切りの精密バレル。軽量化と精度を両立する。'),
  // TRG-42 (stock 27")
  br_trg42_s: B('w_trg42', SHORT, 'TRG-42 24インチ 短縮バレル', 'TRG-42 24"', 40000, 8, '短縮バレル。取り回しが改善するが初速は落ちる。'),
  br_trg42_l: B('w_trg42', LONG, 'TRG-42 29インチ ヘビーバレル', 'TRG-42 29"', 62000, 16, '肉厚の長銃身。超遠距離でも威力が落ちにくい。'),
  br_trg42_f: B('w_trg42', FLUTED, 'TRG-42 27インチ フルート精密バレル', 'TRG-42 Fluted', 78000, 20, '溝切りの精密バレル。軽く、精度と安定性に優れる。'),
  // SSG 08「金鵄」 (stock 27")
  br_ssg08_s: B('w_ssg08', SHORT, 'SSG 08 24インチ 短縮バレル', 'SSG 08 24"', 78000, 18, '短縮バレル。取り回しが改善するが初速は落ちる。'),
  br_ssg08_l: B('w_ssg08', LONG, 'SSG 08 29インチ ヘビーバレル', 'SSG 08 29"', 112000, 24, '肉厚の長銃身。超遠距離でも威力が落ちにくい。'),
  br_ssg08_f: B('w_ssg08', FLUTED, 'SSG 08 27インチ フルート精密バレル', 'SSG 08 Fluted', 140000, 26, '溝切りの精密バレル。軽く、精度と安定性に優れる。'),
  // MRAD (stock 24")
  br_mrad_s: B('w_mrad', SHORT, 'MRAD 20インチ 短縮バレル', 'MRAD 20"', 90000, 22, '短縮バレル。取り回しを優先した構成。'),
  br_mrad_l: B('w_mrad', LONG, 'MRAD 26インチ ヘビーバレル', 'MRAD 26"', 130000, 26, '肉厚のヘビーバレル。.338の初速が伸び、超遠距離でも威力が衰えない。'),
  br_mrad_f: B('w_mrad', FLUTED, 'MRAD 24インチ フルート精密バレル', 'MRAD Fluted', 160000, 28, '溝切りの精密バレル。軽量化と精度を両立する。'),
  // 紅蜂 PDW-R (stock 5.5")
  br_kb_s: B('w_kb', SHORT, '紅蜂 4.5インチ 短縮バレル', '紅蜂 4.5"', 110000, 22, '短縮バレル。さらに速く構えられるが、射程は落ちる。', { w: 2 }),
  br_kb_l: B('w_kb', LONG, '紅蜂 8インチ 延長バレル', '紅蜂 8"', 150000, 26, '延長バレル。4.7mmの高初速がさらに伸びる。', { w: 2 }),

  // ---------------- 金 (伝説) の高級バレル: 性能が明確に上で、欠点は小さい ----------------
  br_kr556_g: B('w_kr556', FORGED, 'M4A1 14.5インチ 冷間鍛造バレル', 'M4A1 CHF', 56000, 20, '冷間鍛造で打ち出した高級バレル。初速・射程・集弾性・反動のすべてが標準を上回る。取り回しもほとんど落ちない。【高級品】'),
  br_mr762_g: B('w_mr762', CARBON, 'M110 20インチ カーボン巻きバレル', 'M110 Carbon', 78000, 22, '鋼管にカーボンを巻いた軽量長銃身。長い射程と反動制御を保ちながら、取り回しは軽い。【高級品】'),
  br_br762_g: B('w_br762', POLY, 'MK17 18インチ ポリゴナルバレル', 'MK17 Poly', 86000, 22, '多角形ライフリングで弾の密閉性を高めたバレル。初速と威力が伸び、集弾性も向上する。【高級品】'),
  br_lr84_g: B('w_lr84', CARBON, 'AWM 27インチ カーボンヘビーバレル', 'AWM Carbon', 120000, 24, 'カーボン巻きの超長距離バレル。ヘビーバレル並みの射程を、軽い取り回しで実現する。【高級品】'),
  br_hk416_g: B('w_hk416', FORGED, 'HK416 14.5インチ 冷間鍛造バレル', 'HK416 CHF', 90000, 24, '冷間鍛造の高級バレル。精度・初速・反動制御のすべてを底上げする。【高級品】'),
  br_m1a_g: B('w_m1a', CARBON, 'M1A 22インチ カーボン巻きバレル', 'M1A Carbon', 62000, 20, 'カーボン巻きの軽量バレル。射程と反動制御が伸び、軽快に振れる。【高級品】'),
  br_fal_g: B('w_fal', FORGED, 'FAL 21インチ 冷間鍛造バレル', 'FAL CHF', 70000, 20, '冷間鍛造の高級バレル。7.62mmの威力と集弾性を引き出す。【高級品】'),
  br_mk20_g: B('w_mk20', POLY, 'MK20 20インチ ポリゴナルバレル', 'MK20 Poly', 130000, 26, '多角形ライフリングの精密バレル。初速と威力、集弾性が高い水準で揃う。【高級品】'),
  br_mrad_g: B('w_mrad', CARBON, 'MRAD 26インチ カーボン長銃身', 'MRAD Carbon', 150000, 28, '.338用のカーボン巻き長銃身。超遠距離でも威力が衰えず、軽い。【高級品】'),
  br_trg42_g: B('w_trg42', POLY, 'TRG-42 27インチ ポリゴナルバレル', 'TRG-42 Poly', 110000, 24, '多角形ライフリングの精密バレル。初速と集弾性が向上する。【高級品】'),
  br_ssg08_g: B('w_ssg08', POLY, 'SSG 08 27インチ ポリゴナルバレル', 'SSG 08 Poly', 165000, 27, '多角形ライフリングの精密バレル。初速と集弾性が向上する。【高級品】'),
  br_t5000_g: B('w_t5000', FORGED, 'T-5000 24インチ 冷間鍛造バレル', 'T-5000 CHF', 64000, 20, '冷間鍛造の高級バレル。精度と初速が高いレベルで揃う。【高級品】'),
  br_hisame_g: B('w_hisame', CARBON, 'MK22 26インチ カーボン長銃身', 'MK22 Carbon', 140000, 26, '「氷雨」用のカーボン巻き長銃身。軽く、超遠距離でも威力が衰えない。【高級品】'),
  br_m7_g: B('w_m7', FORGED, 'M7 16インチ 冷間鍛造バレル', 'M7 CHF', 280000, 30, 'M7用の冷間鍛造バレル。6.8mm高圧弾の性能を引き出す。【高級品】'),
  br_mpx_g: B('w_mpx', FORGED, 'MPX 8インチ 冷間鍛造バレル', 'MPX CHF', 90000, 24, '冷間鍛造の高級バレル。9mmでも集弾性と射程が伸びる。【高級品】'),
  br_kb_g: B('w_kb', POLY, '紅蜂 5.5インチ ポリゴナルバレル', '紅蜂 Poly', 180000, 28, '多角形ライフリングのバレル。4.7mmの威力と集弾性が向上する。【高級品】'),

  // ---------------- 赤 (至宝) の究極バレル: 店売りなし、空中補給などの高難度入手 ----------------
  br_m7_x: B('w_m7', ULTRA, 'M7専用 超硬合金バレル「穿」', '穿', 3200000, 30, 'M7専用に削り出した超硬合金バレル。威力は2割、射程は7割伸び、同じレベルの防具なら撃ち抜くように貫く。反動も減り、短い銃身より速く振れる。【至宝】', { rarity: 'mythic' }),
  br_mrad_x: B('w_mrad', ULTRA, 'MRAD専用 一体削り出しバレル「遠雷」', '遠雷', 3000000, 30, 'MRAD専用の一体削り出しバレル。遠雷のように、聞こえたときには標的を撃ち抜いている。威力は2割、射程は7割伸び、同じレベルの防具にも深く通る。【至宝】', { rarity: 'mythic' }),
  br_mk20_x: B('w_mk20', ULTRA, 'MK20専用 超精密バレル「隼羽」', '隼羽', 2800000, 30, 'MK20専用の超精密バレル。威力は2割、射程は7割伸び、同じレベルの防具にも深く通る。反動が減り、構えも速くなる。【至宝】', { rarity: 'mythic' }),
};

/** Extra loot-table entries for the new barrels (items.js merges them: LOOT_TABLES[table].items.push). */
export const BARREL_LOOT = (() => {
  const out = { weaponbox: [], military: [], airdrop: [] };
  for (const [id, d] of Object.entries(BARREL_ITEMS)) {
    if (d.noTrade) { out.airdrop.push([id, 0.05]); continue; }              // 赤: airdrop only
    if (d.price >= 50000) out.military.push([id, d.price >= 120000 ? 0.04 : 0.07]);   // 金: military crates, rare
    else if (d.price < 30000) out.weaponbox.push([id, 0.25]);                       // cheap short / long barrels
    else out.military.push([id, 0.12]);
  }
  return out;
})();
