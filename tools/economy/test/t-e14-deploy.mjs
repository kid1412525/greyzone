// E14 出撃費用の見積もりと実際の支払い、出撃中の見込みと結果の記録が一致する。部品・弾・薬を二重に数えない。
import { test, done, assert, Profile, newItem, load } from './h.mjs';
const Q = await load('deploy-quote.js'), R = await load('raid-ledger.js'), I = await load('inventory.js'), E = await load('economy.js'), F = await load('econ-funds.js'), S = await load('econ-save.js');
const K = await load('sinks.js'), SP = await load('special-op.js'), SQ = await load('squad.js'), IN = await load('insurance.js'), BR = await load('boss-raid.js'), PR = await load('progress.js');

const rich = (money = 50000000) => { const p = Profile.starter(); p.econ = S.newEcon(Date.now()); p.money = money; PR.ensureProgress(p); let xp = 0; for (let L = 1; L < 40; L++) xp += PR.xpStep(L); p.progress.xp = xp; return p; };
const sell = (id, n = 1) => I.sellValue(newItem(id, n > 1 ? { count: n } : undefined));
const buy = (id) => { const b = E.buyAmount(id); return Number.isFinite(b) ? b : E.refValue({ id, count: 1 }); };
const uids = (list) => new Set(list.flatMap((it) => [it.uid, ...Object.values(it.mods || {}).filter(Boolean).map((m) => m.uid), ...(it.grid ? it.grid.items.map((x) => x.uid) : [])]));

await test('見積もりの合計と、実際に引かれる額が同じ（保険・護衛・偵察・入場料。二重に引かない）', () => {
  const p = rich(), squad = ['rookie', 'medic'];
  for (const r of IN.insurableSlots(p)) IN.ensureIns(p).auto[r.slot] = true;   // 前回の保険の選択
  const q = Q.deployQuote(p, { mode: 'ops', map: 'outskirts', tier: 'kimitsu', special: 'sop_out', intel: true, show: 'flare', squad });
  assert.ok(q.rows.insurance > 0);
  assert.equal(q.rows.admission, 1000000); assert.equal(q.rows.intel, 200000); assert.equal(q.rows.escort, SQ.hireCost(squad));
  const m0 = p.money;
  IN.buyPolicy(p, IN.insurableSlots(p).map((r) => r.slot));
  for (const id of squad) F.spend(p, SQ.ROSTER[id].price, 'escort');
  const game = { profile: p, sinkChoice: { intel: true, show: 'flare' }, containers: { list: [{ kind: 'container', pos: { x: 0, y: 0, z: 0 }, grid: { items: [] } }], preview() {} }, world: {}, specialChoice: 'sop_out', state: 'menu' };
  K.sinkStart(game, 'kimitsu'); SP.specialStart(game, 'outskirts');
  assert.equal(m0 - p.money, q.total);
  assert.equal(q.after, p.money);
  const m1 = p.money; K.sinkStart(game, 'kimitsu'); SP.specialStart(game, 'outskirts'); assert.equal(p.money, m1, '選択は1回で消える');
  assert.ok(K.sinkSettle(game, 'survived') === null);   // 2回目の sinkStart で演出の選択は消えている
});
await test('ボスレイドの参加費と、足りない額', () => {
  const p = rich(100000), q = Q.deployQuote(p, { mode: 'boss', map: 'outskirts', tier: 'normal', intel: true, squad: ['rookie'] });
  assert.equal(q.rows.entry, BR.brFee('outskirts', 'normal'));
  assert.equal(q.short, q.fixed - 100000); assert.ok(q.short > 0); assert.match(Q.shortReason(q), /足りない/);
  assert.equal(Q.deployQuote(rich(), { mode: 'normal', squad: [] }).short, 0);
});
await test('略奪者とチケットは出撃時の費用なし。通常出撃に入場料はない', () => {
  for (const mode of ['scav', 'ticket']) assert.equal(Q.deployQuote(rich(), { mode, intel: true, show: 'gold', squad: ['rookie'] }).total, 0);
  const q = Q.deployQuote(rich(), { mode: 'normal', squad: [] }); assert.equal(q.rows.entry + q.rows.admission, 0);
});
await test('費用は種類ごとの欄に1回だけ入る', () => {
  const p = rich();
  for (const [v, k] of [[1, 'insurance'], [2, 'repair'], [4, 'entry'], [8, 'admission'], [16, 'escort'], [32, 'intel'], [64, 'show'], [128, 'scav-skip']]) F.spend(p, v, k);
  F.earn(p, 1000, 'escort-share');
  const r = R.settle({ start: new Map(), end: new Map(), startUids: new Set(), endItems: [], costs: R.takeCosts(p) });
  assert.equal(r.fee, 4 + 8 + 16 + 32 + 64 + 128); assert.equal(r.share, 1000); assert.equal(r.net, 1000 - 255);
});
await test('拾った銃の部品と弾は1回だけ数える', () => {
  const g = newItem('w_vk5', { loaded: 30, ammoType: 'a_9ap' }); g.mods = { sight: newItem('md_reddot') };
  const r = R.settle({ start: new Map(), end: R.units([g]), startUids: new Set(), endItems: [g] });
  assert.equal(r.found, I.sellValue({ ...g, mods: {}, loaded: 0 }) + sell('md_reddot') + sell('a_9ap', 30));
});
await test('持ち込んだ銃を同じ銃に持ち替えただけなら0', () => {
  const a = newItem('w_px9'), b = newItem('w_px9');
  assert.equal(R.settle({ start: R.units([a]), end: R.units([b]), startUids: uids([a]), endItems: [b] }).net, 0);
});
await test('使った薬と同じ薬を拾った: 拾った分のうち代わりになった分は数えない', () => {
  const a = newItem('m_stim'), b = newItem('m_stim');
  assert.equal(R.settle({ start: R.units([a]), end: R.units([b]), startUids: uids([a]), endItems: [b] }).net, 0);
  const extra = newItem('m_stim'), r = R.settle({ start: R.units([a]), end: R.units([a, extra]), startUids: uids([a]), endItems: [a, extra] });
  assert.equal(r.net, sell('m_stim'));
});
await test('弾薬と医療品の消費は別の欄（合計は弾と薬）', () => {
  const ammo = newItem('a_9fmj', { count: 60 }), med = newItem('m_band');
  const r = R.settle({ start: R.units([ammo, med]), end: R.units([newItem('a_9fmj', { count: 30 })]), startUids: uids([ammo, med]), endItems: [] });
  assert.equal(r.ammo, Math.round(buy('a_9fmj') * 30)); assert.equal(r.med, Math.round(buy('m_band'))); assert.equal(r.used, r.ammo + r.med);
});
await test('出撃中の見込み = 結果の記録（脱出: 演出費込み / 死亡: 金庫だけ残る）', () => {
  const gun = newItem('w_px9'), loot = newItem('l_chain'), safe = newItem('l_watch');
  const start = R.units([gun]), startUids = uids([gun]), costs = { escort: 25000, intel: 100000, insurance: 500 };
  const e = R.estimate({ start, startUids, items: [gun, loot, safe], safeItems: [safe], costs, show: 100000, late: 777 });
  const out = R.settle({ start, end: R.units([gun, loot, safe]), startUids, endItems: [gun, loot, safe], costs: { ...costs, show: 100000 }, late: 777 });
  const dead = R.settle({ start, end: R.units([safe]), startUids, endItems: [safe], costs, late: 777 });
  assert.deepEqual(e.out, out); assert.deepEqual(e.dead, dead);
  assert.equal(e.dead.lost, Math.round(buy('w_px9'))); assert.equal(e.dead.show, undefined);
  assert.deepEqual(costs, { escort: 25000, intel: 100000, insurance: 500 }, '見込みは何も変えない');
});
done('E14 出撃費用と収支の見込み');
