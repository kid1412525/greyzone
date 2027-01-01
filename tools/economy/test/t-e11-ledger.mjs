// E11 収支の記録: 手で計算した10の出撃と1₵まで一致。持ち込んだだけの出撃の売上は0。
import { test, done, assert, Profile, newItem, load } from './h.mjs';
const R = await load('raid-ledger.js'), I = await load('inventory.js'), E = await load('economy.js'), F = await load('econ-funds.js'), S = await load('econ-save.js');

const sell = (id, n = 1) => I.sellValue(newItem(id, n > 1 ? { count: n } : undefined));
const buy = (id, n = 1) => { const b = E.buyAmount(id); return (Number.isFinite(b) ? b : E.refValue({ id, count: 1 })) * n; };
const run = (brought, ended, o = {}) => R.settle({ start: R.units(brought), end: R.units(ended), startUids: new Set(flat(brought).map((x) => x.uid)), endItems: ended, ...o });
const flat = (list) => list.flatMap((it) => [it, ...Object.values(it.mods || {}).filter(Boolean), ...(it.grid ? flat(it.grid.items) : [])]);
const ammo = (n) => newItem('a_9fmj', { count: n });
const ZERO = { found: 0, big: 0, cash: 0, lost: 0, used: 0, repair: 0, insurance: 0, fee: 0, late: 0, net: 0 };

await test('1 持ち込んだだけで帰る: 全部0', () => { const b = [newItem('w_px9', { loaded: 15, ammoType: 'a_9fmj' }), ammo(60), newItem('m_band')]; assert.deepEqual(run(b, b), ZERO); });
await test('2 拾った戦利品は売値', () => { const b = [newItem('m_band')], x = newItem('l_chain'); const r = run(b, [...b, x]); assert.equal(r.found, sell('l_chain')); assert.equal(r.net, sell('l_chain')); });
await test('3 弾を撃った分だけ費用', () => { const r = run([ammo(60)], [ammo(35)]); assert.equal(r.used, Math.round(buy('a_9fmj', 25))); assert.equal(r.net, -r.used); });
await test('4 死亡して全部失う', () => { const b = [newItem('w_px9'), newItem('ar_police')]; const r = run(b, []); assert.equal(r.lost, Math.round(buy('w_px9')) + Math.round(buy('ar_police'))); assert.equal(r.net, -r.lost); });
await test('5 積み直し（分けた）だけなら0', () => assert.deepEqual(run([ammo(60)], [ammo(30), ammo(30)]), ZERO));
await test('6 弾を拾って増えた分は売値', () => { const r = run([ammo(20)], [ammo(50)]); assert.equal(r.found, sell('a_9fmj', 30)); });
await test('7 現金と各種の費用', () => { const r = run([], [], { cashIn: 12345, costs: { repair: 100, insurance: 200, fee: 300 } }); assert.equal(r.net, 12345 - 600); });
await test('8 500万以上は大物に分ける', () => { const r = run([], [newItem('l_empcrown'), newItem('l_chain')]); assert.equal(r.big, sell('l_empcrown')); assert.equal(r.found, sell('l_chain')); assert.equal(r.net, r.big + r.found); });
await test('9 貸し出し装備は失っても0', () => { const g = newItem('w_px9'); g.loan = 'x'; assert.deepEqual(run([g], [], { lose: false }), ZERO); });
await test('10 弾倉の弾も数える', () => { const g = newItem('w_px9', { loaded: 15, ammoType: 'a_9fmj' }); const b = [g, ammo(30)]; const used = R.units(b); g.loaded = 5; const r = R.settle({ start: used, end: R.units(b), startUids: new Set([g.uid, b[1].uid]), endItems: b }); assert.equal(r.used, Math.round(buy('a_9fmj', 10))); });
await test('出撃前後の支払いは次の記録に入り、明細は50件・通算は続く', () => {
  const p = Profile.starter(); p.econ = S.newEcon(Date.now()); p.money = 1000000;
  F.spend(p, 5000, 'insurance'); F.spend(p, 100000, 'fee'); F.spend(p, 7, 'buy');
  assert.deepEqual(R.takeCosts(p), { insurance: 5000, fee: 100000 }); assert.deepEqual(R.takeCosts(p), {});
  for (let i = 0; i < 60; i++) R.addRecord(p, { net: i, big: 0, status: 'survived', tier: 'normal', map: 'outskirts' });
  assert.equal(p.econ.ledger.length, 50); assert.equal(p.econ.sum.n, 60); assert.equal(p.econ.sum.net, 1770); assert.equal(p.econ.assets.length, 1);
  assert.equal(R.stats(p.econ.ledger.slice(0, 10)).median, 55);   // 50..59 の中央値 54.5 → 55
  assert.equal(Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON()))).econ.ledger.length, 50);
});
await test('保険の後着は別の欄で純益に足し、実売額は直前の出撃に積む', () => {
  const cost = R.replaceCost([newItem('w_px9')]);
  const r = R.settle({ start: new Map(), end: new Map(), startUids: new Set(), endItems: [], late: cost });
  assert.ok(cost > 0); assert.equal(r.late, cost); assert.equal(r.net, cost);
  const p = { money: 0, econ: { ledger: [{ net: 0 }] } };
  F.earn(p, 500, 'sell'); F.earn(p, 100, 'reward'); assert.equal(p.econ.ledger[0].sold, 500);
});
done('E11 収支の記録');
