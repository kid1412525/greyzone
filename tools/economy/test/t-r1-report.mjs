// 戦闘記録: 経路の区切り（記録のない区間を捏造しない）・間引き・ダメージと弾の数え方・高額品の場所。
import { test, done, assert, load } from './h.mjs';
const T = await load('raid-track.js');

await test('止まっている間は点を足さず、大きく飛んだ所は区切る', () => {
  const t = [];
  for (const [x, z] of [[0, 0], [0.5, 0], [5, 0], [200, 0], [205, 0]]) T.trailStep(t, x, z);
  assert.deepEqual(t, [[0, 0], [5, 0], null, [200, 0], [205, 0]]);
  assert.equal(T.gaps(t), 1);
});
await test('間引いても区切りと区間の両端は残る', () => {
  const t = [];
  for (let i = 0; i < 500; i++) T.trailStep(t, i * 2, 0);
  T.trailStep(t, 5000, 0); T.trailStep(t, 5002, 0);
  const s = T.thin(t, 50);
  assert.ok(s.length < 60, String(s.length));
  assert.equal(T.gaps(s), 1);
  assert.deepEqual(s.slice(-3), [null, [5000, 0], [5002, 0]]);
  assert.deepEqual(s[0], [0, 0]);
  assert.deepEqual(s[s.indexOf(null) - 1], [998, 0]);
});
await test('部位別と合計、弾の数', () => {
  const S = T.newStats();
  T.tally(S, 'dealt', 'head', 40); T.tally(S, 'dealt', 'head', 60); T.tally(S, 'dealt', 'legL', 10); T.tally(S, 'dealt', 'legL', 0); T.tally(null, 'dealt', 'head', 1);
  assert.deepEqual(S.dealt.head, [2, 100]);
  assert.deepEqual(T.total(S.dealt), { n: 3, dmg: 110 });
  T.tallyShot(S, 'a_9fmj'); T.tallyShot(S, 'a_9fmj'); T.tallyShot(S, undefined);
  assert.deepEqual(S.shots, { a_9fmj: 2 });
});
await test('持ち込みと安い品は高額品の場所に残さない。同じ品は1回だけ', () => {
  const S = T.newStats(), v = (it) => it.v;
  const items = [{ uid: 1, id: 'a', v: 9e6 }, { uid: 2, id: 'b', v: 10 }, { uid: 3, id: 'c', v: T.BIG_LOOT }];
  T.lootStep(S, items, new Set([1]), v, 4, 5);
  T.lootStep(S, items, new Set([1]), v, 40, 50);
  assert.deepEqual(S.loot, [{ uid: 3, id: 'c', v: T.BIG_LOOT, x: 4, z: 5 }]);
  const p = T.pack(S, { trail: [[0.4, 0]], kills: [{ x: 1.2, z: 2, head: true }], end: { x: 3.6, z: 0 } });
  assert.deepEqual(p.loot, [[4, 5, 'c', T.BIG_LOOT]]);
  assert.deepEqual(p.kills, [[1, 2, 1]]);
  assert.deepEqual(p.end, [4, 0]);
  assert.doesNotThrow(() => JSON.stringify(p));
});
done('t-r1-report');
