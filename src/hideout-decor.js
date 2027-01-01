// ============================================================
// GREYZONE — 拠点の模様替え (hideout decor): catalogue + ownership.
// A money sink with no stat effects. Every decor item has a fixed slot in the
// 3D room (src/hideout-decor3d.js builds the models); a slot shows one item at
// a time, so items sharing a slot are alternatives (e.g. three rugs).
// State: profile.decor = { owned: [id], on: { slot: id } } (plain JSON, saved
// by Profile toJSON / fromJSON). Unknown ids (removed items, newer saves) are
// kept in `owned` but never shown or equipped.
// UI: src/ui/decor-ui.js (拠点 tab → 模様替え).
// ============================================================
import { spend } from './econ-funds.js';
import { playerLevel } from './progress.js';

export const DECOR_CATS = [
  ['light', '照明', 'LIGHTING'],
  ['wall', '壁', 'WALL'],
  ['floor', '床', 'FLOOR'],
  ['furn', '家具', 'FURNITURE'],
];

/** Slots: name, category, focus point f (world) and the camera position used to show it (cam). */
export const DECOR_SLOTS = {
  ceil: { jp: '天井', f: [0.6, 3.0, 0.4], cam: [-1.6, 1.5, 5.0] },
  neon: { jp: 'ネオン', f: [5.0, 2.55, 5.9], cam: [3.0, 1.75, 1.3] },
  lamp: { jp: 'ラウンジの照明', f: [6.42, 1.2, 5.5], cam: [4.2, 1.55, 2.4] },
  alert: { jp: '南東の壁', f: [9.0, 2.9, 5.85], cam: [6.0, 1.7, 2.0] },
  poster: { jp: 'ポスター', f: [2.75, 2.3, 5.95], cam: [1.0, 1.7, 2.8] },
  flag: { jp: '旗', f: [6.85, 2.4, 5.95], cam: [4.4, 1.7, 2.3] },
  map: { jp: '西の壁', f: [-9.95, 2.75, 2.9], cam: [-5.4, 1.85, 0.9] },
  clock: { jp: '時計', f: [1.85, 2.95, -5.74], cam: [0.2, 1.75, -2.6] },
  mount: { jp: '東の壁', f: [9.95, 2.8, -3.2], cam: [6.0, 1.9, -1.3] },
  rug: { jp: 'ラグ', f: [5.0, 0.15, 3.8], cam: [2.0, 2.5, 0.8] },
  runner: { jp: '中央通路', f: [0, 0.1, 0.2], cam: [-1.1, 2.7, 5.2] },
  sofa: { jp: 'ソファ', f: [5.0, 0.6, 5.2], cam: [3.0, 1.65, 1.8] },
  chair: { jp: 'いす', f: [2.95, 0.6, 3.75], cam: [4.8, 1.6, 1.4] },
  arcade: { jp: 'ゲーム機', f: [2.1, 1.05, 5.6], cam: [3.8, 1.6, 2.8] },
  music: { jp: '音楽', f: [7.15, 0.95, 5.6], cam: [5.2, 1.6, 2.7] },
  plant: { jp: '植物', f: [3.6, 0.75, 5.6], cam: [1.8, 1.5, 3.2] },
  fridge: { jp: '冷蔵庫', f: [2.93, 0.9, 5.6], cam: [4.4, 1.6, 3.0] },
  bag: { jp: 'トレーニング', f: [-5.8, 1.3, 1.4], cam: [-2.6, 1.7, 0.0] },
  aquarium: { jp: '水槽', f: [8.45, 1.1, 5.7], cam: [6.2, 1.55, 3.2] },
  statue: { jp: '像', f: [3.4, 1.0, 1.75], cam: [0.8, 1.7, 4.0] },
};

/** The catalogue. price ₵ · lv: player level needed to buy (0 = none). */
export const DECOR = [
  // 照明
  { id: 'garland', cat: 'light', slot: 'ceil', name: '電飾ガーランド', en: 'STRING LIGHTS', price: 350000, lv: 0, blurb: '天井の梁に色電球を張り巡らせる。' },
  { id: 'lantern', cat: 'light', slot: 'ceil', name: '紅提灯', en: 'RED LANTERNS', price: 1200000, lv: 10, blurb: '梁から吊るす赤い提灯。' },
  { id: 'neon', cat: 'light', slot: 'neon', name: 'ネオン看板「灰域」', en: 'NEON SIGN', price: 2800000, lv: 15, blurb: 'ソファの上で光るネオン管。' },
  { id: 'lamp', cat: 'light', slot: 'lamp', name: '暖色フロアランプ', en: 'FLOOR LAMP', price: 450000, lv: 0, blurb: 'ラウンジを暖かく照らす。' },
  { id: 'alert', cat: 'light', slot: 'alert', name: '回転警告灯', en: 'ALERT BEACON', price: 300000, lv: 0, blurb: '赤い光がゆっくり回る。' },
  // 壁
  { id: 'poster_recruit', cat: 'wall', slot: 'poster', name: '募兵ポスター', en: 'RECRUIT POSTER', price: 200000, lv: 0, blurb: '「灰域はキミを待っている」' },
  { id: 'poster_tour', cat: 'wall', slot: 'poster', name: '観光ポスター', en: 'TRAVEL POSTER', price: 280000, lv: 0, blurb: '「ようこそ灰域へ」皮肉の効いた一枚。' },
  { id: 'flag', cat: 'wall', slot: 'flag', name: '部隊旗', en: 'UNIT FLAG', price: 650000, lv: 0, blurb: '第七避難壕の部隊章。' },
  // 討伐工房 (src/boss-forge.js): not for money
  { id: 'flag_hunt', cat: 'wall', slot: 'flag', name: '討伐旗', en: 'HUNT BANNER', price: 0, lv: 0, forge: true, blurb: '三人の首領を討った者の旗。' },
  { id: 'poster_hunt', cat: 'wall', slot: 'poster', name: '手配書「討伐済」', en: 'WANTED — CLOSED', price: 0, lv: 0, forge: true, blurb: '首領の手配書に朱の判。' },
  { id: 'neon_hunt', cat: 'light', slot: 'neon', name: 'ネオン看板「討伐」', en: 'NEON SIGN', price: 0, lv: 0, forge: true, blurb: '赤く脈打つネオン管。' },
  { id: 'opmap', cat: 'wall', slot: 'map', name: '大型作戦地図', en: 'WALL MAP', price: 1500000, lv: 8, blurb: '西の壁一面の区域図。' },
  { id: 'clock', cat: 'wall', slot: 'clock', name: '壁掛け時計', en: 'WALL CLOCK', price: 400000, lv: 0, blurb: '今の時刻を指す。' },
  { id: 'boar', cat: 'wall', slot: 'mount', name: '猪の剥製', en: 'MOUNTED BOAR', price: 3800000, lv: 20, blurb: '作業台の上の狩猟記念品。' },
  // 床
  { id: 'rug_mil', cat: 'floor', slot: 'rug', name: '軍用ラグ', en: 'ARMY RUG', price: 250000, lv: 0, blurb: 'オリーブ色の厚手ラグ。' },
  { id: 'rug_persia', cat: 'floor', slot: 'rug', name: 'ペルシャ絨毯', en: 'PERSIAN RUG', price: 2200000, lv: 12, blurb: '闇市で見つけた本物。' },
  { id: 'rug_bear', cat: 'floor', slot: 'rug', name: '熊の毛皮', en: 'BEARSKIN RUG', price: 7500000, lv: 30, blurb: '牙をむいた大熊の毛皮。' },
  { id: 'carpet', cat: 'floor', slot: 'runner', name: 'レッドカーペット', en: 'RED CARPET', price: 4200000, lv: 18, blurb: '出撃ゲートまで続く赤絨毯。' },
  // 家具
  { id: 'sofa', cat: 'furn', slot: 'sofa', name: '革張りソファ', en: 'LEATHER SOFA', price: 1500000, lv: 0, blurb: '使い込んだ三人掛けとローテーブル。' },
  { id: 'chester', cat: 'furn', slot: 'sofa', name: 'チェスターフィールド', en: 'CHESTERFIELD', price: 9500000, lv: 35, blurb: '鋲打ちの高級ソファとガラス卓。' },
  { id: 'armchair', cat: 'furn', slot: 'chair', name: 'アームチェア', en: 'ARMCHAIR', price: 700000, lv: 0, blurb: 'くたびれた一人掛け。' },
  { id: 'arcade', cat: 'furn', slot: 'arcade', name: 'アーケード筐体', en: 'ARCADE CABINET', price: 4500000, lv: 15, blurb: '画面が光る古いゲーム機。' },
  { id: 'jukebox', cat: 'furn', slot: 'music', name: 'ジュークボックス', en: 'JUKEBOX', price: 3200000, lv: 10, blurb: '色が移ろう光の管。' },
  { id: 'plant', cat: 'furn', slot: 'plant', name: '観葉植物', en: 'HOUSE PLANTS', price: 220000, lv: 0, blurb: '地下でも育つ鉢植えを三つ。' },
  { id: 'fridge', cat: 'furn', slot: 'fridge', name: '冷蔵庫', en: 'RETRO FRIDGE', price: 800000, lv: 0, blurb: '冷えた飲み物はいつでも。' },
  { id: 'sandbag', cat: 'furn', slot: 'bag', name: 'サンドバッグ', en: 'PUNCHING BAG', price: 550000, lv: 0, blurb: '梁から吊るすトレーニング用。' },
  { id: 'aquarium', cat: 'furn', slot: 'aquarium', name: '熱帯魚の水槽', en: 'AQUARIUM', price: 12000000, lv: 25, blurb: '光る水槽で魚が泳ぐ。' },
  { id: 'heron', cat: 'furn', slot: 'statue', name: '黄金の灰鷺像', en: 'GOLDEN HERON', price: 20000000, lv: 40, blurb: '富の証。大理石の台座付き。' },
];
export const DECOR_BY_ID = Object.fromEntries(DECOR.map((d) => [d.id, d]));

/** Normalise profile.decor (shape only; unknown ids are kept but ignored). */
export function ensureDecor(p) {
  if (!p) return { owned: [], on: {} };
  let s = p.decor;
  if (!s || typeof s !== 'object') s = p.decor = { owned: [], on: {} };
  if (!Array.isArray(s.owned)) s.owned = [];
  s.owned = [...new Set(s.owned.filter((x) => typeof x === 'string'))];
  if (!s.on || typeof s.on !== 'object' || Array.isArray(s.on)) s.on = {};
  return s;
}

export const decorOwned = (p, id) => ensureDecor(p).owned.includes(id);
/** Level needed to buy `id` (0 when unlocked for this profile). */
export function decorLockLv(p, id) {
  const d = DECOR_BY_ID[id]; if (!d || !d.lv) return 0;
  let lv = 1; try { lv = playerLevel(p); } catch (e) { /* progress not ready */ }
  return lv >= d.lv ? 0 : d.lv;
}

/** Slot → id of what is on display (only known, owned items in their own slot). */
export function decorShown(p) {
  const s = ensureDecor(p), out = {};
  for (const [slot, id] of Object.entries(s.on)) {
    const d = DECOR_BY_ID[id];
    if (d && d.slot === slot && DECOR_SLOTS[slot] && s.owned.includes(id)) out[slot] = id;
  }
  return out;
}
export const decorIsOn = (p, id) => { const d = DECOR_BY_ID[id]; return !!d && decorShown(p)[d.slot] === id; };

/** Buy (money only, no stash space needed). Returns { ok, why }. Equips it. */
export function buyDecor(p, id) {
  const d = DECOR_BY_ID[id];
  if (!d || !p) return { ok: false, why: 'この品はない' };
  const s = ensureDecor(p);
  if (s.owned.includes(id)) return { ok: false, why: '購入済み' };
  if (d.forge) return { ok: false, why: '討伐工房で製作する' };
  const lock = decorLockLv(p, id);
  if (lock) return { ok: false, why: `レベル${lock}で購入できる` };
  if ((p.money || 0) < d.price) return { ok: false, why: '資金が足りない' };
  spend(p, d.price, 'decor');
  s.owned.push(id);
  s.on[d.slot] = id;
  return { ok: true };
}
export function equipDecor(p, id) {
  const d = DECOR_BY_ID[id]; if (!d || !decorOwned(p, id)) return false;
  ensureDecor(p).on[d.slot] = id;
  return true;
}
export function unequipDecor(p, id) {
  const d = DECOR_BY_ID[id], s = ensureDecor(p);
  if (!d || s.on[d.slot] !== id) return false;
  delete s.on[d.slot];
  return true;
}
