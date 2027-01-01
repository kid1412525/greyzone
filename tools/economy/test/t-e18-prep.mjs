// 出撃準備の画面の数: 弾の置き場所・同じ弾の二重計上なし・行き先の鍵・準備費の合計。
import { test, done, assert, ITEMS, Inv, load, prof } from './h.mjs';
const R = await load('restock.js');
const I = await load('prep-info.js');

function kit() {
  const p = prof(4);
  p.money = 5000000; p.stash = new Inv.Grid(10, 18); p.pockets = new Inv.Grid(5, 1);
  p.equip.primary = Inv.newItem('w_kr556'); p.equip.primary.loaded = 0;
  p.equip.rig = Inv.newItem('rig_assault');
  return p;
}
const ammo = (cal) => Object.keys(ITEMS).find((id) => ITEMS[id].type === 'ammo' && !ITEMS[id].retired && ITEMS[id].caliber === cal);
const put = (g, id, n) => assert.ok(g.autoAdd(Inv.newItem(id, { count: n })));

await test('弾は装填・すぐ使える・バッグ・倉庫に分け、同じ弾の銃は1行にまとめる', () => {
  const p = kit(), id = ammo(ITEMS.w_kr556.caliber);
  p.equip.secondary = Inv.newItem('w_kr556'); p.equip.secondary.loaded = 7; p.equip.primary.loaded = 20;
  p.equip.backpack = Inv.newItem('bp_raid');
  put(p.equip.rig.grid, id, 50); put(p.equip.backpack.grid, id, 30); put(p.stash, id, 40);
  const r = R.ammoPlaces(p);
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].loaded, r[0].ready, r[0].bag, r[0].stash], [27, 50, 30, 40]);
});
await test('同じ弾の2丁目は、メインが受け持つ分を除いて数える', () => {
  const p = kit(); p.equip.secondary = Inv.newItem('w_kr556'); p.equip.secondary.loaded = 0;
  put(p.equip.rig.grid, ammo(ITEMS.w_kr556.caliber), 60);
  const L = R.checks(p).L, a = L.find((c) => c.k === 'ammo:primary'), b = L.find((c) => c.k === 'ammo:secondary');
  assert.equal(a.n, 60); assert.equal(b.n, 0);
  R.restockApply(p);
  const after = R.checks(p).L;
  assert.equal(after.find((c) => c.k === 'ammo:primary').st, 'ok');
  assert.equal(after.find((c) => c.k === 'ammo:secondary').st, 'ok');
});
await test('行き先の鍵は、持って行く物と倉庫の物を分ける', () => {
  const p = kit();
  assert.ok(p.stash.autoAdd(Inv.newItem('key_whs')));
  assert.ok(p.keys.autoAdd(Inv.newItem('key_gas')));
  const k = I.mapKeys(p, 'outskirts');
  assert.deepEqual(k.carried, ['key_gas']); assert.deepEqual(k.stored, ['key_whs']);
  assert.ok(k.total >= 7);
});
await test('準備費は補充・修理・出撃費の和で、何も変えない', () => {
  const p = kit();
  I.prepCost(p, { map: 'outskirts', tier: 'normal' });   // 拠点・保険・商人の控えは初回に空で作られる
  const before = JSON.stringify(p.toJSON());
  const c = I.prepCost(p, { map: 'outskirts', tier: 'normal' });
  assert.equal(c.supply, R.restockPlan(p).cost);
  assert.equal(c.total, c.supply + c.repair + c.deploy);
  assert.equal(c.after, p.money - c.total);
  assert.equal(JSON.stringify(p.toJSON()), before);
  p.money = 0;
  assert.equal(I.prepCost(p, { map: 'outskirts', tier: 'normal' }).supply, c.supply);
});
done('t-e18-prep');
