// 倉庫整理: 消失・重複が起きないこと、お気に入り・ロックの印、セーブの互換。
import { test, done, assert, load, prof } from './h.mjs';
const I = await load('inventory.js'), S = await load('stash-sort.js'), K = await load('keycase.js'), B = await load('base.js'), T = await load('tasks.js');
const N = I.newItem;
const rounds = (g, id) => g.items.filter((i) => i.id === id).reduce((n, i) => n + i.count, 0);
const ammo = (g, n, x, extra = {}) => { const it = Object.assign(N('a_9fmj', { count: n }), extra); assert.ok(g.place(it, x, 0, false)); return it; };

await test('統合: 合計の個数は変わらず、端数の山がまとまる', () => {
  const g = new I.Grid(10, 10), max = I.ITEMS.a_9fmj.stack;
  ammo(g, 10, 0); ammo(g, max - 5, 1); ammo(g, 20, 2);
  const total = rounds(g, 'a_9fmj');
  assert.equal(S.mergeStacks(g), 1); assert.equal(rounds(g, 'a_9fmj'), total);
  assert.equal(new Set(g.items).size, g.items.length); assert.equal(g.items.length, 2);
  assert.ok(g.items.every((i) => i.count > 0 && i.count <= max));
});
await test('印の違う山は混ぜない（統合・重ね置き・自動追加）', () => {
  const g = new I.Grid(10, 10), a = ammo(g, 10, 0, { locked: true }), b = ammo(g, 10, 1);
  assert.equal(S.mergeStacks(g), 0); assert.equal(I.Grid.mergeStack(b, a), 10);
  assert.ok(g.autoAdd(N('a_9fmj', { count: 5 }))); assert.equal(a.count, 10); assert.equal(b.count, 15);
});
await test('ロック中は売れない。付けた部品・中身のロックも守る', () => {
  const w = N('w_vk5'), bag = N('bp_sling');
  assert.equal(K.unsellable(w), false); assert.equal(K.unsellable({ ...w, locked: true }), true);
  w.mods = { sight: Object.assign(N('md_reddot'), { locked: true }) }; assert.equal(K.unsellable(w), true);
  assert.equal(K.unsellable(bag), false); bag.grid.autoAdd(Object.assign(N('l_gpu'), { locked: true })); assert.equal(K.unsellable(bag), true);
});
await test('ロック中は建設の素材・納品に数えない', () => {
  const p = prof(1); p.stash.items.length = 0;
  p.stash.autoAdd(Object.assign(N('l_bolts'), { locked: true })); p.stash.autoAdd(N('l_bolts'));
  assert.equal(B.haveCount(p, 'l_bolts'), 1); assert.equal(T.firCount(p, 'l_bolts'), 1);
});
await test('並べ替え: 品は増えも減りもせず、お気に入りは先頭、マス単価順が効く', () => {
  const g = new I.Grid(10, 20), ids = ['l_bolts', 'w_vk5', 'l_gpu', 'l_wire', 'ar_soft', 'l_watch'];
  for (const id of ids) assert.ok(g.autoAdd(N(id)));
  const fav = g.items.find((i) => i.id === 'l_bolts'); fav.fav = true;
  const before = g.items.map((i) => i.uid).sort();
  for (const m of Object.keys(S.SORT_MODES)) { assert.ok(S.sortStash(g, m).ok); assert.deepEqual(g.items.map((i) => i.uid).sort(), before); assert.equal(g.items[0], fav, m); }
  fav.fav = false; S.sortStash(g, 'cell');
  const per = g.items.map((i) => I.itemValue(i) / (I.ITEMS[i.id].w * I.ITEMS[i.id].h));
  assert.deepEqual(per, [...per].sort((a, b) => b - a));
});
await test('セーブ: 印は残り、印の無い古いセーブもそのまま読める', () => {
  const p = prof(1); p.stash.items.length = 0;
  p.stash.autoAdd(Object.assign(N('l_gpu'), { fav: true, locked: true })); p.stash.autoAdd(N('l_watch'));
  const q = I.Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  assert.equal(q.stash.items.length, 2);
  const gpu = q.stash.items.find((i) => i.id === 'l_gpu'), w = q.stash.items.find((i) => i.id === 'l_watch');
  assert.ok(gpu.fav && gpu.locked); assert.ok(!w.fav && !w.locked);
});
done('E20 倉庫整理');
