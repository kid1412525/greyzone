// ============================================================
// GREYZONE — 出撃費用の見積もり。出撃画面の表示と、出撃前の資金の確認が同じ数を使う。何も支払わない。
// 支払いの場所: 保険 = 保険の画面、護衛 = squad.js、参加費 = boss-raid.js、偵察情報 = sinks.js、入場料 = special-op.js、脱出演出 = 生還した時に sinks.js
// ============================================================
import { ROSTER, hiredList } from './squad.js';
import { brFee } from './boss-raid.js';
import { INTEL_FEE, HUNT_FEE, huntOf, showBy } from './sinks.js';
import { specialOp } from './special-op.js';
import { ensureIns, insurableSlots } from './insurance.js';
import { playerLevel } from './progress.js';

export const COST_ROWS = [['entry', '参加費'], ['admission', '入場料'], ['escort', '護衛費'], ['intel', '偵察情報費'], ['hunt', '指名討伐費'], ['insurance', '保険料'], ['other', 'その他']];

/** 保険の画面で最初に選ばれている分の保険料 */
function insuranceGuess(p) {
  const auto = ensureIns(p).auto;
  return insurableSlots(p).filter((r) => auto[r.slot]).reduce((a, r) => a + r.fee, 0);
}
/**
 * mode: 'normal' | 'boss' | 'ops' | 'scav' | 'ticket'。tier = 難度（ボスレイドはその難度）。
 * 返り値: rows（COST_ROWS の順の額）、total（出撃時合計）、fixed（保険料を除く、必ず引かれる額）、money、after、
 *   short（fixed が払えない不足額）、shortIns（保険料まで払うには足りない額）、show（脱出演出。生還した時だけ）、showShort。
 */
export function deployQuote(p, { mode = 'normal', map = 'outskirts', tier = 'normal', special = null, intel = false, show = '', hunt = '', squad = hiredList() } = {}) {
  const own = mode === 'normal' || mode === 'boss' || mode === 'ops', v = { entry: 0, admission: 0, escort: 0, intel: 0, hunt: 0, insurance: 0, other: 0 };
  if (own) {
    let lv = 1; try { lv = playerLevel(p); } catch (e) { /* */ }
    v.escort = squad.reduce((a, id) => a + (ROSTER[id] && lv >= ROSTER[id].lv ? ROSTER[id].price : 0), 0);
    if (mode === 'boss') v.entry = brFee(map, tier);
    if (mode === 'ops') v.admission = specialOp(special)?.fee || 0;
    if (intel && p.econ) v.intel = INTEL_FEE[tier] ?? INTEL_FEE.normal;
    if (hunt && p.econ && mode !== 'boss' && huntOf(hunt, map)) v.hunt = HUNT_FEE[tier] ?? HUNT_FEE.normal;
    v.insurance = insuranceGuess(p);
  }
  const total = COST_ROWS.reduce((a, [k]) => a + v[k], 0), fixed = total - v.insurance, money = p.money || 0, s = own && p.econ ? showBy(show) : null;
  return { rows: v, total, fixed, money, after: money - total, short: Math.max(0, fixed - money), shortIns: Math.max(0, total - money), show: s, showShort: s ? Math.max(0, s.fee - Math.max(0, money - total)) : 0 };
}
/** 足りない時の理由の文（足りていれば ''） */
export function shortReason(q) {
  if (!q.short) return '';
  const parts = COST_ROWS.filter(([k]) => k !== 'insurance' && q.rows[k]).map(([k, n]) => `${n} ₵${q.rows[k].toLocaleString('ja-JP')}`);
  return `資金が ₵${q.short.toLocaleString('ja-JP')} 足りない（${parts.join('＋')} ＝ ₵${q.fixed.toLocaleString('ja-JP')}、所持 ₵${q.money.toLocaleString('ja-JP')}）`;
}
