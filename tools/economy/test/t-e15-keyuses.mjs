// E15 鍵・カードの開けられる回数: 分析の切り上げと、ゲーム本体の扉(src/doors.js)の実際の動きが一致する。
import { test, done, assert, ITEMS, Inv, load } from './h.mjs';
import { UNLOCK, opensOf } from '../key-uses.mjs';
const D = await load('doors.js'), HR = await load('high-rate.js'), { ECON_TABLE } = await load('econ-table.js'), S = await load('supply.js');

/** 扉の処理そのものを、消滅するまで繰り返す */
function play(id, uses, tier) {
  HR.setRaidTier(tier);
  const g = new Inv.Grid(2, 2), it = Inv.newItem(id); it.uses = uses; g.autoAdd(it);
  const self = { game: { hud: { toast() {} }, inv: null }, sfx() {} };
  let n = 0;
  while (g.items.includes(it) && n < 1000) { D.Doors.prototype.unlock.call(self, { card: true }, { it, grid: g }); n++; }
  HR.setRaidTier('normal');
  return n;
}
await test('赤10を絶密で使うと 10→4→消滅の2回', () => { assert.equal(opensOf(10, 'zetsumitsu'), 2); assert.equal(play('kc_red', 10, 'zetsumitsu'), 2); assert.equal(play('kc_red', 1, 'zetsumitsu'), 1); });
await test('全部の部屋の鍵 × 全難度で、切り上げの回数と扉の実際の回数が同じ', () => {
  const keys = Object.keys(S.ROOM); assert.ok(keys.length > 5);
  for (const id of keys) for (const tier of Object.keys(UNLOCK)) { const uses = ITEMS[id].uses; assert.equal(ECON_TABLE[id][5], uses, id); assert.equal(play(id, uses, tier), opensOf(uses, tier), `${id} ${tier}`); }
});
done('E15 鍵の開けられる回数');
