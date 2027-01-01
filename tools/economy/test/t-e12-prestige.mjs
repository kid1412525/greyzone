// E12 名品: 1回だけ引き落とす、足りなければ買えない、称号が付く、強さは変わらない（称号だけ）。
import { test, done, assert, Profile, load } from './h.mjs';
const P = await load('prestige.js'), S = await load('econ-save.js'), A = await load('achievements.js'), W = await load('special-op.js');
await test('二重に引き落とさない・足りなければ買えない・称号が付く', () => {
  const p = Profile.starter(); p.econ = S.newEcon(Date.now()); p.money = 600000;
  assert.equal(P.buyPrestige(p, 'pr_city'), false); assert.equal(p.money, 600000);
  assert.equal(P.buyPrestige(p, 'pr_plate'), true); assert.equal(p.money, 100000);
  p.money = 900000; assert.equal(P.buyPrestige(p, 'pr_plate'), false); assert.equal(p.money, 900000);
  assert.equal(A.equipTitle(p, 'pr_plate'), true); assert.equal(A.currentTitle(p).jp, '住人');
  assert.equal(P.PRESTIGE.at(-1).price, 500000000);
});
await test('限定塗装・衣装・内装は買うと使え、持っていない物は使えない', () => {
  const p = Profile.starter(); p.econ = S.newEcon(Date.now()); p.money = 200000000;
  assert.equal(P.useLook(p, 'outfit', 'of_black'), false); assert.equal(P.outfitColor(p), '#ffffff');
  assert.ok(P.buyPrestige(p, 'lim_obsidian') && p.skins.includes('lim_obsidian'));
  assert.ok(P.buyPrestige(p, 'of_sand')); assert.equal(P.outfitColor(p), '#ffe0b0'); P.useLook(p, 'outfit', null); assert.equal(P.outfitColor(p), '#ffffff');
  assert.ok(P.buyPrestige(p, 'hl_gold')); assert.ok(P.hallColor(p));
  assert.equal(p.money, 200000000 - 10000000 - 300000 - 100000000);
});
await test('特別作戦: 始まった時に入場料、初生還だけ称号、払えなければ何もしない', () => {
  const p = Profile.starter(); p.econ = S.newEcon(Date.now()); p.money = 1500000;
  const game = { profile: p, state: 'menu', specialChoice: 'sop_dam' };
  assert.equal(W.specialStart(game, 'dam'), null); assert.equal(p.money, 1500000);
  game.specialChoice = 'sop_out'; assert.equal(W.specialStart(game, 'dam'), null);
  game.specialChoice = 'sop_out'; assert.ok(W.specialStart(game, 'outskirts')); assert.equal(p.money, 500000);
  assert.equal(W.specialSettle(game, 'killed'), null); assert.deepEqual(W.clearedSpecial(p), []);
  p.money = 2000000; game.specialChoice = 'sop_out'; W.specialStart(game, 'outskirts'); assert.ok(W.specialSettle(game, 'survived'));
  game.specialChoice = 'sop_out'; W.specialStart(game, 'outskirts'); assert.equal(W.specialSettle(game, 'survived'), null);
  assert.equal(A.equipTitle(p, 'sop_out'), true);
});
done('E12 名品');
