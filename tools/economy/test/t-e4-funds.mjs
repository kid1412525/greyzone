import fs from 'node:fs';
import path from 'node:path';
import { test, done, assert, ROOT, ITEMS, Inv, T, load, prof } from './h.mjs';
const F = await load('econ-funds.js');
const L = await load('loadouts.js');

// 直接増減してよい所: 窓口、セーブの読み書き、新規の資産、開発用の全解放、ストーリー（別セーブ）
const ALLOW = [/src\/econ-funds\.js/, /src\/inventory\.js/, /src\/story\/story-mode\.js.*p\.money = 0/, /src\/main\.js.*P\.money = 10000000/];
await test('現金を直接増減する行が、許した所のほかに無い', () => {
  const bad = [];
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (p.endsWith('.js')) fs.readFileSync(p, 'utf8').split('\n').forEach((l, i) => { if (/(\.money|\[['"]money['"]\])\s*([-+*/]?=)(?!=)/.test(l) && !ALLOW.some((a) => a.test(`${p} ${l}`))) bad.push(`${p}:${i + 1} ${l.trim()}`); }); } };
  walk(path.join(ROOT, 'src'));
  assert.deepEqual(bad, []);
});
await test('支払いと売上は額どおりで、取引額にも積む', () => {
  const p = prof(); p.money = 100000;
  F.purchase(p, { id: 'w_vk5', cost: 30000, tid: 'haisagi' });
  F.sale(p, 500, 'karasu');
  assert.equal(p.money, 70500);
  assert.equal(p.traders.buy.haisagi, 30000);
  assert.equal(p.traders.sell.karasu, 500);
});
await test('装備セットの下見は現金も取引額も動かさず、本番は見積もりと同じ額を引く', () => {
  const p = Inv.Profile.starter(); T.ensureTraders(p); for (const t of T.TRADERS) p.traders.floor[t.id] = 4; p.money = 5000000;
  const lo = L.captureLoadout(p, 't');
  p.equip.primary = null; p.equip.armor = null; p.stash = new Inv.Grid(10, 18);
  const before = JSON.stringify(p.toJSON());
  const dry = L.applyLoadout(p, lo, { dry: true });
  assert.ok(dry.cost > 0);
  assert.equal(JSON.stringify(p.toJSON()), before);
  const real = L.applyLoadout(p, lo);
  assert.equal(real.cost, dry.cost);
  assert.equal(p.money, 5000000 - real.cost);
});
done('E4 取引の窓口');
