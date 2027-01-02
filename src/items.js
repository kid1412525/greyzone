// ============================================================
// GREYZONE item database
// type: weapon | ammo | armor | helmet | backpack | med | loot | cash
// w,h = grid size (cells). price = base trader value (credits ₵).
// ============================================================

import { GUN_DMG } from './hp-scale.js';
import { BARREL_ITEMS, BARREL_LOOT } from './barrels.js';
import { MASTER_LIVE } from './master-flag.js';
import { MASTER_PARTS } from './master-parts.js';
import { ATTACH_EXTRA, ATTACH_LOOT, applyAttachTweaks } from './attach-extra.js';   // foregrips / suppressor variants / thin-rim optics   // weapon-specific barrels (mod slot 'barrel')

import { applyRealAttachments } from './real-attachments.js';   // real product names, magnification, capacity, suppressor size

export const CALIBERS = { '9x19': '9x19mm', '5.56': '5.56x45mm', '7.62': '7.62x51mm', '6.8': '6.8x51mm', '12g': '12ゲージ', '11m': '.44マグナム', '8.4': '.338ラプア', '4.7': '4.7x30mm PDW' };

export const ITEMS = {
  // ---------------- weapons ----------------
  w_px9: {
    name: 'M17 自動拳銃', short: 'M17', type: 'weapon', slot: 'secondary', cls: 'pistol', w: 2, h: 1, price: 14000,
    caliber: '9x19', mag: 15, rpm: 420, modes: ['semi'], recoil: 0.9, spread: 0.010, adsZoom: 1.25, ergo: 90, model: 'pistol',
    color: '#3a3d42', desc: '米軍制式の9mmストライカー式拳銃。信頼性が高く、副武装スロットに装備できる。',
  },
  w_vk5: {
    name: 'MP5 短機関銃', short: 'MP5', type: 'weapon', slot: 'primary', cls: 'smg', w: 3, h: 2, price: 32000,
    caliber: '9x19', mag: 30, rpm: 860, modes: ['auto', 'semi'], recoil: 0.75, spread: 0.012, adsZoom: 1.35, ergo: 80, model: 'smg',
    color: '#2f3136', desc: 'ローラー遅延式の定番9mm短機関銃。反動が穏やかで扱いやすく、近距離で強力。',
  },
  w_kr556: {
    name: 'M4A1 カービン', short: 'M4A1', type: 'weapon', slot: 'primary', cls: 'rifle', w: 4, h: 2, price: 58000,
    caliber: '5.56', mag: 30, rpm: 720, modes: ['auto', 'semi'], recoil: 1.15, spread: 0.007, adsZoom: 1.6, ergo: 60, model: 'rifle',
    color: '#4a4436', desc: '5.56mmの米軍制式カービン。拡張性が高く、あらゆる距離に対応する。',
  },
  w_s12: {
    name: 'M870 ポンプ散弾銃', short: 'M870', type: 'weapon', slot: 'primary', cls: 'shotgun', w: 4, h: 1, price: 21000,
    caliber: '12g', mag: 6, rpm: 70, modes: ['pump'], recoil: 2.4, spread: 0.012, adsZoom: 1.25, ergo: 55, model: 'shotgun',
    color: '#4b3a2a', desc: '6発装填の定番ポンプアクション散弾銃。至近距離で一撃必殺。',
  },
  w_mr762: {
    name: 'M110 マークスマンライフル', short: 'M110', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 68000,
    caliber: '7.62', mag: 10, rpm: 300, modes: ['semi'], recoil: 2.0, spread: 0.003, adsZoom: 1.6, ergo: 40, model: 'dmr', optic: 'md_4x',
    color: '#3c4236', desc: '7.62x51mmの米軍制式セミオート狙撃銃。スコープを載せると真価を発揮する。',
  },

  // optional weapon fields: sound (gunshot voice), reloadTime (s), noMods (slots that take no attachment),
  // cycle (s of bolt/pump action after each shot), magFed (shotgun with a box magazine), casing:false (no ejected brass)
  w_rv11: {
    name: 'M29 マグナムリボルバー', short: 'M29', type: 'weapon', slot: 'secondary', cls: 'pistol', w: 2, h: 1, price: 38000,
    caliber: '11m', mag: 6, rpm: 170, modes: ['semi'], recoil: 2.5, spread: 0.006, adsZoom: 1.3, ergo: 70, model: 'revolver',
    reloadTime: 3.1, noMods: ['mag', 'stock'], sound: 'magnum', casing: false,
    color: '#4a4c50', desc: '.44マグナムを撃つ6連発の大口径リボルバー。発射は遅いが一発が重く、副武装スロットに装備できる。',
  },
  w_rx9: {
    name: 'マイクロUZI', short: 'Micro UZI', type: 'weapon', slot: 'primary', cls: 'smg', w: 2, h: 2, price: 36000,
    caliber: '9x19', mag: 25, rpm: 1150, modes: ['auto', 'semi'], recoil: 0.85, spread: 0.016, adsZoom: 1.3, ergo: 95, model: 'pdw',
    reloadTime: 2.0, sound: 'pdw',
    color: '#33363a', desc: '超高レートの小型9mmマシンピストル。取り回しは抜群だが弾をすぐに撃ち尽くす。',
  },
  w_br762: {
    glb: 'battle_mk17',    // weapon-models.js variant (MK17 look on the battle kind)
    name: 'MK17 バトルライフル', short: 'MK17', type: 'weapon', slot: 'primary', cls: 'rifle', w: 5, h: 2, price: 96000,
    caliber: '7.62', mag: 20, rpm: 600, modes: ['semi', 'auto'], recoil: 1.95, spread: 0.006, adsZoom: 1.6, ergo: 42, model: 'battle',
    reloadTime: 3.0, sound: 'battle',
    color: '#45493a', desc: '7.62x51mmのフルオート対応バトルライフル。威力は高いが反動も激しい。',
  },
  w_m7: {
    glb: 'battle_m7',      // weapon-models.js variant (M7 look on the battle kind)
    name: 'M7 次世代分隊ライフル', short: 'M7', type: 'weapon', slot: 'primary', cls: 'rifle', w: 5, h: 2, price: 1800000, rarity: 'legendary', minLv: 30,
    caliber: '6.8', mag: 25, rpm: 760, modes: ['auto', 'semi'], recoil: 1.25, spread: 0.0035, adsZoom: 1.7, ergo: 62, model: 'battle',
    reloadTime: 2.6, sound: 'battle',
    color: '#5a5240', desc: '米陸軍の次世代分隊ライフル。6.8x51mmの高圧弾を高レートで撃ち出す。威力・貫通力・精度は最高水準で、反動も7.62mmのバトルライフルよりずっと小さい。【至宝】',
  },
  w_lr84: {
    name: 'AWM ボルトアクション狙撃銃', short: 'AWM', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 118000,
    caliber: '8.4', mag: 5, rpm: 50, modes: ['bolt'], cycle: 1.15, recoil: 3.2, spread: 0.0015, adsZoom: 1.6, ergo: 32, model: 'sniper', optic: 'md_6x',
    reloadTime: 3.4, sound: 'sniper',
    color: '#3a3f34', desc: '.338ラプアマグナムを使うボルトアクション狙撃銃。一射ごとにボルト操作が必要だが、一撃の威力は絶大。',
  },
  w_lm556: {
    name: 'M249 軽機関銃', short: 'M249', type: 'weapon', slot: 'primary', cls: 'rifle', w: 5, h: 2, price: 118000,
    caliber: '5.56', mag: 100, rpm: 700, modes: ['auto'], recoil: 1.3, spread: 0.010, adsZoom: 1.45, ergo: 20, model: 'lmg',
    reloadTime: 6.2, noMods: ['mag'], sound: 'lmg',
    color: '#3e4238', desc: '100連ボックスマガジンの5.56mm分隊支援火器。制圧力は圧倒的だが重く、構えもリロードも遅い。',
  },
  w_sa12: {
    name: 'サイガ12 セミオート散弾銃', short: 'Saiga-12', type: 'weapon', slot: 'primary', cls: 'shotgun', w: 4, h: 2, price: 54000,
    caliber: '12g', mag: 8, rpm: 260, modes: ['semi'], magFed: true, recoil: 2.1, spread: 0.014, adsZoom: 1.3, ergo: 50, model: 'autoshot',
    reloadTime: 3.0, noMods: ['mag'], sound: 'autoshot',
    color: '#2f3134', desc: '箱型マガジン式の半自動散弾銃。ポンプ操作なしで連射でき、リロードも速い。',
  },
  // ---- caliber × rarity roster (一般〜伝説 per caliber; 6.8x51 excluded). glb = tools/blender/guns.py variant on the base `model` kind
  // 9x19
  w_g17: {
    glb: 'pistol_g17', retired: true, name: 'G17 自動拳銃', short: 'G17', type: 'weapon', slot: 'secondary', cls: 'pistol', w: 2, h: 1, price: 7500, rarity: 'common',
    caliber: '9x19', mag: 17, rpm: 400, modes: ['semi'], recoil: 0.95, spread: 0.012, adsZoom: 1.25, ergo: 88, model: 'pistol',
    color: '#26282b', desc: '世界中に出回る樹脂フレームの9mm拳銃。安価で装弾数17発、癖がなく扱いやすい。',
  },
  w_vector: {
    glb: 'smg_vector', name: 'Vector 短機関銃', short: 'Vector', type: 'weapon', slot: 'primary', cls: 'smg', w: 3, h: 2, price: 98000, rarity: 'epic', minLv: 12,
    caliber: '9x19', mag: 33, rpm: 1100, modes: ['auto', 'semi'], recoil: 0.55, spread: 0.010, adsZoom: 1.4, ergo: 84, model: 'smg',
    reloadTime: 2.3, sound: 'pdw',
    color: '#2a2c30', desc: '反動を下方へ逃がす独特の機構を持つ9mm短機関銃。超高レートなのに銃口がほとんど跳ねない。',
  },
  w_mpx: {
    glb: 'smg_mpx', name: 'MPX 短機関銃「黒鷺」', short: '黒鷺', type: 'weapon', slot: 'primary', cls: 'smg', w: 3, h: 2, price: 620000, rarity: 'legendary', minLv: 26,
    caliber: '9x19', mag: 35, rpm: 1060, modes: ['auto', 'semi'], recoil: 0.5, spread: 0.008, adsZoom: 1.45, ergo: 94, model: 'smg',
    reloadTime: 2.0,
    color: '#4a4232', desc: 'ガスピストン式の最上級9mm短機関銃を特注仕上げした一挺。反動・精度・取り回しのどれも短機関銃で最高クラス。【伝説】',
  },
  // 5.56
  w_mini14: {
    glb: 'rifle_mini14', retired: true, name: 'Mini-14 ランチライフル', short: 'Mini-14', type: 'weapon', slot: 'primary', cls: 'rifle', w: 4, h: 2, price: 9500, rarity: 'common',
    caliber: '5.56', mag: 20, rpm: 380, modes: ['semi'], recoil: 1.1, spread: 0.009, adsZoom: 1.5, ergo: 66, model: 'rifle',
    reloadTime: 2.6,
    color: '#6b4a2e', desc: '木製ストックの民間向けセミオート5.56mmライフル。連射はできないが安くて素直。',
  },
  w_g36c: {
    glb: 'rifle_g36c', name: 'G36C カービン', short: 'G36C', type: 'weapon', slot: 'primary', cls: 'rifle', w: 4, h: 2, price: 26000, rarity: 'uncommon',
    caliber: '5.56', mag: 30, rpm: 750, modes: ['auto', 'semi'], recoil: 1.2, spread: 0.009, adsZoom: 1.5, ergo: 68, model: 'rifle',
    reloadTime: 2.5,
    color: '#2c2e30', desc: '樹脂製の短いカービン。軽くて取り回しがよいが、精度はM4に一歩譲る。',
  },
  w_hk416: {
    glb: 'rifle_hk416', name: 'HK416A5「白鷹」', short: '白鷹', type: 'weapon', slot: 'primary', cls: 'rifle', w: 4, h: 2, price: 880000, rarity: 'legendary', minLv: 28,
    caliber: '5.56', mag: 30, rpm: 820, modes: ['auto', 'semi'], recoil: 0.85, spread: 0.0045, adsZoom: 1.7, ergo: 70, model: 'rifle',
    reloadTime: 2.2,
    color: '#8a7a5a', desc: 'ガスピストン式の最上級5.56mmライフル。高レートでも反動が素直で、遠距離まで弾がまとまる。【伝説】',
  },
  // 12g
  w_dbl: {
    glb: 'shotgun_db', retired: true, name: '水平二連散弾銃', short: '二連', type: 'weapon', slot: 'primary', cls: 'shotgun', w: 4, h: 1, price: 6000, rarity: 'common',
    caliber: '12g', mag: 2, rpm: 300, modes: ['semi'], recoil: 2.6, spread: 0.013, adsZoom: 1.2, ergo: 62, model: 'shotgun',
    reloadTime: 2.2, noMods: ['mag'], casing: false,
    color: '#5a3e26', desc: '2発だけの中折れ式散弾銃。素早く2連射できるが、撃ち切ると無防備になる。',
  },
  w_m1014: {
    glb: 'shotgun_m1014', name: 'M1014 セミオート散弾銃', short: 'M1014', type: 'weapon', slot: 'primary', cls: 'shotgun', w: 4, h: 2, price: 92000, rarity: 'epic', minLv: 12,
    caliber: '12g', mag: 7, rpm: 300, modes: ['semi'], recoil: 1.9, spread: 0.011, adsZoom: 1.3, ergo: 58, model: 'shotgun',
    color: '#2d2f31', desc: 'ガス圧作動の軍用セミオート散弾銃。ポンプ操作なしで素早く撃て、反動も抑えられている。',
  },
  w_usas: {
    glb: 'autoshot_usas', name: 'USAS-12「轟」', short: '轟', type: 'weapon', slot: 'primary', cls: 'shotgun', w: 4, h: 2, price: 540000, rarity: 'legendary', minLv: 24,
    caliber: '12g', mag: 12, rpm: 360, modes: ['auto', 'semi'], magFed: true, recoil: 1.6, spread: 0.0095, adsZoom: 1.3, ergo: 56, model: 'autoshot',
    reloadTime: 2.6, noMods: ['mag'], sound: 'autoshot',
    color: '#34362f', desc: '箱型マガジンのフルオート散弾銃。12発の散弾を一気に叩き込む近距離最強クラス。【伝説】',
  },
  // 7.62x51
  w_r700: {
    glb: 'sniper_r700', retired: true, name: 'R700 ボルト狩猟銃', short: 'R700', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 9000, rarity: 'common',
    caliber: '7.62', mag: 4, rpm: 50, modes: ['bolt'], cycle: 1.2, recoil: 2.2, spread: 0.0025, adsZoom: 1.5, ergo: 44, model: 'sniper',
    reloadTime: 3.2, sound: 'sniper', noMods: ['mag'],
    color: '#6a4a2c', desc: '木製ストックの.308ボルトアクション狩猟銃。照準器は付いていないので、スコープを載せると化ける。',
  },
  w_m1a: {
    glb: 'dmr_m1a', name: 'M1A セミオートライフル', short: 'M1A', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 27000, rarity: 'uncommon',
    caliber: '7.62', mag: 10, rpm: 320, modes: ['semi'], recoil: 2.1, spread: 0.0035, adsZoom: 1.6, ergo: 42, model: 'dmr',
    reloadTime: 3.0,
    color: '#5e3f24', desc: 'M14の民間版。7.62mmを10発セミオートで撃てる。照準器は付いていない。',
  },
  w_fal: {
    glb: 'battle_fal', name: 'FAL バトルライフル', short: 'FAL', type: 'weapon', slot: 'primary', cls: 'rifle', w: 5, h: 2, price: 62000, rarity: 'rare',
    caliber: '7.62', mag: 20, rpm: 650, modes: ['semi', 'auto'], recoil: 2.1, spread: 0.007, adsZoom: 1.55, ergo: 44, model: 'battle',
    reloadTime: 3.0, sound: 'battle',
    color: '#3a3833', desc: '「自由世界の右腕」と呼ばれた傑作バトルライフル。重い7.62mmをフルオートで撃てるが暴れやすい。',
  },
  w_mk20: {
    glb: 'dmr_mk20', name: 'MK20 SSR「隼」', short: '隼', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 960000, rarity: 'legendary', minLv: 28,
    caliber: '7.62', mag: 20, rpm: 360, modes: ['semi'], recoil: 1.55, spread: 0.0018, adsZoom: 1.6, ergo: 46, model: 'dmr', optic: 'md_6x',
    reloadTime: 2.8,
    color: '#8c7a58', desc: '特殊部隊向けの精密セミオート狙撃銃。20発の7.62mmを素早く正確に送り込む。【伝説】',
  },
  // .44 Magnum
  w_bhawk: {
    glb: 'revolver_bhawk', retired: true, name: 'ブラックホーク リボルバー', short: 'Blackhawk', type: 'weapon', slot: 'secondary', cls: 'pistol', w: 2, h: 1, price: 9800, rarity: 'common',
    caliber: '11m', mag: 6, rpm: 110, modes: ['semi'], recoil: 2.7, spread: 0.008, adsZoom: 1.3, ergo: 64, model: 'revolver',
    reloadTime: 4.0, noMods: ['mag', 'stock'], sound: 'magnum', casing: false,
    color: '#3f4246', desc: '西部劇さながらのシングルアクション・リボルバー。撃つたびに撃鉄を起こすので遅いが、.44の一撃は重い。',
  },
  w_deagle: {
    glb: 'pistol_deagle', name: 'デザートイーグル .44', short: 'DE .44', type: 'weapon', slot: 'secondary', cls: 'pistol', w: 2, h: 1, price: 26000, rarity: 'uncommon',
    caliber: '11m', mag: 8, rpm: 200, modes: ['semi'], recoil: 2.8, spread: 0.009, adsZoom: 1.3, ergo: 60, model: 'pistol',
    reloadTime: 2.4, sound: 'magnum',
    color: '#8d8f92', desc: '.44マグナムを8発撃てる大型自動拳銃。反動は凄まじいがリロードはリボルバーより速い。',
  },
  w_44carb: {
    glb: 'rifle_44carb', name: '.44 マグナムカービン「猟犬」', short: '猟犬', type: 'weapon', slot: 'primary', cls: 'rifle', w: 4, h: 2, price: 88000, rarity: 'epic', minLv: 12,
    caliber: '11m', mag: 10, rpm: 360, modes: ['semi'], recoil: 1.5, spread: 0.006, adsZoom: 1.5, ergo: 74, model: 'rifle',
    reloadTime: 2.4, sound: 'magnum',
    color: '#5b3d26', desc: '.44マグナムを銃身の長さで加速するセミオート騎兵銃。拳銃弾とは思えない威力が中距離まで届く。',
  },
  w_raitei: {
    glb: 'revolver_raitei', name: '.44 カスタムリボルバー「雷帝」', short: '雷帝', type: 'weapon', slot: 'secondary', cls: 'pistol', w: 2, h: 1, price: 420000, rarity: 'legendary', minLv: 24,
    caliber: '11m', mag: 6, rpm: 220, modes: ['semi'], recoil: 1.7, spread: 0.004, adsZoom: 1.35, ergo: 78, model: 'revolver',
    reloadTime: 2.6, noMods: ['mag', 'stock'], sound: 'magnum', casing: false,
    color: '#1e1f22', desc: '銃身にポートを刻み、黄金の装飾を施した特注リボルバー。マグナムとは思えないほど反動が小さく、正確。【伝説】',
  },
  // .338 Lapua
  w_sav110: {
    glb: 'sniper_sav110', retired: true, name: '110 ハンター .338', short: '110', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 9000, rarity: 'common',
    caliber: '8.4', mag: 3, rpm: 40, modes: ['bolt'], cycle: 1.5, recoil: 3.5, spread: 0.0028, adsZoom: 1.6, ergo: 28, model: 'sniper', optic: 'md_4x',
    reloadTime: 4.0, sound: 'sniper', noMods: ['mag'],
    color: '#3b3d36', desc: '安物の樹脂ストックに.338を詰め込んだ狩猟銃。3発しか入らず反動も強烈だが、当たれば一撃。',
  },
  w_t5000: {
    glb: 'sniper_t5000', name: 'T-5000 狙撃銃', short: 'T-5000', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 23000, rarity: 'uncommon',
    caliber: '8.4', mag: 5, rpm: 45, modes: ['bolt'], cycle: 1.3, recoil: 3.3, spread: 0.0022, adsZoom: 1.6, ergo: 30, model: 'sniper', optic: 'md_6x',
    reloadTime: 3.6, sound: 'sniper',
    color: '#2e302c', desc: 'スケルトンストックの精密ボルトアクション。AWMより粗いが十分に実用的。',
  },
  w_trg42: {
    glb: 'sniper_trg42', name: 'TRG-42 狙撃銃', short: 'TRG-42', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 54000, rarity: 'rare',
    caliber: '8.4', mag: 5, rpm: 50, modes: ['bolt'], cycle: 1.15, recoil: 3.1, spread: 0.0017, adsZoom: 1.6, ergo: 34, model: 'sniper', optic: 'md_6x',
    reloadTime: 3.3, sound: 'sniper',
    color: '#3c4a33', desc: '緑のストックが目印の北欧製狙撃銃。ボルト操作が滑らかで、AWMに迫る精度を持つ。',
  },
  w_ssg08: {
    glb: 'sniper_ssg08', name: 'SSG 08 狙撃銃「金鵄」', short: '金鵄', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 880000, rarity: 'legendary', minLv: 26,
    caliber: '8.4', mag: 7, rpm: 68, modes: ['bolt'], cycle: 0.88, recoil: 2.8, spread: 0.00125, adsZoom: 1.6, ergo: 38, model: 'sniper', optic: 'md_6x',
    reloadTime: 3.1, sound: 'sniper',
    color: '#b8892e', desc: '梨地の金で仕上げた折り畳み銃床のボルトアクション狙撃銃。側面に翼を広げた鵄を彫る。連射は「天穹」や「氷雨」に譲るが、.338を遠くまで正確に届ける。【伝説】',
  },
  w_mrad: {
    glb: 'sniper_mrad', name: 'MRAD 狙撃銃「天穹」', short: '天穹', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 1250000, rarity: 'legendary', minLv: 30,
    caliber: '8.4', mag: 10, rpm: 85, modes: ['bolt'], cycle: 0.7, recoil: 2.6, spread: 0.0011, adsZoom: 1.6, ergo: 40, model: 'sniper', optic: 'md_8x',
    reloadTime: 3.0, sound: 'sniper',
    color: '#4a4436', desc: 'モジュラー式シャーシの最高級ボルトアクション狙撃銃。10発マガジンと高速ボルトで、.338を立て続けに撃ち込める。【至宝】',
  },
  w_kb: {
    glb: 'smg_kb', name: 'PDW-R 個人防衛火器「紅蜂」', short: '紅蜂', type: 'weapon', slot: 'primary', cls: 'smg', w: 3, h: 2, price: 1500000, rarity: 'legendary', minLv: 30,
    caliber: '4.7', mag: 50, rpm: 900, modes: ['auto', 'semi'], recoil: 0.45, spread: 0.008, adsZoom: 1.45, ergo: 92, model: 'smg',
    reloadTime: 2.4, sound: 'pdw', noMods: ['pgrip'], ownMods: ['mag', 'stock'], ejectDown: true,   // ownMods: mods.js modFits — those slots take only its 紅蜂専用 parts; ejectDown: player.js casings fall from the bottom port
    color: '#3a2226', desc: '機関部を後方に収めた次世代ブルパップPDW。上部に載る半透明の50連マガジンと専用の4.7x30mm高速弾で、毎分900発の連射を最小限の反動で撃ち続けられる。標準弾でも貫通力は5.56mm徹甲弾に迫る。【至宝】',
  },

  // ---- 討伐工房 (src/boss-forge.js): made from what the bosses of a boss raid leave behind, never found, never sold. Same guns as their bosses' (glb), one step above them.
  w_rasetsu: {
    glb: 'autoshot_aa12', name: 'AA-12改「羅刹」フルオート散弾銃', short: '羅刹', type: 'weapon', slot: 'primary', cls: 'shotgun', w: 4, h: 2, price: 900000, rarity: 'mythic',
    caliber: '12g', mag: 20, rpm: 400, modes: ['auto', 'semi'], magFed: true, recoil: 1.25, spread: 0.0082, adsZoom: 1.3, ergo: 60, model: 'autoshot',
    reloadTime: 3.0, noMods: ['mag'], sound: 'autoshot', noTrade: true, bossOnly: true, skin: 'r_rasetsu',
    color: '#5a1f1c', desc: '「金剛」の散弾銃を討伐工房で組み直した一丁。機関部を磨き直して連射が上がり、反動は素直になった。毎分400発の散弾が正面を塗り潰す。【至宝 — 討伐工房】',
  },
  w_hakko: {
    glb: 'sniper_mk22', name: 'MK22改「白虹」狙撃銃', short: '白虹', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 1100000, rarity: 'mythic',
    caliber: '8.4', mag: 10, rpm: 125, modes: ['semi'], recoil: 2.05, spread: 0.00105, adsZoom: 1.6, ergo: 47, model: 'sniper', optic: 'md_8x',
    reloadTime: 2.8, sound: 'sniper', noTrade: true, bossOnly: true, skin: 'r_hakko',
    color: '#d8dfe6', desc: '「氷雨」の狙撃銃に試作の照準コアを組み込んだ一丁。.338を半自動で撃ちながら、二発目の狙いがほとんど逃げない。【至宝 — 討伐工房】',
  },
  w_yoiyami: {
    glb: 'smg_sd', name: 'MP5SD改「宵闇」消音短機関銃', short: '宵闇', type: 'weapon', slot: 'primary', cls: 'smg', w: 3, h: 2, price: 850000, rarity: 'mythic',
    caliber: '9x19', mag: 40, rpm: 1120, modes: ['auto', 'semi'], recoil: 0.38, spread: 0.0070, adsZoom: 1.4, ergo: 97, model: 'smg',
    reloadTime: 1.8, sound: 'pdw', noTrade: true, bossOnly: true, skin: 'r_yoiyami',
    color: '#1d1a26', desc: '「朧」の消音短機関銃を討伐工房で詰め直した一丁。毎分1120発でも銃口が跳ねず、音は布を裂く程度。【至宝 — 討伐工房】',
  },

  // ---- repair kits (src/repair.js kitRepair): drag onto armor / helmet, or right-click the armor → 修理キットで修理. it.uses = points left
  rk_armor: { name: 'アーマー修理キット', short: '修理A', type: 'repairkit', kit: 'armor', uses: 150, w: 2, h: 1, price: 52000, color: '#4a4a3a', desc: 'ボディアーマーと装甲リグ用の修理キット。合計150ポイント分の耐久を直せる。マッチ中専用（拠点での修理は修理台で行う）。修理台より最大耐久が多く減る。' },
  rk_helmet: { name: 'ヘルメット修理キット', short: '修理H', type: 'repairkit', kit: 'helmet', uses: 80, w: 1, h: 1, price: 28000, color: '#3d4a5a', desc: 'ヘルメット用の修理キット。合計80ポイント分の耐久を直せる。マッチ中専用（拠点での修理は修理台で行う）。修理台より最大耐久が多く減る。' },

  // boss signature weapons (src/boss-roster.js): only carried by their boss, never sold by traders
  w_kongo: {
    glb: 'autoshot_aa12',   // weapon-models.js variant (AA-12 look on the autoshot kind)
    name: 'AA-12「金剛」フルオート散弾銃', short: '金剛', type: 'weapon', slot: 'primary', cls: 'shotgun', w: 4, h: 2, price: 265000,
    caliber: '12g', mag: 20, rpm: 320, modes: ['auto', 'semi'], magFed: true, recoil: 1.8, spread: 0.0115, adsZoom: 1.3, ergo: 40, model: 'autoshot',
    reloadTime: 3.7, noMods: ['mag'], sound: 'autoshot', noTrade: true, bossOnly: true,
    color: '#3a3d33', desc: '重装兵「金剛」が抱えていた20連ドラム給弾のフルオート散弾銃。重く扱いにくいが、近距離の制圧力は比類がない。【ボス限定】',
  },
  w_hisame: {
    glb: 'sniper_mk22',     // weapon-models.js variant (MK22 chassis on the sniper kind)
    name: 'MK22「氷雨」狙撃銃', short: '氷雨', type: 'weapon', slot: 'primary', cls: 'dmr', w: 5, h: 1, price: 310000,
    caliber: '8.4', mag: 8, rpm: 110, modes: ['semi'], recoil: 2.6, spread: 0.0013, adsZoom: 1.6, ergo: 38, model: 'sniper', optic: 'md_8x',
    reloadTime: 3.1, sound: 'sniper', noTrade: true, bossOnly: true,
    color: '#c8ccd0', desc: '狙撃手「氷雨」の白い半自動狙撃銃。改造により.338ラプアマグナムをボルト操作なしで連射できる。【ボス限定】',
  },
  w_oboro: {
    glb: 'smg_sd',          // weapon-models.js variant (integral suppressor)
    name: 'MP5SD「朧」消音短機関銃', short: '朧', type: 'weapon', slot: 'primary', cls: 'smg', w: 3, h: 2, price: 168000,
    caliber: '9x19', mag: 32, rpm: 1020, modes: ['auto', 'semi'], recoil: 0.48, spread: 0.0085, adsZoom: 1.4, ergo: 92, model: 'smg',
    reloadTime: 2.0, sound: 'pdw', noTrade: true, bossOnly: true,
    color: '#24262b', desc: '狩人「朧」が使っていた消音器付きの短機関銃。反動が極めて小さい。【ボス限定 — 9mmサプレッサー装着済】',
  },

  // ---------------- melee ----------------
  // melee weapons are unlocks (bought once, chosen in the loadout), never grid items; the default knife is always owned.
  // 値段は×20（2026-12 調整）。通常のナイフは price0 = 旧価格で色と商人の信頼度ロックを据え置き、ボス限定は ₵1M 超で赤（至宝）。
  // slash/stab = [damage, penetration]; spd = swing speed; reach = extra metres; stam = stamina cost; sneak = unaware-target multiplier
  w_knife: {
    name: '戦闘ナイフ', short: 'ナイフ', type: 'melee', slot: 'melee', cls: 'melee', w: 2, h: 1, price: 0, modes: [], mag: 0, adsZoom: 1, model: 'knife',
    slash: [38, 10], stab: [70, 16], spd: 1, reach: 0, stam: 1, sneak: 2.6, noTrade: true,
    color: '#3a3a3a', desc: '標準支給の近接武器。近接スロットが空のときは常にこれを使う。左クリックで斬撃、右クリックで刺突。',
  },
  w_karambit: {
    name: 'カランビット「鴉爪」', short: '鴉爪', type: 'melee', slot: 'melee', cls: 'melee', w: 2, h: 1, price: 1600000, price0: 80000, modes: [], mag: 0, adsZoom: 1, model: 'karambit',
    slash: [32, 9], stab: [56, 14], spd: 1.4, reach: -0.15, stam: 0.8, sneak: 3.2,
    color: '#2a2c30', desc: '鉤爪のように湾曲した刃とフィンガーリングを持つ。振りが非常に速く、気付かれていない敵への一撃が特に重い。',
  },
  w_balisong: {
    name: 'バタフライナイフ「揚羽」', short: '揚羽', type: 'melee', slot: 'melee', cls: 'melee', w: 1, h: 1, price: 1200000, price0: 60000, modes: [], mag: 0, adsZoom: 1, model: 'balisong',
    slash: [28, 8], stab: [47, 14], spd: 1.55, reach: -0.2, stam: 0.7, sneak: 3.0,
    color: '#3f4468', desc: '2本の柄に刃をしまう折りたたみナイフ。熱で染めた青紫の柄が、開くたびに蝶の羽のように返る。間合いは最も短く一撃は軽いが、手数では他のどの刃にも負けない。たたむと1マスに収まる。',
  },
  w_tanto: {
    name: 'タントー「黒鉄」', short: '黒鉄', type: 'melee', slot: 'melee', cls: 'melee', w: 2, h: 1, price: 2000000, price0: 100000, modes: [], mag: 0, adsZoom: 1, model: 'tanto',
    slash: [36, 16], stab: [84, 32], spd: 1.05, reach: 0, stam: 1, sneak: 2.6,
    color: '#1e2024', desc: '黒染めの直刃タントー。鋭角な切っ先で刺突の貫通力が高く、軽装甲なら抜ける。',
  },
  w_bowie: {
    name: 'ボウイナイフ「荒鷲」', short: '荒鷲', type: 'melee', slot: 'melee', cls: 'melee', w: 2, h: 1, price: 1800000, price0: 90000, modes: [], mag: 0, adsZoom: 1, model: 'bowie',
    slash: [48, 12], stab: [78, 18], spd: 0.95, reach: 0.15, stam: 1.1, sneak: 2.6,
    color: '#6b4428', desc: 'クリップポイントの大型ボウイ。真鍮ガードと木製ハンドル。斬撃が重く、リーチもやや長い。',
  },
  w_machete: {
    name: 'マチェテ「野分」', short: '野分', type: 'melee', slot: 'melee', cls: 'melee', w: 3, h: 1, price: 2400000, price0: 120000, modes: [], mag: 0, adsZoom: 1, model: 'machete',
    slash: [62, 11], stab: [74, 13], spd: 0.78, reach: 0.55, stam: 1.4, sneak: 2.4,
    color: '#4a4f3a', desc: '長い刃の山刀。振りは遅いがリーチが長く、斬撃は一撃で手足を奪う。',
  },
  w_tomahawk: {
    name: 'トマホーク「戦斧」', short: '戦斧', type: 'melee', slot: 'melee', cls: 'melee', w: 2, h: 1, price: 3400000, price0: 170000, modes: [], mag: 0, adsZoom: 1, model: 'tomahawk', chop: true,
    slash: [64, 24], stab: [108, 34], spd: 0.72, reach: 0.3, stam: 1.5, sneak: 2.4,
    color: '#3a2e26', desc: 'タクティカル・トマホーク。右クリックは振りかぶっての叩き割り。遅いが装甲ごと叩き切る。',
  },
  w_hotblade: {
    name: '赫灼刃 HX-9', short: 'HX-9', type: 'melee', slot: 'melee', cls: 'melee', w: 2, h: 1, price: 8000000, price0: 400000, modes: [], mag: 0, adsZoom: 1, model: 'hotblade',
    slash: [56, 26], stab: [96, 38], spd: 1.15, reach: 0.1, stam: 1, sneak: 2.8, bleed: 0.75, glow: '#ff6a1a',
    color: '#4a2416', desc: '刃縁を高温に保つ試作ブレード。赤熱した刃が装甲を焼き切り、高確率で出血させる。',
  },
  // boss trophy (src/bosses.js): only dropped by 処刑人「鬼熊」; extract with it to unlock. Never sold by traders.
  w_onikudaki: {
    name: '破城槌「鬼砕き」', short: '鬼砕き', type: 'melee', slot: 'melee', cls: 'melee', w: 3, h: 1, price: 11000000, modes: [], mag: 0, adsZoom: 1, model: 'sledge', chop: true,
    slash: [74, 30], stab: [124, 44], spd: 0.64, reach: 0.45, stam: 1.7, sneak: 2.3, bleed: 0.2, noTrade: true, bossOnly: true,
    color: '#5a2e1e', desc: '処刑人「鬼熊」が振るっていた鋼鉄の破城槌。振りは極めて遅いが、右クリックの振り下ろしは重装甲ごと叩き潰す。【ボス限定 — 持ち帰ると近接武器として解放】',
  },
  // boss trophies (src/boss-roster.js): 狙撃手「氷雨」/ 狩人「朧」; extract with them to unlock
  w_tsurara: {
    name: '刺突刃「氷柱」', short: '氷柱', type: 'melee', slot: 'melee', cls: 'melee', w: 2, h: 1, price: 10000000, modes: [], mag: 0, adsZoom: 1, model: 'tanto', motion: 'tsurara',
    slash: [34, 22], stab: [104, 52], spd: 1.1, reach: 0.05, stam: 0.9, sneak: 2.9, noTrade: true, bossOnly: true,
    color: '#9fb8c8', desc: '狙撃手「氷雨」が最後の備えに隠し持っていた細身の刺突刃。刺突は重装甲すら貫く。【ボス限定 — 持ち帰ると近接武器として解放】',
  },
  w_oborozuki: {
    name: '鉤爪「朧月」', short: '朧月', type: 'melee', slot: 'melee', cls: 'melee', w: 2, h: 1, price: 11600000, modes: [], mag: 0, adsZoom: 1, model: 'karambit', motion: 'oboro',
    slash: [44, 18], stab: [72, 26], spd: 1.45, reach: -0.1, stam: 0.75, sneak: 4.0, bleed: 0.6, noTrade: true, bossOnly: true,
    color: '#3a3550', desc: '狩人「朧」の黒い鉤爪。極めて速く、気付かれていない相手への一撃は致命的。斬撃は高確率で出血させる。【ボス限定 — 持ち帰ると近接武器として解放】',
  },
  a_knife: { name: '斬撃', type: 'meleehit', dmg: 38, pen: 10, w: 1, h: 1, price: 0 },
  a_knife_h: { name: '刺突', type: 'meleehit', dmg: 70, pen: 16, w: 1, h: 1, price: 0 },

  // ---------------- ammo (stackable) ----------------
  a_9fmj: { name: '9x19mm PSO', short: '9 PSO', type: 'ammo', rarity: 'common', caliber: '9x19', w: 1, h: 1, stack: 60, price: 55, dmg: 54, pen: 18, color: '#ecebe3', desc: '標準的な9mm弾。' },
  a_9ap: { name: '9x19mm AP6.3', short: '9 AP6.3', type: 'ammo', rarity: 'rare', caliber: '9x19', w: 1, h: 1, stack: 60, price: 420, dmg: 46, pen: 34, color: '#4f93d8', desc: '貫通力を高めた9mm徹甲弾。' },
  a_556fmj: { name: '5.56mm RRLP', short: '556 RRLP', type: 'ammo', rarity: 'common', caliber: '5.56', w: 1, h: 1, stack: 60, price: 140, dmg: 58, pen: 30, color: '#ecebe3', desc: '標準的な5.56mm弾。' },
  a_556ap: { name: '5.56mm M855', short: 'M855', type: 'ammo', rarity: 'rare', caliber: '5.56', w: 1, h: 1, stack: 60, price: 520, dmg: 50, pen: 46, color: '#4f93d8', desc: '中級の防具に有効な5.56mm徹甲弾。重装甲には止められる。' },
  a_762fmj: { name: '7.62mm T45M', short: 'T45M', type: 'ammo', rarity: 'uncommon', caliber: '7.62', w: 1, h: 1, stack: 60, price: 300, dmg: 80, pen: 38, color: '#79b35e', desc: '高威力の7.62mm弾。' },
  a_762ap: { name: '7.62mm PS', short: '762 PS', type: 'ammo', rarity: 'rare', caliber: '7.62', w: 1, h: 1, stack: 60, price: 760, dmg: 74, pen: 55, color: '#4f93d8', desc: '鋼芯を持つ7.62mm弾。中級の防具に有効。' },
  a_11jsp: { name: '.44マグナム JHP', short: '.44 JHP', type: 'ammo', rarity: 'uncommon', caliber: '11m', w: 1, h: 1, stack: 60, price: 260, dmg: 92, pen: 24, color: '#79b35e', desc: '.44口径用の重い弾頭。非装甲目標に大打撃。' },
  a_11ap: { name: '.44マグナム FMJ', short: '.44 FMJ', type: 'ammo', rarity: 'rare', caliber: '11m', w: 1, h: 1, stack: 60, price: 640, dmg: 80, pen: 40, color: '#4f93d8', desc: '貫通力を高めた.44マグナム弾。' },
  a_84fmj: { name: '.338ラプア FMJ', short: '.338 FMJ', type: 'ammo', rarity: 'rare', caliber: '8.4', w: 1, h: 1, stack: 60, price: 1100, dmg: 135, pen: 48, color: '#4f93d8', desc: '狙撃銃用の大型ライフル弾。胴体への一撃で致命傷になり得る。' },
  a_84ap: { name: '.338ラプア FMJ+', short: '.338 FMJ+', type: 'ammo', rarity: 'epic', caliber: '8.4', w: 1, h: 1, stack: 60, price: 4800, dmg: 120, pen: 68, color: '#a873e0', desc: '装薬を増やし弾芯を強化した.338弾。重装甲すら撃ち抜く。' },
  a_12buck: { name: '12ゲージ 7mmバックショット', short: '7mm Buck', type: 'ammo', rarity: 'common', caliber: '12g', w: 1, h: 1, stack: 60, price: 90, dmg: 34, pen: 4, pellets: 8, color: '#ecebe3', desc: '8粒の散弾。非装甲目標に絶大な威力。' },
  a_12slug: { name: '12ゲージ Slug GT', short: 'Slug GT', type: 'ammo', rarity: 'uncommon', caliber: '12g', w: 1, h: 1, stack: 60, price: 240, dmg: 150, pen: 34, color: '#79b35e', desc: '単発の重い弾頭。' },
  // ---- extended ammo line-up (appended after each calibre's default so defaultAmmo() keeps FMJ/Buck)
  // mark = icon variant (hp/sp/sub/tracer/ap2/match · shells: bird/fl/sabot); bleed = bleed chance on a penetrating hit (default 0.32)
  // spread = accuracy multiplier (match grade); tracer = always draws a visible tracer; subsonic = quieter report, smaller alert radius, less recoil (recoil multiplier)
  // tag = short trait label for UI; minLv = player level needed to buy from the trader; botW = weight when bots pick non-default ammo
  a_9sub: { name: '9x19mm Pst 亜音速', short: '9 Pst', type: 'ammo', rarity: 'uncommon', caliber: '9x19', w: 1, h: 1, stack: 60, price: 190, dmg: 50, pen: 24, subsonic: true, recoil: 0.88, mark: 'sub', tag: '亜音速', botW: 0.6, color: '#79b35e', desc: '音速以下に抑えた重量弾頭。発砲音が小さく敵に気付かれにくい。サプレッサーと併用すると効果大。' },
  a_9ss: { name: '9x19mm PBP', short: '9 PBP', type: 'ammo', rarity: 'epic', caliber: '9x19', w: 1, h: 1, stack: 60, price: 1100, dmg: 41, pen: 43, minLv: 12, mark: 'ap2', tag: '高貫通', botW: 0.3, color: '#a873e0', desc: '硬化鋼の芯を持つ高貫通の9mm徹甲弾。プレートキャリアも抜けるが肉体へのダメージは低い。' },
  a_556tr: { name: '5.56mm FMJ 曳光', short: '556 FMJ', type: 'ammo', rarity: 'uncommon', caliber: '5.56', w: 1, h: 1, stack: 60, price: 260, dmg: 56, pen: 34, tracer: true, mark: 'tracer', tracerRGB: [1.0, 0.32, 0.18], tag: '曳光', botW: 0.8, color: '#79b35e', desc: '弾底に発光剤を詰めた曳光弾。弾道が赤く明るく見えるので修正射撃がしやすい。' },
  a_556m: { name: '5.56mm M855A1', short: 'M855A1', type: 'ammo', rarity: 'epic', caliber: '5.56', w: 1, h: 1, stack: 60, price: 1100, dmg: 45, pen: 56, minLv: 20, mark: 'ap2', tag: '高貫通', botW: 0.25, color: '#a873e0', desc: '貫通力を高めた5.56mm弾。重装甲にも通るが、肉体へのダメージは控えめ。' },
  a_762sp: { name: '7.62mm LP', short: '762 LP', type: 'ammo', rarity: 'common', caliber: '7.62', w: 1, h: 1, stack: 60, price: 130, dmg: 102, pen: 20, bleed: 0.55, mark: 'sp', tag: '出血↑', botW: 1, color: '#ecebe3', desc: '狩猟用のソフトポイント7.62mm弾。非装甲の相手なら一撃で倒し得るが、装甲には弱い。' },
  a_68fmj: { name: '6.8x51mm FMJ', short: '6.8 FMJ', type: 'ammo', rarity: 'epic', caliber: '6.8', w: 1, h: 1, stack: 60, price: 1400, dmg: 84, pen: 66, minLv: 25, mark: 'ap2', tag: '最強クラス', botW: 0.25, color: '#a873e0', desc: 'M7専用の6.8x51mm高圧弾。威力は5.56mm・7.62mmの最上級弾を上回り、貫通力でも引けを取らない。' },
  a_68hyb: { name: '6.8x51mm AP', short: '6.8 AP', type: 'ammo', caliber: '6.8', w: 1, h: 1, stack: 60, price: 20000, dmg: 96, pen: 76, minLv: 30, rarity: 'mythic', mark: 'ap2', tag: '最高ランク', botW: 0.15, color: '#f0782e', desc: '6.8x51mmの最上位徹甲弾。小銃弾では最強で、伝説級の防具すら撃ち抜く。' },
  a_762m: { name: '7.62mm BP', short: '762 BP', type: 'ammo', rarity: 'epic', caliber: '7.62', w: 1, h: 1, stack: 60, price: 1600, dmg: 68, pen: 64, minLv: 25, mark: 'ap2', tag: '高貫通', botW: 0.25, color: '#a873e0', desc: '硬化鋼芯の7.62mm徹甲弾。重装甲にも有効。' },
  a_11hp: { name: '.44マグナム HS', short: '.44 HS', type: 'ammo', rarity: 'common', caliber: '11m', w: 1, h: 1, stack: 60, price: 110, dmg: 112, pen: 12, bleed: 0.65, mark: 'hp', tag: '出血↑', botW: 1, color: '#ecebe3', desc: '大きく開くマグナム用ホローポイント。素肌への一撃は致命的だが、装甲には弾かれる。' },
  a_11sc: { name: '.44マグナム AP', short: '.44 AP', type: 'ammo', rarity: 'epic', caliber: '11m', w: 1, h: 1, stack: 60, price: 1200, dmg: 74, pen: 50, minLv: 15, mark: 'ap2', tag: '高貫通', botW: 0.3, color: '#a873e0', desc: '硬芯を仕込んだマグナム徹甲弾。重装甲にも通る。' },
  a_84hyb: { name: '.338ラプア AP', short: '.338 AP', type: 'ammo', caliber: '8.4', w: 1, h: 1, stack: 60, price: 55000, dmg: 150, pen: 80, minLv: 30, rarity: 'mythic', mark: 'ap2', tag: '最高ランク', botW: 0.1, color: '#f0782e', desc: '.338ラプア最強の徹甲弾。伝説級の防具も撃ち抜く。' },
  a_84tr: { name: '.338ラプア FMJ 曳光', short: '.338 TR', type: 'ammo', rarity: 'rare', caliber: '8.4', w: 1, h: 1, stack: 60, price: 2000, dmg: 130, pen: 53, tracer: true, mark: 'tracer', tracerRGB: [0.45, 1.0, 0.3], tag: '曳光', botW: 0.8, color: '#4f93d8', desc: '緑色に光る狙撃用曳光弾。遠距離での着弾修正が容易になる。' },
  a_12fl: { name: '12ゲージ フレシェット', short: 'Flechette', type: 'ammo', rarity: 'rare', caliber: '12g', w: 1, h: 1, stack: 60, price: 480, dmg: 22, pen: 26, pellets: 8, mark: 'fl', tag: '対軽装甲', botW: 0.7, color: '#4f93d8', desc: '8本の鋼鉄ダーツを撃ち出す。軽装甲を貫くが、1本あたりの威力は低い。' },
  a_12sabot: { name: '12ゲージ Slug AP-20', short: 'AP-20', type: 'ammo', rarity: 'epic', caliber: '12g', w: 1, h: 1, stack: 60, price: 1100, dmg: 118, pen: 42, minLv: 12, mark: 'sabot', tag: '高貫通', botW: 0.4, color: '#a873e0', desc: '細身の硬質弾芯をサボで包んだ徹甲スラッグ。プレートを撃ち抜く。' },
  // 4.7x30mm PDW (w_kb 紅蜂 only): Lv3 FMJ (default) / Lv4 AP / Lv5 Hybrid
  a_47fmj: { name: '4.7x30mm FMJ ST', short: '4.7 ST', type: 'ammo', rarity: 'rare', caliber: '4.7', w: 1, h: 1, stack: 60, price: 480, dmg: 44, pen: 40, minLv: 20, color: '#4f93d8', desc: '紅蜂用の4.7x30mm高速弾。細く尖った弾頭が高速で飛び、標準弾ながら一般的な拳銃弾を大きく上回る貫通力を持つ。' },
  a_47ap: { name: '4.7x30mm FMJ SX', short: '4.7 SX', type: 'ammo', rarity: 'epic', caliber: '4.7', w: 1, h: 1, stack: 60, price: 1200, dmg: 42, pen: 52, minLv: 25, mark: 'ap2', tag: '高貫通', botW: 0.3, color: '#a873e0', desc: '硬化鋼芯を仕込んだ4.7x30mm弾。重装甲のプレートも撃ち抜く。' },
  a_47hyb: { name: '4.7x30mm Ultra SX', short: 'Ultra SX', type: 'ammo', rarity: 'mythic', caliber: '4.7', w: 1, h: 1, stack: 60, price: 17000, dmg: 46, pen: 62, minLv: 30, mark: 'ap2', tag: '最高ランク', botW: 0.15, color: '#f0782e', desc: '装薬圧を極限まで高めた4.7x30mm最上位弾。小口径弾の常識を覆す威力と貫通力を持つ。' },
  // ---- Lv5（金）: one for every calibre; the three top rounds above are Lv6（赤）
  a_9g: { name: '9x19mm 7N21', short: '7N21', type: 'ammo', rarity: 'legendary', caliber: '9x19', w: 1, h: 1, stack: 60, price: 1500, dmg: 40, pen: 52, minLv: 30, mark: 'ap2', tag: '高貫通', botW: 0.1, color: '#f0782e', desc: 'ロシア系の高圧徹甲9mm弾。重装甲を削り抜く。' },
  a_556g: { name: '5.56mm M995', short: 'M995', type: 'ammo', rarity: 'legendary', caliber: '5.56', w: 1, h: 1, stack: 60, price: 2500, dmg: 44, pen: 62, minLv: 30, mark: 'ap2', tag: '高貫通', botW: 0.1, color: '#f0782e', desc: 'タングステン芯の5.56mm徹甲弾。重装甲すら貫く。' },
  a_762g: { name: '7.62mm AP', short: '762 AP', type: 'ammo', rarity: 'legendary', caliber: '7.62', w: 1, h: 1, stack: 60, price: 3500, dmg: 66, pen: 72, minLv: 30, mark: 'ap2', tag: '高貫通', botW: 0.1, color: '#f0782e', desc: '7.62mmの最上位徹甲弾。重装甲を正面から撃ち抜く。' },
  a_11g: { name: '.44マグナム Super', short: '.44 Super', type: 'ammo', rarity: 'legendary', caliber: '11m', w: 1, h: 1, stack: 60, price: 2700, dmg: 70, pen: 58, minLv: 30, mark: 'ap2', tag: '高貫通', botW: 0.1, color: '#f0782e', desc: '装薬を限界まで高めた.44マグナム弾。' },
  a_12apz: { name: '12ゲージ Slug APZ', short: 'Slug APZ', type: 'ammo', rarity: 'legendary', caliber: '12g', w: 1, h: 1, stack: 60, price: 2500, dmg: 115, pen: 54, minLv: 30, mark: 'ap2', tag: '高貫通', botW: 0.1, color: '#f0782e', desc: '硬質弾芯の最上位徹甲スラッグ。' },
  a_84g: { name: '.338ラプア API', short: '.338 API', type: 'ammo', rarity: 'legendary', caliber: '8.4', w: 1, h: 1, stack: 60, price: 12000, dmg: 125, pen: 74, minLv: 30, mark: 'ap2', tag: '高貫通', botW: 0.1, color: '#f0782e', desc: '焼夷徹甲の.338弾。重装甲を撃ち抜く。' },
  a_68g: { name: '6.8x51mm Hybrid', short: '6.8 Hybrid', type: 'ammo', rarity: 'legendary', caliber: '6.8', w: 1, h: 1, stack: 60, price: 4000, dmg: 90, pen: 72, minLv: 30, mark: 'ap2', tag: '高貫通', botW: 0.1, color: '#f0782e', desc: '鋼と真鍮の複合薬莢で超高圧を実現した6.8x51mmハイブリッド弾。' },
  a_47g: { name: '4.7x30mm AP SX', short: '4.7 AP SX', type: 'ammo', rarity: 'legendary', caliber: '4.7', w: 1, h: 1, stack: 60, price: 3000, dmg: 44, pen: 58, minLv: 30, mark: 'ap2', tag: '高貫通', botW: 0.1, color: '#f0782e', desc: '紅蜂用の4.7x30mm徹甲弾。' },

  // ---------------- armor ----------------
  ar_soft: { name: 'ソフトアーマーベスト', short: 'ソフト', type: 'armor', armorClass: 2, maxDur: 50, w: 3, h: 3, price: 16000, speed: 0.0, color: '#4a5a46', desc: '軽量の防弾ベスト。拳銃弾をある程度防ぐ。' },
  ar_plate: { name: 'プレートキャリア', short: 'プレート', type: 'armor', armorClass: 4, maxDur: 60, w: 3, h: 3, price: 52000, speed: -0.05, color: '#3c4a3a', desc: 'セラミックプレート入り。ライフル弾にも耐える。' },
  ar_heavy: { name: '重装甲ボディアーマー', short: '重装甲', type: 'armor', armorClass: 5, maxDur: 80, w: 3, h: 3, price: 125000, speed: -0.12, color: '#2b2f2b', desc: '高い防護力を持つ重装のアーマー。動きは重くなる。' },
  // look = icon variant (inner / carrier / elite / suit); minLv = player level needed to buy
  ar_inner: { name: '隠匿インナーベスト「薄衣」', short: '薄衣', type: 'armor', armorClass: 2, maxDur: 34, w: 2, h: 2, price: 9800, speed: 0.0, look: 'inner', color: '#5e6058', desc: '服の下に着込める薄型の防弾インナー。軽くて小さいが耐久度は低い。' },
  ar_patrol: { name: '警備用防弾ベスト「番犬」', short: '番犬', type: 'armor', armorClass: 3, maxDur: 55, w: 3, h: 3, price: 31000, speed: -0.02, color: '#3e4c5a', desc: '施設警備向けの硬質パネル入りベスト。拳銃弾を確実に止め、ライフル弾も時に防ぐ。' },
  ar_assault: { name: '突撃用アーマー「鋼鬣」', short: '鋼鬣', type: 'armor', armorClass: 4, maxDur: 78, w: 3, h: 3, price: 82000, speed: -0.08, look: 'carrier', color: '#5a4a34', desc: '厚手のプレートを前後に収めた突撃用アーマー。耐久度が高く長期戦向けだが重い。' },
  ar_elite: { name: '精鋭用プレートキャリア「隼」', short: '隼', type: 'armor', armorClass: 5, maxDur: 62, w: 3, h: 3, price: 215000, speed: -0.04, minLv: 25, look: 'elite', color: '#2c3a40', desc: '軽量複合プレートを用いた最上級のプレートキャリア。クラス5の防護を保ちつつ動きやすいが、耐久度は控えめで非常に高価。' },
  ar_fortress: { name: '重防護スーツ「不動」', short: '不動', type: 'armor', armorClass: 6, maxDur: 115, w: 3, h: 4, price: 320000, speed: -0.24, minLv: 30, look: 'suit', color: '#2a2c26', desc: '爆発物処理用を転用した全身重防護スーツ。最高クラスの防護と耐久度を誇るが、移動速度が大幅に低下する。' },
  ar_bastion: { name: '指揮官用装甲「鉄城」', short: '鉄城', type: 'armor', armorClass: 6, maxDur: 95, w: 3, h: 3, price: 240000, speed: -0.14, noTrade: true, bossOnly: true, color: '#1f2224', desc: '指揮官「轟鉄」専用の多層複合装甲。商人は扱っていない。【ボス限定】' },

  // ---------------- helmets ----------------
  // ---- more armor / helmets. Purple (極希少) and above body armor also covers the arms (combat.js armorCoversArms)
  ar_police: { name: '警察用防護ベスト「盾」', short: '盾', type: 'armor', armorClass: 3, maxDur: 60, w: 3, h: 3, price: 38000, speed: -0.03, look: 'vest', color: '#2e3a4a', desc: '機動隊払い下げの防護ベスト。拳銃弾には十分、ライフル弾には心許ない。' },
  ar_scout: { name: '偵察用アーマー「疾風」', short: '疾風', type: 'armor', armorClass: 4, maxDur: 52, w: 3, h: 3, price: 96000, speed: -0.03, minLv: 14, look: 'carrier', color: '#4a4a38', desc: '軽量プレートに防弾スリーブを組み合わせた偵察用アーマー。動きを殺さずに胴と腕を守る。' },
  ar_samurai: { name: '肩部装甲付きアーマー「鎧武者」', short: '鎧武者', type: 'armor', armorClass: 5, maxDur: 74, w: 3, h: 3, price: 138000, speed: -0.1, minLv: 18, look: 'assault', color: '#3a2e2a', desc: '肩から上腕までを覆う装甲板を備えた重アーマー。腕への被弾にも強い。' },
  ar_asura: { name: '強化外骨格アーマー「阿修羅」', short: '阿修羅', type: 'armor', armorClass: 6, maxDur: 100, w: 3, h: 4, price: 520000, speed: -0.1, minLv: 30, look: 'suit', color: '#2a2a30', desc: '動力補助フレームで重量を支える全身装甲。最高クラスの防護を胴と両腕に持ちながら、重防護スーツより身軽に動ける。' },

  hm_bump: { name: '軽量防護ヘルメット', short: '軽量帽', type: 'helmet', armorClass: 1, maxDur: 20, w: 2, h: 2, price: 6500, color: '#5a5a50', desc: '破片や打撃を防ぐ程度の軽量ヘルメット。' },
  hm_ball: { name: '防弾ヘルメット', short: '防弾帽', type: 'helmet', armorClass: 3, maxDur: 35, w: 2, h: 2, price: 34000, color: '#3d4637', desc: '拳銃弾を防ぐ防弾ヘルメット。' },
  hm_cap: { name: '防弾キャップ', short: 'キャップ', type: 'helmet', armorClass: 2, maxDur: 18, w: 2, h: 2, price: 9000, color: '#3e3e3a', desc: '帽子の内側に防弾シェルを仕込んだ軽装備。破片と拳銃弾をわずかに防ぐ。' },
  hm_fast: { name: '高機動ヘルメット「隼」', short: '隼', type: 'helmet', armorClass: 4, maxDur: 40, w: 2, h: 2, price: 96000, minLv: 14, color: '#5a5240', desc: '耳を出したハイカット形状の軽量防弾ヘルメット。音を遮らず、ライフル弾にも耐える。' },
  hm_maska: { name: '重装ヘルメット「鉄面」', short: '鉄面', type: 'helmet', armorClass: 5, maxDur: 55, w: 2, h: 2, price: 185000, speed: -0.03, minLv: 25, color: '#2e3230', desc: '鋼鉄製の面頬付き重装ヘルメット。ほとんどのライフル弾を止める。' },
  hm_heavy: { name: '重装フェイスシールド付ヘルメット', short: '重装帽', type: 'helmet', armorClass: 4, maxDur: 45, w: 2, h: 2, price: 78000, color: '#252825', desc: '顔面まで覆う重装ヘルメット。' },
  // night-vision helmet: toggle the monocular with [O] (src/weather.js)
  hm_nv2: { name: '暗視ヘルメット NV-2', short: 'NV-2', type: 'helmet', armorClass: 2, maxDur: 28, w: 2, h: 2, price: 62000, color: '#3a4236', nvg: true, desc: '暗視装置を一体化した軽量ヘルメット。[O] で暗視ゴーグルを切替える。夜間・濃霧での視界を大きく改善するが、視野周辺は暗くなる。' },

  // ---------------- backpacks (container) ----------------
  bp_sling: { name: 'スリングバッグ', short: '肩掛け', type: 'backpack', gw: 3, gh: 3, w: 2, h: 2, price: 9000, color: '#5b5141', desc: '小型の肩掛けバッグ。' },
  bp_tac: { name: 'タクティカルパック', short: '戦術バッグ', type: 'backpack', gw: 4, gh: 5, w: 2, h: 2, price: 28000, color: '#4c533d', desc: '中容量の戦術バックパック。' },
  bp_large: { name: '大型遠征リュック', short: '大型リュック', type: 'backpack', gw: 6, gh: 6, w: 2, h: 2, price: 66000, color: '#3e4a52', desc: '大量の戦利品を持ち帰れる大型リュック。' },
  // look = icon variant (waist / roll / assault / raid / frame); speed = movement modifier while worn
  bp_waist: { name: 'ウエストスリング「雀」', short: '雀', type: 'backpack', gw: 4, gh: 2, w: 2, h: 2, price: 6000, look: 'waist', color: '#6a5c48', desc: '腰に回す小型スリング。容量は小さいが、軽くて安い。' },
  bp_roll: { name: 'ロールトップパック「蓑虫」', short: '蓑虫', type: 'backpack', gw: 3, gh: 5, w: 2, h: 2, price: 18000, look: 'roll', color: '#4f5a4a', desc: '細長い防水ロールトップ。銃のような長い物も、縦にすれば入る。' },
  bp_assault: { name: '中型アサルトパック「猟犬」', short: '猟犬', type: 'backpack', gw: 5, gh: 4, w: 2, h: 2, price: 34000, look: 'assault', color: '#5b5236', desc: '横幅の広い突撃用パック。容量はタクティカルパックと同等だが、長物の武器もそのまま収まる。' },
  bp_raid: { name: '大型強襲リュック「山猫」', short: '山猫', type: 'backpack', gw: 6, gh: 5, w: 2, h: 2, price: 54000, look: 'raid', color: '#3c4436', desc: '圧縮ストラップ付きの強襲用リュック。大型遠征リュックより少し小さいが、横幅が広く長物も収まる。' },
  bp_carbon: { name: 'カーボンシェルパック「鴉」', short: '鴉', type: 'backpack', gw: 6, gh: 7, w: 2, h: 3, price: 118000, minLv: 15, look: 'carbon', color: '#2c2a33', desc: 'カーボン製の硬質シェルに荷室を収めた特殊部隊用パック。大型遠征リュックを上回る容量で、移動速度は落ちない。' },
  bp_frame: { name: '背負子式フレームパック「大鷲」', short: '大鷲', type: 'backpack', gw: 7, gh: 8, w: 3, h: 3, price: 168000, speed: -0.06, minLv: 20, look: 'frame', color: '#5a4630', desc: '外骨格フレームに大容量の荷室を載せた最大級の背負子。圧倒的な容量と引き換えに、背負っている間は移動速度が落ちる。' },
  // boss-only rare drops (bosses.js BOSS_BAG): one red-tier pack per boss — never sold by traders
  bp_goutetsu: { name: '指揮官強襲リュック「轟鉄」', short: '轟鉄', type: 'backpack', gw: 9, gh: 7, w: 2, h: 3, price: 1400000, look: 'raid', color: '#5a2e2a', noTrade: true, bossOnly: true, desc: '指揮官「轟鉄」が背負っていた指揮官用の強襲リュック。山猫を一回り大きくした造りで、長物も楽に収まる。【ボス限定】' },
  bp_misago: { name: '狙撃手用ロングパック「鶚」', short: '鶚', type: 'backpack', gw: 6, gh: 10, w: 2, h: 3, price: 1200000, look: 'roll', color: '#4a5236', noTrade: true, bossOnly: true, desc: '狙撃手「鶚」の縦長ロングパック。分解した長物や弾薬を縦に詰め込める。軽く、動きを妨げない。【ボス限定】' },
  bp_onikuma: { name: '処刑人の背負子「鬼熊」', short: '鬼熊', type: 'backpack', gw: 9, gh: 9, w: 3, h: 3, price: 2400000, speed: -0.04, look: 'frame', color: '#4a2e22', noTrade: true, bossOnly: true, desc: '処刑人「鬼熊」の巨大な背負子。大鷲をも上回る最大の容量を持ちながら、大鷲より動きを妨げない。【ボス限定】' },
  bp_kongo: { name: '重装外骨格パック「金剛」', short: '金剛', type: 'backpack', gw: 8, gh: 9, w: 3, h: 3, price: 2200000, look: 'carbon', color: '#8a6a2a', noTrade: true, bossOnly: true, desc: '重装兵「金剛」の外骨格に直結していた硬質シェルパック。大容量なのに重さを感じさせない。【ボス限定】' },
  bp_hisame: { name: '雪原迷彩パック「氷雨」', short: '氷雨', type: 'backpack', gw: 10, gh: 6, w: 3, h: 2, price: 1300000, look: 'assault', color: '#c8d0d6', noTrade: true, bossOnly: true, desc: '雪原の狙撃手「氷雨」の白い横長パック。幅が広く、長物を横にしたまま何丁も収まる。【ボス限定】' },
  bp_oboro: { name: '隠密行動パック「朧」', short: '朧', type: 'backpack', gw: 7, gh: 9, w: 2, h: 3, price: 1600000, look: 'carbon', color: '#2b2733', noTrade: true, bossOnly: true, desc: '狩人「朧」の黒い隠密行動用パック。擦れ音の出ない素材で、大容量ながら身軽に動ける。【ボス限定】' },
  bp_kuroshio: { name: '防水航海パック「黒潮」', short: '黒潮', type: 'backpack', gw: 8, gh: 8, w: 3, h: 3, price: 1900000, look: 'carbon', color: '#1f4a6a', noTrade: true, bossOnly: true, desc: '密輸船長「黒潮」が積荷の上前を詰めていた溶着防水のダッフルパック。潮と油の匂いが染みついているが、容量は折り紙付き。【ボス限定】' },

  bp_yamanari: { name: '火薬庫背負子「山鳴」', short: '山鳴', type: 'backpack', gw: 9, gh: 8, w: 3, h: 3, price: 2100000, speed: -0.02, look: 'frame', color: '#8a5a1e', noTrade: true, bossOnly: true, desc: '発破師「山鳴」が雷管と火薬箱を担いで切羽へ通った、帆布張りの背負子。湿気も衝撃も通さない造りで、横に広く荷が収まる。【ボス限定】' },   // 灰沢ダム (boss-yamanari.js)
  bp_raicho: { name: '絶縁工具背嚢「雷鳥」', short: '雷鳥', type: 'backpack', gw: 8, gh: 7, w: 3, h: 2, price: 1700000, look: 'carbon', color: '#c9c4b4', noTrade: true, bossOnly: true, desc: '送電技師「雷鳥」が碍子と変圧器を背負っていた絶縁殻の背嚢。中は乾いていて静電気ひとつ寄せつけず、荷を入れても足取りが鈍らない。【ボス限定】' },   // 北方研究施設 (boss-raicho.js)
  bp_yako: { name: '灯器背負箱「夜光」', short: '夜光', type: 'backpack', gw: 7, gh: 9, w: 2, h: 3, price: 1850000, look: 'frame', color: '#8f7a3c', noTrade: true, bossOnly: true, desc: '灯台守「夜光」が灯器を背負って磯を歩いた真鍮枠の背負箱。潮を被っても中は乾いたままで、縦に長い荷も倒れない。【ボス限定】' },   // 灰浦港 (boss-yako.js)
  bp_rashin: { name: '磁気遮蔽コンテナ「羅針」', short: '羅針', type: 'backpack', gw: 8, gh: 8, w: 3, h: 3, price: 2000000, look: 'carbon', color: '#8a3a34', noTrade: true, bossOnly: true, desc: '磁場技師「羅針」が観測機器を守っていた遮蔽コンテナ。中の物は磁気にも塵にも触れない。角張った造りで、隙間なく詰められる。【ボス限定】' },   // 宇宙基地 (boss-rashin.js)
  bp_tenbin: { name: '釣合い背嚢「天秤」', short: '天秤', type: 'backpack', gw: 9, gh: 7, w: 3, h: 2, price: 2000000, speed: 0.02, look: 'assault', color: '#4a4a66', noTrade: true, bossOnly: true, desc: '重力技師「天秤」が二つの質量球を釣り合わせていた背嚢。底の小さな釣合い錘が荷の重さを逃がし、背負うとかえって足が軽い。【ボス限定】' },   // 宇宙基地 (boss-tenbin.js)
  bp_shiranui: { name: '刺し子の大風呂敷「不知火」', short: '不知火', type: 'backpack', gw: 9, gh: 7, w: 3, h: 2, price: 1800000, look: 'raid', color: '#7a2a1c', noTrade: true, bossOnly: true, desc: '火消し頭「不知火」が家財を担ぎ出すのに使った、刺し子を何枚も重ねた背嚢。水を含ませれば火の粉も通さない。横に広く、大きな物がそのまま収まる。【ボス限定】' },   // 霧ヶ崎旧市街 (boss-shiranui.js)
  bp_gento: { name: '映写機箱の背嚢「幻灯」', short: '幻灯', type: 'backpack', gw: 9, gh: 8, w: 3, h: 3, price: 2050000, look: 'frame', color: '#6a2a22', noTrade: true, bossOnly: true, desc: '映写技師「幻灯」が映写機を運ぶのに使った木と革の箱を、背嚢に仕立てたもの。機械を抜いた中は広く、仕切りのフェルトは物音を立てない。正面のリールは、歩くたびに少しだけ回る。【ボス限定】' },   // 霧ヶ崎旧市街 (boss-gento.js)
  bp_ikari: { name: '荷役袋「大錨」', short: '大錨', type: 'backpack', gw: 9, gh: 8, w: 3, h: 3, price: 2050000, look: 'frame', color: '#6a2a22', noTrade: true, bossOnly: true, desc: '荷役頭「大錨」の組が、船倉の細かな荷をまとめて吊るのに使った帆布の袋。綱の網と鉄の錨で口を締める。吊って二トン、背負って四十キロまでは破れなかったという。【ボス限定】' },   // 灰浦港 (boss-ikari.js)
  bp_nadare: { name: '排雪筒の背嚢「雪崩」', short: '雪崩', type: 'backpack', gw: 9, gh: 8, w: 3, h: 3, price: 2050000, look: 'frame', color: '#b8641c', noTrade: true, bossOnly: true, desc: '除雪隊長「雪崩」の隊が、除雪機の外殻を背負子に載せて作った背嚢。機械を抜いた中は広く、分厚い鉄板は凍った雪の塊にも凹まない。上に伸びる排雪筒は、今も風が吹くと低く鳴る。【ボス限定】' },   // 北方研究施設 (boss-nadare.js)
  bp_kumabachi: { name: '巣箱の背負籠「熊蜂」', short: '熊蜂', type: 'backpack', gw: 8, gh: 8, w: 3, h: 3, price: 1900000, look: 'frame', color: '#a8842e', noTrade: true, bossOnly: true, desc: '蜂飼い「熊蜂」が巣箱を山へ運んだ背負籠。巣枠の溝がそのまま仕切りになり、物がよく収まる。蜜蝋の匂いが抜けない。【ボス限定】' },   // 灰沢ダム (boss-kumabachi.js)
  bp_kodama: { name: '聴音機の背嚢「木霊」', short: '木霊', type: 'backpack', gw: 9, gh: 8, w: 3, h: 3, price: 2050000, look: 'frame', color: '#4d6a58', noTrade: true, bossOnly: true, desc: '漏水監視員「木霊」が聴音機の増幅箱を収めていた防水の背嚢。真空管の棚を抜いた中は広く、ゴム引きの布は水も音も通さない。両脇のラッパは、今も風の音を拾っている。【ボス限定】' },   // 灰沢ダム (boss-kodama.js)
  bp_nowaki: { name: '観測気象パック「野分」', short: '野分', type: 'backpack', gw: 9, gh: 8, w: 3, h: 3, price: 2000000, look: 'frame', color: '#6f95a8', noTrade: true, bossOnly: true, desc: '気象班長「野分」が百葉箱と気球を背負っていた観測用の背負子。細い支柱が風を逃がすので、大荷物でも体を持っていかれない。【ボス限定】' },   // 天ノ岬射場 (boss-nowaki.js)
  bp_tobi: { name: '落下傘改造リュック「鳶」', short: '鳶', type: 'backpack', gw: 10, gh: 7, w: 3, h: 2, price: 2050000, look: 'raid', color: '#c9541c', noTrade: true, bossOnly: true, desc: '回収班長「鳶」が回収用の落下傘を縫い直した背嚢。橙と白の傘布は潮にも裂けにくく、横に大きく口が開く。拾った物は何でも入る。【ボス限定】' },   // 天ノ岬射場 (boss-tobi.js)
  bp_reiji: { name: '管制機材の背嚢「零時」', short: '零時', type: 'backpack', gw: 8, gh: 9, w: 3, h: 3, price: 2050000, look: 'carbon', color: '#2a3658', noTrade: true, bossOnly: true, desc: '発射管制長「零時」が指令送信機を収めていた紺の硬殻背嚢。棚受けの残る箱形で、縦に長い荷も倒れない。蓋の裏に、秒読みの手順が一行だけ書き残されている。【ボス限定】' },   // 天ノ岬射場 (boss-reiji.js)

  // ---------------- weapon attachments (type 'mod'; slot: sight | muzzle | grip | mag) ----------------
  md_prism: { name: '2倍プリズムサイト', short: 'Prism', type: 'mod', slot: 'sight', fits: ['smg', 'shotgun', 'rifle', 'dmr'], adsZoom: 2.1, spread: 0.93, scope: false, model: 'prism', w: 1, h: 1, price: 19000, color: '#3a3e42', desc: '低倍率のプリズムサイト。近〜中距離で狙いやすい。' },
  md_6x: { name: '2–6倍可変スコープ', short: '2-6x', type: 'mod', slot: 'sight', fits: ['rifle', 'dmr'], adsZoom: 3.75, zoomRange: [2, 6], zoomSteps: [2, 3, 4, 5, 6], scope: true, model: 'scope6', w: 2, h: 1, price: 44000, color: '#2a2e32', desc: '中〜遠距離向けの可変倍率スコープ。照準中にホイールで2〜6倍を切り替えられる。' },
  md_comp: { name: 'コンペンセイター', short: 'Comp', type: 'mod', slot: 'muzzle', fits: ['pistol', 'smg', 'rifle', 'dmr'], recoil: 0.84, spread: 0.95, model: 'comp', w: 1, h: 1, price: 17000, color: '#3a3c3f', desc: '跳ね上がりを抑えるマズルデバイス。' },
  md_flash: { name: 'フラッシュハイダー', short: 'Hider', type: 'mod', slot: 'muzzle', fits: ['smg', 'rifle', 'dmr'], recoil: 0.94, ergo: 2, model: 'hider', w: 1, h: 1, price: 6500, color: '#35373a', desc: '発砲炎を抑える軽量マズル。反動をわずかに軽減。' },
  md_stubby: { name: 'スタビーグリップ', short: 'Stubby', type: 'mod', slot: 'grip', fits: ['smg', 'rifle', 'shotgun', 'dmr'], recoilH: 0.88, recoilV: 1.03, hip: 0.9, ergo: 4, model: 'stubby', w: 1, h: 1, price: 7000, color: '#2a2b2e', desc: '短く軽いフォアグリップ。横反動と腰撃ちが安定するが、縦の跳ね上がりはわずかに増える。' },
  md_hstop: { name: 'ハンドストップ', short: 'HStop', type: 'mod', slot: 'grip', fits: ['smg', 'rifle', 'dmr'], recoil: 0.97, ergo: 10, stability: -3, model: 'hstop', w: 1, h: 1, price: 5500, color: '#4a4436', desc: '操作速度が大きく向上し構えるのが速くなる。反動制御はわずかで、照準の安定性は少し落ちる。' },
  md_mag556_40: { name: '5.56mm 40連マガジン', short: '+10', type: 'mod', slot: 'mag', fits: ['rifle'], caliber: '5.56', magAdd: 10, ergo: -3, model: 'extmag', w: 1, h: 2, price: 14000, color: '#3d4044', desc: '装弾数+10。操作速度は少し落ちるが、ドラムと違い反動は増えない。' },
  // stocks
  md_stk_fixed: { name: '固定ストック', short: 'Fixed', type: 'mod', slot: 'stock', stability: 6, fits: ['smg', 'rifle', 'shotgun', 'dmr'], recoil: 0.82, ergo: -5, model: 'stk_fixed', w: 2, h: 1, price: 16000, color: '#2e3033', desc: '頑丈な固定式ストック。反動を大きく抑える。' },
  md_stk_adj: { name: '伸縮ストック', short: 'Adjust', type: 'mod', slot: 'stock', stability: 3, fits: ['smg', 'rifle', 'shotgun', 'dmr'], recoil: 0.9, ergo: 6, model: 'stk_adj', w: 2, h: 1, price: 13000, color: '#5d5340', desc: '軽量な伸縮式ストック。反動と操作速度のバランス型。' },
  md_stk_heavy: { name: '重量バットストック', short: 'Heavy', type: 'mod', slot: 'stock', stability: 10, fits: ['rifle', 'dmr'], recoilV: 0.8, recoilH: 0.9, spread: 0.92, ergo: -12, model: 'stk_heavy', w: 2, h: 1, price: 34000, color: '#26282a', desc: 'チークレスト付きの重量精密ストック。照準が安定し、縦反動も強く抑えるが重い。' },
  md_stk_pistol: { name: '拳銃用ストック', short: 'PStock', type: 'mod', slot: 'stock', stability: 6, fits: ['pistol'], recoil: 0.7, spread: 0.85, ergo: -6, model: 'stk_pistol', w: 2, h: 1, price: 15000, color: '#303234', desc: '拳銃に付ける折りたたみストック。カービンのように安定する。' },
  md_stk_skel: { name: '軽量スケルトンストック', short: 'Skeleton', type: 'mod', slot: 'stock', fits: ['smg', 'rifle', 'shotgun', 'dmr'], ergo: 14, stability: 8, hip: 1.45, recoilH: 1.05, model: 'stk_adj', variant: 'skel', w: 2, h: 1, price: 18000, minLv: 4, color: '#4b4f53', desc: '肉抜きした骨組みだけの軽量ストック。構えが速く照準も据わるが、腰だめでは体に固定できず腰撃ち精度が大きく落ちる。' },
  md_stk_fold: { name: '折りたたみストックアダプター', short: 'Stockless', type: 'mod', slot: 'stock', fits: ['smg', 'rifle', 'shotgun'], ergo: 22, hip: 0.66, recoil: 1.3, stability: -18, model: 'stk_fold', w: 1, h: 1, price: 8000, minLv: 2, color: '#333538', desc: 'ストックを横に折りたたむアダプター。構えが極めて速く、腰だめで撃つと弾がまとまりやすい（腰撃ち精度が大きく上がる）。反動と照準の揺れは大きくなる。' },
  md_stk_cqb: { name: 'CQBショートストック', short: 'CQB', type: 'mod', slot: 'stock', fits: ['smg', 'rifle', 'shotgun', 'dmr'], ergo: 8, hip: 0.85, recoilV: 0.96, stability: -6, model: 'stk_adj', variant: 'cqb', w: 2, h: 1, price: 14000, minLv: 3, color: '#3e3d38', desc: '最短に詰めた近接戦闘用ストック。腰撃ちと構えが速くなるが、覗いた時の揺れは増える。' },
  md_stk_cheek: { name: 'チークライザー付き伸縮ストック', short: 'Cheek', type: 'mod', slot: 'stock', fits: ['smg', 'rifle', 'shotgun', 'dmr'], recoil: 0.88, ergo: 2, stability: 7, hip: 1.05, model: 'stk_adj', variant: 'cheek', w: 2, h: 1, price: 24000, minLv: 8, color: '#5a5444', desc: '頬当て付きの伸縮ストック。反動・安定性・操作速度のバランスに優れる。腰撃ちはわずかに落ちる。' },
  md_stk_pad: { name: '衝撃吸収パッド付きストック', short: 'Pad', type: 'mod', slot: 'stock', fits: ['smg', 'rifle', 'shotgun', 'dmr'], recoilV: 0.76, recoilH: 0.95, ergo: -8, stability: -3, model: 'stk_fixed', variant: 'pad', w: 2, h: 1, price: 30000, minLv: 12, color: '#2a2c2f', desc: '厚いリコイルパッドを備えたストック。縦反動を強く吸収するが、重く頬付けがやや甘くなる。' },
  md_stk_sniper: { name: 'モノポッド付き狙撃ストック', short: 'Monopod', type: 'mod', slot: 'stock', fits: ['rifle', 'dmr'], stability: 22, holdAdd: 2.5, recoilV: 0.85, ergo: -18, hip: 1.25, model: 'stk_heavy', variant: 'mono', w: 3, h: 1, price: 52000, minLv: 16, color: '#25282a', desc: '後脚（モノポッド）付きの狙撃用ストック。照準が極めて安定し息止めも長く続くが、非常に重く腰撃ちにも不向き。' },
  // tactical devices
  md_laser: { name: 'レーザーサイト', short: 'Laser', type: 'mod', slot: 'tactical', fits: ['pistol', 'smg', 'rifle', 'shotgun', 'dmr'], hip: 0.6, laser: true, model: 'laser', w: 1, h: 1, price: 12000, color: '#3a2a2a', desc: '腰だめ撃ちの集弾性が大きく向上。照準先に赤い点が出る。' },
  md_light: { name: 'タクティカルライト', short: 'Light', type: 'mod', slot: 'tactical', fits: ['pistol', 'smg', 'rifle', 'shotgun', 'dmr'], light: true, model: 'light', w: 1, h: 1, price: 9000, color: '#3a3a36', desc: '[T]で点灯。暗い屋内を照らせる。' },
  md_combo: { name: 'レーザー＆ライト複合', short: 'Combo', type: 'mod', slot: 'tactical', fits: ['pistol', 'smg', 'rifle', 'shotgun', 'dmr'], hip: 0.65, laser: true, light: true, ergo: -2, model: 'combo', w: 1, h: 1, price: 26000, color: '#2e2e30', desc: 'レーザーとライトの一体型。[T]でライト点灯。' },
  md_reddot: { name: 'レッドドットサイト', short: 'RedDot', type: 'mod', slot: 'sight', fits: ['smg', 'shotgun', 'rifle'], adsZoom: 1.5, scope: false, model: 'reddot', w: 1, h: 1, price: 9000, color: '#3c4044', desc: '素早く狙えるドットサイト。' },
  md_holo: { name: 'ホロサイト', short: 'Holo', type: 'mod', slot: 'sight', fits: ['smg', 'shotgun', 'rifle'], adsZoom: 1.35, spread: 0.95, scope: false, model: 'holo', w: 1, h: 1, price: 14000, color: '#45494c', desc: '視界が広いホログラフィックサイト。照準時の集弾性がわずかに向上。' },
  md_4x: { name: '1–4倍ショートスコープ', short: '1-4x', type: 'mod', slot: 'sight', fits: ['smg', 'rifle', 'dmr'], adsZoom: 2.5, zoomRange: [1, 4], zoomSteps: [1, 1.5, 2, 3, 4], scope: true, model: 'scope', w: 2, h: 1, price: 32000, color: '#2e3236', desc: '低倍率の可変スコープ。照準中にホイールで1〜4倍を切り替えられ、等倍なら近距離でも扱える。' },
  md_8x: { name: '2.5–8倍スナイパースコープ', short: '2.5-8x', type: 'mod', slot: 'sight', fits: ['rifle', 'dmr'], adsZoom: 5, zoomRange: [2.5, 8], zoomSteps: [2.5, 3.5, 5, 6.5, 8], scope: true, model: 'scope8', w: 2, h: 1, price: 58000, color: '#25282b', desc: '遠距離狙撃用の可変倍率スコープ。照準中にホイールで2.5〜8倍を切り替えられる。' },
  // variable-magnification optics (src/optics.js): zoomRange [min, max] / zoomSteps / zoomDefault; minLv = trader level lock
  md_lpvo6: { name: '1–6倍可変スコープ「疾風」', short: '疾風', type: 'mod', slot: 'sight', fits: ['smg', 'rifle', 'dmr'], adsZoom: 3.75, zoomRange: [1, 6], zoomSteps: [1, 1.5, 2, 3, 4, 5, 6], zoomDefault: 1, spread: 0.96, ergo: -2, scope: true, model: 'scope', variant: 'hayate', w: 2, h: 1, price: 68000, minLv: 10, color: '#2b3034', desc: '近距離の等倍から中距離の6倍までを一本でこなす高級ショートスコープ。照準中にホイールで倍率を切り替えられる。' },
  md_12x: { name: '3–12倍可変スコープ「千里眼」', short: '千里眼', type: 'mod', slot: 'sight', fits: ['rifle', 'dmr'], adsZoom: 7.5, zoomRange: [3, 12], zoomSteps: [3, 4, 5, 6, 8, 10, 12], zoomDefault: 6, spread: 0.95, ergo: -4, scope: true, model: 'scope8', variant: 'senri', w: 2, h: 1, price: 112000, minLv: 16, color: '#23272b', desc: '大口径対物レンズを備えた狙撃用可変スコープ。3倍で索敵し、12倍まで寄せて遠距離の頭部を捉える。' },
  md_16x: { name: '4–16倍精密狙撃スコープ「星見」', short: '星見', type: 'mod', slot: 'sight', fits: ['dmr'], adsZoom: 10, zoomRange: [4, 16], zoomSteps: [4, 5, 6, 8, 10, 12, 14, 16], zoomDefault: 8, spread: 0.9, ergo: -8, scope: true, model: 'scope8', variant: 'hoshimi', w: 3, h: 1, price: 168000, minLv: 24, color: '#1f2326', desc: '精密射撃用の最高倍率スコープ。マークスマン・狙撃銃専用。視野は狭いが16倍の拡大で超遠距離の狙撃を可能にする。' },
  // thermal sights (src/thermal.js): white-hot image while scoped — living targets glow day and night
  md_th13: { name: '1–3倍サーマルサイト「狐火」', short: '狐火', type: 'mod', slot: 'sight', fits: ['smg', 'rifle', 'shotgun', 'dmr'], adsZoom: 1.875, zoomRange: [1, 3], zoomSteps: [1, 1.5, 2, 3], zoomDefault: 1, thermal: true, ergo: -4, scope: true, model: 'scope', variant: 'kitsune', w: 2, h: 1, price: 196000, minLv: 18, color: '#2c2a24', desc: '近距離向けの熱線映像サイト。覗くと人の体温が白く浮かび上がり、暗闇や藪・煙の向こうの敵も見つけやすい。照準中にホイールで1〜3倍。' },
  md_th28: { name: '2–8倍サーマルスコープ「熱眼」', short: '熱眼', type: 'mod', slot: 'sight', fits: ['rifle', 'dmr'], adsZoom: 5, zoomRange: [2, 8], zoomSteps: [2, 3, 4, 6, 8], zoomDefault: 3, thermal: true, ergo: -7, scope: true, model: 'scope6', variant: 'netsu', w: 2, h: 1, price: 285000, minLv: 26, color: '#28261f', desc: '冷却式センサーを積んだ長距離サーマルスコープ。昼夜を問わず遠方の熱源を白く捉え、倒れた敵の体温が冷えていく様子まで分かる。照準中にホイールで2〜8倍。' },
  md_supp9: { name: '9mmサプレッサー', short: 'Supp9', type: 'mod', slot: 'muzzle', caliber: '9x19', suppressed: true, recoil: 0.92, model: 'supp', w: 2, h: 1, price: 22000, color: '#2b2d30', desc: '発砲音を大きく抑える。敵に位置を悟られにくい。' },
  md_supp556: { name: '5.56mmサプレッサー', short: 'Supp556', type: 'mod', slot: 'muzzle', caliber: '5.56', suppressed: true, recoil: 0.9, model: 'supp', w: 2, h: 1, price: 38000, color: '#2b2d30', desc: '5.56mm用の消音器。' },
  md_supp762: { name: '7.62mmサプレッサー', short: 'Supp762', type: 'mod', slot: 'muzzle', caliber: '7.62', suppressed: true, recoil: 0.88, model: 'supp', w: 2, h: 1, price: 52000, color: '#2b2d30', desc: '7.62mm用の消音器。' },
  md_brake: { name: 'マズルブレーキ', short: 'Brake', type: 'mod', slot: 'muzzle', fits: ['smg', 'rifle', 'dmr'], recoil: 0.75, model: 'brake', w: 1, h: 1, price: 15000, color: '#3a3c3f', desc: '反動を大きく軽減する。発砲音はそのまま。' },
  md_vgrip: { name: 'バーティカルグリップ', short: 'VGrip', type: 'mod', slot: 'grip', fits: ['smg', 'rifle', 'shotgun', 'dmr'], recoilV: 0.8, recoilH: 1.03, spread: 0.95, ergo: -2, model: 'vgrip', w: 1, h: 1, price: 8500, color: '#2a2b2e', desc: '縦反動を大きく抑えるフォアグリップ。横ブレはわずかに増え、少し重い。' },
  md_agrip: { name: 'アングルグリップ', short: 'AGrip', type: 'mod', slot: 'grip', fits: ['smg', 'rifle', 'dmr'], recoilH: 0.8, recoilV: 0.97, spread: 0.92, ergo: 4, hip: 1.1, model: 'agrip', w: 1, h: 1, price: 12000, color: '#4a4436', desc: '横反動を大きく抑え、構えも速くなる傾斜グリップ。腰だめでは握りが浅く腰撃ち精度が落ちる。' },
  md_fg_basic: { name: '簡易フォアグリップ', short: 'Basic FG', type: 'mod', slot: 'grip', fits: ['smg', 'rifle', 'shotgun', 'dmr'], recoilV: 0.94, model: 'vgrip', variant: 'basic', w: 1, h: 1, price: 3500, color: '#3a3b3e', desc: '安価な樹脂製フォアグリップ。縦反動を少しだけ抑える。' },
  md_fg_half: { name: 'ハーフアングルグリップ', short: 'Half AG', type: 'mod', slot: 'grip', fits: ['smg', 'rifle', 'dmr'], recoilV: 0.92, recoilH: 0.9, ergo: 1, hip: 1.05, model: 'agrip', variant: 'half', w: 1, h: 1, price: 15000, minLv: 6, color: '#3f3c33', desc: '縦と横の反動をバランス良く抑える中間角度のグリップ。腰撃ちはわずかに落ちる。' },
  md_fg_heavy: { name: '重量フォアグリップ', short: 'Heavy FG', type: 'mod', slot: 'grip', fits: ['smg', 'rifle', 'shotgun', 'dmr'], recoilV: 0.72, stability: 2, ergo: -14, model: 'vgrip', variant: 'heavy', w: 1, h: 1, price: 24000, minLv: 10, color: '#232528', desc: '金属製の重いフォアグリップ。縦反動を極めて強く抑えるが、構えも取り回しも重くなる。' },
  md_fg_bipod: { name: '二脚内蔵フォアグリップ', short: 'Bipod', type: 'mod', slot: 'grip', fits: ['smg', 'rifle', 'dmr'], recoilV: 0.94, stability: 10, bipod: true, ergo: -8, model: 'vgrip', variant: 'bipod', w: 1, h: 2, price: 28000, minLv: 12, color: '#2b2e2a', desc: '脚を開ける二脚内蔵グリップ。照準が安定し、しゃがみ・伏せでは揺れと反動がさらに大きく減る。重く構えが遅い。' },
  md_pg_std: { name: '標準ピストルグリップ', short: 'Std PG', type: 'mod', slot: 'pgrip', fits: ['smg', 'rifle', 'shotgun', 'dmr'], ergo: 2, model: 'pg_std', w: 1, h: 1, price: 3000, color: '#2e2f31', desc: '安価な交換用グリップ。握りやすく、操作速度がわずかに上がる。' },
  md_pg_ergo: { name: '人間工学グリップ', short: 'Ergo PG', type: 'mod', slot: 'pgrip', fits: ['smg', 'rifle', 'shotgun', 'dmr'], ergo: 8, stability: -2, model: 'pg_ergo', w: 1, h: 1, price: 9000, minLv: 3, color: '#3b3a36', desc: '手の形に沿った人間工学グリップ。構えや持ち替えが速くなるが、照準の据わりは少し落ちる。' },
  md_pg_cqb: { name: 'アングルCQBグリップ', short: 'CQB PG', type: 'mod', slot: 'pgrip', fits: ['smg', 'rifle', 'shotgun', 'dmr'], hip: 0.85, ergo: 6, stability: -6, model: 'pg_cqb', w: 1, h: 1, price: 11000, minLv: 5, color: '#4a4436', desc: '角度を立てた近接戦闘用グリップ。腰撃ちと構えが速くなるが、覗いた時の揺れは増える。' },
  md_pg_rubber: { name: 'ラバーコートグリップ', short: 'Rubber PG', type: 'mod', slot: 'pgrip', fits: ['smg', 'rifle', 'shotgun', 'dmr'], stability: 8, recoilH: 0.88, ergo: -3, model: 'pg_rubber', w: 1, h: 1, price: 12000, minLv: 6, color: '#26282a', desc: 'ゴム被覆で滑らないグリップ。照準が安定し横ブレも減るが、やや太く操作が遅い。' },
  md_pg_heavy: { name: '重量グリップ', short: 'Heavy PG', type: 'mod', slot: 'pgrip', fits: ['smg', 'rifle', 'shotgun', 'dmr'], recoilV: 0.88, ergo: -8, model: 'pg_heavy', w: 1, h: 1, price: 14000, minLv: 8, color: '#202224', desc: '中に重りを仕込んだグリップ。縦反動を抑えるが、構えが遅くなる。' },
  md_pg_thumb: { name: 'サムレスト付き精密グリップ', short: 'Precision PG', type: 'mod', slot: 'pgrip', fits: ['smg', 'rifle', 'dmr'], stability: 12, recoilH: 0.92, ergo: -6, hip: 1.1, model: 'pg_thumb', w: 1, h: 1, price: 26000, minLv: 14, color: '#3a3428', desc: '親指を置ける棚の付いた精密射撃用グリップ。照準が大きく安定するが、腰だめや素早い操作には不向き。' },
  md_mag9p: { name: '拳銃用拡張マガジン', short: '+10', type: 'mod', slot: 'mag', fits: ['pistol'], magAdd: 10, model: 'extmag', w: 1, h: 1, price: 7000, color: '#3d4044', desc: '拳銃の装弾数を+10。' },
  md_mag9s: { name: 'SMG用50連マガジン', short: '+20', type: 'mod', slot: 'mag', fits: ['smg'], magAdd: 20, model: 'extmag', w: 1, h: 2, price: 16000, color: '#3d4044', desc: 'SMGの装弾数を+20。' },
  md_drum556: { name: '5.56mm 60連ドラム', short: 'Drum', type: 'mod', slot: 'mag', fits: ['rifle'], caliber: '5.56', magAdd: 30, recoil: 1.05, model: 'drum', w: 2, h: 2, price: 28000, color: '#35383b', desc: '装弾数+30。重く反動がわずかに増える。' },
  md_supp68: { name: '6.8mmサプレッサー', short: 'Supp68', type: 'mod', slot: 'muzzle', caliber: '6.8', suppressed: true, recoil: 0.85, spread: 0.95, model: 'supp', w: 2, h: 1, price: 140000, minLv: 25, color: '#3a3628', desc: 'M7用の大型消音器。発砲音を抑えつつ反動と弾のばらつきも軽減する。' },
  md_mag68_45: { name: 'M7 45連マガジン', short: '+20', type: 'mod', slot: 'mag', only: ['w_m7'], fits: ['rifle'], caliber: '6.8', magAdd: 20, ergo: -1, model: 'extmag', w: 1, h: 2, price: 120000, minLv: 25, color: '#4a4434', desc: 'M7専用の45連マガジン（標準25発→45発）。重さはほとんど変わらず、操作速度は−1だけ。' },
  md_mag762: { name: '7.62mm 拡張マガジン', short: '+10', type: 'mod', slot: 'mag', fits: ['dmr', 'rifle'], caliber: '7.62', magAdd: 10, model: 'extmag', w: 1, h: 2, price: 21000, color: '#3d4236', desc: '7.62mm武器（DMR・バトルライフル）の装弾数を+10。' },
  // ---- M7専用 最上級アタッチメント（至宝・各₵400万前後 / 商人 LL4・空中投下でまれに） ----
  md_m7_supp: { name: 'M7専用 統合サプレッサー「無音」', short: '無音', type: 'mod', slot: 'muzzle', only: ['w_m7'], fits: ['rifle'], caliber: '6.8', suppressed: true, recoil: 0.58, spread: 0.86, noiseMul: 0.4, dmgMul: 1.04, velMul: 1.05, ergo: 5, balance: 8, mesh: 'x_m7_supp', model: 'supp', w: 2, h: 1, price: 8400000, minLv: 30, rarity: 'legendary', color: '#3a3324', desc: 'M7専用に設計された統合消音器。発砲音は11m先でもう聞こえず、反動は4割以上消える。ガス圧を逃がさない構造で威力と弾速も伸び、付けたほうが銃が軽く振れる。【至宝】' },
  md_m7_optic: { name: 'M7専用 1–8倍可変スコープ「天眼」', short: '天眼', type: 'mod', slot: 'sight', only: ['w_m7'], fits: ['rifle'], adsZoom: 5, zoomRange: [1, 8], zoomSteps: [1, 1.5, 2, 3, 4, 6, 8], zoomDefault: 1, spread: 0.84, stability: 8, ergo: 6, balance: 6, autoZero: true, scope: true, mesh: 'x_m7_sight', model: 'scope', w: 2, h: 1, price: 8000000, minLv: 30, rarity: 'legendary', color: '#2e2a20', desc: 'M7専用の射撃統制スコープ。覗いている先までの距離を測り、弾の落ちを自動で補正するので、照準の高さを変えずに当てられる。等倍から8倍まで切り替えても揺れはほとんど出ない。照準中にホイールで倍率変更。【至宝】' },
  md_m7_grip: { name: 'M7専用 制振フォアグリップ「鎮」', short: '鎮', type: 'mod', slot: 'grip', only: ['w_m7'], fits: ['rifle'], recoilV: 0.52, recoilH: 0.6, spread: 0.9, stability: 12, hip: 0.7, ergo: 14, balance: 18, mesh: 'x_m7_grip', model: 'vgrip', w: 1, h: 1, price: 7600000, minLv: 30, rarity: 'legendary', color: '#2e2a20', desc: 'M7専用の制振フォアグリップ。内部の錘が跳ね上がりと横ブレを打ち消し、縦の反動はほぼ半分になる。握るだけで銃口が目標に吸い付き、腰撃ちも構えも速い。【至宝】' },
  md_m7_pg: { name: 'M7専用 精密グリップ「掌」', short: '掌', type: 'mod', slot: 'pgrip', only: ['w_m7'], fits: ['rifle'], stability: 16, recoilV: 0.82, recoilH: 0.72, hip: 0.68, ergo: 18, balance: 8, reloadMul: 0.88, mesh: 'x_m7_pg', model: 'pg_thumb', w: 1, h: 1, price: 7200000, minLv: 30, rarity: 'legendary', color: '#3a3324', desc: 'M7専用の精密ピストルグリップ。掌の形に合わせて削り出してあり、照準・反動・腰撃ち・構え・装填のすべてが一段速く正確になる。【至宝】' },
  md_m7_stock: { name: 'M7専用 可変ストック「盤石」', short: '盤石', type: 'mod', slot: 'stock', only: ['w_m7'], fits: ['rifle'], recoil: 0.58, spread: 0.92, stability: 24, holdAdd: 3, hip: 0.62, ergo: 24, balance: 10, mesh: 'x_m7_stock', model: 'stk_adj', w: 2, h: 1, price: 8000000, minLv: 30, rarity: 'legendary', color: '#3a3324', desc: 'M7専用の可変衝撃吸収ストック。撃っても肩がほとんど動かず、照準は据え付けたように止まる。骨組みだけのストックより軽く、折りたたむより速く構えられる。【至宝】' },
  md_mrad_supp: { name: 'MRAD専用 長銃身消音器「寂」', short: '寂', type: 'mod', slot: 'muzzle', only: ['w_mrad'], fits: ['dmr'], caliber: '8.4', suppressed: true, recoil: 0.56, spread: 0.84, noiseMul: 0.4, dmgMul: 1.04, velMul: 1.05, ergo: 4, balance: 8, mesh: 'x_mrad_supp', model: 'supp', w: 2, h: 1, price: 7800000, minLv: 30, rarity: 'legendary', color: '#3a2024', desc: 'MRAD専用の長尺消音器。.338の轟音が11m先で消え、反動は4割以上減る。弾速と威力もわずかに伸びる。どこから撃たれたのか、相手には最後まで分からない。【至宝】' },
  md_mrad_optic: { name: 'MRAD専用 3–25倍精密スコープ「千里眼」', short: '千里眼', type: 'mod', slot: 'sight', only: ['w_mrad'], fits: ['dmr'], adsZoom: 12, zoomRange: [3, 25], zoomSteps: [3, 4, 6, 8, 10, 12, 16, 20, 25], zoomDefault: 8, spread: 0.8, stability: 10, holdAdd: 2, ergo: 6, balance: 6, autoZero: true, scope: true, mesh: 'x_mrad_sight', model: 'scope8', w: 3, h: 1, price: 8400000, minLv: 30, rarity: 'legendary', color: '#2e1a1c', desc: 'MRAD専用の超長距離スコープ。目標までの距離を測り、弾の落ちを自動で補正するので、どの距離でも照準の中心に当たる。3倍から25倍まで切り替えても像は揺れない。照準中にホイールで倍率変更。【至宝】' },
  md_mrad_grip: { name: 'MRAD専用 精密二脚グリップ「楔」', short: '楔', type: 'mod', slot: 'grip', only: ['w_mrad'], fits: ['dmr'], recoilV: 0.54, recoilH: 0.64, spread: 0.9, stability: 16, hip: 0.7, bipod: true, ergo: 12, balance: 18, mesh: 'x_mrad_grip', model: 'vgrip', variant: 'bipod', w: 1, h: 2, price: 7400000, minLv: 30, rarity: 'legendary', color: '#2e1a1c', desc: 'MRAD専用の二脚内蔵グリップ。撃った衝撃を脚と錘で逃がし、立ったままでも銃口がほとんど跳ねない。しゃがみ・伏せではさらに安定する。二脚の重さはまったく感じない。【至宝】' },
  md_mrad_pg: { name: 'MRAD専用 精密グリップ「掌握」', short: '掌握', type: 'mod', slot: 'pgrip', only: ['w_mrad'], fits: ['dmr'], stability: 16, recoilV: 0.82, recoilH: 0.74, hip: 0.68, ergo: 18, balance: 8, reloadMul: 0.88, mesh: 'x_mrad_pg', model: 'pg_thumb', w: 1, h: 1, price: 7000000, minLv: 30, rarity: 'legendary', color: '#3a2024', desc: 'MRAD専用の精密ピストルグリップ。引き金を引く指だけが動くように握りを固定し、照準・反動・構え・装填のすべてを引き上げる。【至宝】' },
  md_mrad_stock: { name: 'MRAD専用 衝撃吸収ストック「岩」', short: '岩', type: 'mod', slot: 'stock', only: ['w_mrad'], fits: ['dmr'], recoil: 0.56, spread: 0.92, stability: 26, holdAdd: 4, hip: 0.62, ergo: 22, balance: 10, mesh: 'x_mrad_stock', model: 'stk_heavy', variant: 'mono', w: 3, h: 1, price: 8000000, minLv: 30, rarity: 'legendary', color: '#3a2024', desc: 'MRAD専用の衝撃吸収ストック。.338の反動が半分近くまで減り、岩に据えたように照準が止まる。息も長く止めていられるのに、構えるのは軽量ストックより速い。【至宝】' },
  // 紅蜂 (w_kb) dedicated parts: glbPart = mesh node inside smg_kb.glb (weapons.js mountModMeshes)
  md_kb_supp: { name: '紅蜂専用 一体型サプレッサー「羽音」', short: '羽音', type: 'mod', slot: 'muzzle', only: ['w_kb'], fits: ['smg'], caliber: '4.7', suppressed: true, recoil: 0.62, spread: 0.86, noiseMul: 0.38, dmgMul: 1.05, velMul: 1.05, ergo: 4, balance: 6, mesh: 'x_kb_supp', model: 'supp', glbPart: 'x_supp', w: 2, h: 1, price: 7200000, minLv: 30, rarity: 'legendary', color: '#3a2226', desc: '紅蜂専用の一体型消音器。羽音ほどの発砲音は11m先でもう聞こえない。反動は4割近く減り、威力と弾速も伸びる。【至宝】' },
  md_kb_optic: { name: '紅蜂専用 1–3倍可変サイト「複眼」', short: '複眼', type: 'mod', slot: 'sight', only: ['w_kb'], fits: ['smg'], adsZoom: 1.875, zoomRange: [1, 3], zoomSteps: [1, 1.5, 2, 3], zoomDefault: 1, spread: 0.86, stability: 10, ergo: 6, balance: 4, autoZero: true, scope: true, mesh: 'x_kb_sight', model: 'scope', w: 2, h: 1, price: 7600000, minLv: 30, rarity: 'legendary', color: '#2e1a1c', desc: '紅蜂専用の可変倍率サイト。目標までの距離を測って弾の落ちを自動で補正するので、等倍の近接戦から3倍の中距離まで、照準の中心にそのまま当たる。照準中にホイールで倍率変更。【至宝】' },
  md_kb_tac: { name: '紅蜂専用 レーザー＆ライト複合「毒針」', short: '毒針', type: 'mod', slot: 'tactical', only: ['w_kb'], fits: ['smg'], hip: 0.34, laser: true, light: true, stability: 10, ergo: 10, balance: 5, mesh: 'x_kb_tac', model: 'combo', glbPart: 'x_tac', w: 1, h: 1, price: 6800000, minLv: 30, rarity: 'legendary', color: '#3a2226', desc: '紅蜂専用のレーザー・ライト一体型ユニット。腰だめでも狙った所に弾が集まり、覗かずに撃ち勝てる。構えも速くなる。[T]でライト点灯。【至宝】' },
  md_kb_stock: { name: '紅蜂専用 衝撃吸収バットストック「腹節」', short: '腹節', type: 'mod', slot: 'stock', only: ['w_kb'], fits: ['smg'], recoil: 0.62, stability: 22, holdAdd: 2, hip: 0.64, ergo: 12, balance: 8, mesh: 'x_kb_stock', model: 'stk_fixed', variant: 'pad', glbPart: 'x_stock', w: 2, h: 1, price: 7400000, minLv: 30, rarity: 'legendary', color: '#3a2226', desc: '紅蜂専用の延長バットストック。ゲルパッドが反動を吸い込み、毎分900発で撃ち続けても照準が動かない。重さはまったく感じない。【至宝】' },
  md_kb_mag: { name: '紅蜂専用 80連マガジン「蜂群」', short: '蜂群', type: 'mod', slot: 'mag', only: ['w_kb'], fits: ['smg'], caliber: '4.7', magAdd: 30, reloadMul: 0.86, ergo: 3, mesh: 'x_kb_mag', model: 'extmag', glbPart: 'x_mag', w: 2, h: 1, price: 7000000, minLv: 30, rarity: 'legendary', color: '#3a2226', desc: '紅蜂専用の延長型トップマガジン。弾を二層に重ねて80発を収め、引き抜いて差し込むまでの動きも短い。それでも標準より軽く振れる。【至宝】' },
  md_supp84: { name: '.338サプレッサー', short: 'Supp84', type: 'mod', slot: 'muzzle', caliber: '8.4', suppressed: true, recoil: 0.86, model: 'supp', w: 2, h: 1, price: 68000, color: '#2b2d30', desc: '.338狙撃銃用の大型消音器。' },
  md_mag762_20: { name: '7.62mm 大容量マガジン', short: '+20', type: 'mod', slot: 'mag', fits: ['dmr', 'rifle'], caliber: '7.62', magAdd: 20, ergo: -3, model: 'extmag', w: 1, h: 2, price: 46000, minLv: 12, color: '#3a3f33', desc: '7.62mm武器（DMR・バトルライフル）の装弾数を+20。拡張マガジンより重く、取り回しがわずかに落ちる。' },
  md_tube: { name: '散弾銃用延長チューブ', short: '+3', type: 'mod', slot: 'mag', fits: ['shotgun'], magAdd: 3, model: 'tube', w: 2, h: 1, price: 9000, color: '#3a3c3f', desc: '散弾銃の装弾数を+3。' },
  ...ATTACH_EXTRA,   // attach-extra.js
  ...BARREL_ITEMS,   // barrels.js: br_<weapon>_s / _l / _m|_f

  // ---------------- tactical rigs (container worn on the chest; searched first for ammo) ----------------
  rig_belt: { name: 'ベルトポーチ', short: '腰ポーチ', type: 'rig', gw: 4, gh: 1, pouches: [[0, 0, 1, 1], [1, 0, 1, 1], [2, 0, 2, 1]], w: 2, h: 1, price: 6500, color: '#57503f', desc: '腰に巻く小型ポーチ（1×1 ×2・2×1）。弾薬や医薬品をすぐ取り出せる。' },
  rig_chest: { name: 'チェストリグ', short: '胸リグ', type: 'rig', gw: 4, gh: 2, pouches: [[0, 0, 1, 2], [1, 0, 1, 2], [2, 0, 1, 2], [3, 0, 1, 2]], w: 2, h: 1, price: 17000, color: '#4d5540', desc: '胸部に装着するマガジンポーチ4連（1×2 ×4）。' },
  rig_tac: { name: 'タクティカルリグ', short: '戦術リグ', type: 'rig', gw: 6, gh: 3, pouches: [[0, 0, 1, 3], [1, 0, 1, 3], [2, 0, 1, 3], [3, 0, 1, 3], [4, 0, 2, 2]], w: 2, h: 1, price: 34000, color: '#3f4a3e', desc: '縦長ポーチ4つと汎用ポーチ1つの戦術リグ（1×3 ×4・2×2）。計16マス。' },
  rig_armored: { retired: true, name: 'アーマードリグ', short: '防弾リグ', type: 'rig', gw: 4, gh: 2, pouches: [[0, 0, 2, 2], [2, 0, 1, 2], [3, 0, 1, 2]], w: 2, h: 1, price: 68000, armorClass: 3, maxDur: 45, speed: -0.03, color: '#3a3f38', desc: '防弾プレート入りのリグ。ボディアーマー未装着時は胸部・腹部を防護する。' },
  // look = icon variant (harness / panel / vest). Armored rigs protect thorax/stomach (and apply speed) only when no body armor is worn.
  rig_harness: { name: '軽量チェストハーネス「燕巣」', short: '燕巣', type: 'rig', gw: 6, gh: 1, pouches: [[0, 0, 2, 1], [2, 0, 2, 1], [4, 0, 2, 1]], w: 2, h: 1, price: 11000, look: 'harness', color: '#5c5a48', desc: '細いストラップに小型ポーチを並べた軽量ハーネス（2×1 ×3）。計6マスで、高さ1マスの物しか入らない。' },
  rig_panel: { name: 'スクエアパネルリグ「升」', short: '升', type: 'rig', gw: 3, gh: 3, pouches: [[0, 0, 2, 2], [2, 0, 1, 3], [0, 2, 2, 1]], w: 2, h: 1, price: 22000, look: 'panel', color: '#4a4e44', desc: '正方形の収納パネル。2×2の大きな物もリグに収められる。' },
  rig_assault: { name: '大容量アサルトリグ「百足」', short: '百足', type: 'rig', gw: 6, gh: 4, pouches: [[0, 0, 2, 2], [0, 2, 2, 2], [2, 0, 1, 4], [3, 0, 1, 4], [4, 0, 1, 4], [5, 0, 1, 4]], w: 2, h: 1, price: 52000, color: '#504a3a', desc: '2×2の汎用ポーチ2つと1×4のロングポーチ4本を並べた大容量リグ。計24マス。' },
  rig_raider: { name: '突撃チェストリグ「蜂巣」', short: '蜂巣', type: 'rig', gw: 6, gh: 4, pouches: [[0, 0, 1, 3], [1, 0, 1, 3], [2, 0, 1, 3], [3, 0, 1, 3], [0, 3, 2, 1], [2, 3, 2, 1], [4, 0, 2, 2], [4, 2, 2, 2]], w: 2, h: 1, price: 46000, color: '#4b4f3b', desc: '1×3ポーチ4本・2×2ポーチ2つ・2×1の横ポーチ2つを組み合わせた突撃リグ。計24マス。' },
  rig_spider: { name: '大型レイドリグ「女郎蜘蛛」', short: '女郎蜘蛛', type: 'rig', gw: 6, gh: 5, pouches: [[0, 0, 2, 2], [2, 0, 1, 2], [3, 0, 1, 2], [4, 0, 2, 2], [0, 2, 1, 3], [1, 2, 1, 3], [2, 2, 1, 3], [3, 2, 1, 3], [4, 2, 1, 3], [5, 2, 1, 3]], w: 2, h: 1, price: 96000, minLv: 14, color: '#3f3a30', desc: '2×2ポーチ2つ・1×2ポーチ2つ・1×3ポーチ6本を備えた最大級のリグ。計30マス。' },
  rig_light: { retired: true, name: '軽装甲チェストリグ「網代」', short: '網代', type: 'rig', gw: 5, gh: 1, pouches: [[0, 0, 2, 1], [2, 0, 1, 1], [3, 0, 2, 1]], w: 2, h: 1, price: 26000, armorClass: 2, maxDur: 32, look: 'vest', color: '#556050', desc: 'ソフトパネルを仕込んだ軽量リグ。ボディアーマー未装着時は拳銃弾程度を防ぐ。' },
  rig_bulwark: { retired: true, name: '重装甲リグ「亀甲」', short: '亀甲', type: 'rig', gw: 6, gh: 4, pouches: [[0, 0, 2, 2], [0, 2, 2, 2], [2, 1, 1, 3], [3, 1, 1, 3], [4, 1, 1, 3], [5, 1, 1, 3]], w: 2, h: 1, price: 128000, armorClass: 4, maxDur: 55, speed: -0.07, minLv: 18, color: '#33372e', desc: 'セラミックプレートに2×2ポーチ2つと1×3ポーチ4本（計20マス）を一体化した重装甲リグ。ボディアーマー未装着時は胸部・腹部をクラス4で防護するが、動きは重くなる。' },

  // ---------------- meds ----------------
  m_band: { name: '包帯', short: '包帯', type: 'med', w: 1, h: 1, uses: 1, price: 2500, heal: 0, stopBleed: true, useTime: 2.2, color: '#d8d2c0', desc: '出血を止める。[4]' },
  m_kit: { name: '応急キット', short: '応急', type: 'med', w: 2, h: 1, uses: 895, price: 14000, heal: 895, stopBleed: true, useTime: 3.2, color: '#b03a3a', desc: '体力を回復し出血を止める（総回復量200）。[5]' },
  m_surg: { name: '外科キット', short: '外科', type: 'med', w: 2, h: 1, uses: 4, price: 30000, restore: true, useTime: 7.5, color: '#3a7ab0', desc: '手足の骨折を治す（4回）。[6]' },
  m_surg2: { name: '高度外科キット「白衣」', short: '白衣', type: 'med', w: 2, h: 1, uses: 7, price: 120000, minLv: 12, restore: true, stopBleed: true, painkiller: 90, useTime: 4.5, color: '#d8dde2', desc: '野戦病院仕様の上位外科キット。骨折の治療（7回）と止血、さらに90秒の鎮痛まで一度にこなす。処置も外科キットより速い。体力の回復は医療キットで。[6]' },
  m_kit2: { name: '大型医療キット「千寿」', short: '千寿', type: 'med', w: 2, h: 1, uses: 1989, price: 46000, minLv: 6, heal: 1989, stopBleed: true, useTime: 4.0, color: '#8e2a2a', desc: '体力を回復し出血を止める大型の医療キット（総回復量445）。応急キットの2倍以上の容量。[5]' },
  m_pain: { name: '鎮痛剤', short: '鎮痛', type: 'med', w: 1, h: 1, uses: 4, price: 6000, painkiller: 180, useTime: 1.6, color: '#d0b040', desc: '3分間（180秒）、負傷による手ブレ・鈍足を抑える。[7]' },
  // stimulants / debuff clearing drugs (timed effects: src/med-fx.js). fxText = effect line for tooltip / trader.
  m_gel: { name: '糖質ジェル「一息」', short: '一息', type: 'med', w: 1, h: 1, uses: 2, price: 3800, useTime: 1.2, sfx: 'gel', fx: { stamina: 50, stim: { t: 20, regen: 1.5, drain: 1 } }, fxText: 'スタミナ+50・20秒 回復速度×1.5', fxTag: 'STAM +50', color: '#e0a040', desc: '吸い口付きパウチの速効性糖質ジェル。息が上がった時に一口でスタミナを持ち直す（2回分）。[8]' },
  m_stim: { name: '持久注射「疾風」', short: '疾風', type: 'med', w: 1, h: 1, uses: 1, price: 23000, useTime: 1.0, sfx: 'injector', fx: { stamina: 100, stim: { t: 60, regen: 2, drain: 0.5 } }, fxText: 'スタミナ全快・60秒 回復速度×2／疾走消費−50%', fxTag: 'STAM 全快 · 60s', color: '#3fae6a', desc: '太腿に押し当てて打つ自動注射器。スタミナを即座に全快させ、1分間は息切れしにくくなる。[8]' },
  m_stim2: { name: '強化持久剤「迅雷」', short: '迅雷', type: 'med', w: 1, h: 1, uses: 1, price: 68000, minLv: 8, useTime: 1.2, sfx: 'injector', fx: { stamina: 100, stim: { t: 150, regen: 3, drain: 0.25 } }, fxText: 'スタミナ全快・150秒 回復速度×3／疾走消費−75%', fxTag: 'STAM 全快 · 150s', color: '#e0662a', desc: '軍用の強化型持久剤。2分半ほぼ無尽蔵に走れ、効果が切れた後の反動もない。[8]' },
  m_clear: { name: '感覚回復点鼻薬「澄」', short: '澄', type: 'med', w: 1, h: 1, uses: 2, price: 8200, useTime: 0.9, sfx: 'nasal', fx: { cleanse: 'sensory', immune: 20 }, fxText: '閃光・耳鳴り・手の震え・倦怠・怯みを解除／20秒 感覚異常耐性', fxTag: '感覚異常解除 · 耐性20s', color: '#4ab0d0', desc: '鼻腔から吸収させる神経安定剤。閃光による眩み・耳鳴り・震え・倦怠をすぐに消し、しばらく再発を防ぐ（2回分）。[9]' },
  m_light: { name: '装備軽量化剤「羽衣」', short: '羽衣', type: 'med', w: 1, h: 1, uses: 1, price: 84000, minLv: 10, useTime: 1.4, sfx: 'injector', fx: { unburden: 180, stamina: 20 }, fxText: '180秒 アーマー・リグ・バックパックによる移動速度低下を無効（スタミナ +20）', fxTag: '装備負荷無効 180s', color: '#5fb0a8', desc: '筋出力を一時的に底上げする注射。重装備でも身軽に動けるようになる。' },
  m_clear2: { name: '万能解除注射「白紙」', short: '白紙', type: 'med', w: 1, h: 1, uses: 3, price: 112000, minLv: 12, useTime: 1.6, sfx: 'injector', fx: { cleanse: 'all', immune: 60, numb: 90 }, fxText: '全状態異常を解除（出血・感覚異常・副作用）／90秒 骨折の影響を抑制／60秒 全状態異常耐性', fxTag: '全解除 · 耐性60s', color: '#9a6ad8', desc: '研究施設由来の多成分注射。出血も眩みも副作用もまとめて「白紙」に戻し、1分間あらゆる状態異常を受け付けない（3回分）。[9]' },

  // ---- 紫・金の医薬品（下位互換 → 上位互換のライン）----
  // 止血: 包帯(灰) → 圧迫止血帯「結」(紫) → 再生ドレッシング「金繕」(金)
  m_band2: { name: '圧迫止血帯「結」', short: '止血帯', type: 'med', w: 1, h: 1, uses: 4, price: 38000, minLv: 5, stopBleed: true, bandHeal: 67, useTime: 1.2, color: '#a873e0', fxText: '止血時に体力+15', desc: '包帯の上位互換。強く締めて素早く止血し、4回使える。止血のたびに体力も少し戻る。[4]' },
  m_band3: { name: '再生ドレッシング「金繕」', short: '金繕', type: 'med', w: 1, h: 1, uses: 8, price: 72000, minLv: 12, stopBleed: true, bandHeal: 156, useTime: 0.8, color: '#e8c03a', fxText: '止血時に体力+35', desc: '包帯の上位互換。傷口に貼るだけで止血と組織再生を促す金糸入りの被覆材。8回使え、処置は一瞬。[4]' },
  // 回復: 応急キット(緑) → 大型医療キット「千寿」(紫) → 戦術医療キット「不死鳥」(金)
  m_kit3: { name: '戦術医療キット「不死鳥」', short: '不死鳥', type: 'med', w: 2, h: 1, uses: 4470, price: 110000, minLv: 14, heal: 4470, stopBleed: true, restore: true, autoPain: 90, useTime: 3.0, color: '#e8c03a', desc: '応急キットの上位互換。総回復量1000、処置も速く、止血に加えて骨折まで治す。[5]' },
  // 外科: 外科キット(青) → 外科キット「鉗子」(紫) → 高度外科キット「白衣」(金)
  m_surg3: { name: '外科キット「鉗子」', short: '鉗子', type: 'med', w: 2, h: 1, uses: 5, price: 46000, minLv: 8, restore: true, stopBleed: true, useTime: 6.0, color: '#a873e0', desc: '外科キットの上位互換。骨折の治療（5回）に止血も加わり、処置も速い。[6]' },
  // 鎮痛: 鎮痛剤(灰) → 強力鎮痛剤「無痛」(紫) → 鎮痛アンプル「鎮魂」(金)
  m_pain2: { name: '強力鎮痛剤「無痛」', short: '無痛', type: 'med', w: 1, h: 1, uses: 6, price: 40000, minLv: 6, painkiller: 420, useTime: 1.2, color: '#a873e0', desc: '鎮痛剤の上位互換。7分間（420秒）、負傷による手ブレ・鈍足を抑える。6回分。[7]' },
  m_pain3: { name: '鎮痛アンプル「鎮魂」', short: '鎮魂', type: 'med', w: 1, h: 1, uses: 8, price: 75000, minLv: 12, painkiller: 900, stopBleed: true, useTime: 0.8, color: '#e8c03a', desc: '鎮痛剤の上位互換。15分間（900秒）痛みを遮断し、同時に止血もする。8回分。[7]' },
  // 持久: 糖質ジェル(灰) → 持久注射「疾風」(青) → 持久注射「烈風」(紫) → 強化持久剤「迅雷」(金)
  m_stim3: { name: '持久注射「烈風」', short: '烈風', type: 'med', w: 1, h: 1, uses: 1, price: 42000, minLv: 6, useTime: 1.1, sfx: 'injector', fx: { stamina: 100, stim: { t: 100, regen: 2.5, drain: 0.35 } }, fxText: 'スタミナ全快・100秒 回復速度×2.5／疾走消費−65%', fxTag: 'STAM 全快 · 100s', color: '#a873e0', desc: '「疾風」の上位互換。効果時間と回復速度が伸びた改良型の自動注射器。[8]' },
  // 感覚解除: 点鼻薬「澄」(灰) → 点鼻薬「澄・改」(紫) → 万能解除注射「白紙」(金)
  m_clear3: { name: '感覚回復点鼻薬「澄・改」', short: '澄改', type: 'med', w: 1, h: 1, uses: 2, price: 40000, minLv: 6, useTime: 0.7, sfx: 'nasal', fx: { cleanse: 'sensory', immune: 60 }, fxText: '閃光・耳鳴り・手の震え・倦怠・怯みを解除／60秒 感覚異常耐性', fxTag: '感覚異常解除 · 耐性60s', color: '#a873e0', desc: '「澄」の上位互換。より素早く効き、耐性は3倍の1分間続く。[9]' },

  // ---------------- throwables (type 'throwable'; carried in rig/pockets/bag, thrown with [G], cycled with [H]) ----------------
  // kind: frag | smoke | flash | knife. fuse = seconds after the pin is pulled (frag/flash) or after release (smoke).
  t_frag: { name: '破片手榴弾 RG-7「柘榴」', short: '柘榴', type: 'throwable', kind: 'frag', w: 1, h: 1, price: 9800, fuse: 3.5, blast: 120, blastR: 6.5, fragR: 20, fragDmg: 28, fragPen: 18, color: '#4d5636', desc: '炸裂時に爆風と破片を撒き散らす破片手榴弾。信管は約3.5秒。[G]長押しで安全ピンを抜いて狙い、離して投擲（右クリック併用で下手投げ）。遮蔽物は破片を防ぐ。' },
  t_smoke: { name: '発煙弾 SM-3「霞」', short: '霞', type: 'throwable', kind: 'smoke', w: 1, h: 1, price: 6200, fuse: 1.4, smokeDur: 20, smokeR: 5.5, color: '#7c8478', desc: '投げてから約1.4秒で煙を噴き出し、約20秒間、濃い煙幕を張る。煙の向こうは敵からも見えず、撃たれない。' },
  t_flash: { name: '閃光弾 FB-1「白夜」', short: '白夜', type: 'throwable', kind: 'flash', w: 1, h: 1, price: 7600, fuse: 1.8, flashR: 22, color: '#2e3134', desc: '強烈な閃光と爆音で、炸裂した方を向いている敵の視界を数秒奪う。目視していると自分も眩む。' },
  t_knife: { name: '投げナイフ「燕」', short: '燕', type: 'throwable', kind: 'knife', w: 1, h: 1, stack: 8, price: 2400, dmg: 64, pen: 20, color: '#5a5e62', desc: 'バランス調整された投擲用ナイフ（最大8本スタック）。ほぼ直線で飛び、命中すれば重傷。地面や壁に残ったナイフは[F]で回収できる。' },

  // ---------------- valuables / barter loot ----------------
  l_bolts: { name: 'ネジの束', type: 'loot', w: 1, h: 1, price: 2600, color: '#7d7a70', desc: '' },
  l_wire: { name: '銅線ロール', type: 'loot', w: 1, h: 1, price: 4200, color: '#b06a3a', desc: '' },
  l_fuse: { name: '電気ヒューズ', type: 'loot', w: 1, h: 1, price: 3800, color: '#c9c3a0', desc: '' },
  l_tape: { name: 'ダクトテープ', type: 'loot', w: 1, h: 1, price: 6200, color: '#8a8f94', desc: '' },
  l_circuit: { name: '回路基板', type: 'loot', w: 1, h: 1, price: 12500, color: '#3b7a3b', desc: '' },
  l_lens: { name: '光学レンズ', type: 'loot', w: 1, h: 1, price: 24000, color: '#6aa0c0', desc: '' },
  l_chain: { name: '金のネックレス', type: 'loot', w: 1, h: 1, price: 29000, color: '#d9b440', desc: '' },
  l_hdd: { name: '暗号化ドライブ', type: 'loot', w: 1, h: 1, price: 41000, color: '#40464f', desc: '' },
  l_watch: { name: '金の懐中時計', type: 'loot', w: 1, h: 1, price: 58000, color: '#e0c050', desc: '' },
  l_docs: { name: '機密文書ファイル', type: 'loot', w: 1, h: 1, price: 72000, color: '#c0a070', desc: '' },
  l_cig: { name: '煙草のカートン', type: 'loot', w: 1, h: 2, price: 9500, color: '#c04a3a', desc: '' },
  l_whiskey: { name: '高級ウイスキー', type: 'loot', w: 1, h: 2, price: 33000, color: '#a0602a', desc: '' },
  l_tools: { name: '工具セット', type: 'loot', w: 2, h: 1, price: 15500, color: '#a03030', desc: '' },
  l_paint: { name: '油彩画「灰の聖母」', type: 'loot', w: 3, h: 3, price: 10000000, rarity: 4, bulky: true, color: '#7a5a2e', desc: '戦前の美術館から消えた名画。重くかさばるが、とんでもない値が付く。' },
  l_diamond: { name: 'ダイヤモンド「紅涙」', short: 'ダイヤ', type: 'loot', w: 1, h: 1, price: 340000000, rarity: 5, color: '#e8323c', desc: '拳ほどの原石から削り出された大粒のダイヤ。1マスに収まる至宝で、見つかればそれだけで一財産になる。' },
  l_scroll: { name: '古い掛け軸', type: 'loot', w: 2, h: 3, price: 9000000, rarity: 4, bulky: true, color: '#8a7a52', desc: '名のある絵師の掛け軸。丸めても場所を取る。' },
  l_statue: { name: '黄金の仏像', type: 'loot', w: 3, h: 3, price: 12000000, rarity: 4, bulky: true, color: '#c9a23a', desc: '寺から持ち出された金の像。両手で抱えるほど大きい。' },
  l_gpu: { name: '演算カード', type: 'loot', w: 2, h: 1, price: 250000, color: '#2a3a2a', desc: '' },
  l_scanner: { name: '医療用スキャナー', type: 'loot', w: 2, h: 1, price: 94000, color: '#e0e6ea', desc: '' },
  l_battery: { name: '車載バッテリー', type: 'loot', w: 2, h: 2, price: 19000, color: '#2a2a2a', desc: '' },
  l_fuel: { name: '燃料缶', type: 'loot', w: 2, h: 2, price: 23000, color: '#b02a2a', desc: '' },
  l_radio: { name: '軍用無線機', type: 'loot', w: 2, h: 2, price: 47000, color: '#4a5a3a', desc: '' },
  // ---- valuables & materials added 2026-12 (各レアリティに分散)
  l_turbo: { name: 'ターボチャージャー', type: 'loot', w: 2, h: 2, price: 120000, color: '#8f969c', desc: '競技車両の過給機。第5ガレージに眠っていた部品。' },
  l_ecu: { name: '車両制御ユニット', type: 'loot', w: 2, h: 1, price: 80000, color: '#30343a', desc: 'エンジンを司る制御装置。動く車が貴重な灰域では高値がつく。' },
  l_carbatt: { name: '高性能車両バッテリー', type: 'loot', w: 2, h: 2, price: 48000, color: '#1f4a7a', desc: '大容量のリチウム電池モジュール。' },
  l_catalyst: { name: '触媒コンバーター', type: 'loot', w: 2, h: 1, price: 150000, color: '#a8a296', desc: '中の貴金属を目当てに取引される。' },
  l_caliper: { name: '精密測定器セット', type: 'loot', w: 2, h: 1, price: 100000, color: '#7a2a2a', desc: '校正済みのマイクロメーターと測定器。発電所の工具庫の備品。' },
  l_plc: { name: '産業用制御基板', type: 'loot', w: 1, h: 1, price: 48000, color: '#1e6a52', desc: '発電設備を動かす予備の制御基板。' },
  l_servo: { name: '産業用サーボモーター', type: 'loot', w: 2, h: 1, price: 80000, color: '#c8742a', desc: '工作機械用の高精度モーター。' },
  l_carbide: { name: '超硬切削工具', type: 'loot', w: 1, h: 1, price: 30000, color: '#c0a848', desc: '硬い合金も削れる刃の一式。' },
  l_gyro: { name: '船舶用ジャイロコンパス', type: 'loot', w: 2, h: 2, price: 220000, color: '#b08a40', desc: '大型船の針路を示す装置。艇庫の奥に保管されていた。' },
  l_sonar: { name: '魚群探知ソナー', type: 'loot', w: 2, h: 1, price: 90000, color: '#2a5a6a', desc: '水中の地形も映せる探知機。' },
  l_chrono: { name: 'マリンクロノメーター', type: 'loot', w: 1, h: 1, price: 180000, color: '#d0b060', desc: '航海で経度を測るための精密時計。' },
  l_vhf: { name: '船舶用無線機', type: 'loot', w: 1, h: 2, price: 45000, color: '#d8702a', desc: '防水の船舶無線。水上の運び屋が欲しがる。' },
  l_matches: { name: 'マッチ箱', type: 'loot', w: 1, h: 1, price: 1800, color: '#c8402a', desc: '湿気っていない貴重なマッチ。火種はいつでも需要がある。' },
  l_candle: { name: 'ロウソクの束', type: 'loot', w: 1, h: 1, price: 1500, color: '#e8e0c8', desc: '停電続きの区画では明かりの代わりに重宝される。' },
  l_soap: { name: '固形石鹸', type: 'loot', w: 1, h: 1, price: 2200, color: '#9ac8c0', desc: '未開封の石鹸。衛生用品は配給でもめったに回ってこない。' },
  l_pliers: { name: 'ペンチ', type: 'loot', w: 1, h: 1, price: 5400, color: '#b03a30', desc: '錆の少ない良品のペンチ。工具屋が買い取る。' },
  l_plug: { name: '点火プラグ', type: 'loot', w: 1, h: 1, price: 4800, color: '#c9c3b0', desc: '発電機や車の修理に使う点火プラグ。' },
  l_cord: { name: '延長コード', type: 'loot', w: 2, h: 1, price: 7600, color: '#e0e0d8', desc: 'まだ使える延長コード。束ねてもかさばる。' },
  l_drill: { name: '電動ドリル', type: 'loot', w: 2, h: 1, price: 16500, color: '#d8a020', desc: '充電式の電動ドリル。バッテリーは弱っているが動く。' },
  l_coffee: { name: 'インスタントコーヒー', type: 'loot', w: 1, h: 1, price: 11000, color: '#5a3a24', desc: '大瓶のインスタントコーヒー。眠れない夜の必需品。' },
  l_ram: { name: 'メモリモジュール', type: 'loot', w: 1, h: 1, price: 14500, color: '#2f6a3a', desc: 'PCから抜いたメモリ。闇市の電子屋が買う。' },
  l_powerbank: { name: 'モバイルバッテリー', type: 'loot', w: 1, h: 1, price: 13000, color: '#2a2e34', desc: '満充電のまま残っていたモバイルバッテリー。' },
  l_tea: { name: '高級茶葉の缶', type: 'loot', w: 1, h: 1, price: 18000, color: '#3a6a4a', desc: '封の切られていない銘茶。好事家が欲しがる。' },
  l_tube: { name: '真空管', type: 'loot', w: 1, h: 1, price: 12000, color: '#c8a060', desc: '古い無線機用の真空管。修理屋が探している。' },
  l_ssd: { name: 'ソリッドステートドライブ', short: 'SSD', type: 'loot', w: 1, h: 1, price: 26000, color: '#30343a', desc: 'データが残っているかもしれない記憶装置。' },
  l_lighter: { name: '銀のライター', type: 'loot', w: 1, h: 1, price: 24000, color: '#c8ccd0', desc: '彫刻入りの純銀ライター。' },
  l_sake: { name: '大吟醸の一升瓶', type: 'loot', w: 1, h: 2, price: 31000, color: '#e8eef0', desc: '封が切られていない大吟醸。祝い事には欠かせない。' },
  l_ampoule: { name: '抗生物質アンプル', type: 'loot', w: 1, h: 1, price: 28000, color: '#e8f0f4', desc: '未使用の抗生物質。病院の在庫はとうに尽きた。' },
  l_motor: { name: '小型モーター', type: 'loot', w: 2, h: 1, price: 22000, color: '#7a6a5a', desc: 'ドローンや工作機械に流用できる小型モーター。' },
  l_map: { name: '区画の詳細地図', type: 'loot', w: 1, h: 1, price: 27000, color: '#c8b888', desc: '書き込みだらけの手描き地図。抜け道が記されている。' },
  l_ring: { name: '金の指輪', type: 'loot', w: 1, h: 1, price: 39000, color: '#e0b840', desc: '小さな宝石がはまった金の指輪。' },
  l_laptop: { name: 'ノートPC', type: 'loot', w: 2, h: 2, price: 46000, color: '#3a3e44', desc: 'ロックのかかったノートPC。中身に値が付く。' },
  l_defib: { name: '携帯除細動器', type: 'loot', w: 2, h: 2, price: 44000, color: '#e8c020', desc: '救急車に積まれていたAED。医療機器として高値で売れる。' },
  l_satphone: { name: '衛星電話', type: 'loot', w: 1, h: 2, price: 48000, color: '#3a4a3a', desc: '電波の届かない灰域で唯一外と話せる手段。' },
  l_ledger: { name: '闇取引の帳簿', type: 'loot', w: 1, h: 1, price: 37000, color: '#5a2a20', desc: '密売人たちの取引が記された帳簿。知りたがる者は多い。' },
  l_rolex: { name: '高級腕時計', type: 'loot', w: 1, h: 1, price: 92000, color: '#d8c070', desc: 'スイス製の高級腕時計。まだ正確に時を刻んでいる。' },
  l_goldbar: { name: '金の延べ棒', type: 'loot', w: 1, h: 1, price: 160000, color: '#f0c840', desc: '刻印入りの金の延べ棒。小さいが重い。' },
  l_chip: { name: '軍用暗号チップ', type: 'loot', w: 1, h: 1, price: 130000, color: '#2a4a3a', desc: '軍の通信機から外された暗号化チップ。' },
  l_thermal: { name: 'サーマル撮像モジュール', type: 'loot', w: 2, h: 1, price: 210000, color: '#2a2a30', desc: '熱源を映す撮像素子。兵器屋が血眼で探している。' },
  l_vaccine: { name: '試作ワクチン', type: 'loot', w: 1, h: 1, price: 280000, color: '#6ad0e0', desc: '研究所から持ち出された試作ワクチン。冷えたまま保たれている。' },
  l_coins: { name: '古金貨のコレクション', type: 'loot', w: 1, h: 1, price: 520000, color: '#d8a830', desc: '革袋に収められた古い金貨の数々。' },
  l_egg: { name: '宝飾の卵「灰燼」', short: '宝飾卵', type: 'loot', w: 2, h: 2, price: 6000000, color: '#c83a4a', desc: '金と宝石で飾られた工芸品の卵。持ち出せれば一生遊んで暮らせる。' },
  // boss-only valuables (src/bosses.js)
  l_cmdkey: { name: '指揮官の暗号認証キー', short: '認証キー', type: 'loot', w: 1, h: 1, price: 245000, bossOnly: true, color: '#8a1f1a', desc: '指揮官「轟鉄」が首から下げていた暗号認証キー。区画の物流網を握る鍵として高値で取引される。【ボス限定】' },
  l_optic: { name: '試作照準コアユニット', short: '照準コア', type: 'loot', w: 2, h: 1, price: 186000, bossOnly: true, color: '#3c5a6a', desc: '狙撃手「鶚」のスコープから外した試作の光学演算コア。【ボス限定】' },
  l_kongo: { name: '「金剛」の外骨格動力核', short: '動力核', type: 'loot', w: 2, h: 2, price: 420000, bossOnly: true, color: '#c88a2a', desc: '重装兵「金剛」の重防護スーツを動かしていた試作動力核。まだ熱を帯びている。【ボス限定】' },
  l_kuroshio: { name: '「黒潮」の真鍮六分儀', short: '六分儀', type: 'loot', w: 2, h: 2, price: 400000, bossOnly: true, color: '#b08a3a', desc: '密輸船長「黒潮」が肌身離さず持っていた古い真鍮の六分儀。目盛りの裏に、沖の取引地点が細かく刻まれている。【ボス限定】' },
  l_yamanari: { name: '「山鳴」の発破器', short: '発破器', type: 'loot', w: 2, h: 2, price: 410000, bossOnly: true, color: '#8a5a2e', desc: '発破師「山鳴」がダムの岩盤を割った手回し式の発破器。真鍮の銘板に「灰沢 第一号発破 昭和三十九年」と刻まれている。まだ火花が飛ぶ。【ボス限定】' },   // 灰沢ダム
  l_suzuran: { name: '「鈴蘭」の調剤鞄', short: '調剤鞄', type: 'loot', w: 2, h: 2, price: 400000, bossOnly: true, color: '#7a8f3a', desc: '調合師「鈴蘭」が手放さなかった革の往診鞄。中には手書きの処方帳と、名前のない薬瓶が並ぶ。最後の頁には、自分のための一服だけが書かれていない。【ボス限定】' },   // 北方研究施設
  l_orihime: { name: '「織女」の溶接針', short: '溶接針', type: 'loot', w: 2, h: 2, price: 460000, bossOnly: true, color: '#b5561c', desc: '整備主任「織女」が手直しを重ねた手持ちの溶接針。柄には、直した区画の番号が細かい字でびっしりと彫られている。最後の一行だけが空白のままだ。【ボス限定】' },   // 宇宙基地
  l_sekimori: { name: '「堰守」の水門の札', short: '水門の札', type: 'loot', w: 2, h: 2, price: 440000, bossOnly: true, color: '#8a6a3a', desc: '水門番「堰守」が首に掛けていた欅の札。表に「開」、裏に「閉」の焼き印。四十年分の指の跡で、角がすっかり丸くなっている。【ボス限定】' },   // 灰沢ダム
  l_hakuen: { name: '「白炎」の発射鍵', short: '発射鍵', type: 'loot', w: 1, h: 2, price: 460000, bossOnly: true, color: '#c09a3c', desc: '推進薬技師「白炎」が首から下げていた、発射管制卓の真鍮の鍵。差し込んで回せば秒読みは残り九秒から再開する。握りの刻印は、本人の手で削り取られている。【ボス限定】' },   // 天ノ岬射場
  l_fuka: { name: '「鱶」の兜の覗き窓', short: '覗き窓', type: 'loot', w: 2, h: 2, price: 420000, bossOnly: true, color: '#a8683a', desc: '潜水夫「鱶」の銅の兜から外した正面の丸窓。真鍮の格子は潮で青く錆び、厚い硝子には、引き上げた船の数だけ細い傷が刻まれている。【ボス限定】' },   // 灰浦港
  l_mogura: { name: '「土竜」の信号灯', short: '信号灯', type: 'loot', w: 2, h: 2, price: 400000, bossOnly: true, color: '#2a8a6a', desc: '保線班長「土竜」が四十年さげて歩いた真鍮の合図灯。赤と緑の硝子は一度も割れていない。底の蓋の裏に、図面にない抜け道が細かく描かれている。【ボス限定】' },   // 霧ヶ崎旧市街
  l_raicho: { name: '「雷鳥」の碍子', short: '碍子', type: 'loot', w: 1, h: 2, price: 420000, bossOnly: true, color: '#8a4a2a', desc: '送電技師「雷鳥」が最初に登った鉄塔から外した、飴色の磁器の碍子。笠の裏に、停電のなかった日数が「正」の字で彫られている。最後の一画が足りない。【ボス限定】' },   // 北方研究施設 (boss-raicho.js)
  l_yako: { name: '「夜光」の灯器レンズ', short: '灯器レンズ', type: 'loot', w: 2, h: 2, price: 440000, bossOnly: true, color: '#c8a84a', desc: '灯台守「夜光」が磨き続けた、輪を重ねた厚い硝子のレンズ。息を吹きかけると、二十海里先まで届いた夜の数だけ、拭き跡が浮かび上がる。【ボス限定】' },   // 灰浦港 (boss-yako.js)
  l_rashin: { name: '「羅針」の磁針盤', short: '磁針盤', type: 'loot', w: 2, h: 2, price: 470000, bossOnly: true, color: '#b8433a', desc: '磁場技師「羅針」が地球から持ってきた船用の磁針盤。磁場のない月面では北を指さない。それでも針は、いつも同じ青い星の方を向いていた。【ボス限定】' },   // 宇宙基地 (boss-rashin.js)
  l_tenbin: { name: '「天秤」の質量球', short: '質量球', type: 'loot', w: 2, h: 2, price: 480000, bossOnly: true, color: '#5a5a8a', desc: '重力技師「天秤」の肩に浮かんでいた黒い球の片方。手の平に載る大きさなのに、置く場所によって重さが変わる。もう片方は見つかっていない。【ボス限定】' },   // 宇宙基地 (boss-tenbin.js)
  l_shiranui: { name: '「不知火」の纏頭', short: '纏頭', type: 'loot', w: 2, h: 2, price: 430000, bossOnly: true, color: '#c8b48a', desc: '火消し頭「不知火」が屋根の上で振り続けた纏の頭。胡粉の白は煤で飴色になり、裏には、焼け残った町内の名が一つずつ書き足されている。【ボス限定】' },   // 霧ヶ崎旧市街 (boss-shiranui.js)
  l_gento: { name: '「幻灯」の最後の一巻', short: '最後の一巻', type: 'loot', w: 2, h: 2, price: 440000, bossOnly: true, color: '#b08a3c', desc: '映写技師「幻灯」が閉館の夜から回し続けた一巻。丸い真鍮の缶に入っている。光にかざすと、どのコマにも、客のいない客席と一人の男だけが写っている。【ボス限定】' },   // 霧ヶ崎旧市街 (boss-gento.js)
  l_ikari: { name: '「大錨」の鎖の輪', short: '鎖の輪', type: 'loot', w: 2, h: 2, price: 440000, bossOnly: true, color: '#8a8378', desc: '荷役頭「大錨」が肩に掛けていた錨鎖から外れた、ひとつの輪。掌より大きい。内側には、吊った荷の数だけ鑿の印が刻まれ、最後の一つは途中で止まっている。【ボス限定】' },   // 灰浦港 (boss-ikari.js)
  l_nadare: { name: '「雪崩」の回転灯', short: '回転灯', type: 'loot', w: 2, h: 2, price: 440000, bossOnly: true, color: '#d08a24', desc: '除雪隊長「雪崩」が左肩に載せていた琥珀色の回転灯。電池を抜いても、手の中でゆっくり回り続ける。台座の裏に、雪の下から掘り出せなかった隊員の名が七つ刻まれている。【ボス限定】' },   // 北方研究施設 (boss-nadare.js)
  l_kumabachi: { name: '「熊蜂」の燻煙器', short: '燻煙器', type: 'loot', w: 2, h: 2, price: 430000, bossOnly: true, color: '#a87a3a', desc: '蜂飼い「熊蜂」が使い込んだ、ふいご付きの燻煙器。胴の凹みは熊に踏まれた跡だという。これで蜂を鎮めたことは、一度もなかったらしい。【ボス限定】' },   // 灰沢ダム (boss-kumabachi.js)
  l_kodama: { name: '「木霊」の聴診棒', short: '聴診棒', type: 'loot', w: 2, h: 2, price: 440000, bossOnly: true, color: '#a8763c', desc: '漏水監視員「木霊」が四十年、堤体に当て続けた鋼の聴診棒。耳当ての木は、頬の形にすり減っている。床に立てて耳を寄せると、遠くで水の落ちる音がする。【ボス限定】' },   // 灰沢ダム (boss-kodama.js)
  l_nowaki: { name: '「野分」の風杯', short: '風杯', type: 'loot', w: 2, h: 2, price: 440000, bossOnly: true, color: '#b5361f', desc: '気象班長「野分」の背で回り続けた三つ杯の風速計。指で弾くと、音もなくいつまでも回る。軸に刻まれた日付は、打ち上げを止めたあの夜のもの。【ボス限定】' },   // 天ノ岬射場 (boss-nowaki.js)
  l_tobi: { name: '「鳶」の四つ鉤', short: '四つ鉤', type: 'loot', w: 2, h: 2, price: 440000, bossOnly: true, color: '#8d9292', desc: '回収班長「鳶」が海に落ちた機体を引き上げてきた鋼の四つ鉤。爪の一本だけ、付け根に「十八」と打ってある。まだ何も掛けていない印だという。【ボス限定】' },   // 天ノ岬射場 (boss-tobi.js)
  l_reiji: { name: '「零時」の止まった時計', short: '止まった時計', type: 'loot', w: 2, h: 2, price: 440000, bossOnly: true, color: '#b08a3c', desc: '発射管制長「零時」が胸に下げていた秒読み時計。針は発射の九秒前で止まったまま、竜頭を巻いても動かない。耳を当てると、それでも秒を刻む音がするという。【ボス限定】' },   // 天ノ岬射場 (boss-reiji.js)
  l_bossmedal: { name: '灰域討伐章', short: '討伐章', type: 'loot', w: 1, h: 2, price: 380000, bossOnly: true, color: '#d9a441', desc: 'ボスレイドで区域の首領をすべて討ち取った者に与えられる記章。好事家が高値で買い取る。【ボスレイド報酬】' },
  hm_kongo: { name: '重装面頬「金剛面」', short: '金剛面', type: 'helmet', armorClass: 6, maxDur: 70, w: 2, h: 2, price: 230000, speed: -0.04, noTrade: true, bossOnly: true, color: '#3a3d33', desc: '重装兵「金剛」の一体型フェイスシールド付き重ヘルメット。顔面まで最高等級の防護。【ボス限定】' },
  // ---- 至宝 (赤) gear: boss-raid 機密/極秘 rewards + very rare cache drops. Not sold by traders / market. ----
  ar_crimson: { name: '紅蓮装甲「紅蓮鎧」', short: '紅蓮鎧', type: 'armor', armorClass: 6, maxDur: 140, w: 3, h: 4, price: 1000000, rarity: 5, speed: -0.08, noTrade: true, look: 'suit', color: '#6a1418', desc: '焔の紋を刻んだ特殊複合装甲。最高クラスの防護と全アーマー中最大の耐久度を持ちながら、阿修羅より軽い。市場には出回らない至宝。【超希少】' },
  hm_crimson: { name: '紅蓮面頬「紅蓮兜」', short: '紅蓮兜', type: 'helmet', armorClass: 6, maxDur: 95, w: 2, h: 2, price: 700000, rarity: 5, speed: -0.02, noTrade: true, color: '#701a1c', desc: '顔面から側頭部まで覆う深紅の一体型面頬ヘルメット。最高クラスの防護で、重さは最小限。市場には出回らない至宝。【超希少】' },
  rig_crimson: { name: '紅蓮装甲リグ「紅蓮帯」', short: '紅蓮帯', type: 'rig', gw: 6, gh: 5, pouches: [[0, 0, 2, 2], [2, 0, 2, 2], [4, 0, 2, 2], [0, 2, 1, 3], [1, 2, 1, 3], [2, 2, 1, 3], [3, 2, 1, 3], [4, 2, 1, 3], [5, 2, 1, 3]], w: 2, h: 1, price: 600000, rarity: 5, armorClass: 5, maxDur: 75, speed: -0.04, noTrade: true, color: '#6c1618', desc: '2×2ポーチ3つ・1×3ポーチ6本（計30マス）にクラス5の装甲を一体化した至宝のリグ。ボディアーマー未装着時は胸部・腹部を防護する。【超希少】' },

  // ---------------- cash ----------------
  cash: { name: '現金 ₵', short: '₵', type: 'cash', w: 1, h: 1, stack: 300000000, price: 1, color: '#6b8f4e', desc: 'そのまま資金になる。' },
};

// ---------------- 物価調整: gear follows the pricier loot (player request) ----------------
// Weapons / armor / helmets / attachments / meds / repair kits ×1.5, backpacks / rigs ×1.2.
// Ammo, throwables, melee, loot and keys keep their prices. The pre-raise price stays in
// `price0` (traders.js baseLL uses it so shop loyalty locks don't move with the new colours).
export const GEAR_PRICE_MUL = { weapon: 1.5, armor: 1.5, helmet: 1.5, mod: 1.5, med: 1.5, repairkit: 1.5, backpack: 1.2, rig: 1.2 };
const nicePrice = (v) => (v < 10000 ? Math.round(v / 100) * 100 : v < 100000 ? Math.round(v / 500) * 500 : Math.round(v / 1000) * 1000);
for (const d of Object.values(ITEMS)) {
  const k = GEAR_PRICE_MUL[d.type];
  if (k && d.price > 0 && d.price0 == null) { d.price0 = d.price; d.price = nicePrice(d.price * k); }
}

// ---------------- 経済調整 (economy rebalance) ----------------
// Called once from rarity.js (rarityOf needs ITEMS). Rarity is read BEFORE any price changes and only `price`
// is touched (price0 stays), so colours / loyalty locks do not move.
//  - 伝説 weapons ×0.5 (smooth the 伝説→至宝 jump), other 伝説 gear (armor/helmet/rig/backpack/mod) ×1.3
//  - 極希少 / 伝説 ammo ×2 (explicit `rarity`, so the colour is unchanged; price0 keeps the old price)
// guns only a boss carries: dearer than any gold gun of the shops (2026-12-26). Everything else that had been raised with them went back to its old price
// when the player asked for it. The colour stays: it comes from price0 / rarity.
const NEW_PRICE = { w_oboro: 1500000, w_kongo: 1700000, w_hisame: 1800000,
  // 2026-12-27, agreed with the player: what the three red guns of the shops are worth (they sell for 85-95 % of it), the 9 SS round, the brake and one fore grip
  w_m7: 5000000, w_kb: 4250000, w_mrad: 3750000, a_9ss: 2000, md_brake: 30000, md_fg_vstab: 30000 };
// 2026-12-26, agreed with the player: purple valuables ×1.5, gold ones ×2, medicine −40 % to buy and to sell. Bosses' guns and gear stay; not
// not the moon rock, whose price was named by the player.
const FIXED_PRICE = new Set(['l_moonrock']);
export function applyEconTune(rarityOf) {
  if (applyEconTune.done) return;
  applyEconTune.done = true;
  const r0 = {};
  for (const id of Object.keys(ITEMS)) r0[id] = rarityOf(id);
  for (const [id, d] of Object.entries(ITEMS)) {
    if (!(d.price > 0)) continue;
    const r = r0[id];
    if (d.type === 'weapon' && r === 4) d.price = nicePrice(d.price * 0.5);
    else if (r === 4 && (d.type === 'armor' || d.type === 'helmet' || d.type === 'rig' || d.type === 'backpack' || d.type === 'mod')) d.price = nicePrice(d.price * 1.3);
    else if (d.type === 'ammo' && (r === 3 || r === 4)) { d.rarity = r; if (d.price0 == null) d.price0 = d.price; d.price = Math.round(d.price * 3); }      // purple / gold rounds: ×2, then ×1.5 (2026-12-27)
  }
  for (const [id, d] of Object.entries(ITEMS)) {
    if (!(d.price > 0) || FIXED_PRICE.has(id)) continue;
    const k = d.type === 'loot' && (d.bossOnly || id === 'l_bossmedal') ? 2.5 :      // the bosses' things ×2.5, agreed 2026-12-26
      d.bossOnly ? 1 : d.type === 'med' ? 0.6 : d.type === 'loot' ? [1, 1, 1, 1.5, 2, 1][r0[id]] : 1;
    if (k !== 1) { d.price0 ??= d.price; d.price = nicePrice(d.price * k); }
  }
  for (const [id, p] of Object.entries(NEW_PRICE)) { const d = ITEMS[id]; if (d) { d.price0 ??= d.price; if (d.maxDur) d.repairPrice = d.price; d.price = p; } }      // repairPrice: mending costs what it did (repair.js)
}

for (const d of Object.values(ITEMS)) if (d.type === 'ammo' && d.dmg) d.dmg = Math.round(d.dmg * GUN_DMG * 10) / 10;

export const TYPE_LABEL = { mod: 'アタッチメント', rig: 'リグ', weapon: '武器', melee: '近接武器', throwable: '投擲物', ammo: '弾薬', armor: 'ボディアーマー', helmet: 'ヘルメット', backpack: 'バックパック', med: '医薬品', loot: '貴重品', cash: '現金', repairkit: '修理キット' };

// Loot tables: [itemId, weight, [minCount, maxCount]?]
/** Retired ammo ids -> kept id (same caliber, nearest tier). Applied on item creation and save load. */
export const AMMO_ALIAS = { a_9hp: 'a_9fmj', a_556sp: 'a_556fmj', a_762sub: 'a_762fmj', a_84m: 'a_84tr', a_12bird: 'a_12buck', a_84sp: 'a_84fmj', a_68std: 'a_68fmj', a_68ap: 'a_68fmj', a_68ss: 'a_68fmj' };   // 6.8 mm: only purple and gold are left
export const normId = (id) => AMMO_ALIAS[id] || id;
// 薬は系統ごとに下位版と上位版の2つだけ（2026-12-27）: the middle grades are found and sold nowhere; loot lists name the lower one
for (const id of ['m_band2', 'm_kit2', 'm_surg3', 'm_pain2', 'm_stim', 'm_stim3', 'm_clear3']) ITEMS[id].dropped = true;
// レアリティ: 下位版は緑(1)か青(2)、上位版は紫(3)。効果が2つ分ある上位版だけ金(4)
for (const [id, r] of Object.entries({ m_band: 1, m_kit: 2, m_surg: 2, m_pain: 1, m_gel: 1, m_clear: 1, m_band3: 4, m_kit3: 4, m_surg2: 4, m_pain3: 4, m_stim2: 3, m_clear2: 4, m_light: 4 })) ITEMS[id].medRank = r;

/** Deep-rewrite retired ammo ids found in string values of a loaded save (in place). */
export function migrateAmmoIds(o) {
  if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { const v = o[i]; if (typeof v === 'string') { if (AMMO_ALIAS[v]) o[i] = AMMO_ALIAS[v]; } else migrateAmmoIds(v); } }
  else if (o && typeof o === 'object') { for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'string') { if (AMMO_ALIAS[v]) o[k] = AMMO_ALIAS[v]; } else migrateAmmoIds(v); } }
  return o;
}

export const LOOT_TABLES = {
  crate: { name: '木箱', gw: 4, gh: 4, rolls: [2, 5], items: [['rig_belt', 2], ['l_bolts', 10], ['l_wire', 8], ['l_fuse', 8], ['l_tape', 6], ['l_tools', 4], ['l_fuel', 2], ['l_battery', 2], ['a_9fmj', 6, [15, 40]], ['a_556fmj', 5, [15, 40]], ['a_12buck', 4, [6, 14]], ['a_11jsp', 1, [6, 12]], ['m_band', 4], ['a_9fmj', 3, [10, 30]], ['a_12buck', 4, [6, 16]], ['a_556fmj', 2, [10, 30]], ['a_762sp', 1, [6, 20]], ['rig_harness', 1.5], ['bp_waist', 1.5], ['bp_roll', 0.8], ['ar_inner', 0.8], ['l_pliers', 4], ['l_plug', 4], ['l_cord', 4], ['l_drill', 2], ['l_motor', 1.5], ['l_tube', 1.5], ['l_candle', 3]] },
  toolbox: { name: '工具箱', gw: 3, gh: 3, rolls: [1, 4], items: [['rk_armor', 1.2], ['rk_helmet', 1.5], ['md_vgrip', 2], ['md_brake', 1], ['md_pg_std', 1], ['md_fg_basic', 1], ['md_flash', 1], ['md_hstop', 1], ['md_light', 1], ['l_bolts', 10], ['l_wire', 8], ['l_fuse', 8], ['l_tape', 8], ['l_tools', 5], ['l_circuit', 3], ['l_pliers', 4], ['l_plug', 3], ['l_drill', 2.5], ['l_motor', 1.5]] },
  medcase: { name: '医療ケース', gw: 3, gh: 3, rolls: [2, 5], items: [['m_surg2', 0.35], ['m_kit3', 0.12], ['m_kit', 1.2], ['m_band', 1.5], ['m_band3', 0.25], ['m_surg', 0.7], ['m_pain', 1.4], ['m_pain3', 0.22], ['m_gel', 0.8], ['m_clear', 1.0], ['m_band', 10], ['m_kit', 6], ['m_pain', 6], ['m_surg', 2], ['l_scanner', 1], ['m_gel', 5], ['m_gel', 2], ['m_clear', 4], ['m_stim2', 0.6], ['m_clear2', 0.4], ['m_light', 0.45], ['l_ampoule', 1.5], ['l_defib', 0.5], ['l_vaccine', 0.12], ['l_soap', 2]] },
  weaponbox: { name: '武器ケース', gw: 5, gh: 3, rolls: [1, 4], items: [['md_reddot', 3], ['md_holo', 2], ['md_4x', 1], ['md_lpvo6', 0.25], ['md_prism', 2], ['md_comp', 2], ['md_flash', 3], ['md_stubby', 2], ['md_hstop', 2], ['md_fg_basic', 2], ['md_pg_std', 2], ['md_pg_ergo', 1], ['md_pg_cqb', 0.8], ['md_stk_fold', 0.8], ['md_stk_cqb', 0.8], ['md_stk_skel', 0.5], ['md_fg_half', 0.4], ['md_stk_adj', 2], ['md_stk_fixed', 1], ['md_stk_pistol', 1], ['md_laser', 2], ['md_light', 3], ['md_vgrip', 3], ['md_brake', 2], ['md_supp9', 1], ['md_mag9p', 2], ['md_mag9s', 1], ['md_tube', 2], ['br_kr556_s', 0.4], ['br_vk5_s', 0.4], ['br_px9_s', 0.4], ['br_s12_s', 0.3], ['br_kr556_l', 0.2], ['br_vk5_l', 0.2], ['br_mr762_s', 0.2], ['br_sa12_s', 0.2], ['br_rx9_s', 0.2], ['w_px9', 4], ['w_vk5', 3], ['w_s12', 3], ['w_kr556', 2], ['w_mr762', 1], ['w_rv11', 2], ['w_rx9', 2], ['w_sa12', 2], ['w_br762', 1], ['a_11jsp', 3, [6, 18]], ['a_9ap', 4, [10, 30]], ['a_556fmj', 5, [20, 50]], ['a_556ap', 2, [10, 30]], ['a_762fmj', 3, [10, 30]], ['a_762ap', 1, [5, 20]], ['a_12slug', 3, [5, 15]], ['t_frag', 3], ['t_flash', 2], ['t_smoke', 2], ['t_knife', 3, [2, 4]], ['a_9sub', 2, [10, 30]], ['a_9fmj', 2, [10, 30]], ['a_556tr', 2, [15, 40]], ['a_762fmj', 1.5, [10, 24]], ['a_11hp', 1.5, [6, 18]], ['a_12fl', 2, [5, 14]], ['a_12sabot', 0.8, [4, 10]], ['a_9ss', 0.8, [10, 30]], ['rig_panel', 1], ['rig_raider', 0.4], ['ar_patrol', 0.8]] },
  jacket: { name: '上着', gw: 2, gh: 2, rolls: [0, 3], items: [['cash', 6, [800, 9000]], ['l_cig', 2], ['m_band', 3], ['l_chain', 1], ['a_9fmj', 3, [5, 20]], ['m_pain', 2], ['a_9fmj', 1, [5, 15]], ['a_12buck', 1, [4, 10]], ['m_gel', 1.5], ['m_gel', 0.3], ['l_matches', 3], ['l_lighter', 0.8], ['l_powerbank', 1], ['l_ring', 0.3], ['l_rolex', 0.08]] },
  // ダイヤは 2/3 に (2026-12-27): its weight and these targets came down together, so the other red things stay as likely
  // redBox: 掛け軸 comes up 2/3 as often as before (2026-12-26); the total went down by just that much, so every other red thing is as likely as it was
  safe: { name: '金庫', gw: 3, gh: 3, rolls: [1, 4], redBox: { kimitsu: 0.1036, gokuhi: 0.1523 }, ghost: [['l_diamond', 0.01333]], items: [['cash', 10, [8000, 60000]], ['l_watch', 3], ['l_chain', 4], ['l_docs', 3], ['l_hdd', 2], ['l_scroll', 0.0933], ['l_gpu', 0.22], ['l_paint', 0.04], ['l_statue', 0.028], ['l_ring', 2.5], ['l_rolex', 1.2], ['l_goldbar', 0.6], ['l_coins', 0.2], ['l_ledger', 1.5], ['l_lighter', 1.5], ['l_egg', 0.012]] },   // 経済調整: 至宝 weights ×0.4, rolls -1. orange (legendary) ≈ 10% per safe
  computer: { name: 'PC本体', gw: 2, gh: 3, rolls: [1, 3], items: [['l_circuit', 10], ['l_hdd', 4], ['l_fuse', 6], ['l_gpu', 0.5], ['l_ram', 6], ['l_ssd', 3], ['l_tube', 2], ['l_chip', 0.25], ['l_laptop', 0.6]] },
  filing: { name: '書類棚', gw: 4, gh: 2, rolls: [1, 4], items: [['cash', 6, [1000, 12000]], ['l_docs', 2], ['l_hdd', 2], ['l_cig', 3], ['l_whiskey', 2], ['l_tape', 3], ['l_coffee', 2], ['l_tea', 1.5], ['l_map', 1.5], ['l_ledger', 1], ['l_sake', 1], ['l_laptop', 0.6], ['l_matches', 2], ['l_candle', 2], ['l_soap', 1.5]] },
  military: { name: '軍用物資箱', gw: 5, gh: 4, rolls: [2, 6], items: [['bp_carbon', 0.25], ['ar_police', 1.5], ['ar_scout', 0.5], ['ar_samurai', 0.3], ['ar_asura', 0.05], ['hm_fast', 0.6], ['hm_maska', 0.2], ['rk_armor', 1.5], ['rk_helmet', 1.5], ['md_4x', 2], ['md_8x', 1], ['md_6x', 1], ['md_lpvo6', 0.6], ['md_12x', 0.35], ['md_16x', 0.15], ['md_th13', 0.08], ['md_th28', 0.05], ['md_stk_heavy', 1], ['md_combo', 1], ['md_fg_heavy', 0.4], ['md_fg_bipod', 0.3], ['md_pg_rubber', 0.6], ['md_pg_heavy', 0.5], ['md_pg_thumb', 0.25], ['md_stk_cheek', 0.4], ['md_stk_pad', 0.3], ['md_stk_sniper', 0.15], ['br_kr556_m', 0.15], ['br_mr762_l', 0.15], ['br_br762_l', 0.12], ['br_lr84_l', 0.08], ['br_lm556_l', 0.1], ['br_m7_s', 0.02], ['md_mag556_40', 2], ['md_supp556', 1], ['md_supp762', 1], ['md_agrip', 2], ['md_drum556', 1], ['md_mag762_20', 0.5], ['md_mag762', 1], ['rig_chest', 2], ['rig_tac', 1], ['a_556ap', 4, [20, 60]], ['a_762ap', 3, [10, 30]], ['a_762fmj', 4, [20, 40]], ['ar_plate', 2], ['hm_ball', 3], ['bp_tac', 2], ['l_radio', 3], ['m_kit', 3], ['m_surg', 1], ['m_gel', 0.75], ['m_stim2', 0.4], ['m_clear', 1], ['m_clear2', 0.2], ['m_surg', 0.5], ['m_pain', 0.6], ['m_gel', 0.5], ['m_clear', 0.5], ['m_band', 0.6], ['m_kit3', 0.06], ['w_kr556', 1], ['w_mr762', 1], ['w_br762', 1], ['w_lm556', 1], ['w_lr84', 1], ['md_supp84', 1], ['t_frag', 4], ['t_smoke', 2], ['t_flash', 2], ['t_knife', 2, [2, 5]], ['a_84fmj', 2, [5, 15]], ['a_84ap', 1, [5, 10]], ['a_11ap', 1, [6, 18]], ['a_556tr', 2, [20, 50]], ['a_556m', 0.5, [10, 30]], ['a_9g', 0.12, [10, 30]], ['a_556g', 0.12, [10, 20]], ['a_762g', 0.1, [6, 16]], ['a_11g', 0.1, [6, 12]], ['a_12apz', 0.12, [4, 10]], ['a_762m', 0.4, [10, 20]], ['a_762fmj', 1, [10, 30]], ['a_84tr', 0.8, [5, 12]], ['a_84tr', 0.25, [3, 8]], ['a_11sc', 0.6, [6, 15]], ['a_12sabot', 1, [5, 12]], ['a_47fmj', 0.8, [20, 50]], ['a_47ap', 0.3, [15, 30]], ['rig_assault', 1], ['rig_raider', 1], ['rig_spider', 0.3], ['bp_assault', 1.5], ['bp_raid', 1], ['bp_frame', 0.25], ['ar_patrol', 2], ['ar_assault', 1], ['ar_elite', 0.3], ['ar_fortress', 0.15], ['l_satphone', 0.8], ['l_chip', 0.4], ['l_thermal', 0.25], ['l_map', 1.5], ['l_powerbank', 1.5]] },
};

// the one blade small enough to be left in a pocket or a drawer (揚羽): carried out, it is unlocked like a boss's (bosses.js onRaidEnd)
for (const [t, w] of [['jacket', 0.05], ['toolbox', 0.10], ['filing', 0.08], ['weaponbox', 0.22], ['military', 0.12], ['safe', 0.10]]) LOOT_TABLES[t].items.push(['w_balisong', w]);

// new attachments (attach-extra.js / barrels.js): 重心安定性 trims + loot-table entries (airdrop.js appends the airdrop ones)
// 羅刹・白虹・宵闇の専用パーツ（討伐工房だけ。戦利品の表には入れない）。定義は常に入れる（無いと持っている品がセーブ読み込みで消える）。
// 伏せる時は retired にして図鑑・店の一覧・射撃場から外し、効果は mods.js が止める。
for (const [k, m] of Object.entries(MASTER_PARTS)) ITEMS[k] = MASTER_LIVE ? m : { ...m, retired: true };
applyAttachTweaks(ITEMS);
applyRealAttachments(ITEMS);
for (const src of [ATTACH_LOOT, BARREL_LOOT]) for (const t of ['weaponbox', 'military', 'toolbox']) if (LOOT_TABLES[t] && src[t]) LOOT_TABLES[t].items.push(...src[t]);

export const def = (idOrInst) => ITEMS[typeof idOrInst === 'string' ? idOrInst : idOrInst.id];
