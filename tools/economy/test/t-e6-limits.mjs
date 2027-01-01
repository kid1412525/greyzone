import fs from 'node:fs';
import path from 'node:path';
import { test, done, assert, ROOT, ITEMS, Inv, T, Rar, load, prof } from './h.mjs';
const F = await load('econ-funds.js'), L = await load('loadouts.js');
const lv6 = Object.keys(ITEMS).find((id) => ITEMS[id].type === 'ammo' && Rar.rarityOf(id) === 5);
const lv5 = Object.keys(ITEMS).filter((id) => ITEMS[id].type === 'ammo' && Rar.rarityOf(id) === 4);
const T0 = new Date(2027, 0, 5, 12).getTime(), DAY = 86400000;

await test('赤い銃は全商人で信頼度4だけ', () => {
  for (const id of F.RED_GUNS) for (const tid of T.tradersFor(id)) assert.equal(T.itemLL(tid, id), 4, `${id} ${tid}`);
});
await test('銃は1丁ずつ2本、弾はレベルごとに口径をまたいで合計', () => {
  const p = prof(4); p.money = 1e9;
  F.purchase(p, { id: 'w_m7', cost: 1 }); F.purchase(p, { id: 'w_m7', cost: 1 });
  assert.equal(F.buyRoom(p, 'w_m7'), 0);
  assert.equal(F.buyRoom(p, 'w_kb'), 2);
  F.purchase(p, { id: lv5[0], n: 250, cost: 1 });
  assert.equal(F.buyRoom(p, lv5[1]), 50);
  assert.equal(F.buyRoom(p, lv6), 120);
  assert.equal(F.buyRoom(p, 'a_9fmj'), Infinity);
});
await test('日付が変わると戻り、時計を戻しても戻らない', () => {
  const p = prof(4);
  F.notePurchase(p, lv6, 120, T0);
  assert.equal(F.buyRoom(p, lv6, T0 + 3600000), 0);
  assert.equal(F.buyRoom(p, lv6, T0 - 3 * DAY), 0);
  F.notePurchase(p, lv6, 1, T0 - 3 * DAY);
  assert.equal(F.buyRoom(p, lv6, T0), 0);
  assert.equal(F.buyRoom(p, lv6, T0 + DAY), 120);
});
await test('装備セット: 下見は枠を減らさず、本番は上限までで止まる', () => {
  const p = Inv.Profile.starter(); T.ensureTraders(p); for (const t of T.TRADERS) p.traders.floor[t.id] = 4;
  p.money = 1e9; p.progress = { xp: 1e9 };
  p.equip.primary = Inv.newItem('w_m7', { loaded: 0, ammoType: lv6 });
  p.equip.secondary = null;
  const lo = L.captureLoadout(p, 't');
  p.equip.primary = null; p.stash = new Inv.Grid(10, 18);
  F.notePurchase(p, 'w_m7', 1);
  const dry = L.applyLoadout(p, lo, { dry: true });
  assert.equal(F.buyRoom(p, 'w_m7'), 1);
  assert.equal(dry.bought.find((b) => b.id === 'w_m7')?.n, 1);
  L.applyLoadout(p, lo);
  assert.equal(F.buyRoom(p, 'w_m7'), 0);
  p.equip.primary = null; p.stash = new Inv.Grid(10, 18);
  const again = L.applyLoadout(p, lo);
  assert.ok(!again.bought.some((b) => b.id === 'w_m7'));
  assert.ok(again.skipped.some((s) => s.id === 'w_m7' && s.why === '本日の購入上限'));
});
await test('品を買う画面はすべて purchase を通る（支払いの行を列挙）', () => {
  const files = ['ui/hideout.js', 'ui/traders-ui.js', 'ui/equip-pick.js', 'ui/inventory-ui.js', 'ui/tasks-ui.js', 'loadouts.js', 'restock.js'];
  for (const f of files) {
    const s = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
    assert.ok(/purchase\(/.test(s) && /buyRoom\(/.test(s), f);
    assert.ok(!/spend\([^)]*'buy'/.test(s), f);
  }
});
done('E6 購入の上限');
