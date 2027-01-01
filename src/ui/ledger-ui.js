// 収支の表示（記録タブの上の欄と、リザルトの1枚）。数は src/raid-ledger.js。
import { stats, groupBy } from '../raid-ledger.js';
import { mapMeta } from '../maps/index.js';
import { RAID_TIERS } from '../high-rate.js';

const yen = (v) => `₵ ${Math.round(v).toLocaleString('ja-JP')}`;
const signed = (v) => `<span class="${v >= 0 ? 'gz-pos' : 'gz-neg'}">${v >= 0 ? '+' : '−'}${yen(Math.abs(v))}</span>`;
const tbl = (head, rows) => `<table style="width:100%;border-collapse:collapse;margin:4px 0 10px;font-size:12px;text-align:right"><tr>${head.map((h) => `<th style="opacity:.65;font-weight:400">${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td style="border-top:1px solid rgba(255,255,255,.08);padding:2px 6px">${c}</td>`).join('')}</tr>`).join('')}</table>`;
const line = (label, s) => [label, `${s.survived}/${s.n}`, signed(s.mean), signed(s.median), signed(s.meanPlain), signed(s.medianPlain)];
const HEAD = ['', '脱出', '純益 平均', '中央値', '大物を除く平均', '中央値'];

export function ledgerHTML(p) {
  const e = p.econ;
  if (!e?.ledger?.length) return '';
  const L = e.ledger, tierName = (t) => RAID_TIERS[t]?.jp || t;
  const assets = e.assets.slice(-14).map(([d, v]) => [d, yen(v)]);
  const d = e.dia;
  return `<div class="gz-rlog"><h4>収支<em>LEDGER</em><span>通算 ${e.sum.n} 回 · 純益の合計 ${signed(e.sum.net)}</span></h4>
    ${tbl(HEAD, [line('直近10戦', stats(L.slice(0, 10))), line('直近50戦', stats(L))])}
    ${tbl(HEAD, groupBy(L, 'tier').map(([k, s]) => line(tierName(k), s)))}
    ${tbl(HEAD, groupBy(L, 'map').map(([k, s]) => line(mapMeta(k).name, s)))}
    ${tbl(['直近の出撃', '純益', '保険の後着', '参加判定額', '総持込額', '実売額'], L.slice(0, 10).map((r, i) => [`${i + 1}回前`, signed(r.net), yen(r.late || 0), yen(r.worn || 0), yen(r.brought || 0), yen(r.sold || 0)]))}
    ${tbl(['日付', '資産（現金＋持ち物の評価）'], assets)}
    ${d && (d.found || d.out) ? `<div style="font-size:12px">ダイヤ: 発見 ${d.found} · 持ち帰り ${d.out} · 死亡保護 ${d.saved}${d.first.found?.raids ? ` · 初発見は ${d.first.found.raids} 出撃目` : ''}</div>` : ''}
  </div>`;
}
export function ledgerResultUI(root, r) {
  const card = root?.querySelector('.gz-res-card');
  if (!card || !r) return;
  const el = document.createElement('div');
  el.className = 'gz-rlog';
  const other = r.fee - (r.entry || 0) - (r.admission || 0) - (r.escort || 0) - (r.intel || 0) - (r.show || 0);
  el.innerHTML = `<h4>収支の内訳（売値で計算）<em>NET</em><span>${signed(r.net)}</span></h4>${tbl(['持ち帰り（売値）', '大物', '現金', '保険の後着', '護衛の分け前'], [[yen(r.found), yen(r.big), yen(r.cash), yen(r.late || 0), yen(r.share || 0)]])}
    ${tbl(['失った装備（買い直し）', '弾薬', '医療品', '投げ物', '修理', '保険料'], [[yen(r.lost), yen(r.ammo || 0), yen(r.med || 0), yen(r.throwable || 0), yen(r.repair), yen(r.insurance)]])}
    ${tbl(['参加費・入場料', '護衛費', '偵察費', '脱出演出費', ...(other ? ['その他'] : [])], [[yen((r.entry || 0) + (r.admission || 0)), yen(r.escort || 0), yen(r.intel || 0), yen(r.show || 0), ...(other ? [yen(other)] : [])]])}
    ${tbl(['参加判定額', '総持込額', '未売却評価額', '実売額'], [[yen(r.worn || 0), yen(r.brought || 0), yen(r.unsold || 0), yen(r.sold || 0)]])}
    <div style="font-size:11px;opacity:.65">実売額はこの出撃のあとに実際に売った額（記録タブに反映）。下の4つ（参加判定額・総持込額・未売却評価額・実売額）は純益に足さない。</div>`;
  const at = card.querySelector('.gz-res-ledger');
  if (at) at.after(el); else card.appendChild(el);
}
