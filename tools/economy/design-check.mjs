// 設計の当たりを付ける計算: ダイヤの1出撃1回の抽選を何%にするか / 新しい大型の赤い戦利品が箱とバッグに入るか。
// 実行: node tools/economy/design-check.mjs   出力: docs/economy/data/design-check.md
import * as L from './lib.mjs';
import fs from 'node:fs';
const { ITEMS, LOOT_TABLES, Grid, reseed, quant, mean, table, log, DATA } = L, out = [];
const LAYER = { 初心者: [4, 9, 0.30], 一般: [8, 15, 0.45], 中級: [12, 20, 0.55], 上級: [15, 25, 0.70], 最上級: [20, 30, 0.75] };
// 死ぬ出撃は 0〜全部 のどこかで終わる（一様）という仮定。1つも開けずに終わると、その回は見つからない。
const opened = ([a, b, live]) => { const n = a + Math.floor(Math.random() * (b - a + 1)); return Math.random() < live ? n : Math.floor(Math.random() * (n + 1)); };
const none = ([a, b, live]) => { let s = 0; for (let n = a; n <= b; n++) s += 1 / (n + 1); return (1 - live) * s / (b - a + 1); };
const rows = [];
for (const p of [0.005, 0.0052, 0.00525]) for (const [k, v] of Object.entries(LAYER)) {
  reseed(`dia:${p}:${k}`); const N = 10000, a = []; let cut = 0; for (let i = 0; i < N; i++) { let r = 1; for (; r <= 10000; r++) if (Math.random() < p && opened(v) > 0) break; if (r > 10000) cut++; a.push(Math.min(r, 10000)); }
  const m = mean(a), se = Math.sqrt(mean(a.map((x) => (x - m) ** 2)) / N); rows.push([(p * 100).toFixed(3) + '%', k, (none(v) * 100).toFixed(1) + '%', (1 / (p * (1 - none(v)))).toFixed(1), `${m.toFixed(1)}（${(m - 1.96 * se).toFixed(1)}〜${(m + 1.96 * se).toFixed(1)}）`, quant(a, 0.5), quant(a, 0.9), quant(a, 0.95), `${(a.filter((x) => x <= 200).length / N * 100).toFixed(1)}%`, cut]);
}
out.push('## ダイヤ：1出撃1回の抽選で、初めて見つけるまでの出撃数（推定・各1万人）\n', table(['確率', '層', '箱を1つも開けない出撃', '平均（計算）', '平均（抽選、95%区間）', '中央値', 'P90', 'P95', '200回以内', '1万回で未達'], rows));
const NEW = [['黄金の帝冠', 4, 4], ['試作型量子演算装置', 4, 4], ['古代皇帝の黄金龍像', 3, 3], ['超伝導エネルギーコア', 3, 3], ['王家の宝石箱', 2, 3], ['古代文明の黄金仮面', 2, 3], ['天文観測用原子時計', 3, 2], ['青色サファイア', 1, 2], ['永劫', 2, 2], ['ルビー', 1, 2]];
const fits = (w, h, W, H) => (w <= W && h <= H) || (h <= W && w <= H), box = ['crate', 'weaponbox', 'safe', 'lk_safe', 'lk_vault', 'lk_military', 'lk_server', 'military', 'airdrop', 'convoy', 'computer', 'filing'];
const size = (t) => [t.gw, t.gh];
const bags = Object.values(ITEMS).filter((d) => d.type === 'backpack'), half = {};
for (const b of box) for (const [n, w, h] of NEW) { if (!fits(w, h, ...size(LOOT_TABLES[b]))) continue; reseed('fit:' + b + n); let c = 0; ITEMS.__t = { id: '__t', type: 'loot', w, h, price: 1, name: n }; for (let i = 0; i < 400; i++) { const g = L.generateLoot(b); if (g.autoAdd({ uid: -1 - i, id: '__t', count: 1 })) c++; } half[b + n] = c / 400; }
delete ITEMS.__t;
out.push('\n## 新しい赤い戦利品が入るか（空の箱に入るか／中身を先に入れたあとの空きに入る割合・実測）\n', table(['品', '大きさ', ...box.map((b) => `${LOOT_TABLES[b].name} ${size(LOOT_TABLES[b]).join('×')}`), '空なら入るバッグ'], NEW.map(([n, w, h]) => [n, `${w}×${h}`, ...box.map((b) => (half[b + n] == null ? '入らない' : Math.round(half[b + n] * 100) + '%')), `${bags.filter((d) => fits(w, h, d.gw, d.gh)).length}／${bags.length}`])));
out.push('\n金庫ポーチ（案の最大 3×4）：4×4 の2品は入らない。3×3 の2品は 3×3 以上のポーチに入る。\n');
fs.writeFileSync(DATA + '/design-check.md', `# 設計の当たり計算（自動）\n\n\`node tools/economy/design-check.mjs\` が書いたもの。種 ${L.SEED}。\n\n${out.join('\n')}`); log(out.join('\n')); process.exit(0);
