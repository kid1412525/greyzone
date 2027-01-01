// E7 供給: 赤い銃は変更前の 50〜70%、入らない品を捨てない、鍵の回数、討伐戦の赤。
import fs from 'node:fs';
import path from 'node:path';
import { test, done, assert, DATA, ITEMS, HR, Inv, reseed, load, newItem, pocketKey, Grid } from './h.mjs';
const { measure } = await import('../redguns.mjs');
const BR = await load('boss-raid.js'), AD = await load('airdrop.js'), E = await load('economy.js'), S = await load('supply.js');

await test('赤い銃の自然供給は変更前の 50〜70%（難度×表）', () => {
  const was = JSON.parse(fs.readFileSync(path.join(DATA, 'redgun-before.json'), 'utf8')), now = measure(20000);
  for (const k of Object.keys(was)) { const r = now[k] / was[k]; assert.ok(r > 0.5 && r < 0.7, `${k} ${r.toFixed(2)}`); }
});
await test('入らない品を捨てない', () => {
  const add = Grid.prototype.forceAdd; let n = 0, lost = 0;
  Grid.prototype.forceAdd = function (it) { n++; const ok = add.call(this, it); if (!ok) lost++; return ok; };
  try {
    for (const tier of HR.RAID_TIER_ORDER) { HR.setRaidTier(tier); reseed('lost:' + tier); for (const t of ['airdrop', 'convoy', 'safe', 'sp_safe', 'lk_safe']) for (let i = 0; i < 1000; i++) Inv.generateLoot(t, Math.random, t === 'convoy' ? 5 : 0); }
  } finally { Grid.prototype.forceAdd = add; HR.setRaidTier('normal'); }
  assert.ok(n > 10000); assert.equal(lost, 0);
});
await test('鍵: 新しい鍵は表の回数、持っている鍵はそのまま、上着の鍵は 12.5%', () => {
  E.applyKeyUses();
  assert.equal(newItem('key_fac_arc').uses, 35);
  assert.equal(newItem('key_fac_arc', { uses: 150 }).uses, 150);
  assert.equal(Inv.POCKET_KEY, 0.125);
});
await test('鍵の部屋の表は実在する鍵と箱', () => {
  for (const id of Object.keys(S.ROOM)) assert.equal(ITEMS[id]?.type, 'key', id);
  assert.equal(S.roomKeyOf([{ key: 'k', rect: { x0: 0, x1: 2, z0: 0, z1: 2 }, y0: 0 }], { x: 1, y: 0, z: 1 }), 'k');
  assert.equal(S.roomKeyOf([{ key: 'k', rect: { x0: 0, x1: 2, z0: 0, z1: 2 }, y0: 0 }], { x: 5, y: 0, z: 1 }), null);
});
await test('極秘の補給の確定枠は専用部品だけ', () => assert.ok(AD.bonusPool('gokuhi').every((id) => /^md_(m7|mrad|kb)_/.test(id))));
await test('討伐戦の赤い銃: 機密15% 極秘55% 絶密100%、2丁にならない', () => {
  const guns = new Set(['w_m7', 'w_mrad', 'w_kb']);
  for (const [tier, want] of [['normal', 0], ['kimitsu', 0.15], ['gokuhi', 0.55], ['zetsumitsu', 1]]) {
    HR.setRaidTier(tier); reseed('br:' + tier); let c = 0; const N = 3000;
    for (let i = 0; i < N; i++) { const k = BR.fillCache('outskirts', tier, false).items.filter((x) => guns.has(x.id)).length; assert.ok(k <= 1); c += k; }
    assert.ok(Math.abs(c / N - want) < 0.03, `${tier} ${c / N}`);
  }
  HR.setRaidTier('normal');
});
done('E7 供給');
