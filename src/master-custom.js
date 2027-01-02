// MASTER CUSTOM: 赤武器に専用パーツを必要な全部位へ付けた状態。判定と一式ボーナスの切り替えだけ（決定は docs の MASTER CUSTOM 節）。
// 公開の切り替えは MASTER_LIVE（master-flag.js）。新しい15点のデータは master-parts.js。
import { ITEMS } from './items.js';
import { rarityOf } from './rarity.js';
import { weaponId } from './weapon-stats.js';
import { MASTER_LIVE } from './master-flag.js';

export { MASTER_LIVE };
let live = MASTER_LIVE;
export const isMasterLive = () => live;
/** テストだけが使う */
export const setMasterLiveForTest = (v) => { live = !!v; };

/** need: 部位 → 部品ID。その銃に付く部位のうち、サイトとタクティカル以外の全部（この2つは何を付けても、外してもよい） */
export const MASTER = {
  w_m7: { set: '六根', need: { muzzle: 'md_m7_supp', barrel: 'br_m7_x', grip: 'md_m7_grip', pgrip: 'md_m7_pg', mag: 'md_m7_mag', stock: 'md_m7_stock' } },
  w_mrad: { set: '天網', need: { muzzle: 'md_mrad_supp', barrel: 'br_mrad_x', grip: 'md_mrad_grip', pgrip: 'md_mrad_pg', stock: 'md_mrad_stock' } },
  w_kb: { set: '女王', need: { muzzle: 'md_kb_supp', barrel: 'br_kb_x', grip: 'md_kb_grip', mag: 'md_kb_mag', stock: 'md_kb_stock' } },
  w_rasetsu: { set: '修羅', need: { barrel: 'br_rasetsu_x', grip: 'md_rasetsu_grip', pgrip: 'md_rasetsu_pg', stock: 'md_rasetsu_stock' } },
  w_hakko: { set: '貫日', need: { muzzle: 'md_hakko_supp', barrel: 'br_hakko_x', grip: 'md_hakko_grip', pgrip: 'md_hakko_pg', stock: 'md_hakko_stock' } },
  // doneDmg: 完成時だけ掛ける威力。薄月に威力がないので、通常フル（普通の銃身 +6%）を下回らないように（2027-01-02 ユーザー決定）
  w_yoiyami: { set: '丑三', doneDmg: 1.06, need: { muzzle: 'md_yoiyami_supp', barrel: 'br_yoiyami_x', grip: 'md_yoiyami_grip', pgrip: 'md_yoiyami_pg', mag: 'md_yoiyami_mag', stock: 'md_yoiyami_stock' } },
};

/**
 * 銃の実物 w の達成状況。保存せず、付いている部品から毎回計算する。fits: mods.js の modFits（呼ぶ口は mods.js の masterState）。
 * MASTER_LIVE に関係なく計算する（効果と表示を出すかは呼ぶ側が isMasterLive() で決める）。
 */
export function masterStateOf(w, fits) {
  const id = weaponId(typeof w === 'string' ? w : w?.id), M = MASTER[id], mods = (typeof w === 'object' && w?.mods) || {};
  const need = Object.entries(M?.need || {}), on = [], missing = [];
  for (const [slot, part] of need) {
    const it = mods[slot], m = it && ITEMS[it.id];
    if (m && it.id === part && m.slot === slot && fits(id, it.id)) on.push({ slot, id: part }); else missing.push({ slot, id: part });
  }
  const done = need.length > 0 && !missing.length && rarityOf(id) === 5;
  return { has: !!M, done, n: on.length, max: need.length, on, missing, sight: mods.sight?.id || null };
}

// 新しい3丁の一式（公開後だけ）。連射・装填・貫通で、威力の加点は無い。
const step3 = (rpmMul, reloadMul) => ({ n: 3, rpmMul, reloadMul }), last = { n: 5, pierce: 0.1, orMaster: true };
const NEW_SETS = {
  w_rasetsu: { name: '修羅', steps: [step3(1.05, 0.9), last] },
  w_hakko: { name: '貫日', steps: [step3(1.06, 0.9), last] },
  w_yoiyami: { name: '丑三', steps: [step3(1.03, 0.88), last] },
};
/** 一式ボーナス。公開前は base のまま。公開後は貫通の段が「専用品5点 または 完成」で付く（羅刹は4点で完成）。
 *  段の威力は、もとからある専用品（added でない品）が5点の時だけ（公開前と同じ）。追加した部品や完成では威力が付かない: applyStep。 */
export function setFor(id, base) {
  if (!live) return base;
  if (NEW_SETS[id]) return NEW_SETS[id];
  if (!base || !MASTER[id]) return base;
  return { ...base, steps: base.steps.map((s) => (s.n === 5 ? { ...s, orMaster: true } : s)) };
}
/** 専用品 n 点（うち、もとからある品 old 点）・完成 done のときに段 step で実際に付く中身。付かなければ null */
export function applyStep(step, n, old, done) {
  if (!(n >= step.n || (step.orMaster && done))) return null;
  if (!live || old >= step.n) return step;
  const { dmgMul, ...rest } = step;
  return rest;
}
