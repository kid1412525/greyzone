// ============================================================
// GREYZONE — 任意の支出先（経済アップデート D）。偵察情報・指名討伐・脱出演出・武器の刻印、支払い前の資金の確認。
// どれも何度でも使える。お金・品・抽選の率は増えない（指名討伐は首領の戦利品を取りに行く手配）。払わなくても今まで通り遊べる。
// ============================================================
import { spend } from './econ-funds.js';
import { sellValue } from './inventory.js';
import { ITEMS } from './items.js';
import { roomKeyOf } from './supply.js';
import { BOSSES } from './bosses.js';
import { KIT_COST } from './econ-save.js';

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
/** 偵察情報の種類（1出撃に1種類。料金はどれも INTEL_FEE）。示せる物が無ければ払わない。 */
export const INTEL_KINDS = [
  { id: 'loot', name: '物資', desc: `中身の価値が高い上位${INTEL_POOL}箱から、ランダムに${INTEL_MARKS}か所`, icon: '¥' },
  { id: 'boss', name: 'ボス', desc: '出現しているボス全員の出撃開始時の居場所', icon: '首' },
  { id: 'foe', name: '敵情', desc: '敵 8 人までの出撃開始時の居場所', icon: '敵' },
  { id: 'exit', name: '脱出', desc: '今使える脱出地点のうち、周りの敵が少ない 3 か所と敵の数', icon: '出' },
];
export const intelKind = (id) => INTEL_KINDS.find((x) => x.id === (id === true ? 'loot' : id)) || null;
/** 指名討伐: 選んだボスを必ず出す（出撃開始時に支払う） */
export const HUNT_FEE = { normal: 500000, kimitsu: 1500000, gokuhi: 4000000, zetsumitsu: 8000000 };
export const huntTargets = (mapId) => Object.values(BOSSES).filter((d) => (d.map || 'outskirts') === mapId);
export const huntOf = (id, mapId) => huntTargets(mapId).find((d) => d.id === id) || null;

// ---------------------------------------------------------------- 支払い前の資金の確認と、資金が少ない人の目安
export { KIT_COST };
export const LOW_FUNDS = KIT_COST * 2;
/** cost を払うと、今の装備をもう一度そろえる目安（最低 LOW_FUNDS）を下回るなら { after, floor }。平気なら null。 */
export function fundsWarning(p, cost) {
  if (!(cost > 0)) return null;
  const floor = Math.max(LOW_FUNDS, Math.round(2 * (p.entryValue?.() || 0))), after = (p.money || 0) - cost;
  return after < floor ? { after, floor } : null;
}
export const warningText = (w) => `注意: 払うと所持金が ₵${Math.max(0, w.after).toLocaleString('ja-JP')} になり、装備をそろえ直す目安 ₵${w.floor.toLocaleString('ja-JP')} を下回る。`;

export const ENGRAVE_FEE = 300000, ENGRAVE_MAX = 12;

export const sinkStats = (p) => (p.econ ? (p.econ.sink ||= { spent: 0, intel: 0, shows: 0, engraves: 0, hunts: 0 }) : null);
function pay(p, fee, key, kind) {
  if (!p?.econ || !(p.money >= fee)) return false;
  spend(p, fee, kind);
  const s = sinkStats(p); s.spent += fee; s[key] = (s[key] || 0) + 1;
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
const at = (pos) => ({ x: pos.x, y: pos.y, z: pos.z });
const foes = (game) => (game.bots?.bots || []).filter((b) => b.alive && !b.ally);
/** 種類ごとの地図の印 { pos, icon, label }。物資だけは箱そのもの（開けると消える）。 */
export function intelMarksFor(game, kind, rnd = ownRandom) {
  if (kind === 'loot') {
    const boxes = intelBoxes(game);
    if (!boxes.length) return [];
    for (const c of boxes) game.containers.preview(c, rnd);
    return intelPick(boxes, rnd);
  }
  if (kind === 'boss') return (game.bosses?.squads || []).filter((S) => S.boss?.alive).map((S) => ({ pos: at(S.boss.pos), icon: '首', label: S.boss.name || S.def?.name || 'ボス' }));
  if (kind === 'foe') {
    const list = foes(game).filter((b) => !b.boss);
    for (let i = 0; i < Math.min(8, list.length); i++) { const j = i + Math.floor(rnd() * (list.length - i)); [list[i], list[j]] = [list[j], list[i]]; }
    return list.slice(0, 8).map((b) => ({ pos: at(b.pos), icon: '敵', label: '敵' }));
  }
  if (kind === 'exit') {
    const near = (e) => foes(game).filter((b) => Math.hypot(b.pos.x - e.x, b.pos.z - e.z) < 45).length;
    return (game.extracts || []).filter((e) => e.open).map((e) => [near(e), e]).sort((a, b) => a[0] - b[0]).slice(0, 3)
      .map(([n, e]) => ({ pos: { x: e.x, y: e.y || 0, z: e.z }, icon: '出', label: `${e.name}（周りの敵 ${n}）` }));
  }
  return [];
}
/** 指名討伐: 選んだボスを出して（もう出ていればそのまま）料金を引く。出せなければ払わない。 */
export function huntStart(game, tier, id) {
  const p = game.profile, d = huntOf(id, game.world?.mapId || 'outskirts'), fee = HUNT_FEE[tier] ?? HUNT_FEE.normal;
  if (!d || !p?.econ || !(p.money >= fee) || !game.bosses) return null;
  let S = game.bosses.squads?.find((x) => x.def?.id === d.id && x.boss?.alive);
  if (!S) { try { S = game.bosses.spawnSquad(d.id, game.spawnPoint); } catch (e) { console.warn('[hunt]', e); S = null; } }
  if (!S || !pay(p, fee, 'hunts', 'admission')) return null;
  return S;
}
/** 出撃の始め。choice = { intel: 種類(true は物資), show, hunt: ボスID }。略奪者・貸し出し・ストーリー・射撃場では何もしない。 */
export function sinkStart(game, tier, rnd = ownRandom) {
  const choice = game.sinkChoice || {}, p = game.profile;
  game.sinkChoice = null; game.intelMarks = null; game.exitShow = null; game.huntTarget = null;
  if (game.storyRun || game.rangeMode || game.scavRun || game.ticketRun) return null;
  game.exitShow = showBy(choice.show)?.id || null;
  if (choice.hunt && !game.bosses?.squads?.some((S) => S.br)) game.huntTarget = huntStart(game, tier, choice.hunt)?.def?.id || null;   // 偵察より先: 指名したボスも印に出る
  const kind = intelKind(choice.intel)?.id;
  if (!kind) return null;
  const fee = INTEL_FEE[tier] ?? INTEL_FEE.normal;
  if (!(p?.econ && p.money >= fee)) return null;
  const marks = intelMarksFor(game, kind, rnd);   // 示せる物が1つも無ければ払わない
  if (!marks.length || !pay(p, fee, 'intel', 'intel')) return null;
  game.intelMarks = marks;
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
