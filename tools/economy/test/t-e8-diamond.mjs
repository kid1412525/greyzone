// E8 ダイヤ: 表に残らない、出撃ごとに1回、最初の自分で開けた箱だけ、読み込み直しても同じ、平均 180〜220。
import { test, done, assert, LOOT_TABLES, HR, Inv, Profile, Grid, newItem, reseed, load } from './h.mjs';
const D = await load('diamond.js'), S = await load('econ-save.js'), K = await load('keys.js');
const { firstFind, LAYERS } = await import('../diamond-sim.mjs');

const raid = (mode = 'normal', rnd = () => 0) => { const p = Profile.starter(); S.openRaid(p, { map: 'outskirts', tier: 'normal', mode }); D.drawDiamond(p, rnd); return p; };
const box = (extra) => { const grid = new Grid(3, 3); grid.autoAdd(newItem('l_statue')); grid.autoAdd(newItem('l_chain')); return { kind: 'container', type: 'safe', table: 'safe', grid, ...extra }; };
const count = (g) => g.items.filter((i) => i.id === 'l_diamond').length;

await test('どの表にもダイヤがない', () => {
  K.ensureVaultTable();
  for (const [n, t] of Object.entries(LOOT_TABLES)) assert.ok(!t.items.some((e) => e[0] === 'l_diamond'), n);
  for (const tier of HR.RAID_TIER_ORDER) { HR.setRaidTier(tier); reseed('nodia:' + tier); for (const t of Object.keys(LOOT_TABLES)) for (let i = 0; i < 300; i++) assert.equal(count(Inv.generateLoot(t)), 0, t); }
  HR.setRaidTier('normal');
});
await test('対象は通常とスカブだけ。引き直さない（保存して読み直しても同じ）', () => {
  assert.equal(raid('boss').econ.open.diamond, undefined);
  const p = raid('scav'); assert.equal(p.econ.open.diamond, true);
  D.drawDiamond(p, () => 0.99); assert.equal(p.econ.open.diamond, true);
  assert.equal(Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON()))).econ.open.diamond, true);
});
await test('最初に自分で開けた箱の先頭に1個。死体・討伐ケース・先に漁られた箱には出ない', () => {
  const p = raid();
  assert.equal(D.placeDiamond(p, { kind: 'corpse', grid: new Grid(3, 3), pockets: new Grid(5, 1) }), null);
  assert.equal(D.placeDiamond(p, box({ type: 'bosscache', table: 'airdrop' })), null);
  assert.equal(D.placeDiamond(p, box({ botOpened: true })), null);
  const a = box(), b = box(), had = a.grid.items.length;
  assert.ok(D.placeDiamond(p, a)); assert.equal(count(a.grid), 1); assert.equal(a.grid.items.length, had + 1);
  const gem = a.grid.items.find((i) => i.id === 'l_diamond'); assert.deepEqual([gem.x, gem.y], [0, 0]);
  assert.equal(D.placeDiamond(p, b), null); assert.equal(count(b.grid), 0);
  assert.equal(D.foundDiamond(p, gem), true); assert.equal(D.foundDiamond(p, gem), false);
  assert.equal(p.econ.dia.found, 1); assert.ok(p.econ.dia.first.found);
  assert.deepEqual(D.endDiamond(p, 'survived', new Set([gem.uid])), { out: true, first: true });
});
await test('はずれの出撃には出ない。死亡はセキュアなら保護', () => {
  assert.equal(D.placeDiamond(raid('normal', () => 0.9), box()), null);
  const p = raid(), a = box(); const gem = D.placeDiamond(p, a);
  assert.deepEqual(D.endDiamond(p, 'killed', new Set([gem.uid]), new Set([gem.uid])), { saved: true });
});
await test('各層1万人で初発見の平均 180〜220', () => {
  for (const k of Object.keys(LAYERS)) { const r = firstFind(k, 10000); assert.ok(r.mean >= 180 && r.mean <= 220, `${k} ${r.mean}`); assert.equal(r.miss, 0); }
});
await test('発見の保存は記録だけ（出撃中に拾った品は保存されない）', () => {
  localStorage.removeItem('greyzone_profile_v1'); localStorage.removeItem('greyzone_econ_rev');
  const p = Profile.load(); S.openRaid(p, { map: 'outskirts', tier: 'normal', mode: 'normal' }); D.drawDiamond(p, () => 0); p.save();
  const money = p.money, n = p.stash.items.length;
  const b = box(), gem = D.placeDiamond(p, b);
  p.money += 12345; p.stash.autoAdd(newItem('l_statue'));   // 出撃中の持ち物の変化
  assert.ok(D.foundDiamond(p, gem)); assert.equal(D.saveFound(p), true);
  const q = Profile.load();
  assert.equal(q.money, money); assert.equal(q.stash.items.length, n);
  assert.equal(q.econ.dia.found, 1); assert.equal(q.econ.open.seen, true);
  p.save(); assert.equal(Profile.load().money, money + 12345, '後の保存は通る');
});
done('E8 ダイヤ');
