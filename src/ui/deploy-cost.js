// 出撃費用の内訳の表示（新旧の出撃画面で同じもの）。数は src/deploy-quote.js。
import { COST_ROWS } from '../deploy-quote.js';
import './deploy-cost.css';

const yen = (n) => `${n < 0 ? '−' : ''}₵${Math.abs(Math.round(n)).toLocaleString('ja-JP')}`;

export function costHTML(q, { title = '出撃時合計' } = {}) {
  const items = COST_ROWS.map(([k, n]) => `<span class="${q.rows[k] ? 'on' : ''}"${k === 'insurance' ? ' title="次の保険の画面で、最初に選ばれている分の見込み。そこで変えられる"' : k === 'other' ? ' title="ほかに出撃時に引かれる費用はない（有料の脱出地点は、出撃中に拾った現金で払う）"' : ''}>${n}${k === 'insurance' ? '(見込)' : ''}<b>${yen(q.rows[k])}</b></span>`).join('');
  return `<div class="dq"><p class="dq-sum">${title} <b>${yen(q.total)}</b><em>出撃後の所持金 <b class="${q.after < 0 ? 'dq-no' : ''}">${yen(q.after)}</b></em></p><div class="dq-rows">${items}</div>
    <p class="dq-later">生還時の追加費用 <b>${yen(q.show ? q.show.fee : 0)}</b>${q.show ? `（脱出演出「${q.show.name}」）${q.showShort ? `<i class="dq-no">現金を持ち帰らないと ${yen(q.showShort)} 不足 → 演出なし</i>` : ''}` : '（脱出演出を頼んだ時だけ）'}</p>
    ${!q.short && q.shortIns ? `<p class="dq-no">保険料まで払うには ${yen(q.shortIns)} 不足（保険の画面で減らせる）</p>` : ''}</div>`;
}
