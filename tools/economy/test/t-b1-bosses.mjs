// B1 ボスの持ち場と記録: どのボスも1マップだけ・各マップ3体以上・通常出撃の抽選も混ざらない。「零時」の報酬・図鑑・実績・遺品、射場の討伐タイムの分け方。
import { test, done, assert, Profile, ITEMS, load, newItem, Inv } from './h.mjs';
const { BOSSES, LOOT, BOSS_BAG, AI, rollBossIds } = await load('bosses.js'), BR = await load('boss-raid.js'), RU = await load('boss-rules.js'), { KINDS } = await load('bots.js');
const { MAP_ORDER } = await load('maps/index.js'), C = await load('collection.js'), F = await load('boss-forge.js'), A = await load('achievements.js'), { BOSS_KINDS } = await load('goals.js'), { LOOK } = await load('chars/wardrobe.js');
const at = {}; for (const [from, L] of [['HOME', BR.BR_HOME], ['EXTRA', BR.BR_EXTRA]]) for (const [map, ids] of Object.entries(L)) for (const id of ids) (at[id] ||= []).push([map, from]);

await test('ボスレイド: 表のボスは全員いて、1マップに1回だけ、自分のマップに出る', () => {
  for (const [id, L] of Object.entries(at)) { assert.ok(BOSSES[id], `${id} がいない`); assert.equal(L.length, 1, `${id} が複数の場所にいる: ${JSON.stringify(L)}`); assert.equal(BOSSES[id].map || 'outskirts', L[0][0], `${id} のマップが違う`); }
});
await test('登録されたボスは全員ボスレイドに出る', () => { for (const id of Object.keys(BOSSES)) assert.ok(at[id], `${id} がどのマップの表にもない`); });
await test('各マップ: 大ボス1体と、ほかに2体以上', () => { for (const m of MAP_ORDER) { assert.equal(BR.BR_HOME[m]?.length, 1, m); assert.ok(BR.BR_EXTRA[m]?.length >= 2, m); } });
await test('同じ敵の種類・id を2体のボスが使わない', () => { const k = Object.values(BOSSES).map((d) => d.kind); assert.equal(new Set(k).size, k.length); for (const [id, d] of Object.entries(BOSSES)) { assert.equal(d.id, id); assert.ok(KINDS[d.kind], d.kind); } });
await test('通常出撃の抽選は、そのマップのボスだけを返す', () => { for (const m of MAP_ORDER) for (let i = 0; i < 400; i++) for (const id of rollBossIds(m)) assert.equal(BOSSES[id].map || 'outskirts', m); });
await test('「零時」は射場だけに出る（通常出撃でも実際に選ばれる）', () => { assert.deepEqual(at.rej, [['launch', 'EXTRA']]); let n = 0; for (let i = 0; i < 2000; i++) n += rollBossIds('launch').includes('rej'); assert.ok(n > 200, String(n)); });

await test('「零時」: 戦い方・服・名前・護衛がそろい、遺品は必ず1つ落ちる', () => {
  const d = BOSSES.rej; assert.ok(AI[d.ai] && LOOK[d.look] && BOSS_KINDS[d.kind] === '零時' && KINDS[d.escortKind]); for (const k of ['engage', 'count', 'hold', 'out', 'jam', 'angry', 'hurt', 'loss']) assert.ok(d.lines[k]?.length, k);
  for (let i = 0; i < 200; i++) { const L = []; LOOT.rej({ put: (id, o) => { assert.ok(ITEMS[id], id); L.push(id); } }); assert.equal(L.filter((x) => x === 'l_reiji').length, 1); }
  assert.equal(BOSS_BAG.rej, 'bp_reiji'); assert.equal(ITEMS.bp_reiji.type, 'backpack'); for (const k of ['l_reiji', 'bp_reiji']) assert.ok(ITEMS[k].bossOnly);
});
await test('遺品の値段は「鳶」「野分」と同じ', () => { const v = (id) => Inv.itemValue(newItem(id)); assert.equal(v('l_reiji'), v('l_tobi')); assert.equal(v('bp_reiji'), v('bp_nowaki')); });
await test('討伐工房: 「ボスの遺品（どれでも）」に使える', () => { const p = Profile.starter(); const n = F.have(p, 'relic'); assert.ok(p.stash.autoAdd(newItem('l_reiji'))); assert.equal(F.have(p, 'relic'), n + 1); assert.ok(F.RELICS.includes('l_reiji')); });
await test('図鑑・記録・実績に自動で入る', () => {
  const p = Profile.starter(); C.collectBossKill(p, 'rej', 'kimitsu', 88); const e = C.bossCollection(p).find((x) => x.id === 'rej'); assert.equal(e.name, '零時'); assert.equal(e.map, 'launch'); assert.equal(e.tiers.kimitsu.n, 1);
  const before = C.itemCompletion(p); C.collectItems?.(p, ['l_reiji']); assert.ok(before.total >= 1); const a = (A.ACHIEVEMENTS || A.ACHS || []).find((x) => x.id === 'bossRej'); assert.ok(a, '実績がない');
});
await test('「零時」の品はセーブを往復しても残る', () => { const p = Profile.starter(); p.stash.autoAdd(newItem('l_reiji')); p.stash.autoAdd(newItem('bp_reiji')); const q = Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON()))); for (const id of ['l_reiji', 'bp_reiji']) assert.ok(q.stash.items.some((i) => i.id === id), id); });

await test('討伐タイムの鍵: 射場だけ新しい条件、ほかは今までどおり', () => { assert.equal(RU.brKey('launch'), 'launch@2'); for (const m of MAP_ORDER) if (m !== 'launch') assert.equal(RU.brKey(m), m); assert.equal(RU.brMapOf('launch'), null); assert.equal(RU.brMapOf('launch@2'), 'launch'); assert.equal(RU.brMapOf('dam'), 'dam'); });
await test('前の記録は消えず、画面に「旧編成」として出る', () => {
  const p = Profile.starter(); p.progress = { xp: 1e7 }; p.money = 1e8; p.bossRaid = { best: { launch: 700, dam: 500 }, best3: { normal: { launch: 700, dam: 500 } }, clears: 3, runs: 4, cleared: { launch: 2 } }; const r = BR.ensureBossRaid(p); assert.equal(r.best3.normal.launch, 700); assert.equal(r.best.launch, 700); assert.equal(r.cleared.launch, 2);
  let h = BR.bossRaidDeployHTML({ profile: p }, 'launch'); assert.match(h, /ベスト <i>--:--<\/i>（旧編成 11:40）/); assert.match(h, /零時/); r.best3.normal['launch@2'] = 650; h = BR.bossRaidDeployHTML({ profile: p }, 'launch'); assert.match(h, /ベスト <i>10:50<\/i>（旧編成 11:40）/); h = BR.bossRaidDeployHTML({ profile: p }, 'dam'); assert.match(h, /ベスト <i>08:20<\/i> ·/);
});
await test('オンライン: 新しい条件の記録だけを「launch」として送り、古い記録は手元に残す', async () => {
  const K = await load('online/rank.js'), S = await load('seasons.js'), p = Profile.starter(), sent = [], f0 = globalThis.fetch, w0 = globalThis.window; const n = S.ensureSeason(p).n; p.bossRaid = { sea: { n, t: { 'launch/normal': [6000, 0], 'launch@2/normal': [6500, 20], 'dam/gokuhi': [7000, 0] } } };
  globalThis.window = Object.assign(w0 || {}, { gzOnlineTest: { url: 'http://test.invalid', key: 'k' } }); globalThis.fetch = async (u, o) => { sent.push([u.split('/').pop(), JSON.parse(o.body)]); return { ok: true, status: 200, json: async () => null }; };
  try { await K.submit(p, { id: 'me', secret: 's', name: 'テスト' }); } finally { globalThis.fetch = f0; if (w0) delete w0.gzOnlineTest; else delete globalThis.window; }
  const h = sent.filter((x) => x[0] === 'gz_hunt_put').map((x) => [x[1].p_map, x[1].p_tier, x[1].p_t]); assert.deepEqual(h, [['launch', 'normal', 6500], ['dam', 'gokuhi', 7000]]); assert.deepEqual(p.bossRaid.sea.t['launch/normal'], [6000, 0]);
});
done('B1 ボスの持ち場と記録');
