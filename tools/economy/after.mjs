// docs/economy/after.md を作る: 価格の差分（価格表）と、変更前（baseline.json）と後（data/after.json）の収支・ダイヤ。
// 先に: node tools/economy/sim.mjs --out after ; node tools/economy/diamond-sim.mjs
import fs from 'node:fs';
import path from 'node:path';
import { readPrices, quant, table, man, DATA, ROOT, log } from './lib.mjs';
const J = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const B = J('baseline.json'), A = J('after.json'), TN = { normal: 'ノーマル', kimitsu: '機密', gokuhi: '極秘', zetsumitsu: '絶密' };
const rows = readPrices(), cats = [...new Set(rows.map((r) => r.cat))];
const mid = (a) => (a.length ? quant(a, 0.5).toFixed(2) : '—');
const price = table(['分類', '品数', '買値の倍率（中央値）', '売値の倍率（中央値）'], cats.map((c) => { const x = rows.filter((r) => r.cat === c); return [c, x.length, mid(x.filter((r) => r.buy0 && r.buy).map((r) => r.buy / r.buy0)), mid(x.filter((r) => r.sell0 && r.sell).map((r) => r.sell / r.sell0))]; }));
const net = table(['難度（一般の層・生還率45%）', '前: 脱出時の持ち帰り 平均（中央値）', '前: 1出撃の純益', '後: 平均（中央値）', '目標', '後: 1出撃の純益', '後: 純益の中央値'], Object.keys(TN).map((t) => { const b = B.raids[`一般@45/${t}`].now, a = A.raids[`一般@45/${t}`]; return [TN[t], `${man(b.win, 0)}（${man(b.winMed, 0)}）`, man(b.net, 0), `${man(a.winMean)}（${man(a.winMed)}）`, man({ normal: 330000, kimitsu: 550000, gokuhi: 1250000, zetsumitsu: 2500000 }[t], 0), man(a.netMean), man(a.netMed)]; }));
const dia = fs.readFileSync(path.join(DATA, 'diamond.md'), 'utf8').split('\n').slice(2).join('\n');
const md = `# 経済アップデート: 後の数（自動）

作り直し: \`node tools/economy/sim.mjs --out after && node tools/economy/diamond-sim.mjs && node tools/economy/after.mjs\`

## 価格の差分（全品は prices.csv の旧列と案の列）

${price}
## 収支（万₵、推定。中身はゲームの関数の実測、プレイヤーの行動は仮定）

500万以上の品とダイヤを除く。「前」は別の測定（baseline.mjs）で、品の数え方が完全には同じでない。

${net}
層ごと・箱ごとは data/after-tables.md、変更前は baseline.md。

## ダイヤ初発見

${dia}
## 資産の長期の推移

data/e13-assets.md（各層 300 人 × 1000 出撃、仮定つきの推定）。

## ビルド

\`npx vite build\` は成功。本体の JS は変更前（main 84692cdf）6,767.87 kB（gzip 2,469.85）→ 後 6,823.54 kB（gzip 2,490.98）。

## FPS・読み込み（tools/economy/perf.py、1280×720、ヘッドレス Metal、各2回、この Mac 1台）

| | 前1 | 前2 | 後1 | 後2 |
|---|---|---|---|---|
| 起動 load（ms） | 5486 | 4920 | 4783 | 4473 |
| 出撃の準備（ms） | 5530 | 5113 | 7618 | 4676 |
| FPS（郊外・立ち止まり） | 57.3 | 59.3 | 60.0 | 60.0 |
| フレーム p95（ms） | 16.8 | 16.8 | 16.7 | 16.8 |
| JS ヒープ（MB） | 954 | 631 | 1020 | 1020 |

FPS は画面の上限（60）に張り付いていて差は読めない。読み込みと準備は回ごとの揺れが大きく、経済による差は判別できない。ヒープは回収の時期で大きく変わる。実際の遊び（戦闘中、他の地図、低性能の端末）は未測定。

## 画面の確認（tools/economy/smoke.py・smoke2.py・smoke3.py・tabs.mjs、1280×720、ヘッドレス）

起動、タブ、出撃、箱（ダイヤと新戦利品を強制）、脱出、記録、死亡、名品の購入、無料チケット（欄が画面内）、特別作戦の支払いと称号、保険の後着、商人の購入と右クリック売却、鍵の部屋を開けて箱を開ける、ボスレイド（郊外・射場）、main の固有ボス8体を倒して遺品の値段、ストーリー第1話の開始と中止、射撃場の出入り、2つのタブ（古い方は上書きできない）、読み込み直し、古いセーブの移行。エラー0。

未確認: 対戦、略奪者モード、ストーリーの通し、ボスレイドの全滅させての達成と報酬箱、衣装の色と展示室の内装の見た目、限定塗装の見た目。

## 測っていないもの

鍵の部屋を開ける場合の収支（部屋ごとの差額は data/rooms.md）、赤い銃の発見数と回収数の経路別（生成数だけ測った）。
`;
fs.writeFileSync(path.join(ROOT, 'docs/economy/after.md'), md);
log(md);
process.exit(0);
