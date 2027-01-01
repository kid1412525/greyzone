// ============================================================
// GREYZONE — 超高額の名品（経済アップデート E12 の一部）。見た目（称号）だけで、強さは変わらない。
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
export const ownedPrestige = (p) => p?.econ?.prestige || [];
export function buyPrestige(p, id) {
  const it = PRESTIGE.find((x) => x.id === id);
  if (!it || !p.econ || ownedPrestige(p).includes(id) || !(p.money >= it.price)) return false;
  spend(p, it.price, 'decor');
  (p.econ.prestige ||= []).push(id);
  return true;
}
addTitleSource((p) => PRESTIGE.filter((x) => ownedPrestige(p).includes(x.id)).map((x) => ({ id: x.id, jp: x.title, en: 'PRESTIGE', tier: 4 })));
