// 実画面の確認その7（出撃費用の表示と実際の支払い、Tab の内訳と結果の記録の一致、資金不足）。空のブラウザ領域のテスト用セーブ。
import { chromium } from 'playwright';
import fs from 'node:fs';
import { takeSlot } from '../slot.mjs';
const [url, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await takeSlot();
const browser = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errors = []; let bad = 0;
page.on('pageerror', (e) => { if (!/pointer ?lock/i.test(e.message)) errors.push(e.stack || e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/pointer ?lock|Failed to load resource/i.test(m.text())) errors.push(m.text()); });
const ev = (f, a) => page.evaluate(f, a), shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const ok = (name, cond, info = '') => { if (!cond) bad++; console.log(`${cond ? 'OK' : 'NG'} ${name}${info === '' ? '' : ' ' + JSON.stringify(info)}`); };
const text = (s) => ev((q) => document.querySelector(q)?.innerText.replace(/\s+/g, ' ') || '', s);
const audit = async (name, sel, over) => { const r = await ev(async ([s, o]) => (await import('/tools/ui/fixture.js')).audit(s, o), [sel, over]); console.log(`検査 ${name}: ${r.length ? r.join(' / ') : '問題なし'}`); };

await page.goto(url, { waitUntil: 'load', timeout: 60000 }); await page.waitForFunction(() => window.game?.state === 'menu', null, { timeout: 60000 }); await wait(6000);
await ev(() => document.querySelector('#start-btn')?.click()); await wait(700);
await ev(async () => (await import('/tools/ui/fixture.js')).seed());
await ev(() => document.querySelector('.gz-tm-item[data-id="raid"]')?.click()); await wait(2000); await ev(() => { window.game.tutorial?.endLobby?.(); window.game.hideout.show(); }); await wait(1500);
const setUi = (on) => ev(async (v) => { (await import('/src/settings.js')).setPref('uiNew', v); (await import('/src/ui/theme.js')).applyTheme?.(); window.game.hideout.show(); }, on);
const money = (v) => ev((m) => { const P = window.game.profile; if (m !== undefined) { P.money = m; P.save(); } return P.money; }, v);
const setup = () => ev(async () => { const g = window.game, P = g.profile, IN = await import('/src/insurance.js'); (await import('/src/squad.js')).setHired(['rookie']); for (const s of IN.insurableSlots(P)) IN.ensureIns(P).auto[s.slot] = true; P.equip.primary && (g.raidOpts = { time: 'day', weather: 'clear' }); });
const yen = (n) => `₵${n.toLocaleString('ja-JP')}`;
const quote = (o) => ev(async (a) => (await import('/src/deploy-quote.js')).deployQuote(window.game.profile, a), o);
const click = (s) => ev((q) => { const e = document.querySelector(q); e?.click(); return !!e; }, s);
/** 出撃画面の先の確認画面を「出撃」で抜ける */
const through = async () => { for (let i = 0; i < 60; i++) { const s = await ev(() => { if (window.game.state === 'raid') return 'raid'; const w = [...document.querySelectorAll('.gz-modal-wrap:not(.so-wrap):not(.gz-ms-wrap)')].pop(); (w?.querySelector('[data-a=ok]') || [...(w?.querySelectorAll('.gz-btn-primary') || [])].pop())?.click(); return w?.innerText.replace(/\s+/g, ' ').slice(0, 200) || ''; }); if (s === 'raid') return true; if (/保険/.test(s)) await shot('insurance'); await wait(900); } return false; };
const backHome = async () => { await ev(() => { [...document.querySelectorAll('button')].find((b) => /拠点へ戻る/.test(b.textContent))?.click(); }); await wait(1500); await ev(() => window.game.hideout.show()); await wait(1000); };

// ---- 新しい出撃画面
await setUi(true); await setup(); await money(5000000);
await ev(() => { window.game.hideout.setTab('home', true); window.game.hideout.deploy(); }); await wait(1800);
const before = await text('[data-so-cost]');
await click('.so [data-sink="intel:loot"]'); await click('.so [data-sink=flare]'); await wait(300);
const q = await quote({ mode: 'normal', map: 'harbor', tier: 'normal', intel: 'loot', show: 'flare' });
const foot = await text('[data-so-go]'), panel = await text('[data-so-cost]');
ok('偵察と演出を選ぶと費用がすぐ変わる', before !== panel && foot.includes(yen(q.total)) && panel.includes(yen(q.total)) && panel.includes(yen(q.after)), { foot, panel });
await ev(() => { const s = document.querySelector('.so-info'); s.scrollTop = 1e5; }); await wait(300); await shot('new_sortie'); await audit('出撃画面', '.so', '.so-tier, .so-cost, .so-ok, .so-info');
await click('.so [data-mode=boss]'); await wait(500);
const qb = await quote({ mode: 'boss', map: 'harbor', tier: 'normal', intel: 'loot', show: 'flare' });
ok('ボスレイドに切り替えると参加費が入る', (await text('[data-so-cost]')).includes(yen(qb.total)) && qb.rows.entry > 0, qb.rows);
await shot('new_sortie_boss');
// 資金不足: 護衛・偵察・入場料の合計が足りない
await money(1050000); await click('.so [data-mode=ops]'); await wait(300); await click('.so [data-special=sop_out]'); await wait(500);
const lockText = await text('[data-so-go]'), dis = await ev(() => document.querySelector('.so [data-a=ok]').disabled);
ok('合計が足りないと出撃できず、不足額が出る', dis && /足りない/.test(lockText) && lockText.includes(yen(q.rows.escort + 100000 + 1000000 - 1050000)), lockText);
await shot('new_sortie_short'); await audit('出撃画面（不足）', '.so', '.so-tier, .so-cost, .so-ok, .so-info');
await click('.so [data-a=cancel]'); await wait(600);
ok('取り消すと何も引かれない', await money() === 1050000);
// 実際の支払い
await money(5000000); await ev(() => { window.game.hideout.setTab('home', true); window.game.hideout.deploy(); }); await wait(1500);
await click('.so [data-sink="intel:loot"]'); await click('.so [data-sink=flare]'); await wait(300);
const q2 = await quote({ mode: 'normal', map: 'harbor', tier: 'normal', intel: 'loot', show: 'flare' });
await click('.so [data-a=ok]'); ok('出撃できた', await through()); await wait(3000);
const paid = 5000000 - await money();
ok('実際に引かれた額 = 表示の合計（二重払いなし）', paid === q2.total, { paid, shown: q2.total, rows: q2.rows });
await wait(2000); ok('しばらく後も同じ（後から引かれない）', 5000000 - await money() === q2.total);
// Tab の内訳
await ev(async () => { const g = window.game, M = await import('/src/inventory.js'), P = g.profile; g.bots.clear(); const bp = P.equip.backpack.grid; const w = M.newItem('w_vk5', { loaded: 30, ammoType: 'a_9ap' }); w.mods = { sight: M.newItem('md_reddot') }; bp.autoAdd(w); bp.autoAdd(M.newItem('l_gpu')); P.secure.autoAdd(M.newItem('l_watch')); P.equip.primary.loaded = 10; g.inv.open({ profile: P, mode: 'raid' }); });
await wait(2000); await click('[data-ts=detail]'); await wait(500); await shot('tab_detail'); await audit('Tab の内訳', '.ts', '');
const tab = await text('.ts-detail');
const est = await ev(async () => { const T = await import('/src/ui/tab-stats.js'), s = T.raidSums(window.game); return { net: s.net, dead: s.dead.net, safe: s.safe, show: s.show, intel: s.intel, escort: s.escort, insurance: s.insurance, ammo: s.ammo }; });
ok('内訳に全部の欄がある', ['回収総額', '保護額', '装備損失', '弾薬消費', '医療品消費', '修理費', '保険料', '護衛費', '偵察費', '参加費', '脱出演出費', '推定純益'].every((k) => tab.includes(k)), est);
ok('脱出演出費・偵察費・護衛費・保険料が入る', est.show === 100000 && est.intel === 100000 && est.escort === q2.rows.escort && est.insurance === q2.rows.insurance, est);
await ev(() => window.game.inv.close()); await wait(300);
const live = await ev(async () => { const g = window.game; for (const m of g.squad.members) m.bot.alive = false; /* 護衛の分け前は抽選なので、この比較では持ち帰らせない */ const s = (await import('/src/ui/tab-stats.js')).raidSums(g); g.endRaid('survived', { extractName: 'テスト' }); const r = g.profile.econ.ledger[0]; return { est: s.net, rec: r.net, r }; });
await wait(4000); await shot('result'); await ev(() => document.querySelector('.gz-res-card .gz-rlog')?.scrollIntoView({ block: 'center' })); await wait(400); await shot('result_ledger');
ok('結果の純益 = 直前の推定（脱出）', live.est === live.rec, live);
await backHome();
// 倒れた場合
await setup(); await money(5000000); await ev(() => { window.game.hideout.setTab('home', true); window.game.hideout.deploy(); }); await wait(1500);
await click('.so [data-a=ok]'); await through(); await wait(3000);
const d = await ev(async () => { const g = window.game, M = await import('/src/inventory.js'); g.bots.clear(); g.profile.secure.autoAdd(M.newItem('l_watch')); const s = (await import('/src/ui/tab-stats.js')).raidSums(g); g.endRaid('killed', {}); const r = g.profile.econ.ledger[0]; return { est: s.dead.net, rec: r.net, r, back: s.back }; });
await wait(3000); await shot('death');
ok('結果の損益 = 直前の推定（死亡、保険の即時返却を除く）', d.est === d.rec - (d.r.late || 0), d);
await backHome();

// ---- ボスレイド・特別作戦の支払いと、略奪者
for (const [mode, extra] of [['boss', null], ['ops', 'sop_out'], ['scav', null]]) {
  await setup(); await money(20000000); await ev(() => { localStorage.removeItem('x'); const P = window.game.profile; if (P.scav) P.scav.readyAt = 0; window.game.hideout.setTab('home', true); window.game.hideout.deploy(); }); await wait(1500);
  await click(`.so [data-mode=${mode}]`); await wait(400); if (extra) { await click(`.so [data-special=${extra}]`); await wait(500); }
  if (mode !== 'scav') await click('.so [data-sink="intel:loot"]'); await wait(300);
  const map = await ev(() => document.querySelector('.so-map.sel').dataset.map);
  const want = await quote({ mode, map, tier: 'normal', special: extra, intel: mode !== 'scav' });
  await click('.so [data-a=ok]'); const went = await through(); await wait(3000); const got = 20000000 - await money();
  ok(`${mode}: 引かれた額 = 表示の合計`, went && got === want.total, { went, got, shown: want.total, rows: want.rows });
  if (went) { const r = await ev(() => { window.game.bots.clear(); window.game.endRaid('killed', {}); return window.game.profile.econ.ledger[0]; }); await wait(2500);
    ok(`${mode}: 結果の欄に費用が1回だけ入る`, (r.entry || 0) === want.rows.entry && (r.admission || 0) === want.rows.admission && (r.intel || 0) === want.rows.intel && (r.escort || 0) === want.rows.escort && r.insurance === want.rows.insurance && r.fee === want.rows.entry + want.rows.admission + want.rows.intel + want.rows.escort, { fee: r.fee, insurance: r.insurance }); await backHome(); }
}

// ---- 従来の出撃画面
await setUi(false); await wait(800); await setup(); await money(5000000);
await ev(() => { window.game.hideout.setTab('loadout', true); window.game.hideout.deploy(); }); await wait(1800);
const o0 = await text('.gz-ms [data-cost]'); await click('.gz-ms [data-sink="intel:loot"]'); await wait(300); const o1 = await text('.gz-ms [data-cost]');
const oq = await quote({ mode: 'normal', map: 'harbor', tier: 'normal', intel: 'loot' });
ok('従来の画面にも費用が出て、選ぶと変わる', !!o0 && o0 !== o1 && o1.includes(yen(oq.total)), o1);
await shot('old_sortie'); await audit('従来の出撃画面', '.gz-ms-foot', '.gz-ms-foot > *');
await money(1050000); await click('.gz-ms [data-special=sop_out]'); await wait(700);
const still = await ev(() => !!document.querySelector('.gz-ms'));
ok('従来の画面: 足りなければ出撃せず、何も引かれない', still && await money() === 1050000 && await ev(() => window.game.state) === 'menu');
await shot('old_sortie_short');
await money(5000000); await click('.gz-ms [data-a=ok]'); ok('従来の画面から出撃できた', await through()); await wait(3000);
ok('従来の画面: 引かれた額 = 表示の合計', 5000000 - await money() === oq.total, { paid: 5000000 - await money(), shown: oq.total });

console.log(errors.length ? `画面の誤り ${errors.length}\n` + errors.slice(0, 8).join('\n') : '画面の誤り 0');
await browser.close(); console.log(bad || errors.length ? `NG ${bad}` : '全部OK'); process.exit(bad || errors.length ? 1 : 0);
