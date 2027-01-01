// ============================================================
// GREYZONE — 任意の支出先（経済アップデート D）。偵察情報・脱出演出・武器の刻印。
// どれも何度でも使える。お金・品・抽選の率は増えない。払わなくても今まで通り遊べる（強制の税や維持費は無い）。
// ============================================================
import { spend } from './econ-funds.js';
import { sellValue } from './inventory.js';
import { ITEMS } from './items.js';
import { roomKeyOf } from './supply.js';

/** 偵察情報: 中身の価値が高い漁り箱を INTEL_MARKS か所、地図に出す（難度ごとの料金、1出撃ごと） */
export const INTEL_FEE = { normal: 100000, kimitsu: 200000, gokuhi: 400000, zetsumitsu: 800000 };
export const INTEL_MARKS = 3;
/** 脱出演出: 生還した時だけ払う（見た目だけ） */
export const SHOWS = [
  { id: 'flare', name: '信号弾の見送り', fee: 100000 },
  { id: 'fireworks', name: '凱旋の花火', fee: 500000 },
  { id: 'gold', name: '黄金の帰還', fee: 2000000 },
];
export const showBy = (id) => SHOWS.find((x) => x.id === id) || null;
export const ENGRAVE_FEE = 300000, ENGRAVE_MAX = 12;

export const sinkStats = (p) => (p.econ ? (p.econ.sink ||= { spent: 0, intel: 0, shows: 0, engraves: 0 }) : null);
function pay(p, fee, key, kind) {
  if (!p?.econ || !(p.money >= fee)) return false;
  spend(p, fee, kind);
  const s = sinkStats(p); s.spent += fee; s[key]++;
  return true;
}

/** 刻印に使えない字（画面の部品を壊す記号と制御文字）を除いて長さをそろえる */
export const cleanEngrave = (text) => [...String(text ?? '').replace(/[<>&"'`\\\u0000-\u001f\u007f]/g, '').trim()].slice(0, ENGRAVE_MAX).join('');
/** 刻印する（彫り直しも同じ料金）。できなければ false。 */
export function engrave(p, item, text) {
  const t = cleanEngrave(text);
  if (!t || ITEMS[item?.id]?.type !== 'weapon' || item.loan || item.engrave === t) return false;
  if (!pay(p, ENGRAVE_FEE, 'engraves', 'decor')) return false;
  item.engrave = t;
  return true;
}

const worth = (c) => c.grid.items.reduce((a, it) => a + (ITEMS[it.id]?.type === 'cash' ? it.count || 0 : sellValue(it) || 0), 0);
/** 出撃の始め。choice = { intel, show }。略奪者・貸し出し・ストーリー・射撃場では何もしない。 */
export function sinkStart(game, tier) {
  const choice = game.sinkChoice || {}, p = game.profile;
  game.sinkChoice = null; game.intelMarks = null; game.exitShow = null;
  if (game.storyRun || game.rangeMode || game.scavRun || game.ticketRun) return null;
  game.exitShow = showBy(choice.show)?.id || null;
  if (!choice.intel || !pay(p, INTEL_FEE[tier] ?? INTEL_FEE.normal, 'intel', 'intel')) return null;
  const boxes = (game.containers?.list || []).filter((c) => c.kind === 'container' && !c.pockets && c.type !== 'bosscache' && !c.opened && !roomKeyOf(game.world?.lockedRooms || [], c.pos));   // 鍵の部屋は扉の印で分かるので外す
  game.intelMarks = boxes.map((c) => { game.containers.roll(c); return c; }).sort((a, b) => worth(b) - worth(a)).slice(0, INTEL_MARKS);
  return game.intelMarks;
}
/** 出撃の終わり。生還して払えれば演出を返す。 */
export function sinkSettle(game, status) {
  const show = showBy(game.exitShow);
  game.exitShow = null; game.intelMarks = null; game.exitShowShort = 0;
  if (!show || status !== 'survived') return null;
  if (!pay(game.profile, show.fee, 'shows', 'show')) { game.exitShowShort = Math.max(0, show.fee - (game.profile?.money || 0)); return null; }
  return show;
}
