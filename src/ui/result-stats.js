// 戦闘記録の表（リザルトと記録タブの詳細で同じ物）。値は src/raid-track.js が出撃中に数えたもの。
import './result-screen.css';
import { ITEMS } from '../items.js';
import { PART_LABEL, PARTS } from '../combat.js';
import { hpn } from '../hp-scale.js';
import { total } from '../raid-track.js';

const num = (v) => Math.round(v).toLocaleString('ja-JP');
const name = (id) => ITEMS[id]?.name || id;

export function statsHTML({ dealt = {}, taken = {}, shots = {} } = {}) {
  const d = total(dealt), t = total(taken), ammo = Object.entries(shots).sort((a, b) => b[1] - a[1]);
  const cell = (side, p) => (side[p] ? `<td>${side[p][0]}</td><td>${num(hpn(side[p][1]))}</td>` : '<td class="rs-zero">0</td><td class="rs-zero">0</td>');
  const parts = PARTS.filter((p) => dealt[p] || taken[p]);
  return `<div class="rs-sums">
      <div><span>与ダメージ</span><b>${num(hpn(d.dmg))}</b><small>命中 ${num(d.n)} 回</small></div>
      <div><span>被ダメージ</span><b>${num(hpn(t.dmg))}</b><small>被弾 ${num(t.n)} 回</small></div>
      <div><span>撃った弾</span><b>${num(ammo.reduce((a, [, n]) => a + n, 0))}</b><small>発</small></div>
    </div>
    <div class="rs-cols">
      <div><h5>部位別</h5>${parts.length ? `<table class="rs-tbl"><thead><tr><th>部位</th><th>命中</th><th>与ダメージ</th><th>被弾</th><th>被ダメージ</th></tr></thead><tbody>${parts.map((p) => `<tr><th>${PART_LABEL[p]}</th>${cell(dealt, p)}${cell(taken, p)}</tr>`).join('')}</tbody></table>` : '<div class="rs-none">命中・被弾の記録なし</div>'}</div>
      <div><h5>使用弾薬</h5>${ammo.length ? `<table class="rs-tbl"><tbody>${ammo.map(([id, n]) => `<tr><th>${name(id)}</th><td>${num(n)} 発</td></tr>`).join('')}</tbody></table>` : '<div class="rs-none">射撃なし</div>'}</div>
    </div>
    <p class="rs-note">ダメージは体力100の換算。与ダメージは命中した威力の合計（1発ごとに相手の残り体力まで）、被ダメージは実際に減った体力。出血と、瀕死で倒れている間の分は数えていない。近接と投げ物は与ダメージに含み、撃った弾には含まない。</p>`;
}
