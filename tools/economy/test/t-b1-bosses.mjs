// B1 ボスの持ち場と記録: どのボスも1マップだけ・各マップ3体以上・通常出撃の抽選も混ざらない。「零時」「木霊」「幻灯」「大錨」「雪崩」の報酬・図鑑・実績・遺品、射場・ダム・旧市街・港・研究施設の討伐タイムの分け方。「木霊」の聞き分け、「幻灯」の光の枠、「大錨」の吊り荷の帯、「雪崩」の扇と雪の壁。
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

await test('「木霊」はダムだけに出る（通常出撃でも実際に選ばれる）', () => { assert.deepEqual(at.kdm, [['dam', 'EXTRA']]); let n = 0; for (let i = 0; i < 2000; i++) n += rollBossIds('dam').includes('kdm'); assert.ok(n > 200, String(n)); });
await test('「木霊」: 戦い方・服・名前・護衛がそろい、遺品は必ず1つ落ち、ほかの品と同じ枠', () => {
  const d = BOSSES.kdm; assert.ok(AI[d.ai] && LOOK[d.look] && BOSS_KINDS[d.kind] === '木霊' && KINDS[d.escortKind]); for (const k of ['engage', 'cast', 'thing', 'hit', 'horn', 'deaf', 'mend', 'angry', 'hurt', 'loss']) assert.ok(d.lines[k]?.length, k);
  for (let i = 0; i < 200; i++) { const L = []; LOOT.kdm({ put: (id) => { assert.ok(ITEMS[id], id); L.push(id); } }); assert.equal(L.filter((x) => x === 'l_kodama').length, 1); }
  assert.equal(BOSS_BAG.kdm, 'bp_kodama'); assert.equal(ITEMS.bp_kodama.type, 'backpack'); for (const k of ['l_kodama', 'bp_kodama']) assert.ok(ITEMS[k].bossOnly); const v = (id) => Inv.itemValue(newItem(id)); assert.equal(v('l_kodama'), v('l_reiji')); assert.equal(v('bp_kodama'), v('bp_reiji')); assert.ok(F.RELICS.includes('l_kodama'));
});
await test('「木霊」: 図鑑・記録・実績に入り、品はセーブを往復しても残る', () => {
  const p = Profile.starter(); C.collectBossKill(p, 'kdm', 'normal', 88); const e = C.bossCollection(p).find((x) => x.id === 'kdm'); assert.equal(e.name, '木霊'); assert.equal(e.map, 'dam'); assert.ok((A.ACHIEVEMENTS || A.ACHS || []).some((x) => x.id === 'bossKdm'));
  const n = F.have(p, 'relic'); p.stash.autoAdd(newItem('l_kodama')); p.stash.autoAdd(newItem('bp_kodama')); assert.equal(F.have(p, 'relic'), n + 1); const q = Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON()))); for (const id of ['l_kodama', 'bp_kodama']) assert.ok(q.stash.items.some((i) => i.id === id), id);
});
await test('「木霊」の耳: しゃがみ歩きは聞こえず、歩き・走り・銃声・投げた物は聞こえる。両方のラッパを失うと何も聞こえない', () => {
  const P = { pos: { x: 14, y: 0, z: 0 }, alive: true }, heard = []; const b = { alive: true, pos: { x: 0, y: 0, z: 0 }, health: { total: 100, max: 100 }, state: 'patrol', hostileTo: () => true, hear: (p) => heard.push(p), game: { time: 10, player: P, phys: { groundAt: () => 0 }, throwables: { live: [] } } }, c = { squad: { bark() {} } };
  const last = () => c.ears[0] && [c.ears[0].k, Math.round(c.ears[0].x)], step = (r) => { c.ears.length = 0; b.hear(P.pos, r, P); return last(); }; AI.listen(c, b, 0.016); assert.equal(c.hark, true);
  assert.equal(step(3), undefined); assert.deepEqual(step(8), ['step', 14]); assert.deepEqual(step(18), ['step', 14]); assert.deepEqual(step(90), ['shot', 14]); P.pos.x = 30; assert.equal(step(8), undefined); assert.deepEqual(step(18), ['step', 30]);
  c.ears.length = 0; b.game.throwables.live.push({ alive: true, bounces: 1, pos: { x: -20, y: 0, z: 5 }, thrower: P }); AI.listen(c, b, 0.016); assert.deepEqual(last(), ['thing', -20]); c.horns[0].down = 5; assert.equal(step(18), undefined); c.horns[1].down = 5; const n = heard.length; assert.equal(step(90), undefined); assert.equal(heard.length, n);
  c.horns[0].down = c.horns[1].down = 0; c.ears.length = 0; b.hear({ x: 0, y: 0, z: 9 }, 60, null); assert.equal(c.ears.length, 0); assert.equal(heard.length, n + 1);
});

await test('「幻灯」は旧市街だけに出る（通常出撃でも実際に選ばれる）', () => { assert.deepEqual(at.gnt, [['metro', 'EXTRA']]); let n = 0; for (let i = 0; i < 2000; i++) n += rollBossIds('metro').includes('gnt'); assert.ok(n > 200, String(n)); });
await test('「幻灯」: 戦い方・服・名前・護衛がそろい、遺品は必ず1つ落ち、ほかの品と同じ枠', () => {
  const d = BOSSES.gnt; assert.ok(AI[d.ai] && LOOK[d.look] && BOSS_KINDS[d.kind] === '幻灯' && KINDS[d.escortKind]); for (const k of ['engage', 'show', 'pierce', 'burn', 'hit', 'swap', 'dark', 'mend', 'angry', 'hurt', 'loss']) assert.ok(d.lines[k]?.length, k);
  for (let i = 0; i < 200; i++) { const L = []; LOOT.gnt({ put: (id) => { assert.ok(ITEMS[id], id); L.push(id); } }); assert.equal(L.filter((x) => x === 'l_gento').length, 1); }
  assert.equal(BOSS_BAG.gnt, 'bp_gento'); assert.equal(ITEMS.bp_gento.type, 'backpack'); for (const k of ['l_gento', 'bp_gento']) assert.ok(ITEMS[k].bossOnly); const v = (id) => Inv.itemValue(newItem(id)); assert.equal(v('l_gento'), v('l_reiji')); assert.equal(v('bp_gento'), v('bp_reiji')); assert.ok(F.RELICS.includes('l_gento'));
});
await test('「幻灯」: 図鑑・記録・実績に入り、品はセーブを往復しても残る', () => {
  const p = Profile.starter(); C.collectBossKill(p, 'gnt', 'normal', 88); const e = C.bossCollection(p).find((x) => x.id === 'gnt'); assert.equal(e.name, '幻灯'); assert.equal(e.map, 'metro'); assert.ok((A.ACHIEVEMENTS || A.ACHS || []).some((x) => x.id === 'bossGnt'));
  const n = F.have(p, 'relic'); p.stash.autoAdd(newItem('l_gento')); p.stash.autoAdd(newItem('bp_gento')); assert.equal(F.have(p, 'relic'), n + 1); const q = Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON()))); for (const id of ['l_gento', 'bp_gento']) assert.ok(q.stash.items.some((i) => i.id === id), id);
});
await test('「幻灯」の光の枠: 中だけが当たり、横へ2.4m・奥へ1.9m出れば外れる。向きが変わっても同じ', async () => {
  const { inFrame } = await load('boss-gento.js'); for (const dir of [0, 0.7, 2.1, -1.3]) { const F = { x: 5, y: 0, z: -3, dir }, s = Math.sin(dir), c = Math.cos(dir), P = (u, v, y = 0) => ({ x: 5 + c * u + s * v, y, z: -3 - s * u + c * v }); assert.ok(inFrame(F, P(0, 0))); assert.ok(inFrame(F, P(2.2, 1.7))); assert.ok(!inFrame(F, P(2.4, 0))); assert.ok(!inFrame(F, P(-2.4, 0))); assert.ok(!inFrame(F, P(0, 1.9))); assert.ok(!inFrame(F, P(0, 0, 3.2))); }
});

await test('「大錨」は灰浦港だけに出る（通常出撃でも実際に選ばれる）', () => { assert.deepEqual(at.ikr, [['harbor', 'EXTRA']]); let n = 0; for (let i = 0; i < 2000; i++) n += rollBossIds('harbor').includes('ikr'); assert.ok(n > 200, String(n)); });
await test('「大錨」: 戦い方・服・名前・護衛がそろい、遺品は必ず1つ落ち、ほかの品と同じ枠', () => {
  const d = BOSSES.ikr; assert.ok(AI[d.ai] && LOOK[d.look] && BOSS_KINDS[d.kind] === '大錨' && KINDS[d.escortKind]); for (const k of ['engage', 'swing', 'back', 'hit', 'drop', 'mend', 'chase', 'angry', 'hurt', 'loss']) assert.ok(d.lines[k]?.length, k);
  for (let i = 0; i < 200; i++) { const L = []; LOOT.ikr({ put: (id) => { assert.ok(ITEMS[id], id); L.push(id); } }); assert.equal(L.filter((x) => x === 'l_ikari').length, 1); }
  assert.equal(BOSS_BAG.ikr, 'bp_ikari'); assert.equal(ITEMS.bp_ikari.type, 'backpack'); for (const k of ['l_ikari', 'bp_ikari']) assert.ok(ITEMS[k].bossOnly); const v = (id) => Inv.itemValue(newItem(id)); assert.equal(v('l_ikari'), v('l_reiji')); assert.equal(v('bp_ikari'), v('bp_reiji')); assert.ok(F.RELICS.includes('l_ikari'));
});
await test('「大錨」: 図鑑・記録・実績に入り、品はセーブを往復しても残る', () => {
  const p = Profile.starter(); C.collectBossKill(p, 'ikr', 'normal', 88); const e = C.bossCollection(p).find((x) => x.id === 'ikr'); assert.equal(e.name, '大錨'); assert.equal(e.map, 'harbor'); assert.ok((A.ACHIEVEMENTS || A.ACHS || []).some((x) => x.id === 'bossIkr'));
  const n = F.have(p, 'relic'); p.stash.autoAdd(newItem('l_ikari')); p.stash.autoAdd(newItem('bp_ikari')); assert.equal(F.have(p, 'relic'), n + 1); const q = Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON()))); for (const id of ['l_ikari', 'bp_ikari']) assert.ok(q.stash.items.some((i) => i.id === id), id);
});
await test('「大錨」の吊り荷の帯: 帯の上だけが当たり、クレーン側・外側・両端の先・高い所は外れる', async () => {
  const { inBand } = await load('boss-ikari.js'); for (const c of [0, 1.9, 3.1, -2.4]) { const A = { x: 4, y: 0, z: -7, R: 6, c, h: 0.9 }, P = (a, r, y = 0) => ({ x: 4 + Math.sin(c + a) * r, y, z: -7 + Math.cos(c + a) * r }); for (const a of [-0.9, 0, 0.9]) { assert.ok(inBand(A, P(a, 6))); assert.ok(inBand(A, P(a, 7.1))); assert.ok(!inBand(A, P(a, 7.3))); assert.ok(!inBand(A, P(a, 4.7))); } assert.ok(!inBand(A, P(1.15, 6))); assert.ok(!inBand(A, P(-1.15, 6))); assert.ok(!inBand(A, P(0, 6, 3))); }
});

await test('「雪崩」は研究施設だけに出る（通常出撃でも実際に選ばれる）', () => { assert.deepEqual(at.ndr, [['facility', 'EXTRA']]); let n = 0; for (let i = 0; i < 2000; i++) n += rollBossIds('facility').includes('ndr'); assert.ok(n > 200, String(n)); });
await test('「雪崩」: 戦い方・服・名前・護衛がそろい、遺品は必ず1つ落ち、ほかの品と同じ枠', () => {
  const d = BOSSES.ndr; assert.ok(AI[d.ai] && LOOK[d.look] && BOSS_KINDS[d.kind] === '雪崩' && KINDS[d.escortKind]); for (const k of ['engage', 'heap', 'blow', 'hit', 'stall', 'mend', 'angry', 'hurt', 'loss']) assert.ok(d.lines[k]?.length, k);
  for (let i = 0; i < 200; i++) { const L = []; LOOT.ndr({ put: (id) => { assert.ok(ITEMS[id], id); L.push(id); } }); assert.equal(L.filter((x) => x === 'l_nadare').length, 1); }
  assert.equal(BOSS_BAG.ndr, 'bp_nadare'); assert.equal(ITEMS.bp_nadare.type, 'backpack'); for (const k of ['l_nadare', 'bp_nadare']) assert.ok(ITEMS[k].bossOnly); const v = (id) => Inv.itemValue(newItem(id)); assert.equal(v('l_nadare'), v('l_reiji')); assert.equal(v('bp_nadare'), v('bp_reiji')); assert.ok(F.RELICS.includes('l_nadare'));
});
await test('「雪崩」: 図鑑・記録・実績に入り、品はセーブを往復しても残る', () => {
  const p = Profile.starter(); C.collectBossKill(p, 'ndr', 'normal', 88); const e = C.bossCollection(p).find((x) => x.id === 'ndr'); assert.equal(e.name, '雪崩'); assert.equal(e.map, 'facility'); assert.ok((A.ACHIEVEMENTS || A.ACHS || []).some((x) => x.id === 'bossNdr'));
  const n = F.have(p, 'relic'); p.stash.autoAdd(newItem('l_nadare')); p.stash.autoAdd(newItem('bp_nadare')); assert.equal(F.have(p, 'relic'), n + 1); const q = Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON()))); for (const id of ['l_nadare', 'bp_nadare']) assert.ok(q.stash.items.some((i) => i.id === id), id);
});
await test('「雪崩」の扇: 中だけが当たり、横・奥・背後・高い所は外れる。向きが変わっても同じ', async () => {
  const { inFan } = await load('boss-nadare.js'); for (const dir of [0, 0.8, 2.6, -1.9]) { const F = { x: 3, y: 0, z: -5, dir }, P = (a, r, y = 0) => ({ x: 3 + Math.sin(dir + a) * r, y, z: -5 + Math.cos(dir + a) * r }); for (const a of [-0.40, 0, 0.40]) { assert.ok(inFan(F, P(a, 3))); assert.ok(inFan(F, P(a, 10.8))); assert.ok(!inFan(F, P(a, 11.2))); } for (const a of [0.45, -0.45, 1.5, 3.1]) assert.ok(!inFan(F, P(a, 6))); assert.ok(!inFan(F, P(0, 6, 3))); }
});
await test('「雪崩」の雪の壁: 道を切るなら立てない。回り道があれば立てる', async () => {
  const { cuts } = await load('boss-nadare.js'), n = 15, X = (k) => k % n, Y = (k) => Math.floor(k / n); const bar = (k) => Y(k) === 7 && X(k) >= 4 && X(k) <= 10;
  assert.equal(cuts(n, () => true, bar), false); assert.equal(cuts(n, (k) => X(k) >= 4 && X(k) <= 10, bar), true); assert.equal(cuts(n, (k) => X(k) >= 4 && X(k) <= 11, bar), false);      // 広場 · 幅いっぱいの通路 · 脇が1マス空く通路
  assert.equal(cuts(n, (k) => X(k) >= 4 && X(k) <= 11, bar, (a, b) => !(X(a) === 11 && X(b) === 11 && Math.min(Y(a), Y(b)) === 7)), true);      // 脇は段差で通れない
  assert.equal(cuts(n, (k) => Y(k) <= 6 || (Y(k) === 7 && X(k) === 7) || Y(k) >= 8, (k) => Y(k) === 7), true);      // 扉のすぐ前
});

await test('討伐タイムの鍵: 射場・ダム・旧市街・港・研究施設だけ新しい条件、ほかは今までどおり', () => { for (const m of MAP_ORDER) assert.equal(RU.brKey(m), ['launch', 'dam', 'metro', 'harbor', 'facility'].includes(m) ? `${m}@2` : m); assert.equal(RU.brMapOf('launch'), null); assert.equal(RU.brMapOf('launch@2'), 'launch'); assert.equal(RU.brMapOf('dam'), null); assert.equal(RU.brMapOf('dam@2'), 'dam'); assert.equal(RU.brMapOf('metro'), null); assert.equal(RU.brMapOf('metro@2'), 'metro'); assert.equal(RU.brMapOf('harbor'), null); assert.equal(RU.brMapOf('harbor@2'), 'harbor'); assert.equal(RU.brMapOf('facility'), null); assert.equal(RU.brMapOf('facility@2'), 'facility'); assert.equal(RU.brMapOf('outskirts'), 'outskirts'); });
await test('前の記録は消えず、画面に「旧編成」として出る', () => {
  const p = Profile.starter(); p.progress = { xp: 1e7 }; p.money = 1e8; p.bossRaid = { best: { launch: 700, dam: 500 }, best3: { normal: { launch: 700, dam: 500, metro: 540, harbor: 500, facility: 480, outskirts: 470 } }, clears: 3, runs: 4, cleared: { launch: 2 } }; const r = BR.ensureBossRaid(p); assert.equal(r.best3.normal.launch, 700); assert.equal(r.best.launch, 700); assert.equal(r.cleared.launch, 2);
  let h = BR.bossRaidDeployHTML({ profile: p }, 'launch'); assert.match(h, /ベスト <i>--:--<\/i>（旧編成 11:40）/); assert.match(h, /零時/); r.best3.normal['launch@2'] = 650; h = BR.bossRaidDeployHTML({ profile: p }, 'launch'); assert.match(h, /ベスト <i>10:50<\/i>（旧編成 11:40）/); h = BR.bossRaidDeployHTML({ profile: p }, 'dam'); assert.match(h, /ベスト <i>--:--<\/i>（旧編成 08:20）/); assert.match(h, /木霊/); h = BR.bossRaidDeployHTML({ profile: p }, 'metro'); assert.match(h, /ベスト <i>--:--<\/i>（旧編成 09:00）/); assert.match(h, /幻灯/); h = BR.bossRaidDeployHTML({ profile: p }, 'harbor'); assert.match(h, /ベスト <i>--:--<\/i>（旧編成 08:20）/); assert.match(h, /大錨/); h = BR.bossRaidDeployHTML({ profile: p }, 'facility'); assert.match(h, /ベスト <i>--:--<\/i>（旧編成 08:00）/); assert.match(h, /雪崩/); h = BR.bossRaidDeployHTML({ profile: p }, 'outskirts'); assert.match(h, /ベスト <i>07:50<\/i> ·/);
});
await test('オンライン: 新しい条件の記録だけを「launch」として送り、古い記録は手元に残す', async () => {
  const K = await load('online/rank.js'), S = await load('seasons.js'), p = Profile.starter(), sent = [], f0 = globalThis.fetch, w0 = globalThis.window; const n = S.ensureSeason(p).n; p.bossRaid = { sea: { n, t: { 'launch/normal': [6000, 0], 'launch@2/normal': [6500, 20], 'dam/normal': [5000, 0], 'dam@2/gokuhi': [7000, 0], 'metro/normal': [7100, 0], 'metro@2/normal': [7200, 0], 'harbor/normal': [7300, 0], 'harbor@2/normal': [7400, 0], 'facility/normal': [7500, 0], 'facility@2/normal': [7600, 0], 'outskirts/normal': [7700, 0] } } };
  globalThis.window = Object.assign(w0 || {}, { gzOnlineTest: { url: 'http://test.invalid', key: 'k' } }); globalThis.fetch = async (u, o) => { sent.push([u.split('/').pop(), JSON.parse(o.body)]); return { ok: true, status: 200, json: async () => null }; };
  try { await K.submit(p, { id: 'me', secret: 's', name: 'テスト' }); } finally { globalThis.fetch = f0; if (w0) delete w0.gzOnlineTest; else delete globalThis.window; }
  const h = sent.filter((x) => x[0] === 'gz_hunt_put').map((x) => [x[1].p_map, x[1].p_tier, x[1].p_t]); assert.deepEqual(h, [['launch', 'normal', 6500], ['dam', 'gokuhi', 7000], ['metro', 'normal', 7200], ['harbor', 'normal', 7400], ['facility', 'normal', 7600], ['outskirts', 'normal', 7700]]); assert.deepEqual(p.bossRaid.sea.t['dam/normal'], [5000, 0]); assert.deepEqual(p.bossRaid.sea.t['launch/normal'], [6000, 0]); assert.deepEqual(p.bossRaid.sea.t['metro/normal'], [7100, 0]);
});
done('B1 ボスの持ち場と記録');
