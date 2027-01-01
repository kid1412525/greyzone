// ダイヤを初めて見つけるまでの出撃数。各層 ECON_P 人（既定 10000）、1人 10,000 出撃まで。
// 仮定: 開ける箱の数と生還率は層ごと（plan.md 6章）。死ぬ出撃は開けた箱が 0〜予定数で同じ確率。1箱も開けなければ見つからない。
import fs from 'node:fs';
import path from 'node:path';
import { load, reseed, mean, quant, table, log, DATA } from './lib.mjs';
const { DIAMOND_P } = await load('diamond.js');
export const LAYERS = { 初心者: { boxes: [4, 9], live: 0.30 }, 一般: { boxes: [8, 15], live: 0.45 }, 中級: { boxes: [12, 20], live: 0.55 }, 上級: { boxes: [15, 25], live: 0.70 }, 最上級: { boxes: [20, 30], live: 0.75 } };
export function firstFind(layer, players, cap = 10000) {
  const A = LAYERS[layer], first = []; let miss = 0, alive = 0; reseed('dia:' + layer);
  for (let p = 0; p < players; p++) {
    let n = 1;
    for (; n <= cap; n++) {
      if (Math.random() >= DIAMOND_P) continue;
      const boxes = A.boxes[0] + Math.floor(Math.random() * (A.boxes[1] - A.boxes[0] + 1)), live = Math.random() < A.live;
      if ((live ? boxes : Math.floor(Math.random() * (boxes + 1))) > 0) { if (live) alive++; break; }
    }
    if (n > cap) miss++; else first.push(n);
  }
  const m = mean(first), sd = Math.sqrt(mean(first.map((x) => (x - m) ** 2)));
  return { mean: m, ci: 1.96 * sd / Math.sqrt(first.length), median: quant(first, 0.5), p90: quant(first, 0.9), p95: quant(first, 0.95), miss, out: alive / first.length };
}
if (process.argv[1]?.endsWith('diamond-sim.mjs')) {
  const P = +(process.env.ECON_P || 10000);
  const md = `# ダイヤを初めて見つけるまで（出撃数、自動）\n\n\`node tools/economy/diamond-sim.mjs\`。1出撃の確率 ${DIAMOND_P * 100}%、各層 ${P} 人。\n\n` + table(['層', '平均', '95%信頼区間', '中央値', 'P90', 'P95', '未到達', 'その回に生還', '死亡（セキュアに入れれば残る）'], Object.keys(LAYERS).map((k) => { const r = firstFind(k, P); return [k, r.mean.toFixed(1), `±${r.ci.toFixed(1)}`, r.median, r.p90, r.p95, r.miss, `${Math.round(r.out * 100)}%`, `${Math.round((1 - r.out) * 100)}%`]; }));
  fs.writeFileSync(path.join(DATA, 'diamond.md'), md);
  log(md);
  process.exit(0);
}
