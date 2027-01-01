// ============================================================
// GREYZONE — 超高額の名品・限定塗装・手袋と袖の色・展示室の内装（経済アップデート E12）。見た目だけで、強さは変わらない。
// 買った物は profile.econ.prestige に残り、1つにつき1回だけ引き落とす。
// ============================================================
import { spend } from './econ-funds.js';
import { addTitleSource } from './achievements.js';

export const PRESTIGE = [
  { id: 'pr_plate', name: '真鍮の表札', title: '住人', price: 500000 },
  { id: 'pr_map', name: '灰域の大地図', title: '地図の持ち主', price: 2000000 },
  { id: 'pr_cellar', name: '地下の酒蔵', title: '酒蔵の主', price: 8000000 },
  { id: 'pr_fountain', name: '中庭の噴水', title: '篤志家', price: 25000000 },
  { id: 'pr_gallery', name: '私設美術館', title: '蒐集卿', price: 80000000 },
  { id: 'pr_tower', name: '監視塔の鐘', title: '灰域の名士', price: 200000000 },
  { id: 'pr_city', name: '復興の礎', title: '灰域を興した者', price: 500000000 },
];
/** 限定塗装（src/skins.js の limited）。買うと全武器に使える。 */
export const LIMITED = [
  { id: 'lim_obsidian', name: '限定塗装「黒曜」', price: 10000000 },
  { id: 'lim_platinum', name: '限定塗装「白金」', price: 60000000 },
  { id: 'lim_dawn', name: '限定塗装「黎明」', price: 150000000 },
];
/** 衣装: 一人称の手袋と袖の色（宇宙服など専用の服を着る場所では変わらない）。color はテクスチャに掛ける色。 */
export const OUTFITS = [
  { id: 'of_sand', name: '砂色の作業服', price: 300000, color: '#ffe0b0' },
  { id: 'of_navy', name: '紺の野戦服', price: 1500000, color: '#8ea4d8' },
  { id: 'of_crimson', name: '深紅の礼装手袋', price: 8000000, color: '#d06868' },
  { id: 'of_black', name: '漆黒の特注装備', price: 30000000, color: '#5c5c64' },
];
/** 展示室（コレクションルーム）の内装。color は台座の布の色。 */
export const HALL = [
  { id: 'hl_navy', name: '展示室の内装「群青」', price: 5000000, color: '#14306a' },
  { id: 'hl_gold', name: '展示室の内装「金箔」', price: 100000000, color: '#8a6a1c' },
];
const ALL = [...PRESTIGE, ...LIMITED, ...OUTFITS, ...HALL];
export const ownedPrestige = (p) => p?.econ?.prestige || [];
export function buyPrestige(p, id) {
  const it = ALL.find((x) => x.id === id);
  if (!it || !p.econ || ownedPrestige(p).includes(id) || !(p.money >= it.price)) return false;
  spend(p, it.price, 'decor');
  (p.econ.prestige ||= []).push(id);
  if (LIMITED.includes(it) && !(p.skins || []).includes(id)) p.skins = [...(p.skins || []), id];
  if (OUTFITS.includes(it)) p.econ.outfit = id;
  if (HALL.includes(it)) p.econ.hall = id;
  return true;
}
/** 着る・飾る。持っていないもの、null は標準に戻す。 */
export function useLook(p, key, id) {
  if (!p.econ || (id && !ownedPrestige(p).includes(id))) return false;
  p.econ[key] = id || null;
  return true;
}
export const outfitColor = (p) => OUTFITS.find((x) => x.id === p?.econ?.outfit)?.color || '#ffffff';
export const hallColor = (p) => HALL.find((x) => x.id === p?.econ?.hall)?.color || null;
addTitleSource((p) => PRESTIGE.filter((x) => ownedPrestige(p).includes(x.id)).map((x) => ({ id: x.id, jp: x.title, en: 'PRESTIGE', tier: 4 })));
