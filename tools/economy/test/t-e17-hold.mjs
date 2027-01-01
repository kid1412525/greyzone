// 射撃場・訓練の間の保存の保護。
import { test, done, assert, load, prof } from './h.mjs';
const I = await load('inventory.js');

await test('控えている間は本番の保存を書き換えず、別のタブが進めたら古いと分かる', () => {
  const P = I.Profile, store = globalThis.localStorage;
  P.load();
  const p = prof(1); p.money = 1000; assert.equal(p.save(), true);
  const saved = () => JSON.parse(store.getItem('greyzone_profile_v1')).money;
  P.hold(true); p.money = 5; assert.equal(p.save(), true); assert.equal(saved(), 1000); P.hold(false);
  assert.equal(p.save(), true); assert.equal(saved(), 5);
  const rk = 'greyzone_econ_rev';
  assert.equal(P.isStale(), false);
  store.setItem(rk, String(P.rev() + 1));
  assert.equal(P.isStale(), true);
});
done('E17 保存の保護');
