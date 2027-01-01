// E9 新しい赤い戦利品: 置いた品を必ず取り出せる、15種類以上のバッグに入る、図鑑・展示に出る、店で買えない。
import fs from 'node:fs';
import path from 'node:path';
import { test, done, assert, ROOT, ITEMS, LOOT_TABLES, Profile, Grid, newItem, reseed, load, Rar } from './h.mjs';
const J = await load('jackpot.js'), S = await load('econ-save.js'), C = await load('collection.js'), E = await load('economy.js');
const { JACKPOT_ICON } = await load('ui/jackpot-icons.js');

const WANT = { l_empcrown: [4, 4, 9800000], l_qbit: [4, 4, 8500000], l_dragon: [3, 3, 7500000], l_supercore: [3, 3, 7200000], l_regalbox: [2, 3, 6800000], l_goldmask: [2, 3, 6300000], l_atomclock: [3, 2, 6000000], l_bluesap: [1, 2, 5700000], l_eternity: [2, 2, 5500000], l_crimsonruby: [1, 2, 5200000] };
await test('10種の大きさ・値段・色・説明・アイコン・展示モデル', () => {
  const models = fs.readFileSync(path.join(ROOT, 'src/collection3d.js'), 'utf8');
  assert.equal(J.JACKPOT_IDS.length, 10);
  for (const [id, [w, h, v]] of Object.entries(WANT)) {
    const d = ITEMS[id];
    assert.deepEqual([d.w, d.h], [w, h], id); assert.equal(E.sellBase(id), v, id); assert.equal(E.refPrice(id), v, id); assert.equal(E.buyAmount(id), Infinity, id);
    assert.equal(Rar.rarityOf(id), 5, id); assert.ok(d.desc); assert.ok(JACKPOT_ICON[id]().startsWith('<svg'));
    assert.ok(models.includes(`  ${id}(k, m, d)`), id + ' の展示モデル');
    assert.ok(C.isCollectible(id) && C.isDisplayable(id), id);
  }
});
await test('どれも15種類以上のバッグに入る', () => {
  const bags = Object.values(ITEMS).filter((d) => d.type === 'backpack' && !d.retired);
  for (const id of J.JACKPOT_IDS) { const n = bags.filter((b) => new Grid(b.gw, b.gh).autoAdd(newItem(id))).length; assert.ok(n >= 15, `${id} ${n}`); }
});
const open = (tier, rnd) => { const p = Profile.starter(); S.openRaid(p, { map: 'outskirts', tier, mode: 'normal' }); J.drawJackpot(p, rnd); return p; };
await test('率はノーマル0.1・機密0.2・極秘0.5・絶密1.0%、引き直さない', () => {
  for (const [tier, want] of [['normal', 0.001], ['kimitsu', 0.002], ['gokuhi', 0.005], ['zetsumitsu', 0.01]]) {
    reseed('jp:' + tier); let n = 0; const N = 200000;
    const p = Profile.starter();
    for (let i = 0; i < N; i++) { S.openRaid(p, { tier, mode: 'normal' }); if (J.drawJackpot(p)) n++; }
    assert.ok(Math.abs(n / N - want) < want * 0.2, `${tier} ${n / N}`);
  }
  const p = open('normal', () => 0), id = p.econ.open.jackpot; assert.ok(id); J.drawJackpot(p, () => 0.99); assert.equal(p.econ.open.jackpot, id);
});
await test('入る大きさの箱に1回だけ置き、取り出せる。他の品は消えない', () => {
  for (const id of J.JACKPOT_IDS) {
    const p = open('normal', () => 0); p.econ.open.jackpot = id;
    const mk = (table) => { const t = LOOT_TABLES[table], grid = new Grid(t.gw, t.gh); grid.autoAdd(newItem('l_chain')); return { kind: 'container', type: table, table, grid }; };
    assert.equal(J.placeJackpot(p, mk('jacket'), newItem), null);
    const box = mk('military'), got = J.placeJackpot(p, box, newItem);
    assert.ok(got, id); assert.equal(box.grid.items.length, 2); assert.equal(box.grid.items.filter((x) => x.id === id).length, 1);
    box.grid.remove(got); assert.ok(new Grid(9, 9).autoAdd(got));
    assert.equal(J.placeJackpot(p, mk('military'), newItem), null);
  }
});
done('E9 新しい赤い戦利品');
