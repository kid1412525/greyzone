// ============================================================
// GREYZONE — 任意の支出先（経済アップデート D）。偵察情報・脱出演出・武器の刻印。
// どれも何度でも使える。お金・品・抽選の率は増えない。払わなくても今まで通り遊べる（強制の税や維持費は無い）。
// ============================================================
import { spend } from './econ-funds.js';
import { sellValue } from './inventory.js';
import { ITEMS } from './items.js';
import { roomKeyOf } from './supply.js';

/** 偵察情報: 中身の価値が高い上位 INTEL_POOL 箱から、重複なしで INTEL_MARKS か所を選んで地図に出す（難度ごとの料金、1出撃ごと） */
export const INTEL_FEE = { normal: 100000, kimitsu: 200000, gokuhi: 400000, zetsumitsu: 800000 };
export const INTEL_MARKS = 3, INTEL_POOL = 10;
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
/** 偵察の抽選はゲームの乱数（Math.random）と別: 頼んでも頼まなくても、ダイヤ・敵・その後の抽選の並びは変わらない */
const ownRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
/** 対象の箱。鍵の部屋（扉の印で分かる）、ボスレイドの報酬ケース、開けた箱は外す */
export const intelBoxes = (game) => (game.containers?.list || []).filter((c) => c.kind === 'container' && !c.pockets && c.type !== 'bosscache' && !c.opened && !roomKeyOf(game.world?.lockedRooms || [], c.pos));
/** 価値の高い上位 INTEL_POOL 個から、重複なしで INTEL_MARKS 個。候補が足りなければある分だけ。 */
export function intelPick(boxes, rnd = ownRandom) {
  const top = boxes.map((c) => [worth(c), c]).sort((a, b) => b[0] - a[0]).slice(0, INTEL_POOL).map((x) => x[1]);
  const n = Math.min(INTEL_MARKS, top.length);
  for (let i = 0; i < n; i++) { const j = i + Math.floor(rnd() * (top.length - i)); [top[i], top[j]] = [top[j], top[i]]; }
  return top.slice(0, n);
}
/** 出撃の始め。choice = { intel, show }。略奪者・貸し出し・ストーリー・射撃場では何もしない。 */
export function sinkStart(game, tier, rnd = ownRandom) {
  const choice = game.sinkChoice || {}, p = game.profile;
  game.sinkChoice = null; game.intelMarks = null; game.exitShow = null;
  if (game.storyRun || game.rangeMode || game.scavRun || game.ticketRun) return null;
  game.exitShow = showBy(choice.show)?.id || null;
  if (!choice.intel) return null;
  const boxes = intelBoxes(game);   // 示せる箱が1つも無ければ払わない
  if (!boxes.length || !pay(p, INTEL_FEE[tier] ?? INTEL_FEE.normal, 'intel', 'intel')) return null;
  for (const c of boxes) game.containers.preview(c, rnd);
  game.intelMarks = intelPick(boxes, rnd);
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
