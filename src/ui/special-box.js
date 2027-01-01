// マップ選択の「特別作戦」の欄と、選んだ作戦の受け渡し。
import { SPECIAL_OPS, clearedSpecial } from '../special-op.js';
import { mapMeta } from '../maps/index.js';

let pending = null;
export const takeSpecialChoice = () => { const v = pending; pending = null; return v; };

export function specialBoxHTML(game) {
  const p = game?.profile;
  if (!p?.econ) return '';
  const done = clearedSpecial(p);
  return `<div class="gz-scav-box" data-special-box><div class="gz-scav-info"><b>特別作戦<em>SPECIAL OPERATION</em></b>
    <span>入場料を払って出撃。首領が必ず出る。初生還で称号。装備は普段の出撃と同じ（失う）。</span></div><div>${SPECIAL_OPS.map((o) => `<button class="gz-btn" data-special="${o.id}" ${p.money >= o.fee ? '' : 'disabled'}>${done.includes(o.id) ? '✓ ' : ''}${o.name}（${mapMeta(o.map).name}）₵${o.fee.toLocaleString('ja-JP')}</button>`).join(' ')}</div></div>`;
}
/** 押されたら作戦を覚えて、その作戦を返す */
export function specialClick(target) {
  const b = target.closest('[data-special]');
  if (!b || b.disabled) return null;
  pending = b.dataset.special;
  return SPECIAL_OPS.find((o) => o.id === pending);
}
