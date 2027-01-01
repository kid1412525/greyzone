// ============================================================
// GREYZONE — 特別作戦（経済アップデート E12）。入場料を払って既存のマップへ出る。首領が必ず出る。
// 初めて生還した時に称号。何度でも挑めて、生還回数・最短タイム・追加条件つきの回数が残り、回数で勲章（称号）が付く。お金や品は増えない。
// ============================================================
import { spend } from './econ-funds.js';
import { addTitleSource } from './achievements.js';
import { ensureBoss } from './weekly-ops.js';

export const SPECIAL_OPS = [
  { id: 'sop_out', name: '封鎖区の夜会', map: 'outskirts', fee: 1000000, title: '夜会の客' },
  { id: 'sop_dam', name: '灰沢の底', map: 'dam', fee: 5000000, title: '底を見た者' },
  { id: 'sop_ln', name: '最後の打ち上げ', map: 'launch', fee: 20000000, title: '秒読みの立会人' },
  { id: 'sop_ext', name: '極限作戦「灰の果て」', map: 'facility', fee: 100000000, title: '極限を越えた者', hard: true },   // 追加条件が必ず付く
];
/** 追加条件: 敵（首領を含む）の体力が増える。料金は同じ。 */
export const HARD = { name: '敵重装', hp: 1.6 };
/** 通算の生還回数の勲章 */
export const MEDALS = [{ n: 5, title: '作戦の常連' }, { n: 20, title: '作戦の鬼' }, { n: 50, title: '灰域の切り札' }];
export const specialRecord = (p, id) => p?.econ?.sop?.[id] || { clears: 0, hard: 0, best: 0 };
export const specialClears = (p) => Object.values(p?.econ?.sop || {}).reduce((a, r) => a + r.clears, 0);
export const specialOp = (id) => SPECIAL_OPS.find((x) => x.id === id) || null;
export const clearedSpecial = (p) => p?.econ?.special || [];

/** 出撃が始まった時。払えなければ普通の出撃のまま。 */
export function specialStart(game, mapId) {
  const op = specialOp(game.specialChoice), p = game.profile;
  const wantHard = game.specialHard;
  game.specialChoice = null; game.specialRun = null; game.specialHard = false;
  if (!op || !p.econ || op.map !== mapId || game.scavRun || game.ticketRun || game.storyRun || game.rangeMode || !(p.money >= op.fee)) return null;
  spend(p, op.fee, 'admission');
  game.specialRun = op.id;
  game.specialHardRun = !!(op.hard || wantHard);
  if (game.specialHardRun) {   // 首領は後から出るので倍率を置き、もう出ている敵は直接増やす
    game.wopsHpMul = HARD.hp;
    for (const b of game.bots?.bots || []) if (!b.ally && b.health) for (const k of Object.keys(b.health.parts || {})) { const q = b.health.parts[k]; q.hp = Math.round(q.hp * HARD.hp); q.max = Math.round(q.max * HARD.hp); }
  }
  queueMicrotask(() => game.specialRun === op.id && game.state === 'raid' && ensureBoss(game, mapId));
  return op;
}
/** 出撃の終わり。生還は毎回記録し、初めての生還なら作戦を返す。 */
export function specialSettle(game, status) {
  const op = specialOp(game.specialRun), p = game.profile, hard = game.specialHardRun;
  game.specialRun = null; game.specialHardRun = false;
  if (hard) game.wopsHpMul = 1;
  if (!op || status !== 'survived') return null;
  const r = ((p.econ.sop ||= {})[op.id] ||= { clears: 0, hard: 0, best: 0 }), t = Math.round(game.raidT || 0);
  r.clears++; if (hard) r.hard++;
  if (t > 0 && (!r.best || t < r.best)) r.best = t;
  if (clearedSpecial(p).includes(op.id)) return null;
  (p.econ.special ||= []).push(op.id);
  return op;
}
addTitleSource((p) => SPECIAL_OPS.filter((x) => clearedSpecial(p).includes(x.id)).map((x) => ({ id: x.id, jp: x.title, en: 'SPECIAL', tier: 4 })));
addTitleSource((p) => MEDALS.filter((m) => specialClears(p) >= m.n).map((m) => ({ id: `sop_m${m.n}`, jp: m.title, en: 'SPECIAL', tier: 4 })));
