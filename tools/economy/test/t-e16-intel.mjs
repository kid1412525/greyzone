// E16 偵察情報: 上位10箱から重複なしで3箱。全マップ×全難度の実際の箱の配置で、除外・料金・乱数の独立・開けた印を確かめる。
// INTEL_WORLDS=<フォルダ> を指定すると、書き出し済みのマップ（intel-world.mjs）を使う。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { test, done, assert, Profile, ITEMS, ROOT, reseed, load, log, HR, Inv, newItem } from './h.mjs';
const S = await load('sinks.js'), Q = await load('deploy-quote.js'), R = await load('raid-ledger.js'), ES = await load('econ-save.js'), D = await load('diamond.js'), SP = await load('supply.js');
const { LootContainers } = await load('loot.js');

const MAPS = ['outskirts', 'facility', 'metro', 'harbor', 'dam', 'space', 'launch'];
const dir = process.env.INTEL_WORLDS || fs.mkdtempSync(path.join(os.tmpdir(), 'intel-'));
const W = {};
for (const m of MAPS) { const f = path.join(dir, `${m}.json`); if (!fs.existsSync(f)) execFileSync(process.execPath, [ROOT + '/tools/economy/intel-world.mjs', m, f]); W[m] = JSON.parse(fs.readFileSync(f)); }
if (!process.env.INTEL_WORLDS) fs.rmSync(dir, { recursive: true });

const seeded = (n) => { let s = n >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const rich = (money = 50000000) => { const p = Profile.starter(); p.econ = ES.newEcon(Date.now()); p.money = money; return p; };
const box = (d) => ({ kind: 'container', type: d.type, table: d.table, extra: d.extra, pos: { x: d.x, y: d.y, z: d.z }, grid: null, revealed: null });
const containers = (map, list) => Object.assign(Object.create(LootContainers.prototype), { list, world: { lockedRooms: W[map].rooms, mapId: map } });
const value = (c) => c.grid.items.reduce((a, it) => a + (ITEMS[it.id].type === 'cash' ? it.count : Inv.sellValue(it)), 0);
const inRoom = (map, p) => W[map].rooms.some((r) => p.x > r.rect.x0 - 0.1 && p.x < r.rect.x1 + 0.1 && p.z > r.rect.z0 - 0.1 && p.z < r.rect.z1 + 0.1 && p.y > r.y0 - 0.5 && p.y < r.y0 + 2.6);
const roomKey = (map, d) => SP.roomKeyOf(W[map].rooms, d);
/** 大物だけが入った箱（選ばれてはいけない箱に使う） */
const jackpotBox = (extra) => { const grid = new Inv.Grid(6, 6); grid.forceAdd(newItem('l_diamond')); return { kind: 'container', type: 'safe', table: 'safe', pos: { x: 9999, y: 0, z: 9999 }, grid, revealed: new Set(), ...extra }; };
const raid = (map, tier) => { HR.setRaidTier(tier); HR.setRaidMap(map); HR.setHighRate(false); HR.setMeleeSeen([]); };
const setup = (map, tier, money) => {
  raid(map, tier);
  const list = W[map].tiers[tier].map(box), bad = [jackpotBox({ type: 'bosscache' }), jackpotBox({ opened: true }), jackpotBox({ pockets: true })];
  const room = W[map].rooms[0];
  if (room) bad.push(jackpotBox({ pos: { x: (room.rect.x0 + room.rect.x1) / 2, y: room.y0 + 0.5, z: (room.rect.z0 + room.rect.z1) / 2 } }));
  const p = rich(money);
  return { p, bad, game: { profile: p, sinkChoice: { intel: true, show: '' }, containers: containers(map, [...bad, ...list]), world: { lockedRooms: W[map].rooms, mapId: map } } };
};

const rows = [];
for (const map of MAPS) for (const tier of HR.RAID_TIER_ORDER) await test(`${map}/${tier}`, () => {
  reseed(`e16:${map}:${tier}`);
  const { p, bad, game } = setup(map, tier), q = Q.deployQuote(p, { map, tier, intel: true, squad: [] }), m0 = p.money;
  const marks = S.sinkStart(game, tier, seeded(1));
  // 料金: 見積もり = 実際の支払い = 結果と Tab の内訳に載る額
  assert.equal(q.rows.intel, S.INTEL_FEE[tier]); assert.equal(m0 - p.money, q.rows.intel);
  assert.equal(R.settle({ start: new Map(), end: new Map(), startUids: new Set(), endItems: [], costs: R.takeCosts(p) }).intel, S.INTEL_FEE[tier]);
  // 除外
  const eligible = S.intelBoxes(game);
  for (const c of eligible) { assert.ok(!bad.includes(c)); assert.ok(!inRoom(map, c.pos), '鍵の部屋'); }
  const inside = W[map].tiers[tier].filter((d) => inRoom(map, d)).length;
  assert.equal(eligible.length, W[map].tiers[tier].length - inside);
  for (const r of W[map].rooms) assert.ok(W[map].tiers[tier].some((d) => roomKey(map, d) === r.key), '部屋の中の箱を数えられていない ' + r.id);
  // 3か所、重複なし、上位10の中
  const top = [...eligible].sort((a, b) => value(b) - value(a)), tenth = value(top[9]);
  assert.equal(marks.length, 3); assert.equal(new Set(marks).size, 3);
  for (const c of marks) { assert.ok(eligible.includes(c)); assert.ok(value(c) >= tenth); }
  // ランダム性: 上位10箱がそれぞれ約3割で選ばれ、11位より下は出ない
  const rnd = seeded(7), hit = new Map(), sets = new Set(), T = 4000;
  for (let i = 0; i < T; i++) { const m = S.intelPick(eligible, rnd); assert.equal(new Set(m).size, 3); for (const c of m) hit.set(c, (hit.get(c) || 0) + 1); sets.add(m.map((c) => eligible.indexOf(c)).sort((a, b) => a - b).join()); }
  assert.equal(hit.size, 10);
  for (const [c, n] of hit) { assert.ok(value(c) >= tenth); assert.ok(Math.abs(n / T - 0.3) < 0.035, `偏り ${n / T}`); }
  assert.ok(sets.size > 110, `組み合わせ ${sets.size}/120`);
  // 乱数を指定しない時も毎回同じにならない
  assert.ok(new Set(Array.from({ length: 20 }, () => S.intelPick(eligible).map((c) => eligible.indexOf(c)).sort().join())).size > 5);
  // 開けた箱は印を消す（地図とミニマップは opened の印を描かない）
  game.containers.prepare(marks[0]); assert.equal(marks[0].opened, true); assert.equal(game.intelMarks.filter((c) => !c.opened).length, 2);
  rows.push([map, tier, W[map].tiers[tier].length, inside, eligible.length, sets.size, [...hit.values()].map((n) => n / T).sort()]);
});

await test('偵察を頼んでも、ゲームの乱数の並び（ダイヤ・敵・後の抽選）は変わらない', () => {
  for (const tier of HR.RAID_TIER_ORDER) {
    const after = (intel) => { const { game } = setup('facility', tier); game.sinkChoice = { intel }; reseed('e16:rng:' + tier); S.sinkStart(game, tier); return Array.from({ length: 20 }, Math.random); };
    assert.deepEqual(after(true), after(false));
  }
});
await test('下読みの中身は、開けた時に抽選するのと同じ手順（同じ乱数なら同じ中身）', () => {
  raid('dam', 'gokuhi');
  const ids = (preview) => { const C = containers('dam', W.dam.tiers.gokuhi.map(box)), rnd = seeded(3), keep = Math.random; HR.setMeleeSeen([]); for (const c of C.list) preview ? (HR.setMeleeSeen([]), C.preview(c, rnd)) : (HR.setMeleeSeen([]), Math.random = rnd, C.roll(c), Math.random = keep); return C.list.map((c) => c.grid.items.map((i) => `${i.id}x${i.count}`).join()); };
  assert.deepEqual(ids(true), ids(false));
});
await test('隠し刃: 下読みでは「出た」にせず、開けた時に記録。2本目は引き直す', () => {
  raid('outskirts', 'normal');
  const C = containers('outskirts', W.outskirts.tiers.normal.map(box)), rnd = seeded(11), has = (c) => c.grid.items.some((i) => i.id === 'w_balisong');
  const found = [];
  for (let k = 0; k < 400 && found.length < 2; k++) for (const c of C.list) { if (found.includes(c)) continue; c.grid = null; C.preview(c, rnd); if (has(c) && !found.includes(c)) { found.push(c); if (found.length === 2) break; } }
  assert.equal(found.length, 2, '隠し刃の入る箱が2つ見つからない');
  assert.ok(!HR.meleeClaimed('w_balisong'));
  C.prepare(found[0]); assert.ok(HR.meleeClaimed('w_balisong')); assert.ok(has(found[0]));
  const n = found[1].grid.items.length; C.prepare(found[1]); assert.ok(!has(found[1])); assert.equal(found[1].grid.items.length, n);
});
await test('ダイヤは下読みした箱にも最初に開けた箱として入り、印の選び方に影響しない', () => {
  const { p, game } = setup('metro', 'normal'); p.econ.open = { mode: 'normal', diamond: true };
  const marks = S.sinkStart(game, 'normal', seeded(5));
  assert.ok(marks.every((c) => !c.grid.items.some((i) => i.id === 'l_diamond')));
  game.containers.prepare(marks[1]); assert.ok(D.placeDiamond(p, marks[1]));
});
await test('候補が3未満: ある分だけ示す。1つも無ければ払わない', () => {
  raid('outskirts', 'normal');
  for (const n of [0, 1, 2, 3, 5]) {
    const p = rich(), game = { profile: p, sinkChoice: { intel: true }, containers: containers('outskirts', [jackpotBox({ type: 'bosscache' }), ...W.outskirts.tiers.normal.filter((d) => !inRoom('outskirts', d)).slice(0, n).map(box)]), world: { lockedRooms: W.outskirts.rooms } };
    const m0 = p.money, marks = S.sinkStart(game, 'normal', seeded(n));
    assert.equal(marks?.length || 0, Math.min(3, n)); assert.equal(new Set(marks || []).size, Math.min(3, n));
    assert.equal(m0 - p.money, n ? S.INTEL_FEE.normal : 0);
  }
});
await test('料金、資金不足の理由、払わない方式', () => {
  assert.deepEqual(S.INTEL_FEE, { normal: 100000, kimitsu: 200000, gokuhi: 400000, zetsumitsu: 800000 });
  for (const tier of HR.RAID_TIER_ORDER) {
    const { p, game } = setup('harbor', tier, S.INTEL_FEE[tier] - 1), q = Q.deployQuote(p, { map: 'harbor', tier, intel: true, squad: [] });
    assert.equal(q.short, 1); assert.match(Q.shortReason(q), /資金が ₵1 足りない（偵察情報費/);
    assert.equal(S.sinkStart(game, tier), null); assert.equal(p.money, S.INTEL_FEE[tier] - 1); assert.equal(game.intelMarks, null);
  }
  for (const k of ['scavRun', 'ticketRun', 'storyRun', 'rangeMode']) { const { p, game } = setup('space', 'normal'); game[k] = true; assert.equal(S.sinkStart(game, 'normal'), null); assert.equal(p.money, 50000000); }
});
if (process.env.INTEL_TABLE) for (const r of rows) log(r.slice(0, 6).join('\t'), `選ばれる率 ${r[6][0].toFixed(3)}〜${r[6].at(-1).toFixed(3)}`);
done('t-e16-intel');
