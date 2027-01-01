import { test, done, assert, ITEMS, Inv, load, yen } from './h.mjs';
const M = await load('econ-migrate.js'), S = await load('econ-save.js');
const { Profile, newItem } = Inv;
const strip = (p) => { const o = p.toJSON(); delete o.econ; delete o.traders; delete o.progress; return JSON.stringify(o); };
const round = (p) => Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));

function oldProfile() {
  const p = Profile.starter(); p.econ = null;
  p.money = 12345678;
  p.stash.autoAdd(newItem('key_arm', { uses: 120 }));
  p.stash.autoAdd(newItem('l_diamond'));
  p.stash.autoAdd(newItem('m_kit', { uses: 400 }));
  return p;
}

await test('二度移行しても同じ。品の数・残り回数・現金は不変', () => {
  const p = oldProfile(), before = strip(p);
  const move = M.migrateEcon(p, 1000);
  assert.ok(move.oldValue > 0 && move.newValue > 0);
  assert.equal(move.money, 12345678);
  assert.equal(strip(p), before);
  const once = JSON.stringify(p.toJSON());
  assert.equal(M.migrateEcon(p, 2000), null);
  assert.equal(JSON.stringify(p.toJSON()), once);
  const q = round(p);
  assert.equal(M.migrateEcon(q, 3000), null);
  assert.equal(q.econ.startAt, 1000);
});
await test('信頼度は今の段階が下限として残る', () => {
  const p = oldProfile();
  p.traders = { buy: { haisagi: 900000 }, sell: {}, floor: {} };
  p.progress = { xp: 1e9 };
  M.migrateEcon(p);
  assert.ok(p.traders.floor.haisagi >= 2);
});
await test('200億₵の往復', () => {
  const p = Profile.starter(); p.money = 20000000001;
  assert.equal(round(p).money, 20000000001);
});
await test('key10 より前のセーブの鍵は、回数を短くしても減らない', () => {
  const was = ITEMS.key_arm.uses;
  ITEMS.key_arm.uses = 16;
  try {
    const o = oldProfile().toJSON(); delete o.key10;
    o.stash.items = [{ id: 'key_arm', count: 1, uses: 9, x: 0, y: 0 }, { id: 'key_arm', count: 1, uses: 12, x: 1, y: 0 }];
    const p = Profile.fromJSON(JSON.parse(JSON.stringify(o)));
    assert.deepEqual(p.stash.items.map((i) => i.uses), [90, 120]);
    assert.deepEqual(round(p).stash.items.map((i) => i.uses), [90, 120]);
  } finally { ITEMS.key_arm.uses = was; }
});
await test('読み込みで控えを一度だけ作る。書けない時は移行しない', () => {
  const ls = globalThis.localStorage; ls._ = {};
  const o = oldProfile().toJSON(); delete o.econ;
  ls.setItem('greyzone_profile_v1', JSON.stringify(o));
  let p = Profile.load();
  assert.equal(ls.getItem('greyzone_backup_econ1'), JSON.stringify(o));
  M.migrateEcon(p); p.save();
  Profile.load();
  assert.equal(ls.getItem('greyzone_backup_econ1'), JSON.stringify(o));
  ls._ = { greyzone_profile_v1: JSON.stringify(o) };
  const set = ls.setItem;
  ls.setItem = function (k, v) { if (k === 'greyzone_backup_econ1') throw new Error('quota'); set.call(this, k, v); };
  p = Profile.load();
  assert.equal(M.migrateEcon(p), 'blocked');
  assert.equal(p.econ, null);
  ls.setItem = set;
});
await test('テスト用セーブは別の名前', () => {
  assert.equal(S.saveKey('greyzone_profile_v1', true), 'greyzone_test_profile_v1');
  assert.equal(S.saveKey('greyzone_profile_v1', false), 'greyzone_profile_v1');
  assert.equal(S.TEST_SAVE, false);
});
await test('別のタブが先に保存したら、このタブは上書きしない', () => {
  const ls = globalThis.localStorage; ls._ = {};
  Profile.starter().save();
  const a = Profile.load();
  ls.setItem('greyzone_econ_rev', String(+ls.getItem('greyzone_econ_rev') + 1));   // もう一方のタブの保存
  ls.setItem('greyzone_profile_v1', '{"other":1}');
  let told = 0; Profile.onStale = () => told++;
  a.money += 5;
  assert.equal(a.save(), false);
  assert.equal(told, 1);
  assert.equal(ls.getItem('greyzone_profile_v1'), '{"other":1}');
});
await test('途中で閉じた出撃は1回だけ数え、装備は残る', () => {
  const p = Profile.starter(), gun = p.equip.primary.id;
  S.openRaid(p, { map: 'outskirts', tier: 'normal', mode: 'normal' });
  const q = round(p);
  assert.ok(S.recoverOpen(q));
  assert.equal(S.recoverOpen(q), null);
  assert.equal(q.stats.raids, 1);
  assert.equal(q.equip.primary.id, gun);
  const r = round(p); S.closeRaid(r);
  assert.equal(S.recoverOpen(r), null);
});
done('E3 セーブ・移行・出撃の印');
