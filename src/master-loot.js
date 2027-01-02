// MASTER CUSTOM の実物まわり: 完成判定・保険の基準額・絶密ボスの所持。公開（MASTER_LIVE）まで何もしない。
import { ITEMS } from './items.js';
import { newItem, defaultAmmo, SLOTS } from './inventory.js';
import { MASTER, isMasterLive } from './master-custom.js';
import { masterState, wstats, isSignature } from './mods.js';
import { weaponId } from './weapon-stats.js';
import { shopPrice, refPrice } from './economy.js';
import { CRAFT_COST } from './master-parts.js';

export const MASTER_FEE = 0.2, MASTER_CHANCE = 0.65, MASTER_DELAY = 2;   // 保険料20%・返還65%・2出撃後

export const isMasterGun = (it) => isMasterLive() && !!it?.mods && ITEMS[it.id]?.type === 'weapon' && masterState(it).done;

/** 保険の基準額 = 作り直しにかかる現金。専用品は店頭価格か討伐工房の製作費、ほかの部品は基準価値。
 *  非売の銃（羅刹・白虹・宵闇）は素材だけで作るので0。製作の無い非売品（M7・天穹の銃身）は基準価値 */
export function masterBasis(it) {
  const cost = (id) => shopPrice(id) ?? CRAFT_COST[id] ?? (ITEMS[id].type === 'weapon' ? 0 : refPrice(id));
  let v = cost(weaponId(it));
  for (const m of Object.values(it.mods || {})) if (m) v += isSignature(ITEMS[m.id]) ? cost(m.id) : refPrice(m.id);
  return v;
}

/** 持っている品を全部たどる（入れ子と、受取箱・保険の返却待ちも） */
export function eachOwned(p, fn) {
  const walk = (it) => { if (!it) return; fn(it); for (const c of it.grid?.items || []) walk(c); };
  for (const s of SLOTS) walk(p.equip?.[s]);
  for (const g of [p.stash, p.pockets, p.secure, p.keys]) for (const it of g?.items || []) walk(it);
  for (const b of p.boxes || []) walk(b);
}
export function ownsMaster(p, id) {
  let yes = false;
  const see = (it) => { if (it && weaponId(it) === id && isMasterGun(it)) yes = true; };
  eachOwned(p, see);
  for (const m of p.base?.mail || []) see(m.item);
  for (const c of p.insurance?.claims || []) see(c.item);
  return yes;
}

/** 対応するボス → 武器。絶密のこのボス1体につき 0.5% で完成品を持っている（通常敵・精鋭は持たない） */
export const BOSS_MASTER = { cmd: 'w_m7', snp: 'w_mrad', kmb: 'w_kb', kng: 'w_rasetsu', hsm: 'w_hakko', obr: 'w_yoiyami' };
export const MASTER_DROP_CHANCE = 0.005;

/** 完成済みの銃を1丁作る。部品がまだゲームに無い銃は null */
export function makeMaster(id) {
  const M = MASTER[id];
  if (!M || !ITEMS[id] || Object.values(M.need).some((part) => !ITEMS[part])) return null;
  const it = newItem(id);
  it.mods = Object.fromEntries(Object.entries(M.need).map(([slot, part]) => [slot, newItem(part)]));
  if (!masterState(it).done) return null;
  it.ammoType = defaultAmmo(ITEMS[id].caliber);
  it.loaded = wstats(it).mag;
  if (ITEMS[id].skin) it.skin = ITEMS[id].skin;
  it.mcFrom = 'boss';
  return it;
}

const spawned = new WeakMap();   // 出撃（ボスの指揮役）ごとに出した銃
/** ボスの死体に入れる完成品か null。持っている間と、同じ出撃の2丁目は出さない（同じ完成品を重ねない） */
export function rollMasterDrop({ boss, tier, profile, raid, rnd = Math.random }) {
  const id = BOSS_MASTER[boss];
  if (!isMasterLive() || tier !== 'zetsumitsu' || !id || rnd() >= MASTER_DROP_CHANCE) return null;
  let done = spawned.get(raid);
  if (!done) spawned.set(raid, (done = new Set()));
  if (done.has(id) || (profile && ownsMaster(profile, id))) return null;
  const it = makeMaster(id);
  if (it) done.add(id);
  return it;
}
