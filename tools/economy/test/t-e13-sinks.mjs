import { test, done, assert, ITEMS, Inv, load, prof } from './h.mjs';
const K = await load('sinks.js'), S = await load('supply.js');

const { newEcon } = await load('econ-save.js');
const mk = () => { const p = prof(); p.econ ||= newEcon(Date.now()); return p; };
const box = (id) => { const g = new Inv.Grid(6, 6); if (id) g.autoAdd(Inv.newItem(id)); return { kind: 'container', type: 'crate', pos: { x: 0, y: 0, z: 0 }, grid: null, opened: false, id, make: g }; };
const game = (p, boxes, choice) => ({ profile: p, sinkChoice: choice, containers: { list: boxes, preview: (c) => { c.grid ||= c.make; return c; } } });

await test('偵察情報は料金を1回だけ引き、価値の高い箱を3か所選ぶ', () => {
  const p = mk(); p.money = 1000000;
  const boxes = [box('l_matches'), box('l_goldbar'), box('l_gpu'), box('l_thermal'), box()];
  const g = game(p, boxes, { intel: true });
  const marks = K.sinkStart(g, 'kimitsu');
  assert.equal(new Set(marks).size, 3); assert.ok(marks.every((c) => boxes.includes(c)));   // 上位10から3つの選び方は t-e16
  assert.equal(p.money, 1000000 - K.INTEL_FEE.kimitsu);
  assert.ok(boxes.every((c) => !c.opened), '箱は開けない');
  assert.equal(K.sinkStart(g, 'kimitsu'), null);
  assert.equal(p.money, 1000000 - K.INTEL_FEE.kimitsu);
});
await test('足りなければ何も起きない。貸し出し・略奪者では払わない', () => {
  const p = mk(); p.money = 100;
  assert.equal(K.sinkStart(game(p, [box('l_gpu')], { intel: true }), 'normal'), null);
  assert.equal(p.money, 100);
  p.money = 1000000;
  const g = game(p, [box('l_gpu')], { intel: true, show: 'flare' }); g.scavRun = {};
  K.sinkStart(g, 'normal');
  assert.equal(K.sinkSettle(g, 'survived'), null);
  assert.equal(p.money, 1000000);
});
await test('脱出演出は生還した時だけ払う', () => {
  const p = mk(); p.money = 1000000;
  for (const status of ['dead', 'mia']) { const g = game(p, [], { show: 'fireworks' }); K.sinkStart(g, 'normal'); assert.equal(K.sinkSettle(g, status), null); }
  assert.equal(p.money, 1000000);
  const g = game(p, [], { show: 'fireworks' }); K.sinkStart(g, 'normal');
  assert.equal(K.sinkSettle(g, 'survived').id, 'fireworks');
  assert.equal(p.money, 500000);
  assert.equal(K.sinkSettle(g, 'survived'), null);
});
await test('刻印は記号を除き、保存して読み直しても残る。同じ字には払わない', () => {
  const p = mk(); p.money = 1000000;
  const w = Inv.newItem('w_vk5'); p.stash.autoAdd(w);
  assert.equal(K.cleanEngrave('<img src=x>"あ"'), 'img src=xあ');
  assert.equal(K.cleanEngrave('あ'.repeat(30)).length, K.ENGRAVE_MAX);
  assert.equal(K.engrave(p, w, '  '), false);
  assert.equal(K.engrave(p, w, '灰狼'), true);
  assert.equal(K.engrave(p, w, '灰狼'), false);
  assert.equal(p.money, 1000000 - K.ENGRAVE_FEE);
  const q = Inv.Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  assert.equal(q.stash.items.find((x) => x.id === 'w_vk5' && x.engrave)?.engrave, '灰狼');
  assert.equal(q.econ.sink.spent, K.ENGRAVE_FEE);
});
await test('鍵の部屋の組は、実在する品だけで鍵とダイヤを含まない', () => {
  for (const key of Object.keys(S.ROOM)) {
    assert.ok(S.THEMES[S.ROOM_THEME[key]], key);
    assert.equal(S.ROOM[key].length, 3, key);
  }
  for (const t of Object.values(S.THEMES)) for (const [id] of [...t.items, ...t.hi, ...t.top]) { assert.ok(ITEMS[id], id); assert.ok(ITEMS[id].type !== 'key' && !/diamond/.test(id), id); }
});
done('E13 任意の支出先・鍵の部屋の組');
