import fs from 'node:fs';
import path from 'node:path';
import { test, done, assert, ROOT, ITEMS, readPrices, load } from './h.mjs';
const { build } = await import('../build-prices.mjs');
const { ECON_TABLE } = await load('econ-table.js');
const E = await load('economy.js');
const { MASTER_PARTS } = await load('master-parts.js');
const ALL = { ...MASTER_PARTS, ...ITEMS };   // 公開前の専用パーツは表にだけ行がある（master-flag.js）
const csv = fs.readFileSync(path.join(ROOT, 'docs/economy/prices.csv'), 'utf8');

await test('作り直しても差が出ない', () => assert.equal(build(csv), fs.readFileSync(path.join(ROOT, 'src/econ-table.js'), 'utf8')));
await test('CSV の全行が表と一致（赤い戦利品は非売）', () => {
  const rows = readPrices();
  assert.equal(Object.keys(ECON_TABLE).length, rows.length);
  for (const r of rows) {
    assert.ok(ALL[r.id], `${r.id} がゲームにない`);
    const [ref, shop, sell, color] = ECON_TABLE[r.id];
    const red = ALL[r.id].type === 'loot' && color === 5;
    assert.equal(shop, red ? null : r.buy, r.id);
    assert.equal(sell, r.sell, r.id);
    assert.ok(ref > 0 || (r.buy === null && r.sell === null), `${r.id} の基準価値`);
  }
});
await test('色は SSD だけ紫に変える', () => {
  for (const r of readPrices()) assert.equal('白緑青紫金赤'[E.tableColor(r.id)], r.id === 'l_ssd' ? '紫' : r.color, r.id);
});
await test('赤い戦利品は全部非売、ダイヤは固定 1,200万', () => {
  for (const [id, v] of Object.entries(ECON_TABLE)) if (ALL[id].type === 'loot' && v[3] === 5) assert.equal(v[1], null, id);
  assert.equal(E.sellAmount({ id: 'l_diamond', count: 1 }, () => 1.06), 12000000);
  assert.equal(E.buyAmount('l_diamond'), Infinity);
});
await test('使用率は 1 で頭打ち（旧い鍵が新品より高くならない）', () => {
  const full = E.sellAmount({ id: 'key_arm', count: 1, uses: ITEMS.key_arm.uses });
  assert.equal(E.sellAmount({ id: 'key_arm', count: 1, uses: ITEMS.key_arm.uses * 4 }), full);
});
await test('ゲームにあって表にない品は現金と近接の内部品だけ', () => {
  const miss = Object.keys(ITEMS).filter((id) => !ECON_TABLE[id] && !ITEMS[id].bounty);
  assert.deepEqual(miss.sort(), ['a_knife', 'a_knife_h', 'cash']);
});
await test('10列目の基準価値は、店頭価格と分けられる（ほかの品の評価は動かない）', () => {
  const table = (text) => Object.fromEntries([...build(text).matchAll(/^  (\w+): (\[.*\]),$/gm)].map((m) => [m[1], JSON.parse(m[2])]));
  const head = '分類,ID,名称,現色,現買値,案買値,現売値,案売値,仕様・根拠,基準価値\n';
  const rows = (buy, base) => `${head}パーツ,a,a,赤,,${buy},,40,x,${base}\nパーツ,b,b,赤,,100,,40,x,\nパーツ,c,c,赤,,,,40,x,\n`.replace('パーツ,c', '銃,br_m7_x');
  const before = table(rows(100, '')), after = table(rows(300, 100));
  assert.deepEqual([after.a[0], after.a[1]], [100, 300]);
  assert.deepEqual([after.b, after.br_m7_x], [before.b, before.br_m7_x]);
});
done('E1 値段の表');
