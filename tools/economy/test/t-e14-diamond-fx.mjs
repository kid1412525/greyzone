// E14 ダイヤの記録と演出: 発見の間隔、獲得の控え、古いセーブ、初発見の実績、立体の形、音のファイル。
import fs from 'node:fs';
import { test, done, assert, Profile, Grid, newItem, load } from './h.mjs';
const D = await load('diamond.js'), S = await load('econ-save.js'), M = await load('diamond-model.js');
const A = await load('achievements.js'), C = await load('settings.js');

/** 当たりの出撃を1回: 置いて、見つけて、終わる */
const raid = (p, status, { secured = false } = {}) => {
  S.openRaid(p, { map: 'outskirts', tier: 'gokuhi', mode: 'normal' }); D.drawDiamond(p, () => 0);
  const grid = new Grid(3, 3), gem = D.placeDiamond(p, { kind: 'container', type: 'safe', table: 'safe', grid });
  D.foundDiamond(p, gem);
  const r = D.endDiamond(p, status, new Set([gem.uid]), new Set(secured ? [gem.uid] : []));
  p.stats.raids++; S.closeRaid(p);
  return r;
};

await test('獲得の控え: 日時・マップ・難度・前回の発見からの出撃数', () => {
  const p = Profile.starter(); p.stats.raids = 11;
  assert.deepEqual(raid(p, 'survived'), { out: true, first: true });
  p.stats.raids += 4;
  assert.deepEqual(raid(p, 'killed', { secured: true }), { saved: true });
  raid(p, 'killed');   // 失った回は控えに入れない
  const s = D.diamondStats(p);
  assert.deepEqual([s.found, s.out, s.saved, s.firstRaids, s.sinceLast, s.log.length], [3, 1, 1, 12, 0, 2]);
  assert.equal(Math.round(s.rate * 100), 33);
  assert.equal(s.log[0].gap, null); assert.equal(s.log[1].gap, 5);
  assert.equal(s.log[0].map, 'outskirts'); assert.equal(s.log[0].tier, 'gokuhi'); assert.ok(s.log[0].at > 0);
  p.stats.raids += 7; assert.equal(D.diamondStats(p).sinceLast, 7);
  const q = Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  assert.equal(D.diamondStats(q).log.length, 2, '保存して読み直しても残る');
});
await test('古いセーブ（記録の欄が無い・一部だけ）でも動く', () => {
  const p = Profile.starter(); delete p.econ.dia;
  assert.deepEqual(D.diamondStats(p).log, []); assert.equal(D.diamondStats(p).ever, false); assert.equal(D.diamondStats(p).rate, null);
  assert.equal(D.diamondStats({}).found, 0);
  p.econ.dia = { first: { found: { raids: 5 } }, found: 1, got: 1, out: 1, saved: 0 }; p.stats.raids = 9;
  assert.equal(D.diamondStats(p).sinceLast, 4);
  p.stats.raids = 19; raid(p, 'survived');
  assert.equal(D.diamondStats(p).log[0].gap, 15);
  const old = Profile.starter(); delete old.econ.dia; old.stats.diamonds = 2;
  assert.equal(D.diamondStats(old).brought, true);
});
await test('初発見の実績と演出の設定', () => {
  const a = A.ACH_BY.dia0; assert.ok(a);
  const p = Profile.starter(); assert.equal(A.achValue(p, a), 0);
  raid(p, 'killed'); assert.equal(A.achValue(p, a), 1, '持ち帰れなくても発見で達成');
  assert.equal(C.PREF_DEFAULTS.rareFx, true);
});
await test('立体: 全ての面が外向きで、辺が2面ずつ（穴がない）', () => {
  const edges = new Map(), key = (v) => v.map((x) => x.toFixed(5)).join(',');
  for (const f of M.FACETS) for (let i = 0; i < 3; i++) { const e = [key(f[i]), key(f[(i + 1) % 3])].sort().join('|'); edges.set(e, (edges.get(e) || 0) + 1); }
  assert.ok([...edges.values()].every((n) => n === 2));
  let vol = 0;
  for (const [a, b, c] of M.FACETS) vol += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  assert.ok(vol > 0);
});
await test('音のファイルと出典がある', () => {
  const dir = new URL('../../../public/audio/', import.meta.url);
  for (const n of ['rare_dia_found', 'rare_dia_home', 'rare_take4', 'rare_take5']) for (const e of ['ogg', 'm4a']) assert.ok(fs.statSync(new URL(`${n}.${e}`, dir)).size > 2000, n);
  assert.match(fs.readFileSync(new URL('CREDITS.txt', dir), 'utf8'), /rare_dia_found/);
});
done('E14 ダイヤの記録と演出');
