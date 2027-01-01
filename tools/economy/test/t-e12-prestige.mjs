// E12 名品: 1回だけ引き落とす、足りなければ買えない、称号が付く、強さは変わらない（称号だけ）。
import { test, done, assert, Profile, load } from './h.mjs';
const P = await load('prestige.js'), S = await load('econ-save.js'), A = await load('achievements.js');
await test('二重に引き落とさない・足りなければ買えない・称号が付く', () => {
  const p = Profile.starter(); p.econ = S.newEcon(Date.now()); p.money = 600000;
  assert.equal(P.buyPrestige(p, 'pr_city'), false); assert.equal(p.money, 600000);
  assert.equal(P.buyPrestige(p, 'pr_plate'), true); assert.equal(p.money, 100000);
  p.money = 900000; assert.equal(P.buyPrestige(p, 'pr_plate'), false); assert.equal(p.money, 900000);
  assert.equal(A.equipTitle(p, 'pr_plate'), true); assert.equal(A.currentTitle(p).jp, '住人');
  assert.equal(P.PRESTIGE.at(-1).price, 500000000);
});
done('E12 名品');
