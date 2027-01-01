// boss-auto の結果（docs/economy/data/boss-auto*.json）をまとめる。node tools/economy/boss-report.mjs
import fs from 'node:fs';
import * as L from './lib.mjs';
const { DATA, load, man, table, mean } = L, E = await load('economy.js');
const runs = (f) => JSON.parse(fs.readFileSync(`${DATA}/${f}`)).results.filter((r) => !r.error);
const kits = JSON.parse(fs.readFileSync(`${DATA}/after.json`)).kit;
const rows = [], sum = [], god = runs('boss-auto.json'), live = runs('boss-auto-live.json');
for (const [kit, simTier] of [['中級', 'kimitsu'], ['上級', 'gokuhi']]) {
  const K = kits[simTier], won = [...god, ...live].filter((r) => r.kit === kit && r.end === 'cleared' && r.t < 600), lv = live.filter((r) => r.kit === kit);
  const av = (k) => mean(won.map((r) => r[k])), ammo = E.buyAmount(won[0].ammo), sec = av('t') + av('exit') + av('corpses') * 8 + 60;
  const meds = mean(lv.filter((r) => r.end === 'cleared').map((r) => r.healed)) * 40;   // 仮定: 体力1あたり40₵
  const costWin = 100000 + ammo * av('used') + meds + av('repair') + K.ins;
  const costLose = 100000 + ammo * av('used') + K.gear * 0.6 + K.ins;
  const W = av('carried') - costWin, Lo = -costLose;
  const per = (p, extra = 0) => ((p * W + (1 - p) * Lo) * 3600) / (sec + extra);
  rows.push([kit, won.length, Math.round(av('t')), Math.round(av('used')), Math.round(av('hurt')), man(av('total')), man(av('carried')), man(av('cacheWorth')), man(av('secure'))]);
  sum.push([kit, man(costWin), man(costLose), man(W), man(Lo), `${Math.round(sec / 60 * 10) / 10}分`, ...[0.3, 0.5, 0.7].map((p) => man(per(p))), man(per(0.5, sec))]);
}
const md = table(['装備', '全滅させた回', '全滅までの秒', '撃った弾', '受けた傷', '落ちた品の売値', 'かばんに入る売値', 'うち報酬ケース（全体）', 'うち保護ポーチに入る分'], rows) + '\n\n'
  + table(['装備', '成功した回の出費', '失敗した回の出費', '成功の収支', '失敗の収支', '1回の時間', '1時間（成功30%）', '50%', '70%', '50%で時間が2倍'], sum);
fs.writeFileSync(`${DATA}/boss-report.md`, `# ボスレイド（旧第七物流区画・ノーマル）の集計（自動）\n\n\`node tools/economy/boss-report.mjs\`。万₵。\n\n${md}\n`);
process.stdout.write(md + '\n');
process.exit(0);
