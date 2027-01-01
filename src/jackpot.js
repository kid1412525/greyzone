// ============================================================
// GREYZONE — 新しい赤い戦利品10種（経済アップデート E9）。
// 箱の表には入れず、出撃ごとに1回だけ「出る・出ない」と種類を引き、品が入る大きさの
// 最初に自分で開けた箱に置く。値段は docs/economy/prices.csv（店では買えない）。
// 読み込みの順のため、セーブを読む前に import すること（collectibles.js と同じ）。
// ============================================================
import { ITEMS, LOOT_TABLES } from './items.js';

const L = (name, short, w, h, price, color, desc) => ({ name, short, type: 'loot', w, h, price, rarity: 5, bulky: true, color, desc });
export const JACKPOT_ITEMS = {
  l_empcrown: L('黄金の帝冠', '帝冠', 4, 4, 9800000, '#e8b830', '最後の皇帝が戴いたと伝わる黄金の冠。両腕で抱えるほどの大きさがある。'),
  l_qbit: L('試作型量子演算装置', '量子装置', 4, 4, 8500000, '#5ab8e0', '灰域の研究所が封じた試作機。冷却筒の奥で、まだかすかに動いている。'),
  l_dragon: L('古代皇帝の黄金龍像', '龍像', 3, 3, 7500000, '#d8a028', '玉座の脇に置かれていた黄金の龍。宝珠を爪でつかんでいる。'),
  l_supercore: L('超伝導エネルギーコア', 'コア', 3, 3, 7200000, '#48e0d0', '軍が回収を急いだ超伝導の炉心。容器の中で青い光が輪を描く。'),
  l_regalbox: L('王家の宝石箱', '王家箱', 2, 3, 6800000, '#8a2a48', '王家の紋章が入った宝石箱。蓋を開けると宝石があふれる。'),
  l_goldmask: L('古代文明の黄金仮面', '黄金仮面', 2, 3, 6300000, '#c89a30', '名の失われた文明の葬送の仮面。目には瑠璃がはめられている。'),
  l_atomclock: L('天文観測用原子時計', '原子時計', 3, 2, 6000000, '#9aa8b8', '天文台で使われた原子時計。百万年に一秒も狂わないという。'),
  l_bluesap: L('幻の青色サファイア', '青玉', 1, 2, 5700000, '#2a58d8', '記録にだけ残っていた深い青の原石。光を当てると星が浮かぶ。'),
  l_eternity: L('黄金の懐中時計「永劫」', '永劫', 2, 2, 5500000, '#e0b040', '一度も止まったことがないと言われる黄金の懐中時計。'),
  l_crimsonruby: L('深紅のルビー', '紅玉', 1, 2, 5200000, '#c01830', '血のように濃い大粒のルビー。小さいが、値は桁違いだ。'),
};
export const JACKPOT_IDS = Object.keys(JACKPOT_ITEMS);
for (const [id, d] of Object.entries(JACKPOT_ITEMS)) if (!ITEMS[id]) ITEMS[id] = d;

/** 1出撃で出る率（10種の合計） */
export const JACKPOT_P = { normal: 0.001, kimitsu: 0.002, gokuhi: 0.005, zetsumitsu: 0.01 };

/** 出撃を確定した時に1回だけ引く。結果（id か null）は profile.econ.open に入る。 */
export function drawJackpot(profile, rnd = Math.random) {
  const o = profile.econ?.open;
  if (!o || (o.mode !== 'normal' && o.mode !== 'scav') || o.jackpot !== undefined) return null;
  o.jackpot = rnd() < (JACKPOT_P[o.tier] ?? JACKPOT_P.normal) ? JACKPOT_IDS[Math.floor(rnd() * JACKPOT_IDS.length)] : null;
  return o.jackpot;
}

const NO_BOX = new Set(['jacket', 'toolbox', 'medcase']);
/** この箱に置けるか（もとの大きさに縦か横で収まる） */
export function fitsBox(id, box) {
  const name = box?.table || box?.type, t = LOOT_TABLES[name], d = ITEMS[id];
  if (!t || !d || box.kind !== 'container' || box.pockets || box.type === 'bosscache' || box.botOpened || NO_BOX.has(name)) return false;
  return (t.gw >= d.w && t.gh >= d.h) || (t.gw >= d.h && t.gh >= d.w);
}

/** 自分で箱を開けた時。make = newItem。置いたら品を返す。他の品は消さずに下へずらす。 */
export function placeJackpot(profile, box, make) {
  const o = profile.econ?.open;
  if (!o?.jackpot || o.jackpotPlaced || !box?.grid || !fitsBox(o.jackpot, box)) return null;
  const g = box.grid, rest = g.items.slice(), prize = make(o.jackpot);
  for (const it of rest) g.remove(it);
  g.forceAdd(prize);
  for (const it of rest) g.forceAdd(it);
  o.jackpotPlaced = true;
  return prize;
}
