// 装備の補充・まとめて修理（src/restock.js）と、前回の装備の買い直し（loadouts.js）。
import { test, done, assert, ITEMS, Inv, T, load, prof } from './h.mjs';
const R = await load('restock.js');
const L = await load('loadouts.js');
const F = await load('econ-funds.js');
const Base = await load('base.js');

/** 銃と装備はあるが、弾も薬も持っていない客。 */
function empty(money = 5000000, ll = 4) {
  const p = prof(ll);
  p.money = money; p.stash = new Inv.Grid(10, 18);
  p.equip.primary = Inv.newItem('w_kr556'); p.equip.primary.loaded = 0;
  p.equip.rig = Inv.newItem('rig_assault'); p.equip.armor = Inv.newItem('ar_assault');
  p.pockets = new Inv.Grid(5, 1);
  return p;
}
const json = (p) => JSON.stringify(p.toJSON());
const bench = (p, lv) => { Base.ensureBase(p).lv.repair = lv; };
const carried = (p, f) => [p.equip.rig?.grid, p.pockets].filter(Boolean).flatMap((g) => g.items).filter((it) => f(ITEMS[it.id])).reduce((a, it) => a + (ITEMS[it.id].stack ? it.count : 1), 0);

await test('下見は何も変えず、本番は見積もりと同じだけ払って同じだけ入る', () => {
  const p = empty(), before = json(p);
  const plan = R.restockPlan(p);
  assert.equal(json(p), before);
  assert.ok(plan.cost > 0 && plan.lines.length >= 3);
  const r = R.restockApply(p);
  assert.ok(r.cost <= plan.cost);
  assert.equal(p.money, 5000000 - r.cost);
  const bought = r.lines.reduce((a, l) => a + l.bought, 0), got = carried(p, (d) => d.type === 'ammo' || d.type === 'med') + p.equip.primary.loaded;
  assert.equal(got, bought);
  assert.ok(carried(p, (d) => d.type === 'med' && d.stopBleed) > 0);
});
await test('続けてもう一度押しても、二重に払わず二重に入らない', () => {
  const p = empty(); R.restockApply(p);
  const after = json(p), r = R.restockApply(p);
  assert.equal(r.cost, 0); assert.equal(r.lines.length, 0); assert.equal(json(p), after);
});
await test('保存して読み直しても、もう足りない物はない', () => {
  const p = empty(); R.restockApply(p);
  const q = Inv.Profile.fromJSON(JSON.parse(json(p)));
  assert.equal(R.restockPlan(q).cost, 0);
  assert.equal(q.money, p.money);
});
await test('倉庫にある物は無料で先に使う', () => {
  const p = empty();
  const id = R.restockPlan(p).lines[0].id;
  p.stash.autoAdd(Inv.newItem(id, { count: ITEMS[id].stack }));
  const r = R.restockApply(p);
  assert.equal(r.lines[0].stash, Math.min(ITEMS[id].stack, r.lines[0].stash + r.lines[0].bought));
  assert.ok(r.lines[0].stash > 0);
});
await test('リグもポケットも空きがなければ、払わない', () => {
  const p = empty(); p.equip.rig = null; p.equip.primary = null;
  for (let i = 0; i < 5; i++) p.pockets.place(Inv.newItem('l_watch'), i, 0, false);
  const r = R.restockApply(p);
  assert.equal(r.cost, 0); assert.equal(p.money, 5000000);
  assert.ok(r.skipped.length && r.skipped.every((s) => s.why === 'リグ・ポケットに空きがない'));
});
await test('資金不足は理由と不足額を出し、所持金を超えて払わない', () => {
  const p = empty(100);
  const r = R.restockPlan(p);
  assert.ok(r.skipped.some((s) => s.why === '資金不足'));
  assert.ok(r.short > 0);
  assert.ok(r.cost <= 100);
});
await test('商人の解放条件を超えて買わない', () => {
  const p = empty(); p.equip.primary.ammoType = Object.keys(ITEMS).find((id) => ITEMS[id].type === 'ammo' && ITEMS[id].caliber === ITEMS.w_kr556.caliber && T.bestOffer(id, prof(1, 1)).locked);
  assert.ok(p.equip.primary.ammoType);
  const q = prof(1, 1); p.progress = q.progress; p.traders = q.traders;
  const r = R.restockPlan(p);
  assert.ok(r.skipped.some((s) => /で解放/.test(s.why)));
  assert.ok(!r.lines.some((l) => l.id === p.equip.primary.ammoType && l.bought));
});
await test('弾の1日の上限を超えて買わない', () => {
  const p = empty(); const id = Object.keys(ITEMS).find((i) => ITEMS[i].type === 'ammo' && ITEMS[i].caliber === ITEMS.w_kr556.caliber && Number.isFinite(F.buyRoom(prof(), i)) && !T.bestOffer(i, prof(4)).locked);
  assert.ok(id);
  p.equip.primary.ammoType = id;
  F.notePurchase(p, id, F.buyRoom(p, id));
  const r = R.restockPlan(p);
  assert.ok(r.skipped.some((s) => s.why === '本日の購入上限'));
  assert.ok(!r.lines.some((l) => l.id === id && l.bought));
});
await test('外した行は買わない', () => {
  const p = empty(), no = new Set();
  for (let i = 0; i < 10; i++) for (const l of R.restockPlan(p, { no }).lines) no.add(l.key);   // 外すと、代わりの行が出ることがある
  const r = R.restockApply(p, { no });
  assert.equal(r.cost, 0); assert.equal(p.money, 5000000);
});
await test('まとめて修理は見積もりどおりに払い、2回目は何もしない。修理台がなければ払わない', () => {
  const p = empty(); p.equip.armor.dur = 5; p.equip.helmet = Inv.newItem('hm_fast'); p.equip.helmet.dur = 5;
  const spare = Inv.newItem('ar_plate'); spare.dur = 5; p.stash.autoAdd(spare);
  bench(p, 0); const none = R.repairPlan(p); assert.equal(none.cost, 0); R.repairApply(p); assert.equal(p.money, 5000000);
  bench(p, 1);
  const plan = R.repairPlan(p);
  assert.equal(plan.rows.filter((r) => r.on).length, 2);
  const r = R.repairApply(p);
  assert.equal(r.n, 2); assert.equal(r.cost, plan.cost); assert.equal(p.money, 5000000 - plan.cost);
  assert.equal(spare.dur, 5);      // 倉庫の物は選んだ時だけ
  assert.equal(R.repairApply(p).n, 0);
});
await test('修理の資金が足りなければ、足りる分だけ直して不足額を出す', () => {
  const p = empty(); bench(p, 1); p.equip.armor.dur = 5; p.equip.helmet = Inv.newItem('hm_fast'); p.equip.helmet.dur = 5;
  const full = R.repairPlan(p).cost; p.money = full - 1;
  const plan = R.repairPlan(p);
  assert.ok(plan.rows.some((r) => r.why === '資金不足')); assert.equal(plan.short, 1);
  R.repairApply(p); assert.ok(p.money >= 0);
});
await test('死亡前の装備の買い直し: 1回だけ払い、ナイフは含めない', () => {
  const p = empty(); R.restockApply(p);
  const lo = L.captureLoadout(p, '前回の装備'); lo.id = 'last'; lo.melee = null; p.lastLoadout = lo;
  const knife = p.melee.sel;
  p.loseGear(); assert.ok(R.lostKit(p));
  const money = p.money, r = L.applyLoadout(p, lo);
  assert.ok(r.cost > 0); assert.equal(p.money, money - r.cost); assert.equal(p.melee.sel, knife);
  assert.ok(!r.bought.some((b) => b.what === 'melee'));
  assert.ok(!R.lostKit(p));
  assert.equal(L.applyLoadout(p, lo).cost, 0);
});
await test('倉庫が満杯で受取箱行きになる購入は、下見の toMail で分かる（画面が支払いを止める）', () => {
  const p = empty();
  const lo = L.captureLoadout(p, 't');
  p.equip.primary = Inv.newItem('w_s12'); p.equip.rig = null;
  p.stash = new Inv.Grid(1, 1); p.stash.autoAdd(Inv.newItem('l_watch'));
  const q = L.applyLoadout(p, lo, { dry: true });
  assert.ok(q.cost > 0 && q.toMail > 0);
  assert.equal(p.money, 5000000);
});
await test('信頼度の境目の直前でも、確認画面の額のとおりに請求される（未解放の品は買わない）', () => {
  const setup = () => {
    const p = prof(1, 60);
    p.money = 5000000; p.stash = new Inv.Grid(10, 18); p.pockets = new Inv.Grid(5, 1);
    p.equip.primary = Inv.newItem('w_kr556', { loaded: 0, ammoType: 'a_556fmj' });
    p.equip.secondary = Inv.newItem('w_lr84', { loaded: 0, ammoType: 'a_84ap' });
    p.equip.rig = Inv.newItem('rig_assault');
    p.traders.buy[T.bestOffer('a_556fmj', p).tid] = 69000;
    return p;
  };
  const p = setup(), plan = R.restockPlan(p), money = p.money, r = R.restockApply(p);
  assert.equal(r.cost, plan.cost);
  assert.equal(money - p.money, plan.cost);
});
done('E14 補充と修理');
