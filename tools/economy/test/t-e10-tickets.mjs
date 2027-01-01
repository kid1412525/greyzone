// E10 無料チケット: 支給、時計戻し、上限、消費、貸した品が残らない（売る道が無い）、自分の装備は戻る。
import { test, done, assert, ITEMS, Profile, Grid, newItem, load, itemValue } from './h.mjs';
const T = await load('tickets.js'), S = await load('econ-save.js'), I = await load('inventory.js'), M = await load('mag-mix.js'), A = await load('achievements.js'), K = await load('keycase.js'), E = await load('economy.js');
const DAY = 86400000, t0 = new Date(2027, 0, 1, 12).getTime();
const prof = () => { const p = Profile.starter(); p.econ = S.newEcon(t0); return p; };
const all = (p) => { const out = []; const walk = (it) => { if (!it) return; out.push(it); Object.values(it.mods || {}).forEach(walk); it.grid?.items.forEach(walk); }; for (const s of I.SLOTS) walk(p.equip[s]); for (const g of [p.pockets, p.secure, p.keys, p.stash]) g?.items.forEach(walk); return out; };

await test('初級は毎日1枚で5まで、中級は3日目から3日ごとで3まで、時計を戻しても増えない', () => {
  const p = prof(); T.refreshTickets(p, t0); let t = p.econ.ticket;
  assert.deepEqual([t.low, t.mid], [1, 0]);
  T.refreshTickets(p, t0 + DAY); assert.deepEqual([t.low, t.mid], [2, 0]);
  T.refreshTickets(p, t0 + 2 * DAY); assert.deepEqual([t.low, t.mid], [3, 1]);
  T.refreshTickets(p, t0); T.refreshTickets(p, t0 + 2 * DAY); assert.deepEqual([t.low, t.mid], [3, 1]);
  T.refreshTickets(p, t0 + 40 * DAY); assert.deepEqual([t.low, t.mid], [5, 3]);
});
await test('上級は週に1回、上限2、満杯は受け取り待ち', () => {
  const p = prof(); for (const w of ['a', 'a', 'b', 'c']) T.grantHigh(p, w);
  const t = p.econ.ticket; assert.deepEqual([t.high, t.highWait], [2, 1]);
  assert.equal(T.useTicket(p, 'high'), true); T.refreshTickets(p, t0); assert.deepEqual([t.high, t.highWait], [2, 0]);
});
for (const kind of ['low', 'mid', 'high']) await test(`${kind}: 貸した品は1つも残らず、自分の装備は戻り、拾った品は残る`, () => {
  const p = prof(); T.refreshTickets(p, t0 + 10 * DAY); p.econ.ticket.high = 1;
  const own = p.equip.primary?.uid, stash0 = p.stash.items.length, money = p.money, have = p.econ.ticket[kind];
  const game = { profile: p };
  assert.ok(T.beginTicket(game, kind)); assert.equal(p.econ.ticket[kind], have);   // 確定するまで減らない
  assert.ok(all(p).filter((x) => x.loan).length > 5);
  for (const s of I.SLOTS) if (p.equip[s]) { assert.equal(E.refValue(p.equip[s]), 0); assert.ok(K.unsellable(p.equip[s])); }
  // 拾った品を貸したバッグと金庫に入れ、貸した部品を外して金庫へ
  assert.ok(p.equip.backpack.grid.autoAdd(newItem('l_chain')));
  assert.ok(p.secure.autoAdd(newItem('l_watch')));
  const sight = p.equip.primary.mods?.sight; if (sight) { delete p.equip.primary.mods.sight; p.equip.backpack.grid.autoAdd(sight); }
  const r = T.settleTicket(game);
  assert.equal(all(p).filter((x) => x.loan).length, 0);
  assert.equal(p.equip.primary?.uid, own);
  assert.ok(all(p).some((x) => x.id === 'l_chain') && all(p).some((x) => x.id === 'l_watch'));
  assert.equal(p.money, money); assert.ok(p.stash.items.length >= stash0); assert.ok(r.moved >= 1);
  assert.equal(all(p).filter((x) => x.id === 'md_reddot' || x.id === 'md_holo' || x.id === 'md_lpvo6').length, 0);
});
await test('読み込み直しても自分の装備が戻る（チケットは戻さない）', () => {
  const p = prof(); T.refreshTickets(p, t0); const own = JSON.stringify(I.SLOTS.map((s) => p.equip[s]?.id));
  T.beginTicket({ profile: p }, 'low'); T.useTicket(p, 'low'); p.save();
  const q = T.ticketRecover(Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON()))));
  assert.equal(JSON.stringify(I.SLOTS.map((s) => q.equip[s]?.id)), own);
  assert.equal(all(q).filter((x) => x.loan).length, 0);
  assert.equal(q.econ.ticket.low, 0);
});
await test('自分で拾った同じ弾・薬・部品は引かれない（弾倉の混在・分割も）', () => {
  const p = prof(); T.refreshTickets(p, t0);
  const game = { profile: p };
  assert.ok(T.beginTicket(game, 'low'));
  const gun = p.equip.primary, loanId = gun.ammoType, bag = p.equip.backpack.grid;
  assert.equal(loanId, 'loan_a_9ap');
  assert.ok(ITEMS[loanId].loanOnly && !Object.keys(ITEMS).includes(loanId));
  // 拾った同じ弾 40 発と包帯、貸し弾の分割、銃に自分の弾 10 発を上から足す、拾った銃に貸し弾を入れる
  assert.ok(bag.autoAdd(newItem('a_9ap', { count: 40 })));
  assert.ok(bag.autoAdd(newItem('m_band')));
  assert.ok(p.secure.autoAdd(newItem(loanId, { count: 5 })));
  assert.equal(E.refValue(newItem(loanId, { count: 30 })), 0); assert.ok(K.unsellable(newItem(loanId)));
  gun.loaded -= 10; M.addRounds(gun, 'a_9ap', 10);
  const other = newItem('w_vk5', { loaded: 12, ammoType: loanId }); M.addRounds(other, 'a_9ap', 3); assert.ok(bag.autoAdd(other));
  T.settleTicket(game);
  const xs = all(p);
  assert.equal(xs.filter((x) => x.loan || ITEMS[x.id]?.loanOnly).length, 0);
  assert.ok(xs.every((x) => !ITEMS[x.ammoType]?.loanOnly && (x.under || []).every((u) => !ITEMS[u.id]?.loanOnly)));
  const loose = xs.filter((x) => x.id === 'a_9ap').reduce((n, x) => n + x.count, 0);
  assert.equal(loose, 40 + 10);   // 拾った 40 + 貸し銃に込めた自分の 10
  const g = xs.find((x) => x.uid === other.uid); assert.equal(g.loaded, 3); assert.equal(g.ammoType, 'a_9ap');
  assert.equal(xs.filter((x) => x.id === 'm_band' && !x.loan).length >= 1, true);
});
await test('難度は券の上限まで選べる（下げられる・上げられない）。白金以上の実績で上級が1枚', () => {
  assert.deepEqual([T.ticketTier('mid', 'normal'), T.ticketTier('mid', 'gokuhi'), T.ticketTier('high', null), T.ticketTier('low', 'kimitsu')], ['normal', 'kimitsu', 'gokuhi', 'normal']);
  const p = prof(); T.refreshTickets(p, t0); const game = { profile: p }; assert.ok(T.beginTicket(game, 'low', 'gokuhi')); assert.equal(game.ticketRun.tier, 'normal'); T.settleTicket(game);
  const q = prof(); A.checkAchievements(q, { silent: true }); assert.equal(q.econ.ticket?.high || 0, 0);   // 初回（過去の分）は配らない
  q.stats.picks = 100; const got = A.checkAchievements(q, { silent: true }); assert.ok(got.some((a) => a.id === 'pick4')); assert.equal(q.econ.ticket.high, got.filter((a) => a.tier >= 4).length);
});
done('E10 無料チケット');
