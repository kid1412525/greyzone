// コレクション品 tooltip row: 「展示 Lv x/3」 + what is needed next (collection.js shelves).
import { isDisplayable, shelfState } from '../collection.js';

/** Tooltip row html for a displayable item id ('' otherwise). */
export function collectTipRow(id) {
  try {
    if (!isDisplayable(id)) return '';
    const P = typeof window !== 'undefined' ? window.game?.profile : null;
    const s = P ? shelfState(P, id) : null;
    const lv = s ? s.lv : 0;
    const hint = !s ? '' : s.max ? '最大レベル' : s.firNeeded ? '1個目は持ち帰り品が必要' : `次のLvまであと ${s.toNext}個`;
    return `<div class="gz-tt-row gz-hi"><span>コレクション品<em>COLLECTION</em></span><b>展示 Lv ${lv}/3</b></div>${hint ? `<div class="gz-tt-row"><span style="white-space:normal">${hint}</span></div>` : ''}`;
  } catch (e) { return ''; }
}
