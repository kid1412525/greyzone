// 外観の買い物の支払い。値段表は cosme.js（演出・銘・カウンター）と skins.js の shop（武器専用の装い）。
// 保存に失敗したら、持ち物もお金も買う前に戻す。
import { spend, earn } from './econ-funds.js';
import { ITEMS } from './items.js';
import { SKINS } from './skins.js';
import { FX, PLATES, COUNTER_PRICE, counterId, ownedCosme } from './cosme.js';

export const exclusiveSkins = () => Object.entries(SKINS).filter(([, s]) => s.shop).map(([id, s]) => ({ id, name: s.name, price: s.shop, weapon: s.only, icon: s.icon, desc: s.desc }));
export const counterItem = (weaponId) => (ITEMS[weaponId]?.type === 'weapon' ? { id: counterId(weaponId), name: `撃破数カウンター（${ITEMS[weaponId].short || ITEMS[weaponId].name}）`, price: COUNTER_PRICE, weapon: weaponId } : null);
export function cosmeItem(id) {
  if (id.startsWith('kc_') && ITEMS[id.slice(3)]) return counterItem(id.slice(3));
  return [...exclusiveSkins(), ...FX, ...PLATES].find((x) => x.id === id) || null;
}
export function buyCosme(p, id) {
  const it = cosmeItem(id);
  if (!it || !p.econ || ownedCosme(p).includes(id) || !(p.money >= it.price)) return false;
  const before = p.econ.cosme && structuredClone(p.econ.cosme), skins = p.skins;
  spend(p, it.price, 'decor');
  const c = (p.econ.cosme ||= { own: [] });
  (c.own ||= []).push(id);
  if (SKINS[id] && !(p.skins || []).includes(id)) p.skins = [...(p.skins || []), id];
  if (FX.some((x) => x.id === id)) c.fx = id;
  if (PLATES.some((x) => x.id === id)) c.plate = id;
  if (p.save() === false) { p.econ.cosme = before; p.skins = skins; earn(p, it.price, 'decor'); return false; }
  return true;
}
