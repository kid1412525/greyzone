// ============================================================
// GREYZONE — 特別作戦（経済アップデート E12）。入場料を払って既存のマップへ出る。首領が必ず出る。
// 初めて生還した時に称号。お金や品は増えない（資金の使い道）。
// ============================================================
import { spend } from './econ-funds.js';
import { addTitleSource } from './achievements.js';
import { ensureBoss } from './weekly-ops.js';

export const SPECIAL_OPS = [
  { id: 'sop_out', name: '封鎖区の夜会', map: 'outskirts', fee: 1000000, title: '夜会の客' },
  { id: 'sop_dam', name: '灰沢の底', map: 'dam', fee: 5000000, title: '底を見た者' },
  { id: 'sop_ln', name: '最後の打ち上げ', map: 'launch', fee: 20000000, title: '秒読みの立会人' },
];
export const specialOp = (id) => SPECIAL_OPS.find((x) => x.id === id) || null;
export const clearedSpecial = (p) => p?.econ?.special || [];

/** 出撃が始まった時。払えなければ普通の出撃のまま。 */
export function specialStart(game, mapId) {
  const op = specialOp(game.specialChoice), p = game.profile;
  game.specialChoice = null; game.specialRun = null;
  if (!op || !p.econ || op.map !== mapId || game.scavRun || game.ticketRun || game.storyRun || game.rangeMode || !(p.money >= op.fee)) return null;
  spend(p, op.fee, 'admission');
  game.specialRun = op.id;
  queueMicrotask(() => game.specialRun === op.id && game.state === 'raid' && ensureBoss(game, mapId));
  return op;
}
/** 出撃の終わり。初めての生還なら作戦を返す。 */
export function specialSettle(game, status) {
  const op = specialOp(game.specialRun), p = game.profile;
  game.specialRun = null;
  if (!op || status !== 'survived' || clearedSpecial(p).includes(op.id)) return null;
  (p.econ.special ||= []).push(op.id);
  return op;
}
addTitleSource((p) => SPECIAL_OPS.filter((x) => clearedSpecial(p).includes(x.id)).map((x) => ({ id: x.id, jp: x.title, en: 'SPECIAL', tier: 4 })));
