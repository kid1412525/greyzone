// ============================================================
// GREYZONE — 装備チケット (ready-made kits).
//  Pre-defined loadout presets in the exact src/loadouts.js format; they are bought + equipped
//  through applyLoadout() (stash first, traders for the rest). Nothing here touches the profile.
//  minLv = player level needed to buy the kit (item level locks / trader loyalty still apply
//  per item and are reported by the dry run).
// ============================================================
import { ITEMS } from './items.js';
import { modFits } from './mods.js';

const W = (id, ammoType, loaded, mods = {}) => ({ id, ammoType, loaded, mods });
const I = (id, n = 1) => ({ id, n, x: 0, y: 0, rot: false });

export const KITS = [
  {
    id: 'kit_scout', name: '軽装スカウト', minLv: 1, melee: 'w_knife', blurb: '安価な短機関銃と軽量装備。入門向け',
    equip: {
      primary: W('w_vk5', 'a_9fmj', 30, { sight: 'md_reddot' }),
      secondary: W('w_px9', 'a_9fmj', 15),
      helmet: { id: 'hm_bump' }, armor: { id: 'ar_inner' }, rig: { id: 'rig_belt' }, backpack: { id: 'bp_waist' },
    },
    rig: [I('a_9fmj', 60), I('m_band', 2)],
    pockets: [I('m_kit', 1)],
  },
  {
    id: 'kit_standard', name: '標準突撃', minLv: 8, melee: 'w_knife', blurb: '5.56mm ライフルと中級防具の基本構成',
    equip: {
      primary: W('w_kr556', 'a_556fmj', 30, { sight: 'md_holo', muzzle: 'md_supp556', grip: 'md_vgrip' }),
      secondary: W('w_px9', 'a_9fmj', 15),
      helmet: { id: 'hm_ball' }, armor: { id: 'ar_patrol' }, rig: { id: 'rig_chest' }, backpack: { id: 'bp_sling' },
    },
    rig: [I('a_556fmj', 60), I('a_556fmj', 60), I('m_band', 2)],
    pockets: [I('m_kit', 1), I('m_pain', 1), I('m_gel', 1)],
  },
  {
    id: 'kit_heavy', name: '重装突撃', minLv: 15, melee: 'w_knife', blurb: '徹甲弾とプレートキャリアで正面から押す',
    equip: {
      primary: W('w_kr556', 'a_556ap', 30, { sight: 'md_4x', muzzle: 'md_comp', grip: 'md_agrip', barrel: 'br_kr556_l', tactical: 'md_combo' }),
      secondary: W('w_rv11', 'a_11jsp', 6),
      helmet: { id: 'hm_ball' }, armor: { id: 'ar_plate' }, rig: { id: 'rig_raider' }, backpack: { id: 'bp_assault' },
    },
    rig: [I('a_556ap', 60), I('a_556ap', 60), I('a_11jsp', 24), I('m_band', 2), I('m_kit', 2), I('m_pain', 1)],
    pockets: [I('m_surg', 1), I('m_stim', 1)],
  },
  {
    id: 'kit_marksman', name: '狙撃手', minLv: 15, melee: 'w_knife', blurb: '.338ラプア狙撃銃＋8倍スコープ・消音',
    equip: {
      primary: W('w_lr84', 'a_84fmj', 5, { sight: 'md_8x', muzzle: 'md_supp84', grip: 'md_fg_heavy' }),
      secondary: W('w_px9', 'a_9sub', 15, { muzzle: 'md_supp9' }),
      helmet: { id: 'hm_nv2' }, armor: { id: 'ar_patrol' }, rig: { id: 'rig_tac' }, backpack: { id: 'bp_tac' },
    },
    rig: [I('a_84fmj', 30), I('a_9sub', 30), I('m_band', 2), I('m_kit', 1)],
    pockets: [I('m_pain', 1), I('m_gel', 1)],
  },
  {
    id: 'kit_elite', name: '精鋭', minLv: 25, melee: 'w_knife', blurb: '7.62mm 戦闘ライフル・最上位弾と重装甲',
    equip: {
      primary: W('w_br762', 'a_762m', 20, { sight: 'md_th13', muzzle: 'md_supp762', barrel: 'br_br762_m', grip: 'md_fg_heavy', pgrip: 'md_pg_heavy', tactical: 'md_combo' }),
      secondary: W('w_rv11', 'a_11sc', 6),
      helmet: { id: 'hm_heavy' }, armor: { id: 'ar_elite' }, rig: { id: 'rig_spider' }, backpack: { id: 'bp_raid' },
    },
    rig: [I('a_762m', 60), I('a_762m', 60), I('a_762fmj', 60), I('a_11sc', 24), I('m_band', 2), I('m_kit', 2), I('m_pain', 1), I('m_surg', 1)],
    pockets: [I('m_stim2', 1), I('m_clear2', 1)],
  },
];

/** Dev check: every id exists and every mod fits its weapon. Returns a list of problems. */
export function validateKits() {
  const bad = [];
  const chk = (id, where) => { if (!ITEMS[id]) bad.push(`${where}: unknown ${id}`); };
  for (const k of KITS) {
    for (const [s, e] of Object.entries(k.equip)) {
      chk(e.id, `${k.id}.${s}`);
      if (e.ammoType) chk(e.ammoType, `${k.id}.${s}.ammo`);
      if (ITEMS[e.id]?.caliber && e.ammoType && ITEMS[e.ammoType]?.caliber !== ITEMS[e.id].caliber) bad.push(`${k.id}.${s}: caliber mismatch`);
      for (const m of Object.values(e.mods || {})) { chk(m, `${k.id}.${s}.mod`); if (ITEMS[m] && !modFits(e.id, m)) bad.push(`${k.id}.${s}: ${m} does not fit`); }
    }
    for (const e of [...k.rig, ...k.pockets]) chk(e.id, `${k.id}.supply`);
  }
  return bad;
}
