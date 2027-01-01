// 価格表の全 ID を今のゲームと突き合わせ、docs/economy/id-match.md を書く。実行: node tools/economy/id-match.mjs
import { ROOT, ITEMS, T, Rar, Mk, newItem, prof, readPrices, table, yen, log } from './lib.mjs';
import fs from 'node:fs';
const CSV = readPrices(), P = prof(1), COL = ['白', '緑', '青', '紫', '金', '赤'], byId = new Map(CSV.map((r) => [r.id, r]));
const dup = CSV.map((r) => r.id).filter((id, i, a) => a.indexOf(id) !== i);
const missing = Object.keys(ITEMS).filter((id) => !byId.has(id)), gone = CSV.filter((r) => !ITEMS[r.id]);
const now = (id) => {
  const d = ITEMS[id], ts = T.tradersFor(id), it = newItem(id); if (d.type === 'weapon') it.loaded = 0;
  // 買値は bestOffer（まだ解放されていない品は「一番早く解放される店」の値段）。店ごとの最安は low
  return { buy: T.bestOffer(id, P)?.unit ?? null, low: ts.length ? Math.min(...ts.map((t) => T.buyUnit(t, id, P))) : null, sell: d.noSell ? null : T.sellOffers(it, P)[0].price };
};
const rows = CSV.filter((r) => ITEMS[r.id]).map((r) => ({ ...r, d: ITEMS[r.id], now: now(r.id), rar: COL[Rar.rarityOf(r.id)] }));
const same = (a, b, tol) => a === b || (a != null && b != null && Math.abs(a - b) <= tol);
const buyBad = rows.filter((r) => !same(r.buy0, r.now.buy, 1)), sellBad = rows.filter((r) => !same(r.sell0, r.now.sell, 1)), colBad = rows.filter((r) => r.color !== r.rar), nameBad = rows.filter((r) => r.name !== r.d.name);
const useBad = rows.filter((r) => { const m = /使用 (\d+)→/.exec(r.note); return m && +m[1] !== r.d.uses; });
const noSell = (r) => r.d.type === 'melee' || (r.d.noSell && r.d.type === 'box');
const nullBuy = rows.filter((r) => r.buy == null), nullSell = rows.filter((r) => r.sell == null);
const kind = (r) => (r.d.retired ? '廃止品（所持分のみ）' : r.d.dropped ? '入手停止の薬（所持分のみ）' : r.d.type === 'melee' ? '解放品（ボス報酬）' : r.d.bounty ? '賞金首の札' : r.d.collect ? 'コレクション品' : r.id === 'l_diamond' ? 'ダイヤ' : r.d.bossOnly ? 'ボス限定' : r.d.noTrade ? '市場に出ない品' : '店で売っている');
const group = (L, f) => { const m = new Map(); for (const r of L) { const k = f(r); m.set(k, [...(m.get(k) || []), r.id]); } return [...m]; };
const redLoot = rows.filter((r) => r.d.type === 'loot' && Rar.rarityOf(r.id) === 5);
const rev = []; for (const t of ['weapon', 'armor', 'helmet', 'backpack', 'rig', 'med', 'mod', 'loot', 'key']) { const L = rows.filter((r) => r.d.type === t && r.sell != null && !r.d.retired && !r.d.dropped); for (let c = 1; c < 6; c++) { const hi = L.filter((r) => Rar.rarityOf(r.id) === c), lo = L.filter((r) => Rar.rarityOf(r.id) === c - 1); if (!hi.length || !lo.length) continue; const a = hi.reduce((x, y) => (y.sell < x.sell ? y : x)), b = lo.reduce((x, y) => (y.sell > x.sell ? y : x)); if (a.sell < b.sell) rev.push([t, COL[c - 1] + '＞' + COL[c], `${b.name}（${yen(b.sell)}）`, `${a.name}（${yen(a.sell)}）`]); } }
const diff = (L, k0, k) => table(['ID', '名称', '価格表の現値', '今のゲーム', '差'], L.map((r) => [r.id, r.name, r[k0] == null ? '空欄' : yen(r[k0]), r.now[k] == null ? '非売' : yen(r.now[k]), r[k0] == null || r.now[k] == null ? '—' : yen(r.now[k] - r[k0])]));
const md = `# 価格表と今のゲームの突き合わせ

\`node tools/economy/id-match.mjs\` が書いたもの。手で直さない。
今の値は、信頼度1・2026-12-27 の相場で、ゲームの \`bestOffer\` / \`sellOffers\`（買値は \`bestOffer\`：その客が一番早く買えるようになる店の値段。売値は一番高い買い手）を呼んだ答え。

## 結果

| 項目 | 件数 |
|---|---|
| 価格表の行 | ${CSV.length} |
| 今のゲームの ITEMS | ${Object.keys(ITEMS).length} |
| 両方にある | ${rows.length} |
| 価格表の中での ID の重複 | ${dup.length}${dup.length ? '（' + dup.join('、') + '）' : ''} |
| 価格表にあってゲームにない | ${gone.length}${gone.length ? '（' + gone.map((r) => r.id).join('、') + '）' : ''} |
| ゲームにあって価格表にない | ${missing.length}（${missing.map((i) => `${i}：${ITEMS[i].name || ITEMS[i].type}`).join('、')}） |
| 名称の違い | ${nameBad.length} |
| 色の違い | ${colBad.length} |
| 現買値の違い（±1を超える） | ${buyBad.length} |
| 現売値の違い（±1を超える） | ${sellBad.length} |
| 鍵の今の回数の違い | ${useBad.length} |

価格表にない品は値段を付ける物ではない（\`cash\` は現金そのもの、\`meleehit\` 型は近接の当たり判定用の内部の品）。足す必要はない。
新規の赤戦利品10種は、まだゲームにも価格表にもない。実装時に両方へ足す。

${nameBad.length ? '### 名称の違い\n\n' + table(['ID', '価格表', 'ゲーム'], nameBad.map((r) => [r.id, r.name, r.d.name])) : ''}${colBad.length ? '### 色の違い\n\n' + table(['ID', '名称', '価格表', 'ゲーム'], colBad.map((r) => [r.id, r.name, r.color, r.rar])) : ''}
## 現買値の食い違い

${buyBad.length ? diff(buyBad, 'buy0', 'buy') : '食い違いなし。\n'}
## 現売値の食い違い

${sellBad.length ? diff(sellBad, 'sell0', 'sell') : '食い違いなし。\n'}
## 同じ品が店によって違う値段の所

${(() => { const L = rows.filter((r) => r.now.low != null && r.now.low < r.now.buy); return `夜鷹（闇市）は多くの品に 1.3 倍の上乗せがある。上の「現買値」が夜鷹の値段で、灰鷺・岩燕で信頼度を上げると 1.3 分の 1 で買える品が ${L.length} 件ある。案買値は1つしかないので、**新しい値段では店ごとの上乗せ（\`markup\`）をやめ、どの店でも同じ店頭価格にする**（plan.md の単位2）。`; })()}

## 空欄の意味（0円販売にしない）

案買値が空欄の ${nullBuy.length} 件は、どれも「店に並べない」で扱う。

${table(['今のゲームでの扱い', '件数', 'ID'], group(nullBuy, kind).map(([k, l]) => [k, l.length, l.join(' ')]))}
案売値が空欄の ${nullSell.length} 件は「換金できない」で扱う。

${table(['種類', '件数', 'ID'], group(nullSell, (r) => (r.d.type === 'melee' ? '近接武器（解放品）' : r.d.type === 'box' ? '倉庫拡張ボックス' : r.d.type)).map(([k, l]) => [k, l.length, l.join(' ')]))}
今は近接武器も ${rows.filter((r) => r.d.type === 'melee' && r.now.sell > 0).length} 本に売値が計算で出るが、持ち物にならない解放品なので、実際に売る画面はない。

## 廃止・入手停止の品

所持している人のために値段だけ残す。買えないままにする。

- 廃止（\`retired\`）: ${rows.filter((r) => r.d.retired).map((r) => r.id).join('、')}
- 入手停止（\`dropped\`）: ${rows.filter((r) => r.d.dropped).map((r) => r.id).join('、')}

## 価格表と決定事項がぶつかる所

- **赤い戦利品に案買値がある:** ${redLoot.filter((r) => r.buy != null).map((r) => `${r.name}（${yen(r.buy)}）`).join('、')}。決定事項3「全赤戦利品は購入不可」が優先。案買値は「評価額」としてだけ使い、店には並べない。
- **今は店で買える赤い戦利品:** ${redLoot.filter((r) => r.now.buy != null).map((r) => r.id).join('、')}（${redLoot.filter((r) => r.now.buy != null).length}件）。全部を非売にする。
- **SSD の色:** 今は${rows.find((r) => r.id === 'l_ssd').rar}。価格表は「紫へ変更案」。案売値 74,800 は紫のほかの品より高いので、変えないと青の中で飛び抜ける。
- **色と案売値が逆の組**（下の色の最高値が、上の色の最安値を超える）:

${table(['種類', '逆の色', '下の色で一番高い', '上の色で一番安い'], rev)}
色は値段から切り離すので、逆転しても表示の色は変わらない。値段を直すかは持ち主の判断。
`;
fs.writeFileSync(ROOT + '/docs/economy/id-match.md', md.replace(/\n{3,}/g, '\n\n'));
log({ csv: CSV.length, items: Object.keys(ITEMS).length, dup, gone: gone.length, missing, nameBad: nameBad.length, colBad: colBad.map((r) => [r.id, r.color, r.rar]), buyBad: buyBad.length, sellBad: sellBad.length, useBad: useBad.length });
process.exit(0);
