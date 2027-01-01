import { test, done, assert, ITEMS, Inv, T, Mk, Base, Rep, load, prof } from './h.mjs';
const E = await load('economy.js'), HR = await load('high-rate.js');
const { ECON_TABLE } = await load('econ-table.js');
const { newItem } = Inv;
const p4 = prof(4);
const bestSell = (it) => T.sellOffers(it, p4)[0].price;
const minBuy = (id) => { const o = T.bestOffer(id, p4); return o ? o.unit : Infinity; };
const ids = Object.keys(ECON_TABLE).filter((id) => ITEMS[id]);
const days = Array.from({ length: 60 }, (_, i) => new Date(2027, 0, 1 + i * 3, 12));
const onDays = (fn) => { for (const d of days) { Mk.setMarketDate(d); fn(d); } Mk.setMarketDate(new Date(2026, 11, 27, 12)); };

await test('相場は±10%以内。固定品と赤い戦利品は動かない', () => onDays(() => {
  for (const id of ids) { const m = E.market(id); assert.ok(m >= 0.9 && m <= 1.1, `${id} ${m}`); if (ITEMS[id].type === 'loot' && ECON_TABLE[id][3] === 5) assert.equal(m, 1, id); if (ITEMS[id].type === 'key') assert.equal(m, 1, id); }
}));
await test('店で買ってすぐ売る利益が 0 以下（全品・信頼度4・60日分）', () => onDays(() => {
  for (const id of ids) {
    const u = minBuy(id);
    if (!Number.isFinite(u)) continue;
    const n = ITEMS[id].stack || 1, it = newItem(id, { count: n });
    assert.ok(bestSell(it) <= u * n, `${id}: 買 ${u * n} 売 ${bestSell(it)}`);
  }
}));
await test('非売の品は店に並ばない（赤い戦利品・廃止・解放品）', () => {
  for (const id of ids) if (ECON_TABLE[id][1] == null) assert.equal(minBuy(id), Infinity, id);
});
await test('部品を付けても外しても売値の合計は同じ（分解転売できない）', () => {
  const gun = newItem('w_kr556'), m = newItem('md_reddot');
  const apart = bestSell(gun) + bestSell(m);
  gun.mods = { sight: m };
  assert.ok(Math.abs(bestSell(gun) - apart) <= 2, `${bestSell(gun)} vs ${apart}`);
});
await test('修理してから売っても得をしない（全防具・修理台1〜5）', () => {
  for (const id of ids) {
    const d = ITEMS[id];
    if (!d.maxDur || !['armor', 'helmet', 'rig'].includes(d.type)) continue;
    for (let lv = 1; lv <= 5; lv++) for (const dur of [0, 1, Math.floor(d.maxDur / 2), d.maxDur - 1]) {
      const it = newItem(id, { dur }), q = Rep.repairQuote(it, lv);
      if (!q) continue;
      const fixed = { ...it, dur: q.to, cap: q.to };
      assert.ok(bestSell(fixed) - bestSell(it) <= q.cost, `${id} Lv${lv} ${dur}: +${bestSell(fixed) - bestSell(it)} > ${q.cost}`);
    }
  }
});
await test('修理キットを買って直して売っても得をしない', () => {
  for (const id of ids) {
    const d = ITEMS[id];
    if (!d.maxDur || !['armor', 'helmet'].includes(d.type)) continue;
    for (const kid of ['rk_armor', 'rk_helmet']) {
      const kit = newItem(kid), it = newItem(id, { dur: 1 });
      if (!Rep.kitFits(kit, it)) continue;
      const before = bestSell(it);
      Rep.kitRepair(kit, it);
      assert.ok(bestSell(it) <= before, `${kid} ${id}: ${before} → ${bestSell(it)}`);
      const fixed = bestSell(it);
      for (let lv = 1; lv <= 5; lv++) {   // キットの後に修理台で直しても、修理代以上には増えない
        const q = Rep.repairQuote(it, lv);
        if (q) assert.ok(bestSell({ ...it, dur: q.to, cap: q.to }) - fixed <= q.cost, `${id} キット→修理台Lv${lv}`);
      }
    }
  }
});
await test('作業台: 材料を店で買って作って売ると黒字にならない', () => {
  const bad = [];
  for (const r of Base.RECIPES) {
    let cost = 0;
    for (const [id, n] of r.items) cost += minBuy(id) * n;
    if (!Number.isFinite(cost)) continue;
    const [id, n] = r.out, sell = ITEMS[id].stack ? bestSell({ id, count: n }) : bestSell(newItem(id)) * n;
    if (sell > cost) bad.push(`${r.id}: 材料 ${cost} → 売 ${sell}`);
  }
  assert.deepEqual(bad, []);
});
await test('参加条件は着ている6枠だけ（装填弾・中身は数えない）', () => {
  const p = Inv.Profile.starter(), a = p.entryValue();
  p.equip.primary.loaded = 0; p.equip.rig.grid.items.length = 0; p.equip.backpack.grid.items.length = 0;
  assert.equal(p.entryValue(), a);
  assert.deepEqual([HR.RAID_TIERS.normal.min, HR.RAID_TIERS.kimitsu.min, HR.RAID_TIERS.gokuhi.min, HR.RAID_TIERS.zetsumitsu.min], [0, 300000, 750000, 1500000]);
  assert.equal(p.money, 300000);
});
await test('資金端末は1日に10万まで。受け取りをくり返しても増えない', () => {
  const p = Inv.Profile.starter(), b = Base.ensureBase(p);
  b.lv.fund = 5; b.lv.gen = 5;
  const real = Date.now; let t = new Date(2027, 0, 10, 0, 0, 1).getTime();
  Date.now = () => t;
  try {
    b.fundT = t; let got = 0;
    for (let i = 0; i < 23 * 4; i++) { t += 15 * 60000; got += Base.collectFund(p); }
    assert.ok(got <= 100000 && got >= 99990, `${got}`);
    t = new Date(2027, 0, 10, 23, 59).getTime(); got += Base.collectFund(p);
    assert.ok(got <= 100000);
    t = new Date(2027, 0, 9).getTime(); assert.equal(Base.collectFund(p), 0, '時計を戻す');
    t = new Date(2027, 0, 20).getTime();
    assert.ok(Base.collectFund(p) <= Base.FUND_BANK_CAP);
  } finally { Date.now = real; }
});
await test('旧い鍵(残り150回)の売値は新品を超えない・状態が悪いと安い', () => {
  const full = bestSell(newItem('key_arm'));
  assert.ok(bestSell(newItem('key_arm', { uses: 9999 })) <= full);
  assert.ok(bestSell(newItem('key_arm', { uses: 1 })) < full);
});
done('E5 新しい値段');
