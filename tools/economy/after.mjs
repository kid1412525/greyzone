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
## 測っていないもの

FPS・メモリ・読み込み時間の前後比較、資産の長期の推移（出撃を何百回も続けた場合）、鍵の部屋を開ける場合の収支。
`;
fs.writeFileSync(path.join(ROOT, 'docs/economy/after.md'), md);
log(md);
process.exit(0);
