// ============================================================
// GREYZONE — weapon-specific barrels (mod slot 'barrel'). Merged into ITEMS by items.js.
// No barrel mod = the weapon's stock barrel (stock stats from weapon-stats.js).
// Fields: only (weapon ids), dmgMul, rangeMul (falloff start), velMul (muzzle velocity → flatter
// trajectory), ergo (操作速度), recoil (コントロール), stability (安定性 points), spread.
// model: barrel_short | barrel_long | barrel_match (3D meshes: weapons.js mountModMeshes, optional).
// Must not import items.js (circular).
// ============================================================

// archetypes
const SHORT = { dmgMul: 0.93, rangeMul: 0.75, velMul: 0.9, ergo: 8, recoil: 1.05, stability: -4, model: 'barrel_short', w: 2, h: 1, color: '#34373b' };
const LONG = { dmgMul: 1.06, rangeMul: 1.3, velMul: 1.08, ergo: -9, recoil: 0.92, stability: 4, model: 'barrel_long', w: 3, h: 1, color: '#2c2f32' };
const MATCH = { dmgMul: 1.03, rangeMul: 1.15, velMul: 1.05, spread: 0.85, ergo: -3, model: 'barrel_match', w: 3, h: 1, color: '#3b3a33' };
const FLUTED = { dmgMul: 1.0, rangeMul: 1.06, velMul: 1.02, spread: 0.94, ergo: 4, stability: 5, model: 'barrel_match', w: 3, h: 1, color: '#3d3c35' };

const B = (wid, kind, name, short, price, minLv, desc, extra = {}) => ({ name, short, type: 'mod', slot: 'barrel', only: [wid], keepSize: true, ...kind, price, ...(minLv ? { minLv } : {}), desc, ...extra });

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
};
