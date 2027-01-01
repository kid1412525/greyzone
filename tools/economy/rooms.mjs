// 鍵の部屋の中身を鍵ごとに合わせる（plan.md 7章）。1回の開錠で普通の箱より多く得る額（差額）を
// 「案の買値 ÷（新しい回数 × 0.45 × 生還率0.5）」に近づける。ノーマル、500万以上の品は除く。
// 使い方: node tools/economy/rooms.mjs [--write]  （--write で src/supply.js の ROOM を書き換える）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as L from './lib.mjs';
const { ITEMS, Inv, HR, reseed, mean, man, table, log, load, ROOT, DATA } = L;
const E = await load('economy.js'), S = await load('supply.js'), { ECON_TABLE } = await load('econ-table.js');
const MAPS = ['outskirts', 'facility', 'metro', 'harbor', 'dam', 'space', 'launch'], N = +(process.env.ECON_N || 1500);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'econ-')), W = {};
for (const m of MAPS) { const f = `${tmp}/${m}.json`; execFileSync(process.execPath, [ROOT + '/tools/economy/world.mjs', m, f]); W[m] = JSON.parse(fs.readFileSync(f)); }
fs.rmSync(tmp, { recursive: true });
HR.setRaidTier('normal'); HR.setHighRate(false);
const memo = new Map();
const price = (it) => { const v = ITEMS[it.id].type === 'cash' ? it.count : Inv.sellValue(it.grid ? { ...it, grid: null } : it); return (E.sellBase(it.id) || 0) >= 5000000 ? 0 : v; };
function ev(map, tbl, k) {
  const key = `${map}/${tbl}/${k.toFixed(3)}`;
  if (!memo.has(key)) {
    HR.setRaidMap(map); reseed('room:' + tbl); let s = 0;
    const j = tbl === 'jacket';
    for (let i = 0; i < N; i++) { const g = Inv.generateLoot(tbl, Math.random, 0, k); if (j) Inv.pocketKey(g); for (const it of g.items) s += price(it); }
    memo.set(key, s / N);
  }
  return memo.get(key);
}
const out = {}, rows = [], FIXED_KEYS = ['key_arm', 'kc_dm_gauge'];
for (const m of MAPS) {
  const open = W[m].list.filter((x) => !x.room), ordinary = mean(open.map((x) => ev(m, x.table, 1)));
  for (const r of W[m].rooms) {
    const boxes = W[m].list.filter((x) => x.room === r.id), [, buy, , , , uses] = ECON_TABLE[r.key], need = buy / (uses * 0.45 * 0.5);
    const diff = (down, k) => boxes.reduce((a, x) => a + ev(m, (down && S.DOWNGRADE[x.table]) || x.table, k), 0) - boxes.length * ordinary;
    const raw = diff(0, 1);
    let down = 0, k = 1;
    if (raw > need * 1.5) {
      if (diff(0, 0.6) > need && diff(1, 1) >= need * 0.8) down = 1;
      let lo = 0.2, hi = 1;
      if (diff(down, lo) >= need) k = lo; else { for (let i = 0; i < 7; i++) { const md = (lo + hi) / 2; if (diff(down, md) > need) hi = md; else lo = md; } k = (lo + hi) / 2; }
    } else if (raw < need * 0.7) {
      let lo = 1, hi = 3;
      for (let i = 0; i < 7; i++) { const md = (lo + hi) / 2; if (diff(0, md) > need) hi = md; else lo = md; } k = (lo + hi) / 2;
    }
    k = Math.round(k * 100) / 100;
    if (FIXED_KEYS.includes(r.key)) [down, k] = S.ROOM[r.key] || [0, 1];   // 容量ありの計算（keys.mjs）で合わせた鍵はここでは動かさない
    if (down || k !== 1) out[r.key] = [down, k];
    const after = diff(down, k);
    rows.push([m, ITEMS[r.key].name, uses, man(buy), man(need), man(raw), man(after), down ? 'あり' : '', k, `${Math.round(buy / Math.max(1, (after) * 0.5) / uses * 100)}%`]);
  }
}
const md = `# 鍵の部屋の差額（ノーマル、万₵、自動）\n\n\`node tools/economy/rooms.mjs\`。元が取れる回数の割合は生還率0.5で計算。\n\n` + table(['マップ', '鍵', '回数', '買値', '必要な差額', '直す前', '直した後', '格下げ', '回数の倍率', '元が取れる割合'], rows);
fs.writeFileSync(`${DATA}/rooms.md`, md);
if (process.argv.includes('--write')) {
  const f = ROOT + '/src/supply.js', src = fs.readFileSync(f, 'utf8');
  fs.writeFileSync(f, src.replace(/export const ROOM = \{[^\n]*\};/, `export const ROOM = { ${Object.entries(out).map(([k, v]) => `${k}: [${v}]`).join(', ')} };`));
}
log(md);
process.exit(0);
