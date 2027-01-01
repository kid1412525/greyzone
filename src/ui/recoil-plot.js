// 改造画面の反動パターンと距離ごとの目安。計算はゲームの発射と同じ recoil-core.js（覗き・立ち、手で抑えない、乱数は平均）。
import { ITEMS } from '../items.js';
import { gunPath, partMul, previewPath } from '../recoil-core.js';
import { patternOf, isSingleShot } from '../recoil-data.js';

const CHEST = 0.2, DISTS = [10, 30, 50], W = 258, H = 176, X_ZOOM = 3;

/** s: wstats の結果。手で抑えない時の通り道（ラジアン、[縦, 横] の累計） */
function pathOf(s, ammoId, shots) {
  const def = ITEMS[s._wid], cycled = isSingleShot(s), single = isSingleShot(s, s.modes[0]);
  const path = gunPath(s, def, patternOf(s._wid), cycled, single);
  return previewPath(path, partMul(s, def), 0.8 * (ITEMS[ammoId]?.recoil || 1), shots);
}
/** 胸（半径20cm）の中心を狙って撃ち続けた時、続けて胸に入る発数（1発目は狙いの位置） */
function onChest(P, dist) {
  let n = 1;
  while (n <= P.length && Math.hypot(Math.tan(P[n - 1][0]), Math.tan(P[n - 1][1])) * dist <= CHEST) n++;
  return Math.min(n, P.length);
}

/** stock: 改造なし, now: この構成（どちらも wstats） */
export function recoilPlotHTML(stock, now, ammoId) {
  const auto = now.modes.includes('auto'), cycled = now.modes.some((m) => m === 'bolt' || m === 'pump');
  const shots = auto ? Math.min(20, now.mag) : cycled ? 1 : Math.min(5, now.mag);
  const a = pathOf(stock, ammoId, shots), b = pathOf(now, ammoId, shots);
  const deg = 180 / Math.PI, all = [...a, ...b];
  const top = Math.max(1, ...all.map((p) => p[0] * deg)), side = Math.max(0.1, ...all.map((p) => Math.abs(p[1]) * deg));
  const k = Math.min((H - 30) / top, (W / 2 - 12) / (side * X_ZOOM)), ox = W / 2, oy = H - 14;
  const xy = (p) => `${(ox + p[1] * deg * k * X_ZOOM).toFixed(1)},${(oy - p[0] * deg * k).toFixed(1)}`;
  const line = (P, cls) => `<polyline class="${cls}" points="${ox},${oy} ${P.map(xy).join(' ')}"/>${P.map((p, i) => { const [x, y] = xy(p).split(','); return `<circle class="${cls}" cx="${x}" cy="${y}" r="${i === P.length - 1 ? 3 : 1.8}"/>`; }).join('')}`;
  const step = [0.5, 1, 2, 5, 10].find((s) => top / s <= 5) || 20;
  let grid = '';
  for (let v = 0; v <= top + 1e-9; v += step) { const y = (oy - v * k).toFixed(1); grid += `<line x1="0" x2="${W}" y1="${y}" y2="${y}"/><text x="2" y="${y - 2}">${v}°</text>`; }
  grid += `<line x1="${ox}" x2="${ox}" y1="6" y2="${oy}"/>`;

  const cm = (P, d) => Math.round(Math.hypot(Math.tan(P[P.length - 1][0]), Math.tan(P[P.length - 1][1])) * d * 100);
  const cell = (x, y, better, f) => `<td>${f(x)}</td><td class="${y === x ? '' : (better ? y > x : y < x) ? 'up' : 'down'}">${f(y)}</td>`;
  const rows = DISTS.map((d) => `<tr><th>${d}m</th>${shots > 1 ? cell(onChest(a, d), onChest(b, d), true, (v) => (v >= shots ? `${v}発+` : `${v}発`)) : ''}${cell(cm(a, d), cm(b, d), false, (v) => `${v}cm`)}</tr>`).join('');
  const label = shots > 1 ? `${shots}発目まで` : '1発の跳ね上がり';
  return `<div class="gz-rp">
    <div class="gz-rp-h"><span>反動パターン（${label}）</span><span><i class="stock"></i>改造なし<i class="now"></i>この構成</span></div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="反動パターン"><g class="grid">${grid}</g>${line(a, 'stock')}${line(b, 'now')}</svg>
    <table><thead><tr><th></th>${shots > 1 ? '<th colspan="2">胸に続けて入る</th>' : ''}<th colspan="2">${shots > 1 ? `${shots}発後のずれ` : '跳ね上がり'}</th></tr>
      <tr class="sub"><th></th>${shots > 1 ? '<td>なし</td><td>構成</td>' : ''}<td>なし</td><td>構成</td></tr></thead><tbody>${rows}</tbody></table>
    <p>覗き・立ち・手で抑えない時の目安。実際は±3割ぶれる。横は${X_ZOOM}倍に拡大。${auto ? '' : cycled ? '次の弾までに大半が戻る。' : '戻る前に続けて撃った場合。'}胸は半径20cm。</p></div>`;
}
