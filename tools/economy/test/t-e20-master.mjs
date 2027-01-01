// MASTER CUSTOM: 完成の記録と報酬、完成品の保険、絶密ボスの所持、製作の値段（公開前は何も起きない）
import { test, done, assert, ITEMS, Inv, load, prof } from './h.mjs';
const MC = await load('master-custom.js'), { MASTER_PARTS } = await load('master-parts.js'), L = await load('master-loot.js'), R = await load('master-record.js');
const Ins = await load('insurance.js'), A = await load('achievements.js'), F = await load('boss-forge.js'), UI = await load('ui/master-ui.js');
const { newItem, Profile } = Inv;
const { MASTER_FORGE } = await load('master-parts.js');
const build = (id) => { const w = newItem(id); w.mods = Object.fromEntries(Object.entries(MC.MASTER[id].need).map(([s, p]) => [s, newItem(p)])); return w; };
const mk = () => { const p = prof(); p.money = 20000000; p.master = null; for (const k of Object.keys(p.equip)) p.equip[k] = null; p.stash.items.length = 0; return p; };

await test('公開前: 記録・所持・保険の別条件・表示は出ない', () => {
  const p = mk(), w = build('w_m7'); p.equip.primary = w;
  assert.equal(L.isMasterGun(w), false);
  assert.deepEqual(R.checkMaster(p), []); assert.equal(p.master, null);
  assert.equal(L.rollMasterDrop({ boss: 'cmd', tier: 'zetsumitsu', profile: p, raid: {}, rnd: () => 0 }), null);
  assert.ok(!Ins.insTermsFor(p, w).master); assert.equal(Ins.insTermsFor(p, w).fee, 0.13);
  assert.equal(UI.masterFrameHTML(w), ''); assert.equal(UI.masterPanelHTML(w), '');
  assert.ok(!F.FORGE.some((r) => MASTER_PARTS[r.part]));
});

Object.assign(ITEMS, MASTER_PARTS);   // ここから先の試験だけで使う
MC.setMasterLiveForTest(true);

await test('初回完成で報酬。外すと効果は消え、履歴と図鑑は残る。保存しても残る', () => {
  const p = mk(), w = build('w_m7'); p.stash.autoAdd(w);
  const a = R.checkMaster(p, 1000);
  assert.equal(a.length, 1); assert.ok(a[0].first);
  assert.ok(p.skins.includes('mc_m7')); assert.ok(A.ownedTitles(p).some((t) => t.id === 'mc_w_m7'));
  assert.equal(R.checkMaster(p, 2000).length, 0);
  const part = w.mods.stock; w.mods.stock = null;
  assert.equal(R.checkMaster(p, 3000).length, 0); assert.equal(w.mc, undefined); assert.equal(UI.masterFrameHTML(w), '');
  assert.match(UI.masterPanelHTML(w), /専用パーツ 4\/5/);
  w.mods.stock = part;
  const b = R.checkMaster(p, 4000); assert.equal(b.length, 1); assert.ok(!b[0].first);
  assert.match(UI.masterPanelHTML(w), /反動制御 −90%/);
  p.stash.remove(w); R.checkMaster(p, 5000);
  const q = Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  assert.equal(q.master.first.w_m7, 1000); assert.equal(q.master.history.length, 2); assert.ok(A.ownedTitles(q).some((t) => t.id === 'mc_w_m7'));
});

await test('6丁そろうと特別称号', () => {
  const p = mk(), ids = Object.keys(MC.MASTER);
  let last;
  for (const id of ids) { p.equip.primary = build(id); last = R.checkMaster(p); assert.equal(last.length, 1, id); }
  assert.ok(last[0].all); assert.ok(A.ownedTitles(p).some((t) => t.id === 'mc_all'));
  assert.equal(R.masterCount(p), 6);
});

const die = (p, carried = []) => Ins.settleInsurance(p, carried, 'dead');
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

await test('完成品の保険: 基準378万・保険料20%・2出撃後に部品ごと戻る', () => {
  const p = mk(), w = build('w_m7'); p.equip.primary = w;
  assert.equal(L.masterBasis(w), 3780000);
  assert.equal(Ins.insFee(p, w), 756000);
  assert.equal(Ins.buyPolicy(p, ['primary']), 756000);
  p.equip.primary = null;
  const a = withRandom(0, () => die(p));
  assert.deepEqual(a.queued, ['w_m7']); assert.equal(p.insurance.claims[0].left, 2);
  assert.equal(die(p).arrived.length, 0);
  assert.deepEqual(die(p).arrived, ['w_m7']);
  const back = Inv.deserializeItem(p.base.mail.at(-1).item);
  assert.ok(L.isMasterGun(back)); assert.equal(Object.keys(back.mods).length, 5);
});

await test('完成品の保険: 外して持ち帰った部品は返さない。生還・未加入は何も返らない', () => {
  const p = mk(), w = build('w_m7'); p.equip.primary = w;
  Ins.buyPolicy(p, ['primary']);
  const taken = w.mods.stock; w.mods.stock = null; p.equip.primary = null;
  withRandom(0, () => die(p, [taken]));
  const got = Inv.deserializeItem(p.insurance.claims[0].item);
  assert.equal(got.mods.stock, undefined); assert.ok(got.mods.grip);
  p.insurance.claims.length = 0;
  p.equip.primary = build('w_m7'); Ins.buyPolicy(p, ['primary']); p.equip.primary = null;
  assert.equal(withRandom(0, () => Ins.settleInsurance(p, [], 'survived')).queued.length, 0);
  assert.equal(withRandom(0, () => die(p)).queued.length, 0);
});

await test('絶密の対象ボスだけ 0.5%。同じ出撃の2丁目と、持っている間は出ない', () => {
  const p = mk(), raid = {}, roll = (o) => L.rollMasterDrop({ boss: 'cmd', tier: 'zetsumitsu', profile: p, raid, rnd: () => 0.0049, ...o });
  assert.equal(roll({ tier: 'gokuhi' }), null); assert.equal(roll({ boss: 'brt' }), null);
  assert.equal(roll({ rnd: () => 0.005 }), null);
  const it = roll();
  assert.ok(it && L.isMasterGun(it) && it.loaded > 0 && it.ammoType);
  assert.equal(roll(), null);
  p.stash.autoAdd(it);
  assert.equal(roll({ raid: {} }), null);
  assert.equal(R.checkMaster(p)[0].id, 'w_m7'); assert.equal(p.master.history[0].from, 'boss');
  for (const [boss, id] of Object.entries(L.BOSS_MASTER)) assert.equal(L.makeMaster(id).id, id, boss);
});

await test('新3丁の専用品の製作: 1丁ぶんで討伐章6・90万', () => {
  const rows = MASTER_FORGE; assert.equal(rows.length, 15);
  for (const gun of ['w_rasetsu', 'w_hakko', 'w_yoiyami']) {
    const mine = rows.filter((r) => ITEMS[r.part].only[0] === gun);
    assert.equal(mine.reduce((a, r) => a + r.cost, 0), 900000);
    assert.equal(mine.flatMap((r) => r.need).filter(([id]) => id === 'l_bossmedal').reduce((a, [, n]) => a + n, 0), 6);
  }
});

await test('どれでもよい遺品は、製作で指定される遺品を後に使う', () => {
  const p = mk(), rid = F.FORGE.find((r) => r.id === 'f_poster').id;
  for (const id of ['l_bossmedal', 'l_optic', 'l_suzuran']) p.stash.autoAdd(newItem(id));
  assert.deepEqual(F.forge(p, rid).used.sort(), ['l_bossmedal', 'l_suzuran']);
});

MC.setMasterLiveForTest(false);
for (const k of Object.keys(MASTER_PARTS)) delete ITEMS[k];
done('t-e20-master');
