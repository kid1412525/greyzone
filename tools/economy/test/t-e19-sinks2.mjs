// 追加の支出と資金不足対策（ECO-018 第1段階）
import { test, done, assert, ITEMS, Inv, load, prof } from './h.mjs';
const K = await load('sinks.js'), P = await load('prestige.js'), W = await load('special-op.js'), TK = await load('tickets.js'), F = await load('boss-forge.js'), Q = await load('deploy-quote.js'), S = await load('econ-save.js');
const { ECON_TABLE } = await load('econ-table.js');
const mk = (money) => { const p = prof(); p.econ ||= S.newEcon(Date.now()); p.money = money; return p; };

await test('指名討伐の料金は決定どおり。出せた時だけ1回払う', () => {
  assert.deepEqual(K.HUNT_FEE, { normal: 500000, kimitsu: 1500000, gokuhi: 4000000, zetsumitsu: 8000000 });
  const id = K.huntTargets('outskirts')[0].id, squads = [];
  const game = (p, choice, mapId = 'outskirts') => ({ profile: p, sinkChoice: choice, world: { mapId }, containers: { list: [] }, bosses: { squads, spawnSquad: (x) => { const s = { def: { id: x }, boss: { alive: true, pos: { x: 1, y: 0, z: 2 }, name: 'b' } }; squads.push(s); return s; } } });
  const p = mk(2000000), g = game(p, { hunt: id, intel: 'boss' });
  const marks = K.sinkStart(g, 'normal');
  assert.equal(g.huntTarget, id); assert.equal(marks.length, 1);
  assert.equal(p.money, 2000000 - 500000 - K.INTEL_FEE.normal);
  assert.equal(p.econ.sink.hunts, 1);
  const q = mk(100000), other = game(q, { hunt: id }); K.sinkStart(other, 'normal'); assert.equal(q.money, 100000);
  const r = mk(2000000), wrong = game(r, { hunt: id }, 'dam'); K.sinkStart(wrong, 'normal'); assert.equal(r.money, 2000000);
  assert.equal(Q.deployQuote(mk(0), { hunt: id, tier: 'kimitsu', squad: [] }).rows.hunt, 1500000);
  assert.equal(Q.deployQuote(mk(0), { hunt: id, map: 'dam', squad: [] }).rows.hunt, 0);
});
await test('偵察の敵情・脱出は示せる時だけ払う', () => {
  const p = mk(1000000);
  const g = { profile: p, sinkChoice: { intel: 'exit' }, extracts: [], bots: { bots: [] }, containers: { list: [] } };
  assert.equal(K.sinkStart(g, 'normal'), null); assert.equal(p.money, 1000000);
  g.sinkChoice = { intel: 'exit' }; g.extracts = [{ open: true, x: 0, z: 0, name: 'A' }, { open: false, x: 9, z: 9, name: 'B' }];
  assert.equal(K.sinkStart(g, 'normal').length, 1); assert.equal(p.money, 900000);
});
await test('支払い前の資金の確認', () => {
  const p = mk(1000000); p.entryValue = () => 0;
  assert.equal(K.fundsWarning(p, 100000), null);
  assert.ok(K.fundsWarning(p, 600000));
  assert.equal(K.fundsWarning(p, 0), null);
});
await test('緊急支給は装備をそろえられない人に1日1枚', () => {
  const p = mk(1000); p.stash.items.length = 0; for (const k of Object.keys(p.equip)) p.equip[k] = null; p.pockets.items.length = 0; p.secure.items.length = 0; p.boxes = [];
  const t = TK.ensureTickets(p); t.low = 0; t.aidDay = 0;
  const now = new Date(2027, 0, 5, 12).getTime();
  assert.equal(TK.emergencyTicket(p, now), true); assert.equal(t.low, 1);
  t.low = 0; assert.equal(TK.emergencyTicket(p, now), false);
  assert.equal(TK.emergencyTicket(p, now + 86400000), true);
  t.low = 0; p.money = 300000; assert.equal(TK.emergencyTicket(p, now + 2 * 86400000), false);
  p.money = 0; p.stash.autoAdd(Inv.newItem('l_goldbar')); p.stash.autoAdd(Inv.newItem('w_hk416'));
  assert.equal(TK.emergencyTicket(p, now + 3 * 86400000), false);
});
await test('装備中や箱に品がある人には緊急支給しない', () => {
  const now = new Date(2027, 0, 5, 12).getTime();
  for (const put of [(p) => { p.equip.primary = Inv.newItem('w_m7'); }, (p) => { const bag = Inv.newItem('bp_frame'); bag.grid.autoAdd(Inv.newItem('w_m7')); p.boxes = [bag]; }]) {
    const p = mk(0); p.stash.items.length = 0; for (const k of Object.keys(p.equip)) p.equip[k] = null; p.pockets.items.length = 0; p.secure.items.length = 0; p.boxes = [];
    put(p); const t = TK.ensureTickets(p); t.low = 0; t.aidDay = 0;
    assert.equal(TK.emergencyTicket(p, now), false);
  }
});
await test('週替わりの銘板は週に各1点。出資は口数で称号', () => {
  const p = mk(100000000), now = new Date(2027, 0, 5, 12).getTime(), [a] = P.weeklyGoods(now);
  assert.equal(P.buyWeekly(p, a.id, now), true); assert.equal(P.buyWeekly(p, a.id, now), false);
  assert.equal(P.ownedWeekly(p)[0].serial, 1);
  assert.equal(P.buyWeekly(p, a.id, now + 8 * 86400000), false, '先週の品は買えない');
  assert.equal(P.weekNo(new Date('2027-01-03T23:59:00+09:00').getTime()) + 1, P.weekNo(new Date('2027-01-04T00:00:00+09:00').getTime()));
  assert.equal(P.donate(p), true); assert.equal(P.donated(p), 1); assert.equal(p.money, 100000000 - a.price - P.DONATE_UNIT);
  const q = Inv.Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  assert.equal(q.econ.donate, 1); assert.equal(q.econ.weekly.length, 1);
});
await test('特別作戦は生還を毎回記録。追加条件は敵の体力を増やす', () => {
  const p = mk(300000000), bot = { health: { parts: { head: { hp: 10, max: 10 } } } };
  const game = { profile: p, state: 'menu', bots: { bots: [bot] }, specialChoice: 'sop_ext', raidT: 300 };
  assert.ok(W.specialStart(game, 'facility'));
  assert.equal(p.money, 200000000); assert.equal(game.wopsHpMul, W.HARD.hp); assert.equal(bot.health.parts.head.hp, 16);
  assert.ok(W.specialSettle(game, 'survived'));
  assert.equal(game.wopsHpMul, 1);
  game.specialChoice = 'sop_ext'; game.raidT = 200; W.specialStart(game, 'facility'); assert.equal(W.specialSettle(game, 'survived'), null);
  assert.deepEqual(W.specialRecord(p, 'sop_ext'), { clears: 2, hard: 2, best: 200 });
});
await test('専用パーツの店頭価格（基準価値と買取は据え置き）と蜂群の工房製作', () => {
  assert.deepEqual([ECON_TABLE.w_m7[1], ECON_TABLE.md_m7_supp[1], ECON_TABLE.md_mrad_pg[1], ECON_TABLE.md_kb_tac[1]], [900000, 580000, 250000, 220000]);
  assert.deepEqual([ECON_TABLE.w_m7[0], ECON_TABLE.md_m7_supp[0], ECON_TABLE.md_m7_supp[2]], [780000, 110000, 41800]);
  assert.equal(ECON_TABLE.md_kb_mag[1], null);
  const p = mk(100000);
  for (const [id, n] of [['l_kumabachi', 2], ['l_bossmedal', 5]]) for (let i = 0; i < n; i++) p.stash.autoAdd(Inv.newItem(id));
  assert.equal(F.forge(p, 'f_kbmag').ok, false);
  p.money = 200000;
  assert.equal(F.forge(p, 'f_kbmag').ok, true); assert.equal(p.money, 50000);
});
done('E19 追加の支出と資金不足対策');
