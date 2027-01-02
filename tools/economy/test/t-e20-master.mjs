// MASTER CUSTOM: 完成の記録と報酬、完成品の保険、絶密ボスの所持、製作の値段。伏せた時（MASTER_LIVE=false）は何も起きず、品も消えない
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test, done, assert, ITEMS, LOOT_TABLES, T, Base, Inv, load, prof } from './h.mjs';
const MC = await load('master-custom.js'), { MASTER_PARTS } = await load('master-parts.js'), L = await load('master-loot.js'), R = await load('master-record.js');
const Ins = await load('insurance.js'), A = await load('achievements.js'), F = await load('boss-forge.js'), UI = await load('ui/master-ui.js'), C = await load('collection.js');
const { newItem, Profile } = Inv;
const { MASTER_FORGE } = await load('master-parts.js');
const build = (id) => { const w = newItem(id); w.mods = Object.fromEntries(Object.entries(MC.MASTER[id].need).map(([s, p]) => [s, newItem(p)])); return w; };
const mk = () => { const p = prof(); p.money = 20000000; p.master = null; for (const k of Object.keys(p.equip)) p.equip[k] = null; p.stash.items.length = 0; return p; };

await test('公開: 専用19点が品として入り、図鑑と討伐工房に出る。戦利品の表と商人には出ない', () => {
  assert.ok(MC.MASTER_LIVE && MC.isMasterLive());
  for (const id of Object.keys(MASTER_PARTS)) {
    assert.ok(ITEMS[id] && !ITEMS[id].retired && C.isCollectible(id), id);
    assert.equal(F.FORGE.filter((r) => r.part === id).length, 1, id);
    assert.equal(T.tradersFor(id).length, 0, id);
    assert.ok(!Object.values(LOOT_TABLES).some((t) => t.items.some((r) => r[0] === id)), id);
  }
});

await test('true→false→true の往復で、どこにある専用品もセーブから消えない', () => {
  const p = mk(), ids = Object.keys(MASTER_PARTS);
  p.equip.primary = build('w_rasetsu'); p.stash.autoAdd(build('w_hakko')); p.equip.backpack = newItem('bp_tac');
  const put = (g, id) => assert.ok(g.autoAdd(newItem(id)), id);
  for (const id of ids) put(p.stash, id);
  put(p.pockets, 'md_rasetsu_grip'); put(p.secure, 'md_hakko_pg'); put(p.equip.backpack.grid, 'br_yoiyami_x');
  const box = newItem('bp_tac'); put(box.grid, 'md_yoiyami_mag'); p.boxes = [box];
  Ins.ensureIns(p);
  Ins.buyPolicy(p, ['primary']);
  p.insurance.claims.push({ item: Inv.serializeItem(build('w_yoiyami')), left: 2, slot: 'primary' });
  Base.mailPush(p, build('w_hakko'), 'ins'); Base.mailPush(p, newItem('md_yoiyami_supp'), 'scav');
  const strip = (o) => JSON.stringify(o, (k, v) => (k === 'uid' ? undefined : v));
  const save = (o) => JSON.parse(JSON.stringify(Profile.fromJSON(JSON.parse(JSON.stringify(o))).toJSON()));
  const first = save(p.toJSON());
  const held = JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL('./master-held-child.mjs', import.meta.url))], { input: JSON.stringify(first), maxBuffer: 1 << 26 }));
  assert.equal(strip(held.saved), strip(first));
  assert.equal(strip(save(held.saved)), strip(first));
  for (const id of ids) assert.ok(strip(held.saved).includes(`"id":"${id}"`), id);
  assert.ok(held.readable, '郵便・保険の控え'); assert.deepEqual(held.claimed, { got: 2, left: 0 });
  assert.ok(held.noEffect, '効果が止まる'); assert.ok(held.hidden, '図鑑から外れる'); assert.ok(held.noForge && held.noDrop, '入手が止まる');
});

await test('伏せた時: 記録・所持・保険の別条件・表示は出ない', () => {
  MC.setMasterLiveForTest(false);
  const p = mk(), w = build('w_m7'); p.equip.primary = w;
  assert.equal(L.isMasterGun(w), false);
  assert.deepEqual(R.checkMaster(p), []); assert.equal(p.master, null);
  assert.equal(L.rollMasterDrop({ boss: 'cmd', tier: 'zetsumitsu', profile: p, raid: {}, rnd: () => 0 }), null);
  assert.ok(!Ins.insTermsFor(p, w).master); assert.equal(Ins.insTermsFor(p, w).fee, 0.13);
  assert.equal(UI.masterFrameHTML(w), ''); assert.equal(UI.masterPanelHTML(w), '');
  MC.setMasterLiveForTest(true);
});

await test('初回完成で報酬。外すと効果は消え、履歴と図鑑は残る。保存しても残る', () => {
  const p = mk(), w = build('w_m7'); p.stash.autoAdd(w);
  const a = R.checkMaster(p, 1000);
  assert.equal(a.length, 1); assert.ok(a[0].first);
  assert.ok(p.skins.includes('mc_m7')); assert.ok(A.ownedTitles(p).some((t) => t.id === 'mc_w_m7'));
  assert.equal(R.checkMaster(p, 2000).length, 0);
  const part = w.mods.stock; w.mods.stock = null;
  assert.equal(R.checkMaster(p, 3000).length, 0); assert.equal(w.mc, undefined); assert.equal(UI.masterFrameHTML(w), '');
  assert.match(UI.masterPanelHTML(w), /専用パーツ 5\/6/);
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
  assert.equal(L.masterBasis(w), 3140000);
  assert.equal(Ins.insFee(p, w), 628000);
  assert.equal(Ins.buyPolicy(p, ['primary']), 628000);
  p.equip.primary = null;
  const a = withRandom(0, () => die(p));
  assert.deepEqual(a.queued, ['w_m7']); assert.equal(p.insurance.claims[0].left, 2);
  assert.equal(die(p).arrived.length, 0);
  assert.deepEqual(die(p).arrived, ['w_m7']);
  const back = Inv.deserializeItem(p.base.mail.at(-1).item);
  assert.ok(L.isMasterGun(back)); assert.equal(Object.keys(back.mods).length, 6);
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

await test('完成品の保険: 基準は作り直しの現金、返るのは65%', () => {
  const p = mk();
  assert.deepEqual(Object.keys(MC.MASTER).map((id) => L.masterBasis(build(id))), [3140000, 2000000, 1820000, 750000, 900000, 1050000]);
  for (const [r, n] of [[0.649, 1], [0.65, 0]]) {
    p.insurance = null; p.equip.primary = build('w_rasetsu');
    assert.equal(Ins.insTermsFor(p, p.equip.primary).chance, 0.65);
    assert.equal(Ins.buyPolicy(p, ['primary']), 150000); p.equip.primary = null;
    assert.equal(withRandom(r, () => die(p)).queued.length, n);
  }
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
  assert.equal(MASTER_FORGE.length, 19);
  const rows = MASTER_FORGE.filter((r) => !ITEMS[r.part].added);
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

await test('シーズンのワイプ後も、完成履歴と報酬（称号・塗装）は残る', async () => {
  const S = await load('seasons.js'), p = mk();
  p.stash.autoAdd(build('w_m7')); R.checkMaster(p, 1000);
  const q = S.wipeProfile(p);
  assert.deepEqual(q.master, p.master); assert.ok(q.skins.includes('mc_m7'));
  assert.ok(A.ownedTitles(q).some((t) => t.id === 'mc_w_m7'));
});

done('t-e20-master');
