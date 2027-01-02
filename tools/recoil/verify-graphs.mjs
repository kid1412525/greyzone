// verify.mjs の結果(JSON)からグラフ画像を作る: node tools/recoil/verify-graphs.mjs <data.json> <出力先>。ポートは使わない
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const d = JSON.parse(readFileSync(process.argv[2])), dir = process.argv[3];
const ids = [...new Set(d.guns.map((r) => r.id))], G = (id, k) => d.guns.find((r) => r.id === id && r.構成 === k), name = (id) => G(id, '改造なし').名前;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const INK = '#0b0b0b', MUTED = '#52514e', SURF = '#fcfcfb', C = ['#2a78d6', '#1baf7a', '#eda100'];
const txt = (x, y, s, o = '') => `<text x="${x}" y="${y}" ${o}>${esc(s)}</text>`;
const page = (w, h, title, note, body) => `<body style="margin:0;background:${SURF}"><svg width="${w}" height="${h}" font-family="-apple-system,'Hiragino Sans',sans-serif" font-size="12" fill="${INK}">${txt(16, 26, title, 'font-size="17" font-weight="600"')}${txt(16, 46, note, `fill="${MUTED}"`)}${body}</svg></body>`;
/** 横棒。rows: [名前, [値…]] */
function bars(title, note, series, rows, fmt) {
  const L = 260, W = 580, bh = 9, gap = 2, rh = series.length * (bh + gap) + 9, top = 92, max = Math.max(...rows.flatMap((r) => r[1].filter((v) => v != null)));
  let b = series.map((s, i) => `<rect x="${16 + i * 190}" y="60" width="12" height="12" rx="3" fill="${C[i]}"/>${txt(34 + i * 190, 71, s)}`).join('');
  rows.forEach(([n, vs], j) => {
    const y = top + j * rh;
    b += txt(L - 8, y + rh / 2 - 1, n, 'text-anchor="end"');
    vs.forEach((v, i) => { if (v == null) return; const w = Math.max(2, (v / max) * W), yy = y + i * (bh + gap); b += `<path d="M${L} ${yy}h${w - 3}q3 0 3 3v${bh - 6}q0 3 -3 3H${L}z" fill="${C[i]}"/>${txt(L + w + 5, yy + bh - 0.5, fmt(v), `font-size="9" fill="${MUTED}"`)}`; });
  });
  return [900, top + rows.length * rh + 16, page(900, top + rows.length * rh + 16, title, note, b)];
}
/** 表の色付け(1色の濃淡) */
function heat(title, note, cols, rows) {
  const L = 310, cw = 104, ch = 21, top = 84, vals = rows.flatMap((r) => r[1].map((c) => c?.[0]).filter((v) => v != null)), max = Math.log(Math.max(...vals) + 100), min = Math.log(100);
  const ramp = ['#eaf2fc', '#cde2fb', '#9ec5f4', '#6da7ec', '#3987e5', '#256abf', '#184f95', '#0d366b'];
  let b = cols.map((c, i) => txt(L + i * cw + cw / 2, top - 10, c, 'text-anchor="middle" font-weight="600"')).join('');
  rows.forEach(([n, cs], j) => {
    const y = top + j * ch; b += txt(L - 8, y + 14, n, 'text-anchor="end"');
    cs.forEach((c, i) => { const k = c ? Math.min(7, Math.max(0, Math.floor(((Math.log(c[0] + 100) - min) / (max - min)) * 8))) : 0; b += `<rect x="${L + i * cw}" y="${y}" width="${cw - 2}" height="${ch - 2}" fill="${c ? ramp[k] : '#e4e3df'}"/>${txt(L + i * cw + cw / 2 - 1, y + 13.5, c ? `${c[0]}ms (${c[1]}発)` : '倒せない', `text-anchor="middle" font-size="10.5" fill="${c && k >= 4 ? '#fff' : INK}"`)}`; });
  });
  const h = top + rows.length * ch + 16;
  return [L + cols.length * cw + 16, h, page(L + cols.length * cw + 16, h, title, note, b)];
}
const rec = bars('反動: 10発撃った時の縦の合計（度）', '伏せ・しゃがみなし、ADS、熟練度0。MASTER は現在無効（完成時の別枠計算）', ['改造なし', '通常フル', 'MASTER CUSTOM(無効)'],
  ids.map((id) => [name(id), ['改造なし', '通常フル', 'MASTER'].map((k) => G(id, k)?.['10発の縦の合計(度)'] ?? null)]), (v) => v.toFixed(1));

const REP = ['なし', '薄衣', 'ソフト', 'プレート', '重装甲', '隼', '紅蓮鎧'];
const best = new Map();
for (const r of d.ttk) if (r.部位 === '胸' && r['距離(m)'] === 10 && r['TTK(ms)'] !== '') { const k = `${r.id}|${r.構成}|${r.防具}`, o = best.get(k); if (!o || r['TTK(ms)'] < o[0] || (r['TTK(ms)'] === o[0] && r.必要命中弾数 < o[1])) best.set(k, [r['TTK(ms)'], r.必要命中弾数]); }
const cols = REP.map((a) => { const r = d.ttk.find((x) => x.部位 === '胸' && x.防具 === a); return a === 'なし' ? '防具なし' : `Lv${r.防具Lv} ${a}`; });
const ttkRows = (k, list) => list.map((id) => [`${name(id)}${k === 'MASTER' ? '（MASTER）' : ''}`, REP.map((a) => best.get(`${id}|${k}|${a}`) || null)]);
const ttk = heat('胸へのTTK（通常フル構成・その銃で最も速い弾・10m・全弾命中）', '敵は傭兵の体力。下の6行は MASTER CUSTOM 完成時（現在無効）', cols, [...ttkRows('通常フル', ids), ...ttkRows('MASTER', ids.filter((id) => G(id, 'MASTER')))]);

const loss = (id, ins) => { const rs = d.cost.filter((r) => r.id === id && r.構成 === '通常フル' && r.死亡率 === 0.4); const r = rs.reduce((a, b) => (b.弾単価 < a.弾単価 ? b : a)); return r[ins ? '期待損失(保険あり)' : '期待損失(保険なし)'] / 10000; };
const cost = bars('1出撃あたりの期待損失（万₵、通常フル、死亡率40%を仮定）', '銃＋改造＋最安弾4弾倉。保険は銃と改造が対象、返還率40%（保険料込み）', ['保険なし', '保険あり'], ids.map((id) => [name(id), [loss(id, false), loss(id, true)]]), (v) => v.toFixed(1));

const b = await chromium.launch();
try {
  const p = await b.newPage();
  for (const [file, [w, h, html]] of [['反動_10発.png', rec], ['TTK_胸_防具別.png', ttk], ['期待損失.png', cost]]) {
    await p.setViewportSize({ width: w, height: h }); await p.setContent(html); await p.screenshot({ path: join(dir, file) });
  }
} finally { await b.close(); }
