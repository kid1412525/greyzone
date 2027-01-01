// MASTER CUSTOM の完成履歴・図鑑と、初回完成の報酬（称号・キルエフェクト・塗装・確認モーション・台座・全6丁の称号）。
// 状態: profile.master = { first: { 銃ID: 時刻 }, history: [{ id, at, from }] }。銃を失っても消さない。
// 銃の実物の mc は「今の完成をもう記録した」の印（部品を外すと消える）。
import { MASTER, isMasterLive } from './master-custom.js';
import { isMasterGun, eachOwned } from './master-loot.js';
import { weaponId } from './weapon-stats.js';
import { ITEMS } from './items.js';
import { addTitleSource } from './achievements.js';

export const HISTORY_MAX = 100;
const R = (title, en, skin) => ({ title: [title, en], skin });
/** 報酬は外観だけ。戦闘の性能は足さない */
export const MASTER_REWARDS = {
  w_m7: R('六根清浄', 'SIX ROOTS', 'mc_m7'),
  w_mrad: R('天網恢々', 'HEAVENS NET', 'mc_mrad'),
  w_kb: R('蜂の女王', 'QUEEN BEE', 'mc_kb'),
  w_rasetsu: R('修羅の主', 'ASURA', 'mc_rasetsu'),
  w_hakko: R('白虹貫日', 'WHITE HALO', 'mc_hakko'),
  w_yoiyami: R('丑三つの影', 'MIDNIGHT', 'mc_yoiyami'),
};
export const ALL_TITLE = ['灰域の六冠', 'SIXFOLD MASTER'];

export function ensureMaster(p) {
  let s = p.master;
  if (!s || typeof s !== 'object') s = p.master = {};
  if (!s.first || typeof s.first !== 'object') s.first = {};
  if (!Array.isArray(s.history)) s.history = [];
  return s;
}
export const masterCount = (p) => Object.keys(MASTER).filter((id) => p?.master?.first?.[id]).length;
export const allMaster = (p) => masterCount(p) === Object.keys(MASTER).length;

/** 持っている銃を調べて記録する。戻り値は今回完成した [{ id, item, first, all }]。出撃中は呼ばない（持ち帰ってから） */
export function checkMaster(p, now = Date.now()) {
  if (!isMasterLive() || !p) return [];
  const fresh = [];
  eachOwned(p, (it) => {
    if (ITEMS[it.id]?.type !== 'weapon') return;
    const id = weaponId(it);
    if (!MASTER[id]) return;
    if (!isMasterGun(it)) { delete it.mc; return; }
    if (it.mc) return;
    it.mc = 1;
    const s = ensureMaster(p), first = !s.first[id], had = allMaster(p);
    s.history.unshift({ id, at: now, from: it.mcFrom === 'boss' ? 'boss' : 'build' });
    s.history.length = Math.min(s.history.length, HISTORY_MAX);
    delete it.mcFrom;
    if (first) {
      s.first[id] = now;
      const skin = MASTER_REWARDS[id].skin;
      if (!(p.skins || (p.skins = [])).includes(skin)) p.skins.push(skin);
    }
    fresh.push({ id, item: it, first, all: !had && allMaster(p) });
  });
  return fresh;
}

addTitleSource((p) => {
  if (!isMasterLive()) return [];
  const out = Object.entries(MASTER_REWARDS).filter(([id]) => p.master?.first?.[id]).map(([id, r]) => ({ id: `mc_${id}`, jp: r.title[0], en: r.title[1], tier: 5 }));
  if (allMaster(p)) out.push({ id: 'mc_all', jp: ALL_TITLE[0], en: ALL_TITLE[1], tier: 5 });
  return out;
});
