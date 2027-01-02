// 外観の買い物（CNT-103/104/105/109）: 値段帯、引き落とし1回、保存失敗で金が減らない、カウンター、記録と実績に自動で入る。
import { test, done, assert, Profile, load } from './h.mjs';
const C = await load('cosme.js'), Sh = await load('cosme-shop.js'), S = await load('econ-save.js'), SK = await load('skins.js'), I = await load('items.js'), A = await load('achievements.js');
const rich = () => { const p = Profile.starter(); p.econ = S.newEcon(Date.now()); p.money = 100000000; p.save = () => true; return p; };
await test('値段は決まった帯の中で、専用の装いは実在する銃に付く', () => {
  const ex = Sh.exclusiveSkins();
  assert.ok(ex.length >= 6);
  for (const x of ex) { assert.ok(x.price >= 1000000 && x.price <= 8000000, x.id); assert.equal(I.ITEMS[x.weapon]?.type, 'weapon', x.id); }
  assert.equal(C.COUNTER_PRICE, 1500000);
  for (const x of C.FX) assert.ok(x.price >= 3000000 && x.price <= 10000000, x.id);
  for (const x of C.PLATES) assert.ok(x.price >= 1000000 && x.price <= 5000000, x.id);
});
await test('1回だけ引き落とす・買うと装着・持っていない物は装着できない', () => {
  const p = rich();
  assert.ok(Sh.buyCosme(p, 'sk_m7')); assert.ok(p.skins.includes('sk_m7'));
  assert.equal(Sh.buyCosme(p, 'sk_m7'), false);
  assert.equal(C.useCosme(p, 'fx', 'fx_wing'), false);
  assert.ok(Sh.buyCosme(p, 'fx_ash') && C.equippedFx(p).id === 'fx_ash');
  assert.ok(Sh.buyCosme(p, 'np_gold') && C.equippedPlate(p).id === 'np_gold');
  assert.equal(p.money, 100000000 - 8000000 - 3000000 - 5000000);
  p.money = 10; assert.equal(Sh.buyCosme(p, 'fx_wing'), false); assert.equal(p.money, 10);
});
await test('保存に失敗したら金も持ち物も戻る', () => {
  const p = rich(); p.save = () => false;
  const skins = [...p.skins], econ = JSON.stringify(p.econ);
  for (const id of ['sk_vk5', 'kc_w_vk5', 'fx_gold', 'np_iron']) assert.equal(Sh.buyCosme(p, id), false, id);
  assert.equal(p.money, 100000000); assert.deepEqual(p.skins, skins); assert.deepEqual(C.ownedCosme(p), []);
  assert.equal(p.econ.cosme?.fx, undefined); assert.equal(JSON.stringify(p.econ), econ);
});
await test('カウンターは買った型だけ数え、実績に数えられる', () => {
  const p = rich();
  assert.equal(C.countKill(p, 'w_vk5'), false);
  assert.ok(Sh.buyCosme(p, 'kc_w_vk5'));
  assert.ok(C.countKill(p, 'w_vk5')); assert.equal(C.countKill(p, 'w_kr556'), false); assert.equal(C.killCount(p, 'w_vk5'), 1);
  Sh.buyCosme(p, 'fx_ash'); Sh.buyCosme(p, 'np_iron'); A.checkAchievements(p, { silent: true });
  assert.ok(A.achUnlocked(p, 'cosme1'));
});
done('E21 外観の買い物');
