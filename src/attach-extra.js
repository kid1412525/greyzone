// ============================================================
// GREYZONE — extra attachments: foregrips (縦反動 / 重心安定性 / 腰撃ち), suppressor variants, thin-rim optics.
// Merged into ITEMS by items.js (ATTACH_EXTRA). Must not import items.js (circular).
//  - suppressors: suppLen / suppR / suppFins / suppCol drive the 3D model (weapons.js mountModMeshes);
//    noiseMul scales how far the shot is heard (mods.js wstats → audio volume + bot noise radius).
//  - optics: thinRim → slim HUD scope ring (optics.js / style.css .gz-thin); models scope_slim / prism_slim / opendot.
//  - balance (重心安定性) is additive on the weapon base (weapon-stats.js).
// ============================================================
const MOD = (slot, o) => ({ type: 'mod', slot, ...o });
const GUN = ['smg', 'rifle', 'shotgun', 'dmr'];

// ---- suppressors ----
const SUP = (name, short, cal, price, minLv, o, desc) => MOD('muzzle', { name, short, suppressed: true, ...(Array.isArray(cal) ? { calibers: cal } : { caliber: cal }), model: 'supp', w: 2, h: 1, price, ...(minLv ? { minLv } : {}), color: '#2b2d30', ...o, desc });
const CPT = { suppLen: 0.72, suppR: 0.88, noiseMul: 1.3 };                       // compact: short, light, louder
const HVY = { suppLen: 1.3, suppR: 1.18, suppFins: 5, noiseMul: 0.72 };          // heavy: long, fat, finned, quietest
const TI = { suppLen: 1.0, suppR: 0.95, suppCol: '#8a8f93', suppFins: 3, noiseMul: 0.78 };   // titanium: light + quiet

export const ATTACH_EXTRA = {
  // ---------------- foregrips ----------------
  md_fg_vstab: MOD('grip', { name: '縦制御フォアグリップ「垂直」', short: '垂直', fits: GUN, recoilV: 0.78, ergo: -1, model: 'vgrip', variant: 'vstab', w: 1, h: 1, price: 38000, minLv: 12, color: '#2a2b2e',
    desc: '銃口の跳ね上がりを強く抑え込む縦グリップ。縦反動が大きく減り、デメリットは操作速度がわずかに落ちるだけ。' }),
  md_fg_balance: MOD('grip', { name: 'バランスウェイト・フォアグリップ「重心」', short: '重心', fits: GUN, recoilV: 0.88, balance: 16, ergo: -3, model: 'vgrip', variant: 'balance', w: 1, h: 1, price: 46000, minLv: 14, color: '#2b2a24',
    desc: '前方に重りを仕込み、銃の重心を手元に引き寄せるグリップ。縦反動が減り、視点を振ったときの銃のブレや連射後の照準の戻りが良くなる(重心安定性)。操作速度は少し落ちる。' }),
  md_fg_hip: MOD('grip', { name: '腰撃ち用ポイントグリップ「即応」', short: '即応', fits: GUN, hip: 0.72, recoilH: 0.94, ergo: 3, stability: -6, balance: 3, model: 'stubby', variant: 'hip', w: 1, h: 1, price: 26000, minLv: 8, color: '#2c2a26',
    desc: '腰だめで素早く狙いを付けるための短いグリップ。腰撃ち精度が大きく上がり、横反動も少し抑える。代わりにのぞき込んだときの照準の揺れが増える（安定性が下がる）。' }),
  // ---------------- suppressors ----------------
  md_supp_c9: SUP('9mm コンパクトサプレッサー', 'C-Supp9', '9x19', 14000, 0, { ...CPT, recoil: 0.95, ergo: 2, balance: 2 }, '短く軽い小型消音器。取り回しが良いが、消音は控えめで音が遠くまで届く。'),
  md_supp_h9: SUP('9mm ヘビーサプレッサー', 'H-Supp9', '9x19', 34000, 6, { ...HVY, recoil: 0.86, spread: 0.97, ergo: -5, balance: -4 }, '長く重い大型消音器。反動を大きく抑え発砲音もほぼ消えるが、銃口が重くなる。'),
  md_supp_c556: SUP('5.56mm コンパクトサプレッサー', 'C-Supp556', '5.56', 24000, 4, { ...CPT, recoil: 0.94, ergo: 2, balance: 2 }, '短く軽い5.56mm用の小型消音器。取り回しが良く、消音は控えめ。'),
  md_supp_h556: SUP('5.56mm ヘビーサプレッサー', 'H-Supp556', '5.56', 56000, 12, { ...HVY, recoil: 0.82, spread: 0.96, ergo: -6, balance: -5 }, '長く太い5.56mm用の大型消音器。反動と音を大きく抑えるが、銃口が重い。'),
  md_supp_c762: SUP('7.62mm コンパクトサプレッサー', 'C-Supp762', '7.62', 34000, 8, { ...CPT, recoil: 0.93, ergo: 2, balance: 2 }, '短く軽い7.62mm用の小型消音器。取り回しが良く、消音は控えめ。'),
  md_supp_h762: SUP('7.62mm ヘビーサプレッサー', 'H-Supp762', '7.62', 78000, 16, { ...HVY, recoil: 0.8, spread: 0.95, ergo: -7, balance: -6 }, '長く太い7.62mm用の大型消音器。強い反動を抑えて音もほぼ消すが、非常に重い。'),
  md_supp_h84: SUP('.338 ヘビーサプレッサー', 'H-Supp84', '8.4', 110000, 20, { ...HVY, suppLen: 1.2, recoil: 0.78, spread: 0.94, ergo: -8, balance: -6 }, '.338ラプア用の大型・長尺消音器。大口径の反動を大きく抑え、発砲音をほぼ消す。非常に重い。'),
  md_supp_multi: SUP('マルチキャリバー・サプレッサー', 'Multi-Supp', ['9x19', '5.56', '7.62'], 46000, 10, { suppLen: 0.95, suppR: 1.0, suppFins: 2, suppCol: '#3a3d40', noiseMul: 1.0, recoil: 0.92, ergo: -1 }, '9mm・5.56mm・7.62mmに対応する汎用消音器。性能は中庸だが、口径を選ばず載せ替えられる。'),
  md_supp_ti9: SUP('9mm チタンサプレッサー', 'Ti-Supp9', '9x19', 68000, 14, { ...TI, recoil: 0.84, spread: 0.96, ergo: 0, balance: 1 }, 'チタン削り出しの軽量消音器。反動軽減と消音に優れ、重さによる取り回しの悪化がほとんどない。【高級品】'),
  md_supp_ti556: SUP('5.56mm チタンサプレッサー', 'Ti-Supp556', '5.56', 120000, 20, { ...TI, recoil: 0.82, spread: 0.94, ergo: -1, balance: 0, minLv: 20 }, 'チタン削り出しの軽量消音器。反動軽減と消音に優れ、重さによる取り回しの悪化がほとんどない。【高級品】'),
  md_supp_ti762: SUP('7.62mm チタンサプレッサー', 'Ti-Supp762', '7.62', 150000, 22, { ...TI, recoil: 0.8, spread: 0.93, ergo: -1, balance: 0 }, 'チタン削り出しの軽量消音器。強い反動を抑えつつ、取り回しはほとんど落ちない。【高級品】'),
  md_supp_ti68: SUP('6.8mm チタンサプレッサー', 'Ti-Supp68', '6.8', 210000, 28, { ...TI, recoil: 0.78, spread: 0.9, ergo: 0, balance: 1 }, 'M7用のチタン削り出し消音器。高圧弾の反動をいなしつつ軽い。【高級品】'),
  // ---------------- thin-rim optics (縁が細く視界が広い) ----------------
  md_dot_open: MOD('sight', { name: 'オープンドットサイト「蜻蛉」', short: '蜻蛉', fits: ['smg', 'shotgun', 'rifle', 'dmr'], adsZoom: 1.4, scope: false, thinRim: true, model: 'opendot', w: 1, h: 1, price: 16000, color: '#3c4044',
    desc: '筒のない薄型のオープンドット。枠が極めて細く、視界を遮らない。素早い照準向け。' }),
  md_prism_slim: MOD('sight', { name: '3倍薄型プリズムサイト「薄暮」', short: '薄暮', fits: ['smg', 'rifle', 'dmr'], adsZoom: 3, spread: 0.94, scope: false, thinRim: true, model: 'prism_slim', w: 1, h: 1, price: 44000, minLv: 8, color: '#35393d',
    desc: '3倍固定の薄枠プリズム。接眼部の縁が細く、視界が広いまま中距離を狙える。' }),
  md_lpvo_slim: MOD('sight', { name: '1–4倍薄枠LPVO「薄氷」', short: '薄氷', fits: ['smg', 'rifle', 'dmr'], adsZoom: 2.5, zoomRange: [1, 4], zoomSteps: [1, 1.5, 2, 3, 4], zoomDefault: 1, spread: 0.96, ergo: -1, scope: true, thinRim: true, model: 'scope_slim', w: 2, h: 1, price: 72000, minLv: 14, color: '#2a2e32',
    desc: '接眼部の縁を極限まで細くした低倍率可変スコープ。等倍では視界がほぼ裸眼並みに広く、ホイールで4倍まで寄れる。' }),
};

/** Small 重心安定性 (balance) trims on existing parts. Called from items.js once ITEMS exists. */
const BAL = { md_fg_heavy: -10, md_fg_bipod: -12, md_stk_heavy: -8, md_stk_sniper: -12, md_hstop: 5, md_stubby: 4, md_vgrip: -2, md_agrip: 2, md_stk_skel: 6, md_stk_cqb: 4, md_stk_fold: 3, md_fg_half: 1 };
export function applyAttachTweaks(items) {
  for (const [id, v] of Object.entries(BAL)) if (items[id] && items[id].balance == null) items[id].balance = v;
}

/** Loot-table entries for the new parts: LOOT_TABLES[table].items.push(...) */
export const ATTACH_LOOT = (() => {
  const out = { weaponbox: [], military: [], toolbox: [], airdrop: [] };
  for (const [id, d] of Object.entries(ATTACH_EXTRA)) {
    const t = d.price >= 100000 ? 'airdrop' : d.price >= 50000 ? 'military' : 'weaponbox';
    out[t].push([id, t === 'airdrop' ? 0.6 : t === 'military' ? 0.25 : 0.5]);
  }
  return out;
})();
