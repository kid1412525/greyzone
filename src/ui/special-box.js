// マップ選択の「特別作戦」の欄と、選んだ作戦の受け渡し。
import { SPECIAL_OPS, HARD, clearedSpecial, specialRecord } from '../special-op.js';
import { mapMeta } from '../maps/index.js';

let pending = null, hard = false;
export const takeSpecialChoice = () => { const v = pending; pending = null; return v; };
export const takeSpecialHard = () => { const v = hard; hard = false; return v; };
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const record = (p, o) => { const r = specialRecord(p, o.id); return r.clears ? `<small style="display:block;opacity:.7">生還${r.clears}回・最短${mmss(r.best)}${r.hard ? `・${HARD.name}${r.hard}回` : ''}</small>` : ''; };
/** 追加条件の切り替え。押されたら true */
export function hardClick(target) {
  const b = target.closest('[data-sophard]');
  if (!b) return false;
  hard = !hard; b.setAttribute('aria-pressed', hard); b.classList.toggle('gz-btn-primary', hard);
  b.textContent = `追加条件「${HARD.name}」: ${hard ? 'あり' : 'なし'}`;
  return true;
}

export function specialBoxHTML(game) {
  const p = game?.profile;
  if (!p?.econ) return '';
  const done = clearedSpecial(p);
  hard = false;
  return `<div class="gz-scav-box" data-special-box><div class="gz-scav-info"><b>特別作戦<em>SPECIAL OPERATION</em></b>
    <span>入場料を払って出撃。首領が必ず出る。初生還で称号。装備は普段の出撃と同じ（失う）。何度でも挑めて、記録と勲章が残る。追加条件「敵重装」は敵の体力が1.6倍（極限作戦は必ず付く）。</span></div><div>${SPECIAL_OPS.map((o) => `<button class="gz-btn" data-special="${o.id}" ${p.money >= o.fee ? '' : 'disabled'}>${done.includes(o.id) ? '✓ ' : ''}${o.name}（${mapMeta(o.map).name}）₵${o.fee.toLocaleString('ja-JP')}${record(p, o)}</button>`).join(' ')} <button class="gz-btn" style="margin-top:8px;border-style:dashed" data-sophard aria-pressed="false">追加条件「${HARD.name}」: なし</button></div></div>`;
}
/** 押されたら作戦を覚えて、その作戦を返す */
export function specialClick(target) {
  const b = target.closest('[data-special]');
  if (!b || b.disabled) return null;
  pending = b.dataset.special;
  return SPECIAL_OPS.find((o) => o.id === pending);
}
